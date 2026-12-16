// 新版 3D 武器（騰訊 Hunyuan3D 轉檔＋概念圖投影上色），按需下載；還沒下載好或沒有檔案時回傳 null，由呼叫端先用程式武器頂著
import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js?v=20261216d';
import { applyEnhancements } from './weapons.js?v=20261216d';

// 目前已有的 3D 武器（之後新增檔案只要加進這裡）
export const W3D_AVAILABLE = new Set(['sword', 'shield', 'staff'].flatMap(k => [1, 2, 3, 4, 5].map(i => `${k}_${i}`)));
// （檔案不存在時 preload 失敗會自動從清單移除，改用程式武器）
const cache = new Map();     // key -> gltf scene
const loading = new Map();   // key -> Promise
const loader = new GLTFLoader();

export function weapon3dKey(kind, ch) { return `${kind}_${Math.max(1, Math.min(5, ch | 0))}`; }
export function hasWeapon3d(kind, ch) { return W3D_AVAILABLE.has(weapon3dKey(kind, ch)); }

export function preloadWeapon3d(kind, ch) {
  const key = weapon3dKey(kind, ch);
  if (!W3D_AVAILABLE.has(key)) return Promise.resolve(null);
  if (cache.has(key)) return Promise.resolve(cache.get(key));
  if (!loading.has(key)) {
    loading.set(key, loader.loadAsync(`assets/weapons/${key}.glb?v=20261216d`).then(g => {
      cache.set(key, g.scene); return g.scene;
    }).catch(() => { W3D_AVAILABLE.delete(key); return null; }));
  }
  return loading.get(key);
}

// 稀有度／強化 → 發光強度
function glowLevel(rarity, plus) {
  let k = 0.55 + 0.22 * rarity;
  if (plus >= 4) k += 0.15;
  if (plus >= 7) k += 0.35;
  if (plus >= 9) k += 0.2;
  if (plus >= 12) k += 0.45;
  return k;
}

// 依 weapons.js 慣例的 meta 套稀有度光暈與粒子
const ENH_META = {
  sword: { focusY: 1.0, haloR: 0.38, spreadY: 0.6, spreadR: 0.28 },
  shield: { focusY: 0.62, focusZ: 0.08, haloR: 0.46, spreadY: 0.42, spreadR: 0.36 },
  staff: { focusY: 1.6, haloR: 0.42, spreadY: 0.5, spreadR: 0.3 },
};

export function buildWeapon3d(kind, ch, opts = {}) {
  const key = weapon3dKey(kind, ch);
  const src = cache.get(key);
  if (!src) return null;
  const rarity = Math.max(0, Math.min(3, opts.rarity ?? 0)), plus = Math.max(0, opts.plus ?? 0);
  const root = new THREE.Group(); root.name = `w3d_${key}`; root.userData.w3d = key;
  const inner = src.clone(true);
  // 盾：模型正面是 +Z，程式盾正面是 -X 側（掛左手時朝外），轉 90 度對齊
  // 盾：3D 模型正面 +Z，與程式盾同一慣例，不需旋轉
  if (kind === 'staff') inner.scale.multiplyScalar(0.82);   // 3D 杖頭較大，縮一點免得擋住身體
  root.add(inner);
  const lv = glowLevel(rarity, plus);
  inner.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.castShadow = true;
    o.material = o.material.clone();
    if (o.material.emissiveMap) {
      o.material.emissive = new THREE.Color(0xffffff);
      o.material.emissiveIntensity = lv;
      o.material.userData.em0 = lv;
      o.userData.glowPulse = true;
      o.userData.phase = Math.random() * 6;
    }
    if (/ring/i.test(o.name)) { o.userData.spin = 1; o.userData.spinAxis = 'y'; }
  });
  // 第 5 章劍：環拆不開，另外加一圈程式金色星環繞護手旋轉
  if (key === 'sword_5') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.018, 8, 48),
      new THREE.MeshStandardMaterial({ color: '#f2c75a', metalness: 0.85, roughness: 0.25, emissive: '#ffcf6a', emissiveIntensity: 0.6 }));
    ring.position.y = 0.42; ring.rotation.x = Math.PI / 2.4;
    ring.userData.spin = 1; ring.userData.spinAxis = 'z';
    root.add(ring);
  }
  return applyEnhancements(root, { rarity, plus }, ENH_META[kind] || ENH_META.sword) || root;
}
