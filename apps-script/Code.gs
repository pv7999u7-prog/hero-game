// 星光勇者・每日學習推播與家長看板後端（Google Apps Script）
// 完全獨立版本：請綁定專屬的新 Google 試算表，不與其他專案共用試算表、金鑰或訂閱。
// 部署步驟請見同目錄 README.md。
'use strict';

/* ==================== 常數與設定 ==================== */
const SHEET_DAILY = '每日成績';
const SHEET_DETAIL = '明細';
const SHEET_SUBS = '訂閱';

const PROP_VAPID = 'STUDY_VAPID';
const PROP_SHARED_KEY = 'SHARED_KEY';
const PROP_PARENT_KEY = 'PARENT_KEY';
const PROP_LAST_PUSH = 'STUDY_LAST_PUSH';

const TZ = 'Asia/Taipei';
const VAPID_SUBJECT = 'https://pv7999u7-prog.github.io/hero-game/parent/';

const GRADE_LABEL = { '5': '小五', '7': '國一' };
const SUBJ_ORDER = ['chi', 'mat', 'soc', 'sci', 'eng'];
const SUBJ_NAME_BY_GRADE = {
  '5': { chi: '國語', mat: '數學', soc: '社會', sci: '自然', eng: '英文' },
  '7': { chi: '國文', mat: '數學', soc: '社會', sci: '自然', eng: '英文' },
};

/* ==================== 純 JS Web Push（RFC 8291 aes128gcm + RFC 8292 VAPID） ==================== */
// Apps Script 編輯器不支援 BigInt 字面量 123n，常數一律用 BigInt() 建立
const wpBig = function (x) { return typeof BigInt === 'function' ? BigInt(x) : null; };
const WN0 = wpBig(0), WN1 = wpBig(1), WN2 = wpBig(2), WN3 = wpBig(3), WN4 = wpBig(4), WN8 = wpBig(8), WN120 = wpBig(120), WN255 = wpBig(255);

const WP_P = wpBig('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff');
const WP_N = wpBig('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551');
const WP_B = wpBig('0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b');
const WP_G = [
  wpBig('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'),
  wpBig('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5'),
];

function wpMod(a, m) {
  const r = a % m;
  return r < WN0 ? r + m : r;
}

function wpInv(a, m) {
  let r0 = wpMod(a, m), r1 = m, s0 = WN1, s1 = WN0;
  while (r1) {
    const q = r0 / r1;
    const tr = r0 - q * r1; r0 = r1; r1 = tr;
    const ts = s0 - q * s1; s0 = s1; s1 = ts;
  }
  return wpMod(s0, m);
}

function wpDbl(Pt) {
  const X = Pt[0], Y = Pt[1], Z = Pt[2], p = WP_P;
  if (!Z || !Y) return [WN0, WN1, WN0];
  const YY = Y * Y % p;
  const S = WN4 * X * YY % p;
  const ZZ = Z * Z % p;
  const M = WN3 * (X - ZZ) * (X + ZZ) % p;
  const X3 = wpMod(M * M - WN2 * S, p);
  const Y3 = wpMod(M * (S - X3) - WN8 * YY * YY, p);
  const Z3 = WN2 * Y * Z % p;
  return [X3, Y3, Z3];
}

function wpAdd(P1, P2) {
  if (!P1[2]) return P2;
  if (!P2[2]) return P1;
  const p = WP_P;
  const X1 = P1[0], Y1 = P1[1], Z1 = P1[2];
  const X2 = P2[0], Y2 = P2[1], Z2 = P2[2];
  const Z1Z1 = Z1 * Z1 % p, Z2Z2 = Z2 * Z2 % p;
  const U1 = X1 * Z2Z2 % p, U2 = X2 * Z1Z1 % p;
  const S1 = Y1 * Z2 * Z2Z2 % p, S2 = Y2 * Z1 * Z1Z1 % p;
  if (U1 === U2) return S1 === S2 ? wpDbl(P1) : [WN0, WN1, WN0];
  const H = wpMod(U2 - U1, p), R = wpMod(S2 - S1, p);
  const HH = H * H % p, HHH = H * HH % p, V = U1 * HH % p;
  const X3 = wpMod(R * R - HHH - WN2 * V, p);
  const Y3 = wpMod(R * (V - X3) - S1 * HHH, p);
  const Z3 = Z1 * Z2 % p * H % p;
  return [X3, Y3, Z3];
}

function wpMul(k, Pt) {
  let R = [WN0, WN1, WN0];
  const Q = [Pt[0], Pt[1], WN1];
  for (let i = wpBig(k.toString(2).length) - WN1; i >= WN0; i--) {
    R = wpDbl(R);
    if ((k >> i) & WN1) R = wpAdd(R, Q);
  }
  if (!R[2]) throw new Error('point at infinity');
  const zi = wpInv(R[2], WP_P), zi2 = zi * zi % WP_P;
  return [R[0] * zi2 % WP_P, R[1] * zi2 % WP_P * zi % WP_P];
}

function wpToBig(b) {
  let t = WN0;
  for (let i = 0; i < b.length; i++) t = (t << WN8) | wpBig(b[i] & 255);
  return t;
}

function wpFromBig(n, len) {
  const out = [];
  for (let i = 0; i < len; i++) {
    out.unshift(Number(n & WN255));
    n >>= WN8;
  }
  return out;
}

function wpPointBytes(Pt) {
  return [4].concat(wpFromBig(Pt[0], 32), wpFromBig(Pt[1], 32));
}

function wpPoint(bytes) {
  if (bytes.length !== 65 || bytes[0] !== 4) throw new Error('bad public key');
  const x = wpToBig(bytes.slice(1, 33)), y = wpToBig(bytes.slice(33));
  if (wpMod(y * y - (x * x * x - WN3 * x + WP_B), WP_P) !== WN0) throw new Error('point not on curve');
  return [x, y];
}

function wpScalar(random) {
  for (;;) {
    const k = wpToBig(random(32));
    if (k > WN0 && k < WP_N) return k;
  }
}

/* ---------- AES-128-GCM ---------- */
const WP_SBOX = (function () {
  const s = new Array(256);
  let p = 1, q = 1;
  do {
    p = p ^ ((p << 1) & 255) ^ (p & 128 ? 0x1b : 0);
    q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255;
    if (q & 128) q ^= 0x09;
    const x = q ^ ((q << 1 | q >> 7) & 255) ^ ((q << 2 | q >> 6) & 255) ^ ((q << 3 | q >> 5) & 255) ^ ((q << 4 | q >> 4) & 255) ^ 0x63;
    s[p] = x;
  } while (p !== 1);
  s[0] = 0x63;
  return s;
})();

function wpX2(b) { return ((b << 1) ^ (b & 128 ? 0x1b : 0)) & 255; }

function wpAesKey(key) {
  const w = key.slice();
  let rc = 1;
  for (let i = 16; i < 176; i += 4) {
    let t = w.slice(i - 4, i);
    if (i % 16 === 0) {
      t = [WP_SBOX[t[1]] ^ rc, WP_SBOX[t[2]], WP_SBOX[t[3]], WP_SBOX[t[0]]];
      rc = wpX2(rc);
    }
    for (let j = 0; j < 4; j++) w[i + j] = w[i - 16 + j] ^ t[j];
  }
  return w;
}

function wpAesBlock(w, input) {
  let s = input.map(function (b, i) { return b ^ w[i]; });
  for (let r = 1; r <= 10; r++) {
    const t = s.map(function (b) { return WP_SBOX[b]; });
    const sh = new Array(16);
    for (let c = 0; c < 4; c++) {
      for (let rr = 0; rr < 4; rr++) sh[c * 4 + rr] = t[((c + rr) % 4) * 4 + rr];
    }
    if (r < 10) {
      for (let c = 0; c < 4; c++) {
        const a = sh.slice(c * 4, c * 4 + 4);
        const x = a[0] ^ a[1] ^ a[2] ^ a[3];
        for (let k = 0; k < 4; k++) sh[c * 4 + k] = a[k] ^ x ^ wpX2(a[k] ^ a[(k + 1) % 4]);
      }
    }
    s = sh.map(function (b, i) { return b ^ w[r * 16 + i]; });
  }
  return s;
}

function wpGmul(X, Y) {
  const R = wpBig('0xe1') << WN120;
  let Z = WN0, V = Y;
  for (let i = 127; i >= 0; i--) {
    if ((X >> wpBig(i)) & WN1) Z ^= V;
    V = V & WN1 ? (V >> WN1) ^ R : V >> WN1;
  }
  return Z;
}

function wpGcmEncrypt(key, iv, pt) {
  const w = wpAesKey(key);
  const H = wpToBig(wpAesBlock(w, new Array(16).fill(0)));
  const J0 = iv.concat([0, 0, 0, 1]);
  const ct = [];
  for (let i = 0, ctr = 2; i < pt.length; i += 16, ctr++) {
    const cb = iv.concat(wpFromBig(wpBig(ctr), 4));
    const ks = wpAesBlock(w, cb);
    for (let j = 0; j < 16 && i + j < pt.length; j++) ct.push(pt[i + j] ^ ks[j]);
  }
  let g = WN0;
  for (let i = 0; i < ct.length; i += 16) {
    const blk = ct.slice(i, i + 16);
    while (blk.length < 16) blk.push(0);
    g = wpGmul(g ^ wpToBig(blk), H);
  }
  g = wpGmul(g ^ wpBig(ct.length * 8), H);
  const tag = wpFromBig(g, 16).map(function (b, i) { return b ^ wpAesBlock(w, J0)[i]; });
  return ct.concat(tag);
}

/* ---------- HKDF / Base64url / UTF-8 ---------- */
function wpUtf8(s) {
  return Array.from(unescape(encodeURIComponent(s)), function (c) { return c.charCodeAt(0); });
}

function wpHkdf(prim, salt, ikm, info, len) {
  const prk = prim.hmac(salt, ikm);
  return prim.hmac(prk, info.concat([1])).slice(0, len);
}

const WP_B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function wpB64u(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0);
    s += WP_B64[(n >> 18) & 63] + WP_B64[(n >> 12) & 63]
      + (i + 1 < bytes.length ? WP_B64[(n >> 6) & 63] : '')
      + (i + 2 < bytes.length ? WP_B64[n & 63] : '');
  }
  return s;
}

function wpUnb64u(s) {
  s = String(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const out = [];
  let buf = 0, bits = 0;
  for (let i = 0; i < s.length; i++) {
    const v = WP_B64.indexOf(s[i]);
    if (v < 0) throw new Error('bad base64');
    buf = (buf << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buf >> bits) & 255);
    }
  }
  return out;
}

function wpVapidKeys(prim) {
  if (typeof BigInt !== 'function') throw new Error('此環境不支援 BigInt，無法產生 VAPID 金鑰');
  const d = wpScalar(prim.random);
  return {
    publicKey: wpB64u(wpPointBytes(wpMul(d, WP_G))),
    privateKey: wpB64u(wpFromBig(d, 32)),
  };
}

function wpVapidAuth(endpoint, vapid, prim, subject) {
  const m = String(endpoint).match(/^https?:\/\/[^/]+/);
  if (!m) throw new Error('bad push endpoint');
  const aud = m[0];
  const head = wpB64u(wpUtf8(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = wpB64u(wpUtf8(JSON.stringify({ aud: aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })));
  const z = wpToBig(prim.sha256(wpUtf8(head + '.' + claims))) % WP_N;
  const d = wpToBig(wpUnb64u(vapid.privateKey));
  let r, s;
  do {
    const k = wpScalar(prim.random);
    r = wpMul(k, WP_G)[0] % WP_N;
    s = wpInv(k, WP_N) * (z + r * d) % WP_N;
  } while (!r || !s);
  return 'vapid t=' + head + '.' + claims + '.' + wpB64u(wpFromBig(r, 32).concat(wpFromBig(s, 32))) + ', k=' + vapid.publicKey;
}

function wpEncrypt(sub, payload, prim) {
  const ua = wpUnb64u(sub.p256dh), auth = wpUnb64u(sub.auth), uaPt = wpPoint(ua);
  const e = wpScalar(prim.random), as = wpPointBytes(wpMul(e, WP_G));
  const shared = wpFromBig(wpMul(e, uaPt)[0], 32);
  const ikm = wpHkdf(prim, auth, shared, wpUtf8('WebPush: info\0').concat(ua, as), 32);
  const salt = prim.random(16);
  const cek = wpHkdf(prim, salt, ikm, wpUtf8('Content-Encoding: aes128gcm\0'), 16);
  const nonce = wpHkdf(prim, salt, ikm, wpUtf8('Content-Encoding: nonce\0'), 12);
  const ct = wpGcmEncrypt(cek, nonce, wpUtf8(payload).concat([2]));
  return salt.concat([0, 0, 16, 0], [65], as, ct);
}

function wpRequest(sub, payload, vapid, prim, subject) {
  if (typeof BigInt !== 'function') throw new Error('此環境不支援 BigInt，無法送推播');
  return {
    url: sub.endpoint,
    method: 'post',
    contentType: 'application/octet-stream',
    muteHttpExceptions: true,
    headers: {
      Authorization: wpVapidAuth(sub.endpoint, vapid, prim, subject),
      'Content-Encoding': 'aes128gcm',
      TTL: '43200',
      Urgency: 'high',
    },
    payload: wpEncrypt(sub, payload, prim),
  };
}

/* ==================== Apps Script 基礎工具 ==================== */
function studyPrim() {
  const toB = function (a) { return a.map(function (x) { return (x & 255) > 127 ? (x & 255) - 256 : (x & 255); }); };
  const fromB = function (a) { return Array.from(a, function (x) { return x & 255; }); };
  return {
    toB: toB,
    hmac: function (k, d) {
      return fromB(Utilities.computeHmacSignature(Utilities.MacAlgorithm.HMAC_SHA_256, toB(d), toB(k)));
    },
    sha256: function (d) {
      return fromB(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, toB(d)));
    },
    random: function (n) {
      let out = [];
      while (out.length < n) {
        out = out.concat(fromB(Utilities.computeDigest(
          Utilities.DigestAlgorithm.SHA_256,
          Utilities.getUuid() + Utilities.getUuid() + Date.now() + Math.random()
        )));
      }
      return out.slice(0, n);
    },
  };
}

function todayTaipei() {
  return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
}

function nowTaipei(fmt) {
  return Utilities.formatDate(new Date(), TZ, fmt || 'yyyy/MM/dd HH:mm');
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function normGrade(g) {
  const s = String(g || '').trim();
  if (s === '7' || s === '國一') return '7';
  if (s === '5' || s === '小五') return '5';
  return '';
}

function gradeLabel(g) {
  return GRADE_LABEL[normGrade(g)] || String(g || '');
}

function subjNameOf(grade, sid) {
  const g = normGrade(grade) || '5';
  return (SUBJ_NAME_BY_GRADE[g] && SUBJ_NAME_BY_GRADE[g][sid]) || sid;
}

function formatScoreNum(n) {
  if (n === null || n === undefined || n === '' || isNaN(Number(n))) return '--';
  const r = Math.round(Number(n) * 10) / 10;
  return Math.floor(r) === r ? String(r) : r.toFixed(1);
}

function addDaysYmd(ymd, delta) {
  const p = String(ymd).split('-').map(Number);
  const d = new Date(Date.UTC(p[0], (p[1] || 1) - 1, (p[2] || 1) + delta));
  const pad = function (n) { return String(n).padStart(2, '0'); };
  return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
}

function shortText(s, maxLen) {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > maxLen ? t.slice(0, maxLen) + '…' : t;
}

function checkKey(propName, supplied) {
  const expected = String(PropertiesService.getScriptProperties().getProperty(propName) || '').trim();
  if (!expected) throw new Error('尚未在指令碼屬性設定 ' + propName);
  const got = String(supplied || '').trim();
  if (!got || got !== expected) return false;
  return true;
}

/* ==================== 試算表初始化與讀寫 ==================== */
function ensureSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('找不到綁定的試算表，請從 Google 試算表開啟「擴充功能 → Apps Script」');

  // 1. 每日成績
  let sDaily = ss.getSheetByName(SHEET_DAILY);
  if (!sDaily) {
    sDaily = ss.insertSheet(SHEET_DAILY);
    sDaily.getRange('A:I').setNumberFormat('@');
    sDaily.getRange(1, 1, 1, 9).setValues([[
      '日期', '年級', '完成時間', '總分', '各科分數', '背誦記住/總數', '已完成科數', '已推播', '詳細資料JSON'
    ]]);
  } else if (sDaily.getLastRow() === 0) {
    sDaily.getRange('A:I').setNumberFormat('@');
    sDaily.getRange(1, 1, 1, 9).setValues([[
      '日期', '年級', '完成時間', '總分', '各科分數', '背誦記住/總數', '已完成科數', '已推播', '詳細資料JSON'
    ]]);
  }

  // 2. 明細
  let sDetail = ss.getSheetByName(SHEET_DETAIL);
  if (!sDetail) {
    sDetail = ss.insertSheet(SHEET_DETAIL);
    sDetail.getRange('A:F').setNumberFormat('@');
    sDetail.getRange(1, 1, 1, 6).setValues([[
      '日期', '年級', '科目', '類型', '題目內容', '對錯'
    ]]);
  } else if (sDetail.getLastRow() === 0) {
    sDetail.getRange('A:F').setNumberFormat('@');
    sDetail.getRange(1, 1, 1, 6).setValues([[
      '日期', '年級', '科目', '類型', '題目內容', '對錯'
    ]]);
  }

  // 3. 訂閱
  let sSubs = ss.getSheetByName(SHEET_SUBS);
  if (!sSubs) {
    sSubs = ss.insertSheet(SHEET_SUBS);
    sSubs.getRange('A:C').setNumberFormat('@');
    sSubs.getRange(1, 1, 1, 3).setValues([[
      '裝置名稱', 'subscription JSON', '建立時間'
    ]]);
  } else if (sSubs.getLastRow() === 0) {
    sSubs.getRange('A:C').setNumberFormat('@');
    sSubs.getRange(1, 1, 1, 3).setValues([[
      '裝置名稱', 'subscription JSON', '建立時間'
    ]]);
  }

  return { daily: sDaily, detail: sDetail, subs: sSubs };
}

function getVapidKeys() {
  const props = PropertiesService.getScriptProperties();
  let raw = props.getProperty(PROP_VAPID);
  if (!raw) {
    raw = JSON.stringify(wpVapidKeys(studyPrim()));
    props.setProperty(PROP_VAPID, raw);
  }
  return JSON.parse(raw);
}

/* ==================== 訂閱管理（「訂閱」分頁） ==================== */
function readSubscriptions() {
  const s = ensureSheets().subs;
  const last = s.getLastRow();
  if (last < 2) return [];
  const rows = s.getRange(2, 1, last - 1, 3).getDisplayValues();
  const out = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (!r[1]) continue;
    try {
      const sub = JSON.parse(r[1]);
      if (sub && sub.endpoint && sub.p256dh && sub.auth) {
        out.push({
          row: i + 2,
          device: r[0] || '裝置',
          sub: sub,
          createdAt: r[2] || '',
        });
      }
    } catch (e) { /* skip broken row */ }
  }
  return out;
}

function saveSubscriptionRow(device, subObj) {
  const s = ensureSheets().subs;
  const keys = subObj.keys || {};
  const clean = {
    endpoint: String(subObj.endpoint || '').trim(),
    p256dh: String(keys.p256dh || subObj.p256dh || '').trim(),
    auth: String(keys.auth || subObj.auth || '').trim(),
  };
  if (!/^https:\/\//.test(clean.endpoint) || !clean.p256dh || !clean.auth) {
    throw new Error('通知訂閱資料不完整');
  }
  const devName = String(device || '家長手機').trim().slice(0, 40) || '家長手機';
  const nowStr = nowTaipei('yyyy/MM/dd HH:mm');
  const existing = readSubscriptions();
  const found = existing.find(function (item) { return item.sub.endpoint === clean.endpoint; });
  if (found) {
    s.getRange(found.row, 1, 1, 3).setNumberFormat('@').setValues([[devName, JSON.stringify(clean), nowStr]]);
  } else {
    const row = s.getLastRow() + 1;
    s.getRange(row, 1, 1, 3).setNumberFormat('@').setValues([[devName, JSON.stringify(clean), nowStr]]);
  }
  return { device: devName, createdAt: nowStr, id: clean.endpoint.slice(-12) };
}

function removeSubscriptionsByEndpoints(endpoints) {
  if (!endpoints || !endpoints.length) return 0;
  const set = {};
  endpoints.forEach(function (ep) { set[String(ep)] = true; });
  const s = ensureSheets().subs;
  const existing = readSubscriptions();
  let removed = 0;
  for (let i = existing.length - 1; i >= 0; i--) {
    if (set[existing[i].sub.endpoint]) {
      s.deleteRow(existing[i].row);
      removed++;
    }
  }
  return removed;
}

/* ==================== 推播送出 ==================== */
function pushToAll(msg) {
  const subs = readSubscriptions();
  if (!subs.length) return { sent: 0, codes: [], text: '尚未有訂閱裝置' };
  const vapid = getVapidKeys();
  const prim = studyPrim();
  const payload = JSON.stringify(msg);
  const reqs = subs.map(function (item) {
    const r = wpRequest(item.sub, payload, vapid, prim, VAPID_SUBJECT);
    r.payload = prim.toB(r.payload);
    return r;
  });
  const resList = UrlFetchApp.fetchAll(reqs);
  const expired = [];
  const codes = [];
  resList.forEach(function (res, i) {
    const c = res.getResponseCode();
    codes.push(c);
    if (c === 404 || c === 410) expired.push(subs[i].sub.endpoint);
  });
  if (expired.length) removeSubscriptionsByEndpoints(expired);
  const summary = nowTaipei('yyyy/MM/dd HH:mm') + ' ' + codes.join(',');
  PropertiesService.getScriptProperties().setProperty(PROP_LAST_PUSH, summary);
  return { sent: subs.length, codes: codes, removed: expired.length, text: '已送出 ' + subs.length + ' 台裝置（' + codes.join('、') + '）' };
}

function buildCompletionPush(record) {
  const g = normGrade(record.grade);
  const gName = gradeLabel(g);
  const modeTag = record.termModeTag ? '【' + String(record.termModeTag) + '】' : '';
  const formalScore = record.formalScore !== false;

  if (record.type === 'term_summary' && record.reportCardSummary) {
    const rc = record.reportCardSummary;
    const subjTxt = (rc.bySubject || []).map(function (s) {
      return (s.name || s.id) + ' ' + (Number(s.mastery) || 0) + '%';
    }).join('・');
    const cardTxt = rc.cards ? ('背誦卡熟練 ' + (Number(rc.cards.mastered) || 0) + '/' + (Number(rc.cards.total) || 0)) : '';
    const achvTxt = rc.achievements ? ('成就 ' + (Number(rc.achievements.unlockedCount) || 0) + '/' + (Number(rc.achievements.totalCount) || 0)) : '';
    let body = [subjTxt, cardTxt, achvTxt].filter(Boolean).join('｜');
    if (body.length > 180) body = body.slice(0, 179) + '…';
    return {
      title: '🎓 ' + gName + '【總結週】學期成績單摘要',
      body: body || '點擊開啟爸媽看板查看完整學期成績單。',
      tag: 'study-summary-' + g + '-' + record.date,
      url: './?grade=' + g + '&date=' + encodeURIComponent(record.date),
      grade: g,
      date: record.date,
    };
  }

  const scoreStr = formatScoreNum(record.totalScore);
  const title = formalScore
    ? ('📚 ' + gName + modeTag + ' 今日學習完成｜最後評分 ' + scoreStr + ' 分')
    : ('📚 ' + gName + modeTag + ' 今日學習完成');

  const scores = record.scores || {};
  const subjParts = [];
  SUBJ_ORDER.forEach(function (sid) {
    if (scores[sid] !== undefined && scores[sid] !== null && scores[sid] !== '') {
      subjParts.push(subjNameOf(g, sid) + ' ' + formatScoreNum(scores[sid]));
    }
  });
  const segs = [];
  if (subjParts.length) segs.push(subjParts.join('・'));

  const cards = record.cards || {};
  if (Number(cards.total) > 0) {
    segs.push('背誦 ' + Number(cards.remember || 0) + '/' + Number(cards.total));
  }

  if (record.postExamReview && Array.isArray(record.postExamReview.top3) && record.postExamReview.top3.length) {
    const weakTxt = record.postExamReview.top3.slice(0, 3).map(function (it) {
      return (it.subjName || subjNameOf(g, it.s)) + ':' + shortText(it.text || '', 16);
    }).join('、');
    segs.push('考後檢討：' + weakTxt);
  }

  if (record.reportCardSummary && Array.isArray(record.reportCardSummary.bySubject)) {
    const rcTxt = record.reportCardSummary.bySubject.map(function (s) {
      return (s.name || s.id) + (Number(s.mastery) || 0) + '%';
    }).join(' ');
    segs.push('學期成績單：' + rcTxt);
  }

  const topWrong = Array.isArray(record.topWrong) ? record.topWrong : [];
  if (topWrong.length) {
    const firstWrong = shortText(topWrong[0].q || topWrong[0].text || '', 26);
    if (firstWrong) segs.push('最常錯：' + firstWrong);
  }

  const untaught = Array.isArray(record.untaught) ? record.untaught : [];
  if (untaught.length) {
    segs.push('還沒教：' + untaught.length + ' 題');
  }

  let body = segs.join('｜');
  if (body.length > 180) body = body.slice(0, 179) + '…';

  return {
    title: title,
    body: body || '點擊開啟爸媽看板查看今日完整學習紀錄。',
    tag: 'study-done-' + g + '-' + record.date,
    url: './?grade=' + g + '&date=' + encodeURIComponent(record.date),
    grade: g,
    date: record.date,
  };
}

function buildReminderPush(grade, dateStr, doneCount, totalSubjects) {
  const g = normGrade(grade);
  const gName = gradeLabel(g);
  const done = Number(doneCount) || 0;
  const total = Number(totalSubjects) || 5;
  return {
    title: '⏰ ' + gName + ' 今天還沒完成學習（已完成 ' + done + '/' + total + ' 科）',
    body: done > 0
      ? '今天還差 ' + (total - done) + ' 科還沒完成，點此打開看板查看進度。'
      : '今天 5 科都還沒開始做，記得提醒孩子完成今日學習！',
    tag: 'study-remind-' + g + '-' + dateStr,
    url: './?grade=' + g + '&date=' + encodeURIComponent(dateStr),
    grade: g,
    date: dateStr,
  };
}

/* ==================== 每日成績與明細寫入 ==================== */
function formatSubjScoresText(grade, scores) {
  const g = normGrade(grade);
  const parts = [];
  SUBJ_ORDER.forEach(function (sid) {
    if (scores && scores[sid] !== undefined && scores[sid] !== null && scores[sid] !== '') {
      parts.push(subjNameOf(g, sid) + ' ' + formatScoreNum(scores[sid]));
    }
  });
  return parts.join('・');
}

function mergeBestScores(oldScores, newScores) {
  const merged = {};
  SUBJ_ORDER.forEach(function (sid) {
    const a = oldScores && oldScores[sid] !== undefined && oldScores[sid] !== null && oldScores[sid] !== '' ? Number(oldScores[sid]) : null;
    const b = newScores && newScores[sid] !== undefined && newScores[sid] !== null && newScores[sid] !== '' ? Number(newScores[sid]) : null;
    if (a !== null && b !== null) merged[sid] = Math.max(a, b);
    else if (b !== null) merged[sid] = b;
    else if (a !== null) merged[sid] = a;
  });
  return merged;
}

function replaceDetailsForDayGrade(dateStr, grade, record) {
  const sDetail = ensureSheets().detail;
  const gName = gradeLabel(grade);
  const last = sDetail.getLastRow();
  if (last >= 2) {
    const keys = sDetail.getRange(2, 1, last - 1, 2).getDisplayValues();
    for (let i = keys.length - 1; i >= 0; i--) {
      if (keys[i][0] === dateStr && (keys[i][1] === gName || normGrade(keys[i][1]) === grade)) {
        sDetail.deleteRow(i + 2);
      }
    }
  }

  const rowsToAdd = [];
  const details = Array.isArray(record.details) ? record.details : [];
  if (details.length) {
    details.forEach(function (d) {
      rowsToAdd.push([
        dateStr,
        gName,
        String(d.subjName || subjNameOf(grade, d.s || '')),
        String(d.type || '題目'),
        shortText(d.content || d.q || '', 160),
        String(d.result || ''),
      ]);
    });
  } else {
    (record.topWrong || []).forEach(function (w) {
      rowsToAdd.push([
        dateStr,
        gName,
        String(w.subjName || subjNameOf(grade, w.s || '')),
        '題目',
        shortText(w.q || '', 160),
        '錯 ' + (Number(w.wrongCount) || 1) + ' 次',
      ]);
    });
    if (record.cards && Number(record.cards.total) > 0) {
      rowsToAdd.push([
        dateStr,
        gName,
        '全科',
        '背誦',
        '今日背誦卡統計',
        Number(record.cards.remember || 0) + '/' + Number(record.cards.total),
      ]);
    }
    (record.untaught || []).forEach(function (u) {
      rowsToAdd.push([
        dateStr,
        gName,
        String(u.subjName || subjNameOf(grade, u.s || '')),
        '還沒教',
        shortText(u.q || '', 160),
        u.suspicious ? '曾答對' : '待學',
      ]);
    });
  }

  if (rowsToAdd.length) {
    const startRow = sDetail.getLastRow() + 1;
    sDetail.getRange(startRow, 1, rowsToAdd.length, 6).setNumberFormat('@').setValues(rowsToAdd);
  }
}

function handleReport(body) {
  if (!checkKey(PROP_SHARED_KEY, body.key)) {
    return { ok: false, error: 'unauthorized' };
  }
  const sheets = ensureSheets();

  // 測試連線（遊戲家長專區「測試送出」按鈕）
  if (body.test === true) {
    const subs = readSubscriptions();
    return {
      ok: true,
      test: true,
      message: '連線與共用密碼驗證成功！（目前有 ' + subs.length + ' 台家長裝置已訂閱通知）',
      subscribers: subs.length,
    };
  }

  const g = normGrade(body.grade);
  if (!g) throw new Error('年級參數不正確（需為 5 或 7）');
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date || '')) ? String(body.date) : todayTaipei();
  const totalSubjects = Number(body.totalSubjects) || 5;
  const incomingScores = body.scores && typeof body.scores === 'object' ? body.scores : {};
  const scoreKeys = SUBJ_ORDER.filter(function (sid) {
    return incomingScores[sid] !== undefined && incomingScores[sid] !== null && incomingScores[sid] !== '';
  });
  const doneCount = body.doneCount !== undefined ? Number(body.doneCount) : scoreKeys.length;
  const allDone = body.allDone !== undefined ? Boolean(body.allDone) : (doneCount >= totalSubjects);

  const sDaily = sheets.daily;
  const last = sDaily.getLastRow();
  let existingRow = -1;
  let existingMeta = null;
  let alreadyPushed = false;
  let prevTotal = null;
  let prevCompletedAt = '';

  if (last >= 2) {
    const rows = sDaily.getRange(2, 1, last - 1, 9).getDisplayValues();
    for (let i = rows.length - 1; i >= 0; i--) {
      if (rows[i][0] === dateStr && normGrade(rows[i][1]) === g) {
        existingRow = i + 2;
        prevCompletedAt = rows[i][2] || '';
        prevTotal = rows[i][3] !== '' && !isNaN(Number(rows[i][3])) ? Number(rows[i][3]) : null;
        alreadyPushed = rows[i][7] === 'Y';
        try { existingMeta = rows[i][8] ? JSON.parse(rows[i][8]) : null; } catch (e) { existingMeta = null; }
        break;
      }
    }
  }

  const mergedScores = mergeBestScores(existingMeta && existingMeta.scores, incomingScores);
  const mergedDoneCount = Math.max(doneCount, Number(existingMeta && existingMeta.doneCount) || 0, Object.keys(mergedScores).length);
  const mergedAllDone = allDone || Boolean(existingMeta && existingMeta.allDone) || (mergedDoneCount >= totalSubjects);

  let incomingTotal = body.totalScore !== undefined && body.totalScore !== null && body.totalScore !== '' ? Number(body.totalScore) : null;
  if (incomingTotal === null && mergedAllDone) {
    let sum = 0, cnt = 0;
    SUBJ_ORDER.forEach(function (sid) {
      if (mergedScores[sid] !== undefined) { sum += Number(mergedScores[sid]); cnt++; }
    });
    if (cnt > 0) incomingTotal = Math.round((sum / cnt) * 10) / 10;
  }

  // 同年級同日更新為最高分
  let bestTotal = incomingTotal;
  if (prevTotal !== null && (bestTotal === null || prevTotal > bestTotal)) {
    bestTotal = prevTotal;
  }
  const completedAt = mergedAllDone
    ? (prevCompletedAt || String(body.completedAt || nowTaipei('HH:mm')))
    : '';

  const cards = body.cards && typeof body.cards === 'object' ? {
    remember: Number(body.cards.remember) || 0,
    total: Number(body.cards.total) || 0,
    learned: Number(body.cards.learned) || 0,
    mastered: Number(body.cards.mastered) || 0,
    allTotal: Number(body.cards.allTotal) || 0,
  } : (existingMeta && existingMeta.cards ? existingMeta.cards : { remember: 0, total: 0, learned: 0, mastered: 0, allTotal: 0 });

  const topWrong = Array.isArray(body.topWrong)
    ? body.topWrong.slice(0, 5)
    : (existingMeta && Array.isArray(existingMeta.topWrong) ? existingMeta.topWrong : []);

  const untaught = Array.isArray(body.untaught)
    ? body.untaught.slice(0, 20)
    : (existingMeta && Array.isArray(existingMeta.untaught) ? existingMeta.untaught : []);

  const record = {
    date: dateStr,
    grade: g,
    gradeName: gradeLabel(g),
    completedAt: completedAt,
    type: body.type || 'daily',
    termMode: String(body.termMode || (existingMeta && existingMeta.termMode) || 'normal'),
    termModeTag: String(body.termModeTag || (existingMeta && existingMeta.termModeTag) || ''),
    termModeLabel: String(body.termModeLabel || (existingMeta && existingMeta.termModeLabel) || ''),
    formalScore: body.formalScore !== undefined ? Boolean(body.formalScore) : (existingMeta ? existingMeta.formalScore !== false : true),
    allDone: mergedAllDone,
    doneCount: mergedDoneCount,
    totalSubjects: totalSubjects,
    totalScore: bestTotal,
    scores: mergedScores,
    cards: cards,
    topWrong: topWrong,
    untaught: untaught,
    postExamReview: body.postExamReview || (existingMeta && existingMeta.postExamReview) || null,
    reportCardSummary: body.reportCardSummary || (existingMeta && existingMeta.reportCardSummary) || null,
    updatedAt: nowTaipei('yyyy/MM/dd HH:mm'),
  };

  // 第一次完成時（或總結週第一天成績單摘要）推播給所有訂閱者；之後分數更新只寫表不推播
  const isSummaryPush = body.type === 'term_summary' && Boolean(body.reportCardSummary);
  const shouldPush = isSummaryPush || (mergedAllDone && !alreadyPushed);
  const pushedFlag = (alreadyPushed || (mergedAllDone && shouldPush)) ? 'Y' : '';

  const cardText = cards.total > 0 ? (cards.remember + '/' + cards.total) : '0/0';
  const rowValues = [
    dateStr,
    gradeLabel(g),
    completedAt,
    bestTotal !== null ? formatScoreNum(bestTotal) : '',
    formatSubjScoresText(g, mergedScores),
    cardText,
    mergedDoneCount + '/' + totalSubjects,
    pushedFlag,
    JSON.stringify(record),
  ];

  const targetRow = existingRow >= 2 ? existingRow : sDaily.getLastRow() + 1;
  sDaily.getRange(targetRow, 1, 1, 9).setNumberFormat('@').setValues([rowValues]);

  // 寫入「明細」分頁（覆蓋當天該年級的明細）
  replaceDetailsForDayGrade(dateStr, g, Object.assign({}, record, { details: body.details }));

  let pushResult = null;
  if (shouldPush) {
    pushResult = pushToAll(buildCompletionPush(record));
  }

  return {
    ok: true,
    date: dateStr,
    grade: g,
    allDone: mergedAllDone,
    totalScore: bestTotal,
    pushed: shouldPush,
    pushResult: pushResult,
    message: shouldPush ? '已記錄並推播給家長' : '已更新今日最高分紀錄',
  };
}

/* ==================== 爸媽看板讀取 ==================== */
function getBoardData(todayStr) {
  const today = todayStr || todayTaipei();
  const sheets = ensureSheets();
  const sDaily = sheets.daily;
  const last = sDaily.getLastRow();

  const dates14 = [];
  for (let i = 13; i >= 0; i--) dates14.push(addDaysYmd(today, -i));
  const minDate = dates14[0];

  const byGradeDate = { '5': {}, '7': {} };
  if (last >= 2) {
    const rows = sDaily.getRange(2, 1, last - 1, 9).getDisplayValues();
    rows.forEach(function (r) {
      const d = String(r[0] || '').trim();
      const g = normGrade(r[1]);
      if (!g || !d || d < minDate || d > today) return;
      let meta = null;
      try { meta = r[8] ? JSON.parse(r[8]) : null; } catch (e) { meta = null; }
      if (!meta) {
        const doneMatch = String(r[6] || '').match(/^(\d+)/);
        const cardMatch = String(r[5] || '').match(/^(\d+)\s*\/\s*(\d+)/);
        const tot = r[3] !== '' && !isNaN(Number(r[3])) ? Number(r[3]) : null;
        meta = {
          date: d,
          grade: g,
          gradeName: gradeLabel(g),
          completedAt: r[2] || '',
          allDone: tot !== null || (doneMatch && Number(doneMatch[1]) >= 5),
          doneCount: doneMatch ? Number(doneMatch[1]) : (tot !== null ? 5 : 0),
          totalSubjects: 5,
          totalScore: tot,
          scores: {},
          cards: cardMatch ? { remember: Number(cardMatch[1]), total: Number(cardMatch[2]) } : { remember: 0, total: 0 },
          topWrong: [],
          untaught: [],
        };
      }
      byGradeDate[g][d] = meta;
    });
  }

  const gradesOut = {};
  ['5', '7'].forEach(function (g) {
    const map = byGradeDate[g];
    const days = dates14.map(function (d) {
      const rec = map[d] || null;
      return {
        date: d,
        allDone: rec ? Boolean(rec.allDone) : false,
        doneCount: rec ? (Number(rec.doneCount) || 0) : 0,
        totalScore: rec && rec.totalScore !== undefined ? rec.totalScore : null,
        completedAt: rec ? (rec.completedAt || '') : '',
      };
    });
    gradesOut[g] = {
      grade: g,
      name: gradeLabel(g),
      subjectNames: SUBJ_NAME_BY_GRADE[g],
      today: map[today] || null,
      records: map,
      trend14: days,
    };
  });

  const subs = readSubscriptions().map(function (item) {
    return { device: item.device, createdAt: item.createdAt, id: item.sub.endpoint.slice(-12) };
  });

  return {
    ok: true,
    today: today,
    vapidPublicKey: getVapidKeys().publicKey,
    lastPush: PropertiesService.getScriptProperties().getProperty(PROP_LAST_PUSH) || '',
    subs: subs,
    grades: gradesOut,
  };
}

/* ==================== 每日 21:00 未完成檢查 ==================== */
function checkDailyIncomplete(dateOverride) {
  const today = dateOverride || todayTaipei();
  const sheets = ensureSheets();
  const sDaily = sheets.daily;
  const last = sDaily.getLastRow();

  const status = {
    '5': { allDone: false, doneCount: 0, totalSubjects: 5 },
    '7': { allDone: false, doneCount: 0, totalSubjects: 5 },
  };

  if (last >= 2) {
    const rows = sDaily.getRange(2, 1, last - 1, 9).getDisplayValues();
    rows.forEach(function (r) {
      if (String(r[0] || '').trim() !== today) return;
      const g = normGrade(r[1]);
      if (!g || !status[g]) return;
      let meta = null;
      try { meta = r[8] ? JSON.parse(r[8]) : null; } catch (e) { meta = null; }
      if (meta) {
        status[g].allDone = Boolean(meta.allDone);
        status[g].doneCount = Number(meta.doneCount) || 0;
        status[g].totalSubjects = Number(meta.totalSubjects) || 5;
      } else {
        const doneMatch = String(r[6] || '').match(/^(\d+)/);
        const tot = r[3] !== '' && !isNaN(Number(r[3])) ? Number(r[3]) : null;
        status[g].doneCount = doneMatch ? Number(doneMatch[1]) : (tot !== null ? 5 : 0);
        status[g].allDone = tot !== null || status[g].doneCount >= 5;
      }
    });
  }

  const pushed = [];
  ['5', '7'].forEach(function (g) {
    if (!status[g].allDone) {
      const msg = buildReminderPush(g, today, status[g].doneCount, status[g].totalSubjects);
      const res = pushToAll(msg);
      pushed.push({ grade: g, title: msg.title, result: res });
    }
  });

  return { ok: true, date: today, status: status, pushed: pushed };
}

/* ==================== Web App 入口 ==================== */
function doGet() {
  return jsonOut({
    ok: true,
    service: 'hero-game-study-push',
    today: todayTaipei(),
    message: '請使用 POST 存取（action: report / subscribe / unsubscribe / board）',
  });
}

function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    const action = String(body.action || '').trim();

    if (action === 'report') {
      const lock = LockService.getScriptLock();
      lock.waitLock(20000);
      try {
        const res = handleReport(body);
        SpreadsheetApp.flush();
        return jsonOut(res);
      } finally {
        lock.releaseLock();
      }
    }

    if (action === 'subscribe') {
      if (!checkKey(PROP_PARENT_KEY, body.key)) return jsonOut({ ok: false, error: 'unauthorized' });
      const lock = LockService.getScriptLock();
      lock.waitLock(20000);
      try {
        const saved = saveSubscriptionRow(body.device, body.subscription || body.sub || {});
        SpreadsheetApp.flush();
        return jsonOut({
          ok: true,
          message: '已開啟這台裝置的通知（' + saved.device + '）',
          device: saved,
          vapidPublicKey: getVapidKeys().publicKey,
          subs: readSubscriptions().map(function (x) {
            return { device: x.device, createdAt: x.createdAt, id: x.sub.endpoint.slice(-12) };
          }),
        });
      } finally {
        lock.releaseLock();
      }
    }

    if (action === 'unsubscribe') {
      if (!checkKey(PROP_PARENT_KEY, body.key)) return jsonOut({ ok: false, error: 'unauthorized' });
      const lock = LockService.getScriptLock();
      lock.waitLock(20000);
      try {
        const ep = body.endpoint || (body.subscription && body.subscription.endpoint) || '';
        if (ep) removeSubscriptionsByEndpoints([ep]);
        SpreadsheetApp.flush();
        return jsonOut({ ok: true, message: '已關閉這台裝置的通知' });
      } finally {
        lock.releaseLock();
      }
    }

    if (action === 'board') {
      if (!checkKey(PROP_PARENT_KEY, body.key)) return jsonOut({ ok: false, error: 'unauthorized' });
      return jsonOut(getBoardData());
    }

    if (action === 'test_push') {
      if (!checkKey(PROP_PARENT_KEY, body.key)) return jsonOut({ ok: false, error: 'unauthorized' });
      const res = pushToAll({
        title: '📚 星光勇者・家長通知測試',
        body: '收到這則就代表孩子完成今日學習或 21:00 未完成提醒會送到這支手機！',
        tag: 'study-test',
        url: './',
      });
      return jsonOut({ ok: true, message: res.text, result: res });
    }

    return jsonOut({ ok: false, error: 'unknown_action: ' + action });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

/* ==================== 一鍵初始化與排程設定 ==================== */
function setup() {
  ensureSheets();
  const vapid = getVapidKeys();
  const props = PropertiesService.getScriptProperties();
  const hasShared = Boolean(props.getProperty(PROP_SHARED_KEY));
  const hasParent = Boolean(props.getProperty(PROP_PARENT_KEY));

  const lines = [
    '=== 星光勇者・每日學習推播 初始化完成 ===',
    '1. 已建立／確認試算表分頁：每日成績、明細、訂閱',
    '2. VAPID 公鑰（已自動存於指令碼屬性 STUDY_VAPID，私鑰不外流）：',
    '   ' + vapid.publicKey,
    '3. 指令碼屬性檢查：',
    '   SHARED_KEY（孩子 iPad 送成績用）：' + (hasShared ? '已設定' : '⚠️ 尚未設定，請到「專案設定 → 指令碼屬性」新增'),
    '   PARENT_KEY（爸媽看板與訂閱用）：' + (hasParent ? '已設定' : '⚠️ 尚未設定，請到「專案設定 → 指令碼屬性」新增'),
    '4. 下一步：',
    '   (a) 設定好 SHARED_KEY 與 PARENT_KEY',
    '   (b) 執行一次 setupTriggers() 建立每日 21:00 未完成檢查',
    '   (c) 點右上角「部署 → 新增部署作業 → 網頁應用程式」（執行身分：我、誰可以存取：所有人）',
    '   (d) 複製 /exec 網址，填入遊戲「家長專區 → 學習」以及「爸媽看板」',
  ];
  Logger.log(lines.join('\n'));
  return { ok: true, vapidPublicKey: vapid.publicKey, hasShared: hasShared, hasParent: hasParent };
}

function setupTriggers() {
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function (t) {
    if (t.getHandlerFunction() === 'checkDailyIncomplete') {
      ScriptApp.deleteTrigger(t);
    }
  });
  ScriptApp.newTrigger('checkDailyIncomplete')
    .timeBased()
    .atHour(21)
    .nearMinute(0)
    .everyDays(1)
    .inTimezone(TZ)
    .create();
  Logger.log('已建立每日 21:00（Asia/Taipei）未完成學習檢查觸發器：checkDailyIncomplete');
  return { ok: true, handler: 'checkDailyIncomplete', hour: 21, timezone: TZ };
}
