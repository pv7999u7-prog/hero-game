// 每日學習成果推播回報與離線重送佇列（完全獨立於其他專案，設定與共用密碼僅存本機 localStorage）
import * as E from './engine.js';

export const PUSH_LS = {
  cfg: 'hero-study-push-cfg-v1',
  queue: 'hero-study-push-queue-v1',
  sent: 'hero-study-push-sent-v1',
};

const SUBJ_NAMES = {
  5: { chi: '國語', mat: '數學', soc: '社會', sci: '自然', eng: '英文' },
  7: { chi: '國文', mat: '數學', soc: '社會', sci: '自然', eng: '英文' },
};

let flushing = false;

export function loadPushConfig() {
  try {
    const raw = localStorage.getItem(PUSH_LS.cfg);
    if (!raw) return { url: '', sharedKey: '' };
    const p = JSON.parse(raw);
    return {
      url: typeof p?.url === 'string' ? p.url.trim() : '',
      sharedKey: typeof p?.sharedKey === 'string' ? p.sharedKey.trim() : '',
    };
  } catch {
    return { url: '', sharedKey: '' };
  }
}

export function savePushConfig(cfg) {
  const clean = {
    url: String(cfg?.url || '').trim(),
    sharedKey: String(cfg?.sharedKey || '').trim(),
  };
  try {
    localStorage.setItem(PUSH_LS.cfg, JSON.stringify(clean));
  } catch { /* ignore */ }
  return clean;
}

export function getPendingQueue() {
  try {
    const raw = localStorage.getItem(PUSH_LS.queue);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function savePendingQueue(arr) {
  try {
    localStorage.setItem(PUSH_LS.queue, JSON.stringify(Array.isArray(arr) ? arr.slice(-20) : []));
  } catch { /* ignore */ }
}

export function clearPendingQueue() {
  savePendingQueue([]);
}

function loadSentMap() {
  try {
    const raw = localStorage.getItem(PUSH_LS.sent);
    const obj = raw ? JSON.parse(raw) : {};
    return obj && typeof obj === 'object' ? obj : {};
  } catch {
    return {};
  }
}

function saveSentMap(obj) {
  try {
    // 只保留最近 30 筆鍵值，避免 localStorage 膨脹
    const day = (k) => (/\d{4}-\d{2}-\d{2}/.exec(k) || [''])[0];   // 依日期由舊到新，不能依年級
    const keys = Object.keys(obj).sort((a, b) => day(a).localeCompare(day(b)));
    while (keys.length > 30) {
      delete obj[keys.shift()];
    }
    localStorage.setItem(PUSH_LS.sent, JSON.stringify(obj));
  } catch { /* ignore */ }
}

function sentKeyOf(grade, dateStr) {
  return `${E.Content.normGrade(grade)}:${dateStr}`;
}

export function clearSentRecordForDay(grade, dateStr = E.currentDay()) {
  const map = loadSentMap();
  delete map[sentKeyOf(grade, dateStr)];
  saveSentMap(map);
}

function numOrNeg(v) {
  return (v !== null && v !== undefined && v !== '' && !Number.isNaN(Number(v))) ? Number(v) : -1;
}

function summarySentKeyOf(grade, examDateOrDay) {
  return `summary:${E.Content.normGrade(grade)}:${examDateOrDay}`;
}

function markSent(payload) {
  const map = loadSentMap();
  if (payload.type === 'term_summary') {
    const sk = summarySentKeyOf(payload.grade, payload.summaryKey || payload.date);
    map[sk] = { sent: true, at: Date.now() };
    saveSentMap(map);
    return;
  }
  const k = sentKeyOf(payload.grade, payload.date);
  const prev = map[k];
  const mergedScores = { ...(prev?.scores || {}), ...(payload.scores || {}) };
  for (const sid of Object.keys(mergedScores)) {
    const a = numOrNeg(prev?.scores?.[sid]);
    const b = numOrNeg(payload.scores?.[sid]);
    mergedScores[sid] = Math.max(a, b);
  }
  const bestTotal = Math.max(
    numOrNeg(prev?.totalScore),
    numOrNeg(payload.totalScore)
  );
  map[k] = { totalScore: bestTotal, scores: mergedScores, at: Date.now() };
  if (payload.reportCardSummary) {
    const sk = summarySentKeyOf(payload.grade, payload.summaryKey || payload.date);
    map[sk] = { sent: true, at: Date.now() };
  }
  saveSentMap(map);
}

export function shouldSendReport(grade, dateStr, totalScore, scores) {
  const map = loadSentMap();
  const prev = map[sentKeyOf(grade, dateStr)];
  if (!prev) return true;
  if (numOrNeg(totalScore) > numOrNeg(prev.totalScore)) return true;
  for (const [sid, val] of Object.entries(scores || {})) {
    if (val !== null && val !== undefined && numOrNeg(val) > numOrNeg(prev.scores?.[sid])) {
      return true;
    }
  }
  return false;
}

function nowTimeHm() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function buildReportPayload(st, data, cards, dayStr = E.currentDay(), achvList = null) {
  const grade = E.Content.normGrade(st?.grade || data?.grade);
  const gradeName = E.Content.gradeName(grade);
  const subjMap = new Map();
  for (const s of (data?.subjects || [])) subjMap.set(s.id, s.name);
  const subjName = (sid) => subjMap.get(sid) || SUBJ_NAMES[grade]?.[sid] || sid;

  const sum = E.getDaySummary(dayStr, data?.subjects);
  const termInfo = sum.termInfo || E.getTermMode(grade, dayStr);
  const scores = {};
  for (const sid of E.enabledSubjects(E.getState().grade)) {
    const rec = sum.bySubj[sid];
    if (rec && rec.done && rec.bestScore !== null) {
      scores[sid] = rec.bestScore;
    }
  }

  // 今日背誦統計（彙整今日各科各回的背誦卡作答數）＋ 總進度
  let cardRemember = 0;
  let cardTotal = 0;
  const dayRec = st?.days?.[dayStr] || {};
  const details = [];
  for (const sid of E.enabledSubjects(E.getState().grade)) {
    const rounds = Array.isArray(dayRec[sid]) ? dayRec[sid] : [];
    let sCardR = 0;
    let sCardT = 0;
    for (const rd of rounds) {
      sCardR += Number(rd.cardCorrect) || 0;
      sCardT += Number(rd.cardTotal) || 0;
    }
    cardRemember += sCardR;
    cardTotal += sCardT;
    if (sCardT > 0) {
      details.push({
        s: sid,
        subjName: subjName(sid),
        type: '背誦',
        content: `${subjName(sid)}今日背誦卡`,
        result: `${sCardR}/${sCardT}`,
      });
    }
  }

  let learned = 0;
  let mastered = 0;
  let allTotal = 0;
  if (Array.isArray(cards) && cards.length) {
    for (const sid of E.enabledSubjects(E.getState().grade)) {
      const cs = E.getCardStatsBySubject(cards, sid, dayStr);
      learned += cs.learned;
      mastered += cs.mastered;
      allTotal += cs.total;
    }
  }

  // 最常錯 3 題（優先包含今日答錯或累計答錯最多的題目）
  const qMap = new Map((data?.questions || []).map(q => [q.id, q]));
  const wrongCands = [];
  for (const [qid, h] of Object.entries(st?.qHist || {})) {
    const w = Number(h?.w) || 0;
    if (w <= 0) continue;
    const qObj = qMap.get(qid);
    if (!qObj) continue;
    const wrongToday = Array.isArray(h.recent) && h.recent.some(x => x.day === dayStr && !x.ok);
    wrongCands.push({
      id: qid,
      s: qObj.s,
      subjName: subjName(qObj.s),
      q: qObj.q,
      wrongCount: w,
      wrongToday,
      last: h.last || '',
    });
  }
  wrongCands.sort((a, b) => {
    if (a.wrongToday !== b.wrongToday) return a.wrongToday ? -1 : 1;
    if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
    return String(b.last).localeCompare(String(a.last));
  });
  const topWrong = wrongCands.slice(0, 3).map(({ id, s, subjName: sn, q, wrongCount }) => ({
    id, s, subjName: sn, q, wrongCount,
  }));

  for (const w of topWrong) {
    details.push({
      s: w.s,
      subjName: w.subjName,
      type: '題目',
      content: w.q,
      result: `錯 ${w.wrongCount} 次`,
    });
  }

  // 還沒教清單（pendingLearn）
  const untaught = (Array.isArray(st?.pendingLearn) ? st.pendingLearn : []).slice(0, 15).map(item => ({
    id: item.id,
    s: item.s,
    subjName: subjName(item.s),
    ch: item.ch || '',
    sec: item.sec || '',
    q: item.q || '',
    day: item.day || dayStr,
    suspicious: Boolean(item.suspicious),
  }));

  for (const u of untaught) {
    details.push({
      s: u.s,
      subjName: u.subjName,
      type: '還沒教',
      content: u.q,
      result: u.suspicious ? '曾答對' : '待學',
    });
  }

  // 考後檢討：各科還沒搞懂的知識點（列前 3）
  let postExamReview = null;
  if (termInfo.mode === 'post_exam' && termInfo.exam) {
    const weak = E.getPostExamWeakPoints(data, cards, termInfo.exam, dayStr, 3);
    postExamReview = {
      examName: weak.examName,
      dayNum: termInfo.dayNum,
      bySubject: weak.bySubject.map(s => ({
        s: s.s,
        subjName: s.subjName,
        items: s.items.map(it => ({
          type: it.type,
          ch: it.ch,
          chName: it.chName,
          text: it.text,
          wrongCount: it.wrongCount,
        })),
      })),
      top3: weak.top3.map(it => ({
        s: it.s,
        subjName: it.subjName,
        chName: it.chName,
        text: it.text,
        wrongCount: it.wrongCount,
      })),
    };
  }

  // 學期總結週第一天：附帶學期成績單摘要
  let reportCardSummary = null;
  let summaryKey = '';
  if (termInfo.mode === 'summary' && termInfo.dayNum === 1) {
    const rc = E.buildSemesterReportCard(data, cards, achvList, dayStr);
    summaryKey = termInfo.exam?.date || dayStr;
    reportCardSummary = {
      startDate: rc.startDate,
      endDate: rc.endDate,
      studyDaysCount: rc.studyDaysCount,
      overallAcc: rc.overallAcc,
      bySubject: rc.bySubject.map(s => ({
        id: s.id,
        name: s.name,
        mastery: s.mastery,
        level: s.level,
      })),
      cards: rc.cards,
      challengeBest: rc.challengeBest,
      achievements: rc.achievements,
    };
  }

  return {
    action: 'report',
    grade,
    gradeName,
    date: dayStr,
    completedAt: nowTimeHm(),
    termMode: termInfo.mode,
    termModeTag: termInfo.pushTag || '',
    termModeLabel: termInfo.badgeText || '',
    formalScore: sum.formalScore,
    allDone: sum.allDone,
    doneCount: sum.doneCount,
    totalSubjects: sum.totalSubjects,
    totalScore: sum.totalScore,
    scores,
    cards: {
      remember: cardRemember,
      total: cardTotal,
      learned,
      mastered,
      allTotal,
    },
    topWrong,
    untaught,
    postExamReview,
    reportCardSummary,
    summaryKey,
    details,
  };
}

function enqueueReport(payload) {
  const q = getPendingQueue();
  const idx = q.findIndex(x => Number(x.grade) === Number(payload.grade) && x.date === payload.date && (x.type || 'daily') === (payload.type || 'daily'));
  if (idx >= 0) {
    const prev = q[idx];
    const prevScore = Number(prev.totalScore ?? -1);
    const nextScore = Number(payload.totalScore ?? -1);
    q[idx] = nextScore >= prevScore ? payload : prev;
  } else {
    q.push(payload);
  }
  savePendingQueue(q);
}

async function postJson(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
    cache: 'no-store',
    redirect: 'follow',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  let data = null;
  try { data = await res.json(); } catch { throw new Error('回應格式不是 JSON'); }
  if (!data || data.ok === false) {
    const msg = data?.error === 'unauthorized' ? '共用密碼不對' : (data?.error || '伺服器回傳失敗');
    throw new Error(msg);
  }
  return data;
}

export async function flushReportQueue() {
  const cfg = loadPushConfig();
  if (!cfg.url) return { sent: 0, remaining: getPendingQueue().length, skipped: true };
  const q = getPendingQueue();
  if (!q.length || flushing) return { sent: 0, remaining: q.length };

  flushing = true;
  let sent = 0;
  const remain = [];
  let failed = false;
  try {
    for (const item of q) {
      if (failed) {
        remain.push(item);
        continue;
      }
      try {
        await postJson(cfg.url, { ...item, key: cfg.sharedKey });
        markSent(item);
        sent++;
      } catch {
        failed = true;
        remain.push(item);
      }
    }
    savePendingQueue(remain);
  } finally {
    flushing = false;
  }
  return { sent, remaining: remain.length };
}

export async function maybeReportStudyCompletion(st, data, cards, dayStr = E.currentDay(), achvList = null) {
  const cfg = loadPushConfig();
  if (!cfg.url) return { skipped: true, reason: 'no_url' };

  const sum = E.getDaySummary(dayStr, data?.subjects);
  if (!sum.allDone) {
    await flushReportQueue();
    return { skipped: true, reason: 'not_done' };
  }

  const payload = buildReportPayload(st, data, cards, dayStr, achvList);
  if (!shouldSendReport(payload.grade, payload.date, payload.totalScore, payload.scores)) {
    await flushReportQueue();
    return { skipped: true, reason: 'not_improved' };
  }

  try {
    const res = await postJson(cfg.url, { ...payload, key: cfg.sharedKey });
    markSent(payload);
    // 若佇列裡有同日同年級舊項目，順便移除並重送其他待送項目
    const q = getPendingQueue().filter(x => !(Number(x.grade) === Number(payload.grade) && x.date === payload.date && x.type !== 'term_summary'));
    savePendingQueue(q);
    if (q.length) await flushReportQueue();
    return { ok: true, response: res };
  } catch (err) {
    enqueueReport(payload);
    return { ok: false, queued: true, error: String(err?.message || err) };
  }
}

// 學期總結週第一天送一次學期成績單摘要給爸媽（不重複發送）
export async function maybeSendSummaryReportCardPush(st, data, cards, achvList = null, dayStr = E.currentDay()) {
  const cfg = loadPushConfig();
  if (!cfg.url) return { skipped: true, reason: 'no_url' };
  const grade = E.Content.normGrade(st?.grade || data?.grade);
  const termInfo = E.getTermMode(grade, dayStr);
  if (termInfo.mode !== 'summary' || termInfo.dayNum !== 1) {
    return { skipped: true, reason: 'not_summary_day1' };
  }
  const summaryKey = termInfo.exam?.date || dayStr;
  const sentMap = loadSentMap();
  if (sentMap[summarySentKeyOf(grade, summaryKey)]) {
    return { skipped: true, reason: 'already_sent' };
  }

  const base = buildReportPayload(st, data, cards, dayStr, achvList);
  const payload = {
    ...base,
    type: 'term_summary',
    summaryKey,
  };
  try {
    const res = await postJson(cfg.url, { ...payload, key: cfg.sharedKey });
    markSent(payload);
    return { ok: true, response: res };
  } catch (err) {
    enqueueReport(payload);
    return { ok: false, queued: true, error: String(err?.message || err) };
  }
}

export async function sendTestReport(overrideCfg = null) {
  const cfg = overrideCfg ? savePushConfig(overrideCfg) : loadPushConfig();
  if (!cfg.url) return { ok: false, error: '請先填入 Apps Script 推播網址' };
  if (!/^https?:\/\//i.test(cfg.url)) return { ok: false, error: '推播網址需以 https:// 開頭' };
  const st = E.getState();
  try {
    const res = await postJson(cfg.url, {
      action: 'report',
      key: cfg.sharedKey,
      test: true,
      grade: st.grade || 5,
      date: E.currentDay(),
    });
    return { ok: true, message: res.message || '測試送出成功！' };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
}
