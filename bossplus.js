// 16 隻主線 Boss 的強化 GPU 粒子、三段式命中圖騰、大絕法陣與彈道拖尾（外掛模組，只透過 api 運作）
import * as THREE from 'three';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const num = (v, d, lo, hi) => {
  const x = Number(v);
  return Number.isFinite(x) ? clamp(x, lo, hi) : d;
};
const tint = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
const viewH = () => (typeof window !== 'undefined' ? (window.innerHeight || 720) * Math.min(2, window.devicePixelRatio || 1) : 720);

const GLSL_NOISE = `
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ns(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x),
    mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float fbm(vec2 p){ return ns(p) * 0.62 + ns(p * 2.17 + vec2(4.7, 9.2)) * 0.28 + ns(p * 4.53 + vec2(1.3, 6.1)) * 0.10; }
mat2 rot2(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float hexD(vec2 p){ p = abs(p); return max(dot(p, vec2(0.5, 0.8660254)), p.x); }
vec2 hexCell(vec2 p){
  vec2 r = vec2(1.0, 1.7320508);
  vec2 h = r * 0.5;
  vec2 a = mod(p, r) - h;
  vec2 b = mod(p - h, r) - h;
  return dot(a, a) < dot(b, b) ? a : b;
}
float ln(float d, float w){ return smoothstep(w, w * 0.22, abs(d)) + exp(-abs(d) * 28.0) * 0.34; }
float starD(vec2 p, float n, float r){
  float a = length(p) > 0.0001 ? atan(p.y, p.x) : 0.0;
  float s = 6.2831853 / max(3.0, n);
  float best = 9.0;
  for (int i = 0; i < 2; i++) {
    float q = mod(a + float(i) * s * 0.5 + s * 0.5, s) - s * 0.5;
    best = min(best, abs(length(p) * cos(q) - r));
  }
  return best;
}
`;

// 1. 地面衝擊＋16 隻 Boss 專屬餘韻圖騰著色器（嚴格遵守圓、甜甜圈安全區、扇形、直線邊界）
const groundMat = (BL) => new THREE.ShaderMaterial({
  ...BL,
  side: THREE.DoubleSide,
  uniforms: {
    uMode: { value: 0 },
    uP1: { value: 4 },
    uP2: { value: 0 },
    uK: { value: 0 },
    uStyle: { value: 0 },
    uOp: { value: 0.72 },
    uAdd: { value: 0.22 },
    uC: { value: new THREE.Color('#ffffff') },
    uH: { value: new THREE.Color('#ffffff') },
    uD: { value: new THREE.Color('#000000') },
    uA: { value: new THREE.Color('#ffffff') },
  },
  vertexShader: `
varying vec2 vP;
void main(){
  vP = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
  fragmentShader: GLSL_NOISE + `
varying vec2 vP;
uniform float uMode, uP1, uP2, uK, uStyle, uOp, uAdd;
uniform vec3 uC, uH, uD, uA;
void main(){
  float mask = 0.0, tProg = 0.0, ang = 0.0, rad = 0.0, cenDim = 1.0;
  vec2 q = vec2(0.0);
  vec2 tile = vec2(0.0);
  if (uMode < 0.5) {
    float R = max(0.5, uP1);
    float rIn = clamp(uP2, 0.0, max(0.0, R - 0.25));
    float d = length(vP);
    if (d > R * 1.06 || (rIn > 0.01 && d < rIn)) discard;
    tProg = (d - rIn) / max(0.25, R - rIn);
    rad = d / R;
    mask = 1.0 - smoothstep(0.92, 1.06, rad);
    if (rIn > 0.01) mask *= smoothstep(rIn, rIn + 0.16, d);
    else cenDim = mix(0.26, 1.0, smoothstep(0.18, 0.44, tProg));
    ang = d > 0.0001 ? atan(vP.x, vP.y) : 0.0;
    q = vP / R;
    tile = vP * (2.6 / max(2.2, min(R, 9.0)));
  } else if (uMode < 1.5) {
    float R = max(0.5, uP1);
    float halfA = clamp(uP2, 0.2, 6.2831853) * 0.5;
    float d = length(vP);
    ang = d > 0.0001 ? atan(vP.x, vP.y) : 0.0;
    if (d > R * 1.06 || abs(ang) > halfA * 1.04) discard;
    tProg = d / R;
    rad = tProg;
    cenDim = mix(0.32, 1.0, smoothstep(0.16, 0.40, tProg));
    mask = (1.0 - smoothstep(0.91, 1.06, tProg)) * (1.0 - smoothstep(halfA * 0.85, halfA * 1.04, abs(ang)));
    q = vP / R;
    tile = vP * (2.6 / max(2.2, min(R, 9.0)));
  } else {
    float L = max(0.5, uP1);
    float halfW = max(0.25, uP2 * 0.5);
    if (vP.y < 0.0 || vP.y > L * 1.05 || abs(vP.x) > halfW * 1.05) discard;
    tProg = vP.y / L;
    float wx = vP.x / halfW;
    float seg = max(2.2, min(L, halfW * 3.0));
    float ly = (fract(vP.y / seg) - 0.5) * 2.0;
    q = vec2(wx, ly);
    rad = clamp(length(q), 0.0, 1.15);
    ang = rad > 0.0001 ? atan(q.x, q.y) : 0.0;
    tile = vec2(wx * 2.2, vP.y * (2.2 / max(1.0, halfW)));
    cenDim = mix(0.46, 1.0, smoothstep(0.16, 0.58, abs(wx)));
    mask = (1.0 - smoothstep(0.88, 1.05, tProg)) * smoothstep(0.0, 0.05, tProg) * (1.0 - smoothstep(0.80, 1.05, abs(wx)));
  }

  float kc = clamp(uK, 0.0, 1.0);
  float n1 = fbm(tile * 1.45 + vec2(kc * 1.4, -kc * 1.1));
  // 階段一：瞬間衝擊前沿（前 36% 迅速推進）
  float waveK = clamp(kc / 0.38, 0.0, 1.0);
  float front = 0.14 + 0.88 * sqrt(max(0.0, waveK));
  float bw = 0.14 * (1.0 - 0.55 * waveK) + 0.04;
  float dr = (tProg - front + (n1 - 0.5) * 0.10) / bw;
  float shock = exp(-dr * dr) * (1.0 - smoothstep(0.28, 0.62, kc));

  // 階段二：主題餘韻圖騰（0.25~1.3 秒留存，16 隻 Boss 各自不同）
  float reveal = smoothstep(tProg - 0.18, tProg + 0.06, front);
  float totFade = smoothstep(0.06, 0.22, kc) * (1.0 - smoothstep(0.68, 1.0, kc)) * reveal;
  float tot = 0.0;
  float acc = 0.0;
  float st = uStyle;

  if (st < 0.5) {
    // 0. 迷途骷髏將軍：靈火鎖鏈八角魂印
    vec2 rp = rot2(kc * 0.45) * q;
    float oct = ln(starD(rp, 4.0, 0.62), 0.032);
    float chain = smoothstep(0.55, 0.88, abs(sin(ang * 12.0 + kc * 2.2))) * ln(rad - 0.82, 0.055);
    float wisp = smoothstep(0.48, 0.84, fbm(vec2(ang * 4.0 + kc * 2.0, rad * 5.0 - kc * 3.0)));
    tot = oct * 0.85 + chain * 0.80 + wisp * smoothstep(0.32, 0.92, rad) * 0.42;
    acc = chain * 0.75 + wisp * 0.45;
  } else if (st < 1.5) {
    // 1. 史萊姆國王：王冠泡泡凝膠灘
    vec2 hc = hexCell(tile * 1.35 + vec2(0.0, -kc * 0.6));
    float bub = smoothstep(0.42, 0.28, length(hc)) * smoothstep(0.10, 0.28, length(hc));
    float crownR = 0.82 + 0.08 * cos(ang * 10.0 + kc * 1.5);
    float crown = ln(rad - crownR, 0.045);
    float gel = smoothstep(0.36, 0.70, n1) * smoothstep(0.30, 0.88, rad) * 0.46;
    tot = crown * 0.92 + bub * 0.78 + gel;
    acc = bub * 0.85;
  } else if (st < 2.5) {
    // 2. 草冠王：螺旋藤蔓葉脈陣
    float sp = sin(ang * 6.0 + rad * 10.5 - kc * 2.6);
    float vine = smoothstep(0.62, 0.92, abs(sp)) * smoothstep(0.28, 0.50, rad);
    float leaf = smoothstep(0.45, 0.86, sin(ang * 12.0 - rad * 14.0)) * smoothstep(0.64, 0.95, rad);
    float thorn = ln(rad - (0.86 + 0.05 * sin(ang * 18.0)), 0.036);
    tot = vine * 0.78 + leaf * 0.68 + thorn * 0.82;
    acc = leaf * 0.90;
  } else if (st < 3.5) {
    // 3. 毒刺蜂隊長：六角蜂巢毒液格
    float hd = hexD(hexCell(tile * 1.65));
    float cellWall = smoothstep(0.39, 0.47, hd);
    float dart = smoothstep(0.70, 0.94, cos(ang * 6.0)) * ln(rad - 0.76, 0.14);
    float venom = smoothstep(0.46, 0.80, fbm(tile * 2.0 - vec2(kc * 1.8, kc * 1.2)));
    tot = cellWall * (0.48 + 0.52 * venom) + dart * 0.80;
    acc = venom * cellWall * 0.95;
  } else if (st < 4.5) {
    // 4. 糖晶猩猩：年輪樹根裂地紋
    float rings = smoothstep(0.48, 0.85, sin(rad * 22.0 + n1 * 4.5));
    float root = smoothstep(0.66, 0.92, abs(sin(ang * 7.0 + n1 * 2.8))) * smoothstep(0.24, 0.94, rad);
    float crack = smoothstep(0.55, 0.82, fbm(vec2(ang * 3.5, rad * 4.5)));
    tot = rings * 0.42 + root * 0.92 + crack * 0.45;
    acc = root * 0.60;
  } else if (st < 5.5) {
    // 5. 蜂后女皇：流蜜蜂巢花瓣灘
    float petalR = 0.64 + 0.22 * cos(ang * 5.0 + kc * 0.8);
    float petal = ln(rad - petalR, 0.052);
    float hd = smoothstep(0.40, 0.47, hexD(hexCell(tile * 1.55)));
    float puddle = smoothstep(0.88 + 0.07 * sin(ang * 5.0 + n1 * 3.0), 0.70, rad) * 0.42;
    tot = petal * 0.92 + hd * 0.46 + puddle * smoothstep(0.32, 0.58, rad);
    acc = petal * 0.95;
  } else if (st < 6.5) {
    // 6. 骷髏法師：虛空漩渦吞噬眼
    float arm = sin(ang * 3.0 + log(max(0.08, rad)) * 5.6 + kc * 4.2);
    float swirl = smoothstep(0.45, 0.90, arm) * smoothstep(0.25, 0.48, rad);
    vec2 rp = rot2(-kc * 0.75) * q;
    float sigil = ln(starD(rp, 3.0, 0.56), 0.028);
    float rift = smoothstep(0.58, 0.88, fbm(vec2(ang * 3.0 + rad * 4.0 - kc * 3.0, rad * 5.0)));
    tot = swirl * 0.76 + sigil * 0.86 + rift * 0.42;
    acc = sigil * 0.85 + swirl * 0.40;
  } else if (st < 7.5) {
    // 7. 岩甲蠍王：流沙旋紋岩裂甲
    float dune = smoothstep(0.35, 0.82, sin(rad * 18.0 + ang * 2.0 - kc * 3.2 + n1 * 3.5));
    float plate = smoothstep(0.62, 0.88, abs(sin(ang * 8.0 + floor(rad * 4.0) * 0.8))) * smoothstep(0.45, 0.94, rad);
    float claw = smoothstep(0.65, 0.94, cos(ang * 2.0 + rad * 2.4)) * ln(rad - 0.78, 0.11);
    tot = dune * 0.52 + plate * 0.78 + claw * 0.84;
    acc = claw * 0.70;
  } else if (st < 8.5) {
    // 8. 時之法老：雙向砂漏刻度盤
    float ticks = smoothstep(0.76, 0.95, cos(ang * 12.0)) * ln(rad - 0.86, 0.09);
    float dial = ln(rad - 0.90, 0.024) + ln(rad - 0.62, 0.022);
    vec2 rp = rot2(kc * 0.35) * q;
    float hg = smoothstep(0.06, 0.01, abs(abs(rp.x) - abs(rp.y) * 0.72)) * step(abs(rp.y), 0.74) * step(0.18, abs(rp.y));
    float sand = smoothstep(0.50, 0.84, sin(ang * 6.0 - rad * 12.0 + kc * 5.0)) * 0.34;
    tot = ticks * 0.90 + dial * 0.72 + hg * 0.92 + sand;
    acc = ticks * 0.85 + sand * 0.90;
  } else if (st < 9.5) {
    // 9. 冰晶狼：六稜霜結晶爪痕
    float fa = mod(ang + 3.1415926, 1.0471975) - 0.5235987;
    vec2 fp = vec2(cos(fa), abs(sin(fa))) * rad;
    float spine = smoothstep(0.042, 0.012, fp.y) * smoothstep(0.26, 0.45, rad);
    float branch = smoothstep(0.05, 0.015, abs(fract(fp.x * 4.2 - fp.y * 2.8) - 0.5) * 0.25) * smoothstep(0.32, 0.88, rad) * step(fp.y, 0.28);
    float claw = smoothstep(0.055, 0.015, abs(q.x * 0.85 + q.y * 0.52 - 0.22)) + smoothstep(0.055, 0.015, abs(q.x * 0.85 + q.y * 0.52 + 0.22));
    tot = spine * 0.92 + branch * 0.65 + claw * 0.74;
    acc = claw * 0.85;
  } else if (st < 10.5) {
    // 10. 雪人大叔：大雪花瓣冰霜毯
    float fa = mod(ang + 3.1415926 + kc * 0.3, 1.0471975) - 0.5235987;
    float petal = smoothstep(0.22, 0.06, abs(fa)) * smoothstep(0.30, 0.88, rad) * smoothstep(0.98, 0.76, rad);
    float bead = ln(rad - (0.84 + 0.06 * cos(ang * 6.0)), 0.055);
    float drift = smoothstep(0.38, 0.76, n1) * 0.48;
    tot = petal * 0.86 + bead * 0.78 + drift;
    acc = bead * 0.75;
  } else if (st < 11.5) {
    // 11. 霜角巨像：菱形冰晶叢龜裂
    float fa = mod(ang + 3.1415926, 0.7853981) - 0.392699;
    float facet = smoothstep(0.06, 0.015, abs(rad - (0.58 + 0.26 * (1.0 - abs(fa) / 0.392699))));
    float crk = smoothstep(0.72, 0.95, abs(sin(ang * 8.0 + n1 * 2.2))) * smoothstep(0.25, 0.96, rad);
    float frost = smoothstep(0.45, 0.82, fbm(tile * 2.2)) * 0.44;
    tot = facet * 0.95 + crk * 0.82 + frost;
    acc = facet * 0.88;
  } else if (st < 12.5) {
    // 12. 暗影騎士長：交叉猩紅劍痕棘印
    float sl1 = smoothstep(0.068, 0.015, abs(q.x * 0.76 - q.y * 0.65)) * smoothstep(0.22, 0.88, rad);
    float sl2 = smoothstep(0.068, 0.015, abs(q.x * 0.65 + q.y * 0.76)) * smoothstep(0.22, 0.88, rad);
    float thornR = 0.80 + 0.11 * pow(0.5 + 0.5 * cos(ang * 8.0 - kc * 1.2), 2.2);
    float wheel = ln(rad - thornR, 0.040);
    tot = max(sl1, sl2) * 0.95 + wheel * 0.86 + smoothstep(0.55, 0.85, n1) * 0.35;
    acc = max(sl1, sl2) * 0.90;
  } else if (st < 13.5) {
    // 13. 太陽雙子：十二芒日冕火焰輪
    float wave = 0.5 + 0.5 * cos(ang * 12.0 + sin(rad * 10.0 - kc * 5.0) * 0.55);
    float flareR = 0.64 + 0.25 * pow(max(0.0001, wave), 1.6);
    float corona = ln(rad - flareR, 0.055) + smoothstep(flareR, flareR - 0.18, rad) * smoothstep(0.38, 0.68, rad) * 0.48;
    float rays = pow(max(0.0001, wave), 2.2) * smoothstep(0.42, 0.94, rad) * 0.55;
    tot = corona * 0.88 + rays;
    acc = rays * 0.90;
  } else if (st < 14.5) {
    // 14. 月牙雙子：弦月星辰潮汐輪
    vec2 rp = rot2(-kc * 0.45) * q;
    float c1 = length(rp) - 0.76;
    float c2 = length(rp - vec2(0.26, 0.10)) - 0.64;
    float cres = smoothstep(0.055, 0.0, abs(max(c1, -c2))) + smoothstep(0.03, -0.04, max(c1, -c2)) * 0.45;
    float tide = smoothstep(0.55, 0.90, sin(ang * 4.0 - rad * 9.0 + kc * 3.5)) * smoothstep(0.35, 0.94, rad);
    float stars = smoothstep(0.88, 0.98, cos(ang * 10.0 + kc * 1.2)) * ln(rad - 0.88, 0.048);
    tot = cres * 0.92 + tide * 0.48 + stars * 0.85;
    acc = stars * 0.95 + tide * 0.55;
  } else {
    // 15. 炎龍（第120關）：熔岩龜裂龍鱗紋
    vec2 sc = hexCell(vec2(tile.x * 1.35, tile.y * 1.65));
    float scale = smoothstep(0.38, 0.47, hexD(sc));
    float magma = smoothstep(0.46, 0.62, abs(fbm(tile * 1.7 + vec2(kc * 0.8, -kc * 0.6)) - 0.5) * 2.0);
    float fissure = (1.0 - magma) * smoothstep(0.30, 0.92, rad);
    float rim = ln(rad - (0.86 + 0.06 * cos(ang * 8.0)), 0.048);
    tot = scale * 0.66 + fissure * 0.88 + rim * 0.80;
    acc = fissure * 0.95;
  }

  float pat = shock * 0.95 + clamp(tot, 0.0, 1.0) * totFade * cenDim;
  float al = clamp(pat, 0.0, 1.0) * mask * uOp;
  if (al < 0.01) discard;

  vec3 baseCol = mix(uC, uA, clamp(acc * 0.68, 0.0, 0.72));
  vec3 col = mix(uD, baseCol, smoothstep(0.10, 0.58, pat));
  col = mix(col, uH, smoothstep(0.68, 0.98, pat) * (0.42 + 0.40 * (1.0 - kc)));
  float ad = uAdd * (1.0 - kc * 0.62);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * al, al * (1.0 - ad));
}`,
});

// 2. 大絕招主題旋轉法陣著色器（新增第 1 支自製 shader；16 隻 Boss 各自不同，會旋轉、漸亮、最後 0.3 秒向內收束）
const ultMat = (BL) => new THREE.ShaderMaterial({
  ...BL,
  side: THREE.DoubleSide,
  uniforms: {
    uT: { value: 0 },
    uK: { value: 0 },
    uDur: { value: 2.0 },
    uStyle: { value: 0 },
    uLayer: { value: 0 },
    uOp: { value: 0.86 },
    uAdd: { value: 0.24 },
    uC: { value: new THREE.Color('#ffffff') },
    uH: { value: new THREE.Color('#ffffff') },
    uD: { value: new THREE.Color('#000000') },
    uA: { value: new THREE.Color('#ffffff') },
  },
  vertexShader: `
varying vec2 vU;
void main(){
  vU = (uv - 0.5) * 2.12;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
  fragmentShader: GLSL_NOISE + `
varying vec2 vU;
uniform float uT, uK, uDur, uStyle, uLayer, uOp, uAdd;
uniform vec3 uC, uH, uD, uA;
void main(){
  float dur = max(0.5, uDur);
  float cStart = max(0.0, dur - 0.30);
  float conv = clamp((uT - cStart) / 0.30, 0.0, 1.0);
  float shrink = mix(1.0, 0.26, conv * conv);
  vec2 p0 = vU / max(0.18, shrink);
  float r = length(p0);
  float unfurl = smoothstep(0.0, 0.24, uK);
  float rLim = mix(0.12, 1.02, unfurl);
  if (r > 1.04 || r > rLim) discard;
  if (uLayer > 0.5 && r < 0.54) discard;

  float a = r > 0.0001 ? atan(p0.y, p0.x) : 0.0;
  float spin = uT * (0.55 + 0.55 * uK) * (uLayer > 0.5 ? -1.35 : 1.0);
  vec2 rp1 = rot2(spin) * p0;
  vec2 rp2 = rot2(-spin * 1.45) * p0;
  float a1 = a + spin;
  float a2 = a - spin * 1.45;
  float st = uStyle;
  float g = 0.0;
  float acc = 0.0;

  // 外圈展開鋒面光暈
  g += exp(-abs(r - rLim) * 24.0) * (1.0 - unfurl) * 1.25;

  // 通用外框基礎線（各主題再疊加專屬結構）
  float outerRing = ln(r - 0.96, 0.016) + ln(r - 0.80, 0.011);
  // 旋轉符文刻度帶
  float segC = floor((a1 + 3.1415926) * 24.0 / 6.2831853);
  float segF = fract((a1 + 3.1415926) * 24.0 / 6.2831853) - 0.5;
  float runeBand = step(0.32, h2(vec2(segC, st + 1.0))) * smoothstep(0.32, 0.16, abs(segF)) * smoothstep(0.055, 0.02, abs(r - 0.88));
  g += outerRing * 0.72 + runeBand * 0.65;

  if (uLayer < 0.5) {
    if (st < 0.5) {
      // 0. 迷途骷髏將軍：雙層亡靈鎖鏈八芒陣
      float s1 = ln(starD(rp1, 4.0, 0.58), 0.015);
      float s2 = ln(starD(rp2, 4.0, 0.36), 0.013);
      float ch = smoothstep(0.50, 0.86, abs(sin(a2 * 16.0))) * ln(r - 0.72, 0.032);
      g += s1 + s2 * 0.85 + ch * 0.85; acc = ch + s2 * 0.6;
    } else if (st < 1.5) {
      // 1. 史萊姆國王：水波皇冠泡泡陣
      float cr = ln(r - (0.72 + 0.09 * cos(a1 * 12.0)), 0.020);
      float rip = ln(r - 0.46, 0.014) + ln(r - 0.24, 0.012);
      float bub = smoothstep(0.36, 0.20, length(hexCell(rp2 * 3.4))) * step(r, 0.72);
      g += cr + rip * 0.75 + bub * 0.70; acc = bub * 0.9;
    } else if (st < 2.5) {
      // 2. 草冠王：繁花藤蔓生命樹陣
      float fl = ln(r - (0.56 + 0.20 * cos(a1 * 8.0)), 0.018);
      float vn = smoothstep(0.66, 0.94, abs(sin(a2 * 6.0 + r * 9.0))) * step(r, 0.82) * smoothstep(0.18, 0.35, r);
      float th = ln(r - (0.90 + 0.05 * cos(a1 * 16.0)), 0.016);
      g += fl + vn * 0.78 + th * 0.72; acc = fl * 0.85;
    } else if (st < 3.5) {
      // 3. 毒刺蜂隊長：六角蜂巢針刺陣
      float hx = smoothstep(0.41, 0.47, hexD(hexCell(rp1 * 4.2))) * step(r, 0.78);
      float s6 = ln(starD(rp2, 3.0, 0.56), 0.015);
      float stg = smoothstep(0.76, 0.95, cos(a1 * 12.0)) * smoothstep(0.55, 0.92, r);
      g += hx * 0.72 + s6 + stg * 0.82; acc = hx * 0.95;
    } else if (st < 4.5) {
      // 4. 糖晶猩猩：古樹年輪盤根陣
      float yr = smoothstep(0.64, 0.92, sin(r * 26.0 + fbm(rp1 * 3.0) * 3.0)) * step(r, 0.78);
      float rt = smoothstep(0.72, 0.95, abs(sin(a2 * 8.0 + r * 4.0))) * step(0.20, r) * step(r, 0.86);
      float sq = ln(starD(rp1, 4.0, 0.48), 0.016);
      g += yr * 0.52 + rt * 0.88 + sq * 0.75; acc = rt * 0.65;
    } else if (st < 5.5) {
      // 5. 蜂后女皇：五瓣花冠流蜜陣
      float p1 = ln(r - (0.56 + 0.22 * cos(a1 * 5.0)), 0.020);
      float p2 = ln(r - (0.36 + 0.14 * cos(a2 * 5.0 + 0.628)), 0.016);
      float hx = smoothstep(0.42, 0.47, hexD(hexCell(rp2 * 3.6))) * step(r, 0.72);
      g += p1 + p2 * 0.88 + hx * 0.55; acc = p1 + p2;
    } else if (st < 6.5) {
      // 6. 骷髏法師：深淵逆轉六芒星陣
      float h1 = ln(starD(rp1, 3.0, 0.64), 0.015);
      float h2s = ln(starD(rp2, 3.0, 0.44), 0.014);
      float vx = smoothstep(0.55, 0.92, sin(a2 * 3.0 + log(max(0.08, r)) * 5.4)) * step(r, 0.80) * smoothstep(0.16, 0.36, r);
      g += h1 + h2s + vx * 0.75; acc = h2s + vx * 0.75;
    } else if (st < 7.5) {
      // 7. 岩甲蠍王：沙暴岩甲八瓣輪
      float ar = ln(r - (0.64 + 0.14 * abs(cos(a1 * 4.0))), 0.020);
      float sd = smoothstep(0.52, 0.90, sin(r * 18.0 - a2 * 4.0)) * step(r, 0.78);
      float sc = ln(starD(rp2, 4.0, 0.44), 0.016);
      g += ar + sd * 0.56 + sc * 0.85; acc = sd * 0.7;
    } else if (st < 8.5) {
      // 8. 時之法老：十二時辰砂漏星盤
      float tk = smoothstep(0.84, 0.96, cos(a1 * 12.0)) * smoothstep(0.68, 0.95, r);
      float hg = smoothstep(0.04, 0.01, abs(abs(rp2.x) - abs(rp2.y) * 0.68)) * step(abs(rp2.y), 0.66) + ln(abs(rp2.y) - 0.66, 0.018) * step(abs(rp2.x), 0.48);
      float cr = ln(r - 0.66, 0.014) + ln(r - 0.34, 0.012);
      g += tk + hg * 0.95 + cr * 0.75; acc = tk + cr * 0.6;
    } else if (st < 9.5) {
      // 9. 冰晶狼：六出雪晶狼牙陣
      float fa = mod(a1 + 3.1415926, 1.0471975) - 0.5235987;
      vec2 fp = vec2(cos(fa), abs(sin(fa))) * r;
      float sp = smoothstep(0.028, 0.008, fp.y) * step(r, 0.88);
      float fang = ln(r - (0.76 + 0.10 * abs(sin(a2 * 6.0))), 0.018);
      float hex = ln(starD(rp2, 3.0, 0.48), 0.014);
      g += sp * 0.95 + fang + hex * 0.8; acc = fang * 0.8;
    } else if (st < 10.5) {
      // 10. 雪人大叔：六瓣雪花冰晶環
      float fa = mod(a1 + 3.1415926, 1.0471975) - 0.5235987;
      float flk = smoothstep(0.18, 0.05, abs(fa)) * smoothstep(0.14, 0.74, r) * smoothstep(0.84, 0.64, r);
      float bd = smoothstep(0.80, 0.96, cos(a2 * 12.0)) * ln(r - 0.74, 0.042);
      float inr = ln(r - 0.34, 0.016);
      g += flk * 0.88 + bd * 0.90 + inr * 0.75; acc = bd * 0.85;
    } else if (st < 11.5) {
      // 11. 霜角巨像：八稜巨像冰堡陣
      float s8 = ln(starD(rp1, 4.0, 0.66), 0.018);
      float s4 = ln(starD(rp2, 4.0, 0.42), 0.016);
      float fa = mod(a1 + 3.1415926, 0.7853981) - 0.392699;
      float dm = ln(r - (0.52 + 0.24 * (1.0 - abs(fa) / 0.392699)), 0.018);
      g += s8 + s4 * 0.85 + dm * 0.9; acc = dm * 0.9;
    } else if (st < 12.5) {
      // 12. 暗影騎士長：猩紅雙劍十字荊棘陣
      float b1 = smoothstep(0.036, 0.010, abs(rp1.x)) * step(abs(rp1.y), 0.82);
      float b2 = smoothstep(0.036, 0.010, abs(rp1.y)) * step(abs(rp1.x), 0.82);
      float th = ln(r - (0.72 + 0.12 * pow(0.5 + 0.5 * cos(a2 * 8.0), 2.2)), 0.018);
      float s4 = ln(starD(rp2, 4.0, 0.50), 0.014);
      g += max(b1, b2) * 0.92 + th + s4 * 0.75; acc = max(b1, b2) * 0.95;
    } else if (st < 13.5) {
      // 13. 太陽雙子：十二芒日冕太陽盤
      float sun1 = ln(r - (0.62 + 0.18 * pow(0.5 + 0.5 * cos(a1 * 12.0), 1.6)), 0.020);
      float sun2 = ln(r - (0.42 + 0.12 * pow(0.5 + 0.5 * cos(a2 * 12.0 + 0.26), 1.5)), 0.016);
      float core = ln(r - 0.26, 0.015);
      g += sun1 + sun2 * 0.9 + core * 0.8; acc = sun1 * 0.85;
    } else if (st < 14.5) {
      // 14. 月牙雙子：雙弦月相星軌陣
      float m1 = smoothstep(0.04, 0.0, abs(max(length(rp1) - 0.62, -(length(rp1 - vec2(0.22, 0.06)) - 0.52))));
      float m2 = smoothstep(0.035, 0.0, abs(max(length(rp2) - 0.38, -(length(rp2 + vec2(0.14, 0.04)) - 0.31))));
      float orb = ln(r - 0.74, 0.012) + smoothstep(0.86, 0.98, cos(a1 * 8.0)) * ln(r - 0.74, 0.046);
      g += m1 * 0.95 + m2 * 0.85 + orb; acc = orb * 0.9;
    } else {
      // 15. 炎龍（第120關）：龍翼八角熔岩法陣
      float s8 = ln(starD(rp1, 4.0, 0.66), 0.016) + ln(starD(rp2, 4.0, 0.46), 0.015);
      float sc = smoothstep(0.40, 0.47, hexD(hexCell(rp1 * 3.8))) * smoothstep(0.45, 0.78, r) * step(r, 0.82);
      float lava = (1.0 - smoothstep(0.32, 0.56, abs(fbm(rp2 * 3.2 + vec2(uT * 0.6, -uT * 0.5)) - 0.5) * 2.0)) * step(r, 0.76);
      g += s8 + sc * 0.72 + lava * 0.62; acc = lava * 0.95;
    }
    // 淡淡地底光暈，保持飽和不洗白
    g += smoothstep(1.0, 0.15, r) * 0.11;
  } else {
    // 第 2 層懸浮外冠環：反向旋轉＋外緣尖紋
    float crown = ln(r - (0.76 + 0.06 * cos(a2 * 8.0)), 0.022);
    float ticks = smoothstep(0.74, 0.94, cos(a1 * 16.0)) * ln(r - 0.88, 0.045);
    g += crown * 0.9 + ticks * 0.8;
    acc = ticks;
  }

  float bright = mix(0.32, 1.0, smoothstep(0.0, 0.76, uK)) * (1.0 - smoothstep(0.92, 1.0, uK));
  float pulse = 0.90 + 0.10 * sin(uT * 8.5 + conv * 12.0);
  float al = clamp(g, 0.0, 1.0) * bright * pulse * uOp * (1.0 - smoothstep(0.95, 1.04, r));
  if (al < 0.01) discard;

  vec3 baseCol = mix(uC, uA, clamp(acc * 0.65, 0.0, 0.70));
  vec3 col = mix(uD, baseCol, smoothstep(0.08, 0.52, g));
  col = mix(col, uH, smoothstep(0.68, 1.0, g) * (0.45 + 0.30 * uK));
  float ad = uAdd * (0.65 + 0.35 * uK);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * al, al * (1.0 - ad));
}`,
});

// 3. 飛行彈環狀緩衝拖尾著色器（新增第 2 支自製 shader；單一 Points ≤26 顆，不洗白）
const trailMat = (BL, tex) => new THREE.ShaderMaterial({
  ...BL,
  uniforms: {
    uTex: { value: tex },
    uVH: { value: viewH() },
    uOp: { value: 0.92 },
    uAdd: { value: 0.28 },
    uC0: { value: new THREE.Color('#ffffff') },
    uC1: { value: new THREE.Color('#ffffff') },
    uC2: { value: new THREE.Color('#000000') },
  },
  vertexShader: `
attribute float aLife;
attribute float aSz;
attribute float aSeed;
uniform float uVH;
varying float vL;
varying float vS;
void main(){
  vL = aLife;
  vS = aSeed;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float alive = step(0.0, aLife) * step(aLife, 1.0);
  float shrink = mix(1.06, 0.24, clamp(aLife, 0.0, 1.0));
  float pix = uVH * 0.5 * projectionMatrix[1][1];
  gl_PointSize = clamp(alive * aSz * shrink * pix / max(0.5, -mv.z), 0.0, 84.0);
}`,
  fragmentShader: `
uniform sampler2D uTex;
uniform float uOp, uAdd;
uniform vec3 uC0, uC1, uC2;
varying float vL, vS;
void main(){
  if (vL < 0.0 || vL > 1.0) discard;
  vec4 t = texture2D(uTex, gl_PointCoord);
  float fade = 1.0 - smoothstep(0.18, 1.0, vL);
  float a = t.a * uOp * fade;
  if (a < 0.01) discard;
  float w = clamp(vL + (vS - 0.5) * 0.14, 0.0, 1.0);
  vec3 col = w < 0.35 ? mix(uC0, uC1, smoothstep(0.0, 0.35, w)) : mix(uC1, uC2, smoothstep(0.35, 1.0, w));
  col *= (0.62 + 0.52 * t.r);
  float ad = uAdd * (1.0 - vL * 0.72);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - ad));
}`,
});

// 共用中央 35% 防遮擋輔助片段：實心圓模式下中央高度嚴格低於 1.15
const GLSL_CENTER_CAP = `
  if (mode < 0.5 && P2 < 0.01) {
    float cFade = smoothstep(P1 * 0.24, P1 * 0.48, length(p.xz));
    p.y = min(p.y, mix(1.08, max(1.15, p.y), cFade));
  }`;

// 13 種形狀自適應 GPU 粒子軌跡（嚴守甜甜圈內圈安全區、外緣不超界、中央 35% 低密度且低高度）
const SWARMS = {
  // 1. 螺旋吸入／邊緣收束（蓄力主力）
  p_inflow: `
  float mode = uQ1.x, P1 = max(0.5, uQ1.y), P2 = uQ1.z, D = max(0.2, uQ1.w);
  float per = clamp(D * (0.52 + 0.36 * aS.z), 0.28, 0.92);
  float g = fract(uT / per + aB.x);
  float uk = clamp(uT / D, 0.0, 1.0);
  float env = smoothstep(0.0, 0.14, uk) * (1.0 - smoothstep(0.84, 1.0, uk));
  float prog = uQ2.w > 0.5 ? g : (1.0 - g);
  float hy = 0.12 + uQ2.x * (0.22 + 0.78 * aS.w) * (0.35 + 0.65 * g);
  if (mode < 0.5) {
    float rIn = clamp(P2, 0.0, max(0.0, P1 - 0.25));
    float rMin = max(rIn, P1 * uQ2.z);
    float r = mix(rMin, P1 * (0.92 + 0.10 * aS.y), prog * prog);
    float th = a + (1.0 - prog) * uQ2.y;
    p = vec3(sin(th) * r, hy, cos(th) * r);
  } else if (mode < 1.5) {
    float halfA = clamp(P2, 0.2, 6.2831853) * 0.5;
    float r = P1 * mix(0.10 + 0.16 * uQ2.z, 0.98, prog * prog);
    float th0 = (aS.x - 0.5) * 1.92 * halfA;
    float th = clamp(th0 + sin(g * 3.1415926) * uQ2.y * 0.14 * halfA, -halfA, halfA);
    p = vec3(sin(th) * r, hy, cos(th) * r);
  } else {
    float halfW = max(0.25, P2 * 0.5);
    float z = P1 * mix(0.04, 0.98, prog);
    float x = (aS.y - 0.5) * 1.94 * halfW * mix(0.28, 0.96, prog);
    p = vec3(x, hy, z);
  }
  l = env < 0.03 ? -1.0 : (0.10 + 0.86 * g);
  sz = (0.45 + 0.72 * aB.y) * env * (0.55 + 0.62 * sin(g * 3.1415926));`,

  // 2. 貼地湧動／冒泡／毒霧翻騰（蓄力 & 命中霧氣；命中時偏向外緣）
  p_simmer: `
  float mode = uQ1.x, P1 = max(0.5, uQ1.y), P2 = uQ1.z, D = max(0.2, uQ1.w);
  float g = 0.0, env = 1.0;
  if (uQ2.w > 1.5) {
    float b = aB.x * D * 0.24;
    g = (uT - b) / max(0.25, D * (0.66 + 0.30 * aS.z));
  } else {
    float per = clamp(D * (0.50 + 0.38 * aS.z), 0.28, 0.95);
    g = fract(uT / per + aB.x);
    float uk = clamp(uT / D, 0.0, 1.0);
    env = smoothstep(0.0, 0.15, uk) * (1.0 - smoothstep(0.84, 1.0, uk));
  }
  float gc = clamp(g, 0.0, 1.0);
  float hy = uQ2.w < 0.0 ? (1.0 - gc) : (uQ2.w > 1.5 ? sqrt(max(0.0, gc)) : gc);
  float py = 0.12 + uQ2.x * hy * (0.42 + 0.58 * aS.w);
  if (mode < 0.5) {
    float rIn = clamp(P2, 0.0, max(0.0, P1 - 0.25));
    float uBase = (uQ2.w > 1.5 && rIn < 0.01) ? (aS.y < 0.08 ? aS.y * 1.4 : mix(0.16, 1.0, (aS.y - 0.08) / 0.92)) : aS.y;
    float u = mix(uBase, 0.58 + 0.42 * aS.y, uQ2.z);
    float r = sqrt(max(0.0, mix(rIn * rIn, P1 * P1, clamp(u, 0.0, 1.0))));
    float th = a + sin(uT * 2.6 + aS.w * 6.2831853) * uQ2.y * 0.14;
    p = vec3(sin(th) * r, py, cos(th) * r);
  } else if (mode < 1.5) {
    float halfA = clamp(P2, 0.2, 6.2831853) * 0.5;
    float u = mix(aS.y, 0.55 + 0.45 * aS.y, uQ2.z);
    float r = sqrt(clamp(u, 0.02, 1.0)) * P1;
    float th = clamp((aS.x - 0.5) * 1.92 * halfA + sin(uT * 3.0 + aS.w * 6.2831853) * uQ2.y * 0.05 * halfA, -halfA, halfA);
    p = vec3(sin(th) * r, py, cos(th) * r);
  } else {
    float halfW = max(0.25, P2 * 0.5);
    float x = clamp((aS.y - 0.5) * 1.90 * halfW + sin(uT * 3.2 + a) * uQ2.y * 0.18 * halfW, -halfW, halfW);
    p = vec3(x, py, aS.x * P1);
  }
  ${GLSL_CENTER_CAP}
  l = (g < 0.0 || g > 1.0 || env < 0.03) ? -1.0 : (0.08 + 0.90 * gc);
  sz = (0.50 + 0.74 * aB.y) * env * (uQ2.w > 1.5 ? (0.72 + 0.78 * gc) : (0.62 + 0.50 * sin(gc * 3.1415926)));`,

  // 3. 軌道旋流／雙環時輪（蓄力 & 日冕／時之環爆發）
  p_orbit_w: `
  float mode = uQ1.x, P1 = max(0.5, uQ1.y), P2 = uQ1.z, D = max(0.2, uQ1.w);
  float g = 0.0, env = 1.0, lv = 0.0;
  if (uQ2.w > 0.5) {
    g = uT / D;
    lv = 0.06 + 0.94 * clamp(g, 0.0, 1.0);
  } else {
    float per = clamp(D * (0.62 + 0.30 * aS.z), 0.32, 1.15);
    g = fract(uT / per + aB.x);
    float uk = clamp(uT / D, 0.0, 1.0);
    env = smoothstep(0.0, 0.12, uk) * (1.0 - smoothstep(0.85, 1.0, uk));
    lv = 0.12 + 0.80 * g;
  }
  float gc = clamp(g, 0.0, 1.0);
  if (mode < 0.5) {
    float rIn = clamp(P2, 0.0, max(0.0, P1 - 0.25));
    float band = aS.y < 0.58 ? mix(rIn, P1, 0.96) : mix(rIn, P1, mix(0.52, 0.40, uQ2.z));
    float r = mix(sqrt(max(0.0, mix(rIn * rIn, P1 * P1, mix(0.16, 1.0, aS.y)))), band, uQ2.z);
    r = clamp(r + (aS.w - 0.5) * 0.22, rIn, P1 * 1.06);
    float dir = aS.y < 0.58 ? 1.0 : -1.15;
    float th = a + uT * uQ2.y * dir;
    float hy = 0.14 + uQ2.x * (0.25 + 0.75 * aS.w) * (0.6 + 0.4 * sin(th * 2.0 + uT * 4.0));
    p = vec3(sin(th) * r, hy, cos(th) * r);
  } else if (mode < 1.5) {
    float halfA = clamp(P2, 0.2, 6.2831853) * 0.5;
    float r = P1 * mix(0.36 + 0.64 * aS.y, aS.y < 0.62 ? 0.95 : 0.54, uQ2.z);
    float u = fract(aB.x + uT * abs(uQ2.y) * 0.36);
    float sgn = uQ2.y >= 0.0 ? 1.0 : -1.0;
    float th = (u * 2.0 - 1.0) * halfA * sgn;
    p = vec3(sin(th) * r, 0.14 + uQ2.x * (0.25 + 0.75 * aS.w), cos(th) * r);
  } else {
    float halfW = max(0.25, P2 * 0.5);
    float z = fract(aB.x + uT * abs(uQ2.y) * 0.40) * P1;
    float side = aS.y < 0.5 ? -1.0 : 1.0;
    float x = side * halfW * mix(aS.z, 0.86 + 0.12 * aS.z, uQ2.z);
    p = vec3(x, 0.14 + uQ2.x * (0.25 + 0.75 * aS.w), z);
  }
  ${GLSL_CENTER_CAP}
  l = (env < 0.03 || g > 1.0) ? -1.0 : lv;
  sz = (0.46 + 0.74 * aB.y) * env * (1.0 - 0.35 * gc);`,

  // 4. 地面衝擊環／波牆往外推（從外中段出發，不蓋中央主角）
  p_shockring: `
  float mode = uQ1.x, P1 = max(0.5, uQ1.y), P2 = uQ1.z, D = max(0.2, uQ1.w);
  float b = aS.z * D * uQ2.z;
  float g = (uT - b) / max(0.24, D - b);
  float gc = clamp(g, 0.0, 1.0);
  float e = 1.0 - pow(max(0.0001, 1.0 - gc), 2.1);
  float crest = sin(gc * 3.1415926) * uQ2.x * (0.35 + 0.65 * aS.y) + uQ2.y * aS.y * e;
  if (mode < 0.5) {
    float rIn = clamp(P2, 0.0, max(0.0, P1 - 0.25));
    float rStart = max(rIn + 0.12, P1 * 0.34);
    float r = mix(rStart, P1 * 1.07, e) - aS.y * min(1.0, (P1 - rIn) * uQ2.w);
    r = max(rIn, r);
    p = vec3(sin(a) * r, 0.14 + crest, cos(a) * r);
  } else if (mode < 1.5) {
    float halfA = clamp(P2, 0.2, 6.2831853) * 0.5;
    float th = (aS.x - 0.5) * 1.96 * halfA;
    float r = max(P1 * 0.22, P1 * 1.07 * e - aS.y * min(1.1, P1 * uQ2.w));
    p = vec3(sin(th) * r, 0.14 + crest, cos(th) * r);
  } else {
    float halfW = max(0.25, P2 * 0.5);
    float z = max(0.0, P1 * 1.05 * e - aS.y * min(2.0, P1 * uQ2.w));
    float x = (aS.x - 0.5) * 1.92 * halfW * (0.90 + 0.12 * e);
    p = vec3(x, 0.14 + crest, z);
  }
  ${GLSL_CENTER_CAP}
  l = (g < 0.0 || g > 1.0) ? -1.0 : (0.06 + 0.94 * gc);
  sz = (0.55 + 0.72 * aB.y) * (0.80 + 0.55 * gc);`,

  // 5. 螺旋旋風／虛空吸入漩渦（外緣高、中央低）
  p_vortex: `
  float mode = uQ1.x, P1 = max(0.5, uQ1.y), P2 = uQ1.z, D = max(0.2, uQ1.w);
  float b = aB.x * D * 0.18;
  float g = (uT - b) / max(0.25, D - b);
  float gc = clamp(g, 0.0, 1.0);
  float hy = 0.14 + uQ2.x * pow(max(0.0001, gc), 0.75) * (0.40 + 0.60 * aS.w);
  if (mode < 0.5) {
    float rIn = clamp(P2, 0.0, max(0.0, P1 - 0.25));
    float u = rIn < 0.01 ? (aS.y < 0.08 ? aS.y * 1.5 : mix(0.16, 1.0, (aS.y - 0.08) / 0.92)) : aS.y;
    float baseR = sqrt(max(0.0, mix(rIn * rIn, P1 * P1, clamp(u, 0.0, 1.0))));
    float r = uQ2.w > 0.5
      ? mix(baseR, mix(max(rIn, P1 * 0.32), baseR, 0.30), gc)
      : mix(mix(max(rIn, P1 * 0.36), baseR, 0.52), baseR * (1.0 + uQ2.z * 0.07), sqrt(max(0.0, gc)));
    r = clamp(r, rIn, P1 * 1.08);
    float th = a + gc * uQ2.y * (1.30 - 0.48 * aS.y);
    p = vec3(sin(th) * r, hy, cos(th) * r);
  } else if (mode < 1.5) {
    float halfA = clamp(P2, 0.2, 6.2831853) * 0.5;
    float r0 = P1 * (0.34 + 0.66 * sqrt(max(0.0, aS.y)));
    float r = clamp(uQ2.w > 0.5 ? mix(r0, r0 * 0.42, gc) : mix(r0 * 0.52, r0 * 1.06, sqrt(max(0.0, gc))), 0.14, P1 * 1.08);
    float swirl = sin(gc * uQ2.y + aS.z * 6.2831853) * 0.28 * halfA;
    float th = clamp((aS.x - 0.5) * 1.76 * halfA + swirl, -halfA, halfA);
    p = vec3(sin(th) * r, hy, cos(th) * r);
  } else {
    float halfW = max(0.25, P2 * 0.5);
    float z = P1 * (uQ2.w > 0.5 ? (1.0 - gc * 0.72) * aS.x : clamp(aS.x * 0.64 + gc * 0.42, 0.0, 1.05));
    float q = a + gc * uQ2.y + z * 0.75;
    float rad = halfW * (0.34 + 0.64 * aS.y);
    p = vec3(cos(q) * rad, 0.22 + uQ2.x * (0.24 + 0.55 * gc) + sin(q) * min(rad, 1.1) * 0.40, z);
  }
  ${GLSL_CENTER_CAP}
  l = (g < 0.0 || g > 1.0) ? -1.0 : (0.06 + 0.94 * gc);
  sz = (0.50 + 0.76 * aB.y) * (1.16 - 0.40 * gc);`,

  // 6. 尖刺／噴柱沿外環竄起（避開中央 35% 主角位置）
  p_spikes: `
  float mode = uQ1.x, P1 = max(0.5, uQ1.y), P2 = uQ1.z, D = max(0.2, uQ1.w);
  float N = max(3.0, floor(uQ2.y));
  float id = floor(aB.x * N);
  float h1 = fract(sin(id * 127.1 + 1.7) * 43758.5453);
  float h2v = fract(sin(id * 311.7 + 4.3) * 43758.5453);
  float b = (id / N) * D * uQ2.z;
  float g = (uT - b) / max(0.24, D - b);
  float gc = clamp(g, 0.0, 1.0);
  float rise = smoothstep(0.0, 0.24, gc) * (1.0 - 0.22 * smoothstep(0.70, 1.0, gc));
  float hv = aS.y;
  float spikeR = max(0.18, min(0.85, P1 * 0.08)) * mix(1.0, 1.0 - hv * uQ2.w, 0.85);
  float py = 0.10 + uQ2.x * hv * rise * (0.64 + 0.46 * h1);
  if (mode < 0.5) {
    float rIn = clamp(P2, 0.0, max(0.0, P1 - 0.25));
    float rFloor = max(rIn, P1 * 0.42);
    float cr = sqrt(max(0.0, mix(rFloor * rFloor, P1 * P1, 0.12 + 0.84 * h2v)));
    float ca = ((id + 0.5 * h1) / N) * 6.2831853;
    vec2 pos2 = vec2(sin(ca) * cr + cos(a) * spikeR * aS.z, cos(ca) * cr + sin(a) * spikeR * aS.z);
    float d2 = max(0.001, length(pos2));
    if (rIn > 0.01 && d2 < rIn) pos2 = pos2 * (rIn / d2);
    if (d2 > P1 * 1.06) pos2 = pos2 * (P1 * 1.06 / d2);
    p = vec3(pos2.x, py, pos2.y);
  } else if (mode < 1.5) {
    float halfA = clamp(P2, 0.2, 6.2831853) * 0.5;
    float cr = P1 * (0.36 + 0.62 * sqrt(max(0.0, h2v)));
    float ca = ((id + 0.5) / N - 0.5) * 1.88 * halfA;
    vec2 pos2 = vec2(sin(ca) * cr + cos(a) * spikeR * aS.z, cos(ca) * cr + sin(a) * spikeR * aS.z);
    float pd0 = length(pos2);
    float pd = min(P1 * 1.06, max(0.1, pd0));
    float pa = clamp(pd0 > 0.0001 ? atan(pos2.x, pos2.y) : 0.0, -halfA, halfA);
    p = vec3(sin(pa) * pd, py, cos(pa) * pd);
  } else {
    float halfW = max(0.25, P2 * 0.5);
    float cz = P1 * ((id + 0.35 + 0.30 * h1) / N);
    float side = h2v < 0.5 ? -1.0 : 1.0;
    float cx = side * halfW * (0.42 + 0.48 * fract(h2v * 2.0));
    p = vec3(clamp(cx + cos(a) * spikeR * aS.z, -halfW, halfW), py, clamp(cz + sin(a) * spikeR * aS.z, 0.0, P1 * 1.04));
  }
  ${GLSL_CENTER_CAP}
  l = (g < 0.0 || g > 1.0) ? -1.0 : (0.05 + 0.95 * gc);
  sz = (0.46 + 0.72 * aB.y) * (1.16 - 0.56 * hv);`,

  // 7. 彈跳碎塊／水滴／蜂蜜團／雪球（偏向外緣反彈）
  p_bounce: `
  float mode = uQ1.x, P1 = max(0.5, uQ1.y), P2 = uQ1.z, D = max(0.2, uQ1.w);
  float b = aS.z * D * 0.14;
  float g = (uT - b) / max(0.28, D - b);
  float gc = clamp(g, 0.0, 1.0);
  float py = 0.12 + abs(sin(gc * 3.1415926 * uQ2.y)) * uQ2.x * (0.44 + 0.56 * aS.w) * exp(-gc * uQ2.w);
  if (mode < 0.5) {
    float rIn = clamp(P2, 0.0, max(0.0, P1 - 0.25));
    float rFloor = max(rIn, P1 * 0.38);
    float r0 = sqrt(max(0.0, mix(rFloor * rFloor, P1 * P1, aS.y * 0.72)));
    float r1 = clamp(r0 + (P1 - rIn) * (0.14 + 0.38 * aS.z) * uQ2.z, rIn, P1 * 1.08);
    float r = mix(r0, r1, gc);
    p = vec3(sin(a) * r, py, cos(a) * r);
  } else if (mode < 1.5) {
    float halfA = clamp(P2, 0.2, 6.2831853) * 0.5;
    float th = (aS.x - 0.5) * 1.90 * halfA;
    float r0 = P1 * (0.34 + 0.44 * sqrt(max(0.0, aS.y)));
    float r1 = min(P1 * 1.08, r0 + P1 * 0.36 * uQ2.z * aS.z);
    float r = mix(r0, r1, gc);
    p = vec3(sin(th) * r, py, cos(th) * r);
  } else {
    float halfW = max(0.25, P2 * 0.5);
    float z0 = P1 * aB.x * 0.85;
    float z = min(P1 * 1.05, z0 + P1 * 0.20 * uQ2.z * gc);
    float x = clamp((aS.y - 0.5) * 1.88 * halfW + (aS.x - 0.5) * halfW * 0.42 * gc, -halfW * 1.05, halfW * 1.05);
    p = vec3(x, py, z);
  }
  ${GLSL_CENTER_CAP}
  l = (g < 0.0 || g > 1.0) ? -1.0 : (0.06 + 0.94 * gc);
  sz = (0.46 + 0.76 * aB.y) * (1.0 - 0.34 * gc);`,

  // 8. 扇形橫掃／斬擊弧光（聚焦外緣弧線）
  p_sweep: `
  float mode = uQ1.x, P1 = max(0.5, uQ1.y), P2 = uQ1.z, D = max(0.2, uQ1.w);
  float k = aB.x;
  float b = k * D * 0.35;
  float g = (uT - b) / max(0.22, D * 0.65);
  float gc = clamp(g, 0.0, 1.0);
  float sgn = uQ2.y >= 0.0 ? 1.0 : -1.0;
  float py = 0.36 + uQ2.x * aS.w + gc * uQ2.w;
  if (mode < 0.5) {
    float rIn = clamp(P2, 0.0, max(0.0, P1 - 0.25));
    float th = k * 6.2831853 * sgn + gc * 0.45 * sgn;
    float u = mix(0.42 + 0.58 * aS.y, 0.70 + 0.30 * aS.y, uQ2.z);
    float r = clamp(mix(rIn, P1 * 1.06, u), rIn, P1 * 1.08);
    p = vec3(sin(th) * r, py, cos(th) * r);
  } else if (mode < 1.5) {
    float halfA = clamp(P2, 0.2, 6.2831853) * 0.5;
    float th = (k - 0.5) * 1.96 * halfA * sgn;
    float u = mix(0.38 + 0.62 * aS.y, 0.58 + 0.42 * aS.y, uQ2.z);
    float r = clamp(P1 * u + gc * 0.30, 0.14, P1 * 1.08);
    p = vec3(sin(th) * r, py, cos(th) * r);
  } else {
    float halfW = max(0.25, P2 * 0.5);
    float z = clamp(k * P1 + gc * P1 * 0.08, 0.0, P1 * 1.06);
    float x = (aS.y - 0.5) * 1.94 * halfW * mix(1.0, 0.45 + 0.55 * aS.z, uQ2.z);
    p = vec3(x, py, z);
  }
  ${GLSL_CENTER_CAP}
  l = (g < 0.0 || g > 1.0) ? -1.0 : (0.05 + 0.95 * gc);
  sz = (0.50 + 0.72 * aB.y) * (1.0 - 0.42 * gc);`,

  // 9. 高速爆衝／毒針齊射／寒風拖尾
  p_rush: `
  float mode = uQ1.x, P1 = max(0.5, uQ1.y), P2 = uQ1.z, D = max(0.2, uQ1.w);
  float b = aB.x * D * uQ2.w;
  float g = (uT - b) / max(0.22, D - b);
  float gc = clamp(g, 0.0, 1.0);
  float e = 1.0 - (1.0 - gc) * (1.0 - gc);
  float py = 0.28 + uQ2.x * (0.24 + 0.76 * aS.w);
  if (mode < 0.5) {
    float rIn = clamp(P2, 0.0, max(0.0, P1 - 0.25));
    float rayA = uQ2.y > 1.5
      ? (floor(aS.x * uQ2.y) / uQ2.y * 6.2831853 + (aS.z - 0.5) * (0.26 / max(1.0, uQ2.y * 0.2)))
      : a;
    float rStart = max(rIn, P1 * 0.36);
    float r = max(rIn, mix(rStart, P1 * 1.08, e * (0.35 + 0.65 * aS.y)));
    p = vec3(sin(rayA) * r, py + sin(gc * 9.0 + a) * uQ2.z, cos(rayA) * r);
  } else if (mode < 1.5) {
    float halfA = clamp(P2, 0.2, 6.2831853) * 0.5;
    float th = (aS.x - 0.5) * 1.92 * halfA;
    float r = mix(P1 * 0.28, P1 * 1.08, e * (0.30 + 0.70 * aS.y));
    p = vec3(sin(th) * r, py + sin(gc * 9.0 + a) * uQ2.z, cos(th) * r);
  } else {
    float halfW = max(0.25, P2 * 0.5);
    float z = P1 * 1.05 * clamp(aB.x * 0.35 + e * 0.72, 0.0, 1.05);
    float x = clamp((aS.y - 0.5) * 1.88 * halfW + sin(z * 0.7 - uT * 14.0 + a) * uQ2.z * halfW * 0.24, -halfW * 1.05, halfW * 1.05);
    p = vec3(x, py, z);
  }
  ${GLSL_CENTER_CAP}
  l = (g < 0.0 || g > 1.0) ? -1.0 : (0.05 + 0.95 * gc);
  sz = (0.45 + 0.72 * aB.y) * (1.10 - 0.45 * gc);`,

  // 10. 逆流懸浮／時間倒流金沙（偏向外環懸浮）
  p_reverse: `
  float mode = uQ1.x, P1 = max(0.5, uQ1.y), P2 = uQ1.z, D = max(0.2, uQ1.w);
  float b = aS.z * D * 0.20;
  float g = (uT - b) / max(0.26, D - b);
  float gc = clamp(g, 0.0, 1.0);
  float warp = gc - uQ2.z * 0.14 * sin(gc * 6.2831853);
  float py = 0.10 + uQ2.x * warp * (0.50 + 0.50 * aS.w);
  if (mode < 0.5) {
    float rIn = clamp(P2, 0.0, max(0.0, P1 - 0.25));
    float u = rIn < 0.01 ? (aS.y < 0.08 ? aS.y * 1.4 : mix(0.18, 1.0, (aS.y - 0.08) / 0.92)) : aS.y;
    float r = sqrt(max(0.0, mix(rIn * rIn, P1 * P1, clamp(u, 0.0, 1.0))));
    float th = a + warp * uQ2.y;
    p = vec3(sin(th) * r, py, cos(th) * r);
  } else if (mode < 1.5) {
    float halfA = clamp(P2, 0.2, 6.2831853) * 0.5;
    float r = P1 * (0.34 + 0.66 * sqrt(max(0.0, aS.y)));
    float th = clamp((aS.x - 0.5) * 1.92 * halfA + sin(warp * 3.1415926) * uQ2.y * 0.08, -halfA, halfA);
    p = vec3(sin(th) * r, py, cos(th) * r);
  } else {
    float halfW = max(0.25, P2 * 0.5);
    float z = aB.x * P1;
    float x = clamp((aS.y - 0.5) * 1.88 * halfW + sin(warp * 5.0 + a) * uQ2.w * 0.34, -halfW, halfW);
    p = vec3(x, py, z);
  }
  ${GLSL_CENTER_CAP}
  l = (g < 0.0 || g > 1.0) ? -1.0 : (0.06 + 0.94 * gc);
  sz = (0.46 + 0.74 * aB.y) * (0.76 + 0.40 * sin(gc * 3.1415926));`,

  // 11. 階段二專屬：主題餘韻留存（0.25~1.35 秒留在外緣地面或低空，不遮中央）
  // q2 = [maxH, spin, rimBias(0..1), style(0:晶簇/火星上升, 1:盤旋漂浮光塵, 2:貼地冒泡翻湧)]
  p_linger: `
  float mode = uQ1.x, P1 = max(0.5, uQ1.y), P2 = uQ1.z, D = max(0.3, uQ1.w);
  float b = D * (0.14 + 0.20 * aB.x);
  float g = (uT - b) / max(0.28, D - b);
  float gc = clamp(g, 0.0, 1.0);
  float sty = uQ2.w;
  float py = 0.12;
  if (sty < 0.5) {
    py = 0.10 + uQ2.x * smoothstep(0.0, 0.32, gc) * (0.35 + 0.65 * aS.w) + gc * 0.28;
  } else if (sty < 1.5) {
    py = 0.14 + uQ2.x * pow(max(0.0001, gc), 0.8) * (0.40 + 0.60 * aS.w) + 0.14 * sin(uT * 4.5 + a * 2.0);
  } else {
    py = 0.10 + abs(sin(gc * 3.1415926 * 2.0 + aS.z * 3.14)) * uQ2.x * (0.38 + 0.62 * aS.w);
  }
  if (mode < 0.5) {
    float rIn = clamp(P2, 0.0, max(0.0, P1 - 0.25));
    float rMin = max(rIn, P1 * mix(0.42, 0.66, clamp(uQ2.z, 0.0, 1.0)));
    float r = sqrt(max(0.0, mix(rMin * rMin, P1 * P1 * 0.98, aS.y)));
    float th = a + gc * uQ2.y * (sty > 0.5 && sty < 1.5 ? 1.0 : 0.35);
    p = vec3(sin(th) * r, py, cos(th) * r);
  } else if (mode < 1.5) {
    float halfA = clamp(P2, 0.2, 6.2831853) * 0.5;
    float r = P1 * mix(0.40, 0.98, sqrt(max(0.0, aS.y)));
    float th = clamp((aS.x - 0.5) * 1.90 * halfA + sin(gc * 4.0 + a) * uQ2.y * 0.06 * halfA, -halfA, halfA);
    p = vec3(sin(th) * r, py, cos(th) * r);
  } else {
    float halfW = max(0.25, P2 * 0.5);
    float side = aS.z < 0.5 ? -1.0 : 1.0;
    float x = side * halfW * mix(0.44, 0.96, aS.y);
    float z = clamp(aS.x * P1 + sin(gc * 3.0 + a) * 0.35, 0.0, P1 * 1.02);
    p = vec3(x, py, z);
  }
  ${GLSL_CENTER_CAP}
  l = (g < 0.0 || g > 1.0) ? -1.0 : (0.08 + 0.92 * gc);
  sz = (0.48 + 0.72 * aB.y) * smoothstep(0.0, 0.16, gc) * (1.0 - 0.32 * gc);`,

  // 12. 階段三專屬：外緣揚起殘屑（只從攻擊邊界外環起飛，絕不進入中央 35% 與甜甜圈安全區）
  // q2 = [kickH, swirl, outward, bounce]
  p_rim: `
  float mode = uQ1.x, P1 = max(0.5, uQ1.y), P2 = uQ1.z, D = max(0.2, uQ1.w);
  float b = aS.z * D * 0.18;
  float g = (uT - b) / max(0.24, D - b);
  float gc = clamp(g, 0.0, 1.0);
  float arcY = uQ2.w > 0.5
    ? abs(sin(gc * 3.1415926 * 1.8)) * exp(-gc * 0.9)
    : 4.0 * gc * (1.0 - gc);
  float py = 0.10 + uQ2.x * arcY * (0.48 + 0.52 * aS.w);
  if (mode < 0.5) {
    float rIn = clamp(P2, 0.0, max(0.0, P1 - 0.25));
    float rBand0 = max(rIn + 0.06, mix(rIn, P1, 0.74));
    float r0 = mix(rBand0, P1 * 0.98, aS.y);
    float r = clamp(r0 + P1 * 0.09 * uQ2.z * gc, rIn, P1 * 1.08);
    float th = a + gc * uQ2.y;
    p = vec3(sin(th) * r, py, cos(th) * r);
  } else if (mode < 1.5) {
    float halfA = clamp(P2, 0.2, 6.2831853) * 0.5;
    float onEdge = step(0.62, aS.w);
    float th = onEdge > 0.5
      ? (aS.x < 0.5 ? -1.0 : 1.0) * halfA * mix(0.84, 1.0, aS.y)
      : (aS.x - 0.5) * 1.96 * halfA;
    float r = onEdge > 0.5
      ? P1 * (0.38 + 0.62 * aB.x)
      : P1 * clamp(mix(0.76, 1.02, aS.y) + 0.06 * uQ2.z * gc, 0.40, 1.08);
    p = vec3(sin(th) * r, py, cos(th) * r);
  } else {
    float halfW = max(0.25, P2 * 0.5);
    float side = aS.y < 0.5 ? -1.0 : 1.0;
    float x = side * halfW * clamp(mix(0.76, 1.02, aS.z) + 0.06 * uQ2.z * gc, 0.50, 1.08);
    float z = clamp(aB.x * P1 + gc * 0.6, 0.0, P1 * 1.04);
    p = vec3(x, py, z);
  }
  l = (g < 0.0 || g > 1.0) ? -1.0 : (0.05 + 0.95 * gc);
  sz = (0.44 + 0.72 * aB.y) * (1.0 - 0.36 * gc);`,

  // 13. 大絕招專屬：環繞上升能量流＋最後 0.3 秒猛烈向內收束
  // q1 = [R, H, T, spin]; q2 = [mode(0:螺旋上升流, 1:法陣外環光點, 2:貼地能量霧), convergeSec, rInner, twist]
  p_ult: `
  float R = max(1.0, uQ1.x), H = max(1.0, uQ1.y), T = max(0.5, uQ1.z), spin = uQ1.w;
  float mode = uQ2.x, cSec = max(0.10, min(T * 0.45, uQ2.y));
  float uk = clamp(uT / T, 0.0, 1.0);
  float conv = clamp((uT - (T - cSec)) / cSec, 0.0, 1.0);
  float convE = conv * conv;
  float per = clamp(T * (0.42 + 0.32 * aS.z), 0.48, 1.35);
  float g = fract(uT / per + aB.x);
  float env = smoothstep(0.0, 0.12, uk) * (1.0 - smoothstep(0.95, 1.0, uk));
  float rBase = R * mix(uQ2.z, 1.03, aS.y);
  float r = rBase;
  float py = 0.12;
  float th = a + uT * spin * (0.75 + 0.65 * uk) + convE * spin * 0.9;
  if (mode < 0.5) {
    // 環繞上升螺旋能量流
    float rib = floor(aS.x * 4.0) * 1.5707963;
    th = rib + g * uQ2.w + uT * spin * (0.85 + 0.6 * uk) + (aS.z - 0.5) * 0.45;
    r = R * mix(0.98, 0.68, g * 0.65) * (0.88 + 0.18 * aS.y);
    py = 0.14 + H * pow(max(0.0001, g), 0.88) * (0.72 + 0.28 * aS.w);
  } else if (mode < 1.5) {
    // 法陣光塵上升環
    r = rBase * (0.94 + 0.08 * sin(uT * 5.0 + a * 3.0));
    py = 0.16 + H * g * (0.45 + 0.55 * aS.w);
  } else {
    // 貼地旋轉氣浪
    r = R * mix(0.48, 1.05, sqrt(max(0.0, aS.y)));
    py = 0.10 + H * sin(g * 3.1415926) * (0.35 + 0.65 * aS.w);
  }
  // 最後 0.3 秒全體向 Boss 中心收束
  r = mix(r, 0.22 + 0.38 * aS.y, convE);
  py = mix(py, 1.35 + 0.75 * (aS.w - 0.5), convE);
  p = vec3(sin(th) * r, max(0.08, py), cos(th) * r);
  l = env < 0.02 ? -1.0 : (0.08 + 0.86 * (mode < 1.5 ? g : clamp(g * 0.9 + conv * 0.2, 0.0, 1.0)));
  sz = (0.48 + 0.76 * aB.y) * env * mix(1.0, 1.24 - 0.55 * conv, conv);`,
};

// 解析並安全化攻擊形狀參數（支援 R/L/W 到 26+ 或 undefined，絕不產生 NaN）
function parseShape(at, o, tau) {
  const x = num(at && at.x, 0, -200, 200);
  const z = num(at && at.z, 0, -200, 200);
  const raw = (o && o.sh) || 'c';
  const ang = num(o && o.ang, 0, -1e4, 1e4);
  const T = num(o && o.T, 1.0, 0.25, 3.0);

  if (raw === 'a') {
    const R = num(o && o.R, 5, 0.8, 28);
    const arc = num(o && o.arc, 1.4, 0.25, tau);
    const area = 0.5 * arc * R * R;
    const span = Math.min(14, R);
    return {
      sh: 'a', mode: 1, p1: R, p2: arc, R, rIn: 0, arc, L: R, W: R * Math.min(1.6, arc),
      rot: ang, T, x, z, small: R < 3.0,
      areaK: clamp(Math.pow(Math.max(6, area) / 280, 0.42), 0.34, 1.0),
      szK: clamp(0.60 + span * 0.08, 0.68, 1.42),
    };
  }
  if (raw === 'l') {
    const L = num(o && o.L, 10, 1.0, 48);
    const W = num(o && o.W, 2.6, 0.6, 28);
    const area = L * W;
    const span = Math.min(14, Math.max(W, Math.sqrt(area) * 0.55));
    return {
      sh: 'l', mode: 2, p1: L, p2: W, R: W * 0.5, rIn: 0, arc: 0, L, W,
      rot: ang, T, x, z, small: W < 2.2 && L < 5.5,
      areaK: clamp(Math.pow(Math.max(6, area) / 260, 0.42), 0.34, 1.0),
      szK: clamp(0.60 + span * 0.08, 0.68, 1.38),
    };
  }
  const R = num(o && o.R, 4.5, 0.8, 28);
  let rIn = num(o && o.rIn, 0, 0, 27.5);
  if (rIn <= 0.05) rIn = 0;
  else if (rIn >= R - 0.4) rIn = Math.max(0, R * 0.65);
  const area = Math.PI * (R * R - rIn * rIn);
  const span = Math.min(14, rIn > 0 ? Math.max(R - rIn, R * 0.45) : R);
  return {
    sh: 'c', mode: 0, p1: R, p2: rIn, R, rIn, arc: tau, L: R, W: R,
    rot: 0, T, x, z, small: R < 3.0,
    areaK: clamp(Math.pow(Math.max(6, area) / 280, 0.42), 0.34, 1.0),
    szK: clamp(0.60 + span * 0.08, 0.68, 1.42),
  };
}

// 讓 api.emit 嚴格遵守甜甜圈內圈安全區、扇形角度、直線長寬，並偏向外緣不蓋中央
function emitSafe(api, s, opts) {
  const base = {
    shape: opts.shape, col: opts.col, edge: opts.edge,
    n: opts.n, H: opts.H ?? 2.2, g: opts.g ?? 2.4,
    life: opts.life ?? 0.78, stag: opts.stag ?? 0.08,
    size: opts.size ?? 0.46, turn: opts.turn ?? 1.0,
    op: opts.op ?? 0.95, hard: opts.hard,
  };
  if (s.mode === 2) {
    api.emit({ x: s.x, y: opts.y ?? 0.2, z: s.z }, {
      ...base, path: 'line', L: s.L, W: s.W, rot: s.rot,
    });
    return;
  }
  if (s.mode === 1) {
    const half = s.arc * 0.5;
    const sn = Math.sin(Math.min(Math.PI * 0.5, half));
    const d = s.arc >= 2.6 ? s.R * 0.44 : s.R / (1 + sn);
    const rSafe = s.arc >= 2.6 ? s.R * 0.48 : Math.min(s.R * 0.42, d * sn * 0.88);
    if (rSafe >= 0.65) {
      api.emit(
        { x: s.x + Math.sin(s.rot) * d, y: opts.y ?? 0.25, z: s.z + Math.cos(s.rot) * d },
        { ...base, path: opts.path === 'fountain' ? 'fountain' : 'burst', R: rSafe, R0: 0 }
      );
    } else {
      api.emit({ x: s.x, y: opts.y ?? 0.2, z: s.z }, {
        ...base, path: 'line', L: s.R * 0.94, W: Math.max(0.55, s.R * s.arc * 0.52), rot: s.rot,
      });
    }
    return;
  }
  if (s.rIn > 0) {
    api.emit({ x: s.x, y: opts.y ?? 0.2, z: s.z }, {
      ...base, path: 'ring', R0: s.rIn + 0.04, R: s.R * 1.02,
    });
    return;
  }
  // 實心圓：預設從外環（>= 54% 半徑）揚起，絕不蓋住中央主角
  const r0 = opts.rim === false ? 0 : s.R * 0.54;
  api.emit({ x: s.x, y: opts.y ?? 0.2, z: s.z }, {
    ...base,
    path: opts.rim === false ? (opts.path || 'burst') : 'ring',
    R0: r0,
    R: s.R * 1.04,
  });
}

// 地面衝擊＋主題餘韻圖騰（只用於 hit，獨立 geometry/material）
function spawnGround(api, s, style, col, hot, dark, acc, dur, op, add) {
  const m = groundMat(api.BL);
  const U = m.uniforms;
  U.uMode.value = s.mode;
  U.uP1.value = s.p1;
  U.uP2.value = s.p2;
  U.uStyle.value = style;
  U.uOp.value = op * (s.small ? 0.85 : (0.96 - 0.16 * s.areaK));
  U.uAdd.value = add * 0.55;
  U.uC.value.set(col);
  U.uH.value.set(tint(hot, col, 0.45));
  U.uD.value.set(dark);
  U.uA.value.set(acc || col);
  const geo = s.mode === 2
    ? new THREE.PlaneGeometry(s.W * 1.10, s.L * 1.08).rotateX(-Math.PI / 2).translate(0, 0, s.L * 0.54)
    : new THREE.PlaneGeometry(s.R * 2.16, s.R * 2.16).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(s.x, 0.08, s.z);
  mesh.rotation.y = s.rot;
  mesh.renderOrder = 2;
  api.addFx(mesh, dur, (_, k) => { U.uK.value = k; });
}

// 預算守衛：warn <= 2 次 / 120 粒子；hit <= 7 次 / 420 粒子 / <= 2 mesh（R<3 自動減量到約 1/3）
function makeBudget(api, s, isWarn) {
  let calls = 0, used = 0, meshes = 0;
  const smallHit = !isWarn && s.small;
  const maxCalls = isWarn ? 2 : 7;
  const maxPts = isWarn ? 120 : (smallHit ? 140 : 420);
  const maxMeshes = isWarn ? 0 : (smallHit ? 1 : 2);
  const countK = isWarn ? s.areaK : (smallHit ? s.areaK * 0.62 : s.areaK);
  const minSw = smallHit ? 5 : 8;
  const minEm = smallHit ? 3 : 4;
  const at = { x: s.x, y: 0, z: s.z };
  return {
    sw(key, baseN, q2, o) {
      if (calls >= maxCalls) return;
      const room = maxPts - used;
      if (room < minSw) return;
      const n = Math.min(room, Math.max(minSw, Math.round(baseN * countK)));
      calls++; used += n;
      const dur = (o.dur ?? (isWarn ? s.T : 0.90)) * (smallHit ? 0.84 : 1.0);
      api.swarm(at, {
        key, n, dur,
        q1: [s.mode, s.p1, s.p2, dur],
        q2,
        rot: s.rot,
        shape: o.shape || 'flame',
        col: o.col,
        hot: isWarn ? o.hot : tint(o.hot, o.col, 0.5),
        cool: o.cool,
        size: (o.size || 0.9) * s.szK * (isWarn ? 1 : 0.84),
        add: isWarn ? o.add : (o.add || 0) * 0.55,
        op: (o.op ?? (isWarn ? 0.58 : 0.92)) * (isWarn ? 1 : 0.94 - 0.26 * s.areaK),
        order: o.order || 3,
      });
    },
    em(baseN, o) {
      if (calls >= maxCalls) return;
      const room = maxPts - used;
      if (room < minEm) return;
      const n = Math.min(room, Math.max(minEm, Math.round(baseN * countK)));
      calls++; used += n;
      emitSafe(api, s, { ...o, n, size: (o.size || 0.45) * Math.min(1.22, s.szK) });
    },
    gnd(style, col, hot, dark, acc, dur = 1.28, op = 0.72, add = 0.24) {
      if (meshes >= maxMeshes) return;
      meshes++;
      spawnGround(api, s, style, col, hot, dark, acc, dur * (smallHit ? 0.76 : 1.0), op, add);
    },
  };
}

// 大絕招登場演出（半徑 ~5.5 旋轉法陣 + 環繞上升能量流 + 最後 0.3 秒向內收束；<=4 次、<=420 粒子、<=2 mesh）
function runUlt(api, th, at, o) {
  const x = num(at && at.x, 0, -200, 200);
  const z = num(at && at.z, 0, -200, 200);
  const T = num(o && o.T, 2.0, 0.6, 5.0);
  const R = num(o && o.R, 5.5, 2.8, 10.0);
  const u = th.ult;
  const pos = { x, y: 0, z };

  // Mesh 1：地面大型主題旋轉法陣
  const m1 = ultMat(api.BL);
  const U1 = m1.uniforms;
  U1.uDur.value = T;
  U1.uStyle.value = th.id;
  U1.uLayer.value = 0;
  U1.uOp.value = u.op ?? 0.88;
  U1.uAdd.value = (u.add ?? 0.32) * 0.55;
  U1.uC.value.set(u.col);
  U1.uH.value.set(tint(u.hot, u.col, 0.42));
  U1.uD.value.set(u.cool);
  U1.uA.value.set(u.acc || u.col);
  const g1 = new THREE.PlaneGeometry(R * 2.12, R * 2.12).rotateX(-Math.PI / 2);
  const mesh1 = new THREE.Mesh(g1, m1);
  mesh1.position.set(x, 0.06, z);
  mesh1.renderOrder = 1;
  api.addFx(mesh1, T, (_, k) => { U1.uK.value = k; U1.uT.value = k * T; });

  // Mesh 2：上升反向旋轉光冠外環（最後 0.3 秒一起向內收束）
  const m2 = ultMat(api.BL);
  const U2 = m2.uniforms;
  U2.uDur.value = T;
  U2.uStyle.value = th.id;
  U2.uLayer.value = 1;
  U2.uOp.value = (u.op ?? 0.88) * 0.72;
  U2.uAdd.value = (u.add ?? 0.32) * 0.55;
  U2.uC.value.set(u.acc || u.col);
  U2.uH.value.set(tint(u.hot, u.acc || u.col, 0.42));
  U2.uD.value.set(u.cool);
  U2.uA.value.set(u.col);
  const g2 = new THREE.PlaneGeometry(R * 1.72, R * 1.72).rotateX(-Math.PI / 2);
  const mesh2 = new THREE.Mesh(g2, m2);
  mesh2.position.set(x, 0.16, z);
  mesh2.renderOrder = 2;
  api.addFx(mesh2, T, (obj, k) => {
    const t = k * T;
    const conv = clamp((t - Math.max(0, T - 0.30)) / 0.30, 0, 1);
    U2.uK.value = k;
    U2.uT.value = t;
    obj.position.y = 0.16 + Math.min(1, k * 1.35) * 1.25 * (1 - conv * 0.45);
  });

  // 粒子預算嚴格鎖死 <= 4 次、<= 420 粒子
  let calls = 0, used = 0;
  const spin = u.spin ?? 4.2;
  const addSw = (n, q1, q2, opts) => {
    if (calls >= 4) return;
    const room = 420 - used;
    if (room < 8) return;
    const cnt = Math.min(room, n);
    calls++; used += cnt;
    api.swarm(pos, {
      key: 'p_ult', n: cnt, dur: T,
      q1, q2,
      shape: opts.shape,
      col: opts.col, hot: tint(opts.hot, opts.col, 0.45), cool: opts.cool,
      size: opts.size, add: (opts.add ?? 0.3) * 0.55, op: opts.op ?? 0.84, order: opts.order ?? 3,
    });
  };

  // 1. 環繞上升螺旋能量流（主色）
  addSw(165, [R, u.H || 6.2, T, spin], [0.0, 0.30, 0.65, u.twist || 5.4], {
    shape: u.streamShape || 'flame', col: u.col, hot: u.hot, cool: u.cool, size: 1.05, add: u.add ?? 0.34, op: 0.82, order: 3,
  });
  // 2. 法陣光點上升環（輔色）
  addSw(115, [R * 1.02, (u.H || 6.2) * 1.08, T, -spin * 0.85], [1.0, 0.30, 0.48, 3.0], {
    shape: 'dot', col: u.acc || u.col, hot: u.hot, cool: u.cool, size: 0.48, add: (u.add ?? 0.36) * 1.05, op: 0.90, order: 4,
  });
  // 3. 貼地旋轉氣霧（深底色襯托飽和度）
  addSw(95, [R * 1.04, 2.1, T, spin * 0.65], [2.0, 0.30, 0.45, 2.0], {
    shape: u.mistShape || 'smoke', col: u.mist || u.cool, hot: u.col, cool: u.cool, size: 1.24, add: 0.04, op: 0.62, order: 2,
  });
  // 4. 主題硬邊徽章向心匯聚
  if (calls < 4 && 420 - used >= 12) {
    const cnt = Math.min(420 - used, 36);
    calls++; used += cnt;
    api.emit({ x, y: 0.25, z }, {
      shape: u.icon || 'star', col: u.iconCol || u.acc || u.col, edge: u.cool,
      path: 'converge', n: cnt, R: R * 0.96, R0: 0.45, H: 4.0,
      life: Math.max(0.4, T * 0.78), stag: Math.max(0.05, T * 0.22),
      size: 0.50, op: 0.95, hard: true,
    });
  }
}

// 飛行彈拖尾：單一 Points（最多 26 顆環狀緩衝重複使用，絕不每幀 new 或重建 geometry）
const TRAIL_MAX = 44;
function runTrail(api, th, getPos, o) {
  const maxLife = num(o && o.life, 4.0, 0.25, 16.0);
  const fadeDur = num(o && o.fade, 0.36, 0.14, 0.85);
  const tr = th.trail;

  const posArr = new Float32Array(TRAIL_MAX * 3);
  const lifeArr = new Float32Array(TRAIL_MAX);
  const szArr = new Float32Array(TRAIL_MAX);
  const seedArr = new Float32Array(TRAIL_MAX);
  const ageSec = new Float32Array(TRAIL_MAX);
  const vx = new Float32Array(TRAIL_MAX);
  const vy = new Float32Array(TRAIL_MAX);
  const vz = new Float32Array(TRAIL_MAX);

  const baseSz = num(o && o.size, tr.size || 0.56, 0.15, 2.2);
  for (let i = 0; i < TRAIL_MAX; i++) {
    lifeArr[i] = -1.0;
    ageSec[i] = -1.0;
    szArr[i] = baseSz * (0.76 + 0.48 * Math.random());
    seedArr[i] = Math.random();
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(posArr, 3);
  const lifeAttr = new THREE.BufferAttribute(lifeArr, 1);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  lifeAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('aLife', lifeAttr);
  geo.setAttribute('aSz', new THREE.BufferAttribute(szArr, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seedArr, 1));

  const mat = trailMat(api.BL, api.softTex('glow'));
  const U = mat.uniforms;
  U.uOp.value = tr.op ?? 0.90;
  U.uAdd.value = (tr.add ?? 0.30) * 0.55;
  U.uC0.value.set(tint(tr.hot, tr.col, 0.40));
  U.uC1.value.set(tr.col);
  U.uC2.value.set(tr.cool);

  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 4;

  const totalLife = maxLife + fadeDur + 0.1;
  const stepT = fadeDur / (TRAIL_MAX * 0.85);
  const spread = tr.spread ?? 0.16;
  const rise = tr.rise ?? 0.35;
  let head = 0, dead = false, hasPrev = false;
  let lastX = 0, lastY = 0, lastZ = 0;
  let emitAcc = 0, lastT = 0;

  const emitOne = (px, py, pz) => {
    const idx = head;
    head = (head + 1) % TRAIL_MAX;
    const jx = (Math.random() - 0.5) * spread;
    const jy = (Math.random() - 0.5) * spread * 0.6;
    const jz = (Math.random() - 0.5) * spread;
    posArr[idx * 3] = px + jx;
    posArr[idx * 3 + 1] = py + jy;
    posArr[idx * 3 + 2] = pz + jz;
    vx[idx] = jx * 1.4;
    vy[idx] = rise * (0.5 + Math.random() * 0.7);
    vz[idx] = jz * 1.4;
    ageSec[idx] = 0.001;
    lifeArr[idx] = 0.001;
  };

  api.addFx(pts, totalLife, (_, k, dtArg) => {
    const curT = k * totalLife;
    const dt = (typeof dtArg === 'number' && Number.isFinite(dtArg))
      ? clamp(dtArg, 0, 0.1)
      : clamp(curT - lastT, 0, 0.1);
    lastT = curT;
    U.uVH.value = viewH();

    if (!dead) {
      if (curT >= maxLife) {
        dead = true;
      } else {
        const gp = getPos();
        if (!gp || !Number.isFinite(gp.x) || !Number.isFinite(gp.z)) {
          dead = true;
        } else {
          const px = gp.x;
          const py = Number.isFinite(gp.y) ? gp.y : 0.85;
          const pz = gp.z;
          emitAcc += dt;
          if (!hasPrev) {
            emitOne(px, py, pz);
            lastX = px; lastY = py; lastZ = pz;
            hasPrev = true;
            emitAcc = 0;
          } else {
            const dx = px - lastX, dy = py - lastY, dz = pz - lastZ;
            const dist = Math.hypot(dx, dy, dz);
            if (emitAcc >= stepT || dist >= 0.24) {
              if (dist >= 0.52) emitOne(lastX + dx * 0.5, lastY + dy * 0.5, lastZ + dz * 0.5);
              emitOne(px, py, pz);
              lastX = px; lastY = py; lastZ = pz;
              emitAcc = 0;
            }
          }
        }
      }
    }

    let anyAlive = false;
    for (let i = 0; i < TRAIL_MAX; i++) {
      if (ageSec[i] < 0) {
        lifeArr[i] = -1.0;
        continue;
      }
      ageSec[i] += dt;
      const lv = ageSec[i] / fadeDur;
      if (lv >= 1.0) {
        ageSec[i] = -1.0;
        lifeArr[i] = -1.0;
      } else {
        anyAlive = true;
        lifeArr[i] = lv;
        posArr[i * 3] += vx[i] * dt;
        posArr[i * 3 + 1] += vy[i] * dt;
        posArr[i * 3 + 2] += vz[i] * dt;
      }
    }
    posAttr.needsUpdate = true;
    lifeAttr.needsUpdate = true;
    if (dead && !anyAlive) return false;
  });
}

// 16 隻 Boss 專屬主題（三段式命中圖騰＋大絕法陣＋拖尾配色；亮地／雪地／沙地／暗地皆清晰飽和）
const THEMES = {
  // 1. 迷途骷髏將軍：靈火鎖鏈八角魂印
  general: {
    id: 0,
    ult: { col: '#6c5cff', hot: '#b8e8ff', cool: '#1b0f4d', acc: '#38c8ff', mist: '#28186e', icon: 'bone', iconCol: '#f2ead2', spin: 4.0, H: 6.4 },
    trail: { col: '#6e5cff', hot: '#9ce4ff', cool: '#1b0f4d', size: 0.58, add: 0.34, rise: 0.45 },
    warn(b) {
      b.sw('p_simmer', 58, [0.85, 1.4, 0.55, 1.0], { shape: 'flame', col: '#6c5cff', hot: '#dff4ff', cool: '#1b0f4d', size: 0.72, add: 0.35, op: 0.54 });
      b.sw('p_inflow', 44, [0.65, 2.2, 0.2, 0.0], { shape: 'dot', col: '#3ec6ff', hot: '#eefaff', cool: '#231466', size: 0.36, add: 0.4, op: 0.58, order: 4 });
    },
    hit(b, s) {
      b.gnd(0, '#6252ff', '#b8eaff', '#160b42', '#38c6ff', 1.32, 0.74, 0.28);
      b.sw('p_sweep', 96, [1.4, 1.0, 0.66, 0.65], { shape: 'flame', col: '#6e5cff', hot: '#c8f0ff', cool: '#190d4a', size: 1.00, dur: 0.76, add: 0.42, order: 3 });
      b.sw('p_spikes', 86, [2.5, Math.min(10, 5 + s.p1 * 0.4), 0.16, 0.75], { shape: 'flame', col: '#38a8ff', hot: '#c8f6ff', cool: '#1b1152', size: 0.86, dur: 0.88, add: 0.34, order: 3 });
      b.sw('p_linger', 92, [1.6, 2.2, 0.52, 1.0], { shape: 'dot', col: '#48c8ff', hot: '#d2f6ff', cool: '#1d1058', size: 0.46, dur: 1.35, add: 0.38, order: 4 });
      b.sw('p_rim', 68, [1.5, 1.6, 0.85, 0.0], { shape: 'flame', col: '#785aff', hot: '#c8ecff', cool: '#1c0f4f', size: 0.66, dur: 0.90, add: 0.30, order: 3 });
      b.em(36, { shape: 'bone', col: '#f2ead2', edge: '#24164a', H: 2.5, g: 3.2, life: 0.86, stag: 0.08, size: 0.48, hard: true });
    },
  },

  // 2. 史萊姆國王：王冠泡泡凝膠灘
  slimeKing: {
    id: 1,
    ult: { col: '#00a8f0', hot: '#98f2ff', cool: '#073a78', acc: '#2ee0ff', mist: '#0d5ca8', icon: 'drop', iconCol: '#32ccff', spin: 3.6, H: 5.8 },
    trail: { col: '#08b2f8', hot: '#9cf4ff', cool: '#083a75', size: 0.56, add: 0.24, rise: 0.22 },
    warn(b) {
      b.sw('p_simmer', 56, [0.75, 1.0, 0.25, 1.0], { shape: 'dot', col: '#00a8f0', hot: '#d6fbff', cool: '#073c7a', size: 0.50, add: 0.24, op: 0.58 });
      b.sw('p_orbit_w', 46, [0.42, 2.4, 0.72, 0.0], { shape: 'smoke', col: '#1896d8', hot: '#a8f0ff', cool: '#093468', size: 0.76, add: 0.08, op: 0.42 });
    },
    hit(b) {
      b.gnd(1, '#00a8f0', '#9ef4ff', '#083a75', '#28dcff', 1.32, 0.74, 0.20);
      b.sw('p_bounce', 100, [2.3, 2.3, 0.90, 1.15], { shape: 'dot', col: '#08b2f8', hot: '#b2f6ff', cool: '#093f82', size: 0.60, dur: 0.92, add: 0.28, order: 4 });
      b.sw('p_shockring', 82, [1.4, 0.50, 0.14, 0.28], { shape: 'smoke', col: '#1ea4e6', hot: '#9aeaff', cool: '#083369', size: 1.00, dur: 0.82, add: 0.10, op: 0.72, order: 3 });
      b.sw('p_linger', 94, [0.95, 1.2, 0.45, 2.0], { shape: 'dot', col: '#22ccff', hot: '#b8f8ff', cool: '#0a4a8c', size: 0.52, dur: 1.35, add: 0.26, order: 4 });
      b.sw('p_rim', 68, [1.7, 0.8, 0.95, 1.0], { shape: 'dot', col: '#00a4ee', hot: '#9cf2ff', cool: '#073872', size: 0.52, dur: 0.92, add: 0.22, order: 4 });
      b.em(36, { shape: 'drop', col: '#28c8ff', edge: '#07346e', H: 2.7, g: 3.6, life: 0.86, stag: 0.08, size: 0.48, hard: true });
    },
  },

  // 3. 草冠王：螺旋藤蔓葉脈陣
  grassKing: {
    id: 2,
    ult: { col: '#2eb82e', hot: '#c4ff68', cool: '#0d4214', acc: '#8ef030', mist: '#17661c', icon: 'leaf', iconCol: '#54db34', spin: 4.8, H: 6.2 },
    trail: { col: '#32c030', hot: '#c2ff66', cool: '#0d4012', size: 0.56, add: 0.22, rise: 0.35 },
    warn(b) {
      b.sw('p_orbit_w', 60, [0.65, 3.6, 0.75, 0.0], { shape: 'smoke', col: '#2eb82e', hot: '#d8ff7a', cool: '#0d4214', size: 0.72, add: 0.06, op: 0.48 });
      b.sw('p_inflow', 42, [0.80, 3.4, 0.18, 0.0], { shape: 'dot', col: '#7ae828', hot: '#f2ffad', cool: '#124a16', size: 0.36, add: 0.28, op: 0.58, order: 4 });
    },
    hit(b) {
      b.gnd(2, '#30ba2e', '#d0ff72', '#0c3b12', '#8cf032', 1.32, 0.74, 0.14);
      b.sw('p_vortex', 102, [2.8, 7.0, 1.0, 0.0], { shape: 'flame', col: '#32c030', hot: '#d2ff70', cool: '#0d4012', size: 0.88, dur: 0.90, add: 0.22, order: 3 });
      b.sw('p_sweep', 72, [1.3, 1.0, 0.62, 0.75], { shape: 'dot', col: '#8ef030', hot: '#e2ff94', cool: '#144f16', size: 0.44, dur: 0.78, add: 0.30, order: 4 });
      b.sw('p_linger', 92, [1.5, 3.4, 0.50, 1.0], { shape: 'dot', col: '#6ce62c', hot: '#d8ff82', cool: '#114a14', size: 0.46, dur: 1.35, add: 0.24, order: 4 });
      b.sw('p_rim', 68, [1.6, 2.6, 0.90, 0.0], { shape: 'flame', col: '#3bc430', hot: '#c8ff6e', cool: '#0e4213', size: 0.62, dur: 0.92, add: 0.18, order: 3 });
      b.em(40, { shape: 'leaf', col: '#4ed432', edge: '#113d12', H: 2.6, g: 2.1, life: 0.90, stag: 0.08, size: 0.50, hard: true });
    },
  },

  // 4. 毒刺蜂隊長：六角蜂巢毒液格
  beeCaptain: {
    id: 3,
    ult: { col: '#f09e00', hot: '#ffe45e', cool: '#522200', acc: '#8ce018', mist: '#2e4a08', icon: 'shard', iconCol: '#ffbc14', spin: 4.5, H: 6.0 },
    trail: { col: '#f29a00', hot: '#d8ff4a', cool: '#4a1c00', size: 0.54, add: 0.28, rise: 0.25 },
    warn(b) {
      b.sw('p_inflow', 52, [0.60, 1.2, 0.15, 0.0], { shape: 'dot', col: '#f09e00', hot: '#fff288', cool: '#5e2800', size: 0.38, add: 0.32, op: 0.60, order: 4 });
      b.sw('p_simmer', 52, [0.75, 1.8, 0.35, 1.0], { shape: 'smoke', col: '#86c814', hot: '#e4ff68', cool: '#233b05', size: 0.82, add: 0.05, op: 0.45 });
    },
    hit(b) {
      b.gnd(3, '#e89600', '#ffe45c', '#3a2204', '#8ce018', 1.30, 0.74, 0.20);
      b.sw('p_rush', 98, [1.4, 10.0, 0.20, 0.20], { shape: 'flame', col: '#f29a00', hot: '#ffe868', cool: '#5c2400', size: 0.80, dur: 0.74, add: 0.34, order: 4 });
      b.sw('p_simmer', 78, [1.8, 1.6, 0.38, 2.0], { shape: 'smoke', col: '#80c414', hot: '#ccff48', cool: '#1e3604', size: 1.12, dur: 1.02, add: 0.04, op: 0.68, order: 3 });
      b.sw('p_linger', 92, [1.1, 1.8, 0.48, 2.0], { shape: 'smoke', col: '#7ec212', hot: '#d2ff4e', cool: '#203804', size: 0.96, dur: 1.34, add: 0.06, op: 0.66, order: 2 });
      b.sw('p_rim', 68, [1.5, 1.4, 0.95, 0.0], { shape: 'dot', col: '#f5a608', hot: '#ffe868', cool: '#5c2600', size: 0.46, dur: 0.88, add: 0.30, order: 4 });
      b.em(38, { shape: 'shard', col: '#ffb814', edge: '#4a1c00', H: 2.2, g: 2.0, life: 0.80, stag: 0.08, size: 0.44, hard: true });
    },
  },

  // 5. 糖晶猩猩：年輪樹根裂地紋
  treeGuard: {
    id: 4,
    ult: { col: '#f0445a', hot: '#ffc0a0', cool: '#4a0a1c', acc: '#ff8a4a', mist: '#7a1c34', icon: 'shard', iconCol: '#ff8a4a', spin: 3.0, H: 5.8, streamShape: 'smoke' },
    trail: { col: '#f04c58', hot: '#ffc8a8', cool: '#4a0a1c', size: 0.60, add: 0.12, rise: 0.18 },
    warn(b) {
      b.sw('p_simmer', 54, [0.72, 1.2, 0.45, 1.0], { shape: 'chip', col: '#f04c58', hot: '#ffd0b0', cool: '#520c1c', size: 0.56, add: 0.0, op: 0.62 });
      b.sw('p_inflow', 46, [0.50, 1.4, 0.15, 0.0], { shape: 'smoke', col: '#d8607a', hot: '#ffb8b8', cool: '#501024', size: 0.85, add: 0.0, op: 0.46 });
    },
    hit(b, s) {
      b.gnd(4, '#f0445a', '#ffc0a0', '#4a0a1c', '#ff8a4a', 1.38, 0.78, 0.08);
      b.sw('p_spikes', 86, [2.4, Math.min(10, 5 + s.p1 * 0.45), 0.14, 0.68], { shape: 'chip', col: '#e03c50', hot: '#ffb090', cool: '#480a1a', size: 0.88, dur: 0.88, add: 0.0, order: 3 });
      b.sw('p_bounce', 72, [2.3, 1.8, 0.90, 1.30], { shape: 'chip', col: '#d83450', hot: '#ffb898', cool: '#480a1a', size: 0.60, dur: 0.94, add: 0.0, order: 4 });
      b.sw('p_linger', 88, [1.1, 1.2, 0.52, 2.0], { shape: 'smoke', col: '#e88090', hot: '#ffc8c8', cool: '#521226', size: 1.06, dur: 1.38, add: 0.0, op: 0.62, order: 2 });
      b.sw('p_rim', 74, [1.8, 1.1, 0.92, 1.0], { shape: 'chip', col: '#dc3c4c', hot: '#ffb48c', cool: '#480a1a', size: 0.62, dur: 0.94, add: 0.0, order: 4 });
      b.em(36, { shape: 'shard', col: '#ff8a4a', edge: '#5c1410', H: 2.7, g: 2.2, life: 0.92, stag: 0.08, size: 0.48, hard: true });
    },
  },

  // 6. 蜂后女皇：流蜜蜂巢花瓣灘
  queenTree: {
    id: 5,
    ult: { col: '#f59c0a', hot: '#ffe478', cool: '#662b04', acc: '#ff5298', mist: '#8a3210', icon: 'petal', iconCol: '#ff5ea2', spin: 3.8, H: 6.2 },
    trail: { col: '#ff5ca0', hot: '#ffd254', cool: '#691038', size: 0.58, add: 0.24, rise: 0.36 },
    warn(b) {
      b.sw('p_simmer', 54, [0.78, 1.1, 0.3, 1.0], { shape: 'dot', col: '#f59e0b', hot: '#fff4a8', cool: '#6e3004', size: 0.48, add: 0.24, op: 0.60 });
      b.sw('p_orbit_w', 46, [0.68, 2.5, 0.62, 0.0], { shape: 'dot', col: '#ff6aa8', hot: '#ffe0f0', cool: '#6b123a', size: 0.42, add: 0.22, op: 0.56, order: 4 });
    },
    hit(b) {
      b.gnd(5, '#f59c0a', '#ffe878', '#662b04', '#ff549c', 1.36, 0.74, 0.18);
      b.sw('p_bounce', 98, [2.2, 2.0, 0.85, 1.45], { shape: 'flame', col: '#f59a08', hot: '#ffe87a', cool: '#6b2e04', size: 0.84, dur: 0.90, add: 0.24, order: 3 });
      b.sw('p_shockring', 74, [1.4, 0.45, 0.14, 0.28], { shape: 'smoke', col: '#e88e14', hot: '#ffda62', cool: '#5e2804', size: 0.98, dur: 0.84, add: 0.10, op: 0.64, order: 2 });
      b.sw('p_linger', 94, [1.05, 1.6, 0.48, 2.0], { shape: 'dot', col: '#ff589e', hot: '#ffa8cf', cool: '#6b123a', size: 0.48, dur: 1.36, add: 0.24, order: 4 });
      b.sw('p_rim', 68, [1.7, 1.4, 0.92, 1.0], { shape: 'dot', col: '#f5a00c', hot: '#ffe474', cool: '#662b04', size: 0.50, dur: 0.92, add: 0.22, order: 4 });
      b.em(42, { shape: 'petal', col: '#ff5ea2', edge: '#691038', H: 2.7, g: 1.9, life: 0.92, stag: 0.10, size: 0.50, hard: true });
    },
  },

  // 7. 骷髏法師：虛空漩渦吞噬眼
  skMage: {
    id: 6,
    ult: { col: '#9220ff', hot: '#f28eff', cool: '#140328', acc: '#d45cff', mist: '#2e0854', icon: 'star', iconCol: '#df78ff', spin: -5.2, H: 6.6 },
    trail: { col: '#9622ff', hot: '#f08aff', cool: '#140328', size: 0.60, add: 0.34, rise: 0.38 },
    warn(b) {
      b.sw('p_inflow', 56, [0.85, 4.2, 0.12, 0.0], { shape: 'dot', col: '#a028ff', hot: '#ffb2ff', cool: '#180530', size: 0.42, add: 0.36, op: 0.62, order: 4 });
      b.sw('p_orbit_w', 48, [0.55, -3.4, 0.82, 0.0], { shape: 'smoke', col: '#4a107a', hot: '#c860ff', cool: '#0e031c', size: 0.84, add: 0.08, op: 0.52 });
    },
    hit(b) {
      b.gnd(6, '#8c1eff', '#eb88ff', '#120324', '#d45cff', 1.38, 0.76, 0.26);
      b.sw('p_vortex', 102, [2.7, -7.8, 0.4, 1.0], { shape: 'flame', col: '#9220ff', hot: '#f28eff', cool: '#16042c', size: 0.96, dur: 0.94, add: 0.34, order: 3 });
      b.sw('p_reverse', 74, [2.8, 3.6, 0.6, 0.7], { shape: 'dot', col: '#d45cff', hot: '#f8b8ff', cool: '#220642', size: 0.46, dur: 0.92, add: 0.40, order: 4 });
      b.sw('p_linger', 92, [1.6, -4.4, 0.54, 1.0], { shape: 'dot', col: '#c044ff', hot: '#f5a6ff', cool: '#1a0436', size: 0.46, dur: 1.38, add: 0.36, order: 4 });
      b.sw('p_rim', 74, [1.5, -2.8, 0.80, 0.0], { shape: 'smoke', col: '#3a0a62', hot: '#b84aff', cool: '#0c0218', size: 0.96, dur: 0.94, add: 0.06, op: 0.76, order: 2 });
      b.em(34, { shape: 'star', col: '#d866ff', edge: '#180430', H: 2.5, g: 2.0, life: 0.88, stag: 0.08, size: 0.46, hard: true });
    },
  },

  // 8. 岩甲蠍王：流沙旋紋岩裂甲
  rockScorpion: {
    id: 7,
    ult: { col: '#cf7d20', hot: '#ffd268', cool: '#471e05', acc: '#f0a630', mist: '#6e380c', icon: 'rock', iconCol: '#a65e1c', spin: 4.8, H: 6.0, streamShape: 'smoke' },
    trail: { col: '#d48222', hot: '#ffd46e', cool: '#471e05', size: 0.58, add: 0.16, rise: 0.20 },
    warn(b) {
      b.sw('p_orbit_w', 58, [0.70, 4.0, 0.55, 0.0], { shape: 'smoke', col: '#c97c24', hot: '#ffe094', cool: '#4c2206', size: 0.88, add: 0.04, op: 0.50 });
      b.sw('p_simmer', 44, [0.65, 1.4, 0.4, 1.0], { shape: 'chip', col: '#9e5c1a', hot: '#f5c268', cool: '#3c1b05', size: 0.52, add: 0.0, op: 0.60 });
    },
    hit(b) {
      b.gnd(7, '#cf7d20', '#ffd26a', '#471e05', '#f0a830', 1.36, 0.76, 0.10);
      b.sw('p_vortex', 100, [2.6, 7.4, 1.0, 0.0], { shape: 'smoke', col: '#c97e24', hot: '#ffd470', cool: '#4d2306', size: 1.12, dur: 0.96, add: 0.05, op: 0.74, order: 3 });
      b.sw('p_bounce', 76, [2.5, 2.0, 0.95, 1.25], { shape: 'rock', col: '#844b18', hot: '#ebaa4e', cool: '#2e1404', size: 0.72, dur: 0.94, add: 0.0, order: 4 });
      b.sw('p_linger', 92, [1.3, 4.6, 0.50, 1.0], { shape: 'smoke', col: '#c47820', hot: '#ffd066', cool: '#4a2006', size: 0.96, dur: 1.38, add: 0.04, op: 0.66, order: 2 });
      b.sw('p_rim', 76, [1.7, 2.4, 0.94, 1.0], { shape: 'chip', col: '#9c5618', hot: '#f2b852', cool: '#361704', size: 0.58, dur: 0.94, add: 0.0, order: 4 });
      b.em(34, { shape: 'rock', col: '#b8681c', edge: '#361604', H: 2.6, g: 3.4, life: 0.88, stag: 0.08, size: 0.48, hard: true });
    },
  },

  // 9. 時之法老：雙向砂漏刻度盤
  hourglassLord: {
    id: 8,
    ult: { col: '#f2b01e', hot: '#ffe878', cool: '#542c04', acc: '#30d8cc', mist: '#6e4208', icon: 'star', iconCol: '#ffcb38', spin: 3.6, H: 6.4 },
    trail: { col: '#f5b220', hot: '#40e0d0', cool: '#542c04', size: 0.56, add: 0.30, rise: 0.42 },
    warn(b) {
      b.sw('p_orbit_w', 58, [0.55, 3.2, 0.92, 0.0], { shape: 'dot', col: '#f2b01e', hot: '#fff7c4', cool: '#5e3204', size: 0.42, add: 0.34, op: 0.62, order: 4 });
      b.sw('p_inflow', 46, [0.95, 2.4, 0.25, 1.0], { shape: 'dot', col: '#38d8cc', hot: '#d8fff8', cool: '#0c4d4a', size: 0.34, add: 0.30, op: 0.52, order: 3 });
    },
    hit(b) {
      b.gnd(8, '#f0aa18', '#ffe874', '#542c04', '#30d8cc', 1.40, 0.76, 0.24);
      b.sw('p_reverse', 106, [3.2, 2.8, 1.0, 0.55], { shape: 'dot', col: '#f5b220', hot: '#ffea7a', cool: '#5e3205', size: 0.50, dur: 1.00, add: 0.32, order: 4 });
      b.sw('p_orbit_w', 76, [1.4, 5.2, 0.92, 1.0], { shape: 'flame', col: '#30d6c8', hot: '#9efaf0', cool: '#0c4b48', size: 0.78, dur: 0.88, add: 0.30, order: 3 });
      b.sw('p_linger', 94, [1.9, 2.6, 0.55, 1.0], { shape: 'dot', col: '#f2b622', hot: '#ffec84', cool: '#5c3004', size: 0.46, dur: 1.40, add: 0.30, order: 4 });
      b.sw('p_rim', 68, [1.5, -2.2, 0.84, 0.0], { shape: 'dot', col: '#34d8ca', hot: '#a2faf2', cool: '#0c4a46', size: 0.44, dur: 0.92, add: 0.28, order: 4 });
      b.em(34, { shape: 'star', col: '#ffc62e', edge: '#522a04', H: 2.5, g: 1.8, life: 0.90, stag: 0.08, size: 0.46, hard: true });
    },
  },

  // 10. 冰晶狼：六稜霜結晶爪痕（深藍打底，雪地清晰飽和）
  iceWolf: {
    id: 9,
    ult: { col: '#18b4f4', hot: '#8ceeff', cool: '#062052', acc: '#4ce0ff', mist: '#0c3b85', icon: 'shard', iconCol: '#48d4ff', spin: 5.0, H: 6.2 },
    trail: { col: '#18b4f4', hot: '#88ecff', cool: '#062052', size: 0.58, add: 0.24, rise: 0.28 },
    warn(b) {
      b.sw('p_inflow', 52, [0.72, 2.4, 0.18, 0.0], { shape: 'dot', col: '#18b4f4', hot: '#e4fcff', cool: '#072762', size: 0.42, add: 0.22, op: 0.62, order: 4 });
      b.sw('p_simmer', 48, [0.58, 1.5, 0.5, 1.0], { shape: 'smoke', col: '#124a9c', hot: '#66ccff', cool: '#051a46', size: 0.84, add: 0.0, op: 0.52 });
    },
    hit(b) {
      b.gnd(9, '#1498e8', '#8ceeff', '#062052', '#44dcff', 1.32, 0.78, 0.12);
      b.sw('p_rush', 98, [1.5, 8.0, 0.26, 0.22], { shape: 'flame', col: '#1cb8f8', hot: '#98f0ff', cool: '#072b6b', size: 0.86, dur: 0.76, add: 0.24, order: 4 });
      b.sw('p_sweep', 74, [1.1, 1.0, 0.60, 0.60], { shape: 'smoke', col: '#0f4494', hot: '#5ec8ff', cool: '#051942', size: 1.04, dur: 0.86, add: 0.0, op: 0.72, order: 3 });
      b.sw('p_linger', 92, [1.3, 1.8, 0.52, 0.0], { shape: 'chip', col: '#2ec8ff', hot: '#9ef2ff', cool: '#072864', size: 0.54, dur: 1.34, add: 0.16, order: 4 });
      b.sw('p_rim', 68, [1.6, 2.2, 0.94, 0.0], { shape: 'dot', col: '#1cb4f4', hot: '#94f0ff', cool: '#06225a', size: 0.48, dur: 0.90, add: 0.20, order: 4 });
      b.em(38, { shape: 'shard', col: '#48d4ff', edge: '#07265c', H: 2.5, g: 2.6, life: 0.82, stag: 0.08, size: 0.48, hard: true });
    },
  },

  // 11. 雪人大叔：大雪花瓣冰霜毯（深藍陰影立體分明）
  snowman: {
    id: 10,
    ult: { col: '#1a76d4', hot: '#94e6ff', cool: '#072459', acc: '#5cc8ff', mist: '#0d3e8a', icon: 'flake', iconCol: '#88e0ff', spin: 3.4, H: 6.0, streamShape: 'smoke' },
    trail: { col: '#32a2f0', hot: '#b8f0ff', cool: '#072459', size: 0.60, add: 0.14, rise: 0.22 },
    warn(b) {
      b.sw('p_simmer', 54, [0.70, 1.2, 0.35, -1.0], { shape: 'smoke', col: '#1b5eb0', hot: '#9ae2ff', cool: '#072359', size: 0.90, add: 0.0, op: 0.54 });
      b.sw('p_inflow', 46, [0.65, 1.8, 0.2, 0.0], { shape: 'chip', col: '#2e90e0', hot: '#dcf8ff', cool: '#0b2f6e', size: 0.54, add: 0.0, op: 0.64 });
    },
    hit(b) {
      b.gnd(10, '#1a76d4', '#9ce8ff', '#072459', '#52c8ff', 1.36, 0.78, 0.06);
      b.sw('p_shockring', 98, [1.9, 0.75, 0.14, 0.32], { shape: 'smoke', col: '#1e68bc', hot: '#9ae4ff', cool: '#072254', size: 1.18, dur: 0.92, add: 0.02, op: 0.78, order: 3 });
      b.sw('p_bounce', 74, [2.2, 2.2, 0.92, 1.20], { shape: 'chip', col: '#4ab8f8', hot: '#b8f2ff', cool: '#0b3275', size: 0.64, dur: 0.94, add: 0.06, order: 4 });
      b.sw('p_linger', 92, [1.1, 2.0, 0.48, 2.0], { shape: 'smoke', col: '#2474cc', hot: '#a2e8ff', cool: '#08255c', size: 1.04, dur: 1.38, add: 0.02, op: 0.70, order: 2 });
      b.sw('p_rim', 68, [1.7, 1.2, 0.92, 1.0], { shape: 'chip', col: '#3eaef4', hot: '#b2f0ff', cool: '#0a2d6b', size: 0.56, dur: 0.92, add: 0.06, order: 4 });
      b.em(42, { shape: 'flake', col: '#8ce2ff', edge: '#0a3173', H: 2.7, g: 1.6, life: 0.92, stag: 0.10, size: 0.52, hard: true });
    },
  },

  // 12. 霜角巨像：菱形冰晶叢龜裂
  frostColossus: {
    id: 11,
    ult: { col: '#0f86de', hot: '#8ceeff', cool: '#051c4c', acc: '#38ccff', mist: '#093478', icon: 'shard', iconCol: '#5cd8ff', spin: 3.2, H: 6.6 },
    trail: { col: '#1498e8', hot: '#78e4ff', cool: '#051c4c', size: 0.62, add: 0.20, rise: 0.24 },
    warn(b) {
      b.sw('p_simmer', 52, [0.62, 1.1, 0.45, 1.0], { shape: 'smoke', col: '#0e428f', hot: '#6ecfff', cool: '#04173e', size: 0.88, add: 0.0, op: 0.54 });
      b.sw('p_orbit_w', 48, [0.48, 2.2, 0.78, 0.0], { shape: 'chip', col: '#1c9ef0', hot: '#d8faff', cool: '#06245c', size: 0.50, add: 0.10, op: 0.62 });
    },
    hit(b, s) {
      b.gnd(11, '#0f86de', '#8eeeff', '#051c4c', '#3ecfff', 1.38, 0.80, 0.10);
      const cnt = Math.min(11, 5 + s.p1 * 0.48);
      b.sw('p_spikes', 98, [2.9, cnt, 0.18, 0.86], { shape: 'flame', col: '#16a4f0', hot: '#98f2ff', cool: '#072763', size: 0.88, dur: 0.92, add: 0.22, order: 4 });
      b.sw('p_spikes', 70, [1.8, cnt, 0.20, 0.45], { shape: 'smoke', col: '#0c3b82', hot: '#5cc2fa', cool: '#04163b', size: 1.10, dur: 0.96, add: 0.0, op: 0.74, order: 3 });
      b.sw('p_linger', 92, [1.4, 1.0, 0.55, 0.0], { shape: 'chip', col: '#28c0f8', hot: '#9ef2ff', cool: '#06235c', size: 0.58, dur: 1.38, add: 0.14, order: 4 });
      b.sw('p_rim', 72, [1.8, 1.2, 0.95, 1.0], { shape: 'chip', col: '#18a0ec', hot: '#94f0ff', cool: '#062157', size: 0.54, dur: 0.92, add: 0.12, order: 4 });
      b.em(38, { shape: 'shard', col: '#5cd8ff', edge: '#062257', H: 2.8, g: 3.4, life: 0.86, stag: 0.08, size: 0.50, hard: true });
    },
  },

  // 13. 暗影騎士長：交叉猩紅劍痕棘印
  darkLord: {
    id: 12,
    ult: { col: '#c40e36', hot: '#ff6686', cool: '#14020d', acc: '#ff2854', mist: '#280416', icon: 'sword', iconCol: '#ff345e', spin: -4.6, H: 6.6 },
    trail: { col: '#d4123c', hot: '#ff6686', cool: '#14020d', size: 0.60, add: 0.30, rise: 0.34 },
    warn(b) {
      b.sw('p_inflow', 56, [0.80, 2.8, 0.18, 0.0], { shape: 'flame', col: '#c41038', hot: '#ff7090', cool: '#18020f', size: 0.78, add: 0.28, op: 0.58 });
      b.sw('p_orbit_w', 44, [0.50, 4.4, 0.84, 0.0], { shape: 'dot', col: '#ff2854', hot: '#ffd0da', cool: '#2a0414', size: 0.38, add: 0.38, op: 0.60, order: 4 });
    },
    hit(b) {
      b.gnd(12, '#c40e36', '#ff6c8a', '#14020d', '#ff2854', 1.34, 0.78, 0.24);
      b.sw('p_sweep', 102, [1.5, 1.0, 0.70, 0.60], { shape: 'flame', col: '#d4123c', hot: '#ff7490', cool: '#180210', size: 1.02, dur: 0.76, add: 0.36, order: 4 });
      b.sw('p_rush', 74, [1.5, 6.0, 0.20, 0.18], { shape: 'smoke', col: '#240514', hot: '#d4143e', cool: '#0b0107', size: 1.06, dur: 0.88, add: 0.0, op: 0.82, order: 3 });
      b.sw('p_linger', 92, [1.4, -2.6, 0.52, 2.0], { shape: 'flame', col: '#b80c32', hot: '#ff6484', cool: '#16020e', size: 0.82, dur: 1.36, add: 0.26, order: 3 });
      b.sw('p_rim', 68, [1.6, 2.4, 0.90, 0.0], { shape: 'dot', col: '#ff2a58', hot: '#ff8ea6', cool: '#240412', size: 0.46, dur: 0.90, add: 0.34, order: 4 });
      b.em(36, { shape: 'sword', col: '#ff345e', edge: '#1a020e', H: 2.6, g: 2.4, life: 0.84, stag: 0.08, size: 0.52, hard: true });
    },
  },

  // 14. 太陽雙子：十二芒日冕火焰輪
  twinSun: {
    id: 13,
    ult: { col: '#ff7200', hot: '#ffe468', cool: '#681000', acc: '#ffb818', mist: '#8a2204', icon: 'star', iconCol: '#ffca28', spin: 4.8, H: 6.8 },
    trail: { col: '#ff7800', hot: '#ffdc58', cool: '#6e1200', size: 0.60, add: 0.36, rise: 0.48 },
    warn(b) {
      b.sw('p_orbit_w', 58, [0.55, 3.6, 0.88, 0.0], { shape: 'flame', col: '#ff7200', hot: '#fff4a6', cool: '#6e1200', size: 0.80, add: 0.42, op: 0.56 });
      b.sw('p_inflow', 44, [0.75, 2.2, 0.22, 0.0], { shape: 'dot', col: '#ffaa00', hot: '#fff8c8', cool: '#781c00', size: 0.38, add: 0.44, op: 0.58, order: 4 });
    },
    hit(b, s) {
      b.gnd(13, '#ff7200', '#ffe46a', '#681000', '#ffb818', 1.36, 0.76, 0.30);
      b.sw('p_shockring', 98, [1.7, 0.60, 0.12, 0.26], { shape: 'flame', col: '#ff6e00', hot: '#ffe468', cool: '#6e1200', size: 1.00, dur: 0.82, add: 0.42, order: 3 });
      b.sw('p_spikes', 82, [2.6, Math.min(10, 5 + s.p1 * 0.4), 0.15, 0.72], { shape: 'flame', col: '#ff9608', hot: '#ffea76', cool: '#7a1600', size: 0.86, dur: 0.90, add: 0.40, order: 3 });
      b.sw('p_linger', 92, [1.7, 2.8, 0.56, 0.0], { shape: 'dot', col: '#ffba18', hot: '#ffec80', cool: '#801c00', size: 0.48, dur: 1.38, add: 0.40, order: 4 });
      b.sw('p_rim', 68, [1.6, 2.0, 0.92, 0.0], { shape: 'flame', col: '#ff7e06', hot: '#ffe268', cool: '#6e1200', size: 0.68, dur: 0.90, add: 0.34, order: 3 });
      b.em(34, { shape: 'star', col: '#ffc824', edge: '#751800', H: 2.6, g: 2.0, life: 0.88, stag: 0.08, size: 0.46, hard: true });
    },
  },

  // 15. 月牙雙子：弦月星辰潮汐輪
  twinMoon: {
    id: 14,
    ult: { col: '#527eff', hot: '#b8d4ff', cool: '#0e1754', acc: '#94b8ff', mist: '#1d2d7a', icon: 'moon', iconCol: '#b8ceff', spin: -4.2, H: 6.6 },
    trail: { col: '#5882ff', hot: '#b8d0ff', cool: '#0e1754', size: 0.58, add: 0.32, rise: 0.38 },
    warn(b) {
      b.sw('p_orbit_w', 54, [0.60, -3.2, 0.86, 0.0], { shape: 'dot', col: '#5882ff', hot: '#f0f5ff', cool: '#101a5c', size: 0.42, add: 0.34, op: 0.60, order: 4 });
      b.sw('p_inflow', 48, [0.75, -2.6, 0.20, 0.0], { shape: 'smoke', col: '#2a3e96', hot: '#a8c2ff', cool: '#0b123e', size: 0.82, add: 0.08, op: 0.48 });
    },
    hit(b) {
      b.gnd(14, '#4f7aff', '#bed6ff', '#0e1754', '#92b6ff', 1.38, 0.76, 0.24);
      b.sw('p_sweep', 90, [1.4, -1.0, 0.68, 0.65], { shape: 'flame', col: '#5a86ff', hot: '#c2d8ff', cool: '#111d60', size: 0.94, dur: 0.80, add: 0.34, order: 3 });
      b.sw('p_vortex', 76, [2.5, -6.6, 0.8, 0.0], { shape: 'dot', col: '#8cb0ff', hot: '#d2e2ff', cool: '#1a2878', size: 0.46, dur: 0.92, add: 0.36, order: 4 });
      b.sw('p_linger', 92, [1.8, -3.2, 0.54, 1.0], { shape: 'dot', col: '#7ca2ff', hot: '#ccdfff', cool: '#142068', size: 0.46, dur: 1.40, add: 0.34, order: 4 });
      b.sw('p_rim', 68, [1.5, -2.4, 0.88, 0.0], { shape: 'smoke', col: '#243688', hot: '#9cb8ff', cool: '#0a1038', size: 0.96, dur: 0.94, add: 0.06, op: 0.66, order: 2 });
      b.em(36, { shape: 'moon', col: '#b8ceff', edge: '#111d62', H: 2.6, g: 1.9, life: 0.90, stag: 0.08, size: 0.50, hard: true });
    },
  },

  // 16. 第 120 關主線炎龍：熔岩龜裂龍鱗紋
  dragon: {
    id: 15,
    ult: { col: '#ff4a12', hot: '#ffd254', cool: '#4a0804', acc: '#ff9c1a', mist: '#3a1a1c', icon: 'flame', iconCol: '#ff7e18', spin: 5.0, H: 7.2 },
    trail: { col: '#ff4a12', hot: '#ffc246', cool: '#4a0804', size: 0.64, add: 0.34, rise: 0.50 },
    warn(b) {
      b.sw('p_inflow', 60, [0.95, 3.0, 0.2, 0.0], { shape: 'flame', col: '#ff4a12', hot: '#ffe08a', cool: '#5a0a04', size: 0.78, add: 0.36, op: 0.58 });
      b.sw('p_simmer', 46, [0.9, 1.4, 0.4, 1.0], { shape: 'dot', col: '#ff9a1e', hot: '#fff0b0', cool: '#7a1400', size: 0.36, add: 0.4, op: 0.6, order: 4 });
    },
    hit(b, s) {
      b.gnd(15, '#ff4a10', '#ffd258', '#4a0804', '#ffa41c', 1.42, 0.80, 0.26);
      b.sw('p_spikes', 92, [3.0, Math.min(11, 5 + s.p1 * 0.45), 0.20, 0.70], { shape: 'flame', col: '#ff5214', hot: '#ffd65c', cool: '#5c0a04', size: 0.98, dur: 0.94, add: 0.40, order: 4 });
      b.sw('p_shockring', 76, [1.8, 0.65, 0.14, 0.30], { shape: 'flame', col: '#ff7a14', hot: '#ffe06c', cool: '#6a0e02', size: 1.04, dur: 0.84, add: 0.38, order: 3 });
      b.sw('p_linger', 92, [1.9, 2.2, 0.52, 0.0], { shape: 'dot', col: '#ffa622', hot: '#ffe278', cool: '#781400', size: 0.48, dur: 1.42, add: 0.40, order: 4 });
      b.sw('p_rim', 72, [1.9, 1.6, 0.95, 1.0], { shape: 'smoke', col: '#4a2a2c', hot: '#ff7a30', cool: '#1a0e10', size: 1.06, dur: 1.02, add: 0.0, op: 0.64, order: 2 });
      b.em(36, { shape: 'flame', col: '#ff7e18', edge: '#520a04', H: 2.8, g: 2.4, life: 0.90, stag: 0.08, size: 0.50, hard: true });
    },
  },
};

export default function installPlus(api) {
  const tau = api.TAU || Math.PI * 2;
  for (const [k, glsl] of Object.entries(SWARMS)) api.defSwarm(k, glsl);

  // 預編譯登記（共 3 支自製 shader：原本 1 支 groundMat + 新增 ultMat、trailMat）
  api.keep(groundMat(api.BL));
  api.keep(ultMat(api.BL));
  api.keep(trailMat(api.BL, api.softTex('glow')));

  let luxe = null;   // 立體特效（bossluxe.js）
  const has = (key) => Object.prototype.hasOwnProperty.call(THEMES, key);

  const warn = (key, at, o) => {
    const th = THEMES[key];
    if (!th || !at) return;
    const s = parseShape(at, o || {}, tau);
    th.warn(makeBudget(api, s, true), s);
  };

  const hit = (key, at, o) => {
    const th = THEMES[key];
    if (!th || !at) return;
    const s = parseShape(at, o || {}, tau);
    th.hit(makeBudget(api, s, false), s); if (luxe) luxe.hit(key, s);
  };

  const ult = (key, at, o) => {
    const th = THEMES[key];
    if (!th || !at) return;
    runUlt(api, th, at, o || {}); if (luxe) luxe.ult(key, num(at.x, 0, -200, 200), num(at.z, 0, -200, 200), num(o && o.T, 2.0, 0.6, 5.0), num(o && o.R, 5.5, 2.8, 10.0));
  };

  const trail = (key, getPos, o) => {
    const th = THEMES[key];
    if (!th || typeof getPos !== 'function') return;
    runTrail(api, th, getPos, o || {});
  };

  return { warn, hit, ult, trail, has, useLuxe: (l) => { luxe = l; } };
}
