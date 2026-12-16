// 新版 3D 翅膀（騰訊 Hunyuan3D 轉檔＋概念圖投影上色）；左右兩片可拍動。還沒下載好時回傳 null，由呼叫端先用程式翅膀頂著
import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js?v=20261216k';

const cache = new Map(), loading = new Map();
const loader = new GLTFLoader();
let META = null;
const metaP = fetch('assets/wings/meta.json?v=20261216k').then(r => r.json()).then(m => { META = m; return m; }).catch(() => null);

export function preloadWing3d(key) {
  if (!loading.has(key)) {
    loading.set(key, metaP.then(() => loader.loadAsync(`assets/wings/${key}.glb?v=20261216k`)).then(g => { cache.set(key, g.scene); return g.scene; }).catch(() => null));
  }
  return loading.get(key);
}

// 回傳與程式冰晶翅膀相同介面 { group, ctrl }，ctrl.is3d 讓動畫走 3D 的拍動公式
export function buildWing3d(key, { boost = false, awakened = false, col = '#78dcff', tint = null, kind = 'ice', hasAwModel = false } = {}) {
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
    o.userData.glb = true;
    o.material = o.material.clone();
    if (tint) applyTint(o.material, tint);
    if (o.material.emissiveMap) { o.material.emissive = new THREE.Color(0xffffff); mats.push(o.material); }
  });
  const node = (s) => { const n = meta.nodes[s]; const o = inner.getObjectByName(n.nodeName); if (o) o.userData.flap = n; return o; };
  const left = node('left'), right = node('right');
  return { group: root, ctrl: { is3d: true, kind, hasAwModel, left, right, core: null, crestRing: null, shards: [], mats, boost, awakened, glows: null, tipStars: [], col } };
}

// 透亮冰晶染色：保留原貼圖的亮度與飽和度分布（白色高光與淺色透亮區維持接近白），
// 只將冰藍色域旋轉到目標色相（覺醒版金色骨架框自然保留），並疊加 Fresnel 冰晶邊緣亮光與微透感
function applyTint(m, tint) {
  const isNight = !!tint.night;
  const u = {
    // (hueShift, satMul, valMul, valLift)
    uTintHue:   { value: new THREE.Vector4(tint.hueShift || 0, tint.satMul ?? 1.0, tint.valMul ?? 1.0, tint.valLift ?? 0.0) },
    // (isNight, iceGlint, emBoost, fresnelAmt)
    uTintNight: { value: new THREE.Vector4(isNight ? 1.0 : 0.0, tint.glint ?? 0.22, tint.emBoost ?? 1.08, tint.fresnel ?? 0.34) },
    uTintRim:   { value: new THREE.Color(tint.rim || '#ffffff') },
  };
  m.color = new THREE.Color(0xffffff);
  // 微降粗糙度與不透明度，強化冰晶的清透光澤（保持 depthWrite 避免晶面穿插）
  if (typeof m.roughness === 'number') m.roughness = Math.max(0.16, m.roughness * 0.78);
  m.transparent = true;
  m.opacity = tint.opacity ?? 0.90;
  m.depthWrite = true;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec4 uTintHue;
        uniform vec4 uTintNight;
        uniform vec3 uTintRim;
        vec3 _wRgb2Hsv( vec3 c ) {
          vec4 K = vec4( 0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0 );
          vec4 p = mix( vec4( c.bg, K.wz ), vec4( c.gb, K.xy ), step( c.b, c.g ) );
          vec4 q = mix( vec4( p.xyw, c.r ), vec4( c.r, p.yzx ), step( p.x, c.r ) );
          float d = q.x - min( q.w, q.y );
          float e = 1.0e-10;
          return vec3( abs( q.z + ( q.w - q.y ) / ( 6.0 * d + e ) ), d / ( q.x + e ), q.x );
        }
        vec3 _wHsv2Rgb( vec3 c ) {
          vec4 K = vec4( 1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0 );
          vec3 p = abs( fract( c.xxx + K.xyz ) * 6.0 - K.www );
          return c.z * mix( K.xxx, clamp( p - K.xxx, 0.0, 1.0 ), c.y );
        }
        vec3 _wShiftIce( vec3 linRgb, float isEm ) {
          vec3 srgb = pow( max( linRgb, vec3( 0.0 ) ), vec3( 0.454545 ) );
          vec3 hsv = _wRgb2Hsv( srgb );
          // 只旋轉原冰藍色域 (約 145°–260°)，保留覺醒版的暖金骨架框與純白高光
          float blueMask = smoothstep( 0.35, 0.44, hsv.x ) * ( 1.0 - smoothstep( 0.69, 0.78, hsv.x ) );
          float colorMask = blueMask * smoothstep( 0.03, 0.14, hsv.y );
          float newH = fract( hsv.x + uTintHue.x );
          // 淺色透亮區與高光維持接近白，不染成死實色
          float hiIce = smoothstep( 0.80, 0.99, hsv.z ) * ( 1.0 - smoothstep( 0.08, 0.50, hsv.y ) );
          float newS = clamp( hsv.y * uTintHue.y * ( 1.0 - hiIce * 0.28 ), 0.0, 1.0 );
          float newV = clamp( hsv.z * uTintHue.z + uTintHue.w * ( 1.0 - hsv.y * 0.5 ), 0.0, 1.0 );
          if ( uTintNight.x > 0.5 ) {
            float facet = smoothstep( 0.76, 0.97, hsv.z );
            if ( isEm > 0.5 ) {
              newS = clamp( hsv.y * 1.12, 0.0, 1.0 );
              newV = mix( pow( hsv.z, 1.45 ) * 0.85, hsv.z * 1.12, facet );
            } else {
              newS = clamp( mix( hsv.y * 1.28, hsv.y * 0.72, facet ), 0.0, 1.0 );
              newV = mix( pow( hsv.z, 2.55 ) * 0.44, hsv.z * 0.94, facet );
            }
          }
          vec3 shifted = _wHsv2Rgb( vec3( newH, newS, newV ) );
          float iceGlint = smoothstep( 0.86, 0.995, hsv.z ) * ( 1.0 - hsv.y * 0.65 );
          shifted = mix( shifted, vec3( 1.0 ), iceGlint * uTintNight.y );
          vec3 outSrgb = mix( srgb, shifted, colorMask );
          if ( uTintNight.x > 0.5 && colorMask < 0.5 && hsv.y > 0.12 ) {
            vec3 rimDark = _wHsv2Rgb( vec3( fract( hsv.x + 0.62 ), hsv.y * 0.42, hsv.z * 0.68 ) );
            outSrgb = mix( outSrgb, rimDark, ( 1.0 - colorMask ) * 0.75 );
          }
          return pow( max( outSrgb, vec3( 0.0 ) ), vec3( 2.2 ) );
        }`)
      .replace('#include <map_fragment>', `#ifdef USE_MAP
        vec4 sampledDiffuseColor = texture2D( map, vMapUv );
        diffuseColor *= vec4( _wShiftIce( sampledDiffuseColor.rgb, 0.0 ), sampledDiffuseColor.a );
      #endif`)
      .replace('#include <emissivemap_fragment>', `#ifdef USE_EMISSIVEMAP
        vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
        totalEmissiveRadiance *= _wShiftIce( emissiveColor.rgb, 1.0 ) * uTintNight.z;
      #endif
      float _wFres = pow( 1.0 - clamp( abs( dot( normalize( normal ), normalize( vViewPosition ) ) ), 0.0, 1.0 ), 2.5 );
      totalEmissiveRadiance += uTintRim * ( _wFres * uTintNight.w );`);
  };
  m.customProgramCacheKey = () => 'wing3d-ice-hue-v2';
  m.needsUpdate = true;
}
