// 小遊戲 8：🐗 鐵甲豬碰碰樂（boarbump）— 僅在 BETA 開啟時運作
// 普攻敲山豬會惹牠直線衝鋒（紅線預警），最後一刻閃開讓山豬互相對撞暈倒得分，連撞加倍！
// 撞到場邊石柱也算小分；半途出「巨無霸豬王」，引小豬撞牠 3 次就翻肚拿超高分！
import * as THREE from 'three';

export const id = 'boarbump';
export const attackLocked = false;
export const cameraConfig = { zoom: 1.28, centerBias: 0.48, zOff: -0.2 };

const DURATION = 90;
const PLAY_R = 11.8;
const PILLAR_RING_R = 10.4;
const PILLAR_R = 0.92;
const KING_AT_T = 32;
const KING_HITS_TO_FLIP = 3;

const SKILL_BTN_IDS = ['b-s1', 'b-s2', 'b-s3', 'b-s4', 'b-s5', 'b-s6'];
const LOCKED_SKILL_KEYS = new Set(['KeyU', 'KeyI', 'KeyO', 'KeyP', 'KeyY', 'KeyT']);

// 第 2～5 章難度曲線（1/2/3 星門檻、衝鋒速度、蓄力秒數、同時小豬數、撞傷比例）
const CH_CFG = [
  { stars: [90,  150, 215], chargeSpd: 14.5, windup: 1.04, maxSmall: 4, hitFrac: 0.24, autoRageGap: 4.8 },
  { stars: [100, 165, 232], chargeSpd: 15.2, windup: 0.98, maxSmall: 4, hitFrac: 0.26, autoRageGap: 4.4 },
  { stars: [110, 180, 250], chargeSpd: 15.9, windup: 0.92, maxSmall: 4, hitFrac: 0.28, autoRageGap: 4.0 },
  { stars: [120, 195, 268], chargeSpd: 16.6, windup: 0.86, maxSmall: 4, hitFrac: 0.30, autoRageGap: 3.6 },
];

function cfgOf(ch) {
  const idx = Math.max(0, Math.min(CH_CFG.length - 1, (ch || 2) - 2));
  return CH_CFG[idx];
}

function setSkillLock(active, pl, locked) {
  if (locked) {
    if (active._bbSkillLocked) return;
    active._bbSkillLocked = true;
    if (pl) {
      active._bbOrigSl = pl.sl;
      active._bbPlayer = pl;
      pl.sl = {};
    }
    active._bbBtnSnap = [];
    for (const bid of SKILL_BTN_IDS) {
      const b = document.getElementById(bid);
      if (!b) continue;
      active._bbBtnSnap.push({ el: b, disabled: b.disabled });
      b.classList.add('sp-disabled', 'sp-skill-lock');
      b.disabled = true;
      b.setAttribute('aria-disabled', 'true');
    }
    active._bbKeyGuard = (e) => {
      if (LOCKED_SKILL_KEYS.has(e.code)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    window.addEventListener('keydown', active._bbKeyGuard, true);
  } else {
    if (!active._bbSkillLocked) return;
    active._bbSkillLocked = false;
    const targetPl = active._bbPlayer || pl;
    if (targetPl && active._bbOrigSl) targetPl.sl = active._bbOrigSl;
    active._bbOrigSl = null;
    active._bbPlayer = null;
    if (active._bbBtnSnap) {
      for (const s of active._bbBtnSnap) {
        s.el.classList.remove('sp-disabled', 'sp-skill-lock');
        s.el.disabled = s.disabled;
        s.el.removeAttribute('aria-disabled');
      }
      active._bbBtnSnap = null;
    }
    if (active._bbKeyGuard) {
      window.removeEventListener('keydown', active._bbKeyGuard, true);
      active._bbKeyGuard = null;
    }
  }
}

function getTeleLaneTex(api) {
  return api.cachedTex('bb_charge_lane', 128, (g, S) => {
    g.clearRect(0, 0, S, S);
    const grd = g.createLinearGradient(0, S, 0, 0);
    grd.addColorStop(0, 'rgba(255, 58, 68, 0.72)');
    grd.addColorStop(0.85, 'rgba(255, 88, 68, 0.42)');
    grd.addColorStop(1, 'rgba(255, 110, 88, 0.08)');
    g.fillStyle = grd;
    g.fillRect(10, 0, S - 20, S);

    // 鮮明紅色邊線＋前進箭頭紋
    g.fillStyle = 'rgba(255, 110, 120, 0.95)';
    g.fillRect(8, 0, 7, S);
    g.fillRect(S - 15, 0, 7, S);

    g.strokeStyle = 'rgba(255, 240, 210, 0.85)';
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let y = 26; y < S; y += 34) {
      g.beginPath();
      g.moveTo(32, y + 14);
      g.lineTo(S / 2, y);
      g.lineTo(S - 32, y + 14);
      g.stroke();
    }
  });
}

function buildPillarMesh(api) {
  const g = new THREE.Group();
  const pillarHost = new THREE.Group();
  g.add(pillarHost);

  const buildFallback = (fb) => {
    const stoneMat = api.lam('#7f869a', '#242a3c', 0.14);
    const capMat = api.lam('#a4aec4', '#30384e', 0.16);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(PILLAR_R * 1.12, PILLAR_R * 1.2, 0.45, 10), capMat);
    base.position.y = 0.22;
    fb.add(base);

    const col = new THREE.Mesh(new THREE.CylinderGeometry(PILLAR_R * 0.88, PILLAR_R * 0.96, 2.35, 10), stoneMat);
    col.position.y = 1.5;
    fb.add(col);

    const top = new THREE.Mesh(new THREE.CylinderGeometry(PILLAR_R * 1.08, PILLAR_R * 0.94, 0.38, 10), capMat);
    top.position.y = 2.75;
    fb.add(top);
  };

  if (api.mountSpecialGlb) {
    api.mountSpecialGlb(pillarHost, 'sp_pillar', buildFallback, null, (glb) => {
      glb.scale.set(1.22, 1.0, 1.22);
    });
  } else {
    buildFallback(pillarHost);
  }

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(PILLAR_R * 1.16, PILLAR_R * 1.42, 20),
    api.glowMat('#88d8ff', 0.46, false)
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  g.add(ring);

  g.userData = { ring };
  return g;
}

function buildBoarMesh(api, isKing = false) {
  const root = new THREE.Group();
  const bodyGrp = new THREE.Group();
  root.add(bodyGrp);

  const s = isKing ? 1.72 : 1.0;
  const ud = {
    bodyGrp,
    armorMat: null,
    eyeMat: null,
    glbMat: null,
    isGlb: false,
    legs: [],
    stunGrp: null,
    lane: null,
    laneMat: null,
    footRing: null,
    footMat: null,
    pipMeshes: [],
  };

  const modelHost = new THREE.Group();
  bodyGrp.add(modelHost);

  const buildProcBoar = (fb) => {
    const furMat = api.lam(isKing ? '#5c2c24' : '#734a34', isKing ? '#3a0e0a' : '#241208', 0.16);
    const bellyMat = api.lam('#f2a6b6', '#4a1824', 0.15);
    const armorMat = api.lam(isKing ? '#5e6b86' : '#8d9cb4', isKing ? '#ffaa28' : '#2c3648', isKing ? 0.26 : 0.18);
    const snoutMat = api.lam('#f59aa8', '#481a24', 0.14);
    const tuskMat = api.lam(isKing ? '#ffe468' : '#fff8e8', isKing ? '#a86400' : '#444030', 0.22);

    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.76, 14, 12), furMat);
    torso.scale.set(0.95, 0.88, 1.28);
    torso.position.y = 0.86;
    fb.add(torso);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), bellyMat);
    belly.scale.set(0.88, 0.56, 1.12);
    belly.position.set(0, 0.50, 0.02);
    fb.add(belly);

    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.78, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.54),
      armorMat
    );
    shell.scale.set(1.0, 0.95, 1.30);
    shell.position.y = 0.94;
    fb.add(shell);

    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 1.55), api.lam('#46546e', '#1a2234', 0.2));
    ridge.position.set(0, 1.66, -0.04);
    fb.add(ridge);

    const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.38, 12), snoutMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.74, 1.08);
    fb.add(snout);

    const tuskGeo = new THREE.ConeGeometry(0.12, 0.52, 7);
    const tL = new THREE.Mesh(tuskGeo, tuskMat); tL.position.set(-0.32, 0.76, 1.16); tL.rotation.set(0.52, 0, 0.38);
    const tR = new THREE.Mesh(tuskGeo, tuskMat); tR.position.set(0.32, 0.76, 1.16); tR.rotation.set(0.52, 0, -0.38);
    fb.add(tL, tR);

    const eyeMat = new THREE.MeshBasicMaterial({ color: '#1b1024' });
    const eyeGeo = new THREE.SphereGeometry(0.11, 8, 6);
    const eL = new THREE.Mesh(eyeGeo, eyeMat); eL.position.set(-0.34, 1.04, 0.82);
    const eR = new THREE.Mesh(eyeGeo, eyeMat); eR.position.set(0.34, 1.04, 0.82);
    fb.add(eL, eR);

    const earGeo = new THREE.ConeGeometry(0.20, 0.36, 6);
    const earL = new THREE.Mesh(earGeo, furMat); earL.position.set(-0.46, 1.44, 0.46); earL.rotation.z = 0.45;
    const earR = new THREE.Mesh(earGeo, furMat); earR.position.set(0.46, 1.44, 0.46); earR.rotation.z = -0.45;
    fb.add(earL, earR);

    const legs = [];
    const legGeo = new THREE.CylinderGeometry(0.15, 0.12, 0.46, 8);
    [[-0.38, 0.24, 0.48], [0.38, 0.24, 0.48], [-0.38, 0.24, -0.48], [0.38, 0.24, -0.48]].forEach(([lx, ly, lz]) => {
      const lg = new THREE.Mesh(legGeo, furMat);
      lg.position.set(lx, ly, lz);
      fb.add(lg);
      legs.push(lg);
    });

    if (isKing) {
      const crown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.30, 0.34, 6),
        api.lam('#ffd844', '#ff9900', 0.55)
      );
      crown.position.set(0, 1.84, 0.26);
      fb.add(crown);
    }

    fb.scale.setScalar(s);
    ud.armorMat = armorMat;
    ud.eyeMat = eyeMat;
    ud.legs = legs;
    ud.isGlb = false;
  };

  const glbKey = isKing ? 'mg_boar_king' : 'mg_boar';
  if (api.mountSpecialGlb) {
    api.mountSpecialGlb(modelHost, glbKey, buildProcBoar, null, (glb) => {
      const legs = [];
      let instMat = null;
      glb.traverse(o => {
        if (o.isMesh && o.material && !Array.isArray(o.material)) {
          if (!instMat) {
            instMat = o.material.clone();
            instMat.userData = { sharedMap: true };
          }
          o.material = instMat;
        }
        if (o.name && o.name.startsWith('leg_')) legs.push(o);
      });
      ud.glbMat = instMat;
      ud.eyeMat = null;
      ud.legs = legs;
      ud.isGlb = true;
    });
  } else {
    buildProcBoar(modelHost);
  }

  // 豬王專屬鐵甲格數顆粒（獨立掛在 bodyGrp，程式與 3D 版共用）
  if (isKing) {
    for (let i = 0; i < KING_HITS_TO_FLIP; i++) {
      const pip = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.36, 0),
        api.lam('#6ef2ff', '#28c4ff', 0.65)
      );
      pip.position.set((i - 1) * 0.96, 4.10, 0);
      bodyGrp.add(pip);
      ud.pipMeshes.push(pip);
    }
  }

  // 暈倒轉圈小星星（頭頂 3 顆）
  const stunGrp = new THREE.Group();
  stunGrp.position.y = 1.95 * s;
  stunGrp.visible = false;
  const starGeo = new THREE.OctahedronGeometry(0.18 * (isKing ? 1.3 : 1), 0);
  const starMat = new THREE.MeshBasicMaterial({ color: '#ffe858' });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const st = new THREE.Mesh(starGeo, starMat);
    st.position.set(Math.cos(a) * 0.65 * s, 0, Math.sin(a) * 0.65 * s);
    stunGrp.add(st);
  }
  root.add(stunGrp);

  // 衝鋒紅線預警條（由豬身往前延伸）
  const laneLen = isKing ? 16.5 : 15.5;
  const laneW = isKing ? 3.2 : 2.3;
  const laneMat = new THREE.MeshBasicMaterial({
    map: getTeleLaneTex(api),
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  laneMat.userData = { sharedMap: true };
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(laneW, laneLen), laneMat);
  lane.rotation.x = -Math.PI / 2;
  lane.position.set(0, 0.07, laneLen * 0.5 + 0.5);
  lane.visible = false;
  root.add(lane);

  // 腳下互動／蓄力環
  const footMat = api.glowMat(isKing ? '#ffaa38' : '#ffd878', 0.35, false);
  const footRing = new THREE.Mesh(new THREE.RingGeometry(0.86 * s, 1.08 * s, 24), footMat);
  footRing.rotation.x = -Math.PI / 2;
  footRing.position.y = 0.05;
  root.add(footRing);

  ud.stunGrp = stunGrp;
  ud.lane = lane;
  ud.laneMat = laneMat;
  ud.footRing = footRing;
  ud.footMat = footMat;
  root.userData = ud;
  return root;
}

// 點到線段的最短距離（防止高速衝鋒穿透其他山豬或石柱）
function pointSegDist(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az;
  const wx = px - ax, wz = pz - az;
  const c1 = vx * wx + vz * wz;
  if (c1 <= 0) return Math.hypot(px - ax, pz - az);
  const c2 = vx * vx + vz * vz;
  if (c2 <= c1) return Math.hypot(px - bx, pz - bz);
  const t = c1 / c2;
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

function currentStars(score, cfg) {
  const [s1, s2, s3] = cfg.stars;
  return score >= s3 ? 3 : score >= s2 ? 2 : score >= s1 ? 1 : 0;
}

function refreshHud(active, api) {
  const cfg = active.bbCfg;
  const [s1, s2, s3] = cfg.stars;
  const rem = Math.max(0, DURATION - active.elapsed);
  const st = currentStars(active.bbScore, cfg);
  const starMarks = '★'.repeat(st) + '☆'.repeat(3 - st);
  const mulDisp = [1, 1.0, 1.5, 2.0][Math.min(3, active.bbCombo)] || 1;
  const comboTxt = active.bbCombo >= 2 ? `🔥 連撞 ×${mulDisp.toFixed(1)}｜` : '';
  const king = active.bbBoars.find(b => b.isKing && b.alive);
  const kingTxt = king
    ? (king.state === 'bellyup' ? '👑 豬王翻肚中！｜' : `👑 豬王鐵甲 ${king.kingArmor}/${KING_HITS_TO_FLIP}｜`)
    : '';
  api.setHud(
    `🐗 鐵甲豬碰碰樂｜<b>${active.bbScore} 分</b> ${starMarks}｜${api.fmtMMSS(rem)}`,
    api.clamp(active.bbScore / s3, 0, 1),
    `${kingTxt}${comboTxt}目標 ★${s1} ★★${s2} ★★★${s3}｜普攻敲豬引衝鋒！`
  );
}

function spawnBoar(active, api, isKing = false, forcedPos = null) {
  const { ctx, rand } = api;
  let bx = 0, bz = 0;
  if (forcedPos) {
    bx = forcedPos.x; bz = forcedPos.z;
  } else {
    const pl = ctx.getPlayer();
    let bestSc = -1e9;
    for (let tries = 0; tries < 20; tries++) {
      const a = rand(0, Math.PI * 2);
      const r = isKing ? rand(4.5, 7.2) : rand(4.8, PLAY_R - 2.2);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const pd = pl ? Math.hypot(x - pl.pos.x, z - pl.pos.z) : 6;
      let minOther = 99;
      for (const b of active.bbBoars) {
        if (!b.alive) continue;
        const d = Math.hypot(x - b.x, z - b.z);
        if (d < minOther) minOther = d;
      }
      const sc = Math.min(pd, 8.5) + Math.min(minOther, 6.0);
      if (sc > bestSc) { bestSc = sc; bx = x; bz = z; }
    }
  }
  const mesh = buildBoarMesh(api, isKing);
  mesh.position.set(bx, 0, bz);
  ctx.scene.add(mesh);

  const boar = {
    id: ++active.bbNextId,
    isKing,
    alive: true,
    x: bx, z: bz,
    vx: 0, vz: 0,
    facing: rand(0, Math.PI * 2),
    colR: isKing ? 1.58 : 0.95,
    state: 'wander', // 'wander' | 'windup' | 'charge' | 'stun' | 'bellyup'
    stateT: 0,
    windupDur: isKing ? 1.28 : active.bbCfg.windup,
    lockAimT: 0.44,
    dirX: 0, dirZ: 1,
    wanderAng: rand(0, Math.PI * 2),
    wanderT: rand(1.2, 2.6),
    hitPlayerCd: 0,
    pokeCd: 0,
    provoked: false,
    despawnAfterStun: false,
    kingArmor: isKing ? KING_HITS_TO_FLIP : 1,
    kingChargeCd: isKing ? 6.5 : 99,
    slideVx: 0, slideVz: 0, slideT: 0,
    mesh,
  };
  active.bbBoars.push(boar);
  ctx.burst(new THREE.Vector3(bx, 0.8, bz), isKing ? '#ffd848' : '#d8c0a8', isKing ? 20 : 10, 4.5);
  return boar;
}

function triggerBoarRage(active, boar, pl, api, fromPoke = true) {
  if (!boar || !boar.alive) return false;
  if (boar.state === 'charge' || boar.state === 'stun' || boar.state === 'bellyup') return false;
  const { ctx } = api;

  if (boar.isKing && fromPoke) {
    if (boar.pokeCd > 0) return false;
    boar.pokeCd = 0.7;
    // 敲豬王：豬王停頓哼氣，提示玩家引小豬撞牠
    ctx.burst(new THREE.Vector3(boar.x, 1.4, boar.z), '#9ce8ff', 10, 4.2);
    ctx.floatText('🛡️ 鐵甲超硬！引小豬撞牠！', new THREE.Vector3(boar.x, 2.5, boar.z), 'info');
    ctx.AU.sfx('block');
    if (boar.state === 'wander') boar.wanderT = 1.6;
    return true;
  }

  if (boar.state === 'windup') return false;
  boar.state = 'windup';
  boar.stateT = 0;
  boar.provoked = Boolean(fromPoke);
  boar.windupDur = boar.isKing ? 1.28 : active.bbCfg.windup;
  if (pl) {
    const dx = pl.pos.x - boar.x;
    const dz = pl.pos.z - boar.z;
    const L = Math.hypot(dx, dz) || 1;
    boar.dirX = dx / L;
    boar.dirZ = dz / L;
    boar.facing = Math.atan2(boar.dirX, boar.dirZ);
  }
  ctx.burst(new THREE.Vector3(boar.x, 1.0, boar.z), '#ff6848', 10, 4.2);
  ctx.floatText(fromPoke ? '💢 衝鋒啦！快閃！' : '💢 山豬暴衝！', new THREE.Vector3(boar.x, 1.8, boar.z), 'hurt');
  ctx.AU.sfx(fromPoke ? 'hit' : 'bossWarn');
  return true;
}

function stunBoar(boar, dur = 3.0, despawn = true) {
  boar.state = 'stun';
  boar.stateT = dur;
  boar.despawnAfterStun = despawn && !boar.isKing;
  const ud = boar.mesh.userData;
  if (ud && ud.lane) ud.lane.visible = false;
}

function awardBumpPoints(active, basePts, pos, label, api, isChain = false) {
  const { ctx } = api;
  if (isChain || active.bbComboT > 0) {
    active.bbCombo = Math.min(3, active.bbCombo + 1);
  } else {
    active.bbCombo = 1;
  }
  active.bbComboT = 6.5;
  const mulTable = [1, 1.0, 1.5, 2.0];
  const mul = mulTable[active.bbCombo] || 1;
  const pts = Math.round(basePts * mul);
  active.bbScore += pts;
  const mulTag = active.bbCombo >= 2 ? `（連撞 ×${mul.toFixed(1)}！）` : '';
  ctx.floatText(`${label}${mulTag} +${pts}`, pos, 'heal');
  ctx.burst(pos, active.bbCombo >= 2 ? '#ffe458' : '#8cf6a6', 18 + active.bbCombo * 4, 6.2);
  ctx.ring(new THREE.Vector3(pos.x, 0.14, pos.z), active.bbCombo >= 2 ? '#ffd848' : '#7ef2a6', 3.4, 0.42);
  ctx.AU.sfx(active.bbCombo >= 2 ? 'perfect' : 'boom');
  refreshHud(active, api);
}

function handleBoarCollision(active, charger, other, api, isDomino = false) {
  const { ctx } = api;
  const mid = new THREE.Vector3((charger.x + other.x) * 0.5, 1.3, (charger.z + other.z) * 0.5);
  const dx = other.x - charger.x;
  const dz = other.z - charger.z;
  const L = Math.hypot(dx, dz) || 1;
  const nx = dx / L, nz = dz / L;
  const earned = Boolean(charger.provoked || other.provoked || isDomino);

  // 情境 A：小豬撞上「巨無霸豬王」！
  if (!charger.isKing && other.isKing) {
    stunBoar(charger, 2.6, true);
    charger.slideVx = -nx * 6.5;
    charger.slideVz = -nz * 6.5;
    charger.slideT = 0.38;
    if (!earned) {
      ctx.burst(mid, '#d8c8b8', 10, 4.0);
      ctx.AU.sfx('hit');
      return;
    }
    active.bbBumps++;

    if (other.state === 'bellyup') {
      awardBumpPoints(active, 5, mid, '💥 補撞豬王', api, isDomino);
      return;
    }

    other.kingArmor = Math.max(0, other.kingArmor - 1);
    const ud = other.mesh.userData;
    if (ud && ud.pipMeshes) {
      for (let i = 0; i < ud.pipMeshes.length; i++) {
        ud.pipMeshes[i].visible = i < other.kingArmor;
      }
    }
    if (other.kingArmor <= 0) {
      other.state = 'bellyup';
      other.stateT = 4.5;
      if (ud && ud.lane) ud.lane.visible = false;
      active.bbKingFlips++;
      active.bbScore += 25;
      active.bbCombo = Math.min(3, active.bbCombo + 1);
      active.bbComboT = 7.0;
      ctx.floatText('👑 豬王翻肚啦！！+25', new THREE.Vector3(other.x, 2.8, other.z), 'heal');
      active.bbNoticeTxt = '👑 豬王翻肚啦！！超帥 +25 分！';
      active.bbNoticeT = 2.6;
      ctx.burst(new THREE.Vector3(other.x, 1.5, other.z), '#ffe458', 28, 8.2, 1.4);
      ctx.ring(new THREE.Vector3(other.x, 0.14, other.z), '#ffd848', 5.2, 0.55);
      ctx.AU.sfx('bossKill');
      refreshHud(active, api);
    } else {
      active.bbScore += 8;
      ctx.floatText(`💥 撞裂豬王鐵甲！（剩 ${other.kingArmor} 層）+8`, new THREE.Vector3(other.x, 2.4, other.z), 'heal');
      ctx.burst(mid, '#8cf4ff', 18, 6.0);
      ctx.ring(new THREE.Vector3(other.x, 0.14, other.z), '#68e8ff', 3.6, 0.4);
      ctx.AU.sfx('boom');
      refreshHud(active, api);
    }
    return;
  }

  // 情境 B：豬王衝鋒撞到小豬 → 小豬彈飛暈倒
  if (charger.isKing && !other.isKing) {
    stunBoar(other, 3.0, true);
    other.slideVx = nx * 9.5;
    other.slideVz = nz * 9.5;
    other.slideT = 0.45;
    if (!earned) {
      ctx.burst(mid, '#d8c8b8', 10, 4.0);
      ctx.AU.sfx('hit');
      return;
    }
    active.bbBumps++;
    awardBumpPoints(active, 6, mid, '💥 豬王撞飛小豬', api, isDomino);
    return;
  }

  // 情境 C：兩隻小豬互相對撞！
  const headOn = other.state === 'charge';
  stunBoar(charger, 3.1, true);
  stunBoar(other, 3.1, true);
  charger.slideVx = -nx * 5.8;
  charger.slideVz = -nz * 5.8;
  charger.slideT = 0.36;
  other.slideVx = nx * 8.2;
  other.slideVz = nz * 8.2;
  other.slideT = 0.46;
  other.dominoActive = earned;

  if (!earned) {
    ctx.burst(mid, '#d8c8b8', 10, 4.0);
    ctx.AU.sfx('hit');
    return;
  }
  active.bbBumps++;
  const basePts = headOn ? 11 : 8;
  const label = isDomino ? '⚡ 骨牌連撞！' : (headOn ? '💥 雙豬正面對撞！' : '💥 山豬對撞暈倒！');
  awardBumpPoints(active, basePts, mid, label, api, isDomino);
}

export function init(active, api) {
  const { ctx } = api;
  const cfg = cfgOf(active.ch);
  ctx.setTimeLeft(DURATION);
  ctx.setStageTime(DURATION);
  api.setButtonsLocked(false);
  if (api.preloadSpecial3d) api.preloadSpecial3d(['sp_pillar', 'mg_boar', 'mg_boar_king']);

  const pl = ctx.getPlayer();
  if (pl) {
    pl.pos.set(0, 0, 2.0);
    pl.facing = Math.PI;
  }
  setSkillLock(active, pl, true);

  // 場地競技場邊界光環
  const border = new THREE.Mesh(
    new THREE.RingGeometry(PLAY_R + 0.1, PLAY_R + 0.45, 48),
    api.glowMat('#ffbe68', 0.45, false)
  );
  border.rotation.x = -Math.PI / 2;
  border.position.y = 0.04;
  ctx.scene.add(border);
  active.meshes.push(border);

  // 6 根場邊石柱
  const pillars = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const x = Math.cos(a) * PILLAR_RING_R;
    const z = Math.sin(a) * PILLAR_RING_R;
    const mesh = buildPillarMesh(api);
    mesh.position.set(x, 0, z);
    ctx.scene.add(mesh);
    active.meshes.push(mesh);
    pillars.push({ x, z, r: PILLAR_R, shakeT: 0, mesh });
  }

  active.bbCfg = cfg;
  active.bbPillars = pillars;
  active.bbBoars = [];
  active.bbNextId = 0;

  active.bbScore = 0;
  active.bbCombo = 0;
  active.bbComboT = 0;
  active.bbBumps = 0;
  active.bbPillarHits = 0;
  active.bbKingFlips = 0;
  active.bbKingSpawned = false;
  active.bbKingRespawnCd = 0;
  active.bbAutoRageCd = cfg.autoRageGap * 0.9;
  active.bbRespawnCd = 0.6;

  // 開場 4 隻小鐵甲山豬分佈在四象限
  const initSpots = [
    { x: -5.6, z: -4.2 },
    { x:  5.6, z: -4.2 },
    { x: -5.2, z:  4.6 },
    { x:  5.2, z:  4.6 },
  ];
  for (const sp of initSpots) spawnBoar(active, api, false, sp);
  refreshHud(active, api);
}

export function onHit(active, pos, radius, power, dir, isSkill, api) {
  if (!active || active.ended || !active.bbBoars) return false;
  const pl = api.ctx.getPlayer();
  let hit = false;
  for (const b of active.bbBoars) {
    if (!b.alive) continue;
    if (Math.hypot(b.x - pos.x, b.z - pos.z) <= radius + b.colR + 1.45) {
      if (triggerBoarRage(active, b, pl, api, true)) hit = true;
    }
  }
  return hit;
}

export function onProjectileHit(active, proj, api) {
  if (!active || active.ended || !proj || !proj.friendly || !active.bbBoars) return false;
  const pl = api.ctx.getPlayer();
  const p = proj.m.position;
  for (const b of active.bbBoars) {
    if (!b.alive) continue;
    if (Math.hypot(b.x - p.x, b.z - p.z) <= b.colR + 1.35) {
      return triggerBoarRage(active, b, pl, api, true);
    }
  }
  return false;
}

export function nearestInteractTarget(active, pos, maxD = 13) {
  if (!active || active.ended || !active.bbBoars || !pos) return null;
  let best = null, bd = maxD;
  for (const b of active.bbBoars) {
    if (!b.alive || b.isKing || b.state === 'stun' || b.state === 'charge') continue;
    const d = Math.hypot(b.x - pos.x, b.z - pos.z);
    if (d < bd) { bd = d; best = { pos: new THREE.Vector3(b.x, 0, b.z), radius: b.colR }; }
  }
  return best;
}

export function onPlayerDown(active, p, api) {
  // 血歸零就輸！
  if (active.ended) return true;
  active.ended = true;
  api.clearTopTip();
  api.renderArrows([]);
  active.won = false;
  active.resultStars = 0;
  active.resultNote = `被鐵甲山豬撞倒啦！（本場得分 ${active.bbScore} 分・對撞 ${active.bbBumps} 次）`;
  api.ctx.endGame(false, false);
  return true;
}

function finishBoarTimeUp(active, api) {
  if (active.ended) return;
  active.ended = true;
  api.clearTopTip();
  api.renderArrows([]);
  const stars = currentStars(active.bbScore, active.bbCfg);
  active.won = stars >= 1;
  active.resultStars = stars;
  const kingTxt = active.bbKingFlips > 0 ? `・豬王翻肚 ${active.bbKingFlips} 次` : '';
  active.resultNote = `總分 ${active.bbScore} 分（對撞 ${active.bbBumps} 次・撞柱 ${active.bbPillarHits} 次${kingTxt}）`;
  api.ctx.endGame(active.won, false);
}

export function update(active, dt, api) {
  const { ctx, clamp, rand } = api;
  const pl = ctx.getPlayer();
  const cfg = active.bbCfg;

  if (pl) {   // 只能待在發光圈內，站到圈外山豬就打不到了
    const pr = Math.hypot(pl.pos.x, pl.pos.z);
    if (pr > PLAY_R) { pl.pos.x *= PLAY_R / pr; pl.pos.z *= PLAY_R / pr; }
  }
  if (pl && pl.input) {
    pl.input.summon = false;
    pl.input.ult = false;
    if (pl.input.skill) {
      for (let i = 0; i < pl.input.skill.length; i++) pl.input.skill[i] = false;
    }
  }

  // 連擊計時
  if (active.bbComboT > 0) {
    active.bbComboT -= dt;
    if (active.bbComboT <= 0) active.bbCombo = 0;
  }

  // 石柱震動恢復＋主角不穿柱
  for (const pil of active.bbPillars) {
    if (pil.shakeT > 0) {
      pil.shakeT = Math.max(0, pil.shakeT - dt);
      pil.mesh.position.set(
        pil.x + Math.sin(active.elapsed * 55) * pil.shakeT * 0.32,
        0,
        pil.z + Math.cos(active.elapsed * 50) * pil.shakeT * 0.32
      );
    } else {
      pil.mesh.position.set(pil.x, 0, pil.z);
    }
    if (pl) {
      const dx = pl.pos.x - pil.x, dz = pl.pos.z - pil.z;
      const d = Math.hypot(dx, dz);
      const minD = pil.r + 0.55;
      if (d < minD && d > 1e-4) {
        pl.pos.x = pil.x + (dx / d) * minD;
        pl.pos.z = pil.z + (dz / d) * minD;
      }
    }
  }

  // 半途登場「巨無霸豬王」
  if (active.bbNoticeT > 0) active.bbNoticeT = Math.max(0, active.bbNoticeT - dt);
  const hasKing = active.bbBoars.some(b => b.isKing && b.alive);
  if (!hasKing) {
    if (!active.bbKingSpawned && (active.elapsed >= KING_AT_T || active.bbScore >= cfg.stars[1] * 0.58)) {
      active.bbKingSpawned = true;
      spawnBoar(active, api, true);
      active.bbNoticeTxt = '👑 豬王登場！引小豬撞牠 3 次翻肚！';
      active.bbNoticeT = 3.2;
      ctx.AU.sfx('bossIntro');
    } else if (active.bbKingSpawned) {
      active.bbKingRespawnCd -= dt;
      if (active.bbKingRespawnCd <= 0 && active.elapsed < DURATION - 16) {
        spawnBoar(active, api, true);
        active.bbNoticeTxt = '👑 巨無霸豬王又回來挑戰啦！';
        active.bbNoticeT = 2.6;
        ctx.AU.sfx('bossIntro');
      }
    }
  }

  // 補小豬維持場上數量
  const smallCount = active.bbBoars.filter(b => !b.isKing && b.alive).length;
  if (smallCount < cfg.maxSmall) {
    active.bbRespawnCd -= dt;
    if (active.bbRespawnCd <= 0) {
      spawnBoar(active, api, false);
      active.bbRespawnCd = smallCount <= 2 ? 0.95 : 1.55;
    }
  }

  // 定時會有一隻閒晃山豬自己生氣衝鋒（防止掛機或亂走混過關）
  active.bbAutoRageCd -= dt;
  if (active.bbAutoRageCd <= 0 && pl) {
    active.bbAutoRageCd = cfg.autoRageGap * rand(0.85, 1.15);
    const cand = active.bbBoars.filter(b => !b.isKing && b.alive && b.state === 'wander');
    if (cand.length > 0) {
      const pick = cand[(Math.random() * cand.length) | 0];
      triggerBoarRage(active, pick, pl, api, false);
    }
  }

  // 更新每隻山豬
  const arrows = [];
  let anyWindupOrCharge = false;
  for (let i = active.bbBoars.length - 1; i >= 0; i--) {
    const b = active.bbBoars[i];
    if (!b.alive) {
      ctx.scene.remove(b.mesh);
      api.disposeObj(b.mesh);
      active.bbBoars.splice(i, 1);
      continue;
    }
    if (b.hitPlayerCd > 0) b.hitPlayerCd = Math.max(0, b.hitPlayerCd - dt);
    if (b.pokeCd > 0) b.pokeCd = Math.max(0, b.pokeCd - dt);

    const ud = b.mesh.userData;
    const prevX = b.x, prevZ = b.z;

    if (b.state === 'wander') {
      b.wanderT -= dt;
      if (b.wanderT <= 0) {
        b.wanderT = rand(1.4, 2.8);
        // 偏向場地內側散步
        const toCenter = Math.atan2(-b.x, -b.z);
        b.wanderAng = Math.hypot(b.x, b.z) > PLAY_R * 0.65 ? toCenter + rand(-0.6, 0.6) : rand(0, Math.PI * 2);
      }
      const wspd = b.isKing ? 2.1 : 2.8;
      b.x += Math.sin(b.wanderAng) * wspd * dt;
      b.z += Math.cos(b.wanderAng) * wspd * dt;
      b.facing = b.wanderAng;

      // 豬王偶爾也會自己發動重裝衝鋒
      if (b.isKing && pl) {
        b.kingChargeCd -= dt;
        if (b.kingChargeCd <= 0) {
          b.kingChargeCd = 7.8;
          triggerBoarRage(active, b, pl, api, false);
        }
      }

      if (ud) {
        ud.lane.visible = false;
        ud.stunGrp.visible = false;
        ud.bodyGrp.rotation.set(0, 0, 0);
        ud.bodyGrp.position.y = Math.abs(Math.sin(active.elapsed * 9 + b.id)) * 0.08;
        if (ud.eyeMat) ud.eyeMat.color.set('#1b1024');
        if (ud.glbMat) { ud.glbMat.emissive.set('#000000'); ud.glbMat.emissiveIntensity = 0; }
        for (let k = 0; k < ud.legs.length; k++) {
          ud.legs[k].rotation.x = Math.sin(active.elapsed * 10 + b.id + k * 1.5) * 0.25;
        }
        ud.footMat.color.set(b.isKing ? '#ffaa38' : '#ffd878');
        ud.footMat.opacity = 0.32;
      }
    } else if (b.state === 'windup') {
      anyWindupOrCharge = true;
      b.stateT += dt;
      // 前半段略微追蹤主角方向，之後鎖定讓玩家好閃開！
      if (pl && b.stateT < b.lockAimT) {
        const dx = pl.pos.x - b.x;
        const dz = pl.pos.z - b.z;
        const L = Math.hypot(dx, dz) || 1;
        b.dirX = dx / L;
        b.dirZ = dz / L;
        b.facing = Math.atan2(b.dirX, b.dirZ);
      }
      const frac = clamp(b.stateT / Math.max(0.1, b.windupDur), 0, 1);
      if (ud) {
        ud.lane.visible = true;
        ud.laneMat.opacity = 0.55 + 0.42 * Math.sin(active.elapsed * 22);
        ud.bodyGrp.position.y = Math.abs(Math.sin(active.elapsed * 28)) * 0.14;
        ud.bodyGrp.rotation.x = -0.18 * frac;
        if (ud.eyeMat) ud.eyeMat.color.set('#ff2a38');
        if (ud.glbMat) { ud.glbMat.emissive.set('#ff2a24'); ud.glbMat.emissiveIntensity = 0.18 + frac * 0.30; }
        for (let k = 0; k < ud.legs.length; k++) {
          ud.legs[k].rotation.x = Math.sin(active.elapsed * 28 + k * 1.6) * 0.45;
        }
        ud.footMat.color.set('#ff4448');
        ud.footMat.opacity = 0.85;
      }
      if (b.stateT >= b.windupDur) {
        b.state = 'charge';
        b.stateT = 0;
        b.chargeMaxDur = b.isKing ? 1.25 : 1.48;
        ctx.AU.sfx('cast_bash');
        ctx.burst(new THREE.Vector3(b.x, 0.5, b.z), '#ffaa58', 10, 4.5);
      }
    } else if (b.state === 'charge') {
      anyWindupOrCharge = true;
      b.stateT += dt;
      const cSpd = b.isKing ? cfg.chargeSpd * 0.84 : cfg.chargeSpd;
      b.x += b.dirX * cSpd * dt;
      b.z += b.dirZ * cSpd * dt;

      if (ud) {
        ud.lane.visible = true;
        ud.laneMat.opacity = 0.42;
        ud.bodyGrp.rotation.x = 0.14;
        ud.bodyGrp.position.y = Math.abs(Math.sin(active.elapsed * 32)) * 0.12;
        if (ud.eyeMat) ud.eyeMat.color.set('#ff1e28');
        if (ud.glbMat) { ud.glbMat.emissive.set('#ff3820'); ud.glbMat.emissiveIntensity = 0.34; }
        for (let k = 0; k < ud.legs.length; k++) {
          ud.legs[k].rotation.x = Math.sin(active.elapsed * 32 + k * 1.6) * 0.65;
        }
      }
      if (Math.random() < dt * 16) {
        ctx.burst(new THREE.Vector3(b.x, 0.3, b.z), '#f0c898', 2, 2.5);
      }

      // 1) 超寬鬆山豬對撞判定（線段掃描，畫面看起來撞到就一定算！）
      let collided = false;
      for (const other of active.bbBoars) {
        if (other === b || !other.alive) continue;
        // 避免兩個已經同時暈的重複互算
        if (other.state === 'stun' && other.despawnAfterStun && other.stateT > 2.8) continue;
        const hitR = b.colR + other.colR + (other.isKing || b.isKing ? 0.88 : 0.78);
        if (pointSegDist(other.x, other.z, prevX, prevZ, b.x, b.z) <= hitR) {
          handleBoarCollision(active, b, other, api, false);
          collided = true;
          break;
        }
      }

      // 2) 撞到場邊石柱也算小分（+3）！
      if (!collided) {
        for (const pil of active.bbPillars) {
          const hitR = b.colR + pil.r + 0.58;
          if (pointSegDist(pil.x, pil.z, prevX, prevZ, b.x, b.z) <= hitR) {
            pil.shakeT = 0.45;
            if (!b.isKing) {
              stunBoar(b, 2.6, true);
              if (b.provoked) {
                active.bbScore += 3;
                active.bbPillarHits++;
                ctx.floatText('🪨 撞柱暈倒！+3', new THREE.Vector3(pil.x, 2.2, pil.z), 'info');
              }
            } else {
              stunBoar(b, 1.5, false);
              active.bbScore += 4;
              active.bbPillarHits++;
              ctx.floatText('🪨 豬王撞柱！+4', new THREE.Vector3(pil.x, 2.6, pil.z), 'info');
            }
            ctx.burst(new THREE.Vector3(pil.x, 1.2, pil.z), '#d8e4ff', 14, 5.2);
            ctx.ring(new THREE.Vector3(pil.x, 0.14, pil.z), '#88d8ff', 2.8, 0.36);
            ctx.AU.sfx('boom');
            refreshHud(active, api);
            collided = true;
            break;
          }
        }
      }

      // 3) 撞到主角（扣血＋擊退；閃避無敵，格擋減傷）
      if (!collided && pl && b.hitPlayerCd <= 0) {
        const pHitR = b.colR + 0.72;
        if (pointSegDist(pl.pos.x, pl.pos.z, prevX, prevZ, b.x, b.z) <= pHitR) {
          if (pl.state === 'dodge' || pl.iframe > 0) {
            // 帥氣極限閃開！
          } else {
            b.hitPlayerCd = 0.9;
            const rawDmg = Math.max(12, Math.round(pl.maxHp * cfg.hitFrac * (b.isKing ? 1.25 : 1.0)));
            const dmg = pl.state === 'block' ? Math.round(rawDmg * 0.42) : rawDmg;
            pl.hp = Math.max(0, pl.hp - dmg);
            ctx.floatText(pl.state === 'block' ? `🛡️ 擋住 -${dmg}` : `💥 撞飛 -${dmg}`, pl.pos, 'hurt');
            ctx.burst(new THREE.Vector3(pl.pos.x, 1.1, pl.pos.z), '#ff5848', 14, 5.5);
            ctx.edgeFlash();
            ctx.AU.sfx(pl.state === 'block' ? 'block' : 'hurt');
            if (ctx.knockbackPlayer && pl.state !== 'block') {
              ctx.knockbackPlayer(pl, b.x, b.z, 3.2);
            }
            pl.iframe = 1.05;   // 先撞飛再給無敵，不然擊退會被無敵擋掉
            if (pl.hp <= 0) {
              onPlayerDown(active, pl, api);
              return;
            }
          }
        }
      }

      // 衝出邊界或超時停下
      if (!collided && (b.stateT >= b.chargeMaxDur || Math.hypot(b.x, b.z) >= PLAY_R)) {
        b.state = 'wander';
        b.wanderT = 1.2;
        if (ud) ud.lane.visible = false;
      }
    } else if (b.state === 'stun') {
      b.stateT -= dt;
      if (b.slideT > 0) {
        b.slideT -= dt;
        const sx0 = b.x, sz0 = b.z;
        b.x += b.slideVx * dt;
        b.z += b.slideVz * dt;
        b.slideVx *= Math.exp(-5 * dt);
        b.slideVz *= Math.exp(-5 * dt);
        // 骨牌連撞：滑退時撞到第 3 隻醒著的小豬自動連鎖！
        if (b.dominoActive) {
          for (const other of active.bbBoars) {
            if (other === b || !other.alive || other.state === 'stun' || other.state === 'bellyup') continue;
            const hitR = b.colR + other.colR + 0.72;
            if (pointSegDist(other.x, other.z, sx0, sz0, b.x, b.z) <= hitR) {
              b.dominoActive = false;
              handleBoarCollision(active, b, other, api, true);
              break;
            }
          }
        }
      }
      if (ud) {
        ud.lane.visible = false;
        ud.stunGrp.visible = true;
        ud.stunGrp.rotation.y += dt * 6.5;
        ud.bodyGrp.rotation.set(0, 0, Math.sin(active.elapsed * 14) * 0.24);
        ud.bodyGrp.position.y = 0;
        if (ud.glbMat) { ud.glbMat.emissive.set('#000000'); ud.glbMat.emissiveIntensity = 0; }
        ud.footMat.color.set('#ffe458');
        ud.footMat.opacity = 0.55;
      }
      if (b.stateT <= 0) {
        if (b.despawnAfterStun) {
          ctx.burst(new THREE.Vector3(b.x, 0.9, b.z), '#ffe898', 8, 3.6);
          b.alive = false;
        } else {
          b.state = 'wander';
          b.wanderT = 1.4;
        }
      }
    } else if (b.state === 'bellyup') {
      // 巨無霸豬王四腳朝天翻肚狂踢！
      b.stateT -= dt;
      if (ud) {
        ud.lane.visible = false;
        ud.stunGrp.visible = true;
        ud.stunGrp.rotation.y += dt * 8.0;
        ud.bodyGrp.rotation.set(0, 0, Math.PI + Math.sin(active.elapsed * 16) * 0.14);
        ud.bodyGrp.position.y = ud.isGlb ? 1.85 : 2.05;
        if (ud.glbMat) { ud.glbMat.emissive.set('#000000'); ud.glbMat.emissiveIntensity = 0; }
        for (let k = 0; k < ud.legs.length; k++) {
          ud.legs[k].rotation.x = Math.sin(active.elapsed * 22 + k * 1.6) * 0.65;
        }
      }
      if (b.stateT <= 0) {
        ctx.burst(new THREE.Vector3(b.x, 1.4, b.z), '#ffe458', 18, 6.0);
        b.alive = false;
        active.bbKingRespawnCd = 18;
      }
    }

    // 限制山豬在場地範圍內
    const br = Math.hypot(b.x, b.z);
    if (br > PLAY_R) {
      b.x *= PLAY_R / br;
      b.z *= PLAY_R / br;
    }

    b.mesh.position.set(b.x, 0, b.z);
    b.mesh.rotation.y = b.facing;

    if (b.isKing) arrows.push({ x: b.x, z: b.z, color: '#ffd848', label: '豬王' });
    else if (b.state === 'windup' || b.state === 'charge') arrows.push({ x: b.x, z: b.z, color: '#ff5260', label: '衝鋒' });
  }

  if (active.bbNoticeT > 0 && active.bbNoticeTxt) {
    api.showTopTip(active.bbNoticeTxt);
  } else if (anyWindupOrCharge) {
    api.showTopTip('⚡ 紅線快閃開，讓山豬對撞得分！', 'warn');
  } else if (active.bbBoars.some(b => b.isKing && b.alive && b.state !== 'bellyup')) {
    api.showTopTip('👑 引小豬撞豬王 3 次翻肚 +25 分！');
  } else {
    api.clearTopTip();
  }

  api.renderArrows(arrows.slice(0, 3));

  const rem = Math.max(0, DURATION - active.elapsed);
  ctx.setTimeLeft(rem);
  refreshHud(active, api);
  if (rem <= 0) {
    finishBoarTimeUp(active, api);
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
    for (const b of active.bbBoars || []) { ctx.scene.remove(b.mesh); api.disposeObj(b.mesh); }
    active.bbBoars = [];
    const pl = ctx.getPlayer && ctx.getPlayer();
    if (pl && pl.a && pl.a.root) {
      pl.a.root.position.y = 0;
    }
  }
}

export function buildDiagramSvg() {
  return `<svg viewBox="0 0 360 118" class="spi-svg" aria-hidden="true">
    <rect x="2" y="2" width="356" height="114" rx="14" fill="#2c1f30" stroke="rgba(255,186,112,.55)" stroke-width="2"/>
    <g transform="translate(64,62)">
      <ellipse cx="0" cy="4" rx="22" ry="15" fill="#7c4e38" stroke="#c8d4e8" stroke-width="2.5"/>
      <text x="0" y="9" text-anchor="middle" font-size="16">🐗</text>
      <text x="0" y="34" text-anchor="middle" font-size="10.5" font-weight="900" fill="#ffd898">普攻敲牠惹衝鋒</text>
    </g>
    <path d="M94,62 L152,62" stroke="#ff5858" stroke-width="6" stroke-dasharray="8 4" stroke-linecap="round"/>
    <polygon points="150,54 166,62 150,70" fill="#ff5858"/>
    <g transform="translate(182,62)">
      <circle r="22" fill="rgba(255,224,96,.24)" stroke="#ffe058" stroke-width="2.5"/>
      <text x="0" y="7" text-anchor="middle" font-size="22">💥</text>
      <text x="0" y="36" text-anchor="middle" font-size="10.5" font-weight="900" fill="#ffe888">對撞暈倒加倍！</text>
    </g>
    <path d="M266,62 L212,62" stroke="#ff5858" stroke-width="6" stroke-dasharray="8 4" stroke-linecap="round"/>
    <polygon points="214,54 198,62 214,70" fill="#ff5858"/>
    <g transform="translate(296,62)">
      <ellipse cx="0" cy="4" rx="25" ry="18" fill="#643228" stroke="#ffd848" stroke-width="2.5"/>
      <text x="0" y="9" text-anchor="middle" font-size="18">👑</text>
      <text x="0" y="34" text-anchor="middle" font-size="10.5" font-weight="900" fill="#ffe478">撞豬王 3 次翻肚</text>
    </g>
    <text x="180" y="18" text-anchor="middle" font-size="11.5" font-weight="800" fill="#ffe8c8">🐗 紅線出現最後一刻閃開，讓兩豬互撞得分（撞柱也有小分）！</text>
  </svg>`;
}

export function buildIntroGuide(active) {
  const cfg = cfgOf(active ? active.ch : 2);
  const [s1, s2, s3] = cfg.stars;
  return {
    win: `90 秒內用對撞拿到 <b>${s1} 分</b> 就過關（<b>${s2}</b> 分 2 星、<b>${s3}</b> 分 3 星！連撞分數最高 ×2 倍！）。`,
    lose: `被衝鋒山豬撞到會扣血，<b>血量歸零</b> 或時間結束未達 <b>${s1} 分</b> 就失敗。`,
    tip: '用 <b>普攻敲小豬</b> 會惹牠亮出紅線直線衝鋒，最後一刻閃開讓牠撞上別隻豬或場邊石柱！半途出 <b>👑 巨無霸豬王</b>，引小豬撞牠 <b>3 次就翻肚 +25 分</b>！',
  };
}
