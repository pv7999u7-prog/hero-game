// 招式即時粒子特效（取代序列圖貼片）。全部由 shader 依時間連續運算，不在 JS 逐粒更新。
// 每招一組 rig（幾何共用、材質重複使用、物件池），用 game.js 的 addFx 接生命週期。
import * as THREE from 'three';

const TAU = Math.PI * 2;
const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const C = (h) => new THREE.Color(h);
const BOUND = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 30);

// ================= 共用 GLSL =================
const NOISE = /* glsl */ `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p + n + 17.1)); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return vnoise(p) * 0.55 + vnoise(p * 2.03 + 7.7) * 0.30 + vnoise(p * 4.1 + 3.1) * 0.15; }
// 回傳到最近晶格邊界的距離（冰裂、地裂紋）
float cellEdge(vec2 p){ vec2 n = floor(p), f = fract(p); float a = 8.0, b = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)); vec2 r = g + h22(n + g) - f; float d = dot(r, r); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  return sqrt(b) - sqrt(a); }
`;
const OUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;
const ROT = /* glsl */ `
mat3 rY(float a){ float c = cos(a), s = sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
mat3 rX(float a){ float c = cos(a), s = sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
mat3 rZ(float a){ float c = cos(a), s = sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }
`;
const HEAD = 'uniform float uT, uDur, uR, uSeed, uPix, uTier, uX; uniform vec3 uTo;\n';   // uX：各招自訂（例如長度）；uTo：終點（相對位置）
// 粒子輸出：深度往鏡頭拉近約半個粒子大小，大團煙霧才不會被地板切出一條橫線
const EMIT = /* glsl */ `
void emitPt(vec3 p, float s, float lim){ vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
  vec4 q = projectionMatrix * vec4(mv.xyz * (1.0 - min(0.5, s * 0.75 / length(mv.xyz))), 1.0); gl_Position.z = q.z / q.w * gl_Position.w; gl_PointSize = clamp(s * uPix / -mv.z, 1.0, lim); }
`;

// ================= rig 與物件池 =================
const DEFS = {}, POOL = {}, GEO = {};
const geo = (k, f) => GEO[k] || (GEO[k] = f());
const baseUniforms = () => ({ uT: { value: 0 }, uDur: { value: 1 }, uR: { value: 1 }, uSeed: { value: 0 }, uPix: { value: 800 }, uTier: { value: 0 }, uX: { value: 1 }, uTo: { value: new THREE.Vector3() } });

const PAL = (rig, pal) => { for (const o of rig.group.children) for (const k in pal) if (o.material.uniforms[k]) o.material.uniforms[k].value.set(pal[k]); };   // 換等級配色
function mat(U, colors, vert, frag, opt = {}) {
  const uniforms = { ...U };   // 同一組 rig 的材質共用同一批 uniform 物件，更新一次全部生效
  let decl = '';
  for (const k in colors) { uniforms[k] = { value: C(colors[k]) }; decl += `uniform vec3 ${k};\n`; }
  return new THREE.ShaderMaterial({ uniforms, vertexShader: HEAD + decl + vert, fragmentShader: HEAD + decl + frag, transparent: !opt.solid, depthWrite: !!opt.solid, depthTest: true, side: opt.side ?? THREE.DoubleSide, blending: THREE.NormalBlending });
}
function part(rig, obj, order) { obj.frustumCulled = false; obj.renderOrder = order; rig.group.add(obj); return obj; }
function acquire(name) {
  const list = POOL[name] || (POOL[name] = []);
  let rig = list.find(r => !r.inUse);
  if (!rig) {
    rig = { group: new THREE.Group(), U: baseUniforms(), inUse: false };
    DEFS[name].build(rig); rig.group.userData.onDispose = () => { rig.inUse = false; };
    list.push(rig);
  }
  rig.inUse = true; return rig;
}

/** 放一個招式特效。at＝位置；R＝傷害半徑；tier＝0 一般／1 強化／2 覺醒；follow＝跟著誰（可省略） */
export function skillFx(name, { addFx, camera, renderer, at, R = 1, tier = 0, dur, rot = 0, follow = null, x = 1, y = null, h = 1, to = null, rotFn = null, th = 'arcane', arc = 2.36, tick = null, combo = 0 }) {
  const def = DEFS[name], rig = acquire(name), U = rig.U, D = dur || def.dur;
  U.uDur.value = D; U.uR.value = R; U.uTier.value = tier; U.uSeed.value = Math.random() * 50; U.uT.value = 0; U.uX.value = x; if (to) U.uTo.value.set(to.x - at.x, to.y - (at.y || 0), to.z - at.z);
  rig.group.position.set(at.x, y ?? (at.y || 0), at.z); rig.group.rotation.y = rot;
  if (def.setup) def.setup(rig, { R, tier, rot, th, arc, x, combo, h });
  return addFx(rig.group, D, (o, k, dt) => {
    if (tick && tick(U, k * D, o, dt) === false) return false;   // Boss 招式：招式中斷就提早收掉
    if (follow) o.position.set(follow.x, 0, follow.z);
    if (rotFn) o.rotation.y = rotFn();
    U.uT.value = k * D;
    U.uPix.value = (renderer.domElement.clientHeight || innerHeight) * renderer.getPixelRatio() / (2 * Math.tan((camera.fov || 40) * Math.PI / 360));
  });
}
/** 開場先把所有 shader 編譯好，第一次放招才不會卡 */
export function precompileSkillFx(renderer, camera, scene) {
  for (const name in DEFS) {
    if (DEFS[name].late) continue;   // Boss 招式不佔開場時間，留給下面的背景預熱
    try { const rig = acquire(name); scene.add(rig.group); renderer.compile(rig.group, camera, scene); scene.remove(rig.group); rig.inUse = false; } catch (_) { /* 編譯失敗就等用到時再編 */ }
  }
  // 只編譯還不夠：顯示卡第一次「畫」才會準備好，所以開場後每 80 毫秒在畫面外偷畫一招（1 個像素、不清畫面，看不到）
  const names = Object.keys(DEFS), vp = new THREE.Vector4();
  const next = () => {
    const name = names.shift(); if (!name) return;
    const rig = acquire(name), ac = renderer.autoClear, hid = [], t0 = performance.now();
    try {
      const o = { R: 1, tier: 2, rot: 0 }; if (DEFS[name].setup) DEFS[name].setup(rig, o);
      rig.U.uR.value = 1; rig.U.uDur.value = DEFS[name].dur; rig.U.uT.value = DEFS[name].dur * 0.45;
      rig.group.position.set(0, -500, 0); 
      for (const c of scene.children) { if (!c.visible) continue; let lit = false; c.traverse(q => { if (q.isLight) lit = true; }); if (!lit) { c.visible = false; hid.push(c); } }   // 只留燈光：環境要和實戰一樣，不然會多編一份
      scene.add(rig.group); renderer.getViewport(vp); renderer.autoClear = false; renderer.setViewport(0, 0, 1, 1); renderer.render(scene, camera);
    } catch (_) { /* 預熱失敗不影響遊戲 */ } finally { renderer.autoClear = ac; if (vp.z) renderer.setViewport(vp); scene.remove(rig.group); for (const c of hid) c.visible = true; rig.inUse = false; }
    setTimeout(next, Math.min(900, Math.max(80, (performance.now() - t0) * 5)));   // 機器越慢、間隔越長：預熱最多只佔兩成時間，不跟載入和連線搶
  };
  setTimeout(next, 400);
}
export const skillFxStats = () => Object.fromEntries(Object.entries(POOL).map(([k, v]) => [k, { size: v.length, active: v.filter(r => r.inUse).length }]));

// ================= 共用幾何 =================
const planeGeo = () => geo('plane', () => { const g = new THREE.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2); g.boundingSphere = BOUND; return g; });
function instanced(base, n, seed, attrs, sortZ = null) {   // sortZ：半透明面片由遠到近排好（鏡頭固定從 +z 看）
  const g = new THREE.InstancedBufferGeometry(), R = rng(seed);
  if (base.index) g.setIndex(base.index);
  g.setAttribute('position', base.attributes.position); if (base.attributes.normal) g.setAttribute('normal', base.attributes.normal); if (base.attributes.uv) g.setAttribute('uv', base.attributes.uv);
  const keys = Object.keys(attrs), rows = Array.from({ length: n }, () => ({}));
  for (const k of keys) for (let i = 0; i < n; i++) rows[i][k] = attrs[k](i, R, n);
  if (sortZ) rows.sort((x, y) => sortZ(x) - sortZ(y));
  for (const k of keys) { const a = new Float32Array(n * 4); rows.forEach((r, i) => a.set(r[k], i * 4)); g.setAttribute(k, new THREE.InstancedBufferAttribute(a, 4)); }
  g.instanceCount = n; g.boundingSphere = BOUND; return g;
}
function points(n, seed, attrs) {
  const g = new THREE.BufferGeometry(), R = rng(seed);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  for (const k in attrs) { const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set(attrs[k](i, R, n), i * 4); g.setAttribute(k, new THREE.BufferAttribute(a, 4)); }
  g.boundingSphere = BOUND; return g;
}
// 六角冰晶柱：底細、腰粗、尖頂，平面法線才有切面感
const crystalGeo = () => geo('crystal', () => {
  const v = [], S = 6, ring = (y, r, o = 0) => Array.from({ length: S }, (_, i) => { const a = (i + o) / S * TAU; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  const a = ring(0, 0.115), b = ring(0.42, 0.17), tip = [0.03, 1, 0];
  for (let i = 0; i < S; i++) { const j = (i + 1) % S; v.push(...a[i], ...b[i], ...a[j], ...a[j], ...b[i], ...b[j], ...b[i], ...tip, ...b[j]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); g.computeVertexNormals(); return g;
});
// 火舌面片：底部貼地、永遠轉向鏡頭（只繞垂直軸），uv.x −1～1、uv.y 0～1
const tongueGeo = () => geo('tongue', () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; });
const shardGeo = () => geo('shard', () => { const g = new THREE.OctahedronGeometry(1, 0); g.scale(0.32, 1, 0.22); return g; });

// 卡通火焰：回傳 vec4(顏色, 透明度)。x −1～1、y 0～1；er＝侵蝕量（0 旺 → 1 熄滅）
const FLAME = NOISE + /* glsl */ `
vec4 flameCol(float x, float y, float t, float sd, float er, vec3 c0, vec3 c1, vec3 c2, vec3 c3){
  float n = fbm(vec2(x * 1.7 + sd * 7.3, y * 2.3 - t * 3.4 + sd * 3.1)), n2 = fbm(vec2(x * 1.9 - sd * 5.0, y * 2.6 - t * 4.4));
  float xd = x + (n - 0.5) * 1.15 * y + sin(t * 7.0 + sd * 20.0 + y * 4.0) * 0.10 * y;
  float w = 0.80 * pow(max(0.0, 1.0 - y), 0.62) * smoothstep(-0.05, 0.16, y) + 0.02;
  float v = 1.0 - abs(xd) / w; v = v * 0.92 + (n2 - 0.5) * 0.95 - y * 0.12 - er * 1.35;
  if (v < 0.0) return vec4(0.0);
  vec3 c = mix(c0, c1, smoothstep(0.03, 0.17, v)); c = mix(c, c2, smoothstep(0.24, 0.40, v + 0.16 * (0.5 - y))); c = mix(c, c3, smoothstep(0.50, 0.74, v + 0.34 * (0.35 - y)));
  return vec4(c, smoothstep(0.0, 0.10, v) * (1.0 - 0.22 * y));
}
`;
// 卡通煙團：上亮下暗兩階，邊緣用雜訊咬出蓬鬆感；er 越大越散
const PUFF = /* glsl */ `
vec4 puffCol(vec2 p, float sd, float er, vec3 lo, vec3 hi){
  float n = fbm(p * 1.5 + sd * 9.0), d = length(p) + (n - 0.5) * 0.55 + er * 0.75; if (d > 0.92) return vec4(0.0);
  return vec4(mix(lo, hi, smoothstep(-0.35, 0.45, -p.y * 0.75 - p.x * 0.35 + (n - 0.5) * 0.9)), smoothstep(0.92, 0.62, d));
}
`;

// ================= 冰霜新星 =================
// 0s 寒氣炸開 → 冰晶一圈竄出 → 停留 → 1.0s 碎裂成冰片與雪花
DEFS.nova = {
  dur: 1.8,
  build(rig) {
    const U = rig.U, SH = 1.0;
    part(rig, new THREE.Mesh(planeGeo(), mat(U, { cA: '#dff8ff', cB: '#5fc4ee', cC: '#1f8ed0' }, /* glsl */ `
varying vec2 vP; void main(){ vP = position.xz * 1.12; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP.x * uR, 0.07, vP.y * uR, 1.0); }`, NOISE + /* glsl */ `
varying vec2 vP;
void main(){
  float r = length(vP), a = atan(vP.y, vP.x);
  float grow = 1.0 - pow(1.0 - clamp(uT / 0.30, 0.0, 1.0), 3.0);
  float edge = 0.93 + 0.10 * (vnoise(vec2(a * 5.0, uSeed)) - 0.5) + 0.07 * (vnoise(vec2(a * 14.0, uSeed + 9.0)) - 0.5);
  float body = smoothstep(edge * grow, edge * grow - 0.16, r);
  float e = cellEdge(vP * 4.2 + uSeed);
  float crack = smoothstep(0.10, 0.0, e), shade = fbm(vP * 3.0 + uSeed);
  vec3 col = mix(cB, cA, smoothstep(0.35, 0.75, shade)); col = mix(col, cA, crack * 0.9);
  float al = body * (0.30 + 0.34 * shade + 0.42 * crack) * smoothstep(0.02, 0.30, r + 0.12);
  // 外擴的寒氣波：兩道
  for (int i = 0; i < 2; i++) {
    float t = clamp((uT - float(i) * 0.10) / 0.42, 0.0, 1.0), rr = (1.0 - pow(1.0 - t, 2.5)) * 1.02;
    float w = smoothstep(0.075, 0.0, abs(r - rr)) * (1.0 - t) * step(0.001, t);
    col = mix(col, mix(cC, cA, smoothstep(0.04, 0.0, abs(r - rr))), clamp(w * 1.6, 0.0, 1.0)); al = max(al, w * 1.15);
  }
  float f = smoothstep(uDur, uDur - 0.55, uT);
  al *= f; if (al < 0.01) discard; gl_FragColor = vec4(col, min(al, 0.95));${OUT}}`)), 1);

    rig.spikes = part(rig, new THREE.Mesh(geo('novaSpikes', () => instanced(crystalGeo(), 64, 71, {
      // 三圈冰晶：內圈 18 根又高又直、中圈 22 根外斜、外圈 24 根矮冰刺；靠鏡頭那側矮一點，才看得到主角
      aA: (i, R) => { const L = i % 3 === 0 && i / 3 < 18 ? 0 : i % 3 === 1 ? 1 : 2, a = i * 2.39996 * 1.0 + R() * 0.16, front = 1 - 0.38 * Math.max(0, Math.sin(a));
        return L === 0 ? [a, 0.36 + R() * 0.06, (2.5 + R() * 0.8) * front, 0.30 + R() * 0.14] : L === 1 ? [a, 0.52 + R() * 0.07, (2.0 + R() * 0.8) * front, 0.52 + R() * 0.16] : [a, 0.72 + R() * 0.10, 0.9 + R() * 0.6, 0.72 + R() * 0.2]; },
      aB: (i, R) => [R(), 1.05 + R() * 0.65, R() * TAU, (R() - 0.5) * 0.5],
    })), mat(U, { cHi: '#dcf8ff', cMid: '#3fbdf2', cLo: '#0b62bb' }, ROT + /* glsl */ `
attribute vec4 aA, aB; varying vec3 vN, vV; varying float vH, vS;
void main(){
  float delay = 0.02 + aA.y * 0.16 + aB.x * 0.05;
  float x = clamp((uT - delay) / 0.17, 0.0, 1.0) - 1.0, g = 1.0 + 2.9 * x * x * x + 1.9 * x * x;   // 竄出、略微過頭再收回
  g *= 1.0 - smoothstep(0.0, 1.0, (uT - ${SH.toFixed(2)} - aB.x * 0.14) / 0.13);
  float sc = 0.80 + 0.20 * uR / 4.2;
  vec3 p = position * vec3(aB.y * 1.55, aA.z * sc, aB.y * 1.55) * vec3(min(1.0, g * 1.6), g, min(1.0, g * 1.6));
  mat3 M = rY(-aA.x) * rZ(-aA.w) * rY(aB.z);
  p = M * p; float rr = aA.y * uR;
  p += vec3(cos(aA.x) * rr, -0.05, sin(aA.x) * rr);
  if (g < 0.01) p = vec3(0.0, -50.0, 0.0);
  vN = normalize(mat3(modelMatrix) * M * normal); vec4 w = modelMatrix * vec4(p, 1.0); vV = normalize(cameraPosition - w.xyz);
  vH = position.y; vS = aB.x; gl_Position = projectionMatrix * viewMatrix * w;
}`, /* glsl */ `
varying vec3 vN, vV; varying float vH, vS;
void main(){
  vec3 n = normalize(vN); float l = dot(n, normalize(vec3(-0.45, 0.75, 0.5))) * 0.5 + 0.5, rim = pow(1.0 - abs(dot(n, vV)), 2.0);
  vec3 col = mix(cLo, cMid, smoothstep(0.10, 0.62, l + vH * 0.28)); col = mix(col, cHi, smoothstep(0.70, 1.08, l * 0.72 + vH * 0.44));
  col = mix(col, cHi, rim * 0.45);
  col = mix(col, vec3(1.0), smoothstep(0.10, 0.0, abs(vH - (uT * 2.2 - 0.35 - vS * 0.5))) * 0.55);   // 一道光從底往尖掃過
  col = mix(col, vec3(1.0), smoothstep(${(SH - 0.12).toFixed(2)}, ${SH.toFixed(2)}, uT) * 0.35);     // 碎裂前泛白
  gl_FragColor = vec4(col, 1.0);${OUT}}`, { solid: true })), 0);

    part(rig, new THREE.Mesh(geo('novaShards', () => instanced(shardGeo(), 210, 72, {
      aA: (i, R) => [R() * TAU, i < 30 ? 0.15 : 0.40 + R() * 0.45, i < 30 ? 0 : 1, 0.5 + R()],
      aB: (i, R) => [R() * TAU, 0.20 + R() * R() * 0.34, R(), 0.6 + R() * 0.8],
    })), mat(U, { cHi: '#e6fbff', cMid: '#5cc8f2', cLo: '#1a78c8' }, ROT + /* glsl */ `
attribute vec4 aA, aB; varying vec3 vN;
void main(){
  float t = uT - (aA.z < 0.5 ? 0.03 : ${SH.toFixed(2)} + aB.z * 0.14), life = 0.50 + 0.28 * aB.z, k = clamp(t / life, 0.0, 1.0);
  float r = aA.y * uR + (aA.z < 0.5 ? uR * 1.15 : uR * 0.62) * (1.0 - pow(1.0 - k, 1.8)) * aA.w;
  float y0 = aA.z < 0.5 ? 0.4 : 0.35 + aB.w * 0.8, vy = (aA.z < 0.5 ? 2.2 : 3.4) * aB.w;
  float y = max(0.10, y0 + vy * t - 6.5 * t * t);
  float s = aB.y * (t > 0.0 ? 1.0 - k * k * k : 0.0) * (0.85 + 0.15 * uR / 4.2);
  mat3 M = rY(aB.x + t * 5.0) * rX(aB.x * 3.0 + t * 9.0 * aB.w);
  vec3 p = M * position * s + vec3(cos(aA.x) * r, y, sin(aA.x) * r);
  if (s <= 0.001) p = vec3(0.0, -50.0, 0.0);
  vN = M * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`, /* glsl */ `
varying vec3 vN; void main(){ float l = dot(normalize(vN), normalize(vec3(-0.4, 0.8, 0.45))) * 0.5 + 0.5;
  gl_FragColor = vec4(mix(mix(cLo, cMid, smoothstep(0.15, 0.55, l)), cHi, smoothstep(0.6, 0.9, l)), 1.0);${OUT}}`, { solid: true })), 0);

    part(rig, new THREE.Points(geo('novaPts', () => points(120, 73, {
      aA: (i, R) => [R() * TAU, R(), i % 5 < 2 ? 0 : i % 5 < 4 ? 1 : 2, 0.6 + R() * 0.8],   // z：0 霧團、1 雪點、2 雪花
      aB: (i, R) => [R(), R(), R() * TAU, i % 2],
    })), mat(U, { cHi: '#ffffff', cFog: '#bfeaf8', cFogLo: '#6fbfe4', cSnow: '#36a6e0' }, EMIT + /* glsl */ `
attribute vec4 aA, aB; varying float vK, vA, vR;
void main(){
  vK = aA.z; float two = aB.w * step(0.5, aB.y);
  float t = uT - (two > 0.5 ? 0.98 : 0.0) - aB.x * 0.10, life = (vK < 0.5 ? 0.75 : 0.85) + aB.y * 0.35, k = clamp(t / life, 0.0, 1.0);
  float ez = 1.0 - pow(1.0 - k, 2.4), r0 = two > 0.5 ? 0.45 : 0.12;
  float r = uR * (r0 + (vK < 0.5 ? 0.98 - r0 : (1.12 - r0) * aA.w * 0.8) * ez), a = aA.x + ez * 0.35;
  float y = vK < 0.5 ? 0.25 + 0.35 * k * aA.w : 0.35 + aB.y * 0.6 + (1.5 * k - 1.1 * k * k) * aA.w;
  y += vK > 1.5 ? 0.12 * sin(uT * 5.0 + aB.z) : 0.0;
  float s = vK < 0.5 ? (0.75 + 1.25 * ez) * aA.w : vK < 1.5 ? 0.17 * aA.w : 0.40 * aA.w;
  vA = t <= 0.0 ? 0.0 : smoothstep(0.0, 0.10, k) * (1.0 - smoothstep(vK < 0.5 ? 0.25 : 0.6, 1.0, k)); vR = aB.z + uT * 1.6;
  emitPt(vA <= 0.0 ? vec3(0.0, -60.0, 0.0) : vec3(cos(a) * r, y, sin(a) * r), s, 220.0);
}`, NOISE + /* glsl */ `
varying float vK, vA, vR;
void main(){
  vec2 p = gl_PointCoord * 2.0 - 1.0; float d = length(p), al; vec3 col;
  if (vK < 0.5) { float n = fbm(p * 1.6 + vR * 3.0); al = smoothstep(1.0, 0.25, d + (n - 0.5) * 0.7) * 0.55 * vA; col = mix(cFogLo, cFog, smoothstep(0.7, -0.5, p.y + n * 0.4)); }
  else if (vK < 1.5) { al = smoothstep(1.0, 0.35, d) * vA; col = mix(cSnow, cHi, smoothstep(0.75, 0.3, d)); }
  else { float a = atan(p.y, p.x) + vR, q = mod(a + 0.5236, 1.0472) - 0.5236; vec2 s = d * vec2(cos(q), abs(sin(q)));   // 六瓣雪花
    float arm = min(s.y, min(abs(s.y - (s.x - 0.42) * 0.9) + step(s.x, 0.42), abs(s.y - (s.x - 0.66) * 0.9) + step(s.x, 0.66)) + step(0.24, s.y));
    al = smoothstep(0.13, 0.05, arm) * step(d, 0.95) * vA; col = mix(cSnow, cHi, smoothstep(0.10, 0.03, arm)); }
  if (al < 0.01) discard; gl_FragColor = vec4(col, al);${OUT}}`)), 3);
  },
  setup(rig, { tier }) { rig.count = tier >= 2 ? 64 : tier === 1 ? 56 : 48; rig.spikes.onBeforeRender = () => { rig.spikes.geometry.instanceCount = rig.count; }; },
};

// ================= 火焰爆裂 =================
// 0～0.3s 火球落下 → 爆炸：火柱＋一圈火舌、煙塵往外滾、火星噴飛 → 地上留發光裂紋慢慢熄掉
const FIRE_PAL = [
  { f0: '#b81d06', f1: '#ff6a10', f2: '#ffc42e', f3: '#fff4bc', kLo: '#6a534b', kHi: '#b09a8c', gHot: '#ff8a1e', gDark: '#2a1712' },
  { f0: '#0f35b0', f1: '#1f86ff', f2: '#6fd8ff', f3: '#effdff', kLo: '#6d78a6', kHi: '#c3cbe8', gHot: '#41c6ff', gDark: '#101c40' },
];
DEFS.fire = {
  dur: 1.9,
  build(rig) {
    const U = rig.U, c = FIRE_PAL[0], pick = (...k) => Object.fromEntries(k.map(x => [x, c[x]]));
    part(rig, new THREE.Mesh(planeGeo(), mat(U, pick('gHot', 'gDark', 'f3', 'f1'), /* glsl */ `
varying vec2 vP; void main(){ vP = position.xz * 1.25; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP.x * uR, 0.075, vP.y * uR, 1.0); }`, NOISE + /* glsl */ `
varying vec2 vP;
void main(){
  float t = uT - 0.30; if (t < 0.0) { // 落點預兆：越來越亮的小光斑
    float d0 = length(vP), a0 = smoothstep(0.34, 0.0, d0) * smoothstep(0.0, 0.28, uT) * 0.7; if (a0 < 0.01) discard; gl_FragColor = vec4(gHot, a0);${OUT} return; }
  float r = length(vP), e = cellEdge(vP * 2.6 + uSeed), sh = fbm(vP * 3.2 + uSeed);
  float rr = 0.80 + 0.28 * (sh - 0.5), body = smoothstep(rr, rr - 0.22, r);
  float cool = smoothstep(0.35, 1.45, t), crack = smoothstep(0.13, 0.02, e) * smoothstep(rr + 0.12, rr - 0.25, r);
  vec3 col = mix(gDark, mix(f1, gHot, 0.5), crack); col = mix(col, f3, crack * smoothstep(0.05, 0.0, e) * (1.0 - cool));
  float al = max(body * 0.62, crack) * (1.0 - smoothstep(1.05, 1.58, t));
  float hot = smoothstep(0.95, 0.25, r) * (1.0 - smoothstep(0.35, 0.85, t)); col = mix(col, mix(gHot, f3, smoothstep(0.75, 0.1, r + t * 0.5)), hot); al = max(al, hot);
  float k = clamp(t / 0.36, 0.0, 1.0), w = 1.0 - pow(1.0 - k, 2.6), rg = smoothstep(0.085, 0.0, abs(r - w * 1.12)) * (1.0 - k);
  col = mix(col, mix(gHot, f3, smoothstep(0.045, 0.0, abs(r - w * 1.12))), clamp(rg * 1.8, 0.0, 1.0)); al = max(al, rg);
  if (al < 0.01) discard; gl_FragColor = vec4(col, min(al, 0.96));${OUT}}`)), 1);

    part(rig, new THREE.Mesh(geo('fireTongues', () => instanced(tongueGeo(), 23, 81, {
      // z：0 落下的火球、1 中央火柱、2 外圈火舌
      aA: (i, R) => i === 0 ? [0, 0, 0, 0] : i < 6 ? [i * 1.26 + R(), 0.06 + R() * 0.16, 1, 0.65 + R() * 0.5] : [(i - 6) / 17 * TAU + R() * 0.2, 0.52 + R() * 0.14, 2, 0.7 + R() * 0.6],
      aB: (i, R) => [R(), R(), R(), R()],
    }, r => Math.sin(r.aA[0]) * r.aA[1])), mat(U, pick('f0', 'f1', 'f2', 'f3'), /* glsl */ `
attribute vec4 aA, aB; varying vec2 vUv; varying float vEr, vSd, vBall;
void main(){
  vUv = position.xy; vSd = aB.x; vBall = step(aA.z, 0.5); float t = uT - 0.30, sc = uR / 2.8; vec3 b; vec2 sz;
  if (aA.z < 0.5) { float k = clamp(uT / 0.30, 0.0, 1.0); b = vec3(-1.6 * (1.0 - k), 5.6 * (1.0 - k * k) + 0.1, -0.6 * (1.0 - k)) * sc; sz = vec2(1.05, 2.7) * sc * step(uT, 0.31) * smoothstep(0.0, 0.10, uT); vEr = 0.0; }
  else {
    float mid = step(aA.z, 1.5), dl = mid > 0.5 ? aB.y * 0.05 : 0.03 + aB.y * 0.08, x = clamp((t - dl) / 0.13, 0.0, 1.0) - 1.0, g = 1.0 + 2.6 * x * x * x + 1.6 * x * x;
    float life = mid > 0.5 ? 0.62 + aB.z * 0.35 : 0.80 + aB.z * 0.40;
    vEr = smoothstep(life * 0.35, life, t - dl); float push = 1.0 - pow(1.0 - clamp(t / 0.35, 0.0, 1.0), 2.0);
    float r = aA.y * uR * (mid > 0.5 ? 1.0 : 0.45 + 0.65 * push); b = vec3(cos(aA.x) * r, 0.02, sin(aA.x) * r);
    sz = (mid > 0.5 ? vec2(1.75, 3.9) : vec2(0.95, 1.45)) * aA.w * sc * max(g, 0.0) * vec2(1.0, 1.0 - 0.25 * vEr) * step(0.0, t - dl);
  }
  vec4 w = modelMatrix * vec4(b, 1.0); vec2 toC = normalize(cameraPosition.xz - w.xz); vec3 side = vec3(toC.y, 0.0, -toC.x);
  vec3 up = normalize(vec3(0.0, 1.0, 0.0) + vec3(-toC.x, 0.0, -toC.y) * 0.45);   // 稍微後仰，俯視時不會被壓扁
  if (vBall > 0.5) up = normalize(vec3(-1.6, 5.6, -0.6));
  w.xyz += side * position.x * sz.x + up * position.y * sz.y; gl_Position = projectionMatrix * viewMatrix * w;
  if (sz.y < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`, FLAME + /* glsl */ `
varying vec2 vUv; varying float vEr, vSd, vBall;
void main(){ vec4 c = flameCol(vUv.x, vUv.y, uT * (vBall > 0.5 ? 1.8 : 1.0), vSd, vEr, f0, f1, f2, f3); if (vBall < 0.5) c.a *= smoothstep(0.02, 0.30, vUv.y); if (c.a < 0.02) discard; gl_FragColor = c;${OUT}}`)), 3);

    part(rig, new THREE.Points(geo('firePts', () => points(110, 83, {
      aA: (i, R) => [R() * TAU, R(), i < 34 ? 0 : 1, 0.65 + R() * 0.7],   // z：0 煙團、1 火星
      aB: (i, R) => [R(), R(), R(), i % 3 === 0 ? 1 : 0],
    })), mat(U, pick('f1', 'f2', 'f3', 'kLo', 'kHi'), EMIT + /* glsl */ `
attribute vec4 aA, aB; varying float vK, vE, vS, vH;
void main(){
  vK = aA.z; vS = aB.x; float sc = uR / 2.8, t = uT - 0.30 - aB.y * (vK < 0.5 ? 0.10 : 0.12), s; vec3 p;
  if (vK < 0.5) { float up = aB.w, life = 0.85 + aB.z * 0.5, k = clamp(t / life, 0.0, 1.0), ez = 1.0 - pow(1.0 - k, 2.6);
    float r = uR * (up > 0.5 ? 0.12 + 0.22 * ez : 0.35 + 0.66 * ez) * (0.9 + 0.2 * aB.x), a = aA.x;
    p = vec3(cos(a) * r, (up > 0.5 ? 0.9 + 2.3 * k : 0.38 + 0.7 * k * k) * sc, sin(a) * r); s = (up > 0.5 ? 1.6 : 1.45) * aA.w * sc * (0.45 + 0.75 * ez) * smoothstep(up > 0.5 ? 0.20 : 0.0, up > 0.5 ? 0.42 : 0.05, t); vE = smoothstep(0.22, 1.0, k); }
  else { float life = 0.45 + aB.z * 0.65, k = clamp(t / life, 0.0, 1.0), r = (0.2 + (2.4 + 3.4 * aB.x) * (1.0 - pow(1.0 - k, 1.7)) * 0.75) * sc;
    p = vec3(cos(aA.x) * r, max(0.08, 0.4 + (5.2 * aA.w * t - 6.2 * t * t)) * sc, sin(aA.x) * r); s = 0.24 * aA.w * sc * (1.0 - k * k); vE = k; }
  vH = vE; if (t <= 0.0 || vE >= 1.0) { p = vec3(0.0, -60.0, 0.0); s = 0.0; }
  emitPt(p, s, 260.0);
}`, NOISE + PUFF + /* glsl */ `
varying float vK, vE, vS, vH;
void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; vec4 c;
  if (vK < 0.5) { c = puffCol(vec2(p.x, p.y), vS, vE, kLo, kHi); c.rgb = mix(c.rgb, f1, smoothstep(0.28, 0.0, uT - 0.30) * 0.75); c.a *= 0.74; }
  else { float d = length(p); c = vec4(mix(mix(f3, f2, smoothstep(0.0, 0.35, vE)), f1, smoothstep(0.35, 0.9, vE)), smoothstep(1.0, 0.55, d)); }
  if (c.a < 0.02) discard; gl_FragColor = c;${OUT}}`)), 2);
  },
  setup(rig, { tier }) { PAL(rig, FIRE_PAL[tier >= 2 ? 1 : 0]); },
};

// ================= 星塵漩渦 =================
// 地上一個慢慢轉的星河漩渦＋外圈符文環，星塵從外圍被捲進中心；覺醒＝金色＋中央光柱。最後 0.3 秒整個收進中心
const VOR_PAL = [
  { v0: '#0d0830', v1: '#6a3df0', v2: '#3f9be0', v3: '#efe2ff', vR: '#4fb8e6' },
  { v0: '#081230', v1: '#e09418', v2: '#2458b8', v3: '#fff3c4', vR: '#f3c23c' },
];
const SWIRL = NOISE + /* glsl */ `
vec4 swirl(vec2 p, float t, float layer){
  float r = length(p) + 0.001, tw = 2.3 * log(r + 0.10) + t * 1.7, c = cos(tw), s = sin(tw); vec2 q = mat2(c, -s, s, c) * p;
  float a = atan(q.y, q.x), arm = 0.5 + 0.5 * cos(a * 5.0 + 1.6 * fbm(q * 2.4 + uSeed)), n = fbm(q * 3.4 + uSeed + layer * 5.0), f = fbm(vec2(r * 9.0 - t * 1.2, a * 1.9 + layer));
  return vec4(arm, n, f, r);
}
`;
DEFS.vortex = {
  dur: 3,
  build(rig) {
    const U = rig.U, c = VOR_PAL[0], pick = (...k) => Object.fromEntries(k.map(x => [x, c[x]]));
    const SC = 'float shut(){ return smoothstep(0.0, 0.28, uT) * (1.0 - smoothstep(uDur - 0.32, uDur, uT)); }\n';
    part(rig, new THREE.Mesh(planeGeo(), mat(U, pick('v0', 'v1', 'v2', 'v3', 'vR'), SC + /* glsl */ `
varying vec2 vP; void main(){ vP = position.xz * 1.04; float k = 0.25 + 0.75 * shut(); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP.x * uR * k, 0.08, vP.y * uR * k, 1.0); }`, SC + SWIRL + /* glsl */ `
varying vec2 vP;
float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)); }
void main(){
  vec4 w = swirl(vP / 0.84, uT, 0.0); float r = length(vP), rr = w.w, on = shut();
  float edge = smoothstep(1.06, 0.86, rr + (w.y - 0.5) * 0.30 + (w.x - 0.5) * -0.16);
  float lit = smoothstep(0.42, 0.95, w.x * 0.72 + w.y * 0.55);
  vec3 col = mix(v0, v2, smoothstep(0.35, 0.75, w.y) * 0.85); col = mix(col, v1, lit * 0.95); col = mix(col, v3, smoothstep(0.86, 1.16, w.x * 0.66 + w.z * 0.72) * 0.9);
  float st = h21(floor(vP * uR * 7.0 + 40.0)); col = mix(col, v3, step(0.955, st) * smoothstep(0.42, 0.10, length(fract(vP * uR * 7.0 + 40.0) - 0.5)) * (0.55 + 0.45 * sin(uT * 4.0 + st * 90.0)));   // 底圖上的小星點
  float core = exp(-rr * rr * 20.0) * (0.9 + 0.1 * sin(uT * 9.0)); col = mix(col, v3, clamp(core * 1.3, 0.0, 1.0));
  float al = edge * 0.96; al = max(al, min(1.0, core * 1.2));
  // 符文環：兩道細圈，中間一格一格自創符文，反方向慢轉
  float ra = atan(vP.y, vP.x) - uT * 0.35, N = 34.0, id = floor(ra / 6.2831853 * N), fx = fract(ra / 6.2831853 * N) * 2.0 - 1.0, fy = (r - 0.925) / 0.040;
  float ln = min(abs(r - 0.865), abs(r - 0.985)), line = smoothstep(0.016, 0.006, ln);
  vec2 g = vec2(fx * 1.35, fy); float h1 = h21(vec2(id, 1.0)), h2 = h21(vec2(id, 2.0)), h3 = h21(vec2(id, 3.0));
  float d = seg(g, vec2(-0.5 + h1 * 0.4, -0.8), vec2(-0.5 + h1 * 0.4, 0.8));
  d = min(d, seg(g, vec2(-0.5, h2 * 1.6 - 0.8), vec2(0.6, h3 * 1.6 - 0.8))); d = min(d, h2 > 0.45 ? seg(g, vec2(0.45, -0.8), vec2(0.45, 0.4)) : abs(length(g - vec2(0.2, 0.2)) - 0.38));
  float glyph = smoothstep(0.34, 0.16, d) * step(abs(fy), 1.0);
  float ring = max(line, glyph), halo = smoothstep(0.075, 0.055, abs(r - 0.925)) * 0.50;
  float rl = ring * smoothstep(0.05, 0.45, uT); float band = smoothstep(0.075, 0.055, abs(r - 0.925)); col = mix(col, mix(mix(v0, vR, 0.22), mix(vR, v3, 0.45), rl), band); al = mix(al, max(halo, rl), band);
  al *= on; if (al < 0.01) discard; gl_FragColor = vec4(col, al);${OUT}}`)), 1);

    part(rig, new THREE.Mesh(planeGeo(), mat(U, pick('v1', 'v2', 'v3'), SC + /* glsl */ `
varying vec2 vP; void main(){ vP = position.xz; float k = 0.3 + 0.7 * shut(); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP.x * uR * 0.80 * k, 0.34 + 0.42 * dot(vP, vP), vP.y * uR * 0.80 * k, 1.0); }`, SC + SWIRL + /* glsl */ `
varying vec2 vP;
void main(){ vec4 w = swirl(vP, uT * 1.35 + 2.0, 1.0); float a = smoothstep(0.62, 1.05, w.x * 0.60 + w.z * 0.62) * smoothstep(1.0, 0.72, w.w) * smoothstep(0.06, 0.25, w.w) * 0.62 * shut();
  if (a < 0.01) discard; gl_FragColor = vec4(mix(mix(v1, v2, w.y), v3, smoothstep(0.85, 1.15, w.x * 0.6 + w.z * 0.62)), a);${OUT}}`)), 2);

    part(rig, new THREE.Points(geo('vorPts', () => points(150, 91, {
      aA: (i, R) => [R() * TAU, R(), i === 0 ? 2 : i % 4 === 0 ? 1 : 0, 0.6 + R() * 0.8],   // z：0 星塵、1 大光點、2 中心光球
      aB: (i, R) => [R(), R(), R(), i % 3],
    })), mat(U, pick('v1', 'v2', 'v3', 'vR'), SC + EMIT + /* glsl */ `
attribute vec4 aA, aB; varying float vA, vC, vK;
void main(){
  vK = aA.z; vC = aB.w; float k = fract(aA.y + uT * (0.42 + 0.30 * aB.x)), r = uR * mix(1.02, 0.05, pow(k, 0.85)), a = aA.x - k * 5.2 - uT * 1.5, s = (vK > 0.5 ? 0.30 : 0.17) * aA.w * (0.55 + 0.45 * sin(k * 3.14));
  float y = 0.18 + (0.25 + 1.25 * aB.y) * sin(k * 3.14159) ; vA = smoothstep(0.0, 0.12, k) * smoothstep(1.0, 0.86, k) * shut();
  vec3 p = vec3(cos(a) * r, y, sin(a) * r);
  if (vK > 1.5) { p = vec3(0.0, 0.45, 0.0); s = uR * (0.62 + 0.05 * sin(uT * 9.0)) * shut(); vA = 0.85 * shut(); }
  emitPt(p, s, 260.0);
}`, /* glsl */ `
varying float vA, vC, vK;
void main(){ float d = length(gl_PointCoord * 2.0 - 1.0), a; vec3 c = vC < 0.5 ? v1 : vC < 1.5 ? vR : v2;
  if (vK > 1.5) { a = min(1.0, exp(-d * d * 4.0) * 1.35) * vA * smoothstep(1.0, 0.7, d); c = mix(v1, v3, smoothstep(0.75, 0.10, d)); }
  else { a = smoothstep(1.0, 0.45, d) * vA; c = mix(c, v3, smoothstep(0.75, 0.20, d)); }
  if (a < 0.01) discard; gl_FragColor = vec4(c, a);${OUT}}`)), 3);

    rig.beam = part(rig, new THREE.Mesh(tongueGeo(), mat(U, pick('v1', 'v3', 'vR'), SC + /* glsl */ `
varying vec2 vUv; void main(){ vUv = position.xy; float k = shut(); vec4 w = modelMatrix * vec4(0.0, 0.1, 0.0, 1.0); vec2 t = normalize(cameraPosition.xz - w.xz);
  w.xyz += vec3(t.y, 0.0, -t.x) * position.x * uR * 0.30 * (0.35 + 0.65 * k) + vec3(0.0, position.y * 6.2 * k, 0.0); gl_Position = projectionMatrix * viewMatrix * w; }`, SC + NOISE + /* glsl */ `
varying vec2 vUv; void main(){ float x = abs(vUv.x) * (1.0 + 0.9 * vUv.y), n = fbm(vec2(vUv.x * 3.0, vUv.y * 5.0 - uT * 4.5));
  float core = smoothstep(0.42, 0.14, x + (n - 0.5) * 0.18), gl = smoothstep(1.0, 0.1, x) * (0.55 + 0.6 * n);
  float a = max(core, gl * 0.75) * smoothstep(1.0, 0.35, vUv.y) * smoothstep(0.0, 0.04, vUv.y) * shut() * 0.95; if (a < 0.01) discard; gl_FragColor = vec4(mix(vR, v3, core), a);${OUT}}`)), 3);
  },
  setup(rig, { tier }) { PAL(rig, VOR_PAL[tier >= 2 ? 1 : 0]); rig.beam.visible = tier >= 2; },
};

// ================= 共用零件（地裂／法陣、光柱、碎塊、光點、煙塵） =================
const F = (x) => typeof x === 'string' ? `(${x})` : Number(x).toFixed(3);   // 字串＝直接寫 GLSL 式子（例如 'uDur * 0.5'）
const SEG = /* glsl */ `float segd(vec2 p, vec2 a, vec2 b){ vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)); }\n`;
// 地面：放射裂痕＋焦痕＋法陣＋擴散波。cols＝{ gDark, gCol, gHi }
function kGround(rig, cols, { t0 = 0, fade = [0.9, 1.4], scorch = 0.6, crack = 1, rays = 13, rune = 0, waves = 1, waveR = 1.1, waveT = 0.4, hot = 1, spin = 0.4, mul = 1, fill = 1 } = {}, order = 1) {
  const g = cols;
  return part(rig, new THREE.Mesh(planeGeo(), mat(rig.U, g, /* glsl */ `
varying vec2 vP; void main(){ vP = position.xz * 1.3; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP.x * uR * ${F(mul)}, 0.08, vP.y * uR * ${F(mul)}, 1.0); }`, NOISE + SEG + /* glsl */ `
varying vec2 vP;
void main(){
  float t = uT - ${F(t0)}; if (t < 0.0) discard;
  float r = length(vP), a = atan(vP.y, vP.x), al = 0.0, sh = fbm(vP * 3.0 + uSeed), open = 1.0 - pow(1.0 - clamp(t / 0.16, 0.0, 1.0), 3.0); vec3 col = gCol;
  float out1 = 1.0 - smoothstep(${F(fade[0])}, ${F(fade[1])}, t);
  ${scorch ? `{ float b = smoothstep(0.86, 0.45, r + (sh - 0.5) * 0.5) * ${F(scorch)} * open; col = gDark; al = b; }` : ''}
  ${crack ? `{ float N = ${F(rays)}, q = a / 6.2831853 * N + (vnoise(vec2(r * 6.0, uSeed)) - 0.5) * 1.3, id = mod(floor(q), N), ln = (0.55 + 0.55 * h21(vec2(id, uSeed))) * open;
    float d = abs(fract(q) - 0.5) * 6.2831853 / N * r, w = 0.095 * (1.0 - r / ln) + 0.006, c1 = r < ln ? smoothstep(w, w * 0.45, d) : 0.0;
    float e = cellEdge(vP * 3.4 + uSeed), c2 = smoothstep(0.07, 0.01, e) * smoothstep(0.62, 0.30, r) * open * 0.8, c = max(c1, c2);
    float cool = smoothstep(0.25, ${F(fade[1])}, t); col = mix(col, mix(mix(gHi, gCol, smoothstep(0.0, 0.35, t)), gCol, cool), c); al = max(al, c); }` : ''}
  ${rune ? `{ float ra = a - uT * ${F(spin)}, gr = open, l = min(min(abs(r - 0.98), abs(r - 0.78)), min(abs(r - 0.60) + 0.004, abs(r - 0.30)));
    float ln = smoothstep(0.016, 0.006, l); vec2 q = vec2(cos(ra), sin(ra)) * r; float tri = 9.0;
    for (int i = 0; i < 6; i++) { float b = float(i) * 1.0471976; vec2 A = vec2(cos(b), sin(b)) * 0.60, B = vec2(cos(b + 2.0943951), sin(b + 2.0943951)) * 0.60; tri = min(tri, segd(q, A, B)); }
    ln = max(ln, smoothstep(0.014, 0.005, tri));
    float N = 30.0, fx = (fract(ra / 6.2831853 * N) * 2.0 - 1.0) * 1.35, id = floor(ra / 6.2831853 * N), fy = (r - 0.88) / 0.062, h1 = h21(vec2(id, 1.0)), h2 = h21(vec2(id, 2.0)), h3 = h21(vec2(id, 3.0)); vec2 g = vec2(fx, fy);
    float d = segd(g, vec2(-0.5 + h1 * 0.4, -0.8), vec2(-0.5 + h1 * 0.4, 0.8)); d = min(d, segd(g, vec2(-0.5, h2 * 1.6 - 0.8), vec2(0.6, h3 * 1.6 - 0.8))); d = min(d, h2 > 0.45 ? segd(g, vec2(0.45, -0.8), vec2(0.45, 0.4)) : abs(length(g - vec2(0.2, 0.2)) - 0.38));
    ln = max(ln, smoothstep(0.32, 0.14, d) * step(abs(fy), 1.0)); ln *= smoothstep(gr * 1.1, gr * 1.1 - 0.1, r);
    float fill = smoothstep(1.0, 0.97, r) * gr * (0.20 + 0.12 * sh + 0.16 * smoothstep(0.7, 0.0, r)) * ${F(fill)}; col = mix(mix(gCol, gDark, 0.35), mix(gCol, gHi, 0.6), ln); al = max(al, max(ln, fill)); }` : ''}
  ${hot ? `{ float h = smoothstep(0.80, 0.10, r + t * 0.6) * (1.0 - smoothstep(0.05, 0.40, t)) * ${F(hot)}; col = mix(col, gHi, h); al = max(al, h); }` : ''}
  al *= out1;
  for (int i = 0; i < ${waves}; i++) { float k = clamp((t - float(i) * 0.13) / ${F(waveT)}, 0.0, 1.0), rr = (1.0 - pow(1.0 - k, 2.4)) * ${F(waveR)}, w = step(0.001, k) * (1.0 - k), b = smoothstep(0.11, 0.0, abs(r - rr)), b2 = smoothstep(0.045, 0.0, abs(r - rr));
    float m = clamp(b * w * 1.7, 0.0, 1.0); col = mix(col, mix(gCol, gHi, b2), m); al = max(al, m); }
  if (al < 0.01) discard; gl_FragColor = vec4(col, min(al, 0.97));${OUT}}`)), order);
}
// 直立光柱（面向鏡頭）。cols＝{ pCol, pHi }
function kPillar(rig, cols, { t0 = 0, t1 = 0.5, tin = 0.06, tout = 0.2, w = 0.4, h = 7, op = 0.95, drop = 0, back = 0 } = {}, order = 3) {
  return part(rig, new THREE.Mesh(tongueGeo(), mat(rig.U, cols, /* glsl */ `
varying vec2 vUv; varying float vOn; void main(){ vUv = position.xy; float t = uT - ${F(t0)}; vOn = smoothstep(0.0, ${F(tin)}, t) * (1.0 - smoothstep(${typeof t1 === 'string' ? t1 + ' * 0.45' : F(t1 - t0 - tout)}, ${typeof t1 === 'string' ? t1 : F(t1 - t0)}, t));
  vec4 b = modelMatrix * vec4(0.0, 0.06, 0.0, 1.0); vec2 c = normalize(cameraPosition.xz - b.xz); ${back ? `b.xz -= c * ${F(back)};` : ''} float hh = ${F(h)}, y = position.y * hh;
  ${drop ? `y = max(y, hh * (1.0 - smoothstep(0.0, ${F(drop)}, t)));` : ''}
  b.xyz += vec3(c.y, 0.0, -c.x) * position.x * uR * ${F(w)} * (0.35 + 0.65 * vOn) + vec3(0.0, y, 0.0); gl_Position = projectionMatrix * viewMatrix * b; if (vOn <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`, NOISE + /* glsl */ `
varying vec2 vUv; varying float vOn; void main(){ float x = abs(vUv.x), n = fbm(vec2(vUv.x * 4.0, vUv.y * 4.0 - uT * 6.0)), st = 0.75 + 0.25 * sin(vUv.x * 26.0 + n * 6.0);
  float core = smoothstep(0.55, 0.15, x + (n - 0.5) * 0.18), gl = smoothstep(1.0, 0.62, x) * (0.70 + 0.40 * n) * st, a = max(core, gl) * smoothstep(1.0, 0.55, vUv.y) * smoothstep(0.0, 0.03, vUv.y) * vOn * ${F(op)};
  if (a < 0.01) discard; gl_FragColor = vec4(mix(pCol, pHi, core * 0.92), a);${OUT}}`)), order);
}
// 飛散的實心碎塊（石頭／甲片／水晶）。cols＝{ sLo, sMid, sHi }
function kChunks(rig, key, cols, { n = 40, seed = 1, t0 = 0, size = [0.1, 0.28], r0 = 0.2, spd = 0.8, up = 5, g = 9, life = 0.8, base = 'shard', bounce = 0 } = {}) {
  const B = base === 'rock' ? geo('rock', () => { const q = new THREE.DodecahedronGeometry(0.8, 0); q.scale(1, 0.75, 0.85); return q; }) : shardGeo();
  return part(rig, new THREE.Mesh(geo(key, () => instanced(B, n, seed, { aA: (i, R) => [R() * TAU, R(), size[0] + R() * R() * (size[1] - size[0]), 0.5 + R() * 0.9], aB: (i, R) => [R() * TAU, R(), R(), R()] })), mat(rig.U, cols, ROT + /* glsl */ `
attribute vec4 aA, aB; varying vec3 vN; varying float vM;
void main(){ float t = uT - ${F(t0)} - aB.y * 0.05, lf = ${F(life)} * (0.7 + 0.5 * aB.z), k = clamp(t / lf, 0.0, 1.0), r = uR * (${F(r0)} * aA.y + ${F(spd)} * aA.w * (1.0 - pow(1.0 - k, 1.6)));
  float y = 0.15 + ${F(up)} * aA.w * t - ${F(g)} * t * t; ${bounce ? 'y = y < 0.1 ? 0.1 + 0.25 * abs(sin(t * 9.0)) * (1.0 - k) : y;' : 'y = max(0.08, y);'}
  float s = aA.z * (t > 0.0 ? 1.0 - smoothstep(0.7, 1.0, k) : 0.0) * (0.8 + 0.2 * uR / 3.5); mat3 M = rY(aB.x + t * 4.0) * rX(aB.x * 3.0 + t * 8.0 * aA.w * (1.0 - 0.6 * k));
  vec3 p = s <= 0.001 ? vec3(0.0, -50.0, 0.0) : M * position * s + vec3(cos(aA.x) * r, y, sin(aA.x) * r); vN = M * normal; vM = aB.w; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`, /* glsl */ `
varying vec3 vN; varying float vM; void main(){ float l = dot(normalize(vN), normalize(vec3(-0.4, 0.8, 0.45))) * 0.5 + 0.5 + (vM - 0.5) * 0.18; gl_FragColor = vec4(mix(mix(sLo, sMid, smoothstep(0.18, 0.55, l)), sHi, smoothstep(0.62, 0.92, l)), 1.0);${OUT}}`, { solid: true })), 0);
}
// 柔光點：burst 爆開、rise 往上飄（loop＝持續）。cols＝{ dCol, dHi }
function kDots(rig, key, cols, { n = 50, seed = 2, t0 = 0, mode = 'burst', size = 0.2, r0 = 0.1, spd = 0.9, up = 4.5, g = 6, life = 0.8, h = 3, loop = 0, end = 99, swirl = 0, shape = 0 } = {}, order = 3) {
  return part(rig, new THREE.Points(geo(key, () => points(n, seed, { aA: (i, R) => [R() * TAU, R(), R(), 0.6 + R() * 0.8], aB: (i, R) => [R(), R(), R(), R()] })), mat(rig.U, cols, EMIT + /* glsl */ `
attribute vec4 aA, aB; varying float vA, vC, vR;
void main(){ float lf = ${F(life)} * (0.7 + 0.6 * aB.x), t = uT - ${F(t0)} - aB.y * ${loop ? F(life) : '0.08'}, k = ${loop ? 'fract(max(t, 0.0) / lf)' : 'clamp(t / lf, 0.0, 1.0)'}, a = aA.x + k * ${F(swirl)}, r, y;
  ${mode === 'burst' ? `r = uR * (${F(r0)} * aA.y + ${F(spd)} * aA.w * (1.0 - pow(1.0 - k, 1.9))); float tt = k * lf; y = max(0.08, 0.35 + ${F(up)} * aB.z * tt - ${F(g)} * tt * tt * 0.6);` : `r = uR * (${F(r0)} + ${F(spd)} * sqrt(aA.y)); y = 0.1 + ${F(h)} * k * (0.5 + 0.7 * aB.z);`}
  vA = t <= 0.0 ? 0.0 : smoothstep(0.0, 0.10, k) * (1.0 - smoothstep(0.55, 1.0, k)) * (1.0 - smoothstep(${end === 'uDur' ? '(uDur - 0.4)' : F(end - 0.3)}, ${F(end)}, uT)); vC = aB.w; vR = aA.x + uT * 2.0 * (aB.z - 0.5);
  emitPt(vA <= 0.0 ? vec3(0.0, -60.0, 0.0) : vec3(cos(a) * r, y, sin(a) * r), ${F(size)} * aA.w * (1.0 - 0.4 * k), 120.0); }`, /* glsl */ `
varying float vA, vC, vR; void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float d = length(p);
  ${shape === 'heart' ? 'vec2 h = vec2(abs(p.x) * 1.15, -p.y * 1.1 + 0.25); h.y -= 0.62 * sqrt(h.x + 0.001); d = length(h) * 1.45;' : ''}${shape === 'plus' ? 'vec2 q = abs(p); d = min(max(q.x * 1.05, q.y * 3.0), max(q.y * 1.05, q.x * 3.0));' : ''}${shape === 'feather' ? 'float c = cos(vR), s = sin(vR); p = mat2(c, -s, s, c) * p; p.y += p.x * p.x * 0.5; d = max(abs(p.x), length(vec2(p.x * 0.9, p.y * (3.2 + 1.2 * p.x))));' : ''}
  float a = smoothstep(1.0, ${shape ? '0.86' : '0.45'}, d) * vA; if (a < 0.01) discard; gl_FragColor = vec4(mix(dCol, dHi, ${shape ? 'smoothstep(1.0, 0.2, d) * 0.6 + vC * 0.4' : 'smoothstep(0.75, 0.2, d)'}), a);${OUT}}`)), order);
}
// 煙塵團。cols＝{ kLo, kHi }
function kPuffs(rig, key, cols, { n = 30, seed = 3, t0 = 0, r0 = 0.3, r1 = 1, size = 1.4, life = 0.9, rise = 0.7, op = 0.8, ring = 1 } = {}, order = 2) {
  return part(rig, new THREE.Points(geo(key, () => points(n, seed, { aA: (i, R) => [i / n * TAU * (ring ? 1 : 2.399) + R() * 0.3, R(), R(), 0.7 + R() * 0.6], aB: (i, R) => [R(), R(), R(), R()] })), mat(rig.U, cols, EMIT + /* glsl */ `
attribute vec4 aA, aB; varying float vE, vS, vO;
void main(){ float t = uT - ${F(t0)} - aB.y * 0.08, k = clamp(t / (${F(life)} * (0.8 + 0.45 * aB.z)), 0.0, 1.0), ez = 1.0 - pow(1.0 - k, 2.6), r = uR * mix(${F(r0)}, ${F(r1)}, ez) * (0.85 + 0.3 * aB.x), s = ${F(size)} * aA.w * (0.45 + 0.75 * ez) * (0.75 + 0.25 * uR / 3.5);
  vE = smoothstep(0.25, 1.0, k); vS = aB.x; vO = smoothstep(0.0, 0.08, t); emitPt(t <= 0.0 || k >= 1.0 ? vec3(0.0, -60.0, 0.0) : vec3(cos(aA.x) * r, 0.35 + ${F(rise)} * k * (0.5 + aB.w), sin(aA.x) * r), s, 260.0); }`, NOISE + PUFF + /* glsl */ `
varying float vE, vS, vO; void main(){ vec4 c = puffCol(gl_PointCoord * 2.0 - 1.0, vS, vE, kLo, kHi); c.a *= vO * ${F(op)}; if (c.a < 0.02) discard; gl_FragColor = c;${OUT}}`)), order);
}

// ================= 烈焰劍痕（uR＝半寬、uX＝長度，順著 rot 往前） =================
DEFS.flame = {
  dur: 4,
  build(rig) {
    const U = rig.U, c = FIRE_PAL[0], pick = (...k) => Object.fromEntries(k.map(x => [x, c[x]]));
    const LIFE = 'float burn(float z){ return smoothstep(0.0, 0.16, uT - z * 0.26) * (1.0 - smoothstep(uDur - 0.75, uDur - 0.05, uT + z * 0.12)); }\n';
    part(rig, new THREE.Mesh(planeGeo(), mat(U, pick('f1', 'f3', 'gHot', 'gDark'), /* glsl */ `
varying vec2 vP; void main(){ vP = vec2(position.x * 1.7, position.z * 0.5 + 0.5); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP.x * uR, 0.075, vP.y * (uX + 1.0) - 0.4, 1.0); }`, LIFE + NOISE + /* glsl */ `
varying vec2 vP;
void main(){ float z = vP.y * (uX + 1.0), x = vP.x * uR, sh = fbm(vec2(x, z) * 1.1 + uSeed), taper = smoothstep(0.0, 0.10, vP.y) * smoothstep(1.0, 0.90, vP.y), b = burn(vP.y);
  float wob = x - (vnoise(vec2(z * 1.2, uSeed)) - 0.5) * 0.9, body = smoothstep(1.25, 0.55, abs(vP.x) + (sh - 0.5) * 0.8 + (1.0 - taper) * 0.7);
  float main1 = smoothstep(0.26, 0.05, abs(wob) + (sh - 0.5) * 0.22) * taper, e = cellEdge(vec2(x, z) * 0.95 + uSeed), c = max(main1, smoothstep(0.12, 0.02, e) * smoothstep(1.15, 0.35, abs(vP.x) + (1.0 - taper)));
  float pulse = 0.82 + 0.18 * sin(uT * 5.0 + z * 1.4); vec3 col = mix(gDark, mix(f1, gHot, 0.5) * pulse, c); col = mix(col, f3, main1 * 0.75 * pulse);
  float fr = uT / 0.26 , flash = smoothstep(0.16, 0.0, abs(vP.y - fr)) * step(fr, 1.25) * smoothstep(1.0, 0.1, abs(vP.x)); col = mix(col, f3, flash);
  float al = max(max(body * 0.60, c * 0.95) * b, flash); if (al < 0.01) discard; gl_FragColor = vec4(col, al);${OUT}}`)), 1);
    rig.tongues = part(rig, new THREE.Mesh(geo('flameTongues', () => instanced(tongueGeo(), 40, 101, { aA: (i, R) => [(R() * 2 - 1) * 0.78, (i + R() * 0.7) / 40, 0.7 + R() * 0.6, R()], aB: (i, R) => [R(), R(), R(), R()] })), mat(U, pick('f0', 'f1', 'f2', 'f3'), LIFE + /* glsl */ `
attribute vec4 aA, aB; varying vec2 vUv; varying float vEr, vSd;
void main(){ vUv = position.xy; vSd = aB.x; float z = uTo.x > 0.5 ? 1.0 - aA.y : aA.y, b = burn(z), pul = 0.86 + 0.14 * sin(uT * (3.0 + 2.5 * aB.y) + aB.z * 6.28), big = 1.0 + 0.9 * smoothstep(0.35, 0.0, uT - z * 0.26);
  vEr = 1.0 - b; vec4 w = modelMatrix * vec4(aA.x * uR, 0.02, 0.25 + z * (uX - 0.4), 1.0); vec2 tc = normalize(cameraPosition.xz - w.xz);
  vec2 sz = vec2(0.92, 1.75) * aA.z * pul * vec2(1.0, big * (0.35 + 0.65 * b)); w.xyz += vec3(tc.y, 0.0, -tc.x) * position.x * sz.x + normalize(vec3(-tc.x * 0.45, 1.0, -tc.y * 0.45)) * position.y * sz.y;
  gl_Position = b <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * w; }`, FLAME + /* glsl */ `
varying vec2 vUv; varying float vEr, vSd; void main(){ vec4 c = flameCol(vUv.x, vUv.y, uT, vSd, vEr, f0, f1, f2, f3); c.a *= smoothstep(0.02, 0.28, vUv.y); if (c.a < 0.02) discard; gl_FragColor = c;${OUT}}`)), 2);
    part(rig, new THREE.Points(geo('flamePts', () => points(70, 102, { aA: (i, R) => [R() * 2 - 1, R(), R(), 0.6 + R() * 0.8], aB: (i, R) => [R(), R(), R(), R()] })), mat(U, pick('f1', 'f2', 'f3'), LIFE + EMIT + /* glsl */ `
attribute vec4 aA, aB; varying float vA, vE; void main(){ float k = fract(aA.z + uT * (0.7 + 0.6 * aB.x)); vE = k; vA = smoothstep(0.0, 0.1, k) * (1.0 - k) * burn(aA.y);
  emitPt(vA <= 0.01 ? vec3(0.0, -60.0, 0.0) : vec3(aA.x * uR * 0.9 + sin(uT * 3.0 + aB.y * 6.28) * 0.25 * k, 0.4 + 2.6 * k * (0.5 + 0.7 * aB.z), aA.y * uX), 0.19 * aA.w, 60.0); }`, /* glsl */ `
varying float vA, vE; void main(){ float d = length(gl_PointCoord * 2.0 - 1.0), a = smoothstep(1.0, 0.45, d) * min(1.0, vA * 1.6); if (a < 0.01) discard; gl_FragColor = vec4(mix(f3, f1, smoothstep(0.1, 0.7, vE + d * 0.3)), a);${OUT}}`)), 3);
  },
  setup(rig, { tier, rot }) { PAL(rig, FIRE_PAL[tier >= 2 ? 1 : 0]); rig.U.uTo.value.x = Math.cos(rot) < 0 ? 1 : 0; },   // 往畫面深處放時，火舌順序反過來（遠的先畫）
};

// ================= 破甲重斬 =================
const CRUSH_PAL = [
  { gDark: '#4a3410', gCol: '#f2ae1e', gHi: '#fff6cc', pCol: '#ffc63a', pHi: '#fffbe6', sLo: '#8a5a10', sMid: '#f0b52a', sHi: '#fff3b8', dCol: '#ffb41e', dHi: '#fff6c8', hCol: '#f7bd35', hHi: '#fffbe0', hLo: '#a86a10' },
  { gDark: '#3c0a0c', gCol: '#f03222', gHi: '#ffe3c8', pCol: '#ff4a2e', pHi: '#fff0e2', sLo: '#6e0d10', sMid: '#e8392a', sHi: '#ffc6a0', dCol: '#ff3a22', dHi: '#ffe2c0', hCol: '#ee3f2c', hHi: '#ffe6d0', hLo: '#7d1012' },
];
DEFS.crush = {
  dur: 1.4,
  build(rig) {
    const c = CRUSH_PAL[0], pick = (...k) => Object.fromEntries(k.map(x => [x, c[x]]));
    kGround(rig, pick('gDark', 'gCol', 'gHi'), { rays: 15, waves: 2, waveR: 1.25, waveT: 0.40, fade: [0.80, 1.38], scorch: 0.75, hot: 1.25 });
    kPillar(rig, pick('pCol', 'pHi'), { t1: 0.42, tin: 0.02, tout: 0.24, w: 0.42, h: 8, drop: 0.04 });
    kChunks(rig, 'crushRock', { sLo: '#3d332c', sMid: '#7c6a5c', sHi: '#c3b19c' }, { n: 44, seed: 111, size: [0.14, 0.40], spd: 0.75, up: 5.5, life: 0.9, base: 'rock', bounce: 1 });
    kChunks(rig, 'crushShard', pick('sLo', 'sMid', 'sHi'), { n: 120, seed: 112, size: [0.18, 0.55], spd: 1.05, up: 7.5, life: 0.9 });
    kDots(rig, 'crushDots', pick('dCol', 'dHi'), { n: 70, seed: 113, size: 0.28, spd: 1.15, up: 7 });
    // 被劈成兩半的盾：從中間裂開、往兩側倒
    part(rig, new THREE.Mesh(geo('halfShield', () => instanced(tongueGeo(), 2, 114, { aA: (i) => [i ? 1 : -1, 0, 0, 0] })), mat(rig.U, pick('hCol', 'hHi', 'hLo'), /* glsl */ `
attribute vec4 aA; varying vec2 vUv; varying float vS, vA;
void main(){ vUv = position.xy; vS = aA.x; float t = uT - 0.05, k = clamp(t / 0.95, 0.0, 1.0), pop = 1.0 - pow(1.0 - clamp(t / 0.10, 0.0, 1.0), 3.0), sp = 1.0 - pow(1.0 - clamp((t - 0.12) / 0.6, 0.0, 1.0), 2.5); vA = pop * (1.0 - smoothstep(0.55, 1.0, k));
  vec4 b = modelMatrix * vec4(0.0, 0.35, 0.0, 1.0); vec2 c = normalize(cameraPosition.xz - b.xz); vec3 side = vec3(c.y, 0.0, -c.x), up = normalize(vec3(-c.x * 0.4, 1.0, -c.y * 0.4)); float an = -aA.x * sp * 0.50, sc = 0.62 * uR * 0.5; vec2 p = vec2(position.x, position.y * 2.2) * sc; p = mat2(cos(an), sin(an), -sin(an), cos(an)) * p;
  b.xyz += side * (p.x + aA.x * sp * 0.42 * sc) + up * (p.y + 0.35 * sin(sp * 3.14) * sc); gl_Position = t <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * b; }`, NOISE + /* glsl */ `
varying vec2 vUv; varying float vS, vA;
void main(){ vec2 p = vec2(vUv.x, vUv.y * 2.2 - 1.15); float jag = (vnoise(vec2(p.y * 5.0, 3.0)) - 0.5) * 0.26 + (abs(fract(p.y * 2.3) - 0.5) - 0.25) * 0.16; if ((p.x - jag) * vS < 0.012) discard;
  float w = p.y > 0.1 ? 0.80 - 0.10 * (p.y - 0.1) : 0.80 * sqrt(max(0.0, 1.0 - pow((0.1 - p.y) / 1.18, 1.8))), top = 0.92 - 0.10 * cos(p.x * 3.9), d = min(w - abs(p.x), top - p.y); if (d < 0.0) discard;
  float rim = smoothstep(0.17, 0.13, d), l = 0.5 + 0.35 * p.y - 0.25 * p.x; vec3 col = mix(mix(hLo, hCol, smoothstep(0.15, 0.7, l)), mix(hCol, hHi, smoothstep(0.2, 0.8, l)), rim); float cr = smoothstep(0.075, 0.045, abs(p.x)) * step(-0.75, p.y) * step(p.y, 0.62) + smoothstep(0.075, 0.045, abs(p.y - 0.18)) * step(abs(p.x), 0.5); col = mix(col, hHi, clamp(cr, 0.0, 1.0) * (1.0 - rim) * 0.85);
  col = mix(col, vec3(1.0), smoothstep(0.10, 0.0, (p.x - jag) * vS) * 0.8); gl_FragColor = vec4(col, vA * smoothstep(0.0, 0.03, d));${OUT}}`)), 3);
  },
  setup(rig, { tier }) { PAL(rig, CRUSH_PAL[tier >= 2 ? 1 : 0]); },
};
// 碎石不吃等級配色：PAL 會改到同名顏色，建好後鎖回石頭色
{ const s0 = DEFS.crush.setup; DEFS.crush.setup = (rig, o) => { s0(rig, o); const u = rig.group.children[2].material.uniforms; u.sLo.value.set('#3d332c'); u.sMid.value.set('#7c6a5c'); u.sHi.value.set('#c3b19c'); }; }

// ================= 躍擊（0.55 秒落地） =================
DEFS.leap = {
  dur: 1.5,
  build(rig) {
    const T = 0.53;
    kGround(rig, { gDark: '#4b4036', gCol: '#38c6f4', gHi: '#e9fcff' }, { t0: T, rays: 17, waves: 2, waveR: 1.12, waveT: 0.36, fade: [0.55, 0.95], scorch: 0.55, hot: 0.9 });
    kPillar(rig, { pCol: '#3cc4f6', pHi: '#f0fdff' }, { t0: 0.18, t1: 0.80, tin: 0.08, tout: 0.24, w: 0.28, h: 7.5, drop: 0.34 });
    kChunks(rig, 'leapRock', { sLo: '#5a4c3f', sMid: '#a08c76', sHi: '#e0cfb4' }, { n: 64, seed: 121, t0: T, size: [0.18, 0.52], r0: 0.35, spd: 0.66, up: 6, life: 0.8, base: 'rock', bounce: 1 });
    kDots(rig, 'leapDots', { dCol: '#49c8f5', dHi: '#f2fdff' }, { n: 36, seed: 122, t0: T, size: 0.20, spd: 1.0, up: 5 });
    kPuffs(rig, 'leapDust', { kLo: '#b39d80', kHi: '#efe2c8' }, { n: 40, seed: 123, t0: T + 0.02, r0: 0.35, r1: 1.0, size: 1.6, life: 0.72, op: 0.78 });
  },
};

// ---------- 共用：繞著中心往上捲的光帶 ----------
function kHelix(rig, key, cols, { n = 2, t0 = 0, t1 = 1.8, r = 0.35, h = 3.2, turns = 1.4, spin = 5, w = 0.22, flare = 0.3 } = {}, order = 3) {
  const g = geo(key, () => { const P = [], A = [], I = [], S = 48; for (let k = 0; k < n; k++) { const b = P.length / 3; for (let i = 0; i <= S; i++) for (let j = 0; j < 2; j++) { P.push(i / S, j, 0); A.push(k / n * TAU, k, 0, 0); } for (let i = 0; i < S; i++) { const a = b + i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); q.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(A), 4)); q.setIndex(I); q.boundingSphere = BOUND; return q; });
  return part(rig, new THREE.Mesh(g, mat(rig.U, cols, /* glsl */ `
attribute vec4 aA; varying vec2 vUv; varying float vOn; void main(){ vUv = position.xy; float t = uT - ${F(t0)}, u = position.x, g = smoothstep(0.0, 0.35, t); vOn = step(0.0, t) * smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(${typeof t1 === 'string' ? t1 + ' * 0.65' : F(t1 - t0 - 0.4)}, ${typeof t1 === 'string' ? t1 : F(t1 - t0)}, t));
  float a = aA.x + u * ${F(turns * 6.2832)} - uT * ${F(spin)}, r = uR * (${F(r)} + ${F(flare)} * u * u) * (0.6 + 0.4 * g) * (1.0 + 0.5 * (1.0 - vOn) * step(0.5, t)), y = 0.15 + u * ${F(h)} * g + (position.y - 0.5) * ${F(w)} * sin(3.14159 * u) * 2.0;
  gl_Position = vOn <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(cos(a) * r, y, sin(a) * r, 1.0); }`, /* glsl */ `
varying vec2 vUv; varying float vOn; void main(){ float v = abs(vUv.y * 2.0 - 1.0), a = smoothstep(1.0, 0.55, v) * smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.7, vUv.x) * vOn; if (a < 0.01) discard; gl_FragColor = vec4(mix(wCol, wHi, smoothstep(0.7, 0.1, v)), a);${OUT}}`)), order);
}
// ---------- 共用：閃電（面片永遠朝鏡頭；每 1/22 秒換一次折線，中間連續變形） ----------
function kBolts(rig, key, cols, { n = 2, mode = 'link', life = 0.45, w = 0.3, t0 = 0 } = {}, order = 4) {
  const g = geo(key, () => { const P = [], A = [], I = [], S = 28, R = rng(171); for (let k = 0; k < n; k++) { const b = P.length / 3, q = [k / n * TAU + R() * 0.4, k, R(), R()]; for (let i = 0; i <= S; i++) for (let j = 0; j < 2; j++) { P.push(i / S, j * 2 - 1, 0); A.push(...q); } for (let i = 0; i < S; i++) { const a = b + i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); q.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(A), 4)); q.setIndex(I); q.boundingSphere = BOUND; return q; });
  return part(rig, new THREE.Mesh(g, mat(rig.U, cols, NOISE + /* glsl */ `
attribute vec4 aA; varying vec2 vUv; varying float vA;
vec3 jag(float i, float f){ return vec3(h21(vec2(i, f)), h21(vec2(i + 40.0, f)), h21(vec2(i + 80.0, f))); }
vec3 off(float u, float sd){ float q = uT * 18.0, f = floor(q) + sd, m = smoothstep(0.7, 1.0, fract(q)), s = u * ${mode === 'link' ? '7.0' : '4.0'}, i = floor(s), k = s - i; vec3 a = mix(jag(i, f), jag(i + 1.0, f), k), b = mix(jag(i, f + 1.0), jag(i + 1.0, f + 1.0), k); return (mix(a, b, m) - 0.5) * 2.0 * smoothstep(0.0, 0.10, u) * smoothstep(1.0, 0.90, u); }
void main(){ float u = position.x, t = uT - ${F(t0)}, sd = aA.y * 13.0 + uSeed; vUv = vec2(u, position.y);
  ${mode === 'link' ? 'vec3 A = vec3(0.0), B = uTo; float amp = min(0.8, 0.22 + length(uTo) * 0.08), W = aA.y < 0.5 ? 1.0 : 0.38; amp *= aA.y < 0.5 ? 1.0 : 1.5;' : 'float rr = uR * (0.62 + 0.45 * aA.z) * smoothstep(0.0, 0.10, t); vec3 A = vec3(0.0, 0.7, 0.0), B = vec3(cos(aA.x) * rr, 0.15 + 0.7 * aA.w, sin(aA.x) * rr); float amp = 0.24, W = 0.62;'}
  vec3 dr = normalize(B - A + 1e-4), o0 = off(max(u - 0.018, 0.0), sd), o1 = off(u, sd), o2 = off(min(u + 0.018, 1.0), sd); o0 -= dr * dot(o0, dr); o1 -= dr * dot(o1, dr); o2 -= dr * dot(o2, dr); vec3 p = mix(A, B, u) + o1 * amp, q = p + (B - A) * 0.036 + (o2 - o0) * amp; vec3 wp = (modelMatrix * vec4(p, 1.0)).xyz, wq = (modelMatrix * vec4(q, 1.0)).xyz; vec3 sd3 = normalize(cross(wq - wp, cameraPosition - wp) + 1e-5);
  float k = clamp(t / ${F(life)}, 0.0, 1.0); vA = step(0.0, t) * (1.0 - k * k) * step(u, t / 0.05) * (0.75 + 0.25 * sin(uT * 70.0 + sd)); wp += sd3 * position.y * ${F(w)} * W * (1.0 - 0.6 * k) * ${mode === 'link' ? '1.0' : '(1.0 - 0.55 * u)'};
  gl_Position = vA <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(wp, 1.0); }`, /* glsl */ `
varying vec2 vUv; varying float vA; void main(){ float v = abs(vUv.y), core = smoothstep(0.46, 0.28, v), mid = smoothstep(0.80, 0.60, v), gl = smoothstep(1.0, 0.72, v) * 0.45, a = max(max(core, mid * 0.95), gl) * vA; if (a < 0.01) discard; gl_FragColor = vec4(mix(mix(bCol * 0.7, bCol, mid), bHi, core), a);${OUT}}`)), order);
}

// ================= 雷光鎖鏈：link＝兩點間的閃電、zap＝打中的位置 =================
const ZAP_PAL = [{ bCol: '#8a5cff', bHi: '#fbf6ff', gDark: '#2c1d5c', gCol: '#8f63ff', gHi: '#f6efff', dCol: '#8d6bff', dHi: '#f8f2ff' }, { bCol: '#ff9a00', bHi: '#fffdf0', gDark: '#55390a', gCol: '#f5b422', gHi: '#fff7d2', dCol: '#ffb41e', dHi: '#fff8d6' }];
const zpick = (...k) => Object.fromEntries(k.map(x => [x, ZAP_PAL[0][x]]));
const zset = (rig, { tier }) => PAL(rig, ZAP_PAL[tier >= 2 ? 1 : 0]);
DEFS.link = { dur: 0.45, build(rig) { kBolts(rig, 'linkBolt', zpick('bCol', 'bHi'), { n: 2, mode: 'link', life: 0.45, w: 0.36 }); }, setup: zset };
DEFS.zap = {
  dur: 0.9,
  build(rig) {
    kGround(rig, zpick('gDark', 'gCol', 'gHi'), { scorch: 0.45, rays: 9, waves: 1, waveR: 1.15, waveT: 0.3, fade: [0.4, 0.85], hot: 1.2 });
    rig.rune = kGround(rig, zpick('gDark', 'gCol', 'gHi'), { scorch: 0, crack: 0, rune: 1, waves: 0, hot: 0, fade: [0.45, 0.88], spin: 2.2, mul: 1.05 });
    kBolts(rig, 'zapBolt', zpick('bCol', 'bHi'), { n: 5, mode: 'star', life: 0.55, w: 0.30 });
    kDots(rig, 'zapDots', zpick('dCol', 'dHi'), { n: 34, seed: 131, size: 0.20, spd: 0.95, up: 4.5, life: 0.65 });
  },
  setup(rig, o) { zset(rig, o); rig.rune.visible = o.tier >= 2; },
};

// ================= 聖劍審判（1.0 秒落地） =================
const swordGeo = () => geo('sword', () => {   // 立著的聖劍：劍尖在 y=0；aC：0 劍身、1 金屬、2 握把、3 寶石；aE：劍身橫向位置（0 劍脊～1 刃口）
  const P = [], K = [], E = [], tri = (a, b, c, k, ea = 0, eb = 0, ec = 0) => { P.push(...a, ...b, ...c); K.push(k, k, k); E.push(ea, eb, ec); };
  const add = (g, c) => { const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count; P.push(...q.attributes.position.array); for (let i = 0; i < n; i++) { K.push(c); E.push(0); } };
  const T = (g, x, y, z, rz = 0) => { g.rotateZ(rz); g.translate(x, y, z); return g; };
  // 劍身：尖端銳利 → 上段寬 → 收腰 → 近護手處外張成倒刺
  const B = [[0, 0], [0.55, 0.23], [0.95, 0.31], [1.9, 0.235], [2.45, 0.29], [2.62, 0.43], [2.78, 0.27], [3.05, 0.25]], ridge = w => Math.min(0.10, w * 0.4);
  for (let i = 0; i < B.length - 1; i++) { const [y0, w0] = B[i], [y1, w1] = B[i + 1]; for (const z of [1, -1]) for (const x of [1, -1]) {
    const a = [0, y0, ridge(w0) * z], b = [w0 * x, y0, 0], c = [w1 * x, y1, 0], d = [0, y1, ridge(w1) * z]; tri(a, b, c, 0, 0, 1, 1); tri(a, c, d, 0, 0, 1, 0); } }
  // 護手：左右各一片展開的羽翼（三層羽毛）
  const ex = { depth: 0.10, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 5 };
  for (const x of [1, -1]) [[0.98, 0.78, -0.10], [0.92, 0.40, 0.0], [0.74, 0.06, 0.10]].forEach(([L, up, z]) => {
    const h = new THREE.Shape(); h.moveTo(0, -0.13); h.quadraticCurveTo(L * 0.72, -0.16 + up * 0.10, L, up); h.quadraticCurveTo(L * 0.52, up * 0.42 + 0.12, 0, 0.13); h.closePath();
    const g = new THREE.ExtrudeGeometry(h, ex); g.translate(0, 0, -0.05 + z); if (x < 0) g.scale(-1, 1, 1); g.translate(0.06 * x, 3.13, 0); add(g, 1); });
  add(T(new THREE.CylinderGeometry(0.27, 0.27, 0.24, 6).rotateX(Math.PI / 2), 0, 3.14, 0), 1); add(T(new THREE.OctahedronGeometry(0.25, 0).scale(0.75, 1.15, 1.0), 0, 3.14, 0), 3);
  add(T(new THREE.CylinderGeometry(0.075, 0.09, 0.78, 8), 0, 3.70, 0), 2); for (const y of [3.42, 3.70, 3.98]) add(T(new THREE.CylinderGeometry(0.115, 0.115, 0.06, 8), 0, y, 0), 1);
  add(T(new THREE.OctahedronGeometry(0.15, 0), 0, 4.20, 0), 3); for (const x of [1, -1]) add(T(new THREE.ConeGeometry(0.07, 0.36, 4), 0.16 * x, 4.20, 0, -0.45 * x), 1); add(T(new THREE.ConeGeometry(0.06, 0.24, 4), 0, 4.44, 0), 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(K), 1)); g.setAttribute('aE', new THREE.BufferAttribute(new Float32Array(E), 1)); g.computeVertexNormals(); g.boundingSphere = BOUND; return g;
});
const GOLD = { gDark: '#6b4a10', gCol: '#f0b126', gHi: '#fffae0', pCol: '#ffc73c', pHi: '#fffdf0', dCol: '#ffb923', dHi: '#fff9dc', wCol: '#ffc433', wHi: '#fffbe6', sLo: '#8f5f10', sMid: '#f2bb35', sHi: '#fff6c6', cBlade: '#e9f1fb', cBladeLo: '#7f97b8', cGold: '#f3b52c', cGoldLo: '#95620f' };
const au = (...k) => Object.fromEntries(k.map(x => [x, GOLD[x]]));
DEFS.judge = {
  dur: 3,
  build(rig) {
    const T = 0.98;
    kGround(rig, au('gDark', 'gCol', 'gHi'), { t0: 0.30, scorch: 0, crack: 0, rune: 1, waves: 0, hot: 0, fade: [2.0, 2.6], spin: 0.5, mul: 1.12, fill: 1.9 });
    kGround(rig, au('gDark', 'gCol', 'gHi'), { t0: T, rays: 21, waves: 3, waveR: 1.25, waveT: 0.5, fade: [0.9, 1.7], scorch: 0.35, hot: 1.3 });
    kPillar(rig, au('pCol', 'pHi'), { t0: T - 0.02, t1: T + 0.75, tin: 0.03, tout: 0.5, w: 0.40, h: 10, op: 0.80, back: 1.9 }, 0);
    kChunks(rig, 'judgeRock', { sLo: '#5b4a34', sMid: '#a5906c', sHi: '#e9d8b0' }, { n: 50, seed: 141, t0: T, size: [0.16, 0.5], r0: 0.25, spd: 0.75, up: 7, life: 1.0, base: 'rock', bounce: 1 });
    const FALL = `float fall(){ float k = clamp((uT - 0.42) / ${F(T - 0.42)}, 0.0, 1.0); return 11.0 * (1.0 - k); }\n`;
    part(rig, new THREE.Mesh(swordGeo(), mat(rig.U, { ...au('cBlade', 'cGold', 'cGoldLo', 'gHi'), cBladeLo: '#5f7fc0', cRune: '#ffb01a', cGem: '#1f8bff' }, FALL + /* glsl */ `
attribute float aC, aE; varying vec3 vN, vP; varying float vC, vE;
void main(){ float sc = 0.62 + 0.38 * uR / 4.5; vC = aC; vE = aE; vP = position; vec3 p = position * sc * vec3(2.55, 1.80, 2.2); float sh = uT > ${F(T)} ? 0.05 * exp(-(uT - ${F(T)}) * 7.0) * sin(uT * 60.0) : 0.0;
  p.x += sh * p.y; p.y += fall() - 0.55 * sc; p.z -= 0.95 * sc; vN = normalize(mat3(modelMatrix) * normal); if (uT < 0.42) p.y = -60.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`, NOISE + SEG + /* glsl */ `
varying vec3 vN, vP; varying float vC, vE;
void main(){ float dis = smoothstep(2.0, 2.7, uT), n = fbm(vP.xy * 4.0 + vP.z * 3.0) * 0.75 + vP.y * 0.07; if (n < dis * 1.1) discard;
  float l = abs(dot(normalize(vN), normalize(vec3(-0.45, 0.55, 0.7)))), side = step(0.0, vP.x); vec3 col;
  if (vC < 0.5) {   // 劍身：左右兩面一亮一暗、白亮刃口、金線、發光符文劍脊
    col = mix(cBladeLo, cBlade, mix(0.38, 1.0, 1.0 - side) * (0.7 + 0.3 * l)); col = mix(col, vec3(1.0), smoothstep(0.76, 0.82, vE));
    float x = abs(vP.x); col = mix(col, cGoldLo, smoothstep(0.125, 0.115, x) * step(0.5, vP.y)); col = mix(col, cGold, smoothstep(0.112, 0.102, x) * step(0.53, vP.y)); col = mix(col, vec3(0.10, 0.13, 0.34), smoothstep(0.086, 0.078, x) * step(0.60, vP.y));
    float ry = vP.y * 2.6, id = floor(ry); vec2 q = vec2(vP.x / 0.060, (fract(ry) * 2.0 - 1.0) * 2.6); float d = mod(id, 2.0) < 0.5 ? abs(abs(q.x) + abs(q.y) * 0.55 - 0.80) : min(abs(abs(q.x) * 1.1 + q.y * 0.9 - 0.9), abs(abs(q.x) * 1.1 + q.y * 0.9 + 0.5)) + step(1.7, abs(q.y)); d = min(d, abs(q.x) + step(abs(q.y), 1.75));
    float pul = 0.75 + 0.25 * sin(uT * 9.0 - vP.y * 3.0); col = mix(col, mix(cRune, gHi, pul), smoothstep(0.34, 0.16, d) * step(0.70, vP.y) * step(x, 0.078)); col = mix(col, vec3(1.0), smoothstep(0.32, 0.0, abs(vP.y - vP.x * 0.8 - mod(uT * 5.0, 7.0))) * 0.65);
  } else if (vC < 1.5) { float g = clamp(length(vP.xy - vec2(0.0, 3.1)) * 0.9, 0.0, 1.0); col = mix(cGoldLo, cGold, smoothstep(0.05, 0.55, l * (0.45 + 0.75 * g) + vP.z * 1.2)); col = mix(col, gHi, smoothstep(0.80, 0.97, l) * 0.85); }
  else if (vC < 2.5) col = mix(vec3(0.05, 0.07, 0.22), vec3(0.16, 0.24, 0.58), l) * (0.75 + 0.25 * step(0.5, fract(vP.y * 9.0 + vP.x * 5.0)));
  else col = mix(mix(cGem * 0.35, cGem, smoothstep(0.1, 0.6, l)), vec3(0.88, 0.98, 1.0), smoothstep(0.72, 0.95, l));
  col = mix(col, gHi, smoothstep(dis * 1.1 + 0.10, dis * 1.1, n) * step(0.001, dis)); col = mix(col, gHi, 0.22 * (1.0 - smoothstep(${F(T)}, ${F(T + 0.35)}, uT))); gl_FragColor = vec4(col, 1.0);${OUT}}`, { solid: true })), 0);
    // 劍後的日輪光環＋沿著劍身的金色光暈
    part(rig, new THREE.Mesh(planeGeo(), mat(rig.U, au('pCol', 'pHi'), FALL + /* glsl */ `
varying vec2 vP; void main(){ vP = position.xz * vec2(1.0, -1.0); float sc = 0.62 + 0.38 * uR / 4.5; vec4 w = modelMatrix * vec4(0.0, 3.65 * sc + fall() - 0.55 * sc, -1.35 * sc, 1.0); w.xy += vP * vec2(2.6, 4.4) * sc; gl_Position = uT < 0.42 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * w; }`, /* glsl */ `
varying vec2 vP; void main(){ vec2 q = vP * vec2(2.6, 4.4), c = q - vec2(0.0, 1.95); float al = (1.0 - smoothstep(1.9, 2.5, uT)), open = smoothstep(${F(T - 0.05)}, ${F(T + 0.22)}, uT), r = length(c), a = atan(c.y, c.x) + uT * 0.7;
  float R = 1.35 * (0.55 + 0.45 * open), ring = smoothstep(0.075, 0.045, abs(r - R)), r2 = smoothstep(0.035, 0.015, abs(r - R * 0.84)), f = abs(fract(a / 6.2831853 * 12.0) - 0.5) * 2.0, L = mix(0.28, 0.62, step(0.5, fract(a / 6.2831853 * 6.0))), k = (r - R) / L, ray = step(0.0, k) * smoothstep(0.0, 0.10, (1.0 - k) * 0.55 - (1.0 - f));
  float glow = exp(-pow(abs(q.x) / 0.62, 2.0)) * smoothstep(-3.6, -2.4, q.y) * smoothstep(2.6, 1.2, q.y) * 0.55, m = max(max(ring, r2), ray) * open, o = max(m * 0.95, glow) * al; if (o < 0.01) discard; gl_FragColor = vec4(mix(pCol, pHi, max(ring * 0.75, r2) * open), o);${OUT}}`)), 1);
    kChunks(rig, 'judgeShard', au('sLo', 'sMid', 'sHi'), { n: 60, seed: 142, t0: T, size: [0.14, 0.42], spd: 1.0, up: 8, life: 1.0 });
    kHelix(rig, 'judgeHelix', au('wCol', 'wHi'), { n: 3, t0: T + 0.15, t1: 2.75, r: 0.30, h: 5, turns: 1.3, spin: 6, w: 0.30, flare: 0.28 });
    kDots(rig, 'judgeDots', au('dCol', 'dHi'), { n: 60, seed: 143, t0: T, size: 0.30, spd: 1.2, up: 8, life: 1.0 });
    kDots(rig, 'judgeRise', au('dCol', 'dHi'), { n: 60, seed: 144, t0: T + 0.2, mode: 'rise', loop: 1, size: 0.22, r0: 0.1, spd: 0.9, h: 4.5, life: 0.9, end: 2.9, swirl: 1.2 });
  },
};

// ================= 星隕風暴（單顆，1.3 秒落地） =================
const STORM_PAL = [{ gDark: '#241447', gCol: '#8a4dff', gHi: '#f8eaff', dCol: '#a56bff', dHi: '#fdf3ff', sLo: '#3b1f86', sMid: '#9a66ff', sHi: '#f2e2ff', mCol: '#a24dff', mHi: '#ffd9ff', mRock: '#2c2150', f0: '#2f22a8', f1: '#7a48ff', f2: '#d99bff', f3: '#fff0ff' },
  { gDark: '#3d2608', gCol: '#f2a81e', gHi: '#fff8da', dCol: '#ffb01e', dHi: '#fff7d0', sLo: '#8a4e0c', sMid: '#f5b02c', sHi: '#fff4c4', mCol: '#ff9a1c', mHi: '#fff0a8', mRock: '#43290f', f0: '#a23c0a', f1: '#ff9416', f2: '#ffd850', f3: '#fffbe2' },
  { gDark: '#26061f', gCol: '#e0269a', gHi: '#ffe8f6', dCol: '#ff4ab0', dHi: '#ffe9f6', sLo: '#3a0f38', sMid: '#b0308a', sHi: '#ffb0dc', mCol: '#ff2f8a', mHi: '#ffc9e4', mRock: '#1d0f22', f0: '#4a0a4e', f1: '#d01f8a', f2: '#ff6ab8', f3: '#ffeaf6' }];
const st = (...k) => Object.fromEntries(k.map(x => [x, STORM_PAL[0][x]]));
DEFS.storm = {
  dur: 2.5,
  build(rig) {
    const T = 1.3, PATH = `const vec3 FROM = vec3(5.2, 12.5, -5.0); vec3 pathAt(float k){ return FROM * (1.0 - k); }\n`;
    kGround(rig, st('gDark', 'gCol', 'gHi'), { t0: T, rays: 13, waves: 2, waveR: 1.3, waveT: 0.42, fade: [0.55, 1.15], scorch: 0.7, hot: 1.3 });
    part(rig, new THREE.Mesh(geo('meteor', () => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.16 * Math.sin(x * 5 + y * 3) * Math.cos(z * 4 - y * 2); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; }), mat(rig.U, st('mCol', 'mHi', 'mRock'), PATH + ROT + /* glsl */ `
varying vec3 vN, vP; void main(){ float k = uT / ${F(T)}; mat3 M = rY(uT * 2.2) * rX(uT * 3.0); vP = position; vN = M * normal; vec3 p = M * position * 0.23 * uR + pathAt(k) + vec3(0.0, 0.2, 0.0); if (k >= 1.0) p = vec3(0.0, -60.0, 0.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`, NOISE + /* glsl */ `
varying vec3 vN, vP; void main(){ float l = dot(normalize(vN), normalize(vec3(-0.5, -0.4, 0.6))) * 0.5 + 0.5, e = cellEdge(vP.xy * 1.7 + vP.z * 1.3); vec3 c = mix(mRock, mCol, smoothstep(0.35, 0.95, l) * 0.75); c = mix(c, mHi, smoothstep(0.16, 0.03, e)); gl_FragColor = vec4(c, 1.0);${OUT}}`, { solid: true })), 0);
    part(rig, new THREE.Mesh(tongueGeo(), mat(rig.U, st('f0', 'f1', 'f2', 'f3'), PATH + /* glsl */ `
varying vec2 vUv; void main(){ vUv = position.xy; float k = uT / ${F(T)}; vec3 dir = normalize(FROM), c = pathAt(k) + vec3(0.0, 0.2, 0.0) - dir * 0.40 * uR; vec4 w = modelMatrix * vec4(c, 1.0); vec3 vw = normalize(cameraPosition - w.xyz), sd = normalize(cross(dir, vw));
  w.xyz += sd * position.x * 0.50 * uR + dir * position.y * uR * 2.7 * (0.4 + 0.6 * smoothstep(0.0, 0.25, uT)) - vw * 0.35 * uR; gl_Position = k >= 1.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * w; }`, NOISE + /* glsl */ `
varying vec2 vUv; void main(){ float y = vUv.y, n = fbm(vec2(vUv.x * 2.6, y * 3.0 - uT * 6.0) + uSeed), n2 = vnoise(vec2(vUv.x * 9.0, y * 2.2 - uT * 8.0)); float x = abs(vUv.x + (n - 0.5) * 0.55 * y), hw = sqrt(clamp(y / 0.14, 0.0, 1.0)) * mix(1.0, 0.16, smoothstep(0.08, 1.0, y)) * (0.80 + 0.4 * n), e = x / max(hw, 0.001);
  float a = smoothstep(1.0, 0.60, e) * (1.0 - smoothstep(0.35, 1.0, y + (n2 - 0.5) * 0.35)); vec3 col = mix(f0, f1, smoothstep(0.95, 0.60, e)); col = mix(col, f2, smoothstep(0.65, 0.30, e + y * 0.35)); col = mix(col, f3, smoothstep(0.42, 0.10, e + y * 0.75)); col = mix(col, f0, smoothstep(0.35, 1.0, y) * 0.55); if (a < 0.01) discard; gl_FragColor = vec4(col, a * 0.96);${OUT}}`)), 4);
    kChunks(rig, 'stormShard', st('sLo', 'sMid', 'sHi'), { n: 70, seed: 152, t0: T, size: [0.14, 0.46], r0: 0.2, spd: 0.95, up: 7, life: 0.85 });
    kDots(rig, 'stormDots', st('dCol', 'dHi'), { n: 56, seed: 153, t0: T, size: 0.30, spd: 1.2, up: 6.5, life: 0.95 });
  },
  setup(rig, { tier }) { PAL(rig, STORM_PAL[tier === 9 ? 2 : tier >= 2 ? 1 : 0]); },
};

// ================= 勇氣戰吼（獅頭紋章沿用原本的圖） =================
DEFS.roar = {
  dur: 2,
  build(rig) {
    kGround(rig, au('gDark', 'gCol', 'gHi'), { scorch: 0, crack: 0, rune: 1, waves: 3, waveR: 1.25, waveT: 0.6, hot: 1, fade: [1.2, 1.8], spin: 0.8, fill: 1.9 });
    part(rig, new THREE.Mesh(geo('roarRays', () => instanced(tongueGeo(), 14, 161, { aA: (i, R) => [i / 14 * TAU + R() * 0.2, 0.7 + R() * 0.6, R(), 0] }, r => Math.sin(r.aA[0]))), mat(rig.U, au('pCol', 'pHi'), /* glsl */ `
attribute vec4 aA; varying vec2 vUv; varying float vA; void main(){ vUv = position.xy; float t = uT - aA.z * 0.10, g = 1.0 - pow(1.0 - clamp(t / 0.22, 0.0, 1.0), 3.0); vA = g * (1.0 - smoothstep(0.40, 0.95, t)); float r = uR * (0.42 + 0.22 * smoothstep(0.1, 0.9, t)); vec4 w = modelMatrix * vec4(cos(aA.x) * r, 0.05, sin(aA.x) * r, 1.0); vec2 c = normalize(cameraPosition.xz - w.xz);
  w.xyz += vec3(c.y, 0.0, -c.x) * position.x * 0.46 * (1.0 - position.y * 0.85) + normalize(vec3(cos(aA.x) * 0.45, 1.0, sin(aA.x) * 0.45)) * position.y * 2.9 * aA.y * g; gl_Position = projectionMatrix * viewMatrix * w; }`, /* glsl */ `
varying vec2 vUv; varying float vA; void main(){ float x = abs(vUv.x), a = smoothstep(1.0, 0.5, x) * (1.0 - vUv.y) * vA; if (a < 0.01) discard; gl_FragColor = vec4(mix(pCol, pHi, smoothstep(0.7, 0.1, x)), a);${OUT}}`)), 2);
    const tex = new THREE.TextureLoader().load('assets/fx/roar.webp?v=20270101g'); tex.colorSpace = THREE.SRGBColorSpace;
    const m = mat(rig.U, au('pCol', 'pHi'), /* glsl */ `
varying vec2 vUv; varying float vA; void main(){ vUv = position.xy; float t = uT - 0.22, g = clamp(t / 0.24, 0.0, 1.0) - 1.0, s = 1.0 + 2.6 * g * g * g + 1.6 * g * g; vA = step(0.0, t) * smoothstep(0.0, 0.10, t) * (1.0 - smoothstep(0.95, 1.45, t)); vec4 w = modelMatrix * vec4(0.0, 1.95 + 0.30 * smoothstep(0.0, 1.4, t), 0.0, 1.0); vec2 c = normalize(cameraPosition.xz - w.xz); vec3 up = normalize(vec3(-c.x * 0.6, 1.0, -c.y * 0.6));
  w.xyz += vec3(c.y, 0.0, -c.x) * position.x * 1.15 * s + up * position.y * 3.04 * s; gl_Position = t <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * w; }`, /* glsl */ `
uniform sampler2D uMap; varying vec2 vUv; varying float vA; void main(){ vec2 q = vec2(0.39167 + (vUv.x * 0.5 + 0.5) * 0.05167, 0.64 + vUv.y * 0.1025); vec4 c = texture2D(uMap, q); q.x += step(0.95, uT) * step(uT, 1.35) / 6.0; c = texture2D(uMap, q); float y = vUv.y, hw = y < 0.285 ? mix(0.0, 0.47, (y - 0.11) / 0.175) : y < 0.46 ? mix(0.47, 0.75, (y - 0.285) / 0.175) : y < 0.705 ? mix(0.75, 0.89, (y - 0.46) / 0.245) : y < 0.84 ? mix(0.89, 0.54, (y - 0.705) / 0.135) : mix(0.54, 0.06, (y - 0.84) / 0.10); float ed = smoothstep(0.0, 0.05, hw - abs(vUv.x - 0.02)); float sh = smoothstep(0.16, 0.0, abs(vUv.y + vUv.x * 0.3 - (uT * 2.0 - 0.9))); float a = vA * ed; if (a < 0.02) discard; gl_FragColor = vec4(mix(c.rgb, vec3(1.0, 0.97, 0.82), sh * 0.55), a);${OUT}}`);
    m.uniforms.uMap = { value: tex }; part(rig, new THREE.Mesh(tongueGeo(), m), 4);
    kDots(rig, 'roarDots', au('dCol', 'dHi'), { n: 60, seed: 162, mode: 'rise', loop: 1, size: 0.22, r0: 0.15, spd: 0.85, h: 3.4, life: 0.9, end: 1.95, swirl: 0.8 });
  },
};

// ================= 盾擊衝鋒（跟著主角、朝 +z 前進） =================
DEFS.bash = {
  dur: 0.6,
  build(rig) {
    const cols = { bCol: '#119fe6', bHi: '#f0fdff' }, ON = 'float on(){ return smoothstep(0.0, 0.05, uT) * (1.0 - smoothstep(uDur - 0.16, uDur, uT)); }\n';
    part(rig, new THREE.Mesh(geo('dome', () => { const g = new THREE.SphereGeometry(1, 28, 14, 0, TAU, 0, Math.PI * 0.46); g.rotateX(Math.PI / 2); g.boundingSphere = BOUND; return g; }), mat(rig.U, cols, ON + /* glsl */ `
varying vec3 vN, vV, vP; void main(){ float pop = 0.7 + 0.3 * smoothstep(0.0, 0.08, uT) + 0.35 * smoothstep(uDur - 0.18, uDur, uT); vP = position; vec3 p = position * vec3(1.35, 1.25, 0.85) * pop * uR + vec3(0.0, 1.0, 0.45); vec4 w = modelMatrix * vec4(p, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`, ON + NOISE + /* glsl */ `
varying vec3 vN, vV, vP; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), vV)), 1.6), e = cellEdge(vP.xy * 3.2), rim = smoothstep(0.30, 0.10, vP.z), a = (0.42 + 0.62 * f + 0.45 * smoothstep(0.12, 0.03, e) + rim * 0.75) * on(); a *= 0.85 + 0.15 * sin(vP.z * 18.0 + uT * 40.0); if (a < 0.01) discard; gl_FragColor = vec4(mix(bCol, bHi, clamp(f * 0.7 + rim * 0.7, 0.0, 1.0)), min(a, 0.92));${OUT}}`)), 3);
    part(rig, new THREE.Mesh(geo('streaks', () => instanced(tongueGeo(), 26, 172, { aA: (i, R) => [R() * TAU, 0.35 + R() * 0.75, R(), 0.6 + R() * 0.8] })), mat(rig.U, cols, ON + /* glsl */ `
attribute vec4 aA; varying vec2 vUv; varying float vA; void main(){ vUv = position.xy; float k = fract(aA.z + uT * 3.2), L = 3.4 * aA.w * smoothstep(0.0, 0.18, uT); vec3 c = vec3(cos(aA.x) * aA.y * uR, 1.0 + sin(aA.x) * aA.y * 0.85 * uR, 0.5 - k * 1.6); c.y = max(c.y, 0.12); vec4 w = modelMatrix * vec4(c, 1.0); vec3 dir = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, -1.0)), sd = normalize(cross(dir, cameraPosition - w.xyz));
  w.xyz += sd * position.x * 0.17 * aA.w * (1.0 - position.y) + dir * position.y * L; vA = on() * smoothstep(0.0, 0.2, k) * (1.0 - k); gl_Position = projectionMatrix * viewMatrix * w; }`, /* glsl */ `
varying vec2 vUv; varying float vA; void main(){ float a = smoothstep(1.0, 0.3, abs(vUv.x)) * (1.0 - vUv.y) * vA * 2.4; if (a < 0.01) discard; gl_FragColor = vec4(mix(bCol, bHi, smoothstep(0.5, 0.0, abs(vUv.x)) * (1.0 - vUv.y)), min(a, 1.0));${OUT}}`)), 2);
    kPuffs(rig, 'bashDust', { kLo: '#b9a88e', kHi: '#f2e8d4' }, { n: 14, seed: 173, r0: 0.3, r1: 1.0, size: 0.8, life: 0.4, op: 0.55, rise: 0.3 });
  },
};

// ================= 治癒之光（覺醒多一對光之翼與羽毛） =================
DEFS.heal = {
  dur: 2,
  build(rig) {
    kGround(rig, { gDark: '#5f8f52', gCol: '#7fd66a', gHi: '#fbfff0' }, { scorch: 0, crack: 0, rune: 1, waves: 2, waveR: 1.15, waveT: 0.6, hot: 0.8, fade: [1.4, 1.95], spin: 0.6 });
    kPillar(rig, { pCol: '#9be889', pHi: '#fffff2' }, { t0: 0.05, t1: 1.75, tin: 0.15, tout: 0.45, w: 0.44, h: 6.5, op: 0.62, back: 1.0 }, 2);
    kHelix(rig, 'healHelix', { wCol: '#8ee07a', wHi: '#fffff4' }, { n: 2, t0: 0.05, t1: 1.8, r: 0.40, h: 3.4, turns: 1.5, spin: 4.5, w: 0.20, flare: 0.12 });
    kDots(rig, 'healHearts', { dCol: '#ff7fa8', dHi: '#ffe3ec' }, { n: 26, seed: 181, mode: 'rise', loop: 1, size: 0.66, r0: 0.15, spd: 0.62, h: 3.2, life: 1.1, end: 1.95, shape: 'heart', swirl: 0.6 }, 4);
    kDots(rig, 'healDots', { dCol: '#a6ec8f', dHi: '#fffff0' }, { n: 44, seed: 182, mode: 'rise', loop: 1, size: 0.18, r0: 0.1, spd: 0.85, h: 3.8, life: 0.9, end: 1.95, swirl: 1.2 });
    rig.wing = part(rig, new THREE.Mesh(geo('healWing', () => instanced(tongueGeo(), 32, 183, { aA: (i) => [i % 2 ? 1 : -1, (i >> 1) % 8 / 7, i >> 1 < 8 ? 0 : 1, 0], aB: (i, R) => [R(), R(), 0, 0] }, r => -r.aA[2] * 10 - r.aA[1])), mat(rig.U, { hA: '#f7c64a', hB: '#fffef2' }, /* glsl */ `
attribute vec4 aA, aB; varying vec2 vUv; varying float vA; void main(){ vUv = position.xy; float t = uT - 0.42 - aA.y * 0.10, g = 1.0 - pow(1.0 - clamp(t / 0.38, 0.0, 1.0), 3.0), fl = 0.10 * sin(uT * 5.0 - aA.y * 1.2) * g; vA = step(0.0, t) * smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(1.55, 1.95, uT));
  float an = mix(0.25, mix(0.55, 2.15, aA.y), g) + fl, L = (aA.z < 0.5 ? mix(2.9, 1.35, aA.y) : mix(1.9, 0.9, aA.y)) * (0.4 + 0.6 * g); vec4 w = modelMatrix * vec4(0.0, 1.45, -0.45, 1.0); vec2 c = normalize(cameraPosition.xz - w.xz); vec3 sd = vec3(c.y, 0.0, -c.x), up = normalize(vec3(-c.x * 0.35, 1.0, -c.y * 0.35));
  vec2 dir = vec2(sin(an) * aA.x, cos(an)), nr = vec2(dir.y, -dir.x), root = vec2(aA.x * (0.28 + 0.75 * (1.0 - aA.y) * g), 0.15 + 0.55 * (1.0 - aA.y) * g), q = root + dir * position.y * L + nr * position.x * 0.24 * (aA.z < 0.5 ? 1.0 : 0.85); w.xyz += sd * q.x + up * q.y; gl_Position = vA <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * w; }`, /* glsl */ `
varying vec2 vUv; varying float vA; void main(){ float w = 0.95 * sin(3.14159 * pow(vUv.y, 0.75)) + 0.08, x = abs(vUv.x) / w; if (x > 1.0) discard; float q = smoothstep(0.10, 0.03, abs(vUv.x)); vec3 col = mix(hB, hA, smoothstep(0.55, 1.0, x) * 0.8 + (1.0 - vUv.y) * 0.35); col = mix(col, hA, q * 0.4); gl_FragColor = vec4(col, vA * smoothstep(1.0, 0.86, x) * 0.96);${OUT}}`)), 1);
    rig.feather = kDots(rig, 'healFeather', { dCol: '#f6d070', dHi: '#fffef4' }, { n: 26, seed: 184, t0: 0.9, size: 0.5, r0: 0.3, spd: 0.9, up: 3.4, g: 2.2, life: 1.0, shape: 'feather' }, 4);
  },
  setup(rig, { tier }) { const a = tier >= 2; rig.wing.visible = rig.feather.visible = a; PAL(rig, a ? { gDark: '#7a5814', gCol: '#f2b830', gHi: '#fffbe6', pCol: '#ffd050', pHi: '#fffdf0', wCol: '#ffc83c', wHi: '#fffdf0' } : { gDark: '#4f8a46', gCol: '#69cc58', gHi: '#fbfff0', pCol: '#8ce37a', pHi: '#fffff2', wCol: '#7fdc6c', wHi: '#fffff4' });
    const f = rig.feather.material.uniforms; f.dCol.value.set('#f6d070'); f.dHi.value.set('#fffef4'); },
};

// ================= 閃現（原地收縮成一點再炸開光羽） =================
DEFS.blink = {
  dur: 0.7,
  build(rig) {
    part(rig, new THREE.Mesh(planeGeo(), mat(rig.U, { v0: '#1b0b45', v1: '#8347ff', v3: '#f4e6ff' }, /* glsl */ `
varying vec2 vP; void main(){ vP = position.xz * 1.1; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP.x * uR, 0.09, vP.y * uR, 1.0); }`, SWIRL + /* glsl */ `
varying vec2 vP; void main(){ float k = uT / uDur, sz = mix(1.0, 0.10, smoothstep(0.0, 0.34, k)); vec4 w = swirl(vP / max(sz, 0.05), uT * 5.0, 0.0); float a1 = smoothstep(1.05, 0.7, w.w + (w.y - 0.5) * 0.4) * (1.0 - smoothstep(0.30, 0.40, k)); vec3 col = mix(v0, v1, smoothstep(0.4, 0.9, w.x * 0.7 + w.y * 0.5)); col = mix(col, v3, exp(-w.w * w.w * 9.0));
  float e = clamp((k - 0.30) / 0.45, 0.0, 1.0), rr = (1.0 - pow(1.0 - e, 2.4)), r = length(vP), rg = smoothstep(0.13, 0.0, abs(r - rr)) * (1.0 - e) * step(0.001, e), fl = smoothstep(0.55, 0.0, r) * smoothstep(0.26, 0.32, k) * (1.0 - smoothstep(0.34, 0.62, k)); float m = clamp(rg * 1.6 + fl, 0.0, 1.0); col = mix(col, mix(v1, v3, max(fl, smoothstep(0.05, 0.0, abs(r - rr)))), m); float a = max(a1 * 0.95, m); if (a < 0.01) discard; gl_FragColor = vec4(col, a);${OUT}}`)), 1);
    kPillar(rig, { pCol: '#8d55ff', pHi: '#fbf4ff' }, { t0: 0.10, t1: 0.46, tin: 0.10, tout: 0.18, w: 0.20, h: 4.2 });
    kDots(rig, 'blinkFeather', { dCol: '#9a6bff', dHi: '#f6edff' }, { n: 26, seed: 191, t0: 0.20, size: 0.46, spd: 1.15, up: 3.4, g: 4, life: 0.42, shape: 'feather' });
    kDots(rig, 'blinkDots', { dCol: '#8a5cff', dHi: '#fbf4ff' }, { n: 34, seed: 192, t0: 0.18, size: 0.20, spd: 1.2, up: 4, life: 0.42 });
  },
};

// ████████████████ Boss 招式 ████████████████
// 每招一套動作，依 Boss 屬性（th）換配色與碎片造型。傷害判定與預警圈都在 game.js，這裡只管畫面。
// sLo/sMid/sHi＝尖刺碎片、kLo/kHi＝煙塵、gDark/gCol/gHi＝地面、dCol/dHi＝光點、f0～f3＝火焰般的能量由外到內；spike＝重踏時會不會竄出尖刺
const BT = (gDark, gCol, gHi, s, k, spike, shape) => ({ gDark, gCol, gHi, sLo: s[0], sMid: s[1], sHi: s[2], kLo: k[0], kHi: k[1], dCol: gCol, dHi: gHi, f0: gDark, f1: gCol, f2: s[2], f3: gHi, spike, shape });
export const BOSS_TH = {
  soul:  BT('#2b2150', '#8b6cf0', '#f1eaff', ['#4a4258', '#a79bb8', '#f0eadf'], ['#4a4468', '#9d94c4'], 1, 0),
  slime: BT('#0f5f86', '#29b6e8', '#eafaff', ['#1377a8', '#4cc9f2', '#e2f8ff'], ['#7cc8e6', '#dff5ff'], 0, 7),
  leaf:  BT('#1f4a1e', '#58b83a', '#f4ffd8', ['#2c5a22', '#6fae3c', '#d3ec8e'], ['#8a7a58', '#d8cba4'], 1, 2),
  candy: BT('#6a1024', '#ef4a58', '#fff0ea', ['#9a1c34', '#f0606a', '#ffc4b4'], ['#b06a7a', '#f2c4cc'], 1, 1),
  honey: BT('#6a3c06', '#f2a516', '#fff6cf', ['#8a4d08', '#f0a51e', '#ffe9a0'], ['#b08a4a', '#f0d9a2'], 1, 3),
  sand:  BT('#5f4216', '#dba63a', '#fff3cc', ['#7a5a2c', '#c79a55', '#f2dca8'], ['#b59463', '#ecd9ae'], 1, 8),
  ice:   BT('#13507f', '#38aee8', '#f2fcff', ['#0b62bb', '#46bff2', '#e2f9ff'], ['#8fc4dc', '#eaf8ff'], 1, 1),
  dark:  BT('#1c0c3a', '#8a3df0', '#f6e2ff', ['#2a1452', '#7a3fd0', '#e3b8ff'], ['#3b2a5c', '#8a72b4'], 1, 0),
  shadow:BT('#2a0a2c', '#d0307e', '#ffe4f2', ['#1d1030', '#6a2358', '#ff8ac0'], ['#33203e', '#80607e'], 1, 0),
  sun:   BT('#6b2406', '#ff8a1e', '#fff6cc', ['#9a3a0a', '#ff9a2e', '#fff0b0'], ['#8a5a3e', '#dcb48c'], 1, 6),
  moon:  BT('#141f56', '#5a7cf2', '#eef3ff', ['#1f2f7a', '#6f8ff5', '#e6eeff'], ['#5a68a0', '#b4c0ea'], 1, 4),
  fire:  BT('#7a1604', '#ff6a10', '#fff4bc', ['#5a2a1a', '#a8502a', '#ffc070'], ['#6a534b', '#b09a8c'], 1, 6),
  blue:  BT('#0f35b0', '#1f86ff', '#effdff', ['#173a86', '#3f8ff0', '#cfeeff'], ['#6d78a6', '#c3cbe8'], 1, 6),
  hell:  BT('#2c0a52', '#b02cf0', '#ffe6fb', ['#2a1040', '#7a2ab0', '#ff9ae8'], ['#46305c', '#94789e'], 1, 6),
};
Object.assign(BOSS_TH.fire, { f2: '#ffc42e' }); Object.assign(BOSS_TH.blue, { f2: '#6fd8ff' }); Object.assign(BOSS_TH.hell, { f2: '#ff6ae0' });
// th 也可以直接給顏色（'#rrggbb'）：主角普攻跟著武器光芒的顏色走
const colTh = (h) => { const c = C(h), w = C('#ffffff'), hsl = {}; c.getHSL(hsl); if (hsl.s < 0.12 || hsl.l > 0.985) { hsl.h = 0.58; hsl.s = 0; } const v = hsl.s ? C('#fff').setHSL(hsl.h, Math.max(hsl.s, 0.75), Math.min(hsl.l, 0.55)) : C('#a9bfe0'), hx = (q) => '#' + q.getHexString(), d = v.clone().multiplyScalar(0.28), l = v.clone().lerp(w, 0.5), hi = v.clone().lerp(w, 0.92); return BT(hx(d), hx(v), hx(hi), [hx(v.clone().multiplyScalar(0.5)), hx(v), hx(l)], ['#a89c8c', '#e8e0d2'], 0, 9); };
const thOf = (th) => BOSS_TH[th] || (th && th[0] === '#' ? (BOSS_TH[th] = colTh(th)) : BOSS_TH.dark);
const TH = (rig, th) => { const t = thOf(th); PAL(rig, t); return t; };
const T0 = BOSS_TH.dark, tk = (...k) => Object.fromEntries(k.map(x => [x, T0[x]]));
const G3 = tk('gDark', 'gCol', 'gHi'), S3 = tk('sLo', 'sMid', 'sHi'), K2 = tk('kLo', 'kHi'), D2 = tk('dCol', 'dHi'), F4 = tk('f0', 'f1', 'f2', 'f3');
const LIT = `float l = dot(normalize(vN), normalize(vec3(-0.45, 0.75, 0.5))) * 0.5 + 0.5;`;

// 尖刺從地面竄出（冰晶／荊棘／岩柱共用，靠配色區分）
function kSpikes(rig, key, { n = 26, seed = 1, r0 = 0.45, r1 = 0.95, h = [0.9, 2.0], t0 = 0, spread = 0.12, hold = 0.55, tilt = 0.45, fat = 2.0 } = {}) {
  return part(rig, new THREE.Mesh(geo(key, () => instanced(crystalGeo(), n, seed, { aA: (i, R) => [i * 2.39996 + R() * 0.3, r0 + (r1 - r0) * Math.sqrt((i + 0.5) / n), h[0] + R() * (h[1] - h[0]), tilt * (0.6 + R() * 0.8)], aB: (i, R) => [R(), fat * (0.75 + R() * 0.6), R() * TAU, R()] })), mat(rig.U, S3, ROT + /* glsl */ `
attribute vec4 aA, aB; varying vec3 vN; varying float vH, vS;
void main(){ float t = uT - ${F(t0)} - aA.y * ${F(spread)} - aB.x * 0.04, x = clamp(t / 0.13, 0.0, 1.0) - 1.0, g = (1.0 + 2.9 * x * x * x + 1.9 * x * x) * (1.0 - smoothstep(0.0, 0.22, t - ${F(hold)} - aB.w * 0.12)), sc = 0.55 + 0.45 * uR / 3.2;
  if (t <= 0.0) g = 0.0; mat3 M = rY(-aA.x) * rZ(-aA.w) * rY(aB.z); vec3 p = M * (position * vec3(aB.y * sc, aA.z * sc, aB.y * sc) * vec3(min(1.0, g * 1.5), g, min(1.0, g * 1.5))) + vec3(cos(aA.x) * aA.y * uR, -0.05, sin(aA.x) * aA.y * uR);
  if (g < 0.01) p = vec3(0.0, -60.0, 0.0); vN = mat3(modelMatrix) * M * normal; vH = position.y; vS = aB.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`, /* glsl */ `
varying vec3 vN; varying float vH, vS; void main(){ ${LIT} vec3 c = mix(sLo, sMid, smoothstep(0.12, 0.62, l + vH * 0.3)); c = mix(c, sHi, smoothstep(0.72, 1.06, l * 0.7 + vH * 0.45)); gl_FragColor = vec4(c, 1.0);${OUT}}`, { solid: true })), 0);
}

// ---------- 橫掃／甩尾：揮過去的能量刃＋三道爪痕；uTo.x＝扇形角度、uTo.y＝1 爪痕／0 單刃、uTo.z＝揮動秒數 ----------
const arcGeo = () => geo('slashArc', () => { const P = [], I = [], S = 72; for (let i = 0; i <= S; i++) for (let j = 0; j < 2; j++) P.push(i / S, j, 0); for (let i = 0; i < S; i++) { const a = i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.boundingSphere = BOUND; return g; });
function kSlash(rig, ground, order) {
  return part(rig, new THREE.Mesh(arcGeo(), mat(rig.U, F4, /* glsl */ `
varying vec2 vUv; void main(){ vUv = position.xy; float a = (position.x - 0.5) * uTo.x, r = uR * mix(0.30, 1.03, position.y); vec3 p = vec3(sin(a) * r, ${ground ? '0.09' : '0.55 + 0.75 * position.y + 0.35 * sin(position.x * 3.14159)'}, cos(a) * r); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`, NOISE + /* glsl */ `
varying vec2 vUv; void main(){ float hd = clamp(uT / uTo.z, 0.0, 1.0) * 1.05, u = 1.0 - vUv.x, back = hd - u, v = vUv.y; if (back < 0.0) discard;   // 刃頭掃過的地方才有
  float n = fbm(vec2(u * uTo.x * 3.0, v * 5.0 + uSeed)), n2 = fbm(vec2(u * uTo.x * 2.0 - uT * 3.0, v * 14.0 + uSeed)), out1 = 1.0 - smoothstep(uTo.z ${ground ? '+ 0.25, uDur' : '+ 0.04, uTo.z + 0.30'}, uT), a, core;
  ${ground ? `float w = 0.045, d = uTo.y > 0.5 ? min(min(abs(v - 0.50), abs(v - 0.70)), abs(v - 0.90)) : abs(v - 0.84); d += (n - 0.5) * 0.05; core = smoothstep(w * 0.7, 0.0, d); a = smoothstep(w, w * 0.4, d) * 0.75 * out1 * smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.8, vUv.x) * step(0.30, n); vec3 c = mix(f0, f2, core * (1.0 - smoothstep(0.1, 0.45, uT - uTo.z)));`
  : `float len = 0.95, tr = 1.0 - smoothstep(0.0, len, back);
  float cl = max(max(smoothstep(0.13, 0.05, abs(v - 0.86)), smoothstep(0.115, 0.045, abs(v - 0.60))), smoothstep(0.10, 0.035, abs(v - 0.35))), bl = smoothstep(1.0, 0.95, v) * smoothstep(0.30 + 0.45 * back, 0.98, v);
  core = uTo.y > 0.5 ? cl : bl; float veil = smoothstep(1.0, 0.93, v) * smoothstep(0.05, 0.75, v) * (0.45 + 0.9 * n2); a = max(core * (0.45 + 0.75 * tr), veil * 0.9 * tr) * smoothstep(0.0, 0.04, vUv.x) * smoothstep(0.0, 0.025, u) * out1; a *= smoothstep(0.08, 0.35, tr + n * 0.5);
  vec3 c = mix(f0, f1, smoothstep(0.15, 0.55, a + n2 * 0.2)); c = mix(c, f2, smoothstep(0.45, 0.85, core * tr)); c = mix(c, f3, smoothstep(0.75, 1.0, core * tr) + smoothstep(0.05, 0.0, back) * 0.9);`}
  if (a < 0.015) discard; gl_FragColor = vec4(c, min(a, 0.97));${OUT}}`)), order);
}
const BLADE = { soul: 1, shadow: 1, dark: 1 };
DEFS.bSwing = {
  late: 1, dur: 0.7,
  build(rig) {
    kSlash(rig, true, 1); kSlash(rig, false, 4);
    rig.hit = [kChunks(rig, 'bSwChunk', S3, { n: 26, seed: 201, t0: 0.05, size: [0.12, 0.34], spd: 0.55, up: 5.5, life: 0.6 }), kPuffs(rig, 'bSwPuff', K2, { n: 12, seed: 202, t0: 0.04, r0: 0.1, r1: 0.5, size: 1.2, life: 0.55, op: 0.6 }), kDots(rig, 'bSwDots', D2, { n: 26, seed: 203, t0: 0.03, size: 0.24, spd: 0.7, up: 5, life: 0.6 })];
  },
  setup(rig, { R, th, arc }) { TH(rig, th); rig.U.uTo.value.set(arc, BLADE[th] ? 0 : 1, 0.17); for (const h of rig.hit) h.position.set(0, 0, R * 0.62); },
};
DEFS.bTail = {
  late: 1, dur: 1.0,
  build(rig) { kSlash(rig, true, 1); kSlash(rig, false, 4); kPuffs(rig, 'bTailPuff', K2, { n: 36, seed: 205, t0: 0.12, r0: 0.55, r1: 1.0, size: 1.8, life: 0.7, op: 0.55 }); kChunks(rig, 'bTailChunk', S3, { n: 60, seed: 206, t0: 0.14, size: [0.16, 0.5], r0: 0.75, spd: 0.4, up: 6.5, life: 0.75, base: 'rock', bounce: 1 }); kDots(rig, 'bTailDots', D2, { n: 50, seed: 207, t0: 0.1, size: 0.3, r0: 0.8, spd: 0.35, up: 5, life: 0.7 }); },
  setup(rig, { th }) { TH(rig, th); rig.U.uTo.value.set(TAU, 0, 0.36); },
};

// ---------- 重踏：地面炸裂、尖刺竄出、碎石煙塵 ----------
DEFS.bSlam = {
  late: 1, dur: 1.35,
  build(rig) {
    kGround(rig, G3, { rays: 15, waves: 2, waveR: 1.22, waveT: 0.42, fade: [0.7, 1.3], scorch: 0.75, hot: 1.1 });
    rig.spk = kSpikes(rig, 'bSlSpk', { n: 26, seed: 211 });
    kChunks(rig, 'bSlRock', S3, { n: 44, seed: 212, size: [0.16, 0.5], r0: 0.4, spd: 0.75, up: 7.5, life: 0.95, base: 'rock', bounce: 1 });
    kPuffs(rig, 'bSlPuff', K2, { n: 30, seed: 213, r0: 0.45, r1: 1.2, size: 1.8, life: 0.85, op: 0.6 });
    kDots(rig, 'bSlDots', D2, { n: 44, seed: 214, size: 0.28, spd: 1.0, up: 7, life: 0.8 });
    rig.goo = kDots(rig, 'bSlGoo', S3G(), { n: 40, seed: 215, size: 0.75, r0: 0.4, spd: 0.75, up: 9, g: 11, life: 0.85 }, 2);
  },
  setup(rig, { th }) { const t = TH(rig, th); rig.spk.visible = !!t.spike; rig.goo.visible = !t.spike; const u = rig.goo.material.uniforms; u.dCol.value.set(t.sMid); u.dHi.value.set(t.sHi); },
};
function S3G() { return { dCol: T0.sMid, dHi: T0.sHi }; }

// ---------- 震波：一圈往外推的能量牆；半徑＝uR + uX × 進度，和傷害判定同一條公式 ----------
DEFS.bWave = {
  late: 1, dur: 1.5,
  build(rig) {
    const RAD = 'float rad(){ return uR + uX * uT / uDur; } float fade(){ return smoothstep(0.0, 0.08, uT) * (1.0 - smoothstep(uDur - 0.22, uDur, uT)); }\n';
    part(rig, new THREE.Mesh(geo('waveBand', () => { const g = arcGeo().clone(); g.boundingSphere = BOUND; return g; }), mat(rig.U, F4, RAD + /* glsl */ `
varying vec2 vUv; void main(){ vUv = position.xy; float a = position.x * 6.2831853, r = rad() + (position.y - 0.72) * 3.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(cos(a) * r, 0.09, sin(a) * r, 1.0); }`, RAD + NOISE + /* glsl */ `
varying vec2 vUv; void main(){ float a = vUv.x * 6.2831853, r = rad(), n = fbm(vec2(cos(a), sin(a)) * r * 0.55 + uSeed), d = (vUv.y - 0.72) * 3.0, body = smoothstep(-2.0 + n * 1.2, -0.1, d) * smoothstep(0.75, 0.45, d), ln = smoothstep(0.55, 0.25, abs(d)); vec3 c = mix(f0, f1, smoothstep(0.2, 0.7, body)); c = mix(c, f3, ln * 0.9);
  float al = max(body * 0.65, ln) * fade(); if (al < 0.01) discard; gl_FragColor = vec4(c, al);${OUT}}`)), 1);
    part(rig, new THREE.Mesh(geo('waveTongue', () => instanced(tongueGeo(), 84, 221, { aA: (i, R) => [i / 84 * TAU + (R() - 0.5) * 0.05, 0.75 + R() * 0.6, R(), (R() - 0.5) * 0.5] }, r => Math.sin(r.aA[0]))), mat(rig.U, F4, RAD + /* glsl */ `
attribute vec4 aA; varying vec2 vUv; varying float vS; void main(){ vUv = position.xy; vS = aA.z; float r = rad() + aA.w; vec4 w = modelMatrix * vec4(cos(aA.x) * r, 0.0, sin(aA.x) * r, 1.0); vec2 c = normalize(cameraPosition.xz - w.xz); w.xyz += vec3(c.y, 0.0, -c.x) * position.x * (0.55 + 0.045 * r) * aA.y + vec3(-c.x * 0.35, 1.0, -c.y * 0.35) * position.y * 1.75 * aA.y * fade(); gl_Position = projectionMatrix * viewMatrix * w; }`, RAD + FLAME + /* glsl */ `
varying vec2 vUv; varying float vS; void main(){ vec4 c = flameCol(vUv.x, vUv.y, uT, vS, 0.0, f0, f1, f2, f3); c.a *= fade() * smoothstep(0.0, 0.2, vUv.y) * 0.95; if (c.a < 0.02) discard; gl_FragColor = c;${OUT}}`)), 3);
  },
  setup(rig, { th }) { TH(rig, th); },
};

// ---------- 蓄力：能量往身上聚集（彈幕、環形彈、噴火、隕石前） ----------
DEFS.bGather = {
  late: 1, dur: 1,
  build(rig) {
    part(rig, new THREE.Points(geo('gatherPts', () => points(70, 231, { aA: (i, R) => [R() * TAU, R(), R(), 0.6 + R() * 0.8], aB: (i, R) => [R(), R(), R(), i === 0 ? 1 : 0] })), mat(rig.U, D2, EMIT + /* glsl */ `
attribute vec4 aA, aB; varying float vA, vC; void main(){ float per = 0.5, ph = uT / per + aA.y, k = fract(ph), on = step(1.0, ph) * smoothstep(uDur, uDur - 0.08, uT), a = aA.x + k * 2.6, r = uR * (1.05 - k) * (0.6 + 0.6 * aB.x), y = mix(0.2 + 3.0 * aA.z, uX, k); vA = on * smoothstep(0.0, 0.25, k); vC = k; float s = 0.26 * aA.w * (1.2 - 0.5 * k); vec3 p = vec3(cos(a) * r, y, sin(a) * r);
  if (aB.w > 0.5) { float g = uT / uDur; p = vec3(0.0, uX, 0.0); s = uR * 0.85 * g * (0.92 + 0.08 * sin(uT * 40.0)); vA = 0.9 * smoothstep(uDur, uDur - 0.05, uT); vC = 0.5; } emitPt(vA <= 0.0 ? vec3(0.0, -60.0, 0.0) : p, s, 260.0); }`, /* glsl */ `
varying float vA, vC; void main(){ float d = length(gl_PointCoord * 2.0 - 1.0), a = smoothstep(1.0, 0.35, d) * vA; if (a < 0.01) discard; gl_FragColor = vec4(mix(dCol, dHi, smoothstep(0.7, 0.15, d)), a);${OUT}}`)), 4);
    kGround(rig, G3, { scorch: 0, crack: 0, rune: 1, waves: 0, hot: 0, fade: [8, 9], spin: 1.6, fill: 1.2 });
  },
  setup(rig, { th }) { TH(rig, th); },
};
// ---------- 環形彈放出的瞬間 ----------
DEFS.bNova = {
  late: 1, dur: 1.0,
  build(rig) {
    kGround(rig, G3, { rays: 17, waves: 3, waveR: 1.25, waveT: 0.45, fade: [0.45, 0.95], scorch: 0.45, hot: 1.2 });
    rig.spk = kSpikes(rig, 'bNoSpk', { n: 28, seed: 241, r0: 0.35, r1: 0.8, h: [0.7, 1.5], hold: 0.3, tilt: 0.75, spread: 0.2, fat: 1.7 });
    kPuffs(rig, 'bNoPuff', K2, { n: 22, seed: 242, r0: 0.25, r1: 1.05, size: 1.7, life: 0.7, op: 0.65 }); kDots(rig, 'bNoDots', D2, { n: 60, seed: 243, size: 0.28, spd: 1.15, up: 5, life: 0.75 });
  },
  setup(rig, { th }) { rig.spk.visible = !!TH(rig, th).spike; },
};
// ---------- 彈幕發射：身前立起的法陣 ----------
DEFS.bCast = {
  late: 1, dur: 0.55,
  build(rig) {
    part(rig, new THREE.Mesh(planeGeo(), mat(rig.U, G3, /* glsl */ `
varying vec2 vP; void main(){ vP = position.xz; float k = 1.0 - pow(1.0 - clamp(uT / 0.12, 0.0, 1.0), 3.0); vec4 w = modelMatrix * vec4(0.0, 1.5, 0.0, 1.0); vec3 fw = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0)), sd = vec3(fw.z, 0.0, -fw.x), up = normalize(vec3(0.0, 1.0, 0.0) - fw * 0.35); w.xyz += (sd * vP.x + up * vP.y) * uR * (0.4 + 0.6 * k + 0.25 * uT / uDur) + fw * uT * 1.2; gl_Position = projectionMatrix * viewMatrix * w; }`, NOISE + SEG + /* glsl */ `
varying vec2 vP; void main(){ float r = length(vP), a = atan(vP.y, vP.x) + uT * 3.0, l = min(min(abs(r - 0.94), abs(r - 0.74)), abs(r - 0.36)), ln = smoothstep(0.045, 0.02, l), tri = 9.0; vec2 q = vec2(cos(a), sin(a)) * r; for (int i = 0; i < 3; i++) { float b = float(i) * 2.0943951; tri = min(tri, segd(q, vec2(cos(b), sin(b)) * 0.74, vec2(cos(b + 2.0943951), sin(b + 2.0943951)) * 0.74)); } ln = max(ln, smoothstep(0.04, 0.015, tri)); ln = max(ln, step(0.5, fract(a / 6.2831853 * 18.0)) * smoothstep(0.05, 0.03, abs(r - 0.84)));
  float core = smoothstep(0.7, 0.0, r) * (1.0 - smoothstep(0.05, 0.3, uT)), f = 1.0 - smoothstep(0.22, uDur, uT), al = max(max(ln, core), smoothstep(1.0, 0.97, r) * 0.28) * f; if (al < 0.01) discard; gl_FragColor = vec4(mix(gCol, gHi, max(ln * 0.7, core)), al);${OUT}}`)), 4);
    kDots(rig, 'bCastDots', D2, { n: 30, seed: 245, size: 0.24, spd: 1.2, up: 6, life: 0.45 });
  },
  setup(rig, { th }) { TH(rig, th); },
};
// ---------- 召喚 ----------
DEFS.bSummon = {
  late: 1, dur: 1.5,
  build(rig) { kGround(rig, G3, { scorch: 0, crack: 0, rune: 1, waves: 2, waveR: 1.2, waveT: 0.5, hot: 0.8, fade: [1.0, 1.45], spin: 1.4, fill: 1.8 }); kHelix(rig, 'bSumHelix', { wCol: T0.gCol, wHi: T0.gHi }, { n: 3, t1: 1.4, r: 0.55, h: 4.5, turns: 1.2, spin: 5, w: 0.32, flare: 0.1 }); kDots(rig, 'bSumRise', D2, { n: 60, seed: 247, mode: 'rise', loop: 1, size: 0.26, r0: 0.1, spd: 0.85, h: 4, life: 0.8, end: 1.45, swirl: 1.4 }); },
  setup(rig, { th }) { const t = TH(rig, th); PAL(rig, { wCol: t.gCol, wHi: t.gHi }); },
};
// ---------- 狂暴 ----------
DEFS.bRage = {
  late: 1, dur: 1.6,
  build(rig) { const g = { gDark: '#5a0a0a', gCol: '#ff3b1e', gHi: '#fff0c0' }; kGround(rig, g, { rays: 19, waves: 3, waveR: 1.3, waveT: 0.6, fade: [0.8, 1.5], scorch: 0.6, hot: 1.2 }); kHelix(rig, 'bRageHelix', { wCol: '#ff4a22', wHi: '#ffe9a8' }, { n: 4, t1: 1.5, r: 0.45, h: 5.5, turns: 1.1, spin: 8, w: 0.4, flare: 0.25 }); kDots(rig, 'bRageDots', { dCol: '#ff4a1e', dHi: '#ffe6a0' }, { n: 70, seed: 249, mode: 'rise', loop: 1, size: 0.3, r0: 0.15, spd: 0.8, h: 5, life: 0.7, end: 1.55, swirl: 1 }); },
};

// ---------- 衝撞：地面犁出一條溝，煙塵碎塊沿路炸開，頭前有破風面。uTo.x＝已衝距離、uTo.y＝1 衝刺中、uX＝速度、uR＝半寬 ----------
DEFS.bCharge = {
  late: 1, dur: 2.2,
  build(rig) {
    part(rig, new THREE.Mesh(planeGeo(), mat(rig.U, G3, /* glsl */ `
varying vec2 vP; void main(){ float z = (position.z * 0.5 + 0.5) * (uTo.x + 0.4); vP = vec2(position.x, z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * uR * 1.15, 0.08, z, 1.0); }`, NOISE + /* glsl */ `
varying vec2 vP; void main(){ float x = abs(vP.x), n = fbm(vec2(vP.x * 2.5, vP.y * 1.3) + uSeed), age = uT - vP.y / uX, hot = 1.0 - smoothstep(0.05, 0.5, age), e = cellEdge(vec2(vP.x * 2.2, vP.y * 1.1) + uSeed), cr = smoothstep(0.12, 0.03, e), body = smoothstep(0.95, 0.45, x + (n - 0.5) * 0.9), al = body * (0.5 + 0.45 * cr) * smoothstep(0.0, 1.4, vP.y + (n - 0.5) * 1.2) * smoothstep(uTo.x + 0.4, uTo.x - 1.2, vP.y + (n - 0.5) * 1.2) * (1.0 - smoothstep(0.55, 1.15, age)); vec3 c = mix(gDark, gCol, cr * (0.35 + 0.65 * hot)); c = mix(c, gHi, hot * cr * 0.8); if (al < 0.01) discard; gl_FragColor = vec4(c, al);${OUT}}`)), 1);
    part(rig, new THREE.Points(geo('chPuff', () => points(64, 251, { aA: (i, R) => [i / 64 * 15.5, i % 2 ? 1 : -1, R(), 0.7 + R() * 0.7], aB: (i, R) => [R(), R(), R(), i % 3 === 0 ? 1 : 0] })), mat(rig.U, tk('kLo', 'kHi', 'dCol', 'dHi'), EMIT + /* glsl */ `
attribute vec4 aA, aB; varying float vE, vS, vD, vO; void main(){ float t = uT - aA.x / uX, lf = 0.55 + 0.4 * aB.x, k = clamp(t / lf, 0.0, 1.0), ez = 1.0 - pow(1.0 - k, 2.2), on = step(aA.x, uTo.x) * step(0.0, t) * step(k, 0.999); vD = aB.w; vE = smoothstep(0.2, 1.0, k); vS = aB.y; vO = on; float x = aA.y * uR * (0.45 + (vD > 0.5 ? 1.5 : 0.95) * ez * (0.6 + 0.6 * aB.z)), y = vD > 0.5 ? max(0.1, 0.3 + 5.0 * aB.y * t - 8.0 * t * t) : 0.35 + 0.9 * k;
  emitPt(on < 0.5 ? vec3(0.0, -60.0, 0.0) : vec3(x, y, aA.x - 0.4 + aB.z * 0.6), vD > 0.5 ? 0.30 * aA.w * (1.0 - k * k) : 1.5 * aA.w * (0.45 + 0.7 * ez), 240.0); }`, NOISE + PUFF + /* glsl */ `
varying float vE, vS, vD, vO; void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; vec4 c; if (vD > 0.5) { float d = length(p); c = vec4(mix(dCol, dHi, smoothstep(0.7, 0.2, d)), smoothstep(1.0, 0.5, d)); } else { c = puffCol(p, vS, vE, kLo, kHi); c.a *= 0.78; } if (c.a < 0.02) discard; gl_FragColor = c;${OUT}}`)), 2);
    part(rig, new THREE.Mesh(geo('chChunk', () => instanced(shardGeo(), 46, 252, { aA: (i, R) => [i / 46 * 15.5, i % 2 ? 1 : -1, 0.13 + R() * 0.24, 0.6 + R() * 0.8], aB: (i, R) => [R() * TAU, R(), R(), R()] })), mat(rig.U, S3, ROT + /* glsl */ `
attribute vec4 aA, aB; varying vec3 vN; void main(){ float t = uT - aA.x / uX, lf = 0.6 + 0.3 * aB.y, k = clamp(t / lf, 0.0, 1.0), on = step(aA.x, uTo.x) * step(0.0, t), s = aA.z * on * (1.0 - smoothstep(0.7, 1.0, k)); mat3 M = rY(aB.x + t * 6.0) * rX(aB.x * 3.0 + t * 9.0); vec3 p = s < 0.001 ? vec3(0.0, -60.0, 0.0) : M * position * s + vec3(aA.y * uR * (0.6 + 1.3 * k * aA.w), max(0.1, 0.2 + 5.5 * aA.w * t - 9.5 * t * t), aA.x + k * 0.8); vN = M * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`, /* glsl */ `
varying vec3 vN; void main(){ ${LIT} gl_FragColor = vec4(mix(mix(sLo, sMid, smoothstep(0.18, 0.55, l)), sHi, smoothstep(0.62, 0.92, l)), 1.0);${OUT}}`, { solid: true })), 0);
    // 破風面：包住前方的半圓能量罩＋往後拖的風紋
    part(rig, new THREE.Mesh(geo('chBow', () => { const g = new THREE.SphereGeometry(1, 26, 12, 0, TAU, 0, Math.PI * 0.5); g.rotateX(Math.PI / 2); g.boundingSphere = BOUND; return g; }), mat(rig.U, tk('f0', 'f1', 'f2', 'f3'), /* glsl */ `
varying vec3 vP; varying float vF; void main(){ vP = position; vec3 p = position * vec3(1.15, 1.25, 1.3) * uR; p.z *= p.z > 0.0 ? 1.0 : 1.0; p += vec3(0.0, 1.0, uTo.x - 0.1); vec4 w = modelMatrix * vec4(p, 1.0); vF = 1.0 - abs(dot(normalize(mat3(modelMatrix) * normal), normalize(cameraPosition - w.xyz))); gl_Position = projectionMatrix * viewMatrix * w; }`, NOISE + /* glsl */ `
varying vec3 vP; varying float vF; void main(){ float a = atan(vP.y, vP.x), n = fbm(vec2(a * 2.4, vP.z * 2.0 + uT * 9.0)), st = smoothstep(0.42, 0.75, n), al = (0.12 + 0.55 * st + 0.45 * pow(vF, 2.0)) * smoothstep(0.0, 0.35, vP.z) * uTo.y * smoothstep(0.0, 0.06, uT) * 0.85; if (al < 0.01) discard; gl_FragColor = vec4(mix(f1, f3, clamp(st * 0.6 + vF * vF * 0.6, 0.0, 1.0)), min(al, 0.85));${OUT}}`)), 4);
  },
  setup(rig, { th }) { TH(rig, th); rig.U.uTo.value.set(0, 1, 0); },
};

// ---------- 噴火：從嘴巴噴出的火流（每個頭一組）。uX＝長度、uTo.x＝半角、uTo.y＝嘴巴高度 ----------
DEFS.bBreath = {
  late: 1, dur: 1.3,
  build(rig) {
    part(rig, new THREE.Mesh(arcGeo(), mat(rig.U, F4, /* glsl */ `
varying vec2 vUv; void main(){ vUv = position.xy; float a = (position.x - 0.5) * 2.0 * uTo.x * 1.1, r = position.y * uX; vec4 w = modelMatrix * vec4(sin(a) * r, 0.0, cos(a) * r, 1.0); w.y = 0.09; gl_Position = projectionMatrix * viewMatrix * w; }`, NOISE + /* glsl */ `
varying vec2 vUv; void main(){ float x = abs(vUv.x - 0.5) * 2.0, r = vUv.y * uX, a = (vUv.x - 0.5) * 2.0 * uTo.x; vec2 q = vec2(sin(a), cos(a)) * r; float n = fbm(q * 0.8 + vec2(0.0, -uT * 2.5)), on = smoothstep(vUv.y * 0.5, vUv.y * 0.5 + 0.12, uT) * (1.0 - smoothstep(uDur - 0.3, uDur, uT)), al = smoothstep(1.0, 0.6, x + (n - 0.5) * 0.5) * smoothstep(0.22, 0.45, vUv.y) * smoothstep(1.0, 0.86, vUv.y) * on * (0.45 + 0.5 * n); if (al < 0.01) discard; gl_FragColor = vec4(mix(mix(f0, f1, smoothstep(0.3, 0.6, n)), f2, smoothstep(0.6, 0.8, n)), al);${OUT}}`)), 1);
    part(rig, new THREE.Points(geo('breathPts', () => points(90, 261, { aA: (i, R) => [R(), (R() + R() - 1), (R() + R() - 1), 0.7 + R() * 0.6], aB: (i, R) => [R(), R(), R(), i % 5 === 0 ? 1 : 0] })), mat(rig.U, { ...F4, ...K2 }, EMIT + /* glsl */ `
attribute vec4 aA, aB; varying float vK, vS, vD; void main(){ float per = 0.56 + 0.12 * aB.y, ph = uT / per + fract(aA.x + uSeed * 3.7), k = fract(ph), birth = uT - k * per; vK = k; vS = fract(aB.x + uSeed); vD = aB.w; float on = step(0.0, birth) * step(birth, uDur - 0.42), ez = 1.0 - pow(1.0 - k, 1.35), r = uX * ez * (vD > 0.5 ? 0.85 + 0.25 * aB.z : 0.96), a = aA.y * uTo.x * (0.55 + 0.45 * k), y = mix(0.0, -uTo.y + 0.9, smoothstep(0.0, 0.75, ez)) + aA.z * r * 0.10 + (vD > 0.5 ? 0.5 * sin(uT * 9.0 + aB.x * 40.0) : 0.35 * k * k);
  emitPt(on < 0.5 ? vec3(0.0, -90.0, 0.0) : vec3(sin(a) * r, y, cos(a) * r), vD > 0.5 ? 0.26 * aA.w * (1.0 - 0.6 * k) : (0.50 + 1.75 * ez) * aA.w, 260.0); }`, NOISE + /* glsl */ `
varying float vK, vS, vD; void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float d = length(p); if (vD > 0.5) { float a = smoothstep(1.0, 0.4, d) * (1.0 - vK * vK); if (a < 0.02) discard; gl_FragColor = vec4(mix(f2, f3, smoothstep(0.6, 0.1, d)), a);${OUT} return; }
  float n = fbm(p * 1.15 + vS * 11.0 + vec2(0.0, uT * 2.4)), v = 1.0 - d + (n - 0.5) * 0.80 - vK * 0.12; if (v < 0.03) discard; float h = v * 0.85 - vK * 0.30 + 0.20 + (n - 0.5) * 0.35; vec3 c = mix(f0, f1, smoothstep(-0.12, 0.16, h)); c = mix(c, f2, smoothstep(0.36, 0.58, h)); c = mix(c, f3, smoothstep(0.66, 0.92, h)); gl_FragColor = vec4(c, smoothstep(0.03, 0.55, v) * mix(0.85, 0.40, smoothstep(0.2, 0.75, vK)) * (1.0 - smoothstep(0.70, 1.0, vK)));${OUT}}`)), 4);
  },
  setup(rig, { th, arc }) { TH(rig, th); rig.U.uTo.value.set(arc, 3, 0); },
};

// ================= Boss 子彈：一張朝鏡頭的面片，頭部造型依屬性不同，後面拖著光尾。所有子彈共用材質 =================
const shotT = { value: 0 }, SHOT_MAT = {};
export const tickBossShots = (t) => { shotT.value = t % 1000; };
export function bossShotMesh(th, size = 1) {
  const t = thOf(th);
  if (!SHOT_MAT[th]) {
    const m = mat({ uT: shotT, uDur: { value: 1 }, uR: { value: 1 }, uSeed: { value: 0 }, uPix: { value: 1 }, uTier: { value: t.shape }, uX: { value: 1 }, uTo: { value: new THREE.Vector3() } }, { f0: t.f0, f1: t.f1, f2: t.f2, f3: t.f3 }, /* glsl */ `
varying vec2 vP; varying float vS; void main(){ vec4 o = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); float sc = length(modelMatrix[0].xyz); vS = fract(o.x * 0.013 + o.z * 0.017) * 0.0 + sc; vec3 f = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0)), v = normalize(cameraPosition - o.xyz), sd = normalize(cross(f, v) + 1e-4), up = normalize(cross(v, sd)); vP = vec2(position.x, position.y); vec2 L = position.y > 0.0 ? vec2(0.62, 0.72) : vec2(0.62, 2.5);
  vP *= L; o.xyz += (sd * vP.x + up * vP.y) * sc; vP /= 0.45; gl_Position = projectionMatrix * viewMatrix * o; }`, NOISE + /* glsl */ `
varying vec2 vP; varying float vS;
void main(){ vec2 p = vP; float r = length(p), al = 0.0, sh = uTier; vec3 c = f1;
  float y = max(0.0, -p.y) / 5.2, n = fbm(vec2(p.x * 1.5, p.y * 0.9 + uT * 7.0)), w = 0.95 * (1.0 - y) * (0.7 + 0.6 * n), tl = smoothstep(w, w * 0.35, abs(p.x)) * step(p.y, 0.0) * (1.0 - smoothstep(0.45, 1.0, y)); al = tl * 0.85; c = mix(f0, f1, smoothstep(0.1, 0.6, tl)); c = mix(c, f2, smoothstep(0.55, 1.0, tl) * (1.0 - y));   // 光尾
  float halo = smoothstep(1.38, 0.75, r) * 0.6; c = mix(c, mix(f0, f1, 0.6), halo * (1.0 - al)); al = max(al, halo);
  float a = uT * 7.0, d; vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * p; vec3 k;   // 頭部
  if (sh < 0.5) { d = r - 0.82; float s = 0.5 + 0.5 * sin(atan(q.y, q.x) * 3.0 + r * 7.0); k = mix(f0, f1, s); k = mix(k, f3, smoothstep(0.5, 0.0, r)); }
  else if (sh < 1.5) { d = abs(p.x) * 1.55 + abs(p.y) * 0.72 - 0.86; k = p.x < 0.0 ? mix(f2, f3, 0.6) : mix(f1, f2, 0.35); k = mix(k, f3, smoothstep(0.10, 0.02, abs(p.x))); }
  else if (sh < 2.5) { vec2 e = vec2(abs(q.x) + 0.55, q.y); d = length(e) - 1.12; k = mix(f1, f2, smoothstep(-0.3, 0.4, q.x)); k = mix(k, f3, smoothstep(0.09, 0.03, abs(q.x))); }
  else if (sh < 3.5) { float ww = 0.55 * smoothstep(1.15, -0.55, p.y); d = max(abs(p.x) - ww, -p.y - 0.75); k = mix(f1, f0, step(0.5, fract(p.y * 1.7 + 0.2)) * step(p.y, 0.35)); k = mix(k, f3, smoothstep(0.35, 0.75, p.y)); }
  else if (sh < 4.5) { float an = atan(q.x, q.y), m = 1.2566371, b = abs(mod(an + m * 0.5, m) - m * 0.5); d = r * cos(b) + r * sin(b) * 1.55 - 0.62; k = mix(f2, f3, smoothstep(0.7, 0.1, r)); }
  else if (sh < 6.5) { d = r - 0.80 - (n - 0.5) * 0.5; k = mix(f1, f2, smoothstep(0.85, 0.45, r)); k = mix(k, f3, smoothstep(0.55, 0.15, r)); }
  else if (sh < 7.5) { d = r - 0.84; k = mix(f1, f2, smoothstep(-0.7, 0.7, p.y - p.x * 0.5)); k = mix(k, f3, smoothstep(0.30, 0.18, length(p - vec2(-0.28, 0.34)))); }
  else if (sh > 8.5) { d = r - 0.70; k = mix(f1, f3, smoothstep(0.75, 0.25, r)); float hx = smoothstep(0.26, 0.10, min(abs(p.x - sin(p.y * 2.2 + uT * 26.0) * 0.62), abs(p.x + sin(p.y * 2.2 + uT * 26.0) * 0.62))) * step(p.y, -0.3) * (1.0 - smoothstep(0.35, 0.85, y)); c = mix(c, f3, hx); al = max(al, hx * 0.95); }
  else { d = r - 0.78 - 0.12 * sin(atan(q.y, q.x) * 5.0); k = mix(f0, f1, smoothstep(0.25, 0.6, vnoise(q * 3.0))); k = mix(k, f2, smoothstep(0.6, 0.0, length(p - vec2(-0.2, 0.3)))); }
  float hd = smoothstep(0.05, -0.05, d), rim = smoothstep(0.17, 0.07, abs(d + 0.02)); k = mix(k, f0, rim * 0.65); c = mix(c, k, hd); al = max(al, hd); if (al < 0.01) discard; gl_FragColor = vec4(c, al);${OUT}}`);
    m.userData.shared = true; SHOT_MAT[th] = m;
  }
  const o = new THREE.Mesh(geo('shotQuad', () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4); return g; }), SHOT_MAT[th]);
  o.renderOrder = 3; o.scale.setScalar(size); o.userData.bshot = true; return o;
}
// 子彈打中
DEFS.bPop = { late: 1, dur: 0.5, build(rig) { kChunks(rig, 'bPopCh', S3, { n: 14, seed: 271, size: [0.08, 0.22], spd: 1.0, up: 4, life: 0.45 }); kDots(rig, 'bPopDots', D2, { n: 22, seed: 272, size: 0.26, spd: 1.1, up: 4, life: 0.45 }); }, setup(rig, { th }) { TH(rig, th); } };
DEFS.bShot = { late: 1, dur: 0.3, build(rig) { rig.group.add(bossShotMesh('dark')); } };   // 只給背景預熱用

// ████████████████ 主角普攻 ████████████████
// 劍士：三段斬（左→右、右→左、第三刀大弧＋落地光波）；th＝顏色
DEFS.aSlash = {
  late: 1, dur: 0.40,
  build(rig) { rig.arc = kSlash(rig, false, 4); kDots(rig, 'aSlDots', D2, { n: 22, seed: 301, t0: 0.03, size: 0.17, r0: 0.7, spd: 0.28, up: 2.6, life: 0.34 }); },
  setup(rig, { th, arc, combo }) { TH(rig, th); rig.U.uTo.value.set(arc, 0, 0.11); rig.arc.scale.x = combo === 1 ? -1 : 1; rig.arc.rotation.z = combo === 0 ? 0.20 : combo === 1 ? -0.20 : 0; },
};
DEFS.aWave = {   // 第三刀的地面光波（聖騎士的大聖光波、元素法師的小爆炸也用這個，半徑不同）
  late: 1, dur: 0.6,
  build(rig) { kGround(rig, G3, { rays: 11, waves: 2, waveR: 1.05, waveT: 0.32, fade: [0.22, 0.52], scorch: 0.25, hot: 1.0 }); kDots(rig, 'aWvDots', D2, { n: 30, seed: 303, size: 0.22, spd: 0.85, up: 4.5, life: 0.5 }); },
  setup(rig, { th }) { TH(rig, th); },
};
DEFS.aHit = {   // 命中火花：一次繪製（1 顆閃光＋往外射的細長火花）
  late: 1, dur: 0.30,
  build(rig) {
    part(rig, new THREE.Mesh(geo('aHitGeo', () => instanced(tongueGeo(), 11, 305, { aA: (i, R) => [i === 0 ? 0 : i / 10 * TAU + R() * 0.5, i === 0 ? 1 : 0, 0.55 + R() * 0.6, R()] })), mat(rig.U, tk('f1', 'f2', 'f3'), /* glsl */ `
attribute vec4 aA; varying vec2 vUv; varying float vF, vK; void main(){ vUv = position.xy; vF = aA.y; float k = uT / uDur, ez = 1.0 - pow(1.0 - k, 2.6); vK = k; float a = aA.x + uSeed; vec4 w = modelMatrix * vec4(0.0, 1.0, 0.0, 1.0); vec3 v = normalize(cameraPosition - w.xyz), sd = normalize(vec3(v.z, 0.0, -v.x)), up = cross(v, sd); w.xyz += v * 0.7; vec2 q = aA.y > 0.5 ? vec2(position.x, position.y * 2.0 - 1.0) * (0.25 + 0.55 * ez) : vec2(cos(a), sin(a)) * (0.25 + 1.0 * ez * aA.z + position.y * 0.75 * aA.z * (1.0 - k)) + vec2(-sin(a), cos(a)) * position.x * 0.085 * (1.0 - k);
  w.xyz += (sd * q.x + up * q.y) * uR; gl_Position = projectionMatrix * viewMatrix * w; }`, /* glsl */ `
varying vec2 vUv; varying float vF, vK; void main(){ float a; vec3 c; if (vF > 0.5) { float d = length(vec2(vUv.x, vUv.y * 2.0 - 1.0)); a = smoothstep(1.0, 0.2, d) * (1.0 - smoothstep(0.15, 0.75, vK)); c = mix(f1, f3, smoothstep(0.7, 0.15, d)); } else { a = smoothstep(1.0, 0.35, abs(vUv.x)) * smoothstep(0.0, 0.25, vUv.y) * (1.0 - vK * vK); c = mix(f1, f3, vUv.y); } if (a < 0.02) discard; gl_FragColor = vec4(c, a);${OUT}}`)), 5);
  },
  setup(rig, { th }) { TH(rig, th); },
};

// ████████████████ 共用小特效（game.js 的 ring／burst／flash／magicCircle… 都改走這裡） ████████████████
const FADE = ['uDur * 0.70', 'uDur * 0.98'], thSet = (rig, { th }) => { TH(rig, th); };
DEFS.uRing = { late: 1, dur: 0.45, build(rig) { kGround(rig, G3, { scorch: 0, crack: 0, waves: 1, waveR: 1.0, waveT: 'uDur', hot: 0, fade: FADE }); }, setup: thSet };
DEFS.uShock = { late: 1, dur: 0.45, build(rig) { kGround(rig, G3, { scorch: 0, crack: 0, waves: 2, waveR: 1.02, waveT: 'uDur * 0.72', hot: 0.9, fade: FADE }); kPuffs(rig, 'uShPuff', K2, { n: 16, seed: 321, r0: 0.3, r1: 0.95, size: 1.1, life: 0.42, op: 0.45, rise: 0.4 }); kDots(rig, 'uShDots', D2, { n: 24, seed: 322, size: 0.2, r0: 0.4, spd: 0.65, up: 3.2, life: 0.4 }); }, setup: thSet };
DEFS.uRays = { late: 1, dur: 0.5, build(rig) { kGround(rig, G3, { scorch: 0, crack: 1, rays: 11, waves: 0, hot: 0.7, fade: ['uDur * 0.30', 'uDur * 0.98'] }); }, setup: thSet };
DEFS.uScorch = { late: 1, dur: 1.8, build(rig) { kGround(rig, { gDark: '#2c1c12', gCol: '#5a3a22', gHi: '#8a6038' }, { scorch: 0.55, crack: 0, waves: 0, hot: 0, fade: ['uDur * 0.35', 'uDur * 0.98'] }); } };
DEFS.uRune = { late: 1, dur: 0.6, build(rig) { kGround(rig, G3, { scorch: 0, crack: 0, rune: 1, waves: 0, hot: 0, fade: FADE, spin: 1.3, fill: 1.3 }); }, setup: thSet };
DEFS.uSpiral = { late: 1, dur: 1, build(rig) { kHelix(rig, 'uSpiHelix', { wCol: T0.gCol, wHi: T0.gHi }, { n: 2, t1: 'uDur', r: 0.75, h: 3, turns: 1.4, spin: 7, w: 0.16, flare: 0.1 }); }, setup(rig, { th, h }) { const t = thOf(th); PAL(rig, { wCol: t.gCol, wHi: t.gHi }); rig.group.scale.y = h / 3; } };
DEFS.uPillar = { late: 1, dur: 0.8, build(rig) { kPillar(rig, { pCol: T0.gCol, pHi: T0.gHi }, { t1: 'uDur', tin: 0.06, w: 1.35, h: 7.5, op: 0.85 }); }, setup(rig, { th }) { const t = thOf(th); PAL(rig, { pCol: t.gCol, pHi: t.gHi }); } };
const riseOpt = { n: 26, mode: 'rise', r0: 0.1, spd: 0.9, h: 2.6, life: 0.8, end: 1.1, swirl: 0.7 };
DEFS.uRise = { late: 1, dur: 1.1, build(rig) { kDots(rig, 'uRiseP', D2, { ...riseOpt, seed: 331, size: 0.2 }); }, setup: thSet };
DEFS.uPlus = { late: 1, dur: 1.1, build(rig) { kDots(rig, 'uPlusP', D2, { ...riseOpt, n: 16, seed: 332, size: 0.42, shape: 'plus' }); }, setup: thSet };
DEFS.uFlash = {   // 閃光：柔光球＋短射線（at.y＝中心高度）
  late: 1, dur: 0.35,
  build(rig) { DEFS.aHit.build(rig); }, setup(rig, o) { TH(rig, o.th); rig.group.position.y -= 1; },
};
DEFS.uBurst = {   // 爆開的光點：uX＝顆數、uTo＝(速度, 大小, 重力)，整把只畫一次
  late: 1, dur: 0.62,
  build(rig) {
    part(rig, new THREE.Points(geo('uBurstP', () => points(60, 341, { aA: (i, R) => [R() * TAU, 0.3 + R() * 0.7, 0.4 + R() * 0.6, 0.35 + R() * 0.25], aB: (i, R) => [i, 0.7 + R() * 0.7, R(), R()] })), mat(rig.U, D2, EMIT + /* glsl */ `
attribute vec4 aA, aB; varying float vA, vC; void main(){ float t = uT, k = t / aA.w, a = aA.x + uSeed * 2.7; vA = step(aB.x, uX - 0.5) * step(k, 1.0) * (1.0 - k * k); vC = aB.w; vec3 p = vec3(cos(a) * aA.z * uTo.x * t, aA.y * uTo.x * t - 0.5 * uTo.z * t * t, sin(a) * aA.z * uTo.x * t); vec4 w = modelMatrix * vec4(p, 1.0); p.y += max(0.0, 0.08 - w.y); emitPt(vA <= 0.0 ? vec3(0.0, -90.0, 0.0) : p, 0.30 * uTo.y * aB.y * (1.0 - 0.45 * k), 90.0); }`, /* glsl */ `
varying float vA, vC; void main(){ float d = length(gl_PointCoord * 2.0 - 1.0), a = smoothstep(1.0, 0.45, d) * vA; if (a < 0.02) discard; gl_FragColor = vec4(mix(dCol, dHi, smoothstep(0.7, 0.2, d) * (0.6 + 0.4 * vC)), a);${OUT}}`)), 3);
  }, setup: thSet,
};
DEFS.uDash = {   // 殘影：兩點之間的速度流光（取代一串膠囊）
  late: 1, dur: 0.4,
  build(rig) {
    part(rig, new THREE.Mesh(geo('uDashG', () => instanced(tongueGeo(), 14, 345, { aA: (i, R) => [(R() - 0.5) * 0.9, 0.25 + R() * 1.5, R() * 0.4, 0.5 + R() * 0.8] })), mat(rig.U, tk('f1', 'f3'), /* glsl */ `
attribute vec4 aA; varying vec2 vUv; varying float vK; void main(){ vUv = position.xy; float k = uT / uDur; vK = k; vec3 d = vec3(uTo.x, 0.0, uTo.z), n = normalize(d + 1e-4), s = vec3(n.z, 0.0, -n.x); float u = mix(max(aA.z * 0.5, k * 0.9), 1.0, position.y); vec4 w = modelMatrix * vec4(d * u + s * aA.x, 1.0); w.y = aA.y; vec3 sd = normalize(cross(n, cameraPosition - w.xyz)); w.xyz += sd * position.x * 0.20 * aA.w * (1.0 - k * 0.7); gl_Position = projectionMatrix * viewMatrix * w; }`, /* glsl */ `
varying vec2 vUv; varying float vK; void main(){ float a = smoothstep(1.0, 0.2, abs(vUv.x)) * smoothstep(0.0, 0.5, vUv.y) * (1.0 - vK * vK); if (a < 0.02) discard; gl_FragColor = vec4(mix(f1, f3, smoothstep(0.5, 0.0, abs(vUv.x))), a);${OUT}}`)), 3);
  }, setup: thSet,
};

// ================= 閃避／完美閃避／格擋護盾／完美格擋 =================
DEFS.dDodge = {   // 翻滾：腳下揚塵＋往後拖的風紋（跟著主角）
  late: 1, dur: 0.5,
  build(rig) {
    part(rig, new THREE.Mesh(geo('dodgeWind', () => instanced(tongueGeo(), 16, 351, { aA: (i, R) => [(R() - 0.5) * 1.5, 0.2 + R() * 1.5, R(), 0.6 + R() * 0.8] })), mat(rig.U, tk('f1', 'f3'), /* glsl */ `
attribute vec4 aA; varying vec2 vUv; varying float vA; void main(){ vUv = position.xy; float k = fract(aA.z + uT * 2.6), wv = sin(position.y * 5.0 + aA.z * 9.0) * 0.12 * position.y; vA = smoothstep(0.0, 0.06, uT) * (1.0 - smoothstep(uDur - 0.22, uDur, uT)) * smoothstep(0.0, 0.2, k) * (1.0 - k); vec4 w = modelMatrix * vec4(aA.x + wv, aA.y, 0.3 - k * 0.9 - position.y * 2.4 * aA.w * smoothstep(0.0, 0.15, uT), 1.0); vec3 n = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0)), sd = normalize(cross(n, cameraPosition - w.xyz)); w.xyz += sd * position.x * 0.19 * aA.w * (1.0 - 0.8 * position.y); gl_Position = projectionMatrix * viewMatrix * w; }`, /* glsl */ `
varying vec2 vUv; varying float vA; void main(){ float a = smoothstep(1.0, 0.25, abs(vUv.x)) * (1.0 - vUv.y) * min(1.0, vA * 3.6); if (a < 0.02) discard; gl_FragColor = vec4(mix(f1, f3, smoothstep(0.6, 0.0, abs(vUv.x))), a);${OUT}}`)), 3);
    kPuffs(rig, 'dodgePuff', { kLo: '#b9ae9c', kHi: '#f4efe4' }, { n: 12, seed: 352, r0: 0.25, r1: 0.95, size: 0.85, life: 0.38, op: 0.55, rise: 0.25 });
  }, setup: thSet,
};
DEFS.dClock = {   // 完美閃避：時間變慢——立起來的藍色時鐘，指針飛轉後停住
  late: 1, dur: 0.9,
  build(rig) {
    part(rig, new THREE.Mesh(planeGeo(), mat(rig.U, { gCol: '#2f9bff', gHi: '#f2fbff', gDark: '#0d2f6e' }, /* glsl */ `
varying vec2 vP; void main(){ vP = vec2(position.x, -position.z) * 1.1; float k = 1.0 - pow(1.0 - clamp(uT / 0.16, 0.0, 1.0), 3.0), q = uR * (0.45 + 0.55 * k + 0.15 * smoothstep(0.55, 0.9, uT)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * 1.1 * q, 0.10, position.z * 1.1 * q, 1.0); }`, SEG + /* glsl */ `
varying vec2 vP; void main(){ float r = length(vP), a = atan(vP.x, vP.y), f = 1.0 - smoothstep(0.55, 0.88, uT), ln = smoothstep(0.035, 0.015, min(abs(r - 0.96), abs(r - 0.80)));
  float N = 12.0, q = abs(fract(a / 6.2831853 * N + 0.5) - 0.5) / N * 6.2831853 * r, id = mod(floor(a / 6.2831853 * N + 0.5) + 12.0, 3.0), tick = smoothstep(0.035, 0.015, q) * step(id < 0.5 ? 0.58 : 0.68, r) * step(r, 0.80);
  float e = 1.0 - pow(1.0 - clamp(uT / 0.45, 0.0, 1.0), 3.0), m = e * 12.566, h = e * 2.094; float hd = min(segd(vP, vec2(0.0), vec2(sin(m), cos(m)) * 0.66) / 1.0, segd(vP, vec2(0.0), vec2(sin(h), cos(h)) * 0.42) / 1.6); float hand = max(smoothstep(0.035, 0.018, hd), smoothstep(0.08, 0.05, r));
  float all = max(max(ln, tick), hand), face = step(r, 0.96) * 0.55, wave = smoothstep(0.10, 0.0, abs(r - uT * 1.6)) * (1.0 - smoothstep(0.2, 0.6, uT)); float al = max(max(all, face), wave * 0.8) * f; if (al < 0.01) discard; gl_FragColor = vec4(mix(mix(gDark, gCol, 0.75), gHi, max(all * 0.85, wave * 0.7)), al);${OUT}}`)), 4);
    kDots(rig, 'clockDots', { dCol: '#2f8cff', dHi: '#f2fbff' }, { n: 40, seed: 353, size: 0.24, spd: 1.1, up: 4, life: 0.7 });
    kGround(rig, { gDark: '#0d2f6e', gCol: '#3fa8ff', gHi: '#f2fbff' }, { scorch: 0, crack: 0, waves: 2, waveR: 1.2, waveT: 0.5, hot: 0.5 });
  },
};
DEFS.dShield = {   // 格擋中的能量盾：六角格＋流光，一直亮著直到放開；uTo.x＝透明度
  late: 1, dur: 9999,
  build(rig) {
    part(rig, new THREE.Mesh(geo('shieldDome', () => { const g = new THREE.SphereGeometry(1, 24, 14, 0, TAU, 0, Math.PI * 0.40); g.rotateX(Math.PI / 2); g.boundingSphere = BOUND; return g; }), mat(rig.U, { bCol: '#1787ea', bHi: '#f2fcff' }, /* glsl */ `
varying vec3 vP; varying float vF; void main(){ vP = position; float s = uR * (0.8 + 0.2 * uTo.x); vec4 w = modelMatrix * vec4(position * vec3(s, s, s * 0.72) + vec3(0.0, 1.05, 0.10), 1.0); vF = 1.0 - abs(dot(normalize(mat3(modelMatrix) * normal), normalize(cameraPosition - w.xyz))); gl_Position = projectionMatrix * viewMatrix * w; }`, /* glsl */ `
varying vec3 vP; varying float vF; float hexD(vec2 p){ p = abs(p); return max(dot(p, vec2(0.5, 0.8660254)), p.x); }
void main(){ vec2 u = vP.xy * 4.2, s = vec2(1.0, 1.7320508), a = mod(u, s) - s * 0.5, b = mod(u - s * 0.5, s) - s * 0.5, g = dot(a, a) < dot(b, b) ? a : b; float e = smoothstep(0.40, 0.48, hexD(g)), rim = smoothstep(0.52, 0.34, vP.z), sw = smoothstep(0.22, 0.0, abs(vP.y + vP.x * 0.4 - (fract(uT * 0.7) * 3.4 - 1.7))), al = (0.22 + 0.42 * e + 0.80 * rim + 0.40 * sw + 0.25 * vF) * uTo.x; if (al < 0.01) discard; gl_FragColor = vec4(mix(bCol, bHi, clamp(rim * 0.65 + sw * 0.6 + e * 0.3, 0.0, 1.0)), min(al, 0.92));${OUT}}`)), 3);
  },
  setup(rig) { rig.U.uTo.value.set(0, 0, 0); },
};
DEFS.dPerfect = {   // 完美格擋：盾前金色衝擊波（立起的光環）＋火花碎片
  late: 1, dur: 0.75,
  build(rig) {
    part(rig, new THREE.Mesh(planeGeo(), mat(rig.U, { gCol: '#ff9d0a', gHi: '#fffbe0' }, /* glsl */ `
varying vec2 vP; void main(){ vP = position.xz * 1.25; vec4 w = modelMatrix * vec4(0.0, 1.1, 0.0, 1.0); vec3 v = normalize(cameraPosition - w.xyz), sd = normalize(vec3(v.z, 0.0, -v.x)), up = cross(v, sd); w.xyz += v * 0.6 + (sd * vP.x + up * vP.y) * uR; gl_Position = projectionMatrix * viewMatrix * w; }`, /* glsl */ `
varying vec2 vP; void main(){ float r = length(vP), a = atan(vP.y, vP.x), k = clamp(uT / 0.42, 0.0, 1.0), rr = 1.0 - pow(1.0 - k, 2.6), rg = smoothstep(0.13, 0.0, abs(r - rr)) * (1.0 - k), k2 = clamp((uT - 0.08) / 0.42, 0.0, 1.0), rg2 = smoothstep(0.07, 0.0, abs(r - (1.0 - pow(1.0 - k2, 2.6)) * 0.75)) * (1.0 - k2) * step(0.001, k2), core = smoothstep(0.55, 0.0, r) * (1.0 - smoothstep(0.05, 0.35, uT)), n = 14.0, id = floor(a / 6.2831853 * n), h = fract(sin(id * 12.99 + uSeed) * 43758.5), q = abs(fract(a / 6.2831853 * n) - 0.5) * 2.0, ray = smoothstep(0.5, 0.0, q * (0.5 + r)) * step(r, (0.55 + 0.6 * h) * rr + 0.15) * smoothstep(0.10, 0.35, r) * (1.0 - smoothstep(0.08, 0.38, uT)); float al = max(max(rg * 1.5, rg2), max(core, ray * 0.9)); if (al < 0.01) discard; gl_FragColor = vec4(mix(gCol, gHi, clamp(core + rg * 0.8 + ray * 0.4, 0.0, 1.0)), min(al, 0.96));${OUT}}`)), 5);
    kChunks(rig, 'pfShard', au('sLo', 'sMid', 'sHi'), { n: 26, seed: 361, size: [0.10, 0.28], spd: 1.15, up: 6.5, life: 0.65 }); kDots(rig, 'pfDots', au('dCol', 'dHi'), { n: 40, seed: 362, size: 0.24, spd: 1.2, up: 6, life: 0.65 });
    kGround(rig, au('gDark', 'gCol', 'gHi'), { scorch: 0, crack: 0, waves: 2, waveR: 1.25, waveT: 0.4, hot: 0.8 });
  },
};

// ████████████████ 小怪、掉落、升級等一般特效 ████████████████
Object.assign(BOSS_TH, {   // 小怪子彈配色（最後一個數字＝頭部造型）
  mSpore: BT('#3d1f66', '#a85cf0', '#f7eaff', ['#4a2a7a', '#a868e8', '#e8d0ff'], ['#7a62a0', '#cdb8ea'], 0, 0),
  mCandy: BT('#8a1f56', '#ff5aa6', '#fff0f8', ['#b02a6e', '#ff7ab8', '#ffd6ea'], ['#d890b4', '#ffe2f0'], 0, 7),
  mBone:  BT('#5f5240', '#d8c7a0', '#fffdf4', ['#8a7a5c', '#d9cba8', '#fffaf0'], ['#a89c86', '#e8e0d0'], 0, 1),
  mStar:  BT('#4a2f96', '#ffc02e', '#fffbe0', ['#6a4ac0', '#ffc93c', '#fff3b8'], ['#8a78c0', '#e0d6ff'], 0, 4),
  mFluff: BT('#a08a3a', '#ffe08a', '#ffffff', ['#c0a860', '#ffeeb8', '#ffffff'], ['#d8ccA0', '#fffbe8'], 0, 5),
});
const LOOP = ['uDur - 0.45', 'uDur'], ENV = 'smoothstep(0.0, 0.25, uT) * (1.0 - smoothstep(uDur - 0.45, uDur, uT))';
// 火舌：loop＝持續燃燒（用 uDur 收尾），否則炸開一次
function kFlames(rig, key, cols, { n = 16, seed = 1, loop = 0, r0 = 0, r1 = 0.85, size = [0.8, 1.5], life = 0.6 } = {}, order = 3) {
  return part(rig, new THREE.Mesh(geo(key, () => instanced(tongueGeo(), n, seed, { aA: (i, R) => [i * 2.39996 + R() * 0.5, r0 + (r1 - r0) * Math.sqrt((i + 0.4) / n), 0.7 + R() * 0.6, R()], aB: (i, R) => [R(), R(), R(), R()] }, r => Math.sin(r.aA[0]) * r.aA[1])), mat(rig.U, cols, /* glsl */ `
attribute vec4 aA, aB; varying vec2 vUv; varying float vEr, vSd; void main(){ vUv = position.xy; vSd = aB.x; float g, r = aA.y * uR;
  ${loop ? `float ph = fract(uT / (0.75 + 0.5 * aB.y) + aA.w); g = smoothstep(0.0, 0.3, ph) * ${ENV}; vEr = smoothstep(0.55, 1.0, ph);` : `float t = uT - aB.y * 0.07, x = clamp(t / 0.13, 0.0, 1.0) - 1.0; g = max(0.0, 1.0 + 2.6 * x * x * x + 1.6 * x * x) * step(0.0, t); vEr = smoothstep(${F(life * 0.35)}, ${F(life)}, t); r *= 0.45 + 0.7 * (1.0 - pow(1.0 - clamp(t / 0.3, 0.0, 1.0), 2.0));`}
  vec4 w = modelMatrix * vec4(cos(aA.x) * r, 0.04, sin(aA.x) * r, 1.0); vec2 c = normalize(cameraPosition.xz - w.xz); vec3 up = normalize(vec3(-c.x * 0.45, 1.0, -c.y * 0.45));
  w.xyz += vec3(c.y, 0.0, -c.x) * position.x * ${F(size[0])} * aA.z * g + up * position.y * ${F(size[1])} * aA.z * g; gl_Position = g < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * w; }`, FLAME + /* glsl */ `
varying vec2 vUv; varying float vEr, vSd; void main(){ vec4 c = flameCol(vUv.x, vUv.y, uT, vSd, vEr, f0, f1, f2, f3); c.a *= smoothstep(0.0, 0.18, vUv.y); if (c.a < 0.02) discard; gl_FragColor = c;${OUT}}`)), order);
}
// 地面危險區：半徑 1＝真正會受傷的範圍，外圈一定畫一條清楚的邊
function kZone(rig, cols, body, rim) {
  return part(rig, new THREE.Mesh(planeGeo(), mat(rig.U, cols, `
varying vec2 vP; void main(){ vP = position.xz * 1.08; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP.x * uR, 0.07, vP.y * uR, 1.0); }`, NOISE + /* glsl */ `
varying vec2 vP; void main(){ float r = length(vP), a = atan(vP.y, vP.x), n = fbm(vP * 3.0 + uSeed), al = 0.0, wob = (n - 0.5) * 0.10, in1 = smoothstep(1.0, 0.93, r + wob); vec3 col = zMid;
  ${body}
  float rm = smoothstep(0.050, 0.012, abs(r - 0.965 + wob)); col = mix(col, ${rim}, rm); al = max(al, rm * 0.9) * ${ENV}; if (al < 0.01) discard; gl_FragColor = vec4(col, min(al, 0.95));${OUT}}`)), 1);
}
const FZ = { zLo: '#3a1408', zMid: '#ff6a10', zHi: '#fff0a8' }, F_FIRE = { f0: '#b81d06', f1: '#ff6a10', f2: '#ffc42e', f3: '#fff4bc' };
DEFS.hzFire = { late: 1, dur: 3.5, build(rig) {
  kZone(rig, FZ, 'float e = cellEdge(vP * 2.4 + uSeed), c = smoothstep(0.17, 0.03, e), pu = 0.75 + 0.25 * sin(uT * 5.0 + n * 9.0); col = mix(zLo, zMid, c * pu); col = mix(col, zHi, smoothstep(0.06, 0.0, e) * pu); al = in1 * max(0.72, c);', 'zHi');
  kFlames(rig, 'hzFl', F_FIRE, { n: 18, seed: 401, loop: 1, r1: 0.9, size: [0.55, 1.15] });
  kDots(rig, 'hzFlD', { dCol: '#ff7a1e', dHi: '#fff0a8' }, { n: 26, seed: 402, mode: 'rise', loop: 1, end: 'uDur', size: 0.15, r0: 0.05, spd: 0.85, h: 2.0, life: 0.9, swirl: 0.6 });
} };
DEFS.hzMud = { late: 1, dur: 4.5, build(rig) {   // 冒泡的泥沼
  kZone(rig, { zLo: '#4a3318', zMid: '#7d5a2c', zHi: '#c79c5c' }, `col = mix(zLo, zMid, smoothstep(0.25, 0.75, fbm(vP * 2.4 + vec2(uT * 0.12, uSeed)))); al = in1 * 0.88;
  for (int i = 0; i < 2; i++) { vec2 q = vP * (3.2 + float(i) * 1.7) + uSeed + float(i) * 7.3, id = floor(q), f = fract(q) - 0.5; float ph = fract(uT * (0.55 + 0.4 * h21(id)) + h21(id + 3.7)), d = length(f - (h22(id) - 0.5) * 0.45), br = 0.24 * smoothstep(0.0, 0.7, ph), on = step(0.35, h21(id + 9.1));
    float ln = smoothstep(0.05, 0.015, abs(d - br)) * (1.0 - smoothstep(0.72, 1.0, ph)) * on; col = mix(col, zHi, ln); col = mix(col, zLo, smoothstep(br, br * 0.4, d) * 0.4 * step(ph, 0.75) * on); }`, 'zLo');
  kDots(rig, 'hzMudD', { dCol: '#7d5a2c', dHi: '#d9b47a' }, { n: 16, seed: 404, mode: 'rise', loop: 1, end: 'uDur', size: 0.24, r0: 0.05, spd: 0.8, h: 0.55, life: 0.8 }, 2);
} };
DEFS.hzSand = { late: 1, dur: 4.5, build(rig) {   // 往中心捲的流沙
  kZone(rig, { zLo: '#8a6428', zMid: '#d9ad5e', zHi: '#fff0c4' }, 'float sp = sin(a * 3.0 + log(r + 0.12) * 7.0 + uT * 4.5 + n * 2.2); col = mix(zLo, zMid, smoothstep(-0.5, 0.5, sp)); col = mix(col, zHi, smoothstep(0.75, 1.0, sp) * 0.8); col = mix(col, zLo * 0.55, smoothstep(0.30, 0.02, r)); al = in1 * 0.88;', 'zHi');
  part(rig, new THREE.Points(geo('hzSandP', () => points(44, 406, { aA: (i, R) => [R() * TAU, R(), R(), 0.6 + R() * 0.8] })), mat(rig.U, { dCol: '#e0b25a', dHi: '#fff3cc' }, EMIT + `
attribute vec4 aA; varying float vA; void main(){ float k = fract(uT / 1.3 + aA.y), r = uR * (1.0 - 0.92 * k), a = aA.x + k * 3.4; vA = smoothstep(0.0, 0.15, k) * smoothstep(1.0, 0.8, k) * ${ENV}; emitPt(vec3(cos(a) * r, 0.15 + 0.5 * aA.z * (1.0 - k), sin(a) * r), 0.20 * aA.w, 60.0); }`, `
varying float vA; void main(){ float d = length(gl_PointCoord * 2.0 - 1.0), al = smoothstep(1.0, 0.45, d) * vA; if (al < 0.02) discard; gl_FragColor = vec4(mix(dCol, dHi, smoothstep(0.7, 0.2, d)), al);${OUT}}`)), 3);
} };
DEFS.hzDust = { late: 1, dur: 3, build(rig) {   // 飄浮的鱗粉
  kZone(rig, { zLo: '#b04aa8', zMid: '#ff9ae4', zHi: '#fff0fc' }, 'float m = fbm(vP * 2.2 + vec2(uT * 0.5, -uT * 0.3)); col = mix(zLo, zMid, m); al = in1 * (0.30 + 0.35 * m);', 'zHi');
  part(rig, new THREE.Points(geo('hzDustP', () => points(15, 408, { aA: (i, R) => [i * 2.4, Math.sqrt((i + 0.5) / 15), R(), 0.8 + R() * 0.5] })), mat(rig.U, { kLo: '#d86ac4', kHi: '#ffd8f6' }, EMIT + `
attribute vec4 aA; varying float vS; void main(){ vS = aA.z; float a = aA.x + uT * 0.5, r = aA.y * uR * 0.8; emitPt(vec3(cos(a) * r, 0.7 + 0.25 * sin(uT * 1.7 + aA.z * 9.0), sin(a) * r), 1.5 * aA.w, 240.0); }`, NOISE + PUFF + `
varying float vS; void main(){ vec4 c = puffCol(gl_PointCoord * 2.0 - 1.0, vS, 0.15 + 0.1 * sin(uT * 2.0 + vS * 9.0), kLo, kHi); c.a *= 0.42 * ${ENV}; if (c.a < 0.02) discard; gl_FragColor = c;${OUT}}`)), 2);
  kDots(rig, 'hzDustD', { dCol: '#ff8ade', dHi: '#fff4fd' }, { n: 30, seed: 409, mode: 'rise', loop: 1, end: 'uDur', size: 0.17, r0: 0.05, spd: 0.9, h: 1.7, life: 1.3, swirl: 1.2 });
} };

// 小怪倒下：身體顏色的碎塊＋一團煙；精英（tier 1）多一道光柱
DEFS.mDie = { late: 1, dur: 0.85, build(rig) {
  kGround(rig, G3, { scorch: 0, crack: 0, waves: 1, waveR: 1.0, waveT: 0.38, hot: 0.7, fade: [0.3, 0.6], mul: 1.9 });
  kPuffs(rig, 'mDiePf', K2, { n: 13, seed: 411, r0: 0.25, r1: 1.5, size: 1.25, life: 0.5, op: 0.85, rise: 0.8 });
  kChunks(rig, 'mDieCh', S3, { n: 18, seed: 412, size: [0.12, 0.32], spd: 1.9, up: 6, life: 0.65 });
  kDots(rig, 'mDieDt', D2, { n: 28, seed: 413, size: 0.24, spd: 2.1, up: 6, life: 0.6 });
  rig.pl = kPillar(rig, { pCol: T0.gCol, pHi: T0.gHi }, { t1: 0.8, w: 0.55, h: 6, op: 0.85 });
}, setup(rig, { th, tier }) { const t = TH(rig, th); rig.pl.material.uniforms.pCol.value.set(t.gCol); rig.pl.material.uniforms.pHi.value.set(t.gHi); rig.pl.visible = tier > 0; } };
// Boss 倒下：能量往上捲 → 兩次小爆 → 光柱大爆炸
DEFS.bDie = { late: 1, dur: 2.4, build(rig) {
  kGround(rig, G3, { rays: 17, waves: 3, waveR: 1.2, waveT: 0.5, fade: [1.5, 2.3], scorch: 0.7, hot: 1.0 });
  rig.hx = kHelix(rig, 'bDieHx', { wCol: T0.gCol, wHi: T0.gHi }, { n: 3, t1: 1.0, r: 0.45, h: 5, turns: 1.6, spin: 8, w: 0.3 });
  kDots(rig, 'bDieD1', D2, { n: 40, seed: 421, size: 0.3, spd: 0.8, up: 7, life: 0.7 });
  kGround(rig, G3, { t0: 0.6, scorch: 0, crack: 0, waves: 2, waveR: 1.5, waveT: 0.55, hot: 1.3, fade: [0.8, 1.2], mul: 1.4 });
  rig.pl = kPillar(rig, { pCol: T0.gCol, pHi: T0.gHi }, { t0: 0.6, t1: 2.0, tout: 0.7, w: 0.42, h: 11, op: 0.95 });
  kChunks(rig, 'bDieCh', S3, { n: 64, seed: 422, t0: 0.6, size: [0.18, 0.6], spd: 1.25, up: 10, life: 1.2, base: 'rock', bounce: 1 });
  kPuffs(rig, 'bDiePf', K2, { n: 34, seed: 423, t0: 0.6, r0: 0.3, r1: 1.35, size: 2.4, life: 1.1, op: 0.75, rise: 1.4 });
  kDots(rig, 'bDieD2', D2, { n: 90, seed: 424, t0: 0.6, size: 0.34, spd: 1.5, up: 11, life: 1.3 });
  kDots(rig, 'bDieD3', D2, { n: 40, seed: 425, t0: 0.9, mode: 'rise', size: 0.24, r0: 0.05, spd: 0.8, h: 5.5, life: 1.1, swirl: 1.2 });
}, setup(rig, { th }) { const t = TH(rig, th); for (const o of [rig.hx, rig.pl]) for (const k of ['wCol', 'pCol']) if (o.material.uniforms[k]) o.material.uniforms[k].value.set(t.gCol); rig.hx.material.uniforms.wHi.value.set(t.gHi); rig.pl.material.uniforms.pHi.value.set(t.gHi); } };

// 自爆
DEFS.mBoom = { late: 1, dur: 1.4, build(rig) {
  kGround(rig, { gDark: '#2a1712', gCol: '#ff7a1e', gHi: '#fff0a8' }, { rays: 11, waves: 2, waveR: 1.2, waveT: 0.35, fade: [0.6, 1.3], scorch: 0.8, hot: 1.4 });
  kPuffs(rig, 'mBmPf', { kLo: '#5c4a44', kHi: '#b8a296' }, { n: 20, seed: 431, t0: 0.05, r0: 0.25, r1: 1.05, size: 1.7, life: 0.85, op: 0.75, rise: 1.5 });
  kFlames(rig, 'mBmFl', F_FIRE, { n: 17, seed: 432, r1: 0.75, size: [1.0, 2.1], life: 0.7 });
  kChunks(rig, 'mBmCh', { sLo: '#5a2a1a', sMid: '#a8502a', sHi: '#ffc070' }, { n: 22, seed: 433, size: [0.1, 0.3], spd: 1.1, up: 7, life: 0.8, base: 'rock', bounce: 1 });
  kDots(rig, 'mBmDt', { dCol: '#ff7a1e', dHi: '#fff4bc' }, { n: 48, seed: 434, size: 0.22, spd: 1.2, up: 7, life: 0.8 });
} };
// 投擲物落地
DEFS.mLand = { late: 1, dur: 0.95, build(rig) {
  kGround(rig, G3, { rays: 9, waves: 1, waveR: 1.1, waveT: 0.3, fade: [0.45, 0.9], scorch: 0.5, hot: 0.8 });
  kPuffs(rig, 'mLdPf', K2, { n: 14, seed: 441, r0: 0.3, r1: 1.05, size: 1.2, life: 0.55, op: 0.7 });
  kChunks(rig, 'mLdCh', S3, { n: 18, seed: 442, size: [0.1, 0.28], spd: 0.9, up: 6, life: 0.7, base: 'rock', bounce: 1 });
  kDots(rig, 'mLdDt', D2, { n: 18, seed: 443, size: 0.2, spd: 1.0, up: 5, life: 0.6 });
}, setup: thSet };
// 貼地揚塵（鑽地、滾動、雪球）
DEFS.mDirt = { late: 1, dur: 0.6, build(rig) {
  kPuffs(rig, 'mDtPf', K2, { n: 6, seed: 451, r0: 0.15, r1: 0.8, size: 0.95, life: 0.42, op: 0.7, rise: 0.7 });
  kChunks(rig, 'mDtCh', S3, { n: 7, seed: 452, size: [0.07, 0.18], spd: 0.9, up: 4, life: 0.45, base: 'rock' });
}, setup: thSet };
// 藤刺竄出
DEFS.mThorn = { late: 1, dur: 0.9, build(rig) {
  kSpikes(rig, 'mThSp', { n: 5, seed: 461, r0: 0.0, r1: 0.6, h: [1.1, 2.0], hold: 0.38, tilt: 0.35, fat: 1.5 });
  kPuffs(rig, 'mThPf', K2, { n: 7, seed: 462, r0: 0.3, r1: 1.0, size: 0.8, life: 0.45, op: 0.6 });
  kDots(rig, 'mThDt', D2, { n: 10, seed: 463, size: 0.18, spd: 1.1, up: 4, life: 0.5 });
}, setup: thSet };
// 放電環
DEFS.mPulse = { late: 1, dur: 0.85, build(rig) {
  kGround(rig, { gDark: '#1b3f6a', gCol: '#54e6c4', gHi: '#f2fffb' }, { scorch: 0, crack: 0, waves: 3, waveR: 1.05, waveT: 0.42, hot: 0.9, fade: [0.3, 0.7] });
  kBolts(rig, 'mPuBt', { bCol: '#9a6cff', bHi: '#f6fffd' }, { n: 7, mode: 'star', life: 0.5, w: 0.3 });
  kDots(rig, 'mPuDt', { dCol: '#5af0cc', dHi: '#f4fffc' }, { n: 34, seed: 471, size: 0.22, spd: 1.0, up: 4.5, life: 0.65 });
} };
// 消失／現身的煙
DEFS.mVanish = { late: 1, dur: 0.7, build(rig) {
  kPuffs(rig, 'mVaPf', K2, { n: 16, seed: 481, r0: 0.1, r1: 1.0, size: 1.5, life: 0.5, op: 0.85, rise: 1.7, ring: 0 });
  kDots(rig, 'mVaDt', D2, { n: 18, seed: 482, mode: 'rise', size: 0.18, spd: 0.8, h: 2.4, life: 0.55, swirl: 1.4 });
}, setup: thSet };
// 雷射：從中心往 +z 射出；uX＝長度，傷害半寬 0.65
DEFS.mBeam = { late: 1, dur: 1.4, build(rig) {
  const on = 'float on = smoothstep(0.0, 0.08, uT) * (1.0 - smoothstep(uDur - 0.12, uDur, uT));';
  part(rig, new THREE.Mesh(tongueGeo(), mat(rig.U, { bLo: '#a01870', bCol: '#ff4aa2', bHi: '#fff2fa' }, `
varying vec2 vUv; void main(){ vUv = position.xy; vec4 w = modelMatrix * vec4(0.0, 1.0, position.y * uX, 1.0); vec3 d = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0)), sd = normalize(cross(d, cameraPosition - w.xyz)); w.xyz += sd * position.x * 0.72; gl_Position = projectionMatrix * viewMatrix * w; }`, NOISE + `
varying vec2 vUv; void main(){ ${on} float y = vUv.y * uX, n = fbm(vec2(vUv.x * 2.5, y * 1.1 - uT * 16.0)), x = abs(vUv.x) + (n - 0.5) * 0.22, core = smoothstep(0.30, 0.14, x), mid = smoothstep(0.62, 0.38, x), gl = smoothstep(1.0, 0.45, x) * (0.35 + 0.4 * n), a = max(max(core, mid * 0.9), gl) * on * smoothstep(1.0, 0.94, vUv.y); if (a < 0.02) discard; vec3 c = mix(bLo, bCol, smoothstep(0.1, 0.6, a)); gl_FragColor = vec4(mix(c, bHi, core), a);${OUT}}`)), 4);
  part(rig, new THREE.Mesh(tongueGeo(), mat(rig.U, { bCol: '#ff4aa2', bHi: '#ffd0e8' }, `
varying vec2 vUv; void main(){ vUv = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * 0.65, 0.08, position.y * uX, 1.0); }`, NOISE + `
varying vec2 vUv; void main(){ ${on} float n = fbm(vec2(vUv.x * 3.0, vUv.y * uX * 1.6 - uT * 5.0)), a = smoothstep(1.0, 0.7, abs(vUv.x)) * (0.35 + 0.5 * n) * on; if (a < 0.02) discard; gl_FragColor = vec4(mix(bCol, bHi, n), a);${OUT}}`)), 1);
  part(rig, new THREE.Points(geo('mBeamP', () => points(46, 491, { aA: (i, R) => [R(), R() * 2 - 1, R(), 0.6 + R() * 0.8] })), mat(rig.U, { dCol: '#ff62b0', dHi: '#fff4fb' }, EMIT + `
attribute vec4 aA; varying float vA; void main(){ ${on} float k = fract(uT * 2.2 + aA.z); vA = on * (1.0 - k) * smoothstep(0.0, 0.1, k); emitPt(vec3(aA.y * (0.15 + k * 0.9), 1.0 + (aA.w - 0.9) * k * 2.4, min(1.0, aA.x + k * 0.12) * uX), 0.20 * aA.w, 60.0); }`, `
varying float vA; void main(){ float d = length(gl_PointCoord * 2.0 - 1.0), a = smoothstep(1.0, 0.4, d) * vA; if (a < 0.02) discard; gl_FragColor = vec4(mix(dCol, dHi, smoothstep(0.7, 0.2, d)), a);${OUT}}`)), 5);
} };

// 稀有／傳說裝備躺在地上（tier 1＝傳說）
const FOREVER = [9e4, 9.1e4], W2 = () => ({ wCol: T0.gCol, wHi: T0.gHi }), P2 = () => ({ pCol: T0.gCol, pHi: T0.gHi });
const glowSet = (rig, th) => { const t = TH(rig, th); PAL(rig, { wCol: t.gCol, wHi: t.gHi, pCol: t.gCol, pHi: t.gHi }); };
DEFS.lBeam = { late: 1, dur: 9999, build(rig) {
  kGround(rig, G3, { scorch: 0, crack: 0, rune: 1, waves: 0, hot: 0, fade: FOREVER, spin: 0.9, fill: 1.4 });
  rig.pl = kPillar(rig, P2(), { t1: 9e4, tin: 0.35, w: 0.42, h: 8, op: 0.9 });
  kDots(rig, 'lBeamD', D2, { n: 34, seed: 501, mode: 'rise', loop: 1, end: 9e4, size: 0.17, r0: 0.1, spd: 0.75, h: 3.6, life: 1.4, swirl: 2.4 });
  rig.hx = kHelix(rig, 'lBeamH', W2(), { n: 2, t1: 9e4, r: 0.5, h: 2.6, turns: 1.1, spin: 3, w: 0.13, flare: 0.05 });
}, setup(rig, { th, tier }) { glowSet(rig, th); rig.hx.visible = tier > 0; } };
DEFS.lLand = { late: 1, dur: 1.1, build(rig) {
  kGround(rig, G3, { rays: 13, scorch: 0.2, waves: 2, waveR: 1.2, waveT: 0.45, hot: 1.3, fade: [0.5, 1.05] });
  kPillar(rig, P2(), { t1: 0.9, tout: 0.5, w: 0.7, h: 10, op: 0.95 });
  kChunks(rig, 'lLdCh', S3, { n: 24, seed: 511, size: [0.08, 0.24], spd: 1.1, up: 8, life: 0.9 });
  kDots(rig, 'lLdDt', D2, { n: 54, seed: 512, size: 0.24, spd: 1.2, up: 8, life: 0.9 });
}, setup(rig, { th }) { glowSet(rig, th); } };
// 升級、撿到傳說、強化成功共用：光帶繞身往上（tier 1＝加光柱與法陣、2＝再加碎光）
DEFS.gUp = { late: 1, dur: 1.7, build(rig) {
  kGround(rig, G3, { scorch: 0, crack: 0, waves: 2, waveR: 1.2, waveT: 0.5, hot: 1.0, fade: [0.8, 1.4] });
  rig.rn = kGround(rig, G3, { scorch: 0, crack: 0, rune: 1, waves: 0, hot: 0, fade: [1.0, 1.6], spin: 1.6, fill: 1.2 });
  kHelix(rig, 'gUpHx', W2(), { n: 3, t1: 1.45, r: 0.52, h: 3.4, turns: 1.5, spin: 6, w: 0.22, flare: 0.12 });
  kDots(rig, 'gUpDt', D2, { n: 44, seed: 521, mode: 'rise', size: 0.22, r0: 0.1, spd: 0.7, h: 3.6, life: 1.1, swirl: 1.6 });
  rig.pl = kPillar(rig, P2(), { t0: 0.1, t1: 1.4, tout: 0.7, w: 0.62, h: 9, op: 0.75, back: 0.8 }, 1);
  rig.ch = kDots(rig, 'gUpBu', D2, { n: 50, seed: 522, t0: 0.15, size: 0.26, spd: 1.5, up: 9, life: 1.0 });
}, setup(rig, { th, tier }) { glowSet(rig, th); rig.rn.visible = rig.pl.visible = tier > 0; rig.ch.visible = tier > 1; } };
DEFS.enNo = { late: 1, dur: 0.9, build(rig) {   // 強化失敗
  kPuffs(rig, 'enNoPf', { kLo: '#6a6678', kHi: '#c8c4d6' }, { n: 16, seed: 531, r0: 0.2, r1: 1.0, size: 1.2, life: 0.7, op: 0.7, rise: 1.6 });
  kChunks(rig, 'enNoCh', { sLo: '#4a4658', sMid: '#8a86a0', sHi: '#d8d4e8' }, { n: 14, seed: 532, size: [0.06, 0.18], spd: 0.8, up: 5, life: 0.7, bounce: 1 });
} };
// 武器 +9 以上：腳邊往上飄的光點與流動光圈（tier 1＝+12，再加法陣）
DEFS.gAura = { late: 1, dur: 9999, build(rig) {
  part(rig, new THREE.Mesh(planeGeo(), mat(rig.U, G3, `
varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP.x * uR, 0.06, vP.y * uR, 1.0); }`, NOISE + `
varying vec2 vP; void main(){ float r = length(vP), a = atan(vP.y, vP.x), n = fbm(vec2(cos(a), sin(a)) * 1.8 + vec2(uT * 0.5, r * 3.0 - uT * 0.9)), b = smoothstep(0.30, 0.0, abs(r - 0.70 - (n - 0.5) * 0.34)) * (0.35 + n), al = b * smoothstep(0.0, 0.5, uT) * smoothstep(1.0, 0.88, r) * 0.8; if (al < 0.02) discard; gl_FragColor = vec4(mix(gCol, gHi, smoothstep(0.5, 1.0, b)), al);${OUT}}`)), 1);
  rig.rn = kGround(rig, G3, { scorch: 0, crack: 0, rune: 1, waves: 0, hot: 0, fade: FOREVER, spin: 0.6, fill: 0.7, mul: 0.86 });
  kDots(rig, 'gAuraD', D2, { n: 18, seed: 541, mode: 'rise', loop: 1, end: 9e4, size: 0.13, r0: 0.35, spd: 0.45, h: 2.2, life: 1.6, swirl: 1.4 });
}, setup(rig, { th, tier }) { TH(rig, th); rig.rn.visible = tier > 0; } };
