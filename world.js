// 星光勇者 · 場景：5 章各自的地面、天空、裝飾、環境粒子；同一章每關換時段與擺設，Boss 關有專屬競技場
import * as THREE from 'three';

// 章節主題（地面壓暗降飽和，讓角色與特效跳出來；配色與 Antigravity 討論後定案）
export const THEMES = [
  { name: '微光草原', ground: ['#5f9a6e', '#558d63', '#6aa676', '#4f8460'], sky: '#8fd0f0', fog: '#a6dcf2', clearing: '#8cc48a',
    deco: 'meadow', particle: { color: '#fff1a8', size: 0.22, vy: 0.35, vx: 0.1, count: 160 } },
  { name: '糖霜森林', ground: ['#4f6b6e', '#5a6f78', '#6a6582', '#476166'], sky: '#8a93c8', fog: '#9a96c4', clearing: '#7d8aa0',
    deco: 'candy', particle: { color: '#ffd6ea', size: 0.2, vy: -0.6, vx: 0.15, count: 200 } },
  { name: '晶鹽沙海', ground: ['#b08a7f', '#a47f78', '#9a8a8e', '#b89488'], sky: '#f0b08a', fog: '#e8b49a', clearing: '#c9a597',
    deco: 'salt', particle: { color: '#fff3d6', size: 0.16, vy: 0.05, vx: 2.2, count: 180 } },
  { name: '雪絨高地', ground: ['#7f9bbd', '#7391b3', '#8aa6c6', '#6b87aa'], sky: '#5b74a8', fog: '#7d93bf', clearing: '#a3b8d4',
    deco: 'snow', particle: { color: '#ffffff', size: 0.24, vy: -1.4, vx: 0.5, count: 260 } },
  { name: '星塵要塞', ground: ['#3a3a5a', '#33344f', '#454266', '#2e2f48'], sky: '#2a2450', fog: '#3a3266', clearing: '#4f4a78',
    deco: 'star', particle: { color: '#bfe0ff', size: 0.2, vy: 0.5, vx: 0, count: 200 } },
];
// 同一章 24 關：每 6 關換一個時段（早晨／正午／黃昏／星夜）
const TIMES = [
  { sky: 0, tint: '#ffffff', sun: 2.2, hemi: 2.2, name: '早晨' },
  { sky: 0.15, tint: '#fff6e0', sun: 2.4, hemi: 2.3, name: '正午' },
  { sky: 0.45, tint: '#ffb27a', sun: 2.0, hemi: 1.9, name: '黃昏' },
  { sky: 0.6, tint: '#6a6ad0', sun: 1.5, hemi: 1.7, name: '星夜' },
];

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });
const glow = (c, op = 0.9) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });

// 星形粒子貼圖（四角星芒）
export const STAR_TEX = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 14); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#fff'; g.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 4 : 31; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
  g.closePath(); g.globalAlpha = 0.9; g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();

// 把多個實例塞進 InstancedMesh
function inst(geo, mat, list) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  list.forEach((it, i) => { E.set(it.rx || 0, it.ry || 0, it.rz || 0); Q.setFromEuler(E); M.compose(new THREE.Vector3(it.x, it.y, it.z), Q, new THREE.Vector3(it.sx ?? it.s, it.sy ?? it.s, it.sz ?? it.s)); m.setMatrixAt(i, M); });
  m.count = list.length; return m;
}

export function buildWorld(scene, stage, ARENA, isBoss) {
  const ch = Math.min(5, Math.ceil(stage / 24)), T = THEMES[ch - 1], v = (stage - 1) % 24, time = TIMES[Math.floor(v / 6)];
  const R = rng(stage * 7919 + 13), rr = (a, b) => a + R() * (b - a);
  const root = new THREE.Group(); const anim = [];

  // 天空、霧、光
  const sky = new THREE.Color(T.sky).lerp(new THREE.Color(time.tint), time.sky);
  if (isBoss) sky.lerp(new THREE.Color('#3a2050'), 0.35);
  scene.background = sky; scene.fog = new THREE.Fog(sky.clone().lerp(new THREE.Color(T.fog), 0.5), 32, 72);

  // 地面（程式畫的斑塊貼圖）
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d');
  g.fillStyle = T.ground[0]; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) { g.fillStyle = T.ground[1 + (i % 3)]; g.globalAlpha = rr(0.4, 0.9); g.beginPath(); g.arc(R() * 512, R() * 512, rr(4, 20), 0, 7); g.fill(); }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(10, 10); tex.colorSpace = THREE.SRGBColorSpace;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(80, 48), new THREE.MeshLambertMaterial({ map: tex, color: new THREE.Color('#ffffff').lerp(new THREE.Color(time.tint), time.sky * 0.5) }));
  ground.rotation.x = -Math.PI / 2; root.add(ground);
  const clearing = new THREE.Mesh(new THREE.CircleGeometry(ARENA + 1, 48), new THREE.MeshLambertMaterial({ color: T.clearing, transparent: true, opacity: 0.35 }));
  clearing.rotation.x = -Math.PI / 2; clearing.position.y = 0.01; root.add(clearing);

  // 場地邊緣的圓形點位
  const ringSpots = (n, r0, r1) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + rr(-0.05, 0.05), r = ARENA + rr(r0, r1); return { x: Math.cos(a) * r, z: Math.sin(a) * r }; });
  const inSpots = (n, r0, r1) => Array.from({ length: n }, () => { const a = rr(0, 7), r = rr(r0, r1); return { x: Math.cos(a) * r, z: Math.sin(a) * r }; });
  const add = (o) => (root.add(o), o);

  if (T.deco === 'meadow') {
    const trees = ringSpots(64, 2.5, 10), leafCols = ['#4fae6a', '#64bf6a', '#3f9e60', '#f2a3c4'];
    add(inst(new THREE.CylinderGeometry(0.25, 0.35, 1.6, 6), lam('#8a5e38'), trees.map(t => ({ ...t, y: 0.8, s: 1 + R() * 0.5 }))));
    leafCols.forEach((c, k) => add(inst(new THREE.IcosahedronGeometry(1.3, 0), lam(c), trees.filter((_, i) => (k === 3 ? R() < 0.15 : i % 3 === k)).flatMap(t => [0, 1].map(j => ({ x: t.x + rr(-0.3, 0.3), y: 2 + j * 0.9, z: t.z, s: 1.2 - j * 0.3, rx: R() * 3, ry: R() * 3 }))))));
    const dand = inSpots(14, ARENA - 2, ARENA + 4);
    add(inst(new THREE.CylinderGeometry(0.04, 0.05, 1.6, 5), lam('#7fbf7a'), dand.map(d => ({ ...d, y: 0.8, s: 1 }))));
    add(inst(new THREE.SphereGeometry(0.45, 10, 8), glow('#fff6c8', 0.75), dand.map(d => ({ ...d, y: 1.7, s: 1 }))));
    ['#ffffff', '#ffe066', '#ff9ec7', '#b9a6ff'].forEach(c => add(inst(new THREE.SphereGeometry(0.09, 6, 4), lam(c), inSpots(50, 3, ARENA + 6).map(p => ({ ...p, y: 0.1, s: 1 })))));
    add(inst(new THREE.DodecahedronGeometry(0.6, 0), lam('#8f96b0'), ringSpots(14, -1, 3).map(p => ({ ...p, y: 0.2, s: rr(0.6, 1.4), sy: 0.7, rx: R() * 3 }))));
  } else if (T.deco === 'candy') {
    const trees = ringSpots(60, 2.5, 10);
    add(inst(new THREE.CylinderGeometry(0.2, 0.3, 1.2, 6), lam('#6a4a5a'), trees.map(t => ({ ...t, y: 0.6, s: 1 }))));
    add(inst(new THREE.ConeGeometry(1.4, 2.4, 7), lam('#3f7a74'), trees.map(t => ({ ...t, y: 2.0, s: 1 }))));
    add(inst(new THREE.ConeGeometry(0.9, 1.4, 7), lam('#f4f0ff'), trees.map(t => ({ ...t, y: 3.1, s: 1 }))));
    const mush = inSpots(12, ARENA - 1, ARENA + 5);
    add(inst(new THREE.CylinderGeometry(0.25, 0.35, 1.2, 8), lam('#f2e6ff'), mush.map(m => ({ ...m, y: 0.6, s: 1 }))));
    add(inst(new THREE.SphereGeometry(1.0, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#ff7ab8', emissive: '#c03a8a', emissiveIntensity: 0.5 }), mush.map(m => ({ ...m, y: 1.1, s: 1, sy: 0.7 }))));
    const canes = inSpots(10, ARENA, ARENA + 6);
    for (let k = 0; k < 6; k++) add(inst(new THREE.CylinderGeometry(0.22, 0.22, 0.4, 10), lam(k % 2 ? '#ffffff' : '#e8466e'), canes.map(c => ({ ...c, y: 0.2 + k * 0.4, s: 1 }))));
    add(inst(new THREE.TorusGeometry(0.45, 0.22, 8, 12, Math.PI), lam('#e8466e'), canes.map(c => ({ ...c, x: c.x + 0.45, y: 2.4, s: 1 }))));
  } else if (T.deco === 'salt') {
    const cr = ringSpots(40, 1.5, 9);
    add(inst(new THREE.OctahedronGeometry(0.8, 0), new THREE.MeshLambertMaterial({ color: '#ffe6ec', emissive: '#ff9ab8', emissiveIntensity: 0.25, transparent: true, opacity: 0.88, flatShading: true }), cr.flatMap(c => [0, 1, 2].map(k => ({ x: c.x + rr(-0.7, 0.7), y: 0.7, z: c.z + rr(-0.7, 0.7), s: rr(0.6, 1.4), sy: rr(1.4, 2.4), rx: rr(-0.4, 0.4), rz: rr(-0.4, 0.4) })))));
    const arches = ringSpots(6, 3, 7);
    add(inst(new THREE.TorusGeometry(2.2, 0.5, 6, 14, Math.PI), lam('#c48a6a'), arches.map(a => ({ ...a, y: 0, s: 1, ry: Math.atan2(a.x, a.z) + Math.PI / 2 }))));
    const cac = inSpots(12, ARENA, ARENA + 7);
    add(inst(new THREE.CapsuleGeometry(0.35, 1.2, 4, 8), lam('#6aa070'), cac.map(c => ({ ...c, y: 0.9, s: 1 }))));
    add(inst(new THREE.DodecahedronGeometry(0.7, 0), lam('#a67b6a'), ringSpots(18, -1, 4).map(p => ({ ...p, y: 0.25, s: rr(0.6, 1.5), sy: 0.6, rx: R() * 3 }))));
  } else if (T.deco === 'snow') {
    const trees = ringSpots(60, 2.5, 10);
    add(inst(new THREE.CylinderGeometry(0.2, 0.3, 1.0, 6), lam('#5a4a4a'), trees.map(t => ({ ...t, y: 0.5, s: 1 }))));
    add(inst(new THREE.ConeGeometry(1.3, 2.6, 7), lam('#2f5a5a'), trees.map(t => ({ ...t, y: 2.0, s: 1 }))));
    add(inst(new THREE.ConeGeometry(0.75, 1.1, 7), lam('#eef6ff'), trees.map(t => ({ ...t, y: 3.1, s: 1 }))));
    const ice = ringSpots(18, 0, 6);
    add(inst(new THREE.CylinderGeometry(0.4, 0.5, 2.6, 6), new THREE.MeshLambertMaterial({ color: '#bfeaff', emissive: '#3fa0ff', emissiveIntensity: 0.35, transparent: true, opacity: 0.85, flatShading: true }), ice.map(c => ({ ...c, y: 1.0, s: rr(0.7, 1.3), rx: rr(-0.3, 0.3), rz: rr(-0.3, 0.3) }))));
    const lamps = ringSpots(8, -0.5, 1);
    add(inst(new THREE.CylinderGeometry(0.1, 0.12, 2.4, 6), lam('#5a4a3a'), lamps.map(l => ({ ...l, y: 1.2, s: 1 }))));
    add(inst(new THREE.SphereGeometry(0.32, 10, 8), glow('#ffb040', 0.95), lamps.map(l => ({ ...l, y: 2.5, s: 1 }))));
    add(inst(new THREE.SphereGeometry(0.8, 10, 8), glow('#ff9a30', 0.25), lamps.map(l => ({ ...l, y: 2.5, s: 1 }))));
    add(inst(new THREE.SphereGeometry(0.9, 10, 8), lam('#e8f2ff'), inSpots(16, ARENA - 1, ARENA + 6).map(p => ({ ...p, y: 0, s: rr(0.6, 1.4), sy: 0.45 }))));
  } else {
    const cols = ringSpots(14, 0, 4);
    add(inst(new THREE.CylinderGeometry(0.6, 0.7, 1, 8), lam('#6a6690'), cols.map(c => ({ ...c, y: 0, s: 1, sy: rr(2, 6) }))));
    add(inst(new THREE.BoxGeometry(1.8, 0.4, 1.8), lam('#504c78'), cols.map(c => ({ ...c, y: 0.2, s: 1 }))));
    const braz = ringSpots(8, -0.8, 0.5);
    add(inst(new THREE.CylinderGeometry(0.5, 0.3, 0.8, 8), lam('#3a3658'), braz.map(b => ({ ...b, y: 0.4, s: 1 }))));
    add(inst(new THREE.ConeGeometry(0.4, 1.1, 8), glow('#5fd8ff', 0.85), braz.map(b => ({ ...b, y: 1.35, s: 1 }))));
    // 漂浮水晶（會上下浮動）
    const crystals = ringSpots(10, 2, 8).map(c => {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), new THREE.MeshLambertMaterial({ color: '#b9a6ff', emissive: '#7a4fff', emissiveIntensity: 0.6, flatShading: true }));
      m.position.set(c.x, rr(2.5, 4.5), c.z); m.scale.y = 1.6; m.userData.y0 = m.position.y; m.userData.ph = R() * 7; return add(m);
    });
    anim.push((t) => crystals.forEach(m => { m.position.y = m.userData.y0 + Math.sin(t * 1.3 + m.userData.ph) * 0.35; m.rotation.y = t * 0.6 + m.userData.ph; }));
    const ringO = add(new THREE.Mesh(new THREE.TorusGeometry(6, 0.12, 6, 48), glow('#ffd36a', 0.6))); ringO.position.set(0, 16, -30);
    const ringI = add(new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.1, 6, 48), glow('#8fd8ff', 0.6))); ringI.position.copy(ringO.position);
    anim.push((t) => { ringO.rotation.set(t * 0.3, t * 0.2, 0); ringI.rotation.set(-t * 0.25, 0, t * 0.35); });
  }

  // Boss 關：發光石柱圍成競技場＋地面符文
  if (isBoss) {
    const pil = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2; return { x: Math.cos(a) * (ARENA + 0.8), z: Math.sin(a) * (ARENA + 0.8) }; });
    add(inst(new THREE.BoxGeometry(0.9, 3.2, 0.9), lam('#5a5070'), pil.map(p => ({ ...p, y: 1.6, s: 1 }))));
    add(inst(new THREE.OctahedronGeometry(0.45, 0), glow('#ff6aa8', 0.95), pil.map(p => ({ ...p, y: 3.8, s: 1 }))));
    const rune = add(new THREE.Mesh(new THREE.RingGeometry(ARENA - 0.6, ARENA, 64), new THREE.MeshBasicMaterial({ color: '#ff6aa8', transparent: true, opacity: 0.35, depthWrite: false })));
    rune.rotation.x = -Math.PI / 2; rune.position.y = 0.03;
    anim.push((t) => (rune.material.opacity = 0.25 + 0.15 * Math.sin(t * 2)));
  }

  // 環境粒子（花粉／糖霜／沙塵／雪／星塵），跟著鏡頭附近飄
  const P = T.particle, n = P.count, pos = new Float32Array(n * 3), box = 34;
  for (let i = 0; i < n; i++) { pos[i * 3] = rr(-box, box); pos[i * 3 + 1] = rr(0, 12); pos[i * 3 + 2] = rr(-box, box); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = add(new THREE.Points(pg, new THREE.PointsMaterial({ color: P.color, size: P.size * 2.2, map: STAR_TEX, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true })));
  pts.frustumCulled = false;
  anim.push((t, dt, cx, cz) => {
    for (let i = 0; i < n; i++) {
      let x = pos[i * 3] + P.vx * dt + Math.sin(t + i) * 0.2 * dt, y = pos[i * 3 + 1] + P.vy * dt, z = pos[i * 3 + 2];
      if (y > 12) y = 0; if (y < 0) y = 12;
      if (x - cx > box) x -= box * 2; if (x - cx < -box) x += box * 2; if (z - cz > box) z -= box * 2; if (z - cz < -box) z += box * 2;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    }
    pg.attributes.position.needsUpdate = true;
  });

  scene.add(root);
  let t = 0;
  return {
    root, chapter: ch, time: time.name, sun: time.sun, hemi: time.hemi, tint: time.tint,
    update(dt, cx, cz) { t += dt; anim.forEach(f => f(t, dt, cx, cz)); },
    dispose() { scene.remove(root); root.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map && m.map !== STAR_TEX) m.map.dispose(); m.dispose(); }); }); },
  };
}
