// 星光勇者 · 試玩版（第 1 章第 1 關）
// 角色／骷髏模型：KayKit (Kay Lousberg) CC0；史萊姆、菇菇、場景為程式生成原創造型
import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js';
import * as SkeletonUtils from './lib/SkeletonUtils.js';

// ================= 平衡數值（之後 100 關都從這裡調） =================
const CLASSES = {
  knight: {
    name: '劍士', model: 'Knight', hp: 560, atk: 24, def: 14, speed: 6.2,
    show: ['1H_Sword', 'Round_Shield', 'Knight_Helmet', 'Knight_Cape'],
    anim: { idle: 'Idle', run: 'Running_A', block: 'Blocking', blockHit: 'Block_Hit', dodge: 'Dodge_Forward', hit: 'Hit_A', death: 'Death_A', win: 'Cheer',
      combo: ['1H_Melee_Attack_Chop', '1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Slice_Horizontal'] },
    skills: [
      { id: 'spin', name: '旋風斬', cd: 6 },
      { id: 'bash', name: '盾擊<br>衝鋒', cd: 8 },
      { id: 'roar', name: '勇氣<br>戰吼', cd: 20 },
      { id: 'leap', name: '躍擊', cd: 7 },
      { id: 'judge', name: '聖劍<br>審判', cd: 45, ult: true },
    ],
  },
  mage: {
    name: '法師', model: 'Mage', hp: 360, atk: 27, def: 6, speed: 6.0,
    show: ['2H_Staff', 'Mage_Hat', 'Mage_Cape'],
    anim: { idle: 'Idle', run: 'Running_A', block: 'Blocking', blockHit: 'Block_Hit', dodge: 'Dodge_Forward', hit: 'Hit_A', death: 'Death_A', win: 'Cheer',
      combo: ['Spellcast_Shoot'] },
    skills: [
      { id: 'fire', name: '火焰<br>爆裂', cd: 5 },
      { id: 'nova', name: '冰霜<br>新星', cd: 9 },
      { id: 'heal', name: '治癒<br>之光', cd: 18 },
      { id: 'blink', name: '閃現', cd: 6 },
      { id: 'storm', name: '星隕<br>風暴', cd: 45, ult: true },
    ],
  },
};
// ================= 裝備外觀（稀有度決定造型，強化 +N 決定發光） =================
const RARITY = [
  { name: '普通', color: '#ffffff', tint: 0 },
  { name: '精良', color: '#5aa8ff', tint: 0.55 },
  { name: '稀有', color: '#b56cff', tint: 0.6 },
  { name: '傳說', color: '#ffc23d', tint: 0.65 },
];
// 每個稀有度在身上顯示哪些部件；weapon / armor 分別上色
const GEAR_LOOK = {
  knight: [
    { weapon: ['1H_Sword'], off: ['Round_Shield'], armor: [] },
    { weapon: ['1H_Sword'], off: ['Rectangle_Shield'], armor: ['Knight_Helmet'] },
    { weapon: ['1H_Sword'], off: ['Badge_Shield'], armor: ['Knight_Helmet', 'Knight_Cape'], big: 1.2 },
    { weapon: ['2H_Sword'], off: ['Spike_Shield'], armor: ['Knight_Helmet', 'Knight_Cape'], big: 1.1 },
  ],
  mage: [
    { weapon: ['1H_Wand'], off: [], armor: ['Mage_Hat'] },
    { weapon: ['2H_Staff'], off: [], armor: ['Mage_Hat'] },
    { weapon: ['2H_Staff'], off: ['Spellbook'], armor: ['Mage_Hat', 'Mage_Cape'], big: 1.15 },
    { weapon: ['2H_Staff'], off: ['Spellbook_open'], armor: ['Mage_Hat', 'Mage_Cape'], big: 1.25 },
  ],
};
const BODY_PARTS = /_(Body|ArmLeft|ArmRight|LegLeft|LegRight)$/;
// 試玩用：標題畫面選的裝備
const gearPick = { rarity: 0, plus: 0 };
const ENEMY = {
  slime:    { name: '果凍史萊姆', hp: 90,  atk: 22, def: 0, speed: 2.6, radius: 0.8, exp: 6 },
  mushroom: { name: '噴噴菇',     hp: 120, atk: 24, def: 2, speed: 2.2, radius: 0.8, exp: 8 },
  minion:   { name: '小骷髏兵',   hp: 220, atk: 30, def: 4, speed: 3.4, radius: 0.6, exp: 12 },
  boss:     { name: '迷途骷髏將軍', hp: 5200, atk: 40, def: 8, speed: 3.0, radius: 1.25, exp: 0 },
};
const WAVES = [
  { slime: 6 },
  { slime: 6, mushroom: 2 },
  { slime: 4, mushroom: 4 },
  { slime: 4, minion: 3 },
  { mushroom: 3, minion: 4 },
  { boss: 1 },
];
const TIME_LIMIT = 600;          // 10 分鐘
const ARENA = 20;                // 場地半徑
const PERFECT_BLOCK = 0.3;       // 按下格擋後幾秒內被打到＝完美格擋

// ================= 基本場景 =================
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
const scene = new THREE.Scene();
const SKY = new THREE.Color('#a8dcff');
scene.background = SKY;
scene.fog = new THREE.Fog(SKY, 34, 70);
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.5, 120);
const CAM_OFF = new THREE.Vector3(0, 11.5, 15);
scene.add(new THREE.HemisphereLight('#ffffff', '#7fb36a', 2.2));
const sun = new THREE.DirectionalLight('#fff4dd', 2.2);
sun.position.set(-8, 20, 10);
scene.add(sun);
const fxLight = new THREE.PointLight('#ffffff', 0, 22, 1.4); fxLight.position.set(0, 2, 0); scene.add(fxLight);
let fxLightT = 0, fxLightMax = 0, fxLightPow = 0;
function lightFlash(pos, color, power = 40, life = 0.35) {
  if (power < fxLight.intensity) return;
  fxLight.color.set(color); fxLight.position.set(pos.x, 2.2, pos.z); fxLight.intensity = power; fxLightPow = power; fxLightT = 0; fxLightMax = life;
}
function updateFxLight(dt) { if (fxLight.intensity <= 0) return; fxLightT += dt; fxLight.intensity = fxLightT >= fxLightMax ? 0 : fxLightPow * (1 - fxLightT / fxLightMax); }
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const $ = (id) => document.getElementById(id);

function buildWorld() {
  // 草地貼圖（程式畫）
  const cv = document.createElement('canvas'); cv.width = cv.height = 512;
  const g = cv.getContext('2d');
  g.fillStyle = '#8fd46e'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = ['#84cc63', '#9bdc78', '#7fc45e', '#a5e283'][i % 4];
    g.beginPath(); g.arc(Math.random() * 512, Math.random() * 512, rand(4, 18), 0, 7); g.fill();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(10, 10); tex.colorSpace = THREE.SRGBColorSpace;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(70, 48), new THREE.MeshLambertMaterial({ map: tex }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  // 中央空地（淺色圓）
  const clearing = new THREE.Mesh(new THREE.CircleGeometry(ARENA + 1, 48), new THREE.MeshLambertMaterial({ color: '#c8e89a', transparent: true, opacity: 0.45 }));
  clearing.rotation.x = -Math.PI / 2; clearing.position.y = 0.01;
  scene.add(clearing);

  // 樹（圍成場地邊界）
  const trunkGeo = new THREE.CylinderGeometry(0.25, 0.35, 1.6, 6);
  const leafGeo = new THREE.IcosahedronGeometry(1.3, 0);
  const trunkMat = new THREE.MeshLambertMaterial({ color: '#a0703f', flatShading: true });
  const leafMats = ['#5cc46a', '#7ad66a', '#4fb36b', '#f7a8c8'].map(c => new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
  const N = 70;
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, N);
  const leaves = leafMats.map(m => new THREE.InstancedMesh(leafGeo, m, N * 2));
  const counts = [0, 0, 0, 0];
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + rand(-0.04, 0.04), r = ARENA + rand(2.5, 9);
    const x = Math.cos(a) * r, z = Math.sin(a) * r, s = rand(0.9, 1.5);
    M.compose(P.set(x, 0.8 * s, z), Q.identity(), S.set(s, s, s)); trunks.setMatrixAt(i, M);
    const k = Math.random() < 0.12 ? 3 : (i % 3);
    for (let j = 0; j < 2; j++) {
      Q.setFromEuler(new THREE.Euler(rand(0, 3), rand(0, 3), 0));
      M.compose(P.set(x + rand(-0.3, 0.3), (2.0 + j * 0.9) * s, z + rand(-0.3, 0.3)), Q, S.set(s * (1 - j * 0.25), s * (1 - j * 0.25), s * (1 - j * 0.25)));
      leaves[k].setMatrixAt(counts[k]++, M);
    }
  }
  scene.add(trunks);
  leaves.forEach((l, k) => { l.count = counts[k]; scene.add(l); });

  // 小花、石頭
  const flowerGeo = new THREE.SphereGeometry(0.09, 6, 4);
  ['#ffffff', '#ffe066', '#ff9ec7', '#b9a6ff'].forEach(c => {
    const f = new THREE.InstancedMesh(flowerGeo, new THREE.MeshLambertMaterial({ color: c }), 60);
    for (let i = 0; i < 60; i++) {
      const a = rand(0, 7), r = rand(3, ARENA + 6);
      M.compose(P.set(Math.cos(a) * r, 0.1, Math.sin(a) * r), Q.identity(), S.set(1, 1, 1)); f.setMatrixAt(i, M);
    }
    scene.add(f);
  });
  const rockGeo = new THREE.DodecahedronGeometry(0.6, 0);
  const rocks = new THREE.InstancedMesh(rockGeo, new THREE.MeshLambertMaterial({ color: '#b8b3c9', flatShading: true }), 14);
  for (let i = 0; i < 14; i++) {
    const a = rand(0, 7), r = rand(ARENA - 1, ARENA + 3), s = rand(0.6, 1.4);
    M.compose(P.set(Math.cos(a) * r, 0.2, Math.sin(a) * r), Q.setFromEuler(new THREE.Euler(rand(0, 3), rand(0, 3), 0)), S.set(s, s * 0.7, s)); rocks.setMatrixAt(i, M);
  }
  scene.add(rocks);
}

// 腳底假陰影
const shadowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
function blobShadow(size) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.02;
  return m;
}

// ================= 讀取模型 =================
const loader = new GLTFLoader();
const assets = {};
async function loadAll() {
  const list = ['Knight', 'Mage', 'Skeleton_Minion', 'Skeleton_Warrior'];
  let done = 0;
  const step = () => { done++; $('loadbar').style.width = (done / (list.length + 1) * 100) + '%'; };
  await Promise.all(list.map(n => loader.loadAsync(`models/${n}.glb`).then(g => { assets[n] = g; step(); })));
  assets.blade = await loader.loadAsync('models/Skeleton_Blade.gltf'); step();
}

class Actor {
  constructor(gltf, scale = 1) {
    this.root = new THREE.Group();
    this.model = SkeletonUtils.clone(gltf.scene);
    this.model.scale.setScalar(scale);
    this.mats = [];
    this.model.traverse(o => {
      if (o.isMesh) { o.material = o.material.clone(); o.frustumCulled = false; this.mats.push(o.material); }
    });
    this.root.add(this.model);
    this.mixer = new THREE.AnimationMixer(this.model);
    this.clips = {};
    gltf.animations.forEach(c => (this.clips[c.name] = c));
    this.cur = null; this.curName = '';
  }
  show(names) {
    const keep = new Set(names);
    this.model.traverse(o => {
      if (o.isMesh || o.type === 'Object3D' || o.isGroup) {
        const n = o.name;
        if (/Sword|Shield|Staff|Wand|Spellbook|Helmet|Cape|Hat/.test(n)) o.visible = keep.has(n);
      }
    });
  }
  play(name, { loop = true, speed = 1, fade = 0.12 } = {}) {
    const clip = this.clips[name]; if (!clip) return 0.5;
    if (loop && this.curName === name) return clip.duration / speed;
    const a = this.mixer.clipAction(clip);
    a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    a.clampWhenFinished = !loop; a.timeScale = speed; a.enabled = true;
    if (this.cur && this.cur !== a) this.cur.fadeOut(fade);
    a.fadeIn(fade).play();
    this.cur = a; this.curName = name;
    return clip.duration / speed;
  }
  flash(color = '#ffffff', t = 0.12) {
    this.mats.forEach(m => { if (m.emissive) { m.emissive.set(color); m.emissiveIntensity = 0.8; } });
    this.flashT = t;
  }
  update(dt) {
    this.mixer.update(dt);
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) this.mats.forEach(m => m.emissive && m.emissive.set('#000000')); }
  }
}

// ================= 特效：傷害數字、粒子、預警圈 =================
const fxLayer = $('fx');
const floats = [];
const tmpV = new THREE.Vector3();
function toScreen(pos) {
  tmpV.copy(pos).project(camera);
  return [(tmpV.x * 0.5 + 0.5) * innerWidth, (-tmpV.y * 0.5 + 0.5) * innerHeight, tmpV.z < 1];
}
function floatText(text, pos, cls = '') {
  const el = document.createElement('div');
  el.className = 'dmg ' + cls; el.textContent = text;
  fxLayer.appendChild(el);
  floats.push({ el, pos: pos.clone().add(new THREE.Vector3(rand(-0.3, 0.3), 2.2, 0)), t: 0 });
}
function updateFloats(dt) {
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i]; f.t += dt; f.pos.y += dt * 1.6;
    const [x, y] = toScreen(f.pos);
    f.el.style.left = x + 'px'; f.el.style.top = y + 'px';
    f.el.style.opacity = f.t < 0.6 ? 1 : 1 - (f.t - 0.6) / 0.4;
    if (f.t > 1) { f.el.remove(); floats.splice(i, 1); }
  }
}

const sparkGeo = new THREE.OctahedronGeometry(0.12);
const BOLT = { core: new THREE.SphereGeometry(0.3, 10, 8), glow: new THREE.SphereGeometry(0.62, 10, 8), cm: new THREE.MeshBasicMaterial({ color: '#e8fbff' }), gm: new THREE.MeshBasicMaterial({ color: '#5fb8ff', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }) };
const SPORE = { core: new THREE.SphereGeometry(0.3, 10, 8), glow: new THREE.SphereGeometry(0.5, 10, 8), cm: new THREE.MeshBasicMaterial({ color: '#c58cff' }), gm: new THREE.MeshBasicMaterial({ color: '#e3c2ff', transparent: true, opacity: 0.35, depthWrite: false }) };
const makeBall = (k) => { const m = new THREE.Mesh(k.core, k.cm); m.add(new THREE.Mesh(k.glow, k.gm)); return m; };
const sparks = [];
function burst(pos, color, n = 10, spd = 5, size = 1, grav = 12) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.copy(pos); m.scale.setScalar(size * rand(0.7, 1.4));
    const a = rand(0, Math.PI * 2), up = rand(0.3, 1);
    sparks.push({ m, grav, v: new THREE.Vector3(Math.cos(a) * spd * rand(0.4, 1), up * spd, Math.sin(a) * spd * rand(0.4, 1)), t: 0, life: rand(0.35, 0.6) });
    scene.add(m);
  }
}
function updateSparks(dt) {
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i]; s.t += dt;
    s.v.y -= s.grav * dt; s.m.position.addScaledVector(s.v, dt);
    s.m.material.opacity = 1 - s.t / s.life;
    if (s.t > s.life) { scene.remove(s.m); s.m.material.dispose(); sparks.splice(i, 1); }
  }
}
// 擴散光環（技能）
const rings = [];
function ring(pos, color, maxR, life = 0.45) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(pos.x, 0.06, pos.z);
  scene.add(m); rings.push({ m, t: 0, life, maxR });
}
function updateRings(dt) {
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i]; r.t += dt; const k = r.t / r.life;
    r.m.scale.setScalar(0.2 + k * r.maxR); r.m.material.opacity = 1 - k;
    if (k >= 1) { scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); rings.splice(i, 1); }
  }
}
// 紅色預警圈（圓形或扇形），fill 隨時間長大
function telegraph(pos, radius, dur, opts = {}) {
  const g = new THREE.Group();
  const arc = opts.arc || Math.PI * 2;
  const mk = (r, op) => {
    const geo = arc >= Math.PI * 2 ? new THREE.CircleGeometry(r, 40) : new THREE.CircleGeometry(r, 24, -arc / 2, arc);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ff3355', transparent: true, opacity: op, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; return m;
  };
  const base = mk(radius, 0.22), fill = mk(radius, 0.35);
  base.position.y = 0.04; fill.position.y = 0.05;
  g.add(base, fill); g.position.set(pos.x, 0, pos.z);
  if (opts.angle !== undefined) g.rotation.y = opts.angle - Math.PI / 2;
  scene.add(g);
  const t = { g, fill, t: 0, dur, dead: false, x: pos.x, z: pos.z, radius, arc };
  fill.scale.setScalar(0.01);
  teles.push(t);
  return t;
}
const teles = [];
function updateTeles(dt) {
  for (let i = teles.length - 1; i >= 0; i--) {
    const t = teles[i]; t.t += dt;
    t.fill.scale.setScalar(Math.max(0.01, Math.min(1, t.t / t.dur)));
    if (t.dead || t.t > t.dur + 0.05) {
      scene.remove(t.g); t.g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
      teles.splice(i, 1);
    }
  }
}
let shake = 0;

// ================= 原創小怪造型 =================
function makeEyes(parent, y, z, spread, size) {
  const white = new THREE.MeshBasicMaterial({ color: '#2b2140' });
  const hi = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  [-1, 1].forEach(s => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(size, 10, 8), white);
    e.position.set(s * spread, y, z); e.scale.set(1, 1.25, 0.6); parent.add(e);
    const h = new THREE.Mesh(new THREE.SphereGeometry(size * 0.35, 6, 5), hi);
    h.position.set(s * spread + size * 0.3, y + size * 0.4, z + size * 0.45); parent.add(h);
  });
  const blush = new THREE.MeshBasicMaterial({ color: '#ff8fb3', transparent: true, opacity: 0.7 });
  [-1, 1].forEach(s => {
    const b = new THREE.Mesh(new THREE.CircleGeometry(size * 0.9, 10), blush);
    b.position.set(s * spread * 1.9, y - size * 1.3, z + 0.02); parent.add(b);
  });
}
function makeSlime() {
  const g = new THREE.Group();
  const color = ['#7de38f', '#7cc8ff', '#ff9fd0'][Math.floor(rand(0, 3))];
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.75, 20, 14), new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0, transparent: true, opacity: 0.92 }));
  body.scale.set(1, 0.8, 1); body.position.y = 0.6;
  g.add(body);
  makeEyes(body, 0.15, 0.68, 0.24, 0.1);
  return { g, body, mats: [body.material] };
}
function makeMushroom() {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.48, 0.8, 12), new THREE.MeshStandardMaterial({ color: '#fff1da', roughness: 0.8 }));
  stem.position.y = 0.4; g.add(stem);
  const capMat = new THREE.MeshStandardMaterial({ color: '#ff6b7a', roughness: 0.6 });
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.85, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
  cap.scale.set(1, 0.75, 1); cap.position.y = 0.75; g.add(cap);
  const dotMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.3, d = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), dotMat);
    d.position.set(Math.cos(a) * 0.55, 1.1, Math.sin(a) * 0.55); d.scale.y = 0.4; g.add(d);
  }
  makeEyes(stem, 0.05, 0.42, 0.15, 0.08);
  return { g, body: g, mats: [stem.material, capMat] };
}

// ================= 遊戲狀態 =================
let state = 'loading';
let player, cls, enemies = [], projectiles = [], pickups = [];
let waveIdx = -1, waveDelay = 0, timeLeft = TIME_LIMIT, kills = 0, stats = {};
const input = { mx: 0, mz: 0, atk: false, atkPressed: false, dodge: false, block: false, skill: [false, false, false, false, false], skillAge: [0, 0, 0, 0, 0] };

function applyGear(a, key, gear) {
  const look = GEAR_LOOK[key][gear.rarity], R = RARITY[gear.rarity];
  a.show([...look.weapon, ...look.off, ...look.armor]);
  const col = new THREE.Color(R.color), glowParts = [], armorParts = [];
  a.model.traverse(o => {
    if (!o.isMesh) return;
    const isW = look.weapon.includes(o.name) || look.off.includes(o.name), isA = look.armor.includes(o.name) || BODY_PARTS.test(o.name);
    if (isW) { o.material.color.set('#ffffff').lerp(col, R.tint); glowParts.push(o); if (look.big && look.weapon.includes(o.name)) o.scale.multiplyScalar(look.big); }
    else if (isA) { o.material.color.set('#ffffff').lerp(col, BODY_PARTS.test(o.name) ? R.tint * 0.35 : R.tint * 0.8); armorParts.push(o); }
  });
  // 強化發光：+4 微光、+7 光暈、+9 粒子＋刀光、+12 全身光環
  const g = { plus: gear.plus, col, parts: glowParts, armor: armorParts, t: 0, sprites: [], aura: null };
  if (gear.plus >= 7) {
    for (const o of glowParts.filter(o => look.weapon.includes(o.name))) {
      o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox;
      const ws = new THREE.Vector3(); o.updateWorldMatrix(true, false); o.getWorldScale(ws);
      const n = gear.plus >= 9 ? 3 : 1;
      for (let i = 0; i < n; i++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW_TEX, color: col, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
        const t = (i + 0.5) / n; sp.position.set(0, bb.min.y + (bb.max.y - bb.min.y) * (0.35 + t * 0.6), 0);
        sp.userData.base = (gear.plus >= 12 ? 1.7 : gear.plus >= 9 ? 1.3 : 0.9) / (ws.x || 1);
        o.add(sp); g.sprites.push(sp);
      }
    }
  }
  if (gear.plus >= 12) {
    const aura = new THREE.Group();
    const r1 = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 40), addMat(R.color, 0.7)); r1.rotation.x = -Math.PI / 2;
    const r2 = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.62, 6), addMat('#ffffff', 0.6)); r2.rotation.x = -Math.PI / 2;
    const col2 = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.1, 2.6, 28, 1, true), addMat(R.color, 0.12)); col2.position.y = 1.3;
    aura.add(r1, r2, col2); aura.position.y = 0.05; a.root.add(aura); g.aura = aura;
  }
  a.glow = g;
}
// 每幀更新強化光效
const _wp = new THREE.Vector3();
function updateGlow(a, dt) {
  const g = a.glow; if (!g || g.plus < 4) return;
  g.t += dt;
  const pulse = 0.5 + 0.5 * Math.sin(g.t * (g.plus >= 12 ? 6 : 4));
  let c = g.col;
  if (g.plus >= 12) c = _hue.copy(g.col).offsetHSL(Math.sin(g.t * 1.5) * 0.06, 0, 0.05 * pulse);
  if (!(a.flashT > 0)) {
    const lv = g.plus >= 12 ? 0.8 : g.plus >= 9 ? 0.6 : g.plus >= 7 ? 0.38 : 0.18;
    g.parts.forEach(o => { o.material.emissive.copy(c); o.material.emissiveIntensity = lv * (0.65 + 0.35 * pulse); });
    if (g.plus >= 12) g.armor.forEach(o => { o.material.emissive.copy(c); o.material.emissiveIntensity = 0.06 + 0.06 * pulse; });
  }
  g.sprites.forEach((sp, i) => { sp.scale.setScalar(sp.userData.base * (0.8 + 0.35 * Math.sin(g.t * 5 + i))); sp.material.color.copy(c); sp.material.opacity = 0.75 + 0.25 * pulse; });
  if (g.aura) { g.aura.children[0].material.opacity = 0.45 + 0.35 * pulse; g.aura.children[1].rotation.z += dt * 2; g.aura.children[2].material.opacity = 0.03 + 0.05 * pulse; }
  // 武器飄出亮粒子
  const rate = g.plus >= 12 ? 26 : g.plus >= 9 ? 14 : 0;
  if (rate && g.sprites.length && Math.random() < rate * dt) {
    g.sprites[(Math.random() * g.sprites.length) | 0].getWorldPosition(_wp);
    burst(_wp, Math.random() < 0.3 ? '#ffffff' : '#' + c.getHexString(), 1, 0.8, g.plus >= 12 ? 1.3 : 1, -1.5);
  }
  if (g.plus >= 12 && Math.random() < 10 * dt) {
    const ang = rand(0, 7); _wp.set(a.root.position.x + Math.cos(ang) * 0.9, 0.1, a.root.position.z + Math.sin(ang) * 0.9);
    burst(_wp, '#' + c.getHexString(), 1, 0.6, 1.1, -3);
  }
}
const _hue = new THREE.Color();
function gearTrail() { const g = player && player.a.glow; return g && g.plus >= 9 ? '#' + g.col.getHexString() : null; }

function newPlayer(key) {
  const c = CLASSES[key];
  const a = new Actor(assets[c.model], 1.15);
  applyGear(a, key, gearPick);
  a.root.add(blobShadow(1.6));
  scene.add(a.root);
  // 法師護盾泡泡
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(1.15, 20, 14), new THREE.MeshBasicMaterial({ color: '#9fe6ff', transparent: true, opacity: 0.28, depthWrite: false }));
  bubble.position.y = 1; bubble.visible = false; a.root.add(bubble);
  return {
    a, c, key, bubble, hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def,
    pos: a.root.position, facing: 0, state: 'idle', st: 0, dur: 0,
    combo: 0, queued: false, hitDone: false, iframe: 0, blockT: 0, dodgeCd: 0,
    cds: [0, 0, 0, 0, 0], buff: 0, dashDir: null, hitSet: null,
  };
}

function spawnEnemy(type, pos) {
  const d = ENEMY[type];
  const e = { type, d, hp: d.hp, maxHp: d.hp, atk: d.atk, def: d.def, speed: d.speed, radius: d.radius,
    state: 'spawn', st: 0, cd: rand(0.5, 1.5), stun: 0, slow: 0, alive: true, tele: null };
  if (type === 'slime' || type === 'mushroom') {
    const m = type === 'slime' ? makeSlime() : makeMushroom();
    e.root = new THREE.Group(); m.g.scale.setScalar(1.2); e.root.add(m.g); e.body = m.body; e.mats = m.mats; e.height = 2.0;
    e.root.add(blobShadow(1.5));
    e.root.scale.setScalar(0.01);
  } else {
    const isBoss = type === 'boss';
    e.actor = new Actor(assets[isBoss ? 'Skeleton_Warrior' : 'Skeleton_Minion'], isBoss ? 1.75 : 1.15);
    e.root = e.actor.root; e.mats = e.actor.mats; e.height = isBoss ? 4.0 : 2.7;
    e.root.add(blobShadow(isBoss ? 2.6 : 1.5));
    if (isBoss) {
      const hand = e.actor.model.getObjectByName('handslot.r');
      if (hand) hand.add(assets.blade.scene.clone());
      e.actor.mats.forEach(m => m.color && m.color.lerp(new THREE.Color('#c9b8ff'), 0.25));
    }
    e.actor.play(isBoss ? 'Spawn_Ground_Skeletons' : 'Spawn_Ground', { loop: false });
  }
  e.pos = e.root.position; e.pos.copy(pos);
  scene.add(e.root);
  e.bar = document.createElement('div');
  if (type === 'boss') { e.bar.className = 'ebar elite'; e.bar.innerHTML = `<b>★ ${d.name}</b><div><i></i></div>`; }
  else { e.bar.className = 'ebar'; e.bar.innerHTML = '<div><i></i></div>'; }
  fxLayer.appendChild(e.bar);
  enemies.push(e);
  return e;
}

function startWave(i) {
  waveIdx = i;
  (window.__hpLog = window.__hpLog || []).push(Math.round(player.hp));
  const w = WAVES[i];
  const isBoss = !!w.boss;
  $('wave').textContent = isBoss ? '精英戰' : `第 ${i + 1} 波 / ${WAVES.length - 1}`;
  banner(isBoss ? '精英來襲！迷途骷髏將軍' : `第 ${i + 1} 波`);
  for (const [type, n] of Object.entries(w)) {
    for (let k = 0; k < n; k++) {
      let p;
      if (type === 'boss') p = new THREE.Vector3(-player.pos.x * 0.3, 0, -player.pos.z * 0.3 - 6);
      else {
        const a = rand(0, Math.PI * 2), r = rand(9, 15);
        p = new THREE.Vector3(player.pos.x + Math.cos(a) * r, 0, player.pos.z + Math.sin(a) * r);
        const L = Math.hypot(p.x, p.z); if (L > ARENA - 1) p.multiplyScalar((ARENA - 1) / L);
      }
      const e = spawnEnemy(type, p);
      if (type === 'boss') {
        e.phase = 0;
      }
    }
  }
}

let timers = [];
function later(sec, fn) { timers.push({ t: sec, fn }); }
function updateTimers(dt) {
  for (let i = timers.length - 1; i >= 0; i--) { const k = timers[i]; k.t -= dt; if (k.t <= 0) { timers.splice(i, 1); k.fn(); } }
}
let bannerT = 0;
function banner(text, t = 1.8) { const b = $('banner'); b.textContent = text; b.classList.add('show'); bannerT = t; }

// ================= 戰鬥計算 =================
function calcDmg(atk, mult, def) {
  const crit = Math.random() < 0.1;
  let d = atk * mult * rand(0.9, 1.1) * (crit ? 1.6 : 1) - def * 0.5;
  return { d: Math.max(1, Math.round(d)), crit };
}
function damageEnemy(e, mult, opts = {}) {
  if (!e.alive || e.state === 'spawn') return;
  const atk = player.atk * (player.buff > 0 ? 1.3 : 1);
  const { d, crit } = calcDmg(atk, mult, e.def);
  e.hp -= d;
  floatText(d, e.pos, crit ? 'crit' : '');
  burst(new THREE.Vector3(e.pos.x, 1, e.pos.z), opts.color || '#fff6b0', crit ? 12 : 7, 5);
  if (e.actor) e.actor.flash(); else { e.flashT = 0.1; e.mats.forEach(m => m.emissive && m.emissive.set('#ffffff')); }
  if (opts.stun) e.stun = Math.max(e.stun, opts.stun);
  if (opts.slow) e.slow = Math.max(e.slow, opts.slow);
  if (opts.freeze) e.frozen = true;
  // 擊退（Boss 不吃）
  if (e.type !== 'boss' && opts.kb !== 0) {
    const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, L = Math.hypot(dx, dz) || 1;
    const kb = opts.kb ?? 0.6; e.pos.x += dx / L * kb; e.pos.z += dz / L * kb;
  }
  if (crit) shake = Math.max(shake, 0.15);
  if (e.hp <= 0) killEnemy(e);
}
function killEnemy(e) {
  e.alive = false; e.hp = 0; kills++;
  if (e.tele) e.tele.dead = true;
  e.bar && e.bar.remove();
  burst(new THREE.Vector3(e.pos.x, 0.8, e.pos.z), e.type === 'slime' ? '#a8f0b4' : '#ffd6e6', 18, 6, 1.4);
  if (e.actor) {
    e.actor.play(e.type === 'boss' ? 'Death_C_Skeletons' : 'Death_A', { loop: false });
    e.deadT = 0;
  } else { e.deadT = 0; }
}
// 怪打玩家
function hurtPlayer(src, mult) {
  const p = player;
  if (p.state === 'dead' || state !== 'play') return;
  if (p.iframe > 0) { floatText('MISS', p.pos, 'info'); return; }
  if (p.state === 'block') {
    if (p.st < PERFECT_BLOCK) {
      floatText('完美格擋！', p.pos, 'info');
      burst(new THREE.Vector3(p.pos.x, 1.2, p.pos.z), '#ffe066', 16, 6);
      ring(p.pos, '#ffe066', 3, 0.35);
      if (src) src.stun = Math.max(src.stun, src.type === 'boss' ? 1.6 : 2);
      p.a.play(p.c.anim.blockHit, { loop: false, speed: 1.4 });
      later(0.3, () => player && player.state === 'block' && player.a.play(player.c.anim.block));
      stats.perfect = (stats.perfect || 0) + 1;
      return;
    }
    const { d } = calcDmg(src ? src.atk : 30, mult * 0.25, p.def);
    p.hp -= d; floatText(d, p.pos, 'hurt');
    p.a.play(p.c.anim.blockHit, { loop: false, speed: 1.4 });
    later(0.3, () => player && player.state === 'block' && player.a.play(player.c.anim.block));
  } else {
    const { d } = calcDmg(src ? src.atk : 30, mult, p.def);
    p.hp -= d; floatText(d, p.pos, 'hurt');
    if (window.__dmgLog) { const k = (src ? src.type : '?') + (mult > 1.5 ? '-slam' : ''); window.__dmgLog[k] = (window.__dmgLog[k] || 0) + d; }
    p.a.flash('#ff4060', 0.15);
    shake = Math.max(shake, 0.25);
    p.iframe = 0.5;
    if (p.state !== 'skill' && p.state !== 'dodge') { setState('hit'); p.dur = 0.35; p.a.play(p.c.anim.hit, { loop: false, speed: 1.6 }); }
  }
  if (p.hp <= 0) { p.hp = 0; setState('dead'); p.a.play(p.c.anim.death, { loop: false }); later(1.8, () => endGame(false)); }
}

// ================= 玩家 =================
function setState(s) { player.state = s; player.st = 0; }
function nearestEnemy(maxD = 99) {
  let best = null, bd = maxD;
  for (const e of enemies) {
    if (!e.alive) continue;
    const d = Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
function faceTarget(maxD) {
  const t = nearestEnemy(maxD);
  if (t) player.facing = Math.atan2(t.pos.x - player.pos.x, t.pos.z - player.pos.z);
  return t;
}
function forward() { return new THREE.Vector3(Math.sin(player.facing), 0, Math.cos(player.facing)); }

// ================= 技能特效 =================
const fxs = [];
const addMat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
function addFx(obj, life, upd) { scene.add(obj); fxs.push({ obj, t: 0, life, upd }); upd(obj, 0, 0); return obj; }
function updateFx(dt) {
  for (let i = fxs.length - 1; i >= 0; i--) {
    const f = fxs[i]; f.t += dt; const k = Math.min(1, f.t / f.life);
    f.upd(f.obj, k, dt);
    if (k >= 1) { scene.remove(f.obj); f.obj.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } else if (o.isSprite) o.material.dispose(); }); fxs.splice(i, 1); }
  }
}
// 柔光貼圖
const GLOW_TEX = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.7)'); gr.addColorStop(0.6, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
// 大片光暈（永遠面向鏡頭）
function flare(pos, color, size = 4, life = 0.4, grow = 0.8) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW_TEX, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  sp.position.copy(pos);
  return addFx(sp, life, (o, k) => { o.scale.setScalar(size * (0.6 + k * grow)); o.material.opacity = (1 - k) * (k < 0.1 ? k / 0.1 : 1); });
}
// 立起來的衝擊波牆
function shockwave(pos, color, maxR = 5, h = 1.4, life = 0.45) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, h, 48, 1, true), addMat(color, 0.75));
  m.position.set(pos.x, h / 2, pos.z);
  return addFx(m, life, (o, k) => { const r = 0.3 + maxR * (1 - (1 - k) * (1 - k)); o.scale.set(r, 1 - k * 0.75, r); o.position.y = h / 2 * (1 - k * 0.75); o.material.opacity = 0.75 * (1 - k); });
}
// 地面放射光芒
function rays(pos, color, n = 10, len = 5, life = 0.55, y = 0.15) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1, 4), addMat(color, 0.9));
    m.geometry.translate(0, 0.5, 0); m.rotation.z = -Math.PI / 2;
    const h = new THREE.Group(); h.rotation.y = i / n * Math.PI * 2 + rand(-0.15, 0.15); h.add(m); h.userData.l = len * rand(0.6, 1.1); g.add(h);
  }
  g.position.set(pos.x, y, pos.z);
  return addFx(g, life, (o, k) => o.children.forEach(h => { const m = h.children[0]; m.scale.set(1 - k * 0.6, h.userData.l * Math.min(1, k * 4), 1 - k * 0.6); m.material.opacity = 0.9 * (1 - k); }));
}
// 天上落下的細光束
function beams(pos, color, n = 6, r = 3, life = 0.7, h = 10) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, 7), d = rand(0, r), delay = rand(0, 0.35);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, h, 8, 1, true), addMat(color, 0.9));
    m.position.set(pos.x + Math.cos(a) * d, h / 2, pos.z + Math.sin(a) * d);
    addFx(m, life, (o, k) => { const kk = clamp((k - delay) / (1 - delay), 0, 1); o.scale.set(kk > 0 ? 1 + (1 - kk) * 2 : 0.001, 1, kk > 0 ? 1 + (1 - kk) * 2 : 0.001); o.material.opacity = kk > 0 ? 0.9 * (1 - kk) : 0; });
  }
}
// 螺旋上升光帶（治癒、戰吼）
function spiral(follow, color, life = 1.0, r = 1.6, h = 4) {
  const g = new THREE.Group();
  for (let s = 0; s < 2; s++) for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), addMat(color, 1));
    m.userData = { a: i * 0.45 + s * Math.PI, y: i / 14 }; g.add(m);
  }
  return addFx(g, life, (o, k) => {
    o.position.set(follow.x, 0, follow.z);
    o.children.forEach(m => { const t = (m.userData.y + k * 1.2) % 1, a = m.userData.a + k * 9, rr = r * (1 - t * 0.5);
      m.position.set(Math.cos(a) * rr, t * h, Math.sin(a) * rr); m.material.opacity = (1 - t) * (1 - k * k); });
  });
}
// 殘影（閃現、衝鋒）
function afterimage(from, to, color, n = 6, life = 0.4) {
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), pt = from.clone().lerp(to, t);
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 1.1, 4, 10), addMat(color, 0.5));
    m.position.set(pt.x, 1.0, pt.z);
    addFx(m, life, (o, k) => { const kk = clamp(k * 1.4 - t * 0.4, 0, 1); o.material.opacity = 0.5 * (1 - kk); o.scale.setScalar(1 + kk * 0.4); });
  }
}
// 扇形刀光（朝 facing）
function slashArc(pos, facing, { r0 = 1.0, r1 = 3.0, arc = 2.4, color = '#ffffff', life = 0.2, y = 1.0, tilt = 0 } = {}) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1 * 1.12, 32, 1, -arc / 2, arc), addMat(color, 0.85));
  const core = new THREE.Mesh(new THREE.RingGeometry(r1 * 0.86, r1 * 1.02, 32, 1, -arc / 2, arc), addMat('#ffffff', 1));
  const wide = new THREE.Mesh(new THREE.RingGeometry(r0 * 0.8, r1 * 1.35, 32, 1, -arc * 0.6, arc * 1.2), addMat(color, 0.35));
  [m, core, wide].forEach(x => { x.rotation.x = -Math.PI / 2 + tilt; g.add(x); });
  g.position.set(pos.x, y, pos.z); g.rotation.y = facing - Math.PI / 2;
  return addFx(g, life * 1.4, (o, k) => { m.material.opacity = 0.85 * (1 - k); core.material.opacity = 1 - k * 1.3; wide.material.opacity = 0.35 * (1 - k); o.scale.setScalar(1 + k * 0.3); });
}
// 光柱
function pillar(pos, color, { r = 1.2, h = 7, life = 0.8 } = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.3, r * 1.3, h, 28, 1, true), addMat(color, 0.6));
  m.add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.45, h, 16, 1, true), addMat('#ffffff', 0.9)));
  m.position.set(pos.x, h / 2, pos.z);
  return addFx(m, life, (o, k) => { const s = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) * 0.9; o.scale.set(s, 1, s); o.material.opacity = 0.6 * (1 - k); o.children[0].material.opacity = 0.9 * (1 - k); o.rotation.y += 0.08; });
}
// 地面魔法陣
function magicCircle(pos, color, r = 1.6, life = 0.6, follow = null) {
  r *= 1.2; const g = new THREE.Group();
  const a = new THREE.Mesh(new THREE.RingGeometry(r * 0.88, r, 40), addMat(color, 0.9));
  const b = new THREE.Mesh(new THREE.RingGeometry(r * 0.5, r * 0.56, 6), addMat(color, 0.9));
  const c = new THREE.Mesh(new THREE.RingGeometry(r * 0.62, r * 0.7, 3), addMat(color, 0.8));
  const d = new THREE.Mesh(new THREE.RingGeometry(r * 1.12, r * 1.18, 48), addMat(color, 0.7));
  const fill = new THREE.Mesh(new THREE.CircleGeometry(r * 1.1, 40), addMat(color, 0.18));
  [a, b, c, d, fill].forEach(m => { m.rotation.x = -Math.PI / 2; g.add(m); });
  for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(r * 0.06), addMat('#ffffff', 0.9)); s.position.set(Math.cos(i * 0.785) * r * 1.15, 0.05, Math.sin(i * 0.785) * r * 1.15); g.add(s); }
  g.position.set(pos.x, 0.07, pos.z);
  return addFx(g, life, (o, k, dt) => {
    if (follow) o.position.set(follow.x, 0.07, follow.z);
    b.rotation.z += dt * 3; c.rotation.z -= dt * 4; o.rotation.y += dt * 1.2;
    const s = k < 0.15 ? k / 0.15 : 1; o.scale.setScalar(s);
    o.children.forEach(m => (m.material.opacity = (m === fill ? 0.18 : 0.9) * (k > 0.7 ? (1 - k) / 0.3 : 1)));
  });
}
// 擴散的發光球（爆炸閃光）
function flash(pos, color, maxR, life = 0.35) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), addMat(color, 0.9));
  m.position.copy(pos); flare(pos, color, maxR * 2.6, life * 1.3);
  return addFx(m, life, (o, k) => { o.scale.setScalar(0.2 + maxR * 1.15 * Math.sqrt(k)); o.material.opacity = 0.9 * (1 - k); });
}
// 上升的小粒子（治癒、戰吼）
function rise(pos, color, n = 14, r = 1.4, shape = 'dot') {
  for (let i = 0; i < n; i++) {
    const geo = shape === 'plus' ? new THREE.BoxGeometry(0.28, 0.08, 0.08) : new THREE.OctahedronGeometry(0.1);
    const m = new THREE.Mesh(geo, addMat(color, 1));
    if (shape === 'plus') m.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.08), m.material));
    const a = rand(0, 7), d = rand(0.2, r), delay = rand(0, 0.4), sp = rand(2, 4);
    m.position.set(pos.x + Math.cos(a) * d, 0.2, pos.z + Math.sin(a) * d);
    const y0 = m.position.y;
    addFx(m, 1.1, (o, k) => { const kk = Math.max(0, k - delay / 1.1); o.position.y = y0 + kk * sp * 1.1; o.rotation.y += 0.1; o.material.opacity = kk > 0 ? 1 - k : 0; });
  }
}
// 焦痕
function scorch(pos, r, color = '#3a2010', life = 1.8) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(pos.x, 0.03, pos.z);
  return addFx(m, life, (o, k) => (o.material.opacity = 0.45 * (1 - k)));
}
// 隕石火球從天而降
function meteor(target, dur) {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.8, 14, 10), new THREE.MeshBasicMaterial({ color: '#fff1a8' }));
  const glow = new THREE.Mesh(new THREE.SphereGeometry(1.5, 14, 10), addMat('#ff7a2e', 0.6));
  const tail = new THREE.Mesh(new THREE.ConeGeometry(1.2, 5, 12, 1, true), addMat('#ff5a1e', 0.45));
  tail.position.y = 2.7; g.add(core, glow, tail);
  const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW_TEX, color: '#ffb347', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); fl.scale.setScalar(5); g.add(fl);
  const from = new THREE.Vector3(target.x - 4, 13, target.z - 3);
  const dir = new THREE.Vector3().subVectors(target, from).normalize();
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  return addFx(g, dur, (o, k) => {
    o.position.lerpVectors(from, new THREE.Vector3(target.x, 0.5, target.z), k * k);
    burst(o.position, Math.random() < 0.5 ? '#ffb347' : '#ffe066', 2, 2, 1.8, 0);
  });
}
// 冰刺
function iceSpikes(pos, r = 4) {
  const n = 24;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand(-0.1, 0.1), d = rand(r * 0.35, r * 1.05), h = rand(1.4, 2.8);
    const m = new THREE.Mesh(new THREE.ConeGeometry(rand(0.3, 0.45), h, 5), new THREE.MeshLambertMaterial({ color: '#bdeeff', emissive: '#4fb8ff', emissiveIntensity: 0.5, transparent: true, opacity: 0.9, flatShading: true }));
    m.position.set(pos.x + Math.cos(a) * d, 0, pos.z + Math.sin(a) * d);
    m.rotation.set(rand(-0.3, 0.3), 0, rand(-0.3, 0.3));
    const delay = d / r * 0.15;
    addFx(m, 0.9, (o, k) => {
      const kk = clamp((k * 0.9 - delay) / 0.15, 0, 1);
      o.scale.set(1, Math.max(0.01, kk), 1); o.position.y = h / 2 * kk;
      if (k > 0.65) o.material.opacity = 0.9 * (1 - k) / 0.35;
    });
  }
}
// 旋風（跟著玩家轉）
function whirl(follow, dur) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(new THREE.RingGeometry(1.4 + i * 0.55, 2.0 + i * 0.55, 28, 1, i * 1.3, 2.4), addMat(i % 2 ? '#bfe9ff' : '#ffffff', 0.8));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.3 + i * 0.32; g.add(m);
  }
  const tw = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 1.2, 3, 24, 1, true), addMat('#9fd8ff', 0.25)); tw.position.y = 1.5; g.add(tw);
  return addFx(g, dur, (o, k, dt) => {
    o.position.set(follow.x, 0, follow.z); o.rotation.y -= dt * 22;
    o.children.forEach(m => (m.material.opacity = 0.8 * (k < 0.8 ? 1 : (1 - k) / 0.2)));
  });
}

// ---- 位移技能與大招 ----
function holySword(target, dur) {
  const g = new THREE.Group();
  const blade = new THREE.Mesh(new THREE.BoxGeometry(1.0, 7.5, 0.25), addMat('#fff6c8', 0.95));
  const glow = new THREE.Mesh(new THREE.BoxGeometry(2.4, 8.5, 0.7), addMat('#ffd04d', 0.35));
  const guard = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.5, 0.5), addMat('#ffe066', 0.95));
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.8, 8), addMat('#ffd04d', 0.95));
  const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW_TEX, color: '#ffd04d', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); fl.scale.setScalar(9); g.add(fl);
  blade.position.y = 0; glow.position.y = 0; guard.position.y = 3.9; hilt.position.y = 4.9;
  g.add(blade, glow, guard, hilt);
  return addFx(g, dur, (o, k) => { o.position.set(target.x, 3.75 + (1 - k * k) * 18, target.z); o.rotation.y += 0.05; if (Math.random() < 0.8) burst(new THREE.Vector3(target.x + rand(-0.5, 0.5), o.position.y + rand(-3, 3), target.z), '#ffe066', 1, 1, 1.5, 0); });
}
function startUltStorm(center) {
  magicCircle(center, '#c58cff', 5, 3.2); magicCircle(center, '#ffffff', 2.6, 3.2);
  const sky = magicCircle(center, '#c58cff', 4, 3.2); sky.position.y = 9; sky.userData.sky = true;
  for (let n = 0; n < 10; n++) {
    later(0.25 + n * 0.22, () => {
      if (!player) return;
      const a = rand(0, 7), d = Math.sqrt(Math.random()) * 4.5;
      const pt = new THREE.Vector3(center.x + Math.cos(a) * d, 0, center.z + Math.sin(a) * d);
      telegraph(pt, 2.0, 0.5).g.children.forEach(c => c.material.color.set('#c58cff'));
      meteor(pt, 0.5);
      later(0.5, () => {
        if (!player) return;
        flash(pt.clone().setY(0.7), '#d9a8ff', 2.6, 0.35); ring(pt, '#c58cff', 3, 0.4); scorch(pt, 2, '#2a1040', 1.4);
        shockwave(pt, '#c58cff', 3, 1.2, 0.4); rays(pt, '#e3c2ff', 7, 3.2, 0.35); lightFlash(pt, '#c58cff', 35, 0.3);
        burst(pt.clone().setY(0.5), '#e3c2ff', 18, 7, 1.6); shake = Math.max(shake, 0.22);
        for (const e of enemies) if (e.alive && Math.hypot(e.pos.x - pt.x, e.pos.z - pt.z) < 2.0 + e.radius) damageEnemy(e, 1.1, { color: '#e3c2ff', kb: 0.6 });
      });
    });
  }
}

// ================= 攻擊與技能 =================
function doAttack() {
  const p = player;
  p.lunge = 0;
  if (p.key === 'knight') {
    const t = faceTarget(6);
    if (t) { const d = Math.hypot(t.pos.x - p.pos.x, t.pos.z - p.pos.z); p.lunge = clamp(d - 1.8 - t.radius, 0, 2.2); }
    const name = p.c.anim.combo[p.combo % 3];
    p.dur = p.a.play(name, { loop: false, speed: 1.9, fade: 0.06 });
    p.mult = [1, 1.1, 1.4][p.combo % 3];
  } else {
    faceTarget(13);
    p.dur = p.a.play('Spellcast_Shoot', { loop: false, speed: 2.0, fade: 0.06 });
    p.mult = 1;
  }
  p.hitDone = false; p.queued = false;
  setState('attack');
}
function attackHit() {
  const p = player;
  if (p.key === 'knight') {
    const f = forward(); let hit = false;
    const third = p.combo % 3 === 2;
    slashArc(p.pos, p.facing, { r1: third ? 3.9 : 3.3, arc: third ? 3.4 : 2.8, color: gearTrail() || (third ? '#ffd04d' : '#9fd8ff'), tilt: [0.25, -0.25, 0][p.combo % 3] });
    if (third) { const f0 = forward(); flare(new THREE.Vector3(p.pos.x + f0.x * 2, 1, p.pos.z + f0.z * 2), '#ffe066', 4, 0.25); }
    for (const e of enemies) {
      if (!e.alive) continue;
      const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz);
      if (d < (third ? 3.4 : 3.0) + e.radius && (dx * f.x + dz * f.z) / (d || 1) > -0.15) { damageEnemy(e, p.mult); hit = true; }
    }
    if (hit) shake = Math.max(shake, third ? 0.14 : 0.08);
  } else {
    const t = nearestEnemy(14);
    shootBolt(t);
  }
}
function shootBolt(target) {
  const p = player, f = forward();
  const m = makeBall(BOLT);
  m.position.set(p.pos.x + f.x * 0.8, 1.3, p.pos.z + f.z * 0.8);
  scene.add(m);
  projectiles.push({ m, friendly: true, v: f.multiplyScalar(17), target, life: 1.2, mult: p.mult, color: '#9fe8ff' });
}

// 技能瞄準：拖曳方向（螢幕）→ 世界方向；沒拖曳就用搖桿方向或目前面向
const AIMED = { bash: 'line', fire: 'point', leap: 'point', blink: 'point', judge: 'point', storm: 'point' };
const AOE_R = { fire: 2.8, leap: 2.2, blink: 0.9, judge: 4.5, storm: 5 };
const RANGE = { leap: 8, blink: 8, judge: 8, storm: 10 };
const SELF_R = { spin: 3.0, nova: 4.2, roar: 2.5, heal: 2.5 };
let aimSkillId = '';
function aimInfo(aim, id = '') {
  aimSkillId = id;
  const p = player;
  let dir, power = 0.6;
  if (aim && aim.len > 14) { dir = new THREE.Vector3(aim.dx / aim.len, 0, aim.dy / aim.len); power = clamp(aim.len / 90, 0, 1); }
  else if (Math.hypot(input.mx, input.mz) > 0.15) dir = new THREE.Vector3(input.mx, 0, input.mz).normalize();
  else dir = forward();
  const target = p.pos.clone().addScaledVector(dir, 2.5 + power * ((RANGE[aimSkillId] || 9.5) - 2.5));
  const L = Math.hypot(target.x, target.z); if (L > ARENA) target.multiplyScalar(ARENA / L);
  return { dir, power, target };
}
function castSkill(i, aim) {
  const p = player, sk = p.c.skills[i];
  if (p.cds[i] > 0 || p.state === 'dead') return true;
  if (['skill', 'dodge', 'hit'].includes(p.state)) return false;   // 忙碌中：保留輸入稍後施放
  const { dir, target } = aimInfo(aim, sk.id);
  p.cds[i] = sk.cd; p.skill = sk.id; p.hitDone = false;
  setState('skill');
  switch (sk.id) {
    case 'spin':
      p.dur = p.a.play('2H_Melee_Attack_Spin', { loop: false, speed: 1.6 });
      whirl(p.pos, p.dur); p.spinTick = 0; magicCircle(p.pos, '#9fd8ff', 2.6, p.dur, p.pos);
      break;
    case 'bash':
      p.facing = Math.atan2(dir.x, dir.z); p.a.root.rotation.y = p.facing;
      p.dur = 0.45; p.a.play('Block_Attack', { loop: false, speed: 2 }); p.iframe = 0.5; p.hitSet = new Set();
      slashArc(p.pos, p.facing, { r0: 0.6, r1: 2.4, arc: 1.8, color: '#9fd8ff', life: 0.3, y: 0.9 }); p.bashFrom = p.pos.clone(); flare(new THREE.Vector3(p.pos.x, 1, p.pos.z), '#bfe6ff', 3.5, 0.3);
      break;
    case 'roar':
      p.dur = p.a.play('Cheer', { loop: false, speed: 1.8 });
      magicCircle(p.pos, '#ffd04d', 2.4, p.dur, p.pos); spiral(p.pos, '#ffe066', p.dur, 1.4, 3);
      break;
    case 'fire':
      p.facing = Math.atan2(dir.x, dir.z); p.fireAt = target;
      p.dur = p.a.play('Spellcast_Long', { loop: false, speed: 2.4 });
      magicCircle(p.pos, '#ff9a3d', 1.6, p.dur, p.pos); magicCircle(target, '#ff7a2e', 2.6, p.dur * 0.5);
      telegraph(target, 2.8, p.dur * 0.45).g.children.forEach(c => c.material.color.set('#ffb347'));
      meteor(target, p.dur * 0.45);
      break;
    case 'nova':
      p.dur = p.a.play('Spellcast_Raise', { loop: false, speed: 2 });
      magicCircle(p.pos, '#9fe8ff', 2.4, p.dur, p.pos); spiral(p.pos, '#bff4ff', p.dur, 1.2, 2.5);
      break;
    case 'heal':
      p.a.play('Spellcasting', { loop: true, speed: 1.4 }); p.dur = 0.8;
      magicCircle(p.pos, '#8dff9c', 2.0, 0.9, p.pos); spiral(p.pos, '#8dff9c', 1.3, 1.6, 4);
      break;
    case 'leap':
      p.facing = Math.atan2(dir.x, dir.z); p.a.root.rotation.y = p.facing;
      p.from = p.pos.clone(); p.to = target; p.dur = 0.55; p.iframe = 0.6;
      p.a.play('Jump_Full_Short', { loop: false, speed: 1.8 });
      burst(new THREE.Vector3(p.pos.x, 0.2, p.pos.z), '#e8dcc8', 14, 4); ring(p.pos, '#ffffff', 1.8, 0.3);
      break;
    case 'blink':
      p.facing = Math.atan2(dir.x, dir.z); p.a.root.rotation.y = p.facing;
      p.from = p.pos.clone(); p.to = target; p.dur = 0.3; p.iframe = 0.45;
      p.a.play('Spellcast_Shoot', { loop: false, speed: 3 });
      flash(new THREE.Vector3(p.pos.x, 1, p.pos.z), '#b98cff', 1.6, 0.3); magicCircle(p.pos, '#c58cff', 1.4, 0.4);
      break;
    case 'judge':
      p.facing = Math.atan2(dir.x, dir.z); p.a.root.rotation.y = p.facing;
      p.from = p.pos.clone(); p.to = target; p.dur = 1.5; p.iframe = 1.6;
      p.a.play('Jump_Full_Long', { loop: false, speed: 1.1 });
      banner('聖劍審判！', 1.2);
      telegraph(target, 4.5, 1.0).g.children.forEach(c => c.material.color.set('#ffd04d'));
      magicCircle(target, '#ffd04d', 4.6, 1.5); magicCircle(target, '#ffffff', 2.6, 1.5);
      holySword(target, 1.0); beams(target, '#fff1a8', 8, 4, 1.0);
      break;
    case 'storm':
      p.facing = Math.atan2(dir.x, dir.z); p.dur = 1.0; p.iframe = 1.0;
      p.a.play('Spellcasting', { loop: true, speed: 1.4 });
      banner('星隕風暴！', 1.2);
      magicCircle(p.pos, '#c58cff', 2.4, 1.0, p.pos); pillar(p.pos, '#c58cff', { r: 0.9, h: 12, life: 1.0 }); spiral(p.pos, '#e3c2ff', 1.0, 1.5, 4); lightFlash(p.pos, '#c58cff', 30, 1.0);
      startUltStorm(target);
      break;
  }
  return true;
}
function skillTick() {
  const p = player, k = p.st / p.dur;
  if (p.skill === 'leap' || p.skill === 'judge') {
    const air = p.skill === 'judge' ? 0.65 : 1;           // 聖劍：前 65% 在空中
    const kk = clamp(k / air, 0, 1);
    p.pos.x = p.from.x + (p.to.x - p.from.x) * kk; p.pos.z = p.from.z + (p.to.z - p.from.z) * kk;
    p.a.root.position.y = Math.sin(kk * Math.PI) * (p.skill === 'judge' ? 4 : 2);
    if (!p.hitDone && kk >= 1) {
      p.hitDone = true; p.a.root.position.y = 0;
      if (p.skill === 'leap') {
        ring(p.pos, '#ffffff', 3.6, 0.45); shockwave(p.pos, '#ffe8a0', 4, 1.4, 0.5); rays(p.pos, '#ffd04d', 10, 4.5, 0.5); flare(new THREE.Vector3(p.pos.x, 0.8, p.pos.z), '#ffd04d', 7, 0.4); scorch(p.pos, 1.8);
        burst(new THREE.Vector3(p.pos.x, 0.3, p.pos.z), '#e8dcc8', 24, 6, 1.4); lightFlash(p.pos, '#fff1a8', 25, 0.25); shake = 0.3;
        for (const e of enemies) if (e.alive && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 2.2 + e.radius) damageEnemy(e, 1.0, { stun: 0.6, kb: 1.2 });
      } else {
        flash(new THREE.Vector3(p.pos.x, 1, p.pos.z), '#fff1a8', 5, 0.45); pillar(p.pos, '#ffd04d', { r: 2.2, h: 12, life: 1.0 });
        ring(p.pos, '#ffd04d', 6, 0.5); ring(p.pos, '#ffffff', 4.5, 0.4); scorch(p.pos, 4, '#5a4010', 2.5);
        burst(new THREE.Vector3(p.pos.x, 0.5, p.pos.z), '#ffe066', 60, 11, 2); rise(p.pos, '#fff1a8', 30, 4.5); shake = 0.8;
        shockwave(p.pos, '#ffd04d', 7, 2.2, 0.6); shockwave(p.pos, '#ffffff', 5, 1.2, 0.45); rays(p.pos, '#fff1a8', 16, 8, 0.6); beams(p.pos, '#ffe066', 10, 5, 0.9, 14);
        flare(new THREE.Vector3(p.pos.x, 2, p.pos.z), '#ffd04d', 16, 0.7); lightFlash(p.pos, '#ffd04d', 90, 0.8);
        for (const e of enemies) if (e.alive && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 4.5 + e.radius) damageEnemy(e, 3.5, { stun: 2, kb: 2, color: '#ffe066' });
      }
    }
    return;
  }
  if (p.skill === 'blink') {
    if (!p.hitDone && k >= 0.35) {
      p.hitDone = true;
      for (let n = 0; n < 8; n++) burst(p.from.clone().lerp(p.to, n / 7).setY(1), '#c9a8ff', 3, 1.5, 1.4, 0); afterimage(p.from, p.to, '#b98cff', 6, 0.45);
      p.pos.x = p.to.x; p.pos.z = p.to.z;
      flash(new THREE.Vector3(p.pos.x, 1, p.pos.z), '#b98cff', 1.8, 0.3); ring(p.pos, '#c58cff', 2.4, 0.35);
      magicCircle(p.pos, '#c58cff', 1.6, 0.6); shockwave(p.pos, '#c58cff', 2.4, 1.2, 0.35); lightFlash(p.pos, '#b98cff', 20, 0.3);
      for (const e of enemies) if (e.alive && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 2.2 + e.radius) damageEnemy(e, 0.6, { slow: 2, kb: 1.4, color: '#e3c2ff' });
    }
    return;
  }
  if (p.skill === 'storm') return;
  if (p.skill === 'bash') {
    const f = forward(); const sp = 15;
    p.pos.x += f.x * sp * DT; p.pos.z += f.z * sp * DT;
    for (const e of enemies) {
      if (!e.alive || p.hitSet.has(e)) continue;
      if (Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 1.6 + e.radius) {
        p.hitSet.add(e); damageEnemy(e, 1.3, { stun: 1.2, kb: 1.5 });
        flash(new THREE.Vector3(e.pos.x, 1, e.pos.z), '#bfe6ff', 1.5, 0.25); rays(e.pos, '#ffffff', 6, 2.2, 0.25, 0.9); shake = Math.max(shake, 0.22);
      }
    }
    burst(new THREE.Vector3(p.pos.x, 0.3, p.pos.z), '#e8dcc8', 2, 2.5, 1);
    if (p.st + DT >= p.dur) { ring(p.pos, '#bfe6ff', 2.6, 0.3); shockwave(p.pos, '#bfe6ff', 2.6, 1.0, 0.3); afterimage(p.bashFrom, p.pos, '#9fd8ff', 5, 0.35); }
    return;
  }
  if (p.skill === 'spin') {
    // 旋風斬：轉兩圈打兩次
    const ticks = [0.3, 0.6];
    if (p.spinTick < ticks.length && k >= ticks[p.spinTick]) {
      p.spinTick++;
      ring(p.pos, '#ffffff', 4, 0.3); shockwave(p.pos, '#bfe9ff', 3.6, 1.6, 0.3); slashArc(p.pos, p.facing + p.spinTick * 3, { r0: 1.2, r1: 3.4, arc: 6.2, color: '#9fd8ff', life: 0.22 });
      burst(new THREE.Vector3(p.pos.x, 1, p.pos.z), '#ffffff', 18, 7, 1.3); shake = 0.18;
      for (const e of enemies) if (e.alive && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 3.2 + e.radius) damageEnemy(e, 0.95, { kb: 0.9 });
    }
    return;
  }
  if (p.hitDone || k < 0.45) return;
  p.hitDone = true;
  switch (p.skill) {
    case 'roar':
      heal(Math.round(p.maxHp * 0.25)); p.buff = 8; banner('攻擊力提升！', 1);
      pillar(p.pos, '#ffd04d', { r: 1.4, h: 10, life: 1.0 }); ring(p.pos, '#ffd04d', 6); ring(p.pos, '#fff1a8', 4, 0.6);
      shockwave(p.pos, '#ffd04d', 5, 1.8, 0.5); rays(p.pos, '#ffe066', 12, 5, 0.5); flare(new THREE.Vector3(p.pos.x, 1.5, p.pos.z), '#ffd04d', 7, 0.5);
      rise(p.pos, '#ffe066', 26, 2); lightFlash(p.pos, '#ffd04d', 40, 0.5); shake = 0.2;
      break;
    case 'fire':
      flash(p.fireAt.clone().setY(0.8), '#ff9a3d', 3.2, 0.4); flash(p.fireAt.clone().setY(0.8), '#fff1a8', 1.6, 0.2);
      ring(p.fireAt, '#ff8a3d', 3.4); scorch(p.fireAt, 2.4);
      burst(p.fireAt.clone().setY(0.6), '#ff9a3d', 40, 10, 2); burst(p.fireAt.clone().setY(0.6), '#ffe066', 20, 7, 1.5); shake = 0.4;
      shockwave(p.fireAt, '#ff7a2e', 4, 1.6, 0.45); rays(p.fireAt, '#ffb347', 10, 4.2, 0.4); pillar(p.fireAt, '#ff7a2e', { r: 1.1, h: 6, life: 0.6 });
      lightFlash(p.fireAt, '#ff8a3d', 60, 0.45);
      for (const e of enemies) if (e.alive && Math.hypot(e.pos.x - p.fireAt.x, e.pos.z - p.fireAt.z) < 2.8 + e.radius) damageEnemy(e, 2.2, { color: '#ffb066', kb: 1 });
      break;
    case 'nova':
      iceSpikes(p.pos, 4.2); ring(p.pos, '#9fe8ff', 4.6, 0.55); flash(new THREE.Vector3(p.pos.x, 0.6, p.pos.z), '#bff4ff', 2.0, 0.3);
      burst(new THREE.Vector3(p.pos.x, 0.5, p.pos.z), '#ffffff', 36, 8, 1.5); shake = 0.28;
      shockwave(p.pos, '#9fe8ff', 5, 1.6, 0.5); rays(p.pos, '#dff8ff', 12, 5, 0.45); rise(p.pos, '#dff8ff', 20, 4); lightFlash(p.pos, '#7fd4ff', 45, 0.5);
      for (const e of enemies) if (e.alive && Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) < 4.2 + e.radius) damageEnemy(e, 1.2, { stun: 1.5, slow: 3, color: '#bff4ff', kb: 0.8, freeze: true });
      break;
    case 'heal':
      heal(Math.round(p.maxHp * 0.35)); pillar(p.pos, '#8dff9c', { r: 1.0, h: 6, life: 0.8 }); ring(p.pos, '#8dff9c', 3);
      rise(p.pos, '#8dff9c', 22, 1.6, 'plus'); flare(new THREE.Vector3(p.pos.x, 1.2, p.pos.z), '#8dff9c', 6, 0.6); shockwave(p.pos, '#8dff9c', 3, 1.2, 0.5); lightFlash(p.pos, '#8dff9c', 30, 0.6);
      break;
  }
}
function heal(n) { player.hp = Math.min(player.maxHp, player.hp + n); floatText('+' + n, player.pos, 'heal'); }

let DT = 0;
function updatePlayer(dt) {
  const p = player; p.st += dt;
  p.iframe = Math.max(0, p.iframe - dt); p.dodgeCd = Math.max(0, p.dodgeCd - dt);
  p.buff = Math.max(0, p.buff - dt);
  p.cds = p.cds.map(c => Math.max(0, c - dt));
  p.bubble.visible = p.key === 'mage' && p.state === 'block';
  if (p.state === 'dead') return;

  const moving = Math.hypot(input.mx, input.mz) > 0.15;
  // 閃避可以取消大部分動作
  if (input.dodge && p.dodgeCd <= 0 && p.state !== 'skill') {
    input.dodge = false;
    if (moving) p.facing = Math.atan2(input.mx, input.mz);
    setState('dodge'); p.dur = 0.42; p.iframe = 0.38; p.dodgeCd = 0.9;
    p.a.play(p.c.anim.dodge, { loop: false, speed: 2.2, fade: 0.05 });
    burst(new THREE.Vector3(p.pos.x, 0.2, p.pos.z), '#ffffff', 5, 2);
  }
  input.dodge = false;
  for (let i = 0; i < 5; i++) if (input.skill[i]) {
    const aim = typeof input.skill[i] === 'object' ? input.skill[i] : null;
    input.skillAge[i] = (input.skillAge[i] || 0) + dt;
    if (castSkill(i, aim) || input.skillAge[i] > 0.6) { input.skill[i] = false; input.skillAge[i] = 0; }
  }

  switch (p.state) {
    case 'idle': case 'run':
      if (input.block) { setState('block'); p.a.play(p.c.anim.block, { fade: 0.06 }); break; }
      if (input.atkPressed || input.atk) { p.combo = 0; doAttack(); break; }
      if (moving) {
        p.facing = Math.atan2(input.mx, input.mz);
        const sp = p.c.speed * Math.min(1, Math.hypot(input.mx, input.mz));
        p.pos.x += input.mx / Math.hypot(input.mx, input.mz) * sp * dt;
        p.pos.z += input.mz / Math.hypot(input.mx, input.mz) * sp * dt;
        if (p.state !== 'run') { p.state = 'run'; p.a.play(p.c.anim.run); }
      } else if (p.state !== 'idle') { p.state = 'idle'; p.a.play(p.c.anim.idle); }
      break;
    case 'attack':
      if (input.atkPressed) p.queued = true;
      if (p.lunge > 0 && p.st < p.dur * 0.35) { const f = forward(), m = Math.min(p.lunge, 9 * dt); p.pos.x += f.x * m; p.pos.z += f.z * m; p.lunge -= m; }
      if (!p.hitDone && p.st > p.dur * 0.38) { p.hitDone = true; attackHit(); }
      if (p.st >= p.dur * 0.75 && (p.queued || input.atk)) {
        if (p.key === 'knight') p.combo = (p.combo + 1) % 3;
        doAttack();
      } else if (p.st >= p.dur * 0.9) backToIdle();
      break;
    case 'dodge': {
      const f = forward(), k = 1 - p.st / p.dur;
      p.pos.x += f.x * 16 * k * dt; p.pos.z += f.z * 16 * k * dt;
      if (p.st >= p.dur) backToIdle();
      break;
    }
    case 'block':
      if (!input.block) backToIdle();
      break;
    case 'skill':
      skillTick();
      if (p.st >= p.dur) backToIdle();
      break;
    case 'hit':
      if (p.st >= p.dur) backToIdle();
      break;
  }
  input.atkPressed = false;
  const L = Math.hypot(p.pos.x, p.pos.z);
  if (L > ARENA) { p.pos.x *= ARENA / L; p.pos.z *= ARENA / L; }
  // 平滑轉向
  const cur = p.a.root.rotation.y; let diff = p.facing - cur;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  p.a.root.rotation.y = cur + diff * Math.min(1, dt * 18);
}
function backToIdle() { setState('idle'); player.a.play(player.c.anim.idle); }

// ================= 怪物 AI =================
function enemyFace(e, tx, tz) { e.root.rotation.y = Math.atan2(tx - e.pos.x, tz - e.pos.z); }
function moveToward(e, tx, tz, sp, dt) {
  const dx = tx - e.pos.x, dz = tz - e.pos.z, L = Math.hypot(dx, dz);
  if (L < 0.01) return L;
  e.pos.x += dx / L * sp * dt; e.pos.z += dz / L * sp * dt;
  return L;
}
function updateEnemy(e, dt) {
  e.st += dt;
  if (e.actor) e.actor.update(dt * (e.stun > 0 ? 0.2 : 1));
  if (e.flashT > 0) { e.flashT -= dt; if (e.flashT <= 0) e.mats.forEach(m => m.emissive && m.emissive.set('#000000')); }
  if (!e.alive) {
    e.deadT += dt;
    if (!e.actor) { const s = Math.max(0.01, 1 - e.deadT * 4); e.root.scale.setScalar(s); }
    if (e.deadT > (e.actor ? 2.2 : 0.3)) { disposeEnemy(e); e.gone = true; }
    return;
  }
  const p = player.pos;
  const dist = Math.hypot(p.x - e.pos.x, p.z - e.pos.z);
  const sp = e.speed * (e.slow > 0 ? 0.5 : 1) * (e.enraged ? 1.3 : 1);
  e.slow = Math.max(0, e.slow - dt);
  e.cd -= dt;

  if (e.state === 'spawn') {
    if (!e.actor) e.root.scale.setScalar(Math.min(1, e.st * 3));
    if (e.st > (e.type === 'boss' ? 1.8 : e.actor ? 1.0 : 0.4)) { e.state = 'chase'; e.st = 0; }
    return;
  }
  if (e.stun > 0) {
    e.stun -= dt;
    if (e.frozen) { e.mats.forEach(m => m.emissive && (m.emissive.set('#3fa9ff'), m.emissiveIntensity = 0.7)); if (e.stun <= 0) { e.frozen = false; e.mats.forEach(m => m.emissive && m.emissive.set('#000000')); } }
    if (e.tele) { e.tele.dead = true; e.tele = null; }
    if (e.state !== 'stunned') { e.state = 'stunned'; e.hitDone = false; e.root.position.y = 0; e.actor && e.actor.play('Hit_B', { loop: false }); }
    if (e.stun <= 0) { e.state = 'chase'; e.st = 0; }
    if (!e.actor) e.body.rotation.z = Math.sin(e.st * 20) * 0.15;
    return;
  }

  switch (e.type) {
    case 'slime': {
      const bounce = Math.abs(Math.sin(e.st * 6));
      if (e.state === 'chase') {
        e.body.scale.set(1 + bounce * 0.08, 0.8 - bounce * 0.12, 1 + bounce * 0.08);
        e.body.position.y = 0.6 + bounce * 0.25;
        moveToward(e, p.x, p.z, sp, dt); enemyFace(e, p.x, p.z);
        if (dist < 3.4 && e.cd <= 0) { e.state = 'windup'; e.st = 0; e.target = p.clone(); e.from = e.pos.clone(); e.tele = telegraph(e.target, 1.3, 0.65); }
      } else if (e.state === 'windup') {
        const k = e.st / 0.65; e.body.scale.set(1 + k * 0.3, 0.8 - k * 0.35, 1 + k * 0.3); e.body.position.y = 0.6 - k * 0.15;
        if (e.st > 0.65) { e.state = 'leap'; e.st = 0; }
      } else if (e.state === 'leap') {
        const k = Math.min(1, e.st / 0.4);
        e.pos.lerpVectors(e.from, e.target, k); e.body.position.y = 0.6 + Math.sin(k * Math.PI) * 1.6;
        e.body.scale.set(0.9, 1, 0.9);
        if (k >= 1) {
          if (e.tele) { e.tele.dead = true; e.tele = null; }
          burst(new THREE.Vector3(e.pos.x, 0.3, e.pos.z), '#d8ffe0', 8, 3);
          if (Math.hypot(p.x - e.target.x, p.z - e.target.z) < 1.45) hurtPlayer(e, 1);
          e.state = 'recover'; e.st = 0; e.cd = rand(1.8, 2.6);
        }
      } else if (e.state === 'recover') {
        e.body.scale.set(1.15, 0.65, 1.15); e.body.position.y = 0.5;
        if (e.st > 0.7) { e.state = 'chase'; e.st = 0; }
      }
      break;
    }
    case 'mushroom': {
      enemyFace(e, p.x, p.z);
      e.body.position.y = Math.abs(Math.sin(e.st * 5)) * 0.15;
      if (e.state === 'chase') {
        if (dist > 7.5) moveToward(e, p.x, p.z, sp, dt);
        else if (dist < 4.5) moveToward(e, e.pos.x * 2 - p.x, e.pos.z * 2 - p.z, sp * 0.8, dt);
        if (dist < 10 && e.cd <= 0) { e.state = 'windup'; e.st = 0; }
      } else if (e.state === 'windup') {
        const k = e.st / 0.6; e.body.scale.set(1 + k * 0.25, 1 - k * 0.2, 1 + k * 0.25);
        if (e.st > 0.6) {
          e.body.scale.set(1, 1, 1);
          spore(e); e.state = 'chase'; e.st = 0; e.cd = rand(2.8, 3.6);
        }
      }
      break;
    }
    case 'minion': case 'boss': {
      const isBoss = e.type === 'boss', A = e.actor;
      if (isBoss) {
        // 血量 60%、30% 召喚小骷髏；30% 以下狂暴
        if (e.phase === 0 && e.hp < e.maxHp * 0.6) { e.phase = 1; summon(e); }
        if (e.phase === 1 && e.hp < e.maxHp * 0.3) { e.phase = 2; e.enraged = true; summon(e); banner('將軍狂暴了！', 1.4); }
      }
      if (e.state === 'chase') {
        enemyFace(e, p.x, p.z);
        const reach = isBoss ? 2.8 : 1.7;
        if (dist > reach) { moveToward(e, p.x, p.z, sp, dt); A.play(isBoss ? 'Walking_D_Skeletons' : 'Running_C'); }
        else A.play('Idle_Combat');
        if (e.cd <= 0) {
          if (isBoss && dist > 4 && dist < 11 && Math.random() < 0.6) {
            e.state = 'slam'; e.st = 0; e.target = p.clone(); e.from = e.pos.clone();
            e.tele = telegraph(e.target, 3.2, 1.15); A.play('1H_Melee_Attack_Jump_Chop', { loop: false, speed: 0.9 });
          } else if (dist <= reach + 0.4) {
            e.state = 'swing'; e.st = 0; const ang = Math.atan2(p.x - e.pos.x, p.z - e.pos.z);
            e.swingAng = ang;
            e.tele = telegraph(e.pos, isBoss ? 3.6 : 2.3, isBoss ? 0.9 : 0.6, { arc: Math.PI * 0.75, angle: ang });
            A.play(isBoss ? '1H_Melee_Attack_Chop' : 'Unarmed_Melee_Attack_Punch_A', { loop: false, speed: isBoss ? 0.75 : 0.9 });
          }
        }
      } else if (e.state === 'swing') {
        const wind = isBoss ? 0.9 : 0.6;
        if (e.st > wind && !e.hitDone) {
          e.hitDone = true; if (e.tele) { e.tele.dead = true; e.tele = null; }
          const dx = p.x - e.pos.x, dz = p.z - e.pos.z, d = Math.hypot(dx, dz);
          const f = { x: Math.sin(e.swingAng), z: Math.cos(e.swingAng) };
          if (d < (isBoss ? 3.6 : 2.3) && (dx * f.x + dz * f.z) / (d || 1) > Math.cos(Math.PI * 0.375)) hurtPlayer(e, 1);
        }
        if (e.st > wind + 0.6) { e.state = 'chase'; e.st = 0; e.hitDone = false; e.cd = isBoss ? rand(1.8, 2.8) * (e.enraged ? 0.75 : 1) : rand(1.4, 2.2); }
      } else if (e.state === 'slam') {
        const k = clamp((e.st - 0.35) / 0.8, 0, 1);
        e.pos.lerpVectors(e.from, e.target, k); enemyFace(e, e.target.x, e.target.z);
        e.root.position.y = Math.sin(k * Math.PI) * 2;
        if (e.st > 1.15 && !e.hitDone) {
          e.hitDone = true; e.root.position.y = 0; if (e.tele) { e.tele.dead = true; e.tele = null; }
          ring(e.target, '#ffd0a0', 4); burst(new THREE.Vector3(e.target.x, 0.3, e.target.z), '#e8d8c0', 22, 7, 1.4); shake = 0.4;
          if (Math.hypot(p.x - e.target.x, p.z - e.target.z) < 3.2) hurtPlayer(e, 1.8);
        }
        if (e.st > 1.9) { e.state = 'chase'; e.st = 0; e.hitDone = false; e.cd = rand(1.5, 2.4) * (e.enraged ? 0.7 : 1); }
      } else if (e.state === 'summon') {
        if (e.st >= 1.4) { e.state = 'chase'; e.st = 0; }
      }
      break;
    }
  }
  const L = Math.hypot(e.pos.x, e.pos.z);
  if (L > ARENA) { e.pos.x *= ARENA / L; e.pos.z *= ARENA / L; }
}
function disposeEnemy(e) {
  scene.remove(e.root);
  e.root.traverse(o => {
    if (!o.isMesh) return;
    if (!e.actor) o.geometry.dispose();              // 史萊姆／菇菇幾何是各自的
    if (o.material && o.material !== BOLT.cm) o.material.dispose();
  });
  if (e.actor) e.actor.mixer.stopAllAction();
}
function summon(boss) {
  if (boss.tele) { boss.tele.dead = true; boss.tele = null; }
  boss.root.position.y = 0; boss.hitDone = false;
  boss.actor.play('Spellcast_Summon', { loop: false });
  boss.state = 'summon'; boss.st = 0;
  for (let i = 0; i < 2; i++) {
    const a = rand(0, 7);
    spawnEnemy('minion', new THREE.Vector3(boss.pos.x + Math.cos(a) * 3, 0, boss.pos.z + Math.sin(a) * 3));
  }
}
function spore(e) {
  const p = player.pos;
  const dir = new THREE.Vector3(p.x - e.pos.x, 0, p.z - e.pos.z).normalize();
  const m = makeBall(SPORE);
  m.position.set(e.pos.x + dir.x * 0.8, 0.9, e.pos.z + dir.z * 0.8);
  scene.add(m);
  projectiles.push({ m, friendly: false, v: dir.multiplyScalar(7.5), life: 2.6, src: e });
}
function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const b = projectiles[i]; b.life -= dt;
    if (b.friendly && b.target && b.target.alive) {
      const want = new THREE.Vector3(b.target.pos.x - b.m.position.x, 0, b.target.pos.z - b.m.position.z).normalize().multiplyScalar(17);
      b.v.lerp(want, Math.min(1, dt * 8));
    }
    b.m.position.addScaledVector(b.v, dt);
    if (b.friendly) burst(b.m.position, Math.random() < 0.5 ? '#bff4ff' : '#ffffff', 1, 0.6, 1.3, 0);
    let gone = b.life <= 0;
    if (b.friendly) {
      for (const e of enemies) {
        if (!e.alive || e.state === 'spawn') continue;
        if (Math.hypot(e.pos.x - b.m.position.x, e.pos.z - b.m.position.z) < e.radius + 0.45) { damageEnemy(e, b.mult, { color: b.color, kb: 0.4 }); flash(b.m.position.clone(), '#9fe8ff', 0.9, 0.2); burst(b.m.position, '#bff4ff', 8, 4, 1.2); gone = true; break; }
      }
    } else if (Math.hypot(player.pos.x - b.m.position.x, player.pos.z - b.m.position.z) < 0.75) {
      hurtPlayer(b.src, 0.75); burst(b.m.position, '#d8b0ff', 8, 3); gone = true;
    }
    if (gone) { scene.remove(b.m); projectiles.splice(i, 1); }
  }
}
// 補血花（每波之間出現）
function spawnFlower() {
  const g = new THREE.Group();
  const petal = new THREE.MeshBasicMaterial({ color: '#ff9ec7' });
  for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), petal); s.position.set(Math.cos(i * 1.256) * 0.28, 0, Math.sin(i * 1.256) * 0.28); g.add(s); }
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffe066' })));
  const a = rand(0, 7), r = rand(3, 8);
  g.position.set(player.pos.x * 0.5 + Math.cos(a) * r, 0.5, player.pos.z * 0.5 + Math.sin(a) * r);
  scene.add(g); pickups.push({ g, t: 0 });
}
function updatePickups(dt) {
  for (let i = pickups.length - 1; i >= 0; i--) {
    const k = pickups[i]; k.t += dt; k.g.rotation.y += dt * 2; k.g.position.y = 0.5 + Math.sin(k.t * 3) * 0.15;
    if (Math.hypot(player.pos.x - k.g.position.x, player.pos.z - k.g.position.z) < 1.2) {
      heal(Math.round(player.maxHp * 0.25)); burst(k.g.position, '#ffc2dc', 14, 4);
      scene.remove(k.g); pickups.splice(i, 1);
    }
  }
}

// ================= 主迴圈 =================
const clock = new THREE.Clock();
const SPEED = Math.max(1, Math.min(8, +new URLSearchParams(location.search).get('speed') || 1)); // 測試用加速
function updateHUD() {
  const p = player;
  $('php').style.width = (p.hp / p.maxHp * 100) + '%';
  $('phptxt').textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
  const m = Math.floor(timeLeft / 60), s = Math.floor(timeLeft % 60);
  $('timer').textContent = `${m}:${String(s).padStart(2, '0')}`;
  $('timer').classList.toggle('warn', timeLeft < 60);
  const boss = enemies.find(e => e.type === 'boss' && e.alive);
  if (boss) window.__bossHp = Math.round(boss.hp / boss.maxHp * 100);
  const setCd = (id, v, max) => { const b = $(id).querySelector('.cd'); b.style.setProperty('--p', max ? v / max : 0); };
  setCd('b-guard', p.dodgeCd, 0.9);
  p.c.skills.forEach((sk, i) => setCd('b-s' + (i + 1), p.cds[i], sk.cd));
  for (const e of enemies) {
    if (!e.bar) continue;
    const [x, y, vis] = toScreen(tmpV.set(e.pos.x, e.height, e.pos.z).clone());
    e.bar.style.left = x + 'px'; e.bar.style.top = y + 'px'; e.bar.style.display = vis ? '' : 'none';
    e.bar.querySelector('i').style.width = (e.hp / e.maxHp * 100) + '%';
  }
}
function separate() {
  const all = enemies.filter(e => e.alive && e.state !== 'leap' && e.state !== 'slam');
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j], dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz), min = a.radius + b.radius;
    if (d < min && d > 0.001) { const push = (min - d) / 2; a.pos.x -= dx / d * push; a.pos.z -= dz / d * push; b.pos.x += dx / d * push; b.pos.z += dz / d * push; }
  }
  // 玩家與怪物不重疊
  for (const e of all) {
    const dx = player.pos.x - e.pos.x, dz = player.pos.z - e.pos.z, d = Math.hypot(dx, dz), min = e.radius + 0.45;
    if (d < min && d > 0.001 && player.state !== 'dodge') { player.pos.x += dx / d * (min - d); player.pos.z += dz / d * (min - d); }
  }
}
function loop() {
  requestAnimationFrame(loop);
  let dt = Math.min(clock.getDelta(), 1 / 20);
  if (state !== 'play' && state !== 'ending') dt = 0;
  DT = dt;
  if (player) for (let sub = 0; sub < SPEED; sub++) {
    if (state === 'play') {
      timeLeft -= dt;
      if (timeLeft <= 0) { timeLeft = 0; endGame(false, true); }
      if (window.__bot) window.__bot(window.__game, dt);
      updatePlayer(dt);
      enemies.forEach(e => updateEnemy(e, dt));
      enemies = enemies.filter(e => !e.gone);
      separate();
      updateProjectiles(dt);
      updatePickups(dt);
      // 波次
      if (waveIdx >= 0 && enemies.every(e => !e.alive)) {
        if (WAVES[waveIdx].boss) { endGame(true); }
        else {
          waveDelay += dt;
          if (waveDelay > 0 && waveDelay - dt <= 0) { /* noop */ }
          if (waveDelay > 2.2) { waveDelay = 0; spawnFlower(); startWave(waveIdx + 1); }
        }
      }
    } else if (state === 'ending') {
      enemies.forEach(e => updateEnemy(e, dt));
    }
    updateTimers(dt);
    player.a.update(dt); updateGlow(player.a, dt);
    updateSparks(dt); updateRings(dt); updateTeles(dt); updateFx(dt); updateFxLight(dt);
  }
  if (player) {
    // 鏡頭跟隨＋震動
    const target = new THREE.Vector3(player.pos.x, 0, player.pos.z);
    const want = target.clone().add(CAM_OFF);
    camera.position.lerp(want, 1 - Math.pow(0.001, dt || 0.016));
    if (shake > 0) { camera.position.x += rand(-1, 1) * shake * 0.4; camera.position.y += rand(-1, 1) * shake * 0.3; shake = Math.max(0, shake - dt * 1.5); }
    camera.lookAt(target.x, 1, target.z);
    updateAim();
    updateHUD();
  }
  updateFloats(dt);
  if (!player) { updateSparks(dt); updateRings(dt); updateTeles(dt); }
  if (bannerT > 0) { bannerT -= dt || 0.016; if (bannerT <= 0) $('banner').classList.remove('show'); }
  renderer.render(scene, camera);
}

// ================= 流程 =================
function startGame(key) {
  cleanup();
  cls = key; player = newPlayer(key);
  player.a.play(player.c.anim.idle);
  camera.position.copy(player.pos).add(CAM_OFF);
  $('pname').textContent = `Lv.1 ${player.c.name}`;
  player.c.skills.forEach((sk, i) => { $('b-s' + (i + 1)).querySelector('span').innerHTML = sk.name; });
  $('b-guard').querySelector('span').innerHTML = key === 'mage' ? '閃避<br>護盾' : '閃避<br>格擋';
  $('title').classList.add('hidden'); $('result').classList.add('hidden');
  $('hud').classList.remove('hidden');
  window.__hpLog = []; window.__dmgLog = {}; timeLeft = TIME_LIMIT; kills = 0; stats = { start: performance.now() };
  state = 'play';
  waveIdx = -1; waveDelay = 0;
  banner('第 1 章 · 微光草原', 1.6);
  later(1.6, () => startWave(0));
  waveIdx = -1;
}
function cleanup() {
  timers = []; resetInput();
  enemies.forEach(e => { disposeEnemy(e); e.bar && e.bar.remove(); });
  projectiles.forEach(b => scene.remove(b.m)); pickups.forEach(k => scene.remove(k.g));
  floats.forEach(f => f.el.remove()); floats.length = 0;
  sparks.forEach(k => { scene.remove(k.m); k.m.material.dispose(); }); sparks.length = 0;
  rings.forEach(r => { scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); }); rings.length = 0;
  updateTeles(0);
  fxs.forEach(f => scene.remove(f.obj)); fxs.length = 0; fxLight.intensity = 0;
  teles.forEach(t => (t.dead = true));
  enemies = []; projectiles = []; pickups = [];
  if (player) scene.remove(player.a.root);
  $('bossbar').classList.add('hidden');
}
const DROPS = {
  knight: [['見習鐵劍', 'r-blue', '武器 攻擊 +6'], ['草原皮盔', 'r-white', '頭部 防禦 +3'], ['將軍的骨紋盾', 'r-purple', '飾品 防禦 +5・格擋減傷 +10%']],
  mage: [['嫩芽法杖', 'r-blue', '武器 魔攻 +7'], ['星點尖帽', 'r-white', '頭部 魔防 +3'], ['將軍的骨紋護符', 'r-purple', '飾品 智力 +4・冷卻 -5%']],
};
function endGame(win, timeout = false) {
  if (state !== 'play') return;
  state = 'ending'; resetInput();
  const secs = Math.round(TIME_LIMIT - timeLeft);
  const mm = `${Math.floor(secs / 60)} 分 ${secs % 60} 秒`;
  if (win) {
    player.a.play(player.c.anim.win, { loop: true }); banner('過關！', 2);
  }
  later(win ? 2.2 : 0.6, () => {
    state = 'result';
    $('hud').classList.add('hidden');
    const drop = DROPS[cls][Math.random() < 0.3 ? 2 : Math.floor(rand(0, 2))];
    $('rtitle').textContent = win ? '🎉 過關！' : (timeout ? '⏰ 時間到' : '💫 倒下了');
    $('rbody').innerHTML = win
      ? `用時 ${mm}・擊倒 ${kills} 隻・完美格擋 ${stats.perfect || 0} 次<br>經驗 +120　遊戲幣 +80　技能點 +1<br>掉落：<span class="item ${drop[1]}">${drop[0]}</span><br><small>${drop[2]}</small>`
      : `擊倒 ${kills} 隻・撐了 ${mm}<br>基本獎勵：經驗 +70　遊戲幣 +40　強化石 ×2<br><small>明天再挑戰同一關，系統會補足「勉強能過」的強度</small>`;
    $('result').classList.remove('hidden');
  });
}

// ================= 操作（觸控＋鍵盤） =================
const joy = $('joy'), knob = $('knob');
let joyId = null, joyO = { x: 0, y: 0 };
const keys = {};
addEventListener('pointerdown', (ev) => {
  if (state !== 'play' || ev.target.closest('button')) return;
  if (ev.clientX > innerWidth * 0.55 || joyId !== null) return;
  joyId = ev.pointerId; joyO = { x: ev.clientX, y: ev.clientY };
  joy.style.left = ev.clientX + 'px'; joy.style.top = ev.clientY + 'px'; joy.style.display = 'block';
});
addEventListener('pointermove', (ev) => {
  if (ev.pointerId !== joyId) return;
  let dx = ev.clientX - joyO.x, dy = ev.clientY - joyO.y; const L = Math.hypot(dx, dy), R = Math.max(36, joy.offsetWidth * 0.42);
  if (L > R) { dx *= R / L; dy *= R / L; }
  knob.style.transform = `translate(${dx}px,${dy}px)`;
  input.mx = dx / R; input.mz = dy / R;
});
const joyEnd = (ev) => { if (ev.pointerId !== joyId) return; joyId = null; joy.style.display = 'none'; knob.style.transform = ''; input.mx = input.mz = 0; };
addEventListener('pointerup', joyEnd); addEventListener('pointercancel', joyEnd);

const btnResets = [];
function resetInput() {
  joyId = null; joy.style.display = 'none'; knob.style.transform = '';
  Object.assign(input, { mx: 0, mz: 0, atk: false, atkPressed: false, dodge: false, block: false, skill: [false, false, false, false, false], skillAge: [0, 0, 0, 0, 0] });
  for (const k in keys) keys[k] = false;
  btnResets.forEach(f => f());
}
function holdBtn(id, on, off) {
  const b = $(id);
  let pid = null;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); pid = e.pointerId; try { b.setPointerCapture(pid); } catch (_) {} b.classList.add('on'); on(); });
  const up = (e) => { if (e && pid !== null && e.pointerId !== pid) return; pid = null; b.classList.remove('on'); off && off(); };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
  btnResets.push(() => { pid = null; b.classList.remove('on'); });
}
holdBtn('b-atk', () => { input.atk = true; input.atkPressed = true; }, () => (input.atk = false));
holdBtn('b-guard', () => { if (Math.hypot(input.mx, input.mz) > 0.3) input.dodge = true; else input.block = true; }, () => (input.block = false));
// 技能鍵：按住拖曳瞄準，放開施放；直接點一下＝朝搖桿方向／目前面向
let aiming = null;
[0, 1, 2, 3, 4].forEach(i => {
  const b = $('b-s' + (i + 1));
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault(); if (state !== 'play') return;
    try { b.setPointerCapture(e.pointerId); } catch (_) {}
    aiming = { i, pid: e.pointerId, sx: e.clientX, sy: e.clientY, dx: 0, dy: 0, len: 0 };
    b.classList.add('on');
  });
  b.addEventListener('pointermove', (e) => {
    if (!aiming || aiming.pid !== e.pointerId) return;
    aiming.dx = e.clientX - aiming.sx; aiming.dy = e.clientY - aiming.sy; aiming.len = Math.hypot(aiming.dx, aiming.dy);
  });
  const up = (e) => {
    if (!aiming || aiming.pid !== e.pointerId) return;
    if (e.type === 'pointerup') input.skill[aiming.i] = { dx: aiming.dx, dy: aiming.dy, len: aiming.len };
    aiming = null; b.classList.remove('on');
  };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
  btnResets.push(() => { aiming = null; b.classList.remove('on'); });
});
const aimMat = new THREE.MeshBasicMaterial({ color: '#7fd4ff', transparent: true, opacity: 0.35, depthWrite: false });
const aimLine = new THREE.Mesh((() => { const g = new THREE.PlaneGeometry(1.4, 1); g.rotateX(-Math.PI / 2); g.translate(0, 0.06, 0.5); return g; })(), aimMat);
const aimRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40), new THREE.MeshBasicMaterial({ color: '#7fd4ff', transparent: true, opacity: 0.6, depthWrite: false }));
aimRing.rotation.x = -Math.PI / 2;
const aimDot = new THREE.Mesh(new THREE.CircleGeometry(1, 40), aimMat);
aimDot.rotation.x = -Math.PI / 2;
aimLine.visible = aimRing.visible = aimDot.visible = false;
scene.add(aimLine, aimRing, aimDot);
function updateAim() {
  aimLine.visible = aimRing.visible = aimDot.visible = false;
  if (!aiming || !player || state !== 'play' || player.cds[aiming.i] > 0) return;
  const id = player.c.skills[aiming.i].id, kind = AIMED[id];
  const { dir, target } = aimInfo(aiming, id);
  if (kind === 'line') {
    aimLine.visible = true; aimLine.position.set(player.pos.x, 0, player.pos.z);
    aimLine.rotation.y = Math.atan2(dir.x, dir.z); aimLine.scale.set(1, 1, 6.75);
  } else if (kind === 'point') {
    aimLine.visible = aimRing.visible = aimDot.visible = true;
    const d = Math.hypot(target.x - player.pos.x, target.z - player.pos.z);
    aimLine.position.set(player.pos.x, 0, player.pos.z); aimLine.rotation.y = Math.atan2(dir.x, dir.z); aimLine.scale.set(0.25, 1, d);
    const r = AOE_R[id] || 2.8;
    aimRing.position.set(target.x, 0.07, target.z); aimRing.scale.setScalar(r);
    aimDot.position.set(target.x, 0.06, target.z); aimDot.scale.setScalar(r);
  } else {
    aimRing.visible = true; aimRing.position.set(player.pos.x, 0.07, player.pos.z); aimRing.scale.setScalar(SELF_R[id] || 3);
  }
}

addEventListener('keydown', (e) => {
  if (e.repeat) return; keys[e.code] = true;
  if (e.code === 'KeyJ') { input.atk = true; input.atkPressed = true; }
  if (e.code === 'KeyK' || e.code === 'Space') input.dodge = true;
  if (e.code === 'KeyL') input.block = true;
  if (e.code === 'KeyU') input.skill[0] = true;
  if (e.code === 'KeyI') input.skill[1] = true;
  if (e.code === 'KeyO') input.skill[2] = true;
  if (e.code === 'KeyP') input.skill[3] = true;
  if (e.code === 'KeyY') input.skill[4] = true;
  kbMove();
});
addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'KeyJ') input.atk = false;
  if (e.code === 'KeyL') input.block = false;
  kbMove();
});
function kbMove() {
  if (joyId !== null) return;
  input.mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  input.mz = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0);
}

document.querySelectorAll('#gearpick button').forEach(b => b.addEventListener('click', () => {
  const k = b.dataset.r !== undefined ? 'r' : 'p';
  document.querySelectorAll(`#gearpick button[data-${k}]`).forEach(x => x.classList.toggle('on', x === b));
  if (k === 'r') gearPick.rarity = +b.dataset.r; else gearPick.plus = +b.dataset.p;
}));
{ const q = new URLSearchParams(location.search); if (q.has('r')) gearPick.rarity = +q.get('r'); if (q.has('plus')) gearPick.plus = +q.get('plus'); }
document.querySelectorAll('.card').forEach(c => c.addEventListener('click', () => startGame(c.dataset.cls)));
$('pausebtn').addEventListener('click', () => { if (state === 'play') { state = 'paused'; resetInput(); $('pause').classList.remove('hidden'); } });
$('resume').addEventListener('click', () => { state = 'play'; $('pause').classList.add('hidden'); clock.getDelta(); });
$('quit').addEventListener('click', () => { $('pause').classList.add('hidden'); cleanup(); player = null; state = 'title'; $('hud').classList.add('hidden'); $('title').classList.remove('hidden'); });
$('again').addEventListener('click', () => { $('result').classList.add('hidden'); cleanup(); player = null; state = 'title'; $('title').classList.remove('hidden'); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') { state = 'paused'; resetInput(); $('pause').classList.remove('hidden'); } });

// 測試用：網址加 ?test 可用 window.__game 查狀態
window.__game = { teles, get projectiles() { return projectiles; }, get player() { return player; }, get enemies() { return enemies; }, get state() { return state; }, input, startGame, get wave() { return waveIdx; } };

buildWorld();
loop();
loadAll().then(() => {
  $('loading').classList.add('hidden'); $('title').classList.remove('hidden'); state = 'title';
}).catch(err => { $('loadtxt').textContent = '讀取失敗：' + err.message; console.error(err); });
