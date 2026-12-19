// 新版 3D 翅膀（騰訊 Hunyuan3D 轉檔＋概念圖投影上色）；左右兩片可拍動。還沒下載好時回傳 null，由呼叫端先用程式翅膀頂著
import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js?v=20261219f';

const cache = new Map(), loading = new Map();
const loader = new GLTFLoader();
let META = null;
const metaP = fetch('assets/wings/meta.json?v=20261219f').then(r => r.json()).then(m => { META = m; return m; }).catch(() => null);

export function preloadWing3d(key) {
  if (!loading.has(key)) {
    loading.set(key, metaP.then(() => loader.loadAsync(`assets/wings/${key}.glb?v=20261219f`)).then(g => { cache.set(key, g.scene); return g.scene; }).catch(() => null));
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
  const isBat = key === 'wing_bat' || kind === 'bat';
  const isAngel = key === 'wing_angel' || kind === 'angel';
  const isStar = key === 'wing_star' || kind === 'star';
  const uTime = (isTech || isDragon || isBat || isAngel || isStar) ? { value: 0 } : null;
  let updateFx = null;

  if (isTech) {
    let emMap = null;
    for (const o of meshes) {
      applyTechFx(o.material, { awakened, boost, uTime });
      if (!awakened) { o.material.transparent = false; o.material.opacity = 1; }   // 覺醒前降低冰透感
      o.renderOrder = 1;
      if (!emMap && o.material.emissiveMap) emMap = o.material.emissiveMap;
    }
    if (emMap && awakened) {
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
  } else if (isBat) {
    for (const o of meshes) {
      applyBatFx(o.material, { awakened, boost, uTime });
      if (o.material.emissiveMap) { o.material.emissive = new THREE.Color(0xffffff); mats.push(o.material); }
    }
    updateFx = (t) => { uTime.value = t; };
  } else if (isAngel) {
    for (const o of meshes) {
      applyAngelFx(o.material, { awakened, boost, uTime });
      o.renderOrder = 1;
      if (o.material.emissiveMap) { o.material.emissive = new THREE.Color(0xffffff); mats.push(o.material); }
    }
    updateFx = (t) => { uTime.value = t; };
  } else if (isStar) {
    for (const o of meshes) {
      applyStarFx(o.material, { awakened, boost, uTime });
      o.renderOrder = 1;
      if (o.material.emissiveMap) { o.material.emissive = new THREE.Color(0xffffff); mats.push(o.material); }
    }
    updateFx = (t) => { uTime.value = t; };
  } else {
    for (const o of meshes) {
      if (tint) applyTint(o.material, tint);
      if (!awakened) { o.material.transparent = false; o.material.opacity = 1; if (typeof o.material.roughness === 'number') o.material.roughness = Math.max(o.material.roughness, 0.45); }   // 覺醒前降低冰透感
      if (o.material.emissiveMap) { o.material.emissive = new THREE.Color(0xffffff); mats.push(o.material); }
    }
  }

  const node = (s) => { const n = meta.nodes[s]; const o = inner.getObjectByName(n.nodeName); if (o) o.userData.flap = n; return o; };
  const left = node('left'), right = node('right');

  const attachSideFx = (geos, mat, prefix, renderOrder = 2) => {
    if (left && geos.left) {
      const m = new THREE.Mesh(geos.left, mat);
      m.name = `${prefix}L`;
      m.frustumCulled = false;
      m.renderOrder = renderOrder;
      m.userData.glb = true;
      left.add(m);
    }
    if (right && geos.right) {
      const m = new THREE.Mesh(geos.right, mat);
      m.name = `${prefix}R`;
      m.frustumCulled = false;
      m.renderOrder = renderOrder;
      m.userData.glb = true;
      right.add(m);
    }
  };

  if (!awakened) {
    // 覺醒前：烈焰／蝙蝠／聖光／星辰不加周圍火焰、光芒、星塵特效（使用者 2026-12-19）
  } else if (isDragon) {
    attachSideFx(getDragonFlameGeos(), createDragonFlameMat({ awakened, boost, uTime }), 'dragonFlames', 2);
  } else if (isBat) {
    attachSideFx(getBatFlameGeos(), createBatFlameMat({ awakened, boost, uTime }), 'batDarkFlames', 2);
  } else if (isAngel) {
    const rayGeo = getAngelRayGeo();
    const warmMesh = new THREE.Mesh(rayGeo, createAngelRayMat({ awakened, boost, uTime, additive: false }));
    warmMesh.name = 'angelRayWarm';
    warmMesh.frustumCulled = false;
    warmMesh.renderOrder = 2;
    warmMesh.userData.glb = true;
    inner.add(warmMesh);

    const addMesh = new THREE.Mesh(rayGeo, createAngelRayMat({ awakened, boost, uTime, additive: true }));
    addMesh.name = 'angelRayAdd';
    addMesh.frustumCulled = false;
    addMesh.renderOrder = 3;
    addMesh.userData.glb = true;
    inner.add(addMesh);
  } else if (isStar) {
    attachSideFx(getStarDustGeos(), createStarDustMat({ awakened, boost, uTime }), 'starDust', 3);
  }

  // 覺醒前後大小差（使用者 2026-12-19）
  inner.scale.multiplyScalar(awakened ? 1.0925 : 0.648);   // 覺醒前 0.8×0.9×0.9、覺醒後 1.15×0.95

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

// ================= 暗夜蝠翼特效：紫紅脈絡脈動＋四周一圈深紫黑～暗紫紅暗黑火焰擾動與黑煙感 =================
function applyBatFx(m, { awakened = false, boost = false, uTime }) {
  const hi = awakened || boost;
  const aw = awakened ? 1 : 0;
  // (emMul, rimIntensity, 0, 0)
  const u = {
    uTime,
    uBatCfg: { value: new THREE.Vector4(aw ? 1.24 : (hi ? 1.12 : 1.04), aw ? 0.42 : (hi ? 0.30 : 0.22), 0, 0) },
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
        uniform vec4 uBatCfg;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float _bWave = sin( vWingLocal.y * 10.5 - uTime * 3.6 + abs( vWingLocal.x ) * 7.0 );
        float _bWave2 = cos( vWingLocal.y * 18.0 - uTime * 5.2 - abs( vWingLocal.x ) * 9.5 );
        float _bPulse = 0.80 + 0.28 * ( 0.6 * _bWave + 0.4 * _bWave2 );
        totalEmissiveRadiance *= _bPulse * uBatCfg.x;
        float _bFres = pow( 1.0 - clamp( abs( dot( normalize( normal ), normalize( vViewPosition ) ) ), 0.0, 1.0 ), 2.6 );
        vec3 _bRimCol = mix( vec3( 0.36, 0.06, 0.48 ), vec3( 0.68, 0.10, 0.36 ), 0.5 + 0.5 * _bWave );
        totalEmissiveRadiance += _bRimCol * ( _bFres * uBatCfg.y );`);
  };
  m.customProgramCacheKey = () => 'wing3d-bat-v1';
  m.needsUpdate = true;
}

// 沿 wing_bat.glb 左翼實測輪廓（含 Z 弧度，微往外緣推開讓暗焰包覆翼緣不蓋本體）24 簇暗黑火焰錨點：[x, y, z, width, height, tilt]
const BAT_LEFT_ANCHORS = [
  // 上緣（內肩→內爪尖→上弧→最外頂尖）
  [-0.14,  0.16, -0.02, 0.21, 0.24, -0.06],
  [-0.22,  0.37, -0.02, 0.22, 0.27, -0.08],
  [-0.30,  0.56, -0.02, 0.25, 0.32, -0.06], // 內上爪尖
  [-0.39,  0.57,  0.00, 0.23, 0.26, -0.06],
  [-0.49,  0.63,  0.04, 0.24, 0.28, -0.08],
  [-0.59,  0.68,  0.08, 0.25, 0.29, -0.10],
  [-0.69,  0.70,  0.11, 0.26, 0.30, -0.14],
  [-0.79,  0.72,  0.14, 0.27, 0.32, -0.18],
  [-0.89,  0.70,  0.17, 0.28, 0.35, -0.26], // 最外頂尖
  // 外緣（頂尖→外弧→最外下尖）
  [-0.82,  0.53,  0.14, 0.24, 0.28, -0.30],
  [-0.78,  0.35,  0.13, 0.24, 0.28, -0.30],
  [-0.83,  0.16,  0.14, 0.26, 0.30, -0.34],
  [-0.92, -0.02,  0.17, 0.27, 0.33, -0.36], // 最外中翼尖
  [-0.86, -0.13,  0.16, 0.24, 0.27, -0.28],
  [-0.74, -0.07,  0.13, 0.23, 0.25, -0.20],
  // 下外緣與底爪尖
  [-0.65, -0.18,  0.15, 0.24, 0.27, -0.22],
  [-0.63, -0.37,  0.15, 0.25, 0.28, -0.20],
  [-0.58, -0.53,  0.15, 0.25, 0.31, -0.12],
  [-0.50, -0.59,  0.14, 0.26, 0.32, -0.04], // 最底主爪尖
  // 下內翼膜弧緣
  [-0.41, -0.38,  0.08, 0.23, 0.25,  0.04],
  [-0.33, -0.32,  0.04, 0.22, 0.24,  0.06],
  [-0.26, -0.40,  0.03, 0.23, 0.27,  0.08], // 下內爪尖
  [-0.18, -0.22,  0.02, 0.21, 0.23,  0.08],
  [-0.09, -0.19,  0.01, 0.19, 0.22,  0.08],
];

// 附掛在同一合併幾何裡的飄升黑紫煙燼：[x, y, z, size]
const BAT_LEFT_WISPS = [
  [-0.30,  0.54,  0.00, 0.115],
  [-0.59,  0.67,  0.09, 0.125],
  [-0.88,  0.67,  0.18, 0.135],
  [-0.80,  0.22,  0.15, 0.120],
  [-0.90, -0.05,  0.18, 0.125],
  [-0.60, -0.45,  0.16, 0.120],
  [-0.49, -0.56,  0.15, 0.120],
  [-0.26, -0.36,  0.04, 0.105],
];

let _batFlameGeos = null;
function buildBatFlameGeo(mirrorX) {
  const s = mirrorX ? -1 : 1;
  const total = BAT_LEFT_ANCHORS.length + BAT_LEFT_WISPS.length;
  const pos = new Float32Array(total * 4 * 3);
  const corner = new Float32Array(total * 4 * 2);
  const params = new Float32Array(total * 4 * 4);
  const idx = new Uint16Array(total * 6);
  const cornersFlame = [[-0.5, -0.20], [0.5, -0.20], [0.5, 0.80], [-0.5, 0.80]];
  const cornersWisp = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  let q = 0;

  const pushQuad = (ax, ay, az, w, h, phase, tiltOrWisp, cList) => {
    const vBase = q * 4;
    for (let k = 0; k < 4; k++) {
      const vi = vBase + k;
      pos[vi * 3] = ax; pos[vi * 3 + 1] = ay; pos[vi * 3 + 2] = az;
      corner[vi * 2] = cList[k][0]; corner[vi * 2 + 1] = cList[k][1];
      params[vi * 4] = w; params[vi * 4 + 1] = h; params[vi * 4 + 2] = phase; params[vi * 4 + 3] = tiltOrWisp;
    }
    const iBase = q * 6;
    idx[iBase] = vBase; idx[iBase + 1] = vBase + 1; idx[iBase + 2] = vBase + 2;
    idx[iBase + 3] = vBase; idx[iBase + 4] = vBase + 2; idx[iBase + 5] = vBase + 3;
    q++;
  };

  BAT_LEFT_ANCHORS.forEach((a, i) => {
    const phase = (i * 0.317 + (mirrorX ? 0.47 : 0.0)) % 1.0;
    const zJit = ((i % 2 === 0) ? 1 : -1) * 0.014;
    pushQuad(a[0] * s, a[1], a[2] + zJit, a[3], a[4], phase, a[5], cornersFlame);
  });
  BAT_LEFT_WISPS.forEach((e, i) => {
    const phase = (i * 0.137 + (mirrorX ? 0.39 : 0.05)) % 1.0;
    pushQuad(e[0] * s, e[1], e[2], e[3], e[3], phase, 20.0, cornersWisp);
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aCorner', new THREE.BufferAttribute(corner, 2));
  geo.setAttribute('aParams', new THREE.BufferAttribute(params, 4));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return geo;
}

function getBatFlameGeos() {
  if (!_batFlameGeos) {
    _batFlameGeos = {
      left: buildBatFlameGeo(false),
      right: buildBatFlameGeo(true),
    };
  }
  return _batFlameGeos;
}

function createBatFlameMat({ awakened = false, boost = false, uTime }) {
  const hi = awakened || boost;
  const aw = awakened ? 1 : 0;
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime,
      // (scaleMul, alphaMul, coreBoost, wispAlpha)
      uBatFlameCfg: { value: new THREE.Vector4(
        aw ? 1.24 : (hi ? 1.10 : 1.0),
        aw ? 0.86 : (hi ? 0.74 : 0.66),
        aw ? 1.30 : (hi ? 1.15 : 1.05),
        aw ? 0.66 : 0.50
      ) },
    },
    vertexShader: `
      attribute vec2 aCorner;
      attribute vec4 aParams;
      uniform float uTime;
      uniform vec4 uBatFlameCfg;
      varying vec2 vUv;
      varying float vPhase;
      varying float vIsWisp;
      varying float vLife;
      void main() {
        float w = aParams.x * uBatFlameCfg.x;
        float h = aParams.y * uBatFlameCfg.x;
        float phase = aParams.z;
        float isWisp = step( 10.0, aParams.w );
        vPhase = phase;
        vIsWisp = isWisp;

        vec3 worldAnchor = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
        float wScale = length( modelMatrix[0].xyz );
        vec3 camRight = normalize( vec3( viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0] ) );
        vec3 camUp = normalize( vec3( viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1] ) );
        vec3 camFwd = normalize( vec3( viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2] ) );
        vec3 flameUp = normalize( mix( vec3( 0.0, 1.0, 0.0 ), camUp, 0.25 ) );
        vec3 outDir = normalize( modelMatrix[0].xyz ) * ( position.x < 0.0 ? -1.0 : 1.0 );

        vec3 offset = vec3( 0.0 );
        if ( isWisp > 0.5 ) {
          float life = fract( uTime * 0.44 + phase );
          vLife = life;
          float swirl = sin( uTime * 3.0 + phase * 19.0 + life * 4.5 ) * 0.075 * life;
          float sz = w * ( 0.78 + 0.68 * life );
          vec3 rise = flameUp * ( 0.38 * life * uBatFlameCfg.x ) + outDir * ( 0.09 * life ) + camRight * swirl;
          offset = ( rise + camRight * ( aCorner.x * sz ) + flameUp * ( aCorner.y * sz ) + camFwd * 0.012 ) * wScale;
          vUv = aCorner + 0.5;
        } else {
          vLife = 0.0;
          float hBreath = 0.88 + 0.18 * sin( uTime * 4.2 + phase * 17.0 );
          float wBreath = 0.92 + 0.12 * cos( uTime * 3.5 + phase * 11.0 );
          float yNorm = clamp( aCorner.y + 0.20, 0.0, 1.0 );
          float tilt = abs( aParams.w ) * 0.62 * yNorm;
          offset = ( camRight * ( aCorner.x * w * wBreath )
                   + flameUp * ( aCorner.y * h * hBreath )
                   + outDir * ( tilt * h + 0.015 )
                   + camFwd * 0.014 ) * wScale;
          vUv = vec2( aCorner.x + 0.5, yNorm );
        }
        gl_Position = projectionMatrix * viewMatrix * vec4( worldAnchor + offset, 1.0 );
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec4 uBatFlameCfg;
      varying vec2 vUv;
      varying float vPhase;
      varying float vIsWisp;
      varying float vLife;

      float _bh21( vec2 p ) {
        p = fract( mod( p, 512.0 ) * vec2( 123.34, 456.21 ) );
        p += dot( p, p + 45.32 );
        return fract( p.x * p.y );
      }
      float _bnoise( vec2 p ) {
        vec2 i = floor( p );
        vec2 f = fract( p );
        f = f * f * ( 3.0 - 2.0 * f );
        float a = _bh21( i );
        float b = _bh21( i + vec2( 1.0, 0.0 ) );
        float c = _bh21( i + vec2( 0.0, 1.0 ) );
        float d = _bh21( i + vec2( 1.0, 1.0 ) );
        return mix( mix( a, b, f.x ), mix( c, d, f.x ), f.y );
      }
      float _bfbm( vec2 p ) {
        return 0.64 * _bnoise( p ) + 0.36 * _bnoise( p * 2.17 + vec2( 2.3, 7.9 ) );
      }

      void main() {
        if ( vIsWisp > 0.5 ) {
          vec2 p = ( vUv - 0.5 ) * 2.0;
          float n = _bfbm( p * 2.2 + vec2( vPhase * 9.0, -uTime * 1.4 ) );
          float r = length( p ) + ( n - 0.5 ) * 0.45;
          float puff = smoothstep( 0.96, 0.14, r );
          float fade = sin( vLife * 3.14159265 );
          float a = puff * fade * uBatFlameCfg.w;
          if ( a < 0.015 ) discard;
          vec3 wCol = mix( vec3( 0.05, 0.01, 0.10 ), vec3( 0.52, 0.07, 0.46 ) * uBatFlameCfg.z, smoothstep( 0.68, 0.12, r ) * ( 1.0 - vLife * 0.55 ) );
          gl_FragColor = vec4( wCol, a );
          return;
        }

        float x = ( vUv.x - 0.5 ) * 2.0;
        float y = vUv.y;
        float spd = 1.75 + 0.45 * fract( vPhase * 7.1 );
        vec2 nUv = vec2( x * 1.85 + vPhase * 13.1, y * 2.5 - uTime * spd );
        float n = _bfbm( nUv );
        float n2 = _bnoise( vec2( x * 3.4 - vPhase * 6.3, y * 4.2 - uTime * ( spd * 1.3 ) ) );

        // 暗焰向上扭曲飄擺，呈現幽暗擾動感
        float sway = ( n - 0.5 ) * ( 0.38 + 0.74 * y ) + sin( y * 5.8 - uTime * 3.9 + vPhase * 12.0 ) * 0.16 * y;
        float sx = abs( x + sway );

        // 外層深紫黑煙包覆＋內層暗紫紅焰舌
        float smokeW = mix( 0.88, 0.18, pow( y, 0.74 ) );
        float flameW = mix( 0.62, 0.06, pow( y, 0.84 ) );
        float edgeN = ( n * 0.62 + n2 * 0.38 - 0.42 ) * ( 0.28 + 0.48 * y );
        float smokeShape = smoothstep( smokeW + 0.16, max( 0.0, smokeW - 0.32 ), sx - edgeN );
        float flameShape = smoothstep( flameW + 0.12, max( 0.0, flameW - 0.26 ), sx - edgeN * 0.8 );

        float vFade = smoothstep( 0.0, 0.20, y ) * smoothstep( 1.0, 0.30, y + ( 0.5 - n ) * 0.30 );
        float flick = 0.82 + 0.18 * sin( uTime * 5.4 + vPhase * 19.0 ) * cos( uTime * 3.6 + vPhase * 11.0 );
        float intensity = smokeShape * vFade * flick;

        float a = clamp( intensity * uBatFlameCfg.y, 0.0, 0.86 );
        if ( a < 0.015 ) discard;

        // 外緣深紫黑黑煙 → 中層暗皇家紫 → 內芯暗紫紅（藍天與暗景皆清楚但克制不刺眼）
        float core = clamp( flameShape * ( 1.0 - y * 0.52 ) * ( 0.58 + 0.42 * n2 ), 0.0, 1.0 );
        vec3 col = mix( vec3( 0.05, 0.01, 0.11 ), vec3( 0.36, 0.04, 0.52 ), smoothstep( 0.06, 0.52, core ) );
        col = mix( col, vec3( 0.86, 0.12, 0.46 ) * uBatFlameCfg.z, smoothstep( 0.46, 0.92, core ) );
        gl_FragColor = vec4( col, a );
      }
    `,
  });
}

// ================= 聖光羽翼特效：羽緣亮金輪廓光＋背後中心放射金白光束（god rays） =================
function applyAngelFx(m, { awakened = false, boost = false, uTime }) {
  const hi = awakened || boost;
  const aw = awakened ? 1 : 0;
  // (emMul, rimIntensity, waveGlow, tipBoost)
  const u = {
    uTime,
    uAngelCfg: { value: new THREE.Vector4(
      aw ? 1.44 : (hi ? 1.28 : 1.18),
      aw ? 1.15 : (hi ? 0.88 : 0.74),
      aw ? 0.54 : (hi ? 0.40 : 0.32),
      aw ? 0.32 : (hi ? 0.22 : 0.16)
    ) },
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
        uniform vec4 uAngelCfg;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float _aRad = length( vWingLocal.xy );
        float _aBreath = 0.90 + 0.14 * sin( uTime * 2.0 );
        float _aWave = pow( 0.5 + 0.5 * sin( _aRad * 6.0 - uTime * 2.1 ), 2.6 );
        totalEmissiveRadiance *= ( _aBreath * uAngelCfg.x + _aWave * 0.34 );
        float _aFres = pow( 1.0 - clamp( abs( dot( normalize( normal ), normalize( vViewPosition ) ) ), 0.0, 1.0 ), 1.75 );
        float _aTip = smoothstep( 0.16, 0.86, _aRad );
        vec3 _aGold = mix( vec3( 1.0, 0.80, 0.22 ), vec3( 1.0, 0.97, 0.72 ), _aWave * 0.40 + _aTip * 0.42 + _aFres * 0.26 );
        totalEmissiveRadiance += _aGold * ( _aFres * uAngelCfg.y * _aBreath * ( 0.75 + 0.48 * _aTip ) + _aWave * _aTip * uAngelCfg.z + _aTip * _aTip * uAngelCfg.w );`);
  };
  m.customProgramCacheKey = () => 'wing3d-angel-v3';
  m.needsUpdate = true;
}

// 聖光羽翼：從背後翅膀根部向外放射的金色光線（god rays，收束在翅膀外緣附近柔和淡出）
// 每條格式：[baseAngle, length, width, rotSpeed, phase, pulseFreq, tier(0=主光束,1=細光絲,2=覺醒追加), innerStart]
const ANGEL_GOD_RAYS = [
  // 一般＋覺醒：8 道主光束（長短粗細錯落、緩慢順時針旋轉與交替呼吸）
  [ 0.12, 1.06, 0.28,  0.11, 0.05, 1.65, 0, 0.14],
  [ 0.72, 1.16, 0.30,  0.10, 0.28, 1.45, 0, 0.15],
  [ 1.38, 0.98, 0.24,  0.12, 0.52, 1.80, 0, 0.16],
  [ 2.26, 1.14, 0.30,  0.11, 0.76, 1.55, 0, 0.15],
  [ 2.96, 1.04, 0.28,  0.10, 0.18, 1.70, 0, 0.14],
  [-2.52, 0.92, 0.24,  0.12, 0.41, 1.60, 0, 0.15],
  [-1.62, 0.80, 0.21,  0.11, 0.67, 1.50, 0, 0.16],
  [-0.64, 0.92, 0.24,  0.10, 0.89, 1.75, 0, 0.15],
  // 一般＋覺醒：6 道銳利細光線（緩慢逆時針旋轉、形成動態交錯層次）
  [ 0.42, 1.10, 0.14, -0.17, 0.12, 2.35, 1, 0.13],
  [ 1.06, 0.98, 0.13, -0.19, 0.37, 2.55, 1, 0.15],
  [ 1.86, 0.98, 0.13, -0.16, 0.61, 2.20, 1, 0.15],
  [ 2.62, 1.12, 0.15, -0.18, 0.84, 2.45, 1, 0.13],
  [-2.86, 0.90, 0.13, -0.20, 0.25, 2.60, 1, 0.14],
  [-0.28, 0.92, 0.14, -0.17, 0.72, 2.30, 1, 0.14],
  // 覺醒限定追加：10 道更亮略長的金白聖光束（5 主＋5 細，同樣收在翅膀周圍）
  [ 0.28, 1.16, 0.26,  0.14, 0.14, 1.95, 2, 0.13],
  [ 1.22, 1.02, 0.23,  0.15, 0.46, 2.05, 2, 0.15],
  [ 2.04, 1.04, 0.23,  0.14, 0.79, 1.90, 2, 0.15],
  [ 2.80, 1.16, 0.26,  0.15, 0.33, 2.10, 2, 0.13],
  [-0.96, 0.88, 0.21,  0.14, 0.64, 1.85, 2, 0.15],
  [ 0.58, 1.12, 0.14, -0.22, 0.08, 2.75, 2, 0.13],
  [ 1.68, 0.98, 0.12, -0.21, 0.55, 2.65, 2, 0.15],
  [ 2.44, 1.14, 0.14, -0.23, 0.91, 2.85, 2, 0.13],
  [-2.18, 0.88, 0.12, -0.21, 0.40, 2.50, 2, 0.14],
  [-0.46, 0.92, 0.14, -0.22, 0.77, 2.70, 2, 0.14],
];

let _angelRayGeo = null;
function getAngelRayGeo() {
  if (_angelRayGeo) return _angelRayGeo;
  const total = ANGEL_GOD_RAYS.length;
  const pos = new Float32Array(total * 4 * 3);
  const corner = new Float32Array(total * 4 * 2);
  const ray1 = new Float32Array(total * 4 * 4);
  const ray2 = new Float32Array(total * 4 * 4);
  const idx = new Uint16Array(total * 6);
  const corners = [[0.0, -0.5], [1.0, -0.5], [1.0, 0.5], [0.0, 0.5]];

  ANGEL_GOD_RAYS.forEach((r, q) => {
    const vBase = q * 4;
    for (let k = 0; k < 4; k++) {
      const vi = vBase + k;
      // 翅膀根部（背後中心）起點
      pos[vi * 3] = 0.0; pos[vi * 3 + 1] = 0.16; pos[vi * 3 + 2] = 0.0;
      corner[vi * 2] = corners[k][0]; corner[vi * 2 + 1] = corners[k][1];
      ray1[vi * 4] = r[0]; ray1[vi * 4 + 1] = r[1]; ray1[vi * 4 + 2] = r[2]; ray1[vi * 4 + 3] = r[3];
      ray2[vi * 4] = r[4]; ray2[vi * 4 + 1] = r[5]; ray2[vi * 4 + 2] = r[6]; ray2[vi * 4 + 3] = r[7];
    }
    const iBase = q * 6;
    idx[iBase] = vBase; idx[iBase + 1] = vBase + 1; idx[iBase + 2] = vBase + 2;
    idx[iBase + 3] = vBase; idx[iBase + 4] = vBase + 2; idx[iBase + 5] = vBase + 3;
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aCorner', new THREE.BufferAttribute(corner, 2));
  geo.setAttribute('aRay1', new THREE.BufferAttribute(ray1, 4));
  geo.setAttribute('aRay2', new THREE.BufferAttribute(ray2, 4));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  _angelRayGeo = geo;
  return _angelRayGeo;
}

function createAngelRayMat({ awakened = false, boost = false, uTime, additive = true }) {
  const hi = awakened || boost;
  const aw = awakened ? 1 : 0;
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime,
      // (scaleMul, alphaMul, awakenedFlag, depthPush)
      uRayCfg: { value: new THREE.Vector4(
        aw ? 1.07 : (hi ? 1.03 : 1.0),
        additive
          ? (aw ? 0.98 : (hi ? 0.86 : 0.78))
          : (aw ? 0.56 : (hi ? 0.49 : 0.44)),
        aw ? 1.0 : 0.0,
        additive ? 0.34 : 0.36
      ) },
      uMode: { value: additive ? 1.0 : 0.0 },
    },
    vertexShader: `
      attribute vec2 aCorner;
      attribute vec4 aRay1; // (baseAngle, length, width, rotSpeed)
      attribute vec4 aRay2; // (phase, pulseFreq, tier, innerStart)
      uniform float uTime;
      uniform vec4 uRayCfg;
      varying vec2 vUv;
      varying float vTier;
      varying float vDirWeight;
      varying float vPulse;
      varying float vWorldY;
      void main() {
        float isAwOnly = step( 1.5, aRay2.z );
        if ( isAwOnly > 0.5 && uRayCfg.z < 0.5 ) {
          gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
          vUv = vec2( 0.0 );
          vTier = 0.0;
          vDirWeight = 0.0;
          vPulse = 0.0;
          vWorldY = 1.0;
          return;
        }

        vec3 worldAnchor = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
        float wScale = length( modelMatrix[0].xyz );
        vec3 camRight = normalize( vec3( viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0] ) );
        vec3 camUp = normalize( vec3( viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1] ) );
        vec3 camFwd = normalize( vec3( viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2] ) );

        float ang = aRay1.x + uTime * aRay1.w;
        float ca = cos( ang );
        float sa = sin( ang );

        // 依翅膀外輪廓收束光束長度：斜上翼尖略長、頭頂上方與下方兩側收短，集中在翅膀周圍
        float downMask = smoothstep( 0.08, -0.42, sa );
        float deepDown = smoothstep( -0.48, -0.95, sa );
        float headMask = smoothstep( 0.72, 0.97, sa );
        float lenDirMul = mix( 1.0, 0.60, downMask ) * mix( 1.0, 0.78, deepDown ) * mix( 1.0, 0.56, headMask );
        float alphaDirMul = mix( 1.0, 0.50, downMask ) * mix( 1.0, 0.72, deepDown ) * mix( 1.0, 0.88, headMask );

        float wave = 0.5 + 0.5 * sin( uTime * aRay2.y + aRay2.x * 6.2831853 );
        float pulse = mix( 0.30, 1.0, pow( wave, 1.2 ) );
        float lenBreath = 0.90 + 0.16 * wave;

        float innerR = aRay2.w * uRayCfg.x;
        float rayLen = aRay1.y * uRayCfg.x * lenDirMul * lenBreath;
        // 根部收窄、向外呈放射光束展開
        float wid = aRay1.z * uRayCfg.x * mix( 0.24, 1.18, aCorner.x );

        vec3 rayDir = camRight * ca + camUp * sa;
        vec3 raySide = -camRight * sa + camUp * ca;

        float dist = innerR + aCorner.x * rayLen;
        // 退於角色與雙翼後方並微呈淺錐後傾，各角度皆不蓋住頭與身體
        float depthPush = uRayCfg.w + 0.15 * aCorner.x;
        vec3 offset = ( rayDir * dist + raySide * ( aCorner.y * wid ) - camFwd * depthPush ) * wScale;
        vec3 worldPos = worldAnchor + offset;

        vUv = vec2( aCorner.x, aCorner.y + 0.5 );
        vTier = aRay2.z;
        vDirWeight = alphaDirMul;
        vPulse = pulse;
        vWorldY = worldPos.y;
        gl_Position = projectionMatrix * viewMatrix * vec4( worldPos, 1.0 );
      }
    `,
    fragmentShader: `
      uniform vec4 uRayCfg;
      uniform float uMode;
      varying vec2 vUv;
      varying float vTier;
      varying float vDirWeight;
      varying float vPulse;
      varying float vWorldY;
      void main() {
        float along = vUv.x;
        float across = abs( vUv.y - 0.5 ) * 2.0;
        if ( across >= 0.995 || along <= 0.001 || along >= 0.999 ) discard;

        // 接近地面處平滑淡隱，完全消除與地面交接的硬切線
        float groundFade = smoothstep( 0.06, 0.42, vWorldY );
        if ( groundFade <= 0.005 ) discard;

        float edgeFade = smoothstep( 1.0, 0.65, across );
        float isFine = step( 0.5, vTier ) * ( 1.0 - step( 1.5, vTier ) );

        // 靠近身體處柔和淡入，翅膀外緣維持飽滿亮度後於末端柔和淡出
        float beamL = smoothstep( 0.0, 0.18, along ) * smoothstep( 1.0, 0.24, along );

        if ( uMode < 0.5 ) {
          // 暖金底層光暈：確保在亮藍天背景下仍呈現清晰飽滿的金光色澤
          float softW = pow( clamp( 1.0 - across, 0.0, 1.0 ), 1.65 ) * edgeFade;
          float a = clamp( softW * beamL * vPulse * vDirWeight * groundFade * uRayCfg.y, 0.0, 0.58 );
          if ( a < 0.006 ) discard;
          vec3 col = mix( vec3( 1.0, 0.72, 0.06 ), vec3( 1.0, 0.88, 0.30 ), ( 1.0 - across ) * 0.65 );
          gl_FragColor = vec4( col, a );
          return;
        }

        // 主光束（加色混合）：濃郁金外暈＋耀眼金白光芯
        float outerW = pow( clamp( 1.0 - across, 0.0, 1.0 ), mix( 1.95, 2.35, isFine ) ) * edgeFade;
        float coreW = pow( clamp( 1.0 - across, 0.0, 1.0 ), mix( 5.0, 4.0, isFine ) ) * edgeFade;
        float shape = ( outerW * 0.60 + coreW * 0.76 ) * beamL;
        float a = clamp( shape * vPulse * vDirWeight * groundFade * uRayCfg.y, 0.0, 0.96 );
        if ( a < 0.008 ) discard;

        vec3 warmGold = vec3( 1.0, 0.74, 0.10 );
        vec3 goldWhite = vec3( 1.0, 0.97, 0.68 );
        float coreMix = clamp( coreW * 1.10 + ( 1.0 - along ) * 0.20, 0.0, 1.0 );
        vec3 col = mix( warmGold, goldWhite, coreMix );
        gl_FragColor = vec4( col, a );
      }
    `,
  });
}

// ================= 星辰幻翼特效：翼膜星空流動閃爍＋外圍柔和紫色光暈＋少量附著飄動紫色星塵 =================
function applyStarFx(m, { awakened = false, boost = false, uTime }) {
  const hi = awakened || boost;
  const aw = awakened ? 1 : 0;
  // (emMul, rimIntensity, nebulaFlow, 0)
  const u = {
    uTime,
    uStarCfg: { value: new THREE.Vector4(
      aw ? 1.32 : (hi ? 1.18 : 1.08),
      aw ? 0.50 : (hi ? 0.38 : 0.30),
      aw ? 0.28 : (hi ? 0.20 : 0.14),
      0
    ) },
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
        uniform vec4 uStarCfg;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // 翼膜星空區緩慢流動紫星雲波＋既有星點微閃
        float _sFlow1 = sin( vWingLocal.x * 7.5 + vWingLocal.y * 5.2 - uTime * 1.6 );
        float _sFlow2 = cos( vWingLocal.x * 11.0 - vWingLocal.y * 8.4 + uTime * 2.1 );
        float _sNeb = 0.5 + 0.5 * ( 0.6 * _sFlow1 + 0.4 * _sFlow2 );
        float _sTwink = 0.78 + 0.32 * sin( uTime * 2.8 + vWingLocal.x * 17.0 + vWingLocal.y * 13.0 );
        totalEmissiveRadiance *= ( 0.85 + 0.25 * _sNeb ) * _sTwink * uStarCfg.x;
        // 紫色星雲流動微光只加在翼膜深紫／藍紫區域，保留金色外框
        float _sMem = smoothstep( 0.02, 0.22, diffuseColor.b - diffuseColor.g * 0.55 );
        float _sFres = pow( 1.0 - clamp( abs( dot( normalize( normal ), normalize( vViewPosition ) ) ), 0.0, 1.0 ), 2.2 );
        vec3 _sNebCol = mix( vec3( 0.42, 0.14, 0.92 ), vec3( 0.82, 0.46, 1.0 ), _sNeb );
        totalEmissiveRadiance += _sNebCol * ( _sMem * _sNeb * uStarCfg.z + _sFres * uStarCfg.y );`);
  };
  m.customProgramCacheKey = () => 'wing3d-star-v1';
  m.needsUpdate = true;
}

// 星辰幻翼：單一合併幾何同時繪製「外圍柔和羽化紫色光暈」＋「16 顆附著飄動柔圓紫色星塵」（無硬邊框、無十字星）
// 沿 wing_star.glb 左翼實測輪廓分布的 18 團柔焦紫色外光暈：[x, y, z, radius]
const STAR_LEFT_AURA = [
  [-0.22,  0.46, 0.0, 0.30],
  [-0.42,  0.58, 0.0, 0.34],
  [-0.64,  0.66, 0.0, 0.36],
  [-0.86,  0.71, 0.0, 0.36],
  [-0.84,  0.50, 0.0, 0.34],
  [-0.78,  0.30, 0.0, 0.34],
  [-0.78,  0.17, 0.0, 0.32],
  [-0.60,  0.10, 0.0, 0.32],
  [-0.50, -0.06, 0.0, 0.30],
  [-0.48, -0.26, 0.0, 0.32],
  [-0.50, -0.50, 0.0, 0.34],
  [-0.36, -0.46, 0.0, 0.32],
  [-0.22, -0.36, 0.0, 0.30],
  [-0.14, -0.22, 0.0, 0.26],
  [-0.56,  0.38, 0.0, 0.42], // 上翼中央柔紫補底
  [-0.36,  0.24, 0.0, 0.38],
  [-0.36, -0.20, 0.0, 0.36], // 下翼中央柔紫補底
  [-0.68,  0.46, 0.0, 0.38],
];
// 附著在左翼翼膜與外緣的 16 顆柔圓紫色星塵光點 [x, y, z, size]
const STAR_LEFT_DUST = [
  [-0.24,  0.34,  0.03, 0.064],
  [-0.42,  0.48,  0.03, 0.074],
  [-0.64,  0.56,  0.03, 0.078],
  [-0.86,  0.68,  0.03, 0.084],
  [-0.78,  0.38,  0.03, 0.070],
  [-0.54,  0.28,  0.03, 0.064],
  [-0.36,  0.16,  0.03, 0.060],
  [-0.76,  0.16,  0.03, 0.072],
  [-0.48, -0.10,  0.03, 0.064],
  [-0.48, -0.34,  0.03, 0.072],
  [-0.50, -0.52,  0.03, 0.078],
  [-0.30, -0.36,  0.03, 0.062],
  [-0.20, -0.18,  0.03, 0.060],
  // 背面 (-Z) 也帶一點星塵，3/4 正面看同樣有立體紫光
  [-0.58,  0.46, -0.03, 0.070],
  [-0.38, -0.28, -0.03, 0.064],
  [-0.84,  0.52, -0.03, 0.068],
];

let _starDustGeos = null;
function buildStarDustGeo(mirrorX) {
  const s = mirrorX ? -1 : 1;
  const total = STAR_LEFT_AURA.length + STAR_LEFT_DUST.length;
  const pos = new Float32Array(total * 4 * 3);
  const corner = new Float32Array(total * 4 * 2);
  const params = new Float32Array(total * 4 * 4); // (size, driftAmpOrAuraFlag, phase, hueMix)
  const idx = new Uint16Array(total * 6);
  const cList = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  let q = 0;

  const pushQuad = (ax, ay, az, sz, p1, phase, hueMix) => {
    const vBase = q * 4;
    for (let k = 0; k < 4; k++) {
      const vi = vBase + k;
      pos[vi * 3] = ax; pos[vi * 3 + 1] = ay; pos[vi * 3 + 2] = az;
      corner[vi * 2] = cList[k][0]; corner[vi * 2 + 1] = cList[k][1];
      params[vi * 4] = sz; params[vi * 4 + 1] = p1; params[vi * 4 + 2] = phase; params[vi * 4 + 3] = hueMix;
    }
    const iBase = q * 6;
    idx[iBase] = vBase; idx[iBase + 1] = vBase + 1; idx[iBase + 2] = vBase + 2;
    idx[iBase + 3] = vBase; idx[iBase + 4] = vBase + 2; idx[iBase + 5] = vBase + 3;
    q++;
  };

  // p1 >= 10.0 代表外圍柔和紫色光暈，p1 < 10.0 代表飄動星塵光點（p1 = driftAmp）
  STAR_LEFT_AURA.forEach((a, i) => {
    const phase = (i * 0.173 + (mirrorX ? 0.47 : 0.0)) % 1.0;
    pushQuad(a[0] * s, a[1], a[2], a[3], 20.0, phase, (i % 3) / 2.0);
  });
  STAR_LEFT_DUST.forEach((d, i) => {
    const phase = (i * 0.237 + (mirrorX ? 0.51 : 0.0)) % 1.0;
    const driftAmp = 0.028 + (i % 3) * 0.012;
    pushQuad(d[0] * s, d[1], d[2], d[3], driftAmp, phase, (i % 4) / 3.0);
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aCorner', new THREE.BufferAttribute(corner, 2));
  geo.setAttribute('aParams', new THREE.BufferAttribute(params, 4));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return geo;
}

function getStarDustGeos() {
  if (!_starDustGeos) {
    _starDustGeos = {
      left: buildStarDustGeo(false),
      right: buildStarDustGeo(true),
    };
  }
  return _starDustGeos;
}

function createStarDustMat({ awakened = false, boost = false, uTime }) {
  const hi = awakened || boost;
  const aw = awakened ? 1 : 0;
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime,
      // (sizeMul, dustAlpha, auraAlpha, brightMul)
      uDustCfg: { value: new THREE.Vector4(
        aw ? 1.22 : (hi ? 1.10 : 1.0),
        aw ? 0.90 : (hi ? 0.78 : 0.70),
        aw ? 0.42 : (hi ? 0.34 : 0.28),
        aw ? 1.08 : 1.0
      ) },
    },
    vertexShader: `
      attribute vec2 aCorner;
      attribute vec4 aParams;
      uniform float uTime;
      uniform vec4 uDustCfg;
      varying vec2 vUv;
      varying float vPhase;
      varying float vHue;
      varying float vIsAura;
      void main() {
        float isAura = step( 10.0, aParams.y );
        float phase = aParams.z;
        vPhase = phase;
        vHue = aParams.w;
        vIsAura = isAura;

        vec3 worldAnchor = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
        float wScale = length( modelMatrix[0].xyz );
        vec3 camRight = normalize( vec3( viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0] ) );
        vec3 camUp = normalize( vec3( viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1] ) );
        vec3 camFwd = normalize( vec3( viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2] ) );

        vec3 offset = vec3( 0.0 );
        if ( isAura > 0.5 ) {
          float breath = 0.92 + 0.12 * sin( uTime * 1.9 + phase * 6.283 );
          float sz = aParams.x * uDustCfg.x * breath;
          // 柔焦紫光置於翼膜後方，靠深度測試保留星空本體清晰度、只在翼緣外柔和綻放
          offset = ( camRight * ( aCorner.x * sz ) + camUp * ( aCorner.y * sz ) - camFwd * 0.09 ) * wScale;
        } else {
          float sz = aParams.x * uDustCfg.x;
          float amp = aParams.y;
          float ang = uTime * 1.15 + phase * 6.283185;
          vec3 drift = camRight * ( cos( ang ) * amp ) + camUp * ( sin( ang * 0.85 ) * amp * 1.15 );
          float pulseSz = sz * ( 0.80 + 0.30 * ( 0.5 + 0.5 * sin( uTime * 2.2 + phase * 18.0 ) ) );
          offset = ( drift + camRight * ( aCorner.x * pulseSz ) + camUp * ( aCorner.y * pulseSz ) + camFwd * 0.025 ) * wScale;
        }
        vUv = aCorner + 0.5;
        gl_Position = projectionMatrix * viewMatrix * vec4( worldAnchor + offset, 1.0 );
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec4 uDustCfg;
      varying vec2 vUv;
      varying float vPhase;
      varying float vHue;
      varying float vIsAura;
      void main() {
        float r = length( ( vUv - 0.5 ) * 2.0 );
        if ( r > 1.0 ) discard;
        if ( vIsAura > 0.5 ) {
          // 柔焦高斯羽化紫色光暈（無任何貼紙外框）
          float g = exp( -r * r * 3.5 ) * smoothstep( 1.0, 0.52, r );
          float breath = 0.84 + 0.18 * sin( uTime * 2.0 + vPhase * 6.283 );
          float a = clamp( g * breath * uDustCfg.z, 0.0, 0.50 );
          if ( a < 0.008 ) discard;
          vec3 baseCol = mix( vec3( 0.46, 0.14, 0.96 ), vec3( 0.82, 0.46, 1.0 ), vHue * 0.5 + g * 0.45 );
          gl_FragColor = vec4( baseCol * uDustCfg.w, a );
          return;
        }
        // 純柔圓星塵微光點（不是尖角十字星）
        float glow = exp( -r * r * 3.4 );
        float core = smoothstep( 0.44, 0.0, r );
        float breath = 0.52 + 0.48 * ( 0.5 + 0.5 * sin( uTime * 2.3 + vPhase * 19.0 ) );
        float a = clamp( glow * breath * uDustCfg.y, 0.0, 0.90 );
        if ( a < 0.012 ) discard;
        vec3 baseCol = mix( vec3( 0.58, 0.22, 1.0 ), vec3( 0.88, 0.58, 1.0 ), vHue );
        vec3 col = mix( baseCol, vec3( 0.98, 0.92, 1.0 ), core * 0.72 );
        gl_FragColor = vec4( col * uDustCfg.w, a );
      }
    `,
  });
}
