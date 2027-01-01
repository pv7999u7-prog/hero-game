// Boss 立體特效：命中能量牆、實體碎片、局部光暈、大絕招光柱與收尾爆發、身上環繞氣場（只有畫面，不影響判定；形狀完全照命中範圍，不會提早洩漏）
import * as THREE from 'three';

// wall：0 火舌 1 水晶尖牆 2 水幕 3 沙霧 4 刃光　deb：碎片形狀
const LUX = {
  general: { wall: 0, deb: 'bone', c: ['#6c5cff', '#b8e8ff', '#1b0f4d', '#38c8ff'], d: ['#efe6cc', '#8f86c8'] },
  slimeKing: { wall: 2, deb: 'drop', c: ['#00a8f0', '#a8f4ff', '#073a78', '#2ee0ff'], d: ['#35c4ff', '#0a72c8'] },
  grassKing: { wall: 3, deb: 'leaf', c: ['#2eb82e', '#c4ff68', '#0d4214', '#8ef030'], d: ['#6fdc3c', '#1f7a24'] },
  beeCaptain: { wall: 4, deb: 'hex', c: ['#f09e00', '#ffe45e', '#522200', '#8ce018'], d: ['#ffc02a', '#a85a00'] },
  treeGuard: { wall: 1, deb: 'crystal', c: ['#f0445a', '#ffc0a0', '#4a0a1c', '#ff8a4a'], d: ['#ff5a66', '#a8183a'] },
  queenTree: { wall: 2, deb: 'hex', c: ['#f59c0a', '#ffe478', '#662b04', '#ff5298'], d: ['#ffb428', '#b85c08'] },
  skMage: { wall: 0, deb: 'crystal', c: ['#9220ff', '#f28eff', '#140328', '#d45cff'], d: ['#c060ff', '#4c128c'] },
  rockScorpion: { wall: 3, deb: 'rock', c: ['#cf7d20', '#ffd268', '#471e05', '#f0a630'], d: ['#a87a4c', '#5c3a1c'] },
  hourglassLord: { wall: 3, deb: 'rock', c: ['#f2b01e', '#ffe878', '#542c04', '#30d8cc'], d: ['#e8b84c', '#8a5c14'] },
  iceWolf: { wall: 1, deb: 'crystal', c: ['#18b4f4', '#a8f2ff', '#062052', '#4ce0ff'], d: ['#9ceaff', '#2a86d0'] },
  snowman: { wall: 3, deb: 'snow', c: ['#1a76d4', '#a8ecff', '#072459', '#5cc8ff'], d: ['#eef8ff', '#8ab8e0'] },
  frostColossus: { wall: 1, deb: 'crystal', c: ['#0f86de', '#9cf0ff', '#051c4c', '#38ccff'], d: ['#7cd8ff', '#1a68b8'] },
  darkLord: { wall: 4, deb: 'blade', c: ['#c40e36', '#ff8098', '#14020d', '#ff2854'], d: ['#e02850', '#4a0a1c'] },
  twinSun: { wall: 0, deb: 'crystal', c: ['#ff7200', '#ffe468', '#681000', '#ffb818'], d: ['#ffb020', '#c84a00'] },
  twinMoon: { wall: 4, deb: 'crystal', c: ['#527eff', '#c4dcff', '#0e1754', '#94b8ff'], d: ['#a8c4ff', '#3a54b8'] },
  dragon: { wall: 0, deb: 'rock', c: ['#ff4a12', '#ffd254', '#4a0804', '#ff9c1a'], d: ['#8a3a24', '#3a1410'], ember: true },
};

const NOISE = `
float h1(float n){ return fract(sin(n) * 43758.5453); }
float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float nz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1.0, 0.0)), f.x), mix(hh(i + vec2(0.0, 1.0)), hh(i + vec2(1.0, 1.0)), f.x), f.y); }
float fb(vec2 p){ return nz(p) * 0.6 + nz(p * 2.1 + 3.7) * 0.28 + nz(p * 4.3 + 7.1) * 0.12; }`;
const cols = () => ({ uC: { value: new THREE.Color() }, uH: { value: new THREE.Color() }, uD: { value: new THREE.Color() }, uA: { value: new THREE.Color() } });
const setCols = (U, c) => { U.uC.value.set(c[0]); U.uH.value.set(c[1]); U.uD.value.set(c[2]); U.uA.value.set(c[3]); };
const OUT = (ad) => `gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * al, al * (1.0 - ${ad}));`;

// 1. 能量牆：圓＝往外推的環形牆、扇形＝弧形牆、直線＝兩側竄出去的牆。uv.x 沿牆、uv.y 高度
const wallMat = (BL) => new THREE.ShaderMaterial({ ...BL, side: THREE.DoubleSide,
  uniforms: { uK: { value: 0 }, uT: { value: 0 }, uMode: { value: 0 }, uP: { value: new THREE.Vector4(4, 0, 0, 2) }, uStyle: { value: 0 }, uOp: { value: 1 }, uRep: { value: 10 }, ...cols() },
  vertexShader: `uniform float uK, uMode; uniform vec4 uP; varying vec2 vU; varying float vCut;
void main(){ vU = uv; vCut = 1.0; float e = 1.0 - pow(1.0 - min(1.0, uK * 1.55), 3.0), h = uP.w * (0.35 + 0.65 * sin(min(1.0, uK * 1.25) * 2.2)) * uv.y; vec3 p;
  if (uMode < 1.5) { float a = uMode < 0.5 ? uv.x * 6.2831853 : (uv.x - 0.5) * uP.y, r = mix(max(uP.z, uP.x * 0.3), uP.x, e) + uv.y * uv.y * 0.5; p = vec3(sin(a) * r, h, cos(a) * r); }
  else { float s = uv.x < 0.5 ? -1.0 : 1.0, z = fract(uv.x * 1.9999); vCut = step(z, e * 1.02); vU.x = z * 2.0 + s; p = vec3(s * (uP.y * 0.5 + uv.y * uv.y * 0.35), h * (0.6 + 0.4 * sin(z * 9.0 + s)), z * uP.x); }
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
  fragmentShader: NOISE + `uniform float uK, uT, uStyle, uOp, uRep, uMode; uniform vec3 uC, uH, uD, uA; varying vec2 vU; varying float vCut;
void main(){ if (vCut < 0.5 || (uMode > 1.5 && (vU.x > -1.0 + 1.98 && vU.x < 1.0))) discard;
  float u = vU.x * uRep, v = vU.y, t = uT, al = 0.0, hot = 0.0;
  if (uStyle < 0.5) { float n = fb(vec2(u * 1.1, v * 2.2 - t * 3.4)), n2 = fb(vec2(u * 2.6 + 9.0, v * 3.6 - t * 5.0)); float f = (n * 0.72 + n2 * 0.42) * (1.28 - v * 1.15); al = smoothstep(0.26, 0.50, f); hot = smoothstep(0.50, 0.86, f); }
  else if (uStyle < 1.5) { for (int i = 0; i < 2; i++) { float fi = float(i), uu = u * (0.62 + fi * 0.43) + fi * 0.37, c = floor(uu), q = fract(uu) - 0.5 + (h1(c + fi * 31.0) - 0.5) * 0.34 * v, hi = (0.38 + 0.62 * h1(c * 7.13 + fi * 3.0)) * (1.0 - fi * 0.36), w = 0.5 * (1.0 - v / hi), a1 = smoothstep(0.0, 0.035, w - abs(q)); float face = step(q, 0.04 * sin(v * 9.0 + c)); hot = mix(hot, 0.10 + face * 0.42 + 0.35 * v / hi + smoothstep(0.06, 0.0, w - abs(q)) * 0.55, a1); al = max(al, a1); } }
  else if (uStyle < 2.5) { float wv = 0.56 + 0.20 * sin(u * 2.3 + t * 5.0) + 0.14 * sin(u * 5.1 - t * 7.0); al = smoothstep(wv, wv - 0.12, v) * (0.42 + 0.4 * fb(vec2(u * 1.6, v * 2.0 + t * 2.0))); float rim = smoothstep(0.13, 0.0, abs(v - wv + 0.05)); al = max(al, rim * 0.92); hot = rim + smoothstep(0.62, 0.8, fb(vec2(u * 2.0, v * 5.0 - t * 2.4))) * 0.5; }
  else if (uStyle < 3.5) { float n = fb(vec2(u * 1.3 + t * 1.6, v * 2.4 - t * 2.0)); al = smoothstep(0.30, 0.66, n * (1.35 - v * 1.05)) * 0.82; hot = smoothstep(0.62, 0.86, n) * 0.7; }
  else { float s1 = abs(fract(u * 0.55 + v * 0.55 - t * 0.6) - 0.5), s2 = abs(fract(u * 0.9 - v * 0.7 + t * 0.9) - 0.5); float a1 = smoothstep(0.10, 0.0, s1), a2 = smoothstep(0.06, 0.0, s2); al = max(a1, a2 * 0.8) * (1.0 - v * 0.75) + 0.22 * (1.0 - v); hot = a1 * smoothstep(0.05, 0.0, s1) + a2 * 0.4; }
  float fade = smoothstep(0.0, 0.06, uK) * (1.0 - smoothstep(0.52, 1.0, uK)) * (uStyle > 0.5 && uStyle < 1.5 ? 1.0 : 1.0 - smoothstep(0.55, 1.0, v));
  al = clamp(al, 0.0, 1.0) * fade * uOp; if (al < 0.012) discard;
  vec3 col = mix(uD, mix(uC, uA, smoothstep(0.1, 0.7, v)), smoothstep(0.0, 0.35, al / max(0.05, fade * uOp) + hot)); col = mix(col, uH, clamp(hot, 0.0, 1.0) * 0.72);
  ${OUT('(uStyle > 0.5 && uStyle < 1.5 ? 0.10 : 0.34)')} }` });

// 2. 實體碎片：GPU 拋物線＋翻滾＋彈地，不透明、有明暗面
const GEO = {
  crystal: () => new THREE.OctahedronGeometry(0.5, 0).scale(0.42, 1.15, 0.42),
  rock: () => new THREE.DodecahedronGeometry(0.46, 0).scale(1, 0.78, 0.9),
  snow: () => new THREE.IcosahedronGeometry(0.42, 1),
  drop: () => new THREE.IcosahedronGeometry(0.36, 1).scale(0.85, 1.15, 0.85),
  hex: () => new THREE.CylinderGeometry(0.46, 0.46, 0.14, 6),
  blade: () => new THREE.OctahedronGeometry(0.5, 0).scale(0.20, 1.5, 0.10),
  leaf: () => new THREE.OctahedronGeometry(0.5, 0).scale(0.46, 0.95, 0.07),
  bone: () => { const g = new THREE.CapsuleGeometry(0.11, 0.7, 2, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i)) > 0.34) p.setXYZ(i, p.getX(i) * 2.0, p.getY(i) * 1.06, p.getZ(i) * 1.5); g.computeVertexNormals(); return g; },
};
const debMat = () => new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uLife: { value: 1 }, uG: { value: 13 }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uRim: { value: new THREE.Color() }, uGlow: { value: 0 } },
  vertexShader: `attribute vec3 aP, aV; attribute vec4 aR; uniform float uT, uLife, uG; varying vec3 vN, vW; varying float vS;
mat3 rx(vec3 a, float g){ float c = cos(g), s = sin(g), o = 1.0 - c; return mat3(o*a.x*a.x+c, o*a.x*a.y+a.z*s, o*a.z*a.x-a.y*s, o*a.x*a.y-a.z*s, o*a.y*a.y+c, o*a.y*a.z+a.x*s, o*a.z*a.x+a.y*s, o*a.y*a.z-a.x*s, o*a.z*a.z+c); }
void main(){ float t = max(0.0, uT - aR.w * 0.07), T0 = 2.0 * aV.y / uG, y, gr = 1.0, tt = t;
  if (t < T0) y = aV.y * t - 0.5 * uG * t * t; else { float b = t - T0, v2 = aV.y * 0.32, T1 = 2.0 * v2 / uG; y = b < T1 ? v2 * b - 0.5 * uG * b * b : 0.0; tt = T0 + min(b, T1) * 0.45; gr = 0.0; }
  float k = uT / uLife, sc = aR.x * smoothstep(0.0, 0.08, k) * (1.0 - smoothstep(0.72, 1.0, k));
  mat3 m = rx(normalize(vec3(aR.y - 0.5, aR.z - 0.5, aR.w - 0.5) + 0.001), (aR.y * 9.0 + 5.0) * tt + aR.z * 6.28);
  vec3 p = m * position * sc + aP + vec3(aV.x * tt, max(0.10, y) + 0.12, aV.z * tt); vN = normalize(mat3(modelMatrix) * (m * normal)); vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vS = aR.z; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform vec3 uC1, uC2, uRim; uniform float uGlow; varying vec3 vN, vW; varying float vS;
void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW); float l = dot(n, normalize(vec3(0.45, 0.85, 0.35))) * 0.5 + 0.5, f = pow(1.0 - abs(dot(n, v)), 2.2);
  vec3 c = mix(uC2, uC1, smoothstep(0.18, 0.80, l) * (0.8 + 0.2 * vS)); c += uRim * (f * 0.75 + uGlow * (1.0 - l) * 0.6); gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}` });

// 3. 局部光暈（帶主題色，不是白閃）
const flareMat = (BL) => new THREE.ShaderMaterial({ ...BL, depthTest: false,
  uniforms: { uK: { value: 0 }, uR: { value: 3 }, uOp: { value: 0.6 }, ...cols() },
  vertexShader: `uniform float uR, uK; varying vec2 vU; void main(){ vU = uv * 2.0 - 1.0; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy * uR * (0.55 + 0.6 * sqrt(uK)); gl_Position = projectionMatrix * c; }`,
  fragmentShader: NOISE + `uniform float uK, uOp; uniform vec3 uC, uH, uD, uA; varying vec2 vU;
void main(){ float r = length(vU), a = atan(vU.y, vU.x); if (r > 1.0) discard; float ray = 0.55 + 0.45 * nz(vec2(a * 3.2, uK * 2.0)) ; float g = pow(1.0 - r, 2.1) * ray, rg = smoothstep(0.10, 0.0, abs(r - 0.25 - uK * 0.66)) * 0.55;
  float al = clamp(g * (1.0 - uK) + rg * (1.0 - uK), 0.0, 1.0) * uOp; if (al < 0.01) discard; vec3 col = mix(uC, mix(uA, uH, 0.45), smoothstep(0.35, 0.95, g)); ${OUT('0.62')} }` });

// 4. 大絕招光柱：法陣外圈立起來、越來越高，最後收束
const beamMat = (BL) => new THREE.ShaderMaterial({ ...BL, side: THREE.DoubleSide,
  uniforms: { uT: { value: 0 }, uDur: { value: 2 }, uR: { value: 5 }, uH2: { value: 6 }, uStyle: { value: 0 }, ...cols() },
  vertexShader: `attribute vec2 aB; uniform float uT, uDur, uR, uH2; varying vec2 vU; varying float vI;
void main(){ vU = uv; vI = aB.y; float k = uT / uDur, g = smoothstep(aB.y * 0.45, aB.y * 0.45 + 0.28, k), cv = smoothstep(uDur - 0.28, uDur, uT), a = aB.x + uT * 0.55, r = uR * mix(1.0, 0.16, cv * cv);
  vec3 p = vec3(sin(a) * r, 0.0, cos(a) * r) + vec3(position.x * (0.30 + 0.22 * (1.0 - uv.y)), uv.y * uH2 * g * (0.8 + 0.4 * aB.y), position.z * (0.30 + 0.22 * (1.0 - uv.y))); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
  fragmentShader: NOISE + `uniform float uT, uDur; uniform vec3 uC, uH, uD, uA; varying vec2 vU; varying float vI;
void main(){ float n = fb(vec2(vU.x * 7.0 + vI * 20.0, vU.y * 4.0 - uT * 2.8)), a = pow(1.0 - vU.y, 1.25) * (0.35 + 0.85 * n), al = clamp(a, 0.0, 1.0) * smoothstep(0.0, 0.12, uT) * 0.85; if (al < 0.01) discard; vec3 col = mix(uC, uA, vU.y); col = mix(col, uH, smoothstep(0.55, 0.95, n) * (1.0 - vU.y) * 0.8); ${OUT('0.55')} }` });

// 5. 氣場：沿著 Boss 身體盤旋上升的光絲與光點（緊貼身體，不是攻擊範圍）
const auraMat = (BL, tex) => new THREE.ShaderMaterial({ ...BL,
  uniforms: { uT: { value: 0 }, uR: { value: 1.6 }, uHt: { value: 4 }, uOp: { value: 1 }, uPix: { value: 600 }, uTex: { value: tex }, ...cols() },
  vertexShader: `attribute vec4 aS; uniform float uT, uR, uHt, uPix; varying float vL, vS;
void main(){ float l = fract(aS.x + uT * (0.22 + aS.y * 0.20)), band = floor(aS.w * 3.0), a = (band / 3.0 + l * 0.9) * 6.2831853 + uT * 0.9 + (aS.z - 0.5) * 0.55, r = uR * (1.0 - l * 0.28) * (0.94 + 0.14 * aS.z); vL = l; vS = aS.z;
  vec4 mv = modelViewMatrix * vec4(sin(a) * r, 0.15 + l * uHt, cos(a) * r, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = (0.34 + 0.56 * aS.y * aS.y) * sin(l * 3.1416) * uPix / -mv.z; }`,
  fragmentShader: `uniform sampler2D uTex; uniform float uOp; uniform vec3 uC, uH, uD, uA; varying float vL, vS;
void main(){ float m = texture2D(uTex, gl_PointCoord).a, al = m * uOp * 0.9; if (al < 0.01) discard; vec3 col = mix(mix(uC, uA, vS), uH, smoothstep(0.55, 1.0, m) * 0.6); ${OUT('0.5')} }` });

export default function installLuxe(api, low) {
  const TAU = Math.PI * 2, rnd = Math.random, live = { wall: 0, deb: 0, flare: 0 };
  const hold = (k, max, sec) => { if (live[k] >= max) return false; live[k]++; setTimeout(() => { live[k]--; }, sec * 1000); return true; };
  const inst = (base, n, attrs) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of ['position', 'normal', 'uv']) if (base.attributes[k]) g.setAttribute(k, base.attributes[k]); for (const [k, [a, sz]] of Object.entries(attrs)) g.setAttribute(k, new THREE.InstancedBufferAttribute(a, sz)); g.instanceCount = n; return g; };
  const wallGeo = () => new THREE.PlaneGeometry(1, 1, low() ? 40 : 72, 3);
  for (const m of [wallMat(api.BL), debMat(), flareMat(api.BL), beamMat(api.BL), auraMat(api.BL, null)]) api.keep(m);

  function wall(L, s, dur, H, op = 1) {
    if (!hold('wall', low() ? 2 : 6, dur)) return;
    const m = wallMat(api.BL), U = m.uniforms; setCols(U, L.c); U.uMode.value = s.mode; U.uStyle.value = L.wall; U.uOp.value = op;
    U.uP.value.set(s.mode === 2 ? s.L : s.R, s.mode === 2 ? s.W : s.arc, s.rIn || 0, H); U.uRep.value = s.mode === 2 ? Math.max(4, s.L * 0.9) : Math.max(8, Math.round(s.R * (s.mode ? s.arc : TAU) * 0.72));
    const o = new THREE.Mesh(wallGeo(), m); o.frustumCulled = false; o.position.set(s.x, 0.05, s.z); o.rotation.y = s.rot || 0; o.renderOrder = 3;
    api.addFx(o, dur, (_, k) => { U.uK.value = k; U.uT.value = k * dur; });
  }
  function debris(L, s, n, pow = 1) {
    if (low()) n = Math.ceil(n * 0.5); const life = 1.15 + 0.25 * pow; if (n < 3 || !hold('deb', low() ? 3 : 8, life)) return;
    const P = new Float32Array(n * 3), V = new Float32Array(n * 3), R = new Float32Array(n * 4), flat = L.deb === 'leaf' || L.deb === 'snow';
    for (let i = 0; i < n; i++) {
      let x, z, dx, dz;
      if (s.mode === 2) { const q = rnd() * s.L, side = rnd() < 0.5 ? -1 : 1; x = side * s.W * (0.25 + rnd() * 0.25); z = q; dx = side; dz = (rnd() - 0.3) * 0.8; }
      else { const a = s.mode === 1 ? (rnd() - 0.5) * s.arc : rnd() * TAU, r = Math.max(s.rIn || 0, s.R * (0.45 + rnd() * 0.5)); dx = Math.sin(a); dz = Math.cos(a); x = dx * r; z = dz * r; }
      const sp = (0.7 + rnd() * 1.9) * (0.75 + 0.35 * pow); P.set([x, 0, z], i * 3); V.set([dx * sp + (rnd() - 0.5), (3.6 + rnd() * 3.8) * (0.72 + 0.32 * pow), dz * sp + (rnd() - 0.5)], i * 3); R.set([(0.34 + rnd() * rnd() * 0.80) * (0.8 + 0.3 * pow), rnd(), rnd(), rnd()], i * 4);
    }
    const m = debMat(), U = m.uniforms; U.uLife.value = life; U.uG.value = flat ? 7.5 : 13; U.uC1.value.set(L.d[0]); U.uC2.value.set(L.d[1]); U.uRim.value.set(L.c[L.ember ? 0 : 1]); U.uGlow.value = L.ember ? 1.2 : L.deb === 'crystal' || L.deb === 'blade' ? 0.45 : 0.1;
    const o = new THREE.Mesh(inst((GEO[L.deb] || GEO.rock)(), n, { aP: [P, 3], aV: [V, 3], aR: [R, 4] }), m); o.frustumCulled = false; o.position.set(s.x, 0, s.z); o.rotation.y = s.rot || 0;
    api.addFx(o, life, (_, k) => { U.uT.value = k * life; });
  }
  function flare(L, x, y, z, R, dur = 0.42, op = 0.55) {
    if (!hold('flare', low() ? 2 : 5, dur)) return;
    const m = flareMat(api.BL), U = m.uniforms; setCols(U, L.c); U.uR.value = R; U.uOp.value = op;
    const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.frustumCulled = false; o.position.set(x, y, z); o.renderOrder = 5; api.addFx(o, dur, (_, k) => { U.uK.value = k; });
  }
  function hit(key, s) {
    const L = LUX[key]; if (!L) return; const big = Math.min(1, (s.mode === 2 ? s.L : s.R) / 9), mid = s.mode === 2 ? s.L * 0.45 : s.mode === 1 ? s.R * 0.5 : 0;
    if (!s.small) wall(L, s, 0.92 + 0.28 * big, 2.1 + 1.7 * big, 0.95);
    debris(L, s, s.small ? 6 : Math.round(14 + 20 * big), 0.85 + 0.6 * big);
    flare(L, s.x + Math.sin(s.rot || 0) * mid, 0.9, s.z + Math.cos(s.rot || 0) * mid, s.small ? 1.5 : 2.2 + 2.4 * big, 0.4, s.small ? 0.34 : 0.46);
  }
  function ult(key, x, z, T, R) {
    const L = LUX[key]; if (!L) return; const n = low() ? 6 : 10, B = new Float32Array(n * 2); for (let i = 0; i < n; i++) B.set([i / n * TAU, (i * 0.618) % 1], i * 2);
    const m = beamMat(api.BL), U = m.uniforms; setCols(U, L.c); U.uDur.value = T; U.uR.value = R * 0.96; U.uH2.value = 6.2;
    const o = new THREE.Mesh(inst(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), n, { aB: [B, 2] }), m); o.frustumCulled = false; o.position.set(x, 0.05, z); o.renderOrder = 3; api.addFx(o, T, (_, k) => { U.uT.value = k * T; });
    // 收尾：蓄力結束那一刻，從法陣中心爆開（小範圍、貼著法陣，不代表攻擊範圍）
    let done = false; const tick = new THREE.Object3D(); api.addFx(tick, T + 0.1, (_, k) => { if (done || k * (T + 0.1) < T - 0.04) return; done = true; const s = { mode: 0, x, z, R: R * 0.72, rIn: 0, rot: 0, arc: TAU }; wall(L, s, 1.0, 3.4, 1); debris(L, s, 30, 1.35); flare(L, x, 1.6, z, 5.2, 0.55, 0.55); });
  }
  function aura(key, e, T) {
    const L = LUX[key]; if (!L || !e || !e.pos) return; const n = low() ? 44 : 120, S = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) S[i] = rnd();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 4));
    const m = auraMat(api.BL, api.softTex('glow')), U = m.uniforms; setCols(U, L.c); const r = Math.min(2.6, Math.max(1, e.radius || 1.6)); U.uR.value = r * 1.95; U.uHt.value = r * 3.3;
    const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 4; const t0 = rnd() * 20;
    api.addFx(o, T, (ob, k) => { if (e.alive === false) return false; const t = k * T; ob.visible = !e.hidden; ob.position.set(e.pos.x, e.lift || 0, e.pos.z); U.uT.value = t0 + t * (e.enraged ? 1.7 : 1); U.uPix.value = api.pix(); U.uOp.value = Math.min(1, t / 0.6, (T - t) / 0.6) * (e.enraged ? 1 : 0.78); });
  }
  return { hit, ult, aura, has: (k) => !!LUX[k] };
}
