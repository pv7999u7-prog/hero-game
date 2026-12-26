// 星光勇者：背景音樂（Web Audio 即時合成，旋律為本遊戲原創）＋戰鬥音效（CC0 真實錄音，見 assets/sfx/CREDITS.txt；載入前或載不到時用合成音代替）
const LS_M = 'hero_music', LS_S = 'hero_sfx';
let ctx = null, master = null, musicBus = null, sfxBus = null, noiseBuf = null;
const lsGet = (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
let musicOn = lsGet(LS_M) !== '0', sfxOn = lsGet(LS_S) !== '0', ducked = false;
const MUSIC_VOL = 0.32, SFX_VOL = 0.75;

function init() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
  master = ctx.createGain(); master.gain.value = 0.9;
  master.connect(comp); comp.connect(ctx.destination);
  musicBus = ctx.createGain(); musicBus.gain.value = musicOn ? MUSIC_VOL : 0; musicBus.connect(master);
  sfxBus = ctx.createGain(); sfxBus.gain.value = sfxOn ? SFX_VOL : 0; sfxBus.connect(master);
  loadClips();
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}
// iOS / Chrome：第一次觸控後才能出聲
function unlock() {
  if (!init()) return;
  if (ctx.state !== 'running') { const r = ctx.resume(); if (r && r.catch) r.catch(() => {}); }   // iOS 被來電／鎖屏打斷時是 'interrupted'
  if (!unlock.done) {   // iOS 需要在手勢內播一個空聲音；確定真的跑起來才算解鎖成功，否則下次觸控再試
    try { const b = ctx.createBufferSource(); b.buffer = ctx.createBuffer(1, 1, 22050); b.connect(ctx.destination); b.start(0); } catch (_) {}
    const ok = () => { if (unlock.done || ctx.state !== 'running') return; unlock.done = true; if (want) startMusic(want.name, want.ch, true); };
    ok(); setTimeout(ok, 120);
  }
}
['pointerdown', 'touchstart', 'touchend', 'click', 'keydown'].forEach(ev => window.addEventListener(ev, unlock, { capture: true, passive: true }));
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  const r = document.hidden ? ctx.suspend() : unlock.done ? ctx.resume() : null;
  if (r && r.catch) r.catch(() => {});
});

// ---------- 合成小工具 ----------
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
function env(g, t, a, peak, dur, rel = 0.08) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.4), t + Math.max(a + 0.01, dur));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + rel);
}
function tone(out, { f = 440, to = null, type = 'sine', vol = 0.3, a = 0.005, dur = 0.15, rel = 0.06, t = 0, lp = 0, det = 0 }) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (det) o.detune.value = det;
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  let n = o;
  if (lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; o.connect(fl); n = fl; }
  n.connect(g); g.connect(out);
  env(g, t, a, vol, dur, rel);
  o.start(t); o.stop(t + dur + rel + 0.02);
}
function noise(out, { type = 'bandpass', f = 1000, to = null, q = 1, vol = 0.3, a = 0.003, dur = 0.15, rel = 0.05, t = 0 }) {
  const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true;
  fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (to) fl.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  s.connect(fl); fl.connect(g); g.connect(out);
  env(g, t, a, vol, dur, rel);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + rel + 0.02);
}

// ---------- 音效 ----------
// 強化的 8 聲「登」：由慢到快，第幾秒響、第幾秒揭曉；畫面跟著同一份時間
export const ENH_AT = [0, 0.72, 1.33, 1.85, 2.3, 2.68, 2.99, 3.27], ENH_END = 3.5;
const lastPlay = {};
const THR_KEY = { crit: 'hit', bigBoom: 'boom', thunder: 'boom', ice: 'boom', kill: 'kill', bossKill: 'kill', hitk: 'hit', hitm: 'hit' };
const THR_GAP = { hit: 0.06, boom: 0.12, kill: 0.07, bossWarn: 0.35 };   // 同類聲音最短間隔（一招打一群不會疊到爆音）
const S = {
  swing: (t) => { noise(sfxBus, { f: 700, to: 2600, q: 1.4, vol: 0.22, dur: 0.11, t }); },
  swing3: (t) => { noise(sfxBus, { f: 400, to: 2200, q: 1.2, vol: 0.32, dur: 0.18, t }); tone(sfxBus, { f: 220, to: 90, type: 'triangle', vol: 0.18, dur: 0.16, t }); },
  bolt: (t) => { tone(sfxBus, { f: 880, to: 1500, type: 'square', vol: 0.07, dur: 0.09, lp: 3000, t }); tone(sfxBus, { f: 1320, to: 1980, vol: 0.1, dur: 0.12, t }); },
  hit: (t) => { noise(sfxBus, { type: 'lowpass', f: 2200, vol: 0.22, dur: 0.05, t }); tone(sfxBus, { f: 190, to: 70, vol: 0.28, dur: 0.08, t }); },
  crit: (t) => { S.hit(t); tone(sfxBus, { f: 1560, to: 2100, type: 'triangle', vol: 0.14, dur: 0.12, t }); noise(sfxBus, { type: 'highpass', f: 4000, vol: 0.12, dur: 0.08, t }); },
  hurt: (t) => { tone(sfxBus, { f: 330, to: 120, type: 'square', vol: 0.1, dur: 0.16, lp: 1400, t }); noise(sfxBus, { type: 'lowpass', f: 900, vol: 0.2, dur: 0.08, t }); },
  block: (t) => { [1180, 1730].forEach(f => tone(sfxBus, { f, type: 'triangle', vol: 0.12, dur: 0.12, rel: 0.15, t })); noise(sfxBus, { type: 'highpass', f: 3000, vol: 0.1, dur: 0.04, t }); },
  perfect: (t) => { S.block(t); [76, 83, 88].forEach((m, i) => tone(sfxBus, { f: mtof(m + 12), type: 'sine', vol: 0.12, dur: 0.12, rel: 0.25, t: t + 0.05 + i * 0.05 })); },
  dodge: (t) => { noise(sfxBus, { type: 'highpass', f: 1800, to: 600, vol: 0.18, dur: 0.18, t }); },
  perfectDodge: (t) => { noise(sfxBus, { type: 'bandpass', f: 2200, to: 4200, q: 1.5, vol: 0.16, dur: 0.16, t }); [81, 88, 93].forEach((m, i) => tone(sfxBus, { f: mtof(m), type: 'sine', vol: 0.11, dur: 0.1, rel: 0.22, t: t + i * 0.045 })); },
  miss: (t) => { tone(sfxBus, { f: 900, to: 1300, vol: 0.06, dur: 0.06, t }); },
  kill: (t) => { tone(sfxBus, { f: 520, to: 1250, type: 'triangle', vol: 0.14, dur: 0.09, t }); tone(sfxBus, { f: 1760, vol: 0.06, dur: 0.06, rel: 0.12, t: t + 0.06 }); },
  bossKill: (t) => { S.boom(t); [60, 64, 67, 72, 76].forEach((m, i) => tone(sfxBus, { f: mtof(m + 12), type: 'triangle', vol: 0.14, dur: 0.18, rel: 0.4, t: t + 0.25 + i * 0.08 })); },
  boom: (t) => { tone(sfxBus, { f: 140, to: 38, vol: 0.38, dur: 0.35, rel: 0.2, t }); noise(sfxBus, { type: 'lowpass', f: 1600, to: 200, vol: 0.3, dur: 0.35, rel: 0.2, t }); },
  bigBoom: (t) => { S.boom(t); tone(sfxBus, { f: 90, to: 30, type: 'triangle', vol: 0.25, dur: 0.6, rel: 0.3, t }); noise(sfxBus, { type: 'highpass', f: 2500, to: 6000, vol: 0.15, dur: 0.4, t }); },
  ice: (t) => { [2100, 2640, 3150, 3960].forEach((f, i) => tone(sfxBus, { f, type: 'sine', vol: 0.07, dur: 0.06, rel: 0.25, t: t + i * 0.03 })); noise(sfxBus, { type: 'highpass', f: 5000, vol: 0.18, dur: 0.2, t }); S.boom(t); },
  thunder: (t) => { noise(sfxBus, { type: 'lowpass', f: 3000, to: 300, vol: 0.35, dur: 0.3, rel: 0.25, t }); tone(sfxBus, { f: 110, to: 40, vol: 0.3, dur: 0.3, t }); },
  // 技能施放
  cast_spin: (t) => { for (let i = 0; i < 3; i++) noise(sfxBus, { f: 500, to: 2400, q: 1.5, vol: 0.2, dur: 0.16, t: t + i * 0.17 }); },
  cast_bash: (t) => { noise(sfxBus, { type: 'lowpass', f: 600, to: 2200, vol: 0.3, dur: 0.3, t }); tone(sfxBus, { f: 160, to: 70, type: 'triangle', vol: 0.3, dur: 0.25, t: t + 0.05 }); },
  cast_roar: (t) => { tone(sfxBus, { f: 110, to: 220, type: 'sawtooth', vol: 0.13, a: 0.05, dur: 0.6, lp: 900, t }); tone(sfxBus, { f: 165, to: 330, type: 'sawtooth', vol: 0.09, a: 0.05, dur: 0.6, lp: 1200, t }); [67, 71, 74, 79].forEach((m, i) => tone(sfxBus, { f: mtof(m), type: 'triangle', vol: 0.1, dur: 0.12, rel: 0.25, t: t + 0.35 + i * 0.06 })); },
  cast_leap: (t) => { noise(sfxBus, { f: 300, to: 1800, q: 1, vol: 0.2, dur: 0.4, t }); tone(sfxBus, { f: 250, to: 700, type: 'triangle', vol: 0.1, dur: 0.35, t }); },
  cast_judge: (t) => { [60, 64, 67, 72, 76, 79].forEach((m, i) => tone(sfxBus, { f: mtof(m + 12), type: 'triangle', vol: 0.1, a: 0.02, dur: 0.5, rel: 0.4, t: t + i * 0.1 })); tone(sfxBus, { f: 260, to: 1040, vol: 0.08, a: 0.2, dur: 0.9, t }); },
  cast_fire: (t) => { noise(sfxBus, { f: 400, to: 1400, q: 0.8, vol: 0.22, a: 0.05, dur: 0.45, t }); tone(sfxBus, { f: 200, to: 600, type: 'sawtooth', vol: 0.07, a: 0.05, dur: 0.4, lp: 1500, t }); },
  cast_nova: (t) => { [1760, 2217, 2637].forEach((f, i) => tone(sfxBus, { f, to: f * 1.5, vol: 0.06, a: 0.08, dur: 0.35, t: t + i * 0.04 })); noise(sfxBus, { type: 'highpass', f: 4000, vol: 0.1, a: 0.1, dur: 0.35, t }); },
  cast_heal: (t) => { [72, 76, 79, 84, 88].forEach((m, i) => tone(sfxBus, { f: mtof(m), type: 'sine', vol: 0.11, dur: 0.14, rel: 0.35, t: t + i * 0.07 })); },
  cast_blink: (t) => { tone(sfxBus, { f: 1800, to: 300, vol: 0.12, dur: 0.12, t }); tone(sfxBus, { f: 300, to: 2400, vol: 0.12, dur: 0.14, t: t + 0.12 }); },
  cast_storm: (t) => { tone(sfxBus, { f: 55, to: 110, type: 'sawtooth', vol: 0.14, a: 0.2, dur: 0.9, lp: 500, t }); [84, 88, 91, 96].forEach((m, i) => tone(sfxBus, { f: mtof(m), vol: 0.05, a: 0.05, dur: 0.3, rel: 0.3, t: t + i * 0.12 })); },
  cast_summon: (t) => { [62, 66, 69, 74, 78].forEach((m, i) => tone(sfxBus, { f: mtof(m), type: 'triangle', vol: 0.11, dur: 0.12, rel: 0.3, t: t + i * 0.06 })); noise(sfxBus, { f: 800, to: 3000, vol: 0.12, a: 0.1, dur: 0.4, t }); },
  cancel: (t) => { tone(sfxBus, { f: 520, to: 330, type: 'square', vol: 0.06, dur: 0.08, lp: 1500, t }); tone(sfxBus, { f: 330, to: 220, type: 'square', vol: 0.06, dur: 0.1, lp: 1500, t: t + 0.09 }); },
  // 戰況
  bossIntro: (t) => { [45, 44, 45, 48].forEach((m, i) => tone(sfxBus, { f: mtof(m), type: 'sawtooth', vol: 0.16, a: 0.03, dur: i === 3 ? 0.7 : 0.18, lp: 1100, t: t + i * 0.22 })); tone(sfxBus, { f: 55, to: 40, vol: 0.35, dur: 1.2, t }); },
  bossWarn: (t) => { tone(sfxBus, { f: 520, to: 660, type: 'triangle', vol: 0.14, a: 0.01, dur: 0.12, rel: 0.08, t }); tone(sfxBus, { f: 780, to: 1040, type: 'triangle', vol: 0.16, a: 0.01, dur: 0.18, rel: 0.14, t: t + 0.14 }); tone(sfxBus, { f: 390, to: 310, type: 'sawtooth', vol: 0.06, a: 0.01, dur: 0.24, lp: 1200, t }); },
  wave: (t) => { tone(sfxBus, { f: mtof(79), type: 'triangle', vol: 0.1, dur: 0.1, t }); tone(sfxBus, { f: mtof(84), type: 'triangle', vol: 0.1, dur: 0.15, rel: 0.2, t: t + 0.1 }); },
  levelUp: (t) => { [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => tone(sfxBus, { f: mtof(m + 12), type: 'triangle', vol: 0.12, dur: 0.1, rel: 0.3, t: t + i * 0.06 })); },
  win: (t) => { const n = [[72, 0.12], [72, 0.12], [76, 0.12], [79, 0.3], [77, 0.15], [79, 0.15], [84, 0.6]]; let x = t; n.forEach(([m, d]) => { tone(sfxBus, { f: mtof(m), type: 'square', vol: 0.06, dur: d * 0.9, lp: 2800, t: x }); tone(sfxBus, { f: mtof(m - 12), type: 'triangle', vol: 0.1, dur: d * 0.9, t: x }); x += d; }); },
  lose: (t) => { [67, 66, 65, 64].forEach((m, i) => tone(sfxBus, { f: mtof(m), type: 'triangle', vol: 0.12, dur: i === 3 ? 0.8 : 0.28, t: t + i * 0.32 })); },
  // 戰利品／道具
  loot0: (t) => { tone(sfxBus, { f: 1320, type: 'triangle', vol: 0.08, dur: 0.05, rel: 0.12, t }); },
  loot1: (t) => { [1320, 1760].forEach((f, i) => tone(sfxBus, { f, type: 'triangle', vol: 0.09, dur: 0.05, rel: 0.15, t: t + i * 0.06 })); },
  loot2: (t) => { [1320, 1661, 1976].forEach((f, i) => tone(sfxBus, { f, type: 'triangle', vol: 0.1, dur: 0.06, rel: 0.2, t: t + i * 0.06 })); },
  loot3: (t) => { [72, 76, 79, 83, 84, 88, 91, 96].forEach((m, i) => tone(sfxBus, { f: mtof(m), type: 'sine', vol: 0.12, dur: 0.1, rel: 0.4, t: t + i * 0.05 })); noise(sfxBus, { type: 'highpass', f: 6000, vol: 0.1, a: 0.1, dur: 0.6, t }); },
  potion: (t) => { for (let i = 0; i < 3; i++) tone(sfxBus, { f: 300 + i * 80, to: 700 + i * 120, vol: 0.14, dur: 0.08, t: t + i * 0.09 }); [76, 84].forEach((m, i) => tone(sfxBus, { f: mtof(m), vol: 0.08, dur: 0.1, rel: 0.3, t: t + 0.3 + i * 0.08 })); },
  click: (t) => { tone(sfxBus, { f: 1100, to: 800, type: 'triangle', vol: 0.06, dur: 0.03, rel: 0.03, t }); },
  buy: (t) => { tone(sfxBus, { f: 1568, type: 'square', vol: 0.05, dur: 0.06, lp: 4000, t }); tone(sfxBus, { f: 2093, type: 'square', vol: 0.05, dur: 0.15, rel: 0.2, lp: 4000, t: t + 0.07 }); },
  // 強化：登～ ×6 逐級升高（成功失敗前半段一樣，留懸念）→ 成功「登登！」高音／失敗「凳⋯⋯」低音往下掉
  enhanceRoll: (t) => { [60, 62, 64, 65, 67, 69, 71, 72].forEach((m, i) => { const at = t + ENH_AT[i], v = 0.11 + i * 0.009, k = 1 - i * 0.09; tone(sfxBus, { f: mtof(m), type: 'triangle', vol: v, a: 0.006, dur: 0.26 * k, rel: 0.55 * k, t: at }); tone(sfxBus, { f: mtof(m + 12), type: 'sine', vol: v * 0.55, a: 0.006, dur: 0.2 * k, rel: 0.5 * k, t: at }); tone(sfxBus, { f: 150, to: 70, type: 'sine', vol: 0.12, dur: 0.09, t: at }); }); },
  enhanceOk: (t) => { [[84, 0, 0.08], [88, 0.13, 0.34]].forEach(([m, d, l]) => { tone(sfxBus, { f: mtof(m), type: 'triangle', vol: 0.17, a: 0.005, dur: l, rel: 0.5, t: t + d }); tone(sfxBus, { f: mtof(m + 12), type: 'sine', vol: 0.09, a: 0.005, dur: l, rel: 0.5, t: t + d }); }); },
  enhanceUp: (t) => { S.enhanceOk(t); [72, 76, 79].forEach(m => tone(sfxBus, { f: mtof(m), type: 'triangle', vol: 0.07, a: 0.01, dur: 0.45, rel: 0.6, t: t + 0.13 })); [91, 96, 100].forEach((m, i) => tone(sfxBus, { f: mtof(m), type: 'sine', vol: 0.09, dur: 0.1, rel: 0.45, t: t + 0.34 + i * 0.08 })); },
  enhanceFail: (t) => { tone(sfxBus, { f: 196, to: 98, type: 'triangle', vol: 0.24, a: 0.01, dur: 0.6, rel: 0.45, t }); tone(sfxBus, { f: 185, to: 92, type: 'square', vol: 0.05, a: 0.01, dur: 0.55, rel: 0.35, lp: 700, t }); tone(sfxBus, { f: 90, to: 45, type: 'sine', vol: 0.22, dur: 0.25, t }); },
  // 逛家園：大水晶柔和星光旋律、摸寵物、碰花草/燈飾
  crystalChime: (t) => { [72, 76, 79, 84, 88, 91, 96].forEach((m, i) => { tone(sfxBus, { f: mtof(m), type: 'sine', vol: 0.11, a: 0.012, dur: 0.18, rel: 0.55, t: t + i * 0.095 }); tone(sfxBus, { f: mtof(m + 12), type: 'triangle', vol: 0.035, a: 0.015, dur: 0.14, rel: 0.4, t: t + i * 0.095 + 0.02 }); }); },
  petHappy: (t) => { [79, 84, 88].forEach((m, i) => tone(sfxBus, { f: mtof(m), type: 'sine', vol: 0.1, a: 0.008, dur: 0.09, rel: 0.18, t: t + i * 0.065 })); },
  rustle: (t) => { noise(sfxBus, { type: 'bandpass', f: 2400, to: 3600, q: 2.0, vol: 0.1, dur: 0.12, rel: 0.08, t }); tone(sfxBus, { f: 1046, to: 1318, type: 'sine', vol: 0.07, dur: 0.09, rel: 0.16, t: t + 0.03 }); },
};
// 符文記憶音階（1～8：C5～C6 明亮清脆鐘聲）
const RUNE_SCALE = [72, 74, 76, 77, 79, 81, 83, 84];
export function runeNote(idx = 0) {
  if (!sfxOn || !ctx || ctx.state !== 'running') return;
  const m = RUNE_SCALE[((idx | 0) % RUNE_SCALE.length + RUNE_SCALE.length) % RUNE_SCALE.length];
  const t = ctx.currentTime;
  try {
    tone(sfxBus, { f: mtof(m), type: 'sine', vol: 0.15, a: 0.008, dur: 0.22, rel: 0.35, t });
    tone(sfxBus, { f: mtof(m + 12), type: 'triangle', vol: 0.06, a: 0.01, dur: 0.14, rel: 0.25, t: t + 0.015 });
  } catch (_) {}
}
// 節奏格擋專用背景節拍音效（固定拍點，含低音鼓＋和弦＋清脆拍子）
const RHYTHM_CHORDS = [
  [60, 64, 67],
  [57, 60, 64],
  [53, 57, 60],
  [55, 59, 62],
];
export function rhythmBeat(beatIdx = 0) {
  if (!ctx || ctx.state !== 'running') return;
  const out = musicOn ? musicBus : (sfxOn ? sfxBus : null);
  if (!out) return;
  const t = ctx.currentTime;
  const inBar = ((beatIdx | 0) % 4 + 4) % 4;
  const barIdx = (Math.floor((beatIdx | 0) / 4) % RHYTHM_CHORDS.length + RHYTHM_CHORDS.length) % RHYTHM_CHORDS.length;
  const chord = RHYTHM_CHORDS[barIdx];
  try {
    if (inBar === 0 || inBar === 2) {
      tone(out, { f: inBar === 0 ? 155 : 138, to: 46, type: 'sine', vol: inBar === 0 ? 0.42 : 0.34, dur: 0.13, rel: 0.06, t });
      tone(out, { f: mtof(chord[0] - 12), type: 'triangle', vol: 0.18, dur: 0.16, lp: 650, t });
    } else {
      noise(out, { type: 'bandpass', f: 1950, q: 1.0, vol: 0.19, dur: 0.08, t });
      tone(out, { f: 560, to: 340, type: 'triangle', vol: 0.11, dur: 0.06, t });
    }
    if (inBar === 0) {
      chord.forEach(m => tone(out, { f: mtof(m + 12), type: 'triangle', vol: 0.06, a: 0.01, dur: 0.24, rel: 0.16, t }));
    }
    noise(out, { type: 'highpass', f: 7200, vol: inBar === 0 ? 0.065 : 0.04, dur: 0.025, rel: 0.02, t });
  } catch (_) {}
}
// ---------- 真實錄音的戰鬥音效：全部接在同一個檔案，[開始秒, 長度] ----------
const CLIP = {
  bigBoom: [[0.0, 1.509]],
  block: [[1.5591, 0.256], [1.865, 0.281]],
  bolt: [[2.1958, 0.348], [2.5935, 0.344]],
  boom: [[2.9872, 1.093], [4.1298, 1.085]],
  cast_bash: [[5.2647, 0.562]],
  cast_blink: [[5.8771, 0.447]],
  cast_chain: [[6.3738, 0.787]],
  cast_crush: [[7.2107, 0.831]],
  cast_fire: [[8.092, 0.938]],
  cast_flame: [[9.0802, 0.911]],
  cast_heal: [[10.0415, 1.152]],
  cast_judge: [[11.2436, 1.271]],
  cast_leap: [[12.5645, 0.794]],
  cast_nova: [[13.409, 0.884]],
  cast_roar: [[14.343, 0.984]],
  cast_spin: [[15.377, 0.891]],
  cast_storm: [[16.3179, 1.292]],
  cast_summon: [[17.6596, 1.273]],
  cast_vortex: [[18.983, 1.271]],
  crit: [[20.3042, 0.345]],
  dodge: [[20.6996, 0.296]],
  hitk: [[21.0454, 0.316], [21.4118, 0.28], [21.7422, 0.288]],
  hitm: [[22.0806, 0.296], [22.4265, 0.292]],
  hurt: [[22.7685, 0.31]],
  ice: [[23.1284, 0.946]],
  kill: [[24.1241, 0.463]],
  perfect: [[24.6372, 0.486]],
  swing3: [[25.1735, 0.446]],
  swing: [[25.6699, 0.351], [26.0713, 0.358], [26.4796, 0.307]],
  thunder: [[26.8367, 1.174], [28.0603, 1.176]],
};
const CLIP_VOL = { swing: 0.34, swing3: 0.46, hitk: 0.5, hitm: 0.46, crit: 0.62, kill: 0.46, hurt: 0.5, dodge: 0.36, bolt: 0.34, block: 0.55, perfect: 0.6, bigBoom: 0.85, boom: 0.62, ice: 0.62, thunder: 0.6, cast_heal: 0.5, cast_summon: 0.5 };
const CLIP_ALT = { hitk: 'hit', hitm: 'hit' };   // 沒有錄音時改用哪個合成音
let clipBuf = null, clipTry = 0;
function loadClips() {
  if (clipBuf || clipTry >= 3 || !ctx) return; clipTry++;
  fetch('assets/sfx/battle.wav').then(r => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).then(b => new Promise((ok, no) => { const p = ctx.decodeAudioData(b, ok, no); if (p && p.catch) p.catch(() => {}); })).then(b => { clipBuf = b; }).catch(() => { setTimeout(loadClips, 8000); });
}
const lastClip = {};
function clip(name, t) {
  const L = CLIP[name]; if (!clipBuf || !L) return false;
  let i = (Math.random() * L.length) | 0; if (L.length > 1 && i === lastClip[name]) i = (i + 1) % L.length; lastClip[name] = i;   // 不連續播同一段
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = clipBuf; s.playbackRate.value = 0.94 + Math.random() * 0.12; g.gain.value = CLIP_VOL[name] ?? 0.56;
  s.connect(g); g.connect(sfxBus); s.start(t, L[i][0], L[i][1]); return true;
}
// 同一個聲音 50ms 內最多 2 次（一招打到一群怪不會爆音）
export function sfx(name, delay = 0) {
  if (!sfxOn || !ctx || ctx.state !== 'running' || !(S[name] || CLIP[name])) return;
  const key = THR_KEY[name] || name, gap = THR_GAP[key] || 0.05, now = ctx.currentTime;
  if (now - (lastPlay[key] ?? -9) < gap) return;
  lastPlay[key] = now;
  try { if (!clip(name, now + delay)) (S[name] || S[CLIP_ALT[name]])(now + delay); } catch (_) {}
}

// ---------- 背景音樂（步進編曲，可無縫循環） ----------
// 旋律字元：0~9,a~e = 音階第幾音（兩個八度），'-' 延長，'.' 休止
const MAJ = [0, 2, 4, 5, 7, 9, 11], HMIN = [0, 2, 3, 5, 7, 8, 11];
const SONGS = {
  camp: {
    bpm: 84, root: 60, scale: MAJ, chords: [0, 5, 3, 4], lead: 'sine', leadVol: 0.13, arp: true, pad: true,
    mel: ['4--2-4-7---6-4--', '5--4-2-0---2----', '3--5-7-9---7-5--', '6--5-4-2---1----'],
    bass: 'x-------x-------', kick: '', snare: '', hat: '',
  },
  battle: {
    bpm: 128, root: 57, scale: MAJ, chords: [5, 3, 0, 4], lead: 'square', leadVol: 0.06, arp: false, pad: false,
    mel: ['9.9.b-9-7.7-5-4-', '7.7.9-7-5---3-4-', '4.4.5-7-9---b-c-', 'b.9.7-6-4---6---'],
    bass: 'x.xox.xox.xox.xo', kick: 'x...x...x...x.x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
  },
  boss: {
    bpm: 146, root: 50, scale: HMIN, chords: [0, 5, 3, 4], lead: 'sawtooth', leadVol: 0.045, arp: false, pad: false,
    mel: ['7---6-7-9-a-9-7-', '7---5-4-2---4---', '5---4-5-7-9-7-5-', '4-6-7-9-b-9-6-4-'],
    bass: 'xxoxxxoxxxoxxxox', kick: 'x..xx..xx..xx.x.', snare: '....x.......x..x', hat: 'xxxxxxxxxxxxxxxx',
  },
};
const CH_SHIFT = [0, 2, -2, 3, 5];   // 每章換調、速度略快一點，聽起來不一樣
let cur = null, want = null, timer = null;
function degToMidi(sg, deg) { const sc = sg.scale; return sg.root + Math.floor(deg / 7) * 12 + sc[((deg % 7) + 7) % 7]; }
const DEG = (c) => parseInt(c, 16);
function playStep(sg, step, t, out) {
  const spb = 60 / sg.bpm / 4, bar = Math.floor(step / 16) % 4, s = step % 16, ch = sg.chords[bar];
  const tri = [ch, ch + 2, ch + 4].map(d => degToMidi(sg, d));
  // 旋律
  const line = sg.mel[bar], c = line[s];
  if (c && c !== '-' && c !== '.') {
    let len = 1; while (s + len < 16 && line[s + len] === '-') len++;
    const m = degToMidi(sg, DEG(c)) + 12;
    tone(out, { f: mtof(m), type: sg.lead, vol: sg.leadVol, a: 0.01, dur: spb * len * 0.85, rel: 0.08, lp: sg.lead === 'sine' ? 0 : 2600, t });
    if (sg.lead === 'sine') tone(out, { f: mtof(m), type: 'triangle', vol: sg.leadVol * 0.4, dur: spb * len * 0.85, det: 7, t });
  }
  // 低音
  const b = sg.bass[s];
  if (b === 'x' || b === 'o') {
    let len = 1; while (s + len < 16 && sg.bass[s + len] === '-') len++;
    tone(out, { f: mtof(tri[0] - 24 + (b === 'o' ? 12 : 0)), type: sg.arp ? 'sine' : 'triangle', vol: sg.arp ? 0.2 : 0.22, dur: spb * len * 0.8, lp: 700, t });
  }
  // 琶音／和弦墊底
  if (sg.arp && s % 2 === 0) tone(out, { f: mtof(tri[(s / 2) % 3] + (s >= 8 ? 12 : 0)), type: 'triangle', vol: 0.05, dur: spb * 1.6, rel: 0.2, t });
  if (sg.pad && s === 0) tri.forEach(m => tone(out, { f: mtof(m), type: 'sine', vol: 0.035, a: 0.4, dur: spb * 15, rel: 0.4, t }));
  if (!sg.arp && s % 4 === 2) tri.forEach(m => tone(out, { f: mtof(m), type: 'square', vol: 0.015, dur: spb * 0.7, lp: 1800, t }));
  // 鼓
  if (sg.kick[s] === 'x') { tone(out, { f: 150, to: 45, vol: 0.45, dur: 0.12, rel: 0.05, t }); }
  if (sg.snare[s] === 'x') { noise(out, { f: 1800, q: 0.7, vol: 0.18, dur: 0.09, t }); tone(out, { f: 220, to: 160, type: 'triangle', vol: 0.08, dur: 0.06, t }); }
  if (sg.hat[s] === 'x') noise(out, { type: 'highpass', f: 7000, vol: s % 4 === 0 ? 0.06 : 0.035, dur: 0.025, rel: 0.02, t });
}
function startMusic(name, ch = 0, force = false) {
  ch = Math.max(0, ch | 0);
  want = { name, ch };
  if (!ctx || !unlock.done) return;
  if (!force && cur && cur.name === name && cur.ch === ch) return;
  // 舊曲淡出
  if (cur) { const o = cur, v = o.g.gain.value; o.g.gain.cancelScheduledValues(ctx.currentTime); o.g.gain.setValueAtTime(v, ctx.currentTime); o.g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.8); setTimeout(() => o.g.disconnect(), 1200); cur = null; }
  if (ducked) duck(false);
  if (!name || !SONGS[name]) { if (timer) { clearInterval(timer); timer = null; } return; }
  const base = SONGS[name], k = CH_SHIFT[ch % CH_SHIFT.length];
  const sg = { ...base, root: base.root + k, bpm: base.bpm + (name === 'camp' ? 0 : ch * 3) };
  const g = ctx.createGain(); g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.8); g.connect(musicBus);
  cur = { name, ch, sg, g, step: 0, next: ctx.currentTime + 0.1 };
  if (!timer) timer = setInterval(tick, 30);
}
function tick() {
  if (!cur || !ctx || ctx.state !== 'running') return;
  const spb = 60 / cur.sg.bpm / 4;
  if (cur.next < ctx.currentTime - 0.3) cur.next = ctx.currentTime + 0.05;   // 從背景回來不要一次補播一大堆
  while (cur.next < ctx.currentTime + 0.15) {
    if (musicOn) playStep(cur.sg, cur.step, cur.next, cur.g);
    cur.step = (cur.step + 1) % 64; cur.next += spb;
  }
}
export function music(name, ch = 0) { startMusic(name, ch); }
export function stopMusic() { startMusic(null); }

// ---------- 開關（存在這台裝置，不進存檔） ----------
export function isMusicOn() { return musicOn; }
export function isSfxOn() { return sfxOn; }
const musicLevel = () => musicOn ? (ducked ? MUSIC_VOL * 0.35 : MUSIC_VOL) : 0;
export function setMusic(on) {
  musicOn = !!on; lsSet(LS_M, musicOn ? '1' : '0');
  if (musicBus) musicBus.gain.setTargetAtTime(musicLevel(), ctx.currentTime, 0.1);
}
// 暫停時音樂變小聲
export function duck(on) {
  ducked = !!on;
  if (musicBus) musicBus.gain.setTargetAtTime(musicLevel(), ctx.currentTime, 0.15);
}
export function setSfx(on) {
  sfxOn = !!on; lsSet(LS_S, sfxOn ? '1' : '0');
  if (sfxBus) sfxBus.gain.setTargetAtTime(sfxOn ? SFX_VOL : 0, ctx.currentTime, 0.1);
}
