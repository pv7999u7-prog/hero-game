// 新版 3D Boss（Hunyuan3D 轉檔＋概念圖投影上色）。改為按需載入（進該關卡或營地雕像台有擺放才抓）；
// 下載好之前或沒有 3D 檔的 Boss 仍用程式方塊模型，攻擊判定完全不變，只換外觀。
import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js?v=20261220h';

export const BOSS3D_LIST = ['iceWolf', 'frostColossus', 'slimeKing', 'grassKing', 'beeCaptain', 'treeGuard', 'queenTree', 'general', 'skMage', 'darkLord'];
const BOSS3D_SET = new Set(BOSS3D_LIST);
const cache = new Map();
const inflight = new Map();
const listeners = new Set();
const loader = new GLTFLoader();
let notifyQueued = false;

function scheduleNotify() {
  if (notifyQueued) return;
  notifyQueued = true;
  const run = () => {
    notifyQueued = false;
    for (const fn of [...listeners]) {
      try { fn(); } catch (_) {}
    }
  };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
  else setTimeout(run, 0);
}

export const boss3dReady = (id) => !!cache.get(id);
export const hasBoss3dAsset = (id) => BOSS3D_SET.has(id);

export function onBoss3dReady(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function loadOneBoss(id) {
  if (!BOSS3D_SET.has(id)) return Promise.resolve(null);
  if (cache.get(id)) return Promise.resolve(cache.get(id));
  if (inflight.has(id)) return inflight.get(id);
  const p = loader.loadAsync(`assets/bosses/boss_${id}.glb?v=20261220h`).then(g => {
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    cache.set(id, g.scene);
    inflight.delete(id);
    scheduleNotify();
    return g.scene;
  }).catch(() => {
    inflight.delete(id);
    return null;
  });
  inflight.set(id, p);
  return p;
}

// 按需預載指定 Boss（可傳單一 id 或陣列；不傳則載全部）
export function preloadBoss3d(ids = null) {
  const list = ids == null ? BOSS3D_LIST : (Array.isArray(ids) ? ids : [ids]);
  return Promise.all([...new Set(list)].map(loadOneBoss));
}

// 依程式模型的大小（高度）縮放 3D 模型，讓碰撞、血條高度都對得上；若無 refModel（例如營地雕像台）預設目標高 1.8
export function buildBoss3d(id, refModel) {
  const src = cache.get(id);
  if (!src) return null;
  const inner = src.clone(true);
  inner.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); if (o.material.emissive) o.material.emissiveIntensity = 1; } });
  const ib = new THREE.Box3().setFromObject(inner);
  const ih = ib.max.y - ib.min.y;
  let rh = 1.8;
  if (refModel) {
    const rb = new THREE.Box3().setFromObject(refModel);
    rh = rb.max.y - rb.min.y;
  }
  if (ih > 0 && rh > 0) inner.scale.multiplyScalar(rh / ih * 1.05);
  const g = new THREE.Group(); g.add(inner);
  const nb = new THREE.Box3().setFromObject(g); inner.position.y -= nb.min.y;
  const nodes = {}; inner.traverse(o => { if (o.name && o !== inner) nodes[o.name] = o; });
  g.userData.boss3d = { id, nodes, rest: Object.fromEntries(Object.entries(nodes).map(([k, o]) => [k, o.rotation.clone()])) };
  return g;
}

// 部位動作：依節點名稱通用處理（四腳、雙臂、頭／三頭星龍、尾、翅膀、雙鉗、法杖、身體）；攻擊時加大
export function animBoss3d(model, t, moving, attacking) {
  const u = model && model.userData.boss3d; if (!u) return;
  const N = u.nodes, R = u.rest, w = moving ? 9 : 2.2, a = moving ? 1 : 0.25;
  const set = (n, ax, v) => { if (N[n]) N[n].rotation[ax] = R[n][ax] + v; };
  const sw = Math.sin(t * w);
  // 四腳：對角同步
  set('leg_fl', 'x', sw * 0.5 * a); set('leg_br', 'x', sw * 0.5 * a);
  set('leg_fr', 'x', -sw * 0.5 * a); set('leg_bl', 'x', -sw * 0.5 * a);
  set('leg_l', 'x', sw * 0.45 * a); set('leg_r', 'x', -sw * 0.45 * a);
  // 雙臂：走路前後擺，攻擊時舉起
  const arm = attacking ? -1.1 : sw * 0.35 * a;
  set('arm_l', 'x', arm); set('arm_r', 'x', attacking ? arm : -arm);
  // 雙鉗（岩甲蠍王）
  const snap = attacking ? 0.38 * Math.sin(t * 14) : 0.14 * Math.sin(t * 3.5);
  set('pincer_l', 'y', snap); set('pincer_r', 'y', -snap);
  // 法杖（雙子護法）與砂漏核心
  set('staff', 'x', attacking ? -0.65 + Math.sin(t * 10) * 0.18 : Math.sin(t * 2.6) * 0.12);
  if (N.sand_core) N.sand_core.rotation.y = R.sand_core.y + t * (attacking ? 2.4 : 0.7);
  // 尾巴、頭、三頭星龍各自獨立擺動、翅膀、身體呼吸
  set('tail', 'y', Math.sin(t * 6) * 0.45);
  set('tail_tip', 'x', attacking ? -0.45 + Math.sin(t * 12) * 0.22 : Math.sin(t * 4.2) * 0.15);
  set('head', 'x', attacking ? -0.25 : Math.sin(t * 2.2) * 0.05); set('head', 'y', Math.sin(t * 1.3) * 0.12);
  // 星龍三頭：左頭生氣急晃、中頭威猛昂首吐火、右頭愛睏慢點頭
  set('head_l', 'y', Math.sin(t * 3.4 + 0.5) * 0.16);
  set('head_l', 'x', (attacking ? -0.20 : 0.04) + Math.sin(t * 4.8) * 0.07);
  set('head_c', 'x', attacking ? -0.32 + Math.sin(t * 9.0) * 0.10 : Math.sin(t * 2.1) * 0.07);
  set('head_c', 'y', Math.sin(t * 1.4) * 0.10);
  set('head_r', 'x', (attacking ? -0.10 : 0.12) + Math.sin(t * 1.2 + 1.8) * 0.09);
  set('head_r', 'z', Math.sin(t * 0.9 + 0.9) * 0.08);
  const fl = Math.sin(t * (attacking ? 16 : 12)) * (attacking ? 0.56 : 0.44);
  set('wing_l', 'z', fl); set('wing_r', 'z', -fl);
  if (N.body) { const b = 1 + Math.sin(t * 2.4) * 0.03 + (attacking ? 0.06 : 0); N.body.scale.set(b, 1 / Math.sqrt(b), b); }
}
