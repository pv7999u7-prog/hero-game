// DailyStudy・爸媽學習看板 PWA 前端（完全獨立於其他專案）
'use strict';

(function () {
  const LS_CFG = 'hero-parent-board-cfg-v1';
  const LS_CACHE = 'hero-parent-board-cache-v1';
  const SUBJ_ORDER = ['chi', 'mat', 'soc', 'sci', 'eng'];
  const DEFAULT_SUBJS = {
    '5': { chi: '國語', mat: '數學', soc: '社會', sci: '自然', eng: '英文' },
    '7': { chi: '國文', mat: '數學', soc: '社會', sci: '自然', eng: '英文' },
  };

  const state = {
    cfg: loadCfg(),
    board: loadCache(),
    loading: false,
    error: '',
    showSetup: false,
    tab: 'all',        // 'all' | '5' | '7'
    selectedDate: '',  // '' 代表今天
    focusGrade: '',    // 從推播跳進來時標亮
    sub: null,
    subChecked: false,
    busySub: false,
  };

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  function loadCfg() {
    try {
      const raw = localStorage.getItem(LS_CFG);
      if (!raw) return { url: '', parentKey: '', device: defaultDeviceName() };
      const p = JSON.parse(raw);
      return {
        url: typeof p.url === 'string' ? p.url.trim() : '',
        parentKey: typeof p.parentKey === 'string' ? p.parentKey.trim() : '',
        device: typeof p.device === 'string' && p.device.trim() ? p.device.trim() : defaultDeviceName(),
      };
    } catch (e) {
      return { url: '', parentKey: '', device: defaultDeviceName() };
    }
  }

  function saveCfg(cfg) {
    state.cfg = {
      url: String(cfg.url || '').trim(),
      parentKey: String(cfg.parentKey || '').trim(),
      device: String(cfg.device || '').trim() || defaultDeviceName(),
    };
    try { localStorage.setItem(LS_CFG, JSON.stringify(state.cfg)); } catch (e) {}
    return state.cfg;
  }

  function loadCache() {
    try {
      const raw = localStorage.getItem(LS_CACHE);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveCache(board) {
    try { localStorage.setItem(LS_CACHE, JSON.stringify(board)); } catch (e) {}
  }

  function defaultDeviceName() {
    const ua = navigator.userAgent || '';
    if (/iPhone/.test(ua)) return '爸爸 iPhone';
    if (/iPad/.test(ua)) return '家長 iPad';
    if (/Android/.test(ua)) return '家長手機';
    return '家長電腦';
  }

  function isIOS() {
    return /iPhone|iPad|iPod/.test(navigator.userAgent || '');
  }

  function isStandalone() {
    return Boolean(window.navigator.standalone) ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  }

  let toastTimer = null;
  function toast(msg) {
    const el = document.getElementById('pb-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 3000);
  }

  function fmtScore(n) {
    if (n === null || n === undefined || n === '' || isNaN(Number(n))) return '--';
    const r = Math.round(Number(n) * 10) / 10;
    return Math.floor(r) === r ? String(r) : r.toFixed(1);
  }

  function b64uToBytes(s) {
    const pad = '='.repeat((4 - (s.length % 4)) % 4);
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  // 解析推播點擊帶入的年級與日期（支援 ?grade=5&date=YYYY-MM-DD 與 #grade=...）
  function applyJumpParams(grade, date) {
    const g = String(grade || '').trim();
    const d = String(date || '').trim();
    if (g === '5' || g === '7') {
      state.tab = g;
      state.focusGrade = g;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      state.selectedDate = d;
    }
  }

  function parseInitialUrl() {
    try {
      const sp = new URLSearchParams(location.search);
      let g = sp.get('grade') || '';
      let d = sp.get('date') || '';
      if (!g && location.hash) {
        const hp = new URLSearchParams(location.hash.replace(/^#/, ''));
        g = hp.get('grade') || '';
        d = d || hp.get('date') || '';
      }
      applyJumpParams(g, d);
    } catch (e) {}
  }

  /* ==================== Apps Script 通訊（text/plain 避免 CORS 預檢） ==================== */
  async function apiPost(body) {
    if (!state.cfg.url) throw new Error('請先設定 Apps Script 網址');
    const res = await fetch(state.cfg.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ key: state.cfg.parentKey }, body)),
      cache: 'no-store',
      redirect: 'follow',
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const j = await res.json();
    if (!j || j.ok === false) {
      throw new Error(j && j.error === 'unauthorized' ? '家長密碼不正確，請確認 PARENT_KEY' : ((j && j.error) || '讀取失敗'));
    }
    return j;
  }

  async function loadBoard(silent) {
    if (!state.cfg.url || !state.cfg.parentKey) {
      state.showSetup = true;
      render();
      return false;
    }
    state.loading = true;
    state.error = '';
    if (!silent) render();
    try {
      const data = await apiPost({ action: 'board' });
      state.board = data;
      saveCache(data);
      if (!state.selectedDate || !isDateInTrend(data, state.selectedDate)) {
        state.selectedDate = data.today || '';
      }
      state.showSetup = false;
      state.loading = false;
      render();
      return true;
    } catch (err) {
      state.loading = false;
      state.error = err.message === 'Failed to fetch' || err.name === 'TypeError'
        ? '連不上 Apps Script，請檢查網路或網址是否正確'
        : String(err.message || err);
      render();
      return false;
    }
  }

  function isDateInTrend(board, ymd) {
    const t5 = board && board.grades && board.grades['5'] && board.grades['5'].trend14;
    return Array.isArray(t5) && t5.some((x) => x.date === ymd);
  }

  /* ==================== Web Push 訂閱（遵守 iOS 16.4+ 規則） ==================== */
  async function checkSubscription() {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        state.sub = null;
      } else {
        const reg = await navigator.serviceWorker.getRegistration();
        state.sub = reg ? await reg.pushManager.getSubscription() : null;
      }
    } catch (e) {
      state.sub = null;
    }
    state.subChecked = true;
    render();
  }

  async function enablePush() {
    if (!('Notification' in window) || !('PushManager' in window) || !('serviceWorker' in navigator)) {
      toast(isIOS() && !isStandalone()
        ? '請先點 Safari「分享 → 加入主畫面」，再從主畫面圖示開啟才能開通知'
        : '此瀏覽器不支援 Web Push 推播通知');
      return;
    }
    // iOS 16.4+ 要求：Notification.requestPermission() 必須在使用者點擊事件中第一個非同步呼叫
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      toast('未允許通知；可到 iPhone「設定 → 通知 → 學習看板」開啟');
      return;
    }
    if (!state.cfg.url || !state.cfg.parentKey) {
      toast('請先填入 Apps Script 網址與家長密碼並儲存');
      state.showSetup = true;
      render();
      return;
    }
    state.busySub = true;
    render();
    try {
      if (!state.board || !state.board.vapidPublicKey) {
        const ok = await loadBoard(true);
        if (!ok || !state.board || !state.board.vapidPublicKey) {
          throw new Error('讀不到 VAPID 公鑰，請確認 Apps Script 已執行 setup()');
        }
      }
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: b64uToBytes(state.board.vapidPublicKey),
        });
      }
      const res = await apiPost({
        action: 'subscribe',
        device: state.cfg.device || defaultDeviceName(),
        subscription: sub.toJSON(),
      });
      state.sub = sub;
      if (state.board && Array.isArray(res.subs)) state.board.subs = res.subs;
      toast('✅ ' + (res.message || '已開啟通知'));
    } catch (err) {
      toast('❌ 開啟通知失敗：' + String(err.message || err));
    } finally {
      state.busySub = false;
      render();
    }
  }

  async function disablePush() {
    state.busySub = true;
    render();
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await apiPost({ action: 'unsubscribe', endpoint: sub.endpoint });
        await sub.unsubscribe();
      }
      state.sub = null;
      toast('✅ 已關閉這台裝置的通知');
      await loadBoard(true);
    } catch (err) {
      toast('❌ 關閉失敗：' + String(err.message || err));
    } finally {
      state.busySub = false;
      render();
    }
  }

  async function sendTestPush() {
    try {
      const res = await apiPost({ action: 'test_push' });
      toast('✅ ' + (res.message || '已送出測試通知'));
    } catch (err) {
      toast('❌ 測試失敗：' + String(err.message || err));
    }
  }

  /* ==================== 14 天趨勢 SVG 折線圖 ==================== */
  function renderTrendSvg(trend14, selectedDate) {
    const list = Array.isArray(trend14) ? trend14 : [];
    const W = 360, H = 122;
    const padL = 30, padR = 12, padT = 14, padB = 24;
    const cw = W - padL - padR;
    const ch = H - padT - padB;
    const maxY = 125;

    const xOf = (i) => padL + (list.length > 1 ? (i / (list.length - 1)) * cw : cw / 2);
    const yOf = (v) => padT + ch - (Math.max(0, Math.min(maxY, Number(v))) / maxY) * ch;

    const y80 = yOf(80);
    const y100 = yOf(100);
    let pathD = '';
    const dots = [];
    let hasPoint = false;

    list.forEach((pt, i) => {
      if (pt.totalScore === null || pt.totalScore === undefined || isNaN(Number(pt.totalScore))) return;
      const x = xOf(i);
      const y = yOf(pt.totalScore);
      pathD += (hasPoint ? ' L ' : 'M ') + x.toFixed(1) + ' ' + y.toFixed(1);
      hasPoint = true;
      const isSel = pt.date === selectedDate;
      dots.push({ x, y, score: fmtScore(pt.totalScore), date: pt.date, isSel });
    });

    const xLabels = [];
    if (list.length) {
      [0, Math.floor(list.length / 2), list.length - 1].forEach((idx) => {
        if (list[idx]) {
          xLabels.push({ x: xOf(idx), text: list[idx].date.slice(5).replace('-', '/') });
        }
      });
    }

    return `
      <div class="pb-chart-wrap">
        <svg class="pb-chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="近 14 天總分趨勢圖">
          <line x1="${padL}" y1="${y100.toFixed(1)}" x2="${W - padR}" y2="${y100.toFixed(1)}" stroke="#e3d8f5" stroke-width="1" stroke-dasharray="3 3" />
          <line x1="${padL}" y1="${y80.toFixed(1)}" x2="${W - padR}" y2="${y80.toFixed(1)}" stroke="#f6b5cf" stroke-width="1" stroke-dasharray="4 3" />
          <line x1="${padL}" y1="${padT + ch}" x2="${W - padR}" y2="${padT + ch}" stroke="#ddd2f0" stroke-width="1" />
          <text x="2" y="${(y100 + 3).toFixed(1)}" font-size="9" fill="#9a8bb5">100</text>
          <text x="6" y="${(y80 + 3).toFixed(1)}" font-size="9" fill="#d96b96">80</text>
          <text x="12" y="${(padT + ch + 3).toFixed(1)}" font-size="9" fill="#9a8bb5">0</text>
          ${hasPoint ? `<path d="${pathD}" fill="none" stroke="#f0729f" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />` : ''}
          ${dots.map((d) => `
            <circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="${d.isSel ? 5 : 3.5}" fill="${d.isSel ? '#6a4fa3' : '#f0729f'}" stroke="#fff" stroke-width="1.5" />
            ${d.isSel || d === dots[dots.length - 1]
              ? `<text x="${d.x.toFixed(1)}" y="${Math.max(10, d.y - 7).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="800" fill="${d.isSel ? '#6a4fa3' : '#d6477d'}">${esc(d.score)}</text>`
              : ''}
          `).join('')}
          ${!hasPoint ? `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-size="12" fill="#9a8bb5">近 14 天尚無完成紀錄</text>` : ''}
          ${xLabels.map((l) => `<text x="${l.x.toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="10" fill="#8b7aa8">${esc(l.text)}</text>`).join('')}
        </svg>
      </div>
    `;
  }

  /* ==================== 渲染年級卡片 ==================== */
  function renderChildCard(gradeKey) {
    const gData = state.board && state.board.grades && state.board.grades[gradeKey];
    const gName = gradeKey === '7' ? '國一' : '小五';
    const gIcon = gradeKey === '7' ? '📘' : '🎒';
    const subjNames = (gData && gData.subjectNames) || DEFAULT_SUBJS[gradeKey];
    const dateKey = state.selectedDate || (state.board && state.board.today) || '';
    const rec = gData && gData.records && gData.records[dateKey] ? gData.records[dateKey] : null;
    const trend14 = (gData && gData.trend14) || [];

    const allDone = Boolean(rec && rec.allDone);
    const doneCount = rec ? (Number(rec.doneCount) || 0) : 0;
    const totalSubj = rec ? (Number(rec.totalSubjects) || 5) : 5;
    const totalScore = rec && rec.totalScore !== undefined ? rec.totalScore : null;
    const scores = (rec && rec.scores) || {};
    const cards = (rec && rec.cards) || { remember: 0, total: 0 };
    const cardRate = Number(cards.total) > 0 ? Math.round((Number(cards.remember || 0) / Number(cards.total)) * 100) : null;
    const topWrong = (rec && Array.isArray(rec.topWrong)) ? rec.topWrong : [];
    const untaught = (rec && Array.isArray(rec.untaught)) ? rec.untaught : [];
    const termModeTag = (rec && rec.termModeTag) ? String(rec.termModeTag) : '';
    const formalScore = !(rec && rec.formalScore === false);
    const postExamReview = rec && rec.postExamReview && Array.isArray(rec.postExamReview.bySubject)
      ? rec.postExamReview
      : null;
    const reportCardSummary = rec && rec.reportCardSummary && Array.isArray(rec.reportCardSummary.bySubject)
      ? rec.reportCardSummary
      : null;
    const isFocused = state.focusGrade === gradeKey;

    return `
      <section class="pb-child-card ${isFocused ? 'focus' : ''}" data-grade-card="${gradeKey}">
        <div class="pb-child-head">
          <div class="pb-child-title">
            <span class="pb-child-ic">${gIcon}</span>
            <h2>${esc(gName)}</h2>
            ${termModeTag ? `<span class="pb-chip warn">${esc(termModeTag)}</span>` : ''}
          </div>
          <span class="pb-status-pill ${allDone ? 'done' : 'wait'}">
            ${allDone ? '✅ 已完成' : `⏳ 未完成・${doneCount}/${totalSubj} 科`}
          </span>
        </div>

        <div class="pb-score-row">
          <div class="pb-score-main">
            <span class="pb-score-lbl">${formalScore ? '最後評分' : (termModeTag || '今日模式')}</span>
            <span class="pb-score-num ${totalScore !== null && Number(totalScore) >= 80 ? 'pass' : ''}">${formalScore ? esc(fmtScore(totalScore)) : (allDone ? '完成' : `${doneCount}/${totalSubj}`)}</span>
            ${formalScore && totalScore !== null ? '<span class="pb-score-lbl">分</span>' : ''}
          </div>
          <div class="pb-score-time">
            <div>${esc(dateKey || '今日')}</div>
            <div>${allDone && rec.completedAt ? '完成時間 ' + esc(rec.completedAt) : '尚未完成全部 5 科'}</div>
          </div>
        </div>

        <div class="pb-sec-h"><span>📊 各科分數</span></div>
        <div class="pb-subj-grid">
          ${SUBJ_ORDER.map((sid) => {
            const val = scores[sid];
            const has = val !== undefined && val !== null && val !== '';
            const n = has ? Number(val) : null;
            const cls = !has ? 'na' : (n >= 90 ? 'hi' : (n >= 80 ? 'mid' : 'lo'));
            return `
              <div class="pb-subj-box ${cls}">
                <span class="sn">${esc(subjNames[sid] || sid)}</span>
                <span class="sv">${has ? esc(fmtScore(n)) : '--'}</span>
              </div>
            `;
          }).join('')}
        </div>

        <div class="pb-sec-h"><span>📝 背誦記住率</span></div>
        <div class="pb-card-stat">
          <div class="pb-card-top">
            <span>今日背誦卡</span>
            <b>${cardRate !== null ? `${Number(cards.remember || 0)}/${Number(cards.total)}（${cardRate}%）` : '今日無背誦紀錄'}</b>
          </div>
          <div class="pb-bar"><i style="width:${cardRate !== null ? cardRate : 0}%"></i></div>
          ${Number(cards.allTotal) > 0 ? `<div class="pb-card-sub">累計已學 ${Number(cards.learned || 0)} 張・熟練 ${Number(cards.mastered || 0)} / ${Number(cards.allTotal)} 張</div>` : ''}
        </div>

        <div class="pb-sec-h"><span>📈 近 14 天總分趨勢</span></div>
        ${renderTrendSvg(trend14, dateKey)}

        <div class="pb-sec-h"><span>📕 最常錯題目</span><small style="color:#8a7aa8">${topWrong.length} 題</small></div>
        <div class="pb-list">
          ${topWrong.length
            ? topWrong.map((w) => `
                <div class="pb-item">
                  <div class="pb-item-meta">
                    <span class="pb-chip">${esc(w.subjName || subjNames[w.s] || w.s || '科目')}</span>
                    <span class="pb-chip err">錯 ${Number(w.wrongCount) || 1} 次</span>
                  </div>
                  <div>${esc(w.q || '')}</div>
                </div>
              `).join('')
            : '<div class="pb-empty">🌟 沒有常錯題目紀錄</div>'}
        </div>

        <div class="pb-sec-h"><span>🙋 還沒教清單</span><small style="color:#8a7aa8">${untaught.length} 題</small></div>
        <div class="pb-list">
          ${untaught.length
            ? untaught.map((u) => `
                <div class="pb-item untaught ${u.suspicious ? 'sus' : ''}">
                  <div class="pb-item-meta">
                    <span>
                      <span class="pb-chip">${esc(u.subjName || subjNames[u.s] || u.s || '科目')}</span>
                      ${u.sec ? `<small style="margin-left:4px;color:#7a6899">${esc(u.sec)}</small>` : ''}
                    </span>
                    <span>
                      ${u.suspicious ? '<span class="pb-chip err">⚠️ 曾答對</span>' : '<span class="pb-chip warn">待學</span>'}
                      <small style="margin-left:4px;color:#8a7aa8">${esc(u.day || '')}</small>
                    </span>
                  </div>
                  <div>${esc(u.q || '')}</div>
                </div>
              `).join('')
            : '<div class="pb-empty">目前沒有標記「還沒教」的題目</div>'}
        </div>

        ${postExamReview ? `
          <div class="pb-sec-h"><span>📝 考後檢討：各科還沒搞懂的知識點</span><small style="color:#8a7aa8">前 3</small></div>
          <div class="pb-list">
            ${postExamReview.bySubject.some((s) => Array.isArray(s.items) && s.items.length > 0)
              ? postExamReview.bySubject.map((s) => {
                  const items = Array.isArray(s.items) ? s.items.slice(0, 3) : [];
                  if (!items.length) return '';
                  return items.map((it) => `
                    <div class="pb-item">
                      <div class="pb-item-meta">
                        <span class="pb-chip">${esc(s.subjName || subjNames[s.s] || s.s)}</span>
                        <span class="pb-chip err">錯 ${Number(it.wrongCount) || 1} 次</span>
                      </div>
                      <div>${it.chName ? `[${esc(it.chName)}] ` : ''}${esc(it.text || '')}</div>
                    </div>
                  `).join('');
                }).join('')
              : '<div class="pb-empty">本次考後檢討沒有待加強題目</div>'}
          </div>
        ` : ''}

        ${reportCardSummary ? `
          <div class="pb-sec-h"><span>🎓 學期成績單摘要</span></div>
          <div class="pb-card-stat">
            <div class="pb-card-top">
              <span>各科掌握度</span>
              <b>${reportCardSummary.overallAcc !== null && reportCardSummary.overallAcc !== undefined ? `總答對率 ${reportCardSummary.overallAcc}%` : `完成 ${Number(reportCardSummary.studyDaysCount) || 0} 天`}</b>
            </div>
            <div class="pb-card-sub">
              ${reportCardSummary.bySubject.map((s) => `${esc(s.name)} ${Number(s.mastery) || 0}%`).join('・')}
            </div>
            ${reportCardSummary.cards ? `<div class="pb-card-sub">背誦卡：已學 ${Number(reportCardSummary.cards.learned) || 0}・熟練 ${Number(reportCardSummary.cards.mastered) || 0} / ${Number(reportCardSummary.cards.total) || 0} 張</div>` : ''}
            ${reportCardSummary.achievements ? `<div class="pb-card-sub">🏅 解鎖成就：${Number(reportCardSummary.achievements.unlockedCount) || 0} / ${Number(reportCardSummary.achievements.totalCount) || 0}</div>` : ''}
          </div>
        ` : ''}
      </section>
    `;
  }

  /* ==================== 設定卡片 ==================== */
  function renderSetupCard() {
    const subs = (state.board && Array.isArray(state.board.subs)) ? state.board.subs : [];
    const hasCfg = Boolean(state.cfg.url && state.cfg.parentKey);
    const subStatus = !state.subChecked ? '檢查中…' : (state.sub ? '✅ 這台裝置已開啟通知' : '未開啟');

    return `
      <div class="pb-card pb-setup-card" id="pb-setup-card">
        <h2>⚙️ 連線與通知設定</h2>
        <p class="pb-setup-desc">
          資料與推播完全獨立於其他專案，密碼僅儲存在這支手機本機。請填入專屬 Apps Script 網址、<code>PARENT_KEY</code> 與這支手機名稱。
        </p>
        <label class="pb-field">
          <span>Apps Script 網頁應用程式網址（/exec）</span>
          <input type="url" id="pb-in-url" value="${esc(state.cfg.url)}" placeholder="https://script.google.com/macros/s/.../exec" autocomplete="off" spellcheck="false">
        </label>
        <label class="pb-field">
          <span>家長密碼（PARENT_KEY）</span>
          <input type="password" id="pb-in-key" value="${esc(state.cfg.parentKey)}" placeholder="輸入 Apps Script 指令碼屬性的 PARENT_KEY" autocomplete="off">
        </label>
        <label class="pb-field">
          <span>這支手機名稱</span>
          <input type="text" id="pb-in-dev" value="${esc(state.cfg.device)}" placeholder="例如：爸爸 iPhone、媽媽 iPhone" maxlength="40">
        </label>

        <div class="pb-btn-row">
          <button type="button" class="pb-btn" id="pb-save-connect">${state.loading ? '連線中…' : '💾 儲存並連線'}</button>
          ${!state.sub
            ? `<button type="button" class="pb-btn green" id="pb-btn-sub" ${state.busySub ? 'disabled' : ''}>${state.busySub ? '開啟中…' : '🔔 開啟通知'}</button>`
            : `<button type="button" class="pb-btn green" id="pb-btn-test-push">📨 傳送測試通知</button>
               <button type="button" class="pb-btn danger" id="pb-btn-unsub" ${state.busySub ? 'disabled' : ''}>🔕 關閉通知</button>`}
          ${hasCfg && state.board ? '<button type="button" class="pb-btn ghost" id="pb-close-setup">返回看板</button>' : ''}
        </div>

        <div class="pb-sub-box">
          <h3>🔔 iPhone 推播狀態：${esc(subStatus)}</h3>
          <div class="pb-sub-list">
            ${subs.length
              ? '已訂閱裝置：' + subs.map((s) => `${esc(s.device || '裝置')}${s.createdAt ? `（${esc(s.createdAt)}）` : ''}`).join('、')
              : '目前尚無訂閱裝置。'}
            ${state.board && state.board.lastPush ? `<br>上次推播：${esc(state.board.lastPush)}` : ''}
          </div>
        </div>
      </div>
    `;
  }

  /* ==================== 主繪製 ==================== */
  function render() {
    const root = document.getElementById('app');
    if (!root) return;

    const showIosGuide = isIOS() && !isStandalone();
    const hasBoard = Boolean(state.board && state.board.grades);
    const dates = hasBoard && state.board.grades['5'] && Array.isArray(state.board.grades['5'].trend14)
      ? state.board.grades['5'].trend14.map((x) => x.date).slice().reverse()
      : [];
    const curDate = state.selectedDate || (state.board && state.board.today) || '';

    let html = `
      <header class="pb-topbar">
        <div class="pb-brand">
          <h1>📚 DailyStudy</h1>
          <span class="pb-badge">爸媽看板</span>
        </div>
        <div class="pb-actions">
          ${hasBoard && !state.sub ? `<button type="button" class="pb-nav-btn green" id="pb-top-sub" ${state.busySub ? 'disabled' : ''}>🔔 開啟通知</button>` : ''}
          ${state.sub ? '<span class="pb-status-pill done">🔔 通知已開</span>' : ''}
          ${state.cfg.url ? `<button type="button" class="pb-nav-btn" id="pb-refresh" ${state.loading ? 'disabled' : ''}>${state.loading ? '更新中…' : '🔄 更新'}</button>` : ''}
          <button type="button" class="pb-nav-btn" id="pb-open-setup">⚙️ 設定</button>
        </div>
      </header>
    `;

    if (showIosGuide) {
      html += `
        <div class="pb-banner">
          📱 <b>iPhone 開啟通知步驟：</b>請先點 Safari 底部「<b>分享 → 加入主畫面</b>」，再從主畫面點開「學習看板」圖示，才能開啟 iOS 推播通知。
        </div>
      `;
    }

    if (state.error) {
      html += `<div class="pb-banner err">⚠️ ${esc(state.error)}</div>`;
    }

    if (state.showSetup || !state.cfg.url || !state.cfg.parentKey) {
      html += renderSetupCard();
    }

    if (hasBoard) {
      const visibleGrades = state.tab === '5' ? ['5'] : (state.tab === '7' ? ['7'] : ['5', '7']);
      html += `
        <div class="pb-toolbar">
          <div class="pb-tabs" role="tablist">
            <button type="button" class="pb-tab ${state.tab === 'all' ? 'on' : ''}" data-tab="all">雙寶總覽</button>
            <button type="button" class="pb-tab ${state.tab === '5' ? 'on' : ''}" data-tab="5">🎒 小五</button>
            <button type="button" class="pb-tab ${state.tab === '7' ? 'on' : ''}" data-tab="7">📘 國一</button>
          </div>
          ${dates.length ? `
            <label class="pb-date-pick">
              <span>📅 日期</span>
              <select id="pb-date-sel">
                ${dates.map((d) => `<option value="${esc(d)}" ${d === curDate ? 'selected' : ''}>${esc(d)}${d === state.board.today ? '（今天）' : ''}</option>`).join('')}
              </select>
            </label>
          ` : ''}
        </div>
        <main class="pb-grid ${visibleGrades.length === 1 ? 'single' : ''}" id="pb-board-grid">
          ${visibleGrades.map(renderChildCard).join('')}
        </main>
        <div class="pb-foot">
          今日基準：${esc(state.board.today || '')}・資料來源為專屬學習紀錄試算表（近 14 天）
        </div>
      `;
    } else if (!state.showSetup && state.loading) {
      html += `<div class="pb-card" style="text-align:center;font-weight:800">📡 正在讀取孩子近 14 天學習紀錄…</div>`;
    }

    root.innerHTML = html;
    bindEvents(root);
  }

  function readSetupInputs(root) {
    const u = root.querySelector('#pb-in-url');
    const k = root.querySelector('#pb-in-key');
    const d = root.querySelector('#pb-in-dev');
    if (!u || !k || !d) return state.cfg;
    return saveCfg({ url: u.value, parentKey: k.value, device: d.value });
  }

  function bindEvents(root) {
    const refBtn = root.querySelector('#pb-refresh');
    if (refBtn) refBtn.addEventListener('click', () => loadBoard(false));

    const openSet = root.querySelector('#pb-open-setup');
    if (openSet) {
      openSet.addEventListener('click', () => {
        state.showSetup = !state.showSetup;
        render();
      });
    }

    const topSub = root.querySelector('#pb-top-sub');
    if (topSub) topSub.addEventListener('click', enablePush);

    const saveBtn = root.querySelector('#pb-save-connect');
    if (saveBtn) {
      saveBtn.addEventListener('click', async () => {
        const cfg = readSetupInputs(root);
        if (!cfg.url) { toast('請填入 Apps Script 網址'); return; }
        if (!cfg.parentKey) { toast('請填入家長密碼（PARENT_KEY）'); return; }
        const ok = await loadBoard(false);
        if (ok) toast('✅ 已連線並載入學習看板');
      });
    }

    const subBtn = root.querySelector('#pb-btn-sub');
    if (subBtn) {
      subBtn.addEventListener('click', () => {
        readSetupInputs(root);
        enablePush();
      });
    }

    const unsubBtn = root.querySelector('#pb-btn-unsub');
    if (unsubBtn) unsubBtn.addEventListener('click', disablePush);

    const testPushBtn = root.querySelector('#pb-btn-test-push');
    if (testPushBtn) testPushBtn.addEventListener('click', sendTestPush);

    const closeSet = root.querySelector('#pb-close-setup');
    if (closeSet) {
      closeSet.addEventListener('click', () => {
        state.showSetup = false;
        render();
      });
    }

    root.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.tab = btn.dataset.tab;
        state.focusGrade = btn.dataset.tab === 'all' ? '' : btn.dataset.tab;
        render();
      });
    });

    const dateSel = root.querySelector('#pb-date-sel');
    if (dateSel) {
      dateSel.addEventListener('change', () => {
        state.selectedDate = dateSel.value;
        render();
      });
    }
  }

  /* ==================== 啟動與 Service Worker 註冊 ==================== */
  parseInitialUrl();
  if (!state.cfg.url || !state.cfg.parentKey) {
    state.showSetup = true;
  }
  render();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').then(() => checkSubscription()).catch(() => {
      state.subChecked = true;
      render();
    });
    navigator.serviceWorker.addEventListener('message', (e) => {
      if (e.data && e.data.type === 'jump') {
        applyJumpParams(e.data.grade, e.data.date);
        render();
        loadBoard(true);
      }
    });
  } else {
    state.subChecked = true;
    render();
  }

  if (state.cfg.url && state.cfg.parentKey) {
    loadBoard(false);
  }

  // 除錯與測試用介面
  window.__parentBoard = {
    state,
    loadBoard,
    applyJumpParams,
    render,
  };
})();
