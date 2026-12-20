// 新版 3D Boss（Hunyuan3D 轉檔＋概念圖投影上色）。改為按需載入（進該關卡或營地雕像台有擺放才抓）；
// 下載好之前或沒有 3D 檔的 Boss 仍用程式方塊模型，攻擊判定完全不變，只換外觀。
import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js?v=20261220o';

export const BOSS3D_LIST = [
  'iceWolf', 'frostColossus', 'slimeKing', 'grassKing', 'beeCaptain', 'treeGuard', 'queenTree', 'general', 'skMage', 'darkLord',
  'rockScorpion', 'hourglassLord', 'snowman', 'twinSun', 'twinMoon', 'dragon',
];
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
  const p = loader.loadAsync(`assets/bosses/boss_${id}.glb?v=20261220o`).then(g => {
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

// 三頭炎龍專屬程式火焰／鼻煙特效（疊在 3D 翅膀邊緣、尾尖、中口火苗、左右頭鼻煙）＋噴火口掛點
function attachDragonExtras(inner, nodes) {
  const fx = [];
  const flameMatOut = new THREE.MeshBasicMaterial({ color: '#ff5a18', transparent: true, opacity: 0.78, depthWrite: false, blending: THREE.AdditiveBlending });
  const flameMatIn = new THREE.MeshBasicMaterial({ color: '#ffe46a', transparent: true, opacity: 0.88, depthWrite: false, blending: THREE.AdditiveBlending });
  const smokeMat = new THREE.MeshBasicMaterial({ color: '#e6ecf5', transparent: true, opacity: 0.42, depthWrite: false });
  const coneGeo = new THREE.ConeGeometry(0.11, 0.34, 7);
  const innerGeo = new THREE.ConeGeometry(0.065, 0.22, 6);
  const puffGeo = new THREE.SphereGeometry(0.075, 7, 6);

  const addFlame = (parent, pos, scale = 1, rotZ = 0, phase = 0) => {
    if (!parent) return;
    const grp = new THREE.Group();
    grp.position.copy(pos);
    grp.rotation.z = rotZ;
    grp.scale.setScalar(scale);
    const out = new THREE.Mesh(coneGeo, flameMatOut); out.position.y = 0.14;
    const inn = new THREE.Mesh(innerGeo, flameMatIn); inn.position.y = 0.10;
    grp.add(out, inn);
    parent.add(grp);
    fx.push({ kind: 'flame', obj: grp, baseScale: scale, phase });
  };
  const addSmoke = (parent, pos, phase = 0) => {
    if (!parent) return;
    const m = new THREE.Mesh(puffGeo, smokeMat);
    m.position.copy(pos);
    parent.add(m);
    fx.push({ kind: 'smoke', obj: m, basePos: pos.clone(), phase });
  };

  // 為三個頭建立噴火口 anchor（mouthL / mouthM / mouthR），讓 game.js 噴火／掃射對準真龍嘴
  const headAnchors = [
    ['head_l', 'mouthL', 'smoke'],
    ['head_c', 'mouthM', 'flame'],
    ['head_r', 'mouthR', 'smoke'],
  ];
  for (let i = 0; i < headAnchors.length; i++) {
    const [hk, mk, fxKind] = headAnchors[i];
    const hn = nodes[hk];
    if (!hn) continue;
    inner.updateMatrixWorld(true);
    const hb = new THREE.Box3().setFromObject(hn);
    const wCenter = hb.getCenter(new THREE.Vector3());
    const wSize = hb.getSize(new THREE.Vector3());
    // 嘴巴位置：頭框前方偏下（世界座標轉回該 head 節點本地座標）
    const wMouth = new THREE.Vector3(wCenter.x, wCenter.y - wSize.y * 0.14, hb.max.z + wSize.z * 0.04);
    const lMouth = hn.worldToLocal(wMouth.clone());
    const anchor = new THREE.Object3D();
    anchor.name = mk;
    anchor.position.copy(lMouth);
    hn.add(anchor);
    if (fxKind === 'flame') {
      addFlame(hn, lMouth.clone().add(new THREE.Vector3(0, 0.02, 0.04)), 1.05, 0.2, 0.5);
    } else {
      addSmoke(hn, lMouth.clone().add(new THREE.Vector3(i === 0 ? -0.08 : 0.08, 0.08, 0.04)), i * 2.1);
    }
  }

  // 尾巴尖端火焰
  if (nodes.tail) {
    inner.updateMatrixWorld(true);
    const tb = new THREE.Box3().setFromObject(nodes.tail);
    const wTip = new THREE.Vector3(tb.max.x * 0.85, tb.max.y * 0.88, tb.min.z + (tb.max.z - tb.min.z) * 0.25);
    addFlame(nodes.tail, nodes.tail.worldToLocal(wTip), 1.35, -0.25, 1.3);
  }
  // 雙翼邊緣火苗
  for (const [wk, side] of [['wing_l', -1], ['wing_r', 1]]) {
    const wn = nodes[wk];
    if (!wn) continue;
    inner.updateMatrixWorld(true);
    const wb = new THREE.Box3().setFromObject(wn);
    const wTip = new THREE.Vector3(side < 0 ? wb.min.x : wb.max.x, wb.max.y - (wb.max.y - wb.min.y) * 0.12, (wb.min.z + wb.max.z) * 0.5);
    addFlame(wn, wn.worldToLocal(wTip), 1.0, side * -0.3, side > 0 ? 2.4 : 3.7);
  }
  return fx;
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
  const dragonFx = id === 'dragon' ? attachDragonExtras(inner, nodes) : null;
  g.userData.boss3d = { id, nodes, rest: Object.fromEntries(Object.entries(nodes).map(([k, o]) => [k, o.rotation.clone()])), dragonFx };
  return g;
}

// 部位動作：依節點名稱通用處理（四腳、雙臂、頭／三頭星龍、尾、翅膀、雙鉗、法杖、身體）；攻擊時加大
export function animBoss3d(model, t, moving, attacking, lockHeadYaw = false) {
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
  if (!lockHeadYaw) set('head_l', 'y', Math.sin(t * 3.4 + 0.5) * 0.16);
  set('head_l', 'x', (attacking ? -0.20 : 0.04) + Math.sin(t * 4.8) * 0.07);
  set('head_c', 'x', attacking ? -0.32 + Math.sin(t * 9.0) * 0.10 : Math.sin(t * 2.1) * 0.07);
  set('head_c', 'y', Math.sin(t * 1.4) * 0.10);
  set('head_r', 'x', (attacking ? -0.10 : 0.12) + Math.sin(t * 1.2 + 1.8) * 0.09);
  if (!lockHeadYaw) set('head_r', 'z', Math.sin(t * 0.9 + 0.9) * 0.08);
  const fl = Math.sin(t * (attacking ? 16 : 12)) * (attacking ? 0.56 : 0.44);
  set('wing_l', 'z', fl); set('wing_r', 'z', -fl);
  if (N.body) { const b = 1 + Math.sin(t * 2.4) * 0.03 + (attacking ? 0.06 : 0); N.body.scale.set(b, 1 / Math.sqrt(b), b); }
  if (u.dragonFx) {
    for (const fx of u.dragonFx) {
      if (fx.kind === 'flame') {
        const s = fx.baseScale * ((attacking ? 1.25 : 0.95) + Math.sin(t * 14 + fx.phase) * 0.22);
        fx.obj.scale.set(s * 0.9, s * (1.05 + Math.cos(t * 18 + fx.phase) * 0.2), s * 0.9);
      } else if (fx.kind === 'smoke') {
        const cyc = ((t * 0.85 + fx.phase) % 1 + 1) % 1;
        fx.obj.position.set(fx.basePos.x, fx.basePos.y + cyc * 0.32, fx.basePos.z + cyc * 0.08);
        fx.obj.scale.setScalar(0.55 + cyc * 0.95);
        fx.obj.visible = cyc < 0.88;
      }
    }
  }
}

// 依星級換色但保留貼圖細節：在貼圖取色後做色相旋轉＋飽和度＋亮度（YIQ），不會整隻變成單一顏色
export function hueShiftModel(model, hue = 0, sat = 1, lum = 1) {
  model.traverse(o => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const out = mats.map(m0 => {
      if (m0.blending === THREE.AdditiveBlending) return m0;
      const m = m0.clone();
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uHue = { value: hue * Math.PI * 2 }; sh.uniforms.uSat = { value: sat }; sh.uniforms.uLum = { value: lum };
        sh.fragmentShader = 'uniform float uHue; uniform float uSat; uniform float uLum;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  {
    vec3 c = diffuseColor.rgb;
    float Y = dot(c, vec3(0.299, 0.587, 0.114));
    float I = dot(c, vec3(0.596, -0.274, -0.322));
    float Q = dot(c, vec3(0.211, -0.523, 0.312));
    float ch = length(vec2(I, Q)) * uSat, a = atan(Q, I) + uHue;
    I = ch * cos(a); Q = ch * sin(a); Y *= uLum;
    diffuseColor.rgb = clamp(vec3(Y + 0.956 * I + 0.621 * Q, Y - 0.272 * I - 0.647 * Q, Y - 1.106 * I + 1.703 * Q), 0.0, 1.0);
  }`);
      };
      m.customProgramCacheKey = () => `hue${hue}_${sat}_${lum}`;
      return m;
    });
    o.material = Array.isArray(o.material) ? out : out[0];
  });
}
