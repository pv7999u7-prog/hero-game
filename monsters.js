// 星光勇者 · 全部怪物造型（原創，程式生成；骷髏／騎士類用 KayKit CC0 模型上色）
import * as THREE from 'three';
import { polishAll } from './mobs2.js?v=20261226b';

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.6, metalness: 0, flatShading: o.flat ?? false, transparent: o.op !== undefined, opacity: o.op ?? 1, emissive: o.em ?? '#000000', emissiveIntensity: o.ei ?? 0.6 });
const mesh = (geo, mat, x = 0, y = 0, z = 0, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent && parent.add(m); return m; };
const ball = (r, color, p, x, y, z, s = [1, 1, 1], o) => { const m = mesh(new THREE.SphereGeometry(r, ...(r < 0.09 ? [7, 5] : r < 0.16 ? [9, 7] : r < 0.3 ? [13, 9] : [18, 14])), M(color, o), x, y, z, p); m.scale.set(...s); return m; };
const cyl = (r0, r1, h, color, p, x, y, z, o) => mesh(new THREE.CylinderGeometry(r0, r1, h, 12), M(color, o), x, y, z, p);
const cone = (r, h, color, p, x, y, z, o, seg = 10) => mesh(new THREE.ConeGeometry(r, h, seg), M(color, o), x, y, z, p);
const box = (w, h, d, color, p, x, y, z, o) => mesh(new THREE.BoxGeometry(w, h, d), M(color, o), x, y, z, p);

export function eyes(p, y, z, spread, size, { angry = false, blush = true, color = '#2b2140' } = {}) {
  const dark = new THREE.MeshBasicMaterial({ color }), hi = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  [-1, 1].forEach(s => {
    const e = mesh(new THREE.SphereGeometry(size, 10, 8), dark, s * spread, y, z, p); e.scale.set(1, 1.25, 0.6);
    mesh(new THREE.SphereGeometry(size * 0.4, 8, 6), hi, s * spread + size * 0.3, y + size * 0.45, z + size * 0.4, p);
    mesh(new THREE.SphereGeometry(size * 0.2, 6, 5), hi, s * spread - size * 0.35, y - size * 0.55, z + size * 0.46, p);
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

// ---------- 新增 15 種原創小怪（各章 3 種） ----------
// 第 1 章：泡泡蛙、刺球蝟、蒲公英精
function frogBubble() {
  const g = new THREE.Group();
  // 圓滾滾綠青蛙身＋大奶油肚
  ball(0.56, '#4ec458', g, 0, 0.50, -0.02, [1.18, 0.88, 1.05]);
  ball(0.46, '#fff4bf', g, 0, 0.44, 0.28, [1.05, 0.85, 0.82]);
  ball(0.28, '#e8f9c8', g, 0, 0.56, 0.48, [1.12, 0.68, 0.70]);
  // 背部斑點
  [[0, 0.82, -0.34, 0.14], [-0.34, 0.72, -0.24, 0.11], [0.34, 0.72, -0.24, 0.11]].forEach(([x, y, z, r]) => ball(r, '#2f963d', g, x, y, z, [1, 0.55, 1]));
  // 頭頂雙眼鼓包＋大眼＋腮紅＋大嘴微笑
  [-1, 1].forEach(s => {
    ball(0.24, '#4ec458', g, s * 0.30, 1.04, 0.18);
    mesh(new THREE.CircleGeometry(0.095, 10), new THREE.MeshBasicMaterial({ color: '#ff8fb3', transparent: true, opacity: 0.78 }), s * 0.36, 0.80, 0.52, g);
  });
  eyes(g, 1.06, 0.39, 0.30, 0.11, { blush: false });
  box(0.44, 0.055, 0.08, '#24582b', g, 0, 0.72, 0.56);
  // 嘴角鼓起透明大泡泡＋高光＋飄起小泡泡
  ball(0.23, '#b8f2ff', g, 0.54, 0.66, 0.48, [1.05, 0.96, 1.0], { r: 0.08, op: 0.68, em: '#66d4ff', ei: 0.28 });
  ball(0.055, '#ffffff', g, 0.47, 0.74, 0.67, [1, 0.8, 0.5], { em: '#ffffff', ei: 0.8 });
  ball(0.10, '#d8f8ff', g, 0.72, 0.98, 0.50, [1, 1, 1], { r: 0.08, op: 0.74, em: '#88e2ff', ei: 0.28 });
  ball(0.065, '#e8fbff', g, 0.60, 1.20, 0.42, [1, 1, 1], { r: 0.08, op: 0.74, em: '#88e2ff', ei: 0.28 });
  // 後腿蹼足＋短前手
  [-1, 1].forEach(s => {
    ball(0.25, '#42b34c', g, s * 0.56, 0.26, -0.04, [0.85, 0.85, 1.22]);
    ball(0.23, '#3aa344', g, s * 0.54, 0.07, 0.24, [1.05, 0.30, 1.35]);
    [-0.1, 0, 0.1].forEach(dx => ball(0.06, '#3aa344', g, s * 0.54 + dx, 0.05, 0.50, [0.9, 0.5, 1.2]));
    const arm = cyl(0.075, 0.065, 0.34, '#4ec458', g, s * 0.50, 0.40, 0.34);
    arm.rotation.z = s * 0.65; arm.rotation.x = 0.4;
    ball(0.095, '#3aa344', g, s * 0.36, 0.28, 0.44, [1, 0.55, 1.1]);
  });
  return g;
}

function hedgehog() {
  const g = new THREE.Group();
  const ctr = new THREE.Vector3(0, 0.62, -0.06);
  // 圓滾刺球背甲
  ball(0.55, '#7d4e32', g, ctr.x, ctr.y, ctr.z, [1.05, 1.0, 1.06]);
  // 放射狀層層尖刺（避開正面臉部）
  const up = new THREE.Vector3(0, 1, 0);
  const rings = [
    { lat: 1.34, n: 4 }, { lat: 0.94, n: 10 }, { lat: 0.48, n: 14 }, { lat: 0.0, n: 14 }, { lat: -0.48, n: 10 }
  ];
  let idx = 0;
  for (const rg of rings) {
    for (let i = 0; i < rg.n; i++) {
      const lon = (i + (idx % 2) * 0.5) / rg.n * Math.PI * 2;
      const dir = new THREE.Vector3(Math.cos(rg.lat) * Math.sin(lon), Math.sin(rg.lat), Math.cos(rg.lat) * Math.cos(lon));
      if (dir.z > 0.34 && dir.y > -0.55 && dir.y < 0.65 && Math.abs(dir.x) < 0.66) continue;
      const sp = cone(0.11, 0.36, (i + idx) % 2 ? '#59331e' : '#a87448', g, ctr.x + dir.x * 0.54, ctr.y + dir.y * 0.52, ctr.z + dir.z * 0.56, { flat: true }, 7);
      sp.quaternion.setFromUnitVectors(up, dir);
      idx++;
    }
  }
  // 奶油小臉＋尖鼻頭＋圓小耳＋大眼＋貼臉腮紅
  ball(0.41, '#ffe4c4', g, 0, 0.56, 0.24, [0.98, 0.88, 0.88]);
  cone(0.15, 0.30, '#ffe4c4', g, 0, 0.50, 0.65).rotation.x = Math.PI / 2;
  ball(0.075, '#3b241a', g, 0, 0.51, 0.80);
  [-1, 1].forEach(s => {
    ball(0.13, '#7d4e32', g, s * 0.34, 0.88, 0.24, [0.9, 1.1, 0.45]);
    ball(0.08, '#ffb3c4', g, s * 0.34, 0.88, 0.29, [0.85, 1.0, 0.35]);
    ball(0.13, '#6b422a', g, s * 0.26, 0.10, 0.32, [0.9, 0.7, 1.2]);
    ball(0.14, '#6b422a', g, s * 0.34, 0.11, -0.22, [0.95, 0.7, 1.2]);
    mesh(new THREE.CircleGeometry(0.075, 10), new THREE.MeshBasicMaterial({ color: '#ff8fb3', transparent: true, opacity: 0.72 }), s * 0.24, 0.54, 0.56, g);
  });
  eyes(g, 0.65, 0.57, 0.15, 0.085, { blush: false });
  return g;
}

function dandelion() {
  const g = new THREE.Group();
  // 草葉小根腳
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + 0.3;
    const f = ball(0.14, '#44a852', g, Math.cos(a) * 0.21, 0.06, Math.sin(a) * 0.21, [0.8, 0.42, 1.45]);
    f.rotation.y = -a + Math.PI / 2;
  }
  // 綠莖身體＋鋸齒花萼領子
  cyl(0.15, 0.24, 0.58, '#5ec968', g, 0, 0.34, 0);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const sep = cone(0.10, 0.26, '#3d9949', g, Math.cos(a) * 0.24, 0.64, Math.sin(a) * 0.24, { flat: true }, 6);
    sep.rotation.z = -Math.cos(a) * 1.1; sep.rotation.x = Math.sin(a) * 1.1;
  }
  // 兩片大綠葉手臂
  [-1, 1].forEach(s => {
    const st = cyl(0.045, 0.045, 0.22, '#4fb85a', g, s * 0.25, 0.44, 0.04);
    st.rotation.z = s * 1.1;
    const lf = ball(0.24, '#70de78', g, s * 0.47, 0.52, 0.08, [1.28, 0.26, 0.72]);
    lf.rotation.z = s * 0.35; lf.rotation.y = s * -0.2;
  });
  // 圓潤蓬鬆白色蒲公英球頭（細密絨球＋飄散輕盈棉絮）
  const hc = new THREE.Vector3(0, 1.00, 0);
  ball(0.41, '#fffef7', g, hc.x, hc.y, hc.z, [1.02, 0.98, 1.0], { r: 0.96 });
  for (let ring = 0; ring < 3; ring++) {
    const lat = (ring - 1) * 0.65;
    const cnt = ring === 1 ? 12 : 8;
    for (let i = 0; i < cnt; i++) {
      const lon = (i + ring * 0.5) / cnt * Math.PI * 2;
      const vx = Math.cos(lat) * Math.sin(lon), vy = Math.sin(lat), vz = Math.cos(lat) * Math.cos(lon);
      if (vz > 0.62 && Math.abs(vy) < 0.45 && Math.abs(vx) < 0.55) continue;
      ball(0.16, (i + ring) % 2 ? '#ffffff' : '#f2f7ff', g, hc.x + vx * 0.35, hc.y + vy * 0.33, hc.z + vz * 0.34, [1, 1, 1], { r: 0.98 });
    }
  }
  ball(0.17, '#ffffff', g, hc.x, hc.y + 0.36, hc.z, [1.1, 0.95, 1.1], { r: 0.98 });
  // 3 朵輕盈準備飄飛的蒲公英小絮球（不似平帽）
  [[-0.28, 0.38, 0.08, 0.45], [0.28, 0.40, -0.02, -0.45], [0.04, 0.44, -0.14, -0.08]].forEach(([dx, dy, dz, rz]) => {
    const sp = new THREE.Group(); sp.position.set(hc.x + dx, hc.y + dy, hc.z + dz); sp.rotation.z = rz; g.add(sp);
    cyl(0.010, 0.010, 0.16, '#c8d6a8', sp, 0, 0.07, 0);
    ball(0.068, '#ffffff', sp, 0, 0.17, 0, [1.15, 0.95, 1.15], { op: 0.92, r: 0.98 });
    ball(0.05, '#f2f8ff', sp, 0.045, 0.19, 0.02, [1, 1, 1], { op: 0.85, r: 0.98 });
    ball(0.05, '#f2f8ff', sp, -0.045, 0.19, -0.02, [1, 1, 1], { op: 0.85, r: 0.98 });
  });
  // 大眼睛與貼臉腮紅在蓬鬆白球正面
  eyes(g, 1.00, 0.40, 0.14, 0.082, { blush: false });
  [-1, 1].forEach(s => mesh(new THREE.CircleGeometry(0.07, 10), new THREE.MeshBasicMaterial({ color: '#ff8fb3', transparent: true, opacity: 0.72 }), s * 0.24, 0.90, 0.39, g));
  g.scale.setScalar(0.93);
  return g;
}

// 第 2 章：橡果炸彈鼠、藤蔓花、螢火蟲護士
function acornBomb() {
  const g = new THREE.Group();
  // 圓滾小老鼠身體＋奶油肚＋小腳
  ball(0.34, '#a39188', g, 0, 0.36, -0.04, [1.04, 1.08, 0.96]);
  ball(0.24, '#faefe2', g, 0, 0.34, 0.12, [0.95, 0.98, 0.72]);
  // 清楚的大鼠頭在上方（不再被橡果擋住）
  ball(0.30, '#a39188', g, 0, 0.82, 0.00, [1.06, 0.94, 1.0]);
  cone(0.11, 0.21, '#c4b3a8', g, 0, 0.78, 0.32).rotation.x = Math.PI / 2;
  ball(0.055, '#ff85a8', g, 0, 0.79, 0.42);
  // 顯眼大圓鼠耳＋腳掌＋向前緊抱胸前橡果的雙臂
  [-1, 1].forEach(s => {
    ball(0.20, '#a39188', g, s * 0.30, 1.05, -0.04, [1.0, 1.0, 0.34]);
    ball(0.13, '#ffa8c4', g, s * 0.30, 1.05, 0.00, [0.92, 0.92, 0.28]);
    ball(0.12, '#f2b8c6', g, s * 0.17, 0.055, 0.12, [0.88, 0.45, 1.42]);
    const arm = cyl(0.058, 0.055, 0.36, '#a39188', g, s * 0.32, 0.46, 0.18);
    arm.rotation.x = 1.25; arm.rotation.z = s * 0.36;
    ball(0.075, '#f2b8c6', g, s * 0.28, 0.44, 0.38);
  });
  // 捲曲粉紅鼠尾
  [[0, 0.18, -0.36], [0.10, 0.24, -0.48], [0.20, 0.40, -0.54], [0.16, 0.56, -0.46]].forEach(([x, y, z], i) => ball(0.054 - i * 0.006, '#f09eb5', g, x, y, z));
  // 調皮大眼＋貼臉腮紅＋銳利 V 眉
  eyes(g, 0.87, 0.28, 0.125, 0.072, { blush: false });
  [-1, 1].forEach(s => {
    const br = box(0.145, 0.034, 0.03, '#4a3530', g, s * 0.125, 0.97, 0.30); br.rotation.z = s * 0.32;
    mesh(new THREE.CircleGeometry(0.06, 10), new THREE.MeshBasicMaterial({ color: '#ff8fb3', transparent: true, opacity: 0.76 }), s * 0.22, 0.78, 0.28, g);
  });
  // 緊緊抱在胸前的超大顆點燃引信橡果炸彈（斜靠胸口、帽蓋朝上、火花向右外側冒出）
  const bomb = new THREE.Group(); bomb.position.set(0.05, 0.39, 0.42); bomb.rotation.set(0.20, 0.14, -0.34); g.add(bomb);
  ball(0.24, '#b55022', bomb, 0, 0, 0, [1.0, 1.08, 1.0], { r: 0.25 });
  cone(0.082, 0.12, '#b55022', bomb, 0, -0.25, 0).rotation.x = Math.PI;
  mesh(new THREE.SphereGeometry(0.28, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.50), M('#59331c', { flat: true }), 0, 0.04, 0, bomb);
  const rim = mesh(new THREE.TorusGeometry(0.265, 0.048, 6, 16), M('#734427'), 0, 0.05, 0, bomb); rim.rotation.x = Math.PI / 2;
  // 粗導火線＋超顯眼燃燒火花
  const f1 = cyl(0.026, 0.030, 0.19, '#e6cc96', bomb, 0.06, 0.35, 0); f1.rotation.z = -0.45;
  mesh(new THREE.OctahedronGeometry(0.115, 0), M('#ff4014', { em: '#ff3810', ei: 1.45, flat: true }), 0.14, 0.45, 0, bomb);
  ball(0.068, '#fff67a', bomb, 0.14, 0.45, 0.03, [1, 1, 1], { em: '#ffe040', ei: 1.5 });
  [[0.25, 0.50, 0.05], [0.04, 0.54, 0.04], [0.22, 0.36, 0.09]].forEach(([x, y, z]) => ball(0.032, '#ffe055', bomb, x, y, z, [1, 1, 1], { em: '#ffae20', ei: 1.3 }));
  return g;
}

function vineFlower() {
  const g = new THREE.Group();
  // 紮根地面的粗壯藤蔓腳＋葉片（確保 y >= 0）
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + 0.2;
    const vx = Math.cos(a), vz = Math.sin(a);
    const v1 = cyl(0.075, 0.10, 0.34, '#2d8a47', g, vx * 0.24, 0.18, vz * 0.24);
    v1.rotation.z = -vx * 1.12; v1.rotation.x = vz * 1.12;
    ball(0.095, '#3ea859', g, vx * 0.42, 0.08, vz * 0.42, [1.2, 0.65, 1.2]);
    cone(0.038, 0.12, '#c8f078', g, vx * 0.32, 0.26, vz * 0.32, { flat: true }, 5);
  }
  [-1, 1].forEach(s => {
    const lf = ball(0.22, '#54c968', g, s * 0.40, 0.34, 0.06, [1.28, 0.22, 0.76]);
    lf.rotation.z = s * 0.25;
  });
  // 彎曲主莖
  const s1 = cyl(0.13, 0.17, 0.40, '#389e52', g, 0, 0.26, -0.04); s1.rotation.x = -0.14;
  const s2 = cyl(0.12, 0.14, 0.40, '#3ea859', g, 0, 0.58, -0.02); s2.rotation.x = 0.24;
  // 大花頭（8 片大花瓣＋內指尖牙大嘴＋兇萌眉眼）
  const head = new THREE.Group(); head.position.set(0, 0.94, 0.12); head.rotation.x = 0.10; g.add(head);
  ball(0.30, '#36994d', head, 0, 0, -0.16);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + 0.2;
    const pt = ball(0.21, i % 2 ? '#ff5484' : '#ff6b96', head, Math.cos(a) * 0.42, Math.sin(a) * 0.42, -0.02, [1.25, 0.72, 0.30]);
    pt.rotation.z = a;
    ball(0.085, '#ffd859', head, Math.cos(a) * 0.30, Math.sin(a) * 0.30, 0.04, [1, 1, 0.4]);
  }
  // 張開的尖牙花嘴（牙齒朝口內指）＋舌頭
  ball(0.26, '#4d142c', head, 0, -0.05, 0.06, [1.12, 0.90, 0.72]);
  mesh(new THREE.TorusGeometry(0.28, 0.072, 8, 18), M('#e83868'), 0, -0.05, 0.14, head);
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    const th = cone(0.044, 0.13, '#ffffff', head, Math.cos(a) * 0.25, -0.05 + Math.sin(a) * 0.23, 0.19, { flat: true }, 5);
    th.rotation.z = a + Math.PI / 2;
  }
  ball(0.11, '#ff8cb0', head, 0, -0.15, 0.22, [1.1, 0.45, 1.2]);
  // 眉眼獨立於花嘴上方（銳利 V 眉）
  eyes(head, 0.26, 0.24, 0.14, 0.075, { blush: false });
  [-1, 1].forEach(s => { const br = box(0.16, 0.036, 0.03, '#4a1830', head, s * 0.14, 0.36, 0.26); br.rotation.z = s * 0.35; });
  g.scale.setScalar(0.94);
  return g;
}

function fireflyNurse() {
  const g = new THREE.Group();
  const body = new THREE.Group(); body.position.y = 0.78; g.add(body);
  // 深藍螢火蟲身體＋白色護理圍裙
  ball(0.26, '#3f4c73', body, 0, 0.06, 0.04, [0.95, 1.05, 0.95]);
  box(0.25, 0.24, 0.10, '#ffffff', body, 0, 0.02, 0.24);
  // 發光大燈籠肚子（金黃發光＋柔光外暈）
  const belt = mesh(new THREE.TorusGeometry(0.23, 0.048, 6, 16), M('#2e3754'), 0, -0.11, -0.02, body); belt.rotation.x = Math.PI / 2;
  ball(0.34, '#fff685', body, 0, -0.30, -0.08, [1.02, 0.96, 1.12], { em: '#ffe23d', ei: 0.95, r: 0.2 });
  ball(0.40, '#fff9b0', body, 0, -0.30, -0.08, [1.02, 0.96, 1.12], { op: 0.26, em: '#ffe866', ei: 0.65 });
  // 圓頭＋大眼＋貼臉腮紅＋發光觸角
  ball(0.26, '#4c5b87', body, 0, 0.36, 0.12);
  eyes(body, 0.36, 0.36, 0.11, 0.068, { blush: false });
  [-1, 1].forEach(s => {
    mesh(new THREE.CircleGeometry(0.055, 10), new THREE.MeshBasicMaterial({ color: '#ff8fb3', transparent: true, opacity: 0.78 }), s * 0.18, 0.28, 0.35, body);
    const ant = cyl(0.017, 0.017, 0.24, '#3a4668', body, s * 0.13, 0.60, 0.23);
    ant.rotation.z = s * -0.4; ant.rotation.x = 0.35;
    ball(0.048, '#fff475', body, s * 0.18, 0.72, 0.29, [1, 1, 1], { em: '#ffe040', ei: 1.1 });
    // 雙層薄荷透明翅膀
    const w1 = ball(0.33, '#b8fff0', body, s * 0.42, 0.20, -0.18, [1.15, 0.48, 0.18], { op: 0.65, em: '#66ffd8', ei: 0.25 });
    w1.rotation.z = s * 0.35; w1.rotation.y = s * -0.35;
    const w2 = ball(0.21, '#d4fff6', body, s * 0.33, -0.04, -0.20, [1.05, 0.42, 0.16], { op: 0.58, em: '#66ffd8', ei: 0.2 });
    w2.rotation.z = s * -0.25; w2.rotation.y = s * -0.3;
    const arm = cyl(0.042, 0.042, 0.23, '#4c5b87', body, s * 0.25, 0.08, 0.18);
    arm.rotation.z = s * 0.65; arm.rotation.x = 0.5;
  });
  // 手捧粉紅愛心治療球
  ball(0.11, '#ff78a8', body, 0, 0.02, 0.36, [1.1, 0.95, 0.85], { em: '#ff5c94', ei: 0.5 });
  // 白色護士帽＋粉紅十字
  const cap = new THREE.Group(); cap.position.set(0, 0.62, 0.12); cap.rotation.x = -0.1; body.add(cap);
  box(0.45, 0.21, 0.22, '#ffffff', cap, 0, 0.08, 0);
  box(0.49, 0.055, 0.24, '#eef4ff', cap, 0, -0.02, 0);
  box(0.18, 0.062, 0.04, '#ff4a8a', cap, 0, 0.09, 0.12);
  box(0.062, 0.18, 0.04, '#ff4a8a', cap, 0, 0.09, 0.12);
  return g;
}

// 第 3 章：沙蟲、回旋鏢蜥蜴、木乃伊兔
function sandWorm() {
  const g = new THREE.Group();
  // 鑽出地面的沙土堆圈（貼齊 y >= 0）
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2;
    const r = 0.22 + (i % 2) * 0.04;
    ball(r, i % 2 ? '#e3be7a' : '#cfa35a', g, Math.cos(a) * 0.44, r * 0.68, Math.sin(a) * 0.44 - 0.06, [1.15, 0.64, 1.15], { flat: true });
  }
  // 彎曲的分節沙蟲身體＋背脊晶刺
  const segs = [
    [0, 0.28, -0.22, 0.36], [0, 0.52, -0.26, 0.35], [0, 0.78, -0.20, 0.35],
    [0, 1.00, -0.04, 0.36], [0, 1.04, 0.16, 0.37],
  ];
  segs.forEach(([x, y, z, r], i) => {
    ball(r, i % 2 ? '#d69f54' : '#e8be76', g, x, y, z, [1.04, 0.96, 1.02]);
    if (i < 4) {
      const ring = mesh(new THREE.TorusGeometry(r * 0.92, 0.050, 6, 16), M('#bd803b'), x, y - 0.04, z, g);
      ring.rotation.x = Math.PI / 2 - i * 0.24;
    }
    if (i >= 1 && i <= 3) {
      const sp = cone(0.075, 0.24, '#aef2ff', g, 0, y + 0.25, z - 0.24, { flat: true, em: '#58d0ff', ei: 0.45 }, 5);
      sp.rotation.x = -0.7;
    }
  });
  // 大嘴蟲頭（深暗口腔＋一圈醒目發光晶鹽利齒＋兇萌眉眼）
  const head = new THREE.Group(); head.position.set(0, 1.04, 0.42); g.add(head);
  cyl(0.29, 0.24, 0.24, '#3d1910', head, 0, -0.04, 0.08).rotation.x = Math.PI / 2;
  mesh(new THREE.CircleGeometry(0.28, 18), new THREE.MeshBasicMaterial({ color: '#2b0e08' }), 0, -0.04, 0.17, head);
  mesh(new THREE.TorusGeometry(0.30, 0.08, 8, 18), M('#d99e56'), 0, -0.04, 0.16, head);
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const rx = Math.cos(a), ry = Math.sin(a);
    const th = cone(0.068, 0.24, '#c8f8ff', head, rx * 0.26, -0.04 + ry * 0.26, 0.22, { flat: true, em: '#4fd2ff', ei: 0.65 }, 5);
    th.quaternion.setFromUnitVectors(up, new THREE.Vector3(-rx * 0.72, -ry * 0.72, 0.68).normalize());
  }
  eyes(head, 0.29, 0.14, 0.16, 0.08, { blush: false });
  [-1, 1].forEach(s => { const br = box(0.18, 0.04, 0.03, '#4a2818', head, s * 0.16, 0.40, 0.17); br.rotation.z = s * 0.35; });
  return g;
}

function boomerangLizard() {
  const g = new THREE.Group();
  // 直立沙漠蜥蜴身體＋奶油腹
  ball(0.33, '#47b897', g, 0, 0.60, 0, [0.95, 1.25, 0.90]);
  ball(0.24, '#f7eed2', g, 0, 0.56, 0.15, [0.85, 1.15, 0.65]);
  // 粗壯後腿＋三趾腳＋側彎長尾巴
  [-1, 1].forEach(s => {
    ball(0.16, '#3ca385', g, s * 0.22, 0.28, -0.02, [0.9, 1.15, 1.0]);
    cyl(0.08, 0.07, 0.26, '#3ca385', g, s * 0.22, 0.14, 0.02);
    ball(0.14, '#369478', g, s * 0.22, 0.06, 0.14, [1.0, 0.4, 1.45]);
  });
  [[-0.04, 0.28, -0.32, 0.18], [-0.14, 0.24, -0.52, 0.14], [-0.28, 0.28, -0.68, 0.11], [-0.42, 0.36, -0.78, 0.075]].forEach(([x, y, z, r]) => {
    ball(r, '#47b897', g, x, y, z);
    cone(r * 0.42, r * 1.15, '#f09a3e', g, x, y + r * 0.95, z, { flat: true }, 5);
  });
  // 頭＋吻部＋大眼＋護目鏡＋紅圍巾
  ball(0.27, '#47b897', g, 0, 1.14, 0.08, [1.02, 0.95, 1.05]);
  ball(0.20, '#56c7a5', g, 0, 1.08, 0.34, [1.05, 0.65, 1.12]);
  eyes(g, 1.18, 0.33, 0.14, 0.072, { blush: false });
  [-1, 1].forEach(s => mesh(new THREE.CircleGeometry(0.06, 10), new THREE.MeshBasicMaterial({ color: '#ff8fb3', transparent: true, opacity: 0.72 }), s * 0.22, 1.09, 0.33, g));
  // 額頭沙漠護目鏡
  const strap = mesh(new THREE.TorusGeometry(0.26, 0.032, 6, 18), M('#6b4328'), 0, 1.30, 0.08, g); strap.rotation.x = Math.PI / 2 - 0.15;
  [-1, 1].forEach(s => {
    cyl(0.10, 0.10, 0.07, '#d49b38', g, s * 0.12, 1.32, 0.32).rotation.x = Math.PI / 2;
    cyl(0.075, 0.075, 0.08, '#ffe066', g, s * 0.12, 1.32, 0.33, { em: '#ffca38', ei: 0.35 }).rotation.x = Math.PI / 2;
  });
  // 紅橘色圍巾＋飄帶
  const sc = mesh(new THREE.TorusGeometry(0.26, 0.075, 8, 18), M('#eb4d3b'), 0, 0.92, 0.04, g); sc.rotation.x = Math.PI / 2;
  const tail1 = box(0.16, 0.34, 0.05, '#eb4d3b', g, -0.32, 0.80, -0.10); tail1.rotation.z = -0.55; tail1.rotation.y = 0.4;
  const tail2 = box(0.14, 0.24, 0.05, '#ffd04d', g, -0.46, 0.66, -0.18); tail2.rotation.z = -0.8;
  // 左平衡手＋右舉起彎月形大回旋刃
  const lArm = cyl(0.06, 0.055, 0.36, '#47b897', g, -0.36, 0.72, 0.10); lArm.rotation.z = -0.85;
  const rArm = cyl(0.06, 0.055, 0.38, '#47b897', g, 0.36, 0.82, 0.22); rArm.rotation.z = 1.05; rArm.rotation.x = 0.55;
  const boom = new THREE.Group(); boom.position.set(0.56, 0.94, 0.38); boom.rotation.set(0.15, -0.45, -0.25); g.add(boom);
  // 圓弧彎月回旋刃（7 段弧形片＋橘金刃緣）
  const arcR = 0.34;
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.34;
    const bx = Math.cos(a) * arcR - 0.22, by = Math.sin(a) * arcR;
    const seg = box(0.11, 0.14, 0.042, '#ffe8a8', boom, bx, by, 0); seg.rotation.z = a;
    const edge = box(0.045, 0.145, 0.048, '#ff7f24', boom, bx + Math.cos(a) * 0.048, by + Math.sin(a) * 0.048, 0); edge.rotation.z = a;
  }
  box(0.12, 0.12, 0.065, '#2b6e5e', boom, arcR - 0.22, 0, 0);
  return g;
}

function mummyRabbit() {
  const g = new THREE.Group();
  // 深色內襯身軀＋厚實交疊的粗繃帶圈
  ball(0.28, '#6e5842', g, 0, 0.45, 0, [0.98, 1.18, 0.90]);
  [
    [0.22, 0.30, 0.095, 0.16, -0.08, '#efe1be'],
    [0.37, 0.33, 0.100, -0.14, 0.10, '#faf1da'],
    [0.53, 0.32, 0.100, 0.18, 0.06, '#e0cca2'],
    [0.68, 0.28, 0.092, -0.15, -0.09, '#f5ead0'],
  ].forEach(([y, r, tube, rx, rz, col]) => {
    const t = mesh(new THREE.TorusGeometry(r, tube, 8, 18), M(col, { r: 0.85 }), 0, y, 0, g);
    t.rotation.set(Math.PI / 2 + rx, 0, rz);
  });
  ball(0.16, '#f5ebd3', g, 0, 0.28, -0.37);
  [-1, 1].forEach(s => {
    ball(0.15, '#e6d5b0', g, s * 0.18, 0.08, 0.12, [0.90, 0.56, 1.45]);
    const arm = cyl(0.072, 0.068, 0.38, '#efe1be', g, s * 0.32, 0.60, 0.24);
    arm.rotation.x = 1.25; arm.rotation.z = s * 0.15;
    // 手臂加粗繃帶環
    const aw = mesh(new THREE.TorusGeometry(0.075, 0.036, 6, 12), M('#faf1da'), s * 0.31, 0.63, 0.32, g);
    aw.rotation.x = 0.3;
    ball(0.085, '#e0cca2', g, s * 0.30, 0.66, 0.44);
  });
  // 左手腕垂下的寬厚捲曲繃帶帶子
  const rb1 = box(0.115, 0.22, 0.045, '#faf1da', g, -0.30, 0.54, 0.43); rb1.rotation.z = 0.12; rb1.rotation.y = 0.22;
  const rb1b = box(0.110, 0.18, 0.042, '#e6d5b0', g, -0.33, 0.38, 0.44); rb1b.rotation.z = -0.14; rb1b.rotation.y = 0.18;
  // 厚實繃帶頭＋深邃眼縫＋厚交叉眼帶＋發光青色單眼
  ball(0.28, '#544132', g, 0, 0.99, 0.03);
  [
    [0.82, 0.28, 0.095, 0.12, 0.08, '#f7eed8'],
    [1.13, 0.29, 0.100, -0.14, -0.06, '#faf1da'],
    [1.21, 0.22, 0.085, 0.08, 0.12, '#e2cea4'],
  ].forEach(([y, r, tube, rx, rz, col]) => {
    const t = mesh(new THREE.TorusGeometry(r, tube, 8, 18), M(col, { r: 0.85 }), 0, y, 0.03, g);
    t.rotation.set(Math.PI / 2 + rx, 0, rz);
  });
  box(0.46, 0.17, 0.18, '#1f162e', g, 0, 0.98, 0.26);
  // 粗厚斜跨繃帶遮住左眼
  const patch = box(0.32, 0.14, 0.075, '#f5ead0', g, -0.12, 0.99, 0.35); patch.rotation.z = -0.32;
  ball(0.09, '#5ef2ff', g, 0.12, 0.98, 0.36, [1.0, 1.2, 0.6], { em: '#28d8ff', ei: 1.4 });
  mesh(new THREE.SphereGeometry(0.032, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 0.148, 1.01, 0.40, g);
  // 一豎一折厚實繃帶兔耳（加粗耳環繃帶）
  const rEar = cyl(0.082, 0.10, 0.42, '#efe1be', g, 0.16, 1.38, 0.02); rEar.rotation.z = -0.14;
  [1.30, 1.44].forEach((ey, i) => {
    const et = mesh(new THREE.TorusGeometry(0.092, 0.036, 6, 14), M(i ? '#faf1da' : '#e0cca2'), 0.15 + i * 0.02, ey, 0.02, g);
    et.rotation.x = Math.PI / 2 + (i ? -0.15 : 0.15);
  });
  ball(0.085, '#f5ebd3', g, 0.19, 1.56, 0.02);
  const lEar1 = cyl(0.086, 0.10, 0.28, '#efe1be', g, -0.14, 1.34, 0.02); lEar1.rotation.z = 0.18;
  mesh(new THREE.TorusGeometry(0.095, 0.036, 6, 14), M('#faf1da'), -0.15, 1.36, 0.02, g).rotation.x = Math.PI / 2;
  ball(0.092, '#efe1be', g, -0.18, 1.47, 0.03);
  const lEar2 = cyl(0.072, 0.088, 0.26, '#e0cca2', g, -0.28, 1.42, 0.12); lEar2.rotation.z = 1.25; lEar2.rotation.x = 0.42;
  ball(0.074, '#e0cca2', g, -0.39, 1.37, 0.20);
  // 耳尖垂落的寬厚鬆脫繃帶
  const rb2 = box(0.10, 0.22, 0.038, '#faf1da', g, -0.39, 1.24, 0.21); rb2.rotation.z = 0.16;
  g.scale.setScalar(0.94);
  return g;
}

// 第 4 章：冰錐蝙蝠、雪兔忍者、冰晶龜
function iceBat() {
  const g = new THREE.Group();
  const body = new THREE.Group(); body.position.y = 0.96; g.add(body);
  // 圓滾寒藍蝙蝠身＋毛絨淡藍胸
  ball(0.36, '#4876d4', body, 0, 0, 0, [1.0, 1.05, 0.94]);
  ball(0.24, '#c4e8ff', body, 0, -0.05, 0.22, [0.95, 0.9, 0.68]);
  // 大尖蝙蝠耳＋小毒牙＋暗底金眸＋銳利眉
  [-1, 1].forEach(s => {
    const ear = cone(0.15, 0.42, '#3b64bd', body, s * 0.23, 0.44, 0.02, { flat: true }, 6);
    ear.rotation.z = s * -0.26;
    const inE = cone(0.085, 0.24, '#a8e6ff', body, s * 0.23, 0.42, 0.08, { flat: true }, 6);
    inE.rotation.z = s * -0.26;
    cone(0.034, 0.10, '#ffffff', body, s * 0.075, -0.10, 0.35).rotation.x = Math.PI;
    ball(0.08, '#34549e', body, s * 0.12, -0.36, 0.04, [0.9, 0.7, 1.3]);
    // 深藍眼眶＋亮金眼睛＋銳利 V 眉
    ball(0.095, '#1d2d59', body, s * 0.135, 0.09, 0.32, [1.05, 1.2, 0.55]);
    ball(0.072, '#ffe04a', body, s * 0.135, 0.09, 0.35, [1.0, 1.15, 0.5], { em: '#ffca20', ei: 1.1 });
    mesh(new THREE.SphereGeometry(0.025, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffffff' }), s * 0.135 + 0.024, 0.12, 0.39, body);
    const br = box(0.16, 0.036, 0.03, '#1e3266', body, s * 0.14, 0.21, 0.36); br.rotation.z = s * 0.32;
  });
  // 雙側展開冰錐翅膀（深藍翼骨＋半透冰膜＋垂掛銳利冰錐）
  [-1, 1].forEach(s => {
    const wg = new THREE.Group(); wg.position.set(s * 0.28, 0.08, -0.04); body.add(wg);
    const arm1 = cyl(0.048, 0.042, 0.46, '#365cb0', wg, s * 0.20, 0.16, 0); arm1.rotation.z = s * -1.05;
    const arm2 = cyl(0.042, 0.032, 0.44, '#365cb0', wg, s * 0.56, 0.18, -0.04); arm2.rotation.z = s * -1.85;
    const mem = new THREE.Mesh(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0.04, 0), new THREE.Vector3(s * 0.40, 0.28, 0), new THREE.Vector3(s * 0.24, -0.26, 0),
        new THREE.Vector3(s * 0.40, 0.28, 0), new THREE.Vector3(s * 0.78, 0.06, -0.06), new THREE.Vector3(s * 0.24, -0.26, 0),
      ]),
      new THREE.MeshStandardMaterial({ color: '#7cc8ff', transparent: true, opacity: 0.65, side: THREE.DoubleSide, flatShading: true })
    );
    mem.geometry.computeVertexNormals(); wg.add(mem);
    [[0.18, -0.10, 0.38, 0.082], [0.38, 0.02, 0.54, 0.095], [0.56, -0.02, 0.46, 0.085], [0.74, -0.08, 0.36, 0.072]].forEach(([dx, dy, h, r]) => {
      const ic = cone(r, h, '#c4f4ff', wg, s * dx, dy - h * 0.38, -0.02, { flat: true, em: '#4fc4ff', ei: 0.45, op: 0.92 }, 5);
      ic.rotation.x = Math.PI; ic.rotation.z = s * -0.18;
    });
  });
  return g;
}

function snowNinja() {
  const g = new THREE.Group();
  // 明亮藍白雪兔忍者服＋紅腰帶＋雙腳＋澎鬆白兔尾
  cyl(0.24, 0.30, 0.52, '#3d5a99', g, 0, 0.44, 0);
  // 白色交領胸甲與下擺，突顯雪白質感
  box(0.26, 0.38, 0.14, '#f8fcff', g, 0, 0.48, 0.21);
  const belt = mesh(new THREE.TorusGeometry(0.28, 0.055, 6, 16), M('#e63e58'), 0, 0.35, 0, g); belt.rotation.x = Math.PI / 2;
  ball(0.16, '#ffffff', g, 0, 0.28, -0.33);
  [-1, 1].forEach(s => {
    cyl(0.088, 0.082, 0.22, '#ffffff', g, s * 0.14, 0.14, 0);
    ball(0.115, '#3d5a99', g, s * 0.14, 0.06, 0.08, [0.92, 0.55, 1.38]);
  });
  // 純白明亮圓滾兔頭＋膨膨兔頰＋粉紅鼻頭＋大眼＋腮紅＋帥氣忍者眉（不蒙深色面罩！）
  ball(0.32, '#ffffff', g, 0, 0.94, 0.02, [1.06, 0.98, 1.0]);
  [-1, 1].forEach(s => {
    ball(0.14, '#ffffff', g, s * 0.16, 0.85, 0.20, [1.05, 0.88, 0.82]);
    mesh(new THREE.CircleGeometry(0.062, 10), new THREE.MeshBasicMaterial({ color: '#ff8fb3', transparent: true, opacity: 0.78 }), s * 0.23, 0.86, 0.30, g);
  });
  ball(0.048, '#ff7fa8', g, 0, 0.87, 0.34, [1.1, 0.8, 0.8]);
  eyes(g, 0.96, 0.33, 0.13, 0.075, { blush: false });
  [-1, 1].forEach(s => { const br = box(0.15, 0.032, 0.03, '#2b3a67', g, s * 0.13, 1.05, 0.35); br.rotation.z = s * 0.30; });
  // 頸部紅色忍者圍巾（取代遮臉面罩，留出完整雪白兔臉）
  const neckScarf = mesh(new THREE.TorusGeometry(0.25, 0.068, 8, 18), M('#e63e58'), 0, 0.70, 0.02, g); neckScarf.rotation.x = Math.PI / 2;
  // 紅色忍者護額頭帶＋亮銀鐵片＋後飄帶
  const hb = mesh(new THREE.TorusGeometry(0.30, 0.046, 6, 20), M('#e63e58'), 0, 1.14, 0.02, g); hb.rotation.x = Math.PI / 2;
  box(0.20, 0.088, 0.04, '#e6f4ff', g, 0, 1.14, 0.33, { r: 0.2 });
  const ht1 = box(0.09, 0.34, 0.025, '#e63e58', g, -0.14, 1.05, -0.34); ht1.rotation.x = 0.55; ht1.rotation.z = -0.35;
  const ht2 = box(0.08, 0.28, 0.025, '#ff5c77', g, 0.08, 1.03, -0.34); ht2.rotation.x = 0.65; ht2.rotation.z = 0.3;
  // 兩隻醒目修長雪白兔耳＋粉紅內耳
  [-1, 1].forEach(s => {
    const ear = ball(0.115, '#ffffff', g, s * 0.16, 1.40, -0.02, [0.76, 2.25, 0.54]);
    ear.rotation.z = s * -0.18;
    const inE = ball(0.068, '#ff9ec0', g, s * 0.16, 1.39, 0.035, [0.66, 1.8, 0.35]);
    inE.rotation.z = s * -0.18;
  });
  // 左手防守＋右手高舉超大冰銀十字手裡劍
  const lA = cyl(0.06, 0.055, 0.32, '#3d5a99', g, -0.32, 0.56, 0.14); lA.rotation.z = -0.7; lA.rotation.x = 0.6;
  ball(0.08, '#ffffff', g, -0.24, 0.54, 0.28);
  const rA = cyl(0.06, 0.055, 0.36, '#3d5a99', g, 0.38, 0.66, 0.22); rA.rotation.z = 1.1; rA.rotation.x = 0.55;
  ball(0.082, '#ffffff', g, 0.52, 0.70, 0.34);
  const shur = new THREE.Group(); shur.position.set(0.62, 0.76, 0.42); shur.rotation.set(0.15, -0.45, 0.38); g.add(shur);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const bl = cone(0.105, 0.33, '#d4f4ff', shur, Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0, { flat: true, em: '#4fb8ff', ei: 0.42 }, 4);
    bl.rotation.z = a - Math.PI / 2; bl.scale.set(1, 1, 0.28);
  }
  mesh(new THREE.TorusGeometry(0.075, 0.03, 6, 12), M('#3d5a99'), 0, 0, 0, shur);
  g.scale.setScalar(0.93);
  return g;
}

function crystalTurtle() {
  const g = new THREE.Group();
  // 龜腹＋四隻粗短冰藍腿＋小尾巴
  ball(0.52, '#d8f2f8', g, 0, 0.27, 0, [1.05, 0.40, 1.18]);
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz]) => {
    cyl(0.135, 0.155, 0.29, '#589eb0', g, sx * 0.44, 0.145, sz * 0.38);
    ball(0.145, '#6cb8c9', g, sx * 0.46, 0.072, sz * 0.42, [1.0, 0.5, 1.15]);
  });
  cone(0.09, 0.24, '#589eb0', g, 0, 0.23, -0.68).rotation.x = -Math.PI / 2;
  // 可愛龜頭＋大眼＋貼臉腮紅
  cyl(0.125, 0.145, 0.25, '#589eb0', g, 0, 0.35, 0.56).rotation.x = 1.1;
  ball(0.25, '#6cb8c9', g, 0, 0.45, 0.72, [0.95, 0.90, 1.08]);
  eyes(g, 0.49, 0.96, 0.105, 0.068, { blush: false });
  [-1, 1].forEach(s => mesh(new THREE.CircleGeometry(0.052, 10), new THREE.MeshBasicMaterial({ color: '#ff8fb3', transparent: true, opacity: 0.72 }), s * 0.165, 0.41, 0.94, g));
  // 拱形冰岩龜殼＋淡冰殼緣
  const sh = mesh(new THREE.SphereGeometry(0.58, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), M('#366282', { flat: true }), 0, 0.33, 0, g);
  sh.scale.set(1.02, 0.85, 1.16);
  const rim = mesh(new THREE.TorusGeometry(0.57, 0.070, 6, 18), M('#b5e6f5'), 0, 0.35, 0, g); rim.rotation.x = Math.PI / 2; rim.scale.set(1.02, 1.16, 1);
  // 龜殼上發光冰晶簇（多角度稜柱晶體）
  const crystals = [
    [0, 0.88, -0.02, 0.15, 0.68, 0.0, 0.0, '#6ce0ff'],
    [-0.23, 0.78, 0.16, 0.115, 0.52, 0.25, 0.35, '#c4f6ff'],
    [0.25, 0.80, 0.12, 0.115, 0.54, 0.20, -0.38, '#8cc4ff'],
    [-0.25, 0.76, -0.22, 0.115, 0.50, -0.30, 0.38, '#6ce0ff'],
    [0.23, 0.76, -0.24, 0.125, 0.52, -0.32, -0.35, '#c4f6ff'],
    [0, 0.74, 0.35, 0.095, 0.40, 0.48, 0.0, '#b0f0ff'],
    [0, 0.72, -0.40, 0.105, 0.44, -0.52, 0.0, '#88beff'],
  ];
  crystals.forEach(([x, y, z, r, h, rx, rz, col]) => {
    const cg = new THREE.Group(); cg.position.set(x, y, z); cg.rotation.set(rx, 0, rz); g.add(cg);
    const o = { flat: true, em: '#3eb4ff', ei: 0.52, op: 0.92 };
    mesh(new THREE.CylinderGeometry(r * 0.75, r, h * 0.65, 6), M(col, o), 0, 0, 0, cg);
    cone(r * 0.75, h * 0.45, col, cg, 0, h * 0.55, 0, o, 6);
  });
  return g;
}

// 第 5 章：影子貓、南瓜炸彈、暗影分裂體
function shadowCat() {
  const g = new THREE.Group();
  const darkO = { em: '#3a1d6e', ei: 0.38 };
  // 優雅坐姿紫黑貓身＋淡紫胸毛＋前爪與後腿
  ball(0.35, '#2e204a', g, 0, 0.46, -0.04, [0.92, 1.18, 1.06], darkO);
  ball(0.20, '#9670e0', g, 0, 0.56, 0.25, [0.95, 1.0, 0.62]);
  [-1, 1].forEach(s => {
    ball(0.21, '#281b40', g, s * 0.28, 0.24, -0.14, [0.85, 1.05, 1.2], darkO);
    cyl(0.07, 0.065, 0.38, '#2e204a', g, s * 0.16, 0.22, 0.24, darkO);
    ball(0.095, '#3b2860', g, s * 0.16, 0.07, 0.32, [0.95, 0.6, 1.2], darkO);
    [-0.04, 0, 0.04].forEach(dx => cone(0.018, 0.07, '#ff7ce8', g, s * 0.16 + dx, 0.06, 0.44, { em: '#ff52d8', ei: 0.9 }, 4).rotation.x = Math.PI / 2);
  });
  // 圓貓頭＋大尖貓耳＋發光金黃貓眼＋貓鬚
  ball(0.31, '#342454', g, 0, 0.94, 0.12, [1.08, 0.94, 0.96], darkO);
  [-1, 1].forEach(s => {
    const ear = cone(0.14, 0.36, '#2e204a', g, s * 0.22, 1.28, 0.10, { ...darkO, flat: true }, 5);
    ear.rotation.z = s * -0.18;
    const inE = cone(0.08, 0.22, '#c07aff', g, s * 0.22, 1.26, 0.15, { flat: true, em: '#9d4dff', ei: 0.4 }, 5);
    inE.rotation.z = s * -0.18;
    ball(0.09, '#ffe64d', g, s * 0.13, 0.96, 0.40, [1.1, 1.12, 0.5], { em: '#ffd020', ei: 1.35 });
    box(0.028, 0.13, 0.04, '#1a0e2e', g, s * 0.13, 0.96, 0.44);
    mesh(new THREE.SphereGeometry(0.024, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffffff' }), s * 0.13 + 0.03, 1.00, 0.45, g);
    [0.03, -0.04].forEach((dy, wi) => {
      const wh = cyl(0.01, 0.01, 0.24, '#bfa4ff', g, s * 0.32, 0.87 + dy, 0.34);
      wh.rotation.z = Math.PI / 2 + s * (wi ? -0.18 : 0.14);
    });
  });
  cone(0.042, 0.05, '#ff85c0', g, 0, 0.88, 0.43).rotation.x = Math.PI;
  // 連續平滑高舉雙尾＋尾端紫粉幽火（兩尾左右外展，斜正面雙尾皆清晰可見）
  [-1, 1].forEach(s => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.12, 0.28, -0.30),
      new THREE.Vector3(s * 0.38, 0.44, -0.44),
      new THREE.Vector3(s * 0.58, 0.78, -0.42),
      new THREE.Vector3(s * 0.60, 1.12, -0.30),
      new THREE.Vector3(s * 0.50, 1.32, -0.22),
    ]);
    mesh(new THREE.TubeGeometry(curve, 16, 0.062, 8, false), M('#2e204a', darkO), 0, 0, 0, g);
    const tip = cone(0.105, 0.28, '#d96bff', g, s * 0.48, 1.42, -0.20, { em: '#c44dff', ei: 1.15, flat: true }, 6);
    tip.rotation.z = s * 0.30;
  });
  return g;
}

function pumpkinBomb() {
  const g = new THREE.Group();
  // 短小雙腿＋靴子＋側邊藤蔓短手
  [-1, 1].forEach(s => {
    cyl(0.08, 0.09, 0.24, '#3d284a', g, s * 0.21, 0.15, 0);
    ball(0.115, '#301e3b', g, s * 0.21, 0.065, 0.08, [0.95, 0.56, 1.32]);
    const arm = cyl(0.044, 0.048, 0.25, '#3e6e34', g, s * 0.55, 0.62, 0.06);
    arm.rotation.z = s * 1.05;
    ball(0.068, '#4d8740', g, s * 0.67, 0.55, 0.08);
  });
  // 立體分瓣大南瓜身
  ball(0.43, '#f5701c', g, 0, 0.68, 0, [1.05, 0.94, 1.05]);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    ball(0.285, i % 2 ? '#ff8028' : '#e66214', g, Math.cos(a) * 0.22, 0.68, Math.sin(a) * 0.22, [0.88, 1.36, 0.88]);
  }
  // 經典發光南瓜燈雕刻臉（三角眼＋三角鼻＋彎弧鋸齒大笑嘴）
  const glow = { em: '#ffae20', ei: 1.45, flat: true };
  [-1, 1].forEach(s => {
    const eBg = cone(0.13, 0.18, '#381508', g, s * 0.18, 0.80, 0.47, { flat: true }, 3); eBg.scale.z = 0.25;
    const eGl = cone(0.10, 0.14, '#fff275', g, s * 0.18, 0.80, 0.50, glow, 3); eGl.scale.z = 0.25;
  });
  const nose = cone(0.06, 0.095, '#ffe45e', g, 0, 0.67, 0.51, glow, 3); nose.scale.z = 0.25;
  // 彎月發光雕刻嘴＋上方南瓜鋸齒
  [[-0.14, 0.54, 0.48, -0.35], [0, 0.50, 0.50, 0], [0.14, 0.54, 0.48, 0.35]].forEach(([dx, dy, dz, rz]) => {
    const mb = box(0.16, 0.12, 0.05, '#381508', g, dx, dy, dz); mb.rotation.z = rz;
    const mg = box(0.13, 0.085, 0.04, '#fff275', g, dx, dy, dz + 0.02, glow); mg.rotation.z = rz;
  });
  [-0.08, 0.08].forEach(dx => box(0.052, 0.055, 0.055, '#e66214', g, dx, 0.555, 0.515));
  // 南瓜蒂＋燃燒導火線與大火花
  const stem = cyl(0.068, 0.13, 0.20, '#3e6e34', g, 0, 1.18, 0, { flat: true }); stem.rotation.z = 0.15;
  const lf = ball(0.125, '#4f8c42', g, -0.14, 1.14, 0.06, [1.2, 0.28, 0.8]); lf.rotation.z = 0.4;
  const wick = cyl(0.028, 0.032, 0.19, '#e0c690', g, 0.05, 1.32, 0); wick.rotation.z = -0.3;
  mesh(new THREE.OctahedronGeometry(0.125, 0), M('#ff4014', { em: '#ff3810', ei: 1.4, flat: true }), 0.10, 1.45, 0, g);
  ball(0.072, '#fff67a', g, 0.10, 1.45, 0.03, [1, 1, 1], { em: '#ffe040', ei: 1.5 });
  [[0.22, 1.50, 0.04], [-0.02, 1.52, 0.06]].forEach(([x, y, z]) => ball(0.035, '#ffe055', g, x, y, z, [1, 1, 1], { em: '#ffae20', ei: 1.3 }));
  return g;
}

function splitBlob() {
  const g = new THREE.Group();
  const goo = { r: 0.12, op: 0.88, em: '#3a1470', ei: 0.48 };
  // 深紫亮面史萊姆本體＋發光核心
  ball(0.55, '#482080', g, 0, 0.50, 0, [1.10, 0.90, 1.04], goo);
  ball(0.24, '#c45cff', g, 0, 0.48, -0.02, [1.0, 0.9, 1.0], { em: '#d068ff', ei: 0.95, op: 0.72 });
  // 兩側正要分裂出的副體＋上方飄浮小液滴
  ball(0.29, '#562898', g, -0.52, 0.40, -0.02, [1.05, 0.92, 0.95], goo);
  ball(0.26, '#562898', g, 0.52, 0.52, 0.04, [1.0, 0.95, 0.95], goo);
  ball(0.13, '#6c36bd', g, -0.34, 1.08, 0.08, [1, 1.12, 1], { ...goo, op: 0.84 });
  ball(0.11, '#6c36bd', g, 0.36, 1.18, -0.04, [1, 1.12, 1], { ...goo, op: 0.84 });
  // 滿身星塵光點（金黃／冰青／粉紫）
  const stars = [
    [-0.28, 0.84, 0.36, '#fff082'], [0.24, 0.88, 0.32, '#88f4ff'], [0.02, 0.96, 0.24, '#ffa6f0'],
    [-0.58, 0.60, 0.20, '#88f4ff'], [0.58, 0.70, 0.22, '#fff082'], [-0.14, 0.28, 0.54, '#ffa6f0'],
    [0.34, 0.30, 0.48, '#fff082'], [-0.46, 0.26, 0.22, '#fff082'], [0.18, 0.78, -0.44, '#88f4ff'],
    [-0.22, 0.72, -0.46, '#fff082'], [0.46, 1.02, 0.16, '#88f4ff'], [-0.44, 0.96, 0.18, '#fff082'],
    [0.0, 1.24, 0.06, '#fff082'], [0.64, 0.42, -0.14, '#ffa6f0'],
  ];
  stars.forEach(([x, y, z, col], i) => {
    mesh(new THREE.OctahedronGeometry(i % 3 ? 0.042 : 0.058, 0), M(col, { em: col, ei: 1.35, flat: true }), x, y, z, g);
  });
  // 發光亮金大眼＋貼臉腮紅（在深紫身體上超清晰）
  eyes(g, 0.58, 0.55, 0.19, 0.095, { color: '#ffe866', blush: false });
  [-1, 1].forEach(s => mesh(new THREE.CircleGeometry(0.08, 10), new THREE.MeshBasicMaterial({ color: '#ff7ed0', transparent: true, opacity: 0.75 }), s * 0.31, 0.45, 0.54, g));
  return g;
}

// ---------- 第二批新增 15 種原創小怪（各章再加 3 種） ----------
// 第 1 章：瓢蟲盾兵、鼴鼠礦工、蝴蝶粉粉
function ladybug() {
  const g = new THREE.Group();
  // 直立深炭色圓滾甲蟲身體＋暖奶油肚＋圓靴小腳
  ball(0.32, '#2f2b3d', g, 0, 0.44, -0.04, [1.0, 1.15, 0.92]);
  ball(0.22, '#fff1d6', g, -0.02, 0.42, 0.14, [0.92, 1.0, 0.68]);
  [-1, 1].forEach(s => {
    ball(0.13, '#252130', g, s * 0.17, 0.075, 0.08, [0.92, 0.58, 1.38]);
  });
  // 背部小小紅黑後殼片（表明本體是瓢蟲）
  const backShell = mesh(new THREE.SphereGeometry(0.28, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), M('#d93044', { r: 0.25 }), 0, 0.48, -0.18, g);
  backShell.rotation.x = -Math.PI / 2; backShell.scale.set(0.92, 0.55, 1.15);
  // 圓大頭＋可愛大眼＋腮紅＋雙捲觸角
  ball(0.30, '#2f2b3d', g, 0, 0.96, 0.02, [1.05, 0.94, 0.98]);
  ball(0.22, '#ffe8d4', g, 0, 0.92, 0.15, [1.02, 0.80, 0.75]);
  eyes(g, 0.97, 0.31, 0.125, 0.075, { blush: false });
  [-1, 1].forEach(s => {
    mesh(new THREE.CircleGeometry(0.06, 10), new THREE.MeshBasicMaterial({ color: '#ff8fb3', transparent: true, opacity: 0.78 }), s * 0.21, 0.88, 0.29, g);
    const br = box(0.14, 0.030, 0.03, '#231f2e', g, s * 0.125, 1.06, 0.32); br.rotation.z = s * 0.26;
    const ant = cyl(0.018, 0.022, 0.24, '#252130', g, s * 0.15, 1.28, 0.08);
    ant.rotation.z = s * -0.42; ant.rotation.x = 0.22;
    ball(0.058, '#eb364a', g, s * 0.21, 1.39, 0.12, [1, 1, 1], { r: 0.22 });
  });
  // 左手高舉小木棒備戰
  const lArm = cyl(0.058, 0.052, 0.32, '#2f2b3d', g, -0.34, 0.58, 0.12); lArm.rotation.z = -0.85; lArm.rotation.x = 0.4;
  ball(0.075, '#252130', g, -0.45, 0.64, 0.20);
  // 右臂抓著超大亮面紅底黑點瓢蟲硬殼巨盾（斜舉於身前右側，不擋可愛臉部且離地不穿地）
  const rArm = cyl(0.06, 0.055, 0.30, '#2f2b3d', g, 0.28, 0.54, 0.22); rArm.rotation.x = 1.1; rArm.rotation.z = 0.35;
  const shield = new THREE.Group(); shield.position.set(0.32, 0.54, 0.36); shield.rotation.set(-0.08, 0.36, -0.06); g.add(shield);
  const dome = mesh(new THREE.SphereGeometry(0.38, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), M('#eb3248', { r: 0.20 }), 0, 0, 0, shield);
  dome.rotation.x = Math.PI / 2; dome.scale.set(0.92, 0.68, 1.12);
  const sRim = mesh(new THREE.TorusGeometry(0.37, 0.045, 8, 22), M('#ffd86b', { r: 0.30 }), 0, 0, 0.01, shield);
  sRim.scale.set(0.92, 1.12, 1);
  // 盾牌中縫線（收在金框內）＋5 顆大黑點
  box(0.026, 0.68, 0.05, '#231c2e', shield, 0, 0, 0.23);
  [[-0.155, 0.16, 0.20, 0.078], [0.155, 0.16, 0.20, 0.078], [-0.175, -0.09, 0.21, 0.074], [0.175, -0.09, 0.21, 0.074], [0, -0.23, 0.19, 0.068]].forEach(([x, y, z, r]) => {
    ball(r, '#231c2e', shield, x, y, z, [1, 1, 0.45]);
  });
  return g;
}

function mole() {
  const g = new THREE.Group();
  // 圓滾天鵝絨灰棕鼴鼠身＋淺褐奶油肚＋大粉紅挖土爪
  ball(0.42, '#695b66', g, 0, 0.48, -0.02, [1.05, 1.15, 0.98]);
  ball(0.30, '#e8d7c5', g, 0, 0.42, 0.22, [0.95, 1.0, 0.68]);
  // 雙腳＋寬大粉紅挖土前爪（三根白爪尖）
  [-1, 1].forEach(s => {
    ball(0.15, '#f2a2b6', g, s * 0.20, 0.065, 0.12, [0.95, 0.45, 1.42]);
  });
  const lArm = cyl(0.075, 0.070, 0.32, '#695b66', g, -0.40, 0.50, 0.16); lArm.rotation.z = -0.65; lArm.rotation.x = 0.55;
  ball(0.13, '#f2a2b6', g, -0.44, 0.42, 0.34, [1.1, 0.65, 1.15]);
  [-0.06, 0, 0.06].forEach(dx => cone(0.026, 0.10, '#fff7ed', g, -0.44 + dx, 0.40, 0.48).rotation.x = Math.PI / 2);
  // 圓頭＋粉紅尖鼻吻＋可愛眼睛＋腮紅＋大門牙
  ball(0.33, '#695b66', g, 0, 0.90, 0.04, [1.04, 0.92, 1.0]);
  cone(0.16, 0.26, '#e0c8b8', g, 0, 0.82, 0.38).rotation.x = Math.PI / 2;
  ball(0.082, '#ff7fa3', g, 0, 0.83, 0.50, [1.1, 0.9, 0.9]);
  box(0.07, 0.06, 0.03, '#ffffff', g, 0, 0.74, 0.43);
  eyes(g, 0.93, 0.34, 0.145, 0.072, { blush: false });
  [-1, 1].forEach(s => {
    mesh(new THREE.CircleGeometry(0.065, 10), new THREE.MeshBasicMaterial({ color: '#ff8fb3', transparent: true, opacity: 0.76 }), s * 0.24, 0.84, 0.32, g);
  });
  // 亮黃礦工安全帽＋帽簷＋發光頭燈
  const hat = new THREE.Group(); hat.position.set(0, 1.08, 0.03); hat.rotation.x = -0.10; g.add(hat);
  mesh(new THREE.SphereGeometry(0.35, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), M('#ffd23f', { r: 0.28 }), 0, 0, 0, hat);
  cyl(0.41, 0.42, 0.055, '#f2b824', hat, 0, 0.01, 0.04);
  box(0.09, 0.14, 0.58, '#f2b824', hat, 0, 0.26, 0);
  // 礦工頭燈外框＋亮黃發光燈面
  cyl(0.115, 0.115, 0.12, '#485266', hat, 0, 0.18, 0.34).rotation.x = Math.PI / 2;
  cyl(0.088, 0.088, 0.13, '#fff9a6', hat, 0, 0.18, 0.35, { em: '#ffe24d', ei: 1.45 }).rotation.x = Math.PI / 2;
  // 右手扛著礦工小鐵鏟（帶一小塊泥土）
  const rArm = cyl(0.075, 0.070, 0.32, '#695b66', g, 0.40, 0.56, 0.18); rArm.rotation.z = 0.82; rArm.rotation.x = 0.45;
  ball(0.115, '#f2a2b6', g, 0.50, 0.62, 0.30);
  const shv = new THREE.Group(); shv.position.set(0.56, 0.66, 0.32); shv.rotation.set(0.12, -0.25, -0.35); g.add(shv);
  cyl(0.036, 0.036, 0.78, '#9e6a3a', shv, 0, 0.06, 0);
  const grip = mesh(new THREE.TorusGeometry(0.085, 0.026, 6, 12), M('#7d5028'), 0, -0.36, 0, shv); grip.scale.set(1.15, 0.8, 1);
  // 鏟頭＋泥土塊
  box(0.24, 0.26, 0.045, '#95abbf', shv, 0, 0.52, 0, { r: 0.3 });
  const tip = cone(0.15, 0.14, '#95abbf', shv, 0, 0.69, 0, { flat: true, r: 0.3 }, 4); tip.scale.set(1.1, 1, 0.32); tip.rotation.y = Math.PI / 4;
  ball(0.095, '#8c5d38', shv, 0.01, 0.54, 0.06, [1.1, 0.85, 0.75], { flat: true });
  return g;
}

function butterflyFairy() {
  const g = new THREE.Group();
  const body = new THREE.Group(); body.position.y = 0.22; g.add(body);
  // 粉嫩花瓣洋裝小精靈身體＋懸空可愛小腳
  const skirt = cone(0.32, 0.44, '#ff9ed6', body, 0, 0.38, 0, {}, 10);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    const pet = ball(0.13, i % 2 ? '#ffc4e8' : '#d6b3ff', body, Math.cos(a) * 0.22, 0.24, Math.sin(a) * 0.22, [0.95, 1.1, 0.55]);
    pet.rotation.y = -a + Math.PI / 2;
  }
  cyl(0.15, 0.19, 0.24, '#fff2fa', body, 0, 0.58, 0);
  [-1, 1].forEach(s => {
    const leg = cyl(0.048, 0.042, 0.22, '#ffe4d6', body, s * 0.09, 0.11, 0.02); leg.rotation.x = s * 0.18;
    ball(0.06, '#ff85c0', body, s * 0.09, 0.01, 0.05, [0.9, 0.65, 1.3]);
    const arm = cyl(0.042, 0.038, 0.24, '#ffe4d6', body, s * 0.22, 0.56, 0.10); arm.rotation.z = s * 0.85; arm.rotation.x = 0.45;
    ball(0.055, '#ffe4d6', body, s * 0.32, 0.52, 0.18);
  });
  // 可愛粉嫩圓臉＋薰衣草色短髮＋捲曲蝴蝶觸角
  ball(0.26, '#ffe6d8', body, 0, 0.86, 0.02);
  const hair = mesh(new THREE.SphereGeometry(0.285, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), M('#c490ff'), 0, 0.89, -0.02, body);
  hair.rotation.x = -0.18;
  [-1, 1].forEach(s => {
    ball(0.13, '#c490ff', body, s * 0.24, 0.82, -0.04, [0.85, 1.25, 0.95]);
    const ant = cyl(0.015, 0.015, 0.22, '#a366e6', body, s * 0.12, 1.22, 0.06);
    ant.rotation.z = s * -0.42; ant.rotation.x = 0.2;
    ball(0.048, '#ffe866', body, s * 0.18, 1.32, 0.10, [1, 1, 1], { em: '#ffd83d', ei: 0.9 });
  });
  eyes(body, 0.85, 0.26, 0.10, 0.065, { blush: false });
  [-1, 1].forEach(s => mesh(new THREE.CircleGeometry(0.055, 10), new THREE.MeshBasicMaterial({ color: '#ff8fb3', transparent: true, opacity: 0.78 }), s * 0.17, 0.77, 0.25, body));
  // 超大粉彩四瓣蝴蝶翅膀（上翅粉紅＋淺藍眼斑、下翅淡紫＋金黃圓斑）
  [-1, 1].forEach(s => {
    const wg = new THREE.Group(); wg.position.set(s * 0.14, 0.62, -0.14); wg.rotation.y = s * -0.32; body.add(wg);
    // 上大翅
    const uW = ball(0.42, '#ff9ad5', wg, s * 0.42, 0.26, 0, [1.18, 0.82, 0.12], { op: 0.88, em: '#ff70c4', ei: 0.18 });
    uW.rotation.z = s * 0.34;
    const uSpot = ball(0.18, '#9ef0ff', wg, s * 0.48, 0.30, 0.04, [1.1, 0.85, 0.16], { em: '#66e4ff', ei: 0.35 });
    uSpot.rotation.z = s * 0.34;
    ball(0.08, '#fff48a', wg, s * 0.56, 0.34, 0.065, [1, 1, 0.2], { em: '#ffe455', ei: 0.7 });
    // 下圓翅
    const lW = ball(0.30, '#bda0ff', wg, s * 0.30, -0.18, -0.01, [0.95, 1.05, 0.12], { op: 0.86, em: '#9d75ff', ei: 0.18 });
    lW.rotation.z = s * -0.32;
    ball(0.11, '#ffe878', wg, s * 0.33, -0.22, 0.035, [0.95, 1.0, 0.18], { em: '#ffd840', ei: 0.45 });
  });
  // 飄浮發光鱗粉星塵（呼應灑鱗粉暈眩技能）
  [[0.46, 0.58, 0.30, '#fff27a'], [-0.46, 0.46, 0.26, '#9ef0ff'], [0.34, 0.24, 0.34, '#ff9ad5'], [-0.30, 0.98, 0.28, '#fff27a']].forEach(([x, y, z, col]) => {
    mesh(new THREE.OctahedronGeometry(0.052, 0), M(col, { em: col, ei: 1.25, flat: true }), x, y, z, body);
  });
  return g;
}

// 第 2 章：軟糖熊、杯子蛋糕怪、貓頭鷹法師
function gummyBear() {
  const g = new THREE.Group();
  const jelly = { r: 0.08, op: 0.72, em: '#d61c4e', ei: 0.24 };
  const core = { r: 0.22, op: 0.58, em: '#ff6690', ei: 0.42 };
  // 半透明草莓紅果凍熊身體＋內部透光糖心
  ball(0.42, '#ff3666', g, 0, 0.46, 0, [1.02, 1.12, 0.95], jelly);
  ball(0.25, '#ff9eb8', g, 0, 0.46, 0.02, [0.96, 1.05, 0.85], core);
  // 圓滾果凍雙腿＋粉透小腳掌
  [-1, 1].forEach(s => {
    ball(0.18, '#ff3666', g, s * 0.24, 0.14, 0.16, [0.92, 0.78, 1.28], jelly);
    ball(0.10, '#ffb8cc', g, s * 0.24, 0.14, 0.34, [0.9, 0.85, 0.4], { r: 0.12, op: 0.75 });
    // 張開的短肥果凍手臂
    const arm = ball(0.16, '#ff3666', g, s * 0.44, 0.58, 0.12, [1.22, 0.82, 0.88], jelly);
    arm.rotation.z = s * 0.28; arm.rotation.y = s * -0.35;
  });
  // 圓大果凍熊頭＋內透光心＋半透明大圓熊耳
  ball(0.38, '#ff3666', g, 0, 0.98, 0.02, [1.08, 0.96, 0.98], jelly);
  ball(0.23, '#ff9eb8', g, 0, 0.98, 0.02, [1.0, 0.92, 0.90], core);
  [-1, 1].forEach(s => {
    ball(0.155, '#ff3666', g, s * 0.31, 1.28, -0.02, [1.0, 1.0, 0.55], jelly);
    ball(0.085, '#ffc2d4', g, s * 0.31, 1.28, 0.03, [0.9, 0.9, 0.35], { r: 0.1, op: 0.72 });
  });
  // 淺粉透吻部＋亮黑圓鼻＋大眼＋果凍高光點
  ball(0.17, '#ffb5ca', g, 0, 0.90, 0.34, [1.18, 0.84, 0.75], { r: 0.10, op: 0.84 });
  ball(0.058, '#401424', g, 0, 0.94, 0.46, [1.15, 0.85, 0.75], { r: 0.15 });
  eyes(g, 1.02, 0.38, 0.15, 0.078, { color: '#381222', blush: false });
  [-1, 1].forEach(s => mesh(new THREE.CircleGeometry(0.062, 10), new THREE.MeshBasicMaterial({ color: '#ffbfd2', transparent: true, opacity: 0.78 }), s * 0.26, 0.91, 0.36, g));
  // 糖果表面反光高光滴（強化軟糖光澤質感）
  ball(0.075, '#ffffff', g, -0.22, 1.15, 0.26, [1.2, 0.7, 0.45], { em: '#ffffff', ei: 0.65, op: 0.75 });
  ball(0.055, '#ffffff', g, 0.24, 0.60, 0.34, [0.9, 1.3, 0.4], { em: '#ffffff', ei: 0.60, op: 0.70 });
  return g;
}

function cupcakeMimic() {
  const g = new THREE.Group();
  // 偷偷露出的兩隻圓小腳
  [-1, 1].forEach(s => ball(0.11, '#7a3b4e', g, s * 0.22, 0.06, 0.14, [0.95, 0.55, 1.35]));
  // 粉紅條紋摺紙杯子蛋糕底座
  cyl(0.46, 0.35, 0.50, '#ff85ad', g, 0, 0.30, 0);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    const rib = cyl(0.056, 0.045, 0.48, i % 2 ? '#ffd1e2' : '#ff6b9c', g, Math.cos(a) * 0.39, 0.30, Math.sin(a) * 0.39);
    rib.rotation.z = Math.cos(a) * 0.16; rib.rotation.x = -Math.sin(a) * 0.16;
  }
  // 暗紅張開大口腔＋粉紅長舌頭＋醒目下排尖牙
  ball(0.40, '#421024', g, 0, 0.58, 0.02, [1.02, 0.68, 0.98]);
  ball(0.16, '#ff6e9c', g, 0, 0.50, 0.36, [1.15, 0.36, 1.32]);
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.30;
    const t = cone(0.052, 0.17, '#ffffff', g, Math.sin(a) * 0.44, 0.57, Math.cos(a) * 0.44, { flat: true }, 5);
    t.rotation.x = 0.14;
  }
  // 向後掀開啃咬狀的奶油糖霜蓋（含上排尖牙、螺旋奶油、彩糖碎與大紅櫻桃）
  const lid = new THREE.Group(); lid.position.set(0, 0.72, -0.22); lid.rotation.x = -0.34; g.add(lid);
  // 上排尖牙沿奶油蓋前緣朝下突出
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.30;
    const t = cone(0.054, 0.18, '#ffffff', lid, Math.sin(a) * 0.44, -0.02, 0.24 + Math.cos(a) * 0.42, { flat: true }, 5);
    t.rotation.x = Math.PI - 0.14;
  }
  // 三層旋渦香草奶油霜
  const f1 = mesh(new THREE.TorusGeometry(0.38, 0.15, 10, 22), M('#fff8ea', { r: 0.45 }), 0, 0.10, 0.24, lid); f1.rotation.x = Math.PI / 2;
  const f2 = mesh(new THREE.TorusGeometry(0.25, 0.13, 10, 20), M('#fff3db', { r: 0.45 }), 0, 0.26, 0.24, lid); f2.rotation.x = Math.PI / 2;
  ball(0.22, '#fff8ea', lid, 0, 0.39, 0.24, [1.1, 0.92, 1.1]);
  // 繽紛彩色糖針
  [[-0.26, 0.18, 0.58, '#ff4d88', 0.5], [0.22, 0.20, 0.60, '#4be3e8', -0.4], [0.02, 0.34, 0.54, '#ffd83d', 0.8],
   [-0.32, 0.28, 0.38, '#6de372', -0.6], [0.34, 0.26, 0.40, '#ff8a3d', 0.4], [-0.12, 0.42, 0.44, '#b878ff', -0.5]].forEach(([x, y, z, col, rz]) => {
    const sp = cyl(0.022, 0.022, 0.10, col, lid, x, y, z); sp.rotation.set(0.4, 0, rz);
  });
  // 頑皮大眼＋V 眉藏在奶油正面
  eyes(lid, 0.24, 0.63, 0.15, 0.078, { color: '#381226', blush: false });
  [-1, 1].forEach(s => { const br = box(0.16, 0.035, 0.03, '#541a32', lid, s * 0.15, 0.35, 0.65); br.rotation.z = s * 0.34; });
  // 頂部亮面紅櫻桃＋彎曲綠梗
  ball(0.145, '#e81c3e', lid, 0, 0.58, 0.24, [1.06, 0.96, 1.06], { r: 0.12 });
  ball(0.038, '#ffffff', lid, -0.05, 0.64, 0.35, [1, 0.7, 0.5], { em: '#ffffff', ei: 0.8 });
  const stem = cyl(0.016, 0.018, 0.20, '#3ca34b', lid, 0.04, 0.76, 0.22); stem.rotation.z = -0.35;
  g.scale.setScalar(0.94);
  return g;
}

function owlMage() {
  const g = new THREE.Group();
  // 圓滾肉桂棕貓頭鷹身＋奶油羽毛斑點肚＋橘爪
  ball(0.40, '#8f6346', g, 0, 0.48, 0, [1.06, 1.12, 0.96]);
  ball(0.30, '#fff2d8', g, 0, 0.44, 0.18, [0.98, 1.02, 0.74]);
  [[-0.10, 0.50, 0.39], [0.10, 0.50, 0.39], [0, 0.38, 0.40], [-0.12, 0.32, 0.37], [0.12, 0.32, 0.37]].forEach(([x, y, z]) => {
    ball(0.042, '#b8855c', g, x, y, z, [1.2, 0.65, 0.45]);
  });
  [-1, 1].forEach(s => {
    ball(0.12, '#ff9c38', g, s * 0.16, 0.055, 0.12, [1.05, 0.42, 1.4]);
    // 翅膀手臂
    const w = ball(0.19, '#7a5238', g, s * 0.43, 0.52, 0.04, [0.55, 1.18, 0.88]);
    w.rotation.z = s * (s > 0 ? 0.52 : -0.22);
  });
  // 圓大頭＋經典奶油貓頭鷹心形臉盤＋大金框圓眼＋小橘彎喙＋羽簇耳
  ball(0.34, '#8f6346', g, 0, 0.90, 0.02, [1.08, 0.92, 0.98]);
  [-1, 1].forEach(s => {
    ball(0.18, '#fff4df', g, s * 0.13, 0.90, 0.24, [1.0, 1.05, 0.52]);
    // 大金黃圓眼框＋深瞳孔＋亮點
    ball(0.115, '#ffe052', g, s * 0.14, 0.91, 0.32, [1.0, 1.05, 0.48], { em: '#ffca28', ei: 0.45 });
    ball(0.072, '#241a33', g, s * 0.14, 0.91, 0.36, [1.0, 1.1, 0.45]);
    mesh(new THREE.SphereGeometry(0.026, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffffff' }), s * 0.14 + 0.025, 0.94, 0.39, g);
    const tuft = cone(0.075, 0.18, '#7a5238', g, s * 0.28, 1.12, 0.06, { flat: true }, 5);
    tuft.rotation.z = s * -0.55;
  });
  const beak = cone(0.075, 0.18, '#ff9c38', g, 0, 0.82, 0.39); beak.rotation.x = Math.PI * 0.72;
  // 歪斜大尖頂巫師帽（靛紫帽身＋金帽帶＋亮星星）
  const hat = new THREE.Group(); hat.position.set(0, 1.12, 0.02); hat.rotation.set(-0.08, 0, 0.10); g.add(hat);
  cyl(0.46, 0.48, 0.055, '#5b3ea8', hat, 0, 0, 0);
  const band = mesh(new THREE.TorusGeometry(0.28, 0.042, 6, 18), M('#ffd24d', { r: 0.28 }), 0, 0.05, 0, hat); band.rotation.x = Math.PI / 2;
  cone(0.30, 0.46, '#5b3ea8', hat, 0, 0.24, 0, { flat: true }, 10);
  const tip = cone(0.14, 0.34, '#6d4ec4', hat, -0.10, 0.50, -0.04, { flat: true }, 8); tip.rotation.z = 0.52;
  mesh(new THREE.OctahedronGeometry(0.055, 0), M('#ffe866', { em: '#ffd230', ei: 1.1, flat: true }), 0.04, 0.24, 0.26, hat);
  // 右翅舉著發光星晶小魔杖
  const wand = new THREE.Group(); wand.position.set(0.58, 0.68, 0.30); wand.rotation.set(0.18, -0.22, -0.38); g.add(wand);
  cyl(0.030, 0.036, 0.62, '#6e4526', wand, 0, 0, 0);
  mesh(new THREE.OctahedronGeometry(0.135, 0), M('#7ef4ff', { em: '#42dcff', ei: 1.4, flat: true }), 0, 0.36, 0, wand);
  mesh(new THREE.TorusGeometry(0.18, 0.020, 6, 16), M('#ffe866', { em: '#ffd840', ei: 1.0 }), 0, 0.36, 0, wand).rotation.x = 0.6;
  g.scale.setScalar(0.84);
  return g;
}

// 第 3 章：鹽晶螃蟹、沙漠耳廓狐、聖甲蟲祭司
function crystalCrab() {
  const g = new THREE.Group();
  // 寬圓珊瑚橘紅蟹殼＋奶油蟹腹
  ball(0.48, '#eb6044', g, 0, 0.46, -0.02, [1.28, 0.72, 1.02]);
  ball(0.40, '#ffe4c4', g, 0, 0.32, 0.06, [1.18, 0.55, 0.94]);
  // 6 隻粗短蟹腳（左右各 3 隻）
  [-1, 1].forEach(s => {
    for (let k = 0; k < 3; k++) {
      const z = 0.14 - k * 0.22;
      const leg1 = cyl(0.055, 0.050, 0.34, '#d95238', g, s * 0.58, 0.30, z);
      leg1.rotation.z = s * 1.12;
      const leg2 = cyl(0.048, 0.036, 0.34, '#eb6044', g, s * 0.72, 0.16, z);
      leg2.rotation.z = s * 0.28;
    }
    // 蟹眼柄＋可愛大眼＋腮紅
    const stk = cyl(0.042, 0.048, 0.22, '#eb6044', g, s * 0.18, 0.74, 0.34); stk.rotation.x = 0.25; stk.rotation.z = s * -0.18;
    ball(0.095, '#eb6044', g, s * 0.21, 0.85, 0.37);
    mesh(new THREE.CircleGeometry(0.068, 10), new THREE.MeshBasicMaterial({ color: '#ff9ec0', transparent: true, opacity: 0.78 }), s * 0.32, 0.46, 0.46, g);
  });
  eyes(g, 0.86, 0.44, 0.21, 0.072, { blush: false });
  // 蟹背長出璀璨粉白與水藍鹽晶簇
  const cO = { flat: true, em: '#8ce8ff', ei: 0.45, op: 0.92 };
  [
    [0, 0.92, -0.06, 0.14, 0.58, 0.0, 0.0, '#d6f8ff'],
    [-0.24, 0.82, 0.04, 0.11, 0.44, 0.18, 0.38, '#ffd4ec'],
    [0.24, 0.84, -0.02, 0.11, 0.48, 0.12, -0.35, '#ffffff'],
    [-0.14, 0.80, -0.26, 0.10, 0.42, -0.32, 0.22, '#a8f0ff'],
    [0.18, 0.80, -0.26, 0.11, 0.44, -0.30, -0.28, '#ffd4ec'],
  ].forEach(([x, y, z, r, h, rx, rz, col]) => {
    const cg = new THREE.Group(); cg.position.set(x, y, z); cg.rotation.set(rx, 0, rz); g.add(cg);
    mesh(new THREE.CylinderGeometry(r * 0.72, r, h * 0.62, 6), M(col, cO), 0, 0, 0, cg);
    cone(r * 0.72, h * 0.45, col, cg, 0, h * 0.52, 0, cO, 6);
  });
  // 不對稱雙螯：左螯嬌小可愛
  const lA = cyl(0.055, 0.05, 0.26, '#eb6044', g, -0.48, 0.44, 0.30); lA.rotation.x = 1.1; lA.rotation.z = -0.4;
  ball(0.14, '#f57653', g, -0.56, 0.44, 0.46, [0.95, 0.72, 1.25]);
  cone(0.055, 0.16, '#f57653', g, -0.50, 0.44, 0.62).rotation.x = Math.PI / 2;
  // 右螯超大巨鉗（大幅張開雙鉗口＋附鹽晶棘刺，斜正面剪影超震撼！）
  const rA = cyl(0.085, 0.075, 0.34, '#eb6044', g, 0.52, 0.48, 0.28); rA.rotation.x = 1.0; rA.rotation.z = 0.55;
  const bigClaw = new THREE.Group(); bigClaw.position.set(0.72, 0.60, 0.46); bigClaw.rotation.set(-0.08, -0.68, 0.20); g.add(bigClaw);
  ball(0.27, '#f5704a', bigClaw, 0, 0, 0, [1.02, 0.86, 1.24], { flat: true });
  const upperP = cone(0.135, 0.42, '#ff885e', bigClaw, 0, 0.20, 0.38, { flat: true }, 6); upperP.rotation.x = Math.PI / 2 - 0.52;
  const lowerP = cone(0.11, 0.34, '#d95234', bigClaw, 0, -0.20, 0.34, { flat: true }, 6); lowerP.rotation.x = Math.PI / 2 + 0.52;
  // 巨鉗上的兩根小鹽晶尖
  cone(0.06, 0.20, '#d6f8ff', bigClaw, 0.04, 0.28, -0.04, cO, 5).rotation.z = -0.2;
  cone(0.05, 0.16, '#ffd4ec', bigClaw, -0.06, 0.24, 0.14, cO, 5).rotation.x = 0.25;
  return g;
}

function fennec() {
  const g = new THREE.Group();
  // 輕盈靈巧的沙漠耳廓狐（四足前傾撲擊蓄勢姿態）
  ball(0.28, '#f5d298', g, 0, 0.42, -0.06, [0.90, 0.86, 1.32]);
  ball(0.22, '#fff7e8', g, 0, 0.40, 0.18, [0.92, 0.90, 0.82]);
  // 四隻細巧狐狸腿＋白毛爪
  [[-0.17, 0.22], [0.17, 0.22], [-0.18, -0.28], [0.18, -0.28]].forEach(([x, z], i) => {
    const leg = cyl(0.068, 0.052, 0.34, i < 2 ? '#f5d298' : '#ebb872', g, x, 0.19, z);
    leg.rotation.x = i < 2 ? -0.12 : 0.16;
    ball(0.075, '#fff7e8', g, x, 0.055, z + 0.04, [0.9, 0.6, 1.3]);
  });
  // 大膨鬆高翹狐狸尾巴（沙金＋奶油尖＋焦糖尾端）
  const tCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.40, -0.38),
    new THREE.Vector3(-0.08, 0.56, -0.58),
    new THREE.Vector3(-0.18, 0.82, -0.62),
    new THREE.Vector3(-0.10, 0.98, -0.50),
  ]);
  mesh(new THREE.TubeGeometry(tCurve, 14, 0.115, 8, false), M('#f5d298'), 0, 0, 0, g);
  ball(0.145, '#fff7e8', g, -0.15, 0.86, -0.58);
  ball(0.11, '#c97e38', g, -0.09, 1.00, -0.49);
  // 亮綠松石沙漠圍巾＋向後飛揚的圍巾飄帶
  const sc = mesh(new THREE.TorusGeometry(0.23, 0.072, 8, 18), M('#22b5b5'), 0, 0.58, 0.18, g); sc.rotation.x = Math.PI / 2 + 0.22;
  const scTrim = mesh(new THREE.TorusGeometry(0.24, 0.025, 6, 18), M('#ffd24d'), 0, 0.54, 0.19, g); scTrim.rotation.x = Math.PI / 2 + 0.22;
  const st1 = box(0.14, 0.34, 0.045, '#22b5b5', g, 0.28, 0.56, -0.02); st1.rotation.set(0.75, -0.35, 0.65);
  const st2 = box(0.12, 0.22, 0.045, '#ffd24d', g, 0.42, 0.52, -0.18); st2.rotation.set(0.85, -0.4, 0.8);
  // 可愛狐狸頭＋尖白吻部＋黑鼻頭＋大眼＋腮紅
  ball(0.28, '#f5d298', g, 0, 0.78, 0.24, [1.06, 0.92, 0.96]);
  [-1, 1].forEach(s => {
    ball(0.14, '#fff7e8', g, s * 0.18, 0.72, 0.34, [1.1, 0.75, 0.75]);
    mesh(new THREE.CircleGeometry(0.058, 10), new THREE.MeshBasicMaterial({ color: '#ff8fb3', transparent: true, opacity: 0.76 }), s * 0.20, 0.73, 0.45, g);
  });
  cone(0.12, 0.24, '#fff7e8', g, 0, 0.72, 0.54).rotation.x = Math.PI / 2;
  ball(0.052, '#3b241a', g, 0, 0.73, 0.66);
  eyes(g, 0.81, 0.47, 0.12, 0.072, { blush: false });
  // 招牌超巨大耳廓狐大耳朵（外展大三角耳＋粉橘內耳＋白絨毛）
  [-1, 1].forEach(s => {
    const eg = new THREE.Group(); eg.position.set(s * 0.22, 0.96, 0.20); eg.rotation.set(0.10, s * -0.18, s * -0.58); g.add(eg);
    const outE = cone(0.22, 0.64, '#f0be74', eg, 0, 0.26, 0, { flat: true }, 5); outE.scale.set(1.0, 1.0, 0.34);
    const inE = cone(0.145, 0.46, '#ffb8a0', eg, 0, 0.22, 0.045, { flat: true }, 5); inE.scale.set(1.0, 1.0, 0.28);
    ball(0.085, '#fff7e8', eg, s * -0.05, 0.04, 0.06, [1.1, 0.9, 0.6]);
  });
  return g;
}

function scarabShaman() {
  const g = new THREE.Group();
  // 寶藍與青金石聖甲蟲軀幹＋華麗金邊
  const body = new THREE.Group(); body.position.set(0, 0.44, -0.02); body.rotation.x = -0.20; g.add(body);
  ball(0.42, '#2452a3', body, 0, 0, 0, [1.08, 0.78, 1.24], { r: 0.26 });
  // 左右寶石鞘翅＋金線脊
  [-1, 1].forEach(s => {
    ball(0.32, '#2eaec2', body, s * 0.18, 0.14, -0.08, [0.76, 0.56, 1.30], { r: 0.22, flat: true });
  });
  box(0.055, 0.16, 0.78, '#f5c842', body, 0, 0.26, -0.08, { r: 0.25 });
  const rim = mesh(new THREE.TorusGeometry(0.42, 0.045, 6, 20), M('#f5c842', { r: 0.25 }), 0, -0.02, 0, body);
  rim.rotation.x = Math.PI / 2; rim.scale.set(1.08, 1.22, 1);
  // 6 隻黃金甲蟲腿（前兩足微抬施法）
  [-1, 1].forEach(s => {
    [0.04, -0.22].forEach(z => {
      const l1 = cyl(0.052, 0.046, 0.34, '#1d3c78', g, s * 0.46, 0.22, z); l1.rotation.z = s * 0.85;
      ball(0.062, '#f5c842', g, s * 0.58, 0.08, z, [1, 0.65, 1.2]);
    });
    // 前祭司手舉起施法
    const arm = cyl(0.052, 0.046, 0.34, '#2452a3', g, s * 0.38, 0.54, 0.36); arm.rotation.x = 0.85; arm.rotation.z = s * 0.42;
    ball(0.072, '#f5c842', g, s * 0.44, 0.64, 0.52, [1, 1, 1], { r: 0.25 });
  });
  // 甲蟲頭＋金色太陽額冠＋發光金眼
  ball(0.28, '#1e4285', g, 0, 0.58, 0.44, [1.08, 0.84, 0.94], { r: 0.28 });
  // 黃金頭冠角
  [-1, 1].forEach(s => {
    const horn = cone(0.068, 0.24, '#ffd24d', g, s * 0.16, 0.82, 0.54, { flat: true, r: 0.25 }, 5);
    horn.rotation.z = s * -0.45; horn.rotation.x = 0.35;
  });
  ball(0.075, '#4ef2ff', g, 0, 0.78, 0.56, [1, 1, 0.6], { em: '#36dcff', ei: 1.0 });
  eyes(g, 0.60, 0.68, 0.125, 0.068, { color: '#ffe866', blush: false });
  // 招牌：背上托舉的璀璨發光大太陽球＋金色光輪與八道光芒！
  const sun = new THREE.Group(); sun.position.set(0, 1.08, -0.06); g.add(sun);
  ball(0.30, '#fff475', sun, 0, 0, 0, [1, 1, 1], { em: '#ffae1a', ei: 1.35, r: 0.15 });
  ball(0.36, '#ffcf40', sun, 0, 0, 0, [1, 1, 1], { op: 0.28, em: '#ff9c14', ei: 0.9 });
  const halo = mesh(new THREE.TorusGeometry(0.42, 0.026, 6, 24), M('#ffd84d', { em: '#ffae20', ei: 0.9 }), 0, 0, 0, sun);
  halo.rotation.y = 0.3;
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const ray = cone(0.055, 0.18, '#ffd84d', sun, Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0, { flat: true, em: '#ffb820', ei: 1.0 }, 4);
    ray.rotation.z = a - Math.PI / 2;
  }
  return g;
}

// 第 4 章：小雪怪寶寶、海豹砲手、極光水母
function yetiBaby() {
  const g = new THREE.Group();
  // 毛茸茸層次雪白圓身體＋可愛小腳
  ball(0.46, '#f5faff', g, 0, 0.52, -0.04, [1.14, 1.06, 1.0], { r: 0.92 });
  // 外圍毛球營造超蓬鬆毛皮輪廓
  [[-0.36, 0.66, -0.10, 0.20], [0.36, 0.66, -0.10, 0.20], [-0.34, 0.36, -0.14, 0.19], [0.34, 0.36, -0.14, 0.19],
   [0, 0.78, -0.34, 0.22], [0, 0.44, -0.36, 0.21]].forEach(([x, y, z, r]) => {
    ball(r, '#e8f4ff', g, x, y, z, [1, 1, 1], { r: 0.95 });
  });
  [-1, 1].forEach(s => {
    ball(0.18, '#8ec2e6', g, s * 0.24, 0.09, 0.06, [1.0, 0.52, 1.38]);
  });
  // 毛茸茸雪怪大頭＋淺冰藍小臉＋可愛雙小角＋頭頂呆毛
  ball(0.36, '#ffffff', g, 0, 1.02, 0.00, [1.14, 0.96, 1.0], { r: 0.92 });
  ball(0.25, '#8ec2e6', g, 0, 0.98, 0.18, [1.08, 0.86, 0.78]);
  ball(0.14, '#ffffff', g, 0, 1.34, 0.02, [1.2, 0.75, 1.0], { r: 0.95 });
  [-1, 1].forEach(s => {
    const horn = cone(0.085, 0.24, '#ffe299', g, s * 0.28, 1.32, 0.04, { flat: true }, 6);
    horn.rotation.z = s * -0.48; horn.rotation.x = 0.15;
    mesh(new THREE.CircleGeometry(0.062, 10), new THREE.MeshBasicMaterial({ color: '#ff8fb3', transparent: true, opacity: 0.80 }), s * 0.20, 0.93, 0.36, g);
  });
  eyes(g, 1.02, 0.36, 0.12, 0.075, { blush: false });
  // 微笑小嘴＋可愛單顆小虎牙
  box(0.14, 0.042, 0.04, '#365878', g, 0, 0.89, 0.37);
  cone(0.025, 0.055, '#ffffff', g, 0.04, 0.89, 0.39).rotation.x = Math.PI;
  // 雙手緊緊抱著一顆超大的微冰藍立體大雪球（與白毛清楚分層！）
  const sb = new THREE.Group(); sb.position.set(0, 0.50, 0.46); g.add(sb);
  mesh(new THREE.IcosahedronGeometry(0.34, 1), M('#d2efff', { flat: true, r: 0.78 }), 0, 0, 0, sb);
  ball(0.15, '#ffffff', sb, -0.15, 0.16, 0.17, [1, 0.85, 0.8], { r: 0.92 });
  ball(0.13, '#bfe6ff', sb, 0.16, -0.10, 0.20, [0.9, 1, 0.8], { r: 0.90 });
  [-1, 1].forEach(s => {
    const arm = cyl(0.11, 0.10, 0.44, '#f5faff', g, s * 0.42, 0.58, 0.20);
    arm.rotation.x = 1.15; arm.rotation.z = s * 0.45;
    ball(0.13, '#7bb5de', g, s * 0.35, 0.50, 0.48, [0.95, 0.9, 1.0]);
  });
  return g;
}

function sealCannon() {
  const g = new THREE.Group();
  // 圓胖珍珠白海豹身體＋淡藍灰背影＋雙側鰭＋尾鰭
  ball(0.40, '#edf5fc', g, 0, 0.44, 0.04, [1.05, 1.08, 1.12]);
  ball(0.34, '#b8cfe3', g, 0, 0.46, -0.12, [1.02, 1.0, 0.98]);
  ball(0.28, '#dbe8f4', g, 0, 0.26, -0.34, [0.95, 0.72, 1.15]);
  // 雙尾鰭與雙前鰭
  [-1, 1].forEach(s => {
    const tf = ball(0.18, '#a6c0d6', g, s * 0.18, 0.14, -0.60, [0.75, 0.35, 1.35]); tf.rotation.y = s * 0.42;
    const fl = ball(0.20, '#c6dced', g, s * 0.44, 0.24, 0.14, [1.22, 0.35, 0.72]); fl.rotation.z = s * -0.32; fl.rotation.y = s * -0.25;
  });
  // 紅色砲手小領巾
  const sc = mesh(new THREE.TorusGeometry(0.30, 0.065, 8, 18), M('#e64560'), 0, 0.72, 0.10, g); sc.rotation.x = Math.PI / 2 + 0.15;
  // 可愛海豹圓頭＋雙膨膨嘴邊肉＋黑圓鼻＋鬍鬚＋大眼＋腮紅
  ball(0.29, '#f2f8ff', g, 0, 0.88, 0.14, [1.04, 0.92, 1.0]);
  [-1, 1].forEach(s => {
    ball(0.11, '#ffffff', g, s * 0.09, 0.80, 0.39, [1.05, 0.85, 0.88]);
    mesh(new THREE.CircleGeometry(0.056, 10), new THREE.MeshBasicMaterial({ color: '#ff8fb3', transparent: true, opacity: 0.78 }), s * 0.20, 0.81, 0.38, g);
    [0.02, -0.04].forEach((dy, wi) => {
      const wh = cyl(0.009, 0.009, 0.20, '#6a7d96', g, s * 0.24, 0.80 + dy, 0.42);
      wh.rotation.z = Math.PI / 2 + s * (wi ? -0.18 : 0.15);
    });
  });
  ball(0.055, '#2b2438', g, 0, 0.85, 0.47, [1.15, 0.85, 0.8]);
  eyes(g, 0.91, 0.40, 0.13, 0.068, { blush: false });
  // 招牌：頭頂穩穩平衡著一門霜鐵木架雪砲（斜向上瞄準、內裝大雪球！）
  const can = new THREE.Group(); can.position.set(0, 1.25, 0.12); can.rotation.set(-0.36, 0.18, 0); g.add(can);
  // 頭頂木砲架與兩側小木輪
  box(0.28, 0.08, 0.34, '#9e6a3c', can, 0, -0.16, 0);
  [-1, 1].forEach(s => {
    const wh = cyl(0.10, 0.10, 0.045, '#7a4e28', can, s * 0.19, -0.14, -0.02); wh.rotation.z = Math.PI / 2;
    ball(0.035, '#f5c644', can, s * 0.22, -0.14, -0.02);
  });
  // 粗長鐵青砲管＋金銅砲口環＋深黑砲膛＋砲尾圓鈕＋積雪點綴
  const barrel = cyl(0.175, 0.225, 0.72, '#3d516e', can, 0, 0.04, 0.04, { r: 0.32 }); barrel.rotation.x = Math.PI / 2;
  const muzzle = mesh(new THREE.TorusGeometry(0.18, 0.036, 8, 18), M('#f5c644', { r: 0.26 }), 0, 0.04, 0.39, can);
  const bore = cyl(0.145, 0.145, 0.05, '#1e2838', can, 0, 0.04, 0.39); bore.rotation.x = Math.PI / 2;
  const band = mesh(new THREE.TorusGeometry(0.215, 0.030, 6, 18), M('#f5c644', { r: 0.26 }), 0, 0.04, -0.16, can);
  ball(0.10, '#304057', can, 0, 0.04, -0.36);
  ball(0.13, '#ffffff', can, -0.04, 0.21, -0.04, [1.1, 0.5, 1.3], { r: 0.95 });
  // 砲口探出的待發射白雪球
  ball(0.125, '#ffffff', can, 0, 0.04, 0.46, [1, 1, 1], { r: 0.92, em: '#bfe8ff', ei: 0.2 });
  return g;
}

function auroraJelly() {
  const g = new THREE.Group();
  // 半透明極光漸層大傘蓋（頂端極光薄荷綠→中段冰晶青→下緣夢幻紫粉）
  const dome = new THREE.Group(); dome.position.set(0, 0.98, 0); g.add(dome);
  const topCap = mesh(new THREE.SphereGeometry(0.45, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.36), M('#5cffc8', { r: 0.14, op: 0.78, em: '#36e8a8', ei: 0.55 }), 0, 0.06, 0, dome);
  topCap.scale.set(1.04, 1.05, 1.04);
  const midCap = mesh(new THREE.SphereGeometry(0.48, 20, 12, 0, Math.PI * 2, Math.PI * 0.24, Math.PI * 0.32), M('#5ee4ff', { r: 0.14, op: 0.74, em: '#38c8ff', ei: 0.50 }), 0, 0.02, 0, dome);
  midCap.scale.set(1.05, 1.0, 1.05);
  // 發光核心＋波浪極光紫粉傘緣
  ball(0.26, '#e6fffa', dome, 0, 0.10, 0, [1.05, 0.85, 1.05], { op: 0.65, em: '#94fff0', ei: 0.85 });
  const rim = mesh(new THREE.TorusGeometry(0.47, 0.075, 8, 24), M('#c97cff', { op: 0.84, em: '#a855ff', ei: 0.58 }), 0, -0.03, 0, dome);
  rim.rotation.x = Math.PI / 2;
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    ball(0.11, i % 2 ? '#d682ff' : '#7ae8ff', dome, Math.cos(a) * 0.45, -0.07, Math.sin(a) * 0.45, [1.0, 0.75, 1.0], { op: 0.82, em: i % 2 ? '#b45cff' : '#4ad8ff', ei: 0.5 });
  }
  // 可愛大眼＋粉腮紅浮現在水母傘蓋正面
  eyes(dome, 0.12, 0.48, 0.15, 0.075, { color: '#241a4a', blush: false });
  [-1, 1].forEach(s => mesh(new THREE.CircleGeometry(0.065, 10), new THREE.MeshBasicMaterial({ color: '#ff8cd8', transparent: true, opacity: 0.82 }), s * 0.25, 0.02, 0.47, dome));
  // 7 條長波浪極光觸手（薄荷／冰青／紫粉交替，自然垂至 y ≈ 0.15）
  const tCols = ['#5cffc8', '#5ee4ff', '#d682ff', '#7affd4', '#ff8cd8', '#5ee4ff', '#c97cff'];
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2 + 0.25;
    const rad = i === 0 ? 0.06 : 0.28;
    const bx = Math.cos(a) * rad, bz = Math.sin(a) * rad;
    const wave = (i % 2 ? 1 : -1) * 0.09;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bx, 0.90, bz),
      new THREE.Vector3(bx + Math.cos(a) * 0.08 + wave, 0.66, bz + Math.sin(a) * 0.08),
      new THREE.Vector3(bx - wave * 0.8, 0.40, bz + Math.sin(a) * 0.12),
      new THREE.Vector3(bx + Math.cos(a) * 0.12 + wave * 0.6, 0.17 + (i % 3) * 0.04, bz + Math.sin(a) * 0.06),
    ]);
    mesh(new THREE.TubeGeometry(curve, 14, i === 0 ? 0.045 : 0.036, 6, false), M(tCols[i], { op: 0.86, em: tCols[i], ei: 0.55 }), 0, 0, 0, g);
  }
  // 呼應放電環技能的淡亮極光光環
  const pulse = mesh(new THREE.TorusGeometry(0.56, 0.018, 6, 28), M('#9efff0', { op: 0.62, em: '#66ffe0', ei: 1.1 }), 0, 0.56, 0, g);
  pulse.rotation.set(Math.PI / 2 + 0.18, 0.2, 0);
  return g;
}

// 第 5 章：發條兵、鏡子精、星球機器人
function clockworkSoldier() {
  const g = new THREE.Group();
  // 皇家猩紅金釦玩具兵制服＋深藍靴褲
  cyl(0.24, 0.29, 0.48, '#d93450', g, 0, 0.50, 0);
  // 金色交叉肩帶＋腰帶＋三顆金釦
  [-1, 1].forEach(s => {
    const strap = box(0.055, 0.44, 0.30, '#ffd24d', g, 0, 0.54, 0.04, { r: 0.25 }); strap.rotation.z = s * 0.58;
    // 金色小肩章
    ball(0.095, '#ffd24d', g, s * 0.27, 0.72, 0, [1.15, 0.65, 1.15], { r: 0.25 });
    // 深藍短腿＋亮黑靴
    cyl(0.088, 0.082, 0.26, '#2b3259', g, s * 0.14, 0.16, 0);
    ball(0.115, '#1e2138', g, s * 0.14, 0.06, 0.07, [0.92, 0.58, 1.38], { r: 0.25 });
  });
  const belt = mesh(new THREE.TorusGeometry(0.27, 0.045, 6, 18), M('#1e2138'), 0, 0.36, 0, g); belt.rotation.x = Math.PI / 2;
  box(0.11, 0.09, 0.05, '#ffd24d', g, 0, 0.36, 0.28, { r: 0.22 });
  // 陶瓷粉嫩玩具頭＋大眼＋圓圓紅腮紅
  ball(0.26, '#ffe5cf', g, 0, 0.94, 0.02);
  eyes(g, 0.95, 0.26, 0.105, 0.065, { blush: false });
  [-1, 1].forEach(s => mesh(new THREE.CircleGeometry(0.065, 10), new THREE.MeshBasicMaterial({ color: '#ff6e8a', transparent: true, opacity: 0.82 }), s * 0.17, 0.87, 0.25, g));
  // 經典高頂玩具兵熊皮/高帽＋金帽徽＋金羽飾
  cyl(0.27, 0.25, 0.36, '#262b4d', g, 0, 1.28, 0.01);
  cyl(0.29, 0.29, 0.05, '#ffd24d', g, 0, 1.12, 0.01, { r: 0.25 });
  box(0.24, 0.04, 0.16, '#1a1d36', g, 0, 1.10, 0.22);
  ball(0.075, '#ffd24d', g, 0, 1.50, 0.04, [0.85, 1.25, 0.85], { r: 0.25 });
  // 招牌 1：背後超顯眼的巨大金色發條鑰匙（斜向背右上方伸出，雙圓環正面清晰露出！）
  const keyG = new THREE.Group(); keyG.position.set(0.08, 0.64, -0.22); keyG.rotation.set(0.32, -0.42, -0.18); g.add(keyG);
  const kShaft = cyl(0.046, 0.046, 0.56, '#f5c23b', keyG, 0, 0, -0.26, { r: 0.22 }); kShaft.rotation.x = Math.PI / 2;
  [-1, 1].forEach(sy => {
    const loop = mesh(new THREE.TorusGeometry(0.165, 0.046, 8, 18), M('#ffd84d', { r: 0.20, em: '#b88210', ei: 0.15 }), 0, sy * 0.165, -0.58, keyG);
    loop.rotation.y = 0.25;
  });
  // 招牌 2：左手前舉螺旋紋騎兵小長槍（放左側避免與右側發條重疊，斜正面雙特徵皆超清楚！）
  const rArm = cyl(0.058, 0.052, 0.30, '#d93450', g, 0.32, 0.56, 0.08); rArm.rotation.z = 0.45;
  ball(0.068, '#ffffff', g, 0.39, 0.44, 0.12);
  const lArm = cyl(0.06, 0.055, 0.32, '#d93450', g, -0.34, 0.60, 0.16); lArm.rotation.x = 1.15; lArm.rotation.z = -0.35;
  ball(0.072, '#ffffff', g, -0.40, 0.62, 0.30);
  const lance = new THREE.Group(); lance.position.set(-0.44, 0.64, 0.34); lance.rotation.set(0.88, 0.15, 0.22); g.add(lance);
  cone(0.11, 0.18, '#ffd24d', lance, 0, 0.04, 0, { r: 0.25 }, 10);
  cone(0.075, 0.72, '#fff5e0', lance, 0, 0.46, 0, { r: 0.25 }, 8);
  [0.24, 0.42, 0.60].forEach((ly, i) => {
    const r = 0.064 - i * 0.016;
    const ring = mesh(new THREE.TorusGeometry(r, 0.018, 6, 12), M('#d93450'), 0, ly, 0, lance); ring.rotation.x = Math.PI / 2;
  });
  cyl(0.032, 0.032, 0.24, '#7a4e2a', lance, 0, -0.14, 0);
  return g;
}

function mirrorSprite() {
  const g = new THREE.Group();
  const body = new THREE.Group(); body.position.set(0, 0.78, 0); g.add(body);
  // 華麗古董金色雕花橢圓鏡框＋頂冠紫水晶寶石＋底部垂墜尖飾
  const frame = mesh(new THREE.TorusGeometry(0.42, 0.078, 10, 28), M('#f0c44d', { r: 0.25 }), 0, 0, 0, body);
  frame.scale.set(0.86, 1.18, 0.85);
  const innerRim = mesh(new THREE.TorusGeometry(0.36, 0.028, 6, 24), M('#fff0a8', { r: 0.20 }), 0, 0, 0.04, body);
  innerRim.scale.set(0.86, 1.18, 0.85);
  // 背面紫絨鏡背＋正面晶亮水銀鏡面
  const back = cyl(0.37, 0.37, 0.08, '#4e327a', body, 0, 0, -0.04); back.rotation.x = Math.PI / 2; back.scale.set(0.86, 1, 1.18);
  const glass = cyl(0.36, 0.36, 0.04, '#cef2ff', body, 0, 0, 0.02, { r: 0.06, em: '#8cd8ff', ei: 0.45 });
  glass.rotation.x = Math.PI / 2; glass.scale.set(0.86, 1, 1.18);
  // 經典斜向白色鏡面反光條（一眼認出是鏡子！）
  const sh1 = box(0.11, 0.56, 0.02, '#ffffff', body, -0.10, 0.08, 0.05, { em: '#ffffff', ei: 0.85, op: 0.62 }); sh1.rotation.z = -0.46;
  const sh2 = box(0.045, 0.46, 0.02, '#ffffff', body, 0.04, -0.06, 0.05, { em: '#ffffff', ei: 0.85, op: 0.55 }); sh2.rotation.z = -0.46;
  // 鏡框上下雕花＋紫色星辰寶石
  [-1, 1].forEach(s => {
    ball(0.09, '#f0c44d', body, s * 0.14, 0.52, 0, [1.1, 0.8, 0.8], { r: 0.25 });
    ball(0.07, '#f0c44d', body, s * 0.36, 0.24, 0, [0.85, 1.1, 0.8], { r: 0.25 });
    ball(0.07, '#f0c44d', body, s * 0.36, -0.24, 0, [0.85, 1.1, 0.8], { r: 0.25 });
  });
  mesh(new THREE.OctahedronGeometry(0.125, 0), M('#c46eff', { em: '#a84dff', ei: 0.95, flat: true }), 0, 0.59, 0.03, body);
  cone(0.09, 0.22, '#f0c44d', body, 0, -0.59, 0, { r: 0.25 }, 6).rotation.x = Math.PI;
  // 鏡面內浮現可愛大眼與腮紅
  eyes(body, 0.05, 0.07, 0.125, 0.074, { color: '#3b2478', blush: false });
  [-1, 1].forEach(s => mesh(new THREE.CircleGeometry(0.06, 10), new THREE.MeshBasicMaterial({ color: '#ff8cd8', transparent: true, opacity: 0.78 }), s * 0.21, -0.05, 0.07, body));
  // 兩隻飄浮精靈小白手＋旁邊環繞的小分身鏡片碎片
  [-1, 1].forEach(s => {
    ball(0.095, '#f2e4ff', body, s * 0.50, -0.06, 0.16, [0.95, 1.05, 0.85], { em: '#cfa8ff', ei: 0.35 });
  });
  // 旁邊環繞的迷你橢圓小分身鏡與星塵鏡片（呼應反彈／分身技能）
  const shard = new THREE.Group(); shard.position.set(0.56, 0.30, 0.08); shard.rotation.set(0.12, -0.32, -0.18); body.add(shard);
  const sFrame = mesh(new THREE.TorusGeometry(0.11, 0.026, 6, 18), M('#f0c44d', { r: 0.25 }), 0, 0, 0, shard); sFrame.scale.set(0.85, 1.18, 0.8);
  const sGlass = cyl(0.10, 0.10, 0.025, '#d8f6ff', shard, 0, 0, 0.005, { em: '#8ce0ff', ei: 0.65 }); sGlass.rotation.x = Math.PI / 2; sGlass.scale.set(0.85, 1, 1.18);
  mesh(new THREE.OctahedronGeometry(0.055, 0), M('#c46eff', { em: '#a84dff', ei: 1.0, flat: true }), -0.52, 0.36, 0.06, body);
  return g;
}

function starOrbBot() {
  const g = new THREE.Group();
  const body = new THREE.Group(); body.position.set(0, 0.74, 0); g.add(body);
  // 圓球形珍珠銀紫星球機器人主體＋赤道金屬腰線
  ball(0.45, '#dde3f2', body, 0, 0, 0, [1, 1, 1], { r: 0.24 });
  const eq = mesh(new THREE.TorusGeometry(0.44, 0.052, 8, 24), M('#564485', { r: 0.28 }), 0, -0.04, 0, body);
  eq.rotation.x = Math.PI / 2;
  // 底部懸浮噴射底座＋發光青光浮空環
  cyl(0.22, 0.15, 0.14, '#564485', body, 0, -0.44, 0, { r: 0.28 });
  const thrust = mesh(new THREE.TorusGeometry(0.19, 0.032, 8, 20), M('#66f4ff', { em: '#38e4ff', ei: 1.35 }), 0, -0.56, 0, body);
  thrust.rotation.x = Math.PI / 2;
  // 斜傾星球金屬軌道環（呼應星球機器人與旋轉雷射感）
  const orbit = mesh(new THREE.TorusGeometry(0.62, 0.028, 6, 28), M('#ffd24d', { r: 0.24, em: '#ffae20', ei: 0.35 }), 0, 0, 0, body);
  orbit.rotation.set(Math.PI / 2 + 0.36, 0.28, 0);
  // 兩側圓潤迷你推進翼/小耳罩
  [-1, 1].forEach(s => {
    const pod = cyl(0.13, 0.13, 0.10, '#6a55a3', body, s * 0.45, 0, 0, { r: 0.26 }); pod.rotation.z = Math.PI / 2;
    ball(0.065, '#ffd24d', body, s * 0.51, 0, 0, [0.6, 1, 1], { r: 0.25 });
  });
  // 招牌 1：正中央超大發光獨眼雷射鏡頭（深紫鏡框＋青光外圈＋亮紅粉雷射核心＋高光）
  const lens = cyl(0.22, 0.24, 0.12, '#2a2045', body, 0, 0.04, 0.41, { r: 0.25 }); lens.rotation.x = Math.PI / 2;
  const lensRim = mesh(new THREE.TorusGeometry(0.21, 0.032, 8, 20), M('#ffd24d', { r: 0.24 }), 0, 0.04, 0.46, body);
  const iris = cyl(0.17, 0.17, 0.04, '#5cf4ff', body, 0, 0.04, 0.47, { em: '#2ce0ff', ei: 1.25 }); iris.rotation.x = Math.PI / 2;
  ball(0.09, '#ff4588', body, 0, 0.04, 0.48, [1, 1, 0.45], { em: '#ff2870', ei: 1.45 });
  ball(0.038, '#ffffff', body, 0.06, 0.10, 0.51, [1, 1, 0.5], { em: '#ffffff', ei: 1.0 });
  // 招牌 2：頭頂俏皮天線＋訊號線圈＋發光金星燈球
  const ant = new THREE.Group(); ant.position.set(0, 0.44, 0); ant.rotation.z = -0.14; body.add(ant);
  cyl(0.025, 0.042, 0.34, '#6a55a3', ant, 0, 0.16, 0, { r: 0.26 });
  mesh(new THREE.TorusGeometry(0.065, 0.018, 6, 12), M('#ffd24d'), 0, 0.12, 0, ant).rotation.x = Math.PI / 2;
  mesh(new THREE.TorusGeometry(0.052, 0.016, 6, 12), M('#ffd24d'), 0, 0.21, 0, ant).rotation.x = Math.PI / 2;
  ball(0.088, '#fff278', ant, 0, 0.36, 0, [1, 1, 1], { em: '#ffd830', ei: 1.4 });
  return g;
}

// ---------- 第 5 章 最終 Boss 候選：雙頭炎龍（原創 Q 版雙頭噴火龍） ----------
function twinDragon() {
  const g = new THREE.Group();
  const bodyCol = '#dc3c24';
  const darkBody = '#9e1f2c';
  const bellyCol = '#ffd76e';
  const bellyTrim = '#e59a2e';
  const hornBaseL = '#f2c76b';
  const hornTipL = '#d95c1a';
  const hornBaseR = '#e8b658';
  const hornTipR = '#3f1520';
  const clawCol = '#f7e0b0';
  const spineCol = '#ff9828';

  // 輔助：沿曲線建立平滑漸細管道（用於長頸與長尾）
  const taperedTube = (pts, radii, col, segs = 20, radSegs = 12, o = {}) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
    const geo = new THREE.TubeGeometry(curve, segs, 1, radSegs, false);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      curve.getPointAt(t, c);
      const fi = t * (radii.length - 1);
      const i0 = Math.floor(fi), i1 = Math.min(radii.length - 1, i0 + 1);
      const r = radii[i0] + (radii[i1] - radii[i0]) * (fi - i0);
      for (let j = 0; j <= radSegs; j++) {
        const idx = i * (radSegs + 1) + j;
        v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(r).add(c);
        pos.setXYZ(idx, v.x, v.y, v.z);
      }
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, M(col, o));
    g.add(m);
    return { mesh: m, curve };
  };

  // 1. 厚實 Q 版龍身（圓潤微挺胸，有威嚴感又不失可愛比例）
  const torso = ball(1.38, bodyCol, g, 0, 1.88, -0.10, [1.06, 1.08, 1.24]);
  torso.rotation.x = 0.20;
  // 寬厚胸肩基座（自然銜接左右雙長頸）
  ball(1.10, '#cf3224', g, 0, 2.52, 0.30, [1.24, 0.84, 0.90]);
  // 背部暖深紅護甲層次
  ball(1.08, darkBody, g, 0, 2.22, -0.60, [1.04, 0.92, 0.96]);

  // 2. 貼身弧形腹鱗（層層疊合、完整包覆前腹不破面）
  const bellyPlates = [
    { y: 2.56, z: 1.18, sx: 1.08, sy: 0.34, sz: 0.46, rx: -0.34 },
    { y: 2.22, z: 1.38, sx: 1.24, sy: 0.36, sz: 0.48, rx: -0.16 },
    { y: 1.86, z: 1.46, sx: 1.30, sy: 0.38, sz: 0.48, rx: 0.02 },
    { y: 1.50, z: 1.38, sx: 1.20, sy: 0.36, sz: 0.46, rx: 0.22 },
    { y: 1.18, z: 1.16, sx: 0.98, sy: 0.32, sz: 0.42, rx: 0.44 },
  ];
  bellyPlates.forEach((p, idx) => {
    const pl = ball(0.72, idx % 2 === 0 ? bellyCol : '#ffe08a', g, 0, p.y, p.z, [p.sx, p.sy, p.sz], { r: 0.46 });
    pl.rotation.x = p.rx;
    const rib = mesh(new THREE.TorusGeometry(0.64, 0.036, 6, 18, Math.PI), M(bellyTrim, { r: 0.44 }), 0, p.y - 0.13, p.z + 0.08, g);
    rib.rotation.x = Math.PI / 2 + p.rx * 0.55;
    rib.scale.set(p.sx * 0.90, 0.48, 1);
  });

  // 3. 粗壯後腿＋爪子（穩站 y=0）與明顯可愛的 Q 版短前爪
  [-1, 1].forEach(s => {
    // 大腿＋小腿＋寬厚腳掌
    ball(0.62, s < 0 ? bodyCol : '#c62b2b', g, s * 1.08, 1.04, -0.16, [0.92, 1.10, 1.05]);
    cyl(0.35, 0.42, 0.64, s < 0 ? '#cc3322' : '#b8252b', g, s * 1.10, 0.46, -0.04);
    ball(0.46, darkBody, g, s * 1.10, 0.21, 0.16, [1.04, 0.50, 1.32]);
    [-0.22, 0, 0.22].forEach((dx, ci) => {
      const cl = cone(0.088, 0.32, clawCol, g, s * 1.10 + dx, 0.13, 0.72 + (ci === 1 ? 0.08 : 0), { r: 0.30 }, 8);
      cl.rotation.x = Math.PI / 2 - 0.14;
    });
    // Q 版短前臂（肩球＋圓潤上臂＋前爪無縫銜接）
    const arm = new THREE.Group();
    arm.position.set(s * 1.14, 2.02, 0.60);
    arm.rotation.set(-0.18, s * 0.22, s * 0.28);
    g.add(arm);
    const aCol = s < 0 ? bodyCol : '#c42930';
    ball(0.27, aCol, arm, 0, 0, 0);
    const aVec = new THREE.Vector3(s * 0.28, -0.32, 0.48);
    const seg = cyl(0.18, 0.22, aVec.length(), aCol, arm, aVec.x * 0.5, aVec.y * 0.5, aVec.z * 0.5);
    seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), aVec.clone().normalize());
    ball(0.24, darkBody, arm, aVec.x, aVec.y, aVec.z, [1.02, 0.85, 1.16]);
    [-0.12, 0, 0.12].forEach(dx => {
      const fc = cone(0.052, 0.22, clawCol, arm, aVec.x + dx, aVec.y - 0.02, aVec.z + 0.24, { r: 0.28 }, 7);
      fc.rotation.x = Math.PI / 2 + 0.15;
    });
  });

  // 4. 兩條修長 S 曲線長頸＋獨立雙頭 Group（headL 紅橘／headR 深赤紅不同角型，並標記 mouthL / mouthR）
  const buildHeadAndNeck = (side) => {
    const isL = side < 0;
    const hCol = isL ? '#e84926' : '#b22038';
    const hShade = isL ? '#c23018' : '#851428';
    // 刻意錯開左右頭高度與前後深度，正面霸氣且側面也能同時看見雙頭
    const neckPts = isL
      ? [
          [-0.56, 2.52, 0.36],
          [-0.96, 3.16, 0.56],
          [-1.24, 3.88, 0.90],
          [-1.18, 4.52, 1.24],
          [-1.10, 4.92, 1.38],
        ]
      : [
          [ 0.56, 2.50, 0.32],
          [ 0.94, 3.04, 0.42],
          [ 1.22, 3.64, 0.56],
          [ 1.16, 4.18, 0.74],
          [ 1.06, 4.46, 0.84],
        ];
    const neckRadii = [0.54, 0.44, 0.37, 0.34, 0.33];
    const { curve } = taperedTube(neckPts, neckRadii, hCol, 22, 14);
    // 頸頂圓接頭避免旋轉露縫
    const topP = neckPts[neckPts.length - 1];
    ball(0.35, hCol, g, topP[0], topP[1], topP[2]);

    // 沿長頸前方排布金腹鱗、後方排布小火焰棘
    for (let i = 1; i <= 5; i++) {
      const t = i / 6;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const r = 0.48 - t * 0.14;
      const ns = ball(r * 0.64, bellyCol, g, pt.x * 0.96, pt.y - 0.02, pt.z + r * 0.66, [0.92, 0.42, 0.48], { r: 0.46 });
      ns.rotation.y = isL ? -0.22 : 0.22;
      if (i <= 4) {
        const sp = cone(0.10, 0.30, isL ? spineCol : '#ff6b35', g, pt.x * 1.02, pt.y + 0.04, pt.z - r * 0.94, { em: '#ff5500', ei: 0.42 }, 6);
        sp.rotation.x = -1.1 + tan.z * 0.4;
        sp.rotation.z = isL ? 0.24 : -0.24;
      }
    }

    // 獨立頭部 Group（pivot 設於頸頂，之後攻擊 AI 可直接旋轉 headL / headR 瞄準）
    const headG = new THREE.Group();
    headG.name = isL ? 'headL' : 'headR';
    headG.position.set(topP[0], topP[1] + 0.12, topP[2] + 0.04);
    headG.rotation.set(0.06, isL ? 0.12 : -0.14, isL ? 0.03 : -0.03);
    g.add(headG);

    // 圓潤 Q 版頭骨＋鼓臉頰
    ball(0.64, hCol, headG, 0, 0.14, 0.04, [1.06, 0.94, 1.08]);
    [-1, 1].forEach(cs => {
      ball(0.28, hShade, headG, cs * 0.48, -0.02, 0.14, [0.95, 0.85, 1.05]);
      const ck = cone(0.085, 0.28, isL ? hornBaseL : hornBaseR, headG, cs * 0.66, -0.04, -0.04, { r: 0.34 }, 6);
      ck.rotation.z = cs * -1.32; ck.rotation.x = -0.35;
    });

    // 上顎吻部（圓厚有力＋鼻孔微發炎光）
    ball(0.46, hCol, headG, 0, 0.02, 0.62, [1.08, 0.66, 1.18]);
    ball(0.32, hShade, headG, 0, 0.16, 0.72, [0.92, 0.56, 0.90]);
    [-1, 1].forEach(ns => {
      ball(0.08, hShade, headG, ns * 0.20, 0.18, 0.96, [1.0, 0.9, 0.8]);
      ball(0.046, '#ff9a2e', headG, ns * 0.20, 0.18, 1.03, [0.9, 0.9, 0.5], { em: '#ff5500', ei: 1.1 });
    });

    // 微張下顎＋熾熱口腔＋紅舌
    const jaw = new THREE.Group();
    jaw.position.set(0, -0.16, 0.28);
    jaw.rotation.x = 0.28;
    headG.add(jaw);
    ball(0.38, hShade, jaw, 0, -0.10, 0.36, [1.02, 0.44, 1.14]);
    ball(0.30, bellyCol, jaw, 0, -0.19, 0.34, [0.92, 0.32, 1.04]);
    ball(0.28, '#ff521a', jaw, 0, 0.04, 0.30, [0.95, 0.38, 1.02], { em: '#ff3c00', ei: 1.05 });
    ball(0.18, '#d92848', jaw, 0, 0.05, 0.48, [0.85, 0.25, 1.12]);

    // 上下小尖牙（左右犬齒明顯＋側牙）
    [
      { x: -0.24, z: 0.92, r: 0.068, h: 0.22 },
      { x:  0.24, z: 0.92, r: 0.068, h: 0.22 },
      { x: -0.36, z: 0.68, r: 0.055, h: 0.17 },
      { x:  0.36, z: 0.68, r: 0.055, h: 0.17 },
      { x: -0.10, z: 0.99, r: 0.048, h: 0.14 },
      { x:  0.10, z: 0.99, r: 0.048, h: 0.14 },
    ].forEach(t => {
      const f = cone(t.r, t.h, '#fff9eb', headG, t.x, -0.16, t.z, { r: 0.25 }, 7);
      f.rotation.x = Math.PI;
    });
    [-0.17, 0.17].forEach(lx => {
      const lf = cone(0.052, 0.16, '#fff9eb', jaw, lx, 0.06, 0.66, { r: 0.25 }, 7);
      lf.rotation.x = -0.1;
    });

    // 怒眼（發光金黃大眼＋直立銳瞳＋白高光＋內壓兇悍怒眉 \ /）
    [-1, 1].forEach(es => {
      const eyeG = new THREE.Group();
      eyeG.position.set(es * 0.38, 0.28, 0.50);
      eyeG.rotation.y = es * 0.34;
      headG.add(eyeG);
      ball(0.185, '#3b1018', eyeG, 0, 0, -0.02, [1.05, 1.12, 0.55]);
      ball(0.155, '#ffe852', eyeG, 0, 0, 0.03, [1.0, 1.08, 0.55], { em: '#ffaa00', ei: 0.95 });
      ball(0.072, '#220a14', eyeG, 0, -0.01, 0.10, [0.56, 1.30, 0.45]);
      ball(0.045, '#ffffff', eyeG, es * 0.045, 0.06, 0.125, [1, 1, 0.5], { em: '#ffffff', ei: 1.0 });
      // 怒眉：內側下壓、外側上揚（\ /）
      const brow = box(0.40, 0.11, 0.15, isL ? '#5c1414' : '#320816', eyeG, es * -0.01, 0.17, 0.07);
      brow.rotation.z = es * 0.42;
      brow.rotation.x = 0.12;
    });

    // 龍角（各自獨立 Group 無縫銜接：左頭修長後掠炎角；右頭粗壯外展鉤角＋額心角）
    if (isL) {
      [-1, 1].forEach(hs => {
        const hg = new THREE.Group();
        hg.position.set(hs * 0.30, 0.56, -0.04);
        hg.rotation.set(-0.56, 0, hs * -0.28);
        headG.add(hg);
        cyl(0.115, 0.175, 0.54, hornBaseL, hg, 0, 0.25, 0, { r: 0.34 });
        ball(0.115, hornBaseL, hg, 0, 0.52, 0, [1, 1, 1], { r: 0.34 });
        const tipG = new THREE.Group();
        tipG.position.set(0, 0.52, 0);
        tipG.rotation.set(-0.34, 0, hs * -0.08);
        hg.add(tipG);
        cone(0.115, 0.62, hornTipL, tipG, 0, 0.29, 0, { r: 0.32, em: '#ff5500', ei: 0.25 }, 8);
        // 額頭雙小冠棘
        const fr = cone(0.075, 0.26, spineCol, headG, hs * 0.15, 0.64, 0.22, { em: '#ff6600', ei: 0.35 }, 6);
        fr.rotation.x = -0.42;
      });
    } else {
      [-1, 1].forEach(hs => {
        const hg = new THREE.Group();
        hg.position.set(hs * 0.38, 0.52, -0.02);
        hg.rotation.set(-0.18, 0, hs * -0.82);
        headG.add(hg);
        cyl(0.13, 0.19, 0.48, hornBaseR, hg, 0, 0.22, 0, { r: 0.36 });
        ball(0.13, hornBaseR, hg, 0, 0.46, 0, [1, 1, 1], { r: 0.36 });
        const tipG = new THREE.Group();
        tipG.position.set(0, 0.46, 0);
        tipG.rotation.set(0.32, 0, hs * 0.62);
        hg.add(tipG);
        cone(0.13, 0.56, hornTipR, tipG, 0, 0.26, 0, { r: 0.36 }, 8);
      });
      // 右頭額心獨角（強化雙頭造型差異）
      const midHorn = cone(0.12, 0.44, hornBaseR, headG, 0, 0.72, 0.24, { r: 0.32 }, 7);
      midHorn.rotation.x = 0.22;
    }

    // 嘴部發射點標記（mouthL / mouthR，朝向 headG 的 +Z 前方）
    const mouth = new THREE.Object3D();
    mouth.name = isL ? 'mouthL' : 'mouthR';
    mouth.position.set(0, -0.14, 1.04);
    headG.add(mouth);
  };
  buildHeadAndNeck(-1);
  buildHeadAndNeck(1);

  // 5. 寬大火焰龍翼（骨架＋翼爪＋鋸齒狀暖焰翼膜）
  [-1, 1].forEach(s => {
    const wg = new THREE.Group();
    wg.position.set(s * 0.88, 2.74, -0.56);
    wg.rotation.y = s * -0.22;
    g.add(wg);

    const p0 = new THREE.Vector3(0, 0, 0);
    const pElbow = new THREE.Vector3(s * 1.48, 1.32, -0.32);
    const pTip1 = new THREE.Vector3(s * 3.16, 2.00, -0.66);
    const pTip2 = new THREE.Vector3(s * 2.90, 0.42, -0.50);
    const pTip3 = new THREE.Vector3(s * 2.04, -0.64, -0.28);
    const pRoot = new THREE.Vector3(s * 0.46, -0.96, 0.06);

    const bone = (a, b, r0, r1, col = darkBody) => {
      const dir = b.clone().sub(a), len = dir.length();
      const c = cyl(r1, r0, len, col, wg, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, { r: 0.46 });
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    };
    bone(p0, pElbow, 0.17, 0.14, darkBody);
    bone(pElbow, pTip1, 0.13, 0.065, darkBody);
    bone(pElbow, pTip2, 0.10, 0.055, '#7e1624');
    bone(pElbow, pTip3, 0.09, 0.05, '#7e1624');
    ball(0.17, darkBody, wg, pElbow.x, pElbow.y, pElbow.z);
    const wClaw = cone(0.088, 0.36, hornBaseL, wg, pElbow.x + s * 0.04, pElbow.y + 0.22, pElbow.z + 0.06, { r: 0.3 }, 7);
    wClaw.rotation.z = s * -0.35; wClaw.rotation.x = 0.25;

    const pMid12 = new THREE.Vector3(s * 2.56, 1.00, -0.48);
    const pMid23 = new THREE.Vector3(s * 2.14, -0.04, -0.34);
    const pMid3R = new THREE.Vector3(s * 1.16, -0.56, -0.08);
    const pts = [
      p0, pElbow, pRoot,
      pElbow, pTip1, pMid12,
      pElbow, pMid12, pTip2,
      pElbow, pTip2, pMid23,
      pElbow, pMid23, pTip3,
      pElbow, pTip3, pMid3R,
      pElbow, pMid3R, pRoot,
    ];
    const wGeo = new THREE.BufferGeometry().setFromPoints(pts);
    wGeo.computeVertexNormals();
    const wMat = new THREE.MeshStandardMaterial({
      color: '#ff6e2b',
      emissive: '#b82a0a',
      emissiveIntensity: 0.36,
      roughness: 0.55,
      side: THREE.DoubleSide,
      flatShading: true,
    });
    wg.add(new THREE.Mesh(wGeo, wMat));
  });

  // 6. 平滑粗壯長尾（曲線漸細＋尾底腹鱗＋背棘＋多層熾焰尾飾）
  const tailCoords = [
    [0.00, 1.38, -1.16],
    [0.10, 1.08, -1.84],
    [0.34, 0.90, -2.48],
    [0.72, 0.92, -3.04],
    [1.14, 1.18, -3.44],
    [1.42, 1.52, -3.66],
  ];
  const tailRadii = [0.64, 0.50, 0.38, 0.29, 0.21, 0.13];
  const { curve: tailCurve } = taperedTube(tailCoords, tailRadii, bodyCol, 22, 12);
  for (let i = 1; i <= 6; i++) {
    const t = i / 7;
    const pt = tailCurve.getPointAt(t);
    const r = 0.58 * (1 - t * 0.72);
    ball(r * 0.72, bellyCol, g, pt.x, pt.y - r * 0.52, pt.z, [0.82, 0.38, 0.92]);
    const sp = cone(0.10 + (1 - t) * 0.07, 0.32 + (1 - t) * 0.18, spineCol, g, pt.x, pt.y + r * 0.96, pt.z, { em: '#ff6600', ei: 0.48 }, 6);
    sp.rotation.x = -0.35;
  }
  // 背脊大棘（雙頸之間一路連到尾巴）
  [
    [0, 3.00, -0.30, 0.17, 0.46],
    [0, 2.54, -0.88, 0.18, 0.50],
    [0, 1.98, -1.18, 0.16, 0.44],
  ].forEach(([x, y, z, r, h]) => {
    const sp = cone(r, h, spineCol, g, x, y, z, { em: '#ff6600', ei: 0.52 }, 6);
    sp.rotation.x = -0.7;
  });
  // 尾端熾焰箭尾（三層火焰瓣）
  const tip = new THREE.Group();
  tip.position.set(1.46, 1.58, -3.70);
  tip.rotation.set(-0.55, 0.54, -0.35);
  g.add(tip);
  cone(0.34, 0.88, '#ff4d14', tip, 0, 0.36, 0, { em: '#ff3600', ei: 0.85 }, 7);
  cone(0.24, 0.68, '#ff9e24', tip, 0, 0.46, 0, { em: '#ff7800', ei: 0.95 }, 7);
  cone(0.13, 0.42, '#fff078', tip, 0, 0.52, 0, { em: '#ffe040', ei: 1.15 }, 6);

  return g;
}

// ---------- 最終 Boss：三頭炎龍（原創 Q 版三頭噴火龍，Antigravity 建模） ----------
function tripleDragon() {
  const g = new THREE.Group();
  const bodyCol = '#dc3c24';
  const darkBody = '#9e1f2c';
  const bellyCol = '#ffd76e';
  const bellyTrim = '#e59a2e';
  const hornGold = '#f2c76b';
  const hornAmber = '#e8b658';
  const hornTipL = '#d95c1a';
  const hornTipR = '#b8421a';
  const clawCol = '#f7e0b0';
  const spineCol = '#ff9828';

  // 輔助：沿曲線建立平滑漸細管道（用於三條長頸與長尾）
  const taperedTube = (pts, radii, col, segs = 20, radSegs = 12, o = {}) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
    const geo = new THREE.TubeGeometry(curve, segs, 1, radSegs, false);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      curve.getPointAt(t, c);
      const fi = t * (radii.length - 1);
      const i0 = Math.floor(fi), i1 = Math.min(radii.length - 1, i0 + 1);
      const r = radii[i0] + (radii[i1] - radii[i0]) * (fi - i0);
      for (let j = 0; j <= radSegs; j++) {
        const idx = i * (radSegs + 1) + j;
        v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(r).add(c);
        pos.setXYZ(idx, v.x, v.y, v.z);
      }
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, M(col, o));
    g.add(m);
    return { mesh: m, curve };
  };

  // 1. 厚實 Q 版龍身（圓潤微挺胸，肩胸略加寬以自然承載三條長頸）
  const torso = ball(1.42, bodyCol, g, 0, 1.88, -0.10, [1.14, 1.06, 1.24]);
  torso.rotation.x = 0.20;
  ball(1.16, '#cf3224', g, 0, 2.52, 0.28, [1.38, 0.84, 0.90]);
  ball(1.10, darkBody, g, 0, 2.22, -0.62, [1.10, 0.92, 0.96]);

  // 2. 貼身弧形黃腹鱗（層層疊合、完整包覆前腹）
  const bellyPlates = [
    { y: 2.56, z: 1.18, sx: 1.16, sy: 0.34, sz: 0.46, rx: -0.34 },
    { y: 2.22, z: 1.40, sx: 1.32, sy: 0.36, sz: 0.48, rx: -0.16 },
    { y: 1.86, z: 1.48, sx: 1.38, sy: 0.38, sz: 0.48, rx: 0.02 },
    { y: 1.50, z: 1.40, sx: 1.26, sy: 0.36, sz: 0.46, rx: 0.22 },
    { y: 1.18, z: 1.18, sx: 1.04, sy: 0.32, sz: 0.42, rx: 0.44 },
  ];
  bellyPlates.forEach((p, idx) => {
    const pl = ball(0.72, idx % 2 === 0 ? bellyCol : '#ffe08a', g, 0, p.y, p.z, [p.sx, p.sy, p.sz], { r: 0.46 });
    pl.rotation.x = p.rx;
    const rib = mesh(new THREE.TorusGeometry(0.64, 0.036, 6, 18, Math.PI), M(bellyTrim, { r: 0.44 }), 0, p.y - 0.13, p.z + 0.08, g);
    rib.rotation.x = Math.PI / 2 + p.rx * 0.55;
    rib.scale.set(p.sx * 0.90, 0.48, 1);
  });

  // 3. 粗壯後腿＋爪子（穩站 y=0）與 Q 版短前爪
  [-1, 1].forEach(s => {
    ball(0.64, bodyCol, g, s * 1.16, 1.04, -0.16, [0.94, 1.10, 1.05]);
    cyl(0.36, 0.43, 0.64, '#cc3322', g, s * 1.18, 0.46, -0.04);
    ball(0.46, darkBody, g, s * 1.18, 0.21, 0.16, [1.06, 0.50, 1.32]);
    [-0.22, 0, 0.22].forEach((dx, ci) => {
      const cl = cone(0.088, 0.32, clawCol, g, s * 1.18 + dx, 0.13, 0.72 + (ci === 1 ? 0.08 : 0), { r: 0.30 }, 8);
      cl.rotation.x = Math.PI / 2 - 0.14;
    });

    const arm = new THREE.Group();
    arm.position.set(s * 1.24, 2.02, 0.60);
    arm.rotation.set(-0.18, s * 0.22, s * 0.28);
    g.add(arm);
    const aCol = '#d43624';
    ball(0.27, aCol, arm, 0, 0, 0);
    const aVec = new THREE.Vector3(s * 0.28, -0.32, 0.48);
    const seg = cyl(0.18, 0.22, aVec.length(), aCol, arm, aVec.x * 0.5, aVec.y * 0.5, aVec.z * 0.5);
    seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), aVec.clone().normalize());
    ball(0.24, darkBody, arm, aVec.x, aVec.y, aVec.z, [1.02, 0.85, 1.16]);
    [-0.12, 0, 0.12].forEach(dx => {
      const fc = cone(0.052, 0.22, clawCol, arm, aVec.x + dx, aVec.y - 0.02, aVec.z + 0.24, { r: 0.28 }, 7);
      fc.rotation.x = Math.PI / 2 + 0.15;
    });
  });

  // 4. 三條 S 曲線長頸＋三顆獨立頭 Group（headL / headM / headR 與 mouthL / mouthM / mouthR）
  const buildHeadAndNeck = (cfg) => {
    const {
      key, headName, mouthName, hCol, hShade,
      neckPts, neckRadii, rotY, rotZ, scale, side,
    } = cfg;
    const { curve } = taperedTube(neckPts, neckRadii, hCol, 22, 14);
    const topP = neckPts[neckPts.length - 1];
    ball(neckRadii[neckRadii.length - 1] + 0.02, hCol, g, topP[0], topP[1], topP[2]);

    // 頸前平滑黃腹鱗＋頸背啞光小棘（無發光環紋）
    for (let i = 1; i <= 5; i++) {
      const t = i / 6;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const r = neckRadii[0] * (1 - t * 0.35);
      const ns = ball(
        r * 0.58,
        bellyCol,
        g,
        pt.x + side * r * 0.12,
        pt.y - 0.02,
        pt.z + r * 0.64,
        [0.88, 0.40, 0.46],
        { r: 0.48 }
      );
      ns.rotation.y = side * 0.22;
      if (i <= 4) {
        const sp = cone(
          0.09,
          0.26,
          spineCol,
          g,
          pt.x - side * r * 0.08,
          pt.y + 0.04,
          pt.z - r * 0.88,
          { r: 0.45 },
          6
        );
        sp.rotation.x = -1.1 + tan.z * 0.4;
        sp.rotation.z = -side * 0.20;
      }
    }

    // 獨立頭部 Group（pivot 在頸頂，朝向 +Z 前方）
    const headG = new THREE.Group();
    headG.name = headName;
    headG.position.set(topP[0], topP[1] + 0.12, topP[2] + 0.04);
    headG.rotation.set(0.06, rotY, rotZ);
    headG.scale.setScalar(scale);
    g.add(headG);

    // 圓潤 Q 版頭骨與鼓臉頰
    ball(0.64, hCol, headG, 0, 0.14, 0.04, [1.06, 0.94, 1.08]);
    [-1, 1].forEach(cs => {
      ball(0.28, hShade, headG, cs * 0.46, -0.02, 0.14, [0.94, 0.84, 1.02]);
    });

    // 上顎吻部與小鼻孔
    ball(0.46, hCol, headG, 0, 0.02, 0.62, [1.08, 0.66, 1.18]);
    ball(0.32, hShade, headG, 0, 0.16, 0.72, [0.92, 0.56, 0.90]);
    [-1, 1].forEach(ns => {
      ball(0.08, hShade, headG, ns * 0.20, 0.18, 0.96, [1.0, 0.9, 0.8]);
      ball(0.044, '#3a1414', headG, ns * 0.20, 0.18, 1.03, [0.9, 0.9, 0.5]);
    });

    // 微張下顎＋熾熱口腔＋紅舌
    const jaw = new THREE.Group();
    jaw.position.set(0, -0.16, 0.28);
    jaw.rotation.x = 0.28;
    headG.add(jaw);
    ball(0.38, hShade, jaw, 0, -0.10, 0.36, [1.02, 0.44, 1.14]);
    ball(0.30, bellyCol, jaw, 0, -0.19, 0.34, [0.92, 0.32, 1.04]);
    ball(0.28, '#ff521a', jaw, 0, 0.04, 0.30, [0.95, 0.38, 1.02], { em: '#ff3c00', ei: 0.95 });
    ball(0.18, '#d92848', jaw, 0, 0.05, 0.48, [0.85, 0.25, 1.12]);

    // 上下小尖牙
    [
      { x: -0.24, z: 0.92, r: 0.066, h: 0.21 },
      { x:  0.24, z: 0.92, r: 0.066, h: 0.21 },
      { x: -0.36, z: 0.68, r: 0.054, h: 0.16 },
      { x:  0.36, z: 0.68, r: 0.054, h: 0.16 },
      { x: -0.10, z: 0.99, r: 0.046, h: 0.13 },
      { x:  0.10, z: 0.99, r: 0.046, h: 0.13 },
    ].forEach(t => {
      const f = cone(t.r, t.h, '#fff9eb', headG, t.x, -0.16, t.z, { r: 0.25 }, 7);
      f.rotation.x = Math.PI;
    });
    [-0.17, 0.17].forEach(lx => {
      const lf = cone(0.050, 0.15, '#fff9eb', jaw, lx, 0.06, 0.66, { r: 0.25 }, 7);
      lf.rotation.x = -0.1;
    });

    // 白底深瞳大眼＋白高光＋威風怒眉（白／深色系）
    [-1, 1].forEach(es => {
      const eyeG = new THREE.Group();
      eyeG.position.set(es * 0.38, 0.28, 0.50);
      eyeG.rotation.y = es * 0.34;
      headG.add(eyeG);
      ball(0.185, '#2a1218', eyeG, 0, 0, -0.02, [1.05, 1.12, 0.55]);
      ball(0.155, '#ffffff', eyeG, 0, 0, 0.03, [1.0, 1.08, 0.55], { r: 0.28 });
      ball(0.078, '#1e1324', eyeG, 0, -0.01, 0.10, [0.70, 1.18, 0.45], { r: 0.20 });
      ball(0.044, '#ffffff', eyeG, es * 0.042, 0.058, 0.126, [1, 1, 0.5], { em: '#ffffff', ei: 0.85 });
      const brow = box(0.39, 0.11, 0.15, '#4a1216', eyeG, es * -0.01, 0.17, 0.07);
      brow.rotation.z = es * 0.40;
      brow.rotation.x = 0.12;
    });

    // 三顆頭各自不同的 Q 版龍角（中間為小王冠狀短角，左右為不同弧度雙段角）
    if (key === 'M') {
      // 小王冠狀短角環（高度精巧，不拔高總高度）
      const crownRing = mesh(
        new THREE.TorusGeometry(0.32, 0.062, 7, 18),
        M(hornGold, { r: 0.32 }),
        0, 0.64, 0.04, headG
      );
      crownRing.rotation.x = Math.PI / 2 + 0.14;
      const crownSpikes = [
        { a: 0,       r: 0.105, h: 0.36, tilt: 0.14 },
        { a:  0.95,   r: 0.088, h: 0.28, tilt: 0.18 },
        { a: -0.95,   r: 0.088, h: 0.28, tilt: 0.18 },
        { a:  2.05,   r: 0.078, h: 0.24, tilt: 0.22 },
        { a: -2.05,   r: 0.078, h: 0.24, tilt: 0.22 },
      ];
      crownSpikes.forEach(sp => {
        const px = Math.sin(sp.a) * 0.31;
        const pz = Math.cos(sp.a) * 0.31 + 0.04;
        const c = cone(sp.r, sp.h, hornGold, headG, px, 0.66 + sp.h * 0.42, pz, { r: 0.30 }, 7);
        c.rotation.x = Math.cos(sp.a) * sp.tilt;
        c.rotation.z = -Math.sin(sp.a) * sp.tilt;
      });
      // 兩側短後掠耳角增加主頭份量
      [-1, 1].forEach(hs => {
        const sh = cone(0.11, 0.42, hornAmber, headG, hs * 0.48, 0.48, -0.22, { r: 0.34 }, 7);
        sh.rotation.set(-0.78, 0, hs * -0.58);
      });
    } else if (key === 'L') {
      // 左頭：修長後掠雙段角
      [-1, 1].forEach(hs => {
        const hg = new THREE.Group();
        hg.position.set(hs * 0.30, 0.54, -0.04);
        hg.rotation.set(-0.58, 0, hs * -0.32);
        headG.add(hg);
        cyl(0.105, 0.16, 0.44, hornGold, hg, 0, 0.20, 0, { r: 0.34 });
        ball(0.105, hornGold, hg, 0, 0.42, 0, [1, 1, 1], { r: 0.34 });
        const tipG = new THREE.Group();
        tipG.position.set(0, 0.42, 0);
        tipG.rotation.set(-0.32, 0, hs * -0.08);
        hg.add(tipG);
        cone(0.105, 0.50, hornTipL, tipG, 0, 0.23, 0, { r: 0.32 }, 8);
      });
    } else {
      // 右頭：外展微鉤短粗角＋可愛鼻樑小角
      [-1, 1].forEach(hs => {
        const hg = new THREE.Group();
        hg.position.set(hs * 0.36, 0.50, -0.02);
        hg.rotation.set(-0.18, 0, hs * -0.78);
        headG.add(hg);
        cyl(0.115, 0.17, 0.40, hornAmber, hg, 0, 0.18, 0, { r: 0.36 });
        ball(0.115, hornAmber, hg, 0, 0.38, 0, [1, 1, 1], { r: 0.36 });
        const tipG = new THREE.Group();
        tipG.position.set(0, 0.38, 0);
        tipG.rotation.set(0.28, 0, hs * 0.56);
        hg.add(tipG);
        cone(0.115, 0.44, hornTipR, tipG, 0, 0.20, 0, { r: 0.36 }, 8);
      });
      const noseHorn = cone(0.085, 0.26, hornGold, headG, 0, 0.32, 0.78, { r: 0.32 }, 7);
      noseHorn.rotation.x = 0.28;
    }

    // 嘴部發射點標記（mouthL / mouthM / mouthR，朝向 headG 的 +Z 前方）
    const mouth = new THREE.Object3D();
    mouth.name = mouthName;
    mouth.position.set(0, -0.14, 1.04);
    headG.add(mouth);
  };

  // 左頭：略往左外張、朝 +Z 前方
  buildHeadAndNeck({
    key: 'L',
    headName: 'headL',
    mouthName: 'mouthL',
    hCol: '#e84c26',
    hShade: '#c23118',
    neckPts: [
      [-0.76, 2.52, 0.34],
      [-1.28, 2.98, 0.46],
      [-1.72, 3.46, 0.72],
      [-1.88, 3.88, 1.00],
      [-1.86, 4.10, 1.16],
    ],
    neckRadii: [0.46, 0.39, 0.33, 0.30, 0.29],
    rotY: -0.15,
    rotZ: 0.04,
    scale: 1.0,
    side: -1,
  });

  // 中頭：最高、最大（約 1.15 倍）、正朝 +Z 前方
  buildHeadAndNeck({
    key: 'M',
    headName: 'headM',
    mouthName: 'mouthM',
    hCol: '#dc3820',
    hShade: '#b02418',
    neckPts: [
      [0.00, 2.62, 0.22],
      [0.00, 3.20, 0.06],
      [0.00, 3.82, 0.36],
      [0.00, 4.40, 0.82],
      [0.00, 4.80, 1.10],
    ],
    neckRadii: [0.52, 0.44, 0.38, 0.35, 0.34],
    rotY: 0.0,
    rotZ: 0.0,
    scale: 1.15,
    side: 0,
  });

  // 右頭：略往右外張、朝 +Z 前方
  buildHeadAndNeck({
    key: 'R',
    headName: 'headR',
    mouthName: 'mouthR',
    hCol: '#e04224',
    hShade: '#b62a1c',
    neckPts: [
      [0.76, 2.52, 0.34],
      [1.28, 2.98, 0.46],
      [1.72, 3.46, 0.72],
      [1.88, 3.88, 1.00],
      [1.86, 4.10, 1.16],
    ],
    neckRadii: [0.46, 0.39, 0.33, 0.30, 0.29],
    rotY: 0.15,
    rotZ: -0.04,
    scale: 1.0,
    side: 1,
  });

  // 5. 圓潤飽滿火焰龍翼（沿用 twinDragon 結構與可愛比例，略寬）
  [-1, 1].forEach(s => {
    const wg = new THREE.Group();
    wg.position.set(s * 0.98, 2.74, -0.62);
    wg.rotation.y = s * -0.26;
    g.add(wg);

    const p0 = new THREE.Vector3(0, 0, 0);
    const pElbow = new THREE.Vector3(s * 1.54, 1.28, -0.32);
    const pTip1 = new THREE.Vector3(s * 3.26, 1.94, -0.66);
    const pTip2 = new THREE.Vector3(s * 2.98, 0.44, -0.50);
    const pTip3 = new THREE.Vector3(s * 2.10, -0.62, -0.28);
    const pRoot = new THREE.Vector3(s * 0.48, -0.96, 0.06);

    const bone = (a, b, r0, r1, col = darkBody) => {
      const dir = b.clone().sub(a), len = dir.length();
      const c = cyl(r1, r0, len, col, wg, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, { r: 0.46 });
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    };
    bone(p0, pElbow, 0.17, 0.14, darkBody);
    bone(pElbow, pTip1, 0.13, 0.065, darkBody);
    bone(pElbow, pTip2, 0.10, 0.055, '#7e1624');
    bone(pElbow, pTip3, 0.09, 0.05, '#7e1624');
    ball(0.17, darkBody, wg, pElbow.x, pElbow.y, pElbow.z);
    const wClaw = cone(0.088, 0.34, hornGold, wg, pElbow.x + s * 0.04, pElbow.y + 0.20, pElbow.z + 0.06, { r: 0.3 }, 7);
    wClaw.rotation.z = s * -0.35;
    wClaw.rotation.x = 0.25;

    const pMid12 = new THREE.Vector3(s * 2.74, 1.06, -0.50);
    const pMid23 = new THREE.Vector3(s * 2.28, -0.02, -0.34);
    const pMid3R = new THREE.Vector3(s * 1.24, -0.62, -0.08);
    const pts = [
      p0, pElbow, pRoot,
      pElbow, pTip1, pMid12,
      pElbow, pMid12, pTip2,
      pElbow, pTip2, pMid23,
      pElbow, pMid23, pTip3,
      pElbow, pTip3, pMid3R,
      pElbow, pMid3R, pRoot,
    ];
    const wGeo = new THREE.BufferGeometry().setFromPoints(pts);
    wGeo.computeVertexNormals();
    const wMat = new THREE.MeshStandardMaterial({
      color: '#ff6e2b',
      emissive: '#b82a0a',
      emissiveIntensity: 0.34,
      roughness: 0.55,
      side: THREE.DoubleSide,
      flatShading: true,
    });
    wg.add(new THREE.Mesh(wGeo, wMat));
  });

  // 6. 平滑粗壯長尾（曲線漸細＋黃腹鱗＋背棘＋三層火焰尾飾）
  const tailCoords = [
    [0.00, 1.38, -1.16],
    [0.10, 1.08, -1.84],
    [0.34, 0.90, -2.48],
    [0.72, 0.92, -3.04],
    [1.14, 1.18, -3.44],
    [1.42, 1.52, -3.66],
  ];
  const tailRadii = [0.64, 0.50, 0.38, 0.29, 0.21, 0.13];
  const { curve: tailCurve } = taperedTube(tailCoords, tailRadii, bodyCol, 22, 12);
  for (let i = 1; i <= 6; i++) {
    const t = i / 7;
    const pt = tailCurve.getPointAt(t);
    const r = 0.58 * (1 - t * 0.72);
    ball(r * 0.72, bellyCol, g, pt.x, pt.y - r * 0.52, pt.z, [0.82, 0.38, 0.92]);
    const sp = cone(0.10 + (1 - t) * 0.07, 0.32 + (1 - t) * 0.18, spineCol, g, pt.x, pt.y + r * 0.96, pt.z, { em: '#ff6600', ei: 0.42 }, 6);
    sp.rotation.x = -0.35;
  }

  // 背脊大棘（中頸後方一路連到尾巴）
  [
    [0, 2.86, -0.58, 0.16, 0.44],
    [0, 2.46, -0.94, 0.18, 0.48],
    [0, 1.98, -1.20, 0.16, 0.44],
  ].forEach(([x, y, z, r, h]) => {
    const sp = cone(r, h, spineCol, g, x, y, z, { em: '#ff6600', ei: 0.45 }, 6);
    sp.rotation.x = -0.7;
  });

  // 尾端三層熾焰尾飾
  const tip = new THREE.Group();
  tip.position.set(1.46, 1.58, -3.70);
  tip.rotation.set(-0.55, 0.54, -0.35);
  g.add(tip);
  cone(0.34, 0.88, '#ff4d14', tip, 0, 0.36, 0, { em: '#ff3600', ei: 0.85 }, 7);
  cone(0.24, 0.68, '#ff9e24', tip, 0, 0.46, 0, { em: '#ff7800', ei: 0.95 }, 7);
  cone(0.13, 0.42, '#fff078', tip, 0, 0.52, 0, { em: '#ffe040', ei: 1.15 }, 6);

  return g;
}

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
  frogBubble, hedgehog, dandelion, ladybug, mole, butterflyFairy,
  sprite, bee: () => bee(), beeCaptain: () => bee(1.5, true), snail, treeGuard, queenTree,
  acornBomb, vineFlower, fireflyNurse, gummyBear, cupcakeMimic, owlMage,
  cactus, scorpion: () => scorpion(), rockScorpion: () => scorpion(1.6, true, '#9a8a7a'), hourglassLord,
  sandWorm, boomerangLizard, mummyRabbit, crystalCrab, fennec, scarabShaman,
  snowball, iceSpirit, penguin, iceWolf, snowman, frostColossus,
  iceBat, snowNinja, crystalTurtle, yetiBaby, sealCannon, auroraJelly,
  golem, wisp, dragon, twinDragon, tripleDragon,
  shadowCat, pumpkinBomb, splitBlob, clockworkSoldier, mirrorSprite, starOrbBot,
};
polishAll(BUILD);   // 小怪換成精緻版（合成零件＋漸層、邊緣光、描邊）
