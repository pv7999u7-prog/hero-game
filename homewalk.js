// 星光勇者 · BETA 營地家園散步模式「🚶 逛家園」
// 純裝飾與互動體驗：不給經驗、金幣、強化石或任何戰鬥數值
import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const OBSTACLE_R = {
  tent: 2.05,
  campfire: 1.35,
  crystal: 1.55,
  statue: 1.65,
  rack: 1.25,
  petbed: 1.05,
  garden: 1.30,
  light: 0.90,
  flag: 0.85,
};

const TRAIN_POS = [3.1, 6.8];   // 訓練場木樁的位置（home3d.js 也用同一組座標）
const INTERACT_R = {
  tent: 4.15,
  campfire: 3.35,
  crystal: 3.65,
  statue: 3.65,
  rack: 3.35,
  petbed: 3.25,
  garden: 3.20,
  light: 3.05,
};

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function fmtMMSS(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

function makeHeartTex() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = '#ff6b9d';
  g.strokeStyle = '#ffffff';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(32, 54);
  g.bezierCurveTo(6, 36, 8, 12, 22, 12);
  g.bezierCurveTo(28, 12, 32, 18, 32, 22);
  g.bezierCurveTo(32, 18, 36, 12, 42, 12);
  g.bezierCurveTo(56, 12, 58, 36, 32, 54);
  g.closePath();
  g.fill();
  g.stroke();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeZzzTex() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  g.font = '900 34px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.strokeStyle = '#2b1e5c';
  g.lineWidth = 6;
  g.strokeText('Zzz', 32, 34);
  g.fillStyle = '#c8f0ff';
  g.fillText('Zzz', 32, 34);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHomeWalkManager(ctx) {
  let active = false;
  let sitting = false;
  let resting = false;
  let restTimer = null;
  let petMode = 'follow'; // 'follow' | 'bed'
  let petBedAnim = 'sleep'; // 'sleep' | 'roll'
  let petSleepFxCd = 0;
  let petHappyT = 0;
  let elapsed = 0;
  let camZoomLerp = 0; // 0 = 正常散步鏡頭, 1 = 營火烤火拉近鏡頭
  let nearbyKey = '';
  let modalOpen = false;

  // 晃動動畫與愛心粒子
  const wobbles = new Map(); // slotId -> { t, dur, baseRotZ, baseScale }
  const fxList = [];
  let heartTex = null;
  let zzzTex = null;

  // 搖桿狀態（與戰鬥同樣的左半邊拖曳手感）
  let joyId = null;
  const joyOrigin = { x: 0, y: 0 };
  const joyVec = { mx: 0, mz: 0 };
  const camTarget = new THREE.Vector3();
  const camWant = new THREE.Vector3();

  // 空手待機／走路動畫（優先使用 KayKit Unarmed_Idle / Walking_A）
  const unarmedIdleAnim = (pl) => (pl && pl.a && pl.a.clips && pl.a.clips.Unarmed_Idle) ? 'Unarmed_Idle' : pl.c.anim.idle;
  const unarmedWalkAnim = (pl) => (pl && pl.a && pl.a.clips && pl.a.clips.Walking_A) ? 'Walking_A' : pl.c.anim.run;

  // DOM 參照（懶建立於 #camp2-ui）
  let uiRoot = null;
  let timerEl = null;
  let actBarEl = null;
  let modalEl = null;
  let fadeEl = null;
  let joyEl = null;
  let knobEl = null;

  function ensureUI() {
    if (uiRoot) return;
    const host = document.getElementById('camp2-ui') || document.getElementById('camp');
    if (!host) return;

    uiRoot = document.createElement('div');
    uiRoot.id = 'hw-ui';
    uiRoot.className = 'hidden';
    uiRoot.innerHTML = `
      <div id="hw-topbar">
        <div class="hw-tl">
          <div id="hw-timer">⏱️ 營地時間 5:00</div>
          <div id="hw-hint">👆 左半邊搖桿散步・靠近擺設可互動</div>
        </div>
        <button id="hw-back">🏠 回大廳</button>
      </div>
      <div id="hw-joy"><div id="hw-knob"></div></div>
      <div id="hw-act-bar" class="hidden"></div>
      <div id="hw-modal" class="hidden">
        <div class="hw-modal-card c2-ornate">
          <div id="hw-modal-hd"></div>
          <div id="hw-modal-bd"></div>
        </div>
      </div>
      <div id="hw-fade" class="hidden"><div class="hw-fade-txt">⛺ 進帳篷休息一下… 💤</div></div>
    `;
    host.appendChild(uiRoot);

    timerEl = uiRoot.querySelector('#hw-timer');
    actBarEl = uiRoot.querySelector('#hw-act-bar');
    modalEl = uiRoot.querySelector('#hw-modal');
    fadeEl = uiRoot.querySelector('#hw-fade');
    joyEl = uiRoot.querySelector('#hw-joy');
    knobEl = uiRoot.querySelector('#hw-knob');

    uiRoot.querySelector('#hw-back').addEventListener('click', () => exit());
    actBarEl.addEventListener('click', (ev) => {
      const btn = ev.target.closest('button[data-hw-act]');
      if (!btn) return;
      triggerAction(btn.dataset.hwAct, btn.dataset.hwSlot || '');
    });
    modalEl.addEventListener('click', (ev) => {
      if (ev.target === modalEl || ev.target.closest('[data-hw-close]')) {
        closeModal();
        return;
      }
      if (ev.target.closest('[data-hw-open-gear]')) {
        closeModal();
        exit({ openGear: true });
        return;
      }
      if (ev.target.closest('[data-hw-open-shelf]')) {
        closeModal();
        exit({ openShelf: true });
      }
    });

    // 左半邊觸控搖桿（與戰鬥一致）
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerEnd);
    window.addEventListener('pointercancel', onPointerEnd);
  }

  function onPointerDown(ev) {
    if (!active || resting || modalOpen) return;
    if (ev.target.closest('button') || ev.target.closest('#hw-modal')) return;
    if (ev.clientX > window.innerWidth * 0.58 || joyId !== null) return;
    joyId = ev.pointerId;
    joyOrigin.x = ev.clientX;
    joyOrigin.y = ev.clientY;
    if (joyEl) {
      joyEl.style.left = ev.clientX + 'px';
      joyEl.style.top = ev.clientY + 'px';
      joyEl.style.display = 'block';
    }
  }
  function onPointerMove(ev) {
    if (ev.pointerId !== joyId) return;
    let dx = ev.clientX - joyOrigin.x;
    let dy = ev.clientY - joyOrigin.y;
    const L = Math.hypot(dx, dy);
    const R = Math.max(36, (joyEl ? joyEl.offsetWidth : 108) * 0.42);
    if (L > R) { dx *= R / L; dy *= R / L; }
    if (knobEl) knobEl.style.transform = `translate(${dx}px,${dy}px)`;
    joyVec.mx = dx / R;
    joyVec.mz = dy / R;
  }
  function onPointerEnd(ev) {
    if (ev.pointerId !== joyId) return;
    resetJoy();
  }
  function resetJoy() {
    joyId = null;
    joyVec.mx = 0;
    joyVec.mz = 0;
    if (joyEl) joyEl.style.display = 'none';
    if (knobEl) knobEl.style.transform = '';
  }

  function spawnFloatSprite(tex, pos, vy = 1.15, life = 1.05, scale = 0.56) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, transparent: true, opacity: 0.96, depthWrite: false,
    }));
    sp.position.copy(pos);
    sp.scale.set(scale, scale, 1);
    ctx.scene.add(sp);
    fxList.push({
      obj: sp, t: 0, life,
      vx: (Math.random() - 0.5) * 0.55,
      vy,
      vz: (Math.random() - 0.5) * 0.55,
      s0: scale,
    });
  }

  function clearFx() {
    for (const f of fxList) {
      ctx.scene.remove(f.obj);
      if (f.obj.material) f.obj.material.dispose();
    }
    fxList.length = 0;
    // 復原所有晃動中的擺設變形
    const hw = ctx.getHomeWorld();
    if (hw && hw.getSlotGroup) {
      for (const [sid, w] of wobbles.entries()) {
        const g = hw.getSlotGroup(sid);
        if (g) {
          g.rotation.z = w.baseRotZ;
          g.scale.copy(w.baseScale);
        }
      }
    }
    wobbles.clear();
  }

  function startWobble(slotId, dur = 1.05) {
    const hw = ctx.getHomeWorld();
    const g = hw && hw.getSlotGroup ? hw.getSlotGroup(slotId) : null;
    if (!g) return;
    const prev = wobbles.get(slotId);
    wobbles.set(slotId, {
      t: 0,
      dur,
      baseRotZ: prev ? prev.baseRotZ : g.rotation.z,
      baseScale: prev ? prev.baseScale.clone() : g.scale.clone(),
    });
  }

  function openModal(titleHtml, bodyHtml) {
    ensureUI();
    if (!modalEl) return;
    resetJoy();
    modalEl.querySelector('#hw-modal-hd').innerHTML = `
      <span class="hw-m-title">${titleHtml}</span>
      <button class="c2-x bigx" data-hw-close="1" title="關閉">✕</button>`;
    modalEl.querySelector('#hw-modal-bd').innerHTML = bodyHtml;
    modalEl.classList.remove('hidden');
    modalOpen = true;
  }
  function closeModal() {
    if (!modalEl) return;
    modalEl.classList.add('hidden');
    modalOpen = false;
  }

  // ---------- 各擺設互動內容 ----------

  function showBossStatueInfo() {
    const sv = ctx.getSv();
    const P = ctx.P;
    const displayed = P.getHomeStatueDisplay(sv);
    const list = displayed.length
      ? displayed.map(id => P.HOME_BOSS_STATUES.find(b => b.id === id)).filter(Boolean)
      : P.HOME_BOSS_STATUES.slice(0, 3);
    const cards = list.map(b => {
      const unlocked = P.isBossStatueUnlocked(sv, b.id);
      const rec = sv && sv.stageBest ? sv.stageBest[String(b.stage)] : null;
      const firstDate = unlocked && rec && rec.firstDate ? rec.firstDate : '—';
      const bestTime = unlocked && rec && rec.time ? P.formatRatingTime(rec.time) : '—';
      const grade = unlocked && rec && rec.grade ? rec.grade : '—';
      return `<div class="hw-info-card ${unlocked ? '' : 'locked'}">
        <div class="hw-ic-badge" style="--bc:${b.color}">${unlocked ? b.icon : '?'}</div>
        <div class="hw-ic-main">
          <b>${esc(b.name)}</b> <span class="hw-tag">第 ${b.stage} 關</span>
          <div class="hw-kv"><span>首次打倒日期</span><b>${esc(firstDate)}</b></div>
          <div class="hw-kv"><span>最快通關時間</span><b>${esc(bestTime)}</b></div>
          <div class="hw-kv"><span>最佳評價</span><b>${esc(grade)}</b></div>
        </div>
      </div>`;
    }).join('');
    openModal(
      '🗿 Boss 雕像台紀錄',
      `<div class="hw-info-list">${cards}</div>
       <div class="hw-modal-foot">
         <button class="mini alt" data-hw-open-shelf="1">🏛️ 查看全部 9 座雕像架</button>
         <button class="mini gray" data-hw-close="1">關閉</button>
       </div>`
    );
    ctx.AU.sfx('click');
  }

  function showTrophyRackInfo() {
    const sv = ctx.getSv();
    const P = ctx.P;
    const allAchv = P.getAchvListState(sv);
    const unlocked = allAchv.filter(a => a.unlocked);
    const sPlus = P.countSPlus ? P.countSPlus(sv) : 0;
    const st = sv.achvStats || {};

    // 找出最快通關紀錄
    let bestBossTxt = '—';
    let bestSec = Infinity;
    for (const b of P.HOME_BOSS_STATUES) {
      const rec = sv.stageBest && sv.stageBest[String(b.stage)];
      if (rec && rec.time && rec.time < bestSec) {
        bestSec = rec.time;
        bestBossTxt = `${b.name}（${P.formatRatingTime(rec.time)}）`;
      }
    }

    const summaryHtml = `<div class="hw-stat-grid">
      <div><span>最高通關</span><b>第 ${sv.cleared || 0} / ${P.STAGES} 關</b></div>
      <div><span>無盡最高</span><b>${sv.bestWave || 0} 波</b></div>
      <div><span>S+ 評價</span><b>${sPlus} 關</b></div>
      <div><span>完美格擋/閃避</span><b>${(st.perfectBlock || 0) + (st.perfectDodge || 0)} 次</b></div>
      <div class="wide"><span>最快 Boss 紀錄</span><b>${esc(bestBossTxt)}</b></div>
    </div>`;

    const achvHtml = unlocked.length
      ? unlocked.map(a => `<span class="hw-achv-chip">${a.icon} ${esc(a.name)}</span>`).join('')
      : '<div class="hw-empty">尚未解鎖成就，繼續冒險收集榮耀徽章吧！</div>';

    openModal(
      `🏆 獎盃架（成就 ${unlocked.length}/${allAchv.length}）`,
      `${summaryHtml}
       <div class="hw-sec-hd">✨ 已獲得成就</div>
       <div class="hw-achv-wrap">${achvHtml}</div>
       <div class="hw-modal-foot"><button class="mini gray" data-hw-close="1">關閉</button></div>`
    );
    ctx.AU.sfx('click');
  }

  function showWeaponRackInfo() {
    const sv = ctx.getSv();
    const P = ctx.P;
    const isK = sv.cls === 'knight';
    const slots = [
      { key: 'weapon', label: isK ? '目前武器' : '目前法杖', ic: isK ? '⚔️' : '🪄' },
      { key: 'off',    label: isK ? '目前盾牌' : '目前副手', ic: isK ? '🛡️' : '📘' },
    ];
    const cards = slots.map(({ key, label, ic }) => {
      const it = sv.equip && sv.equip[key];
      if (!it) {
        return `<div class="hw-info-card locked">
          <div class="hw-ic-badge">${ic}</div>
          <div class="hw-ic-main"><b>${label}</b><div class="hw-empty">尚未裝備</div></div>
        </div>`;
      }
      const statStr = Object.entries(P.itemStats(it, sv.cls))
        .map(([k, v]) => `${P.statLabel[k]} +${v}`).join('・');
      return `<div class="hw-info-card">
        <div class="hw-ic-badge">${ic}</div>
        <div class="hw-ic-main">
          <span class="c2-rar ${P.RARITY_CLS[it.rarity]}">${P.RARITY_NAME[it.rarity]}</span>
          <b>${esc(P.itemName(it, sv.cls))}</b>${it.plus ? ` <em class="hw-plus">+${it.plus}</em>` : ''}
          <div class="hw-kv"><span>${label}</span><b>${esc(statStr || '—')}</b></div>
        </div>
      </div>`;
    }).join('');
    openModal(
      '⚔️ 武器架',
      `<div class="hw-info-list">${cards}</div>
       <div class="hw-modal-foot">
         <button class="mini alt" data-hw-open-gear="1">⚔️ 打開換裝</button>
         <button class="mini gray" data-hw-close="1">關閉</button>
       </div>`
    );
    ctx.AU.sfx('click');
  }

  function triggerAction(act, slotId) {
    if (!active || resting) return;
    const pl = ctx.getPlayer();
    const P = ctx.P;
    const slot = slotId ? P.HOME_SLOT_MAP[slotId] : null;

    if (act === 'train') {
      ctx.startTraining();
    } else if (act === 'statue') {
      showBossStatueInfo();
    } else if (act === 'trophy') {
      showTrophyRackInfo();
    } else if (act === 'weapon') {
      showWeaponRackInfo();
    } else if (act === 'petbed_go') {
      const pet = ctx.getPet();
      if (!pet) {
        ctx.toast('🐾 還沒領養寵物，打倒第 1 章 Boss 就會有小夥伴來住喔！');
        startWobble('petbed', 0.7);
        ctx.AU.sfx('rustle');
        return;
      }
      petMode = 'bed';
      petBedAnim = Math.random() < 0.5 ? 'sleep' : 'roll';
      petSleepFxCd = 0.25;
      ctx.AU.sfx('petHappy');
      ctx.toast(petBedAnim === 'sleep' ? '💤 寵物跑去窩裡安心睡覺了！' : '🐾 寵物在窩裡開心打滾！');
      nearbyKey = '';
      refreshActionBar();
    } else if (act === 'petbed_pet') {
      const pet = ctx.getPet();
      if (!pet) return;
      petHappyT = 1.4;
      if (!heartTex) heartTex = makeHeartTex();
      for (let i = 0; i < 5; i++) {
        spawnFloatSprite(
          heartTex,
          new THREE.Vector3(pet.pos.x + (Math.random() - 0.5) * 0.8, 1.05 + i * 0.14, pet.pos.z + (Math.random() - 0.5) * 0.8),
          1.1 + i * 0.1,
          1.05 + i * 0.08,
          0.54
        );
      }
      ctx.burst(new THREE.Vector3(pet.pos.x, 1.0, pet.pos.z), '#ff9ac2', 12, 3.8);
      ctx.AU.sfx('petHappy');
      ctx.toast('💕 摸摸寵物，冒出好多愛心！');
    } else if (act === 'petbed_call') {
      petMode = 'follow';
      ctx.AU.sfx('click');
      ctx.toast('🐾 寵物回到你身邊了！');
      nearbyKey = '';
      refreshActionBar();
    } else if (act === 'campfire') {
      if (!pl || !slot) return;
      if (sitting) {
        standUp();
      } else {
        sitting = true;
        resetJoy();
        // 站到營火面向處坐下烤火
        const fx = slot.pos[0], fz = slot.pos[2];
        const dx = pl.pos.x - fx, dz = pl.pos.z - fz;
        const d = Math.hypot(dx, dz) || 1;
        const nx = fx + (dx / d) * 1.95;
        const nz = fz + (dz / d) * 1.95;
        pl.pos.set(nx, 0, nz);
        pl.facing = Math.atan2(fx - nx, fz - nz);
        pl.a.root.position.set(nx, -0.26, nz);
        pl.a.root.rotation.y = pl.facing;
        pl.state = 'idle';
        pl.a.play(unarmedIdleAnim(pl));
        ctx.ring(new THREE.Vector3(fx, 0.05, fz), '#ffb84d', 2.4, 0.6);
        ctx.AU.sfx('click');
        ctx.toast('🔥 坐下烤烤火，好溫暖…');
        nearbyKey = '';
        refreshActionBar();
      }
    } else if (act === 'tent') {
      if (!fadeEl) return;
      resting = true;
      resetJoy();
      closeModal();
      if (pl && slot) {
        pl.facing = Math.atan2(slot.pos[0] - pl.pos.x, slot.pos[2] - pl.pos.z);
        pl.a.root.rotation.y = pl.facing;
      }
      ctx.AU.sfx('cast_heal');
      fadeEl.classList.remove('hidden');
      void fadeEl.offsetWidth;
      fadeEl.classList.add('on');
      restTimer = setTimeout(() => {
        restTimer = null;
        resting = false;
        exit({ fromRest: true });
        if (fadeEl) {
          fadeEl.classList.remove('on');
          setTimeout(() => { if (fadeEl) fadeEl.classList.add('hidden'); }, 420);
        }
        ctx.toast('⛺ 休息好了，精神滿滿回到大廳！');
      }, 850);
    } else if (act === 'crystal') {
      if (!slot) return;
      const p = new THREE.Vector3(slot.pos[0], 1.8, slot.pos[2]);
      ctx.AU.sfx('crystalChime');
      ctx.ring(new THREE.Vector3(slot.pos[0], 0.1, slot.pos[2]), '#8cf2ff', 4.6, 0.75);
      ctx.ring(new THREE.Vector3(slot.pos[0], 0.15, slot.pos[2]), '#ffe888', 3.2, 0.6);
      ctx.burst(p, '#9ef4ff', 24, 5.5, 1.3);
      ctx.burst(p, '#fff2a6', 14, 4.2, 1.1);
      ctx.lightFlash(p, '#8cf2ff', 48, 0.7);
      startWobble('crystal', 0.95);
      ctx.toast('💎 大水晶發出清澈星光與旋律！');
    } else if (act === 'garden' || act === 'light') {
      if (!slot) return;
      const col = act === 'garden' ? '#ff9ec8' : '#ffe478';
      const p = new THREE.Vector3(slot.pos[0], act === 'garden' ? 0.9 : 2.0, slot.pos[2]);
      startWobble(act, 1.05);
      ctx.AU.sfx('rustle');
      ctx.burst(p, col, 16, 4.0, 1.1);
      ctx.ring(new THREE.Vector3(slot.pos[0], 0.08, slot.pos[2]), col, 2.5, 0.5);
      ctx.lightFlash(p, col, 32, 0.5);
      ctx.toast(act === 'garden' ? '🌷 花圃輕輕晃動，閃出點點微光！' : '🏮 燈飾搖曳發亮，好溫馨！');
    }
  }

  function standUp() {
    if (!sitting) return;
    sitting = false;
    const pl = ctx.getPlayer();
    if (pl) pl.a.root.position.y = 0;
    nearbyKey = '';
    refreshActionBar();
  }

  function computeNearbyActions() {
    const pl = ctx.getPlayer();
    if (!pl || !active || resting) return [];
    if (sitting) {
      return [{ act: 'campfire', slot: 'campfire', label: '🧍 站起來' }];
    }
    const P = ctx.P;
    const hits = [];
    for (const s of P.HOME_SLOTS) {
      const r = INTERACT_R[s.id];
      if (!r) continue;
      const d = Math.hypot(pl.pos.x - s.pos[0], pl.pos.z - s.pos[2]);
      if (d <= r) hits.push({ id: s.id, d });
    }
    hits.sort((a, b) => a.d - b.d);
    if (Math.hypot(pl.pos.x - TRAIN_POS[0], pl.pos.z - TRAIN_POS[1]) < 2.7) return [{ act: 'train', slot: '', label: '🥋 進入訓練場' }];
    const out = [];
    const top = hits.slice(0, 2);
    for (const h of top) {
      if (h.id === 'statue') {
        out.push({ act: 'statue', slot: 'statue', label: '🗿 Boss 雕像紀錄' });
      } else if (h.id === 'rack') {
        out.push({ act: 'trophy', slot: 'rack', label: '🏆 獎盃架' });
        out.push({ act: 'weapon', slot: 'rack', label: '⚔️ 武器架' });
      } else if (h.id === 'petbed') {
        if (petMode === 'bed' && ctx.getPet()) {
          out.push({ act: 'petbed_pet', slot: 'petbed', label: '💕 摸摸寵物' });
          out.push({ act: 'petbed_call', slot: 'petbed', label: '🐾 叫回身邊' });
        } else {
          out.push({ act: 'petbed_go', slot: 'petbed', label: '🐾 寵物窩互動' });
        }
      } else if (h.id === 'campfire') {
        out.push({ act: 'campfire', slot: 'campfire', label: '🔥 坐下烤火' });
      } else if (h.id === 'tent') {
        out.push({ act: 'tent', slot: 'tent', label: '⛺ 進帳篷休息' });
      } else if (h.id === 'crystal') {
        out.push({ act: 'crystal', slot: 'crystal', label: '💎 觸碰大水晶' });
      } else if (h.id === 'garden') {
        out.push({ act: 'garden', slot: 'garden', label: '🌷 碰一下花圃' });
      } else if (h.id === 'light') {
        out.push({ act: 'light', slot: 'light', label: '🏮 碰一下燈飾' });
      }
      // 若第一個就是雙按鈕的擺設，就不再塞滿畫面
      if (out.length >= 2) break;
    }
    return out;
  }

  function refreshActionBar() {
    if (!actBarEl) return;
    const acts = computeNearbyActions();
    const key = acts.map(a => a.act + ':' + a.label).join('|');
    if (key === nearbyKey) return;
    nearbyKey = key;
    if (!acts.length) {
      actBarEl.classList.add('hidden');
      actBarEl.innerHTML = '';
      return;
    }
    actBarEl.innerHTML = acts.map(a =>
      `<button class="hw-act-btn" data-hw-act="${a.act}" data-hw-slot="${a.slot}">${a.label}</button>`
    ).join('');
    actBarEl.classList.remove('hidden');
  }

  function resolveCollisions(pos) {
    const hw = ctx.getHomeWorld();
    const islandR = (hw && hw.islandRadius) ? hw.islandRadius : 9.4;
    const maxR = islandR - 1.15;
    const plR = 0.45;
    const P = ctx.P;
    for (const s of P.HOME_SLOTS) {
      const obsR = OBSTACLE_R[s.id];
      if (!obsR) continue;
      const dx = pos.x - s.pos[0];
      const dz = pos.z - s.pos[2];
      const d = Math.hypot(dx, dz);
      const minD = obsR + plR;
      if (d < minD) {
        if (d < 0.001) {
          pos.x = s.pos[0];
          pos.z = s.pos[2] + minD;
        } else {
          pos.x = s.pos[0] + (dx / d) * minD;
          pos.z = s.pos[2] + (dz / d) * minD;
        }
      }
    }
    {   // 訓練場木樁
      const dx = pos.x - TRAIN_POS[0], dz = pos.z - TRAIN_POS[1], d = Math.hypot(dx, dz);
      if (d < 1.2 && d > 0.001) { pos.x = TRAIN_POS[0] + dx / d * 1.2; pos.z = TRAIN_POS[1] + dz / d * 1.2; }
    }
    // 固定景觀小樹 [-2.9, -7.2]
    {
      const dx = pos.x - (-2.9), dz = pos.z - (-7.2), d = Math.hypot(dx, dz), minD = 1.35;
      if (d < minD && d > 0.001) {
        pos.x = -2.9 + (dx / d) * minD;
        pos.z = -7.2 + (dz / d) * minD;
      }
    }
    const r = Math.hypot(pos.x, pos.z);
    if (r > maxR) {
      pos.x *= maxR / r;
      pos.z *= maxR / r;
    }
  }

  function enter() {
    if (!ctx.isBeta() || ctx.getState() !== 'camp') return false;
    const sv = ctx.getSv();
    if (!sv) return false;
    const cl = ctx.getCampLeft();
    if (cl <= 0) {
      ctx.toast('⏰ 今天的營地 5 分鐘時間用完了，明天再來逛家園！');
      return false;
    }
    ensureUI();
    active = true;
    sitting = false;
    resting = false;
    petMode = 'follow';
    elapsed = 0;
    camZoomLerp = 0;
    nearbyKey = '';
    modalOpen = false;
    resetJoy();
    closeModal();
    if (fadeEl) fadeEl.classList.add('hidden');
    if (ctx.onEnter) ctx.onEnter();

    const hw = ctx.getHomeWorld();
    if (hw && hw.setLobbyView) hw.setLobbyView(false);
    const pl = ctx.getPlayer();
    if (pl) {
      if (pl.a.setWeaponsVisible) pl.a.setWeaponsVisible(false);
      pl.pos.set(0, 0, 0.8);
      pl.facing = 0;
      pl.a.root.position.set(0, 0, 0.8);
      pl.a.root.rotation.y = 0;
      pl.state = 'idle';
      pl.a.play(unarmedIdleAnim(pl));
    }
    const campEl = document.getElementById('camp');
    if (campEl) campEl.classList.add('home-walking');
    if (uiRoot) uiRoot.classList.remove('hidden');
    onTimerTick(cl);
    refreshActionBar();
    return true;
  }

  function exit(opts = {}) {
    if (!active) return;
    if (restTimer) { clearTimeout(restTimer); restTimer = null; }
    active = false;
    sitting = false;
    resting = false;
    petMode = 'follow';
    resetJoy();
    closeModal();
    clearFx();
    if (!opts.fromRest && fadeEl) {
      fadeEl.classList.remove('on');
      fadeEl.classList.add('hidden');
    }
    const campEl = document.getElementById('camp');
    if (campEl) campEl.classList.remove('home-walking');
    if (uiRoot) uiRoot.classList.add('hidden');
    if (actBarEl) { actBarEl.classList.add('hidden'); actBarEl.innerHTML = ''; }
    const pl = ctx.getPlayer();
    if (pl) {
      if (pl.a.setWeaponsVisible) pl.a.setWeaponsVisible(true);
      pl.pos.set(0, 0, 0);
      pl.facing = 0;
      pl.a.root.position.set(0, 0, 0);
      pl.a.root.rotation.y = 0;
      pl.state = 'idle';
      pl.a.play(pl.c.anim.idle);
    }
    const hw = ctx.getHomeWorld();
    if (hw && hw.setLobbyView) hw.setLobbyView(true);
    if (ctx.onExit) ctx.onExit(opts);
  }

  function onTimerTick(campLeftSec) {
    if (!active) return;
    if (timerEl) {
      timerEl.textContent = `⏱️ 營地時間 ${fmtMMSS(campLeftSec)}`;
      timerEl.classList.toggle('warn', campLeftSec < 60);
    }
    if (campLeftSec <= 0) {
      ctx.toast('⏰ 營地時間到了，自動回到大廳！');
      exit({ timeout: true });
    }
  }

  function update(simDt, rawDt) {
    if (!active) return;
    const dt = Math.min(rawDt || simDt || 0.016, 0.05);
    elapsed += dt;

    // 檢查營地時間是否到期
    const cl = ctx.getCampLeft();
    if (cl <= 0) {
      onTimerTick(0);
      return;
    }

    const pl = ctx.getPlayer();
    if (pl && !resting && !modalOpen) {
      // 合併搖桿與鍵盤 WASD / 方向鍵輸入
      const kb = ctx.getInput ? ctx.getInput() : { mx: 0, mz: 0 };
      const mx = Math.abs(joyVec.mx) > 0.05 ? joyVec.mx : (kb.mx || 0);
      const mz = Math.abs(joyVec.mz) > 0.05 ? joyVec.mz : (kb.mz || 0);
      const mLen = Math.hypot(mx, mz);

      if (sitting && mLen > 0.35) {
        standUp();
      }
      if (!sitting) {
        if (mLen > 0.12) {
          const nx = mx / mLen, nz = mz / mLen;
          const sp = 5.6 * Math.min(1, mLen);
          pl.pos.x += nx * sp * dt;
          pl.pos.z += nz * sp * dt;
          resolveCollisions(pl.pos);
          pl.facing = Math.atan2(nx, nz);
          if (pl.state !== 'run') {
            pl.state = 'run';
            pl.a.play(unarmedWalkAnim(pl), { speed: 1.25 });
          }
        } else if (pl.state !== 'idle') {
          pl.state = 'idle';
          pl.a.play(unarmedIdleAnim(pl));
        }
        pl.a.root.position.set(pl.pos.x, 0, pl.pos.z);
      }
      const cur = pl.a.root.rotation.y;
      let diff = pl.facing - cur;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      pl.a.root.rotation.y = cur + diff * Math.min(1, dt * 16);
    }

    // 擺設晃動動畫更新
    const hw = ctx.getHomeWorld();
    if (hw && hw.getSlotGroup && wobbles.size) {
      for (const [sid, w] of [...wobbles.entries()]) {
        w.t += dt;
        const g = hw.getSlotGroup(sid);
        if (!g || w.t >= w.dur) {
          if (g) { g.rotation.z = w.baseRotZ; g.scale.copy(w.baseScale); }
          wobbles.delete(sid);
        } else {
          const decay = 1 - w.t / w.dur;
          g.rotation.z = w.baseRotZ + Math.sin(w.t * 24) * 0.14 * decay;
          const sc = 1 + Math.sin(w.t * 16) * 0.08 * decay;
          g.scale.set(w.baseScale.x * sc, w.baseScale.y * sc, w.baseScale.z * sc);
        }
      }
    }

    // 浮動粒子（愛心／Zzz）
    for (let i = fxList.length - 1; i >= 0; i--) {
      const f = fxList[i];
      f.t += dt;
      const k = f.t / f.life;
      f.obj.position.x += f.vx * dt;
      f.obj.position.y += f.vy * dt;
      f.obj.position.z += f.vz * dt;
      const sc = f.s0 * (1 + k * 0.3);
      f.obj.scale.set(sc, sc, 1);
      f.obj.material.opacity = Math.max(0, 1 - k * k);
      if (k >= 1) {
        ctx.scene.remove(f.obj);
        if (f.obj.material) f.obj.material.dispose();
        fxList.splice(i, 1);
      }
    }

    // 鏡頭跟隨（烤火時平滑拉近）
    if (pl) {
      const wantZoom = sitting ? 1 : 0;
      camZoomLerp += (wantZoom - camZoomLerp) * Math.min(1, dt * 2.2);
      const cf = ctx.P.HOME_SLOT_MAP.campfire;
      const focusX = pl.pos.x + (sitting && cf ? (cf.pos[0] - pl.pos.x) * 0.35 : 0);
      const focusZ = pl.pos.z + (sitting && cf ? (cf.pos[2] - pl.pos.z) * 0.35 : 0);
      const camH = 8.4 - camZoomLerp * 4.0;
      const camZ = 10.6 - camZoomLerp * 4.8;
      camTarget.set(focusX, 1.0 - camZoomLerp * 0.25, focusZ);
      camWant.set(focusX, camH, focusZ + camZ);
      ctx.camera.position.lerp(camWant, 1 - Math.pow(0.002, dt));
      ctx.camera.lookAt(camTarget);
    }

    refreshActionBar();
  }

  function updatePet(pt, dt) {
    if (!active || !pt) return false;
    const pl = ctx.getPlayer();
    if (!pl) return false;
    pt.t += dt;
    if (petHappyT > 0) petHappyT = Math.max(0, petHappyT - dt);

    let moving = false;
    if (petMode === 'bed') {
      const bed = ctx.P.HOME_SLOT_MAP.petbed;
      const tx = bed ? bed.pos[0] : 6.8;
      const tz = bed ? bed.pos[2] : -0.3;
      const dx = tx - pt.pos.x, dz = tz - pt.pos.z, d = Math.hypot(dx, dz);
      if (d > 0.35) {
        const spd = Math.max(5.5, d * 3.5) * dt;
        pt.pos.x += (dx / d) * Math.min(d, spd);
        pt.pos.z += (dz / d) * Math.min(d, spd);
        pt.body.rotation.y = Math.atan2(dx, dz);
        pt.body.position.y = pt.fly ? 1.15 : (pt.p3d ? 0 : Math.abs(Math.sin(pt.t * 11)) * 0.22);
        moving = true;
      } else {
        if (petHappyT > 0) {
          pt.body.position.y = (pt.fly ? 0.85 : 0.15) + Math.abs(Math.sin(pt.t * 14)) * 0.32;
          pt.body.rotation.y += dt * 7.5;
        } else if (petBedAnim === 'roll') {
          pt.body.position.y = pt.fly ? 0.65 + Math.sin(pt.t * 4) * 0.12 : 0.25;
          pt.body.rotation.y += dt * 2.2;
        } else {
          pt.body.position.y = pt.fly ? 0.55 + Math.sin(pt.t * 2) * 0.06 : 0.08;
          pt.body.rotation.y = -0.6;
          petSleepFxCd -= dt;
          if (petSleepFxCd <= 0) {
            petSleepFxCd = 1.5;
            if (!zzzTex) zzzTex = makeZzzTex();
            spawnFloatSprite(zzzTex, new THREE.Vector3(pt.pos.x, 1.15, pt.pos.z), 0.72, 1.35, 0.56);
          }
        }
      }
    } else {
      // 跟在主角身邊散步
      const sideAng = pl.facing - Math.PI * 0.72;
      const tx = pl.pos.x + Math.sin(sideAng) * 1.45;
      const tz = pl.pos.z + Math.cos(sideAng) * 1.45;
      const dx = tx - pt.pos.x, dz = tz - pt.pos.z, d = Math.hypot(dx, dz);
      if (d > 0.35) {
        const spd = Math.max(5.8, d * 4.0) * dt;
        pt.pos.x += (dx / d) * Math.min(d, spd);
        pt.pos.z += (dz / d) * Math.min(d, spd);
        pt.body.rotation.y = Math.atan2(dx, dz);
        pt.body.position.y = pt.fly ? (1.35 + Math.sin(pt.t * 4) * 0.14) : (pt.p3d ? 0 : Math.abs(Math.sin(pt.t * 11)) * 0.2);
        moving = true;
      } else {
        pt.body.position.y = pt.fly ? (1.35 + Math.sin(pt.t * 3.2) * 0.14) : (pt.p3d ? 0 : Math.abs(Math.sin(pt.t * 4)) * 0.06);
        pt.body.rotation.y = pl.facing;
      }
    }
    pt._moving = moving;
    if (pt.p3d) pt.p3d.update(pt.t, dt, moving ? 'move' : 'idle', 0);
    return true;
  }

  return {
    enter,
    exit,
    update,
    updatePet,
    onTimerTick,
    triggerAction,
    closeModal,
    isActive: () => active,
    isSitting: () => sitting,
    isModalOpen: () => modalOpen,
    getPetMode: () => petMode,
    getNearbyActions: () => computeNearbyActions(),
    // 測試輔助：直接移動到指定擺設旁（仍通過碰撞與邊界檢查）
    walkNearSlot(slotId) {
      if (!active) return false;
      const pl = ctx.getPlayer();
      const s = ctx.P.HOME_SLOT_MAP[slotId];
      if (!pl || !s) return false;
      if (sitting) standUp();
      const d0 = Math.hypot(s.pos[0], s.pos[2]) || 1;
      const pull = (OBSTACLE_R[slotId] || 1.2) + 0.85;
      pl.pos.set(s.pos[0] - (s.pos[0] / d0) * pull, 0, s.pos[2] - (s.pos[2] / d0) * pull);
      resolveCollisions(pl.pos);
      pl.facing = Math.atan2(s.pos[0] - pl.pos.x, s.pos[2] - pl.pos.z);
      pl.a.root.position.set(pl.pos.x, 0, pl.pos.z);
      pl.a.root.rotation.y = pl.facing;
      nearbyKey = '';
      refreshActionBar();
      return true;
    },
  };
}
