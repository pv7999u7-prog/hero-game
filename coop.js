// 合作打 Boss 第 1 段：Firebase Realtime Database 4 碼房號連線＋延遲測試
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

const ROOM_TTL_MS = 2 * 60 * 60 * 1000;   // 房間超過 2 小時視為過期
const PING_INTERVAL_MS = 2000;
const CONNECT_TIMEOUT_MS = 15000;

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

// 目前房間狀態
let opId = 0;
let curCode = null;
let curRole = null;     // 'host' | 'guest' | null
let unsubs = [];
let pingTimer = null;
let pendingPings = new Map();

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

function cleanProfile(profile) {
  return {
    cls: String(profile?.cls || 'knight'),
    clsName: String(profile?.clsName || ''),
    lv: Number(profile?.lv || 1),
    adv: String(profile?.adv || ''),
    stage: Number(profile?.stage || 1),
  };
}

function isRoomExpired(data) {
  if (!data || !data.host) return true;
  if (typeof data.created === 'number' && serverNow() - data.created > ROOM_TTL_MS) return true;
  return false;
}

function clearListeners() {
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

function startPing(code, uid, peerUid, callbacks, myOp) {
  stopPing();
  if (!db || !sdk || !peerUid) return;
  const { dbMod } = sdk;
  const myPingRef = dbMod.ref(db, `rooms/${code}/ping/${uid}`);
  const peerPingRef = dbMod.ref(db, `rooms/${code}/ping/${peerUid}`);

  let seq = 0;
  let lastPeerSeq = 0;

  const sendPing = () => {
    if (myOp !== opId || !db) return;
    seq += 1;
    const t = Date.now();
    pendingPings.set(seq, performance.now());
    if (pendingPings.size > 12) {
      const oldest = pendingPings.keys().next().value;
      pendingPings.delete(oldest);
    }
    dbMod.update(myPingRef, { t, seq }).catch(() => {});
  };

  const unsubPing = dbMod.onValue(peerPingRef, (snap) => {
    if (myOp !== opId) return;
    const v = snap.val();
    if (!v) return;
    if (v.seq && v.seq !== lastPeerSeq) {
      lastPeerSeq = v.seq;
      dbMod.update(myPingRef, { pong: v.t || Date.now(), pongSeq: v.seq }).catch(() => {});
    }
    if (v.pongSeq && pendingPings.has(v.pongSeq)) {
      const sentAt = pendingPings.get(v.pongSeq);
      pendingPings.delete(v.pongSeq);
      const rtt = Math.max(1, Math.round(performance.now() - sentAt));
      callbacks?.onPing?.(rtt);
    }
  }, () => {});
  unsubs.push(unsubPing);

  sendPing();
  pingTimer = setInterval(sendPing, PING_INTERVAL_MS);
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
 * callbacks: { onPeer(profile), onPing(ms), onDisconnect(msg), onError(msg) }
 */
export async function createRoom(profile, callbacks = {}) {
  await leave();
  const myOp = ++opId;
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

    const guestRef = dbMod.ref(db, `rooms/${code}/guest`);
    let peerJoined = false;
    const unsubGuest = dbMod.onValue(guestRef, (snap) => {
      if (myOp !== opId) return;
      const guest = snap.val();
      if (guest && guest.cls) {
        if (!peerJoined) {
          peerJoined = true;
          startPing(code, uid, guest.uid, callbacks, myOp);
          callbacks?.onPeer?.(guest);
        }
      } else if (peerJoined) {
        peerJoined = false;
        stopPing();
        clearListeners();
        callbacks?.onDisconnect?.('對方斷線了');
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
 * callbacks: { onPeer(profile), onPing(ms), onDisconnect(msg), onError(msg) }
 */
export async function joinRoom(rawCode, profile, callbacks = {}) {
  const code = String(rawCode || '').trim();
  if (!/^\d{4}$/.test(code)) {
    throw friendlyError('請輸入 4 位數字房號');
  }

  await leave();
  const myOp = ++opId;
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
    const myPingRef = dbMod.ref(db, `rooms/${code}/ping/${uid}`);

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
    await dbMod.onDisconnect(myPingRef).remove();
    curCode = code;
    curRole = 'guest';

    const hostRef = dbMod.ref(db, `rooms/${code}/host`);
    let hostAlive = true;
    const unsubHost = dbMod.onValue(hostRef, (s) => {
      if (myOp !== opId) return;
      if (!s.exists() && hostAlive) {
        hostAlive = false;
        stopPing();
        clearListeners();
        callbacks?.onDisconnect?.('對方斷線了');
      }
    }, (err) => {
      if (myOp !== opId) return;
      callbacks?.onError?.(formatError(err));
    });
    unsubs.push(unsubHost);

    startPing(code, uid, data.hostUid, callbacks, myOp);
    callbacks?.onPeer?.(data.host);
    return { code, uid, peer: data.host };
  } catch (err) {
    throw friendlyError(formatError(err));
  }
}

/**
 * 離開房間：移除監聽、清除自己寫入的節點（房主移除整個房間）。
 */
export async function leave() {
  opId += 1;
  stopPing();
  clearListeners();

  const code = curCode;
  const role = curRole;
  curCode = null;
  curRole = null;

  if (!code || !db || !sdk) return;
  const { dbMod } = sdk;

  try {
    if (role === 'host') {
      const roomRef = dbMod.ref(db, `rooms/${code}`);
      try { await dbMod.onDisconnect(roomRef).cancel(); } catch (_) {}
      await dbMod.remove(roomRef);
    } else if (role === 'guest') {
      const guestRef = dbMod.ref(db, `rooms/${code}/guest`);
      const myPingRef = myUid ? dbMod.ref(db, `rooms/${code}/ping/${myUid}`) : null;
      try { await dbMod.onDisconnect(guestRef).cancel(); } catch (_) {}
      if (myPingRef) {
        try { await dbMod.onDisconnect(myPingRef).cancel(); } catch (_) {}
      }
      await dbMod.remove(guestRef);
      if (myPingRef) {
        await dbMod.remove(myPingRef).catch(() => {});
      }
    }
  } catch (_) {
    // 離線或權限異常時不讓離開流程報錯
  }
}

export function getState() {
  return { code: curCode, role: curRole, uid: myUid };
}
