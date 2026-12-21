// 小遊戲 1：⭐ 流星收集賽（starfall）
// 60 秒內收集落下的小／中／大星星（1／3／5 分），閃避密集落石與後段出現的深紅「炸彈星」（-5 分）
import * as THREE from 'three';

export const id = 'starfall';
export const attackLocked = true;
export const cameraConfig = { zoom: 1.24, centerBias: 0.65, zOff: -0.4 };

const DURATION = 60;
const INVERT_AT = 45;
const INVERT_WARN_AT = 43;
const PLAY_R = 12.6;
const MAX_STARS = 15;
const MAX_ROCKS = 14;
const MAX_BOMBS = 6;
const BOMB_START_T = 18;

// 第 1～5 章難度曲線（門檻、出星間隔、落石頻率約 -15%、同時落石上限、預警時間、落石扣分、炸彈星間隔／扣分）
const CH_CFG = [
  { stars: [40, 62, 90], starGap: 1.04, rockGap: 1.83, rockMax: 2, warnDur: 0.70, rockPen: 4, bombGap: 4.2, bombPen: 5 },
  { stars: [42, 64, 92], starGap: 0.97, rockGap: 1.65, rockMax: 3, warnDur: 0.68, rockPen: 4, bombGap: 3.8, bombPen: 5 },
  { stars: [44, 66, 94], starGap: 0.90, rockGap: 1.51, rockMax: 3, warnDur: 0.66, rockPen: 4, bombGap: 3.4, bombPen: 5 },
  { stars: [46, 68, 96], starGap: 0.85, rockGap: 1.37, rockMax: 4, warnDur: 0.64, rockPen: 5, bombGap: 3.1, bombPen: 6 },
  { stars: [48, 70, 98], starGap: 0.80, rockGap: 1.25, rockMax: 4, warnDur: 0.62, rockPen: 5, bombGap: 2.8, bombPen: 6 },
];

const STAR_TIERS = [
  { key: 'small',  pts: 1, r: 0.44, pickupR: 1.52, life: 4.9, color: '#ffe868', em: '#ffb820', ring: '#fff08a', label: '+1 ⭐' },
  { key: 'medium', pts: 3, r: 0.62, pickupR: 1.68, life: 4.3, color: '#78f0ff', em: '#26b8ff', ring: '#8cf4ff', label: '+3 🌟' },
  { key: 'big',    pts: 5, r: 0.84, pickupR: 1.86, life: 3.7, color: '#ff96ec', em: '#ff48b8', ring: '#ffd866', label: '+5 ✨' },
];

let sharedStarGeo = null;
let sharedRockGeo = null;

function getStarGeometry() {
  if (sharedStarGeo) return sharedStarGeo;
  const shape = new THREE.Shape();
  const spikes = 5, outer = 0.62, inner = 0.28;
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 === 0 ? outer : inner;
    const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  sharedStarGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelSize: 0.06,
    bevelThickness: 0.06,
  });
  sharedStarGeo.center();
  return sharedStarGeo;
}

function getRockGeometry() {
  if (sharedRockGeo) return sharedRockGeo;
  sharedRockGeo = new THREE.DodecahedronGeometry(0.72, 0);
  return sharedRockGeo;
}

function buildStarMesh(tier, api) {
  const g = new THREE.Group();
  const s = tier.r / 0.56;
  const mat = new THREE.MeshLambertMaterial({
    color: tier.color,
    emissive: tier.em,
    emissiveIntensity: tier.pts >= 5 ? 0.65 : 0.42,
    flatShading: true,
  });
  const body = new THREE.Mesh(getStarGeometry(), mat);
  body.scale.setScalar(s);
  body.rotation.x = -0.32;
  g.add(body);

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(tier.r * 0.85, tier.r * 1.38, 20),
    api.glowMat(tier.ring, tier.pts >= 5 ? 0.78 : 0.55, true)
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.06;
  g.add(halo);

  let beam = null;
  if (tier.pts >= 5) {
    beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.55, 5.2, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#ffe280',
        transparent: true,
        opacity: 0.26,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    beam.position.y = 2.6;
    g.add(beam);
  }

  g.userData = { body, halo, beam, mat };
  return g;
}

function buildBombStarMesh(api) {
  const g = new THREE.Group();
  const body = new THREE.Group();

  const starMat = new THREE.MeshLambertMaterial({
    color: '#2c1424',
    emissive: '#ff2418',
    emissiveIntensity: 0.68,
    flatShading: true,
  });
  const core = new THREE.Mesh(getStarGeometry(), starMat);
  core.scale.setScalar(1.22);
  core.rotation.x = -0.22;
  body.add(core);

  // 外刺與紅橘引信火花（與一般亮黃／青／粉星一眼區隔）
  const spikeMat = new THREE.MeshBasicMaterial({ color: '#ff4824' });
  const spike = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), spikeMat);
  spike.scale.set(1.15, 0.55, 1.15);
  body.add(spike);

  const sparkMat = new THREE.MeshBasicMaterial({ color: '#ffcf38' });
  const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), sparkMat);
  spark.position.set(0, 0.78, 0);
  body.add(spark);

  g.add(body);

  const haloMat = api.glowMat('#ff3828', 0.82, false);
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.88, 1.32, 22), haloMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.06;
  g.add(halo);

  const warnDiskMat = new THREE.MeshBasicMaterial({
    color: '#4a0814',
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const warnDisk = new THREE.Mesh(new THREE.CircleGeometry(0.92, 18), warnDiskMat);
  warnDisk.rotation.x = -Math.PI / 2;
  warnDisk.position.y = 0.045;
  g.add(warnDisk);

  g.userData = { body, spark, halo, haloMat };
  return g;
}

function buildRockWarnAndMesh(api) {
  const warn = new THREE.Group();
  const shadowMat = new THREE.MeshBasicMaterial({
    color: '#1a0c18',
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.55, 22), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.05;
  warn.add(shadow);

  const ringMat = api.glowMat('#ff5636', 0.88, false);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.38, 1.72, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.065;
  warn.add(ring);

  const innerMat = api.glowMat('#ffaa44', 0.55, false);
  const inner = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.26, 20), innerMat);
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = 0.07;
  warn.add(inner);

  const rockMat = new THREE.MeshLambertMaterial({
    color: '#6b5e72',
    emissive: '#3a1a10',
    emissiveIntensity: 0.22,
    flatShading: true,
  });
  const rock = new THREE.Mesh(getRockGeometry(), rockMat);
  rock.scale.set(1.12, 0.96, 1.05);

  warn.userData = { shadow, shadowMat, ring, ringMat, inner, innerMat };
  return { warn, rock };
}

function cfgOf(ch) {
  return CH_CFG[Math.max(0, Math.min(CH_CFG.length - 1, (ch || 1) - 1))];
}

function pickStarTier(fever) {
  const r = Math.random();
  if (fever) {
    if (r < 0.28) return STAR_TIERS[2];
    if (r < 0.68) return STAR_TIERS[1];
    return STAR_TIERS[0];
  }
  if (r < 0.17) return STAR_TIERS[2];
  if (r < 0.50) return STAR_TIERS[1];
  return STAR_TIERS[0];
}

function randomSpot(api, avoidList = [], minGap = 2.1, maxR = PLAY_R) {
  for (let tries = 0; tries < 12; tries++) {
    const a = api.rand(0, Math.PI * 2);
    const r = Math.sqrt(Math.random()) * maxR;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    let ok = true;
    for (const o of avoidList) {
      if (Math.hypot(o.x - x, o.z - z) < minGap) { ok = false; break; }
    }
    if (ok) return { x, z };
  }
  const a = api.rand(0, Math.PI * 2), r = api.rand(1.5, maxR);
  return { x: Math.cos(a) * r, z: Math.sin(a) * r };
}

// 讓星星落點更分散：優先挑選遠離其他星星且與玩家保持跑動距離的落點（偏外環與不同象限）
function spreadStarSpot(api, avoidList, pl, minGap = 3.6, maxR = PLAY_R - 0.5) {
  let best = null, bestScore = -1e9;
  for (let tries = 0; tries < 18; tries++) {
    const a = api.rand(0, Math.PI * 2);
    const r = (0.34 + 0.66 * Math.sqrt(Math.random())) * maxR;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    let minD = 99;
    for (const o of avoidList) {
      const d = Math.hypot(o.x - x, o.z - z);
      if (d < minD) minD = d;
    }
    const pd = pl ? Math.hypot(pl.pos.x - x, pl.pos.z - z) : 7;
    // 偏好離其他星星遠且離玩家 5.5m 以上的位置，但避免超出邊界
    const sc = Math.min(minD, 6.2) * 1.4 + Math.min(pd, 11.0) * 0.75 + (minD >= minGap ? 4 : -4);
    if (sc > bestScore) { bestScore = sc; best = { x, z }; }
  }
  return best || randomSpot(api, avoidList, minGap, maxR);
}

export function init(active, api) {
  const { ctx } = api;
  const cfg = cfgOf(active.ch);
  ctx.setTimeLeft(DURATION);
  ctx.setStageTime(DURATION);
  api.setButtonsLocked(true);

  const pl = ctx.getPlayer();
  if (pl) pl.pos.set(0, 0, 2.2);

  // 地面星光場地邊界圈（清楚標示流星落點範圍）
  const border = new THREE.Mesh(
    new THREE.RingGeometry(PLAY_R + 0.2, PLAY_R + 0.55, 48),
    api.glowMat('#88dcff', 0.45, false)
  );
  border.rotation.x = -Math.PI / 2;
  border.position.y = 0.04;
  ctx.scene.add(border);
  active.meshes.push(border);

  active.sfCfg = cfg;
  active.sfScore = 0;
  active.sfPicked = 0;
  active.sfBigPicked = 0;
  active.sfRockHits = 0;
  active.sfBombHits = 0;
  active.sfStars = [];
  active.sfRocks = [];
  active.sfBombs = [];
  active.sfStarCd = 0.28;
  active.sfRockCd = 1.15;
  active.sfBombCd = 1.0;
  active.sfBombBanner = false;
  active.sfFeverDone = false;
  active.invertMove = false;
  active.sfInvertWarned = false;
  active.sfInvertDone = false;
  active.sfInvertMsgT = 0;
  api.setInvertMoveUi(false);
  api.clearTopTip();

  // 開場先鋪 3 顆分散的星星（1 大 1 中 1 小）讓玩家立刻看懂目標並起跑
  const initTiers = [STAR_TIERS[0], STAR_TIERS[1], STAR_TIERS[2]];
  for (let i = 0; i < initTiers.length; i++) {
    const ang = -Math.PI * 0.85 + i * 0.95;
    spawnStar(active, api, initTiers[i], Math.cos(ang) * 7.6, Math.sin(ang) * 6.2 - 1.0, true);
  }
  refreshHud(active, api);
}

function spawnStar(active, api, tier, x, z, landed = false) {
  if (active.sfStars.length >= MAX_STARS) return;
  const g = buildStarMesh(tier, api);
  const fallDur = 0.62;
  const y0 = landed ? 0.72 : 12.5;
  g.position.set(x, 0, z);
  g.userData.body.position.y = y0;
  api.ctx.scene.add(g);
  active.sfStars.push({
    tier, x, z, g,
    y: y0,
    fallT: landed ? fallDur : 0,
    fallDur,
    age: 0,
    life: tier.life,
    phase: api.rand(0, Math.PI * 2),
  });
}

function spawnRock(active, api, x, z) {
  if (active.sfRocks.length >= MAX_ROCKS) return;
  const cfg = active.sfCfg;
  const { warn, rock } = buildRockWarnAndMesh(api);
  warn.position.set(x, 0, z);
  rock.position.set(x, 16.5, z);
  api.ctx.scene.add(warn);
  api.ctx.scene.add(rock);
  active.sfRocks.push({
    x, z, warn, rock,
    t: 0,
    dur: cfg.warnDur,
    r: 1.85,
    rotSpdX: api.rand(2.5, 5.0),
    rotSpdZ: api.rand(-4.0, 4.0),
  });
}

function spawnBombStar(active, api, x, z) {
  if (active.sfBombs.length >= MAX_BOMBS) return;
  const g = buildBombStarMesh(api);
  const fallDur = 0.56;
  g.position.set(x, 0, z);
  g.userData.body.position.y = 12.5;
  api.ctx.scene.add(g);
  active.sfBombs.push({
    x, z, g,
    y: 12.5,
    fallT: 0,
    fallDur,
    age: 0,
    life: 6.2,
    pickupR: 1.52,
    phase: api.rand(0, Math.PI * 2),
  });
}

function removeBombAt(active, idx, api) {
  const b = active.sfBombs[idx];
  if (!b) return;
  api.ctx.scene.remove(b.g);
  b.g.traverse(o => {
    if (o.isMesh) {
      if (o.geometry !== sharedStarGeo) o.geometry.dispose();
      if (o.material) o.material.dispose();
    }
  });
  active.sfBombs.splice(idx, 1);
}

function removeStarAt(active, idx, api) {
  const s = active.sfStars[idx];
  if (!s) return;
  api.ctx.scene.remove(s.g);
  s.g.traverse(o => {
    if (o.isMesh) {
      if (o.geometry !== sharedStarGeo) o.geometry.dispose();
      if (o.material) o.material.dispose();
    }
  });
  active.sfStars.splice(idx, 1);
}

function removeRockAt(active, idx, api) {
  const rk = active.sfRocks[idx];
  if (!rk) return;
  api.ctx.scene.remove(rk.warn);
  api.ctx.scene.remove(rk.rock);
  rk.warn.traverse(o => {
    if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); }
  });
  if (rk.rock.material) rk.rock.material.dispose();
  active.sfRocks.splice(idx, 1);
}

function currentStars(score, cfg) {
  const [s1, s2, s3] = cfg.stars;
  return score >= s3 ? 3 : score >= s2 ? 2 : score >= s1 ? 1 : 0;
}

function refreshHud(active, api) {
  const cfg = active.sfCfg;
  const [s1, s2, s3] = cfg.stars;
  const rem = Math.max(0, DURATION - active.elapsed);
  const st = currentStars(active.sfScore, cfg);
  const starMarks = '★'.repeat(st) + '☆'.repeat(3 - st);
  const frac = api.clamp(active.sfScore / s3, 0, 1);
  api.setHud(
    `⭐ 流星收集賽｜<b>${active.sfScore} 分</b> ${starMarks}｜${api.fmtMMSS(rem)}`,
    frac,
    active.invertMove
      ? `🔄 操控顛倒中！目標 ★${s1} ★★${s2} ★★★${s3}｜小+1 中+3 大+5`
      : `目標 ★${s1} ★★${s2} ★★★${s3}｜小+1 中+3 大+5・閃落石與深紅炸彈星！`
  );
}

export function update(active, dt, api) {
  const { ctx } = api;
  const pl = ctx.getPlayer();
  const cfg = active.sfCfg;
  const progress = api.clamp(active.elapsed / DURATION, 0, 1);
  const rem = Math.max(0, DURATION - active.elapsed);
  const fever = rem <= 12;

  if (active.elapsed >= BOMB_START_T && !active.sfBombBanner) {
    active.sfBombBanner = true;
    ctx.banner('💣 小心「炸彈星」！碰到會爆炸扣分！', 1.6);
    ctx.AU.sfx('wave');
  }
  if (active.elapsed >= INVERT_WARN_AT && !active.sfInvertWarned) {
    active.sfInvertWarned = true;
    active.sfInvertMsgT = 1.5;
    api.showTopTip('🔄 2 秒後方向鏡射！最後 15 秒反方向操作');
    ctx.AU.sfx('wave');
  }
  if (active.elapsed >= INVERT_AT && !active.sfInvertDone) {
    active.sfInvertDone = true;
    active.invertMove = true;
    active.sfInvertMsgT = 1.5;
    api.showTopTip('🔄 方向鏡射開始！最後 15 秒反方向操作', 'warn');
    api.setInvertMoveUi(true);
    ctx.AU.sfx('wave');
  }
  if (active.sfInvertMsgT > 0) {
    active.sfInvertMsgT -= dt;
    if (active.sfInvertMsgT <= 0) {
      api.clearTopTip();
    }
  }
  if (fever && !active.sfFeverDone) {
    active.sfFeverDone = true;
    ctx.banner('🌟 流星雨來了！最後 12 秒大星＆落石全面加速！', 1.6);
    ctx.AU.sfx('wave');
  }

  // 1) 生成流星（落點更分散，避免扎堆）
  active.sfStarCd -= dt;
  if (active.sfStarCd <= 0) {
    active.sfStarCd = cfg.starGap * (fever ? 0.72 : 1.0) * api.rand(0.86, 1.16);
    const tier = pickStarTier(fever);
    const avoid = [
      ...active.sfStars.map(s => ({ x: s.x, z: s.z })),
      ...active.sfBombs.map(b => ({ x: b.x, z: b.z })),
    ];
    const pt = spreadStarSpot(api, avoid, pl, 3.6, PLAY_R - 0.5);
    spawnStar(active, api, tier, pt.x, pt.z, false);
  }

  // 2) 生成落石（更密更多：1 顆封走位＋其餘隨機封區，預警略短但清楚）
  active.sfRockCd -= dt;
  if (active.sfRockCd <= 0) {
    active.sfRockCd = cfg.rockGap * (1.0 - progress * 0.34) * (fever ? 0.84 : 1.0) * api.rand(0.84, 1.12);
    const count = Math.min(
      cfg.rockMax,
      1 + (progress > 0.22 ? 1 : 0) + (progress > 0.55 ? 1 : 0) + (progress > 0.80 ? 1 : 0)
    );
    const used = [];
    for (let i = 0; i < count; i++) {
      let pt;
      if (i === 0 && pl && Math.random() < 0.72) {
        const ang = api.rand(0, Math.PI * 2);
        const off = api.rand(0.3, 2.3);
        const rx = api.clamp(pl.pos.x + Math.cos(ang) * off, -PLAY_R + 1, PLAY_R - 1);
        const rz = api.clamp(pl.pos.z + Math.sin(ang) * off, -PLAY_R + 1, PLAY_R - 1);
        pt = { x: rx, z: rz };
      } else if (i === 1 && active.sfStars.length > 0 && Math.random() < 0.45) {
        // 偶爾有一顆落石落在星星附近，逼玩家算時機撿星
        const st = active.sfStars[(Math.random() * active.sfStars.length) | 0];
        const ang = api.rand(0, Math.PI * 2);
        pt = {
          x: api.clamp(st.x + Math.cos(ang) * api.rand(0.8, 2.2), -PLAY_R + 1, PLAY_R - 1),
          z: api.clamp(st.z + Math.sin(ang) * api.rand(0.8, 2.2), -PLAY_R + 1, PLAY_R - 1),
        };
      } else {
        pt = randomSpot(api, used, 2.8, PLAY_R - 0.8);
      }
      used.push(pt);
      spawnRock(active, api, pt.x, pt.z);
    }
  }

  // 2.5) 後段生成「炸彈星」（撿到會爆炸扣分；保持與玩家和一般星星安全距離避免不公平重疊）
  if (active.elapsed >= BOMB_START_T) {
    active.sfBombCd -= dt;
    if (active.sfBombCd <= 0) {
      active.sfBombCd = cfg.bombGap * (fever ? 0.75 : 1.0) * api.rand(0.82, 1.18);
      const avoid = [
        ...active.sfStars.map(s => ({ x: s.x, z: s.z })),
        ...active.sfBombs.map(b => ({ x: b.x, z: b.z })),
      ];
      if (pl) avoid.push({ x: pl.pos.x, z: pl.pos.z });
      const pt = randomSpot(api, avoid, 2.5, PLAY_R - 1.2);
      spawnBombStar(active, api, pt.x, pt.z);
    }
  }

  // 3) 更新星星下落、旋轉、撿取與過期
  for (let i = active.sfStars.length - 1; i >= 0; i--) {
    const s = active.sfStars[i];
    const ud = s.g.userData;
    if (s.fallT < s.fallDur) {
      s.fallT = Math.min(s.fallDur, s.fallT + dt);
      const k = s.fallT / s.fallDur;
      const ease = 1 - Math.pow(1 - k, 2.2);
      s.y = 12.5 * (1 - ease) + 0.72;
      ud.body.position.y = s.y;
      ud.body.rotation.y += dt * 4.5;
      ud.halo.scale.setScalar(0.35 + k * 0.65);
    } else {
      s.age += dt;
      ud.body.position.y = 0.72 + Math.sin(s.age * 4.4 + s.phase) * 0.16;
      ud.body.rotation.y += dt * 2.2;
      const left = s.life - s.age;
      if (left < 1.35) {
        s.g.visible = Math.sin(left * 22) > -0.25;
      }
      if (s.age >= s.life) {
        removeStarAt(active, i, api);
        continue;
      }
    }

    // 撿取判定（落地或快落地即可撿）
    if (pl && s.y <= 2.1) {
      const d = Math.hypot(pl.pos.x - s.x, pl.pos.z - s.z);
      if (d <= s.tier.pickupR) {
        active.sfScore += s.tier.pts;
        active.sfPicked++;
        if (s.tier.pts >= 5) active.sfBigPicked++;
        const pos3 = new THREE.Vector3(s.x, 1.0, s.z);
        ctx.floatText(s.tier.label, pos3, s.tier.pts >= 5 ? 'heal' : 'info');
        ctx.burst(pos3, s.tier.color, s.tier.pts >= 5 ? 18 : 10, s.tier.pts >= 5 ? 6.5 : 4.2);
        if (s.tier.pts >= 3) ctx.ring(pos3, s.tier.ring, s.tier.pts >= 5 ? 3.2 : 2.1, 0.35);
        ctx.AU.sfx(s.tier.pts >= 5 ? 'loot2' : s.tier.pts >= 3 ? 'loot1' : 'loot0');
        removeStarAt(active, i, api);
      }
    }
  }

  // 4) 更新落石預警影子與砸落
  for (let i = active.sfRocks.length - 1; i >= 0; i--) {
    const rk = active.sfRocks[i];
    rk.t += dt;
    const k = api.clamp(rk.t / rk.dur, 0, 1);
    const ud = rk.warn.userData;
    // 影子隨落石逼近放大變深、內圈快速收縮對齊
    const shScale = 0.38 + k * 0.74;
    ud.shadow.scale.setScalar(shScale);
    ud.shadowMat.opacity = 0.38 + k * 0.42;
    const inScale = 0.4 + k * 5.6;
    ud.inner.scale.setScalar(inScale);
    ud.ringMat.opacity = 0.65 + 0.32 * Math.sin(rk.t * 24);

    // 落石從高空加速落下
    const fallK = k * k;
    rk.rock.position.y = 16.5 * (1 - fallK) + 0.55;
    rk.rock.rotation.x += rk.rotSpdX * dt;
    rk.rock.rotation.z += rk.rotSpdZ * dt;

    if (rk.t >= rk.dur) {
      const pos3 = new THREE.Vector3(rk.x, 0.4, rk.z);
      ctx.burst(pos3, '#a89688', 12, 5.2);
      ctx.ring(pos3, '#ff6844', rk.r * 1.15, 0.32);
      ctx.AU.sfx('boom');
      if (pl && pl.state !== 'dodge' && pl.iframe <= 0) {
        const d = Math.hypot(pl.pos.x - rk.x, pl.pos.z - rk.z);
        if (d <= rk.r) {
          active.sfRockHits++;
          active.sfScore = Math.max(0, active.sfScore - cfg.rockPen);
          ctx.edgeFlash();
          ctx.floatText(`💥 -${cfg.rockPen} 分！暈眩！`, pl.pos.clone().setY(1.6), 'hurt');
          // 強制短暫暈眩 0.75 秒（保護期 1.1 秒避免連砸）
          if (!ctx.stunPlayer(pl, 0.75)) {
            pl.state = 'hit'; pl.st = 0; pl.dur = 0.75; pl.iframe = 1.1;
            pl.a.play(pl.c.anim.hit, { loop: false, speed: 0.9 });
            ctx.AU.sfx('hurt');
          } else {
            pl.iframe = Math.max(pl.iframe || 0, 1.1);
            pl.stunImm = 1.15;
          }
        }
      }
      removeRockAt(active, i, api);
    }
  }

  // 4.5) 更新炸彈星（下落、紅圈警示、碰到爆炸扣分）
  for (let i = active.sfBombs.length - 1; i >= 0; i--) {
    const b = active.sfBombs[i];
    const ud = b.g.userData;
    if (b.fallT < b.fallDur) {
      b.fallT = Math.min(b.fallDur, b.fallT + dt);
      const k = b.fallT / b.fallDur;
      const ease = 1 - Math.pow(1 - k, 2.2);
      b.y = 12.5 * (1 - ease) + 0.74;
      ud.body.position.y = b.y;
      ud.body.rotation.y -= dt * 5.2;
      ud.halo.scale.setScalar(0.35 + k * 0.65);
    } else {
      b.age += dt;
      ud.body.position.y = 0.74 + Math.sin(b.age * 6.5 + b.phase) * 0.14;
      ud.body.rotation.y -= dt * 3.0;
      ud.spark.scale.setScalar(0.75 + 0.45 * Math.sin(b.age * 28));
      ud.haloMat.opacity = 0.58 + 0.34 * Math.sin(b.age * 16);
      const left = b.life - b.age;
      if (left < 1.2) b.g.visible = Math.sin(left * 22) > -0.25;
      if (b.age >= b.life) {
        removeBombAt(active, i, api);
        continue;
      }
    }

    if (pl && b.y <= 1.8 && pl.state !== 'dodge' && pl.iframe <= 0) {
      const d = Math.hypot(pl.pos.x - b.x, pl.pos.z - b.z);
      if (d <= b.pickupR) {
        active.sfBombHits++;
        active.sfScore = Math.max(0, active.sfScore - cfg.bombPen);
        const pos3 = new THREE.Vector3(b.x, 0.9, b.z);
        ctx.burst(pos3, '#ff4824', 20, 6.8);
        ctx.ring(pos3, '#ff3428', 3.4, 0.40);
        ctx.edgeFlash();
        ctx.floatText(`💣 -${cfg.bombPen} 炸彈星！`, pos3, 'hurt');
        ctx.AU.sfx('boom');
        pl.state = 'hit'; pl.st = 0; pl.dur = 0.55; pl.iframe = 0.9;
        pl.a.play(pl.c.anim.hit, { loop: false, speed: 1.1 });
        removeBombAt(active, i, api);
      }
    }
  }

  // 5) 畫面邊緣箭頭指出場上最大顆的大星星（若有在視野外）
  const bigArrows = active.sfStars
    .filter(s => s.tier.pts >= 5)
    .slice(0, 2)
    .map(s => ({ x: s.x, z: s.z, color: '#ffd866', label: '大星+5' }));
  api.renderArrows(bigArrows);

  refreshHud(active, api);

  // 6) 時間到結算
  if (active.elapsed >= DURATION || ctx.getTimeLeft() <= 0) {
    active.ended = true;
    active.invertMove = false;
    api.setInvertMoveUi(false);
    api.clearTopTip();
    api.clearCenterMsg();
    const stars = currentStars(active.sfScore, cfg);
    active.won = stars >= 1;
    active.resultStars = stars;
    active.resultNote = `總分 ${active.sfScore} 分（星星 ${active.sfPicked} 顆・大星 ${active.sfBigPicked} 顆・落石 ${active.sfRockHits} 次・炸彈星 ${active.sfBombHits} 次）`;
    ctx.endGame(active.won, false);
  }
}

export function onPlayerDown(active, p) {
  if (!p) return false;
  p.hp = p.maxHp;
  p.iframe = 1.0;
  return true;
}

export function cleanup(active, api) {
  active.invertMove = false;
  api.setInvertMoveUi(false);
  api.clearTopTip();
  api.clearCenterMsg();
  if (active.sfStars) {
    while (active.sfStars.length) removeStarAt(active, active.sfStars.length - 1, api);
  }
  if (active.sfRocks) {
    while (active.sfRocks.length) removeRockAt(active, active.sfRocks.length - 1, api);
  }
  if (active.sfBombs) {
    while (active.sfBombs.length) removeBombAt(active, active.sfBombs.length - 1, api);
  }
}

export function buildDiagramSvg() {
  return `<svg viewBox="0 0 360 118" class="spi-svg" aria-hidden="true">
    <rect x="2" y="2" width="356" height="114" rx="14" fill="#1e1b46" stroke="rgba(255,228,128,.55)" stroke-width="2"/>
    <g transform="translate(50,48)">
      <polygon points="0,-13 4,-4 13,-4 6,2 9,12 0,6 -9,12 -6,2 -13,-4 -4,-4" fill="#ffe868" stroke="#fff8d0" stroke-width="1.5"/>
      <text x="0" y="30" text-anchor="middle" font-size="11" font-weight="900" fill="#ffe888">小 +1</text>
    </g>
    <g transform="translate(110,48)">
      <polygon points="0,-17 5,-5 17,-5 8,3 11,15 0,8 -11,15 -8,3 -17,-5 -5,-5" fill="#78f0ff" stroke="#e8fdff" stroke-width="1.8"/>
      <text x="0" y="30" text-anchor="middle" font-size="11" font-weight="900" fill="#98f4ff">中 +3</text>
    </g>
    <g transform="translate(174,46)">
      <circle r="22" fill="rgba(255,150,236,.18)"/>
      <polygon points="0,-20 6,-7 20,-7 9,3 13,17 0,9 -13,17 -9,3 -20,-7 -6,-7" fill="#ff96ec" stroke="#fff2b0" stroke-width="2"/>
      <text x="0" y="32" text-anchor="middle" font-size="11.5" font-weight="900" fill="#ffd8f8">大 +5！</text>
    </g>
    <g transform="translate(242,48)">
      <circle r="20" fill="rgba(255,56,40,.18)" stroke="#ff3828" stroke-width="1.6" stroke-dasharray="4 3"/>
      <polygon points="0,-16 5,-5 16,-5 7,2 10,14 0,7 -10,14 -7,2 -16,-5 -5,-5" fill="#321426" stroke="#ff4a2e" stroke-width="2"/>
      <circle cx="0" cy="-19" r="3.5" fill="#ffd438"/>
      <text x="0" y="32" text-anchor="middle" font-size="11" font-weight="900" fill="#ff9a8a">炸彈星 -5</text>
    </g>
    <g transform="translate(310,48)">
      <ellipse cx="0" cy="18" rx="22" ry="7" fill="rgba(20,8,20,.65)" stroke="#ff5e40" stroke-width="2" stroke-dasharray="5 3"/>
      <polygon points="-12,-16 2,-22 14,-10 10,4 -6,8 -14,-4" fill="#7c6e86" stroke="#d8c8e2" stroke-width="1.8"/>
      <path d="M0,-2 L0,12" stroke="#ff7252" stroke-width="3" stroke-linecap="round"/>
      <text x="0" y="32" text-anchor="middle" font-size="11" font-weight="900" fill="#ff9a8a">落石扣分＋暈</text>
    </g>
    <text x="180" y="110" text-anchor="middle" font-size="11.5" font-weight="800" fill="#e8f2ff">快跑搶接分散星星，避開紅圈落石與後段深紅炸彈星！</text>
  </svg>`;
}

export function buildIntroGuide(active) {
  const cfg = cfgOf(active ? active.ch : 1);
  const [s1, s2, s3] = cfg.stars;
  return {
    win: `60 秒內收集星星達 <b>${s1} 分</b> 就過關（<b>${s2} 分</b> 2 星、<b>${s3} 分</b> 3 星！）。`,
    lose: `時間結束時未達 <b>${s1} 分</b> 算失敗（落石扣 <b>${cfg.rockPen} 分</b> 並暈眩、後段 <b>深紅炸彈星扣 ${cfg.bombPen} 分</b>）。`,
    tip: '優先搶接 <b>粉金大星（+5）</b> 與 <b>藍星（+3）</b>！<b>最後 15 秒（第 45 秒起）操控會變成上下左右鏡像顛倒（🔄）</b>，前面皆正常操作，看到提示記得反方向推搖桿！',
  };
}
