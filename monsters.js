// 星光勇者 · 全部怪物造型（原創，程式生成；骷髏／騎士類用 KayKit CC0 模型上色）
import * as THREE from 'three';

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.6, metalness: 0, flatShading: o.flat ?? false, transparent: o.op !== undefined, opacity: o.op ?? 1, emissive: o.em ?? '#000000', emissiveIntensity: o.ei ?? 0.6 });
const mesh = (geo, mat, x = 0, y = 0, z = 0, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent && parent.add(m); return m; };
const ball = (r, color, p, x, y, z, s = [1, 1, 1], o) => { const m = mesh(new THREE.SphereGeometry(r, 18, 14), M(color, o), x, y, z, p); m.scale.set(...s); return m; };
const cyl = (r0, r1, h, color, p, x, y, z, o) => mesh(new THREE.CylinderGeometry(r0, r1, h, 12), M(color, o), x, y, z, p);
const cone = (r, h, color, p, x, y, z, o, seg = 10) => mesh(new THREE.ConeGeometry(r, h, seg), M(color, o), x, y, z, p);
const box = (w, h, d, color, p, x, y, z, o) => mesh(new THREE.BoxGeometry(w, h, d), M(color, o), x, y, z, p);

export function eyes(p, y, z, spread, size, { angry = false, blush = true, color = '#2b2140' } = {}) {
  const dark = new THREE.MeshBasicMaterial({ color }), hi = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  [-1, 1].forEach(s => {
    const e = mesh(new THREE.SphereGeometry(size, 10, 8), dark, s * spread, y, z, p); e.scale.set(1, 1.25, 0.6);
    mesh(new THREE.SphereGeometry(size * 0.35, 6, 5), hi, s * spread + size * 0.3, y + size * 0.4, z + size * 0.45, p);
    if (angry) { const b = box(size * 2.4, size * 0.45, size * 0.3, '#3a2030', p, s * spread, y + size * 1.5, z + 0.02); b.rotation.z = s * -0.45; }
    if (blush) { const c = mesh(new THREE.CircleGeometry(size * 0.9, 10), new THREE.MeshBasicMaterial({ color: '#ff8fb3', transparent: true, opacity: 0.7 }), s * spread * 1.9, y - size * 1.3, z + 0.02, p); }
  });
}
const crown = (p, y, r, color = '#ffd04d') => { const g = new THREE.Group(); cyl(r, r, r * 0.5, color, g, 0, 0, 0, { r: 0.3 }); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; cone(r * 0.25, r * 0.6, color, g, Math.cos(a) * r * 0.85, r * 0.5, Math.sin(a) * r * 0.85); } g.position.y = y; p.add(g); return g; };
const leafCrown = (p, y, r) => { const g = new THREE.Group(); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, l = ball(r * 0.35, '#5cc46a', g, Math.cos(a) * r, 0, Math.sin(a) * r, [1, 0.4, 1.6]); l.rotation.y = -a; } g.position.y = y; p.add(g); return g; };
const stripes = (p, y0, n, r, color, gap, sx = 1) => { for (let i = 0; i < n; i++) { const t = mesh(new THREE.TorusGeometry(r, r * 0.12, 6, 20), M(color), 0, y0 + i * gap, 0, p); t.rotation.x = Math.PI / 2; t.scale.set(sx, sx, 1); } };

// ---------- 第 1 章 微光草原 ----------
function slime(color = '#7de38f', s = 1) { const g = new THREE.Group(); const b = ball(0.75, color, g, 0, 0.6, 0, [1, 0.8, 1], { r: 0.25, op: 0.92 }); eyes(b, 0.15, 0.68, 0.24, 0.1); g.scale.setScalar(s); return g; }
function mushroom(cap = '#ff6b7a', s = 1) {
  const g = new THREE.Group(); const stem = cyl(0.38, 0.48, 0.8, '#fff1da', g, 0, 0.4, 0);
  const c = mesh(new THREE.SphereGeometry(0.85, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(cap), 0, 0.75, 0, g); c.scale.set(1, 0.75, 1);
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; ball(0.13, '#ffffff', g, Math.cos(a) * 0.55, 1.1, Math.sin(a) * 0.55, [1, 0.4, 1]); }
  eyes(stem, 0.05, 0.42, 0.15, 0.08); g.scale.setScalar(s); return g;
}
function slimeKing() { const g = slime('#7cc8ff', 2); crown(g, 1.2, 0.25); return g; }
function grassKing() {
  const g = mushroom('#6fcf5c', 2.2); leafCrown(g, 1.38, 0.4); crown(g, 1.5, 0.18);
  // 手臂
  [-1, 1].forEach(s => { const a = cyl(0.06, 0.06, 0.45, '#fff1da', g, s * 0.55, 0.45, 0.1); a.rotation.z = s * 0.9; });
  return g;
}

// ---------- 第 2 章 糖霜森林 ----------
function sprite() {
  const g = new THREE.Group(); const t = cyl(0.3, 0.4, 0.9, '#b07a46', g, 0, 0.45, 0, { flat: true });
  const h = mesh(new THREE.IcosahedronGeometry(0.75, 0), M('#7ad66a', { flat: true }), 0, 1.35, 0, g);
  eyes(t, 0.1, 0.33, 0.13, 0.08);
  [-1, 1].forEach(s => { const a = cyl(0.06, 0.06, 0.6, '#8a5a30', g, s * 0.45, 0.6, 0); a.rotation.z = s * 1.0; ball(0.13, '#7ad66a', g, s * 0.72, 0.8, 0, [1, 1, 1], { flat: true }); });
  ball(0.12, '#ff9ec7', g, 0.3, 1.9, 0.3); return g;
}
function bee(s = 1, captain = false) {
  const g = new THREE.Group(); const body = new THREE.Group(); body.position.y = 1.1; g.add(body);
  const b = ball(0.55, '#ffd84d', body, 0, 0, 0, [1, 0.9, 1.25]);
  [-0.15, 0.2].forEach(z => { const t = mesh(new THREE.TorusGeometry(0.5, 0.08, 6, 20), M('#3a2a30'), 0, 0, z, body); t.scale.set(1.02, 0.92, 1); });
  cone(0.12, 0.35, '#3a2a30', body, 0, 0, -0.78).rotation.x = -Math.PI / 2;
  [-1, 1].forEach(s => { const w = ball(0.38, '#e8f7ff', body, s * 0.45, 0.45, -0.1, [0.5, 1, 0.25], { op: 0.6 }); w.rotation.z = s * -0.5; });
  eyes(b, 0.1, 0.62, 0.2, 0.09);
  [-1, 1].forEach(s => { const a = cyl(0.02, 0.02, 0.4, '#3a2a30', body, s * 0.15, 0.6, 0.35); a.rotation.z = s * -0.4; ball(0.06, '#3a2a30', body, s * 0.24, 0.8, 0.38); });
  if (captain) { const h = mesh(new THREE.SphereGeometry(0.45, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), M('#e0335a'), 0, 0.3, 0.05, body); const sp = cyl(0.04, 0.04, 2.2, '#b07a46', g, 0.8, 1.0, 0.3); cone(0.12, 0.35, '#cfd6e0', g, 0.8, 2.2, 0.3); }
  g.scale.setScalar(s); return g;
}
function snail() {
  const g = new THREE.Group(); const b = ball(0.35, '#ffe0b8', g, 0, 0.3, 0.1, [1, 0.8, 2.2]);
  const sh = mesh(new THREE.TorusGeometry(0.42, 0.25, 12, 24), M('#ff9ec7'), 0, 0.85, -0.15, g); sh.rotation.y = Math.PI / 2;
  ball(0.2, '#ffd0e4', g, 0, 0.85, -0.15);
  [-1, 1].forEach(s => { cyl(0.04, 0.04, 0.45, '#ffe0b8', g, s * 0.13, 0.75, 0.75); ball(0.08, '#2b2140', g, s * 0.13, 1.0, 0.75); });
  ball(0.06, '#ff6b9a', g, 0.1, 1.15, -0.1); ball(0.06, '#7cc8ff', g, -0.15, 1.2, -0.2); return g;
}
function treeGuard() {
  const g = new THREE.Group(); const t = cyl(0.6, 0.85, 2.2, '#9a6a3c', g, 0, 1.1, 0, { flat: true });
  mesh(new THREE.IcosahedronGeometry(1.4, 0), M('#4fb36b', { flat: true }), 0, 2.9, 0, g);
  eyes(t, 0.35, 0.62, 0.25, 0.12, { angry: true, blush: false });
  [-1, 1].forEach(s => { const a = cyl(0.2, 0.25, 1.4, '#8a5a30', g, s * 1.0, 1.4, 0, { flat: true }); a.rotation.z = s * 0.7; mesh(new THREE.DodecahedronGeometry(0.4, 0), M('#9a9aa8', { flat: true }), s * 1.55, 0.9, 0, g); });
  return g;
}
function queenTree() {
  const g = treeGuard(); g.scale.setScalar(1.35);
  const hive = new THREE.Group(); hive.position.set(0, 2.2, 0.75); g.add(hive);
  for (let i = 0; i < 4; i++) cyl(0.35 - i * 0.05, 0.35 - i * 0.05, 0.18, i % 2 ? '#e6a92c' : '#ffd84d', hive, 0, i * 0.17 - 0.25, 0);
  crown(g, 4.0, 0.6); [[-1.6, 2.6], [1.7, 2.2], [0.3, 4.6]].forEach(([x, y]) => { const b = bee(0.45); b.position.set(x, y - 0.5, 0.6); g.add(b); });
  return g;
}

// ---------- 第 3 章 晶鹽沙海 ----------
function cactus() {
  const g = new THREE.Group(); const b = mesh(new THREE.CapsuleGeometry(0.45, 0.9, 6, 12), M('#5cb86a'), 0, 0.9, 0, g);
  [-1, 1].forEach(s => { const a = mesh(new THREE.CapsuleGeometry(0.17, 0.4, 4, 8), M('#5cb86a'), s * 0.62, 1.0, 0, g); a.rotation.z = s * 0.4; ball(0.22, '#ff5a6a', g, s * 0.78, 1.32, 0.05); });
  for (let i = 0; i < 10; i++) { const a = i * 0.63, y = 0.6 + (i % 4) * 0.25; const sp = cone(0.03, 0.15, '#fff6d0', g, Math.cos(a) * 0.46, y, Math.sin(a) * 0.46); sp.rotation.z = -Math.cos(a) * 1.4; sp.rotation.x = Math.sin(a) * 1.4; }
  ball(0.16, '#ff9ec7', g, 0, 1.95, 0); eyes(b, 0.1, 0.43, 0.15, 0.08, { angry: true }); return g;
}
function scorpion(s = 1, king = false, color = '#e0a050') {
  const g = new THREE.Group();
  ball(0.5, color, g, 0, 0.45, 0, [1, 0.6, 1.3], { flat: true });
  let prev = new THREE.Vector3(0, 0.5, -0.6);
  for (let i = 0; i < 5; i++) { const a = i / 4 * Math.PI * 0.85; const p = new THREE.Vector3(0, 0.5 + Math.sin(a) * 1.1, -0.6 - Math.sin(a * 0.6) * 0.5 + (1 - Math.cos(a)) * 0.35); ball(0.2 - i * 0.015, color, g, p.x, p.y, p.z, [1, 1, 1], { flat: true }); prev = p; }
  const st = cone(0.1, 0.35, '#e0335a', g, prev.x, prev.y + 0.1, prev.z + 0.25); st.rotation.x = Math.PI / 2;
  [-1, 1].forEach(sd => { cyl(0.07, 0.07, 0.6, color, g, sd * 0.45, 0.4, 0.6).rotation.x = 1.2; ball(0.2, color, g, sd * 0.5, 0.45, 0.95, [1, 0.6, 1.2], { flat: true }); for (let k = 0; k < 3; k++) cyl(0.03, 0.03, 0.5, '#6a4a30', g, sd * 0.45, 0.2, 0.2 - k * 0.3).rotation.z = sd * 1.1; });
  eyes(g, 0.65, 0.6, 0.15, 0.07, { angry: king, blush: !king });
  if (king) crown(g, 0.95, 0.3);
  g.scale.setScalar(s); return g;
}
function hourglassLord() {
  const g = new THREE.Group(); g.position.y = 0.3;
  const gold = '#e6b84d';
  cyl(1.1, 1.1, 0.25, gold, g, 0, 0.3, 0); cyl(1.1, 1.1, 0.25, gold, g, 0, 3.7, 0);
  mesh(new THREE.ConeGeometry(0.95, 1.6, 20, 1, true), M('#cfefff', { op: 0.45 }), 0, 2.85, 0, g).rotation.x = Math.PI;
  mesh(new THREE.ConeGeometry(0.95, 1.6, 20, 1, true), M('#cfefff', { op: 0.45 }), 0, 1.15, 0, g);
  cone(0.75, 0.9, '#f2d48a', g, 0, 0.85, 0); const top = cone(0.55, 0.6, '#f2d48a', g, 0, 2.55, 0); top.rotation.x = Math.PI;
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z]) => cyl(0.08, 0.08, 3.4, gold, g, x * 0.8, 2.0, z * 0.8));
  const face = ball(0.5, '#fff6d8', g, 0, 2.85, 0.55, [1, 1, 0.4]); eyes(face, 0.05, 0.45, 0.18, 0.1, { angry: true, blush: false });
  [-1, 1].forEach(s => { ball(0.35, gold, g, s * 1.7, 2.2, 0.2, [1, 1, 1], { flat: true }); });
  crown(g, 4.05, 0.5); return g;
}

// ---------- 第 4 章 雪絨高地 ----------
function snowball() {
  const g = new THREE.Group(); const b = ball(0.7, '#ffffff', g, 0, 0.7, 0, [1, 0.95, 1], { r: 0.9 });
  eyes(b, 0.12, 0.66, 0.24, 0.1); cone(0.08, 0.35, '#ff8a3d', g, 0, 0.72, 0.85).rotation.x = Math.PI / 2;
  [-1, 1].forEach(s => { const a = cyl(0.03, 0.03, 0.7, '#8a5a30', g, s * 0.85, 0.9, 0); a.rotation.z = s * 1.0; });
  const hat = mesh(new THREE.SphereGeometry(0.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M('#ff6b7a'), 0, 1.25, 0, g); ball(0.12, '#ffffff', g, 0, 1.68, 0); return g;
}
function iceSpirit() {
  const g = new THREE.Group(); const c = mesh(new THREE.OctahedronGeometry(0.7, 0), M('#9fe6ff', { op: 0.85, em: '#4fb8ff', ei: 0.5, flat: true }), 0, 1.3, 0, g); c.scale.y = 1.3;
  eyes(c, 0.05, 0.42, 0.18, 0.08);
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2; mesh(new THREE.OctahedronGeometry(0.16, 0), M('#dff8ff', { em: '#7fd4ff', ei: 0.6 }), Math.cos(a) * 1.0, 1.3 + Math.sin(a * 2) * 0.2, Math.sin(a) * 1.0, g); }
  return g;
}
function penguin() {
  const g = new THREE.Group(); const b = ball(0.55, '#33384a', g, 0, 0.7, 0, [1, 1.3, 0.95]);
  ball(0.42, '#ffffff', g, 0, 0.62, 0.2, [1, 1.25, 0.8]); eyes(b, 0.3, 0.48, 0.17, 0.07);
  cone(0.1, 0.25, '#ffb03d', g, 0, 0.95, 0.62).rotation.x = Math.PI / 2;
  [-1, 1].forEach(s => { ball(0.18, '#ffb03d', g, s * 0.22, 0.05, 0.2, [1, 0.4, 1.4]); const w = ball(0.22, '#33384a', g, s * 0.55, 0.7, 0, [0.4, 1.2, 0.8]); w.rotation.z = s * 0.3; });
  const h = mesh(new THREE.SphereGeometry(0.42, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), M('#cfd6e0', { r: 0.3 }), 0, 1.15, 0, g); cone(0.06, 0.3, '#e0335a', g, 0, 1.6, 0);
  return g;
}
function iceWolf() {
  const g = new THREE.Group(); const c = '#cfeeff';
  box(0.8, 0.7, 1.6, c, g, 0, 0.9, 0, { flat: true });
  const head = box(0.7, 0.6, 0.7, c, g, 0, 1.3, 0.95, { flat: true }); box(0.35, 0.28, 0.4, '#e8f7ff', g, 0, 1.18, 1.4);
  ball(0.07, '#2b2140', g, 0, 1.25, 1.62); eyes(head, 0.1, 0.36, 0.17, 0.07, { angry: true, blush: false, color: '#2a6fd0' });
  [-1, 1].forEach(s => cone(0.13, 0.35, c, g, s * 0.22, 1.75, 0.95));
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([x, z]) => box(0.22, 0.6, 0.22, c, g, x * 0.28, 0.3, z * 0.55));
  for (let i = 0; i < 4; i++) cone(0.12, 0.5, '#7fd4ff', g, 0, 1.4, 0.4 - i * 0.35, { em: '#4fb8ff', ei: 0.5 }, 5);
  const t = cone(0.15, 0.8, c, g, 0, 1.1, -1.1); t.rotation.x = -1.0; return g;
}
function snowman() {
  const g = new THREE.Group(); ball(1.0, '#ffffff', g, 0, 1.0, 0); ball(0.75, '#ffffff', g, 0, 2.4, 0); const h = ball(0.55, '#ffffff', g, 0, 3.4, 0);
  eyes(h, 0.08, 0.5, 0.18, 0.08); cone(0.1, 0.5, '#ff8a3d', g, 0, 3.4, 0.75).rotation.x = Math.PI / 2;
  cyl(0.45, 0.4, 0.55, '#33384a', g, 0, 4.05, 0); cyl(0.65, 0.65, 0.08, '#33384a', g, 0, 3.8, 0);
  const sc = mesh(new THREE.TorusGeometry(0.6, 0.12, 8, 20), M('#e0335a'), 0, 2.95, 0, g); sc.rotation.x = Math.PI / 2;
  [-1, 1].forEach(s => { const a = cyl(0.05, 0.05, 1.3, '#8a5a30', g, s * 1.25, 2.6, 0); a.rotation.z = s * 1.1; });
  [2.6, 2.3, 2.0].forEach(y => ball(0.07, '#33384a', g, 0, y, 0.72)); return g;
}
function frostColossus() {
  const g = new THREE.Group(); const c = '#bfe9ff', o = { flat: true, em: '#4fb8ff', ei: 0.25 };
  box(1.8, 1.8, 1.2, c, g, 0, 2.6, 0, o); const head = box(1.0, 0.9, 0.9, c, g, 0, 3.95, 0.1, o);
  eyes(head, 0.05, 0.46, 0.22, 0.1, { angry: true, blush: false, color: '#2a6fd0' });
  [-1, 1].forEach(s => { const h = cone(0.2, 1.1, '#ffffff', g, s * 0.55, 4.6, 0, o, 6); h.rotation.z = s * -0.5;
    box(0.65, 1.6, 0.65, c, g, s * 1.3, 2.3, 0, o); box(0.9, 0.8, 0.9, c, g, s * 1.35, 1.3, 0.1, o);
    box(0.7, 1.6, 0.7, c, g, s * 0.5, 0.8, 0, o); });
  for (let i = 0; i < 5; i++) cone(0.18, 0.7, '#7fd4ff', g, rand(-0.7, 0.7), 3.6, -0.5, o, 5);
  return g;
}

// ---------- 第 5 章 星塵要塞 ----------
function golem() {
  const g = new THREE.Group(); const c = '#9a9aa8', o = { flat: true };
  box(1.3, 1.3, 0.9, c, g, 0, 1.6, 0, o); const h = box(0.75, 0.6, 0.6, c, g, 0, 2.55, 0.05, o);
  mesh(new THREE.CircleGeometry(0.2, 6), new THREE.MeshBasicMaterial({ color: '#8affff' }), 0, 1.7, 0.46, g);
  [-1, 1].forEach(s => { box(0.5, 1.3, 0.5, c, g, s * 0.95, 1.5, 0, o); box(0.5, 0.9, 0.5, c, g, s * 0.35, 0.45, 0, o); ball(0.09, '#8affff', g, s * 0.16, 2.6, 0.36, [1, 1, 1], { em: '#8affff', ei: 1 }); });
  return g;
}
function wisp() {
  const g = new THREE.Group(); const b = ball(0.55, '#f2f0ff', g, 0, 1.4, 0, [1, 1.1, 1], { em: '#b9a6ff', ei: 0.3 });
  const tail = cone(0.5, 0.9, '#f2f0ff', g, 0, 0.75, 0, { em: '#b9a6ff', ei: 0.3 }); tail.rotation.x = Math.PI;
  eyes(b, 0.05, 0.5, 0.18, 0.08);
  const lamp = new THREE.Group(); lamp.position.set(0.75, 1.1, 0.2); g.add(lamp);
  cyl(0.02, 0.02, 0.4, '#6a5a80', lamp, 0, 0.35, 0); box(0.3, 0.38, 0.3, '#6a5a80', lamp, 0, 0, 0); ball(0.13, '#ffe066', lamp, 0, 0, 0, [1, 1, 1], { em: '#ffe066', ei: 1.2 });
  return g;
}
function dragon() {
  const g = new THREE.Group(); const c = '#6a4fc8', belly = '#c9b8ff', o = { flat: true };
  mesh(new THREE.CapsuleGeometry(1.0, 1.8, 6, 12), M(c, o), 0, 2.0, 0, g).rotation.x = Math.PI / 2 - 0.4;
  ball(0.8, belly, g, 0, 1.8, 0.7, [1, 1.3, 0.6]);
  const neck = cyl(0.45, 0.6, 1.4, c, g, 0, 3.4, 0.9, o); neck.rotation.x = 0.4;
  const head = box(1.1, 0.8, 1.2, c, g, 0, 4.2, 1.35, o); box(0.8, 0.4, 0.7, c, g, 0, 4.0, 2.1, o);
  eyes(head, 0.15, 0.61, 0.28, 0.1, { angry: true, blush: false, color: '#ffe066' });
  [-1, 1].forEach(s => { const h = cone(0.15, 0.8, '#ffe066', g, s * 0.35, 4.85, 1.1, o, 6); h.rotation.x = -0.5; h.rotation.z = s * -0.3;
    const w = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(s * 3.2, 1.6, -0.6), new THREE.Vector3(s * 2.6, -0.6, -0.4), new THREE.Vector3(0, 0, 0), new THREE.Vector3(s * 2.6, -0.6, -0.4), new THREE.Vector3(s * 1.4, -0.9, -0.2)]), new THREE.MeshStandardMaterial({ color: '#8a6ae0', side: THREE.DoubleSide, flatShading: true }));
    w.geometry.computeVertexNormals(); w.position.set(s * 0.6, 2.9, -0.2); g.add(w);
    box(0.4, 1.0, 0.45, c, g, s * 0.7, 0.6, 0.4, o); });
  for (let i = 0; i < 5; i++) { const t = cone(0.45 - i * 0.07, 0.8, c, g, 0, 1.4 - i * 0.12, -1.3 - i * 0.6, o, 6); t.rotation.x = -Math.PI / 2; cone(0.12, 0.35, '#ffe066', g, 0, 2.4 - i * 0.12, -0.6 - i * 0.6, o, 4); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; ball(0.12, '#ffe066', g, Math.cos(a) * 2.6, 4.6 + Math.sin(a * 3) * 0.3, Math.sin(a) * 2.6, [1, 1, 1], { em: '#ffe066', ei: 1.2 }); }
  return g;
}
const rand = (a, b) => a + Math.random() * (b - a);

// KayKit 模型上色（骷髏、暗影騎士）
export function tinted(gltfScene, clone, { color = null, mix = 0.5, scale = 1, show = null, emissive = null } = {}) {
  const m = clone(gltfScene); m.scale.setScalar(scale);
  m.traverse(o => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    if (color) o.material.color.lerp(new THREE.Color(color), mix);
    if (emissive) { o.material.emissive = new THREE.Color(emissive); o.material.emissiveIntensity = 0.25; }
    if (show && /Sword|Shield|Staff|Wand|Spellbook|Helmet|Cape|Hat/.test(o.name)) o.visible = show.includes(o.name);
  });
  return m;
}

// 全部怪物清單：章節、名稱、類型（小怪／中Boss／章Boss）、造型
export const ROSTER = [
  { ch: 1, name: '果凍史萊姆', kind: '小怪', make: () => slime() },
  { ch: 1, name: '噴噴菇', kind: '小怪', make: () => mushroom() },
  { ch: 1, name: '小骷髏兵', kind: '小怪', kay: 'Skeleton_Minion' },
  { ch: 1, name: '迷途骷髏將軍', kind: '中Boss・第7關', kay: 'Skeleton_Warrior', tint: { color: '#c9b8ff', mix: 0.25, scale: 1.3 } },
  { ch: 1, name: '史萊姆國王', kind: '中Boss・第14關', make: slimeKing },
  { ch: 1, name: '草冠王', kind: '章Boss・第20關', make: grassKing },
  { ch: 2, name: '小樹精', kind: '小怪', make: sprite },
  { ch: 2, name: '蜜蜂兵', kind: '小怪', make: () => bee() },
  { ch: 2, name: '糖果蝸牛', kind: '小怪', make: snail },
  { ch: 2, name: '毒刺蜂隊長', kind: '中Boss・第27關', make: () => bee(1.5, true) },
  { ch: 2, name: '古樹守衛', kind: '中Boss・第34關', make: treeGuard },
  { ch: 2, name: '蜂后巨樹', kind: '章Boss・第40關', make: queenTree },
  { ch: 3, name: '仙人掌拳手', kind: '小怪', make: cactus },
  { ch: 3, name: '骷髏弓手', kind: '小怪', kay: 'Skeleton_Rogue', tint: { color: '#ffe0a8', mix: 0.2 } },
  { ch: 3, name: '沙蠍', kind: '小怪', make: () => scorpion() },
  { ch: 3, name: '骷髏法師', kind: '中Boss・第47關', kay: 'Skeleton_Mage', tint: { color: '#b98cff', mix: 0.3, scale: 1.3 } },
  { ch: 3, name: '岩甲蠍王', kind: '中Boss・第54關', make: () => scorpion(1.6, true, '#9a8a7a') },
  { ch: 3, name: '砂漏領主', kind: '章Boss・第60關', make: hourglassLord },
  { ch: 4, name: '雪球怪', kind: '小怪', make: snowball },
  { ch: 4, name: '冰靈', kind: '小怪', make: iceSpirit },
  { ch: 4, name: '企鵝兵', kind: '小怪', make: penguin },
  { ch: 4, name: '冰晶狼', kind: '中Boss・第67關', make: iceWolf },
  { ch: 4, name: '雪人大叔', kind: '中Boss・第74關', make: snowman },
  { ch: 4, name: '霜角巨像', kind: '章Boss・第80關', make: frostColossus },
  { ch: 5, name: '暗影騎士', kind: '小怪', kay: 'Knight', tint: { color: '#2a2040', mix: 0.65, emissive: '#5a2fa0', show: ['1H_Sword', 'Spike_Shield', 'Knight_Helmet', 'Knight_Cape'] } },
  { ch: 5, name: '符文魔像', kind: '小怪', make: golem },
  { ch: 5, name: '星燈幽靈', kind: '小怪', make: wisp },
  { ch: 5, name: '暗影騎士長', kind: '中Boss・第87關', kay: 'Knight', tint: { color: '#1a1030', mix: 0.75, emissive: '#a02f6a', scale: 1.35, show: ['2H_Sword', 'Knight_Helmet', 'Knight_Cape'] } },
  { ch: 5, name: '雙子護法', kind: '中Boss・第94關', twin: true },
  { ch: 5, name: '混沌星龍', kind: '最終魔王・第100關', make: dragon },
];
export const CHAPTERS = ['', '第 1 章 微光草原', '第 2 章 糖霜森林', '第 3 章 晶鹽沙海', '第 4 章 雪絨高地', '第 5 章 星塵要塞'];

// 遊戲內用的程式生成怪物（名稱 → 建模函式）
export const BUILD = {
  slime: () => slime(), mushroom: () => mushroom(), slimeKing, grassKing,
  sprite, bee: () => bee(), beeCaptain: () => bee(1.5, true), snail, treeGuard, queenTree,
  cactus, scorpion: () => scorpion(), rockScorpion: () => scorpion(1.6, true, '#9a8a7a'), hourglassLord,
  snowball, iceSpirit, penguin, iceWolf, snowman, frostColossus,
  golem, wisp, dragon,
};
