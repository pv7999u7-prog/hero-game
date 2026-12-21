// 新版 3D 寵物夥伴（Hunyuan3D 轉檔＋概念圖投影上色），按需下載；
// 還沒下載好或沒有 3D 檔時回傳 null，由呼叫端先用程式寵物頂著，下載完自動無縫替換。
import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js?v=20261221g';

const cache = new Map();     // petId -> gltf.scene
const loading = new Map();   // petId -> Promise<Group|null>
const loader = new GLTFLoader();
let META = null;

const metaP = fetch('assets/pets/meta.json?v=20261221g')
  .then(r => (r.ok ? r.json() : null))
  .then(m => { META = m; return m; })
  .catch(() => null);

// 預設極簡動畫（若日後新增模型但 meta 僅提供部分欄位時的安全退路）
const FALLBACK_ANIM = {
  idle: { emissiveIntensity: 1.0, root: { bobY: 0.03, bobFreq: 2.4, pitchX: 0, rollZ: 0.02, scaleBreath: 0.02 }, parts: {} },
  move: { emissiveIntensity: 1.1, root: { bobY: 0.08, bobFreq: 5.0, pitchX: 0.10, rollZ: 0.05, scaleBreath: 0.02 }, parts: {} },
  cast: { emissiveIntensity: 1.8, root: { bobY: 0.08, bobFreq: 6.0, pitchX: 0.22, rollZ: 0, scaleBreath: 0.04 }, parts: {} },
};

export function hasPet3dMeta(petId) {
  return Boolean(META && META[`pet_${petId}`]);
}

export function isPet3dReady(petId) {
  return cache.has(petId) && hasPet3dMeta(petId);
}

export function preloadPet3d(petId) {
  if (!petId) return Promise.resolve(null);
  if (cache.has(petId)) return Promise.resolve(cache.get(petId));
  if (!loading.has(petId)) {
    const p = metaP.then(m => {
      if (!m || !m[`pet_${petId}`]) return null;
      return loader.loadAsync(`assets/pets/pet_${petId}.glb?v=20261221g`).then(g => {
        if (petId === 'stardrake') tuckLegs(g.scene);
        cache.set(petId, g.scene);
        return g.scene;
      }).catch(() => null);
    });
    loading.set(petId, p);
  }
  return loading.get(petId);
}

// 星龍寵物：模型是站姿、腳跟身體連在一起，飛行時把腳往後折、貼在肚子下面（像鳥收腳）
const LEG_TOP = 0.135, LEG_ANG = 1.15;   // 腳根高度、往後折的角度（弧度）
function tuckLegs(root) {
  const body = root.getObjectByName('body');
  const mesh = body && (body.isMesh ? body : body.children.find(c => c.isMesh));
  if (!mesh) return;
  const pos = mesh.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y >= LEG_TOP) continue;
    const d = LEG_TOP - y, w = Math.min(1, d / 0.04);   // 靠近腳根慢慢過渡，不會折出尖角
    const a = LEG_ANG * w, ny = LEG_TOP - d * Math.cos(a), nz = pos.getZ(i) - d * Math.sin(a);
    pos.setY(i, ny); pos.setZ(i, nz);
  }
  pos.needsUpdate = true; mesh.geometry.computeVertexNormals(); mesh.geometry.computeBoundingSphere();
}

// 3D 寵物整體大小（使用者 2026-12-18：縮小 10%）
export const PET3D_SCALE = 0.9;

// 建立一隻 3D 寵物實例，回傳 { animRoot, parts, update, isFlying, meta }；未載入完成則回傳 null
export function buildPet3d(petId, { addMat = null } = {}) {
  const src = cache.get(petId);
  const meta = META && META[`pet_${petId}`];
  if (!src || !meta) return null;

  const animRoot = new THREE.Group();
  animRoot.name = `pet3d_${petId}`;
  const inner = src.clone(true);

  const isFlying = meta.locomotion === 'flying';
  const height = (meta.size && meta.size[1]) || 0.72;
  // 飛行型 3D 模型原點在底部 (y=0)，往下移半高讓中心與程式飛行寵物／護盾光環一致；地面型腳貼 y=0
  const baseYOffset = isFlying ? -height * 0.48 : 0;
  inner.scale.setScalar(PET3D_SCALE);
  inner.position.y = baseYOffset * PET3D_SCALE;
  animRoot.add(inner);

  const emMats = [];
  const allMats = [];
  inner.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.userData.glb = true;
    const mat = o.material.clone();
    o.material = mat;
    allMats.push(mat);
    if (mat.emissiveMap) {
      mat.emissive = new THREE.Color(0xffffff);
      emMats.push(mat);
    }
  });

  // 收集可動節點（預先展成陣列，每幀零配置）
  const nodeNames = Array.isArray(meta.nodes) ? meta.nodes : Object.keys(meta.nodes || {});
  const nodeList = [];
  const seen = new Set();
  const anims = meta.animations || FALLBACK_ANIM;
  for (const nm of nodeNames) {
    if (!nm || nm === 'body' || seen.has(nm)) continue;
    const obj = inner.getObjectByName(nm);
    if (obj) {
      seen.add(nm);
      nodeList.push({ name: nm, node: obj, spin: 0 });
    }
  }
  // 確保 animations.parts 裡有提到的節點也能被驅動
  for (const stKey of ['idle', 'move', 'cast']) {
    const pMap = anims[stKey] && anims[stKey].parts;
    if (!pMap) continue;
    for (const nm of Object.keys(pMap)) {
      if (!nm || nm === 'body' || seen.has(nm)) continue;
      const obj = inner.getObjectByName(nm);
      if (obj) {
        seen.add(nm);
        nodeList.push({ name: nm, node: obj, spin: 0 });
      }
    }
  }

  // 與程式寵物共用的 parts 介面（保留 gearegg 的護盾就緒光環）
  const parts = {
    leftWing: null, rightWing: null, legs: [], tail: null,
    haloRing: null, orbs: [], glow: null, shieldRing: null, head: null,
  };
  if (petId === 'gearegg' && typeof addMat === 'function') {
    const shieldRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.018, 6, 24),
      addMat('#7cf7ea', 0.85)
    );
    shieldRing.rotation.x = Math.PI / 2;
    shieldRing.visible = false;
    animRoot.add(shieldRing);
    parts.shieldRing = shieldRing;
  }

  const hasGlow = Boolean(meta.hasGlow && emMats.length > 0);
  const castGlowCol = new THREE.Color(petId === 'cloudpuff' ? '#ffd6ec' : '#ffffff');
  let curEmI = (anims.idle && anims.idle.emissiveIntensity) || 1.0;
  let curCastGlow = 0;
  let curY = 0, curPitch = 0, curRoll = 0;

  function update(t, dt, mode = 'idle', castPhase = 0) {
    const st = anims[mode] || anims.idle || FALLBACK_ANIM.idle;
    const r = st.root || FALLBACK_ANIM.idle.root;
    const freq = r.bobFreq || 2.5;
    const kLerp = dt > 0 ? Math.min(1, dt * 11) : 1;

    // 1. 整體上下呼吸／跳躍與施法小跳
    let targetY = 0;
    if (r.hopY) targetY = Math.abs(Math.sin(t * freq * 0.5)) * r.hopY;
    else if (r.bobY) targetY = Math.sin(t * freq) * r.bobY;
    const castArc = castPhase > 0 && castPhase < 1 ? Math.sin(castPhase * Math.PI) : 0;
    targetY += castArc * (isFlying ? 0.14 : 0.20);
    curY += (targetY - curY) * kLerp;
    animRoot.position.y = curY;

    const targetPitch = r.pitchX || 0;
    const targetRoll = r.rollZ ? Math.sin(t * freq) * r.rollZ : 0;
    curPitch += (targetPitch - curPitch) * kLerp;
    curRoll += (targetRoll - curRoll) * kLerp;
    animRoot.rotation.x = curPitch;
    animRoot.rotation.z = curRoll;

    const sb = r.scaleBreath || 0;
    const s = Math.max(0.75, 1 + Math.sin(t * freq) * sb + castArc * 0.08);
    const inv = 1 / Math.sqrt(s);
    animRoot.scale.set(inv, s, inv);

    // 2. 各分件節點動作（翅膀、頭、尾巴、四肢、腳掌、陀螺環、天線）
    const pMap = st.parts;
    for (let i = 0; i < nodeList.length; i++) {
      const item = nodeList[i];
      const spec = pMap && pMap[item.name];
      const nd = item.node;
      let tx = 0, ty = 0, tz = 0;
      if (spec) {
        const pf = spec.freq || freq;
        const ph = spec.phase || 0;
        const w = Math.sin(t * pf + ph);
        if (spec.rotX) tx = spec.rotX[0] + w * spec.rotX[1];
        if (spec.rotY) ty = spec.rotY[0] + w * spec.rotY[1];
        if (spec.rotZ) tz = spec.rotZ[0] + w * spec.rotZ[1];
      }
      nd.rotation.x += (tx - nd.rotation.x) * kLerp;
      nd.rotation.z += (tz - nd.rotation.z) * kLerp;
      if (spec && spec.spinY) {
        item.spin += spec.spinY * dt;
        nd.rotation.y = item.spin;
      } else {
        nd.rotation.y += (ty - nd.rotation.y) * kLerp;
      }
    }

    // 3. 發光強度（含施法亮光；無 emissiveMap 的雲朵綿羊施法時微暖白發光）
    if (hasGlow) {
      const targetEm = (st.emissiveIntensity ?? 1.0) + castArc * 0.65;
      curEmI += (targetEm - curEmI) * kLerp;
      for (let i = 0; i < emMats.length; i++) emMats[i].emissiveIntensity = curEmI;
    } else if (allMats.length) {
      const targetG = castArc * 0.34;
      if (Math.abs(targetG - curCastGlow) > 0.002 || targetG > 0) {
        curCastGlow += (targetG - curCastGlow) * kLerp;
        for (let i = 0; i < allMats.length; i++) {
          allMats[i].emissive.copy(castGlowCol);
          allMats[i].emissiveIntensity = curCastGlow;
        }
      }
    }
  }

  // 初始化首幀姿態
  update(0, 1, 'idle', 0);
  return { animRoot, parts, update, isFlying, meta };
}
