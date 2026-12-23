// 即時運算粒子旋風特效（劍士旋風斬：一般 / S3 / 覺醒 / 狂戰士火焰）
// 每次施放固定 5 個 draw call（風刃帶、內層氣旋、地面塵土圈、GPU 粒子、GPU 飛石），粒子總數 ≤ 204
// 幾何體共用＋物件池重複使用，不每幀在 JS 更新粒子，開場預編譯避免首發卡頓
import * as THREE from 'three';

const TAU = Math.PI * 2;
const MAX_RIBBONS = 22;   // 0～12 風柱外圈的白色環繞風帶，13～16 地面外圍四道風刃，17～21 夾在風刃之間的白色地面風帶
const RIBBON_SEG_U = 48;
const POINT_COUNT = 180;
const PEBBLE_COUNT = 24;

// 四種等級外觀與比例設定（地面風環對齊實際傷害半徑 3.7 * sr，漏斗立體挺拔不遮蓋全畫面）
const TIER_CFG = {
  lv1: {
    ribbons: 2,
    height: 0.95,
    rBottom: 1.45,
    rTop: 1.95,
    groundR: 3.35,
    wobble: 0.0,
    spinSpeed: 6.9,
    ribbonWidth: 1.0,
    veilOpacity: 0.0,
    ribbonOpacity: 0.98,
    dustOpacity: 0.42,
    flameMode: 0.0,
    doubleLayer: 0.0,
    pointCount: 116,
    pebbleCount: 12,
    pointScale: 0.94,
    cHi: '#ffffff',
    cMid: '#27a8ec',
    cLo: '#0a4fae',
    cVeilHi: '#e6f9ff',
    cVeilMid: '#4ec2ff',
    cVeilLo: '#1868c8',
    cDust: '#e2d6c0',
    cDustEdge: '#b7a488',
    cSpark: '#ffffff',
    cSparkRim: '#2ca8ff',
    cPebHi: '#cdd8e4',
    cPebLo: '#5d6e82',
    flat: 1.0,
  },
  s3: {
    ribbons: 10,
    height: 4.3,
    rBottom: 1.0,
    rTop: 1.95,
    groundR: 3.5,
    wobble: 0.42,
    spinSpeed: 7.8,
    ribbonWidth: 0.86,
    veilOpacity: 0.93,
    ribbonOpacity: 0.94,
    dustOpacity: 0.70,
    flameMode: 0.0,
    doubleLayer: 0.35,
    pointCount: 148,
    pebbleCount: 12,
    pointScale: 1.02,
    cHi: '#effcff',
    cMid: '#36b2ff',
    cLo: '#0f4ec0',
    cVeilHi: '#d4f6ff',
    cVeilMid: '#30a4f8',
    cVeilLo: '#1256c4',
    cDust: '#e2d6c0',
    cDustEdge: '#b7a488',
    cSpark: '#f0fcff',
    cSparkRim: '#2494ff',
    cPebHi: '#b8d0e8',
    cPebLo: '#445e80',
    flat: 0.0,
  },
  gold: {
    ribbons: 13,
    height: 5.1,
    rBottom: 1.12,
    rTop: 2.25,
    groundR: 3.7,
    wobble: 0.52,
    spinSpeed: 8.5,
    ribbonWidth: 0.98,
    veilOpacity: 0.94,
    ribbonOpacity: 0.96,
    dustOpacity: 0.76,
    flameMode: 0.0,
    doubleLayer: 1.0,
    pointCount: 180,
    pebbleCount: 14,
    pointScale: 1.12,
    cHi: '#fffbe0',
    cMid: '#ffbe28',
    cLo: '#a85406',
    cVeilHi: '#fff2b8',
    cVeilMid: '#f8b422',
    cVeilLo: '#b0600c',
    cDust: '#f6e4bc',
    cDustEdge: '#c88622',
    cSpark: '#fffce0',
    cSparkRim: '#ffa814',
    cPebHi: '#ffe484',
    cPebLo: '#8c5410',
    flat: 0.0,
  },
  fire: {
    ribbons: 13,
    height: 5.0,
    rBottom: 1.1,
    rTop: 2.2,
    groundR: 3.7,
    wobble: 0.6,
    spinSpeed: 9.2,
    ribbonWidth: 0.98,
    veilOpacity: 0.94,
    ribbonOpacity: 0.96,
    dustOpacity: 0.80,
    flameMode: 1.0,
    doubleLayer: 0.85,
    pointCount: 180,
    pebbleCount: 14,
    pointScale: 1.18,
    cHi: '#fff29e',
    cMid: '#ff6414',
    cLo: '#9e1408',
    cVeilHi: '#ffbe3c',
    cVeilMid: '#f25210',
    cVeilLo: '#8e1408',
    cDust: '#e2a66e',
    cDustEdge: '#a23210',
    cSpark: '#fff6b4',
    cSparkRim: '#ff4208',
    cPebHi: '#ff8a34',
    cPebLo: '#3e1a12',
    flat: 0.0,
  },
};

function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let SHARED = null;

function buildRibbonGeometry() {
  const segU = RIBBON_SEG_U;
  const vertsPerRibbon = (segU + 1) * 2;
  const totalVerts = MAX_RIBBONS * vertsPerRibbon;
  const totalIdx = MAX_RIBBONS * segU * 6;

  const pos = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const aMeta = new Float32Array(totalVerts * 4); // x: ribbonId, y: phase, z: hStart, w: hSpan
  const idx = new Uint16Array(totalIdx);

  // phase＝起始角、h0＝在風柱上的高度（一圈一圈往上疊）、span：0＝風柱環、1＝地面外圍風刃
  const specs = [
    { phase: 0.0, h0: 0.10, span: 0 },
    { phase: 3.3, h0: 0.95, span: 0 },
    { phase: 2.1, h0: 0.50, span: 0 },
    { phase: 4.4, h0: 0.78, span: 0 },
    { phase: 1.1, h0: 0.30, span: 0 },
    { phase: 5.4, h0: 0.64, span: 0 },
    { phase: 0.7, h0: 1.00, span: 0 },
    { phase: 2.7, h0: 0.20, span: 0 },
    { phase: 5.9, h0: 0.86, span: 0 },
    { phase: 1.6, h0: 0.40, span: 0 },
    { phase: 3.9, h0: 0.71, span: 0 },
    { phase: 0.4, h0: 0.57, span: 0 },
    { phase: 4.9, h0: 0.92, span: 0 },
    { phase: 0.0, h0: 0, span: 1 },
    { phase: 1.5708, h0: 0, span: 1 },
    { phase: 3.1416, h0: 0, span: 1 },
    { phase: 4.7124, h0: 0, span: 1 },
    { phase: 0.9, h0: 0.10, span: 1 },   // 地面白風帶：h0＝離中心遠近（0.1 最外～1 最內）
    { phase: 2.3, h0: 0.45, span: 1 },
    { phase: 3.6, h0: 0.75, span: 1 },
    { phase: 4.8, h0: 0.28, span: 1 },
    { phase: 5.9, h0: 0.95, span: 1 },
  ];

  let vOff = 0;
  let iOff = 0;
  for (let r = 0; r < MAX_RIBBONS; r++) {
    const sp = specs[r];
    const baseV = vOff;
    for (let i = 0; i <= segU; i++) {
      const u = i / segU;
      for (let side = 0; side < 2; side++) {
        pos[vOff * 3] = 0;
        pos[vOff * 3 + 1] = 0;
        pos[vOff * 3 + 2] = 0;
        uv[vOff * 2] = u;
        uv[vOff * 2 + 1] = side;
        aMeta[vOff * 4] = r;
        aMeta[vOff * 4 + 1] = sp.phase;
        aMeta[vOff * 4 + 2] = sp.h0;
        aMeta[vOff * 4 + 3] = sp.span;
        vOff++;
      }
      if (i < segU) {
        const a = baseV + i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        idx[iOff++] = a; idx[iOff++] = c; idx[iOff++] = b;
        idx[iOff++] = b; idx[iOff++] = c; idx[iOff++] = d;
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('aMeta', new THREE.BufferAttribute(aMeta, 4));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.8, 0), 9);
  return geo;
}

function buildVeilGeometry() {
  // position.x＝相對鏡頭的角度（0＝正面、±PI＝背面）、position.y＝高度；索引由背面排到正面，半透明疊色順序固定不閃爍
  const radSegs = 48, hSegs = 20, pos = [], idx = [];
  for (let i = 0; i <= radSegs; i++) for (let j = 0; j <= hSegs; j++) pos.push((i / radSegs * 2 - 1) * Math.PI, j / hSegs, 0);
  const cols = Array.from({ length: radSegs }, (_, i) => i).sort((a, b) => Math.abs(b + 0.5 - radSegs / 2) - Math.abs(a + 0.5 - radSegs / 2));
  const st = hSegs + 1;
  for (const i of cols) for (let j = 0; j < hSegs; j++) { const a = i * st + j, b = a + 1, c = a + st, d = c + 1; idx.push(a, b, c, b, d, c); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.8, 0), 9);
  return geo;
}

function buildGroundRingGeometry() {
  const segs = 48;
  const rings = 5;
  const verts = (segs + 1) * (rings + 1);
  const pos = new Float32Array(verts * 3);
  const uv = new Float32Array(verts * 2);
  const idx = [];
  let vi = 0;
  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * TAU;
      pos[vi * 3] = Math.cos(a);
      pos[vi * 3 + 1] = t;
      pos[vi * 3 + 2] = Math.sin(a);
      uv[vi * 2] = s / segs;
      uv[vi * 2 + 1] = t;
      vi++;
    }
  }
  const stride = segs + 1;
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 9);
  return geo;
}

function buildPointsGeometry() {
  const R = makeRng(20261224);
  const pos = new Float32Array(POINT_COUNT * 3);
  const aSeed = new Float32Array(POINT_COUNT * 4);
  const aKind = new Float32Array(POINT_COUNT); // 0=光點/火星, 1=細碎風絲, 2=底部塵土
  const aRank = new Float32Array(POINT_COUNT);

  for (let i = 0; i < POINT_COUNT; i++) {
    pos[i * 3] = 0; pos[i * 3 + 1] = 0; pos[i * 3 + 2] = 0;
    aSeed[i * 4] = R() * TAU;
    aSeed[i * 4 + 1] = R();
    aSeed[i * 4 + 2] = 0.65 + R() * 0.75;
    aSeed[i * 4 + 3] = 0.62 + R() * 0.76;
    const m = i % 10;
    // 40% 光點/火星, 35% 細碎風絲, 25% 底部塵土
    aKind[i] = (m === 0 || m === 2 || m === 5 || m === 8) ? 0
      : (m === 1 || m === 4 || m === 6 || m === 9) ? 1
      : 2;
    aRank[i] = i / POINT_COUNT;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 4));
  geo.setAttribute('aKind', new THREE.BufferAttribute(aKind, 1));
  geo.setAttribute('aRank', new THREE.BufferAttribute(aRank, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.8, 0), 9);
  return geo;
}

function buildPebbleGeometry() {
  const base = new THREE.DodecahedronGeometry(0.165, 0);
  const p = base.attributes.position;
  for (let i = 0; i < p.count; i++) {
    p.setXYZ(i, p.getX(i) * 1.18, p.getY(i) * 0.76, p.getZ(i) * 0.94);
  }
  base.computeVertexNormals();

  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  geo.attributes.position = base.attributes.position;
  geo.attributes.normal = base.attributes.normal;

  const R = makeRng(88421);
  const aInstSeed = new Float32Array(PEBBLE_COUNT * 4);
  for (let i = 0; i < PEBBLE_COUNT; i++) {
    aInstSeed[i * 4] = R() * TAU;
    aInstSeed[i * 4 + 1] = R();
    aInstSeed[i * 4 + 2] = 0.72 + R() * 0.65;
    aInstSeed[i * 4 + 3] = 0.72 + R() * 0.66;
  }
  geo.setAttribute('aInstSeed', new THREE.InstancedBufferAttribute(aInstSeed, 4));
  geo.instanceCount = PEBBLE_COUNT;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2.8, 0), 9);
  return geo;
}

function getShared() {
  if (!SHARED) {
    SHARED = {
      ribbonGeo: buildRibbonGeometry(),
      veilGeo: buildVeilGeometry(),
      groundGeo: buildGroundRingGeometry(),
      pointsGeo: buildPointsGeometry(),
      pebbleGeo: buildPebbleGeometry(),
    };
  }
  return SHARED;
}

// ---------- 共用 GLSL 漏斗曲線 ----------
const FUNNEL_GLSL = /* glsl */ `
float funnelRadius(float h, float rBot, float rTop) {
  float t = clamp(h, 0.0, 1.0);
  // 直立風柱：中下段幾乎等寬，只有頂端稍微張開
  float curve = t * 0.58 + pow(t, 4.0) * 0.42;
  return mix(rBot, rTop, curve);
}

vec2 funnelAxis(float h, float time, float wobble) {
  // 風柱中心線：底部釘在主角腳下，往上像蛇一樣扭、頂端甩得最大；幾個不成倍數的頻率疊加，看不出規律
  float t = clamp(h, 0.0, 1.0);
  float amp = (t * 0.45 + t * t * 0.75) * wobble;
  return vec2(sin(time * 4.3 - t * 4.6) + 0.55 * sin(time * 7.1 - t * 8.3 + 1.7),
              cos(time * 3.7 - t * 4.1) * 0.8 + 0.45 * sin(time * 6.3 - t * 7.4 + 0.6)) * amp;
}

// 風柱粗細忽大忽小（隨高度與時間），一圈一圈互相錯開
float gust(float h, float time) {
  return 1.0 + 0.10 * sin(h * 7.0 - time * 6.7) + 0.07 * sin(h * 15.0 - time * 9.1 + 2.0);
}
`;

// ---------- 1. 螺旋彎月風刃帶 Shader ----------
const RIBBON_VERT = /* glsl */ `
uniform float uTime;
uniform float uGrow;
uniform float uScatter;
uniform float uHeight;
uniform float uRBot;
uniform float uRTop;
uniform float uWobble;
uniform float uSpinSpeed;
uniform float uRibbonCount;
uniform float uRibbonWidth;
uniform float uFlameMode;
uniform float uGroundR;
uniform float uFlat;
uniform vec3 uCamLocal;

attribute vec4 aMeta; // x: id, y: phase, z: h0, w: 0 風柱環／1 地面風刃

varying vec2 vUv;
varying float vH;
varying float vId;
varying float vFrontMask;
varying float vActive;

${FUNNEL_GLSL}

void main() {
  float id = aMeta.x;
  float phase = aMeta.y;
  float h0 = aMeta.z;
  float hSpan = aMeta.w;

  float gw = step(16.5, id);   // 地面白風帶（一般等級不用）
  vActive = max(step(id + 0.5, uRibbonCount), hSpan) * (1.0 - gw * uFlat);
  vUv = uv;
  vId = id;

  if (vActive < 0.5) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vH = 0.0;
    vFrontMask = 1.0;
    return;
  }

  float u = uv.x;
  float v = uv.y;

  float outer = hSpan;
  float vSigned = (v - 0.5) * 2.0;
  float g = 0.30 + 0.70 * uGrow;
  // 彎月：頭端飽滿、尾端拉長變細
  float crescent = pow(sin(pow(clamp(u, 0.001, 0.999), 0.62) * 3.14159265), 0.8);
  float flick = uFlameMode * sin(u * 20.0 - uTime * 21.0 + id * 2.1) * 0.05 * crescent;

  // 風柱環：接近水平、繞約 3/4 圈，微微上揚
  float hC = clamp(h0 + (u - 0.5) * 0.09, 0.03, 1.04);
  float angC = phase - uTime * uSpinSpeed * (1.0 + mod(id * 1.7, 3.0) * 0.16) + u * mix(5.0, 4.2, uFlat);
  float wC = uRibbonWidth * crescent * mix(0.62 + 0.38 * sin(id * 2.4 + 1.0) * sin(id * 2.4 + 1.0), 1.0, uFlat);
  float rC = funnelRadius(hC, uRBot, uRTop) * mix(1.10 + 0.10 * hC, 1.0, uFlat) + vSigned * wC * mix(0.42, 0.75, uFlat) + 0.10 * sin(u * 3.14159) + flick;
  float wild = 1.0 - uFlat;
  rC *= mix(1.0, gust(hC, uTime), wild);
  rC += wild * (0.16 + 0.16 * sin(uTime * 5.3 + id * 2.7) + 0.34 * u * u * (0.5 + 0.5 * sin(id * 4.1)));   // 尾端往外甩開
  float yC = wild * (0.22 + 0.10 * hC) * sin(angC + id * 2.3 + uTime * 2.1) + hC * uHeight + vSigned * wC * mix(0.42, 0.22, uFlat);

  // 地面外圍風刃：四道大彎刀，貼著傷害範圍外圈轉
  float angO = phase - uTime * uSpinSpeed * mix(0.62, 0.74 + 0.16 * h0, gw) + u * mix(mix(1.45, 1.9, uFlat), 2.7, gw);
  float wO = mix(mix(0.95, 1.05, uFlat), 0.34, gw) * crescent;
  float rO = uGroundR * (mix(0.90, 1.0 - 0.36 * h0, gw) - 0.10 * u) + gw * 0.10 * sin(u * 9.0 - uTime * 4.0 + id) + vSigned * wO * 0.8;
  float yO = mix(0.42, 0.62, uFlat) + gw * (0.14 + 0.12 * sin(uTime * 3.0 + id * 2.0)) + vSigned * wO * 0.42 + 0.16 * sin(u * 3.14159);

  float ang = mix(angC, angO, outer);
  float r = mix(rC, rO, outer) * g + uScatter * (0.9 + hC * 0.9);
  float y = max(0.09, mix(yC, yO, outer) * g + uScatter * 0.3 * hC);
  vH = mix(hC, 0.5, outer);

  vec2 axis = funnelAxis(hC, uTime, uWobble * (1.0 - outer));
  vec3 pos = vec3(axis.x + cos(ang) * r, y, axis.y + sin(ang) * r);

  // 背面的風帶藏到風柱後面（頂口看得進去的除外），前面不透過來
  vec2 camDir = normalize(uCamLocal.xz + vec2(0.0001, 0.0001));
  float facingCam = dot(vec2(cos(ang), sin(ang)), camDir);
  float backC = mix(smoothstep(-0.30, 0.10, facingCam), 1.0, smoothstep(0.86, 0.96, hC));
  float backO = smoothstep(-0.92, -0.70, facingCam);
  vFrontMask = mix(mix(backC, backO, outer), 1.0, uFlat);

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const RIBBON_FRAG = /* glsl */ `
uniform float uTime;
uniform float uFade;
uniform float uOpacity;
uniform float uFlameMode;
uniform float uDoubleLayer;
uniform float uFlat;
uniform vec3 uColHi;
uniform vec3 uColMid;
uniform vec3 uColLo;

varying vec2 vUv;
varying float vH;
varying float vId;
varying float vFrontMask;
varying float vActive;

void main() {
  if (vActive < 0.5) discard;
  float u = vUv.x;
  float v = vUv.y;

  float endFade = smoothstep(0.0, 0.13, u) * smoothstep(1.0, 0.85, u);
  float edgeFade = smoothstep(0.0, 0.20, v) * smoothstep(1.0, 0.80, v);

  // 沿螺旋快速流動的卡通風紋
  float flow1 = sin(u * 26.0 - uTime * 16.5 + vId * 1.9 + v * 3.0);
  float flow2 = sin(u * 46.0 - uTime * 24.0 - v * 5.2 + vId * 3.7);
  float streak = 0.74 + 0.18 * flow1 + 0.08 * flow2;

  float flameEdge = 1.0;
  if (uFlameMode > 0.5) {
    float lick = 0.5 + 0.5 * sin(u * 30.0 - uTime * 26.0 + vId * 2.4);
    flameEdge = smoothstep(0.06, 0.36, v + lick * 0.24) * smoothstep(1.0, 0.56 - lick * 0.22, v);
    streak = mix(streak, 0.86 + 0.32 * lick, 0.58);
  }

  // 鮮明卡通三階明暗：底緣深色勾出立體（淺色背景清晰）、中段飽滿主色、上脊明亮風刃光邊
  float ridge = smoothstep(0.42, 0.88, v) * (0.72 + 0.28 * streak);
  vec3 col = mix(uColLo, uColMid, smoothstep(0.06, 0.54, v + vH * 0.20));
  col = mix(col, uColHi, smoothstep(0.50, 0.90, ridge));

  if (vId > 12.5 || uFlat > 0.5) {   // 刀光：俐落彎刀，深色內緣、主色刀身、亮白外緣，不出現斷續條紋
    edgeFade = smoothstep(0.0, 0.10, v) * smoothstep(1.0, 0.93, v);
    streak = 0.95 + 0.05 * flow1; flameEdge = 1.0;
    float grain = 0.10 * sin(v * 23.0 + u * 7.0 - uTime * 5.0);
    col = mix(uColLo, uColMid, smoothstep(0.08, 0.52, v + grain));
    col = mix(col, uColHi, smoothstep(0.62, 0.86, v + grain));
  }
  float soft = 1.0;
  if (vId > 12.5 && uFlat < 0.5) {   // 地面風刃：顏色放淡、半透明，刀身裡夾一絲一絲的白風；17 號以後整條是白風帶
    vec3 white = mix(uColHi, vec3(1.0), 0.72);
    if (vId > 16.5) {
      col = mix(uColMid, white, smoothstep(0.12, 0.32, v));
      soft = 0.90;
    } else {
      float wisp = smoothstep(0.55, 0.95, sin(v * 19.0 + 1.6 * sin(u * 5.0 - uTime * 4.0 + vId)));
      vec3 tint = mix(mix(uColMid, uColLo, 0.10), white, 0.20 + 0.25 * v);   // 不用深色內緣，整片柔和
      col = mix(tint, white, wisp * 0.90);
      soft = mix(0.66, 0.88, wisp);
    }
  }
  // 風柱外圈的環是亮白色的風，地面風刃與一般等級維持主色
if (vId < 12.5 && uFlat < 0.5) {   // 白色風帶：帶身實白、下緣留一道主色細邊，淺色地板上也看得出來
    edgeFade = smoothstep(0.0, 0.10, v) * smoothstep(1.0, 0.88, v);
    streak = 0.96 + 0.04 * flow1; flameEdge = 1.0;
    vec3 white = mix(uColHi, vec3(1.0), 0.72);
    col = mix(mix(uColMid, uColLo, 0.25), white, smoothstep(0.16, 0.34, v + 0.05 * flow2));
  }

  if (uDoubleLayer > 0.5) {
    float glint = smoothstep(0.62, 0.96, 0.5 + 0.5 * sin(u * 16.0 - uTime * 13.0 + vId * 1.7));
    col = mix(col, uColHi * 1.10, glint * 0.32);
  }

  float alpha = endFade * edgeFade * flameEdge * clamp(streak, 0.42, 1.0) * uOpacity * uFade * vFrontMask * soft;
  if (alpha < 0.01) discard;

  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// ---------- 2. 內層立體漏斗氣旋主體 Shader（呈現緊實飽滿的卡通龍捲風輪廓） ----------
const VEIL_VERT = /* glsl */ `
uniform float uTime;
uniform float uGrow;
uniform float uScatter;
uniform float uHeight;
uniform float uRBot;
uniform float uRTop;
uniform float uWobble;
uniform float uSpinSpeed;
uniform float uFlameMode;
uniform vec3 uCamLocal;

varying vec2 vUv;
varying float vH;
varying float vFrontMask;
varying float vRim;

${FUNNEL_GLSL}

void main() {
  float h = clamp(position.y, 0.0, 1.0);
  vH = h;
  float ang = atan(uCamLocal.z, uCamLocal.x) + position.x;
  float ang0 = ang + uTime * uSpinSpeed * 0.78;   // 幾何固定朝鏡頭，只有花紋在轉
  vUv = vec2(ang0 / 6.2831853, h);

  // 漏斗壁輕微螺旋鼓脹，呈現手繪卡通氣旋一圈一圈堆疊的立體感
  float coilBulge = 1.0 + 0.045 * sin(h * 48.0 + ang0 - uTime * 6.0);
  float flameWarp = gust(h, uTime) + 0.05 * sin(ang0 * 2.0 + h * 11.0 - uTime * 4.0) * (0.3 + h) + uFlameMode * 0.02 * sin(ang0 * 5.0 - uTime * 18.0 + h * 9.0) * (0.3 + 0.7 * h);

  float r = funnelRadius(h, uRBot * 0.88, uRTop * 0.90) * (0.28 + 0.72 * uGrow) * coilBulge * flameWarp + uScatter * (0.85 + h * 1.25);
  float y = max(0.09, (0.05 + h * 0.95) * uHeight * (0.26 + 0.74 * uGrow) + uScatter * 0.35 * h);

  vec2 axis = funnelAxis(h, uTime, uWobble * (1.0 - 0.35 * uScatter));
  vec3 pos = vec3(axis.x + cos(ang) * r, y, axis.y + sin(ang) * r);

  vec2 camDir = normalize(uCamLocal.xz + vec2(0.0001, 0.0001));
  vec2 radDir = normalize(pos.xz - axis + vec2(0.0001, 0.0001));
  float facingCam = dot(radDir, camDir);

  vRim = 1.0 - abs(facingCam);
  // 主角臉與身體前側（含俯角視線投影）保持通透，左右兩側與後方氣旋壁濃郁立體
  float heroWindow = smoothstep(0.55, 0.95, facingCam) * smoothstep(0.15, 0.7, pos.y) * (1.0 - smoothstep(1.7, 2.6, pos.y));
  vFrontMask = mix(1.0, 0.52, heroWindow);

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const VEIL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uFade;
uniform float uVeilOpacity;
uniform float uFlameMode;
uniform float uDoubleLayer;
uniform vec3 uColHi;
uniform vec3 uColMid;
uniform vec3 uColLo;

varying vec2 vUv;
varying float vH;
varying float vFrontMask;
varying float vRim;

void main() {
  float a = vUv.x * 6.2831853;
  // 多層無縫螺旋氣旋帶（角頻率皆為整數，零接縫）
  float hh = vH + 0.026 * sin(a - uTime * 2.0 + vH * 5.0) + 0.020 * sin(a * 2.0 - uTime * 3.0 + vH * 9.0) + 0.05 * vH * vH;   // 疏密不一，避免像彈簧
  float w1 = sin(a + hh * 48.0 - uTime * 6.0);
  float w2 = sin(a * 2.0 + hh * 83.0 - uTime * 9.0 + 1.2);
  float w3 = sin(a * 3.0 + hh * 22.0 - uTime * 4.0 + 2.5);
  float wave = w1 * 0.42 + w2 * 0.30 + w3 * 0.28;

  // 保留連續半透明氣旋基底＋鮮明螺旋亮帶，形成紮實卡通龍捲風體積
  float coil = smoothstep(-0.55, 0.68, wave);
  float body = 0.80 + 0.20 * coil;

  // 頂部旋渦冠口加亮加厚，強化上寬下窄漏斗輪廓
  float crown = smoothstep(0.68, 0.90, vH) * smoothstep(1.0, 0.88, vH);
  body = clamp(body + crown * 0.35, 0.0, 1.0);

  if (uDoubleLayer > 0.1) {
    float extra = smoothstep(0.10, 0.85, sin(a * 2.0 + vH * 46.0 - uTime * 9.0));
    body = max(body, extra * 0.85 * uDoubleLayer);
  }

  float vFade = smoothstep(0.0, 0.10, vH) * smoothstep(1.0, 0.93, vH);
  float rimBoost = 0.90 + 0.10 * vRim;

  // 卡通層次明暗：暗槽 -> 飽滿中色 -> 亮脊高光
  vec3 col = mix(uColLo, uColMid, smoothstep(0.05, 0.75, coil * 0.80 + vH * 0.25));
  col = mix(col, uColHi, smoothstep(0.80, 1.02, coil + crown * 0.25) * 0.85);
  if (!gl_FrontFacing) {
    col = mix(col, uColLo, 0.26);
  }
  if (uFlameMode > 0.5) {
    float hot = smoothstep(0.52, 0.95, coil) * (1.0 - vH * 0.35);
    col = mix(col, vec3(1.0, 0.94, 0.58), hot * 0.40);
  }

  float alpha = body * vFade * rimBoost * uVeilOpacity * uFade * vFrontMask;
  if (alpha < 0.01) discard;

  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// ---------- 3. 地面捲動塵土與氣流圈 Shader（對齊實際傷害半徑 3.7*sr） ----------
const GROUND_VERT = /* glsl */ `
uniform float uGrow;
uniform float uScatter;
uniform float uGroundR;

varying vec2 vUv;
varying float vRad;

void main() {
  vUv = uv;
  float t = position.y;
  vRad = t;
  float rIn = 0.58 * (0.4 + 0.6 * uGrow);
  float rOut = uGroundR * (0.32 + 0.68 * uGrow) + uScatter * 0.95;
  float r = mix(rIn, rOut, t);
  float y = 0.08 + sin(t * 3.14159265) * 0.12 * (1.0 - uScatter * 0.5);
  vec3 pos = vec3(position.x * r, y, position.z * r);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const GROUND_FRAG = /* glsl */ `
uniform float uTime;
uniform float uFade;
uniform float uDustOpacity;
uniform float uFlameMode;
uniform vec3 uColDust;
uniform vec3 uColEdge;
uniform vec3 uColHi;

varying vec2 vUv;
varying float vRad;

void main() {
  float a = vUv.x * 6.2831853;
  float swirl1 = sin(a * 4.0 + vRad * 10.0 - uTime * 12.0);
  float swirl2 = sin(a * 7.0 + vRad * 16.0 - uTime * 17.5 + 1.1);
  float puff = 0.5 + 0.5 * (swirl1 * 0.65 + swirl2 * 0.35);

  float radFade = smoothstep(0.0, 0.22, vRad) * smoothstep(1.0, 0.62, vRad);
  float outerArc = smoothstep(0.62, 0.84, vRad) * smoothstep(1.0, 0.87, vRad) * smoothstep(0.28, 0.82, swirl1 * 0.5 + 0.5);

  vec3 col = mix(uColDust, uColEdge, smoothstep(0.28, 0.86, vRad));
  col = mix(col, uColHi, outerArc * 0.58);
  if (uFlameMode > 0.5) {
    float ember = smoothstep(0.48, 0.90, puff) * (1.0 - vRad * 0.4);
    col = mix(col, vec3(1.0, 0.72, 0.22), ember * 0.52);
  }

  float alpha = (smoothstep(0.20, 0.80, puff) * radFade * 0.72 + outerArc * 0.60) * uDustOpacity * uFade;
  if (alpha < 0.01) discard;

  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// ---------- 4. GPU 粒子系統（實心柔光粒子/火星 + 細碎風絲 + 底部往外捲塵土） ----------
const POINTS_VERT = /* glsl */ `
uniform float uTime;
uniform float uGrow;
uniform float uScatter;
uniform float uFade;
uniform float uHeight;
uniform float uRBot;
uniform float uRTop;
uniform float uGroundR;
uniform float uWobble;
uniform float uSpinSpeed;
uniform float uActiveRatio;
uniform float uPointScale;
uniform float uPixelScale;
uniform float uFlameMode;

attribute vec4 aSeed;
attribute float aKind;
attribute float aRank;

varying float vKind;
varying float vLife;
varying float vRot;
varying float vRand;
varying float vAlpha;

${FUNNEL_GLSL}

void main() {
  vKind = aKind;
  vRand = aSeed.w;

  if (aRank > uActiveRatio) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vLife = 0.0;
    vRot = 0.0;
    vAlpha = 0.0;
    return;
  }

  float ang0 = aSeed.x;
  float phase = aSeed.y;
  float spd = aSeed.z;
  float sz = aSeed.w;

  vec3 pos = vec3(0.0);
  float ptWorldSize = 0.24;
  float life = 0.5;
  float localAlpha = 1.0;

  if (aKind < 0.5) {
    // Kind 0: 螺旋上升的俐落光點／火星（小巧實心發亮，絕不空心泡泡、絕無十字星芒）
    float climbRate = (uFlameMode > 0.5 ? 0.96 : 0.72) * spd;
    life = fract(phase + uTime * climbRate);
    float h = clamp(life * (0.35 + 0.65 * uGrow), 0.05, 1.08);
    float ang = ang0 - uTime * uSpinSpeed * (1.0 + 0.35 * spd) + life * 5.6;
    float r = funnelRadius(min(h, 1.0), uRBot * 0.95, uRTop * 1.12) * (0.32 + 0.68 * uGrow) * (0.86 + 0.32 * sz);
    r += uFlameMode * life * 0.55 + uScatter * (1.35 + sz * 1.1);
    vec2 axis = funnelAxis(min(h, 1.0), uTime, uWobble * (1.0 - 0.35 * uScatter));
    float y = max(0.15, h * uHeight * (0.32 + 0.68 * uGrow) + uScatter * (0.65 + life * 0.9));
    pos = vec3(axis.x + cos(ang) * r, y, axis.y + sin(ang) * r);
    // 尺寸精巧俐落：火焰火星略大更耀眼，一般光點如螢火氣旋微粒
    ptWorldSize = (uFlameMode > 0.5 ? 0.39 : 0.24) * sz * uPointScale * (0.74 + 0.42 * sin(life * 3.14159265));
    vRot = -ang * 0.25 + 0.35 * (sz - 1.0);
    localAlpha = smoothstep(0.0, 0.12, life) * smoothstep(1.0, 0.64, life);
  } else if (aKind < 1.5) {
    // Kind 1: 細碎彎月風絲（高速環繞的柔滑風弧）
    life = fract(phase + uTime * 0.88 * spd);
    float h = clamp((0.10 + life * 0.88) * (0.32 + 0.68 * uGrow), 0.08, 1.0);
    float ang = ang0 - uTime * uSpinSpeed * (1.22 + 0.28 * spd) + life * 6.4;
    float r = funnelRadius(h, uRBot * 0.98, uRTop * 1.12) * (0.32 + 0.68 * uGrow) * (0.88 + 0.28 * sz) + uScatter * 1.55;
    vec2 axis = funnelAxis(h, uTime, uWobble * (1.0 - 0.35 * uScatter));
    float y = max(0.18, h * uHeight * (0.28 + 0.72 * uGrow) + uScatter * 0.50);
    pos = vec3(axis.x + cos(ang) * r, y, axis.y + sin(ang) * r);
    ptWorldSize = 0.74 * sz * uPointScale;
    vRot = -ang * 0.35 + uTime * 2.2 + phase * 6.283;
    localAlpha = smoothstep(0.0, 0.14, life) * smoothstep(1.0, 0.74, life) * 0.92;
  } else {
    // Kind 2: 底部往外捲的蓬鬆卡通塵土雲
    life = fract(phase + uTime * 0.90 * spd);
    float radial = pow(life, 0.78);
    float ang = ang0 - uTime * uSpinSpeed * 0.82 - radial * 2.8;
    float r = mix(uRBot * 0.75, uGroundR * 1.04, radial) * (0.35 + 0.65 * uGrow) + uScatter * 1.15;
    float y = 0.18 + sin(life * 2.6) * (0.48 + 0.26 * sz) * (0.4 + 0.6 * uGrow) + uScatter * 0.30;
    pos = vec3(cos(ang) * r, max(0.16, y), sin(ang) * r);
    ptWorldSize = (0.58 + radial * 0.50) * sz * uPointScale;
    vRot = ang0 + uTime * 2.4 * spd;
    localAlpha = smoothstep(0.0, 0.16, life) * smoothstep(1.0, 0.56, life) * 0.72;
  }

  vLife = life;
  vAlpha = localAlpha * uFade;

  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = clamp(ptWorldSize * uPixelScale / max(1.0, -mvPosition.z), 2.0, 76.0);
}
`;

const POINTS_FRAG = /* glsl */ `
uniform float uFlameMode;
uniform vec3 uColSpark;
uniform vec3 uColSparkRim;
uniform vec3 uColMid;
uniform vec3 uColHi;
uniform vec3 uColDust;
uniform vec3 uColDustEdge;

varying float vKind;
varying float vLife;
varying float vRot;
varying float vRand;
varying float vAlpha;

void main() {
  if (vAlpha < 0.01) discard;
  vec2 p = gl_PointCoord - 0.5;
  float alpha = 0.0;
  vec3 col = uColHi;

  if (vKind < 0.5) {
    if (uFlameMode > 0.5) {
      // 火焰火星：俐落微斜水滴／火花形狀（無十字星芒），亮黃橘核＋熾紅尾
      float c = cos(vRot), s = sin(vRot);
      vec2 rp = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
      vec2 ep = vec2(rp.x * 1.85, rp.y * 1.05);
      float d = length(ep) * 2.0;
      if (d > 1.0) discard;
      float glow = exp(-d * d * 2.6) * smoothstep(1.0, 0.45, d);
      vec3 emberBody = mix(vec3(1.0, 0.62, 0.08), vec3(0.95, 0.18, 0.02), clamp(vLife * 1.05, 0.0, 1.0));
      col = mix(emberBody, vec3(1.0, 0.96, 0.62), smoothstep(0.62, 0.0, d));
      alpha = glow * 0.96;
    } else {
      // 飽滿實心柔光微粒（無空心泡泡感、無十字星芒）：高飽和光核＋自然柔暈
      float d = length(p) * 2.0;
      if (d > 1.0) discard;
      float soft = exp(-d * d * 2.8) * smoothstep(1.0, 0.42, d);
      vec3 coreCol = mix(uColSparkRim, uColSpark, 0.45 + 0.55 * smoothstep(0.55, 0.0, d));
      col = mix(uColSparkRim, coreCol, smoothstep(0.95, 0.15, d));
      alpha = soft * 0.94;
    }
  } else if (vKind < 1.5) {
    // 細碎彎月風絲（纖細流線弧）
    float c = cos(vRot), s = sin(vRot);
    vec2 rp = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
    float bend = rp.x * rp.x * 1.25;
    float dy = abs(rp.y - bend + 0.06);
    float taper = smoothstep(0.48, 0.04, abs(rp.x));
    float stroke = smoothstep(0.115 * taper + 0.014, 0.012, dy) * taper;
    if (stroke < 0.02) discard;
    col = mix(uColMid, uColHi, smoothstep(0.22, 0.85, stroke));
    alpha = stroke * 0.90;
  } else {
    // 底部柔和蓬鬆卡通塵土雲
    float c = cos(vRot), s = sin(vRot);
    vec2 rp = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
    float d1 = length(rp - vec2(-0.11, -0.02)) * 2.45;
    float d2 = length(rp - vec2(0.12, 0.05)) * 2.65;
    float d3 = length(rp - vec2(0.0, -0.10)) * 2.75;
    float d = min(d1, min(d2, d3));
    if (d > 1.0) discard;
    float body = smoothstep(1.0, 0.30, d);
    float shade = smoothstep(-0.28, 0.28, -p.y);
    col = mix(uColDustEdge, uColDust, 0.35 + 0.65 * shade);
    alpha = body * 0.68;
  }

  float outA = alpha * vAlpha;
  if (outA < 0.01) discard;
  gl_FragColor = vec4(col, outA);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// ---------- 5. GPU 被捲起的小石塊 Instanced Shader ----------
const PEBBLE_VERT = /* glsl */ `
uniform float uTime;
uniform float uGrow;
uniform float uScatter;
uniform float uHeight;
uniform float uRBot;
uniform float uRTop;
uniform float uWobble;
uniform float uSpinSpeed;

attribute vec4 aInstSeed;

varying vec3 vNormalDir;
varying float vFadeLocal;

${FUNNEL_GLSL}

mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c); }
mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, -s, 0.0, s, c); }

void main() {
  float ang0 = aInstSeed.x;
  float phase = aInstSeed.y;
  float spd = aInstSeed.z;
  float sz = aInstSeed.w;

  float life = fract(phase + uTime * 0.58 * spd);
  float h = clamp((0.05 + life * 0.72) * (0.32 + 0.68 * uGrow), 0.05, 0.88);
  float ang = ang0 - uTime * uSpinSpeed * (0.88 + 0.32 * spd) + life * 4.8;
  float r = funnelRadius(h, uRBot * 1.02, uRTop * 1.12) * (0.32 + 0.68 * uGrow) * (0.86 + 0.28 * sz) + uScatter * (1.35 + sz * 0.75);
  vec2 axis = funnelAxis(h, uTime, uWobble * (1.0 - 0.35 * uScatter));
  float y = max(0.18, h * uHeight * (0.28 + 0.72 * uGrow) + uScatter * 0.30);

  mat3 tumble = rotY(uTime * 6.8 * spd + ang0) * rotX(uTime * 5.4 * spd + phase * 6.283);
  float sc = sz * (0.35 + 0.65 * uGrow) * (1.0 - uScatter * 0.45);
  vec3 localPos = tumble * (position * sc);
  vNormalDir = normalize(tumble * normal);
  vFadeLocal = smoothstep(0.0, 0.14, life) * smoothstep(1.0, 0.76, life);

  vec3 worldPos = vec3(axis.x + cos(ang) * r, y, axis.y + sin(ang) * r) + localPos;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);
}
`;

const PEBBLE_FRAG = /* glsl */ `
uniform float uFade;
uniform float uFlameMode;
uniform vec3 uColHi;
uniform vec3 uColLo;

varying vec3 vNormalDir;
varying float vFadeLocal;

void main() {
  float alpha = vFadeLocal * uFade;
  if (alpha < 0.02) discard;
  vec3 lightDir = normalize(vec3(-0.35, 0.85, 0.42));
  float ndl = dot(normalize(vNormalDir), lightDir) * 0.5 + 0.5;
  float toon = smoothstep(0.30, 0.68, ndl);
  vec3 col = mix(uColLo, uColHi, toon);
  if (uFlameMode > 0.5) {
    float glow = smoothstep(0.55, 0.95, ndl);
    col = mix(col, vec3(1.0, 0.78, 0.26), glow * 0.48);
  }
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// ---------- 物件池 ----------
const RIG_POOL = [];

function createRig() {
  const S = getShared();
  const group = new THREE.Group();
  group.userData.isWindFxRig = true;

  const ribbonMat = new THREE.ShaderMaterial({
    vertexShader: RIBBON_VERT,
    fragmentShader: RIBBON_FRAG,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uGrow: { value: 0 },
      uScatter: { value: 0 },
      uFade: { value: 1 },
      uHeight: { value: 3.0 },
      uRBot: { value: 0.85 },
      uRTop: { value: 2.4 },
      uWobble: { value: 0.25 },
      uSpinSpeed: { value: 7.5 },
      uRibbonCount: { value: 4.0 },
      uRibbonWidth: { value: 0.68 },
      uGroundR: { value: 3.5 },
      uFlat: { value: 0 },
      uOpacity: { value: 0.92 },
      uFlameMode: { value: 0.0 },
      uDoubleLayer: { value: 0.0 },
      uCamLocal: { value: new THREE.Vector3(0, 12, 16) },
      uColHi: { value: new THREE.Color('#ffffff') },
      uColMid: { value: new THREE.Color('#36b2ff') },
      uColLo: { value: new THREE.Color('#0f4ec0') },
    },
  });

  const veilMat = new THREE.ShaderMaterial({
    vertexShader: VEIL_VERT,
    fragmentShader: VEIL_FRAG,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uGrow: { value: 0 },
      uScatter: { value: 0 },
      uFade: { value: 1 },
      uHeight: { value: 3.0 },
      uRBot: { value: 0.85 },
      uRTop: { value: 2.4 },
      uWobble: { value: 0.25 },
      uSpinSpeed: { value: 7.5 },
      uVeilOpacity: { value: 0.72 },
      uFlameMode: { value: 0.0 },
      uDoubleLayer: { value: 0.0 },
      uCamLocal: { value: new THREE.Vector3(0, 12, 16) },
      uColHi: { value: new THREE.Color('#d4f6ff') },
      uColMid: { value: new THREE.Color('#30a4f8') },
      uColLo: { value: new THREE.Color('#1256c4') },
    },
  });

  const groundMat = new THREE.ShaderMaterial({
    vertexShader: GROUND_VERT,
    fragmentShader: GROUND_FRAG,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uGrow: { value: 0 },
      uScatter: { value: 0 },
      uFade: { value: 1 },
      uGroundR: { value: 3.4 },
      uDustOpacity: { value: 0.7 },
      uFlameMode: { value: 0.0 },
      uColDust: { value: new THREE.Color('#d4e8f8') },
      uColEdge: { value: new THREE.Color('#328ce0') },
      uColHi: { value: new THREE.Color('#ffffff') },
    },
  });

  const pointsMat = new THREE.ShaderMaterial({
    vertexShader: POINTS_VERT,
    fragmentShader: POINTS_FRAG,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uGrow: { value: 0 },
      uScatter: { value: 0 },
      uFade: { value: 1 },
      uHeight: { value: 3.0 },
      uRBot: { value: 0.85 },
      uRTop: { value: 2.4 },
      uGroundR: { value: 3.4 },
      uWobble: { value: 0.25 },
      uSpinSpeed: { value: 7.5 },
      uActiveRatio: { value: 1.0 },
      uPointScale: { value: 1.0 },
      uPixelScale: { value: 640.0 },
      uFlameMode: { value: 0.0 },
      uColSpark: { value: new THREE.Color('#f0fcff') },
      uColSparkRim: { value: new THREE.Color('#2494ff') },
      uColMid: { value: new THREE.Color('#36b2ff') },
      uColHi: { value: new THREE.Color('#effcff') },
      uColDust: { value: new THREE.Color('#d4e8f8') },
      uColDustEdge: { value: new THREE.Color('#328ce0') },
    },
  });

  const pebbleMat = new THREE.ShaderMaterial({
    vertexShader: PEBBLE_VERT,
    fragmentShader: PEBBLE_FRAG,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uGrow: { value: 0 },
      uScatter: { value: 0 },
      uFade: { value: 1 },
      uHeight: { value: 3.0 },
      uRBot: { value: 0.85 },
      uRTop: { value: 2.4 },
      uWobble: { value: 0.25 },
      uSpinSpeed: { value: 7.5 },
      uFlameMode: { value: 0.0 },
      uColHi: { value: new THREE.Color('#b8d0e8') },
      uColLo: { value: new THREE.Color('#445e80') },
    },
  });

  const groundMesh = new THREE.Mesh(S.groundGeo, groundMat);
  groundMesh.frustumCulled = false;
  groundMesh.renderOrder = 1;

  const veilMesh = new THREE.Mesh(S.veilGeo, veilMat);
  veilMesh.frustumCulled = false;
  veilMesh.renderOrder = 2;

  const ribbonMesh = new THREE.Mesh(S.ribbonGeo, ribbonMat);
  ribbonMesh.frustumCulled = false;
  ribbonMesh.renderOrder = 3;

  const pebbleMesh = new THREE.Mesh(S.pebbleGeo, pebbleMat);
  pebbleMesh.frustumCulled = false;
  pebbleMesh.renderOrder = 3;

  const pointsObj = new THREE.Points(S.pointsGeo, pointsMat);
  pointsObj.frustumCulled = false;
  pointsObj.renderOrder = 4;

  group.add(groundMesh, veilMesh, ribbonMesh, pebbleMesh, pointsObj);

  group.traverse(o => {
    o.userData.keepGeo = true;
    o.userData.keepMat = true;
  });

  const rig = {
    group,
    groundMesh,
    veilMesh,
    ribbonMesh,
    pebbleMesh,
    pointsObj,
    mats: { ribbonMat, veilMat, groundMat, pointsMat, pebbleMat },
    inUse: false,
    pointCount: POINT_COUNT,
    pebbleCount: PEBBLE_COUNT,
  };

  group.userData.onDispose = () => releaseRig(rig);
  return rig;
}

function acquireRig() {
  for (let i = 0; i < RIG_POOL.length; i++) {
    if (!RIG_POOL[i].inUse) {
      RIG_POOL[i].inUse = true;
      RIG_POOL[i].group.visible = true;
      return RIG_POOL[i];
    }
  }
  const rig = createRig();
  rig.inUse = true;
  RIG_POOL.push(rig);
  return rig;
}

function releaseRig(rig) {
  if (!rig || !rig.inUse) return;
  rig.inUse = false;
  rig.group.visible = false;
  if (rig.group.parent) rig.group.parent.remove(rig.group);
}

function applyTierToRig(rig, tierKey, sr) {
  const cfg = TIER_CFG[tierKey] || TIER_CFG.lv1;
  const rScale = Math.max(0.75, Math.min(1.65, sr || 1));
  // 地面風圈完整貼齊實際傷害半徑 3.7*sr；上方漏斗適度縮放，維持挺拔比例不蓋滿全畫面
  const funnelScale = 1 + (rScale - 1) * 0.45;
  const hScale = 1 + (rScale - 1) * 0.25;
  const H = cfg.height * hScale;
  const rBot = cfg.rBottom * (0.9 + 0.1 * rScale);
  const rTop = cfg.rTop * funnelScale;
  const gR = cfg.groundR * rScale;
  const wob = cfg.wobble * (0.88 + 0.12 * rScale);

  const { ribbonMat, veilMat, groundMat, pointsMat, pebbleMat } = rig.mats;

  const setCommon = (m) => {
    const u = m.uniforms;
    if (u.uHeight) u.uHeight.value = H;
    if (u.uRBot) u.uRBot.value = rBot;
    if (u.uRTop) u.uRTop.value = rTop;
    if (u.uWobble) u.uWobble.value = wob;
    if (u.uSpinSpeed) u.uSpinSpeed.value = cfg.spinSpeed;
    if (u.uFlameMode) u.uFlameMode.value = cfg.flameMode;
  };
  setCommon(ribbonMat);
  setCommon(veilMat);
  setCommon(groundMat);
  setCommon(pointsMat);
  setCommon(pebbleMat);

  ribbonMat.uniforms.uRibbonCount.value = cfg.ribbons;
  ribbonMat.uniforms.uGroundR.value = gR;
  ribbonMat.uniforms.uFlat.value = cfg.flat;
  rig.veilMesh.visible = cfg.veilOpacity > 0;   // 一般等級沒有風柱，只有貼地兩圈刀光
  ribbonMat.uniforms.uRibbonWidth.value = cfg.ribbonWidth * (0.92 + 0.08 * rScale);
  ribbonMat.uniforms.uOpacity.value = cfg.ribbonOpacity;
  ribbonMat.uniforms.uDoubleLayer.value = cfg.doubleLayer;
  ribbonMat.uniforms.uColHi.value.set(cfg.cHi);
  ribbonMat.uniforms.uColMid.value.set(cfg.cMid);
  ribbonMat.uniforms.uColLo.value.set(cfg.cLo);

  veilMat.uniforms.uVeilOpacity.value = cfg.veilOpacity;
  veilMat.uniforms.uDoubleLayer.value = cfg.doubleLayer;
  veilMat.uniforms.uColHi.value.set(cfg.cVeilHi);
  veilMat.uniforms.uColMid.value.set(cfg.cVeilMid);
  veilMat.uniforms.uColLo.value.set(cfg.cVeilLo);

  groundMat.uniforms.uGroundR.value = gR;
  groundMat.uniforms.uDustOpacity.value = cfg.dustOpacity;
  groundMat.uniforms.uColDust.value.set(cfg.cDust);
  groundMat.uniforms.uColEdge.value.set(cfg.cDustEdge);
  groundMat.uniforms.uColHi.value.set(cfg.cHi);

  pointsMat.uniforms.uGroundR.value = gR;
  pointsMat.uniforms.uActiveRatio.value = cfg.pointCount / POINT_COUNT;
  pointsMat.uniforms.uPointScale.value = cfg.pointScale * (0.92 + 0.08 * rScale);
  pointsMat.uniforms.uColSpark.value.set(cfg.cSpark);
  pointsMat.uniforms.uColSparkRim.value.set(cfg.cSparkRim);
  pointsMat.uniforms.uColMid.value.set(cfg.cMid);
  pointsMat.uniforms.uColHi.value.set(cfg.cHi);
  pointsMat.uniforms.uColDust.value.set(cfg.cDust);
  pointsMat.uniforms.uColDustEdge.value.set(cfg.cDustEdge);
  rig.pointCount = cfg.pointCount;
  rig.pointsObj.onBeforeRender = () => {
    SHARED.pointsGeo.setDrawRange(0, rig.pointCount);
  };

  pebbleMat.uniforms.uColHi.value.set(cfg.cPebHi);
  pebbleMat.uniforms.uColLo.value.set(cfg.cPebLo);
  rig.pebbleCount = cfg.pebbleCount;
  rig.pebbleMesh.onBeforeRender = () => {
    SHARED.pebbleGeo.instanceCount = rig.pebbleCount;
  };
}

let precompiled = false;

/**
 * 開場針對實際 scene 預編譯全部 5 支旋風著色器，確保首次施放 0 編譯卡頓
 */
export function precompileWindFx(renderer, camera, targetScene = null) {
  if (precompiled || !renderer || !camera) return;
  precompiled = true;
  try {
    const rig = acquireRig();
    applyTierToRig(rig, 'gold', 1.0);
    if (targetScene) {
      rig.group.position.set(0, -500, 0);
      targetScene.add(rig.group);
      renderer.compile(rig.group, camera, targetScene);
      targetScene.remove(rig.group);
      rig.group.position.set(0, 0, 0);
    } else {
      const tmpScene = new THREE.Scene();
      tmpScene.add(rig.group);
      renderer.compile(tmpScene, camera);
      tmpScene.remove(rig.group);
    }
    releaseRig(rig);
  } catch (_) {
    precompiled = false;
  }
}

const _camLocal = new THREE.Vector3();

/**
 * 建立並掛上一個即時運算旋風特效（透過 addFx 接上生命週期）
 */
export function windFx({ addFx, camera, renderer, follow, dur = 1.25, sr = 1, tier = 'lv1', isAlive = null }) {
  const rig = acquireRig();
  applyTierToRig(rig, tier, sr);

  const totalDur = Math.max(0.42, dur);
  const growDur = 0.15;
  const tailDur = 0.25;
  const tailStart = Math.max(growDur, totalDur - tailDur);
  const seedOffset = Math.random() * 12.0;
  let elapsed = 0;

  const { ribbonMat, veilMat, groundMat, pointsMat, pebbleMat } = rig.mats;
  const allMats = [ribbonMat, veilMat, groundMat, pointsMat, pebbleMat];

  const syncUniforms = (tSec, k) => {
    const gLin = Math.min(1, tSec / growDur);
    const grow = 1 - Math.pow(1 - gLin, 3);
    const sLin = tSec <= tailStart ? 0 : Math.min(1, (tSec - tailStart) / tailDur);
    const scatter = sLin * sLin * (3 - 2 * sLin);
    const fade = 1 - Math.pow(sLin, 1.35);

    const uT = seedOffset + tSec;
    for (let i = 0; i < allMats.length; i++) {
      const u = allMats[i].uniforms;
      u.uTime.value = uT;
      u.uGrow.value = grow;
      u.uScatter.value = scatter;
      u.uFade.value = k >= 1 ? 0 : fade;
    }

    if (camera) {
      _camLocal.copy(camera.position).sub(rig.group.position);
      ribbonMat.uniforms.uCamLocal.value.copy(_camLocal);
      veilMat.uniforms.uCamLocal.value.copy(_camLocal);
      const dpr = renderer ? renderer.getPixelRatio() : Math.min(window.devicePixelRatio || 1, 1.5);
      const hPx = (renderer && renderer.domElement ? renderer.domElement.clientHeight : window.innerHeight) || 720;
      const fovRad = ((camera.fov || 40) * Math.PI) / 180;
      pointsMat.uniforms.uPixelScale.value = (hPx * dpr) / (2 * Math.tan(fovRad * 0.5));
    }
  };

  if (follow) rig.group.position.set(follow.x, 0, follow.z);
  syncUniforms(0, 0);

  return addFx(rig.group, totalDur, (o, k, dt) => {
    if (isAlive && !isAlive()) {
      return false;
    }
    if (follow) o.position.set(follow.x, 0, follow.z);
    elapsed += Math.max(0, dt || 0);
    const tSec = Math.max(elapsed, k * totalDur);
    syncUniforms(tSec, k);
  });
}

export const WIND_FX_TIERS = Object.keys(TIER_CFG);
export function getWindFxPoolStats() {
  return {
    poolSize: RIG_POOL.length,
    active: RIG_POOL.filter(r => r.inUse).length,
    drawCallsPerCast: 5,
    maxParticles: POINT_COUNT + PEBBLE_COUNT,
  };
}
