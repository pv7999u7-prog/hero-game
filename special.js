// 星光勇者 · 特殊關卡（6 種）— 僅在試玩開關 BETA 開啟時運作
import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js?v=20261220h';

// 特殊關卡 3D 模型快取（GLB 載入前或載入失敗一律自動退回程式生成造型）
// Day 3 烘焙完畢的有機生物 GLB（sp_mimic / sp_rabbit / sp_deer / sp_squirrel / sp_fox / sp_bird / sp_princess）加入下方陣列即可無縫啟用
const SP_CREATURE_GLB_KEYS = [];
const SP_GLB_KEYS = [
  'sp_arch', 'sp_pillar', 'sp_fence',
  'sp_tree_purple', 'sp_tree_green',
  'sp_portal', 'sp_crystal_switch', 'sp_guard_crystal',
  'sp_cage_body', 'sp_cage_door',
  'sp_door_frame', 'sp_door_leaf_l', 'sp_door_leaf_r',
  'sp_block', 'sp_torch', 'sp_turret',
  ...SP_CREATURE_GLB_KEYS,
];
const ANIMAL_GLB_KEYS = ['sp_rabbit', 'sp_deer', 'sp_squirrel', 'sp_fox', 'sp_bird'];
const SP_GLB_KEY_SET = new Set(SP_GLB_KEYS);
const spGlbCache = new Map();
const spGlbListeners = new Set();
const spGlbLoader = new GLTFLoader();
let spGlbNotifyScheduled = false;

function notifySpGlbReady() {
  if (spGlbNotifyScheduled) return;
  spGlbNotifyScheduled = true;
  const run = () => {
    spGlbNotifyScheduled = false;
    for (const fn of [...spGlbListeners]) {
      try { fn(); } catch (_) {}
    }
  };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
  else setTimeout(run, 0);
}

function requestSpecialGlb(key) {
  if (!SP_GLB_KEY_SET.has(key) || spGlbCache.has(key)) return;
  spGlbCache.set(key, null);
  spGlbLoader.loadAsync(`assets/special/${key}.glb?v=20261220h`).then(g => {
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
    spGlbCache.set(key, g.scene);
    notifySpGlbReady();
  }).catch(() => { spGlbCache.delete(key); });
}

export function preloadSpecial3d(keys) {
  (Array.isArray(keys) && keys.length ? keys : SP_GLB_KEYS).forEach(requestSpecialGlb);
}

export function cloneSpecialModel(key) {
  requestSpecialGlb(key);
  const src = spGlbCache.get(key);
  if (!src) return null;
  const c = src.clone(true);
  c.traverse(o => { if (o.isMesh) o.userData.sharedGeo = true; });
  return c;
}

export function getSpecialMesh(key) {
  requestSpecialGlb(key);
  const src = spGlbCache.get(key);
  if (!src) return null;
  let found = null;
  src.traverse(o => { if (!found && o.isMesh) found = o; });
  return found;
}

export function onSpecialGlbReady(fn) {
  spGlbListeners.add(fn);
  return () => spGlbListeners.delete(fn);
}

// 掛載單一 GLB 到 host；未載入時先顯示 fallbackBuilder()，載入後若 host 仍在場景中就自動無縫替換
// onMounted(glbScene) 可選：讓生物 GLB 載入後重新綁定動態部位（例如寶箱怪蓋子與腳、小精靈翅膀與雙腿）
function mountSpecialGlb(host, key, fallbackBuilder, tintHex = null, onMounted = null) {
  const applyTint = (obj) => {
    if (!tintHex) return obj;
    obj.traverse(o => {
      if (o.isMesh && o.material && !Array.isArray(o.material)) {
        const cm = o.material.clone();
        cm.color.multiply(new THREE.Color(tintHex));
        cm.userData = { sharedMap: true };
        o.material = cm;
      }
    });
    return obj;
  };
  if (!SP_GLB_KEY_SET.has(key)) {
    const fb = new THREE.Group();
    fallbackBuilder(fb);
    host.add(fb);
    return;
  }
  const ready = cloneSpecialModel(key);
  if (ready) {
    const mounted = applyTint(ready);
    host.add(mounted);
    if (onMounted) onMounted(mounted);
    return;
  }
  const fb = new THREE.Group();
  fallbackBuilder(fb);
  host.add(fb);
  const unsub = onSpecialGlbReady(() => {
    if (!host.parent) { unsub(); return; }
    const m = cloneSpecialModel(key);
    if (!m) return;
    unsub();
    host.remove(fb);
    disposeObj(fb);
    const mounted = applyTint(m);
    host.add(mounted);
    if (onMounted) onMounted(mounted);
  });
}

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function fmtMMSS(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

function lam(color, em = '#000000', ei = 0) {
  return new THREE.MeshLambertMaterial({ color, emissive: em, emissiveIntensity: ei });
}
function glowMat(color, op = 0.85, additive = false) {
  return new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

// 共用程式繪製貼圖快取（不隨關卡釋放，避免重複建立與記憶體洩漏）
const TEX_CACHE = {};
function cachedTex(key, size, drawFn) {
  if (TEX_CACHE[key]) return TEX_CACHE[key];
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  drawFn(cv.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  TEX_CACHE[key] = tex;
  return tex;
}

function disposeObj(obj) {
  if (!obj) return;
  obj.traverse(o => {
    if (o.isMesh || o.isPoints || o.isLine) {
      if (o.geometry && !o.userData?.sharedGeo) o.geometry.dispose();
      if (o.material) {
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
          if (m && !m.userData?.sharedMat) m.dispose();
        });
      }
    } else if (o.isSprite) {
      if (o.material && !o.material.userData?.sharedMat) o.material.dispose();
    }
  });
}

// ---------- 共用程式貼圖（對照概念圖紋理） ----------

function getRuneCircleWarnTex() {
  return cachedTex('runeWarn', 256, (g, S) => {
    const c = S / 2;
    g.clearRect(0, 0, S, S);
    const rg = g.createRadialGradient(c, c, S * 0.05, c, c, S * 0.49);
    rg.addColorStop(0, 'rgba(235,44,34,0.14)');
    rg.addColorStop(0.68, 'rgba(240,56,36,0.28)');
    rg.addColorStop(0.86, 'rgba(255,78,44,0.62)');
    rg.addColorStop(1, 'rgba(255,60,40,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(c, c, S * 0.49, 0, Math.PI * 2); g.fill();
    // 雙外環紅橘發光圈（深紅外邊＋亮橘內光，在亮綠草地上對比鮮明）
    g.strokeStyle = 'rgba(220,32,24,0.92)'; g.lineWidth = 8;
    g.beginPath(); g.arc(c, c, S * 0.44, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#ff9858'; g.lineWidth = 3.5;
    g.beginPath(); g.arc(c, c, S * 0.44, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(238,54,36,0.92)'; g.lineWidth = 4;
    g.beginPath(); g.arc(c, c, S * 0.34, 0, Math.PI * 2); g.stroke();
    // 環間符文刻字
    g.strokeStyle = '#ffdf9e'; g.lineWidth = 2.6;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      g.save();
      g.translate(c + Math.cos(a) * S * 0.39, c + Math.sin(a) * S * 0.39);
      g.rotate(a + Math.PI / 2);
      g.beginPath();
      if (i % 3 === 0) {
        g.moveTo(-4, 5); g.lineTo(0, -6); g.lineTo(4, 5); g.moveTo(-3, 0); g.lineTo(3, 0);
      } else if (i % 3 === 1) {
        g.moveTo(0, -6); g.lineTo(5, 0); g.lineTo(0, 6); g.lineTo(-5, 0); g.closePath();
      } else {
        g.moveTo(-4, -5); g.lineTo(4, 5); g.moveTo(4, -5); g.lineTo(-4, 5);
      }
      g.stroke();
      g.restore();
    }
  });
}

function getPortalSwirlTex() {
  return cachedTex('portalSwirl', 256, (g, S) => {
    const c = S / 2;
    g.clearRect(0, 0, S, S);
    const bg = g.createRadialGradient(c, c, 4, c, c, S * 0.49);
    bg.addColorStop(0, 'rgba(255,244,255,0.98)');
    bg.addColorStop(0.22, 'rgba(188,128,255,0.94)');
    bg.addColorStop(0.55, 'rgba(116,74,232,0.86)');
    bg.addColorStop(0.82, 'rgba(84,96,225,0.48)');
    bg.addColorStop(1, 'rgba(92,54,200,0)');
    g.fillStyle = bg; g.beginPath(); g.arc(c, c, S * 0.49, 0, Math.PI * 2); g.fill();
    // 旋渦光臂（紫藍粉白螺旋，在日光森林背景依舊飽滿）
    const cols = ['rgba(255,232,255,0.95)', 'rgba(136,204,255,0.9)', 'rgba(218,128,255,0.92)'];
    for (let arm = 0; arm < 5; arm++) {
      g.strokeStyle = cols[arm % cols.length];
      g.lineWidth = arm % 2 === 0 ? 7.5 : 4.5;
      g.lineCap = 'round';
      g.beginPath();
      for (let i = 0; i <= 54; i++) {
        const t = i / 54;
        const a = arm * (Math.PI * 2 / 5) + t * Math.PI * 2.55;
        const r = t * S * 0.43;
        const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 24; i++) {
      const a = i * 1.618 * Math.PI * 2;
      const r = S * (0.14 + (i % 7) * 0.048);
      g.beginPath(); g.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, 2.2 + (i % 3), 0, Math.PI * 2); g.fill();
    }
  });
}

function getLightBeamTex() {
  return cachedTex('lightBeam', 128, (g, S) => {
    g.clearRect(0, 0, S, S);
    const lg = g.createLinearGradient(0, S, 0, 0);
    lg.addColorStop(0, 'rgba(130,235,255,0.92)');
    lg.addColorStop(0.28, 'rgba(175,244,255,0.58)');
    lg.addColorStop(0.68, 'rgba(130,224,255,0.22)');
    lg.addColorStop(1, 'rgba(130,224,255,0)');
    g.fillStyle = lg; g.fillRect(0, 0, S, S);
    // 細緻上升光絲
    for (let i = 0; i < 12; i++) {
      const x = (i + 0.5) * (S / 12);
      const sg = g.createLinearGradient(0, S, 0, S * 0.15);
      sg.addColorStop(0, 'rgba(255,255,255,0.68)');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = sg;
      g.fillRect(x - 1.5, S * 0.15, 3, S * 0.85);
    }
  });
}

function getRuneSlabTex(lit) {
  return cachedTex(lit ? 'runeSlabLit' : 'runeSlabOff', 256, (g, S) => {
    const c = S / 2;
    g.fillStyle = lit ? '#c4e8ff' : '#bab7ac';
    g.fillRect(0, 0, S, S);
    // 外框石磚 bevel
    g.strokeStyle = lit ? '#ffe680' : '#7a776d';
    g.lineWidth = lit ? 14 : 12;
    g.strokeRect(10, 10, S - 20, S - 20);
    g.strokeStyle = lit ? '#70e2ff' : '#969287';
    g.lineWidth = 4;
    g.strokeRect(24, 24, S - 48, S - 48);
    if (lit) {
      const rg = g.createRadialGradient(c, c, 6, c, c, S * 0.44);
      rg.addColorStop(0, 'rgba(255,255,255,0.95)');
      rg.addColorStop(0.5, 'rgba(118,228,255,0.75)');
      rg.addColorStop(1, 'rgba(92,188,255,0.18)');
      g.fillStyle = rg; g.fillRect(16, 16, S - 32, S - 32);
    }
    // 同心符文圓與幾何線
    g.strokeStyle = lit ? '#ffffff' : '#7b786e';
    g.lineWidth = lit ? 5 : 4;
    [0.34, 0.24, 0.13].forEach(f => {
      g.beginPath(); g.arc(c, c, S * f, 0, Math.PI * 2); g.stroke();
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * S * 0.13, c + Math.sin(a) * S * 0.13);
      g.lineTo(c + Math.cos(a) * S * 0.34, c + Math.sin(a) * S * 0.34);
      g.stroke();
    }
    // 四角小三角印記
    [[38, 38], [S - 38, 38], [38, S - 38], [S - 38, S - 38]].forEach(([x, y]) => {
      g.fillStyle = lit ? '#ffe888' : '#8a867c';
      g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill();
    });
  });
}

function getPushBlockTex() {
  return cachedTex('pushBlock', 256, (g, S) => {
    const c = S / 2;
    g.fillStyle = '#c4c2b8'; g.fillRect(0, 0, S, S);
    // 浮雕石框
    g.strokeStyle = '#7e7c74'; g.lineWidth = 14;
    g.strokeRect(10, 10, S - 20, S - 20);
    g.strokeStyle = '#e4e2d8'; g.lineWidth = 4;
    g.strokeRect(24, 24, S - 48, S - 48);
    // 菱形花紋與漩渦刻紋（對照 stage_puzzle.jpg 石塊）
    g.strokeStyle = '#7c7970'; g.lineWidth = 6;
    g.beginPath();
    g.moveTo(c, 36); g.lineTo(S - 36, c); g.lineTo(c, S - 36); g.lineTo(36, c); g.closePath();
    g.stroke();
    g.strokeStyle = '#8c8980'; g.lineWidth = 5;
    g.beginPath();
    g.moveTo(c, 68); g.lineTo(S - 68, c); g.lineTo(c, S - 68); g.lineTo(68, c); g.closePath();
    g.stroke();
    g.fillStyle = '#9a978d';
    g.beginPath(); g.arc(c, c, 20, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#6c6960'; g.lineWidth = 4;
    g.beginPath(); g.arc(c, c, 12, 0, Math.PI * 1.6); g.stroke();
  });
}

function getTargetTileTex() {
  return cachedTex('targetTile', 256, (g, S) => {
    const c = S / 2;
    g.clearRect(0, 0, S, S);
    const rg = g.createRadialGradient(c, c, 8, c, c, S * 0.48);
    rg.addColorStop(0, 'rgba(255,244,176,0.52)');
    rg.addColorStop(0.75, 'rgba(255,218,108,0.34)');
    rg.addColorStop(1, 'rgba(255,214,96,0)');
    g.fillStyle = rg; g.fillRect(0, 0, S, S);
    g.strokeStyle = '#fff2a6'; g.lineWidth = 10;
    g.strokeRect(18, 18, S - 36, S - 36);
    g.strokeStyle = '#ffd24d'; g.lineWidth = 4;
    g.strokeRect(36, 36, S - 72, S - 72);
    g.beginPath();
    g.moveTo(c, 48); g.lineTo(S - 48, c); g.lineTo(c, S - 48); g.lineTo(48, c); g.closePath();
    g.stroke();
  });
}

function getStoneDoorTex(side) {
  return cachedTex('stoneDoor_' + side, 256, (g, S) => {
    g.fillStyle = '#9b9aa2'; g.fillRect(0, 0, S, S);
    // 磚石紋底
    g.strokeStyle = '#73727b'; g.lineWidth = 5;
    for (let y = 32; y < S; y += 44) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke();
    }
    const seamX = side === 'L' ? S - 6 : 6;
    // 門扇邊框
    g.strokeStyle = '#6c6a74'; g.lineWidth = 10;
    g.strokeRect(6, 6, S - 12, S - 12);
    // 圓形古老刻紋半弧
    g.strokeStyle = '#6e6c78'; g.lineWidth = 6;
    [S * 0.36, S * 0.56].forEach(r => {
      g.beginPath(); g.arc(seamX, S * 0.48, r, 0, Math.PI * 2); g.stroke();
    });
    // 金色發光符文縫（對照 stage_puzzle.jpg 大石門）
    g.strokeStyle = '#ffe272'; g.lineWidth = 8; g.shadowColor = '#ffbe30'; g.shadowBlur = 12;
    g.beginPath(); g.moveTo(seamX, 12); g.lineTo(seamX, S - 12); g.stroke();
    g.lineWidth = 4;
    const dir = side === 'L' ? -1 : 1;
    [[0.48, 0.24], [0.48, 0.72], [0.28, 0.38], [0.68, 0.58]].forEach(([y0, y1]) => {
      g.beginPath();
      g.moveTo(seamX, S * y0);
      g.lineTo(seamX + dir * S * 0.42, S * ((y0 + y1) * 0.5));
      g.lineTo(seamX + dir * S * 0.68, S * y1);
      g.stroke();
    });
    // 發光小符文字點
    g.fillStyle = '#fff2a6';
    for (let i = 0; i < 6; i++) {
      const yy = S * (0.18 + i * 0.13);
      g.fillRect(seamX + dir * (28 + (i % 3) * 28), yy, 12, 5);
    }
    g.shadowBlur = 0;
  });
}

function getHeartTex() {
  return cachedTex('heartSpr', 64, (g, S) => {
    g.clearRect(0, 0, S, S);
    g.fillStyle = '#ff6b94';
    g.strokeStyle = '#ffffff'; g.lineWidth = 4;
    g.beginPath();
    g.moveTo(32, 54);
    g.bezierCurveTo(6, 36, 8, 12, 22, 12);
    g.bezierCurveTo(28, 12, 32, 18, 32, 22);
    g.bezierCurveTo(32, 18, 36, 12, 42, 12);
    g.bezierCurveTo(56, 12, 58, 36, 32, 54);
    g.closePath();
    g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.65)';
    g.beginPath(); g.arc(22, 22, 4, 0, Math.PI * 2); g.fill();
  });
}

function getExclaimTex() {
  return cachedTex('exclaimSpr', 64, (g, S) => {
    g.clearRect(0, 0, S, S);
    g.lineJoin = 'round';
    g.strokeStyle = '#6b3a12'; g.lineWidth = 8;
    g.fillStyle = '#fff0a6';
    g.beginPath();
    g.moveTo(25, 8); g.lineTo(39, 8); g.lineTo(36, 39); g.lineTo(28, 39); g.closePath();
    g.stroke(); g.fill();
    g.beginPath(); g.arc(32, 51, 6.5, 0, Math.PI * 2);
    g.stroke(); g.fill();
  });
}

function getButterflyWingTex() {
  return cachedTex('fairyWing', 128, (g, S) => {
    g.clearRect(0, 0, S, S);
    const rg = g.createRadialGradient(S * 0.28, S * 0.52, 4, S * 0.5, S * 0.5, S * 0.48);
    rg.addColorStop(0, 'rgba(255,255,255,0.92)');
    rg.addColorStop(0.5, 'rgba(196,246,255,0.72)');
    rg.addColorStop(0.85, 'rgba(232,208,255,0.58)');
    rg.addColorStop(1, 'rgba(255,255,255,0.12)');
    g.fillStyle = rg;
    g.beginPath();
    g.ellipse(S * 0.52, S * 0.48, S * 0.44, S * 0.34, -0.15, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.88)'; g.lineWidth = 3;
    g.stroke();
    // 細緻蝶翅脈紋
    g.strokeStyle = 'rgba(255,255,255,0.58)'; g.lineWidth = 2;
    [[-0.18, 0.22], [0.06, 0.08], [0.24, -0.14]].forEach(([dy, dx]) => {
      g.beginPath();
      g.moveTo(S * 0.14, S * 0.52);
      g.quadraticCurveTo(S * 0.5, S * (0.48 + dy), S * (0.86 - dx), S * (0.46 + dy * 1.4));
      g.stroke();
    });
  });
}

function getWoodPlankTex() {
  return cachedTex('woodPlank', 128, (g, S) => {
    g.fillStyle = '#a8652e'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 26) {
      g.fillStyle = (y / 26) % 2 ? '#b46e34' : '#9c5a26';
      g.fillRect(0, y, S, 24);
      g.fillStyle = '#6c3a14';
      g.fillRect(0, y + 24, S, 2);
    }
  });
}

// ================= 程式產生 3D 造型（對照概念圖：可愛、乾淨、高辨識度） =================

// 1) 寶箱怪（stage_mimic.jpg：木頭金邊寶箱、大眼睛、上下尖牙、粉紅吐舌頭、小短腿；有 GLB 時自動啟用並保留奔跑＋張嘴動畫）
export function buildMimic() {
  const g = new THREE.Group();
  const bodyHost = new THREE.Group();
  g.add(bodyHost);

  const buildFallback = (fb) => {
    const woodMat = new THREE.MeshLambertMaterial({ map: getWoodPlankTex(), emissive: '#281004', emissiveIntensity: 0.14 });
    const goldMat = lam('#f5c642', '#a86c0c', 0.32);
    const darkInMat = lam('#3c1122', '#1a060e', 0.2);

    // 四隻短小奔跑腿＋可愛棕色小腳
    const legMat = lam('#7c4620');
    const legs = [];
    [[-0.44, -0.22], [0.44, -0.22], [-0.44, 0.26], [0.44, 0.26]].forEach(([x, z]) => {
      const legG = new THREE.Group();
      legG.position.set(x, 0.42, z);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.38, 8), legMat);
      shin.position.y = -0.18; legG.add(shin);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), lam('#5e3214'));
      foot.scale.set(1.0, 0.65, 1.35);
      foot.position.set(0, -0.35, 0.06); legG.add(foot);
      fb.add(legG);
      legs.push(legG);
    });

    // 箱體下半部（木頭＋金邊框架＋鎖頭）
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.64, 0.92), woodMat);
    base.position.y = 0.68; fb.add(base);
    const mouthIn = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.18, 0.80), darkInMat);
    mouthIn.position.set(0, 0.96, 0.02); fb.add(mouthIn);
    [-0.56, 0.56].forEach(x => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.68, 0.98), goldMat);
      b.position.set(x, 0.68, 0); fb.add(b);
    });
    const botRim = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.12, 0.98), goldMat);
    botRim.position.y = 0.39; fb.add(botRim);
    const topRim = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.11, 0.98), goldMat);
    topRim.position.y = 0.98; fb.add(topRim);
    const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.30, 0.12), goldMat);
    lockPlate.position.set(0, 0.86, 0.47); fb.add(lockPlate);
    const keyhole = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.04), lam('#281612'));
    keyhole.position.set(0, 0.86, 0.53); fb.add(keyhole);

    // 可愛粉紅大舌頭（微彎伸出嘴外）
    const tongueG = new THREE.Group();
    tongueG.position.set(-0.08, 0.98, 0.36);
    const tMat = lam('#ff6e8c', '#c8244d', 0.25);
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.42), tMat);
    t1.position.set(0, 0, 0.14); t1.rotation.x = 0.24; tongueG.add(t1);
    const tTip = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), tMat);
    tTip.scale.set(1.0, 0.35, 1.15); tTip.position.set(0, -0.07, 0.38); tongueG.add(tTip);
    fb.add(tongueG);

    const toothGeo = new THREE.ConeGeometry(0.08, 0.20, 4);
    const toothMat = lam('#fffaf0', '#fff2d0', 0.18);
    for (let i = -2; i <= 2; i++) {
      const t = new THREE.Mesh(toothGeo, toothMat);
      t.position.set(i * 0.22, 1.07, 0.41);
      fb.add(t);
    }

    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 1.01, -0.46);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 1.26, 14, 1, false, 0, Math.PI), woodMat);
    lid.rotation.z = Math.PI / 2; lid.position.set(0, 0, 0.46); lidPivot.add(lid);
    [-0.56, 0, 0.56].forEach((x, idx) => {
      const lb = new THREE.Mesh(
        new THREE.CylinderGeometry(0.49, 0.49, idx === 1 ? 0.10 : 0.15, 14, 1, false, 0, Math.PI),
        goldMat
      );
      lb.rotation.z = Math.PI / 2; lb.position.set(x, 0, 0.46); lidPivot.add(lb);
    });
    for (let i = -2; i <= 2; i++) {
      const ut = new THREE.Mesh(toothGeo, toothMat);
      ut.rotation.x = Math.PI;
      ut.position.set(i * 0.22, -0.04, 0.87);
      lidPivot.add(ut);
    }
    const eyeW = lam('#ffffff', '#fffbe6', 0.55);
    const pupilM = lam('#221318');
    const specM = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    [-0.27, 0.27].forEach((x, idx) => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.185, 12, 10), eyeW);
      e.scale.set(0.95, 1.1, 0.72);
      e.position.set(x, 0.24, 0.83);
      lidPivot.add(e);
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), pupilM);
      p.position.set(x, 0.23, 0.94);
      lidPivot.add(p);
      const sp = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), specM);
      sp.position.set(x + 0.04, 0.29, 0.99);
      lidPivot.add(sp);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.08), lam('#633412'));
      brow.position.set(x, 0.42, 0.84);
      brow.rotation.z = idx === 0 ? -0.18 : 0.18;
      lidPivot.add(brow);
    });
    lidPivot.rotation.x = -0.45;
    fb.add(lidPivot);
    g.userData.mimicParts = { legs, lidPivot, tongue: tongueG };
  };

  mountSpecialGlb(bodyHost, 'sp_mimic', buildFallback, null, (glb) => {
    const legs = [];
    let lidPivot = null;
    let tongue = null;
    glb.traverse(o => {
      const nm = (o.name || '').toLowerCase();
      if (nm.startsWith('leg')) legs.push(o);
      else if (nm === 'lid' || nm === 'lid_pivot') lidPivot = o;
      else if (nm === 'tongue') tongue = o;
    });
    g.userData.mimicParts = { legs, lidPivot, tongue, isGlb: true };
  });

  g.scale.setScalar(1.32);
  return g;
}

// ---------- 守護水晶專用貼圖（星形外框符文石台、藍紫透明漸層水晶、內部星光、底部藍光） ----------
function getStarRunePedestalTex() {
  return cachedTex('crystalStarPedestal', 512, (g, S) => {
    const c = S / 2;
    g.clearRect(0, 0, S, S);
    // 淺暖灰石圓盤底色
    const bg = g.createRadialGradient(c, c, S * 0.04, c, c, S * 0.49);
    bg.addColorStop(0, '#c8f0ff');
    bg.addColorStop(0.22, '#cfdad8');
    bg.addColorStop(0.42, '#dcd8cc');
    bg.addColorStop(0.84, '#cac6b9');
    bg.addColorStop(1, '#a9a598');
    g.fillStyle = bg;
    g.beginPath(); g.arc(c, c, S * 0.49, 0, Math.PI * 2); g.fill();

    // 同心刻環
    [0.48, 0.41, 0.30, 0.21].forEach((rf, idx) => {
      g.strokeStyle = idx === 0 ? '#747064' : idx % 2 ? '#827e71' : '#969285';
      g.lineWidth = idx === 0 ? 6 : 3.5;
      g.beginPath(); g.arc(c, c, S * rf, 0, Math.PI * 2); g.stroke();
    });

    // 8 條放射石塊接縫＋中圈符文三角刻紋
    g.strokeStyle = '#7e7a6d'; g.lineWidth = 3.2;
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * Math.PI * 2;
      const a1 = ((i + 0.5) / 8) * Math.PI * 2;
      const a2 = ((i + 1) / 8) * Math.PI * 2;
      g.beginPath();
      g.moveTo(c + Math.cos(a0) * S * 0.21, c + Math.sin(a0) * S * 0.21);
      g.lineTo(c + Math.cos(a0) * S * 0.48, c + Math.sin(a0) * S * 0.48);
      g.stroke();
      // 符文尖角裝飾
      g.beginPath();
      g.moveTo(c + Math.cos(a0) * S * 0.30, c + Math.sin(a0) * S * 0.30);
      g.lineTo(c + Math.cos(a1) * S * 0.40, c + Math.sin(a1) * S * 0.40);
      g.lineTo(c + Math.cos(a2) * S * 0.30, c + Math.sin(a2) * S * 0.30);
      g.stroke();
      // 內圈刻線點綴
      g.fillStyle = 'rgba(120,210,255,0.45)';
      g.beginPath();
      g.arc(c + Math.cos(a1) * S * 0.255, c + Math.sin(a1) * S * 0.255, 5, 0, Math.PI * 2);
      g.fill();
    }

    // 中央柔和藍光滲透石縫
    const cg = g.createRadialGradient(c, c, S * 0.02, c, c, S * 0.26);
    cg.addColorStop(0, 'rgba(130,240,255,0.82)');
    cg.addColorStop(0.55, 'rgba(84,184,255,0.34)');
    cg.addColorStop(1, 'rgba(84,184,255,0)');
    g.fillStyle = cg;
    g.beginPath(); g.arc(c, c, S * 0.26, 0, Math.PI * 2); g.fill();
  });
}

function getCrystalFacetTex() {
  return cachedTex('crystalFacetGrad', 256, (g, S) => {
    // 由上至下：冰白紫頂尖 → 夢幻藍紫晶體 → 寶藍紫中段 → 透亮天藍青底部發光
    const lg = g.createLinearGradient(0, 0, 0, S);
    lg.addColorStop(0.0, '#eaf7ff');
    lg.addColorStop(0.20, '#b58cff');
    lg.addColorStop(0.48, '#8b68ff');
    lg.addColorStop(0.74, '#4aa4ff');
    lg.addColorStop(1.0, '#5ef4ff');
    g.fillStyle = lg; g.fillRect(0, 0, S, S);
    // 晶體內部折光切面帶
    for (let i = 0; i < 6; i++) {
      const x = (i / 6) * S;
      const fg = g.createLinearGradient(x, 0, x + S / 6, S);
      fg.addColorStop(0, i % 2 ? 'rgba(255,255,255,0.24)' : 'rgba(110,56,225,0.22)');
      fg.addColorStop(0.5, i % 2 ? 'rgba(198,136,255,0.24)' : 'rgba(116,232,255,0.24)');
      fg.addColorStop(1, 'rgba(255,255,255,0.14)');
      g.fillStyle = fg;
      g.fillRect(x, 0, S / 6, S);
    }
    // 細碎內部星塵光點
    g.fillStyle = 'rgba(255,255,255,0.88)';
    for (let i = 0; i < 40; i++) {
      const px = ((i * 73 + 19) % S);
      const py = ((i * 97 + 31) % S);
      const r = 1.2 + (i % 3) * 0.9;
      g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fill();
    }
  });
}

function getCrystalStarTex() {
  return cachedTex('crystalStarGlow', 128, (g, S) => {
    const c = S / 2;
    g.clearRect(0, 0, S, S);
    const rg = g.createRadialGradient(c, c, 2, c, c, S * 0.48);
    rg.addColorStop(0, 'rgba(255,255,255,1)');
    rg.addColorStop(0.24, 'rgba(214,244,255,0.86)');
    rg.addColorStop(0.55, 'rgba(148,176,255,0.34)');
    rg.addColorStop(1, 'rgba(120,160,255,0)');
    g.fillStyle = rg;
    g.beginPath(); g.arc(c, c, S * 0.48, 0, Math.PI * 2); g.fill();
    // 銳利四角星芒
    g.fillStyle = 'rgba(255,255,255,0.96)';
    g.beginPath();
    const R0 = S * 0.46, r0 = S * 0.085;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rr = i % 2 === 0 ? R0 : r0;
      const x = c + Math.cos(a) * rr, y = c + Math.sin(a) * rr;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath(); g.fill();
  });
}

function getCrystalBottomGlowTex() {
  return cachedTex('crystalBotGlow', 256, (g, S) => {
    const c = S / 2;
    g.clearRect(0, 0, S, S);
    const rg = g.createRadialGradient(c, c, S * 0.03, c, c, S * 0.49);
    rg.addColorStop(0, 'rgba(180,252,255,0.96)');
    rg.addColorStop(0.32, 'rgba(78,214,255,0.72)');
    rg.addColorStop(0.65, 'rgba(84,142,255,0.28)');
    rg.addColorStop(1, 'rgba(84,142,255,0)');
    g.fillStyle = rg;
    g.beginPath(); g.arc(c, c, S * 0.49, 0, Math.PI * 2); g.fill();
  });
}

// 2) 守護水晶（對照 stage_crystal.jpg：圓形符文石台＋星形外框、中央單顆大藍紫透明發光水晶、內部星光、底部藍光）
function buildCrystalMesh(scale = 1) {
  const g = new THREE.Group();

  // ---- A. 圓形符文石台＋12 角星形外框 ----
  const pedGroup = new THREE.Group();
  const stoneRimMat = lam('#aca89c', '#2a2e3e', 0.08);
  const stonePtMat = lam('#cbc7ba', '#303448', 0.06);
  const stonePtDarkMat = lam('#8e8a7d');

  // 低矮圓石盤底座＋高解析刻紋符文頂面
  const pedDisc = new THREE.Mesh(new THREE.CylinderGeometry(2.70, 2.90, 0.16, 32), stoneRimMat);
  pedDisc.position.y = 0.08; pedGroup.add(pedDisc);
  const pedTop = new THREE.Mesh(
    new THREE.CircleGeometry(2.69, 32),
    new THREE.MeshLambertMaterial({ map: getStarRunePedestalTex() })
  );
  pedTop.rotation.x = -Math.PI / 2; pedTop.position.y = 0.166; pedGroup.add(pedTop);

  // 星形外框：12 個等距石刻三角形星角向外延伸
  const starPts = 12;
  const ptShape = new THREE.Shape();
  ptShape.moveTo(-0.56, 0);
  ptShape.lineTo(0.56, 0);
  ptShape.lineTo(0, 0.94);
  ptShape.closePath();
  const ptGeo = new THREE.ExtrudeGeometry(ptShape, { depth: 0.13, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 });
  ptGeo.rotateX(-Math.PI / 2);
  const innerTriShape = new THREE.Shape();
  innerTriShape.moveTo(-0.34, 0.12);
  innerTriShape.lineTo(0.34, 0.12);
  innerTriShape.lineTo(0, 0.68);
  innerTriShape.closePath();
  const innerTriGeo = new THREE.ShapeGeometry(innerTriShape);
  innerTriGeo.rotateX(-Math.PI / 2);

  for (let i = 0; i < starPts; i++) {
    const a = (i / starPts) * Math.PI * 2;
    const holder = new THREE.Group();
    holder.rotation.y = a;
    const tip = new THREE.Mesh(ptGeo, i % 2 === 0 ? stonePtMat : stoneRimMat);
    tip.position.set(0, 0.02, -2.62);
    holder.add(tip);
    const carve = new THREE.Mesh(innerTriGeo, stonePtDarkMat);
    carve.position.set(0, 0.185, -2.62);
    holder.add(carve);
    pedGroup.add(holder);
  }
  g.add(pedGroup);

  // ---- B. 底部藍光（石台中央青藍發光暈＋向上柔和藍光） ----
  const botGlowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(2.15, 32),
    new THREE.MeshBasicMaterial({
      map: getCrystalBottomGlowTex(), transparent: true, opacity: 0.88,
      blending: THREE.AdditiveBlending, depthWrite: false,
    })
  );
  botGlowDisc.rotation.x = -Math.PI / 2; botGlowDisc.position.y = 0.18; g.add(botGlowDisc);

  const ringM = new THREE.Mesh(new THREE.RingGeometry(1.18, 1.56, 32), glowMat('#66e4ff', 0.42, true));
  ringM.rotation.x = -Math.PI / 2; ringM.position.y = 0.19; g.add(ringM);

  const botAura = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getCrystalBottomGlowTex(), color: '#78e8ff', transparent: true, opacity: 0.78,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  botAura.position.set(0, 0.85, 0);
  botAura.scale.set(3.4, 2.2, 1);
  g.add(botAura);

  // ---- C. 單顆大的藍紫透明發光水晶 ----
  const coreWrap = new THREE.Group();
  coreWrap.position.y = 0.32;

  const facetTex = getCrystalFacetTex();
  const mainMat = new THREE.MeshPhongMaterial({
    color: '#d8e4ff',
    map: facetTex,
    emissive: '#625cff',
    emissiveMap: facetTex,
    emissiveIntensity: 0.68,
    shininess: 145,
    specular: '#ffffff',
    transparent: true,
    opacity: 0.80,
    flatShading: true,
    depthWrite: false,
  });

  // 俐落多面六角鑽石晶柱（優先使用 sp_guard_crystal.glb，未載入或失敗自動退回程式水晶）
  const crysHost = new THREE.Group();
  coreWrap.add(crysHost);
  mountSpecialGlb(crysHost, 'sp_guard_crystal', (fb) => {
    const lowGeo = new THREE.CylinderGeometry(1.06, 0.50, 1.18, 6);
    const midGeo = new THREE.CylinderGeometry(0.76, 1.06, 1.48, 6);
    const topGeo = new THREE.ConeGeometry(0.76, 1.24, 6);
    const mainBot = new THREE.Mesh(lowGeo, mainMat);
    mainBot.position.y = 0.62; fb.add(mainBot);
    const mainMid = new THREE.Mesh(midGeo, mainMat);
    mainMid.position.y = 1.95; fb.add(mainMid);
    const mainTop = new THREE.Mesh(topGeo, mainMat);
    mainTop.position.y = 3.31; fb.add(mainTop);
    const edgeMat = new THREE.LineBasicMaterial({ color: '#d4f6ff', transparent: true, opacity: 0.62 });
    [
      [lowGeo, 0.62],
      [midGeo, 1.95],
      [topGeo, 3.31],
    ].forEach(([geo, py]) => {
      const ln = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 12), edgeMat);
      ln.position.y = py;
      fb.add(ln);
    });
  });

  // 內部發光晶核（底部偏亮青藍、上半偏夢幻紫藍）
  const innerMat = new THREE.MeshBasicMaterial({
    map: facetTex, color: '#a8d4ff', transparent: true, opacity: 0.42,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const innerCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), innerMat);
  innerCore.scale.set(0.82, 2.05, 0.82);
  innerCore.position.y = 1.92;
  coreWrap.add(innerCore);

  // ---- D. 水晶內部星光＋外圍細緻星光點 ----
  const starTex = getCrystalStarTex();
  const centerStar = new THREE.Sprite(new THREE.SpriteMaterial({
    map: starTex, color: '#ffffff', transparent: true, opacity: 0.96,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  centerStar.position.set(0, 2.02, 0.08);
  centerStar.scale.set(1.55, 1.55, 1);
  coreWrap.add(centerStar);

  const innerStars = [];
  const innerStarDefs = [
    [-0.36, 2.55, 0.28, 0.56, '#e6f8ff'],
    [0.40, 2.38, -0.22, 0.48, '#ffdfff'],
    [-0.28, 1.52, -0.30, 0.52, '#a8f4ff'],
    [0.34, 1.38, 0.34, 0.58, '#c2f0ff'],
    [0.05, 2.95, 0.16, 0.44, '#ffffff'],
    [-0.44, 1.95, 0.10, 0.42, '#d8c4ff'],
    [0.24, 1.75, -0.36, 0.46, '#9ceeff'],
  ];
  innerStarDefs.forEach(([sx, sy, sz, sc, col], idx) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: starTex, color: col, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    sp.position.set(sx, sy, sz);
    sp.scale.set(sc, sc, 1);
    sp.userData = { baseSc: sc, phase: idx * 1.15 };
    coreWrap.add(sp);
    innerStars.push(sp);
  });

  g.add(coreWrap);

  // 環繞水晶的細緻星光微粒（輕盈透亮，不搶主水晶輪廓）
  const shards = [];
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: starTex, color: i % 2 === 0 ? '#a8f4ff' : '#e6ccff', transparent: true, opacity: 0.82,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    const sc = 0.28 + (i % 3) * 0.11;
    sp.scale.set(sc, sc, 1);
    sp.userData = { r: 1.25 + (i % 3) * 0.26, y0: 0.95 + (i % 4) * 0.72, spd: 0.55 + (i % 3) * 0.18, phase: i * 0.88, baseSc: sc };
    g.add(sp);
    shards.push(sp);
  }

  g.scale.setScalar(scale);
  g.userData = { core: crysHost, coreWrap, mainMat, innerCore, centerStar, innerStars, botGlowDisc, botAura, shards, ringM };
  return g;
}

// 3) 金髮小精靈公主（stage_escort.jpg：金髮、小皇冠、透明蝴蝶翅膀、粉藍漸層裙、受擊驚嘆號）
function buildFairyMesh() {
  const g = new THREE.Group();
  const bodyG = new THREE.Group();
  bodyG.position.y = 0.08;
  g.add(bodyG);

  const ud = { body: bodyG, bodice: null, wL: null, wR: null, legL: null, legR: null, halo: null, aura: null, exclaim: null };

  const buildFallback = (fb) => {
    // 可愛小腳與腿（會隨前進走路擺動）
    const skinMat = lam('#ffe2c8', '#ffd2b2', 0.12);
    const legs = [];
    [-0.10, 0.10].forEach(x => {
      const legPiv = new THREE.Group();
      legPiv.position.set(x, 0.42, 0);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.36, 7), skinMat);
      leg.position.set(0, -0.18, 0); legPiv.add(leg);
      const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.075, 7, 6), lam('#ffa8d2', '#ff6ea8', 0.2));
      shoe.position.set(0, -0.36, 0.04); legPiv.add(shoe);
      fb.add(legPiv);
      legs.push(legPiv);
    });
    ud.legL = legs[0]; ud.legR = legs[1];

    // 粉藍漸層花瓣裙（上身天藍＋中段柔粉＋下擺漸層花瓣）
    const bodice = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.36, 10), lam('#a6e4ff', '#62baff', 0.28));
    bodice.position.y = 0.78; fb.add(bodice);
    ud.bodice = bodice;
    const skirtUpper = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.44, 12), lam('#ffc4e6', '#ff82c4', 0.26));
    skirtUpper.position.y = 0.52; fb.add(skirtUpper);
    const petalCols = ['#a8ecff', '#ffb8e0', '#d8c4ff', '#bff6dc'];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const pet = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.30, 6), lam(petalCols[i % 4], petalCols[i % 4], 0.24));
      pet.position.set(Math.cos(a) * 0.27, 0.38, Math.sin(a) * 0.27);
      pet.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
      fb.add(pet);
    }
    [-0.28, 0.28].forEach((x, idx) => {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.32, 7), skinMat);
      arm.position.set(x, 0.76, 0.04);
      arm.rotation.z = idx === 0 ? 0.55 : -0.55;
      fb.add(arm);
    });

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), skinMat);
    head.position.y = 1.24; fb.add(head);
    [-0.11, 0.11].forEach(x => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), lam('#3ca2ff', '#1c72e8', 0.35));
      eye.position.set(x, 1.22, 0.27); fb.add(eye);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      hl.position.set(x + 0.02, 1.25, 0.32); fb.add(hl);
      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), lam('#ff9cb4'));
      blush.scale.set(1.2, 0.65, 0.4);
      blush.position.set(x * 1.45, 1.14, 0.26); fb.add(blush);
    });
    [-0.32, 0.32].forEach((x, idx) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 5), skinMat);
      ear.position.set(x, 1.22, 0.02);
      ear.rotation.z = idx === 0 ? 1.25 : -1.25;
      fb.add(ear);
    });

    const hairMat = lam('#ffe068', '#d49a18', 0.22);
    const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
    hairTop.position.set(0, 1.28, -0.02); fb.add(hairTop);
    const hairBack = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.72, 10), hairMat);
    hairBack.position.set(0, 0.92, -0.18); hairBack.rotation.x = -0.22; fb.add(hairBack);
    [-0.24, 0.24].forEach(x => {
      const lock = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.05, 0.46, 7), hairMat);
      lock.position.set(x, 1.06, 0.10); fb.add(lock);
    });

    const crownMat = lam('#ffd84a', '#e89a14', 0.55);
    const crownG = new THREE.Group();
    crownG.position.set(0, 1.60, 0.02);
    const cBand = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.026, 6, 16), crownMat);
    cBand.rotation.x = Math.PI / 2; crownG.add(cBand);
    [-0.08, 0, 0.08].forEach((cx, i) => {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.038, i === 1 ? 0.15 : 0.11, 5), crownMat);
      tip.position.set(cx, i === 1 ? 0.08 : 0.055, 0.11); crownG.add(tip);
    });
    fb.add(crownG);
    ud.halo = crownG;

    const wMat = new THREE.MeshBasicMaterial({
      map: getButterflyWingTex(), color: '#ccf6ff', transparent: true, opacity: 0.78,
      side: THREE.DoubleSide, depthWrite: false,
    });
    const makeWingPair = (sign) => {
      const piv = new THREE.Group();
      piv.position.set(sign * 0.12, 0.88, -0.20);
      const up = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.68), wMat);
      up.position.set(sign * 0.46, 0.26, -0.05);
      up.rotation.z = sign * 0.32;
      if (sign < 0) up.scale.x = -1;
      const lo = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.48), wMat);
      lo.position.set(sign * 0.34, -0.18, -0.04);
      lo.rotation.z = -sign * 0.25;
      if (sign < 0) lo.scale.x = -1;
      piv.add(up, lo);
      return piv;
    };
    ud.wL = makeWingPair(-1); ud.wR = makeWingPair(1);
    fb.add(ud.wL, ud.wR);
  };

  mountSpecialGlb(bodyG, 'sp_princess', buildFallback, null, (glb) => {
    ud.bodice = null; ud.wL = null; ud.wR = null; ud.legL = null; ud.legR = null; ud.halo = null;
    glb.traverse(o => {
      const nm = (o.name || '').toLowerCase();
      if (nm === 'wing_l') ud.wL = o;
      else if (nm === 'wing_r') ud.wR = o;
      else if (nm === 'leg_l') ud.legL = o;
      else if (nm === 'leg_r') ud.legR = o;
      else if (o.isMesh && !ud.bodice) {
        o.material = o.material.clone();
        o.material.userData = { sharedMap: true };
        ud.bodice = o;
      }
    });
  });

  // 腳底暖金微光環
  const aura = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.94, 24), glowMat('#ffd966', 0.48, false));
  aura.rotation.x = -Math.PI / 2; aura.position.y = 0.05; g.add(aura);
  ud.aura = aura;

  // 受擊／警戒頭上冒驚嘆號（!）
  const exclaim = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getExclaimTex(), transparent: true, depthWrite: false,
  }));
  exclaim.scale.set(0.68, 0.68, 1);
  exclaim.position.set(0.28, 2.55, 0);
  exclaim.visible = false;
  g.add(exclaim);
  ud.exclaim = exclaim;

  g.scale.setScalar(1.22);
  g.userData = ud;
  return g;
}

// 4) 紫色漩渦傳送門（stage_escort.jpg：垂直發光紫藍漩渦＋兩側水晶簇）
function buildPortalMesh(color = '#a878ff', isSwirl = true) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.RingGeometry(1.35, 2.15, 32), glowMat('#9a72ff', 0.52, false));
  base.rotation.x = -Math.PI / 2; base.position.y = 0.06; g.add(base);

  if (isSwirl) {
    const swirl = new THREE.Mesh(
      new THREE.PlaneGeometry(4.15, 4.15),
      new THREE.MeshBasicMaterial({
        map: getPortalSwirlTex(), transparent: true, opacity: 0.96,
        side: THREE.DoubleSide, depthWrite: false,
      })
    );
    swirl.position.y = 2.42; g.add(swirl);
    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.94, 0.08, 8, 32),
      glowMat('#d29eff', 0.62, false)
    );
    outerRing.position.y = 2.42; g.add(outerRing);

    // 傳送門石環與左右發光紫水晶簇（優先使用 sp_portal.glb，失敗退回程式水晶簇）
    const frameHost = new THREE.Group();
    g.add(frameHost);
    mountSpecialGlb(frameHost, 'sp_portal', (fb) => {
      const crysMat1 = new THREE.MeshPhongMaterial({
        color: '#a896ff', emissive: '#6e42eb', emissiveIntensity: 0.55,
        transparent: true, opacity: 0.88, flatShading: true, shininess: 100,
      });
      const crysMat2 = new THREE.MeshPhongMaterial({
        color: '#7cd0ff', emissive: '#3e84f2', emissiveIntensity: 0.52,
        transparent: true, opacity: 0.86, flatShading: true, shininess: 100,
      });
      [
        [-1.85, 0.1, 0.25, 0.34, 1.55, 0.28, 0.15, crysMat1],
        [-1.38, 0.1, 0.45, 0.26, 1.05, 0.42, 0.22, crysMat2],
        [-2.15, 0.1, -0.1, 0.22, 0.92, 0.52, -0.1, crysMat2],
        [1.85, 0.1, 0.25, 0.34, 1.55, -0.28, 0.15, crysMat1],
        [1.38, 0.1, 0.45, 0.26, 1.05, -0.42, 0.22, crysMat2],
        [2.15, 0.1, -0.1, 0.22, 0.92, -0.52, -0.1, crysMat2],
      ].forEach(([x, y, z, r, h, rz, rx, mat]) => {
        const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), mat);
        m.position.set(x, y + h * 0.42, z); m.rotation.set(rx, 0, rz); fb.add(m);
      });
    });
    g.userData = { base, arch: swirl, outerRing };
  } else {
    const inner = new THREE.Mesh(new THREE.CircleGeometry(1.4, 28), glowMat('#ffffff', 0.35, true));
    inner.rotation.x = -Math.PI / 2; inner.position.y = 0.05;
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.16, 10, 28), lam(color, color, 0.65));
    arch.position.y = 1.6;
    g.add(inner, arch);
    g.userData = { base, arch };
  }
  return g;
}

// 5) 5 種可愛小動物（stage_rescue.jpg：小兔子、小鹿、小松鼠、小狐狸、小鳥；有 GLB 時自動啟用，否則退回程式造型）
function buildAnimalMesh(kindIdx = 0) {
  const kind = kindIdx % 5; // 0:小兔子, 1:小鹿, 2:小松鼠, 3:小狐狸, 4:小鳥
  const g = new THREE.Group();
  const host = new THREE.Group();
  g.add(host);
  mountSpecialGlb(host, ANIMAL_GLB_KEYS[kind], (fb) => {
    const eyeM = lam('#1c1424');
    const hlM = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const addEyes = (parent, y, z, sep = 0.105, r = 0.048) => {
      [-sep, sep].forEach(x => {
        const e = new THREE.Mesh(new THREE.SphereGeometry(r, 7, 6), eyeM);
        e.position.set(x, y, z); parent.add(e);
        const h = new THREE.Mesh(new THREE.SphereGeometry(r * 0.38, 5, 5), hlM);
        h.position.set(x + r * 0.3, y + r * 0.3, z + r * 0.8); parent.add(h);
      });
    };

    if (kind === 0) {
      const fur = lam('#fff5e4', '#fff0d8', 0.12);
      const pink = lam('#ffa8c2');
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), fur);
      body.scale.set(0.95, 0.92, 1.18); body.position.y = 0.35; fb.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), fur);
      head.position.set(0, 0.64, 0.22); fb.add(head);
      [-0.12, 0.12].forEach((x, idx) => {
        const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.32, 4, 7), fur);
        ear.position.set(x, 1.02, 0.18); ear.rotation.z = idx ? -0.18 : 0.18; fb.add(ear);
        const earIn = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.22, 4, 6), pink);
        earIn.position.set(x, 1.01, 0.22); earIn.rotation.z = idx ? -0.18 : 0.18; fb.add(earIn);
      });
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 5), pink);
      nose.position.set(0, 0.61, 0.49); fb.add(nose);
      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), lam('#ffffff'));
      tail.position.set(0, 0.34, -0.38); fb.add(tail);
      addEyes(fb, 0.68, 0.46, 0.11, 0.048);
    } else if (kind === 1) {
      const brown = lam('#c98548', '#522c0c', 0.08);
      const cream = lam('#fae8cc');
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), brown);
      body.scale.set(0.85, 0.95, 1.25); body.position.y = 0.42; fb.add(body);
      const chest = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), cream);
      chest.position.set(0, 0.44, 0.30); fb.add(chest);
      [[-0.14, 0.56, -0.08], [0.15, 0.54, -0.14], [0.02, 0.58, -0.22]].forEach(([x, y, z]) => {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), cream);
        dot.position.set(x, y, z); fb.add(dot);
      });
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), brown);
      head.position.set(0, 0.78, 0.25); fb.add(head);
      const snout = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), cream);
      snout.position.set(0, 0.72, 0.46); fb.add(snout);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.048, 6, 5), lam('#442616'));
      nose.position.set(0, 0.75, 0.57); fb.add(nose);
      [-0.18, 0.18].forEach((x, idx) => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 6), brown);
        ear.position.set(x, 0.94, 0.16); ear.rotation.z = idx ? -0.65 : 0.65; fb.add(ear);
        const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 0.22, 5), lam('#7c5230'));
        ant.position.set(x * 0.55, 1.06, 0.22); ant.rotation.z = idx ? -0.22 : 0.22; fb.add(ant);
      });
      addEyes(fb, 0.82, 0.47, 0.11, 0.046);
    } else if (kind === 2) {
      const fur = lam('#d67836', '#4a1e04', 0.08);
      const belly = lam('#fff0d6');
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), fur);
      body.scale.set(0.92, 1.05, 0.98); body.position.y = 0.38; fb.add(body);
      const bel = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), belly);
      bel.position.set(0, 0.36, 0.18); fb.add(bel);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), fur);
      head.position.set(0, 0.72, 0.14); fb.add(head);
      [-0.14, 0.14].forEach(x => {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.085, 7, 6), fur);
        ear.position.set(x, 0.96, 0.12); fb.add(ear);
      });
      const t1 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 9, 8), fur);
      t1.position.set(0, 0.42, -0.34); fb.add(t1);
      const t2 = new THREE.Mesh(new THREE.SphereGeometry(0.26, 9, 8), lam('#e48844'));
      t2.position.set(0, 0.74, -0.44); fb.add(t2);
      const t3 = new THREE.Mesh(new THREE.SphereGeometry(0.20, 9, 8), lam('#f09d58'));
      t3.position.set(0, 0.98, -0.30); fb.add(t3);
      addEyes(fb, 0.75, 0.37, 0.105, 0.046);
    } else if (kind === 3) {
      const orange = lam('#ea6e28', '#5c2004', 0.08);
      const white = lam('#fff8ee');
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), orange);
      body.scale.set(0.92, 0.92, 1.22); body.position.y = 0.36; fb.add(body);
      const chest = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), white);
      chest.position.set(0, 0.38, 0.28); fb.add(chest);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), orange);
      head.position.set(0, 0.68, 0.22); fb.add(head);
      const snout = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.24, 7), white);
      snout.rotation.x = Math.PI / 2; snout.position.set(0, 0.62, 0.48); fb.add(snout);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), lam('#281814'));
      nose.position.set(0, 0.63, 0.59); fb.add(nose);
      [-0.16, 0.16].forEach((x, idx) => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.28, 6), orange);
        ear.position.set(x, 0.96, 0.18); ear.rotation.z = idx ? -0.22 : 0.22; fb.add(ear);
      });
      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), orange);
      tail.scale.set(0.85, 0.85, 1.65); tail.position.set(0, 0.38, -0.46); fb.add(tail);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), white);
      tip.position.set(0, 0.42, -0.70); fb.add(tip);
      addEyes(fb, 0.72, 0.46, 0.11, 0.046);
    } else {
      const cream = lam('#f4e6cc', '#524024', 0.06);
      const wingM = lam('#9c6b42');
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), cream);
      body.scale.set(1.0, 1.15, 0.95); body.position.y = 0.44; fb.add(body);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48), wingM);
      cap.position.set(0, 0.56, -0.03); fb.add(cap);
      [-0.31, 0.31].forEach((x, idx) => {
        const w = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), wingM);
        w.scale.set(0.45, 1.35, 0.9); w.position.set(x, 0.44, 0); w.rotation.z = idx ? -0.18 : 0.18; fb.add(w);
      });
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.16, 5), lam('#ff9e32'));
      beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.56, 0.36); fb.add(beak);
      addEyes(fb, 0.62, 0.31, 0.125, 0.056);
    }
  });
  g.scale.setScalar(1.18);
  return g;
}

// 6) 木頭方籠（stage_rescue.jpg：木頂＋木框＋鐵欄杆＋可打開的前門；優先用 GLB，失敗退回程式造型）
function buildCageMesh(timed = false, animalIdx = 0) {
  const g = new THREE.Group();
  const woodMat = lam(timed ? '#c96f32' : '#ab6f3b', timed ? '#7a2c08' : '#261408', timed ? 0.25 : 0.08);
  const woodDark = lam(timed ? '#9c4e1c' : '#855226');
  const ironMat = lam('#5d687a', '#161c2a', 0.12);
  const tint = timed ? '#ffb480' : null;

  const bodyHost = new THREE.Group();
  g.add(bodyHost);
  mountSpecialGlb(bodyHost, 'sp_cage_body', (fb) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.18, 1.88), woodDark);
    base.position.y = 0.09; fb.add(base);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.20, 1.98), woodMat);
    top.position.y = 1.78; fb.add(top);
    const topTrim = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.08, 1.72), woodDark);
    topTrim.position.y = 1.90; fb.add(topTrim);
    const cornerGeo = new THREE.BoxGeometry(0.18, 1.74, 0.18);
    [[-0.84, -0.84], [0.84, -0.84], [-0.84, 0.84], [0.84, 0.84]].forEach(([x, z]) => {
      const p = new THREE.Mesh(cornerGeo, woodMat);
      p.position.set(x, 0.94, z); fb.add(p);
    });
    const barGeo = new THREE.CylinderGeometry(0.042, 0.042, 1.62, 6);
    for (let i = -2; i <= 2; i++) {
      const off = i * 0.28;
      [[-0.84, off], [0.84, off], [off, -0.84]].forEach(([x, z]) => {
        const b = new THREE.Mesh(barGeo, ironMat);
        b.position.set(x, 0.94, z); fb.add(b);
      });
    }
  }, tint);

  // 前方鉸鏈門（樞紐在右前角柱，打破後向外敞開！）
  const doorPivot = new THREE.Group();
  doorPivot.position.set(0.84, 0, 0.84);
  g.add(doorPivot);
  mountSpecialGlb(doorPivot, 'sp_cage_door', (fb) => {
    const barGeo = new THREE.CylinderGeometry(0.042, 0.042, 1.62, 6);
    const dTop = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.11, 0.10), woodMat);
    dTop.position.set(-0.84, 1.66, 0); fb.add(dTop);
    const dBot = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.11, 0.10), woodMat);
    dBot.position.set(-0.84, 0.22, 0); fb.add(dBot);
    const dSide = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.54, 0.10), woodMat);
    dSide.position.set(-1.56, 0.94, 0); fb.add(dSide);
    for (let k = 1; k <= 4; k++) {
      const b = new THREE.Mesh(barGeo, ironMat);
      b.position.set(-k * 0.30, 0.94, 0); fb.add(b);
    }
  }, tint);

  // 裡面關著的小動物
  const animal = buildAnimalMesh(animalIdx);
  animal.position.y = 0.18;
  g.add(animal);

  // 打開後的金色光芒底墊
  const openGlow = new THREE.Mesh(new THREE.CircleGeometry(1.15, 20), glowMat('#ffe888', 0.52, true));
  openGlow.rotation.x = -Math.PI / 2; openGlow.position.y = 0.20;
  openGlow.visible = false;
  g.add(openGlow);

  const ringM = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.55, 24), glowMat(timed ? '#ff8844' : '#ffe066', 0.45));
  ringM.rotation.x = -Math.PI / 2; ringM.position.y = 0.04; g.add(ringM);

  g.userData = { animal, ringM, doorPivot, openGlow };
  return g;
}

// 7) 機關開門：刻符文大石門（stage_puzzle.jpg：石拱門框、金色發光縫、兩側矮石牆與火盆；優先用 GLB）
function buildDoorMesh() {
  const g = new THREE.Group();
  const stoneM = lam('#a6a8b2', '#28243a', 0.12);
  const stoneDark = lam('#828490', '#201c30', 0.12);
  const mossM = lam('#62a84a');

  const frameHost = new THREE.Group();
  g.add(frameHost);
  mountSpecialGlb(frameHost, 'sp_door_frame', (fb) => {
    [-2.65, 2.65].forEach(x => {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.65, 1.45), stoneDark);
      base.position.set(x, 0.325, 0); fb.add(base);
      const pil = new THREE.Mesh(new THREE.BoxGeometry(1.08, 3.6, 1.25), stoneM);
      pil.position.set(x, 2.35, 0); fb.add(pil);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.42, 1.38), stoneDark);
      cap.position.set(x, 4.25, 0); fb.add(cap);
    });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.62, 8, 18, Math.PI), stoneM);
    arch.position.set(0, 4.15, 0); fb.add(arch);
    const keyS = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.3, 1.35), stoneDark);
    keyS.position.set(0, 6.85, 0); fb.add(keyS);
    [-4.3, 4.3].forEach((wx, idx) => {
      const w1 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 1.05), stoneM);
      w1.position.set(wx, 1.2, -0.1); fb.add(w1);
      const w2 = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 1.0), stoneDark);
      w2.position.set(wx + (idx ? 1.8 : -1.8), 0.7, 0.05); fb.add(w2);
      const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), mossM);
      moss.scale.set(1.4, 0.55, 0.9); moss.position.set(wx, 2.45, 0.15); fb.add(moss);
    });
  });

  // 左右石門扇（刻符文＋金色發光縫）
  const leftLeaf = new THREE.Group();
  leftLeaf.position.set(-1.14, 2.2, 0);
  g.add(leftLeaf);
  mountSpecialGlb(leftLeaf, 'sp_door_leaf_l', (fb) => {
    const leafLMat = new THREE.MeshLambertMaterial({ map: getStoneDoorTex('L'), emissive: '#644610', emissiveIntensity: 0.28 });
    fb.add(new THREE.Mesh(new THREE.BoxGeometry(2.25, 4.4, 0.52), leafLMat));
  });

  const rightLeaf = new THREE.Group();
  rightLeaf.position.set(1.14, 2.2, 0);
  g.add(rightLeaf);
  mountSpecialGlb(rightLeaf, 'sp_door_leaf_r', (fb) => {
    const leafRMat = new THREE.MeshLambertMaterial({ map: getStoneDoorTex('R'), emissive: '#644610', emissiveIntensity: 0.28 });
    fb.add(new THREE.Mesh(new THREE.BoxGeometry(2.25, 4.4, 0.52), leafRMat));
  });

  // 中央金色發光門縫與菱形核心
  const seamGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 4.3), glowMat('#ffe882', 0.92, true));
  seamGlow.position.set(0, 2.2, 0.30);
  const lockOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), lam('#ffe878', '#ffae22', 0.95));
  lockOrb.scale.set(0.75, 1.25, 0.45);
  lockOrb.position.set(0, 2.35, 0.35);

  // 門前兩側裝飾石座火炬
  [-3.85, 3.85].forEach((tx, idx) => {
    const tHost = new THREE.Group();
    tHost.position.set(tx, 0, 1.35);
    g.add(tHost);
    mountSpecialGlb(tHost, 'sp_torch', (fb) => {
      const tBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.54, 1.15, 8), stoneDark);
      tBase.position.y = 0.58; fb.add(tBase);
      const tBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.36, 0.38, 8), stoneM);
      tBowl.position.y = 1.32; fb.add(tBowl);
    });
    if (idx === 1) {
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.92, 8), lam('#ff9933', '#ff5a10', 0.95));
      fl.position.set(tx, 1.98, 1.35); g.add(fl);
      const flIn = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.58, 7), new THREE.MeshBasicMaterial({ color: '#fff2a6' }));
      flIn.position.set(tx, 1.88, 1.35); g.add(flIn);
    }
  });

  g.add(seamGlow, lockOrb);
  g.userData = { leftLeaf, rightLeaf, lockOrb, seamGlow };
  return g;
}

function buildChestMesh() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.88, 1.08), new THREE.MeshLambertMaterial({ map: getWoodPlankTex(), emissive: '#422004', emissiveIntensity: 0.22 }));
  box.position.y = 0.46; g.add(box);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.36, 1.14), lam('#ffd24d', '#d88c14', 0.48));
  lid.position.y = 1.05; g.add(lid);
  const glow = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.75, 28), glowMat('#ffe066', 0.72, true));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.05; g.add(glow);
  g.userData = { lid, glow };
  return g;
}

// 8) 方形符文地板（stage_puzzle.jpg：方形石板＋踩亮時藍白光柱）
function buildRunePadMesh(color) {
  const g = new THREE.Group();
  const offMat = new THREE.MeshLambertMaterial({ map: getRuneSlabTex(false) });
  const litMat = new THREE.MeshBasicMaterial({ map: getRuneSlabTex(true), transparent: true, opacity: 0 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.16, 2.35), offMat);
  base.position.y = 0.08; g.add(base);
  const litTop = new THREE.Mesh(new THREE.PlaneGeometry(2.38, 2.38), litMat);
  litTop.rotation.x = -Math.PI / 2; litTop.position.y = 0.175; g.add(litTop);
  // 踩亮時的通透漸層藍白光柱（底亮頂淡，對照 stage_puzzle.jpg）
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.96, 1.08, 3.4, 18, 1, true),
    new THREE.MeshBasicMaterial({
      map: getLightBeamTex(), color: '#84e6ff', transparent: true, opacity: 0,
      side: THREE.DoubleSide, depthWrite: false,
    })
  );
  beam.position.y = 1.86; g.add(beam);
  const innerBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.50, 0.62, 2.8, 14, 1, true),
    new THREE.MeshBasicMaterial({
      map: getLightBeamTex(), color: '#ffffff', transparent: true, opacity: 0,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
    })
  );
  innerBeam.position.y = 1.56; g.add(innerBeam);
  g.userData = { disc: litTop, beam, innerBeam, col: color };
  return g;
}

// 9) 有花紋的石塊（stage_puzzle.jpg；優先用 GLB）
function buildPushBlockMesh() {
  const g = new THREE.Group();
  const cube = new THREE.Group();
  g.add(cube);
  mountSpecialGlb(cube, 'sp_block', (fb) => {
    const blkMat = new THREE.MeshLambertMaterial({ map: getPushBlockTex(), emissive: '#3a3420', emissiveIntensity: 0.14 });
    const c = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.62, 1.72), blkMat);
    c.position.y = 0.81; fb.add(c);
  });
  const rim = new THREE.Mesh(new THREE.RingGeometry(1.08, 1.32, 4), glowMat('#ffe882', 0.45, true));
  rim.rotation.x = -Math.PI / 2; rim.rotation.z = Math.PI / 4; rim.position.y = 0.04; g.add(rim);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), lam('#9aeaff', '#48b8ff', 0.85));
  gem.position.y = 1.85; g.add(gem);
  g.userData = { cube, gem };
  return g;
}

// 10) 石座火炬（stage_puzzle.jpg；優先用 GLB）
function buildTorchMesh() {
  const g = new THREE.Group();
  const stoneM = lam('#949088');
  const stoneD = lam('#726e68');
  const baseHost = new THREE.Group();
  g.add(baseHost);
  mountSpecialGlb(baseHost, 'sp_torch', (fb) => {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.58, 0.34, 8), stoneD);
    base.position.y = 0.17; fb.add(base);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 0.92, 8), stoneM);
    post.position.y = 0.78; fb.add(post);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.32, 0.36, 8), stoneD);
    bowl.position.y = 1.40; fb.add(bowl);
  });
  const flameG = new THREE.Group();
  flameG.position.y = 1.62;
  const fOut = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.05, 8), lam('#ff922b', '#ff5210', 0.95));
  fOut.position.y = 0.45; flameG.add(fOut);
  const fIn = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.65, 7), new THREE.MeshBasicMaterial({ color: '#fff5b0' }));
  fIn.position.y = 0.34; flameG.add(fIn);
  const fGlow = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 6), glowMat('#ffaa44', 0.35, true));
  fGlow.position.y = 0.46; flameG.add(fGlow);
  flameG.visible = false; g.add(flameG);
  const ringM = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.15, 24), glowMat('#ff9933', 0.28));
  ringM.rotation.x = -Math.PI / 2; ringM.position.y = 0.05; g.add(ringM);
  g.userData = { flame: flameG, ringM };
  return g;
}

// 11) 藍紫發光水晶開關（優先使用 sp_crystal_switch.glb 刻紋石台，上層保留互動變色多面水晶球）
function buildSwitchMesh() {
  const g = new THREE.Group();
  const pedHost = new THREE.Group();
  g.add(pedHost);
  mountSpecialGlb(pedHost, 'sp_crystal_switch', (fb) => {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.78, 0.92, 8), lam('#8e909e'));
    ped.position.y = 0.46; fb.add(ped);
  });
  const crys = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.58, 0),
    new THREE.MeshPhongMaterial({
      color: '#8aa4ff', emissive: '#5844e8', emissiveIntensity: 0.62,
      transparent: true, opacity: 0.90, flatShading: true, shininess: 110,
    })
  );
  crys.position.y = 1.88; g.add(crys);
  const ringM = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.38, 24), glowMat('#78c8ff', 0.58, true));
  ringM.rotation.x = -Math.PI / 2; ringM.position.y = 0.05; g.add(ringM);
  g.userData = { crys, ringM };
  return g;
}

// 12) 可愛魔法砲台（stage_survive.jpg：石灰色圓筒、紫水晶頂、金色環、紫色發光眼；優先用 GLB）
function buildTurretMesh() {
  const g = new THREE.Group();
  const host = new THREE.Group();
  g.add(host);
  mountSpecialGlb(host, 'sp_turret', (fb) => {
    const stoneM = lam('#989eb2', '#26223a', 0.14);
    const stoneDark = lam('#787e92', '#1c1830', 0.12);
    const goldM = lam('#f2c244', '#a46a0c', 0.34);
    const eyeM = lam('#d694ff', '#a84cff', 0.92);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 1.02, 0.45, 10), stoneDark);
    base.position.y = 0.225; fb.add(base);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.48, 0.46), stoneM);
      foot.position.set(Math.cos(a) * 0.82, 0.26, Math.sin(a) * 0.82);
      foot.rotation.y = -a + Math.PI / 2;
      fb.add(foot);
    }
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 1.05, 12), stoneM);
    body.position.y = 0.96; fb.add(body);
    const ringBot = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.075, 8, 20), goldM);
    ringBot.rotation.x = Math.PI / 2; ringBot.position.y = 0.54; fb.add(ringBot);
    const ringTop = new THREE.Mesh(new THREE.TorusGeometry(0.69, 0.08, 8, 20), goldM);
    ringTop.rotation.x = Math.PI / 2; ringTop.position.y = 1.48; fb.add(ringTop);
    [-0.58, 0.58].forEach(x => {
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.04, 7, 14), goldM);
      bezel.rotation.y = Math.PI / 2; bezel.position.set(x * 1.12, 1.08, 0.18); fb.add(bezel);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), eyeM);
      eye.position.set(x * 1.10, 1.08, 0.18); fb.add(eye);
    });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 0.22, 8), goldM);
    crown.position.y = 1.60; fb.add(crown);
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshPhongMaterial({
        color: '#cf8aff', emissive: '#943eff', emissiveIntensity: 0.78,
        transparent: true, opacity: 0.92, flatShading: true, shininess: 110,
      })
    );
    crystal.scale.set(0.95, 1.42, 0.95);
    crystal.position.y = 2.08; fb.add(crystal);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.72, 10), stoneDark);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 1.06, 0.68); fb.add(barrel);
    const muzzleRim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.06, 7, 16), goldM);
    muzzleRim.position.set(0, 1.06, 1.04); fb.add(muzzleRim);
  });

  const muzzleCore = new THREE.Mesh(new THREE.CircleGeometry(0.22, 12), glowMat('#ffd978', 0.85, true));
  muzzleCore.position.set(0, 1.06, 1.11); g.add(muzzleCore);

  g.scale.setScalar(1.06);
  g.userData = { orb: host, barrel: host, muzzleCore };
  return g;
}

// 閃避生存中央低調旋轉魔陣核心（不擋視線）
function buildSurviveCoreMesh() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.48, 28), glowMat('#c882ff', 0.45, true));
  base.rotation.x = -Math.PI / 2; base.position.y = 0.05;
  const body = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.55, 0),
    new THREE.MeshPhongMaterial({ color: '#d494ff', emissive: '#9642ff', emissiveIntensity: 0.75, transparent: true, opacity: 0.86, flatShading: true })
  );
  body.scale.set(0.85, 1.4, 0.85); body.position.y = 1.65;
  const crown = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 8, 24), glowMat('#ff88cc', 0.75, true));
  crown.rotation.x = Math.PI / 2; crown.position.y = 1.65;
  g.add(base, body, crown);
  g.userData = { body, crown, base };
  return g;
}

function buildHintBeacon() {
  const g = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.1, 8), lam('#ffe044', '#ffaa00', 0.9));
  cone.rotation.x = Math.PI; cone.position.y = 3.4;
  const ringM = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.55, 24), glowMat('#ffe044', 0.75, true));
  ringM.rotation.x = -Math.PI / 2; ringM.position.y = 0.07;
  g.add(cone, ringM);
  g.visible = false;
  g.userData = { cone, ringM };
  return g;
}

// 強化閃避生存預警外觀（紅色符文圈、亮框直線、亮框扇形，對照 stage_survive.jpg）
function decorateSurviveTelegraph(t, kind, spec = {}) {
  if (!t || !t.g) return;
  if (kind === 'circle') {
    const r = spec.r || t.radius || 2.4;
    const runePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(r * 2.24, r * 2.24),
      new THREE.MeshBasicMaterial({
        map: getRuneCircleWarnTex(), transparent: true, opacity: 0.96, depthWrite: false,
      })
    );
    runePlane.rotation.x = -Math.PI / 2;
    runePlane.position.y = 0.075;
    t.g.add(runePlane);
  } else if (kind === 'rect') {
    const len = spec.len || 24, w = spec.w || 2.2;
    const edgeMat = glowMat('#ff5c42', 0.92, false);
    [-w * 0.5, w * 0.5].forEach(ez => {
      const rail = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.22), edgeMat);
      rail.rotation.x = -Math.PI / 2;
      rail.position.set(len * 0.5, 0.075, ez);
      t.g.add(rail);
    });
    const tip = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.56, 4), edgeMat);
    tip.rotation.x = -Math.PI / 2;
    tip.position.set(len - 1.1, 0.08, 0);
    t.g.add(tip);
  } else if (kind === 'arc') {
    const R = spec.R || 11, arc = spec.arc || 1.2;
    const edgeMat = glowMat('#ff5c42', 0.92, false);
    const outerArc = new THREE.Mesh(new THREE.RingGeometry(R - 0.22, R + 0.06, 28, 1, -arc / 2, arc), edgeMat);
    outerArc.rotation.x = -Math.PI / 2; outerArc.position.y = 0.075;
    t.g.add(outerArc);
    [-arc / 2, arc / 2].forEach(a => {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(R, 0.22), edgeMat);
      side.rotation.x = -Math.PI / 2;
      side.rotation.z = -a;
      side.position.set(Math.cos(a) * R * 0.5, 0.075, Math.sin(a) * R * 0.5);
      t.g.add(side);
    });
  }
}

// ================= 主管理器（特殊關卡） =================

export function createSpecialManager(ctx) {
  let active = null;       // 當前特殊關狀態物件
  let bonusMimicSpawned = false;
  let bonusMimicLoot = { coins: 0, stones: 0 };
  let introTimer1 = null, introTimer2 = null;

  const $id = (id) => document.getElementById(id);

  // ---------- 統一上方任務列（半透明圓角深紫框＋白字標題＋藍色進度條） ----------
  function setHud(titleHtml, frac = 0, subHtml = '', show = true) {
    const el = $id('sp-hud');
    if (!el) return;
    el.classList.toggle('hidden', !show);
    if (!show) return;
    const pct = clamp(frac * 100, 0, 100).toFixed(1);
    el.innerHTML =
      `<div class="sp-hud-title">${titleHtml}</div>` +
      `<div class="sp-hud-bar"><i style="width:${pct}%"></i></div>` +
      (subHtml ? `<div class="sp-hud-sub">${subHtml}</div>` : '');
  }

  // ---------- 開場說明大字（1.5 秒後縮成上方任務列，不長時間擋畫面） ----------
  function clearIntro() {
    if (introTimer1) { clearTimeout(introTimer1); introTimer1 = null; }
    if (introTimer2) { clearTimeout(introTimer2); introTimer2 = null; }
    const el = $id('sp-intro');
    if (el) { el.classList.remove('show', 'shrink'); el.classList.add('hidden'); }
  }
  function showSpecialIntro(icon, name, introText) {
    clearIntro();
    const hud = $id('hud');
    if (!hud) return;
    let el = $id('sp-intro');
    if (!el) {
      el = document.createElement('div');
      el.id = 'sp-intro';
      el.className = 'hidden';
      hud.appendChild(el);
    }
    el.innerHTML = `<div class="spi-t">${icon} ${name}</div>` + (introText ? `<div class="spi-d">${introText}</div>` : '');
    el.classList.remove('hidden', 'shrink');
    void el.offsetWidth;
    el.classList.add('show');
    introTimer1 = setTimeout(() => {
      el.classList.add('shrink');
      const bar = $id('sp-hud');
      if (bar) {
        bar.classList.add('sp-pop');
        setTimeout(() => bar.classList.remove('sp-pop'), 360);
      }
      introTimer2 = setTimeout(() => {
        el.classList.remove('show', 'shrink');
        el.classList.add('hidden');
      }, 380);
    }, 1500);
  }

  // ---------- 輔助：場地邊緣方向箭頭（DOM） ----------
  function ensureArrowBox() {
    let el = $id('sp-arrows');
    if (!el && $id('hud')) {
      el = document.createElement('div');
      el.id = 'sp-arrows';
      $id('hud').appendChild(el);
    }
    return el;
  }
  function renderArrows(targets) {
    const box = ensureArrowBox();
    if (!box) return;
    if (!targets || !targets.length) { box.innerHTML = ''; return; }
    const w = window.innerWidth, h = window.innerHeight, pad = 42;
    let html = '';
    for (const tg of targets) {
      const [sx, sy, vis] = ctx.toScreen(new THREE.Vector3(tg.x, 1.0, tg.z));
      const inInner = vis && sx > w * 0.14 && sx < w * 0.86 && sy > h * 0.18 && sy < h * 0.84;
      if (inInner && !tg.force) continue;
      let dx = sx - w / 2, dy = sy - h / 2;
      if (!vis) { dx = -dx; dy = -dy; }
      const ang = Math.atan2(dy, dx);
      const cx = clamp(w / 2 + Math.cos(ang) * (w / 2 - pad), pad, w - pad);
      const cy = clamp(h / 2 + Math.sin(ang) * (h / 2 - pad), pad + 54, h - pad);
      const deg = (ang * 180 / Math.PI) + 90;
      html += `<div class="sp-arr" style="left:${cx.toFixed(0)}px;top:${cy.toFixed(0)}px;--ac:${tg.color || '#ff5248'}"><i style="transform:rotate(${deg.toFixed(0)}deg)">▲</i>${tg.label ? `<span>${tg.label}</span>` : ''}</div>`;
    }
    box.innerHTML = html;
  }

  function setSurviveButtonsLocked(locked) {
    const ids = ['b-atk', 'b-s1', 'b-s2', 'b-s3', 'b-s4', 'b-s5', 'b-s6'];
    ids.forEach(id => {
      const b = $id(id);
      if (b) b.classList.toggle('sp-disabled', !!locked);
    });
  }

  // 守護水晶專用：畫面邊緣半透明紅色箭頭（指向場地中央，標出怪物來的方向；上限 4 個、不閃爍刺眼）
  function renderCrystalEdgeArrows(sources) {
    const box = ensureArrowBox();
    if (!box) return;
    if (!sources || !sources.length) { box.innerHTML = ''; return; }
    const w = window.innerWidth, h = window.innerHeight;
    const [cx0, cy0, cVis] = ctx.toScreen(new THREE.Vector3(0, 0.8, -0.5));
    const centerX = cVis ? clamp(cx0, w * 0.25, w * 0.75) : w * 0.5;
    const centerY = cVis ? clamp(cy0, h * 0.25, h * 0.72) : h * 0.48;

    // 依方向分 8 個扇區聚合去重，避免箭頭過多
    const buckets = new Map();
    for (const s of sources) {
      const [sx, sy, vis] = ctx.toScreen(new THREE.Vector3(s.x, 0.8, s.z));
      let vx = sx - centerX, vy = sy - centerY;
      if (!vis) { vx = -vx; vy = -vy; }
      const len = Math.hypot(vx, vy);
      if (len < 30) continue;
      const ang = Math.atan2(vy, vx);
      // 避開正上方任務列區塊（-118° ~ -62°）以免重疊 HUD
      if (ang > -2.06 && ang < -1.08) continue;
      const sector = ((Math.round((ang / (Math.PI * 2)) * 8) % 8) + 8) % 8;
      const cur = buckets.get(sector);
      const weight = s.weight || 1;
      if (!cur) buckets.set(sector, { vx: (vx / len) * weight, vy: (vy / len) * weight, w: weight });
      else { cur.vx += (vx / len) * weight; cur.vy += (vy / len) * weight; cur.w += weight; }
    }

    const picked = [...buckets.values()].sort((a, b) => b.w - a.w).slice(0, 4);
    const padX = 48, padTop = 132, padBot = 56;
    let html = '';
    for (let idx = 0; idx < picked.length; idx++) {
      const item = picked[idx];
      const ang = Math.atan2(item.vy, item.vx);
      const ux = Math.cos(ang), uy = Math.sin(ang);
      // 投射到安全螢幕邊緣矩形上
      const rx = ux > 0 ? (w - padX - centerX) / ux : (ux < 0 ? (padX - centerX) / ux : 1e9);
      const ry = uy > 0 ? (h - padBot - centerY) / uy : (uy < 0 ? (padTop - centerY) / uy : 1e9);
      const t = Math.min(Math.abs(rx), Math.abs(ry));
      let px = clamp(centerX + ux * t, padX, w - padX);
      let py = clamp(centerY + uy * t, padTop, h - padBot);
      // 避開右下角技能按鈕群與正下方血瓶按鈕
      if (px > w - 235 && py > h - 220) {
        if (ux > uy) py = Math.min(py, h - 236);
        else px = Math.min(px, w - 252);
      }
      if (Math.abs(px - w / 2) < 64 && py > h - 108) {
        px = px < w / 2 ? w / 2 - 76 : w / 2 + 76;
      }
      // 箭頭指向水晶（由邊緣朝中央）
      const inDeg = Math.atan2(centerY - py, centerX - px) * 180 / Math.PI;
      const gid = `crArrG${idx}`;
      html += `<div class="sp-arr-edge" style="left:${px.toFixed(0)}px;top:${py.toFixed(0)}px;transform:translate(-50%,-50%) rotate(${inDeg.toFixed(1)}deg)">` +
        `<svg viewBox="0 0 74 44" width="74" height="44" aria-hidden="true">` +
        `<defs><linearGradient id="${gid}" x1="0%" y1="50%" x2="100%" y2="50%">` +
        `<stop offset="0%" stop-color="#ff5a48" stop-opacity="0.18"/>` +
        `<stop offset="65%" stop-color="#ff624e" stop-opacity="0.66"/>` +
        `<stop offset="100%" stop-color="#ff9878" stop-opacity="0.86"/>` +
        `</linearGradient></defs>` +
        `<path d="M4 14 L42 14 L42 4 L70 22 L42 40 L42 30 L4 30 Z" fill="url(#${gid})" stroke="rgba(255,216,200,0.62)" stroke-width="2" stroke-linejoin="round"/>` +
        `</svg></div>`;
    }
    box.innerHTML = html;
  }

  function makeBar(label, cls = '') {
    const el = document.createElement('div');
    el.className = 'ebar sp-bar ' + cls;
    el.innerHTML = (label ? `<b>${label}</b>` : '') + '<div><i></i></div>';
    ctx.fxLayer.appendChild(el);
    return el;
  }
  function updateBarPos(bar, x, y, z, frac) {
    if (!bar) return;
    const [sx, sy, vis] = ctx.toScreen(new THREE.Vector3(x, y, z));
    const minY = bar.classList.contains('crystal-bar') ? 118 : 106;
    bar.style.left = sx + 'px';
    bar.style.top = Math.max(minY, sy) + 'px';
    bar.style.display = vis ? '' : 'none';
    const fill = bar.querySelector('i');
    if (fill) fill.style.width = clamp(frac * 100, 0, 100) + '%';
  }

  // 短生命週期裝飾粒子（救援愛心、寶箱怪煙塵）
  function spawnSpriteFx(tex, pos, vy = 1.2, life = 1.0, scale = 0.55) {
    if (!active) return;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.95, depthWrite: false }));
    sp.position.copy(pos);
    sp.scale.set(scale, scale, 1);
    ctx.scene.add(sp);
    active.fxItems.push({ obj: sp, vy, vx: rand(-0.35, 0.35), vz: rand(-0.35, 0.35), t: 0, life, s0: scale, grow: 0.35 });
  }
  function spawnDustPuff(pos) {
    if (!active) return;
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 7, 6),
      new THREE.MeshBasicMaterial({ color: '#ece2cc', transparent: true, opacity: 0.62, depthWrite: false })
    );
    m.position.set(pos.x + rand(-0.3, 0.3), 0.25, pos.z + rand(-0.3, 0.3));
    ctx.scene.add(m);
    active.fxItems.push({ obj: m, vy: 0.45, vx: rand(-0.4, 0.4), vz: rand(-0.4, 0.4), t: 0, life: 0.65, s0: 1, grow: 1.35, isMesh: true });
  }
  function updateFxItems(dt) {
    if (!active || !active.fxItems) return;
    for (let i = active.fxItems.length - 1; i >= 0; i--) {
      const f = active.fxItems[i];
      f.t += dt;
      const k = f.t / f.life;
      f.obj.position.x += f.vx * dt;
      f.obj.position.y += f.vy * dt;
      f.obj.position.z += f.vz * dt;
      const sc = f.s0 * (1 + k * f.grow);
      if (f.isMesh) {
        f.obj.scale.setScalar(sc);
        f.obj.material.opacity = 0.62 * (1 - k);
      } else {
        f.obj.scale.set(sc, sc, 1);
        f.obj.material.opacity = 1 - k * k;
      }
      if (k >= 1) {
        ctx.scene.remove(f.obj);
        disposeObj(f.obj);
        active.fxItems.splice(i, 1);
      }
    }
  }

  // 一般關 5% 驚喜寶箱怪
  function maybeSpawnBonusMimic(waveIdx) {
    if (!ctx.isBeta() || active || ctx.isCoop() || ctx.getMode() !== 'main') return;
    if (ctx.P.isBossStage(ctx.getStage())) return;
    if (bonusMimicSpawned || waveIdx !== 2) return;
    if (Math.random() >= 0.05) return;
    bonusMimicSpawned = true;
    const a = rand(0, Math.PI * 2), p = new THREE.Vector3(Math.cos(a) * 11, 0, Math.sin(a) * 11);
    const e = ctx.spawnEnemy('mimic', p, false, false);
    e.hp = e.maxHp = Math.max(120, Math.round(e.maxHp * 0.38));
    e.isMimic = true;
    e.bonusMimic = true;
    e.mimicLife = 22;
    e.mimicNextDrop = 0.7;
    e.mimicTrickCd = 4;
    ctx.banner('✨ 驚喜事件！野生寶箱怪出現了，快打牠！', 1.6);
    ctx.ring(p, '#ffd24d', 3.5, 0.6);
  }

  // ================= 特殊關卡通用清理 =================

  function cleanupSpecial() {
    clearIntro();
    if (active) {
      if (active.meshes) active.meshes.forEach(m => { ctx.scene.remove(m); disposeObj(m); });
      if (active.bars) active.bars.forEach(b => b && b.remove());
      if (active.coins) active.coins.forEach(c => { ctx.scene.remove(c.g); disposeObj(c.g); });
      if (active.fxItems) active.fxItems.forEach(f => { ctx.scene.remove(f.obj); disposeObj(f.obj); });
      if (active.beamMesh) { ctx.scene.remove(active.beamMesh); disposeObj(active.beamMesh); }
      if (active.hintBeacon) { ctx.scene.remove(active.hintBeacon); disposeObj(active.hintBeacon); }
      if (active.curPuzzle) {
        if (active.curPuzzle.meshes) active.curPuzzle.meshes.forEach(m => { ctx.scene.remove(m); disposeObj(m); });
        if (active.curPuzzle.bars) active.curPuzzle.bars.forEach(b => b && b.remove());
      }
    }
    active = null;
    bonusMimicSpawned = false;
    bonusMimicLoot = { coins: 0, stones: 0 };
    setHud('', 0, '', false);
    renderArrows([]);
    setSurviveButtonsLocked(false);
  }

  // ================= 6 種特殊關初始化 =================

  function pickStageMob(stage, idx = 0) {
    const sm = ctx.stageMon(stage);
    const arr = [sm.A, sm.B, sm.C, sm.D].filter(Boolean);
    return arr[idx % arr.length] || 'slime';
  }
  function pickFastOrFlyMob(stage) {
    const ch = ctx.P.chapterOf(stage);
    const pool = {
      1: ['butterflyFairy', 'hedgehog'],
      2: ['bee', 'acornBomb'],
      3: ['fennec', 'boomerangLizard'],
      4: ['iceSpirit', 'iceBat', 'snowNinja'],
      5: ['shadowCat', 'wisp'],
    }[ch] || ['slime'];
    return pool[(Math.random() * pool.length) | 0];
  }

  function startSpecial(type, stage, opts = {}) {
    cleanupSpecial();
    const meta = ctx.P.SPECIAL_META[type];
    if (!meta) return false;
    const ch = ctx.P.chapterOf(stage);
    const sc = ctx.getStageScale();
    active = {
      type, stage, ch,
      elapsed: 0,
      meshes: [],
      bars: [],
      coins: [],
      fxItems: [],
      extraCoins: 0,
      extraStones: 0,
      respawnT: 0,
      won: false,
      ended: false,
      resultStars: 1,
    };

    // 開場說明（1.5 秒後縮成上方任務列，不長時間遮擋畫面）
    const sv = ctx.getSv();
    const isFirst = !sv || !sv.seenSpecial || !sv.seenSpecial[type] || opts.demo;
    if (sv) { sv.seenSpecial = sv.seenSpecial || {}; sv.seenSpecial[type] = true; }
    showSpecialIntro(meta.icon, meta.name, isFirst ? meta.intro : '');
    ctx.AU.music('battle', ch - 1);

    if (type === 'crystal') initCrystal(stage, ch, sc);
    else if (type === 'escort') initEscort(stage, ch, sc);
    else if (type === 'rescue') initRescue(stage, ch, sc);
    else if (type === 'puzzle') initPuzzle(stage, ch, sc, opts);
    else if (type === 'survive') initSurvive(stage, ch, sc);
    else if (type === 'mimic') initMimicStage(stage, ch, sc);

    return true;
  }

  // ---------- 1. 守護水晶 crystal ----------
  function initCrystal(stage, ch, sc) {
    ctx.setTimeLeft(90); ctx.setStageTime(90);
    const two = ch >= 4;
    const spots = two ? [[-5.5, -0.5], [5.5, -0.5]] : [[0, -0.5]];
    const hpEach = Math.round((two ? 34 : 46) * 25 * sc.atk);
    const gemSvg = `<svg class="cr-gem" viewBox="0 0 24 32" width="16" height="21" aria-hidden="true"><polygon points="12,1 22,11 19,25 12,31 5,25 2,11" fill="#78c4ff" stroke="#e8f8ff" stroke-width="1.6"/><polygon points="12,1 17,12 12,31 7,12" fill="#a89cff" opacity="0.72"/><polygon points="12,3 15,11 12,18 9,11" fill="#ffffff" opacity="0.65"/></svg>`;
    active.crystals = spots.map(([x, z], idx) => {
      const m = buildCrystalMesh(two ? 0.80 : 1.08);
      m.position.set(x, 0, z);
      ctx.scene.add(m); active.meshes.push(m);
      const lbl = two ? `${gemSvg}<span>水晶 ${idx + 1}</span>` : gemSvg;
      const bar = makeBar(lbl, 'crystal-bar' + (two ? ' crystal-dual' : ''));
      active.bars.push(bar);
      return { x, z, r: 1.5, hp: hpEach, maxHp: hpEach, mesh: m, bar, alive: true, hitFlash: 0, barY: two ? 3.95 : 5.05 };
    });
    active.totalWaves = ch <= 2 ? 3 : 4;
    active.waveCur = 0;
    active.waveState = 'warn';   // 'warn' | 'fight'
    active.waveTimer = 1.8;
    active.warnDirs = pickWaveDirs(2);
    showCrystalWarnRings();
    const pl = ctx.getPlayer();
    if (pl) {
      if (two) pl.pos.set(0, 0, 4.4);
      else pl.pos.set(2.4, 0, 2.2);
    }
    setHud(`守護水晶 <b>100%</b>｜剩 90 秒`, 1);
  }

  function pickWaveDirs(n) {
    // 對應森林空地四周小路方向（西北、西、西南、南、東南、東、東北、北拱門）
    const dirs = [
      { ang: -2.6, x: -12.6, z: -6.8, lbl: '西北' },
      { ang: 3.14, x: -14.8, z: 0.4,  lbl: '西' },
      { ang: 2.5,  x: -11.4, z: 8.6,  lbl: '西南' },
      { ang: 1.57, x: 0.0,   z: 14.4, lbl: '南' },
      { ang: 0.64, x: 11.4,  z: 8.6,  lbl: '東南' },
      { ang: 0.0,  x: 14.8,  z: 0.4,  lbl: '東' },
      { ang: -0.54, x: 12.6, z: -6.8, lbl: '東北' },
    ];
    for (let i = dirs.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [dirs[i], dirs[j]] = [dirs[j], dirs[i]]; }
    // 盡量挑選分散在不同象限的方向，讓怪物從四周小路包夾而來
    const chosen = [];
    for (const d of dirs) {
      if (chosen.length >= Math.min(4, n)) break;
      if (chosen.every(c => Math.hypot(c.x - d.x, c.z - d.z) > 10.5)) chosen.push(d);
    }
    for (const d of dirs) {
      if (chosen.length >= Math.min(4, n)) break;
      if (!chosen.includes(d)) chosen.push(d);
    }
    return chosen;
  }
  function showCrystalWarnRings() {
    if (!active || active.type !== 'crystal') return;
    active.warnDirs.forEach(d => {
      const t = ctx.telegraph(new THREE.Vector3(d.x, 0, d.z), 2.1, 1.8);
      t.subtle = true;
    });
  }
  function spawnCrystalWave() {
    active.waveCur++;
    active.waveState = 'fight';
    active.waveTimer = 24;
    const ch = active.ch, w = active.waveCur;
    const countPerDir = 2 + (w >= 3 ? 1 : 0);
    active.warnDirs.forEach((d, di) => {
      for (let k = 0; k < countPerDir; k++) {
        const useFast = ch >= 2 && k === countPerDir - 1;
        const monType = useFast ? pickFastOrFlyMob(active.stage) : pickStageMob(active.stage, di + k + w);
        const px = clamp(d.x + rand(-2.0, 2.0), -16, 16);
        const pz = clamp(d.z + rand(-2.0, 2.0), -16, 16);
        const e = ctx.spawnEnemy(monType, new THREE.Vector3(px, 0, pz), false, false);
        e.spMode = 'crystal';
        e.spAtkCd = rand(0.6, 1.4);
      }
    });
    ctx.AU.sfx('wave');
  }

  function updateCrystal(dt) {
    let sumHp = 0, sumMax = 0, anyAlive = false;
    const t = active.elapsed;
    for (const c of active.crystals) {
      sumMax += c.maxHp;
      if (c.alive) {
        anyAlive = true;
        sumHp += Math.max(0, c.hp);
        const u = c.mesh.userData;
        u.coreWrap.rotation.y += dt * 0.42;
        u.coreWrap.position.y = 0.34 + Math.sin(t * 2.1) * 0.11;
        if (u.centerStar) {
          const cs = 1.45 + Math.sin(t * 2.8) * 0.18;
          u.centerStar.scale.set(cs, cs, 1);
        }
        if (u.innerStars) {
          u.innerStars.forEach(sp => {
            const p = sp.userData.phase;
            const pulse = 0.72 + 0.34 * Math.sin(t * 3.1 + p);
            const sc = sp.userData.baseSc * pulse;
            sp.scale.set(sc, sc, 1);
            sp.material.opacity = 0.45 + 0.48 * Math.max(0, Math.sin(t * 2.6 + p));
          });
        }
        if (u.botAura) {
          u.botAura.material.opacity = 0.68 + 0.14 * Math.sin(t * 2.2);
        }
        if (u.botGlowDisc) {
          u.botGlowDisc.material.opacity = 0.78 + 0.12 * Math.sin(t * 2.2);
        }
        u.shards.forEach(s => {
          const d = s.userData;
          const a = t * d.spd + d.phase;
          s.position.set(Math.cos(a) * d.r, d.y0 + Math.sin(t * 2.2 + d.phase) * 0.24, Math.sin(a) * d.r);
          const sc = d.baseSc * (0.8 + 0.25 * Math.sin(t * 3.4 + d.phase));
          s.scale.set(sc, sc, 1);
        });
        if (c.hitFlash > 0) {
          c.hitFlash -= dt;
          u.mainMat.emissive.set(c.hitFlash > 0 ? '#ff4466' : '#625cff');
        }
        updateBarPos(c.bar, c.x, c.barY || 4.7, c.z, c.hp / c.maxHp);
      } else {
        c.mesh.visible = false;
        if (c.bar) c.bar.style.display = 'none';
      }
    }
    const frac = sumHp / Math.max(1, sumMax);
    const pct = Math.round(frac * 100);
    const rem = Math.max(0, ctx.getTimeLeft());
    setHud(`守護水晶 <b>${pct}%</b>｜剩 ${Math.ceil(rem)} 秒`, frac);

    if (!anyAlive) {
      active.ended = true;
      ctx.banner('💥 水晶碎裂了！守護失敗', 1.6);
      ctx.endGame(false, false);
      return;
    }

    if (ctx.getTimeLeft() <= 0.15) {
      finishCrystalWin(pct);
      return;
    }

    // 組合畫面邊緣半透明紅色來襲方向箭頭（預警方向＋正在從外圍走近的敵怪方向）
    const arrowSources = [];
    if (active.waveState === 'warn') {
      active.warnDirs.forEach(d => arrowSources.push({ x: d.x, z: d.z, weight: 2.5 }));
    }
    const aliveEnemies = ctx.getEnemies().filter(e => e.alive && !e.hidden);
    for (const e of aliveEnemies) {
      const distC = Math.hypot(e.pos.x, e.pos.z + 0.5);
      if (distC > 4.6) arrowSources.push({ x: e.pos.x, z: e.pos.z, weight: distC > 9 ? 1.4 : 1.0 });
    }
    renderCrystalEdgeArrows(arrowSources);

    if (active.waveState === 'warn') {
      active.waveTimer -= dt;
      if (active.waveTimer <= 0) {
        spawnCrystalWave();
      }
    } else {
      active.waveTimer -= dt;
      if (aliveEnemies.length === 0) {
        if (active.waveCur >= active.totalWaves) {
          finishCrystalWin(pct);
          return;
        }
        active.waveState = 'warn';
        active.waveTimer = 2.4;
        active.warnDirs = pickWaveDirs(Math.min(4, 2 + active.waveCur));
        showCrystalWarnRings();
      } else if (active.waveTimer <= 0 && active.waveCur < active.totalWaves) {
        active.waveState = 'warn';
        active.waveTimer = 2.4;
        active.warnDirs = pickWaveDirs(Math.min(4, 2 + active.waveCur));
        showCrystalWarnRings();
      }
    }
  }

  function finishCrystalWin(pct) {
    if (active.ended) return;
    active.ended = true;
    active.won = true;
    active.resultStars = pct >= 75 ? 3 : pct >= 40 ? 2 : 1;
    active.resultNote = `水晶剩餘血量 ${pct}%`;
    ctx.endGame(true, false);
  }

  // ---------- 2. 護送小精靈 escort ----------
  function initEscort(stage, ch, sc) {
    ctx.setTimeLeft(210); ctx.setStageTime(210);
    const pts = [
      new THREE.Vector3(0, 0, 14.5),
      new THREE.Vector3(-5.5, 0, 7.5),
      new THREE.Vector3(5.5, 0, 0),
      new THREE.Vector3(-5.0, 0, -7.5),
      new THREE.Vector3(0, 0, -14.5),
    ];
    active.path = pts;
    active.segLens = [];
    active.totalLen = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const L = pts[i].distanceTo(pts[i + 1]);
      active.segLens.push(L);
      active.totalLen += L;
    }
    // 沿泥土小路鋪設溫暖金色魔法光點（正常混色不泛白，對照 stage_escort.jpg）
    active.trailMotes = [];
    for (let s = 0; s <= 36; s++) {
      const p = sampleEscortPath(s / 36);
      const pad = new THREE.Mesh(
        new THREE.CircleGeometry(s % 2 === 0 ? 0.36 : 0.22, 12),
        glowMat('#ffd95c', s % 2 === 0 ? 0.42 : 0.55, false)
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(p.x + rand(-0.35, 0.35), 0.045, p.z + rand(-0.35, 0.35));
      ctx.scene.add(pad); active.meshes.push(pad);
      if (s % 2 === 0) {
        const mote = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), glowMat('#ffe978', 0.88, false));
        mote.position.set(p.x + rand(-0.55, 0.55), 0.26 + rand(0, 0.42), p.z + rand(-0.55, 0.55));
        ctx.scene.add(mote); active.meshes.push(mote);
        active.trailMotes.push({ m: mote, y0: mote.position.y, ph: s * 0.7 });
      }
    }
    // 終點紫色漩渦傳送門（周圍藍紫水晶）
    const goal = buildPortalMesh('#b280ff', true);
    goal.position.copy(pts[pts.length - 1]);
    ctx.scene.add(goal); active.meshes.push(goal);
    active.goalMesh = goal;

    // 金髮小精靈公主
    const fMesh = buildFairyMesh();
    fMesh.position.copy(pts[0]);
    ctx.scene.add(fMesh); active.meshes.push(fMesh);
    const fHp = Math.round(36 * 25 * sc.atk);
    const bar = makeBar('🧚 小精靈公主', 'fairy-bar');
    active.bars.push(bar);
    active.fairy = {
      pos: pts[0].clone(),
      hp: fHp, maxHp: fHp,
      dist: 0, speed: 0.34,
      mesh: fMesh, bar,
      stopped: false, warnCd: 0, hitFlash: 0, exclaimT: 0,
    };
    active.ambushMarks = [0.14, 0.38, 0.64, 0.86];
    active.ambushIdx = 0;
    const pl = ctx.getPlayer();
    if (pl) pl.pos.set(1.8, 0, 12.2);
    setHud('護送小精靈 前進 0%', 0);
  }

  function sampleEscortPath(u) {
    const target = clamp(u, 0, 1) * active.totalLen;
    let acc = 0;
    for (let i = 0; i < active.segLens.length; i++) {
      const L = active.segLens[i];
      if (acc + L >= target || i === active.segLens.length - 1) {
        const t = L > 0 ? clamp((target - acc) / L, 0, 1) : 0;
        return active.path[i].clone().lerp(active.path[i + 1], t);
      }
      acc += L;
    }
    return active.path[active.path.length - 1].clone();
  }

  function spawnEscortAmbush(idx) {
    const f = active.fairy;
    const cnt = active.ch >= 4 ? 5 : 4;
    for (let k = 0; k < cnt; k++) {
      const a = (k / cnt) * Math.PI * 2 + rand(-0.3, 0.3);
      const r = rand(8.0, 10.5);
      const px = clamp(f.pos.x + Math.cos(a) * r, -16, 16);
      const pz = clamp(f.pos.z + Math.sin(a) * r, -16, 16);
      const e = ctx.spawnEnemy(pickStageMob(active.stage, idx + k), new THREE.Vector3(px, 0, pz), false, false);
      e.spMode = 'escort';
      e.spRole = k % 2 === 0 ? 'fairy' : 'player';
      e.spAtkCd = rand(0.6, 1.3);
    }
    f.exclaimT = Math.max(f.exclaimT, 1.8);
    ctx.AU.sfx('wave');
  }

  function updateEscort(dt) {
    const f = active.fairy;
    const prog = clamp(f.dist / active.totalLen, 0, 1);
    const enemies = ctx.getEnemies();
    const nearMob = enemies.some(e => e.alive && Math.hypot(e.pos.x - f.pos.x, e.pos.z - f.pos.z) < 6.5);
    f.stopped = nearMob;

    if (!f.stopped) {
      f.dist = Math.min(active.totalLen, f.dist + f.speed * dt);
      const nextPos = sampleEscortPath(f.dist / active.totalLen);
      const dx = nextPos.x - f.pos.x, dz = nextPos.z - f.pos.z;
      if (Math.hypot(dx, dz) > 0.001) f.mesh.rotation.y = Math.atan2(dx, dz);
      f.pos.copy(nextPos);
    }
    f.mesh.position.copy(f.pos);
    // 蝴蝶翅膀拍動＋走路步伐＋驚嘆號動畫
    const u = f.mesh.userData;
    const flap = Math.sin(active.elapsed * 15) * 0.52;
    if (u.wL) u.wL.rotation.y = flap;
    if (u.wR) u.wR.rotation.y = -flap;
    const walkSw = f.stopped ? 0 : Math.sin(active.elapsed * 9.5) * 0.45;
    if (u.legL) u.legL.rotation.x = walkSw;
    if (u.legR) u.legR.rotation.x = -walkSw;
    u.body.position.y = (f.stopped ? 0.10 : 0.08 + Math.abs(Math.sin(active.elapsed * 9.5)) * 0.10) + Math.sin(active.elapsed * 3.8) * 0.04;
    if (f.hitFlash > 0) {
      f.hitFlash -= dt;
      if (u.bodice && u.bodice.material && u.bodice.material.emissive) {
        u.bodice.material.emissive.set(f.hitFlash > 0 ? '#ff3355' : '#62baff');
      }
    }
    if (f.exclaimT > 0) f.exclaimT -= dt;
    const showExc = f.exclaimT > 0 || nearMob;
    u.exclaim.visible = showExc;
    if (showExc) {
      u.exclaim.position.y = 2.45 + Math.abs(Math.sin(active.elapsed * 9)) * 0.22;
    }
    // 漩渦傳送門自轉＋路徑星光浮動
    if (active.goalMesh) {
      active.goalMesh.userData.arch.rotation.z -= dt * 1.45;
    }
    if (active.trailMotes) {
      for (const tm of active.trailMotes) {
        tm.m.position.y = tm.y0 + Math.sin(active.elapsed * 3 + tm.ph) * 0.16;
      }
    }
    if (f.warnCd > 0) f.warnCd -= dt;
    updateBarPos(f.bar, f.pos.x, 2.75, f.pos.z, f.hp / f.maxHp);

    if (active.ambushIdx < active.ambushMarks.length && prog >= active.ambushMarks[active.ambushIdx]) {
      spawnEscortAmbush(active.ambushIdx);
      active.ambushIdx++;
    }

    const hpPct = Math.round((Math.max(0, f.hp) / f.maxHp) * 100);
    setHud(`護送小精靈 前進 <b>${Math.round(prog * 100)}%</b>`, prog, `小精靈血量 ${hpPct}%${f.stopped ? '｜❗ 遭遇敵人停步' : ''}`);
    renderArrows([{ x: f.pos.x, z: f.pos.z, color: '#ffe066', label: '小精靈' }]);

    if (f.hp <= 0) {
      active.ended = true;
      ctx.banner('💫 小精靈倒下了！護送失敗', 1.6);
      ctx.endGame(false, false);
      return;
    }
    if (ctx.getTimeLeft() <= 0.15) {
      active.ended = true;
      ctx.banner('⏰ 時間到！沒來得及護送小精靈到終點', 1.6);
      ctx.endGame(false, true);
      return;
    }
    if (prog >= 0.995) {
      active.ended = true;
      active.won = true;
      active.resultStars = hpPct >= 75 ? 3 : hpPct >= 40 ? 2 : 1;
      active.resultNote = `小精靈剩餘血量 ${hpPct}%`;
      ctx.ring(f.pos, '#c898ff', 5, 0.8);
      ctx.endGame(true, false);
    }
  }

  // ---------- 3. 救援籠子 rescue ----------
  function initRescue(stage, ch, sc) {
    ctx.setTimeLeft(150); ctx.setStageTime(150);
    const portalPos = new THREE.Vector3(0, 0, 11.2);
    const portal = buildPortalMesh('#8a9cff', true);
    portal.scale.setScalar(0.82);
    portal.position.copy(portalPos);
    ctx.scene.add(portal); active.meshes.push(portal);
    active.portalPos = portalPos;
    active.portalMesh = portal;
    const pBar = makeBar('✨ 救援傳送門', 'portal-bar');
    active.bars.push(pBar);
    active.portalBar = pBar;

    const count = ch === 1 ? 4 : ch <= 3 ? 5 : 6;
    const timedCnt = ch >= 4 ? 2 : ch === 3 ? 1 : 0;
    active.cages = [];
    active.followers = [];
    active.rescued = 0;
    active.totalCages = count;
    // 環繞空地的籠子位置（讓多座籠子與小鹿、松鼠、狐狸、小鳥、兔子同框可見）
    const presetSpots = count === 4
      ? [[-8.2, -4.8], [-5.2, 2.2], [5.8, -5.2], [8.2, 1.8]]
      : count === 5
        ? [[-8.8, -1.2], [-4.8, -7.2], [4.8, -7.2], [8.8, -1.2], [-1.8, 3.6]]
        : [[-9.2, -1.0], [-5.5, -7.4], [0, -8.5], [5.5, -7.4], [9.2, -1.0], [-2.5, 3.6]];
    // 預設第 1 隻是小兔子（0），其餘為小鹿(1)、松鼠(2)、狐狸(3)、小鳥(4)
    const animalOrder = [0, 1, 2, 3, 4, 0];
    for (let i = 0; i < count; i++) {
      const [x, z] = presetSpots[i];
      const timed = i < timedCnt;
      const aKind = animalOrder[i % animalOrder.length];
      const mesh = buildCageMesh(timed, aKind);
      mesh.position.set(x, 0, z);
      mesh.rotation.y = Math.atan2(-x, 4 - z) * 0.45;
      ctx.scene.add(mesh); active.meshes.push(mesh);
      const bar = makeBar(timed ? '⏳ 定時籠' : '🐾 動物籠', timed ? 'timed-bar' : 'cage-bar');
      active.bars.push(bar);
      const cage = {
        id: i, animalKind: aKind, x, z, r: 1.45, hp: 5, maxHp: 5, hitCd: 0,
        opened: false, openAnim: 0, expired: false, timed, timer: timed ? 75 : 0,
        mesh, bar,
      };
      active.cages.push(cage);
      // 每個籠子旁安排 2 隻守衛怪
      for (let m = 0; m < 2; m++) {
        const ma = rand(0, Math.PI * 2);
        const mx = clamp(x + Math.cos(ma) * 2.6, -16, 16);
        const mz = clamp(z + Math.sin(ma) * 2.6, -16, 16);
        const e = ctx.spawnEnemy(pickStageMob(stage, i + m), new THREE.Vector3(mx, 0, mz), false, false);
        e.spMode = 'guard';
        e.spHome = new THREE.Vector3(x, 0, z);
        e.spAwake = false;
      }
    }
    const pl = ctx.getPlayer();
    if (pl) pl.pos.set(0, 0, 6.2);
    setHud(`救援 0/${count}｜剩 ${fmtMMSS(150)}`, 0);
  }

  function hitCage(cage, dmg = 1) {
    if (!cage || cage.opened || cage.expired || cage.hitCd > 0) return;
    cage.hitCd = 0.14;
    cage.hp -= dmg;
    ctx.burst(new THREE.Vector3(cage.x, 1.0, cage.z), '#ffe066', 8, 4);
    ctx.AU.sfx('hit');
    for (const e of ctx.getEnemies()) {
      if (e.alive && e.spMode === 'guard' && Math.hypot(e.pos.x - cage.x, e.pos.z - cage.z) < 7) e.spAwake = true;
    }
    if (cage.hp <= 0) {
      cage.opened = true;
      cage.openAnim = 0.01;
      // 保留籠子在場並敞開籠門＋內部金光（對照 stage_rescue.jpg）
      cage.mesh.userData.animal.visible = false;
      cage.mesh.userData.openGlow.visible = true;
      cage.mesh.userData.ringM.visible = false;
      if (cage.bar) cage.bar.style.display = 'none';
      ctx.burst(new THREE.Vector3(cage.x, 1.0, cage.z), '#fff2a8', 18, 6, 1.3);
      ctx.ring(new THREE.Vector3(cage.x, 0, cage.z), '#ffe688', 2.8, 0.45);
      ctx.AU.sfx('perfect');
      ctx.floatText('🐾 救出來了！帶回傳送門', new THREE.Vector3(cage.x, 1.4, cage.z), 'heal');
      // 生成跟隨主角的小動物（會冒愛心）
      const animal = buildAnimalMesh(cage.animalKind);
      animal.position.set(cage.x, 0, cage.z);
      ctx.scene.add(animal); active.meshes.push(animal);
      active.followers.push({ mesh: animal, pos: animal.position, hopPh: rand(0, 6.28), heartCd: 0.15 });
    }
  }

  function updateRescue(dt) {
    const pl = ctx.getPlayer();
    if (active.portalMesh) active.portalMesh.userData.arch.rotation.z -= dt * 1.4;
    updateBarPos(active.portalBar, active.portalPos.x, 4.2, active.portalPos.z, 1);

    const arrows = [];
    let unopened = 0;
    for (const c of active.cages) {
      // 打開的籠子門平滑敞開到 112°
      if (c.opened && c.openAnim < 1) {
        c.openAnim = Math.min(1, c.openAnim + dt * 3.8);
        c.mesh.userData.doorPivot.rotation.y = c.openAnim * 1.95;
      }
      if (c.opened || c.expired) continue;
      unopened++;
      if (c.hitCd > 0) c.hitCd -= dt;
      c.mesh.userData.animal.position.y = 0.18 + Math.abs(Math.sin(active.elapsed * 4 + c.id)) * 0.14;
      if (c.timed) {
        c.timer -= dt;
        const bEl = c.bar.querySelector('b');
        if (bEl) bEl.textContent = `⏳ 定時籠 ${Math.max(0, Math.ceil(c.timer))}s`;
        if (c.timer <= 0) {
          c.expired = true;
          c.mesh.visible = false;
          c.bar.style.display = 'none';
          ctx.floatText('💨 定時籠消失了！', new THREE.Vector3(c.x, 1.2, c.z), 'hurt');
          continue;
        }
      }
      updateBarPos(c.bar, c.x, 2.45, c.z, c.hp / c.maxHp);
      // 邊緣紅色箭頭指向剩下的籠子（對照 stage_rescue.jpg）
      arrows.push({ x: c.x, z: c.z, color: c.timed ? '#ff8833' : '#ff5548', label: c.timed ? '定時籠' : '籠子', force: true });
    }

    // 救出的小動物排隊跟隨主角並冒愛心
    if (pl && active.followers.length) {
      arrows.push({ x: active.portalPos.x, z: active.portalPos.z, color: '#78d8ff', label: '傳送門' });
      let lead = pl.pos;
      for (const fl of active.followers) {
        const dx = lead.x - fl.pos.x, dz = lead.z - fl.pos.z, d = Math.hypot(dx, dz);
        if (d > 1.25) {
          const sp = Math.min(8.5, Math.max(4.5, d * 3.2));
          fl.pos.x += dx / d * sp * dt;
          fl.pos.z += dz / d * sp * dt;
          fl.mesh.rotation.y = Math.atan2(dx, dz);
        }
        fl.mesh.position.y = Math.abs(Math.sin(active.elapsed * 7 + fl.hopPh)) * 0.24;
        fl.heartCd -= dt;
        if (fl.heartCd <= 0) {
          fl.heartCd = rand(0.65, 1.15);
          spawnSpriteFx(getHeartTex(), new THREE.Vector3(fl.pos.x + rand(-0.25, 0.25), 1.25, fl.pos.z + rand(-0.25, 0.25)), 1.05, 0.95, 0.52);
        }
        lead = fl.pos;
      }
      if (Math.hypot(pl.pos.x - active.portalPos.x, pl.pos.z - active.portalPos.z) < 3.2) {
        const n = active.followers.length;
        active.rescued += n;
        active.followers.forEach(fl => {
          ctx.burst(fl.pos.clone().setY(0.8), '#88ffaa', 12, 4);
          ctx.scene.remove(fl.mesh); disposeObj(fl.mesh);
        });
        active.followers.length = 0;
        ctx.AU.sfx('levelUp');
        ctx.floatText(`✨ 成功救回 +${n} 隻！`, active.portalPos.clone().setY(1.5), 'heal');
      }
    }

    renderArrows(arrows);
    const rem = Math.max(0, ctx.getTimeLeft());
    const sub = active.followers.length ? `跟隨中 ${active.followers.length} 隻，快帶回傳送門` : '';
    setHud(`救援 <b>${active.rescued}/${active.totalCages}</b>｜剩 ${fmtMMSS(rem)}`, active.rescued / Math.max(1, active.totalCages), sub);

    if (unopened === 0 && active.followers.length === 0) {
      active.ended = true;
      if (active.rescued >= 1) {
        active.won = true;
        active.resultStars = active.rescued >= active.totalCages ? 3 : active.rescued >= active.totalCages - 1 ? 2 : 1;
        active.resultNote = `救出 ${active.rescued} / ${active.totalCages} 隻小動物`;
        ctx.endGame(true, false);
      } else {
        ctx.banner('💫 沒有救到任何小動物…', 1.6);
        ctx.endGame(false, false);
      }
      return;
    }

    if (ctx.getTimeLeft() <= 0.15) {
      active.ended = true;
      const need = Math.ceil(active.totalCages / 2);
      if (active.rescued >= need) {
        active.won = true;
        active.resultStars = active.rescued >= active.totalCages ? 3 : active.rescued >= active.totalCages - 1 ? 2 : 1;
        active.resultNote = `救出 ${active.rescued} / ${active.totalCages} 隻小動物`;
        ctx.endGame(true, false);
      } else {
        ctx.banner(`⏰ 時間到！只救回 ${active.rescued} 隻（至少需 ${need} 隻）`, 1.6);
        ctx.endGame(false, true);
      }
    }
  }

  // ---------- 4. 機關開門 puzzle ----------
  function initPuzzle(stage, ch, sc, opts = {}) {
    ctx.setTimeLeft(600); ctx.setStageTime(600);
    const doorPos = new THREE.Vector3(0, 0, -11.5);
    const door = buildDoorMesh();
    door.position.copy(doorPos);
    ctx.scene.add(door); active.meshes.push(door);
    const chestPos = new THREE.Vector3(0, 0, -14.8);
    const chest = buildChestMesh();
    chest.position.copy(chestPos);
    ctx.scene.add(chest); active.meshes.push(chest);

    const hintBeacon = buildHintBeacon();
    ctx.scene.add(hintBeacon);
    active.hintBeacon = hintBeacon;

    const ALL_PUZ = ['runes', 'push', 'torches', 'switch'];
    let list = Array.isArray(opts.puzzleTypes) && opts.puzzleTypes.length
      ? opts.puzzleTypes.slice(0, 3)
      : null;
    if (!list) {
      // 每關 3 道機關，一定有符文；另外 2 道依關卡輪替（不重複）
      const rest = ['push', 'torches', 'switch'];
      const drop = rest[(stage + ch) % 3];
      list = ['runes', ...rest.filter(k => k !== drop)];
      const r = stage % 3; list = list.slice(r).concat(list.slice(0, r));
    }

    active.door = door;
    active.doorPos = doorPos;
    active.doorOpen = false;
    active.doorSlide = 0;
    active.chest = chest;
    active.chestPos = chestPos;
    active.chestOpened = false;
    active.puzzleList = list;
    active.puzSeed = (stage * 7919 + ch * 104729 + 17) >>> 0;
    active.puzzleIdx = 0;
    active.curPuzzle = null;
    active.stuckT = 0;
    active.softLimit = 120;
    active.overtime = false;
    active.harassCd = 6;

    const pl = ctx.getPlayer();
    if (pl) pl.pos.set(0, 0, 5.2);
    setupPuzzlePhase(0, true);
  }

  function clearCurPuzzleMeshes() {
    if (!active || !active.curPuzzle) return;
    if (active.curPuzzle.meshes) active.curPuzzle.meshes.forEach(m => { ctx.scene.remove(m); disposeObj(m); });
    if (active.curPuzzle.bars) active.curPuzzle.bars.forEach(b => b && b.remove());
    active.curPuzzle = null;
  }

  function setupPuzzlePhase(idx, silent = false) {
    clearCurPuzzleMeshes();
    active.stuckT = 0;
    if (idx >= active.puzzleList.length) {
      active.doorOpen = true;
      ctx.AU.sfx('levelUp');
      ctx.banner('🚪 機關全開！大門打開了，快拿門後寶箱！', 1.4);
      ctx.ring(active.doorPos, '#ffe066', 6, 0.7);
      return;
    }
    const kind = active.puzzleList[idx];
    const pz = { kind, meshes: [], bars: [], solved: false };
    active.curPuzzle = pz;

    if (kind === 'runes') {
      // 8 塊方形符文石板在石門前空地；踩的順序每關打亂（難度提高）
      // 圍成一圈（半徑 6.2），直線走去下一塊時不會誤踩中間其他符文
      const pts = Array.from({ length: 8 }, (_, k) => { const a = Math.PI / 8 + k * Math.PI / 4; return [+(Math.sin(a) * 6.2).toFixed(2), +(-1.2 + Math.cos(a) * 6.2).toFixed(2)]; });
      const order = pts.map((_, i) => i);
      let seed = (active.puzSeed || 1) >>> 0;
      for (let i = order.length - 1; i > 0; i--) { seed = (seed * 1103515245 + 12345) >>> 0; const j = seed % (i + 1); [order[i], order[j]] = [order[j], order[i]]; }
      pz.pads = pts.map(([x, z], i) => {
        const m = buildRunePadMesh('#70dcff');
        m.position.set(x, 0, z);
        ctx.scene.add(m); pz.meshes.push(m);
        const bar = makeBar('符文', 'rune-bar');
        pz.bars.push(bar);
        return { i, seq: order.indexOf(i), x, z, col: '#70dcff', mesh: m, bar, lit: false, stepCd: 0 };
      });
      pz.nextStep = 0;
      pz.demoT = 0;
      pz.demoCycle = 8 * 0.75 + 2.2;
      pz.label = '記住符文亮起的順序，照順序踩完 8 個';
    } else if (kind === 'push') {
      const blk = buildPushBlockMesh();
      blk.position.set(-4.2, 0, 0.5);
      ctx.scene.add(blk); pz.meshes.push(blk);
      const padPos = new THREE.Vector3(3.6, 0, -3.2);
      // 方形金色發光目標格（對照 stage_puzzle.jpg）
      const targetTile = new THREE.Mesh(
        new THREE.PlaneGeometry(2.3, 2.3),
        new THREE.MeshBasicMaterial({ map: getTargetTileTex(), transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      targetTile.rotation.x = -Math.PI / 2;
      targetTile.position.set(padPos.x, 0.06, padPos.z);
      ctx.scene.add(targetTile); pz.meshes.push(targetTile);
      for (let k = 1; k <= 4; k++) {
        const p = blk.position.clone().lerp(padPos, k / 5);
        const dot = new THREE.Mesh(new THREE.CircleGeometry(0.22, 10), glowMat('#ffe882', 0.55, true));
        dot.rotation.x = -Math.PI / 2; dot.position.set(p.x, 0.045, p.z);
        ctx.scene.add(dot); pz.meshes.push(dot);
      }
      const bar = makeBar('🪨 推石塊到發光格', 'rune-bar');
      pz.bars.push(bar);
      pz.block = { mesh: blk, pos: blk.position, bar, hitCd: 0 };
      pz.padPos = padPos;
      pz.targetTile = targetTile;
      pz.label = '用攻擊或技能把石塊推到發光格';
    } else if (kind === 'torches') {
      const pts = [[-5.6, 1.6], [5.6, 1.6], [-3.4, -4.6], [3.4, -4.6]];
      pz.torches = pts.map(([x, z], i) => {
        const m = buildTorchMesh();
        m.position.set(x, 0, z);
        ctx.scene.add(m); pz.meshes.push(m);
        const bar = makeBar(`🔥 火炬 ${i + 1}`, 'rune-bar');
        pz.bars.push(bar);
        return { i, x, z, mesh: m, bar, litT: 0 };
      });
      pz.label = '10 秒內點亮全部 4 座石座火炬';
    } else if (kind === 'switch') {
      const pts = [[-6.5, -2.5], [6.5, -2.5], [-6.5, 2.5], [6.5, 2.5]];
      pz.switches = pts.map(([x, z], i) => {
        const m = buildSwitchMesh();
        m.position.set(x, 0, z);
        ctx.scene.add(m); pz.meshes.push(m);
        const bar = makeBar(`🔮 水晶開關 ${i + 1}`, 'rune-bar');
        pz.bars.push(bar);
        return { i, x, z, mesh: m, bar, hits: 0, need: 3, hitCd: 0, done: false };
      });
      pz.label = '攻擊四個藍紫水晶開關啟動大門';
    }
    if (!silent) ctx.banner(`🗝️ 機關 ${idx + 1}/${active.puzzleList.length}：${pz.label}`, 1.3);
  }

  function solveCurrentPuzzle() {
    if (!active || !active.curPuzzle || active.curPuzzle.solved) return;
    active.curPuzzle.solved = true;
    ctx.AU.sfx('perfect');
    active.puzzleIdx++;
    setupPuzzlePhase(active.puzzleIdx, false);
  }

  function updatePuzzle(dt) {
    const pl = ctx.getPlayer();
    if (!active.overtime && active.elapsed >= active.softLimit) {
      active.overtime = true;
      ctx.banner('⏰ 超時！更多怪物湧來了，快解開機關！', 1.5);
    }
    active.harassCd -= dt;
    const aliveMobs = ctx.getEnemies().filter(e => e.alive).length;
    const maxMobs = active.overtime ? 6 : 3;
    if (active.harassCd <= 0 && aliveMobs < maxMobs && !active.doorOpen) {
      active.harassCd = active.overtime ? 11 : 22;
      const n = active.overtime ? 3 : 2;
      for (let k = 0; k < n; k++) {
        const a = rand(0, Math.PI * 2);
        const px = Math.cos(a) * 13, pz = Math.sin(a) * 9;
        ctx.spawnEnemy(pickStageMob(active.stage, k + active.puzzleIdx), new THREE.Vector3(px, 0, pz), false, false);
      }
    }

    if (active.doorOpen) {
      active.doorSlide = Math.min(1, active.doorSlide + dt * 1.4);
      const u = active.door.userData;
      u.leftLeaf.position.x = -1.14 - active.doorSlide * 2.25;
      u.rightLeaf.position.x = 1.14 + active.doorSlide * 2.25;
      u.lockOrb.visible = false;
      if (u.seamGlow) u.seamGlow.visible = false;
      active.chest.userData.glow.rotation.z += dt * 2;
      if (active.hintBeacon) {
        active.hintBeacon.visible = true;
        active.hintBeacon.position.set(active.chestPos.x, Math.sin(active.elapsed * 5) * 0.25, active.chestPos.z);
      }
      renderArrows([{ x: active.chestPos.x, z: active.chestPos.z, color: '#ffe044', label: '寶箱' }]);
      setHud(`解開機關 <b>${active.puzzleList.length}/${active.puzzleList.length}</b>`, 1, '🚪 大門已開！快拿門後的稀有寶箱');
      if (pl && Math.hypot(pl.pos.x - active.chestPos.x, pl.pos.z - active.chestPos.z) < 2.6) {
        openPuzzleChest();
      }
      return;
    }

    // 石門金縫微呼吸發光
    if (active.door && active.door.userData.seamGlow) {
      active.door.userData.seamGlow.material.opacity = 0.72 + Math.sin(active.elapsed * 3.5) * 0.22;
    }

    const pz = active.curPuzzle;
    if (!pz) return;
    active.stuckT += dt;
    let hintTarget = null;
    let subDone = 0, subTotal = 1;

    if (pz.kind === 'runes') {
      subTotal = pz.pads.length;
      subDone = pz.nextStep;
      pz.demoT = (pz.demoT + dt) % pz.demoCycle;
      const demoIdx = Math.floor(pz.demoT / 0.75);   // 對應 pad.seq
      for (const pad of pz.pads) {
        if (pad.stepCd > 0) pad.stepCd -= dt;
        const isDemoLit = !pad.lit && demoIdx === pad.seq;
        const u = pad.mesh.userData;
        u.disc.material.opacity = pad.lit ? 0.98 : isDemoLit ? 0.82 : 0;
        u.beam.material.opacity = pad.lit ? 0.72 : isDemoLit ? 0.55 : 0;
        u.innerBeam.material.opacity = pad.lit ? 0.38 : isDemoLit ? 0.24 : 0;
        updateBarPos(pad.bar, pad.x, 1.5, pad.z, pad.lit ? 1 : (isDemoLit ? 0.8 : 0.1));
        if (pl && !pad.lit && pad.stepCd <= 0 && Math.hypot(pl.pos.x - pad.x, pl.pos.z - pad.z) < 1.65) {
          pad.stepCd = 0.8;
          if (pad.seq === pz.nextStep) {
            pad.lit = true;
            if (pad.bar && pad.bar.firstChild) pad.bar.firstChild.textContent = `符文 ${pad.seq + 1}`;
            pz.nextStep++;
            active.stuckT = 0;
            ctx.AU.sfx('perfect');
            ctx.burst(new THREE.Vector3(pad.x, 0.5, pad.z), '#88e8ff', 14, 4);
            if (pz.nextStep >= pz.pads.length) { solveCurrentPuzzle(); return; }
          } else {
            ctx.AU.sfx('block');
            ctx.floatText('順序不對！重來一次', new THREE.Vector3(pad.x, 1.2, pad.z), 'hurt');
            pz.pads.forEach(p => { p.lit = false; if (p.bar && p.bar.firstChild) p.bar.firstChild.textContent = '符文'; });
            pz.nextStep = 0;
            pz.demoT = 0;
          }
        }
      }
      const nxt = pz.pads.find(p => p.seq === pz.nextStep);
      if (nxt) hintTarget = { x: nxt.x, z: nxt.z, label: `踩第 ${pz.nextStep + 1} 個符文` };
    } else if (pz.kind === 'push') {
      const b = pz.block;
      if (b.hitCd > 0) b.hitCd -= dt;
      b.mesh.userData.gem.rotation.y += dt * 2.5;
      if (pz.targetTile) pz.targetTile.material.opacity = 0.72 + Math.sin(active.elapsed * 4.5) * 0.22;
      if (pl) {
        const dx = b.pos.x - pl.pos.x, dz = b.pos.z - pl.pos.z, d = Math.hypot(dx, dz);
        if (d < 1.7 && d > 0.01) {
          nudgePushBlock(dx / d, dz / d, 4.2 * dt);
        }
      }
      const distToPad = Math.hypot(b.pos.x - pz.padPos.x, b.pos.z - pz.padPos.z);
      subDone = clamp(1 - distToPad / 9.5, 0, 1);
      updateBarPos(b.bar, b.pos.x, 2.35, b.pos.z, clamp(1 - distToPad / 9.5, 0.05, 1));
      hintTarget = { x: b.pos.x, z: b.pos.z, label: '推石塊' };
      if (distToPad < 1.55) {
        b.pos.copy(pz.padPos);
        ctx.burst(pz.padPos.clone().setY(0.8), '#ffe066', 22, 6);
        solveCurrentPuzzle();
        return;
      }
    } else if (pz.kind === 'torches') {
      subTotal = pz.torches.length;
      let litCount = 0;
      for (const t of pz.torches) {
        if (t.litT > 0) {
          t.litT = Math.max(0, t.litT - dt);
          if (t.litT > 0) litCount++;
        }
        if (pl && Math.hypot(pl.pos.x - t.x, pl.pos.z - t.z) < 2.15 && t.litT < 8.5) {
          lightTorch(t);
        }
        const on = t.litT > 0;
        t.mesh.userData.flame.visible = on;
        if (on) t.mesh.userData.flame.scale.setScalar(0.88 + Math.sin(active.elapsed * 16 + t.i) * 0.14);
        t.mesh.userData.ringM.material.opacity = on ? 0.78 : 0.25;
        updateBarPos(t.bar, t.x, 2.75, t.z, t.litT / 10);
        if (!on && !hintTarget) hintTarget = { x: t.x, z: t.z, label: '點火炬' };
      }
      subDone = litCount;
      if (litCount >= pz.torches.length) { solveCurrentPuzzle(); return; }
    } else if (pz.kind === 'switch') {
      subTotal = pz.switches.length;
      let doneCnt = 0;
      for (const sw of pz.switches) {
        if (sw.hitCd > 0) sw.hitCd -= dt;
        sw.mesh.userData.crys.rotation.y += dt * (sw.done ? 3.5 : 1.2);
        sw.mesh.userData.crys.material.color.set(sw.done ? '#ffe066' : '#8aa4ff');
        sw.mesh.userData.crys.material.emissive.set(sw.done ? '#ffaa00' : '#5844e8');
        updateBarPos(sw.bar, sw.x, 2.6, sw.z, sw.hits / sw.need);
        if (sw.done) doneCnt++;
        else if (!hintTarget) hintTarget = { x: sw.x, z: sw.z, label: '打水晶' };
      }
      subDone = doneCnt;
      if (doneCnt >= pz.switches.length) { solveCurrentPuzzle(); return; }
    }

    const showHint = active.stuckT >= 30 && hintTarget;
    if (active.hintBeacon) {
      active.hintBeacon.visible = !!showHint;
      if (showHint) {
        active.hintBeacon.position.set(hintTarget.x, Math.sin(active.elapsed * 6) * 0.28, hintTarget.z);
        active.hintBeacon.userData.cone.rotation.y += dt * 3;
      }
    }
    renderArrows(showHint ? [{ x: hintTarget.x, z: hintTarget.z, color: '#ffe044', label: `💡 ${hintTarget.label}`, force: true }] : []);

    const progFrac = (active.puzzleIdx + subDone / Math.max(1, subTotal)) / Math.max(1, active.puzzleList.length);
    const totalDisp = active.puzzleList.length;
    const curDisp = active.puzzleIdx;
    const subTxt = `${pz.kind === 'runes' ? `符文 ${pz.nextStep}/8｜` : ''}${pz.label}${active.overtime ? '｜⏰ 超時中' : ''}${showHint ? '｜💡 跟金色箭頭' : ''}`;
    setHud(`解開機關 <b>${curDisp}/${totalDisp}</b>`, progFrac, subTxt);
  }

  function nudgePushBlock(dx, dz, dist) {
    if (!active || !active.curPuzzle || active.curPuzzle.kind !== 'push') return;
    const b = active.curPuzzle.block, pad = active.curPuzzle.padPos;
    const tx = pad.x - b.pos.x, tz = pad.z - b.pos.z, tL = Math.hypot(tx, tz) || 1;
    const vx = dx * 0.65 + (tx / tL) * 0.35;
    const vz = dz * 0.65 + (tz / tL) * 0.35;
    const vL = Math.hypot(vx, vz) || 1;
    b.pos.x = clamp(b.pos.x + (vx / vL) * dist, -13, 13);
    b.pos.z = clamp(b.pos.z + (vz / vL) * dist, -9, 13);
    active.stuckT = Math.max(0, active.stuckT - 2);
  }

  function lightTorch(t) {
    const wasOff = t.litT <= 0;
    t.litT = 10.0;
    if (wasOff) {
      ctx.AU.sfx('perfect');
      ctx.burst(new THREE.Vector3(t.x, 1.8, t.z), '#ff9933', 12, 4);
      ctx.floatText('🔥 點亮了！', new THREE.Vector3(t.x, 2.2, t.z), 'info');
      active.stuckT = 0;
    }
  }

  function hitSwitch(sw, dmg = 1) {
    if (sw.done || sw.hitCd > 0) return;
    sw.hitCd = 0.16;
    sw.hits = Math.min(sw.need, sw.hits + dmg);
    ctx.burst(new THREE.Vector3(sw.x, 1.5, sw.z), '#9ae8ff', 10, 4);
    ctx.AU.sfx('hit');
    active.stuckT = 0;
    if (sw.hits >= sw.need) {
      sw.done = true;
      ctx.ring(new THREE.Vector3(sw.x, 0, sw.z), '#ffe066', 3.0, 0.45);
      ctx.floatText('⚡ 開關啟動！', new THREE.Vector3(sw.x, 2.2, sw.z), 'heal');
    }
  }

  function openPuzzleChest() {
    if (!active || active.chestOpened || active.ended) return;
    active.chestOpened = true;
    active.ended = true;
    active.won = true;
    active.guaranteedRareDrop = true;
    active.chest.userData.lid.position.y = 1.45;
    active.chest.userData.lid.rotation.x = -0.6;
    ctx.burst(active.chestPos.clone().setY(1.0), '#ffe066', 36, 8, 1.6);
    ctx.ring(active.chestPos, '#ffe066', 5, 0.7);
    ctx.AU.sfx('levelUp');
    active.resultStars = active.elapsed <= 90 ? 3 : active.elapsed <= 140 ? 2 : 1;
    active.resultNote = `門後寶箱必得稀有以上裝備（用時 ${Math.round(active.elapsed)} 秒）`;
    ctx.endGame(true, false);
  }

  // ---------- 5. 閃避生存 survive ----------
  function initSurvive(stage, ch, sc) {
    ctx.setTimeLeft(60); ctx.setStageTime(60);
    setSurviveButtonsLocked(true);
    // 四周一圈 6 座可愛魔法砲台（平均圍在可視空地周圍，對照 stage_survive.jpg）
    const turretCount = 6, tRad = 10.6;
    active.turrets = [];
    for (let i = 0; i < turretCount; i++) {
      const a = -Math.PI / 2 + (i / turretCount) * Math.PI * 2;
      const x = Math.cos(a) * tRad, z = Math.sin(a) * tRad * 0.92;
      const m = buildTurretMesh();
      m.position.set(x, 0, z);
      m.rotation.y = Math.atan2(-x, -z);
      ctx.scene.add(m); active.meshes.push(m);
      active.turrets.push({ x, z, mesh: m });
    }
    // 中央浮動魔晶核（供旋轉光束與場地重心參考）
    const proj = buildSurviveCoreMesh();
    proj.position.set(0, 0, -2.5);
    ctx.scene.add(proj); active.meshes.push(proj);
    active.proj = { pos: proj.position, mesh: proj };
    active.atkCd = 0.55;
    active.patternIdx = 0;
    active.finalAnnounced = false;
    active.spHits = 0;
    active.spPerfect = 0;
    active.pendingHits = [];
    active.rotBeam = null;
    active.fakeSrc = { atk: Math.round(28 * sc.atk), type: 'survive' };
    const pl = ctx.getPlayer();
    if (pl) pl.pos.set(0, 0, 2.5);
    setHud('閃避生存！撐過 60 秒｜1:00', 0);
  }

  function fireSurvivePattern(finalPhase) {
    const pl = ctx.getPlayer();
    if (!pl) return;
    const pIdx = active.patternIdx % 4;
    active.patternIdx++;
    const src = active.fakeSrc;

    // 每次同時搭配可愛砲台的「紅色圓形符文圈＋直線預警／扇形預警」，畫面更有層次（傷害與節奏維持公平）
    if (pIdx === 0) {
      // 紅色圓形符文預警圈（追蹤玩家＋周圍）
      const n = finalPhase ? 6 : (active.elapsed > 25 ? 4 : 3);
      for (let i = 0; i < n; i++) {
        const pt = i === 0
          ? pl.pos.clone()
          : new THREE.Vector3(clamp(pl.pos.x + rand(-7.5, 7.5), -11, 11), 0, clamp(pl.pos.z + rand(-6.5, 6.5), -10, 10));
        const r = 2.4, dur = finalPhase ? 0.95 : 1.25;
        const tl = ctx.telegraph(pt, r, dur);
        decorateSurviveTelegraph(tl, 'circle', { r });
        active.pendingHits.push({
          t: dur,
          fn: () => {
            ctx.burst(pt.clone().setY(0.4), '#ff7c5c', 14, 6, 1.3);
            ctx.ring(pt, '#ff6852', r + 0.5, 0.35);
            ctx.AU.sfx('boom');
            for (const p of ctx.alivePlayers()) {
              if (Math.hypot(p.pos.x - pt.x, p.pos.z - pt.z) < r + 0.2) ctx.hurtPlayer(src, 1.05, p);
            }
          },
        });
      }
      // 順便由一座砲台射出單條直線預警（呼應 stage_survive.jpg 複合閃避畫面）
      const t = active.turrets[(active.patternIdx + 1) % active.turrets.length];
      const ang = Math.atan2(-t.x + rand(-2.5, 2.5), -t.z + rand(-2.5, 2.5));
      const len = 21, w = 2.0, dur = 1.35;
      t.mesh.rotation.y = ang;
      const ltl = ctx.telegraph(new THREE.Vector3(t.x, 0, t.z), 1.1, dur, { rect: [len, w], angle: ang });
      decorateSurviveTelegraph(ltl, 'rect', { len, w });
      active.pendingHits.push({
        t: dur,
        fn: () => {
          const fx = Math.sin(ang), fz = Math.cos(ang);
          for (let s = 2; s < len; s += 4) ctx.burst(new THREE.Vector3(t.x + fx * s, 0.7, t.z + fz * s), '#ffaa58', 5, 3);
          ctx.AU.sfx('thunder');
          for (const p of ctx.alivePlayers()) {
            const dx = p.pos.x - t.x, dz = p.pos.z - t.z;
            const along = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
            if (along > 0 && along < len && side < w * 0.5 + 0.3) ctx.hurtPlayer(src, 1.0, p);
          }
        },
      });
    } else if (pIdx === 1) {
      // 直線光束預警（從砲台射向玩家）＋ 旁邊一顆符文圈
      const t = active.turrets[Math.floor(Math.random() * active.turrets.length)];
      const ang = Math.atan2(pl.pos.x - t.x, pl.pos.z - t.z);
      const len = 23, w = 2.3, dur = finalPhase ? 0.95 : 1.2;
      t.mesh.rotation.y = ang;
      const tl = ctx.telegraph(new THREE.Vector3(t.x, 0, t.z), 1.2, dur, { rect: [len, w], angle: ang });
      decorateSurviveTelegraph(tl, 'rect', { len, w });
      active.pendingHits.push({
        t: dur,
        fn: () => {
          const fx = Math.sin(ang), fz = Math.cos(ang);
          for (let s = 2; s < len; s += 4) ctx.burst(new THREE.Vector3(t.x + fx * s, 0.7, t.z + fz * s), '#ff9955', 5, 3);
          ctx.AU.sfx('thunder');
          for (const p of ctx.alivePlayers()) {
            const dx = p.pos.x - t.x, dz = p.pos.z - t.z;
            const along = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
            if (along > 0 && along < len && side < w * 0.5 + 0.35) ctx.hurtPlayer(src, 1.1, p);
          }
        },
      });
    } else if (pIdx === 2) {
      // 扇形預警波動（從一側魔法砲台朝場內展開，對照 stage_survive.jpg 右下砲台扇形）
      const t = active.turrets[(active.patternIdx * 2) % active.turrets.length];
      const origin = new THREE.Vector3(t.x, 0, t.z);
      const ang = Math.atan2(pl.pos.x - t.x, pl.pos.z - t.z);
      const R = 11.5, arc = 1.25, dur = finalPhase ? 0.95 : 1.25;
      t.mesh.rotation.y = ang;
      const tl = ctx.telegraph(origin, R, dur, { arc, angle: ang });
      decorateSurviveTelegraph(tl, 'arc', { R, arc });
      active.pendingHits.push({
        t: dur,
        fn: () => {
          ctx.ring(origin, '#ff8866', R * 0.65, 0.45);
          ctx.AU.sfx('boom');
          for (const p of ctx.alivePlayers()) {
            const dx = p.pos.x - t.x, dz = p.pos.z - t.z, d = Math.hypot(dx, dz);
            const da = Math.atan2(Math.sin(Math.atan2(dx, dz) - ang), Math.cos(Math.atan2(dx, dz) - ang));
            if (d < R && Math.abs(da) < arc * 0.5) ctx.hurtPlayer(src, 1.05, p);
          }
        },
      });
    } else {
      // 旋轉光束（先預警再緩慢橫掃 3.2 秒）
      if (!active.rotBeam) {
        const pr = active.proj.pos;
        const startAng = Math.atan2(pl.pos.x - pr.x, pl.pos.z - pr.z) + 0.65;
        const dur = 1.05;
        const tl = ctx.telegraph(pr.clone(), 1.0, dur, { rect: [14.5, 1.4], angle: startAng });
        decorateSurviveTelegraph(tl, 'rect', { len: 14.5, w: 1.4 });
        active.pendingHits.push({
          t: dur,
          fn: () => {
            if (!active || active.type !== 'survive') return;
            const beam = new THREE.Mesh(
              new THREE.BoxGeometry(0.62, 0.5, 14.5),
              new THREE.MeshBasicMaterial({ color: '#ff5278', transparent: true, opacity: 0.85 })
            );
            beam.position.set(pr.x, 0.85, pr.z);
            ctx.scene.add(beam);
            active.beamMesh = beam;
            active.rotBeam = { ox: pr.x, oz: pr.z, ang: startAng, speed: finalPhase ? 1.55 : 1.15, dur: 3.2, t: 0, hitCd: 0 };
            ctx.AU.sfx('thunder');
          },
        });
      }
    }

    if (finalPhase) {
      const t = active.turrets[active.patternIdx % active.turrets.length];
      const fakeE = { pos: new THREE.Vector3(t.x, 0, t.z), atk: src.atk, radius: 0.8, big: false, d: { shot: 'star' } };
      for (let i = 0; i < 6; i++) ctx.eShoot(fakeE, (i / 6) * Math.PI * 2 + active.elapsed, 6.2, 0.75);
    }
  }

  function updateSurvive(dt) {
    const rem = Math.max(0, ctx.getTimeLeft());
    const finalPhase = rem <= 10;
    if (finalPhase && !active.finalAnnounced) {
      active.finalAnnounced = true;
      ctx.banner('🔥 最後 10 秒！最終彈幕來了！', 1.4);
      ctx.edgeFlash('#ff5577');
    }

    const pr = active.proj;
    pr.mesh.userData.body.rotation.y += dt * 1.6;
    pr.mesh.userData.crown.rotation.z += dt * 2.2;
    pr.mesh.position.y = Math.sin(active.elapsed * 2.5) * 0.2;

    active.turrets.forEach((t, idx) => {
      t.mesh.userData.orb.rotation.y += dt * 1.4;
      t.mesh.userData.orb.position.y = 2.08 + Math.sin(active.elapsed * 3.5 + idx) * 0.08;
    });

    for (let i = active.pendingHits.length - 1; i >= 0; i--) {
      active.pendingHits[i].t -= dt;
      if (active.pendingHits[i].t <= 0) {
        const fn = active.pendingHits[i].fn;
        active.pendingHits.splice(i, 1);
        fn();
      }
    }

    if (active.rotBeam) {
      const rb = active.rotBeam;
      rb.t += dt;
      rb.ang += rb.speed * dt;
      if (rb.hitCd > 0) rb.hitCd -= dt;
      const fx = Math.sin(rb.ang), fz = Math.cos(rb.ang);
      if (active.beamMesh) {
        active.beamMesh.position.set(rb.ox + fx * 7.25, 0.85, rb.oz + fz * 7.25);
        active.beamMesh.rotation.y = rb.ang;
      }
      if (rb.hitCd <= 0) {
        for (const p of ctx.alivePlayers()) {
          const dx = p.pos.x - rb.ox, dz = p.pos.z - rb.oz;
          const along = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
          if (along > 0.5 && along < 14.5 && side < 0.85) {
            rb.hitCd = 0.65;
            ctx.hurtPlayer(active.fakeSrc, 0.9, p);
          }
        }
      }
      if (rb.t >= rb.dur) {
        if (active.beamMesh) { ctx.scene.remove(active.beamMesh); disposeObj(active.beamMesh); active.beamMesh = null; }
        active.rotBeam = null;
      }
    }

    active.atkCd -= dt;
    if (active.atkCd <= 0) {
      fireSurvivePattern(finalPhase);
      active.atkCd = finalPhase ? 1.15 : Math.max(1.35, 2.25 - active.elapsed * 0.018);
    }

    const prog = clamp((60 - rem) / 60, 0, 1);
    setHud(`閃避生存！撐過 60 秒｜<b>${fmtMMSS(rem)}</b>`, prog);

    if (rem <= 0.15) {
      active.ended = true;
      active.won = true;
      active.resultStars = (active.spHits <= 1 || (active.spHits <= 3 && active.spPerfect >= 3)) ? 3 : active.spHits <= 5 ? 2 : 1;
      active.resultNote = `受傷 ${active.spHits} 次・完美閃避/格擋 ${active.spPerfect} 次`;
      ctx.endGame(true, false);
    }
  }

  // ---------- 6. 寶箱怪追逐 mimic ----------
  function initMimicStage(stage, ch, sc) {
    ctx.setTimeLeft(75); ctx.setStageTime(75);
    const e = ctx.spawnEnemy('mimic', new THREE.Vector3(0, 0, -5.5), false, false);
    e.isMimic = true;
    e.stageMimic = true;
    e.mimicNextDrop = 0.85;
    e.mimicStoneDone = false;
    e.mimicTrickCd = 3.8;
    e.mimicTurnAng = 0;
    e.mimicTurnT = 0;
    e.mimicDustCd = 0.12;
    e.mimicTrailDropCd = 0.65;
    active.mimic = e;
    const pl = ctx.getPlayer();
    if (pl) pl.pos.set(0, 0, 4.8);
    // 開場即在寶箱怪身後灑出幾枚閃亮金幣與彩色寶石（對照 stage_mimic.jpg）
    for (let k = 0; k < 4; k++) {
      spawnMimicCoin(new THREE.Vector3(rand(-2.5, 2.5), 0, -3.5 + k * 0.9), 4 + ch, false, k % 2 === 1);
    }
    setHud(`抓住寶箱怪！剩 ${fmtMMSS(75)}`, 1);
  }

  function spawnMimicCoin(pos, coinVal = 8, isStone = false, isGemVisual = false) {
    const g = new THREE.Group();
    if (isStone) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), lam('#7ae8ff', '#28a8ff', 0.85));
      m.scale.set(0.85, 1.35, 0.85); m.position.y = 0.5; g.add(m);
    } else if (isGemVisual) {
      // 彩色寶石（粉紫、翠綠、天藍）增加金幣價值並呼應 stage_mimic.jpg
      const gemCols = [['#ff6ad8', '#c820a8'], ['#4ef2c2', '#18a880'], ['#88a4ff', '#3c5ee8']];
      const [c1, c2] = gemCols[(Math.random() * gemCols.length) | 0];
      const m = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.30, 0),
        new THREE.MeshPhongMaterial({ color: c1, emissive: c2, emissiveIntensity: 0.6, flatShading: true, shininess: 100 })
      );
      m.scale.set(0.9, 1.3, 0.9); m.position.y = 0.45; g.add(m);
    } else {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.11, 14), lam('#ffd84d', '#d88810', 0.58));
      m.rotation.x = Math.PI / 2; m.position.y = 0.45; g.add(m);
    }
    const pt = new THREE.Vector3(clamp(pos.x + rand(-1.6, 1.6), -16, 16), 0, clamp(pos.z + rand(-1.6, 1.6), -16, 16));
    g.position.copy(pt);
    ctx.scene.add(g);
    const list = active ? active.coins : null;
    if (list) list.push({ g, pos: pt, coinVal, isStone, t: 0, life: 22 });
    else {
      const sv = ctx.getSv();
      if (sv) {
        if (isStone) { sv.stones = (sv.stones || 0) + 1; bonusMimicLoot.stones++; }
        else { sv.coins = (sv.coins || 0) + coinVal; bonusMimicLoot.coins += coinVal; }
      }
      ctx.scene.remove(g); disposeObj(g);
    }
  }

  function updateMimicStage(dt) {
    const m = active.mimic;
    const pl = ctx.getPlayer();
    for (let i = active.coins.length - 1; i >= 0; i--) {
      const c = active.coins[i];
      c.t += dt; c.life -= dt;
      c.g.rotation.y += dt * 4.2;
      c.g.position.y = Math.sin(c.t * 5) * 0.12;
      let picked = false;
      if (pl && Math.hypot(pl.pos.x - c.pos.x, pl.pos.z - c.pos.z) < 2.2) {
        picked = true;
        if (c.isStone) {
          active.extraStones++;
          ctx.floatText('💎 強化石 +1', c.pos, 'info');
        } else {
          active.extraCoins += c.coinVal;
          ctx.floatText(`🪙 +${c.coinVal}`, c.pos, 'info');
        }
        ctx.AU.sfx('perfect');
      }
      if (picked || c.life <= 0) {
        ctx.scene.remove(c.g); disposeObj(c.g);
        active.coins.splice(i, 1);
      }
    }

    const hpFrac = m && m.alive ? clamp(m.hp / Math.max(1, m.maxHp), 0, 1) : 0;
    const rem = Math.max(0, ctx.getTimeLeft());
    setHud(
      `抓住寶箱怪！剩 <b>${fmtMMSS(rem)}</b>`,
      clamp(rem / 75, 0, 1),
      `寶箱怪血量 ${Math.round(hpFrac * 100)}%｜已撿 🪙${active.extraCoins}${active.extraStones ? ` 💎${active.extraStones}` : ''}`
    );
    if (m && m.alive) renderArrows([{ x: m.pos.x, z: m.pos.z, color: '#ffd24d', label: '寶箱怪' }]);
    else renderArrows([]);

    if (ctx.getTimeLeft() <= 0.15 && m && m.alive) {
      active.ended = true;
      ctx.burst(m.pos.clone().setY(0.8), '#c58cff', 28, 7, 1.5);
      ctx.banner(`💨 寶箱怪逃走了！帶走了路上撿到的 🪙${active.extraCoins}`, 1.6);
      ctx.endGame(false, true);
    }
  }

  // ================= 特殊 AI 掛鉤（給 game.js updateEnemy 呼叫） =================

  function updateEnemyAI(e, dt) {
    if (!e.alive || e.state === 'spawn' || e.stun > 0) return false;

    // 1. 寶箱怪（專關或一般關驚喜事件）
    if (e.isMimic) {
      const pl = ctx.getPlayer();
      const parts = e.body && e.body.children[0] && e.body.children[0].userData.mimicParts;
      if (parts) {
        const s = Math.sin(e.age * 16);
        if (parts.legs) parts.legs.forEach((l, i) => { l.rotation.x = (i % 2 ? s : -s) * 0.65; });
        if (parts.lidPivot) parts.lidPivot.rotation.x = -0.35 - Math.abs(Math.sin(e.age * 7.5)) * 0.36;
        if (parts.tongue) parts.tongue.rotation.z = Math.sin(e.age * 12) * 0.18;
      }
      // 奔跑身後揚起煙塵與偶爾灑落亮晶晶金幣寶石（對照 stage_mimic.jpg）
      if (active && active.type === 'mimic') {
        e.mimicDustCd = (e.mimicDustCd || 0.2) - dt;
        if (e.mimicDustCd <= 0) {
          e.mimicDustCd = 0.22;
          spawnDustPuff(e.pos);
        }
        e.mimicTrailDropCd = (e.mimicTrailDropCd || 1.2) - dt;
        if (e.mimicTrailDropCd <= 0 && active.coins.length < 14) {
          e.mimicTrailDropCd = 1.6;
          spawnMimicCoin(e.pos, 4 + ctx.P.chapterOf(ctx.getStage()), false, Math.random() < 0.45);
        }
      }
      if (e.bonusMimic) {
        e.mimicLife -= dt;
        if (e.mimicLife <= 0) {
          ctx.burst(e.pos.clone().setY(0.8), '#c58cff', 20, 6);
          ctx.floatText('💨 寶箱怪溜走了！', e.pos, 'info');
          e.alive = false; e.gone = true;
          if (e.bar) e.bar.remove();
          ctx.scene.remove(e.root);
          return true;
        }
      }
      if (pl) {
        let dx = e.pos.x - pl.pos.x, dz = e.pos.z - pl.pos.z;
        const d = Math.hypot(dx, dz) || 1;
        dx /= d; dz /= d;
        const rCenter = Math.hypot(e.pos.x, e.pos.z);
        if (rCenter > ctx.ARENA - 5.5) {
          const tx = -e.pos.z / (rCenter || 1), tz = e.pos.x / (rCenter || 1);
          dx = dx * 0.25 + tx * 0.65 - (e.pos.x / rCenter) * 0.35;
          dz = dz * 0.25 + tz * 0.65 - (e.pos.z / rCenter) * 0.35;
        }
        if (e.mimicTurnT > 0) {
          e.mimicTurnT -= dt;
          dx = Math.sin(e.mimicTurnAng); dz = Math.cos(e.mimicTurnAng);
        }
        const L = Math.hypot(dx, dz) || 1;
        const sp = e.speed * (e.slow > 0 ? 0.45 : 1) * (d < 5 ? 1.12 : 0.92);
        e.pos.x += (dx / L) * sp * dt;
        e.pos.z += (dz / L) * sp * dt;
        e.root.rotation.y = Math.atan2(dx, dz);
        e.lift = Math.abs(Math.sin(e.age * 14)) * 0.24;
        const cl = Math.hypot(e.pos.x, e.pos.z);
        if (cl > ctx.ARENA - 2.0) { e.pos.x *= (ctx.ARENA - 2.0) / cl; e.pos.z *= (ctx.ARENA - 2.0) / cl; }
      }
      e.mimicTrickCd = (e.mimicTrickCd || 5) - dt;
      if (e.mimicTrickCd <= 0) {
        e.mimicTrickCd = rand(5.5, 7.5);
        const trick = (Math.random() * 4) | 0;
        if (trick === 0) {
          ctx.floatText('🪙 甩出金幣寶石！', e.pos, 'info');
          for (let k = 0; k < 3; k++) spawnMimicCoin(e.pos, 6 + ctx.P.chapterOf(ctx.getStage()) * 2, false, k === 1);
        } else if (trick === 1) {
          ctx.burst(e.pos.clone().setY(0.8), '#ece2cc', 22, 4, 2.2, -1);
          ctx.floatText('💨 煙霧轉向！', e.pos, 'info');
          e.mimicTurnAng = e.root.rotation.y + (Math.random() < 0.5 ? 1.5 : -1.5);
          e.mimicTurnT = 1.4;
        } else if (trick === 2) {
          e.mimicTurnAng = Math.atan2(-e.pos.x, -e.pos.z) + rand(-0.7, 0.7);
          e.mimicTurnT = 1.2;
          ctx.burst(e.pos.clone().setY(0.3), '#ffe088', 10, 4);
        } else if (!e.bonusMimic) {
          const minions = ctx.getEnemies().filter(o => o.alive && !o.isMimic).length;
          if (minions < 4) {
            ctx.floatText('👾 召喚小怪擋路！', e.pos, 'info');
            for (let k = 0; k < 2; k++) {
              const p = new THREE.Vector3(clamp(e.pos.x + rand(-2, 2), -15, 15), 0, clamp(e.pos.z + rand(-2, 2), -15, 15));
              ctx.spawnEnemy(pickStageMob(ctx.getStage(), k), p, false, false);
            }
          }
        }
      }
      e.slow = Math.max(0, (e.slow || 0) - dt);
      return true;
    }

    // 2. 守護水晶的怪
    if (active && active.type === 'crystal' && e.spMode === 'crystal') {
      if (e.spAggroT > 0) {
        e.spAggroT -= dt;
        return false;
      }
      const aliveC = active.crystals.filter(c => c.alive);
      if (!aliveC.length) return false;
      let best = aliveC[0], bd = Infinity;
      for (const c of aliveC) {
        const d = Math.hypot(c.x - e.pos.x, c.z - e.pos.z);
        if (d < bd) { bd = d; best = c; }
      }
      const sp = e.speed * (e.slow > 0 ? 0.5 : 1);
      e.slow = Math.max(0, (e.slow || 0) - dt);
      e.root.rotation.y = Math.atan2(best.x - e.pos.x, best.z - e.pos.z);
      if (bd > best.r + e.radius + 0.55) {
        e.pos.x += ((best.x - e.pos.x) / bd) * sp * dt;
        e.pos.z += ((best.z - e.pos.z) / bd) * sp * dt;
        e.lift = Math.abs(Math.sin(e.age * 8)) * 0.14;
      } else {
        e.spAtkCd = (e.spAtkCd || 1.2) - dt;
        if (e.spAtkCd <= 0) {
          e.spAtkCd = 1.8;
          const dmg = Math.max(8, Math.round(e.atk * 0.45));
          best.hp = Math.max(0, best.hp - dmg);
          best.hitFlash = 0.2;
          ctx.burst(new THREE.Vector3(best.x, 1.6, best.z), '#ff6688', 8, 4);
          ctx.floatText(`-${dmg}`, new THREE.Vector3(best.x, 2.7, best.z), 'hurt');
          ctx.AU.sfx('hurt');
          if (best.hp <= 0) {
            best.alive = false;
            ctx.burst(new THREE.Vector3(best.x, 1.8, best.z), '#8cb4ff', 32, 8, 1.6);
            ctx.ring(new THREE.Vector3(best.x, 0, best.z), '#ff4466', 5, 0.6);
          }
        }
      }
      return true;
    }

    // 3. 護送小精靈的怪
    if (active && active.type === 'escort' && e.spRole === 'fairy') {
      const f = active.fairy;
      if (!f || f.hp <= 0) return false;
      const dx = f.pos.x - e.pos.x, dz = f.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1;
      const sp = e.speed * (e.slow > 0 ? 0.5 : 1);
      e.slow = Math.max(0, (e.slow || 0) - dt);
      e.root.rotation.y = Math.atan2(dx, dz);
      if (d > 1.35 + e.radius) {
        e.pos.x += (dx / d) * sp * dt;
        e.pos.z += (dz / d) * sp * dt;
        e.lift = Math.abs(Math.sin(e.age * 8)) * 0.14;
      } else {
        e.spAtkCd = (e.spAtkCd || 1.2) - dt;
        if (e.spAtkCd <= 0) {
          e.spAtkCd = 1.8;
          const dmg = Math.max(8, Math.round(e.atk * 0.45));
          f.hp = Math.max(0, f.hp - dmg);
          f.hitFlash = 0.25;
          f.exclaimT = 2.0;
          ctx.burst(f.pos.clone().setY(1.2), '#ff6688', 8, 4);
          ctx.AU.sfx('hurt');
          if (f.warnCd <= 0) {
            f.warnCd = 1.8;
            ctx.floatText('❗ 小精靈被打！', f.pos.clone().setY(2.2), 'hurt');
          }
        }
      }
      return true;
    }

    // 4. 救援籠子的守衛怪
    if (active && active.type === 'rescue' && e.spMode === 'guard' && !e.spAwake) {
      const pl = ctx.getPlayer();
      if (pl && Math.hypot(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z) < 8.5) {
        e.spAwake = true;
        return false;
      }
      const a = e.age * 0.7 + (e.spHome ? e.spHome.x : 0);
      const tx = (e.spHome ? e.spHome.x : 0) + Math.cos(a) * 2.4;
      const tz = (e.spHome ? e.spHome.z : 0) + Math.sin(a) * 2.4;
      const dx = tx - e.pos.x, dz = tz - e.pos.z, d = Math.hypot(dx, dz);
      if (d > 0.2) {
        e.pos.x += (dx / d) * e.speed * 0.45 * dt;
        e.pos.z += (dz / d) * e.speed * 0.45 * dt;
        e.root.rotation.y = Math.atan2(dx, dz);
      }
      return true;
    }

    return false;
  }

  // ================= 事件回呼（給 game.js 呼叫） =================

  function onEnemyDamaged(e, dmg, opts, pl) {
    if (!e) return;
    if (e.spMode === 'guard') e.spAwake = true;
    if (e.spMode === 'crystal') e.spAggroT = 2.5;
    if (e.isMimic) {
      if (opts && (opts.stun || opts.slow || opts.freeze)) {
        if (opts.stun) e.stun = Math.max(e.stun, opts.stun * 1.3);
        if (opts.slow) e.slow = Math.max(e.slow, opts.slow * 1.3);
        if ((e.mimicCcTxt || 0) < e.age) {
          e.mimicCcTxt = e.age + 2.2;
          ctx.floatText('⚡ 控住寶箱怪了！快打！', e.pos, 'info');
        }
      }
      const frac = e.hp / Math.max(1, e.maxHp);
      if (frac <= (e.mimicNextDrop ?? 0.85)) {
        e.mimicNextDrop = (e.mimicNextDrop ?? 0.85) - 0.16;
        const ch = ctx.P.chapterOf(ctx.getStage());
        spawnMimicCoin(e.pos, 8 + ch * 3, false, false);
        spawnMimicCoin(e.pos, 8 + ch * 3, false, true);
      }
      if (!e.mimicStoneDone && frac <= 0.5) {
        e.mimicStoneDone = true;
        spawnMimicCoin(e.pos, 0, true, false);
      }
    }
  }

  function onEnemyKilled(e) {
    if (!e || !e.isMimic) return;
    const ch = ctx.P.chapterOf(ctx.getStage());
    if (e.bonusMimic) {
      const c = 25 + ch * 12;
      const sv = ctx.getSv();
      if (sv) { sv.coins = (sv.coins || 0) + c; sv.stones = (sv.stones || 0) + 1; }
      bonusMimicLoot.coins += c; bonusMimicLoot.stones += 1;
      ctx.burst(e.pos.clone().setY(1.0), '#ffd84d', 36, 8, 1.6);
      ctx.ring(e.pos, '#ffe066', 5, 0.7);
      ctx.banner(`🎉 打倒野生寶箱怪！金幣 +${c}・強化石 +1`, 1.6);
      return;
    }
    if (active && active.type === 'mimic' && !active.ended) {
      const baseCoins = Math.round(ctx.P.stageReward(active.stage, true).coins * 0.35);
      active.extraCoins += baseCoins;
      active.extraStones += 1;
      ctx.burst(e.pos.clone().setY(1.0), '#ffd84d', 48, 9, 1.8);
      ctx.ring(e.pos, '#ffe066', 6, 0.8);
      active.ended = true;
      active.won = true;
      active.resultStars = active.elapsed <= 40 ? 3 : active.elapsed <= 60 ? 2 : 1;
      active.resultNote = `用時 ${Math.round(active.elapsed)} 秒・寶箱怪額外掉落 🪙${active.extraCoins} 💎${active.extraStones}`;
      ctx.endGame(true, false);
    }
  }

  function onPlayerHit(pos, radius, power = 1, dir = null, isSkill = false) {
    if (!active || active.ended) return false;
    let interacted = false;
    if (active.type === 'rescue') {
      for (const c of active.cages) {
        if (c.opened || c.expired) continue;
        if (Math.hypot(c.x - pos.x, c.z - pos.z) < radius + c.r) {
          hitCage(c, isSkill ? 2 : 1);
          interacted = true;
        }
      }
    } else if (active.type === 'puzzle') {
      if (active.doorOpen && !active.chestOpened) {
        if (Math.hypot(active.chestPos.x - pos.x, active.chestPos.z - pos.z) < radius + 1.8) {
          openPuzzleChest();
          return true;
        }
      }
      const pz = active.curPuzzle;
      if (!pz || pz.solved) return interacted;
      if (pz.kind === 'push' && pz.block.hitCd <= 0) {
        const b = pz.block;
        if (Math.hypot(b.pos.x - pos.x, b.pos.z - pos.z) < radius + 1.35) {
          b.hitCd = 0.22;
          const pl = ctx.getPlayer();
          let dx = dir ? dir.x : (pl ? b.pos.x - pl.pos.x : 1);
          let dz = dir ? dir.z : (pl ? b.pos.z - pl.pos.z : 0);
          const L = Math.hypot(dx, dz) || 1;
          nudgePushBlock(dx / L, dz / L, isSkill ? 3.2 : 2.1);
          ctx.burst(b.pos.clone().setY(0.8), '#9ae8ff', 8, 4);
          ctx.AU.sfx('hit');
          interacted = true;
        }
      } else if (pz.kind === 'torches') {
        for (const t of pz.torches) {
          if (Math.hypot(t.x - pos.x, t.z - pos.z) < radius + 1.2) {
            lightTorch(t);
            interacted = true;
          }
        }
      } else if (pz.kind === 'switch') {
        for (const sw of pz.switches) {
          if (!sw.done && Math.hypot(sw.x - pos.x, sw.z - pos.z) < radius + 1.25) {
            hitSwitch(sw, isSkill ? 2 : 1);
            interacted = true;
          }
        }
      }
    }
    return interacted;
  }

  function onPlayerProjectileHit(b) {
    if (!active || active.ended || !b || !b.friendly) return false;
    const p = b.m.position;
    const dir = b.v ? { x: b.v.x, z: b.v.z } : null;
    return onPlayerHit(p, 0.85, 1, dir, false);
  }

  function onPlayerHealSkill(pl) {
    if (!active || active.type !== 'escort' || !active.fairy || active.fairy.hp <= 0) return;
    const f = active.fairy;
    if (pl && Math.hypot(pl.pos.x - f.pos.x, pl.pos.z - f.pos.z) < 9) {
      const gain = Math.round(f.maxHp * 0.08);
      f.hp = Math.min(f.maxHp, f.hp + gain);
      ctx.floatText(`+${gain} 🧚`, f.pos.clone().setY(1.8), 'heal');
    }
  }

  function onPlayerHurt(p) {
    if (active && active.type === 'survive') active.spHits++;
  }

  function onPlayerPerfect(p) {
    if (active && active.type === 'survive') active.spPerfect++;
  }

  function onPlayerDown(p) {
    if (!active || active.ended) return false;
    if (active.type === 'crystal' || active.type === 'puzzle') {
      active.respawnT = 3.0;
      p.hp = 1;
      p.iframe = 3.5;
      p.state = 'hit'; p.st = 0; p.dur = 3.0;
      p.a.play(p.c.anim.death, { loop: false });
      ctx.banner(active.type === 'crystal' ? '💫 主角倒地！3 秒後復活（水晶還在撐！）' : '💫 站起來！3 秒後繼續解開機關！', 1.5);
      return true;
    }
    return false;
  }

  function update(dt) {
    if (!active || active.ended) return;
    active.elapsed += dt;
    updateFxItems(dt);
    if (active.respawnT > 0) {
      active.respawnT -= dt;
      if (active.respawnT <= 0) {
        const p = ctx.getPlayer();
        if (p) {
          p.hp = Math.round(p.maxHp * 0.6);
          p.iframe = 2.0;
          p.state = 'idle'; p.st = 0;
          p.a.play(p.c.anim.idle);
          ctx.ring(p.pos, '#88ffaa', 3.5, 0.5);
          ctx.floatText('✨ 復活了！', p.pos, 'heal');
        }
      }
    }
    if (active.type === 'crystal') updateCrystal(dt);
    else if (active.type === 'escort') updateEscort(dt);
    else if (active.type === 'rescue') updateRescue(dt);
    else if (active.type === 'puzzle') updatePuzzle(dt);
    else if (active.type === 'survive') updateSurvive(dt);
    else if (active.type === 'mimic') updateMimicStage(dt);
  }

  function getResultSummary(win) {
    if (!active) return null;
    const meta = ctx.P.SPECIAL_META[active.type];
    const stars = win ? clamp(active.resultStars || 1, 1, 3) : 0;
    const starBonusStone = win && stars === 3 ? 1 : 0;
    return {
      type: active.type,
      name: meta ? `${meta.icon} ${meta.name}` : active.type,
      stars,
      extraStones: (active.extraStones || 0) + starBonusStone,
      starBonusStone,
      extraCoins: active.extraCoins || 0,
      guaranteedRareDrop: Boolean(win && active.guaranteedRareDrop),
      note: active.resultNote || '',
    };
  }

  function nearestInteractTarget(pos, maxD = 13) {
    if (!active || active.ended || !pos) return null;
    let best = null, bd = maxD;
    const consider = (x, z, r = 1.0) => {
      const d = Math.hypot(x - pos.x, z - pos.z);
      if (d < bd) { bd = d; best = { pos: new THREE.Vector3(x, 0, z), radius: r }; }
    };
    if (active.type === 'rescue') {
      for (const c of active.cages) if (!c.opened && !c.expired) consider(c.x, c.z, c.r);
    } else if (active.type === 'puzzle') {
      if (active.doorOpen && !active.chestOpened) consider(active.chestPos.x, active.chestPos.z, 1.2);
      const pz = active.curPuzzle;
      if (pz && !pz.solved) {
        if (pz.kind === 'push' && pz.block) consider(pz.block.pos.x, pz.block.pos.z, 1.1);
        else if (pz.kind === 'torches') { for (const t of pz.torches) if (t.litT <= 0) consider(t.x, t.z, 0.9); }
        else if (pz.kind === 'switch') { for (const sw of pz.switches) if (!sw.done) consider(sw.x, sw.z, 1.0); }
      }
    }
    return best;
  }

  return {
    maybeSpawnBonusMimic,
    startSpecial,
    isActive: () => (active ? active.type : null),
    getState: () => active,
    isAttackLocked: () => Boolean(active && active.type === 'survive' && !active.ended),
    nearestInteractTarget,
    update,
    updateEnemyAI,
    onEnemyDamaged,
    onEnemyKilled,
    onPlayerHit,
    onPlayerProjectileHit,
    onPlayerHealSkill,
    onPlayerHurt,
    onPlayerPerfect,
    onPlayerDown,
    getResultSummary,
    cleanup() { cleanupSpecial(); },
  };
}
