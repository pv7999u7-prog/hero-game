// 星光勇者 · 2D 立牌資產載入器（按需載入、底部對齊地面、alphaTest 去鋸齒、淡淡圓形陰影、載入失敗自動退回程式造型）
import * as THREE from 'three';

const SPRITE_VER = '20261224m';

export const SPRITE_ASPECT = {
  // 營地家園（16 件）
  home_garden_meadow: 1.5754,
  home_garden_mushroom_bed: 1.4884,
  home_garden_star_flower: 1.5329,
  home_light_lantern: 0.5918,
  home_light_crystal: 0.3438,
  home_light_firefly: 0.6367,
  home_flag_bunting: 1.0535,
  home_flag_star: 0.4609,
  home_flag_lion: 0.4609,
  home_flag_moon: 0.4863,
  home_campfire_normal: 0.9297,
  home_campfire_blue: 0.9297,
  home_campfire_starlight: 0.8867,
  home_petbed_basket: 1.2800,
  home_petbed_cloud: 1.3403,
  home_petbed_star_cushion: 1.3368,
  // 主線 5 章背景（19 件）
  env_ch1_stele: 0.6758,
  env_ch1_crates: 1.3061,
  env_ch1_lantern: 0.4805,
  env_ch2_lollipop: 0.6777,
  env_ch2_icecream: 0.5664,
  env_ch2_cupcake: 0.8340,
  env_ch2_mushroom: 0.9102,
  env_ch3_cactus: 0.7676,
  env_ch3_palm: 0.8828,
  env_ch3_saltcrystal: 0.8945,
  env_ch3_pyramid: 1.3545,
  env_ch4_icecrystal: 0.8457,
  env_ch4_icerock: 0.8828,
  env_ch4_sled: 1.2962,
  env_ch4_lantern: 0.5820,
  env_ch5_lamp: 0.5488,
  env_ch5_banner: 0.5645,
  env_ch5_constellation: 0.7266,
  env_ch5_crystal: 0.7305,
};

// 柔和圓形地面陰影貼圖（所有立牌共用）
export const SHADOW_DISC_TEX = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, 'rgba(14, 18, 34, 0.42)');
  gr.addColorStop(0.55, 'rgba(14, 18, 34, 0.20)');
  gr.addColorStop(1, 'rgba(14, 18, 34, 0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

export const SHADOW_DISC_MAT = new THREE.MeshBasicMaterial({
  map: SHADOW_DISC_TEX,
  transparent: true,
  depthWrite: false,
  opacity: 0.9,
});
SHADOW_DISC_MAT.userData = { sharedMat: true, sharedMap: true };

// 共用底部對齊（y=0）立牌幾何與地面陰影圓盤幾何
export const BILLBOARD_PLANE_GEO = (() => {
  const g = new THREE.PlaneGeometry(1, 1);
  g.translate(0, 0.5, 0);
  return g;
})();

export const SHADOW_CIRCLE_GEO = (() => {
  const g = new THREE.CircleGeometry(1, 14);
  g.rotateX(-Math.PI / 2);
  return g;
})();

// 貼圖快取（null = 載入中；'err' = 載入失敗，退回程式造型）
const texCache = new Map();
const listeners = new Set();
const texLoader = new THREE.TextureLoader();
let notifyQueued = false;

function scheduleNotify() {
  if (notifyQueued) return;
  notifyQueued = true;
  const run = () => {
    notifyQueued = false;
    for (const fn of listeners) {
      try { fn(); } catch (_) {}
    }
  };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
  else setTimeout(run, 0);
}

export function onSpriteReady(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function requestSprite(key) {
  if (!SPRITE_ASPECT[key] || texCache.has(key)) return;
  texCache.set(key, null);
  texLoader.load(
    `assets/sprites/${key}.webp?v=${SPRITE_VER}`,
    (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      texCache.set(key, tex);
      scheduleNotify();
    },
    undefined,
    () => {
      texCache.set(key, 'err');
    }
  );
}

export function preloadSprites(keys) {
  if (!Array.isArray(keys)) return;
  for (const k of keys) requestSprite(k);
}

export function getSpriteTex(key) {
  if (!SPRITE_ASPECT[key]) return null;
  if (!texCache.has(key)) requestSprite(key);
  const v = texCache.get(key);
  return (v && v !== 'err') ? v : null;
}

// 建立單一面向鏡頭立牌（給營地家園等少量物件使用；自動帶淡淡地面陰影）
export function makeHomeSprite(key, height, opts = {}) {
  const tex = getSpriteTex(key);
  if (!tex) return null;
  const asp = SPRITE_ASPECT[key] || 1;
  const w = height * asp;
  const grp = new THREE.Group();

  const mat = new THREE.SpriteMaterial({
    map: tex,
    color: opts.color || '#ffffff',
    alphaTest: opts.alphaTest ?? 0.42,
    transparent: false,
    depthWrite: true,
  });
  mat.userData = { sharedMap: true, isSpriteMat: true, emissiveBright: !!opts.emissiveBright };

  const sp = new THREE.Sprite(mat);
  sp.center.set(0.5, 0);
  sp.scale.set(w, height, 1);
  sp.position.set(opts.ox || 0, opts.oy || 0, opts.oz || 0);
  grp.add(sp);

  let shadow = null;
  if (opts.shadow !== false) {
    shadow = new THREE.Mesh(SHADOW_CIRCLE_GEO, SHADOW_DISC_MAT);
    shadow.userData.sharedGeo = true;
    const sx = opts.shadowRx ?? Math.max(0.55, w * 0.44);
    const sz = opts.shadowRz ?? Math.max(0.45, w * 0.32);
    shadow.scale.set(sx, 1, sz);
    shadow.position.set(opts.ox || 0, 0.035, opts.oz || 0);
    grp.add(shadow);
  }
  return { group: grp, sprite: sp, shadow, w, h: height };
}

// 建立大量重複環境立牌 InstancedMesh（1 個 draw call 畫整批＋1 個 draw call 畫整批地面陰影）
const _M = new THREE.Matrix4();
const _Q = new THREE.Quaternion();
const _E = new THREE.Euler();
const _P = new THREE.Vector3();
const _S = new THREE.Vector3();

export function makeEnvSpriteInstanced(key, spots, opts = {}) {
  const tex = getSpriteTex(key);
  if (!tex || !spots || !spots.length) return null;
  const asp = SPRITE_ASPECT[key] || 1;
  const grp = new THREE.Group();

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    color: opts.color || '#ffffff',
    alphaTest: opts.alphaTest ?? 0.42,
    side: THREE.DoubleSide,
    fog: opts.fog !== false,
  });
  mat.userData = { sharedMap: true };

  const rxTilt = opts.tiltX ?? -0.22;
  const mesh = new THREE.InstancedMesh(BILLBOARD_PLANE_GEO, mat, spots.length);
  mesh.userData.sharedGeo = true;
  mesh.castShadow = false;
  mesh.receiveShadow = false;

  const shScale = opts.shadowScale ?? 0.46;
  const shDepth = opts.shadowDepth ?? 0.34;
  const wantShadow = opts.shadow !== false;
  const shadows = wantShadow ? new THREE.InstancedMesh(SHADOW_CIRCLE_GEO, SHADOW_DISC_MAT, spots.length) : null;
  if (shadows) {
    shadows.userData.sharedGeo = true;
    shadows.castShadow = false;
    shadows.receiveShadow = false;
  }

  for (let i = 0; i < spots.length; i++) {
    const p = spots[i];
    const h = p.h ?? (opts.height ?? 3.0) * (p.s ?? 1);
    const w = h * asp;
    const flip = p.flip ? -1 : 1;
    _E.set(p.rx ?? rxTilt, p.ry || 0, p.rz || 0);
    _Q.setFromEuler(_E);
    _P.set(p.x, p.y || 0, p.z);
    _S.set(w * flip, h, 1);
    _M.compose(_P, _Q, _S);
    mesh.setMatrixAt(i, _M);

    if (shadows) {
      _Q.identity();
      _P.set(p.x, (p.shadowY ?? 0.038), p.z);
      _S.set(Math.max(0.45, w * shScale), 1, Math.max(0.35, w * shDepth));
      _M.compose(_P, _Q, _S);
      shadows.setMatrixAt(i, _M);
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  grp.add(mesh);
  if (shadows) {
    shadows.instanceMatrix.needsUpdate = true;
    grp.add(shadows);
  }
  return { group: grp, mesh, shadows, aspect: asp };
}
