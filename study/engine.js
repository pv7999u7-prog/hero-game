// 每日學習核心引擎：時間預算、交錯出題、新題型、計分、存檔、錯題本、教學進度、段考分段複習（純資料邏輯，不碰 DOM）
import { today, SLOT } from '../progress.js?v=20261212f';
import { DEFAULT_EXAMS } from './data/exams.js';

export const STUDY = {
  storageKey: 'hero-study-v1',
  time: {
    perSubject: 360,        // 每科目標 6 分鐘（秒）
    dailyTotal: 1800,       // 每天 5 科總目標 30 分鐘（秒）
    hardStop: 480,          // 超過 8 分鐘做完目前這題即結束（秒）
    minQ: 5,                // 每回最少題數
    maxQ: 10,               // 每回最多題數
    defaultQ: 8,            // 無歷史紀錄時的預設題數
    maxCardsPerRound: 4,    // 每科每日第一回最多背誦卡數（約 1.5 分鐘）
    maxWritePerRound: 2,    // 每回最多手寫生字題數
    examD1PerSubject: 180,  // 段考 D-1 輕量複習：每科 3 分鐘（秒）
    examD1Cards: 4,         // 段考 D-1 最常忘卡片上限
    examD1MaxQ: 5,          // 段考 D-1 錯題上限
  },
  roundSize: 8,             // 預設每回題數（與 STUDY.time.defaultQ 同步）
  diffMul: { 1: 1.0, 2: 1.1, 3: 1.2 },
  diffName: { 1: '基礎', 2: '進階', 3: '挑戰' },
  diffStars: { 1: '★', 2: '★★', 3: '★★★' },
  challengeBonusAcc: 85,   // ★★★ 且答對率 ≥ 85% 再 +5
  challengeBonusPts: 5,
  maxScore: 125,
  maxUntaught: 2,          // 每回「這題還沒教」上限
  untaughtCooldownDays: 3, // 待學清單 3 天內不再出
  wrongClearDays: 2,       // 錯題需不同天答對 2 次才移出錯題本
  subjectIds: ['chi', 'mat', 'soc', 'sci', 'eng'],
  cardIntervals: [0, 1, 2, 4, 7, 15, 30], // 背誦卡 box 0~6 間隔天數
  cardMaxBox: 6,
  cardMasterBox: 4,        // box >= 4 視為熟練（英文單字卡改看中文拼字打字）
  cardMaxPerRound: 4,      // 每科每日第一回最多出 4 張背誦卡
  cardMaxNewPerRound: 3,   // 其中新卡最多 3 張
  examDays: 10,            // 考前 10 天（含考試當天之前）進入段考複習期，背誦卡亦停加新卡
  cardExamCrunchMax: 4,    // 段考複習期背誦卡維持最多 4 張以控在 30 分鐘內
};

const dataCache = new Map();
const cardsCache = new Map();

// 測試用假日期覆寫（正式遊玩為 null，採用 progress.js 的 today()）
let mockToday = null;
export function currentDay() {
  return mockToday || today();
}
export function setMockToday(dayStr) {
  mockToday = (typeof dayStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dayStr)) ? dayStr : null;
  return mockToday;
}

// ---- 日期工具（採用 hero-game progress.js 的 today()） ----
function parseYmd(s) {
  const [y, m, d] = String(s || currentDay()).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}
export function addDays(dayStr, delta) {
  const dt = parseYmd(dayStr);
  dt.setDate(dt.getDate() + delta);
  const p = (n) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`;
}
export function daysSince(dayStr, refStr = currentDay()) {
  if (!dayStr) return 999;
  return Math.round((parseYmd(refStr) - parseYmd(dayStr)) / 864e5);
}

// ---- 存檔 ----
function freshState() {
  return {
    v: 1,
    grade: null, // 5 | 7 | null
    settings: {
      studyLock: true,
    },
    days: {},         // date -> { [subjId]: [{ ts, lv, answered, correct, acc, score, untaught, elapsedSec, cardSec, qSec, isPractice }], _stats?: { [subjId]: { n, r } }, _reviewSec?: number, _reviewBySubj?: { [subjId]: number } }
    qHist: {},        // qid -> { n, r, w, last, lastSec?, recent: [{ day, ok, sec?, secondTryOk? }] }
    timeHist: {},     // subjId -> number[]（最近每題作答秒數，最多保留 30 筆）
    wrongBook: {},      // qid -> { s, ch, addedDay, correctDays: [] }
    taughtSecs: {},     // chKey -> [secId, ...]
    currentChapter: {}, // `${grade}:${subjId}` -> chKey（家長指定目前章節）
    doneSummaryDay: '', // 今日 5 科完成總結已顯示的日期
    pendingLearn: [],   // [{ id, s, ch, sec, q, day, suspicious, prevCorrect }]
    cards: {},          // cardId -> { s, ch, box, next, n, r, w, last, lastSec?, recent?: [{ day, ok, sec? }] }
    exams: {},          // '5'|'7' -> [{ id, name, date, scope: { [subjId]: chKey[] } }]（未設定則讀 study/data/exams.js）
  };
}

function isYmd(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.trim());
}

function normalizeExamItem(ex, fallbackId = 'exam') {
  const rawScope = ex && typeof ex.scope === 'object' && ex.scope ? ex.scope : {};
  const scope = {};
  for (const sid of STUDY.subjectIds) {
    const arr = Array.isArray(rawScope[sid]) ? rawScope[sid] : [];
    scope[sid] = [...new Set(arr.map(x => String(x || '').trim()).filter(Boolean))];
  }
  return {
    id: String(ex?.id || fallbackId).trim() || fallbackId,
    name: String(ex?.name || '').trim() || '段考',
    date: isYmd(ex?.date) ? ex.date.trim() : '',
    scope,
  };
}

function normalizeExamList(list, grade) {
  if (!Array.isArray(list)) return [];
  const g = Number(grade) === 7 ? 7 : 5;
  return list.map((ex, idx) => normalizeExamItem(ex, `g${g}-ex${idx + 1}`));
}

export function getDefaultExams(grade = 5) {
  const g = Number(grade) === 7 ? 7 : 5;
  const src = DEFAULT_EXAMS[g] || DEFAULT_EXAMS[String(g)] || [];
  return normalizeExamList(src, g);
}

let stateCache = null;

export function loadState() {
  try {
    const raw = localStorage.getItem(STUDY.storageKey);
    if (!raw) {
      stateCache = freshState();
      return stateCache;
    }
    const parsed = JSON.parse(raw);
    const d = freshState();
    const pObj = parsed && typeof parsed === 'object' ? parsed : {};
    const pSet = pObj.settings && typeof pObj.settings === 'object' ? pObj.settings : {};
    const s = {
      v: d.v,
      grade: (pObj.grade === 5 || pObj.grade === 7) ? pObj.grade : null,
      settings: {
        studyLock: pSet.studyLock !== false,
      },
      days: pObj.days && typeof pObj.days === 'object' ? pObj.days : {},
      qHist: pObj.qHist && typeof pObj.qHist === 'object' ? pObj.qHist : {},
      timeHist: pObj.timeHist && typeof pObj.timeHist === 'object' ? pObj.timeHist : {},
      wrongBook: pObj.wrongBook && typeof pObj.wrongBook === 'object' ? pObj.wrongBook : {},
      taughtSecs: pObj.taughtSecs && typeof pObj.taughtSecs === 'object' ? pObj.taughtSecs : {},
      currentChapter: pObj.currentChapter && typeof pObj.currentChapter === 'object' ? pObj.currentChapter : {},
      doneSummaryDay: typeof pObj.doneSummaryDay === 'string' ? pObj.doneSummaryDay : '',
      pendingLearn: Array.isArray(pObj.pendingLearn) ? pObj.pendingLearn : [],
      cards: pObj.cards && typeof pObj.cards === 'object' ? pObj.cards : {},
      exams: {},
    };
    if (pObj.exams && typeof pObj.exams === 'object') {
      for (const gk of ['5', '7']) {
        if (Array.isArray(pObj.exams[gk])) {
          s.exams[gk] = normalizeExamList(pObj.exams[gk], Number(gk));
        }
      }
    }
    // 相容舊版單一 examDate 欄位：若該年級尚未有 exams 設定，自動併入第一次考試（期中考）
    if (pObj.examDate && typeof pObj.examDate === 'object') {
      for (const gk of ['5', '7']) {
        const legacyDate = pObj.examDate[gk];
        if (!s.exams[gk] && isYmd(legacyDate)) {
          const base = getDefaultExams(Number(gk));
          if (base.length === 0) {
            base.push(normalizeExamItem({ id: `g${gk}-mid`, name: '期中考', date: legacyDate }, `g${gk}-mid`));
          } else {
            base[0].date = legacyDate.trim();
          }
          s.exams[gk] = base;
        }
      }
    }
    stateCache = s;
    return s;
  } catch {
    stateCache = freshState();
    return stateCache;
  }
}

export function getState() {
  return stateCache || loadState();
}

export function saveState(st = stateCache) {
  if (!st) return false;
  stateCache = st;
  try {
    localStorage.setItem(STUDY.storageKey, JSON.stringify(st));
    return true;
  } catch {
    return false;
  }
}

export function reloadState() {
  stateCache = null;
  return loadState();
}

export function setGrade(grade) {
  const g = Number(grade) === 7 ? 7 : 5;
  const st = getState();
  st.grade = g;
  saveState(st);
  return st;
}

export function updateSettings(patch) {
  const st = getState();
  if ('studyLock' in patch) st.settings.studyLock = Boolean(patch.studyLock);
  saveState(st);
  return st.settings;
}

export function clearTodayRecord(dayStr = currentDay()) {
  const st = getState();
  delete st.days[dayStr];
  if (st.doneSummaryDay === dayStr) st.doneSummaryDay = '';
  saveState(st);
  return st;
}

export function isDoneSummaryShown(dayStr = currentDay()) {
  return getState().doneSummaryDay === dayStr;
}

export function markDoneSummaryShown(dayStr = currentDay()) {
  const st = getState();
  st.doneSummaryDay = dayStr;
  saveState(st);
}

// ---- 動態載入年級題庫與背誦卡（不拖慢遊戲啟動） ----
export async function loadGradeData(grade) {
  const g = Number(grade) === 7 ? 7 : 5;
  if (dataCache.has(g)) return dataCache.get(g);
  const mod = await import(`./data/g${g}.js`);
  const data = mod.default || mod.DATA;
  dataCache.set(g, data);
  return data;
}

export async function loadGradeCards(grade) {
  const g = Number(grade) === 7 ? 7 : 5;
  if (cardsCache.has(g)) return cardsCache.get(g);
  const mod = await import(`./data/cards_g${g}.js`);
  const cards = mod.default || mod.CARDS || [];
  cardsCache.set(g, cards);
  return cards;
}

// ---- 數學數字／分數／小數解析與等值比較 ----
const MATH_UNIT_RE = /^([+-－−]?\s*(?:(?:\d+\s*又\s*\d+\s*[/／]\s*\d+)|(?:\d+\s*[/／]\s*\d+)|(?:\d+(?:\.\d+)?|\.\d+)))\s*(cm²|cm³|m²|m³|cm|mm|m|km|g|kg|ml|L|°C|°|公分|公尺|公里|公克|公斤|毫升|公升|平方公分|平方公尺|立方公分|立方公尺|度|分|秒|小時|時|天|年|元|人|個|條|組|片|塊|本|枝|張|瓶|顆|包|盒|袋|倍|次|輛|隻|位|頁|題|座|棟)?$/;
const MATH_MC_ONLY_RE = /下列|以下|何者|帶分數/;

function gcdInt(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

function normalizeNumChars(raw) {
  return String(raw ?? '')
    .replace(/[－−—–]/g, '-')
    .replace(/＋/g, '+')
    .replace(/／/g, '/')
    .replace(/．/g, '.')
    .replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
    .trim();
}

export function parseNumericAnswerText(raw) {
  const s = normalizeNumChars(raw);
  if (!s) return null;
  const m = s.match(MATH_UNIT_RE);
  if (!m) return null;
  const numPart = m[1].replace(/\s+/g, '');
  const unit = (m[2] || '').trim();

  let sign = 1;
  let body = numPart;
  if (body.startsWith('-')) {
    sign = -1;
    body = body.slice(1);
  } else if (body.startsWith('+')) {
    body = body.slice(1);
  }
  if (!body) return null;

  let num = 0;
  let den = 1;
  let kind = 'int';

  if (body.includes('又')) {
    const parts = body.split('又');
    if (parts.length !== 2) return null;
    const whole = Number(parts[0]);
    const frac = parts[1].split('/');
    if (frac.length !== 2) return null;
    const fNum = Number(frac[0]);
    const fDen = Number(frac[1]);
    if (!Number.isInteger(whole) || !Number.isInteger(fNum) || !Number.isInteger(fDen) || fDen <= 0) return null;
    num = whole * fDen + fNum;
    den = fDen;
    kind = 'mixed';
  } else if (body.includes('/')) {
    const frac = body.split('/');
    if (frac.length !== 2 || !frac[0] || !frac[1]) return null;
    const fNum = Number(frac[0]);
    const fDen = Number(frac[1]);
    if (!Number.isInteger(fNum) || !Number.isInteger(fDen) || fDen <= 0) return null;
    num = fNum;
    den = fDen;
    kind = 'frac';
  } else if (body.includes('.')) {
    const dp = body.split('.');
    if (dp.length !== 2) return null;
    const intStr = dp[0] || '0';
    const decStr = dp[1];
    if (!/^\d+$/.test(intStr) || !/^\d+$/.test(decStr)) return null;
    const scale = 10 ** decStr.length;
    if (!Number.isFinite(scale) || scale > 1e12) return null;
    num = Number(intStr) * scale + Number(decStr);
    den = scale;
    kind = 'dec';
  } else {
    if (!/^\d+$/.test(body)) return null;
    num = Number(body);
    den = 1;
    kind = 'int';
  }

  if (!Number.isSafeInteger(num) || !Number.isSafeInteger(den) || den <= 0) return null;
  const g = gcdInt(num, den);
  const rNum = (num === 0 ? 0 : sign * (num / g));
  const rDen = num === 0 ? 1 : (den / g);
  return {
    num: rNum,
    den: rDen,
    rawNum: sign * num,
    rawDen: den,
    isReduced: g === 1,
    kind,
    unit,
    raw: String(raw ?? '').trim(),
  };
}

export function compareNumericAnswers(userInput, expectedAnswer, { requireReduced = false } = {}) {
  const u = parseNumericAnswerText(userInput);
  const e = parseNumericAnswerText(expectedAnswer);
  if (!u || !e) return false;
  if (requireReduced && !u.isReduced) return false;
  return u.num === e.num && u.den === e.den;
}

export function extractMathNumericInfo(q) {
  if (!q) return null;
  if (q.ans !== undefined && q.ans !== null && String(q.ans).trim() !== '') {
    const parsed = parseNumericAnswerText(q.ans);
    if (parsed) return { answerText: String(q.ans).trim(), parsed, unit: parsed.unit };
    return null;
  }
  if (q.s !== 'mat') return null;
  if (q.t !== 'mc' || !Array.isArray(q.o) || q.o.length === 0) return null;
  if (MATH_MC_ONLY_RE.test(String(q.q || ''))) return null;
  const ansText = String(q.o[q.a] ?? '').trim();
  const parsed = parseNumericAnswerText(ansText);
  if (!parsed) return null;
  return { answerText: ansText, parsed, unit: parsed.unit };
}

// ---- 時間預算與自適應題數 ----
function clampSec(sec) {
  const n = Number(sec);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.max(1, Math.min(300, Math.round(n)));
}

export function getSubjectMedianSec(subjId) {
  const st = getState();
  let arr = Array.isArray(st.timeHist?.[subjId])
    ? st.timeHist[subjId].map(Number).filter(x => Number.isFinite(x) && x > 0)
    : [];
  if (arr.length === 0) {
    // 備援：若 timeHist 為空，從 qHist 嘗試收集該科最近作答秒數
    const fromHist = [];
    for (const h of Object.values(st.qHist || {})) {
      if (!h || h.s !== subjId || !Array.isArray(h.recent)) continue;
      for (const r of h.recent) {
        if (Number.isFinite(Number(r?.sec)) && Number(r.sec) > 0) {
          fromHist.push(Number(r.sec));
        }
      }
    }
    arr = fromHist;
  }
  if (arr.length === 0) return null;
  const sorted = arr.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function calcQuestionCount(subjId, cardActualSec = 0, opts = {}) {
  const budgetSec = Number(opts.budgetSec) > 0 ? Number(opts.budgetSec) : STUDY.time.perSubject;
  const minQ = opts.minQ !== undefined ? Number(opts.minQ) : STUDY.time.minQ;
  const maxQ = opts.maxQ !== undefined ? Number(opts.maxQ) : STUDY.time.maxQ;
  const defaultQ = opts.defaultQ !== undefined ? Number(opts.defaultQ) : STUDY.time.defaultQ;
  const med = getSubjectMedianSec(subjId);
  if (!med || med <= 0) return defaultQ;
  const remain = Math.max(0, budgetSec - Math.max(0, Number(cardActualSec) || 0));
  const raw = Math.round(remain / med);
  return Math.max(minQ, Math.min(maxQ, raw));
}

export function recordReviewTime(subjId, elapsedSec, dayStr = currentDay()) {
  const sec = Math.max(0, Math.round(Number(elapsedSec) || 0));
  if (sec <= 0) return;
  const st = getState();
  const d = st.days[dayStr] || (st.days[dayStr] = {});
  d._reviewSec = (Number(d._reviewSec) || 0) + sec;
  const rb = d._reviewBySubj || (d._reviewBySubj = {});
  rb[subjId] = (Number(rb[subjId]) || 0) + sec;
  saveState(st);
}

export function getTodayStudySeconds(dayStr = currentDay()) {
  const st = getState();
  const d = st.days[dayStr];
  if (!d) return 0;
  let total = Number(d._reviewSec) || 0;
  for (const sid of STUDY.subjectIds) {
    const rounds = Array.isArray(d[sid]) ? d[sid] : [];
    for (const rd of rounds) {
      total += Number(rd?.elapsedSec) || 0;
    }
  }
  return Math.max(0, Math.round(total));
}

export function getTimeStats(days = 14, refDay = currentDay()) {
  const st = getState();
  const bySubj = {};
  for (const sid of STUDY.subjectIds) {
    bySubj[sid] = {
      totalSec: 0,
      rounds: 0,
      avgRoundSec: null,
      todaySec: 0,
      medianQSec: getSubjectMedianSec(sid),
    };
  }
  let dailySum = 0;
  let activeDays = 0;
  let todaySec = 0;

  for (let i = 0; i < days; i++) {
    const dk = addDays(refDay, -i);
    const d = st.days[dk];
    if (!d) continue;
    let dayTotal = Number(d._reviewSec) || 0;
    for (const sid of STUDY.subjectIds) {
      const rounds = Array.isArray(d[sid]) ? d[sid] : [];
      for (const rd of rounds) {
        const sec = Number(rd?.elapsedSec) || 0;
        if (sec > 0) {
          bySubj[sid].totalSec += sec;
          bySubj[sid].rounds += 1;
          dayTotal += sec;
          if (i === 0) bySubj[sid].todaySec += sec;
        }
      }
      const revSubjSec = Number(d._reviewBySubj?.[sid]) || 0;
      if (i === 0 && revSubjSec > 0) bySubj[sid].todaySec += revSubjSec;
    }
    if (i === 0) todaySec = dayTotal;
    if (dayTotal > 0) {
      dailySum += dayTotal;
      activeDays++;
    }
  }

  for (const sid of STUDY.subjectIds) {
    if (bySubj[sid].rounds > 0) {
      bySubj[sid].avgRoundSec = Math.round(bySubj[sid].totalSec / bySubj[sid].rounds);
    }
  }

  return {
    todaySec,
    todayMin: todaySec > 0 ? Math.max(1, Math.round(todaySec / 60)) : 0,
    avgDailySec: activeDays > 0 ? Math.round(dailySum / activeDays) : null,
    activeDays,
    bySubj,
  };
}

// ---- 計分公式 ----
export function calcRoundScore(correct, answered, lv = 1) {
  const lvl = lv === 3 ? 3 : lv === 2 ? 2 : 1;
  if (!answered || answered <= 0) {
    return { acc: 0, mul: STUDY.diffMul[lvl], bonus: 0, score: 0 };
  }
  const accRaw = (correct / answered) * 100;
  const mul = STUDY.diffMul[lvl];
  const bonus = lvl === 3 && accRaw >= STUDY.challengeBonusAcc ? STUDY.challengeBonusPts : 0;
  const score = Math.min(STUDY.maxScore, Math.round(accRaw * mul + bonus));
  return {
    acc: Math.round(accRaw * 10) / 10,
    mul,
    bonus,
    score,
  };
}

export function formatScoreNum(n) {
  if (n === null || n === undefined || Number.isNaN(n)) return '--';
  const r = Math.round(n * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

// ---- 今日進度與解鎖判定（今日科目分數＝當天第一回分數；之後再做算加練，不影響今日分數） ----
export function getDaySummary(dayStr = currentDay(), subjects = null) {
  const st = getState();
  const subjIds = Array.isArray(subjects) && subjects.length
    ? subjects.map(s => s.id)
    : STUDY.subjectIds;
  const dayRec = st.days[dayStr] || {};
  const bySubj = {};
  let doneCount = 0;
  let sumFirst = 0;

  for (const sid of subjIds) {
    const rounds = Array.isArray(dayRec[sid]) ? dayRec[sid] : [];
    const done = rounds.length > 0;
    const firstScore = done ? (Number(rounds[0].score) || 0) : null;
    const totalSec = rounds.reduce((acc, r) => acc + (Number(r?.elapsedSec) || 0), 0);
    bySubj[sid] = {
      done,
      count: rounds.length,
      firstScore,
      score: firstScore,
      bestScore: firstScore, // 保留相容欄位（其值固定為第一回分數）
      totalSec,
      rounds,
    };
    if (done) {
      doneCount++;
      sumFirst += firstScore;
    }
  }

  const totalSubjects = subjIds.length;
  const remainCount = totalSubjects - doneCount;
  const allDone = remainCount === 0;
  const rawTotalAvg = allDone ? sumFirst / totalSubjects : null;
  const totalScore = rawTotalAvg !== null ? Math.round(rawTotalAvg * 10) / 10 : null;
  const partialAvg = doneCount > 0 ? sumFirst / doneCount : null;
  const slotPass = SLOT.pass;
  const earnedSpins = allDone
    ? (totalScore >= slotPass ? 2 : 1)
    : 0;
  const slotQualified = earnedSpins > 0;
  const todaySec = getTodayStudySeconds(dayStr);

  return {
    day: dayStr,
    bySubj,
    doneCount,
    totalSubjects,
    remainCount,
    allDone,
    rawTotalAvg,
    totalScore,
    partialAvg: partialAvg !== null ? Math.round(partialAvg * 10) / 10 : null,
    slotPass,
    earnedSpins,
    slotQualified,
    todaySec,
    todayMin: todaySec > 0 ? Math.max(1, Math.round(todaySec / 60)) : 0,
    studyLock: Boolean(st.settings.studyLock),
  };
}

export function needsGrade() {
  return !getState().grade;
}

export function isTodayDone(dayStr = currentDay()) {
  return getDaySummary(dayStr).allDone;
}

export function isStudyLocked(dayStr = currentDay()) {
  const st = getState();
  if (!st.settings.studyLock) return false;
  return !getDaySummary(dayStr).allDone;
}

// ---- 教學進度（章節節次） ----
export function getTaughtSecs(chapter) {
  if (!chapter || !Array.isArray(chapter.secs) || chapter.secs.length === 0) return null;
  const st = getState();
  const saved = st.taughtSecs[chapter.key];
  if (Array.isArray(saved)) {
    const valid = new Set(chapter.secs.map(s => s.id));
    return saved.filter(id => valid.has(id));
  }
  return chapter.secs.map(s => s.id);
}

export function setTaughtSec(chapter, secId, enabled, siblingChapters = null) {
  if (!chapter || !Array.isArray(chapter.secs) || chapter.secs.length === 0) return [];
  const st = getState();
  if (!enabled && Array.isArray(siblingChapters)) {
    const anySaved = siblingChapters.some(c => c.secs && c.secs.length > 0 && Array.isArray(st.taughtSecs[c.key]));
    if (!anySaved) {
      for (const c of siblingChapters) {
        if (c.secs && c.secs.length > 0 && c.key !== chapter.key) {
          st.taughtSecs[c.key] = c.secs.map(s => s.id);
        }
      }
    }
  }
  const cur = new Set(getTaughtSecs(chapter));
  if (enabled) cur.add(secId);
  else cur.delete(secId);
  const ordered = chapter.secs.map(s => s.id).filter(id => cur.has(id));
  st.taughtSecs[chapter.key] = ordered;
  saveState(st);
  return ordered;
}

// ---- 目前章節與較早章節鎖定判定 ----
function curChKeyOf(subjId, grade) {
  const g = Number(grade) === 7 ? 7 : 5;
  return `${g}:${subjId}`;
}

export function getManualCurrentChapter(subjId, grade = getState().grade) {
  const st = getState();
  return st.currentChapter[curChKeyOf(subjId, grade || 5)] || '';
}

export function setCurrentChapter(subjId, chKey, grade = getState().grade) {
  const st = getState();
  const k = curChKeyOf(subjId, grade || 5);
  if (chKey) st.currentChapter[k] = String(chKey);
  else delete st.currentChapter[k];
  saveState(st);
  return st.currentChapter[k] || '';
}

export function getCurrentChapterIndex(subj, grade = getState().grade) {
  if (!subj || !Array.isArray(subj.chapters) || subj.chapters.length === 0) return 0;
  const st = getState();
  const manual = st.currentChapter[curChKeyOf(subj.id, grade || 5)];
  if (manual) {
    const idx = subj.chapters.findIndex(c => c.key === manual);
    if (idx >= 0) return idx;
  }
  for (let i = subj.chapters.length - 1; i >= 0; i--) {
    const ch = subj.chapters[i];
    if (!ch.secs || ch.secs.length === 0) continue;
    const saved = st.taughtSecs[ch.key];
    if (Array.isArray(saved) && saved.length > 0) {
      const valid = new Set(ch.secs.map(s => s.id));
      if (saved.some(id => valid.has(id))) return i;
    }
  }
  return 0;
}

export function isEarlierChapter(subj, chKey, grade = getState().grade) {
  if (!subj || !Array.isArray(subj.chapters)) return false;
  const curIdx = getCurrentChapterIndex(subj, grade);
  const idx = subj.chapters.findIndex(c => c.key === chKey);
  if (idx < 0) return false;
  return idx < curIdx - 1;
}

export function isChapterLocked(subj, chKey, grade = getState().grade, dayStr = currentDay()) {
  if (!isEarlierChapter(subj, chKey, grade)) return false;
  if (isChapterInExamScope(subj.id, chKey, grade, dayStr)) return false;
  return true;
}

// ---- 待學清單（「🙋 這題還沒教」） ----
export function isPendingCooldown(qid, dayStr = currentDay()) {
  const st = getState();
  const item = st.pendingLearn.find(x => x.id === qid);
  if (!item) return false;
  const diff = daysSince(item.day, dayStr);
  return diff >= 0 && diff < STUDY.untaughtCooldownDays;
}

export function markUntaught(q, dayStr = currentDay()) {
  const st = getState();
  const hist = st.qHist[q.id];
  const prevCorrect = hist ? (hist.r || 0) : 0;
  const suspicious = prevCorrect > 0;

  const idx = st.pendingLearn.findIndex(x => x.id === q.id);
  const entry = {
    id: q.id,
    s: q.s,
    ch: q.ch,
    sec: q.sec || '',
    q: q.q,
    day: dayStr,
    suspicious,
    prevCorrect,
  };
  if (idx >= 0) st.pendingLearn[idx] = entry;
  else st.pendingLearn.unshift(entry);
  saveState(st);
  return entry;
}

export function removePending(qid) {
  const st = getState();
  st.pendingLearn = st.pendingLearn.filter(x => x.id !== qid);
  saveState(st);
}

export function clearPendingAll() {
  const st = getState();
  st.pendingLearn = [];
  saveState(st);
}

// ---- 題型判斷（支援 mc / tf / num / order / type / chi-write） ----
export function isPlayableQuestion(q) {
  if (!q) return false;
  if (q.t === 'mc' || q.t === 'tf') {
    return Array.isArray(q.o) && q.o.length >= 2;
  }
  if (q.t === 'num') {
    return Boolean(extractMathNumericInfo(q));
  }
  if (q.t === 'order') {
    return Array.isArray(q.o) && q.o.length >= 2;
  }
  if (q.t === 'type') {
    return Boolean(String(q.w || q.word || '').trim());
  }
  if (q.t === 'write') {
    // 手寫生字題僅用於國語／國文（排除英文 en:true 的手寫題，英文走 type/order）
    return !q.en && q.s === 'chi' && Boolean(String(q.w || '').trim());
  }
  return false;
}

export function countPlayableForChapter(data, subjId, chapter) {
  const taught = getTaughtSecs(chapter);
  const taughtSet = taught ? new Set(taught) : null;
  let total = 0;
  let avail = 0;
  for (const q of data.questions) {
    if (q.s !== subjId || q.ch !== chapter.key || !isPlayableQuestion(q)) continue;
    if (taughtSet && q.sec && !taughtSet.has(q.sec)) continue;
    total++;
    if (!isPendingCooldown(q.id)) avail++;
  }
  return { total, avail };
}

// ---- 交錯出題（60% 主攻章節＋25% 系統自動抽較早章節＋15% 錯題本；打亂順序；手寫最多 2 題） ----
function weightScore(q, qHist, dayStr) {
  const r = qHist[q.id];
  if (!r || !r.n) return Math.random() * 0.3;
  const ago = daysSince(r.last, dayStr);
  const recent = ago <= 1 ? 2.0 : ago <= 3 ? 1.2 : ago <= 7 ? 0.6 : 0;
  return 0.4 + recent + (r.r / r.n) * 0.5 + Math.random() * 0.5 + Math.min(r.n, 6) * 0.03;
}

function shuffleInPlace(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function bucketSortByLevel(list, qHist, dayStr, targetLv) {
  const buckets = { 1: [], 2: [], 3: [] };
  for (const q of list) {
    const qlv = q.lv === 3 ? 3 : q.lv === 2 ? 2 : 1;
    buckets[qlv].push({ q, w: weightScore(q, qHist, dayStr) });
  }
  for (const k of [1, 2, 3]) {
    buckets[k].sort((a, b) => a.w - b.w);
  }
  const ordered = [];
  for (let t = targetLv; t >= 1; t--) {
    for (const item of buckets[t]) ordered.push(item.q);
  }
  return { ordered, targetCount: buckets[targetLv].length };
}

export function pickQuestions(data, subjId, chKeys, lv = 1, count = STUDY.time.defaultQ, opts = {}) {
  const st = getState();
  const dayStr = opts.dayStr || currentDay();
  const grade = opts.grade || data.grade || st.grade || 5;
  const interleave = opts.interleave !== false;
  const lvl = lv === 3 ? 3 : lv === 2 ? 2 : 1;
  const subj = data.subjects.find(s => s.id === subjId);
  const chapters = subj?.chapters || [];
  const chMap = new Map(chapters.map(c => [c.key, c]));
  const chIdxMap = new Map(chapters.map((c, idx) => [c.key, idx]));
  const examPlan = getExamReviewPlan(subj, grade, dayStr);

  // 建立各章節已教節次過濾器
  const taughtByCh = new Map();
  for (const ch of chapters) {
    if (ch.secs && ch.secs.length > 0) {
      taughtByCh.set(ch.key, new Set(getTaughtSecs(ch)));
    }
  }
  const isEligibleBasic = (q) => {
    if (!q || q.s !== subjId || !isPlayableQuestion(q)) return false;
    const tSet = taughtByCh.get(q.ch);
    if (tSet && q.sec && !tSet.has(q.sec)) return false;
    if (isPendingCooldown(q.id, dayStr)) return false;
    return true;
  };

  // ---- 段考 D-1（輕量複習：只做錯題本，不出一般題） ----
  if (examPlan && examPlan.phase === 'light') {
    const scopeSet = new Set(examPlan.scopeChapters);
    const wbList = getWrongQuestions(data, subjId, { dayStr });
    wbList.sort((a, b) => {
      if (scopeSet.size > 0) {
        const ai = scopeSet.has(a.q.ch) ? 0 : 1;
        const bi = scopeSet.has(b.q.ch) ? 0 : 1;
        if (ai !== bi) return ai - bi;
      }
      return String(b.meta.addedDay || '').localeCompare(String(a.meta.addedDay || ''));
    });
    const picked = [];
    const reserve = [];
    const sources = {};
    let writeCnt = 0;
    for (const item of wbList) {
      const q = item.q;
      if (q.t === 'write' && writeCnt >= STUDY.time.maxWritePerRound) continue;
      if (picked.length < count) {
        picked.push(q);
        sources[q.id] = 'wrong';
        if (q.t === 'write') writeCnt++;
      } else {
        reserve.push(q);
      }
    }
    shuffleInPlace(picked);
    return {
      questions: picked,
      reserve,
      fallbackUsed: false,
      fallbackMsg: '',
      totalEligible: wbList.length,
      targetGot: picked.length,
      examPhase: 'light',
      composition: { primary: 0, earlier: 0, wrong: picked.length },
      sources,
    };
  }

  // 主攻章節集合
  let primaryKeys = Array.isArray(chKeys) && chKeys.length ? chKeys.filter(k => chMap.has(k)) : [...chMap.keys()];
  if (primaryKeys.length === 0) primaryKeys = [...chMap.keys()];
  const primarySet = new Set(primaryKeys);

  // 系統自動抽較早章節（不需家長確認）：
  // - 一般模式：選取範圍之前（idx < minSelIdx）且未在主攻清單的章節
  // - 段考 D-10~D-4 主攻段：專注該段＋錯題（不混入其他未輪到的段落）
  // - 段考 D-3~D-2 全範圍模擬小考：全部範圍章節已在主攻內交錯抽題
  let earlierSet = new Set();
  if (interleave && !examPlan) {
    const selIndices = primaryKeys.map(k => chIdxMap.get(k)).filter(i => i !== undefined);
    const minSelIdx = selIndices.length ? Math.min(...selIndices) : 0;
    for (const ch of chapters) {
      const ci = chIdxMap.get(ch.key);
      if (ci !== undefined && ci < minSelIdx && !primarySet.has(ch.key)) {
        earlierSet.add(ch.key);
      }
    }
  }

  // 篩出三個池：主攻池、較早章節池、錯題本池
  const primaryAll = data.questions.filter(q => primarySet.has(q.ch) && isEligibleBasic(q));
  const earlierAll = earlierSet.size > 0
    ? data.questions.filter(q => earlierSet.has(q.ch) && isEligibleBasic(q))
    : [];

  const yesterday = addDays(dayStr, -1);
  const scopeSet = examPlan ? new Set(examPlan.scopeChapters) : new Set();
  const wrongRaw = interleave ? getWrongQuestions(data, subjId, { dayStr }) : [];
  wrongRaw.sort((a, b) => {
    if (examPlan && examPlan.phase === 'segment') {
      const aY = a.meta.addedDay === yesterday ? 0 : 1;
      const bY = b.meta.addedDay === yesterday ? 0 : 1;
      if (aY !== bY) return aY - bY;
      if (scopeSet.size > 0) {
        const aIn = scopeSet.has(a.q.ch) ? 0 : 1;
        const bIn = scopeSet.has(b.q.ch) ? 0 : 1;
        if (aIn !== bIn) return aIn - bIn;
      }
    }
    return String(b.meta.addedDay || '').localeCompare(String(a.meta.addedDay || ''));
  });
  const wrongPool = wrongRaw.map(x => x.q);

  const primarySorted = bucketSortByLevel(primaryAll, st.qHist, dayStr, lvl);
  const earlierSorted = bucketSortByLevel(earlierAll, st.qHist, dayStr, lvl);

  // 段考 D-3~D-2 全範圍模擬：主攻池依各章節輪流穿插，確保每章都有代表題
  let primaryOrdered = primarySorted.ordered;
  if (examPlan && examPlan.phase === 'mock' && primaryKeys.length > 1) {
    const byCh = new Map(primaryKeys.map(k => [k, []]));
    for (const q of primaryOrdered) {
      if (byCh.has(q.ch)) byCh.get(q.ch).push(q);
    }
    const interleavedPrimary = [];
    let added = true;
    while (added) {
      added = false;
      for (const k of primaryKeys) {
        const arr = byCh.get(k);
        if (arr && arr.length > 0) {
          interleavedPrimary.push(arr.shift());
          added = true;
        }
      }
    }
    primaryOrdered = interleavedPrimary;
  }

  // 計算三池配額（一般：60% 主攻 / 25% 較早 / 15% 錯題；段考主攻段：80% 當段 / 20% 錯題；段考模擬：85% 全範圍 / 15% 錯題）
  let targetWrong = 0;
  let targetEarlier = 0;
  if (interleave) {
    if (examPlan && examPlan.phase === 'segment') {
      targetWrong = Math.round(count * 0.2);
      targetEarlier = 0;
    } else if (examPlan && examPlan.phase === 'mock') {
      targetWrong = Math.round(count * 0.15);
      targetEarlier = 0;
    } else {
      const targetPrimary = Math.round(count * 0.6);
      targetWrong = Math.round(count * 0.15);
      targetEarlier = Math.max(0, count - targetPrimary - targetWrong);
    }
  }

  const picked = [];
  const usedIds = new Set();
  const sources = {};
  const composition = { primary: 0, earlier: 0, wrong: 0 };
  let writeCount = 0;
  let targetLvGot = 0;

  const tryAdd = (q, src) => {
    if (!q || usedIds.has(q.id)) return false;
    if (q.t === 'write' && writeCount >= STUDY.time.maxWritePerRound) return false;
    usedIds.add(q.id);
    picked.push(q);
    sources[q.id] = src;
    composition[src]++;
    if (q.t === 'write') writeCount++;
    if ((q.lv || 1) === lvl) targetLvGot++;
    return true;
  };

  // 1. 先抽錯題本（最多 targetWrong 題）
  let gotWrong = 0;
  for (const q of wrongPool) {
    if (gotWrong >= targetWrong || picked.length >= count) break;
    if (tryAdd(q, 'wrong')) gotWrong++;
  }

  // 2. 抽較早章節（最多 targetEarlier 題，系統自動抽不需 PIN）
  let gotEarlier = 0;
  for (const q of earlierSorted.ordered) {
    if (gotEarlier >= targetEarlier || picked.length >= count) break;
    if (tryAdd(q, 'earlier')) gotEarlier++;
  }

  // 3. 剩餘名額全部補主攻章節（包含不足的錯題／較早章節配額）
  for (const q of primaryOrdered) {
    if (picked.length >= count) break;
    tryAdd(q, 'primary');
  }

  // 4. 若主攻題庫本身仍不足，依序從較早章節、錯題本補滿
  for (const q of earlierSorted.ordered) {
    if (picked.length >= count) break;
    tryAdd(q, 'earlier');
  }
  for (const q of wrongPool) {
    if (picked.length >= count) break;
    tryAdd(q, 'wrong');
  }

  // 候補題池（供「還沒教」換題使用，優先放主攻剩餘非手寫題）
  const reserve = [];
  for (const q of [...primaryOrdered, ...earlierSorted.ordered]) {
    if (usedIds.has(q.id)) continue;
    reserve.push(q);
    usedIds.add(q.id);
  }

  // 打亂本回題目順序
  shuffleInPlace(picked);

  let fallbackUsed = false;
  let fallbackMsg = '';
  const primaryTargetGot = picked.filter(q => sources[q.id] === 'primary' && (q.lv || 1) === lvl).length;
  if (lvl > 1 && targetLvGot < Math.min(count, picked.length)) {
    fallbackUsed = true;
    const label = `${STUDY.diffStars[lvl]} ${STUDY.diffName[lvl]}`;
    fallbackMsg = targetLvGot === 0
      ? `所選範圍目前沒有 ${label} 題目，已自動補入低難度題目。`
      : `所選範圍 ${label} 題目僅 ${targetLvGot} 題，已自動補入低難度題目。`;
  }

  return {
    questions: picked,
    reserve,
    fallbackUsed,
    fallbackMsg,
    totalEligible: primaryAll.length + earlierAll.length,
    targetGot: primaryTargetGot,
    examPhase: examPlan ? examPlan.phase : null,
    composition,
    sources,
  };
}

// ---- 作答紀錄與錯題本 ----
export function recordAnswer(q, isCorrect, dayStr = currentDay(), opts = {}) {
  const st = getState();
  const ok = Boolean(isCorrect);
  const secondTryOk = Boolean(opts && opts.secondTryOk);
  const secVal = clampSec(opts && opts.sec);

  const h = st.qHist[q.id] || (st.qHist[q.id] = { s: q.s, n: 0, r: 0, w: 0, last: '', recent: [] });
  h.s = q.s;
  h.n++;
  if (ok && !secondTryOk) h.r++;
  else h.w++;
  h.last = dayStr;
  if (secVal !== null) h.lastSec = secVal;
  if (!Array.isArray(h.recent)) h.recent = [];
  const recItem = { day: dayStr, ok: ok && !secondTryOk };
  if (secVal !== null) recItem.sec = secVal;
  if (secondTryOk) recItem.secondTryOk = true;
  h.recent.push(recItem);
  if (h.recent.length > 10) h.recent = h.recent.slice(-10);

  // 記錄各科每題作答秒數歷史（所有題型含數字輸入、排序、打字、手寫都算進中位數）
  if (secVal !== null && q.s) {
    if (!st.timeHist || typeof st.timeHist !== 'object') st.timeHist = {};
    if (!Array.isArray(st.timeHist[q.s])) st.timeHist[q.s] = [];
    st.timeHist[q.s].push(secVal);
    if (st.timeHist[q.s].length > 30) st.timeHist[q.s] = st.timeHist[q.s].slice(-30);
  }

  // 記錄每日各科作答統計（供近 7 天答對率使用）
  const d = st.days[dayStr] || (st.days[dayStr] = {});
  const ds = d._stats || (d._stats = {});
  const ss = ds[q.s] || (ds[q.s] = { n: 0, r: 0 });
  ss.n++;
  if (ok && !secondTryOk) ss.r++;
  else if (secondTryOk) ss.r += 0.5;

  // 錯題本：答錯或第二次才答對都加入錯題本；在錯題本裡一次答對不同天 2 次才移出
  let clearedFromWrongBook = false;
  let addedToWrongBook = false;
  if (!ok || secondTryOk) {
    st.wrongBook[q.id] = {
      s: q.s,
      ch: q.ch,
      addedDay: dayStr,
      correctDays: [],
    };
    addedToWrongBook = true;
  } else if (st.wrongBook[q.id]) {
    const wb = st.wrongBook[q.id];
    if (!Array.isArray(wb.correctDays)) wb.correctDays = [];
    if (!wb.correctDays.includes(dayStr)) {
      wb.correctDays.push(dayStr);
    }
    if (wb.correctDays.length >= STUDY.wrongClearDays) {
      delete st.wrongBook[q.id];
      clearedFromWrongBook = true;
    }
  }

  saveState(st);
  return { clearedFromWrongBook, addedToWrongBook };
}

export function recordRound(
  subjId,
  {
    lv,
    answered,
    correct,
    qAnswered,
    qCorrect,
    cardTotal = 0,
    cardCorrect = 0,
    untaught = 0,
    elapsedSec = 0,
    cardSec = 0,
    qSec = 0,
    stoppedByTime = false,
  },
  dayStr = currentDay()
) {
  const st = getState();
  const sc = calcRoundScore(correct, answered, lv);
  const d = st.days[dayStr] || (st.days[dayStr] = {});
  if (!Array.isArray(d[subjId])) d[subjId] = [];
  const isPractice = d[subjId].length > 0;
  const entry = {
    ts: Date.now(),
    lv,
    answered,
    correct: Math.round(correct * 10) / 10,
    qAnswered: qAnswered !== undefined ? qAnswered : Math.max(0, answered - cardTotal),
    qCorrect: qCorrect !== undefined ? Math.round(qCorrect * 10) / 10 : Math.max(0, Math.round((correct - cardCorrect) * 10) / 10),
    cardTotal,
    cardCorrect,
    acc: sc.acc,
    score: sc.score,
    untaught,
    elapsedSec: Math.max(0, Math.round(Number(elapsedSec) || 0)),
    cardSec: Math.max(0, Math.round(Number(cardSec) || 0)),
    qSec: Math.max(0, Math.round(Number(qSec) || 0)),
    isPractice,
    stoppedByTime: Boolean(stoppedByTime),
  };
  d[subjId].push(entry);
  saveState(st);
  return { entry, calc: sc, isPractice, summary: getDaySummary(dayStr) };
}

export function getWrongQuestions(data, subjId, opts = {}) {
  const st = getState();
  const dayStr = opts.dayStr || currentDay();
  const qMap = new Map(data.questions.map(q => [q.id, q]));
  const out = [];
  for (const [qid, meta] of Object.entries(st.wrongBook)) {
    if (meta.s !== subjId) continue;
    const q = qMap.get(qid);
    if (!q || !isPlayableQuestion(q)) continue;
    if (opts.respectPending && isPendingCooldown(q.id, dayStr)) continue;
    out.push({ q, meta });
  }
  out.sort((a, b) => String(a.meta.addedDay || '').localeCompare(String(b.meta.addedDay || '')));
  return out;
}

export function countWrongBySubject(subjId) {
  const st = getState();
  let n = 0;
  for (const meta of Object.values(st.wrongBook)) {
    if (meta && meta.s === subjId) n++;
  }
  return n;
}

// ---- 近 7 天答對率與推薦難度（僅計算題目，背誦卡不影響難度判斷） ----
export function get7DayStats(subjId, dayStr = currentDay()) {
  const st = getState();
  let n = 0;
  let r = 0;
  for (let i = 0; i < 7; i++) {
    const dk = addDays(dayStr, -i);
    const dayObj = st.days[dk];
    if (!dayObj) continue;
    if (dayObj._stats && dayObj._stats[subjId]) {
      n += dayObj._stats[subjId].n || 0;
      r += dayObj._stats[subjId].r || 0;
    } else if (Array.isArray(dayObj[subjId])) {
      for (const rd of dayObj[subjId]) {
        n += (rd.qAnswered !== undefined ? rd.qAnswered : rd.answered) || 0;
        r += (rd.qCorrect !== undefined ? rd.qCorrect : rd.correct) || 0;
      }
    }
  }
  return { n, r: Math.round(r * 10) / 10, acc: n > 0 ? Math.round((r / n) * 100) : null };
}

export function recommendDiff(subjId, dayStr = currentDay()) {
  const { n, r } = get7DayStats(subjId, dayStr);
  if (n < 15) return 1;
  const rate = r / n;
  return rate >= 0.85 ? 3 : rate >= 0.7 ? 2 : 1;
}

// ---- 段考設定與考前分段複習期（D-10~D-4 主攻段、D-3~D-2 全範圍模擬、D-1 輕量 3 分鐘） ----
function examKeyOf(grade) {
  return String(Number(grade) === 7 ? 7 : 5);
}

export function hasCustomExams(grade = getState().grade) {
  const st = getState();
  return Array.isArray(st.exams[examKeyOf(grade || 5)]);
}

export function getExams(grade = getState().grade) {
  const st = getState();
  const k = examKeyOf(grade || 5);
  if (Array.isArray(st.exams[k])) {
    return normalizeExamList(st.exams[k], Number(k));
  }
  return getDefaultExams(Number(k));
}

export function setExams(grade, examList) {
  const st = getState();
  const k = examKeyOf(grade || 5);
  st.exams[k] = normalizeExamList(examList, Number(k));
  saveState(st);
  return getExams(Number(k));
}

export function resetExamsToDefault(grade = getState().grade) {
  const st = getState();
  const k = examKeyOf(grade || 5);
  delete st.exams[k];
  saveState(st);
  return getExams(Number(k));
}

export function updateExam(grade, idx, patch = {}) {
  const list = getExams(grade);
  if (idx < 0 || idx >= list.length) return list;
  const cur = list[idx];
  const next = {
    ...cur,
    ...patch,
    scope: patch.scope ? patch.scope : cur.scope,
  };
  list[idx] = normalizeExamItem(next, cur.id);
  return setExams(grade, list);
}

export function addExam(grade, examObj = {}) {
  const g = Number(grade || getState().grade) === 7 ? 7 : 5;
  const list = getExams(g);
  const id = String(examObj.id || `g${g}-ex-${Date.now().toString(36)}-${list.length + 1}`);
  const name = String(examObj.name || '').trim() || `第 ${list.length + 1} 次段考`;
  list.push(normalizeExamItem({ id, name, date: examObj.date || '', scope: examObj.scope || {} }, id));
  return setExams(g, list);
}

export function removeExam(grade, idx) {
  const list = getExams(grade);
  if (idx < 0 || idx >= list.length) return list;
  list.splice(idx, 1);
  return setExams(grade, list);
}

export function getNextExam(grade = getState().grade, dayStr = currentDay()) {
  const list = getExams(grade);
  let best = null;
  for (const exam of list) {
    if (!isYmd(exam.date)) continue;
    const daysLeft = daysSince(dayStr, exam.date);
    if (daysLeft < 0) continue;
    if (!best || daysLeft < best.daysLeft) {
      best = { exam, daysLeft };
    }
  }
  return best;
}

export function getActiveExam(grade = getState().grade, dayStr = currentDay()) {
  const next = getNextExam(grade, dayStr);
  if (!next || next.daysLeft > STUDY.examDays) return null;
  return next;
}

export function isExamReviewPeriod(grade = getState().grade, dayStr = currentDay()) {
  return Boolean(getActiveExam(grade, dayStr));
}

export function daysUntilExam(grade = getState().grade, dayStr = currentDay()) {
  const next = getNextExam(grade, dayStr);
  return next ? next.daysLeft : null;
}

export function isExamCrunch(grade = getState().grade, dayStr = currentDay()) {
  return isExamReviewPeriod(grade, dayStr);
}

export function getExamScopeForSubject(subjId, grade = getState().grade, dayStr = currentDay()) {
  const active = getActiveExam(grade, dayStr);
  if (!active) return new Set();
  const arr = active.exam.scope?.[subjId];
  return new Set(Array.isArray(arr) ? arr : []);
}

export function isChapterInExamScope(subjId, chKey, grade = getState().grade, dayStr = currentDay()) {
  return getExamScopeForSubject(subjId, grade, dayStr).has(chKey);
}

export function getExamReviewPlan(subj, grade = getState().grade, dayStr = currentDay()) {
  const activeExam = getActiveExam(grade, dayStr);
  if (!activeExam || !subj) return null;
  const daysLeft = activeExam.daysLeft;
  const scopeSet = new Set(activeExam.exam.scope?.[subj.id] || []);
  const scopeChapters = (subj.chapters || []).map(c => c.key).filter(k => scopeSet.has(k));

  if (daysLeft <= 1) {
    return {
      activeExam,
      daysLeft,
      phase: 'light',
      label: '考前輕量複習（每科 3 分鐘：只做錯題本＋最常忘卡片）',
      shortLabel: '輕量複習',
      budgetSec: STUDY.time.examD1PerSubject,
      scopeChapters,
      todayChapters: [],
      segments: [],
      segmentIndex: -1,
      segmentCount: 0,
    };
  }

  if (daysLeft <= 3) {
    return {
      activeExam,
      daysLeft,
      phase: 'mock',
      label: '全範圍交錯模擬小考',
      shortLabel: '全範圍模擬',
      budgetSec: STUDY.time.perSubject,
      scopeChapters,
      todayChapters: scopeChapters.slice(),
      segments: scopeChapters.length ? [scopeChapters.slice()] : [],
      segmentIndex: 0,
      segmentCount: scopeChapters.length ? 1 : 0,
    };
  }

  // D-10 ~ D-4：範圍內章節依順序平均分成段，D-10 起每天一段，段數不夠就循環
  const L = scopeChapters.length;
  const numSegs = L === 0 ? 0 : (L <= 3 ? L : Math.min(7, Math.ceil(L / 2)));
  const segments = [];
  let pos = 0;
  for (let i = 0; i < numSegs; i++) {
    const sz = Math.floor(L / numSegs) + (i < (L % numSegs) ? 1 : 0);
    segments.push(scopeChapters.slice(pos, pos + sz));
    pos += sz;
  }
  const dayOffset = Math.max(0, STUDY.examDays - daysLeft); // D-10 -> 0
  const segmentIndex = numSegs > 0 ? (dayOffset % numSegs) : -1;
  const todayChapters = segmentIndex >= 0 ? segments[segmentIndex] : [];

  return {
    activeExam,
    daysLeft,
    phase: 'segment',
    label: numSegs > 0 ? `第 ${segmentIndex + 1}/${numSegs} 段主攻＋前一天錯題` : '考前範圍複習',
    shortLabel: numSegs > 0 ? `第 ${segmentIndex + 1}/${numSegs} 段主攻` : '主攻複習',
    budgetSec: STUDY.time.perSubject,
    scopeChapters,
    todayChapters,
    segments,
    segmentIndex,
    segmentCount: numSegs,
  };
}

// ---- 背誦卡間隔複習（Leitner Box 0~6：[0,1,2,4,7,15,30] 天；每回最多 4 張） ----
export function hasCompletedRoundToday(subjId, dayStr = currentDay()) {
  const st = getState();
  const rounds = st.days[dayStr]?.[subjId];
  return Array.isArray(rounds) && rounds.length > 0;
}

export function isCardTypingMode(card) {
  if (!card || card.kind !== 'vocab') return false;
  const rec = getState().cards[card.id];
  return Boolean(rec && (Number(rec.box) || 0) >= STUDY.cardMasterBox);
}

export function pickCardsForRound(cards, data, subjId, grade = getState().grade, dayStr = currentDay()) {
  const activeExam = getActiveExam(grade, dayStr);
  const crunch = Boolean(activeExam);
  const subj = data?.subjects?.find(s => s.id === subjId);
  const examPlan = getExamReviewPlan(subj, grade, dayStr);

  if (!Array.isArray(cards) || !cards.length) {
    return { cards: [], dueCount: 0, newCount: 0, skippedSecondRound: false, examCrunch: crunch, examPhase: examPlan?.phase || null, activeExam };
  }
  if (hasCompletedRoundToday(subjId, dayStr)) {
    return { cards: [], dueCount: 0, newCount: 0, skippedSecondRound: true, examCrunch: crunch, examPhase: examPlan?.phase || null, activeExam };
  }

  const st = getState();
  const subjCards = cards.filter(c => c && c.s === subjId);
  const examScope = activeExam ? new Set(activeExam.exam.scope?.[subjId] || []) : new Set();

  // 段考 D-1：輕量複習，只出最常忘的卡片（最多 4 張，不加新卡）
  if (examPlan && examPlan.phase === 'light') {
    const learned = [];
    for (const c of subjCards) {
      const rec = st.cards[c.id];
      if (!rec || (rec.n || 0) <= 0) continue;
      learned.push({ card: c, rec });
    }
    const forgotten = learned.filter(x => (x.rec.w || 0) > 0);
    const pool = forgotten.length > 0 ? forgotten : learned;
    pool.sort((a, b) => {
      if (examScope.size > 0) {
        const aIn = examScope.has(a.card.ch) ? 0 : 1;
        const bIn = examScope.has(b.card.ch) ? 0 : 1;
        if (aIn !== bIn) return aIn - bIn;
      }
      const wCmp = (b.rec.w || 0) - (a.rec.w || 0);
      if (wCmp !== 0) return wCmp;
      return (a.rec.box || 0) - (b.rec.box || 0);
    });
    const picked = pool.slice(0, STUDY.time.examD1Cards).map(x => x.card);
    return {
      cards: picked,
      dueCount: picked.length,
      newCount: 0,
      skippedSecondRound: false,
      examCrunch: true,
      examPhase: 'light',
      activeExam,
    };
  }

  const maxTotal = crunch ? STUDY.cardExamCrunchMax : STUDY.time.maxCardsPerRound;
  const maxNew = crunch ? 0 : Math.min(STUDY.cardMaxNewPerRound, maxTotal);
  const todaySegSet = examPlan && examPlan.phase === 'segment' ? new Set(examPlan.todayChapters) : new Set();

  // 1. 到期複習卡：不限目前章節／不需家長確認；段考複習期優先從當段／考試範圍出，再依最舊到期日優先
  const dueCands = [];
  for (const c of subjCards) {
    const rec = st.cards[c.id];
    if (!rec || !rec.next) continue;
    if (rec.next <= dayStr) {
      dueCands.push({ card: c, rec });
    }
  }
  dueCands.sort((a, b) => {
    if (todaySegSet.size > 0) {
      const aSeg = todaySegSet.has(a.card.ch) ? 0 : 1;
      const bSeg = todaySegSet.has(b.card.ch) ? 0 : 1;
      if (aSeg !== bSeg) return aSeg - bSeg;
    }
    if (examScope.size > 0) {
      const aIn = examScope.has(a.card.ch) ? 0 : 1;
      const bIn = examScope.has(b.card.ch) ? 0 : 1;
      if (aIn !== bIn) return aIn - bIn;
    }
    const cmp = String(a.rec.next).localeCompare(String(b.rec.next));
    if (cmp !== 0) return cmp;
    const boxCmp = (a.rec.box || 0) - (b.rec.box || 0);
    if (boxCmp !== 0) return boxCmp;
    return (b.rec.w || 0) - (a.rec.w || 0);
  });
  const duePicked = dueCands.slice(0, maxTotal).map(x => x.card);

  // 2. 新卡：僅從「已教」範圍（章節 <= 目前章節，且符合已教節次勾選）補入；段考複習期不加新卡
  const newPicked = [];
  const slotsLeft = Math.min(maxNew, maxTotal - duePicked.length);
  if (slotsLeft > 0) {
    const chapters = subj?.chapters || [];
    const curIdx = subj ? getCurrentChapterIndex(subj, grade) : 0;
    const allowedChSet = new Set(chapters.slice(0, curIdx + 1).map(c => c.key));
    const taughtByCh = new Map();
    for (let i = 0; i <= curIdx && i < chapters.length; i++) {
      const ch = chapters[i];
      if (ch.secs && ch.secs.length > 0) {
        taughtByCh.set(ch.key, new Set(getTaughtSecs(ch)));
      }
    }
    for (const c of subjCards) {
      if (newPicked.length >= slotsLeft) break;
      if (st.cards[c.id]) continue;
      if (allowedChSet.size > 0 && !allowedChSet.has(c.ch)) continue;
      const tSet = taughtByCh.get(c.ch);
      if (tSet && c.sec && !tSet.has(c.sec)) continue;
      newPicked.push(c);
    }
  }

  return {
    cards: [...duePicked, ...newPicked],
    dueCount: duePicked.length,
    newCount: newPicked.length,
    skippedSecondRound: false,
    examCrunch: crunch,
    examPhase: examPlan?.phase || null,
    activeExam,
  };
}

export function recordCardAnswer(card, isCorrect, dayStr = currentDay(), opts = {}) {
  const st = getState();
  const ok = Boolean(isCorrect);
  const secVal = clampSec(opts && opts.sec);
  const prev = st.cards[card.id] || { s: card.s, ch: card.ch, box: 0, next: '', n: 0, r: 0, w: 0, last: '', recent: [] };
  const prevBox = Number(prev.box) || 0;
  const newBox = ok ? Math.min(STUDY.cardMaxBox, prevBox + 1) : 1;
  const interval = STUDY.cardIntervals[newBox] ?? 1;
  const nextDay = addDays(dayStr, interval);

  prev.s = card.s;
  prev.ch = card.ch;
  prev.box = newBox;
  prev.next = nextDay;
  prev.n = (prev.n || 0) + 1;
  if (ok) prev.r = (prev.r || 0) + 1;
  else prev.w = (prev.w || 0) + 1;
  prev.last = dayStr;
  if (secVal !== null) prev.lastSec = secVal;
  if (!Array.isArray(prev.recent)) prev.recent = [];
  prev.recent.push(secVal !== null ? { day: dayStr, ok, sec: secVal } : { day: dayStr, ok });
  if (prev.recent.length > 10) prev.recent = prev.recent.slice(-10);

  st.cards[card.id] = prev;
  saveState(st);
  return { box: newBox, prevBox, interval, next: nextDay, record: prev };
}

export function getCardStatsBySubject(cards, subjId, dayStr = currentDay()) {
  const st = getState();
  const subjCards = Array.isArray(cards) ? cards.filter(c => c && c.s === subjId) : [];
  let learned = 0;
  let mastered = 0;
  let dueToday = 0;
  const forgotten = [];

  for (const c of subjCards) {
    const rec = st.cards[c.id];
    if (!rec) continue;
    if ((rec.n || 0) > 0 || (rec.box || 0) > 0) learned++;
    if ((rec.box || 0) >= STUDY.cardMasterBox) mastered++;
    if (rec.next && rec.next <= dayStr) dueToday++;
    if ((rec.w || 0) > 0) {
      forgotten.push({ card: c, w: rec.w, n: rec.n || 0, box: rec.box || 0, next: rec.next || '' });
    }
  }

  forgotten.sort((a, b) => (b.w - a.w) || (a.box - b.box));
  return {
    total: subjCards.length,
    learned,
    mastered,
    dueToday,
    mostForgotten: forgotten.slice(0, 5),
  };
}
