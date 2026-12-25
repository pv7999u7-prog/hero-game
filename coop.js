// 合作打 Boss 傳輸層：Firebase Realtime Database Signaling + WebRTC DataChannel 直連（失敗或 8 秒逾時自動降級為 RTDB 中繼）
// 所有 Firebase SDK 皆在 connect() 動態 import，不影響遊戲啟動

const SDK_VER = '13.5.0';
const SDK_BASE = `https://www.gstatic.com/firebasejs/${SDK_VER}`;
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyDK65-W-UlMn5SnGQwgQILnrhmnVZUg9RM',
  authDomain: 'hero-game-coop.firebaseapp.com',
  databaseURL: 'https://hero-game-coop-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'hero-game-coop',
  storageBucket: 'hero-game-coop.firebasestorage.app',
  messagingSenderId: '860765919011',
  appId: '1:860765919011:web:6c05108d00e10b79c61e96',
};

const RTC_CONFIG = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

const ROOM_TTL_MS = 2 * 60 * 60 * 1000;   // 房間超過 2 小時視為過期
const PING_INTERVAL_MS = 1500;
const CONNECT_TIMEOUT_MS = 15000;
const RTC_TIMEOUT_MS = 8000;
const RELAY_UNREL_MIN_MS = 75;            // 中繼模式節流快照寫入（~13Hz）

let sdk = null;         // { appMod, authMod, dbMod }
let app = null;
let auth = null;
let db = null;
let myUid = null;
let connectPromise = null;
let serverTimeOffset = 0;
let offsetSubbed = false;

function serverNow() {
  return Date.now() + serverTimeOffset;
}

// 目前房間與傳輸層狀態
let opId = 0;
let curCode = null;
let curRole = null;       // 'host' | 'guest' | null
let curTransport = 'relay'; // 'p2p' | 'relay'
let rtcPhase = 'idle';    // 'idle' | 'connecting' | 'open' | 'fallback' | 'closed'
let transportLocked = false;
let peerAlive = false;
let lastRtt = null;
let lastRecvAt = 0;

let unsubs = [];
let rtcUnsubs = [];
let pingTimer = null;
let rtcTimer = null;
let pendingPings = new Map();
let pingSeq = 0;
let relaySeq = 0;
let lastRelayUnrelAt = 0;

let pc = null;
let relCh = null;
let unrelCh = null;
let activeCallbacks = null;
let disconnectNotified = false;
const msgListeners = new Set();

function withTimeout(promise, ms, msg) {
  let t;
  const timer = new Promise((_, reject) => {
    t = setTimeout(() => reject(new Error(msg)), ms);
  });
  return Promise.race([promise, timer]).finally(() => clearTimeout(t));
}

export function formatError(err) {
  if (!err) return '連線失敗，請稍後再試';
  const msg = typeof err === 'string' ? err : String(err.message || err);
  const code = String(err.code || '').toLowerCase();
  if (err && err.__coopFriendly) return msg;
  if (/permission[_-]denied/i.test(code) || /permission[_-]denied/i.test(msg)) {
    return '連線被拒絕：資料庫權限尚未開放（PERMISSION_DENIED）';
  }
  if (code.includes('operation-not-allowed') || code.includes('admin-restricted-operation')) {
    return '匿名登入尚未開啟，請確認 Firebase 驗證設定';
  }
  if (/逾時|timeout/i.test(msg) || code.includes('timeout')) {
    return '連線逾時，請確認網路後再試一次';
  }
  if (
    (typeof navigator !== 'undefined' && navigator.onLine === false) ||
    code.includes('network') ||
    /failed to fetch|load failed|dynamically imported|networkerror|err_internet|offline/i.test(msg)
  ) {
    return '沒有網路或無法連上伺服器，請檢查 Wi-Fi 後再試';
  }
  return `連線失敗：${msg.slice(0, 90)}`;
}

function friendlyError(message) {
  const e = new Error(message);
  e.__coopFriendly = true;
  return e;
}

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function cleanEquip(eq) {
  const out = {};
  if (!eq || typeof eq !== 'object') return out;
  for (const slot of ['weapon', 'armor', 'off', 'acc']) {
    const it = eq[slot];
    if (it && typeof it === 'object') {
      out[slot] = {
        slot: String(it.slot || slot),
        set: num(it.set, 1),
        rarity: num(it.rarity, 0),
        plus: num(it.plus, 0),
      };
    }
  }
  if (eq.wing && typeof eq.wing === 'object') {
    const aff = Array.isArray(eq.wing.affixes)
      ? eq.wing.affixes
          .filter((x) => x && typeof x === 'object' && x.k)
          .map((x) => ({ k: String(x.k), v: num(x.v, 0) }))
      : [];
    out.wing = {
      slot: 'wing',
      kind: String(eq.wing.kind || 'ice').slice(0, 24),
      awakened: Boolean(eq.wing.awakened),
      affixes: aff,
    };
  }
  return out;
}

function cleanSl(sl) {
  const out = {};
  if (!sl || typeof sl !== 'object') return out;
  for (const [k, v] of Object.entries(sl)) {
    if (k) out[String(k)] = num(v, 1);
  }
  return out;
}

function cleanStats(st) {
  if (!st || typeof st !== 'object') return null;
  return {
    hp: num(st.hp, 100),
    atk: num(st.atk, 10),
    def: num(st.def, 5),
    crit: num(st.crit, 10),
    cdr: num(st.cdr, 0),
    skill: num(st.skill, 0),
    dmgPct: num(st.dmgPct, 0),
    aspd: num(st.aspd, 0),
    regen: num(st.regen, 0),
    dr: num(st.dr, 0),
    bless: num(st.bless, 1),
  };
}

function cleanProfile(profile) {
  const cls = profile?.cls === 'mage' ? 'mage' : 'knight';
  const out = {
    cls,
    name: [...String(profile?.name || '')].slice(0, 8).join(''),
    petName: [...String(profile?.petName || '')].slice(0, 8).join(''),
    clsName: String(profile?.clsName || (cls === 'mage' ? '法師' : '劍士')),
    gender: profile?.gender === 'female' ? 'female' : 'male',
    lv: num(profile?.lv, 1),
    adv: String(profile?.adv || ''),
    advT: num(profile?.advT, 0),
    advName: String(profile?.advName || profile?.clsName || (cls === 'mage' ? '法師' : '劍士')),
    stage: num(profile?.stage, 1),
    cleared: num(profile?.cleared, 0),
    mainOk: Boolean(profile?.mainOk),
    bossOk: Boolean(profile?.bossOk),
    helpDone: Boolean(profile?.helpDone),
    battleLeft: num(profile?.battleLeft, 0),
    hairColor: String(profile?.hairColor || ''),
    wingColor: String(profile?.wingColor || 'ice'),
    activePet: String(profile?.activePet || ''),
    title: String(profile?.title || '').slice(0, 32),
    titleText: String(profile?.titleText || '').slice(0, 32),
    auraStyle: String(profile?.auraStyle || '').slice(0, 32),
    equip: cleanEquip(profile?.equip),
    sl: cleanSl(profile?.sl),
    skSlots: Array.isArray(profile?.skSlots) ? profile.skSlots.slice(0, 2).map(x => String(x).slice(0, 16)) : [],
    canStart: profile?.canStart !== false,
    studyDone: profile?.studyDone !== false,
  };
  // 家長雙人合作試打：房主決定 Boss，雙方各帶職業
  const t = profile?.trial;
  if (t && typeof t === 'object') out.trial = { job: String(t.job || '').slice(0, 16), stage: num(t.stage, 8), star: num(t.star, 0), direct: Boolean(t.direct) };
  const st = cleanStats(profile?.stats);
  if (st) out.stats = st;
  return out;
}

function isRoomExpired(data) {
  if (!data || !data.host) return true;
  if (typeof data.created === 'number' && serverNow() - data.created > ROOM_TTL_MS) return true;
  return false;
}

function clearRtcListeners() {
  for (const fn of rtcUnsubs) {
    try { fn(); } catch (_) {}
  }
  rtcUnsubs = [];
}

function clearListeners() {
  clearRtcListeners();
  for (const fn of unsubs) {
    try { fn(); } catch (_) {}
  }
  unsubs = [];
}

function stopPing() {
  if (pingTimer) {
    clearInterval(pingTimer);
    pingTimer = null;
  }
  pendingPings.clear();
}

function clearRtcTimer() {
  if (rtcTimer) {
    clearTimeout(rtcTimer);
    rtcTimer = null;
  }
}

function cleanupRtcNode(code) {
  if (!db || !sdk || !code || curRole !== 'host') return;
  const { dbMod } = sdk;
  dbMod.remove(dbMod.ref(db, `rooms/${code}/rtc`)).catch(() => {});
}

function closeRtc() {
  clearRtcTimer();
  clearRtcListeners();
  if (relCh) {
    try { relCh.onopen = relCh.onclose = relCh.onerror = relCh.onmessage = null; relCh.close(); } catch (_) {}
    relCh = null;
  }
  if (unrelCh) {
    try { unrelCh.onopen = unrelCh.onclose = unrelCh.onerror = unrelCh.onmessage = null; unrelCh.close(); } catch (_) {}
    unrelCh = null;
  }
  if (pc) {
    try {
      pc.onicecandidate = null;
      pc.oniceconnectionstatechange = null;
      pc.onconnectionstatechange = null;
      pc.ondatachannel = null;
      pc.close();
    } catch (_) {}
    pc = null;
  }
}

export function isDcOpen() {
  return Boolean(
    relCh && relCh.readyState === 'open' &&
    unrelCh && unrelCh.readyState === 'open'
  );
}

export function transport() {
  return curTransport;
}

export function getRtt() {
  return lastRtt;
}

export function getLastRecvAt() {
  return lastRecvAt;
}

export function onMessage(cb) {
  if (typeof cb !== 'function') return () => {};
  msgListeners.add(cb);
  return () => { msgListeners.delete(cb); };
}

export function lockTransport() {
  transportLocked = true;
  if (rtcPhase === 'connecting') {
    fallbackToRelay(opId, 'locked');
  }
}

function notifyDisconnect(reason, myOp, kind = 'disconnect') {
  if (myOp !== opId || disconnectNotified) return;
  disconnectNotified = true;
  peerAlive = false;
  stopPing();
  closeRtc();
  clearListeners();
  activeCallbacks?.onDisconnect?.(reason || '對方斷線了', kind);
}

function dispatchIncoming(type, data, myOp) {
  if (myOp !== opId) return;
  lastRecvAt = Date.now();
  if (type === '__ping') {
    const seq = data && data.seq;
    if (seq) sendInternal('__pong', { seq }, false, true);
    return;
  }
  if (type === '__pong') {
    const seq = data && data.seq;
    if (seq && pendingPings.has(seq)) {
      const sentAt = pendingPings.get(seq);
      pendingPings.delete(seq);
      const rtt = Math.max(1, Math.round(performance.now() - sentAt));
      lastRtt = rtt;
      activeCallbacks?.onPing?.(rtt);
    }
    return;
  }
  for (const cb of [...msgListeners]) {
    try { cb(type, data); } catch (err) { console.error('[coop] onMessage error:', err); }
  }
}

function sendRelayRaw(box, channel, type, data) {
  if (!db || !sdk || !curCode) return false;
  const { dbMod } = sdk;
  const payload = { p: JSON.stringify([type, data ?? null]), s: ++relaySeq };
  const path = `rooms/${curCode}/msg/${box}/${channel}`;
  const r = dbMod.ref(db, path);
  if (channel === 'rel') {
    dbMod.push(r, payload).catch(() => {});
  } else {
    dbMod.set(r, payload).catch(() => {});
  }
  return true;
}

function sendInternal(type, data, reliable = true, isPing = false) {
  if (!curCode || !curRole) return false;
  if (curTransport === 'p2p') {
    const ch = reliable ? relCh : (unrelCh && unrelCh.readyState === 'open' ? unrelCh : relCh);
    if (ch && ch.readyState === 'open') {
      try {
        ch.send(JSON.stringify([type, data ?? null]));
        return true;
      } catch (_) {}
    }
    // P2P 通道已失效時立即降級回中繼，避免後續訊息被丟棄
    if (rtcPhase === 'open') {
      handleDcClosedMidSession(opId);
    } else if (!reliable) {
      return false;
    }
  }
  const peerBox = curRole === 'host' ? 'g' : 'h';
  if (isPing) {
    return sendRelayRaw(peerBox, type === '__pong' ? 'pong' : 'ping', type, data);
  }
  if (reliable) {
    return sendRelayRaw(peerBox, 'rel', type, data);
  }
  const now = performance.now();
  if (now - lastRelayUnrelAt < RELAY_UNREL_MIN_MS) return false;
  lastRelayUnrelAt = now;
  return sendRelayRaw(peerBox, 'unrel', type, data);
}

/**
 * 透過目前傳輸通道送出訊息（p2p DataChannel 或 Firebase RTDB 中繼）。
 */
export function send(type, data, { reliable = true } = {}) {
  return sendInternal(type, data, reliable, false);
}

function sendOnePing(myOp) {
  if (myOp !== opId || !curCode || !peerAlive) return;
  const seq = ++pingSeq;
  pendingPings.set(seq, performance.now());
  if (pendingPings.size > 16) {
    const oldest = pendingPings.keys().next().value;
    pendingPings.delete(oldest);
  }
  sendInternal('__ping', { seq }, false, true);
}

function startDataPing(myOp) {
  stopPing();
  sendOnePing(myOp);
  pingTimer = setInterval(() => sendOnePing(myOp), PING_INTERVAL_MS);
}

function attachRelayListeners(code, role, myOp) {
  if (!db || !sdk) return;
  const { dbMod } = sdk;
  const myBox = role === 'host' ? 'h' : 'g';
  const relRef = dbMod.ref(db, `rooms/${code}/msg/${myBox}/rel`);
  const unrelRef = dbMod.ref(db, `rooms/${code}/msg/${myBox}/unrel`);
  const pingRef = dbMod.ref(db, `rooms/${code}/msg/${myBox}/ping`);
  const pongRef = dbMod.ref(db, `rooms/${code}/msg/${myBox}/pong`);

  const seenRel = new Set();
  const MAX_SEEN_REL = 512;
  let lastUnrelSeq = 0;
  let lastPingSeq = 0;
  let lastPongSeq = 0;

  const parseAndDispatch = (v) => {
    if (!v || typeof v.p !== 'string') return;
    try {
      const arr = JSON.parse(v.p);
      if (Array.isArray(arr) && typeof arr[0] === 'string') {
        dispatchIncoming(arr[0], arr[1], myOp);
      }
    } catch (_) {}
  };

  const u1 = dbMod.onChildAdded(relRef, (snap) => {
    if (myOp !== opId) return;
    const key = snap.key;
    if (seenRel.has(key)) return;
    seenRel.add(key);
    if (seenRel.size > MAX_SEEN_REL) {
      const oldest = seenRel.values().next().value;
      seenRel.delete(oldest);
    }
    const val = snap.val();
    parseAndDispatch(val);
    dbMod.remove(snap.ref).catch(() => {});
  }, () => {});
  unsubs.push(u1);

  const u2 = dbMod.onValue(unrelRef, (snap) => {
    if (myOp !== opId) return;
    const v = snap.val();
    if (!v || !v.s || v.s <= lastUnrelSeq) return;
    lastUnrelSeq = v.s;
    parseAndDispatch(v);
  }, () => {});
  unsubs.push(u2);

  const u3 = dbMod.onValue(pingRef, (snap) => {
    if (myOp !== opId) return;
    const v = snap.val();
    if (!v || !v.s || v.s <= lastPingSeq) return;
    lastPingSeq = v.s;
    parseAndDispatch(v);
  }, () => {});
  unsubs.push(u3);

  const u4 = dbMod.onValue(pongRef, (snap) => {
    if (myOp !== opId) return;
    const v = snap.val();
    if (!v || !v.s || v.s <= lastPongSeq) return;
    lastPongSeq = v.s;
    parseAndDispatch(v);
  }, () => {});
  unsubs.push(u4);
}

function fallbackToRelay(myOp, reason = '', allowFromOpen = false) {
  if (myOp !== opId) return;
  if (rtcPhase === 'fallback') return;
  if (rtcPhase === 'open' && !allowFromOpen) return;
  rtcPhase = 'fallback';
  curTransport = 'relay';
  closeRtc();
  cleanupRtcNode(curCode);
  activeCallbacks?.onTransport?.('relay', reason);
  startDataPing(myOp);
}

function handleDcStateChange(myOp) {
  if (myOp !== opId) return;
  if (transportLocked && rtcPhase !== 'open') {
    fallbackToRelay(myOp, 'locked');
    return;
  }
  if (isDcOpen()) {
    if (rtcPhase !== 'open') {
      rtcPhase = 'open';
      curTransport = 'p2p';
      clearRtcTimer();
      clearRtcListeners();
      cleanupRtcNode(curCode);
      activeCallbacks?.onTransport?.('p2p');
      startDataPing(myOp);
    }
  }
}

function handleDcClosedMidSession(myOp) {
  if (myOp !== opId) return;
  if (rtcPhase === 'connecting') {
    fallbackToRelay(myOp, 'dc_closed');
    return;
  }
  if (rtcPhase === 'open') {
    if (!peerAlive) {
      rtcPhase = 'closed';
      curTransport = 'relay';
      closeRtc();
      activeCallbacks?.onChannelClose?.();
      notifyDisconnect('對方斷線了', myOp, 'dc_closed');
      return;
    }
    fallbackToRelay(myOp, 'dc_closed', true);
    activeCallbacks?.onChannelClose?.();
  }
}

function wireDataChannel(ch, kind, myOp) {
  if (kind === 'rel') relCh = ch;
  else unrelCh = ch;

  ch.onopen = () => handleDcStateChange(myOp);
  ch.onmessage = (ev) => {
    if (myOp !== opId) return;
    try {
      const arr = JSON.parse(ev.data);
      if (Array.isArray(arr) && typeof arr[0] === 'string') {
        dispatchIncoming(arr[0], arr[1], myOp);
      }
    } catch (_) {}
  };
  ch.onclose = () => handleDcClosedMidSession(myOp);
  ch.onerror = () => {
    if (rtcPhase === 'connecting') fallbackToRelay(myOp, 'dc_err');
  };
  if (ch.readyState === 'open') handleDcStateChange(myOp);
}

function startRtc(code, role, myOp) {
  closeRtc();
  curTransport = 'relay';
  if (typeof RTCPeerConnection === 'undefined') {
    fallbackToRelay(myOp, 'unsupported');
    return;
  }

  rtcPhase = 'connecting';
  const { dbMod } = sdk;
  const offerRef = dbMod.ref(db, `rooms/${code}/rtc/offer`);
  const answerRef = dbMod.ref(db, `rooms/${code}/rtc/answer`);
  const myIceRef = dbMod.ref(db, `rooms/${code}/rtc/${role === 'host' ? 'ice_host' : 'ice_guest'}`);
  const peerIceRef = dbMod.ref(db, `rooms/${code}/rtc/${role === 'host' ? 'ice_guest' : 'ice_host'}`);

  let conn;
  try {
    conn = new RTCPeerConnection(RTC_CONFIG);
  } catch (_) {
    fallbackToRelay(myOp, 'ctor_err');
    return;
  }
  pc = conn;

  let remoteDescSet = false;
  const pendingIce = [];
  const seenIceKeys = new Set();

  const flushIce = async () => {
    while (pendingIce.length && pc === conn && myOp === opId) {
      const cand = pendingIce.shift();
      try { await conn.addIceCandidate(cand); } catch (_) {}
    }
  };

  conn.onicecandidate = (ev) => {
    if (myOp !== opId || pc !== conn || !ev.candidate) return;
    const c = ev.candidate.toJSON ? ev.candidate.toJSON() : {
      candidate: ev.candidate.candidate,
      sdpMid: ev.candidate.sdpMid,
      sdpMLineIndex: ev.candidate.sdpMLineIndex,
    };
    dbMod.push(myIceRef, {
      candidate: c.candidate || '',
      sdpMid: c.sdpMid ?? null,
      sdpMLineIndex: c.sdpMLineIndex ?? null,
    }).catch(() => {});
  };

  const onConnFail = () => {
    if (myOp !== opId || pc !== conn) return;
    const st = conn.iceConnectionState;
    const cst = conn.connectionState;
    if (st === 'failed' || cst === 'failed') {
      if (rtcPhase === 'connecting') fallbackToRelay(myOp, 'ice_failed');
      else handleDcClosedMidSession(myOp);
    } else if (st === 'closed' || cst === 'closed') {
      handleDcClosedMidSession(myOp);
    }
  };
  conn.oniceconnectionstatechange = onConnFail;
  conn.onconnectionstatechange = onConnFail;

  // 8 秒內建不出雙通道直連 → 自動改走 Firebase RTDB 中繼
  rtcTimer = setTimeout(() => {
    if (myOp === opId && rtcPhase === 'connecting') {
      fallbackToRelay(myOp, 'timeout');
    }
  }, RTC_TIMEOUT_MS);

  const unsubPeerIce = dbMod.onChildAdded(peerIceRef, (snap) => {
    if (myOp !== opId || pc !== conn) return;
    if (seenIceKeys.has(snap.key)) return;
    seenIceKeys.add(snap.key);
    const v = snap.val();
    if (!v || !v.candidate) return;
    const cand = { candidate: v.candidate, sdpMid: v.sdpMid ?? null, sdpMLineIndex: v.sdpMLineIndex ?? null };
    if (remoteDescSet) {
      conn.addIceCandidate(cand).catch(() => {});
    } else {
      pendingIce.push(cand);
    }
  }, () => {});
  rtcUnsubs.push(unsubPeerIce);

  if (role === 'host') {
    try {
      const cRel = conn.createDataChannel('rel', { ordered: true });
      const cUnrel = conn.createDataChannel('unrel', { ordered: false, maxRetransmits: 0 });
      wireDataChannel(cRel, 'rel', myOp);
      wireDataChannel(cUnrel, 'unrel', myOp);
    } catch (_) {
      fallbackToRelay(myOp, 'dc_create_err');
      return;
    }

    let answerHandled = false;
    const unsubAns = dbMod.onValue(answerRef, async (snap) => {
      if (myOp !== opId || pc !== conn || answerHandled) return;
      const v = snap.val();
      if (!v || !v.sdp) return;
      answerHandled = true;
      try {
        await conn.setRemoteDescription({ type: v.type || 'answer', sdp: v.sdp });
        if (myOp !== opId || pc !== conn) return;
        remoteDescSet = true;
        await flushIce();
      } catch (_) {
        fallbackToRelay(myOp, 'answer_err');
      }
    }, () => {});
    rtcUnsubs.push(unsubAns);

    (async () => {
      try {
        const offer = await conn.createOffer();
        if (myOp !== opId || pc !== conn) return;
        await conn.setLocalDescription(offer);
        if (myOp !== opId || pc !== conn) return;
        await dbMod.set(offerRef, { type: offer.type, sdp: offer.sdp });
      } catch (_) {
        fallbackToRelay(myOp, 'offer_err');
      }
    })();
  } else {
    conn.ondatachannel = (ev) => {
      if (myOp !== opId || pc !== conn) return;
      const ch = ev.channel;
      if (!ch) return;
      if (ch.label === 'unrel') wireDataChannel(ch, 'unrel', myOp);
      else wireDataChannel(ch, 'rel', myOp);
    };

    let offerHandled = false;
    const unsubOff = dbMod.onValue(offerRef, async (snap) => {
      if (myOp !== opId || pc !== conn || offerHandled) return;
      const v = snap.val();
      if (!v || !v.sdp) return;
      offerHandled = true;
      try {
        await conn.setRemoteDescription({ type: v.type || 'offer', sdp: v.sdp });
        if (myOp !== opId || pc !== conn) return;
        remoteDescSet = true;
        await flushIce();
        const ans = await conn.createAnswer();
        if (myOp !== opId || pc !== conn) return;
        await conn.setLocalDescription(ans);
        if (myOp !== opId || pc !== conn) return;
        await dbMod.set(answerRef, { type: ans.type, sdp: ans.sdp });
      } catch (_) {
        fallbackToRelay(myOp, 'guest_sdp_err');
      }
    }, () => {});
    rtcUnsubs.push(unsubOff);
  }
}

/**
 * 動態載入 Firebase SDK、初始化並匿名登入。
 * 失敗時 reject 帶繁體中文錯誤訊息的 Error。
 */
export async function connect() {
  if (myUid && db && sdk) return { uid: myUid };
  if (connectPromise) return connectPromise;

  connectPromise = (async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        throw friendlyError('目前沒有網路連線，請連上 Wi-Fi 後再試');
      }
      if (!sdk) {
        const [appMod, authMod, dbMod] = await withTimeout(
          Promise.all([
            import(`${SDK_BASE}/firebase-app.js`),
            import(`${SDK_BASE}/firebase-auth.js`),
            import(`${SDK_BASE}/firebase-database.js`),
          ]),
          CONNECT_TIMEOUT_MS,
          '載入連線模組逾時，請檢查網路後再試'
        );
        sdk = { appMod, authMod, dbMod };
      }
      const { appMod, authMod, dbMod } = sdk;
      if (!app) {
        const apps = appMod.getApps ? appMod.getApps() : [];
        app = apps.length ? apps[0] : appMod.initializeApp(FIREBASE_CONFIG);
      }
      if (!auth) auth = authMod.getAuth(app);
      if (!auth.currentUser) {
        await withTimeout(
          authMod.signInAnonymously(auth),
          CONNECT_TIMEOUT_MS,
          '登入連線伺服器逾時，請稍後再試'
        );
      }
      myUid = auth.currentUser.uid;
      if (!db) db = dbMod.getDatabase(app);
      if (!offsetSubbed) {
        offsetSubbed = true;
        const offsetRef = dbMod.ref(db, '.info/serverTimeOffset');
        await new Promise((resolve) => {
          let settled = false;
          const finish = () => { if (!settled) { settled = true; resolve(); } };
          const t = setTimeout(finish, 800);
          dbMod.onValue(offsetRef, (snap) => {
            const v = snap.val();
            if (typeof v === 'number' && Number.isFinite(v)) serverTimeOffset = v;
            clearTimeout(t);
            finish();
          }, () => {
            clearTimeout(t);
            finish();
          });
        });
      }
      return { uid: myUid };
    } catch (err) {
      throw friendlyError(formatError(err));
    } finally {
      connectPromise = null;
    }
  })();

  return connectPromise;
}

/**
 * 產生 4 碼數字房號並建立房間，等待隊友加入。
 * callbacks: { onPeer(profile), onPing(ms), onTransport(mode), onChannelClose(), onDisconnect(msg), onError(msg) }
 */
export async function createRoom(profile, callbacks = {}) {
  await leave();
  const myOp = ++opId;
  activeCallbacks = callbacks;
  disconnectNotified = false;
  const { uid } = await connect();
  if (myOp !== opId) return null;

  const { dbMod } = sdk;
  const clean = cleanProfile(profile);
  let code = null;
  let roomRef = null;

  try {
    for (let attempt = 0; attempt < 12; attempt++) {
      const candidate = String(1000 + Math.floor(Math.random() * 9000));
      const ref = dbMod.ref(db, `rooms/${candidate}`);
      const snap = await withTimeout(
        dbMod.get(ref),
        CONNECT_TIMEOUT_MS,
        '建立房間逾時，請稍後再試'
      );
      if (myOp !== opId) return null;
      if (!snap.exists() || isRoomExpired(snap.val())) {
        code = candidate;
        roomRef = ref;
        break;
      }
    }
    if (!code || !roomRef) {
      throw friendlyError('目前房間太多，請稍後再試一次');
    }

    await withTimeout(
      dbMod.set(roomRef, {
        host: clean,
        hostUid: uid,
        created: dbMod.serverTimestamp(),
        stage: clean.stage,
      }),
      CONNECT_TIMEOUT_MS,
      '建立房間逾時，請稍後再試'
    );
    if (myOp !== opId) {
      dbMod.remove(roomRef).catch(() => {});
      return null;
    }

    await dbMod.onDisconnect(roomRef).remove();
    curCode = code;
    curRole = 'host';
    curTransport = 'relay';
    rtcPhase = 'idle';
    transportLocked = false;
    lastRtt = null;
    lastRecvAt = Date.now();

    const guestRef = dbMod.ref(db, `rooms/${code}/guest`);
    let peerJoined = false;
    const unsubGuest = dbMod.onValue(guestRef, (snap) => {
      if (myOp !== opId) return;
      const guest = snap.val();
      if (guest && guest.cls) {
        if (!peerJoined) {
          peerJoined = true;
          peerAlive = true;
          lastRecvAt = Date.now();
          attachRelayListeners(code, 'host', myOp);
          startRtc(code, 'host', myOp);
          callbacks?.onPeer?.(guest);
        }
      } else if (peerJoined) {
        peerJoined = false;
        peerAlive = false;
        notifyDisconnect('對方斷線了', myOp, 'guest_left');
      }
    }, (err) => {
      if (myOp !== opId) return;
      callbacks?.onError?.(formatError(err));
    });
    unsubs.push(unsubGuest);

    return { code, uid };
  } catch (err) {
    throw friendlyError(formatError(err));
  }
}

/**
 * 輸入 4 碼房號加入房間。
 * callbacks: { onPeer(profile), onPing(ms), onTransport(mode), onChannelClose(), onDisconnect(msg), onError(msg) }
 */
export async function joinRoom(rawCode, profile, callbacks = {}) {
  const code = String(rawCode || '').trim();
  if (!/^\d{4}$/.test(code)) {
    throw friendlyError('請輸入 4 位數字房號');
  }

  await leave();
  const myOp = ++opId;
  activeCallbacks = callbacks;
  disconnectNotified = false;
  const { uid } = await connect();
  if (myOp !== opId) return null;

  const { dbMod } = sdk;
  const roomRef = dbMod.ref(db, `rooms/${code}`);

  try {
    const snap = await withTimeout(
      dbMod.get(roomRef),
      CONNECT_TIMEOUT_MS,
      '查詢房間逾時，請稍後再試'
    );
    if (myOp !== opId) return null;
    if (!snap.exists()) {
      throw friendlyError('找不到這個房號');
    }
    const data = snap.val();
    if (isRoomExpired(data)) {
      throw friendlyError('找不到這個房號');
    }
    if (data.guest && data.guest.uid !== uid) {
      throw friendlyError('房間已經滿了');
    }

    const clean = cleanProfile(profile);
    const guestRef = dbMod.ref(db, `rooms/${code}/guest`);

    const txRes = await withTimeout(
      dbMod.runTransaction(guestRef, (cur) => {
        if (cur && cur.uid && cur.uid !== uid) {
          return; // 房間已有其他 guest，中止交易避免覆寫
        }
        return { ...clean, uid };
      }),
      CONNECT_TIMEOUT_MS,
      '加入房間逾時，請稍後再試'
    );
    if (myOp !== opId) {
      if (txRes && txRes.committed) dbMod.remove(guestRef).catch(() => {});
      return null;
    }
    if (!txRes || !txRes.committed) {
      throw friendlyError('房間已經滿了');
    }

    await dbMod.onDisconnect(guestRef).remove();
    curCode = code;
    curRole = 'guest';
    curTransport = 'relay';
    rtcPhase = 'idle';
    transportLocked = false;
    peerAlive = true;
    lastRtt = null;
    lastRecvAt = Date.now();

    const hostRef = dbMod.ref(db, `rooms/${code}/host`);
    let hostAlive = true;
    const unsubHost = dbMod.onValue(hostRef, (s) => {
      if (myOp !== opId) return;
      if (!s.exists() && hostAlive) {
        hostAlive = false;
        peerAlive = false;
        notifyDisconnect('房主斷線了', myOp, 'host_left');
      }
    }, (err) => {
      if (myOp !== opId) return;
      callbacks?.onError?.(formatError(err));
    });
    unsubs.push(unsubHost);

    attachRelayListeners(code, 'guest', myOp);
    startRtc(code, 'guest', myOp);
    callbacks?.onPeer?.(data.host);
    return { code, uid, peer: data.host };
  } catch (err) {
    throw friendlyError(formatError(err));
  }
}

/**
 * 離開房間：關閉 WebRTC、移除監聽、清除自己寫入的節點（房主移除整個房間）。
 */
export async function leave() {
  opId += 1;
  stopPing();
  closeRtc();
  clearListeners();

  const code = curCode;
  const role = curRole;
  curCode = null;
  curRole = null;
  curTransport = 'relay';
  rtcPhase = 'idle';
  transportLocked = false;
  peerAlive = false;
  lastRtt = null;
  lastRecvAt = 0;
  activeCallbacks = null;
  disconnectNotified = false;

  if (!code || !db || !sdk) return;
  const { dbMod } = sdk;

  try {
    if (role === 'host') {
      const roomRef = dbMod.ref(db, `rooms/${code}`);
      try { await dbMod.onDisconnect(roomRef).cancel(); } catch (_) {}
      await dbMod.remove(roomRef);
    } else if (role === 'guest') {
      const guestRef = dbMod.ref(db, `rooms/${code}/guest`);
      try { await dbMod.onDisconnect(guestRef).cancel(); } catch (_) {}
      await dbMod.remove(guestRef);
    }
  } catch (_) {
    // 離線或權限異常時不讓離開流程報錯
  }
}

export function getState() {
  return {
    code: curCode,
    role: curRole,
    uid: myUid,
    transport: curTransport,
    rtcPhase,
    peerAlive,
    dcOpen: isDcOpen(),
    rtt: lastRtt,
    lastRecvAt,
  };
}
