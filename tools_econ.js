// 經濟／成長模擬（開發用，不會載入遊戲）：用 progress.js 真正的公式模擬一學期
import * as P from './progress.js';
const R = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(12345);
Math.random = R;   // 固定亂數，結果可重現
const score = (it, cls) => { if (!it) return 0; const s = P.itemStats(it, cls); return (s.atk || 0) * 3 + (s.hp || 0) * 0.12 + (s.def || 0) * 2 + (s.crit || 0) * 2 + (s.skill || 0) * 1.5; };
export function run(cls, diligent, days = 95, advPick = 0) {
  const sv = P.newSave(cls); sv.tickets = 0;
  const C = cls === 'knight' ? { skills: ['spin', 'bash', 'roar', 'leap', 'judge'], ult: 'judge', main: 'str' } : { skills: ['fire', 'nova', 'heal', 'blink', 'storm'], ult: 'storm', main: 'int' };
  const rows = [], earned = { coins: 0, stones: 0 }, spent = { shop: 0, enh: 0 };
  let day = 0, practiceRuns = 0, fails = 0;
  const winP = (st) => { const rel = (st - 1) % 20 + 1; const base = st === 100 ? 0.35 : rel === 20 ? 0.5 : (rel === 7 || rel === 14) ? 0.7 : 0.92; return Math.min(0.98, base + 0.15 * (sv.fails || 0)); };
  const give = (st, win, practice) => {
    const rw = P.stageReward(st, win);
    if (practice) { rw.exp = Math.round(rw.exp * 0.5); rw.coins = Math.round(rw.coins * 0.5); rw.stones = win ? 1 : 0; rw.sp = 0; }
    P.addExp(sv, rw.exp); sv.coins += rw.coins; sv.stones += rw.stones; sv.skillPts += rw.sp; earned.coins += rw.coins; earned.stones += rw.stones;
    if (win) sv.bag.push(P.rollDrop(st, practice));
  };
  const camp = () => {
    // 配點：主屬性 60%、體力 40%
    while (sv.statPts > 0) { const tot = sv.stats[C.main] + sv.stats.vit; (sv.stats[C.main] <= tot * 0.6 ? sv.stats[C.main]++ : sv.stats.vit++); sv.statPts--; }
    // 技能：能升就升（大招優先，再依序）
    for (const k of [C.ult, ...C.skills]) { while (sv.skillPts > 0) { const lv = sv.sl[k] || 1; if (lv >= 5 || sv.level < P.skillReqLv(lv + 1, k === C.ult)) break; sv.sl[k] = lv + 1; sv.skillPts--; } }
    // 換上更好的裝備，舊的賣掉
    for (const it of [...sv.bag]) { const cur = sv.equip[it.slot]; const ip = P.inheritPlus(cur, it); if (ip) it.plus = Math.max(it.plus, ip); if (score(it, cls) > score(cur, cls)) { if (ip && cur) cur.plus = 0; sv.equip[it.slot] = it; sv.bag.splice(sv.bag.indexOf(it), 1); if (cur) sv.bag.push(cur); } }
    for (const it of sv.bag) sv.coins += P.sellPrice(it); sv.bag = [];
    if (P.canAdv(sv)) P.doAdvance(sv, sv.adv || Object.keys(P.ADV[cls])[advPick]);
    if (!diligent) return;
    // 商店：該部位比商店精良差就買
    for (const t of P.shopItems(sv.stage).filter(t => t.rarity === 1)) {
      const cur = sv.equip[t.slot], price = P.itemPrice(t);
      if (score(t, cls) > score(cur, cls) * 1.05 && sv.coins >= price) { sv.coins -= price; spent.shop += price; const it = P.makeItem(t.slot, t.set, t.rarity); if (cur) sv.coins += P.sellPrice(cur); sv.equip[t.slot] = it; }
    }
    // 買強化石（日限）
    while (sv.stoneBuy < P.DAY.stoneLimit && sv.coins >= P.DAY.stonePrice + 500) { sv.coins -= P.DAY.stonePrice; sv.stones++; sv.stoneBuy++; spent.stone = (spent.stone || 0) + P.DAY.stonePrice; }
    // 強化：武器優先，依序打到能打為止
    let guard = 200;
    while (guard-- > 0) {
      const order = ['weapon', 'armor', 'off', 'acc'].map(s => sv.equip[s]).filter(it => it && it.plus < P.MAX_PLUS).sort((a, b) => a.plus - b.plus || (a.slot === 'weapon' ? -1 : 1));
      const it = order[0]; if (!it) break; const c = P.enhanceCost(it);
      if (sv.stones < c.stones || sv.coins < c.coins) break;
      sv.stones -= c.stones; sv.coins -= c.coins; spent.enh += c.coins;
      if (Math.random() < P.enhanceRate(it.plus)) it.plus++;
    }
  };
  for (day = 1; day <= days && sv.cleared < 100; day++) {
    sv.tickets = Math.min(P.DAY.maxTickets, sv.tickets + 1); sv.stoneBuy = 0; sv.failPaid = false;
    let t = 600;
    while (t > 150 && sv.tickets > 0 && sv.cleared < 100) {
      const st = sv.stage, boss = P.isBossStage(st), win = R() < winP(st);
      if (!win && sv.failPaid) { t -= 200; sv.fails++; fails++; continue; }
      give(st, win, false); t -= win ? (boss ? 300 : 240) : 200;
      if (win) { rows.push({ day, st, lv: sv.level, ...P.calcStats({ ...sv, fails: 0 }), ad: P.adaptScale(sv, st), adv: P.advName(sv), coins: sv.coins, stones: sv.stones, gear: P.SLOTS.map(s => sv.equip[s] ? `${sv.equip[s].set}${'NURL'[sv.equip[s].rarity]}+${sv.equip[s].plus}` : '-').join(' '), sl: C.skills.map(k => sv.sl[k] || 1).join(''), fails: sv.fails });
        sv.stage = Math.min(100, st + 1); sv.cleared = st; sv.fails = 0; if (!boss) sv.tickets--; }
      else { sv.fails++; fails++; sv.failPaid = true; }
    }
    while (t >= 240 && sv.cleared > 0) { const w = R() < 0.95; give(sv.cleared, w, true); practiceRuns++; t -= 240; }
    camp();
  }
  return { cls, diligent, days: day - 1, cleared: sv.cleared, level: sv.level, fails, practiceRuns, earned, spent, endCoins: sv.coins, endStones: sv.stones, rows };
}
export function floor(stage, cls) { const s = P.refSave(stage, cls); return P.calcStats(s); }
