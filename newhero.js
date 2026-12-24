// 星光勇者 · 新版 3D 英雄模型模組（劍士／法師共用 ES module）
// 沿用 KayKit 41 骨骨架與既有 AnimationClip，支援 weapons.js 武器掛點、progress.js 髮色切換、
// 以及依章節（set 1～5）與稀有度（rarity 0～3）即時換色與周圍發光特效（applyArmorLook / updateArmorFx）
import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js?v=20261224u';
import * as SkeletonUtils from './lib/SkeletonUtils.js';
import * as P from './progress.js?v=20261224u';
import { buildSword, buildShield, buildStaff, buildBook, WEAPON_FIT, BOOK_FLOAT_CH, isFloatingBook, animateWeapon, tickGlint } from './weapons.js?v=20261224u';
import * as W3D from './weapons3d.js?v=20261224u';

// 女生角色（女劍士／女法師）3D 模型就緒開關：待 knightgirl_rigged.glb 與 magegirl_rigged.glb 轉檔烘焙驗證完成後設為 true 即可全面啟用
export const FEMALE_HERO_READY = true;

export function resolveHeroKey(cls = 'knight', gender = 'male', allowUnready = false) {
  const c = cls === 'mage' || cls === 'magegirl' ? 'mage' : 'knight';
  if ((cls === 'knightgirl' || cls === 'magegirl' || gender === 'female') && (FEMALE_HERO_READY || allowUnready)) {
    return c === 'mage' ? 'magegirl' : 'knightgirl';
  }
  return c;
}

const DEFAULT_MODEL_URL              = new URL('./assets/hero/knight_rigged.glb', import.meta.url).href;
const DEFAULT_MASK_URL               = new URL('./assets/hero/knight_hairmask.png?v=20261224u', import.meta.url).href;
const DEFAULT_MAGE_MODEL_URL         = new URL('./assets/hero/mage_rigged.glb', import.meta.url).href;
const DEFAULT_MAGE_MASK_URL          = new URL('./assets/hero/mage_hairmask.png?v=20261224u', import.meta.url).href;
const DEFAULT_MAGE_BROW_MASK_URL     = new URL('./assets/hero/mage_browmask.png?v=20261224u', import.meta.url).href;
const DEFAULT_KNIGHTGIRL_MODEL_URL   = new URL('./assets/hero/knightgirl_rigged.glb?v=20261224u', import.meta.url).href;
const DEFAULT_KNIGHTGIRL_MASK_URL    = new URL('./assets/hero/knightgirl_hairmask.png?v=20261224u', import.meta.url).href;
const DEFAULT_KNIGHTGIRL_BROW_URL    = new URL('./assets/hero/knightgirl_browmask.png?v=20261224u', import.meta.url).href;
const DEFAULT_MAGEGIRL_MODEL_URL     = new URL('./assets/hero/magegirl_rigged.glb?v=20261224u', import.meta.url).href;
const DEFAULT_MAGEGIRL_MASK_URL      = new URL('./assets/hero/magegirl_hairmask.png?v=20261224u', import.meta.url).href;
const DEFAULT_MAGEGIRL_BROW_URL      = new URL('./assets/hero/magegirl_browmask.png?v=20261224u', import.meta.url).href;

// 盔甲／法袍分區遮罩路徑（載入後於前端合併為單張 RGBA Texture，Shader 只採樣一次，對 iPad 最友善）
export const ARMOR_MASK_URLS = {
  knight: {
    armor: new URL('./assets/hero/knight_armormask.png?v=20261224u', import.meta.url).href,
    trim:  new URL('./assets/hero/knight_trimmask.png?v=20261224u', import.meta.url).href,
    cloth: new URL('./assets/hero/knight_clothmask.png?v=20261224u', import.meta.url).href,
    gem:   new URL('./assets/hero/knight_gemmask.png?v=20261224u', import.meta.url).href,
  },
  mage: {
    armor: new URL('./assets/hero/mage_robemask.png?v=20261224u', import.meta.url).href,
    trim:  new URL('./assets/hero/mage_trimmask.png?v=20261224u', import.meta.url).href,
    cloth: new URL('./assets/hero/mage_innermask.png?v=20261224u', import.meta.url).href,
    gem:   new URL('./assets/hero/mage_gemmask.png?v=20261224u', import.meta.url).href,
  },
  knightgirl: {
    armor: new URL('./assets/hero/knightgirl_armormask.png?v=20261224u', import.meta.url).href,
    trim:  new URL('./assets/hero/knightgirl_trimmask.png?v=20261224u', import.meta.url).href,
    cloth: new URL('./assets/hero/knightgirl_clothmask.png?v=20261224u', import.meta.url).href,
    gem:   new URL('./assets/hero/knightgirl_gemmask.png?v=20261224u', import.meta.url).href,
  },
  magegirl: {
    armor: new URL('./assets/hero/magegirl_robemask.png?v=20261224u', import.meta.url).href,
    trim:  new URL('./assets/hero/magegirl_trimmask.png?v=20261224u', import.meta.url).href,
    cloth: new URL('./assets/hero/magegirl_innermask.png?v=20261224u', import.meta.url).href,
    gem:   new URL('./assets/hero/magegirl_gemmask.png?v=20261224u', import.meta.url).href,
  },
};

// 5 章節主題配色（對應 progress.js CHAPTER_NAMES / SET_NAME，每章色相與明暗對比鮮明、一眼可辨）
// armor = 劍士板甲 / 法師主法袍；trim = 金邊滾邊；cloth = 劍士前襬布料 / 法師白內袍；gem = 胸前星形寶石
export const ARMOR_THEMES = {
  knight: {
    1: {
      name: '微光草原', setName: '見習鎧甲', swatch: '#5aa878',
      armor: ['#2f4a3f', '#608c75', '#c0dec8'],   // 銅綠／青銅甲
      trim:  ['#6e4c1d', '#cf9c46', '#ffebb0'],   // 暖古銅金邊
      cloth: ['#216b3b', '#52cc72', '#b8f7c4'],   // 淺綠布
      gem:   ['#148a48', '#4ef28f', '#d8ffe8'],   // 翠綠寶石
      trimGlow: '#ffd478', gemGlow: '#5aff9e', fxMain: '#52e88a', fxAccent: '#ffe285',
    },
    2: {
      name: '糖霜森林', setName: '森林守衛鎧甲', swatch: '#ff4ca8',
      armor: ['#120e21', '#2b2048', '#6a5896'],   // 深紫黑甲（偏酷）
      trim:  ['#823c58', '#f08cb6', '#ffe6f2'],   // 玫瑰亮金邊
      cloth: ['#961458', '#ff3d9e', '#ffc4e5'],   // 霓虹粉布
      gem:   ['#b81878', '#ff5cc8', '#ffd9f5'],   // 霓虹粉紫寶石
      trimGlow: '#ff94cc', gemGlow: '#ff66cc', fxMain: '#ff52b8', fxAccent: '#ffd1f0',
    },
    3: {
      name: '晶鹽沙海', setName: '沙海鎧甲', swatch: '#e8a83e',
      armor: ['#6b4a1c', '#c99744', '#ffe399'],   // 沙金甲
      trim:  ['#8c520d', '#f7bd38', '#fff7ba'],   // 熾亮黃金邊
      cloth: ['#6e1d12', '#cc3e24', '#ff9675'],   // 赭紅布
      gem:   ['#b8440a', '#ff9129', '#ffe8a6'],   // 琥珀橙寶石
      trimGlow: '#ffcf5c', gemGlow: '#ff9d3b', fxMain: '#ff9b36', fxAccent: '#ffe88a',
    },
    4: {
      name: '雪絨高地', setName: '霜晶鎧甲', swatch: '#78d8ff',
      armor: ['#5f7896', '#c8dcf2', '#ffffff'],   // 冰銀白甲
      trim:  ['#617b9c', '#cde4ff', '#ffffff'],   // 冰銀霜金邊
      cloth: ['#126799', '#45c8ff', '#ccf4ff'],   // 冰藍布
      gem:   ['#0d84c2', '#5ce6ff', '#ebffff'],   // 冰晶青藍寶石
      trimGlow: '#a8ecff', gemGlow: '#66e8ff', fxMain: '#5cd8ff', fxAccent: '#e4f8ff',
    },
    5: {
      name: '星塵要塞', setName: '星耀鎧甲', swatch: '#7e5cff',
      armor: ['#121f4a', '#284794', '#7ca4f5'],   // 星夜深藍甲（最華麗，近概念圖）
      trim:  ['#8a5a0a', '#fac238', '#fff8bd'],   // 璀璨帝王金邊
      cloth: ['#3a1978', '#834ce0', '#dbbfff'],   // 星紫布
      gem:   ['#2478ff', '#78dcff', '#f2fbff'],   // 星輝藍紫寶石
      trimGlow: '#ffd866', gemGlow: '#7ae2ff', fxMain: '#9e70ff', fxAccent: '#ffd966',
    },
  },
  mage: {
    1: {
      name: '微光草原', setName: '見習法袍', swatch: '#49b870',
      armor: ['#1c5936', '#3ca362', '#9be8b4'],   // 草原翠綠法袍
      trim:  ['#754f1a', '#d9a84a', '#fff0b5'],   // 暖金滾邊
      cloth: ['#9cb5a0', '#ebf7ec', '#ffffff'],   // 淡奶綠白內袍
      gem:   ['#148a48', '#4ef28f', '#d8ffe8'],   // 翠綠寶石
      trimGlow: '#ffd678', gemGlow: '#5aff9e', fxMain: '#52e88a', fxAccent: '#ffe285',
    },
    2: {
      name: '糖霜森林', setName: '森林守衛法袍', swatch: '#ff4ca8',
      armor: ['#180e2b', '#3b1c5e', '#864bb8'],   // 深紫黑莓果法袍
      trim:  ['#8c3e5a', '#f592ba', '#ffe8f2'],   // 亮粉金滾邊
      cloth: ['#ab8ca4', '#fae3f2', '#fff7fc'],   // 柔粉白內袍
      gem:   ['#b81878', '#ff5cc8', '#ffd9f5'],   // 霓虹粉寶石
      trimGlow: '#ff96ce', gemGlow: '#ff66cc', fxMain: '#ff52b8', fxAccent: '#ffd1f0',
    },
    3: {
      name: '晶鹽沙海', setName: '沙海法袍', swatch: '#e66335',
      armor: ['#661910', '#c23a21', '#f58c69'],   // 赭紅日落法袍
      trim:  ['#8a520c', '#f5ba36', '#fff5b8'],   // 亮沙金滾邊
      cloth: ['#ad9574', '#f7ebd4', '#fffbf0'],   // 暖沙米白內袍
      gem:   ['#b8440a', '#ff9129', '#ffe8a6'],   // 琥珀金寶石
      trimGlow: '#ffcf5c', gemGlow: '#ff9d3b', fxMain: '#ff9b36', fxAccent: '#ffe88a',
    },
    4: {
      name: '雪絨高地', setName: '霜晶法袍', swatch: '#64ccff',
      armor: ['#18578a', '#48aae8', '#b8e8ff'],   // 冰晶藍法袍
      trim:  ['#617b9c', '#d0e6ff', '#ffffff'],   // 冰銀白金滾邊
      cloth: ['#9ab2cc', '#edf7ff', '#ffffff'],   // 純雪白內袍
      gem:   ['#0d84c2', '#5ce6ff', '#ebffff'],   // 冰晶青藍寶石
      trimGlow: '#a8ecff', gemGlow: '#66e8ff', fxMain: '#5cd8ff', fxAccent: '#e4f8ff',
    },
    5: {
      name: '星塵要塞', setName: '星耀法袍', swatch: '#8b5cff',
      armor: ['#23145c', '#5a36b8', '#b491ff'],   // 星夜紫藍法袍（近概念圖，最華麗）
      trim:  ['#8a5a0a', '#fac238', '#fff8bd'],   // 璀璨帝王金滾邊
      cloth: ['#9ca2c4', '#eef0ff', '#ffffff'],   // 星光銀白內袍
      gem:   ['#2484ff', '#78e0ff', '#f2ffff'],   // 星輝青藍寶石
      trimGlow: '#ffd866', gemGlow: '#7ae2ff', fxMain: '#a675ff', fxAccent: '#ffd966',
    },
  },
};

// 共用眉毛固定色設定（深黑偏咖啡色，保留筆觸明暗且不隨髮色變動；劍士／法師共用）
export const DEFAULT_BROW_COLOR   = '#3b2a22';
export const DEFAULT_BROW_PALETTE = ['#211612', '#3b2a22', '#564034'];

// 針對新劍士手掌比例與 KayKit 動畫校準的武器掛載參數（以 weapons.js WEAPON_FIT 與 Knight.glb handslot 原向為基準）
export const NEW_KNIGHT_GAME_SCALE = 1.48;   // 對齊遊戲內舊劍士（Knight+HeroHead）視覺高度（約 3.15）
export const NEW_KNIGHT_WEAPON_FIT = {
  sword: {
    bone: 'handslot.r',
    scale: WEAPON_FIT.sword.scale * 0.84,
    position: [0.02, 0.02, 0.02],
    rotation: [0.54, Math.PI, -0.56],
  },
  shield: {
    bone: 'handslot.l',
    scale: WEAPON_FIT.shield.scale * 0.80,
    position: [0.05, 0.02, 0.13],
    rotation: [-0.26, 0.12, -0.30],
  },
};

// 針對新法師手掌比例與 KayKit Mage 動畫校準的法杖與魔法書掛載參數（各動作皆不穿模、不擋臉）
export const NEW_MAGE_GAME_SCALE = 1.48;     // 對齊遊戲內舊法師（Mage+HeroHead）視覺高度（約 3.10）
export const NEW_MAGE_WEAPON_FIT = {
  staff: {
    bone: 'handslot.r',
    scale: WEAPON_FIT.staff.scale * 0.80,
    position: [0.03, 0.02, 0.04],
    rotation: [0.64, Math.PI, -0.60],
  },
  book: {
    bone: 'handslot.l',
    scale: WEAPON_FIT.book.scale * 0.90,
    position: [0.04, 0.02, 0.09],
    rotation: [-0.24, 1.08, -0.16],
  },
  // 第 4、5 章翻開的書：直接掛在角色 model（不隨手部揮動），漂浮於左前方胸口至肩膀高度
  bookFloat: {
    bone: null,
    scale: WEAPON_FIT.book.scale * 0.86,
    position: [0.76, 0.94, 0.36],
    rotation: [-0.52, -0.22, 0.04],
    bobAmp: 0.055,
    period: 2.6,
    swayX: 0.022,
    swayRoll: 0.072,
    swayYaw: 0.058,
    runOffset: [0.06, -0.04, -0.22],
    runRot: [0.10, 0.10, -0.06],
    castOffset: [-0.04, 0.05, 0.18],
    castRot: [-0.12, -0.10, 0],
  },
};
NEW_MAGE_WEAPON_FIT.bookOpen = NEW_MAGE_WEAPON_FIT.bookFloat;

// 法師左手（拿書）上臂側舉預覽參數：目標「上臂與身體側面自然垂下（-Y）之夾角（度）」；
// 使用者決定 55°（只左手，右手維持原本）；設 0 = 關閉；預覽可透過 model.userData.mageArmLRaiseDeg 或 window.__mageArmLRaiseDeg 覆寫
export const MAGE_ARM_L_RAISE_DEG = 55;
export const MAGE_ARM_L_LOWER_ADJ_DEG = [4, 46, -6]; // 抬起時微調前臂 lowerarm.l [rx, ry, rz]（度），讓拿書自然、書面朝前且跑步不擦衣

const _gltfCache = new Map();
const _maskCache = new Map();
const _packedArmorCache = new Map();
const _heroReadyCache = new Map();
const _heroPreloadPromise = new Map();
const _fxTexCache = new Map();
const _tmpPos = new THREE.Vector3();
const _armDir = new THREE.Vector3();
const _armQuat = new THREE.Quaternion();
const _armEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _AXIS_Z = new THREE.Vector3(0, 0, 1);

function normBoneName(name) {
  return (name || '').toLowerCase().replace(/\./g, '');
}

export function findBone(model, name) {
  const target = normBoneName(name);
  let found = null;
  model.traverse(o => {
    if (!found && normBoneName(o.name) === target) found = o;
  });
  return found;
}

function loadCachedGltf(url) {
  if (!_gltfCache.has(url)) {
    const loader = new GLTFLoader();
    _gltfCache.set(url, loader.loadAsync(url));
  }
  return _gltfCache.get(url);
}

function loadCachedMask(url) {
  if (!_maskCache.has(url)) {
    const texLoader = new THREE.TextureLoader();
    _maskCache.set(url, new Promise((resolve, reject) => {
      texLoader.load(
        url,
        tex => {
          tex.flipY = false;
          tex.colorSpace = THREE.NoColorSpace;
          tex.wrapS = THREE.ClampToEdgeWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          tex.needsUpdate = true;
          resolve(tex);
        },
        undefined,
        reject
      );
    }));
  }
  return _maskCache.get(url);
}

function loadImageElement(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

/**
 * 將某職業的 4 張單通道遮罩（armor/robe, trim, cloth/inner, gem）合併成單張 RGBA DataTexture
 * （無 premultiplied alpha 失真，Shader 僅需一次 texture2D 採樣）
 */
function loadPackedArmorMasks(cls) {
  const key = ARMOR_MASK_URLS[cls] ? cls : (cls === 'mage' ? 'mage' : 'knight');
  if (!_packedArmorCache.has(key)) {
    const urls = ARMOR_MASK_URLS[key];
    _packedArmorCache.set(key, Promise.all([
      loadImageElement(urls.armor),
      loadImageElement(urls.trim),
      loadImageElement(urls.cloth),
      loadImageElement(urls.gem),
    ]).then(([imgR, imgG, imgB, imgA]) => {
      const w = imgR.naturalWidth || imgR.width || 1024;
      const h = imgR.naturalHeight || imgR.height || 1024;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      const readChan = (img) => {
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        return ctx.getImageData(0, 0, w, h).data;
      };
      const dR = readChan(imgR);
      const dG = readChan(imgG);
      const dB = readChan(imgB);
      const dA = readChan(imgA);
      const out = new Uint8Array(w * h * 4);
      for (let i = 0; i < w * h * 4; i += 4) {
        out[i]     = dR[i];
        out[i + 1] = dG[i];
        out[i + 2] = dB[i];
        out[i + 3] = dA[i];
      }
      const tex = new THREE.DataTexture(out, w, h, THREE.RGBAFormat);
      tex.flipY = false;
      tex.premultiplyAlpha = false;
      tex.colorSpace = THREE.NoColorSpace;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.needsUpdate = true;
      return tex;
    }));
  }
  return _packedArmorCache.get(key);
}

function hexToSrgbVec3(hex) {
  const c = parseInt(hex.replace('#', ''), 16);
  return new THREE.Vector3(
    ((c >> 16) & 255) / 255,
    ((c >> 8) & 255) / 255,
    (c & 255) / 255
  );
}

function hexToLinearVec3(hex) {
  const v = hexToSrgbVec3(hex);
  v.set(Math.pow(v.x, 2.2), Math.pow(v.y, 2.2), Math.pow(v.z, 2.2));
  return v;
}

/**
 * 覆寫新劍士骨骼 updateMatrix()，讓 KayKit Knight 的原始 AnimationClip（每骨都帶 .position track）
 * 可以直接套用而不拉長四肢或位移關節，同時保留 root/hips 的跳動、蹲伏、衝刺、翻滾位移。
 */
export function patchKnightRig(model, rigMeta) {
  if (!model || !rigMeta || !rigMeta.kaykitRestT || !rigMeta.rigRestT) return model;
  const kayMap = new Map();
  const rigMap = new Map();
  for (const [k, v] of Object.entries(rigMeta.kaykitRestT)) kayMap.set(normBoneName(k), v);
  for (const [k, v] of Object.entries(rigMeta.rigRestT)) rigMap.set(normBoneName(k), v);

  // 位移縮放係數：root 與 hips 保留完整動畫位移；上肢/大腿保留微幅位移；其餘子骨鎖定骨長不脫臼
  const DELTA_SCALE = {
    root: 1.0,
    hips: 1.0,
    upperlegl: 0.45,
    upperlegr: 0.45,
    upperarml: 0.35,
    upperarmr: 0.35,
  };

  model.traverse(o => {
    if (!o.isBone) return;
    const key = normBoneName(o.name);
    const kt = kayMap.get(key);
    const rt = rigMap.get(key);
    if (!kt || !rt) return;

    const kayRest = new THREE.Vector3(kt[0], kt[1], kt[2]);
    const rigRest = new THREE.Vector3(rt[0], rt[1], rt[2]);
    const dScale = DELTA_SCALE[key] ?? 0.0;

    o.userData._nhKayRest = kayRest;
    o.userData._nhRigRest = rigRest;
    o.userData._nhDeltaScale = dScale;

    o.position.copy(kayRest);

    if (!o.userData._nhPatched) {
      o.userData._nhPatched = true;
      o.updateMatrix = function patchedNewKnightBoneUpdateMatrix() {
        const kr = this.userData._nhKayRest;
        const rr = this.userData._nhRigRest;
        const ds = this.userData._nhDeltaScale;
        if (ds === 0) {
          _tmpPos.copy(rr);
        } else {
          _tmpPos.copy(this.position).sub(kr).multiplyScalar(ds).add(rr);
        }
        this.matrix.compose(_tmpPos, this.quaternion, this.scale);
        this.matrixWorldNeedsUpdate = true;
      };
    }
    o.updateMatrix();
  });

  model.updateMatrixWorld(true);
  return model;
}

let _emptyMaskTex = null;
function getEmptyMaskTex() {
  if (!_emptyMaskTex) {
    const data = new Uint8Array([0, 0, 0, 0]);
    _emptyMaskTex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
    _emptyMaskTex.colorSpace = THREE.NoColorSpace;
    _emptyMaskTex.needsUpdate = true;
  }
  return _emptyMaskTex;
}

function resolveBrowPalette(colorOrPalette = DEFAULT_BROW_PALETTE) {
  if (Array.isArray(colorOrPalette) && colorOrPalette.length >= 3) {
    return colorOrPalette.slice(0, 3).map(hexToSrgbVec3);
  }
  const mid = hexToSrgbVec3(typeof colorOrPalette === 'string' ? colorOrPalette : DEFAULT_BROW_COLOR);
  const dark = mid.clone().multiplyScalar(0.56);
  const light = mid.clone().lerp(new THREE.Vector3(1, 0.92, 0.86), 0.14).min(new THREE.Vector3(1, 1, 1));
  return [dark, mid, light];
}

/**
 * 掛載共用英雄 Shader 到 MeshStandardMaterial（劍士／法師共用）：
 * - 髮色遮罩（uHairMask）與固定深咖啡眉毛遮罩（uBrowMask），彼此獨立互不干擾
 * - 盔甲／法袍 RGBA 合併遮罩（uArmorMasks: R=板甲/法袍, G=金邊, B=布料/內袍, A=胸前星形寶石）
 * - 稀有度 PBR 光澤提高（roughness/metalness + 柔和菲涅爾金屬反光）、金邊呼吸發光、寶石發光、傳說金邊 UV 掃光
 */
export function setupHeroHairShader(mat, hairMaskTex, opts = {}) {
  const hasBrowMask = Boolean(opts.browMaskTex);
  const browMaskTex = opts.browMaskTex || getEmptyMaskTex();
  const armorMasksTex = opts.armorMasksTex || getEmptyMaskTex();
  const isMage = opts.cls === 'mage';
  const [bDark, bMid, bLight] = resolveBrowPalette(opts.browColor || DEFAULT_BROW_PALETTE);
  const hairLumRange = opts.hairLumRange || [0.22, 0.86];
  const hairGamma    = opts.hairGamma ?? 1.0;
  const browLumRange = opts.browLumRange || [0.25, 0.53];

  const armorLum = opts.armorLumRange || (isMage ? [0.22, 0.72] : [0.24, 0.88]);
  const trimLum  = opts.trimLumRange  || [0.26, 0.88];
  const clothLum = opts.clothLumRange || (isMage ? [0.46, 0.96] : [0.22, 0.74]);
  const gemLum   = opts.gemLumRange   || [0.42, 0.92];

  const uniforms = {
    // Hair & Brow
    uHairMask:       { value: hairMaskTex || getEmptyMaskTex() },
    uHairDark:       { value: hexToSrgbVec3('#1c4f9c') },
    uHairMid:        { value: hexToSrgbVec3('#4ea2f2') },
    uHairLight:      { value: hexToSrgbVec3('#bfe4ff') },
    uHairEnable:     { value: 0.0 },
    uHairLumRange:   { value: new THREE.Vector2(hairLumRange[0], hairLumRange[1]) },
    uHairGamma:      { value: hairGamma },
    uBrowMask:       { value: browMaskTex },
    uBrowDark:       { value: bDark },
    uBrowMid:        { value: bMid },
    uBrowLight:      { value: bLight },
    uBrowEnable:     { value: hasBrowMask ? 1.0 : 0.0 },
    uBrowLumRange:   { value: new THREE.Vector2(browLumRange[0], browLumRange[1]) },
    // Armor / Robe recolor (4 channels in 1 RGBA texture)
    uArmorMasks:     { value: armorMasksTex },
    uArmorEnable:    { value: 0.0 },
    uArmorDark:      { value: hexToSrgbVec3('#223355') },
    uArmorMid:       { value: hexToSrgbVec3('#5577aa') },
    uArmorLight:     { value: hexToSrgbVec3('#ccddff') },
    uArmorLumRange:  { value: new THREE.Vector2(armorLum[0], armorLum[1]) },
    uTrimDark:       { value: hexToSrgbVec3('#8a5a0a') },
    uTrimMid:        { value: hexToSrgbVec3('#f7be38') },
    uTrimLight:      { value: hexToSrgbVec3('#fff6b8') },
    uTrimLumRange:   { value: new THREE.Vector2(trimLum[0], trimLum[1]) },
    uClothDark:      { value: hexToSrgbVec3('#224488') },
    uClothMid:       { value: hexToSrgbVec3('#4488cc') },
    uClothLight:     { value: hexToSrgbVec3('#bbeeff') },
    uClothLumRange:  { value: new THREE.Vector2(clothLum[0], clothLum[1]) },
    uGemDark:        { value: hexToSrgbVec3('#2078cc') },
    uGemMid:         { value: hexToSrgbVec3('#66d8ff') },
    uGemLight:       { value: hexToSrgbVec3('#eeffff') },
    uGemLumRange:    { value: new THREE.Vector2(gemLum[0], gemLum[1]) },
    // Rarity PBR sheen, glow & UV flow shimmer
    uTime:           { value: 0.0 },
    uArmorSheenMul:  { value: isMage ? 0.30 : 1.0 }, // 劍士金屬板甲強光澤；法師主法袍柔緞面、金邊強光澤
    uSheen:          { value: 0.0 },
    uSheenGlow:      { value: 1.0 },
    uDiamond:        { value: 0.0 },  // 強化 +10～+12：水晶鑽石質感（整件更亮＋彩虹折射＋銳利高光）  // 強化 +7 以上的反光亮度倍率  // 0..1 稀有度金屬光澤度
    uTrimGlow:       { value: 0.0 },  // 稀有/傳說金邊呼吸發光強度
    uTrimFlow:       { value: 0.0 },  // 傳說金邊沿 UV 掃光強度
    uGemGlow:        { value: 0.0 },  // 精良/稀有/傳說胸前寶石發光強度
    uTrimGlowCol:    { value: hexToLinearVec3('#ffd866') },
    uGemGlowCol:     { value: hexToLinearVec3('#78e0ff') },
    uArmorSheenCol:  { value: hexToLinearVec3('#99c2ff') },
  };
  mat.metalness = 0.0;
  mat.roughness = 0.80;
  mat.userData.hairUniforms = uniforms;
  mat.userData.armorUniforms = uniforms;
  mat.customProgramCacheKey = () => 'newhero-hair-armor-v5';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_pars_fragment>',
        `#include <map_pars_fragment>
        uniform sampler2D uHairMask;
        uniform vec3 uHairDark;
        uniform vec3 uHairMid;
        uniform vec3 uHairLight;
        uniform float uHairEnable;
        uniform vec2 uHairLumRange;
        uniform float uHairGamma;
        uniform sampler2D uBrowMask;
        uniform vec3 uBrowDark;
        uniform vec3 uBrowMid;
        uniform vec3 uBrowLight;
        uniform float uBrowEnable;
        uniform vec2 uBrowLumRange;
        uniform sampler2D uArmorMasks;
        uniform float uArmorEnable;
        uniform vec3 uArmorDark;
        uniform vec3 uArmorMid;
        uniform vec3 uArmorLight;
        uniform vec2 uArmorLumRange;
        uniform vec3 uTrimDark;
        uniform vec3 uTrimMid;
        uniform vec3 uTrimLight;
        uniform vec2 uTrimLumRange;
        uniform vec3 uClothDark;
        uniform vec3 uClothMid;
        uniform vec3 uClothLight;
        uniform vec2 uClothLumRange;
        uniform vec3 uGemDark;
        uniform vec3 uGemMid;
        uniform vec3 uGemLight;
        uniform vec2 uGemLumRange;
        uniform float uTime;
        uniform float uArmorSheenMul;
        uniform float uSheen;
        uniform float uSheenGlow;
        uniform float uDiamond;
        uniform float uTrimGlow;
        uniform float uTrimFlow;
        uniform float uGemGlow;
        uniform vec3 uTrimGlowCol;
        uniform vec3 uGemGlowCol;
        uniform vec3 uArmorSheenCol;

        vec3 nhRemap3(float lum, vec2 lumRng, vec3 cDark, vec3 cMid, vec3 cLight, float gamma) {
          float span = max(lumRng.y - lumRng.x, 0.05);
          float t = pow(clamp((lum - lumRng.x) / span, 0.0, 1.0), gamma);
          vec3 srgb = t < 0.5
            ? mix(cDark, cMid, t * 2.0)
            : mix(cMid, cLight, (t - 0.5) * 2.0);
          return pow(max(srgb, vec3(0.0)), vec3(2.2));
        }`
      )
      .replace(
        '#include <map_fragment>',
        `vec4 _nhArmorMasks = vec4(0.0);
        float _nhHairMask = 0.0;
        float _nhBrowMask = 0.0;
        #ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D( map, vMapUv );
          #ifdef DECODE_VIDEO_TEXTURE
            sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
          #endif
          vec3 _nhOrigSrgb = pow(max(sampledDiffuseColor.rgb, vec3(0.0001)), vec3(1.0 / 2.2));
          float _nhOrigLum = dot(_nhOrigSrgb, vec3(0.299, 0.587, 0.114));
          float bMask = (uBrowEnable > 0.5) ? texture2D( uBrowMask, vMapUv ).r : 0.0;
          float hMaskRaw = texture2D( uHairMask, vMapUv ).r;
          _nhHairMask = hMaskRaw;
          _nhBrowMask = bMask;
          float headProtect = 1.0 - max(bMask, hMaskRaw);

          if (uArmorEnable > 0.5) {
            _nhArmorMasks = texture2D( uArmorMasks, vMapUv ) * headProtect;
            if (_nhArmorMasks.r > 0.004) {
              vec3 cLin = nhRemap3(_nhOrigLum, uArmorLumRange, uArmorDark, uArmorMid, uArmorLight, 1.0);
              sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, cLin, _nhArmorMasks.r);
            }
            if (_nhArmorMasks.b > 0.004) {
              vec3 cLin = nhRemap3(_nhOrigLum, uClothLumRange, uClothDark, uClothMid, uClothLight, 1.0);
              sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, cLin, _nhArmorMasks.b);
            }
            if (_nhArmorMasks.g > 0.004) {
              vec3 cLin = nhRemap3(_nhOrigLum, uTrimLumRange, uTrimDark, uTrimMid, uTrimLight, 1.0);
              sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, cLin, _nhArmorMasks.g);
            }
            if (_nhArmorMasks.a > 0.004) {
              vec3 cLin = nhRemap3(_nhOrigLum, uGemLumRange, uGemDark, uGemMid, uGemLight, 1.0);
              sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, cLin, _nhArmorMasks.a);
            }
          }

          if (uHairEnable > 0.5) {
            float hMask = hMaskRaw * (1.0 - bMask);
            if (hMask > 0.004) {
              vec3 palLin = nhRemap3(_nhOrigLum, uHairLumRange, uHairDark, uHairMid, uHairLight, uHairGamma);
              sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, palLin, hMask);
            }
          }
          if (bMask > 0.004) {
            vec3 browLin = nhRemap3(_nhOrigLum, uBrowLumRange, uBrowDark, uBrowMid, uBrowLight, 1.0);
            sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, browLin, bMask);
          }
          diffuseColor *= sampledDiffuseColor;
        #endif`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        if (uSheen > 0.001) {
          float mShiny = clamp(_nhArmorMasks.r * uArmorSheenMul + _nhArmorMasks.g + _nhArmorMasks.a, 0.0, 1.0);
          float targetRough = mix(0.68, 0.16, uSheen);
          roughnessFactor = mix(roughnessFactor, targetRough, mShiny * uSheen);
          roughnessFactor = mix(roughnessFactor, 0.12, mShiny * uDiamond);
        }`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        if (uSheen > 0.001) {
          float mMet = clamp(_nhArmorMasks.r * uArmorSheenMul * 0.85 + _nhArmorMasks.g, 0.0, 1.0);
          float targetMet = mix(0.08, 0.36, uSheen);
          metalnessFactor = mix(metalnessFactor, targetMet, mMet * uSheen);
          metalnessFactor = mix(metalnessFactor, 0.55, mMet * uDiamond);
        }`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // 卡通柔和底亮：讓皮膚在遊戲實機燈光（含黃昏／星夜）下明亮紅潤不偏暗偏黃，淺髮不發灰
        {
          float _nhArmorCov = clamp(_nhArmorMasks.r + _nhArmorMasks.g + _nhArmorMasks.b + _nhArmorMasks.a, 0.0, 1.0);
          float _nhSkinMask = clamp((1.0 - _nhArmorCov) * (1.0 - _nhHairMask) * (1.0 - _nhBrowMask), 0.0, 1.0);
          float _nhBaseLift = mix(0.11, 0.25, _nhSkinMask) + _nhHairMask * 0.14;
          vec3 _nhLiftTint = mix(vec3(1.0), vec3(1.03, 0.99, 1.01), _nhSkinMask);
          totalEmissiveRadiance += diffuseColor.rgb * _nhLiftTint * _nhBaseLift;
        }
        if (uArmorEnable > 0.5) {
          // 1. 精良以上：金屬／金邊視角光澤微提亮（無 envMap 場景下也能清晰展現金屬鏡面質感）
          if (uSheen > 0.001) {
            float mSpec = clamp(_nhArmorMasks.r * uArmorSheenMul + _nhArmorMasks.g * 1.15, 0.0, 1.0);
            if (mSpec > 0.004) {
              vec3 vDir = normalize(vViewPosition);
              float ndv = clamp(abs(dot(normalize(normal), vDir)), 0.0, 1.0);
              float fres = pow(1.0 - ndv, 2.4);
              // 半向量高光點綴（固定斜上主光方向近似，強化精良甲的立體光澤）
              vec3 hDir = normalize(vDir + normalize(vec3(0.45, 0.78, 0.42)));
              float specHi = pow(clamp(dot(normalize(normal), hDir), 0.0, 1.0), mix(12.0, 28.0, uSheen));
              totalEmissiveRadiance += uArmorSheenCol * (mSpec * uSheen * (0.06 + fres * 0.22 + specHi * 0.38) * uSheenGlow);
              if (uDiamond > 0.001) {
                float mDia = clamp(_nhArmorMasks.r + _nhArmorMasks.g * 1.15, 0.0, 1.0);
                float lumB = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
                vec3 nn = normalize(normal);
                // 多個方向的銳利高光：像寶石切面，一塊一塊亮面
                float s1 = pow(clamp(dot(nn, hDir), 0.0, 1.0), 90.0);
                float s2 = pow(clamp(dot(nn, normalize(vDir + normalize(vec3(-0.6, 0.5, 0.6)))), 0.0, 1.0), 70.0);
                float s3 = pow(clamp(dot(nn, normalize(vDir + normalize(vec3(0.1, -0.2, 1.0)))), 0.0, 1.0), 120.0);
                float spk = s1 * 4.5 + s2 * 2.5 + s3 * 2.0;
                vec3 prism = 0.5 + 0.5 * cos(6.2832 * (fres * 1.8 + ndv * 0.6 + vec3(0.0, 0.33, 0.67)) + uTime * 0.5);
                totalEmissiveRadiance += mDia * uDiamond * (diffuseColor.rgb * 2.2 * clamp(1.0 - lumB * 1.3, 0.15, 1.0) + prism * (0.12 + fres * 0.9) * (0.7 + lumB) + vec3(0.9, 0.95, 1.0) * fres * 0.4 + mix(vec3(1.0), prism, 0.3) * spk * 0.45);
                // 水晶感：彩虹色散條紋＋內部閃粉＋切面白邊＋透亮偏白的底
                float band = pow(0.5 + 0.5 * sin(fres * 14.0 + vMapUv.y * 40.0 + vMapUv.x * 25.0 + uTime * 0.8), 6.0);
                vec3 rainbow = 0.5 + 0.5 * cos(6.2832 * (vMapUv.y * 3.0 + fres * 2.0 + vec3(0.0, 0.33, 0.67)));
                vec2 gcell = floor(vMapUv * 420.0);
                float gh = fract(sin(dot(gcell, vec2(12.9898, 78.233))) * 43758.5453);
                float spark = step(0.982, gh) * (0.4 + 0.6 * sin(uTime * 3.0 + gh * 60.0));
                float edge = smoothstep(0.55, 0.92, fres);
                totalEmissiveRadiance += mDia * uDiamond * (rainbow * band * (0.9 + lumB * 0.6) + vec3(1.0) * max(spark, 0.0) * 1.8 + vec3(1.0) * edge * 0.5 + vec3(0.85, 0.9, 1.0) * 0.3 * clamp(1.0 - lumB * 1.3, 0.1, 1.0));
              }
            }
          }
          // 2. 胸前星形寶石發光（精良微亮、稀有明顯、傳說璀璨脈動）
          if (uGemGlow > 0.001 && _nhArmorMasks.a > 0.004) {
            float gPulse = (uGemGlow > 0.7) ? (0.84 + 0.16 * sin(uTime * 3.4)) : (0.94 + 0.06 * sin(uTime * 2.2));
            totalEmissiveRadiance += uGemGlowCol * (_nhArmorMasks.a * uGemGlow * gPulse);
          }
          // 3. 稀有／傳說金邊呼吸發光＋傳說沿 UV 掃光流光動畫
          if ((uTrimGlow > 0.001 || uTrimFlow > 0.001) && _nhArmorMasks.g > 0.004) {
            float tPulse = 0.62 + 0.38 * sin(uTime * 2.8);
            float tEmit = uTrimGlow * tPulse;
            vec3 tCol = uTrimGlowCol;
            #ifdef USE_MAP
              if (uTrimFlow > 0.001) {
                // 雙頻沿 UV 斜向掃光，讓所有金邊隨時呈現流動金芒
                float w1 = fract(vMapUv.x * 1.55 + vMapUv.y * 2.35 - uTime * 0.52);
                float b1 = smoothstep(0.0, 0.11, w1) * (1.0 - smoothstep(0.11, 0.30, w1));
                float w2 = fract(vMapUv.x * 2.40 - vMapUv.y * 1.65 - uTime * 0.38 + 0.45);
                float b2 = smoothstep(0.0, 0.10, w2) * (1.0 - smoothstep(0.10, 0.26, w2));
                float sweep = clamp(b1 + b2 * 0.65, 0.0, 1.35);
                tEmit += uTrimFlow * sweep * 1.15;
                tCol = mix(uTrimGlowCol, vec3(1.0, 0.98, 0.86), clamp(sweep * 0.6, 0.0, 0.65));
              }
            #endif
            totalEmissiveRadiance += tCol * (_nhArmorMasks.g * tEmit);
          }
        }`
      );
  };
  mat.needsUpdate = true;
}

// ============================================================================
// 稀有度周圍特效資源（輕量程序貼圖快取 + 單 draw call GPU 粒子，iPad 友善）
// ============================================================================
function getAuraRingTex(isLegendary) {
  const key = isLegendary ? 'runeRing' : 'softRing';
  if (_fxTexCache.has(key)) return _fxTexCache.get(key);
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const cx = S / 2, cy = S / 2;
  g.clearRect(0, 0, S, S);

  if (!isLegendary) {
    // 稀有（rarity 2）：柔美發光能量光圈
    const rg = g.createRadialGradient(cx, cy, S * 0.24, cx, cy, S * 0.48);
    rg.addColorStop(0.0, 'rgba(255,255,255,0)');
    rg.addColorStop(0.45, 'rgba(255,255,255,0.16)');
    rg.addColorStop(0.70, 'rgba(255,255,255,0.78)');
    rg.addColorStop(0.78, 'rgba(255,255,255,0.92)');
    rg.addColorStop(0.86, 'rgba(255,255,255,0.28)');
    rg.addColorStop(1.0, 'rgba(255,255,255,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, S, S);
    // 4 方向微星點
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(cx, cy, S * 0.37, 0, Math.PI * 2);
    g.stroke();
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      const rx = cx + Math.cos(a) * S * 0.37;
      const ry = cy + Math.sin(a) * S * 0.37;
      const sg = g.createRadialGradient(rx, ry, 0, rx, ry, 24);
      sg.addColorStop(0, 'rgba(255,255,255,1)');
      sg.addColorStop(0.4, 'rgba(255,255,255,0.45)');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = sg;
      g.beginPath(); g.arc(rx, ry, 24, 0, Math.PI * 2); g.fill();
    }
  } else {
    // 傳說（rarity 3）：精緻星辰符文魔法陣（雙環＋六芒星＋刻度＋星符）
    const rg = g.createRadialGradient(cx, cy, S * 0.12, cx, cy, S * 0.49);
    rg.addColorStop(0.0, 'rgba(255,255,255,0.06)');
    rg.addColorStop(0.58, 'rgba(255,255,255,0.12)');
    rg.addColorStop(0.74, 'rgba(255,255,255,0.42)');
    rg.addColorStop(0.86, 'rgba(255,255,255,0.68)');
    rg.addColorStop(0.94, 'rgba(255,255,255,0.16)');
    rg.addColorStop(1.0, 'rgba(255,255,255,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, S, S);

    // 外雙圈與內圈
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.lineWidth = 5;
    g.beginPath(); g.arc(cx, cy, S * 0.43, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,248,215,0.85)';
    g.lineWidth = 2.5;
    g.beginPath(); g.arc(cx, cy, S * 0.37, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.65)';
    g.lineWidth = 2;
    g.beginPath(); g.arc(cx, cy, S * 0.27, 0, Math.PI * 2); g.stroke();

    // 雙三角構成六芒星魔法陣
    g.strokeStyle = 'rgba(255,252,230,0.78)';
    g.lineWidth = 3;
    for (let t = 0; t < 2; t++) {
      g.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = (i * 2 * Math.PI / 3) + (t ? Math.PI : 0) - Math.PI / 2;
        const x = cx + Math.cos(a) * S * 0.365;
        const y = cy + Math.sin(a) * S * 0.365;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath();
      g.stroke();
    }

    // 12 處符文菱形與刻度（位在內外環之間）
    g.save();
    g.translate(cx, cy);
    for (let i = 0; i < 12; i++) {
      g.save();
      g.rotate((i * Math.PI) / 6);
      const rMid = S * 0.40;
      if (i % 2 === 0) {
        // 菱形星符
        g.fillStyle = 'rgba(255,255,255,0.95)';
        g.beginPath();
        g.moveTo(0, -rMid - 9);
        g.lineTo(6, -rMid);
        g.lineTo(0, -rMid + 9);
        g.lineTo(-6, -rMid);
        g.closePath();
        g.fill();
      } else {
        // 符文短線組合
        g.strokeStyle = 'rgba(255,250,220,0.88)';
        g.lineWidth = 2.6;
        g.beginPath();
        g.moveTo(-7, -rMid - 5); g.lineTo(0, -rMid + 6); g.lineTo(7, -rMid - 5);
        g.moveTo(0, -rMid - 7); g.lineTo(0, -rMid + 6);
        g.stroke();
      }
      g.restore();
    }
    // 6 個頂點星芒
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 2;
      const sx = Math.cos(a) * S * 0.365;
      const sy = Math.sin(a) * S * 0.365;
      const sg = g.createRadialGradient(sx, sy, 0, sx, sy, 18);
      sg.addColorStop(0, 'rgba(255,255,255,1)');
      sg.addColorStop(0.45, 'rgba(255,245,200,0.55)');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = sg;
      g.beginPath(); g.arc(sx, sy, 18, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _fxTexCache.set(key, tex);
  return tex;
}

function getBackHaloTex() {
  const key = 'backHalo';
  if (_fxTexCache.has(key)) return _fxTexCache.get(key);
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const cx = S / 2, cy = S / 2;
  g.clearRect(0, 0, S, S);

  // 極淡柔光背景光暈（克制不搶主角）
  const bg = g.createRadialGradient(cx, cy, S * 0.14, cx, cy, S * 0.46);
  bg.addColorStop(0.0, 'rgba(255,255,255,0)');
  bg.addColorStop(0.55, 'rgba(255,255,255,0.14)');
  bg.addColorStop(0.76, 'rgba(255,255,255,0.42)');
  bg.addColorStop(0.84, 'rgba(255,255,255,0.14)');
  bg.addColorStop(1.0, 'rgba(255,255,255,0)');
  g.fillStyle = bg;
  g.fillRect(0, 0, S, S);

  // 細緻雙星環
  g.strokeStyle = 'rgba(255,255,255,0.92)';
  g.lineWidth = 4;
  g.beginPath(); g.arc(cx, cy, S * 0.35, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(255,248,215,0.65)';
  g.lineWidth = 2;
  g.beginPath(); g.arc(cx, cy, S * 0.30, 0, Math.PI * 2); g.stroke();

  // 8 芒細光針
  g.save();
  g.translate(cx, cy);
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate((i * Math.PI) / 4);
    const len = (i % 2 === 0) ? S * 0.46 : S * 0.40;
    const gr = g.createLinearGradient(0, -S * 0.28, 0, -len);
    gr.addColorStop(0, 'rgba(255,255,255,0.0)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.85)');
    gr.addColorStop(1, 'rgba(255,255,255,0.0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(0, -len);
    g.lineTo(i % 2 === 0 ? 7 : 4, -S * 0.34);
    g.lineTo(0, -S * 0.28);
    g.lineTo(i % 2 === 0 ? -7 : -4, -S * 0.34);
    g.closePath();
    g.fill();
    g.restore();
  }
  g.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _fxTexCache.set(key, tex);
  return tex;
}

function getLightFeatherTex() {
  const key = 'lightFeather';
  if (_fxTexCache.has(key)) return _fxTexCache.get(key);
  const W = 256, H = 512;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.clearRect(0, 0, W, H);

  // 3 根交錯半透明流線光羽（呈羽翼扇形展開，從左下往右上揚起）
  const drawPlume = (x0, y0, x1, y1, cx1, cy1, width, alpha) => {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0.0, `rgba(255,255,255,${alpha * 0.15})`);
    gr.addColorStop(0.35, `rgba(255,255,255,${alpha * 0.85})`);
    gr.addColorStop(0.75, `rgba(255,252,235,${alpha})`);
    gr.addColorStop(1.0, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(cx1 - width, cy1 - width * 0.2, x1, y1);
    g.quadraticCurveTo(cx1 + width * 0.85, cy1 + width * 0.35, x0, y0);
    g.closePath();
    g.fill();
    // 羽軸微光線
    g.strokeStyle = `rgba(255,255,255,${alpha * 0.9})`;
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(cx1, cy1, x1, y1);
    g.stroke();
  };
  drawPlume(28, 390, 232, 42,  100, 170, 42, 0.90); // 主上光羽
  drawPlume(24, 405, 224, 195, 115, 280, 32, 0.72); // 中層光羽
  drawPlume(22, 418, 192, 330, 102, 365, 22, 0.52); // 下層短羽

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _fxTexCache.set(key, tex);
  return tex;
}

/**
 * 建立傳說稀有度（rarity 3）專用 GPU 緩慢上升光點粒子（單一 draw call，36 顆 < 60 顆）
 */
function createRisingParticles(mainHex, accentHex, count = 36) {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const aSeed     = new Float32Array(count);
  const aRadius   = new Float32Array(count);
  const aAngle    = new Float32Array(count);
  const aSpeed    = new Float32Array(count);
  const aSize     = new Float32Array(count);
  const aColMix   = new Float32Array(count);

  // 確定性偽亂數（讓預覽截圖與實機分佈均勻不結塊）
  let s = 1337;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

  for (let i = 0; i < count; i++) {
    aSeed[i]   = (i / count) + rnd() * (0.7 / count);
    aRadius[i] = 0.42 + rnd() * 0.34;
    aAngle[i]  = (i * 2.39996) + rnd() * 0.35; // 黃金角均勻圍繞
    aSpeed[i]  = 0.22 + rnd() * 0.16;
    aSize[i]   = 15.0 + rnd() * 14.0;
    aColMix[i] = (i % 3 === 0) ? 0.85 : rnd() * 0.45;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed',    new THREE.BufferAttribute(aSeed, 1));
  geo.setAttribute('aRadius',  new THREE.BufferAttribute(aRadius, 1));
  geo.setAttribute('aAngle',   new THREE.BufferAttribute(aAngle, 1));
  geo.setAttribute('aSpeed',   new THREE.BufferAttribute(aSpeed, 1));
  geo.setAttribute('aSize',    new THREE.BufferAttribute(aSize, 1));
  geo.setAttribute('aColMix',  new THREE.BufferAttribute(aColMix, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.0, 0), 1.6);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime:   { value: 0.0 },
      uColA:   { value: new THREE.Color(mainHex) },
      uColB:   { value: new THREE.Color(accentHex) },
      uScale:  { value: 1.0 },
    },
    vertexShader: `
      attribute float aSeed;
      attribute float aRadius;
      attribute float aAngle;
      attribute float aSpeed;
      attribute float aSize;
      attribute float aColMix;
      uniform float uTime;
      uniform float uScale;
      varying float vAlpha;
      varying float vColMix;
      void main() {
        float p = fract(aSeed + uTime * aSpeed);
        float ang = aAngle + uTime * 0.42 + p * 1.15;
        float r = aRadius * (0.90 + 0.18 * sin(p * 3.14159));
        vec3 pos = vec3(cos(ang) * r, 0.12 + p * 1.92, sin(ang) * r);
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPos;
        float dist = max(-mvPos.z, 1.0);
        float twinkle = 0.78 + 0.22 * sin(uTime * 5.2 + aSeed * 37.0);
        gl_PointSize = clamp(aSize * uScale * twinkle * (5.4 / dist), 4.5, 40.0);
        vAlpha = sin(p * 3.14159) * twinkle;
        vColMix = aColMix;
      }
    `,
    fragmentShader: `
      uniform vec3 uColA;
      uniform vec3 uColB;
      varying float vAlpha;
      varying float vColMix;
      void main() {
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        float d = length(uv);
        if (d > 1.0) discard;
        // 柔和星點＋十字微星芒
        float core = exp(-d * d * 5.2);
        float crossStar = exp(-abs(uv.x) * 9.0) * exp(-abs(uv.y) * 2.4)
                        + exp(-abs(uv.y) * 9.0) * exp(-abs(uv.x) * 2.4);
        float mask = clamp(core + crossStar * 0.45, 0.0, 1.0) * (1.0 - smoothstep(0.72, 1.0, d));
        vec3 col = mix(uColA, uColB, vColMix);
        col = mix(col, vec3(1.0), core * 0.62);
        gl_FragColor = vec4(col, mask * vAlpha * 0.94);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const pts = new THREE.Points(geo, mat);
  pts.name = 'armorParticles';
  pts.frustumCulled = false;
  pts.renderOrder = 3;
  return pts;
}

export function disposeArmorFx(model) {
  if (!model || !model.userData) return;
  const old = model.userData._armorFxGroup;
  if (old) {
    if (old.parent) old.parent.remove(old);
    old.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach(m => m.dispose());
        else o.material.dispose();
      }
    });
    model.userData._armorFxGroup = null;
    model.userData._armorFxCtrl = null;
  }
}

/**
 * 依章節（set 1～5）與稀有度（rarity 0～3）套用新版英雄的盔甲／法袍配色與周圍特效
 * - 與 setHairColor（及固定深咖啡色眉毛）完全獨立共存，互不覆蓋
 * - rarity 0 普通：純章節配色
 * - rarity 1 精良：金屬／金邊光澤提高＋胸前寶石微亮
 * - rarity 2 稀有：金邊呼吸發光＋寶石明顯發光＋腳下淡色光圈
 * - rarity 3 傳說：以上全部＋金邊沿 UV 流光動畫＋36 顆上升光點粒子（單 draw call）＋背後淡光羽與星環＋腳下符文光圈
 * @param {THREE.Object3D} model - loadNewKnight / loadNewMage 回傳的模型
 * @param {'knight'|'mage'} cls - 職業
 * @param {number} set - 章節套裝編號（1～5）
 * @param {number} rarity - 稀有度（0=普通, 1=精良, 2=稀有, 3=傳說）
 */
export function applyArmorLook(model, cls = 'knight', set = 1, rarity = 0, opts = {}) {
  if (!model) return;
  const cKey = (cls || model.userData.heroClass || 'knight') === 'mage' ? 'mage' : 'knight';
  const sIdx = Math.max(1, Math.min(5, Math.round(Number(set) || 1)));
  const rIdx = Math.max(0, Math.min(3, Math.round(Number(rarity) || 0)));
  const theme = ARMOR_THEMES[cKey][sIdx];

  model.userData.heroClass = cKey;
  model.userData.armorSet = sIdx;
  model.userData.armorRarity = rIdx;
  model.userData.armorPlus = Math.max(0, Math.min(12, Math.round(Number(opts.plus) || 0)));
  if (typeof model.userData._armorFxTime !== 'number') model.userData._armorFxTime = 0;

  // 強化：+0 黯淡 → +6 正常亮度 → +7～+12 光澤越來越重
  const plusV = Math.max(0, Math.min(12, Math.round(Number(opts.plus) || 0)));
  // 強化外觀 9 段：+0｜+1～3｜+4～6｜+7｜+8｜+9｜+10｜+11｜+12
  const PT = plusV === 0 ? 0 : plusV <= 3 ? 1 : plusV <= 6 ? 2 : plusV - 4;
  const brightK = [0.42, 0.68, 1.0, 1.14, 1.27, 1.38, 1.42, 1.44, 1.46][PT];   // 亮度
  const satK    = [0.4, 0.75, 1, 1.08, 1.15, 1.2, 1.2, 1.2, 1.2][PT];                        // 飽和度（+0 灰暗）
  const sheenT  = [0, 0.04, 0.22, 0.45, 0.65, 0.85, 0.95, 1.0, 1.0][PT];      // 光滑反光
  const glowT   = [1, 1, 1.4, 3.0, 5.0, 6.5, 6.5, 6.5, 6.5][PT];                // 反光亮度
  const trimT   = [0, 0, 0, 0.3, 0.5, 0.7, 0.8, 0.9, 0.9][PT];                    // +9 起金邊發光
  const diaT    = [0, 0, 0, 0.08, 0.18, 0.3, 0.46, 0.68, 1.0][PT];                    // +10 起水晶感
  const _grey = new THREE.Vector3();
  const dimVec = (v, k) => { const l = (v.x + v.y + v.z) / 3; _grey.set(l, l, l); v.lerp(_grey, 1 - satK).multiplyScalar(k); const mx = Math.max(v.x, v.y, v.z); if (mx > 0.97) v.multiplyScalar(0.97 / mx); return v; };
  const armorPal = theme.armor.map(hexToSrgbVec3).map(v => dimVec(v, brightK));
  const trimPal  = theme.trim.map(hexToSrgbVec3).map(v => dimVec(v, brightK));
  const clothPal = theme.cloth.map(hexToSrgbVec3).map(v => dimVec(v, 0.7 + 0.3 * Math.min(1, brightK)));
  const gemPal   = theme.gem.map(hexToSrgbVec3).map(v => dimVec(v, brightK));
  const trimGlowLin  = hexToLinearVec3(theme.trimGlow);
  const gemGlowLin   = hexToLinearVec3(theme.gemGlow);
  const armorSheenLin = hexToLinearVec3(theme.armor[2]);

  // 稀有度 Shader 參數表（層次鮮明但克制不刺眼，確保角色清晰可辨）
  const SHEEN_TBL     = [0.0, 0.52, 0.76, 0.95];
  const GEM_GLOW_TBL  = [0.0, 0.55, 1.38, 1.95];
  const TRIM_GLOW_TBL = [0.0, 0.0,  0.58, 0.74];
  const TRIM_FLOW_TBL = [0.0, 0.0,  0.0,  1.05];

  const applyUniforms = (packedTex) => {
    model.traverse(o => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach(m => {
        const u = m.userData && m.userData.armorUniforms;
        if (!u) return;
        if (packedTex) u.uArmorMasks.value = packedTex;
        u.uArmorEnable.value = 1.0;
        u.uArmorSheenMul.value = cKey === 'mage' ? 0.30 : 1.0;
        u.uArmorDark.value.copy(armorPal[0]);
        u.uArmorMid.value.copy(armorPal[1]);
        u.uArmorLight.value.copy(armorPal[2]);
        u.uTrimDark.value.copy(trimPal[0]);
        u.uTrimMid.value.copy(trimPal[1]);
        u.uTrimLight.value.copy(trimPal[2]);
        u.uClothDark.value.copy(clothPal[0]);
        u.uClothMid.value.copy(clothPal[1]);
        u.uClothLight.value.copy(clothPal[2]);
        u.uGemDark.value.copy(gemPal[0]);
        u.uGemMid.value.copy(gemPal[1]);
        u.uGemLight.value.copy(gemPal[2]);
        u.uSheen.value = Math.min(1.0, Math.max(sheenT, SHEEN_TBL[rIdx] * 0.3 * Math.min(1, brightK)));
        u.uGemGlow.value = GEM_GLOW_TBL[rIdx];
        if (u.uSheenGlow) u.uSheenGlow.value = glowT;
        if (u.uDiamond) u.uDiamond.value = diaT;
        u.uTrimGlow.value = TRIM_GLOW_TBL[rIdx] + trimT;
        u.uTrimFlow.value = TRIM_FLOW_TBL[rIdx];
        u.uTrimGlowCol.value.copy(trimGlowLin);
        u.uGemGlowCol.value.copy(gemGlowLin);
        u.uArmorSheenCol.value.copy(armorSheenLin);
        u.uTime.value = model.userData._armorFxTime;
      });
    });
  };

  if (model.userData._packedArmorMasks) {
    applyUniforms(model.userData._packedArmorMasks);
  } else {
    applyUniforms(null);
    loadPackedArmorMasks(cKey).then(tex => {
      model.userData._packedArmorMasks = tex;
      if (model.userData.armorSet === sIdx && model.userData.armorRarity === rIdx && model.userData.armorPlus === plusV) {
        applyUniforms(tex);
      }
    }).catch(() => {});
  }

  // 舊版旁邊閃光已移除；清掉殘留
  (model.userData._glints || []).forEach(g => { if (g.parent) g.parent.remove(g); g.material.dispose(); });
  model.userData._glints = [];
  // 重建周圍特效（rarity 0/1 不建立任何額外 Mesh，0 draw call）
  disposeArmorFx(model);
  if (rIdx < 2) return;

  const fxGroup = new THREE.Group();
  fxGroup.name = 'armorRarityFx';
  const ctrl = { ring: null, halo: null, featherL: null, featherR: null, particles: null };

  // 1. 腳下光圈（稀有：柔光圈；傳說：星辰符文光圈；單一 Mesh = 1 draw call）
  const isLeg = rIdx >= 3;
  const ringSize = isLeg ? 1.88 : 1.48;
  const ringMat = new THREE.MeshBasicMaterial({
    map: getAuraRingTex(isLeg),
    color: new THREE.Color(theme.fxMain),
    transparent: true,
    opacity: isLeg ? 0.78 : 0.46,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ringMesh = new THREE.Mesh(new THREE.PlaneGeometry(ringSize, ringSize), ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.025;
  ringMesh.renderOrder = 1;
  fxGroup.add(ringMesh);
  ctrl.ring = ringMesh;

  if (isLeg) {
    // 2. 背後淡淡星光環＋左右半透明光羽（放在角色背後 z=-0.34，克制柔和不擋臉不喧賓奪主）
    const backAnchor = new THREE.Group();
    backAnchor.position.set(0, 1.18, -0.34);

    const haloMat = new THREE.MeshBasicMaterial({
      map: getBackHaloTex(),
      color: new THREE.Color(theme.fxAccent),
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const haloMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.36), haloMat);
    haloMesh.renderOrder = 1;
    backAnchor.add(haloMesh);
    ctrl.halo = haloMesh;

    // 半透明流光羽翼（左右各一，輕巧優雅、絕不遮擋角色主體；配戴冰晶之翼時隱藏以免重疊）
    if (!opts.hideBackFeathers) {
      const fTex = getLightFeatherTex();
      const makeFeather = (side) => {
        const fGeo = new THREE.PlaneGeometry(0.76, 1.32);
        // 樞軸移至左下根部，方便柔和展翼擺動
        fGeo.translate(0.36, 0.14, 0);
        if (side < 0) fGeo.scale(-1, 1, 1);
        const fMat = new THREE.MeshBasicMaterial({
          map: fTex,
          color: new THREE.Color(theme.fxMain).lerp(new THREE.Color(theme.fxAccent), 0.35),
          transparent: true,
          opacity: 0.48,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const m = new THREE.Mesh(fGeo, fMat);
        m.position.set(side * 0.10, -0.06, 0.02);
        m.rotation.set(0.08, -side * 0.30, -side * 0.06);
        m.renderOrder = 2;
        return m;
      };
      const fL = makeFeather(-1);
      const fR = makeFeather(1);
      backAnchor.add(fL, fR);
      ctrl.featherL = fL;
      ctrl.featherR = fR;
    }
    ctrl.backAnchor = backAnchor;
    fxGroup.add(backAnchor);

    // 3. 身體周圍緩慢上升的光點粒子（36 顆、GPU 驅動、單一 draw call）
    const pts = createRisingParticles(theme.fxMain, theme.fxAccent, 36);
    fxGroup.add(pts);
    ctrl.particles = pts;
  }

  model.add(fxGroup);
  model.userData._armorFxGroup = fxGroup;
  model.userData._armorFxCtrl = ctrl;
  // 立即以目前時間同步一幀狀態（靜態截圖立即可見流光與粒子）
  updateArmorFx(model, 0, true);
}

/**
 * 在動畫更新後，對法師手持書（非漂浮書）的左上臂 upperarm.l 疊加「往上抬（側舉）」旋轉，
 * 並微調前臂 lowerarm.l 讓拿書自然、書面朝前。
 * 角度定義：上臂骨軸（upperarm.l +Y）在父骨 chest XY 平面與自然垂下（-Y）之間的夾角；預設 0 = 完全不更動。
 */
export function applyMageArmPose(model, degOverride) {
  if (!model || !model.userData || model.userData.heroClass !== 'mage') return;
  // 第 4、5 章漂浮的書不受影響
  if (model.userData.book && model.userData.book.userData && model.userData.book.userData.floatBook) return;
  const winDeg = (typeof window !== 'undefined' && typeof window.__mageArmLRaiseDeg === 'number')
    ? window.__mageArmLRaiseDeg
    : undefined;
  const targetDeg = degOverride ?? model.userData.mageArmLRaiseDeg ?? winDeg ?? MAGE_ARM_L_RAISE_DEG;
  if (!(targetDeg > 0)) return;

  let bones = model.userData._armLBones;
  if (!bones) {
    bones = {
      up: findBone(model, 'upperarm.l'),
      lo: findBone(model, 'lowerarm.l'),
    };
    model.userData._armLBones = bones;
  }
  const { up, lo } = bones;
  if (!up) return;

  // 在 chest（upperarm.l 父骨）空間內：+X 為左側、-Y 為自然垂下、+Z 為正前方
  // 繞 +Z 左乘正角度即為左上臂由身體側面往上方側舉
  _armDir.set(0, 1, 0).applyQuaternion(up.quaternion);
  const curDeg = Math.atan2(_armDir.x, -_armDir.y) * (180 / Math.PI);
  const deltaDeg = Math.max(0, targetDeg - curDeg);
  const D2R = Math.PI / 180;
  if (deltaDeg > 0.01) {
    _armQuat.setFromAxisAngle(_AXIS_Z, deltaDeg * D2R);
    up.quaternion.premultiply(_armQuat);
  }
  if (lo) {
    const k = Math.min(1, targetDeg / 70);
    const adj = model.userData.mageArmLLowerAdjDeg || MAGE_ARM_L_LOWER_ADJ_DEG;
    _armEuler.set(adj[0] * k * D2R, adj[1] * k * D2R, adj[2] * k * D2R, 'YXZ');
    _armQuat.setFromEuler(_armEuler);
    lo.quaternion.multiply(_armQuat);
  }
}

/**
 * 每幀驅動盔甲／法袍稀有度特效（金邊呼吸與 UV 掃光、寶石脈動、光圈旋轉、背後光羽擺動、上升粒子）
 * @param {THREE.Object3D} model - loadNewKnight / loadNewMage 回傳的模型
 * @param {number} dt - 本幀秒數（建議 clamp <= 0.1）
 */
export function updateArmorFx(model, dt = 0, skipPose = false) {
  if (!model || !model.userData) return;
  if (!skipPose) applyMageArmPose(model);
  const gl = model.userData._glints;
  if (gl && gl.length) { model.userData._glintT = (model.userData._glintT || 0) + Math.min(Math.max(dt || 0, 0), 0.1); for (const g of gl) tickGlint(g, model.userData._glintT); }
  const rIdx = model.userData.armorRarity || 0;
  if (rIdx === 0) return;

  const step = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), 0.1) : 0;
  const t = (model.userData._armorFxTime || 0) + step;
  model.userData._armorFxTime = t;

  // 更新 Shader 時間（使用快取陣列 O(1)，避免每幀 traverse 武器與翅膀子節點）
  const uList = model.userData._armorUniformList;
  if (uList) {
    for (let i = 0; i < uList.length; i++) uList[i].uTime.value = t;
  } else {
    const found = [];
    model.traverse(o => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (let i = 0; i < mats.length; i++) {
        const u = mats[i].userData && mats[i].userData.armorUniforms;
        if (u) { u.uTime.value = t; found.push(u); }
      }
    });
    model.userData._armorUniformList = found;
  }

  const ctrl = model.userData._armorFxCtrl;
  if (!ctrl) return;

  if (ctrl.ring) {
    const isLeg = rIdx >= 3;
    ctrl.ring.rotation.z = t * (isLeg ? 0.55 : 0.35);
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
    ctrl.ring.material.opacity = isLeg ? (0.68 + 0.18 * pulse) : (0.38 + 0.14 * pulse);
    const sc = 1.0 + 0.03 * Math.sin(t * 2.4);
    ctrl.ring.scale.set(sc, sc, 1);
  }
  if (ctrl.halo) {
    ctrl.halo.rotation.z = -t * 0.42;
    ctrl.halo.material.opacity = 0.38 + 0.14 * Math.sin(t * 2.2);
  }
  if (ctrl.backAnchor) {
    ctrl.backAnchor.position.y = 1.18 + Math.sin(t * 2.0) * 0.035;
  }
  if (ctrl.featherL && ctrl.featherR) {
    const sway = Math.sin(t * 2.3) * 0.07;
    ctrl.featherL.rotation.y = 0.30 + sway;
    ctrl.featherR.rotation.y = -0.30 - sway;
    const op = 0.42 + 0.12 * Math.sin(t * 2.6 + 0.8);
    ctrl.featherL.material.opacity = op;
    ctrl.featherR.material.opacity = op;
  }
  if (ctrl.particles && ctrl.particles.material && ctrl.particles.material.uniforms) {
    const pu = ctrl.particles.material.uniforms;
    pu.uTime.value = t;
    const ws = model.scale ? Math.max(0.6, Math.min(2.2, model.scale.y || 1.0)) : 1.0;
    pu.uScale.value = Math.sqrt(ws);
  }
}

/**
 * 設定固定眉毛色（供帶有 browMaskUrl 的英雄模型如法師於載入或動態調整時使用；預設 #3b2a22）
 */
export function setBrowColor(model, colorOrPalette = DEFAULT_BROW_PALETTE) {
  if (!model) return;
  const [dark, mid, light] = resolveBrowPalette(colorOrPalette);
  model.traverse(o => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach(m => {
      const u = m.userData && m.userData.hairUniforms;
      if (!u) return;
      u.uBrowDark.value.copy(dark);
      u.uBrowMid.value.copy(mid);
      u.uBrowLight.value.copy(light);
    });
  });
  model.userData.browColor = typeof colorOrPalette === 'string' ? colorOrPalette : DEFAULT_BROW_COLOR;
}

/**
 * 切換新版英雄髮色（只改頭髮遮罩區，保留原明暗與髮絲層次；不影響盔甲、眉毛與頭飾）
 * @param {THREE.Object3D} model - loadNewHero / loadNewKnight 回傳的模型
 * @param {string} key - progress.js P.HAIR_COLORS 的鍵名（如 'sky','lavender','sakura','honey','mint','coral','cocoa','midnight'）
 */
export function setHairColor(model, key = 'sky') {
  if (!model) return;
  const defaultKey = model.userData.defaultHairKey || 'sky';
  const entry = P.HAIR_COLORS[key] || P.HAIR_COLORS[defaultKey] || P.HAIR_COLORS.sky;
  const pal = entry.pal;
  // 僅當該鍵與原始貼圖底色一致（劍士天空藍）時才保留原貼圖；法師原貼圖為銀白，選薰衣紫也必須著色
  const baseTexKey = model.userData.baseTextureHairKey !== undefined
    ? model.userData.baseTextureHairKey
    : (model.userData.heroClass === 'knight' ? 'sky' : null);
  const isDefaultBase = Boolean(baseTexKey && entry.id === baseTexKey);
  const dark = hexToSrgbVec3(pal[0]);
  const mid  = hexToSrgbVec3(pal[1]);
  const light = hexToSrgbVec3(pal[2]);

  model.traverse(o => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach(m => {
      const u = m.userData && m.userData.hairUniforms;
      if (!u) return;
      u.uHairDark.value.copy(dark);
      u.uHairMid.value.copy(mid);
      u.uHairLight.value.copy(light);
      u.uHairEnable.value = isDefaultBase ? 0.0 : 1.0;
    });
  });
  model.userData.hairColor = entry.id;
}

/**
 * 依設定掛載 weapons.js 的劍（handslot.r）與盾（handslot.l）
 */
// 新版 3D 武器優先；還沒下載好就先用程式武器，下載完成後自動換上
function pickWeapon(model, kind, spec, buildFn, reattach) {
  const ch = Math.max(1, Math.min(5, Math.round(spec.ch ?? 1)));
  const o = { rarity: spec.rarity ?? 0, plus: spec.plus ?? 0 };
  const w3 = W3D.buildWeapon3d(kind, ch, o);
  if (w3) return w3;
  if (W3D.hasWeapon3d(kind, ch)) {
    const tag = `${kind}_${ch}`;
    W3D.preloadWeapon3d(kind, ch).then(sc => { if (sc && model.userData['_want_' + kind] === tag) reattach(); });
  }
  return buildFn(ch, o);
}

export function attachKnightWeapons(model, opts = {}) {
  const handR = findBone(model, 'handslot.r');
  const handL = findBone(model, 'handslot.l');

  for (const [slot, nm] of [[handR, 'newKnightSword'], [handL, 'newKnightShield']]) {
    if (!slot) continue;
    const old = slot.getObjectByName(nm);
    if (old) slot.remove(old);
  }

  let swordObj = null;
  let shieldObj = null;

  if (opts.sword && handR) {
    const sc = typeof opts.sword === 'number' ? { ch: opts.sword } : opts.sword;
    model.userData._want_sword = `sword_${sc.ch ?? 1}`;
    swordObj = pickWeapon(model, 'sword', sc, buildSword, () => attachKnightWeapons(model, opts));
    swordObj.name = 'newKnightSword';
    const fit = { ...NEW_KNIGHT_WEAPON_FIT.sword, ...(sc.fit || {}) };
    swordObj.scale.setScalar(fit.scale);
    swordObj.position.set(...fit.position);
    swordObj.rotation.set(...fit.rotation);
    handR.add(swordObj);
  }

  if (opts.shield && handL) {
    const sh = typeof opts.shield === 'number' ? { ch: opts.shield } : opts.shield;
    model.userData._want_shield = `shield_${sh.ch ?? 1}`;
    shieldObj = pickWeapon(model, 'shield', sh, buildShield, () => attachKnightWeapons(model, opts));
    shieldObj.name = 'newKnightShield';
    const fit = { ...NEW_KNIGHT_WEAPON_FIT.shield, ...(sh.fit || {}) };
    shieldObj.scale.setScalar(fit.scale);
    shieldObj.position.set(...fit.position);
    shieldObj.rotation.set(...fit.rotation);
    handL.add(shieldObj);
  }

  model.userData.sword = swordObj;
  model.userData.shield = shieldObj;
  model.userData.handslotR = handR;
  model.userData.handslotL = handL;
  if (model.userData._weaponsHidden) setWeaponsVisible(model, false);
  return { sword: swordObj, shield: shieldObj };
}

function buildNewHeroFromAssets(assetsObj, opts = {}) {
  const { gltf, maskTex, browMaskTex, packedArmorTex } = assetsObj;
  const defaultHairKey = opts.defaultHairKey || 'sky';
  const cls = opts.cls || (defaultHairKey === 'lavender' ? 'mage' : 'knight');

  const model = SkeletonUtils.clone(gltf.scene);
  model.name = opts.name || (cls === 'mage' ? 'NewMage' : 'NewKnight');
  model.userData.heroClass = cls;
  model.userData.heroGender = opts.gender === 'female' ? 'female' : 'male';
  model.userData.heroKey = opts.heroKey || cls;
  model.userData.defaultHairKey = defaultHairKey;
  model.userData.baseTextureHairKey = opts.baseTextureHairKey !== undefined ? opts.baseTextureHairKey : (cls === 'knight' ? 'sky' : null);
  model.userData.browColor = typeof opts.browColor === 'string' ? opts.browColor : DEFAULT_BROW_COLOR;
  model.userData._packedArmorMasks = packedArmorTex;

  const armorUniformList = [];
  // 複製材質使每個實例可獨立換髮色與換章節／稀有度盔甲外觀
  model.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.material = o.material.clone();
    setupHeroHairShader(o.material, maskTex, {
      cls,
      browMaskTex,
      armorMasksTex: packedArmorTex,
      browColor: opts.browColor || DEFAULT_BROW_PALETTE,
      hairLumRange: opts.hairLumRange,
      hairGamma: opts.hairGamma,
      browLumRange: opts.browLumRange,
      armorLumRange: opts.armorLumRange,
      trimLumRange: opts.trimLumRange,
      clothLumRange: opts.clothLumRange,
      gemLumRange: opts.gemLumRange,
    });
    if (o.material.userData && o.material.userData.armorUniforms) {
      armorUniformList.push(o.material.userData.armorUniforms);
    }
  });
  model.userData._armorUniformList = armorUniformList;

  // 讀取 GLB extras 中的 rest pose 對照表並修補骨骼 updateMatrix
  const rigMeta = (gltf.parser && gltf.parser.json && gltf.parser.json.extras) || null;
  model.userData.rigMeta = rigMeta;
  patchKnightRig(model, rigMeta);

  // 套用初始髮色（不影響固定深咖啡色眉毛與盔甲）
  setHairColor(model, opts.hairColor || defaultHairKey);

  // 若呼叫端指定 armorSet / armorRarity 則同步套用
  if (opts.armorSet != null || opts.armorRarity != null) {
    applyArmorLook(model, cls, opts.armorSet ?? 5, opts.armorRarity ?? 0, {
      hideBackFeathers: opts.hideBackFeathers,
      plus: opts.armorPlus ?? 0,
    });
  }

  if (opts.scale && opts.scale !== 1) {
    model.scale.setScalar(opts.scale);
  }

  model.userData.handslotR = findBone(model, 'handslot.r');
  model.userData.handslotL = findBone(model, 'handslot.l');
  return model;
}

const HERO_PRESETS = {
  knight: {
    name: 'NewKnight',
    cls: 'knight',
    gender: 'male',
    heroKey: 'knight',
    modelUrl: DEFAULT_MODEL_URL,
    maskUrl: DEFAULT_MASK_URL,
    browMaskUrl: null,
    defaultHairKey: 'sky',
    baseTextureHairKey: 'sky',
  },
  mage: {
    name: 'NewMage',
    cls: 'mage',
    gender: 'male',
    heroKey: 'mage',
    modelUrl: DEFAULT_MAGE_MODEL_URL,
    maskUrl: DEFAULT_MAGE_MASK_URL,
    browMaskUrl: DEFAULT_MAGE_BROW_MASK_URL,
    defaultHairKey: 'lavender',
    baseTextureHairKey: null,
    // 銀白原圖亮度集中在 0.46~0.95，經重映射後切換深色（如星空黑、可可棕）與薰衣紫仍保有立體暗部與自然高光
    hairLumRange: [0.46, 0.96],
    hairGamma: 1.28,
    browLumRange: [0.10, 0.30],
  },
  knightgirl: {
    name: 'NewKnightGirl',
    cls: 'knight',
    gender: 'female',
    heroKey: 'knightgirl',
    modelUrl: DEFAULT_KNIGHTGIRL_MODEL_URL,
    maskUrl: DEFAULT_KNIGHTGIRL_MASK_URL,
    browMaskUrl: DEFAULT_KNIGHTGIRL_BROW_URL,
    defaultHairKey: 'sky',
    baseTextureHairKey: 'sky',
    browLumRange: [0.10, 0.34],
    // 女劍士原貼圖盔甲金屬偏深灰黑（中位明度 ~0.24 vs 男劍士 ~0.53），重映射明度對齊男劍士五章配色
    armorLumRange: [0.09, 0.42],
    trimLumRange: [0.24, 0.86],
    clothLumRange: [0.22, 0.74],
    gemLumRange: [0.22, 0.72],
  },
  magegirl: {
    name: 'NewMageGirl',
    cls: 'mage',
    gender: 'female',
    heroKey: 'magegirl',
    modelUrl: DEFAULT_MAGEGIRL_MODEL_URL,
    maskUrl: DEFAULT_MAGEGIRL_MASK_URL,
    browMaskUrl: DEFAULT_MAGEGIRL_BROW_URL,
    defaultHairKey: 'lavender',
    baseTextureHairKey: 'lavender',
    hairLumRange: [0.28, 0.88],
    hairGamma: 1.08,
    browLumRange: [0.10, 0.34],
    // 女法師原貼圖主法袍偏深森綠（中位明度 ~0.33 vs 男法師 ~0.44），重映射明度對齊男法師五章配色
    armorLumRange: [0.13, 0.57],
    trimLumRange: [0.24, 0.86],
    clothLumRange: [0.46, 0.96],
    gemLumRange: [0.24, 0.62],
  },
};

/**
 * 預載指定職業（'knight' | 'mage'）與性別（'male' | 'female'）的新版 3D 英雄模型與全部遮罩貼圖，
 * 完成後即可同步呼叫 createNewHeroSync()；若女生模型尚未就緒或載入失敗則自動退回男生同職業模型
 */
export function preloadNewHero(cls = 'knight', gender = 'male') {
  const key = resolveHeroKey(cls, gender);
  const baseCls = key === 'mage' || key === 'magegirl' ? 'mage' : 'knight';
  if (_heroReadyCache.has(key)) return Promise.resolve(_heroReadyCache.get(key));
  if (!_heroPreloadPromise.has(key)) {
    const pre = HERO_PRESETS[key];
    _heroPreloadPromise.set(key, Promise.all([
      loadCachedGltf(pre.modelUrl),
      pre.maskUrl ? loadCachedMask(pre.maskUrl) : Promise.resolve(null),
      pre.browMaskUrl ? loadCachedMask(pre.browMaskUrl) : Promise.resolve(null),
      loadPackedArmorMasks(key).catch(() => null),
    ]).then(([gltf, maskTex, browMaskTex, packedArmorTex]) => {
      const bundle = { gltf, maskTex, browMaskTex, packedArmorTex };
      _heroReadyCache.set(key, bundle);
      return bundle;
    }).catch(err => {
      _heroPreloadPromise.delete(key);
      if (key !== baseCls) return preloadNewHero(baseCls, 'male');
      throw err;
    }));
  }
  return _heroPreloadPromise.get(key);
}

export function isNewHeroReady(cls = 'knight', gender = 'male') {
  const key = resolveHeroKey(cls, gender);
  if (_heroReadyCache.has(key)) return true;
  const baseCls = key === 'mage' || key === 'magegirl' ? 'mage' : 'knight';
  return key !== baseCls && _heroReadyCache.has(baseCls);
}

/**
 * 同步建立新版英雄實例（需先呼叫 preloadNewHero(cls, gender) 完成預載）
 */
export function createNewHeroSync(cls = 'knight', opts = {}) {
  const wantKey = resolveHeroKey(cls, opts.gender);
  const baseCls = wantKey === 'mage' || wantKey === 'magegirl' ? 'mage' : 'knight';
  const key = _heroReadyCache.has(wantKey) ? wantKey : baseCls;
  const bundle = _heroReadyCache.get(key);
  if (!bundle) return null;
  const pre = HERO_PRESETS[key];
  const merged = { ...pre, ...opts, cls: baseCls, heroKey: key, gender: pre.gender };
  const model = buildNewHeroFromAssets(bundle, merged);
  if (baseCls === 'knight' && (opts.sword || opts.shield)) {
    attachKnightWeapons(model, opts);
  } else if (baseCls === 'mage' && (opts.staff || opts.book)) {
    attachMageWeapons(model, opts);
  }
  return model;
}

/**
 * 共用新版 3D 英雄載入流程（劍士／法師通用）：
 * 支援髮色遮罩（maskUrl）、可選固定眉毛遮罩（browMaskUrl）、盔甲／法袍分區遮罩與 KayKit 骨架修補
 */
export async function loadNewHero(opts = {}) {
  const modelUrl    = opts.modelUrl || DEFAULT_MODEL_URL;
  const maskUrl     = opts.maskUrl ?? null;
  const browMaskUrl = opts.browMaskUrl ?? null;
  const defaultHairKey = opts.defaultHairKey || 'sky';
  const cls = opts.cls || (defaultHairKey === 'lavender' ? 'mage' : 'knight');

  const [gltf, maskTex, browMaskTex, packedArmorTex] = await Promise.all([
    loadCachedGltf(modelUrl),
    maskUrl ? loadCachedMask(maskUrl) : Promise.resolve(null),
    browMaskUrl ? loadCachedMask(browMaskUrl) : Promise.resolve(null),
    opts.loadArmorMasks === false ? Promise.resolve(null) : loadPackedArmorMasks(cls).catch(() => null),
  ]);

  return buildNewHeroFromAssets({ gltf, maskTex, browMaskTex, packedArmorTex }, { ...opts, cls, defaultHairKey });
}

/**
 * 載入並建立可直接播放 KayKit Knight AnimationClip 的新劍士模型
 */
export async function loadNewKnight(opts = {}) {
  const model = await loadNewHero({
    name: 'NewKnight',
    cls: 'knight',
    modelUrl: opts.modelUrl || DEFAULT_MODEL_URL,
    maskUrl: opts.maskUrl || DEFAULT_MASK_URL,
    browMaskUrl: opts.browMaskUrl || null,
    defaultHairKey: 'sky',
    hairColor: opts.hairColor || 'sky',
    browColor: opts.browColor || DEFAULT_BROW_PALETTE,
    armorSet: opts.armorSet,
    armorRarity: opts.armorRarity,
    scale: opts.scale,
  });

  if (opts.sword || opts.shield) {
    attachKnightWeapons(model, opts);
  } else {
    model.userData.handslotR = findBone(model, 'handslot.r');
    model.userData.handslotL = findBone(model, 'handslot.l');
  }

  return model;
}

/**
 * 依設定掛載 weapons.js 的法杖到法師右手（handslot.r）與魔法書（第 1～3 章掛 handslot.l，BOOK_FLOAT_CH 漂浮掛在 model）
 */
export function attachMageWeapons(model, opts = {}) {
  const handR = findBone(model, 'handslot.r');
  const handL = findBone(model, 'handslot.l');

  for (const nm of ['newMageStaff', 'newMageBook']) {
    let old;
    while ((old = model.getObjectByName(nm)) && old.parent) old.parent.remove(old);
  }

  let staffObj = null;
  let bookObj = null;
  model.userData._want_staff = null;
  model.userData._want_book = null;

  if (opts.staff && handR) {
    const st = typeof opts.staff === 'number' ? { ch: opts.staff } : opts.staff;
    model.userData._want_staff = `staff_${st.ch ?? 1}`;
    staffObj = pickWeapon(model, 'staff', st, buildStaff, () => attachMageWeapons(model, opts));
    staffObj.name = 'newMageStaff';
    const fit = { ...NEW_MAGE_WEAPON_FIT.staff, ...(st.fit || {}) };
    staffObj.scale.setScalar(fit.scale);
    staffObj.position.set(...fit.position);
    staffObj.rotation.set(...fit.rotation);
    handR.add(staffObj);
  }

  if (opts.book) {
    const bk = typeof opts.book === 'number' ? { ch: opts.book } : opts.book;
    const bch = Math.max(1, Math.min(5, Math.round(bk.ch ?? 1)));
    const isFloat = isFloatingBook(bch);
    if (isFloat || handL) {
      model.userData._want_book = `book_${bch}`;
      const rawBook = pickWeapon(model, 'book', bk, buildBook, () => attachMageWeapons(model, opts));
      if (isFloat) {
        const fit = { ...NEW_MAGE_WEAPON_FIT.bookFloat, ...(bk.fit || {}) };
        const anchor = new THREE.Group();
        anchor.name = 'newMageBook';
        anchor.rotation.order = 'YXZ';
        if (rawBook.userData && rawBook.userData.w3d) anchor.userData.w3d = rawBook.userData.w3d;
        rawBook.scale.setScalar(fit.scale);
        rawBook.position.set(0, 0, 0);
        rawBook.rotation.set(0, 0, 0);
        anchor.add(rawBook);
        anchor.position.set(...fit.position);
        anchor.rotation.set(...fit.rotation);
        anchor.userData.floatBook = {
          ch: bch,
          basePos: [...fit.position],
          baseRot: [...fit.rotation],
          bobAmp: fit.bobAmp ?? 0.052,
          period: fit.period ?? 2.6,
          swayX: fit.swayX ?? 0.022,
          swayRoll: fit.swayRoll ?? 0.072,
          swayYaw: fit.swayYaw ?? 0.058,
          runOffset: fit.runOffset || [0.06, -0.02, -0.18],
          runRot: fit.runRot || [0.10, 0.10, -0.06],
          castOffset: fit.castOffset || [-0.04, 0.06, 0.20],
          castRot: fit.castRot || [-0.12, -0.10, 0],
          phase: 0,
          inited: false,
          runW: 0,
          castW: 0,
        };
        model.add(anchor);
        bookObj = anchor;
      } else {
        rawBook.name = 'newMageBook';
        const fit = { ...NEW_MAGE_WEAPON_FIT.book, ...(bk.fit || {}) };
        rawBook.scale.setScalar(fit.scale);
        rawBook.position.set(...fit.position);
        rawBook.rotation.set(...fit.rotation);
        handL.add(rawBook);
        bookObj = rawBook;
      }
    }
  }

  model.userData.staff = staffObj;
  model.userData.book = bookObj;
  model.userData.handslotR = handR;
  model.userData.handslotL = handL;
  if (model.userData._weaponsHidden) setWeaponsVisible(model, false);
  return { staff: staffObj, book: bookObj };
}

/**
 * 切換新英雄主手、副手武器（劍、盾、法杖、魔法書，含發光特效與浮空書）可見度，不影響裝備資料
 */
export function setWeaponsVisible(model, visible) {
  if (!model) return;
  const vis = Boolean(visible);
  model.userData._weaponsHidden = !vis;
  const ud = model.userData;
  for (const key of ['sword', 'shield', 'staff', 'book']) {
    if (ud[key]) ud[key].visible = vis;
  }
  for (const nm of ['newKnightSword', 'newKnightShield', 'newMageStaff', 'newMageBook']) {
    const obj = model.getObjectByName(nm);
    if (obj) obj.visible = vis;
  }
}

/**
 * 載入並建立可直接播放 KayKit Mage AnimationClip 的新法師模型
 */
export async function loadNewMage(opts = {}) {
  const model = await loadNewHero({
    name: 'NewMage',
    cls: 'mage',
    modelUrl: opts.modelUrl || DEFAULT_MAGE_MODEL_URL,
    maskUrl: opts.maskUrl || DEFAULT_MAGE_MASK_URL,
    browMaskUrl: opts.browMaskUrl === false ? null : (opts.browMaskUrl || DEFAULT_MAGE_BROW_MASK_URL),
    defaultHairKey: 'lavender',
    hairColor: opts.hairColor || 'lavender',
    browColor: opts.browColor || DEFAULT_BROW_PALETTE,
    // 銀白原圖亮度集中在 0.46~0.95，經重映射後切換深色（如星空黑、可可棕）仍保有立體暗部與自然高光
    hairLumRange: opts.hairLumRange || [0.46, 0.96],
    hairGamma: opts.hairGamma ?? 1.28,
    browLumRange: opts.browLumRange || [0.10, 0.30],
    armorSet: opts.armorSet,
    armorRarity: opts.armorRarity,
    scale: opts.scale,
  });

  if (opts.staff || opts.book) {
    attachMageWeapons(model, opts);
  } else {
    model.userData.handslotR = findBone(model, 'handslot.r');
    model.userData.handslotL = findBone(model, 'handslot.l');
  }

  return model;
}

export { animateWeapon, BOOK_FLOAT_CH, isFloatingBook };
