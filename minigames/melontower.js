// 小遊戲 6：🍉 頭頂瓜塔疊高高（melontower）— 僅在 BETA 開啟時運作
// 撿西瓜疊在頭頂走回中央籃子交貨（疊越高倍率越高），急轉或急停會讓瓜塔搖晃，格擋可穩住塔，普攻趕走偷啄烏鴉，後段出現彈跳金瓜！
import * as THREE from 'three';

export const id = 'melontower';
export const attackLocked = false;
export const cameraConfig = { zoom: 1.26, centerBias: 0.55, zOff: -0.25 };

const DURATION = 90;
const MAX_FALLS = 3;
const MAX_STACK = 6;
const BASKET_R = 2.65;
const PLAY_R = 11.4;
const GOLD_START_T = 35;

const SKILL_BTN_IDS = ['b-s1', 'b-s2', 'b-s3', 'b-s4', 'b-s5', 'b-s6'];
const LOCKED_SKILL_KEYS = new Set(['KeyU', 'KeyI', 'KeyO', 'KeyP', 'KeyY', 'KeyT']);

// 疊高倍率（1～6 顆）
const STACK_MUL = [1, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5];

// 第 1～5 章難度曲線（1/2/3 星門檻、搖晃靈敏度、烏鴉間隔、最多同時烏鴉數）
const CH_CFG = [
  { stars: [95,  145, 190], swayMul: 1.04, crowGap: 9.8, maxCrows: 1, crowSpd: 3.9 },
  { stars: [105, 156, 202], swayMul: 1.10, crowGap: 8.8, maxCrows: 1, crowSpd: 4.15 },
  { stars: [115, 168, 214], swayMul: 1.16, crowGap: 7.9, maxCrows: 2, crowSpd: 4.4 },
  { stars: [125, 180, 226], swayMul: 1.22, crowGap: 7.2, maxCrows: 2, crowSpd: 4.65 },
  { stars: [135, 192, 238], swayMul: 1.28, crowGap: 6.6, maxCrows: 2, crowSpd: 4.9 },
];

function cfgOf(ch) {
  return CH_CFG[Math.max(0, Math.min(CH_CFG.length - 1, (ch || 1) - 1))];
}

function setSkillLock(active, pl, locked) {
  if (locked) {
    if (active._mtSkillLocked) return;
    active._mtSkillLocked = true;
    if (pl) {
      active._mtOrigSl = pl.sl;
      active._mtPlayer = pl;
      pl.sl = {};
    }
    active._mtBtnSnap = [];
    for (const bid of SKILL_BTN_IDS) {
      const b = document.getElementById(bid);
      if (!b) continue;
      active._mtBtnSnap.push({ el: b, disabled: b.disabled });
      b.classList.add('sp-disabled', 'sp-skill-lock');
      b.disabled = true;
      b.setAttribute('aria-disabled', 'true');
    }
    active._mtKeyGuard = (e) => {
      if (LOCKED_SKILL_KEYS.has(e.code)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    window.addEventListener('keydown', active._mtKeyGuard, true);
  } else {
    if (!active._mtSkillLocked) return;
    active._mtSkillLocked = false;
    const targetPl = active._mtPlayer || pl;
    if (targetPl && active._mtOrigSl) targetPl.sl = active._mtOrigSl;
    active._mtOrigSl = null;
    active._mtPlayer = null;
    if (active._mtBtnSnap) {
      for (const s of active._mtBtnSnap) {
        s.el.classList.remove('sp-disabled', 'sp-skill-lock');
        s.el.disabled = s.disabled;
        s.el.removeAttribute('aria-disabled');
      }
      active._mtBtnSnap = null;
    }
    if (active._mtKeyGuard) {
      window.removeEventListener('keydown', active._mtKeyGuard, true);
      active._mtKeyGuard = null;
    }
  }
}

function getMelonTex(api, isGold) {
  const key = isGold ? 'mt_melon_gold' : 'mt_melon_green';
  return api.cachedTex(key, 256, (g, S) => {
    const bg = g.createLinearGradient(0, 0, 0, S);
    if (isGold) {
      bg.addColorStop(0, '#ffe878');
      bg.addColorStop(0.5, '#ffcb32');
      bg.addColorStop(1, '#e69b18');
    } else {
      bg.addColorStop(0, '#46c258');
      bg.addColorStop(0.5, '#2e9e44');
      bg.addColorStop(1, '#1f7a32');
    }
    g.fillStyle = bg;
    g.fillRect(0, 0, S, S);
    const stripeCol = isGold ? '#fff5b4' : '#10491e';
    const edgeCol = isGold ? 'rgba(255, 168, 24, 0.45)' : 'rgba(130, 232, 138, 0.30)';
    const stripes = 8;
    for (let i = 0; i < stripes; i++) {
      const cx = (i + 0.5) * (S / stripes);
      // 淡色細邊讓條紋更立體
      g.fillStyle = edgeCol;
      g.beginPath();
      g.moveTo(cx - 12, 0);
      for (let y = 0; y <= S; y += 16) g.lineTo(cx - 11 + Math.sin(y * 0.14 + i) * 5.5, y);
      for (let y = S; y >= 0; y -= 16) g.lineTo(cx + 11 + Math.sin(y * 0.14 + i) * 5.5, y);
      g.closePath();
      g.fill();

      g.fillStyle = stripeCol;
      g.beginPath();
      g.moveTo(cx - 8, 0);
      for (let y = 0; y <= S; y += 16) g.lineTo(cx - 7.5 + Math.sin(y * 0.14 + i) * 5.5, y);
      for (let y = S; y >= 0; y -= 16) g.lineTo(cx + 7.5 + Math.sin(y * 0.14 + i) * 5.5, y);
      g.closePath();
      g.fill();
    }
    // 柔和高光點綴
    if (isGold) {
      g.fillStyle = 'rgba(255,255,255,0.62)';
      for (let i = 0; i < 20; i++) {
        const x = (i * 47 + 19) % S;
        const y = (i * 83 + 31) % S;
        const r = 3 + (i % 3) * 1.5;
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      }
    } else {
      g.fillStyle = 'rgba(220,255,220,0.18)';
      g.fillRect(0, S * 0.18, S, S * 0.16);
    }
  });
}

function getBasketTex(api) {
  return api.cachedTex('mt_basket_weave', 256, (g, S) => {
    g.fillStyle = '#9a5d26';
    g.fillRect(0, 0, S, S);
    const cell = 24;
    for (let row = 0; row * cell < S; row++) {
      for (let col = 0; col * cell < S; col++) {
        const x = col * cell, y = row * cell;
        const alt = (row + col) % 2 === 0;
        g.fillStyle = alt ? '#c98842' : '#ab6b2c';
        g.fillRect(x + 2, y + 2, cell - 4, cell - 4);
        g.fillStyle = alt ? '#dfa15a' : '#be7c39';
        g.fillRect(x + 4, y + 4, cell - 8, (cell - 8) * 0.45);
      }
    }
    g.strokeStyle = 'rgba(72, 38, 12, 0.55)';
    g.lineWidth = 2.5;
    for (let y = 0; y <= S; y += cell) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke();
    }
    for (let x = 0; x <= S; x += cell) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, S); g.stroke();
    }
  });
}

let sharedMelonGeo = null;
let sharedStemGeo = null;
let sharedLeafGeo = null;
function getMelonGeo() {
  if (!sharedMelonGeo) sharedMelonGeo = new THREE.SphereGeometry(0.46, 16, 12);
  return sharedMelonGeo;
}
function getStemGeo() {
  if (!sharedStemGeo) sharedStemGeo = new THREE.CylinderGeometry(0.038, 0.058, 0.19, 6);
  return sharedStemGeo;
}
function getLeafGeo() {
  if (!sharedLeafGeo) sharedLeafGeo = new THREE.SphereGeometry(0.11, 7, 5);
  return sharedLeafGeo;
}

function buildMelonUnit(api, isGold, scale = 1.0) {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({
    color: isGold ? '#fff4be' : '#e4ffe2',
    map: getMelonTex(api, isGold),
    emissive: isGold ? '#ff9d00' : '#0a2410',
    emissiveIntensity: isGold ? 0.36 : 0.12,
  });
  mat.userData = { sharedMap: true };
  const body = new THREE.Mesh(getMelonGeo(), mat);
  body.userData.sharedGeo = true;
  body.scale.set(1.06 * scale, 0.92 * scale, 1.06 * scale);
  g.add(body);

  const stemMat = api.lam(isGold ? '#ffea68' : '#2a6e24', '#102408', 0.16);
  const stem = new THREE.Mesh(getStemGeo(), stemMat);
  stem.userData.sharedGeo = true;
  stem.position.y = 0.44 * scale;
  stem.rotation.z = 0.28;
  g.add(stem);

  const leafMat = api.lam(isGold ? '#fff28c' : '#4ec448', isGold ? '#b07800' : '#143812', 0.18);
  const leaf = new THREE.Mesh(getLeafGeo(), leafMat);
  leaf.userData.sharedGeo = true;
  leaf.scale.set(1.45 * scale, 0.28 * scale, 0.85 * scale);
  leaf.position.set(0.13 * scale, 0.47 * scale, 0.04 * scale);
  leaf.rotation.set(0.18, 0.3, -0.35);
  g.add(leaf);

  g.userData = { body, mat, isGold, baseEm: isGold ? 0xff9d00 : 0x0a2410, baseEi: isGold ? 0.36 : 0.12 };
  return g;
}

function buildGroundMelon(api, isGold) {
  const g = new THREE.Group();
  const unit = buildMelonUnit(api, isGold, isGold ? 1.12 : 1.0);
  unit.position.y = 0.46;
  g.add(unit);

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.58, 0.96, 22),
    api.glowMat(isGold ? '#ffe458' : '#76f28a', isGold ? 0.85 : 0.62, isGold)
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.06;
  g.add(halo);

  g.userData = { unit, halo };
  return g;
}

function buildBasket(api) {
  const g = new THREE.Group();
  const bMat = new THREE.MeshLambertMaterial({
    color: '#ecc082',
    map: getBasketTex(api),
    emissive: '#3a1d06',
    emissiveIntensity: 0.16,
    side: THREE.DoubleSide,
  });
  bMat.userData = { sharedMap: true };

  // 大交貨藤編籃身＋上下加強藤條＋雙側提把＋稻草內襯
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.12, 0.96, 20, 1, true), bMat);
  wall.position.y = 0.48;
  g.add(wall);

  const bottom = new THREE.Mesh(new THREE.CircleGeometry(1.14, 20), api.lam('#cfa250', '#382208', 0.14));
  bottom.rotation.x = -Math.PI / 2;
  bottom.position.y = 0.14;
  g.add(bottom);

  const rimMat = api.lam('#dda054', '#4a260a', 0.16);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.14, 8, 24), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.95;
  g.add(rim);

  const baseRim = new THREE.Mesh(new THREE.TorusGeometry(1.13, 0.09, 7, 22), api.lam('#a8692c', '#2e1606', 0.14));
  baseRim.rotation.x = Math.PI / 2;
  baseRim.position.y = 0.09;
  g.add(baseRim);

  // 兩側藤編提把
  const handleGeo = new THREE.TorusGeometry(0.32, 0.075, 7, 14, Math.PI);
  for (const sx of [-1, 1]) {
    const h = new THREE.Mesh(handleGeo, rimMat);
    h.position.set(sx * 1.48, 0.92, 0);
    h.rotation.y = Math.PI / 2;
    h.rotation.z = sx * -0.22;
    g.add(h);
  }

  // 地面交貨光圈（走進這個圈內自動把整座瓜塔交貨得分）
  const zone = new THREE.Mesh(
    new THREE.RingGeometry(BASKET_R - 0.28, BASKET_R, 36),
    api.glowMat('#7cff9a', 0.72, false)
  );
  zone.rotation.x = -Math.PI / 2;
  zone.position.y = 0.06;
  g.add(zone);

  const zoneFill = new THREE.Mesh(
    new THREE.CircleGeometry(BASKET_R - 0.28, 32),
    new THREE.MeshBasicMaterial({ color: '#46d872', transparent: true, opacity: 0.14, depthWrite: false })
  );
  zoneFill.rotation.x = -Math.PI / 2;
  zoneFill.position.y = 0.04;
  g.add(zoneFill);

  // 籃中累積的裝飾西瓜群組
  const pile = new THREE.Group();
  g.add(pile);

  g.userData = { zone, zoneFill, pile };
  return g;
}

function buildCrowMesh(api) {
  const g = new THREE.Group();
  const modelHost = new THREE.Group();
  g.add(modelHost);

  const ud = { wL: null, wR: null, shadowRing: null, isGlb: false };

  const buildProcCrow = (fb) => {
    const darkMat = api.lam('#252038', '#461e52', 0.22);

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), darkMat);
    body.scale.set(0.85, 0.78, 1.25);
    fb.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), darkMat);
    head.position.set(0, 0.22, 0.36);
    fb.add(head);

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 6), api.lam('#ffb830', '#a85200', 0.2));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.18, 0.68);
    fb.add(beak);

    const eyeGeo = new THREE.SphereGeometry(0.06, 6, 6);
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#ff4455' });
    const eL = new THREE.Mesh(eyeGeo, eyeMat); eL.position.set(-0.12, 0.28, 0.56);
    const eR = new THREE.Mesh(eyeGeo, eyeMat); eR.position.set(0.12, 0.28, 0.56);
    fb.add(eL, eR);

    const wingGeo = new THREE.BoxGeometry(0.75, 0.08, 0.44);
    const wL = new THREE.Mesh(wingGeo, darkMat); wL.position.set(-0.52, 0.08, 0);
    const wR = new THREE.Mesh(wingGeo, darkMat); wR.position.set(0.52, 0.08, 0);
    fb.add(wL, wR);

    ud.wL = wL;
    ud.wR = wR;
    ud.isGlb = false;
  };

  if (api.mountSpecialGlb) {
    api.mountSpecialGlb(modelHost, 'mg_crow', buildProcCrow, null, (glb) => {
      glb.position.y = -0.62;
      let wL = null, wR = null;
      glb.traverse(o => {
        if (o.name === 'wing_l') wL = o;
        else if (o.name === 'wing_r') wR = o;
      });
      ud.wL = wL;
      ud.wR = wR;
      ud.isGlb = true;
    });
  } else {
    buildProcCrow(modelHost);
  }

  // 地面紅影預警圈
  const shadowRing = new THREE.Mesh(
    new THREE.RingGeometry(0.52, 0.80, 18),
    api.glowMat('#ff5268', 0.72, false)
  );
  shadowRing.rotation.x = -Math.PI / 2;
  shadowRing.position.y = -2.1;
  g.add(shadowRing);

  ud.shadowRing = shadowRing;
  g.userData = ud;
  return g;
}

function buildDangerSignTex(api) {
  return api.cachedTex('mt_warn_excl', 128, (g, S) => {
    g.clearRect(0, 0, S, S);
    g.fillStyle = '#ff384c';
    g.beginPath();
    g.arc(S / 2, S / 2, 50, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = '#fff5d0';
    g.stroke();
    g.fillStyle = '#ffffff';
    g.font = 'bold 74px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('!', S / 2, S / 2 + 4);
  });
}

function currentStars(score, cfg) {
  const [s1, s2, s3] = cfg.stars;
  return score >= s3 ? 3 : score >= s2 ? 2 : score >= s1 ? 1 : 0;
}

function stackPreviewPts(stack) {
  if (!stack || !stack.length) return 0;
  let base = 0;
  for (const m of stack) base += m.gold ? 4 : 2;
  const mul = STACK_MUL[Math.min(stack.length, MAX_STACK)] || 1;
  return Math.round(base * mul);
}

function refreshHud(active, api) {
  const cfg = active.mtCfg;
  const [s1, s2, s3] = cfg.stars;
  const rem = Math.max(0, DURATION - active.elapsed);
  const st = currentStars(active.mtScore, cfg);
  const starMarks = '★'.repeat(st) + '☆'.repeat(3 - st);
  const n = active.mtStack.length;
  const mul = n > 0 ? STACK_MUL[Math.min(n, MAX_STACK)] : 1;
  const carryTxt = n > 0 ? `頭頂 ${n} 顆（×${mul.toFixed(1)}＝+${stackPreviewPts(active.mtStack)}）` : '去撿西瓜！';
  const hearts = '🍉'.repeat(Math.max(0, MAX_FALLS - active.mtFalls)) + '💥'.repeat(Math.min(MAX_FALLS, active.mtFalls));
  api.setHud(
    `🍉 頭頂瓜塔｜<b>${active.mtScore} 分</b> ${starMarks}｜${api.fmtMMSS(rem)}`,
    api.clamp(active.mtScore / s3, 0, 1),
    `${carryTxt}｜機會 ${hearts}｜目標 ★${s1} ★★${s2} ★★★${s3}`
  );
}

function spawnGroundMelon(active, api, forceGold = false) {
  const { ctx, rand } = api;
  const pl = ctx.getPlayer();
  let bx = 6, bz = 0, bestSc = -1e9;
  for (let tries = 0; tries < 22; tries++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(4.8, PLAY_R - 0.6);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    let minOther = 99;
    for (const m of active.mtGround) {
      const d = Math.hypot(m.x - x, m.z - z);
      if (d < minOther) minOther = d;
    }
    const pd = pl ? Math.hypot(pl.pos.x - x, pl.pos.z - z) : 6;
    const sc = Math.min(minOther, 5.5) * 1.6 + Math.min(pd, 8.0) * 0.5 + (minOther > 3.2 ? 3 : -4);
    if (sc > bestSc) { bestSc = sc; bx = x; bz = z; }
  }
  const mesh = buildGroundMelon(api, forceGold);
  mesh.position.set(bx, 0, bz);
  ctx.scene.add(mesh);
  active.mtGround.push({
    x: bx, z: bz,
    gold: forceGold,
    phase: rand(0, Math.PI * 2),
    age: 0,
    life: forceGold ? 16 : 999,
    mesh,
  });
}

function addBasketVisualMelon(active, api, isGold) {
  if (!active.mtBasket) return;
  const pile = active.mtBasket.userData.pile;
  if (pile.children.length >= 10) return;
  const idx = pile.children.length;
  const unit = buildMelonUnit(api, isGold, 0.72);
  const ringIdx = idx < 6 ? idx : idx - 6;
  const layer = idx < 6 ? 0 : 1;
  const a = (ringIdx / (layer === 0 ? 6 : 4)) * Math.PI * 2 + layer * 0.5;
  const r = layer === 0 ? 0.65 : 0.34;
  unit.position.set(Math.cos(a) * r, 0.48 + layer * 0.45, Math.sin(a) * r);
  pile.add(unit);
}

function rebuildTowerMeshes(active, api) {
  const grp = active.mtTowerGrp;
  if (!grp) return;
  while (grp.children.length) {
    const c = grp.children[grp.children.length - 1];
    grp.remove(c);
    api.disposeObj(c);
  }
  for (let i = 0; i < active.mtStack.length; i++) {
    const it = active.mtStack[i];
    const u = buildMelonUnit(api, it.gold, 1.02 - i * 0.025);
    u.position.y = i * 0.82;
    grp.add(u);
    it.mesh = u;
  }
}

function toppleTower(active, api, reason = '搖晃過度') {
  const { ctx, rand } = api;
  const pl = ctx.getPlayer();
  if (!active.mtStack.length) return;

  const px = pl ? pl.pos.x : 0;
  const pz = pl ? pl.pos.z : 0;
  const tLen = Math.hypot(active.mtTiltX, active.mtTiltZ) || 1;
  const dirX = active.mtTiltX / tLen;
  const dirZ = active.mtTiltZ / tLen;

  // 每顆西瓜搞笑滾落四散
  for (let i = 0; i < active.mtStack.length; i++) {
    const it = active.mtStack[i];
    const rollMesh = buildMelonUnit(api, it.gold, 0.90);
    const startY = 2.35 + i * 0.76;
    rollMesh.position.set(px + active.mtTiltX * (0.4 + i * 0.32), startY, pz + active.mtTiltZ * (0.4 + i * 0.32));
    ctx.scene.add(rollMesh);
    const spread = rand(-0.9, 0.9);
    const ang = Math.atan2(dirZ, dirX) + spread;
    const spd = rand(3.5, 6.8) + i * 0.6;
    active.mtRolling.push({
      mesh: rollMesh,
      vx: Math.cos(ang) * spd,
      vy: rand(2.6, 5.2) + i * 0.4,
      vz: Math.sin(ang) * spd,
      rx: rand(-7, 7),
      rz: rand(-7, 7),
      life: 2.1,
      gold: it.gold,
    });
  }

  active.mtStack = [];
  rebuildTowerMeshes(active, api);
  active.mtTiltX = 0;
  active.mtTiltZ = 0;
  active.mtTiltVx = 0;
  active.mtTiltVz = 0;
  active.mtOverT = 0;
  active.mtFalls++;

  ctx.burst(new THREE.Vector3(px, 2.2, pz), '#7ef28a', 20, 6.0);
  ctx.ring(new THREE.Vector3(px, 0.12, pz), '#ff5868', 3.2, 0.45);
  ctx.floatText(`💥 瓜塔倒啦！（${active.mtFalls}/${MAX_FALLS}）`, new THREE.Vector3(px, 2.0, pz), 'hurt');
  ctx.edgeFlash();
  ctx.AU.sfx('boom');

  if (active.mtFalls >= MAX_FALLS) {
    active.mtEndDelay = 1.05;
    active.mtNoticeTxt = '🍉 瓜塔連倒 3 次！準備結算成績！';
    active.mtNoticeT = 2.0;
  } else {
    active.mtNoticeTxt = `💦 瓜塔滾落了！剩 ${MAX_FALLS - active.mtFalls} 次機會`;
    active.mtNoticeT = 2.0;
  }
  refreshHud(active, api);
}

function spawnCrow(active, api) {
  const { ctx, rand } = api;
  const a = rand(0, Math.PI * 2);
  const r = PLAY_R + 2.4;
  const mesh = buildCrowMesh(api);
  mesh.position.set(Math.cos(a) * r, 2.2, Math.sin(a) * r);
  ctx.scene.add(mesh);
  active.mtCrows.push({
    x: mesh.position.x,
    z: mesh.position.z,
    y: 2.2,
    state: 'chase', // 'chase' | 'flee'
    vx: 0, vz: 0,
    phase: rand(0, Math.PI * 2),
    age: 0,
    mesh,
  });
  ctx.AU.sfx('miss');
}

function scareCrow(active, crow, api, hitByPlayer = true) {
  if (!crow || crow.state === 'flee') return false;
  const { ctx } = api;
  const pl = ctx.getPlayer();
  crow.state = 'flee';
  const dx = crow.x - (pl ? pl.pos.x : 0);
  const dz = crow.z - (pl ? pl.pos.z : 0);
  const L = Math.hypot(dx, dz) || 1;
  crow.vx = (dx / L) * 11.5;
  crow.vz = (dz / L) * 11.5;
  if (hitByPlayer) {
    active.mtScore += 2;
    active.mtCrowsScared++;
    ctx.burst(new THREE.Vector3(crow.x, 1.8, crow.z), '#ffe878', 14, 5.2);
    ctx.ring(new THREE.Vector3(crow.x, 0.2, crow.z), '#ffe478', 2.2, 0.32);
    ctx.floatText('🐦 趕跑烏鴉！+2', new THREE.Vector3(crow.x, 2.2, crow.z), 'heal');
    ctx.AU.sfx('crit');
    refreshHud(active, api);
  }
  return true;
}

export function init(active, api) {
  const { ctx } = api;
  const cfg = cfgOf(active.ch);
  ctx.setTimeLeft(DURATION);
  ctx.setStageTime(DURATION);
  api.setButtonsLocked(false);
  if (api.preloadSpecial3d) api.preloadSpecial3d(['mg_crow']);

  const pl = ctx.getPlayer();
  if (pl) {
    pl.pos.set(0, 0, 3.6);
    pl.facing = 0;
  }
  setSkillLock(active, pl, true);

  // 農園外圍草地界線圈
  const border = new THREE.Mesh(
    new THREE.RingGeometry(PLAY_R + 0.1, PLAY_R + 0.45, 48),
    api.glowMat('#98f084', 0.45, false)
  );
  border.rotation.x = -Math.PI / 2;
  border.position.y = 0.04;
  ctx.scene.add(border);
  active.meshes.push(border);

  // 中央交貨大籃子
  const basket = buildBasket(api);
  ctx.scene.add(basket);
  active.meshes.push(basket);

  // 主角頭頂瓜塔群組（獨立掛在 scene，避免受主角自轉影響搖晃方向）
  const towerGrp = new THREE.Group();
  ctx.scene.add(towerGrp);

  // 主角腳下搖晃穩定度環
  const stabMat = api.glowMat('#66f598', 0.0, false);
  const stabRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.25, 28), stabMat);
  stabRing.rotation.x = -Math.PI / 2;
  stabRing.position.y = 0.07;
  ctx.scene.add(stabRing);
  active.meshes.push(stabRing);

  // 搖晃過大頭頂紅色驚嘆號
  const warnSpr = new THREE.Sprite(new THREE.SpriteMaterial({
    map: buildDangerSignTex(api),
    transparent: true,
    depthWrite: false,
  }));
  warnSpr.scale.set(1.05, 1.05, 1);
  warnSpr.visible = false;
  ctx.scene.add(warnSpr);
  active.meshes.push(warnSpr);

  active.mtCfg = cfg;
  active.mtBasket = basket;
  active.mtTowerGrp = towerGrp;
  active.mtStabRing = stabRing;
  active.mtStabMat = stabMat;
  active.mtWarnSpr = warnSpr;

  active.mtScore = 0;
  active.mtFalls = 0;
  active.mtDelivered = 0;
  active.mtMaxStackDelivered = 0;
  active.mtCrowsScared = 0;
  active.mtEndDelay = 0;

  active.mtStack = [];
  active.mtGround = [];
  active.mtRolling = [];
  active.mtCrows = [];

  active.mtTiltX = 0;
  active.mtTiltZ = 0;
  active.mtTiltVx = 0;
  active.mtTiltVz = 0;
  active.mtOverT = 0;
  active.mtWarnSfxCd = 0;

  active.mtPrevX = pl ? pl.pos.x : 0;
  active.mtPrevZ = pl ? pl.pos.z : 3.6;
  active.mtSmoothVx = 0;
  active.mtSmoothVz = 0;
  active.mtPrevState = pl ? pl.state : 'idle';

  active.mtSpawnCd = 0.4;
  active.mtGoldCd = 4.0;
  active.mtGoldNotified = false;
  active.mtCrowCd = cfg.crowGap * 0.85;

  // 開場先放 4 顆西瓜讓玩家馬上開撿
  for (let i = 0; i < 4; i++) spawnGroundMelon(active, api, false);
  refreshHud(active, api);
}

export function onHit(active, pos, radius, power, dir, isSkill, api) {
  if (!active || active.ended || !active.mtCrows) return false;
  let hit = false;
  for (const c of active.mtCrows) {
    if (c.state !== 'chase') continue;
    if (Math.hypot(c.x - pos.x, c.z - pos.z) <= radius + 2.15) {
      if (scareCrow(active, c, api, true)) hit = true;
    }
  }
  return hit;
}

export function onProjectileHit(active, b, api) {
  if (!active || active.ended || !b || !b.friendly || !active.mtCrows) return false;
  const p = b.m.position;
  for (const c of active.mtCrows) {
    if (c.state !== 'chase') continue;
    if (Math.hypot(c.x - p.x, c.z - p.z) <= 1.85) {
      return scareCrow(active, c, api, true);
    }
  }
  return false;
}

export function nearestInteractTarget(active, pos, maxD = 12) {
  if (!active || active.ended || !active.mtCrows || !pos) return null;
  let best = null, bd = maxD;
  for (const c of active.mtCrows) {
    if (c.state !== 'chase') continue;
    const d = Math.hypot(c.x - pos.x, c.z - pos.z);
    if (d < bd) { bd = d; best = { pos: new THREE.Vector3(c.x, 0, c.z), radius: 1.0 }; }
  }
  return best;
}

export function onPlayerDown(active, p) {
  if (!p) return false;
  p.hp = p.maxHp;
  p.iframe = 1.0;
  return true;
}

function finishMelonGame(active, api, earlyByFalls = false) {
  if (active.ended) return;
  active.ended = true;
  api.clearTopTip();
  api.renderArrows([]);
  const stars = currentStars(active.mtScore, active.mtCfg);
  active.won = stars >= 1;
  active.resultStars = stars;
  const endTag = earlyByFalls ? '（倒塔 3 次提前結算）' : '';
  active.resultNote = `總分 ${active.mtScore} 分${endTag}・成功交貨 ${active.mtDelivered} 顆（最高疊 ${active.mtMaxStackDelivered} 顆・趕跑烏鴉 ${active.mtCrowsScared} 隻）`;
  api.ctx.endGame(active.won, false);
}

export function update(active, dt, api) {
  const { ctx, clamp } = api;
  const pl = ctx.getPlayer();
  const cfg = active.mtCfg;

  // 保持技能鎖定，避免技能干擾平衡手感
  if (pl && pl.input) {
    pl.input.summon = false;
    pl.input.ult = false;
    if (pl.input.skill) {
      for (let i = 0; i < pl.input.skill.length; i++) pl.input.skill[i] = false;
    }
  }

  // 1) 更新搞笑滾落的西瓜
  for (let i = active.mtRolling.length - 1; i >= 0; i--) {
    const r = active.mtRolling[i];
    r.life -= dt;
    r.vy -= 14.5 * dt;
    r.mesh.position.x += r.vx * dt;
    r.mesh.position.y += r.vy * dt;
    r.mesh.position.z += r.vz * dt;
    r.mesh.rotation.x += r.rx * dt;
    r.mesh.rotation.z += r.rz * dt;
    if (r.mesh.position.y < 0.42) {
      r.mesh.position.y = 0.42;
      r.vy = Math.abs(r.vy) * 0.48;
      r.vx *= 0.86;
      r.vz *= 0.86;
    }
    if (r.life <= 0) {
      ctx.burst(r.mesh.position.clone(), r.gold ? '#ffe468' : '#7ef28a', 6, 3.0);
      ctx.scene.remove(r.mesh);
      api.disposeObj(r.mesh);
      active.mtRolling.splice(i, 1);
    }
  }

  // 倒塔 3 次後的短暫演出結算
  if (active.mtEndDelay > 0) {
    active.mtEndDelay -= dt;
    if (active.mtEndDelay <= 0) {
      finishMelonGame(active, api, true);
    }
    return;
  }

  // 後段彈跳金瓜預告（改用上方不遮主角的小提示）
  if (active.elapsed >= GOLD_START_T && !active.mtGoldNotified) {
    active.mtGoldNotified = true;
    active.mtNoticeTxt = '✨ 彈跳金瓜登場！分數加倍但更會晃！';
    active.mtNoticeT = 3.2;
    ctx.AU.sfx('wave');
    spawnGroundMelon(active, api, true);
  }
  if (active.mtNoticeT > 0) active.mtNoticeT = Math.max(0, active.mtNoticeT - dt);

  // 2) 計算主角加速度與轉向，驅動瓜塔彈簧搖晃物理（容錯放寬，像冰湖滑行般順手好玩）
  let tiltMag = 0;
  if (pl) {
    const safeDt = Math.max(0.012, dt);
    const rawVx = (pl.pos.x - active.mtPrevX) / safeDt;
    const rawVz = (pl.pos.z - active.mtPrevZ) / safeDt;
    active.mtPrevX = pl.pos.x;
    active.mtPrevZ = pl.pos.z;

    const prevSvx = active.mtSmoothVx;
    const prevSvz = active.mtSmoothVz;
    const alpha = 1 - Math.exp(-10 * dt);
    active.mtSmoothVx += (rawVx - active.mtSmoothVx) * alpha;
    active.mtSmoothVz += (rawVz - active.mtSmoothVz) * alpha;

    const ax = clamp((active.mtSmoothVx - prevSvx) / safeDt, -36, 36);
    const az = clamp((active.mtSmoothVz - prevSvz) / safeDt, -36, 36);

    const n = active.mtStack.length;
    const blocking = pl.state === 'block';
    const justDodged = pl.state === 'dodge' && active.mtPrevState !== 'dodge';
    active.mtPrevState = pl.state;

    if (n > 0) {
      const goldCnt = active.mtStack.filter(m => m.gold).length;
      const heightFac = 0.72 + (n - 1) * 0.22;
      const goldFac = 1 + goldCnt * 0.34;
      const effSway = cfg.swayMul * heightFac * goldFac;

      // 急停或急轉彎才會產生明顯慣性推力；平穩直線前進幾乎不晃
      const accMag = Math.hypot(ax, az);
      if (accMag > 2.2) {
        const excess = (accMag - 2.2) / accMag;
        // 慣性往反方向傾倒
        const pushScale = blocking ? 0.022 : 0.112;
        active.mtTiltVx -= ax * excess * pushScale * effSway * dt * 6.0;
        active.mtTiltVz -= az * excess * pushScale * effSway * dt * 6.0;
      }

      // 疊很高時快速奔跑帶有一點微幅左右自然擺動（彈跳金瓜更大）
      const spd = Math.hypot(active.mtSmoothVx, active.mtSmoothVz);
      if (!blocking && (n >= 4 || goldCnt > 0) && spd > 2.0) {
        const wobbleFreq = goldCnt > 0 ? 7.4 : 5.2;
        const wobbleAmp = (goldCnt > 0 ? 0.82 : 0.24 * (n - 3)) * cfg.swayMul;
        active.mtTiltVx += Math.cos(active.elapsed * wobbleFreq) * wobbleAmp * dt;
        active.mtTiltVz += Math.sin(active.elapsed * (wobbleFreq * 0.87)) * wobbleAmp * dt;
      }

      // 抱瓜塔閃避翻滾＝大搖晃風險
      if (justDodged && n >= 2) {
        const kick = (0.42 + n * 0.12) * goldFac;
        active.mtTiltVx += Math.sin(pl.facing) * kick;
        active.mtTiltVz += Math.cos(pl.facing) * kick;
        ctx.floatText('⚠️ 閃避好晃！', new THREE.Vector3(pl.pos.x, 2.5, pl.pos.z), 'hurt');
      }

      // 回正彈簧＋阻尼（按住「格擋」可強力穩住瓜塔！）
      const springK = blocking ? 17.5 : 5.4;
      const damping = blocking ? 9.5 : 3.35;
      active.mtTiltVx += (-springK * active.mtTiltX - damping * active.mtTiltVx) * dt;
      active.mtTiltVz += (-springK * active.mtTiltZ - damping * active.mtTiltVz) * dt;
      active.mtTiltX += active.mtTiltVx * dt;
      active.mtTiltZ += active.mtTiltVz * dt;

      tiltMag = Math.hypot(active.mtTiltX, active.mtTiltZ);

      // 格擋穩塔特效
      if (blocking && tiltMag > 0.18 && Math.random() < dt * 7) {
        ctx.burst(new THREE.Vector3(pl.pos.x, 2.3 + n * 0.4, pl.pos.z), '#ffe878', 3, 2.2);
      }

      // 更新瓜塔 3D 彎曲造型與紅色警示
      active.mtTowerGrp.position.set(pl.pos.x, 2.32, pl.pos.z);
      const isDanger = tiltMag >= 0.56;
      const redPulse = isDanger ? (0.55 + 0.45 * Math.sin(active.elapsed * 20)) : 0;

      for (let i = 0; i < n; i++) {
        const it = active.mtStack[i];
        const m = it.mesh;
        if (!m) continue;
        const frac = (i + 1) / Math.max(1, n);
        const curve = Math.pow(i + 0.65, 1.32) * 0.42;
        const goldHop = it.gold ? Math.abs(Math.sin(active.elapsed * 7.5 + i)) * 0.16 : 0;
        m.position.set(active.mtTiltX * curve, i * 0.75 + goldHop, active.mtTiltZ * curve);
        m.rotation.set(active.mtTiltZ * 0.58 * frac, active.elapsed * (it.gold ? 1.8 : 0.4), -active.mtTiltX * 0.58 * frac);

        const ud = m.userData;
        if (ud && ud.mat) {
          if (isDanger) {
            ud.mat.emissive.setRGB(1.0, 0.12, 0.12);
            ud.mat.emissiveIntensity = 0.42 + redPulse * 0.55;
          } else if (blocking) {
            ud.mat.emissive.setRGB(0.35, 0.85, 1.0);
            ud.mat.emissiveIntensity = 0.45;
          } else {
            ud.mat.emissive.setHex(ud.baseEm);
            ud.mat.emissiveIntensity = ud.baseEi;
          }
        }
      }

      // 腳下穩定光環＋頭頂驚嘆號
      active.mtStabRing.position.set(pl.pos.x, 0.08, pl.pos.z);
      active.mtStabMat.opacity = blocking ? 0.85 : (tiltMag > 0.32 ? 0.72 : 0.32);
      if (blocking) active.mtStabMat.color.set('#68e8ff');
      else if (isDanger) active.mtStabMat.color.set('#ff3848');
      else if (tiltMag > 0.36) active.mtStabMat.color.set('#ffd448');
      else active.mtStabMat.color.set('#66f598');

      active.mtWarnSpr.visible = isDanger;
      if (isDanger) {
        const topY = 2.6 + n * 0.76 + 0.65;
        active.mtWarnSpr.position.set(
          pl.pos.x + active.mtTiltX * (Math.pow(n, 1.25) * 0.42),
          topY + Math.sin(active.elapsed * 22) * 0.12,
          pl.pos.z + active.mtTiltZ * (Math.pow(n, 1.25) * 0.42)
        );
        active.mtWarnSfxCd -= dt;
        if (active.mtWarnSfxCd <= 0) {
          active.mtWarnSfxCd = 0.52;
          ctx.AU.sfx('cancel');
        }
        api.showTopTip('⚠️ 瓜塔要倒啦！放慢或格擋穩住！', 'warn');
      } else if (blocking) {
        api.showTopTip('🛡️ 格擋穩塔中！站直再走回籃子！');
      } else if (active.mtNoticeT > 0 && active.mtNoticeTxt) {
        api.showTopTip(active.mtNoticeTxt);
      } else {
        api.clearTopTip();
      }

      // 寬容判定：超過臨界角需維持 0.22s（或大超標 1.12）才倒
      if (tiltMag >= 0.96) {
        active.mtOverT += dt;
        if (active.mtOverT >= 0.22 || tiltMag >= 1.14) {
          toppleTower(active, api, '轉太急搖倒');
        }
      } else {
        active.mtOverT = Math.max(0, active.mtOverT - dt * 2.5);
      }
    } else {
      active.mtTiltX = 0; active.mtTiltZ = 0;
      active.mtTiltVx = 0; active.mtTiltVz = 0;
      active.mtOverT = 0;
      active.mtStabMat.opacity = 0;
      active.mtWarnSpr.visible = false;
      if (active.mtNoticeT > 0 && active.mtNoticeTxt) api.showTopTip(active.mtNoticeTxt);
      else api.clearTopTip();
    }

    // 3) 走回中央籃子交貨得分！
    if (active.mtStack.length > 0 && Math.hypot(pl.pos.x, pl.pos.z) <= BASKET_R) {
      const cnt = active.mtStack.length;
      const pts = stackPreviewPts(active.mtStack);
      const hasGold = active.mtStack.some(m => m.gold);
      active.mtScore += pts;
      active.mtDelivered += cnt;
      if (cnt > active.mtMaxStackDelivered) active.mtMaxStackDelivered = cnt;
      for (const m of active.mtStack) addBasketVisualMelon(active, api, m.gold);
      active.mtStack = [];
      rebuildTowerMeshes(active, api);
      active.mtTiltX = 0; active.mtTiltZ = 0;
      active.mtTiltVx = 0; active.mtTiltVz = 0;
      active.mtOverT = 0;

      ctx.burst(new THREE.Vector3(0, 1.3, 0), hasGold ? '#ffe458' : '#7ef590', 18 + cnt * 3, 5.5);
      ctx.ring(new THREE.Vector3(0, 0.14, 0), hasGold ? '#ffd848' : '#76f28a', 3.4, 0.4);
      const mul = STACK_MUL[Math.min(cnt, MAX_STACK)];
      ctx.floatText(`🧺 交貨 ${cnt} 顆（×${mul.toFixed(1)}）+${pts}！`, new THREE.Vector3(0, 2.2, 0), 'heal');
      ctx.AU.sfx(cnt >= 3 || hasGold ? 'perfect' : 'loot2');
      refreshHud(active, api);
    }
  }

  // 籃子光圈微呼吸（頭上有瓜時特別亮）
  if (active.mtBasket) {
    const hasCargo = active.mtStack.length > 0;
    const zMesh = active.mtBasket.userData.zone;
    const zFill = active.mtBasket.userData.zoneFill;
    const pulse = 0.55 + 0.35 * Math.sin(active.elapsed * (hasCargo ? 7.5 : 3.0));
    zMesh.material.opacity = hasCargo ? (0.65 + pulse * 0.35) : 0.35;
    zFill.material.opacity = hasCargo ? (0.16 + pulse * 0.12) : 0.08;
  }

  // 4) 地面西瓜更新、生成與撿取
  active.mtSpawnCd -= dt;
  const normalCnt = active.mtGround.filter(m => !m.gold).length;
  if (normalCnt < 4 && active.mtSpawnCd <= 0) {
    spawnGroundMelon(active, api, false);
    active.mtSpawnCd = normalCnt <= 1 ? 0.8 : 1.75;
  }

  if (active.elapsed >= GOLD_START_T) {
    active.mtGoldCd -= dt;
    const goldCnt = active.mtGround.filter(m => m.gold).length;
    if (goldCnt < 2 && active.mtGoldCd <= 0) {
      spawnGroundMelon(active, api, true);
      active.mtGoldCd = 7.5;
    }
  }

  const arrows = [];
  for (let i = active.mtGround.length - 1; i >= 0; i--) {
    const gm = active.mtGround[i];
    gm.age += dt;
    const ud = gm.mesh.userData;
    if (ud && ud.unit) {
      if (gm.gold) {
        const hop = Math.abs(Math.sin(active.elapsed * 5.8 + gm.phase));
        ud.unit.position.y = 0.46 + hop * 0.65;
        ud.unit.scale.set(1 + (1 - hop) * 0.12, 0.92 + hop * 0.16, 1 + (1 - hop) * 0.12);
        ud.unit.rotation.y += dt * 2.6;
      } else {
        ud.unit.position.y = 0.46 + Math.sin(active.elapsed * 3.0 + gm.phase) * 0.06;
        ud.unit.rotation.y += dt * 0.9;
      }
    }
    if (gm.gold && gm.age >= gm.life) {
      ctx.scene.remove(gm.mesh);
      api.disposeObj(gm.mesh);
      active.mtGround.splice(i, 1);
      continue;
    }
    if (gm.gold) arrows.push({ x: gm.x, z: gm.z, color: '#ffd84d', label: '金瓜' });

    if (pl && active.mtStack.length < MAX_STACK && Math.hypot(pl.pos.x - gm.x, pl.pos.z - gm.z) <= 1.48) {
      active.mtStack.push({ gold: gm.gold, mesh: null });
      rebuildTowerMeshes(active, api);
      // 撿起時給一個極小的輕快彈跳晃動
      active.mtTiltVx += api.rand(-0.22, 0.22);
      active.mtTiltVz += api.rand(-0.22, 0.22);
      ctx.burst(new THREE.Vector3(gm.x, 0.7, gm.z), gm.gold ? '#ffe458' : '#80f594', 10, 4.0);
      const nNow = active.mtStack.length;
      const mul = STACK_MUL[Math.min(nNow, MAX_STACK)];
      ctx.floatText(
        gm.gold ? `✨ 彈跳金瓜！(×${mul.toFixed(1)})` : `🍉 疊第 ${nNow} 顆！(×${mul.toFixed(1)})`,
        new THREE.Vector3(pl.pos.x, 2.5 + nNow * 0.5, pl.pos.z),
        'info'
      );
      ctx.AU.sfx(gm.gold ? 'loot2' : 'loot1');
      ctx.scene.remove(gm.mesh);
      api.disposeObj(gm.mesh);
      active.mtGround.splice(i, 1);
      refreshHud(active, api);
    }
  }

  // 5) 烏鴉偷啄排程與行為
  active.mtCrowCd -= dt;
  const activeCrows = active.mtCrows.filter(c => c.state === 'chase').length;
  if (active.mtCrowCd <= 0 && activeCrows < cfg.maxCrows && active.mtStack.length >= 1) {
    spawnCrow(active, api);
    active.mtCrowCd = cfg.crowGap * api.rand(0.85, 1.15);
  }

  for (let i = active.mtCrows.length - 1; i >= 0; i--) {
    const c = active.mtCrows[i];
    c.age += dt;
    const flap = c.mesh.userData.isGlb
      ? (0.22 + Math.sin(active.elapsed * 18 + c.phase) * 0.40)
      : (Math.sin(active.elapsed * 18 + c.phase) * 0.55);
    if (c.mesh.userData.wL) c.mesh.userData.wL.rotation.z = flap;
    if (c.mesh.userData.wR) c.mesh.userData.wR.rotation.z = -flap;

    if (c.state === 'chase' && pl) {
      const dx = pl.pos.x - c.x;
      const dz = pl.pos.z - c.z;
      const d = Math.hypot(dx, dz) || 1;
      const spd = cfg.crowSpd * (active.elapsed > 55 ? 1.12 : 1.0);
      c.x += (dx / d) * spd * dt;
      c.z += (dz / d) * spd * dt;
      c.y = 1.9 + Math.sin(active.elapsed * 6 + c.phase) * 0.25;
      c.mesh.position.set(c.x, c.y, c.z);
      c.mesh.rotation.y = Math.atan2(dx, dz);
      if (c.mesh.userData.shadowRing) c.mesh.userData.shadowRing.position.y = -c.y + 0.08;
      arrows.push({ x: c.x, z: c.z, color: '#ff5268', label: '烏鴉' });

      // 碰到主角頭頂瓜塔 → 偷啄造成大晃動（格擋時烏鴉被震開不晃！）
      if (d <= 1.32) {
        if (pl.state === 'block') {
          scareCrow(active, c, api, false);
          ctx.floatText('🛡️ 擋住烏鴉！', new THREE.Vector3(pl.pos.x, 2.6, pl.pos.z), 'info');
          ctx.AU.sfx('block');
        } else {
          scareCrow(active, c, api, false);
          if (active.mtStack.length > 0) {
            const kick = 0.72 * cfg.swayMul;
            active.mtTiltVx += (dx / d) * kick * 2.2;
            active.mtTiltVz += (dz / d) * kick * 2.2;
            ctx.burst(new THREE.Vector3(pl.pos.x, 2.8, pl.pos.z), '#ff6878', 12, 4.5);
            ctx.floatText('🐦 烏鴉偷啄！好晃！', new THREE.Vector3(pl.pos.x, 2.8, pl.pos.z), 'hurt');
            ctx.AU.sfx('hurt');
          }
        }
      }
      if (c.age > 14) scareCrow(active, c, api, false);
    } else {
      c.x += c.vx * dt;
      c.z += c.vz * dt;
      c.y += 4.2 * dt;
      c.mesh.position.set(c.x, c.y, c.z);
      c.mesh.rotation.y = Math.atan2(c.vx, c.vz);
      if (Math.hypot(c.x, c.z) > PLAY_R + 6 || c.y > 12) {
        ctx.scene.remove(c.mesh);
        api.disposeObj(c.mesh);
        active.mtCrows.splice(i, 1);
      }
    }
  }

  // 若頭上有瓜，加上綠箭頭指回中央籃子（畫面邊緣提示）
  if (active.mtStack.length >= 3) {
    arrows.push({ x: 0, z: 0, color: '#68f590', label: '籃子' });
  }
  api.renderArrows(arrows);

  // 6) 時間與 HUD
  const rem = Math.max(0, DURATION - active.elapsed);
  ctx.setTimeLeft(rem);
  refreshHud(active, api);
  if (rem <= 0) {
    finishMelonGame(active, api, false);
  }
}

export function cleanup(active, api) {
  const ctx = api && api.ctx;
  setSkillLock(active, ctx && ctx.getPlayer ? ctx.getPlayer() : null, false);
  if (api) {
    api.clearTopTip();
    api.clearCenterMsg();
    api.renderArrows([]);
  }
  if (ctx && active) {
    if (active.mtTowerGrp) { ctx.scene.remove(active.mtTowerGrp); api.disposeObj(active.mtTowerGrp); active.mtTowerGrp = null; }
    for (const gm of active.mtGround || []) { ctx.scene.remove(gm.mesh); api.disposeObj(gm.mesh); }
    for (const r of active.mtRolling || []) { ctx.scene.remove(r.mesh); api.disposeObj(r.mesh); }
    for (const c of active.mtCrows || []) { ctx.scene.remove(c.mesh); api.disposeObj(c.mesh); }
    active.mtGround = [];
    active.mtRolling = [];
    active.mtCrows = [];
    active.mtStack = [];
    const pl = ctx.getPlayer && ctx.getPlayer();
    if (pl && pl.a && pl.a.root) {
      pl.a.root.position.y = 0;
    }
  }
}

export function buildDiagramSvg() {
  return `<svg viewBox="0 0 360 118" class="spi-svg" aria-hidden="true">
    <rect x="2" y="2" width="356" height="114" rx="14" fill="#1d2f2e" stroke="rgba(136,245,156,.52)" stroke-width="2"/>
    <g transform="translate(70,66)">
      <circle cx="0" cy="-38" r="12" fill="#ffd43b" stroke="#fff8c4" stroke-width="2"/>
      <circle cx="0" cy="-18" r="13" fill="#32a84a" stroke="#b8ffc4" stroke-width="2"/>
      <circle cx="0" cy="4" r="14" fill="#2b9440" stroke="#b8ffc4" stroke-width="2"/>
      <circle cx="0" cy="24" r="10" fill="#64b8ff" stroke="#eef8ff" stroke-width="1.8"/>
      <text x="0" y="28" text-anchor="middle" font-size="11">🏃</text>
      <text x="0" y="46" text-anchor="middle" font-size="10.5" font-weight="900" fill="#9effb4">疊越高倍率越高！</text>
    </g>
    <path d="M98,64 L148,64" stroke="#ffe478" stroke-width="4" stroke-dasharray="6 4" stroke-linecap="round"/>
    <polygon points="146,57 160,64 146,71" fill="#ffe478"/>
    <g transform="translate(194,64)">
      <ellipse cx="0" cy="14" rx="28" ry="12" fill="rgba(110,245,146,.22)" stroke="#72f594" stroke-width="2"/>
      <rect x="-20" y="-4" width="40" height="20" rx="6" fill="#c07b38" stroke="#f0be7a" stroke-width="2"/>
      <text x="0" y="10" text-anchor="middle" font-size="16">🧺</text>
      <text x="0" y="42" text-anchor="middle" font-size="10.5" font-weight="900" fill="#fff0a8">穩穩走回交貨！</text>
    </g>
    <g transform="translate(296,52)">
      <circle r="22" fill="rgba(255,84,104,.20)" stroke="#ff6678" stroke-width="2" stroke-dasharray="4 3"/>
      <text x="0" y="6" text-anchor="middle" font-size="20">🐦</text>
      <text x="0" y="34" text-anchor="middle" font-size="10.5" font-weight="900" fill="#ffb4be">普攻趕烏鴉</text>
      <text x="0" y="49" text-anchor="middle" font-size="10.5" font-weight="900" fill="#8ceeff">🛡️ 格擋穩住塔</text>
    </g>
    <text x="180" y="18" text-anchor="middle" font-size="11.5" font-weight="800" fill="#e4ffea">🍉 90 秒撿瓜疊塔交貨・後段出「✨彈跳金瓜」分數加倍！</text>
  </svg>`;
}

export function buildIntroGuide(active) {
  const cfg = cfgOf(active ? active.ch : 1);
  const [s1, s2, s3] = cfg.stars;
  return {
    win: `90 秒內把西瓜疊在頭頂走回中央籃子交貨，達 <b>${s1} 分</b>就過關（<b>${s2}</b> 分 2 星、<b>${s3}</b> 分 3 星！疊越多顆倍率越高！）。`,
    lose: `瓜塔晃太劇烈會整個滾落！倒滿 <b>${MAX_FALLS} 次</b>會提前結束（仍照已得分數評星），結算未達 <b>${s1} 分</b>才算失敗。`,
    tip: '急轉彎會晃！看到瓜塔變紅立刻 <b>放慢或按住「格擋」穩住塔</b>；偷啄的 <b>烏鴉用普攻趕走（+2 分）</b>！',
  };
}
