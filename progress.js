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

// ---- 特殊關卡（僅 BETA 開啟時生效；改為每日額外獎勵關，主線不再被取代）----
export const SPECIAL_STAGES = {};
export const SPECIAL_META = {
  crystal:  { id: 'crystal',  name: '守護水晶',   icon: '💎', demoStage: 4,  intro: '守護中央水晶！撐過所有波次，別讓怪物打破水晶！' },
  escort:   { id: 'escort',   name: '護送小精靈', icon: '🧚', demoStage: 30, intro: '護送小精靈安全走到終點傳送門！' },
  rescue:   { id: 'rescue',   name: '救援籠子',   icon: '🐾', demoStage: 7,  intro: '躲開守衛、站在籠子旁 2 秒救出小動物，帶回傳送門！' },
  puzzle:   { id: 'puzzle',   name: '機關開門',   icon: '🗝️', demoStage: 39, intro: '解開機關打開大門，開啟門後的星彩大寶箱！' },
  survive:  { id: 'survive',  name: '閃避生存',   icon: '⚡', demoStage: 43, intro: '攻擊封印中！走位、閃避、格擋，撐過 60 秒！' },
  mimic:    { id: 'mimic',    name: '寶箱怪追逐', icon: '📦', demoStage: 11, intro: '快追上逃跑的寶箱怪，在時間內打倒牠！' },
  starfall: { id: 'starfall', name: '流星收集賽', icon: '⭐', demoStage: 6,  intro: '60 秒快跑接星星（小／中／大＝1／3／5 分），躲開影子預警的落石！' },
  whack:    { id: 'whack',    name: '敲敲菇菇樂', icon: '🍄', demoStage: 9,  intro: '3×3 九個洞冒出笑臉菇（+1）和炸彈菇（-2），走到洞旁敲出高分！' },
  shadow:   { id: 'shadow',   name: '影子對決',   icon: '👤', demoStage: 32, intro: '迎戰與你同職業與招式的黑影分身！打倒影子贏得勝利，血量越高星級越高！' },
  rhythm:     { id: 'rhythm',     name: '節奏格擋',     icon: '🎵', demoStage: 35, intro: '跟著節拍抓準時機格擋或閃避砲台光球！連擊越高分數越高！' },
  icerink:    { id: 'icerink',    name: '冰湖滑行',     icon: '⛸️', demoStage: 41, intro: '在滑溜溜的冰湖慣性滑行撿寶石，小心外圈裂開掉落的冰面！' },
  melontower: { id: 'melontower', name: '頭頂瓜塔疊高高', icon: '🍉', demoStage: 10, intro: '撿西瓜疊在頭頂平穩走回中央籃子交貨，疊越高倍率越高！' },
  sneeze:     { id: 'sneeze',     name: '樹靈大噴嚏',   icon: '🌪️', demoStage: 34, intro: '吸氣時趁機撿金蜜，大樹打噴嚏躲石頭安全區或格擋抗風！' },
  boarbump:   { id: 'boarbump',   name: '鐵甲豬碰碰樂', icon: '🐗', demoStage: 37, intro: '敲山豬引牠直線衝鋒，最後一刻閃開讓山豬對撞暈倒得分！' },
};
export const SPECIAL_LIST = Object.values(SPECIAL_META);
// 主線不再被特殊關卡取代（不論 BETA 開關，主線一律照一般關卡打）
export const specialStageOf = () => null;

// ---- 每日額外特殊關卡（僅 BETA 生效；照主線關卡固定排程，共 56 場：14 種各 4 次，方便家長調整）----
// 規則：約每 2～3 關 1 場、Boss 關（8/16/24）不排、第 1 章限 6 種、其餘 8 種從第 2 章起每章各 1 次、打怪與技巧交錯
export const DAILY_SPECIAL_SCHEDULE = Object.freeze({
  // 第 1 章（1～24 關，共 10 場）
  2: 'crystal',   4: 'starfall',  6: 'rescue',    9: 'whack',      11: 'mimic',
  13: 'melontower', 15: 'crystal', 18: 'starfall', 20: 'rescue',   22: 'whack',
  // 第 2 章（25～48 關，共 11 場）
  25: 'escort',   27: 'shadow',   29: 'rhythm',   31: 'puzzle',    34: 'sneeze',
  36: 'icerink',  38: 'crystal',  41: 'boarbump', 43: 'survive',   45: 'mimic',
  47: 'melontower',
  // 第 3 章（49～72 關，共 12 場）
  49: 'puzzle',   51: 'starfall', 53: 'boarbump', 55: 'rescue',    57: 'rhythm',
  59: 'shadow',   61: 'escort',   63: 'icerink',  65: 'sneeze',    67: 'mimic',
  69: 'survive',  71: 'whack',
  // 第 4 章（73～96 關，共 11 場）
  74: 'crystal',  76: 'sneeze',   78: 'rhythm',   81: 'escort',    83: 'icerink',
  85: 'shadow',   87: 'starfall', 89: 'puzzle',   91: 'boarbump',  93: 'melontower',
  95: 'survive',
  // 第 5 章（97～120 關，共 12 場）
  97: 'rescue',   99: 'rhythm',   101: 'sneeze',  103: 'mimic',    105: 'icerink',
  107: 'boarbump', 109: 'escort', 111: 'melontower', 113: 'shadow', 115: 'puzzle',
  117: 'survive', 119: 'whack',
});
export const SPECIAL_COMBAT_TYPES = new Set(['crystal', 'escort', 'rescue', 'mimic', 'puzzle']);
export const OPTIONAL_SPECIAL_IDS = new Set(['starfall', 'whack', 'shadow', 'rhythm', 'icerink', 'melontower', 'sneeze', 'boarbump']);
const LOADED_SPECIALS = new Set();
export function registerSpecialModule(id) {
  if (id && SPECIAL_META[id]) LOADED_SPECIALS.add(id);
}
export function isSpecialLoaded(id) {
  if (!SPECIAL_META[id]) return false;
  return !OPTIONAL_SPECIAL_IDS.has(id) || LOADED_SPECIALS.has(id);
}
export function specialScheduledAt(stage) {
  const st = Math.round(Number(stage) || 0);
  const id = DAILY_SPECIAL_SCHEDULE[st] || null;
  return id && SPECIAL_META[id] && isSpecialLoaded(id) ? id : null;
}
export const DAILY_EXTRA_STONE_CAP = 4;
export const DAILY_SPECIAL_EXP_WIN = 0.35;
export const DAILY_SPECIAL_EXP_FAIL = 0.15;
export const DAILY_SPECIAL_STAR_COINS = { 0: 10, 1: 22, 2: 28, 3: 35 };
export const PUZZLE_CHEST_BONUS_STARS = 10;
export const SHADOW_LEVEL_BONUS_STARS = { 1: 0, 2: 5, 3: 10 };

export function dailySpecialStage(sv) {
  if (sv && sv.dailySpecial && sv.dailySpecial.day === (sv.day || today()) && sv.dailySpecial.stage >= 1) {
    return Math.max(1, Math.min(STAGES, Math.round(sv.dailySpecial.stage)));
  }
  return Math.max(1, Math.min(STAGES, (sv && sv.cleared) || (sv && sv.stage) || 1));
}
export function dailySpecialType(sv, stageOverride = null) {
  if (typeof stageOverride === 'number') return specialScheduledAt(stageOverride);
  if (!BETA || !sv) return null;
  const ds = ensureDailySpecial(sv);
  const id = ds.type || '';
  return id && SPECIAL_META[id] && isSpecialLoaded(id) ? id : null;
}
// 打完（或首次通關）主線第 N 關時呼叫：若表上第 N 關有排程，解鎖今日特殊關卡（同一天只觸發一次）
export function triggerDailySpecialForStage(sv, clearedStage) {
  if (!BETA || !sv) return null;
  const st = Math.max(1, Math.min(STAGES, Math.round(Number(clearedStage) || 0)));
  const spId = preview ? previewSpecial(sv) : specialScheduledAt(st);
  if (!spId) return null;
  const ds = ensureDailySpecial(sv);
  if (ds.settled || ds.type) return null;
  ds.type = spId;
  ds.stage = st;
  ds.addedByParent = false;
  ds.popupShown = false;
  return spId;
}
// 家長專區判斷今日能否加開一場特殊關卡：當天沒有排到（未解鎖且今日可打主線無排程）且今天還沒玩過
export function canParentAddDailySpecial(sv) {
  if (!BETA || !sv) return { ok: false, reason: 'off' };
  const ds = ensureDailySpecial(sv);
  if (ds.settled) return { ok: false, reason: 'played' };
  if (ds.type) {
    return {
      ok: false,
      reason: ds.addedByParent ? 'alreadyAdded' : 'alreadyScheduled',
      scheduledType: ds.type,
      scheduledStage: ds.stage || dailySpecialStage(sv),
    };
  }
  const ms = mainStatus(sv);
  const upSp = ms.ok ? upcomingSpecial(sv) : null;
  if (upSp) {
    return { ok: false, reason: 'upcomingScheduled', scheduledType: upSp, scheduledStage: sv.stage };
  }
  return { ok: true, reason: '' };
}
export function parentAddDailySpecial(sv, spId) {
  if (!BETA || !sv) return false;
  if (!spId || !SPECIAL_META[spId] || !isSpecialLoaded(spId)) return false;
  const chk = canParentAddDailySpecial(sv);
  if (!chk.ok) return false;
  const ds = ensureDailySpecial(sv);
  ds.type = spId;
  ds.stage = Math.max(1, Math.min(STAGES, (sv.cleared || sv.stage || 1)));
  ds.addedByParent = true;
  ds.popupShown = false;
  return true;
}
// 打怪類 5 種特殊關卡動態難度倍率：以 refProfile(stage, cls, 'base') 為標準戰力，與目前實際戰力比較，補一半差距，上下限 0.75～1.25
export function specialPowerScale(sv, stage = null) {
  if (!BETA || !sv) return { mul: 1, ratio: 1, hpRatio: 1, atkRatio: 1, defRatio: 1, stage: 1 };
  const st = Math.max(1, Math.min(STAGES, Math.round(stage || dailySpecialStage(sv) || 1)));
  const ref = calcStats(refProfile(st, sv.cls, 'base'));
  const cur = calcStats(sv);
  const hpRatio = cur.hp / Math.max(1, ref.hp);
  const atkRatio = cur.atk / Math.max(1, ref.atk);
  const defRatio = cur.def / Math.max(1, ref.def);
  const ratio = atkRatio * 0.60 + hpRatio * 0.25 + defRatio * 0.15;
  const mul = Math.max(0.75, Math.min(1.25, +(1 + (ratio - 1) * 0.5).toFixed(3)));
  return {
    mul,
    ratio: +ratio.toFixed(3),
    hpRatio: +hpRatio.toFixed(3),
    atkRatio: +atkRatio.toFixed(3),
    defRatio: +defRatio.toFixed(3),
    stage: st,
  };
}

// ---- 等級 ----
export const expNeed = (lv) => Math.round(50 + 18 * lv + 0.9 * lv * lv);   // 練功＋主線，約期末才到 Lv50
export function stageReward(stage, win) {
  const boss = isBossStage(stage);
  // 120 關版：整學期總經驗、總金幣跟舊的 100 關版差不多（每關少一點、關數多一點）
  const exp = Math.round((67 + stage * 4.2) * (boss ? 1.5 : 1) * (win ? 1 : 0.6));
  const coins = Math.round((42 + stage * 2.8) * 1.2 * (boss ? 1.5 : 1) * (win ? 1 : 0.5));
  const raw = ((boss ? 4 : 1 + (Math.random() < 0.5 ? 1 : 0)) + (stage <= 12 ? 1 : 0)) * 1.5;   // 一般關平均約 2.3 顆、Boss 6 顆
  const stones = win ? Math.floor(raw) + (Math.random() < raw % 1 ? 1 : 0) : 1;   // 前 12 關過關多送；沒過關只給 1 顆，避免故意輸來刷石頭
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
// 能力點推薦比例：主屬性 6 成、體力 4 成（一鍵整理、幫我配點共用）
export const mainStat = (cls) => (cls === 'mage' ? 'int' : 'str');
export function autoStats(sv) {
  const main = mainStat(sv.cls); let n = 0;
  while (sv.statPts > 0) { const tot = sv.stats[main] + sv.stats.vit; sv.stats[main] <= tot * 0.6 ? sv.stats[main]++ : sv.stats.vit++; sv.statPts--; n++; }
  return n;
}
// 幫我配點：全部退回重配後的樣子（只回傳結果，不改存檔）；出戰的 2 招不變
export function planBuild(sv) {
  const sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0);
  const t = { ...sv, stats: { str: 0, int: 0, vit: 0, agi: 0 }, statPts: sv.statPts + sum(sv.stats), sl: {}, skillPts: sv.skillPts + Object.values(sv.sl || {}).reduce((a, b) => a + Math.max(0, (b || 1) - 1), 0) };
  t.skSlots = skSlotsOf(sv.cls, sv.level, sv.sl, sv.skSlots);
  autoStats(t); autoSkills(t);
  return { stats: t.stats, statPts: t.statPts, sl: t.sl, skillPts: t.skillPts };
}
// 現有技能點推薦先升哪幾招
export function recSkills(sv) {
  if (!(sv.skillPts > 0)) return [];
  const t = { ...sv, sl: { ...sv.sl } }; autoSkills(t);
  return Object.keys(t.sl).filter(k => skLv(t, k) > skLv(sv, k));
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
// 主線減傷（每件 %）：依稀有度，+9 起每級再多 1%。上一章的裝備只算一半（換章前 8 關照算，含第一隻 Boss），更早的不算
export const MDR = { rar: [0, 1, 5, 8], plus: [1, 2, 3, 4], cap: 60 };
export const itemMdr = (it) => (MDR.rar[it.rarity] || 0) + (it.plus >= 9 ? MDR.plus[Math.min(3, it.plus - 9)] : 0);
export function mainDr(equip, stage) {
  const c = Math.floor((stage - 1) / CH_LEN) + 1, rel = (stage - 1) % CH_LEN + 1; let v = 0;
  for (const slot of SLOTS) { const it = equip && equip[slot]; if (it) v += itemMdr(it) * (it.set >= c ? 1 : it.set === c - 1 ? (rel <= 8 ? 1 : 0.5) : 0); }
  return Math.min(MDR.cap, v);
}
export function itemStats(it, cls) { const s = itemBase(it, cls), v = itemMdr(it); if (s && v) s.mdr = v; return s; }
function itemBase(it, cls) {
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
export const statLabel = { atk: '攻擊', hp: '生命', def: '防禦', crit: '爆擊%', skill: '技能傷害%', mdr: '主線減傷%' };
export const itemPrice = (it) => Math.round((60 + 90 * (it.set - 1) ** 1.4) * [1, 2.2, 4.5, 9][it.rarity] * (1 + 0.25 * it.plus));
// 賣價壓扁：Ch1 基本不變，Ch5 傳說約 685（避免後期賣裝造成金幣大通膨）
export const sellPrice = (it) => it.starter && !it.plus ? 0 : Math.round((60 + 90 * (it.set - 1) ** 1.2) * [1, 1.5, 2.2, 3.2][it.rarity] * 0.4 * (1 + 0.15 * it.plus));   // 送的見習裝不能賣錢
// 強化：+1～+6 一定成功；+7 以上會失敗（失敗不掉級，只花掉材料）
export const enhanceRate = (plus) => [1, 1, 1, 1, 1, 1, 1, 0.85, 0.75, 0.65, 0.55, 0.45, 0.4][plus + 1] ?? 0;
export const enhanceCost = (it) => ({ stones: 1 + Math.floor(it.plus / 3), coins: Math.round(25 * it.set * (it.plus + 1) * (it.plus >= 6 ? 0.7 : 1)) });   // +7 起金幣打 7 折，拿到的石頭才用得掉
// 進度格：+10／+11／+12 要成功 2／3／4 次、把格子填滿才升級；失敗不扣格。全破後一次成功就升級（靠星龍補滿裝）
export const enhanceNeed = (plus, sv) => (sv && sv.cleared >= STAGES ? 1 : { 9: 2, 10: 3, 11: 4 }[plus] || 1);
export const enhanceStep = (it, sv) => Math.max(0, Math.min(enhanceNeed(it.plus, sv) - 1, Math.floor(Number(it.pg) || 0)));   // 已亮幾格
export function enhanceTry(it, sv, rnd = Math.random) {   // 回傳 up 升級／step 亮一格／fail 失敗（扣石頭、金幣由呼叫端處理）
  if (!(rnd() < enhanceRate(it.plus))) return 'fail';
  const n = enhanceStep(it, sv) + 1;
  if (n < enhanceNeed(it.plus, sv)) { it.pg = n; return 'step'; }
  it.plus++; delete it.pg; return 'up';
}
export function passPlus(oldIt, newIt, plus) {   // 強化繼承：等級沒變時，亮起的格子也一起帶走
  if (plus === oldIt.plus && oldIt.pg) newIt.pg = oldIt.pg; else delete newIt.pg;
  newIt.plus = plus; oldIt.plus = 0; delete oldIt.pg;
}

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

// ---- 外觀換色：髮色（創角免費、商城 300 金幣；BETA 改為 60 星彩幣）與翅膀染色（商城 500 金幣；BETA 改為 100 星彩幣）----
export const HAIR_DYE_PRICE = 300;
export const WING_DYE_PRICE = 500;
export const HAIR_DYE_STAR_PRICE = 60;
export const WING_DYE_STAR_PRICE = 100;
export const hairDyePrice = () => (BETA ? HAIR_DYE_STAR_PRICE : HAIR_DYE_PRICE);
export const wingDyePrice = () => (BETA ? WING_DYE_STAR_PRICE : WING_DYE_PRICE);
export const HAIR_COLORS = {
  sky:         { id: 'sky',         name: '天空藍', swatch: '#4ea2f2', pal: ['#1c4f9c', '#4ea2f2', '#bfe4ff'] },
  lavender:    { id: 'lavender',    name: '薰衣紫', swatch: '#9872e8', pal: ['#4c2f96', '#9872e8', '#e2d1ff'] },
  sakura:      { id: 'sakura',      name: '櫻花粉', swatch: '#ff9ac2', pal: ['#b84a7c', '#ff9ac2', '#ffe4f0'] },
  honey:       { id: 'honey',       name: '蜂蜜金', swatch: '#f7be45', pal: ['#b37416', '#f7be45', '#fff2b8'] },
  mint:        { id: 'mint',        name: '薄荷綠', swatch: '#5cd9ae', pal: ['#1f7a5e', '#5cd9ae', '#d4fff0'] },
  coral:       { id: 'coral',       name: '蜜桃橘', swatch: '#ff8e66', pal: ['#b54524', '#ff8e66', '#ffdfd0'] },
  cocoa:       { id: 'cocoa',       name: '可可棕', swatch: '#9e6b4f', pal: ['#4f2d1c', '#9e6b4f', '#e8c4ab'] },
  midnight:    { id: 'midnight',    name: '星空黑', swatch: '#495270', pal: ['#1a1e2e', '#495270', '#a6b2d6'] },
  // 通行證限定髮色（BETA 專用，不進入商店清單）
  star_silver: { id: 'star_silver', name: '星霜銀', swatch: '#d6e4ff', pal: ['#6e7ea8', '#d6e4ff', '#ffffff'], passOnly: true },
  aurora_teal: { id: 'aurora_teal', name: '極光碧', swatch: '#42e6d6', pal: ['#147882', '#42e6d6', '#d8fffb'], passOnly: true },
  crimson_ruby:{ id: 'crimson_ruby',name: '緋紅星焰', swatch: '#f24b72', pal: ['#8c1438', '#f24b72', '#ffd1de'], passOnly: true },
};
export const HAIR_COLOR_LIST = Object.values(HAIR_COLORS).filter(c => !c.passOnly);
export const defaultHairColor = (cls) => (cls === 'mage' ? 'lavender' : 'sky');

export const WING_COLORS = {
  ice:         { id: 'ice',         name: '冰藍', swatch: '#6ecbff', pane: '#a8ecff', paneEm: '#38b6ff', deep: '#6ecbff', deepEm: '#1e8cff', frame: '#e4f8ff', frameEm: '#7ad8ff', vein: '#c8f4ff', shard: '#dff8ff', shardEm: '#5ac8ff', glow: '#78dcff' },
  sakura:      { id: 'sakura',      name: '粉櫻', swatch: '#ff8ec4', pane: '#ffc4e2', paneEm: '#ff5ca8', deep: '#ff84bd', deepEm: '#e03888', frame: '#fff0f7', frameEm: '#ffa6d2', vein: '#ffe0f0', shard: '#ffe8f4', shardEm: '#ff72b8', glow: '#ff8ec8' },
  emerald:     { id: 'emerald',     name: '翠綠', swatch: '#5ae09a', pane: '#a8ffd0', paneEm: '#28cc78', deep: '#5ae09a', deepEm: '#16a35e', frame: '#e6fff2', frameEm: '#78f0b2', vein: '#ccffe6', shard: '#e0fff0', shardEm: '#42df8e', glow: '#68eba6' },
  amethyst:    { id: 'amethyst',    name: '紫晶', swatch: '#b57aff', pane: '#dec2ff', paneEm: '#8f48ff', deep: '#b070ff', deepEm: '#6c2be0', frame: '#f5ecff', frameEm: '#c79aff', vein: '#ebd9ff', shard: '#f0e4ff', shardEm: '#a460ff', glow: '#ba80ff' },
  gold:        { id: 'gold',        name: '金陽', swatch: '#ffc947', pane: '#ffea9c', paneEm: '#ff9d1c', deep: '#ffc445', deepEm: '#e07800', frame: '#fff9e0', frameEm: '#ffd875', vein: '#fff2bf', shard: '#fff6d6', shardEm: '#ffb52e', glow: '#ffd05c' },
  night:       { id: 'night',       name: '暗夜', swatch: '#4b3d8f', pane: '#52429c', paneEm: '#3b2085', deep: '#281f54', deepEm: '#5a28b8', frame: '#a698e6', frameEm: '#7552d9', vein: '#b49cff', shard: '#7c63d6', shardEm: '#6a3be0', glow: '#7a52ff' },
  // 通行證限定翅膀色（BETA 專用）
  aurora_mint: { id: 'aurora_mint', name: '極光薄荷', swatch: '#52f0d8', pane: '#b0fff2', paneEm: '#26d6c2', deep: '#46e0cc', deepEm: '#149e96', frame: '#ebfffc', frameEm: '#84fae8', vein: '#d4fff8', shard: '#e8fffb', shardEm: '#3ce8d0', glow: '#6cf7e2', passOnly: true },
  rose_nebula: { id: 'rose_nebula', name: '玫瑰星雲', swatch: '#ff6ba8', pane: '#ffb8dc', paneEm: '#e63e96', deep: '#d6489a', deepEm: '#8f1e78', frame: '#fff0f8', frameEm: '#ff96cc', vein: '#ffd8ee', shard: '#ffe8f5', shardEm: '#f054a8', glow: '#ff7ec0', passOnly: true },
  dawn_prism:  { id: 'dawn_prism',  name: '晨曦琉璃', swatch: '#ffb07c', pane: '#ffe2b8', paneEm: '#ff8a5c', deep: '#f59272', deepEm: '#c85068', frame: '#fff8ec', frameEm: '#ffc69c', vein: '#ffecd6', shard: '#fff4e6', shardEm: '#ff9e72', glow: '#ffc296', passOnly: true },
};
export const WING_COLOR_LIST = Object.values(WING_COLORS).filter(c => !c.passOnly);
export function ensureOwnedColors(sv) {
  if (!sv) return { hair: [], wing: [] };
  const defH = defaultHairColor(sv.cls || 'knight');
  const hair = Array.isArray(sv.ownedHairColors) ? sv.ownedHairColors.filter(id => HAIR_COLORS[id] && !HAIR_COLORS[id].passOnly) : [];
  if (!hair.includes(defH)) hair.push(defH);
  if (sv.hairColor && HAIR_COLORS[sv.hairColor] && !HAIR_COLORS[sv.hairColor].passOnly && !hair.includes(sv.hairColor)) hair.push(sv.hairColor);
  sv.ownedHairColors = [...new Set(hair)];
  const wing = Array.isArray(sv.ownedWingColors) ? sv.ownedWingColors.filter(id => WING_COLORS[id] && !WING_COLORS[id].passOnly) : [];
  if (!wing.includes('ice')) wing.push('ice');
  if (sv.wingColor && WING_COLORS[sv.wingColor] && !WING_COLORS[sv.wingColor].passOnly && !wing.includes(sv.wingColor)) wing.push(sv.wingColor);
  sv.ownedWingColors = [...new Set(wing)];
  return { hair: sv.ownedHairColors, wing: sv.ownedWingColors };
}
export function isHairColorOwned(sv, id) {
  if (!BETA || !sv || !HAIR_COLORS[id] || HAIR_COLORS[id].passOnly) return false;
  return ensureOwnedColors(sv).hair.includes(id);
}
export function isWingColorOwned(sv, id) {
  if (!BETA || !sv || !WING_COLORS[id] || WING_COLORS[id].passOnly) return false;
  return ensureOwnedColors(sv).wing.includes(id);
}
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
// 第 120 關過關（星龍挑戰開放）後：傳說機率提高、每個里程碑多一件，並優先給還沒有傳說的部位，讓裝備補得滿
export const ENDLESS_MS_DRAGON = { items: 2, rar: { 10: [0, 55, 40, 5], 15: [0, 38, 50, 12], 20: [0, 0, 75, 25], 25: [0, 0, 60, 40] } };
export const dragonOpen = (sv) => (sv.cleared || 0) >= STAGES;
function endlessSlot(sv, got) {   // 星耀傳說還缺的部位（身上、背包、這次剛拿到的都算有）
  const have = [...Object.values(sv.equip || {}), ...(sv.bag || []), ...got].filter(it => it && it.rarity === 3 && it.set === chapterOf(STAGES)).map(it => it.slot);
  const miss = SLOTS.filter(s => !have.includes(s)), L = miss.length ? miss : SLOTS;
  return L[(Math.random() * L.length) | 0];
}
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
  let stones = cfg.stones;
  if (BETA) {
    const used = Math.max(0, Number(g.stones) || 0);
    stones = Math.min(cfg.stones, Math.max(0, DAILY_EXTRA_STONE_CAP - used));
    g.stones = used + stones;
  }
  const items = [];
  if (dragonOpen(sv)) for (let i = 0; i < ENDLESS_MS_DRAGON.items; i++) items.push(makeItem(endlessSlot(sv, items), chapterOf(st), rollWeightedRarity(ENDLESS_MS_DRAGON.rar[Math.min(25, n)])));
  else items.push(makeItem(SLOTS[(Math.random() * 4) | 0], chapterOf(st), rollWeightedRarity(cfg.rar)));
  return { n, coins: Math.round(stageReward(st, true).coins * cfg.coins), stones, stonesCapped: BETA && stones < cfg.stones, items, item: items.reduce((a, b) => (b.rarity > a.rarity ? b : a)) };
}

export function sanitizeDailySpecial(raw) {
  const d = { day: '', settled: false, won: false, stars: 0, popupShown: false, usedExp: 0, usedCoins: 0, usedStones: 0, type: '', stage: 0, addedByParent: false };
  if (!raw || typeof raw !== 'object') return d;
  const rawType = typeof raw.type === 'string' && SPECIAL_META[raw.type] ? raw.type : '';
  const rawStage = Math.max(0, Math.min(STAGES, Math.floor(Number(raw.stage) || 0)));
  return {
    day: typeof raw.day === 'string' ? raw.day : '',
    settled: Boolean(raw.settled),
    won: Boolean(raw.won),
    stars: Math.max(0, Math.min(3, Math.floor(Number(raw.stars) || 0))),
    popupShown: Boolean(raw.popupShown),
    usedExp: Math.max(0, Math.floor(Number(raw.usedExp) || 0)),
    usedCoins: Math.max(0, Math.floor(Number(raw.usedCoins) || 0)),
    usedStones: Math.max(0, Math.floor(Number(raw.usedStones) || 0)),
    type: rawType,
    stage: rawStage,
    addedByParent: Boolean(raw.addedByParent),
  };
}
export function ensureDailySpecial(sv) {
  if (!sv) return sanitizeDailySpecial(null);
  const day = sv.day || today();
  const ds = sanitizeDailySpecial(sv.dailySpecial);
  if (ds.day !== day) {
    sv.dailySpecial = { day, settled: false, won: false, stars: 0, popupShown: false, usedExp: 0, usedCoins: 0, usedStones: 0, type: '', stage: 0, addedByParent: false };
  } else {
    sv.dailySpecial = ds;
  }
  return sv.dailySpecial;
}
export function dailyPoolInfo(sv) {
  const base = stageReward(endlessStage(sv), true);
  const g = eDay(sv);
  const expCap = Math.round(base.exp * ENDLESS.capFrac);
  const coinCap = Math.round(base.coins * ENDLESS.capFrac);
  const usedStones = Math.max(0, Number(g.stones) || 0);
  return {
    expUsed: g.exp || 0, expCap, expLeft: Math.max(0, expCap - (g.exp || 0)),
    coinsUsed: g.coins || 0, coinCap, coinsLeft: Math.max(0, coinCap - (g.coins || 0)),
    stonesUsed: usedStones, stoneCap: DAILY_EXTRA_STONE_CAP, stonesLeft: Math.max(0, DAILY_EXTRA_STONE_CAP - usedStones),
  };
}
export function settleDailySpecial(sv, { win = false, stars = 1, bonusStarCoins = 0 } = {}) {
  if (!BETA || !sv) {
    return { practice: true, exp: 0, coins: 0, stones: 0, wantStones: 0, stonesCapped: false, expCapped: false, coinsCapped: false, starCoins: 0, baseStarCoins: 0, bonusStarCoins: 0 };
  }
  const ds = ensureDailySpecial(sv);
  if (ds.settled) {
    return { practice: true, exp: 0, coins: 0, stones: 0, wantStones: 0, stonesCapped: false, expCapped: false, coinsCapped: false, starCoins: 0, baseStarCoins: 0, bonusStarCoins: 0 };
  }
  const base = stageReward(endlessStage(sv), true);
  const g = eDay(sv);
  const expCap = Math.round(base.exp * ENDLESS.capFrac);
  const coinCap = Math.round(base.coins * ENDLESS.capFrac);
  const frac = win ? DAILY_SPECIAL_EXP_WIN : DAILY_SPECIAL_EXP_FAIL;
  const wantExp = Math.round(base.exp * frac);
  const wantCoins = Math.round(base.coins * frac);
  const exp = Math.max(0, Math.min(wantExp, expCap - (g.exp || 0)));
  const coins = Math.max(0, Math.min(wantCoins, coinCap - (g.coins || 0)));
  const sNorm = win ? Math.max(1, Math.min(3, Math.round(stars || 1))) : 0;
  const wantStones = win ? (sNorm >= 3 ? 3 : 2) : 0;
  const usedStones = Math.max(0, Number(g.stones) || 0);
  const stones = Math.min(wantStones, Math.max(0, DAILY_EXTRA_STONE_CAP - usedStones));
  const baseStarCoins = DAILY_SPECIAL_STAR_COINS[sNorm] ?? 10;
  const extraStar = win ? Math.max(0, Math.floor(Number(bonusStarCoins) || 0)) : 0;
  const starCoins = baseStarCoins + extraStar;

  g.exp = (g.exp || 0) + exp;
  g.coins = (g.coins || 0) + coins;
  g.stones = usedStones + stones;
  sv.coins = (sv.coins || 0) + coins;
  sv.stones = (sv.stones || 0) + stones;
  sv.starCoins = Math.max(0, Math.floor(Number(sv.starCoins) || 0)) + starCoins;
  ds.settled = true;
  ds.won = !!win;
  ds.stars = sNorm;
  ds.usedExp = exp;
  ds.usedCoins = coins;
  ds.usedStones = stones;
  return {
    practice: false,
    exp, coins, stones, wantStones,
    stonesCapped: stones < wantStones,
    expCapped: exp < wantExp,
    coinsCapped: coins < wantCoins,
    starCoins, baseStarCoins, bonusStarCoins: extraStar,
  };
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
    paladin: { name: ['聖騎士', '光輝聖騎士'], icon: '🛡️', color: '#ffe066', tag: '最耐打：聖光護盾自動擋傷害，破掉還會反擊',
      t: ['【招牌】聖光護盾：每 10 秒自動長出，破掉時聖光反擊｜生命 +8%、防禦 +10%、攻擊 +4%｜完美格擋回 5% 生命｜盾擊衝鋒、烈焰劍痕、聖劍審判傷害 +25%', '聖光護盾更厚｜生命 +15%、防禦 +18%、攻擊 +8%｜受傷 -8%｜第 3 刀放出大聖光波'],
      mul: [{ hp: 1.08, def: 1.10, atk: 1.04 }, { hp: 1.15, def: 1.18, atk: 1.08 }] },
    berserker: { name: ['狂戰士', '怒焰狂戰士'], icon: '🔥', color: '#ff5a3c', tag: '最會衝：連續攻擊累積怒氣，進入狂暴猛打回血',
      t: ['【招牌】怒氣狂暴：打滿怒氣後 6 秒攻速 +30%、傷害 +15%、打中回血｜生命 +4%、攻擊 +8%、爆擊 +8%｜生命越低攻擊越高（最多 +30%）、受傷越少（最多 -20%）｜旋風斬、破甲重斬傷害 +25%', '生命 +6%、攻擊 +12%、爆擊 +10%｜打倒怪物回 4% 生命｜旋風斬變火焰龍捲（再 +15%）'],
      mul: [{ hp: 1.04, atk: 1.08, crit: 8 }, { hp: 1.06, atk: 1.12, crit: 10 }] },
  },
  mage: {
    elem: { name: ['元素大法師', '元素賢者'], icon: '☄️', color: '#ff8a3d', tag: '爆發最強：集滿 3 顆元素球就引發大爆炸',
      t: ['【招牌】元素爆發：放招集滿 3 顆元素球，下一發普攻大爆炸，並補滿魔法護盾｜魔法護盾：每 12 秒長出，吸收 15% 生命的傷害，閃現後也會補滿｜生命 +12%、攻擊 +10%、技能傷害 +14%｜4 招攻擊招傷害 +20%｜普攻命中小爆炸', '元素爆發更痛｜生命 +12%、攻擊 +13%、技能傷害 +17%｜火焰爆裂多一顆隕石｜冰霜新星冰凍更久'],
      mul: [{ hp: 1.12, atk: 1.10, skill: 14 }, { hp: 1.12, atk: 1.13, skill: 17 }] },
    star: { name: ['星辰祭司', '星辰大祭司'], icon: '🌟', color: '#c58cff', tag: '最會補：守護星自動攻擊，還幫隊友補血',
      t: ['【招牌】守護星：每 4.5 秒自動攻擊，並幫自己和隊友補血｜魔法護盾：每 12 秒長出，吸收 8% 生命的傷害，閃現後立刻補滿｜生命 +14%、攻擊 +4%、技能傷害 +8%、冷卻 -10%｜治癒之光多回 8%｜普攻穿透 2 隻', '守護星補更多｜生命 +14%、攻擊 +4%、技能傷害 +8%、冷卻 -12%｜每 24 秒自動星盾擋下一次沒格擋到的攻擊｜星隕風暴多 2 顆'],
      mul: [{ hp: 1.14, atk: 1.04, skill: 8, cdr: 10 }, { hp: 1.14, atk: 1.04, skill: 8, cdr: 12 }] },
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
    name: cleanName(sv.name),
    petName: sv.activePet ? petNick(sv, sv.activePet) : '',
    clsName: cls === 'knight' ? '劍士' : '法師',
    gender: normalizeGender(sv.gender),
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
const REF_END_PLUS = [6, 7, 7, 8, 8];   // 基準角色每章結束時的強化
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
// 參考角色存檔：tier = 'base'（運氣差：1 傳說 +8～+9）／'mid'（認真玩）／'lucky'（認真玩又好運）／'max'（滿裝：全傳說 +12）
// 認真／好運的裝備：用 tools_econ.js 模擬 800 個「每天認真玩」的學期，取打那一關之前的中位數／前 10%（受當時的石頭、金幣、掉寶限制，不是全滿）
// 每關一組：等級 本章件數 本章傳說 舊章傳說 本章稀有以上 強化總和
const REF_GEAR = {
  mid: '1 4 0 0 0 0,2 4 0 0 1 5,3 4 0 0 2 9,4 4 0 0 2 12,5 4 0 0 3 15,6 4 0 0 3 18,6 4 1 0 3 20,7 4 1 0 4 22,8 4 1 0 4 25,8 4 1 0 4 27,9 4 1 0 4 29,9 4 1 0 4 31,10 4 1 0 4 32,10 4 1 0 4 33,11 4 2 0 4 35,11 4 2 0 4 36,12 4 2 0 4 36,13 4 2 0 4 37,13 4 2 0 4 37,14 4 2 0 4 37,14 4 2 0 4 38,14 4 2 0 4 38,15 4 2 0 4 38,15 4 2 0 4 39,16 0 0 2 0 39,16 2 0 1 1 33,17 3 0 1 2 32,17 4 0 0 2 32,18 4 0 0 3 32,18 4 0 0 3 33,18 4 1 0 3 34,19 4 1 0 3 35,19 4 1 0 4 36,20 4 1 0 4 36,20 4 1 0 4 37,21 4 1 0 4 37,21 4 1 0 4 38,21 4 1 0 4 38,22 4 2 0 4 38,22 4 2 0 4 39,23 4 2 0 4 39,23 4 2 0 4 40,23 4 2 0 4 40,24 4 2 0 4 40,24 4 2 0 4 40,24 4 2 0 4 40,25 4 2 0 4 41,25 4 2 0 4 41,26 0 0 2 0 41,26 1 0 2 1 38,26 2 0 1 2 37,27 3 0 1 2 36,27 3 0 1 3 36,27 3 1 1 3 36,28 4 1 0 3 36,28 4 1 0 3 37,28 4 1 0 4 37,29 4 1 0 4 37,29 4 1 0 4 38,29 4 1 0 4 38,30 4 1 0 4 38,30 4 2 0 4 39,30 4 2 0 4 39,31 4 2 0 4 39,31 4 2 0 4 40,32 4 2 0 4 40,32 4 2 0 4 40,32 4 2 0 4 40,32 4 2 0 4 41,33 4 2 0 4 41,33 4 2 0 4 41,33 4 2 0 4 41,34 0 0 3 0 41,34 1 0 2 1 40,35 2 0 2 1 38,35 2 0 2 2 38,35 2 0 2 2 38,35 3 0 1 2 38,36 3 1 1 2 38,36 3 1 1 3 38,36 3 1 1 3 38,37 3 1 1 3 38,37 3 1 1 3 39,37 3 1 1 3 39,38 3 1 1 3 39,38 3 2 1 3 40,38 3 2 1 3 40,39 3 2 1 3 40,39 3 2 1 3 40,39 3 2 1 3 40,40 3 2 1 3 40,40 3 2 1 3 41,40 3 2 1 3 41,40 3 2 0 3 41,41 4 2 0 4 41,41 4 2 0 4 42,41 0 0 3 0 42,42 1 0 2 1 39,42 2 0 2 2 38,42 3 0 1 2 37,43 3 0 1 3 37,43 3 0 1 3 37,43 3 1 1 3 37,43 4 1 0 3 37,44 4 1 0 4 38,44 4 1 0 4 38,44 4 1 0 4 38,45 4 1 0 4 39,45 4 1 0 4 39,45 4 2 0 4 39,45 4 2 0 4 40,46 4 2 0 4 40,46 4 2 0 4 40,46 4 2 0 4 40,47 4 2 0 4 41,47 4 2 0 4 41,47 4 2 0 4 41,47 4 2 0 4 41,48 4 2 0 4 41,48 4 2 0 4 42',
  lucky: '1 4 0 0 0 0,2 4 1 0 2 7,3 4 1 0 3 11,4 4 1 0 3 14,5 4 1 0 4 17,6 4 2 0 4 20,7 4 2 0 4 22,7 4 2 0 4 24,8 4 2 0 4 27,9 4 2 0 4 29,9 4 2 0 4 31,10 4 3 0 4 33,10 4 3 0 4 34,11 4 3 0 4 36,11 4 3 0 4 36,12 4 3 0 4 37,13 4 3 0 4 37,13 4 3 0 4 38,13 4 3 0 4 38,14 4 3 0 4 38,14 4 3 0 4 39,15 4 3 0 4 39,15 4 4 0 4 40,16 4 4 0 4 40,16 0 0 4 0 40,17 3 1 1 2 37,17 4 1 0 3 35,18 4 1 0 3 34,18 4 1 0 4 35,18 4 1 0 4 36,19 4 2 0 4 36,19 4 2 0 4 36,20 4 2 0 4 37,20 4 2 0 4 38,21 4 2 0 4 38,21 4 3 0 4 38,21 4 3 0 4 39,22 4 3 0 4 39,22 4 3 0 4 40,22 4 3 0 4 40,23 4 3 0 4 40,23 4 3 0 4 41,24 4 3 0 4 41,24 4 3 0 4 41,24 4 3 0 4 41,25 4 3 0 4 42,25 4 3 0 4 42,25 4 3 0 4 42,26 0 0 4 0 42,26 3 1 1 2 41,27 3 1 1 3 40,27 4 1 0 3 39,27 4 1 0 4 39,28 4 2 0 4 38,28 4 2 0 4 38,28 4 2 0 4 39,29 4 2 0 4 39,29 4 2 0 4 39,30 4 3 0 4 39,30 4 3 0 4 39,30 4 3 0 4 40,31 4 3 0 4 40,31 4 3 0 4 40,31 4 3 0 4 40,32 4 3 0 4 41,32 4 3 0 4 41,32 4 3 0 4 41,33 4 3 0 4 41,33 4 4 0 4 42,33 4 4 0 4 42,34 4 4 0 4 42,34 4 4 0 4 42,34 0 0 4 0 43,35 2 1 2 2 42,35 3 1 1 2 41,35 3 1 1 3 41,36 4 1 0 3 40,36 4 1 0 3 40,36 4 2 0 4 40,36 4 2 0 4 40,37 4 2 0 4 40,37 4 2 0 4 40,37 4 2 0 4 40,38 4 3 0 4 41,38 4 3 0 4 41,38 4 3 0 4 41,39 4 3 0 4 41,39 4 3 0 4 41,39 4 3 0 4 41,40 4 3 0 4 42,40 4 3 0 4 42,40 4 3 0 4 42,41 4 3 0 4 42,41 4 3 0 4 42,41 4 3 0 4 43,41 4 4 0 4 43,42 0 0 4 0 43,42 3 1 1 2 42,42 3 1 1 3 41,43 4 1 0 3 40,43 4 1 0 4 40,43 4 2 0 4 40,44 4 2 0 4 40,44 4 2 0 4 40,44 4 2 0 4 40,45 4 2 0 4 40,45 4 3 0 4 40,45 4 3 0 4 40,45 4 3 0 4 40,46 4 3 0 4 41,46 4 3 0 4 41,46 4 3 0 4 41,47 4 3 0 4 41,47 4 3 0 4 42,47 4 3 0 4 42,47 4 3 0 4 42,48 4 3 0 4 42,48 4 4 0 4 42,48 4 4 0 4 43,48 4 4 0 4 43',
};
const refGear = (tier, stage) => REF_GEAR[tier].split(',')[Math.max(1, Math.min(STAGES, stage)) - 1].split(' ').map(Number);
export function refProfile(stage, cls, tier = 'base') {
  const tName = tier === 'mid' || tier === 'lucky' || tier === 'max' ? tier : 'base';
  const rg = REF_GEAR[tName] ? refGear(tName, stage) : null;
  const lv = rg ? rg[0] : refLevel(stage);
  const pts = (lv - 1) * STAT_PER_LV, main = Math.round(pts * 0.6);
  const c = chapterOf(stage), rel = relOf(stage), t = (rel - 1) / (CH_LEN - 1);
  const sv = newSave(cls);
  sv.level = lv; sv.stage = stage; sv.skillPts = 0; sv.sl = refSkills(stage, cls, lv);
  sv.stats = { str: cls === 'knight' ? main : 0, int: cls === 'mage' ? main : 0, vit: pts - main, agi: 0 };
  if (lv >= ADV_LV[0]) { sv.adv = Object.keys(ADV[cls])[0]; sv.advT = lv >= ADV_LV[1] ? 2 : 1; }
  if (tName === 'max') {
    for (const slot of SLOTS) sv.equip[slot] = makeItem(slot, c, 3, MAX_PLUS);
  } else if (rg) {
    const [, cur, leg, oleg, rare, plus] = rg;
    ['weapon', 'acc', 'off', 'armor'].forEach((slot, i) => {   // 先換到新章的、傳說的都算在武器和飾品
      const now = i < cur || c === 1, rar = now ? (i < leg ? 3 : i < rare ? 2 : stage > 1 ? 1 : 0) : (i - cur < oleg ? 3 : 2);
      sv.equip[slot] = makeItem(slot, now ? c : c - 1, rar, Math.floor(plus / 4) + (i < plus % 4 ? 1 : 0));
    });
  } else {
    const ends = REF_END_PLUS;
    const prevEnd = c === 1 ? 3 : ends[c - 2];
    const start = prevEnd - 3;
    const plus = Math.round(start + (ends[c - 1] - start) * t);
    const legs = rel >= 12 ? ['acc'] : [];
    for (const slot of SLOTS) sv.equip[slot] = makeItem(slot, c, legs.includes(slot) ? 3 : 1, plus);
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

// ---- 角色外型性別（免費切換、數值完全相同；既有存檔預設 'male'）----
export const HERO_GENDERS = ['male', 'female'];
export const normalizeGender = (g) => (g === 'female' ? 'female' : 'male');

// ---- 存檔 ----
const KEY = 'hero-save-v1';
// 角色名字：最多 8 個字，去掉控制字元、角括號和多餘空白（隊友傳來的名字也走這裡）
export const NAME_MAX = 8;
export const cleanName = (s) => [...String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff<>]/g, '').replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('').trim();
// 寵物名字：每隻各自一個，沒取就用原本的種類名
export const petNick = (sv, id) => (sv && sv.petNames && cleanName(sv.petNames[id])) || '';
export const petName = (sv, id) => petNick(sv, id) || (PETS[id] ? PETS[id].name : '');
export function newSave(cls, hairColor = '', gender = 'male') {
  return {
    v: 1, cls, clsChanges: 0, gender: normalizeGender(gender), level: 1, exp: 0, statPts: 0, stats: { str: 0, int: 0, vit: 0, agi: 0 },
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
    ...(BETA ? {
      starCoins: 0,
      dailySpecial: sanitizeDailySpecial(null),
      ownedHairColors: [HAIR_COLORS[hairColor] ? hairColor : defaultHairColor(cls)],
      ownedWingColors: ['ice'],
    } : {}),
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
    const s = JSON.parse(localStorage.getItem(saveKey()));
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
      clsChanges: Math.max(0, Math.floor(Number(s.clsChanges) || 0)),
      stats: { ...d.stats, ...s.stats },
      equip: { ...d.equip, ...s.equip, wing: eqWing },
      sl: s.sl || {},
      bag: Array.isArray(s.bag) ? s.bag : [],
      wingBag,
      potions: Math.max(0, Math.min(POTION.maxCarry, Number(s.potions) || 0)),
      coins: (Number(s.coins) || 0) + Math.max(0, Math.min(2, (Number(s.potions) || 0) - POTION.maxCarry)) * potionPrice(s.stage || 1),   // 上限曾短暫是 5 瓶：多買的照原價退金幣
      wingGot: Boolean(s.wingGot || eqWing || wingBag.length > 0),
      wingAwakened,
      wingRerolls: Math.max(0, Number(s.wingRerolls) || 0),
      freeWingRerolls: Math.max(0, Math.floor(Number(s.freeWingRerolls) || 0)),
      pets, activePet, petPicked,
      petPickPending: Boolean(s.petPickPending && !petPicked),
      summonGot: Boolean(s.summonGot || (Number(s.cleared) || 0) >= SUMMON_STAGE),
      name: cleanName(s.name),
      petNames: Object.fromEntries(Object.keys(PETS).map(id => [id, cleanName(s.petNames && s.petNames[id])]).filter(([, n]) => n)),
      gender: normalizeGender(s.gender),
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
      pass: sanitizePassData(s.pass),
      home: sanitizeHomeData(s.home),
      ...(BETA || s.starCoins != null ? { starCoins: Math.max(0, Math.floor(Number(s.starCoins) || 0)) } : {}),
      ...(BETA || s.dailySpecial != null ? { dailySpecial: sanitizeDailySpecial(s.dailySpecial) } : {}),
    };
    if (BETA) ensureOwnedColors(sv);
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
// 週末不算天數時，上課日比關卡少：把 120 關平均分到「休業式前兩週」為止，有些天會開 2 關。最後兩週留給放假、請假補進度
export const weekdayPlan = (sv) => {
  const end = parse(sv.endDate || SEMESTER_END); end.setDate(end.getDate() - 14);
  const days = Math.max(1, daysBetween(sv.startDate || SEMESTER_START, `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`, true));
  return { days, rate: Math.max(1, Math.min(2, STAGES / days)) };
};
const stagesByDay = (sv, n) => (sv.noWeekend ? Math.ceil(n * weekdayPlan(sv).rate - 1e-6) : n);
export function progressCap(sv) {
  if (preview) return previewCap(previewDay(sv));
  const d = sv.day || today();
  const from = trial(sv) ? (sv.born || d) : (sv.startDate || SEMESTER_START);
  const n = stagesByDay(sv, daysBetween(from, d, sv.noWeekend));
  return Math.max(0, Math.min(STAGES, (d >= from ? Math.max(1, n) : n) + (sv.capAdj || 0)));   // 從週末開始又不算週末時，第一天也要有第 1 關
}
export const behind = (sv) => preview ? 0 : Math.max(0, progressCap(sv) - sv.cleared);   // 還有幾關可以補（含今天這關）
// 現在能不能打主線、不能的原因
export function mainStatus(sv) {
  if (sv.cleared >= STAGES) return { ok: false, why: 'done' };
  if (sv.dateWarn) return { ok: false, why: 'date' };
  if (preview && sv.cleared >= PREVIEW.to) return { ok: false, why: 'pvEnd' };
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
export const battleBase = () => (preview ? PREVIEW.battle : DAY.battle);
export const battleLeft = (sv) => Math.max(0, battleBase() + bonusOf(sv, 'battle') - (sv.battleUsed || 0));
export const campLeft = (sv) => Math.max(0, DAY.camp + bonusOf(sv, 'camp') - (sv.campUsed || 0));
let saveLock = false;   // 家長試玩關卡時鎖住存檔，避免參考角色蓋掉孩子的存檔
export const setSaveLock = (v) => { saveLock = !!v; };
// 每章傳說保底：記下哪幾章拿過傳說（賣掉也算）；打贏章末 Boss 時這章還沒有，過關掉落就是傳說
export function noteLegends(sv) {
  if (!sv || !sv.equip || !Array.isArray(sv.bag)) return;
  for (const it of [...SLOTS.map(k => sv.equip[k]), ...sv.bag]) if (it && it.rarity === 3) (sv.legCh = sv.legCh || {})[it.set] = 1;
}
export function pityLegend(sv, stage, drop, extra = []) {
  noteLegends(sv);
  if (relOf(stage) !== CH_LEN || drop.rarity === 3 || extra.some(it => it.rarity === 3) || (sv.legCh && sv.legCh[chapterOf(stage)])) return false;
  drop.rarity = 3; return true;
}
export function save(sv) { noteLegends(sv); if (saveLock) return true; try { localStorage.setItem(saveKey(), JSON.stringify(sv)); return true; } catch { return false; } }
export function wipe() { localStorage.removeItem(saveKey()); }
// ---- 假期搶先玩：家長開放幾天，從第 2 章用「認真玩」的角色開始；存檔完全獨立，不影響正式進度 ----
export const PREVIEW = { from: 25, to: 48, battle: 900, bossDay: 4, boss: 32 };   // 第 2 章；每天主線＋小遊戲＋無盡合計 15 分鐘；打完第 48 關就停，不給翅膀
const PREVIEW_SPECIALS = ['escort', 'rhythm', 'melontower', 'shadow', 'sneeze', 'icerink', 'boarbump', 'crystal', 'survive', 'mimic', 'starfall', 'whack', 'rescue'];   // 每個遊玩日一種小遊戲
export const previewDay = (sv) => Math.max(1, Math.floor(Number(sv && sv.pv && sv.pv.n) || 1));   // 第幾個「有玩的日子」，沒玩的天數不算
// 每天最多打到第幾關：第 1～3 天各 2～3 關（到 31），第 4 天只打第 32 關 Boss，之後每天 2 關
export const previewCap = (n) => (n < PREVIEW.bossDay ? PREVIEW.from + 2 * n : Math.min(PREVIEW.to, PREVIEW.boss + 2 * (n - PREVIEW.bossDay)));
export const previewSpecial = (sv) => { const id = PREVIEW_SPECIALS[(previewDay(sv) - 1) % PREVIEW_SPECIALS.length]; return isSpecialLoaded(id) ? id : 'crystal'; };
// 今天的主線：從第幾關到第幾關、共幾關、已過幾關
export function previewPlan(sv) {
  const n = previewDay(sv), to = previewCap(n), from = Math.min(to, Math.max(PREVIEW.from, Number(sv.pv && sv.pv.start) || (n > 1 ? previewCap(n - 1) + 1 : PREVIEW.from)));
  const total = (sv.pv && sv.pv.start === PREVIEW.to && sv.cleared >= PREVIEW.to && n > 1 && previewCap(n - 1) >= PREVIEW.to) ? 0 : to - from + 1;
  return { n, from, to, total, done: Math.max(0, Math.min(total, sv.cleared - from + 1)) };
}
// 下一個會解鎖的小遊戲：搶先玩每天第一次打完主線就開；平常照關卡排程
export function upcomingSpecial(sv) {
  if (!preview) return specialScheduledAt(sv.stage);
  const ds = ensureDailySpecial(sv);
  return ds.type || ds.settled ? null : previewSpecial(sv);
}
const PV_CFG = 'hero-preview-cfg-v1', PV_KEY = 'hero-preview-save-v1';
const isDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
export function previewCfg() {
  try {
    const c = JSON.parse(localStorage.getItem(PV_CFG));
    return c && isDay(c.from) && isDay(c.to) && c.from <= c.to ? { from: c.from, to: c.to, study: Boolean(c.study) } : null;
  } catch { return null; }
}
export function setPreviewCfg(c) {
  try { if (c) localStorage.setItem(PV_CFG, JSON.stringify(c)); else localStorage.removeItem(PV_CFG); return true; } catch { return false; }
}
export function previewLive() { const c = previewCfg(), t = today(); return Boolean(c && c.from <= t && t <= c.to); }
export const preview = previewLive();   // 開頁時決定；開始或到期要重新載入才會換存檔
function saveKey() { return preview ? PV_KEY : KEY; }
export const previewNeedsPick = (sv) => preview && !(sv && sv.pv && sv.pv.day >= today());   // 每天第一次進遊戲先選職業
export const wipePreview = () => localStorage.removeItem(PV_KEY);
export function mainPin() { try { return (JSON.parse(localStorage.getItem(KEY)) || {}).pin || ''; } catch { return ''; } }
export function patchMain(fields) {   // 搶先玩期間改密碼或學期日期時，同步寫回正式存檔（還沒有正式存檔就不用）
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.v === 1) localStorage.setItem(KEY, JSON.stringify({ ...s, ...fields }));
  } catch { /* 沒有正式存檔 */ }
}
export function newPreviewSave(cls, hair = '', gender = 'male') {
  const sv = refProfile(PREVIEW.from, cls, 'mid');
  sv.cleared = PREVIEW.from - 1; sv.coins = 500; sv.stones = 8; sv.potions = 3;
  sv.pets = []; sv.activePet = ''; sv.petPicked = false; sv.petPickPending = true;   // 讓孩子自己挑第一隻寵物
  if (HAIR_COLORS[hair]) sv.hairColor = hair;
  sv.gender = normalizeGender(gender); sv.pv = { day: today(), n: 1, start: PREVIEW.from, cls: {} };
  return sv;
}
// 每天換職業：等級、裝備、金幣、關卡共用；能力點與技能各職業分開記，第一次換過去自動配好
export function pickPreviewClass(sv, cls, hair = '', gender = 'male') {
  const pv = sv.pv = { cls: {}, n: 1, ...sv.pv };
  const newDay = !pv.day || pv.day < today();   // 日期往回調不算新的一天
  if (newDay) {
    pv.n = previewDay(sv) + 1;
    if (pv.n === PREVIEW.bossDay && sv.stage < PREVIEW.boss) { sv.stage = PREVIEW.boss; sv.cleared = PREVIEW.boss - 1; sv.fails = 0; }   // 前三天沒打完也直接到 Boss，確保第 4 天打得到
  }
  if (cls !== sv.cls) {
    const used = (sl) => Object.values(sl || {}).reduce((a, b) => a + Math.max(0, (b || 1) - 1), 0);
    const sp = (sv.skillPts || 0) + used(sv.sl), pts = (sv.level - 1) * STAT_PER_LV;
    pv.cls[sv.cls] = { stats: { ...sv.stats }, sl: { ...sv.sl }, skSlots: sv.skSlots || [], adv: sv.adv, advT: sv.advT };
    const o = pv.cls[cls]; sv.cls = cls;
    if (o) {
      Object.assign(sv, { stats: { ...o.stats }, sl: { ...o.sl }, skSlots: o.skSlots, adv: o.adv, advT: o.advT });
      sv.statPts = Math.max(0, pts - Object.values(sv.stats).reduce((a, b) => a + b, 0));
      sv.skillPts = Math.max(0, sp - used(sv.sl));
    } else {
      const main = Math.round(pts * 0.6);
      sv.stats = { str: cls === 'knight' ? main : 0, int: cls === 'mage' ? main : 0, vit: pts - main, agi: 0 };
      Object.assign(sv, { statPts: 0, sl: {}, skSlots: [], adv: null, advT: 0, skillPts: sp }); autoSkills(sv);
    }
  }
  if (HAIR_COLORS[hair]) sv.hairColor = hair;
  if (newDay) { pv.start = sv.stage; pv.day = today(); }
  sv.gender = normalizeGender(gender);
}
export function addExp(sv, n) {
  sv.exp += n; let ups = 0;
  while (sv.level < MAX_LV && sv.exp >= expNeed(sv.level)) { sv.exp -= expNeed(sv.level); sv.level++; sv.statPts += STAT_PER_LV; ups++; }
  if (sv.level >= MAX_LV) sv.exp = 0;
  return ups;
}
// 換職業：能力與技能點全退。第 1 次免費：裝備原封不動帶過去（裝備不分職業，自動變成新職業同等級的樣子）；
// 第 2 次起：裝備依售價 9 成換成金幣，送一套新職業見習裝
export const freeClassChange = (sv) => !(sv.clsChanges > 0);
export function changeClass(sv, cls) {
  const free = freeClassChange(sv);
  let refund = 0;
  if (!free) {
    const val = (it) => it.starter && !it.plus ? 0 : Math.round(itemPrice(it) * 0.9);   // 送的見習裝不退錢（防刷金幣）
    for (const slot of SLOTS) if (sv.equip[slot]) refund += val(sv.equip[slot]);
    for (const it of sv.bag) refund += val(it);
  }
  const spent = Object.values(sv.sl || {}).reduce((a, b) => a + Math.max(0, (b || 1) - 1), 0);
  sv.adv = null; sv.advT = 0;
  sv.cls = cls; sv.statPts = (sv.level - 1) * STAT_PER_LV; sv.stats = { str: 0, int: 0, vit: 0, agi: 0 };
  sv.skillPts += spent; sv.sl = {}; sv.skSlots = [];
  sv.clsChanges = (sv.clsChanges || 0) + 1;
  if (!free) {
    sv.coins += refund; sv.bag = [];
    sv.equip = { weapon: makeItem('weapon', 1, 0, 0, true), armor: makeItem('armor', 1, 0, 0, true), off: makeItem('off', 1, 0, 0, true), acc: makeItem('acc', 1, 0, 0, true), wing: sv.equip.wing || null };
  }
  if (BETA) ensureOwnedColors(sv);
  return { free, refund };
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
  if (cap === 1) r.informal = true;   // 暖身週、總結週沒有正式分數
  r.score = Math.max(r.score, score); r.spins = Math.max(r.spins, n);
  return r;
}
export const reviewInfo = (sv) => reviewToday(sv);
export const spinsLeft = (sv) => { const r = reviewToday(sv); return r ? Math.max(0, r.spins - r.used) : 0; };
// 抽一次：回傳 { idx: 停在第幾格, kind, text, item }，並直接把獎品放進存檔
export function rollSlot(sv, force = '') {   // force：家長試玩時指定要看的獎項
  const r = reviewToday(sv); if (!r || r.used >= r.spins) return null;
  let x = Math.random() * 100, kind = 'coin';
  for (const [k, v] of Object.entries(SLOT.kinds)) { if ((x -= v.w) < 0) { kind = k; break; } }
  if (force && SLOT.kinds[force]) kind = force;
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
  if (mode === 'endless' || mode === 'special') return null;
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
    sv.stageBest[key] = { grade, time: s, firstDate: today() };
    isNewGrade = true; isNewTime = true;
  } else {
    if (!prev.firstDate) prev.firstDate = today();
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
  // 通行證限定光效（BETA 專用，不影響原成就清單）
  moon_silver: {
    id: 'moon_silver', name: '月華銀輝', passOnly: true,
    col: '#cfe2ff', accent: '#ffffff', dark: '#2d3b66',
    swatch: 'linear-gradient(135deg,#ffffff,#b8d4ff 55%,#445994)',
    desc: '皎潔月光般的銀白流芒（通行證外觀）',
  },
  aurora_mint: {
    id: 'aurora_mint', name: '極光薄荷', passOnly: true,
    col: '#4ef0d4', accent: '#d8fff8', dark: '#0e4f54',
    swatch: 'linear-gradient(135deg,#d8fff8,#3de6c8 55%,#125e68)',
    desc: '清新極光微芒輕舞環繞（通行證外觀）',
  },
  sakura_petal: {
    id: 'sakura_petal', name: '櫻瓣流光', passOnly: true,
    col: '#ff8ec4', accent: '#ffe6f3', dark: '#6b1e48',
    swatch: 'linear-gradient(135deg,#ffe8f4,#ff84be 55%,#7c2254)',
    desc: '浪漫櫻粉星輝柔美綻放（通行證外觀）',
  },
  galaxy_halo: {
    id: 'galaxy_halo', name: '星河輝芒', passOnly: true,
    col: '#c87cff', accent: '#ffe88c', dark: '#2c1464',
    swatch: 'linear-gradient(135deg,#fff0a8,#b872ff 52%,#2a1868)',
    desc: '璀璨星河金紫光輝交織（通行證終章外觀）',
  },
};
export const AURA_STYLE_LIST = Object.values(AURA_STYLES).filter(s => !s.passOnly);

// ---- 讀取學習區累計完成天數（從 hero-study-v1 讀取；沒資料時回傳 0 忽略） ----
const STUDY_SUBJ_IDS = ['chi', 'mat', 'soc', 'sci', 'eng'];
export function readStudyDays() {
  try {
    if (typeof localStorage === 'undefined') return 0;
    const raw = localStorage.getItem('hero-study-v1');
    if (!raw) return 0;
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== 'object' || !obj.days || typeof obj.days !== 'object') return 0;
    // 家長設成「不用」的科目不列入
    const pubs = obj.pubs && obj.pubs[obj.grade], ex = obj.engExtra && obj.engExtra[obj.grade];
    let need = pubs ? STUDY_SUBJ_IDS.filter(id => pubs[id] || (id === 'eng' && ex)) : STUDY_SUBJ_IDS;
    if (!need.length) need = STUDY_SUBJ_IDS;
    let cnt = 0;
    for (const dayRec of Object.values(obj.days)) {
      if (!dayRec || typeof dayRec !== 'object') continue;
      const doneAll = need.every(sid => Array.isArray(dayRec[sid]) && dayRec[sid].length > 0);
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
  if (!st) return false;
  if (st.passOnly) return Boolean(BETA && isPassCosmeticUnlocked(sv, 'aura', auraId));
  return Boolean(isAchvUnlocked(sv, st.achv));
}
export function titleNameById(id) {
  if (id && ACHV_MAP[id] && ACHV_MAP[id].title) return ACHV_MAP[id].title;
  if (BETA && id && PASS_TITLES[id]) return PASS_TITLES[id].name;
  return '';
}
export function titleText(sv) {
  if (!sv || !sv.title) return '';
  if (isAchvUnlocked(sv, sv.title)) return titleNameById(sv.title);
  if (BETA && PASS_TITLES[sv.title] && isPassCosmeticUnlocked(sv, 'title', sv.title)) return PASS_TITLES[sv.title].name;
  return '';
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


// ================= BETA：星光通行證（免費・一學期 50 階）與營地家園裝飾 =================
export const PASS_MAX_TIER = 50;
export const PASS_TIER_XP = 300;   // 滿階 15,000 點；每日 3 任務約 100~175 點，約 2~3 天升 1 階，140 天學期認真玩剛好拿完

export const PASS_TITLES = {
  pass_novice:   { id: 'pass_novice',   name: '星光見習生',   icon: '🌟' },
  pass_explorer: { id: 'pass_explorer', name: '逐星冒險家',   icon: '🧭' },
  pass_galaxy:   { id: 'pass_galaxy',   name: '銀河騎士團',   icon: '🌌' },
  pass_star:     { id: 'pass_star',     name: '星海初探',     icon: '✨' },
  pass_legend:   { id: 'pass_legend',   name: '星光傳奇勇者', icon: '👑' },
};

export const AVATAR_FRAMES = {
  starlight: { id: 'starlight', name: '晨星微光', icon: '⭐', cls: 'frm-starlight', desc: '金藍微星點綴頭像外框' },
  sakura:    { id: 'sakura',    name: '櫻雲金邊', icon: '🌸', cls: 'frm-sakura',    desc: '粉櫻與鎏金交織的華美頭像框' },
  frost:     { id: 'frost',     name: '霜晶星環', icon: '❄️', cls: 'frm-frost',     desc: '晶瑩雪鑽環繞的冰藍頭像框' },
  crown:     { id: 'crown',     name: '星冠秘紋', icon: '👑', cls: 'frm-crown',     desc: '皇冠徽記與極光流輝頭像框' },
};
export const AVATAR_FRAME_LIST = Object.values(AVATAR_FRAMES);

export const PET_ACCESSORIES = {
  ribbon:   { id: 'ribbon',   name: '星星蝴蝶結', icon: '🎀', color: '#ff8ec4', desc: '寵物頭頂戴上可愛粉櫻蝴蝶結' },
  crown:    { id: 'crown',    name: '小金皇冠',   icon: '👑', color: '#ffd95a', desc: '寵物頭頂戴上閃亮迷你皇冠' },
  star_hat: { id: 'star_hat', name: '魔法星帽',   icon: '🎩', color: '#8f6eff', desc: '寵物戴上星光尖頂魔法帽' },
  halo:     { id: 'halo',     name: '天使星環',   icon: '😇', color: '#fff1a6', desc: '寵物頭頂懸浮金色光環' },
  scarf:    { id: 'scarf',    name: '星辰圍巾',   icon: '🧣', color: '#6ecbff', desc: '寵物戴上飄逸星藍小圍巾' },
};
export const PET_ACCESSORY_LIST = Object.values(PET_ACCESSORIES);

export const WIN_POSES = {
  confetti:    { id: 'confetti',    name: '星光彩帶', icon: '🎊', color: '#ff9ac2', desc: '過關歡呼時綻放繽紛彩帶星屑' },
  starburst:   { id: 'starburst',   name: '耀星爆發', icon: '🌟', color: '#ffe066', desc: '過關時綻放金色星芒衝擊環' },
  fireworks:   { id: 'fireworks',   name: '慶典煙火', icon: '🎆', color: '#78d8ff', desc: '過關時於身旁綻放雙色星火' },
  aurora_ring: { id: 'aurora_ring', name: '極光凱旋', icon: '🌌', color: '#b884ff', desc: '過關時升起極光旋環與星塵雨' },
};
export const WIN_POSE_LIST = Object.values(WIN_POSES);

export const SKILL_FX_COLORS = {
  sakura: { id: 'sakura', name: '櫻粉星芒', icon: '🌸', color: '#ff8cc8', desc: '技能命中與星環附加粉櫻光彩（純外觀）' },
  aurora: { id: 'aurora', name: '極光青藍', icon: '💠', color: '#4ef0e0', desc: '技能命中與星環附加極光青芒（純外觀）' },
  gold:   { id: 'gold',   name: '輝耀金星', icon: '✨', color: '#ffd85c', desc: '技能命中與星環附加聖金輝光（純外觀）' },
  cosmic: { id: 'cosmic', name: '星雲紫光', icon: '🔮', color: '#c480ff', desc: '技能命中與星環附加星雲紫霞（純外觀）' },
};
export const SKILL_FX_COLOR_LIST = Object.values(SKILL_FX_COLORS);

// 50 階星光通行證獎勵表（全部外觀／收藏＋極少量金幣 1,100 與強化石 8，低於現有經濟 5%；神秘寶箱內容公開保證必得）
export const PASS_TIERS = [
  { tier: 1,  kind: 'title',     id: 'pass_novice',       icon: '🌟', name: '稱號：星光見習生' },
  { tier: 2,  kind: 'coins',     amt: 80,                 icon: '🪙', name: '金幣 ×80' },
  { tier: 3,  kind: 'frame',     id: 'starlight',         icon: '⭐', name: '頭像框：晨星微光' },
  { tier: 4,  kind: 'petAcc',    id: 'ribbon',            icon: '🎀', name: '寵物配件：星星蝴蝶結' },
  { tier: 5,  kind: 'homeDeco',  id: 'tent:starry',       icon: '⛺', name: '家園：星空帳篷' },
  { tier: 6,  kind: 'coins',     amt: 80,                 icon: '🪙', name: '金幣 ×80' },
  { tier: 7,  kind: 'hairColor', id: 'star_silver',       icon: '💇', name: '髮色：星霜銀' },
  { tier: 8,  kind: 'stones',    amt: 1,                  icon: '💎', name: '強化石 ×1' },
  { tier: 9,  kind: 'skillFx',   id: 'sakura',            icon: '🌸', name: '技能色：櫻粉星芒' },
  { tier: 10, kind: 'chest',     icon: '🎁', name: '神秘寶箱・初章',
    desc: '公開必得（無抽獎）：光環「月華銀輝」＋稱號「星海初探」＋🪙100',
    items: [
      { kind: 'aura',  id: 'moon_silver', name: '光環：月華銀輝' },
      { kind: 'title', id: 'pass_star',   name: '稱號：星海初探' },
      { kind: 'coins', amt: 100,          name: '金幣 ×100' },
    ] },
  { tier: 11, kind: 'coins',     amt: 80,                 icon: '🪙', name: '金幣 ×80' },
  { tier: 12, kind: 'homeDeco',  id: 'tent:igloo',        icon: '🧊', name: '家園：冰晶雪屋' },
  { tier: 13, kind: 'winPose',   id: 'confetti',          icon: '🎊', name: '勝利動作：星光彩帶' },
  { tier: 14, kind: 'wingColor', id: 'aurora_mint',       icon: '🪽', name: '翅膀色：極光薄荷' },
  { tier: 15, kind: 'homeDeco',  id: 'garden:star_flower',icon: '🌼', name: '家園：星光花圃' },
  { tier: 16, kind: 'stones',    amt: 1,                  icon: '💎', name: '強化石 ×1' },
  { tier: 17, kind: 'title',     id: 'pass_explorer',     icon: '🧭', name: '稱號：逐星冒險家' },
  { tier: 18, kind: 'homeDeco',  id: 'campfire:starlight',icon: '🔥', name: '家園：星光火' },
  { tier: 19, kind: 'coins',     amt: 80,                 icon: '🪙', name: '金幣 ×80' },
  { tier: 20, kind: 'chest',     icon: '🎁', name: '神秘寶箱・星彩',
    desc: '公開必得（無抽獎）：頭像框「櫻雲金邊」＋寵物配件「小金皇冠」＋🪙100',
    items: [
      { kind: 'frame',  id: 'sakura', name: '頭像框：櫻雲金邊' },
      { kind: 'petAcc', id: 'crown',  name: '寵物配件：小金皇冠' },
      { kind: 'coins',  amt: 100,     name: '金幣 ×100' },
    ] },
  { tier: 21, kind: 'hairColor', id: 'aurora_teal',       icon: '💇', name: '髮色：極光碧' },
  { tier: 22, kind: 'homeDeco',  id: 'flag:moon',         icon: '🌙', name: '家園：月亮旗' },
  { tier: 23, kind: 'coins',     amt: 80,                 icon: '🪙', name: '金幣 ×80' },
  { tier: 24, kind: 'aura',      id: 'aurora_mint',       icon: '✨', name: '光環：極光薄荷' },
  { tier: 25, kind: 'homeDeco',  id: 'petbed:star_cushion',icon: '⭐', name: '家園：星星墊' },
  { tier: 26, kind: 'stones',    amt: 1,                  icon: '💎', name: '強化石 ×1' },
  { tier: 27, kind: 'skillFx',   id: 'aurora',            icon: '💠', name: '技能色：極光青藍' },
  { tier: 28, kind: 'homeDeco',  id: 'tent:candy',        icon: '🍭', name: '家園：糖果屋' },
  { tier: 29, kind: 'coins',     amt: 80,                 icon: '🪙', name: '金幣 ×80' },
  { tier: 30, kind: 'chest',     icon: '🎁', name: '神秘寶箱・星耀',
    desc: '公開必得（無抽獎）：翅膀色「玫瑰星雲」＋勝利動作「耀星爆發」＋🪙100',
    items: [
      { kind: 'wingColor', id: 'rose_nebula', name: '翅膀色：玫瑰星雲' },
      { kind: 'winPose',   id: 'starburst',   name: '勝利動作：耀星爆發' },
      { kind: 'coins',     amt: 100,          name: '金幣 ×100' },
    ] },
  { tier: 31, kind: 'title',     id: 'pass_galaxy',       icon: '🌌', name: '稱號：銀河騎士團' },
  { tier: 32, kind: 'homeDeco',  id: 'light:firefly',     icon: '🫙', name: '家園：螢火蟲罐' },
  { tier: 33, kind: 'stones',    amt: 1,                  icon: '💎', name: '強化石 ×1' },
  { tier: 34, kind: 'petAcc',    id: 'star_hat',          icon: '🎩', name: '寵物配件：魔法星帽' },
  { tier: 35, kind: 'homeDeco',  id: 'rug:sakura_rug',    icon: '🌸', name: '家園：櫻花地毯' },
  { tier: 36, kind: 'coins',     amt: 80,                 icon: '🪙', name: '金幣 ×80' },
  { tier: 37, kind: 'frame',     id: 'frost',             icon: '❄️', name: '頭像框：霜晶星環' },
  { tier: 38, kind: 'homeDeco',  id: 'rack:star_rack',    icon: '⚔️', name: '家園：星光榮耀架' },
  { tier: 39, kind: 'hairColor', id: 'crimson_ruby',      icon: '💇', name: '髮色：緋紅星焰' },
  { tier: 40, kind: 'chest',     icon: '🎁', name: '神秘寶箱・璀璨',
    desc: '公開必得（無抽獎）：光環「櫻瓣流光」＋寵物配件「天使星環」＋💎1',
    items: [
      { kind: 'aura',   id: 'sakura_petal', name: '光環：櫻瓣流光' },
      { kind: 'petAcc', id: 'halo',         name: '寵物配件：天使星環' },
      { kind: 'stones', amt: 1,             name: '強化石 ×1' },
    ] },
  { tier: 41, kind: 'coins',     amt: 80,                 icon: '🪙', name: '金幣 ×80' },
  { tier: 42, kind: 'skillFx',   id: 'gold',              icon: '✨', name: '技能色：輝耀金星' },
  { tier: 43, kind: 'stones',    amt: 1,                  icon: '💎', name: '強化石 ×1' },
  { tier: 44, kind: 'wingColor', id: 'dawn_prism',        icon: '🪽', name: '翅膀色：晨曦琉璃' },
  { tier: 45, kind: 'homeDeco',  id: 'tent:castle',       icon: '🏰', name: '家園：小城堡帳篷' },
  { tier: 46, kind: 'coins',     amt: 80,                 icon: '🪙', name: '金幣 ×80' },
  { tier: 47, kind: 'winPose',   id: 'fireworks',         icon: '🎆', name: '勝利動作：慶典煙火' },
  { tier: 48, kind: 'homeDeco',  id: 'crystal:golden',    icon: '💎', name: '家園：聖輝金晶' },
  { tier: 49, kind: 'frame',     id: 'crown',             icon: '👑', name: '頭像框：星冠秘紋' },
  { tier: 50, kind: 'chest',     icon: '👑', name: '神秘寶箱・星光終章',
    desc: '公開必得（無抽獎）：光環「星河輝芒」＋稱號「星光傳奇勇者」＋技能色「星雲紫光」＋勝利動作「極光凱旋」＋寵物配件「星辰圍巾」＋💎2＋🪙80',
    items: [
      { kind: 'aura',    id: 'galaxy_halo',  name: '光環：星河輝芒' },
      { kind: 'title',   id: 'pass_legend',  name: '稱號：星光傳奇勇者' },
      { kind: 'skillFx', id: 'cosmic',       name: '技能色：星雲紫光' },
      { kind: 'winPose', id: 'aurora_ring',  name: '勝利動作：極光凱旋' },
      { kind: 'petAcc',  id: 'scarf',        name: '寵物配件：星辰圍巾' },
      { kind: 'stones',  amt: 2,             name: '強化石 ×2' },
      { kind: 'coins',   amt: 80,            name: '金幣 ×80' },
    ] },
];

export const PASS_QUEST_POOL = [
  { id: 'study',      ev: 'study',      icon: '📚', name: '完成今日學習',         desc: '完成今日學習 5 科測驗',       target: 1,  pts: 80, studyBonus: true },
  { id: 'clear_main', ev: 'clear_main', icon: '🏁', name: '勇闖主線關卡',         desc: '成功通關 1 次主線或挑戰關卡', target: 1,  pts: 50 },
  { id: 'kills',      ev: 'kill',       icon: '⚔️', name: '星光討伐',             desc: '戰鬥中累計擊倒 25 隻怪物',   target: 25, pts: 45 },
  { id: 'pblock',     ev: 'pblock',     icon: '🛡️', name: '銅牆鐵壁',             desc: '戰鬥中達成 3 次完美格擋',     target: 3,  pts: 45 },
  { id: 'pdodge',     ev: 'pdodge',     icon: '💨', name: '靈巧幻步',             desc: '戰鬥中達成 3 次完美閃避',     target: 3,  pts: 45 },
  { id: 'skill_atk',  ev: 'skill_atk',  icon: '⚡', name: '星輝技擊',             desc: '使用攻擊技能命中敵人 12 次', target: 12, pts: 45 },
  { id: 'skill_ctrl', ev: 'skill_ctrl', icon: '✨', name: '奧義釋放',             desc: '施放輔助、位移或大招 4 次',   target: 4,  pts: 45 },
  { id: 'endless',    ev: 'endless',    icon: '♾️', name: '無盡試煉',             desc: '無盡練功達到第 5 波',         target: 5,  pts: 50, mode: 'max' },
  { id: 'special',    ev: 'special',    icon: '🎁', name: '奇遇冒險',             desc: '完成救援或擊倒寶箱怪 1 次',   target: 1,  pts: 55, requiresSpecial: true },
];
const PASS_QUEST_MAP = Object.fromEntries(PASS_QUEST_POOL.map(q => [q.id, q]));

function hasBetaSpecialStages() {
  try {
    return Boolean(typeof globalThis !== 'undefined' && globalThis.__specialStagesEnabled);
  } catch { return false; }
}

function hashStr32(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function defaultPassData() {
  return {
    xp: 0,
    claimed: [],
    seed: Math.floor(Math.random() * 1e9) + 1,
    day: '',
    quests: [],
    unlocked: { title: [], frame: [], aura: [], hairColor: [], wingColor: [], petAcc: [], winPose: [], skillFx: [] },
    eq: { frame: '', petAcc: '', winPose: '', skillFx: '' },
  };
}

export function sanitizePassData(raw) {
  const d = defaultPassData();
  if (!raw || typeof raw !== 'object') return d;
  const unl = { ...d.unlocked };
  if (raw.unlocked && typeof raw.unlocked === 'object') {
    for (const k of Object.keys(unl)) {
      if (Array.isArray(raw.unlocked[k])) unl[k] = [...new Set(raw.unlocked[k].filter(x => typeof x === 'string'))];
    }
  }
  const eq = { ...d.eq };
  if (raw.eq && typeof raw.eq === 'object') {
    for (const k of Object.keys(eq)) {
      if (typeof raw.eq[k] === 'string') eq[k] = raw.eq[k];
    }
  }
  const quests = Array.isArray(raw.quests)
    ? raw.quests.filter(q => q && typeof q.id === 'string' && PASS_QUEST_MAP[q.id]).map(q => ({
        id: q.id,
        cur: Math.max(0, Number(q.cur) || 0),
        done: Boolean(q.done),
      }))
    : [];
  return {
    xp: Math.max(0, Math.min(PASS_MAX_TIER * PASS_TIER_XP, Math.floor(Number(raw.xp) || 0))),
    claimed: Array.isArray(raw.claimed) ? [...new Set(raw.claimed.map(Number).filter(n => n >= 1 && n <= PASS_MAX_TIER))] : [],
    seed: Number(raw.seed) > 0 ? Math.floor(Number(raw.seed)) : d.seed,
    day: typeof raw.day === 'string' ? raw.day : '',
    quests,
    unlocked: unl,
    eq,
  };
}

export function ensurePass(sv) {
  if (!sv) return defaultPassData();
  if (!sv.pass || typeof sv.pass !== 'object') sv.pass = defaultPassData();
  else {
    const p = sv.pass;
    if (!Number.isFinite(p.xp)) p.xp = 0;
    if (!Array.isArray(p.claimed)) p.claimed = [];
    if (!p.seed) p.seed = Math.floor(Math.random() * 1e9) + 1;
    if (typeof p.day !== 'string') p.day = '';
    if (!Array.isArray(p.quests)) p.quests = [];
    if (!p.unlocked || typeof p.unlocked !== 'object') p.unlocked = defaultPassData().unlocked;
    if (!p.eq || typeof p.eq !== 'object') p.eq = defaultPassData().eq;
  }
  const d = sv.day || today();
  if (sv.pass.day !== d || sv.pass.quests.length !== 3) {
    sv.pass.day = d;
    sv.pass.quests = drawDailyQuests(d, sv.pass.seed, sv.cls || 'knight');
  }
  return sv.pass;
}

function drawDailyQuests(dateStr, seed, cls) {
  const allowSpecial = hasBetaSpecialStages();
  const pool = PASS_QUEST_POOL.filter(q => !q.requiresSpecial || allowSpecial);
  // 兩兄弟依各自存檔 seed＋日期抽不同 3 個任務；學習任務高機率出現以鼓勵讀書
  let h = hashStr32(`${dateStr}:${seed}:${cls}`);
  const nextRand = () => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return h / 4294967296; };
  const picked = [];
  const studyQ = pool.find(q => q.id === 'study');
  if (studyQ && nextRand() < 0.72) picked.push(studyQ);
  const others = pool.filter(q => !picked.includes(q));
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  while (picked.length < 3 && others.length) picked.push(others.shift());
  return picked.map(q => ({ id: q.id, cur: 0, done: false }));
}

export function passTierOf(xp) {
  return Math.max(0, Math.min(PASS_MAX_TIER, Math.floor((Number(xp) || 0) / PASS_TIER_XP)));
}

export function getPassState(sv) {
  const p = ensurePass(sv);
  const tier = passTierOf(p.xp);
  const inTierXp = tier >= PASS_MAX_TIER ? PASS_TIER_XP : (p.xp % PASS_TIER_XP);
  const quests = p.quests.map(q => {
    const def = PASS_QUEST_MAP[q.id];
    return def ? { ...def, cur: Math.min(def.target, q.cur), done: q.done } : null;
  }).filter(Boolean);
  let unclaimed = 0;
  for (let t = 1; t <= tier; t++) {
    if (!p.claimed.includes(t)) unclaimed++;
  }
  return { xp: p.xp, tier, inTierXp, needXp: PASS_TIER_XP, maxTier: PASS_MAX_TIER, claimed: p.claimed, unclaimed, quests, unlocked: p.unlocked, eq: p.eq };
}

export function isPassCosmeticUnlocked(sv, cat, id) {
  if (!sv || !cat || !id) return false;
  const p = sv.pass;
  return Boolean(p && p.unlocked && Array.isArray(p.unlocked[cat]) && p.unlocked[cat].includes(id));
}

export function recordPassQuest(sv, evType, amount = 1) {
  if (!BETA || !sv || !evType) return { completed: [], tierUp: false, prevTier: 0, newTier: 0 };
  const p = ensurePass(sv);
  const prevTier = passTierOf(p.xp);
  const completed = [];
  const val = Math.max(0, Number(amount) || 0);
  if (val <= 0) return { completed, tierUp: false, prevTier, newTier: prevTier };
  for (const q of p.quests) {
    if (q.done) continue;
    const def = PASS_QUEST_MAP[q.id];
    if (!def || def.ev !== evType) continue;
    q.cur = def.mode === 'max' ? Math.max(q.cur, val) : (q.cur + val);
    if (q.cur >= def.target) {
      q.cur = def.target;
      q.done = true;
      p.xp = Math.min(PASS_MAX_TIER * PASS_TIER_XP, p.xp + def.pts);
      completed.push(def);
    }
  }
  const newTier = passTierOf(p.xp);
  return { completed, tierUp: newTier > prevTier, prevTier, newTier };
}

function grantPassAtom(sv, item) {
  const p = ensurePass(sv);
  if (item.kind === 'coins') { sv.coins = (sv.coins || 0) + (item.amt || 0); return `🪙 金幣 +${item.amt}`; }
  if (item.kind === 'stones') { sv.stones = (sv.stones || 0) + (item.amt || 0); return `💎 強化石 +${item.amt}`; }
  if (item.kind === 'homeDeco') {
    const h = ensureHome(sv);
    if (item.id && !h.owned.includes(item.id)) h.owned.push(item.id);
    return item.name || '家園裝飾';
  }
  if (p.unlocked[item.kind] && item.id) {
    if (!p.unlocked[item.kind].includes(item.id)) p.unlocked[item.kind].push(item.id);
    return item.name || item.id;
  }
  return item.name || '';
}

export function claimPassTier(sv, tierNum) {
  if (!BETA || !sv) return null;
  const p = ensurePass(sv);
  const curTier = passTierOf(p.xp);
  const t = PASS_TIERS.find(x => x.tier === tierNum);
  if (!t || tierNum > curTier || p.claimed.includes(tierNum)) return null;
  p.claimed.push(tierNum);
  const got = [];
  if (t.kind === 'chest' && Array.isArray(t.items)) {
    for (const sub of t.items) got.push(grantPassAtom(sv, sub));
  } else {
    got.push(grantPassAtom(sv, t));
  }
  return { tier: tierNum, name: t.name, got };
}

export function claimAllPassTiers(sv) {
  if (!BETA || !sv) return [];
  const p = ensurePass(sv);
  const curTier = passTierOf(p.xp);
  const out = [];
  for (let t = 1; t <= curTier; t++) {
    if (!p.claimed.includes(t)) {
      const r = claimPassTier(sv, t);
      if (r) out.push(r);
    }
  }
  return out;
}

export function equipPassCosmetic(sv, cat, id) {
  if (!BETA || !sv) return false;
  const p = ensurePass(sv);
  if (cat === 'title') {
    if (!id) { sv.title = ''; return true; }
    if (isAchvUnlocked(sv, id) || isPassCosmeticUnlocked(sv, 'title', id)) { sv.title = id; return true; }
    return false;
  }
  if (cat === 'aura') {
    if (!id) { sv.auraStyle = ''; return true; }
    if (isAuraUnlocked(sv, id)) { sv.auraStyle = id; return true; }
    return false;
  }
  if (cat === 'hairColor') {
    if (!id || !HAIR_COLORS[id]) return false;
    if (!HAIR_COLORS[id].passOnly || isPassCosmeticUnlocked(sv, 'hairColor', id)) { sv.hairColor = id; return true; }
    return false;
  }
  if (cat === 'wingColor') {
    if (!id || !WING_COLORS[id]) return false;
    if (!WING_COLORS[id].passOnly || isPassCosmeticUnlocked(sv, 'wingColor', id)) { sv.wingColor = id; return true; }
    return false;
  }
  if (['frame', 'petAcc', 'winPose', 'skillFx'].includes(cat)) {
    if (!id) { p.eq[cat] = ''; return true; }
    if (isPassCosmeticUnlocked(sv, cat, id)) { p.eq[cat] = id; return true; }
    return false;
  }
  return false;
}

export function passEconSummary() {
  let coins = 0, stones = 0;
  for (const t of PASS_TIERS) {
    if (t.kind === 'coins') coins += t.amt || 0;
    else if (t.kind === 'stones') stones += t.amt || 0;
    else if (t.kind === 'chest' && Array.isArray(t.items)) {
      for (const s of t.items) {
        if (s.kind === 'coins') coins += s.amt || 0;
        else if (s.kind === 'stones') stones += s.amt || 0;
      }
    }
  }
  return { coins, stones };
}

// ================= BETA：營地家園裝飾（10 固定擺放位＋Boss 雕像展示架，全 16 隻 Boss） =================
export const HOME_BOSS_STATUES = [
  { id: 'general',       name: '迷途骷髏將軍', stage: 8,   ch: 1, icon: '💀', color: '#b8a4ff', label: '第 1 章・中 Boss' },
  { id: 'slimeKing',     name: '史萊姆國王',   stage: 16,  ch: 1, icon: '👑', color: '#7cc8ff', label: '第 1 章・中 Boss' },
  { id: 'grassKing',     name: '草冠王',       stage: 24,  ch: 1, icon: '🍄', color: '#ff7a5c', label: '第 1 章・章 Boss' },
  { id: 'beeCaptain',    name: '毒刺蜂隊長',   stage: 32,  ch: 2, icon: '🐝', color: '#ffd84d', label: '第 2 章・中 Boss' },
  { id: 'treeGuard',     name: '糖晶猩猩',     stage: 40,  ch: 2, icon: '🦍', color: '#ff6a5a', label: '第 2 章・中 Boss' },
  { id: 'queenTree',     name: '蜂后女皇',     stage: 48,  ch: 2, icon: '🐝', color: '#ffb52e', label: '第 2 章・章 Boss' },
  { id: 'skMage',        name: '骷髏法師',     stage: 56,  ch: 3, icon: '🔮', color: '#c88eff', label: '第 3 章・中 Boss' },
  { id: 'rockScorpion',  name: '岩甲蠍王',     stage: 64,  ch: 3, icon: '🦂', color: '#d89b52', label: '第 3 章・中 Boss' },
  { id: 'hourglassLord', name: '時之法老',     stage: 72,  ch: 3, icon: '👑', color: '#f0c060', label: '第 3 章・章 Boss' },
  { id: 'iceWolf',       name: '冰晶狼',       stage: 80,  ch: 4, icon: '🐺', color: '#8fd8ff', label: '第 4 章・中 Boss' },
  { id: 'snowman',       name: '雪人大叔',     stage: 88,  ch: 4, icon: '⛄', color: '#d8f0ff', label: '第 4 章・中 Boss' },
  { id: 'frostColossus', name: '霜角巨像',     stage: 96,  ch: 4, icon: '❄️', color: '#a8d8ff', label: '第 4 章・章 Boss' },
  { id: 'darkLord',      name: '暗影騎士長',   stage: 104, ch: 5, icon: '⚔️', color: '#a86bff', label: '第 5 章・中 Boss' },
  { id: 'twinSun',       name: '雙子護法・日', stage: 112, ch: 5, icon: '☀️', color: '#ffae4a', label: '第 5 章・中 Boss' },
  { id: 'twinMoon',      name: '雙子護法・月', stage: 112, ch: 5, icon: '🌙', color: '#8f9cff', label: '第 5 章・中 Boss' },
  { id: 'dragon',        name: '三頭炎龍',     stage: 120, ch: 5, icon: '🐉', color: '#ff7250', label: '第 5 章・最終 Boss' },
];

export const HOME_SLOTS = [
  {
    id: 'tent', name: '帳篷小屋', icon: '⛺', pos: [-5.4, 0, -4.4], rotY: 0.52, defaultStyle: 'purple_star',
    styles: [
      { id: 'purple_star', name: '紫色星光帳篷', icon: '⛺', source: 'free', color: '#8f64d8', desc: '夢幻紫帳篷與金星紋飾，旁有冒險寶箱' },
      { id: 'starry',      name: '星空帳篷',     icon: '🌌', source: 'pass', passTier: 5,  color: '#3e54b8', desc: '深藍夜幕織滿金色星月的尖頂帳篷' },
      { id: 'mushroom',    name: '蘑菇小屋',     icon: '🍄', source: 'star', price: 120,   color: '#e65c4f', desc: '紅頂白點的童話蘑菇小屋與暖黃窗燈' },
      { id: 'igloo',       name: '冰晶雪屋',     icon: '🧊', source: 'pass', passTier: 12, color: '#7fd4ff', desc: '晶透冰磚砌成、透出溫暖金光的雪屋' },
      { id: 'treehouse',   name: '樹屋',         icon: '🌳', source: 'star', price: 180,   color: '#5eb86c', desc: '綠蔭大樹上的木造觀景小樹屋' },
      { id: 'candy',       name: '糖果屋',       icon: '🍭', source: 'pass', passTier: 28, color: '#ff8ec4', desc: '餅乾屋頂與糖霜彩珠點綴的甜蜜小屋' },
      { id: 'castle',      name: '小城堡帳篷',   icon: '🏰', source: 'pass', passTier: 45, color: '#c4a8ff', desc: '三座紫頂尖塔與金旗飄揚的迷你城堡' },
    ],
  },
  {
    id: 'campfire', name: '營火', icon: '🔥', pos: [-6.4, 0, 1.3], rotY: 0.4, defaultStyle: 'normal',
    styles: [
      { id: 'normal',    name: '普通火',   icon: '🔥', source: 'free', color: '#ff8c3a', desc: '石圈木柴與溫暖橘紅營火' },
      { id: 'blue',      name: '藍色火焰', icon: '💧', source: 'star', price: 80,  color: '#42ccff', desc: '清澈晶藍的魔法靈火' },
      { id: 'starlight', name: '星光火',   icon: '✨', source: 'pass', passTier: 18, color: '#d484ff', desc: '綻放星塵微粒的紫金星光火焰' },
    ],
  },
  {
    id: 'flag', name: '旗幟', icon: '🚩', pos: [-0.2, 0, -8.2], rotY: 0, defaultStyle: 'bunting',
    styles: [
      { id: 'bunting', name: '彩色串旗', icon: '🎏', source: 'free', color: '#ff8aa8', desc: '營地慶典必備的繽紛三角串旗' },
      { id: 'star',    name: '星星旗',   icon: '⭐', source: 'star', price: 70,  color: '#ffd85c', desc: '紫金星徽迎風飄揚的勇者旗幟' },
      { id: 'lion',    name: '獅子旗',   icon: '🦁', source: 'achv', achvId: 'boss_ch1', color: '#e85a48', desc: '紅金獅紋象徵草原勇氣（成就「草原破陣」）' },
      { id: 'moon',    name: '月亮旗',   icon: '🌙', source: 'pass', passTier: 22, color: '#7ea2ff', desc: '深藍夜幕鑲嵌新月的星光旗' },
    ],
  },
  {
    id: 'light', name: '燈飾', icon: '🏮', pos: [5.9, 0, -4.1], rotY: -0.5, defaultStyle: 'lantern',
    styles: [
      { id: 'lantern', name: '燈籠',     icon: '🏮', source: 'free', color: '#ffd068', desc: '木架垂掛溫暖柔光的復古燈籠' },
      { id: 'crystal', name: '水晶燈',   icon: '💎', source: 'star', price: 90,  color: '#82d8ff', desc: '藍紫晶柱散發夢幻星輝' },
      { id: 'firefly', name: '螢火蟲罐', icon: '🫙', source: 'pass', passTier: 32, color: '#b4ff78', desc: '玻璃瓶裡閃閃發亮的可愛螢火蟲' },
    ],
  },
  {
    id: 'garden', name: '花圃', icon: '🌷', pos: [4.7, 0, -4.8], rotY: -0.5, defaultStyle: 'meadow',
    styles: [
      { id: 'meadow',       name: '彩色花圃', icon: '🌷', source: 'free', color: '#ff96b8', desc: '木柵欄圍著五彩小花與可愛小菇' },
      { id: 'mushroom_bed', name: '蘑菇花圃', icon: '🍄', source: 'star', price: 80,  color: '#ff7a66', desc: '發光小蘑菇與森林蕨葉花圃' },
      { id: 'star_flower',  name: '星光花圃', icon: '🌼', source: 'pass', passTier: 15, color: '#9ee8ff', desc: '夜裡會散發柔和星輝的星光花叢' },
    ],
  },
  {
    id: 'petbed', name: '寵物窩', icon: '🐾', pos: [6.8, 0, -0.3], rotY: -0.6, defaultStyle: 'basket',
    styles: [
      { id: 'basket',       name: '編織籃子', icon: '🧺', source: 'free', color: '#c88c54', desc: '鋪著柔軟星月抱枕的舒適圓窩' },
      { id: 'cloud',        name: '雲朵床',   icon: '☁️', source: 'star', price: 100, color: '#e6e8ff', desc: '像雲朵般蓬鬆軟綿的夢幻寵物床' },
      { id: 'star_cushion', name: '星星墊',   icon: '⭐', source: 'pass', passTier: 25, color: '#ffe078', desc: '暖黃大星星造型的毛絨軟墊' },
    ],
  },
  {
    id: 'rack', name: '獎盃架', icon: '🏆', pos: [5.5, 0, 4.4], rotY: -0.58, defaultStyle: 'wood',
    styles: [
      { id: 'wood',        name: '武器木架',   icon: '⚔️', source: 'free', color: '#a87448', desc: '展示勇者劍盾的經典原木武器架' },
      { id: 'gold_trophy', name: '金色獎盃架', icon: '🏆', source: 'achv', achvId: 'splus_1', color: '#ffd24d', desc: '擺滿金光獎盃的榮耀木架（成就「首次 S+」）' },
      { id: 'star_rack',   name: '星光榮耀架', icon: '🌟', source: 'pass', passTier: 38, color: '#c48eff', desc: '鑲嵌星晶的華麗聖劍獎盃台' },
    ],
  },
  {
    id: 'statue', name: 'Boss 雕像台', icon: '🗿', pos: [0, 0, 6.4], rotY: 0, defaultStyle: 'stone_podium',
    styles: [
      { id: 'stone_podium', name: '符文石雕台', icon: '🗿', source: 'free', color: '#9aa8c4', desc: '展示打倒的 Boss 小雕像（最多擺放 3 隻）' },
      { id: 'wood_shelf',   name: '典藏木展台', icon: '🪵', source: 'star', price: 100, color: '#b57b45', desc: '溫潤木雕底座與金邊名牌展台' },
      { id: 'star_altar',   name: '星輝祭壇',   icon: '✨', source: 'achv', achvId: 'boss_ch5', color: '#d49eff', desc: '星塵光環映照的傳奇雕像台（成就「星塵凱旋」）' },
    ],
  },
  {
    id: 'rug', name: '地毯', icon: '🧶', pos: [-4.5, 0, 4.8], rotY: 0.62, defaultStyle: 'tribal',
    styles: [
      { id: 'tribal',     name: '冒險織毯', icon: '🧶', source: 'free', color: '#d98862', desc: '暖色幾何圖騰與流蘇邊的露營織毯' },
      { id: 'star_rug',   name: '星空地毯', icon: '🌌', source: 'star', price: 70,  color: '#5868c8', desc: '印著金色星月陣紋的深藍圓毯' },
      { id: 'sakura_rug', name: '櫻花地毯', icon: '🌸', source: 'pass', passTier: 35, color: '#ff9cc4', desc: '柔粉櫻瓣花紋的夢幻野餐毯' },
    ],
  },
  {
    id: 'crystal', name: '背景水晶', icon: '💎', pos: [2.2, 0, -7.2], rotY: -0.25, defaultStyle: 'amethyst',
    styles: [
      { id: 'amethyst', name: '紫藍星晶', icon: '💎', source: 'free', color: '#8f8cff', desc: '浮空島中央能量泉源的巨大藍紫水晶' },
      { id: 'aurora',   name: '極光冰晶', icon: '❄️', source: 'achv', achvId: 'boss_ch4', color: '#68f0e8', desc: '散發冰藍極光波紋的巨型雪晶（成就「雪嶺破冰」）' },
      { id: 'golden',   name: '聖輝金晶', icon: '🌟', source: 'pass', passTier: 48, color: '#ffe066', desc: '金耀光芒照亮夜空的傳說星晶' },
    ],
  },
];
export const HOME_SLOT_MAP = Object.fromEntries(HOME_SLOTS.map(s => [s.id, s]));

function defaultHomeData() {
  const placed = {};
  for (const s of HOME_SLOTS) placed[s.id] = s.defaultStyle;
  return {
    placed,
    owned: [],          // 額外解鎖的 'slotId:styleId'（免費預設款式自動擁有）
    statueDisplay: [],  // 擺在島上前台的 Boss ID（最多 3 隻）
    bossUnlocked: [],   // 測試解鎖或額外記錄的 Boss ID（正式遊玩亦會依 sv.cleared 自動解鎖）
    timeMode: 'night',  // 'night' | 'day' | 'auto'
  };
}

export function sanitizeHomeData(raw) {
  const d = defaultHomeData();
  if (!raw || typeof raw !== 'object') return d;
  const placed = { ...d.placed };
  if (raw.placed && typeof raw.placed === 'object') {
    for (const s of HOME_SLOTS) {
      const v = raw.placed[s.id];
      if (typeof v === 'string' && s.styles.some(st => st.id === v)) placed[s.id] = v;
    }
  }
  const owned = Array.isArray(raw.owned) ? [...new Set(raw.owned.filter(x => typeof x === 'string'))] : [];
  const validBoss = new Set(HOME_BOSS_STATUES.map(b => b.id));
  const statueDisplay = Array.isArray(raw.statueDisplay)
    ? [...new Set(raw.statueDisplay.filter(id => validBoss.has(id)))].slice(0, 3)
    : [];
  const bossUnlocked = Array.isArray(raw.bossUnlocked)
    ? [...new Set(raw.bossUnlocked.filter(id => validBoss.has(id)))]
    : [];
  const timeMode = ['night', 'day', 'auto'].includes(raw.timeMode) ? raw.timeMode : 'night';
  return { placed, owned, statueDisplay, statueNone: raw.statueNone ? 1 : 0, bossUnlocked, timeMode };
}

export function ensureHome(sv) {
  if (!sv) return defaultHomeData();
  if (!sv.home || typeof sv.home !== 'object') sv.home = defaultHomeData();
  else {
    sv.home = sanitizeHomeData(sv.home);
  }
  return sv.home;
}

export function isBossStatueUnlocked(sv, bossId) {
  const b = HOME_BOSS_STATUES.find(x => x.id === bossId);
  if (!b || !sv) return false;
  if ((sv.cleared || 0) >= b.stage) return true;
  return Boolean(sv.home && Array.isArray(sv.home.bossUnlocked) && sv.home.bossUnlocked.includes(bossId));
}

export function getHomeStatueDisplay(sv) {
  const h = ensureHome(sv);
  const valid = h.statueDisplay.filter(id => isBossStatueUnlocked(sv, id));
  if (valid.length > 0 || h.statueNone) return valid.slice(0, 3);
  return HOME_BOSS_STATUES.filter(b => isBossStatueUnlocked(sv, b.id)).slice(0, 3).map(b => b.id);
}

export function toggleHomeBossStatue(sv, bossId) {
  if (!BETA || !sv || !isBossStatueUnlocked(sv, bossId)) return false;
  const cur = getHomeStatueDisplay(sv);
  const h = ensureHome(sv);
  const idx = cur.indexOf(bossId);
  if (idx >= 0) {
    cur.splice(idx, 1);
  } else {
    if (cur.length >= 3) cur.shift();
    cur.push(bossId);
  }
  h.statueDisplay = cur; h.statueNone = cur.length ? 0 : 1;   // 孩子自己清空，就不要再自動擺上去
  return true;
}

export function isHomeStyleUnlocked(sv, slotId, styleId) {
  const slot = HOME_SLOT_MAP[slotId];
  if (!slot) return false;
  const st = slot.styles.find(x => x.id === styleId);
  if (!st) return false;
  if (st.source === 'free') return true;
  const key = `${slotId}:${styleId}`;
  const h = sv && sv.home;
  if (h && Array.isArray(h.owned) && h.owned.includes(key)) return true;
  if (st.source === 'achv' && st.achvId && isAchvUnlocked(sv, st.achvId)) return true;
  return false;
}

export function homeStyleLockText(st) {
  if (!st || st.source === 'free') return '';
  if (st.source === 'pass') return `通行證 ${st.passTier} 階解鎖`;
  if (st.source === 'achv') {
    const a = ACHV_MAP[st.achvId];
    return `成就「${a ? a.name : st.achvId}」解鎖`;
  }
  if (st.source === 'star') return `✨ ${st.price}`;
  if (st.source === 'coin') return `🪙 ${st.price}`;
  return '未解鎖';
}

export function buyHomeStyle(sv, slotId, styleId) {
  if (!BETA || !sv) return false;
  const slot = HOME_SLOT_MAP[slotId];
  const st = slot && slot.styles.find(x => x.id === styleId);
  if (!st || (st.source !== 'star' && st.source !== 'coin')) return false;
  if (isHomeStyleUnlocked(sv, slotId, styleId)) return false;
  if (st.source === 'star') {
    const cur = Math.max(0, Math.floor(Number(sv.starCoins) || 0));
    if (cur < st.price) return false;
    sv.starCoins = cur - st.price;
  } else {
    if ((sv.coins || 0) < st.price) return false;
    sv.coins -= st.price;
  }
  const h = ensureHome(sv);
  const key = `${slotId}:${styleId}`;
  if (!h.owned.includes(key)) h.owned.push(key);
  h.placed[slotId] = styleId;
  return true;
}

export function equipHomeStyle(sv, slotId, styleId) {
  if (!BETA || !sv) return false;
  if (!isHomeStyleUnlocked(sv, slotId, styleId)) return false;
  const h = ensureHome(sv);
  h.placed[slotId] = styleId;
  return true;
}

// ---- 家長測試入口輔助（僅在 BETA 作用，不動孩子正式等級／裝備／關卡） ----
export function passTestAddTiers(sv, tiers = 10) {
  if (!BETA || !sv) return 0;
  const p = ensurePass(sv);
  const add = Math.max(1, Math.floor(tiers)) * PASS_TIER_XP;
  p.xp = Math.min(PASS_MAX_TIER * PASS_TIER_XP, p.xp + add);
  return passTierOf(p.xp);
}

export function homeTestUnlockAll(sv) {
  if (!BETA || !sv) return 0;
  const h = ensureHome(sv);
  let cnt = 0;
  for (const s of HOME_SLOTS) {
    for (const st of s.styles) {
      if (st.source === 'free') continue;
      const key = `${s.id}:${st.id}`;
      if (!h.owned.includes(key)) { h.owned.push(key); cnt++; }
    }
  }
  for (const b of HOME_BOSS_STATUES) {
    if (!h.bossUnlocked.includes(b.id)) h.bossUnlocked.push(b.id);
  }
  if (!h.statueDisplay.length) h.statueDisplay = ['slimeKing', 'grassKing', 'iceWolf'];
  return cnt;
}

export function resetPassAndHome(sv) {
  if (!BETA || !sv) return false;
  // 若目前裝備的是通行證限定稱號／光環，一併清除回預設
  if (sv.title && PASS_TITLES[sv.title]) sv.title = '';
  if (sv.auraStyle && AURA_STYLES[sv.auraStyle] && AURA_STYLES[sv.auraStyle].passOnly) sv.auraStyle = '';
  if (sv.hairColor && HAIR_COLORS[sv.hairColor] && HAIR_COLORS[sv.hairColor].passOnly) sv.hairColor = defaultHairColor(sv.cls);
  if (sv.wingColor && WING_COLORS[sv.wingColor] && WING_COLORS[sv.wingColor].passOnly) sv.wingColor = 'ice';
  sv.pass = defaultPassData();
  sv.home = defaultHomeData();
  ensurePass(sv);
  return true;
}

export function betaAddStarCoins(sv, amt = 100) {
  if (!BETA || !sv) return 0;
  const add = Math.max(0, Math.floor(Number(amt) || 0));
  sv.starCoins = Math.max(0, Math.floor(Number(sv.starCoins) || 0)) + add;
  return sv.starCoins;
}

export function resetDailySpecial(sv) {
  if (!BETA || !sv) return false;
  const day = sv.day || today();
  const prev = sv.dailySpecial;
  if (prev && prev.day === day && prev.settled && sv.endless && (sv.endless.day === day || sv.endless.day === sv.day)) {
    sv.endless.exp = Math.max(0, (sv.endless.exp || 0) - (prev.usedExp || 0));
    sv.endless.coins = Math.max(0, (sv.endless.coins || 0) - (prev.usedCoins || 0));
    sv.endless.stones = Math.max(0, (Number(sv.endless.stones) || 0) - (prev.usedStones || 0));
  }
  sv.dailySpecial = { day, settled: false, won: false, stars: 0, popupShown: false, usedExp: 0, usedCoins: 0, usedStones: 0, type: '', stage: 0, addedByParent: false };
  return true;
}
