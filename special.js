// 星光勇者 · 特殊關卡（原有 6 種＋新小遊戲外掛）— 僅在試玩開關 BETA 開啟時運作
import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js?v=20261230d';
import * as mgStarfall from './minigames/starfall.js?v=20261230d';
import * as mgWhack from './minigames/whack.js?v=20261230d';
import * as mgRhythm from './minigames/rhythm.js?v=20261230d';
import * as mgShadow from './minigames/shadow.js?v=20261230d';
import * as mgIcerink from './minigames/icerink.js?v=20261230d';
import * as mgMelontower from './minigames/melontower.js?v=20261230d';
import * as mgSneeze from './minigames/sneeze.js?v=20261230d';
import * as mgBoarbump from './minigames/boarbump.js?v=20261230d';
const MINIGAMES = {
  starfall: mgStarfall,
  whack: mgWhack,
  rhythm: mgRhythm,
  shadow: mgShadow,
  icerink: mgIcerink,
  melontower: mgMelontower,
  sneeze: mgSneeze,
  boarbump: mgBoarbump,
};

// 特殊關卡 3D 模型快取（GLB 載入前或載入失敗一律自動退回程式生成造型）
// Day 3 烘焙完畢的有機生物 GLB（sp_mimic / sp_rabbit / sp_deer / sp_squirrel / sp_fox / sp_bird / sp_princess）加入下方陣列即可無縫啟用
const SP_CREATURE_GLB_KEYS = ['sp_mimic', 'sp_princess', 'sp_rabbit', 'sp_deer', 'sp_squirrel', 'sp_fox', 'sp_bird'];
// 新小遊戲 3D 模型（第 16 節：樹靈、鐵甲豬、豬王、烏鴉）
const MG_3D_GLB_KEYS = ['mg_tree_spirit', 'mg_boar', 'mg_boar_king', 'mg_crow'];
const SP_GLB_KEYS = [
  'sp_arch', 'sp_pillar', 'sp_fence',
  'sp_tree_purple', 'sp_tree_green',
  'sp_portal', 'sp_crystal_switch', 'sp_guard_crystal',
  'sp_cage_body', 'sp_cage_door',
  'sp_door_frame', 'sp_door_leaf_l', 'sp_door_leaf_r',
  'sp_block', 'sp_torch', 'sp_turret',
  ...SP_CREATURE_GLB_KEYS,
  ...MG_3D_GLB_KEYS,
];
const ANIMAL_GLB_KEYS = ['sp_rabbit', 'sp_deer', 'sp_squirrel', 'sp_fox', 'sp_bird'];
const SP_GLB_KEY_SET = new Set(SP_GLB_KEYS);
const spGlbCache = new Map();
const spGlbListeners = new Set();
const spGlbLoader = new GLTFLoader();
const spTexLoader = new THREE.TextureLoader();
const spTexCache = new Map();
let spGlbNotifyScheduled = false;

function hasSpecialGlb(key) {
  return SP_GLB_KEY_SET.has(key);
}

const spTexWait = new Map();   // 還在下載時又有人要同一張圖：排隊，下載好一起通知
let spGen = 0;                 // 每離開一次特殊關 +1，用來認出已經離場的物件
function loadSpecialTex(filename, onLoaded) {
  if (spTexCache.has(filename)) {
    const cached = spTexCache.get(filename);
    if (cached && onLoaded) onLoaded(cached);
    else if (onLoaded) spTexWait.set(filename, [...(spTexWait.get(filename) || []), onLoaded]);
    return cached;
  }
  spTexCache.set(filename, null);
  spTexLoader.load(
    `assets/special/${filename}?v=20261230d`,
    (tex) => {
      tex.flipY = false;
      tex.colorSpace = THREE.SRGBColorSpace;
      spTexCache.set(filename, tex);
      if (onLoaded) onLoaded(tex);
      for (const fn of spTexWait.get(filename) || []) fn(tex);
      spTexWait.delete(filename);
    },
    undefined,
    () => { spTexCache.delete(filename); spTexWait.delete(filename); }
  );
  return null;
}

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
  spGlbLoader.loadAsync(`assets/special/${key}.glb?v=20261230d`).then(g => {
    g.scene.traverse(o => {
      if (o.isMesh) {
        if (o.geometry && !o.geometry.attributes.normal) o.geometry.computeVertexNormals();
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
  const gen = spGen, inScene = () => { let r = host; while (r.parent) r = r.parent; return Boolean(r.isScene); };
  const unsub = onSpecialGlbReady(() => {
    if (gen !== spGen && !inScene()) { unsub(); return; }   // 已經離場的物件不再換模型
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

function getRuneNumTex(num) {
  return cachedTex('runeNum_' + num, 256, (g, S) => {
    const c = S / 2;
    g.clearRect(0, 0, S, S);
    const rg = g.createRadialGradient(c, c, 12, c, c, S * 0.46);
    rg.addColorStop(0, 'rgba(255,250,196,0.96)');
    rg.addColorStop(0.55, 'rgba(92,222,255,0.82)');
    rg.addColorStop(0.84, 'rgba(66,136,255,0.35)');
    rg.addColorStop(1, 'rgba(66,136,255,0)');
    g.fillStyle = rg;
    g.beginPath(); g.arc(c, c, S * 0.46, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fff5b8'; g.lineWidth = 8;
    g.beginPath(); g.arc(c, c, S * 0.34, 0, Math.PI * 2); g.stroke();
    g.font = '900 132px -apple-system, BlinkMacSystemFont, "PingFang TC", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.strokeStyle = '#1b1444'; g.lineWidth = 18;
    g.strokeText(String(num), c, c + 6);
    g.fillStyle = '#fffbe0';
    g.fillText(String(num), c, c + 6);
  });
}

function getStunStarTex() {
  return cachedTex('stunStarSpr', 128, (g, S) => {
    const c = S / 2;
    g.clearRect(0, 0, S, S);
    const rg = g.createRadialGradient(c, c, 6, c, c, S * 0.48);
    rg.addColorStop(0, 'rgba(255,244,148,0.95)');
    rg.addColorStop(0.55, 'rgba(255,204,48,0.48)');
    rg.addColorStop(1, 'rgba(255,190,32,0)');
    g.fillStyle = rg;
    g.beginPath(); g.arc(c, c, S * 0.48, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffe852';
    g.strokeStyle = '#8f4d00'; g.lineWidth = 7; g.lineJoin = 'round';
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const r = i % 2 === 0 ? S * 0.38 : S * 0.17;
      const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath(); g.fill(); g.stroke();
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
    // 寶箱怪會隱身（改透明度），材質要自己一份，不能動到共用的
    glb.traverse(o => { if (o.isMesh && o.material) { const own = (m) => { const c = m.clone(); c.userData = { sharedMap: true }; return c; }; o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material); } });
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

  const progRing = new THREE.Mesh(new THREE.RingGeometry(1.58, 1.98, 28), glowMat('#78f5a8', 0.85, true));
  progRing.rotation.x = -Math.PI / 2; progRing.position.y = 0.06;
  progRing.scale.setScalar(0.01);
  progRing.visible = false;
  g.add(progRing);

  g.userData = { animal, ringM, doorPivot, openGlow, progRing };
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
  // 浮動大數字 1～8（記憶階段亮起與踩對後保持顯示）
  const numSpr = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getRuneNumTex(1), transparent: true, opacity: 1, depthWrite: false, depthTest: false,
  }));
  numSpr.scale.set(1.85, 1.85, 1);
  numSpr.position.set(0, 2.25, 0);
  numSpr.renderOrder = 8;
  numSpr.visible = false;
  g.add(numSpr);
  g.userData = { disc: litTop, beam, innerBeam, numSpr, col: color };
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

// 9b) 推石塊障礙：石柱與矮石柵欄
function buildStonePillarMesh() {
  const g = new THREE.Group();
  const stoneM = lam('#8a8880');
  const stoneD = lam('#62605a');
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.36, 1.75), stoneD);
  base.position.y = 0.18; g.add(base);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 2.05, 8), stoneM);
  col.position.y = 1.36; g.add(col);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.30, 1.52), stoneD);
  cap.position.y = 2.48; g.add(cap);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.14, 8), lam('#6bc4e8', '#3c88cc', 0.45));
  band.position.y = 1.65; g.add(band);
  return g;
}

function buildStoneFenceMesh(len = 6.0) {
  const g = new THREE.Group();
  const stoneM = lam('#84827a');
  const stoneD = lam('#5e5c56');
  const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 1.15, 0.78), stoneM);
  rail.position.y = 0.62; g.add(rail);
  const top = new THREE.Mesh(new THREE.BoxGeometry(len + 0.2, 0.22, 0.94), stoneD);
  top.position.y = 1.24; g.add(top);
  [-len * 0.48, 0, len * 0.48].forEach(px => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.72, 0.98), stoneD);
    post.position.set(px, 0.86, 0); g.add(post);
  });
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
  let orb = null;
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
    crystal.position.y = 2.08; fb.add(crystal); orb = crystal;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.72, 10), stoneDark);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 1.06, 0.68); fb.add(barrel);
    const muzzleRim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.06, 7, 16), goldM);
    muzzleRim.position.set(0, 1.06, 1.04); fb.add(muzzleRim);
  }, null, () => { orb = null; g.userData.orb = null; });

  const muzzleCore = new THREE.Mesh(new THREE.CircleGeometry(0.22, 12), glowMat('#ffd978', 0.85, true));
  muzzleCore.position.set(0, 1.06, 1.11); g.add(muzzleCore);

  g.scale.setScalar(1.06);
  g.userData = { orb, barrel: host, muzzleCore };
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
  const arenaR = () => (ctx.getArena ? ctx.getArena() : ctx.ARENA);
  const getMinigame = (type) => (type && MINIGAMES[type] ? MINIGAMES[type] : null);
  if (ctx.P && ctx.P.registerSpecialModule) {
    for (const [id, mod] of Object.entries(MINIGAMES)) {
      if (mod) ctx.P.registerSpecialModule(id);
    }
  }

  // ---------- 符文記憶階段中央大字（倒數／亮燈／開始／踩錯） ----------
  function showRuneMsg(mainHtml, subText = '', cls = '') {
    const hud = $id('hud');
    if (!hud) return;
    let el = $id('sp-rune-msg');
    if (!el) {
      el = document.createElement('div');
      el.id = 'sp-rune-msg';
      el.className = 'hidden';
      hud.appendChild(el);
    }
    el.className = cls ? cls : '';
    el.innerHTML = `<div class="srm-main">${mainHtml}</div>` + (subText ? `<div class="srm-sub">${subText}</div>` : '');
  }
  function clearRuneMsg() {
    const el = $id('sp-rune-msg');
    if (el) el.className = 'hidden';
  }

  // ---------- 畫面上方任務列下方的單行半透明小提示（不擋主角與落石預警） ----------
  function syncTopTipPos() {
    const tip = $id('sp-top-tip');
    const spHud = $id('sp-hud');
    if (!tip || tip.classList.contains('hidden') || !spHud || spHud.classList.contains('hidden')) return;
    const r = spHud.getBoundingClientRect();
    if (r.bottom > 0) tip.style.top = `${Math.round(r.bottom + 5)}px`;
  }
  function showTopTip(text, cls = '') {
    const hud = $id('hud');
    if (!hud) return;
    let el = $id('sp-top-tip');
    if (!el) {
      el = document.createElement('div');
      el.id = 'sp-top-tip';
      el.className = 'hidden';
      hud.appendChild(el);
    }
    el.className = cls ? cls : '';
    el.textContent = text;
    syncTopTipPos();
  }
  function clearTopTip() {
    const el = $id('sp-top-tip');
    if (el) el.className = 'hidden';
  }

  function setInvertMoveUi(on) {
    const joyEl = $id('joy');
    if (joyEl) joyEl.classList.toggle('joy-invert', Boolean(on));
    const hud = $id('hud');
    let badge = $id('sp-joy-invert');
    if (on) {
      if (hud && !badge) {
        badge = document.createElement('div');
        badge.id = 'sp-joy-invert';
        badge.innerHTML = '<span class="sji-ico" aria-label="方向鏡射中">🔄</span>';
        hud.appendChild(badge);
      }
      if (badge) badge.classList.remove('hidden');
    } else if (badge) {
      badge.classList.add('hidden');
    }
  }

  // ---------- 統一上方任務列（半透明圓角深紫框＋白字標題＋藍色進度條） ----------
  function setHud(titleHtml, frac = 0, subHtml = '', show = true) {
    const el = $id('sp-hud');
    if (!el) return;
    el.classList.toggle('hidden', !show);
    if (!show) return;
    const pct = clamp(frac * 100, 0, 100).toFixed(1);
    const prTag = active && active.isPractice ? '<div class="sp-hud-practice">🔁 練習重打模式（今日獎勵已領，本次無獎勵）</div>' : '';
    el.innerHTML =
      `<div class="sp-hud-title">${titleHtml}</div>` +
      `<div class="sp-hud-bar"><i style="width:${pct}%"></i></div>` +
      (subHtml ? `<div class="sp-hud-sub">${subHtml}</div>` : '') +
      prTag;
    syncTopTipPos();
  }

  // ---------- 特殊關卡開場遊戲說明（BETA：先暫停說明，按開始才倒數 3、2、1） ----------
  const SP_SKIP_PREFIX = 'hero-sp-intro-skip-';
  function getIntroSkip(type) {
    if (!type) return false;
    try { return localStorage.getItem(SP_SKIP_PREFIX + type) === '1'; } catch (_) { return false; }
  }
  function setIntroSkip(type, skip) {
    if (!type) return;
    try {
      if (skip) localStorage.setItem(SP_SKIP_PREFIX + type, '1');
      else localStorage.removeItem(SP_SKIP_PREFIX + type);
    } catch (_) {}
  }
  function clearIntroSkip() {
    for (const k of Object.keys(ctx.P.SPECIAL_META || {})) setIntroSkip(k, false);
  }

  function buildSpecialDiagramSvg(type) {
    const mg = getMinigame(type);
    if (mg && mg.buildDiagramSvg) return mg.buildDiagramSvg(active, mgApi);
    if (type === 'crystal') {
      return `<svg viewBox="0 0 360 118" class="spi-svg" aria-hidden="true">
        <defs><linearGradient id="spCrBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2c2458"/><stop offset="100%" stop-color="#1b163b"/></linearGradient></defs>
        <rect x="2" y="2" width="356" height="114" rx="14" fill="url(#spCrBg)" stroke="rgba(162,216,255,.45)" stroke-width="2"/>
        <ellipse cx="180" cy="86" rx="46" ry="14" fill="rgba(104,204,255,.22)"/>
        <polygon points="180,18 202,48 194,84 180,94 166,84 158,48" fill="#72d2ff" stroke="#e8fbff" stroke-width="2.2"/>
        <polygon points="180,18 191,48 180,94 169,48" fill="#b8ebff" opacity=".68"/>
        <rect x="150" y="6" width="60" height="8" rx="4" fill="#1b1438" stroke="#c8ecff" stroke-width="1.2"/>
        <rect x="152" y="8" width="48" height="4" rx="2" fill="#62f09a"/>
        <g transform="translate(36,56)"><circle r="14" fill="#ff7aa8" stroke="#ffe0ec" stroke-width="2"/><circle cx="-4" cy="-2" r="2.2" fill="#2a1638"/><circle cx="4" cy="-2" r="2.2" fill="#2a1638"/><path d="M22,0 L56,0" stroke="#ff6658" stroke-width="5" stroke-linecap="round"/><polygon points="56,-8 70,0 56,8" fill="#ff6658"/></g>
        <g transform="translate(324,56)"><circle r="14" fill="#ff9e58" stroke="#ffebd4" stroke-width="2"/><circle cx="-4" cy="-2" r="2.2" fill="#2a1638"/><circle cx="4" cy="-2" r="2.2" fill="#2a1638"/><path d="M-22,0 L-56,0" stroke="#ff6658" stroke-width="5" stroke-linecap="round"/><polygon points="-56,-8 -70,0 -56,8" fill="#ff6658"/></g>
        <g transform="translate(126,64)"><path d="M0,-16 L14,-10 L12,8 L0,18 L-12,8 L-14,-10 Z" fill="#ffe270" stroke="#fff8d4" stroke-width="2"/><text x="0" y="5" text-anchor="middle" font-size="13" font-weight="900" fill="#5a3000">盾</text></g>
        <text x="180" y="110" text-anchor="middle" font-size="12" font-weight="800" fill="#d8efff">看紅色箭頭方向 → 提早衝去擋住怪物保護水晶！</text>
      </svg>`;
    }
    if (type === 'escort') {
      return `<svg viewBox="0 0 360 118" class="spi-svg" aria-hidden="true">
        <rect x="2" y="2" width="356" height="114" rx="14" fill="#23204d" stroke="rgba(255,226,132,.48)" stroke-width="2"/>
        <path d="M36,74 Q115,34 185,64 T312,50" fill="none" stroke="#ffd866" stroke-width="6" stroke-dasharray="10 8" stroke-linecap="round" opacity=".82"/>
        <circle cx="118" cy="52" r="28" fill="rgba(128,236,255,.16)" stroke="#7ce6ff" stroke-width="2" stroke-dasharray="5 4"/>
        <circle cx="118" cy="48" r="13" fill="#fff2a8" stroke="#ffffff" stroke-width="2"/>
        <text x="118" y="53" text-anchor="middle" font-size="14">🧚</text>
        <circle cx="88" cy="68" r="12" fill="#64b8ff" stroke="#e4f6ff" stroke-width="2"/>
        <text x="88" y="73" text-anchor="middle" font-size="12">⚔️</text>
        <g transform="translate(212,68)"><circle r="13" fill="#ff7898" stroke="#ffd8e4" stroke-width="2"/><text x="0" y="5" text-anchor="middle" font-size="12">👾</text></g>
        <g transform="translate(316,50)"><ellipse rx="18" ry="26" fill="rgba(164,124,255,.45)" stroke="#d8c0ff" stroke-width="2.5"/><ellipse rx="10" ry="17" fill="#c6a2ff"/><text x="0" y="38" text-anchor="middle" font-size="11" font-weight="900" fill="#ffe998">終點</text></g>
        <text x="180" y="110" text-anchor="middle" font-size="12" font-weight="800" fill="#fff0b8">清掉靠近的怪物，小精靈就會往前飛 → 安全送到終點！</text>
      </svg>`;
    }
    if (type === 'rescue') {
      return `<svg viewBox="0 0 360 118" class="spi-svg" aria-hidden="true">
        <rect x="2" y="2" width="356" height="114" rx="14" fill="#231f4c" stroke="rgba(154,236,198,.48)" stroke-width="2"/>
        <g transform="translate(68,54)">
          <circle r="30" fill="none" stroke="rgba(120,240,180,.28)" stroke-width="5"/>
          <path d="M0,-30 A30,30 0 1,1 -26,15" fill="none" stroke="#62f2a2" stroke-width="5" stroke-linecap="round"/>
          <rect x="-18" y="-16" width="36" height="32" rx="6" fill="#5e4b8c" stroke="#ffe288" stroke-width="2"/>
          <line x1="-6" y1="-16" x2="-6" y2="16" stroke="#ffe288" stroke-width="2"/>
          <line x1="6" y1="-16" x2="6" y2="16" stroke="#ffe288" stroke-width="2"/>
          <text x="0" y="6" text-anchor="middle" font-size="16">🐾</text>
          <text x="0" y="42" text-anchor="middle" font-size="11" font-weight="900" fill="#8cffbc">站旁 2 秒開鎖</text>
        </g>
        <path d="M108,54 Q175,32 254,54" fill="none" stroke="#92f0ff" stroke-width="3.5" stroke-dasharray="7 6" stroke-linecap="round"/>
        <polygon points="252,47 266,54 252,61" fill="#92f0ff"/>
        <circle cx="176" cy="64" r="18" fill="rgba(255,86,92,.24)" stroke="#ff666c" stroke-width="2" stroke-dasharray="4 3"/>
        <text x="176" y="68" text-anchor="middle" font-size="10.5" font-weight="900" fill="#ffb8bc">別被打</text>
        <g transform="translate(302,54)"><ellipse rx="20" ry="26" fill="rgba(138,162,255,.45)" stroke="#c8d8ff" stroke-width="2.5"/><text x="0" y="6" text-anchor="middle" font-size="18">✨</text><text x="0" y="42" text-anchor="middle" font-size="11" font-weight="900" fill="#d8e4ff">帶回傳送門</text></g>
        <text x="180" y="112" text-anchor="middle" font-size="11.5" font-weight="800" fill="#d4ffea">先清守衛再救小動物，帶回傳送門就計分！</text>
      </svg>`;
    }
    if (type === 'puzzle') {
      return `<svg viewBox="0 0 360 118" class="spi-svg" aria-hidden="true">
        <rect x="2" y="2" width="356" height="114" rx="14" fill="#231c4e" stroke="rgba(148,224,255,.52)" stroke-width="2"/>
        <g transform="translate(46,52)"><rect x="-20" y="-20" width="40" height="40" rx="9" fill="#2d649e" stroke="#88f0ff" stroke-width="2.5"/><text x="0" y="7" text-anchor="middle" font-size="18" font-weight="900" fill="#fff8c0">①</text></g>
        <text x="82" y="57" text-anchor="middle" font-size="16" font-weight="900" fill="#92f0ff">→</text>
        <g transform="translate(118,52)"><rect x="-20" y="-20" width="40" height="40" rx="9" fill="#3a7ab8" stroke="#a2f6ff" stroke-width="2.5"/><text x="0" y="7" text-anchor="middle" font-size="18" font-weight="900" fill="#fff8c0">②</text></g>
        <text x="154" y="57" text-anchor="middle" font-size="16" font-weight="900" fill="#92f0ff">→</text>
        <g transform="translate(190,52)"><rect x="-20" y="-20" width="40" height="40" rx="9" fill="#4f94d8" stroke="#ffe688" stroke-width="2.5"/><text x="0" y="7" text-anchor="middle" font-size="18" font-weight="900" fill="#fff8c0">③</text></g>
        <path d="M222,52 L252,52" stroke="#ffe482" stroke-width="4" stroke-linecap="round"/><polygon points="250,45 264,52 250,59" fill="#ffe482"/>
        <g transform="translate(304,52)">
          <rect x="-26" y="-26" width="52" height="52" rx="10" fill="rgba(255,222,102,.18)" stroke="#ffd866" stroke-width="2"/>
          <text x="0" y="8" text-anchor="middle" font-size="26">🎁</text>
          <text x="0" y="38" text-anchor="middle" font-size="11" font-weight="900" fill="#ffe898">星彩寶箱</text>
        </g>
        <text x="180" y="109" text-anchor="middle" font-size="12" font-weight="800" fill="#d8f4ff">符文會依序亮起 → 照順序踩開石門拿大寶箱！</text>
      </svg>`;
    }
    if (type === 'survive') {
      return `<svg viewBox="0 0 360 118" class="spi-svg" aria-hidden="true">
        <rect x="2" y="2" width="356" height="114" rx="14" fill="#291948" stroke="rgba(255,142,162,.52)" stroke-width="2"/>
        <g transform="translate(92,54)">
          <circle r="32" fill="rgba(255,74,88,.22)" stroke="#ff5e6c" stroke-width="2.5" stroke-dasharray="6 4"/>
          <circle r="15" fill="rgba(255,74,88,.35)"/>
          <text x="0" y="4" text-anchor="middle" font-size="12" font-weight="900" fill="#ffd2d8">紅圈!</text>
          <path d="M18,-6 Q46,-26 66,-6" fill="none" stroke="#7cf2ff" stroke-width="3.5" stroke-linecap="round"/>
          <polygon points="62,-13 74,-3 60,1" fill="#7cf2ff"/>
        </g>
        <g transform="translate(182,52)"><circle r="15" fill="#64b8ff" stroke="#eef8ff" stroke-width="2.2"/><text x="0" y="5" text-anchor="middle" font-size="15">🏃</text><text x="0" y="32" text-anchor="middle" font-size="11" font-weight="900" fill="#98f0ff">閃開!</text></g>
        <g transform="translate(274,54)">
          <circle r="28" fill="none" stroke="#ff7c54" stroke-width="3"/>
          <circle r="18" fill="rgba(124,234,255,.22)" stroke="#7ceaff" stroke-width="2.5"/>
          <text x="0" y="6" text-anchor="middle" font-size="17">🛡️</text>
          <text x="0" y="41" text-anchor="middle" font-size="10.5" font-weight="900" fill="#ffe698">收縮環用閃避/格擋</text>
        </g>
        <text x="180" y="111" text-anchor="middle" font-size="11.5" font-weight="800" fill="#ffd8e6">攻擊封印中！閃開紅圈、按閃避或格擋穿過光環！</text>
      </svg>`;
    }
    // mimic
    return `<svg viewBox="0 0 360 118" class="spi-svg" aria-hidden="true">
      <rect x="2" y="2" width="356" height="114" rx="14" fill="#2c1d4a" stroke="rgba(255,214,98,.55)" stroke-width="2"/>
      <g transform="translate(66,54)"><circle r="15" fill="#64b8ff" stroke="#e8f8ff" stroke-width="2"/><text x="0" y="5" text-anchor="middle" font-size="15">⚔️</text><path d="M22,0 L62,0" stroke="#ffe478" stroke-width="4" stroke-dasharray="6 4" stroke-linecap="round"/><polygon points="60,-7 74,0 60,7" fill="#ffe478"/></g>
      <g transform="translate(172,54)"><rect x="-22" y="-18" width="44" height="36" rx="8" fill="#c97a28" stroke="#ffe478" stroke-width="2.5"/><text x="0" y="7" text-anchor="middle" font-size="22">📦</text><text x="0" y="34" text-anchor="middle" font-size="11" font-weight="900" fill="#ffe898">快追上去打！</text></g>
      <g transform="translate(284,54)"><circle r="24" fill="rgba(255,216,84,.2)" stroke="#ffd854" stroke-width="2.5"/><text x="0" y="6" text-anchor="middle" font-size="20">🛡️</text><text x="0" y="37" text-anchor="middle" font-size="10.5" font-weight="900" fill="#ffdf84">金罩無敵別放大招</text></g>
      <text x="180" y="111" text-anchor="middle" font-size="11.5" font-weight="800" fill="#fff0b8">寶箱怪隱身瞬移後，跟著畫面邊緣紅箭頭追牠！</text>
    </svg>`;
  }

  function buildSpecialIntroGuide(type) {
    const meta = ctx.P.SPECIAL_META[type] || { icon: '🌟', name: '特殊關卡', intro: '' };
    const mg = getMinigame(type);
    if (mg && mg.buildIntroGuide) {
      const g = mg.buildIntroGuide(active, mgApi);
      return {
        icon: meta.icon,
        name: meta.name,
        diagram: buildSpecialDiagramSvg(type),
        rules: [
          ['🏆', '怎麼贏', g.win],
          ['💦', '怎麼輸', g.lose],
          ['💡', '小技巧', g.tip],
        ],
      };
    }
    const stSec = Math.round((ctx.getStageTime ? ctx.getStageTime() : 120) || 120);
    let win = '', lose = '', tip = '';
    if (type === 'crystal') {
      const waves = (active && active.totalWaves) || 4;
      const dual = active && active.crystals && active.crystals.length >= 2;
      win = `守住水晶打完 <b>${waves} 波</b>怪物（或撐過 <b>${stSec} 秒</b>）就過關！`;
      lose = dual
        ? '場上 <b>2 顆水晶</b>全部被打破就失敗（主角倒下 3 秒會復活喔）。'
        : '中央水晶被怪物打破就失敗（主角倒下 3 秒會復活喔）。';
      tip = dual
        ? '注意邊緣 <b>紅色箭頭</b>，第 4 章起有 2 顆水晶要兩邊顧好！'
        : '看畫面邊緣的 <b>紅色箭頭</b>，提早衝去攔住怪物！';
    } else if (type === 'escort') {
      win = '一路保護小精靈沿著金色小路，安全飛進 <b>終點傳送門</b>！';
      lose = `小精靈血量歸零，或在 <b>${stSec} 秒</b>內還沒走到終點就失敗。`;
      tip = '附近有怪物時小精靈會停下來，<b>把怪物清掉</b>牠就繼續往前飛（補血技補不到小精靈）。';
    } else if (type === 'rescue') {
      const tot = (active && active.totalCages) || 6;
      const need = Math.ceil(tot / 2);
      win = `救出至少 <b>${need} 隻小動物</b>帶回傳送門（全救 <b>${tot} 隻</b>拿 3 顆星！）。`;
      lose = `在 <b>${stSec} 秒</b>結束前沒救回 ${need} 隻小動物就失敗。`;
      tip = '站在籠子旁 <b>2 秒</b> 開鎖，被打會中斷喔！先清守衛，看到 <b>紅框定時籠</b> 快先救！';
    } else if (type === 'puzzle') {
      const cnt = (active && active.puzzleList && active.puzzleList.length) || 3;
      win = `解開 <b>${cnt} 道機關</b>打開石門，開啟門後的 <b>星彩大寶箱</b>！`;
      lose = '超過 2 分鐘會增援更多怪物；<b>10 分鐘（600 秒）</b>內未開寶箱則時間到結束（仍可領保底獎勵）。';
      tip = '符文要等數字 <b>依序亮完</b> 再照順序踩；卡住 30 秒會有 <b>金色箭頭</b> 提示，同一道卡 2 分鐘會自動打開！';
    } else if (type === 'survive') {
      win = `靠走位、閃避、格擋，平安撐過 <b>${stSec} 秒</b>就過關！`;
      lose = '血量歸零就失敗（這關 <b>不能攻擊和放技能</b>，血少記得喝血罐！）。';
      tip = '看到 <b>紅圈和光束</b> 快閃開；遇上 <b>收縮紅環或雷射牆</b>，按「閃避／格擋」穿過或擋住！';
    } else {
      win = `在 <b>${stSec} 秒</b>內追上並打倒愛亂跑的寶箱怪！`;
      lose = '時間到還沒打倒牠，寶箱怪就會溜走算失敗。';
      tip = '牠 <b>蓋上金色罩子時無敵</b> 別浪費大招！隱身瞬移後看 <b>地面閃光與紅箭頭</b> 快追！';
    }
    return {
      icon: meta.icon,
      name: meta.name,
      diagram: buildSpecialDiagramSvg(type),
      rules: [
        ['🏆', '怎麼贏', win],
        ['💦', '怎麼輸', lose],
        ['💡', '小技巧', tip],
      ],
    };
  }

  function hideIntroModal() {
    const m = $id('sp-intro-modal');
    if (m) m.classList.add('hidden');
  }
  function hideCountdown() {
    const cd = $id('sp-countdown');
    if (cd) { cd.classList.add('hidden'); cd.classList.remove('go'); }
  }
  function beginIntroCountdown() {
    if (!active || active.ended) return;
    hideIntroModal();
    active.introPhase = 'countdown';
    active.cdTimer = 2.55; // 3 -> 2 -> 1（每段 0.85 秒）
    active.cdShown = 0;
    active.goBannerT = 0;
    const cd = $id('sp-countdown');
    const numEl = $id('sp-cd-num');
    const subEl = $id('sp-cd-sub');
    if (cd && numEl) {
      cd.classList.remove('hidden', 'go');
      numEl.textContent = '3';
      if (subEl) subEl.textContent = '準備好囉！';
      active.cdShown = 3;
      numEl.classList.remove('pop');
      void numEl.offsetWidth;
      numEl.classList.add('pop');
      ctx.AU.sfx('click');
    }
  }
  function showSpecialIntroModal(type, compact = false) {
    const m = $id('sp-intro-modal');
    if (!m || !active) { beginIntroCountdown(); return; }
    const g = buildSpecialIntroGuide(type);
    active.introCompact = Boolean(compact);
    const panel = m.querySelector('.spi-panel');
    if (panel) panel.classList.toggle('spi-compact', Boolean(compact));
    const pracBadge = $id('spi-prac-badge');
    if (pracBadge) pracBadge.classList.toggle('hidden', !active.isPractice);
    const tag = m.querySelector('.spi-tag');
    if (tag) tag.textContent = compact ? '⚔️ 特殊關卡・選擇等級' : '🌟 特殊關卡・遊戲說明';
    const ic = $id('spi-ic'); if (ic) ic.textContent = g.icon;
    const ti = $id('spi-title'); if (ti) ti.textContent = g.name;
    const dg = $id('spi-diagram');
    if (dg) {
      dg.innerHTML = compact ? '' : g.diagram;
      dg.classList.toggle('hidden', Boolean(compact));
    }
    const rl = $id('spi-rules');
    if (rl) {
      rl.innerHTML = compact ? '' : g.rules.map(([em, lb, txt]) =>
        `<div class="spi-rule"><span class="spi-rtag">${em} ${lb}</span><div class="spi-rtxt">${txt}</div></div>`
      ).join('');
      rl.classList.toggle('hidden', Boolean(compact));
    }
    const extraEl = $id('spi-extra');
    if (extraEl) {
      const mg = getMinigame(type);
      if (mg && mg.buildIntroExtra) {
        extraEl.innerHTML = mg.buildIntroExtra(active, mgApi);
        extraEl.classList.remove('hidden');
        extraEl.querySelectorAll('[data-sp-lv]').forEach((btn) => {
          btn.addEventListener('click', () => {
            if (!active || active.type !== type) return;
            const lv = Number(btn.dataset.spLv) || 1;
            const cur = mg.setLevel ? mg.setLevel(active, lv, mgApi) : lv;
            extraEl.querySelectorAll('[data-sp-lv]').forEach((b) => {
              const on = Number(b.dataset.spLv) === cur;
              b.classList.toggle('on', on);
              b.setAttribute('aria-pressed', on ? 'true' : 'false');
            });
            ctx.AU.sfx('click');
          });
        });
      } else {
        extraEl.innerHTML = '';
        extraEl.classList.add('hidden');
      }
    }
    const skipRow = m.querySelector('.spi-skip-row');
    if (skipRow) skipRow.classList.toggle('hidden', Boolean(compact));
    const skipChk = $id('sp-intro-skip');
    if (skipChk) skipChk.checked = false;
    const skipTxt = $id('spi-skip-txt');
    if (skipTxt) skipTxt.textContent = `下次進入「${g.name}」不再顯示說明`;
    m.classList.remove('hidden');
  }
  function startFromIntro() {
    if (!active || active.introPhase !== 'intro') return false;
    const skipChk = $id('sp-intro-skip');
    if (skipChk && skipChk.checked) setIntroSkip(active.type, true);
    beginIntroCountdown();
    return true;
  }
  const startBtn = $id('sp-intro-start');
  if (startBtn && !startBtn.dataset.spBound) {
    startBtn.dataset.spBound = '1';
    startBtn.addEventListener('click', () => startFromIntro());
  }

  function isBlocking() {
    return Boolean(active && !active.ended && (active.introPhase === 'intro' || active.introPhase === 'countdown'));
  }

  function updateIntro(dt) {
    if (!active || active.ended) return false;
    if (active.introPhase === 'intro') {
      if (ctx.resetInput) ctx.resetInput();
      return true;
    }
    if (active.introPhase === 'countdown') {
      if (ctx.resetInput) ctx.resetInput();
      active.cdTimer -= dt;
      const cd = $id('sp-countdown');
      const numEl = $id('sp-cd-num');
      const subEl = $id('sp-cd-sub');
      if (active.cdTimer > 0) {
        const num = active.cdTimer > 1.7 ? 3 : active.cdTimer > 0.85 ? 2 : 1;
        if (num !== active.cdShown) {
          active.cdShown = num;
          if (numEl) {
            numEl.textContent = String(num);
            numEl.classList.remove('pop');
            void numEl.offsetWidth;
            numEl.classList.add('pop');
          }
          if (subEl) subEl.textContent = num === 1 ? '馬上開始！' : '準備好囉！';
          ctx.AU.sfx('click');
        }
        return true;
      }
      active.introPhase = 'go';
      active.goBannerT = 0.55;
      if (cd && numEl) {
        cd.classList.remove('hidden');
        cd.classList.add('go');
        numEl.textContent = '出發！';
        numEl.classList.remove('pop');
        void numEl.offsetWidth;
        numEl.classList.add('pop');
        if (subEl) subEl.textContent = '';
      }
      ctx.AU.sfx('wave');
      if (active.type === 'puzzle' && active.curPuzzle && active.curPuzzle.kind === 'runes' && active.curPuzzle.phase === 'intro_wait') {
        active.curPuzzle.phaseT = 0.15;
      }
      return false;
    }
    if (active.introPhase === 'go' && active.goBannerT > 0) {
      active.goBannerT -= dt;
      if (active.goBannerT <= 0) hideCountdown();
    }
    return false;
  }

  // ---------- 舊開場說明大字清理（保留相容） ----------
  function clearIntro() {
    if (introTimer1) { clearTimeout(introTimer1); introTimer1 = null; }
    if (introTimer2) { clearTimeout(introTimer2); introTimer2 = null; }
    const el = $id('sp-intro');
    if (el) { el.classList.remove('show', 'shrink'); el.classList.add('hidden'); }
    hideIntroModal();
    hideCountdown();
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
    el.style.display = 'none';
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
    spGen++;
    clearIntro();
    clearRuneMsg();
    clearTopTip();
    setInvertMoveUi(false);
    if (active) {
      const mg = getMinigame(active.type);
      if (mg && mg.cleanup) mg.cleanup(active, mgApi);
      if (active.meshes) active.meshes.forEach(m => { ctx.scene.remove(m); disposeObj(m); });
      if (active.bars) active.bars.forEach(b => b && b.remove());
      if (active.coins) active.coins.forEach(c => { ctx.scene.remove(c.g); disposeObj(c.g); });
      if (active.fxItems) active.fxItems.forEach(f => { ctx.scene.remove(f.obj); disposeObj(f.obj); });
      if (active.spBolts) active.spBolts.forEach(b => { ctx.scene.remove(b.mesh); disposeObj(b.mesh); });
      if (active.beamMesh) { ctx.scene.remove(active.beamMesh); disposeObj(active.beamMesh); }
      if (active.shrinkRings) active.shrinkRings.forEach(r => {
        if (r.mesh) { ctx.scene.remove(r.mesh); disposeObj(r.mesh); }
        if (r.warnMesh) { ctx.scene.remove(r.warnMesh); disposeObj(r.warnMesh); }
      });
      if (active.sweepWalls) active.sweepWalls.forEach(w => {
        if (w.mesh) { ctx.scene.remove(w.mesh); disposeObj(w.mesh); }
        if (w.warnMesh) { ctx.scene.remove(w.warnMesh); disposeObj(w.warnMesh); }
      });
      if (active.hintBeacon) { ctx.scene.remove(active.hintBeacon); disposeObj(active.hintBeacon); }
      if (active.mimicStealthHint) { ctx.scene.remove(active.mimicStealthHint); disposeObj(active.mimicStealthHint); }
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

  const mgApi = {
    ctx,
    setHud,
    renderArrows,
    setButtonsLocked: setSurviveButtonsLocked,
    showCenterMsg: showRuneMsg,
    clearCenterMsg: clearRuneMsg,
    showTopTip,
    clearTopTip,
    setInvertMoveUi,
    makeBar,
    updateBarPos,
    spawnSpriteFx,
    spawnDustPuff,
    disposeObj,
    lam,
    glowMat,
    cachedTex,
    buildTurretMesh,
    mountSpecialGlb,
    preloadSpecial3d,
    hasSpecialGlb,
    loadSpecialTex,
    fmtMMSS,
    rand,
    clamp,
    arenaR,
  };

  function startSpecial(type, stage, opts = {}) {
    cleanupSpecial();
    const meta = ctx.P.SPECIAL_META[type];
    if (!meta) return false;
    if (type in MINIGAMES && !MINIGAMES[type]) return false;
    const ch = ctx.P.chapterOf(stage);
    const sc = ctx.getStageScale();
    active = {
      type, stage, ch,
      elapsed: 0,
      meshes: [],
      bars: [],
      coins: [],
      fxItems: [],
      spBolts: [],
      extraCoins: 0,
      extraStones: 0,
      pickedTreasure: 0,
      bonusStarCoins: 0,
      isPractice: Boolean(opts.practice),
      powerMul: Number(opts.powerMul) > 0 ? Number(opts.powerMul) : 1,
      respawnT: 0,
      won: false,
      ended: false,
      resultStars: 1,
      introPhase: 'intro',
      cdTimer: 0,
      cdShown: 0,
      goBannerT: 0,
    };

    const sv = ctx.getSv();
    if (sv) { sv.seenSpecial = sv.seenSpecial || {}; sv.seenSpecial[type] = true; }
    ctx.AU.music('battle', ch - 1);

    const mg = getMinigame(type);
    if (mg && mg.init) mg.init(active, mgApi, opts);
    else if (type === 'crystal') initCrystal(stage, ch, sc);
    else if (type === 'escort') initEscort(stage, ch, sc);
    else if (type === 'rescue') initRescue(stage, ch, sc);
    else if (type === 'puzzle') initPuzzle(stage, ch, sc, opts);
    else if (type === 'survive') initSurvive(stage, ch, sc);
    else if (type === 'mimic') initMimicStage(stage, ch, sc);

    // 開場先暫停在「遊戲說明」畫面（練習重打也顯示），勾選過「下次不再顯示」則直接倒數 3、2、1
    // 影子對決勾過「不再顯示」仍顯示精簡版等級選擇視窗
    const skip = getIntroSkip(type) && !opts.forceIntro;
    const keepLevelPick = Boolean(mg && mg.compactOnSkip);
    if (skip && !keepLevelPick) {
      beginIntroCountdown();
    } else {
      active.introPhase = 'intro';
      showSpecialIntroModal(type, Boolean(skip && keepLevelPick));
    }

    return true;
  }

  // ---------- 1. 守護水晶 crystal ----------
  // 依章節成長曲線（Ch2 寵物／Ch3 翅膀＋一轉／Ch4 召喚夥伴＋雙水晶／Ch5 覺醒）微調血量、護盾層數與攻城傷
  const SP_CRYSTAL_CH = [
    { hp: 0.96, dmg: 0.96, shHits: 0,   extraSh: 0 }, // Ch1（Lv3 尚未解鎖大招與覺醒範圍技，不掛抗遠盾）
    { hp: 1.00, dmg: 0.86, shHits: 1.8, extraSh: 0 }, // Ch2
    { hp: 1.31, dmg: 0.97, shHits: 2.8, extraSh: 1 }, // Ch3
    { hp: 1.37, dmg: 1.01, shHits: 3.0, extraSh: 1 }, // Ch4（雙水晶）
    { hp: 1.46, dmg: 1.03, shHits: 3.0, extraSh: 1 }, // Ch5（雙水晶）
  ];
  const SP_ESCORT_CH = [
    { hp: 0.90, dmg: 0.76, shields: 1, shHits: 1.5, rangedSh: 0.8, rangeMin: 5.9, rangeMax: 6.4 }, // Ch1
    { hp: 0.90, dmg: 0.76, shields: 1, shHits: 1.5, rangedSh: 0.8, rangeMin: 5.9, rangeMax: 6.4 }, // Ch2
    { hp: 1.04, dmg: 0.76, shields: 2, shHits: 1.5, rangedSh: 0.9, rangeMin: 6.0, rangeMax: 6.6 }, // Ch3
    { hp: 1.22, dmg: 0.82, shields: 3, shHits: 2.2, rangedSh: 1.4, rangeMin: 6.1, rangeMax: 6.7 }, // Ch4
    { hp: 1.24, dmg: 0.80, shields: 3, shHits: 2.0, rangedSh: 1.3, rangeMin: 6.1, rangeMax: 6.7 }, // Ch5
  ];

  function pickNonSplitMob(stage, idx = 0) {
    const sm = ctx.stageMon(stage);
    const arr = [sm.A, sm.B, sm.C, sm.D].filter(k => k && ctx.ENEMY[k] && !ctx.ENEMY[k].split && !ctx.ENEMY[k].guardFront);
    return arr[idx % arr.length] || 'slime';
  }
  function normalizeSpMobHp(e, baseHp, chMul) {
    const sc = ctx.getStageScale();
    const hp = Math.max(40, Math.round(baseHp * sc.hp * chMul * 1.03));
    e.hp = e.maxHp = hp;
  }
  function attachSpShield(e, hits = 2) {
    e.shieldT = 24;
    e.spShieldHits = hits;
    if (!e.bubble) {
      const r = Math.max(0.95, (e.radius || 0.8) * 1.45);
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(r, 14, 10),
        new THREE.MeshBasicMaterial({ color: '#6ee8ff', transparent: true, opacity: 0.30, depthWrite: false })
      );
      b.position.y = 0.9;
      e.root.add(b);
      e.bubble = b;
    }
  }
  function attachRangedMark(e, color = '#d678ff') {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.96, 20),
      glowMat(color, 0.72, false)
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    e.root.add(ring);
    e.spRangedRing = ring;
  }
  function spawnSpBolt(fromPos, targetType, targetRef, dmg, color = '#d678ff') {
    if (!active || active.ended) return;
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 8, 6),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 })
    );
    m.position.set(fromPos.x, 1.15, fromPos.z);
    ctx.scene.add(m);
    active.spBolts.push({ mesh: m, targetType, targetRef, dmg, color, speed: 9.5, life: 2.2 });
  }
  function activeGuardMul(hpFrac, mode) {
    if (!active) return 1.0;
    // 後半段若目標仍保持高血量（>25%），怪物略微加緊攻勢，避免單場過度輕鬆
    const lateProg = mode === 'crystal'
      ? (active.waveCur >= 3)
      : (active.fairy && (active.fairy.dist / Math.max(1, active.totalLen)) >= 0.45);
    if (hpFrac >= 0.25) {
      return lateProg ? (1.0 + clamp((hpFrac - 0.25) * 0.65, 0, 0.32)) : 1.0;
    }
    // 玩家持續積極作戰（投入度 fightAct >= 0.72、近 3.5 秒有輸出且未被大量漏怪淹沒）時，低血啟動守護共鳴平滑承傷；不專心／半掛機無減傷
    if ((active.fightAct ?? 0) < 0.72) return 1.0;
    if (active.lastActiveFightT == null || (active.elapsed - active.lastActiveFightT) >= 3.5) return 1.0;
    const aliveCnt = ctx.getEnemies().filter(e => e.alive && !e.hidden && e.spMode === mode).length;
    if (aliveCnt >= (mode === 'crystal' ? 10 : 8)) return 1.0;
    return clamp(0.34 + 0.66 * (hpFrac / 0.25), 0.34, 1.0);
  }
  function applyCrystalHit(best, dmg) {
    if (!best || !best.alive) return;
    const sumHp = active.crystals.reduce((a, c) => a + (c.alive ? Math.max(0, c.hp) : 0), 0);
    const sumMax = active.crystals.reduce((a, c) => a + c.maxHp, 0) || 1;
    const realDmg = Math.max(1, Math.round(dmg * activeGuardMul(sumHp / sumMax, 'crystal')));
    best.hp = Math.max(0, best.hp - realDmg);
    best.hitFlash = 0.2;
    ctx.burst(new THREE.Vector3(best.x, 1.6, best.z), '#ff6688', 8, 4);
    ctx.floatText(`-${realDmg}`, new THREE.Vector3(best.x, 2.7, best.z), 'hurt');
    ctx.AU.sfx('hurt');
    if (best.hp > 0 && best.hp < best.maxHp * 0.16 && !(best.pulseCd > 0)) {
      best.pulseCd = 14;
      ctx.ring(new THREE.Vector3(best.x, 0.1, best.z), '#78e4ff', 6.2, 0.55);
      ctx.floatText('💎 水晶共振擊退！', new THREE.Vector3(best.x, 3.2, best.z), 'info');
      for (const m of ctx.getEnemies()) {
        if (!m.alive || m.spMode !== 'crystal') continue;
        const mdx = m.pos.x - best.x, mdz = m.pos.z - best.z, md = Math.hypot(mdx, mdz) || 1;
        if (md < 6.0) {
          m.pos.x += (mdx / md) * 3.8;
          m.pos.z += (mdz / md) * 3.8;
          m.stun = Math.max(m.stun || 0, 1.0);
          m.slow = Math.max(m.slow || 0, 1.6);
        }
      }
    }
    if (best.hp <= 0) {
      best.alive = false;
      ctx.burst(new THREE.Vector3(best.x, 1.8, best.z), '#8cb4ff', 32, 8, 1.6);
      ctx.ring(new THREE.Vector3(best.x, 0, best.z), '#ff4466', 5, 0.6);
    }
  }
  function applyFairyHit(f, dmg) {
    if (!f || f.hp <= 0) return;
    const realDmg = Math.max(1, Math.round(dmg * activeGuardMul(f.hp / Math.max(1, f.maxHp), 'escort')));
    f.hp = Math.max(0, f.hp - realDmg);
    f.hitFlash = 0.25;
    f.exclaimT = 2.0;
    ctx.burst(f.pos.clone().setY(1.2), '#ff6688', 8, 4);
    ctx.AU.sfx('hurt');
    if (f.hp > 0 && f.hp < f.maxHp * 0.16 && !(f.flutterCd > 0)) {
      f.flutterCd = 14;
      ctx.ring(f.pos, '#ffd8ff', 5.0, 0.5);
      ctx.floatText('✨ 精靈閃光擊退！', f.pos.clone().setY(2.6), 'info');
      for (const m of ctx.getEnemies()) {
        if (!m.alive || m.spMode !== 'escort') continue;
        const mdx = m.pos.x - f.pos.x, mdz = m.pos.z - f.pos.z, md = Math.hypot(mdx, mdz) || 1;
        if (md < 5.2) {
          m.pos.x += (mdx / md) * 3.2;
          m.pos.z += (mdz / md) * 3.2;
          m.stun = Math.max(m.stun || 0, 0.8);
          m.slow = Math.max(m.slow || 0, 1.4);
        }
      }
    }
    if (f.warnCd <= 0) {
      f.warnCd = 1.8;
      ctx.floatText('❗ 小精靈被打！', f.pos.clone().setY(2.2), 'hurt');
    }
  }
  function updateSpBolts(dt) {
    if (!active || !active.spBolts || !active.spBolts.length) return;
    for (let i = active.spBolts.length - 1; i >= 0; i--) {
      const b = active.spBolts[i];
      b.life -= dt;
      let tx = 0, tz = 0, ty = 1.2, hitR = 1.2, valid = false;
      if (b.targetType === 'crystal' && b.targetRef && b.targetRef.alive) {
        tx = b.targetRef.x; tz = b.targetRef.z; ty = 1.5; hitR = b.targetRef.r + 0.35; valid = true;
      } else if (b.targetType === 'fairy' && b.targetRef && b.targetRef.hp > 0) {
        tx = b.targetRef.pos.x; tz = b.targetRef.pos.z; ty = 1.1; hitR = 0.95; valid = true;
      }
      if (!valid || b.life <= 0) {
        ctx.scene.remove(b.mesh); disposeObj(b.mesh);
        active.spBolts.splice(i, 1);
        continue;
      }
      const dx = tx - b.mesh.position.x, dy = ty - b.mesh.position.y, dz = tz - b.mesh.position.z;
      const d = Math.hypot(dx, dy, dz) || 1;
      const step = b.speed * dt;
      if (d <= hitR || step >= d) {
        if (b.targetType === 'crystal') applyCrystalHit(b.targetRef, b.dmg);
        else if (b.targetType === 'fairy') applyFairyHit(b.targetRef, b.dmg);
        ctx.scene.remove(b.mesh); disposeObj(b.mesh);
        active.spBolts.splice(i, 1);
      } else {
        b.mesh.position.x += (dx / d) * step;
        b.mesh.position.y += (dy / d) * step;
        b.mesh.position.z += (dz / d) * step;
      }
    }
  }

  function initCrystal(stage, ch, sc) {
    ctx.setTimeLeft(120); ctx.setStageTime(120);
    const two = ch >= 4;
    const spots = two ? [[-4.8, -0.5], [4.8, -0.5]] : [[0, -0.5]];
    const pMul = active.powerMul || 1;
    // sc.atk 已乘上 pMul；水晶血量與攻城傷各分擔 √pMul（淨扣血比例＝pMul，避免 pMul² 過度懲罰）
    const baseAtk = sc.atk / pMul;
    const hpEach = Math.round((two ? 74 : 100) * 25 * baseAtk / Math.sqrt(pMul) * (ctx.getPlayer()?.key === 'mage' ? (stage <= 8 ? 1.6 : 1.3) : 1));   // 法師清四面來的怪較慢，水晶加厚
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
    active.totalWaves = 4;
    active.waveCur = 0;
    active.waveState = 'warn';   // 'warn' | 'fight'
    active.waveTimer = 1.6;
    active.spawnQueue = [];
    active.warnDirs = pickWaveDirs(two ? 6 : 5, 0);
    showCrystalWarnRings();
    const pl = ctx.getPlayer();
    if (pl) {
      if (two) pl.pos.set(0, 0, 4.4);
      else pl.pos.set(2.4, 0, 2.2);
    }
    setHud(`守護水晶 <b>100%</b>｜剩 120 秒`, 1);
  }

  function pickWaveDirs(n, waveIdx = 0) {
    // 均勻分散 360° 的 5～6 個外圍方向，避免怪全擠同一側被單發範圍技清光，並收斂隨機落差
    const cnt = clamp(n || 5, 4, 6);
    const base = ((waveIdx * 0.75 + 0.35) % (Math.PI * 2)) + rand(-0.15, 0.15);
    const chosen = [];
    for (let i = 0; i < cnt; i++) {
      const ang = base + (i / cnt) * Math.PI * 2 + rand(-0.07, 0.07);
      const r = rand(14.6, 15.2);
      chosen.push({
        ang,
        x: clamp(Math.cos(ang) * r, -16.0, 16.0),
        z: clamp(Math.sin(ang) * r, -16.0, 16.0),
      });
    }
    return chosen;
  }
  function showCrystalWarnRings() {
    if (!active || active.type !== 'crystal') return;
    active.warnDirs.forEach(d => {
      const t = ctx.telegraph(new THREE.Vector3(d.x, 0, d.z), 2.1, 1.6);
      t.subtle = true;
    });
  }
  function spawnCrystalMobOne(item) {
    const cfg = SP_CRYSTAL_CH[clamp(active.ch - 1, 0, 4)];
    const chMul = cfg.hp;
    const d = item.dir;
    const ang = d.ang + rand(-0.06, 0.06);
    const rr = rand(14.8, 15.5);
    const px = clamp(Math.cos(ang) * rr, -16.2, 16.2);
    const pz = clamp(Math.sin(ang) * rr, -16.2, 16.2);
    const monType = item.fast ? pickFastOrFlyMob(active.stage) : pickNonSplitMob(active.stage, item.seed);
    const e = ctx.spawnEnemy(monType, new THREE.Vector3(px, 0, pz), false, false);
    e.spMode = 'crystal';
    e.spAtkCd = item.ranged ? rand(1.0, 1.2) : rand(0.65, 0.85);
    e.spPlAtkCd = rand(0.6, 1.0);
    if (item.ranged) {
      e.spRanged = true;
      e.spRange = rand(7.0, 7.8);
      e.speed = 2.85;
      normalizeSpMobHp(e, 94, chMul);
      attachRangedMark(e, '#d678ff');
    } else if (item.shielded) {
      e.speed = 2.75;
      normalizeSpMobHp(e, 128, chMul);
      if (cfg.shHits > 0) attachSpShield(e, cfg.shHits);
    } else {
      e.speed = item.fast ? 3.15 : 2.90;
      normalizeSpMobHp(e, 115, chMul);
    }
  }
  function spawnCrystalWave() {
    active.waveCur++;
    active.waveState = 'fight';
    active.waveTimer = 24;
    const ch = active.ch, w = active.waveCur;
    const cfg = SP_CRYSTAL_CH[clamp(ch - 1, 0, 4)];
    const dirs = active.warnDirs;
    const dn = dirs.length;
    // 分 3 批錯開抵達（0s / 3.4s / 6.8s），每批從不同方向進攻＋含抗遠護盾怪與遠程打水晶怪
    const pulses = [
      { delay: 0.0, roles: ['melee', 'shield', 'ranged', cfg.extraSh ? 'shield' : 'melee'] },
      { delay: 3.4, roles: ['ranged', 'melee', 'shield', 'melee'] },
      { delay: 6.8, roles: w === 1 ? ['melee', 'shield', 'ranged'] : ['melee', 'shield', 'ranged', 'melee'] },
    ];
    if (ch >= 4 && w >= 2) pulses[2].roles.push('shield');
    pulses.forEach((pl, pi) => {
      pl.roles.forEach((role, ri) => {
        // 讓同批怪分散在不同象限（步長 2）
        const di = (pi * 2 + ri * 2 + w) % dn;
        active.spawnQueue.push({
          t: pl.delay + ri * 0.12,
          dir: dirs[di],
          ranged: role === 'ranged',
          shielded: role === 'shield',
          fast: role === 'melee' && ri === 3 && ch >= 2,
          seed: w * 13 + pi * 5 + ri,
        });
      });
    });
    // 立刻生出 t=0 的第一批，確保開場不空場
    for (let i = active.spawnQueue.length - 1; i >= 0; i--) {
      if (active.spawnQueue[i].t <= 0.001) {
        spawnCrystalMobOne(active.spawnQueue[i]);
        active.spawnQueue.splice(i, 1);
      }
    }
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
        if (c.pulseCd > 0) c.pulseCd -= dt;
        updateBarPos(c.bar, c.x, c.barY || 4.7, c.z, c.hp / c.maxHp);
      } else {
        c.mesh.visible = false;
        if (c.bar) c.bar.style.display = 'none';
      }
    }
    const frac = sumHp / Math.max(1, sumMax);
    const pct = sumHp > 0 ? Math.max(1, Math.round(frac * 100)) : 0;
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

    // 處理錯開進場佇列
    if (active.spawnQueue && active.spawnQueue.length > 0) {
      for (let i = active.spawnQueue.length - 1; i >= 0; i--) {
        active.spawnQueue[i].t -= dt;
        if (active.spawnQueue[i].t <= 0) {
          spawnCrystalMobOne(active.spawnQueue[i]);
          active.spawnQueue.splice(i, 1);
        }
      }
    }

    // 確保任何額外分裂怪也專注打水晶
    const aliveEnemies = ctx.getEnemies().filter(e => e.alive && !e.hidden);
    for (const e of aliveEnemies) {
      if (!e.spMode) { e.spMode = 'crystal'; e.spAtkCd = 0.9; e.spPlAtkCd = 1.0; }
    }

    // 組合畫面邊緣半透明紅色來襲方向箭頭（預警方向＋正在從外圍走近的敵怪方向）
    const arrowSources = [];
    if (active.waveState === 'warn') {
      active.warnDirs.forEach(d => arrowSources.push({ x: d.x, z: d.z, weight: 2.5 }));
    }
    for (const e of aliveEnemies) {
      const distC = Math.hypot(e.pos.x, e.pos.z + 0.5);
      if (distC > 4.6) arrowSources.push({ x: e.pos.x, z: e.pos.z, weight: distC > 9 ? 1.4 : 1.0 });
    }
    renderCrystalEdgeArrows(arrowSources);

    const queueEmpty = !active.spawnQueue || active.spawnQueue.length === 0;
    if (active.waveState === 'warn') {
      active.waveTimer -= dt;
      if (active.waveTimer <= 0) {
        spawnCrystalWave();
      }
    } else if (queueEmpty) {
      active.waveTimer -= dt;
      if (aliveEnemies.length === 0) {
        if (active.waveCur >= active.totalWaves) {
          finishCrystalWin(pct);
          return;
        }
        active.waveState = 'warn';
        active.waveTimer = 1.7;
        active.warnDirs = pickWaveDirs(active.ch >= 4 ? 6 : 5, active.waveCur);
        showCrystalWarnRings();
      } else if (active.waveTimer <= 0 && active.waveCur < active.totalWaves && aliveEnemies.length <= 2) {
        active.waveState = 'warn';
        active.waveTimer = 1.7;
        active.warnDirs = pickWaveDirs(active.ch >= 4 ? 6 : 5, active.waveCur);
        showCrystalWarnRings();
      }
    }
  }

  function finishCrystalWin(pct) {
    if (active.ended) return;
    active.ended = true;
    active.won = true;
    active.finalCrystalPct = pct;
    active.resultStars = pct >= 20 ? 3 : pct >= 10 ? 2 : 1;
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
    const pMul = active.powerMul || 1;
    // sc.atk 已乘上 pMul；小精靈血量與攻城傷各分擔 √pMul（淨扣血比例＝pMul，避免 pMul² 過度懲罰）
    const baseAtk = sc.atk / pMul;
    const fHp = Math.round(58 * 25 * baseAtk / Math.sqrt(pMul));
    const bar = makeBar('🧚 小精靈公主', 'fairy-bar');
    active.bars.push(bar);
    active.fairy = {
      pos: pts[0].clone(),
      hp: fHp, maxHp: fHp,
      dist: 0, speed: 0.48,
      mesh: fMesh, bar,
      stopped: false, warnCd: 0, hitFlash: 0, exclaimT: 0, flutterCd: 0,
    };
    active.ambushMarks = [0.10, 0.28, 0.48, 0.68, 0.85];
    active.ambushIdx = 0;
    active.ambushQueue = [];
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

  function computeEscortFlankPos(f, fx, fz, sideSign, aheadDist, latDist) {
    const sx = -fz, sz = fx;
    let px = clamp(f.pos.x + fx * aheadDist + sx * sideSign * latDist, -15.8, 15.8);
    let pz = clamp(f.pos.z + fz * aheadDist + sz * sideSign * latDist, -15.8, 15.8);
    const dx = px - f.pos.x, dz = pz - f.pos.z, d = Math.hypot(dx, dz);
    if (d < 6.4) {
      // 邊界夾住時改沿前方兩側外推，避免緊貼精靈瞬間冒出
      const ux = d > 0.1 ? dx / d : fx * 0.7 + sx * sideSign * 0.7;
      const uz = d > 0.1 ? dz / d : fz * 0.7 + sz * sideSign * 0.7;
      px = clamp(f.pos.x + ux * 7.2, -15.8, 15.8);
      pz = clamp(f.pos.z + uz * 7.2, -15.8, 15.8);
    }
    return new THREE.Vector3(px, 0, pz);
  }
  function spawnEscortMobOne(item) {
    const f = active.fairy;
    if (!f || f.hp <= 0) return;
    const cfg = SP_ESCORT_CH[clamp(active.ch - 1, 0, 4)];
    const chMul = cfg.hp;
    const pos = computeEscortFlankPos(f, item.fx, item.fz, item.side, item.ahead, item.lat);
    const e = ctx.spawnEnemy(pickNonSplitMob(active.stage, item.seed), pos, false, false);
    e.spMode = 'escort';
    e.spRole = 'fairy';
    e.spAtkCd = item.ranged ? rand(0.85, 1.15) : rand(0.45, 0.8);
    e.spPlAtkCd = rand(1.4, 2.2);
    if (item.ranged) {
      e.spRanged = true;
      e.spRange = rand(cfg.rangeMin, cfg.rangeMax);
      e.speed = 3.05;
      normalizeSpMobHp(e, 90, chMul);
      attachRangedMark(e, '#ff7ab8');
      if (cfg.rangedSh > 0) attachSpShield(e, cfg.rangedSh);
    } else if (item.shielded) {
      e.speed = 3.00;
      normalizeSpMobHp(e, 124, chMul);
      attachSpShield(e, cfg.shHits || 2);
    } else {
      e.speed = 3.22;
      normalizeSpMobHp(e, 114, chMul);
    }
  }
  function spawnEscortAmbush(idx) {
    const f = active.fairy;
    const cfg = SP_ESCORT_CH[clamp(active.ch - 1, 0, 4)];
    const prog = clamp(f.dist / active.totalLen, 0, 1);
    const aheadP = sampleEscortPath(Math.min(1, prog + 0.12));
    let fx = aheadP.x - f.pos.x, fz = aheadP.z - f.pos.z;
    const fL = Math.hypot(fx, fz) || 1;
    fx /= fL; fz /= fL;
    const latBase = 6.5;
    // 在小精靈前方路線左右兩側顯示埋伏預警圈
    for (const sgn of [-1, 1]) {
      const wp = computeEscortFlankPos(f, fx, fz, sgn, 5.0, latBase);
      const t = ctx.telegraph(wp, 2.0, 1.2);
      t.subtle = true;
    }
    const flip = idx % 2 === 0 ? 1 : -1;
    const shCnt = active.ch <= 2 ? (idx >= 1 ? cfg.shields : 1) : cfg.shields;
    // 從前方路線左右兩側分批埋伏夾擊，專注攻擊精靈（中後期分 3 批＋多層護盾避免範圍技一次清光）
    const specs = active.ch >= 3 ? [
      // 第 1 批（0s）
      { t: 0.0, side: -1 * flip, ahead: 4.8, lat: latBase,       ranged: false, shielded: shCnt >= 1 },
      { t: 0.0, side: -1 * flip, ahead: 6.2, lat: latBase + 0.9, ranged: true,  shielded: false },
      { t: 0.0, side:  1 * flip, ahead: 4.4, lat: latBase,       ranged: false, shielded: shCnt >= 4 },
      // 第 2 批（2.4s）
      { t: 2.4, side:  1 * flip, ahead: 4.2, lat: latBase + 0.9, ranged: true,  shielded: false },
      { t: 2.4, side:  1 * flip, ahead: 5.4, lat: latBase,       ranged: false, shielded: shCnt >= 2 },
      { t: 2.4, side: -1 * flip, ahead: 3.6, lat: latBase + 0.4, ranged: false, shielded: false },
      // 第 3 批（4.8s）
      { t: 4.8, side: -1 * flip, ahead: 5.0, lat: latBase + 0.4, ranged: false, shielded: shCnt >= 3 },
      { t: 4.8, side:  1 * flip, ahead: 3.8, lat: latBase + 0.5, ranged: false, shielded: false },
    ] : [
      // Ch2：2 批左右兩側埋伏
      { t: 0.0, side: -1 * flip, ahead: 4.8, lat: latBase,       ranged: false, shielded: shCnt >= 1 },
      { t: 0.0, side: -1 * flip, ahead: 6.2, lat: latBase + 0.8, ranged: true,  shielded: false },
      { t: 0.0, side:  1 * flip, ahead: 4.2, lat: latBase,       ranged: false, shielded: false },
      { t: 0.0, side:  1 * flip, ahead: 5.8, lat: latBase + 0.6, ranged: false, shielded: false },
      { t: 2.5, side:  1 * flip, ahead: 3.8, lat: latBase + 0.8, ranged: true,  shielded: false },
      { t: 2.5, side:  1 * flip, ahead: 5.2, lat: latBase,       ranged: false, shielded: shCnt >= 2 },
      { t: 2.5, side: -1 * flip, ahead: 3.4, lat: latBase + 0.4, ranged: false, shielded: false },
    ];
    if (active.ch <= 2 && idx >= 1) {
      specs.push({ t: 2.6, side: -1 * flip, ahead: 5.2, lat: latBase + 0.6, ranged: false, shielded: false });
    }
    specs.forEach((sp, k) => {
      active.ambushQueue.push({
        t: sp.t,
        fx, fz,
        side: sp.side,
        ahead: sp.ahead + rand(-0.25, 0.25),
        lat: sp.lat + rand(-0.22, 0.22),
        ranged: sp.ranged,
        shielded: sp.shielded,
        seed: idx * 11 + k,
      });
    });
    for (let i = active.ambushQueue.length - 1; i >= 0; i--) {
      if (active.ambushQueue[i].t <= 0.001) {
        spawnEscortMobOne(active.ambushQueue[i]);
        active.ambushQueue.splice(i, 1);
      }
    }
    f.exclaimT = Math.max(f.exclaimT, 1.8);
    ctx.AU.sfx('wave');
  }

  function updateEscort(dt) {
    const f = active.fairy;
    const prog = clamp(f.dist / active.totalLen, 0, 1);
    if (active.ambushQueue && active.ambushQueue.length > 0) {
      for (let i = active.ambushQueue.length - 1; i >= 0; i--) {
        active.ambushQueue[i].t -= dt;
        if (active.ambushQueue[i].t <= 0) {
          spawnEscortMobOne(active.ambushQueue[i]);
          active.ambushQueue.splice(i, 1);
        }
      }
    }
    const enemies = ctx.getEnemies();
    for (const e of enemies) {
      if (e.alive && !e.hidden && !e.spMode) {
        e.spMode = 'escort'; e.spRole = 'fairy'; e.spAtkCd = 0.8; e.spPlAtkCd = 1.8;
      }
    }
    const nearMob = enemies.some(e => e.alive && Math.hypot(e.pos.x - f.pos.x, e.pos.z - f.pos.z) < 7.2)
      || (active.ambushQueue && active.ambushQueue.length > 0);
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
    if (f.flutterCd > 0) f.flutterCd -= dt;
    updateBarPos(f.bar, f.pos.x, 2.75, f.pos.z, f.hp / f.maxHp);

    if (active.ambushIdx < active.ambushMarks.length && prog >= active.ambushMarks[active.ambushIdx]) {
      spawnEscortAmbush(active.ambushIdx);
      active.ambushIdx++;
    }

    const hpPct = f.hp > 0 ? Math.max(1, Math.round((f.hp / f.maxHp) * 100)) : 0;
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
      active.finalFairyPct = hpPct;
      active.resultStars = hpPct >= 20 ? 3 : hpPct >= 10 ? 2 : 1;
      active.resultNote = `小精靈剩餘血量 ${hpPct}%`;
      ctx.ring(f.pos, '#c898ff', 5, 0.8);
      ctx.endGame(true, false);
    }
  }

  // ---------- 3. 救援籠子 rescue ----------
  function initRescue(stage, ch, sc) {
    const count = ch === 1 ? 6 : ch <= 3 ? 7 : 8;
    const timeLim = count === 6 ? 200 : count === 7 ? 215 : 235;
    const timedDur = 135;
    ctx.setTimeLeft(timeLim); ctx.setStageTime(timeLim);
    const maxR = arenaR() - 3;
    const portalPos = new THREE.Vector3(0, 0, 14);
    const portal = buildPortalMesh('#8a9cff', true);
    portal.scale.setScalar(0.88);
    portal.position.copy(portalPos);
    ctx.scene.add(portal); active.meshes.push(portal);
    active.portalPos = portalPos;
    active.portalMesh = portal;
    const pBar = makeBar('✨ 救援傳送門', 'portal-bar');
    active.bars.push(pBar);
    active.portalBar = pBar;

    const timedCnt = ch >= 4 ? 2 : ch === 3 ? 1 : 0;
    active.cages = [];
    active.followers = [];
    active.pendingHits = [];
    active.rescued = 0;
    active.totalCages = count;
    active.timedDur = timedDur;
    // 大地圖（半徑 42）遠距離分散籠子（每關 +2 座：6 / 7 / 8 座），靠邊緣箭頭指引
    const presetSpots = count === 6
      ? [[-30, -10], [-18, -29], [18, -29], [30, -10], [-26, 20], [26, 20]]
      : count === 7
        ? [[-31, -8], [-21, -28], [0, -34], [21, -28], [31, -8], [-26, 20], [26, 20]]
        : [[-33, -4], [-25, -24], [-9, -34], [9, -34], [25, -24], [33, -4], [-26, 21], [26, 21]];
    const animalOrder = [0, 1, 2, 3, 4, 0, 1, 2];
    const guardRoles = ['slow', 'stun', 'push'];
    const guardsPerCage = ch >= 4 ? 4 : 3;
    for (let i = 0; i < count; i++) {
      const [x, z] = presetSpots[i];
      const timed = i < timedCnt;
      const aKind = animalOrder[i % animalOrder.length];
      const mesh = buildCageMesh(timed, aKind);
      mesh.position.set(x, 0, z);
      mesh.rotation.y = Math.atan2(-x, 4 - z) * 0.45;
      ctx.scene.add(mesh); active.meshes.push(mesh);
      const bar = makeBar(timed ? '⏳ 定時籠（站旁2秒）' : '🐾 站旁 2 秒開籠', timed ? 'timed-bar' : 'cage-bar');
      active.bars.push(bar);
      const cage = {
        id: i, animalKind: aKind, x, z, r: 1.55,
        openProg: 0, openNeed: 2.0,
        opened: false, openAnim: 0, expired: false, timed, timer: timed ? timedDur : 0,
        mesh, bar,
      };
      active.cages.push(cage);
      for (let m = 0; m < guardsPerCage; m++) {
        const ma = (m / guardsPerCage) * Math.PI * 2 + rand(-0.3, 0.3);
        const mx = clamp(x + Math.cos(ma) * 3.4, -maxR, maxR);
        const mz = clamp(z + Math.sin(ma) * 3.4, -maxR, maxR);
        const e = ctx.spawnEnemy(pickStageMob(stage, i + m), new THREE.Vector3(mx, 0, mz), false, false);
        e.spMode = 'guard';
        e.spCageId = i;
        e.spGuardRole = guardRoles[(i + m) % guardRoles.length];
        e.spSkillCd = rand(2.2, 3.8);
        e.spHome = new THREE.Vector3(x, 0, z);
        e.spAwake = false;
      }
    }
    // 場地中間巡邏攔截怪（阻擋主角往返傳送門）
    [[-12, -3], [12, -3]].forEach(([rx, rz], idx) => {
      const e = ctx.spawnEnemy(pickStageMob(stage, idx + 2), new THREE.Vector3(rx, 0, rz), false, false);
      e.spMode = 'guard';
      e.spCageId = -1;
      e.spGuardRole = idx === 0 ? 'slow' : 'push';
      e.spSkillCd = rand(2.5, 4.0);
      e.spHome = new THREE.Vector3(rx, 0, rz);
      e.spAwake = false;
    });
    const pl = ctx.getPlayer();
    if (pl) pl.pos.set(0, 0, 8.5);
    setHud(`救援 0/${count}｜剩 ${fmtMMSS(timeLim)}`, 0, '走到籠子旁停留 2 秒開啟（被打會中斷）');
  }

  function openRescueCage(cage) {
    if (!cage || cage.opened || cage.expired) return;
    cage.opened = true;
    cage.openProg = cage.openNeed;
    cage.openAnim = 0.01;
    cage.mesh.userData.animal.visible = false;
    cage.mesh.userData.openGlow.visible = true;
    cage.mesh.userData.ringM.visible = false;
    if (cage.mesh.userData.progRing) cage.mesh.userData.progRing.visible = false;
    if (cage.bar) cage.bar.style.display = 'none';
    ctx.burst(new THREE.Vector3(cage.x, 1.0, cage.z), '#fff2a8', 18, 6, 1.3);
    ctx.ring(new THREE.Vector3(cage.x, 0, cage.z), '#ffe688', 2.8, 0.45);
    ctx.AU.sfx('perfect');
    ctx.floatText('🐾 救出來了！帶回傳送門', new THREE.Vector3(cage.x, 1.4, cage.z), 'heal');
    const animal = buildAnimalMesh(cage.animalKind);
    animal.position.set(cage.x, 0, cage.z);
    ctx.scene.add(animal); active.meshes.push(animal);
    active.followers.push({ mesh: animal, pos: animal.position, hopPh: rand(0, 6.28), heartCd: 0.15 });
  }

  function interruptRescueChannel() {
    if (!active || active.type !== 'rescue') return;
    for (const c of active.cages) {
      if (!c.opened && !c.expired && c.openProg > 0.08) {
        c.openProg = 0;
        if (c.mesh.userData.progRing) c.mesh.userData.progRing.visible = false;
        ctx.floatText('⚠️ 被打斷！重新開籠', new THREE.Vector3(c.x, 1.6, c.z), 'hurt');
      }
    }
  }

  function updateRescue(dt) {
    const pl = ctx.getPlayer();
    if (active.portalMesh) active.portalMesh.userData.arch.rotation.z -= dt * 1.4;
    updateBarPos(active.portalBar, active.portalPos.x, 4.2, active.portalPos.z, 1);

    // 執行守衛怪的預警技能結算
    if (active.pendingHits) {
      for (let i = active.pendingHits.length - 1; i >= 0; i--) {
        active.pendingHits[i].t -= dt;
        if (active.pendingHits[i].t <= 0) {
          const fn = active.pendingHits[i].fn;
          active.pendingHits.splice(i, 1);
          fn();
        }
      }
    }

    const arrows = [];
    let unopened = 0;
    let channelingCage = null;
    for (const c of active.cages) {
      if (c.opened && c.openAnim < 1) {
        c.openAnim = Math.min(1, c.openAnim + dt * 3.8);
        c.mesh.userData.doorPivot.rotation.y = c.openAnim * 1.95;
      }
      if (c.opened || c.expired) continue;
      unopened++;
      c.mesh.userData.animal.position.y = 0.18 + Math.abs(Math.sin(active.elapsed * 4 + c.id)) * 0.14;
      if (c.timed) {
        c.timer -= dt;
        if (c.timer <= 0) {
          c.expired = true;
          c.mesh.visible = false;
          c.bar.style.display = 'none';
          ctx.floatText('💨 定時籠消失了！', new THREE.Vector3(c.x, 1.2, c.z), 'hurt');
          continue;
        }
      }
      // 站在籠子旁 2 秒開啟（被打會中斷；暈眩時不進度）
      const distP = pl ? Math.hypot(pl.pos.x - c.x, pl.pos.z - c.z) : 99;
      const canChannel = pl && pl.hp > 0 && pl.state !== 'hit' && pl.state !== 'dead' && distP < 2.85;
      if (canChannel) {
        c.openProg = Math.min(c.openNeed, c.openProg + dt);
        channelingCage = c;
        // 喚醒附近守衛趕來攔截
        for (const e of ctx.getEnemies()) {
          if (e.alive && e.spMode === 'guard' && Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < 12) e.spAwake = true;
        }
        if (c.openProg >= c.openNeed) {
          openRescueCage(c);
          continue;
        }
      } else if (c.openProg > 0) {
        c.openProg = Math.max(0, c.openProg - dt * 1.8);
      }
      const frac = c.openProg / c.openNeed;
      const pr = c.mesh.userData.progRing;
      if (pr) {
        pr.visible = frac > 0.02;
        if (pr.visible) pr.scale.setScalar(0.35 + frac * 0.75);
      }
      const bEl = c.bar.querySelector('b');
      if (bEl) {
        if (frac > 0.02) bEl.textContent = `🔓 開籠中 ${Math.round(frac * 100)}%`;
        else bEl.textContent = c.timed ? `⏳ 定時籠 ${Math.max(0, Math.ceil(c.timer))}s` : '🐾 站旁 2 秒開籠';
      }
      updateBarPos(c.bar, c.x, 2.55, c.z, frac > 0.01 ? frac : (c.timed ? c.timer / (active.timedDur || 135) : 0.06));
      arrows.push({ x: c.x, z: c.z, color: c.timed ? '#ff8833' : '#ff5548', label: c.timed ? '定時籠' : '籠子', force: true });
    }

    // 救出的小動物排隊跟隨主角並冒愛心
    if (pl && active.followers.length) {
      arrows.push({ x: active.portalPos.x, z: active.portalPos.z, color: '#78d8ff', label: '傳送門', force: true });
      let lead = pl.pos;
      for (const fl of active.followers) {
        const dx = lead.x - fl.pos.x, dz = lead.z - fl.pos.z, d = Math.hypot(dx, dz);
        if (d > 1.25) {
          const sp = Math.min(9.5, Math.max(5.0, d * 3.4));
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
      if (Math.hypot(pl.pos.x - active.portalPos.x, pl.pos.z - active.portalPos.z) < 3.4) {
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
    const sub = channelingCage
      ? `🔓 正在開籠… ${Math.round((channelingCage.openProg / channelingCage.openNeed) * 100)}%（被打會中斷！）`
      : active.followers.length
        ? `跟隨中 ${active.followers.length} 隻，快帶回傳送門`
        : '跟著邊緣箭頭找遠處籠子・站旁 2 秒開籠';
    setHud(`救援 <b>${active.rescued}/${active.totalCages}</b>｜剩 ${fmtMMSS(rem)}`, active.rescued / Math.max(1, active.totalCages), sub);

    if (unopened === 0 && active.followers.length === 0) {
      active.ended = true;
      if (active.rescued >= 1) {
        active.won = true;
        active.finalRescueTime = Math.round(active.elapsed);
        active.resultStars = active.rescued >= active.totalCages ? 3 : active.rescued >= active.totalCages - 1 ? 2 : 1;
        active.resultNote = `救出 ${active.rescued} / ${active.totalCages} 隻（用時 ${active.finalRescueTime} 秒）`;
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
    clearRuneMsg();
    if (!active || !active.curPuzzle) return;
    if (active.curPuzzle.meshes) active.curPuzzle.meshes.forEach(m => { ctx.scene.remove(m); disposeObj(m); });
    if (active.curPuzzle.bars) active.curPuzzle.bars.forEach(b => b && b.remove());
    active.curPuzzle = null;
  }

  function setupPuzzlePhase(idx, silent = false) {
    clearCurPuzzleMeshes();
    active.stuckT = 0;
    // 清除前一道機關留下的特殊怪物標記，讓殘存小怪轉回一般騷擾
    for (const e of ctx.getEnemies()) {
      if (e.alive && (e.spMode === 'torchBlower' || e.spMode === 'switchGuard')) {
        e.spMode = null;
      }
    }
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
      // 8 塊方形符文石板在石門前空地；踩的順序每關打亂
      const pts = Array.from({ length: 8 }, (_, k) => { const a = Math.PI / 8 + k * Math.PI / 4; return [+(Math.sin(a) * 6.2).toFixed(2), +(-1.2 + Math.cos(a) * 6.2).toFixed(2)]; });
      const order = pts.map((_, i) => i);
      let seed = (active.puzSeed || 1) >>> 0;
      for (let i = order.length - 1; i > 0; i--) { seed = (seed * 1103515245 + 12345) >>> 0; const j = seed % (i + 1); [order[i], order[j]] = [order[j], order[i]]; }
      pz.pads = pts.map(([x, z], i) => {
        const m = buildRunePadMesh('#70dcff');
        m.position.set(x, 0, z);
        const seq = order.indexOf(i);
        // 設定該符文的專屬大數字 1～8 貼圖
        if (m.userData.numSpr) m.userData.numSpr.material.map = getRuneNumTex(seq + 1);
        ctx.scene.add(m); pz.meshes.push(m);
        const bar = makeBar('符文', 'rune-bar');
        pz.bars.push(bar);
        return { i, seq, x, z, col: '#70dcff', mesh: m, bar, lit: false, stepCd: 0 };
      });
      pz.nextStep = 0;
      // 記憶階段狀態機：intro_wait(開場大字縮完) → countdown(3秒) → show(8個各1秒) → play(開始踩) / wrong(踩錯重播)
      pz.phase = (idx === 0 && silent) ? 'intro_wait' : 'countdown';
      pz.phaseT = pz.phase === 'intro_wait' ? 1.65 : 3.0;
      pz.lastSec = 4;
      pz.showIdx = -1;
      pz.goBannerT = 0;
      pz.replayCount = 0;
      pz.label = '記住順序後，照順序踩完 8 個符文';
    } else if (kind === 'push') {
      // 2 塊石塊 + 2 個遠距離目標格 + 左右矮石柵欄與中央石柱，需繞過障礙推入定位
      const blockStarts = [[-10.2, 7.2], [10.2, 7.2]];
      const padCoords = [[-7.5, -7.0], [7.5, -7.0]];
      pz.obstacles = [
        { x: -11.2, z: 0.2, r: 1.15 },
        { x: -8.4,  z: 0.2, r: 1.15 },
        { x: -5.6,  z: 0.2, r: 1.15 },
        { x: 5.6,   z: 0.2, r: 1.15 },
        { x: 8.4,   z: 0.2, r: 1.15 },
        { x: 11.2,  z: 0.2, r: 1.15 },
        { x: 0,     z: -4.8, r: 1.05 },
      ];
      [-8.4, 8.4].forEach(fx => {
        const fence = buildStoneFenceMesh(6.2);
        fence.position.set(fx, 0, 0.2);
        ctx.scene.add(fence); pz.meshes.push(fence);
      });
      const pillar = buildStonePillarMesh();
      pillar.position.set(0, 0, -4.8);
      ctx.scene.add(pillar); pz.meshes.push(pillar);

      pz.pads = padCoords.map(([px, pzCoord], i) => {
        const padPos = new THREE.Vector3(px, 0, pzCoord);
        const tile = new THREE.Mesh(
          new THREE.PlaneGeometry(2.3, 2.3),
          new THREE.MeshBasicMaterial({ map: getTargetTileTex(), transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        tile.rotation.x = -Math.PI / 2;
        tile.position.set(px, 0.06, pzCoord);
        ctx.scene.add(tile); pz.meshes.push(tile);
        return { i, pos: padPos, tile, done: false };
      });

      // 地面繞行提示點（經中央通道繞過石柵欄前往目標格）
      const guideRoutes = [
        [[-7.2, 5.2], [-3.2, 2.4], [-1.8, -0.5], [-4.5, -4.2]],
        [[7.2, 5.2],  [3.2, 2.4],  [1.8, -0.5],  [4.5, -4.2]],
      ];
      for (const route of guideRoutes) {
        for (const [gx, gz] of route) {
          const dot = new THREE.Mesh(new THREE.CircleGeometry(0.22, 10), glowMat('#ffe882', 0.48, true));
          dot.rotation.x = -Math.PI / 2; dot.position.set(gx, 0.045, gz);
          ctx.scene.add(dot); pz.meshes.push(dot);
        }
      }

      pz.blocks = blockStarts.map(([bx, bz], i) => {
        const blk = buildPushBlockMesh();
        blk.position.set(bx, 0, bz);
        ctx.scene.add(blk); pz.meshes.push(blk);
        const bar = makeBar(`🪨 石塊 ${i + 1}（繞過石柱）`, 'rune-bar');
        pz.bars.push(bar);
        return { i, mesh: blk, pos: blk.position, bar, hitCd: 0, done: false, startDist: 22 };
      });
      pz.block = pz.blocks[0];
      pz.padPos = pz.pads[0].pos;
      pz.targetTile = pz.pads[0].tile;
      pz.label = '繞過石柱障礙，把 2 塊石塊推到發光格';
    } else if (kind === 'torches') {
      // 4 座火炬拉開距離＋維持 7.8 秒＋吹火小怪會主動吹熄火炬（點亮 2 座後再增援一波）
      const pts = [[-9.6, 6.0], [9.6, 6.0], [-8.8, -5.6], [8.8, -5.6]];
      pz.litDur = 7.8;
      pz.blowerRespawnCd = 14.0;
      pz.reinforceDone = false;
      pz.torches = pts.map(([x, z], i) => {
        const m = buildTorchMesh();
        m.position.set(x, 0, z);
        ctx.scene.add(m); pz.meshes.push(m);
        const bar = makeBar(`🔥 火炬 ${i + 1}`, 'rune-bar');
        pz.bars.push(bar);
        return { i, x, z, mesh: m, bar, litT: 0 };
      });
      [[-5.2, -1.2], [5.2, -1.2], [0, 3.2]].forEach(([bx, bz], idx) => {
        const e = ctx.spawnEnemy(pickFastOrFlyMob(active.stage), new THREE.Vector3(bx, 0, bz), false, false);
        e.hp = e.maxHp = Math.round(e.maxHp * 2.25);
        e.spMode = 'torchBlower';
        e.spBlowCd = 0.6;
        e.speed = Math.max(e.speed || 3.0, 3.8);
        attachRangedMark(e, '#7ae8ff');
        if (idx < 2) attachSpShield(e, 2.4);
      });
      pz.label = '8 秒內點亮全部 4 座火炬（小心怪物吹熄！）';
    } else if (kind === 'switch') {
      // 4 個水晶開關需在約 6.5 秒內全打亮，超時依序熄滅；每個開關旁有小怪守衛
      const pts = [[-6.5, -3.7], [6.5, -3.7], [-6.5, 3.7], [6.5, 3.7]];
      pz.litDur = 6.5;
      pz.switches = pts.map(([x, z], i) => {
        const m = buildSwitchMesh();
        m.position.set(x, 0, z);
        ctx.scene.add(m); pz.meshes.push(m);
        const bar = makeBar(`🔮 水晶開關 ${i + 1}`, 'rune-bar');
        pz.bars.push(bar);
        return { i, x, z, mesh: m, bar, hits: 0, need: 2, hitCd: 0, done: false, litT: 0 };
      });
      pts.forEach(([sx, sz], i) => {
        const guardCnt = 2;
        for (let g = 0; g < guardCnt; g++) {
          const ang = Math.atan2(-sx, -sz) + (g === 0 ? -0.5 : 0.5);
          const gx = clamp(sx + Math.sin(ang) * 2.2, -15, 15);
          const gz = clamp(sz + Math.cos(ang) * 2.2, -9, 13);
          const e = ctx.spawnEnemy(pickStageMob(active.stage, i + g), new THREE.Vector3(gx, 0, gz), false, false);
          const pMul = active.powerMul || 1;
          e.hp = e.maxHp = Math.round(e.maxHp * 2.15 * pMul);
          e.atk = Math.max(1, Math.round(e.atk * pMul));
          e.spMode = 'switchGuard';
          e.spHome = new THREE.Vector3(sx, 0, sz);
          e.spAwake = false;
          if (g === 0) attachSpShield(e, 2.4);
        }
      });
      pz.label = '約 6 秒內近身全部打亮 4 個水晶開關（超時會依序熄滅）';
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
    if (!active.chestAnim && ctx.getTimeLeft() <= 0.15) {
      active.ended = true;
      clearRuneMsg();
      renderArrows([]);
      active.resultStars = 0;
      active.resultNote = `已解開 ${active.puzzleIdx}/${active.puzzleList.length} 道機關（時間到）`;
      ctx.banner(active.isPractice ? '⏰ 時間到！機關尚未完全解開' : '⏰ 時間到！機關尚未完全解開，仍可領取今日保底獎勵', 1.6);
      ctx.endGame(false, true);
      return;
    }
    if (!active.overtime && active.elapsed >= active.softLimit) {
      active.overtime = true;
      ctx.banner('⏰ 超時！更多怪物湧來了，快解開機關！', 1.5);
    }
    const inRuneMemorize = Boolean(active.curPuzzle && active.curPuzzle.kind === 'runes' && active.curPuzzle.phase !== 'play');
    if (!inRuneMemorize) active.harassCd -= dt;
    const aliveMobs = ctx.getEnemies().filter(e => e.alive).length;
    const maxMobs = active.overtime ? 6 : 4;
    if (!inRuneMemorize && active.harassCd <= 0 && aliveMobs < maxMobs && !active.doorOpen) {
      active.harassCd = active.overtime ? 10 : 15;
      const n = active.overtime ? 3 : 2;
      for (let k = 0; k < n; k++) {
        const a = rand(0, Math.PI * 2);
        const px = Math.cos(a) * 13, pz = Math.sin(a) * 9;
        const e = ctx.spawnEnemy(pickStageMob(active.stage, k + active.puzzleIdx), new THREE.Vector3(px, 0, pz), false, false);
        const pMul = active.powerMul || 1;
        e.hp = e.maxHp = Math.max(1, Math.round(e.maxHp * pMul));
        e.atk = Math.max(1, Math.round(e.atk * pMul));
      }
    }

    if (active.chestAnim) {
      const ca = active.chestAnim;
      ca.t += dt;
      const k = clamp(ca.t / ca.dur, 0, 1);
      // 寶箱蓋華麗掀開＋微彈跳
      const lidEase = 1 - Math.pow(1 - Math.min(1, k * 2.2), 3);
      active.chest.userData.lid.position.y = 1.05 + lidEase * 0.45;
      active.chest.userData.lid.rotation.x = -lidEase * 1.12;
      active.chest.userData.glow.rotation.z += dt * 7;
      if (ca.beam) {
        const bFade = k < 0.2 ? k / 0.2 : (k > 0.8 ? (1 - k) / 0.2 : 1);
        ca.beam.scale.set(0.75 + 0.55 * lidEase, 1 + 0.35 * lidEase, 0.75 + 0.55 * lidEase);
        ca.beam.material.opacity = 0.52 * bFade;
        ca.beam.rotation.y += dt * 3.5;
      }
      if (ca.beamIn) {
        const bFade = k < 0.15 ? k / 0.15 : (k > 0.85 ? (1 - k) / 0.15 : 1);
        ca.beamIn.scale.set(0.6 + 0.4 * Math.sin(ca.t * 14), 1.1, 0.6 + 0.4 * Math.sin(ca.t * 14));
        ca.beamIn.material.opacity = 0.8 * bFade;
      }
      if (ca.stars) {
        for (const s of ca.stars) {
          s.vy -= 11.5 * dt;
          s.m.position.x += s.vx * dt;
          s.m.position.y = Math.max(0.2, s.m.position.y + s.vy * dt);
          s.m.position.z += s.vz * dt;
          s.m.rotation.y += dt * 9;
          s.m.rotation.x += dt * 5;
        }
      }
      if (!ca.wave2 && ca.t >= 0.28) {
        ca.wave2 = true;
        ctx.burst(active.chestPos.clone().setY(1.6), '#ff96d8', 28, 9, 1.5);
        ctx.ring(active.chestPos, '#ff96d8', 6.2, 0.65);
      }
      if (!ca.wave3 && ca.t >= 0.56) {
        ca.wave3 = true;
        ctx.burst(active.chestPos.clone().setY(2.0), '#78e8ff', 28, 10, 1.6);
        ctx.ring(active.chestPos, '#78e8ff', 7.2, 0.7);
      }
      setHud('✨ 星彩大寶箱開啟！', 1, active.isPractice ? '🔁 練習重打完成！' : `✨ 寶箱加碼星彩幣 +${active.bonusStarCoins}！`);
      if (ca.t >= ca.dur && !active.ended) {
        active.ended = true;
        ctx.endGame(true, false);
      }
      return;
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
      setHud(`解開機關 <b>${active.puzzleList.length}/${active.puzzleList.length}</b>`, 1, '🚪 大門已開！快開門後的星彩大寶箱');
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
    // 同一道機關卡滿 2 分鐘就自動打開，不會讓孩子原地耗 10 分鐘（花的時間照算，星數自然較少）
    pz.totalT = (pz.totalT || 0) + dt;
    if (pz.totalT >= 120) {
      ctx.banner('🔓 機關自己打開了，繼續前進！', 1.4);
      solveCurrentPuzzle();
      return;
    }
    if (!inRuneMemorize) active.stuckT += dt;
    let hintTarget = null;
    let subDone = 0, subTotal = 1;

    if (pz.kind === 'runes') {
      subTotal = pz.pads.length;
      subDone = pz.nextStep;
      let showSeq = -1;
      if (pz.phase === 'intro_wait') {
        pz.phaseT -= dt;
        if (pz.phaseT <= 0) {
          pz.phase = 'countdown';
          pz.phaseT = 3.0;
          pz.lastSec = 4;
        }
      } else if (pz.phase === 'countdown') {
        pz.phaseT -= dt;
        const sec = Math.max(1, Math.ceil(pz.phaseT));
        if (sec !== pz.lastSec) {
          pz.lastSec = sec;
          ctx.AU.sfx('click');
        }
        showRuneMsg(`👀 記住順序！<span class="srm-num">${sec}</span>`, '符文即將依序亮起，先別急著踩');
        if (pz.phaseT <= 0) {
          pz.phase = 'show';
          pz.phaseT = 0;
          pz.showIdx = -1;
        }
      } else if (pz.phase === 'show') {
        pz.phaseT += dt;
        const idx = Math.floor(pz.phaseT / 1.0);
        if (idx >= pz.pads.length) {
          pz.phase = 'play';
          pz.goBannerT = 1.5;
          showRuneMsg('✨ 開始！照順序踩', '照剛才亮起的 1～8 順序踩亮符文', 'go');
          ctx.AU.sfx('wave');
        } else {
          showSeq = idx;
          if (idx !== pz.showIdx) {
            pz.showIdx = idx;
            if (ctx.AU.runeNote) ctx.AU.runeNote(idx);
            else ctx.AU.sfx('perfect');
            const litPad = pz.pads.find(p => p.seq === idx);
            if (litPad) ctx.burst(new THREE.Vector3(litPad.x, 0.7, litPad.z), '#8ceeff', 10, 3.5);
          }
          showRuneMsg(`👀 記住順序！（${idx + 1}/8）`, '看清楚數字順序，目前踩符文沒反應', 'top');
        }
      } else if (pz.phase === 'wrong') {
        pz.phaseT -= dt;
        showRuneMsg('❌ 順序不對！', '即將重新播放記憶順序…', 'wrong');
        if (pz.phaseT <= 0) {
          pz.phase = 'countdown';
          pz.phaseT = 3.0;
          pz.lastSec = 4;
          pz.replayCount = (pz.replayCount || 0) + 1;
        }
      } else if (pz.phase === 'play') {
        if (pz.goBannerT > 0) {
          pz.goBannerT -= dt;
          if (pz.goBannerT <= 0) clearRuneMsg();
        }
      }

      for (const pad of pz.pads) {
        if (pad.stepCd > 0) pad.stepCd -= dt;
        const isShowLit = pz.phase === 'show' && showSeq === pad.seq;
        const u = pad.mesh.userData;
        u.disc.material.opacity = pad.lit ? 0.98 : isShowLit ? 0.92 : 0;
        u.beam.material.opacity = pad.lit ? 0.76 : isShowLit ? 0.80 : 0;
        u.innerBeam.material.opacity = pad.lit ? 0.42 : isShowLit ? 0.45 : 0;
        if (u.numSpr) {
          const showNum = pad.lit || isShowLit;
          u.numSpr.visible = showNum;
          if (showNum) {
            u.numSpr.position.y = (isShowLit ? 2.45 : 2.1) + Math.sin(active.elapsed * 5 + pad.seq) * 0.12;
            const sc = isShowLit ? 2.15 : 1.55;
            u.numSpr.scale.set(sc, sc, 1);
          }
        }
        if (pad.bar && pad.bar.firstChild) {
          pad.bar.firstChild.textContent = (pad.lit || isShowLit) ? `符文 ${pad.seq + 1}` : '符文';
        }
        updateBarPos(pad.bar, pad.x, 1.5, pad.z, pad.lit ? 1 : (isShowLit ? 1 : 0.08));
        // 只有在 'play' 階段踩符文才有反應；記憶階段完全忽略（1.32 貼齊方形石板尺寸，避免擦邊誤觸）
        if (pz.phase === 'play' && pl && !pad.lit && pad.stepCd <= 0 && Math.hypot(pl.pos.x - pad.x, pl.pos.z - pad.z) < 1.32) {
          pad.stepCd = 0.7;
          if (pad.seq === pz.nextStep) {
            pad.lit = true;
            pz.nextStep++;
            active.stuckT = 0;
            if (ctx.AU.runeNote) ctx.AU.runeNote(pad.seq);
            else ctx.AU.sfx('perfect');
            ctx.burst(new THREE.Vector3(pad.x, 0.5, pad.z), '#88e8ff', 14, 4);
            if (pz.nextStep >= pz.pads.length) {
              clearRuneMsg();
              solveCurrentPuzzle();
              return;
            }
          } else {
            ctx.AU.sfx('cancel');
            ctx.floatText('❌ 順序不對！', new THREE.Vector3(pad.x, 1.3, pad.z), 'hurt');
            pz.pads.forEach(p => { p.lit = false; p.stepCd = 0.6; });
            pz.nextStep = 0;
            pz.phase = 'wrong';
            pz.phaseT = 1.15;
            showRuneMsg('❌ 順序不對！', '即將重新播放記憶順序…', 'wrong');
            break;
          }
        }
      }
      if (pz.phase === 'play') {
        const nxt = pz.pads.find(p => p.seq === pz.nextStep);
        if (nxt) hintTarget = { x: nxt.x, z: nxt.z, label: `踩第 ${pz.nextStep + 1} 個符文` };
      }
    } else if (pz.kind === 'push') {
      // 主角碰石柱／柵欄時繞行推出
      if (pl && pz.obstacles) resolvePushPos(pl.pos, 0.62, pz.obstacles, null, false);
      for (const pad of pz.pads) {
        if (pad.tile) pad.tile.material.opacity = pad.done ? 0.35 : (0.72 + Math.sin(active.elapsed * 4.5 + pad.i) * 0.22);
      }
      subTotal = pz.blocks.length;
      let doneCnt = 0;
      let firstOpenBlk = null;
      for (const b of pz.blocks) {
        if (b.hitCd > 0) b.hitCd -= dt;
        b.mesh.userData.gem.rotation.y += dt * (b.done ? 4.2 : 2.5);
        if (b.done) {
          doneCnt++;
          if (b.bar) b.bar.style.display = 'none';
          continue;
        }
        if (!firstOpenBlk) firstOpenBlk = b;
        if (pl) {
          const dx = b.pos.x - pl.pos.x, dz = b.pos.z - pl.pos.z, d = Math.hypot(dx, dz);
          if (d < 1.65 && d > 0.01) {
            nudgePushBlock(b, dx / d, dz / d, 4.8 * dt);
          }
        }
        // 尋找最近的未佔用目標格
        let bestPad = null, bestDist = Infinity;
        for (const pad of pz.pads) {
          if (pad.done) continue;
          const d = Math.hypot(b.pos.x - pad.pos.x, b.pos.z - pad.pos.z);
          if (d < bestDist) { bestDist = d; bestPad = pad; }
        }
        if (bestPad && bestDist < 1.55) {
          b.done = true;
          bestPad.done = true;
          b.pos.copy(bestPad.pos);
          if (b.bar) b.bar.style.display = 'none';
          ctx.burst(bestPad.pos.clone().setY(0.8), '#ffe066', 22, 6);
          ctx.ring(bestPad.pos, '#ffe066', 3.0, 0.45);
          ctx.AU.sfx('perfect');
          ctx.floatText('✨ 石塊歸位！', bestPad.pos.clone().setY(1.8), 'heal');
          active.stuckT = 0;
          doneCnt++;
          continue;
        }
        const frac = clamp(1 - bestDist / (b.startDist || 22), 0.05, 1);
        updateBarPos(b.bar, b.pos.x, 2.35, b.pos.z, frac);
      }
      if (firstOpenBlk) {
        pz.block = firstOpenBlk;
        const openPad = pz.pads.find(p => !p.done) || pz.pads[0];
        pz.padPos = openPad.pos;
        pz.targetTile = openPad.tile;
        hintTarget = { x: firstOpenBlk.pos.x, z: firstOpenBlk.pos.z, label: '推石塊' };
      }
      subDone = doneCnt;
      if (doneCnt >= pz.blocks.length) {
        solveCurrentPuzzle();
        return;
      }
    } else if (pz.kind === 'torches') {
      subTotal = pz.torches.length;
      const litDur = pz.litDur || 7.8;
      const aliveBlowers = ctx.getEnemies().filter(e => e.alive && e.spMode === 'torchBlower').length;
      if (aliveBlowers < 2) {
        pz.blowerRespawnCd = (pz.blowerRespawnCd ?? 14.0) - dt;
        if (pz.blowerRespawnCd <= 0) {
          pz.blowerRespawnCd = 14.0;
          const a = rand(0, Math.PI * 2);
          const e = ctx.spawnEnemy(pickFastOrFlyMob(active.stage), new THREE.Vector3(Math.cos(a) * 12, 0, Math.sin(a) * 8), false, false);
          e.hp = e.maxHp = Math.round(e.maxHp * 1.8);
          e.spMode = 'torchBlower';
          e.spBlowCd = 0.6;
          e.speed = Math.max(e.speed || 3.0, 3.8);
          attachRangedMark(e, '#7ae8ff');
          attachSpShield(e, 2.0);
          ctx.floatText('💨 吹火小怪來了！', e.pos.clone().setY(1.8), 'info');
        }
      }
      let litCount = 0;
      for (const t of pz.torches) {
        if (t.litT > 0) {
          t.litT = Math.max(0, t.litT - dt);
          if (t.litT > 0) litCount++;
        }
        if (pl && Math.hypot(pl.pos.x - t.x, pl.pos.z - t.z) < 2.25 && t.litT < litDur - 0.8) {
          lightTorch(t);
        }
        const on = t.litT > 0;
        t.mesh.userData.flame.visible = on;
        if (on) t.mesh.userData.flame.scale.setScalar(0.88 + Math.sin(active.elapsed * 16 + t.i) * 0.14);
        t.mesh.userData.ringM.material.opacity = on ? 0.78 : 0.25;
        const bEl = t.bar && t.bar.querySelector('b');
        if (bEl) bEl.textContent = on ? `🔥 火炬 ${t.i + 1} (${Math.ceil(t.litT)}s)` : `🔥 火炬 ${t.i + 1}`;
        updateBarPos(t.bar, t.x, 2.75, t.z, t.litT / litDur);
        if (!on && !hintTarget) hintTarget = { x: t.x, z: t.z, label: '點火炬' };
      }
      // 點亮 2 座以上時增援 2 隻吹火小怪，增加回頭補火的張力
      if (!pz.reinforceDone && litCount >= 2) {
        pz.reinforceDone = true;
        [[-5.5, 0.5], [5.5, 0.5]].forEach(([bx, bz]) => {
          const e = ctx.spawnEnemy(pickFastOrFlyMob(active.stage), new THREE.Vector3(bx, 0, bz), false, false);
          e.hp = e.maxHp = Math.round(e.maxHp * 2.2);
          e.spMode = 'torchBlower';
          e.spBlowCd = 0.5;
          e.speed = Math.max(e.speed || 3.0, 3.9);
          attachRangedMark(e, '#7ae8ff');
          attachSpShield(e, 2.4);
        });
        ctx.banner('💨 吹火小怪增援！小心火炬被吹熄！', 1.2);
      }
      subDone = litCount;
      if (litCount >= pz.torches.length) { solveCurrentPuzzle(); return; }
    } else if (pz.kind === 'switch') {
      subTotal = pz.switches.length;
      // 卡超過 40 秒，每 20 秒讓水晶多亮 2 秒（最多 +10 秒），避免怪越來越多、永遠解不開
      pz.easeT = (pz.easeT || 0) + dt;
      const ease = pz.easeT < 40 ? 0 : Math.min(5, 1 + Math.floor((pz.easeT - 40) / 20));
      if (ease > (pz.ease || 0)) {
        if (!pz.ease) ctx.banner('💡 水晶變亮了！現在會亮久一點', 1.4);
        pz.ease = ease; pz.litDur = 6.5 + ease * 2;
      }
      const litDur = pz.litDur || 6.5;
      let doneCnt = 0;
      for (const sw of pz.switches) {
        if (sw.hitCd > 0) sw.hitCd -= dt;
        if (sw.done) {
          sw.litT = Math.max(0, (sw.litT || 0) - dt);
          if (sw.litT <= 0) {
            sw.done = false;
            sw.hits = 0;
            ctx.burst(new THREE.Vector3(sw.x, 1.5, sw.z), '#6878cc', 10, 3.6);
            ctx.floatText('💨 水晶熄滅了！', new THREE.Vector3(sw.x, 2.2, sw.z), 'hurt');
            ctx.AU.sfx('cancel');
          }
        }
        const flicker = sw.done && sw.litT < 2.0 && Math.sin(active.elapsed * 22) > 0;
        sw.mesh.userData.crys.rotation.y += dt * (sw.done ? 3.5 : 1.2);
        sw.mesh.userData.crys.material.color.set(sw.done ? (flicker ? '#ff9944' : '#ffe066') : '#8aa4ff');
        sw.mesh.userData.crys.material.emissive.set(sw.done ? (flicker ? '#ff4400' : '#ffaa00') : '#5844e8');
        const bEl = sw.bar && sw.bar.querySelector('b');
        if (bEl) bEl.textContent = sw.done ? `⚡ 水晶 ${sw.i + 1} (${sw.litT.toFixed(1)}s)` : `🔮 水晶開關 ${sw.i + 1}`;
        updateBarPos(sw.bar, sw.x, 2.6, sw.z, sw.done ? (sw.litT / litDur) : (sw.hits / sw.need));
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

  function resolvePushPos(pos, rad, obstacles, selfBlock = null, clampBounds = true) {
    if (obstacles) {
      for (const ob of obstacles) {
        const dx = pos.x - ob.x, dz = pos.z - ob.z;
        const d = Math.hypot(dx, dz);
        const minD = rad + ob.r;
        if (d < minD) {
          const nx = d > 0.001 ? dx / d : 0;
          const nz = d > 0.001 ? dz / d : 1;
          pos.x = ob.x + nx * minD;
          pos.z = ob.z + nz * minD;
        }
      }
    }
    if (selfBlock && active && active.curPuzzle && active.curPuzzle.blocks) {
      for (const other of active.curPuzzle.blocks) {
        if (other === selfBlock) continue;
        const dx = pos.x - other.pos.x, dz = pos.z - other.pos.z;
        const d = Math.hypot(dx, dz);
        const minD = 2.05;
        if (d < minD && d > 0.001) {
          pos.x = other.pos.x + (dx / d) * minD;
          pos.z = other.pos.z + (dz / d) * minD;
        }
      }
    }
    if (clampBounds) {
      pos.x = clamp(pos.x, -13.5, 13.5);
      pos.z = clamp(pos.z, -8.2, 11.5);
      const r = Math.hypot(pos.x, pos.z);
      if (r > 14.5) { pos.x *= 14.5 / r; pos.z *= 14.5 / r; }
    }
  }

  function nudgePushBlock(b, dx, dz, dist) {
    if (!active || !active.curPuzzle || active.curPuzzle.kind !== 'push' || !b || b.done) return;
    const vL = Math.hypot(dx, dz) || 1;
    b.pos.x += (dx / vL) * dist;
    b.pos.z += (dz / vL) * dist;
    resolvePushPos(b.pos, 0.95, active.curPuzzle.obstacles, b, true);
    active.stuckT = Math.max(0, active.stuckT - 2);
  }

  function lightTorch(t) {
    const dur = (active && active.curPuzzle && active.curPuzzle.litDur) || 8.0;
    const wasOff = t.litT <= 0;
    t.litT = dur;
    if (wasOff) {
      ctx.AU.sfx('perfect');
      ctx.burst(new THREE.Vector3(t.x, 1.8, t.z), '#ff9933', 12, 4);
      ctx.floatText('🔥 點亮了！', new THREE.Vector3(t.x, 2.2, t.z), 'info');
      active.stuckT = 0;
    }
  }

  function hitSwitch(sw, dmg = 1) {
    if (sw.hitCd > 0) return;
    const dur = (active && active.curPuzzle && active.curPuzzle.litDur) || 6.5;
    if (sw.done) {
      if (sw.litT < dur - 1.2) {
        sw.hitCd = 0.2;
        sw.litT = dur;
        ctx.burst(new THREE.Vector3(sw.x, 1.5, sw.z), '#ffe066', 6, 3);
        ctx.AU.sfx('hit');
      }
      return;
    }
    sw.hitCd = 0.16;
    sw.hits = Math.min(sw.need, sw.hits + dmg);
    ctx.burst(new THREE.Vector3(sw.x, 1.5, sw.z), '#9ae8ff', 10, 4);
    ctx.AU.sfx('hit');
    active.stuckT = 0;
    if (sw.hits >= sw.need) {
      sw.done = true;
      sw.litT = dur;
      ctx.ring(new THREE.Vector3(sw.x, 0, sw.z), '#ffe066', 3.0, 0.45);
      ctx.floatText('⚡ 開關亮起！', new THREE.Vector3(sw.x, 2.2, sw.z), 'heal');
    }
  }

  function openPuzzleChest() {
    if (!active || active.chestOpened || active.ended) return;
    active.chestOpened = true;
    active.won = true;
    const pl = ctx.getPlayer();
    if (pl) pl.iframe = Math.max(pl.iframe || 0, 2.5);
    active.bonusStarCoins = (ctx.P && ctx.P.PUZZLE_CHEST_BONUS_STARS) || 10;
    const cp = active.chestPos;
    // 華麗星彩寶箱開啟動畫：金粉彩光柱＋星彩寶石噴泉＋多層光環＋閃光
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 0.55, 7.5, 18, 1, true),
      glowMat('#ffe066', 0.52, true)
    );
    beam.position.set(cp.x, 4.1, cp.z);
    ctx.scene.add(beam); active.meshes.push(beam);
    const beamIn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.22, 8.2, 12, 1, true),
      glowMat('#fff6cc', 0.8, true)
    );
    beamIn.position.set(cp.x, 4.4, cp.z);
    ctx.scene.add(beamIn); active.meshes.push(beamIn);
    const starCols = ['#ffe066', '#ff8ad4', '#78e8ff', '#c58cff', '#fff4a8'];
    const stars = [];
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 2.6 + Math.random() * 3.4;
      const m = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24 + Math.random() * 0.12, 0),
        new THREE.MeshBasicMaterial({ color: starCols[i % starCols.length] })
      );
      m.position.set(cp.x, 1.15, cp.z);
      ctx.scene.add(m); active.meshes.push(m);
      stars.push({ m, vx: Math.cos(ang) * spd, vy: 5.8 + Math.random() * 3.6, vz: Math.sin(ang) * spd });
    }
    ctx.burst(cp.clone().setY(1.2), '#ffe066', 44, 9.5, 1.7);
    ctx.ring(cp, '#ffe066', 5.2, 0.7);
    ctx.lightFlash(cp.clone().setY(1.8), '#ffe878', 55, 0.9);
    ctx.edgeFlash('#ffe066');
    ctx.floatText(active.isPractice ? '✨ 星彩大寶箱開啟！' : `✨ 星彩幣加碼 +${active.bonusStarCoins}！`, cp.clone().setY(2.2), 'heal');
    ctx.banner('✨ 開啟星彩大寶箱！', 1.6);
    ctx.AU.sfx('levelUp');
    active.resultStars = active.elapsed <= 135 ? 3 : active.elapsed <= 180 ? 2 : 1;
    active.resultNote = active.isPractice
      ? `門後星彩寶箱開啟！（練習重打無獎勵・用時 ${Math.round(active.elapsed)} 秒）`
      : `門後星彩寶箱開啟！星彩幣加碼 +${active.bonusStarCoins}（用時 ${Math.round(active.elapsed)} 秒）`;
    active.chestAnim = { t: 0, dur: 0.92, beam, beamIn, stars, wave2: false, wave3: false };
    renderArrows([]);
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
    active.atkCd = 0.45;
    active.patternIdx = 0;
    active.finalAnnounced = false;
    active.spHits = 0;
    active.spPerfect = 0;
    active.pendingHits = [];
    active.trackingCircles = [];
    active.shrinkRings = [];
    active.sweepWalls = [];
    active.rotBeam = null;
    // 單發實傷約 9% 最大生命（由 12.4% 調降，鼓勵用閃避／格擋但不至於一失誤就暴斃）
    const pl = ctx.getPlayer();
    const drFac = pl ? (1 - Math.min(40, pl.dr || 0) / 100) : 1;
    const advFac = (pl && pl.adv === 'paladin' && pl.advT >= 2) ? 0.92 : 1;
    const effMit = Math.max(0.55, drFac * advFac);
    const scaledAtk = pl
      ? Math.round((pl.maxHp * 0.09) / effMit + pl.def * 0.5)
      : Math.round(24 * sc.atk);
    active.fakeSrc = { atk: Math.max(18, scaledAtk), type: 'survive' };
    if (pl) pl.pos.set(0, 0, 2.5);
    active.prevPlPos = pl ? pl.pos.clone() : new THREE.Vector3(0, 0, 2.5);
    active.plVel = { x: 0, z: 0 };
    setHud('閃避生存！撐過 60 秒｜1:00', 0, '善用閃避與格擋躲開招式！');
  }

  // 追蹤／定點符文預警圈（trackDur > 0 時前段追蹤主角位置，之後鎖定引爆）
  function spawnTrackingCircle(x, z, r, dur, trackDur = 0, leadSec = 0) {
    if (!active || active.type !== 'survive' || active.ended) return null;
    const pt = new THREE.Vector3(clamp(x, -11.5, 11.5), 0, clamp(z, -10.5, 10.5));
    const tl = ctx.telegraph(pt, r, dur);
    decorateSurviveTelegraph(tl, 'circle', { r });
    let lockRing = null;
    if (trackDur > 0) {
      lockRing = new THREE.Mesh(
        new THREE.RingGeometry(r * 0.36, r * 0.50, 20),
        glowMat('#ffe866', 0.88, false)
      );
      lockRing.rotation.x = -Math.PI / 2;
      lockRing.position.y = 0.085;
      tl.g.add(lockRing);
    }
    const item = { pt, r, t: 0, dur, trackDur, leadSec, locked: trackDur <= 0, tl, lockRing };
    active.trackingCircles.push(item);
    return item;
  }

  // 追蹤重疊圈群：1 顆追蹤主角＋多顆緊密包夾走位方向，走直線容易被打中
  function spawnSurviveCluster(count, dur, r = 2.4) {
    const pl = ctx.getPlayer();
    if (!pl) return;
    const vx = active.plVel ? active.plVel.x : 0;
    const vz = active.plVel ? active.plVel.z : 0;
    const spd = Math.hypot(vx, vz);
    const dirX = spd > 0.6 ? vx / spd : Math.sin(pl.facing || 0);
    const dirZ = spd > 0.6 ? vz / spd : Math.cos(pl.facing || 0);
    const sideX = -dirZ, sideZ = dirX;
    // 主圈：前 36% 預警時間追蹤主角目前位置，鎖定後再引爆
    spawnTrackingCircle(pl.pos.x, pl.pos.z, r, dur, dur * 0.36, 0.08);
    // 預判與重疊包夾圈（緊貼主角路徑與左右兩側，故意製造重疊區）
    const leadDist = Math.min(4.6, Math.max(2.1, spd * dur * 0.58));
    const offsets = [
      [dirX * leadDist, dirZ * leadDist],
      [dirX * (leadDist * 0.65) + sideX * 2.25, dirZ * (leadDist * 0.65) + sideZ * 2.25],
      [dirX * (leadDist * 0.65) - sideX * 2.25, dirZ * (leadDist * 0.65) - sideZ * 2.25],
      [dirX * (leadDist * 1.25), dirZ * (leadDist * 1.25)],
      [-dirX * 2.3 + sideX * 1.6, -dirZ * 2.3 + sideZ * 1.6],
    ];
    for (let i = 1; i < count; i++) {
      const [ox, oz] = offsets[(i - 1) % offsets.length];
      const jitterX = rand(-0.45, 0.45), jitterZ = rand(-0.45, 0.45);
      spawnTrackingCircle(pl.pos.x + ox + jitterX, pl.pos.z + oz + jitterZ, r * 0.96, dur + (i % 2) * 0.06, 0);
    }
  }

  // 連續落點：沿主角即時移動路徑連環落下
  function spawnSurviveTrail(steps, interval, dur, r = 2.45) {
    for (let k = 0; k < steps; k++) {
      const delay = k * interval;
      const dropFn = () => {
        if (!active || active.type !== 'survive' || active.ended) return;
        const pl = ctx.getPlayer();
        if (!pl) return;
        const vx = active.plVel ? active.plVel.x : 0;
        const vz = active.plVel ? active.plVel.z : 0;
        const lx = pl.pos.x + clamp(vx * 0.28, -2.4, 2.4);
        const lz = pl.pos.z + clamp(vz * 0.28, -2.4, 2.4);
        spawnTrackingCircle(lx, lz, r, dur, 0.14, 0.12);
      };
      if (delay <= 0.001) dropFn();
      else active.pendingHits.push({ t: delay, fn: dropFn });
    }
  }

  // 四面八方收縮環形（預警 0.7～0.85 秒後向心收縮，需閃避穿過或格擋）
  function spawnShrinkRing(warnDur = 0.78, speed = 11.0, biasTowardPlayer = false) {
    if (!active || active.type !== 'survive' || active.ended) return null;
    const pl = ctx.getPlayer();
    const cx = biasTowardPlayer && pl ? clamp(pl.pos.x * 0.25, -3.0, 3.0) : 0;
    const cz = biasTowardPlayer && pl ? clamp(pl.pos.z * 0.25 - 0.5, -3.2, 2.5) : -0.5;
    const maxR = 14.0, minR = 0.55;

    // 預警外觀：外圈紅紫亮環＋內縮提示環＋8 個朝內箭頭
    const warnMesh = new THREE.Group();
    warnMesh.position.set(cx, 0, cz);
    const outerWarn = new THREE.Mesh(
      new THREE.RingGeometry(maxR - 0.65, maxR + 0.15, 48),
      glowMat('#ff3868', 0.78, false)
    );
    outerWarn.rotation.x = -Math.PI / 2;
    outerWarn.position.y = 0.065;
    warnMesh.add(outerWarn);
    const pulseWarn = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.0, 48),
      glowMat('#ff98b8', 0.62, false)
    );
    pulseWarn.rotation.x = -Math.PI / 2;
    pulseWarn.position.y = 0.075;
    pulseWarn.scale.setScalar(maxR);
    warnMesh.add(pulseWarn);
    const chevrons = [];
    const chevMat = glowMat('#ffe066', 0.90, false);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.95, 3), chevMat);
      c.rotation.order = 'YXZ';
      c.rotation.x = Math.PI / 2;
      c.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
      c.position.set(Math.cos(a) * (maxR - 1.1), 0.14, Math.sin(a) * (maxR - 1.1));
      warnMesh.add(c);
      chevrons.push({ mesh: c, a });
    }
    ctx.scene.add(warnMesh);

    // 啟動後的能量收縮環（單位半徑，每幀以 scale.set(r, 1, r) 縮放）
    const mesh = new THREE.Group();
    mesh.position.set(cx, 0, cz);
    const groundBand = new THREE.Mesh(
      new THREE.RingGeometry(0.93, 1.07, 48),
      glowMat('#ff3b6e', 0.80, false)
    );
    groundBand.rotation.x = -Math.PI / 2;
    groundBand.position.y = 0.09;
    const coreRing = new THREE.Mesh(
      new THREE.RingGeometry(0.985, 1.015, 48),
      glowMat('#fff2b2', 0.95, false)
    );
    coreRing.rotation.x = -Math.PI / 2;
    coreRing.position.y = 0.11;
    const wallMat = new THREE.MeshBasicMaterial({
      color: '#ff4e82', transparent: true, opacity: 0.40, side: THREE.DoubleSide, depthWrite: false,
    });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.92, 48, 1, true), wallMat);
    wall.position.y = 0.48;
    mesh.add(groundBand, coreRing, wall);
    mesh.scale.set(maxR, 1, maxR);
    mesh.visible = false;
    ctx.scene.add(mesh);

    const ringObj = {
      cx, cz, r: maxR, maxR, minR, speed,
      warnT: 0, warnDur, active: false,
      hitIds: new Set(), mesh, warnMesh, pulseWarn, chevrons,
    };
    active.shrinkRings.push(ringObj);
    return ringObj;
  }

  // 橫掃直線雷射牆（預警 0.7～0.82 秒後橫越全場，需閃避鍵穿過或格擋）
  function spawnSweepWall(ang, warnDur = 0.76, speed = 12.2) {
    if (!active || active.type !== 'survive' || active.ended) return null;
    const ox = 0, oz = -0.5;
    const nx = Math.cos(ang), nz = Math.sin(ang);
    const tx = -nz, tz = nx;
    const rotY = Math.atan2(-nz, nx);
    const startDist = -13.2, maxDist = 13.2, span = 27.0;

    // 預警：起點亮紅線＋淡紅掃描範圍＋3 枚前進方向箭頭
    const warnMesh = new THREE.Group();
    warnMesh.position.set(ox, 0, oz);
    warnMesh.rotation.y = rotY;
    const corr = new THREE.Mesh(
      new THREE.PlaneGeometry(maxDist - startDist, span),
      glowMat('#ff3355', 0.11, false)
    );
    corr.rotation.x = -Math.PI / 2;
    corr.position.set((startDist + maxDist) * 0.5, 0.035, 0);
    warnMesh.add(corr);
    const startRail = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, span),
      glowMat('#ff465e', 0.84, false)
    );
    startRail.rotation.x = -Math.PI / 2;
    startRail.position.set(startDist, 0.075, 0);
    warnMesh.add(startRail);
    const arrows = [];
    const arrMat = glowMat('#ffe066', 0.92, false);
    for (const zOff of [-6.2, 0, 6.2]) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.15, 3), arrMat);
      c.rotation.z = -Math.PI / 2;
      c.position.set(startDist + 1.3, 0.16, zOff);
      warnMesh.add(c);
      arrows.push(c);
    }
    ctx.scene.add(warnMesh);

    // 啟動後的橫掃能量光牆
    const mesh = new THREE.Group();
    mesh.position.set(ox + nx * startDist, 0, oz + nz * startDist);
    mesh.rotation.y = rotY;
    const gStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, span),
      glowMat('#ff4d6d', 0.78, false)
    );
    gStrip.rotation.x = -Math.PI / 2;
    gStrip.position.y = 0.09;
    const wallBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 1.05, span),
      new THREE.MeshBasicMaterial({ color: '#ff6680', transparent: true, opacity: 0.78, depthWrite: false })
    );
    wallBox.position.y = 0.54;
    const coreBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.52, span),
      new THREE.MeshBasicMaterial({ color: '#fff5bf', transparent: true, opacity: 0.94, depthWrite: false })
    );
    coreBox.position.y = 0.56;
    mesh.add(gStrip, wallBox, coreBox);
    mesh.visible = false;
    ctx.scene.add(mesh);

    const wallObj = {
      ox, oz, nx, nz, tx, tz, ang, span,
      dist: startDist, startDist, maxDist, speed,
      warnT: 0, warnDur, active: false,
      hitIds: new Set(), mesh, warnMesh, corr, arrows,
    };
    active.sweepWalls.push(wallObj);
    return wallObj;
  }

  function spawnSurviveLine(ox, oz, ang, len, w, dur) {
    const src = active.fakeSrc;
    const ltl = ctx.telegraph(new THREE.Vector3(ox, 0, oz), 1.1, dur, { rect: [len, w], angle: ang });
    decorateSurviveTelegraph(ltl, 'rect', { len, w });
    active.pendingHits.push({
      t: dur,
      fn: () => {
        const fx = Math.sin(ang), fz = Math.cos(ang);
        for (let s = 2; s < len; s += 4.5) ctx.burst(new THREE.Vector3(ox + fx * s, 0.7, oz + fz * s), '#ffaa58', 4, 3);
        ctx.AU.sfx('thunder');
        for (const p of ctx.alivePlayers()) {
          const dx = p.pos.x - ox, dz = p.pos.z - oz;
          const along = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
          if (along > 0 && along < len && side < w * 0.5 + 0.32) ctx.hurtPlayer(src, 1.0, p);
        }
      },
    });
  }

  function fireSurvivePattern(finalPhase) {
    const pl = ctx.getPlayer();
    if (!pl) return;
    const midPhase = active.elapsed >= 18;
    const pIdx = active.patternIdx % 6;
    active.patternIdx++;
    const src = active.fakeSrc;
    const vx = active.plVel ? active.plVel.x : 0;
    const vz = active.plVel ? active.plVel.z : 0;

    if (pIdx === 0) {
      // 追蹤重疊符文圈群 ＋ 砲台瞄準直線（預警 +15%、同時攻擊 -20%）
      const dur = finalPhase ? 0.83 : (midPhase ? 0.92 : 1.02);
      const n = finalPhase ? 4 : (midPhase ? 3 : 2);
      spawnSurviveCluster(n, dur, finalPhase ? 2.40 : 2.30);
      const lineCnt = finalPhase ? 2 : 1;
      for (let k = 0; k < lineCnt; k++) {
        const t = active.turrets[(active.patternIdx + k * 2) % active.turrets.length];
        const aimX = pl.pos.x + vx * (k === 0 ? 0.25 : 0.55);
        const aimZ = pl.pos.z + vz * (k === 0 ? 0.25 : 0.55);
        const ang = Math.atan2(aimX - t.x, aimZ - t.z);
        t.mesh.rotation.y = ang;
        spawnSurviveLine(t.x, t.z, ang, 24, 1.95, dur + 0.06);
      }
    } else if (pIdx === 1) {
      // 四面八方收縮環形 ＋ 追蹤落點
      const warnDur = finalPhase ? 0.81 : (midPhase ? 0.90 : 0.98);
      const spd = finalPhase ? 11.2 : (midPhase ? 10.2 : 9.2);
      spawnShrinkRing(warnDur, spd, false);
      spawnSurviveCluster(finalPhase ? 2 : 1, warnDur + 0.08, 2.28);
      if (finalPhase) {
        active.pendingHits.push({
          t: 1.25,
          fn: () => { spawnShrinkRing(0.79, 11.4, true); },
        });
      }
    } else if (pIdx === 2) {
      // 橫掃直線雷射牆（需閃避鍵穿過或格擋）＋ 追蹤圈
      const warnDur = finalPhase ? 0.81 : (midPhase ? 0.90 : 0.97);
      const spd = finalPhase ? 12.0 : (midPhase ? 11.0 : 10.0);
      const baseAng = ((active.patternIdx * 1.15) % (Math.PI * 2));
      spawnSweepWall(baseAng, warnDur, spd);
      spawnTrackingCircle(pl.pos.x, pl.pos.z, 2.28, warnDur + 0.06, warnDur * 0.34);
      if (midPhase || finalPhase) {
        active.pendingHits.push({
          t: finalPhase ? 1.10 : 1.28,
          fn: () => {
            if (!active || active.type !== 'survive' || active.ended) return;
            spawnSweepWall(baseAng + Math.PI * 0.5, finalPhase ? 0.78 : 0.88, spd + 0.4);
          },
        });
      }
    } else if (pIdx === 3) {
      // 連續落點跟著主角路徑 ＋ 砲台攔截直線
      const steps = finalPhase ? 4 : (midPhase ? 3 : 2);
      const interval = finalPhase ? 0.34 : (midPhase ? 0.38 : 0.42);
      const dur = finalPhase ? 0.81 : (midPhase ? 0.88 : 0.95);
      spawnSurviveTrail(steps, interval, dur, 2.38);
      const t = active.turrets[(active.patternIdx * 2) % active.turrets.length];
      const ang = Math.atan2(pl.pos.x + vx * 0.35 - t.x, pl.pos.z + vz * 0.35 - t.z);
      t.mesh.rotation.y = ang;
      spawnSurviveLine(t.x, t.z, ang, 24, 1.95, dur + 0.08);
    } else if (pIdx === 4) {
      // 交叉直線 ＋ 扇形波動 ＋ 追蹤重疊圈
      const dur = finalPhase ? 0.83 : (midPhase ? 0.92 : 0.99);
      const lineCnt = finalPhase ? 2 : 1;
      const baseIdx = active.patternIdx % active.turrets.length;
      for (let k = 0; k < lineCnt; k++) {
        const t = active.turrets[(baseIdx + k * 2) % active.turrets.length];
        const aimX = pl.pos.x + vx * (0.2 + k * 0.25);
        const aimZ = pl.pos.z + vz * (0.2 + k * 0.25);
        const ang = Math.atan2(aimX - t.x, aimZ - t.z);
        t.mesh.rotation.y = ang;
        spawnSurviveLine(t.x, t.z, ang, 24, 1.95, dur);
      }
      const arcT = active.turrets[(baseIdx + 1) % active.turrets.length];
      const origin = new THREE.Vector3(arcT.x, 0, arcT.z);
      const arcAng = Math.atan2(pl.pos.x - arcT.x, pl.pos.z - arcT.z);
      const R = 12.0, arc = 1.24;
      arcT.mesh.rotation.y = arcAng;
      const tl = ctx.telegraph(origin, R, dur + 0.04, { arc, angle: arcAng });
      decorateSurviveTelegraph(tl, 'arc', { R, arc });
      active.pendingHits.push({
        t: dur + 0.04,
        fn: () => {
          ctx.ring(origin, '#ff8866', R * 0.65, 0.42);
          ctx.AU.sfx('boom');
          for (const p of ctx.alivePlayers()) {
            const dx = p.pos.x - arcT.x, dz = p.pos.z - arcT.z, d = Math.hypot(dx, dz);
            const da = Math.atan2(Math.sin(Math.atan2(dx, dz) - arcAng), Math.cos(Math.atan2(dx, dz) - arcAng));
            if (d < R && Math.abs(da) < arc * 0.5) ctx.hurtPlayer(src, 1.0, p);
          }
        },
      });
      spawnSurviveCluster(finalPhase ? 2 : 1, dur + 0.06, 2.28);
    } else {
      // 收縮環形＋橫掃夾擊（前段先出旋轉光束＋追蹤圈，中後段雙重夾擊）
      if (!midPhase && !active.rotBeam) {
        const pr = active.proj.pos;
        const startAng = Math.atan2(pl.pos.x - pr.x, pl.pos.z - pr.z) + 0.55;
        const dur = 0.97;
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
            active.rotBeam = { ox: pr.x, oz: pr.z, ang: startAng, speed: 1.38, dur: 2.5, t: 0, hitCd: 0 };
            ctx.AU.sfx('thunder');
          },
        });
        spawnSurviveCluster(2, 0.97, 2.28);
      } else {
        const warnDur = finalPhase ? 0.79 : 0.90;
        spawnShrinkRing(warnDur, finalPhase ? 11.2 : 10.2, true);
        active.pendingHits.push({
          t: finalPhase ? 0.90 : 1.05,
          fn: () => {
            if (!active || active.type !== 'survive' || active.ended) return;
            const a = Math.atan2(vz, vx) + (Math.random() < 0.5 ? 0 : Math.PI * 0.5);
            spawnSweepWall(Number.isFinite(a) ? a : 0, warnDur, finalPhase ? 11.8 : 10.8);
          },
        });
        spawnSurviveTrail(finalPhase ? 3 : 2, 0.36, finalPhase ? 0.81 : 0.90, 2.28);
      }
    }
  }

  function updateSurvive(dt) {
    const rem = Math.max(0, ctx.getTimeLeft());
    const finalPhase = rem <= 15;
    if (finalPhase && !active.finalAnnounced) {
      active.finalAnnounced = true;
      ctx.banner('🔥 最後 15 秒！收縮環＋橫掃光束加速！', 1.4);
      ctx.edgeFlash('#ff5577');
    }

    // 追蹤主角移動速度（供追蹤圈與連續落點預判路徑）
    const pl = ctx.getPlayer();
    if (pl && dt > 0.0001) {
      if (!active.prevPlPos) active.prevPlPos = pl.pos.clone();
      const ivx = clamp((pl.pos.x - active.prevPlPos.x) / dt, -10, 10);
      const ivz = clamp((pl.pos.z - active.prevPlPos.z) / dt, -10, 10);
      const sm = Math.min(1, dt * 8);
      active.plVel.x += (ivx - active.plVel.x) * sm;
      active.plVel.z += (ivz - active.plVel.z) * sm;
      active.prevPlPos.copy(pl.pos);
    }

    const pr = active.proj;
    pr.mesh.userData.body.rotation.y += dt * 1.6;
    pr.mesh.userData.crown.rotation.z += dt * 2.2;
    pr.mesh.position.y = Math.sin(active.elapsed * 2.5) * 0.2;

    active.turrets.forEach((t, idx) => {
      const orb = t.mesh.userData.orb;   // 只有頂部水晶會轉和浮動；3D 模型版沒有獨立水晶
      if (!orb) return;
      orb.rotation.y += dt * 1.4;
      orb.position.y = 2.08 + Math.sin(active.elapsed * 3.5 + idx) * 0.08;
    });

    for (let i = active.pendingHits.length - 1; i >= 0; i--) {
      active.pendingHits[i].t -= dt;
      if (active.pendingHits[i].t <= 0) {
        const fn = active.pendingHits[i].fn;
        active.pendingHits.splice(i, 1);
        fn();
      }
    }

    // 更新追蹤／定點符文圈
    for (let i = active.trackingCircles.length - 1; i >= 0; i--) {
      const c = active.trackingCircles[i];
      c.t += dt;
      if (!c.locked && pl) {
        if (c.t < c.trackDur) {
          const tx = pl.pos.x + (active.plVel ? active.plVel.x * (c.leadSec || 0) : 0);
          const tz = pl.pos.z + (active.plVel ? active.plVel.z * (c.leadSec || 0) : 0);
          const k = Math.min(1, dt * 8.5);
          c.pt.x = clamp(c.pt.x + (tx - c.pt.x) * k, -11.5, 11.5);
          c.pt.z = clamp(c.pt.z + (tz - c.pt.z) * k, -10.5, 10.5);
          if (c.tl && c.tl.g) {
            c.tl.g.position.set(c.pt.x, 0, c.pt.z);
            c.tl.x = c.pt.x;
            c.tl.z = c.pt.z;
          }
          if (c.lockRing) c.lockRing.rotation.z += dt * 5;
        } else {
          c.locked = true;
          if (c.lockRing && c.lockRing.material) {
            c.lockRing.material.color.set('#ff3b5c');
            c.lockRing.material.opacity = 0.95;
          }
        }
      }
      if (c.t >= c.dur) {
        active.trackingCircles.splice(i, 1);
        ctx.burst(c.pt.clone().setY(0.4), '#ff7c5c', 12, 5.5, 1.2);
        ctx.ring(c.pt, '#ff6852', c.r + 0.45, 0.30);
        ctx.AU.sfx('boom');
        for (const p of ctx.alivePlayers()) {
          if (Math.hypot(p.pos.x - c.pt.x, p.pos.z - c.pt.z) < c.r + 0.18) {
            ctx.hurtPlayer(active.fakeSrc, 1.0, p);
          }
        }
      }
    }

    // 更新四面八方收縮環形
    for (let i = active.shrinkRings.length - 1; i >= 0; i--) {
      const rg = active.shrinkRings[i];
      if (!rg.active) {
        rg.warnT += dt;
        const frac = clamp(rg.warnT / rg.warnDur, 0, 1);
        const prR = rg.maxR - frac * 1.4;
        if (rg.pulseWarn) {
          rg.pulseWarn.scale.setScalar(prR);
          rg.pulseWarn.material.opacity = 0.45 + 0.45 * frac;
        }
        if (rg.chevrons) {
          const cr = rg.maxR - 0.9 - frac * 1.2;
          for (const ch of rg.chevrons) {
            ch.mesh.position.x = Math.cos(ch.a) * cr;
            ch.mesh.position.z = Math.sin(ch.a) * cr;
          }
        }
        if (rg.warnT >= rg.warnDur) {
          rg.active = true;
          if (rg.warnMesh) rg.warnMesh.visible = false;
          if (rg.mesh) rg.mesh.visible = true;
          ctx.AU.sfx('thunder');
        }
      } else {
        const prevR = rg.r;
        rg.r -= rg.speed * dt;
        if (rg.mesh) rg.mesh.scale.set(Math.max(0.2, rg.r), 1, Math.max(0.2, rg.r));
        for (const p of ctx.alivePlayers()) {
          if (rg.hitIds.has(p)) continue;
          const d = Math.hypot(p.pos.x - rg.cx, p.pos.z - rg.cz);
          if (d <= prevR + 0.62 && d >= rg.r - 0.62) {
            rg.hitIds.add(p);
            ctx.hurtPlayer(active.fakeSrc, 1.0, p);
          }
        }
        if (rg.r <= rg.minR) {
          ctx.ring(new THREE.Vector3(rg.cx, 0.08, rg.cz), '#ff5588', 2.4, 0.25);
          if (rg.mesh) { ctx.scene.remove(rg.mesh); disposeObj(rg.mesh); }
          if (rg.warnMesh) { ctx.scene.remove(rg.warnMesh); disposeObj(rg.warnMesh); }
          active.shrinkRings.splice(i, 1);
        }
      }
    }

    // 更新橫掃直線雷射牆
    for (let i = active.sweepWalls.length - 1; i >= 0; i--) {
      const sw = active.sweepWalls[i];
      if (!sw.active) {
        sw.warnT += dt;
        const frac = clamp(sw.warnT / sw.warnDur, 0, 1);
        if (sw.corr && sw.corr.material) sw.corr.material.opacity = 0.08 + 0.14 * frac;
        if (sw.arrows) {
          const ax = sw.startDist + 1.0 + frac * 3.0;
          for (const a of sw.arrows) a.position.x = ax;
        }
        if (sw.warnT >= sw.warnDur) {
          sw.active = true;
          if (sw.warnMesh) sw.warnMesh.visible = false;
          if (sw.mesh) sw.mesh.visible = true;
          ctx.AU.sfx('thunder');
        }
      } else {
        const prevD = sw.dist;
        sw.dist += sw.speed * dt;
        if (sw.mesh) sw.mesh.position.set(sw.ox + sw.nx * sw.dist, 0, sw.oz + sw.nz * sw.dist);
        for (const p of ctx.alivePlayers()) {
          if (sw.hitIds.has(p)) continue;
          const proj = (p.pos.x - sw.ox) * sw.nx + (p.pos.z - sw.oz) * sw.nz;
          if (proj >= prevD - 0.72 && proj <= sw.dist + 0.72) {
            sw.hitIds.add(p);
            ctx.hurtPlayer(active.fakeSrc, 1.0, p);
          }
        }
        if (sw.dist >= sw.maxDist) {
          if (sw.mesh) { ctx.scene.remove(sw.mesh); disposeObj(sw.mesh); }
          if (sw.warnMesh) { ctx.scene.remove(sw.warnMesh); disposeObj(sw.warnMesh); }
          active.sweepWalls.splice(i, 1);
        }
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
      active.atkCd = finalPhase ? 1.32 : Math.max(1.48, 2.02 - active.elapsed * 0.012);
    }

    const prog = clamp((60 - rem) / 60, 0, 1);
    setHud(`閃避生存！撐過 60 秒｜<b>${fmtMMSS(rem)}</b>`, prog, `已被打中 ${active.spHits} 次・完美閃避/格擋 ${active.spPerfect} 次`);

    if (rem <= 0.15) {
      active.ended = true;
      active.won = true;
      active.resultStars = active.spHits <= 4 ? 3 : active.spHits <= 8 ? 2 : 1;
      active.resultNote = `受傷 ${active.spHits} 次・完美閃避/格擋 ${active.spPerfect} 次`;
      ctx.endGame(true, false);
    }
  }

  // ---------- 6. 寶箱怪追逐 mimic ----------
  function setMimicOpacity(e, alpha) {
    const a = clamp(alpha, 0, 1);
    if (e.body) {
      e.body.traverse(o => {
        if (!o.isMesh || !o.material) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (m.userData._origTrans === undefined) {
            m.userData._origTrans = !!m.transparent;
            m.userData._origOp = m.opacity ?? 1;
            m.userData._origDW = m.depthWrite !== false;
          }
          const wantTrans = a < 0.999 ? true : m.userData._origTrans;
          if (m.transparent !== wantTrans) {
            m.transparent = wantTrans;
            m.needsUpdate = true;
          }
          m.opacity = a < 0.999 ? m.userData._origOp * a : m.userData._origOp;
          m.depthWrite = a < 0.999 ? (a > 0.45 ? m.userData._origDW : false) : m.userData._origDW;
        }
      });
    }
    if (e.root) {
      for (const ch of e.root.children) {
        if (ch === e.body || ch === e.mimicShellMesh) continue;
        if (ch.isMesh && ch.material) {
          if (ch.material.userData._origOp === undefined) ch.material.userData._origOp = ch.material.opacity ?? 0.35;
          ch.material.opacity = ch.material.userData._origOp * a;
          ch.visible = a > 0.02;
        }
      }
    }
    if (e.bar) e.bar.style.opacity = a < 0.999 ? a.toFixed(2) : '';
  }

  function spawnStealthSmokePuff(pos, rad = 0.44) {
    if (!active) return;
    const cols = ['#f0e8ff', '#dcd0f2', '#ece4f8'];
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(rad, 8, 7),
      new THREE.MeshBasicMaterial({ color: cols[(Math.random() * cols.length) | 0], transparent: true, opacity: 0.72, depthWrite: false })
    );
    m.position.set(pos.x + rand(-0.65, 0.65), rand(0.35, 1.05), pos.z + rand(-0.65, 0.65));
    ctx.scene.add(m);
    active.fxItems.push({ obj: m, vy: rand(0.65, 1.25), vx: rand(-0.7, 0.7), vz: rand(-0.7, 0.7), t: 0, life: rand(0.65, 0.95), s0: 1, grow: 1.55, isMesh: true });
  }

  function spawnStealthSmoke(pos, ringCol = '#dccbff') {
    for (let i = 0; i < 7; i++) spawnStealthSmokePuff(pos, rand(0.36, 0.56));
    ctx.burst(pos.clone().setY(0.9), '#e9dff8', 22, 5.5, 1.3);
    ctx.ring(pos, ringCol, 2.6, 0.42);
  }

  function pickStealthDest(e, pl, limR) {
    const maxR = Math.max(8, limR - 1.4);
    const minR = Math.min(maxR - 1, 9.2);
    const pDist = pl ? Math.hypot(pl.pos.x, pl.pos.z) : 0;
    const baseAng = pDist > 2.2
      ? Math.atan2(-pl.pos.x, -pl.pos.z)
      : Math.atan2(-e.pos.x, -e.pos.z) + (Math.random() < 0.5 ? 0.8 : -0.8);
    let best = null, bestScore = -1;
    for (let i = 0; i < 8; i++) {
      const a = baseAng + rand(-0.82, 0.82);
      const r = rand(minR, maxR);
      const nx = Math.sin(a) * r;
      const nz = Math.cos(a) * r;
      const dp = pl ? Math.hypot(nx - pl.pos.x, nz - pl.pos.z) : r;
      const de = Math.hypot(nx - e.pos.x, nz - e.pos.z);
      const score = dp + de * 0.35;
      if (score > bestScore) { bestScore = score; best = new THREE.Vector3(nx, 0, nz); }
    }
    return best || new THREE.Vector3(-e.pos.x * 0.85, 0, -e.pos.z * 0.85);
  }

  function createStealthHint(dest, faceAng) {
    const g = new THREE.Group();
    g.position.set(dest.x, 0.03, dest.z);
    g.rotation.y = faceAng;
    const mats = [];
    // 小腳印（3 枚交錯爪印，平貼地面）
    const fpGeo = new THREE.CircleGeometry(0.16, 10);
    fpGeo.rotateX(-Math.PI / 2);
    const toeGeo = new THREE.CircleGeometry(0.055, 7);
    toeGeo.rotateX(-Math.PI / 2);
    const fpSpecs = [[-0.24, -0.42], [0.22, -0.02], [-0.18, 0.38]];
    fpSpecs.forEach(([fx, fz], idx) => {
      const m = new THREE.MeshBasicMaterial({ color: '#ffd978', transparent: true, opacity: 0.01, depthWrite: false });
      mats.push({ m, maxOp: 0.72, delay: idx * 0.16 });
      const pad = new THREE.Mesh(fpGeo, m);
      pad.scale.set(0.85, 1, 1.25);
      pad.position.set(fx, 0.01, fz);
      g.add(pad);
      [-0.08, 0.08].forEach(tx => {
        const toe = new THREE.Mesh(toeGeo, m);
        toe.position.set(fx + tx, 0.012, fz + 0.21);
        g.add(toe);
      });
    });
    // 小閃光圈＋十字星光
    const ringMat = new THREE.MeshBasicMaterial({ color: '#fff2a6', transparent: true, opacity: 0.01, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    mats.push({ m: ringMat, maxOp: 0.62, delay: 0 });
    const ringM = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.74, 24), ringMat);
    ringM.rotation.x = -Math.PI / 2;
    ringM.position.y = 0.02;
    g.add(ringM);

    const starG = new THREE.Group();
    starG.position.y = 0.34;
    const starMat = new THREE.MeshBasicMaterial({ color: '#fffbe0', transparent: true, opacity: 0.01, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    mats.push({ m: starMat, maxOp: 0.92, delay: 0 });
    const sGeo = new THREE.OctahedronGeometry(0.24, 0);
    const s1 = new THREE.Mesh(sGeo, starMat);
    s1.scale.set(0.28, 1.45, 0.28);
    const s2 = new THREE.Mesh(sGeo, starMat);
    s2.scale.set(1.45, 0.28, 0.28);
    const s3 = new THREE.Mesh(sGeo, starMat);
    s3.scale.set(0.28, 0.28, 1.45);
    starG.add(s1, s2, s3);
    g.add(starG);

    g.userData = { mats, ringM, starG };
    ctx.scene.add(g);
    return g;
  }

  function updateStealthHint(hint, hk, dt) {
    if (!hint || !hint.userData) return;
    const { mats, ringM, starG } = hint.userData;
    const pulse = 0.78 + 0.22 * Math.sin(hk * Math.PI * 5);
    for (const item of mats) {
      const localK = clamp((hk - item.delay) / Math.max(0.15, 1 - item.delay), 0, 1);
      item.m.opacity = item.maxOp * localK * pulse;
    }
    if (ringM) ringM.scale.setScalar(0.72 + hk * 0.48);
    if (starG) {
      starG.rotation.y += dt * 5.2;
      const sc = 0.55 + Math.sin(hk * Math.PI) * 0.65;
      starG.scale.setScalar(sc);
      starG.position.y = 0.28 + hk * 0.22;
    }
  }

  function clearStealthHint(st) {
    if (!st || !st.hint) return;
    ctx.scene.remove(st.hint);
    disposeObj(st.hint);
    if (active && active.mimicStealthHint === st.hint) active.mimicStealthHint = null;
    st.hint = null;
  }

  function initMimicStage(stage, ch, sc) {
    ctx.setTimeLeft(110); ctx.setStageTime(110);
    const e = ctx.spawnEnemy('mimic', new THREE.Vector3(0, 0, -5.5), false, false);
    e.hp = e.maxHp = Math.round(e.maxHp * 1.18);
    e.speed = 4.92;
    e.radius = 1.28;
    e.isMimic = true;
    e.stageMimic = true;
    e.invuln = false;
    e.mimicPauseT = 0;
    e.mimicShellT = 0;
    e.mimicShellCd = rand(15.0, 18.5);
    e.mimicBlinkCd = rand(11.5, 15.0);
    e.mimicStealth = null;
    e.mimicStealthCd = rand(17.5, 21.0);
    e.mimicStealthMaxT = e.mimicStealthCd + rand(0.8, 1.2);
    e.mimicStealthCheckT = 0;
    e.mimicStealthCount = 0;
    e.mimicFadeInT = 0;
    e.mimicJukeCd = rand(4.0, 5.5);
    e.mimicNextDrop = 0.85;
    e.mimicStoneDone = false;
    e.mimicTrickCd = 4.2;
    e.mimicTurnAng = 0;
    e.mimicTurnT = 0;
    e.mimicDashT = 0;
    e.mimicDustCd = 0.12;
    e.mimicTrailDropCd = 0.75;
    // 關蓋無敵金色防護罩
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 16, 12),
      new THREE.MeshBasicMaterial({ color: '#ffe678', transparent: true, opacity: 0.38, depthWrite: false, wireframe: false })
    );
    shell.position.y = 1.05;
    shell.visible = false;
    e.root.add(shell);
    e.mimicShellMesh = shell;

    active.mimic = e;
    const pl = ctx.getPlayer();
    if (pl) pl.pos.set(0, 0, 4.8);
    // 開場即在寶箱怪身後灑出幾枚閃亮金幣與彩色寶石（對照 stage_mimic.jpg）
    for (let k = 0; k < 4; k++) {
      spawnMimicCoin(new THREE.Vector3(rand(-2.5, 2.5), 0, -3.5 + k * 0.9), 4 + ch, false, k % 2 === 1);
    }
    setHud(`抓住寶箱怪！剩 ${fmtMMSS(110)}`, 1);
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
        active.pickedTreasure = (active.pickedTreasure || 0) + 1;
        ctx.floatText(c.isStone ? '✨ 閃亮星晶！' : '✨ 財寶 +1', c.pos, 'info');
        ctx.AU.sfx('perfect');
      }
      if (picked || c.life <= 0) {
        ctx.scene.remove(c.g); disposeObj(c.g);
        active.coins.splice(i, 1);
      }
    }

    const hpFrac = m && m.alive ? clamp(m.hp / Math.max(1, m.maxHp), 0, 1) : 0;
    const rem = Math.max(0, ctx.getTimeLeft());
    const stateTag = m && m.invuln ? '｜🛡️ 關蓋無敵！' : (m && m.hidden ? '｜💨 隱身中…找閃光！' : '');
    setHud(
      `抓住寶箱怪！剩 <b>${fmtMMSS(rem)}</b>`,
      clamp(rem / 110, 0, 1),
      `寶箱怪血量 ${Math.round(hpFrac * 100)}%${stateTag}｜已撿財寶 ✨${active.pickedTreasure || 0}`
    );
    if (m && m.alive && !m.hidden) renderArrows([{ x: m.pos.x, z: m.pos.z, color: '#ffd24d', label: '寶箱怪' }]);
    else renderArrows([]);

    if (ctx.getTimeLeft() <= 0.15 && m && m.alive) {
      if (m.mimicStealth) clearStealthHint(m.mimicStealth);
      active.ended = true;
      ctx.burst(m.pos.clone().setY(0.8), '#c58cff', 28, 7, 1.5);
      ctx.banner(active.isPractice ? '💨 寶箱怪逃走了！' : '💨 寶箱怪逃走了！仍可領取今日保底獎勵', 1.6);
      ctx.endGame(false, true);
    }
  }

  // ================= 特殊 AI 掛鉤（給 game.js updateEnemy 呼叫） =================

  function updateEnemyAI(e, dt) {
    if (!e.alive || e.state === 'spawn' || e.stun > 0) return false;
    if (active && !active.ended) {
      const mg = getMinigame(active.type);
      if (mg && mg.updateEnemyAI && mg.updateEnemyAI(active, e, dt, mgApi)) return true;
    }

    // 1. 寶箱怪（專關或一般關驚喜事件）
    if (e.isMimic) {
      const pl = ctx.getPlayer();
      const parts = e.body && e.body.children[0] && e.body.children[0].userData.mimicParts;
      // 隱身瞬移狀態（消失期間打不到、絕不與關蓋無敵同時發生）
      if (e.mimicStealth) {
        const st = e.mimicStealth;
        st.t += dt;
        e.invuln = false;
        e.hidden = true;
        if (e.mimicShellMesh) e.mimicShellMesh.visible = false;
        if (st.phase === 'fadeout') {
          const k = clamp(st.t / st.fadeDur, 0, 1);
          setMimicOpacity(e, 1 - k);
          if (st.t >= st.nextPuff) {
            st.nextPuff += 0.12;
            spawnStealthSmokePuff(e.pos, 0.36);
          }
          if (st.t >= st.fadeDur) {
            st.phase = 'hidden';
            st.t = 0;
            setMimicOpacity(e, 0);
            if (e.body) e.body.visible = false;
            if (e.bar) e.bar.style.visibility = 'hidden';
          }
        } else if (st.phase === 'hidden') {
          const rem = st.hideDur - st.t;
          if (rem <= 0.5 && !st.hint) {
            st.hint = createStealthHint(st.dest, st.faceAng);
            if (active) active.mimicStealthHint = st.hint;
            ctx.burst(st.dest.clone().setY(0.25), '#fff2a6', 6, 2.2, 0.7);
          }
          if (st.hint) {
            const hk = clamp((0.5 - Math.max(0, rem)) / 0.5, 0, 1);
            updateStealthHint(st.hint, hk, dt);
            if (!st.hintPulse2 && rem <= 0.24) {
              st.hintPulse2 = true;
              ctx.burst(st.dest.clone().setY(0.25), '#ffe878', 5, 2.0, 0.65);
            }
          }
          if (st.t >= st.hideDur) {
            clearStealthHint(st);
            e.pos.set(st.dest.x, 0, st.dest.z);
            e.root.rotation.y = st.faceAng;
            e.hidden = false;
            if (e.body) e.body.visible = true;
            if (e.bar) e.bar.style.visibility = '';
            setMimicOpacity(e, 0.35);
            e.mimicFadeInT = 0.25;
            e.mimicPauseT = 0.45;
            e.mimicStealth = null;
            e.mimicStealthCd = rand(17.5, 21.0);
            e.mimicStealthMaxT = e.mimicStealthCd + rand(0.8, 1.2);
            e.mimicStealthCheckT = 0;
            e.mimicShellCd = Math.max(e.mimicShellCd || 0, 4.5);
            e.mimicBlinkCd = Math.max(e.mimicBlinkCd || 0, 4.5);
            spawnStealthSmoke(e.pos, '#ffe680');
            ctx.floatText('✨ 寶箱怪現身了！', e.pos, 'info');
            ctx.AU.sfx('cast_blink');
          }
        }
        return true;
      }
      if (e.mimicFadeInT > 0) {
        e.mimicFadeInT = Math.max(0, e.mimicFadeInT - dt);
        setMimicOpacity(e, 1 - (e.mimicFadeInT / 0.25) * 0.65);
      }
      // 關蓋無敵 1.5 秒狀態
      if (e.mimicShellT > 0) {
        e.mimicShellT -= dt;
        e.invuln = true;
        if (parts) {
          if (parts.lidPivot) parts.lidPivot.rotation.x = parts.isGlb ? 0.24 : 0.02;
          if (parts.legs) parts.legs.forEach(l => { l.rotation.x = 0; });
          if (parts.tongue) parts.tongue.rotation.z = 0;
        }
        if (e.mimicShellMesh) {
          e.mimicShellMesh.visible = true;
          e.mimicShellMesh.scale.setScalar(1 + Math.sin(e.age * 14) * 0.06);
        }
        e.lift = Math.abs(Math.sin(e.age * 10)) * 0.06;
        if (e.mimicShellT <= 0) {
          e.invuln = false;
          if (e.mimicShellMesh) e.mimicShellMesh.visible = false;
          ctx.burst(e.pos.clone().setY(1.0), '#ffe680', 18, 6);
          ctx.ring(e.pos, '#ffe066', 2.8, 0.35);
          ctx.AU.sfx('dodge');
          e.mimicTurnAng = pl ? Math.atan2(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z) + (Math.random() < 0.5 ? 0.9 : -0.9) : rand(0, 6.28);
          e.mimicTurnT = 1.0;
          e.mimicDashT = 1.1;
        }
        return true;
      }
      e.invuln = false;
      if (e.mimicShellMesh) e.mimicShellMesh.visible = false;

      if (parts) {
        const s = Math.sin(e.age * 18);
        if (parts.legs) parts.legs.forEach((l, i) => { l.rotation.x = (i % 2 ? s : -s) * (parts.isGlb ? 0.52 : 0.72); });
        if (parts.lidPivot) parts.lidPivot.rotation.x = parts.isGlb
          ? Math.sin(e.age * 7.5) * 0.16
          : (-0.35 - Math.abs(Math.sin(e.age * 7.5)) * 0.36);
        if (parts.tongue) parts.tongue.rotation.z = Math.sin(e.age * 12) * 0.18;
      }
      // 奔跑身後揚起煙塵與偶爾灑落亮晶晶金幣寶石（對照 stage_mimic.jpg）
      if (active && active.type === 'mimic') {
        e.mimicDustCd = (e.mimicDustCd || 0.2) - dt;
        if (e.mimicDustCd <= 0) {
          e.mimicDustCd = 0.2;
          spawnDustPuff(e.pos);
        }
        e.mimicTrailDropCd = (e.mimicTrailDropCd || 1.2) - dt;
        if (e.mimicTrailDropCd <= 0 && active.coins.length < 16) {
          e.mimicTrailDropCd = 1.8;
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
      const limR = arenaR() - 2.0;
      if (pl) {
        let dx = e.pos.x - pl.pos.x, dz = e.pos.z - pl.pos.z;
        const d = Math.hypot(dx, dz) || 1;
        dx /= d; dz /= d;
        const rCenter = Math.hypot(e.pos.x, e.pos.z);
        if (rCenter > arenaR() - 5.2) {
          const tx = -e.pos.z / (rCenter || 1), tz = e.pos.x / (rCenter || 1);
          dx = dx * 0.22 + tx * 0.68 - (e.pos.x / rCenter) * 0.38;
          dz = dz * 0.22 + tz * 0.68 - (e.pos.z / rCenter) * 0.38;
        }
        if (e.mimicTurnT > 0) {
          e.mimicTurnT -= dt;
          dx = Math.sin(e.mimicTurnAng); dz = Math.cos(e.mimicTurnAng);
        }
        if (e.mimicDashT > 0) e.mimicDashT -= dt;
        if (e.mimicPauseT > 0) e.mimicPauseT -= dt;
        const L = Math.hypot(dx, dz) || 1;
        const dashMul = e.mimicPauseT > 0 ? 0.22 : (e.mimicDashT > 0 ? 1.15 : 1);
        const sp = e.speed * (e.slow > 0 ? 0.48 : 1) * (d < 4.5 ? 1.04 : 0.94) * dashMul;
        e.pos.x += (dx / L) * sp * dt;
        e.pos.z += (dz / L) * sp * dt;
        e.root.rotation.y = Math.atan2(dx, dz);
        e.lift = Math.abs(Math.sin(e.age * 15)) * 0.26;
        const cl = Math.hypot(e.pos.x, e.pos.z);
        if (cl > limR) { e.pos.x *= limR / cl; e.pos.z *= limR / cl; }

        // 專關寶箱怪：急轉彎、短距離瞬移／跳開、隱身瞬移（每 12～18 秒、被追近機率較高）、蓋子關起來無敵 1.5 秒、金幣誘餌
        if (e.stageMimic) {
          e.mimicJukeCd = (e.mimicJukeCd ?? 4.2) - dt;
          if (e.mimicJukeCd <= 0) {
            e.mimicJukeCd = rand(4.2, 5.8);
            const sign = Math.random() < 0.5 ? 1 : -1;
            e.mimicTurnAng = e.root.rotation.y + sign * rand(1.45, 2.2);
            e.mimicTurnT = 0.78;
            e.mimicDashT = 0.65;
            ctx.burst(e.pos.clone().setY(0.5), '#ece2cc', 14, 4);
          }
          // 隱身瞬移（與關蓋無敵互斥）
          e.mimicStealthCd = (e.mimicStealthCd ?? 13.5) - dt;
          e.mimicStealthMaxT = (e.mimicStealthMaxT ?? 17.0) - dt;
          if (e.mimicStealthCd <= 0 && e.mimicShellT <= 0) {
            e.mimicStealthCheckT = (e.mimicStealthCheckT || 0) - dt;
            if (e.mimicStealthCheckT <= 0) {
              e.mimicStealthCheckT = 0.55;
              const prob = d < 6.5 ? 0.78 : 0.24;
              if (e.mimicStealthMaxT <= 0 || Math.random() < prob) {
                const dest = pickStealthDest(e, pl, limR);
                const faceAng = Math.atan2(dest.x - pl.pos.x, dest.z - pl.pos.z);
                e.mimicStealth = {
                  phase: 'fadeout',
                  t: 0,
                  fadeDur: 0.32,
                  hideDur: rand(0.88, 1.18),
                  nextPuff: 0.1,
                  dest,
                  faceAng,
                  hint: null,
                  hintPulse2: false,
                };
                e.mimicStealthCount = (e.mimicStealthCount || 0) + 1;
                e.hidden = true;
                e.invuln = false;
                e.stun = 0;
                e.mimicFadeInT = 0;
                e.mimicShellCd = Math.max(e.mimicShellCd || 0, 5.0);
                e.mimicBlinkCd = Math.max(e.mimicBlinkCd || 0, 5.0);
                spawnStealthSmoke(e.pos, '#dccbff');
                ctx.floatText('💨 隱身瞬移！', e.pos, 'info');
                ctx.AU.sfx('cast_blink');
                return true;
              }
            }
          }
          e.mimicBlinkCd = (e.mimicBlinkCd ?? 12) - dt;
          if (e.mimicBlinkCd <= 0 && d < 6.2) {
            e.mimicBlinkCd = rand(11.5, 15.0);
            ctx.burst(e.pos.clone().setY(0.8), '#d4a6ff', 18, 5);
            ctx.ring(e.pos, '#c894ff', 2.4, 0.35);
            const awayA = Math.atan2(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z) + rand(-0.85, 0.85);
            const hopD = rand(5.2, 6.8);
            let nx = e.pos.x + Math.sin(awayA) * hopD;
            let nz = e.pos.z + Math.cos(awayA) * hopD;
            const nL = Math.hypot(nx, nz);
            if (nL > limR) { nx = (nx / nL) * (limR - 1.0); nz = (nz / nL) * (limR - 1.0); }
            e.pos.set(nx, 0, nz);
            e.mimicPauseT = 0.45;
            ctx.burst(e.pos.clone().setY(0.8), '#ffe680', 18, 5);
            ctx.ring(e.pos, '#ffe066', 2.4, 0.35);
            ctx.floatText('💨 跳開了！', e.pos, 'info');
            ctx.AU.sfx('cast_blink');
          }
          e.mimicShellCd = (e.mimicShellCd ?? 16) - dt;
          if (e.mimicShellCd <= 0 && !e.mimicStealth && d < 8.0) {
            e.mimicShellCd = rand(17.5, 22.0);
            e.mimicShellT = 1.5;
            e.invuln = true;
            e.mimicStealthCd = Math.max(e.mimicStealthCd || 0, 4.5);
            e.mimicStealthMaxT = Math.max(e.mimicStealthMaxT || 0, 7.5);
            ctx.ring(e.pos, '#ffe678', 2.5, 0.45);
            ctx.floatText('🛡️ 關蓋無敵 1.5 秒！', e.pos, 'info');
            ctx.AU.sfx('block');
          }
        }
      }
      e.mimicTrickCd = (e.mimicTrickCd || 5) - dt;
      if (e.mimicTrickCd <= 0) {
        e.mimicTrickCd = rand(5.2, 7.2);
        const trick = (Math.random() * 3) | 0;
        if (trick === 0 || trick === 1) {
          // 丟出金幣當誘餌（往側邊拋出，吸引主角繞路分心）
          ctx.floatText('🪙 金幣誘餌！', e.pos, 'info');
          e.mimicPauseT = 0.55;
          const perpA = e.root.rotation.y + (Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
          const baitCenter = new THREE.Vector3(
            clamp(e.pos.x + Math.sin(perpA) * 5.0, -15.5, 15.5),
            0,
            clamp(e.pos.z + Math.cos(perpA) * 5.0, -15.5, 15.5)
          );
          for (let k = 0; k < 4; k++) {
            spawnMimicCoin(baitCenter, 6 + ctx.P.chapterOf(ctx.getStage()) * 2, false, k % 2 === 1);
          }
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
      return true;
    }

    // 2. 守護水晶的怪（全部以水晶為目標認真圍攻；遠程怪停在外圍射水晶，主角擋在路上才會順手打）
    if (active && active.type === 'crystal' && e.spMode === 'crystal') {
      const aliveC = active.crystals.filter(c => c.alive);
      if (!aliveC.length) return false;
      let best = aliveC[0], bd = Infinity;
      for (const c of aliveC) {
        const d = Math.hypot(c.x - e.pos.x, c.z - e.pos.z);
        if (d < bd) { bd = d; best = c; }
      }
      const sp = e.speed * (e.slow > 0 ? 0.72 : 1);
      const dirX = (best.x - e.pos.x) / (bd || 1), dirZ = (best.z - e.pos.z) / (bd || 1);
      e.root.rotation.y = Math.atan2(dirX, dirZ);

      // 主角正好擋在怪物前往水晶的路上時才順手揮打一下
      const pl = ctx.getPlayer();
      e.spPlAtkCd = Math.max(0, (e.spPlAtkCd || 0) - dt);
      if (pl && pl.hp > 0 && e.spPlAtkCd <= 0 && !e.spRanged) {
        const pdx = pl.pos.x - e.pos.x, pdz = pl.pos.z - e.pos.z, pd = Math.hypot(pdx, pdz);
        const inFront = pd > 0.01 ? ((pdx / pd) * dirX + (pdz / pd) * dirZ) > 0.35 : true;
        if (pd < e.radius + 1.0 && inFront) {
          e.spPlAtkCd = 1.75;
          ctx.hurtPlayer(e, 0.72, pl);
        }
      }

      const stopDist = e.spRanged ? (e.spRange || 7.4) : (best.r + e.radius + 0.55);
      if (bd > stopDist) {
        e.pos.x += dirX * sp * dt;
        e.pos.z += dirZ * sp * dt;
        e.lift = Math.abs(Math.sin(e.age * 8.5)) * 0.14;
      } else {
        e.spAtkCd = (e.spAtkCd || 1.0) - dt;
        if (e.spAtkCd <= 0) {
          const sc = ctx.getStageScale();
          const cMul = SP_CRYSTAL_CH[clamp(active.ch - 1, 0, 4)].dmg;
          const pMul = active.powerMul || 1;
          const atkEff = sc.atk / Math.sqrt(pMul); // baseAtk * √pMul，配合水晶血量 / √pMul → 淨扣血比 = pMul
          if (e.spRanged) {
            e.spAtkCd = 2.00;
            const dmg = Math.max(10, Math.round(25 * atkEff * 0.62 * cMul));
            spawnSpBolt(e.pos, 'crystal', best, dmg, '#d678ff');
            ctx.burst(e.pos.clone().setY(1.1), '#d678ff', 6, 3.2);
          } else {
            e.spAtkCd = 1.32;
            const dmg = Math.max(10, Math.round(25 * atkEff * 0.56 * cMul));
            applyCrystalHit(best, dmg);
          }
        }
      }
      return true;
    }

    // 3. 護送小精靈的怪（全部專注衝向／遠程攻擊小精靈，不追主角）
    if (active && active.type === 'escort' && e.spRole === 'fairy') {
      const f = active.fairy;
      if (!f || f.hp <= 0) return false;
      const dx = f.pos.x - e.pos.x, dz = f.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1;
      const dirX = dx / d, dirZ = dz / d;
      const sp = e.speed * (e.slow > 0 ? 0.78 : 1);
      e.root.rotation.y = Math.atan2(dirX, dirZ);

      // 絕不追主角，僅在主角緊貼路徑阻擋時極輕微擦傷
      const pl = ctx.getPlayer();
      e.spPlAtkCd = Math.max(0, (e.spPlAtkCd || 0) - dt);
      if (pl && pl.hp > 0 && e.spPlAtkCd <= 0 && !e.spRanged) {
        const pdx = pl.pos.x - e.pos.x, pdz = pl.pos.z - e.pos.z, pd = Math.hypot(pdx, pdz);
        const inFront = pd > 0.01 ? ((pdx / pd) * dirX + (pdz / pd) * dirZ) > 0.5 : true;
        if (pd < e.radius + 0.72 && inFront) {
          e.spPlAtkCd = 2.4;
          ctx.hurtPlayer(e, 0.55, pl);
        }
      }

      const stopDist = e.spRanged ? (e.spRange || 5.9) : (1.35 + e.radius);
      if (d > stopDist) {
        e.pos.x += dirX * sp * dt;
        e.pos.z += dirZ * sp * dt;
        e.lift = Math.abs(Math.sin(e.age * 8.5)) * 0.14;
      } else {
        e.spAtkCd = (e.spAtkCd || 1.0) - dt;
        if (e.spAtkCd <= 0) {
          const sc = ctx.getStageScale();
          const eMul = SP_ESCORT_CH[clamp(active.ch - 1, 0, 4)].dmg;
          const pMul = active.powerMul || 1;
          const atkEff = sc.atk / Math.sqrt(pMul); // baseAtk * √pMul，配合小精靈血量 / √pMul → 淨扣血比 = pMul
          if (e.spRanged) {
            e.spAtkCd = 1.95;
            const dmg = Math.max(10, Math.round(25 * atkEff * 0.58 * eMul));
            spawnSpBolt(e.pos, 'fairy', f, dmg, '#ff7ab8');
            ctx.burst(e.pos.clone().setY(1.1), '#ff7ab8', 6, 3.2);
          } else {
            e.spAtkCd = 1.22;
            const dmg = Math.max(10, Math.round(25 * atkEff * 0.54 * eMul));
            applyFairyHit(f, dmg);
          }
        }
      }
      return true;
    }

    // 4. 救援籠子的守衛怪（巡邏 + 醒來主動攔截 + 緩速藍圈 / 暈眩黃星 / 擊退攔截技能）
    if (active && active.type === 'rescue' && e.spMode === 'guard') {
      const pl = ctx.getPlayer();
      const distP = pl ? Math.hypot(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z) : 99;
      if (!e.spAwake) {
        if (distP < 13.5) {
          e.spAwake = true;
        } else {
          const a = e.age * 0.75 + (e.spHome ? e.spHome.x : 0);
          const tx = (e.spHome ? e.spHome.x : 0) + Math.cos(a) * 3.1;
          const tz = (e.spHome ? e.spHome.z : 0) + Math.sin(a) * 3.1;
          const dx = tx - e.pos.x, dz = tz - e.pos.z, d = Math.hypot(dx, dz);
          if (d > 0.2) {
            e.pos.x += (dx / d) * e.speed * 0.55 * dt;
            e.pos.z += (dz / d) * e.speed * 0.55 * dt;
            e.root.rotation.y = Math.atan2(dx, dz);
          }
          return true;
        }
      }
      // 醒來後：施放有預警的緩速／暈眩／擊退攔截技能
      if (pl && pl.hp > 0 && distP < 14.5) {
        e.spSkillCd = (e.spSkillCd ?? 3.5) - dt;
        if (e.spSkillCd <= 0 && e.state === 'chase') {
          const role = e.spGuardRole || 'slow';
          if (role === 'slow' && distP < 11.5) {
            e.spSkillCd = rand(4.8, 6.4);
            const pt = pl.pos.clone();
            const r = 3.1, dur = 1.05;
            ctx.telegraph(pt, r, dur, { color: '#38b6ff', op: 0.28, fillOp: 0.45 });
            ctx.floatText('❄️ 緩速陣！', e.pos.clone().setY(1.8), 'info');
            active.pendingHits.push({
              t: dur,
              fn: () => {
                if (!active || active.type !== 'rescue' || active.ended) return;
                ctx.burst(pt.clone().setY(0.5), '#5ce0ff', 14, 4.5, 1.2);
                ctx.ring(pt, '#38b6ff', r + 0.4, 0.35);
                for (const p of ctx.alivePlayers()) {
                  if (Math.hypot(p.pos.x - pt.x, p.pos.z - pt.z) < r + 0.2) {
                    if (ctx.slowPlayer) ctx.slowPlayer(p, 2.8);
                    ctx.hurtPlayer(e, 0.45, p);
                  }
                }
              },
            });
          } else if (role === 'stun' && distP < 10.5) {
            e.spSkillCd = rand(5.2, 6.8);
            const pt = pl.pos.clone();
            const r = 2.65, dur = 1.1;
            ctx.telegraph(pt, r, dur, { color: '#ffe044', op: 0.3, fillOp: 0.48 });
            spawnSpriteFx(getStunStarTex(), new THREE.Vector3(pt.x, 1.5, pt.z), 0.35, dur, 1.15);
            ctx.floatText('⭐ 暈眩預警！', e.pos.clone().setY(1.8), 'info');
            active.pendingHits.push({
              t: dur,
              fn: () => {
                if (!active || active.type !== 'rescue' || active.ended) return;
                ctx.burst(pt.clone().setY(0.7), '#ffe855', 16, 5, 1.3);
                ctx.ring(pt, '#ffe044', r + 0.4, 0.35);
                for (const p of ctx.alivePlayers()) {
                  if (Math.hypot(p.pos.x - pt.x, p.pos.z - pt.z) < r + 0.2) {
                    const stunned = ctx.stunPlayer && ctx.stunPlayer(p, 0.9);
                    if (stunned) {
                      spawnSpriteFx(getStunStarTex(), new THREE.Vector3(p.pos.x, 2.5, p.pos.z), 0.5, 0.9, 0.95);
                      interruptRescueChannel();
                    }
                    ctx.hurtPlayer(e, 0.5, p);
                  }
                }
              },
            });
          } else if (role === 'push' && distP < 7.5) {
            e.spSkillCd = rand(4.5, 6.0);
            const ang = Math.atan2(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z);
            const ox = e.pos.x, oz = e.pos.z;
            const len = 5.6, w = 2.2, dur = 0.85;
            e.root.rotation.y = ang;
            ctx.telegraph(new THREE.Vector3(ox, 0, oz), 1.1, dur, { color: '#ff7a38', rect: [len, w], angle: ang, op: 0.3, fillOp: 0.48 });
            ctx.floatText('🛡️ 攔截撞擊！', e.pos.clone().setY(1.8), 'info');
            active.pendingHits.push({
              t: dur,
              fn: () => {
                if (!active || active.type !== 'rescue' || active.ended || !e.alive) return;
                const fx = Math.sin(ang), fz = Math.cos(ang);
                e.pos.x += fx * 2.8; e.pos.z += fz * 2.8;
                const lim = arenaR() - 1;
                const rL = Math.hypot(e.pos.x, e.pos.z);
                if (rL > lim) { e.pos.x *= lim / rL; e.pos.z *= lim / rL; }
                ctx.burst(e.pos.clone().setY(0.8), '#ff9c54', 14, 5);
                ctx.AU.sfx('cast_bash');
                for (const p of ctx.alivePlayers()) {
                  const dx = p.pos.x - ox, dz = p.pos.z - oz;
                  const along = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
                  if (along > -0.4 && along < len + 0.5 && side < w * 0.5 + 0.4) {
                    if (ctx.knockbackPlayer) ctx.knockbackPlayer(p, ox, oz, 4.4);
                    interruptRescueChannel();
                    ctx.hurtPlayer(e, 0.58, p);
                  }
                }
              },
            });
          }
        }
      }
      // 若主角在接近未開的籠子，守衛主動卡在主角與籠子之間攔截
      if (pl && e.spCageId >= 0 && e.state === 'chase') {
        const cg = active.cages[e.spCageId];
        if (cg && !cg.opened && !cg.expired && Math.hypot(pl.pos.x - cg.x, pl.pos.z - cg.z) < 9.5 && distP > 2.2) {
          const ix = cg.x + (pl.pos.x - cg.x) * 0.45, iz = cg.z + (pl.pos.z - cg.z) * 0.45;
          const dx = ix - e.pos.x, dz = iz - e.pos.z, d = Math.hypot(dx, dz);
          if (d > 0.6) {
            const sp = e.speed * (e.slow > 0 ? 0.5 : 1) * 1.08;
            e.pos.x += (dx / d) * sp * dt;
            e.pos.z += (dz / d) * sp * dt;
            e.root.rotation.y = Math.atan2(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z);
            e.lift = Math.abs(Math.sin(e.age * 8)) * 0.14;
            return true;
          }
        }
      }
      return false;
    }

    // 5. 機關開門：吹火小怪（會主動跑到已點亮的火炬旁把它吹熄）
    if (active && active.type === 'puzzle' && e.spMode === 'torchBlower') {
      const pz = active.curPuzzle;
      if (!pz || pz.kind !== 'torches' || pz.solved) {
        e.spMode = null;
        return false;
      }
      e.spBlowCd = Math.max(0, (e.spBlowCd || 0) - dt);
      let best = null, bd = Infinity;
      for (const t of pz.torches) {
        if (t.litT > 0.25) {
          const d = Math.hypot(t.x - e.pos.x, t.z - e.pos.z);
          if (d < bd) { bd = d; best = t; }
        }
      }
      if (best) {
        const dx = best.x - e.pos.x, dz = best.z - e.pos.z;
        const sp = e.speed * (e.slow > 0 ? 0.5 : 1) * 1.12;
        e.root.rotation.y = Math.atan2(dx, dz);
        if (bd > 1.85) {
          e.pos.x += (dx / (bd || 1)) * sp * dt;
          e.pos.z += (dz / (bd || 1)) * sp * dt;
          e.lift = Math.abs(Math.sin(e.age * 9)) * 0.16;
        } else if (e.spBlowCd <= 0) {
          best.litT = 0;
          e.spBlowCd = 2.6;
          ctx.burst(new THREE.Vector3(best.x, 1.8, best.z), '#9ae8ff', 14, 5);
          ctx.ring(new THREE.Vector3(best.x, 0, best.z), '#7ad8ff', 2.4, 0.35);
          ctx.floatText('💨 火炬被吹熄了！', new THREE.Vector3(best.x, 2.3, best.z), 'hurt');
          ctx.AU.sfx('cancel');
        }
        return true;
      }
      return false;
    }

    // 6. 機關開門：水晶開關守衛小怪（守在開關旁，主角靠近即迎戰）
    if (active && active.type === 'puzzle' && e.spMode === 'switchGuard') {
      const pz = active.curPuzzle;
      if (!pz || pz.kind !== 'switch' || pz.solved) {
        e.spMode = null;
        return false;
      }
      const pl = ctx.getPlayer();
      const distP = pl ? Math.hypot(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z) : 99;
      if (!e.spAwake) {
        if (distP < 8.5) {
          e.spAwake = true;
        } else {
          const a = e.age * 0.8 + (e.spHome ? e.spHome.x : 0);
          const tx = (e.spHome ? e.spHome.x : 0) + Math.cos(a) * 1.9;
          const tz = (e.spHome ? e.spHome.z : 0) + Math.sin(a) * 1.9;
          const dx = tx - e.pos.x, dz = tz - e.pos.z, d = Math.hypot(dx, dz);
          if (d > 0.2) {
            e.pos.x += (dx / d) * e.speed * 0.5 * dt;
            e.pos.z += (dz / d) * e.speed * 0.5 * dt;
            e.root.rotation.y = Math.atan2(dx, dz);
          }
          return true;
        }
      }
      return false;
    }

    return false;
  }

  // ================= 事件回呼（給 game.js 呼叫） =================

  function onEnemyDamaged(e, dmg, opts, pl) {
    if (!e) return;
    if (active) {
      active.lastActiveFightT = active.elapsed;
      const mg = getMinigame(active.type);
      if (mg && mg.onEnemyDamaged) mg.onEnemyDamaged(active, e, dmg, opts, pl, mgApi);
    }
    if (e.spMode === 'guard' || e.spMode === 'switchGuard') e.spAwake = true;
    // 抗遠護盾怪（水晶／護送）：近距離（<=4.2m）受擊可快速破盾，遠距離轟炸僅削少量且有冷卻，避免遠程範圍技一次清光
    if (e.spShieldHits > 0) {
      const now = active ? active.elapsed : 0;
      const dist = pl && pl.pos ? Math.hypot(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z) : 0;
      if (dist <= 4.2) {
        e.spShieldHits -= 1.5;
        ctx.burst(e.pos.clone().setY(1.0), '#7be8ff', 8, 4.2);
      } else if (now >= (e.spShieldNextT || 0)) {
        e.spShieldNextT = now + 0.55;
        e.spShieldHits -= (e.spMode === 'escort' ? 0.45 : 0.35);
        ctx.burst(e.pos.clone().setY(1.0), '#7be8ff', 5, 3.0);
      }
      if (e.spShieldHits <= 0) {
        e.spShieldHits = 0;
        e.shieldT = 0.01;
        ctx.ring(e.pos, '#7be8ff', 2.2, 0.35);
        ctx.floatText('💥 破盾！', e.pos.clone().setY(1.8), 'info');
      }
    }
    // 護送埋伏怪專注衝向精靈：具控場韌性（擊退／暈眩／緩速皆受限）；水晶怪避免被單次大範圍冰凍定身過久
    if (e.spMode === 'escort') {
      if (e.kbVx) e.kbVx *= 0.62;
      if (e.kbVz) e.kbVz *= 0.62;
      if (e.stun > 0.65) e.stun = 0.65;
      if (e.slow > 0.85) e.slow = 0.85;
    } else if (e.spMode === 'crystal') {
      if (e.stun > 1.0) e.stun = 1.0;
      if (e.slow > 1.2) e.slow = 1.2;
      if (e.spShieldHits > 0) {
        if (e.kbVx) e.kbVx *= 0.65;
        if (e.kbVz) e.kbVz *= 0.65;
      }
    }
    // 守護水晶怪不轉頭追主角（專注攻水晶）
    if (e.isMimic) {
      if (opts && (opts.stun || opts.slow || opts.freeze)) {
        if (opts.stun) e.stun = Math.max(e.stun, opts.stun * 1.1);
        if (opts.slow) e.slow = Math.max(e.slow, opts.slow * 1.1);
        if ((e.mimicCcTxt || 0) < e.age) {
          e.mimicCcTxt = e.age + 2.4;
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
    if (!e) return;
    if (active && !active.ended) {
      const mg = getMinigame(active.type);
      if (mg && mg.onEnemyKilled) mg.onEnemyKilled(active, e, mgApi);
    }
    if (!e.isMimic) return;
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
      ctx.burst(e.pos.clone().setY(1.0), '#ffd84d', 48, 9, 1.8);
      ctx.ring(e.pos, '#ffe066', 6, 0.8);
      active.ended = true;
      active.won = true;
      active.finalMimicTime = Math.round(active.elapsed);
      active.resultStars = active.elapsed <= 70 ? 3 : active.elapsed <= 92 ? 2 : 1;
      active.resultNote = `用時 ${active.finalMimicTime} 秒・成功抓住寶箱怪！（撿到 ${active.pickedTreasure || 0} 件閃亮財寶）`;
      ctx.endGame(true, false);
    }
  }

  function onPlayerHit(pos, radius, power = 1, dir = null, isSkill = false) {
    if (!active || active.ended) return false;
    const mg = getMinigame(active.type);
    if (mg && mg.onHit) return Boolean(mg.onHit(active, pos, radius, power, dir, isSkill, mgApi));
    let interacted = false;
    if (active.type === 'puzzle') {
      if (active.doorOpen && !active.chestOpened) {
        if (Math.hypot(active.chestPos.x - pos.x, active.chestPos.z - pos.z) < radius + 1.8) {
          openPuzzleChest();
          return true;
        }
      }
      const pz = active.curPuzzle;
      if (!pz || pz.solved) return interacted;
      if (pz.kind === 'push') {
        const list = pz.blocks || (pz.block ? [pz.block] : []);
        for (const b of list) {
          if (b.done || b.hitCd > 0) continue;
          if (Math.hypot(b.pos.x - pos.x, b.pos.z - pos.z) < radius + 1.35) {
            b.hitCd = 0.26;
            const pl = ctx.getPlayer();
            let dx = dir ? dir.x : (pl ? b.pos.x - pl.pos.x : 1);
            let dz = dir ? dir.z : (pl ? b.pos.z - pl.pos.z : 0);
            const L = Math.hypot(dx, dz) || 1;
            nudgePushBlock(b, dx / L, dz / L, isSkill ? 2.2 : 1.85);
            ctx.burst(b.pos.clone().setY(0.8), '#9ae8ff', 8, 4);
            ctx.AU.sfx('hit');
            interacted = true;
          }
        }
      } else if (pz.kind === 'torches') {
        const pl = ctx.getPlayer();
        for (const t of pz.torches) {
          if (pl && Math.hypot(t.x - pl.pos.x, t.z - pl.pos.z) > 3.6) continue;
          if (Math.hypot(t.x - pos.x, t.z - pos.z) < radius + 1.2) {
            lightTorch(t);
            interacted = true;
          }
        }
      } else if (pz.kind === 'switch') {
        const pl = ctx.getPlayer();
        for (const sw of pz.switches) {
          if (pl && Math.hypot(sw.x - pl.pos.x, sw.z - pl.pos.z) > 5.5) continue;
          if (Math.hypot(sw.x - pos.x, sw.z - pos.z) < radius + 1.25) {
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
    const mg = getMinigame(active.type);
    if (mg && mg.onProjectileHit) return Boolean(mg.onProjectileHit(active, b, mgApi));
    const p = b.m.position;
    const dir = b.v ? { x: b.v.x, z: b.v.z } : null;
    return onPlayerHit(p, 0.85, 1, dir, false);
  }

  function onPlayerHealSkill(pl) {
    // 護送小精靈：所有補血（技能、血瓶、聖光、寵物等）皆不可補到小精靈
  }

  function onPlayerHurt(p) {
    if (!active) return;
    const mg = getMinigame(active.type);
    if (mg && mg.onPlayerHurt) mg.onPlayerHurt(active, p, mgApi);
    if (active.type === 'survive') active.spHits++;
    if (active.type === 'rescue') interruptRescueChannel();
  }

  function onPlayerPerfect(p) {
    if (active) {
      const mg = getMinigame(active.type);
      if (mg && mg.onPlayerPerfect) mg.onPlayerPerfect(active, p, mgApi);
    }
    if (active && active.type === 'survive') {
      active.spPerfect++;
      if (p) {
        p.dodgeCd = Math.max(0, (p.dodgeCd || 0) - 0.35);
        ctx.ring(p.pos, '#7ff5ff', 2.4, 0.32);
      }
    }
  }

  function onPlayerDown(p) {
    if (!active || active.ended) return false;
    const mg = getMinigame(active.type);
    if (mg && mg.onPlayerDown && mg.onPlayerDown(active, p, mgApi)) return true;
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
    if (active.type === 'crystal' || active.type === 'escort') {
      const pl = ctx.getPlayer();
      const hasMob = ctx.getEnemies().some(e => e.alive && !e.hidden && e.spMode === active.type);
      if (pl && hasMob) {
        const moved = active.lastPlPos ? Math.hypot(pl.pos.x - active.lastPlPos.x, pl.pos.z - active.lastPlPos.z) > 0.35 * dt : false;
        const acting = pl.state === 'attack' || pl.state === 'skill' || pl.state === 'dodge' || (active.lastActiveFightT != null && (active.elapsed - active.lastActiveFightT) < 0.85);
        const engaged = moved || acting;
        active.fightAct = clamp((active.fightAct ?? 0.9) + (engaged ? 0.45 : -0.75) * dt, 0, 1);
      }
      if (pl) active.lastPlPos = { x: pl.pos.x, z: pl.pos.z };
    }
    updateFxItems(dt);
    updateSpBolts(dt);
    if (active.respawnT > 0) {
      active.respawnT -= dt;
      if (active.respawnT <= 0) {
        const p = ctx.getPlayer();
        if (p) {
          p.hp = Math.max(p.hp, Math.round(p.maxHp * 0.6));
          p.iframe = 2.0;
          p.state = 'idle'; p.st = 0;
          p.a.play(p.c.anim.idle);
          ctx.ring(p.pos, '#88ffaa', 3.5, 0.5);
          ctx.floatText('✨ 復活了！', p.pos, 'heal');
        }
      }
    }
    const mg = getMinigame(active.type);
    if (mg && mg.update) mg.update(active, dt, mgApi);
    else if (active.type === 'crystal') updateCrystal(dt);
    else if (active.type === 'escort') updateEscort(dt);
    else if (active.type === 'rescue') updateRescue(dt);
    else if (active.type === 'puzzle') updatePuzzle(dt);
    else if (active.type === 'survive') updateSurvive(dt);
    else if (active.type === 'mimic') updateMimicStage(dt);
  }

  function overrideMove(pl, inp, dt) {
    if (!active || active.ended) return false;
    const mg = getMinigame(active.type);
    if (mg && mg.overrideMove) return Boolean(mg.overrideMove(active, pl, inp, dt, mgApi));
    return false;
  }

  function getResultSummary(win) {
    if (!active) return null;
    const meta = ctx.P.SPECIAL_META[active.type];
    const stars = win ? clamp(active.resultStars || 1, 1, 3) : 0;
    const baseName = meta ? `${meta.icon} ${meta.name}` : active.type;
    const lvTag = active.type === 'shadow' ? ` Lv${active.shadowLv || 1}` : '';
    return {
      type: active.type,
      name: `${baseName}${lvTag}`,
      stars,
      bonusStarCoins: win ? (active.bonusStarCoins || 0) : 0,
      bonusStarLabel: win && active.bonusStarCoins ? (active.bonusStarLabel || (active.type === 'puzzle' ? '寶箱加碼' : '加碼')) : '',
      shadowLv: active.type === 'shadow' ? (active.shadowLv || 1) : 0,
      isPractice: Boolean(active.isPractice),
      note: active.resultNote || '',
      elapsedSec: active.type === 'icerink' ? active.elapsed : 0,   // 冰湖三局分開計時，用實際玩的時間
    };
  }

  function nearestInteractTarget(pos, maxD = 13) {
    if (!active || active.ended || !pos) return null;
    const mg = getMinigame(active.type);
    if (mg && mg.nearestInteractTarget) return mg.nearestInteractTarget(active, pos, maxD, mgApi);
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
        if (pz.kind === 'push') {
          const list = pz.blocks || (pz.block ? [pz.block] : []);
          for (const b of list) if (!b.done) consider(b.pos.x, b.pos.z, 1.1);
        }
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
    isBlocking,
    updateIntro,
    startFromIntro,
    setShadowLevel: (lv) => {
      const mg = active && getMinigame(active.type);
      return mg && mg.setLevel ? mg.setLevel(active, lv, mgApi) : 1;
    },
    getIntroPhase: () => (active ? active.introPhase : null),
    getIntroSkip,
    setIntroSkip,
    clearIntroSkip,
    getState: () => active,
    isAttackLocked: () => Boolean(active && !active.ended && (active.type === 'survive' || getMinigame(active.type)?.attackLocked)),
    isMoveInverted: () => Boolean(active && !active.ended && active.invertMove),
    getCameraConfig: () => (active ? (getMinigame(active.type)?.cameraConfig || null) : null),
    overrideMove,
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
    isRespawning: () => Boolean(active && active.respawnT > 0),
    stopJudging() { if (active) active.ended = true; },   // 主角倒下後不再判定過關或超時
    getResultSummary,
    cleanup() { cleanupSpecial(); },
  };
}
