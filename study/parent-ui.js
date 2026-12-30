// 家長設定精靈、課程設定、內容檢查表、手動加題、備份還原（畫面）。作答與出題規則在 engine.js
import * as E from './engine.js';
import { LOW_QUESTIONS } from './config.js';
const C = E.Content;
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const examName = (g, n) => (n ? E.getExams(g)[n - 1]?.name || `第 ${n} 次段考` : '總複習');
const NEED = {
  chi: '生字表、課文重點', mat: '習作常錯的題型', soc: '老師講義的重點', sci: '實驗和老師講義的重點', eng: '課本單字表、句型',
};

// ---- 年級與版本 ----
export function courseFormHtml(grade, { pubs = {}, extra = false } = {}) {
  return `<div class="ds-form" data-ds-course>
    <label class="ds-row"><span>年級</span><select data-ds-grade>${Object.entries(C.GRADES).map(([g, n]) => `<option value="${g}" ${Number(g) === Number(grade) ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <small class="ds-help">版本印在課本封面，每一科可以不同。</small>
    <div data-ds-pubs>${pubRows(grade, pubs, extra)}</div>
  </div>`;
}
function pubRows(grade, pubs, extra) {
  return C.SUBJECT_IDS.map(s => `<fieldset class="ds-pub"><legend>${esc(C.subjName(s, grade))}</legend>
    ${[...C.pubsFor(grade, s).map(p => [p, C.PUBS[p]]), ['', '不用']].map(([v, n]) => `<label class="ds-pill"><input type="radio" name="ds-${s}" value="${v}" ${(pubs[s] || '') === v ? 'checked' : ''}><span>${n}</span></label>`).join('')}
  </fieldset>${s === 'eng' ? `<label class="ds-check"><input type="checkbox" data-ds-extra ${extra ? 'checked' : ''}><span>英文加入「單字文法總複習」（約 4,500 題，不分版本）</span></label>` : ''}`).join('');
}
export function readCourse(root) {
  const pubs = {};
  for (const s of C.SUBJECT_IDS) pubs[s] = root.querySelector(`input[name="ds-${s}"]:checked`)?.value || '';
  return { grade: Number(root.querySelector('[data-ds-grade]').value), pubs, extra: Boolean(root.querySelector('[data-ds-extra]')?.checked) };
}
export function bindCourse(root, onChange = () => {}) {
  root.querySelector('[data-ds-grade]').addEventListener('change', (ev) => {
    const cur = readCourse(root), g = Number(ev.target.value), saved = E.getState().pubs[g];
    const keep = Object.fromEntries(C.SUBJECT_IDS.map(s => [s, C.pubsFor(g, s).includes(cur.pubs[s]) ? cur.pubs[s] : '']));
    root.querySelector('[data-ds-pubs]').innerHTML = pubRows(g, saved || keep, saved ? E.getPubs(g).extra : cur.extra);
    onChange();
  });
  root.addEventListener('change', (ev) => { if (!ev.target.matches('[data-ds-grade]')) onChange(); });
}
export function saveCourse(v) {
  if (!Object.values(v.pubs).some(Boolean) && !v.extra) return '至少要選一科的版本';
  E.setGrade(v.grade);
  E.setPubs(v.grade, v.pubs, v.extra);
  return '';
}

// ---- 內容檢查表 ----
export function lowItems(data) {
  const out = [];
  for (const { subj, exams } of C.coverage(data, E.isPlayableQuestion)) {
    const hasExtra = exams.some(x => !x.exam && x.q > 0);
    for (const x of exams) if (x.exam && x.q < LOW_QUESTIONS && !(subj.id === 'eng' && hasExtra)) out.push({ subj, exam: x.exam, q: x.q });
  }
  return out;
}
export function checklistHtml(data) {
  return `<table class="st-p-table ds-cover"><thead><tr><th>科目</th><th>已經有</th><th>建議家長補上</th></tr></thead><tbody>
  ${C.coverage(data, E.isPlayableQuestion).map(({ subj, exams }) => {
    const low = exams.some(x => x.exam && x.q < LOW_QUESTIONS);
    return `<tr data-ds-cover="${subj.id}"><td><b>${subj.icon} ${esc(subj.name)}</b><br><small>${esc(subj.publisher)}</small></td>
      <td>${exams.map(x => `<div>${esc(examName(data.grade, x.exam))}：<b>${x.q}</b> 題${x.cards ? `、${x.cards} 張卡` : ''}${x.notes ? `、${x.notes} 條重點` : ''}${x.exam && x.q < LOW_QUESTIONS ? ' <em class="ds-low">偏少</em>' : ''}</div>`).join('')}</td>
      <td>${low ? esc(NEED[subj.id]) : '對照學校公布的段考範圍'}</td></tr>`;
  }).join('')}</tbody></table>
  <small class="ds-help">不補也能開始。之後可以在「家長專區 → 題庫」加上。</small>`;
}

// ---- 第一次使用的設定精靈 ----
export function renderSetup(el, { hooks, onDone, onCancel }) {
  const st = E.getState();
  let step = 1, course = { grade: st.grade || 0, ...E.getPubs(st.grade || 5) }, data = null;
  if (!st.grade) course = { grade: 0, pubs: {}, extra: false };
  const steps = ['家長密碼', '年級與版本', '日期', '內容檢查'];
  const frame = (body, next, back) => {
    el.innerHTML = `<div class="st-wrap ds-setup"><h1 class="st-title">👨‍👩‍👧 家長設定</h1>
      <ol class="ds-steps">${steps.map((n, i) => `<li class="${i + 1 === step ? 'on' : i + 1 < step ? 'ok' : ''}">${n}</li>`).join('')}</ol>
      <div class="st-card">${body}<div class="ds-err" id="ds-err" role="alert"></div></div>
      <div class="ds-nav">${back ? `<button class="btn ghost" id="ds-back">${back}</button>` : ''}<button class="btn" id="ds-next">${next}</button></div></div>`;
    el.scrollTop = 0;
  };
  const $ = (q) => el.querySelector(q), err = (m) => { $('#ds-err').textContent = m; };
  const go = (n) => { step = n; [null, s1, s2, s3, s4][n](); };
  const backOut = onCancel ? '稍後再設定' : '';

  function s1() {
    const has = hooks.hasParentPin();
    frame(`<h2>${has ? '請輸入家長密碼' : '設定 4 位數家長密碼'}</h2>
      <p>${has ? '確認是家長本人再修改設定。' : '孩子要改版本、範圍或看更早的章節時，會需要這組密碼。'}</p>
      <label class="ds-row"><span>密碼</span><input type="password" inputmode="numeric" maxlength="8" id="ds-pin" autocomplete="off"></label>
      ${has ? '' : '<label class="ds-row"><span>再輸入一次</span><input type="password" inputmode="numeric" maxlength="4" id="ds-pin2" autocomplete="off"></label>'}`, '下一步', backOut);
    const next = () => {
      const v = $('#ds-pin').value.trim();
      if (has) { const r = hooks.verifyParentPin(v); if (!r.ok) return err(r.msg || '密碼不對'); return go(2); }
      if (!/^\d{4}$/.test(v)) return err('請輸入 4 位數字');
      if ($('#ds-pin2').value.trim() !== v) return err('兩次不一樣，請再輸入一次');
      hooks.setParentPin(v); go(2);
    };
    $('#ds-next').addEventListener('click', next);
    el.querySelectorAll('input').forEach(i => i.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') next(); }));
    $('#ds-back')?.addEventListener('click', onCancel);
  }
  function s2() {
    const g = course.grade || 5;
    frame(`<h2>孩子現在念幾年級？</h2>${courseFormHtml(g, course)}`, '下一步', '上一步');
    const root = $('[data-ds-course]'); bindCourse(root);
    $('#ds-back').addEventListener('click', () => { course = readCourse(root); go(1); });
    $('#ds-next').addEventListener('click', () => {
      course = readCourse(root); const m = saveCourse(course); if (m) return err(m);
      hooks.onUnlockChange(); go(3);
    });
  }
  function s3() {
    const d = E.getSemesterDates(), ex = E.getExams(course.grade);
    frame(`<h2>學期和段考日期</h2><p>還不知道段考日期可以先空著。考前 10 天會自動進入複習期。</p>
      <label class="ds-row"><span>開學日</span><input type="date" id="ds-start" value="${esc(d.startDate)}"></label>
      <label class="ds-row"><span>學期結束日</span><input type="date" id="ds-end" value="${esc(d.endDate)}"></label>
      ${ex.map((x, i) => `<label class="ds-row"><span>${esc(x.name)}</span><input type="date" data-ds-ex="${i}" value="${esc(x.date)}"></label>`).join('')}
      <label class="ds-row"><span>使用內容</span><select id="ds-sem">${semOptions()}</select></label>`, '下一步', '上一步');
    // 換學期時考試次數可能不同（國三下只有兩次），馬上重畫日期欄，已填的日期照名稱帶過去
    $('#ds-sem').addEventListener('change', (ev) => {
      const val = { a: $('#ds-start').value, b: $('#ds-end').value }, old = [...el.querySelectorAll('[data-ds-ex]')].map((i, n) => [ex[n].name, i.value]);
      E.setSemMode(ev.target.value); s3();
      $('#ds-start').value = val.a; $('#ds-end').value = val.b;
      const now = E.getExams(course.grade);
      el.querySelectorAll('[data-ds-ex]').forEach((i, n) => { i.value = old.find(o => o[0] === now[n].name)?.[1] || i.value; });
    });
    $('#ds-back').addEventListener('click', () => go(2));
    $('#ds-next').addEventListener('click', async () => {
      const a = $('#ds-start').value, b = $('#ds-end').value;
      if (!a || !b || a >= b) return err('學期結束日要在開學日之後');
      const dates = [...el.querySelectorAll('[data-ds-ex]')].map(i => i.value);
      const known = dates.filter(Boolean);
      if (known.some((x, i) => i && x <= known[i - 1])) return err('段考日期要照先後順序');
      E.setSemesterDates({ startDate: a, endDate: b }); hooks.setSemesterDates({ startDate: a, endDate: b });
      E.setSemMode($('#ds-sem').value);
      E.setExams(course.grade, E.getExams(course.grade).map((x, i) => ({ ...x, date: dates[i] || '' })));
      $('#ds-next').disabled = true;
      try { data = await E.loadGradeData(course.grade); go(4); } catch (e) { $('#ds-next').disabled = false; err('題庫讀取失敗，請確認網路後再按一次'); }
    });
  }
  function s4() {
    frame(`<h2>已經準備好的內容</h2><p>${esc(C.gradeName(data.grade))}${data.sem}學期。段考範圍先依單元順序推定，請之後到「家長專區 → 課程」對照學校公布的範圍。</p>${checklistHtml(data)}`, '完成，開始今日學習', '上一步');
    $('#ds-back').addEventListener('click', () => go(3));
    $('#ds-next').addEventListener('click', () => { E.markSetupDone(course.grade); hooks.onUnlockChange(); onDone(); });
  }
  go(1);
}
export function semOptions() {
  const m = E.getState().semMode, auto = (() => { const st = E.getState(), k = st.semMode; st.semMode = 'auto'; const r = E.getSemester(); st.semMode = k; return r; })();
  return [['auto', `依開學日自動（現在是${auto}學期）`], ['上', '固定用上學期'], ['下', '固定用下學期']].map(([v, n]) => `<option value="${v}" ${m === v ? 'selected' : ''}>${n}</option>`).join('');
}

// ---- 題庫分頁：檢查表、孩子回報、手動加題、匯入匯出 ----
export function bankHtml(data, form) {
  const st = E.getState(), flags = Object.entries(st.flags), hid = Object.keys(st.hidden).length;
  const mine = C.getCustom().map((x, i) => ({ x, i })).filter(({ x }) => x.grade === data.grade && x.sem === data.sem);
  const subj = data.subjects.find(s => s.id === form.subj && s.chapters.length) || data.subjects.find(s => s.pub) || data.subjects[0];
  const chs = subj.chapters.filter(c => c.exam !== 0 || !subj.pub);
  return `<div class="sec">📋 內容檢查表（${esc(C.gradeName(data.grade))}${data.sem}學期）</div>${checklistHtml(data)}
  <div class="sec">🚩 孩子回報的題目（${flags.length} 題）</div>
  <div class="st-p-sec-box" id="ds-flags">${flags.length ? flags.map(([id, f]) => `<div class="ds-item"><span><small>${esc(C.subjName(f.s, data.grade))}・${esc(data.chNames[f.ch] || '')}　${esc(f.day)}</small><b>${esc(f.q)}</b>答案：${esc(f.a)}</span><span><button class="mini" data-ds-hide="${esc(id)}">不要再出</button><button class="mini gray" data-ds-keep="${esc(id)}">題目沒問題</button></span></div>`).join('') : '<small>目前沒有。孩子做題時可以按「題目怪怪的」。</small>'}
  ${hid ? `<button class="mini gray" data-ds-unhide>恢復不再出的 ${hid} 題</button>` : ''}</div>
  <div class="sec">✏️ 自己加題目或重點</div>
  <form class="st-p-sec-box ds-form" id="ds-add">
    <label class="ds-row"><span>科目</span><select name="subj">${data.subjects.map(s => `<option value="${s.id}" ${s.id === subj.id ? 'selected' : ''}>${esc(s.name)}（${esc(s.publisher)}）</option>`).join('')}</select></label>
    <label class="ds-row"><span>單元</span><select name="unit">${chs.map(c => `<option ${c.name === form.unit ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    <label class="ds-row"><span>要加什麼</span><select name="kind"><option value="q" ${form.kind !== 'n' ? 'selected' : ''}>選擇題</option><option value="n" ${form.kind === 'n' ? 'selected' : ''}>重點</option></select></label>
    ${form.kind === 'n' ? '<label>重點<textarea name="n" rows="2" maxlength="300" required></textarea></label>' : `
    <label>題目<textarea name="q" rows="2" maxlength="400" required></textarea></label>
    <label class="ds-row"><span>正確答案</span><input name="a" maxlength="120" required></label>
    ${[1, 2, 3].map(i => `<label class="ds-row"><span>錯誤選項 ${i}</span><input name="w${i}" maxlength="120" required></label>`).join('')}
    <label class="ds-row"><span>解析（可不填）</span><input name="x" maxlength="300"></label>`}
    <button class="mini">加入</button>
  </form>
  <div class="st-p-sec-box"><b>自己加的內容：${mine.length} 筆</b>
    ${mine.map(({ x, i }) => `<div class="ds-item"><span><small>${esc(C.subjName(x.subject, x.grade))}・${esc(x.unit)}</small><b>${esc(x.q || x.n)}</b>${x.q ? `答案：${esc(x.a)}` : ''}</span><button class="mini gray" data-ds-delc="${i}">刪除</button></div>`).join('')}
    <div class="ds-btns"><button class="mini" data-ds-exp ${C.getCustom().length ? '' : 'disabled'}>匯出加題檔</button><label class="mini alt">匯入加題檔<input type="file" accept=".json,application/json" data-ds-imp hidden></label></div>
    <small>加題檔裡沒有孩子的名字和成績。</small></div>`;
}
export function bindBank(box, data, form, { toast, refresh }) {
  const on = (q, ev, fn) => box.querySelectorAll(q).forEach(b => b.addEventListener(ev, () => fn(b)));
  on('[data-ds-hide]', 'click', b => { E.resolveFlag(b.dataset.dsHide, true); refresh(); });
  on('[data-ds-keep]', 'click', b => { E.resolveFlag(b.dataset.dsKeep, false); refresh(); });
  on('[data-ds-unhide]', 'click', () => { E.unhideAll(); refresh(); });
  on('[data-ds-delc]', 'click', b => { if (!confirm('要刪除這一筆嗎？')) return; const l = C.getCustom().slice(); l.splice(Number(b.dataset.dsDelc), 1); C.setCustom(l); refresh(); });
  on('[data-ds-exp]', 'click', () => download('DailyStudy_加題檔.json', C.getCustom()));
  on('[data-ds-imp]', 'change', async (i) => { const v = await readJson(i.files[0]); if (!Array.isArray(v)) return toast('這個檔案不是加題檔'); report(C.addCustom(v)); });
  const report = (r) => { toast(r.full ? '裝置空間不足，沒有存起來' : r.added ? `已加入 ${r.added} 筆${r.bad ? `，${r.bad} 筆格式不對` : ''}` : r.bad ? '格式不對，沒有加入' : '這些內容已經有了'); if (r.added) refresh(); };
  const f = box.querySelector('#ds-add');
  ['subj', 'kind', 'unit'].forEach(k => f.elements[k].addEventListener('change', () => { form[k] = f.elements[k].value; if (k !== 'unit') refresh(); }));
  f.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const v = Object.fromEntries(new FormData(f)), s = data.subjects.find(x => x.id === v.subj);
    const base = { grade: data.grade, subject: v.subj, pub: s.pub, sem: data.sem, unit: v.unit };
    form.unit = v.unit; form.subj = v.subj;
    if (v.kind !== 'n') { const all = [v.a, v.w1, v.w2, v.w3].map(x => x.replace(/\s/g, '')); if (new Set(all).size < 4) return toast('四個選項不能相同'); }
    report(C.addCustom([v.kind === 'n' ? { ...base, n: v.n } : { ...base, q: v.q, a: v.a, w: [v.w1, v.w2, v.w3], x: v.x }]));
  });
}

// ---- 備份與還原 ----
export function download(name, obj) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(obj)], { type: 'application/json' })); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000);
}
async function readJson(file) { if (!file) return null; try { return JSON.parse(await file.text()); } catch { return null; } }
const SAVE_KEY = 'hero-save-v1', DIFF_KEY = 'heroDifficulty';   // DIFF_KEY：怪物難度（game.js 讀取時會檢查內容）
const getLs = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
export const backupHtml = () => `<div class="sec">💾 備份與還原</div><div class="st-p-sec-box"><small>換裝置或清除瀏覽器資料前，先下載備份。裡面有孩子的學習紀錄和遊戲進度，不要給別人。家長密碼不會放進備份。</small>
  <div class="ds-btns"><button class="mini" data-ds-backup>下載備份</button><label class="mini alt">還原備份<input type="file" accept=".json,application/json" data-ds-restore hidden></label></div></div>`;
export function bindBackup(box, { toast, beforeRestore }) {
  box.querySelector('[data-ds-backup]').addEventListener('click', () => {
    const save = getLs(SAVE_KEY), study = getLs(E.STUDY.storageKey);
    if (save) save.pin = ''; if (study) study.pin = '';
    download(`DailyStudy_備份_${E.currentDay()}.json`, { app: 'DailyStudy', v: 1, save, study, custom: C.getCustom(), diff: getLs(DIFF_KEY) });
  });
  box.querySelector('[data-ds-restore]').addEventListener('change', async (ev) => {
    const v = await readJson(ev.target.files[0]); ev.target.value = '';
    if (!v || v.app !== 'DailyStudy' || !v.study || typeof v.study !== 'object') return toast('這不是 DailyStudy 的備份檔');
    if (!confirm('還原後，這台裝置現在的學習紀錄和遊戲進度會被備份取代。要繼續嗎？')) return;
    const pin = getLs(SAVE_KEY)?.pin || E.getState().pin || '';
    const keys = [E.STUDY.storageKey, SAVE_KEY, C.CUSTOM_KEY], old = keys.map(k => localStorage.getItem(k));
    beforeRestore();
    try {
      v.study.pin = pin; localStorage.setItem(E.STUDY.storageKey, JSON.stringify(v.study));
      if (v.save && typeof v.save === 'object') { v.save.pin = pin; localStorage.setItem(SAVE_KEY, JSON.stringify(v.save)); } else localStorage.removeItem(SAVE_KEY);
      localStorage.setItem(C.CUSTOM_KEY, JSON.stringify(Array.isArray(v.custom) ? v.custom.map(C.cleanCustom).filter(Boolean) : []));
      if (v.diff && typeof v.diff === 'object') localStorage.setItem(DIFF_KEY, JSON.stringify(v.diff));
      localStorage.removeItem(E.QUIZ_KEY);
    } catch {
      keys.forEach(k => localStorage.removeItem(k));
      keys.forEach((k, i) => { if (old[i] !== null) localStorage.setItem(k, old[i]); });
      alert('裝置空間不足，還原沒有完成，原本的資料都還在');
    }
    location.reload();
  });
}
