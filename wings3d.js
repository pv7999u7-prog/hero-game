// 新版 3D 翅膀（騰訊 Hunyuan3D 轉檔＋概念圖投影上色）；左右兩片可拍動。還沒下載好時回傳 null，由呼叫端先用程式翅膀頂著
import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js?v=20261216m';

const cache = new Map(), loading = new Map();
const loader = new GLTFLoader();
let META = null;
const metaP = fetch('assets/wings/meta.json?v=20261216m').then(r => r.json()).then(m => { META = m; return m; }).catch(() => null);

export function preloadWing3d(key) {
  if (!loading.has(key)) {
    loading.set(key, metaP.then(() => loader.loadAsync(`assets/wings/${key}.glb?v=20261216m`)).then(g => { cache.set(key, g.scene); return g.scene; }).catch(() => null));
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
  const meshes = [];
  inner.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.userData.glb = true;
    o.material = o.material.clone();
    meshes.push(o);
  });
  const isTech = key === 'wing_tech' || kind === 'tech';
  const isDragon = key === 'wing_dragon' || kind === 'dragon';
  const uTime = (isTech || isDragon) ? { value: 0 } : null;
  let updateFx = null;

  if (isTech) {
    let emMap = null;
    for (const o of meshes) {
      applyTechFx(o.material, { awakened, boost, uTime });
      o.renderOrder = 1;
      if (!emMap && o.material.emissiveMap) emMap = o.material.emissiveMap;
    }
    if (emMap) {
      const haloMat = createTechHaloMat(emMap, { awakened, boost, uTime });
      for (const o of meshes) {
        const halo = new THREE.Mesh(o.geometry, haloMat);
        halo.name = 'techHalo';
        halo.frustumCulled = false;
        halo.renderOrder = 2;
        halo.userData.glb = true;
        o.add(halo);
      }
    }
    updateFx = (t) => { uTime.value = t; };
  } else if (isDragon) {
    for (const o of meshes) {
      applyDragonFx(o.material, { awakened, boost, uTime });
      if (o.material.emissiveMap) { o.material.emissive = new THREE.Color(0xffffff); mats.push(o.material); }
    }
    updateFx = (t) => { uTime.value = t; };
  } else {
    for (const o of meshes) {
      if (tint) applyTint(o.material, tint);
      if (o.material.emissiveMap) { o.material.emissive = new THREE.Color(0xffffff); mats.push(o.material); }
    }
  }

  const node = (s) => { const n = meta.nodes[s]; const o = inner.getObjectByName(n.nodeName); if (o) o.userData.flap = n; return o; };
  const left = node('left'), right = node('right');

  if (isDragon) {
    const flameMat = createDragonFlameMat({ awakened, boost, uTime });
    const geos = getDragonFlameGeos();
    if (left) {
      const fl = new THREE.Mesh(geos.left, flameMat);
      fl.name = 'dragonFlamesL';
      fl.frustumCulled = false;
      fl.renderOrder = 2;
      fl.userData.glb = true;
      left.add(fl);
    }
    if (right) {
      const fr = new THREE.Mesh(geos.right, flameMat);
      fr.name = 'dragonFlamesR';
      fr.frustumCulled = false;
      fr.renderOrder = 2;
      fr.userData.glb = true;
      right.add(fr);
    }
  }

  return { group: root, ctrl: { is3d: true, kind, hasAwModel, left, right, core: null, crestRing: null, shards: [], mats, boost, awakened, glows: null, tipStars: [], col, updateFx } };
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

// ================= 科技機翼特效：藍色刃片透亮淡藍半透明＋科技光流掃描線＋柔和外光暈 =================
function applyTechFx(m, { awakened = false, boost = false, uTime }) {
  const hi = awakened || boost;
  const aw = awakened ? 1 : 0;
  // uTechCfg: (bladeBaseAlpha, baseGlow, fresnelGlow, pulseGlow)
  const u = {
    uTime,
    uTechCfg: { value: new THREE.Vector4(
      aw ? 0.63 : 0.65,
      aw ? 0.90 : (hi ? 0.78 : 0.68),
      aw ? 1.35 : (hi ? 1.12 : 0.96),
      aw ? 1.20 : (hi ? 0.98 : 0.84)
    ) },
  };
  m.transparent = true;
  m.depthWrite = true;
  m.emissive = new THREE.Color(0xffffff);
  m.emissiveIntensity = 1.0;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWingLocal;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWingLocal = transformed;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWingLocal;
        uniform float uTime;
        uniform vec4 uTechCfg;`)
      .replace('#include <map_fragment>', `float _tMask = 0.0;
        #ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D( map, vMapUv );
          diffuseColor *= sampledDiffuseColor;
        #endif
        #ifdef USE_EMISSIVEMAP
          vec3 _tEmRaw = texture2D( emissiveMap, vEmissiveMapUv ).rgb;
          float _tEmSrgb = pow( max( max( _tEmRaw.r, max( _tEmRaw.g, _tEmRaw.b ) ), 0.0 ), 0.454545 );
          _tMask = smoothstep( 0.08, 0.34, _tEmSrgb );
        #else
          float _tBlueDom = smoothstep( 0.06, 0.22, diffuseColor.b - diffuseColor.r );
          _tMask = _tBlueDom * smoothstep( 0.12, 0.35, diffuseColor.b );
        #endif
        // 藍色能量刃提亮成純淨透亮淡冰藍，黑色機械骨架 (_tMask=0) 維持原本質感與不透明
        vec3 _tPaleBlue = vec3( 0.28, 0.74, 1.0 );
        vec3 _tBrightBlade = mix( diffuseColor.rgb * 1.15 + vec3( 0.02, 0.14, 0.28 ), _tPaleBlue, 0.70 );
        diffuseColor.rgb = mix( diffuseColor.rgb, _tBrightBlade, _tMask );
        diffuseColor.a = mix( 1.0, uTechCfg.x, _tMask );`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix( roughnessFactor, 0.06, _tMask );`)
      .replace('#include <emissivemap_fragment>', `#ifdef USE_EMISSIVEMAP
          vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
          totalEmissiveRadiance *= emissiveColor.rgb;
        #endif
        float _tFres = pow( 1.0 - clamp( abs( dot( normalize( normal ), normalize( vViewPosition ) ) ), 0.0, 1.0 ), 2.0 );
        float _tRad = length( vWingLocal.xy );
        // 緩慢由翼根流向翼尖的科技能量波＋精細全息掃描線
        float _tPulse = pow( 0.5 + 0.5 * sin( _tRad * 9.5 - uTime * 2.4 ), 5.5 );
        float _tScan = pow( 0.5 + 0.5 * sin( vWingLocal.y * 46.0 + abs( vWingLocal.x ) * 22.0 - uTime * 3.0 ), 2.2 );
        float _tBreath = 0.88 + 0.14 * sin( uTime * 2.2 );
        // 中心透亮半透明、斜角邊緣與光流掃過處更明亮厚實（全息能量玻璃感）
        diffuseColor.a = mix( 1.0, clamp( uTechCfg.x + _tFres * 0.26 + _tPulse * 0.14, 0.50, 0.95 ), _tMask );
        vec3 _tCoreGlow = vec3( 0.18, 0.70, 1.0 ) * ( uTechCfg.y * _tBreath + _tScan * 0.20 );
        vec3 _tEdgeGlow = vec3( 0.68, 0.95, 1.0 ) * ( _tFres * uTechCfg.z + _tPulse * uTechCfg.w );
        totalEmissiveRadiance = mix( totalEmissiveRadiance, _tCoreGlow + _tEdgeGlow, _tMask );`);
  };
  m.customProgramCacheKey = () => 'wing3d-tech-v3';
  m.needsUpdate = true;
}

function createTechHaloMat(emissiveMap, { awakened = false, boost = false, uTime }) {
  const hi = awakened || boost;
  const aw = awakened ? 1 : 0;
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    uniforms: {
      uEmMap: { value: emissiveMap },
      uTime,
      // (expand, baseAlpha, pulseAlpha, falloffPow)
      uHaloCfg: { value: new THREE.Vector4(
        aw ? 0.026 : 0.020,
        aw ? 0.50 : (hi ? 0.42 : 0.36),
        aw ? 0.46 : (hi ? 0.38 : 0.30),
        1.55
      ) },
    },
    vertexShader: `
      uniform vec4 uHaloCfg;
      varying vec2 vUv;
      varying vec3 vLocalPos;
      varying vec3 vNormV;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vLocalPos = position;
        vec3 displaced = position + normal * uHaloCfg.x;
        vec4 mvPos = modelViewMatrix * vec4( displaced, 1.0 );
        vNormV = normalize( normalMatrix * normal );
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform sampler2D uEmMap;
      uniform float uTime;
      uniform vec4 uHaloCfg;
      varying vec2 vUv;
      varying vec3 vLocalPos;
      varying vec3 vNormV;
      varying vec3 vViewPos;
      void main() {
        vec3 em = texture2D( uEmMap, vUv ).rgb;
        float emSrgb = pow( max( max( em.r, max( em.g, em.b ) ), 0.0 ), 0.454545 );
        float mask = smoothstep( 0.08, 0.35, emSrgb );
        if ( mask < 0.01 ) discard;
        float ndv = clamp( abs( dot( normalize( vNormV ), normalize( vViewPos ) ) ), 0.0, 1.0 );
        // 越靠近外推邊緣 (ndv->0) 越平滑淡出到 0，消除雙重外框線，呈現柔和散開的光芒
        float softHalo = pow( ndv, uHaloCfg.w );
        float rad = length( vLocalPos.xy );
        float pulse = pow( 0.5 + 0.5 * sin( rad * 9.5 - uTime * 2.4 ), 5.5 );
        float breath = 0.88 + 0.14 * sin( uTime * 2.2 );
        float a = mask * softHalo * ( uHaloCfg.y * breath + pulse * uHaloCfg.z );
        vec3 col = mix( vec3( 0.26, 0.78, 1.0 ), vec3( 0.78, 0.97, 1.0 ), pulse * 0.60 + 0.18 );
        gl_FragColor = vec4( col * a, a );
      }
    `,
  });
}

// ================= 烈焰龍翼特效：本體焰邊閃爍＋四周一圈淺淺動態火焰燃燒 =================
function applyDragonFx(m, { awakened = false, boost = false, uTime }) {
  const hi = awakened || boost;
  const aw = awakened ? 1 : 0;
  // (emMul, rimIntensity, 0, 0)
  const u = {
    uTime,
    uDragonCfg: { value: new THREE.Vector4(aw ? 1.18 : (hi ? 1.10 : 1.04), aw ? 0.42 : (hi ? 0.34 : 0.28), 0, 0) },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWingLocal;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWingLocal = transformed;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWingLocal;
        uniform float uTime;
        uniform vec4 uDragonCfg;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float _dF1 = sin( vWingLocal.y * 15.0 - uTime * 5.2 + abs( vWingLocal.x ) * 8.0 );
        float _dF2 = sin( vWingLocal.y * 24.0 - uTime * 7.8 - abs( vWingLocal.x ) * 11.0 );
        float _dFlick = 0.84 + 0.24 * ( 0.6 * _dF1 + 0.4 * _dF2 );
        totalEmissiveRadiance *= _dFlick * uDragonCfg.x;
        float _dFres = pow( 1.0 - clamp( abs( dot( normalize( normal ), normalize( vViewPosition ) ) ), 0.0, 1.0 ), 2.4 );
        totalEmissiveRadiance += vec3( 1.0, 0.34, 0.05 ) * ( _dFres * uDragonCfg.y * ( 0.86 + 0.14 * _dF1 ) );`);
  };
  m.customProgramCacheKey = () => 'wing3d-dragon-v2';
  m.needsUpdate = true;
}

// 沿 wing_dragon.glb 左翼實測外輪廓一圈連續分布的 25 簇火焰錨點：[x, y, z, width, height, tilt]
const DRAGON_LEFT_ANCHORS = [
  // 上緣（內→頂尖→外肩）
  [-0.16,  0.48,  0.01, 0.15, 0.17, -0.08],
  [-0.24,  0.44,  0.01, 0.16, 0.17, -0.04],
  [-0.33,  0.41,  0.01, 0.17, 0.17, -0.04],
  [-0.42,  0.42,  0.01, 0.17, 0.18, -0.06],
  [-0.51,  0.52,  0.01, 0.18, 0.22, -0.08], // 頂端主焰尖
  [-0.58,  0.44,  0.01, 0.17, 0.19, -0.16],
  [-0.65,  0.36,  0.01, 0.17, 0.19, -0.22],
  [-0.73,  0.27,  0.01, 0.18, 0.19, -0.26],
  [-0.81,  0.18,  0.01, 0.18, 0.20, -0.30],
  // 外緣（上→最外側尖→下外緣）
  [-0.85,  0.08,  0.01, 0.18, 0.19, -0.34],
  [-0.87, -0.03,  0.01, 0.18, 0.19, -0.36],
  [-0.89, -0.16,  0.01, 0.18, 0.21, -0.32], // 最外側翼尖
  [-0.81, -0.11,  0.01, 0.16, 0.17, -0.18],
  [-0.73, -0.19,  0.01, 0.17, 0.18, -0.22],
  [-0.68, -0.29,  0.01, 0.17, 0.18, -0.22],
  [-0.63, -0.39,  0.01, 0.17, 0.19, -0.20],
  [-0.56, -0.52,  0.01, 0.17, 0.20, -0.16],
  [-0.49, -0.63,  0.01, 0.18, 0.21, -0.06], // 最底主爪尖
  // 下內翼膜弧緣（稍微貼外緣，讓火舌沿底邊向上燃燒不蓋住翼膜）
  [-0.44, -0.49,  0.01, 0.16, 0.17,  0.06],
  [-0.39, -0.37,  0.01, 0.16, 0.17,  0.05],
  [-0.32, -0.32,  0.01, 0.16, 0.17,  0.04],
  [-0.25, -0.42,  0.01, 0.16, 0.19,  0.08], // 下內尖
  [-0.20, -0.31,  0.01, 0.15, 0.16,  0.10],
  [-0.14, -0.23,  0.01, 0.15, 0.15,  0.10],
  [-0.08, -0.19,  0.01, 0.13, 0.14,  0.10],
];

// 附掛在同一合併幾何裡的飄升小火星起點：[x, y, z, size]
const DRAGON_LEFT_EMBERS = [
  [-0.26,  0.44,  0.02, 0.036],
  [-0.52,  0.50,  0.02, 0.040],
  [-0.75,  0.24,  0.02, 0.036],
  [-0.87, -0.12,  0.02, 0.038],
  [-0.64, -0.36,  0.02, 0.035],
  [-0.49, -0.58,  0.02, 0.038],
  [-0.25, -0.38,  0.02, 0.034],
];

let _dragonFlameGeos = null;
function buildDragonFlameGeo(mirrorX) {
  const s = mirrorX ? -1 : 1;
  const total = DRAGON_LEFT_ANCHORS.length + DRAGON_LEFT_EMBERS.length;
  const pos = new Float32Array(total * 4 * 3);
  const corner = new Float32Array(total * 4 * 2);
  const params = new Float32Array(total * 4 * 4);
  const idx = new Uint16Array(total * 6);
  const cornersFlame = [[-0.5, -0.22], [0.5, -0.22], [0.5, 0.78], [-0.5, 0.78]];
  const cornersEmber = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  let q = 0;

  const pushQuad = (ax, ay, az, w, h, phase, tiltOrEmber, cList) => {
    const vBase = q * 4;
    for (let k = 0; k < 4; k++) {
      const vi = vBase + k;
      pos[vi * 3] = ax; pos[vi * 3 + 1] = ay; pos[vi * 3 + 2] = az;
      corner[vi * 2] = cList[k][0]; corner[vi * 2 + 1] = cList[k][1];
      params[vi * 4] = w; params[vi * 4 + 1] = h; params[vi * 4 + 2] = phase; params[vi * 4 + 3] = tiltOrEmber;
    }
    const iBase = q * 6;
    idx[iBase] = vBase; idx[iBase + 1] = vBase + 1; idx[iBase + 2] = vBase + 2;
    idx[iBase + 3] = vBase; idx[iBase + 4] = vBase + 2; idx[iBase + 5] = vBase + 3;
    q++;
  };

  DRAGON_LEFT_ANCHORS.forEach((a, i) => {
    const phase = (i * 0.371 + (mirrorX ? 0.53 : 0.0)) % 1.0;
    const zJit = ((i % 2 === 0) ? 1 : -1) * 0.012;
    pushQuad(a[0] * s, a[1], a[2] + zJit, a[3], a[4], phase, a[5], cornersFlame);
  });
  DRAGON_LEFT_EMBERS.forEach((e, i) => {
    const phase = (i * 0.143 + (mirrorX ? 0.41 : 0.07)) % 1.0;
    pushQuad(e[0] * s, e[1], e[2], e[3], e[3], phase, 20.0, cornersEmber);
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aCorner', new THREE.BufferAttribute(corner, 2));
  geo.setAttribute('aParams', new THREE.BufferAttribute(params, 4));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return geo;
}

function getDragonFlameGeos() {
  if (!_dragonFlameGeos) {
    _dragonFlameGeos = {
      left: buildDragonFlameGeo(false),
      right: buildDragonFlameGeo(true),
    };
  }
  return _dragonFlameGeos;
}

function createDragonFlameMat({ awakened = false, boost = false, uTime }) {
  const hi = awakened || boost;
  const aw = awakened ? 1 : 0;
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime,
      // (scaleMul, alphaMul, brightMul, emberAlpha)
      uFlameCfg: { value: new THREE.Vector4(
        aw ? 1.18 : (hi ? 1.08 : 1.0),
        aw ? 0.62 : (hi ? 0.52 : 0.45),
        aw ? 1.16 : 1.06,
        aw ? 0.78 : 0.58
      ) },
    },
    vertexShader: `
      attribute vec2 aCorner;
      attribute vec4 aParams;
      uniform float uTime;
      uniform vec4 uFlameCfg;
      varying vec2 vUv;
      varying float vPhase;
      varying float vIsEmber;
      varying float vLife;
      void main() {
        float w = aParams.x * uFlameCfg.x;
        float h = aParams.y * uFlameCfg.x;
        float phase = aParams.z;
        float isEmber = step( 10.0, aParams.w );
        vPhase = phase;
        vIsEmber = isEmber;

        vec3 worldAnchor = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
        float wScale = length( modelMatrix[0].xyz );
        vec3 camRight = normalize( vec3( viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0] ) );
        vec3 camUp = normalize( vec3( viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1] ) );
        vec3 camFwd = normalize( vec3( viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2] ) );
        vec3 flameUp = normalize( mix( vec3( 0.0, 1.0, 0.0 ), camUp, 0.28 ) );
        vec3 outDir = normalize( modelMatrix[0].xyz ) * ( position.x < 0.0 ? -1.0 : 1.0 );

        vec3 offset = vec3( 0.0 );
        if ( isEmber > 0.5 ) {
          float life = fract( uTime * 0.52 + phase );
          vLife = life;
          float drift = sin( uTime * 3.8 + phase * 23.0 ) * 0.045 * life;
          float sz = w * ( 1.0 - 0.55 * life );
          vec3 rise = flameUp * ( 0.28 * life * uFlameCfg.x ) + outDir * ( 0.06 * life ) + camRight * drift;
          offset = ( rise + camRight * ( aCorner.x * sz ) + flameUp * ( aCorner.y * sz ) + camFwd * 0.025 ) * wScale;
          vUv = aCorner + 0.5;
        } else {
          vLife = 0.0;
          float hBreath = 0.88 + 0.16 * sin( uTime * 5.4 + phase * 19.0 );
          float wBreath = 0.93 + 0.10 * cos( uTime * 4.3 + phase * 13.0 );
          float yNorm = clamp( aCorner.y + 0.22, 0.0, 1.0 );
          float tilt = abs( aParams.w ) * 0.55 * yNorm;
          offset = ( camRight * ( aCorner.x * w * wBreath )
                   + flameUp * ( aCorner.y * h * hBreath )
                   + outDir * ( tilt * h )
                   + camFwd * 0.022 ) * wScale;
          vUv = vec2( aCorner.x + 0.5, yNorm );
        }
        gl_Position = projectionMatrix * viewMatrix * vec4( worldAnchor + offset, 1.0 );
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec4 uFlameCfg;
      varying vec2 vUv;
      varying float vPhase;
      varying float vIsEmber;
      varying float vLife;

      float _h21( vec2 p ) {
        p = fract( mod( p, 512.0 ) * vec2( 123.34, 456.21 ) );
        p += dot( p, p + 45.32 );
        return fract( p.x * p.y );
      }
      float _vnoise( vec2 p ) {
        vec2 i = floor( p );
        vec2 f = fract( p );
        f = f * f * ( 3.0 - 2.0 * f );
        float a = _h21( i );
        float b = _h21( i + vec2( 1.0, 0.0 ) );
        float c = _h21( i + vec2( 0.0, 1.0 ) );
        float d = _h21( i + vec2( 1.0, 1.0 ) );
        return mix( mix( a, b, f.x ), mix( c, d, f.x ), f.y );
      }
      float _fbm( vec2 p ) {
        return 0.64 * _vnoise( p ) + 0.36 * _vnoise( p * 2.13 + vec2( 1.7, 9.2 ) );
      }

      void main() {
        if ( vIsEmber > 0.5 ) {
          float r = length( ( vUv - 0.5 ) * 2.0 );
          float dotA = smoothstep( 1.0, 0.15, r );
          float fade = sin( vLife * 3.14159265 );
          float a = dotA * fade * uFlameCfg.w;
          if ( a < 0.01 ) discard;
          vec3 ecol = mix( vec3( 1.0, 0.48, 0.08 ), vec3( 1.0, 0.92, 0.55 ), smoothstep( 0.6, 0.0, r ) );
          gl_FragColor = vec4( ecol * uFlameCfg.z, a );
          return;
        }

        float x = ( vUv.x - 0.5 ) * 2.0; // -1..1
        float y = vUv.y;                 // 0..1 (底→頂)
        float spd = 2.0 + 0.5 * fract( vPhase * 7.3 );
        vec2 nUv = vec2( x * 1.9 + vPhase * 11.7, y * 2.7 - uTime * spd );
        float n = _fbm( nUv );
        float n2 = _vnoise( vec2( x * 3.2 - vPhase * 5.1, y * 4.4 - uTime * ( spd * 1.35 ) ) );

        // 橫向隨高度輕微搖曳
        float sway = ( n - 0.5 ) * ( 0.25 + 0.58 * y );
        float sx = abs( x + sway );

        // 水滴狀向上收尖的火舌輪廓
        float widthAtY = mix( 0.72, 0.06, pow( y, 0.82 ) );
        float edgeNoise = ( n * 0.65 + n2 * 0.35 - 0.42 ) * ( 0.22 + 0.42 * y );
        float shape = smoothstep( widthAtY + 0.14, max( 0.0, widthAtY - 0.26 ), sx - edgeNoise );

        // 底部與頂部平滑淡出，完全無切邊
        float vFade = smoothstep( 0.0, 0.24, y ) * smoothstep( 1.0, 0.38, y + ( 0.5 - n ) * 0.28 );
        float flick = 0.78 + 0.22 * sin( uTime * 6.8 + vPhase * 21.0 ) * cos( uTime * 4.2 + vPhase * 13.0 );
        float intensity = shape * vFade * flick;

        float a = clamp( intensity * uFlameCfg.y, 0.0, 0.85 );
        if ( a < 0.015 ) discard;

        // 外焰深橘紅 → 中焰暖橘 → 內芯淡金黃（藍天與暗場都清晰且輕柔）
        float core = clamp( ( 1.0 - sx / max( widthAtY, 0.15 ) ) * ( 1.0 - y * 0.68 ) * ( 0.65 + 0.35 * n2 ), 0.0, 1.0 );
        vec3 col = mix( vec3( 0.92, 0.20, 0.03 ), vec3( 1.0, 0.54, 0.09 ), smoothstep( 0.05, 0.58, core ) );
        col = mix( col, vec3( 1.0, 0.88, 0.46 ), smoothstep( 0.58, 0.96, core ) );
        gl_FragColor = vec4( col * uFlameCfg.z, a );
      }
    `,
  });
}
