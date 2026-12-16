// 星光勇者 · 5 章原創武器與盾牌（Three.js 程式建模，低多邊形 Q 版奇幻風格，每件 < 1800 三角形）
// 座標約定：
// - 劍／法杖：局部原點 (0,0,0) 在握把中心，劍身／杖身沿 +Y 延伸，寬面朝 ±Z（與 KayKit 1H_Sword / 2H_Staff 一致）
// - 盾牌：局部原點 (0,0,0) 在臂扣／握把中心，盾面朝 +Z（與 KayKit Round_Shield / Spike_Shield 一致）
// - 掛載點：武器掛到 handslotr，盾牌掛到 handslotl；建議掛載參數見 WEAPON_FIT
import * as THREE from 'three';

export const WEAPON_NAMES = {
  sword: ['', '微光嫩葉劍', '糖晶雙刃劍', '晶鹽烈日大劍', '寒霜暖燈巨劍', '星塵青焰聖劍'],
  shield: ['', '草原花冠盾', '霓虹糖晶盾', '鹽晶日輪盾', '霜峰提燈盾', '星環青焰聖盾'],
  staff: ['', '微光葉刃花冠杖', '霓虹糖晶魔杖', '沙海烈日晶鹽杖', '極霜冰晶星燈杖', '星塵星環聖杖'],
  book: ['', '微光葉語魔導書', '糖霜霓虹魔導書', '沙海烈日魔導書', '極霜星輝魔導書', '星塵天穹聖典'],
};

export const BOOK_FLOAT_CH = [4, 5];
export function isFloatingBook(ch) { return BOOK_FLOAT_CH.includes(Math.round(ch)); }

// 建議掛載到 KayKit 模型手部骨骼時的變換（已按新體型與 1:1 身高比例校準）
// 注意：GLB 原骨骼名為 handslot.r / handslot.l，Three.js GLTFLoader 會去掉句點變 handslotr / handslotl
export const WEAPON_FIT = {
  sword: {
    bone: 'handslotr',
    scale: 0.92,
    position: [0.05, 0.05, 0.08],
    rotation: [0.68, Math.PI, -0.96],   // 待機時劍身斜上外揚、寬面朝前 3/4，貼合新體型比例
  },
  shield: {
    bone: 'handslotl',
    scale: 0.86,
    position: [0.22, 0.14, 0.19],       // 臂扣在原點，外前推出不穿前臂、不貼地
    rotation: [-1.05, 0, -Math.PI / 2], // 盾頂朝上、正面朝外前 45° 清楚呈現浮雕
  },
  staff: {
    bone: 'handslotr',
    scale: 0.92,
    position: [0.09, 0.04, 0.13],
    rotation: [1.08, Math.PI, -0.86],   // 往角色外側傾斜並略下移握位：待機、跑步、攻擊、翻滾皆不擋臉
  },
  book: {
    bone: 'handslotl',
    scale: 0.82,
    position: [0.06, 0.04, 0.14],
    rotation: [-0.42, 0.28, -0.22],
  },
};

const RARITY_COL = [null, '#5aa8ff', '#b56cff', '#ffc23d'];

// ----------------- 共用材質與幾何工具 -----------------
function stdMat(color, o = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: o.flat ?? true,
    roughness: o.r ?? 0.38,
    metalness: o.m ?? 0.32,
    emissive: o.em ?? '#000000',
    emissiveIntensity: o.ei ?? 0,
    transparent: o.op !== undefined && o.op < 1,
    opacity: o.op ?? 1,
    side: o.side ?? THREE.FrontSide,
    depthWrite: o.dw ?? true,
  });
}

function glowMat(color, emColor = color, ei = 1.35, o = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: o.flat ?? true,
    roughness: o.r ?? 0.18,
    metalness: o.m ?? 0.12,
    emissive: emColor,
    emissiveIntensity: ei,
    transparent: o.op !== undefined && o.op < 1,
    opacity: o.op ?? 1,
    side: o.side ?? THREE.FrontSide,
  });
}

function addGlowShellMat(color, opacity = 0.36) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
}

function place(geo, mat, parent, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, glow = false) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  if (glow) m.userData.glow = true;
  parent.add(m);
  return m;
}

function extrude(pts, depth, bevel = 0.015, bevelThick = 0.015) {
  const sh = new THREE.Shape();
  sh.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, {
    depth,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevelThick,
    bevelSegments: 1,
    curveSegments: 3,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

function starPts(n, rOut, rIn, sx = 1, sy = 1) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 === 0 ? rOut : rIn;
    pts.push([Math.cos(a) * r * sx, Math.sin(a) * r * sy]);
  }
  return pts;
}

// 尖銳多羽翼（護手／盾翼用）
function makeWing(parent, side, matMain, matAccent, opts = {}) {
  const { x = 0.16, y = 0.18, z = 0, scale = 1, feathers = 4, spread = 0.24, tilt = 0.55 } = opts;
  const g = new THREE.Group();
  g.position.set(side * x, y, z);
  for (let i = 0; i < feathers; i++) {
    const len = (0.50 - i * 0.085) * scale;
    const wid = (0.11 - i * 0.012) * scale;
    const geo = extrude([
      [0, -wid * 0.3],
      [side * len * 0.65, -wid * 0.38],
      [side * len, wid * 0.22],
      [side * len * 0.55, wid * 0.52],
      [0, wid * 0.3],
    ], 0.028 * scale, 0.007 * scale, 0.009 * scale);
    const f = place(geo, i % 2 === 1 && matAccent ? matAccent : matMain, g,
      side * i * 0.012 * scale, -i * 0.048 * scale, -i * 0.014 * scale,
      0, -side * 0.16, side * (tilt - i * spread));
    f.userData.wingFeather = true;
  }
  parent.add(g);
  return g;
}

// 銳利五面尖頂晶柱
function makeCrystalPillar(r, h, mat, parent, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, glow = true) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.set(rx, ry, rz);
  const bodyH = h * 0.62;
  const tipH = h * 0.38;
  place(new THREE.CylinderGeometry(r * 0.88, r, bodyH, 5), mat, g, 0, bodyH * 0.5, 0, 0, 0, 0, glow);
  place(new THREE.ConeGeometry(r * 0.88, tipH, 5), mat, g, 0, bodyH + tipH * 0.5, 0, 0, 0, 0, glow);
  parent.add(g);
  return g;
}

// 浮動碎晶／光點粒子（支援 animateWeapon 浮動與繞行）
function addFloatingShards(parent, specs, mat, glowShellCol = null) {
  const g = new THREE.Group();
  g.name = 'floatingShards';
  const geo = new THREE.OctahedronGeometry(1, 0);
  specs.forEach(([x, y, z, r, sy = 1.65, phase = 0], idx) => {
    const m = place(geo, mat, g, x, y, z, 0, idx * 0.7, (idx % 2 ? 1 : -1) * 0.18, true);
    m.scale.set(r, r * sy, r);
    m.userData.float = true;
    m.userData.baseY = y;
    m.userData.phase = phase || idx * 1.35;
    if (glowShellCol) {
      const sh = place(geo, addGlowShellMat(glowShellCol, 0.38), g, x, y, z);
      sh.scale.set(r * 1.55, r * sy * 1.45, r * 1.55);
      sh.userData.float = true;
      sh.userData.baseY = y;
      sh.userData.phase = m.userData.phase;
    }
  });
  parent.add(g);
  return g;
}

// 武器內建微動畫（浮動碎晶、旋轉符文環、脈動光暈），可在遊戲 update(dt) 或預覽循環中呼叫
// 鑽石閃光：十字星光貼圖（共用一張），強化 +10～+12 時在裝備上一閃一閃
let _glintTex = null;
function glintTex() {
  if (_glintTex) return _glintTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const x = cv.getContext('2d');
  const rg = x.createRadialGradient(32, 32, 0, 32, 32, 30);
  rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.18, 'rgba(235,248,255,0.85)'); rg.addColorStop(1, 'rgba(200,230,255,0)');
  x.fillStyle = rg; x.fillRect(0, 0, 64, 64);
  x.fillStyle = 'rgba(255,255,255,0.95)';
  x.beginPath(); x.moveTo(32, 0); x.lineTo(35, 29); x.lineTo(64, 32); x.lineTo(35, 35); x.lineTo(32, 64); x.lineTo(29, 35); x.lineTo(0, 32); x.lineTo(29, 29); x.closePath(); x.fill();
  _glintTex = new THREE.CanvasTexture(cv); _glintTex.colorSpace = THREE.SRGBColorSpace;
  return _glintTex;
}
export function makeGlint(size = 0.22, tint = '#ffffff') {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glintTex(), color: tint, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  sp.userData.twinkle = { size, ph: Math.random() * 20, spd: 1.6 + Math.random() * 1.4 };
  sp.scale.setScalar(0.0001); sp.renderOrder = 5;
  return sp;
}
// 一閃一閃：大部分時間看不到，偶爾銳利地亮一下
export function tickGlint(sp, t) {
  const g = sp.userData.twinkle; if (!g) return;
  const s = Math.max(0, Math.sin(t * g.spd + g.ph));
  const k = s * s * s * s * s * s;
  sp.scale.setScalar(Math.max(0.0001, g.size * (0.3 + 0.9 * k)));
  sp.material.opacity = k;
  sp.material.rotation = t * 0.8 + g.ph;
}
export function animateWeapon(weapon, t = 0, ctx = null) {
  if (!weapon) return;
  let castGlowMul = 1;
  const fb = weapon.userData && weapon.userData.floatBook;
  if (fb) {
    const dt = (ctx && Number.isFinite(ctx.dt)) ? Math.min(Math.max(ctx.dt, 0), 0.1) : Math.min(Math.max(t - (fb.lastT ?? t), 0), 0.1);
    fb.lastT = t;
    const anim = (ctx && ctx.animName) || '';
    const wantRun = /^(Running|Walking|Dodge)/.test(anim) ? 1 : 0;
    const wantCast = /^Spellcast/.test(anim) ? 1 : 0;
    if (!fb.inited) {
      fb.runW = wantRun;
      fb.castW = wantCast;
      fb.inited = true;
    } else {
      const k = 1 - Math.exp(-10 * dt);
      fb.runW += (wantRun - fb.runW) * k;
      fb.castW += (wantCast - fb.castW) * k;
    }
    const ph = fb.phase || 0;
    const omega = (Math.PI * 2) / (fb.period || 2.6);
    const bob = Math.sin(t * omega + ph) * (fb.bobAmp ?? 0.052);
    const swayX = Math.sin(t * 1.55 + ph) * (fb.swayX ?? 0.022);
    const swayRoll = Math.sin(t * 1.55 + ph + 0.6) * (fb.swayRoll ?? 0.072);
    const swayYaw = Math.sin(t * 1.15 + ph + 1.2) * (fb.swayYaw ?? 0.058);

    const bp = fb.basePos, br = fb.baseRot;
    const ro = fb.runOffset || [0.06, -0.02, -0.18];
    const rr = fb.runRot || [0.10, 0.10, -0.06];
    const co = fb.castOffset || [-0.04, 0.06, 0.20];
    const cr = fb.castRot || [-0.12, -0.10, 0];

    weapon.position.set(
      bp[0] + swayX * (1 - fb.runW * 0.4) + ro[0] * fb.runW + co[0] * fb.castW,
      bp[1] + bob * (1 - fb.runW * 0.35) + ro[1] * fb.runW + co[1] * fb.castW,
      bp[2] + ro[2] * fb.runW + co[2] * fb.castW
    );
    weapon.rotation.set(
      br[0] + rr[0] * fb.runW + cr[0] * fb.castW,
      br[1] + swayYaw + rr[1] * fb.runW + cr[1] * fb.castW,
      br[2] + swayRoll + rr[2] * fb.runW + cr[2] * fb.castW
    );
    castGlowMul = 1 + fb.castW * 0.60;
  }

  weapon.traverse(o => {
    if (o.userData.pageFlip) {
      const pf = o.userData.pageFlip;
      const period = pf.period || 4.0;
      const dur = pf.dur || 0.70;
      const cycle = ((t + (pf.offset || 1.4)) % period + period) % period;
      if (cycle > 0.01 && cycle < dur - 0.01) {
        const u0 = cycle / dur;
        const u = u0 * u0 * (3 - 2 * u0);
        const startY = -(pf.openTilt || 0.54);
        const endY = -(Math.PI - (pf.openTilt || 0.54));
        o.visible = true;
        o.rotation.y = startY + (endY - startY) * u;
        o.scale.x = 1 - 0.14 * Math.sin(u * Math.PI);
      } else {
        o.visible = false;
      }
    }
    if (o.userData.float) {
      if (o.userData.baseY === undefined) o.userData.baseY = o.position.y;
      const ph = o.userData.phase || 0;
      const amp = o.userData.floatAmp ?? 0.036;
      o.position.y = o.userData.baseY + Math.sin(t * 2.6 + ph) * amp;
      if (!o.userData.noSpinY) o.rotation.y = t * 1.35 + ph;
    }
    if (o.userData.spin) {
      const dir = typeof o.userData.spin === 'number' ? o.userData.spin : 1;
      const ax = o.userData.spinAxis || 'z';
      if (o.userData.baseRot === undefined) o.userData.baseRot = o.rotation[ax];
      o.rotation[ax] = o.userData.baseRot + t * dir * 0.55;
    }
    if (o.userData.twinkle) tickGlint(o, t);
    if (o.userData.glowPulse && o.material && o.material.userData.em0 !== undefined) {
      o.material.emissiveIntensity = o.material.userData.em0 * (0.82 + 0.18 * Math.sin(t * 2.2 + (o.userData.phase || 0))) * castGlowMul;
    }
    if (fb && o.isMesh && o.material && o.material.transparent && o.material.blending === THREE.AdditiveBlending && o.material.opacity !== undefined) {
      if (o.userData._baseAddOp === undefined) o.userData._baseAddOp = o.material.opacity;
      o.material.opacity = Math.min(1, o.userData._baseAddOp * (1 + (castGlowMul - 1) * 0.65));
    }
    if (o.userData.pulse) {
      if (!o.userData.baseScale) o.userData.baseScale = o.scale.clone();
      const ph = o.userData.phase || 0;
      const k = 1 + Math.sin(t * 3.4 + ph) * (o.userData.pulseAmp ?? 0.11);
      o.scale.copy(o.userData.baseScale).multiplyScalar(k);
      if (o.material && o.material.transparent && o.userData.baseOp !== undefined) {
        o.material.opacity = o.userData.baseOp * (0.86 + Math.sin(t * 3.4 + ph) * 0.22);
      }
    }
  });
}

// 強化 9 段表面材質外觀（3D 武器與程式魔法書共用）：+0 灰暗 → +4～6 正常 → +7～12 光澤與虹彩水晶逐級加強
function plusGlowLevel(rarity, plus) {
  let k = 0.55 + 0.22 * rarity;
  if (plus >= 4) k += 0.15;
  if (plus >= 7) k += 0.35;
  if (plus >= 9) k += 0.2;
  if (plus >= 12) k += 0.45;
  return k;
}
let _sheenEnv = null;
export function getSheenEnv() {
  if (_sheenEnv) return _sheenEnv;
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
  const x = cv.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, '#cfe6ff'); gr.addColorStop(0.55, '#6d7a8c'); gr.addColorStop(1, '#2a2f38');
  x.fillStyle = gr; x.fillRect(0, 0, 256, 128);
  x.fillStyle = 'rgba(255,255,255,0.9)'; [30, 110, 190].forEach(px => x.fillRect(px, 10, 14, 50));
  _sheenEnv = new THREE.CanvasTexture(cv);
  _sheenEnv.mapping = THREE.EquirectangularReflectionMapping;
  _sheenEnv.colorSpace = THREE.SRGBColorSpace;
  return _sheenEnv;
}
export function applyPlusSurface(root, opts = {}, cfg = {}) {
  const rarity = Math.max(0, Math.min(3, opts.rarity ?? 0));
  const plus = Math.max(0, opts.plus ?? 0);
  // 強化外觀 9 段（與盔甲相同）：+0｜+1～3｜+4～6｜+7｜+8｜+9｜+10｜+11｜+12
  const PT = plus <= 0 ? 0 : plus <= 3 ? 1 : plus <= 6 ? 2 : Math.min(8, plus - 4);
  const brightK = [0.42, 0.68, 1.0, 1.12, 1.24, 1.34, 1.38, 1.4, 1.42][PT];
  const p6 = [0, 0.4, 1, 1, 1, 1, 1, 1, 1][PT];
  const glossK = [0, 0, 0.1, 0.35, 0.6, 0.85, 1, 1, 1][PT];
  const diaK = [0, 0, 0, 0.15, 0.3, 0.45, 0.6, 0.8, 1][PT];
  const lv = plusGlowLevel(rarity, plus) * (0.3 + 0.7 * p6) * (1 + 1.1 * diaK);
  const env = getSheenEnv();
  const is3d = !!cfg.is3d;
  root.traverse(o => {
    if (!o.isMesh || !o.material) return;
    o.frustumCulled = false;
    if (is3d) o.castShadow = true;
    if (!is3d && o.material.isMeshBasicMaterial) {
      o.material = o.material.clone();
      if (o.material.opacity !== undefined) o.material.opacity *= (0.32 + 0.68 * p6);
      return;
    }
    o.material = o.material.clone();
    if (o.material.color) o.material.color.multiplyScalar(brightK);
    if ('roughness' in o.material) {
      o.material.roughness = THREE.MathUtils.lerp(o.material.roughness ?? 0.8, 0.18 - 0.14 * diaK, glossK);
      o.material.metalness = THREE.MathUtils.lerp(o.material.metalness ?? 0, 0.75 - 0.35 * diaK, glossK);
      o.material.envMap = env;
      o.material.envMapIntensity = 0.1 + 0.25 * p6 + 2.0 * glossK + 1.6 * diaK;
    }
    // +7～+12 水晶鑽石質感：換成可帶虹彩與透亮塗層的 MeshPhysicalMaterial
    if (diaK > 0 && o.material.isMeshStandardMaterial && !o.material.isMeshPhysicalMaterial) {
      const m = o.material;
      o.material = new THREE.MeshPhysicalMaterial({
        map: m.map, normalMap: m.normalMap, emissiveMap: m.emissiveMap, emissive: m.emissive.clone(), emissiveIntensity: m.emissiveIntensity,
        color: m.color.clone(), roughness: m.roughness, metalness: m.metalness, envMap: env, envMapIntensity: m.envMapIntensity,
        flatShading: m.flatShading, depthWrite: m.depthWrite,
        clearcoat: diaK, clearcoatRoughness: 0.0, iridescence: diaK, iridescenceIOR: 1.8, iridescenceThicknessRange: [200, 700],
        transparent: m.transparent, opacity: m.opacity, side: m.side, alphaTest: m.alphaTest,
      });
      m.dispose();
    }
    if (is3d) {
      // +7～+12：沒有發光圖的部分（例如盾牌背面）也用自己的貼圖自體發亮，整件一起亮
      if (diaK > 0 && !o.material.emissiveMap && o.material.map) {
        o.material.emissiveMap = o.material.map; o.material.emissive = new THREE.Color(0xffffff);
        o.material.emissiveIntensity = 0.5 * diaK; o.material.needsUpdate = true;
      }
      if (o.material.emissiveMap) {
        o.material.emissive = new THREE.Color(0xffffff);
        o.material.emissiveIntensity = lv;
        o.material.userData.em0 = lv;
        o.userData.glowPulse = true;
        o.userData.phase = Math.random() * 6;
      }
      if (/ring/i.test(o.name)) { o.userData.spin = 1; o.userData.spinAxis = 'y'; }
    } else {
      if (o.userData.glow && o.material.emissive) {
        const baseEi = o.material.emissiveIntensity || 1.1;
        const nextEi = baseEi * (0.28 + 0.72 * p6) * (1 + 0.8 * diaK);
        o.material.emissiveIntensity = nextEi;
        o.material.userData.em0 = nextEi;
        o.userData.glowPulse = true;
        o.userData.phase = Math.random() * 6;
      } else if (diaK > 0 && o.material.emissive && o.material.color) {
        o.material.emissive.lerp(o.material.color, 0.80);
        o.material.emissiveIntensity = Math.max(o.material.emissiveIntensity || 0, 0.26 * diaK);
      } else if (PT <= 1 && o.material.emissive) {
        o.material.emissiveIntensity = (o.material.emissiveIntensity || 0) * p6;
      }
    }
  });
  // （使用者決定：不要在裝備旁邊一閃一閃的星光，所以不加 glint）
  return root;
}

// 稀有度與強化發光套用（rarity: 0～3, plus: 強化值）
export function applyEnhancements(group, opts = {}, meta = {}) {
  const rarity = Math.max(0, Math.min(3, opts.rarity ?? 0));
  const plus = Math.max(0, opts.plus ?? 0);
  const focusY = meta.focusY ?? 0.6;
  const focusZ = meta.focusZ ?? 0;
  const haloR = meta.haloR ?? 0.38;
  const spreadY = meta.spreadY ?? 0.55;
  const spreadR = meta.spreadR ?? 0.28;

  const rHex = RARITY_COL[rarity];
  if (rarity > 0 || plus >= 4) {
    const rCol = rHex ? new THREE.Color(rHex) : null;
    group.traverse(o => {
      if (!o.isMesh || !o.userData.glow || !o.material || !o.material.emissive) return;
      if (rCol) o.material.emissive.lerp(rCol, rarity === 3 ? 0.28 : 0.18);
      if (plus >= 4) {
        const boost = plus >= 12 ? 0.55 : plus >= 9 ? 0.40 : plus >= 7 ? 0.25 : 0.15;
        o.material.emissiveIntensity = (o.material.emissiveIntensity || 0.9) + boost;
      }
      if (o.material.userData && o.material.userData.em0 !== undefined) {
        o.material.userData.em0 = o.material.emissiveIntensity;
      }
    });
  }

  if (rarity >= 3) {
    const halo = new THREE.Group();
    halo.name = 'rarityHalo';
    halo.position.set(0, focusY, focusZ);
    const r1 = place(new THREE.TorusGeometry(haloR, 0.018, 4, 16), addGlowShellMat('#ffd254', 0.68), halo, 0, 0, 0, 0.45, 0.35, 0.25);
    r1.userData.glow = true;
    const r2 = place(new THREE.TorusGeometry(haloR * 1.16, 0.012, 4, 14), addGlowShellMat('#fff4b8', 0.46), halo, 0, 0, 0, -0.55, 0.2, -0.3);
    r2.userData.glow = true;
    group.add(halo);
  }

  if (plus >= 9) {
    const pts = new THREE.Group();
    pts.name = 'plusParticles';
    const pCol = rHex || (plus >= 12 ? '#ffe066' : '#7ef4ff');
    const pMat = addGlowShellMat(pCol, 0.9);
    const pGeo = new THREE.OctahedronGeometry(plus >= 12 ? 0.048 : 0.038, 0);
    const n = plus >= 12 ? 8 : 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.35;
      const py = focusY + ((i % 3) - 1) * spreadY * 0.55;
      const rr = spreadR * (0.85 + (i % 2) * 0.32);
      const m = place(pGeo, pMat, pts, Math.cos(a) * rr, py, focusZ + Math.sin(a) * rr * 0.75);
      m.scale.set(0.75, 1.35, 0.75);
      m.userData.glow = true;
    }
    group.add(pts);
  }

  group.userData.opts = { rarity, plus };
  return group;
}

// =========================================================================
// 一、劍士劍：buildSword(ch, opts)  (ch = 1..5)
// 原點在握把中心 (0,0,0)，劍身沿 +Y，寬面朝 ±Z
// 總長：Ch1 ~2.04 / Ch2 ~2.22 / Ch3 ~2.40 / Ch4 ~2.60 / Ch5 ~2.84
// =========================================================================
export function buildSword(ch = 1, opts = {}) {
  const c = Math.max(1, Math.min(5, Math.round(ch)));
  const g = new THREE.Group();
  g.name = `CustomSword_Ch${c}`;

  if (c === 1) {
    // ---------- 第 1 章 微光草原｜微光嫩葉劍（銳利雙層翠刃＋耀眼金脈＋張揚翼葉護手） ----------
    const mGrip = stdMat('#5E3822', { r: 0.72, m: 0.1 });
    const mGold = stdMat('#F4C348', { r: 0.25, m: 0.68 });
    const mSteel = stdMat('#D8ECE8', { r: 0.22, m: 0.65 });
    const mSteelDk = stdMat('#557D78', { r: 0.32, m: 0.55 });
    const mEdge = glowMat('#3CE86A', '#22D458', 0.85, { r: 0.22, m: 0.22 });
    const mLeaf = stdMat('#2EC95D', { r: 0.35, m: 0.18, em: '#156A32', ei: 0.32 });
    const mGlow = glowMat('#FFF68A', '#FFD830', 1.75);

    // 握柄＋金絲環＋尖晶配重
    place(new THREE.CylinderGeometry(0.050, 0.056, 0.34, 6), mGrip, g, 0, -0.02, 0);
    for (let i = 0; i < 3; i++) {
      place(new THREE.TorusGeometry(0.058, 0.012, 4, 8), mGold, g, 0, -0.11 + i * 0.09, 0, Math.PI / 2, 0, 0.2);
    }
    place(new THREE.CylinderGeometry(0.082, 0.062, 0.05, 6), mGold, g, 0, -0.21, 0);
    place(new THREE.ConeGeometry(0.085, 0.18, 5), mGold, g, 0, -0.31, 0, Math.PI, 0, 0);
    place(new THREE.OctahedronGeometry(0.055, 0), mGlow, g, 0, -0.38, 0, 0, 0, 0, true).scale.set(0.85, 1.35, 0.85);

    // 誇張銳利翼葉護手＋大金框發光核心
    place(extrude([[0, 0.20], [0.16, 0], [0, -0.16], [-0.16, 0]], 0.10, 0.014, 0.016), mGold, g, 0, 0.21, 0);
    place(new THREE.OctahedronGeometry(0.105, 0), mGlow, g, 0, 0.21, 0, 0, 0, 0, true).scale.set(0.95, 1.15, 0.95);
    place(new THREE.OctahedronGeometry(0.14, 0), addGlowShellMat('#FFE850', 0.42), g, 0, 0.21, 0);

    const sharpLeaf = extrude([[0, -0.04], [0.22, 0.02], [0.46, 0.16], [0.28, -0.06], [0.06, -0.09]], 0.032, 0.008, 0.01);
    const subLeaf = extrude([[0, -0.03], [0.18, -0.05], [0.34, -0.15], [0.16, -0.12]], 0.028, 0.007, 0.008);
    [-1, 1].forEach(sd => {
      const l1 = place(sharpLeaf, mLeaf, g, sd * 0.08, 0.22, 0, 0, 0, sd * 0.18);
      l1.scale.x = sd;
      const trim = place(sharpLeaf, mGold, g, sd * 0.07, 0.20, 0, 0, 0, sd * 0.10);
      trim.scale.set(sd * 0.78, 0.72, 1.25);
      const l2 = place(subLeaf, mLeaf, g, sd * 0.08, 0.16, 0, 0, 0, 0);
      l2.scale.x = sd;
    });

    // 雙層銳利切角劍身（發光翠綠能量外刃＋銀鋼厚實中層＋深綠血槽＋耀眼金脈）
    const outerBlade = extrude([
      [-0.14, 0.26], [-0.24, 0.56], [-0.21, 0.68], [-0.27, 1.14], [-0.18, 1.44], [0, 1.68],
      [0.18, 1.44], [0.27, 1.14], [0.21, 0.68], [0.24, 0.56], [0.14, 0.26],
    ], 0.044, 0.015, 0.022);
    place(outerBlade, mEdge, g, 0, 0, 0, 0, 0, 0, true);

    const innerBlade = extrude([
      [-0.10, 0.28], [-0.17, 0.58], [-0.19, 1.12], [-0.11, 1.38], [0, 1.56],
      [0.11, 1.38], [0.19, 1.12], [0.17, 0.58], [0.10, 0.28],
    ], 0.074, 0.014, 0.024);
    place(innerBlade, mSteel, g, 0, 0, 0);

    // 深色立體劍脊凹槽
    place(new THREE.BoxGeometry(0.085, 0.96, 0.116), mSteelDk, g, 0, 0.84, 0);

    // 發光分支黃金能量葉脈＋外光暈
    place(new THREE.BoxGeometry(0.038, 0.90, 0.132), mGlow, g, 0, 0.84, 0, 0, 0, 0, true);
    place(new THREE.OctahedronGeometry(0.068, 0), mGlow, g, 0, 1.30, 0, 0, 0, 0, true).scale.set(0.85, 1.5, 1.35);
    place(new THREE.OctahedronGeometry(0.056, 0), mGlow, g, 0, 0.40, 0, 0, 0, 0, true).scale.set(0.9, 1.3, 1.3);
    [0.64, 0.96].forEach(vy => {
      [-1, 1].forEach(sd => {
        place(new THREE.BoxGeometry(0.028, 0.20, 0.130), mGlow, g, sd * 0.065, vy + 0.06, 0, 0, 0, -sd * 0.62, true);
      });
    });

    // 浮動金綠光點
    addFloatingShards(g, [
      [-0.31, 1.05, 0.06, 0.032, 1.6, 0.2],
      [0.30, 1.36, -0.05, 0.028, 1.7, 1.8],
      [-0.22, 1.56, 0.04, 0.024, 1.5, 3.4],
    ], mGlow, '#FFE866');

    return applyEnhancements(g, opts, { focusY: 0.96, haloR: 0.38, spreadY: 0.56, spreadR: 0.28 });
  }

  if (c === 2) {
    // ---------- 第 2 章 糖霜森林｜暗紫霓虹晶刃劍（酷炫暗紫黑鐵＋霓虹粉晶鋸齒刃＋電光薄荷能量脈） ----------
    const mObs = stdMat('#2B1D56', { r: 0.30, m: 0.62, em: '#160B38', ei: 0.25 });
    const mIndigo = stdMat('#4A3694', { r: 0.26, m: 0.58, em: '#261860', ei: 0.22 });
    const mSilver = stdMat('#B8C4F0', { r: 0.24, m: 0.70 });
    const mNeonPink = glowMat('#FF38B8', '#FF1898', 1.25, { r: 0.18, m: 0.15 });
    const mHotCore = glowMat('#FFE0F8', '#FF40C0', 1.85);
    const mMint = glowMat('#40FFE2', '#18F0D0', 1.65);

    // 暗紫纏銀握柄＋霓虹粉晶尖尾
    place(new THREE.CylinderGeometry(0.052, 0.058, 0.36, 6), mObs, g, 0, -0.02, 0);
    for (let i = 0; i < 4; i++) {
      place(new THREE.TorusGeometry(0.060, 0.011, 4, 8), i % 2 === 0 ? mNeonPink : mSilver, g, 0, -0.14 + i * 0.085, 0, Math.PI / 2, 0, 0.25, i % 2 === 0);
    }
    place(new THREE.CylinderGeometry(0.085, 0.065, 0.05, 6), mSilver, g, 0, -0.22, 0);
    place(new THREE.OctahedronGeometry(0.105, 0), mNeonPink, g, 0, -0.33, 0, 0, 0.4, 0, true).scale.set(0.85, 1.25, 0.85);

    // 誇張銳利暗紫翼刃護手＋雙側稜角霓虹晶刺（告別粉嫩可愛風！）
    const guardWing = extrude([
      [0, -0.10], [0.22, -0.12], [0.46, 0.02], [0.54, 0.20], [0.38, 0.14],
      [0.24, 0.10], [0.10, 0.12], [0, 0.10],
    ], 0.066, 0.012, 0.016);
    const neonTrim = extrude([
      [0.08, -0.04], [0.26, -0.04], [0.48, 0.12], [0.36, 0.04], [0.12, 0.02],
    ], 0.082, 0.006, 0.008);
    [-1, 1].forEach(sd => {
      const w = place(guardWing, mObs, g, 0, 0.24, 0);
      w.scale.x = sd;
      const t = place(neonTrim, mNeonPink, g, 0, 0.24, 0, 0, 0, 0, true);
      t.scale.x = sd;
      // 護手上側尖銳霓虹晶柱（取代可愛小圓菇）
      makeCrystalPillar(0.055, 0.24, mNeonPink, g, sd * 0.28, 0.30, 0, 0, 0, -sd * 0.42, true);
      makeCrystalPillar(0.036, 0.16, mMint, g, sd * 0.36, 0.22, 0.01, 0, 0, -sd * 1.15, true);
    });

    // 中央銀框＋巨型發光霓虹粉晶核＋外光暈
    place(extrude([[0, 0.22], [0.16, 0], [0, -0.18], [-0.16, 0]], 0.10, 0.014, 0.016), mSilver, g, 0, 0.25, 0);
    place(new THREE.OctahedronGeometry(0.115, 0), mHotCore, g, 0, 0.25, 0, 0, 0, 0, true).scale.set(0.88, 1.38, 0.96);
    place(new THREE.OctahedronGeometry(0.155, 0), addGlowShellMat('#FF30B0', 0.44), g, 0, 0.25, 0).scale.set(0.95, 1.42, 1.0);

    // 雙層鋸齒稜角劍身：霓虹粉晶外刃＋深靛紫裝甲中脊＋電光薄荷中央裂紋
    const pinkBlade = extrude([
      [-0.14, 0.34], [-0.25, 0.58], [-0.20, 0.72], [-0.28, 1.12], [-0.22, 1.24],
      [-0.27, 1.48], [-0.16, 1.66], [0, 1.84],
      [0.16, 1.66], [0.27, 1.48], [0.22, 1.24], [0.28, 1.12], [0.20, 0.72], [0.25, 0.58], [0.14, 0.34],
    ], 0.048, 0.015, 0.022);
    place(pinkBlade, mNeonPink, g, 0, 0, 0, 0, 0, 0, true);

    const coreBlade = extrude([
      [-0.095, 0.36], [-0.145, 0.72], [-0.16, 1.34], [-0.08, 1.56], [0, 1.69],
      [0.08, 1.56], [0.16, 1.34], [0.145, 0.72], [0.095, 0.36],
    ], 0.088, 0.014, 0.026);
    place(coreBlade, mIndigo, g, 0, 0, 0);

    // 電光薄荷中央能量裂脈
    place(new THREE.BoxGeometry(0.036, 1.06, 0.136), mMint, g, 0, 0.98, 0, 0, 0, 0, true);
    place(new THREE.OctahedronGeometry(0.062, 0), mHotCore, g, 0, 1.52, 0, 0, 0, 0, true).scale.set(0.75, 1.55, 1.3);

    // 浮動霓虹碎晶
    addFloatingShards(g, [
      [-0.34, 0.92, 0.06, 0.038, 1.7, 0.0],
      [0.34, 1.26, -0.05, 0.034, 1.7, 1.6],
      [-0.24, 1.64, 0.05, 0.030, 1.8, 3.1],
      [0.24, 0.64, 0.06, 0.028, 1.5, 4.7],
    ], mMint, '#FF38B8');

    return applyEnhancements(g, opts, { focusY: 1.06, haloR: 0.40, spreadY: 0.62, spreadR: 0.30 });
  }

  if (c === 3) {
    // ---------- 第 3 章 晶鹽沙海｜晶鹽烈日大劍（厚重鋸齒赤銅雙刃＋熾熱鹽晶熔核＋六芒烈日護手） ----------
    const mCopper = stdMat('#C96836', { r: 0.34, m: 0.56 });
    const mGold = stdMat('#F8BF48', { r: 0.25, m: 0.68 });
    const mDarkC = stdMat('#64301D', { r: 0.5, m: 0.35 });
    const mSalt = glowMat('#FFF2DF', '#FFCA72', 1.15, { r: 0.16, m: 0.08, op: 0.92 });
    const mSolar = glowMat('#FFE4A8', '#FFA828', 1.80);

    // 棕銅纏柄＋太陽鹽晶配重
    place(new THREE.CylinderGeometry(0.056, 0.062, 0.36, 6), mDarkC, g, 0, -0.02, 0);
    for (let i = 0; i < 4; i++) {
      place(new THREE.TorusGeometry(0.065, 0.012, 4, 8), mGold, g, 0, -0.14 + i * 0.085, 0, Math.PI / 2, 0, 0.18);
    }
    place(new THREE.CylinderGeometry(0.09, 0.072, 0.055, 6), mGold, g, 0, -0.22, 0);
    place(new THREE.OctahedronGeometry(0.11, 0), mSolar, g, 0, -0.34, 0, 0, 0.3, 0, true).scale.set(0.88, 1.25, 0.88);

    // 更誇張的烈日六芒刀片護手＋熾熱太陽核心
    const rayGeo = extrude([[0, -0.048], [0.44, -0.024], [0.54, 0], [0.44, 0.032], [0, 0.048]], 0.048, 0.008, 0.01);
    [-1, 1].forEach(sd => {
      [0.64, 0.08, -0.44].forEach((ang, idx) => {
        const ray = place(rayGeo, idx === 1 ? mGold : mCopper, g, sd * 0.08, 0.25, 0, 0, sd < 0 ? Math.PI : 0, sd * ang);
        ray.scale.set(idx === 1 ? 1.16 : 0.94, 1, 1);
      });
    });
    place(extrude([[0, 0.26], [0.20, 0], [0, -0.24], [-0.20, 0]], 0.105, 0.016, 0.018), mGold, g, 0, 0.27, 0);
    place(new THREE.OctahedronGeometry(0.125, 0), mSolar, g, 0, 0.27, 0, 0, 0, 0, true).scale.set(0.95, 1.38, 0.96);
    place(new THREE.OctahedronGeometry(0.165, 0), addGlowShellMat('#FFB438', 0.42), g, 0, 0.27, 0).scale.set(1.0, 1.4, 1.0);

    // 霸氣雙側缺口巨刃＋黃金內稜邊
    [-1, 1].forEach(sd => {
      const sideBlade = extrude([
        [0.08, 0.38], [0.26, 0.48], [0.28, 0.82], [0.21, 0.90], [0.31, 1.12],
        [0.25, 1.30], [0.33, 1.54], [0.18, 1.84], [0, 2.00], [0, 1.72],
        [0.12, 1.52], [0.10, 1.10], [0.12, 0.70], [0.06, 0.44],
      ], 0.068, 0.016, 0.022);
      place(sideBlade, mCopper, g, 0, 0, 0).scale.x = sd;

      const trim = extrude([
        [0.10, 0.44], [0.16, 0.70], [0.15, 1.18], [0.18, 1.52], [0, 1.86],
        [0, 1.70], [0.11, 1.48], [0.09, 1.08], [0.11, 0.70], [0.07, 0.46],
      ], 0.088, 0.008, 0.012);
      place(trim, mGold, g, 0, 0, 0).scale.x = sd;
    });

    // 中央熾熱烈日鹽晶核心柱＋外光暈
    [
      [0, 0.62, 0.105, 0.44, 0.06, mSolar],
      [-0.02, 0.98, 0.12, 0.50, -0.07, mSalt],
      [0.02, 1.34, 0.11, 0.46, 0.05, mSolar],
      [0, 1.64, 0.088, 0.36, 0, mSalt],
    ].forEach(([x, y, r, h, rz, mat]) => {
      place(new THREE.OctahedronGeometry(r, 0), mat, g, x, y, 0, 0, 0.35, rz, true).scale.set(1.0, h / (r * 2), 0.78);
    });
    place(new THREE.OctahedronGeometry(0.14, 0), addGlowShellMat('#FFBE50', 0.30), g, 0, 1.16, 0).scale.set(1.1, 3.6, 0.9);

    addFloatingShards(g, [
      [-0.36, 1.08, 0.06, 0.038, 1.7, 0.3],
      [0.37, 1.42, -0.05, 0.036, 1.6, 2.0],
      [-0.25, 1.78, 0.05, 0.032, 1.8, 3.8],
    ], mSolar, '#FFD070');

    return applyEnhancements(g, opts, { focusY: 1.15, haloR: 0.44, spreadY: 0.68, spreadR: 0.32 });
  }

  if (c === 4) {
    // ---------- 第 4 章 雪絨高地｜寒霜暖燈巨劍（極鋒鋸齒冰晶雙刃＋符文寒鋼骨＋炙熱火爐核心） ----------
    const mSteel = stdMat('#2B4680', { r: 0.28, m: 0.66, em: '#14244C', ei: 0.26 });
    const mSteelLt = stdMat('#7CA6E8', { r: 0.24, m: 0.6 });
    const mIce = glowMat('#5AE0FF', '#28C2FF', 0.92, { r: 0.14, m: 0.18, op: 0.92 });
    const mFrost = glowMat('#ECFCFF', '#78F0FF', 1.15, { r: 0.16, m: 0.12 });
    const mGold = stdMat('#EEB244', { r: 0.26, m: 0.68 });
    const mLantern = glowMat('#FFCC60', '#FF7E08', 2.05);

    // 寒鋼握柄＋冰晶尖尾
    place(new THREE.CylinderGeometry(0.058, 0.064, 0.38, 6), mSteel, g, 0, -0.02, 0);
    for (let i = 0; i < 4; i++) {
      place(new THREE.TorusGeometry(0.066, 0.011, 4, 8), mSteelLt, g, 0, -0.15 + i * 0.085, 0, Math.PI / 2, 0, 0.15);
    }
    place(new THREE.CylinderGeometry(0.095, 0.072, 0.06, 6), mGold, g, 0, -0.24, 0);
    place(new THREE.ConeGeometry(0.10, 0.20, 5), mIce, g, 0, -0.36, 0, Math.PI, 0, 0, true);

    // 更誇張的寒鋼冰翼護手＋高對比炙熱火爐核心
    [-1, 1].forEach(sd => {
      const wing = extrude([[0.05, -0.08], [0.28, -0.11], [0.54, 0.08], [0.38, 0.18], [0.08, 0.09]], 0.072, 0.012, 0.014);
      place(wing, mSteel, g, 0, 0.26, 0).scale.x = sd;
      makeCrystalPillar(0.078, 0.38, mIce, g, sd * 0.24, 0.26, 0, 0, 0, -sd * 1.10, true);
      makeCrystalPillar(0.058, 0.26, mFrost, g, sd * 0.16, 0.15, 0, 0, 0, -sd * 2.15, true);
    });
    place(extrude([[0, 0.26], [0.21, 0], [0, -0.24], [-0.21, 0]], 0.11, 0.015, 0.018), mGold, g, 0, 0.29, 0);
    place(new THREE.OctahedronGeometry(0.125, 0), mLantern, g, 0, 0.29, 0, 0, 0, 0, true).scale.set(0.95, 1.38, 1.08);
    place(new THREE.OctahedronGeometry(0.175, 0), addGlowShellMat('#FFA020', 0.48), g, 0, 0.29, 0).scale.set(1.05, 1.42, 1.15);

    // 寒鋼中脊＋亮霜能量中線
    const spine = extrude([
      [-0.095, 0.40], [-0.125, 0.94], [-0.14, 1.54], [-0.075, 1.80], [0, 2.00],
      [0.075, 1.80], [0.14, 1.54], [0.125, 0.94], [0.095, 0.40],
    ], 0.086, 0.016, 0.028);
    place(spine, mSteel, g, 0, 0, 0);
    place(new THREE.BoxGeometry(0.036, 1.38, 0.138), mFrost, g, 0, 1.15, 0, 0, 0, 0, true);

    // 不對稱狂野鋸齒冰晶巨刃
    const iceBladeL = extrude([
      [-0.08, 0.44], [-0.30, 0.58], [-0.20, 0.74], [-0.35, 1.04], [-0.22, 1.22],
      [-0.34, 1.48], [-0.22, 1.70], [-0.29, 1.88], [0, 2.18], [0, 1.86], [-0.09, 1.44], [-0.09, 0.78],
    ], 0.056, 0.014, 0.022);
    place(iceBladeL, mIce, g, 0, 0, 0, 0, 0, 0, true);

    const iceBladeR = extrude([
      [0.08, 0.44], [0.32, 0.64], [0.21, 0.86], [0.36, 1.16], [0.22, 1.36],
      [0.34, 1.62], [0.22, 1.84], [0, 2.18], [0, 1.86], [0.09, 1.44], [0.09, 0.78],
    ], 0.056, 0.014, 0.022);
    place(iceBladeR, mIce, g, 0, 0, 0, 0, 0, 0, true);

    // 立體冰棱切面
    makeCrystalPillar(0.082, 0.48, mFrost, g, 0, 1.72, 0, 0, 0, 0, true);
    makeCrystalPillar(0.056, 0.32, mFrost, g, -0.19, 1.18, 0.02, 0, 0, 0.30, true);
    makeCrystalPillar(0.056, 0.34, mFrost, g, 0.20, 1.38, -0.02, 0, 0, -0.28, true);

    addFloatingShards(g, [
      [-0.38, 1.24, 0.06, 0.036, 2.1, 0.1],
      [0.39, 1.52, -0.05, 0.036, 2.1, 1.9],
      [-0.24, 1.96, 0.04, 0.030, 2.0, 3.5],
      [0.24, 0.88, 0.06, 0.030, 1.9, 5.1],
    ], mFrost, '#48DCFF');

    return applyEnhancements(g, opts, { focusY: 1.26, haloR: 0.48, spreadY: 0.74, spreadR: 0.34 });
  }

  // ---------- 第 5 章 星塵要塞｜星塵青焰聖劍（傳說級分叉黑曜巨刃＋狂湧青焰＋雙金星環＋4 羽金翼） ----------
  const mObs = stdMat('#4D3686', { r: 0.28, m: 0.56, em: '#261458', ei: 0.34 });
  const mObsDk = stdMat('#2D1E58', { r: 0.36, m: 0.48, em: '#160C36', ei: 0.24 });
  const mGold = stdMat('#FBD052', { r: 0.22, m: 0.74 });
  const mGoldLt = stdMat('#FFE88A', { r: 0.22, m: 0.72, em: '#C49018', ei: 0.25 });
  const mCyan = glowMat('#38F4FF', '#20ECFF', 1.85);
  const mCore = glowMat('#F2FFFF', '#7CFFFF', 2.20);
  const mRing = glowMat('#FFE47A', '#FFC430', 1.55);

  // 紫金纏柄＋青光四角星配重
  place(new THREE.CylinderGeometry(0.06, 0.064, 0.40, 6), mObsDk, g, 0, -0.02, 0);
  for (let i = 0; i < 4; i++) {
    place(new THREE.TorusGeometry(0.067, 0.013, 4, 8), mGold, g, 0, -0.15 + i * 0.09, 0, Math.PI / 2, 0, 0.24);
  }
  place(extrude(starPts(4, 0.18, 0.06), 0.05, 0.008, 0.01), mGold, g, 0, -0.35, 0);
  place(extrude(starPts(4, 0.125, 0.04), 0.078, 0.006, 0.008), mCyan, g, 0, -0.35, 0, 0, 0, 0, true);

  // 超霸氣 4 羽黃金大翼護手＋青光星核＋雙斜向旋轉金色星環
  makeWing(g, 1, mGold, mGoldLt, { x: 0.12, y: 0.31, scale: 1.28, feathers: 4, spread: 0.23, tilt: 0.58 });
  makeWing(g, -1, mGold, mGoldLt, { x: 0.12, y: 0.31, scale: 1.28, feathers: 4, spread: 0.23, tilt: 0.58 });
  place(extrude(starPts(4, 0.28, 0.10), 0.095, 0.012, 0.016), mGold, g, 0, 0.31, 0);
  place(extrude(starPts(4, 0.21, 0.062), 0.128, 0.008, 0.012), mCore, g, 0, 0.31, 0, 0, 0, 0, true);
  place(new THREE.OctahedronGeometry(0.18, 0), addGlowShellMat('#40F4FF', 0.44), g, 0, 0.31, 0);

  const ring1 = place(new THREE.TorusGeometry(0.42, 0.024, 5, 18), mRing, g, 0, 0.32, 0, 1.05, 0.25, 0.45, true);
  ring1.scale.set(1.26, 0.88, 1);
  ring1.userData.spin = 1;
  const ring2 = place(new THREE.TorusGeometry(0.32, 0.014, 4, 16), addGlowShellMat('#5CF6FF', 0.65), g, 0, 0.32, 0, -0.85, 0.35, -0.4);
  ring2.userData.spin = -1.4;

  // 分離雙翼戰損黑曜巨刃＋內側發光青線
  [-1, 1].forEach(sd => {
    const prong = extrude([
      [0.09, 0.46], [0.29, 0.62], [0.23, 0.80], [0.32, 1.16], [0.25, 1.28],
      [0.36, 1.68], [0.28, 1.96], [0.16, 2.10], [0.08, 1.78], [0.12, 1.34],
      [0.09, 0.90], [0.12, 0.64],
    ], 0.074, 0.016, 0.024);
    place(prong, mObs, g, 0, 0, 0).scale.x = sd;

    const inner = extrude([
      [0.14, 0.60], [0.25, 0.88], [0.28, 1.54], [0.18, 1.92], [0.12, 1.60], [0.13, 0.94],
    ], 0.10, 0.01, 0.014);
    place(inner, mObsDk, g, 0, 0, 0).scale.x = sd;

    // 內緣青光能量線
    place(new THREE.BoxGeometry(0.022, 1.06, 0.092), mCyan, g, sd * 0.115, 1.24, 0, 0, 0, -sd * 0.02, true);
  });

  // 爐口金框
  place(extrude([[0, 0.92], [0.17, 0.66], [0, 0.46], [-0.17, 0.66]], 0.092, 0.012, 0.014), mGold, g, 0, 0, 0);

  // 中空裂縫狂湧的多層白青能量火焰＋外光暈
  place(new THREE.ConeGeometry(0.12, 0.66, 5), mCore, g, 0, 0.86, 0, 0, 0.4, 0.08, true).scale.set(0.92, 1, 0.68);
  place(new THREE.ConeGeometry(0.10, 0.78, 5), mCyan, g, -0.02, 1.24, 0, 0, 0.2, -0.10, true).scale.set(0.86, 1, 0.65);
  place(new THREE.ConeGeometry(0.08, 0.62, 5), mCore, g, 0.03, 1.58, 0, 0, 0.8, 0.12, true).scale.set(0.80, 1, 0.62);
  place(new THREE.OctahedronGeometry(0.15, 0), addGlowShellMat('#40F2FF', 0.34), g, 0, 1.24, 0).scale.set(0.95, 3.8, 0.85);

  // 劍尖上方懸浮星鑽＋雙光暈
  const floatTip = place(new THREE.OctahedronGeometry(0.13, 0), mCore, g, 0, 2.22, 0, 0, Math.PI / 4, 0, true);
  floatTip.scale.set(0.78, 1.55, 0.78);
  floatTip.userData.float = true;
  floatTip.userData.baseY = 2.22;
  const tipHalo = place(new THREE.OctahedronGeometry(0.175, 0), addGlowShellMat('#40F4FF', 0.42), g, 0, 2.22, 0);
  tipHalo.scale.set(0.88, 1.62, 0.88);
  tipHalo.userData.float = true;
  tipHalo.userData.baseY = 2.22;

  addFloatingShards(g, [
    [-0.36, 1.38, 0.08, 0.042, 1.8, 0.0],
    [0.38, 1.66, -0.07, 0.040, 1.8, 1.4],
    [-0.28, 2.02, 0.06, 0.034, 1.6, 2.8],
    [0.30, 0.96, 0.08, 0.032, 1.6, 4.2],
  ], mRing, '#40F4FF');

  return applyEnhancements(g, opts, { focusY: 1.38, haloR: 0.54, spreadY: 0.86, spreadR: 0.36 });
}

// =========================================================================
// 二、劍士盾牌：buildShield(ch, opts)  (ch = 1..5)
// 原點在臂扣中心 (0,0,0)，正面朝 +Z，背面握柄在 z ≈ 0
// =========================================================================
function addShieldBackHandle(g, mat) {
  place(new THREE.BoxGeometry(0.065, 0.26, 0.045), mat, g, 0, 0, 0);
  place(new THREE.BoxGeometry(0.055, 0.04, 0.10), mat, g, 0, 0.11, 0.04);
  place(new THREE.BoxGeometry(0.055, 0.04, 0.10), mat, g, 0, -0.11, 0.04);
}

export function buildShield(ch = 1, opts = {}) {
  const c = Math.max(1, Math.min(5, Math.round(ch)));
  const g = new THREE.Group();
  g.name = `CustomShield_Ch${c}`;

  if (c === 1) {
    // ---------- 第 1 章 微光草原｜草原花冠盾（銳利菱角鳶盾＋張揚翼葉＋發光黃金四葉核心） ----------
    const mFace = stdMat('#3FA852', { r: 0.38, m: 0.22, em: '#164A22', ei: 0.2 });
    const mGold = stdMat('#F2BE46', { r: 0.26, m: 0.68 });
    const mLeaf = stdMat('#34D664', { r: 0.35, m: 0.15, em: '#187A36', ei: 0.32 });
    const mLeafDk = stdMat('#219648', { r: 0.42, m: 0.15 });
    const mGlow = glowMat('#FFF68A', '#FFD838', 1.75);

    addShieldBackHandle(g, stdMat('#5E3A22', { r: 0.72, m: 0.1 }));

    // 更尖銳有稜角的厚金框＋翠綠盾面＋發光內邊框
    const rim = extrude([
      [0, 0.58], [0.44, 0.40], [0.44, -0.06], [0.29, -0.40], [0, -0.62],
      [-0.29, -0.40], [-0.44, -0.06], [-0.44, 0.40],
    ], 0.095, 0.022, 0.024);
    place(rim, mGold, g, 0, 0, 0.11);

    const face = extrude([
      [0, 0.47], [0.34, 0.32], [0.35, -0.06], [0.22, -0.34], [0, -0.51],
      [-0.22, -0.34], [-0.35, -0.06], [-0.34, 0.32],
    ], 0.06, 0.014, 0.016);
    place(face, mFace, g, 0, 0, 0.155);

    // 頂尖與底尖金飾尖角
    place(new THREE.OctahedronGeometry(0.062, 0), mGlow, g, 0, 0.54, 0.19, 0, 0, 0, true).scale.set(0.85, 1.3, 0.6);
    place(new THREE.OctahedronGeometry(0.056, 0), mGlow, g, 0, -0.58, 0.19, 0, 0, 0, true).scale.set(0.85, 1.3, 0.6);

    // 雙側銳利上揚羽葉冠飾
    const sharpLeaf = extrude([[0, -0.03], [0.20, 0.04], [0.42, 0.15], [0.22, -0.06]], 0.034, 0.008, 0.01);
    [-1, 1].forEach(sd => {
      const l1 = place(sharpLeaf, mLeaf, g, sd * 0.22, 0.34, 0.18, 0, 0, sd * 0.52);
      l1.scale.x = sd;
      const l2 = place(sharpLeaf, mLeafDk, g, sd * 0.30, 0.23, 0.16, 0, 0, sd * 0.12);
      l2.scale.set(sd * 0.82, 0.85, 0.9);
    });

    // 中央浮雕立體黃金四葉徽章＋熾亮花芯＋光暈
    const petalGeo = extrude([
      [0, 0], [0.10, 0.07], [0.15, 0.20], [0.05, 0.28], [0, 0.22],
      [-0.05, 0.28], [-0.15, 0.20], [-0.10, 0.07],
    ], 0.052, 0.012, 0.014);
    for (let i = 0; i < 4; i++) {
      place(petalGeo, mGold, g, 0, 0.02, 0.205, 0, 0, i * Math.PI / 2 + Math.PI / 4);
    }
    place(new THREE.BoxGeometry(0.044, 0.24, 0.044), mGold, g, -0.03, -0.20, 0.20, 0, 0, -0.22);
    place(new THREE.IcosahedronGeometry(0.115, 0), mGlow, g, 0, 0.02, 0.25, 0, 0, 0, true).scale.set(1, 1, 0.72);
    place(new THREE.IcosahedronGeometry(0.16, 0), addGlowShellMat('#FFE850', 0.42), g, 0, 0.02, 0.26).scale.set(1, 1, 0.7);

    addFloatingShards(g, [
      [-0.46, 0.44, 0.22, 0.030, 1.5, 0.4],
      [0.46, 0.42, 0.22, 0.030, 1.5, 2.2],
    ], mGlow, '#FFE850');

    return applyEnhancements(g, opts, { focusY: 0.02, focusZ: 0.22, haloR: 0.48, spreadY: 0.44, spreadR: 0.46 });
  }

  if (c === 2) {
    // ---------- 第 2 章 糖霜森林｜霓虹糖晶盾（深紫黑鐵＋盾頂糖晶尖刺冠＋螺旋糖晶藤蔓＋中央霓虹粉 8 芒星＋電光薄荷晶鉚） ----------
    const mRim = stdMat('#271958', { r: 0.28, m: 0.64, em: '#140A38', ei: 0.28 });
    const mFace = stdMat('#422E86', { r: 0.32, m: 0.44, em: '#221456', ei: 0.28 });
    const mVineDk = stdMat('#442288', { r: 0.22, m: 0.58, em: '#261062', ei: 0.36 });
    const mSilver = stdMat('#C6D0FF', { r: 0.22, m: 0.74 });
    const mMint = glowMat('#3CFFE4', '#14F2D4', 1.65);
    const mStar = glowMat('#FF30B2', '#FF1294', 1.70);
    const mPinkShell = glowMat('#FF66CC', '#FF22A6', 1.35, { r: 0.10, m: 0.10, op: 0.50 });
    const mCore = glowMat('#FFF2FE', '#FF4AC6', 2.15);

    addShieldBackHandle(g, mRim);

    // 尖銳多面切角暗紫重甲盾框（呼應第 2 章霓虹糖晶魔杖暗紫稜角風格）
    const rim = extrude([
      [0, 0.56], [0.47, 0.38], [0.50, -0.16], [0.32, -0.46], [0, -0.66],
      [-0.32, -0.46], [-0.50, -0.16], [-0.47, 0.38],
    ], 0.10, 0.022, 0.024);
    place(rim, mRim, g, 0, -0.02, 0.11);

    const face = extrude([
      [0, 0.45], [0.36, 0.29], [0.39, -0.14], [0.23, -0.37], [0, -0.53],
      [-0.23, -0.37], [-0.39, -0.14], [-0.36, 0.29],
    ], 0.06, 0.012, 0.014);
    place(face, mFace, g, 0, -0.02, 0.155);

    // 盾頂銀紫銳利冠座＋對稱暗紫晶刃翼角（與第 2 章法杖同系列）
    place(extrude([[0, 0.17], [0.22, 0.02], [0.14, -0.08], [-0.14, -0.08], [-0.22, 0.02]], 0.075, 0.010, 0.012), mSilver, g, 0, 0.48, 0.175);
    const crestWing = extrude([
      [0.06, -0.04], [0.24, 0.02], [0.44, 0.24], [0.28, 0.18], [0.14, 0.08], [0.04, 0.04],
    ], 0.040, 0.008, 0.010);
    [-1, 1].forEach(sd => {
      const cw = place(crestWing, mRim, g, 0, 0.42, 0.17);
      cw.scale.x = sd;
      const trim = place(crestWing, mStar, g, 0, 0.44, 0.19, 0, 0, 0, true);
      trim.scale.set(sd * 0.72, 0.72, 0.75);
    });

    // 盾頂 5 支放射糖晶尖刺冠（中央高聳霓虹粉晶尖柱＋雙側粉晶／薄荷晶刺）
    makeCrystalPillar(0.082, 0.44, mStar, g, 0, 0.46, 0.19, 0.08, 0, 0, true);
    makeCrystalPillar(0.048, 0.26, mCore, g, 0, 0.50, 0.23, 0.12, 0, 0, true);
    [-1, 1].forEach(sd => {
      makeCrystalPillar(0.064, 0.34, mPinkShell, g, sd * 0.15, 0.43, 0.185, 0.10, 0, -sd * 0.38, true);
      makeCrystalPillar(0.052, 0.28, mMint, g, sd * 0.29, 0.35, 0.18, 0.12, 0, -sd * 0.76, true);
    });

    // 雙側螺旋糖晶藤蔓（深紫＋霓虹粉交纏，沿盾緣攀升至冠座，呼應第 2 章法杖雙螺旋藤蔓）
    [-1, 1].forEach(sd => {
      const vDk = [], vPk = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const a = t * Math.PI * 2.2;
        const bx = sd * (0.44 - t * 0.24 + Math.sin(t * Math.PI) * 0.05);
        const by = -0.24 + t * 0.72;
        const bz = 0.185;
        vDk.push(new THREE.Vector3(bx + Math.cos(a) * 0.038 * sd, by, bz + Math.sin(a) * 0.042));
        vPk.push(new THREE.Vector3(bx - Math.cos(a) * 0.036 * sd, by + 0.02, bz - Math.sin(a) * 0.040));
      }
      place(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vDk), 12, 0.026, 4, false), mVineDk, g, 0, 0, 0);
      place(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vPk), 12, 0.020, 4, false), mStar, g, 0, 0, 0, 0, 0, 0, true);
    });

    // 5 顆發光電光薄荷尖晶鉚釘＋底端晶鋒
    [[-0.41, 0.26], [0.41, 0.26], [-0.43, -0.18], [0.43, -0.18]].forEach(([rx, ry]) => {
      place(new THREE.OctahedronGeometry(0.072, 0), mMint, g, rx, ry, 0.215, 0, 0, 0, true).scale.set(0.85, 1.25, 0.68);
    });
    makeCrystalPillar(0.062, 0.22, mMint, g, 0, -0.56, 0.19, -0.10, 0, Math.PI, true);

    // 盾心超大型 8 芒霓虹粉晶星徽＋白粉亮核＋光暈（保留中央粉色星形）
    place(extrude(starPts(8, 0.34, 0.14), 0.055, 0.012, 0.015), mRim, g, 0, -0.04, 0.195);
    place(extrude(starPts(8, 0.29, 0.105), 0.068, 0.014, 0.02), mStar, g, 0, -0.04, 0.232, 0, 0, 0, true);
    place(new THREE.OctahedronGeometry(0.115, 0), mCore, g, 0, -0.04, 0.28, 0, 0, 0, true).scale.set(1, 1, 0.65);
    place(new THREE.OctahedronGeometry(0.185, 0), addGlowShellMat('#FF30B0', 0.44), g, 0, -0.04, 0.28).scale.set(1.1, 1.1, 0.65);

    addFloatingShards(g, [
      [-0.50, 0.06, 0.28, 0.036, 1.6, 0.0],
      [0.50, 0.06, 0.28, 0.036, 1.6, 2.0],
      [0, 0.96, 0.24, 0.034, 1.8, 3.8],
    ], mMint, '#FF30B0');

    return applyEnhancements(g, opts, { focusY: 0.02, focusZ: 0.24, haloR: 0.54, spreadY: 0.56, spreadR: 0.50 });
  }

  if (c === 3) {
    // ---------- 第 3 章 晶鹽沙海｜鹽晶日輪盾（八角重裝赤銅齒盾＋炙熱放射鹽晶簇） ----------
    const mClay = stdMat('#B84B2A', { r: 0.46, m: 0.28 });
    const mGold = stdMat('#F8BF46', { r: 0.26, m: 0.68 });
    const mBronze = stdMat('#682E1C', { r: 0.44, m: 0.48 });
    const mSalt = glowMat('#FFF3E0', '#FFCA72', 1.25, { r: 0.16, m: 0.06, op: 0.92 });
    const mSolar = glowMat('#FFE298', '#FFA018', 1.85);

    addShieldBackHandle(g, mBronze);

    const oct = extrude([
      [0, 0.66], [0.39, 0.50], [0.52, 0], [0.39, -0.50], [0, -0.66],
      [-0.39, -0.50], [-0.52, 0], [-0.39, 0.50],
    ], 0.105, 0.02, 0.022);
    place(oct, mBronze, g, 0, 0, 0.11);

    const inner = extrude([
      [0, 0.54], [0.30, 0.40], [0.41, 0], [0.30, -0.40], [0, -0.54],
      [-0.30, -0.40], [-0.41, 0], [-0.30, 0.40],
    ], 0.065, 0.012, 0.015);
    place(inner, mClay, g, 0, 0, 0.155);

    // 外圈 8 支尖銳黃金太陽齒牙
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rx = Math.sin(a) * 0.49;
      const ry = Math.cos(a) * 0.62;
      place(new THREE.ConeGeometry(0.11, 0.22, 4), mGold, g, rx, ry, 0.165, 0, 0, -a);
    }

    // 中央太陽圓盤浮雕＋發光日環
    place(extrude(starPts(8, 0.39, 0.22), 0.055, 0.01, 0.012), mGold, g, 0, 0, 0.205);
    place(new THREE.TorusGeometry(0.24, 0.026, 4, 12), mSolar, g, 0, 0, 0.23, 0, 0, 0, true);

    // 中央爆發一簇 7 根更銳利耀眼的半透明鹽晶刺
    const cluster = new THREE.Group();
    cluster.position.set(0, -0.02, 0.22);
    makeCrystalPillar(0.095, 0.48, mSalt, cluster, 0, 0.03, 0.02, 0.26, 0, -0.05, true);
    makeCrystalPillar(0.078, 0.38, mSalt, cluster, -0.12, -0.02, 0.01, 0.36, 0, 0.44, true);
    makeCrystalPillar(0.078, 0.38, mSalt, cluster, 0.12, -0.02, 0.01, 0.36, 0, -0.44, true);
    makeCrystalPillar(0.064, 0.30, mSolar, cluster, -0.08, -0.11, 0.03, 0.62, 0, 0.78, true);
    makeCrystalPillar(0.064, 0.30, mSolar, cluster, 0.08, -0.11, 0.03, 0.62, 0, -0.78, true);
    makeCrystalPillar(0.060, 0.28, mSolar, cluster, 0.0, 0.08, 0.09, 0.76, 0, 0.08, true);
    place(new THREE.OctahedronGeometry(0.19, 0), addGlowShellMat('#FFB840', 0.40), cluster, 0, 0.02, 0.10);
    g.add(cluster);

    addFloatingShards(g, [
      [-0.54, 0.26, 0.26, 0.038, 1.7, 0.2],
      [0.54, -0.22, 0.26, 0.038, 1.7, 2.4],
    ], mSolar, '#FFD070');

    return applyEnhancements(g, opts, { focusY: 0, focusZ: 0.26, haloR: 0.56, spreadY: 0.54, spreadR: 0.54 });
  }

  if (c === 4) {
    // ---------- 第 4 章 雪絨高地｜霜峰提燈盾（夜藍重鋼盾＋8 支狂野寒冰尖刺＋炙熱火爐核心） ----------
    const mSteel = stdMat('#203362', { r: 0.32, m: 0.68, em: '#101C3E', ei: 0.24 });
    const mSilver = stdMat('#C6ECFF', { r: 0.22, m: 0.62 });
    const mIce = glowMat('#58DCFF', '#28C0FF', 1.0, { r: 0.14, m: 0.15, op: 0.92 });
    const mFrost = glowMat('#ECFCFF', '#78F0FF', 1.25);
    const mGold = stdMat('#F2B648', { r: 0.25, m: 0.68 });
    const mLantern = glowMat('#FFD068', '#FF7C08', 2.15);

    addShieldBackHandle(g, mSteel);

    const body = extrude([
      [0, 0.70], [0.45, 0.46], [0.48, 0.02], [0.38, -0.42], [0, -0.74],
      [-0.38, -0.42], [-0.48, 0.02], [-0.45, 0.46],
    ], 0.105, 0.02, 0.022);
    place(body, mSilver, g, 0, 0, 0.11);

    const inner = extrude([
      [0, 0.58], [0.35, 0.38], [0.38, 0.02], [0.29, -0.35], [0, -0.62],
      [-0.29, -0.35], [-0.38, 0.02], [-0.35, 0.38],
    ], 0.072, 0.012, 0.016);
    place(inner, mSteel, g, 0, 0, 0.152);

    // 8 支更長更銳利的寒冰尖刺甲片
    makeCrystalPillar(0.11, 0.38, mIce, g, 0, 0.50, 0.18, 0.12, 0, 0, true);
    makeCrystalPillar(0.095, 0.34, mIce, g, 0, -0.54, 0.18, -0.12, 0, Math.PI, true);
    [-1, 1].forEach(sd => {
      makeCrystalPillar(0.10, 0.36, mIce, g, sd * 0.28, 0.32, 0.18, 0.15, 0, -sd * 0.80, true);
      makeCrystalPillar(0.092, 0.32, mFrost, g, sd * 0.33, -0.02, 0.18, 0.15, 0, -sd * 1.48, true);
      makeCrystalPillar(0.082, 0.28, mIce, g, sd * 0.25, -0.36, 0.18, 0.15, 0, -sd * 2.15, true);
    });

    // 中央超亮六角金框暖燈核心
    place(extrude([
      [0, 0.34], [0.24, 0.18], [0.24, -0.18], [0, -0.34], [-0.24, -0.18], [-0.24, 0.18],
    ], 0.088, 0.015, 0.018), mGold, g, 0, 0.02, 0.20);
    place(extrude([
      [0, 0.26], [0.18, 0.13], [0.18, -0.13], [0, -0.26], [-0.18, -0.13], [-0.18, 0.13],
    ], 0.04, 0, 0), stdMat('#5C2C10', { r: 0.45, m: 0.2, em: '#C0520A', ei: 0.65 }), g, 0, 0.02, 0.24);
    place(new THREE.OctahedronGeometry(0.16, 0), mLantern, g, 0, 0.02, 0.27, 0, 0, 0, true).scale.set(0.92, 1.38, 0.62);
    place(new THREE.OctahedronGeometry(0.22, 0), addGlowShellMat('#FFA628', 0.48), g, 0, 0.02, 0.28).scale.set(1.0, 1.42, 0.72);
    place(new THREE.BoxGeometry(0.024, 0.48, 0.03), mGold, g, 0, 0.02, 0.295, 0, 0, 0.55);
    place(new THREE.BoxGeometry(0.024, 0.48, 0.03), mGold, g, 0, 0.02, 0.295, 0, 0, -0.55);

    addFloatingShards(g, [
      [-0.52, 0.28, 0.26, 0.036, 2.0, 0.3],
      [0.52, -0.24, 0.26, 0.036, 2.0, 2.2],
    ], mFrost, '#48DCFF');

    return applyEnhancements(g, opts, { focusY: 0.02, focusZ: 0.26, haloR: 0.58, spreadY: 0.58, spreadR: 0.54 });
  }

  // ---------- 第 5 章 星塵要塞｜星環青焰聖盾（傳說紫金要塞巨盾＋4 羽金翼＋巨型青星＋雙金星環） ----------
  const mObs = stdMat('#483482', { r: 0.30, m: 0.56, em: '#22144C', ei: 0.32 });
  const mObsDk = stdMat('#2B1D56', { r: 0.38, m: 0.48, em: '#140C32', ei: 0.24 });
  const mGold = stdMat('#FBD052', { r: 0.22, m: 0.74 });
  const mGoldLt = stdMat('#FFE88A', { r: 0.22, m: 0.72, em: '#C49018', ei: 0.25 });
  const mCyan = glowMat('#38F4FF', '#28F0FF', 1.80);
  const mCore = glowMat('#F2FFFF', '#7CFFFF', 2.20);
  const mRing = glowMat('#FFE47A', '#FFC430', 1.55);

  addShieldBackHandle(g, mObsDk);

  const body = extrude([
    [0, 0.76], [0.45, 0.56], [0.47, 0.04], [0.40, -0.48], [0, -0.80],
    [-0.40, -0.48], [-0.47, 0.04], [-0.45, 0.56],
  ], 0.11, 0.022, 0.024);
  place(body, mObs, g, 0, 0, 0.11);

  const inner = extrude([
    [0, 0.62], [0.33, 0.45], [0.35, 0.04], [0.29, -0.39], [0, -0.66],
    [-0.29, -0.39], [-0.35, 0.04], [-0.33, 0.45],
  ], 0.065, 0.012, 0.014);
  place(inner, mObsDk, g, 0, 0, 0.158);

  // 上下金頂座＋發光青晶
  [0.68, -0.70].forEach(gy => {
    place(extrude([[0, 0.16], [0.14, 0], [0, -0.16], [-0.14, 0]], 0.085, 0.012, 0.012), mGold, g, 0, gy, 0.168);
    place(new THREE.OctahedronGeometry(0.082, 0), mCyan, g, 0, gy, 0.22, 0, 0, 0, true).scale.set(0.82, 1.3, 0.68);
  });

  // 4 羽黃金戰翼
  makeWing(g, 1, mGold, mGoldLt, { x: 0.18, y: 0.24, z: 0.21, scale: 1.22, feathers: 4, spread: 0.22, tilt: 0.80 });
  makeWing(g, -1, mGold, mGoldLt, { x: 0.18, y: 0.24, z: 0.21, scale: 1.22, feathers: 4, spread: 0.22, tilt: 0.80 });

  // 中央巨型銳利白青四角星徽＋光暈
  place(extrude(starPts(4, 0.38, 0.13, 1.0, 1.28), 0.072, 0.014, 0.016), mGold, g, 0, 0.04, 0.21);
  place(extrude(starPts(4, 0.31, 0.092, 1.0, 1.30), 0.088, 0.012, 0.018), mCyan, g, 0, 0.04, 0.258, 0, 0, 0, true);
  place(new THREE.OctahedronGeometry(0.13, 0), mCore, g, 0, 0.04, 0.308, 0, 0, 0, true).scale.set(0.88, 1.25, 0.58);
  place(new THREE.OctahedronGeometry(0.24, 0), addGlowShellMat('#40F4FF', 0.42), g, 0, 0.04, 0.30).scale.set(1.0, 1.3, 0.6);

  // 雙層旋轉金色星環＋微星浮晶
  const r1 = place(new THREE.TorusGeometry(0.56, 0.026, 5, 20), mRing, g, 0, -0.02, 0.24, 1.18, 0.18, 0.35, true);
  r1.scale.set(1.18, 0.76, 1);
  r1.userData.spin = 1;
  const r2 = place(new THREE.TorusGeometry(0.42, 0.014, 4, 18), addGlowShellMat('#5CF6FF', 0.60), g, 0, 0.04, 0.28, -0.92, 0.28, -0.35);
  r2.userData.spin = -1.3;

  addFloatingShards(g, [
    [-0.58, 0.10, 0.32, 0.044, 1.5, 0.0],
    [0.60, -0.10, 0.30, 0.044, 1.5, 1.8],
    [0.24, -0.32, 0.38, 0.036, 1.5, 3.6],
    [-0.24, 0.42, 0.34, 0.034, 1.5, 5.1],
  ], mRing, '#40F4FF');

  return applyEnhancements(g, opts, { focusY: 0.04, focusZ: 0.26, haloR: 0.64, spreadY: 0.64, spreadR: 0.58 });
}

// =========================================================================
// 三、法師法杖：buildStaff(ch, opts)  (ch = 1..5)
// 酷炫多層次設計（每件 < 2200 三角形，由第 1 章到第 5 章華麗度明顯遞增）：
// - 維持握把原點 (0,0,0) 與短桿大杖頭比例（杖尾 y≈-0.54、杖頸 y≈+0.64、頭頂不擋臉）
// - 杖桿具纏繞能量紋、金屬箍、中段小寶石與尖錐尾端
// - 杖頭採多層護爪／不對稱翼角延伸＋雙層核心（炙亮實心內核＋半透明外殼＋脈動光暈）＋旋轉符文環與浮動碎晶
// =========================================================================
function addPulsingHalo(parent, geo, color, opacity, x, y, z, sx = 1, sy = 1, sz = 1, phase = 0) {
  const m = place(geo, addGlowShellMat(color, opacity), parent, x, y, z);
  m.scale.set(sx, sy, sz);
  m.userData.pulse = true;
  m.userData.baseOp = opacity;
  m.userData.phase = phase;
  return m;
}

// 共用精緻法杖桿件（纏繞紋、金屬箍、中段寶石座、尾端尖錐）
function addStaffShaft(g, cfg) {
  const {
    mShaft, mMetal, mAccent, mGem, mPommel,
    spiralTurns = 2.8, spiralR = 0.072, spiralTube = 0.015,
    midGemY = 0.20, neckY = 0.64,
    curved = false,
  } = cfg;

  if (curved) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.40, 0),
      new THREE.Vector3(0.022, -0.10, 0.010),
      new THREE.Vector3(-0.018, 0.25, -0.008),
      new THREE.Vector3(0, neckY, 0),
    ]);
    place(new THREE.TubeGeometry(curve, 10, 0.056, 6, false), mShaft, g, 0, 0, 0);
  } else {
    place(new THREE.CylinderGeometry(0.068, 0.050, neckY + 0.40, 6), mShaft, g, 0, (neckY - 0.40) * 0.5, 0);
  }

  // 纏繞能量／金屬紋帶
  const sPts = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const a = t * Math.PI * 2 * spiralTurns;
    const r = spiralR * (0.90 + t * 0.16);
    sPts.push(new THREE.Vector3(Math.cos(a) * r, -0.32 + t * (neckY + 0.24), Math.sin(a) * r));
  }
  place(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sPts), 14, spiralTube, 4, false), mAccent, g, 0, 0, 0, 0, 0, 0, true);

  // 3 道雕塑金屬箍（下箍、中段雙層箍、杖頸箍）
  place(new THREE.CylinderGeometry(0.076, 0.068, 0.07, 6), mMetal, g, 0, -0.35, 0);
  place(new THREE.TorusGeometry(0.075, 0.014, 4, 8), mMetal, g, 0, -0.31, 0, Math.PI / 2, 0, 0);
  place(new THREE.CylinderGeometry(0.088, 0.078, 0.09, 6), mMetal, g, 0, midGemY, 0);
  place(new THREE.CylinderGeometry(0.112, 0.082, 0.11, 6), mMetal, g, 0, neckY - 0.02, 0);
  place(new THREE.TorusGeometry(0.114, 0.018, 4, 8), mMetal, g, 0, neckY + 0.04, 0, Math.PI / 2, 0, 0);

  // 中段前後小寶石（雙面可見）
  [-1, 1].forEach(sd => {
    const gm = place(new THREE.OctahedronGeometry(0.046, 0), mGem, g, 0, midGemY, sd * 0.078, 0, 0, 0, true);
    gm.scale.set(0.75, 1.35, 0.65);
  });

  // 尾端尖錐配重＋發光尖晶
  place(new THREE.CylinderGeometry(0.072, 0.042, 0.06, 6), mMetal, g, 0, -0.41, 0);
  place(new THREE.ConeGeometry(0.072, 0.17, 5), mPommel || mMetal, g, 0, -0.52, 0, Math.PI, 0, 0);
  const tip = place(new THREE.OctahedronGeometry(0.042, 0), mGem, g, 0, -0.57, 0, 0, 0, 0, true);
  tip.scale.set(0.78, 1.4, 0.78);
}

// 細長能量焰帶（寬窄有變化，用於第 5 章星環聖杖等）
function makeEnergyRibbon(pts, rBase, mat, parent) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, 14, rBase, 4, false);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const c = new THREE.Vector3();
  const rings = 15, sides = 5;
  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1);
    curve.getPointAt(t, c);
    // 頭尾收尖、中段飽滿的銳利火焰線條
    const taper = Math.sin(t * Math.PI) * 0.85 + 0.15;
    for (let j = 0; j < sides; j++) {
      const idx = i * sides + j;
      if (idx >= pos.count) continue;
      v.fromBufferAttribute(pos, idx);
      v.sub(c).multiplyScalar(taper).add(c);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  return place(geo, mat, parent, 0, 0, 0, 0, 0, 0, true);
}

export function buildStaff(ch = 1, opts = {}) {
  const c = Math.max(1, Math.min(5, Math.round(ch)));
  const g = new THREE.Group();
  g.name = `CustomStaff_Ch${c}`;

  if (c === 1) {
    // ---------- 第 1 章 微光草原｜微光葉刃花冠杖（光之花冠＋不對稱翡翠葉刃＋雙層日金晶核＋旋轉光紋環） ----------
    const mWood = stdMat('#5E391F', { r: 0.62, m: 0.12 });
    const mBronze = stdMat('#D89E32', { r: 0.28, m: 0.66 });
    const mGold = stdMat('#FAD054', { r: 0.22, m: 0.72, em: '#9E6810', ei: 0.22 });
    const mLeaf = stdMat('#20B858', { r: 0.30, m: 0.24, em: '#0E6E30', ei: 0.38 });
    const mLeafGlow = glowMat('#4BFF88', '#1EE062', 1.25, { r: 0.18, m: 0.18 });
    const mCoreIn = glowMat('#FFFEE2', '#FFE040', 2.45);
    const mCoreShell = glowMat('#FFD84A', '#FFA818', 1.35, { r: 0.12, m: 0.10, op: 0.48 });
    const mRing = glowMat('#FFE978', '#FFB820', 1.65);

    addStaffShaft(g, {
      mShaft: mWood, mMetal: mGold, mAccent: mLeafGlow, mGem: mCoreIn, mPommel: mBronze,
      spiralTurns: 2.2, spiralR: 0.068, spiralTube: 0.014, midGemY: 0.18, neckY: 0.62, curved: true,
    });

    // 杖頸光之葉刃底座＋4 支銳利彎曲金爪護架
    place(new THREE.CylinderGeometry(0.15, 0.095, 0.14, 6), mBronze, g, 0, 0.70, 0);
    const clawGeo = extrude([
      [0, 0], [0.075, 0.04], [0.16, 0.26], [0.06, 0.56], [0.01, 0.42], [0.08, 0.22], [0, 0.08],
    ], 0.028, 0.006, 0.008);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const cg = new THREE.Group();
      cg.position.set(0, 0.72, 0);
      cg.rotation.y = a;
      place(clawGeo, mGold, cg, 0.06, 0, 0, 0, 0, -0.14);
      g.add(cg);
    }

    // 不對稱雙層光之葉刃翼冠（外側高揚大葉刃＋內側反翹小葉刃，帥氣俐落不圓鈍）
    const bladeBig = extrude([
      [0, -0.02], [0.18, 0.08], [0.46, 0.34], [0.56, 0.72], [0.34, 0.48], [0.16, 0.26], [0, 0.12],
    ], 0.032, 0.008, 0.010);
    const bladeSub = extrude([
      [0, -0.02], [0.16, 0.04], [0.36, 0.20], [0.44, 0.46], [0.24, 0.28], [0.08, 0.12],
    ], 0.026, 0.006, 0.008);
    // 左側（高揚主葉翼）
    place(bladeBig, mLeaf, g, 0.06, 0.74, 0, 0, 0.10, 0.14);
    place(bladeSub, mGold, g, 0.08, 0.72, 0.02, 0, 0.14, 0.02).scale.set(0.88, 0.88, 1.15);
    place(bladeSub, mLeafGlow, g, 0.08, 0.68, -0.02, 0, -0.12, -0.34, true).scale.set(0.85, 0.78, 0.9);
    // 右側（不對稱低斜反翼）
    const rMain = place(bladeBig, mLeaf, g, -0.06, 0.74, 0, 0, -0.10, -0.30);
    rMain.scale.set(-0.84, 0.86, 1);
    const rTrim = place(bladeSub, mGold, g, -0.08, 0.72, 0.02, 0, -0.14, -0.18);
    rTrim.scale.set(-0.76, 0.76, 1.15);

    // 雙層熾亮日金核心寶石（實心稜星內核＋半透明多面金晶外殼＋脈動光暈）
    const coreY = 1.16;
    const innerCore = place(new THREE.OctahedronGeometry(0.18, 0), mCoreIn, g, 0, coreY, 0, 0, Math.PI / 4, 0, true);
    innerCore.scale.set(0.90, 1.48, 0.90);
    innerCore.userData.float = true; innerCore.userData.baseY = coreY; innerCore.userData.floatAmp = 0.024;

    const outerShell = place(new THREE.OctahedronGeometry(0.28, 0), mCoreShell, g, 0, coreY, 0, 0, 0, 0, true);
    outerShell.scale.set(0.95, 1.42, 0.95);
    outerShell.userData.float = true; outerShell.userData.baseY = coreY; outerShell.userData.floatAmp = 0.024;

    addPulsingHalo(g, new THREE.OctahedronGeometry(0.38, 0), '#FFE854', 0.30, 0, coreY, 0, 1.0, 1.42, 1.0, 0.2);

    // 緩慢旋轉的金色光紋符文環
    const runeRing = place(new THREE.TorusGeometry(0.42, 0.018, 4, 16), mRing, g, 0, coreY + 0.02, 0, 1.06, 0.24, 0.35, true);
    runeRing.userData.spin = 1.0;

    // 懸浮分離的金色光葉碎晶（4 顆）
    addFloatingShards(g, [
      [-0.42, 1.42, 0.08, 0.044, 1.7, 0.0],
      [0.44, 1.54, -0.06, 0.048, 1.8, 1.5],
      [0.08, 1.70, 0.06, 0.042, 1.7, 3.0],
      [-0.26, 0.94, 0.14, 0.036, 1.6, 4.5],
    ], mCoreIn, '#5CFF90');

    return applyEnhancements(g, opts, { focusY: coreY, haloR: 0.56, spreadY: 0.54, spreadR: 0.46 });
  }

  if (c === 2) {
    // ---------- 第 2 章 糖霜森林｜霓虹糖晶魔杖（深紫暗晶翼角＋4 層銳爪＋雙層霓虹粉晶核＋雙螺旋棘藤＋薄荷符文環） ----------
    const mShaft = stdMat('#271958', { r: 0.24, m: 0.64, em: '#140A38', ei: 0.30 });
    const mVineDk = stdMat('#442288', { r: 0.22, m: 0.58, em: '#261062', ei: 0.36 });
    const mSilver = stdMat('#C6D0FF', { r: 0.20, m: 0.76 });
    const mNeonPink = glowMat('#FF30B2', '#FF1294', 1.65, { r: 0.14, m: 0.14 });
    const mPinkShell = glowMat('#FF66CC', '#FF22A6', 1.35, { r: 0.10, m: 0.10, op: 0.46 });
    const mHotCore = glowMat('#FFF4FE', '#FF4AC6', 2.55);
    const mMint = glowMat('#3CFFE4', '#14F2D4', 1.95);

    addStaffShaft(g, {
      mShaft, mMetal: mSilver, mAccent: mNeonPink, mGem: mMint, mPommel: mNeonPink,
      spiralTurns: 2.8, spiralR: 0.072, spiralTube: 0.015, midGemY: 0.22, neckY: 0.64,
    });

    // 杖頸深紫銀冠＋4 支銳利上指暗晶護爪
    place(new THREE.CylinderGeometry(0.18, 0.095, 0.16, 6), mShaft, g, 0, 0.71, 0);
    const talonGeo = extrude([
      [0, 0], [0.08, 0.04], [0.18, 0.30], [0.05, 0.66], [0.0, 0.44], [0.09, 0.24], [0, 0.08],
    ], 0.030, 0.006, 0.008);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const cg = new THREE.Group(); cg.position.set(0, 0.74, 0); cg.rotation.y = a;
      place(talonGeo, i % 2 === 0 ? mVineDk : mSilver, cg, 0.08, 0, 0, 0, 0, -0.18);
      g.add(cg);
    }

    // 不對稱暗紫＋霓虹晶刃角翼（高聳銳利非對稱剪影，完全擺脫可愛感）
    const hornWingL = extrude([
      [0, 0], [0.22, 0.14], [0.54, 0.46], [0.64, 0.96], [0.44, 0.70], [0.48, 0.50], [0.24, 0.34], [0.06, 0.16],
    ], 0.036, 0.008, 0.010);
    const hornWingR = extrude([
      [0, 0], [0.18, 0.08], [0.44, 0.30], [0.50, 0.66], [0.30, 0.42], [0.12, 0.22], [0.04, 0.10],
    ], 0.034, 0.008, 0.010);
    place(hornWingL, mShaft, g, 0.06, 0.78, 0, 0, 0.10, 0.06);
    place(hornWingR, mNeonPink, g, 0.10, 0.80, 0.02, 0, 0.12, 0.14, true).scale.set(0.84, 0.88, 0.9);
    const rw = place(hornWingR, mShaft, g, -0.06, 0.76, 0, 0, -0.10, -0.22);
    rw.scale.set(-1.05, 1.05, 1);
    makeCrystalPillar(0.052, 0.38, mMint, g, -0.44, 1.18, 0.02, 0, 0, 0.54, true);

    // 雙層發光霓虹粉多面水晶核心（實心炙白粉內稜＋半透明粉晶外尖錐＋脈動光暈）
    const coreY = 1.22;
    const coreG = new THREE.Group();
    coreG.position.set(0, coreY, 0);
    coreG.userData.float = true; coreG.userData.baseY = coreY; coreG.userData.floatAmp = 0.026;
    place(new THREE.OctahedronGeometry(0.145, 0), mHotCore, coreG, 0, 0.02, 0, 0, Math.PI / 6, 0, true).scale.set(0.86, 1.85, 0.86);
    place(new THREE.ConeGeometry(0.22, 0.48, 6), mPinkShell, coreG, 0, 0.24, 0, 0, 0, 0, true);
    place(new THREE.ConeGeometry(0.22, 0.36, 6), mPinkShell, coreG, 0, -0.18, 0, Math.PI, 0, 0, true);
    g.add(coreG);
    addPulsingHalo(g, new THREE.OctahedronGeometry(0.32, 0), '#FF28B0', 0.32, 0, coreY + 0.02, 0, 1.0, 1.72, 1.0, 0.6);

    // 2 條雙螺旋糖晶棘藤纏繞核心
    const v1 = [], v2 = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const a1 = t * Math.PI * 2.4;
      const a2 = a1 + Math.PI;
      const r = 0.17 + Math.sin(t * Math.PI * 0.90) * 0.22 + (t > 0.82 ? (t - 0.82) * 0.34 : 0);
      const y = 0.76 + t * 0.94;
      v1.push(new THREE.Vector3(Math.cos(a1) * r, y, Math.sin(a1) * r));
      v2.push(new THREE.Vector3(Math.cos(a2) * r * 0.94, y - 0.03, Math.sin(a2) * r * 0.94));
    }
    place(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v1), 14, 0.034, 5, false), mVineDk, g, 0, 0, 0);
    place(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v2), 14, 0.024, 5, false), mNeonPink, g, 0, 0, 0, 0, 0, 0, true);

    // 旋轉電光薄荷符文雙環
    const ring1 = place(new THREE.TorusGeometry(0.43, 0.022, 4, 16), mMint, g, 0, coreY + 0.02, 0, 1.06, 0.28, 0.40, true);
    ring1.scale.set(1.12, 0.86, 1);
    ring1.userData.spin = 1.15;

    // 懸浮頂端尖晶＋5 顆環繞霓虹／薄荷碎晶
    const topShard = place(new THREE.OctahedronGeometry(0.09, 0), mMint, g, 0.03, 1.80, 0, 0, Math.PI / 4, -0.08, true);
    topShard.scale.set(0.66, 1.70, 0.66);
    topShard.userData.float = true; topShard.userData.baseY = 1.80;

    addFloatingShards(g, [
      [-0.46, 1.32, 0.10, 0.044, 1.7, 0.0],
      [0.48, 1.44, -0.09, 0.046, 1.7, 1.2],
      [-0.32, 1.66, -0.12, 0.038, 1.7, 2.4],
      [0.34, 0.98, 0.14, 0.038, 1.6, 3.6],
      [0.05, 1.64, 0.30, 0.035, 1.6, 4.8],
    ], mMint, '#FF34B4');

    return applyEnhancements(g, opts, { focusY: coreY + 0.04, haloR: 0.56, spreadY: 0.58, spreadR: 0.48 });
  }

  if (c === 3) {
    // ---------- 第 3 章 晶鹽沙海｜沙海烈日晶鹽杖（不對稱日輪鎌弧＋雙層赤銅太陽爪＋炙白熔日內核與半透晶鹽外簇＋雙旋轉日環） ----------
    const mBronze = stdMat('#8E3E20', { r: 0.34, m: 0.62 });
    const mDarkBr = stdMat('#4D1E10', { r: 0.44, m: 0.48 });
    const mGold = stdMat('#FCC84A', { r: 0.22, m: 0.76, em: '#8A5408', ei: 0.18 });
    const mSolarIn = glowMat('#FFFCE0', '#FFB018', 2.60);
    const mAmber = glowMat('#FFAA28', '#FF7800', 1.85);
    const mSaltShell = glowMat('#FFF0D4', '#FFC058', 1.25, { r: 0.10, m: 0.08, op: 0.52 });
    const mRing = glowMat('#FFE272', '#FFAE18', 1.70);

    addStaffShaft(g, {
      mShaft: mDarkBr, mMetal: mGold, mAccent: mAmber, mGem: mSolarIn, mPommel: mBronze,
      spiralTurns: 3.0, spiralR: 0.074, spiralTube: 0.015, midGemY: 0.22, neckY: 0.64,
    });

    // 杖頸烈日菱形琥珀金座＋4 支內彎赤銅金爪
    place(extrude([[0, 0.22], [0.18, 0], [0, -0.18], [-0.18, 0]], 0.10, 0.012, 0.014), mGold, g, 0, 0.76, 0);
    place(new THREE.OctahedronGeometry(0.10, 0), mSolarIn, g, 0, 0.76, 0, 0, 0, 0, true).scale.set(0.88, 1.38, 1.15);

    const clawGeo = extrude([
      [0, 0], [0.09, 0.06], [0.22, 0.34], [0.08, 0.72], [0.02, 0.46], [0.11, 0.26], [0, 0.10],
    ], 0.032, 0.008, 0.008);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const cg = new THREE.Group(); cg.position.set(0, 0.78, 0); cg.rotation.y = a;
      place(clawGeo, i % 2 === 0 ? mGold : mBronze, cg, 0.10, 0, 0, 0, 0, -0.16);
      g.add(cg);
    }

    // 不對稱烈日鎌弧（右側大彎月高聳日角＋左側銳利護弧，配 7 支放射日刺）
    const arcY = 1.20;
    const bigCrescent = extrude([
      [0.05, -0.38], [0.29, -0.30], [0.48, -0.04], [0.55, 0.30], [0.43, 0.66], [0.15, 0.80],
      [0.31, 0.56], [0.39, 0.27], [0.36, -0.02], [0.22, -0.19], [0.03, -0.26],
    ], 0.040, 0.009, 0.011);
    place(bigCrescent, mGold, g, 0, arcY, 0);
    const subCrescent = extrude([
      [-0.05, -0.36], [-0.29, -0.26], [-0.44, 0.02], [-0.41, 0.38], [-0.22, 0.56],
      [-0.31, 0.32], [-0.32, 0.04], [-0.20, -0.15], [-0.03, -0.24],
    ], 0.036, 0.008, 0.010);
    place(subCrescent, mBronze, g, 0, arcY, 0);

    // 7 支不對稱外射銳利黃金日芒刺
    [
      [0.46, arcY - 0.15, -1.95, 0.24],
      [0.54, arcY + 0.14, -1.35, 0.29],
      [0.48, arcY + 0.46, -0.78, 0.30],
      [0.29, arcY + 0.72, -0.30, 0.27],
      [-0.41, arcY - 0.10, 1.88, 0.22],
      [-0.46, arcY + 0.20, 1.28, 0.26],
      [-0.34, arcY + 0.48, 0.72, 0.24],
    ].forEach(([sx, sy, rz, len]) => {
      place(new THREE.ConeGeometry(0.056, len, 4), mGold, g, sx, sy, 0, 0, 0, rz);
    });

    // 雙層擎天烈日晶鹽核心（熾熱熔日實心內晶＋半透明五芒鹽晶外殼群柱＋脈動光暈）
    const coreY = 1.24;
    const coreIn = place(new THREE.OctahedronGeometry(0.155, 0), mSolarIn, g, 0, coreY, 0, 0, Math.PI / 4, 0, true);
    coreIn.scale.set(0.85, 1.95, 0.85);
    coreIn.userData.float = true; coreIn.userData.baseY = coreY; coreIn.userData.floatAmp = 0.024;

    const cl = new THREE.Group();
    cl.position.set(0, 0.86, 0);
    makeCrystalPillar(0.145, 0.90, mSaltShell, cl, 0, 0, 0, 0, 0.2, 0, true);
    makeCrystalPillar(0.105, 0.68, mSaltShell, cl, -0.15, 0.02, 0.04, 0.08, 0, 0.30, true);
    makeCrystalPillar(0.105, 0.72, mSaltShell, cl, 0.16, 0.02, -0.03, -0.06, 0, -0.28, true);
    makeCrystalPillar(0.078, 0.48, mAmber, cl, -0.07, 0.05, 0.12, 0.24, 0, 0.18, true);
    makeCrystalPillar(0.078, 0.48, mAmber, cl, 0.08, 0.05, -0.11, -0.24, 0, -0.18, true);
    g.add(cl);
    addPulsingHalo(g, new THREE.OctahedronGeometry(0.31, 0), '#FFB830', 0.34, 0, coreY, 0, 1.0, 1.68, 1.0, 1.0);

    // 雙斜向旋轉金色日環（外金符文環＋內火光環）
    const sunRing1 = place(new THREE.TorusGeometry(0.50, 0.030, 4, 18), mRing, g, 0, coreY + 0.03, 0, 1.10, 0.22, 0.36, true);
    sunRing1.scale.set(1.14, 0.84, 1);
    sunRing1.userData.spin = 1.0;
    const sunRing2 = place(new THREE.TorusGeometry(0.39, 0.015, 4, 16), addGlowShellMat('#FFD460', 0.65), g, 0, coreY + 0.03, 0, -0.88, 0.30, -0.40);
    sunRing2.userData.spin = -1.35;

    // 6 顆懸浮熾金鹽晶碎晶
    addFloatingShards(g, [
      [-0.49, 1.44, 0.10, 0.042, 1.7, 0.0],
      [0.52, 1.50, -0.09, 0.044, 1.7, 1.1],
      [0.05, 1.92, 0.05, 0.042, 1.8, 2.2],
      [-0.38, 0.94, 0.14, 0.036, 1.6, 3.3],
      [0.40, 1.00, -0.12, 0.038, 1.6, 4.4],
      [-0.15, 1.76, -0.18, 0.034, 1.6, 5.5],
    ], mSolarIn, '#FFA820');

    return applyEnhancements(g, opts, { focusY: coreY + 0.03, haloR: 0.62, spreadY: 0.58, spreadR: 0.52 });
  }

  if (c === 4) {
    // ---------- 第 4 章 雪絨高地｜極霜冰晶星燈杖（寒鋼冰翼王冠＋6 爪霜刃護架＋雙層暖金星燈核＋雙冰霜符文環＋浮動冰稜） ----------
    const mSteel = stdMat('#1D3264', { r: 0.26, m: 0.72, em: '#0E1B42', ei: 0.28 });
    const mSilver = stdMat('#D4EEFF', { r: 0.20, m: 0.72 });
    const mIce = glowMat('#48DCFF', '#18B8FF', 1.35, { r: 0.12, m: 0.16, op: 0.88 });
    const mFrost = glowMat('#EEFDFF', '#78F2FF', 1.65);
    const mGold = stdMat('#F8C248', { r: 0.22, m: 0.74 });
    const mFlameIn = glowMat('#FFFCE4', '#FF9814', 2.75);
    const mLanternShell = glowMat('#FFCC58', '#FF7E08', 1.50, { r: 0.10, m: 0.10, op: 0.48 });

    addStaffShaft(g, {
      mShaft: mSteel, mMetal: mSilver, mAccent: mIce, mGem: mFrost, mPommel: mIce,
      spiralTurns: 3.2, spiralR: 0.075, spiralTube: 0.015, midGemY: 0.24, neckY: 0.64,
    });

    // 杖頸寒鋼冰冠護座＋4 支銳利霜鋼爪
    place(extrude([[0, 0.22], [0.20, 0], [0, -0.18], [-0.20, 0]], 0.11, 0.012, 0.014), mSilver, g, 0, 0.76, 0);
    place(new THREE.OctahedronGeometry(0.10, 0), mFrost, g, 0, 0.76, 0, 0, 0, 0, true).scale.set(0.85, 1.4, 1.1);

    const archY = 1.26;
    const archR = 0.44;
    // 雙層斷裂稜角冰晶王冠環（非單調圓環：底層寒鋼骨＋前層發光冰稜弧）
    place(new THREE.TorusGeometry(archR, 0.048, 4, 8, Math.PI * 1.68), mSteel, g, 0, archY, 0, 0, 0, -Math.PI * 0.34);
    place(new THREE.TorusGeometry(archR, 0.038, 4, 8, Math.PI * 1.68), mIce, g, 0, archY, 0.025, 0, 0, -Math.PI * 0.34, true);

    // 不對稱狂野冰晶主矛＋翼狀冰刃展開（左右不對稱長短冰翼，張力更強！）
    makeCrystalPillar(0.115, 0.52, mFrost, g, 0, archY + 0.33, 0, 0, 0, -0.05, true);
    makeCrystalPillar(0.095, 0.44, mIce, g, 0.28, archY + 0.28, 0, 0, 0, -0.58, true);
    makeCrystalPillar(0.105, 0.46, mFrost, g, 0.41, archY + 0.05, 0, 0, 0, -1.32, true);
    makeCrystalPillar(0.080, 0.32, mIce, g, 0.33, archY - 0.26, 0, 0, 0, -2.14, true);

    makeCrystalPillar(0.088, 0.36, mIce, g, -0.28, archY + 0.26, 0, 0, 0, 0.66, true);
    makeCrystalPillar(0.092, 0.38, mFrost, g, -0.41, archY - 0.02, 0, 0, 0, 1.48, true);
    makeCrystalPillar(0.080, 0.30, mIce, g, -0.30, archY - 0.28, 0, 0, 0, 2.22, true);

    // 內圈 4 支黃金雕花護爪指向中央星燈
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      place(new THREE.ConeGeometry(0.036, 0.18, 4), mGold, g,
        Math.cos(a) * 0.31, archY + Math.sin(a) * 0.31, 0,
        0, 0, a + Math.PI / 2);
    }

    // 雙層熾亮星燈核心（實心白金星焰晶核＋半透明六角暖金水晶燈罩＋纖細金框＋脈動暖光暈）
    const lantY = archY - 0.02;
    const flameCore = place(new THREE.OctahedronGeometry(0.135, 0), mFlameIn, g, 0, lantY, 0, 0, Math.PI / 4, 0, true);
    flameCore.scale.set(0.92, 1.56, 0.92);
    flameCore.userData.float = true; flameCore.userData.baseY = lantY; flameCore.userData.floatAmp = 0.020;
    place(extrude(starPts(4, 0.15, 0.05), 0.036, 0.004, 0.006), mFlameIn, g, 0, lantY, 0, 0, 0, 0, true);

    place(new THREE.CylinderGeometry(0.175, 0.135, 0.29, 6), mLanternShell, g, 0, lantY, 0, 0, 0, 0, true);
    place(new THREE.ConeGeometry(0.19, 0.14, 6), mGold, g, 0, lantY + 0.20, 0);
    place(new THREE.ConeGeometry(0.145, 0.12, 6), mGold, g, 0, lantY - 0.19, 0, Math.PI, 0, 0);
    for (let i = 0; i < 3; i++) {
      place(new THREE.BoxGeometry(0.018, 0.30, 0.33), mGold, g, 0, lantY, 0, 0, (i / 3) * Math.PI, 0);
    }
    addPulsingHalo(g, new THREE.SphereGeometry(0.30, 8, 6), '#FFB028', 0.48, 0, lantY, 0, 1.0, 1.15, 1.0, 1.4);

    // 斜繞發光冰霜符文環
    const frostRing = place(new THREE.TorusGeometry(0.52, 0.020, 4, 16), mFrost, g, 0, archY, 0, 1.12, -0.26, 0.30, true);
    frostRing.scale.set(1.14, 0.86, 1);
    frostRing.userData.spin = -1.1;

    // 6 支懸浮細長尖冰稜碎晶
    [
      [-0.52, archY - 0.36, 0.05, 0.054, 2.5, 0.3],
      [0.54, archY - 0.32, -0.05, 0.056, 2.6, 1.6],
      [-0.36, archY - 0.58, -0.04, 0.042, 2.2, 2.8],
      [0.38, archY - 0.56, 0.05, 0.042, 2.2, 4.0],
      [-0.40, archY + 0.52, 0.08, 0.040, 2.1, 5.1],
      [0.42, archY + 0.56, -0.06, 0.044, 2.3, 0.9],
    ].forEach(([x, y, z, r, sy, ph], idx) => {
      const ic = place(new THREE.OctahedronGeometry(r, 0), idx % 2 === 0 ? mFrost : mIce, g, x, y, z, 0, 0, 0, true);
      ic.scale.set(0.66, sy, 0.66);
      ic.userData.float = true; ic.userData.baseY = y; ic.userData.phase = ph;
    });

    return applyEnhancements(g, opts, { focusY: archY, haloR: 0.66, spreadY: 0.64, spreadR: 0.56 });
  }

  // ---------- 第 5 章 星塵要塞｜星塵星環聖杖（傳說級：紫金星辰桿＋不對稱金翼護爪＋雙層銳利 8 芒星晶核＋雙立體金星環＋能量青焰＋星塵碎晶） ----------
  const mObs = stdMat('#36226C', { r: 0.24, m: 0.64, em: '#1A0E46', ei: 0.34 });
  const mObsDk = stdMat('#201348', { r: 0.34, m: 0.56 });
  const mGold = stdMat('#FDD458', { r: 0.18, m: 0.80, em: '#9C6C0E', ei: 0.20 });
  const mRingGold = glowMat('#FFE67C', '#FFB824', 1.40, { r: 0.18, m: 0.72 });
  const mCyan = glowMat('#30EEFF', '#14D8FF', 2.00);
  const mStarShell = glowMat('#5CF4FF', '#20D8FF', 1.55, { r: 0.08, m: 0.10, op: 0.50 });
  const mCoreWhite = glowMat('#F8FFFF', '#7EFFFF', 2.85);
  const mSparkGold = glowMat('#FFF2A0', '#FFD238', 2.15);

  addStaffShaft(g, {
    mShaft: mObs, mMetal: mGold, mAccent: mCyan, mGem: mCyan, mPommel: mObsDk,
    spiralTurns: 3.4, spiralR: 0.078, spiralTube: 0.015, midGemY: 0.24, neckY: 0.64,
  });

  // 杖頸雕塑紫金星鑽護座（對照 scale_preview.png：菱形青鑽＋雙層金冠＋不對稱星翼護爪）
  place(extrude([[0, 0.22], [0.18, 0], [0, -0.17], [-0.18, 0]], 0.105, 0.012, 0.014), mGold, g, 0, 0.77, 0);
  place(extrude([[0, 0.17], [0.13, 0], [0, -0.13], [-0.13, 0]], 0.12, 0.008, 0.010), mObs, g, 0, 0.77, 0);
  place(new THREE.OctahedronGeometry(0.095, 0), mCoreWhite, g, 0, 0.77, 0, 0, 0, 0, true).scale.set(0.84, 1.38, 1.15);

  // 杖頸不對稱星辰羽翼護爪（左高右斜，延伸托起星環）
  makeWing(g, 1, mGold, mObs, { x: 0.12, y: 0.84, scale: 0.74, feathers: 3, spread: 0.24, tilt: 0.78 });
  makeWing(g, -1, mGold, mObs, { x: 0.12, y: 0.80, scale: 0.62, feathers: 3, spread: 0.24, tilt: 0.62 });

  // 傳說級星環聖杖核心（杖頭整體縮小約 25%，中心 y = 1.32，保留最華麗雙金星環＋內青光環＋雙層 8 芒星＋能量青焰＋7 顆星塵碎晶）
  const headY = 1.32;

  // 雙交叉厚實立體金色星環（直徑縮小約 26%，保留 4 顆星芒鉚釘與反向旋轉）
  const r1 = new THREE.Group(); r1.position.set(0, headY, 0); r1.rotation.set(0.96, 0.56, 0.44);
  const r1Mesh = place(new THREE.TorusGeometry(0.49, 0.036, 5, 18), mRingGold, r1, 0, 0, 0, 0, 0, 0, true);
  r1Mesh.scale.set(1.12, 0.88, 1);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    place(new THREE.OctahedronGeometry(0.052, 0), mSparkGold, r1, Math.cos(a) * 0.55, Math.sin(a) * 0.43, 0, 0, 0, 0, true);
  }
  r1.userData.spin = 0.85;
  g.add(r1);

  const r2 = new THREE.Group(); r2.position.set(0, headY, 0); r2.rotation.set(0.96, -0.56, -0.44);
  const r2Mesh = place(new THREE.TorusGeometry(0.49, 0.036, 5, 18), mRingGold, r2, 0, 0, 0, 0, 0, 0, true);
  r2Mesh.scale.set(1.12, 0.88, 1);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    place(new THREE.OctahedronGeometry(0.046, 0), mCyan, r2, Math.cos(a) * 0.55, Math.sin(a) * 0.43, 0, 0, 0, 0, true);
  }
  r2.userData.spin = -0.85;
  g.add(r2);

  // 第 3 層纖細青光符文內環
  const r3 = place(new THREE.TorusGeometry(0.37, 0.015, 4, 16), addGlowShellMat('#58F6FF', 0.72), g, 0, headY, 0, 0.24, 0.35, -0.20);
  r3.userData.spin = 1.45;

  // 雙層正中央銳利 8 芒星晶核心（縮小約 25%，依舊耀眼奪目）
  const starCoreG = new THREE.Group();
  starCoreG.position.set(0, headY, 0);
  starCoreG.userData.float = true; starCoreG.userData.baseY = headY; starCoreG.userData.floatAmp = 0.020; starCoreG.userData.noSpinY = true;
  // 實心熾亮內星
  place(extrude(starPts(8, 0.255, 0.082), 0.056, 0.008, 0.012), mCoreWhite, starCoreG, 0, 0, 0, 0, 0, 0, true);
  place(extrude(starPts(8, 0.24, 0.076), 0.056, 0.008, 0.012), mCoreWhite, starCoreG, 0, 0, 0, 0, Math.PI / 2, 0, true);
  // 半透明放大外星殼
  place(extrude(starPts(8, 0.36, 0.105), 0.076, 0.010, 0.014), mStarShell, starCoreG, 0, 0, 0, 0, 0, 0, true);
  place(extrude(starPts(8, 0.345, 0.098), 0.076, 0.010, 0.014), mStarShell, starCoreG, 0, 0, 0, 0, Math.PI / 2, 0, true);
  g.add(starCoreG);

  addPulsingHalo(g, new THREE.OctahedronGeometry(0.32, 0), '#38F0FF', 0.30, 0, headY, 0, 1.0, 1.0, 1.0, 0.4);

  // 2 條銳利收尖的藍色能量火焰絲帶（沿縮小後的星環外側優雅騰升）
  makeEnergyRibbon([
    new THREE.Vector3(-0.06, 0.86, 0.06),
    new THREE.Vector3(0.32, 1.04, 0.17),
    new THREE.Vector3(0.42, 1.40, -0.05),
    new THREE.Vector3(0.14, 1.76, 0.06),
    new THREE.Vector3(0.24, 1.92, 0.02),
  ], 0.044, mCyan, g);

  makeEnergyRibbon([
    new THREE.Vector3(0.06, 0.88, -0.06),
    new THREE.Vector3(-0.33, 1.12, -0.14),
    new THREE.Vector3(-0.41, 1.48, 0.10),
    new THREE.Vector3(-0.14, 1.80, -0.03),
    new THREE.Vector3(-0.03, 1.90, 0.02),
  ], 0.035, mCoreWhite, g);

  // 7 顆懸浮星塵金星與青晶碎晶
  addFloatingShards(g, [
    [-0.52, 1.44, 0.12, 0.044, 1.5, 0.0],
    [0.54, 1.38, -0.11, 0.044, 1.5, 0.9],
    [0.26, 1.78, 0.10, 0.042, 1.6, 1.8],
    [-0.29, 1.74, -0.08, 0.038, 1.6, 2.7],
    [-0.36, 0.96, 0.16, 0.038, 1.5, 3.6],
    [0.34, 0.98, -0.14, 0.038, 1.5, 4.5],
    [0.02, 1.92, 0.12, 0.036, 1.7, 5.4],
  ], mSparkGold, '#40F4FF');

  return applyEnhancements(g, opts, { focusY: headY, haloR: 0.66, spreadY: 0.66, spreadR: 0.56 });
}

// =========================================================================
// 四、法師魔法書：buildBook(ch, opts)  (ch = 1..5)
// 原點在書本握持中心 (0,0,0)；第 1～3 章合起來（封面朝 +Z），第 4～5 章翻開（攤開書頁朝 +Z 並有漂浮符文／光點）
// =========================================================================
function addClosedBookBase(g, { w = 0.46, h = 0.60, t = 0.15, mCover, mTrim, mPage, mRibbon }) {
  const halfT = t * 0.5;
  const covT = 0.028;
  // 封面與封底（略大於書頁）
  place(new THREE.BoxGeometry(w, h, covT), mCover, g, 0, 0, halfT - covT * 0.5);
  place(new THREE.BoxGeometry(w, h, covT), mCover, g, 0, 0, -halfT + covT * 0.5);
  // 圓弧感書脊（-X 側）
  place(new THREE.BoxGeometry(covT * 1.45, h, t), mCover, g, -w * 0.5 + covT * 0.35, 0, 0);
  // 書脊 3 道金屬凸肋
  [-0.18, 0, 0.18].forEach(ry => {
    place(new THREE.BoxGeometry(0.052, 0.036, t + 0.018), mTrim, g, -w * 0.5 + 0.012, ry, 0);
  });
  // 中間厚書頁塊（內縮於上下右緣）
  const pgW = w - 0.06, pgH = h - 0.05, pgT = t - covT * 1.85;
  place(new THREE.BoxGeometry(pgW, pgH, pgT), mPage, g, 0.014, 0, 0);
  // 頁面分層刻線（讓側面厚頁更有立體感）
  [-0.022, 0, 0.022].forEach(pz => {
    place(new THREE.BoxGeometry(0.008, pgH * 0.96, 0.006), mTrim, g, pgW * 0.5 + 0.015, 0, pz);
  });
  // 四角金屬包角（正反封面）
  const cornerGeo = extrude([[0, 0], [0.11, 0], [0.11, 0.032], [0.032, 0.032], [0.032, 0.11], [0, 0.11]], 0.022, 0.004, 0.004);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const cf = place(cornerGeo, mTrim, g, sx * (w * 0.5 - 0.004), sy * (h * 0.5 - 0.004), halfT + 0.004);
      cf.scale.set(-sx, -sy, 1);
      const cb = place(cornerGeo, mTrim, g, sx * (w * 0.5 - 0.004), sy * (h * 0.5 - 0.004), -halfT - 0.004);
      cb.scale.set(-sx, -sy, 1);
    }
  }
  // 封面外框線條
  const fw = w - 0.09, fh = h - 0.09, fz = halfT + 0.008;
  place(new THREE.BoxGeometry(fw, 0.02, 0.014), mTrim, g, 0.01, fh * 0.5, fz);
  place(new THREE.BoxGeometry(fw, 0.02, 0.014), mTrim, g, 0.01, -fh * 0.5, fz);
  place(new THREE.BoxGeometry(0.02, fh, 0.014), mTrim, g, 0.01 + fw * 0.5, 0, fz);
  place(new THREE.BoxGeometry(0.02, fh, 0.014), mTrim, g, 0.01 - fw * 0.5, 0, fz);
  // 右側金屬書扣
  place(new THREE.BoxGeometry(0.036, 0.10, t + 0.026), mTrim, g, w * 0.5 + 0.004, 0, 0);
  place(new THREE.BoxGeometry(0.07, 0.056, 0.022), mTrim, g, w * 0.5 - 0.022, 0, halfT + 0.01);
  // 書籤緞帶（底部露出）
  if (mRibbon) {
    const rib = extrude([[-0.032, 0.02], [0.032, 0.02], [0.032, -0.14], [0, -0.095], [-0.032, -0.14]], 0.012, 0.002, 0.002);
    place(rib, mRibbon, g, 0.04, -h * 0.5 + 0.01, 0.01, 0.08, 0, -0.06);
  }
  return { halfT, fz };
}

function addOpenBookBase(g, { wingW = 0.36, h = 0.58, openTilt = 0.54, mCover, mTrim, mPage, mPageHi, mRune }) {
  // 中央硬殼書脊（位於 z = -0.05）
  const spineZ = -0.055;
  place(new THREE.BoxGeometry(0.095, h + 0.02, 0.044), mCover, g, 0, 0, spineZ);
  [-0.20, 0, 0.20].forEach(ry => {
    place(new THREE.BoxGeometry(0.108, 0.034, 0.054), mTrim, g, 0, ry, spineZ - 0.004);
  });
  // 左右翻開書翼（朝 +Z 方向張開 V 字約 118°）
  [-1, 1].forEach(sd => {
    const wg = new THREE.Group();
    wg.position.set(sd * 0.038, 0, spineZ + 0.01);
    wg.rotation.y = -sd * openTilt;
    // 硬殼封面
    place(new THREE.BoxGeometry(wingW, h, 0.026), mCover, wg, sd * wingW * 0.5, 0, -0.014);
    // 金屬邊框與書翼外角裝飾
    place(new THREE.BoxGeometry(wingW + 0.016, 0.024, 0.034), mTrim, wg, sd * wingW * 0.5, h * 0.5 - 0.008, -0.014);
    place(new THREE.BoxGeometry(wingW + 0.016, 0.024, 0.034), mTrim, wg, sd * wingW * 0.5, -h * 0.5 + 0.008, -0.014);
    place(new THREE.BoxGeometry(0.024, h + 0.012, 0.034), mTrim, wg, sd * (wingW - 0.004), 0, -0.014);
    // 雙層厚書頁（下層厚頁塊＋上層微翹弧頁，從正面與側面皆看出厚實層次）
    place(new THREE.BoxGeometry(wingW - 0.032, h - 0.046, 0.042), mPage, wg, sd * (wingW * 0.48), 0, 0.020);
    place(new THREE.BoxGeometry(wingW - 0.055, h - 0.072, 0.018), mPageHi, wg, sd * (wingW * 0.45), 0, 0.047, 0, sd * 0.08, 0);
    // 書頁上發光符文橫列與邊角符紋
    [-0.14, -0.04, 0.06, 0.15].forEach((ry, idx) => {
      const rw = (idx % 2 === 0 ? 0.19 : 0.14);
      place(new THREE.BoxGeometry(rw, 0.023, 0.012), mRune, wg, sd * (wingW * 0.46), ry, 0.060, 0, sd * 0.08, 0, true);
    });
    g.add(wg);
  });

  // 偶爾自動翻頁的書頁片（每約 4 秒由右頁平順翻到左頁，靜止時隱藏避免重疊閃爍）
  const leafW = wingW - 0.075;
  const leafH = h - 0.082;
  const flipPivot = new THREE.Group();
  flipPivot.name = 'bookPageFlip';
  flipPivot.position.set(0, 0, spineZ + 0.068);
  flipPivot.rotation.y = -openTilt;
  flipPivot.visible = false;
  flipPivot.userData.pageFlip = { openTilt, period: 4.0, dur: 0.70, offset: 1.4 };
  place(new THREE.BoxGeometry(leafW, leafH, 0.008), mPageHi, flipPivot, leafW * 0.5, 0, 0);
  [-0.08, 0.07].forEach((ry, idx) => {
    const rw = idx === 0 ? 0.15 : 0.11;
    place(new THREE.BoxGeometry(rw, 0.015, 0.004), mRune, flipPivot, leafW * 0.5, ry, 0.006, 0, 0, 0, true);
    place(new THREE.BoxGeometry(rw, 0.015, 0.004), mRune, flipPivot, leafW * 0.5, ry, -0.006, 0, 0, 0, true);
  });
  g.add(flipPivot);
}

export function buildBook(ch = 1, opts = {}) {
  const c = Math.max(1, Math.min(5, Math.round(ch)));
  const g = new THREE.Group();
  g.name = `CustomBook_Ch${c}`;

  if (c === 1) {
    // ---------- 第 1 章 微光草原｜微光葉語魔導書（合起：翠綠精裝＋金藤葉飾＋中央發光翠綠寶石） ----------
    const mCover = stdMat('#2D7A44', { r: 0.48, m: 0.16, em: '#0E381B', ei: 0.18 });
    const mTrim = stdMat('#EBB844', { r: 0.28, m: 0.68 });
    const mLeaf = stdMat('#3CD668', { r: 0.34, m: 0.16, em: '#167532', ei: 0.32 });
    const mPage = stdMat('#F2E5C6', { r: 0.72, m: 0.05 });
    const mRibbon = stdMat('#C93A3A', { r: 0.58, m: 0.08 });
    const mGem = glowMat('#78FF7C', '#24E652', 1.65);

    const { fz } = addClosedBookBase(g, { w: 0.46, h: 0.60, t: 0.15, mCover, mTrim, mPage, mRibbon });
    // 四片黃金與翠綠葉冠圍繞中央寶石
    const leafGeo = extrude([[0, 0], [0.055, 0.045], [0.13, 0.14], [0.02, 0.11], [-0.02, 0.04]], 0.018, 0.004, 0.004);
    for (let i = 0; i < 4; i++) {
      place(leafGeo, i % 2 === 0 ? mLeaf : mTrim, g, 0.01, 0.01, fz + 0.006, 0, 0, i * Math.PI / 2 + Math.PI / 4);
    }
    // 中央八角金框與發光菱形翠綠寶石
    place(new THREE.TorusGeometry(0.105, 0.018, 5, 8), mTrim, g, 0.01, 0.01, fz + 0.016);
    place(new THREE.OctahedronGeometry(0.088, 0), mGem, g, 0.01, 0.01, fz + 0.026, 0, 0, 0, true).scale.set(0.86, 1.25, 0.55);
    place(new THREE.OctahedronGeometry(0.115, 0), addGlowShellMat('#70FF8A', 0.36), g, 0.01, 0.01, fz + 0.028).scale.set(0.88, 1.25, 0.55);
    // 上下葉芽微光符點
    place(new THREE.OctahedronGeometry(0.032, 0), mGem, g, 0.01, 0.21, fz + 0.014, 0, 0, 0, true).scale.set(0.8, 1.2, 0.5);
    place(new THREE.OctahedronGeometry(0.032, 0), mGem, g, 0.01, -0.19, fz + 0.014, 0, 0, 0, true).scale.set(0.8, 1.2, 0.5);

    applyPlusSurface(g, opts);
    return applyEnhancements(g, opts, { focusY: 0.01, focusZ: 0.12, haloR: 0.36, spreadY: 0.36, spreadR: 0.34 });
  }

  if (c === 2) {
    // ---------- 第 2 章 糖霜森林｜糖霜霓虹魔導書（合起：深紫黑皮＋薄荷與粉紫糖晶棱框＋霓虹魔晶核心） ----------
    const mCover = stdMat('#2B175A', { r: 0.34, m: 0.42, em: '#16093A', ei: 0.24 });
    const mTrim = stdMat('#D996F2', { r: 0.24, m: 0.72 });
    const mPage = stdMat('#F0E4FA', { r: 0.62, m: 0.10 });
    const mRibbon = stdMat('#FF46B8', { r: 0.42, m: 0.18, em: '#8A125C', ei: 0.3 });
    const mMint = glowMat('#40FFE4', '#14F0D2', 1.65);
    const mPink = glowMat('#FF5AD6', '#FF1EA8', 1.75);

    const { fz } = addClosedBookBase(g, { w: 0.46, h: 0.61, t: 0.155, mCover, mTrim, mPage, mRibbon });
    // 菱形霓虹薄荷符文框
    place(new THREE.TorusGeometry(0.145, 0.016, 4, 4), mMint, g, 0.01, 0.01, fz + 0.014, 0, 0, 0, true);
    // 四角向外伸展的薄荷與粉紅糖晶尖刺
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], i) => {
      const sh = place(new THREE.ConeGeometry(0.030, 0.12, 4), i % 2 === 0 ? mMint : mPink, g,
        0.01 + sx * 0.13, 0.01 + sy * 0.16, fz + 0.016, 0, 0, -sx * (sy > 0 ? 0.62 : 2.52), true);
      sh.scale.z = 0.55;
    });
    // 中央霓虹粉紫糖晶寶石
    place(new THREE.OctahedronGeometry(0.095, 0), mPink, g, 0.01, 0.01, fz + 0.028, 0, 0, 0, true).scale.set(0.84, 1.32, 0.6);
    place(new THREE.OctahedronGeometry(0.128, 0), addGlowShellMat('#FF52C8', 0.42), g, 0.01, 0.01, fz + 0.030).scale.set(0.86, 1.32, 0.6);

    applyPlusSurface(g, opts);
    return applyEnhancements(g, opts, { focusY: 0.01, focusZ: 0.13, haloR: 0.38, spreadY: 0.38, spreadR: 0.36 });
  }

  if (c === 3) {
    // ---------- 第 3 章 晶鹽沙海｜沙海烈日魔導書（合起：赭紅金雕書皮＋烈日日輪放射紋＋琥珀太陽寶石） ----------
    const mCover = stdMat('#9E2A1A', { r: 0.40, m: 0.28, em: '#3A0C06', ei: 0.20 });
    const mGold = stdMat('#F4BD3C', { r: 0.24, m: 0.78 });
    const mPage = stdMat('#F6E5C0', { r: 0.68, m: 0.08 });
    const mRibbon = stdMat('#D97E1A', { r: 0.48, m: 0.25 });
    const mSun = glowMat('#FFE470', '#FF8E1A', 1.80);

    const { fz } = addClosedBookBase(g, { w: 0.48, h: 0.62, t: 0.16, mCover, mTrim: mGold, mPage, mRibbon });
    // 中央日輪金環＋8 道烈日金芒
    place(new THREE.TorusGeometry(0.115, 0.020, 5, 12), mGold, g, 0.01, 0.01, fz + 0.016);
    const rayGeo = new THREE.ConeGeometry(0.026, 0.095, 4);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = place(rayGeo, mGold, g, 0.01 + Math.cos(a) * 0.15, 0.01 + Math.sin(a) * 0.15, fz + 0.014, 0, 0, a - Math.PI / 2);
      r.scale.z = 0.55;
    }
    // 烈日琥珀寶石核心
    place(new THREE.IcosahedronGeometry(0.088, 0), mSun, g, 0.01, 0.01, fz + 0.028, 0, 0, 0, true).scale.set(1, 1, 0.58);
    place(new THREE.IcosahedronGeometry(0.125, 0), addGlowShellMat('#FFB830', 0.42), g, 0.01, 0.01, fz + 0.030).scale.set(1, 1, 0.58);
    // 上下沙漠幾何金紋
    place(new THREE.BoxGeometry(0.22, 0.022, 0.014), mSun, g, 0.01, 0.225, fz + 0.012, 0, 0, 0, true);
    place(new THREE.BoxGeometry(0.22, 0.022, 0.014), mSun, g, 0.01, -0.205, fz + 0.012, 0, 0, 0, true);

    applyPlusSurface(g, opts);
    return applyEnhancements(g, opts, { focusY: 0.01, focusZ: 0.13, haloR: 0.40, spreadY: 0.40, spreadR: 0.36 });
  }

  if (c === 4) {
    // ---------- 第 4 章 雪絨高地｜極霜星輝魔導書（翻開：冰藍銀白硬殼＋發光冰晶雪花符陣＋暖金星燈與漂浮霜點） ----------
    const mCover = stdMat('#2D7EC4', { r: 0.28, m: 0.45, em: '#0E335C', ei: 0.25 });
    const mTrim = stdMat('#D4EEFF', { r: 0.20, m: 0.78 });
    const mPage = stdMat('#B4D8F5', { r: 0.62, m: 0.08 });
    const mPageHi = stdMat('#D2ECFF', { r: 0.54, m: 0.06, em: '#2678B8', ei: 0.14 });
    const mIce = glowMat('#6CEEFF', '#18B8FF', 1.80);
    const mLantern = glowMat('#FFE88A', '#FF9F24', 1.95);

    addOpenBookBase(g, { wingW: 0.36, h: 0.56, openTilt: 0.54, mCover, mTrim, mPage, mPageHi, mRune: mIce });

    // 書頁上方懸浮旋轉冰晶雪花符文環＋暖金星燈核心
    const sigil = new THREE.Group();
    sigil.position.set(0, 0.03, 0.29);
    sigil.userData.float = true; sigil.userData.baseY = 0.03; sigil.userData.floatAmp = 0.024; sigil.userData.noSpinY = true;
    const ring = new THREE.Group();
    ring.userData.spin = 0.75; ring.userData.spinAxis = 'z';
    place(new THREE.TorusGeometry(0.145, 0.014, 4, 12), mIce, ring, 0, 0, 0, 0, 0, 0, true);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sp = place(new THREE.ConeGeometry(0.022, 0.082, 4), mIce, ring, Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0, 0, 0, a - Math.PI / 2, true);
      sp.scale.z = 0.5;
    }
    sigil.add(ring);
    // 中央暖金星燈菱晶（呼應第 4 章冰霜暖燈主題）
    place(new THREE.OctahedronGeometry(0.068, 0), mLantern, sigil, 0, 0, 0.02, 0, 0, 0, true).scale.set(0.85, 1.2, 0.75);
    place(new THREE.OctahedronGeometry(0.105, 0), addGlowShellMat('#70EAFF', 0.38), sigil, 0, 0, 0.02);
    g.add(sigil);

    // 漂浮冰晶符文光點
    addFloatingShards(g, [
      [-0.22, 0.18, 0.29, 0.026, 1.5, 0.2],
      [0.22, 0.16, 0.29, 0.026, 1.5, 1.5],
      [-0.18, -0.14, 0.28, 0.022, 1.4, 2.8],
      [0.19, -0.13, 0.28, 0.022, 1.4, 4.1],
      [0, 0.27, 0.31, 0.024, 1.6, 5.2],
    ], mIce, '#80F2FF');

    applyPlusSurface(g, opts);
    return applyEnhancements(g, opts, { focusY: 0.03, focusZ: 0.26, haloR: 0.35, spreadY: 0.36, spreadR: 0.34 });
  }

  // ---------- 第 5 章 星塵要塞｜星塵天穹聖典（翻開：星夜藍紫＋帝王金羽翼飾框＋雙層旋轉星環＋八芒星輝與漂浮星塵） ----------
  const mCover = stdMat('#25186A', { r: 0.26, m: 0.56, em: '#120A42', ei: 0.30 });
  const mGold = stdMat('#F6C642', { r: 0.22, m: 0.84, em: '#5C3B08', ei: 0.24 });
  const mPage = stdMat('#B8C2F4', { r: 0.58, m: 0.10 });
  const mPageHi = stdMat('#D5DCFF', { r: 0.50, m: 0.08, em: '#3442A8', ei: 0.16 });
  const mCyan = glowMat('#64F0FF', '#12CCFF', 2.00);
  const mStarGold = glowMat('#FFE578', '#FFB824', 1.80);

  addOpenBookBase(g, { wingW: 0.38, h: 0.60, openTilt: 0.52, mCover, mTrim: mGold, mPage, mPageHi, mRune: mCyan });

  // 書頁上方懸浮雙層旋轉星環＋八芒青藍星辰
  const celestial = new THREE.Group();
  celestial.position.set(0, 0.04, 0.31);
  celestial.userData.float = true; celestial.userData.baseY = 0.04; celestial.userData.floatAmp = 0.026; celestial.userData.noSpinY = true;

  const r1 = place(new THREE.TorusGeometry(0.175, 0.015, 5, 18), mGold, celestial, 0, 0, 0, 0.42, 0.32, 0, true);
  r1.userData.spin = 0.9; r1.userData.spinAxis = 'z';
  const r2 = place(new THREE.TorusGeometry(0.135, 0.012, 4, 16), mCyan, celestial, 0, 0, 0, -0.48, -0.35, 0, true);
  r2.userData.spin = -1.2; r2.userData.spinAxis = 'z';

  const starGeo = extrude(starPts(8, 0.105, 0.036), 0.024, 0.004, 0.005);
  const star = place(starGeo, mCyan, celestial, 0, 0, 0.02, 0, 0, 0, true);
  star.userData.spin = 0.6; star.userData.spinAxis = 'z';
  place(new THREE.OctahedronGeometry(0.125, 0), addGlowShellMat('#60EEFF', 0.40), celestial, 0, 0, 0.02);
  g.add(celestial);

  // 漂浮星塵光點（金星＋青星交錯）
  addFloatingShards(g, [
    [-0.25, 0.21, 0.31, 0.028, 1.55, 0.0],
    [0.25, 0.20, 0.31, 0.028, 1.55, 1.1],
    [-0.22, -0.15, 0.30, 0.024, 1.45, 2.2],
    [0.22, -0.15, 0.30, 0.024, 1.45, 3.3],
    [0, 0.30, 0.34, 0.026, 1.65, 4.4],
    [0, -0.22, 0.31, 0.022, 1.5, 5.5],
  ], mStarGold, '#50F0FF');

  applyPlusSurface(g, opts);
  return applyEnhancements(g, opts, { focusY: 0.04, focusZ: 0.28, haloR: 0.38, spreadY: 0.38, spreadR: 0.36 });
}

// 統計 Group 總三角形數（驗證 iPad 效能預算 < 1800）
export function countTriangles(root) {
  let tris = 0;
  root.traverse(o => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry;
    tris += g.index ? g.index.count / 3 : (g.attributes.position ? g.attributes.position.count / 3 : 0);
  });
  return Math.round(tris);
}
