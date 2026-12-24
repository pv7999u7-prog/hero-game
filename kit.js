// 星光勇者 · 程式造型美化工具：把很多小零件合成一個模型（頂點上色、漸層、邊緣光、描邊），好看又省效能
import * as THREE from 'three';

const DUMMY = new THREE.MeshBasicMaterial();
const V3 = THREE.Vector3;
let QL = 1;   // 遠景物件用較少的面數
const seg = (n, lo) => Math.max(lo, Math.round(n * QL));

// ---------- 小零件 ----------
// o：top 頂端漸層色、em 自發光色、ei 自發光強度、g 光澤 0～1、flat 切面、unlit 不受光、line 描邊粗細倍率、r 旋轉、s 縮放
export function part(geo, c, p, pos = [0, 0, 0], o = {}) {
  const m = new THREE.Mesh(geo, DUMMY);
  m.position.set(...pos);
  if (o.r) m.rotation.set(...o.r);
  if (o.s) Array.isArray(o.s) ? m.scale.set(...o.s) : m.scale.setScalar(o.s);
  m.userData.k = { c, ...o };
  if (p) p.add(m);
  return m;
}
export const ball = (r, c, p, pos, o = {}) => part(new THREE.SphereGeometry(r, seg(o.n || 16, 5), Math.max(4, Math.round((o.n || 16) * 0.7 * QL))), c, p, pos, o);
export const cyl = (r0, r1, h, c, p, pos, o = {}) => part(new THREE.CylinderGeometry(r0, r1, h, o.n || 12, 1), c, p, pos, o);
export const cone = (r, h, c, p, pos, o = {}) => part(new THREE.ConeGeometry(r, h, o.n || 10), c, p, pos, o);
export const torus = (R, r, c, p, pos, o = {}) => part(new THREE.TorusGeometry(R, r, seg(o.m || 6, 4), seg(o.n || 20, 8), o.arc || Math.PI * 2), c, p, pos, o);
export const lathe = (pts, c, p, pos, o = {}) => part(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q[0], q[1])), o.n || 18), c, p, pos, o);
export const tube = (pts, r, c, p, pos, o = {}) => part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => new V3(...q)), !!o.closed), o.n > 8 ? seg(o.n, 8) : o.n || seg(14, 6), r, seg(o.m || 6, 4), !!o.closed), c, p, pos, o);
export function extr(pts, d, c, p, pos, o = {}) {
  const s = new THREE.Shape(); pts.forEach((q, i) => (i ? s.lineTo(q[0], q[1]) : s.moveTo(q[0], q[1]))); s.closePath();
  const b = o.b ?? 0.04;
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: o.bs || 1, steps: 1 });
  g.translate(0, 0, -d / 2); return part(g, c, p, pos, o);
}
// 倒角方塊（比直角方塊柔和）
export const rbox = (w, h, d, c, p, pos, o = {}) => { const b = Math.min(o.b ?? 0.06, w * 0.45, h * 0.45, d * 0.45); return extr([[-w / 2 + b, -h / 2 + b], [w / 2 - b, -h / 2 + b], [w / 2 - b, h / 2 - b], [-w / 2 + b, h / 2 - b]], d - b * 2, c, p, pos, { ...o, b }); };
export const starPts = (R, r, n = 5) => Array.from({ length: n * 2 }, (_, i) => { const a = i / (n * 2) * Math.PI * 2 + Math.PI / 2, q = i % 2 ? r : R; return [Math.cos(a) * q, Math.sin(a) * q]; });
// 鼓鼓的星星
export function puffStarGeo(R = 0.6, k = 0.52, T = 0.24, n = 5) {
  const g = new THREE.SphereGeometry(1, n * (QL < 1 ? 4 : 8), seg(14, 8)); g.rotateX(Math.PI / 2); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), a = Math.atan2(y, x) - Math.PI / 2, rho = Math.min(1, Math.hypot(x, y)), st = 0.35 + (Math.pow(0.5 + 0.5 * Math.cos(a * n), 1.25) - 0.35) * rho * rho * (3 - 2 * rho), q = R * (k + (1 - k) * st);
    p.setXYZ(i, x * q, y * q, p.getZ(i) * T * (0.75 + 0.25 * st));
  }
  g.computeVertexNormals(); return g;
}
// 水晶柱：六角、上尖
export const crystal = (r, h, c, p, pos, o = {}) => lathe([[0, 0], [r * 0.8, 0], [r, h * 0.62], [r * 0.12, h], [0, h]], c, p, pos, { n: 6, flat: true, g: 0.7, ...o });
export const grass = (p, x, y, z, s = 1, c = '#4fa84e') => { for (let i = 0; i < 4; i++) { const a = i * 1.7 + x * 7; cone(0.05 * s, 0.3 * s, c, p, [x + Math.cos(a) * 0.06 * s, y + 0.13 * s, z + Math.sin(a) * 0.06 * s], { n: 4, r: [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4], top: '#a6e27a', line: 0 }); } };

// 把臉貼在橢圓球表面（眼睛、腮紅、嘴巴都貼著曲面，不會浮在空中）
export function face(p, c, R, o = {}) {
  const { yaw = 0.34, pitch = 0.1, size = 0.12, angry = false, mouth = 'smile', eye = '#2b2140', blush = '#ff8fb3', my = -0.2, iris = null } = o;
  const put = (yw, pt, lift = 0) => {
    const d = new V3(Math.sin(yw) * Math.cos(pt), Math.sin(pt), Math.cos(yw) * Math.cos(pt)), n = new V3(d.x / R[0], d.y / R[1], d.z / R[2]).normalize();
    const q = new THREE.Group(); q.position.set(c[0] + d.x * R[0], c[1] + d.y * R[1], c[2] + d.z * R[2]).addScaledVector(n, lift);
    q.quaternion.setFromUnitVectors(new V3(0, 0, 1), n); q.rotation.z = 0; p.add(q); return q;
  };
  [-1, 1].forEach(s => {
    const e = put(s * yaw, pitch);
    ball(size, eye, e, [0, 0, 0], { s: [1, 1.28, 0.42], unlit: 1, n: 14 });
    if (iris) ball(size * 0.72, iris, e, [0, -size * 0.3, size * 0.17], { s: [1, 0.95, 0.36], unlit: 1, n: 10 });
    ball(size * 0.4, '#ffffff', e, [size * 0.3, size * 0.5, size * 0.34], { s: [1, 1, 0.4], unlit: 1, n: 8 });
    ball(size * 0.2, '#ffffff', e, [-size * 0.35, -size * 0.55, size * 0.34], { s: [1, 1, 0.4], unlit: 1, n: 6 });
    if (angry) rbox(size * 2.1, size * 0.5, size * 0.4, '#3a2030', e, [0, size * 1.62, size * 0.15], { r: [0, 0, s * 0.4], b: size * 0.12, line: 0 });
    if (blush) { const b = put(s * yaw * 1.85, pitch - 0.24); ball(size * 0.85, blush, b, [0, 0, 0], { s: [1.15, 0.7, 0.12], unlit: 1, n: 10 }); }
  });
  if (mouth) {
    const m = put(0, pitch + my);
    if (mouth === 'smile') torus(size * 0.62, size * 0.15, '#4a2036', m, [0, size * 0.25, 0.01], { arc: Math.PI * 0.8, r: [0, 0, Math.PI * 1.1], unlit: 1, n: 10, m: 5 });
    else if (mouth === 'open') { ball(size * 0.72, '#5a1c30', m, [0, 0, 0], { s: [1.1, 0.95, 0.25], unlit: 1, n: 12 }); ball(size * 0.42, '#ff7a8c', m, [0, -size * 0.25, size * 0.12], { s: [1.1, 0.7, 0.25], unlit: 1, n: 8 }); }
    else if (mouth === 'o') ball(size * 0.42, '#5a1c30', m, [0, 0, 0], { s: [1, 1.15, 0.3], unlit: 1, n: 10 });
  }
}

// ---------- 合成 ----------
const _c = new THREE.Color(), _t = new THREE.Color(), _e = new THREE.Color(), _v = new V3(), _n = new V3();
const FLAT_TYPES = /Circle|Ring|Plane|Shape/;
function bakeGeo(meshes, inv, o) {
  let total = 0; const L = [];
  let lo = Infinity, hi = -Infinity;
  for (const m of meshes) {
    const src = m.geometry, k = m.userData.k, mt = m.material;
    const flat = k ? k.flat : mt.flatShading, two = k ? k.two : mt.side === THREE.DoubleSide;
    const isSheet = FLAT_TYPES.test(src.type) && !/Extrude/.test(src.type);
    let g = src.index ? src.toNonIndexed() : src.clone();
    if (flat) g.computeVertexNormals();
    src.computeBoundingBox(); const by0 = src.boundingBox.min.y, bh = Math.max(1e-5, src.boundingBox.max.y - by0);
    const M = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld), N = new THREE.Matrix3().getNormalMatrix(M), neg = M.determinant() < 0;
    const p = g.attributes.position, nn = g.attributes.normal, cnt = p.count;
    const pos = new Float32Array(cnt * 3), nor = new Float32Array(cnt * 3), hy = new Float32Array(cnt);
    for (let i = 0; i < cnt; i++) {
      _v.fromBufferAttribute(p, i); hy[i] = (_v.y - by0) / bh; _v.applyMatrix4(M); _n.fromBufferAttribute(nn, i).applyMatrix3(N).normalize();
      const j = neg ? i - (i % 3) + [0, 2, 1][i % 3] : i;
      pos.set([_v.x, _v.y, _v.z], j * 3); nor.set([_n.x, _n.y, _n.z], j * 3); if (neg) hy[j] = hy[i];
      if (_v.y < lo) lo = _v.y; if (_v.y > hi) hi = _v.y;
    }
    // 描邊用的平滑法線（同一位置平均），方塊轉角才不會裂開
    const acc = new Map(), key = i => `${Math.round(pos[i * 3] * 500)},${Math.round(pos[i * 3 + 1] * 500)},${Math.round(pos[i * 3 + 2] * 500)}`, ks = new Array(cnt);
    let mnx = Infinity, mny = Infinity, mnz = Infinity, mxx = -Infinity, mxy = -Infinity, mxz = -Infinity;
    for (let i = 0; i < cnt; i++) {
      const q = ks[i] = key(i); let a = acc.get(q); if (!a) acc.set(q, a = [0, 0, 0]); a[0] += nor[i * 3]; a[1] += nor[i * 3 + 1]; a[2] += nor[i * 3 + 2];
      mnx = Math.min(mnx, pos[i * 3]); mxx = Math.max(mxx, pos[i * 3]); mny = Math.min(mny, pos[i * 3 + 1]); mxy = Math.max(mxy, pos[i * 3 + 1]); mnz = Math.min(mnz, pos[i * 3 + 2]); mxz = Math.max(mxz, pos[i * 3 + 2]);
    }
    const dims = [mxx - mnx, mxy - mny, mxz - mnz].sort((a, b) => a - b), unlit = k ? !!k.unlit : !!mt.isMeshBasicMaterial;
    const w = isSheet || unlit ? 0 : Math.min(1, dims[1] / 0.16) * (k && k.line !== undefined ? k.line : 1);
    if (k) { _c.set(k.c); _t.set(k.top || k.c); _e.set(k.em || '#000000').multiplyScalar(k.em ? (k.ei ?? 0.5) : 0); }
    else { _c.copy(mt.color); _t.copy(mt.color); if (mt.emissive) _e.copy(mt.emissive).multiplyScalar(mt.emissiveIntensity); else _e.set(0); }
    const gl = unlit ? -1 : k ? (k.g ?? 0.25) : Math.max(0, 0.85 - (mt.roughness ?? 1));
    L.push({ cnt, pos, nor, hy, acc, ks, w, unlit, gl, c: _c.clone(), t: _t.clone(), e: _e.clone(), two: two || isSheet, jit: k && k.j || 0 });
    total += cnt * (two || isSheet ? 2 : 1);
  }
  const P = new Float32Array(total * 3), N = new Float32Array(total * 3), C = new Float32Array(total * 3), E = new Float32Array(total * 4), O = new Float32Array(total * 3);
  let q = 0; const H = Math.max(1e-4, hi - lo), ao = o.ao ?? 0.3, self = o.self ?? 0;
  for (const d of L) for (let side = 0; side < (d.two ? 2 : 1); side++) for (let i0 = 0; i0 < d.cnt; i0++) {
    const i = side ? i0 - (i0 % 3) + [0, 2, 1][i0 % 3] : i0, sg = side ? -1 : 1, i3 = i * 3, q3 = q * 3;
    P[q3] = d.pos[i3]; P[q3 + 1] = d.pos[i3 + 1]; P[q3 + 2] = d.pos[i3 + 2]; N[q3] = d.nor[i3] * sg; N[q3 + 1] = d.nor[i3 + 1] * sg; N[q3 + 2] = d.nor[i3 + 2] * sg;
    if (d.unlit) { E[q * 4] = d.c.r; E[q * 4 + 1] = d.c.g; E[q * 4 + 2] = d.c.b; C[q3] = C[q3 + 1] = C[q3 + 2] = 0; }
    else {
      // 烘焙光影：越低越深、朝下的面偏冷偏暗；每個三角面可帶一點色差
      const y = (d.pos[i3 + 1] - lo) / H, sh = (1 - ao) + ao * Math.min(1, y * 1.7 + 0.12), dn = 1 - 0.2 * Math.max(0, -d.nor[i3 + 1]), jt = d.jit ? 1 + d.jit * (((Math.floor(i0 / 3) * 7919) % 17) / 8 - 1) : 1, m = sh * dn * jt, h = d.hy[i];
      const r = d.c.r + (d.t.r - d.c.r) * h, g = d.c.g + (d.t.g - d.c.g) * h, b = d.c.b + (d.t.b - d.c.b) * h;
      C[q3] = r * m; C[q3 + 1] = g * m; C[q3 + 2] = Math.min(1, b * (m + (1 - m) * 0.25));
      E[q * 4] = d.e.r + r * self; E[q * 4 + 1] = d.e.g + g * self; E[q * 4 + 2] = d.e.b + b * self;
    }
    E[q * 4 + 3] = d.gl;
    const a = d.acc.get(d.ks[i]), al = (Math.hypot(a[0], a[1], a[2]) || 1) * (side ? 1e9 : 1); O[q3] = a[0] / al * d.w; O[q3 + 1] = a[1] / al * d.w; O[q3 + 2] = a[2] / al * d.w;
    q++;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setAttribute('aE', new THREE.BufferAttribute(E, 4)); g.setAttribute('aO', new THREE.BufferAttribute(O, 3));
  g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}

const patch = (sh) => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aE;\nvarying vec4 vKE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKE = aE;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vKE;').replace('#include <opaque_fragment>', `
    vec3 kV = normalize( vViewPosition );
    float kL = step( 0.0, vKE.a );
    float kF = pow( 1.0 - clamp( dot( kV, normal ), 0.0, 1.0 ), 2.6 );
    float kS = pow( max( dot( normal, normalize( kV + normalize( vec3( -0.35, 0.85, 0.45 ) ) ) ), 0.0 ), 48.0 );
    outgoingLight += vKE.rgb + kL * ( ( diffuseColor.rgb * 0.75 + 0.1 ) * kF * ( 0.35 + 0.65 * smoothstep( -0.4, 0.8, normal.y ) ) + vec3( 0.75 ) * kS * max( vKE.a, 0.0 ) );
    #include <opaque_fragment>`);
};
export function kitMat(o = {}) {
  const m = new THREE.MeshLambertMaterial({ color: o.color || '#ffffff', vertexColors: true, emissive: o.em || '#000000', emissiveIntensity: o.ei ?? 1 });
  m.onBeforeCompile = patch; m.customProgramCacheKey = () => 'kit1'; return m;
}
export const KIT_MAT = kitMat(); KIT_MAT.userData.sharedMat = true;
// 描邊：放大一圈的背面，用物體自己的深色
const LINES = new Map();
export function lineMat(w = 0.03, col = null) {
  const key = `${w.toFixed(3)}|${col}`; if (LINES.has(key)) return LINES.get(key);
  const m = new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true, color: col || '#ffffff' });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uW = { value: w };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aO;\nuniform float uW;').replace('#include <begin_vertex>', 'vec3 transformed = dot( aO, aO ) < 0.0001 ? vec3( 0.0 ) : position + aO * uW;')
      .replace('#include <color_vertex>', col ? '#include <color_vertex>\nvColor = vec3( 1.0 );' : '#include <color_vertex>\nvColor = vColor * 0.2 + vec3( 0.012, 0.006, 0.03 );');
  };
  m.customProgramCacheKey = () => 'kitline' + (col ? 1 : 0); m.userData.sharedMat = true; LINES.set(key, m); return m;
}

const CACHE = new Map();
// 取得合成好的零件資料（同一種只算一次）；norm：把高度正規化成 1、底部貼地
export function baked(key, make, o = {}) {
  let r = CACHE.get(key); if (r) return r;
  QL = o.q || 1; const root = make(); QL = 1; root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), solid = [], clear = [];
  root.traverse(m => {
    if (!m.isMesh) return; const k = m.userData.k, mt = m.material;
    if (!k && (mt.map || Array.isArray(mt) || (mt.transparent && mt.opacity < (o.opaque ?? 0.85) && !FLAT_TYPES.test(m.geometry.type)))) clear.push({ geo: m.geometry, mat: mt, mx: new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld) }); else solid.push(m);
  });
  const geo = bakeGeo(solid, inv, o);
  if (o.norm) { const b = geo.boundingBox, s = 1 / (b.max.y - b.min.y); geo.translate(0, -b.min.y, 0); geo.scale(s, s, s); }
  r = { geo, clear, scale: root.scale.clone(), pos: root.position.clone(), h: geo.boundingBox.max.y - geo.boundingBox.min.y };
  CACHE.set(key, r); return r;
}
// 做出一個可放進場景的模型；own：每個有自己的材質（怪物受擊閃光要用）
export function model(key, make, o = {}) {
  const b = baked(key, make, o), g = new THREE.Group();
  const m = new THREE.Mesh(b.geo, o.own ? kitMat() : KIT_MAT); m.userData.sharedGeo = m.userData.glb = true; if (!o.own) m.userData.shared = true; g.add(m); g.userData.main = m;
  if (o.line !== 0) { const l = new THREE.Mesh(b.geo, lineMat((o.line ?? 0.02) * (o.abs ? 1 : Math.max(0.6, b.h)), o.lineCol)); l.userData.sharedGeo = l.userData.shared = true; g.add(l); g.userData.line = l; }
  for (const c of b.clear) { const x = new THREE.Mesh(c.geo, c.mat.clone()); x.userData.sharedGeo = x.userData.glb = true; x.applyMatrix4(c.mx); g.add(x); }
  if (!o.norm) { g.scale.copy(b.scale); g.position.copy(b.pos); } return g;
}

// ---------- 卡通火焰（一片永遠面向鏡頭的火） ----------
const FT = { value: 0 }, FQ = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
export function flame(w, h, cols, { seed = 0, op = 1, up = 1 } = {}) {
  const u = { uT: FT, uA: { value: new THREE.Color(cols[0]) }, uB: { value: new THREE.Color(cols[1]) }, uC: { value: new THREE.Color(cols[2]) }, uS: { value: new THREE.Vector3(w, h * up, seed) }, uO: { value: op } };
  const m = new THREE.Mesh(FQ, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `uniform vec3 uS; varying vec2 vU; void main(){ vU = vec2(position.x + .5, position.y); vec4 o = modelMatrix * vec4(0.,0.,0.,1.); float k = length(modelMatrix[1].xyz); vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vec3 q = o.xyz + r * position.x * uS.x * k + vec3(0.,1.,0.) * position.y * uS.y * k; vec4 mv = viewMatrix * vec4(q,1.); mv.z += .25 * k; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uT; uniform vec3 uA, uB, uC, uS; uniform float uO; varying vec2 vU;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.5); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x), mix(h(i+vec2(0.,1.)),h(i+1.),f.x), f.y); }
      void main(){ float t = uT + uS.z * 7.; vec2 p = vU; float y = p.y;
        float w = (n(vec2(p.x*3.2 + uS.z, y*2.6 - t*2.3)) - .5) * .42 * y + (n(vec2(p.x*7., y*6. - t*3.8)) - .5) * .16 * y;
        float x = abs(p.x - .5 + w) * 2.;
        float body = (.86 * pow(max(1. - y, 0.), .72)) * smoothstep(-.06, .16, y) ;
        float d = body - x + (n(vec2(p.x*5., y*4.2 - t*3.)) - .5) * .3 * smoothstep(.2, 1., y);
        float a = smoothstep(.0, .05, d);
        vec3 c = mix(uA, uB, smoothstep(.16, .22, d)); c = mix(c, uC, smoothstep(.40, .47, d - y * .28));
        vec2 e = vec2(p.x * 7., y * 6. - t * 1.7); vec2 ei = floor(e); float r = h(ei + uS.z); vec2 ef = fract(e) - .5 - (vec2(r, fract(r*7.)) - .5) * .5;
        float s = step(.8, r) * smoothstep(.2, .1, length(ef)) * smoothstep(.95, .6, y) * step(.25, y) * step(abs(p.x - .5), .34);
        c = mix(c, uB, s * (1. - a)); a = max(a, s);
        if (a < .02) discard; gl_FragColor = vec4(c, a * uO); 
        #include <colorspace_fragment>
      }` }));
  m.frustumCulled = false; m.userData.sharedGeo = true; m.onBeforeRender = () => { FT.value = (performance.now() / 1000) % 500; }; m.raycast = () => {}; return m;
}
// 旗布、披風用：會飄的材質
export function waveMat(tex, amp = 0.09, col = '#ffffff') {
  const m = new THREE.MeshLambertMaterial({ map: tex || null, color: col, side: THREE.DoubleSide, alphaTest: tex ? 0.5 : 0 }); if (tex) m.userData.sharedMap = true;
  m.onBeforeCompile = (sh) => { sh.uniforms.uT = FT; sh.uniforms.uA = { value: amp }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT, uA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat kd = clamp(-position.y, 0., 3.); transformed.z += sin(position.y * 3.2 + position.x * 2.2 + uT * 3.1) * uA * kd; transformed.x += sin(uT * 1.7 + position.y * 2.) * uA * .3 * kd;'); };
  m.customProgramCacheKey = () => 'kitwave'; return m;
}
export const tickKit = () => { FT.value = (performance.now() / 1000) % 500; };
// 柔和圓形光暈（沒有十字閃光）
export const GLOW = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,0.9)'); r.addColorStop(0.35, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
