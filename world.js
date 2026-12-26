// 星光勇者 · 場景：5 章各自的地面、天空、裝飾、環境粒子；同一章每關換時段與擺設，Boss 關與星龍挑戰有專屬競技場
import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js?v=20261226e';
import { preloadSpecial3d, cloneSpecialModel, getSpecialMesh, onSpecialGlbReady } from './special.js?v=20261226e';
import { buildEnvInstanced } from './props3d.js?v=20261226e';
import { makeEnvSpriteInstanced, onSpriteReady } from './sprites3d.js?v=20261226e';

// 主線各章背景 3D 擺設組（按需依章節載入，每章 ≤ 0.35 MB；載入前或載入失敗一律自動退回程式造型）
const ENV_CHAPTER_GLBS = {
  meadow: ['ch1_tree_round', 'ch1_tree_blossom', 'ch1_windmill'],
  candy:  ['ch2_donut_arch'],
  salt:   ['ch3_broken_pillar', 'ch3_sand_arch'],
  snow:   ['ch4_pine', 'ch4_igloo', 'ch4_woodshed'],
  star:   ['ch5_star_pillar', 'ch5_wall', 'ch5_float_rock', 'ch5_portal_pad'],
};
const ENV_GLB_KEY_SET = new Set(Object.values(ENV_CHAPTER_GLBS).flat());
const envGlbCache = new Map();
const envGlbListeners = new Set();
const envGlbLoader = new GLTFLoader();
let envGlbNotifyScheduled = false;

function notifyEnvGlbReady() {
  if (envGlbNotifyScheduled) return;
  envGlbNotifyScheduled = true;
  const run = () => {
    envGlbNotifyScheduled = false;
    for (const fn of [...envGlbListeners]) {
      try { fn(); } catch (_) {}
    }
  };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
  else setTimeout(run, 0);
}

function requestEnvGlb(key) {
  if (!ENV_GLB_KEY_SET.has(key) || envGlbCache.has(key)) return;
  envGlbCache.set(key, null);
  envGlbLoader.loadAsync(`assets/env/${key}.glb?v=20261226e`).then(g => {
    g.scene.traverse(o => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = false;
        o.userData.sharedGeo = true;
        const conv = (m) => {
          if (!m) return m;
          const lm = new THREE.MeshLambertMaterial({
            color: m.color ? m.color.clone() : new THREE.Color('#ffffff'),
            map: m.map || null,
            emissive: m.emissiveMap ? new THREE.Color('#ffffff') : new THREE.Color('#000000'),
            emissiveMap: m.emissiveMap || null,
            emissiveIntensity: m.emissiveMap ? 1.05 : 0,
          });
          lm.userData = { sharedMat: true, sharedMap: true };
          m.dispose();
          return lm;
        };
        o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
      }
    });
    envGlbCache.set(key, g.scene);
    notifyEnvGlbReady();
  }).catch(() => { envGlbCache.delete(key); });
}

function preloadEnvChapter(deco) {
  (ENV_CHAPTER_GLBS[deco] || []).forEach(requestEnvGlb);
}

function getEnvMesh(key) {
  requestEnvGlb(key);
  const src = envGlbCache.get(key);
  if (!src) return null;
  let found = null;
  src.traverse(o => { if (!found && o.isMesh) found = o; });
  return found;
}

function cloneEnvModel(key) {
  requestEnvGlb(key);
  const src = envGlbCache.get(key);
  if (!src) return null;
  const c = src.clone(true);
  c.traverse(o => { if (o.isMesh) o.userData.sharedGeo = true; });
  return c;
}

function onEnvGlbReady(fn) {
  envGlbListeners.add(fn);
  return () => envGlbListeners.delete(fn);
}

// 章節主題
export const THEMES = [
  {
    name: '微光草原', deco: 'meadow',
    ground: ['#74b04e', '#65a243', '#84be5c', '#5b963d'],
    sky: '#7ec8f2', fog: '#a8dcf5', clearing: '#d7bc82',
    particle: { color: '#d8ff8a', size: 0.24, vy: 0.32, vx: 0.14, count: 130 },
  },
  {
    name: '糖霜森林', deco: 'candy',
    ground: ['#9bc976', '#8bbd67', '#aad484', '#7fb05e'],
    sky: '#b8e0f7', fog: '#d7e6fa', clearing: '#fff2e2',
    particle: { color: '#ffd9ec', size: 0.20, vy: -0.45, vx: 0.16, count: 140 },
  },
  {
    name: '晶鹽沙海', deco: 'salt',
    ground: ['#e2ab74', '#d69c65', '#ecba86', '#c98e59'],
    sky: '#f7c58d', fog: '#f2ca9c', clearing: '#eab984',
    particle: { color: '#fff0d4', size: 0.16, vy: 0.04, vx: 2.0, count: 130 },
  },
  {
    name: '雪絨高地', deco: 'snow',
    ground: ['#dceaf5', '#cddff0', '#e8f3fb', '#c0d5ea'],
    sky: '#7ea3cc', fog: '#a8c2de', clearing: '#b7dcf2',
    particle: { color: '#f2f9ff', size: 0.22, vy: -1.25, vx: 0.45, count: 180 },
  },
  {
    name: '星塵要塞', deco: 'star',
    ground: ['#766e9e', '#6a6291', '#857cb0', '#5e5684'],
    sky: '#6a72ba', fog: '#5b5d9e', clearing: '#847cb0',
    particle: { color: '#c4dcff', size: 0.19, vy: 0.42, vx: 0.08, count: 130 },
  },
];

// 同一章 24 關：每 6 關換一個時段（早晨／正午／黃昏／星夜）
// 早晨偏清新晨光微涼、正午明亮暖白、黃昏明顯橘紅、星夜深藍月光且中央空地保持清楚
const TIMES = [
  {
    name: '早晨', sky: 0.25, tint: '#d8f0ff', skyTarget: '#a6dcff', fogTarget: '#cdeaff',
    sun: 1.98, hemi: 2.22,
    groundTint: '#e0f0ff', arenaTint: '#e8f4ff', decoTint: '#e4f2ff',
    nightEmissive: '#000000', nightEmissiveInt: 0,
    lampGlow: 0.55, isNight: false, isDusk: false,
  },
  {
    name: '正午', sky: 0.08, tint: '#fff7d4', skyTarget: '#86ccff', fogTarget: '#bde6ff',
    sun: 2.75, hemi: 2.55,
    groundTint: '#fffbe8', arenaTint: '#fffdf2', decoTint: '#fffbe8',
    nightEmissive: '#000000', nightEmissiveInt: 0,
    lampGlow: 0.30, isNight: false, isDusk: false,
  },
  {
    name: '黃昏', sky: 0.62, tint: '#ffa870', skyTarget: '#9a5284', fogTarget: '#cf8e82',
    sun: 1.74, hemi: 1.60,
    groundTint: '#f0ddd0', arenaTint: '#f5e4d8', decoTint: '#f1dcd0',
    nightEmissive: '#261536', nightEmissiveInt: 0.05,
    lampGlow: 0.92, isNight: false, isDusk: true,
  },
  {
    name: '星夜', sky: 0.80, tint: '#4668e6', skyTarget: '#0e1b48', fogTarget: '#172964',
    sun: 1.42, hemi: 1.52,
    groundTint: '#4c6cc4', arenaTint: '#6f92e0', decoTint: '#4f6fc4',
    nightEmissive: '#142b68', nightEmissiveInt: 0.38,
    lampGlow: 1.0, isNight: true, isDusk: false,
  },
];

// 星龍挑戰（第 120 關 challenge 模式）三種星級配色
const DRAGON_STARS = {
  1: {
    name: '赤金',
    sky: '#1a0c24', fog: '#2b142c',
    sun: 1.95, hemi: 1.85, tint: '#ff9a52',
    lava1: '#ff5218', lava2: '#ffb838',
    crest1: '#ffd452', crest2: '#fff2b0', crestBg: '#231c32',
    fireOuter: '#ff6818', fireInner: '#ffe066',
    stoneTint: '#d8c8be',
    planetCol1: '#c84b36', planetCol2: '#7a2220', planetCol3: '#e87e52',
    nebula1: 'rgba(180,55,95,0.28)', nebula2: 'rgba(90,60,160,0.25)',
    particle: '#ffaa44',
    hasAurora: false, hasBlackHole: false, hasPurpleMist: false,
  },
  2: {
    name: '蒼焰',
    sky: '#0c1630', fog: '#142548',
    sun: 1.9, hemi: 1.9, tint: '#8cd8ff',
    lava1: '#28c6ff', lava2: '#d4fbff',
    crest1: '#6ee2ff', crest2: '#e8fcff', crestBg: '#18243a',
    fireOuter: '#2cb8ff', fireInner: '#e0fbff',
    stoneTint: '#c2d4e8',
    planetCol1: '#5a4aa8', planetCol2: '#2d2866', planetCol3: '#8f7ae0',
    nebula1: 'rgba(40,175,210,0.26)', nebula2: 'rgba(85,80,185,0.24)',
    particle: '#7ae8ff',
    hasAurora: true, hasBlackHole: false, hasPurpleMist: false,
  },
  3: {
    name: '暗黑',
    sky: '#120a24', fog: '#21123a',
    sun: 1.85, hemi: 1.82, tint: '#b878ff',
    lava1: '#a238ff', lava2: '#f0baff',
    crest1: '#c87aff', crest2: '#f5deff', crestBg: '#1d1530',
    fireOuter: '#9a2eff', fireInner: '#ecc8ff',
    stoneTint: '#c4b8dc',
    planetCol1: '#050208', planetCol2: '#9a3cff', planetCol3: '#f0a6ff',
    nebula1: 'rgba(135,45,210,0.32)', nebula2: 'rgba(65,30,130,0.28)',
    particle: '#cf8aff',
    hasAurora: false, hasBlackHole: true, hasPurpleMist: true,
  },
};

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 星形粒子貼圖（game.js 技能特效共用，保留匯出；world.js 環境粒子不使用此貼圖避免閃星）
export const STAR_TEX = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 14);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#fff'; g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, r = i % 2 ? 4 : 31;
    g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
  }
  g.closePath(); g.globalAlpha = 0.9; g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();

// 柔和圓點貼圖（給環境微粒使用，無閃爍星芒）
const SOFT_DOT_TEX = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 15);
  gr.addColorStop(0, 'rgba(255,255,255,0.95)');
  gr.addColorStop(0.5, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();

// 把多個實例塞進 InstancedMesh
function inst(geo, mat, list) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const P = new THREE.Vector3(), S = new THREE.Vector3();
  for (let i = 0; i < list.length; i++) {
    const it = list[i], s = it.s ?? 1;
    E.set(it.rx || 0, it.ry || 0, it.rz || 0);
    Q.setFromEuler(E);
    P.set(it.x, it.y, it.z);
    S.set(it.sx ?? s, it.sy ?? s, it.sz ?? s);
    M.compose(P, Q, S);
    m.setMatrixAt(i, M);
  }
  m.count = list.length;
  return m;
}

// 建出自然彎曲且末端漸細的龍角／骨刺幾何（低面數，給 InstancedMesh 共用）
function makeCurvedHornGeo(height = 6.2, rBase = 0.72, curveFwd = 2.4, segs = 10, radSegs = 7) {
  const geo = new THREE.CylinderGeometry(0.05, rBase, height, radSegs, segs, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y0 = pos.getY(i) + height * 0.5; // 0 .. height
    const t = Math.max(0, Math.min(1, y0 / height));
    const taper = Math.pow(1 - t, 0.72) * 0.92 + 0.08;
    const baseRatio = Math.max(0.07, (1 - t) * (1 - 0.05 / rBase) + 0.05 / rBase);
    const scaleR = taper / baseRatio;
    const bendZ = Math.pow(t, 1.85) * curveFwd;
    pos.setXYZ(i, pos.getX(i) * scaleR, y0, pos.getZ(i) * scaleR + bendZ);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeCanvasTex(size, drawFn, repeat = 1) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  drawFn(cv.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(cv);
  if (repeat > 1) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
  }
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------- 地面程式貼圖繪製器 ----------

// 特殊關卡共用：奇幻森林空地（對照 stage_bg_forest.jpg：綠草空地、蜿蜒泥土路、圓形符文石地磚、踏腳石）
function drawSpecialForestArena(g, S, R, spType) {
  const cx = S / 2, cy = S / 2;
  // 1. 翠綠陽光草地底色與有機草斑
  g.fillStyle = '#7ac054'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 620; i++) {
    g.fillStyle = i % 3 === 0 ? '#6bb247' : i % 3 === 1 ? '#8fd064' : '#61a540';
    g.globalAlpha = 0.35 + R() * 0.32;
    g.beginPath(); g.arc(R() * S, R() * S, 9 + R() * 28, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  // 中央暖黃陽光草地柔光
  const sunG = g.createRadialGradient(cx, cy, S * 0.04, cx, cy, S * 0.36);
  sunG.addColorStop(0, 'rgba(210,238,118,0.62)');
  sunG.addColorStop(0.55, 'rgba(168,218,96,0.28)');
  sunG.addColorStop(1, 'rgba(122,192,84,0)');
  g.fillStyle = sunG; g.fillRect(0, 0, S, S);

  // 2. 蜿蜒泥土小路
  const drawDirtPath = (pts, w) => {
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(182,162,102,0.52)'; g.lineWidth = w * 1.24;
    g.beginPath(); pts.forEach(([x, y], i) => i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)); g.stroke();
    g.strokeStyle = '#d7be89'; g.lineWidth = w;
    g.beginPath(); pts.forEach(([x, y], i) => i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)); g.stroke();
    g.strokeStyle = '#e5cfa0'; g.lineWidth = w * 0.56;
    g.beginPath(); pts.forEach(([x, y], i) => i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)); g.stroke();
  };
  if (spType === 'escort') {
    const toUV = (wx, wz) => [cx + (wx / 24.5) * (S / 2), cy + (wz / 24.5) * (S / 2)];
    drawDirtPath([
      toUV(0, 21), toUV(0, 14.5), toUV(-5.5, 7.5), toUV(0, 3.8),
      toUV(5.5, 0), toUV(0, -3.8), toUV(-5.0, -7.5), toUV(0, -14.5), toUV(0, -22),
    ], S * 0.088);
  } else if (spType === 'crystal') {
    // 守護水晶（對照 stage_crystal.jpg）：四周林間自然小路蜿蜒匯聚中央草地，靠中央漸淡融入陽光草坪
    const toUV = (wx, wz) => [cx + (wx / 24.5) * (S / 2), cy + (wz / 24.5) * (S / 2)];
    const drawSoftCurve = (p0, cp, p1, w) => {
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.strokeStyle = 'rgba(176,162,102,0.34)'; g.lineWidth = w * 1.38;
      g.beginPath(); g.moveTo(p0[0], p0[1]); g.quadraticCurveTo(cp[0], cp[1], p1[0], p1[1]); g.stroke();
      g.strokeStyle = 'rgba(216,192,138,0.82)'; g.lineWidth = w;
      g.beginPath(); g.moveTo(p0[0], p0[1]); g.quadraticCurveTo(cp[0], cp[1], p1[0], p1[1]); g.stroke();
      g.strokeStyle = 'rgba(232,211,162,0.72)'; g.lineWidth = w * 0.54;
      g.beginPath(); g.moveTo(p0[0], p0[1]); g.quadraticCurveTo(cp[0], cp[1], p1[0], p1[1]); g.stroke();
    };
    const crystalCurves = [
      [toUV(0, -21),    toUV(-1.2, -11.5), toUV(0.2, -4.6),   S * 0.056], // 北（石拱門）
      [toUV(-20, -11),  toUV(-11.2, -5.2), toUV(-4.6, -2.2),  S * 0.048], // 西北
      [toUV(-21, 0.8),  toUV(-12.0, -0.8), toUV(-5.2, 0.4),   S * 0.046], // 西
      [toUV(-18, 12.6), toUV(-9.8, 6.2),   toUV(-4.4, 3.2),   S * 0.048], // 西南
      [toUV(0.4, 21),   toUV(-1.0, 11.8),  toUV(0.2, 4.8),    S * 0.054], // 南
      [toUV(18, 12.6),  toUV(9.8, 6.2),    toUV(4.4, 3.2),    S * 0.048], // 東南
      [toUV(21, 0.8),   toUV(12.0, -0.8),  toUV(5.2, 0.4),    S * 0.046], // 東
      [toUV(20, -11),   toUV(11.2, -5.2),  toUV(4.6, -2.2),   S * 0.048], // 東北
    ];
    crystalCurves.forEach(([p0, cp, p1, w]) => drawSoftCurve(p0, cp, p1, w));
    // 中央陽光草坪柔化遮罩，讓小路內端自然消融在草地裡（不留生硬圓頭）
    const blendG = g.createRadialGradient(cx, cy, S * 0.07, cx, cy, S * 0.21);
    blendG.addColorStop(0, 'rgba(148,208,92,0.92)');
    blendG.addColorStop(0.55, 'rgba(140,202,88,0.62)');
    blendG.addColorStop(1, 'rgba(122,192,84,0)');
    g.fillStyle = blendG;
    g.beginPath(); g.arc(cx, cy, S * 0.21, 0, Math.PI * 2); g.fill();
  } else {
    drawDirtPath([
      [cx, cy - S * 0.48], [cx - S * 0.02, cy - S * 0.28], [cx + S * 0.01, cy - S * 0.14],
    ], S * 0.075);
    drawDirtPath([
      [cx - S * 0.48, cy - S * 0.08], [cx - S * 0.28, cy - S * 0.02], [cx - S * 0.12, cy + S * 0.06],
    ], S * 0.068);
    drawDirtPath([
      [cx + S * 0.48, cy - S * 0.05], [cx + S * 0.27, cy + S * 0.01], [cx + S * 0.12, cy + S * 0.04],
    ], S * 0.068);
    drawDirtPath([
      [cx - S * 0.28, cy + S * 0.26], [cx - S * 0.14, cy + S * 0.14], [cx, cy + S * 0.22], [cx, cy + S * 0.46],
    ], S * 0.064);
  }

  // 3. 圓形符文石地磚繪製工具
  const drawRuneMedallion = (mx, my, rad, ringStones = true) => {
    g.save();
    g.translate(mx, my);
    if (ringStones) {
      const cnt = 14;
      for (let i = 0; i < cnt; i++) {
        const a = (i / cnt) * Math.PI * 2;
        g.save();
        g.rotate(a);
        g.fillStyle = i % 2 ? '#c5c1b2' : '#b8b4a4';
        g.strokeStyle = '#7e7a6d'; g.lineWidth = 2;
        const bw = rad * 0.36, bh = rad * 0.22;
        g.beginPath();
        g.roundRect(rad * 1.03, -bw * 0.46, bh, bw * 0.92, 4);
        g.fill(); g.stroke();
        g.restore();
      }
    }
    g.fillStyle = '#cac6b8';
    g.strokeStyle = '#7b776a'; g.lineWidth = 3;
    g.beginPath(); g.arc(0, 0, rad, 0, Math.PI * 2); g.fill(); g.stroke();
    [0.86, 0.62, 0.46, 0.26].forEach((f, idx) => {
      g.strokeStyle = idx % 2 === 0 ? '#858173' : '#a8a496';
      g.lineWidth = idx === 0 ? 2.5 : 2;
      g.beginPath(); g.arc(0, 0, rad * f, 0, Math.PI * 2); g.stroke();
    });
    g.strokeStyle = '#858173'; g.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * Math.PI * 2;
      const a1 = ((i + 0.5) / 8) * Math.PI * 2;
      const a2 = ((i + 1) / 8) * Math.PI * 2;
      g.beginPath();
      g.moveTo(Math.cos(a0) * rad * 0.62, Math.sin(a0) * rad * 0.62);
      g.lineTo(Math.cos(a1) * rad * 0.85, Math.sin(a1) * rad * 0.85);
      g.lineTo(Math.cos(a2) * rad * 0.62, Math.sin(a2) * rad * 0.62);
      g.stroke();
      g.beginPath();
      g.moveTo(Math.cos(a0) * rad * 0.46, Math.sin(a0) * rad * 0.46);
      g.lineTo(Math.cos(a0) * rad, Math.sin(a0) * rad);
      g.stroke();
    }
    g.fillStyle = 'rgba(245,243,234,0.38)';
    g.beginPath(); g.arc(-rad * 0.08, -rad * 0.08, rad * 0.2, 0, Math.PI * 2); g.fill();
    g.restore();
  };

  if (spType !== 'escort' && spType !== 'crystal') {
    drawRuneMedallion(cx, cy, S * 0.115, true);
    drawRuneMedallion(cx - S * 0.19, cy + S * 0.14, S * 0.068, false);
    drawRuneMedallion(cx + S * 0.20, cy - S * 0.06, S * 0.066, false);
  }

  // 4. 沿路與空地散落石板踏腳石
  const drawSteppingStone = (sx, sy, sw, sh, ang) => {
    g.save();
    g.translate(sx, sy); g.rotate(ang);
    g.fillStyle = '#c4c0b2'; g.strokeStyle = '#7e7a6d'; g.lineWidth = 2;
    g.beginPath(); g.roundRect(-sw / 2, -sh / 2, sw, sh, 5); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,252,240,0.28)';
    g.fillRect(-sw * 0.36, -sh * 0.34, sw * 0.72, sh * 0.25);
    g.restore();
  };
  const slabPts = spType === 'crystal' ? [
    [cx - 10, cy + S * 0.23, 32, 22, 0.08], [cx + 16, cy + S * 0.29, 28, 20, -0.14],
    [cx - 4, cy + S * 0.35, 34, 22, 0.04],
    [cx - S * 0.17, cy - S * 0.10, 26, 18, 0.45], [cx - S * 0.22, cy - S * 0.13, 24, 17, 0.35],
    [cx + S * 0.17, cy - S * 0.10, 26, 18, -0.42], [cx + S * 0.22, cy - S * 0.13, 24, 17, -0.32],
    [cx - S * 0.21, cy + S * 0.01, 24, 18, -0.10], [cx + S * 0.21, cy + S * 0.01, 24, 18, 0.12],
    [cx - S * 0.16, cy + S * 0.12, 24, 18, -0.35], [cx + S * 0.16, cy + S * 0.12, 24, 18, 0.35],
    [cx - 8, cy - S * 0.22, 26, 18, -0.08], [cx + 10, cy - S * 0.28, 24, 17, 0.12],
  ] : [
    [cx - 12, cy + S * 0.24, 34, 24, 0.08], [cx + 18, cy + S * 0.29, 30, 22, -0.14],
    [cx - 6, cy + S * 0.35, 38, 26, 0.04], [cx + 8, cy + S * 0.41, 36, 24, -0.06],
    [cx - S * 0.24, cy - S * 0.04, 28, 20, 0.22], [cx - S * 0.18, cy - S * 0.02, 26, 18, -0.12],
    [cx + S * 0.14, cy + S * 0.13, 28, 20, -0.18], [cx + S * 0.20, cy + S * 0.15, 24, 18, 0.15],
    [cx - 8, cy - S * 0.24, 28, 20, -0.08], [cx + 12, cy - S * 0.31, 26, 18, 0.12],
  ];
  slabPts.forEach(([x, y, w, h, a]) => drawSteppingStone(x, y, w, h, a));

  // 5. 小草簇與草邊螢火柔光點
  for (let i = 0; i < 85; i++) {
    const a = R() * Math.PI * 2, d = S * (0.14 + R() * 0.34);
    const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
    g.fillStyle = R() < 0.5 ? '#5ea642' : '#94d464';
    g.globalAlpha = 0.55;
    g.beginPath(); g.ellipse(x, y, 5 + R() * 6, 3 + R() * 3, R() * 3, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 42; i++) {
    const a = R() * Math.PI * 2, d = S * (0.16 + R() * 0.30);
    const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
    const fg = g.createRadialGradient(x, y, 1, x, y, 12);
    fg.addColorStop(0, 'rgba(255,248,160,0.52)');
    fg.addColorStop(1, 'rgba(255,248,160,0)');
    g.fillStyle = fg; g.globalAlpha = 1;
    g.beginPath(); g.arc(x, y, 12, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
}

function drawMeadowArena(g, S, R) {
  const cx = S / 2, cy = S / 2;
  // 外圍翠綠草地底色（縮小中央黃土半徑讓草地與小花清楚入鏡）
  g.fillStyle = '#73b04d'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 550; i++) {
    g.fillStyle = i % 3 === 0 ? '#63a040' : i % 3 === 1 ? '#86c25c' : '#5a943a';
    g.globalAlpha = 0.38 + R() * 0.35;
    g.beginPath(); g.arc(R() * S, R() * S, 8 + R() * 26, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  // 四方向延伸黃土小路
  const pathAngs = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
  g.strokeStyle = '#d3b57b'; g.lineCap = 'round';
  pathAngs.forEach(a => {
    g.lineWidth = S * 0.11;
    g.beginPath(); g.moveTo(cx, cy);
    g.quadraticCurveTo(cx + Math.cos(a + 0.12) * S * 0.25, cy + Math.sin(a + 0.12) * S * 0.25, cx + Math.cos(a) * S * 0.52, cy + Math.sin(a) * S * 0.52);
    g.stroke();
  });
  // 中央黃土圓形空地（直徑約占空地 62%，四周留出寬廣綠草帶）
  const baseR = S * 0.295;
  const grad = g.createRadialGradient(cx, cy, baseR * 0.52, cx, cy, baseR * 1.16);
  grad.addColorStop(0, '#e2c78e');
  grad.addColorStop(0.70, '#d7b87c');
  grad.addColorStop(0.90, '#c8a568');
  grad.addColorStop(1, 'rgba(115,176,77,0)');
  g.fillStyle = grad; g.beginPath(); g.arc(cx, cy, baseR * 1.16, 0, Math.PI * 2); g.fill();
  // 有機邊緣小土塊與草叢交界
  for (let i = 0; i < 54; i++) {
    const a = (i / 54) * Math.PI * 2 + (R() - 0.5) * 0.12;
    const rr = baseR * (0.88 + R() * 0.18);
    g.fillStyle = R() < 0.5 ? '#d4b578' : '#74b04e';
    g.globalAlpha = 0.55;
    g.beginPath(); g.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 12 + R() * 18, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  // 淡淡同心圓紋
  for (let k = 1; k <= 5; k++) {
    g.strokeStyle = k % 2 ? 'rgba(162,122,64,0.24)' : 'rgba(250,234,186,0.28)';
    g.lineWidth = 4 + (k % 3) * 2;
    g.beginPath();
    for (let j = 0; j <= 72; j++) {
      const a = (j / 72) * Math.PI * 2;
      const rad = baseR * (0.175 * k) + Math.sin(a * 3 + k) * 3.5;
      const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
      if (j === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath(); g.stroke();
  }
  // 土面小石塊與草地散落小花點
  for (let i = 0; i < 65; i++) {
    const a = R() * Math.PI * 2, d = baseR * (0.55 + R() * 0.50);
    const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
    g.fillStyle = R() < 0.55 ? '#b39562' : '#9aa2a8';
    g.globalAlpha = 0.72;
    g.beginPath(); g.ellipse(x, y, 4 + R() * 7, 3 + R() * 5, R() * 3, 0, Math.PI * 2); g.fill();
  }
  // 草地帶柔和綠光斑點（呼應概念圖草邊微光）
  for (let i = 0; i < 28; i++) {
    const a = R() * Math.PI * 2, d = S * (0.31 + R() * 0.14);
    const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
    const fg = g.createRadialGradient(x, y, 1, x, y, 14);
    fg.addColorStop(0, 'rgba(220,255,150,0.45)');
    fg.addColorStop(1, 'rgba(220,255,150,0)');
    g.fillStyle = fg; g.beginPath(); g.arc(x, y, 14, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
}

function drawCandyArena(g, S, R) {
  const cx = S / 2, cy = S / 2;
  // 外圍粉綠草地＋餅乾邊
  g.fillStyle = '#97c772'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 320; i++) {
    g.fillStyle = i % 2 ? '#88ba64' : '#a8d382';
    g.globalAlpha = 0.45;
    g.beginPath(); g.arc(R() * S, R() * S, 10 + R() * 24, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  // 淡餅乾色外圈與四方向小路
  const outerR = S * 0.39;
  g.fillStyle = '#edd5af';
  g.beginPath(); g.arc(cx, cy, outerR, 0, Math.PI * 2); g.fill();
  [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].forEach(a => {
    g.strokeStyle = '#edd5af'; g.lineWidth = S * 0.10; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * S * 0.52, cy + Math.sin(a) * S * 0.52); g.stroke();
  });
  // 中央粉／薄荷／奶油漩渦糖霜圓面
  const swirlR = S * 0.348;
  g.save();
  g.beginPath(); g.arc(cx, cy, swirlR, 0, Math.PI * 2); g.clip();
  const bg = g.createRadialGradient(cx, cy, 10, cx, cy, swirlR);
  bg.addColorStop(0, '#fff7e8');
  bg.addColorStop(0.65, '#ffefdb');
  bg.addColorStop(1, '#ffe2e8');
  g.fillStyle = bg; g.fillRect(0, 0, S, S);

  const bands = [
    { off: 0, col: 'rgba(255,186,212,0.72)', w: 32 },
    { off: Math.PI * 0.66, col: 'rgba(176,236,220,0.68)', w: 28 },
    { off: Math.PI * 1.33, col: 'rgba(255,244,205,0.78)', w: 26 },
    { off: Math.PI * 0.33, col: 'rgba(255,208,228,0.52)', w: 18 },
    { off: Math.PI * 1.0, col: 'rgba(196,240,228,0.50)', w: 20 },
  ];
  g.lineCap = 'round';
  bands.forEach(b => {
    g.strokeStyle = b.col; g.lineWidth = b.w;
    g.beginPath();
    for (let i = 0; i <= 110; i++) {
      const t = i / 110;
      const ang = b.off + t * Math.PI * 3.1;
      const rad = t * swirlR * 1.08;
      const px = cx + Math.cos(ang) * rad, py = cy + Math.sin(ang) * rad;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.stroke();
  });
  g.strokeStyle = 'rgba(255,255,255,0.58)'; g.lineWidth = 7;
  for (let k = 0; k < 3; k++) {
    g.beginPath();
    for (let i = 8; i <= 95; i++) {
      const t = i / 100, ang = k * 2.1 + t * Math.PI * 2.8, rad = t * swirlR * 0.96;
      const px = cx + Math.cos(ang) * rad, py = cy + Math.sin(ang) * rad;
      if (i === 8) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.stroke();
  }
  g.restore();

  // 散落彩色糖粒與巧克力豆（用線段＋圓端相容所有舊版 iPad Safari）
  const sprCols = ['#ff6498', '#52d2be', '#ffd048', '#70b2ff', '#be82ff', '#ff8658'];
  g.lineCap = 'round';
  for (let i = 0; i < 210; i++) {
    const a = R() * Math.PI * 2;
    const rad = S * (0.24 + R() * 0.145);
    const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
    if (R() < 0.22) {
      g.fillStyle = '#5c3824';
      g.beginPath(); g.arc(x, y, 3.4 + R() * 2.4, 0, Math.PI * 2); g.fill();
    } else {
      const sa = R() * Math.PI;
      g.strokeStyle = sprCols[i % sprCols.length];
      g.lineWidth = 4.6;
      g.beginPath();
      g.moveTo(x - Math.cos(sa) * 5, y - Math.sin(sa) * 5);
      g.lineTo(x + Math.cos(sa) * 5, y + Math.sin(sa) * 5);
      g.stroke();
    }
  }
}

function drawDesertArena(g, S, R) {
  const cx = S / 2, cy = S / 2;
  g.fillStyle = '#e5b078'; g.fillRect(0, 0, S, S);
  const bg = g.createRadialGradient(cx, cy, S * 0.08, cx, cy, S * 0.5);
  bg.addColorStop(0, '#f2c792');
  bg.addColorStop(0.58, '#e6b17a');
  bg.addColorStop(1, '#d89b62');
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  // 風紋沙波
  for (let row = 0; row < 28; row++) {
    const y0 = (row / 28) * S;
    g.strokeStyle = row % 2 ? 'rgba(255,235,200,0.36)' : 'rgba(182,114,56,0.24)';
    g.lineWidth = 7 + (row % 3) * 3;
    g.beginPath();
    for (let x = 0; x <= S; x += 24) {
      const y = y0 + Math.sin(x * 0.014 + row * 0.8) * 14 + Math.cos(x * 0.007 - row) * 8;
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  // 中央環形淺沙紋
  for (let k = 1; k <= 4; k++) {
    g.strokeStyle = 'rgba(196,132,74,0.22)'; g.lineWidth = 6;
    g.beginPath(); g.arc(cx, cy, S * (0.085 * k), 0, Math.PI * 2); g.stroke();
  }
  // 白色鹽漬斑（分佈在中外圈，鏡頭一眼可見）
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + (R() - 0.5) * 0.22;
    const rad = S * (0.21 + R() * 0.13);
    const sx = cx + Math.cos(a) * rad, sy = cy + Math.sin(a) * rad;
    const rw = 46 + R() * 64, rh = 24 + R() * 34;
    const sg = g.createRadialGradient(sx, sy, 4, sx, sy, rw);
    sg.addColorStop(0, 'rgba(255,252,246,0.90)');
    sg.addColorStop(0.55, 'rgba(252,244,236,0.62)');
    sg.addColorStop(1, 'rgba(250,240,232,0)');
    g.save(); g.translate(sx, sy); g.rotate(a + Math.PI / 2);
    g.scale(1, rh / rw);
    g.fillStyle = sg; g.beginPath(); g.arc(0, 0, rw, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  // 細白鹽粒與小碎石
  for (let i = 0; i < 160; i++) {
    const a = R() * Math.PI * 2, d = S * (0.16 + R() * 0.26);
    g.fillStyle = R() < 0.72 ? 'rgba(255,253,248,0.82)' : 'rgba(176,120,76,0.58)';
    g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1.5 + R() * 3.5, 0, Math.PI * 2); g.fill();
  }
}

function drawSnowArena(g, S, R) {
  const cx = S / 2, cy = S / 2;
  // 外圍白雪地
  g.fillStyle = '#ddeaf5'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 240; i++) {
    g.fillStyle = i % 2 ? '#e9f3fb' : '#cce0f0';
    g.globalAlpha = 0.45;
    g.beginPath(); g.arc(R() * S, R() * S, 12 + R() * 32, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
  // 中央淡藍冰面
  const iceR = S * 0.365;
  const ig = g.createRadialGradient(cx, cy, iceR * 0.14, cx, cy, iceR * 1.06);
  ig.addColorStop(0, '#d5ecfa');
  ig.addColorStop(0.42, '#b0d9f3');
  ig.addColorStop(0.84, '#92c4e6');
  ig.addColorStop(0.95, '#d5eaf8');
  ig.addColorStop(1, 'rgba(221,234,245,0)');
  g.fillStyle = ig; g.beginPath(); g.arc(cx, cy, iceR * 1.06, 0, Math.PI * 2); g.fill();

  // 北側柔和極光倒影在冰面
  const ag = g.createLinearGradient(cx - iceR * 0.7, cy - iceR, cx + iceR * 0.6, cy + iceR * 0.4);
  ag.addColorStop(0, 'rgba(95,248,200,0.22)');
  ag.addColorStop(0.45, 'rgba(130,225,255,0.10)');
  ag.addColorStop(1, 'rgba(165,145,255,0.14)');
  g.fillStyle = ag; g.beginPath(); g.arc(cx, cy, iceR * 0.94, 0, Math.PI * 2); g.fill();

  // 清晰冰面裂紋（白亮主裂紋＋淡藍深縫陰影）
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + R() * 0.22;
    let r0 = iceR * (0.28 + R() * 0.24);
    let px = cx + Math.cos(a) * r0, py = cy + Math.sin(a) * r0;
    const pts = [[px, py]];
    for (let s = 0; s < 5; s++) {
      const da = a + (R() - 0.5) * 0.95;
      px += Math.cos(da) * (22 + R() * 26);
      py += Math.sin(da) * (22 + R() * 26);
      pts.push([px, py]);
    }
    g.strokeStyle = 'rgba(72,136,184,0.45)'; g.lineWidth = 3.2;
    g.beginPath(); pts.forEach(([x, y], j) => (j ? g.lineTo(x + 1.5, y + 1.5) : g.moveTo(x + 1.5, y + 1.5))); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.86)'; g.lineWidth = 2.1;
    g.beginPath(); pts.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  }
  // 中央雪渦
  const sg = g.createRadialGradient(cx, cy, 4, cx, cy, iceR * 0.36);
  sg.addColorStop(0, 'rgba(244,250,255,0.92)');
  sg.addColorStop(0.7, 'rgba(232,245,255,0.62)');
  sg.addColorStop(1, 'rgba(232,245,255,0)');
  g.fillStyle = sg; g.beginPath(); g.arc(cx, cy, iceR * 0.36, 0, Math.PI * 2); g.fill();
  for (let k = 1; k <= 3; k++) {
    g.strokeStyle = 'rgba(176,208,234,0.50)'; g.lineWidth = 3;
    g.beginPath(); g.arc(cx, cy, iceR * 0.095 * k, 0, Math.PI * 2); g.stroke();
  }
  // 外圈不規則雪緣
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2, rr = iceR * (0.93 + R() * 0.12);
    g.fillStyle = '#e7f2fa';
    g.beginPath(); g.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 22 + R() * 24, 0, Math.PI * 2); g.fill();
  }
  // 清晰雪地腳印（兩條彎曲腳印軌跡）
  g.fillStyle = 'rgba(116,158,194,0.68)';
  for (let t = 0; t < 2; t++) {
    const startA = t * Math.PI + 0.55;
    for (let step = 0; step < 12; step++) {
      const ang = startA + step * 0.105;
      const rad = iceR * (0.52 + Math.sin(step * 0.5) * 0.04) + (step % 2 ? 7 : -7);
      const fx = cx + Math.cos(ang) * rad, fy = cy + Math.sin(ang) * rad;
      g.save(); g.translate(fx, fy); g.rotate(ang + Math.PI / 2);
      g.beginPath(); g.ellipse(0, 0, 3.6, 6.2, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  }
}

function drawFortressArena(g, S, R) {
  const cx = S / 2, cy = S / 2, maxR = S * 0.49;
  // 較亮的紫灰石磚底色，確保角色清楚可見
  g.fillStyle = '#736b9c'; g.fillRect(0, 0, S, S);
  const bg = g.createRadialGradient(cx, cy, S * 0.05, cx, cy, maxR);
  bg.addColorStop(0, '#9289be');
  bg.addColorStop(0.55, '#8077ac');
  bg.addColorStop(0.92, '#6b6392');
  bg.addColorStop(1, '#5a527e');
  g.fillStyle = bg; g.beginPath(); g.arc(cx, cy, maxR, 0, Math.PI * 2); g.fill();

  // 同心環形石磚砌紋
  const rings = [0.16, 0.24, 0.32, 0.40, 0.48];
  let prevR = 0.08;
  rings.forEach((rk, ri) => {
    const r0 = S * prevR, r1 = S * rk;
    const segs = 12 + ri * 8;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2 + ri * 0.13;
      const a1 = ((i + 1) / segs) * Math.PI * 2 + ri * 0.13;
      const shade = Math.floor((R() - 0.5) * 18);
      g.fillStyle = `rgb(${128 + shade},${120 + shade},${172 + shade})`;
      g.beginPath();
      g.arc(cx, cy, r1, a0, a1);
      g.arc(cx, cy, r0, a1, a0, true);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(46,40,74,0.62)';
      g.lineWidth = 2.6;
      g.stroke();
    }
    prevR = rk;
  });

  // 中央發光魔法陣（左半藍光 #5ce4ff、右半金光 #ffda6b）
  const drawRuneHalf = (isRight) => {
    g.save();
    g.beginPath();
    if (isRight) g.rect(cx, 0, S / 2, S); else g.rect(0, 0, S / 2, S);
    g.clip();
    const col = isRight ? '#ffda6b' : '#5ce4ff';
    const glowCol = isRight ? 'rgba(255,212,92,0.55)' : 'rgba(84,226,255,0.55)';
    g.strokeStyle = col; g.shadowColor = glowCol; g.shadowBlur = 12;

    [0.10, 0.165, 0.215, 0.345, 0.365].forEach((rf, idx) => {
      g.lineWidth = idx === 1 || idx === 3 ? 4.5 : 2.5;
      g.beginPath(); g.arc(cx, cy, S * rf, 0, Math.PI * 2); g.stroke();
    });

    g.lineWidth = 2.6;
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      for (let i = 0; i <= 4; i++) {
        const a = (i / 4) * Math.PI * 2 + k * Math.PI / 4;
        const px = cx + Math.cos(a) * S * 0.215, py = cy + Math.sin(a) * S * 0.215;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.stroke();
    }

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const rx = cx + Math.cos(a) * S * 0.355, ry = cy + Math.sin(a) * S * 0.355;
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * S * 0.215, cy + Math.sin(a) * S * 0.215);
      g.lineTo(cx + Math.cos(a) * S * 0.312, cy + Math.sin(a) * S * 0.312);
      g.stroke();

      g.fillStyle = 'rgba(72,64,108,0.85)';
      g.beginPath(); g.arc(rx, ry, S * 0.042, 0, Math.PI * 2); g.fill();
      g.lineWidth = 3.2;
      g.beginPath(); g.arc(rx, ry, S * 0.042, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 1.8;
      g.beginPath(); g.arc(rx, ry, S * 0.031, 0, Math.PI * 2); g.stroke();

      const sides = 3 + (i % 3);
      g.beginPath();
      for (let j = 0; j <= sides; j++) {
        const ba = a + (j / sides) * Math.PI * 2;
        const bx = rx + Math.cos(ba) * S * 0.022, by = ry + Math.sin(ba) * S * 0.022;
        if (j === 0) g.moveTo(bx, by); else g.lineTo(bx, by);
      }
      g.stroke();
    }

    g.lineWidth = 2;
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * S * 0.175, cy + Math.sin(a) * S * 0.175);
      g.lineTo(cx + Math.cos(a) * S * 0.205, cy + Math.sin(a) * S * 0.205);
      g.stroke();
    }
    g.restore();
  };
  drawRuneHalf(false);
  drawRuneHalf(true);
}

// 星龍挑戰場地地面（不規則深色玄武岩石板＋發光熔岩縫＋精緻盤龍紋章）
function drawDragonArena(g, S, R, DS) {
  const cx = S / 2, cy = S / 2, maxR = S * 0.495;
  // 發光熔岩／蒼焰／暗焰底層
  const lg = g.createRadialGradient(cx, cy, S * 0.18, cx, cy, maxR);
  lg.addColorStop(0, DS.lava2);
  lg.addColorStop(0.55, DS.lava1);
  lg.addColorStop(1, DS.lava1);
  g.fillStyle = lg; g.fillRect(0, 0, S, S);

  // 玄武岩石板（不規則微抖動石塊，較窄的自然裂縫＋暗石倒角）
  const ringDefs = [
    { r0: 0.232, r1: 0.326, n: 15 },
    { r0: 0.332, r1: 0.418, n: 21 },
    { r0: 0.424, r1: 0.496, n: 26 },
  ];
  ringDefs.forEach((rd, ri) => {
    for (let i = 0; i < rd.n; i++) {
      const gapA = 0.017 / (1 + ri * 0.2);
      const jitter = (R() - 0.5) * 0.018;
      const a0 = (i / rd.n) * Math.PI * 2 + ri * 0.21 + gapA + jitter;
      const a1 = ((i + 1) / rd.n) * Math.PI * 2 + ri * 0.21 - gapA + jitter;
      const am = (a0 + a1) * 0.5;
      const r0 = S * rd.r0, r1 = S * rd.r1;
      const rMidIn = r0 + (R() - 0.5) * 7, rMidOut = r1 + (R() - 0.5) * 7;
      const v = Math.floor((R() - 0.5) * 20);
      g.fillStyle = `rgb(${68 + v},${64 + v},${80 + v})`;
      g.beginPath();
      g.moveTo(cx + Math.cos(a0) * r0, cy + Math.sin(a0) * r0);
      g.lineTo(cx + Math.cos(a0) * r1, cy + Math.sin(a0) * r1);
      g.lineTo(cx + Math.cos(am) * rMidOut, cy + Math.sin(am) * rMidOut);
      g.lineTo(cx + Math.cos(a1) * r1, cy + Math.sin(a1) * r1);
      g.lineTo(cx + Math.cos(a1) * r0, cy + Math.sin(a1) * r0);
      g.lineTo(cx + Math.cos(am) * rMidIn, cy + Math.sin(am) * rMidIn);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(22,18,32,0.75)';
      g.lineWidth = 3.5;
      g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.10)';
      g.lineWidth = 1.2;
      g.stroke();
    }
  });

  // 中央龍紋章圓台底
  const crR = S * 0.226;
  const cg = g.createRadialGradient(cx, cy, S * 0.02, cx, cy, crR);
  cg.addColorStop(0, '#383350');
  cg.addColorStop(0.76, DS.crestBg);
  cg.addColorStop(1, '#3e3a54');
  g.fillStyle = cg;
  g.beginPath(); g.arc(cx, cy, crR, 0, Math.PI * 2); g.fill();

  // 紋章發光邊框與星座紋
  g.save();
  g.strokeStyle = DS.crest1;
  g.shadowColor = DS.crest1;
  g.shadowBlur = 16;
  g.lineWidth = 5;
  g.beginPath(); g.arc(cx, cy, crR * 0.96, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 2.4;
  g.beginPath(); g.arc(cx, cy, crR * 0.87, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 1.8;
  g.beginPath(); g.arc(cx, cy, crR * 0.74, 0, Math.PI * 2); g.stroke();

  // 八方位菱形刻度
  g.fillStyle = DS.crest2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rx = cx + Math.cos(a) * crR * 0.915, ry = cy + Math.sin(a) * crR * 0.915;
    g.save(); g.translate(rx, ry); g.rotate(a);
    g.beginPath();
    g.moveTo(10, 0); g.lineTo(0, 6); g.lineTo(-10, 0); g.lineTo(0, -6);
    g.closePath(); g.fill();
    g.restore();
  }
  // 星座連線與圓點
  g.strokeStyle = DS.crest1; g.globalAlpha = 0.55; g.lineWidth = 1.6;
  const stars = [[-0.54, -0.22], [-0.44, 0.20], [-0.26, 0.48], [0.46, -0.32], [0.54, 0.16], [0.34, 0.48]];
  g.beginPath();
  stars.forEach(([sx, sy], i) => {
    const px = cx + sx * crR, py = cy + sy * crR;
    if (i === 0 || i === 3) g.moveTo(px, py); else g.lineTo(px, py);
  });
  g.stroke();
  stars.forEach(([sx, sy]) => {
    g.fillStyle = DS.crest2;
    g.beginPath(); g.arc(cx + sx * crR, cy + sy * crR, 3.8, 0, Math.PI * 2); g.fill();
  });
  g.globalAlpha = 1;

  // 中央精緻盤龍紋章（流線漸細 S 形龍體＋威武龍首＋雙角＋翼羽＋尾矛）
  g.save();
  g.translate(cx, cy);
  const sc = crR / 185;
  g.scale(sc, sc);
  g.shadowColor = DS.crest1;
  g.shadowBlur = 16;

  // 龍身外輪廓（從粗頸到細尾平滑漸細多邊形）
  const bodyPts = [
    [-22, -62, 16], [6, -68, 17], [34, -52, 16], [42, -22, 15],
    [22, 4, 14], [-14, 20, 13], [-38, 44, 11], [-30, 74, 9],
    [0, 90, 7.5], [38, 86, 5.5], [68, 68, 3.5], [84, 52, 1.5],
  ];
  const leftSide = [], rightSide = [];
  for (let i = 0; i < bodyPts.length; i++) {
    const [x, y, w] = bodyPts[i];
    const [nx, ny] = bodyPts[Math.min(bodyPts.length - 1, i + 1)];
    const [px, py] = bodyPts[Math.max(0, i - 1)];
    const ang = Math.atan2(ny - py, nx - px) + Math.PI / 2;
    leftSide.push([x + Math.cos(ang) * w, y + Math.sin(ang) * w]);
    rightSide.push([x - Math.cos(ang) * w, y - Math.sin(ang) * w]);
  }
  g.fillStyle = DS.crestBg;
  g.strokeStyle = DS.crest1; g.lineWidth = 4.5; g.lineJoin = 'round';
  g.beginPath();
  leftSide.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  for (let i = rightSide.length - 1; i >= 0; i--) g.lineTo(rightSide[i][0], rightSide[i][1]);
  g.closePath();
  g.fill(); g.stroke();

  // 龍身中央發光脊線
  g.strokeStyle = DS.crest2; g.lineWidth = 3.2; g.lineCap = 'round';
  g.beginPath();
  bodyPts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();

  // 俐落背棘
  g.fillStyle = DS.crest2;
  for (let i = 1; i < bodyPts.length - 2; i++) {
    const [x, y, w] = bodyPts[i], [nx, ny] = bodyPts[i + 1];
    const ang = Math.atan2(ny - y, nx - x) - Math.PI / 2;
    g.beginPath();
    g.moveTo(x + Math.cos(ang) * (w * 0.7), y + Math.sin(ang) * (w * 0.7));
    g.lineTo(x + Math.cos(ang - 0.35) * (w + 18), y + Math.sin(ang - 0.35) * (w + 18));
    g.lineTo(x + Math.cos(ang + 0.5) * (w + 4), y + Math.sin(ang + 0.5) * (w + 4));
    g.closePath(); g.fill();
  }

  // 龍頭（朝左咆哮＋雙飛角）
  g.fillStyle = DS.crest1;
  g.strokeStyle = DS.crest2; g.lineWidth = 3;
  g.beginPath();
  g.moveTo(-14, -76);
  g.lineTo(-76, -54);
  g.lineTo(-64, -38);
  g.lineTo(-34, -44);
  g.lineTo(-56, -26);
  g.lineTo(-16, -34);
  g.lineTo(14, -56);
  g.closePath();
  g.fill(); g.stroke();

  g.lineWidth = 5; g.strokeStyle = DS.crest2;
  g.beginPath(); g.moveTo(-4, -74); g.quadraticCurveTo(26, -104, 60, -108); g.stroke();
  g.lineWidth = 3.8;
  g.beginPath(); g.moveTo(-16, -72); g.quadraticCurveTo(8, -100, 34, -116); g.stroke();

  // 龍翼飛羽線條
  g.lineWidth = 3.2; g.strokeStyle = DS.crest2;
  g.beginPath();
  g.moveTo(26, -36); g.quadraticCurveTo(84, -64, 104, -18);
  g.quadraticCurveTo(72, -14, 48, -6);
  g.moveTo(32, -24); g.quadraticCurveTo(78, -32, 92, 6);
  g.moveTo(32, -14); g.quadraticCurveTo(68, -14, 78, 22);
  g.stroke();

  // 尾矛尖與龍眼
  g.fillStyle = DS.crest2;
  g.beginPath(); g.moveTo(84, 52); g.lineTo(100, 38); g.lineTo(94, 58); g.lineTo(80, 62); g.closePath(); g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(-34, -58, 4.2, 0, Math.PI * 2); g.fill();
  g.restore();
  g.restore();
}

// 夕陽橘紫漸層天幕貼圖（無閃爍星芒）
function drawDuskSky(g, S) {
  const grad = g.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0.0, '#3a2b6b');
  grad.addColorStop(0.28, '#6e4286');
  grad.addColorStop(0.54, '#b55e82');
  grad.addColorStop(0.78, '#e38c68');
  grad.addColorStop(0.93, '#f2b27c');
  grad.addColorStop(1.0, '#d69084');
  g.fillStyle = grad; g.fillRect(0, 0, S, S);
  // 地平線柔和夕陽光暈（固定斜照方位，無閃爍）
  const sg = g.createRadialGradient(S * 0.72, S * 0.86, 4, S * 0.72, S * 0.86, S * 0.34);
  sg.addColorStop(0, 'rgba(255,232,184,0.68)');
  sg.addColorStop(0.45, 'rgba(255,168,108,0.34)');
  sg.addColorStop(1, 'rgba(255,140,95,0)');
  g.fillStyle = sg; g.fillRect(0, 0, S, S);
  // 淡紫桃紅薄暮雲帶
  const clouds = [[0.22, 0.56, 0.24, 0.045, 'rgba(130,72,148,0.22)'], [0.64, 0.66, 0.28, 0.04, 'rgba(255,176,128,0.24)'], [0.42, 0.44, 0.20, 0.035, 'rgba(165,92,152,0.18)']];
  clouds.forEach(([cx, cy, rx, ry, col]) => {
    g.fillStyle = col;
    g.beginPath(); g.ellipse(cx * S, cy * S, rx * S, ry * S, 0, 0, Math.PI * 2); g.fill();
  });
}

// 星空／星雲天幕貼圖（無閃爍星芒）
function drawSpaceBackdrop(g, S, R, opts) {
  const grad = g.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, opts.top);
  grad.addColorStop(0.55, opts.mid);
  grad.addColorStop(1, opts.bot);
  g.fillStyle = grad; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 14; i++) {
    const x = R() * S, y = R() * S, rad = S * (0.12 + R() * 0.22);
    const ng = g.createRadialGradient(x, y, 4, x, y, rad);
    ng.addColorStop(0, i % 2 ? opts.neb1 : opts.neb2);
    ng.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = ng; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < opts.stars; i++) {
    const x = R() * S, y = R() * S, r = 0.8 + R() * 1.9;
    g.fillStyle = i % 5 === 0 ? '#ffdca8' : i % 3 === 0 ? '#bfe4ff' : '#ffffff';
    g.globalAlpha = 0.35 + R() * 0.55;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
}

// ---------- 共用小型貼圖 ----------
function makeGoldPileTex(R) {
  return makeCanvasTex(256, (g, S) => {
    g.fillStyle = '#c48612'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 380; i++) {
      const x = R() * S, y = R() * S, r = 4.5 + R() * 5.5;
      g.fillStyle = i % 3 === 0 ? '#ffe052' : i % 3 === 1 ? '#f2b824' : '#d69516';
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(130,72,0,0.55)'; g.lineWidth = 1.2; g.stroke();
      g.fillStyle = 'rgba(255,250,200,0.45)';
      g.beginPath(); g.arc(x - r * 0.25, y - r * 0.25, r * 0.35, 0, Math.PI * 2); g.fill();
    }
    const gemCols = ['#ff3c68', '#3cd4ff', '#48eb7c', '#c868ff'];
    for (let i = 0; i < 24; i++) {
      const x = R() * S, y = R() * S;
      g.fillStyle = gemCols[i % gemCols.length];
      g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 5, y); g.lineTo(x, y + 6); g.lineTo(x - 5, y); g.closePath(); g.fill();
    }
  });
}

function makeVolcanoTex(lava1, lava2) {
  return makeCanvasTex(128, (g, S) => {
    g.fillStyle = '#383344'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#2f2a3a' : '#433d52';
      g.fillRect((i / 8) * S, 0, S / 8, S);
    }
    g.strokeStyle = lava1; g.lineWidth = 4; g.shadowColor = lava2; g.shadowBlur = 6;
    [22, 62, 102].forEach(x0 => {
      g.beginPath(); g.moveTo(x0, 0); g.lineTo(x0 + 8, 42); g.lineTo(x0 - 6, 86); g.lineTo(x0 + 4, 128); g.stroke();
    });
    g.strokeStyle = lava2; g.lineWidth = 1.8;
    [22, 62, 102].forEach(x0 => {
      g.beginPath(); g.moveTo(x0, 0); g.lineTo(x0 + 8, 42); g.lineTo(x0 - 6, 86); g.stroke();
    });
  });
}

function makeMushroomCapTex() {
  return makeCanvasTex(128, (g, S) => {
    g.fillStyle = '#f278a8'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#fff5f8';
    const pts = [[20, 30, 12], [64, 24, 14], [108, 34, 11], [40, 72, 13], [88, 76, 14], [14, 96, 10], [64, 106, 11]];
    pts.forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); });
  });
}

function makeLollipopTex() {
  return makeCanvasTex(128, (g, S) => {
    const cx = S / 2, cy = S / 2;
    g.fillStyle = '#fff6f8'; g.fillRect(0, 0, S, S);
    const cols = ['#ff7eb8', '#7ce6d4', '#ffe066', '#b89eff'];
    g.lineWidth = 10; g.lineCap = 'round';
    cols.forEach((c, idx) => {
      g.strokeStyle = c;
      g.beginPath();
      for (let i = 0; i <= 50; i++) {
        const t = i / 50, a = idx * Math.PI / 2 + t * Math.PI * 3.2, r = t * (S * 0.48);
        const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.stroke();
    });
  });
}

function makeCookieTex() {
  return makeCanvasTex(128, (g, S) => {
    g.fillStyle = '#d69c5a'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#c48645';
    g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#4e2e1d';
    [[34, 38, 10], [84, 34, 9], [60, 62, 11], [30, 82, 9], [86, 86, 10], [58, 98, 8], [96, 58, 7]].forEach(([x, y, r]) => {
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    });
  });
}

function makeIglooTex() {
  return makeCanvasTex(128, (g, S) => {
    g.fillStyle = '#e8f3fc'; g.fillRect(0, 0, S, S);
    g.strokeStyle = '#b4cde2'; g.lineWidth = 3;
    for (let row = 0; row < 6; row++) {
      const y = (row / 6) * S;
      g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke();
      const off = (row % 2) * 16;
      for (let x = off; x < S; x += 32) {
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + S / 6); g.stroke();
      }
    }
  });
}

function makeCrackedPillarTex(crackColor) {
  return makeCanvasTex(128, (g, S) => {
    g.fillStyle = '#3d3756'; g.fillRect(0, 0, S, S);
    g.fillStyle = '#322d48'; g.fillRect(0, 0, S, 18); g.fillRect(0, S - 18, S, 18);
    g.strokeStyle = crackColor; g.lineWidth = 4; g.shadowColor = crackColor; g.shadowBlur = 8;
    const paths = [
      [[24, 16], [36, 48], [26, 78], [44, 112]],
      [[88, 12], [74, 42], [96, 72], [80, 116]],
      [[36, 48], [62, 58], [74, 42]],
    ];
    paths.forEach(p => {
      g.beginPath();
      p.forEach(([x, y], i) => { if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); });
      g.stroke();
    });
  });
}

function makeAuroraTex(c1, c2, c3) {
  return makeCanvasTex(256, (g, S) => {
    const hg = g.createLinearGradient(0, 0, S, 0);
    hg.addColorStop(0, 'rgba(0,0,0,0)');
    hg.addColorStop(0.18, c1);
    hg.addColorStop(0.5, c2);
    hg.addColorStop(0.82, c3);
    hg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = hg; g.fillRect(0, 0, S, S);
    g.globalCompositeOperation = 'destination-in';
    const vg = g.createLinearGradient(0, 0, 0, S);
    vg.addColorStop(0, 'rgba(255,255,255,0)');
    vg.addColorStop(0.28, 'rgba(255,255,255,0.72)');
    vg.addColorStop(0.76, 'rgba(255,255,255,0.95)');
    vg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = vg; g.fillRect(0, 0, S, S);
    g.globalCompositeOperation = 'source-over';
  });
}

function makePlanetTex(c1, c2, c3) {
  return makeCanvasTex(256, (g, S) => {
    const gr = g.createLinearGradient(0, 0, 0, S);
    gr.addColorStop(0, c2); gr.addColorStop(0.32, c1); gr.addColorStop(0.55, c3);
    gr.addColorStop(0.78, c1); gr.addColorStop(1, c2);
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.12)' : 'rgba(20,5,15,0.16)';
      g.beginPath();
      g.ellipse(S * (0.2 + (i % 4) * 0.2), (i / 16) * S, S * 0.45, 7 + (i % 3) * 4, 0.06, 0, Math.PI * 2);
      g.fill();
    }
  });
}

function makeAccretionTex() {
  return makeCanvasTex(256, (g, S) => {
    const cx = S / 2, cy = S / 2;
    const gr = g.createRadialGradient(cx, cy, S * 0.16, cx, cy, S * 0.5);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(0.15, 'rgba(255,235,255,0.95)');
    gr.addColorStop(0.35, 'rgba(210,120,255,0.85)');
    gr.addColorStop(0.68, 'rgba(130,55,220,0.45)');
    gr.addColorStop(1, 'rgba(60,15,120,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(255,220,255,0.45)'; g.lineWidth = 3;
    for (let k = 0; k < 4; k++) {
      g.beginPath(); g.arc(cx, cy, S * (0.22 + k * 0.06), k * 0.8, k * 0.8 + Math.PI * 1.4); g.stroke();
    }
  });
}

// =========================================================
// 主建構函式
// =========================================================
export function buildWorld(scene, stage, ARENA, isBoss, opts = {}) {
  const challengeStar = opts && opts.challengeStar ? opts.challengeStar : 0;
  const isDragonArena = challengeStar >= 1 && challengeStar <= 3;
  const specialType = opts && opts.special ? opts.special : null;
  const isSpecialForest = Boolean(specialType) && !isDragonArena;

  const ch = Math.min(5, Math.ceil(stage / 24));
  const T = THEMES[ch - 1];
  const v = (stage - 1) % 24;
  const time = TIMES[Math.floor(v / 6)];
  const R = rng(stage * 7919 + 13 + challengeStar * 97);
  const rr = (a, b) => a + R() * (b - a);
  const root = new THREE.Group();
  const anim = [];
  const add = (o) => (root.add(o), o);

  // 輔助色調整（套用時段色調與星夜深藍微光）
  const decoTintCol = isDragonArena
    ? new THREE.Color(DRAGON_STARS[challengeStar].stoneTint)
    : new THREE.Color(time.decoTint);
  const tintHex = (hex, amt = 1) => new THREE.Color(hex).multiply(new THREE.Color('#ffffff').lerp(decoTintCol, amt));
  const lam = (c, o = {}) => new THREE.MeshLambertMaterial({
    color: tintHex(c, 0.85),
    emissive: isDragonArena ? '#000000' : time.nightEmissive,
    emissiveIntensity: isDragonArena ? 0 : time.nightEmissiveInt * 0.55,
    flatShading: true,
    ...o,
  });
  const rawLam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });
  const glow = (c, op = 0.85) => new THREE.MeshBasicMaterial({
    color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false,
  });

  // 場地外圍均勻環狀點位（嚴格在 ARENA 之外，不擋戰鬥區）
  const ringSpots = (n, r0, r1, phase = 0) => Array.from({ length: n }, (_, i) => {
    const a = phase + (i / n) * Math.PI * 2 + rr(-0.04, 0.04);
    const r = ARENA + rr(r0, r1);
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, a, r };
  });
  const inSpots = (n, r0, r1) => Array.from({ length: n }, () => {
    const a = rr(0, Math.PI * 2), r = rr(r0, r1);
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, a, r };
  });

  // ---------------------------------------------------------
  // 1. 天空、霧與時段／星龍參數
  // ---------------------------------------------------------
  let outSun, outHemi, outTint, pConf;

  if (isSpecialForest) {
    const scaleR = ARENA / 20;
    scene.background = new THREE.Color('#a6d8e4');
    scene.fog = new THREE.Fog(new THREE.Color('#bce0cc'), Math.round(46 * scaleR), Math.round(114 * scaleR));
    outSun = 2.48; outHemi = 2.42; outTint = '#fff7de';
    pConf = { color: '#fff288', size: 0.26, vy: 0.34, vx: 0.14, count: 165 };
  } else if (isDragonArena) {
    const DS = DRAGON_STARS[challengeStar];
    scene.background = new THREE.Color(DS.sky);
    scene.fog = new THREE.Fog(new THREE.Color(DS.fog), 54, 118);
    outSun = DS.sun; outHemi = DS.hemi; outTint = DS.tint;
    pConf = { color: DS.particle, size: 0.22, vy: 0.65, vx: 0.15, count: 140 };
  } else {
    const baseSky = new THREE.Color(T.sky);
    const targetSky = new THREE.Color(time.skyTarget);
    let skyMix = time.sky;
    if (ch === 5 && time.name === '早晨') {
      baseSky.set('#8f95de'); targetSky.set('#cad0ff'); skyMix = 0.5;
    } else if (ch === 5 && time.name === '正午') {
      baseSky.set('#627cd4'); targetSky.set('#9ec0ff'); skyMix = 0.42;
    } else if (ch === 5 && time.name === '黃昏') {
      baseSky.set('#5a3474'); targetSky.set('#c86870'); skyMix = 0.55;
    } else if (ch === 5 && time.name === '星夜') {
      baseSky.set('#18143b'); targetSky.set('#0c1234'); skyMix = 0.74;
    }
    const sky = baseSky.lerp(targetSky, skyMix);
    if (isBoss) sky.lerp(new THREE.Color('#5a3278'), 0.22);
    scene.background = sky;
    const fogCol = sky.clone().lerp(new THREE.Color(time.fogTarget), 0.35);
    scene.fog = new THREE.Fog(fogCol, ch === 5 ? 48 : 44, 114);
    outSun = time.sun; outHemi = time.hemi; outTint = time.tint;
    if (ch === 5 && time.name === '早晨') {
      outSun = 2.45; outHemi = 2.45;
    } else if (ch === 5 && time.name === '正午') {
      outSun = 2.65; outHemi = 2.55;
    }
    if (time.isDusk) {
      // 低角度夕陽斜照：側照立體物件帶暖光，平地只吃極淡斜光不變鮮橘
      const sunsetLow = add(new THREE.DirectionalLight('#ff944d', 0.95));
      sunsetLow.position.set(22, 5.2, -10);
    }
    pConf = T.particle;
  }

  // ---------------------------------------------------------
  // 2. 地面建構
  // ---------------------------------------------------------
  const isFloatingPlatform = !isSpecialForest && (isDragonArena || T.deco === 'star');

  if (isSpecialForest) {
    const outerTex = makeCanvasTex(512, (g, S) => {
      g.fillStyle = '#6db34a'; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 600; i++) {
        g.fillStyle = i % 3 === 0 ? '#5fa33f' : i % 3 === 1 ? '#7ec458' : '#569438';
        g.globalAlpha = 0.35 + R() * 0.42;
        g.beginPath(); g.arc(R() * S, R() * S, 6 + R() * 20, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
    }, 10);
    const ground = add(new THREE.Mesh(
      new THREE.CircleGeometry(Math.max(90, ARENA * 2.8), 48),
      new THREE.MeshLambertMaterial({ map: outerTex, color: '#ffffff' })
    ));
    ground.rotation.x = -Math.PI / 2;

    const arenaTex = makeCanvasTex(1024, (g, S) => drawSpecialForestArena(g, S, R, specialType));
    const arenaDisc = add(new THREE.Mesh(
      new THREE.CircleGeometry(ARENA + 4.5, 56),
      new THREE.MeshLambertMaterial({ map: arenaTex, color: '#ffffff' })
    ));
    arenaDisc.rotation.x = -Math.PI / 2;
    arenaDisc.position.y = 0.015;
  } else if (isDragonArena) {
    const DS = DRAGON_STARS[challengeStar];
    const arenaTex = makeCanvasTex(1024, (g, S) => drawDragonArena(g, S, R, DS));
    const disc = add(new THREE.Mesh(
      new THREE.CircleGeometry(ARENA + 4.0, 56),
      new THREE.MeshLambertMaterial({ map: arenaTex, color: '#ffffff' })
    ));
    disc.rotation.x = -Math.PI / 2;

    const cliffTex = makeCanvasTex(256, (g, S) => {
      g.fillStyle = '#322f3c'; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 16; i++) {
        g.fillStyle = i % 2 ? '#292633' : '#3d394a';
        g.fillRect((i / 16) * S, 0, S / 16, S);
      }
      g.strokeStyle = DS.lava1; g.lineWidth = 5; g.shadowColor = DS.lava2; g.shadowBlur = 8;
      for (let i = 0; i < 6; i++) {
        const x = (i + 0.5) * (S / 6);
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 6, S * 0.45); g.lineTo(x - 5, S * 0.9); g.stroke();
      }
    }, 4);
    const cliff = add(new THREE.Mesh(
      new THREE.CylinderGeometry(ARENA + 3.95, ARENA + 1.2, 12, 32, 1, true),
      new THREE.MeshLambertMaterial({ map: cliffTex, flatShading: true })
    ));
    cliff.position.y = -6.02;

    const spaceTex = makeCanvasTex(512, (g, S) => drawSpaceBackdrop(g, S, R, {
      top: DS.sky, mid: DS.fog, bot: '#090614',
      neb1: DS.nebula1, neb2: DS.nebula2, stars: 260,
    }));
    const voidFloor = add(new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180),
      new THREE.MeshBasicMaterial({ map: spaceTex, fog: false })
    ));
    voidFloor.rotation.x = -Math.PI / 2; voidFloor.position.y = -18;
    const voidDome = add(new THREE.Mesh(
      new THREE.SphereGeometry(95, 24, 14),
      new THREE.MeshBasicMaterial({ map: spaceTex, side: THREE.BackSide, fog: false })
    ));
    voidDome.position.y = -5;
  } else if (T.deco === 'star') {
    const arenaTex = makeCanvasTex(1024, (g, S) => drawFortressArena(g, S, R));
    const arenaColor = time.name === '早晨' ? '#dcd6fa'
      : time.name === '正午' ? '#c8dafc'
      : time.name === '黃昏' ? '#e2c6d4'
      : '#8ea2e0';
    const disc = add(new THREE.Mesh(
      new THREE.CircleGeometry(ARENA + 3.6, 56),
      new THREE.MeshLambertMaterial({
        map: arenaTex, color: arenaColor,
        emissive: time.isNight ? '#152052' : '#000000',
        emissiveIntensity: time.isNight ? 0.3 : 0,
      })
    ));
    disc.rotation.x = -Math.PI / 2;

    const runeGlowTex = makeCanvasTex(512, (g, S) => {
      const cx = S / 2, cy = S / 2;
      g.clearRect(0, 0, S, S);
      [0.165, 0.35].forEach(rf => {
        const lg = g.createLinearGradient(0, cy, S, cy);
        lg.addColorStop(0, 'rgba(84,228,255,0.65)');
        lg.addColorStop(0.5, 'rgba(180,210,255,0.4)');
        lg.addColorStop(1, 'rgba(255,216,102,0.65)');
        g.strokeStyle = lg; g.lineWidth = 7;
        g.beginPath(); g.arc(cx, cy, S * rf, 0, Math.PI * 2); g.stroke();
      });
    });
    const runeOverlay = add(new THREE.Mesh(
      new THREE.CircleGeometry(ARENA + 1.5, 48),
      new THREE.MeshBasicMaterial({
        map: runeGlowTex, transparent: true, opacity: time.isNight ? 0.55 : 0.35,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    ));
    runeOverlay.rotation.x = -Math.PI / 2; runeOverlay.position.y = 0.025;
    anim.push((t) => { runeOverlay.rotation.z = t * 0.04; });

    const baseWall = add(new THREE.Mesh(
      new THREE.CylinderGeometry(ARENA + 3.55, ARENA + 2.4, 14, 32, 1, true),
      lam('#564e78')
    ));
    baseWall.position.y = -7.02;

    const spaceOpts = time.name === '早晨'
      ? { top: '#949ee6', mid: '#b0b4f2', bot: '#7a80cc', neb1: 'rgba(255,222,242,0.30)', neb2: 'rgba(175,222,255,0.30)', stars: 75 }
      : time.name === '正午'
      ? { top: '#5878d4', mid: '#80a2eb', bot: '#4c66b8', neb1: 'rgba(165,225,255,0.28)', neb2: 'rgba(210,198,255,0.25)', stars: 65 }
      : time.name === '黃昏'
      ? { top: '#432264', mid: '#a84e74', bot: '#d47e5a', neb1: 'rgba(255,152,96,0.34)', neb2: 'rgba(150,72,188,0.34)', stars: 120 }
      : { top: '#0b0b28', mid: '#1a184e', bot: '#09091f', neb1: 'rgba(135,65,215,0.36)', neb2: 'rgba(55,135,235,0.30)', stars: 260 };
    const spaceTex = makeCanvasTex(512, (g, S) => drawSpaceBackdrop(g, S, R, spaceOpts));
    const voidFloor = add(new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180),
      new THREE.MeshBasicMaterial({ map: spaceTex, fog: false })
    ));
    voidFloor.rotation.x = -Math.PI / 2; voidFloor.position.y = -18;
    const voidDome = add(new THREE.Mesh(
      new THREE.SphereGeometry(95, 24, 14),
      new THREE.MeshBasicMaterial({ map: spaceTex, side: THREE.BackSide, fog: false })
    ));
    voidDome.position.y = -5;
  } else {
    // 1～4 章：外圍無縫大地＋中央 1024×1024 精細空地貼圖
    const outerTex = makeCanvasTex(512, (g, S) => {
      g.fillStyle = T.ground[0]; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 650; i++) {
        g.fillStyle = T.ground[1 + (i % 3)];
        g.globalAlpha = 0.35 + R() * 0.45;
        g.beginPath(); g.arc(R() * S, R() * S, 6 + R() * 20, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
    }, 10);
    const ground = add(new THREE.Mesh(
      new THREE.CircleGeometry(88, 48),
      new THREE.MeshLambertMaterial({
        map: outerTex, color: time.groundTint,
        emissive: time.nightEmissive, emissiveIntensity: time.nightEmissiveInt * 0.65,
      })
    ));
    ground.rotation.x = -Math.PI / 2;

    const arenaTex = makeCanvasTex(1024, (g, S) => {
      if (T.deco === 'meadow') drawMeadowArena(g, S, R);
      else if (T.deco === 'candy') drawCandyArena(g, S, R);
      else if (T.deco === 'salt') drawDesertArena(g, S, R);
      else drawSnowArena(g, S, R);
    });
    const arenaDisc = add(new THREE.Mesh(
      new THREE.CircleGeometry(ARENA + 4.5, 56),
      new THREE.MeshLambertMaterial({
        map: arenaTex, color: time.arenaTint,
        emissive: time.nightEmissive, emissiveIntensity: time.nightEmissiveInt,
      })
    ));
    arenaDisc.rotation.x = -Math.PI / 2;
    arenaDisc.position.y = 0.015;

    // 星夜加上柔和星空穹頂；黃昏加上橘紫漸層夕陽穹頂（無閃爍星芒）
    if (time.isNight) {
      const nightSkyTex = makeCanvasTex(512, (g, S) => drawSpaceBackdrop(g, S, R, {
        top: '#081136', mid: '#122156', bot: '#1b2f6c',
        neb1: 'rgba(70,120,235,0.22)', neb2: 'rgba(110,80,210,0.18)', stars: 220,
      }));
      const dome = add(new THREE.Mesh(
        new THREE.SphereGeometry(96, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
        new THREE.MeshBasicMaterial({ map: nightSkyTex, side: THREE.BackSide, fog: false })
      ));
      dome.position.y = -2;
    } else if (time.isDusk) {
      const duskSkyTex = makeCanvasTex(256, (g, S) => drawDuskSky(g, S));
      const dome = add(new THREE.Mesh(
        new THREE.SphereGeometry(96, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
        new THREE.MeshBasicMaterial({ map: duskSkyTex, side: THREE.BackSide, fog: false })
      ));
      dome.position.y = -4;
    }
  }

  // 共用掛燈木柱建構（微光草原＆雪絨高地，可掛載至指定容器作備用造型）
  function buildLanternPosts(spots, woodCol, snowCap = false, target = null) {
    const put = (o) => target ? (target.add(o), o) : add(o);
    const poles = [], arms = [], globes = [], halos = [], caps = [];
    spots.forEach(p => {
      const inward = Math.atan2(-p.x, -p.z);
      const ax = p.x + Math.sin(inward) * 0.65, az = p.z + Math.cos(inward) * 0.65;
      poles.push({ x: p.x, y: 1.5, z: p.z, sx: 1, sy: 1, sz: 1 });
      arms.push({ x: p.x + Math.sin(inward) * 0.35, y: 2.88, z: p.z + Math.cos(inward) * 0.35, ry: inward, sx: 1, sy: 1, sz: 1 });
      globes.push({ x: ax, y: 2.52, z: az, s: 1 });
      halos.push({ x: ax, y: 2.52, z: az, s: 1 });
      if (snowCap) caps.push({ x: p.x, y: 3.05, z: p.z, s: 1 });
    });
    put(inst(new THREE.BoxGeometry(0.22, 3.0, 0.22), lam(woodCol), poles));
    put(inst(new THREE.BoxGeometry(0.16, 0.16, 0.85), lam(woodCol), arms));
    put(inst(new THREE.BoxGeometry(0.32, 0.42, 0.32), new THREE.MeshBasicMaterial({ color: '#ffd978' }), globes));
    put(inst(new THREE.SphereGeometry(0.95, 8, 6), glow('#ffae38', 0.22 + time.lampGlow * 0.38), halos));
    if (snowCap) put(inst(new THREE.SphereGeometry(0.22, 6, 5), lam('#eef7ff'), caps));
  }

  // 共用弧形木圍籬建構（留出四方向通道口）
  function buildWoodenFence(count, rad, woodCol, withSnow = false) {
    const posts = [], rails = [], snows = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const mod90 = Math.abs(((a + Math.PI / 4) % (Math.PI / 2)) - Math.PI / 4);
      if (mod90 < 0.16) continue;
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      const tang = -a;
      posts.push({ x, y: 0.62, z, ry: tang, s: 1 });
      const nextA = ((i + 1) / count) * Math.PI * 2;
      const nextMod90 = Math.abs(((nextA + Math.PI / 4) % (Math.PI / 2)) - Math.PI / 4);
      if (nextMod90 >= 0.16) {
        const ma = (a + nextA) * 0.5;
        const mx = Math.cos(ma) * rad, mz = Math.sin(ma) * rad;
        const span = 2 * rad * Math.sin(Math.PI / count);
        const mTang = -ma;
        rails.push({ x: mx, y: 0.92, z: mz, ry: mTang, sx: 0.11, sy: 0.13, sz: span });
        rails.push({ x: mx, y: 0.46, z: mz, ry: mTang, sx: 0.11, sy: 0.13, sz: span });
        if (withSnow) snows.push({ x: mx, y: 1.03, z: mz, ry: mTang, sx: 0.14, sy: 0.09, sz: span });
      }
    }
    add(inst(new THREE.BoxGeometry(0.18, 1.24, 0.18), lam(woodCol), posts));
    add(inst(new THREE.BoxGeometry(1, 1, 1), lam(woodCol), rails));
    if (withSnow && snows.length) add(inst(new THREE.BoxGeometry(1, 1, 1), lam('#eef6ff'), snows));
  }

  // ---------------------------------------------------------
  // 3. 各章節與星龍挑戰場地裝飾（全在 ARENA 外，不擋戰鬥）
  // ---------------------------------------------------------
  const unsubs = [];
  const disposeSub = (grp) => {
    grp.traverse(o => {
      if (o.isInstancedMesh) o.dispose();
      if (o.geometry && !o.userData?.sharedGeo) o.geometry.dispose();
      if (o.material) {
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
          if (!m || m.userData?.sharedMat) return;
          if (m.map && m.map !== STAR_TEX && m.map !== SOFT_DOT_TEX && !m.userData?.sharedMap) m.map.dispose();
          m.dispose();
        });
      }
    });
  };
  const spriteTint = time.isNight ? '#8ca5e6' : time.isDusk ? '#f4d0bc' : time.decoTint;
  const spriteBrightTint = time.isNight ? '#d4e2ff' : '#ffffff';
  const spriteMounts = [];
  function addSpriteGroup(key, spots, opts, buildFallback, onMounted) {
    const host = add(new THREE.Group());
    let done = false;
    const mount = () => {
      if (done) return;
      let res = null;
      try { res = buildEnvInstanced(key, spots, opts); } catch (e) { console.warn('env prop', key, e); }   // 立體版；萬一失敗才用原本的立牌圖
      if (!res) res = makeEnvSpriteInstanced(key, spots, { color: spriteTint, ...opts });
      if (res) {
        while (host.children.length) { const ch = host.children[0]; host.remove(ch); disposeSub(ch); }
        host.add(res.group);
        if (onMounted) onMounted(host, res);
        done = true;
        return;
      }
      if (!host.children.length && buildFallback) buildFallback(host);
    };
    mount();
    if (!done) spriteMounts.push(mount);
    return host;
  }

  const envMounts = [];
  function addEnvInstGroup(key, items, buildFallback, onMounted) {
    const host = add(new THREE.Group());
    let done = false;
    const mount = () => {
      if (done) return;
      const em = getEnvMesh(key);
      if (em) {
        while (host.children.length) { const ch = host.children[0]; host.remove(ch); disposeSub(ch); }
        const im = inst(em.geometry, em.material, items);
        im.userData.sharedGeo = true;
        host.add(im);
        if (onMounted) onMounted(host, im);
        done = true;
        return;
      }
      if (!host.children.length && buildFallback) buildFallback(host);
    };
    mount();
    if (!done) envMounts.push(mount);
    return host;
  }
  function addEnvModelGroup(key, pos, rotY, scale, buildFallback) {
    const host = add(new THREE.Group());
    host.position.set(pos[0], pos[1], pos[2]);
    host.rotation.y = rotY || 0;
    host.scale.setScalar(scale || 1);
    let done = false;
    const mount = () => {
      if (done) return;
      const m = cloneEnvModel(key);
      if (m) {
        while (host.children.length) { const ch = host.children[0]; host.remove(ch); disposeSub(ch); }
        host.add(m);
        done = true;
        return;
      }
      if (!host.children.length && buildFallback) buildFallback(host);
    };
    mount();
    if (!done) envMounts.push(mount);
    return host;
  }
  if (!isSpecialForest && !isDragonArena) preloadEnvChapter(T.deco);

  if (isSpecialForest) {
    // ---- 特殊關卡共用：紫色與綠色樹林圍成的森林空地（stage_bg_forest.jpg） ----
    preloadSpecial3d();
    const scaleR = ARENA / 20;
    const spLam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });

    // 1) 石拱門（優先用 sp_arch.glb，未載入或失敗退回程式造型）
    const archHost = new THREE.Group();
    const archCfg = specialType === 'puzzle' ? [-11.2, -10.8, 0.55, 0.92]
      : specialType === 'escort' ? [-9.5, -13.5, 0.38, 0.95]
      : specialType === 'crystal' ? [0, -15.4, 0, 1.08]
      : [0, -16.8 * scaleR, 0, 1.05];
    archHost.position.set(archCfg[0], 0, archCfg[1]);
    archHost.rotation.y = archCfg[2];
    archHost.scale.setScalar(archCfg[3]);
    add(archHost);
    let archGlbDone = false;
    const mountArch = () => {
      const m = cloneSpecialModel('sp_arch');
      if (m) {
        while (archHost.children.length) { const ch = archHost.children[0]; archHost.remove(ch); disposeSub(ch); }
        archHost.add(m);
        archGlbDone = true;
        return;
      }
      if (archHost.children.length) return;
      const ag = new THREE.Group();
      const stoneM = spLam('#b8bac0');
      const stoneDarkM = spLam('#969aa3');
      const vineM = spLam('#58a448');
      [-2.35, 2.35].forEach(px => {
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.55, 1.25), stoneDarkM);
        base.position.set(px, 0.275, 0); ag.add(base);
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.96, 3.1, 0.96), stoneM);
        shaft.position.set(px, 2.05, 0); ag.add(shaft);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.36, 1.18), stoneDarkM);
        cap.position.set(px, 3.72, 0); ag.add(cap);
      });
      const archRing = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.48, 7, 16, Math.PI), stoneM);
      archRing.position.set(0, 3.72, 0); ag.add(archRing);
      const keyStone = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.15, 1.08), stoneDarkM);
      keyStone.position.set(0, 6.08, 0); ag.add(keyStone);
      [-3.85, 3.85].forEach((wx, wi) => {
        const w1 = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.15, 0.88), stoneM);
        w1.position.set(wx, 0.58, 0.08); ag.add(w1);
        const w2 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.72, 0.82), stoneDarkM);
        w2.position.set(wx + (wi ? 1.2 : -1.2), 0.36, 0.16); ag.add(w2);
      });
      [[-2.35, 1.7, 0.5], [-2.15, 2.8, 0.45], [2.35, 2.1, 0.5], [1.4, 5.5, 0.42], [-1.3, 5.6, 0.42]].forEach(([vx, vy, vz]) => {
        const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), vineM);
        leaf.position.set(vx, vy, vz); leaf.scale.set(1.2, 0.75, 0.7); ag.add(leaf);
      });
      archHost.add(ag);
    };
    mountArch();

    // 2) 刻紋石柱（優先用 sp_pillar.glb＋InstancedMesh，未載入或失敗退回程式造型）
    const pillarAngles = [-2.52, -2.02, -1.12, -0.62, 0.52, 2.62, 1.05, 2.10];
    const pilItems = [];
    const pilBases = [], pilShafts = [], pilCaps = [], pilVines = [];
    pillarAngles.forEach((a, i) => {
      if (specialType === 'puzzle' && (a > -2.3 && a < -0.85)) return;
      const r = (15.6 + (i % 2) * 1.3) * scaleR;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const isSouth = z > 10 * scaleR;
      const h = isSouth ? 2.0 : rr(2.5, 3.3);
      const tilt = (i % 3 === 0 ? 0.08 : i % 3 === 1 ? -0.07 : 0);
      const ry = -a + Math.PI / 2;
      pilItems.push({ x, y: 0, z, ry, rz: tilt, sx: 1.0, sy: h / 2.95, sz: 1.0 });
      pilBases.push({ x, y: 0.25, z, ry, sx: 1.15, sy: 0.5, sz: 1.15 });
      pilShafts.push({ x, y: h * 0.5 + 0.3, z, ry, rz: tilt, sx: 0.78, sy: h, sz: 0.78 });
      pilCaps.push({ x: x - Math.sin(tilt) * h * 0.45, y: h + 0.35, z, ry, rz: tilt, sx: 0.88, sy: 0.32, sz: 0.88 });
      pilVines.push({ x: x + Math.cos(a + 1.2) * 0.4, y: h * 0.55, z: z + Math.sin(a + 1.2) * 0.4, s: 0.38 });
    });
    const pilHost = new THREE.Group();
    add(pilHost);
    let pilGlbDone = false;
    const mountPillars = () => {
      const pm = getSpecialMesh('sp_pillar');
      if (pm) {
        while (pilHost.children.length) { const ch = pilHost.children[0]; pilHost.remove(ch); disposeSub(ch); }
        const im = inst(pm.geometry, pm.material, pilItems);
        im.userData.sharedGeo = true;
        pilHost.add(im);
        pilGlbDone = true;
        return;
      }
      if (pilHost.children.length) return;
      const pillarRuneTex = makeCanvasTex(256, (g, S) => {
        g.fillStyle = '#c0c3c9'; g.fillRect(0, 0, S, S);
        for (let i = 0; i < 60; i++) {
          g.fillStyle = i % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(95,98,108,0.10)';
          g.fillRect(((i * 53) % S), ((i * 89) % S), 18 + (i % 24), 10 + (i % 16));
        }
        g.strokeStyle = '#7e838e'; g.lineWidth = 8;
        g.strokeRect(22, 18, S - 44, S - 36);
        g.strokeStyle = '#9aa0ab'; g.lineWidth = 3;
        g.strokeRect(36, 32, S - 72, S - 64);
        g.strokeStyle = '#757a85'; g.lineWidth = 7;
        for (const cy of [S * 0.28, S * 0.52, S * 0.74]) {
          g.beginPath();
          g.moveTo(S / 2, cy - 26); g.lineTo(S / 2 + 26, cy); g.lineTo(S / 2, cy + 26); g.lineTo(S / 2 - 26, cy); g.closePath();
          g.stroke();
          g.beginPath(); g.arc(S / 2, cy, 6, 0, Math.PI * 2); g.stroke();
        }
        const mg = g.createLinearGradient(0, S * 0.78, 0, S);
        mg.addColorStop(0, 'rgba(92,158,72,0)');
        mg.addColorStop(1, 'rgba(84,148,66,0.42)');
        g.fillStyle = mg; g.fillRect(0, S * 0.78, S, S * 0.22);
      });
      pilHost.add(inst(new THREE.BoxGeometry(1, 1, 1), spLam('#969aa4'), pilBases));
      pilHost.add(inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ map: pillarRuneTex, flatShading: true }), pilShafts));
      pilHost.add(inst(new THREE.BoxGeometry(1, 1, 1), spLam('#a4a8b0'), pilCaps));
      pilHost.add(inst(new THREE.DodecahedronGeometry(1, 0), spLam('#58a846'), pilVines));
    };
    mountPillars();

    // 3) 短段木柵欄（優先用 sp_fence.glb＋InstancedMesh，未載入或失敗退回程式造型）
    const fenceSegs = [
      { a: -2.26, n: 3 }, { a: -0.88, n: 3 }, { a: 2.38, n: 3 }, { a: 0.76, n: 3 },
      { a: 1.92, n: 2 }, { a: 1.22, n: 2 },
    ];
    const fenceItems = fenceSegs.map(seg => {
      const r = 15.8 * scaleR;
      return { x: Math.cos(seg.a) * r, y: 0, z: Math.sin(seg.a) * r, ry: -seg.a + Math.PI / 2, sx: seg.n === 2 ? 0.68 : 1.0, sy: 1.0, sz: 1.0 };
    });
    const fenceHost = new THREE.Group();
    add(fenceHost);
    let fenceGlbDone = false;
    const mountFences = () => {
      const fm = getSpecialMesh('sp_fence');
      if (fm) {
        while (fenceHost.children.length) { const ch = fenceHost.children[0]; fenceHost.remove(ch); disposeSub(ch); }
        const im = inst(fm.geometry, fm.material, fenceItems);
        im.userData.sharedGeo = true;
        fenceHost.add(im);
        fenceGlbDone = true;
        return;
      }
      if (fenceHost.children.length) return;
      const fPosts = [], fRails = [];
      fenceSegs.forEach(seg => {
        const r = 15.8 * scaleR;
        for (let k = 0; k < seg.n; k++) {
          const a = seg.a + (k - (seg.n - 1) / 2) * 0.085;
          const x = Math.cos(a) * r, z = Math.sin(a) * r;
          fPosts.push({ x, y: 0.58, z, ry: -a, s: 1 });
          if (k < seg.n - 1) {
            const a2 = seg.a + (k + 1 - (seg.n - 1) / 2) * 0.085;
            const ma = (a + a2) * 0.5;
            const mx = Math.cos(ma) * r, mz = Math.sin(ma) * r;
            const span = Math.hypot(Math.cos(a2) * r - x, Math.sin(a2) * r - z);
            fRails.push({ x: mx, y: 0.85, z: mz, ry: -ma, sx: 0.12, sy: 0.14, sz: span });
            fRails.push({ x: mx, y: 0.44, z: mz, ry: -ma, sx: 0.12, sy: 0.14, sz: span });
          }
        }
      });
      fenceHost.add(inst(new THREE.BoxGeometry(0.20, 1.18, 0.20), spLam('#966338'), fPosts));
      fenceHost.add(inst(new THREE.BoxGeometry(1, 1, 1), spLam('#a87242'), fRails));
    };
    mountFences();

    // 4) 紫色與綠色奇幻森林樹群（優先使用 sp_tree_purple / sp_tree_green GLB＋InstancedMesh，未載入或失敗退回程式樹群）
    const purpTreeItems = [], grnTreeItems = [];
    const trunks = [], purp1 = [], purp2 = [], grn1 = [], grn2 = [];
    const treeCount = scaleR > 1.3 ? 84 : 58;
    for (let i = 0; i < treeCount; i++) {
      const a = (i / treeCount) * Math.PI * 2 + rr(-0.04, 0.04);
      const isSouth = Math.sin(a) > 0.62;
      const isNorthGate = Math.abs(a + Math.PI / 2) < 0.20 || Math.abs(a - Math.PI * 1.5) < 0.20;
      const r = (isSouth ? rr(21.5, 29.0) : (isNorthGate ? rr(21.5, 28.5) : rr(17.2, 26.5))) * scaleR;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const sc = isSouth ? rr(0.85, 1.15) : rr(1.1, 1.65);
      const ry = R() * Math.PI * 2;
      const isPurple = (i % 5 !== 1 && i % 5 !== 3) || Math.abs(Math.cos(a)) > 0.68;
      (isPurple ? purpTreeItems : grnTreeItems).push({ x, y: 0, z, sx: sc * 1.04, sy: sc * 1.06, sz: sc * 1.04, ry });
      trunks.push({ x, y: 1.45 * sc, z, sx: 0.95 * sc, sy: 1.35 * sc, sz: 0.95 * sc, ry });
      const c1 = isPurple ? purp1 : grn1;
      const c2 = isPurple ? purp2 : grn2;
      c1.push({ x, y: 3.35 * sc, z, s: 1.42 * sc, rx: R() * 3, ry: R() * 3 });
      c2.push({ x: x + rr(-0.65, 0.65) * sc, y: 4.15 * sc, z: z + rr(-0.55, 0.55) * sc, s: 1.05 * sc, rx: R() * 3, ry: R() * 3 });
      c1.push({ x: x + rr(-0.75, 0.75) * sc, y: 2.95 * sc, z: z + rr(-0.65, 0.65) * sc, s: 0.98 * sc, rx: R() * 3, ry: R() * 3 });
    }
    const treeHost = new THREE.Group();
    add(treeHost);
    let treeGlbDone = false;
    const mountTrees = () => {
      const pm = getSpecialMesh('sp_tree_purple');
      const gm = getSpecialMesh('sp_tree_green');
      if (pm && gm) {
        while (treeHost.children.length) { const ch = treeHost.children[0]; treeHost.remove(ch); disposeSub(ch); }
        const imP = inst(pm.geometry, pm.material, purpTreeItems);
        const imG = inst(gm.geometry, gm.material, grnTreeItems);
        imP.userData.sharedGeo = true;
        imG.userData.sharedGeo = true;
        treeHost.add(imP, imG);
        treeGlbDone = true;
        return;
      }
      if (treeHost.children.length) return;
      treeHost.add(inst(new THREE.CylinderGeometry(0.28, 0.48, 2.3, 7), spLam('#7c5234'), trunks));
      treeHost.add(inst(new THREE.IcosahedronGeometry(1.15, 1), spLam('#b27cd8'), purp1));
      treeHost.add(inst(new THREE.IcosahedronGeometry(1.05, 1), spLam('#cc9cf0'), purp2));
      treeHost.add(inst(new THREE.IcosahedronGeometry(1.15, 1), spLam('#58ab4c'), grn1));
      treeHost.add(inst(new THREE.IcosahedronGeometry(1.05, 1), spLam('#78c75e'), grn2));
    };
    mountTrees();

    unsubs.push(onSpecialGlbReady(() => {
      if (!archGlbDone) mountArch();
      if (!pilGlbDone) mountPillars();
      if (!fenceGlbDone) mountFences();
      if (!treeGlbDone) mountTrees();
    }));

    // 林緣紫色與綠色低矮灌木叢＋苔蘚石塊
    const bushPurp = [], bushGrn = [];
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2 + rr(-0.06, 0.06);
      const r = rr(16.0, 19.5) * scaleR;
      const item = { x: Math.cos(a) * r, y: 0.45, z: Math.sin(a) * r, sx: rr(1.0, 1.55), sy: rr(0.68, 1.0), sz: rr(1.0, 1.55), ry: R() * 3 };
      if (i % 2 === 0) bushPurp.push(item); else bushGrn.push(item);
    }
    add(inst(new THREE.IcosahedronGeometry(0.75, 1), spLam('#a872d2'), bushPurp));
    add(inst(new THREE.IcosahedronGeometry(0.75, 1), spLam('#4e9842'), bushGrn));

    const rockSpots = ringSpots(16, -3.6 * scaleR, 0.5 * scaleR, 0.25);
    add(inst(new THREE.DodecahedronGeometry(0.85, 0), spLam('#9ca4ac'), rockSpots.map(p => ({ x: p.x, y: 0.36, z: p.z, sx: rr(0.85, 1.4), sy: rr(0.6, 0.95), sz: rr(0.85, 1.35), ry: R() * 3 }))));
    add(inst(new THREE.DodecahedronGeometry(0.62, 0), spLam('#64ae48'), rockSpots.map(p => ({ x: p.x, y: 0.68, z: p.z, sx: rr(0.75, 1.15), sy: 0.34, sz: rr(0.75, 1.15), ry: R() * 3 }))));

    // 5) 彩色小蘑菇（紫、藍、橘紅、粉紅小圓菇，成對長在草緣與木柵欄旁）
    const mushStems = [], mushByCol = { '#a86ee8': [], '#5ec2f5': [], '#ef7c52': [], '#f282be': [] };
    const mushCols = Object.keys(mushByCol);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + rr(-0.08, 0.08);
      const r = rr(13.8, 17.5) * scaleR;
      const bx = Math.cos(a) * r, bz = Math.sin(a) * r;
      const col = mushCols[i % mushCols.length];
      const cnt = (i % 2) + 1;
      for (let k = 0; k < cnt; k++) {
        const sc = k === 0 ? rr(0.72, 1.05) : rr(0.48, 0.68);
        const mx = bx + k * rr(-0.55, 0.55), mz = bz + k * rr(-0.55, 0.55);
        mushStems.push({ x: mx, y: 0.24 * sc, z: mz, sx: 0.85 * sc, sy: sc, sz: 0.85 * sc });
        mushByCol[col].push({ x: mx, y: 0.46 * sc, z: mz, sx: sc, sy: 0.72 * sc, sz: sc });
      }
    }
    add(inst(new THREE.CylinderGeometry(0.11, 0.16, 0.48, 7), spLam('#f7eedc'), mushStems));
    const mushSpotTex = makeCanvasTex(128, (g, S) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, S, S);
      g.fillStyle = 'rgba(255,255,255,0.98)';
      const dots = [[24, 34, 9], [68, 28, 10], [108, 40, 8], [44, 62, 9], [92, 66, 9], [16, 72, 7]];
      g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, S, S);
      g.fillStyle = '#ffffff';
      dots.forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); });
    });
    mushCols.forEach(col => {
      add(inst(new THREE.SphereGeometry(0.38, 9, 7, 0, Math.PI * 2, 0, Math.PI * 0.58), new THREE.MeshLambertMaterial({ color: col, map: mushSpotTex, flatShading: true }), mushByCol[col]));
    });

    // 6) 彩色小花（黃、粉、天藍、白小花叢點綴空地周圍）
    ['#ffe052', '#ff8ec8', '#74d4ff', '#fffdf4'].forEach(col => {
      const fl = inSpots(42, 11.5 * scaleR, 18.2 * scaleR).map(p => ({ x: p.x, y: 0.12, z: p.z, s: rr(0.85, 1.38) }));
      add(inst(new THREE.SphereGeometry(0.14, 6, 5), spLam(col, { emissive: col, emissiveIntensity: 0.18 }), fl));
    });

    // 7) 遠景柔和翠綠山丘
    const hills = ringSpots(16, 12, 22, 0.2);
    add(inst(new THREE.ConeGeometry(9.0, 6.2, 7), spLam('#7cb868'), hills.map(p => ({ x: p.x, y: 2.0, z: p.z, sx: rr(1.0, 1.8), sy: rr(0.65, 1.25), sz: rr(1.0, 1.6), ry: R() * 3 }))));
  } else if (isDragonArena) {
    const DS = DRAGON_STARS[challengeStar];

    // 1) 外圍巨大自然彎曲龍角（上／左／右整圈均勻分布，下方鏡頭正前留空不遮戰鬥圈）
    const hornGeo = makeCurvedHornGeo(6.4, 0.78, 2.5, 10, 7);
    const hornSpecs = [
      // 上方（北）
      { a: -2.06, sc: 1.18 }, { a: -1.78, sc: 0.98 }, { a: -1.36, sc: 0.98 }, { a: -1.08, sc: 1.18 },
      // 左側（西）從左上到左下均勻延伸
      { a: -2.44, sc: 1.12 }, { a: -2.82, sc: 1.04 }, { a: 3.04, sc: 0.96 }, { a: 2.66, sc: 0.94 }, { a: 2.34, sc: 0.76 },
      // 右側（東）從右上到右下均勻延伸
      { a: -0.70, sc: 1.12 }, { a: -0.32, sc: 1.04 }, { a: 0.10, sc: 0.96 }, { a: 0.48, sc: 0.94 }, { a: 0.80, sc: 0.76 },
    ];
    const horns = hornSpecs.map((sp, hi) => {
      const a = sp.a + rr(-0.03, 0.03);
      const r = ARENA + 2.35 + (hi % 2) * 0.62;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const inward = Math.atan2(-x, -z);
      const sc = sp.sc * rr(0.95, 1.05);
      return { x, y: -0.2, z, ry: inward, sx: sc, sy: sc, sz: sc };
    });
    add(inst(hornGeo, rawLam('#e2d4b5'), horns));

    // 2) 龍骨肋骨拱（西北、東北、正西、正東四組弧形彎骨拱門，左右兩側錯開金幣堆更醒目）
    const ribGeo = makeCurvedHornGeo(4.6, 0.30, 2.5, 8, 6);
    const ribs = [], spines = [];
    const ribArcs = [
      { centerA: -2.20, half: 3, step: 0.068, sc: 1.04 },
      { centerA: -0.94, half: 3, step: 0.068, sc: 1.04 },
      { centerA: -3.08, half: 3, step: 0.066, sc: 1.02 },
      { centerA: -0.06, half: 3, step: 0.066, sc: 1.02 },
    ];
    ribArcs.forEach(arc => {
      for (let k = -arc.half; k <= arc.half; k++) {
        const a = arc.centerA + k * arc.step;
        const r = ARENA + 2.48;
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        const inward = Math.atan2(-x, -z);
        const hMul = arc.sc * (1.06 - Math.abs(k) * 0.09);
        spines.push({ x, y: 0.42, z, sx: 0.56, sy: 0.42, sz: 0.70, ry: inward });
        ribs.push({ x, y: 0.15, z, ry: inward, sx: hMul, sy: hMul, sz: hMul });
      }
    });
    add(inst(new THREE.BoxGeometry(1, 1, 1), rawLam('#d4c5a6'), spines));
    add(inst(ribGeo, rawLam('#ebe0c6'), ribs));

    // 3) 金幣寶藏堆（整圈 360° 均勻分布：上方＋左右兩側完整寶堆／寶箱／斷劍／盾牌，下方近處為低矮金幣堆不擋戰鬥圈）
    const hoardSpecs = [
      // 上方（北）
      { a: -2.36, chest: true, sword: true, shield: true, low: false },
      { a: -1.92, chest: false, sword: true, shield: true, low: false },
      { a: -1.22, chest: false, sword: true, shield: true, low: false },
      { a: -0.78, chest: true, sword: true, shield: true, low: false },
      // 左側（西）
      { a: -2.84, chest: true, sword: true, shield: true, low: false },
      { a: 2.86, chest: false, sword: true, shield: true, low: false },
      { a: 2.34, chest: true, sword: true, shield: true, low: false },
      // 右側（東）
      { a: -0.30, chest: true, sword: true, shield: true, low: false },
      { a: 0.28, chest: false, sword: true, shield: true, low: false },
      { a: 0.80, chest: true, sword: true, shield: true, low: false },
      // 下方近處（南，低矮不遮戰鬥圈）
      { a: 1.16, chest: true, sword: false, shield: false, low: true },
      { a: 1.57, chest: false, sword: false, shield: false, low: true },
      { a: 1.98, chest: true, sword: false, shield: false, low: true },
    ];
    const goldTex = makeGoldPileTex(R);
    const goldMat = new THREE.MeshLambertMaterial({ map: goldTex, emissive: '#6e4500', emissiveIntensity: 0.25 });
    const mounds = [], coins = [], gemsR = [], gemsB = [], gemsG = [], chests = [], chestLids = [], chestTrims = [];
    const swordBlades = [], swordHilts = [], shields = [], shieldBosses = [];
    hoardSpecs.forEach((hs, idx) => {
      const a = hs.a;
      const r = hs.low ? ARENA + 1.92 : ARENA + 1.42 + (idx % 2) * 0.42;
      const hx = Math.cos(a) * r, hz = Math.sin(a) * r;
      const inward = Math.atan2(-hx, -hz);
      const sc = hs.low ? 0.92 : 1.05 + (idx % 3) * 0.16;
      const yMul = hs.low ? 0.56 : 1.02;
      mounds.push({ x: hx, y: -0.05, z: hz, sx: 2.05 * sc, sy: yMul * sc, sz: 1.75 * sc, ry: a });
      mounds.push({ x: hx + rr(-0.85, 0.85), y: -0.05, z: hz + rr(-0.85, 0.85), sx: 1.3 * sc, sy: 0.62 * yMul * sc, sz: 1.2 * sc, ry: R() * 3 });
      for (let c = 0; c < 10; c++) {
        const ca = R() * Math.PI * 2, cd = rr(0.4, 2.35);
        coins.push({ x: hx + Math.cos(ca) * cd, y: 0.05 + (cd < 1.2 ? rr(0.20, 0.55) * yMul : 0), z: hz + Math.sin(ca) * cd, s: rr(0.20, 0.30) });
      }
      for (let g = 0; g < 4; g++) {
        const ga = R() * Math.PI * 2, gd = rr(0.3, 1.45);
        const item = { x: hx + Math.cos(ga) * gd, y: rr(0.34, 0.82) * yMul, z: hz + Math.sin(ga) * gd, s: rr(0.18, 0.27), rx: R(), ry: R() * 3 };
        if (g % 3 === 0) gemsR.push(item); else if (g % 3 === 1) gemsB.push(item); else gemsG.push(item);
      }
      if (hs.chest) {
        const cs = hs.low ? 0.78 : 1.06;
        const cOff = hs.low ? 0.45 : 1.15;
        const cr = hs.low ? ARENA + 2.38 : r + 0.35;
        const ca = a + (idx % 2 ? 0.06 : -0.06);
        const cx2 = Math.cos(ca) * cr + Math.cos(a + Math.PI / 2) * (hs.low ? 0.55 : cOff * 0.45);
        const cz2 = Math.sin(ca) * cr + Math.sin(a + Math.PI / 2) * (hs.low ? 0.55 : cOff * 0.45);
        const cIn = Math.atan2(-cx2, -cz2);
        chests.push({ x: cx2, y: 0.42 * cs, z: cz2, ry: cIn, s: cs });
        chestLids.push({ x: cx2, y: 0.86 * cs, z: cz2, ry: cIn, s: cs });
        chestTrims.push({ x: cx2, y: 0.54 * cs, z: cz2, ry: cIn, s: cs });
      }
      // 斷劍斜插在金幣堆上（幾何預傾，確保任何方位劍格與劍身緊密接合）
      if (hs.sword) {
        const sx = hx + Math.cos(a + 0.4) * 0.45, sz = hz + Math.sin(a + 0.4) * 0.45;
        const sRy = inward + ((idx % 2) ? 0.35 : -0.35);
        swordBlades.push({ x: sx, y: 0.35, z: sz, ry: sRy, s: 1.12 });
        swordHilts.push({ x: sx, y: 0.35, z: sz, ry: sRy, s: 1.12 });
      }
      // 盾牌直立斜靠在金幣堆前緣（幾何預立＋微傾，360° 皆清楚面向場內）
      if (hs.shield) {
        const shx = hx - Math.cos(a) * 1.05, shz = hz - Math.sin(a) * 1.05;
        const shIn = Math.atan2(-shx, -shz);
        shields.push({ x: shx, y: 0.58, z: shz, ry: shIn, s: 1.08 });
        shieldBosses.push({ x: shx, y: 0.58, z: shz, ry: shIn, s: 1.08 });
      }
    });
    // 預轉幾何（避免 Euler 順序影響多方位角度）
    const bladeGeo = new THREE.BoxGeometry(0.22, 1.95, 0.07);
    bladeGeo.translate(0, 0.98, 0); bladeGeo.rotateZ(-0.20);
    const hiltGeo = new THREE.BoxGeometry(0.84, 0.18, 0.18);
    hiltGeo.translate(0, 1.82, 0); hiltGeo.rotateZ(-0.20);
    const shieldGeo = new THREE.CylinderGeometry(0.72, 0.56, 0.18, 6);
    shieldGeo.rotateX(Math.PI / 2 - 0.24);
    const shieldBossGeo = new THREE.SphereGeometry(0.24, 7, 5);
    shieldBossGeo.translate(0, 0, 0.13); shieldBossGeo.rotateX(-0.24);
    const chestLidGeo = new THREE.CylinderGeometry(0.48, 0.48, 1.38, 7, 1, false, 0, Math.PI);
    chestLidGeo.rotateZ(Math.PI / 2);

    add(inst(new THREE.SphereGeometry(1, 11, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), goldMat, mounds));
    add(inst(new THREE.CylinderGeometry(1, 1, 0.25, 8), rawLam('#ffd84a', { emissive: '#805500', emissiveIntensity: 0.3 }), coins));
    add(inst(new THREE.OctahedronGeometry(1, 0), rawLam('#ff3c64', { emissive: '#ff1f4a', emissiveIntensity: 0.6 }), gemsR));
    add(inst(new THREE.OctahedronGeometry(1, 0), rawLam('#42d4ff', { emissive: '#1faaff', emissiveIntensity: 0.6 }), gemsB));
    add(inst(new THREE.OctahedronGeometry(1, 0), rawLam('#48eb7c', { emissive: '#22c458', emissiveIntensity: 0.55 }), gemsG));
    add(inst(new THREE.BoxGeometry(1.38, 0.84, 0.96), rawLam('#7c4b26'), chests));
    add(inst(chestLidGeo, rawLam('#8c562c'), chestLids));
    add(inst(new THREE.BoxGeometry(1.45, 0.20, 1.03), rawLam('#f0c238'), chestTrims));
    add(inst(bladeGeo, rawLam('#e2ecf7'), swordBlades));
    add(inst(hiltGeo, rawLam('#ffd24a'), swordHilts));
    add(inst(shieldGeo, rawLam('#9ba8be'), shields));
    add(inst(shieldBossGeo, rawLam('#f5c946'), shieldBosses));

    // 4) 火盆與斷裂石柱（整圈 10 座火盆含左右與下方近處矮火盆）
    const brazSpecs = [
      // 上方（北）
      { a: -1.74, low: false }, { a: -1.40, low: false },
      // 左上／右上
      { a: -2.60, low: false }, { a: -0.54, low: false },
      // 左側／右側
      { a: 3.10, low: false }, { a: 0.04, low: false },
      { a: 2.54, low: false }, { a: 0.60, low: false },
      // 下方近處（南，矮火盆不遮擋戰鬥圈）
      { a: 1.80, low: true }, { a: 1.34, low: true },
    ];
    const brazBase = [], brazFireO = [], brazFireI = [], pillars = [];
    brazSpecs.forEach((bs) => {
      const r = bs.low ? ARENA + 1.95 : ARENA + 1.15;
      const x = Math.cos(bs.a) * r, z = Math.sin(bs.a) * r;
      const hSc = bs.low ? 0.62 : 1.15;
      const fSc = bs.low ? 0.72 : 1.22;
      brazBase.push({ x, y: 0.62 * hSc, z, sx: bs.low ? 1.02 : 1.18, sy: hSc, sz: bs.low ? 1.02 : 1.18 });
      brazFireO.push({ x, y: 1.25 * hSc + 0.55 * fSc, z, s: fSc });
      brazFireI.push({ x, y: 1.25 * hSc + 0.42 * fSc, z, s: fSc * 0.60 });
    });
    const pillarSpecs = [
      { a: -2.04, h: 3.6 }, { a: -1.10, h: 3.8 },
      { a: -2.72, h: 3.2 }, { a: -0.42, h: 3.4 },
      { a: 2.68, h: 2.8 }, { a: 0.46, h: 2.9 },
      { a: 2.16, h: 1.55 }, { a: 0.98, h: 1.55 },
    ];
    pillarSpecs.forEach((ps) => {
      const pr = ARENA + 2.2;
      pillars.push({ x: Math.cos(ps.a) * pr, y: ps.h * 0.5, z: Math.sin(ps.a) * pr, sx: 0.86, sy: ps.h, sz: 0.86, ry: ps.a });
    });
    add(inst(new THREE.CylinderGeometry(0.76, 0.52, 1.38, 7), rawLam('#474258'), brazBase));
    const fireOuterMesh = add(inst(new THREE.ConeGeometry(0.66, 1.65, 7), glow(DS.fireOuter, 0.90), brazFireO));
    const fireInnerMesh = add(inst(new THREE.ConeGeometry(0.44, 1.18, 6), glow(DS.fireInner, 0.96), brazFireI));
    anim.push((t) => {
      fireOuterMesh.scale.y = 0.94 + Math.sin(t * 6.5) * 0.1;
      fireInnerMesh.scale.y = 0.92 + Math.cos(t * 7.8) * 0.12;
    });
    add(inst(new THREE.CylinderGeometry(0.65, 0.78, 1, 6), rawLam('#5a546b'), pillars));

    // 5) 東西兩側小火山與整圈外緣碎石（下方碎石壓低不擋戰鬥圈）
    const volcTex = makeVolcanoTex(DS.lava1, DS.lava2);
    const volcSpots = [
      { x: Math.cos(-2.56) * (ARENA + 2.8), z: Math.sin(-2.56) * (ARENA + 2.8), s: 1.18 },
      { x: Math.cos(-0.58) * (ARENA + 2.8), z: Math.sin(-0.58) * (ARENA + 2.8), s: 1.15 },
    ];
    add(inst(new THREE.ConeGeometry(2.5, 4.5, 7), new THREE.MeshLambertMaterial({ map: volcTex, flatShading: true }), volcSpots.map(v => ({ x: v.x, y: 2.15, z: v.z, s: v.s }))));
    add(inst(new THREE.CylinderGeometry(0.75, 0.95, 0.35, 7), new THREE.MeshBasicMaterial({ color: DS.lava2 }), volcSpots.map(v => ({ x: v.x, y: 4.35 * v.s - 0.1, z: v.z, s: v.s }))));
    add(inst(new THREE.SphereGeometry(1.45, 8, 6), glow(DS.lava1, 0.62), volcSpots.map(v => ({ x: v.x, y: 4.7 * v.s, z: v.z, s: v.s }))));
    add(inst(new THREE.DodecahedronGeometry(1.25, 0), rawLam('#3a3548'), ringSpots(28, 2.0, 3.6, 0.1).map(p => {
      const aNorm = Math.atan2(p.z, p.x);
      const isSouth = aNorm > 0.85 && aNorm < 2.30;
      const sy = isSouth ? rr(0.42, 0.70) : rr(0.95, 1.95);
      return { x: p.x, y: isSouth ? 0.28 : 0.65, z: p.z, sx: rr(0.9, 1.45), sy, sz: rr(0.9, 1.4), ry: R() * 3 };
    })));

    // 6) 平台外漂浮碎石
    const astGeo = new THREE.DodecahedronGeometry(1.2, 0);
    const astMat = rawLam('#494358');
    const asts = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + rr(-0.1, 0.1);
      const r = ARENA + rr(6.5, 16.0);
      const m = add(new THREE.Mesh(astGeo, astMat));
      m.position.set(Math.cos(a) * r, rr(-5.2, 2.6), Math.sin(a) * r);
      m.scale.set(rr(0.6, 1.7), rr(0.5, 1.3), rr(0.6, 1.6));
      m.userData = { y0: m.position.y, ph: R() * 6.28, sp: rr(0.25, 0.65) };
      asts.push(m);
    }
    anim.push((t) => asts.forEach(m => {
      m.position.y = m.userData.y0 + Math.sin(t * m.userData.sp + m.userData.ph) * 0.45;
      m.rotation.y = t * 0.22 + m.userData.ph;
      m.rotation.x = t * 0.12 + m.userData.ph;
    }));

    // 7) 宇宙主體天象（★1 紅星球／★2 紫藍星球＋極光／★3 暗黑黑洞＋紫霧）
    if (DS.hasBlackHole) {
      const bhGroup = add(new THREE.Group());
      bhGroup.position.set(0, -1.6, -(ARENA + 16.5));
      bhGroup.add(new THREE.Mesh(
        new THREE.SphereGeometry(5.2, 24, 18),
        new THREE.MeshBasicMaterial({ color: '#040108', fog: false })
      ));
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(5.1, 7.6, 40),
        new THREE.MeshBasicMaterial({ color: '#d47cff', transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false })
      );
      halo.rotation.x = -0.35;
      bhGroup.add(halo);
      const accTex = makeAccretionTex();
      const acc = new THREE.Mesh(
        new THREE.PlaneGeometry(26, 26),
        new THREE.MeshBasicMaterial({ map: accTex, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false })
      );
      acc.rotation.set(-1.12, 0.15, 0.22);
      bhGroup.add(acc);
      anim.push((t) => { acc.rotation.z = 0.22 + t * 0.15; });

      const mistTex = makeAuroraTex('rgba(165,65,255,0.48)', 'rgba(215,120,255,0.52)', 'rgba(130,45,220,0.42)');
      const mistMat = new THREE.MeshBasicMaterial({ map: mistTex, transparent: true, opacity: 0.58, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false });
      const mist = add(new THREE.Mesh(new THREE.CylinderGeometry(ARENA + 5.2, ARENA + 5.2, 4.5, 32, 1, true), mistMat));
      mist.position.y = 1.6;
      anim.push((t) => { mist.rotation.y = t * 0.06; });
    } else {
      const pTex = makePlanetTex(DS.planetCol1, DS.planetCol2, DS.planetCol3);
      const planet = add(new THREE.Mesh(
        new THREE.SphereGeometry(8.5, 24, 18),
        new THREE.MeshBasicMaterial({ map: pTex, fog: false })
      ));
      planet.position.set(0, -3.0, -(ARENA + 17.5));
      planet.rotation.z = 0.28;
      const pGlow = add(new THREE.Mesh(
        new THREE.RingGeometry(8.4, 10.6, 36),
        new THREE.MeshBasicMaterial({ color: DS.planetCol3, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false })
      ));
      pGlow.position.copy(planet.position);
      pGlow.rotation.x = -0.45;
      anim.push((t) => { planet.rotation.y = t * 0.03; });

      if (DS.hasAurora) {
        const aurTex = makeAuroraTex('rgba(55,240,210,0.78)', 'rgba(90,210,255,0.72)', 'rgba(140,120,255,0.58)');
        const aurMat = new THREE.MeshBasicMaterial({ map: aurTex, transparent: true, opacity: 0.76, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false });
        [-12, 12].forEach((ox, idx) => {
          const rib = add(new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 7.5, 16, 1, true, -0.7, 1.4), aurMat));
          rib.position.set(ox, 0.5, -(ARENA + 12.5));
          rib.rotation.y = Math.PI + (idx ? -0.35 : 0.35);
          anim.push((t) => { rib.position.y = 0.5 + Math.sin(t * 0.7 + idx * 2) * 0.4; });
        });
      }
    }
  } else if (T.deco === 'meadow') {
    // ---- 第 1 章：微光草原 ----
    buildWoodenFence(44, ARENA + 0.85, '#8c5d38', false);
    const ch1Lanterns = [0.36, 1.18, 1.98, 2.78, 3.55, 4.35, 5.12, 5.88].map((a, idx) => ({
      x: Math.cos(a) * (ARENA + 0.8), z: Math.sin(a) * (ARENA + 0.8), h: 3.6, flip: idx % 2 === 1,
    }));
    addSpriteGroup(
      'env_ch1_lantern',
      ch1Lanterns,
      { color: spriteBrightTint, shadowScale: 0.42 },
      (host) => buildLanternPosts(ch1Lanterns, '#7a4e2e', false, host),
      (host) => {
        host.add(inst(new THREE.SphereGeometry(0.95, 8, 6), glow('#ffae38', 0.24 + time.lampGlow * 0.36),
          ch1Lanterns.map(p => ({ x: p.x + (p.flip ? -0.45 : 0.45), y: 2.35, z: p.z, s: 1 }))));
      }
    );
    // 草原石碑＋木箱乾草堆（去背立牌，載入中退回低調石柱／木箱）
    const steles = ringSpots(8, 1.4, 4.6, 0.22).map((p, i) => ({ x: p.x, z: p.z, h: rr(2.5, 3.3), flip: i % 2 === 1 }));
    addSpriteGroup('env_ch1_stele', steles, { shadowScale: 0.5 }, (host) => {
      host.add(inst(new THREE.BoxGeometry(0.9, 2.2, 0.45), lam('#9ea4ac'), steles.map(p => ({ x: p.x, y: 1.1, z: p.z, s: 1 }))));
    });
    const crates = ringSpots(8, 1.25, 3.9, 0.48).map((p, i) => ({ x: p.x, z: p.z, h: rr(1.75, 2.25), flip: i % 2 === 0 }));
    addSpriteGroup('env_ch1_crates', crates, { shadowScale: 0.48 }, (host) => {
      host.add(inst(new THREE.BoxGeometry(1.1, 0.9, 1.1), lam('#a67546'), crates.map(p => ({ x: p.x, y: 0.45, z: p.z, s: 1 }))));
    });

    const treeSpots = ringSpots(56, 2.2, 11.5);
    const roundTreeItems = [], blossomTreeItems = [];
    const trunks = [], greenC1 = [], greenC2 = [], pinkC1 = [], pinkC2 = [];
    treeSpots.forEach((t, i) => {
      const aNorm = Math.atan2(t.z, t.x);
      if (Math.abs(aNorm + Math.PI / 2) < 0.16 && t.r < ARENA + 6.2) return;
      const sc = rr(0.95, 1.42);
      const ry = R() * Math.PI * 2;
      const isPink = (i % 4 === 1) || (R() < 0.22);
      (isPink ? blossomTreeItems : roundTreeItems).push({ x: t.x, y: 0, z: t.z, sx: sc, sy: sc, sz: sc, ry });
      trunks.push({ x: t.x, y: 1.0 * sc, z: t.z, sx: sc, sy: sc, sz: sc });
      const dst1 = isPink ? pinkC1 : greenC1;
      const dst2 = isPink ? pinkC2 : greenC2;
      dst1.push({ x: t.x, y: 2.35 * sc, z: t.z, s: 1.25 * sc, rx: R() * 3, ry });
      dst2.push({ x: t.x + rr(-0.55, 0.55) * sc, y: 3.1 * sc, z: t.z + rr(-0.45, 0.45) * sc, s: 0.92 * sc, rx: R() * 3, ry });
      dst1.push({ x: t.x + rr(-0.6, 0.6) * sc, y: 2.15 * sc, z: t.z + rr(-0.5, 0.5) * sc, s: 0.85 * sc, rx: R() * 3, ry });
    });
    addEnvInstGroup('ch1_tree_round', roundTreeItems, (host) => {
      host.add(inst(new THREE.CylinderGeometry(0.24, 0.38, 2.0, 6), lam('#7e5232'), trunks.filter((_, idx) => idx < roundTreeItems.length)));
      host.add(inst(new THREE.IcosahedronGeometry(1.1, 1), lam('#63b046'), greenC1));
      host.add(inst(new THREE.IcosahedronGeometry(1.0, 1), lam('#7cc754'), greenC2));
    });
    addEnvInstGroup('ch1_tree_blossom', blossomTreeItems, (host) => {
      host.add(inst(new THREE.CylinderGeometry(0.24, 0.38, 2.0, 6), lam('#7e5232'), trunks.filter((_, idx) => idx >= roundTreeItems.length)));
      host.add(inst(new THREE.IcosahedronGeometry(1.05, 1), lam('#f59ebe'), pinkC1));
      host.add(inst(new THREE.IcosahedronGeometry(0.95, 1), lam('#fbc0d6'), pinkC2));
    });
    // 草原北緣風景木風車（ch1_windmill.glb）
    [[-1.82, ARENA + 3.6, 1.05], [-1.24, ARENA + 4.4, 0.92]].forEach(([wa, wr, wsc]) => {
      const wx = Math.cos(wa) * wr, wz = Math.sin(wa) * wr;
      addEnvModelGroup('ch1_windmill', [wx, 0, wz], Math.atan2(-wx, -wz) + 0.25, wsc, null);
    });

    const mossRocks = ringSpots(18, 0.6, 4.2, 0.15);
    add(inst(new THREE.DodecahedronGeometry(0.85, 0), lam('#97a0a8'), mossRocks.map(p => ({ x: p.x, y: 0.38, z: p.z, sx: rr(0.9, 1.5), sy: rr(0.65, 1.0), sz: rr(0.9, 1.4), ry: R() * 3 }))));
    add(inst(new THREE.DodecahedronGeometry(0.62, 0), lam('#69a844'), mossRocks.map(p => ({ x: p.x, y: 0.72, z: p.z, sx: rr(0.8, 1.2), sy: 0.35, sz: rr(0.8, 1.2), ry: R() * 3 }))));

    const bushes = ringSpots(28, 0.9, 3.8, 0.08);
    add(inst(new THREE.IcosahedronGeometry(0.65, 0), lam('#4e8e3a'), bushes.map(p => ({ x: p.x, y: 0.38, z: p.z, sx: rr(1.0, 1.5), sy: rr(0.65, 0.95), sz: rr(1.0, 1.5), ry: R() * 3 }))));

    // 蒲公英與草地小花（分佈在外圈草地帶，低矮不擋路）
    const dands = inSpots(24, ARENA - 4.2, ARENA + 3.2);
    add(inst(new THREE.CylinderGeometry(0.03, 0.04, 0.65, 5), lam('#74b55c'), dands.map(p => ({ x: p.x, y: 0.32, z: p.z, s: 1 }))));
    add(inst(new THREE.SphereGeometry(0.24, 8, 6), lam('#f6fbff'), dands.map(p => ({ x: p.x, y: 0.66, z: p.z, s: rr(0.85, 1.25) }))));
    ['#ffffff', '#ffe052', '#ff9ec2'].forEach(col => {
      add(inst(new THREE.SphereGeometry(0.12, 6, 4), lam(col), inSpots(55, ARENA - 5.2, ARENA + 4.5).map(p => ({ x: p.x, y: 0.09, z: p.z, s: rr(0.85, 1.35) }))));
    });

    const hills = ringSpots(18, 11, 22, 0.2);
    add(inst(new THREE.ConeGeometry(8.5, 6.2, 7), lam('#7eb85c'), hills.map(p => ({ x: p.x, y: 2.2, z: p.z, sx: rr(1.0, 1.8), sy: rr(0.65, 1.35), sz: rr(1.0, 1.6), ry: R() * 3 }))));
    const farMts = ringSpots(16, 26, 36, 0.1);
    add(inst(new THREE.ConeGeometry(13, 12, 6), lam('#8cb8a8'), farMts.map(p => ({ x: p.x, y: 4.5, z: p.z, sx: rr(1.1, 1.8), sy: rr(0.8, 1.4), sz: rr(1.1, 1.6), ry: R() * 3 }))));
  } else if (T.deco === 'candy') {
    // ---- 第 2 章：糖霜森林 ----
    const allCandyTrees = ringSpots(54, 2.2, 11.5);
    const pineTrees = [], iceCreamSpots = [];
    allCandyTrees.forEach((t, i) => {
      if (i % 3 === 0) iceCreamSpots.push({ x: t.x, z: t.z, h: rr(4.0, 5.4), flip: i % 2 === 1 });
      else pineTrees.push(t);
    });
    const tList = pineTrees.map(t => ({ x: t.x, z: t.z, s: rr(0.95, 1.42) }));
    add(inst(new THREE.CylinderGeometry(0.22, 0.34, 1.3, 6), lam('#7a4e36'), tList.map(t => ({ x: t.x, y: 0.65, z: t.z, s: t.s }))));
    add(inst(new THREE.ConeGeometry(1.55, 2.0, 7), lam('#4f9468'), tList.map(t => ({ x: t.x, y: 1.8 * t.s, z: t.z, s: t.s }))));
    add(inst(new THREE.ConeGeometry(1.22, 0.95, 7), lam('#fff8fc'), tList.map(t => ({ x: t.x, y: 2.38 * t.s, z: t.z, s: t.s }))));
    add(inst(new THREE.ConeGeometry(1.15, 1.75, 7), lam('#5ba676'), tList.map(t => ({ x: t.x, y: 3.05 * t.s, z: t.z, s: t.s }))));
    add(inst(new THREE.ConeGeometry(0.82, 1.2, 7), lam('#fff8fc'), tList.map(t => ({ x: t.x, y: 3.72 * t.s, z: t.z, s: t.s }))));

    addSpriteGroup('env_ch2_icecream', iceCreamSpots, { shadowScale: 0.44 }, (host) => {
      const fList = iceCreamSpots.map(t => ({ x: t.x, z: t.z, s: t.h / 4.2 }));
      host.add(inst(new THREE.CylinderGeometry(0.22, 0.34, 1.3, 6), lam('#7a4e36'), fList.map(t => ({ x: t.x, y: 0.65, z: t.z, s: t.s }))));
      host.add(inst(new THREE.ConeGeometry(1.4, 2.1, 7), lam('#5ba676'), fList.map(t => ({ x: t.x, y: 2.0 * t.s, z: t.z, s: t.s }))));
    });

    const canes = ringSpots(16, 0.65, 3.0, 0.12);
    for (let k = 0; k < 6; k++) {
      add(inst(new THREE.CylinderGeometry(0.22, 0.22, 0.46, 8), lam(k % 2 ? '#fff8fa' : '#e84368'), canes.map(c => ({ x: c.x, y: 0.23 + k * 0.46, z: c.z, s: 1 }))));
    }
    add(inst(new THREE.TorusGeometry(0.50, 0.22, 7, 10, Math.PI), lam('#e84368'), canes.map(c => ({ x: c.x + Math.cos(c.a) * 0.50, y: 2.76, z: c.z + Math.sin(c.a) * 0.50, ry: -c.a, s: 1 }))));

    const lolis = ringSpots(14, 0.75, 3.0, 0.34).map((l, i) => ({ ...l, h: rr(3.1, 4.1), flip: i % 2 === 1 }));
    addSpriteGroup('env_ch2_lollipop', lolis, { shadowScale: 0.42 }, (host) => {
      const loliTex = makeLollipopTex();
      host.add(inst(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 6), lam('#fff6f8'), lolis.map(l => ({ x: l.x, y: 1.1, z: l.z, s: 1 }))));
      host.add(inst(new THREE.CylinderGeometry(0.86, 0.86, 0.24, 14), new THREE.MeshLambertMaterial({ map: loliTex, color: time.decoTint, emissive: time.nightEmissive, emissiveIntensity: time.nightEmissiveInt * 0.5 }), lolis.map(l => ({ x: l.x, y: 2.45, z: l.z, rx: Math.PI / 2, rz: Math.atan2(l.x, l.z), s: rr(0.9, 1.25) }))));
    });

    const cookies = ringSpots(14, 0.65, 2.6, 0.22);
    const cookieTex = makeCookieTex();
    add(inst(new THREE.CylinderGeometry(0.88, 0.88, 0.28, 12), new THREE.MeshLambertMaterial({ map: cookieTex, color: time.decoTint, emissive: time.nightEmissive, emissiveIntensity: time.nightEmissiveInt * 0.5 }), cookies.map(c => ({ x: c.x, y: 0.66, z: c.z, rx: 1.15, ry: Math.atan2(-c.x, -c.z), s: rr(0.8, 1.2) }))));

    const mush = ringSpots(14, 0.85, 3.5, 0.05).map((m, i) => ({ ...m, h: rr(2.1, 2.85), flip: i % 2 === 0 }));
    addSpriteGroup('env_ch2_mushroom', mush, { shadowScale: 0.46 }, (host) => {
      const mushTex = makeMushroomCapTex();
      host.add(inst(new THREE.CylinderGeometry(0.24, 0.34, 1.05, 8), lam('#f7ebd8'), mush.map(m => ({ x: m.x, y: 0.52, z: m.z, s: 1 }))));
      host.add(inst(new THREE.SphereGeometry(0.95, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), new THREE.MeshLambertMaterial({ map: mushTex, color: time.decoTint, emissive: time.nightEmissive, emissiveIntensity: time.nightEmissiveInt * 0.5 }), mush.map(m => ({ x: m.x, y: 0.95, z: m.z, s: rr(0.85, 1.25), sy: 0.72 }))));
    });

    const cupcakes = ringSpots(14, 0.75, 3.2, 0.45).map((l, i) => ({ ...l, h: rr(1.9, 2.55), flip: i % 2 === 1 }));
    addSpriteGroup('env_ch2_cupcake', cupcakes, { shadowScale: 0.48 }, (host) => {
      host.add(inst(new THREE.CylinderGeometry(0.36, 0.4, 2.1, 7), lam('#7c5238'), cupcakes.map(l => ({ x: l.x, y: 0.36, z: l.z, rz: Math.PI / 2, ry: -l.a, s: 1 }))));
      host.add(inst(new THREE.BoxGeometry(1.75, 0.14, 0.48), lam('#fff7fa'), cupcakes.map(l => ({ x: l.x, y: 0.72, z: l.z, ry: -l.a + Math.PI / 2, s: 1 }))));
    });

    // 糖霜森林地標：粉紅糖霜甜甜圈拱門（ch2_donut_arch.glb，InstancedMesh）
    const donutArches = [
      { a: -1.57, r: ARENA + 2.35, s: 1.15 },
      { a: -2.30, r: ARENA + 2.95, s: 0.98 },
      { a: -0.84, r: ARENA + 2.95, s: 0.98 },
    ].map(d => {
      const x = Math.cos(d.a) * d.r, z = Math.sin(d.a) * d.r;
      return { x, y: 0, z, ry: Math.atan2(-x, -z), sx: d.s, sy: d.s, sz: d.s };
    });
    addEnvInstGroup('ch2_donut_arch', donutArches, null);

    const pCols = ['#eab4c8', '#b0ddd0', '#cabfe6', '#f2caa8'];
    const pMts = ringSpots(16, 14, 28, 0.15);
    pCols.forEach((col, ci) => {
      const sub = pMts.filter((_, idx) => idx % 4 === ci);
      add(inst(new THREE.ConeGeometry(9.5, 10.5, 6), lam(col), sub.map(p => ({ x: p.x, y: 4.5, z: p.z, sx: rr(1.0, 1.6), sy: rr(0.85, 1.35), sz: rr(1.0, 1.5), ry: R() * 3 }))));
      add(inst(new THREE.ConeGeometry(4.2, 4.4, 6), lam('#fff8fc'), sub.map(p => ({ x: p.x, y: 7.9, z: p.z, sx: rr(0.9, 1.3), sy: rr(0.85, 1.2), sz: rr(0.9, 1.3), ry: R() * 3 }))));
    });
  } else if (T.deco === 'salt') {
    // ---- 第 3 章：晶鹽沙海 ----
    const crystalSpots = ringSpots(20, 0.7, 4.5, 0.14).map((c, i) => ({ ...c, h: rr(2.7, 4.0), flip: i % 2 === 1 }));
    addSpriteGroup('env_ch3_saltcrystal', crystalSpots, { color: spriteBrightTint, shadowScale: 0.46 }, (host) => {
      const crMat = new THREE.MeshLambertMaterial({
        color: tintHex('#ffc6da', 0.65),
        emissive: '#ff82ab', emissiveIntensity: time.isNight ? 0.42 : 0.24,
        transparent: true, opacity: 0.9, flatShading: true,
      });
      const crList = crystalSpots.flatMap(c => [0, 1, 2, 3].map(k => ({
        x: c.x + rr(-0.85, 0.85), y: k === 0 ? 1.5 : rr(0.7, 1.25), z: c.z + rr(-0.85, 0.85),
        sx: rr(0.35, 0.68), sy: k === 0 ? rr(2.6, 3.8) : rr(1.4, 2.5), sz: rr(0.35, 0.68),
        rx: rr(-0.32, 0.32), rz: rr(-0.32, 0.32), ry: R() * 3,
      })));
      host.add(inst(new THREE.OctahedronGeometry(1, 0), crMat, crList));
    });

    const archAngs = [-2.28, -0.84, 0.45, 1.85, 2.95];
    const archSpots = archAngs.map(a => {
      const r = ARENA + rr(1.9, 3.2);
      const x = Math.cos(a) * r, z = Math.sin(a) * r, s = rr(0.95, 1.2);
      return { x, z, a, s, ry: Math.atan2(-x, -z) };
    });
    addEnvInstGroup('ch3_sand_arch', archSpots.map(p => ({ x: p.x, y: 0, z: p.z, ry: p.ry, sx: p.s, sy: p.s, sz: p.s })), (host) => {
      host.add(inst(new THREE.TorusGeometry(2.5, 0.62, 6, 12, Math.PI), lam('#c96a46'), archSpots.map(p => ({ x: p.x, y: 0.4, z: p.z, ry: -p.a + Math.PI / 2, s: p.s }))));
      host.add(inst(new THREE.DodecahedronGeometry(1.05, 0), lam('#b85c3c'), archSpots.flatMap(p => {
        const tx = -Math.sin(p.a) * 2.4, tz = Math.cos(p.a) * 2.4;
        return [{ x: p.x + tx, y: 0.55, z: p.z + tz, s: 1.1 }, { x: p.x - tx, y: 0.55, z: p.z - tz, s: 1.1 }];
      })));
    });

    const wallBricks = [], pillars = [];
    for (let w = 0; w < 10; w++) {
      const a0 = (w / 10) * Math.PI * 2 + 0.18;
      const r = ARENA + 1.0 + (w % 2) * 0.7;
      for (let b = 0; b < 5; b++) {
        const a = a0 + b * 0.055;
        const h = b === 2 ? 1.55 : b === 1 || b === 3 ? 1.1 : 0.62;
        wallBricks.push({ x: Math.cos(a) * r, y: h / 2, z: Math.sin(a) * r, sx: 0.72, sy: h, sz: 1.15, ry: -a });
      }
      const pa = a0 - 0.06;
      pillars.push({ x: Math.cos(pa) * (r + 0.3), y: 1.65, z: Math.sin(pa) * (r + 0.3), sx: 0.85, sy: rr(2.8, 3.8), sz: 0.85, ry: -pa });
    }
    add(inst(new THREE.BoxGeometry(1, 1, 1), lam('#c7a070'), wallBricks));
    addEnvInstGroup('ch3_broken_pillar', pillars.map(p => ({ x: p.x, y: 0, z: p.z, ry: p.ry, sx: 0.95, sy: p.sy / 3.4, sz: 0.95 })), (host) => {
      host.add(inst(new THREE.BoxGeometry(1, 1, 1), lam('#d2ad7e'), pillars));
      host.add(inst(new THREE.BoxGeometry(1.15, 0.32, 1.15), lam('#c09665'), pillars.map(p => ({ x: p.x, y: p.sy + 0.1, z: p.z, ry: p.ry, s: 1 }))));
    });

    const cacSpots = ringSpots(16, 1.2, 5.2, 0.25).map((c, i) => ({ ...c, h: rr(2.6, 3.7), flip: i % 2 === 1 }));
    addSpriteGroup('env_ch3_cactus', cacSpots, { shadowScale: 0.42 }, (host) => {
      host.add(inst(new THREE.CapsuleGeometry(0.36, 1.85, 4, 7), lam('#5a9646'), cacSpots.map(c => ({ x: c.x, y: 1.25, z: c.z, s: rr(0.85, 1.25) }))));
      host.add(inst(new THREE.CapsuleGeometry(0.24, 0.75, 4, 6), lam('#5a9646'), cacSpots.map(c => ({ x: c.x + Math.cos(c.a) * 0.52, y: 1.45, z: c.z + Math.sin(c.a) * 0.52, rz: 0.45, ry: -c.a, s: 1 }))));
    });
    add(inst(new THREE.SphereGeometry(0.45, 8, 6), lam('#4e873c'), ringSpots(14, 0.8, 3.6, 0.05).map(c => ({ x: c.x, y: 0.35, z: c.z, s: rr(0.8, 1.25) }))));

    const palmSpots = ringSpots(14, 2.8, 8.5, 0.18).map((p, i) => ({ x: p.x, z: p.z, h: rr(4.5, 6.0), flip: i % 2 === 0 }));
    addSpriteGroup('env_ch3_palm', palmSpots, { shadowScale: 0.38 }, null);

    const grass = ringSpots(26, 0.2, 4.0, 0.08);
    add(inst(new THREE.ConeGeometry(0.38, 0.65, 5), lam('#a68754'), grass.map(p => ({ x: p.x, y: 0.28, z: p.z, sx: rr(0.8, 1.3), sy: rr(0.7, 1.2), sz: rr(0.8, 1.3), ry: R() * 3 }))));
    // 地面小骨頭（幹＋兩端骨節，低矮平貼不擋路）
    const bones = inSpots(14, ARENA - 6.5, ARENA + 0.5);
    add(inst(new THREE.CylinderGeometry(0.09, 0.09, 1.05, 5), lam('#f4ead6'), bones.map(b => ({ x: b.x, y: 0.09, z: b.z, rx: Math.PI / 2, rz: b.a, s: rr(0.85, 1.25) }))));
    add(inst(new THREE.SphereGeometry(0.14, 6, 4), lam('#f4ead6'), bones.flatMap(b => [
      { x: b.x + Math.cos(b.a) * 0.52, y: 0.09, z: b.z + Math.sin(b.a) * 0.52, s: 1 },
      { x: b.x - Math.cos(b.a) * 0.52, y: 0.09, z: b.z - Math.sin(b.a) * 0.52, s: 1 },
    ])));

    // 遠景沙丘與金字塔剪影（北側拉近一些，俯視上緣看得到）
    const dunes = ringSpots(16, 9, 20, 0.1);
    add(inst(new THREE.SphereGeometry(8.5, 10, 6), lam('#de9e64'), dunes.map(p => ({ x: p.x, y: -1.8, z: p.z, sx: rr(1.2, 1.9), sy: rr(0.45, 0.72), sz: rr(1.0, 1.5), ry: R() * 3 }))));
    const pyrSpots = [
      { a: -1.86, r: ARENA + 11.5, s: 1.15 },
      { a: -1.26, r: ARENA + 11.0, s: 1.35 },
      { a: -2.40, r: ARENA + 18.0, s: 1.05 },
      { a: -0.70, r: ARENA + 18.0, s: 1.15 },
    ];
    addSpriteGroup(
      'env_ch3_pyramid',
      pyrSpots.map((p, i) => ({ x: Math.cos(p.a) * p.r, y: -0.2, z: Math.sin(p.a) * p.r, h: 8.6 * p.s, flip: i % 2 === 1 })),
      { tiltX: -0.16, shadow: false },
      (host) => {
        host.add(inst(new THREE.ConeGeometry(6.8, 7.6, 4), lam('#d8ae74'), pyrSpots.map(p => ({ x: Math.cos(p.a) * p.r, y: 3.5 * p.s, z: Math.sin(p.a) * p.r, s: p.s, ry: Math.PI / 4 }))));
      }
    );
    add(inst(new THREE.CylinderGeometry(0.24, 0.58, 6.8, 4), lam('#cfa36c'), [
      { x: Math.cos(-1.60) * (ARENA + 10.5), y: 3.3, z: Math.sin(-1.60) * (ARENA + 10.5), s: 1 },
      { x: Math.cos(-1.46) * (ARENA + 11.5), y: 3.3, z: Math.sin(-1.46) * (ARENA + 11.5), s: 1 },
    ]));
  } else if (T.deco === 'snow') {
    // ---- 第 4 章：雪絨高地 ----
    buildWoodenFence(40, ARENA + 0.9, '#7a563b', true);
    const ch4Lanterns = [0.45, 1.32, 2.22, 3.05, 3.82, 4.55, 5.45].map((a, idx) => ({
      x: Math.cos(a) * (ARENA + 0.85), z: Math.sin(a) * (ARENA + 0.85), h: 3.6, flip: idx % 2 === 1,
    }));
    addSpriteGroup(
      'env_ch4_lantern',
      ch4Lanterns,
      { color: spriteBrightTint, shadowScale: 0.42 },
      (host) => buildLanternPosts(ch4Lanterns, '#6d4b32', true, host),
      (host) => {
        host.add(inst(new THREE.SphereGeometry(0.95, 8, 6), glow('#ffbe52', 0.24 + time.lampGlow * 0.36),
          ch4Lanterns.map(p => ({ x: p.x + (p.flip ? 0.38 : -0.38), y: 2.2, z: p.z, s: 1 }))));
      }
    );

    const trees = ringSpots(56, 2.4, 11.5);
    const tList = trees.filter(t => {
      const a = Math.atan2(t.z, t.x);
      return !(t.r < ARENA + 5.8 && a > -2.02 && a < -0.92);
    }).map(t => ({ x: t.x, z: t.z, s: rr(0.95, 1.45), ry: R() * Math.PI * 2 }));
    addEnvInstGroup('ch4_pine', tList.map(t => ({ x: t.x, y: 0, z: t.z, ry: t.ry, sx: t.s, sy: t.s, sz: t.s })), (host) => {
      host.add(inst(new THREE.CylinderGeometry(0.22, 0.34, 1.1, 6), lam('#5c453a'), tList.map(t => ({ x: t.x, y: 0.55, z: t.z, s: t.s }))));
      host.add(inst(new THREE.ConeGeometry(1.5, 2.1, 7), lam('#2f5e56'), tList.map(t => ({ x: t.x, y: 1.85 * t.s, z: t.z, s: t.s }))));
      host.add(inst(new THREE.ConeGeometry(1.18, 0.9, 7), lam('#eef7ff'), tList.map(t => ({ x: t.x, y: 2.45 * t.s, z: t.z, s: t.s }))));
      host.add(inst(new THREE.ConeGeometry(1.1, 1.8, 7), lam('#366c62'), tList.map(t => ({ x: t.x, y: 3.1 * t.s, z: t.z, s: t.s }))));
      host.add(inst(new THREE.ConeGeometry(0.78, 1.15, 7), lam('#f2f9ff'), tList.map(t => ({ x: t.x, y: 3.78 * t.s, z: t.z, s: t.s }))));
    });

    const allIce = ringSpots(20, 1.0, 4.8, 0.2);
    const iceCrystalSpots = allIce.filter((_, i) => i % 2 === 0).map((p, i) => ({ ...p, h: rr(3.0, 4.2), flip: i % 2 === 1 }));
    const iceRockSpots = allIce.filter((_, i) => i % 2 === 1).map((p, i) => ({ ...p, h: rr(2.7, 3.8), flip: i % 2 === 0 }));
    const makeIceFallback = (spots) => (host) => {
      const iceMat = new THREE.MeshLambertMaterial({
        color: tintHex('#a8e6ff', 0.65),
        emissive: '#38a2e8', emissiveIntensity: time.isNight ? 0.45 : 0.25,
        transparent: true, opacity: 0.86, flatShading: true,
      });
      const iceList = spots.flatMap(p => [0, 1, 2].map(k => ({
        x: p.x + rr(-0.65, 0.65), y: k === 0 ? 1.6 : rr(0.8, 1.3), z: p.z + rr(-0.65, 0.65),
        sx: rr(0.32, 0.58), sy: k === 0 ? rr(2.8, 4.1) : rr(1.5, 2.6), sz: rr(0.32, 0.58),
        rx: rr(-0.22, 0.22), rz: rr(-0.22, 0.22), ry: R() * 3,
      })));
      host.add(inst(new THREE.ConeGeometry(1, 1.6, 6), iceMat, iceList));
    };
    addSpriteGroup('env_ch4_icecrystal', iceCrystalSpots, { color: spriteBrightTint, shadowScale: 0.46 }, makeIceFallback(iceCrystalSpots));
    addSpriteGroup('env_ch4_icerock', iceRockSpots, { shadowScale: 0.48 }, makeIceFallback(iceRockSpots));

    const sledSpots = ringSpots(6, 1.15, 3.2, 0.36).map((p, i) => ({ x: p.x, z: p.z, h: rr(1.6, 2.05), flip: i % 2 === 1 }));
    addSpriteGroup('env_ch4_sled', sledSpots, { shadowScale: 0.48 }, null);

    // 雪屋（Igloo，北偏中；優先使用 ch4_igloo.glb，失敗退回程式雪屋）
    const igA = -1.48 + rr(-0.05, 0.05), igR = ARENA + 2.1;
    const igX = Math.cos(igA) * igR, igZ = Math.sin(igA) * igR;
    addEnvModelGroup('ch4_igloo', [igX, 0, igZ], Math.atan2(-igX, -igZ), 1.05, (host) => {
      const igTex = makeIglooTex();
      const igMat = new THREE.MeshLambertMaterial({ map: igTex, color: time.decoTint, emissive: time.nightEmissive, emissiveIntensity: time.nightEmissiveInt * 0.5 });
      const igDome = new THREE.Mesh(new THREE.SphereGeometry(2.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), igMat);
      host.add(igDome);
      const igDoor = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.86, 1.5, 10, 1, false, 0, Math.PI), igMat);
      igDoor.rotation.z = Math.PI / 2; igDoor.rotation.y = Math.PI / 2; igDoor.position.set(0, 0.15, 1.5);
      host.add(igDoor);
      const igHole = new THREE.Mesh(new THREE.CircleGeometry(0.58, 10), rawLam('#364d68'));
      igHole.position.set(0, 0.58, 2.26);
      host.add(igHole);
    });

    // 柴房（雪覆人字木棚＋堆疊木柴，北偏東清楚入鏡；優先使用 ch4_woodshed.glb）
    const shA = -1.16 + rr(-0.04, 0.04), shR = ARENA + 2.15;
    const shX = Math.cos(shA) * shR, shZ = Math.sin(shA) * shR;
    addEnvModelGroup('ch4_woodshed', [shX, 0, shZ], Math.atan2(-shX, -shZ), 1.05, (host) => {
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.8, 4), lam('#eef7ff'));
      roof.position.y = 2.05; roof.rotation.y = Math.PI / 4; roof.scale.set(1.25, 0.85, 0.95);
      host.add(roof);
      const shedFrame = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.35, 1.8), lam('#63432c'));
      shedFrame.position.y = 0.72; host.add(shedFrame);
      for (let row = 0; row < 3; row++) {
        for (let col = -2; col <= 2; col++) {
          const log = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.55, 6), lam(row % 2 ? '#8c613e' : '#734d30'));
          log.rotation.x = Math.PI / 2;
          log.position.set(col * 0.36, 0.25 + row * 0.28, 0.35);
          host.add(log);
        }
      }
    });

    // 結冰小湖（北偏西外緣，鏡頭上緣清晰可見）
    const pondA = -1.84, pondR = ARENA + 2.55;
    const pond = add(new THREE.Mesh(
      new THREE.CircleGeometry(3.0, 24),
      new THREE.MeshLambertMaterial({ color: tintHex('#74c2eb', 0.75), emissive: '#2878a8', emissiveIntensity: 0.22 })
    ));
    pond.rotation.x = -Math.PI / 2;
    pond.scale.set(1.32, 0.78, 1);
    pond.position.set(Math.cos(pondA) * pondR, 0.04, Math.sin(pondA) * pondR);

    const sRocks = ringSpots(12, 0.8, 4.5, 0.3);
    add(inst(new THREE.DodecahedronGeometry(0.9, 0), lam('#7e8ea0'), sRocks.map(p => ({ x: p.x, y: 0.38, z: p.z, sx: rr(0.9, 1.5), sy: rr(0.65, 1.0), sz: rr(0.9, 1.4), ry: R() * 3 }))));
    add(inst(new THREE.DodecahedronGeometry(0.7, 0), lam('#eef7ff'), sRocks.map(p => ({ x: p.x, y: 0.72, z: p.z, sx: rr(0.8, 1.3), sy: 0.38, sz: rr(0.8, 1.2), ry: R() * 3 }))));
    add(inst(new THREE.SphereGeometry(1.15, 9, 6), lam('#ebf4fc'), inSpots(20, ARENA - 2.8, ARENA + 4.5).map(p => ({ x: p.x, y: -0.05, z: p.z, sx: rr(0.9, 1.6), sy: 0.32, sz: rr(0.8, 1.4) }))));

    // 天空極光（高空極光幕＋北緣柔和極光彩帶，俯視與營地皆可見）
    const aurTex = makeAuroraTex('rgba(75,252,188,0.82)', 'rgba(95,224,255,0.78)', 'rgba(175,130,255,0.68)');
    const aurOp = time.isNight ? 0.80 : time.isDusk ? 0.50 : 0.45;
    const aurMat = new THREE.MeshBasicMaterial({
      map: aurTex, transparent: true, opacity: aurOp,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false,
    });
    const aur1 = add(new THREE.Mesh(new THREE.CylinderGeometry(36, 36, 13, 24, 1, true, -0.75, 1.5), aurMat));
    aur1.position.set(0, 9.5, -6); aur1.rotation.y = Math.PI;
    const aur2 = add(new THREE.Mesh(new THREE.CylinderGeometry(23.5, 23.5, 3.6, 20, 1, true, -0.62, 1.24), aurMat));
    aur2.position.set(0, 2.3, -1); aur2.rotation.y = Math.PI + 0.08;
    anim.push((t) => {
      aur1.rotation.y = Math.PI + Math.sin(t * 0.25) * 0.08;
      aur2.rotation.y = Math.PI + 0.08 + Math.cos(t * 0.32) * 0.06;
    });

    const peaks = ringSpots(18, 14, 28, 0.12);
    add(inst(new THREE.ConeGeometry(9.2, 12.5, 5), lam('#889db8'), peaks.map(p => ({ x: p.x, y: 5.2, z: p.z, sx: rr(1.0, 1.7), sy: rr(0.85, 1.45), sz: rr(1.0, 1.6), ry: R() * 3 }))));
    add(inst(new THREE.ConeGeometry(4.5, 5.6, 5), lam('#eef6ff'), peaks.map(p => ({ x: p.x, y: 9.2, z: p.z, sx: rr(0.95, 1.3), sy: rr(0.85, 1.25), sz: rr(0.95, 1.3), ry: R() * 3 }))));
  } else {
    // ---- 第 5 章：星塵要塞 ----
    const wallCount = 36, wallR = ARENA + 2.35;
    const baseSegs = [], merlons = [], wallItems = [];
    for (let i = 0; i < wallCount; i++) {
      const a = (i / wallCount) * Math.PI * 2;
      const x = Math.cos(a) * wallR, z = Math.sin(a) * wallR;
      const tang = -a;
      wallItems.push({ x, y: 0, z, ry: tang, s: 1 });
      baseSegs.push({ x, y: 0.65, z, ry: tang, s: 1 });
      if (i % 2 === 0) merlons.push({ x, y: 1.55, z, ry: tang, s: 1 });
    }
    addEnvInstGroup('ch5_wall', wallItems, (host) => {
      host.add(inst(new THREE.BoxGeometry(0.95, 1.3, 3.85), lam('#6a628d'), baseSegs));
      host.add(inst(new THREE.BoxGeometry(1.02, 0.72, 1.55), lam('#7c74a4'), merlons));
    });

    const colSpots = ringSpots(12, 1.0, 1.7, 0.13).map(c => ({ ...c, h: rr(3.4, 5.0) }));
    addEnvInstGroup('ch5_star_pillar', colSpots.map(c => ({ x: c.x, y: 0, z: c.z, ry: -c.a, sx: 1, sy: c.h / 4.05, sz: 1 })), (host) => {
      const colTex = makeCrackedPillarTex('#d470ff');
      const colMat = new THREE.MeshLambertMaterial({
        map: colTex, color: '#ffffff', emissive: '#62289e', emissiveIntensity: 0.45,
      });
      host.add(inst(new THREE.BoxGeometry(1.15, 1, 1.15), colMat, colSpots.map(c => ({ x: c.x, y: 2.2, z: c.z, sy: c.h, ry: -c.a, sx: 1, sz: 1 }))));
      host.add(inst(new THREE.BoxGeometry(1.55, 0.42, 1.55), lam('#564e7a'), colSpots.map(c => ({ x: c.x, y: 0.21, z: c.z, ry: -c.a, s: 1 }))));
    });
    // 星塵要塞魔法傳送台（ch5_portal_pad.glb，北側聖壇地標）
    addEnvModelGroup('ch5_portal_pad', [0, 0.02, -(ARENA - 1.35)], 0, 0.92, null);

    const brazSpots = ringSpots(10, 0.65, 1.1, 0.3).map((b, i) => ({ ...b, h: 3.9, flip: i % 2 === 1 }));
    let fbFireO = null, fbFireI = null;
    addSpriteGroup(
      'env_ch5_lamp',
      brazSpots,
      { color: spriteBrightTint, shadowScale: 0.44 },
      (host) => {
        host.add(inst(new THREE.CylinderGeometry(0.68, 0.45, 1.05, 8), lam('#4f4772'), brazSpots.map(b => ({ x: b.x, y: 0.52, z: b.z, s: 1 }))));
        fbFireO = host.add(inst(new THREE.ConeGeometry(0.54, 1.45, 7), glow('#c852ff', 0.88), brazSpots.map(b => ({ x: b.x, y: 1.65, z: b.z, s: 1 }))));
        fbFireI = host.add(inst(new THREE.ConeGeometry(0.32, 0.95, 6), glow('#f4c8ff', 0.95), brazSpots.map(b => ({ x: b.x, y: 1.55, z: b.z, s: 1 }))));
      },
      (host) => {
        fbFireO = fbFireI = null;
        host.add(inst(new THREE.SphereGeometry(0.95, 8, 6), glow('#ffe28a', 0.36),
          brazSpots.map(b => ({ x: b.x + (b.flip ? -0.35 : 0.35), y: 2.85, z: b.z, s: 1 }))));
      }
    );
    anim.push((t) => {
      if (fbFireO) fbFireO.scale.y = 0.94 + Math.sin(t * 5.8) * 0.09;
      if (fbFireI) fbFireI.scale.y = 0.92 + Math.cos(t * 7.1) * 0.11;
    });

    // 星徽旗與金色星座雕像（立牌）
    const bannerSpots = ringSpots(10, 1.35, 1.95, 0.08).map((p, i) => ({ x: p.x, z: p.z, h: rr(3.4, 4.0), flip: i % 2 === 1 }));
    addSpriteGroup('env_ch5_banner', bannerSpots, { color: spriteBrightTint, shadowScale: 0.44 }, null);

    const constSpots = ringSpots(6, 0.95, 1.65, 0.22).map((p, i) => ({ x: p.x, z: p.z, h: rr(3.1, 3.7), flip: i % 2 === 0 }));
    addSpriteGroup('env_ch5_constellation', constSpots, { color: spriteBrightTint, shadowScale: 0.46 }, null);

    // 漂浮藍紫水晶（優先用去背立牌 InstancedMesh，上下浮動；載入中退回程式水晶）
    const crystalData = ringSpots(12, 1.1, 2.8, 0.05).map((c, idx) => ({
      x: c.x, y: rr(1.3, 2.3), z: c.z, h: rr(2.5, 3.35), flip: idx % 2 === 1, ph: R() * 6.28,
    }));
    let fbCrystals = [];
    let spCrystalInst = null, spCrystalAsp = 0.73;
    const _crM = new THREE.Matrix4(), _crQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.22, 0, 0));
    const _crP = new THREE.Vector3(), _crS = new THREE.Vector3();
    addSpriteGroup(
      'env_ch5_crystal',
      crystalData,
      { color: spriteBrightTint, shadow: false },
      (host) => {
        const crGeo = new THREE.OctahedronGeometry(0.75, 0);
        const crCyan = new THREE.MeshLambertMaterial({ color: '#8eeeff', emissive: '#38b8ff', emissiveIntensity: 0.72, flatShading: true });
        const crPurp = new THREE.MeshLambertMaterial({ color: '#d8a6ff', emissive: '#9448ff', emissiveIntensity: 0.72, flatShading: true });
        fbCrystals = crystalData.map((c, idx) => {
          const m = new THREE.Mesh(crGeo, idx % 2 ? crCyan : crPurp);
          m.position.set(c.x, c.y + 0.8, c.z);
          m.scale.set(0.95, 1.6, 0.95);
          m.userData = { y0: m.position.y, ph: c.ph };
          host.add(m);
          return m;
        });
      },
      (_host, res) => {
        fbCrystals = [];
        spCrystalInst = res.mesh;
        spCrystalAsp = res.aspect;
      }
    );
    anim.push((t) => {
      if (spCrystalInst) {
        for (let i = 0; i < crystalData.length; i++) {
          const c = crystalData[i];
          _crP.set(c.x, c.y + Math.sin(t * 1.2 + c.ph) * 0.32, c.z);
          _crS.set(c.h * spCrystalAsp * (c.flip ? -1 : 1), c.h, 1);
          _crM.compose(_crP, _crQ, _crS);
          spCrystalInst.setMatrixAt(i, _crM);
        }
        spCrystalInst.instanceMatrix.needsUpdate = true;
      } else {
        fbCrystals.forEach(m => {
          m.position.y = m.userData.y0 + Math.sin(t * 1.2 + m.userData.ph) * 0.32;
          m.rotation.y = t * 0.55 + m.userData.ph;
        });
      }
    });

    // 平台外漂浮碎石島（優先使用 ch5_float_rock.glb＋InstancedMesh，1 draw call！）
    const floatRockData = ringSpots(16, 4.2, 9.5, 0.22).map(p => ({
      x: p.x, y0: rr(-1.6, 1.4), z: p.z, sc: rr(0.75, 1.35), ph: R() * 6.28,
    }));
    let fbFloatRocks = [];
    let glbFloatRockInst = null;
    const _frM = new THREE.Matrix4(), _frP = new THREE.Vector3(), _frQ = new THREE.Quaternion(), _frS = new THREE.Vector3(), _frE = new THREE.Euler();
    addEnvInstGroup(
      'ch5_float_rock',
      floatRockData.map(p => ({ x: p.x, y: p.y0, z: p.z, sx: p.sc, sy: p.sc, sz: p.sc, ry: p.ph })),
      (host) => {
        const rockGeo = new THREE.ConeGeometry(2.0, 2.5, 6);
        const rockMat = lam('#5c547d');
        fbFloatRocks = floatRockData.map(p => {
          const m = new THREE.Mesh(rockGeo, rockMat);
          m.rotation.x = Math.PI;
          m.position.set(p.x, p.y0, p.z);
          m.scale.set(p.sc, p.sc * 0.9, p.sc);
          m.userData = { y0: p.y0, ph: p.ph };
          host.add(m);
          return m;
        });
      },
      (_host, im) => {
        fbFloatRocks = [];
        glbFloatRockInst = im;
      }
    );
    anim.push((t) => {
      if (glbFloatRockInst) {
        for (let i = 0; i < floatRockData.length; i++) {
          const p = floatRockData[i];
          _frP.set(p.x, p.y0 + Math.sin(t * 0.65 + p.ph) * 0.38, p.z);
          _frE.set(0, t * 0.12 + p.ph, 0);
          _frQ.setFromEuler(_frE);
          _frS.set(p.sc, p.sc, p.sc);
          _frM.compose(_frP, _frQ, _frS);
          glbFloatRockInst.setMatrixAt(i, _frM);
        }
        glbFloatRockInst.instanceMatrix.needsUpdate = true;
      } else {
        fbFloatRocks.forEach(m => {
          m.position.y = m.userData.y0 + Math.sin(t * 0.65 + m.userData.ph) * 0.38;
          m.rotation.y = t * 0.12 + m.userData.ph;
        });
      }
    });

    const cast = add(new THREE.Group());
    cast.position.set(2, -1.5, -(ARENA + 17));
    [[-3.2, 4.5, 1.4], [0, 6.8, 2.0], [3.0, 5.0, 1.5], [-5.2, 3.2, 1.1], [5.0, 3.5, 1.2]].forEach(([x, h, r]) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, h, 7), lam('#463f6b'));
      b.position.set(x, h * 0.5, 0); cast.add(b);
      const sp = new THREE.Mesh(new THREE.ConeGeometry(r * 1.05, h * 0.65, 7), lam('#352f56'));
      sp.position.set(x, h + h * 0.32, 0); cast.add(sp);
    });
  }

  if (spriteMounts.length) {
    unsubs.push(onSpriteReady(() => {
      for (const fn of spriteMounts) fn();
    }));
  }
  if (envMounts.length) {
    unsubs.push(onEnvGlbReady(() => {
      for (const fn of envMounts) fn();
    }));
  }

  // ---------------------------------------------------------
  // 4. 一般 Boss 關專屬發光界碑與外圈符文
  // ---------------------------------------------------------
  if (isBoss && !isDragonArena) {
    const pil = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      return { x: Math.cos(a) * (ARENA + 1.0), z: Math.sin(a) * (ARENA + 1.0) };
    });
    // 符文石碑：底座＋六角碑身＋碑帽＋發光符文環，石色跟著章節走（舊版是素色方柱，背光時一片黑）
    const [stone, trim] = [['#a9a2bd', '#8f86a8'], ['#f6c3da', '#e79abf'], ['#dcb588', '#b98d5e'], ['#c3dcf0', '#8fb6d8'], ['#8a7fd0', '#6a5fb4']][ch - 1] || ['#a9a2bd', '#8f86a8'];
    const st = (c) => lam(c, { emissive: c, emissiveIntensity: 0.34 }), at = (y) => pil.map((p, i) => ({ ...p, y, s: 1, ry: i }));
    add(inst(new THREE.CylinderGeometry(0.78, 0.92, 0.42, 6), st(trim), at(0.21)));
    add(inst(new THREE.CylinderGeometry(0.42, 0.6, 2.3, 6), st(stone), at(1.55)));
    add(inst(new THREE.CylinderGeometry(0.64, 0.46, 0.34, 6), st(trim), at(2.85)));
    [1.0, 1.95].forEach(y => add(inst(new THREE.CylinderGeometry(y < 1.5 ? 0.57 : 0.5, y < 1.5 ? 0.6 : 0.53, 0.12, 6), glow('#ff8cc4', 0.8), at(y))));
    add(inst(new THREE.OctahedronGeometry(0.42, 0), glow('#ff74b4', 0.92), pil.map(p => ({ ...p, y: 3.55, s: 1 }))));
    const rune = add(new THREE.Mesh(
      new THREE.RingGeometry(ARENA - 0.45, ARENA, 64),
      new THREE.MeshBasicMaterial({ color: '#ff74b4', transparent: true, opacity: 0.32, depthWrite: false })
    ));
    rune.rotation.x = -Math.PI / 2; rune.position.y = 0.035;
    anim.push((t) => { rune.material.opacity = 0.24 + 0.12 * Math.sin(t * 2); });
  }

  // ---------------------------------------------------------
  // 5. 環境微粒（使用柔和圓點貼圖 SOFT_DOT_TEX，無閃爍星芒）
  // ---------------------------------------------------------
  const n = pConf.count, pos = new Float32Array(n * 3), box = 34;
  for (let i = 0; i < n; i++) {
    pos[i * 3] = rr(-box, box);
    pos[i * 3 + 1] = rr(0.3, 11);
    pos[i * 3 + 2] = rr(-box, box);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = add(new THREE.Points(pg, new THREE.PointsMaterial({
    color: pConf.color, size: pConf.size * 2.1, map: SOFT_DOT_TEX,
    transparent: true, opacity: isFloatingPlatform || time.isNight ? 0.82 : 0.72,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  })));
  pts.frustumCulled = false;
  anim.push((t, dt, cx, cz) => {
    for (let i = 0; i < n; i++) {
      let x = pos[i * 3] + pConf.vx * dt + Math.sin(t * 0.9 + i) * 0.18 * dt;
      let y = pos[i * 3 + 1] + pConf.vy * dt;
      let z = pos[i * 3 + 2];
      if (y > 11) y = 0.3;
      if (y < 0.3) y = 11;
      if (x - cx > box) x -= box * 2;
      if (x - cx < -box) x += box * 2;
      if (z - cz > box) z -= box * 2;
      if (z - cz < -box) z += box * 2;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    }
    pg.attributes.position.needsUpdate = true;
  });

  scene.add(root);
  let t = 0;
  return {
    root,
    chapter: ch,
    time: isDragonArena ? `星龍★${challengeStar}` : time.name,
    sun: outSun,
    hemi: outHemi,
    tint: outTint,
    update(dt, cx, cz) {
      t += dt;
      for (let i = 0; i < anim.length; i++) anim[i](t, dt, cx, cz);
    },
    dispose() {
      unsubs.forEach(fn => { try { fn(); } catch (_) {} });
      scene.remove(root);
      const geos = new Set(), mats = new Set(), texs = new Set();
      root.traverse(o => {
        if (o.isInstancedMesh) o.dispose();
        if (o.geometry && !o.userData?.sharedGeo) geos.add(o.geometry);
        if (o.material) {
          (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
            if (!m || m.userData?.sharedMat) return;
            mats.add(m);
            if (!m.userData?.sharedMap) {
              if (m.map && m.map !== STAR_TEX && m.map !== SOFT_DOT_TEX) texs.add(m.map);
              if (m.emissiveMap && m.emissiveMap !== STAR_TEX && m.emissiveMap !== SOFT_DOT_TEX) texs.add(m.emissiveMap);
              if (m.alphaMap && m.alphaMap !== STAR_TEX && m.alphaMap !== SOFT_DOT_TEX) texs.add(m.alphaMap);
            }
          });
        }
      });
      texs.forEach(tx => tx.dispose());
      mats.forEach(m => m.dispose());
      geos.forEach(ge => ge.dispose());
    },
  };
}
