// 小遊戲 4：👤 影子對決（shadow）— 僅在 BETA 開啟時運作
// 迎戰複製自己職業、外觀與招式的暗影分身，越打反應越快、越會閃避，擊倒分身依剩餘血量評星
import * as THREE from 'three';

export const id = 'shadow';
export const attackLocked = false;
export const cameraConfig = { zoom: 1.18 };
export const compactOnSkip = true;

const TIME_LIMIT = 120;
const SHADOW_LV_KEY = 'hero-sp-shadow-lv';

const SHADOW_LEVELS = [
  { lv: 1, label: 'Lv1', name: '標準', sub: '原始強度', bonus: 0, bonusTxt: '基本獎勵', mul: 1.0 },
  { lv: 2, label: 'Lv2', name: '進階', sub: '強度 +10%', bonus: 5, bonusTxt: '過關 +5 ✨', mul: 1.1 },
  { lv: 3, label: 'Lv3', name: '挑戰', sub: '強度 +20%', bonus: 10, bonusTxt: '過關 +10 ✨', mul: 1.2 },
];

function normalizeShadowLv(lv) {
  const n = Math.round(Number(lv) || 1);
  return n === 2 || n === 3 ? n : 1;
}

function getSavedShadowLv() {
  try {
    const raw = localStorage.getItem(SHADOW_LV_KEY);
    return raw ? normalizeShadowLv(raw) : 1;
  } catch (_) {
    return 1;
  }
}

function saveShadowLv(lv) {
  try {
    localStorage.setItem(SHADOW_LV_KEY, String(normalizeShadowLv(lv)));
  } catch (_) {}
}

function shadowLvMul(lv) {
  return SHADOW_LEVELS[normalizeShadowLv(lv) - 1].mul;
}

function shadowLvBonus(lv) {
  return SHADOW_LEVELS[normalizeShadowLv(lv) - 1].bonus;
}

export function setLevel(active, lv, api) {
  if (!active || active.type !== 'shadow') return 1;
  const curLv = normalizeShadowLv(lv);
  saveShadowLv(curLv);
  const mul = shadowLvMul(curLv);
  const bonus = shadowLvBonus(curLv);
  active.shadowLv = curLv;
  active.shadowLvMul = mul;
  active.bonusStarCoins = bonus;
  active.bonusStarLabel = bonus > 0 ? `Lv${curLv} 等級加碼` : '';
  const clone = active.clone;
  if (clone && active.baseCloneHp && active.baseCloneAtk) {
    const newHp = Math.round(active.baseCloneHp * mul);
    const newAtk = Math.max(20, Math.round(active.baseCloneAtk * mul));
    clone.maxHp = newHp;
    clone.hp = newHp;
    clone.atk = newAtk;
    if (clone.d) clone.d.name = `暗影分身 Lv${curLv}`;
    if (clone.bar) {
      clone.bar.className = 'ebar elite shadow-bar';
      clone.bar.innerHTML = `<b>👤 暗影分身 Lv${curLv}</b><div><i></i></div>`;
    }
  }
  if (api && api.setHud) {
    const rem = Math.max(0, (active.timeLimit || TIME_LIMIT) - (active.elapsed || 0));
    api.setHud(
      `👤 影子對決 Lv${curLv}｜暗影分身 <b>100%</b>｜${api.fmtMMSS(rem)}`,
      1,
      `我的血量 100%（★★★≥70% ★★≥35%）｜🧠 暗影適應 ${Math.round((active.aiSmart || 0) * 100)}%`
    );
  }
  return curLv;
}

const SKILL_LABEL = {
  spin: '暗影旋風斬',
  bash: '暗影盾擊衝鋒',
  roar: '暗影戰吼',
  leap: '暗影躍擊',
  judge: '暗影審判',
  crush: '暗影破甲斬',
  flame: '暗影烈焰痕',
  fire: '暗影火焰爆裂',
  nova: '暗影冰霜新星',
  heal: '暗影治癒',
  blink: '暗影閃現',
  storm: '暗影星隕風暴',
  chain: '暗影雷光鎖鏈',
  vortex: '暗影星塵漩渦',
};

function getMirrorCircleTex(api) {
  return api.cachedTex('shadow_mirror_circle', 512, (g, S) => {
    const cx = S / 2, cy = S / 2;
    g.clearRect(0, 0, S, S);
    const grd = g.createRadialGradient(cx, cy, S * 0.04, cx, cy, S * 0.48);
    grd.addColorStop(0, 'rgba(64, 24, 128, 0.24)');
    grd.addColorStop(0.55, 'rgba(42, 16, 88, 0.16)');
    grd.addColorStop(0.88, 'rgba(130, 68, 240, 0.30)');
    grd.addColorStop(1, 'rgba(130, 68, 240, 0)');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(cx, cy, S * 0.48, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = 'rgba(186, 124, 255, 0.68)';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(cx, cy, S * 0.44, 0, Math.PI * 2);
    g.stroke();

    g.strokeStyle = 'rgba(154, 92, 246, 0.44)';
    g.lineWidth = 2.5;
    g.setLineDash([16, 12]);
    g.beginPath();
    g.arc(cx, cy, S * 0.34, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const x1 = cx + Math.cos(a) * S * 0.35;
      const y1 = cy + Math.sin(a) * S * 0.35;
      const x2 = cx + Math.cos(a) * S * 0.44;
      const y2 = cy + Math.sin(a) * S * 0.44;
      g.strokeStyle = i % 2 === 0 ? 'rgba(226, 178, 255, 0.80)' : 'rgba(164, 108, 255, 0.52)';
      g.lineWidth = i % 2 === 0 ? 4 : 2.5;
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke();
    }
  });
}

function makeFootAuraMesh() {
  const g = new THREE.Group();
  const ring1 = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.32, 32),
    new THREE.MeshBasicMaterial({
      color: '#a45cff',
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  ring1.rotation.x = -Math.PI / 2;
  ring1.position.y = 0.06;
  g.add(ring1);

  const ring2 = new THREE.Mesh(
    new THREE.RingGeometry(0.35, 0.85, 24),
    new THREE.MeshBasicMaterial({
      color: '#2a0e54',
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  ring2.rotation.x = -Math.PI / 2;
  ring2.position.y = 0.04;
  g.add(ring2);
  return g;
}

function makeZoneMesh(radius, color, opacity = 0.36) {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 28),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.07;
  g.add(disc);
  const rim = new THREE.Mesh(
    new THREE.RingGeometry(Math.max(0.1, radius - 0.16), radius, 28),
    new THREE.MeshBasicMaterial({
      color: '#e0a8ff',
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.09;
  g.add(rim);
  return g;
}

function faceDir(e, tx, tz) {
  const dx = tx - e.pos.x, dz = tz - e.pos.z;
  if (dx * dx + dz * dz > 1e-4) e.root.rotation.y = Math.atan2(dx, dz);
}

function clampArenaPos(pos, maxR) {
  const r = Math.hypot(pos.x, pos.z);
  if (r > maxR && r > 1e-4) {
    pos.x *= maxR / r;
    pos.z *= maxR / r;
  }
}

export function init(active, api, opts = {}) {
  const { ctx, clamp, rand } = api;
  const ch = active.ch || 2;
  const pl = ctx.getPlayer();
  ctx.setTimeLeft(TIME_LIMIT);
  ctx.setStageTime(TIME_LIMIT);
  api.setButtonsLocked(false);

  active.timeLimit = TIME_LIMIT;
  active.shadowLv = (opts && opts.shadowLv != null) ? normalizeShadowLv(opts.shadowLv) : getSavedShadowLv();
  active.shadowLvMul = shadowLvMul(active.shadowLv);
  active.bonusStarCoins = shadowLvBonus(active.shadowLv);
  active.bonusStarLabel = active.bonusStarCoins > 0 ? `Lv${active.shadowLv} 等級加碼` : '';
  active.zones = [];
  active.aiSmart = clamp(0.08 + (ch - 2) * 0.04, 0.06, 0.24);
  active.shadowDodges = 0;
  active.shadowSkillsCast = 0;
  active.shadowSmartNotified = false;
  active.lastPlState = 'idle';
  active.lastPlPos = pl ? { x: pl.pos.x, z: pl.pos.z } : { x: 0, z: 7.5 };
  active.plVel = { x: 0, z: 0 };

  if (pl) {
    pl.pos.set(0, 0, 7.2);
    pl.facing = Math.PI;
    pl.a.root.rotation.y = Math.PI;
  }

  // 場地中央暗影鏡陣光紋
  const mirrorMat = new THREE.MeshBasicMaterial({
    map: getMirrorCircleTex(api),
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  mirrorMat.userData = { sharedMap: true };
  const mirrorPlane = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), mirrorMat);
  mirrorPlane.rotation.x = -Math.PI / 2;
  mirrorPlane.position.set(0, 0.03, 0);
  ctx.scene.add(mirrorPlane);
  active.meshes.push(mirrorPlane);
  active.mirrorPlane = mirrorPlane;

  // 分身數值（親子友善平衡：目標 9 成力機器人剩 55～75% 血過關、5 成力也有機會贏）
  const pHp = Math.max(400, pl ? pl.maxHp : 800);
  const pAtk = Math.max(25, pl ? pl.atk : 80);
  const pDef = Math.max(8, pl ? pl.def : 20);
  const pCdr = clamp(pl ? (pl.cdr || 0) : 0, 0, 40);
  const pCls = pl ? pl.key : 'knight';

  const hpMul = 1.38 + ch * 0.10; // Ch2: 1.58x, Ch3: 1.68x, Ch4: 1.78x, Ch5: 1.88x
  const baseCloneHp = Math.round(pHp * hpMul);

  // 直接依玩家血量與防禦換算攻擊（普攻 ~5.5% 血、技能 ~8-11% 血；9 成力剩 55~75% 血、5 成力也有機會贏）
  const wantRawHit = pHp * (0.058 + (ch - 1) * 0.005) + pDef * 0.40;
  const baseCloneAtk = Math.max(20, Math.round(wantRawHit));
  const cloneDef = Math.round(pDef * 0.78);

  const estDps =
    pAtk *
    (pCls === 'mage' ? 2.25 : 1.50) *
    (1 + ((pl && pl.skillBonus) || 0) / 150) *
    (1 + ((pl && pl.dmgPct) || 0) / 100) *
    (1 + ((pl && pl.crit) || 10) * 0.0055);
  const targetSec = 34 + ch * 2.0; // Ch2: ~38s, Ch5: ~44s
  // 玩家對分身的傷害係數固定以 Lv1 基準血量計算，確保 Lv2 (+10%) / Lv3 (+20%) 實戰血量確實較厚
  const dmgScale = clamp((baseCloneHp * 1.05) / Math.max(1, estDps * targetSec), 0.18, 0.78);

  active.baseCloneHp = baseCloneHp;
  active.baseCloneAtk = baseCloneAtk;
  const lvMul = active.shadowLvMul;
  const cloneHp = Math.round(baseCloneHp * lvMul);
  const cloneAtk = Math.max(20, Math.round(baseCloneAtk * lvMul));

  // 複製玩家已學會的技能（含冷卻）
  const learnedSkills = [];
  const skillList = pl && pl.c && Array.isArray(pl.c.skills) ? pl.c.skills : [];
  for (let i = 0; i < skillList.length; i++) {
    const sk = skillList[i];
    const lv = pl && pl.sl ? (pl.sl[sk.id] || 0) : 0;
    if (lv > 0) {
      const realCd = Math.max(3.2, sk.cd * (1 - pCdr / 100));
      learnedSkills.push({
        id: sk.id,
        name: SKILL_LABEL[sk.id] || sk.name.replace(/<br>/g, ''),
        cd: realCd,
        rem: sk.ult ? 12.0 : rand(1.6 + i * 0.8, 2.6 + i * 0.9),
        lv,
        ult: !!sk.ult,
        uses: 0,
      });
    }
  }

  const spawnPos = new THREE.Vector3(0, 0, -6.5);
  const clone = ctx.spawnShadowClone({
    pos: spawnPos,
    hp: cloneHp,
    atk: cloneAtk,
    def: cloneDef,
    speed: (pl && pl.c ? pl.c.speed : 6.0) * (0.86 + ch * 0.02),
    dmgScale,
    label: `👤 暗影分身 Lv${active.shadowLv}`,
  });

  if (clone) {
    clone.spMode = 'shadow';
    clone.isShadowClone = true;
    clone.shadowCls = pCls;
    clone.shadowSkills = learnedSkills;
    clone.shState = 'chase';
    clone.shT = 0;
    clone.shDur = 0;
    clone.shDecideCd = 0.75;
    clone.shBasicCd = 1.1;
    clone.shDodgeCd = 2.8;
    clone.shBlockCd = 5.0;
    clone.shStrafeDir = Math.random() < 0.5 ? 1 : -1;
    clone.shStrafeT = rand(1.2, 2.2);
    clone.shAct = null;
    clone.shHitDone = false;
    clone.shBlockShield = false;
    clone.shBuffT = 0;
    clone.shWispT = 0;
    clone.state = 'chase';
    clone.root.rotation.y = 0;

    const aura = makeFootAuraMesh();
    clone.root.add(aura);
    clone.shAura = aura;
    if (clone.bar) {
      clone.bar.className = 'ebar elite shadow-bar';
      clone.bar.innerHTML = `<b>👤 暗影分身 Lv${active.shadowLv}</b><div><i></i></div>`;
    }
    ctx.ring(spawnPos, '#9d5cff', 3.4, 0.55);
    ctx.burst(spawnPos.clone().setY(1.2), '#b878ff', 18, 5, 1.3);
  }

  active.clone = clone;
  api.setHud(
    `👤 影子對決 Lv${active.shadowLv}｜暗影分身 <b>100%</b>｜${api.fmtMMSS(TIME_LIMIT)}`,
    1,
    `我的血量 100%（★★★≥70% ★★≥35%）｜🧠 暗影適應 ${Math.round(active.aiSmart * 100)}%`
  );
}

// 分身的預警圈記下來：被暈眩時一起取消，不會預警消失後才突然出招
function shTele(active, ctx, ...a) {
  const t = ctx.telegraph(...a);
  if (t) (active.shTeles = (active.shTeles || []).filter(x => !x.dead)).push(t);
  return t;
}
export function updateEnemyAI(active, e, dt, api) {
  if (!e.isShadowClone) return false;
  const { ctx, clamp, rand } = api;
  const pl = ctx.getPlayer();
  if (!pl || !e.alive) return true;

  const ch = active.ch || 2;
  const smart = active.aiSmart || 0;
  const maxR = api.arenaR() - 1.1;

  if (e.shAura) {
    e.shAura.rotation.y += dt * (1.8 + smart * 2.4);
    const s = 1 + 0.08 * Math.sin(active.elapsed * 4.5) + smart * 0.16;
    e.shAura.scale.setScalar(s);
  }
  e.shWispT = (e.shWispT || 0) - dt;
  if (e.shWispT <= 0) {
    e.shWispT = 0.24 - smart * 0.08;
    ctx.burst(
      new THREE.Vector3(e.pos.x + rand(-0.4, 0.4), rand(0.4, 1.5), e.pos.z + rand(-0.4, 0.4)),
      '#8e44ff',
      1,
      1.1,
      0.9
    );
  }

  // 技能冷卻速度放緩（0.82x → 0.96x），讓孩子有喘息與反擊空間
  const cdSpeed = 0.82 + smart * 0.22;
  e.shDecideCd = Math.max(0, e.shDecideCd - dt);
  e.shBasicCd = Math.max(0, e.shBasicCd - dt);
  e.shDodgeCd = Math.max(0, e.shDodgeCd - dt);
  e.shBlockCd = Math.max(0, e.shBlockCd - dt);
  e.shBuffT = Math.max(0, (e.shBuffT || 0) - dt);
  for (const sk of e.shadowSkills) {
    if (sk.rem > 0) sk.rem = Math.max(0, sk.rem - dt * cdSpeed);
  }

  const dx = pl.pos.x - e.pos.x;
  const dz = pl.pos.z - e.pos.z;
  const dist = Math.hypot(dx, dz) || 0.001;
  const ux = dx / dist, uz = dz / dist;
  const moveSp = e.speed * (e.slow > 0 ? 0.62 : 1) * (1 + smart * 0.15);
  const atkBuff = e.shBuffT > 0 ? 1.18 : 1.0;

  e.shT += dt;

  // ---------- 閃避動作中 ----------
  if (e.shState === 'dodge') {
    const k = Math.max(0, 1 - e.shT / Math.max(0.05, e.shDur));
    e.pos.x += e.shDirX * 15.8 * k * dt;
    e.pos.z += e.shDirZ * 15.8 * k * dt;
    clampArenaPos(e.pos, maxR);
    if (e.shT >= e.shDur) {
      e.invuln = false;
      e.shState = 'chase';
      e.shT = 0;
      e.shDecideCd = Math.min(e.shDecideCd, 0.14);
      e.actor && e.actor.play('Idle');
    }
    return true;
  }

  // ---------- 格擋架勢中 ----------
  if (e.shState === 'block') {
    faceDir(e, pl.pos.x, pl.pos.z);
    if (e.shT >= e.shDur) {
      e.shBlockShield = false;
      e.shieldT = 0;
      e.shState = 'chase';
      e.shT = 0;
      e.shDecideCd = Math.min(e.shDecideCd, 0.16);
      e.actor && e.actor.play('Idle');
    }
    return true;
  }

  // ---------- 施放招式中 ----------
  if (e.shState === 'cast' && e.shAct) {
    const act = e.shAct;
    const k = clamp(e.shT / Math.max(0.05, e.shDur), 0, 1);

    if (act.kind === 'basic_melee') {
      if (!e.shHitDone && e.shT >= act.hitAt) {
        e.shHitDone = true;
        e.actor && e.actor.play('1H_Melee_Attack_Slice_Horizontal', { loop: false, speed: 1.4 });
        ctx.ring(act.pos, '#b86cff', act.r, 0.25);
        ctx.AU.sfx('swing');
        if (Math.hypot(pl.pos.x - act.pos.x, pl.pos.z - act.pos.z) <= act.r + 0.50) {
          ctx.hurtPlayer(e, 0.88 * atkBuff, pl);
        }
      }
    } else if (act.kind === 'basic_shot') {
      faceDir(e, pl.pos.x, pl.pos.z);
      if (!e.shHitDone && e.shT >= act.hitAt) {
        e.shHitDone = true;
        const leadT = clamp(dist / 14, 0, 0.48) * (0.16 + smart * 0.42);
        const tx = pl.pos.x + (active.plVel.x || 0) * leadT;
        const tz = pl.pos.z + (active.plVel.z || 0) * leadT;
        const ang = Math.atan2(tx - e.pos.x, tz - e.pos.z);
        ctx.eShoot(e, ang, 10.8 + smart * 2.8, 0.85 * atkBuff);
        ctx.AU.sfx('cast_fire');
      }
    } else if (act.kind === 'spin') {
      if (e.shT >= act.windup) {
        if (!act.started) {
          act.started = true;
          e.actor && e.actor.play('2H_Melee_Attack_Spin', { loop: true, speed: 1.7 });
        }
        e.pos.x += ux * moveSp * 0.58 * dt;
        e.pos.z += uz * moveSp * 0.58 * dt;
        clampArenaPos(e.pos, maxR);
        act.tickAcc = (act.tickAcc || 0) + dt;
        if (act.tickAcc >= 0.48) {
          act.tickAcc = 0;
          ctx.ring(e.pos, '#b56cff', act.r, 0.28);
          ctx.burst(e.pos.clone().setY(1.0), '#d094ff', 10, 5);
          ctx.AU.sfx('swing3');
          if (Math.hypot(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z) <= act.r + 0.45) {
            ctx.hurtPlayer(e, 0.62 * atkBuff, pl);
          }
        }
      }
    } else if (act.kind === 'bash') {
      if (e.shT >= act.windup) {
        if (!act.started) {
          act.started = true;
          e.actor && e.actor.play('Block_Attack', { loop: false, speed: 1.8 });
          ctx.AU.sfx('cast_bash');
        }
        e.pos.x += act.dirX * 14.2 * dt;
        e.pos.z += act.dirZ * 14.2 * dt;
        clampArenaPos(e.pos, maxR);
        if (!e.shHitDone && Math.hypot(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z) <= 2.25) {
          e.shHitDone = true;
          ctx.hurtPlayer(e, 1.25 * atkBuff, pl);
          ctx.knockbackPlayer(pl, e.pos.x, e.pos.z, 3.0);
          ctx.ring(pl.pos, '#c882ff', 2.6, 0.35);
        }
      }
    } else if (act.kind === 'leap' || act.kind === 'judge') {
      if (e.shT >= act.windup) {
        const jumpT = clamp((e.shT - act.windup) / Math.max(0.1, act.landAt - act.windup), 0, 1);
        if (!act.started) {
          act.started = true;
          e.invuln = true;
          e.actor && e.actor.play(act.kind === 'judge' ? 'Jump_Full_Long' : 'Jump_Full_Short', { loop: false, speed: 1.4 });
        }
        e.pos.x = act.fromX + (act.toX - act.fromX) * jumpT;
        e.pos.z = act.fromZ + (act.toZ - act.fromZ) * jumpT;
        e.root.position.y = Math.sin(jumpT * Math.PI) * (act.kind === 'judge' ? 3.8 : 2.2);
        if (!e.shHitDone && jumpT >= 1) {
          e.shHitDone = true;
          e.invuln = false;
          e.root.position.y = 0;
          const col = act.kind === 'judge' ? '#d88aff' : '#a864ff';
          ctx.shockwave(act.toPos, col, act.r * 1.1, 1.4, 0.42);
          ctx.ring(act.toPos, '#f0b8ff', act.r, 0.4);
          ctx.burst(act.toPos.clone().setY(0.6), col, act.kind === 'judge' ? 28 : 16, 7, 1.4);
          ctx.AU.sfx(act.kind === 'judge' ? 'bigBoom' : 'boom');
          if (Math.hypot(pl.pos.x - act.toX, pl.pos.z - act.toZ) <= act.r + 0.45) {
            ctx.hurtPlayer(e, (act.kind === 'judge' ? 1.40 : 1.10) * atkBuff, pl);
            if (act.kind === 'judge') ctx.knockbackPlayer(pl, act.toX, act.toZ, 3.0);
          }
        }
      }
    } else if (act.kind === 'crush') {
      if (!e.shHitDone && e.shT >= act.hitAt) {
        e.shHitDone = true;
        e.actor && e.actor.play('1H_Melee_Attack_Chop', { loop: false, speed: 1.4 });
        ctx.shockwave(act.pos, '#ff68c4', act.r, 1.2, 0.35);
        ctx.burst(act.pos.clone().setY(0.8), '#ff8ae0', 18, 6);
        ctx.AU.sfx('bigBoom');
        if (Math.hypot(pl.pos.x - act.pos.x, pl.pos.z - act.pos.z) <= act.r + 0.45) {
          ctx.hurtPlayer(e, 1.20 * atkBuff, pl);
        }
      }
    } else if (act.kind === 'flame') {
      if (!e.shHitDone && e.shT >= act.hitAt) {
        e.shHitDone = true;
        e.actor && e.actor.play('1H_Melee_Attack_Slice_Diagonal', { loop: false, speed: 1.4 });
        ctx.AU.sfx('cast_fire');
        for (let j = 1; j <= 3; j++) {
          const zp = new THREE.Vector3(
            e.pos.x + act.dirX * (j * 2.2),
            0,
            e.pos.z + act.dirZ * (j * 2.2)
          );
          clampArenaPos(zp, maxR);
          const zm = makeZoneMesh(1.65, '#c840ff', 0.38);
          zm.position.set(zp.x, 0, zp.z);
          ctx.scene.add(zm);
          active.zones.push({ kind: 'burn', pos: zp, r: 1.65, mesh: zm, life: 2.6, tick: 0.25, dmg: 0.42 * atkBuff });
          ctx.burst(zp.clone().setY(0.5), '#d464ff', 8, 4);
        }
      }
    } else if (act.kind === 'fire') {
      if (!e.shHitDone && e.shT >= act.hitAt) {
        e.shHitDone = true;
        ctx.AU.sfx('boom');
        for (const tp of act.targets) {
          ctx.shockwave(tp, '#c848ff', act.r, 1.3, 0.38);
          ctx.burst(tp.clone().setY(0.8), '#ff78d4', 18, 6, 1.3);
          if (Math.hypot(pl.pos.x - tp.x, pl.pos.z - tp.z) <= act.r + 0.4) {
            ctx.hurtPlayer(e, 1.12 * atkBuff, pl);
          }
        }
      }
    } else if (act.kind === 'nova') {
      if (!e.shHitDone && e.shT >= act.hitAt) {
        e.shHitDone = true;
        ctx.shockwave(e.pos, '#78c8ff', act.r, 1.4, 0.4);
        ctx.ring(e.pos, '#c89eff', act.r, 0.38);
        ctx.burst(e.pos.clone().setY(0.8), '#a8e2ff', 22, 6);
        ctx.AU.sfx('ice');
        if (Math.hypot(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z) <= act.r + 0.4) {
          ctx.hurtPlayer(e, 1.00 * atkBuff, pl);
          ctx.slowPlayer(pl, 1.6);
        }
      }
    } else if (act.kind === 'chain') {
      if (!e.shHitDone && e.shT >= act.hitAt) {
        e.shHitDone = true;
        ctx.ring(act.pos, '#d49eff', act.r, 0.32);
        ctx.burst(act.pos.clone().setY(1.0), '#e8c4ff', 16, 6);
        ctx.AU.sfx('cast_chain');
        if (Math.hypot(pl.pos.x - act.pos.x, pl.pos.z - act.pos.z) <= act.r + 0.4) {
          ctx.hurtPlayer(e, 1.05 * atkBuff, pl);
        }
      }
    } else if (act.kind === 'vortex') {
      if (!e.shHitDone && e.shT >= act.hitAt) {
        e.shHitDone = true;
        const zm = makeZoneMesh(act.r, '#7c3aed', 0.34);
        zm.position.set(act.pos.x, 0, act.pos.z);
        ctx.scene.add(zm);
        active.zones.push({ kind: 'vortex', pos: act.pos.clone(), r: act.r, mesh: zm, life: 2.8, tick: 0.30, dmg: 0.40 * atkBuff });
        ctx.ring(act.pos, '#c48aff', act.r, 0.4);
        ctx.AU.sfx('cast_vortex');
      }
    } else if (act.kind === 'storm') {
      while (act.nextIdx < act.drops.length && e.shT >= act.drops[act.nextIdx].warnAt) {
        const d0 = act.drops[act.nextIdx];
        if (!d0.warned) {
          d0.warned = true;
          d0.pos = new THREE.Vector3(
            pl.pos.x + rand(-2.2, 2.2),
            0,
            pl.pos.z + rand(-2.2, 2.2)
          );
          clampArenaPos(d0.pos, maxR - 1.2);
          shTele(active, ctx, d0.pos, 2.8, 1.00, { color: '#ff66d8' });
        }
        act.nextIdx++;
      }
      for (const d0 of act.drops) {
        if (d0.warned && !d0.hit && e.shT >= d0.warnAt + 1.00) {
          d0.hit = true;
          ctx.shockwave(d0.pos, '#c05cff', 2.9, 1.3, 0.38);
          ctx.burst(d0.pos.clone().setY(0.8), '#e6a8ff', 16, 6);
          ctx.AU.sfx('boom');
          if (Math.hypot(pl.pos.x - d0.pos.x, pl.pos.z - d0.pos.z) <= 2.9) {
            ctx.hurtPlayer(e, 0.95 * atkBuff, pl);
          }
        }
      }
    } else if (act.kind === 'blink') {
      if (!e.shHitDone && e.shT >= act.hitAt) {
        e.shHitDone = true;
        ctx.ring(e.pos, '#b86cff', 2.4, 0.35);
        ctx.burst(e.pos.clone().setY(1.0), '#d8a8ff', 14, 5);
        e.pos.copy(act.toPos);
        ctx.ring(e.pos, '#d8a8ff', 2.4, 0.35);
        ctx.AU.sfx('cast_blink');
      }
    } else if (act.kind === 'roar') {
      if (!e.shHitDone && e.shT >= act.hitAt) {
        e.shHitDone = true;
        e.shBuffT = 6.0;
        const healAmt = Math.round(e.maxHp * 0.04);
        e.hp = Math.min(e.maxHp, e.hp + healAmt);
        ctx.ring(e.pos, '#d882ff', 3.4, 0.45);
        ctx.floatText('🔥 暗影強化！', e.pos, 'info');
        ctx.AU.sfx('cast_roar');
      }
    } else if (act.kind === 'heal') {
      if (!e.shHitDone && e.shT >= act.hitAt) {
        e.shHitDone = true;
        const healAmt = Math.round(e.maxHp * 0.04);
        e.hp = Math.min(e.maxHp, e.hp + healAmt);
        ctx.ring(e.pos, '#b488ff', 2.8, 0.45);
        ctx.floatText(`+${healAmt}`, e.pos, 'info');
        ctx.AU.sfx('cast_heal');
      }
    }

    if (k >= 1) {
      e.invuln = false;
      e.root.position.y = 0;
      e.shState = 'chase';
      e.shAct = null;
      e.shT = 0;
      e.shDecideCd = Math.max(0.38, 0.72 - smart * 0.30);
      e.actor && e.actor.play('Idle');
    }
    return true;
  }

  // ---------- 感測玩家威脅並偶爾閃避／格擋（降低頻率與反應，保留對決感） ----------
  let threat = false;
  if (pl.state === 'skill' && active.lastPlState !== 'skill' && dist < 9.5) threat = true;
  if (pl.state === 'attack' && active.lastPlState !== 'attack' && dist < (pl.key === 'mage' ? 8.5 : 3.8)) threat = true;
  if (!threat && ctx.getProjectiles) {
    for (const b of ctx.getProjectiles()) {
      if (b.friendly && b.m && Math.hypot(b.m.position.x - e.pos.x, b.m.position.z - e.pos.z) < 2.8) {
        threat = true;
        break;
      }
    }
  }

  if (threat) {
    const dodgeChance = 0.14 + smart * 0.22 + (ch - 2) * 0.02;
    if (e.shDodgeCd <= 0 && Math.random() < dodgeChance) {
      const sgn = Math.random() < 0.5 ? 1 : -1;
      let sx = -uz * sgn - ux * 0.25;
      let sz = ux * sgn - uz * 0.25;
      if (Math.hypot(e.pos.x + sx * 3.5, e.pos.z + sz * 3.5) > maxR - 0.8) {
        sx = -e.pos.x;
        sz = -e.pos.z;
      }
      const L = Math.hypot(sx, sz) || 1;
      e.shDirX = sx / L;
      e.shDirZ = sz / L;
      e.root.rotation.y = Math.atan2(e.shDirX, e.shDirZ);
      e.shState = 'dodge';
      e.shT = 0;
      e.shDur = 0.35;
      e.invuln = true;
      e.shDodgeCd = clamp(5.4 - smart * 1.8 - (ch - 2) * 0.2, 3.4, 5.6);
      active.shadowDodges++;
      e.actor && e.actor.play('Dodge_Forward', { loop: false, speed: 2.0 });
      ctx.ring(e.pos, '#b46cff', 2.0, 0.3);
      ctx.floatText('💨 暗影閃避', e.pos, 'info');
      ctx.AU.sfx('dodge');
      return true;
    }
    if (smart >= 0.30 && e.shBlockCd <= 0 && Math.random() < 0.10 + smart * 0.14) {
      e.shState = 'block';
      e.shT = 0;
      e.shDur = 0.45;
      e.shBlockShield = true;
      e.shieldT = 0.48;
      e.shBlockCd = Math.max(5.2, 7.2 - smart * 1.8);
      e.actor && e.actor.play('Blocking', { fade: 0.06 });
      ctx.ring(e.pos, '#9d64ff', 1.9, 0.35);
      return true;
    }
  }

  // ---------- 選擇放技能或普攻（前搖拉長＋明顯光圈提示） ----------
  if (e.shDecideCd <= 0) {
    const picked = pickShadowSkill(e, pl, dist, smart);
    if (picked) {
      startShadowSkill(active, e, pl, picked, ux, uz, smart, maxR, api);
      return true;
    }
    if (e.shBasicCd <= 0) {
      if (e.shadowCls === 'knight' && dist <= 3.3) {
        faceDir(e, pl.pos.x, pl.pos.z);
        const hitPos = new THREE.Vector3(e.pos.x + ux * 1.4, 0, e.pos.z + uz * 1.4);
        const windup = clamp(0.68 - smart * 0.10, 0.56, 0.70);
        shTele(active, ctx, hitPos, 2.45, windup, { color: '#ff68dc' });
        ctx.ring(e.pos, '#e4a8ff', 2.1, 0.42);
        e.shState = 'cast';
        e.shT = 0;
        e.shDur = windup + 0.32;
        e.shHitDone = false;
        e.shBasicCd = clamp(1.25 - smart * 0.30, 0.90, 1.30);
        e.shAct = { kind: 'basic_melee', pos: hitPos, r: 2.45, hitAt: windup };
        e.actor && e.actor.play('1H_Melee_Attack_Chop', { loop: false, speed: 0.9 });
        return true;
      }
      if (e.shadowCls === 'mage' && dist <= 12.5) {
        faceDir(e, pl.pos.x, pl.pos.z);
        ctx.ring(e.pos, '#e098ff', 2.0, 0.42);
        ctx.burst(e.pos.clone().setY(1.2), '#f0b8ff', 8, 3.2);
        e.shState = 'cast';
        e.shT = 0;
        e.shDur = 0.68;
        e.shHitDone = false;
        e.shBasicCd = clamp(1.22 - smart * 0.30, 0.88, 1.25);
        e.shAct = { kind: 'basic_shot', hitAt: 0.40 };
        e.actor && e.actor.play('Spellcast_Shoot', { loop: false, speed: 1.2 });
        return true;
      }
    }
    e.shDecideCd = clamp(0.45 - smart * 0.18, 0.25, 0.48);
  }

  // ---------- 智慧走位（近戰繞側壓迫／法師拉距風箏） ----------
  e.shStrafeT -= dt;
  if (e.shStrafeT <= 0) {
    e.shStrafeT = rand(1.1, 2.2) * (1 - smart * 0.25);
    e.shStrafeDir = -e.shStrafeDir;
  }
  const sx = -uz * e.shStrafeDir, sz = ux * e.shStrafeDir;
  let mx = 0, mz = 0;
  if (e.shadowCls === 'mage') {
    if (dist < 5.6) {
      mx = -ux * 0.85 + sx * 0.65;
      mz = -uz * 0.85 + sz * 0.65;
    } else if (dist > 9.4) {
      mx = ux * 0.85 + sx * 0.45;
      mz = uz * 0.85 + sz * 0.45;
    } else {
      mx = sx;
      mz = sz;
    }
    if (Math.hypot(e.pos.x, e.pos.z) > maxR - 2.4) {
      mx -= e.pos.x * 0.12;
      mz -= e.pos.z * 0.12;
    }
  } else {
    if (dist > 2.3) {
      const flank = 0.24 + smart * 0.34;
      mx = ux + sx * flank;
      mz = uz + sz * flank;
    } else {
      mx = sx * 0.72;
      mz = sz * 0.72;
    }
  }
  const mL = Math.hypot(mx, mz);
  if (mL > 0.05) {
    e.pos.x += (mx / mL) * moveSp * dt;
    e.pos.z += (mz / mL) * moveSp * dt;
    clampArenaPos(e.pos, maxR);
    e.root.rotation.y = Math.atan2(mx, mz);
    e.actor && e.actor.play('Running_A');
  } else {
    faceDir(e, pl.pos.x, pl.pos.z);
    e.actor && e.actor.play('Idle');
  }
  return true;
}

export function update(active, dt, api) {
  const { ctx, clamp } = api;
  const pl = ctx.getPlayer();
  const clone = active.clone;
  const ch = active.ch || 2;

  if (clone && clone.alive && clone.stun > 0 && !clone.shStunned) {
    clone.shStunned = true;
    for (const t of active.shTeles || []) t.dead = true;
    active.shTeles = [];
    clone.shState = 'chase'; clone.shT = 0; clone.shAct = null;
    clone.shBlockShield = false; clone.shieldT = 0; clone.invuln = false;
  } else if (clone && !(clone.stun > 0)) clone.shStunned = false;

  if (pl && dt > 0.001) {
    active.plVel.x = (pl.pos.x - active.lastPlPos.x) / dt;
    active.plVel.z = (pl.pos.z - active.lastPlPos.z) / dt;
    active.lastPlPos.x = pl.pos.x;
    active.lastPlPos.z = pl.pos.z;
    active.lastPlState = pl.state;
  }

  // 暗影適應度溫和成長（起點 8%+ → 緩步升至上限 62%）
  active.aiSmart = clamp(0.08 + active.elapsed / 75 + (ch - 2) * 0.04, 0, 0.62);
  if (!active.shadowSmartNotified && active.aiSmart >= 0.48) {
    active.shadowSmartNotified = true;
    ctx.banner('🧠 暗影分身開始適應你的招式了，注意紫色預警圈！', 1.8);
  }

  if (active.mirrorPlane) {
    active.mirrorPlane.rotation.z += dt * (0.16 + active.aiSmart * 0.28);
    active.mirrorPlane.material.opacity = 0.52 + active.aiSmart * 0.28;
  }

  // 更新暗影持續地帶（烈焰劍痕／星塵漩渦）
  for (let i = active.zones.length - 1; i >= 0; i--) {
    const z = active.zones[i];
    z.life -= dt;
    z.mesh.rotation.y += dt * (z.kind === 'vortex' ? 2.8 : 0.9);
    if (pl && pl.hp > 0) {
      const dx = z.pos.x - pl.pos.x, dz = z.pos.z - pl.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < z.r + 0.35) {
        if (z.kind === 'vortex' && d > 0.35) {
          pl.pos.x += (dx / d) * 1.8 * dt;
          pl.pos.z += (dz / d) * 1.8 * dt;
        }
        z.tick -= dt;
        if (z.tick <= 0) {
          z.tick = 0.70;
          ctx.hurtPlayer(clone, z.dmg, pl);
        }
      }
    }
    if (z.life <= 0) {
      ctx.scene.remove(z.mesh);
      api.disposeObj(z.mesh);
      active.zones.splice(i, 1);
    }
  }

  // 超時判定
  const rem = Math.max(0, active.timeLimit - active.elapsed);
  ctx.setTimeLeft(rem);
  if (rem <= 0 && !active.ended) {
    active.ended = true;
    active.resultStars = 0;
    active.resultNote = `Lv${active.shadowLv || 1}｜時間到了，暗影分身還沒倒下！`;
    ctx.endGame(false, true);
    return;
  }

  if (clone && (!clone.alive || clone.hp <= 0) && !active.ended) {
    finishShadowWin(active, pl, api);
    return;
  }

  const cloneFrac = clone ? clamp(clone.hp / Math.max(1, clone.maxHp), 0, 1) : 0;
  const plFrac = pl ? clamp(pl.hp / Math.max(1, pl.maxHp), 0, 1) : 0;
  const smartPct = Math.round(active.aiSmart * 100);
  const tier =
    active.aiSmart >= 0.9 ? '極境' :
    active.aiSmart >= 0.65 ? '覺醒' :
    active.aiSmart >= 0.35 ? '適應' : '試探';
  api.setHud(
    `👤 影子對決 Lv${active.shadowLv || 1}｜暗影分身 <b>${Math.ceil(cloneFrac * 100)}%</b>｜${api.fmtMMSS(rem)}`,
    cloneFrac,
    `我的血量 ${Math.round(plFrac * 100)}%（★★★≥70% ★★≥35%）｜🧠 ${tier} ${smartPct}%`
  );

  if (clone && clone.alive) {
    api.renderArrows([{ x: clone.pos.x, z: clone.pos.z, color: '#c074ff', label: '分身' }]);
  } else {
    api.renderArrows([]);
  }
}

export function onEnemyDamaged(active, e, dmg, opts, att, api) {
  if (!e.isShadowClone) return;
  // 控場韌性：避免被連控到死
  if (e.stun > 0.65) e.stun = 0.65;
  if (e.slow > 1.1) e.slow = 1.1;
  if (e.kbVx) e.kbVx *= 0.65;
  if (e.kbVz) e.kbVz *= 0.65;
  if (e.shBlockShield) {
    api.ctx.floatText('🛡️ 暗影格擋', e.pos, 'info');
  }
}

export function onEnemyKilled(active, e, api) {
  if (!e.isShadowClone || active.ended) return;
  finishShadowWin(active, api.ctx.getPlayer(), api);
}

export function onPlayerDown(active) {
  active.resultStars = 0;
  active.resultNote = `Lv${active.shadowLv || 1}｜被自己的暗影分身打倒了！`;
  return false;
}

export function cleanup(active, api) {
  if (active.zones) {
    for (const z of active.zones) {
      api.ctx.scene.remove(z.mesh);
      api.disposeObj(z.mesh);
    }
    active.zones = [];
  }
}

function pickShadowSkill(e, pl, dist, smart) {
  const ready = e.shadowSkills.filter((sk) => sk.rem <= 0);
  if (!ready.length) return null;
  const hpFrac = e.hp / Math.max(1, e.maxHp);

  for (const sk of ready) {
    if (sk.id === 'heal' && hpFrac < 0.50 && sk.uses < 1) return sk;
    if (sk.id === 'roar' && hpFrac < 0.85 && e.shBuffT <= 0 && sk.uses < 2) return sk;
  }
  if (e.shadowCls === 'mage' && dist < 4.6) {
    const nova = ready.find((s) => s.id === 'nova');
    if (nova) return nova;
    const blink = ready.find((s) => s.id === 'blink');
    if (blink) return blink;
  }
  const cands = ready.filter((sk) => {
    if (sk.id === 'heal' || sk.id === 'roar' || sk.id === 'blink') return false;
    if (sk.id === 'spin' || sk.id === 'nova') return dist < 5.8;
    if (sk.id === 'crush') return dist < 4.8;
    if (sk.id === 'bash' || sk.id === 'flame') return dist >= 2.0 && dist <= 9.8;
    if (sk.id === 'leap' || sk.id === 'judge') return dist >= 3.0 && dist <= 13.0;
    if (sk.id === 'fire' || sk.id === 'chain' || sk.id === 'vortex' || sk.id === 'storm') return dist <= 13.0;
    return dist <= 10.5;
  });
  if (!cands.length) return null;
  if (smart > 0.4) {
    const ult = cands.find((s) => s.ult);
    if (ult) return ult;
  }
  return cands[(Math.random() * cands.length) | 0];
}

function startShadowSkill(active, e, pl, sk, ux, uz, smart, maxR, api) {
  const { ctx, clamp } = api;
  const ch = active.ch || 2;
  sk.rem = sk.cd * (1.16 - smart * 0.18);
  sk.uses++;
  active.shadowSkillsCast++;
  faceDir(e, pl.pos.x, pl.pos.z);

  const windCut = smart * 0.14;
  e.shState = 'cast';
  e.shT = 0;
  e.shHitDone = false;
  ctx.floatText(`⚠️ ${sk.name}`, e.pos, 'info');
  ctx.ring(e.pos, '#f0a8ff', 2.7, 0.50);
  ctx.burst(e.pos.clone().setY(1.1), '#e49eff', 10, 3.8);

  const lead = clamp(0.10 + 0.18 * smart, 0, 0.26);
  const pred = new THREE.Vector3(
    pl.pos.x + (active.plVel.x || 0) * lead,
    0,
    pl.pos.z + (active.plVel.z || 0) * lead
  );
  clampArenaPos(pred, maxR - 1.2);

  switch (sk.id) {
    case 'spin': {
      const w = clamp(0.96 - windCut, 0.80, 1.00);
      shTele(active, ctx, e.pos.clone(), 3.6, w, { color: '#ff68dc' });
      e.shDur = w + 1.30;
      e.shAct = { kind: 'spin', windup: w, r: 3.6, started: false, tickAcc: 0.30 };
      e.actor && e.actor.play('Idle');
      break;
    }
    case 'bash': {
      const w = clamp(1.00 - windCut, 0.84, 1.04);
      const mid = new THREE.Vector3(e.pos.x + ux * 3.8, 0, e.pos.z + uz * 3.8);
      clampArenaPos(mid, maxR - 1);
      shTele(active, ctx, mid, 2.35, w, { color: '#ff68c4' });
      e.shDur = w + 0.50;
      e.shAct = { kind: 'bash', windup: w, dirX: ux, dirZ: uz, started: false };
      e.actor && e.actor.play('Blocking');
      break;
    }
    case 'leap': {
      const w = clamp(0.92 - windCut, 0.78, 0.96);
      const landAt = w + 0.52;
      shTele(active, ctx, pred.clone(), 3.35, landAt, { color: '#ff68dc' });
      e.shDur = landAt + 0.30;
      e.shAct = { kind: 'leap', windup: w, landAt, fromX: e.pos.x, fromZ: e.pos.z, toX: pred.x, toZ: pred.z, toPos: pred.clone(), r: 3.35, started: false };
      break;
    }
    case 'judge': {
      const w = clamp(0.88 - windCut * 0.5, 0.75, 0.92);
      const landAt = w + 0.68;
      shTele(active, ctx, pred.clone(), 4.1, landAt, { color: '#ff54c8' });
      e.shDur = landAt + 0.42;
      e.shAct = { kind: 'judge', windup: w, landAt, fromX: e.pos.x, fromZ: e.pos.z, toX: pred.x, toZ: pred.z, toPos: pred.clone(), r: 4.1, started: false };
      break;
    }
    case 'crush': {
      const w = clamp(1.00 - windCut, 0.84, 1.04);
      const hitPos = new THREE.Vector3(e.pos.x + ux * 2.1, 0, e.pos.z + uz * 2.1);
      shTele(active, ctx, hitPos, 3.05, w, { color: '#ff64b8' });
      e.shDur = w + 0.36;
      e.shAct = { kind: 'crush', pos: hitPos, r: 3.05, hitAt: w };
      e.actor && e.actor.play('1H_Melee_Attack_Chop', { loop: false, speed: 0.70 });
      break;
    }
    case 'flame': {
      const w = clamp(0.95 - windCut, 0.80, 0.98);
      const p2 = new THREE.Vector3(e.pos.x + ux * 4.4, 0, e.pos.z + uz * 4.4);
      clampArenaPos(p2, maxR - 1);
      shTele(active, ctx, p2, 2.35, w, { color: '#ff68dc' });
      e.shDur = w + 0.36;
      e.shAct = { kind: 'flame', dirX: ux, dirZ: uz, hitAt: w };
      break;
    }
    case 'fire': {
      const w = clamp(1.02 - windCut, 0.86, 1.06);
      const targets = [pred.clone()];
      if (ch >= 4 && smart > 0.45) {
        const side = new THREE.Vector3(-uz, 0, ux);
        const t2 = pred.clone().addScaledVector(side, 2.8);
        clampArenaPos(t2, maxR - 1);
        targets.push(t2);
      }
      targets.forEach((tp) => shTele(active, ctx, tp, 2.75, w, { color: '#ff68dc' }));
      e.shDur = w + 0.34;
      e.shAct = { kind: 'fire', targets, r: 2.75, hitAt: w };
      e.actor && e.actor.play('Spellcast_Long', { loop: false, speed: 1.2 });
      break;
    }
    case 'nova': {
      const w = clamp(0.95 - windCut, 0.80, 0.98);
      shTele(active, ctx, e.pos.clone(), 4.15, w, { color: '#78d0ff' });
      e.shDur = w + 0.34;
      e.shAct = { kind: 'nova', r: 4.15, hitAt: w };
      e.actor && e.actor.play('Spellcast_Raise', { loop: false, speed: 1.2 });
      break;
    }
    case 'chain': {
      const w = clamp(0.92 - windCut, 0.78, 0.96);
      shTele(active, ctx, pred.clone(), 2.45, w, { color: '#ff68dc' });
      e.shDur = w + 0.32;
      e.shAct = { kind: 'chain', pos: pred.clone(), r: 2.45, hitAt: w };
      e.actor && e.actor.play('Spellcast_Shoot', { loop: false, speed: 1.2 });
      break;
    }
    case 'vortex': {
      const w = clamp(0.96 - windCut, 0.80, 1.00);
      shTele(active, ctx, pred.clone(), 3.2, w, { color: '#a868ff' });
      e.shDur = w + 0.32;
      e.shAct = { kind: 'vortex', pos: pred.clone(), r: 3.2, hitAt: w };
      e.actor && e.actor.play('Spellcast_Long', { loop: false, speed: 1.2 });
      break;
    }
    case 'storm': {
      const drops = [0.05, 0.90, 1.75].map((warnAt) => ({ warnAt, warned: false, hit: false, pos: null }));
      e.shDur = 3.05;
      e.shAct = { kind: 'storm', drops, nextIdx: 0 };
      e.actor && e.actor.play('Spellcasting', { loop: true, speed: 1.3 });
      break;
    }
    case 'blink': {
      let bx = -ux * 7.5 + e.pos.x;
      let bz = -uz * 7.5 + e.pos.z;
      if (Math.hypot(bx, bz) > maxR - 1.5) {
        const ang = Math.atan2(e.pos.z, e.pos.x) + Math.PI * 0.75;
        bx = Math.cos(ang) * 7.5;
        bz = Math.sin(ang) * 7.5;
      }
      const toPos = new THREE.Vector3(bx, 0, bz);
      clampArenaPos(toPos, maxR - 1.2);
      e.shDur = 0.38;
      e.shAct = { kind: 'blink', toPos, hitAt: 0.16 };
      e.actor && e.actor.play('Spellcast_Shoot', { loop: false, speed: 2.3 });
      break;
    }
    case 'roar': {
      e.shDur = 0.58;
      e.shAct = { kind: 'roar', hitAt: 0.30 };
      e.actor && e.actor.play('Cheer', { loop: false, speed: 1.6 });
      break;
    }
    case 'heal': {
      e.shDur = 0.58;
      e.shAct = { kind: 'heal', hitAt: 0.30 };
      e.actor && e.actor.play('Spellcasting', { loop: true, speed: 1.7 });
      break;
    }
    default: {
      e.shDur = 0.45;
      e.shAct = { kind: 'basic_melee', pos: e.pos.clone(), r: 2.3, hitAt: 0.30 };
      break;
    }
  }
}

function finishShadowWin(active, pl, api) {
  if (active.ended) return;
  active.ended = true;
  active.won = true;
  const hpFrac = pl ? api.clamp(pl.hp / Math.max(1, pl.maxHp), 0, 1) : 1;
  const pct = Math.round(hpFrac * 100);
  const stars = hpFrac >= 0.70 ? 3 : hpFrac >= 0.35 ? 2 : 1;
  active.resultStars = stars;
  active.resultNote = `Lv${active.shadowLv || 1}｜擊倒暗影分身！剩餘血量 ${pct}%（用時 ${api.fmtMMSS(active.elapsed)}）`;
  api.ctx.endGame(true);
}

export function buildDiagramSvg() {
  return `<svg viewBox="0 0 360 118" class="spi-svg" aria-hidden="true">
    <defs>
      <radialGradient id="shBg" cx="50%" cy="55%" r="58%">
        <stop offset="0%" stop-color="#3c1e72"/>
        <stop offset="100%" stop-color="#150d2e"/>
      </radialGradient>
      <radialGradient id="shAura" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#b56cff" stop-opacity="0.72"/>
        <stop offset="100%" stop-color="#4e1a99" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect x="2" y="2" width="356" height="114" rx="14" fill="url(#shBg)" stroke="rgba(196,144,255,.52)" stroke-width="2"/>
    <ellipse cx="180" cy="78" rx="122" ry="24" fill="none" stroke="#8a5cff" stroke-width="2" stroke-dasharray="6 4" opacity="0.65"/>
    <line x1="180" y1="42" x2="180" y2="100" stroke="#c89eff" stroke-width="1.5" stroke-dasharray="4 4" opacity="0.5"/>
    <circle cx="108" cy="72" r="22" fill="#ffd86b" opacity="0.18"/>
    <circle cx="108" cy="52" r="11" fill="#ffe699" stroke="#fff6d0" stroke-width="2"/>
    <path d="M95 81 C95 65 121 65 121 81 Z" fill="#5aa8ff" stroke="#d8f0ff" stroke-width="2"/>
    <line x1="123" y1="70" x2="142" y2="56" stroke="#fff4b8" stroke-width="3.2" stroke-linecap="round"/>
    <text x="108" y="96" text-anchor="middle" fill="#fff3c2" font-size="11.5" font-weight="900">勇者</text>
    <circle cx="252" cy="70" r="28" fill="url(#shAura)"/>
    <circle cx="252" cy="52" r="11" fill="#2c144e" stroke="#b978ff" stroke-width="2.2" opacity="0.9"/>
    <path d="M239 81 C239 65 265 65 265 81 Z" fill="#241042" stroke="#a668ff" stroke-width="2.2" opacity="0.88"/>
    <circle cx="248" cy="51" r="2" fill="#e6b8ff"/>
    <circle cx="256" cy="51" r="2" fill="#e6b8ff"/>
    <line x1="237" y1="70" x2="218" y2="56" stroke="#c878ff" stroke-width="3.2" stroke-linecap="round"/>
    <text x="252" y="96" text-anchor="middle" fill="#e0b8ff" font-size="11.5" font-weight="900">暗影分身</text>
    <circle cx="180" cy="64" r="13" fill="rgba(46,16,84,.85)" stroke="#ff66b8" stroke-width="2"/>
    <text x="180" y="69" text-anchor="middle" fill="#ffe4ff" font-size="12.5" font-weight="900">VS</text>
    <text x="180" y="21" text-anchor="middle" fill="#e9d8ff" font-size="11.5" font-weight="800">🧠 越打越聰明：反應加速・主動閃避與格擋</text>
    <text x="180" y="111" text-anchor="middle" fill="#f0dcff" font-size="11" font-weight="800">看清紫色預警圈快閃開或格擋，保留越高血量星級越高！</text>
  </svg>`;
}

export function buildIntroExtra(active) {
  const curLv = normalizeShadowLv(active ? active.shadowLv : 1);
  const btns = SHADOW_LEVELS.map(
    (x) =>
      `<button type="button" class="spi-lv-btn${x.lv === curLv ? ' on' : ''}" data-sp-lv="${x.lv}" aria-pressed="${x.lv === curLv ? 'true' : 'false'}"><b>${x.label} ${x.name}</b><span>${x.sub}</span><em class="spi-lv-rw${x.bonus > 0 ? '' : ' base'}">${x.bonusTxt}</em></button>`
  ).join('');
  return `<div class="spi-lv-pick" role="group" aria-label="選擇暗影分身等級"><div class="spi-lv-label">⚔️ 選擇挑戰等級</div><div class="spi-lv-btns">${btns}</div><div class="spi-lv-note">今天第一次結算才有獎勵</div></div>`;
}

export function buildIntroGuide() {
  return {
    win: `在 <b>${TIME_LIMIT} 秒</b>內擊倒暗影分身！剩餘血量 <b>≥70%</b> 拿 3 星、<b>≥35%</b> 拿 2 星、通關即 1 星！`,
    lose: '血量歸零，或在時間結束前還沒擊倒暗影分身就算失敗。',
    tip: '暗影分身會用你的招式、越打越快又會 <b>主動閃避</b>！看到 <b>紫色預警圈</b> 記得先閃開或格擋再反擊！',
  };
}
