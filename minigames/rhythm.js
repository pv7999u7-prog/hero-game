// 小遊戲 4：🎵 節奏格擋（rhythm）
// 四周砲台照固定節拍（約 100 BPM，含背景節拍音效）發射光球，畫面下方有節拍提示；
// 抓準時機格擋或閃避＝Perfect／Good，連擊加分，被打中斷連擊；60 秒結算
import * as THREE from 'three';

export const id = 'rhythm';
export const attackLocked = true;
export const cameraConfig = { zoom: 1.24, centerBias: 0.35, zOff: -0.3 };

const DURATION = 60;
const TRAVEL_BEATS = 2; // 光球從砲台飛到主角剛好花 2 拍
const PERF_WIN = 0.115;
const GOOD_WIN = 0.245;
const MISS_AFTER = 0.16;

// 第 1～5 章難度曲線（BPM 圍繞 100 BPM 微幅遞增，分數門檻隨拍數提高）
const CH_CFG = [
  { bpm: 96,  stars: [2800, 5600, 8600],   denseAt: 34 },
  { bpm: 100, stars: [3400, 6800, 10400],  denseAt: 30 },
  { bpm: 104, stars: [4000, 8000, 12000],  denseAt: 26 },
  { bpm: 108, stars: [4600, 9200, 13600],  denseAt: 22 },
  { bpm: 112, stars: [5200, 10400, 15200], denseAt: 18 },
];

const ORB_GEO = new THREE.SphereGeometry(0.42, 12, 10);
const HALO_GEO = new THREE.SphereGeometry(0.68, 10, 8);

function cfgOf(ch) {
  return CH_CFG[Math.max(0, Math.min(CH_CFG.length - 1, (ch || 1) - 1))];
}

function shouldFireOnBeat(beatIdx, cfg) {
  if (beatIdx < 2) return false; // 前 2 拍熱身聽節奏
  const beatDur = 60 / cfg.bpm;
  const arriveTime = (beatIdx + TRAVEL_BEATS) * beatDur;
  if (arriveTime > DURATION - 0.85) return false;

  const bar = Math.floor(beatIdx / 4);
  const inBar = beatIdx % 4;
  const t = beatIdx * beatDur;

  if (t < 14) {
    // 熱身段：穩定 1、3 拍
    return inBar === 0 || inBar === 2;
  }
  if (t < cfg.denseAt) {
    // 進階段：三連拍＋1 拍呼吸
    return (bar % 2 === 0) ? (inBar === 0 || inBar === 1 || inBar === 2) : (inBar === 0 || inBar === 2 || inBar === 3);
  }
  if (t < 48) {
    // 加速段：四拍與三拍交錯
    return (bar % 3 === 0) ? (inBar === 0 || inBar === 2 || inBar === 3) : true;
  }
  // 最後 12 秒壓軸高潮：拍拍出球！
  return true;
}

function createRhythmBar(active, api) {
  const hud = document.getElementById('hud');
  if (!hud) return null;
  let el = document.getElementById('sp-rhythm-bar');
  if (el) el.remove();
  el = document.createElement('div');
  el.id = 'sp-rhythm-bar';
  el.innerHTML =
    '<div class="rb-judge" id="rb-judge">🎵 聽節拍！光球到達中心時格擋或閃避</div>' +
    '<div class="rb-track" id="rb-track">' +
      '<div class="rb-line"></div>' +
      '<div class="rb-notes" id="rb-notes"></div>' +
      '<div class="rb-zone" id="rb-zone">🛡️</div>' +
    '</div>' +
    '<div class="rb-hint" id="rb-hint">按「閃避／格擋」或點此節拍圈！</div>';
  hud.appendChild(el);

  const track = el.querySelector('#rb-track');
  if (track) {
    track.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      if (!active || active.ended || active.introPhase !== 'go') return;
      const pl = api.ctx.getPlayer();
      if (pl) {
        pl.a.play(pl.c.anim.blockHit || pl.c.anim.block, { loop: false, speed: 1.5 });
      }
      handleParryInput(active, api, 'tap');
    });
  }
  return el;
}

function setJudgeText(active, txt, cls = '') {
  active.rhJudgeT = 0.65;
  const el = document.getElementById('rb-judge');
  if (!el) return;
  el.textContent = txt;
  el.className = 'rb-judge' + (cls ? ' ' + cls : '');
}

function flashZone(cls) {
  const z = document.getElementById('rb-zone');
  if (!z) return;
  z.classList.remove('hit-ok', 'hit-miss');
  if (cls) {
    z.classList.add(cls);
    setTimeout(() => z && z.classList.remove(cls), 140);
  }
}

function currentStars(score, cfg) {
  const [s1, s2, s3] = cfg.stars;
  return score >= s3 ? 3 : score >= s2 ? 2 : score >= s1 ? 1 : 0;
}

function refreshHud(active, api) {
  const cfg = active.rhCfg;
  const [s1, s2, s3] = cfg.stars;
  const rem = Math.max(0, DURATION - active.elapsed);
  const st = currentStars(active.rhScore, cfg);
  const starMarks = '★'.repeat(st) + '☆'.repeat(3 - st);
  const frac = api.clamp(active.rhScore / s3, 0, 1);
  const comboTxt = active.rhCombo >= 2 ? `🔥 ${active.rhCombo} 連擊｜` : '';
  api.setHud(
    `🎵 節奏格擋｜<b>${active.rhScore} 分</b> ${starMarks}｜${api.fmtMMSS(rem)}`,
    frac,
    `${comboTxt}目標 ★${s1} ★★${s2} ★★★${s3}｜${cfg.bpm} BPM`
  );
}

export function init(active, api) {
  const { ctx } = api;
  const cfg = cfgOf(active.ch);
  ctx.setTimeLeft(DURATION);
  ctx.setStageTime(DURATION);
  api.setButtonsLocked(true);

  // 停掉一般戰鬥 BGM，改由節奏格擋的 100 BPM 節拍音效主導
  if (ctx.AU && ctx.AU.stopMusic) ctx.AU.stopMusic();

  const pl = ctx.getPlayer();
  if (pl) {
    pl.pos.set(0, 0, 0);
    pl.facing = 0;
  }

  // 四周 6 座節奏魔法砲台
  const turrets = [];
  const tRad = 10.4;
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * tRad;
    const z = Math.sin(a) * tRad * 0.90;
    const m = api.buildTurretMesh();
    m.position.set(x, 0, z);
    m.rotation.y = Math.atan2(-x, -z);
    ctx.scene.add(m);
    active.meshes.push(m);
    turrets.push({ x, z, mesh: m, recoil: 0 });
  }

  // 中央節奏舞台光環＋收縮節拍預警圈
  const dais = new THREE.Mesh(
    new THREE.RingGeometry(3.25, 3.65, 40),
    api.glowMat('#7cd8ff', 0.52, false)
  );
  dais.rotation.x = -Math.PI / 2;
  dais.position.y = 0.04;
  ctx.scene.add(dais);
  active.meshes.push(dais);

  const pulseRingMat = api.glowMat('#ffe678', 0.85, true);
  const pulseRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.42, 32), pulseRingMat);
  pulseRing.rotation.x = -Math.PI / 2;
  pulseRing.position.y = 0.065;
  pulseRing.visible = false;
  ctx.scene.add(pulseRing);
  active.meshes.push(pulseRing);

  active.rhCfg = cfg;
  active.rhBeatDur = 60 / cfg.bpm;
  active.rhTurrets = turrets;
  active.rhDais = dais;
  active.rhPulseRing = pulseRing;
  active.rhPulseRingMat = pulseRingMat;
  active.rhOrbs = [];
  active.rhScore = 0;
  active.rhCombo = 0;
  active.rhMaxCombo = 0;
  active.rhPerfect = 0;
  active.rhGood = 0;
  active.rhMiss = 0;
  active.rhNextBeat = 0;
  active.rhTurretCursor = 0;
  active.rhPrevState = pl ? pl.state : 'idle';
  active.rhPrevSt = 0;
  active.rhJudgeT = 0;
  active.rhBeatPulse = 0;
  const hud = document.getElementById('hud');
  if (hud) hud.classList.add('sp-rhythm-on');
  active.rhBarEl = createRhythmBar(active, api);

  refreshHud(active, api);
}

function spawnOrb(active, api, beatIdx) {
  const { ctx } = api;
  const tIdx = active.rhTurretCursor % active.rhTurrets.length;
  active.rhTurretCursor = (active.rhTurretCursor + 1 + ((beatIdx % 8 === 0) ? 1 : 0)) % active.rhTurrets.length;
  const turret = active.rhTurrets[tIdx];
  turret.recoil = 1.0;

  const isAccent = (beatIdx % 4) === 0;
  const color = isAccent ? '#ffbe48' : '#64e8ff';
  const haloCol = isAccent ? '#ffe680' : '#a8f4ff';

  const g = new THREE.Group();
  const coreMat = new THREE.MeshBasicMaterial({ color });
  const core = new THREE.Mesh(ORB_GEO, coreMat);
  g.add(core);
  const haloMat = new THREE.MeshBasicMaterial({
    color: haloCol,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const halo = new THREE.Mesh(HALO_GEO, haloMat);
  g.add(halo);
  g.position.set(turret.x, 1.35, turret.z);
  ctx.scene.add(g);

  // 砲口發射小閃光
  ctx.burst(new THREE.Vector3(turret.x, 1.4, turret.z), color, 6, 3.0);

  const beatDur = active.rhBeatDur;
  const spawnT = beatIdx * beatDur;
  const arriveT = (beatIdx + TRAVEL_BEATS) * beatDur;
  active.rhOrbs.push({
    id: beatIdx,
    turretIdx: tIdx,
    sx: turret.x,
    sz: turret.z,
    spawnT,
    arriveT,
    accent: isAccent,
    color,
    mesh: g,
    coreMat,
    haloMat,
    resolved: false,
  });
}

function removeOrbAt(active, idx, api) {
  const orb = active.rhOrbs[idx];
  if (!orb) return;
  api.ctx.scene.remove(orb.mesh);
  orb.coreMat.dispose();
  orb.haloMat.dispose();
  active.rhOrbs.splice(idx, 1);
}

function handleParryInput(active, api, kind) {
  const { ctx } = api;
  const pl = ctx.getPlayer();
  const now = active.elapsed;

  // 找最接近判定點（且尚未結算）的光球
  let bestIdx = -1;
  let bestAbs = 99;
  for (let i = 0; i < active.rhOrbs.length; i++) {
    const o = active.rhOrbs[i];
    if (o.resolved) continue;
    const diff = Math.abs(o.arriveT - now);
    if (diff <= GOOD_WIN && diff < bestAbs) {
      bestAbs = diff;
      bestIdx = i;
    }
  }

  if (bestIdx < 0) {
    // 稍微太早按（光球還在 0.42 秒外）給柔和提醒，不扣分
    const nearEarly = active.rhOrbs.some(o => !o.resolved && (o.arriveT - now) > GOOD_WIN && (o.arriveT - now) < 0.44);
    if (nearEarly) setJudgeText(active, '⏳ 稍微早了一點！', '');
    return false;
  }

  const orb = active.rhOrbs[bestIdx];
  orb.resolved = true;
  const isPerfect = bestAbs <= PERF_WIN;
  active.rhCombo++;
  if (active.rhCombo > active.rhMaxCombo) active.rhMaxCombo = active.rhCombo;

  const basePts = isPerfect ? (orb.accent ? 130 : 100) : (orb.accent ? 80 : 60);
  const comboBonus = isPerfect
    ? Math.min(100, (active.rhCombo - 1) * 10)
    : Math.min(50, (active.rhCombo - 1) * 5);
  const gain = basePts + comboBonus;
  active.rhScore += gain;
  if (isPerfect) active.rhPerfect++; else active.rhGood++;

  const fxPos = pl ? pl.pos.clone().setY(1.2) : orb.mesh.position.clone();
  if (isPerfect) {
    ctx.floatText(`✨ PERFECT +${gain}`, fxPos, 'heal');
    ctx.ring(pl ? pl.pos : fxPos, '#ffe45e', 2.9, 0.34);
    ctx.burst(fxPos, '#ffe878', 16, 6.2);
    ctx.AU.sfx('perfect');
    setJudgeText(active, `✨ PERFECT! +${gain}（${active.rhCombo} 連擊）`, 'perfect');
  } else {
    ctx.floatText(`👍 GOOD +${gain}`, fxPos, 'info');
    ctx.ring(pl ? pl.pos : fxPos, '#78eeff', 2.2, 0.28);
    ctx.burst(fxPos, '#8cf4ff', 10, 4.6);
    ctx.AU.sfx(kind === 'dodge' ? 'dodge' : 'block');
    setJudgeText(active, `👍 GOOD! +${gain}（${active.rhCombo} 連擊）`, 'good');
  }
  flashZone('hit-ok');
  removeOrbAt(active, bestIdx, api);
  refreshHud(active, api);
  return true;
}

function renderBeatBar(active) {
  const notesEl = document.getElementById('rb-notes');
  if (!notesEl) return;
  const now = active.elapsed;
  const lookAhead = active.rhBeatDur * TRAVEL_BEATS;
  let html = '';
  for (const o of active.rhOrbs) {
    if (o.resolved) continue;
    const rem = o.arriveT - now;
    if (rem < -0.14 || rem > lookAhead) continue;
    // 左右對稱滑向中央（50%），視覺直覺又不會被手指擋住
    const prog = Math.max(0, Math.min(1.08, 1 - rem / lookAhead));
    const leftPct = 4 + prog * 46;
    const rightPct = 96 - prog * 46;
    const cls = o.accent ? 'rb-note accent' : 'rb-note';
    html += `<i class="${cls}" style="left:${leftPct.toFixed(1)}%"></i>`;
    html += `<i class="${cls}" style="left:${rightPct.toFixed(1)}%"></i>`;
  }
  notesEl.innerHTML = html;
}

export function update(active, dt, api) {
  const { ctx } = api;
  const pl = ctx.getPlayer();
  const cfg = active.rhCfg;
  const now = active.elapsed;

  // 讓閃避在節奏關能順暢連拍使用，並輕柔保持主角在中央舞台區
  if (pl) {
    if (pl.dodgeCd > 0.24) pl.dodgeCd = 0.24;
    const dist = Math.hypot(pl.pos.x, pl.pos.z);
    if (dist > 4.2) {
      const pull = (dist - 4.2) * Math.min(1, dt * 8);
      pl.pos.x -= (pl.pos.x / dist) * pull;
      pl.pos.z -= (pl.pos.z / dist) * pull;
    }

    // 偵測新一次格擋或閃避觸發（按住不放不算，必須照節拍抓時機按！）
    const curState = pl.state;
    const enteredGuard = (curState === 'block' || curState === 'dodge') && (
      active.rhPrevState !== curState || pl.st < active.rhPrevSt
    );
    if (enteredGuard) {
      handleParryInput(active, api, curState);
    }
    active.rhPrevState = curState;
    active.rhPrevSt = pl.st;
  }

  // 1) 固定 BPM 節拍推進（背景節奏音效＋砲台出球）
  const beatDur = active.rhBeatDur;
  while (now >= active.rhNextBeat * beatDur && active.rhNextBeat * beatDur < DURATION) {
    const bIdx = active.rhNextBeat;
    active.rhNextBeat++;
    if (ctx.AU && ctx.AU.rhythmBeat) ctx.AU.rhythmBeat(bIdx);
    active.rhBeatPulse = 1.0;

    const z = document.getElementById('rb-zone');
    if (z) {
      z.classList.add('pulse');
      setTimeout(() => z && z.classList.remove('pulse'), 110);
    }

    if (shouldFireOnBeat(bIdx, cfg)) {
      spawnOrb(active, api, bIdx);
    }
  }

  // 舞台光環與砲台後座力回彈
  active.rhBeatPulse = Math.max(0, active.rhBeatPulse - dt * 5.2);
  if (active.rhDais) {
    active.rhDais.scale.setScalar(1 + active.rhBeatPulse * 0.05);
  }
  for (const t of active.rhTurrets) {
    if (t.recoil > 0) {
      t.recoil = Math.max(0, t.recoil - dt * 5.5);
      t.mesh.scale.setScalar(1 + t.recoil * 0.14);
    }
  }

  // 2) 更新所有飛行光球與 MISS 判定
  let nearestRem = 99;
  for (let i = active.rhOrbs.length - 1; i >= 0; i--) {
    const o = active.rhOrbs[i];
    if (o.resolved) { removeOrbAt(active, i, api); continue; }
    const total = Math.max(0.05, o.arriveT - o.spawnT);
    const prog = (now - o.spawnT) / total;
    const rem = o.arriveT - now;
    if (rem > -0.1 && rem < nearestRem) nearestRem = rem;

    const tx = pl ? pl.pos.x : 0;
    const tz = pl ? pl.pos.z : 0;
    const k = api.clamp(prog, 0, 1.06);
    const x = o.sx + (tx - o.sx) * k;
    const z = o.sz + (tz - o.sz) * k;
    const y = 1.35 + Math.sin(Math.min(1, k) * Math.PI) * 0.65 - k * 0.20;
    o.mesh.position.set(x, y, z);
    o.mesh.rotation.y += dt * 6;
    const sc = 0.85 + Math.min(1, k) * 0.35;
    o.mesh.scale.setScalar(sc);

    // 超過判定窗口仍未格擋／閃避 → 命中主角、中斷連擊
    if (now > o.arriveT + MISS_AFTER) {
      o.resolved = true;
      const hadCombo = active.rhCombo;
      active.rhCombo = 0;
      active.rhMiss++;
      const pos3 = pl ? pl.pos.clone().setY(1.1) : o.mesh.position.clone();
      ctx.burst(pos3, '#ff5268', 12, 4.8);
      ctx.ring(pl ? pl.pos : pos3, '#ff4860', 2.2, 0.32);
      ctx.edgeFlash();
      ctx.AU.sfx('hurt');
      ctx.floatText(hadCombo >= 3 ? '💥 MISS！連擊中斷' : '💥 MISS！', pos3, 'hurt');
      setJudgeText(active, hadCombo >= 3 ? `💥 MISS！（${hadCombo} 連擊中斷）` : '💥 MISS！注意節拍', 'miss');
      flashZone('hit-miss');
      if (pl && pl.state !== 'dodge') {
        pl.a.flash('#ff4060', 0.14);
      }
      removeOrbAt(active, i, api);
    }
  }

  // 腳下動態收縮節拍預警圈（對齊最近一顆光球）
  if (active.rhPulseRing && pl) {
    const travelDur = beatDur * TRAVEL_BEATS;
    if (nearestRem <= travelDur && nearestRem >= -0.1) {
      const k = api.clamp(nearestRem / travelDur, 0, 1);
      active.rhPulseRing.visible = true;
      active.rhPulseRing.position.set(pl.pos.x, 0.07, pl.pos.z);
      active.rhPulseRing.scale.setScalar(0.72 + k * 2.1);
      const inWin = Math.abs(nearestRem) <= GOOD_WIN;
      active.rhPulseRingMat.color.set(inWin ? '#ffe858' : '#7ae8ff');
      active.rhPulseRingMat.opacity = inWin ? 0.96 : 0.52;
    } else {
      active.rhPulseRing.visible = false;
    }
  }

  // 3) 更新畫面下方節拍提示條與上方 HUD
  renderBeatBar(active);
  refreshHud(active, api);

  // 4) 時間到結算
  if (active.elapsed >= DURATION || ctx.getTimeLeft() <= 0) {
    active.ended = true;
    const stars = currentStars(active.rhScore, cfg);
    active.won = stars >= 1;
    active.resultStars = stars;
    active.resultNote = `總分 ${active.rhScore} 分（Perfect ${active.rhPerfect}・Good ${active.rhGood}・Miss ${active.rhMiss}・最高 ${active.rhMaxCombo} 連擊）`;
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
  if (active.rhOrbs) {
    while (active.rhOrbs.length) removeOrbAt(active, active.rhOrbs.length - 1, api);
  }
  const el = document.getElementById('sp-rhythm-bar');
  if (el) el.remove();
  const hud = document.getElementById('hud');
  if (hud) hud.classList.remove('sp-rhythm-on');
}

export function buildDiagramSvg() {
  return `<svg viewBox="0 0 360 118" class="spi-svg" aria-hidden="true">
    <rect x="2" y="2" width="356" height="114" rx="14" fill="#211848" stroke="rgba(148,224,255,.55)" stroke-width="2"/>
    <g transform="translate(54,48)">
      <rect x="-14" y="-12" width="28" height="24" rx="6" fill="#5e4c96" stroke="#c8d8ff" stroke-width="2"/>
      <text x="0" y="5" text-anchor="middle" font-size="13">🗼</text>
      <path d="M20,0 L78,0" stroke="#78eeff" stroke-width="4" stroke-dasharray="7 5" stroke-linecap="round"/>
      <circle cx="52" cy="0" r="8" fill="#ffe066" stroke="#fff" stroke-width="2"/>
    </g>
    <g transform="translate(180,48)">
      <circle r="24" fill="rgba(255,228,108,.18)" stroke="#ffe478" stroke-width="2.5"/>
      <text x="0" y="7" text-anchor="middle" font-size="20">🛡️</text>
      <text x="0" y="38" text-anchor="middle" font-size="11" font-weight="900" fill="#ffe890">抓節拍按格擋／閃避</text>
    </g>
    <g transform="translate(306,48)">
      <rect x="-14" y="-12" width="28" height="24" rx="6" fill="#5e4c96" stroke="#c8d8ff" stroke-width="2"/>
      <text x="0" y="5" text-anchor="middle" font-size="13">🗼</text>
      <path d="M-20,0 L-78,0" stroke="#78eeff" stroke-width="4" stroke-dasharray="7 5" stroke-linecap="round"/>
      <circle cx="-52" cy="0" r="8" fill="#64e8ff" stroke="#fff" stroke-width="2"/>
    </g>
    <text x="180" y="109" text-anchor="middle" font-size="11.5" font-weight="800" fill="#dff4ff">看下方節拍條交會瞬間按下，連擊越高分數翻倍！</text>
  </svg>`;
}

export function buildIntroGuide(active) {
  const cfg = cfgOf(active ? active.ch : 1);
  const [s1, s2, s3] = cfg.stars;
  return {
    win: `60 秒內累積達 <b>${s1} 分</b> 就過關（<b>${s2} 分</b> 2 星、<b>${s3} 分</b> 3 星！）。`,
    lose: `時間結束時未達 <b>${s1} 分</b> 算失敗（被打中不會死，但會 <b>中斷連擊</b>）。`,
    tip: `節奏約 <b>${cfg.bpm} BPM</b>！光球匯入下方 <b>🛡️ 中心圈</b> 時按「閃避／格擋」或直接點節拍條＝Perfect／Good！`,
  };
}
