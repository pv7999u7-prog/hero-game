// 每日學習 UI 與流程控制（選年級、學習首頁、科目／章節／節次／難度、作答、結果、錯題複習、家長學習分頁）
import * as E from './engine.js';
import * as Push from './push.js';
import { SLOT, reviewInfo, spinsLeft } from '../progress.js?v=20261212f';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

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

function formatExamBanner(activeExam) {
  if (!activeExam) return '';
  const name = activeExam.exam?.name || '段考';
  const d = activeExam.daysLeft;
  return d > 0
    ? `📅 ${name}倒數 ${d} 天・考前複習中`
    : `📅 ${name}倒數 0 天（今天考試）・考前複習中`;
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
  // 暴露除錯與自動化測試介面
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
  };
  // 若有前次傳送失敗的學習回報佇列，開機時自動重送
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
  curSubjId = subjId;
  roundEarlierApproved = false;
  pinModal = null;
  const subj = curData.subjects.find(s => s.id === subjId);
  const curIdx = E.getCurrentChapterIndex(subj, curData.grade);
  const examScope = E.getExamScopeForSubject(subjId, curData.grade);
  const inScopeChs = (subj?.chapters || []).filter(c => examScope.has(c.key));
  if (inScopeChs.length > 0) {
    selectedChKeys = new Set(inScopeChs.map(c => c.key));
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

function prepareDisplayQuestion(q) {
  if (q.t === 'tf') {
    return { isCard: false, q, opts: q.o.slice(), correctIdx: q.a };
  }
  const sh = shuffleWithCorrect(q.o, q.a);
  return { isCard: false, q, opts: sh.opts, correctIdx: sh.correctIdx };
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
  };
}

function normSpell(s) {
  return String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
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
    const items = wList.slice(0, E.STUDY.roundSize).map(x => prepareDisplayQuestion(x.q));
    quiz = {
      review: true,
      subjId: curSubjId,
      subjName: subj.name,
      subjIcon: subj.icon,
      lv: 1,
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
      pickedIdx: null,
      answeredNow: false,
      typedInput: '',
      lastTypeOk: false,
      lastCardRes: null,
      wrongList: [],
      clearedCount: 0,
      fallbackMsg: '',
    };
  } else {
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
    const picked = E.pickQuestions(curData, curSubjId, [...selectedChKeys], selectedLv, E.STUDY.roundSize);
    if (!picked.questions.length) {
      showNoticeToast('目前選擇的範圍沒有可用題目，請勾選更多章節或節次！');
      return;
    }
    // 每科每天第一回做題前先出 3~5 張背誦卡（段考複習期 10 天內不加新卡、優先複習考試範圍上限 8 張）
    const cardPick = E.pickCardsForRound(curCards, curData, curSubjId, curData.grade);
    const cardItems = cardPick.cards.map(prepareDisplayCard);
    const qItems = picked.questions.map(prepareDisplayQuestion);

    // 家長確認只對這一回有效，開始本回做題即消耗
    roundEarlierApproved = false;
    pinModal = null;
    quiz = {
      review: false,
      subjId: curSubjId,
      subjName: subj.name,
      subjIcon: subj.icon,
      lv: selectedLv,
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
      pickedIdx: null,
      answeredNow: false,
      typedInput: '',
      lastTypeOk: false,
      lastCardRes: null,
      wrongList: [],
      clearedCount: 0,
      fallbackMsg: picked.fallbackMsg,
    };
  }

  view = 'quiz';
  render();
}

function handleAnswer(optIdx) {
  if (!quiz || quiz.answeredNow || quiz.pickedIdx !== null) return;
  const cur = quiz.items[quiz.idx];
  quiz.pickedIdx = optIdx;
  quiz.answeredNow = true;
  const ok = optIdx === cur.correctIdx;
  quiz.answered++;
  if (ok) quiz.correct++;

  if (cur.isCard) {
    quiz.cardAnswered++;
    if (ok) quiz.cardCorrect++;
    else {
      quiz.wrongList.push({
        isCard: true,
        card: cur.card,
        chosen: cur.opts[optIdx],
        correct: cur.card.answer,
      });
    }
    quiz.lastCardRes = E.recordCardAnswer(cur.card, ok);
  } else {
    quiz.qAnswered++;
    if (ok) quiz.qCorrect++;
    else {
      quiz.wrongList.push({
        isCard: false,
        q: cur.q,
        chosen: cur.opts[optIdx],
        correct: cur.opts[cur.correctIdx],
      });
    }
    const res = E.recordAnswer(cur.q, ok);
    if (res.clearedFromWrongBook) quiz.clearedCount++;
  }
  const postTts = cur.isCard
    ? getCardTtsInfo(cur.card).postAnswerText
    : getQuestionTtsInfo(cur.q).postAnswerText;
  if (postTts) speakEn(postTts);
  render();
}

function handleTypeSubmit(rawText) {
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
  quiz.answeredNow = true;
  quiz.answered++;
  quiz.cardAnswered++;
  if (ok) {
    quiz.correct++;
    quiz.cardCorrect++;
  } else {
    quiz.wrongList.push({
      isCard: true,
      card: cur.card,
      chosen: typed,
      correct: cur.card.answer,
    });
  }
  quiz.lastCardRes = E.recordCardAnswer(cur.card, ok);
  const postTts = getCardTtsInfo(cur.card).postAnswerText;
  if (postTts) speakEn(postTts);
  render();
}

function handleUntaught() {
  if (!quiz || quiz.review || quiz.answeredNow || quiz.pickedIdx !== null) return;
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

  // 從候補池抽一題補上；若沒有候補題就直接移除這題，計分只算有作答的題目
  const replacement = quiz.reserve.shift();
  if (replacement) {
    quiz.items[quiz.idx] = prepareDisplayQuestion(replacement);
  } else {
    quiz.items.splice(quiz.idx, 1);
    if (quiz.idx >= quiz.items.length) {
      finishQuiz();
      return;
    }
  }
  render();
}

function nextQuestion() {
  if (!quiz) return;
  if (quiz.idx + 1 < quiz.items.length) {
    quiz.idx++;
    quiz.pickedIdx = null;
    quiz.answeredNow = false;
    quiz.typedInput = '';
    quiz.lastTypeOk = false;
    quiz.lastCardRes = null;
    render();
  } else {
    finishQuiz();
  }
}

function finishQuiz() {
  if (!quiz) return;
  if (quiz.review) {
    const acc = quiz.answered > 0 ? Math.round((quiz.correct / quiz.answered) * 1000) / 10 : 0;
    lastResult = {
      review: true,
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
    });
    if (rec.summary.allDone && rec.summary.totalScore !== null) {
      hooks.onStudyComplete(Math.floor(rec.summary.totalScore));
    }
    Push.maybeReportStudyCompletion(E.getState(), curData, curCards, E.currentDay()).catch(() => {});
    lastResult = {
      review: false,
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
  const scoreDisplay = sum.allDone
    ? E.formatScoreNum(sum.totalScore)
    : (sum.partialAvg !== null ? `${E.formatScoreNum(sum.partialAvg)}（進行中）` : '--');
  const homeHint = !sum.allDone
    ? `完成全部 ${sum.totalSubjects} 科即可解鎖今天的打怪任務！`
    : `🎉 今日 ${sum.totalSubjects} 科全部完成！想再拉高分數，可以重新挑戰任何一科。`;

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
                  ${rec.done ? `✅ 完成・${rec.bestScore} 分` : '⬜ 未做'}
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
  const examScope = E.getExamScopeForSubject(curSubjId, curData.grade);
  const cardPreview = E.pickCardsForRound(curCards, curData, curSubjId, curData.grade);
  const startLabel = cardPreview.cards.length > 0
    ? `🚀 開始做題（📝 背誦 ${cardPreview.cards.length} 張＋${E.STUDY.roundSize} 題）`
    : `🚀 開始做題（${E.STUDY.roundSize} 題）`;

  const orderedChapters = subj.chapters.map((ch, origIdx) => ({
    ch,
    origIdx,
    inExamScope: examScope.has(ch.key),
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
            ${todaySubj.done ? `今日最高 ${todaySubj.bestScore} 分` : '今天尚未作答'}
          </span>
        </div>
      </div>

      ${activeExam ? `<div class="st-exam-banner" id="st-exam-banner">${esc(formatExamBanner(activeExam))}</div>` : ''}

      ${wrongList.length > 0 ? `
        <div class="st-review-bar">
          <div>
            <b>📕 錯題本：${wrongList.length} 題待複習</b>
            <small>不受章節限制；不同天答對 2 次移出錯題本（錯題複習不計入今日分數）</small>
          </div>
          <button class="mini" id="st-start-review" style="padding:10px 18px;font-size:16px">開始複習</button>
        </div>
      ` : ''}

      <div class="st-card">
        <div class="st-sec-title">
          <span>1. 選擇難度</span>
          <small style="font-size:13px;color:#8a7aa8">
            ${cardPreview.cards.length > 0
              ? `本回含 📝 背誦 ${cardPreview.cards.length} 張（複習 ${cardPreview.dueCount}＋新卡 ${cardPreview.newCount}）＋${E.STUDY.roundSize} 題`
              : `一回 ${E.STUDY.roundSize} 題`}
          </small>
        </div>
        ${cardPreview.examCrunch && activeExam ? `
          <div class="st-notice" style="margin-bottom:10px">
            🔥 ${esc(activeExam.exam.name)}倒數 ${activeExam.daysLeft} 天：考前 ${E.STUDY.examDays} 天內不加新背誦卡，優先複習考試範圍到期卡片（上限 ${E.STUDY.cardExamCrunchMax} 張）！
          </div>
        ` : ''}
        <div class="st-diff-grid">
          ${[1, 2, 3].map(lv => `
            <button class="st-diff-btn ${selectedLv === lv ? 'on' : ''}" data-lv="${lv}">
              ${recLv === lv ? '<span class="st-rec-tag">推薦</span>' : ''}
              <span class="st-stars">${E.STUDY.diffStars[lv]}</span>
              <b>${E.STUDY.diffName[lv]}</b>
              <small>${lv === 3 ? '×1.2・達85%再+5' : `分數 ×${E.STUDY.diffMul[lv]}`}</small>
            </button>
          `).join('')}
        </div>
        <button class="btn" id="st-start-quiz" style="margin-top:16px;font-size:21px;padding:15px;cursor:pointer">
          ${startLabel}
        </button>
      </div>

      <div class="st-card">
        <div class="st-sec-title">
          <span>2. 選擇章節與已教節次（已選 ${selectedChKeys.size} / ${subj.chapters.length} 章）</span>
          <span class="st-ch-tools">
            <button class="mini alt" id="st-ch-all">全選</button>
            <button class="mini gray" id="st-ch-none" style="color:#555">全不選</button>
          </span>
        </div>
        <div class="st-ch-list">
          ${orderedChapters.map(({ ch, origIdx, inExamScope }) => {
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
    const nextLabel = (quiz.idx + 1 === quiz.cardTotal && quiz.idx + 1 < total)
      ? '進入做題 →'
      : (quiz.idx + 1 < total ? '下一張 →' : '查看結果 →');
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
                value="${esc(quiz.typedInput || '')}" autocomplete="off" autocapitalize="none" spellcheck="false"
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
        sub.addEventListener('click', () => handleTypeSubmit(inp.value));
        inp.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter') handleTypeSubmit(inp.value);
        });
        setTimeout(() => inp.focus(), 0);
      }
    } else {
      el.querySelectorAll('[data-opt]').forEach(btn => {
        btn.addEventListener('click', () => handleAnswer(Number(btn.dataset.opt)));
      });
    }
    const nxtBtn = el.querySelector('#st-next-btn');
    if (nxtBtn) nxtBtn.addEventListener('click', nextQuestion);
    return;
  }

  const q = cur.q;
  const isRight = answered && quiz.pickedIdx === cur.correctIdx;
  const qNum = quiz.idx - quiz.cardTotal + 1;
  const qTotal = total - quiz.cardTotal;
  const chObj = subj?.chapters.find(c => c.key === q.ch);
  const secObj = chObj?.secs?.find(x => x.id === q.sec);
  const untaughtLeft = Math.max(0, E.STUDY.maxUntaught - quiz.untaughtUsed);
  const qTts = getQuestionTtsInfo(q);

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

      <div class="st-prog-bar" style="margin-bottom:14px"><i style="width:${pct}%"></i></div>

      ${quiz.fallbackMsg ? `<div class="st-notice">ℹ️ ${esc(quiz.fallbackMsg)}</div>` : ''}

      <div class="st-card">
        <div class="st-q-meta">
          <span class="st-chip">${esc(chObj ? chObj.name : q.ch)}${secObj ? `・${esc(secObj.id)} ${esc(secObj.name)}` : (q.sec ? `・${esc(q.sec)}` : '')}</span>
          <span class="st-chip lv">${E.STUDY.diffStars[q.lv || 1]} ${E.STUDY.diffName[q.lv || 1]}</span>
        </div>

        <div class="st-q-text" id="st-q-text">${esc(q.q)}</div>

        ${!answered && qTts.preListenText ? `<button class="st-tts-btn" id="st-tts-word">🔊 聽發音</button>` : ''}

        <div class="st-opts">
          ${cur.opts.map((txt, i) => {
            let cls = 'st-opt';
            if (answered) {
              if (i === cur.correctIdx) cls += ' correct';
              else if (i === quiz.pickedIdx) cls += ' wrong';
            }
            return `
              <button class="${cls}" data-opt="${i}" ${answered ? 'disabled' : ''}>
                <span class="st-opt-tag">${q.t === 'tf' ? (i === 0 ? '○' : '✕') : (letters[i] || i + 1)}</span>
                <span>${esc(txt)}</span>
              </button>
            `;
          }).join('')}
        </div>

        ${!answered && !quiz.review ? `
          <div class="st-q-tools">
            <button class="st-untaught-btn" id="st-untaught-btn" ${untaughtLeft <= 0 ? 'disabled' : ''}>
              ${untaughtLeft > 0 ? `🙋 這題還沒教（剩 ${untaughtLeft} 次）` : '🙋 這題還沒教（本回已達上限）'}
            </button>
          </div>
        ` : ''}

        ${answered ? `
          <div class="st-feedback ${isRight ? 'ok' : 'no'}">
            <div class="st-fb-head">${isRight ? '✅ 答對了！太棒了！' : `❌ 答錯了！正確答案是：${esc(cur.opts[cur.correctIdx])}`}</div>
            <div class="st-fb-exp">💡 解析：${esc(q.e || '記得再多看一次題目重點喔！')}</div>
            ${(qTts.postAnswerText || q.say) ? `
              <div class="st-fb-tts-row">
                ${qTts.postAnswerText ? `<button class="st-tts-btn" id="st-tts-word" style="margin:0;padding:7px 14px;font-size:15px">🔊 聽發音</button>` : ''}
                ${q.say ? `<button class="st-tts-btn" id="st-tts-say" style="margin:0;padding:7px 14px;font-size:15px">🔊 聽例句</button>` : ''}
              </div>
            ` : ''}
            <button class="btn st-next-btn" id="st-next-btn">${quiz.idx + 1 < total ? '下一題 →' : '查看結果 →'}</button>
          </div>
        ` : ''}
      </div>
    </div>
  `;

  el.querySelector('#st-quit-quiz').addEventListener('click', () => {
    quiz = null;
    view = 'subject';
    render();
  });
  const ttsWord = el.querySelector('#st-tts-word');
  if (ttsWord) ttsWord.addEventListener('click', () => speakEn(answered ? qTts.postAnswerText : qTts.preListenText));
  const ttsSay = el.querySelector('#st-tts-say');
  if (ttsSay) ttsSay.addEventListener('click', () => speakEn(q.say));

  el.querySelectorAll('[data-opt]').forEach(btn => {
    btn.addEventListener('click', () => handleAnswer(Number(btn.dataset.opt)));
  });
  const untBtn = el.querySelector('#st-untaught-btn');
  if (untBtn) untBtn.addEventListener('click', handleUntaught);
  const nxtBtn = el.querySelector('#st-next-btn');
  if (nxtBtn) nxtBtn.addEventListener('click', nextQuestion);
}

function renderResult(el) {
  const r = lastResult;
  if (!r) { view = 'home'; render(); return; }
  const sum = E.getDaySummary(undefined, curData?.subjects);
  const showDoneBtn = !r.review && r.justFinishedAll && !E.isDoneSummaryShown();
  const resHint = sum.allDone
    ? `🎉 今日 ${sum.totalSubjects} 科全部完成！今日總分 <b>${E.formatScoreNum(sum.totalScore)} 分</b>`
    : `今日進度：已完成 ${sum.doneCount} / ${sum.totalSubjects} 科（還差 ${sum.remainCount} 科）`;

  el.innerHTML = `
    <div class="st-wrap">
      <div class="st-topbar">
        <div class="st-topbar-l">
          <h1 class="st-title">${r.subjIcon} ${esc(r.subjName)}・${r.review ? '錯題複習結果' : '測驗結果'}</h1>
        </div>
      </div>

      <div class="st-card st-res-hero">
        ${r.review ? `
          <div class="st-res-score">${r.acc}<small>%</small></div>
          <div class="st-res-meta">
            <span class="st-res-pill">答對 ${r.correct} / ${r.answered} 題</span>
            ${r.clearedCount > 0 ? `<span class="st-res-pill" style="background:#defbe6;color:#1f8743">🎉 ${r.clearedCount} 題移出錯題本！</span>` : ''}
          </div>
          <div class="st-sum-hint" id="st-res-hint" style="margin-top:8px">錯題複習不計入今日科目分數</div>
        ` : `
          <div class="st-res-score" id="st-result-score">${r.calc.score}<small> 分</small></div>
          <div class="st-res-meta">
            <span class="st-res-pill">答對 ${r.correct} / ${r.answered} 題（${r.calc.acc}%）</span>
            ${r.cardTotal > 0 ? `<span class="st-res-pill" style="background:#eef7ff;color:#2366b8">📝 背誦 ${r.cardCorrect}/${r.cardTotal} ＋ 做題 ${r.qCorrect}/${r.qAnswered}</span>` : ''}
            <span class="st-res-pill">${E.STUDY.diffStars[r.lv]} ${E.STUDY.diffName[r.lv]} ×${r.calc.mul}</span>
            ${r.calc.bonus > 0 ? `<span class="st-res-pill" style="background:#fff3cc;color:#a85e00">⭐ 挑戰加分 +${r.calc.bonus}</span>` : ''}
            ${r.untaught > 0 ? `<span class="st-res-pill">🙋 略過未教 ${r.untaught} 題（不計分）</span>` : ''}
          </div>
          <div class="st-sum-hint" id="st-res-hint" style="margin-top:8px">${resHint}</div>
        `}

        <div class="st-home-actions" style="margin-top:16px">
          ${showDoneBtn
            ? '<button class="btn study-btn-green" id="st-res-done">🎉 今日學習完成！查看總結 →</button>'
            : '<button class="btn" id="st-res-home">📚 回學習首頁</button>'}
          <button class="btn ghost" id="st-res-again">🔄 再做一回</button>
        </div>
      </div>

      ${r.wrongList.length > 0 ? `
        <div class="st-card">
          <div class="st-sec-title"><span>❌ 本回答錯紀錄與解析（${r.wrongList.length} 項）</span></div>
          ${r.wrongList.map((w, i) => w.isCard ? `
            <div class="st-wrong-item">
              <div class="wi-q">${i + 1}. <span class="st-chip st-card-tag" style="font-size:12px;padding:2px 8px;margin-right:4px">📝 背誦</span>${esc(w.card.front)}</div>
              <div class="wi-ans" style="color:#c42346">你的答案：${esc(w.chosen)}　｜　<span style="color:#197a3c">正確答案：${esc(w.correct)}</span></div>
              <div class="wi-exp">📖 原句／提示：${esc(w.card.hint || w.correct)}（明天會再考一次）</div>
            </div>
          ` : `
            <div class="st-wrong-item">
              <div class="wi-q">${i + 1}. ${esc(w.q.q)}</div>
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
                <b>${rec.done ? `${rec.bestScore} 分` : '--'}</b>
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
    ? `<small style="color:#d63b64;font-weight:900">🔥 正在「${esc(activeExam.exam.name)}」考前複習期（倒數 ${activeExam.daysLeft} 天）：範圍內章節開放、背誦卡不加新卡並優先複習範圍（上限 ${E.STUDY.cardExamCrunchMax} 張）</small>`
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
    <div class="pstat">
      目前年級：<b>${st.grade ? (st.grade === 7 ? '國一' : '小五') : '尚未選擇'}</b>　今日完成 <b>${sum.doneCount} / ${sum.totalSubjects}</b> 科
      ${sum.allDone ? `　今日總分 <b>${E.formatScoreNum(sum.totalScore)} 分</b>` : ''}<br>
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
      <span>獎勵小遊戲規則<small>今日學習 5 科完成後自動同步至營地星光小瑪莉</small></span>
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

    <div class="sec">📊 各科近 7 天答對率與今日成績</div>
    <table class="st-p-table">
      <thead><tr><th>科目</th><th>今日最高</th><th>近 7 天答題</th><th>7 天答對率</th><th>錯題本</th></tr></thead>
      <tbody>
        ${data.subjects.map(s => {
          const stat = E.get7DayStats(s.id);
          const td = sum.bySubj[s.id];
          const wc = E.countWrongBySubject(s.id);
          return `<tr>
            <td><b>${s.icon} ${esc(s.name)}</b></td>
            <td>${td.done ? `${td.bestScore} 分` : '未做'}</td>
            <td>${stat.n} 題</td>
            <td>${stat.acc !== null ? `${stat.acc}%` : '--'}</td>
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
      <small style="display:block;color:#8a7aa8;margin-bottom:6px">孩子可自由選「目前章節」、「前一章」及之後的章節；選更早章節需輸入家長密碼。</small>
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
      <small style="display:block;color:#7a6a99;margin-bottom:8px">設定專屬 Apps Script 網址與共用密碼（僅存本機）；5 科完成或總分提高時會自動回報，未設網址則不傳送。</small>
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

  // 綁定事件（每次 renderParentStudy 重繪 container，直接掛在子元素上）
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
