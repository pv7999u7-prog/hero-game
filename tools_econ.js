// 經濟／成長模擬（開發用，不會載入遊戲）：用 progress.js 真正的公式模擬整學期 120 關＋全破後星龍挑戰（共 140 天）
import * as P from './progress.js';

function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const score = (it, cls) => {
  if (!it) return 0;
  const s = P.itemStats(it, cls);
  return (s.atk || 0) * 3 + (s.hp || 0) * 0.12 + (s.def || 0) * 2 + (s.crit || 0) * 2 + (s.skill || 0) * 1.5;
};

/**
 * 單次整學期經濟模擬
 * @param {'knight'|'mage'} cls
 * @param {'diligent'|'normal'|'casual'|boolean} mode - 支援舊版 boolean (true=diligent, false=casual)
 * @param {number} days - 模擬天數（預設 140 天：120 天主線＋20 天星龍挑戰）
 * @param {number} advPick - 轉職路線索引 0/1
 * @param {number} seed - 固定隨機種子
 */
export function run(cls = 'knight', mode = 'normal', days = 140, advPick = 0, seed = 12345) {
  const profile = mode === true ? 'diligent' : mode === false ? 'casual' : mode;
  const rng = makeRng(seed);
  const origRand = Math.random;
  Math.random = rng;

  try {
    const sv = P.newSave(cls);
    const mainStat = cls === 'knight' ? 'str' : 'int';
    const earned = { coins: 0, stones: 0, sp: 2 };
    const spent = { shop: 0, stone: 0, enh: 0, potion: 0, pet: 0, wing: 0 };
    const legGotCh = [0, 0, 0, 0, 0, 0];
    const chSnaps = {};
    const rows = [];
    let fails = 0, practiceRuns = 0, potDryDays = 0;

    const processBag = () => {
      for (const it of [...sv.bag]) {
        if (it.rarity === 3) legGotCh[it.set] = (legGotCh[it.set] || 0) + 1;
        const cur = sv.equip[it.slot];
        const ip = P.inheritPlus(cur, it);
        const cand = { ...it, plus: Math.max(it.plus, ip) };
        if (score(cand, cls) > score(cur, cls)) {
          if (ip) it.plus = Math.max(it.plus, ip);
          if (ip && cur) cur.plus = 0;
          sv.equip[it.slot] = it;
          sv.bag.splice(sv.bag.indexOf(it), 1);
          if (cur) sv.bag.push(cur);
        }
      }
      for (const it of sv.bag) {
        const c = P.sellPrice(it);
        sv.coins += c;
        earned.coins += c;
      }
      sv.bag = [];
    };

    const camp = (st) => {
      // 配點：主屬性 60%、體力 40%
      while (sv.statPts > 0) {
        const tot = sv.stats[mainStat] + sv.stats.vit;
        if (sv.stats[mainStat] <= tot * 0.6) sv.stats[mainStat]++;
        else sv.stats.vit++;
        sv.statPts--;
      }
      // 技能：使用新版 autoSkills（優先點出戰 5 招）
      P.autoSkills(sv);
      // 換裝＋賣掉多餘裝備
      processBag();
      if (P.canAdv(sv)) P.doAdvance(sv, sv.adv || Object.keys(P.ADV[cls])[advPick]);

      // 補買回復血罐
      const wantPot = P.isBossStage(st) ? 3 : 2;
      while (sv.potions < wantPot && sv.coins >= P.potionPrice(st)) {
        const pr = P.potionPrice(st);
        sv.coins -= pr;
        sv.potions++;
        spent.potion += pr;
      }
      if (sv.potions < 1) potDryDays++;

      // 買付費寵物（中後期自然購買）
      if (sv.petPicked && profile !== 'casual') {
        const petOrder = profile === 'diligent' ? ['cloudpuff', 'frostpen', 'stardrake'] : ['cloudpuff', 'frostpen'];
        for (const pid of petOrder) {
          if (sv.pets.includes(pid)) continue;
          const pr = P.PETS[pid].price;
          if (sv.coins >= pr + 600) {
            sv.coins -= pr;
            spent.pet += pr;
            sv.pets.push(pid);
            sv.activePet = pid;
            break;
          }
        }
      }

      // 買造型翅膀（第 3 章後有餘裕可買 1 款）
      if (sv.wingGot && profile !== 'casual' && sv.wingBag.length === 0 && sv.coins >= 2600) {
        const w = P.buyWing(sv, cls === 'knight' ? 'dragon' : 'tech');
        if (w) spent.wing += 2000;
      }

      // 商店精良補洞
      if (profile !== 'casual') {
        for (const t of P.shopItems(st).filter(x => x.rarity === 1)) {
          const cur = sv.equip[t.slot], pr = P.itemPrice(t);
          if (score(t, cls) > score(cur, cls) * 1.08 && sv.coins >= pr + 400) {
            sv.coins -= pr; spent.shop += pr;
            const it = P.makeItem(t.slot, t.set, t.rarity);
            const ip = P.inheritPlus(cur, it);
            if (ip) { it.plus = ip; if (cur) cur.plus = 0; }
            if (cur) sv.coins += P.sellPrice(cur);
            sv.equip[t.slot] = it;
          }
        }
      }

      // 每日強化石購買（按章節價；僅在仍有未滿級裝備且庫存 < 12 顆時才買，避免盲囤）
      const capPlus = profile === 'casual' ? 9 : P.MAX_PLUS;
      const needEnh = P.SLOTS.some(s => sv.equip[s] && sv.equip[s].plus < capPlus);
      const buyLimit = profile === 'casual' ? 0 : P.DAY.stoneLimit;
      const sPrice = P.stonePrice(st);
      const keepCoins = profile === 'diligent' ? 400 : 600;
      while (needEnh && sv.stones < 12 && sv.stoneBuy < buyLimit && sv.coins >= sPrice + keepCoins) {
        sv.coins -= sPrice; sv.stones++; sv.stoneBuy++; spent.stone += sPrice;
      }

      // 強化裝備（平均提升、武器優先）
      let guard = 120;
      while (guard-- > 0) {
        const order = P.SLOTS.map(s => sv.equip[s])
          .filter(it => it && it.plus < capPlus)
          .sort((a, b) => a.plus - b.plus || (a.slot === 'weapon' ? -1 : 1));
        const it = order[0];
        if (!it) break;
        const c = P.enhanceCost(it);
        if (sv.stones < c.stones || sv.coins < c.coins) break;
        sv.stones -= c.stones; sv.coins -= c.coins; spent.enh += c.coins;
        if (rng() < P.enhanceRate(it.plus)) it.plus++;
      }
    };

    const snap = (ch) => {
      const eq = P.SLOTS.map(s => sv.equip[s]);
      const legEq = eq.filter(it => it && it.set === ch && it.rarity === 3).length;
      const avgPlus = eq.reduce((a, it) => a + (it ? it.plus : 0), 0) / 4;
      return {
        ch, lv: sv.level, legGot: legGotCh[ch] || 0, legEq, fullLeg: legEq === 4 ? 1 : 0,
        avgPlus: +avgPlus.toFixed(2), coins: sv.coins, stones: sv.stones, spLeft: sv.skillPts,
        pets: sv.pets.length, wings: P.ownedWings(sv).length,
      };
    };

    for (let day = 1; day <= days; day++) {
      sv.day = `2027-02-${String(day).padStart(3, '0')}`;
      sv.stoneBuy = 0; sv.failPaid = false; sv.farm = {}; sv.wingRerolls = 0; sv.endless = null;

      // 每日複習小瑪莉
      const spins = profile === 'diligent' ? (rng() < 0.95 ? 2 : 1)
        : profile === 'normal' ? (rng() < 0.70 ? 2 : 1)
        : (rng() < 0.60 ? 1 : 0);
      if (spins > 0) {
        sv.review = { day: sv.day, score: spins === 2 ? 95 : 80, spins, used: 0 };
        for (let k = 0; k < spins; k++) P.rollSlot(sv);
      }

      if (sv.cleared < P.STAGES) {
        const st = sv.stage;
        const rw = P.stageReward(st, true);
        P.addExp(sv, rw.exp);
        sv.coins += rw.coins; sv.stones += rw.stones; sv.skillPts += rw.sp;
        earned.coins += rw.coins; earned.stones += rw.stones; earned.sp += rw.sp;
        sv.bag.push(P.rollDrop(st, false, 0));
        sv.bag.push(...P.rollFieldDrops(st, false, sv, 0));

        if (P.isBossStage(st) && sv.potions > 0 && rng() < 0.65) sv.potions--;
        if (st === P.PET_STAGE && !sv.petPicked) { sv.petPicked = true; sv.pets = ['starling']; sv.activePet = 'starling'; }
        if (st === P.WING_STAGE && !sv.wingGot) { sv.wingGot = true; sv.equip.wing = P.makeAvgWing(false); }
        if (st === P.WING_AWAKEN_STAGE && !sv.wingAwakened) P.awakenWing(sv);
        if (st === P.SUMMON_STAGE) sv.summonGot = true;

        sv.cleared = st;
        sv.stage = Math.min(P.STAGES, st + 1);

        // 無盡練功
        const waves = profile === 'diligent' ? (rng() < 0.70 ? (rng() < 0.4 ? 20 : 15) : 0)
          : profile === 'normal' ? (rng() < 0.45 ? 15 : 0) : 0;
        if (waves > 0) {
          practiceRuns++;
          for (let w = 1; w <= waves; w++) {
            const ew = P.endlessWaveReward(sv, w);
            P.addExp(sv, ew.exp); sv.coins += ew.coins; earned.coins += ew.coins;
            const ms = P.endlessMilestone(sv, w);
            if (ms) { sv.coins += ms.coins; sv.stones += ms.stones; sv.bag.push(ms.item); earned.coins += ms.coins; earned.stones += ms.stones; }
          }
        }

        camp(st);
        if (st % P.CH_LEN === 0) {
          const ch = st / P.CH_LEN;
          chSnaps[ch] = snap(ch);
          rows.push({ day, st, ...chSnaps[ch], gear: P.SLOTS.map(s => sv.equip[s] ? `${sv.equip[s].set}${'NURL'[sv.equip[s].rarity]}+${sv.equip[s].plus}` : '-').join(' ') });
        }
      } else {
        // 全破後星龍挑戰（★1 / ★2）
        const playChal = profile === 'casual' ? rng() < 0.65 : true;
        if (playChal) {
          const star = profile === 'diligent' && day >= 126 ? 2 : 1;
          const mult = P.CHALLENGE[star - 1].rw;
          const rw = P.stageReward(P.STAGES, true);
          P.addExp(sv, Math.round(rw.exp * mult));
          sv.coins += Math.round(rw.coins * mult);
          sv.stones += rw.stones + star - 1;
          earned.coins += Math.round(rw.coins * mult);
          earned.stones += rw.stones + star - 1;
          sv.bag.push(P.rollDrop(P.STAGES, false, star));
          sv.bag.push(...P.rollFieldDrops(P.STAGES, false, sv, star));
          if (sv.potions > 0) sv.potions--;
        }
        camp(P.STAGES);
      }
    }

    chSnaps.d140 = snap(5);
    return {
      cls, profile, days, cleared: sv.cleared, level: sv.level, fails, practiceRuns, potDryDays,
      earned, spent, endCoins: sv.coins, endStones: sv.stones, chSnaps, rows,
    };
  } finally {
    Math.random = origRand;
  }
}

export function runMulti(cls = 'knight', profile = 'normal', seeds = 200, days = 140) {
  const pct = (arr, p) => {
    const s = [...arr].sort((a, b) => a - b);
    return s[Math.min(s.length - 1, Math.floor(s.length * p))];
  };
  const avg = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
  const bucket = { 1: [], 2: [], 3: [], 4: [], 5: [], d140: [] };
  for (let i = 1; i <= seeds; i++) {
    const r = run(cls, profile, days, 0, i * 9973 + (cls === 'mage' ? 131 : 7));
    for (const k of Object.keys(bucket)) if (r.chSnaps[k]) bucket[k].push(r.chSnaps[k]);
  }
  const summary = {};
  for (const k of Object.keys(bucket)) {
    const list = bucket[k];
    summary[k] = {
      legGotP10: pct(list.map(x => x.legGot), 0.1),
      legGotP50: pct(list.map(x => x.legGot), 0.5),
      legGotP90: pct(list.map(x => x.legGot), 0.9),
      legEqP10: pct(list.map(x => x.legEq), 0.1),
      legEqP50: pct(list.map(x => x.legEq), 0.5),
      legEqP90: pct(list.map(x => x.legEq), 0.9),
      full4Pct: +(avg(list.map(x => x.fullLeg)) * 100).toFixed(1),
      plusP10: +pct(list.map(x => x.avgPlus), 0.1).toFixed(2),
      plusP50: +pct(list.map(x => x.avgPlus), 0.5).toFixed(2),
      plusP90: +pct(list.map(x => x.avgPlus), 0.9).toFixed(2),
      coinsAvg: Math.round(avg(list.map(x => x.coins))),
      stonesAvg: Math.round(avg(list.map(x => x.stones))),
      spLeftAvg: +avg(list.map(x => x.spLeft)).toFixed(1),
    };
  }
  return summary;
}

export function floor(stage, cls) {
  const s = P.refSave(stage, cls);
  return P.calcStats(s);
}
