// 15 隻主線 Boss 的強化 GPU 粒子與地面爆發主題（外掛模組，只透過 api 運作）
import * as THREE from 'three';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const num = (v, d, lo, hi) => {
  const x = Number(v);
  return Number.isFinite(x) ? clamp(x, lo, hi) : d;
};

// 地面衝擊／符文／裂痕／斬痕著色器（預乘混色，嚴格遵守圓、甜甜圈、扇形、直線邊界）
const groundMat = (BL) => new THREE.ShaderMaterial({
  ...BL,
  side: THREE.DoubleSide,
  uniforms: {
    uMode: { value: 0 },
    uP1: { value: 4 },
    uP2: { value: 0 },
    uK: { value: 0 },
    uStyle: { value: 0 },
    uOp: { value: 0.68 },
    uAdd: { value: 0.25 },
    uC: { value: new THREE.Color('#ffffff') },
    uH: { value: new THREE.Color('#ffffff') },
    uD: { value: new THREE.Color('#000000') },
  },
  vertexShader: `
varying vec2 vP;
void main(){
  vP = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
  fragmentShader: `
varying vec2 vP;
uniform float uMode, uP1, uP2, uK, uStyle, uOp, uAdd;
uniform vec3 uC, uH, uD;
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
void main(){
  float mask = 0.0, tProg = 0.0, ang = 0.0;
  float n = ns(vP * 1.35 + vec2(uK * 2.4, -uK * 1.7));
  if (uMode < 0.5) {
    float R = max(0.5, uP1);
    float rIn = clamp(uP2, 0.0, max(0.0, R - 0.25));
    float d = length(vP);
    if (d > R * 1.05 || (rIn > 0.01 && d < rIn)) discard;
    tProg = (d - rIn) / max(0.25, R - rIn);
    mask = 1.0 - smoothstep(0.93, 1.05, d / R);
    if (rIn > 0.01) mask *= smoothstep(rIn, rIn + 0.16, d);
    ang = d > 0.0001 ? atan(vP.x, vP.y) : 0.0;
  } else if (uMode < 1.5) {
    float R = max(0.5, uP1);
    float halfA = clamp(uP2, 0.2, 6.28318) * 0.5;
    float d = length(vP);
    ang = d > 0.0001 ? atan(vP.x, vP.y) : 0.0;
    if (d > R * 1.05 || abs(ang) > halfA * 1.03) discard;
    tProg = d / R;
    mask = (1.0 - smoothstep(0.92, 1.05, tProg)) * (1.0 - smoothstep(halfA * 0.86, halfA * 1.03, abs(ang)));
  } else {
    float L = max(0.5, uP1);
    float halfW = max(0.25, uP2 * 0.5);
    if (vP.y < 0.0 || vP.y > L * 1.04 || abs(vP.x) > halfW * 1.04) discard;
    tProg = vP.y / L;
    float wx = abs(vP.x) / halfW;
    mask = (1.0 - smoothstep(0.88, 1.04, tProg)) * smoothstep(0.0, 0.05, tProg) * (1.0 - smoothstep(0.80, 1.04, wx));
    ang = (vP.x / halfW) * 3.14159;
  }
  float kc = clamp(uK, 0.0, 1.0);
  float front = 0.14 + 0.86 * sqrt(kc);
  float bw = 0.14 * (1.0 - 0.58 * kc) + 0.04;
  float dr = (tProg - front + (n - 0.5) * 0.11) / bw;
  float ring = exp(-dr * dr);
  float pat = 0.0;
  if (uStyle < 0.5) {
    float dr2 = (tProg - front * 0.6) / 0.09;
    float r2 = exp(-dr2 * dr2) * 0.55;
    pat = ring + r2 + (1.0 - kc) * (1.0 - smoothstep(0.0, front, tProg)) * 0.22;
  } else if (uStyle < 1.5) {
    float ticks = smoothstep(0.62, 0.90, abs(sin(ang * 12.0 + kc * 3.2)));
    float db1 = (tProg - 0.92) / 0.05;
    float db2 = (tProg - 0.52) / 0.045;
    float b1 = exp(-db1 * db1);
    float b2 = exp(-db2 * db2) * 0.72;
    pat = ring * 0.88 + (b1 + b2) * (0.45 + 0.55 * ticks) * (1.0 - kc * 0.68);
  } else if (uStyle < 2.5) {
    float rays = smoothstep(0.42, 0.86, ns(vec2(ang * 3.8 + kc * 2.2, tProg * 6.0 - kc * 5.2)));
    pat = ring * (0.72 + 0.58 * rays) + rays * (1.0 - smoothstep(front - 0.45, front, tProg)) * 0.46;
  } else {
    float sw = ns(vec2(ang * 3.0 + tProg * 4.2 - kc * 3.6, tProg * 5.0));
    float cr = smoothstep(0.56, 0.78, sw);
    pat = ring * 0.84 + cr * (1.0 - smoothstep(0.0, front + 0.05, tProg)) * 0.55;
  }
  float fade = smoothstep(0.0, 0.08, kc) * (1.0 - smoothstep(0.42, 1.0, kc));
  float al = clamp(pat, 0.0, 1.0) * mask * fade * uOp;
  if (al < 0.01) discard;
  vec3 col = mix(uD, uC, smoothstep(0.14, 0.64, pat));
  col = mix(col, uH, smoothstep(0.66, 0.98, pat) * (1.0 - kc * 0.58));
  float ad = uAdd * (1.0 - kc * 0.72);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * al, al * (1.0 - ad));
}`,
});

// 10 種形狀自適應 GPU 粒子軌跡（全部支援圓、甜甜圈、扇形、直線，嚴守攻擊範圍）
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
    float halfA = clamp(P2, 0.2, 6.28318) * 0.5;
    float r = P1 * mix(0.10 + 0.16 * uQ2.z, 0.98, prog * prog);
    float th0 = (aS.x - 0.5) * 1.92 * halfA;
    float th = clamp(th0 + sin(g * 3.14159) * uQ2.y * 0.14 * halfA, -halfA, halfA);
    p = vec3(sin(th) * r, hy, cos(th) * r);
  } else {
    float halfW = max(0.25, P2 * 0.5);
    float z = P1 * mix(0.04, 0.98, prog);
    float x = (aS.y - 0.5) * 1.94 * halfW * mix(0.28, 0.96, prog);
    p = vec3(x, hy, z);
  }
  l = env < 0.03 ? -1.0 : (0.10 + 0.86 * g);
  sz = (0.45 + 0.72 * aB.y) * env * (0.55 + 0.62 * sin(g * 3.14159));`,

  // 2. 貼地湧動／冒泡／毒霧翻騰（蓄力 & 命中霧氣）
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
  float hy = uQ2.w < 0.0 ? (1.0 - gc) : (uQ2.w > 1.5 ? sqrt(gc) : gc);
  float py = 0.12 + uQ2.x * hy * (0.42 + 0.58 * aS.w);
  if (mode < 0.5) {
    float rIn = clamp(P2, 0.0, max(0.0, P1 - 0.25));
    float u = mix(aS.y, 0.62 + 0.38 * aS.y, uQ2.z);
    float r = sqrt(mix(rIn * rIn, P1 * P1, clamp(u, 0.0, 1.0)));
    float th = a + sin(uT * 2.6 + aS.w * 6.28318) * uQ2.y * 0.14;
    p = vec3(sin(th) * r, py, cos(th) * r);
  } else if (mode < 1.5) {
    float halfA = clamp(P2, 0.2, 6.28318) * 0.5;
    float u = mix(aS.y, 0.55 + 0.45 * aS.y, uQ2.z);
    float r = sqrt(clamp(u, 0.02, 1.0)) * P1;
    float th = clamp((aS.x - 0.5) * 1.92 * halfA + sin(uT * 3.0 + aS.w * 6.28318) * uQ2.y * 0.05 * halfA, -halfA, halfA);
    p = vec3(sin(th) * r, py, cos(th) * r);
  } else {
    float halfW = max(0.25, P2 * 0.5);
    float x = clamp((aS.y - 0.5) * 1.90 * halfW + sin(uT * 3.2 + a) * uQ2.y * 0.18 * halfW, -halfW, halfW);
    p = vec3(x, py, aS.x * P1);
  }
  l = (g < 0.0 || g > 1.0 || env < 0.03) ? -1.0 : (0.08 + 0.90 * gc);
  sz = (0.50 + 0.74 * aB.y) * env * (uQ2.w > 1.5 ? (0.72 + 0.78 * gc) : (0.62 + 0.50 * sin(gc * 3.14159)));`,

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
    float band = aS.y < 0.55 ? mix(rIn, P1, 0.95) : mix(rIn, P1, mix(0.48, 0.16, uQ2.z));
    float r = mix(sqrt(mix(rIn * rIn, P1 * P1, aS.y)), band, uQ2.z);
    r = clamp(r + (aS.w - 0.5) * 0.22, rIn, P1 * 1.06);
    float dir = aS.y < 0.55 ? 1.0 : -1.15;
    float th = a + uT * uQ2.y * dir;
    float hy = 0.14 + uQ2.x * (0.25 + 0.75 * aS.w) * (0.6 + 0.4 * sin(th * 2.0 + uT * 4.0));
    p = vec3(sin(th) * r, hy, cos(th) * r);
  } else if (mode < 1.5) {
    float halfA = clamp(P2, 0.2, 6.28318) * 0.5;
    float r = P1 * mix(0.32 + 0.68 * aS.y, aS.y < 0.62 ? 0.95 : 0.54, uQ2.z);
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
  l = (env < 0.03 || g > 1.0) ? -1.0 : lv;
  sz = (0.46 + 0.74 * aB.y) * env * (1.0 - 0.35 * gc);`,

  // 4. 地面衝擊環／波牆往外推（水花環、雪崩霧牆、日冕衝擊波）
  p_shockring: `
  float mode = uQ1.x, P1 = max(0.5, uQ1.y), P2 = uQ1.z, D = max(0.2, uQ1.w);
  float b = aS.z * D * uQ2.z;
  float g = (uT - b) / max(0.24, D - b);
  float gc = clamp(g, 0.0, 1.0);
  float e = 1.0 - pow(max(0.0001, 1.0 - gc), 2.1);
  float crest = sin(gc * 3.14159) * uQ2.x * (0.35 + 0.65 * aS.y) + uQ2.y * aS.y * e;
  if (mode < 0.5) {
    float rIn = clamp(P2, 0.0, max(0.0, P1 - 0.25));
    float r = mix(rIn + 0.12, P1 * 1.07, e) - aS.y * min(1.2, (P1 - rIn) * uQ2.w);
    r = max(rIn, r);
    p = vec3(sin(a) * r, 0.15 + crest, cos(a) * r);
  } else if (mode < 1.5) {
    float halfA = clamp(P2, 0.2, 6.28318) * 0.5;
    float th = (aS.x - 0.5) * 1.96 * halfA;
    float r = max(0.15, P1 * 1.07 * e - aS.y * min(1.2, P1 * uQ2.w));
    p = vec3(sin(th) * r, 0.15 + crest, cos(th) * r);
  } else {
    float halfW = max(0.25, P2 * 0.5);
    float z = max(0.0, P1 * 1.05 * e - aS.y * min(2.0, P1 * uQ2.w));
    float x = (aS.x - 0.5) * 1.92 * halfW * (0.90 + 0.12 * e);
    p = vec3(x, 0.15 + crest, z);
  }
  l = (g < 0.0 || g > 1.0) ? -1.0 : (0.06 + 0.94 * gc);
  sz = (0.55 + 0.72 * aB.y) * (0.80 + 0.55 * gc);`,

  // 5. 螺旋旋風／虛空吸入漩渦（草旋風、沙暴、虛空奇點、月塵漩渦）
  p_vortex: `
  float mode = uQ1.x, P1 = max(0.5, uQ1.y), P2 = uQ1.z, D = max(0.2, uQ1.w);
  float b = aB.x * D * 0.18;
  float g = (uT - b) / max(0.25, D - b);
  float gc = clamp(g, 0.0, 1.0);
  float hy = 0.15 + uQ2.x * pow(max(0.0001, gc), 0.75) * (0.40 + 0.60 * aS.w);
  if (mode < 0.5) {
    float rIn = clamp(P2, 0.0, max(0.0, P1 - 0.25));
    float baseR = sqrt(mix(rIn * rIn, P1 * P1, aS.y));
    float r = uQ2.w > 0.5
      ? mix(baseR, mix(rIn, baseR, 0.24), gc)
      : mix(mix(rIn, baseR, 0.44), baseR * (1.0 + uQ2.z * 0.08), sqrt(gc));
    r = clamp(r, rIn, P1 * 1.08);
    float th = a + gc * uQ2.y * (1.30 - 0.48 * aS.y);
    p = vec3(sin(th) * r, hy, cos(th) * r);
  } else if (mode < 1.5) {
    float halfA = clamp(P2, 0.2, 6.28318) * 0.5;
    float r0 = P1 * (0.18 + 0.82 * sqrt(aS.y));
    float r = clamp(uQ2.w > 0.5 ? mix(r0, r0 * 0.28, gc) : mix(r0 * 0.38, r0 * 1.06, sqrt(gc)), 0.12, P1 * 1.08);
    float swirl = sin(gc * uQ2.y + aS.z * 6.28318) * 0.28 * halfA;
    float th = clamp((aS.x - 0.5) * 1.76 * halfA + swirl, -halfA, halfA);
    p = vec3(sin(th) * r, hy, cos(th) * r);
  } else {
    float halfW = max(0.25, P2 * 0.5);
    float z = P1 * (uQ2.w > 0.5 ? (1.0 - gc * 0.72) * aS.x : clamp(aS.x * 0.64 + gc * 0.42, 0.0, 1.05));
    float q = a + gc * uQ2.y + z * 0.75;
    float rad = halfW * (0.24 + 0.72 * aS.y);
    p = vec3(cos(q) * rad, 0.22 + uQ2.x * (0.24 + 0.55 * gc) + sin(q) * min(rad, 1.1) * 0.45, z);
  }
  l = (g < 0.0 || g > 1.0) ? -1.0 : (0.06 + 0.94 * gc);
  sz = (0.50 + 0.76 * aB.y) * (1.16 - 0.40 * gc);`,

  // 6. 尖刺／噴柱沿形狀竄起（霜角冰刺、古樹土岩柱、骷髏靈火柱、太陽日珥）
  p_spikes: `
  float mode = uQ1.x, P1 = max(0.5, uQ1.y), P2 = uQ1.z, D = max(0.2, uQ1.w);
  float N = max(3.0, floor(uQ2.y));
  float id = floor(aB.x * N);
  float h1 = fract(sin(id * 127.1 + 1.7) * 43758.5453);
  float h2 = fract(sin(id * 311.7 + 4.3) * 43758.5453);
  float b = (id / N) * D * uQ2.z;
  float g = (uT - b) / max(0.24, D - b);
  float gc = clamp(g, 0.0, 1.0);
  float rise = smoothstep(0.0, 0.24, gc) * (1.0 - 0.22 * smoothstep(0.70, 1.0, gc));
  float hv = aS.y;
  float spikeR = max(0.18, min(0.85, P1 * 0.08)) * mix(1.0, 1.0 - hv * uQ2.w, 0.85);
  float py = 0.10 + uQ2.x * hv * rise * (0.64 + 0.46 * h1);
  if (mode < 0.5) {
    float rIn = clamp(P2, 0.0, max(0.0, P1 - 0.25));
    float cr = sqrt(mix(rIn * rIn, P1 * P1, 0.12 + 0.84 * h2));
    float ca = ((id + 0.5 * h1) / N) * 6.28318;
    vec2 pos2 = vec2(sin(ca) * cr + cos(a) * spikeR * aS.z, cos(ca) * cr + sin(a) * spikeR * aS.z);
    float d2 = max(0.001, length(pos2));
    if (rIn > 0.01 && d2 < rIn) pos2 = pos2 * (rIn / d2);
    if (d2 > P1 * 1.06) pos2 = pos2 * (P1 * 1.06 / d2);
    p = vec3(pos2.x, py, pos2.y);
  } else if (mode < 1.5) {
    float halfA = clamp(P2, 0.2, 6.28318) * 0.5;
    float cr = P1 * (0.20 + 0.76 * sqrt(h2));
    float ca = ((id + 0.5) / N - 0.5) * 1.88 * halfA;
    vec2 pos2 = vec2(sin(ca) * cr + cos(a) * spikeR * aS.z, cos(ca) * cr + sin(a) * spikeR * aS.z);
    float pd0 = length(pos2);
    float pd = min(P1 * 1.06, max(0.1, pd0));
    float pa = clamp(pd0 > 0.0001 ? atan(pos2.x, pos2.y) : 0.0, -halfA, halfA);
    p = vec3(sin(pa) * pd, py, cos(pa) * pd);
  } else {
    float halfW = max(0.25, P2 * 0.5);
    float cz = P1 * ((id + 0.35 + 0.30 * h1) / N);
    float cx = (h2 - 0.5) * 1.72 * halfW;
    p = vec3(clamp(cx + cos(a) * spikeR * aS.z, -halfW, halfW), py, clamp(cz + sin(a) * spikeR * aS.z, 0.0, P1 * 1.04));
  }
  l = (g < 0.0 || g > 1.0) ? -1.0 : (0.05 + 0.95 * gc);
  sz = (0.46 + 0.72 * aB.y) * (1.16 - 0.56 * hv);`,

  // 7. 彈跳碎塊／水滴／蜂蜜團／雪球（真實拋物線落地反彈）
  p_bounce: `
  float mode = uQ1.x, P1 = max(0.5, uQ1.y), P2 = uQ1.z, D = max(0.2, uQ1.w);
  float b = aS.z * D * 0.14;
  float g = (uT - b) / max(0.28, D - b);
  float gc = clamp(g, 0.0, 1.0);
  float py = 0.12 + abs(sin(gc * 3.14159 * uQ2.y)) * uQ2.x * (0.44 + 0.56 * aS.w) * exp(-gc * uQ2.w);
  if (mode < 0.5) {
    float rIn = clamp(P2, 0.0, max(0.0, P1 - 0.25));
    float r0 = sqrt(mix(rIn * rIn, P1 * P1, aS.y * 0.65));
    float r1 = clamp(r0 + (P1 - rIn) * (0.16 + 0.44 * aS.z) * uQ2.z, rIn, P1 * 1.08);
    float r = mix(r0, r1, gc);
    p = vec3(sin(a) * r, py, cos(a) * r);
  } else if (mode < 1.5) {
    float halfA = clamp(P2, 0.2, 6.28318) * 0.5;
    float th = (aS.x - 0.5) * 1.90 * halfA;
    float r0 = P1 * (0.12 + 0.56 * sqrt(aS.y));
    float r1 = min(P1 * 1.08, r0 + P1 * 0.42 * uQ2.z * aS.z);
    float r = mix(r0, r1, gc);
    p = vec3(sin(th) * r, py, cos(th) * r);
  } else {
    float halfW = max(0.25, P2 * 0.5);
    float z0 = P1 * aB.x * 0.85;
    float z = min(P1 * 1.05, z0 + P1 * 0.20 * uQ2.z * gc);
    float x = clamp((aS.y - 0.5) * 1.88 * halfW + (aS.x - 0.5) * halfW * 0.42 * gc, -halfW * 1.05, halfW * 1.05);
    p = vec3(x, py, z);
  }
  l = (g < 0.0 || g > 1.0) ? -1.0 : (0.06 + 0.94 * gc);
  sz = (0.46 + 0.76 * aB.y) * (1.0 - 0.34 * gc);`,

  // 8. 扇形橫掃／斬擊弧光（暗影劍氣、月牙斬、靈火斬、寒風尾流）
  p_sweep: `
  float mode = uQ1.x, P1 = max(0.5, uQ1.y), P2 = uQ1.z, D = max(0.2, uQ1.w);
  float k = aB.x;
  float b = k * D * 0.35;
  float g = (uT - b) / max(0.22, D * 0.65);
  float gc = clamp(g, 0.0, 1.0);
  float sgn = uQ2.y >= 0.0 ? 1.0 : -1.0;
  float py = 0.42 + uQ2.x * aS.w + gc * uQ2.w;
  if (mode < 0.5) {
    float rIn = clamp(P2, 0.0, max(0.0, P1 - 0.25));
    float th = k * 6.28318 * sgn + gc * 0.45 * sgn;
    float u = mix(sqrt(aS.y), 0.68 + 0.32 * aS.y, uQ2.z);
    float r = clamp(mix(rIn, P1 * 1.06, u), rIn, P1 * 1.08);
    p = vec3(sin(th) * r, py, cos(th) * r);
  } else if (mode < 1.5) {
    float halfA = clamp(P2, 0.2, 6.28318) * 0.5;
    float th = (k - 0.5) * 1.96 * halfA * sgn;
    float u = mix(sqrt(aS.y), 0.54 + 0.46 * aS.y, uQ2.z);
    float r = clamp(P1 * u + gc * 0.32, 0.12, P1 * 1.08);
    p = vec3(sin(th) * r, py, cos(th) * r);
  } else {
    float halfW = max(0.25, P2 * 0.5);
    float z = clamp(k * P1 + gc * P1 * 0.08, 0.0, P1 * 1.06);
    float x = (aS.y - 0.5) * 1.94 * halfW * mix(1.0, 0.45 + 0.55 * aS.z, uQ2.z);
    p = vec3(x, py, z);
  }
  l = (g < 0.0 || g > 1.0) ? -1.0 : (0.05 + 0.95 * gc);
  sz = (0.50 + 0.72 * aB.y) * (1.0 - 0.42 * gc);`,

  // 9. 高速爆衝／毒針齊射／寒風拖尾
  p_rush: `
  float mode = uQ1.x, P1 = max(0.5, uQ1.y), P2 = uQ1.z, D = max(0.2, uQ1.w);
  float b = aB.x * D * uQ2.w;
  float g = (uT - b) / max(0.22, D - b);
  float gc = clamp(g, 0.0, 1.0);
  float e = 1.0 - (1.0 - gc) * (1.0 - gc);
  float py = 0.34 + uQ2.x * (0.24 + 0.76 * aS.w);
  if (mode < 0.5) {
    float rIn = clamp(P2, 0.0, max(0.0, P1 - 0.25));
    float rayA = uQ2.y > 1.5
      ? (floor(aS.x * uQ2.y) / uQ2.y * 6.28318 + (aS.z - 0.5) * (0.26 / max(1.0, uQ2.y * 0.2)))
      : a;
    float r = max(rIn, mix(max(rIn, 0.2), P1 * 1.08, e * (0.35 + 0.65 * aS.y)));
    p = vec3(sin(rayA) * r, py + sin(gc * 9.0 + a) * uQ2.z, cos(rayA) * r);
  } else if (mode < 1.5) {
    float halfA = clamp(P2, 0.2, 6.28318) * 0.5;
    float th = (aS.x - 0.5) * 1.92 * halfA;
    float r = P1 * 1.08 * e * (0.30 + 0.70 * aS.y);
    p = vec3(sin(th) * r, py + sin(gc * 9.0 + a) * uQ2.z, cos(th) * r);
  } else {
    float halfW = max(0.25, P2 * 0.5);
    float z = P1 * 1.05 * clamp(aB.x * 0.35 + e * 0.72, 0.0, 1.05);
    float x = clamp((aS.y - 0.5) * 1.88 * halfW + sin(z * 0.7 - uT * 14.0 + a) * uQ2.z * halfW * 0.24, -halfW * 1.05, halfW * 1.05);
    p = vec3(x, py, z);
  }
  l = (g < 0.0 || g > 1.0) ? -1.0 : (0.05 + 0.95 * gc);
  sz = (0.45 + 0.72 * aB.y) * (1.10 - 0.45 * gc);`,

  // 10. 逆流懸浮／時間倒流金沙（上升停頓再加速竄升）
  p_reverse: `
  float mode = uQ1.x, P1 = max(0.5, uQ1.y), P2 = uQ1.z, D = max(0.2, uQ1.w);
  float b = aS.z * D * 0.20;
  float g = (uT - b) / max(0.26, D - b);
  float gc = clamp(g, 0.0, 1.0);
  float warp = gc - uQ2.z * 0.14 * sin(gc * 6.28318);
  float py = 0.10 + uQ2.x * warp * (0.50 + 0.50 * aS.w);
  if (mode < 0.5) {
    float rIn = clamp(P2, 0.0, max(0.0, P1 - 0.25));
    float r = sqrt(mix(rIn * rIn, P1 * P1, aS.y));
    float th = a + warp * uQ2.y;
    p = vec3(sin(th) * r, py, cos(th) * r);
  } else if (mode < 1.5) {
    float halfA = clamp(P2, 0.2, 6.28318) * 0.5;
    float r = P1 * (0.10 + 0.90 * sqrt(aS.y));
    float th = clamp((aS.x - 0.5) * 1.92 * halfA + sin(warp * 3.14159) * uQ2.y * 0.08, -halfA, halfA);
    p = vec3(sin(th) * r, py, cos(th) * r);
  } else {
    float halfW = max(0.25, P2 * 0.5);
    float z = aB.x * P1;
    float x = clamp((aS.y - 0.5) * 1.88 * halfW + sin(warp * 5.0 + a) * uQ2.w * 0.34, -halfW, halfW);
    p = vec3(x, py, z);
  }
  l = (g < 0.0 || g > 1.0) ? -1.0 : (0.06 + 0.94 * gc);
  sz = (0.46 + 0.74 * aB.y) * (0.76 + 0.40 * sin(gc * 3.14159));`,
};

// 解析並安全化攻擊形狀參數（防 NaN／過大／無效值，並算出面積縮放）
function parseShape(at, o, tau) {
  const x = num(at && at.x, 0, -200, 200);
  const z = num(at && at.z, 0, -200, 200);
  const raw = (o && o.sh) || 'c';
  const ang = num(o && o.ang, 0, -1e4, 1e4);
  const T = num(o && o.T, 1.0, 0.25, 3.0);

  if (raw === 'a') {
    const R = num(o && o.R, 5, 0.8, 22);
    const arc = num(o && o.arc, 1.4, 0.25, tau);
    const area = 0.5 * arc * R * R;
    const span = Math.min(14, R);
    return {
      sh: 'a', mode: 1, p1: R, p2: arc, R, rIn: 0, arc, L: R, W: R * Math.min(1.6, arc),
      rot: ang, T, x, z,
      areaK: clamp(Math.pow(Math.max(6, area) / 280, 0.42), 0.34, 1.0),
      szK: clamp(0.60 + span * 0.08, 0.68, 1.42),
    };
  }
  if (raw === 'l') {
    const L = num(o && o.L, 10, 1.0, 44);
    const W = num(o && o.W, 2.6, 0.6, 14);
    const area = L * W;
    const span = Math.min(14, Math.max(W, Math.sqrt(area) * 0.55));
    return {
      sh: 'l', mode: 2, p1: L, p2: W, R: W * 0.5, rIn: 0, arc: 0, L, W,
      rot: ang, T, x, z,
      areaK: clamp(Math.pow(Math.max(6, area) / 260, 0.42), 0.34, 1.0),
      szK: clamp(0.60 + span * 0.08, 0.68, 1.38),
    };
  }
  const R = num(o && o.R, 4.5, 0.8, 22);
  let rIn = num(o && o.rIn, 0, 0, 21.5);
  if (rIn <= 0.05) rIn = 0;
  else if (rIn >= R - 0.4) rIn = Math.max(0, R * 0.65);
  const area = Math.PI * (R * R - rIn * rIn);
  const span = Math.min(14, rIn > 0 ? Math.max(R - rIn, R * 0.45) : R);
  return {
    sh: 'c', mode: 0, p1: R, p2: rIn, R, rIn, arc: tau, L: R, W: R,
    rot: 0, T, x, z,
    areaK: clamp(Math.pow(Math.max(6, area) / 280, 0.42), 0.34, 1.0),
    szK: clamp(0.60 + span * 0.08, 0.68, 1.42),
  };
}

// 讓 api.emit 嚴格遵守甜甜圈內圈安全區、扇形角度、直線長寬
function emitSafe(api, s, opts) {
  const base = {
    shape: opts.shape, col: opts.col, edge: opts.edge,
    n: opts.n, H: opts.H ?? 2.2, g: opts.g ?? 2.4,
    life: opts.life ?? 0.72, stag: opts.stag ?? 0.08,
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
    const d = s.arc >= 2.6 ? s.R * 0.36 : s.R / (1 + sn);
    const rSafe = s.arc >= 2.6 ? s.R * 0.52 : Math.min(s.R * 0.44, d * sn * 0.88);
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
      ...base, path: 'ring', R0: s.rIn, R: s.R,
    });
    return;
  }
  api.emit({ x: s.x, y: opts.y ?? 0.22, z: s.z }, {
    ...base, path: opts.path || 'burst', R0: 0, R: s.R * 0.94,
  });
}

// 地面爆發光效（只用於 hit，不遮預警圈）
function spawnGround(api, s, style, col, hot, dark, dur, op, add) {
  const m = groundMat(api.BL);
  const U = m.uniforms;
  U.uMode.value = s.mode;
  U.uP1.value = s.p1;
  U.uP2.value = s.p2;
  U.uStyle.value = style;
  U.uOp.value = op;
  U.uAdd.value = add;
  U.uC.value.set(col);
  U.uH.value.set(hot);
  U.uD.value.set(dark);
  const geo = s.mode === 2
    ? new THREE.PlaneGeometry(s.W * 1.08, s.L * 1.06).rotateX(-Math.PI / 2).translate(0, 0, s.L * 0.53)
    : new THREE.PlaneGeometry(s.R * 2.16, s.R * 2.16).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(s.x, 0.08, s.z);
  mesh.rotation.y = s.rot;
  mesh.renderOrder = 2;
  api.addFx(mesh, dur, (_, k) => { U.uK.value = k; });
}

const tint = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
// 預算守衛：warn <= 2 次 / 120 粒子；hit <= 5 次 / 300 粒子
function makeBudget(api, s, isWarn) {
  let calls = 0, used = 0;
  const maxCalls = isWarn ? 2 : 5;
  const maxPts = isWarn ? 120 : 300;
  const at = { x: s.x, y: 0, z: s.z };
  return {
    sw(key, baseN, q2, o) {
      if (calls >= maxCalls) return;
      const room = maxPts - used;
      if (room < 8) return;
      const n = Math.min(room, Math.max(8, Math.round(baseN * s.areaK)));
      calls++; used += n;
      const dur = o.dur ?? (isWarn ? s.T : 0.85);
      api.swarm(at, {
        key, n, dur,
        q1: [s.mode, s.p1, s.p2, dur],
        q2,
        rot: s.rot,
        shape: o.shape || 'flame',
        col: o.col, hot: isWarn ? o.hot : tint(o.hot, o.col, 0.5), cool: o.cool,   // 熱色往主色靠，重疊時才不會洗成一片白
        size: (o.size || 0.9) * s.szK * (isWarn ? 1 : 0.84),
        add: isWarn ? o.add : (o.add || 0) * 0.55, op: (o.op ?? (isWarn ? 0.58 : 0.92)) * (isWarn ? 1 : 0.94 - 0.26 * s.areaK),
        order: o.order || 3,
      });
    },
    em(baseN, o) {
      if (calls >= maxCalls) return;
      const room = maxPts - used;
      if (room < 4) return;
      const n = Math.min(room, Math.max(4, Math.round(baseN * s.areaK)));
      calls++; used += n;
      emitSafe(api, s, { ...o, n, size: (o.size || 0.45) * Math.min(1.22, s.szK) });
    },
    gnd(style, col, hot, dark, dur = 0.65, op = 0.66, add = 0.22) {
      spawnGround(api, s, style, col, hot, dark, dur, op, add);
    },
  };
}

// 15 隻 Boss 專屬主題（各用不同軌跡與色階，亮地／雪地／沙地／暗地皆清晰）
const THEMES = {
  // 1. 迷途骷髏將軍：紫藍靈火＋骨片
  general: {
    warn(b) {
      b.sw('p_simmer', 58, [0.85, 1.4, 0.55, 1.0], { shape: 'flame', col: '#6c5cff', hot: '#dff4ff', cool: '#1b0f4d', size: 0.72, add: 0.35, op: 0.54 });
      b.sw('p_inflow', 44, [0.65, 2.2, 0.2, 0.0], { shape: 'dot', col: '#3ec6ff', hot: '#eefaff', cool: '#231466', size: 0.36, add: 0.4, op: 0.58, order: 4 });
    },
    hit(b, s) {
      b.gnd(2, '#6252ff', '#d8f4ff', '#160b42', 0.65, 0.68, 0.28);
      b.sw('p_sweep', 110, [1.5, 1.0, 0.62, 0.75], { shape: 'flame', col: '#6e5cff', hot: '#e4f6ff', cool: '#190d4a', size: 1.05, dur: 0.80, add: 0.42, order: 3 });
      b.sw('p_spikes', 95, [2.7, Math.min(10, 5 + s.p1 * 0.4), 0.16, 0.75], { shape: 'flame', col: '#38a8ff', hot: '#e8faff', cool: '#1b1152', size: 0.88, dur: 0.92, add: 0.34, order: 3 });
      b.em(34, { shape: 'bone', col: '#f2ead2', edge: '#24164a', path: 'burst', H: 2.9, g: 3.4, life: 0.78, stag: 0.08, size: 0.48, hard: true });
    },
  },

  // 2. 史萊姆國王：藍色果凍水花、水滴彈跳
  slimeKing: {
    warn(b) {
      b.sw('p_simmer', 56, [0.75, 1.0, 0.25, 1.0], { shape: 'dot', col: '#00a8f0', hot: '#d6fbff', cool: '#073c7a', size: 0.50, add: 0.24, op: 0.58 });
      b.sw('p_orbit_w', 46, [0.42, 2.4, 0.72, 0.0], { shape: 'smoke', col: '#1896d8', hot: '#a8f0ff', cool: '#093468', size: 0.76, add: 0.08, op: 0.42 });
    },
    hit(b) {
      b.gnd(0, '#00a8f0', '#cffaff', '#083a75', 0.68, 0.70, 0.20);
      b.sw('p_bounce', 120, [2.5, 2.3, 0.95, 1.15], { shape: 'dot', col: '#08b2f8', hot: '#e0fcff', cool: '#093f82', size: 0.62, dur: 0.96, add: 0.28, order: 4 });
      b.sw('p_shockring', 95, [1.5, 0.55, 0.14, 0.28], { shape: 'smoke', col: '#1ea4e6', hot: '#b8f4ff', cool: '#083369', size: 1.05, dur: 0.84, add: 0.10, op: 0.72, order: 3 });
      b.em(36, { shape: 'drop', col: '#28c8ff', edge: '#07346e', path: 'fountain', H: 3.1, g: 3.8, life: 0.82, stag: 0.08, size: 0.48, hard: true });
    },
  },

  // 3. 草冠王：藤蔓葉片旋風
  grassKing: {
    warn(b) {
      b.sw('p_orbit_w', 60, [0.65, 3.6, 0.75, 0.0], { shape: 'smoke', col: '#2eb82e', hot: '#d8ff7a', cool: '#0d4214', size: 0.72, add: 0.06, op: 0.48 });
      b.sw('p_inflow', 42, [0.80, 3.4, 0.18, 0.0], { shape: 'dot', col: '#7ae828', hot: '#f2ffad', cool: '#124a16', size: 0.36, add: 0.28, op: 0.58, order: 4 });
    },
    hit(b) {
      b.gnd(3, '#30ba2e', '#e2ff8a', '#0c3b12', 0.68, 0.68, 0.14);
      b.sw('p_vortex', 125, [3.1, 7.2, 1.0, 0.0], { shape: 'flame', col: '#32c030', hot: '#e6ff82', cool: '#0d4012', size: 0.92, dur: 0.95, add: 0.22, order: 3 });
      b.sw('p_sweep', 80, [1.4, 1.0, 0.55, 0.85], { shape: 'dot', col: '#8ef030', hot: '#f5ffb8', cool: '#144f16', size: 0.44, dur: 0.78, add: 0.30, order: 4 });
      b.em(42, { shape: 'leaf', col: '#4ed432', edge: '#113d12', path: 'swirl', H: 3.0, turn: 1.8, life: 0.86, stag: 0.08, size: 0.50, hard: true });
    },
  },

  // 4. 毒刺蜂隊長：琥珀毒針、毒霧
  beeCaptain: {
    warn(b) {
      b.sw('p_inflow', 52, [0.60, 1.2, 0.15, 0.0], { shape: 'dot', col: '#f09e00', hot: '#fff288', cool: '#5e2800', size: 0.38, add: 0.32, op: 0.60, order: 4 });
      b.sw('p_simmer', 52, [0.75, 1.8, 0.35, 1.0], { shape: 'smoke', col: '#86c814', hot: '#e4ff68', cool: '#233b05', size: 0.82, add: 0.05, op: 0.45 });
    },
    hit(b) {
      b.gnd(2, '#e89600', '#fff080', '#3a2204', 0.64, 0.68, 0.20);
      b.sw('p_rush', 115, [1.5, 10.0, 0.22, 0.20], { shape: 'flame', col: '#f29a00', hot: '#fff48c', cool: '#5c2400', size: 0.82, dur: 0.76, add: 0.34, order: 4 });
      b.sw('p_simmer', 95, [2.2, 1.6, 0.2, 2.0], { shape: 'smoke', col: '#80c414', hot: '#dcff5a', cool: '#1e3604', size: 1.20, dur: 1.0, add: 0.04, op: 0.68, order: 3 });
      b.em(38, { shape: 'shard', col: '#ffb814', edge: '#4a1c00', path: 'burst', H: 2.2, g: 1.8, life: 0.72, stag: 0.08, size: 0.44, hard: true });
    },
  },

  // 5. 古樹守衛：土石＋落葉裂地
  treeGuard: {
    warn(b) {
      b.sw('p_simmer', 54, [0.72, 1.2, 0.45, 1.0], { shape: 'chip', col: '#9e5a22', hot: '#ffd27a', cool: '#331906', size: 0.56, add: 0.0, op: 0.62 });
      b.sw('p_inflow', 46, [0.50, 1.4, 0.15, 0.0], { shape: 'smoke', col: '#7c5028', hot: '#d8a662', cool: '#2e1a08', size: 0.85, add: 0.0, op: 0.46 });
    },
    hit(b, s) {
      b.gnd(3, '#a85e20', '#ffd074', '#2e1606', 0.72, 0.74, 0.08);
      b.sw('p_spikes', 95, [2.6, Math.min(10, 5 + s.p1 * 0.45), 0.14, 0.68], { shape: 'rock', col: '#8c4e1c', hot: '#e8a852', cool: '#2b1405', size: 0.90, dur: 0.90, add: 0.0, order: 3 });
      b.sw('p_bounce', 76, [2.6, 1.8, 0.9, 1.3], { shape: 'chip', col: '#7a4418', hot: '#f0b860', cool: '#291304', size: 0.62, dur: 0.96, add: 0.0, order: 4 });
      b.sw('p_shockring', 62, [1.3, 0.4, 0.10, 0.30], { shape: 'smoke', col: '#8d6436', hot: '#e0bc7e', cool: '#331f0c', size: 1.12, dur: 0.88, add: 0.0, op: 0.62, order: 2 });
      b.em(34, { shape: 'leaf', col: '#5ec42e', edge: '#183c0e', path: 'fountain', H: 3.1, g: 2.2, life: 0.88, stag: 0.08, size: 0.48, hard: true });
    },
  },

  // 6. 蜂后巨樹：蜂蜜濺射、花瓣
  queenTree: {
    warn(b) {
      b.sw('p_simmer', 54, [0.78, 1.1, 0.3, 1.0], { shape: 'dot', col: '#f59e0b', hot: '#fff4a8', cool: '#6e3004', size: 0.48, add: 0.24, op: 0.60 });
      b.sw('p_orbit_w', 46, [0.68, 2.5, 0.62, 0.0], { shape: 'dot', col: '#ff6aa8', hot: '#ffe0f0', cool: '#6b123a', size: 0.42, add: 0.22, op: 0.56, order: 4 });
    },
    hit(b) {
      b.gnd(3, '#f59c0a', '#fff4a6', '#662b04', 0.68, 0.70, 0.18);
      b.sw('p_bounce', 120, [2.4, 2.0, 0.85, 1.45], { shape: 'flame', col: '#f59a08', hot: '#fff6b0', cool: '#6b2e04', size: 0.88, dur: 0.94, add: 0.24, order: 3 });
      b.sw('p_shockring', 86, [1.5, 0.45, 0.14, 0.28], { shape: 'smoke', col: '#e88e14', hot: '#ffe278', cool: '#5e2804', size: 1.02, dur: 0.86, add: 0.10, op: 0.64, order: 2 });
      b.em(44, { shape: 'petal', col: '#ff70ae', edge: '#691038', path: 'fountain', H: 3.0, g: 1.9, life: 0.88, stag: 0.10, size: 0.50, hard: true });
    },
  },

  // 7. 骷髏法師：紫黑虛空能量漩渦
  skMage: {
    warn(b) {
      b.sw('p_inflow', 56, [0.85, 4.2, 0.12, 0.0], { shape: 'dot', col: '#a028ff', hot: '#ffb2ff', cool: '#180530', size: 0.42, add: 0.36, op: 0.62, order: 4 });
      b.sw('p_orbit_w', 48, [0.55, -3.4, 0.82, 0.0], { shape: 'smoke', col: '#4a107a', hot: '#c860ff', cool: '#0e031c', size: 0.84, add: 0.08, op: 0.52 });
    },
    hit(b) {
      b.gnd(1, '#8c1eff', '#f5a8ff', '#120324', 0.72, 0.74, 0.26);
      b.sw('p_vortex', 120, [3.0, -8.0, 0.4, 1.0], { shape: 'flame', col: '#9220ff', hot: '#ffa8ff', cool: '#16042c', size: 1.00, dur: 0.96, add: 0.34, order: 3 });
      b.sw('p_reverse', 82, [3.2, 3.8, 0.6, 0.7], { shape: 'dot', col: '#d45cff', hot: '#ffe0ff', cool: '#220642', size: 0.46, dur: 0.92, add: 0.42, order: 4 });
      b.sw('p_shockring', 70, [1.4, 0.45, 0.12, 0.26], { shape: 'smoke', col: '#3a0a62', hot: '#b84aff', cool: '#0c0218', size: 1.15, dur: 0.88, add: 0.04, op: 0.74, order: 2 });
    },
  },

  // 8. 岩甲蠍王：沙暴、岩塊噴湧
  rockScorpion: {
    warn(b) {
      b.sw('p_orbit_w', 58, [0.70, 4.0, 0.55, 0.0], { shape: 'smoke', col: '#c97c24', hot: '#ffe094', cool: '#4c2206', size: 0.88, add: 0.04, op: 0.50 });
      b.sw('p_simmer', 44, [0.65, 1.4, 0.4, 1.0], { shape: 'chip', col: '#9e5c1a', hot: '#f5c268', cool: '#3c1b05', size: 0.52, add: 0.0, op: 0.60 });
    },
    hit(b) {
      b.gnd(3, '#cf7d20', '#ffe292', '#471e05', 0.70, 0.72, 0.10);
      b.sw('p_vortex', 120, [2.9, 7.6, 1.0, 0.0], { shape: 'smoke', col: '#c97e24', hot: '#ffde8a', cool: '#4d2306', size: 1.18, dur: 0.98, add: 0.05, op: 0.74, order: 3 });
      b.sw('p_bounce', 88, [2.9, 2.0, 1.0, 1.25], { shape: 'rock', col: '#844b18', hot: '#ebaa4e', cool: '#2e1404', size: 0.76, dur: 0.96, add: 0.0, order: 4 });
      b.sw('p_rush', 64, [1.5, 8.0, 0.3, 0.18], { shape: 'dot', col: '#f0a630', hot: '#fff0b0', cool: '#5a2b08', size: 0.40, dur: 0.78, add: 0.22, order: 4 });
    },
  },

  // 9. 砂漏領主：金沙時之環、向上倒流的沙
  hourglassLord: {
    warn(b) {
      b.sw('p_orbit_w', 58, [0.55, 3.2, 0.92, 0.0], { shape: 'dot', col: '#f2b01e', hot: '#fff7c4', cool: '#5e3204', size: 0.42, add: 0.34, op: 0.62, order: 4 });
      b.sw('p_inflow', 46, [0.95, 2.4, 0.25, 1.0], { shape: 'dot', col: '#38d8cc', hot: '#d8fff8', cool: '#0c4d4a', size: 0.34, add: 0.30, op: 0.52, order: 3 });
    },
    hit(b) {
      b.gnd(1, '#f0aa18', '#fff8c8', '#542c04', 0.74, 0.74, 0.24);
      b.sw('p_reverse', 135, [3.6, 2.8, 1.0, 0.55], { shape: 'dot', col: '#f5b220', hot: '#fff8c6', cool: '#5e3205', size: 0.52, dur: 1.02, add: 0.32, order: 4 });
      b.sw('p_orbit_w', 86, [1.5, 5.4, 0.92, 1.0], { shape: 'flame', col: '#3ad6c8', hot: '#e0fff9', cool: '#0c4b48', size: 0.80, dur: 0.90, add: 0.32, order: 3 });
      b.sw('p_shockring', 58, [1.2, 0.5, 0.14, 0.24], { shape: 'smoke', col: '#c98a1a', hot: '#ffe48a', cool: '#4a2604', size: 1.00, dur: 0.84, add: 0.08, op: 0.58, order: 2 });
    },
  },

  // 10. 冰晶狼：冰晶碎片、寒風拖尾（含深藍陰影色，雪地清晰）
  iceWolf: {
    warn(b) {
      b.sw('p_inflow', 52, [0.72, 2.4, 0.18, 0.0], { shape: 'dot', col: '#18b4f4', hot: '#e4fcff', cool: '#072762', size: 0.42, add: 0.22, op: 0.62, order: 4 });
      b.sw('p_simmer', 48, [0.58, 1.5, 0.5, 1.0], { shape: 'smoke', col: '#124a9c', hot: '#66ccff', cool: '#051a46', size: 0.84, add: 0.0, op: 0.52 });
    },
    hit(b) {
      b.gnd(2, '#1498e8', '#dcfaff', '#062052', 0.66, 0.74, 0.12);
      b.sw('p_rush', 115, [1.6, 8.0, 0.28, 0.22], { shape: 'flame', col: '#1cb8f8', hot: '#e6fcff', cool: '#072b6b', size: 0.88, dur: 0.78, add: 0.24, order: 4 });
      b.sw('p_sweep', 88, [1.2, 1.0, 0.55, 0.65], { shape: 'smoke', col: '#0f4494', hot: '#5ec8ff', cool: '#051942', size: 1.08, dur: 0.86, add: 0.0, op: 0.70, order: 3 });
      b.em(38, { shape: 'shard', col: '#48d4ff', edge: '#07265c', path: 'burst', H: 2.5, g: 2.6, life: 0.76, stag: 0.08, size: 0.48, hard: true });
    },
  },

  // 11. 雪人大叔：雪崩、雪霧爆開（深藍陰影打底，雪地立體分明）
  snowman: {
    warn(b) {
      b.sw('p_simmer', 54, [0.70, 1.2, 0.35, -1.0], { shape: 'smoke', col: '#1b5eb0', hot: '#9ae2ff', cool: '#072359', size: 0.90, add: 0.0, op: 0.54 });
      b.sw('p_inflow', 46, [0.65, 1.8, 0.2, 0.0], { shape: 'chip', col: '#2e90e0', hot: '#dcf8ff', cool: '#0b2f6e', size: 0.54, add: 0.0, op: 0.64 });
    },
    hit(b) {
      b.gnd(3, '#1a76d4', '#d4f6ff', '#072459', 0.70, 0.74, 0.06);
      b.sw('p_shockring', 115, [2.1, 0.85, 0.14, 0.34], { shape: 'smoke', col: '#1e68bc', hot: '#c8f2ff', cool: '#072254', size: 1.24, dur: 0.94, add: 0.02, op: 0.78, order: 3 });
      b.sw('p_bounce', 86, [2.4, 2.2, 0.95, 1.2], { shape: 'chip', col: '#4ab8f8', hot: '#eefcff', cool: '#0b3275', size: 0.68, dur: 0.96, add: 0.06, order: 4 });
      b.em(42, { shape: 'flake', col: '#c2f0ff', edge: '#0a3173', path: 'fountain', H: 3.1, g: 1.6, life: 0.88, stag: 0.10, size: 0.52, hard: true });
    },
  },

  // 12. 霜角巨像：冰刺從地面竄起、冰霧（深藍底霧＋高聳冰刺）
  frostColossus: {
    warn(b) {
      b.sw('p_simmer', 52, [0.62, 1.1, 0.45, 1.0], { shape: 'smoke', col: '#0e428f', hot: '#6ecfff', cool: '#04173e', size: 0.88, add: 0.0, op: 0.54 });
      b.sw('p_orbit_w', 48, [0.48, 2.2, 0.78, 0.0], { shape: 'chip', col: '#1c9ef0', hot: '#d8faff', cool: '#06245c', size: 0.50, add: 0.10, op: 0.62 });
    },
    hit(b, s) {
      b.gnd(0, '#0f86de', '#d6faff', '#051c4c', 0.72, 0.76, 0.10);
      const cnt = Math.min(11, 5 + s.p1 * 0.48);
      b.sw('p_spikes', 115, [3.2, cnt, 0.18, 0.86], { shape: 'flame', col: '#16a4f0', hot: '#e2fcff', cool: '#072763', size: 0.92, dur: 0.94, add: 0.22, order: 4 });
      b.sw('p_spikes', 84, [2.0, cnt, 0.20, 0.45], { shape: 'smoke', col: '#0c3b82', hot: '#5cc2fa', cool: '#04163b', size: 1.16, dur: 0.98, add: 0.0, op: 0.74, order: 3 });
      b.em(38, { shape: 'shard', col: '#6ce0ff', edge: '#062257', path: 'burst', H: 3.1, g: 3.4, life: 0.80, stag: 0.08, size: 0.50, hard: true });
    },
  },

  // 13. 暗影騎士長：暗影劍氣、黑紅火焰
  darkLord: {
    warn(b) {
      b.sw('p_inflow', 56, [0.80, 2.8, 0.18, 0.0], { shape: 'flame', col: '#c41038', hot: '#ff7090', cool: '#18020f', size: 0.78, add: 0.28, op: 0.58 });
      b.sw('p_orbit_w', 44, [0.50, 4.4, 0.84, 0.0], { shape: 'dot', col: '#ff2854', hot: '#ffd0da', cool: '#2a0414', size: 0.38, add: 0.38, op: 0.60, order: 4 });
    },
    hit(b) {
      b.gnd(2, '#c40e36', '#ff7894', '#14020d', 0.66, 0.74, 0.24);
      b.sw('p_sweep', 125, [1.7, 1.0, 0.70, 0.65], { shape: 'flame', col: '#d4123c', hot: '#ff7e98', cool: '#180210', size: 1.08, dur: 0.78, add: 0.36, order: 4 });
      b.sw('p_rush', 86, [1.6, 6.0, 0.20, 0.18], { shape: 'smoke', col: '#240514', hot: '#d4143e', cool: '#0b0107', size: 1.12, dur: 0.90, add: 0.0, op: 0.82, order: 3 });
      b.em(34, { shape: 'sword', col: '#ff345e', edge: '#1a020e', path: 'burst', H: 2.7, g: 2.4, life: 0.78, stag: 0.08, size: 0.52, hard: true });
    },
  },

  // 14. twinSun：太陽烈焰、日冕環
  twinSun: {
    warn(b) {
      b.sw('p_orbit_w', 58, [0.55, 3.6, 0.88, 0.0], { shape: 'flame', col: '#ff7200', hot: '#fff4a6', cool: '#6e1200', size: 0.80, add: 0.42, op: 0.56 });
      b.sw('p_inflow', 44, [0.75, 2.2, 0.22, 0.0], { shape: 'dot', col: '#ffaa00', hot: '#fff8c8', cool: '#781c00', size: 0.38, add: 0.44, op: 0.58, order: 4 });
    },
    hit(b, s) {
      b.gnd(0, '#ff7200', '#fff4a8', '#681000', 0.68, 0.72, 0.34);
      b.sw('p_shockring', 120, [1.9, 0.65, 0.12, 0.26], { shape: 'flame', col: '#ff6e00', hot: '#fff4a6', cool: '#6e1200', size: 1.06, dur: 0.84, add: 0.44, order: 3 });
      b.sw('p_spikes', 92, [2.8, Math.min(10, 5 + s.p1 * 0.4), 0.15, 0.72], { shape: 'flame', col: '#ff9608', hot: '#fff6b8', cool: '#7a1600', size: 0.90, dur: 0.92, add: 0.42, order: 3 });
      b.sw('p_orbit_w', 64, [1.6, 4.8, 0.88, 1.0], { shape: 'dot', col: '#ffc420', hot: '#fffad4', cool: '#8a2200', size: 0.48, dur: 0.88, add: 0.46, order: 4 });
    },
  },

  // 15. twinMoon：月牙銀藍光、月塵漩渦
  twinMoon: {
    warn(b) {
      b.sw('p_orbit_w', 54, [0.60, -3.2, 0.86, 0.0], { shape: 'dot', col: '#5882ff', hot: '#f0f5ff', cool: '#101a5c', size: 0.42, add: 0.34, op: 0.60, order: 4 });
      b.sw('p_inflow', 48, [0.75, -2.6, 0.20, 0.0], { shape: 'smoke', col: '#2a3e96', hot: '#a8c2ff', cool: '#0b123e', size: 0.82, add: 0.08, op: 0.48 });
    },
    hit(b) {
      b.gnd(1, '#4f7aff', '#eef4ff', '#0e1754', 0.72, 0.72, 0.24);
      b.sw('p_sweep', 105, [1.5, -1.0, 0.68, 0.70], { shape: 'flame', col: '#5a86ff', hot: '#f2f6ff', cool: '#111d60', size: 0.98, dur: 0.82, add: 0.36, order: 3 });
      b.sw('p_vortex', 88, [2.8, -6.8, 0.8, 0.0], { shape: 'dot', col: '#98b6ff', hot: '#f5f8ff', cool: '#1a2878', size: 0.46, dur: 0.94, add: 0.38, order: 4 });
      b.sw('p_reverse', 56, [2.6, -2.4, 0.45, 0.5], { shape: 'smoke', col: '#243688', hot: '#9cb8ff', cool: '#0a1038', size: 1.06, dur: 0.96, add: 0.06, op: 0.64, order: 2 });
      b.em(34, { shape: 'moon', col: '#c8d8ff', edge: '#111d62', path: 'swirl', H: 2.8, turn: -1.4, life: 0.86, stag: 0.08, size: 0.50, hard: true });
    },
  },
};

// 16. 第 120 關主線炎龍：火柱＋火浪＋濃煙
THEMES.dragon = {
  warn(b) {
    b.sw('p_inflow', 60, [0.95, 3.0, 0.2, 0.0], { shape: 'flame', col: '#ff4a12', hot: '#ffe08a', cool: '#5a0a04', size: 0.78, add: 0.36, op: 0.58 });
    b.sw('p_simmer', 46, [0.9, 1.4, 0.4, 1.0], { shape: 'dot', col: '#ff9a1e', hot: '#fff0b0', cool: '#7a1400', size: 0.36, add: 0.4, op: 0.6, order: 4 });
  },
  hit(b, s) {
    b.gnd(3, '#ff4a10', '#ffe48c', '#4a0804', 0.74, 0.76, 0.28);
    b.sw('p_spikes', 110, [3.4, Math.min(11, 5 + s.p1 * 0.45), 0.2, 0.7], { shape: 'flame', col: '#ff5214', hot: '#ffe890', cool: '#5c0a04', size: 1.02, dur: 0.96, add: 0.4, order: 4 });
    b.sw('p_shockring', 90, [2.0, 0.7, 0.14, 0.3], { shape: 'flame', col: '#ff7a14', hot: '#fff0a4', cool: '#6a0e02', size: 1.1, dur: 0.86, add: 0.4, order: 3 });
    b.sw('p_vortex', 46, [3.2, 5.0, 0.8, 0.0], { shape: 'smoke', col: '#4a2a2c', hot: '#ff7a30', cool: '#1a0e10', size: 1.2, dur: 1.05, add: 0.0, op: 0.6, order: 2 });
    b.sw('p_bounce', 48, [3.2, 1.8, 1.0, 1.2], { shape: 'dot', col: '#ffa826', hot: '#fff4c0', cool: '#8a1c00', size: 0.42, dur: 1.0, add: 0.42, order: 4 });
  },
};

export default function installPlus(api) {
  const tau = api.TAU || Math.PI * 2;
  for (const [k, glsl] of Object.entries(SWARMS)) api.defSwarm(k, glsl);
  api.keep(groundMat(api.BL));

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
    th.hit(makeBudget(api, s, false), s);
  };

  return { warn, hit, has };
}
