// 星光勇者 · 成長系統（等級、能力、技能等級、裝備、商店、存檔）— 純資料與公式，不碰畫面
export const MAX_LV = 50;
// 試玩新功能開關（game.js 啟動時設定）
export let BETA = false;
export const setBeta = (v) => { BETA = !!v; };
export const STAT_PER_LV = 3;
export const STAGES = 120;          // 一學期（含週末 140 天）一天一關 → 5 章 × 24 關
export const CH_LEN = 24;
export const CHAPTER_NAMES = ['微光草原', '糖霜森林', '晶鹽沙海', '雪絨高地', '星塵要塞'];
export const BOSS_STAGES = { 8: '中Boss', 16: '中Boss', 24: '章Boss' };   // 每章相對關數
export const relOf = (stage) => ((stage - 1) % CH_LEN) + 1;
export const chapterOf = (stage) => Math.min(5, Math.ceil(stage / CH_LEN));
export const isBossStage = (stage) => !!BOSS_STAGES[relOf(stage)];

// ---- 特殊關卡（僅 BETA 開啟時生效；避開所有第 8、16、24 關 Boss）----
// 第 1 章：守護水晶、救援籠子、寶箱怪追逐各 2 關；第 2～5 章：6 種輪流每章各 1 關（每章 6 關，共 30 關）
export const SPECIAL_STAGES = {
  // 第 1 章 微光草原（3 種）
  4: 'crystal', 7: 'rescue', 11: 'mimic', 14: 'crystal', 19: 'rescue', 22: 'mimic',
  // 第 2 章 糖霜森林（6 種）
  27: 'crystal', 30: 'escort', 35: 'rescue', 39: 'puzzle', 43: 'survive', 46: 'mimic',
  // 第 3 章 晶鹽沙海（6 種）
  51: 'escort', 54: 'puzzle', 59: 'crystal', 63: 'survive', 67: 'mimic', 70: 'rescue',
  // 第 4 章 雪絨高地（6 種；crystal 起有 2 顆水晶）
  75: 'puzzle', 78: 'crystal', 83: 'survive', 87: 'rescue', 91: 'escort', 94: 'mimic',
  // 第 5 章 星塵要塞（6 種；crystal 有 2 顆水晶）
  99: 'survive', 102: 'escort', 107: 'mimic', 111: 'crystal', 115: 'puzzle', 118: 'rescue',
};
export const SPECIAL_META = {
  crystal: { id: 'crystal', name: '守護水晶',   icon: '💎', demoStage: 4,  intro: '守護中央水晶！撐過所有波次，別讓怪物打破水晶！' },
  escort:  { id: 'escort',  name: '護送小精靈', icon: '🧚', demoStage: 30, intro: '護送小精靈安全走到終點傳送門！' },
  rescue:  { id: 'rescue',  name: '救援籠子',   icon: '🐾', demoStage: 7,  intro: '打破籠子救出小動物，把牠們帶回傳送門！' },
  puzzle:  { id: 'puzzle',  name: '機關開門',   icon: '🗝️', demoStage: 39, intro: '解開機關打開大門，奪取門後的稀有寶箱！' },
  survive: { id: 'survive', name: '閃避生存',   icon: '⚡', demoStage: 43, intro: '攻擊封印中！走位、閃避、格擋，撐過 60 秒！' },
  mimic:   { id: 'mimic',   name: '寶箱怪追逐', icon: '📦', demoStage: 11, intro: '快追上逃跑的寶箱怪，在時間內打倒牠！' },
};
export const SPECIAL_LIST = Object.values(SPECIAL_META);
export const specialStageOf = (stage) => (BETA && !isBossStage(stage) ? (SPECIAL_STAGES[stage] || null) : null);

// ---- 等級 ----
export const expNeed = (lv) => Math.round(50 + 18 * lv + 0.9 * lv * lv);   // 練功＋主線，約期末才到 Lv50
export function stageReward(stage, win) {
  const boss = isBossStage(stage);
  // 120 關版：整學期總經驗、總金幣跟舊的 100 關版差不多（每關少一點、關數多一點）
  const exp = Math.round((67 + stage * 4.2) * (boss ? 1.5 : 1) * (win ? 1 : 0.6));
  const coins = Math.round((42 + stage * 2.8) * 1.2 * (boss ? 1.5 : 1) * (win ? 1 : 0.5));
  const stones = win ? (boss ? 4 : 1 + (Math.random() < 0.5 ? 1 : 0)) + (stage <= 12 ? 1 : 0) : 1;   // 前 12 關過關多送 1 顆；沒過關只給 1 顆，避免故意輸來刷石頭
  const sp = win && (boss || relOf(stage) === 12 || (relOf(stage) === 20 && chapterOf(stage) <= 4)) ? 1 : 0;   // 技能點：每章 3 隻 Boss(15)＋每章第 12 關(5)＋Ch1～4 第 20 關(4)＝24 點，加開局 2 點＝整學期 26 點
  return { exp, coins, stones, sp };
}

// ---- 能力（4 項）----
export const STATS = {
  str: { name: '力量', desc: (k) => k === 'knight' ? '攻擊 +2' : '攻擊 +1' },
  int: { name: '智慧', desc: (k) => k === 'mage' ? '攻擊 +2・技能傷害 +1%（上限 35%）' : '攻擊 +1・技能傷害 +1%（上限 35%）' },
  vit: { name: '體力', desc: () => '生命 +14・防禦 +0.4' },
  agi: { name: '敏捷', desc: () => '爆擊 +0.5%・冷卻 -0.5%' },
};

// ---- 技能等級：每升 1 級傷害 +18%、範圍 +10%；Lv3 強化、Lv5 覺醒（特效換色＋額外效果）----
// 2026-12-19 新架構：每職業 4 招攻擊招（初期 2 招最高 Lv7、後期 2 招最高 Lv3 但較強），自選 2 招放進戰鬥欄；
// 輔助、位移、大招固定。大招要到角色 Lv7 才學得。技能在角色等級到了自動學會（Lv1 免點數），升級才花技能點。
export const SKILL_MAX = 5;   // 舊版通用上限（輔助／位移／大招），各招實際上限看 skMax()
export const SKILL_DEF = {
  // 初期高傷攻擊招：Lv1 學會、最高 Lv7（可升 6 次，滿級 ×2.08）
  spin:  { kind: 'atk', max: 7, learn: 1, req: [2, 9, 17, 25, 33, 42], s3: 3, aw: 5 },
  fire:  { kind: 'atk', max: 7, learn: 1, req: [2, 9, 17, 25, 33, 42], s3: 3, aw: 5 },
  // 初期傷害＋輔助攻擊招：Lv3 學會、最高 Lv6（可升 5 次，滿級 ×2.08）
  bash:  { kind: 'atk', max: 6, learn: 3, req: [6, 13, 21, 29, 40], s3: 3, aw: 5, dmg: [0, 1.00, 1.22, 1.43, 1.65, 1.86, 2.08] },
  nova:  { kind: 'atk', max: 6, learn: 3, req: [6, 13, 21, 29, 40], s3: 3, aw: 5, dmg: [0, 1.00, 1.22, 1.43, 1.65, 1.86, 2.08] },
  // 後期高傷攻擊招：Lv14 學會、最高 Lv4（可升 3 次，滿級 ×2.25，比初期招強約 8%）
  crush: { kind: 'atk', late: true, max: 4, learn: 14, req: [18, 27, 36], s3: 2, aw: 4, dmg: [0, 1.60, 1.82, 2.04, 2.25] },
  chain: { kind: 'atk', late: true, max: 4, learn: 14, req: [18, 27, 36], s3: 2, aw: 4, dmg: [0, 1.60, 1.82, 2.04, 2.25] },
  // 後期傷害＋輔助攻擊招：Lv20 學會、最高 Lv3（可升 2 次，滿級 ×2.28，比初期招強約 10%）
  flame: { kind: 'atk', late: true, max: 3, learn: 20, req: [26, 37], s3: 2, aw: 3, dmg: [0, 1.78, 2.02, 2.28] },
  vortex:{ kind: 'atk', late: true, max: 3, learn: 20, req: [26, 37], s3: 2, aw: 3, dmg: [0, 1.78, 2.02, 2.28] },
  // 固定：輔助、位移
  roar:  { kind: 'fix', max: 5, learn: 1, req: [4, 12, 22, 32], s3: 3, aw: 5 },
  leap:  { kind: 'fix', max: 5, learn: 1, req: [4, 12, 22, 32], s3: 3, aw: 5 },
  heal:  { kind: 'fix', max: 5, learn: 1, req: [4, 12, 22, 32], s3: 3, aw: 5 },
  blink: { kind: 'fix', max: 5, learn: 1, req: [4, 12, 22, 32], s3: 3, aw: 5 },
  // 大招：角色 Lv7 學會
  judge: { kind: 'ult', max: 5, learn: 7, req: [11, 18, 28, 38], s3: 3, aw: 5 },
  storm: { kind: 'ult', max: 5, learn: 7, req: [11, 18, 28, 38], s3: 3, aw: 5 },
};
export const skMax = (id) => (SKILL_DEF[id] || {}).max || SKILL_MAX;
export const skLearnLv = (id) => (SKILL_DEF[id] || {}).learn || 1;
// 升到 slv 需要的角色等級（slv=1 就是學會的等級）
export const skReq = (id, slv) => { const d = SKILL_DEF[id]; if (!d) return 1; return slv <= 1 ? d.learn : (d.req[slv - 2] ?? 99); };
export const skillReqLv = (slv, ult) => [0, 1, 5, 12, 22, 32][slv] + (ult ? 6 : 0);   // 舊版（只給舊工具用）
// 角色目前這招的等級：還沒到學會等級＝0（不能用）
export const skLvOf = (level, sl, id) => (level >= skLearnLv(id) ? Math.max(1, (sl && sl[id]) || 1) : 0);
export const skLv = (sv, id) => skLvOf(sv.level, sv.sl, id);
export const skCanUp = (sv, id) => { const lv = skLv(sv, id); return lv >= 1 && lv < skMax(id) && sv.level >= skReq(id, lv + 1); };
export const SKILL_TEXT = {
  spin:  ['連轉 2 圈（可邊轉邊走）', 'Lv3：連轉 3 圈', 'Lv5 覺醒：轉 4 圈＋把怪物吸過來，金色旋風'],
  bash:  ['往前衝鋒沿路掃飛敵人＋暈眩', 'Lv3：衝更遠、暈更久', 'Lv5 覺醒：終點炸出大範圍衝擊波'],
  roar:  ['回血 15%＋攻擊 +28% 8 秒', 'Lv3：回血 20%、攻擊 +35% 10 秒', 'Lv5 覺醒：再加受傷 -10%，金色光環'],
  leap:  ['跳躍大範圍砸地', 'Lv3：冷卻 -2 秒', 'Lv5 覺醒：落地兩圈大震波'],
  judge: ['聖劍從天而降', 'Lv3：範圍更大', 'Lv5 覺醒：三把聖劍'],
  fire:  ['一顆隕石', 'Lv3：兩顆隕石', 'Lv5 覺醒：三顆藍焰隕石'],
  nova:  ['冰刺冰凍＋緩速', 'Lv3：冰凍更久', 'Lv5 覺醒：第二波冰暴'],
  heal:  ['回復 28% 生命', 'Lv3：回復 34%', 'Lv5 覺醒：5 秒持續回血 15%＋期間受傷 -12%，金色光'],
  blink: ['瞬間移動', 'Lv3：冷卻 -2 秒', 'Lv5 覺醒：路徑留下星爆'],
  storm: ['5 顆大星隕', 'Lv3：7 顆', 'Lv5 覺醒：9 顆金色星隕'],
  crush: ['蓄力重劈前方，必定爆擊（打 Boss 利器）', 'Lv2：傷害更高、範圍更大', 'Lv4 覺醒：赤紅雷電重斬，再多一圈衝擊波'],
  flame: ['重斬並劈出燃燒裂痕，持續燒傷＋緩速敵人', 'Lv2：燒更久、裂痕更寬、緩速更強', 'Lv3 覺醒：藍焰火牆，更痛且強力緩速'],
  chain: ['高爆擊閃電連跳 4 隻怪並機率暈眩（單打 Boss 會連續落雷）', 'Lv2：連跳 5 隻、傷害更高', 'Lv4 覺醒：金色雷電跳 6 隻、單體三連落雷'],
  vortex:['放出星塵漩渦把怪吸在一起，持續傷害＋緩速 3 秒', 'Lv2：吸力更強、範圍更大', 'Lv3 覺醒：金色漩渦，結束時強力爆炸'],
};
export const skillDmg = (lv) => 1 + 0.18 * (lv - 1);
export const skillRad = (lv) => 1 + 0.1 * (lv - 1);
export const skDmg = (id, lv) => {
  const d = SKILL_DEF[id];
  if (d && Array.isArray(d.dmg)) return d.dmg[Math.max(1, Math.min(d.dmg.length - 1, lv))] ?? 1;
  return skillDmg(lv);
};
export const skS3 = (id, lv) => { const d = SKILL_DEF[id]; return lv >= (d && d.s3 ? d.s3 : (d && d.late ? 2 : 3)); };
export const skAw = (id, lv) => { const d = SKILL_DEF[id]; return lv >= (d && d.aw ? d.aw : (d && d.late ? (d.max || 3) : 5)); };
export const SKILL_POOL = { knight: ['spin', 'bash', 'crush', 'flame'], mage: ['fire', 'nova', 'chain', 'vortex'] };   // 攻擊招（自選 2 招）
export const SKILL_FIXED = { knight: ['roar', 'leap', 'judge'], mage: ['heal', 'blink', 'storm'] };                    // 固定：輔助、位移、大招
export const SKILL_IDS = { knight: [...SKILL_POOL.knight, ...SKILL_FIXED.knight], mage: [...SKILL_POOL.mage, ...SKILL_FIXED.mage] };   // 最後一個是大招
// 戰鬥欄的 2 招攻擊招：優先放已學會的攻擊招，不足 2 格時補上預設第 2 招（未學會時按鈕顯示 🔒，維持 5 格索引不錯位）
export function skSlotsOf(cls, level, sl, slots) {
  const pool = SKILL_POOL[cls] || SKILL_POOL.knight, ok = (id) => pool.includes(id) && skLvOf(level, sl, id) > 0;
  const out = [];
  for (const id of (Array.isArray(slots) ? slots : [])) if (ok(id) && !out.includes(id) && out.length < 2) out.push(id);
  for (const id of pool) if (out.length < 2 && ok(id) && !out.includes(id)) out.push(id);
  for (const id of pool) if (out.length < 2 && !out.includes(id)) out.push(id);
  return out;
}
// 自動配技能點：優先升「出戰的 5 招」（大招優先），都滿或被等級卡住時才補未出戰招。一鍵整理、參考角色都用這個
export function autoSkills(sv) {
  const active = [...skSlotsOf(sv.cls, sv.level, sv.sl, sv.skSlots), ...SKILL_FIXED[sv.cls]];
  const all = SKILL_IDS[sv.cls], ult = all[all.length - 1]; let n = 0;
  while (sv.skillPts > 0) {
    let can = active.filter(k => skCanUp(sv, k));
    if (!can.length) can = all.filter(k => skCanUp(sv, k));
    if (!can.length) break;
    can.sort((a, b) => skLv(sv, a) / skMax(a) - skLv(sv, b) / skMax(b) || (b === ult) - (a === ult));
    sv.sl[can[0]] = skLv(sv, can[0]) + 1; sv.skillPts--; n++;
  }
  return n;
}
// 技能對整體輸出的影響：約一半傷害來自技能（看戰鬥欄 2 招攻擊招＋固定招）
export const skillMul = (sv) => {
  const ids = [...skSlotsOf(sv.cls, sv.level ?? 50, sv.sl, sv.skSlots), ...SKILL_FIXED[sv.cls]].filter(k => skLvOf(sv.level ?? 50, sv.sl, k) > 0);
  if (!ids.length) return 1;
  return 1 + 0.5 * (ids.reduce((a, k) => a + skDmg(k, skLvOf(sv.level ?? 50, sv.sl, k)), 0) / ids.length - 1);
};

// ---- 裝備：每章一套（外觀不同），稀有度影響數值，強化 +N 影響數值與發光 ----
export const SLOTS = ['weapon', 'armor', 'off', 'acc'];
export const SLOT_NAME = { weapon: '武器', armor: '防具', off: '副手', acc: '飾品', wing: '翅膀' };
export const RARITY_NAME = ['普通', '精良', '稀有', '傳說'];
export const RARITY_CLS = ['r-white', 'r-blue', 'r-purple', 'r-gold'];
export const SET_NAME = ['見習', '森林守衛', '沙海', '霜晶', '星耀'];
const PIECE = { knight: { weapon: '劍', armor: '鎧甲', off: '盾', acc: '護符' }, mage: { weapon: '法杖', armor: '法袍', off: '魔法書', acc: '墜飾' } };
export const MAX_PLUS = 12;
export function itemName(it, cls) { return `${SET_NAME[it.set - 1]}${PIECE[cls][it.slot]}` + (it.plus ? ` +${it.plus}` : ''); }
const RARITY_MUL = [1, 1.2, 1.45, 1.85];
export function itemStats(it, cls) {
  const m = (RARITY_MUL[it.rarity] ?? 1) * (1 + 0.09 * it.plus), s = it.set - 1;
  switch (it.slot) {
    case 'weapon': return { atk: Math.round([8, 18, 30, 45, 68][s] * m) };
    case 'armor': return { hp: Math.round([60, 140, 240, 368, 567][s] * m), def: Math.round([3, 6, 10, 15, 24][s] * m) };
    case 'off': return cls === 'knight'
      ? { def: Math.round([4, 8, 13, 19, 29][s] * m), hp: Math.round([20, 45, 75, 113, 170][s] * m) }
      : { atk: Math.round([3, 7, 12, 16, 22][s] * m), skill: Math.round([3, 5, 7, 8, 10][s] * (1 + 0.15 * it.rarity)) };
    case 'acc': return { crit: +([2, 3, 4, 5, 6][s] + it.rarity * 1.5 + it.plus * 0.3).toFixed(1), atk: Math.round([2, 4, 7, 10, 16][s] * m) };
  }
}
export const statLabel = { atk: '攻擊', hp: '生命', def: '防禦', crit: '爆擊%', skill: '技能傷害%' };
export const itemPrice = (it) => Math.round((60 + 90 * (it.set - 1) ** 1.4) * [1, 2.2, 4.5, 9][it.rarity] * (1 + 0.25 * it.plus));
// 賣價壓扁：Ch1 基本不變，Ch5 傳說約 685（避免後期賣裝造成金幣大通膨）
export const sellPrice = (it) => it.starter && !it.plus ? 0 : Math.round((60 + 90 * (it.set - 1) ** 1.2) * [1, 1.5, 2.2, 3.2][it.rarity] * 0.4 * (1 + 0.15 * it.plus));   // 送的見習裝不能賣錢
// 強化：+1～+6 一定成功；+7 以上會失敗（失敗不掉級，只花掉材料）
export const enhanceRate = (plus) => [1, 1, 1, 1, 1, 1, 1, 0.85, 0.75, 0.65, 0.55, 0.45, 0.4][plus + 1] ?? 0;
export const enhanceCost = (it) => ({ stones: 1 + Math.floor(it.plus / 3), coins: Math.round(25 * it.set * (it.plus + 1)) });

// ---- 翅膀（第 5 欄位 'wing'：首通第 2 章 Boss 第 48 關發放，隨機 2 條詞條；首通第 4 章 Boss 第 96 關覺醒成 3 條強化詞條）----
export const WING_STAGE = 48;
export const WING_AWAKEN_STAGE = 96;
export const WING_AFFIXES = {
  dmg:   { name: '傷害',     min: 3,    max: 7,    step: 1,    unit: '%',   avg: 5 },
  aspd:  { name: '攻速',     min: 6,    max: 14,   step: 1,    unit: '%',   avg: 10 },
  def:   { name: '受傷減免', min: 3,    max: 7,    step: 1,    unit: '%',   avg: 5 },
  crit:  { name: '爆擊',     min: 5,    max: 10,   step: 1,    unit: '%',   avg: 7.5 },
  regen: { name: '每秒回血', min: 0.15, max: 0.35, step: 0.05, unit: '%',   avg: 0.25 },
  hp:    { name: '生命',     min: 6,    max: 12,   step: 1,    unit: '%',   avg: 9 },
};
// 覺醒翅膀詞條範圍（比原本高約 30%，共 3 條不重複詞條）
export const WING_AFFIXES_AWAKENED = {
  dmg:   { name: '傷害',     min: 4,    max: 9,    step: 1,    unit: '%',   avg: 6.5 },
  aspd:  { name: '攻速',     min: 8,    max: 18,   step: 1,    unit: '%',   avg: 13 },
  def:   { name: '受傷減免', min: 5,    max: 10,   step: 1,    unit: '%',   avg: 7.5 },
  crit:  { name: '爆擊',     min: 7,    max: 13,   step: 1,    unit: '%',   avg: 10 },
  regen: { name: '每秒回血', min: 0.25, max: 0.45, step: 0.05, unit: '%',   avg: 0.35 },
  hp:    { name: '生命',     min: 8,    max: 16,   step: 1,    unit: '%',   avg: 12 },
};
export const WING_REROLL = { base: 400, step: 50, cap: 700 };   // 400 起、同日每次 +50（上限 700），每日重置
export const wingRerollCost = (sv) => Math.min(WING_REROLL.cap, WING_REROLL.base + WING_REROLL.step * ((sv && sv.wingRerolls) || 0));
// 翅膀款式（暫定價格與主詞條集中於此，之後統一跑平衡時可直接調整）
export const WING_KINDS = {
  ice:    { id: 'ice',    name: '冰晶之翼', icon: '❄️', price: 0,    mainAffix: null,    dyeable: true,  forSale: false, model: 'wing_ice',    awModel: 'wing_ice_awakened', color: '#6ecbff', desc: '第 48 關通關免費獲得・可染色・隨機詞條' },
  tech:   { id: 'tech',   name: '科技機翼', icon: '⚡', price: 2000, mainAffix: 'aspd',  dyeable: false, forSale: true,  model: 'wing_tech',   awModel: null,                color: '#38d9ff', desc: '固定主詞條「攻速・冷卻」・顏色固定不可染色' },
  dragon: { id: 'dragon', name: '烈焰龍翼', icon: '🔥', price: 2000, mainAffix: 'dmg',   dyeable: false, forSale: true,  model: 'wing_dragon', awModel: null,                color: '#ff6b3d', desc: '固定主詞條「傷害加成」・顏色固定不可染色' },
  bat:    { id: 'bat',    name: '暗夜蝠翼', icon: '🦇', price: 2000, mainAffix: 'crit',  dyeable: false, forSale: true,  model: 'wing_bat',    awModel: null,                color: '#9b6bff', desc: '固定主詞條「爆擊」・顏色固定不可染色' },
  angel:  { id: 'angel',  name: '聖光羽翼', icon: '🕊️', price: 2000, mainAffix: 'regen', dyeable: false, forSale: true,  model: 'wing_angel',  awModel: null,                color: '#ffe078', desc: '固定主詞條「每秒回血」・顏色固定不可染色' },
  star:   { id: 'star',   name: '星辰幻翼', icon: '🌟', price: 2000, mainAffix: 'def',   dyeable: false, forSale: true,  model: 'wing_star',   awModel: null,                color: '#c084ff', desc: '固定主詞條「受傷減免」・顏色固定不可染色' },
};
export const WING_KIND_LIST = Object.values(WING_KINDS);
export const SHOP_WING_KINDS = WING_KIND_LIST.filter(w => w.forSale);
export const wingKindOf = (w) => (w && typeof w === 'object' && w.kind && WING_KINDS[w.kind] ? w.kind : 'ice');
export const wingKindInfo = (arg) => {
  const k = typeof arg === 'string' ? (WING_KINDS[arg] ? arg : 'ice') : wingKindOf(arg);
  return WING_KINDS[k] || WING_KINDS.ice;
};
export const wingNameOf = (kind = 'ice', awakened = false) => {
  const info = wingKindInfo(kind);
  return awakened ? `覺醒・${info.name}` : info.name;
};
export const isWingDyeable = (w) => Boolean(wingKindInfo(w).dyeable);

// ---- 寵物夥伴（首通第 1 章 Boss 第 24 關免費 3 選 1；商城可再買其他隻，整體約 +3～6% 戰力）----
export const PET_STAGE = 24;
export const PETS = {
  starling:  { id: 'starling',  name: '小星靈',   icon: '✨', move: 'fly',    starter: true,  price: 1200, color: '#ffe078', tag: '飛行・補血',       desc: '每 8 秒回復 2.5% 生命',                                 healPct: 0.025, cd: 8 },
  emberfox:  { id: 'emberfox',  name: '尾火小狐', icon: '🦊', move: 'ground', starter: true,  price: 1200, color: '#ff8a4c', tag: '奔跑・攻速＆燒傷', desc: '攻速 +3%・每 4.5 秒噴小火球（35% 攻擊，再燒傷 3 秒）',     aspd: 3, burn: 0.08, atkMul: 0.35, cd: 4.5, shotCol: '#ff9642' },
  gearegg:   { id: 'gearegg',   name: '機巧小蛋', icon: '🥚', move: 'fly',    starter: true,  price: 1200, color: '#64d8cb', tag: '懸浮・護盾＆爆擊', desc: '爆擊 +3%・每 18 秒微光護盾減免一次傷害 50%',             crit: 3, shieldMul: 0.5, cd: 18 },
  cloudpuff: { id: 'cloudpuff', name: '雲朵綿羊', icon: '☁️', move: 'ground', starter: false, price: 1500, color: '#ffc2e0', tag: '奔跑・生命＆減傷', desc: '生命 +4%・每 12 秒展開雲霧減傷 15%（持續 4 秒）',         hpPct: 4, guardMul: 0.85, guardDur: 4, cd: 12 },
  frostpen:  { id: 'frostpen',  name: '霜晶企鵝', icon: '🐧', move: 'ground', starter: false, price: 2000, color: '#78d2ff', tag: '奔跑・減傷＆緩速', desc: '受傷 -6%・每 5.5 秒丟冰珠（45% 攻擊並小範圍緩速 1.5 秒）', dr: 6, atkMul: 0.45, slow: 1.5, slowR: 2.5, cd: 5.5, shotCol: '#8ce6ff' },
  stardrake: { id: 'stardrake', name: '星輝幼龍', icon: '🐉', move: 'fly',    starter: false, price: 2600, color: '#b98cff', tag: '飛行・攻擊＆冷卻', desc: '攻擊 +4%・技能冷卻 -5%・每 4.5 秒射星光彈（55% 攻擊）',   atkPct: 4, cdr: 5, atkMul: 0.55, cd: 4.5, shotCol: '#d49eff' },
};
export const PET_LIST = Object.values(PETS);
export const STARTER_PETS = PET_LIST.filter(p => p.starter);
export const activePetOf = (sv) => (sv && sv.activePet && PETS[sv.activePet] ? PETS[sv.activePet] : null);

// ---- 外觀換色：髮色（創角免費、商城 300 金幣）與翅膀染色（商城 500 金幣）----
export const HAIR_DYE_PRICE = 300;
export const WING_DYE_PRICE = 500;
export const HAIR_COLORS = {
  sky:      { id: 'sky',      name: '天空藍', swatch: '#4ea2f2', pal: ['#1c4f9c', '#4ea2f2', '#bfe4ff'] },
  lavender: { id: 'lavender', name: '薰衣紫', swatch: '#9872e8', pal: ['#4c2f96', '#9872e8', '#e2d1ff'] },
  sakura:   { id: 'sakura',   name: '櫻花粉', swatch: '#ff9ac2', pal: ['#b84a7c', '#ff9ac2', '#ffe4f0'] },
  honey:    { id: 'honey',    name: '蜂蜜金', swatch: '#f7be45', pal: ['#b37416', '#f7be45', '#fff2b8'] },
  mint:     { id: 'mint',     name: '薄荷綠', swatch: '#5cd9ae', pal: ['#1f7a5e', '#5cd9ae', '#d4fff0'] },
  coral:    { id: 'coral',    name: '蜜桃橘', swatch: '#ff8e66', pal: ['#b54524', '#ff8e66', '#ffdfd0'] },
  cocoa:    { id: 'cocoa',    name: '可可棕', swatch: '#9e6b4f', pal: ['#4f2d1c', '#9e6b4f', '#e8c4ab'] },
  midnight: { id: 'midnight', name: '星空黑', swatch: '#495270', pal: ['#1a1e2e', '#495270', '#a6b2d6'] },
};
export const HAIR_COLOR_LIST = Object.values(HAIR_COLORS);
export const defaultHairColor = (cls) => (cls === 'mage' ? 'lavender' : 'sky');

export const WING_COLORS = {
  ice:      { id: 'ice',      name: '冰藍', swatch: '#6ecbff', pane: '#a8ecff', paneEm: '#38b6ff', deep: '#6ecbff', deepEm: '#1e8cff', frame: '#e4f8ff', frameEm: '#7ad8ff', vein: '#c8f4ff', shard: '#dff8ff', shardEm: '#5ac8ff', glow: '#78dcff' },
  sakura:   { id: 'sakura',   name: '粉櫻', swatch: '#ff8ec4', pane: '#ffc4e2', paneEm: '#ff5ca8', deep: '#ff84bd', deepEm: '#e03888', frame: '#fff0f7', frameEm: '#ffa6d2', vein: '#ffe0f0', shard: '#ffe8f4', shardEm: '#ff72b8', glow: '#ff8ec8' },
  emerald:  { id: 'emerald',  name: '翠綠', swatch: '#5ae09a', pane: '#a8ffd0', paneEm: '#28cc78', deep: '#5ae09a', deepEm: '#16a35e', frame: '#e6fff2', frameEm: '#78f0b2', vein: '#ccffe6', shard: '#e0fff0', shardEm: '#42df8e', glow: '#68eba6' },
  amethyst: { id: 'amethyst', name: '紫晶', swatch: '#b57aff', pane: '#dec2ff', paneEm: '#8f48ff', deep: '#b070ff', deepEm: '#6c2be0', frame: '#f5ecff', frameEm: '#c79aff', vein: '#ebd9ff', shard: '#f0e4ff', shardEm: '#a460ff', glow: '#ba80ff' },
  gold:     { id: 'gold',     name: '金陽', swatch: '#ffc947', pane: '#ffea9c', paneEm: '#ff9d1c', deep: '#ffc445', deepEm: '#e07800', frame: '#fff9e0', frameEm: '#ffd875', vein: '#fff2bf', shard: '#fff6d6', shardEm: '#ffb52e', glow: '#ffd05c' },
  night:    { id: 'night',    name: '暗夜', swatch: '#4b3d8f', pane: '#52429c', paneEm: '#3b2085', deep: '#281f54', deepEm: '#5a28b8', frame: '#a698e6', frameEm: '#7552d9', vein: '#b49cff', shard: '#7c63d6', shardEm: '#6a3be0', glow: '#7a52ff' },
};
export const WING_COLOR_LIST = Object.values(WING_COLORS);
function rollOneWingAffix(k, awakened = false) {
  const tbl = awakened ? WING_AFFIXES_AWAKENED : WING_AFFIXES;
  const a = tbl[k], steps = Math.round((a.max - a.min) / a.step);
  const v = +(a.min + Math.floor(Math.random() * (steps + 1)) * a.step).toFixed(2);
  return { k, v };
}
function wingAffixSig(list) {
  if (!Array.isArray(list)) return '';
  return list.map(a => `${a.k}:${a.v}`).sort().join('|');
}
function generateWingAffixes(awakened = false, prevAffixes = null, kind = 'ice') {
  const tbl = awakened ? WING_AFFIXES_AWAKENED : WING_AFFIXES;
  const info = wingKindInfo(kind);
  const mainK = info.mainAffix && tbl[info.mainAffix] ? info.mainAffix : null;
  const total = awakened ? 3 : 2;
  const prevSig = prevAffixes ? wingAffixSig(prevAffixes) : '';
  let out = [];
  for (let tries = 0; tries < 6; tries++) {
    if (mainK) {
      const rest = Object.keys(tbl).filter(k => k !== mainK);
      for (let i = rest.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [rest[i], rest[j]] = [rest[j], rest[i]]; }
      out = [rollOneWingAffix(mainK, awakened), ...rest.slice(0, total - 1).map(k => rollOneWingAffix(k, awakened))];
    } else {
      const keys = Object.keys(tbl);
      for (let i = keys.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [keys[i], keys[j]] = [keys[j], keys[i]]; }
      out = keys.slice(0, total).map(k => rollOneWingAffix(k, awakened));
    }
    if (!prevSig || wingAffixSig(out) !== prevSig) break;
  }
  return out;
}
function sanitizeWingPending(raw, wing) {
  if (!wing || !raw) return null;
  const wKind = wingKindOf(wing);
  if (!Array.isArray(raw) && raw.kind && raw.kind !== wKind) return null;
  const arr = Array.isArray(raw) ? raw : (Array.isArray(raw.affixes) ? raw.affixes : null);
  if (!arr || !arr.length) return null;
  const aw = !!wing.awakened;
  const tbl = aw ? WING_AFFIXES_AWAKENED : WING_AFFIXES;
  const seen = new Set(), out = [];
  for (const a of arr) {
    if (!a || !tbl[a.k] || seen.has(a.k)) continue;
    const v = Number(a.v);
    if (!Number.isFinite(v) || v <= 0) continue;
    seen.add(a.k);
    out.push({ k: a.k, v: +v.toFixed(2) });
  }
  const mainK = wingKindInfo(wKind).mainAffix;
  if (mainK && tbl[mainK]) {
    const mi = out.findIndex(x => x.k === mainK);
    if (mi < 0) return null;
    if (mi > 0) { const [m] = out.splice(mi, 1); out.unshift(m); }
  }
  if (!out.length) return null;
  return { kind: wKind, affixes: out, awakened: aw };
}
export function getWingPending(sv) {
  if (!sv || !sv.equip || !sv.equip.wing || !sv.wingPending) return null;
  const norm = sanitizeWingPending(sv.wingPending, sv.equip.wing);
  return norm ? norm.affixes : null;
}
export const hasWingPending = (sv) => Boolean(getWingPending(sv));
export function rollWingAffixes(arg = false, kind = 'ice') {
  if (arg && typeof arg === 'object' && arg.equip) {
    const sv = arg, w = sv.equip.wing;
    if (!w) return null;
    const existing = getWingPending(sv);
    if (existing) return existing;
    const free = (sv.freeWingRerolls || 0) > 0;
    const cost = wingRerollCost(sv);
    if (!free && (sv.coins || 0) < cost) return null;
    const aw = !!w.awakened;
    const wKind = wingKindOf(w);
    if (free) sv.freeWingRerolls -= 1;
    else { sv.coins -= cost; sv.wingRerolls = (sv.wingRerolls || 0) + 1; }
    const next = generateWingAffixes(aw, w.affixes, wKind);
    sv.wingPending = { kind: wKind, affixes: next.map(x => ({ k: x.k, v: x.v })), awakened: aw };
    return next;
  }
  return generateWingAffixes(Boolean(arg), null, kind);
}
export function applyWingPending(sv, keepNew = false) {
  if (!sv) return null;
  const pending = getWingPending(sv);
  if (!pending || !sv.equip || !sv.equip.wing) { sv.wingPending = null; return null; }
  if (keepNew) sv.equip.wing.affixes = pending.map(x => ({ k: x.k, v: x.v }));
  sv.wingPending = null;
  return sv.equip.wing.affixes;
}
export function rerollWing(sv) {
  const next = rollWingAffixes(sv);
  if (!next) return null;
  return applyWingPending(sv, true);
}
export function calcWingPower(st) {
  const off = Math.max(1, st.atk || 1)
    * (1 + (st.dmgPct || 0) / 100)
    * (1 + Math.min(100, st.crit || 0) / 100 * 0.6)
    * (1 + (st.aspd || 0) / 100 * 0.5)
    * (1 / (1 - Math.min(40, st.cdr || 0) / 100 * 0.4));
  const surv = (Math.max(1, st.hp || 1) / (1 - Math.min(35, st.dr || 0) / 100))
    * (1 + (st.regen || 0) / 100 * 35);
  return Math.sqrt(off * surv);
}
const WING_CMP_FIELDS = [
  { k: 'hp',     label: '生命',     unit: '',  dp: 0 },
  { k: 'atk',    label: '攻擊',     unit: '',  dp: 0 },
  { k: 'def',    label: '防禦',     unit: '',  dp: 0 },
  { k: 'dmgPct', label: '傷害加成', unit: '%', dp: 1 },
  { k: 'aspd',   label: '攻速',     unit: '%', dp: 1 },
  { k: 'cdr',    label: '冷卻縮短', unit: '%', dp: 1 },
  { k: 'crit',   label: '爆擊',     unit: '%', dp: 1 },
  { k: 'dr',     label: '受傷減免', unit: '%', dp: 1 },
  { k: 'regen',  label: '每秒回血', unit: '%', dp: 2 },
];
export function compareWingAffixes(sv, newAffixes) {
  const oldSt = calcStats(sv);
  const w = sv && sv.equip && sv.equip.wing;
  const altSv = w ? { ...sv, equip: { ...sv.equip, wing: { ...w, affixes: newAffixes } } } : sv;
  const newSt = calcStats(altSv);
  const oldPower = calcWingPower(oldSt);
  const newPower = calcWingPower(newSt);
  const powerPct = oldPower > 0 ? +((newPower / oldPower - 1) * 100).toFixed(1) : 0;
  const diffs = [];
  for (const f of WING_CMP_FIELDS) {
    const d = +(((newSt[f.k] || 0) - (oldSt[f.k] || 0)).toFixed(f.dp));
    if (d !== 0) diffs.push({ k: f.k, label: f.label, delta: d, unit: f.unit });
  }
  return { oldSt, newSt, oldPower, newPower, powerPct, diffs };
}
export function makeWing(affixes = null, awakened = false, kind = 'ice') {
  const k = WING_KINDS[kind] ? kind : 'ice';
  const aw = !!awakened;
  return {
    id: ++uid, slot: 'wing', kind: k,
    name: wingNameOf(k, aw),
    awakened: aw,
    affixes: affixes ? affixes.map(x => ({ ...x })) : generateWingAffixes(aw, null, k),
  };
}
function upgradeWingToAwakened(w) {
  if (!w || typeof w !== 'object') return w;
  const k = wingKindOf(w);
  const info = wingKindInfo(k);
  const mainK = info.mainAffix && WING_AFFIXES_AWAKENED[info.mainAffix] ? info.mainAffix : null;
  w.kind = k;
  const alreadyAw = !!w.awakened && Array.isArray(w.affixes) && w.affixes.length >= 3
    && w.affixes.every(a => a && WING_AFFIXES_AWAKENED[a.k] && a.v >= WING_AFFIXES_AWAKENED[a.k].min && a.v <= WING_AFFIXES_AWAKENED[a.k].max)
    && (!mainK || (w.affixes[0] && w.affixes[0].k === mainK));
  if (alreadyAw) {
    w.name = wingNameOf(k, true);
    return w;
  }
  const used = new Set(), upgraded = [];
  for (const a of (w.affixes || [])) {
    const d = WING_AFFIXES_AWAKENED[a.k];
    if (!d || used.has(a.k)) continue;
    used.add(a.k);
    const scaled = w.awakened ? a.v : Math.round((a.v * 1.3) / d.step) * d.step;
    const v = +Math.max(d.min, Math.min(d.max, scaled)).toFixed(2);
    upgraded.push({ k: a.k, v });
  }
  if (mainK) {
    const mi = upgraded.findIndex(x => x.k === mainK);
    if (mi > 0) { const [m] = upgraded.splice(mi, 1); upgraded.unshift(m); }
    else if (mi < 0) { used.add(mainK); upgraded.unshift(rollOneWingAffix(mainK, true)); }
  }
  const rem = Object.keys(WING_AFFIXES_AWAKENED).filter(x => !used.has(x));
  for (let i = rem.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [rem[i], rem[j]] = [rem[j], rem[i]]; }
  while (upgraded.length < 3 && rem.length) upgraded.push(rollOneWingAffix(rem.pop(), true));
  w.awakened = true;
  w.name = wingNameOf(k, true);
  w.affixes = upgraded.slice(0, 3);
  return w;
}
export function awakenWing(sv) {
  if (!sv.equip.wing) {
    sv.equip.wing = makeWing(null, true, 'ice');
    sv.wingGot = true;
    sv.wingAwakened = true;
  } else {
    upgradeWingToAwakened(sv.equip.wing);
  }
  if (Array.isArray(sv.wingBag)) {
    for (const bw of sv.wingBag) upgradeWingToAwakened(bw);
  }
  sv.wingAwakened = true;
  sv.wingPending = null;
  return sv.equip.wing;
}
export function ownedWings(sv) {
  const out = [];
  if (sv && sv.equip && sv.equip.wing) out.push(sv.equip.wing);
  if (sv && Array.isArray(sv.wingBag)) {
    for (const w of sv.wingBag) if (w && typeof w === 'object') out.push(w);
  }
  return out;
}
export function hasWingKind(sv, kind) {
  return ownedWings(sv).some(w => wingKindOf(w) === kind);
}
export function canBuyWing(sv, kind) {
  const info = WING_KINDS[kind];
  if (!sv || !info || !info.forSale) return false;
  if (!sv.wingGot) return false;
  if (hasWingKind(sv, kind)) return false;
  return (sv.coins || 0) >= info.price;
}
export function buyWing(sv, kind) {
  if (!canBuyWing(sv, kind)) return null;
  const info = WING_KINDS[kind];
  sv.coins -= info.price;
  const w = makeWing(null, !!sv.wingAwakened, kind);
  if (!Array.isArray(sv.wingBag)) sv.wingBag = [];
  if (sv.equip && sv.equip.wing) {
    const oldK = wingKindOf(sv.equip.wing);
    if (!sv.wingBag.some(x => wingKindOf(x) === oldK)) sv.wingBag.push(sv.equip.wing);
  }
  sv.equip.wing = w;
  sv.wingPending = null;
  return w;
}
export function equipWing(sv, kind) {
  if (!sv || !WING_KINDS[kind]) return null;
  if (sv.equip && sv.equip.wing && wingKindOf(sv.equip.wing) === kind) return sv.equip.wing;
  if (!Array.isArray(sv.wingBag)) return null;
  const idx = sv.wingBag.findIndex(w => w && wingKindOf(w) === kind);
  if (idx < 0) return null;
  const [next] = sv.wingBag.splice(idx, 1);
  if (sv.equip && sv.equip.wing) sv.wingBag.push(sv.equip.wing);
  sv.equip.wing = next;
  sv.wingPending = null;
  return next;
}
export function makeAvgWing(awakened = false) {
  if (awakened) {
    // 平衡測試用平均值覺醒翅膀：傷害 +6%、生命 +12%、爆擊 +10%（3 條強化詞條）
    return makeWing([{ k: 'dmg', v: 6 }, { k: 'hp', v: 12 }, { k: 'crit', v: 10 }], true);
  }
  // 平衡測試用平均值翅膀：傷害 +5%（攻）、生命 +9%（防），合計約強化整體戰力 9%
  return makeWing([{ k: 'dmg', v: WING_AFFIXES.dmg.avg }, { k: 'hp', v: WING_AFFIXES.hp.avg }], false);
}
export function formatWingAffix(a) {
  const d = WING_AFFIXES[a.k];
  if (!d) return '';
  if (a.k === 'regen' || a.k === 'def') return `${d.name} ${a.v}${d.unit}`;
  if (a.k === 'aspd') return `${d.name} +${a.v}${d.unit}・冷卻 -${+(a.v * 0.5).toFixed(1)}%`;
  return `${d.name} +${a.v}${d.unit}`;
}
export const wingAffixText = (w) => (w && Array.isArray(w.affixes) ? w.affixes.map(formatWingAffix).filter(Boolean).join('・') : '');

// ---- 掉落 ----
let uid = 1;
export function makeItem(slot, set, rarity = 0, plus = 0, starter = false) { const it = { id: ++uid, slot, set, rarity, plus }; if (starter) it.starter = true; return it; }
// 全破後 Boss 挑戰裝備稀有度權重表（普通 / 精良 / 稀有 / 傳說），依星級提高傳說掉率
export const CHALLENGE_DROP_RARITY = {
  clear: {
    1: [0, 15, 40, 45],   // ★1：精良 15% / 稀有 40% / 傳說 45%（全破後補齊 Ch5 全身傳說）
    2: [0, 10, 35, 55],   // ★2：精良 10% / 稀有 35% / 傳說 55%
    3: [0, 5, 30, 65],    // ★3：精良 5% / 稀有 30% / 傳說 65%
  },
  field: {
    1: [0, 15, 40, 45],   // ★1：精良 15% / 稀有 40% / 傳說 45%
    2: [0, 10, 35, 55],   // ★2：精良 10% / 稀有 35% / 傳說 55%
    3: [0, 5, 30, 65],    // ★3：精良 5% / 稀有 30% / 傳說 65%
  },
};
export function rollRarePlusDrop(stage) {
  const rarity = Math.random() < 0.18 ? 3 : 2;
  const slot = SLOTS[(Math.random() * 4) | 0];
  return makeItem(slot, chapterOf(stage), rarity);
}
export function rollDrop(stage, practice = false, chalStar = 0) {
  const star = chalStar ? Math.max(1, Math.min(3, Math.round(chalStar))) : 0;
  const boss = isBossStage(stage) && !practice;
  const w = star ? CHALLENGE_DROP_RARITY.clear[star] : (boss ? [0, 45, 40, 15] : [55, 32, 10, 3]);   // 練功一律一般掉率（防刷 Boss）
  let r = Math.random() * 100, rarity = 0; for (; rarity < 3; rarity++) { if ((r -= w[rarity]) < 0) break; }
  const slot = SLOTS[(Math.random() * 4) | 0];
  return makeItem(slot, chapterOf(stage), Math.min(3, rarity));
}
// 精英怪／Boss 清場地上額外掉寶（原本過關掉寶 rollDrop 不變）
// 練功規則開關（方便日後調整）：
//   practiceEnabled: false 可關閉練功地上額外掉寶
//   practiceAsElite: true 時練功打 Boss 改走精英掉率（防重刷 Boss）
//   practiceDailyLimit: 0 表示不限次數；>0 例如 1 表示每天練功前 N 場才給地上額外掉寶
export const FIELD_DROP_CFG = {
  practiceEnabled: true,
  practiceAsElite: true,          // 練功打 Boss 改走精英掉率（防重刷 Boss）
  practiceDailyLimit: 0,
  farmDecay: 0.5,                 // 同一關今日重刷每次額外掉寶率減半（100% → 50% → 25%…）
  eliteCount: [[1, 90], [2, 8], [3, 2]],
  eliteRarity: [55, 34, 9.5, 1.5],  // 普通 55 / 精良 34 / 稀有 9.5 / 傳說 1.5
  bossCount: [[1, 65], [2, 35]],
  bossRarity: [0, 55, 35, 10],      // Boss 不掉普通：精良 55 / 稀有 35 / 傳說 10
  chalCount: [[2, 80], [3, 20]],    // 全破星龍挑戰地上掉寶件數（維持高掉落以補齊滿裝）
};
export const farmCount = (stage, sv) => (sv && sv.farm && sv.farm[stage]) || 0;
export const farmDropRate = (stage, sv) => Math.pow(FIELD_DROP_CFG.farmDecay, farmCount(stage, sv));
export function recordFarm(stage, sv) {
  if (!sv) return 0;
  if (!sv.farm || typeof sv.farm !== 'object') sv.farm = {};
  sv.farm[stage] = (sv.farm[stage] || 0) + 1;
  return sv.farm[stage];
}
function rollWeightedCount(pairs) {
  let r = Math.random() * 100;
  for (const [n, p] of pairs) { if ((r -= p) < 0) return n; }
  return pairs[pairs.length - 1][0];
}
function rollWeightedRarity(w) {
  let r = Math.random() * 100, rarity = 0;
  for (; rarity < 3; rarity++) { if ((r -= w[rarity]) < 0) break; }
  return Math.min(3, rarity);
}
export function rollFieldDrops(stage, practice = false, sv = null, chalStar = 0) {
  const cfg = FIELD_DROP_CFG;
  const star = chalStar ? Math.max(1, Math.min(3, Math.round(chalStar))) : 0;
  if (practice && !star) {
    if (!cfg.practiceEnabled) return [];
    if (cfg.practiceDailyLimit > 0 && sv && (sv.practiceLootUsed || 0) >= cfg.practiceDailyLimit) return [];
    const rate = farmDropRate(stage, sv);
    if (rate < 1 && Math.random() >= rate) return [];
  }
  const boss = star > 0 || (isBossStage(stage) && !(practice && cfg.practiceAsElite));
  const count = rollWeightedCount(star > 0 ? cfg.chalCount : (boss ? cfg.bossCount : cfg.eliteCount));
  const w = star ? CHALLENGE_DROP_RARITY.field[star] : (boss ? cfg.bossRarity : cfg.eliteRarity);
  const set = chapterOf(stage), out = [];
  for (let i = 0; i < count; i++) {
    const slot = SLOTS[(Math.random() * 4) | 0];
    out.push(makeItem(slot, set, rollWeightedRarity(w)));
  }
  return out;
}

// ---- 無盡練功：當天主線打完（或今天打不了）才開，一波比一波多、一波比一波強，可以一直重來到時間用完 ----
// 每過一波給一點經驗／金幣（一天最多約一關的 60%），第 10、15、20、25… 波有里程碑獎勵（每天每個一次），不推進主線
export const ENDLESS = { capFrac: 0.6, perWave: 0.03, grow: 0.03, hpGrow: 0.05, atkGrow: 0.03, warn: 30, hardStop: 120 };
export const ENDLESS_MS = {   // 里程碑：金幣是一關金幣的幾成＋一件裝備（稀有度權重 普通/精良/稀有/傳說）＋強化石
  10: { coins: 0.1, rar: [45, 43, 11, 1], stones: 0 },
  15: { coins: 0.15, rar: [0, 64, 34, 2], stones: 1 },
  20: { coins: 0.2, rar: [0, 0, 92, 8], stones: 1 },
  25: { coins: 0.25, rar: [0, 0, 78, 22], stones: 2 },
};
export const endlessStage = (sv) => Math.max(1, Math.min(STAGES, sv.cleared || 1));
const eDay = (sv) => (sv.endless && sv.endless.day === sv.day ? sv.endless : (sv.endless = { day: sv.day, exp: 0, coins: 0, ms: [] }));
export function endlessWaveReward(sv, n) {
  const base = stageReward(endlessStage(sv), true), g = eDay(sv), f = ENDLESS.perWave * (1 + ENDLESS.grow * (n - 1));
  const exp = Math.max(0, Math.min(Math.round(base.exp * f), Math.round(base.exp * ENDLESS.capFrac) - g.exp));
  const coins = Math.max(0, Math.min(Math.round(base.coins * f), Math.round(base.coins * ENDLESS.capFrac) - g.coins));
  g.exp += exp; g.coins += coins;
  return { exp, coins };
}
export function endlessMilestone(sv, n) {
  if (n < 10 || n % 5) return null;
  const g = eDay(sv); if (g.ms.includes(n)) return null;
  g.ms.push(n);
  const cfg = ENDLESS_MS[Math.min(25, n)], st = endlessStage(sv);
  return { n, coins: Math.round(stageReward(st, true).coins * cfg.coins), stones: cfg.stones, item: makeItem(SLOTS[(Math.random() * 4) | 0], chapterOf(st), rollWeightedRarity(cfg.rar)) };
}

// ---- 全破後 Boss 挑戰：用第 120 關的強度，再依星級加強；不套「跟著孩子強度微調」----
export const CHALLENGE = [{ hp: 1.2, atk: 1.15, rw: 1.5 }, { hp: 1.5, atk: 1.3, rw: 2 }, { hp: 2, atk: 1.5, rw: 3 }];

// ---- 強化石價格：依章節上升 ----
export const STONE_PRICES = [100, 150, 240, 340, 420];   // 第 1～5 章單顆強化石價格
export const stonePrice = (stage) => STONE_PRICES[chapterOf(stage) - 1] ?? STONE_PRICES[0];

// ---- 回復血罐（營地商店購買、戰鬥中喝；最多持有 3 瓶、回 30% 生命、冷卻 30 秒、價格隨章節上升）----
export const POTION = {
  maxCarry: 3,
  healPct: 0.30,
  cd: 30,
  prices: [80, 130, 190, 250, 320],   // 第 1～5 章單瓶價格
};
export const potionPrice = (stage) => POTION.prices[chapterOf(stage) - 1] ?? POTION.prices[0];
export function shopItems(stage) {
  const set = chapterOf(stage);
  return SLOTS.flatMap(slot => [0, 1].map(rarity => ({ slot, set, rarity, plus: 0 })));
}


// ---- 進階轉職：Lv20 一轉（自選路線）、Lv35 二轉；不算進怪物強度（轉職就是真的變強）----
export const ADV_LV = [20, 35];
export const ADV = {
  knight: {
    paladin: { name: ['聖騎士', '光輝聖騎士'], icon: '🛡️', color: '#ffe066', tag: '守護型：血厚、格擋回血、盾擊烈焰聖劍更強',
      t: ['生命 +8%、防禦 +10%、攻擊 +8%｜完美格擋回 5% 生命｜盾擊衝鋒、烈焰劍痕、聖劍審判傷害 +25%', '生命 +15%、防禦 +18%、攻擊 +12%｜受傷 -8%｜第 3 刀放出大聖光波'],
      mul: [{ hp: 1.08, def: 1.10, atk: 1.08 }, { hp: 1.15, def: 1.18, atk: 1.12 }] },
    berserker: { name: ['狂戰士', '怒焰狂戰士'], icon: '🔥', color: '#ff5a3c', tag: '猛攻型：越受傷越猛、打怪吸血',
      t: ['攻擊 +10%、爆擊 +8%｜生命越低攻擊越高（最多 +30%）｜旋風斬、破甲重斬傷害 +25%', '攻擊 +14%、爆擊 +10%｜打倒怪物回 4% 生命｜旋風斬變火焰龍捲（再 +15%）'],
      mul: [{ atk: 1.10, crit: 8 }, { atk: 1.14, crit: 10 }] },
  },
  mage: {
    elem: { name: ['元素大法師', '元素賢者'], icon: '☄️', color: '#ff8a3d', tag: '爆發型：元素攻擊招更強、普攻會爆炸',
      t: ['攻擊 +6%、技能傷害 +10%｜4 招攻擊招傷害 +16%｜普攻命中小爆炸', '攻擊 +12%、技能傷害 +15%｜火焰爆裂多一顆隕石｜冰霜新星冰凍更久'],
      mul: [{ atk: 1.06, skill: 10 }, { atk: 1.12, skill: 15 }] },
    star: { name: ['星辰祭司', '星辰大祭司'], icon: '🌟', color: '#c58cff', tag: '守護型：血厚、冷卻快、自動星盾',
      t: ['生命 +12%、攻擊 +5%、技能傷害 +6%、冷卻 -8%｜治癒之光多回 8%｜普攻穿透 2 隻', '生命 +18%、攻擊 +8%、技能傷害 +10%、冷卻 -12%｜每 16 秒自動星盾擋下一次沒格擋到的攻擊｜星隕風暴多 2 顆'],
      mul: [{ hp: 1.12, atk: 1.05, skill: 6, cdr: 8 }, { hp: 1.18, atk: 1.08, skill: 10, cdr: 12 }] },
  },
};
export const advTier = (sv) => (sv.adv && ADV[sv.cls] && ADV[sv.cls][sv.adv] ? Math.max(1, Math.min(2, sv.advT || 1)) : 0);
export const advName = (sv) => { const t = advTier(sv); return t ? ADV[sv.cls][sv.adv].name[t - 1] : (sv.cls === 'knight' ? '劍士' : '法師'); };
export const canAdv = (sv) => advTier(sv) === 0 ? sv.level >= ADV_LV[0] : advTier(sv) === 1 && sv.level >= ADV_LV[1];
export function doAdvance(sv, path) {        // 一轉（選路線）或二轉；也用來免費改路線（保留轉數）
  const t = advTier(sv);
  if (path && ADV[sv.cls][path] && sv.level >= ADV_LV[0]) { sv.adv = path; sv.advT = Math.max(1, t); return true; }
  if (t === 1 && sv.level >= ADV_LV[1]) { sv.advT = 2; return true; }
  return false;
}

// ---- 角色數值 ----
const BASE = { knight: { hp: 540, atk: 27, def: 13 }, mage: { hp: 470, atk: 27, def: 11 } };
// 怪物強度計算用的固定基準常數（沿用原始 1 級與一轉基準，確保調整職業／轉職數值不連動大幅改動 enemyScale）
const REF1 = { knight: { hp: 560, atk: 24, def: 14 }, mage: { hp: 360, atk: 27, def: 6 } };
const REF_ADV = {
  knight: { paladin: { mul: [{ hp: 1.15, def: 1.15 }, { hp: 1.25, def: 1.25 }] } },
  mage: { elem: { mul: [{ skill: 10 }, { skill: 15 }] } },
};
export function calcStats(sv, baseTbl = BASE, advTbl = ADV) {
  const b = baseTbl[sv.cls], L = sv.level - 1, st = sv.stats;
  const out = {
    hp: b.hp + 18 * L + 14 * st.vit, atk: b.atk + 0.6 * L, def: b.def + 0.5 * L + 0.4 * st.vit,
    crit: 10 + 0.5 * st.agi, cdr: Math.min(30, 0.5 * st.agi), skill: Math.min(35, st.int * 1),
    dmgPct: 0, aspd: 0, regen: 0, dr: 0,
  };
  out.atk += sv.cls === 'knight' ? 2 * st.str + st.int : st.str + 2 * st.int;
  for (const slot of SLOTS) {
    const it = sv.equip[slot]; if (!it) continue;
    const s = itemStats(it, sv.cls);
    for (const k in s) out[k] = (out[k] || 0) + s[k];
  }
  const t = advTier(sv);
  if (t && advTbl[sv.cls] && advTbl[sv.cls][sv.adv]) {
    const m = advTbl[sv.cls][sv.adv].mul[t - 1];
    for (const k of ['hp', 'atk', 'def']) if (m[k]) out[k] *= m[k];
    for (const k of ['crit', 'skill', 'cdr']) if (m[k]) out[k] += m[k];
    out.cdr = Math.min(40, out.cdr);
  }
  const wing = sv.equip && sv.equip.wing;
  if (wing && Array.isArray(wing.affixes)) {
    for (const { k, v } of wing.affixes) {
      if (k === 'hp') out.hp *= 1 + v / 100;
      else if (k === 'def') out.dr += Math.min(10, v);
      else if (k === 'crit') out.crit += v;
      else if (k === 'dmg') out.dmgPct += v;
      else if (k === 'aspd') { out.aspd += v; out.cdr = Math.min(40, +(out.cdr + v * 0.5).toFixed(1)); }
      else if (k === 'regen') out.regen += v;
    }
  }
  const pet = activePetOf(sv);
  if (pet) {
    if (pet.hpPct) out.hp *= 1 + pet.hpPct / 100;
    if (pet.atkPct) out.atk *= 1 + pet.atkPct / 100;
    if (pet.defPct) out.def *= 1 + pet.defPct / 100;
    if (pet.crit) out.crit += pet.crit;
    if (pet.aspd) out.aspd += pet.aspd;
    if (pet.cdr) out.cdr = Math.min(40, +(out.cdr + pet.cdr).toFixed(1));
    if (pet.dr) out.dr += pet.dr;
  }
  out.dr = Math.min(35, +out.dr.toFixed(1));
  // 保底祝福：同一關連續失敗，每次 +10%（最多 +50%）
  const bless = 1 + 0.1 * Math.min(5, sv.fails || 0);
  out.bless = bless;
  out.hp = Math.round(out.hp * bless); out.atk = Math.round(out.atk * bless); out.def = Math.round(out.def * bless);
  return out;
}

// 合作模式用：從存檔算出可傳給隊友的角色外觀與戰鬥數值物件（純資料、可 JSON 序列化）
export function coopProfileStats(sv) {
  const st = calcStats(sv);
  const cls = sv.cls;
  const ids = SKILL_IDS[cls] || [];
  const sl = {};
  for (const k of ids) sl[k] = skLv(sv, k);
  const equip = {};
  for (const slot of SLOTS) {
    const it = sv.equip && sv.equip[slot];
    if (it) equip[slot] = { slot: it.slot, set: it.set, rarity: it.rarity, plus: it.plus };
  }
  if (sv.equip && sv.equip.wing) {
    equip.wing = {
      slot: 'wing',
      kind: wingKindOf(sv.equip.wing),
      awakened: !!sv.equip.wing.awakened,
      affixes: Array.isArray(sv.equip.wing.affixes) ? sv.equip.wing.affixes.map(x => ({ k: x.k, v: x.v })) : [],
    };
  }
  const at = advTier(sv);
  const titleId = sv.title && isAchvUnlocked(sv, sv.title) ? sv.title : '';
  const auraId = sv.auraStyle && isAuraUnlocked(sv, sv.auraStyle) ? sv.auraStyle : '';
  return {
    cls,
    clsName: cls === 'knight' ? '劍士' : '法師',
    lv: sv.level,
    adv: at ? sv.adv : '',
    advT: at,
    advName: advName(sv),
    stage: sv.stage,
    cleared: sv.cleared || 0,
    hairColor: sv.hairColor || defaultHairColor(cls),
    wingColor: sv.wingColor || 'ice',
    activePet: sv.activePet && PETS[sv.activePet] ? sv.activePet : '',
    title: titleId,
    titleText: titleId ? titleNameById(titleId) : '',
    auraStyle: auraId,
    equip,
    sl,
    skSlots: skSlotsOf(cls, sv.level, sv.sl, sv.skSlots),
    stats: { ...st },
  };
}

// ---- 第 3 章結束（第 72 關首通）解鎖夥伴召喚：另一職業、等級 = 主角等級 - 15（最少 1）、目前章節普通裝 ----
export const SUMMON_STAGE = 72;
export const SUMMON_LV_DIFF = 15;
export const canSummon = (sv) => Boolean(sv && sv.summonGot);
export function summonStats(sv, stage) {
  const cls = sv.cls === 'knight' ? 'mage' : 'knight';
  const level = Math.max(1, sv.level - SUMMON_LV_DIFF);
  const pts = (level - 1) * STAT_PER_LV, main = Math.round(pts * 0.6), vit = pts - main;
  const set = chapterOf(stage), equip = {};
  for (const slot of SLOTS) equip[slot] = { slot, set, rarity: 0, plus: 0 };
  const st = calcStats({ cls, level, stats: { str: cls === 'knight' ? main : 0, int: cls === 'mage' ? main : 0, vit, agi: 0 }, equip, fails: 0, adv: null, advT: 0 });
  return { cls, level, equip, ...st };
}

// ---- 怪物強度（固定難度）：依固定基準表 REF_SCALE_PLUS 算 enemyScale，確保調整參考檔位不連動改動怪物基準 ----
const REF_SCALE_PLUS = [7, 8, 9, 10, 10];
const REF_END_PLUS = { base: [6, 7, 7, 8, 8], mid: [9, 10, 10, 10, 10] };
function refLevel(stage) {
  let lv = 1, exp = 0;
  for (let s = 1; s < stage; s++) { exp += Math.round(stageReward(s, true).exp * 1.15); while (lv < MAX_LV && exp >= expNeed(lv)) { exp -= expNeed(lv); lv++; } }
  return lv;
}
// 參考角色的技能：開局點數＋到這關為止拿到的技能點，自動配
function refSkills(stage, cls, lv) {
  let sp = 2; for (let s = 1; s < stage; s++) sp += stageReward(s, true).sp;
  const sv = { cls, level: lv, skillPts: sp, sl: {} }; autoSkills(sv); return sv.sl;
}
export const refSkillMul = (stage, cls) => { const level = refLevel(stage); return skillMul({ cls, level, sl: refSkills(stage, cls, level) }); };
// 參考角色存檔：tier = 'base'（運氣差：1 傳說 +8～+9）／'mid'（認真玩：2～3 傳說 +10）／'max'（滿裝：全傳說 +12）
export function refProfile(stage, cls, tier = 'base') {
  const tName = tier === 'mid' || tier === 'max' ? tier : 'base';
  const lv = refLevel(stage);
  const pts = (lv - 1) * STAT_PER_LV, main = Math.round(pts * 0.6);
  const c = chapterOf(stage), rel = relOf(stage), t = (rel - 1) / (CH_LEN - 1);
  const sv = newSave(cls);
  sv.level = lv; sv.stage = stage; sv.skillPts = 0; sv.sl = refSkills(stage, cls, lv);
  sv.stats = { str: cls === 'knight' ? main : 0, int: cls === 'mage' ? main : 0, vit: pts - main, agi: 0 };
  if (lv >= ADV_LV[0]) { sv.adv = Object.keys(ADV[cls])[0]; sv.advT = lv >= ADV_LV[1] ? 2 : 1; }
  if (tName === 'max') {
    for (const slot of SLOTS) sv.equip[slot] = makeItem(slot, c, 3, MAX_PLUS);
  } else {
    const ends = REF_END_PLUS[tName];
    const prevEnd = c === 1 ? 3 : ends[c - 2];
    const start = prevEnd - 3;
    const plus = Math.round(start + (ends[c - 1] - start) * t);
    const legs = tName === 'mid'
      ? (c <= 2 ? ['weapon', 'acc'] : ['weapon', 'acc', 'off'])
      : (rel >= 12 ? ['acc'] : []);
    const baseRar = tName === 'mid' ? 2 : 1;
    for (const slot of SLOTS) sv.equip[slot] = makeItem(slot, c, legs.includes(slot) ? 3 : baseRar, plus);
  }
  if (stage > PET_STAGE) { sv.petPicked = true; sv.pets = ['starling']; sv.activePet = 'starling'; }
  if (stage > WING_AWAKEN_STAGE) { sv.equip.wing = makeAvgWing(true); sv.wingGot = true; sv.wingAwakened = true; }
  else if (stage > WING_STAGE) { sv.equip.wing = makeAvgWing(false); sv.wingGot = true; }
  if (stage > SUMMON_STAGE) { sv.summonGot = true; }
  return sv;
}
function refPlayer(stage, cls) {
  const sv = refProfile(stage, cls, 'base');
  const set = chapterOf(stage), rel = relOf(stage), t = (rel - 1) / (CH_LEN - 1);
  const prevEnd = set === 1 ? 3 : REF_SCALE_PLUS[set - 2];
  const scPlus = Math.round((prevEnd - 3) + (REF_SCALE_PLUS[set - 1] - (prevEnd - 3)) * t);
  // 基準怪物強度只用固定精良（rarity=1）與固定 REF_SCALE_PLUS 計算，避免被裝備檔位微調連動放大
  const eq = { wing: sv.equip.wing };
  for (const slot of SLOTS) eq[slot] = { slot, set, rarity: 1, plus: scPlus };
  const now = calcStats({ ...sv, equip: eq }, REF1, REF_ADV);
  if (set === 1 || rel > 6) return now;
  // 換章前 6 關：還穿著上一章終點的裝備，慢慢換新 → 怪物強度平滑上升，不會一進新章就暴增
  const pPlus = REF_SCALE_PLUS[set - 2];
  const eq0 = { wing: sv.equip.wing };
  for (const slot of SLOTS) eq0[slot] = { slot, set: set - 1, rarity: 1, plus: pPlus };
  const old = calcStats({ ...sv, equip: eq0 }, REF1, REF_ADV), k = (rel - 1) / 6, out = {};
  for (const key in now) out[key] = old[key] + (now[key] - old[key]) * k;
  return out;
}
// 強化值繼承：同章（同 set）裝備互換不論稀有度完整保留；不同章裝備強化 -3（最低 0）；僅在目標值大於新裝備原本強化時生效
export function inheritPlus(oldIt, newIt) {
  if (!oldIt || !newIt) return 0;
  const target = newIt.set === oldIt.set ? oldIt.plus : Math.max(0, oldIt.plus - 3);
  return target > newIt.plus ? target : 0;
}
export function refSave(stage, cls) {   // 測試與試玩用：基準（base）角色的存檔
  return refProfile(stage, cls, 'base');
}
export function enemyScale(stage) {
  // 怪物原始數值是照「沒裝備的 1 級角色」調的。這裡改以基準（base）角色為怪物強度基準（固定用 REF1，不隨職業基礎補強變動）：
  //  打倒怪物要的刀數比例（怪物血量）、被打幾下會倒（怪物攻擊），兩個職業取比較弱的那個。
  const A0 = 30, D0 = 4, extra = 1 + 0.00125 * (stage - 1);
  let hp = Infinity, atk = Infinity;
  const defS = Math.sqrt(refPlayer(stage, 'knight').atk / REF1.knight.atk);
  for (const cls of ['knight', 'mage']) {
    const b = REF1[cls], r = refPlayer(stage, cls);
    hp = Math.min(hp, (r.atk - 0.5 * D0 * defS) / (b.atk - 0.5 * D0) * refSkillMul(stage, cls));   // 技能等級也算進去
    const rate = (A0 - 0.5 * b.def) / b.hp;                       // 原本每下扣血比例
    atk = Math.min(atk, (rate * r.hp + 0.5 * r.def) / A0);
  }
  return { hp: hp * extra, atk: atk * extra, def: defS };
}

// ---- 固定難度：已拿掉「跟著孩子強度微調」，保留函式介面皆回傳 1 ----
export const ADAPT = { k: 0, free: 0, maxHp: 0, maxAtk: 0, mob: 0 };
export function adaptScale(sv, stage) {
  return { hp: 1, atk: 1 };
}
export function stageScaleFor(sv, stage, practice = false) {
  const b = enemyScale(stage);
  return { ...b, boss: { hp: 1, atk: 1 }, adapt: { hp: 1, atk: 1 } };
}

// ---- 存檔 ----
const KEY = 'hero-save-v1';
export function newSave(cls, hairColor = '') {
  return {
    v: 1, cls, level: 1, exp: 0, statPts: 0, stats: { str: 0, int: 0, vit: 0, agi: 0 },
    skillPts: 2, sl: {}, coins: 100, stones: 3, potions: 0, stage: 1, fails: 0, cleared: 0,
    born: today(), startDate: SEMESTER_START, endDate: SEMESTER_END, noWeekend: false, capAdj: 0, bossTry: '', helpDay: '', helpWeek: '', helpWeekCount: 0, bonus: null, dateWarn: '', endless: null, bestWave: 0,
    day: '', battleUsed: 0, campUsed: 0, failPaid: false, stoneBuy: 0, wingGot: false, wingAwakened: false, wingRerolls: 0, freeWingRerolls: 0, wingPending: null, practiceLootUsed: 0, farm: {}, adv: null, advT: 0,
    pets: [], activePet: '', petPicked: false, petPickPending: false, summonGot: false,
    hairColor: HAIR_COLORS[hairColor] ? hairColor : defaultHairColor(cls),
    wingColor: 'ice',
    stageBest: {},
    achv: {},
    achvStats: { perfectBlock: 0, perfectDodge: 0, coopWins: 0, coopHelps: 0, coopResonance: 0 },
    title: '',
    auraStyle: '',
    equip: { weapon: makeItem('weapon', 1, 0, 0, true), armor: makeItem('armor', 1, 0, 0, true), off: makeItem('off', 1, 0, 0, true), acc: makeItem('acc', 1, 0, 0, true), wing: null },
    bag: [], wingBag: [], log: [],
  };
}
function sanitizeWingItem(raw, forceAwakened = false, strictKind = false) {
  if (!raw || typeof raw !== 'object') return null;
  if (strictKind && raw.kind != null && !WING_KINDS[raw.kind]) return null;
  const k = raw.kind && WING_KINDS[raw.kind] ? raw.kind : 'ice';
  const rawAw = Boolean(raw.awakened);
  const aw = Boolean(forceAwakened || rawAw);
  const tbl = aw ? WING_AFFIXES_AWAKENED : WING_AFFIXES;
  const seen = new Set(), affixes = [];
  if (Array.isArray(raw.affixes)) {
    for (const a of raw.affixes) {
      if (!a || !tbl[a.k] || seen.has(a.k)) continue;
      const v = Number(a.v);
      if (!Number.isFinite(v) || v <= 0) continue;
      seen.add(a.k);
      affixes.push({ k: a.k, v: +v.toFixed(2) });
    }
  }
  const w = {
    id: Number(raw.id) > 0 ? Math.floor(Number(raw.id)) : ++uid,
    slot: 'wing',
    kind: k,
    name: wingNameOf(k, rawAw),
    awakened: rawAw,
    affixes: affixes.length ? affixes : generateWingAffixes(rawAw, null, k),
  };
  const mainK = wingKindInfo(k).mainAffix;
  if (mainK && tbl[mainK]) {
    const mi = w.affixes.findIndex(x => x.k === mainK);
    if (mi > 0) { const [m] = w.affixes.splice(mi, 1); w.affixes.unshift(m); }
    else if (mi < 0) w.affixes.unshift(rollOneWingAffix(mainK, rawAw));
  }
  if (aw) upgradeWingToAwakened(w);
  else {
    w.affixes = w.affixes.slice(0, 2);
    const used = new Set(w.affixes.map(x => x.k));
    const rem = Object.keys(WING_AFFIXES).filter(x => !used.has(x));
    for (let i = rem.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [rem[i], rem[j]] = [rem[j], rem[i]]; }
    while (w.affixes.length < 2 && rem.length) w.affixes.push(rollOneWingAffix(rem.pop(), false));
  }
  return w;
}
export function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (!s || s.v !== 1 || !['knight', 'mage'].includes(s.cls)) return null;
    const d = newSave(s.cls);
    const pets = Array.isArray(s.pets) ? [...new Set(s.pets.filter(id => PETS[id]))] : [];
    const activePet = s.activePet && pets.includes(s.activePet) ? s.activePet : (pets[0] || '');
    const petPicked = Boolean(s.petPicked || pets.length > 0);
    const rawWingBag = Array.isArray(s.wingBag) ? s.wingBag : [];
    const wingAwakened = Boolean(s.wingAwakened || (s.equip && s.equip.wing && s.equip.wing.awakened) || rawWingBag.some(w => w && w.awakened));
    const eqWing = sanitizeWingItem(s.equip && s.equip.wing, wingAwakened, false);
    const seenWingKinds = new Set();
    if (eqWing) seenWingKinds.add(eqWing.kind);
    const wingBag = [];
    for (const rw of rawWingBag) {
      const cw = sanitizeWingItem(rw, wingAwakened, true);
      if (!cw || seenWingKinds.has(cw.kind)) continue;
      seenWingKinds.add(cw.kind);
      wingBag.push(cw);
    }
    const sv = {
      ...d, ...s,
      stats: { ...d.stats, ...s.stats },
      equip: { ...d.equip, ...s.equip, wing: eqWing },
      sl: s.sl || {},
      bag: Array.isArray(s.bag) ? s.bag : [],
      wingBag,
      potions: Math.max(0, Math.min(POTION.maxCarry, Number(s.potions) || 0)),
      wingGot: Boolean(s.wingGot || eqWing || wingBag.length > 0),
      wingAwakened,
      wingRerolls: Math.max(0, Number(s.wingRerolls) || 0),
      freeWingRerolls: Math.max(0, Math.floor(Number(s.freeWingRerolls) || 0)),
      pets, activePet, petPicked,
      petPickPending: Boolean(s.petPickPending && !petPicked),
      summonGot: Boolean(s.summonGot || (Number(s.cleared) || 0) >= SUMMON_STAGE),
      hairColor: s.hairColor && HAIR_COLORS[s.hairColor] ? s.hairColor : defaultHairColor(s.cls),
      wingColor: s.wingColor && WING_COLORS[s.wingColor] ? s.wingColor : 'ice',
      stageBest: s.stageBest && typeof s.stageBest === 'object' && !Array.isArray(s.stageBest) ? { ...s.stageBest } : {},
      achv: s.achv && typeof s.achv === 'object' && !Array.isArray(s.achv) ? { ...s.achv } : {},
      achvStats: {
        perfectBlock: 0, perfectDodge: 0, coopWins: 0, coopHelps: 0, coopResonance: 0,
        ...(s.achvStats && typeof s.achvStats === 'object' ? s.achvStats : {}),
      },
      title: typeof s.title === 'string' ? s.title : '',
      auraStyle: typeof s.auraStyle === 'string' && AURA_STYLES[s.auraStyle] ? s.auraStyle : '',
      helpWeek: typeof s.helpWeek === 'string' ? s.helpWeek : '',
      helpWeekCount: Math.max(0, Number(s.helpWeekCount) || 0),
      farm: s.farm && typeof s.farm === 'object' && !Array.isArray(s.farm) ? { ...s.farm } : {},
      seenSpecial: s.seenSpecial && typeof s.seenSpecial === 'object' && !Array.isArray(s.seenSpecial) ? { ...s.seenSpecial } : {},
      endDate: typeof s.endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.endDate) ? s.endDate : SEMESTER_END,
    };
    sv.wingPending = sanitizeWingPending(s.wingPending, sv.equip && sv.equip.wing);
    // 物品編號接續最大值，避免撞號
    uid = Math.max(uid, ...sv.bag.map(i => i.id || 0), ...sv.wingBag.map(i => i.id || 0), ...Object.values(sv.equip).filter(Boolean).map(i => i.id || 0));
    return sv;
  } catch { return null; }
}
// ---- 每天的時間與進度上限 ----
// 每天：打怪 10 分鐘＋營地（買裝備、強化、配點）5 分鐘
// 進度上限：開學第 N 天最多打到第 N 關（不能超前）。漏掉的天數可以在同一天的 10 分鐘內補打；
// 打到上限後就只能玩「無盡練功」。Boss 關一天只能挑戰一次（輸了明天有祝福再來）。
export const SEMESTER_START = '2027-02-11';   // 下學期開學日（家長專區可改）
export const SEMESTER_END = '2027-06-30';     // 下學期休業式／學期結束日（家長專區可改）
export const DAY = { battle: 600, camp: 300, grace: 120, bossNeed: 540, bossTime: 720, stageTime: 600, stoneLimit: 2 };
export const HELP_WEEKLY_LIMIT = 3;
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function today() { return ymd(new Date()); }
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
// 週一為一週起點（YYYY-MM-DD），用來計算每週幫手獎勵上限
export function weekKey(dateStr = today()) {
  const d = parse(dateStr || today());
  const wd = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - wd);
  return ymd(d);
}
export function helpRewardsUsed(sv, dateStr = (sv && sv.day) || today()) {
  if (!sv || !sv.helpWeek || sv.helpWeek !== weekKey(dateStr)) return 0;
  return Math.max(0, Math.min(HELP_WEEKLY_LIMIT, Number(sv.helpWeekCount) || 0));
}
export function helpRewardsLeft(sv, dateStr = (sv && sv.day) || today()) {
  return Math.max(0, HELP_WEEKLY_LIMIT - helpRewardsUsed(sv, dateStr));
}
export function consumeHelpReward(sv, dateStr = (sv && sv.day) || today()) {
  if (!sv) return false;
  const wk = weekKey(dateStr);
  if (sv.helpWeek !== wk) { sv.helpWeek = wk; sv.helpWeekCount = 0; }
  if (sv.helpWeekCount >= HELP_WEEKLY_LIMIT) return false;
  sv.helpWeekCount++;
  return true;
}
// 從 a 到 b（含兩端）有幾天；noWeekend 時只算週一到週五
export function daysBetween(a, b, noWeekend = false) {
  const A = parse(a), B = parse(b);
  if (B < A) return 0;
  if (!noWeekend) return Math.round((B - A) / 864e5) + 1;
  let n = 0; for (const d = new Date(A); d <= B; d.setDate(d.getDate() + 1)) { const w = d.getDay(); if (w && w < 6) n++; }
  return n;
}
// 開學前是「試玩期」：從建立存檔那天開始算（開學那天請家長在家長專區重新開始）
export const trial = (sv) => (sv.day || today()) < (sv.startDate || SEMESTER_START);
export function progressCap(sv) {
  const d = sv.day || today();
  const from = trial(sv) ? (sv.born || d) : (sv.startDate || SEMESTER_START);
  return Math.max(0, Math.min(STAGES, daysBetween(from, d, sv.noWeekend) + (sv.capAdj || 0)));
}
export const behind = (sv) => Math.max(0, progressCap(sv) - sv.cleared);   // 還有幾關可以補（含今天這關）
// 現在能不能打主線、不能的原因
export function mainStatus(sv) {
  if (sv.cleared >= STAGES) return { ok: false, why: 'done' };
  if (sv.dateWarn) return { ok: false, why: 'date' };
  if (sv.stage > progressCap(sv)) return { ok: false, why: 'cap' };
  if (isBossStage(sv.stage)) {
    if (sv.bossTry === sv.day) return { ok: false, why: 'bossTried' };
    if (battleLeft(sv) < DAY.bossNeed) return { ok: false, why: 'bossTime' };
  }
  if (battleLeft(sv) <= 0) return { ok: false, why: 'time' };
  return { ok: true };
}
// 換日：時間重算。日期只往前走（把 iPad 日期調回去不會重置，還會鎖住主線請家長看）
export function rollDay(sv) {
  const t = today();
  if (sv.day && t < sv.day) { sv.dateWarn = t; return false; }
  sv.dateWarn = '';
  if (t === sv.day) return false;
  sv.day = t; sv.battleUsed = 0; sv.campUsed = 0; sv.failPaid = false; sv.stoneBuy = 0; sv.wingRerolls = 0; sv.practiceLootUsed = 0; sv.farm = {};
  const wk = weekKey(t);
  if (sv.helpWeek !== wk) { sv.helpWeek = wk; sv.helpWeekCount = 0; }
  if (sv.bonus && sv.bonus.day !== t) sv.bonus = null;
  return true;
}
const bonusOf = (sv, k) => (sv.bonus && sv.bonus.day === sv.day ? sv.bonus[k] || 0 : 0);   // 家長加開的補課時間
export const battleLeft = (sv) => Math.max(0, DAY.battle + bonusOf(sv, 'battle') - (sv.battleUsed || 0));
export const campLeft = (sv) => Math.max(0, DAY.camp + bonusOf(sv, 'camp') - (sv.campUsed || 0));
let saveLock = false;   // 家長試玩關卡時鎖住存檔，避免參考角色蓋掉孩子的存檔
export const setSaveLock = (v) => { saveLock = !!v; };
export function save(sv) { if (saveLock) return true; try { localStorage.setItem(KEY, JSON.stringify(sv)); return true; } catch { return false; } }
export function wipe() { localStorage.removeItem(KEY); }
export function addExp(sv, n) {
  sv.exp += n; let ups = 0;
  while (sv.level < MAX_LV && sv.exp >= expNeed(sv.level)) { sv.exp -= expNeed(sv.level); sv.level++; sv.statPts += STAT_PER_LV; ups++; }
  if (sv.level >= MAX_LV) sv.exp = 0;
  return ups;
}
// 換職業：能力與技能點全退、裝備依售價 60% 換成金幣，送一套新職業見習裝
export function changeClass(sv, cls) {
  let refund = 0;
  const val = (it) => it.starter && !it.plus ? 0 : Math.round(itemPrice(it) * 0.6);   // 送的見習裝不退錢（防刷金幣）
  for (const slot of SLOTS) if (sv.equip[slot]) refund += val(sv.equip[slot]);
  for (const it of sv.bag) refund += val(it);
  const spent = Object.values(sv.sl).reduce((a, b) => a + Math.max(0, (b || 1) - 1), 0);
  sv.adv = null; sv.advT = 0;
  sv.cls = cls; sv.statPts = (sv.level - 1) * STAT_PER_LV; sv.stats = { str: 0, int: 0, vit: 0, agi: 0 };
  sv.skillPts += spent; sv.sl = {}; sv.skSlots = []; sv.coins += refund; sv.bag = [];
  sv.equip = { weapon: makeItem('weapon', 1, 0, 0, true), armor: makeItem('armor', 1, 0, 0, true), off: makeItem('off', 1, 0, 0, true), acc: null, wing: sv.equip.wing || null };
  return refund;
}

// ================= 複習獎勵「星光小瑪莉」 =================
// 今日學習 5 科都做完才發：總分 ≥ pass(90) 玩 2 次，否則 1 次（同一天分數更高可補到 2 次）
// 機率（權重合計 100）：小獎 90%（金幣／強化石／血罐／精良裝）、稀有裝 8%、傳說裝 1.2%、大獎 0.8%
export const SLOT = {
  pass: 90,
  kinds: {
    coin:   { w: 28, icon: '🪙', name: '金幣' },
    coin3:  { w: 5,  icon: '💰', name: '大把金幣' },
    stone:  { w: 19, icon: '💎', name: '強化石' },
    stone2: { w: 5,  icon: '💎💎', name: '強化石 ×2' },
    potion: { w: 23, icon: '🧪', name: '回復血罐' },
    gear1:  { w: 10, icon: '🗡️', name: '精良裝備' },
    gear2:  { w: 8,  icon: '🛡️', name: '稀有裝備' },
    gear3:  { w: 1.2,icon: '👑', name: '傳說裝備' },
    jackpot:{ w: 0.8,icon: '🌟', name: '超級大獎' },
  },
  // 外圈 24 格（順時針，從左上角開始）
  cells: ['jackpot', 'coin', 'stone', 'gear2', 'coin', 'potion', 'gear1',
          'coin3', 'stone', 'coin', 'gear3', 'potion',
          'coin', 'gear2', 'stone', 'coin3', 'coin', 'stone2', 'gear1',
          'potion', 'gear2', 'coin', 'stone', 'gear3'],
};
const reviewToday = (sv) => (sv.review && sv.review.day === sv.day ? sv.review : null);
export function grantReview(sv, score, maxSpins = 2) {
  rollDay(sv);
  score = Math.max(0, Math.min(100, Math.round(+score || 0)));
  const cap = maxSpins === 1 ? 1 : 2;
  const n = (cap >= 2 && score >= SLOT.pass) ? 2 : 1;
  const r = reviewToday(sv) || (sv.review = { day: sv.day, score: 0, spins: 0, used: 0 });
  r.score = Math.max(r.score, score); r.spins = Math.max(r.spins, n);
  return r;
}
export const reviewInfo = (sv) => reviewToday(sv);
export const spinsLeft = (sv) => { const r = reviewToday(sv); return r ? Math.max(0, r.spins - r.used) : 0; };
// 抽一次：回傳 { idx: 停在第幾格, kind, text, item }，並直接把獎品放進存檔
export function rollSlot(sv) {
  const r = reviewToday(sv); if (!r || r.used >= r.spins) return null;
  let x = Math.random() * 100, kind = 'coin';
  for (const [k, v] of Object.entries(SLOT.kinds)) { if ((x -= v.w) < 0) { kind = k; break; } }
  const idxs = SLOT.cells.map((c, i) => (c === kind ? i : -1)).filter(i => i >= 0);
  const idx = idxs[(Math.random() * idxs.length) | 0];
  const ch = chapterOf(sv.stage), base = Math.round(stonePrice(sv.stage) * 0.55);
  const gear = (rar) => { const it = makeItem(SLOTS[(Math.random() * 4) | 0], ch, rar); sv.bag.push(it); return it; };
  let text = '', item = null;
  if (kind === 'coin') { sv.coins += base; text = `🪙 金幣 +${base}`; }
  else if (kind === 'coin3') { const c3 = Math.round(base * 2.5); sv.coins += c3; text = `💰 金幣 +${c3}`; }
  else if (kind === 'stone') { sv.stones += 1; text = '💎 強化石 +1'; }
  else if (kind === 'stone2') { sv.stones += 2; text = '💎 強化石 +2'; }
  else if (kind === 'potion') {
    if ((sv.potions || 0) < POTION.maxCarry) { sv.potions = (sv.potions || 0) + 1; text = `🧪 回復血罐 +1（${sv.potions}/${POTION.maxCarry}）`; }
    else { const c = Math.round(potionPrice(sv.stage) * 0.35); sv.coins += c; text = `🧪 血罐已經帶滿了 → 換成 🪙${c}`; }
  }
  else if (kind === 'gear1') { item = gear(1); text = '精良裝備'; }
  else if (kind === 'gear2') { item = gear(2); text = '稀有裝備'; }
  else if (kind === 'gear3') { item = gear(3); text = '傳說裝備'; }
  else if (kind === 'jackpot') { item = gear(3); sv.stones += 2; sv.coins += base * 2; text = `🌟 超級大獎！傳說裝備＋💎2＋🪙${base * 2}`; }
  r.used++;
  return { idx, kind, text, item };
}

// ================= 戰鬥評價、成就、稱號、光效外觀、合作高光卡（純外觀／紀錄，零戰力與零經濟加成） =================
export const RATING_CFG = {
  // 評等門檻（滿分 100）：B 起跳（明顯吃力過關）、>= 54 為 A、>= 80 為 S、>= 92 為 S+
  grades: [
    { grade: 'S+', min: 92, rank: 4 },
    { grade: 'S',  min: 80, rank: 3 },
    { grade: 'A',  min: 54, rank: 2 },
    { grade: 'B',  min: 0,  rank: 1 },
  ],
  baseClear: 40,                                   // 過關基本分
  // 各類型參考時間（秒）：依章節（第 1～5 章）或挑戰星級（★1～★3）
  refTime: {
    normal:    [275, 285, 295, 305, 315],          // 一般關
    midBoss:   [370, 390, 410, 430, 450],          // 中 Boss（第 8、16 關）
    chBoss:    [500, 510, 520, 530, 540],          // 章 Boss（第 24 關）
    challenge: [500, 540, 590],                    // Boss 挑戰 ★1 / ★2 / ★3
  },
  // 用時分段（依參考時間比例，嚴格分段）
  timeTiers: [
    { frac: 0.66, pts: 28, label: '神速通關', icon: '⚡' },
    { frac: 0.78, pts: 15, label: '迅速通關', icon: '⏱️' },
    { frac: 0.93, pts: 10, label: '穩定通關', icon: '🕒' },
    { frac: 1.00, pts: 4,  label: '準時通關', icon: '⌛' },
  ],
  hpNoDmgFrac: 0.995,                              // 幾乎無傷（未受有效傷害）：+22 分
  hpNoDmgPts: 22,
  hpHighFrac: 0.76,                                // 最低血量 >= 76%：+15 分
  hpHighPts: 15,
  hpSafeFrac: 0.48,                                // 最低血量 >= 48%：+8 分
  hpSafePts: 8,
  // 完美格擋＋完美閃避合計（兩職業同等計分，需達更多次數）
  techTiers: [
    { count: 5, pts: 24, label: '華麗操作', icon: '🌟' },
    { count: 2, pts: 15, label: '精準操作', icon: '💫' },
    { count: 1, pts: 5,  label: '靈敏反擊', icon: '✨' },
  ],
  noPotionPts: 10,                                 // 沒喝血罐：+10 分
  // 明顯吃力過關（最低血 <15% 或喝 >=3 罐）：小幅扣分，使極度苦戰才落入 B 級
  struggleHpFrac: 0.15,
  strugglePotions: 3,
  strugglePenalty: 6,
};

export const GRADE_RANK = { B: 1, A: 2, S: 3, 'S+': 4 };
export const formatRatingTime = (secs) => {
  const s = Math.max(0, Math.round(Number(secs) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
export const stageBestKey = (stage, mode = 'main', chalStar = 1) =>
  mode === 'challenge' ? `c${stage}_${Math.max(1, Math.min(3, Number(chalStar) || 1))}` : String(stage);

export function stageRefTime(stage, mode = 'main', chalStar = 1) {
  const rt = RATING_CFG.refTime;
  if (mode === 'challenge') return rt.challenge[Math.max(0, Math.min(2, (Number(chalStar) || 1) - 1))];
  const chIdx = Math.max(0, Math.min(4, chapterOf(stage) - 1));
  const rel = relOf(stage);
  if (rel === 24) return rt.chBoss[chIdx];
  if (rel === 8 || rel === 16) return rt.midBoss[chIdx];
  return rt.normal[chIdx];
}

export function calcBattleRating({ stage, mode = 'main', chalStar = 1, secs = 0, minHpFrac = 1, tookDmg = false, perfectBlock = 0, perfectDodge = 0, potionsUsed = 0 }) {
  if (mode === 'endless') return null;
  const C = RATING_CFG;
  const refSec = stageRefTime(stage, mode, chalStar);
  const reasons = [];
  let score = C.baseClear;
  reasons.push({ label: '順利過關', pts: C.baseClear, icon: '🏁' });

  const s = Math.max(0, Math.round(Number(secs) || 0));
  for (const tt of C.timeTiers) {
    const lim = Math.round(refSec * tt.frac);
    if (s <= lim) {
      score += tt.pts;
      reasons.push({ label: `${tt.label}（${formatRatingTime(s)} ≤ ${formatRatingTime(lim)}）`, pts: tt.pts, icon: tt.icon });
      break;
    }
  }

  const mhf = Math.max(0, Math.min(1, Number.isFinite(minHpFrac) ? minHpFrac : 1));
  if (!tookDmg && mhf >= C.hpNoDmgFrac) {
    score += C.hpNoDmgPts;
    reasons.push({ label: '無傷通關', pts: C.hpNoDmgPts, icon: '✨' });
  } else if (mhf >= C.hpHighFrac) {
    score += C.hpHighPts;
    reasons.push({ label: `血量充沛（最低 ${Math.round(mhf * 100)}%）`, pts: C.hpHighPts, icon: '💚' });
  } else if (mhf >= C.hpSafeFrac) {
    score += C.hpSafePts;
    reasons.push({ label: `血量穩健（最低 ${Math.round(mhf * 100)}%）`, pts: C.hpSafePts, icon: '❤️' });
  }

  const pb = Math.max(0, Number(perfectBlock) || 0);
  const pd = Math.max(0, Number(perfectDodge) || 0);
  const tech = pb + pd;
  for (const tk of C.techTiers) {
    if (tech >= tk.count) {
      score += tk.pts;
      reasons.push({ label: `${tk.label}（完美格擋 ${pb}＋閃避 ${pd}）`, pts: tk.pts, icon: tk.icon });
      break;
    }
  }

  const pot = Math.max(0, Number(potionsUsed) || 0);
  if (pot <= 0) {
    score += C.noPotionPts;
    reasons.push({ label: '零血罐通關', pts: C.noPotionPts, icon: '🧪' });
  }

  if (C.strugglePenalty > 0 && (mhf < C.struggleHpFrac || pot >= C.strugglePotions)) {
    score -= C.strugglePenalty;
    reasons.push({ label: '苦戰過關', pts: -C.strugglePenalty, icon: '💦' });
  }

  const capped = Math.max(0, Math.min(100, score));
  const tier = C.grades.find(g => capped >= g.min) || C.grades[C.grades.length - 1];
  return { grade: tier.grade, rank: tier.rank, score: capped, rawScore: score, refSec, secs: s, reasons };
}

export function recordStageBest(sv, key, grade, secs) {
  if (!sv || !key || !GRADE_RANK[grade]) return { isNewGrade: false, isNewTime: false, rec: null };
  if (!sv.stageBest || typeof sv.stageBest !== 'object') sv.stageBest = {};
  const prev = sv.stageBest[key];
  const s = Math.max(1, Math.round(Number(secs) || 0));
  let isNewGrade = false, isNewTime = false;
  if (!prev) {
    sv.stageBest[key] = { grade, time: s };
    isNewGrade = true; isNewTime = true;
  } else {
    if ((GRADE_RANK[grade] || 0) > (GRADE_RANK[prev.grade] || 0)) { prev.grade = grade; isNewGrade = true; }
    if (!prev.time || s < prev.time) { prev.time = s; isNewTime = true; }
  }
  return { isNewGrade, isNewTime, rec: sv.stageBest[key] };
}

// ---- 光效外觀 3 款（零數值，由指定成就解鎖） ----
export const AURA_STYLES = {
  shadow_purple: {
    id: 'shadow_purple', name: '暗影紫焰', achv: 'pdodge_50',
    col: '#b35cff', accent: '#f2b8ff', dark: '#35105e',
    swatch: 'linear-gradient(135deg,#e6a8ff,#9b42ff 55%,#3a1066)',
    desc: '武器與身上環繞深邃紫焰光暈（純外觀）',
  },
  star_blue: {
    id: 'star_blue', name: '星際藍光', achv: 'splus_10',
    col: '#42c8ff', accent: '#c8f5ff', dark: '#0d3b66',
    swatch: 'linear-gradient(135deg,#c8f5ff,#36b8ff 55%,#123d7a)',
    desc: '武器與身上散發清澈星際藍芒（純外觀）',
  },
  flame_gold: {
    id: 'flame_gold', name: '烈焰金紅', achv: 'boss_ch5',
    col: '#ff5c38', accent: '#ffd24d', dark: '#6b1808',
    swatch: 'linear-gradient(135deg,#ffe27a,#ff6836 55%,#8f160c)',
    desc: '武器與身上綻放熾熱金紅烈焰（純外觀）',
  },
};
export const AURA_STYLE_LIST = Object.values(AURA_STYLES);

// ---- 讀取學習區累計完成天數（從 hero-study-v1 讀取；沒資料時回傳 0 忽略） ----
const STUDY_SUBJ_IDS = ['chi', 'mat', 'soc', 'sci', 'eng'];
export function readStudyDays() {
  try {
    if (typeof localStorage === 'undefined') return 0;
    const raw = localStorage.getItem('hero-study-v1');
    if (!raw) return 0;
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== 'object' || !obj.days || typeof obj.days !== 'object') return 0;
    let cnt = 0;
    for (const dayRec of Object.values(obj.days)) {
      if (!dayRec || typeof dayRec !== 'object') continue;
      const doneAll = STUDY_SUBJ_IDS.every(sid => Array.isArray(dayRec[sid]) && dayRec[sid].length > 0);
      if (doneAll) cnt++;
    }
    return cnt;
  } catch {
    return 0;
  }
}

export function countSPlusStages(sv) {
  if (!sv || !sv.stageBest || typeof sv.stageBest !== 'object') return 0;
  let n = 0;
  for (const v of Object.values(sv.stageBest)) {
    if (v && v.grade === 'S+') n++;
  }
  return n;
}

// ---- 成就總表（集中定義，日後加新成就只需新增一筆；所有獎勵只給稱號／光效外觀） ----
export const ACHIEVEMENTS = [
  // 學習成就
  { id: 'study_7',     cat: '學習', icon: '📖', name: '七日勤學',     desc: '每日學習累計完成 7 天',         target: 7,  title: '勤學學徒',   prog: (sv, ext) => ext.studyDays },
  { id: 'study_14',    cat: '學習', icon: '📚', name: '雙週書香',     desc: '每日學習累計完成 14 天',        target: 14, title: '星光書蟲',   prog: (sv, ext) => ext.studyDays },
  { id: 'study_30',    cat: '學習', icon: '🎓', name: '滿月學霸',     desc: '每日學習累計完成 30 天',        target: 30, title: '博學智者',   prog: (sv, ext) => ext.studyDays },
  { id: 'study_60',    cat: '學習', icon: '🌟', name: '六十日星辰',   desc: '每日學習累計完成 60 天',        target: 60, title: '學霸傳奇',   prog: (sv, ext) => ext.studyDays },
  // 戰鬥評價
  { id: 'splus_1',     cat: '評價', icon: '🏅', name: '首次 S+',      desc: '任一關卡獲得 S+ 戰鬥評價',       target: 1,  title: '完美初陣',   prog: (sv) => countSPlusStages(sv) },
  { id: 'splus_10',    cat: '評價', icon: '💎', name: '十關 S+',      desc: '累計 10 個關卡獲得 S+ 評價',    target: 10, title: '星級菁英',   aura: 'star_blue',     prog: (sv) => countSPlusStages(sv) },
  { id: 'splus_30',    cat: '評價', icon: '👑', name: '三十關 S+',    desc: '累計 30 個關卡獲得 S+ 評價',    target: 30, title: '無瑕傳說',   prog: (sv) => countSPlusStages(sv) },
  // 操作技術
  { id: 'pblock_50',   cat: '技術', icon: '🛡️', name: '銅牆鐵壁',     desc: '完美格擋累計達 50 次',          target: 50, title: '鋼鐵壁壘',   prog: (sv) => (sv.achvStats && sv.achvStats.perfectBlock) || 0 },
  { id: 'pdodge_50',   cat: '技術', icon: '💨', name: '疾風幻影',     desc: '完美閃避累計達 50 次',          target: 50, title: '幻影步法',   aura: 'shadow_purple', prog: (sv) => (sv.achvStats && sv.achvStats.perfectDodge) || 0 },
  // 章節 Boss
  { id: 'boss_ch1',    cat: '章節', icon: '🌿', name: '草原破陣',     desc: '打倒第 1 章章 Boss（第 24 關）', target: 1,  title: '草原守護者', prog: (sv) => (sv.cleared || 0) >= 24 ? 1 : 0 },
  { id: 'boss_ch2',    cat: '章節', icon: '🌲', name: '森林破曉',     desc: '打倒第 2 章章 Boss（第 48 關）', target: 1,  title: '森林破曉者', prog: (sv) => (sv.cleared || 0) >= 48 ? 1 : 0 },
  { id: 'boss_ch3',    cat: '章節', icon: '🏜️', name: '沙海征服',     desc: '打倒第 3 章章 Boss（第 72 關）', target: 1,  title: '沙海征服者', prog: (sv) => (sv.cleared || 0) >= 72 ? 1 : 0 },
  { id: 'boss_ch4',    cat: '章節', icon: '❄️', name: '雪嶺破冰',     desc: '打倒第 4 章章 Boss（第 96 關）', target: 1,  title: '雪嶺破冰者', prog: (sv) => (sv.cleared || 0) >= 96 ? 1 : 0 },
  { id: 'boss_ch5',    cat: '章節', icon: '🏰', name: '星塵凱旋',     desc: '打倒第 5 章章 Boss（第 120 關）',target: 1,  title: '星塵屠龍者', aura: 'flame_gold',    prog: (sv) => (sv.cleared || 0) >= 120 ? 1 : 0 },
  // 星龍挑戰
  { id: 'dragon_1',    cat: '星龍', icon: '🐉', name: '赤金討伐',     desc: '打倒 ★1 赤金三頭龍',            target: 1,  title: '赤金勇者',   prog: (sv) => ((sv.bossStar && sv.bossStar[STAGES]) || 0) >= 1 ? 1 : 0 },
  { id: 'dragon_2',    cat: '星龍', icon: '🔥', name: '蒼焰討伐',     desc: '打倒 ★2 蒼焰三頭龍',            target: 1,  title: '蒼焰騎士',   prog: (sv) => ((sv.bossStar && sv.bossStar[STAGES]) || 0) >= 2 ? 1 : 0 },
  { id: 'dragon_3',    cat: '星龍', icon: '🌌', name: '暗黑討伐',     desc: '打倒 ★3 暗黑三頭龍',            target: 1,  title: '星龍主宰',   prog: (sv) => ((sv.bossStar && sv.bossStar[STAGES]) || 0) >= 3 ? 1 : 0 },
  // 合作
  { id: 'coop_win_5',  cat: '合作', icon: '👫', name: '默契搭檔',     desc: '合作打贏 Boss 累計 5 次',       target: 5,  title: '黃金搭檔',   prog: (sv) => (sv.achvStats && sv.achvStats.coopWins) || 0 },
  { id: 'coop_help_3', cat: '合作', icon: '🤝', name: '熱心助人',     desc: '幫手模式協助隊友累計 3 次',     target: 3,  title: '熱心幫手',   prog: (sv) => (sv.achvStats && sv.achvStats.coopHelps) || 0 },
  { id: 'coop_res_3',  cat: '合作', icon: '✨', name: '星光交織',     desc: '合作觸發星光共鳴累計 3 次',     target: 3,  title: '星光共鳴者', prog: (sv) => (sv.achvStats && sv.achvStats.coopResonance) || 0 },
];
export const ACHV_MAP = Object.fromEntries(ACHIEVEMENTS.map(a => [a.id, a]));

export function isAchvUnlocked(sv, id) {
  if (!sv || !id || !ACHV_MAP[id]) return false;
  return Boolean(sv.achv && sv.achv[id]);
}
export function isAuraUnlocked(sv, auraId) {
  const st = AURA_STYLES[auraId];
  return Boolean(st && isAchvUnlocked(sv, st.achv));
}
export function titleNameById(id) {
  return (id && ACHV_MAP[id] && ACHV_MAP[id].title) || '';
}
export function titleText(sv) {
  if (!sv || !sv.title || !isAchvUnlocked(sv, sv.title)) return '';
  return titleNameById(sv.title);
}

// 同步並檢查新解鎖成就（絕不改動任何金幣、強化石、裝備、經驗或時間）
export function syncAchievements(sv, ext = null) {
  if (!sv) return [];
  if (!sv.achv || typeof sv.achv !== 'object') sv.achv = {};
  const ctx = ext || { studyDays: readStudyDays() };
  const newly = [];
  for (const a of ACHIEVEMENTS) {
    if (sv.achv[a.id]) continue;
    const cur = Math.max(0, Number(a.prog(sv, ctx)) || 0);
    if (cur >= a.target) {
      sv.achv[a.id] = Date.now();
      newly.push(a);
    }
  }
  return newly;
}

export function getAchvListState(sv, ext = null) {
  const ctx = ext || { studyDays: readStudyDays() };
  return ACHIEVEMENTS.map(a => {
    const raw = Math.max(0, Number(a.prog(sv || {}, ctx)) || 0);
    const unlocked = Boolean((sv && sv.achv && sv.achv[a.id]) || raw >= a.target);
    const cur = unlocked ? a.target : Math.min(a.target, raw);
    return { ...a, cur, unlocked };
  });
}

// ---- 合作高光卡（不重疊、全正向、絕不顯示傷害數字比較） ----
export const COOP_CARDS = {
  revive:    { id: 'revive',    icon: '👼', title: '救援天使', desc: '關鍵時刻拉了隊友一把，是最可靠的光！', color: '#42c985' },
  resonance: { id: 'resonance', icon: '✨', title: '共鳴核心', desc: '與隊友默契滿分，點亮全場星光共鳴！', color: '#a86bff' },
  dodge:     { id: 'dodge',     icon: '💨', title: '閃避之星', desc: '身法靈巧如風，漂亮躲過強敵攻擊！', color: '#3cb8ff' },
  block:     { id: 'block',     icon: '🛡️', title: '格擋大師', desc: '穩穩接住強敵猛擊，銅牆鐵壁守護全場！', color: '#f2b830' },
  breaker:   { id: 'breaker',   icon: '⚔️', title: '破盾主力', desc: '火力全開正面突破，成為攻克強敵的關鍵！', color: '#ff6b6b' },
  grit:      { id: 'grit',      icon: '🔥', title: '堅持到底', desc: '危機重重也不放棄，穩穩撐住到最後！', color: '#ff8a3d' },
  vanguard:  { id: 'vanguard',  icon: '🌟', title: '穩健先鋒', desc: '全程保持絕佳節奏，帶動隊伍向前衝！', color: '#f0729f' },
  partner:   { id: 'partner',   icon: '🤝', title: '默契搭檔', desc: '與隊友並肩作戰到底，合作表現超棒！', color: '#6b8aff' },
};

export function pickCoopHighlightCards(s0 = {}, s1 = {}, resonance = 0) {
  const playersStats = [s0, s1];
  const dmg0 = (Number(s0.bossDmg) || 0) > 0 || (Number(s1.bossDmg) || 0) > 0
    ? (Number(s0.bossDmg) || 0) : (Number(s0.totalDmg) || 0);
  const dmg1 = (Number(s0.bossDmg) || 0) > 0 || (Number(s1.bossDmg) || 0) > 0
    ? (Number(s1.bossDmg) || 0) : (Number(s1.totalDmg) || 0);

  const scoreFor = (idx) => {
    const s = playersStats[idx] || {};
    const o = playersStats[1 - idx] || {};
    const myDmg = idx === 0 ? dmg0 : dmg1;
    const oDmg = idx === 0 ? dmg1 : dmg0;
    const rev = Number(s.revives) || 0;
    const pd = Number(s.perfectDodge) || 0;
    const pb = Number(s.perfectBlock) || 0;
    const res = Number(resonance) || 0;
    const minHp = Number.isFinite(s.minHpFrac) ? s.minHpFrac : 1;
    const oMinHp = Number.isFinite(o.minHpFrac) ? o.minHpFrac : 1;
    const surv = s.survived !== false;

    return {
      revive:    rev > 0 ? 120 + rev * 30 : -1,
      resonance: res > 0 ? 78 + res * 18 + (Number(s.ults) || 0) * 4 : -1,
      dodge:     pd > 0 ? 52 + pd * 16 : -1,
      block:     pb > 0 ? 52 + pb * 16 : -1,
      breaker:   myDmg > 0 && myDmg >= oDmg ? 64 : -1,
      grit:      surv && minHp < 0.65 ? 48 + Math.round((1 - minHp) * 35) + (minHp <= oMinHp ? 10 : 0) : -1,
      vanguard:  surv && minHp >= 0.55 ? 32 + Math.round(minHp * 16) : 14,
      partner:   12,
    };
  };

  const sc0 = scoreFor(0);
  const sc1 = scoreFor(1);
  const ids = Object.keys(COOP_CARDS);
  let bestPair = ['vanguard', 'partner'];
  let bestSum = -1e9;
  for (const a of ids) {
    if (sc0[a] < 0) continue;
    for (const b of ids) {
      if (b === a || sc1[b] < 0) continue;
      const sum = sc0[a] + sc1[b];
      if (sum > bestSum) { bestSum = sum; bestPair = [a, b]; }
    }
  }
  return [
    { ...COOP_CARDS[bestPair[0]] },
    { ...COOP_CARDS[bestPair[1]] },
  ];
}
