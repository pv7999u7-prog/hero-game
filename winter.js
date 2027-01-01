// 寒假搶先玩：家長開放一次玩一段時間；5 天份內容任選、可重玩。用系統給的角色，不動孩子的存檔、沒有獎勵，只記「玩過」
const KEY = 'hero-winter-v1', GO = 'heroWinterGo', OUT = 'heroWinterOut';
export const MINUTES = [15, 20, 30];
// st：這一天的場景與角色程度；章末 Boss、雙子護法、三頭炎龍留到學期中，不先曝光
export const DAYS = [
  { name: '草原冒險', st: 5, games: ['starfall', 'whack'], boss: 16 },
  { name: '糖霜派對', st: 29, games: ['melontower', 'sneeze'], boss: 40 },
  { name: '沙海追逐', st: 53, games: ['mimic', 'boarbump'], boss: 64 },
  { name: '雪地挑戰', st: 77, games: ['icerink', 'survive'], boss: 88 },
  { name: '星塵對決', st: 101, games: ['rhythm', 'shadow'], boss: 104 },
];
export const ATK = 0.75;   // 角色和招式都是第一次用，怪物攻擊力打 75 折
const ss = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k) === '1'; if (v) sessionStorage.setItem(k, '1'); else sessionStorage.removeItem(k); } catch (_) { /* 無痕模式 */ } return false; };
export const wantGo = () => ss(GO);
export const setGo = (v) => ss(GO, v);
export const wasOut = () => ss(OUT);
export const setOut = (v) => ss(OUT, v);
export function read() {
  let c = null; try { c = JSON.parse(localStorage.getItem(KEY)); } catch (_) { /* 壞掉就當沒開過 */ }
  c = c && typeof c === 'object' ? c : {};
  return { day: String(c.day || ''), left: Math.max(0, Number(c.left) || 0), min: MINUTES.includes(c.min) ? c.min : 20, cls: c.cls === 'mage' ? 'mage' : 'knight', gender: c.gender === 'female' || c.gender === 'male' ? c.gender : '', done: c.done && typeof c.done === 'object' ? c.done : {} };
}
export function write(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); return true; } catch (_) { return false; } }
export const live = (today, c = read()) => c.day === today && c.left > 0;
export const items = (i) => { const d = DAYS[i]; return [{ k: `${i}-m`, stage: d.st }, ...d.games.map((g) => ({ k: `${i}-${g}`, stage: d.st, special: g })), { k: `${i}-b`, stage: d.boss, boss: true }]; };
export const find = (k) => { for (let i = 0; i < DAYS.length; i++) { const it = items(i).find((x) => x.k === k); if (it) return it; } return null; };
// 小遊戲「下次不再顯示說明」、影子對決等級只記在這台裝置：體驗時改的不留到正式進度
const keep = (k) => /^hero-sp-/.test(k) || /intro/i.test(k);
export const snapPrefs = () => { const o = {}; try { for (const k of Object.keys(localStorage)) if (keep(k)) o[k] = localStorage.getItem(k); } catch (_) { /* 略 */ } return o; };
export const restorePrefs = (o) => { try { for (const k of Object.keys(localStorage)) if (keep(k) && !(k in o)) localStorage.removeItem(k); for (const k in o) localStorage.setItem(k, o[k]); } catch (_) { /* 略 */ } };
export const minLeft = (c) => Math.max(1, Math.ceil(c.left / 60));
export function cardHtml(today) {
  const c = read(), on = live(today, c);
  return `<div class="pv-card wt-card"><div class="prow"><span><b>❄️ 寒假搶先玩</b>：<b>${on ? `開放中，剩 ${minLeft(c)} 分鐘` : '未開放'}</b><small>5 天份不同的關卡、小遊戲和 Boss，孩子可以跳著選、重複玩。用系統給的角色，沒有獎勵，也不影響正式進度。開放後當天有效，時間用完可以再開。</small></span></div>
  <div class="prow"><span>這次可以玩多久</span><select id="pv-wmin">${MINUTES.map((m) => `<option value="${m}" ${m === c.min ? 'selected' : ''}>${m} 分鐘</option>`).join('')}</select></div>
  <div class="prow"><span><small>開放後，首頁會出現「寒假搶先玩」按鈕</small></span><span><button class="mini" data-p="wtOn">${on ? '重新計時' : '開放'}</button>${on ? ' <button class="mini alt" data-p="wtGo">進去玩</button> <button class="mini gray" data-p="wtOff">關閉</button>' : ''}</span></div></div>`;
}
export function menuHtml(today, { names, boss, map, girl, gender }) {
  const c = read(), on = live(today, c), seg = (k, list, cur) => `<span class="wt-seg">${list.map(([v, t]) => `<button data-wt="${k}" data-v="${v}" class="${v === cur ? 'on' : ''}">${t}</button>`).join('')}</span>`;
  const label = (it) => it.boss ? `👑 ${boss(it.stage)}` : it.special ? `${names[it.special].icon} ${names[it.special].name}` : '⚔️ 打怪關卡';
  return `<div class="wt-hd"><button class="btn ghost" data-wt="back">← 回首頁</button><div><b>❄️ 寒假搶先玩</b><span>${on ? `想先玩哪一天都可以，還能玩 ${minLeft(c)} 分鐘` : '這次的時間用完了，想再玩請找家長開放'}</span></div><div class="wt-pick">${seg('cls', [['knight', '⚔️ 劍士'], ['mage', '🔮 法師']], c.cls)}${girl ? seg('gender', [['male', '👦'], ['female', '👧']], c.gender || gender) : ''}</div></div>
  <div class="wt-days">${DAYS.map((d, i) => { const l = items(i), n = l.filter((x) => c.done[x.k]).length; return `<section class="${n === l.length ? 'all' : ''}"><header style="background-image:linear-gradient(rgba(30,14,60,.1),rgba(30,14,60,.62)),url('${map(i + 1)}')"><b>第 ${i + 1} 天</b><span>${d.name}</span><em>${n === l.length ? '✓ 全部玩過' : `${n} / ${l.length}`}</em></header>${l.map((x) => `<button data-wt="play" data-v="${x.k}" ${on ? '' : 'disabled'} class="${x.boss ? 'boss' : ''}"><span>${label(x)}</span>${c.done[x.k] ? `<i>${c.done[x.k] > 1 ? '✓ 過關' : '玩過'}</i>` : ''}</button>`).join('')}</section>`; }).join('')}</div>
  <p class="wt-note">這是借來的未來勇者，等級和裝備都先幫你準備好了。開學後，要從自己的第 1 關慢慢練到這麼強！</p>`;
}
