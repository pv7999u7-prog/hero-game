// 星光勇者 · 小怪精緻版造型（12 隻整隻重做；其餘由 finish 統一加上漸層、邊緣光與描邊）
import * as THREE from 'three';
import { part, ball, cyl, cone, torus, lathe, tube, extr, rbox, crystal, puffStarGeo, grass, face, model } from './kit.js?v=20261225b';

const G = () => new THREE.Group(), S2 = [-1, 1];

function slime() {
  const g = G();
  lathe([[0, 0], [0.62, 0.02], [0.8, 0.14], [0.84, 0.34], [0.76, 0.62], [0.58, 0.86], [0.34, 1.04], [0.15, 1.2], [0.05, 1.36], [0, 1.4]], '#2fb870', g, [0, 0, 0], { n: 26, top: '#a5f5b0', g: 1 });
  ball(0.17, '#ffffff', g, [-0.3, 0.92, 0.42], { s: [1, 0.6, 0.35], r: [-0.6, -0.5, 0.5], unlit: 1 }); ball(0.06, '#ffffff', g, [-0.12, 1.1, 0.36], { s: [1, 0.7, 0.4], unlit: 1 });
  S2.forEach(s => ball(0.17, '#57d98a', g, [s * 0.82, 0.42, 0.18], { s: [1.1, 0.85, 0.95], top: '#9df2ae', g: 0.8 }));
  [[0.3, 0.3, -0.72, 0.09], [-0.42, 0.62, -0.55, 0.07], [0.05, 0.7, -0.68, 0.05]].forEach(([x, y, z, r]) => ball(r, '#d4ffe0', g, [x, y, z], { s: [1, 1, 0.4], unlit: 1, n: 8 }));
  face(g, [0, 0.42, 0], [0.82, 0.62, 0.82], { yaw: 0.36, pitch: 0.2, size: 0.125, mouth: 'open', my: -0.27 });
  return g;
}

function mushroom() {
  const root = G(), g = G(); root.add(g);
  lathe([[0, 0], [0.44, 0.02], [0.54, 0.16], [0.5, 0.4], [0.4, 0.66], [0.37, 0.95], [0.3, 1.05]], '#f3d9b4', g, [0, 0, 0], { n: 20, top: '#fff8ea' });
  const st = g, cp = G(); cp.position.set(0, 0.2, -0.06); cp.rotation.x = -0.24; root.add(cp);
  lathe([[0.36, 0.7], [0.62, 0.72], [0.9, 0.68], [0.99, 0.76], [0.95, 0.94], [0.78, 1.18], [0.5, 1.37], [0.24, 1.45], [0.17, 1.46]], '#d92f4b', cp, [0, 0, 0], { n: 28, top: '#ff8a7c', g: 0.7 });
  lathe([[0.92, 0.71], [0.62, 0.74], [0.36, 0.8]], '#ffd9b8', cp, [0, -0.01, 0], { n: 28, two: 1, line: 0 });
  torus(0.17, 0.075, '#fff1da', cp, [0, 1.47, 0], { r: [Math.PI / 2, 0, 0], n: 16 }); cyl(0.13, 0.13, 0.03, '#5a2034', cp, [0, 1.475, 0], { unlit: 1 });
  for (let i = 0; i < 9; i++) { const a = i * 2.4 + 0.5, t = i % 3, r = [0.86, 0.66, 0.42][t], y = [0.98, 1.22, 1.38][t], q = G(); q.position.set(Math.sin(a) * r, y, Math.cos(a) * r); q.lookAt(Math.sin(a) * r * 2.2, y + [0.5, 1.1, 1.6][t], Math.cos(a) * r * 2.2); cp.add(q); ball([0.17, 0.14, 0.1][t], '#fffaf0', q, [0, 0, 0], { s: [1, 1, 0.35], n: 12 }); }
  S2.forEach(s => { ball(0.14, '#fbe8cc', g, [s * 0.56, 0.4, 0.14], { s: [1.15, 0.9, 0.9] }); ball(0.17, '#e8c39a', g, [s * 0.24, 0.06, 0.2], { s: [1, 0.6, 1.3] }); ball(0.13, '#ffb3a4', g, [s * 0.34, 0.32, 0.37], { s: [1, 0.85, 0.6], line: 0 }); });
  face(st, [0, 0.46, 0], [0.49, 0.5, 0.49], { yaw: 0.44, pitch: 0.2, size: 0.115, mouth: 'o', my: -0.42, blush: null });
  return root;
}

function sprite() {
  const g = G();
  lathe([[0, 0.12], [0.42, 0.12], [0.45, 0.26], [0.37, 0.5], [0.36, 0.8], [0.44, 1.06]], '#7c4a28', g, [0, 0, 0], { n: 14, top: '#c98e54' });
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + 0.5; if (Math.cos(a) > 0.75) continue; tube([[Math.sin(a) * 0.45, 0.2, Math.cos(a) * 0.45], [Math.sin(a) * 0.375, 0.55, Math.cos(a) * 0.375], [Math.sin(a) * 0.43, 1.0, Math.cos(a) * 0.43]], 0.035, '#5f3518', g, [0, 0, 0], { n: 5, m: 4, line: 0 }); }
  S2.forEach(s => {
    lathe([[0, 0], [0.2, 0], [0.19, 0.1], [0.12, 0.24]], '#6b3e20', g, [s * 0.22, 0, 0.08], { n: 9 });
    tube([[s * 0.36, 0.66, 0.05], [s * 0.58, 0.68, 0.14], [s * 0.72, 0.86, 0.2]], 0.075, '#8c5830', g, [0, 0, 0], { n: 6 });
    ball(0.18, '#4fae48', g, [s * 0.77, 0.96, 0.22], { top: '#b7f07a', n: 10 }); ball(0.12, '#6cc552', g, [s * 0.9, 1.06, 0.18], { top: '#c8f58a', n: 8 });
  });
  const leaf = [[0, 1.5, 0, 0.6], [-0.44, 1.32, 0.12, 0.4], [0.44, 1.32, 0.12, 0.4], [0, 1.3, -0.42, 0.42], [0.02, 1.34, 0.42, 0.33], [-0.3, 1.78, 0.05, 0.38], [0.3, 1.8, 0.02, 0.36], [0.02, 2.02, -0.04, 0.32]];
  leaf.forEach(([x, y, z, r], i) => part(new THREE.IcosahedronGeometry(r, 1), '#3f9f46', g, [x, y, z], { top: i > 4 ? '#c4f584' : '#93dd62', r: [i, i * 2, 0], flat: 1, j: 0.06 }));
  const fl = G(); fl.position.set(0.4, 1.72, 0.42); fl.rotation.set(-0.3, 0.6, 0); g.add(fl);
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; ball(0.09, '#ff8fc0', fl, [Math.cos(a) * 0.105, Math.sin(a) * 0.105, 0], { s: [1, 1, 0.5], top: '#ffd3e6', n: 9 }); } ball(0.065, '#ffd84d', fl, [0, 0, 0.05], { n: 8 });
  face(g, [0, 0.64, 0], [0.385, 0.5, 0.385], { yaw: 0.42, pitch: 0.18, size: 0.095, mouth: 'smile', my: -0.42 });
  return g;
}

function bee() {
  const g = G(), b = G(); b.position.y = 1.05; g.add(b);
  // 條紋直接切成一圈一圈的身體，不再是浮在外面的環
  const pr = z => 0.6 * Math.sqrt(Math.max(0, 1 - Math.pow(z / 0.72, 2)));
  [[0.72, 0.14, '#ffd23c', '#fff08a'], [0.14, -0.08, '#4a2c22', '#6b4634'], [-0.08, -0.28, '#ffc52e', '#ffe678'], [-0.28, -0.48, '#4a2c22', '#6b4634'], [-0.48, -0.72, '#ffb820', '#ffdc60']].forEach(([a, c, col]) => {
    const pts = []; for (let i = 0; i <= 5; i++) { const z = c + (a - c) * i / 5; pts.push([pr(z) + (col === '#4a2c22' ? 0.012 : 0), z]); } lathe(pts, col, b, [0, 0, 0], { n: 22, r: [Math.PI / 2, 0, 0], g: 0.5 });
  });
  cone(0.13, 0.34, '#3a2320', b, [0, 0, -0.84], { r: [-Math.PI / 2, 0, 0], n: 10, g: 0.8 });
  S2.forEach(s => {
    const w = G(); w.position.set(s * 0.3, 0.46, -0.12); w.rotation.set(0.35, s * 0.5, s * -0.75); b.add(w);
    ball(0.34, '#a9dcff', w, [0, 0.32, 0], { s: [0.72, 1.15, 0.16], top: '#f4fcff', g: 0.8 }); ball(0.2, '#a9dcff', w, [s * 0.18, 0.02, 0], { s: [0.8, 1, 0.18], top: '#e6f7ff' });
    tube([[s * 0.14, 0.46, 0.42], [s * 0.22, 0.68, 0.52], [s * 0.32, 0.8, 0.62]], 0.032, '#4a2c22', b, [0, 0, 0], { n: 5 }); ball(0.085, '#4a2c22', b, [s * 0.33, 0.83, 0.64], { top: '#8a5c40', n: 10 });
    ball(0.12, '#4a2c22', b, [s * 0.24, -0.56, 0.2], { s: [0.9, 0.9, 1.1], n: 10 }); ball(0.11, '#ffd23c', b, [s * 0.58, -0.12, 0.32], { n: 10, top: '#fff08a' });
  });
  face(b, [0, 0, 0], [0.6, 0.6, 0.72], { yaw: 0.42, pitch: 0.12, size: 0.12, mouth: 'smile', my: -0.3 });
  return g;
}

function snail() {
  const g = G();
  tube([[0, 0.14, -0.85], [0, 0.2, -0.4], [0, 0.25, 0.1], [0, 0.32, 0.45], [0, 0.6, 0.62]], 0.24, '#f2c48c', g, [0, 0, 0], { n: 14, m: 10, top: '#fff0d2' });
  ball(0.22, '#f2c48c', g, [0, 0.1, -0.86], { s: [0.9, 0.5, 1.3], n: 10 }); ball(0.34, '#fbdcae', g, [0, 0.72, 0.62], { top: '#fff4dc', s: [1.05, 0.95, 0.95] });
  // 棒棒糖螺旋殼：兩色交錯的同心盤旋
  const sh = G(); sh.position.set(0, 0.86, -0.22); g.add(sh);
  ball(0.6, '#ff6fae', sh, [0, 0, 0], { s: [0.62, 1, 1], top: '#ffb8d8', g: 1, n: 22 });
  S2.forEach(s => { const pts = []; for (let i = 0; i <= 26; i++) { const t = i / 26, a = t * 13, r = 0.05 + t * 0.5; pts.push([s * (0.375 * Math.sqrt(Math.max(0, 1 - Math.pow(r / 0.61, 2))) + 0.015), Math.sin(a) * r, Math.cos(a) * r]); } tube(pts, 0.05, '#fff6fb', sh, [0, 0, 0], { n: 60, m: 5, g: 0.8, line: 0 }); });
  [[0.1, 0.6, 0.08, '#ff4a5e'], [-0.1, 0.56, -0.22, '#4fb4ff'], [0.02, 0.48, 0.38, '#ffd84d'], [0.05, 0.36, -0.5, '#6fe08a']].forEach(([x, y, z, c]) => ball(0.085, c, sh, [x, y, z], { g: 1, n: 10 }));
  S2.forEach(s => { tube([[s * 0.13, 0.95, 0.62], [s * 0.17, 1.14, 0.66], [s * 0.21, 1.26, 0.7]], 0.055, '#fbdcae', g, [0, 0, 0], { n: 4 }); face(g, [s * 0.22, 1.36, 0.72], [0.14, 0.14, 0.14], { yaw: 0, pitch: 0.05, size: 0.045, mouth: null, blush: null });
    ball(0.145, '#ffffff', g, [s * 0.22, 1.36, 0.72], { n: 12 }); ball(0.085, '#2b2140', g, [s * 0.225, 1.365, 0.815], { s: [1, 1.2, 0.7], unlit: 1, n: 10 }); ball(0.035, '#ffffff', g, [s * 0.225 + 0.025, 1.41, 0.873], { unlit: 1, n: 6 });
    ball(0.075, '#ff8fb3', g, [s * 0.25, 0.68, 0.87], { s: [1.1, 0.7, 0.3], r: [0, s * 0.6, 0], unlit: 1, n: 8 }); });
  torus(0.085, 0.022, '#6b2f3a', g, [0, 0.7, 0.935], { arc: 2.6, r: [0, 0, 3.4], unlit: 1, n: 10, m: 5 });
  return g;
}

function cactus() {
  const g = G(), ribs = (r, h, y, p, n = 10, c = '#2f9150', t = '#8fdc76') => {   // 有直向凹槽的圓柱
    const geo = new THREE.CapsuleGeometry(r, h, 7, n * 4), q = geo.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), k = 1 + 0.075 * Math.cos(Math.atan2(z, x) * n); q.setX(i, x * k); q.setZ(i, z * k); } geo.computeVertexNormals(); return part(geo, c, p, [0, y, 0], { top: t });
  };
  ribs(0.52, 0.72, 0.92, g, 9);
  const sp = (x, y, z, dx, dy, dz) => { const q = G(); q.position.set(x, y, z); q.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize()); g.add(q); cone(0.028, 0.15, '#fff6d0', q, [0, 0.06, 0], { n: 5, line: 0 }); };
  for (let i = 0; i < 26; i++) { const a = i * 2.399, y = 0.45 + (i % 7) * 0.17; if (Math.cos(a) > 0.55 && y < 1.35 && y > 0.6) continue; sp(Math.sin(a) * 0.55, y, Math.cos(a) * 0.55, Math.sin(a), 0.15, Math.cos(a)); }
  S2.forEach(s => {
    tube([[s * 0.46, 0.86, 0.08], [s * 0.74, 0.84, 0.22], [s * 0.82, 1.06, 0.42]], 0.14, '#3aa257', g, [0, 0, 0], { n: 8, m: 9, top: '#7fd46e' });
    const gl = G(); gl.position.set(s * 0.8, 1.2, 0.52); gl.rotation.set(0.2, s * -0.35, 0); g.add(gl);   // 拳擊手套
    ball(0.27, '#d81f36', gl, [0, 0.04, 0.05], { s: [1, 0.98, 1.08], top: '#ff7a70', g: 1 }); ball(0.115, '#e8364a', gl, [-s * 0.2, 0.06, 0.12], { s: [0.9, 1.3, 1], g: 1, n: 10 }); cyl(0.16, 0.18, 0.13, '#fff3e2', gl, [0, -0.2, -0.06], { n: 14 });
    ball(0.2, '#2c8349', g, [s * 0.24, 0.1, 0.1], { s: [1, 0.55, 1.35], n: 12 });
  });
  const fl = G(); fl.position.set(0.08, 1.8, 0.04); fl.rotation.z = -0.15; g.add(fl);
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; ball(0.13, '#ff5fa2', fl, [Math.cos(a) * 0.14, 0.05, Math.sin(a) * 0.14], { s: [1.2, 0.42, 0.8], r: [0, -a, 0.55], top: '#ffc2dc', n: 9 }); } ball(0.085, '#ffe066', fl, [0, 0.12, 0], { n: 9 });
  face(g, [0, 0.98, 0], [0.545, 0.6, 0.545], { yaw: 0.36, pitch: 0.18, size: 0.105, angry: true, mouth: 'smile', my: -0.42 });
  return g;
}

function scorpion() {
  const g = G(), c = '#c9762c', t = '#ffcf7c';
  [[0.34, 0.5, 0.34], [0.02, 0.56, 0.4], [-0.32, 0.5, 0.36], [-0.6, 0.38, 0.29]].forEach(([z, r, y], i) => ball(r, c, g, [0, y, z], { s: [1.12, 0.66, 0.62], top: i % 2 ? '#ffc068' : t, g: 0.6, n: 18 }));
  ball(0.42, '#d6853a', g, [0, 0.42, 0.62], { s: [1.12, 0.8, 0.8], top: '#ffdc94', g: 0.6 });
  const tail = [[0, 0.5, -0.86, 0.23], [0, 0.78, -1.06, 0.215], [0, 1.1, -1.08, 0.2], [0, 1.4, -0.92, 0.185], [0, 1.58, -0.62, 0.17]];
  tail.forEach(([x, y, z, r]) => ball(r, c, g, [x, y, z], { top: t, g: 0.6, n: 13 })); ball(0.21, '#a8242e', g, [0, 1.58, -0.32], { top: '#ff7a62', g: 1, n: 13 });
  tube([[0, 1.56, -0.16], [0, 1.5, 0.02], [0, 1.34, 0.1]], 0.05, '#ff4a4a', g, [0, 0, 0], { n: 5, g: 1 }); cone(0.062, 0.17, '#ffe2c0', g, [0, 1.27, 0.11], { r: [Math.PI - 0.1, 0, 0], n: 8, g: 1 });
  S2.forEach(s => {
    tube([[s * 0.4, 0.4, 0.6], [s * 0.74, 0.46, 0.68], [s * 0.78, 0.46, 0.94]], 0.095, c, g, [0, 0, 0], { n: 7, m: 8 });
    const cl = G(); cl.position.set(s * 0.74, 0.5, 1.12); cl.rotation.y = s * -0.25; g.add(cl);
    ball(0.27, c, cl, [0, 0, 0], { s: [1, 0.72, 1.05], top: t, g: 0.6 }); [-1, 1].forEach(k => tube([[k * 0.15, 0.02, 0.12], [k * 0.23, 0.03, 0.34], [k * 0.05, 0.02, 0.5]], 0.085, '#e0934a', cl, [0, 0, 0], { n: 6, m: 7, top: t }));
    for (let k = 0; k < 3; k++) { const z = 0.24 - k * 0.32; tube([[s * 0.44, 0.34, z], [s * 0.76, 0.44, z - 0.04], [s * 0.88, 0.03, z - 0.1]], 0.062, '#b4662a', g, [0, 0, 0], { n: 6, m: 6 }); }
  });
  face(g, [0, 0.42, 0.62], [0.47, 0.34, 0.34], { yaw: 0.5, pitch: 0.42, size: 0.105, mouth: 'smile', my: -0.62 });
  return g;
}

function snowball() {
  const g = G(); S2.forEach(s => ball(0.23, '#cfe4f7', g, [s * 0.32, 0.1, 0.16], { s: [1, 0.6, 1.25], top: '#ffffff', n: 12 }));
  const geo = new THREE.IcosahedronGeometry(0.72, 4), q = geo.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); const k = 1 + 0.022 * Math.sin(v.x * 9 + 1) * Math.sin(v.y * 8) * Math.sin(v.z * 9 + 2); q.setXYZ(i, v.x * k, v.y * k * 0.96, v.z * k); }
  const sm = new THREE.SphereGeometry(0.72, 30, 22), p = sm.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + 0.03 * Math.sin(v.x * 8 + 1) * Math.sin(v.y * 7 + 0.5) * Math.sin(v.z * 8 + 2); p.setXYZ(i, v.x * k, v.y * k * 0.96, v.z * k); } sm.computeVertexNormals();
  part(sm, '#a9cdf2', g, [0, 0.76, 0], { top: '#ffffff' });
  // 毛線帽：一條一條的羅紋＋反摺帽緣＋毛球
  const hat = G(); hat.position.set(0.04, 1.2, -0.05); hat.rotation.z = -0.12; g.add(hat);
  const hg = new THREE.SphereGeometry(0.52, 44, 12, 0, 6.2832, 0, 1.6), hp = hg.attributes.position; for (let i = 0; i < hp.count; i++) { const a = Math.atan2(hp.getZ(i), hp.getX(i)), k = 1 + 0.045 * Math.cos(a * 11); hp.setX(i, hp.getX(i) * k); hp.setZ(i, hp.getZ(i) * k); } hg.computeVertexNormals();
  part(hg, '#d42f48', hat, [0, 0, 0], { top: '#ff8a80', s: [1, 0.95, 1] }); torus(0.5, 0.115, '#fff3ea', hat, [0, 0.02, 0], { r: [Math.PI / 2, 0, 0], n: 26, m: 8, s: [1, 1, 0.95] }); part(new THREE.IcosahedronGeometry(0.17, 1), '#e4eefc', hat, [0, 0.56, 0], { top: '#ffffff', flat: 1 });
  cone(0.105, 0.38, '#f2702a', g, [0, 0.78, 0.85], { r: [Math.PI / 2, 0, 0], n: 12, top: '#ffb05c' });
  S2.forEach(s => { tube([[s * 0.64, 0.8, 0.08], [s * 0.88, 0.9, 0.16], [s * 1.08, 1.12, 0.2]], 0.055, '#7a4a2a', g, [0, 0, 0], { n: 6 }); tube([[s * 0.95, 0.98, 0.18], [s * 1.12, 0.96, 0.26]], 0.038, '#7a4a2a', g, [0, 0, 0], { n: 2 }); });
  face(g, [0, 0.76, 0], [0.73, 0.7, 0.73], { yaw: 0.36, pitch: 0.2, size: 0.115, mouth: 'smile', my: -0.52 });
  return g;
}

function iceSpirit() {
  const g = G(), o = { flat: 1, g: 1, j: 0.07, em: '#2f9cff', ei: 0.18 };
  lathe([[0, 0.28], [0.3, 0.8], [0.52, 1.18], [0.5, 1.6], [0.3, 1.92], [0, 2.02]], '#4fb2f5', g, [0, 0, 0], { n: 8, top: '#e4fbff', ...o });
  [[0, 2.0, 0, 0.16, 0.56, 0, 0], [-0.24, 1.84, 0, 0.125, 0.44, 0, 0.42], [0.24, 1.84, 0, 0.125, 0.44, 0, -0.42]].forEach(([x, y, z, r, h, rx, rz]) => lathe([[0, -0.12], [r, h * 0.35], [0, h]], '#6cc8ff', g, [x, y, z], { n: 6, top: '#ffffff', r: [rx, 0, rz], ...o }));
  S2.forEach(s => { [[0.55, 1.5, 0.62, -0.95], [0.6, 1.22, 0.46, -1.4], [0.52, 0.98, 0.32, -1.85]].forEach(([x, y, h, rz]) => lathe([[0, -0.1], [0.115, h * 0.42], [0, h]], '#58baf8', g, [s * x * 0.72, y, -0.06], { n: 6, top: '#f0fcff', r: [0, 0, s * rz], s: [1, 1, 0.6], ...o })); });
  [[-0.5, 0.52, 0.1, 0.09], [0.46, 0.42, -0.1, 0.075], [0.06, 0.12, 0.05, 0.085]].forEach(([x, y, z, r]) => part(new THREE.OctahedronGeometry(r, 0), '#8edcff', g, [x, y, z], { s: [0.8, 1.3, 0.8], top: '#ffffff', ...o }));
  part(new THREE.SphereGeometry(0.34, 16, 12), '#bfeeff', g, [0, 1.38, 0.24], { s: [1.12, 0.9, 0.78], top: '#f2fdff', line: 0, g: 0.8 });
  face(g, [0, 1.38, 0.24], [0.382, 0.31, 0.27], { yaw: 0.5, pitch: 0.1, size: 0.095, mouth: 'smile', my: -0.5, eye: '#1e2f6e' });
  return g;
}

function penguin() {
  const g = G();
  lathe([[0, 0.06], [0.4, 0.08], [0.56, 0.3], [0.58, 0.62], [0.5, 0.98], [0.42, 1.22], [0.28, 1.42], [0, 1.5]], '#232b4a', g, [0, 0, 0], { n: 24, top: '#54689e' });
  part(new THREE.SphereGeometry(0.46, 22, 16), '#dfe8f5', g, [0, 0.52, 0.2], { s: [0.95, 0.95, 0.88], top: '#ffffff' });
  S2.forEach(s => { part(new THREE.SphereGeometry(0.25, 14, 10), '#f4f8ff', g, [s * 0.16, 1.06, 0.26], { s: [0.95, 1, 0.75], line: 0 });
    ball(0.2, '#ff9a28', g, [s * 0.24, 0.05, 0.24], { s: [1.05, 0.42, 1.5], top: '#ffc860', n: 12 });
    const w = G(); w.position.set(s * 0.54, 0.9, 0.02); w.rotation.z = s * (s > 0 ? 0.55 : 0.35); g.add(w); ball(0.24, '#2b355a', w, [0, -0.24, 0], { s: [0.38, 1.35, 0.8], top: '#5d72ab' }); });
  cone(0.11, 0.24, '#ff9a28', g, [0, 0.98, 0.58], { r: [Math.PI / 2, 0, 0], s: [1.35, 1, 0.8], n: 12, top: '#ffc860' });
  // 銀頭盔：帽簷、金邊、紅羽飾
  part(new THREE.SphereGeometry(0.46, 24, 10, 0, 6.2832, 0, 1.5), '#8d9cb8', g, [0, 1.3, -0.04], { top: '#f4f8ff', g: 1 }); torus(0.465, 0.055, '#e8b23c', g, [0, 1.31, -0.04], { r: [Math.PI / 2 - 0.12, 0, 0], n: 26, g: 1 });
  for (let i = 0; i < 6; i++) ball(0.13 - i * 0.008, '#c8203c', g, [0, 1.83 - Math.abs(i - 2) * 0.05, 0.2 - i * 0.115], { s: [0.62, 1.3, 1], top: '#ff7a6a', n: 9 });
  const sp = G(); sp.position.set(0.8, 0.1, 0.24); sp.rotation.z = -0.06; g.add(sp);
  cyl(0.042, 0.042, 1.6, '#8a5a32', sp, [0, 0.8, 0], { n: 8, top: '#c08850' }); lathe([[0.05, 0], [0.13, 0.1], [0, 0.42]], '#aab8d0', sp, [0, 1.6, 0], { n: 4, flat: 1, top: '#ffffff', s: [1, 1, 0.55], g: 1 }); torus(0.055, 0.03, '#e8b23c', sp, [0, 1.6, 0], { r: [Math.PI / 2, 0, 0], n: 10 }); ball(0.12, '#2b355a', sp, [-0.03, 0.62, 0], { n: 10 });
  face(g, [0, 1.03, 0.27], [0.36, 0.26, 0.2], { yaw: 0.5, pitch: 0.12, size: 0.085, mouth: null });
  return g;
}

function golem() {
  const g = G(), rk = (r, p, s, i) => { const geo = new THREE.IcosahedronGeometry(r, 1), q = geo.attributes.position; for (let k = 0; k < q.count; k++) { const x = q.getX(k), y = q.getY(k), z = q.getZ(k), n = 1 + 0.1 * Math.sin(x * 9 + i) * Math.cos(y * 8 + i * 2) + 0.05 * Math.sin(z * 11 + i), sq = t => Math.sign(t) * Math.pow(Math.abs(t) / r, 0.72) * r; q.setXYZ(k, sq(x) * n, sq(y) * n, sq(z) * n); } return part(geo, '#6c6890', g, p, { s, flat: 1, j: 0.09, top: '#c3bfe0' }); };
  rk(0.68, [0, 1.42, 0], [1.12, 0.9, 0.78], 1); rk(0.42, [0, 0.84, 0], [1.1, 0.7, 0.85], 5); rk(0.42, [0, 2.24, 0.1], [1.05, 0.82, 0.9], 2);
  S2.forEach(s => { rk(0.42, [s * 0.88, 1.78, 0], [1, 0.92, 1], 3 + s); rk(0.28, [s * 1.04, 1.26, 0.06], [1, 1.1, 1], 6 + s); rk(0.42, [s * 1.08, 0.72, 0.14], [1, 1, 1.05], 8 + s); rk(0.3, [s * 0.36, 0.3, 0.06], [1.05, 1.1, 1.25], 11 + s); });
  const ex = (pts, x, y, z, r = [0, 0, 0]) => extr(pts, 0.05, '#7ffbff', g, [x, y, z], { unlit: 1, b: 0.01, r });
  const hex = (R) => Array.from({ length: 6 }, (_, i) => [Math.cos(i / 6 * 6.28 + 0.52) * R, Math.sin(i / 6 * 6.28 + 0.52) * R]);
  extr(hex(0.29), 0.1, '#3f3a62', g, [0, 1.48, 0.53], { b: 0.03 }); ex(hex(0.21), 0, 1.48, 0.61); extr(hex(0.12), 0.05, '#eaffff', g, [0, 1.48, 0.64], { unlit: 1, b: 0.01 });
  [[-0.42, 1.68, 0.5, 0.5], [0.42, 1.68, 0.5, -0.5], [-0.38, 1.2, 0.47, -0.5], [0.38, 1.2, 0.47, 0.5]].forEach(([x, y, z, r]) => ex([[-0.022, -0.1], [0.022, -0.1], [0.022, 0.1], [-0.022, 0.1]], x, y, z, [0, 0, r]));
  rbox(0.62, 0.21, 0.1, '#2c2848', g, [0, 2.24, 0.45], { b: 0.05 }); S2.forEach(s => { ball(0.095, '#7ffbff', g, [s * 0.16, 2.24, 0.5], { s: [1, 1.05, 0.45], unlit: 1 }); ball(0.04, '#ffffff', g, [s * 0.16 + 0.03, 2.28, 0.54], { unlit: 1, n: 6 }); });
  [[-0.86, 2.14, 0.02, 0.28], [0.95, 2.13, -0.06, 0.24], [0.14, 2.58, 0, 0.26], [-0.2, 2.54, -0.08, 0.2]].forEach(([x, y, z, r]) => ball(r, '#4f9a4a', g, [x, y, z], { s: [1.2, 0.42, 1.05], top: '#a4de6e', n: 10 })); ball(0.07, '#ffd1e6', g, [-0.78, 2.28, 0.1], { n: 7 }); ball(0.06, '#ffe680', g, [-0.95, 2.26, 0.14], { n: 7 });
  return g;
}

function wisp() {
  const g = G(), pts = []; [[0, 0.32], [0.09, 0.42], [0.2, 0.62], [0.36, 0.86], [0.52, 1.12], [0.6, 1.42], [0.55, 1.72], [0.38, 1.94], [0, 2.04]].forEach(p => pts.push(p));
  const geo = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 26), q = geo.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i), k = Math.max(0, 1.1 - y); q.setX(i, q.getX(i) + Math.sin(k * 3.4) * 0.2 * Math.min(1, k * 1.6)); q.setZ(i, q.getZ(i) - k * k * 0.35); } geo.computeVertexNormals();
  part(geo, '#a48cf0', g, [0, 0, 0], { top: '#ffffff', em: '#8f78ff', ei: 0.14, g: 0.6 });
  // 睡帽
  const hat = G(); hat.position.set(0, 1.8, -0.04); g.add(hat); tube([[0, 0.02, 0], [0.06, 0.32, -0.02], [0.28, 0.5, -0.06], [0.5, 0.36, -0.02]], 0.1, '#7a5be0', hat, [0, 0, 0], { n: 12, m: 9 });
  lathe([[0.47, 0], [0.4, 0.16], [0.26, 0.32], [0.1, 0.42]], '#6a4bd0', hat, [0, 0, 0], { n: 20, top: '#b9a2ff' }); torus(0.46, 0.085, '#f6f0ff', hat, [0, 0, 0], { r: [Math.PI / 2, 0, 0], n: 24, m: 8 }); part(puffStarGeo(0.17, 0.5, 0.08), '#ffe066', hat, [0.56, 0.24, 0.04], { em: '#ffb820', ei: 0.35 });
  [[0.2, 0.16, 0.38], [-0.24, 0.14, 0.34], [0.02, 0.3, 0.26]].forEach(([x, y, z]) => ball(0.045, '#ffe89a', hat, [x, y, z], { unlit: 1, n: 7 }));
  S2.forEach(s => ball(0.14, '#cdbcff', g, [s * 0.6, 1.2, 0.2], { s: [1.1, 0.8, 0.9], top: '#ffffff', n: 12 }));
  // 星燈
  const l = G(); l.position.set(0.78, 0.72, 0.28); g.add(l); torus(0.1, 0.022, '#e8b84c', l, [0, 0.4, 0], { n: 12 }); lathe([[0.24, 0], [0.12, 0.1], [0, 0.13]], '#4b357c', l, [0, 0.2, 0], { n: 4, flat: 1, r: [0, 0.785, 0] });
  rbox(0.34, 0.05, 0.34, '#4b357c', l, [0, -0.2, 0], { b: 0.015 }); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z]) => cyl(0.022, 0.022, 0.4, '#4b357c', l, [x * 0.14, 0, z * 0.14], { n: 5 })); ball(0.12, '#fff3b0', l, [0, 0, 0], { unlit: 1, s: [1.05, 1.25, 1.05] }); part(puffStarGeo(0.13, 0.5, 0.05), '#ffc02e', l, [0, 0, 0.13], { unlit: 1 });
  face(g, [0, 1.38, 0], [0.6, 0.62, 0.6], { yaw: 0.36, pitch: 0.08, size: 0.115, mouth: 'open', my: -0.38 });
  return g;
}

const NEW = { slime, mushroom, sprite, bee, snail, cactus, scorpion, snowball, iceSpirit, penguin, golem, wisp };
const SKIP = new Set(['slimeKing', 'grassKing', 'beeCaptain', 'treeGuard', 'queenTree', 'rockScorpion', 'hourglassLord', 'iceWolf', 'snowman', 'frostColossus', 'dragon', 'twinDragon', 'tripleDragon']);
const OPAQUE = { gummyBear: 0.4, splitBlob: 0.4 };
export function polishAll(BUILD) {
  for (const k of Object.keys(BUILD)) { if (SKIP.has(k)) continue; const make = NEW[k] || BUILD[k]; BUILD[k] = () => model('mob_' + k, make, { own: true, line: 0.014, opaque: OPAQUE[k] }); }
}
