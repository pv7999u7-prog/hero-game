// 每日學習核心引擎：時間預算、整學期模式、交錯出題、新題型、計分、存檔、錯題本、教學進度、段考分段複習（純資料邏輯，不碰 DOM）
import { today, SLOT, SEMESTER_START, SEMESTER_END } from '../progress.js?v=20261226l';
import { DEFAULT_EXAMS } from './data/exams.js';
import * as C from './content.js';
export { C as Content };
const normGrade = C.normGrade;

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
    warmupPerSubject: 180,  // 暖身週：STUDY.time.perSubject 的一半（3 分鐘）
    warmupDailyTotal: 900,  // 暖身週：每天 5 科總目標 15 分鐘（秒）
    warmupHardStop: 240,    // 暖身週：4 分鐘上限（秒）
    warmupMinQ: 3,          // 暖身週每回最少題數
    warmupMaxQ: 5,          // 暖身週每回最多題數
    warmupDefaultQ: 4,      // 暖身週預設題數
    warmupCards: 2,         // 暖身週背誦卡上限
    summaryPerSubject: 150, // 總結週：每科約 2.5 分鐘（2～3 分）
    summaryDailyTotal: 750, // 總結週：總共約 12.5 分鐘（10～15 分）
    summaryHardStop: 210,   // 總結週：3.5 分鐘上限（秒）
    summaryMinQ: 2,         // 總結週每回最少題數
    summaryMaxQ: 4,         // 總結週每回最多題數
    summaryDefaultQ: 3,     // 總結週預設題數
    summaryCards: 3,        // 總結週最常忘背誦卡大複習上限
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
  warmupMaxDays: 7,        // 暖身週最多 7 天自動結束
  postExamReviewDays: 3,   // 期中考隔天起 3 天考後檢討
  challengeSize: 10,       // 學期挑戰賽全學期混合 10 題
  prevTermLabel: '上學期', // 115 上學期資料標記
};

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
    grade: null, // 4～9 | null
    pin: '',          // 還沒建立角色時先記住家長密碼，建立角色後以遊戲存檔為準
    pubs: {},         // '5' -> { chi:'ny', … }；'' 表示不用這一科
    engExtra: {},     // '5' -> 是否加入單字文法總複習
    semMode: 'auto',  // 'auto' | '上' | '下'
    setup: {},        // '5' -> 家長完成設定的日期
    lastSel: {},      // '內容代碼:科目' -> 上次選的章節
    scopeSig: '',     // 上次推定考試範圍時的內容代碼
    flags: {},        // qid -> { q, a, s, ch, day }（孩子回報題目怪怪的）
    hidden: {},       // qid -> 1（家長決定不再出）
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
    exams: {},          // '5上'、'5下'（舊存檔是 '5'）-> [{ id, name, date, scope: { [subjId]: chKey[] } }]（未設定則讀 study/data/exams.js）
    semester: {
      startDate: '',    // 留空時讀遊戲存檔 startDate 或 progress.js SEMESTER_START
      endDate: '',      // 留空時讀遊戲存檔 endDate 或 progress.js SEMESTER_END
    },
    term: {
      warmupEndedFor: '', // 已結束暖身週的開學日 YYYY-MM-DD（家長按鈕或勾第一個已教節次）
      challengeBest: {},  // '5'|'7' -> { bestScore, bestCorrect, total, plays, lastScore, lastDay }
    },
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
  const g = normGrade(grade);
  return list.map((ex, idx) => normalizeExamItem(ex, `g${g}-ex${idx + 1}`));
}

export function getDefaultExams(grade = 5, sem = getSemester()) {
  const g = normGrade(grade);
  // 國三下學期只有兩次段考（會考之後不再考）
  const src = g === 9 && sem === '下' ? DEFAULT_EXAMS[9].filter((x, i) => i !== 1).map((x, i) => (i ? { ...x, name: '第二次段考' } : x)) : (DEFAULT_EXAMS[g] || []);
  return normalizeExamList(src, g);
}

let stateCache = null;
const objOf = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});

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
      grade: C.GRADES[pObj.grade] ? Number(pObj.grade) : null,
      settings: {
        studyLock: pSet.studyLock !== false,
      },
      pin: /^\d{4}$/.test(pObj.pin || '') ? pObj.pin : '',
      pubs: objOf(pObj.pubs),
      engExtra: objOf(pObj.engExtra),
      semMode: pObj.semMode === '上' || pObj.semMode === '下' ? pObj.semMode : 'auto',
      setup: objOf(pObj.setup),
      lastSel: objOf(pObj.lastSel),
      scopeSig: typeof pObj.scopeSig === 'string' ? pObj.scopeSig : '',
      flags: objOf(pObj.flags),
      hidden: objOf(pObj.hidden),
      mig7: pObj.mig7 ? 1 : 0,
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
      semester: {
        startDate: isYmd(pObj.semester?.startDate) ? pObj.semester.startDate.trim() : '',
        endDate: isYmd(pObj.semester?.endDate) ? pObj.semester.endDate.trim() : '',
      },
      term: {
        warmupEndedFor: isYmd(pObj.term?.warmupEndedFor) ? pObj.term.warmupEndedFor.trim() : '',
        challengeBest: pObj.term?.challengeBest && typeof pObj.term.challengeBest === 'object'
          ? { ...pObj.term.challengeBest }
          : {},
      },
    };
    if (pObj.exams && typeof pObj.exams === 'object') {
      for (const g of Object.keys(C.GRADES)) for (const gk of [g, g + '上', g + '下']) {
        if (Array.isArray(pObj.exams[gk])) s.exams[gk] = normalizeExamList(pObj.exams[gk], Number(g));
      }
    }
    // 相容舊版單一 examDate 欄位：若該年級尚未有 exams 設定，自動併入第一次考試（期中考）
    if (pObj.examDate && typeof pObj.examDate === 'object') {
      for (const gk of Object.keys(C.GRADES)) {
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
  const g = normGrade(grade);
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

export const QUIZ_KEY = 'hero-study-quiz-v1';   // 今天做到一半的題目（離開或關頁後接著做）
export function clearTodayRecord(dayStr = currentDay()) {
  const st = getState();
  delete st.days[dayStr];
  try { localStorage.removeItem(QUIZ_KEY); } catch { /* 沒有做到一半的題目 */ }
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
export function getPubs(grade = getState().grade) {
  const st = getState(), g = normGrade(grade);
  const saved = st.pubs[g];
  const extraSaved = st.engExtra[g];
  return {
    pubs: saved || C.defaultPubs(g) || {},
    // 舊存檔（小五／國一）本來就有單字文法，沒設定過就維持
    extra: extraSaved !== undefined ? Boolean(extraSaved) : Boolean(!saved && C.defaultPubs(g)),
  };
}
export function setPubs(grade, pubs, extra) {
  const st = getState(), g = normGrade(grade);
  st.pubs[g] = Object.fromEntries(STUDY.subjectIds.map(id => [id, C.pubsFor(g, id).includes(pubs?.[id]) ? pubs[id] : '']));
  st.engExtra[g] = Boolean(extra);
  saveState(st);
}
// 這個年級實際要做的科目（家長選「不用」的科目不計入今日學習）
export function enabledSubjects(grade = getState().grade) {
  if (!grade) return [...STUDY.subjectIds];
  const { pubs, extra } = getPubs(grade);
  const list = STUDY.subjectIds.filter(id => pubs[id] || (id === 'eng' && extra));
  return list.length ? list : [...STUDY.subjectIds];
}
export function needsSetup() {
  const st = getState();
  return Boolean(st.grade) && !st.setup[st.grade];
}
export function markSetupDone(grade = getState().grade) {
  const st = getState();
  st.setup[normGrade(grade)] = currentDay();
  saveState(st);
}
// 現在用哪個學期的內容：開學日在 2～7 月就是下學期；開學日之前仍用前一個學期
export function getSemester(dayStr = currentDay()) {
  const mode = getState().semMode;
  if (mode === '上' || mode === '下') return mode;
  const { startDate } = getSemesterDates();
  const m = Number(startDate.slice(5, 7));
  const sem = m >= 2 && m <= 7 ? '下' : '上';
  return dayStr >= startDate ? sem : (sem === '下' ? '上' : '下');
}
export function setSemMode(mode) {
  const st = getState();
  st.semMode = mode === '上' || mode === '下' ? mode : 'auto';
  saveState(st);
}
export function contentKey(grade = getState().grade, sem = getSemester()) {
  const { pubs, extra } = getPubs(grade);
  return C.keyOf(grade, sem, pubs, extra);
}
export async function loadGradeData(grade) {
  const { pubs, extra } = getPubs(grade);
  const data = await C.loadContent(grade, { sem: getSemester(), pubs, extra, hidden: getState().hidden });
  if (normGrade(grade) === getState().grade) { renameG7(data); fillExamScopes(data); }
  return data;
}
// 國一舊題庫的編號加了 g7_：把這台裝置原本的作答紀錄搬過去一次（同時用過小五的裝置分不清是誰的，就不搬）
function renameG7(data) {
  const st = getState();
  if (data.grade !== 7 || st.mig7) return;
  if (!st.setup[5] && !st.pubs[5]) {
    const ids = data.questions.filter(q => String(q.id).startsWith('g7_')).map(q => q.id);
    for (const id of ids) {
      const old = id.slice(3);
      for (const box of [st.qHist, st.wrongBook, st.flags, st.hidden]) if (box[old] !== undefined && box[id] === undefined) { box[id] = box[old]; delete box[old]; }
      const p = st.pendingLearn.find(x => x.id === old); if (p) p.id = id;
    }
  }
  if (data.questions.some(q => String(q.id).startsWith('g7_'))) { st.mig7 = 1; saveState(st); }
}
export async function loadGradeCards(grade) {
  return (await loadGradeData(grade)).cards;
}
// 內容（年級、學期、版本）換了之後，依單元順序推定每次段考的範圍；家長之後可以改。已有有效範圍的科目不動
export function fillExamScopes(data, force = false) {
  const st = getState(), sig = contentKey(data.grade, data.sem);
  if (!force && st.scopeSig === sig) return false;
  const list = getExams(data.grade).map((ex, i) => {
    const scope = {};
    for (const s of data.subjects) {
      const keys = s.chapters.map(c => c.key);
      const old = (ex.scope?.[s.id] || []).filter(k => keys.includes(k));
      // 換出版社後單元不一樣，舊範圍只要有一項對不上就整科重新推定，不能只留下剛好同名的幾項
      const same = old.length > 0 && old.length === (ex.scope?.[s.id] || []).length;
      scope[s.id] = !force && same ? old : s.chapters.filter(c => (c.exam || 0) === i + 1).map(c => c.key);
    }
    return { ...ex, scope };
  });
  st.scopeSig = sig;
  setExams(data.grade, list);
  return true;
}
const currentChKey = (subjId, data) => { const s = data.subjects.find(x => x.id === subjId); return s?.chapters[getCurrentChapterIndex(s, data.grade)]?.key || ''; };
export function getLastSelection(subjId, data) {
  // 第一格記當時的目前章節；家長把進度往後調就改用新章節
  const arr = getState().lastSel[`${contentKey(data.grade, data.sem)}:${subjId}`];
  return Array.isArray(arr) && arr[0] === currentChKey(subjId, data) ? arr.slice(1) : [];
}
export function setLastSelection(subjId, data, keys) {
  const st = getState();
  st.lastSel[`${contentKey(data.grade, data.sem)}:${subjId}`] = [currentChKey(subjId, data), ...keys];
  saveState(st);
}

// ---- 孩子回報、家長隱藏題目 ----
export function toggleFlag(q) {
  const st = getState();
  if (st.flags[q.id]) delete st.flags[q.id];
  else st.flags[q.id] = { q: q.q || q.front, a: q.t === 'write' || q.t === 'type' ? q.w : q.t === 'order' ? (q.o || []).join(q.join ?? ' → ') : (q.answer || q.o?.[q.a] || ''), s: q.s, ch: q.ch, day: currentDay() };
  saveState(st);
  return Boolean(st.flags[q.id]);
}
export function resolveFlag(id, hide) {
  const st = getState();
  delete st.flags[id];
  if (hide) { st.hidden[id] = 1; delete st.wrongBook[id]; }
  saveState(st);
}
export function unhideAll() {
  const st = getState();
  st.hidden = {};
  saveState(st);
}

// ---- 數學數字／分數／小數解析與等值比較 ----
const MATH_UNIT_RE = /^([+-－−]?\s*(?:(?:\d+\s*又\s*\d+\s*[/／]\s*\d+)|(?:\d+\s*[/／]\s*\d+)|(?:\d+(?:\.\d+)?|\.\d+)))\s*(cm²|cm³|m²|m³|cm|mm|m|km|g|kg|ml|L|°C|°|公分|公尺|公里|公克|公斤|毫升|公升|平方公分|平方公尺|立方公分|立方公尺|度|分|秒|小時|時|天|年|元|人|個|條|組|片|塊|本|枝|張|瓶|顆|包|盒|袋|倍|次|輛|隻|位|頁|題|座|棟)?$/;
// 題目本身有好幾個正確答案（第三邊可能是…、不可能是…、反例）時一定要留著選項
const MATH_MC_ONLY_RE = /下列|以下|何者|帶分數|不可能|可以是|無法|反例/;
const multiAnswer = (t) => MATH_MC_ONLY_RE.test(t) || /可能(是|為)/.test(t.replace(/最[大小多少高低長短][^，。？]{0,4}可能(是|為)/g, ''));
export const needsReduced = (q) => /最簡|約分|約成/.test(String(q?.q || ''));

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
  if (multiAnswer(String(q.q || ''))) return null;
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

// ---- 學期日期與暖身週管理 ----
function readSaveSemesterDates() {
  try {
    if (typeof localStorage === 'undefined') return { startDate: '', endDate: '' };
    const raw = localStorage.getItem('hero-save-v1');
    if (!raw) return { startDate: '', endDate: '' };
    const obj = JSON.parse(raw);
    return {
      startDate: isYmd(obj?.startDate) ? obj.startDate.trim() : '',
      endDate: isYmd(obj?.endDate) ? obj.endDate.trim() : '',
    };
  } catch {
    return { startDate: '', endDate: '' };
  }
}

export function getSemesterDates() {
  const st = getState();
  const svDates = readSaveSemesterDates();
  const startDate = isYmd(st.semester?.startDate)
    ? st.semester.startDate.trim()
    : (svDates.startDate || SEMESTER_START);
  const endDate = isYmd(st.semester?.endDate)
    ? st.semester.endDate.trim()
    : (svDates.endDate || SEMESTER_END);
  return { startDate, endDate };
}

export function setSemesterDates({ startDate, endDate } = {}) {
  const st = getState();
  if (!st.semester || typeof st.semester !== 'object') st.semester = { startDate: '', endDate: '' };
  if (startDate !== undefined) {
    st.semester.startDate = isYmd(startDate) ? startDate.trim() : '';
  }
  if (endDate !== undefined) {
    st.semester.endDate = isYmd(endDate) ? endDate.trim() : '';
  }
  saveState(st);
  return getSemesterDates();
}

export function endWarmup() {
  const st = getState();
  const { startDate } = getSemesterDates();
  if (!st.term || typeof st.term !== 'object') st.term = { warmupEndedFor: '', challengeBest: {} };
  st.term.warmupEndedFor = startDate;
  saveState(st);
  return true;
}

export function resetWarmup() {
  const st = getState();
  if (!st.term || typeof st.term !== 'object') st.term = { warmupEndedFor: '', challengeBest: {} };
  st.term.warmupEndedFor = '';
  saveState(st);
  return true;
}

export function isPrevTermDay(dayStr) {
  if (!isYmd(dayStr)) return false;
  const { startDate } = getSemesterDates();
  return dayStr < startDate;
}

// ---- 今日進度與解鎖判定（今日科目分數＝當天第一回分數；之後再做算加練，不影響今日分數） ----
export function getDaySummary(dayStr = currentDay(), subjects = null) {
  const st = getState();
  const subjIds = Array.isArray(subjects) && subjects.length
    ? subjects.map(s => s.id)
    : enabledSubjects(getState().grade);
  const dayRec = st.days[dayStr] || {};
  const termInfo = getTermMode(st.grade, dayStr);
  const formalScore = termInfo.formalScore;
  const bySubj = {};
  let doneCount = 0;
  let sumFirst = 0;

  for (const sid of subjIds) {
    const rounds = Array.isArray(dayRec[sid]) ? dayRec[sid] : [];
    const done = rounds.length > 0;
    const firstScore = done ? (formalScore ? (Number(rounds[0].score) || 0) : null) : null;
    const totalSec = rounds.reduce((acc, r) => acc + (Number(r?.elapsedSec) || 0), 0);
    bySubj[sid] = {
      done,
      count: rounds.length,
      firstScore,
      score: firstScore,
      bestScore: firstScore, // 保留相容欄位（其值固定為第一回分數；暖身週／總結週無正式分數為 null）
      totalSec,
      rounds,
    };
    if (done) {
      doneCount++;
      if (formalScore && firstScore !== null) sumFirst += firstScore;
    }
  }

  const totalSubjects = subjIds.length;
  const remainCount = totalSubjects - doneCount;
  const allDone = remainCount === 0;
  const rawTotalAvg = (allDone && formalScore) ? sumFirst / totalSubjects : null;
  const totalScore = rawTotalAvg !== null ? Math.round(rawTotalAvg * 10) / 10 : null;
  const partialAvg = (doneCount > 0 && formalScore) ? sumFirst / doneCount : null;
  const slotPass = SLOT.pass;
  const earnedSpins = allDone
    ? (formalScore ? (totalScore >= slotPass ? 2 : 1) : 1)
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
    formalScore,
    termMode: termInfo.mode,
    termInfo,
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
export function getTaughtSecs(chapter, dayStr = currentDay()) {
  if (!chapter || !Array.isArray(chapter.secs) || chapter.secs.length === 0) return null;
  const st = getState();
  const saved = st.taughtSecs[chapter.key];
  if (Array.isArray(saved)) {
    const valid = new Set(chapter.secs.map(s => s.id));
    return saved.filter(id => valid.has(id));
  }
  if (getTermMode(st.grade, dayStr).mode === 'warmup') {
    return [];
  }
  return chapter.secs.map(s => s.id);
}

export function setTaughtSec(chapter, secId, enabled, siblingChapters = null, dayStr = currentDay()) {
  if (!chapter || !Array.isArray(chapter.secs) || chapter.secs.length === 0) return [];
  const st = getState();
  const wasWarmup = getTermMode(st.grade, dayStr).mode === 'warmup';

  if (wasWarmup && enabled) {
    // 暖身週勾選第一個已教節次：其餘未設定的同科章節先設為未教，並立即結束暖身週進入平常模式
    if (Array.isArray(siblingChapters)) {
      for (const c of siblingChapters) {
        if (c.secs && c.secs.length > 0 && c.key !== chapter.key && !Array.isArray(st.taughtSecs[c.key])) {
          st.taughtSecs[c.key] = [];
        }
      }
    }
    if (!st.term || typeof st.term !== 'object') st.term = { warmupEndedFor: '', challengeBest: {} };
    st.term.warmupEndedFor = getSemesterDates().startDate;
  } else if (!enabled && Array.isArray(siblingChapters)) {
    const anySaved = siblingChapters.some(c => c.secs && c.secs.length > 0 && Array.isArray(st.taughtSecs[c.key]));
    if (!anySaved) {
      for (const c of siblingChapters) {
        if (c.secs && c.secs.length > 0 && c.key !== chapter.key) {
          st.taughtSecs[c.key] = c.secs.map(s => s.id);
        }
      }
    }
  }
  const prevList = Array.isArray(st.taughtSecs[chapter.key])
    ? st.taughtSecs[chapter.key].filter(id => chapter.secs.some(s => s.id === id))
    : (wasWarmup ? [] : chapter.secs.map(s => s.id));
  const cur = new Set(prevList);
  if (enabled) cur.add(secId);
  else cur.delete(secId);
  const ordered = chapter.secs.map(s => s.id).filter(id => cur.has(id));
  st.taughtSecs[chapter.key] = ordered;
  saveState(st);
  return ordered;
}

function isItemInTaughtSecs(item, ch, tSet) {
  if (!ch || !Array.isArray(ch.secs) || ch.secs.length === 0 || !tSet) return true;
  if (tSet.size === 0) return false;
  if (item.sec) return tSet.has(item.sec);
  // 整章綜合題／卡：僅在該章節次全部教完時納入
  return tSet.size >= ch.secs.length;
}

// ---- 目前章節與較早章節鎖定判定 ----
function curChKeyOf(subjId, grade) {
  const g = normGrade(grade);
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

export function countPlayableForChapter(data, subjId, chapter, dayStr = currentDay()) {
  const taught = getTaughtSecs(chapter, dayStr);
  const taughtSet = taught ? new Set(taught) : null;
  let total = 0;
  let avail = 0;
  for (const q of data.questions) {
    if (q.s !== subjId || q.ch !== chapter.key || !isPlayableQuestion(q)) continue;
    if (!isItemInTaughtSecs(q, chapter, taughtSet)) continue;
    total++;
    if (!isPendingCooldown(q.id, dayStr)) avail++;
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

// 同一題放在兩個章節時編號會帶 ~2，算同一題，一回只出一次
const sameQ = (id) => String(id || '').replace(/~\d+$/, '');
// 社會、自然：每回固定 2 題是非／排序（錯題複習、考後檢討的題目不動；題庫不夠時有幾題出幾題）
const ALT_TYPES = { soc: 2, sci: 2 };
const isAltType = (q) => q.t === 'tf' || q.t === 'order';
export function pickQuestions(data, subjId, chKeys, lv = 1, count = STUDY.time.defaultQ, opts = {}) {
  const res = pickQuestionsBase(data, subjId, chKeys, lv, count, opts);
  const want = Math.min(ALT_TYPES[subjId] || 0, Math.floor(res.questions.length / 2));
  if (!want || res.examPhase === 'light') return res;
  const dayStr = opts.dayStr || currentDay();
  const { qHist } = getState();
  const { questions: qs, reserve, sources, composition } = res;
  const fixed = (q) => ['wrong', 'prev_term_wrong', 'post_exam_review'].includes(sources[q.id]);
  const sel = new Set(chKeys || []);
  const srcOf = (q) => res.termMode === 'warmup' ? (q.prev || q.both || q.ch !== data.subjects.find(s => s.id === subjId)?.chapters?.[0]?.key ? 'prev_term' : 'warmup_preview')
    : res.termMode === 'summary' ? 'summary_review'
      : q.prev ? 'prev_term' : (!sel.size || sel.has(q.ch)) ? 'primary' : 'earlier';
  const bucket = (src) => (src === 'primary' || src === 'warmup_preview' ? 'primary' : 'earlier');
  const swap = (out, q) => {
    qs[qs.indexOf(out)] = q;
    reserve.splice(reserve.indexOf(q), 1);
    reserve.push(out);
    const oldSrc = sources[out.id];
    delete sources[out.id];
    sources[q.id] = srcOf(q);
    composition[bucket(oldSrc)]--;
    composition[bucket(sources[q.id])]++;
  };
  // 今天做過的排後面，再比主攻章節、多久沒做
  const rank = (q) => [qHist[q.id]?.last === dayStr ? 1 : 0, bucket(srcOf(q)) === 'primary' ? 0 : 1, weightScore(q, qHist, dayStr)];
  const best = (list) => list.map(q => ({ q, r: rank(q) })).sort((a, b) => a.r[0] - b.r[0] || a.r[1] - b.r[1] || a.r[2] - b.r[2])[0]?.q;
  for (let guard = 0; guard < 20; guard++) {
    const alts = qs.filter(isAltType);
    if (alts.length === want) break;
    if (alts.length < want) {
      const pool = reserve.filter(isAltType);
      const other = pool.filter(q => !alts.some(x => x.t === q.t));      // 盡量是非、排序各一題
      const fresh = other.filter(q => qHist[q.id]?.last !== dayStr);
      const q = best(fresh.length ? fresh : pool);
      const outs = qs.filter(x => !isAltType(x) && !fixed(x));
      if (!q || !outs.length) break;
      swap(outs.find(x => x.ch === q.ch) || outs.find(x => bucket(sources[x.id]) === bucket(srcOf(q))) || outs[0], q);
    } else {
      const out = alts.filter(x => !fixed(x)).pop();
      const q = out && (reserve.find(x => !isAltType(x) && x.ch === out.ch) || reserve.find(x => !isAltType(x)));
      if (!q) break;
      swap(out, q);
    }
  }
  return res;
}
function pickQuestionsBase(data, subjId, chKeys, lv, count, opts) {
  const st = getState();
  const dayStr = opts.dayStr || currentDay();
  const grade = opts.grade || data.grade || st.grade || 5;
  const interleave = opts.interleave !== false;
  const lvl = lv === 3 ? 3 : lv === 2 ? 2 : 1;
  const subj = data.subjects.find(s => s.id === subjId);
  const chapters = subj?.chapters || [];
  const chMap = new Map(chapters.map(c => [c.key, c]));
  const chIdxMap = new Map(chapters.map((c, idx) => [c.key, idx]));
  const termInfo = getTermMode(grade, dayStr);
  const examPlan = termInfo.mode === 'exam_review' ? getExamReviewPlan(subj, grade, dayStr) : null;

  // 建立各章節已教節次過濾器
  const taughtByCh = new Map();
  for (const ch of chapters) {
    if (ch.secs && ch.secs.length > 0) {
      taughtByCh.set(ch.key, new Set(getTaughtSecs(ch, dayStr)));
    }
  }
  const isEligibleBasic = (q) => {
    if (!q || q.s !== subjId || !isPlayableQuestion(q)) return false;
    const chObj = chMap.get(q.ch);
    const tSet = taughtByCh.get(q.ch);
    if (!isItemInTaughtSecs(q, chObj, tSet)) return false;
    if (isPendingCooldown(q.id, dayStr)) return false;
    return true;
  };
  const isEligibleNoSec = (q) => {
    if (!q || q.s !== subjId || !isPlayableQuestion(q)) return false;
    if (isPendingCooldown(q.id, dayStr)) return false;
    return true;
  };

  // ---- 暖身週：上學期複習（保留上學期題庫與錯題本，標成「上學期」）＋本學期第一章輕量預習（只出 lv1 基礎題） ----
  const hasPrev = data.questions.some(q => q.prev && q.s === subjId);
  // 沒有上學期題庫時，只能用「能力｜…」這種不分進度的單元補題，不可以抽到還沒教的課
  const isAbility = (k) => /^能力/.test(chMap.get(k)?.name || '');
  if (termInfo.mode === 'warmup') {
    const firstChKey = chapters[0]?.key || '';
    const wbLv1 = getWrongQuestions(data, subjId, { dayStr })
      .map(x => x.q)
      .filter(q => (q.lv || 1) === 1 && !isPendingCooldown(q.id, dayStr));
    const prevTermPool = data.questions.filter(
      q => isEligibleNoSec(q) && (q.lv || 1) === 1 && (hasPrev ? (q.prev || q.both) : isAbility(q.ch) && q.ch !== firstChKey)
    );
    const previewPool = data.questions.filter(
      q => isEligibleNoSec(q) && (q.lv || 1) === 1 && q.ch === firstChKey
    );
    const prevOrdered = bucketSortByLevel(prevTermPool, st.qHist, dayStr, 1).ordered;
    const previewOrdered = bucketSortByLevel(previewPool, st.qHist, dayStr, 1).ordered;

    const targetPrev = Math.ceil(count / 2);
    const targetPreview = Math.max(1, count - targetPrev);
    const picked = [];
    const usedIds = new Set();
    const sources = {};
    let writeCnt = 0;
    let prevGot = 0;
    let previewGot = 0;

    const tryWarmAdd = (q, src) => {
      if (!q || usedIds.has(sameQ(q.id))) return false;
      if (q.t === 'write' && writeCnt >= STUDY.time.maxWritePerRound) return false;
      usedIds.add(sameQ(q.id));
      picked.push(q);
      sources[q.id] = src;
      if (q.t === 'write') writeCnt++;
      if (src === 'warmup_preview') previewGot++;
      else prevGot++;
      return true;
    };

    // 先抽上學期錯題本（lv1）與上學期題庫
    for (const q of wbLv1) {
      if (prevGot >= targetPrev || picked.length >= count) break;
      tryWarmAdd(q, 'prev_term_wrong');
    }
    for (const q of prevOrdered) {
      if (prevGot >= targetPrev || picked.length >= count) break;
      tryWarmAdd(q, 'prev_term');
    }
    // 再抽本學期第一章輕量預習（只出 lv1）
    for (const q of previewOrdered) {
      if (previewGot >= targetPreview || picked.length >= count) break;
      tryWarmAdd(q, 'warmup_preview');
    }
    // 補足至 count 題
    for (const q of [...previewOrdered, ...prevOrdered, ...wbLv1]) {
      if (picked.length >= count) break;
      tryWarmAdd(q, q.ch === firstChKey && !q.prev ? 'warmup_preview' : 'prev_term');
    }

    const reserve = [];
    for (const q of [...previewOrdered, ...prevOrdered]) {
      if (usedIds.has(sameQ(q.id))) continue;
      reserve.push(q);
      usedIds.add(sameQ(q.id));
    }

    shuffleInPlace(picked);
    return {
      questions: picked,
      reserve,
      fallbackUsed: false,
      fallbackMsg: '',
      autoFillUsed: false,
      autoFillMsg: '',
      totalEligible: prevTermPool.length + previewPool.length,
      targetGot: picked.length,
      examPhase: null,
      termMode: 'warmup',
      composition: { primary: previewGot, earlier: prevGot, wrong: 0 },
      warmupMeta: { prevCount: prevGot, previewCount: previewGot, firstChKey },
      sources,
    };
  }

  // ---- 學期總結週：不出新內容，專注全學期錯題與已學最常忘題目 ----
  if (termInfo.mode === 'summary') {
    const wbList = getWrongQuestions(data, subjId, { dayStr, respectPending: true }).map(x => x.q);
    const histWrong = [];
    const histLearned = [];
    for (const q of data.questions) {
      if (!isEligibleNoSec(q)) continue;
      const h = st.qHist[q.id];
      if (!h || !h.n) continue;
      if ((h.w || 0) > 0) histWrong.push({ q, w: h.w, r: h.r || 0, n: h.n });
      else histLearned.push({ q, last: h.last || '' });
    }
    histWrong.sort((a, b) => (b.w - a.w) || ((a.r / Math.max(1, a.n)) - (b.r / Math.max(1, b.n))));
    histLearned.sort((a, b) => String(a.last).localeCompare(String(b.last)));
    const fallbackTaught = bucketSortByLevel(
      data.questions.filter(q => !q.prev && isEligibleBasic(q)),
      st.qHist,
      dayStr,
      lvl
    ).ordered;
    const fallbackAll = fallbackTaught.length > 0
      ? fallbackTaught
      : bucketSortByLevel(data.questions.filter(q => isEligibleNoSec(q)), st.qHist, dayStr, 1).ordered;

    const picked = [];
    const usedIds = new Set();
    const sources = {};
    let writeCnt = 0;
    const trySumAdd = (q, src) => {
      if (!q || usedIds.has(sameQ(q.id))) return false;
      if (q.t === 'write' && writeCnt >= STUDY.time.maxWritePerRound) return false;
      usedIds.add(sameQ(q.id));
      picked.push(q);
      sources[q.id] = src;
      if (q.t === 'write') writeCnt++;
      return true;
    };
    for (const q of wbList) {
      if (picked.length >= count) break;
      trySumAdd(q, 'wrong');
    }
    for (const item of histWrong) {
      if (picked.length >= count) break;
      trySumAdd(item.q, 'summary_review');
    }
    for (const item of histLearned) {
      if (picked.length >= count) break;
      trySumAdd(item.q, 'summary_review');
    }
    for (const q of fallbackAll) {
      if (picked.length >= count) break;
      trySumAdd(q, 'summary_review');
    }
    const reserve = [];
    for (const q of [...histWrong.map(x => x.q), ...histLearned.map(x => x.q), ...fallbackAll]) {
      if (usedIds.has(sameQ(q.id))) continue;
      reserve.push(q);
      usedIds.add(sameQ(q.id));
    }
    shuffleInPlace(picked);
    return {
      questions: picked,
      reserve,
      fallbackUsed: false,
      fallbackMsg: '',
      autoFillUsed: false,
      autoFillMsg: '',
      totalEligible: wbList.length + histWrong.length + histLearned.length,
      targetGot: picked.length,
      examPhase: null,
      termMode: 'summary',
      composition: { primary: 0, earlier: picked.length - picked.filter(q => sources[q.id] === 'wrong').length, wrong: picked.filter(q => sources[q.id] === 'wrong').length },
      sources,
    };
  }

  // ---- 段考 D-1（輕量複習：只做錯題本，不出一般題） ----
  if (examPlan && examPlan.phase === 'light') {
    const scopeSet = new Set(examPlan.scopeChapters);
    const wbList = getWrongQuestions(data, subjId, { dayStr, respectPending: true });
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
      autoFillUsed: false,
      autoFillMsg: '',
      totalEligible: wbList.length,
      targetGot: picked.length,
      examPhase: 'light',
      termMode: 'exam_review',
      composition: { primary: 0, earlier: 0, wrong: picked.length },
      sources,
    };
  }

  // 主攻章節集合
  let primaryKeys = Array.isArray(chKeys) && chKeys.length ? chKeys.filter(k => chMap.has(k)) : [];
  if (primaryKeys.length === 0) primaryKeys = [...chMap.keys()].filter(k => !isChapterLocked(subj, k, grade, dayStr));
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
  const wrongRaw = interleave ? getWrongQuestions(data, subjId, { dayStr, respectPending: true }) : [];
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

  const picked = [];
  const postPicked = [];
  const usedIds = new Set();
  const sources = {};
  const composition = { primary: 0, earlier: 0, wrong: 0 };
  let writeCount = 0;
  let targetLvGot = 0;

  const tryAddTo = (arr, q, src, compBucket = src) => {
    if (!q || usedIds.has(sameQ(q.id))) return false;
    if (q.t === 'write' && writeCount >= STUDY.time.maxWritePerRound) return false;
    usedIds.add(sameQ(q.id));
    arr.push(q);
    sources[q.id] = src;
    if (compBucket in composition) composition[compBucket]++;
    if (q.t === 'write') writeCount++;
    if ((q.lv || 1) === lvl) targetLvGot++;
    return true;
  };
  const tryAdd = (q, src, compBucket = src) => tryAddTo(picked, q, src, compBucket);

  // ---- 考後檢討（期中考隔天起 3 天，每科第一回先出該考試範圍內考前答錯過或最常忘題目，最多一回一半） ----
  const isPostExamFirstRound = termInfo.mode === 'post_exam'
    && (opts.isFirstRound !== undefined ? opts.isFirstRound : !hasCompletedRoundToday(subjId, dayStr));
  if (isPostExamFirstRound && termInfo.exam) {
    const maxPostQ = Math.floor(count / 2);
    const weak = getPostExamWeakItems(data, [], subjId, termInfo.exam, dayStr);
    for (const item of weak.questions) {
      if (postPicked.length >= maxPostQ) break;
      if (isPendingCooldown(item.q.id, dayStr)) continue;
      tryAddTo(postPicked, item.q, 'post_exam_review', 'wrong');
    }
  }

  const remainCount = Math.max(0, count - postPicked.length);
  const autoFillDetail = { used: false, addedWrong: 0, addedRecentExam: 0, addedEarlier: 0, addedPrevTerm: 0 };

  // ---- 平常模式通用補題規則：主攻章節已教題目不足一回時，依序補 錯題本 → 最近一次考試範圍 → 其他較早章節（免家長確認） ----
  const primaryShort = !examPlan && interleave && primaryAll.length < remainCount;

  if (primaryShort) {
    // 先放入全部主攻章節可用題
    for (const q of primaryOrdered) {
      if (picked.length >= remainCount) break;
      tryAdd(q, 'primary', 'primary');
    }
    // 1. 補錯題本
    for (const q of wrongPool) {
      if (picked.length >= remainCount) break;
      if (tryAdd(q, 'wrong', 'wrong')) autoFillDetail.addedWrong++;
    }
    // 2. 補最近一次考試範圍（系統自動補，免家長確認）
    if (picked.length < remainCount) {
      const lastExam = getLastPastExam(grade, dayStr);
      const lastScope = lastExam ? new Set(lastExam.exam.scope?.[subjId] || []) : new Set();
      if (lastScope.size > 0) {
        const recentExamAll = data.questions.filter(
          q => lastScope.has(q.ch) && !primarySet.has(q.ch) && isEligibleNoSec(q)
        );
        const recentSorted = bucketSortByLevel(recentExamAll, st.qHist, dayStr, lvl).ordered;
        for (const q of recentSorted) {
          if (picked.length >= remainCount) break;
          if (tryAdd(q, 'recent_exam', 'earlier')) autoFillDetail.addedRecentExam++;
        }
      }
    }
    // 3. 補其他較早章節（免家長確認）
    if (picked.length < remainCount) {
      for (const q of earlierSorted.ordered) {
        if (picked.length >= remainCount) break;
        if (tryAdd(q, 'earlier', 'earlier')) autoFillDetail.addedEarlier++;
      }
    }
    // 4. 若仍在第 1 章且尚無較早章節／考過試，從上學期複習題保底補滿
    if (picked.length < remainCount) {
      const prevFallbackAll = data.questions.filter(
        q => !primarySet.has(q.ch) && (hasPrev ? isEligibleNoSec(q) && q.prev : isEligibleBasic(q) && isAbility(q.ch))
      );
      const prevSorted = bucketSortByLevel(prevFallbackAll, st.qHist, dayStr, lvl).ordered;
      for (const q of prevSorted) {
        if (picked.length >= remainCount) break;
        if (tryAdd(q, hasPrev ? 'prev_term' : 'earlier', 'earlier')) autoFillDetail.addedPrevTerm++;
      }
    }
    const addedReview = autoFillDetail.addedWrong + autoFillDetail.addedRecentExam + autoFillDetail.addedEarlier + autoFillDetail.addedPrevTerm;
    if (addedReview > 0) autoFillDetail.used = true;
  } else {
    // 題目夠時維持原本 60/25/15（或段考 80/20、85/15）組成
    let targetWrong = 0;
    let targetEarlier = 0;
    if (interleave) {
      if (examPlan && examPlan.phase === 'segment') {
        targetWrong = Math.round(remainCount * 0.2);
        targetEarlier = 0;
      } else if (examPlan && examPlan.phase === 'mock') {
        targetWrong = Math.round(remainCount * 0.15);
        targetEarlier = 0;
      } else {
        const targetPrimary = Math.round(remainCount * 0.6);
        targetWrong = Math.round(remainCount * 0.15);
        targetEarlier = Math.max(0, remainCount - targetPrimary - targetWrong);
      }
    }

    // 1. 先抽錯題本（最多 targetWrong 題）
    let gotWrong = 0;
    for (const q of wrongPool) {
      if (gotWrong >= targetWrong || picked.length >= remainCount) break;
      if (tryAdd(q, 'wrong', 'wrong')) gotWrong++;
    }

    // 2. 抽較早章節（最多 targetEarlier 題，系統自動抽不需 PIN）
    let gotEarlier = 0;
    for (const q of earlierSorted.ordered) {
      if (gotEarlier >= targetEarlier || picked.length >= remainCount) break;
      if (tryAdd(q, 'earlier', 'earlier')) gotEarlier++;
    }

    // 3. 剩餘名額全部補主攻章節（包含不足的錯題／較早章節配額）
    for (const q of primaryOrdered) {
      if (picked.length >= remainCount) break;
      tryAdd(q, 'primary', 'primary');
    }

    // 4. 若主攻題庫本身仍不足，依序從錯題本、較早章節補滿
    for (const q of wrongPool) {
      if (picked.length >= remainCount) break;
      tryAdd(q, 'wrong', 'wrong');
    }
    for (const q of earlierSorted.ordered) {
      if (picked.length >= remainCount) break;
      tryAdd(q, 'earlier', 'earlier');
    }
  }

  // 候補題池（供「還沒教」換題使用，優先放主攻剩餘非手寫題）
  const reserve = [];
  for (const q of [...primaryOrdered, ...earlierSorted.ordered]) {
    if (usedIds.has(sameQ(q.id))) continue;
    reserve.push(q);
    usedIds.add(sameQ(q.id));
  }

  // 打亂順序（考後檢討題目放前面，其餘照平常順序打亂）
  shuffleInPlace(postPicked);
  shuffleInPlace(picked);
  const finalQuestions = [...postPicked, ...picked];

  let fallbackUsed = false;
  let fallbackMsg = '';
  const primaryTargetGot = finalQuestions.filter(q => sources[q.id] === 'primary' && (q.lv || 1) === lvl).length;
  if (lvl > 1 && targetLvGot < Math.min(count, finalQuestions.length)) {
    fallbackUsed = true;
    const label = `${STUDY.diffStars[lvl]} ${STUDY.diffName[lvl]}`;
    fallbackMsg = targetLvGot === 0
      ? `所選範圍目前沒有 ${label} 題目，已自動補入低難度題目。`
      : `所選範圍 ${label} 題目僅 ${targetLvGot} 題，已自動補入低難度題目。`;
  }

  const autoFillMsg = autoFillDetail.used ? '新章節題目還不多，今天幫你加了一些複習題' : '';

  return {
    questions: finalQuestions,
    reserve,
    fallbackUsed,
    fallbackMsg,
    autoFillUsed: autoFillDetail.used,
    autoFillMsg,
    autoFillDetail,
    totalEligible: primaryAll.length + earlierAll.length,
    targetGot: primaryTargetGot,
    examPhase: examPlan ? examPlan.phase : null,
    termMode: termInfo.mode,
    postExamCount: postPicked.length,
    composition,
    sources,
  };
}

// ---- 作答紀錄與錯題本 ----
export function recordAnswer(q, isCorrect, dayStr = currentDay(), opts = {}) {
  const st = getState();
  const ok = Boolean(isCorrect);
  const secondTryOk = Boolean(opts && opts.secondTryOk);
  const skipWrongBook = Boolean(opts && opts.skipWrongBook);
  const isWarmupPreview = Boolean(opts && opts.isWarmupPreview);
  const isChallenge = Boolean(opts && opts.isChallenge);
  const secVal = clampSec(opts && opts.sec);

  if (!isWarmupPreview && !isChallenge) {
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
  }

  // 錯題本：暖身週預習題／skipWrongBook 答錯不進錯題本；一般答錯或第二次才答對加入錯題本
  let clearedFromWrongBook = false;
  let addedToWrongBook = false;
  if (!isChallenge) {
    if (!ok || secondTryOk) {
      if (!skipWrongBook && !isWarmupPreview) {
        st.wrongBook[q.id] = {
          s: q.s,
          ch: q.ch,
          addedDay: dayStr,
          correctDays: [],
        };
        addedToWrongBook = true;
      }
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

export function countWrongBySubject(subjId, data = null) {
  if (data) return getWrongQuestions(data, subjId).length;   // 換年級或版本後，只算現在題庫裡看得到的錯題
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
// 上下學期各存一份，切換學期不會弄混日期；舊存檔只有年級一份，沒有新的就先沿用
function examKeyOf(grade, dayStr) {
  return `${normGrade(grade)}${getSemester(dayStr)}`;
}
function savedExams(grade, dayStr) {
  const st = getState(), g = normGrade(grade), sem = getSemester(dayStr);
  const own = st.exams[g + sem] || st.exams[g];
  if (own) return own;
  // 開學前就先填好的下一學期考試日期，存在前一個學期那份：開學後把日期接過來（範圍由新學期內容重新推定）
  const { startDate, endDate } = getSemesterDates();
  const early = (st.exams[g + (sem === '上' ? '下' : '上')] || []).filter(x => isYmd(x.date) && x.date >= startDate && x.date <= endDate);
  if (!early.length) return undefined;
  const list = getDefaultExams(g, sem), left = [];
  for (const x of early) { const d = list.find(y => !y.date && y.name === x.name); if (d) d.date = x.date; else left.push(x); }
  for (const x of left) { const d = list.find(y => !y.date); if (d) d.date = x.date; else list.push({ ...x, scope: {} }); }
  return list.sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
}

export function hasCustomExams(grade = getState().grade) {
  return Array.isArray(savedExams(grade || 5));
}

export function getExams(grade = getState().grade, dayStr = currentDay()) {
  const g = normGrade(grade || 5), saved = savedExams(g, dayStr);
  return Array.isArray(saved) ? normalizeExamList(saved, g) : getDefaultExams(g, getSemester(dayStr));
}

export function setExams(grade, examList) {
  const st = getState(), g = normGrade(grade || 5);
  st.exams[examKeyOf(g)] = normalizeExamList(examList, g);
  saveState(st);
  return getExams(g);
}

export function resetExamsToDefault(grade = getState().grade) {
  const st = getState(), g = normGrade(grade || 5);
  delete st.exams[g];
  st.exams[examKeyOf(g)] = getDefaultExams(g);
  st.scopeSig = '';   // 下次載入時重新推定範圍
  saveState(st);
  return getExams(g);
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
  const g = normGrade(grade || getState().grade);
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
  const list = getExams(grade, dayStr);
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
  const termInfo = getTermMode(grade, dayStr);
  const activeExam = termInfo.mode === 'exam_review' ? termInfo.activeExam : null;
  const crunch = Boolean(activeExam);
  const subj = data?.subjects?.find(s => s.id === subjId);
  const examPlan = crunch ? getExamReviewPlan(subj, grade, dayStr) : null;

  if (!Array.isArray(cards) || !cards.length) {
    return { cards: [], dueCount: 0, newCount: 0, skippedSecondRound: false, examCrunch: crunch, examPhase: examPlan?.phase || null, termMode: termInfo.mode, activeExam };
  }
  if (hasCompletedRoundToday(subjId, dayStr)) {
    return { cards: [], dueCount: 0, newCount: 0, skippedSecondRound: true, examCrunch: crunch, examPhase: examPlan?.phase || null, termMode: termInfo.mode, activeExam };
  }

  const st = getState();
  const subjCards = cards.filter(c => c && c.s === subjId);
  const examScope = activeExam ? new Set(activeExam.exam.scope?.[subjId] || []) : new Set();

  // ---- 暖身週：複習上學期背誦卡（最多 STUDY.time.warmupCards 張，不開新學期進度） ----
  if (termInfo.mode === 'warmup') {
    const firstChKey = subj?.chapters?.[0]?.key || '';
    const learned = [];
    const prevUnseen = [];
    for (const c of subjCards) {
      const rec = st.cards[c.id];
      if (rec && (rec.n || 0) > 0) learned.push({ card: c, rec });
      else if (subjCards.some(x => x.prev) ? (c.prev || c.both) : c.ch !== firstChKey && /^能力/.test(subj?.chapters?.find(x => x.key === c.ch)?.name || '')) prevUnseen.push(c);
    }
    learned.sort((a, b) => {
      const wCmp = (b.rec.w || 0) - (a.rec.w || 0);
      if (wCmp !== 0) return wCmp;
      return (a.rec.box || 0) - (b.rec.box || 0);
    });
    const picked = learned.slice(0, STUDY.time.warmupCards).map(x => x.card);
    if (picked.length < STUDY.time.warmupCards) {
      const used = new Set(picked.map(c => c.id));
      for (const c of prevUnseen) {
        if (picked.length >= STUDY.time.warmupCards) break;
        if (!used.has(c.id)) {
          picked.push(c);
          used.add(c.id);
        }
      }
    }
    return {
      cards: picked,
      dueCount: picked.length,
      newCount: 0,
      skippedSecondRound: false,
      examCrunch: false,
      examPhase: null,
      termMode: 'warmup',
      prevTermCards: true,
      activeExam: null,
    };
  }

  // ---- 學期總結週：不出新內容，只做全學期最常忘背誦卡大複習 ----
  if (termInfo.mode === 'summary') {
    const learned = [];
    for (const c of subjCards) {
      const rec = st.cards[c.id];
      if (!rec || (rec.n || 0) <= 0) continue;
      learned.push({ card: c, rec });
    }
    const forgotten = learned.filter(x => (x.rec.w || 0) > 0);
    const pool = forgotten.length > 0 ? forgotten : learned;
    pool.sort((a, b) => {
      const wCmp = (b.rec.w || 0) - (a.rec.w || 0);
      if (wCmp !== 0) return wCmp;
      return (a.rec.box || 0) - (b.rec.box || 0);
    });
    const picked = pool.slice(0, STUDY.time.summaryCards).map(x => x.card);
    return {
      cards: picked,
      dueCount: picked.length,
      newCount: 0,
      skippedSecondRound: false,
      examCrunch: false,
      examPhase: null,
      termMode: 'summary',
      activeExam: null,
    };
  }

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
      termMode: 'exam_review',
      activeExam,
    };
  }

  const maxTotal = crunch ? STUDY.cardExamCrunchMax : STUDY.time.maxCardsPerRound;
  const maxNew = crunch ? 0 : Math.min(STUDY.cardMaxNewPerRound, maxTotal);
  const todaySegSet = examPlan && examPlan.phase === 'segment' ? new Set(examPlan.todayChapters) : new Set();

  // ---- 考後檢討：第一回先出該考試範圍內考前答錯過或最常忘的卡片（最多一回的一半），其餘照平常 ----
  const postPicked = [];
  const usedCardIds = new Set();
  if (termInfo.mode === 'post_exam' && termInfo.exam) {
    const maxPostCards = Math.floor(maxTotal / 2);
    const weak = getPostExamWeakItems(data, cards, subjId, termInfo.exam, dayStr);
    for (const item of weak.cards) {
      if (postPicked.length >= maxPostCards) break;
      if (usedCardIds.has(item.card.id)) continue;
      usedCardIds.add(item.card.id);
      postPicked.push(item.card);
    }
  }

  // 1. 到期複習卡：不限目前章節／不需家長確認；段考複習期優先從當段／考試範圍出，再依最舊到期日優先
  const dueCands = [];
  for (const c of subjCards) {
    if (usedCardIds.has(c.id)) continue;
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
  const duePicked = dueCands.slice(0, Math.max(0, maxTotal - postPicked.length)).map(x => x.card);
  for (const c of duePicked) usedCardIds.add(c.id);

  // 2. 新卡：僅從「已教」範圍（章節 <= 目前章節，且符合已教節次勾選）補入；段考複習期不加新卡
  const newPicked = [];
  const slotsLeft = Math.min(maxNew, Math.max(0, maxTotal - postPicked.length - duePicked.length));
  if (slotsLeft > 0) {
    const chapters = subj?.chapters || [];
    const curIdx = subj ? getCurrentChapterIndex(subj, grade) : 0;
    const allowedChSet = new Set(chapters.slice(0, curIdx + 1).map(c => c.key));
    // 單字文法總複習跟課本並用時，新單字照順序每天補，不必等到「目前章節」
    if (chapters.some(c => c.exam > 0)) for (const c of chapters) if (c.exam === 0) allowedChSet.add(c.key);
    const chMap = new Map(chapters.map(c => [c.key, c]));
    const taughtByCh = new Map();
    for (let i = 0; i <= curIdx && i < chapters.length; i++) {
      const ch = chapters[i];
      if (ch.secs && ch.secs.length > 0) {
        taughtByCh.set(ch.key, new Set(getTaughtSecs(ch, dayStr)));
      }
    }
    for (const c of subjCards) {
      if (newPicked.length >= slotsLeft) break;
      if (usedCardIds.has(c.id) || st.cards[c.id]) continue;
      if (allowedChSet.size > 0 && !allowedChSet.has(c.ch)) continue;
      const tSet = taughtByCh.get(c.ch);
      if (!isItemInTaughtSecs(c, chMap.get(c.ch), tSet)) continue;
      usedCardIds.add(c.id);
      newPicked.push(c);
    }
  }

  return {
    cards: [...postPicked, ...duePicked, ...newPicked],
    dueCount: postPicked.length + duePicked.length,
    postExamCount: postPicked.length,
    newCount: newPicked.length,
    skippedSecondRound: false,
    examCrunch: crunch,
    examPhase: examPlan?.phase || null,
    termMode: termInfo.mode,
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
  const subjCards = Array.isArray(cards) ? cards.filter(c => c && c.s === subjId && (!c.prev || st.cards[c.id])) : [];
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

// ---- 整學期模式判定（暖身週／平常／段考複習期／考後檢討／學期總結週／學期結束） ----
function isFinalExamObj(ex, datedExams) {
  if (!ex) return false;
  const id = String(ex.id || '').toLowerCase();
  const name = String(ex.name || '');
  if (id.includes('fin') || /期末/.test(name)) return true;
  if (id.includes('mid') || /期中|第一次|第二次/.test(name)) return false;
  if (Array.isArray(datedExams) && datedExams.length >= 2 && datedExams[datedExams.length - 1].id === ex.id) {
    return true;
  }
  return false;
}

export function getLastPastExam(grade = getState().grade, dayStr = currentDay()) {
  const list = getExams(grade, dayStr).filter(ex => isYmd(ex.date));
  let best = null;
  for (const exam of list) {
    const daysAfter = daysSince(exam.date, dayStr);
    if (daysAfter < 1) continue;
    if (!best || daysAfter < best.daysAfter) {
      best = { exam, daysAfter };
    }
  }
  return best;
}

export function getTermMode(grade = getState().grade, dayStr = currentDay()) {
  const st = getState();
  const g = normGrade(grade || st.grade);
  const { startDate, endDate } = getSemesterDates();
  const datedExams = getExams(g, dayStr)
    .filter(ex => isYmd(ex.date))
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));

  // 1. 學期結束後（> 休業式／學期結束日）
  if (isYmd(endDate) && dayStr > endDate) {
    return {
      mode: 'ended',
      icon: '🏖️',
      label: '學期已結束',
      shortLabel: '學期結束',
      badgeText: '🏖️ 學期已結束',
      subtitle: '本學期圓滿完成！可隨時查看學期成績單、重玩學期挑戰賽或自由複習',
      dayNum: daysSince(endDate, dayStr),
      daysTotal: 0,
      formalScore: true,
      perSubjectBudgetSec: STUDY.time.perSubject,
      dailyBudgetSec: STUDY.time.dailyTotal,
      hardStopSec: STUDY.time.hardStop,
      targetMinText: '自由複習',
      pushTag: '',
      showReportCard: true,
      showChallenge: true,
      exam: null,
      activeExam: null,
      startDate,
      endDate,
    };
  }

  // 2. 段考複習期（期中考前 10 天／期末考前 10 天）
  const activeExam = getActiveExam(g, dayStr);
  if (activeExam) {
    const isD1 = activeExam.daysLeft <= 1;
    return {
      mode: 'exam_review',
      icon: '🔥',
      label: '段考複習期',
      shortLabel: '段考複習',
      badgeText: `🔥 ${activeExam.exam.name}倒數 ${activeExam.daysLeft} 天・段考複習期`,
      subtitle: isD1
        ? '考前輕量複習：每科 3 分鐘，只做錯題本＋最常忘背誦卡'
        : (activeExam.daysLeft <= 3 ? '全範圍交錯模擬小考（不加新背誦卡）' : '分段主攻複習＋前一天錯題（不加新背誦卡）'),
      dayNum: Math.max(1, STUDY.examDays - activeExam.daysLeft + 1),
      daysTotal: STUDY.examDays + 1,
      formalScore: true,
      perSubjectBudgetSec: isD1 ? STUDY.time.examD1PerSubject : STUDY.time.perSubject,
      dailyBudgetSec: isD1 ? STUDY.time.examD1PerSubject * 5 : STUDY.time.dailyTotal,
      hardStopSec: isD1 ? Math.round(STUDY.time.hardStop / 2) : STUDY.time.hardStop,
      targetMinText: isD1 ? '約 15 分鐘' : '30 分鐘',
      pushTag: '段考複習期',
      showReportCard: false,
      showChallenge: false,
      exam: activeExam.exam,
      activeExam,
      startDate,
      endDate,
    };
  }

  // 3. 學期總結週（期末考隔天到學期結束日）
  const finExams = datedExams.filter(ex => isFinalExamObj(ex, datedExams) && ex.date >= startDate && ex.date <= endDate);
  const finExam = finExams.length ? finExams[finExams.length - 1] : null;
  if (finExam && dayStr > finExam.date && dayStr <= endDate) {
    const dayNum = daysSince(finExam.date, dayStr);
    const totalDays = Math.max(1, daysSince(finExam.date, endDate));
    return {
      mode: 'summary',
      icon: '🎓',
      label: '學期總結週',
      shortLabel: '總結週',
      badgeText: `🎓 學期總結週 第 ${dayNum} 天`,
      subtitle: '不出新內容：全學期最常忘背誦卡大複習＋學期挑戰賽（約 10～15 分鐘）',
      dayNum,
      daysTotal: totalDays,
      formalScore: false,
      perSubjectBudgetSec: STUDY.time.summaryPerSubject,
      dailyBudgetSec: STUDY.time.summaryDailyTotal,
      hardStopSec: STUDY.time.summaryHardStop,
      targetMinText: '約 10～15 分鐘',
      pushTag: '總結週',
      showReportCard: true,
      showChallenge: true,
      exam: finExam,
      activeExam: null,
      startDate,
      endDate,
    };
  }

  // 4. 考後檢討（期中考隔天起 3 天，第 4 天回平常）
  let recentMid = null;
  for (const ex of datedExams) {
    if (isFinalExamObj(ex, datedExams)) continue;
    const diff = daysSince(ex.date, dayStr);
    if (diff >= 1 && diff <= STUDY.postExamReviewDays) {
      if (!recentMid || diff < recentMid.diff) recentMid = { exam: ex, diff };
    }
  }
  if (recentMid) {
    return {
      mode: 'post_exam',
      icon: '📝',
      label: '考後檢討',
      shortLabel: '考後檢討',
      badgeText: `📝 考後檢討 第 ${recentMid.diff}/${STUDY.postExamReviewDays} 天`,
      subtitle: `針對「${recentMid.exam.name}」考前答錯過與最常忘內容加強複習（第一回最多一半），其餘照平常`,
      dayNum: recentMid.diff,
      daysTotal: STUDY.postExamReviewDays,
      formalScore: true,
      perSubjectBudgetSec: STUDY.time.perSubject,
      dailyBudgetSec: STUDY.time.dailyTotal,
      hardStopSec: STUDY.time.hardStop,
      targetMinText: '30 分鐘',
      pushTag: '考後檢討',
      showReportCard: false,
      showChallenge: false,
      exam: recentMid.exam,
      activeExam: null,
      startDate,
      endDate,
    };
  }

  // 5. 暖身週（開學日起最多 7 天，到家長按「開始正式進度」或任一科勾第一個已教節次為止）
  const sinceStart = daysSince(startDate, dayStr);
  const warmupEnded = st.term?.warmupEndedFor === startDate;
  if (dayStr >= startDate && sinceStart >= 0 && sinceStart < STUDY.warmupMaxDays && !warmupEnded) {
    const dayNum = sinceStart + 1;
    return {
      mode: 'warmup',
      icon: '🌱',
      label: '暖身週',
      shortLabel: '暖身週',
      badgeText: `🌱 暖身週 第 ${dayNum} 天`,
      subtitle: '上學期複習＋第一章輕量預習（基礎題、答錯不扣分不進錯題本、約 15 分鐘）',
      dayNum,
      daysTotal: STUDY.warmupMaxDays,
      formalScore: false,
      perSubjectBudgetSec: STUDY.time.warmupPerSubject,
      dailyBudgetSec: STUDY.time.warmupDailyTotal,
      hardStopSec: STUDY.time.warmupHardStop,
      targetMinText: '約 15 分鐘',
      pushTag: '暖身週',
      showReportCard: false,
      showChallenge: false,
      exam: null,
      activeExam: null,
      startDate,
      endDate,
    };
  }

  // 6. 平常模式
  return {
    mode: 'normal',
    icon: '📘',
    label: '平常模式',
    shortLabel: '平常',
    badgeText: '📘 平常模式',
    subtitle: '自選主攻章節，題目不夠就自動補複習',
    dayNum: 0,
    daysTotal: 0,
    formalScore: true,
    perSubjectBudgetSec: STUDY.time.perSubject,
    dailyBudgetSec: STUDY.time.dailyTotal,
    hardStopSec: STUDY.time.hardStop,
    targetMinText: '30 分鐘',
    pushTag: '',
    showReportCard: false,
    showChallenge: false,
    exam: null,
    activeExam: null,
    startDate,
    endDate,
  };
}

// ---- 考後檢討：找出該考試範圍內「考前段考複習期答錯過或最常忘」的題目與卡片 ----
export function getPostExamWeakItems(data, cards, subjId, exam, dayStr = currentDay()) {
  const st = getState();
  const scopeSet = new Set(Array.isArray(exam?.scope?.[subjId]) ? exam.scope[subjId] : []);
  const winStart = isYmd(exam?.date) ? addDays(exam.date, -STUDY.examDays) : '';
  const winEnd = isYmd(exam?.date) ? exam.date : dayStr;
  const inWindow = (d) => Boolean(winStart && isYmd(d) && d >= winStart && d <= winEnd);

  const weakQuestions = [];
  for (const q of (data?.questions || [])) {
    if (!q || q.s !== subjId || !isPlayableQuestion(q)) continue;
    if (scopeSet.size > 0 && !scopeSet.has(q.ch)) continue;
    const h = st.qHist[q.id];
    const wb = st.wrongBook[q.id];
    const recent = Array.isArray(h?.recent) ? h.recent : [];
    const winWrongs = recent.filter(r => (!r.ok || r.secondTryOk) && inWindow(r.day)).length;
    const wbInWin = Boolean(wb && inWindow(wb.addedDay));
    const totalW = Number(h?.w) || 0;
    if (winWrongs > 0 || wbInWin || wb || totalW > 0) {
      weakQuestions.push({
        q,
        winWrongs,
        inWrongBook: Boolean(wb),
        totalW: Math.max(totalW, winWrongs, wb ? 1 : 0),
        acc: h && h.n > 0 ? (h.r || 0) / h.n : 0,
      });
    }
  }
  weakQuestions.sort((a, b) => {
    if ((b.winWrongs > 0) !== (a.winWrongs > 0)) return b.winWrongs > 0 ? 1 : -1;
    if (b.winWrongs !== a.winWrongs) return b.winWrongs - a.winWrongs;
    if (b.inWrongBook !== a.inWrongBook) return b.inWrongBook ? 1 : -1;
    if (b.totalW !== a.totalW) return b.totalW - a.totalW;
    return a.acc - b.acc;
  });

  const weakCards = [];
  for (const c of (Array.isArray(cards) ? cards : [])) {
    if (!c || c.s !== subjId) continue;
    if (scopeSet.size > 0 && !scopeSet.has(c.ch)) continue;
    const rec = st.cards[c.id];
    if (!rec) continue;
    const recent = Array.isArray(rec.recent) ? rec.recent : [];
    const winWrongs = recent.filter(r => !r.ok && inWindow(r.day)).length;
    const totalW = Number(rec.w) || 0;
    if (winWrongs > 0 || totalW > 0) {
      weakCards.push({
        card: c,
        winWrongs,
        totalW: Math.max(totalW, winWrongs),
        box: Number(rec.box) || 0,
      });
    }
  }
  weakCards.sort((a, b) => {
    if ((b.winWrongs > 0) !== (a.winWrongs > 0)) return b.winWrongs > 0 ? 1 : -1;
    if (b.winWrongs !== a.winWrongs) return b.winWrongs - a.winWrongs;
    if (b.totalW !== a.totalW) return b.totalW - a.totalW;
    return a.box - b.box;
  });

  return { questions: weakQuestions, cards: weakCards };
}

export function getPostExamWeakPoints(data, cards, exam, dayStr = currentDay(), limitPerSubj = 3) {
  const subjects = data?.subjects || [];
  const bySubject = [];
  const flatTop = [];

  for (const subj of subjects) {
    const chMap = new Map((subj.chapters || []).map(c => [c.key, c.name]));
    const weak = getPostExamWeakItems(data, cards, subj.id, exam, dayStr);
    const items = [];
    for (const wq of weak.questions) {
      if (items.length >= limitPerSubj) break;
      items.push({
        type: 'q',
        id: wq.q.id,
        s: subj.id,
        subjName: subj.name,
        ch: wq.q.ch,
        chName: chMap.get(wq.q.ch) || wq.q.ch,
        text: wq.q.q,
        wrongCount: wq.totalW,
        winWrongs: wq.winWrongs,
      });
    }
    for (const wc of weak.cards) {
      if (items.length >= limitPerSubj) break;
      items.push({
        type: 'card',
        id: wc.card.id,
        s: subj.id,
        subjName: subj.name,
        ch: wc.card.ch,
        chName: chMap.get(wc.card.ch) || wc.card.ch,
        text: `${wc.card.front} → ${wc.card.answer}`,
        wrongCount: wc.totalW,
        winWrongs: wc.winWrongs,
      });
    }
    bySubject.push({
      s: subj.id,
      subjName: subj.name,
      icon: subj.icon,
      items,
    });
    for (const it of items) flatTop.push(it);
  }

  flatTop.sort((a, b) => (b.winWrongs - a.winWrongs) || (b.wrongCount - a.wrongCount));
  return {
    examName: exam?.name || '段考',
    examDate: exam?.date || '',
    bySubject,
    top3: flatTop.slice(0, 3),
  };
}

// ---- 學期挑戰賽（全學期範圍混合 10 題，可重玩、記最高分、不影響今日分數） ----
export function pickSemesterChallengeQuestions(data, count = STUDY.challengeSize) {
  const subjects = data?.subjects || [];
  const perSubj = Math.max(1, Math.floor(count / Math.max(1, subjects.length)));
  const picked = [];
  const used = new Set();
  let writeCnt = 0;

  for (const subj of subjects) {
    const pool = (data?.questions || []).filter(q => q && !q.prev && q.s === subj.id && isPlayableQuestion(q));
    shuffleInPlace(pool);
    let got = 0;
    for (const q of pool) {
      if (got >= perSubj || picked.length >= count) break;
      if (used.has(sameQ(q.id))) continue;
      if (q.t === 'write' && writeCnt >= STUDY.time.maxWritePerRound) continue;
      used.add(sameQ(q.id));
      picked.push(q);
      if (q.t === 'write') writeCnt++;
      got++;
    }
  }
  if (picked.length < count) {
    const rest = (data?.questions || []).filter(q => q && !q.prev && isPlayableQuestion(q) && !used.has(sameQ(q.id)));
    shuffleInPlace(rest);
    for (const q of rest) {
      if (picked.length >= count) break;
      if (used.has(sameQ(q.id))) continue;
      if (q.t === 'write' && writeCnt >= STUDY.time.maxWritePerRound) continue;
      used.add(sameQ(q.id));
      picked.push(q);
      if (q.t === 'write') writeCnt++;
    }
  }
  shuffleInPlace(picked);
  return picked;
}

// 上下學期分開記；以前只有年級一份的紀錄，是這學期玩的才沿用
const challengeKey = (st, grade) => `${normGrade(grade || st.grade)}${getSemester()}`;
function challengeRec(st, grade) {
  const all = st.term?.challengeBest || {}, old = all[String(normGrade(grade || st.grade))];
  return all[challengeKey(st, grade)] || (old && String(old.lastDay || '') >= getSemesterDates().startDate ? old : null);
}
export function getChallengeBest(grade = getState().grade) {
  const st = getState();
  const rec = challengeRec(st, grade);
  if (!rec) return { bestScore: null, bestCorrect: 0, total: STUDY.challengeSize, plays: 0, lastScore: null, lastDay: '' };
  return { ...rec };
}

export function recordChallengeScore(grade = getState().grade, score = 0, correct = 0, total = STUDY.challengeSize, dayStr = currentDay()) {
  const st = getState();
  if (!st.term || typeof st.term !== 'object') st.term = { warmupEndedFor: '', challengeBest: {} };
  if (!st.term.challengeBest || typeof st.term.challengeBest !== 'object') st.term.challengeBest = {};
  const k = challengeKey(st, grade);
  const prev = challengeRec(st, grade);
  const sc = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
  const isNewBest = !prev || prev.bestScore === null || sc > prev.bestScore;
  const next = {
    bestScore: prev && prev.bestScore !== null ? Math.max(prev.bestScore, sc) : sc,
    bestCorrect: isNewBest ? Math.round((Number(correct) || 0) * 10) / 10 : (prev?.bestCorrect || 0),
    total: Number(total) || STUDY.challengeSize,
    plays: (Number(prev?.plays) || 0) + 1,
    lastScore: sc,
    lastDay: dayStr,
  };
  st.term.challengeBest[k] = next;
  saveState(st);
  return { ...next, isNewBest };
}

// ---- 學期成績單（各科掌握度、答對率走勢、背誦卡數量與熟練數、成就系統讀取） ----
export function buildSemesterReportCard(data, cards, achvList = null, dayStr = currentDay()) {
  const st = getState();
  const grade = normGrade(data?.grade || st.grade);
  const { startDate, endDate } = getSemesterDates();
  const subjects = data?.subjects || [];

  // 只算這個年級、這個學期的題目和日期
  const termIds = new Set((data?.questions || []).filter(q => !q.prev).map(q => q.id));

  // 1. 各科掌握度與背誦卡統計
  const bySubject = [];
  let totalCardsAll = 0;
  let totalCardsLearned = 0;
  let totalCardsMastered = 0;
  let totalQAns = 0;
  let totalQRight = 0;

  for (const subj of subjects) {
    let qN = 0;
    let qR = 0;
    for (const [qid, h] of Object.entries(st.qHist || {})) {
      if (!h || h.s !== subj.id || !termIds.has(qid)) continue;
      qN += Number(h.n) || 0;
      qR += Number(h.r) || 0;
    }
    const qAcc = qN > 0 ? Math.round((qR / qN) * 100) : null;
    const cs = getCardStatsBySubject(cards, subj.id, dayStr);
    const cardMasterPct = cs.learned > 0 ? Math.round((cs.mastered / cs.learned) * 100) : null;
    let mastery = 0;
    if (qAcc !== null && cardMasterPct !== null) {
      mastery = Math.round(qAcc * 0.7 + cardMasterPct * 0.3);
    } else if (qAcc !== null) {
      mastery = qAcc;
    } else if (cardMasterPct !== null) {
      mastery = cardMasterPct;
    }
    const level = (qN === 0 && cs.learned === 0)
      ? '尚未作答'
      : (mastery >= 85 ? '精通' : (mastery >= 70 ? '良好' : '加油'));
    bySubject.push({
      id: subj.id,
      name: subj.name,
      icon: subj.icon,
      qAnswered: qN,
      qAcc,
      mastery,
      level,
      cardsTotal: cs.total,
      cardsLearned: cs.learned,
      cardsMastered: cs.mastered,
    });
    totalCardsAll += cs.total;
    totalCardsLearned += cs.learned;
    totalCardsMastered += cs.mastered;
    totalQAns += qN;
    totalQRight += qR;
  }

  // 2. 答對率走勢（依有作答紀錄的日期排序，最多取最近 14 個學習日）
  const trendAll = [];
  const dayKeys = Object.keys(st.days || {}).filter(dk => isYmd(dk) && dk >= startDate && dk <= endDate).sort();
  for (const dk of dayKeys) {
    const rec = st.days[dk];
    if (!rec) continue;
    let n = 0;
    let r = 0;
    if (rec._stats && typeof rec._stats === 'object') {
      for (const sObj of Object.values(rec._stats)) {
        n += Number(sObj?.n) || 0;
        r += Number(sObj?.r) || 0;
      }
    }
    if (n === 0) {
      for (const sid of STUDY.subjectIds) {
        const rounds = Array.isArray(rec[sid]) ? rec[sid] : [];
        for (const rd of rounds) {
          n += Number(rd?.answered) || 0;
          r += Number(rd?.correct) || 0;
        }
      }
    }
    if (n > 0) {
      trendAll.push({ date: dk, acc: Math.round((r / n) * 100), answered: n });
    }
  }
  const accTrend = trendAll.slice(-14);

  // 3. 成就系統（有提供或存在就讀取，不存在就略過）
  let achievements = null;
  if (Array.isArray(achvList)) {
    const unlocked = achvList.filter(a => a && a.unlocked).map(a => ({
      id: a.id,
      icon: a.icon || '🏅',
      name: a.name || a.id,
      title: a.title || '',
      cat: a.cat || '',
    }));
    achievements = {
      unlockedCount: unlocked.length,
      totalCount: achvList.length,
      unlocked,
    };
  }

  const overallAcc = totalQAns > 0 ? Math.round((totalQRight / totalQAns) * 100) : null;
  const studyDaysCount = dayKeys.filter(dk => {
    const rec = st.days[dk];
    return rec && enabledSubjects(grade).every(sid => Array.isArray(rec[sid]) && rec[sid].length > 0);
  }).length;

  return {
    grade,
    gradeName: C.gradeName(grade),
    startDate,
    endDate,
    generatedDay: dayStr,
    studyDaysCount,
    overallAcc,
    totalQAnswered: totalQAns,
    bySubject,
    accTrend,
    cards: {
      total: totalCardsAll,
      learned: totalCardsLearned,
      mastered: totalCardsMastered,
    },
    challengeBest: getChallengeBest(grade),
    achievements,
  };
}
