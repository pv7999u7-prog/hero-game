// 小遊戲 5：⛸️ 冰湖滑行（icerink）— 僅在 BETA 開啟時運作
// 在滑溜冰面慣性滑行收集寶石，外圈冰環會出現紅紋裂開並掉落冰湖，別滑出邊緣落水！
import * as THREE from 'three';

export const id = 'icerink';
export const attackLocked = true;
export const cameraConfig = { zoom: 1.30, centerBias: 0.48, zOff: 0 };

const TOTAL_ROUNDS = 3;
const ROUND_DURATION = 42;
const BETWEEN_DUR = 3.0;

const RING_SPECS = [
  { rIn: 11.4, rOut: 13.4, dropAt: 6.5 },
  { rIn: 9.6,  rOut: 11.4, dropAt: 13.0 },
  { rIn: 8.0,  rOut: 9.6,  dropAt: 20.0 },
  { rIn: 6.4,  rOut: 8.0,  dropAt: 27.5 },
  { rIn: 4.65, rOut: 6.4,  dropAt: 35.0 },
];

// 第 2～5 章難度曲線（3 局總寶石 1/2/3 星門檻、預警秒數）
function cfgOf(ch) {
  const step = Math.max(0, (ch || 2) - 2);
  return {
    star1: 12 + step,
    star2: 20 + step,
    star3: 28 + step,
    warnDur: Math.max(2.2, 2.9 - step * 0.22),
  };
}

function getWaterTex(api) {
  return api.cachedTex('icerink_water', 512, (g, S) => {
    const cx = S / 2, cy = S / 2;
    const grd = g.createRadialGradient(cx, cy, 20, cx, cy, S * 0.5);
    grd.addColorStop(0, '#0e497a');
    grd.addColorStop(0.55, '#092f57');
    grd.addColorStop(1, '#051a36');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);

    g.strokeStyle = 'rgba(130, 224, 255, 0.14)';
    g.lineWidth = 3;
    for (let r = 56; r < S * 0.48; r += 38) {
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.stroke();
    }
  });
}

function getIceSurfaceTex(api) {
  const tex = api.cachedTex('icerink_surface', 256, (g, S) => {
    const grd = g.createLinearGradient(0, 0, S, S);
    grd.addColorStop(0, '#d8f6ff');
    grd.addColorStop(0.5, '#a8e8ff');
    grd.addColorStop(1, '#82d4fa');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);

    g.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    g.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      const x = ((i * 53 + 17) % S);
      const y = ((i * 89 + 29) % S);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 36, y + 14);
      g.stroke();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.14, 0.14);
  return tex;
}

function getCrackRingTex(api) {
  return api.cachedTex('icerink_crack_ring', 512, (g, S) => {
    const cx = S / 2, cy = S / 2;
    g.clearRect(0, 0, S, S);
    const grd = g.createRadialGradient(cx, cy, S * 0.34, cx, cy, S * 0.5);
    grd.addColorStop(0, 'rgba(255, 62, 86, 0.0)');
    grd.addColorStop(0.25, 'rgba(255, 62, 86, 0.44)');
    grd.addColorStop(0.85, 'rgba(255, 42, 72, 0.56)');
    grd.addColorStop(1, 'rgba(255, 110, 130, 0.0)');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(cx, cy, S * 0.5, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = 'rgba(255, 86, 108, 0.96)';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(cx, cy, S * 0.37, 0, Math.PI * 2);
    g.stroke();

    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const r0 = S * 0.36;
      const r1 = S * 0.495;
      const midA = a + (i % 2 === 0 ? 0.09 : -0.09);
      const rMid = (r0 + r1) * 0.5;

      g.strokeStyle = 'rgba(255, 48, 76, 0.98)';
      g.lineWidth = 6.5;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      g.lineTo(cx + Math.cos(midA) * rMid, cy + Math.sin(midA) * rMid);
      g.lineTo(cx + Math.cos(a + 0.04) * r1, cy + Math.sin(a + 0.04) * r1);
      g.stroke();

      g.strokeStyle = 'rgba(255, 246, 248, 0.96)';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      g.lineTo(cx + Math.cos(midA) * rMid, cy + Math.sin(midA) * rMid);
      g.lineTo(cx + Math.cos(a + 0.04) * r1, cy + Math.sin(a + 0.04) * r1);
      g.stroke();
    }
  });
}

function createWedgeGeometry(rIn, rOut, segCount, thickness = 0.24) {
  const span = (Math.PI * 2) / segCount;
  const gap = 0.008;
  const a0 = -span * 0.5 + gap;
  const a1 = span * 0.5 - gap;
  const shape = new THREE.Shape();
  shape.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
  shape.lineTo(Math.cos(a0) * rOut, Math.sin(a0) * rOut);
  const steps = 4;
  for (let i = 1; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    shape.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut);
  }
  shape.lineTo(Math.cos(a1) * rIn, Math.sin(a1) * rIn);
  for (let i = steps - 1; i >= 0; i--) {
    const a = a0 + ((a1 - a0) * i) / steps;
    shape.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 2 });
  geo.rotateX(Math.PI / 2);
  return geo;
}

function buildGemMesh(isGold) {
  const g = new THREE.Group();
  const col = isGold ? '#ffd84d' : '#42eeff';
  const em = isGold ? '#ff9d00' : '#00a8e8';
  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(isGold ? 0.62 : 0.48, 0),
    new THREE.MeshLambertMaterial({ color: col, emissive: em, emissiveIntensity: 0.65 })
  );
  gem.scale.set(0.85, 1.32, 0.85);
  gem.position.y = 0.92;
  g.add(gem);

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(isGold ? 0.55 : 0.42, isGold ? 0.95 : 0.72, 24),
    new THREE.MeshBasicMaterial({
      color: isGold ? '#ffe878' : '#8cf6ff',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.11;
  g.add(halo);

  g.userData.gem = gem;
  g.userData.halo = halo;
  return g;
}

export function init(active, api) {
  const { ctx, rand } = api;
  const ch = active.ch || 2;
  const cfg = cfgOf(ch);
  const pl = ctx.getPlayer();
  ctx.setTimeLeft(ROUND_DURATION);
  ctx.setStageTime(ROUND_DURATION * TOTAL_ROUNDS);
  api.setButtonsLocked(true);

  active.timeLimit = ROUND_DURATION;
  active.irTotalRounds = TOTAL_ROUNDS;
  active.irRound = 1;
  active.irRoundElapsed = 0;
  active.irPhase = 'play'; // 'play' | 'fall' | 'between'
  active.irPhaseT = 0;
  active.irBetweenReason = '';
  active.irBetweenLastSec = 0;
  active.irFallCount = 0;
  active.irCfg = cfg;
  active.irScore = 0;
  active.star1 = cfg.star1;
  active.star2 = cfg.star2;
  active.star3 = cfg.star3;
  active.vx = 0;
  active.vz = 0;
  active.skateSprayT = 0;
  active.fallingWater = false;
  active.fallT = 0;
  active.goldSpawnCd = 7.0;
  active.gemRespawnT = 0;
  active.irGems = [];
  active.rings = [];

  if (pl) {
    pl.pos.set(0, 0, 2.2);
    pl.facing = Math.PI;
    pl.a.root.rotation.y = Math.PI;
    pl.a.root.position.y = 0;
  }

  // 1) 深藍冰湖水面
  const waterMat = new THREE.MeshBasicMaterial({ map: getWaterTex(api) });
  waterMat.userData = { sharedMap: true };
  const waterMesh = new THREE.Mesh(new THREE.CircleGeometry(19.5, 48), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = 0.02;
  ctx.scene.add(waterMesh);
  active.meshes.push(waterMesh);
  active.waterMesh = waterMesh;

  // 2) 中央核心冰島（r = 0..4.65）
  const iceTex = getIceSurfaceTex(api);
  const coreMat = new THREE.MeshLambertMaterial({
    color: '#d4f6ff',
    map: iceTex,
    emissive: '#226898',
    emissiveIntensity: 0.22,
  });
  coreMat.userData = { sharedMap: true };
  const coreDisc = new THREE.Mesh(new THREE.CylinderGeometry(4.70, 4.60, 0.24, 36), coreMat);
  coreDisc.position.y = -0.02;
  ctx.scene.add(coreDisc);
  active.meshes.push(coreDisc);

  const coreRim = new THREE.Mesh(
    new THREE.RingGeometry(4.50, 4.72, 40),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false })
  );
  coreRim.rotation.x = -Math.PI / 2;
  coreRim.position.y = 0.11;
  ctx.scene.add(coreRim);
  active.meshes.push(coreRim);

  // 3) 5 層裂開掉落的外圈冰環（每局重置）
  const warnDur = cfg.warnDur;
  const crackTex = getCrackRingTex(api);
  const segs = 12;

  RING_SPECS.forEach((sp, rIdx) => {
    const baseColor = rIdx % 2 === 0 ? '#bceeff' : '#cbeeff';
    const wedgeGeo = createWedgeGeometry(sp.rIn, sp.rOut, segs, 0.24);
    const baseMat = new THREE.MeshLambertMaterial({
      color: baseColor,
      map: iceTex,
      emissive: '#1e6694',
      emissiveIntensity: 0.2,
    });
    baseMat.userData = { sharedMap: true };
    const wedges = [];
    for (let k = 0; k < segs; k++) {
      const ang = (k / segs) * Math.PI * 2;
      const m = new THREE.Mesh(wedgeGeo, baseMat);
      m.position.set(0, 0.1, 0);
      m.rotation.y = ang;
      if (k > 0) m.userData.sharedGeo = true;
      if (k > 0) m.userData.sharedMat = true;
      ctx.scene.add(m);
      active.meshes.push(m);
      wedges.push({
        mesh: m,
        ang,
        vy: 0,
        rx: rand(-1.6, 1.6),
        rz: rand(-1.6, 1.6),
        outV: rand(0.6, 1.5),
        baseY: 0.1,
      });
    }

    const warnMat = new THREE.MeshBasicMaterial({
      map: crackTex,
      color: '#ff6e82',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    warnMat.userData = { sharedMap: true };
    const warnMesh = new THREE.Mesh(new THREE.RingGeometry(sp.rIn + 0.06, sp.rOut - 0.06, 48), warnMat);
    warnMesh.rotation.x = -Math.PI / 2;
    warnMesh.position.y = 0.125;
    warnMesh.visible = false;
    ctx.scene.add(warnMesh);
    active.meshes.push(warnMesh);

    active.rings.push({
      idx: rIdx,
      rIn: sp.rIn,
      rOut: sp.rOut,
      warnAt: sp.dropAt - warnDur,
      dropAt: sp.dropAt,
      warnDur,
      baseColor,
      state: 'solid',
      wedges,
      mat: baseMat,
      warnMesh,
      fallT: 0,
    });
  });

  active.safeRadius = RING_SPECS[0].rOut;

  // 4) 當前安全冰面邊界發光圈
  const borderRing = new THREE.Mesh(
    new THREE.RingGeometry(0.975, 1.0, 64),
    new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  borderRing.rotation.x = -Math.PI / 2;
  borderRing.position.y = 0.13;
  borderRing.scale.setScalar(active.safeRadius);
  ctx.scene.add(borderRing);
  active.meshes.push(borderRing);
  active.borderRing = borderRing;

  // 5) 初始生成 2 顆分散的冰湖寶石（分佈更遠、需長距離滑行）
  for (let i = 0; i < 2; i++) {
    spawnGem(active, api, false);
  }

  api.setHud(
    `⛸️ 冰湖滑行｜第 1/${TOTAL_ROUNDS} 局｜寶石 <b>0</b>｜${api.fmtMMSS(ROUND_DURATION)}`,
    0,
    `3 局總分 ★${active.star1} ★★${active.star2} ★★★${active.star3}｜冰面安全半徑 ${active.safeRadius.toFixed(1)}m`
  );
}

function clearAllGems(active, api) {
  if (!active.irGems) return;
  for (const gm of active.irGems) {
    api.ctx.scene.remove(gm.mesh);
    api.disposeObj(gm.mesh);
  }
  active.irGems = [];
}

function resetIceRound(active, api) {
  const { ctx } = api;
  const pl = ctx.getPlayer();

  // 重置外圈所有冰環回到完整冰面
  for (const rg of active.rings) {
    rg.state = 'solid';
    rg.fallT = 0;
    rg.warnMesh.visible = false;
    rg.warnMesh.material.opacity = 0;
    rg.mat.color.set(rg.baseColor);
    for (const w of rg.wedges) {
      w.vy = 0;
      w.mesh.visible = true;
      w.mesh.position.set(0, w.baseY, 0);
      w.mesh.rotation.set(0, w.ang, 0);
    }
  }
  active.safeRadius = RING_SPECS[0].rOut;
  if (active.borderRing) active.borderRing.scale.setScalar(active.safeRadius);

  // 重置寶石與角色位置
  clearAllGems(active, api);
  active.vx = 0;
  active.vz = 0;
  active.fallingWater = false;
  active.fallT = 0;
  active.irRoundElapsed = 0;
  active.goldSpawnCd = 7.0;
  active.gemRespawnT = 0;

  if (pl) {
    pl.pos.set(0, 0, 2.2);
    pl.facing = Math.PI;
    pl.a.root.rotation.y = Math.PI;
    pl.a.root.position.y = 0;
    pl.state = 'idle';
    pl.a.play(pl.c.anim.idle);
  }

  for (let i = 0; i < 2; i++) {
    spawnGem(active, api, false);
  }
}

function showBetweenMsg(active, api) {
  const sec = Math.max(1, Math.ceil(active.irPhaseT));
  if (sec === active.irBetweenLastSec) return;
  active.irBetweenLastSec = sec;
  const sub = active.irBetweenReason === 'fall'
    ? `上局落水結束！冰面已重置（累計寶石 ${active.irScore} 顆）`
    : `冰面已重置，準備繼續滑行！（累計寶石 ${active.irScore} 顆）`;
  api.showCenterMsg(`⛸️ 第 ${active.irRound} 局 <span class="srm-num">${sec}</span>`, sub);
}

function enterBetweenRound(active, api, reason) {
  active.irRound++;
  active.irPhase = 'between';
  active.irPhaseT = BETWEEN_DUR;
  active.irBetweenReason = reason;
  active.irBetweenLastSec = 0;
  resetIceRound(active, api);
  api.renderArrows([]);
  api.ctx.setTimeLeft(ROUND_DURATION);
  api.ctx.AU.sfx('wave');
  showBetweenMsg(active, api);
}

export function overrideMove(active, pl, inp, dt, api) {
  if (!pl || active.ended) return true;
  const { ctx, clamp } = api;

  // 局間 3 秒重置提示：暫停滑行移動
  if (active.irPhase === 'between') {
    if (inp) inp.dodge = false;
    return true;
  }

  // 落水下沉演出中（僅結束本局，非整場）
  if (active.fallingWater || active.irPhase === 'fall') {
    active.fallT += dt;
    pl.pos.x += active.vx * 0.25 * dt;
    pl.pos.z += active.vz * 0.25 * dt;
    pl.a.root.position.y = -Math.min(2.6, active.fallT * 4.2);
    pl.a.root.rotation.y += dt * 7.5;
    if (active.fallT >= 0.72 && !active.ended) {
      active.fallingWater = false;
      if (active.irRound < TOTAL_ROUNDS) {
        enterBetweenRound(active, api, 'fall');
      } else {
        finishIceWin(active, api);
      }
    }
    return true;
  }

  const ch = active.ch || 2;
  const maxSp = 8.8 + Math.max(0, ch - 2) * 0.25;
  const accel = clamp(8.4 - Math.max(0, ch - 2) * 0.35, 7.0, 8.6);
  const brakeAccel = clamp(9.6 - Math.max(0, ch - 2) * 0.45, 8.0, 10.0);
  const coastDrag = clamp(0.55 - Math.max(0, ch - 2) * 0.04, 0.42, 0.58);

  const mx = inp ? (inp.mx || 0) : 0;
  const mz = inp ? (inp.mz || 0) : 0;
  const mLen = Math.hypot(mx, mz);

  // 冰上「閃避」＝急煞轉向（冷卻 1.6 秒）
  if (inp && inp.dodge && pl.dodgeCd <= 0) {
    inp.dodge = false;
    pl.dodgeCd = 1.6;
    active.vx *= 0.26;
    active.vz *= 0.26;
    let bx, bz;
    if (mLen > 0.15) {
      bx = mx / mLen;
      bz = mz / mLen;
    } else {
      const d0 = Math.hypot(pl.pos.x, pl.pos.z) || 1;
      bx = -pl.pos.x / d0;
      bz = -pl.pos.z / d0;
    }
    active.vx += bx * 5.6;
    active.vz += bz * 5.6;
    pl.facing = Math.atan2(bx, bz);
    pl.a.play(pl.c.anim.dodge, { loop: false, speed: 2.2, fade: 0.05 });
    ctx.burst(new THREE.Vector3(pl.pos.x, 0.25, pl.pos.z), '#e6fbff', 10, 4.2);
    ctx.ring(pl.pos, '#96f0ff', 2.0, 0.3);
    ctx.AU.sfx('ice');
  } else if (inp) {
    inp.dodge = false;
  }

  const curSp = Math.hypot(active.vx, active.vz);
  if (mLen > 0.15) {
    const ix = mx / mLen, iz = mz / mLen;
    const dot = curSp > 0.2 ? (active.vx * ix + active.vz * iz) / curSp : 1;
    const useAcc = dot < 0.15 ? brakeAccel : accel;
    const mag = Math.min(1, mLen);
    active.vx += ix * useAcc * mag * dt;
    active.vz += iz * useAcc * mag * dt;

    if (curSp > 3.2 && dot < 0.25) {
      active.skateSprayT -= dt;
      if (active.skateSprayT <= 0) {
        active.skateSprayT = 0.14;
        ctx.burst(new THREE.Vector3(pl.pos.x, 0.18, pl.pos.z), '#e8fbff', 4, 2.6, 0.85);
      }
    }
    pl.facing = Math.atan2(ix, iz);
  } else {
    const damp = Math.exp(-coastDrag * dt);
    active.vx *= damp;
    active.vz *= damp;
    if (Math.hypot(active.vx, active.vz) < 0.06) {
      active.vx = 0;
      active.vz = 0;
    }
  }

  const newSp = Math.hypot(active.vx, active.vz);
  if (newSp > maxSp) {
    active.vx *= maxSp / newSp;
    active.vz *= maxSp / newSp;
  }

  pl.pos.x += active.vx * dt;
  pl.pos.z += active.vz * dt;

  if (newSp > 1.2) {
    if (pl.state !== 'run') {
      pl.state = 'run';
      pl.a.play(pl.c.anim.run);
    }
  } else if (pl.state !== 'idle') {
    pl.state = 'idle';
    pl.a.play(pl.c.anim.idle);
  }

  const curRot = pl.a.root.rotation.y;
  const diff = Math.atan2(Math.sin(pl.facing - curRot), Math.cos(pl.facing - curRot));
  pl.a.root.rotation.y = curRot + diff * Math.min(1, dt * 12);

  // 滑出安全冰面 → 本局落水結束！
  const rNow = Math.hypot(pl.pos.x, pl.pos.z);
  if (rNow > active.safeRadius + 0.34) {
    active.fallingWater = true;
    active.irPhase = 'fall';
    active.irFallCount++;
    active.fallT = 0;
    pl.a.play(pl.c.anim.hit, { loop: false, speed: 1.0 });
    ctx.burst(new THREE.Vector3(pl.pos.x, 0.35, pl.pos.z), '#c2f4ff', 24, 6.5, 1.3);
    ctx.ring(pl.pos, '#7ce8ff', 3.4, 0.55);
    ctx.banner(`💦 第 ${active.irRound} 局落水！本局結束`, 1.4);
    ctx.AU.sfx('ice');
  }
  return true;
}

export function update(active, dt, api) {
  const { ctx, clamp, rand } = api;
  const pl = ctx.getPlayer();
  if (active.ended) return;

  if (active.waterMesh) {
    active.waterMesh.rotation.z += dt * 0.05;
  }

  // 局與局之間 3 秒重置準備階段
  if (active.irPhase === 'between') {
    active.irPhaseT -= dt;
    for (const gm of active.irGems) {
      if (gm.mesh.userData.gem) {
        gm.mesh.userData.gem.rotation.y += dt * (gm.gold ? 3.2 : 2.2);
        gm.mesh.userData.gem.position.y = 0.88 + Math.sin(active.elapsed * 3.6 + gm.phase) * 0.16;
      }
      if (gm.mesh.userData.halo) {
        gm.mesh.userData.halo.scale.setScalar(1 + 0.12 * Math.sin(active.elapsed * 5 + gm.phase));
      }
    }
    ctx.setTimeLeft(ROUND_DURATION);
    const frac = clamp(active.irScore / Math.max(1, active.star3), 0, 1);
    api.setHud(
      `⛸️ 冰湖滑行｜第 ${active.irRound}/${TOTAL_ROUNDS} 局｜寶石 <b>${active.irScore}</b>｜準備中`,
      frac,
      `3 局總分 ★${active.star1} ★★${active.star2} ★★★${active.star3}｜冰面已重置`
    );
    if (active.irPhaseT <= 0) {
      api.clearCenterMsg();
      active.irPhase = 'play';
      active.irRoundElapsed = 0;
      ctx.banner(`⛸️ 第 ${active.irRound}/${TOTAL_ROUNDS} 局開始！`, 1.2);
      ctx.AU.sfx('wave');
    } else {
      showBetweenMsg(active, api);
    }
    return;
  }

  if (active.irPhase === 'play') {
    active.irRoundElapsed += dt;
  }
  const rElapsed = active.irRoundElapsed;

  // 1) 更新外圈冰環狀態（依本局時間 rElapsed）
  let nextDropIn = null;
  for (const rg of active.rings) {
    if (rg.state === 'solid') {
      if (active.irPhase === 'play' && rElapsed >= rg.warnAt) {
        rg.state = 'warn';
        rg.warnMesh.visible = true;
        ctx.banner('⚠️ 外圈冰面出現裂紋！快往內圈滑！', 1.5);
        ctx.AU.sfx('ice');
      } else if (nextDropIn === null) {
        nextDropIn = Math.max(0, rg.dropAt - rElapsed);
      }
    } else if (rg.state === 'warn') {
      const remWarn = rg.dropAt - rElapsed;
      const frac = clamp(1 - remWarn / Math.max(0.1, rg.warnDur), 0, 1);
      const pulse = 0.78 + 0.22 * Math.sin(rElapsed * (11 + frac * 15));
      rg.warnMesh.material.opacity = (0.76 + frac * 0.24) * pulse;
      rg.mat.color.setRGB(
        0.82 + frac * 0.18,
        0.76 - frac * 0.36,
        0.84 - frac * 0.38
      );
      const jitter = frac > 0.5 ? (frac - 0.5) * 0.15 : 0.025;
      for (const w of rg.wedges) {
        w.mesh.position.y = w.baseY + Math.sin(rElapsed * 40 + w.ang * 5) * jitter;
      }
      nextDropIn = Math.max(0, remWarn);

      if (active.irPhase === 'play' && rElapsed >= rg.dropAt) {
        rg.state = 'falling';
        rg.fallT = 0;
        rg.warnMesh.visible = false;
        if (active.safeRadius > rg.rIn) {
          active.safeRadius = rg.rIn;
          if (active.borderRing) active.borderRing.scale.setScalar(active.safeRadius);
        }
        for (let k = 0; k < 12; k += 2) {
          const a = (k / 12) * Math.PI * 2;
          const rr = (rg.rIn + rg.rOut) * 0.5;
          ctx.burst(new THREE.Vector3(Math.cos(a) * rr, 0.25, Math.sin(a) * rr), '#c8f6ff', 5, 4.5);
        }
        ctx.AU.sfx('boom');
        if (pl && !active.fallingWater && active.irPhase === 'play' && Math.hypot(pl.pos.x, pl.pos.z) > active.safeRadius + 0.34) {
          active.fallingWater = true;
          active.irPhase = 'fall';
          active.irFallCount++;
          active.fallT = 0;
          pl.a.play(pl.c.anim.hit, { loop: false, speed: 1.0 });
          ctx.burst(new THREE.Vector3(pl.pos.x, 0.35, pl.pos.z), '#c2f4ff', 24, 6.5, 1.3);
          ctx.banner(`💦 第 ${active.irRound} 局落水！本局結束`, 1.4);
        }
      }
    } else if (rg.state === 'falling') {
      rg.fallT += dt;
      for (const w of rg.wedges) {
        w.vy -= 13.5 * dt;
        w.mesh.position.y += w.vy * dt;
        w.mesh.position.x += Math.cos(w.ang) * w.outV * dt;
        w.mesh.position.z += Math.sin(w.ang) * w.outV * dt;
        w.mesh.rotation.x += w.rx * dt;
        w.mesh.rotation.z += w.rz * dt;
      }
      if (rg.fallT >= 1.25) {
        rg.state = 'gone';
        for (const w of rg.wedges) w.mesh.visible = false;
      }
    }
  }

  // 2) 金寶石定時出現（偏外圈、高風險 +2）
  if (active.irPhase === 'play') {
    active.goldSpawnCd -= dt;
    if (active.goldSpawnCd <= 0) {
      active.goldSpawnCd = rand(11.0, 14.0);
      if (!active.irGems.some((g) => g.gold)) {
        spawnGem(active, api, true);
      }
    }
  }

  // 3) 更新寶石旋轉、過期、落水清除與撿取判定
  const arrows = [];
  for (let i = active.irGems.length - 1; i >= 0; i--) {
    const gm = active.irGems[i];
    gm.age += dt;
    if (gm.mesh.userData.gem) {
      gm.mesh.userData.gem.rotation.y += dt * (gm.gold ? 3.2 : 2.2);
      gm.mesh.userData.gem.position.y = 0.88 + Math.sin(active.elapsed * 3.6 + gm.phase) * 0.16;
    }
    if (gm.mesh.userData.halo) {
      const hs = 1 + 0.12 * Math.sin(active.elapsed * 5 + gm.phase);
      gm.mesh.userData.halo.scale.setScalar(hs);
    }

    const dist0 = Math.hypot(gm.x, gm.z);
    const expired = (gm.gold && gm.age >= gm.life) || dist0 > active.safeRadius - 0.35;
    if (expired) {
      ctx.scene.remove(gm.mesh);
      api.disposeObj(gm.mesh);
      active.irGems.splice(i, 1);
      continue;
    }

    if (pl && !active.fallingWater && active.irPhase === 'play' && Math.hypot(pl.pos.x - gm.x, pl.pos.z - gm.z) <= 1.44) {
      active.irScore += gm.val;
      ctx.burst(new THREE.Vector3(gm.x, 0.9, gm.z), gm.gold ? '#ffe46b' : '#6ef6ff', gm.gold ? 16 : 10, 4.8);
      ctx.ring(new THREE.Vector3(gm.x, 0.12, gm.z), gm.gold ? '#ffd84d' : '#58f0ff', 1.8, 0.3);
      ctx.floatText(gm.gold ? '✨ +2 寶石！' : '💎 +1', new THREE.Vector3(gm.x, 1.2, gm.z), 'heal');
      ctx.AU.sfx(gm.gold ? 'perfect' : 'hit');
      ctx.scene.remove(gm.mesh);
      api.disposeObj(gm.mesh);
      active.irGems.splice(i, 1);
      continue;
    }

    if (gm.gold) {
      arrows.push({ x: gm.x, z: gm.z, color: '#ffd84d', label: '+2' });
    }
  }

  // 藍寶石維持最多 2 顆，分散補給（避免集中連撿）
  if (active.irPhase === 'play') {
    const blueCnt = active.irGems.filter((g) => !g.gold).length;
    if (blueCnt < 2) {
      active.gemRespawnT -= dt;
      if (active.gemRespawnT <= 0) {
        spawnGem(active, api, false);
        active.gemRespawnT = blueCnt === 0 ? 1.05 : 2.15;
      }
    }
  }

  api.renderArrows(arrows);

  // 4) 本局計時結束 → 切下一局，或 3 局皆完後結算
  const rem = Math.max(0, ROUND_DURATION - rElapsed);
  ctx.setTimeLeft(rem);
  if (active.irPhase === 'play' && rem <= 0 && !active.fallingWater && !active.ended) {
    if (active.irRound < TOTAL_ROUNDS) {
      enterBetweenRound(active, api, 'time');
    } else {
      finishIceWin(active, api);
    }
    return;
  }

  // 5) 更新 HUD
  const frac = clamp(active.irScore / Math.max(1, active.star3), 0, 1);
  const warnTxt = nextDropIn !== null
    ? (nextDropIn <= active.irCfg.warnDur + 0.4 ? `⚠️ 裂冰 ${Math.ceil(nextDropIn)}s` : `下波裂冰 ${Math.ceil(nextDropIn)}s`)
    : '核心冰島';
  api.setHud(
    `⛸️ 冰湖滑行｜第 ${active.irRound}/${TOTAL_ROUNDS} 局｜寶石 <b>${active.irScore}</b>｜${api.fmtMMSS(rem)}`,
    frac,
    `3 局總分 ★${active.star1} ★★${active.star2} ★★★${active.star3}｜冰面 ${active.safeRadius.toFixed(1)}m｜${warnTxt}`
  );
}

export function cleanup(active, api) {
  api.clearCenterMsg();
  clearAllGems(active, api);
  const pl = api.ctx.getPlayer();
  if (pl && pl.a && pl.a.root) {
    pl.a.root.position.y = 0;
  }
}

function spawnGem(active, api, isGold) {
  const { ctx, rand } = api;
  const safeR = Math.max(3.3, active.safeRadius - 0.72);
  const pl = ctx.getPlayer();
  const minPlDist = Math.min(safeR * 1.45, Math.max(4.6, safeR * 1.05));
  const minGemGap = Math.max(3.6, safeR * 0.75);

  let bestX = 0, bestZ = 0, bestScore = -1;
  for (let tries = 0; tries < 24; tries++) {
    const a = rand(0, Math.PI * 2);
    const minFrac = isGold ? 0.76 : 0.58;
    const maxFrac = isGold ? 0.95 : 0.93;
    const r = safeR * (minFrac + Math.sqrt(Math.random()) * (maxFrac - minFrac));
    const gx = Math.cos(a) * r;
    const gz = Math.sin(a) * r;
    const dPl = pl ? Math.hypot(gx - pl.pos.x, gz - pl.pos.z) : safeR;
    let minOther = 99;
    for (const o of active.irGems) {
      const d = Math.hypot(gx - o.x, gz - o.z);
      if (d < minOther) minOther = d;
    }
    const sc = Math.min(dPl, safeR * 1.75) + Math.min(minOther, safeR * 1.5) * 0.85;
    if (sc > bestScore) {
      bestScore = sc;
      bestX = gx;
      bestZ = gz;
    }
    if (dPl >= minPlDist && minOther >= minGemGap) break;
  }

  const mesh = buildGemMesh(isGold);
  mesh.position.set(bestX, 0, bestZ);
  ctx.scene.add(mesh);
  active.irGems.push({
    x: bestX,
    z: bestZ,
    gold: isGold,
    val: isGold ? 2 : 1,
    age: 0,
    life: isGold ? 6.8 : 999,
    phase: rand(0, Math.PI * 2),
    mesh,
  });
}

function finishIceWin(active, api) {
  if (active.ended) return;
  active.ended = true;
  api.clearCenterMsg();
  const g = active.irScore;
  const stars = g >= active.star3 ? 3 : g >= active.star2 ? 2 : g >= active.star1 ? 1 : 0;
  active.won = stars >= 1;
  active.resultStars = stars;
  if (!active.won) {
    active.resultNote = `${TOTAL_ROUNDS} 局結束！共收集 ${g} 顆寶石（需至少 ${active.star1} 顆過關）`;
    api.ctx.endGame(false, false);
    return;
  }
  const fallTxt = active.irFallCount > 0 ? `（落水 ${active.irFallCount} 局）` : '（3 局零落水！）';
  active.resultNote = `完成 ${TOTAL_ROUNDS} 局滑行！共收集 ${g} 顆寶石${fallTxt}`;
  api.ctx.endGame(true);
}

export function buildDiagramSvg() {
  return `<svg viewBox="0 0 360 118" class="spi-svg" aria-hidden="true">
    <defs>
      <radialGradient id="iceWater" cx="50%" cy="55%" r="60%">
        <stop offset="0%" stop-color="#144d7e"/>
        <stop offset="100%" stop-color="#081d38"/>
      </radialGradient>
      <radialGradient id="iceDisc" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#dff8ff"/>
        <stop offset="70%" stop-color="#8de2ff"/>
        <stop offset="100%" stop-color="#58bff5"/>
      </radialGradient>
    </defs>
    <rect x="2" y="2" width="356" height="114" rx="14" fill="url(#iceWater)" stroke="rgba(140,232,255,.52)" stroke-width="2"/>
    <ellipse cx="180" cy="66" rx="126" ry="34" fill="#68c6f8" opacity="0.40" stroke="#ff6b7a" stroke-width="2.4" stroke-dasharray="9 5"/>
    <path d="M68 58 L86 64 L76 72 M292 56 L276 64 L290 73 M126 35 L134 44 L124 47 M232 95 L222 86 L236 82" stroke="#ff8899" stroke-width="2.1" fill="none" stroke-linecap="round"/>
    <ellipse cx="180" cy="66" rx="92" ry="25" fill="url(#iceDisc)" stroke="#ffffff" stroke-width="2"/>
    <path d="M122 70 Q162 49 208 60 T240 73" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-dasharray="5 4" opacity="0.9"/>
    <circle cx="152" cy="61" r="8.5" fill="#ffe699" stroke="#ffffff" stroke-width="1.8"/>
    <text x="152" y="65" text-anchor="middle" font-size="10">⛸️</text>
    <polygon points="218,54 225,61 218,68 211,61" fill="#46f0ff" stroke="#ffffff" stroke-width="1.5"/>
    <polygon points="252,62 260,70 252,78 244,70" fill="#ffd84d" stroke="#fff9d6" stroke-width="1.8"/>
    <polygon points="118,71 124,77 118,83 112,77" fill="#46f0ff" stroke="#ffffff" stroke-width="1.5"/>
    <text x="180" y="20" text-anchor="middle" fill="#dcf8ff" font-size="11.5" font-weight="800">⛸️ 共玩 3 局（每局 ${ROUND_DURATION} 秒）・落水只結束當局、寶石累計！</text>
    <text x="180" y="111" text-anchor="middle" fill="#b8f0ff" font-size="11" font-weight="800">💎 藍寶石 +1・✨ 金寶石 +2・按「閃避」可急煞變向！</text>
  </svg>`;
}

export function buildIntroGuide(active) {
  const cfg = cfgOf(active ? active.ch : 2);
  return {
    win: `共滑 <b>${TOTAL_ROUNDS} 局</b>（每局 ${ROUND_DURATION} 秒，局間冰面重置），3 局累計至少 <b>${cfg.star1} 顆</b>寶石就過關（<b>${cfg.star2}</b> 顆 2 星、<b>${cfg.star3}</b> 顆 3 星！）。`,
    lose: `某局落水只會結束該局，${TOTAL_ROUNDS} 局都打完後總寶石未達 <b>${cfg.star1} 顆</b>才算失敗。`,
    tip: '冰面超滑有慣性，轉彎要 <b>提早拉方向</b>；按 <b>「閃避」</b> 可急煞變向！看到外圈 <b>紅色裂紋</b> 快滑回內圈！',
  };
}
