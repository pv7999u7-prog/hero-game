// 三隻星龍的專屬打法：★1 赤金＝流星與火焰炮、★2 蒼焰＝龍捲風與落雷、★3 暗黑＝熔岩大地與三頭貫穿炮
import * as THREE from 'three';
const TAU = Math.PI * 2, A = 20;   // A＝場地半徑
const PAL = {
  fire: { c: '#ff7a1a', d: '#7a1604', l: '#fff0b0', m: '#ffb03a', smoke: '#5a3a30' },
  blue: { c: '#2f9bff', d: '#0f2f8a', l: '#eafcff', m: '#6fd6ff', smoke: '#44588c' },
  dark: { c: '#a63cff', d: '#1c0c3a', l: '#ffd6ff', m: '#ff4a8a', smoke: '#2c2140' },
};
const LAVA = { fire: PAL.fire, blue: PAL.blue, dark: { c: '#ff5a14', d: '#24081c', l: '#ffb84a', m: '#ff8a2a' } };   // 暗黑龍的地面是真的岩漿色
const pal = (o, e) => PAL[(o && o.fl) || (e && e.flame)] || PAL.fire;
const NOISE = `
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p){ return ns(p) * 0.6 + ns(p * 2.3 + 7.0) * 0.3 + ns(p * 5.1) * 0.1; }`;
// 熔岩地面：深色岩殼＋發亮裂縫；uIs＝安全島（x, z, 半徑）
const lavaMat = (P, isles = []) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { uT: { value: 0 }, uOp: { value: 0 }, uStrip: { value: 0 }, uVn: { value: 0 }, uV: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3()) }, uC: { value: new THREE.Color(P.c) }, uD: { value: new THREE.Color(P.d) }, uL: { value: new THREE.Color(P.l) }, uIs: { value: [0, 1, 2, 3].map(i => new THREE.Vector3(...(isles[i] || [0, 0, 0]))) } },
  vertexShader: 'varying vec3 vW; varying vec2 vU; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: NOISE + `
uniform float uT, uOp, uStrip; uniform int uVn; uniform vec3 uC, uD, uL, uIs[4], uV[6]; varying vec3 vW; varying vec2 vU;
void main(){
  vec2 p = vW.xz * 0.34; float a = 1.0, rim = 0.0;
  for (int i = 0; i < 4; i++) if (uIs[i].z > 0.1) { float d = distance(vW.xz, uIs[i].xy) + (fb(vW.xz * 1.3) - 0.5) * 0.5; a *= smoothstep(uIs[i].z - 0.05, uIs[i].z + 0.12, d); rim = max(rim, 1.0 - smoothstep(0.0, 0.9, d - uIs[i].z)); }
  if (uVn > 0) { float s = -99.0; for (int i = 0; i < 6; i++) if (i < uVn) s = max(s, uV[i].z - distance(vW.xz, uV[i].xy)); s += (fb(vW.xz * 0.9) - 0.5) * 1.0; a *= smoothstep(-0.05, 0.1, s); rim = max(rim, 1.0 - smoothstep(0.0, 0.75, s)); }   // 往外流：最前緣最亮
  if (uStrip > 0.1) { float d = (0.5 - abs(vU.x - 0.5)) * uStrip - fb(vW.xz * 1.6) * 0.55; a *= smoothstep(0.0, 0.12, d); rim = max(rim, 1.0 - smoothstep(0.0, 0.45, d)); }
  vec2 q = p + vec2(fb(p * 1.5 + uT * 0.16), fb(p * 1.5 + 9.0 - uT * 0.13)) * 0.9; float n = fb(q * 1.6 + uT * 0.05), m = fb(q * 3.4 - uT * 0.22), crust = smoothstep(0.44, 0.58, n), edge = 1.0 - smoothstep(0.0, 0.07, abs(n - 0.51));
  vec3 hotc = mix(uC, uL, smoothstep(0.45, 0.8, m) * 0.75 + 0.1), rock = uD * (0.5 + 0.9 * m); float pulse = 0.86 + 0.14 * sin(uT * 4.0 + n * 12.0);
  vec3 col = mix(hotc * pulse, rock, crust * 0.94); col = mix(col, uL, edge * 0.55); col = mix(col, uL, rim * 0.7);
  gl_FragColor = vec4(col, a * uOp);
  #include <colorspace_fragment>
}`,
});
export default function install(api) {
  const moves = {}, fx = {}, sets = {}, ults = {}, styles = {};
  const V = (x, z, y = 0) => new THREE.Vector3(x, y, z), en = (P, o) => ({ edge: P.d, ...o });
  const flat = (w, l) => new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2);
  const plist = (s) => String(s || '').split(';').filter(Boolean).map(t => t.split(',').map(Number));
  const pstr = (L) => L.map(t => t.map(v => +v.toFixed(2)).join(',')).join(';');
  const inA = (p, m = 1.5) => { const L = Math.hypot(p.x, p.z), M = A - m; if (L > M) { p.x *= M / L; p.z *= M / L; } return p; };
  // 時間表：start 排好 [秒, 做什麼]，update 依 e.st 執行
  const plan = (e, L) => { e._cq = L.sort((a, b) => a[0] - b[0]); }, run = (e) => { while (e._cq && e._cq.length && e.st >= e._cq[0][0]) e._cq.shift()[1](); };
  const wipe = (e) => { (e._ct || []).forEach(t => { t.dead = true; }); e._ct = []; api.clearTele(e); };
  const tele = (e, ...a) => { const t = api.tele(...a); (e._ct = (e._ct || []).filter(x => !x.dead)).push(t); e.tele ||= t; return t; };
  const begin = (e, anim = 'cast') => { wipe(e); e._once = null; api.anim(e, anim, { loop: false }); };
  const everyone = () => api.players();
  // ---------- 特效（以大量柔邊粒子為主，網格只當底光） ----------
  // 流星：aK＝落點 x, z、落地秒、半徑。約 1/5 是火球、2/5 是拖尾、2/5 是落地爆炸
  api.defSwarm('meteor', `
  float F = 0.78, T = aK.z, R = aK.w; vec3 dir = vec3(-5.5, 15.0, -1.5);
  if (aB.x < 0.2) { float f = (T - uT) / F; vec3 j = vec3(cos(a) * aS.y, (aS.z - 0.5) * 1.6, sin(a) * aS.y) * R * 0.2; p = vec3(aK.x, 0.5, aK.y) + dir * f + j; l = f > 0.0 && f < 1.0 ? 0.14 + aS.y * 0.4 : -1.0; sz = R * (0.36 + 0.3 * aB.y); }
  else if (aB.x < 0.6) { float u = aS.y, b = T - F * (1.0 - u), g = (uT - b) / (0.34 + 0.34 * aS.z); p = vec3(aK.x, 0.5, aK.y) + dir * (1.0 - u) + vec3(cos(a), sin(a * 3.0) * 0.5, sin(a)) * R * (0.12 + 0.3 * g); p.y += g * 0.9; l = 0.24 + g * 0.76; if (g < 0.0) l = -1.0; sz = R * (0.5 - 0.22 * g) * (0.6 + 0.7 * aB.y); }
  else { float g = (uT - T) / (0.45 + 0.5 * aS.z), e = 1.0 - (1.0 - g) * (1.0 - g); p = vec3(aK.x + cos(a) * R * (0.25 + 0.8 * aS.y) * e, 0.25 + R * (0.35 + 1.1 * aS.w) * e * (1.0 - 0.55 * g), aK.y + sin(a) * R * (0.25 + 0.8 * aS.y) * e); l = g; sz = R * (0.4 + 0.5 * g) * (0.6 + 0.7 * aB.y); }`);
  api.defSwarm('mrock', `
  float F = 0.78, T = aK.z, R = aK.w, f = (T - uT) / F; vec3 dir = vec3(-5.5, 15.0, -1.5); p = vec3(aK.x, 0.5, aK.y) + dir * f + vec3(cos(a) * aS.y, (aS.z - 0.5), sin(a) * aS.y) * R * 0.13; l = f > 0.0 && f < 1.0 ? 0.1 + 0.3 * aS.w : -1.0; sz = R * (0.3 + 0.14 * aB.y);`);
  api.defSwarm('chunks', `
  float T = aK.z, R = aK.w, g = (uT - T) / 0.75; p = vec3(aK.x + cos(a) * R * (0.4 + 0.9 * aS.y) * g, max(0.12, 0.3 + (5.5 + 4.0 * aS.w) * g - 9.5 * g * g), aK.y + sin(a) * R * (0.4 + 0.9 * aS.y) * g); l = g; sz = 0.5 + 0.7 * aB.y;`);
  // 火焰炮：粒子沿 +z 高速噴出並螺旋；中心最亮、外圈成火舌。q1＝寬、長、速度、時間
  api.defSwarm('beam', `
  float W = uQ1.x, L = uQ1.y, D = uQ1.w, k = uT / D, w = smoothstep(0.0, 0.1, k) * (1.0 - smoothstep(0.72, 1.0, k)), z = fract(aB.x + uT * uQ1.z / L * (0.75 + 0.5 * aS.z)) * L, rr = pow(aS.y, 0.75), q = a + z * 0.55 - uT * 9.0;
  float r = rr * W * 0.5 * w * (0.82 + 0.22 * sin(z * 1.7 - uT * 26.0 + a)); p = vec3(cos(q) * r, 1.35 + sin(q) * r * 0.62, z + 0.8); l = w < 0.03 ? -1.0 : 0.02 + rr * 0.66 + 0.12 * k; sz = (0.55 + 0.6 * aB.y) * (0.55 + 0.6 * rr) * W * 0.42 * (0.4 + 0.6 * w);`);
  // 龍捲風：由細到寬的螺旋上升，外圍甩出碎屑。q1＝半徑、高、轉速
  api.defSwarm('tornado', `
  float R = uQ1.x, H = uQ1.y, y = fract(uT / (1.15 + 0.5 * aS.z) + aB.x), out1 = step(0.86, aS.w), r = R * (0.2 + 0.85 * y * y + 0.12 * sin(y * 9.0 - uT * 5.0)) * (0.82 + 0.3 * aS.z) + out1 * R * (0.35 + 0.5 * aS.y), q = a + uT * uQ1.z * (1.35 - 0.6 * y) + y * 5.0;
  p = vec3(cos(q) * r + sin(uT * 3.0 + y * 4.0) * 0.35 * y * R * 0.5, y * H + 0.1, sin(q) * r + cos(uT * 2.6 + y * 3.4) * 0.35 * y * R * 0.5); l = 0.06 + y * 0.86; sz = (0.5 + 0.75 * y) * (0.6 + 0.7 * aB.y) * (1.0 - 0.6 * out1);`);
  // 岩漿：火星慢慢往上飄、岩漿泡噴起。q1＝半徑（或長、寬）、時間、是否長條；q2.x＝高度
  api.defSwarm('ember', `
  float per = 0.9 + 1.1 * aS.z, t = uT / per + aB.x, c = floor(t), g = fract(t), a2 = fract(aS.x + c * 0.618) * 6.28318, r2 = sqrt(fract(aS.y + c * 0.37)); p = uQ1.w > 0.5 ? vec3((fract(aS.x + c * 0.618) - 0.5) * uQ1.y, 0.0, fract(aS.y + c * 0.37) * uQ1.x) : vec3(cos(a2) * r2 * uQ1.x, 0.0, sin(a2) * r2 * uQ1.x);
  p.y = 0.1 + g * uQ2.x * (0.4 + 0.9 * aS.w); p.x += sin(uT * 3.0 + a) * 0.35 * g; p.z += cos(uT * 2.4 + a) * 0.35 * g; float env = smoothstep(0.0, 0.25, uT) * (1.0 - smoothstep(uQ1.z - 0.5, uQ1.z, uT)); l = env < 0.05 ? -1.0 : g; sz = (0.35 + 0.8 * aB.y * aB.y) * env * (1.0 - 0.5 * g);`);
  // 集氣：從四面八方螺旋吸進來，最後變成一顆光球
  api.defSwarm('gather', `
  float D = uQ1.w, per = 0.55 + 0.3 * aS.z, t = uT / per + aB.x, g = fract(t), k = uT / D; float r = uQ1.x * (1.0 - g) * (1.0 - g) * (0.6 + 0.4 * aS.y); float q = a + g * 3.2; p = vec3(cos(q) * r, mix(0.3 + aS.w * uQ1.y, uQ1.y, g), sin(q) * r); l = k > 0.97 ? -1.0 : 0.95 - g * 0.9; sz = (0.35 + 0.55 * aB.y) * (0.5 + 0.8 * g);`);
  const ringMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uC: { value: new THREE.Color() }, uL: { value: new THREE.Color() }, uK: { value: 0 } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: NOISE + `varying vec2 vU; uniform vec3 uC, uL; uniform float uK; void main(){ float d = length(vU) * 2.0, r = 0.25 + 0.7 * sqrt(uK), n = fb(normalize(vU + 0.0001) * 3.0 + uK * 2.0), w = 0.16 * (1.0 - uK) + 0.05, b = exp(-pow((d - r + (n - 0.5) * 0.12) / w, 2.0)), f = (1.0 - uK) * smoothstep(r, 0.0, d) * 0.35; gl_FragColor = vec4(mix(uC, uL, b * (1.0 - uK)), (b + f) * (1.0 - uK) * smoothstep(1.0, 0.92, d));
  #include <colorspace_fragment>
}` });
  api.keep(ringMat()); api.keep(lavaMat(PAL.fire));
  api.defSwarm('dash', `
  float D = uQ1.w, L = uQ1.y, z = aB.x, b = z * D, g = (uT - b) / (0.45 + 0.4 * aS.z), r = uQ1.x * (0.25 + 0.5 * aS.y) * (1.0 + 0.5 * g); p = vec3(cos(a) * r, 1.1 + sin(a) * r * 0.7 + g * 0.9, z * L - 0.6 * g); l = g < 0.0 ? -1.0 : 0.08 + 0.92 * g; sz = uQ1.x * (0.36 + 0.26 * g) * (0.6 + 0.7 * aB.y);`);
  const wave = (x, z, R, P, dur = 0.55) => { const m = ringMat(), g = new THREE.Mesh(new THREE.PlaneGeometry(R * 2.5, R * 2.5).rotateX(-Math.PI / 2), m); m.uniforms.uC.value.set(P.c); m.uniforms.uL.value.set(P.l); g.position.set(x, 0.1, z); g.renderOrder = 2; api.addFx(g, dur, (_, k) => { m.uniforms.uK.value = k; }); };
  const hot = (P, o = {}) => ({ col: P.c, hot: P.l, cool: P.d, ...o });
  fx.c_charge = (at, o, e) => { const P = pal(o, e), d = o.dur || 1, R = o.R || 6;
    api.swarm(V(at.x, at.z), hot(P, { key: 'gather', n: 150, q1: [R, 3.4, 0, d], size: 0.95, dur: d, shape: 'dot' })); api.swarm(V(at.x, at.z), hot(P, { key: 'gather', n: 50, q1: [R * 1.1, 2.6, 0, d], size: 1.7, dur: d, shape: 'flame' })); wave(at.x, at.z, R * 0.6, P, d); };
  fx.c_meteors = (at, o, e) => { const P = pal(o, e), L = plist(o.pts), n = L.length; if (!n) return; const ex = new Float32Array(L.flat()), end = Math.max(...L.map(t => t[2])) + 1, O = V(0, 0);
    api.swarm(O, hot(P, { key: 'meteor', n: n * 64, extra: ex, size: 1.3, dur: end, shape: 'flame', order: 3, hot: P.m, add: 0.38 })); api.swarm(O, { key: 'mrock', n: n * 6, extra: ex, size: 1, dur: end, shape: 'chip', col: P.smoke, hot: P.c, cool: P.d, order: 4 }); api.swarm(O, { key: 'chunks', n: n * 7, extra: ex, size: 0.6, dur: end, shape: 'chip', col: P.smoke, hot: P.m, cool: P.d });
    const hit = new Set(), g = new THREE.Group(); api.addFx(g, end, (_, k) => { L.forEach(([x, z, T, R], i) => { if (k * end >= T && !hit.has(i)) { hit.add(i); wave(x, z, R, P); if (n < 4 || i % 3 === 0) api.emit(V(x, z, 0.3), { shape: 'smoke', col: P.smoke, edge: P.d, path: 'burst', n: 7, life: 1.1, R: R * 0.8, H: 2.6, size: 1.2, op: 0.55 }); } }); }); };
  const coreMat = (P) => { const m = new THREE.ShaderMaterial({ ...api.BL, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uW: { value: 0 }, uL: { value: 1 }, uC: { value: new THREE.Color(P.c) }, uH: { value: new THREE.Color(P.l) } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: NOISE + `varying vec2 vU; uniform float uT, uW, uL; uniform vec3 uC, uH; void main(){ float n = fb(vec2(vU.x * 7.0, vU.y * uL * 0.5 - uT * 13.0)), d = abs(vU.x - 0.5) * 2.0 / max(0.02, uW), e = d + (n - 0.5) * 0.55, a = smoothstep(1.0, 0.25, e), h = smoothstep(0.55, 0.05, e); a *= smoothstep(0.0, 0.02, 1.0 - vU.y) ; gl_FragColor = vec4(mix(uC, uH, h), 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * 0.55); }` }); return m; };
  api.keep(coreMat(PAL.fire));
  fx.c_beam = (at, o, e) => { const P = pal(o, e), W = o.W || 4, L = o.L || 40, d = o.dur || 0.7, rot = o.ang || 0, g = new THREE.Group(); g.position.set(at.x, 0, at.z); g.rotation.y = rot;
    const m = coreMat(P); m.uniforms.uL.value = L; for (const [y, tilt] of [[0.12, 0], [1.35, 0], [1.35, Math.PI / 2]]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(W * (y < 1 ? 1.25 : 0.95), L).rotateX(-Math.PI / 2).rotateZ(tilt).translate(0, y, L / 2 + 0.8), m); q.renderOrder = 2; g.add(q); }
    api.addFx(g, d, (_, k) => { m.uniforms.uT.value = k * d; m.uniforms.uW.value = Math.min(1, k / 0.1) * (k > 0.72 ? (1 - k) / 0.28 : 1); });
    api.swarm(V(at.x, at.z), hot(P, { key: 'beam', n: 340, q1: [W * 1.12, L, 48, d], rot, size: 1.15, dur: d, shape: 'flame', order: 3 }));
    api.emit(V(at.x, at.z, 0.2), { shape: 'smoke', col: P.smoke, edge: P.d, path: 'line', n: 30, life: 0.9, stag: d * 0.4, L, W: W * 1.1, H: 1.7, rot, size: 1.1, op: 0.5 }); api.emit(V(at.x, at.z, 0.2), { shape: 'dot', col: P.m, edge: P.c, path: 'line', n: 44, life: 0.8, stag: d * 0.5, L, W: W * 1.3, H: 2.6, rot, size: 0.26 }); };
  const twPos = (o, t, out) => (o.mode ? out.set(Math.sin(o.a0 + o.w * t) * o.r, 0, Math.cos(o.a0 + o.w * t) * o.r) : out.set(o.x0 + o.vx * t, 0, o.z0 + o.vz * t));
  fx.c_tornado = (at, o, e) => { const P = pal(o, e), d = o.dur || 3, R = o.R || 2, p = V(0, 0), fade = (t) => Math.min(1, t / 0.35, (d - t) / 0.4), go = (op) => (g, t, U) => { twPos(o, t, p); g.position.x = p.x; g.position.z = p.z; U.uOp.value = op * Math.max(0, fade(t)); };
    { const pr = []; for (let i = 0; i <= 16; i++) { const h = i / 16; pr.push(new THREE.Vector2(R * (0.2 + 0.92 * h * h), h * 7)); } const fm = funMat(P), f = new THREE.Mesh(new THREE.LatheGeometry(pr, 30), fm); f.renderOrder = 2; api.addFx(f, d, (_, k) => { const t = k * d; twPos(o, t, f.position); fm.uniforms.uT.value = t; fm.uniforms.uOp.value = Math.max(0, fade(t)); }); }
    api.swarm(V(0, 0), { key: 'tornado', n: 120, q1: [R * 1.05, 6.8, 7.5, 0], size: 1.35, dur: d, shape: 'smoke', col: P.c, hot: P.m, cool: P.d, upd: go(0.5), add: 0.12, order: 3 });
    api.swarm(V(0, 0), hot(P, { key: 'tornado', n: 70, q1: [R * 1.08, 6.8, 8.5, 0], size: 0.4, dur: d, shape: 'dot', upd: go(1), order: 4, hot: P.m }));
    api.swarm(V(0, 0), { key: 'tornado', n: 14, q1: [R * 1.35, 4.5, 6, 0], size: 0.55, dur: d, shape: 'chip', col: P.smoke, hot: P.m, cool: P.d, upd: go(1) });
    const m = ringMat(), b = new THREE.Mesh(new THREE.PlaneGeometry(R * 2.6, R * 2.6).rotateX(-Math.PI / 2), m); m.uniforms.uC.value.set(P.c); m.uniforms.uL.value.set(P.l); b.renderOrder = 2; api.addFx(b, d, (_, k) => { const t = k * d; twPos(o, t, b.position); b.position.y = 0.1; m.uniforms.uK.value = 0.5 + 0.12 * Math.sin(t * 9); }); };
  const funMat = (P) => new THREE.ShaderMaterial({ ...api.BL, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uOp: { value: 0 }, uC: { value: new THREE.Color(P.c) }, uH: { value: new THREE.Color(P.m) }, uD: { value: new THREE.Color(P.d) } },
    vertexShader: 'varying vec2 vU; varying float vF; uniform float uT; void main(){ vU = uv; vec3 p = position; p.x += sin(uT * 3.0 + p.y * 0.62) * 0.05 * p.y * 1.6; p.z += cos(uT * 2.6 + p.y * 0.52) * 0.05 * p.y * 1.6; vec4 m = modelViewMatrix * vec4(p, 1.0); vF = abs(dot(normalize(normalMatrix * normal), normalize(-m.xyz))); gl_Position = projectionMatrix * m; }',
    fragmentShader: NOISE + `varying vec2 vU; varying float vF; uniform float uT, uOp; uniform vec3 uC, uH, uD; void main(){ float ang = vU.x * 6.28318 + vU.y * 7.0 - uT * 8.5, n = fb(vec2(cos(ang), sin(ang)) * 2.2 + vec2(vU.y * 5.0 - uT * 1.6, 3.0)), s = smoothstep(0.38, 0.66, n), k = smoothstep(0.62, 0.74, n);
  float a = (0.16 + 0.72 * s) * smoothstep(0.0, 0.45, vF) * smoothstep(0.0, 0.06, vU.y) * smoothstep(1.0, 0.7, vU.y) * uOp; gl_FragColor = vec4(mix(mix(uD, uC, s), uH, k), 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * 0.8); }` });
  api.keep(funMat(PAL.blue));
  const boltMat = (P) => new THREE.ShaderMaterial({ ...api.BL, side: THREE.DoubleSide, uniforms: { uOp: { value: 1 }, uC: { value: new THREE.Color(P.c) }, uH: { value: new THREE.Color(P.l) } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vU; uniform float uOp; uniform vec3 uC, uH; void main(){ float d = abs(vU.x - 0.5) * 2.0, g = exp(-d * d * 7.0), h = smoothstep(0.2, 0.05, d), a = min(1.0, g * 0.7 + h) * uOp * smoothstep(1.0, 0.8, d); gl_FragColor = vec4(mix(uC, uH, h), 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * 0.25); }` });
  api.keep(boltMat(PAL.blue));
  fx.c_bolt = (at, o, e) => { const P = pal(o, e), L = o.L || 40, W = o.W || 3, rot = o.ang || 0, g = new THREE.Group(), m = boltMat(P); g.position.set(at.x, 0, at.z); g.rotation.y = rot;
    const seg = (x, y, x2, y2, z, w) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, Math.hypot(y2 - y, x2 - x) + w * 0.18), m); q.position.set((x + x2) / 2, (y + y2) / 2, z); q.rotation.z = -Math.atan2(x2 - x, y2 - y); g.add(q); };
    for (let i = 0; i < 8; i++) { const z = (i + api.rand(0.2, 0.8)) / 8 * L; let x = api.rand(-W * 0.3, W * 0.3), y = 0; for (let j = 0; j < 5; j++) { const x2 = x + api.rand(-1.1, 1.1), y2 = y + api.rand(1.6, 2.6); seg(x, y, x2, y2, z, 1.25 - j * 0.12); if (j && Math.random() < 0.4) seg(x, y, x + api.rand(-1.8, 1.8), y + 1.4, z + 0.05, 0.6); x = x2; y = y2; } }
    const c = coreMat(P); c.uniforms.uL.value = L; const s = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.1, L).rotateX(-Math.PI / 2).translate(0, 0.09, L / 2), c); s.renderOrder = 2; g.add(s);
    api.addFx(g, 0.5, (_, k) => { m.uniforms.uOp.value = (k < 0.25 || (k > 0.34 && k < 0.5)) ? 1 : Math.max(0, 1 - k) * 0.75; c.uniforms.uT.value = k * 0.5; c.uniforms.uW.value = 1 - k; });
    api.emit(V(at.x, at.z, 0.15), { shape: 'dot', col: P.m, edge: P.c, path: 'line', n: 60, life: 0.65, L, W: W * 1.2, H: 2.1, rot, size: 0.34 }); api.emit(V(at.x, at.z, 0.15), { shape: 'smoke', col: P.smoke, edge: P.d, path: 'line', n: 18, life: 0.9, L, W, H: 1, rot, size: 1.1, op: 0.45 }); };
  fx.c_lava = (at, o, e) => { const P = LAVA[o.fl] || LAVA.fire, d = o.dur || 2.5, mat = lavaMat(P, plist(o.isles)), m = new THREE.Mesh(o.R ? new THREE.CircleGeometry(o.R, 64).rotateX(-Math.PI / 2) : flat(o.W, o.L).translate(0, 0, o.L / 2), mat), rot = o.ang || 0;
    m.position.set(at.x, 0.06, at.z); m.rotation.y = rot; m.renderOrder = 1; mat.uniforms.uStrip.value = o.R ? 0 : o.W; api.addFx(m, d, (_, k) => { const t = k * d; mat.uniforms.uT.value = t; mat.uniforms.uOp.value = 0.97 * Math.min(1, t / 0.22, (d - t) / 0.45); });
    const q1 = o.R ? [o.R, 0, d, 0] : [o.L, o.W, d, 1], sp = V(at.x, at.z), big = !!o.R;
    api.swarm(sp, hot(P, { key: 'ember', n: big ? 230 : 60, q1, q2: [4.2, 0, 0, 0], rot, size: 0.5, dur: d, shape: 'dot', order: 3 })); api.swarm(sp, hot(P, { key: 'ember', n: big ? 90 : 26, q1, q2: [1.7, 0, 0, 0], rot, size: 2.1, dur: d, shape: 'flame', order: 2 }));
    api.swarm(sp, { key: 'ember', n: big ? 40 : 10, q1, q2: [4.5, 0, 0, 0], rot, size: 3, dur: d, shape: 'smoke', col: '#4a3038', hot: P.c, cool: '#1a1016', op: 0.35 }); };
  fx.c_dash = (at, o, e) => { const P = pal(o, e), q = { rot: o.ang || 0, dur: (o.dur || 0.5) + 0.9 }; api.swarm(V(at.x, at.z), hot(P, { key: 'dash', n: 300, q1: [o.W || 2.4, o.L || 12, 0, o.dur || 0.5], size: 1.05, shape: 'flame', add: 0.45, order: 3, ...q })); api.swarm(V(at.x, at.z), hot(P, { key: 'dash', n: 70, q1: [(o.W || 2.4) * 1.3, o.L || 12, 0, o.dur || 0.5], size: 0.24, shape: 'dot', order: 4, ...q })); api.swarm(V(at.x, at.z), { key: 'dash', n: 40, q1: [o.W || 2.4, o.L || 12, 0, o.dur || 0.5], size: 1.2, shape: 'smoke', col: P.smoke, hot: P.d, cool: P.d, op: 0.45, ...q }); };
  fx.c_flow = (at, o, e) => { const P = LAVA[o.fl] || LAVA.fire, L = plist(o.pts), d = o.dur || 4, mat = lavaMat(P), m = new THREE.Mesh(new THREE.CircleGeometry(A + 0.4, 72).rotateX(-Math.PI / 2), mat); m.position.y = 0.06; m.renderOrder = 1; mat.uniforms.uVn.value = L.length;
    api.addFx(m, d, (_, k) => { const t = k * d; mat.uniforms.uT.value = t; mat.uniforms.uOp.value = 0.97 * Math.min(1, t / 0.2, (d - t) / 0.4); L.forEach((q, i) => mat.uniforms.uV.value[i].set(q[0], q[1], flowR(t) * Math.min(1, 0.35 + t / 0.3))); });
    for (const [x, z] of L) { const p = V(x, z, 0.1); wave(x, z, 5.5, P, 0.7); api.emit(p, { shape: 'flame', ...hot(P), path: 'fountain', n: 34, life: 0.95, stag: 0.5, R: 4.6, H: 5.5, size: 1.15 }); api.emit(p, { shape: 'rock', col: '#4a3038', hot: P.c, cool: P.d, path: 'burst', n: 10, life: 0.9, R: 5, H: 5, g: 5, size: 0.5 });
      api.swarm(p, hot(P, { key: 'ember', n: 48, q1: [6.4, 0, d, 0], q2: [4.4, 0, 0, 0], size: 0.5, dur: d, shape: 'dot', order: 3 })); api.swarm(p, hot(P, { key: 'ember', n: 18, q1: [5.6, 0, d, 0], q2: [1.8, 0, 0, 0], size: 2.0, dur: d, shape: 'flame', order: 2 })); } };
  fx.c_slam = (at, o, e) => { const P = pal(o, e), R = o.R || 5, p = V(at.x, at.z, 0.15); wave(at.x, at.z, R, P, 0.7); api.emit(p, { shape: 'flame', ...hot(P), path: 'ring', n: 70, life: 0.75, R, H: 2.2, size: 1.1 }); api.emit(p, { shape: 'smoke', col: P.smoke, edge: P.d, path: 'burst', n: 26, life: 1.2, R: R * 0.95, H: 2, size: 1.5, op: 0.6 }); api.emit(p, { shape: 'rock', col: P.smoke, hot: P.m, cool: P.d, path: 'burst', n: 22, life: 0.8, R: R * 0.9, H: 4, g: 4, size: 0.5 }); };
  fx.c_vanish = (at, o, e) => { const P = pal(o, e), p = V(at.x, at.z, 0.2); api.emit(p, { shape: 'smoke', col: P.d, hot: P.c, cool: '#120818', path: 'swirl', n: 60, life: 0.8, R0: 2.8, R: 0.5, H: 5.2, turn: 1.4, size: 1.6, op: 0.9 }); api.emit(p, { shape: 'dot', ...hot(P), path: 'swirl', n: 36, life: 0.7, R0: 3.2, R: 0.8, H: 5.5, turn: 2, size: 0.42 }); wave(at.x, at.z, 3.2, P, 0.5); };
  // ---------- 共用攻擊 ----------
  const beam = (e, from, ang, mult, W, o = {}) => { api.fx(e, 'c_beam', from, { ang, W, L: 42, dur: o.dur || 0.7, fl: e.flame }); api.sfx('cast_fire'); api.shake(0.3); api.hitRect(e, from, ang, 42, W, mult, { push: 1.2, once: o.once }); };
  const aimed = (e, from) => { const t = e.target || everyone()[0]; return t ? api.ang(from, t.pos) : e.ang; };
  // 流星批次：L＝[x,z,落地秒（從現在算）,半徑]；預警圈跟落地同時結束
  const meteors = (e, L, t0, mult) => { for (const [x, z, T, R] of L) tele(e, V(x, z), R, T); api.fx(e, 'c_meteors', e.pos, { pts: pstr(L), fl: e.flame }); return L.map(([x, z, T, R]) => [t0 + T, () => { api.sfx('boom', 0.5); api.shake(0.12); api.hitCircle(e, V(x, z), R, mult); }]); };
  // 滿場灑點：六角格＋亂數抖動，留 1/3 空位；一定有一顆瞄準玩家
  const fieldPts = (R, gap, keep) => { const L = [], ox = api.rand(0, gap), oz = api.rand(0, gap); for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { const x = (i + (j & 1) * 0.5) * gap + ox - gap / 2 + api.rand(-0.5, 0.5), z = j * gap * 0.87 + oz - gap / 2 + api.rand(-0.5, 0.5); if (Math.hypot(x, z) < A - 0.5 && Math.random() < keep) L.push([x, z]); }
    for (const pl of everyone()) { const q = L.reduce((b, t) => (Math.hypot(t[0] - pl.pos.x, t[1] - pl.pos.z) < Math.hypot(b[0] - pl.pos.x, b[1] - pl.pos.z) ? t : b), L[0]); if (q) { q[0] = pl.pos.x; q[1] = pl.pos.z; } } return L; };
  // 龍捲風：飛完為止都會打人（Boss 可以同時做別的事）
  const tornado = (e, o, mult) => { api.fx(e, 'c_tornado', V(o.x0 || 0, o.z0 || 0), { ...o, fl: e.flame }); const n = Math.floor(o.dur / 0.12), p = V(0, 0); for (let i = 3; i < n; i++) api.later(e, i * 0.12, () => { twPos(o, i * 0.12, p); api.hitCircle(e, p, o.R, mult, { tick: true, push: 0.8 }); }); };
  const lavaStrip = (e, p, ang, L, W, dur, mult) => { api.fx(e, 'c_lava', p, { ang, L, W, dur, fl: e.flame }); for (let t = 0.1; t < dur - 0.3; t += 0.25) api.later(e, t, () => api.hitRect(e, p, ang, L, W, mult, { tick: true })); };
  const fin = (e, enr, a, b) => { wipe(e); e.ghost = false; api.done(e, api.rand(a, b) * enr); };

  // ================= ★1 赤金三頭龍：流星與火焰炮 =================
  moves.c_fireCannon = { warn: 1.05, range: [0, 40], w: 3,   // 貫穿全場的火焰炮，連兩發，第二發重新瞄準
    start(e) { begin(e); const p = e.pos.clone(), a1 = e.ang; e._a = a1; tele(e, p, 0, 1.05, { rect: [42, 4.6], angle: a1 }); api.fx(e, 'c_charge', p, { dur: 1, fl: e.flame });
      plan(e, [[1.05, () => { wipe(e); beam(e, p, a1, 1.45, 4.6); }], [1.35, () => { e._a = aimed(e, p); tele(e, p, 0, 0.8, { rect: [42, 4.6], angle: e._a }); }], [2.15, () => { wipe(e); beam(e, p, e._a, 1.45, 4.6); }]]); },
    update(e, dt, p, dist, big, enr) { run(e); e.root.rotation.y = e._a; if (e.st > 3) fin(e, enr, 1.8, 2.5); } };
  moves.c_meteorChase = { warn: 1.0, range: [0, 40], w: 3,   // 流星追著人連砸七顆：一直跑，不能回頭
    start(e) { begin(e); api.fx(e, 'c_charge', e.pos, { dur: 0.7, fl: e.flame }); const Q = []; for (let i = 0; i < 7; i++) Q.push([i * 0.36, () => { for (const pl of everyone()) { const L = [[pl.pos.x + (pl.vx || 0), pl.pos.z + (pl.vz || 0), 1.0, 2.5]]; e._cq.push(...meteors(e, L, e.st, 1.0)); } e._cq.sort((a, b) => a[0] - b[0]); }]); plan(e, Q); },
    update(e, dt, p, dist, big, enr) { run(e); e.lift = 0.5 * Math.sin(Math.min(1, e.st / 3.4) * Math.PI); if (e.st > 3.5) fin(e, enr, 1.6, 2.3); } };
  moves.c_dive = { warn: 1.0, range: [3, 40], w: 2,   // 飛起來俯衝橫貫全場，路上留下火焰
    start(e, p) { begin(e, 'charge'); const a = api.ang(e.pos, p), from = e.pos.clone(), to = inA(api.at(from, a, Math.max(14, api.dist(from, p) + 7)), 2.5), L = Math.max(4, api.dist(from, to)); e._a = api.ang(from, to); e._f = from; e._to = to; e._once = new Set(); tele(e, from, 0, 1.0, { rect: [L + 2, 5], angle: e._a });
      plan(e, [[1.0, () => { wipe(e); e.ghost = true; api.sfx('cast_fire'); api.shake(0.25); api.fx(e, 'c_dash', from, { ang: e._a, L, W: 4.4, dur: 0.6, fl: e.flame }); }], [1.62, () => { e.ghost = false; }], ...[0.2, 0.5, 0.8].map(k => [1 + k * 0.6, () => { const q = from.clone().lerp(to, k); api.fx(e, 'c_slam', q, { R: 3, fl: e.flame }); api.hazard(e, q.x, q.z, 2.2, 3.5, 'fire'); }])]); },
    update(e, dt, p, dist, big, enr) { e.root.rotation.y = e._a; const k = Math.min(1, Math.max(0, (e.st - 1) / 0.6)); e.lift = e.st < 1 ? e.st * 2 : 2 * (1 - k); if (e.st >= 1 && k < 1) { e.pos.lerpVectors(e._f, e._to, k); api.hitCircle(e, e.pos, 2.5, 1.5, { once: e._once, push: 1.5 }); } else if (k >= 1) { e.pos.x = e._to.x; e.pos.z = e._to.z; } run(e); if (e.st > 2.2) fin(e, enr, 1.7, 2.4); } };
  moves.c_meteorStorm = { warn: 1.9, range: [0, 40], w: 0,   // 大絕招：滿場火焰流星雨，三波；每波蓋住約一半場地，一顆顆前後錯開落下
    start(e) { begin(e, 'summon'); api.fx(e, 'c_charge', e.pos, { dur: 1.7, R: 9, fl: e.flame }); const wave = (t0, T) => meteors(e, fieldPts(3.1, 6.4, 0.62).map(([x, z]) => [x, z, T + api.rand(0, 0.95), 3.1]), t0, 1.6), add = (T) => () => { e._cq.push(...wave(e.st, T)); e._cq.sort((x, y) => x[0] - y[0]); };
      const a = wave(0, 1.9); plan(e, [...a, [2.05, add(1.15)], [3.45, add(1.15)]]); },
    update(e, dt, p, dist, big, enr) { run(e); e.lift = 1.2 * Math.sin(Math.min(1, e.st / 5.4) * Math.PI); if (e.st > 6.1) fin(e, enr, 2, 2.8); } };

  // ================= ★2 蒼焰三頭龍：龍捲風與落雷 =================
  // 龍捲風陣：三圈各有約一半是空隙，內外圈反方向轉；一道道前後錯開捲起
  const twField = (e, T, dur, mult) => { const s = Math.random() < 0.5 ? 1 : -1, pl = (e.target || everyone()[0]).pos, b = Math.atan2(pl.x, pl.z), Q = [], t0 = e.st;
    [[5, 3, 0.6], [11.2, 5, -0.4], [17, 8, 0.29]].forEach(([r, n, w]) => { for (let i = 0; i < n; i++) { const dl = api.rand(0, 0.9), a0 = b + (i / n) * TAU + w * s * dl; tele(e, V(Math.sin(a0) * r, Math.cos(a0) * r), 3.2, T + dl); Q.push([t0 + T + dl, () => { api.sfx('cast_fire', 0.4); api.shake(0.1); tornado(e, { mode: 1, r, a0, w: w * s, R: 3.2, dur: dur - dl }, mult); }]); } }); return Q; };
  moves.c_twinTornado = { warn: 0.9, range: [0, 40], w: 3,   // 三道龍捲風從龍身邊掃向玩家，一直吹到場邊
    start(e) { begin(e); const a0 = aimed(e, e.pos), p = e.pos.clone(); e._a = a0; for (const d of [-0.42, 0, 0.42]) tele(e, p, 0, 0.9, { rect: [34, 4], angle: a0 + d }); api.fx(e, 'c_charge', p, { dur: 0.8, fl: e.flame });
      plan(e, [[0.9, () => { wipe(e); api.sfx('cast_fire'); for (const d of [-0.42, 0, 0.42]) tornado(e, { mode: 0, x0: p.x, z0: p.z, vx: Math.sin(a0 + d) * 8.5, vz: Math.cos(a0 + d) * 8.5, R: 2, dur: 3.6 }, 1.05); }]]); },
    update(e, dt, p, dist, big, enr) { run(e); e.root.rotation.y = e._a; if (e.st > 1.5) fin(e, enr, 1.3, 1.9); } };
  moves.c_thunderGrid = { warn: 1.0, range: [0, 40], w: 3,   // 落雷格子：隔行劈下，再換另一半劈
    start(e) { begin(e); const t = (e.target || everyone()[0]).pos, a = Math.floor(api.rand(0, 4)) * Math.PI / 4, W = 4.4, lane = (k) => { const c = api.at(t, a + Math.PI / 2, k * W * 2), q = api.at(c, a + Math.PI, 22); return q; };
      const row = (off, T) => { for (let k = -2; k <= 2; k++) tele(e, lane(k + off), 0, T, { rect: [44, W], angle: a }); }, hit = (off) => { wipe(e); const once = new Set(); api.sfx('boom'); api.shake(0.25); for (let k = -2; k <= 2; k++) { api.fx(e, 'c_bolt', lane(k + off), { ang: a, L: 44, W, fl: e.flame }); api.hitRect(e, lane(k + off), a, 44, W, 1.3, { once }); } };
      const L0 = lane; e._lane = L0; row(0, 1.0); api.fx(e, 'c_charge', e.pos, { dur: 0.9, fl: e.flame }); plan(e, [[1.0, () => { hit(0); row(0.5, 0.75); }], [1.75, () => { hit(0.5); }]]); },
    update(e, dt, p, dist, big, enr) { run(e); if (e.st > 2.4) fin(e, enr, 1.5, 2.1); } };
  moves.c_windRush = { warn: 0.8, range: [0, 40], w: 2,   // 疾風連衝三次，每次重新瞄準
    start(e) { begin(e, 'charge'); e._n = 0; e._aimT = 0; this.aim(e, 0.8); },
    aim(e, T) { const t = (e.target || everyone()[0]).pos, f = e.pos.clone(), a = api.ang(f, t), to = inA(api.at(f, a, Math.max(9, api.dist(f, t) + 4)), 2.5); e._f = f; e._to = to; e._a = api.ang(f, to); e._t0 = e.st + T; e._once = new Set(); tele(e, f, 0, T, { rect: [Math.max(3, api.dist(f, to)) + 2, 4.4], angle: e._a }); },
    update(e, dt, p, dist, big, enr) { e.root.rotation.y = e._a; const k = (e.st - e._t0) / 0.38; if (k >= 0 && e._n < 3) { if (e._ct.length) { wipe(e); e.ghost = true; api.sfx('cast_fire'); api.fx(e, 'c_dash', e._f, { ang: e._a, L: Math.max(3, api.dist(e._f, e._to)), W: 3.8, dur: 0.38, fl: e.flame }); } e.pos.lerpVectors(e._f, e._to, Math.min(1, k)); api.hitCircle(e, e.pos, 2.3, 1.1, { once: e._once, push: 1.2 }); if (k >= 1 && ++e._n < 3) this.aim(e, 0.55); } if (e._n >= 3 && e.st > e._t0 + 0.9) fin(e, enr, 1.6, 2.2); } };
  moves.c_tornadoField = { warn: 1.9, range: [0, 40], w: 0,   // 大絕招：滿場龍捲風，跟著縫隙一起跑
    start(e) { begin(e, 'summon'); api.fx(e, 'c_charge', e.pos, { dur: 1.7, R: 9, fl: e.flame }); plan(e, twField(e, 1.9, 4.6, 1.1)); },
    update(e, dt, p, dist, big, enr) { run(e); e.lift = 0.8 * Math.sin(Math.min(1, e.st / 5.4) * Math.PI); if (e.st > 6.1) fin(e, enr, 1.6, 2.3); } };

  // ================= ★3 暗黑三頭龍：熔岩大地與三頭貫穿炮 =================
  moves.c_lavaRift = { warn: 1.1, range: [0, 40], w: 3,   // 地面裂開三道熔岩，把場地切開 4 秒
    start(e) { begin(e, 'slam'); const t = (e.target || everyone()[0]).pos.clone(), a = api.rand(0, Math.PI), L = [0, 1, 2].map(i => { const g = a + i * Math.PI / 3; return [api.at(t, g + Math.PI, 24), g]; }); for (const [q, g] of L) tele(e, q, 0, 1.1, { rect: [48, 3], angle: g }); api.fx(e, 'c_charge', e.pos, { dur: 1, fl: e.flame });
      plan(e, [[1.1, () => { wipe(e); api.sfx('boom'); api.shake(0.35); const once = new Set(); for (const [q, g] of L) { api.hitRect(e, q, g, 48, 3, 1.2, { once }); lavaStrip(e, q, g, 48, 3, 4, 0.55); } }]]); },
    update(e, dt, p, dist, big, enr) { run(e); if (e.st > 1.7) fin(e, enr, 1.4, 2.0); } };
  moves.c_tripleCannon = { warn: 1.1, range: [0, 40], w: 3,   // 三個頭同時轟出貫穿炮，再換到縫隙的角度補一輪
    start(e) { begin(e); const p = e.pos.clone(), a = aimed(e, p), go = (b, T) => { for (const d of [-0.62, 0, 0.62]) tele(e, p, 0, T, { rect: [42, 3.8], angle: b + d }); }, fire = (b) => { wipe(e); const once = new Set(); for (const d of [-0.62, 0, 0.62]) beam(e, p, b + d, 1.4, 3.8, { once, dur: 0.6 }); }; e._a = a; go(a, 1.1); api.fx(e, 'c_charge', p, { dur: 1, fl: e.flame });
      plan(e, [[1.1, () => { fire(a); go(a + 0.31, 0.8); }], [1.9, () => { fire(a + 0.31); }]]); },
    update(e, dt, p, dist, big, enr) { run(e); e.root.rotation.y = e._a; if (e.st > 2.8) fin(e, enr, 1.6, 2.2); } };
  moves.c_shadowPounce = { warn: 0.95, range: [0, 40], w: 3,   // 化成黑霧瞬移到玩家旁，重踩，連續兩次
    start(e) { begin(e, 'slam'); const hop = (T) => { const t = e.target || everyone()[0], b = api.rand(0, TAU); api.fx(e, 'c_vanish', e.pos, { fl: e.flame }); api.blink(e, t.pos.x + Math.sin(b) * 4, t.pos.z + Math.cos(b) * 4, 3.4); api.fx(e, 'c_vanish', e.pos, { fl: e.flame }); wipe(e); tele(e, e.pos.clone(), 7, T); }, slam = () => { wipe(e); api.sfx('boom'); api.shake(0.35); api.fx(e, 'c_slam', e.pos, { R: 7, fl: e.flame }); api.hitCircle(e, e.pos, 7, 1.4, { push: 2 }); };
      hop(0.95); plan(e, [[0.95, slam], [1.35, () => hop(0.85)], [2.2, slam]]); },
    update(e, dt, p, dist, big, enr) { run(e); const q = e.st < 0.95 ? e.st / 0.95 : e.st < 1.35 ? 1 : Math.min(1, (e.st - 1.35) / 0.85); e.lift = q < 1 ? 1.8 * q : 0; if (e.st > 2.9) fin(e, enr, 1.6, 2.2); } };
  const VR0 = 4.9, VR1 = 7.1, flowR = (t) => VR0 + (VR1 - VR0) * (1 - Math.pow(1 - Math.min(1, Math.max(0, (t - 0.5) / 2.7)), 1.6));
  moves.c_lavaWorld = { warn: 1.9, range: [0, 40], w: 0,   // 大絕招：六處冒出岩漿（約 1/3 場地），慢慢往外流到超過一半，往還沒淹到的地方跑
    start(e) { begin(e, 'summon'); const t = (e.target || everyone()[0]).pos, L = [[t.x, t.z]]; for (let k = 0, gap = 11.5; L.length < 6 && k < 400; k++) { if (k % 60 === 59) gap -= 0.9; const b = api.rand(0, TAU), q = Math.sqrt(Math.random()) * 17; const x = Math.sin(b) * q, z = Math.cos(b) * q; if (L.every(o => Math.hypot(o[0] - x, o[1] - z) > gap)) L.push([x, z]); }
      e._vent = L; for (const [x, z] of L) tele(e, V(x, z), VR0, 1.9); api.fx(e, 'c_charge', e.pos, { dur: 1.7, R: 10, fl: e.flame }); const Q = [[1.9, () => { wipe(e); api.sfx('boom'); api.shake(0.45); api.fx(e, 'c_flow', V(0, 0), { pts: pstr(L.map(o => [...o, 0, 0])), dur: 4.2, fl: e.flame }); }]];
      for (let s = 0.05; s < 3.85; s += 0.16) Q.push([1.9 + s, () => { const R = flowR(s) - 0.25, h = (pl) => L.some(o => Math.hypot(pl.pos.x - o[0], pl.pos.z - o[1]) < R); if (everyone().some(h)) for (const o of L) api.hitCircle(e, V(o[0], o[1]), R, 0.7, { tick: true }); }]); plan(e, Q); },
    update(e, dt, p, dist, big, enr) { run(e); e.lift = 1.4 * Math.sin(Math.min(1, e.st / 6) * Math.PI); if (e.st > 6.2) fin(e, enr, 2, 2.6); } };
  moves.c_doomsday = { warn: 1.9, range: [0, 40], w: 0,   // 大絕招：五道平行貫穿炮（前後錯開）→ 流星雨 → 龍捲風陣
    start(e) { begin(e, 'summon'); const pl = (e.target || everyone()[0]).pos.clone(), a = api.rand(0, TAU), W = 4.8, lane = (k) => api.at(api.at(pl, a + Math.PI / 2, k * 9), a + Math.PI, 24), once = new Set(), dl = [0, 0.18, 0.36, 0.54, 0.72].sort(() => Math.random() - 0.5); api.fx(e, 'c_charge', e.pos, { dur: 1.8, R: 10, fl: e.flame });
      const Q = [-2, -1, 0, 1, 2].map((k, i) => { tele(e, lane(k), 0, 1.9 + dl[i], { rect: [48, W], angle: a }); return [1.9 + dl[i], () => { api.sfx('cast_fire', 0.6); api.shake(0.25); api.fx(e, 'c_beam', lane(k), { ang: a, W, L: 48, dur: 0.75, fl: e.flame }); api.hitRect(e, lane(k), a, 48, W, 1.7, { once }); }]; }), add = (f) => { e._cq.push(...f()); e._cq.sort((x, y) => x[0] - y[0]); };
      plan(e, [...Q, [2.7, () => add(() => meteors(e, fieldPts(3, 6.4, 0.6).map(([x, z]) => [x, z, 1.1 + api.rand(0, 0.8), 3]), e.st, 1.5))], [4.5, () => add(() => twField(e, 0.9, 2.9, 1.05))]]); },
    update(e, dt, p, dist, big, enr) { run(e); e.lift = 1.4 * Math.sin(Math.min(1, e.st / 6) * Math.PI); if (e.st > 7.4) fin(e, enr, 2, 2.6); } };

  sets.dragon1 = ['breath', 'c_fireCannon', 'c_meteorChase', 'c_dive'];
  sets.dragon2 = ['c_twinTornado', 'c_thunderGrid', 'c_windRush', 'tail'];
  sets.dragon3 = ['c_lavaRift', 'c_tripleCannon', 'c_shadowPounce', 'sweep'];
  ults.dragon1 = { move: 'c_meteorStorm', name: '滿天流星雨', at: [0.75, 0.5, 0.25] };
  ults.dragon2 = { move: 'c_tornadoField', name: '蒼焰龍捲陣', at: [0.75, 0.5, 0.25] };
  ults.dragon3 = { move: 'c_lavaWorld', list: ['c_lavaWorld', 'c_doomsday'], names: ['熔岩大地', '三頭末日'], name: '熔岩大地', at: [0.78, 0.55, 0.34, 0.15] };
  styles.dragon1 = { spd: 1.0, cd: 0.9, keep: [4, 10] };
  styles.dragon2 = { spd: 1.6, cd: 0.7, keep: [3, 8], strafe: 0.7 };
  styles.dragon3 = { spd: 1.0, cd: 0.85, keep: [0, 9], combo: [1, 2], rest: 1.4 };
  return { moves, fx, sets, ults, styles };
}
