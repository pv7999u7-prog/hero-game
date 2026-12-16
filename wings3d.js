// 新版 3D 翅膀（騰訊 Hunyuan3D 轉檔＋概念圖投影上色）；左右兩片可拍動。還沒下載好時回傳 null，由呼叫端先用程式翅膀頂著
import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js?v=20261216i';

const cache = new Map(), loading = new Map();
const loader = new GLTFLoader();
let META = null;
const metaP = fetch('assets/wings/meta.json?v=20261216i').then(r => r.json()).then(m => { META = m; return m; }).catch(() => null);

export function preloadWing3d(key) {
  if (!loading.has(key)) {
    loading.set(key, metaP.then(() => loader.loadAsync(`assets/wings/${key}.glb?v=20261216i`)).then(g => { cache.set(key, g.scene); return g.scene; }).catch(() => null));
  }
  return loading.get(key);
}

// 回傳與程式冰晶翅膀相同介面 { group, ctrl }，ctrl.is3d 讓動畫走 3D 的拍動公式
export function buildWing3d(key, { boost = false, awakened = false, col = '#78dcff', tint = null } = {}) {
  const src = cache.get(key), meta = META && META[key];
  if (!src || !meta) return null;
  const root = new THREE.Group(); root.name = 'iceWings';
  const inner = src.clone(true);
  const m = meta.mount;
  inner.position.set(...m.position); inner.rotation.set(...m.rotation); inner.scale.setScalar(m.scale || 1);
  root.add(inner);
  const mats = [];
  inner.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.material = o.material.clone();
    if (tint) applyTint(o.material, tint);
    if (o.material.emissiveMap) { o.material.emissive = new THREE.Color(0xffffff); mats.push(o.material); }
  });
  const node = (s) => { const n = meta.nodes[s]; const o = inner.getObjectByName(n.nodeName); if (o) o.userData.flap = n; return o; };
  const left = node('left'), right = node('right');
  return { group: root, ctrl: { is3d: true, left, right, core: null, crestRing: null, shards: [], mats, boost, awakened, glows: null, tipStars: [], col } };
}

// 染色：先把貼圖去色成白模亮度，再依暗部→主體→亮晶面→高光稜線四段水晶色階上色，發光圖也換成該色發光色
function applyTint(m, tint) {
  const isNight = !!tint.night;
  const u = {
    uTintShadow: { value: new THREE.Color(tint.shadow || tint.deep) },
    uTintDeep:   { value: new THREE.Color(tint.deep) },
    uTintPane:   { value: new THREE.Color(tint.pane || tint.deep) },
    uTintHigh:   { value: new THREE.Color(tint.high || tint.pane || '#ffffff') },
    uTintGlow:   { value: new THREE.Color(tint.glow || tint.deep) },
    uTintEmCore: { value: new THREE.Color(tint.emCore || tint.high || '#ffffff') },
    // (minShade, maxShade, shadeGamma, emBoost)
    uTintParam:  { value: isNight ? new THREE.Vector4(0.26, 1.02, 1.85, 1.75) : new THREE.Vector4(0.22, 1.06, 1.50, 1.15) },
  };
  m.color = new THREE.Color(0xffffff);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uTintShadow;
        uniform vec3 uTintDeep;
        uniform vec3 uTintPane;
        uniform vec3 uTintHigh;
        uniform vec3 uTintGlow;
        uniform vec3 uTintEmCore;
        uniform vec4 uTintParam;`)
      .replace('#include <map_fragment>', `#ifdef USE_MAP
        vec4 sampledDiffuseColor = texture2D( map, vMapUv );
        float _wl = dot( sampledDiffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
        float _t = pow( clamp( _wl, 0.0, 1.0 ), 0.4545 );
        vec3 _c0 = mix( uTintShadow, uTintDeep, smoothstep( 0.18, 0.58, _t ) );
        vec3 _c1 = mix( _c0, uTintPane, smoothstep( 0.58, 0.86, _t ) );
        vec3 _c2 = mix( _c1, uTintHigh, smoothstep( 0.84, 0.98, _t ) );
        float _shade = mix( uTintParam.x, uTintParam.y, pow( _t, uTintParam.z ) );
        diffuseColor *= vec4( _c2 * _shade, sampledDiffuseColor.a );
      #endif`)
      .replace('#include <emissivemap_fragment>', `#ifdef USE_EMISSIVEMAP
        vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
        float _el = dot( emissiveColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
        float _et = pow( clamp( _el, 0.0, 1.0 ), 0.4545 );
        vec3 _emCol = mix( uTintGlow, uTintEmCore, smoothstep( 0.80, 0.98, _et ) );
        totalEmissiveRadiance *= _emCol * ( _el * uTintParam.w );
      #endif`);
  };
  m.customProgramCacheKey = () => 'wing3d-tint';
  m.needsUpdate = true;
}
