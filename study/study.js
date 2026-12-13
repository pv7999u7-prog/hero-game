// 每日學習 UI 與流程控制（時間預算、交錯練習、第二次機會、數字輸入／排序／英文打字／手寫生字、段考分段、家長統計）
import * as E from './engine.js';
import * as Push from './push.js';
import { SLOT, reviewInfo, spinsLeft } from '../progress.js?v=20261212f';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const HW_TOP = 10;
const HW_TIMEOUT = 7000;
const HW_URL = 'https://inputtools.google.com/request?ime=handwriting&app=mobilesearch&cs=1&oe=UTF-8';

let hooks = {
  getSave: () => null,
  onStudyComplete: () => {},
  onUnlockChange: () => {},
  verifyParentPin: () => ({ ok: false, msg: '無法驗證家長密碼' }),
  hasParentPin: () => false,
  goCamp: () => {},
  goTitle: () => {},
  openParent: () => {},
  toast: null,
};

let screenEl = null;
let curData = null;             // 目前年級題庫
let curCards = null;            // 目前年級背誦卡
let view = 'home';              // 'grade' | 'home' | 'subject' | 'quiz' | 'result' | 'done'
let curSubjId = null;
let selectedChKeys = new Set();
let selectedLv = 1;
let roundEarlierApproved = false; // 較早章節家長確認（僅對這一回有效）
let pinModal = null;            // { chKey, chName, curChName, errMsg }
let quiz = null;                // 進行中回合狀態
let lastResult = null;
let parentSubjFilter = '';      // 家長教學進度頁選擇的科目
let parentExpandedExamIdx = -1; // 家長段考設定目前展開範圍的考試索引
let parentExamScopeSubj = 'chi'; // 家長段考範圍編輯目前選的科目
let quizTimerId = null;         // 建議時間進度條計時器（僅更新細條寬度，不顯示倒數）

function stopQuizTimer() {
  if (quizTimerId !== null) {
    clearInterval(quizTimerId);
    quizTimerId = null;
  }
}

function updateQuizTimeBar() {
  if (!quiz || view !== 'quiz') return;
  const fill = document.getElementById('st-time-fill');
  if (!fill) return;
  const elapsedSec = Math.max(0, (Date.now() - quiz.startedAt) / 1000);
  const budget = quiz.budgetSec || E.STUDY.time.perSubject;
  const pct = Math.min(100, Math.round((elapsedSec / budget) * 100));
  fill.style.width = `${pct}%`;
  fill.classList.toggle('over', elapsedSec >= budget);
}

function startQuizTimer() {
  stopQuizTimer();
  updateQuizTimeBar();
  quizTimerId = setInterval(updateQuizTimeBar, 1000);
}

function fmtPts(n) {
  const r = Math.round((Number(n) || 0) * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

function fmtDuration(sec) {
  if (sec === null || sec === undefined || Number.isNaN(sec)) return '--';
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s} 秒`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r > 0 ? `${m} 分 ${r} 秒` : `${m} 分鐘`;
}

function showNoticeToast(msg) {
  const prev = document.querySelector('.st-toast');
  if (prev) prev.remove();
  const el = document.createElement('div');
  el.className = 'st-toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

function speakEn(text) {
  if (!text || typeof window === 'undefined' || !window.speechSynthesis) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = 0.92;
    window.speechSynthesis.speak(u);
  } catch { /* ignore */ }
}

function containsSpelling(text, word) {
  const w = String(word || '').trim().toLowerCase();
  if (!w) return false;
  return String(text || '').toLowerCase().includes(w);
}

function getCardTtsInfo(card) {
  if (!card || card.s !== 'eng') {
    return { preListenText: '', postAnswerText: '' };
  }
  const listenText = String(card.listen || '').trim();
  const preListenText = (listenText && !containsSpelling(card.front, listenText)) ? listenText : '';
  const postAnswerText = card.kind === 'vocab'
    ? String(card.answer || '').trim()
    : (listenText || (/[a-zA-Z]/.test(String(card.answer || '')) ? String(card.answer).trim() : ''));
  return { preListenText, postAnswerText };
}

function getQuestionTtsInfo(q) {
  if (!q) return { preListenText: '', postAnswerText: '' };
  const listenText = String(q.listen || '').trim();
  const preListenText = (listenText && !containsSpelling(q.q, listenText)) ? listenText : '';
  const postAnswerText = String(q.listen || q.word || '').trim();
  return { preListenText, postAnswerText };
}

function formatExamBanner(activeExam, examPlan = null) {
  if (!activeExam) return '';
  const name = activeExam.exam?.name || '段考';
  const d = activeExam.daysLeft;
  const base = d > 0
    ? `📅 ${name}倒數 ${d} 天・考前複習中`
    : `📅 ${name}倒數 0 天（今天考試）・考前複習中`;
  if (examPlan && examPlan.shortLabel) {
    return `${base}（${examPlan.shortLabel}）`;
  }
  if (d <= 1) return `${base}（輕量複習：每科 3 分鐘）`;
  if (d <= 3) return `${base}（全範圍交錯模擬小考）`;
  return `${base}（分段主攻＋前一天錯題）`;
}

function ensureScreen() {
  if (screenEl) return screenEl;
  screenEl = document.getElementById('study-screen');
  if (!screenEl) {
    screenEl = document.createElement('div');
    screenEl.id = 'study-screen';
    screenEl.className = 'hidden';
    document.body.appendChild(screenEl);
  }
  return screenEl;
}

export function initStudy(h = {}) {
  hooks = { ...hooks, ...h };
  E.loadState();
  ensureScreen();
  window.__study = {
    engine: E,
    push: Push,
    open: openStudy,
    close: closeStudy,
    getState: () => E.getState(),
    getData: () => curData,
    getCards: () => curCards,
    getQuiz: () => quiz,
    getView: () => view,
    prepareQuestion: (q, lv = 1, source = 'primary') => prepareDisplayQuestion(q, lv, source),
    render: () => render(),
  };
  Push.flushReportQueue().catch(() => {});
}

export function isLocked() {
  return E.isStudyLocked();
}

export function isTodayDone() {
  return E.isTodayDone();
}

export function needsGrade() {
  return E.needsGrade();
}

export function getTodayReviewScore() {
  const sum = E.getDaySummary(undefined, curData?.subjects);
  if (!sum.allDone || sum.totalScore === null) return null;
  return Math.floor(sum.totalScore);
}

function getSlotStatus(sum) {
  const sv = hooks.getSave();
  const rev = sv ? reviewInfo(sv) : null;
  const left = sv ? spinsLeft(sv) : sum.earnedSpins;
  const totalSpins = rev ? Math.max(rev.spins, sum.earnedSpins) : sum.earnedSpins;
  const used = rev ? rev.used : 0;
  return { sv, rev, left, totalSpins, used };
}

export async function openStudy(opts = {}) {
  stopQuizTimer();
  const el = ensureScreen();
  const st = E.getState();
  el.classList.remove('hidden');
  Push.flushReportQueue().catch(() => {});

  if (!st.grade || opts.forceGrade) {
    view = 'grade';
    render();
    return;
  }

  await ensureCurData(st.grade);
  if (opts.subjId) {
    openSubjectView(opts.subjId);
  } else {
    view = 'home';
    render();
  }
}

export function closeStudy() {
  stopQuizTimer();
  roundEarlierApproved = false;
  pinModal = null;
  const el = ensureScreen();
  el.classList.add('hidden');
  hooks.onUnlockChange();
}

async function ensureCurData(grade) {
  if (curData && curData.grade === grade && Array.isArray(curCards)) return curData;
  const el = ensureScreen();
  el.innerHTML = `<div class="st-wrap"><div class="st-card" style="text-align:center;margin-top:20vh;font-size:20px;font-weight:800">📚 載入${grade === 7 ? '國一' : '小五'}題庫與背誦卡中…</div></div>`;
  const [data, cards] = await Promise.all([E.loadGradeData(grade), E.loadGradeCards(grade)]);
  curData = data;
  curCards = cards;
  return curData;
}

function openSubjectView(subjId) {
  stopQuizTimer();
  curSubjId = subjId;
  roundEarlierApproved = false;
  pinModal = null;
  const subj = curData.subjects.find(s => s.id === subjId);
  const curIdx = E.getCurrentChapterIndex(subj, curData.grade);
  const examPlan = E.getExamReviewPlan(subj, curData.grade);

  if (examPlan && examPlan.phase === 'segment' && examPlan.todayChapters.length > 0) {
    selectedChKeys = new Set(examPlan.todayChapters);
  } else if (examPlan && examPlan.phase === 'mock' && examPlan.scopeChapters.length > 0) {
    selectedChKeys = new Set(examPlan.scopeChapters);
  } else if (examPlan && examPlan.scopeChapters.length > 0) {
    selectedChKeys = new Set(examPlan.scopeChapters);
  } else {
    selectedChKeys = new Set(
      (subj?.chapters || [])
        .filter((c, idx) => idx >= curIdx - 1 || !E.isChapterLocked(subj, c.key, curData.grade))
        .map(c => c.key)
    );
  }
  selectedLv = E.recommendDiff(subjId);
  view = 'subject';
  render();
}

function shuffleArr(arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function shuffleWithCorrect(options, correctIdx) {
  const pairs = options.map((txt, i) => ({ txt, ok: i === correctIdx }));
  for (let i = pairs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
  }
  return {
    opts: pairs.map(p => p.txt),
    correctIdx: pairs.findIndex(p => p.ok),
  };
}

function prepareDisplayQuestion(q, roundLv = 1, source = 'primary') {
  if (!q) return null;
  // 1. 手寫生字（國語／國文）
  if (q.t === 'write') {
    return {
      isCard: false,
      mode: 'write',
      q,
      source,
      opts: [],
      correctIdx: -1,
      answerText: String(q.w || '').trim(),
    };
  }
  // 2. 英文打字
  if (q.t === 'type') {
    return {
      isCard: false,
      mode: 'type',
      q,
      source,
      opts: [],
      correctIdx: -1,
      answerText: String(q.w || q.word || '').trim(),
    };
  }
  // 3. 排序題（含 extra 干擾卡片）
  if (q.t === 'order') {
    const rawPool = [...(q.o || []), ...(Array.isArray(q.extra) ? q.extra : [])];
    const pool = shuffleArr(rawPool.map((text, idx) => ({ id: idx, text })));
    const joiner = q.join === '' ? '' : (q.join === ' ' ? ' ' : ' → ');
    return {
      isCard: false,
      mode: 'order',
      q,
      source,
      opts: (q.o || []).slice(),
      pool,
      correctIdx: -1,
      answerText: q.full ? `${q.full}（${(q.o || []).join(' ')}）` : (q.o || []).join(joiner),
    };
  }
  // 4. 數學數字輸入：顯式 t:'num' 或有 ans 欄位且無選項，或 ★★ 以上（roundLv >= 2）答案為數字／分數／小數的數學題
  const explicitNum = q.t === 'num' || (q.ans !== undefined && q.ans !== null && (!Array.isArray(q.o) || q.o.length === 0));
  if (explicitNum || (q.s === 'mat' && roundLv >= 2)) {
    const numInfo = E.extractMathNumericInfo(q);
    if (numInfo) {
      return {
        isCard: false,
        mode: 'num',
        q,
        source,
        numInfo,
        opts: [],
        correctIdx: -1,
        answerText: numInfo.answerText,
      };
    }
  }
  // 5. 是非題
  if (q.t === 'tf') {
    return {
      isCard: false,
      mode: 'tf',
      q,
      source,
      opts: q.o.slice(),
      correctIdx: q.a,
      answerText: q.o[q.a],
    };
  }
  // 6. 一般選擇題
  const sh = shuffleWithCorrect(q.o, q.a);
  return {
    isCard: false,
    mode: 'mc',
    q,
    source,
    opts: sh.opts,
    correctIdx: sh.correctIdx,
    answerText: sh.opts[sh.correctIdx],
  };
}

function prepareDisplayCard(card) {
  const st = E.getState();
  const rec = st.cards[card.id];
  const box = rec ? (Number(rec.box) || 0) : 0;
  const isNew = !rec;
  const mode = E.isCardTypingMode(card) ? 'type' : 'mc';
  const rawOpts = Array.isArray(card.options) && card.options.length ? card.options.slice() : [card.answer];
  const ansIdx = rawOpts.indexOf(card.answer);
  const sh = shuffleWithCorrect(rawOpts, ansIdx >= 0 ? ansIdx : 0);
  return {
    isCard: true,
    card,
    box,
    isNew,
    mode,
    opts: sh.opts,
    correctIdx: sh.correctIdx,
    answerText: card.answer,
  };
}

function normSpell(s) {
  return String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function resetItemTransientState() {
  if (!quiz) return;
  quiz.pickedIdx = null;
  quiz.answeredNow = false;
  quiz.attempt = 0;
  quiz.wrongOpts = [];
  quiz.retryMsg = '';
  quiz.lastOutcome = null;
  quiz.lastCredit = 0;
  quiz.typedInput = '';
  quiz.lastTypeOk = false;
  quiz.numInput = '';
  quiz.orderSlots = [];
  quiz.orderSlotResults = null;
  quiz.hw = null;
  quiz.hwSnapshots = [];
  quiz.hwGuess = '';
  quiz.lastCardRes = null;
  quiz.itemStartedAt = Date.now();
}

function startQuiz({ review = false } = {}) {
  const subj = curData.subjects.find(s => s.id === curSubjId);
  if (!subj) return;

  if (review) {
    const wList = E.getWrongQuestions(curData, curSubjId);
    if (!wList.length) {
      showNoticeToast('這一科目前沒有待複習的錯題！');
      return;
    }
    const items = wList.slice(0, E.STUDY.time.defaultQ).map(x => prepareDisplayQuestion(x.q, x.q.lv || 1, 'wrong'));
    quiz = {
      review: true,
      subjId: curSubjId,
      subjName: subj.name,
      subjIcon: subj.icon,
      lv: 1,
      budgetSec: E.STUDY.time.perSubject,
      hardStopSec: E.STUDY.time.hardStop,
      startedAt: Date.now(),
      itemStartedAt: Date.now(),
      cardSec: 0,
      qSec: 0,
      stoppedByTime: false,
      examPhase: null,
      selectedChKeys: [],
      initialQCount: items.length,
      items,
      reserve: [],
      idx: 0,
      cardTotal: 0,
      cardAnswered: 0,
      cardCorrect: 0,
      qAnswered: 0,
      qCorrect: 0,
      answered: 0,
      correct: 0,
      untaughtUsed: 0,
      wrongList: [],
      clearedCount: 0,
      fallbackMsg: '',
      composition: { primary: 0, earlier: 0, wrong: items.length },
    };
  } else {
    const examPlan = E.getExamReviewPlan(subj, curData.grade);
    const isD1Light = Boolean(examPlan && examPlan.phase === 'light');
    if (!isD1Light) {
      const lockedKey = [...selectedChKeys].find(k => E.isChapterLocked(subj, k, curData.grade));
      if (lockedKey && !roundEarlierApproved) {
        const ch = subj.chapters.find(c => c.key === lockedKey);
        const curCh = subj.chapters[E.getCurrentChapterIndex(subj, curData.grade)];
        pinModal = {
          chKey: lockedKey,
          chName: ch ? ch.name : lockedKey,
          curChName: curCh ? curCh.name : '',
          errMsg: '',
        };
        render();
        return;
      }
    }

    const budgetSec = isD1Light ? E.STUDY.time.examD1PerSubject : E.STUDY.time.perSubject;
    const cardPick = E.pickCardsForRound(curCards, curData, curSubjId, curData.grade);
    const cardItems = cardPick.cards.map(prepareDisplayCard);
    const estCardSec = cardItems.length * 22;
    const initQCount = isD1Light
      ? E.calcQuestionCount(curSubjId, estCardSec, { budgetSec, minQ: 1, maxQ: E.STUDY.time.examD1MaxQ, defaultQ: E.STUDY.time.examD1MaxQ })
      : E.calcQuestionCount(curSubjId, cardItems.length === 0 ? 0 : estCardSec, { budgetSec });

    const selChs = [...selectedChKeys];
    const picked = E.pickQuestions(curData, curSubjId, selChs, selectedLv, initQCount, { grade: curData.grade });

    if (isD1Light) {
      if (cardItems.length === 0 && picked.questions.length === 0) {
        // D-1 沒有錯題也沒有已學卡片：直接完成本科輕量複習，不卡住孩子
        const shouldShowDone = !E.isDoneSummaryShown();
        const rec = E.recordRound(curSubjId, {
          lv: selectedLv,
          answered: 1,
          correct: 1,
          qAnswered: 0,
          qCorrect: 0,
          cardTotal: 0,
          cardCorrect: 0,
          elapsedSec: 5,
        });
        if (rec.summary.allDone && rec.summary.totalScore !== null) {
          hooks.onStudyComplete(Math.floor(rec.summary.totalScore));
        }
        Push.maybeReportStudyCompletion(E.getState(), curData, curCards, E.currentDay()).catch(() => {});
        lastResult = {
          review: false,
          isPractice: rec.isPractice,
          subjId: curSubjId,
          subjName: subj.name,
          subjIcon: subj.icon,
          lv: selectedLv,
          answered: 0,
          correct: 0,
          cardTotal: 0,
          cardCorrect: 0,
          qAnswered: 0,
          qCorrect: 0,
          untaught: 0,
          elapsedSec: 5,
          stoppedByTime: false,
          lightEmpty: true,
          calc: rec.calc,
          wrongList: [],
          summary: rec.summary,
          justFinishedAll: shouldShowDone && rec.summary.allDone,
        };
        hooks.onUnlockChange();
        view = 'result';
        render();
        return;
      }
    } else if (!picked.questions.length) {
      showNoticeToast('目前選擇的範圍沒有可用題目，請勾選更多章節或節次！');
      return;
    }

    const qItems = picked.questions.map(q => prepareDisplayQuestion(q, selectedLv, picked.sources?.[q.id] || 'primary'));

    // 家長確認只對這一回有效，開始本回做題即消耗
    roundEarlierApproved = false;
    pinModal = null;
    quiz = {
      review: false,
      subjId: curSubjId,
      subjName: subj.name,
      subjIcon: subj.icon,
      lv: selectedLv,
      budgetSec,
      hardStopSec: E.STUDY.time.hardStop,
      startedAt: Date.now(),
      itemStartedAt: Date.now(),
      cardSec: 0,
      qSec: 0,
      stoppedByTime: false,
      examPhase: examPlan ? examPlan.phase : null,
      selectedChKeys: selChs,
      initialQCount: qItems.length,
      items: [...cardItems, ...qItems],
      reserve: picked.reserve.slice(),
      idx: 0,
      cardTotal: cardItems.length,
      cardAnswered: 0,
      cardCorrect: 0,
      qAnswered: 0,
      qCorrect: 0,
      answered: 0,
      correct: 0,
      untaughtUsed: 0,
      wrongList: [],
      clearedCount: 0,
      fallbackMsg: picked.fallbackMsg,
      composition: picked.composition || { primary: qItems.length, earlier: 0, wrong: 0 },
    };
  }

  resetItemTransientState();
  view = 'quiz';
  render();
  startQuizTimer();
}

function currentElapsedSec() {
  if (!quiz) return 0;
  return Math.max(0, Math.round((Date.now() - quiz.startedAt) / 1000));
}

function currentItemSec() {
  if (!quiz) return 1;
  return Math.max(1, Math.round((Date.now() - quiz.itemStartedAt) / 1000));
}

function adjustQuestionsAfterCards() {
  if (!quiz || quiz.review || quiz.cardTotal <= 0) return;
  const isD1Light = quiz.examPhase === 'light';
  const targetN = isD1Light
    ? E.calcQuestionCount(quiz.subjId, quiz.cardSec, { budgetSec: quiz.budgetSec, minQ: 1, maxQ: E.STUDY.time.examD1MaxQ, defaultQ: E.STUDY.time.examD1MaxQ })
    : E.calcQuestionCount(quiz.subjId, quiz.cardSec, { budgetSec: quiz.budgetSec });
  if (targetN === quiz.initialQCount) return;

  const picked = E.pickQuestions(curData, quiz.subjId, quiz.selectedChKeys, quiz.lv, targetN, { grade: curData.grade });
  if (!picked.questions.length && !isD1Light) return;
  const cardHead = quiz.items.slice(0, quiz.cardTotal);
  const newQItems = picked.questions.map(q => prepareDisplayQuestion(q, quiz.lv, picked.sources?.[q.id] || 'primary'));
  quiz.items = [...cardHead, ...newQItems];
  quiz.reserve = picked.reserve.slice();
  quiz.initialQCount = newQItems.length;
  quiz.fallbackMsg = picked.fallbackMsg;
  quiz.composition = picked.composition || quiz.composition;
}

function checkHardTimeStop() {
  if (!quiz || quiz.review) return false;
  if (currentElapsedSec() >= (quiz.hardStopSec || E.STUDY.time.hardStop)) {
    quiz.stoppedByTime = true;
    return true;
  }
  return false;
}

function finalizeCardAnswer(cur, ok, chosenText) {
  const itemSec = currentItemSec();
  quiz.cardSec += itemSec;
  quiz.answeredNow = true;
  quiz.answered++;
  quiz.cardAnswered++;
  quiz.lastCredit = ok ? 1 : 0;
  quiz.lastOutcome = ok ? 'ok' : 'wrong';
  if (ok) {
    quiz.correct++;
    quiz.cardCorrect++;
  } else {
    quiz.wrongList.push({
      isCard: true,
      card: cur.card,
      chosen: chosenText,
      correct: cur.card.answer,
    });
  }
  quiz.lastCardRes = E.recordCardAnswer(cur.card, ok, undefined, { sec: itemSec });
  if (quiz.cardAnswered === quiz.cardTotal) {
    adjustQuestionsAfterCards();
  }
  checkHardTimeStop();
  const postTts = getCardTtsInfo(cur.card).postAnswerText;
  if (postTts) speakEn(postTts);
  render();
}

function finalizeQuestionAnswer(cur, outcome, chosenText) {
  // outcome: 'ok' (1分) | 'retry_ok' (0.5分、進錯題本) | 'self_ok' (0.5分、離線自對) | 'wrong' (0分、進錯題本)
  const itemSec = currentItemSec();
  quiz.qSec += itemSec;
  quiz.answeredNow = true;
  quiz.lastOutcome = outcome;
  const credit = outcome === 'ok' ? 1 : (outcome === 'retry_ok' || outcome === 'self_ok' ? 0.5 : 0);
  quiz.lastCredit = credit;
  quiz.answered++;
  quiz.qAnswered++;
  quiz.correct = Math.round((quiz.correct + credit) * 10) / 10;
  quiz.qCorrect = Math.round((quiz.qCorrect + credit) * 10) / 10;

  if (outcome === 'wrong' || outcome === 'retry_ok') {
    quiz.wrongList.push({
      isCard: false,
      q: cur.q,
      chosen: chosenText,
      correct: cur.answerText,
      secondTryOk: outcome === 'retry_ok',
    });
  }

  const res = E.recordAnswer(
    cur.q,
    outcome === 'ok' || outcome === 'self_ok',
    undefined,
    { sec: itemSec, secondTryOk: outcome === 'retry_ok', selfCheckOk: outcome === 'self_ok' }
  );
  if (res.clearedFromWrongBook) quiz.clearedCount++;

  checkHardTimeStop();
  const postTts = getQuestionTtsInfo(cur.q).postAnswerText;
  if (postTts) speakEn(postTts);
  render();
}

function handleMcAnswer(optIdx) {
  if (!quiz || quiz.answeredNow) return;
  const cur = quiz.items[quiz.idx];
  if (cur.isCard) {
    if (quiz.pickedIdx !== null) return;
    quiz.pickedIdx = optIdx;
    finalizeCardAnswer(cur, optIdx === cur.correctIdx, cur.opts[optIdx]);
    return;
  }

  if (quiz.wrongOpts.includes(optIdx)) return;
  const ok = optIdx === cur.correctIdx;

  // 選擇題（>= 3 選項）第一次答錯：把該選項變灰並顯示「再想想」，給第二次機會
  if (!ok && quiz.attempt === 0 && cur.mode === 'mc' && cur.opts.length >= 3) {
    quiz.attempt = 1;
    quiz.wrongOpts.push(optIdx);
    quiz.retryMsg = cur.q.hint
      ? `🤔 再想想！💡 提示：${cur.q.hint}`
      : '🤔 再想想！這個選項不太對，換一個答案再試一次吧！（還有 1 次機會）';
    render();
    return;
  }

  quiz.pickedIdx = optIdx;
  const outcome = ok ? (quiz.attempt === 0 ? 'ok' : 'retry_ok') : 'wrong';
  finalizeQuestionAnswer(cur, outcome, cur.opts[optIdx]);
}

function handleCardTypeSubmit(rawText) {
  if (!quiz || quiz.answeredNow) return;
  const cur = quiz.items[quiz.idx];
  if (!cur || !cur.isCard || cur.mode !== 'type') return;
  const typed = String(rawText ?? '').trim();
  if (!typed) {
    showNoticeToast('請先輸入英文拼字再送出！');
    return;
  }
  const ok = normSpell(typed) === normSpell(cur.card.answer);
  quiz.typedInput = typed;
  quiz.lastTypeOk = ok;
  quiz.pickedIdx = -1;
  finalizeCardAnswer(cur, ok, typed);
}

function handleQuestionTypeSubmit(rawText) {
  if (!quiz || quiz.answeredNow) return;
  const cur = quiz.items[quiz.idx];
  if (!cur || cur.isCard || cur.mode !== 'type') return;
  const typed = String(rawText ?? '').trim();
  if (!typed) {
    showNoticeToast('請先輸入英文答案再送出！');
    return;
  }
  const ok = normSpell(typed) === normSpell(cur.answerText);
  quiz.typedInput = typed;
  quiz.lastTypeOk = ok;

  if (!ok && quiz.attempt === 0) {
    quiz.attempt = 1;
    quiz.retryMsg = cur.q.hint
      ? `🤔 再想想！💡 提示：${cur.q.hint}`
      : `🤔 再想想！拼字不太對，再試一次看看！（提示：共 ${cur.answerText.length} 個字元，還有 1 次機會）`;
    render();
    return;
  }

  const outcome = ok ? (quiz.attempt === 0 ? 'ok' : 'retry_ok') : 'wrong';
  finalizeQuestionAnswer(cur, outcome, typed);
}

function handleNumKey(key) {
  if (!quiz || quiz.answeredNow) return;
  const cur = quiz.items[quiz.idx];
  if (!cur || cur.mode !== 'num') return;
  let val = quiz.numInput || '';
  if (key === 'BACK') {
    val = val.slice(0, -1);
  } else if (key === 'CLR') {
    val = '';
  } else if (key === '-') {
    val = val.startsWith('-') ? val.slice(1) : ('-' + val);
  } else if (key === '.') {
    if (!val.includes('.') && !val.includes('/')) {
      val = (val === '' || val === '-') ? val + '0.' : val + '.';
    }
  } else if (key === '/') {
    if (!val.includes('/') && !val.includes('.') && /\d$/.test(val)) {
      val += '/';
    }
  } else if (/^\d$/.test(key)) {
    if (val.length < 14) val += key;
  }
  quiz.numInput = val;
  const disp = document.getElementById('st-num-display');
  if (disp) disp.textContent = val || '請輸入答案';
  if (disp) disp.classList.toggle('empty', !val);
}

function handleNumSubmit() {
  if (!quiz || quiz.answeredNow) return;
  const cur = quiz.items[quiz.idx];
  if (!cur || cur.mode !== 'num') return;
  const raw = String(quiz.numInput || '').trim();
  if (!raw || !E.parseNumericAnswerText(raw)) {
    showNoticeToast('請輸入有效的數字（整數、小數或分數如 1/2）');
    return;
  }
  const ok = E.compareNumericAnswers(raw, cur.numInfo.answerText);
  if (!ok && quiz.attempt === 0) {
    quiz.attempt = 1;
    quiz.retryMsg = cur.q.hint
      ? `🤔 再想想！💡 提示：${cur.q.hint}`
      : '🤔 再想想！數字不太對，再算一次看看！（還有 1 次機會）';
    render();
    return;
  }
  const outcome = ok ? (quiz.attempt === 0 ? 'ok' : 'retry_ok') : 'wrong';
  const shown = cur.numInfo.unit ? `${raw} ${cur.numInfo.unit}` : raw;
  finalizeQuestionAnswer(cur, outcome, shown);
}

function handleOrderPickPool(poolId) {
  if (!quiz || quiz.answeredNow) return;
  const cur = quiz.items[quiz.idx];
  if (!cur || cur.mode !== 'order') return;
  if (quiz.orderSlots.some(s => s.id === poolId)) return;
  if (quiz.orderSlots.length >= cur.opts.length) return;
  const item = cur.pool.find(p => p.id === poolId);
  if (!item) return;
  quiz.orderSlots.push(item);
  quiz.orderSlotResults = null;
  render();
}

function handleOrderRemoveSlot(slotIdx) {
  if (!quiz || quiz.answeredNow) return;
  const cur = quiz.items[quiz.idx];
  if (!cur || cur.mode !== 'order') return;
  if (slotIdx < 0 || slotIdx >= quiz.orderSlots.length) return;
  quiz.orderSlots.splice(slotIdx, 1);
  quiz.orderSlotResults = null;
  render();
}

function handleOrderClear() {
  if (!quiz || quiz.answeredNow) return;
  quiz.orderSlots = [];
  quiz.orderSlotResults = null;
  render();
}

function handleOrderSubmit() {
  if (!quiz || quiz.answeredNow) return;
  const cur = quiz.items[quiz.idx];
  if (!cur || cur.mode !== 'order') return;
  if (quiz.orderSlots.length < cur.opts.length) {
    showNoticeToast(`請先放入全部 ${cur.opts.length} 張卡片再送出！`);
    return;
  }
  const results = cur.opts.map((ans, i) => quiz.orderSlots[i]?.text === ans);
  quiz.orderSlotResults = results;
  const allOk = results.every(Boolean);

  if (!allOk && quiz.attempt === 0) {
    quiz.attempt = 1;
    const rightCnt = results.filter(Boolean).length;
    quiz.retryMsg = cur.q.hint
      ? `🤔 再想想！💡 提示：${cur.q.hint}`
      : `🤔 再想想！有 ${rightCnt}/${cur.opts.length} 格位置正確，點選紅色卡片移回調整後再試一次！（還有 1 次機會）`;
    render();
    return;
  }

  const joiner = cur.q.join === '' ? '' : (cur.q.join === ' ' ? ' ' : ' → ');
  const chosenText = quiz.orderSlots.map(s => s.text).join(joiner);
  const outcome = allOk ? (quiz.attempt === 0 ? 'ok' : 'retry_ok') : 'wrong';
  finalizeQuestionAnswer(cur, outcome, chosenText);
}

// ---- 手寫生字題（沿用 grade5-cm-quest/write.js 設計） ----
function writeQuestionHtml(q) {
  const parts = String(q.q || '').split(/（([^）]*)）/);
  const body = parts.map((t, i) => (i % 2 ? `<span class="st-zy-blank">${esc(t)}</span>` : esc(t))).join('');
  return `<div class="st-hw-prompt-lbl">✍️ 看注音，在格子裡寫出國字</div><div>${body}</div>`;
}

function initHandwritingCanvas(cur) {
  const chars = [...cur.answerText];
  const hw = { q: cur.q, chars, boxes: [], busy: false, selfCheck: false };
  quiz.hw = hw;

  chars.forEach((_, k) => {
    const cv = document.getElementById(`st-hw-${k}`);
    if (!cv) return;
    const size = cv.clientWidth || 180;
    const dpr = window.devicePixelRatio || 1;
    cv.width = size * dpr;
    cv.height = size * dpr;
    const ctx = cv.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(4, size / 26);
    ctx.strokeStyle = '#1d1b19';

    const box = { cv, ctx, size, strokes: [], cur: null };
    hw.boxes.push(box);

    const pos = (e) => {
      const r = cv.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    cv.addEventListener('pointerdown', (e) => {
      if (!quiz || quiz.answeredNow || hw.busy) return;
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch { /* ignore in synthetic tests */ }
      const [x, y] = pos(e);
      box.cur = [[x], [y], [Date.now()]];
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 0.1, y + 0.1);
      ctx.stroke();
    });
    cv.addEventListener('pointermove', (e) => {
      if (!box.cur) return;
      e.preventDefault();
      const co = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      const evs = co.length ? co : [e];
      for (const ev of evs) {
        const [x, y] = pos(ev);
        const xs = box.cur[0];
        const ys = box.cur[1];
        ctx.beginPath();
        ctx.moveTo(xs[xs.length - 1], ys[ys.length - 1]);
        ctx.lineTo(x, y);
        ctx.stroke();
        xs.push(x);
        ys.push(y);
        box.cur[2].push(Date.now());
      }
    });
    const end = () => {
      if (box.cur) {
        box.strokes.push(box.cur);
        box.cur = null;
      }
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
  });
}

function clearHwBox(k) {
  if (!quiz || quiz.answeredNow || !quiz.hw || quiz.hw.busy) return;
  const b = quiz.hw.boxes[k];
  if (!b) return;
  b.strokes = [];
  b.cur = null;
  b.ctx.clearRect(0, 0, b.size, b.size);
}

function setHwMsg(html, isRetry = false) {
  const el = document.getElementById('st-hw-msg');
  if (!el) return;
  el.className = isRetry ? 'st-retry-box' : 'st-hw-msg';
  el.innerHTML = html;
}

async function recognizeHwBox(b) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), HW_TIMEOUT);
  try {
    const t0 = b.strokes[0]?.[2]?.[0] || 0;
    const res = await fetch(HW_URL, {
      method: 'POST',
      signal: ctl.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        options: 'enable_pre_space',
        requests: [{
          writing_guide: { writing_area_width: b.size, writing_area_height: b.size },
          ink: b.strokes.map(([xs, ys, ts]) => [
            xs.map(Math.round),
            ys.map(Math.round),
            ts.map(t => t - t0),
          ]),
          language: 'zh_TW',
        }],
      }),
    });
    if (!res.ok) return null;
    const j = await res.json();
    return j && j[0] === 'SUCCESS' ? (j[1]?.[0]?.[1] || []) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function captureHwSnapshots() {
  if (!quiz || !quiz.hw) return [];
  return quiz.hw.boxes.map(b => {
    try { return b.cv.toDataURL(); } catch { return ''; }
  });
}

function openWriteSelfCheck(noticeText) {
  if (!quiz || !quiz.hw) return;
  const hw = quiz.hw;
  hw.busy = true;
  hw.selfCheck = true;
  quiz.hwSnapshots = captureHwSnapshots();
  if (noticeText) setHwMsg(esc(noticeText), false);
  const act = document.getElementById('st-hw-actions');
  if (!act) return;
  act.innerHTML = `
    <div class="st-hw-compare">
      <div class="st-hw-cmp-col">
        <span class="st-hw-cmp-lbl">我寫的</span>
        <div class="st-hw-cmp-imgs">${quiz.hwSnapshots.map(src => `<img src="${src}" class="st-hw-img" alt="手寫字">`).join('')}</div>
      </div>
      <div class="st-hw-cmp-col">
        <span class="st-hw-cmp-lbl">正確答案</span>
        <div class="st-hw-ans">${esc(hw.q.w)}</div>
      </div>
    </div>
    <div class="st-hw-self-note">請仔細比一比每一筆（自己對答案寫對算 0.5 分）</div>
    <div class="st-hw-self-btns">
      <button class="btn study-btn-green" id="st-hw-self-ok">○ 我寫對了（0.5 分）</button>
      <button class="btn st-btn-red" id="st-hw-self-no">✕ 寫錯了</button>
    </div>
  `;
  const cur = quiz.items[quiz.idx];
  act.querySelector('#st-hw-self-ok')?.addEventListener('click', () => {
    finalizeQuestionAnswer(cur, 'self_ok', hw.q.w);
  });
  act.querySelector('#st-hw-self-no')?.addEventListener('click', () => {
    finalizeQuestionAnswer(cur, 'wrong', '（自評寫錯）');
  });
}

async function handleWriteSubmit() {
  if (!quiz || quiz.answeredNow || !quiz.hw || quiz.hw.busy) return;
  const hw = quiz.hw;
  const cur = quiz.items[quiz.idx];
  if (!cur || cur.mode !== 'write') return;
  if (hw.boxes.some(b => !b.strokes.length)) {
    showNoticeToast('每一格都要寫喔！');
    return;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    openWriteSelfCheck('⚠️ 目前為離線狀態，改成自己對答案');
    return;
  }

  hw.busy = true;
  setHwMsg('🔍 正在辨識你寫的字…', false);
  const results = await Promise.all(hw.boxes.map(recognizeHwBox));
  hw.busy = false;
  if (!quiz || quiz.answeredNow || quiz.items[quiz.idx] !== cur) return;

  if (results.some(r => r === null)) {
    openWriteSelfCheck('⚠️ 連不上手寫辨識，改成自己對答案');
    return;
  }

  const okEach = results.map((r, k) => r.slice(0, HW_TOP).includes(hw.chars[k]));
  if (okEach.every(Boolean)) {
    quiz.hwSnapshots = captureHwSnapshots();
    const outcome = quiz.attempt === 0 ? 'ok' : 'retry_ok';
    finalizeQuestionAnswer(cur, outcome, hw.q.w);
    return;
  }

  const guess = results.map((r, k) => (okEach[k] ? hw.chars[k] : (r[0] || '？'))).join('');
  quiz.hwGuess = guess;
  if (quiz.attempt === 0) {
    quiz.attempt = 1;
    okEach.forEach((ok, k) => { if (!ok) clearHwBox(k); });
    const hintExtra = cur.q.hint ? `<br>💡 提示：${esc(cur.q.hint)}` : '';
    setHwMsg(`🤔 再想想！看起來像「${esc(guess)}」，筆畫寫清楚一點，再寫一次看看！（還有 1 次機會）${hintExtra}`, true);
    return;
  }

  quiz.hwSnapshots = captureHwSnapshots();
  finalizeQuestionAnswer(cur, 'wrong', `辨識為「${guess}」`);
}

function handleUntaught() {
  if (!quiz || quiz.review || quiz.answeredNow || quiz.attempt > 0) return;
  if (quiz.untaughtUsed >= E.STUDY.maxUntaught) return;
  const cur = quiz.items[quiz.idx];
  if (cur.isCard) return;
  const entry = E.markUntaught(cur.q);
  quiz.untaughtUsed++;

  if (entry.suspicious) {
    showNoticeToast('提醒：你之前答對過這題喔！已先跳過並記錄給家長看');
  } else {
    showNoticeToast('已加入待學清單，3 天內不再出這題，為你換下一題');
  }

  const curWriteCnt = quiz.items.filter(it => !it.isCard && it.q && it.q.t === 'write').length;
  let repIdx = quiz.reserve.findIndex(q => q.t !== 'write' || curWriteCnt < E.STUDY.time.maxWritePerRound);
  if (repIdx < 0 && quiz.reserve.length > 0) repIdx = 0;
  const replacement = repIdx >= 0 ? quiz.reserve.splice(repIdx, 1)[0] : null;
  if (replacement) {
    quiz.items[quiz.idx] = prepareDisplayQuestion(replacement, quiz.lv, 'primary');
    resetItemTransientState();
  } else {
    quiz.items.splice(quiz.idx, 1);
    if (quiz.idx >= quiz.items.length) {
      finishQuiz();
      return;
    }
    resetItemTransientState();
  }
  render();
}

function nextQuestion() {
  if (!quiz) return;
  // 超過 8 分鐘做完目前這題即結束本回
  if (quiz.stoppedByTime || checkHardTimeStop()) {
    finishQuiz();
    return;
  }
  if (quiz.idx + 1 < quiz.items.length) {
    quiz.idx++;
    resetItemTransientState();
    render();
  } else {
    finishQuiz();
  }
}

function finishQuiz() {
  if (!quiz) return;
  stopQuizTimer();
  const elapsedSec = Math.max(1, currentElapsedSec());

  if (quiz.review) {
    E.recordReviewTime(quiz.subjId, elapsedSec);
    const acc = quiz.answered > 0 ? Math.round((quiz.correct / quiz.answered) * 1000) / 10 : 0;
    lastResult = {
      review: true,
      isPractice: false,
      subjId: quiz.subjId,
      subjName: quiz.subjName,
      subjIcon: quiz.subjIcon,
      answered: quiz.answered,
      correct: quiz.correct,
      cardTotal: 0,
      cardCorrect: 0,
      qAnswered: quiz.qAnswered,
      qCorrect: quiz.qCorrect,
      acc,
      elapsedSec,
      stoppedByTime: false,
      clearedCount: quiz.clearedCount,
      wrongList: quiz.wrongList,
      summary: E.getDaySummary(undefined, curData?.subjects),
    };
  } else {
    const shouldShowDone = !E.isDoneSummaryShown();
    const rec = E.recordRound(quiz.subjId, {
      lv: quiz.lv,
      answered: quiz.answered,
      correct: quiz.correct,
      qAnswered: quiz.qAnswered,
      qCorrect: quiz.qCorrect,
      cardTotal: quiz.cardAnswered,
      cardCorrect: quiz.cardCorrect,
      untaught: quiz.untaughtUsed,
      elapsedSec,
      cardSec: quiz.cardSec,
      qSec: quiz.qSec,
      stoppedByTime: quiz.stoppedByTime,
    });
    if (rec.summary.allDone && rec.summary.totalScore !== null) {
      hooks.onStudyComplete(Math.floor(rec.summary.totalScore));
    }
    Push.maybeReportStudyCompletion(E.getState(), curData, curCards, E.currentDay()).catch(() => {});
    lastResult = {
      review: false,
      isPractice: rec.isPractice,
      subjId: quiz.subjId,
      subjName: quiz.subjName,
      subjIcon: quiz.subjIcon,
      lv: quiz.lv,
      answered: quiz.answered,
      correct: quiz.correct,
      cardTotal: quiz.cardAnswered,
      cardCorrect: quiz.cardCorrect,
      qAnswered: quiz.qAnswered,
      qCorrect: quiz.qCorrect,
      untaught: quiz.untaughtUsed,
      elapsedSec,
      stoppedByTime: quiz.stoppedByTime,
      calc: rec.calc,
      wrongList: quiz.wrongList,
      summary: rec.summary,
      justFinishedAll: shouldShowDone && rec.summary.allDone,
    };
    hooks.onUnlockChange();
  }
  quiz = null;
  view = 'result';
  render();
}

// ================= 畫面繪製 =================
function render() {
  const el = ensureScreen();
  if (view !== 'quiz') stopQuizTimer();
  if (view === 'grade') renderGradePicker(el);
  else if (view === 'home') renderHome(el);
  else if (view === 'subject') renderSubject(el);
  else if (view === 'quiz') renderQuiz(el);
  else if (view === 'result') renderResult(el);
  else if (view === 'done') renderDoneSummary(el);
  el.scrollTop = 0;
}

function renderGradePicker(el) {
  el.innerHTML = `
    <div class="st-wrap st-grade-box">
      <h1>✨ 星光勇者・每日學習</h1>
      <div class="st-grade-sub">第一次進來，請先選擇你的年級（之後家長專區可以修改）</div>
      <div class="st-grade-cards">
        <button class="st-grade-card" data-grade="5">
          <div class="gc-ic">🎒</div>
          <b>小五</b>
          <span>國語・數學・社會<br>自然・英文</span>
        </button>
        <button class="st-grade-card" data-grade="7">
          <div class="gc-ic">📘</div>
          <b>國一</b>
          <span>國文・數學・社會<br>自然・英文</span>
        </button>
      </div>
    </div>
  `;
  el.querySelectorAll('[data-grade]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const g = Number(btn.dataset.grade);
      E.setGrade(g);
      await ensureCurData(g);
      view = 'home';
      render();
    });
  });
}

function renderHome(el) {
  const st = E.getState();
  const sum = E.getDaySummary(undefined, curData.subjects);
  const pct = Math.round((sum.doneCount / sum.totalSubjects) * 100);
  const hasSv = Boolean(hooks.getSave());
  const activeExam = E.getActiveExam(curData.grade);
  const targetMins = Math.round(E.STUDY.time.dailyTotal / 60);
  const scoreDisplay = sum.allDone
    ? E.formatScoreNum(sum.totalScore)
    : (sum.partialAvg !== null ? `${E.formatScoreNum(sum.partialAvg)}（進行中）` : '--');
  const homeHint = !sum.allDone
    ? `完成全部 ${sum.totalSubjects} 科即可解鎖今天的打怪任務！（每科只算第一回分數）`
    : `🎉 今日 ${sum.totalSubjects} 科全部完成！想要多熟練可以再加練（加練不影響今日分數）。`;

  el.innerHTML = `
    <div class="st-wrap">
      <div class="st-topbar">
        <div class="st-topbar-l">
          <h1 class="st-title">📚 今日學習</h1>
          <span class="st-grade-pill">${st.grade === 7 ? '國一' : '小五'}</span>
        </div>
        <div class="st-topbar-r">
          <button class="st-nav-btn" id="st-back-game">${hasSv ? '⛺ 回營地' : '🏠 回標題'}</button>
        </div>
      </div>

      ${activeExam ? `<div class="st-exam-banner" id="st-exam-banner">${esc(formatExamBanner(activeExam))}</div>` : ''}

      <div class="st-summary">
        <div class="st-sum-top">
          <div class="st-score-box">
            <span class="st-score-lbl">今日總分</span>
            <span class="st-score-num ${sum.allDone ? 'pass' : ''}" id="st-total-score">${scoreDisplay}</span>
          </div>
          <div class="st-remain-badge ${sum.allDone ? 'done' : ''}" id="st-remain-badge">
            ${sum.allDone ? '🎉 全部完成！已解鎖打怪' : `還差 ${sum.remainCount} 科完成`}
          </div>
        </div>
        <div class="st-today-time" id="st-today-time">⏱️ 今天已學 <b>${sum.todayMin}</b> 分鐘（建議 ${targetMins} 分鐘）</div>
        <div class="st-prog-bar"><i style="width:${pct}%"></i></div>
        <div class="st-sum-hint" id="st-home-hint">${homeHint}</div>
        ${sum.allDone ? `
          <div class="st-home-actions">
            <button class="btn study-btn-green" id="st-go-adventure">⚔️ ${hasSv ? '回營地打怪！' : '開始冒險！'}</button>
          </div>
        ` : ''}
      </div>

      <div class="st-subj-grid">
        ${curData.subjects.map(s => {
          const rec = sum.bySubj[s.id];
          const wCnt = E.countWrongBySubject(s.id);
          const exCnt = activeExam ? E.getExamScopeForSubject(s.id, curData.grade).size : 0;
          return `
            <button class="st-subj-card ${rec.done ? 'done' : ''}" data-subj="${s.id}">
              <div class="st-sc-head">
                <div class="st-sc-ic">${s.icon}</div>
                <div>
                  <div class="st-sc-name">${esc(s.name)}</div>
                  <div class="st-sc-pub">${esc(s.publisher)}</div>
                </div>
              </div>
              <div class="st-sc-foot">
                <span class="st-status-pill ${rec.done ? 'done' : ''}">
                  ${rec.done ? `✅ 完成・${rec.firstScore} 分` : '⬜ 未做'}
                </span>
                ${exCnt > 0 ? `<span class="st-exam-pill">📌 考試範圍 ${exCnt} 章</span>` : ''}
                ${wCnt > 0 ? `<span class="st-wrong-pill">📕 錯題 ${wCnt}</span>` : ''}
              </div>
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `;

  el.querySelector('#st-back-game').addEventListener('click', () => {
    closeStudy();
    if (hooks.getSave()) hooks.goCamp();
    else hooks.goTitle();
  });
  const advBtn = el.querySelector('#st-go-adventure');
  if (advBtn) {
    advBtn.addEventListener('click', () => {
      closeStudy();
      if (hooks.getSave()) hooks.goCamp();
      else hooks.goTitle();
    });
  }

  el.querySelectorAll('[data-subj]').forEach(btn => {
    btn.addEventListener('click', () => openSubjectView(btn.dataset.subj));
  });
}

function renderSubject(el) {
  const subj = curData.subjects.find(s => s.id === curSubjId);
  if (!subj) { view = 'home'; render(); return; }
  const recLv = E.recommendDiff(curSubjId);
  const wrongList = E.getWrongQuestions(curData, curSubjId);
  const sum = E.getDaySummary(undefined, curData.subjects);
  const todaySubj = sum.bySubj[curSubjId];
  const curIdx = E.getCurrentChapterIndex(subj, curData.grade);
  const curCh = subj.chapters[curIdx];
  const activeExam = E.getActiveExam(curData.grade);
  const examPlan = E.getExamReviewPlan(subj, curData.grade);
  const examScope = E.getExamScopeForSubject(curSubjId, curData.grade);
  const todaySegSet = new Set(examPlan?.todayChapters || []);
  const cardPreview = E.pickCardsForRound(curCards, curData, curSubjId, curData.grade);
  const isD1Light = Boolean(examPlan && examPlan.phase === 'light');
  const budgetSec = isD1Light ? E.STUDY.time.examD1PerSubject : E.STUDY.time.perSubject;
  const estQ = isD1Light
    ? Math.min(wrongList.length, E.STUDY.time.examD1MaxQ)
    : E.calcQuestionCount(curSubjId, cardPreview.cards.length * 22, { budgetSec });

  let startLabel = '';
  if (isD1Light) {
    startLabel = (cardPreview.cards.length === 0 && estQ === 0)
      ? '✅ 本科無錯題・直接完成考前輕量複習'
      : `🚀 考前輕量複習（📝 最常忘 ${cardPreview.cards.length} 張＋錯題 ${estQ} 題）`;
  } else if (todaySubj.done) {
    startLabel = `💪 開始加練（約 ${estQ} 題・不影響今日分數）`;
  } else if (cardPreview.cards.length > 0) {
    startLabel = `🚀 開始做題（📝 背誦 ${cardPreview.cards.length} 張＋約 ${estQ} 題）`;
  } else {
    startLabel = `🚀 開始做題（約 ${estQ} 題）`;
  }

  const orderedChapters = subj.chapters.map((ch, origIdx) => ({
    ch,
    origIdx,
    inExamScope: examScope.has(ch.key),
    inTodaySeg: todaySegSet.has(ch.key),
  }));
  if (examScope.size > 0) {
    orderedChapters.sort((a, b) => {
      if (a.inExamScope !== b.inExamScope) return a.inExamScope ? -1 : 1;
      return a.origIdx - b.origIdx;
    });
  }

  el.innerHTML = `
    <div class="st-wrap">
      <div class="st-topbar">
        <div class="st-topbar-l">
          <button class="st-nav-btn" id="st-to-home">← 回學習首頁</button>
          <h1 class="st-title">${subj.icon} ${esc(subj.name)}</h1>
        </div>
        <div class="st-topbar-r">
          <span class="st-status-pill ${todaySubj.done ? 'done' : ''}">
            ${todaySubj.done ? `今日分數 ${todaySubj.firstScore} 分（再做算加練）` : '今天尚未作答'}
          </span>
        </div>
      </div>

      ${activeExam ? `<div class="st-exam-banner" id="st-exam-banner">${esc(formatExamBanner(activeExam, examPlan))}</div>` : ''}

      ${wrongList.length > 0 ? `
        <div class="st-review-bar">
          <div>
            <b>📕 錯題本：${wrongList.length} 題待複習</b>
            <small>不受章節限制；不同天一次答對 2 次移出錯題本（錯題複習不計入今日分數）</small>
          </div>
          <button class="mini" id="st-start-review" style="padding:10px 18px;font-size:16px">開始複習</button>
        </div>
      ` : ''}

      <div class="st-card">
        <div class="st-sec-title">
          <span>1. 選擇難度</span>
          <small style="font-size:13px;color:#8a7aa8">
            ${isD1Light
              ? `考前輕量（建議 3 分鐘）：最常忘卡片 ${cardPreview.cards.length} 張＋錯題 ${estQ} 題`
              : (cardPreview.cards.length > 0
                ? `目標 6 分鐘：📝 背誦 ${cardPreview.cards.length} 張（複習 ${cardPreview.dueCount}＋新卡 ${cardPreview.newCount}）＋約 ${estQ} 題`
                : `目標 6 分鐘：約 ${estQ} 題（依作答速度自動調整 5～10 題）`)}
          </small>
        </div>
        ${examPlan ? `
          <div class="st-notice" style="margin-bottom:10px" id="st-exam-phase-note">
            🔥 ${esc(activeExam.exam.name)}倒數 ${activeExam.daysLeft} 天：<b>${esc(examPlan.label)}</b>（考前不加新背誦卡）
          </div>
        ` : ''}
        <div class="st-diff-grid">
          ${[1, 2, 3].map(lv => `
            <button class="st-diff-btn ${selectedLv === lv ? 'on' : ''}" data-lv="${lv}">
              ${recLv === lv ? '<span class="st-rec-tag">推薦</span>' : ''}
              <span class="st-stars">${E.STUDY.diffStars[lv]}</span>
              <b>${E.STUDY.diffName[lv]}</b>
              <small>${lv === 3 ? '×1.2・達85%再+5' : `分數 ×${E.STUDY.diffMul[lv]}`}${curSubjId === 'mat' && lv >= 2 ? '・數字輸入' : ''}</small>
            </button>
          `).join('')}
        </div>
        <button class="btn" id="st-start-quiz" style="margin-top:16px;font-size:20px;padding:15px;cursor:pointer">
          ${startLabel}
        </button>
      </div>

      <div class="st-card">
        <div class="st-sec-title">
          <span>2. 選擇主攻章節與已教節次（已選 ${selectedChKeys.size} / ${subj.chapters.length} 章）</span>
          <span class="st-ch-tools">
            <button class="mini alt" id="st-ch-all">全選</button>
            <button class="mini gray" id="st-ch-none" style="color:#555">全不選</button>
          </span>
        </div>
        <div class="st-interleave-note">
          💡 交錯練習：本回自動混合 60% 主攻章節＋25% 較早章節複習（免密碼）＋15% 錯題本，幫助長期記憶！
        </div>
        <div class="st-ch-list">
          ${orderedChapters.map(({ ch, origIdx, inExamScope, inTodaySeg }) => {
            const on = selectedChKeys.has(ch.key);
            const needsPin = E.isChapterLocked(subj, ch.key, curData.grade);
            const locked = needsPin && !roundEarlierApproved;
            const isCur = origIdx === curIdx && curIdx > 0;
            const cnt = E.countPlayableForChapter(curData, curSubjId, ch);
            const taught = E.getTaughtSecs(ch);
            const taughtSet = taught ? new Set(taught) : null;
            return `
              <div class="st-ch-item ${on ? 'on' : ''} ${locked ? 'locked' : ''} ${inExamScope ? 'in-exam' : ''}" data-ch-card="${ch.key}">
                <label class="st-ch-head">
                  <input type="checkbox" data-ch-chk="${ch.key}" ${on ? 'checked' : ''}>
                  <span class="st-ch-name">${esc(ch.name)}</span>
                  ${inTodaySeg && examPlan?.phase === 'segment' ? '<span class="st-seg-tag">🎯 今日主攻</span>' : ''}
                  ${inExamScope ? '<span class="st-exam-tag">📌 考試範圍</span>' : ''}
                  ${locked ? '<span class="st-lock-tag">🔒 需家長確認</span>' : ''}
                  ${needsPin && roundEarlierApproved ? '<span class="st-unlock-tag">🔓 本回已確認</span>' : ''}
                  ${isCur ? '<span class="st-cur-tag">📍 目前章節</span>' : ''}
                  <span class="st-ch-cnt">可用 ${cnt.avail} 題</span>
                </label>
                ${ch.secs && ch.secs.length > 0 ? `
                  <div class="st-secs-wrap">
                    <span class="st-secs-lbl">已教節次（還沒教的節次請取消勾選）：</span>
                    ${ch.secs.map(sec => {
                      const secOn = taughtSet.has(sec.id);
                      return `
                        <label class="st-sec-chip ${secOn ? 'on' : ''}">
                          <input type="checkbox" data-sec-ch="${ch.key}" data-sec-id="${sec.id}" ${secOn ? 'checked' : ''}>
                          <span>${esc(sec.id)} ${esc(sec.name)}</span>
                        </label>
                      `;
                    }).join('')}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </div>

    ${pinModal ? `
      <div class="st-pin-mask" id="st-pin-modal">
        <div class="st-pin-dialog">
          <div class="st-pin-ic">🔒</div>
          <h3>家長確認</h3>
          <p class="st-pin-desc">
            「<b>${esc(pinModal.chName)}</b>」屬於較早的章節${pinModal.curChName ? `（目前章節：${esc(pinModal.curChName)}）` : ''}。<br>
            ${hooks.hasParentPin()
              ? '請家長輸入家長專區密碼，確認成功僅對這一回有效。'
              : '尚未設定家長密碼，請家長輸入 4 位數字（或萬用碼），確認成功僅對這一回有效。'}
          </p>
          <input type="password" id="st-pin-input" class="st-pin-input" inputmode="numeric" maxlength="8" autocomplete="off" placeholder="請輸入家長密碼">
          <div class="st-pin-err" id="st-pin-err">${esc(pinModal.errMsg || '')}</div>
          <div class="st-pin-btns">
            <button class="btn ghost" id="st-pin-cancel">取消</button>
            <button class="btn" id="st-pin-ok">確認解鎖</button>
          </div>
        </div>
      </div>
    ` : ''}
  `;

  el.querySelector('#st-to-home').addEventListener('click', () => {
    roundEarlierApproved = false;
    pinModal = null;
    view = 'home';
    render();
  });
  el.querySelector('#st-start-quiz').addEventListener('click', () => startQuiz({ review: false }));
  const revBtn = el.querySelector('#st-start-review');
  if (revBtn) revBtn.addEventListener('click', () => startQuiz({ review: true }));

  el.querySelectorAll('[data-lv]').forEach(btn => {
    btn.addEventListener('click', () => {
      selectedLv = Number(btn.dataset.lv);
      render();
    });
  });
  el.querySelector('#st-ch-all').addEventListener('click', () => {
    selectedChKeys = new Set(
      subj.chapters
        .filter(c => !E.isChapterLocked(subj, c.key, curData.grade) || roundEarlierApproved)
        .map(c => c.key)
    );
    render();
  });
  el.querySelector('#st-ch-none').addEventListener('click', () => {
    selectedChKeys = new Set();
    render();
  });
  el.querySelectorAll('[data-ch-chk]').forEach(chk => {
    chk.addEventListener('change', () => {
      const k = chk.dataset.chChk;
      if (chk.checked) {
        if (E.isChapterLocked(subj, k, curData.grade) && !roundEarlierApproved) {
          chk.checked = false;
          const ch = subj.chapters.find(c => c.key === k);
          pinModal = {
            chKey: k,
            chName: ch ? ch.name : k,
            curChName: curCh ? curCh.name : '',
            errMsg: '',
          };
          render();
          return;
        }
        selectedChKeys.add(k);
      } else {
        selectedChKeys.delete(k);
      }
      render();
    });
  });
  el.querySelectorAll('[data-sec-ch]').forEach(chk => {
    chk.addEventListener('change', () => {
      const ch = subj.chapters.find(c => c.key === chk.dataset.secCh);
      if (ch) {
        E.setTaughtSec(ch, chk.dataset.secId, chk.checked, subj.chapters);
        if (!roundEarlierApproved) {
          for (const k of [...selectedChKeys]) {
            if (E.isChapterLocked(subj, k, curData.grade)) selectedChKeys.delete(k);
          }
        }
        render();
      }
    });
  });

  if (pinModal) {
    const inp = el.querySelector('#st-pin-input');
    const errEl = el.querySelector('#st-pin-err');
    const submitPin = () => {
      const res = hooks.verifyParentPin(inp.value);
      if (!res || !res.ok) {
        pinModal.errMsg = (res && res.msg) || '密碼不對，請再試一次';
        errEl.textContent = pinModal.errMsg;
        inp.value = '';
        inp.focus();
        return;
      }
      roundEarlierApproved = true;
      selectedChKeys.add(pinModal.chKey);
      pinModal = null;
      showNoticeToast('🔓 家長確認成功（僅對這一回有效）');
      render();
    };
    el.querySelector('#st-pin-cancel').addEventListener('click', () => {
      pinModal = null;
      render();
    });
    el.querySelector('#st-pin-ok').addEventListener('click', submitPin);
    inp.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') submitPin();
      else if (ev.key === 'Escape') { pinModal = null; render(); }
    });
    setTimeout(() => inp && inp.focus(), 0);
  }
}

function renderTimeBarHtml() {
  const elapsedSec = currentElapsedSec();
  const budget = quiz?.budgetSec || E.STUDY.time.perSubject;
  const pct = Math.min(100, Math.round((elapsedSec / budget) * 100));
  const over = elapsedSec >= budget;
  return `
    <div class="st-time-bar" id="st-time-bar" title="建議時間進度" aria-label="建議時間進度">
      <i id="st-time-fill" class="${over ? 'over' : ''}" style="width:${pct}%"></i>
    </div>
  `;
}

function renderQuestionBodyHtml(cur, answered, letters) {
  const q = cur.q;

  if (cur.mode === 'num') {
    const val = quiz.numInput || '';
    const unit = cur.numInfo?.unit || '';
    const isFracHint = cur.numInfo?.parsed && (cur.numInfo.parsed.kind === 'frac' || cur.numInfo.parsed.kind === 'mixed');
    const cls = answered
      ? (quiz.lastOutcome === 'wrong' ? 'wrong' : 'correct')
      : '';
    const keys = [
      ['7', '7'], ['8', '8'], ['9', '9'], ['BACK', '⌫'],
      ['4', '4'], ['5', '5'], ['6', '6'], ['/', '／'],
      ['1', '1'], ['2', '2'], ['3', '3'], ['-', '－'],
      ['0', '0'], ['.', '.'], ['CLR', '清空'], ['OK', '✔ 送出'],
    ];
    return `
      <div class="st-num-wrap">
        <div class="st-num-disp-row">
          <div class="st-num-display ${cls} ${!val ? 'empty' : ''}" id="st-num-display">${esc(val || '請輸入答案')}</div>
          ${unit ? `<span class="st-num-unit">${esc(unit)}</span>` : ''}
        </div>
        ${isFracHint ? `<div class="st-num-hint">💡 分數請按 ／ 輸入（例如 1/2；帶分數可輸入等值假分數或小數）</div>` : ''}
        ${!answered ? `
          <div class="st-numpad" id="st-numpad">
            ${keys.map(([k, lbl]) => `
              <button type="button" class="st-numkey ${k === 'OK' ? 'ok' : (k === 'BACK' || k === 'CLR' ? 'fn' : (k === '/' || k === '-' ? 'op' : ''))}"
                ${k === 'OK' ? 'id="st-num-submit"' : `data-numkey="${k}"`}>${lbl}</button>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  if (cur.mode === 'order') {
    const usedIds = new Set(quiz.orderSlots.map(s => s.id));
    const slotResults = quiz.orderSlotResults;
    const isShort = cur.opts.every(s => String(s).length <= 4);
    return `
      <div class="st-order-wrap">
        <div class="st-order-lbl">依序放入答案區（點一下移回）：</div>
        <div class="st-order-slots ${isShort ? 'compact' : ''}" id="st-order-slots">
          ${cur.opts.map((_, i) => {
            const placed = quiz.orderSlots[i];
            let stCls = '';
            let mark = '';
            if (placed && slotResults && slotResults[i] !== undefined) {
              stCls = slotResults[i] ? 'ok' : 'bad';
              mark = slotResults[i] ? '<span class="st-slot-mark ok">✓</span>' : '<span class="st-slot-mark bad">✕</span>';
            }
            return placed
              ? `<button type="button" class="st-order-slot filled ${stCls}" data-order-slot="${i}" ${answered ? 'disabled' : ''}>
                   <span class="st-slot-num">${i + 1}</span>
                   <span class="st-slot-txt">${esc(placed.text)}</span>
                   ${mark}
                 </button>`
              : `<div class="st-order-slot empty"><span class="st-slot-num">${i + 1}</span><span class="st-slot-ph">點下方卡片</span></div>`;
          }).join('')}
        </div>

        ${!answered ? `
          <div class="st-order-lbl" style="margin-top:12px">選擇卡片（點一下依序加入）：</div>
          <div class="st-order-pool ${isShort ? 'compact' : ''}" id="st-order-pool">
            ${cur.pool.map(p => {
              const used = usedIds.has(p.id);
              return `<button type="button" class="st-order-chip ${used ? 'used' : ''}" data-order-pool="${p.id}" ${used ? 'disabled' : ''}>${esc(p.text)}</button>`;
            }).join('')}
          </div>
          <div class="st-order-actions">
            <button type="button" class="st-nav-btn" id="st-order-clear">↺ 重排</button>
            <button type="button" class="btn st-order-submit" id="st-order-submit" ${quiz.orderSlots.length < cur.opts.length ? 'disabled' : ''}>✔ 送出排序</button>
          </div>
        ` : ''}
      </div>
    `;
  }

  if (cur.mode === 'type') {
    const isOk = answered && quiz.lastOutcome !== 'wrong';
    return `
      <div class="st-type-wrap">
        <input type="text" id="st-type-input"
          class="st-type-input ${answered ? (isOk ? 'correct' : 'wrong') : ''}"
          value="${esc(quiz.typedInput || '')}"
          autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"
          placeholder="請輸入英文答案…" ${answered ? 'disabled' : ''}>
        ${!answered ? `<button type="button" class="btn st-type-submit" id="st-type-submit">✔ 確認答案</button>` : ''}
      </div>
    `;
  }

  if (cur.mode === 'write') {
    const chars = [...cur.answerText];
    const px = Math.floor(Math.min(220, Math.max(140, (Math.min(window.innerWidth || 760, 740) - 96 - (chars.length - 1) * 14) / chars.length)));
    if (answered) {
      return `
        <div class="st-hw-compare">
          ${quiz.hwSnapshots.length ? `
            <div class="st-hw-cmp-col">
              <span class="st-hw-cmp-lbl">我寫的</span>
              <div class="st-hw-cmp-imgs">${quiz.hwSnapshots.map(src => `<img src="${src}" class="st-hw-img" alt="手寫字">`).join('')}</div>
            </div>
          ` : ''}
          <div class="st-hw-cmp-col">
            <span class="st-hw-cmp-lbl">正確答案</span>
            <div class="st-hw-ans">${esc(cur.answerText)}</div>
          </div>
        </div>
      `;
    }
    return `
      <div class="st-hw-wrap">
        <div class="st-hw-row">
          ${chars.map((_, k) => `
            <div class="st-hw-cell">
              <canvas class="st-hw-pad" id="st-hw-${k}" style="width:${px}px;height:${px}px"></canvas>
              <button type="button" class="st-hw-clear" data-hw-clear="${k}">↺ 擦掉</button>
            </div>
          `).join('')}
        </div>
        <div id="st-hw-msg" class="st-hw-msg"></div>
        <div id="st-hw-actions" class="st-hw-actions">
          <button type="button" class="btn st-type-submit" id="st-hw-submit">✔ 寫好了</button>
        </div>
      </div>
    `;
  }

  // 預設 mc / tf
  return `
    <div class="st-opts">
      ${cur.opts.map((txt, i) => {
        const eliminated = !answered && quiz.wrongOpts.includes(i);
        let cls = 'st-opt';
        if (answered) {
          if (i === cur.correctIdx) cls += ' correct';
          else if (i === quiz.pickedIdx || quiz.wrongOpts.includes(i)) cls += ' wrong';
        } else if (eliminated) {
          cls += ' eliminated';
        }
        return `
          <button class="${cls}" data-opt="${i}" ${(answered || eliminated) ? 'disabled' : ''}>
            <span class="st-opt-tag">${q.t === 'tf' ? (i === 0 ? '○' : '✕') : (letters[i] || i + 1)}</span>
            <span>${esc(txt)}</span>
          </button>
        `;
      }).join('')}
    </div>
  `;
}

function renderQuiz(el) {
  if (!quiz || !quiz.items.length) { view = 'home'; render(); return; }
  const cur = quiz.items[quiz.idx];
  const isCard = Boolean(cur.isCard);
  const answered = Boolean(quiz.answeredNow);
  const total = quiz.items.length;
  const pct = Math.round(((quiz.idx + (answered ? 1 : 0)) / total) * 100);
  const subj = curData.subjects.find(s => s.id === quiz.subjId);
  const letters = ['A', 'B', 'C', 'D', 'E', 'F'];

  if (isCard) {
    const card = cur.card;
    const isRight = answered && (cur.mode === 'type' ? quiz.lastTypeOk : (quiz.pickedIdx === cur.correctIdx));
    const chObj = subj?.chapters.find(c => c.key === card.ch);
    const secObj = chObj?.secs?.find(x => x.id === card.sec);
    const cardNum = quiz.idx + 1;
    const ttsInfo = getCardTtsInfo(card);
    const nextLabel = quiz.stoppedByTime
      ? '結束本回 →'
      : ((quiz.idx + 1 === quiz.cardTotal && quiz.idx + 1 < total)
        ? '進入做題 →'
        : (quiz.idx + 1 < total ? '下一張 →' : '查看結果 →'));
    const kindLabel = { cloze: '重點挖空', char: '生字詞', vocab: '英文單字', formula: '公式記憶' }[card.kind] || '背誦';
    const boxInfo = quiz.lastCardRes;

    el.innerHTML = `
      <div class="st-wrap">
        <div class="st-topbar">
          <div class="st-topbar-l">
            <button class="st-nav-btn" id="st-quit-quiz">← 離開</button>
            <span class="st-title" style="font-size:21px">${quiz.subjIcon} ${esc(quiz.subjName)}・📝 背誦</span>
          </div>
          <div class="st-topbar-r">
            <span class="st-grade-pill st-card-pill" id="st-q-progress">📝 背誦 ${cardNum} / ${quiz.cardTotal}</span>
          </div>
        </div>

        ${renderTimeBarHtml()}
        <div class="st-prog-bar" style="margin-bottom:14px"><i style="width:${pct}%"></i></div>

        <div class="st-card st-flashcard">
          <div class="st-q-meta">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
              <span class="st-chip st-card-tag" id="st-card-badge">📝 背誦</span>
              <span class="st-chip">${esc(chObj ? chObj.name : card.ch)}${secObj ? `・${esc(secObj.id)} ${esc(secObj.name)}` : (card.sec ? `・${esc(card.sec)}` : '')}</span>
            </div>
            <span class="st-chip lv">${esc(kindLabel)}・${cur.isNew ? '✨ 新卡' : `🔁 Lv.${cur.box}`}${cur.mode === 'type' ? '・拼字' : ''}</span>
          </div>

          <div class="st-q-text" id="st-q-text">${esc(card.front)}</div>

          ${!answered && ttsInfo.preListenText ? `<button class="st-tts-btn" id="st-tts-word">🔊 聽發音</button>` : ''}

          ${cur.mode === 'type' ? `
            <div class="st-type-wrap">
              <input type="text" id="st-type-input" class="st-type-input ${answered ? (isRight ? 'correct' : 'wrong') : ''}"
                value="${esc(quiz.typedInput || '')}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"
                placeholder="請輸入英文拼字…" ${answered ? 'disabled' : ''}>
              ${!answered ? `<button class="btn st-type-submit" id="st-type-submit">確認拼字</button>` : ''}
            </div>
          ` : `
            <div class="st-opts">
              ${cur.opts.map((txt, i) => {
                let cls = 'st-opt';
                if (answered) {
                  if (i === cur.correctIdx) cls += ' correct';
                  else if (i === quiz.pickedIdx) cls += ' wrong';
                }
                return `
                  <button class="${cls}" data-opt="${i}" ${answered ? 'disabled' : ''}>
                    <span class="st-opt-tag">${letters[i] || i + 1}</span>
                    <span>${esc(txt)}</span>
                  </button>
                `;
              }).join('')}
            </div>
          `}

          ${answered ? `
            <div class="st-feedback ${isRight ? 'ok' : 'no'}">
              <div class="st-fb-head">
                ${isRight
                  ? `✅ 記住了！${boxInfo ? `（Lv.${boxInfo.box}・${boxInfo.interval} 天後再複習）` : ''}`
                  : `❌ 答錯了！正確答案是：${esc(card.answer)}`}
              </div>
              <div class="st-fb-exp">📖 原句／記憶重點：${esc(card.hint || card.answer)}</div>
              ${!isRight ? `<div class="st-fb-exp" style="margin-top:4px;color:#c42346">🔁 這張卡明天會再出現一次，再看一次加深印象喔！</div>` : ''}
              ${quiz.stoppedByTime ? `<div class="st-fb-time-note">🌟 今天這科先到這裡，做得好！</div>` : ''}
              ${(ttsInfo.postAnswerText || card.say) ? `
                <div class="st-fb-tts-row">
                  ${ttsInfo.postAnswerText ? `<button class="st-tts-btn" id="st-tts-word" style="margin:0;padding:7px 14px;font-size:15px">🔊 聽發音</button>` : ''}
                  ${card.say ? `<button class="st-tts-btn" id="st-tts-say" style="margin:0;padding:7px 14px;font-size:15px">🔊 聽例句</button>` : ''}
                </div>
              ` : ''}
              <button class="btn st-next-btn" id="st-next-btn">${nextLabel}</button>
            </div>
          ` : ''}
        </div>
      </div>
    `;

    el.querySelector('#st-quit-quiz').addEventListener('click', () => {
      stopQuizTimer();
      quiz = null;
      view = 'subject';
      render();
    });
    const ttsWord = el.querySelector('#st-tts-word');
    if (ttsWord) ttsWord.addEventListener('click', () => speakEn(answered ? ttsInfo.postAnswerText : ttsInfo.preListenText));
    const ttsSay = el.querySelector('#st-tts-say');
    if (ttsSay) ttsSay.addEventListener('click', () => speakEn(card.say));

    if (cur.mode === 'type') {
      const inp = el.querySelector('#st-type-input');
      const sub = el.querySelector('#st-type-submit');
      if (sub && inp) {
        sub.addEventListener('click', () => handleCardTypeSubmit(inp.value));
        inp.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter') handleCardTypeSubmit(inp.value);
        });
        setTimeout(() => inp.focus(), 0);
      }
    } else {
      el.querySelectorAll('[data-opt]').forEach(btn => {
        btn.addEventListener('click', () => handleMcAnswer(Number(btn.dataset.opt)));
      });
    }
    const nxtBtn = el.querySelector('#st-next-btn');
    if (nxtBtn) nxtBtn.addEventListener('click', nextQuestion);
    return;
  }

  const q = cur.q;
  const qNum = quiz.idx - quiz.cardTotal + 1;
  const qTotal = total - quiz.cardTotal;
  const chObj = subj?.chapters.find(c => c.key === q.ch);
  const secObj = chObj?.secs?.find(x => x.id === q.sec);
  const untaughtLeft = Math.max(0, E.STUDY.maxUntaught - quiz.untaughtUsed);
  const qTts = getQuestionTtsInfo(q);
  const modeLabelMap = { num: '🔢 數字輸入', order: '🧩 排序題', type: '⌨️ 英文打字', write: '✍️ 手寫生字' };
  const sourceTag = cur.source === 'earlier'
    ? '<span class="st-chip st-src-earlier">🔁 複習舊章</span>'
    : (cur.source === 'wrong' && !quiz.review ? '<span class="st-chip st-src-wrong">📕 錯題複習</span>' : '');

  let fbCls = 'ok';
  let fbHead = '✅ 答對了！太棒了！';
  if (answered) {
    if (quiz.lastOutcome === 'retry_ok') {
      fbCls = 'partial';
      fbHead = '✨ 第二次答對了！（得 0.5 分・已加入錯題本之後再複習）';
    } else if (quiz.lastOutcome === 'self_ok') {
      fbCls = 'partial';
      fbHead = '✅ 自己對答案寫對了！（得 0.5 分）';
    } else if (quiz.lastOutcome === 'wrong') {
      fbCls = 'no';
      fbHead = `❌ 答錯了！正確答案是：${esc(cur.answerText)}`;
    }
  }

  const nextLabel = quiz.stoppedByTime
    ? '結束本回 →'
    : (quiz.idx + 1 < total ? '下一題 →' : '查看結果 →');

  el.innerHTML = `
    <div class="st-wrap">
      <div class="st-topbar">
        <div class="st-topbar-l">
          <button class="st-nav-btn" id="st-quit-quiz">← 離開</button>
          <span class="st-title" style="font-size:21px">${quiz.subjIcon} ${esc(quiz.subjName)}${quiz.review ? '・📕 錯題複習' : `・${E.STUDY.diffStars[quiz.lv]}`}</span>
        </div>
        <div class="st-topbar-r">
          <span class="st-grade-pill" id="st-q-progress">第 ${qNum} / ${qTotal} 題</span>
        </div>
      </div>

      ${renderTimeBarHtml()}
      <div class="st-prog-bar" style="margin-bottom:14px"><i style="width:${pct}%"></i></div>

      ${quiz.fallbackMsg ? `<div class="st-notice">ℹ️ ${esc(quiz.fallbackMsg)}</div>` : ''}

      <div class="st-card">
        <div class="st-q-meta">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <span class="st-chip">${esc(chObj ? chObj.name : q.ch)}${secObj ? `・${esc(secObj.id)} ${esc(secObj.name)}` : (q.sec ? `・${esc(q.sec)}` : '')}</span>
            ${modeLabelMap[cur.mode] ? `<span class="st-chip st-mode-tag">${modeLabelMap[cur.mode]}</span>` : ''}
            ${sourceTag}
          </div>
          <span class="st-chip lv">${E.STUDY.diffStars[q.lv || 1]} ${E.STUDY.diffName[q.lv || 1]}</span>
        </div>

        <div class="st-q-text" id="st-q-text">${cur.mode === 'write' ? writeQuestionHtml(q) : esc(q.q)}</div>

        ${!answered && qTts.preListenText ? `<button class="st-tts-btn" id="st-tts-word">🔊 聽發音</button>` : ''}

        ${!answered && quiz.retryMsg ? `<div class="st-retry-box" id="st-retry-box">${esc(quiz.retryMsg)}</div>` : ''}

        ${renderQuestionBodyHtml(cur, answered, letters)}

        ${!answered && !quiz.review && quiz.attempt === 0 ? `
          <div class="st-q-tools">
            <button class="st-untaught-btn" id="st-untaught-btn" ${untaughtLeft <= 0 ? 'disabled' : ''}>
              ${untaughtLeft > 0 ? `🙋 這題還沒教（剩 ${untaughtLeft} 次）` : '🙋 這題還沒教（本回已達上限）'}
            </button>
          </div>
        ` : ''}

        ${answered ? `
          <div class="st-feedback ${fbCls}">
            <div class="st-fb-head">${fbHead}</div>
            <div class="st-fb-exp">💡 解析：${esc(q.e || '記得再多看一次題目重點喔！')}</div>
            ${quiz.stoppedByTime ? `<div class="st-fb-time-note">🌟 今天這科先到這裡，做得好！</div>` : ''}
            ${(qTts.postAnswerText || q.say) ? `
              <div class="st-fb-tts-row">
                ${qTts.postAnswerText ? `<button class="st-tts-btn" id="st-tts-word" style="margin:0;padding:7px 14px;font-size:15px">🔊 聽發音</button>` : ''}
                ${q.say ? `<button class="st-tts-btn" id="st-tts-say" style="margin:0;padding:7px 14px;font-size:15px">🔊 聽例句</button>` : ''}
              </div>
            ` : ''}
            <button class="btn st-next-btn" id="st-next-btn">${nextLabel}</button>
          </div>
        ` : ''}
      </div>
    </div>
  `;

  el.querySelector('#st-quit-quiz').addEventListener('click', () => {
    stopQuizTimer();
    quiz = null;
    view = 'subject';
    render();
  });
  const ttsWord = el.querySelector('#st-tts-word');
  if (ttsWord) ttsWord.addEventListener('click', () => speakEn(answered ? qTts.postAnswerText : qTts.preListenText));
  const ttsSay = el.querySelector('#st-tts-say');
  if (ttsSay) ttsSay.addEventListener('click', () => speakEn(q.say));

  if (!answered) {
    if (cur.mode === 'num') {
      el.querySelectorAll('[data-numkey]').forEach(btn => {
        btn.addEventListener('click', () => handleNumKey(btn.dataset.numkey));
      });
      el.querySelector('#st-num-submit')?.addEventListener('click', handleNumSubmit);
    } else if (cur.mode === 'order') {
      el.querySelectorAll('[data-order-pool]').forEach(btn => {
        btn.addEventListener('click', () => handleOrderPickPool(Number(btn.dataset.orderPool)));
      });
      el.querySelectorAll('[data-order-slot]').forEach(btn => {
        btn.addEventListener('click', () => handleOrderRemoveSlot(Number(btn.dataset.orderSlot)));
      });
      el.querySelector('#st-order-clear')?.addEventListener('click', handleOrderClear);
      el.querySelector('#st-order-submit')?.addEventListener('click', handleOrderSubmit);
    } else if (cur.mode === 'type') {
      const inp = el.querySelector('#st-type-input');
      const sub = el.querySelector('#st-type-submit');
      if (sub && inp) {
        sub.addEventListener('click', () => handleQuestionTypeSubmit(inp.value));
        inp.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter') handleQuestionTypeSubmit(inp.value);
        });
        setTimeout(() => inp.focus(), 0);
      }
    } else if (cur.mode === 'write') {
      initHandwritingCanvas(cur);
      el.querySelectorAll('[data-hw-clear]').forEach(btn => {
        btn.addEventListener('click', () => clearHwBox(Number(btn.dataset.hwClear)));
      });
      el.querySelector('#st-hw-submit')?.addEventListener('click', handleWriteSubmit);
    } else {
      el.querySelectorAll('[data-opt]').forEach(btn => {
        btn.addEventListener('click', () => handleMcAnswer(Number(btn.dataset.opt)));
      });
    }
  }

  const untBtn = el.querySelector('#st-untaught-btn');
  if (untBtn) untBtn.addEventListener('click', handleUntaught);
  const nxtBtn = el.querySelector('#st-next-btn');
  if (nxtBtn) nxtBtn.addEventListener('click', nextQuestion);
}

function renderResult(el) {
  const r = lastResult;
  if (!r) { view = 'home'; render(); return; }
  const sum = E.getDaySummary(undefined, curData?.subjects);
  const subjRec = sum.bySubj[r.subjId];
  const showDoneBtn = !r.review && r.justFinishedAll && !E.isDoneSummaryShown();
  const resHint = r.isPractice
    ? `💪 這是今天的加練！今日「${esc(r.subjName)}」分數維持第一回的 <b>${subjRec?.firstScore ?? '--'} 分</b>（不影響今日分數）`
    : (sum.allDone
      ? `🎉 今日 ${sum.totalSubjects} 科全部完成！今日總分 <b>${E.formatScoreNum(sum.totalScore)} 分</b>`
      : `今日進度：已完成 ${sum.doneCount} / ${sum.totalSubjects} 科（還差 ${sum.remainCount} 科）`);

  el.innerHTML = `
    <div class="st-wrap">
      <div class="st-topbar">
        <div class="st-topbar-l">
          <h1 class="st-title">${r.subjIcon} ${esc(r.subjName)}・${r.review ? '錯題複習結果' : (r.isPractice ? '加練結果' : '測驗結果')}</h1>
        </div>
      </div>

      ${r.stoppedByTime ? `<div class="st-time-stop-banner" id="st-time-stop-msg">🌟 今天這科先到這裡，做得好！</div>` : ''}

      <div class="st-card st-res-hero">
        ${r.review ? `
          <div class="st-res-score">${r.acc}<small>%</small></div>
          <div class="st-res-meta">
            <span class="st-res-pill">得分 ${fmtPts(r.correct)} / ${r.answered} 題</span>
            <span class="st-res-pill">⏱️ 用時 ${fmtDuration(r.elapsedSec)}</span>
            ${r.clearedCount > 0 ? `<span class="st-res-pill" style="background:#defbe6;color:#1f8743">🎉 ${r.clearedCount} 題移出錯題本！</span>` : ''}
          </div>
          <div class="st-sum-hint" id="st-res-hint" style="margin-top:8px">錯題複習不計入今日科目分數</div>
        ` : (r.lightEmpty ? `
          <div class="st-res-score" id="st-result-score">100<small> 分</small></div>
          <div class="st-res-meta">
            <span class="st-res-pill">考前輕量複習：本科目前沒有錯題與待複習卡片！</span>
          </div>
          <div class="st-sum-hint" id="st-res-hint" style="margin-top:8px">${resHint}</div>
        ` : `
          <div class="st-res-score" id="st-result-score">${r.calc.score}<small> 分</small></div>
          <div class="st-res-meta">
            <span class="st-res-pill">得分 ${fmtPts(r.correct)} / ${r.answered} 題（${r.calc.acc}%）</span>
            <span class="st-res-pill">⏱️ 用時 ${fmtDuration(r.elapsedSec)}</span>
            ${r.cardTotal > 0 ? `<span class="st-res-pill" style="background:#eef7ff;color:#2366b8">📝 背誦 ${r.cardCorrect}/${r.cardTotal} ＋ 做題 ${fmtPts(r.qCorrect)}/${r.qAnswered}</span>` : ''}
            <span class="st-res-pill">${E.STUDY.diffStars[r.lv]} ${E.STUDY.diffName[r.lv]} ×${r.calc.mul}</span>
            ${r.calc.bonus > 0 ? `<span class="st-res-pill" style="background:#fff3cc;color:#a85e00">⭐ 挑戰加分 +${r.calc.bonus}</span>` : ''}
            ${r.untaught > 0 ? `<span class="st-res-pill">🙋 略過未教 ${r.untaught} 題（不計分）</span>` : ''}
          </div>
          <div class="st-sum-hint" id="st-res-hint" style="margin-top:8px">${resHint}</div>
        `)}

        <div class="st-home-actions" style="margin-top:16px">
          ${showDoneBtn
            ? '<button class="btn study-btn-green" id="st-res-done">🎉 今日學習完成！查看總結 →</button>'
            : '<button class="btn" id="st-res-home">📚 回學習首頁</button>'}
          <button class="btn ghost" id="st-res-again">🔄 再加練一回</button>
        </div>
      </div>

      ${r.wrongList.length > 0 ? `
        <div class="st-card">
          <div class="st-sec-title"><span>❌ 本回錯題紀錄與解析（${r.wrongList.length} 項）</span></div>
          ${r.wrongList.map((w, i) => w.isCard ? `
            <div class="st-wrong-item">
              <div class="wi-q">${i + 1}. <span class="st-chip st-card-tag" style="font-size:12px;padding:2px 8px;margin-right:4px">📝 背誦</span>${esc(w.card.front)}</div>
              <div class="wi-ans" style="color:#c42346">你的答案：${esc(w.chosen)}　｜　<span style="color:#197a3c">正確答案：${esc(w.correct)}</span></div>
              <div class="wi-exp">📖 原句／提示：${esc(w.card.hint || w.correct)}（明天會再考一次）</div>
            </div>
          ` : `
            <div class="st-wrong-item">
              <div class="wi-q">${i + 1}. ${esc(w.q.q)}${w.secondTryOk ? ' <span class="st-chip" style="font-size:11px;padding:2px 7px;background:#fff4d4;color:#a85e00">第二次答對 0.5 分</span>' : ''}</div>
              <div class="wi-ans" style="color:#c42346">你的答案：${esc(w.chosen)}　｜　<span style="color:#197a3c">正確答案：${esc(w.correct)}</span></div>
              <div class="wi-exp">💡 ${esc(w.q.e || '多練習一次就會記住了！')}</div>
            </div>
          `).join('')}
        </div>
      ` : `
        <div class="st-card" style="text-align:center;font-size:18px;font-weight:800;color:#1f8743">
          🌟 太厲害了，這回完全沒有錯題！
        </div>
      `}
    </div>
  `;

  const doneBtn = el.querySelector('#st-res-done');
  if (doneBtn) {
    doneBtn.addEventListener('click', () => {
      E.markDoneSummaryShown();
      view = 'done';
      render();
    });
  }
  const homeBtn = el.querySelector('#st-res-home');
  if (homeBtn) homeBtn.addEventListener('click', () => { view = 'home'; render(); });
  el.querySelector('#st-res-again').addEventListener('click', () => openSubjectView(r.subjId));
}

function renderDoneSummary(el) {
  const sum = E.getDaySummary(undefined, curData?.subjects);
  const hasSv = Boolean(hooks.getSave());
  const spins = sum.earnedSpins;

  el.innerHTML = `
    <div class="st-wrap st-done-wrap">
      <div class="st-card st-done-card">
        <div class="st-done-ic">🎉</div>
        <h1 class="st-done-title">今日學習完成！</h1>
        <div class="st-done-score" id="st-done-score">最後評分 <b>${E.formatScoreNum(sum.totalScore)}</b> 分</div>
        <div class="st-done-subjs">
          ${curData.subjects.map(s => {
            const rec = sum.bySubj[s.id];
            return `
              <div class="st-done-subj">
                <span>${s.icon} ${esc(s.name)}</span>
                <b>${rec.done ? `${rec.firstScore} 分` : '--'}</b>
              </div>
            `;
          }).join('')}
        </div>
        <div class="st-done-slot-note" id="st-done-slot-note">
          營地的星光小瑪莉可以轉 <b>${spins}</b> 次${spins < 2 ? `（總分達 ${SLOT.pass} 分可轉 2 次）` : ''}
        </div>
        <div class="st-home-actions" style="margin-top:18px">
          <button class="btn study-btn-green" id="st-done-camp">${hasSv ? '⛺ 回營地' : '🏠 回標題'}</button>
          <button class="btn ghost" id="st-done-home">📚 回學習首頁</button>
        </div>
      </div>
    </div>
  `;

  el.querySelector('#st-done-camp').addEventListener('click', () => {
    closeStudy();
    if (hooks.getSave()) hooks.goCamp();
    else hooks.goTitle();
  });
  el.querySelector('#st-done-home').addEventListener('click', () => {
    view = 'home';
    render();
  });
}

// ================= 家長專區「📚 學習」分頁 =================
export async function renderParentStudy(container) {
  const scrollHost = container.closest('.pcard') || container.parentElement;
  const prevScrollTop = scrollHost ? scrollHost.scrollTop : 0;
  const st = E.getState();
  const grade = st.grade || 5;
  container.innerHTML = `<div class="pstat">載入學習資料中…</div>`;
  const [data, cards] = await Promise.all([E.loadGradeData(grade), E.loadGradeCards(grade)]);
  const sum = E.getDaySummary(undefined, data.subjects);
  const timeStats = E.getTimeStats(14);
  const slot = getSlotStatus(sum);
  const exams = E.getExams(grade);
  const activeExam = E.getActiveExam(grade);
  const nextExam = E.getNextExam(grade);
  const customExams = E.hasCustomExams(grade);
  if (parentExpandedExamIdx >= exams.length) parentExpandedExamIdx = -1;
  if (!data.subjects.some(s => s.id === parentExamScopeSubj)) {
    parentExamScopeSubj = data.subjects[0]?.id || 'chi';
  }
  const cardStatsBySubj = new Map(data.subjects.map(s => [s.id, E.getCardStatsBySubject(cards, s.id)]));
  const pushCfg = Push.loadPushConfig();
  const pushQueueLen = Push.getPendingQueue().length;

  const secSubjs = data.subjects.filter(s => s.chapters.some(c => c.secs && c.secs.length > 0));
  if (!parentSubjFilter || !data.subjects.some(s => s.id === parentSubjFilter)) {
    parentSubjFilter = secSubjs[0]?.id || data.subjects[0].id;
  }
  const activeSubj = data.subjects.find(s => s.id === parentSubjFilter) || data.subjects[0];
  const chNameMap = new Map();
  for (const s of data.subjects) {
    for (const c of s.chapters) chNameMap.set(c.key, `${s.name}・${c.name}`);
  }
  const shortFront = (s) => {
    const t = String(s || '').replace(/\s+/g, ' ').trim();
    return t.length > 34 ? t.slice(0, 34) + '…' : t;
  };
  const examStatusHtml = activeExam
    ? `<small style="color:#d63b64;font-weight:900">🔥 正在「${esc(activeExam.exam.name)}」考前複習期（倒數 ${activeExam.daysLeft} 天）：D-10~D-4 分段主攻、D-3~D-2 全範圍模擬、D-1 輕量 3 分鐘</small>`
    : (nextExam
      ? `<small style="color:#6a4fa3">距離「${esc(nextExam.exam.name)}」還有 ${nextExam.daysLeft} 天（考前 ${E.STUDY.examDays} 天自動進入段考複習期）</small>`
      : `<small style="color:#8a7aa8">尚未設定未來考試日期（考前 ${E.STUDY.examDays} 天自動進入段考複習期，開放範圍章節並停加新背誦卡）</small>`);

  const summarizeScope = (ex) => {
    const parts = [];
    let totalCh = 0;
    for (const s of data.subjects) {
      const cnt = Array.isArray(ex.scope?.[s.id]) ? ex.scope[s.id].length : 0;
      if (cnt > 0) {
        parts.push(`${s.name} ${cnt} 章`);
        totalCh += cnt;
      }
    }
    return { totalCh, text: parts.length ? parts.join('・') : '尚未勾選考試範圍' };
  };

  container.innerHTML = `
    <div class="pstat" id="ps-summary-stat">
      目前年級：<b>${st.grade ? (st.grade === 7 ? '國一' : '小五') : '尚未選擇'}</b>　今日完成 <b>${sum.doneCount} / ${sum.totalSubjects}</b> 科
      ${sum.allDone ? `　今日總分 <b>${E.formatScoreNum(sum.totalScore)} 分</b>` : ''}<br>
      每天總用時：今日 <b>${timeStats.todayMin} 分鐘</b>${timeStats.avgDailySec !== null ? `（近 14 天平均 <b>${fmtDuration(timeStats.avgDailySec)}</b>）` : ''}・建議 30 分鐘<br>
      星光小瑪莉：<b>${slot.rev ? `可抽 ${slot.rev.spins} 次（已抽 ${slot.rev.used} 次，剩 ${slot.left} 次）` : (sum.allDone ? `可抽 ${sum.earnedSpins} 次` : '尚未完成今日學習（0 次）')}</b>
    </div>

    <div class="prow">
      <span>年級設定<small>切換小五或國一的題庫</small></span>
      <select id="ps-grade" style="font:inherit;padding:5px 8px;border-radius:8px;border:1px solid #cbbfe0">
        <option value="5" ${grade === 5 ? 'selected' : ''}>小五</option>
        <option value="7" ${grade === 7 ? 'selected' : ''}>國一</option>
      </select>
    </div>

    <div class="prow">
      <span>出發前須完成今日學習<small>開啟時，今天 5 科都做完才能按營地「出發！」</small></span>
      <input type="checkbox" id="ps-lock" ${st.settings.studyLock ? 'checked' : ''} style="width:22px;height:22px">
    </div>

    <div class="prow">
      <span>獎勵小遊戲規則<small>每科只採第一回分數，5 科完成自動同步至星光小瑪莉</small></span>
      <b>小瑪莉：5 科完成抽 1 次、總分 ≥ ${SLOT.pass} 分抽 2 次</b>
    </div>

    <div class="sec" id="ps-exams-sec">📅 段考日期與範圍設定（${grade === 7 ? '國一' : '小五'}）</div>
    <div class="st-p-sec-box" id="ps-exams-box">
      <div style="margin-bottom:8px">${examStatusHtml}</div>
      ${exams.length === 0 ? '<small style="display:block;color:#8a7aa8;margin-bottom:8px">目前沒有考試設定，可點下方新增考試。</small>' : ''}
      ${exams.map((ex, idx) => {
        const sumScope = summarizeScope(ex);
        const expanded = parentExpandedExamIdx === idx;
        const diff = ex.date ? E.daysSince(E.currentDay(), ex.date) : null;
        const isThisActive = activeExam && activeExam.exam.id === ex.id && activeExam.exam.date === ex.date;
        const statusTag = isThisActive
          ? `<span class="st-ex-badge active">🔥 倒數 ${diff} 天・複習中</span>`
          : (diff !== null && diff > E.STUDY.examDays
            ? `<span class="st-ex-badge">倒數 ${diff} 天</span>`
            : (diff !== null && diff < 0
              ? '<span class="st-ex-badge past">已結束</span>'
              : ''));
        const scopeSubj = data.subjects.find(s => s.id === parentExamScopeSubj) || data.subjects[0];
        const curScopeSet = new Set(ex.scope?.[scopeSubj.id] || []);
        return `
          <div class="st-p-exam-card ${isThisActive ? 'active' : ''}" data-ps-exam-idx="${idx}" data-ps-exam-id="${esc(ex.id)}">
            <div class="st-p-exam-row">
              <input type="text" class="st-p-exam-name" data-ps-ex-name="${idx}" value="${esc(ex.name)}" placeholder="考試名稱" maxlength="20">
              <input type="date" class="st-p-exam-date" data-ps-ex-date="${idx}" value="${esc(ex.date)}">
              ${statusTag}
              <button class="mini alt" type="button" data-ps-ex-toggle="${idx}" style="padding:4px 9px;font-size:12px">
                ${expanded ? '收合範圍 ▴' : `範圍 (${sumScope.totalCh}) ▾`}
              </button>
              <button class="mini gray" type="button" data-ps-ex-del="${idx}" style="color:#666;padding:4px 8px;font-size:12px">刪除</button>
            </div>
            <div class="st-p-exam-summary">範圍：${esc(sumScope.text)}</div>
            ${expanded ? `
              <div class="st-p-exam-scope" data-ps-ex-scope="${idx}">
                <div class="st-p-exam-subjs">
                  ${data.subjects.map(s => {
                    const cnt = (ex.scope?.[s.id] || []).length;
                    return `
                      <button type="button" class="st-p-subj-pill ${s.id === scopeSubj.id ? 'on' : ''}" data-ps-ex-subj="${idx}:${s.id}">
                        ${s.icon} ${esc(s.name)}${cnt > 0 ? ` (${cnt})` : ''}
                      </button>
                    `;
                  }).join('')}
                </div>
                <div class="st-p-exam-tools">
                  <small style="color:#7a6a99">勾選「${esc(scopeSubj.name)}」這次考試範圍章節（可複選）：</small>
                  <span>
                    <button type="button" class="mini alt" data-ps-ex-all="${idx}:${scopeSubj.id}" style="padding:3px 8px;font-size:12px">全選</button>
                    <button type="button" class="mini gray" data-ps-ex-none="${idx}:${scopeSubj.id}" style="color:#555;padding:3px 8px;font-size:12px">清空</button>
                  </span>
                </div>
                <div class="st-p-exam-chs">
                  ${scopeSubj.chapters.map(ch => {
                    const checked = curScopeSet.has(ch.key);
                    return `
                      <label class="st-sec-chip ${checked ? 'on' : ''}" style="padding:4px 9px;font-size:12px">
                        <input type="checkbox" data-ps-ex-ch="${idx}:${scopeSubj.id}:${esc(ch.key)}" ${checked ? 'checked' : ''}>
                        <span>${esc(ch.name)}</span>
                      </label>
                    `;
                  }).join('')}
                </div>
              </div>
            ` : ''}
          </div>
        `;
      }).join('')}
      <div class="st-push-actions" style="margin-top:8px">
        <button class="mini alt" type="button" id="ps-exam-add">＋ 新增考試</button>
        ${customExams ? '<button class="mini gray" type="button" id="ps-exam-reset" style="color:#555">恢復預設清單</button>' : ''}
      </div>
    </div>

    <div class="sec">📊 各科近 7 天答對率、平均用時與今日分數</div>
    <table class="st-p-table" id="ps-subj-table">
      <thead><tr><th>科目</th><th>今日分數</th><th>平均用時</th><th>7 天答對率</th><th>錯題本</th></tr></thead>
      <tbody>
        ${data.subjects.map(s => {
          const stat = E.get7DayStats(s.id);
          const td = sum.bySubj[s.id];
          const wc = E.countWrongBySubject(s.id);
          const ts = timeStats.bySubj[s.id];
          return `<tr>
            <td><b>${s.icon} ${esc(s.name)}</b></td>
            <td>${td.done ? `${td.firstScore} 分` : '未做'}</td>
            <td>${ts && ts.avgRoundSec !== null ? fmtDuration(ts.avgRoundSec) : '--'}</td>
            <td>${stat.acc !== null ? `${stat.acc}% (${stat.n}題)` : '--'}</td>
            <td>${wc} 題</td>
          </tr>`;
        }).join('')}
      </tbody>
    </table>

    <div class="sec" id="ps-cards-sec">📝 各科背誦卡進度（間隔複習）</div>
    <table class="st-p-table" id="ps-cards-table">
      <thead><tr><th>科目</th><th>總卡數</th><th>已學</th><th>熟練 (Lv≥4)</th><th>今日到期</th></tr></thead>
      <tbody>
        ${data.subjects.map(s => {
          const cs = cardStatsBySubj.get(s.id);
          return `<tr data-ps-card-row="${s.id}">
            <td><b>${s.icon} ${esc(s.name)}</b></td>
            <td>${cs.total}</td>
            <td>${cs.learned}</td>
            <td>${cs.mastered}</td>
            <td>${cs.dueToday > 0 ? `<b style="color:#d94880">${cs.dueToday}</b>` : '0'}</td>
          </tr>`;
        }).join('')}
      </tbody>
    </table>
    <div class="st-p-sec-box" id="ps-forgot-box">
      <div style="font-size:13px;font-weight:900;color:#6a4fa3;margin-bottom:6px">🔁 各科最常忘的 5 張卡（依答錯次數）</div>
      ${data.subjects.some(s => cardStatsBySubj.get(s.id).mostForgotten.length > 0)
        ? data.subjects.map(s => {
            const list = cardStatsBySubj.get(s.id).mostForgotten;
            if (!list.length) return '';
            return `
              <div class="st-p-ch-block" data-ps-forgot-subj="${s.id}">
                <b style="font-size:13px">${s.icon} ${esc(s.name)}</b>
                ${list.map((item, idx) => `
                  <div class="st-p-forgot-item">
                    <span>${idx + 1}. ${esc(shortFront(item.card.front))} → <b>${esc(item.card.answer)}</b></span>
                    <span class="st-forgot-cnt">錯 ${item.w} 次・Lv.${item.box}</span>
                  </div>
                `).join('')}
              </div>
            `;
          }).join('')
        : '<small style="color:#8a7aa8">目前還沒有答錯的背誦卡紀錄。</small>'}
    </div>

    <div class="sec">📌 各科目前章節（較早章節須家長確認）</div>
    <div class="st-p-sec-box">
      <small style="display:block;color:#8a7aa8;margin-bottom:6px">孩子可自由選「目前章節」、「前一章」及之後的章節；選更早章節需輸入家長密碼（系統交錯複習會自動抽 25% 較早章節，不需密碼）。</small>
      ${data.subjects.map(s => {
        const curIdx = E.getCurrentChapterIndex(s, grade);
        const curCh = s.chapters[curIdx];
        const manual = E.getManualCurrentChapter(s.id, grade);
        const hasSecs = s.chapters.some(c => c.secs && c.secs.length > 0);
        return `
          <div class="prow" style="padding:5px 0">
            <span><b>${s.icon} ${esc(s.name)}</b></span>
            <select data-ps-cur-subj="${s.id}" style="max-width:66%;font:inherit;font-size:13px;padding:4px 6px;border-radius:8px;border:1px solid #cbbfe0">
              ${hasSecs ? `<option value="" ${!manual ? 'selected' : ''}>自動（依已教節次：${esc(curCh?.name || '')}）</option>` : ''}
              ${s.chapters.map((ch, idx) => `
                <option value="${esc(ch.key)}" ${(manual ? manual === ch.key : (!hasSecs && idx === curIdx)) ? 'selected' : ''}>${esc(ch.name)}</option>
              `).join('')}
            </select>
          </div>
        `;
      }).join('')}
    </div>

    <div class="sec">📘 教學進度（依節次控制出題範圍）</div>
    <div class="prow" style="border:0;padding:4px 0">
      <span>檢視科目</span>
      <select id="ps-subj" style="font:inherit;padding:4px 8px;border-radius:8px;border:1px solid #cbbfe0">
        ${data.subjects.map(s => `<option value="${s.id}" ${s.id === activeSubj.id ? 'selected' : ''}>${s.icon} ${esc(s.name)}${s.chapters.some(c => c.secs?.length) ? '（含節次）' : ''}</option>`).join('')}
      </select>
    </div>
    <div class="st-p-sec-box">
      ${activeSubj.chapters.some(c => c.secs && c.secs.length)
        ? activeSubj.chapters.filter(c => c.secs && c.secs.length).map(ch => {
            const taughtSet = new Set(E.getTaughtSecs(ch));
            return `
              <div class="st-p-ch-block">
                <b style="font-size:14px">${esc(ch.name)}</b>
                <div class="st-secs-wrap" style="border:0;margin-top:6px;padding-top:0">
                  ${ch.secs.map(sec => {
                    const on = taughtSet.has(sec.id);
                    return `
                      <label class="st-sec-chip ${on ? 'on' : ''}" style="padding:4px 9px;font-size:13px">
                        <input type="checkbox" data-ps-sec-ch="${ch.key}" data-ps-sec-id="${sec.id}" ${on ? 'checked' : ''}>
                        <span>${esc(sec.id)} ${esc(sec.name)}</span>
                      </label>
                    `;
                  }).join('')}
                </div>
              </div>
            `;
          }).join('')
        : `<small style="color:#8a7aa8">「${esc(activeSubj.name)}」各章無細分節次，出題皆為整章範圍（共 ${activeSubj.chapters.length} 章）。</small>`}
    </div>

    <div class="sec">🙋 待學清單（${st.pendingLearn.length} 題，3 天內不出）</div>
    <div>
      ${st.pendingLearn.length === 0
        ? '<small style="color:#8a7aa8">目前沒有標記「還沒教」的題目。</small>'
        : st.pendingLearn.map(item => `
            <div class="st-p-pend-item ${item.suspicious ? 'sus' : ''}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px">
                <span>
                  <b>${esc(chNameMap.get(item.ch) || `${item.s}-${item.ch}`)}</b>
                  ${item.sec ? `（${esc(item.sec)}）` : ''}
                  <small style="color:#8a7aa8">${esc(item.day)}</small>
                  ${item.suspicious ? `<span class="st-sus-tag">⚠️ 曾答對 ${item.prevCorrect} 次</span>` : ''}
                </span>
                <button class="mini gray" data-ps-del="${esc(item.id)}" style="color:#555;padding:3px 8px;font-size:12px">移除</button>
              </div>
              <div>${esc(item.q)}</div>
            </div>
          `).join('')}
    </div>

    <div class="sec" id="ps-push-sec">📣 家長通知推播設定</div>
    <div class="st-p-sec-box st-push-box">
      <small style="display:block;color:#7a6a99;margin-bottom:8px">設定專屬 Apps Script 網址與共用密碼（僅存本機）；5 科完成時自動回報，未設網址則不傳送。</small>
      <label class="st-push-lbl">推播網址（Apps Script /exec URL）
        <input type="url" id="ps-push-url" class="st-push-input" value="${esc(pushCfg.url)}" placeholder="https://script.google.com/macros/s/.../exec" autocomplete="off" spellcheck="false">
      </label>
      <label class="st-push-lbl">共用密碼（SHARED_KEY）
        <input type="password" id="ps-push-key" class="st-push-input" value="${esc(pushCfg.sharedKey)}" placeholder="填入 Apps Script 指令碼屬性的 SHARED_KEY" autocomplete="off">
      </label>
      <div class="st-push-actions">
        <button class="mini alt" id="ps-push-save" type="button">儲存設定</button>
        <button class="mini" id="ps-push-test" type="button">測試送出</button>
        ${pushQueueLen > 0 ? `<span class="st-push-queue-tag" id="ps-push-qcnt">待重送 ${pushQueueLen} 筆</span>` : ''}
      </div>
      <div class="st-push-msg" id="ps-push-msg"></div>
    </div>

    <div class="prow" style="margin-top:10px;border-top:1px dashed #e4dcef">
      <span>清除今天學習紀錄<small>僅清除今天的作答分數（測試用）</small></span>
      <button class="mini" data-ps="clearToday">清除今天</button>
    </div>
  `;

  container.querySelector('#ps-grade').addEventListener('change', async (ev) => {
    const g = Number(ev.target.value);
    E.setGrade(g);
    curData = null;
    curCards = null;
    parentSubjFilter = '';
    parentExpandedExamIdx = -1;
    hooks.onUnlockChange();
    await renderParentStudy(container);
  });
  container.querySelectorAll('[data-ps-ex-name]').forEach(inp => {
    inp.addEventListener('change', () => {
      const idx = Number(inp.dataset.psExName);
      E.updateExam(grade, idx, { name: inp.value.trim() || '段考' });
      renderParentStudy(container);
    });
  });
  container.querySelectorAll('[data-ps-ex-date]').forEach(inp => {
    inp.addEventListener('change', () => {
      const idx = Number(inp.dataset.psExDate);
      E.updateExam(grade, idx, { date: inp.value });
      renderParentStudy(container);
    });
  });
  container.querySelectorAll('[data-ps-ex-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.psExToggle);
      parentExpandedExamIdx = parentExpandedExamIdx === idx ? -1 : idx;
      renderParentStudy(container);
    });
  });
  container.querySelectorAll('[data-ps-ex-del]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.psExDel);
      E.removeExam(grade, idx);
      if (parentExpandedExamIdx === idx) parentExpandedExamIdx = -1;
      else if (parentExpandedExamIdx > idx) parentExpandedExamIdx--;
      renderParentStudy(container);
    });
  });
  container.querySelectorAll('[data-ps-ex-subj]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [idxStr, sid] = btn.dataset.psExSubj.split(':');
      parentExpandedExamIdx = Number(idxStr);
      parentExamScopeSubj = sid;
      renderParentStudy(container);
    });
  });
  container.querySelectorAll('[data-ps-ex-ch]').forEach(chk => {
    chk.addEventListener('change', () => {
      const parts = chk.dataset.psExCh.split(':');
      const idx = Number(parts[0]);
      const sid = parts[1];
      const chKey = parts.slice(2).join(':');
      const list = E.getExams(grade);
      const ex = list[idx];
      if (!ex) return;
      const curSet = new Set(ex.scope?.[sid] || []);
      if (chk.checked) curSet.add(chKey);
      else curSet.delete(chKey);
      const subjObj = data.subjects.find(s => s.id === sid);
      const ordered = subjObj
        ? subjObj.chapters.map(c => c.key).filter(k => curSet.has(k))
        : [...curSet];
      E.updateExam(grade, idx, { scope: { ...ex.scope, [sid]: ordered } });
      renderParentStudy(container);
    });
  });
  container.querySelectorAll('[data-ps-ex-all]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [idxStr, sid] = btn.dataset.psExAll.split(':');
      const idx = Number(idxStr);
      const list = E.getExams(grade);
      const ex = list[idx];
      const subjObj = data.subjects.find(s => s.id === sid);
      if (!ex || !subjObj) return;
      E.updateExam(grade, idx, { scope: { ...ex.scope, [sid]: subjObj.chapters.map(c => c.key) } });
      renderParentStudy(container);
    });
  });
  container.querySelectorAll('[data-ps-ex-none]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [idxStr, sid] = btn.dataset.psExNone.split(':');
      const idx = Number(idxStr);
      const list = E.getExams(grade);
      const ex = list[idx];
      if (!ex) return;
      E.updateExam(grade, idx, { scope: { ...ex.scope, [sid]: [] } });
      renderParentStudy(container);
    });
  });
  const addExamBtn = container.querySelector('#ps-exam-add');
  if (addExamBtn) {
    addExamBtn.addEventListener('click', () => {
      const nextList = E.addExam(grade, {});
      parentExpandedExamIdx = nextList.length - 1;
      renderParentStudy(container);
    });
  }
  const resetExamBtn = container.querySelector('#ps-exam-reset');
  if (resetExamBtn) {
    resetExamBtn.addEventListener('click', () => {
      E.resetExamsToDefault(grade);
      parentExpandedExamIdx = -1;
      renderParentStudy(container);
    });
  }
  container.querySelector('#ps-lock').addEventListener('change', (ev) => {
    E.updateSettings({ studyLock: ev.target.checked });
    hooks.onUnlockChange();
    renderParentStudy(container);
  });
  container.querySelector('#ps-subj').addEventListener('change', (ev) => {
    parentSubjFilter = ev.target.value;
    renderParentStudy(container);
  });
  container.querySelectorAll('[data-ps-cur-subj]').forEach(sel => {
    sel.addEventListener('change', () => {
      E.setCurrentChapter(sel.dataset.psCurSubj, sel.value, grade);
      renderParentStudy(container);
    });
  });
  container.querySelectorAll('[data-ps-sec-ch]').forEach(chk => {
    chk.addEventListener('change', () => {
      const ch = activeSubj.chapters.find(c => c.key === chk.dataset.psSecCh);
      if (ch) E.setTaughtSec(ch, chk.dataset.psSecId, chk.checked, activeSubj.chapters);
      renderParentStudy(container);
    });
  });
  container.querySelectorAll('[data-ps-del]').forEach(btn => {
    btn.addEventListener('click', () => {
      E.removePending(btn.dataset.psDel);
      renderParentStudy(container);
    });
  });
  const pushUrlEl = container.querySelector('#ps-push-url');
  const pushKeyEl = container.querySelector('#ps-push-key');
  const pushMsgEl = container.querySelector('#ps-push-msg');
  const savePushFromInputs = (silent = false) => {
    const saved = Push.savePushConfig({
      url: pushUrlEl ? pushUrlEl.value : '',
      sharedKey: pushKeyEl ? pushKeyEl.value : '',
    });
    if (!silent && pushMsgEl) {
      pushMsgEl.className = 'st-push-msg ok';
      pushMsgEl.textContent = saved.url ? '✅ 已儲存推播設定到本機' : '✅ 已清除推播網址（目前停用自動回報）';
    }
    return saved;
  };
  if (pushUrlEl) pushUrlEl.addEventListener('change', () => savePushFromInputs(true));
  if (pushKeyEl) pushKeyEl.addEventListener('change', () => savePushFromInputs(true));
  const pushSaveBtn = container.querySelector('#ps-push-save');
  if (pushSaveBtn) pushSaveBtn.addEventListener('click', () => savePushFromInputs(false));
  const pushTestBtn = container.querySelector('#ps-push-test');
  if (pushTestBtn) {
    pushTestBtn.addEventListener('click', async () => {
      const cfg = savePushFromInputs(true);
      pushTestBtn.disabled = true;
      if (pushMsgEl) {
        pushMsgEl.className = 'st-push-msg';
        pushMsgEl.textContent = '連線測試中…';
      }
      const res = await Push.sendTestReport(cfg);
      pushTestBtn.disabled = false;
      if (pushMsgEl) {
        pushMsgEl.className = res.ok ? 'st-push-msg ok' : 'st-push-msg err';
        pushMsgEl.textContent = res.ok ? `✅ ${res.message}` : `❌ ${res.error}`;
      }
      if (res.ok) Push.flushReportQueue().catch(() => {});
    });
  }
  container.querySelector('[data-ps="clearToday"]').addEventListener('click', () => {
    E.clearTodayRecord();
    Push.clearSentRecordForDay(grade);
    hooks.onUnlockChange();
    renderParentStudy(container);
  });
  if (scrollHost && prevScrollTop > 0) {
    scrollHost.scrollTop = prevScrollTop;
  }
}
