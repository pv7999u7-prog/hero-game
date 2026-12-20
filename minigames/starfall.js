// 小遊戲 1：⭐ 流星收集賽（starfall）
// 60 秒內收集落下的小／中／大星星（1／3／5 分），閃避有地面影子預警（約 0.8 秒）的落石
import * as THREE from 'three';

export const id = 'starfall';
export const attackLocked = true;
export const cameraConfig = { zoom: 1.24, centerBias: 0.65, zOff: -0.4 };

const DURATION = 60;
const PLAY_R = 11.8;
const MAX_STARS = 16;
const MAX_ROCKS = 8;

// 第 1～5 章難度曲線（門檻、出星間隔、落石頻率與預警時間）
const CH_CFG = [
  { stars: [34, 60, 86],  starGap: 1.02, rockGap: 2.55, rockMax: 1, warnDur: 0.86, rockPen: 3 },
  { stars: [40, 68, 96],  starGap: 0.94, rockGap: 2.20, rockMax: 2, warnDur: 0.84, rockPen: 3 },
  { stars: [46, 76, 106], starGap: 0.87, rockGap: 1.95, rockMax: 2, warnDur: 0.82, rockPen: 3 },
  { stars: [52, 84, 116], starGap: 0.81, rockGap: 1.72, rockMax: 2, warnDur: 0.80, rockPen: 3 },
  { stars: [58, 92, 126], starGap: 0.75, rockGap: 1.52, rockMax: 3, warnDur: 0.78, rockPen: 4 },
];

const STAR_TIERS = [
  { key: 'small',  pts: 1, r: 0.44, pickupR: 1.55, life: 5.8, color: '#ffe868', em: '#ffb820', ring: '#fff08a', label: '+1 ⭐' },
  { key: 'medium', pts: 3, r: 0.62, pickupR: 1.72, life: 5.1, color: '#78f0ff', em: '#26b8ff', ring: '#8cf4ff', label: '+3 🌟' },
  { key: 'big',    pts: 5, r: 0.84, pickupR: 1.92, life: 4.5, color: '#ff96ec', em: '#ff48b8', ring: '#ffd866', label: '+5 ✨' },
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
  active.sfStars = [];
  active.sfRocks = [];
  active.sfStarCd = 0.25;
  active.sfRockCd = 1.65;
  active.sfFeverDone = false;

  // 開場先鋪 3 顆星星（1 大 1 中 1 小）讓玩家立刻看懂目標並起跑
  const initTiers = [STAR_TIERS[0], STAR_TIERS[1], STAR_TIERS[2]];
  for (let i = 0; i < initTiers.length; i++) {
    const ang = -Math.PI * 0.78 + i * 0.78;
    spawnStar(active, api, initTiers[i], Math.cos(ang) * 5.6, Math.sin(ang) * 4.4 - 1.2, true);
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
    r: 1.72,
    rotSpdX: api.rand(2.5, 5.0),
    rotSpdZ: api.rand(-4.0, 4.0),
  });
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
    `目標 ★${s1} ★★${s2} ★★★${s3}｜小+1 中+3 大+5・閃開影子落石！`
  );
}

export function update(active, dt, api) {
  const { ctx } = api;
  const pl = ctx.getPlayer();
  const cfg = active.sfCfg;
  const rem = Math.max(0, DURATION - active.elapsed);
  const fever = rem <= 12;

  if (fever && !active.sfFeverDone) {
    active.sfFeverDone = true;
    ctx.banner('🌟 流星雨來了！最後 12 秒大星加倍！', 1.6);
    ctx.AU.sfx('wave');
  }

  // 1) 生成流星
  active.sfStarCd -= dt;
  if (active.sfStarCd <= 0) {
    active.sfStarCd = cfg.starGap * (fever ? 0.68 : 1.0) * api.rand(0.84, 1.15);
    const tier = pickStarTier(fever);
    const avoid = active.sfStars.map(s => ({ x: s.x, z: s.z }));
    const pt = randomSpot(api, avoid, 2.2, PLAY_R - 0.6);
    spawnStar(active, api, tier, pt.x, pt.z, false);
  }

  // 2) 生成落石（1 顆偏向玩家走位附近，其餘隨機，預警約 0.8 秒）
  active.sfRockCd -= dt;
  if (active.sfRockCd <= 0) {
    const progress = api.clamp(active.elapsed / DURATION, 0, 1);
    active.sfRockCd = cfg.rockGap * (1.0 - progress * 0.24) * api.rand(0.85, 1.15);
    const count = cfg.rockMax > 1 && (progress > 0.35 || Math.random() < 0.4)
      ? Math.min(cfg.rockMax, 1 + (progress > 0.72 && cfg.rockMax >= 3 ? 2 : 1))
      : 1;
    const used = [];
    for (let i = 0; i < count; i++) {
      let pt;
      if (i === 0 && pl && Math.random() < 0.65) {
        const ang = api.rand(0, Math.PI * 2);
        const off = api.rand(0.4, 2.6);
        const rx = api.clamp(pl.pos.x + Math.cos(ang) * off, -PLAY_R + 1, PLAY_R - 1);
        const rz = api.clamp(pl.pos.z + Math.sin(ang) * off, -PLAY_R + 1, PLAY_R - 1);
        pt = { x: rx, z: rz };
      } else {
        pt = randomSpot(api, used, 3.0, PLAY_R - 0.8);
      }
      used.push(pt);
      spawnRock(active, api, pt.x, pt.z);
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
    const stars = currentStars(active.sfScore, cfg);
    active.won = stars >= 1;
    active.resultStars = stars;
    active.resultNote = `總分 ${active.sfScore} 分（撿到 ${active.sfPicked} 顆星星・大星 ${active.sfBigPicked} 顆・被落石砸 ${active.sfRockHits} 次）`;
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
  if (active.sfStars) {
    while (active.sfStars.length) removeStarAt(active, active.sfStars.length - 1, api);
  }
  if (active.sfRocks) {
    while (active.sfRocks.length) removeRockAt(active, active.sfRocks.length - 1, api);
  }
}

export function buildDiagramSvg() {
  return `<svg viewBox="0 0 360 118" class="spi-svg" aria-hidden="true">
    <rect x="2" y="2" width="356" height="114" rx="14" fill="#1e1b46" stroke="rgba(255,228,128,.55)" stroke-width="2"/>
    <g transform="translate(58,50)">
      <polygon points="0,-13 4,-4 13,-4 6,2 9,12 0,6 -9,12 -6,2 -13,-4 -4,-4" fill="#ffe868" stroke="#fff8d0" stroke-width="1.5"/>
      <text x="0" y="28" text-anchor="middle" font-size="11.5" font-weight="900" fill="#ffe888">小 +1</text>
    </g>
    <g transform="translate(122,48)">
      <polygon points="0,-17 5,-5 17,-5 8,3 11,15 0,8 -11,15 -8,3 -17,-5 -5,-5" fill="#78f0ff" stroke="#e8fdff" stroke-width="1.8"/>
      <text x="0" y="30" text-anchor="middle" font-size="11.5" font-weight="900" fill="#98f4ff">中 +3</text>
    </g>
    <g transform="translate(194,46)">
      <circle r="24" fill="rgba(255,150,236,.18)"/>
      <polygon points="0,-22 6,-7 22,-7 10,3 14,19 0,10 -14,19 -10,3 -22,-7 -6,-7" fill="#ff96ec" stroke="#fff2b0" stroke-width="2"/>
      <text x="0" y="32" text-anchor="middle" font-size="12" font-weight="900" fill="#ffd8f8">大 +5！</text>
    </g>
    <g transform="translate(292,46)">
      <ellipse cx="0" cy="20" rx="24" ry="8" fill="rgba(20,8,20,.65)" stroke="#ff5e40" stroke-width="2" stroke-dasharray="5 3"/>
      <polygon points="-14,-18 2,-24 16,-12 12,4 -6,8 -16,-4" fill="#7c6e86" stroke="#d8c8e2" stroke-width="1.8"/>
      <path d="M0,-2 L0,14" stroke="#ff7252" stroke-width="3" stroke-linecap="round"/>
      <text x="0" y="39" text-anchor="middle" font-size="11" font-weight="900" fill="#ff9a8a">影子落石 -3＋暈</text>
    </g>
    <text x="180" y="110" text-anchor="middle" font-size="12" font-weight="800" fill="#e8f2ff">快跑搶接高分星星，看到地上暗影與紅圈立刻閃開！</text>
  </svg>`;
}

export function buildIntroGuide(active) {
  const cfg = cfgOf(active ? active.ch : 1);
  const [s1, s2, s3] = cfg.stars;
  return {
    win: `60 秒內收集星星達 <b>${s1} 分</b> 就過關（<b>${s2} 分</b> 2 星、<b>${s3} 分</b> 3 星！）。`,
    lose: `時間結束時分數未達 <b>${s1} 分</b> 算失敗（落石不會扣死血量，但會扣 <b>${cfg.rockPen} 分</b> 並暈眩）。`,
    tip: '<b>粉金大星（+5 分）</b> 和 <b>藍星（+3 分）</b> 優先衝去撿；最後 12 秒有 <b>流星雨</b> 衝分機會！',
  };
}
