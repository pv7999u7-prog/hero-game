// 小遊戲 2：🍄 敲敲菇菇樂（whack）
// 3×3 九個洞輪流冒出「笑臉菇」（+1 分）和「炸彈菇」（-2 分＋小爆炸），越後面越快、停留越短，60 秒結算
import * as THREE from 'three';

export const id = 'whack';
export const attackLocked = false;
export const cameraConfig = { zoom: 1.24, centerBias: 0.45, zOff: -0.2 };

const DURATION = 60;
const GRID_SPACING = 4.35;
const GRID_Z_OFF = -0.35;
const SKILL_BTN_IDS = ['b-s1', 'b-s2', 'b-s3', 'b-s4', 'b-s5', 'b-s6'];
const LOCKED_SKILL_KEYS = new Set(['KeyU', 'KeyI', 'KeyO', 'KeyP', 'KeyY', 'KeyT']);

function setWhackSkillLock(active, pl, locked) {
  if (locked) {
    if (active._wkLocked) return;
    active._wkLocked = true;
    if (pl) {
      active._wkOrigSl = pl.sl;
      active._wkPlayer = pl;
      pl.sl = {};
    }
    active._wkBtnSnap = [];
    for (const bid of SKILL_BTN_IDS) {
      const b = document.getElementById(bid);
      if (!b) continue;
      active._wkBtnSnap.push({ el: b, disabled: b.disabled });
      b.classList.add('sp-disabled', 'sp-skill-lock');
      b.disabled = true;
      b.setAttribute('aria-disabled', 'true');
    }
    active._wkKeyGuard = (e) => {
      if (LOCKED_SKILL_KEYS.has(e.code)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    window.addEventListener('keydown', active._wkKeyGuard, true);
  } else {
    if (!active._wkLocked) return;
    active._wkLocked = false;
    const targetPl = active._wkPlayer || pl;
    if (targetPl && active._wkOrigSl) {
      targetPl.sl = active._wkOrigSl;
    }
    active._wkOrigSl = null;
    active._wkPlayer = null;
    if (active._wkBtnSnap) {
      for (const s of active._wkBtnSnap) {
        s.el.classList.remove('sp-disabled', 'sp-skill-lock');
        s.el.disabled = s.disabled;
        s.el.removeAttribute('aria-disabled');
      }
      active._wkBtnSnap = null;
    }
    if (active._wkKeyGuard) {
      window.removeEventListener('keydown', active._wkKeyGuard, true);
      active._wkKeyGuard = null;
    }
  }
}

// 第 1～5 章難度曲線（門檻、初始出菇間隔、初始停留秒數、最多同時冒出數、炸彈比例）
const CH_CFG = [
  { stars: [16, 28, 40], gap0: 1.18, gap1: 0.58, stay0: 2.55, stay1: 1.42, maxUp: 3, bomb0: 0.22, bomb1: 0.32 },
  { stars: [18, 30, 43], gap0: 1.10, gap1: 0.54, stay0: 2.40, stay1: 1.32, maxUp: 3, bomb0: 0.24, bomb1: 0.34 },
  { stars: [20, 33, 46], gap0: 1.03, gap1: 0.50, stay0: 2.25, stay1: 1.24, maxUp: 4, bomb0: 0.25, bomb1: 0.35 },
  { stars: [22, 36, 49], gap0: 0.96, gap1: 0.47, stay0: 2.12, stay1: 1.16, maxUp: 4, bomb0: 0.26, bomb1: 0.36 },
  { stars: [24, 38, 52], gap0: 0.90, gap1: 0.44, stay0: 2.00, stay1: 1.08, maxUp: 4, bomb0: 0.27, bomb1: 0.38 },
];

function cfgOf(ch) {
  return CH_CFG[Math.max(0, Math.min(CH_CFG.length - 1, (ch || 1) - 1))];
}

function getSmileFaceTex(api) {
  return api.cachedTex('whack_smile_face', 128, (g, S) => {
    g.clearRect(0, 0, S, S);
    // 腮紅
    g.fillStyle = 'rgba(255,126,162,0.72)';
    g.beginPath(); g.ellipse(30, 74, 14, 9, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(98, 74, 14, 9, 0, 0, Math.PI * 2); g.fill();
    // 笑眼 ^ ^
    g.strokeStyle = '#3a1c14';
    g.lineWidth = 8;
    g.lineCap = 'round';
    g.beginPath(); g.arc(40, 56, 13, Math.PI * 1.12, Math.PI * 1.88); g.stroke();
    g.beginPath(); g.arc(88, 56, 13, Math.PI * 1.12, Math.PI * 1.88); g.stroke();
    // 大大笑嘴
    g.beginPath(); g.arc(64, 72, 20, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  });
}

function getBombFaceTex(api) {
  return api.cachedTex('whack_bomb_face', 128, (g, S) => {
    g.clearRect(0, 0, S, S);
    // 發光怒眼
    g.fillStyle = '#ffe858';
    g.beginPath(); g.moveTo(24, 42); g.lineTo(54, 54); g.lineTo(30, 66); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(104, 42); g.lineTo(74, 54); g.lineTo(98, 66); g.closePath(); g.fill();
    // 鋸齒壞笑
    g.strokeStyle = '#ff6a44';
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(32, 86); g.lineTo(48, 76); g.lineTo(64, 88); g.lineTo(80, 76); g.lineTo(96, 86);
    g.stroke();
  });
}

function buildHoleVisual(api) {
  const g = new THREE.Group();
  // 外圍泥土堆
  const mound = new THREE.Mesh(
    new THREE.TorusGeometry(1.06, 0.24, 8, 22),
    api.lam('#8b6240', '#1a0e06', 0.08)
  );
  mound.rotation.x = Math.PI / 2;
  mound.position.y = 0.08;
  g.add(mound);

  // 黑色洞口
  const pit = new THREE.Mesh(
    new THREE.CircleGeometry(0.96, 20),
    new THREE.MeshBasicMaterial({ color: '#1b1224' })
  );
  pit.rotation.x = -Math.PI / 2;
  pit.position.y = 0.04;
  g.add(pit);

  // 狀態提示光圈（快冒出＝暖金、笑臉菇＝亮綠金、炸彈菇＝警戒紅）
  const ringMat = api.glowMat('#ffe478', 0.0, false);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.22, 1.48, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  g.add(ring);

  // 笑臉菇模型
  const smile = new THREE.Group();
  const sStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.56, 0.85, 12),
    api.lam('#fff1d6', '#332410', 0.12)
  );
  sStem.position.y = 0.42;
  smile.add(sStem);

  const sCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.88, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    api.lam('#ff6478', '#5a1220', 0.18)
  );
  sCap.position.y = 0.78;
  smile.add(sCap);

  // 傘蓋白點（4 顆立體斑點）
  const spotGeo = new THREE.SphereGeometry(0.16, 8, 6);
  const spotMat = api.lam('#fff8e6', '#ffffff', 0.15);
  [
    [0, 1.56, 0.12],
    [0.52, 1.24, 0.34],
    [-0.52, 1.24, 0.34],
    [0.0, 1.26, -0.58],
  ].forEach(([sx, sy, sz]) => {
    const sp = new THREE.Mesh(spotGeo, spotMat);
    sp.position.set(sx, sy, sz);
    sp.scale.set(1, 0.6, 1);
    smile.add(sp);
  });

  // 正面笑臉貼圖（朝向攝影機）
  const sFace = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getSmileFaceTex(api),
    transparent: true,
    depthWrite: false,
  }));
  sFace.position.set(0, 0.48, 0.54);
  sFace.scale.set(0.76, 0.76, 1);
  smile.add(sFace);

  smile.visible = false;
  g.add(smile);

  // 炸彈菇模型
  const bomb = new THREE.Group();
  const bStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.44, 0.54, 0.78, 12),
    api.lam('#443852', '#1a0c24', 0.2)
  );
  bStem.position.y = 0.39;
  bomb.add(bStem);

  const bCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.86, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    api.lam('#2d223c', '#ff3428', 0.30)
  );
  bCap.position.y = 0.74;
  bomb.add(bCap);

  // 橘紅危險條紋圈
  const bBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.76, 0.08, 6, 18),
    new THREE.MeshBasicMaterial({ color: '#ff5232' })
  );
  bBand.rotation.x = Math.PI / 2;
  bBand.position.y = 0.92;
  bomb.add(bBand);

  // 引信與火花
  const fuse = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.07, 0.48, 6),
    api.lam('#d8b67a')
  );
  fuse.position.set(0.1, 1.66, 0);
  fuse.rotation.z = -0.35;
  bomb.add(fuse);

  const spark = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    new THREE.MeshBasicMaterial({ color: '#ffcf38' })
  );
  spark.position.set(0.22, 1.92, 0);
  bomb.add(spark);

  const bFace = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getBombFaceTex(api),
    transparent: true,
    depthWrite: false,
  }));
  bFace.position.set(0, 0.46, 0.54);
  bFace.scale.set(0.78, 0.78, 1);
  bomb.add(bFace);

  bomb.visible = false;
  g.add(bomb);

  g.userData = { ring, ringMat, smile, bomb, spark };
  return g;
}

function currentStars(score, cfg) {
  const [s1, s2, s3] = cfg.stars;
  return score >= s3 ? 3 : score >= s2 ? 2 : score >= s1 ? 1 : 0;
}

function refreshHud(active, api) {
  const cfg = active.wkCfg;
  const [s1, s2, s3] = cfg.stars;
  const rem = Math.max(0, DURATION - active.elapsed);
  const st = currentStars(active.wkScore, cfg);
  const starMarks = '★'.repeat(st) + '☆'.repeat(3 - st);
  const frac = api.clamp(active.wkScore / s3, 0, 1);
  api.setHud(
    `🍄 敲敲菇菇樂｜<b>${active.wkScore} 分</b> ${starMarks}｜${api.fmtMMSS(rem)}`,
    frac,
    `目標 ★${s1} ★★${s2} ★★★${s3}｜笑臉菇 +1・炸彈菇 -2（小心！）`
  );
}

export function init(active, api) {
  const { ctx } = api;
  const cfg = cfgOf(active.ch);
  ctx.setTimeLeft(DURATION);
  ctx.setStageTime(DURATION);
  api.setButtonsLocked(false);

  const pl = ctx.getPlayer();
  if (pl) pl.pos.set(0, 0, 2.2);
  setWhackSkillLock(active, pl, true);

  // 場地木柵裝飾框線（讓 3×3 區域一眼聚焦）
  const frame = new THREE.Mesh(
    new THREE.RingGeometry(7.9, 8.22, 4),
    api.glowMat('#ffe48a', 0.42, false)
  );
  frame.rotation.x = -Math.PI / 2;
  frame.rotation.z = Math.PI / 4;
  frame.position.set(0, 0.04, GRID_Z_OFF);
  ctx.scene.add(frame);
  active.meshes.push(frame);

  active.wkCfg = cfg;
  active.wkScore = 0;
  active.wkSmileHits = 0;
  active.wkBombHits = 0;
  active.wkSpawnCd = 0.25;
  active.wkPhaseBanner = 0;
  active.wkHoles = [];

  for (let r = -1; r <= 1; r++) {
    for (let c = -1; c <= 1; c++) {
      const x = c * GRID_SPACING;
      const z = r * GRID_SPACING + GRID_Z_OFF;
      const mesh = buildHoleVisual(api);
      mesh.position.set(x, 0, z);
      ctx.scene.add(mesh);
      active.meshes.push(mesh);
      active.wkHoles.push({
        idx: active.wkHoles.length,
        x, z, mesh,
        state: 'empty', // 'empty' | 'warn' | 'up' | 'whacked'
        kind: 'smile',  // 'smile' | 'bomb'
        t: 0,
        dur: 0,
        cd: 0,
        whackAnimT: 0,
      });
    }
  }

  // 開場先冒出 2 顆笑臉菇，馬上熱身！
  popHole(active.wkHoles[1], 'smile', cfg.stay0, 0.18);
  popHole(active.wkHoles[4], 'smile', cfg.stay0, 0.35);
  refreshHud(active, api);
}

function popHole(h, kind, stayDur, warnDur = 0.24) {
  h.state = 'warn';
  h.kind = kind;
  h.t = 0;
  h.warnDur = warnDur;
  h.dur = stayDur;
  h.whackAnimT = 0;
}

function whackHole(active, h, api) {
  if (!h || h.state !== 'up') return false;
  const { ctx } = api;
  const pl = ctx.getPlayer();
  h.state = 'whacked';
  h.whackAnimT = 0.24;
  h.cd = 0.45;
  const pos3 = new THREE.Vector3(h.x, 1.1, h.z);

  if (h.kind === 'smile') {
    active.wkScore += 1;
    active.wkSmileHits++;
    ctx.floatText('+1 🍄', pos3, 'heal');
    ctx.burst(pos3, '#ffe474', 12, 4.8);
    ctx.ring(pos3, '#8cf6a6', 2.0, 0.30);
    ctx.AU.sfx('loot1');
  } else {
    active.wkScore = Math.max(0, active.wkScore - 2);
    active.wkBombHits++;
    ctx.floatText('💥 -2 炸彈菇！', pos3, 'hurt');
    ctx.burst(pos3, '#ff6038', 18, 6.2);
    ctx.ring(pos3, '#ff4838', 3.0, 0.42);
    ctx.edgeFlash();
    ctx.AU.sfx('boom');
    if (pl && pl.state !== 'dodge' && pl.iframe <= 0) {
      pl.state = 'hit'; pl.st = 0; pl.dur = 0.32; pl.iframe = 0.45;
      pl.a.play(pl.c.anim.hit, { loop: false, speed: 1.4 });
    }
  }
  refreshHud(active, api);
  return true;
}

export function onHit(active, pos, radius, power, dir, isSkill, api) {
  if (!active || active.ended || !active.wkHoles) return false;
  const pl = api.ctx.getPlayer();
  let hitAny = false;
  for (const h of active.wkHoles) {
    if (h.state !== 'up') continue;
    // 需走到洞旁攻擊（兼顧劍士近戰與法師公平，避免遠端站樁）
    if (pl && Math.hypot(h.x - pl.pos.x, h.z - pl.pos.z) > 4.4) continue;
    if (Math.hypot(h.x - pos.x, h.z - pos.z) <= radius + 1.35) {
      if (whackHole(active, h, api)) hitAny = true;
    }
  }
  return hitAny;
}

export function onProjectileHit(active, b, api) {
  if (!active || active.ended || !b || !b.friendly || !active.wkHoles) return false;
  const p = b.m.position;
  const pl = api.ctx.getPlayer();
  for (const h of active.wkHoles) {
    if (h.state !== 'up') continue;
    if (pl && Math.hypot(h.x - pl.pos.x, h.z - pl.pos.z) > 5.3) continue;
    if (Math.hypot(h.x - p.x, h.z - p.z) <= 1.25) {
      return whackHole(active, h, api);
    }
  }
  return false;
}

export function nearestInteractTarget(active, pos, maxD = 13) {
  if (!active || active.ended || !active.wkHoles || !pos) return null;
  let best = null, bd = maxD;
  for (const h of active.wkHoles) {
    if (h.state !== 'up' || h.kind !== 'smile') continue;
    const d = Math.hypot(h.x - pos.x, h.z - pos.z);
    if (d < bd) { bd = d; best = { pos: new THREE.Vector3(h.x, 0, h.z), radius: 1.0 }; }
  }
  return best;
}

export function update(active, dt, api) {
  const { ctx } = api;
  const pl = ctx.getPlayer();
  if (pl && pl.input) {
    pl.input.summon = false;
    pl.input.ult = false;
    if (pl.input.skill) {
      for (let i = 0; i < pl.input.skill.length; i++) pl.input.skill[i] = false;
    }
  }
  const cfg = active.wkCfg;
  const progress = api.clamp(active.elapsed / DURATION, 0, 1);

  if (active.elapsed >= 28 && active.wkPhaseBanner < 1) {
    active.wkPhaseBanner = 1;
    ctx.banner('⚡ 菇菇冒更快囉！注意分辨炸彈菇！', 1.4);
    ctx.AU.sfx('wave');
  } else if (active.elapsed >= 46 && active.wkPhaseBanner < 2) {
    active.wkPhaseBanner = 2;
    ctx.banner('🔥 最後衝刺！連敲笑臉菇拿三星！', 1.4);
    ctx.AU.sfx('wave');
  }

  // 1) 節奏逐漸加快的出菇排程
  active.wkSpawnCd -= dt;
  const curMaxUp = Math.min(cfg.maxUp, progress < 0.25 ? 2 : progress < 0.65 ? 3 : cfg.maxUp);
  const activeCount = active.wkHoles.filter(h => h.state === 'warn' || h.state === 'up').length;
  if (active.wkSpawnCd <= 0 && activeCount < curMaxUp) {
    const gap = cfg.gap0 + (cfg.gap1 - cfg.gap0) * progress;
    const stay = cfg.stay0 + (cfg.stay1 - cfg.stay0) * progress;
    active.wkSpawnCd = gap * api.rand(0.82, 1.15);

    const free = active.wkHoles.filter(h => h.state === 'empty' && h.cd <= 0);
    if (free.length > 0) {
      const pick = free[(Math.random() * free.length) | 0];
      const upBombs = active.wkHoles.filter(h => (h.state === 'warn' || h.state === 'up') && h.kind === 'bomb').length;
      const upSmiles = active.wkHoles.filter(h => (h.state === 'warn' || h.state === 'up') && h.kind === 'smile').length;
      const bombProb = cfg.bomb0 + (cfg.bomb1 - cfg.bomb0) * progress;
      // 避免場上全是炸彈菇：至少保底一顆笑臉菇
      let kind = (Math.random() < bombProb && upBombs < 2 && (upSmiles > 0 || activeCount === 0 && Math.random() < 0.4))
        ? 'bomb' : 'smile';
      if (upSmiles === 0 && upBombs >= 1) kind = 'smile';
      popHole(pick, kind, stay, 0.22);
    }
  }

  // 2) 更新每個洞的動畫狀態
  for (const h of active.wkHoles) {
    const ud = h.mesh.userData;
    if (h.cd > 0) h.cd = Math.max(0, h.cd - dt);

    if (h.state === 'empty') {
      ud.smile.visible = false;
      ud.bomb.visible = false;
      ud.ringMat.opacity = 0;
    } else if (h.state === 'warn') {
      h.t += dt;
      ud.smile.visible = false;
      ud.bomb.visible = false;
      const k = api.clamp(h.t / Math.max(0.05, h.warnDur), 0, 1);
      ud.ringMat.color.set(h.kind === 'bomb' ? '#ff5844' : '#ffe478');
      ud.ringMat.opacity = 0.25 + k * 0.55;
      ud.ring.scale.setScalar(0.75 + k * 0.25);
      if (h.t >= h.warnDur) {
        h.state = 'up';
        h.t = 0;
      }
    } else if (h.state === 'up') {
      h.t += dt;
      const isBomb = h.kind === 'bomb';
      const obj = isBomb ? ud.bomb : ud.smile;
      ud.smile.visible = !isBomb;
      ud.bomb.visible = isBomb;

      // 彈出／停留微跳／縮回動畫
      const popIn = Math.min(1, h.t / 0.16);
      const popOut = h.t > h.dur - 0.18 ? api.clamp((h.dur - h.t) / 0.18, 0, 1) : 1;
      const rise = Math.min(popIn, popOut);
      const bounce = popIn < 1 ? 1 + Math.sin(popIn * Math.PI) * 0.16 : 1 + Math.sin(h.t * 8.5) * 0.05;
      obj.position.y = -0.95 * (1 - rise);
      obj.scale.set(1 / Math.sqrt(bounce), bounce, 1 / Math.sqrt(bounce));

      ud.ringMat.color.set(isBomb ? '#ff4636' : '#7ef2a6');
      ud.ringMat.opacity = isBomb ? (0.68 + 0.25 * Math.sin(h.t * 18)) : 0.62;
      ud.ring.scale.setScalar(1.0);
      if (isBomb) {
        const sp = 0.75 + 0.45 * Math.sin(h.t * 28);
        ud.spark.scale.setScalar(sp);
        ud.spark.rotation.y += dt * 10;
      }

      if (h.t >= h.dur) {
        h.state = 'empty';
        h.cd = 0.55;
        ud.smile.visible = false;
        ud.bomb.visible = false;
        ud.ringMat.opacity = 0;
      }
    } else if (h.state === 'whacked') {
      h.whackAnimT -= dt;
      const isBomb = h.kind === 'bomb';
      const obj = isBomb ? ud.bomb : ud.smile;
      const k = api.clamp(h.whackAnimT / 0.24, 0, 1);
      obj.scale.set(1.35 - k * 0.35, Math.max(0.15, k * 0.65), 1.35 - k * 0.35);
      obj.position.y = -0.45 * (1 - k);
      ud.ringMat.opacity = k * 0.5;
      if (h.whackAnimT <= 0) {
        h.state = 'empty';
        ud.smile.visible = false;
        ud.bomb.visible = false;
        ud.ringMat.opacity = 0;
      }
    }
  }

  refreshHud(active, api);

  // 3) 時間到結算
  if (active.elapsed >= DURATION || ctx.getTimeLeft() <= 0) {
    active.ended = true;
    const stars = currentStars(active.wkScore, cfg);
    active.won = stars >= 1;
    active.resultStars = stars;
    active.resultNote = `總分 ${active.wkScore} 分（敲到 ${active.wkSmileHits} 隻笑臉菇・誤敲炸彈菇 ${active.wkBombHits} 次）`;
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
  setWhackSkillLock(active, api?.ctx?.getPlayer?.(), false);
}

export function buildDiagramSvg() {
  return `<svg viewBox="0 0 360 118" class="spi-svg" aria-hidden="true">
    <rect x="2" y="2" width="356" height="114" rx="14" fill="#23204c" stroke="rgba(162,240,188,.52)" stroke-width="2"/>
    <g transform="translate(88,50)">
      <ellipse cx="0" cy="18" rx="28" ry="9" fill="#5e432c" stroke="#7ef2a6" stroke-width="2"/>
      <rect x="-12" y="-4" width="24" height="20" rx="8" fill="#fff0d4"/>
      <path d="M-24,0 A24,20 0 0,1 24,0 Z" fill="#ff667c" stroke="#ffe4ea" stroke-width="1.8"/>
      <circle cx="-10" cy="-10" r="4" fill="#fff8e8"/><circle cx="10" cy="-10" r="4" fill="#fff8e8"/>
      <path d="M-6,9 Q0,15 6,9" fill="none" stroke="#3a1c14" stroke-width="2.5" stroke-linecap="round"/>
      <text x="0" y="38" text-anchor="middle" font-size="11.5" font-weight="900" fill="#8effb4">笑臉菇 ＋1 分！</text>
    </g>
    <g transform="translate(180,48)">
      <text x="0" y="6" text-anchor="middle" font-size="22">⚔️ / 🔮</text>
      <text x="0" y="28" text-anchor="middle" font-size="11" font-weight="900" fill="#e6e4ff">走到洞旁攻擊</text>
    </g>
    <g transform="translate(272,50)">
      <ellipse cx="0" cy="18" rx="28" ry="9" fill="#462834" stroke="#ff5238" stroke-width="2" stroke-dasharray="5 3"/>
      <rect x="-12" y="-4" width="24" height="20" rx="8" fill="#4c3e5e"/>
      <path d="M-24,0 A24,20 0 0,1 24,0 Z" fill="#322446" stroke="#ff6244" stroke-width="2"/>
      <circle cx="8" cy="-24" r="5" fill="#ffd23a"/>
      <text x="0" y="12" text-anchor="middle" font-size="11" font-weight="900" fill="#ffe660">╬</text>
      <text x="0" y="38" text-anchor="middle" font-size="11.5" font-weight="900" fill="#ff9488">炸彈菇 －2 分！</text>
    </g>
    <text x="180" y="112" text-anchor="middle" font-size="11.5" font-weight="800" fill="#e6f8ee">3×3 九個洞越後面冒越快，認清笑臉再敲喔！</text>
  </svg>`;
}

export function buildIntroGuide(active) {
  const cfg = cfgOf(active ? active.ch : 1);
  const [s1, s2, s3] = cfg.stars;
  return {
    win: `60 秒內敲出 <b>${s1} 分</b> 就過關（<b>${s2} 分</b> 2 星、<b>${s3} 分</b> 3 星！）。`,
    lose: `時間結束時未達 <b>${s1} 分</b> 算失敗（敲到 <b>炸彈菇會扣 2 分</b> 並引發小爆炸）。`,
    tip: '本關限定 <b>普攻＋閃避</b>（技能與大招暫時鎖定）！紅傘白點是 <b>笑臉菇（+1）</b>、頭頂火花紫黑傘是 <b>炸彈菇（-2）</b>！',
  };
}
