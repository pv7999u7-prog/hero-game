// 內容載入器：依年級、學期、各科版本組出題庫、背誦卡和重點（內建題庫＋上學期複習＋家長自己加的）
import PACKS from './packs/index.js';

export const GRADES = { 3: '小三', 4: '小四', 5: '小五', 6: '小六', 7: '國一', 8: '國二', 9: '國三' };
export const PUBS = { kx: '康軒', hl: '翰林', ny: '南一' };
export const ICONS = { chi: '📖', mat: '📐', soc: '🌏', sci: '🔬', eng: '🔤' };
const NAMES = { chi: '國語', mat: '數學', soc: '社會', sci: '自然', eng: '英文' };
export const SUBJECT_IDS = ['chi', 'mat', 'soc', 'sci', 'eng'];
export const CUSTOM_KEY = 'daily-study-custom-v1';

export const normGrade = (g) => (GRADES[Number(g)] ? Number(g) : 5);
export const gradeName = (g) => GRADES[normGrade(g)];
export const subjName = (s, g) => (s === 'chi' && normGrade(g) >= 7 ? '國文' : NAMES[s] || s);
export const pubsFor = (g, s) => Object.keys(PUBS).filter(p => (PACKS[normGrade(g)]?.[s] || []).includes(p));

// 這兩個年級的上學期另有題型較完整的舊題庫（手寫、排序、是非），版本相同時優先使用
export const LEGACY = {
  5: { chi: 'ny', mat: 'ny', soc: 'kx', sci: 'hl' },
  7: { chi: 'hl', mat: 'hl', soc: 'hl', sci: 'hl' },
};
export function defaultPubs(g) {
  const l = LEGACY[normGrade(g)];
  return l ? { ...l, eng: '' } : null;
}

// ---- 家長自己加的題目與重點 ----
const okStr = (v, n) => typeof v === 'string' && v.trim().length > 0 && v.length <= n;
export function cleanCustom(x) {
  if (!x || typeof x !== 'object' || !GRADES[x.grade] || !SUBJECT_IDS.includes(x.subject) || !(PUBS[x.pub] || x.pub === '')) return null;
  if ((x.sem !== '上' && x.sem !== '下') || !okStr(x.unit, 160)) return null;
  const o = { grade: Number(x.grade), subject: x.subject, pub: x.pub, sem: x.sem, unit: x.unit.trim() };
  if (okStr(x.src, 400)) o.src = x.src.trim();
  if (okStr(x.q, 400) && okStr(x.a, 120) && Array.isArray(x.w) && x.w.length === 3 && x.w.every(w => okStr(w, 120))) {
    const all = [x.a, ...x.w].map(v => v.trim());
    if (new Set(all.map(v => v.replace(/\s/g, ''))).size !== 4) return null;
    return { ...o, q: x.q.trim(), a: all[0], w: all.slice(1), x: okStr(x.x, 300) ? x.x.trim() : '' };
  }
  return okStr(x.n, 300) ? { ...o, n: x.n.trim() } : null;
}
// 填空卡：同一句裡又出現答案的地方遮起來，免得照抄
const KEEP = ['you'];   // 答案同時是題目線索，不能遮
export function maskCard(c) {
  const a = String(c.answer || '');
  if (c.kind !== 'cloze' || !a || a.includes(' ') || KEEP.includes(a) || !c.front.includes(a)) return c;
  const esc = a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = /^[\x20-\x7e]+$/.test(a) ? new RegExp(`(^|[^A-Za-z'])${esc}(?![A-Za-z'])`, 'g') : new RegExp(`()${esc}`, 'g');
  const front = c.front.replace(re, (m, p) => `${p}＿＿`);
  return front === c.front ? c : { ...c, front };
}
let customCache = null, customVer = 0;
export function getCustom() {
  if (customCache) return customCache;
  try { customCache = (JSON.parse(localStorage.getItem(CUSTOM_KEY)) || []).map(cleanCustom).filter(Boolean); } catch { customCache = []; }
  return customCache;
}
export function setCustom(list) {
  const old = getCustom();
  const next = list.map(cleanCustom).filter(Boolean);
  try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(next)); } catch { customCache = old; return false; }
  customCache = next; customVer++;
  return true;
}
const customKeyOf = (x) => [x.grade, x.subject, x.pub, x.sem, x.unit, x.q || '重點' + x.n].join('|');
export function addCustom(items) {
  const cur = getCustom(), have = new Set(cur.map(customKeyOf)), add = [];
  let bad = 0;
  for (const r of items) {
    const x = cleanCustom(r);
    if (!x) { bad++; continue; }
    if (have.has(customKeyOf(x))) continue;
    have.add(customKeyOf(x)); add.push(x);
  }
  if (add.length && !setCustom([...cur, ...add])) return { added: 0, bad, full: true };
  return { added: add.length, bad, full: false };
}
const hash = (s) => { let a = 5381, b = 52711; for (const c of s) { const n = c.codePointAt(0); a = ((a * 33) ^ n) >>> 0; b = (b * 31 + n) >>> 0; } return a.toString(36) + b.toString(36); };

// ---- 組合 ----
export const keyOf = (g, sem, pubs, extra) => [normGrade(g), sem, SUBJECT_IDS.map(s => pubs?.[s] || '-').join(','), extra ? 1 : 0].join('|');
let cache = { key: '', data: null };
const imp = (p) => import(p);

async function part(g, s, pub, sem) {
  if (sem === '上' && LEGACY[g]?.[s] === pub) {
    const [d, c, alt] = await Promise.all([imp(`./data/g${g}.js`), imp(`./data/cards_g${g}.js`), imp('./data/alt.js').catch(() => null)]);
    const sub = d.default.subjects.find(x => x.id === s);
    // 國一和小五的舊題庫有 168 題編號一樣、內容不同：國一的編號加上 g7_，錯題本和紀錄才不會互相混到
    const id7 = (x, k) => (g === 7 && x[k] ? { ...x, [k]: 'g7_' + x[k] } : x);
    return { chapters: sub.chapters, questions: [...d.default.questions, ...(alt?.default[g] || [])].filter(q => q.s === s).map(q => id7(q, 'id')), cards: c.default.filter(x => x.s === s).map(x => id7(x, 'qid')) };
  }
  const m = await imp(`./packs/g${g}_${s}_${pub}.js`);
  return m.default[sem] || { chapters: [], questions: [], cards: [] };
}

export async function loadContent(grade, { sem, pubs, extra, hidden = {} }) {
  const g = normGrade(grade), key = `${keyOf(g, sem, pubs, extra)}|${customVer}|${Object.keys(hidden).sort().join(',')}`;
  if (cache.key === key) return cache.data;
  const data = { key, grade: g, sem, subjects: [], questions: [], cards: [], chNames: {} };
  const parts = await Promise.all(SUBJECT_IDS.map(async (s) => {
    const pub = pubsFor(g, s).includes(pubs?.[s]) ? pubs[s] : '';
    const [cur, prev, eng, engCards] = await Promise.all([
      pub ? part(g, s, pub, sem) : null,
      pub && sem === '下' ? part(g, s, pub, '上') : null,
      s === 'eng' && extra ? imp('./data/eng.js') : null,
      s === 'eng' && extra ? imp('./data/cards_eng.js') : null,
    ]);
    return { s, pub, cur, prev, eng, engCards };
  }));
  const custom = getCustom().filter(x => x.grade === g && x.sem === sem);
  for (const { s, pub, cur, prev, eng, engCards } of parts) {
    if (!cur && !eng) continue;
    const chapters = (cur?.chapters || []).map(c => ({ ...c }));
    const qs = [...(cur?.questions || [])], cards = [...(cur?.cards || [])];
    if (eng) {
      // 單字文法總複習：不屬於任何一次段考，所以不會自動放進考試範圍
      chapters.push(...eng.ENG_SUBJECT.chapters.map(c => ({ ...c, exam: 0 })));
      qs.push(...eng.ENG_QUESTIONS); cards.push(...engCards.ENG_CARDS);
    }
    // 同一學期有同名單元時加上（一）（二），選章節和家長加題才分得出來
    const names = {}, nth = {};
    for (const c of chapters) names[c.name] = (names[c.name] || 0) + 1;
    for (const c of chapters) if (names[c.name] > 1) { const n = nth[c.name] = (nth[c.name] || 0) + 1; c.name0 = c.name; c.name += `（${'一二三四五六'[n - 1] || n}）`; }
    for (const x of custom) {
      if (x.subject !== s || x.pub !== pub) continue;
      const ch = chapters.find(c => c.name === x.unit) || chapters.find(c => c.name0 === x.unit);
      if (!ch) continue;
      if (x.n) (ch.own = ch.own || []).push(x);
      else qs.push({ id: 'u-' + hash(x.q + '|' + x.a), s, ch: ch.key, sec: '', t: 'mc', q: x.q, o: [x.a, ...x.w], a: 0, e: x.x, lv: 1, own: true });
    }
    for (const c of chapters) data.chNames[c.key] = c.name;
    for (const c of prev?.chapters || []) data.chNames[c.key] = data.chNames[c.key] || `上學期・${c.name}`;
    data.subjects.push({ id: s, name: subjName(s, g), icon: ICONS[s], pub, publisher: pub ? `${PUBS[pub]}版` : '單字文法', chapters });
    data.questions.push(...qs, ...(prev?.questions || []).map(q => ({ ...q, prev: true })));
    data.cards.push(...cards, ...(prev?.cards || []).map(c => ({ ...c, prev: true })));
  }
  // 上下學期都有的「能力」題和卡只留一份；標 both，暖身週複習上學期時仍然用得到
  const once = (list, bad) => {
    const at = new Map(), out = [];
    for (const x of list) {
      if (bad(x)) continue;
      if (!at.has(x.id)) { at.set(x.id, out.length); out.push(x); } else if (x.prev) { const i = at.get(x.id); if (!out[i].prev && !out[i].both) out[i] = { ...out[i], both: true }; }
    }
    return out;
  };
  data.questions = once(data.questions, q => hidden[q.id]);
  data.cards = once(data.cards, c => (c.qid && hidden[c.qid]) || hidden[c.id]);
  data.cards = data.cards.map(maskCard);
  cache = { key, data };
  return data;
}

// 內容檢查表：每科每次段考有幾題、幾張卡、幾條重點
export function coverage(data, playable = () => true) {
  return data.subjects.map(s => {
    const ex = new Map();
    const at = (n) => { if (!ex.has(n)) ex.set(n, { exam: n, q: 0, cards: 0, notes: 0, chapters: 0 }); return ex.get(n); };
    const byCh = new Map(s.chapters.map(c => [c.key, c]));
    for (const c of s.chapters) { const r = at(c.exam || 0); r.chapters++; r.notes += (c.n?.length || 0) + (c.own?.length || 0); }
    for (const q of data.questions) if (q.s === s.id && !q.prev && byCh.has(q.ch) && playable(q)) at(byCh.get(q.ch).exam || 0).q++;
    for (const c of data.cards) if (c.s === s.id && !c.prev && byCh.has(c.ch)) at(byCh.get(c.ch).exam || 0).cards++;
    return { subj: s, exams: [...ex.values()].sort((a, b) => (a.exam || 9) - (b.exam || 9)) };
  });
}
