// 每日學習核心引擎：出題、計分、存檔、錯題本、教學進度、待學清單（純資料邏輯，不碰 DOM）
import { today, SLOT } from '../progress.js?v=20261212f';
import { DEFAULT_EXAMS } from './data/exams.js';

export const STUDY = {
  storageKey: 'hero-study-v1',
  roundSize: 10,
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
  cardMaxPerRound: 5,      // 每科每日第一回最多出 5 張背誦卡
  cardMaxNewPerRound: 3,   // 其中新卡最多 3 張
  examDays: 10,            // 考前 10 天（含考試當天之前）進入段考複習期，背誦卡亦停加新卡
  cardExamCrunchMax: 8,    // 段考複習期背誦卡複習上限提高到 8 張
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
    days: {},         // date -> { [subjId]: [{ ts, lv, answered, correct, acc, score, untaught }], _stats?: { [subjId]: { n, r } } }
    qHist: {},        // qid -> { n, r, w, last, recent: [{ day, ok }] }
    wrongBook: {},      // qid -> { s, ch, addedDay, correctDays: [] }
    taughtSecs: {},     // chKey -> [secId, ...]
    currentChapter: {}, // `${grade}:${subjId}` -> chKey（家長指定目前章節）
    doneSummaryDay: '', // 今日 5 科完成總結已顯示的日期
    pendingLearn: [],   // [{ id, s, ch, sec, q, day, suspicious, prevCorrect }]
    cards: {},          // cardId -> { s, ch, box, next, n, r, w, last }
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

// ---- 今日進度與解鎖判定（可同步呼叫，不需等待題庫載入） ----
export function getDaySummary(dayStr = currentDay(), subjects = null) {
  const st = getState();
  const subjIds = Array.isArray(subjects) && subjects.length
    ? subjects.map(s => s.id)
    : STUDY.subjectIds;
  const dayRec = st.days[dayStr] || {};
  const bySubj = {};
  let doneCount = 0;
  let sumBest = 0;

  for (const sid of subjIds) {
    const rounds = Array.isArray(dayRec[sid]) ? dayRec[sid] : [];
    const done = rounds.length > 0;
    const bestScore = done ? Math.max(...rounds.map(r => Number(r.score) || 0)) : null;
    bySubj[sid] = { done, count: rounds.length, bestScore, rounds };
    if (done) {
      doneCount++;
      sumBest += bestScore;
    }
  }

  const totalSubjects = subjIds.length;
  const remainCount = totalSubjects - doneCount;
  const allDone = remainCount === 0;
  const rawTotalAvg = allDone ? sumBest / totalSubjects : null;
  const totalScore = rawTotalAvg !== null ? Math.round(rawTotalAvg * 10) / 10 : null;
  const partialAvg = doneCount > 0 ? sumBest / doneCount : null;
  const slotPass = SLOT.pass;
  const earnedSpins = allDone
    ? (totalScore >= slotPass ? 2 : 1)
    : 0;
  const slotQualified = earnedSpins > 0;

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
  // 預設全節次已勾選，孩子或家長可取消尚未教到的節次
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

// 目前章節：優先採家長指定的章節；否則取教學進度裡最後一個有勾選已教節次的章節；皆無則用第一章（索引 0）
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

// 孩子可自由選「目前章節」、「前一章」及之後的章節；更早的章節（idx < curIdx - 1）需家長確認
export function isEarlierChapter(subj, chKey, grade = getState().grade) {
  if (!subj || !Array.isArray(subj.chapters)) return false;
  const curIdx = getCurrentChapterIndex(subj, grade);
  const idx = subj.chapters.findIndex(c => c.key === chKey);
  if (idx < 0) return false;
  return idx < curIdx - 1;
}

// 綜合判定章節是否鎖住（需家長確認）：段考複習期內「考試範圍內」的章節全部開放，範圍外的較早章節仍鎖住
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

// ---- 題型判斷（目前僅支援 mc 與 tf；order / write / type 保留資料、出題先略過） ----
// TODO: 支援 order（排序/拼字）、write（手寫生字）、type（英文打字）題型
export function isPlayableQuestion(q) {
  if (!q) return false;
  if (q.t !== 'mc' && q.t !== 'tf') return false;
  return Array.isArray(q.o) && q.o.length >= 2;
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

// ---- 出題（仿 pickWeighted：避開最近寫過，優先抽指定難度，不足自動往低難度補並提示） ----
function weightScore(q, qHist, dayStr) {
  const r = qHist[q.id];
  if (!r || !r.n) return Math.random() * 0.3;
  const ago = daysSince(r.last, dayStr);
  const recent = ago <= 1 ? 2.0 : ago <= 3 ? 1.2 : ago <= 7 ? 0.6 : 0;
  return 0.4 + recent + (r.r / r.n) * 0.5 + Math.random() * 0.5 + Math.min(r.n, 6) * 0.03;
}

export function pickQuestions(data, subjId, chKeys, lv = 1, count = STUDY.roundSize) {
  const st = getState();
  const dayStr = currentDay();
  const lvl = lv === 3 ? 3 : lv === 2 ? 2 : 1;
  const subj = data.subjects.find(s => s.id === subjId);
  const chMap = new Map((subj?.chapters || []).map(c => [c.key, c]));
  const keySet = new Set(chKeys && chKeys.length ? chKeys : [...chMap.keys()]);

  const taughtByCh = new Map();
  for (const ck of keySet) {
    const ch = chMap.get(ck);
    if (ch && ch.secs && ch.secs.length > 0) {
      taughtByCh.set(ck, new Set(getTaughtSecs(ch)));
    }
  }

  // 篩出範圍內、已教節次、非 3 天待學冷卻、且為 mc/tf 的題目
  const eligible = data.questions.filter(q => {
    if (q.s !== subjId || !keySet.has(q.ch)) return false;
    if (!isPlayableQuestion(q)) return false;
    const tSet = taughtByCh.get(q.ch);
    if (tSet && q.sec && !tSet.has(q.sec)) return false;
    if (isPendingCooldown(q.id, dayStr)) return false;
    return true;
  });

  // 依題目 lv（1/2/3）分桶，各桶內用 pickWeighted 排序（未寫過優先、最近寫過靠後）
  const buckets = { 1: [], 2: [], 3: [] };
  for (const q of eligible) {
    const qlv = q.lv === 3 ? 3 : q.lv === 2 ? 2 : 1;
    buckets[qlv].push({ q, w: weightScore(q, st.qHist, dayStr) });
  }
  for (const k of [1, 2, 3]) {
    buckets[k].sort((a, b) => a.w - b.w);
  }

  const picked = [];
  const reserve = [];
  const usedIds = new Set();
  const takeFromTier = (tier) => {
    for (const item of buckets[tier]) {
      if (usedIds.has(item.q.id)) continue;
      if (picked.length < count) {
        picked.push(item.q);
        usedIds.add(item.q.id);
      } else {
        reserve.push(item.q);
        usedIds.add(item.q.id);
      }
    }
  };

  // 先取指定難度，不夠就往低難度補（lvl -> lvl-1 -> ... -> 1）
  takeFromTier(lvl);
  const targetGot = picked.length;
  for (let t = lvl - 1; t >= 1; t--) {
    takeFromTier(t);
  }

  let fallbackUsed = false;
  let fallbackMsg = '';
  if (lvl > 1 && targetGot < Math.min(count, picked.length)) {
    fallbackUsed = true;
    const label = `${STUDY.diffStars[lvl]} ${STUDY.diffName[lvl]}`;
    fallbackMsg = targetGot === 0
      ? `所選範圍目前沒有 ${label} 題目，已自動補入低難度題目。`
      : `所選範圍 ${label} 題目僅 ${targetGot} 題，已自動補入低難度題目。`;
  }

  return {
    questions: picked,
    reserve,
    fallbackUsed,
    fallbackMsg,
    totalEligible: eligible.length,
    targetGot,
  };
}

// ---- 作答紀錄與錯題本 ----
export function recordAnswer(q, isCorrect, dayStr = currentDay()) {
  const st = getState();
  const ok = Boolean(isCorrect);
  const h = st.qHist[q.id] || (st.qHist[q.id] = { n: 0, r: 0, w: 0, last: '', recent: [] });
  h.n++;
  if (ok) h.r++;
  else h.w++;
  h.last = dayStr;
  if (!Array.isArray(h.recent)) h.recent = [];
  h.recent.push({ day: dayStr, ok });
  if (h.recent.length > 10) h.recent = h.recent.slice(-10);

  // 記錄每日各科作答統計（供近 7 天答對率使用）
  const d = st.days[dayStr] || (st.days[dayStr] = {});
  const ds = d._stats || (d._stats = {});
  const ss = ds[q.s] || (ds[q.s] = { n: 0, r: 0 });
  ss.n++;
  if (ok) ss.r++;

  // 錯題本：答錯加入（重設答對天數）；在錯題本裡答對不同天 2 次才移出
  let clearedFromWrongBook = false;
  let addedToWrongBook = false;
  if (!ok) {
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

export function recordRound(subjId, { lv, answered, correct, qAnswered, qCorrect, cardTotal = 0, cardCorrect = 0, untaught = 0 }, dayStr = currentDay()) {
  const st = getState();
  const sc = calcRoundScore(correct, answered, lv);
  const d = st.days[dayStr] || (st.days[dayStr] = {});
  if (!Array.isArray(d[subjId])) d[subjId] = [];
  const entry = {
    ts: Date.now(),
    lv,
    answered,
    correct,
    qAnswered: qAnswered !== undefined ? qAnswered : Math.max(0, answered - cardTotal),
    qCorrect: qCorrect !== undefined ? qCorrect : Math.max(0, correct - cardCorrect),
    cardTotal,
    cardCorrect,
    acc: sc.acc,
    score: sc.score,
    untaught,
  };
  d[subjId].push(entry);
  saveState(st);
  return { entry, calc: sc, summary: getDaySummary(dayStr) };
}

export function getWrongQuestions(data, subjId) {
  const st = getState();
  const qMap = new Map(data.questions.map(q => [q.id, q]));
  const out = [];
  for (const [qid, meta] of Object.entries(st.wrongBook)) {
    if (meta.s !== subjId) continue;
    const q = qMap.get(qid);
    if (!q || !isPlayableQuestion(q)) continue;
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
  return { n, r, acc: n > 0 ? Math.round((r / n) * 100) : null };
}

export function recommendDiff(subjId, dayStr = currentDay()) {
  const { n, r } = get7DayStats(subjId, dayStr);
  if (n < 15) return 1;
  const rate = r / n;
  return rate >= 0.85 ? 3 : rate >= 0.7 ? 2 : 1;
}

// ---- 段考設定與考前複習期（考前 STUDY.examDays 天內，含考試當天之前） ----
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

// 取得距離今天最近的未來考試（含考試當天；已過期不計）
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

// 考前 STUDY.examDays 天（0 <= daysLeft <= STUDY.examDays）進入「段考複習期」；考試當天之後（daysLeft < 0）自動恢復一般模式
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

// ---- 背誦卡間隔複習（Leitner Box 0~6：[0,1,2,4,7,15,30] 天） ----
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
  if (!Array.isArray(cards) || !cards.length) {
    return { cards: [], dueCount: 0, newCount: 0, skippedSecondRound: false, examCrunch: crunch, activeExam };
  }
  if (hasCompletedRoundToday(subjId, dayStr)) {
    return { cards: [], dueCount: 0, newCount: 0, skippedSecondRound: true, examCrunch: crunch, activeExam };
  }

  const st = getState();
  const maxTotal = crunch ? STUDY.cardExamCrunchMax : STUDY.cardMaxPerRound;
  const maxNew = crunch ? 0 : STUDY.cardMaxNewPerRound;
  const examScope = activeExam ? new Set(activeExam.exam.scope?.[subjId] || []) : new Set();
  const subjCards = cards.filter(c => c && c.s === subjId);

  // 1. 到期複習卡：不限目前章節／不需家長確認；段考複習期優先從考試範圍出，再依最舊到期日優先
  const dueCands = [];
  for (const c of subjCards) {
    const rec = st.cards[c.id];
    if (!rec || !rec.next) continue;
    if (rec.next <= dayStr) {
      dueCands.push({ card: c, rec });
    }
  }
  dueCands.sort((a, b) => {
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

  // 2. 新卡：僅從「已教」範圍（章節 <= 目前章節，且符合已教節次勾選）補入；段考複習期（考前 STUDY.examDays 天內）不加新卡
  const newPicked = [];
  const slotsLeft = Math.min(maxNew, maxTotal - duePicked.length);
  if (slotsLeft > 0) {
    const subj = data?.subjects?.find(s => s.id === subjId);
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
      if (st.cards[c.id]) continue; // 已經學過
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
    activeExam,
  };
}

export function recordCardAnswer(card, isCorrect, dayStr = currentDay()) {
  const st = getState();
  const ok = Boolean(isCorrect);
  const prev = st.cards[card.id] || { s: card.s, ch: card.ch, box: 0, next: '', n: 0, r: 0, w: 0, last: '' };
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
