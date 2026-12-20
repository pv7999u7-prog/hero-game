// 新版 3D Boss（Hunyuan3D 轉檔＋概念圖投影上色）。進遊戲先背景下載；
// 下載好之前或沒有 3D 檔的 Boss 仍用程式方塊模型，攻擊判定完全不變，只換外觀。
import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js?v=20261220d';

export const BOSS3D_LIST = ['iceWolf', 'frostColossus', 'slimeKing', 'grassKing', 'beeCaptain', 'treeGuard', 'queenTree', 'general', 'skMage', 'darkLord'];
const cache = new Map();
const loader = new GLTFLoader();

export const boss3dReady = (id) => !!cache.get(id);

export function preloadBoss3d() {
  BOSS3D_LIST.forEach(id => {
    if (cache.has(id)) return;
    cache.set(id, null);
    loader.loadAsync(`assets/bosses/boss_${id}.glb?v=20261220d`).then(g => {
      g.scene.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
      cache.set(id, g.scene);
    }).catch(() => cache.delete(id));
  });
}

// 依程式模型的大小（高度）縮放 3D 模型，讓碰撞、血條高度都對得上
export function buildBoss3d(id, refModel) {
  const src = cache.get(id);
  if (!src) return null;
  const inner = src.clone(true);
  inner.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); if (o.material.emissive) o.material.emissiveIntensity = 1; } });
  const rb = new THREE.Box3().setFromObject(refModel), ib = new THREE.Box3().setFromObject(inner);
  const rh = rb.max.y - rb.min.y, ih = ib.max.y - ib.min.y;
  if (ih > 0) inner.scale.multiplyScalar(rh / ih * 1.05);
  const g = new THREE.Group(); g.add(inner);
  const nb = new THREE.Box3().setFromObject(g); inner.position.y -= nb.min.y;
  const nodes = {}; inner.traverse(o => { if (o.name && o !== inner) nodes[o.name] = o; });
  g.userData.boss3d = { id, nodes, rest: Object.fromEntries(Object.entries(nodes).map(([k, o]) => [k, o.rotation.clone()])) };
  return g;
}

// 部位動作：依節點名稱通用處理（四腳、雙臂、頭、尾、翅膀、身體）；攻擊時（state 不是 move/idle）加大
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
  // 尾巴、頭、翅膀、身體呼吸
  set('tail', 'y', Math.sin(t * 6) * 0.45);
  set('head', 'x', attacking ? -0.25 : Math.sin(t * 2.2) * 0.05); set('head', 'y', Math.sin(t * 1.3) * 0.12);
  const fl = Math.sin(t * 14) * 0.5;
  set('wing_l', 'z', fl); set('wing_r', 'z', -fl);
  if (N.body) { const b = 1 + Math.sin(t * 2.4) * 0.03 + (attacking ? 0.06 : 0); N.body.scale.set(b, 1 / Math.sqrt(b), b); }
}
