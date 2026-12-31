// 家園訓練場：招式訓練（木樁不還手，邊看說明邊試）＋閃避練習（怪物一直出招，告訴你按太早還是太晚）
// 用存檔分身進行，不給獎勵、不影響進度；時間算在每天的營地時間裡
/** 練習木樁：麥草身體＋靶心（家園擺設和訓練場共用） */
export function buildDummy(THREE) {
  const g = new THREE.Group(), M = (c, e) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, emissive: e || '#000000' });
  const add = (geo, m, x, y, z, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; g.add(o); return o; };
  const wood = M('#8a5a33'), straw = M('#e2b659'), rope = M('#b5472f'), white = M('#fff6e6'), dark = M('#4a2f1c');
  add(new THREE.CylinderGeometry(0.62, 0.74, 0.16, 16), wood, 0, 0.08, 0); add(new THREE.CylinderGeometry(0.1, 0.12, 0.8, 10), wood, 0, 0.5, 0);
  add(new THREE.CapsuleGeometry(0.44, 0.62, 6, 16), straw, 0, 1.25, 0); add(new THREE.CylinderGeometry(0.09, 0.09, 1.7, 10), wood, 0, 1.52, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.17, 12, 10), straw, s * 0.86, 1.52, 0);
  for (const y of [0.98, 1.72]) add(new THREE.TorusGeometry(0.45, 0.05, 8, 24), rope, 0, y, 0, Math.PI / 2);
  add(new THREE.SphereGeometry(0.4, 18, 14), straw, 0, 2.14, 0); add(new THREE.CylinderGeometry(0.42, 0.44, 0.1, 18), rope, 0, 2.3, 0);
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.055, 8, 8), dark, s * 0.14, 2.14, 0.37);
  [[0.31, rope, 0.4], [0.21, white, 0.42], [0.11, rope, 0.44]].forEach(([r, m, z]) => add(new THREE.CylinderGeometry(r, r, 0.05, 22), m, 0, 1.32, z, Math.PI / 2));
  return g;
}
export default function createTraining(ctx) {
  const { P } = ctx, $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const nm = (id) => ctx.skillName(id);
  const DODGE = { a_heavyCleave: ['⚔️ 大刀橫掃', '前方一大片扇形'], a_chargeOrder: ['🏹 三線衝鋒', '三條直線，往縫隙閃'], a_musterSquad: ['💥 戰旗震地', '身前一大圈'] };
  const HOW = {
    basic: () => (ctx.cls() === 'knight' ? ['靠近木樁，連點「攻擊」', '第 3 刀範圍最大，還會回一點血'] : ['站遠一點，按住「攻擊」', '星光彈會自己追怪物']),
    dodge: () => ['一邊推搖桿一邊按「閃避」，往那個方向翻滾', '翻滾的瞬間不會受傷；被打中前一刻閃開＝完美閃避，反擊傷害 +20%', '想練時機，點上面的「閃避練習」'],
    block: () => ['站著不動，按住「閃避」鍵＝舉盾格擋，只受 1/4 傷害', '點「讓怪物打我」，快打到時才按下去＝完美格擋，怪物會暈眩'],
    paladinShield: () => ['身上有金色光圈＝聖光護盾，會先幫你擋傷害', '點「讓怪物打我」幾次，把護盾打破', '破掉的瞬間會炸出聖光反擊旁邊的怪物', '正式戰鬥中約 10 秒後長回來，這裡會快很多'],
    rage: () => ['連續打木樁累積怒氣', '打中約 16 下就會進入「狂暴」6 秒', '狂暴時攻擊更快更痛，打中還會回血，趁現在放大招'],
    burst: () => ['放 3 次招式，每放一次身邊多一顆元素球', '3 顆集滿後，用「普通攻擊」打中怪物', '轟！元素爆發會炸一大圈，還會補滿魔法護盾', '順序就是：招式 → 招式 → 招式 → 普攻'],
    mageShield: () => ['身上的泡泡＝魔法護盾，會先幫你擋傷害', '點「讓怪物打我」，看護盾怎麼被扣掉', '用「閃現」會馬上補滿護盾；元素大法師放出元素爆發也會補滿', '正式戰鬥中約 12 秒自己長回來，這裡會快很多'],
    stars: () => ['兩顆守護星約每 4.5 秒自己打怪物', '打中時會順便幫你和附近的隊友補血', '點「讓怪物打我」扣一點血，再看守護星幫你補'],
    spin: () => ['走到幾隻木樁中間再放', '轉的時候可以推搖桿邊轉邊走'], bash: () => ['瞄準木樁，按住技能鍵拖曳方向再放開', '衝過去會把怪物撞暈，接著趕快連打'],
    crush: () => ['一定會爆擊，但要先蓄力', '等怪物暈住或剛出完招時放最安全'], flame: () => ['把一排怪物對成一直線再放', '地上的火會繼續燒，讓怪物站在火裡'],
    roar: () => ['先放戰吼，再放其他招式', '8 秒內攻擊變強，看看傷害數字差多少'], leap: () => ['拖曳技能鍵選落點', '也可以拿來跳離危險的地方'],
    judge: () => ['大招！冷卻很久，留給 Boss', '先放勇氣戰吼再放這招，傷害最高'], fire: () => ['拖曳選落點，瞄準怪物最多的地方'], nova: () => ['讓怪物靠近再放', '把牠們冰住後，趕快走遠再打'],
    heal: () => ['先點「讓怪物打我」扣一點血', '再放治癒，看血量回多少'], blink: () => ['拖曳方向，一瞬間移動過去', '被包圍或 Boss 要放大招時用來逃跑，還會補滿魔法護盾'],
    storm: () => ['大招！星星會落在一大片範圍', '先用漩渦或冰霜把怪物困住再放'], chain: () => ['會自己跳到旁邊的怪物', '只有一隻怪時會連續打同一隻'], vortex: () => ['先放漩渦把怪物吸在一起', '再接火焰爆裂或大招'],
  };
  let on = false, tab = '', cur = 'basic', dummies = [], foe = null, noCd = true, hint = true, spd = 1, pat = 'mix', open = true, el = null, acc = 0, accT = 0, last = {}, d = null, uiT = 0, saveT = 0, hurtT = 0, meters = null;
  const cls = () => ctx.cls(), pl = () => ctx.player();

  function list() {
    const s = ctx.sv(), key = cls(), adv = s.adv || '', p = pl(), L = [['basic', '普通攻擊'], ['dodge', '閃避翻滾'], ['block', key === 'mage' ? '護盾格擋' : '格擋']];
    if (adv === 'paladin') L.push(['paladinShield', '⭐ 聖光護盾']); if (adv === 'berserker') L.push(['rage', '⭐ 狂暴']); if (adv === 'elem') L.push(['burst', '⭐ 元素爆發']);
    if (ctx.hasMageShield()) L.push(['mageShield', '⭐ 魔法護盾']); if (adv === 'star') L.push(['stars', '⭐ 守護星']);
    for (const id of P.SKILL_IDS[key]) L.push([id, nm(id), !(p && p.sl[id] > 0)]);
    return L;
  }
  const btnOf = (id) => { if (id === 'basic') return 'b-atk'; if (id === 'dodge' || id === 'block') return 'b-guard'; const i = pl() ? pl().c.skills.findIndex(k => k.id === id) : -1; return i >= 0 ? 'b-s' + (i + 1) : ''; };
  const hurtIds = ['block', 'paladinShield', 'mageShield', 'stars', 'heal'];

  function mount() {
    if (el) return;
    el = document.createElement('div'); el.id = 'train-ui'; el.innerHTML = '<div id="tr-choose"></div><div id="tr-panel"></div><div id="tr-meter" class="hidden"><b></b><div><i></i><em></em></div></div>';
    document.body.appendChild(el);
    el.addEventListener('pointerdown', (ev) => { if (ev.target.closest('button,#tr-panel,#tr-choose')) ev.stopPropagation(); });
    el.addEventListener('click', (ev) => {
      const b = ev.target.closest('button[data-tr]'); if (!b || !on) return; const [k, v] = b.dataset.tr.split(':');
      if (k === 'tab') setTab(v); else if (k === 'quit') ctx.quit(); else if (k === 'fold') { open = !open; render(); }
      else if (k === 'pick') { cur = v; acc = 0; render(); } else if (k === 'cd') { noCd = !noCd; render(); } else if (k === 'hit') hitMe();
      else if (k === 'swap') swap(v); else if (k === 'spd') { spd = +v; render(); } else if (k === 'pat') { pat = v; render(); } else if (k === 'hint') { hint = !hint; render(); }
      else if (k === 'zero') { d = fresh(); render(); }
    });
  }
  const fresh = () => ({ wait: 1.2, hitAt: 0, n: 0, ok: 0, perfect: 0, run: 0, best: 0, msg: '看牠舉起武器，快打到你時再按「閃避」', cls: '' });

  function choose() {
    tab = ''; clearMobs(); render();
    $('tr-choose').innerHTML = `<div class="tr-card"><h3>🥋 訓練場</h3><small>不會受傷倒下，也不會用掉藥水；時間算在營地時間裡</small><div class="tr-two">
      <button data-tr="tab:skill"><b>📖 招式訓練</b><span>木樁不會還手，邊看說明邊試每一招</span></button><button data-tr="tab:dodge"><b>💨 閃避練習</b><span>骷髏將軍一直出招，練習什麼時候按閃避</span></button></div><button class="tr-x" data-tr="quit">離開訓練場</button></div>`;
    $('tr-choose').classList.remove('hidden');
  }
  function clearMobs() { ctx.clearMobs(); dummies = []; foe = null; glow(''); $('tr-meter').classList.add('hidden'); }
  function setTab(t) {
    tab = t; $('tr-choose').classList.add('hidden'); clearMobs(); ctx.center(); acc = 0; open = t === 'skill' || (innerHeight > 520 && innerWidth > 700);
    if (t === 'skill') dummies = [[0, -4.2], [-2.3, -5.6], [2.3, -5.6]].map(([x, z]) => ctx.spawnDummy(x, z)); else { foe = ctx.spawnFoe(0, -4.5); d = fresh(); d.wait = 2.2; }
    render();
  }
  function hitMe() { const m = dummies[0]; if (!m || hurtT > 0) return; hurtT = 1.0; ctx.warn(m); }
  function swap(id) { ctx.swapSkill(id); }
  let lit = '';
  function glow(id) { if (lit === id) return; if (lit) $(lit)?.classList.remove('tr-lit'); lit = id; if (id) $(id)?.classList.add('tr-lit'); }

  function live() {   // 說明下面那一行：現在的狀態
    const p = pl(); if (!p) return ''; const v = p.sg ? p.sg.v : 0;
    if (cur === 'burst') return v >= 3 ? '🔮🔮🔮 集滿了！快用普通攻擊打怪物' : `元素球：${'🔮'.repeat(Math.floor(v))}${'⚪'.repeat(3 - Math.floor(v))}　再放 ${3 - Math.floor(v)} 招`;
    if (cur === 'rage') return v > 1 ? '🔥 狂暴中！趕快攻擊' : `怒氣：${Math.round(v * 100)}%`;
    if (cur === 'paladinShield') return v > 0 ? `護盾剩 ${Math.round(v * 100)}%` : '護盾破了，正在長回來…';
    if (cur === 'mageShield') return p.msh > 0 ? `護盾剩 ${Math.round(p.msh * 100)}%` : '護盾破了，正在長回來…';
    if (cur === 'stars') return `守護星充能：${Math.round(v * 100)}%`;
    if (hurtIds.includes(cur)) return `生命：${Math.ceil(p.hp)} / ${p.maxHp}`;
    return acc > 0 ? `剛才總共打了 ${Math.round(acc)} 傷害` : '';
  }
  function render() {
    const box = $('tr-panel'); if (!box) return; box.classList.toggle('hidden', !tab); if (!tab) { glow(''); return; }
    const head = `<div class="tr-hd"><button data-tr="tab:skill" class="${tab === 'skill' ? 'on' : ''}">📖 招式</button><button data-tr="tab:dodge" class="${tab === 'dodge' ? 'on' : ''}">💨 閃避</button><button data-tr="fold">${open ? '收起' : '展開'}</button><button data-tr="quit" class="out">離開</button></div>`;
    let h = '';
    if (tab === 'skill') {
      const L = list(), it = L.find(x => x[0] === cur) || L[0]; cur = it[0]; const lock = it[2], isSk = P.SKILL_IDS[cls()].includes(cur), info = isSk || cur === 'basic' ? ctx.detail(cur) : null, eq = !isSk || !!btnOf(cur);
      h = `<div class="tr-list">${L.map(([id, n, lk]) => `<button data-tr="pick:${id}" class="${id === cur ? 'on' : ''} ${lk ? 'lk' : ''}">${lk ? '🔒 ' : ''}${esc(n)}</button>`).join('')}</div>
        <div class="tr-txt"><b>${esc(it[1])}</b>${info ? `<p>${esc(info.what)}</p>` : ''}${lock ? `<p class="tr-lock">角色 Lv.${info ? info.learnLv : ''} 才會學會，先看看說明吧</p>` : `<ol>${(HOW[cur] ? HOW[cur]() : ['按下面發亮的按鈕試試看']).map(x => `<li>${esc(x)}</li>`).join('')}</ol>`}<div class="tr-live"></div></div>
        <div class="tr-act">${!lock && !eq ? `<button data-tr="swap:${cur}" class="go">換到戰鬥欄練習</button>` : ''}${hurtIds.includes(cur) ? '<button data-tr="hit" class="go">👊 讓怪物打我</button>' : ''}<button data-tr="cd">${noCd ? '⏱️ 冷卻：不用等' : '⏱️ 冷卻：和平常一樣'}</button></div>`;
      glow(lock ? '' : ['burst', 'rage'].includes(cur) ? 'b-atk' : btnOf(cur));
    } else {
      const b = (k, v, t, c) => `<button data-tr="${k}:${v}" class="${c ? 'on' : ''}">${t}</button>`;
      h = `<div class="tr-row"><span>招式</span>${b('pat', 'mix', '混合', pat === 'mix')}${Object.entries(DODGE).map(([k, x]) => b('pat', k, x[0], pat === k)).join('')}</div>
        <div class="tr-row"><span>速度</span>${b('spd', 0.7, '慢', spd === 0.7)}${b('spd', 1, '正常', spd === 1)}${b('spd', 1.3, '快', spd === 1.3)}</div>
        <div class="tr-row"><span>紅圈</span>${b('hint', 1, hint ? '看得到（按一下關掉）' : '看不到，和主線 Boss 一樣', hint)}</div>
        <div class="tr-txt"><div class="tr-score"></div></div><div class="tr-act"><button data-tr="zero">🔄 重新計算</button></div>`;
      glow('b-guard');
    }
    box.innerHTML = head + (open ? h : '<div class="tr-live mini"></div>'); uiT = 0;
  }

  // 閃避練習：牠打下來的那一刻
  function judge() {
    const p = pl(), t = ctx.now(), gap = d.hitAt - (p._trDodge ?? -99), hurt = d.hurt; d.n++;
    if (d.pd) { d.ok++; d.perfect++; d.run++; d.msg = '🌟 完美閃避！反擊傷害 +20%'; d.cls = 'good'; }
    else if (d.pb) { d.ok++; d.perfect++; d.run++; d.msg = '🛡️ 完美格擋！怪物會暈眩'; d.cls = 'good'; }
    else if (!hurt) { d.ok++; d.run++; d.msg = '👍 閃過了！' + (gap > 0.4 ? '下次再晚一點點按，就是完美閃避' : ''); d.cls = 'good'; }
    else { d.run = 0; d.cls = 'bad'; const late = t - (p._trDodge ?? -99); d.msg = gap > 0 && gap < 1.3 ? `太早了！晚 ${Math.max(0.1, gap - 0.25).toFixed(1)} 秒再按` : late < 0.5 && gap <= 0 ? '太晚了！再早一點點按' : '沒有按閃避。看綠色區塊亮起來就按'; }
    d.best = Math.max(d.best, d.run); d.hitAt = 0; uiT = 0;
  }
  return {
    get active() { return on; }, get hideTele() { return tab === 'dodge' && !hint; }, get speed() { return tab === 'dodge' ? spd : 1; }, get tab() { return tab; },
    begin(keep) { mount(); on = true; el.classList.remove('hidden'); document.body.classList.add('training'); if (keep) { setTab('skill'); cur = keep; render(); } else choose(); },
    end() { on = false; if (el) el.classList.add('hidden'); document.body.classList.remove('training'); glow(''); dummies = []; foe = null; tab = ''; },
    onDamage(n) { if (accT <= 0) acc = 0; acc += n; accT = 2.5; },
    onBossHit(e) { if (e === foe && d && !d.hitAt) { const s = ctx.stats(); d.hitAt = ctx.now(); d.hurt = false; d.pd = d.pb = 0; d.s0 = [s.perfectDodge || 0, s.perfect || 0]; d.eval = 0.4; } },
    onHurt() { if (d && d.hitAt) d.hurt = true; },
    select(id) { cur = id; render(); },
    update(dt) {
      const p = pl(); if (!on || !p) return;
      saveT += dt; if (saveT > 5) { saveT = 0; ctx.saveTime(); }
      accT -= dt; hurtT -= dt;
      if (p.state === 'dodge' && p.st < 0.06) p._trDodge = ctx.now() - p.st;
      if (noCd || tab === 'dodge') { for (let i = 0; i < p.cds.length; i++) p.cds[i] = Math.min(p.cds[i], 0.8); if (p.sg && p.adv === 'paladin') p.sg.t = Math.min(p.sg.t, 2.5); if (p.mshT > 2.5) p.mshT = p.msh > 0 ? p.mshT : 2.5; }
      if (tab === 'dodge' && foe && foe.alive) {
        if (d.hitAt) { const s = ctx.stats(); d.pd = (s.perfectDodge || 0) > d.s0[0]; d.pb = (s.perfect || 0) > d.s0[1]; d.eval -= dt; if (d.eval <= 0) judge(); }
        if (foe.state === 'chase') { d.wait -= dt; if (d.wait <= 0) { const k = Object.keys(DODGE); let m = pat === 'mix' ? k[Math.floor(Math.random() * k.length)] : pat; ctx.move(foe, m); d.wait = 0.9 + Math.random() * 1.3; } }
        const w = foe.warnDur || 0, me = $('tr-meter'), run = w > 0 && foe.state !== 'chase' && DODGE[foe.state] && foe.st < w; me.classList.toggle('hidden', !run);
        if (run) { if (!meters) meters = [me.querySelector('b'), me.querySelector('i'), me.querySelector('em')]; const left = (w - foe.st) / spd, z = Math.min(0.9, 0.36 * spd / w); meters[0].textContent = left < 0.36 ? '現在按閃避！' : `${DODGE[foe.state][0]}　${DODGE[foe.state][1]}`; meters[1].style.width = Math.min(100, foe.st / w * 100) + '%'; meters[2].style.width = z * 100 + '%'; me.classList.toggle('now', left < 0.36); }
      }
      const low = p.hp < p.maxHp * 0.3; if (low || (tab === 'dodge' && !d.hitAt && p.hp < p.maxHp * 0.6)) { p.hp = p.maxHp; }
      if ((uiT -= dt) <= 0) {
        uiT = 0.2; const lv = el.querySelector('.tr-live'); if (lv) { const t = tab === 'skill' ? live() : `${d.msg}　連續 ${d.run} 次`; if (lv.textContent !== t) lv.textContent = t; }
        const sc = el.querySelector('.tr-score'); if (sc) { const t = `<b class="${d.cls}">${esc(d.msg)}</b><p>閃過 ${d.ok} / ${d.n}　完美 ${d.perfect} 次<br>連續 ${d.run} 次　最高連續 ${d.best} 次</p>`; if (sc._t !== t) sc.innerHTML = sc._t = t; }
      }
    },
  };
}
