// Boss 專屬招式框架：每隻 Boss 的招式寫在 bossmoves_a.js（第 1～3 章）與 bossmoves_b.js（第 3～5 章）
// 這裡提供共用工具：預警圈、命中判定、粒子發射器、合作同步。招式檔只透過 api 做事，不直接碰 game.js。
import * as THREE from 'three';
import installA from './bossmoves_a.js?v=20270101e';
import installB from './bossmoves_b.js?v=20270101e';
import installC from './bossmoves_c.js?v=20270101e';
import installMob from './mobfx.js?v=20270101e';
import installPlus from './bossplus.js?v=20270101e';
import installLuxe from './bossluxe.js?v=20270101e';

const TAU = Math.PI * 2;
// ---------- 粒子貼圖：實色＋描邊，亮地面也看得清楚 ----------
const SHAPES = {
  dot: (x) => { x.beginPath(); x.arc(32, 32, 20, 0, TAU); },
  smoke: (x) => { x.beginPath(); [[24, 36, 14], [40, 38, 13], [32, 24, 14], [18, 28, 9], [46, 26, 9]].forEach(([a, b, r]) => { x.moveTo(a + r, b); x.arc(a, b, r, 0, TAU); }); },
  leaf: (x) => { x.beginPath(); x.moveTo(32, 5); x.quadraticCurveTo(56, 26, 32, 59); x.quadraticCurveTo(8, 26, 32, 5); },
  petal: (x) => { x.beginPath(); x.moveTo(32, 8); x.bezierCurveTo(54, 10, 52, 44, 32, 56); x.bezierCurveTo(12, 44, 10, 10, 32, 8); },
  shard: (x) => { x.beginPath(); x.moveTo(32, 3); x.lineTo(45, 36); x.lineTo(32, 61); x.lineTo(19, 36); x.closePath(); },
  rock: (x) => { x.beginPath(); x.moveTo(20, 10); x.lineTo(44, 8); x.lineTo(57, 28); x.lineTo(48, 52); x.lineTo(22, 55); x.lineTo(7, 34); x.closePath(); },
  flame: (x) => { x.beginPath(); x.moveTo(35, 4); x.bezierCurveTo(36, 20, 54, 28, 52, 44); x.bezierCurveTo(50, 58, 40, 61, 32, 61); x.bezierCurveTo(20, 61, 12, 54, 13, 42); x.bezierCurveTo(14, 32, 24, 28, 35, 4); },
  drop: (x) => { x.beginPath(); x.moveTo(32, 5); x.bezierCurveTo(38, 22, 52, 32, 52, 44); x.arc(32, 42, 19, 0, Math.PI); x.bezierCurveTo(12, 32, 26, 22, 32, 5); },
  bone: (x) => { x.beginPath(); [[20, 13], [44, 13], [20, 51], [44, 51]].forEach(([a, b]) => { x.moveTo(a + 9, b); x.arc(a, b, 9, 0, TAU); }); x.rect(25, 13, 14, 38); },
  star: (x) => { x.beginPath(); for (let k = 0; k < 10; k++) { const q = k * Math.PI / 5 - Math.PI / 2, L = k % 2 ? 12 : 28; x[k ? 'lineTo' : 'moveTo'](32 + Math.cos(q) * L, 33 + Math.sin(q) * L); } x.closePath(); },
  moon: (x) => { x.beginPath(); x.arc(32, 32, 25, 0.9, 5.4); x.arc(43, 32, 20, 4.9, 1.4, true); x.closePath(); },
  flake: (x) => { x.beginPath(); for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3, c = Math.cos(a), s = Math.sin(a), n = 4.5; x.moveTo(32 + c * 28 - s * n, 32 + s * 28 + c * n); x.lineTo(32 + c * 28 + s * n, 32 + s * 28 - c * n); x.lineTo(32 - c * 28 + s * n, 32 - s * 28 - c * n); x.lineTo(32 - c * 28 - s * n, 32 - s * 28 + c * n); x.closePath(); } },
  sword: (x) => { x.beginPath(); x.moveTo(32, 2); x.lineTo(39, 14); x.lineTo(37, 42); x.lineTo(48, 42); x.lineTo(48, 48); x.lineTo(36, 48); x.lineTo(36, 61); x.lineTo(28, 61); x.lineTo(28, 48); x.lineTo(16, 48); x.lineTo(16, 42); x.lineTo(27, 42); x.lineTo(25, 14); x.closePath(); },
};
const texes = {};
function ptTex(shape, col, edge) {
  const key = shape + col + edge; if (texes[key]) return texes[key];
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
  (SHAPES[shape] || SHAPES.dot)(x);
  x.lineJoin = 'round'; x.lineWidth = 3.5; x.strokeStyle = edge; x.stroke();
  const c0 = new THREE.Color(col), hx = (c) => '#' + c.getHexString(), g = x.createLinearGradient(14, 6, 48, 60); g.addColorStop(0, hx(c0.clone().lerp(new THREE.Color('#ffffff'), 0.62))); g.addColorStop(0.45, col); g.addColorStop(1, hx(c0.clone().lerp(new THREE.Color(edge), 0.45))); x.fillStyle = g; x.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return texes[key] = t;
}
// 柔邊粒子貼圖：puff＝蓬鬆煙團、fire＝火舌團、glow＝柔光點、chip＝碎塊
const softs = {};
function softTex(kind) {
  if (softs[kind]) return softs[kind];
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d');
  const blob = (cx, cy, r, v, a) => { const g = x.createRadialGradient(cx - r * 0.25, cy - r * 0.3, 0, cx, cy, r); g.addColorStop(0, `rgba(${v},${v},${v},${a})`); g.addColorStop(0.55, `rgba(${v * 0.82 | 0},${v * 0.82 | 0},${v * 0.82 | 0},${a * 0.7})`); g.addColorStop(1, `rgba(${v * 0.6 | 0},${v * 0.6 | 0},${v * 0.6 | 0},0)`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); };
  if (kind === 'glow') { blob(64, 64, 62, 255, 0.9); blob(64, 64, 26, 255, 1); }
  else if (kind === 'chip') { x.beginPath(); [[40, 30], [82, 24], [104, 62], [86, 100], [46, 104], [22, 68]].forEach(([a, c], i) => x[i ? 'lineTo' : 'moveTo'](a, c)); x.closePath(); const g = x.createLinearGradient(30, 20, 96, 108); g.addColorStop(0, '#fff'); g.addColorStop(0.5, '#a0a0a0'); g.addColorStop(1, '#404040'); x.fillStyle = g; x.fill(); }
  else if (kind === 'fire') { for (let i = 0; i < 15; i++) { const k = i / 14, w = Math.sin(k * Math.PI * 0.9 + 0.25) * 25; blob(64 + Math.sin(i * 2.4) * w * 0.55, 108 - k * 86, 27 - k * 15, 190 + (i * 37) % 66, 0.42); } blob(64, 82, 30, 255, 0.55); }
  else { for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 9 + (i * 53 % 29); blob(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 26 + (i * 31 % 13), 165 + (i * 47 % 90), 0.36); } blob(56, 52, 30, 255, 0.35); }
  const t = new THREE.CanvasTexture(cv); return softs[kind] = t;
}
// ---------- 粒子發射器：一次發射＝一個 Points，軌跡全在 GPU 算 ----------
const PATHS = { burst: 0, fall: 1, swirl: 2, line: 3, converge: 4, ring: 5, fountain: 6, orbit: 7 };
const VS = `
attribute vec4 aS; attribute vec2 aB; uniform float uT, uLife, uStag, uR, uR0, uH, uL, uW, uSize, uPix, uTurn, uG; uniform int uMode; varying float vA, vRot, vL, vS;
uniform float uGrow;
void main(){
  vS = aS.z;
  float b = aB.x * uStag, l = (uT - b) / uLife; vA = step(0.0, l) * step(l, 1.0); l = clamp(l, 0.0, 1.0);
  float a = aS.x * 6.28318, e = 1.0 - (1.0 - l) * (1.0 - l); vec3 p = vec3(0.0);
  if (uMode == 0) { float up = 0.25 + 0.75 * aS.y; p = vec3(cos(a) * (0.35 + 0.65 * aS.z) * uR * e, uH * up * e - uG * l * l, sin(a) * (0.35 + 0.65 * aS.z) * uR * e); p.y = max(p.y, 0.05); }
  else if (uMode == 1) { float r = sqrt(aS.y) * uR; p = vec3(cos(a) * r, uH * (1.0 - l), sin(a) * r); }
  else if (uMode == 2) { float h = l, q = a + l * uTurn * 6.28318; float r = mix(uR0, uR, h) * (0.75 + 0.4 * aS.z); p = vec3(cos(q) * r, uH * h, sin(q) * r); }
  else if (uMode == 3) { p = vec3((aS.y - 0.5) * uW, uH * 4.0 * l * (1.0 - l) * (0.4 + 0.6 * aS.z) + 0.1, uL * aB.x); }
  else if (uMode == 4) { float r = uR * (1.0 - e) * (0.6 + 0.4 * aS.z) + uR0; p = vec3(cos(a) * r, uH * (0.15 + 0.85 * aS.y) * (1.0 - 0.5 * e), sin(a) * r); }
  else if (uMode == 5) { float r = mix(uR0, uR, e); p = vec3(cos(a) * r, uH * 4.0 * l * (1.0 - l) * (0.35 + 0.65 * aS.z) + 0.1, sin(a) * r); }
  else if (uMode == 6) { float r = uR * (0.2 + 0.8 * aS.y) * l; p = vec3(cos(a) * r, uH * 4.0 * l * (1.0 - l) * (0.5 + 0.5 * aS.z), sin(a) * r); }
  else { float q = a + l * uTurn * 6.28318; p = vec3(cos(q) * uR, uH * (0.2 + 0.8 * aS.y), sin(q) * uR); }
  vL = l; vRot = aS.w * 6.28318 + (aS.z - 0.5) * 9.0 * l;
  vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
  float gr = uGrow > 0.5 ? mix(0.55, 1.55, sqrt(l)) : uGrow < -0.5 ? (0.5 + 1.0 * smoothstep(0.0, 0.18, l)) * (1.0 - 0.65 * l) : smoothstep(0.0, 0.12, l) * (1.0 - 0.3 * l);
  gl_PointSize = vA * uSize * gr * (0.6 + 0.8 * aB.y) * uPix / -mv.z;
}`;
// 顏色隨生命從 uC0（熱）→ uC1（主色）→ uC2（冷卻）；uAdd 越大越像發光（預乘透明度混色，亮地面也看得見）
const FS_HEAD = `
uniform sampler2D uTex; uniform float uSpin, uOp, uSoft, uAdd; uniform vec3 uC0, uC1, uC2; varying float vA, vRot, vL, vS;`;
const FS_MAIN = `
void main(){
  if (vA < 0.5) discard;
  vec2 q = gl_PointCoord - 0.5; float r = vRot * uSpin, c = cos(r), s = sin(r); q = mat2(c, -s, s, c) * q + 0.5;
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) discard;
  vec4 t = texture2D(uTex, q); float a = t.a * uOp * smoothstep(0.0, 0.08, vL); vec3 col = t.rgb;
  if (uSoft > 0.5) {
    float w = clamp(vL + (vS - 0.5) * 0.18, 0.0, 1.0); vec3 rp = w < 0.4 ? mix(uC0, uC1, smoothstep(0.0, 0.4, w)) : mix(uC1, uC2, smoothstep(0.4, 1.0, w));
    col = rp * (0.55 + 0.6 * t.r); a *= 1.0 - smoothstep(0.45, 1.0, vL);
  } else a *= 1.0 - smoothstep(0.72, 1.0, vL);
  if (a < 0.01) discard;
  float ad = uSoft > 0.5 ? uAdd * (1.0 - vL * 0.7) : 0.0;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - ad));
}`;
const FS = FS_HEAD + FS_MAIN;
// 圖案 → 柔邊粒子（t 貼圖、add 發光程度、grow 1 長大／-1 先大後縮、k 尺寸倍率）；葉子、骨頭、雪花、劍等保留圖案
const SOFT = { smoke: { t: 'puff', add: 0, grow: 1, k: 1.7, spin: 0.35 }, flame: { t: 'fire', add: 0.62, grow: -1, k: 1.75, spin: 0.16 }, dot: { t: 'glow', add: 0.7, grow: -1, k: 1.35 }, chip: { t: 'chip', add: 0, grow: 0, k: 0.9, spin: 1 }, rock: { t: 'chip', add: 0, grow: 0, k: 1.1, spin: 1 } };
const WHITE = new THREE.Color('#ffffff'), BLACK = new THREE.Color('#000000');
function ramp(U, o, sf) {   // hot／cool 沒給就由主色、描邊色推出來
  const c = U.uC1.value.set(o.col || '#ffffff'), lit = c.r + c.g + c.b;
  if (o.hot) U.uC0.value.set(o.hot); else U.uC0.value.copy(c).lerp(WHITE, sf.t === 'puff' || sf.t === 'chip' ? 0.35 : 0.68);
  if (o.cool) U.uC2.value.set(o.cool); else { U.uC2.value.set(o.edge || o.col || '#ffffff'); if (U.uC2.value.r + U.uC2.value.g + U.uC2.value.b > lit) U.uC2.value.copy(c).lerp(BLACK, 0.45); }
}
const swarms = {}, keepList = [];
/** 登記一種軌跡：body 要算出 p（位置）、l（0～1 的生命，<0 或 >1 不顯示）、sz（大小倍率） */
const defSwarm = (key, body) => { swarms[key] = `
attribute vec4 aS, aK; attribute vec2 aB; uniform float uT, uSize, uPix; uniform vec4 uQ1, uQ2; varying float vA, vRot, vL, vS;
void main(){ vS = aS.z; float a = aS.x * 6.28318, l = 0.0, sz = 1.0; vec3 p = vec3(0.0);
${body}
  vA = step(0.0, l) * step(l, 1.0); vL = clamp(l, 0.0, 1.0); vRot = aS.w * 6.28318 + (aS.z - 0.5) * 5.0 * uT;
  vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = vA * uSize * sz * uPix / -mv.z; }`; };
const swarmMat = (key) => new THREE.ShaderMaterial({ vertexShader: swarms[key], fragmentShader: FS, ...BL, uniforms: { uT: { value: 0 }, uSize: { value: 1 }, uPix: { value: 1 }, uSpin: { value: 1 }, uOp: { value: 1 }, uTex: { value: null }, uQ1: { value: new THREE.Vector4() }, uQ2: { value: new THREE.Vector4() }, ...softU() } });
let keepMat = null;
const BL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const softU = () => ({ uSoft: { value: 0 }, uAdd: { value: 0 }, uGrow: { value: 0 }, uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() } });
const newMat = () => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, ...BL, uniforms: Object.fromEntries(['uT', 'uLife', 'uStag', 'uR', 'uR0', 'uH', 'uL', 'uW', 'uSize', 'uPix', 'uTurn', 'uG', 'uSpin', 'uOp', 'uMode', 'uTex'].map(k => [k, { value: k === 'uTex' ? null : 0 }]).concat(Object.entries(softU()))) });

/** core＝game.js 給的基本功能；回傳 { moves, sets, warn, playFx, precompile } */
export function createBossMoves(core) {
  const moves = {}, sets = {}, fxs = {}, ults = {}, styles = {}, softs2 = {};
  const low = () => core.lowGfx();
  /** 發射粒子。at＝位置（y 是離地高度）。常用：shape col edge path n life stag R R0 H L W size spin rot follow turn g op */
  function emit(at, o = {}) {
    let n = Math.min(160, Math.max(1, Math.round(o.n || 24))); if (low()) n = Math.ceil(n * 0.55);
    if (!core.canFx()) return null;
    const life = o.life || 0.8, stag = o.stag || 0, geo = new THREE.BufferGeometry(), s = new Float32Array(n * 4), b = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) s[i * 4 + k] = Math.random(); b[i * 2] = (i + Math.random() * 0.6) / n; b[i * 2 + 1] = Math.random(); }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('aS', new THREE.BufferAttribute(s, 4)); geo.setAttribute('aB', new THREE.BufferAttribute(b, 2));
    const m = newMat(), U = m.uniforms, set = (k, v) => { U[k].value = v; };
    set('uLife', life); set('uStag', stag); set('uR', o.R ?? 2); set('uR0', o.R0 ?? 0); set('uH', o.H ?? 1.5); set('uL', o.L ?? 6); set('uW', o.W ?? 1); set('uSize', o.size ?? 0.45);
    set('uTurn', o.turn ?? 1); set('uG', o.g ?? 1.2); set('uSpin', o.spin ?? 1); set('uOp', o.op ?? 1); set('uMode', PATHS[o.path] ?? 0); 
    const sf = SOFT[o.shape || 'dot'];
    if (sf && !o.hard) { set('uSoft', 1); set('uTex', softTex(sf.t)); set('uAdd', o.add ?? sf.add); set('uGrow', sf.grow); set('uSize', (o.size ?? 0.45) * sf.k); ramp(U, o, sf); if (sf.spin !== undefined) set('uSpin', sf.spin * (o.spin ?? 1)); }
    else set('uTex', ptTex(o.shape || 'dot', o.col || '#ffffff', o.edge || '#ffffff'));
    const pts = new THREE.Points(geo, m); pts.frustumCulled = false; pts.position.set(at.x, at.y || 0, at.z); pts.rotation.y = o.rot || 0;
    return core.addFx(pts, life + stag, (g, k) => {
      U.uT.value = k * (life + stag); U.uPix.value = core.pix();
      if (o.follow) g.position.set(o.follow.x, at.y || 0, o.follow.z);
      if (o.while && !o.while()) return false;
    });
  }
  /** 自訂軌跡的大量粒子（一次畫完、全在 GPU 算）。key＝用 defSwarm 登記的軌跡；q1／q2＝四個數字的參數；extra＝每顆 4 個自訂數字；回傳 Points */
  function swarm(at, o) {
    if (!core.canFx()) return null;
    let n = Math.round(o.n); const lowK = low() ? 0.55 : 1; n = Math.max(8, Math.ceil(n * lowK));
    const geo = new THREE.BufferGeometry(), s = new Float32Array(n * 4), f = new Float32Array(n * 2), k4 = new Float32Array(n * 4), ex = o.extra, en = ex ? ex.length / 4 : 0;
    for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) { s[i * 4 + k] = Math.random(); if (en) k4[i * 4 + k] = ex[(i % en) * 4 + k]; } f[i * 2] = en ? Math.random() : (i + Math.random() * 0.6) / n; f[i * 2 + 1] = Math.random(); }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('aS', new THREE.BufferAttribute(s, 4)); geo.setAttribute('aB', new THREE.BufferAttribute(f, 2)); geo.setAttribute('aK', new THREE.BufferAttribute(k4, 4));
    const m = swarmMat(o.key), U = m.uniforms, sf = SOFT[o.shape || 'flame']; U.uQ1.value.set(...(o.q1 || [0, 0, 0, 0])); U.uQ2.value.set(...(o.q2 || [0, 0, 0, 0]));
    U.uSoft.value = 1; U.uTex.value = softTex(sf.t); U.uAdd.value = o.add ?? sf.add; U.uSize.value = o.size || 1; U.uSpin.value = o.spin ?? sf.spin ?? 1; U.uOp.value = o.op ?? 1; ramp(U, o, sf);
    const pts = new THREE.Points(geo, m); pts.frustumCulled = false; pts.position.set(at.x, at.y || 0, at.z); pts.rotation.y = o.rot || 0; if (o.order) pts.renderOrder = o.order;
    core.addFx(pts, o.dur, (g, k) => { U.uT.value = k * o.dur; U.uPix.value = core.pix(); if (o.upd) o.upd(g, k * o.dur, U); }); return pts;
  }
  const r2 = (v) => +(+v || 0).toFixed(2);
  /** 播放登記過的特效；合作時隊友那邊會自動播同一份。o 只能放數字／文字／布林 */
  function fx(e, name, at, o = {}) {
    playFx(name, at, o, e);
    core.send({ k: 'bmv', n: name, x: r2(at.x), y: r2(at.y), z: r2(at.z), eid: (e && e.nid) || 0, o });
  }
  function playFx(name, at, o, e) { const f = fxs[name]; if (f) f(new THREE.Vector3(at.x, at.y || 0, at.z), o || {}, e || null); }
  // 命中：opt.once（Set，同一招每人只中一次）、push／pull（推開／拉近公尺）、slow（秒）、root（秒，定身）、tick（true＝持續傷害，每 0.5 秒最多一次）
  function strike(e, pl, mult, x, z, o) {
    if (o.once) { if (o.once.has(pl)) return false; o.once.add(pl); }
    const hp0 = pl.hp; if (o.tick) core.hitTick(e, mult, pl); else core.hurt(e, mult, pl);
    if (pl.hp >= hp0 || !core.isAlive(pl)) return false;   // 閃避、格擋、護盾全擋下就不附加效果
    const dx = pl.pos.x - x, dz = pl.pos.z - z, L = Math.hypot(dx, dz) || 1, mv = (o.push || 0) - Math.min(o.pull || 0, L * 0.8);
    if (mv) { pl.pos.x += dx / L * mv; pl.pos.z += dz / L * mv; core.clampArena(pl.pos); }
    if (o.slow) pl.slowT = Math.max(pl.slowT || 0, o.slow);
    if (o.root) pl.rootT = Math.max(pl.rootT || 0, Math.min(1.2, o.root));
    return true;
  }
  // ---------- 加強粒子（bossplus.js）：每一招的蓄力與命中自動加上該 Boss 的專屬特效；只有畫面，不影響傷害 ----------
  let plus = null, luxe = null, cur = null;
  const AURA_T = 7;   // 氣場每 7 秒續一次
  function auraOn(e) { const k = core.key(e), t = now(); if (e.hidden || !luxe.has(k) || t < (e._aurT || 0)) return; e._aurT = t + AURA_T - 0.6; fx(e, 'plusAura', e.pos, { k }); }
  const now = () => performance.now() / 1000;
  const plusLim = (e, kind, gap, max) => { const L = e._pl ||= {}, t = now(), q = (L[kind] || []).filter(x => t - x < gap); if (q.length >= max) { L[kind] = q; return false; } q.push(t); L[kind] = q; return true; };
  function plusWarn(e, a, t) {
    const k = e && e.boss && core.key(e), o = a[3] || {}, T = a[2]; if (k) auraOn(e); if (!k || !plus.has(k) || o.safe || !(T >= 0.3) || e.hidden) return;
    if (t.quiet) { if (plusLim(e, 'w', 0.6, 1)) fx(e, 'plusWarn', e.pos, { k, sh: 'c', R: r2(e.radius + 1.3), T: Math.min(1.6, r2(T)) }); return; }   // 主線一般招式不顯示範圍：只在 Boss 身上集氣，不洩漏攻擊範圍
    if (!plusLim(e, 'w', 0.35, 3)) return;
    fx(e, 'plusWarn', a[0], o.rect ? { k, sh: 'l', L: o.rect[0], W: o.rect[1], ang: r2(o.angle), T: r2(T) } : o.arc && o.arc < TAU ? { k, sh: 'a', R: a[1], arc: r2(o.arc), ang: r2(o.angle), T: r2(T) } : { k, sh: 'c', R: a[1], rIn: o.rIn || 0, T: r2(T) });
  }
  function plusHit(e, p, o) {
    if (e && e.boss && core.onHit) core.onHit(e);
    const k = e && e.boss && core.key(e); if (!k || !plus.has(k)) return;
    const t = now(), H = e._ph ||= [], sz = o.R || o.W; let same = null;   // 衝刺、光束、持續地板會每格判定：同一處、同形狀連續呼叫只算一次，之後每 0.5 秒補一次
    for (let i = H.length - 1; i >= 0; i--) { if (t - H[i].last > 0.6) H.splice(i, 1); else if (H[i].sh === o.sh && Math.abs(H[i].sz - sz) < 0.6 && Math.hypot(H[i].x - p.x, H[i].z - p.z) < Math.max(1.2, sz * 0.8)) same = H[i]; }
    if (same) { same.last = t; if (t - same.shown < 0.5) return; }
    if (!plusLim(e, 'h', 0.3, 4)) return;
    if (same) { same.shown = t; same.x = p.x; same.z = p.z; } else H.push({ sh: o.sh, sz, x: p.x, z: p.z, last: t, shown: t });
    fx(e, 'plusHit', p, { k, ...o });
  }
  let trails = 0;
  function plusTrail(k, m, life) { if (!m || !plus.has(k) || trails >= (low() ? 5 : 14) || !core.canFx()) return; trails++; setTimeout(() => { trails--; }, Math.min(3, life || 2.8) * 1000); plus.trail(k, () => (m.parent ? m.position : null), { life: life || 2.8 }); }
  const each = (f) => { let n = 0; for (const pl of core.players()) if (f(pl)) n++; return n; };
  const api = {
    THREE, TAU, rand: core.rand, clamp: core.clamp, emit, fx, skFx: (n, at, o = {}) => (softs2[n] ? softs2[n](at, o) : core.skFx(n, at, o)), softMap: (m) => Object.assign(softs2, m), ring: core.ring, burst: core.burst,
    isCoop: () => !!(core.isCoop && core.isCoop()), sfx: core.sfx, banner: core.banner, shake: core.shake, players: core.players, arena: core.arena, clampArena: core.clampArena, anim: core.anim, done: core.done, clearTele: core.clearTele, hazard: core.hazard, moveToward: core.moveToward,
    ang: (a, b) => Math.atan2(b.x - a.x, b.z - a.z), dist: (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
    at: (p, ang, d) => new THREE.Vector3(p.x + Math.sin(ang) * d, 0, p.z + Math.cos(ang) * d),
    /** 延後執行；Boss 死了或戰鬥結束就不執行 */
    later: (e, sec, fn) => core.later(sec, () => { if (!e.alive || !core.playing()) return; const c = cur; cur = e; try { fn(); } finally { cur = c; } }),
    /** 紅色預警。圓 tele(pos,R,秒)；扇形 {arc,angle}；直線 {rect:[長,寬],angle}（從 pos 往 angle 延伸）；甜甜圈 {rIn}（內圈安全） */
    tele: (...a) => { const t = core.telegraph(...a); plusWarn(core.owner() || cur, a, t); return t; },
    /** 綠色安全區（配合 hitOutside）；大絕招「全場攻擊、只有這裡安全」用 */
    safe: (p, R, dur) => core.telegraph(p, R, dur, { color: '#2fd67a', safe: true, op: 0.34, fillOp: 0.3 }),
    hitOutside: (e, safes, R, mult, o = {}) => { const M = core.arena() * 0.6, a0 = Math.random() * TAU; for (let i = 0; i < 6; i++) { const p = { x: Math.sin(a0 + i * TAU / 6) * M, z: Math.cos(a0 + i * TAU / 6) * M }; if (!o.tick && safes.every(s => Math.hypot(p.x - s.x, p.z - s.z) > R + 3.6)) plusHit(e, p, { sh: 'c', R: 3.4 }); } return each(pl => !safes.some(s => Math.hypot(pl.pos.x - s.x, pl.pos.z - s.z) < R) && strike(e, pl, mult, e.pos.x, e.pos.z, o)); },
    hitCircle: (e, p, R, mult, o = {}) => (plusHit(e, p, { sh: 'c', R, rIn: o.rIn || 0 }), each(pl => { const d = Math.hypot(pl.pos.x - p.x, pl.pos.z - p.z); return d < R && d >= (o.rIn || 0) && strike(e, pl, mult, p.x, p.z, o); })),
    hitArc: (e, p, R, ang, arc, mult, o = {}) => (plusHit(e, p, { sh: 'a', R, ang: r2(ang), arc: r2(arc) }), each(pl => { const dx = pl.pos.x - p.x, dz = pl.pos.z - p.z, q = Math.atan2(dx, dz) - ang; return Math.hypot(dx, dz) < R && Math.abs(Math.atan2(Math.sin(q), Math.cos(q))) < arc / 2 && strike(e, pl, mult, p.x, p.z, o); })),
    hitRect: (e, p, ang, len, wid, mult, o = {}) => (plusHit(e, p, { sh: 'l', L: len, W: wid, ang: r2(ang) }), each(pl => { const dx = pl.pos.x - p.x, dz = pl.pos.z - p.z, a = dx * Math.sin(ang) + dz * Math.cos(ang), w = dx * Math.cos(ang) - dz * Math.sin(ang); return a > -0.3 && a < len && Math.abs(w) < wid / 2 && strike(e, pl, mult, p.x, p.z, o); })),
    /** 子彈：th＝skillfx 的 BOSS_TH 配色或 '#rrggbb'；homing 會慢慢追人；slow＝減速秒數 */
    shot: (e, ang, speed, mult, o = {}) => { plusHit(e, { x: o.x ?? e.pos.x, z: o.z ?? e.pos.z }, { sh: 'c', R: 1.7 }); const m = core.shot(e, ang, speed, mult, o); if (e.boss) plusTrail(core.key(e), m, o.life); return m; },
    hide: core.hide, pix: () => core.pix(),
    /** 召喚一群弱小手下 adds(e,{n,type,hp,atk,cap,R,at,angs})；瞬移 blink(e,x,z,離玩家最近幾公尺) */
    swarm, defSwarm, softTex, BL, mood: (d, a) => core.mood(d, a), keep: (m) => { keepList.push(m); }, addFx: (o, life, f) => { if (core.canFx()) core.addFx(o, life, f); }, adds: core.adds, blink: core.blink, reach: core.reach,
  };
  plus = installPlus(api); fxs.plusWarn = (at, o) => plus.warn(o.k, at, o); fxs.plusHit = (at, o) => plus.hit(o.k, at, o); fxs.plusUlt = (at, o) => plus.ult(o.k, at, o);
  luxe = installLuxe(api, low); plus.useLuxe(luxe); fxs.plusAura = (at, o, e) => luxe.aura(o.k, e, AURA_T);
  let mob = null;
  for (const inst of [installA, installB, installC, installMob]) {
    const r = inst(api) || {}; if (r.mob) mob = r.mob;
    for (const [k, v] of Object.entries(r.moves || {})) { if (moves[k]) console.error('Boss 招式名稱重複', k); moves[k] = v; }
    for (const [k, v] of Object.entries(r.fx || {})) { if (fxs[k]) console.error('Boss 特效名稱重複', k); fxs[k] = v; }
    Object.assign(sets, r.sets || {}); Object.assign(ults, r.ults || {}); Object.assign(styles, r.styles || {});
  }
  for (const [k, u] of Object.entries(ults)) if (plus.has(k)) for (const n of u.list || [u.move]) {   // 大絕招開始蓄力：腳下展開專屬法陣
    const M = moves[n], st = M && M.start; if (!st || M._pu) continue; M._pu = true;
    M.start = (e, ...a) => { const r = st(e, ...a); if (!e.hidden) fx(e, 'plusUlt', e.pos, { k: core.key(e), T: r2(Math.max(0.9, (M.warn || 2) / core.ultWind)) }); return r; };
  }
  return {
    moves, sets, ults, styles, playFx, api, mob, trail: plusTrail, fxNames: () => Object.keys(fxs),
    precompile(renderer, camera, scene) {
      if (keepMat) return; keepMat = newMat(); keepMat.uniforms.uTex.value = ptTex('dot', '#ffffff', '#ffffff');
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)); g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(4), 4)); g.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(2), 2));
      const p = new THREE.Points(g, keepMat); p.frustumCulled = false; scene.add(p);
      g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(4), 4)); const box = new THREE.Group(), pl = new THREE.PlaneGeometry(0.01, 0.01); for (const k in swarms) { const m = swarmMat(k); m.uniforms.uTex.value = softTex('glow'); keepList.push(m); box.add(new THREE.Points(g, m)); }
      for (const m of keepList) if (!m.uniforms.uQ1) box.add(m.userData.inst ? new THREE.InstancedMesh(pl, m, 1) : new THREE.Mesh(pl, m)); ['fire', 'puff', 'glow', 'chip'].forEach(softTex);
      scene.add(box); renderer.compile(scene, camera); scene.remove(box); scene.remove(p); g.dispose(); pl.dispose();   // keepMat 留著，之後同一支 shader 不必重編
    },
  };
}
