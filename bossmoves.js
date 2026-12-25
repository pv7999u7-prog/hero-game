// Boss 專屬招式框架：每隻 Boss 的招式寫在 bossmoves_a.js（第 1～3 章）與 bossmoves_b.js（第 3～5 章）
// 這裡提供共用工具：預警圈、命中判定、粒子發射器、合作同步。招式檔只透過 api 做事，不直接碰 game.js。
import * as THREE from 'three';
import installA from './bossmoves_a.js?v=20261226a';
import installB from './bossmoves_b.js?v=20261226a';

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
  x.lineJoin = 'round'; x.lineWidth = 5; x.strokeStyle = edge; x.stroke(); x.fillStyle = col; x.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return texes[key] = t;
}
// ---------- 粒子發射器：一次發射＝一個 Points，軌跡全在 GPU 算 ----------
const PATHS = { burst: 0, fall: 1, swirl: 2, line: 3, converge: 4, ring: 5, fountain: 6, orbit: 7 };
const VS = `
attribute vec4 aS; attribute vec2 aB; uniform float uT, uLife, uStag, uR, uR0, uH, uL, uW, uSize, uPix, uTurn, uG; uniform int uMode; varying float vA, vRot, vL;
void main(){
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
  gl_PointSize = vA * uSize * (0.65 + 0.7 * aB.y) * uPix / -mv.z;
}`;
const FS = `
uniform sampler2D uTex; uniform float uSpin, uOp; varying float vA, vRot, vL;
void main(){
  if (vA < 0.5) discard;
  vec2 q = gl_PointCoord - 0.5; float r = vRot * uSpin, c = cos(r), s = sin(r); q = mat2(c, -s, s, c) * q + 0.5;
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) discard;
  vec4 t = texture2D(uTex, q); float a = t.a * uOp * smoothstep(0.0, 0.08, vL) * (1.0 - smoothstep(0.72, 1.0, vL)); if (a < 0.02) discard;
  gl_FragColor = vec4(t.rgb, a);
  #include <colorspace_fragment>
}`;
let keepMat = null;
const newMat = () => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, uniforms: Object.fromEntries(['uT', 'uLife', 'uStag', 'uR', 'uR0', 'uH', 'uL', 'uW', 'uSize', 'uPix', 'uTurn', 'uG', 'uSpin', 'uOp', 'uMode', 'uTex'].map(k => [k, { value: k === 'uTex' ? null : 0 }])) });

/** core＝game.js 給的基本功能；回傳 { moves, sets, warn, playFx, precompile } */
export function createBossMoves(core) {
  const moves = {}, sets = {}, fxs = {}, ults = {};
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
    set('uTurn', o.turn ?? 1); set('uG', o.g ?? 1.2); set('uSpin', o.spin ?? 1); set('uOp', o.op ?? 1); set('uMode', PATHS[o.path] ?? 0); set('uTex', ptTex(o.shape || 'dot', o.col || '#ffffff', o.edge || '#ffffff'));
    const pts = new THREE.Points(geo, m); pts.frustumCulled = false; pts.position.set(at.x, at.y || 0, at.z); pts.rotation.y = o.rot || 0;
    return core.addFx(pts, life + stag, (g, k) => {
      U.uT.value = k * (life + stag); U.uPix.value = core.pix();
      if (o.follow) g.position.set(o.follow.x, at.y || 0, o.follow.z);
      if (o.while && !o.while()) return false;
    });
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
  const each = (f) => { let n = 0; for (const pl of core.players()) if (f(pl)) n++; return n; };
  const api = {
    THREE, TAU, rand: core.rand, clamp: core.clamp, emit, fx, skFx: core.skFx, ring: core.ring, burst: core.burst,
    sfx: core.sfx, banner: core.banner, shake: core.shake, players: core.players, arena: core.arena, clampArena: core.clampArena, anim: core.anim, done: core.done, clearTele: core.clearTele, hazard: core.hazard, moveToward: core.moveToward,
    ang: (a, b) => Math.atan2(b.x - a.x, b.z - a.z), dist: (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
    at: (p, ang, d) => new THREE.Vector3(p.x + Math.sin(ang) * d, 0, p.z + Math.cos(ang) * d),
    /** 延後執行；Boss 死了或戰鬥結束就不執行 */
    later: (e, sec, fn) => core.later(sec, () => { if (e.alive && core.playing()) fn(); }),
    /** 紅色預警。圓 tele(pos,R,秒)；扇形 {arc,angle}；直線 {rect:[長,寬],angle}（從 pos 往 angle 延伸）；甜甜圈 {rIn}（內圈安全） */
    tele: core.telegraph,
    /** 綠色安全區（配合 hitOutside）；大絕招「全場攻擊、只有這裡安全」用 */
    safe: (p, R, dur) => core.telegraph(p, R, dur, { color: '#2fd67a', safe: true, op: 0.34, fillOp: 0.3 }),
    hitOutside: (e, safes, R, mult, o = {}) => each(pl => !safes.some(s => Math.hypot(pl.pos.x - s.x, pl.pos.z - s.z) < R) && strike(e, pl, mult, e.pos.x, e.pos.z, o)),
    hitCircle: (e, p, R, mult, o = {}) => each(pl => { const d = Math.hypot(pl.pos.x - p.x, pl.pos.z - p.z); return d < R && d >= (o.rIn || 0) && strike(e, pl, mult, p.x, p.z, o); }),
    hitArc: (e, p, R, ang, arc, mult, o = {}) => each(pl => { const dx = pl.pos.x - p.x, dz = pl.pos.z - p.z, q = Math.atan2(dx, dz) - ang; return Math.hypot(dx, dz) < R && Math.abs(Math.atan2(Math.sin(q), Math.cos(q))) < arc / 2 && strike(e, pl, mult, p.x, p.z, o); }),
    hitRect: (e, p, ang, len, wid, mult, o = {}) => each(pl => { const dx = pl.pos.x - p.x, dz = pl.pos.z - p.z, a = dx * Math.sin(ang) + dz * Math.cos(ang), w = dx * Math.cos(ang) - dz * Math.sin(ang); return a > -0.3 && a < len && Math.abs(w) < wid / 2 && strike(e, pl, mult, p.x, p.z, o); }),
    /** 子彈：th＝skillfx 的 BOSS_TH 配色或 '#rrggbb'；homing 會慢慢追人；slow＝減速秒數 */
    shot: core.shot,
    hide: core.hide,
  };
  for (const inst of [installA, installB]) {
    const r = inst(api) || {};
    for (const [k, v] of Object.entries(r.moves || {})) { if (moves[k]) console.error('Boss 招式名稱重複', k); moves[k] = v; }
    for (const [k, v] of Object.entries(r.fx || {})) { if (fxs[k]) console.error('Boss 特效名稱重複', k); fxs[k] = v; }
    Object.assign(sets, r.sets || {}); Object.assign(ults, r.ults || {});
  }
  return {
    moves, sets, ults, playFx, api, fxNames: () => Object.keys(fxs),
    precompile(renderer, camera, scene) {
      if (keepMat) return; keepMat = newMat(); keepMat.uniforms.uTex.value = ptTex('dot', '#ffffff', '#ffffff');
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)); g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(4), 4)); g.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(2), 2));
      const p = new THREE.Points(g, keepMat); p.frustumCulled = false; scene.add(p); renderer.compile(scene, camera); scene.remove(p); g.dispose();   // keepMat 留著，之後同一支 shader 不必重編
    },
  };
}
