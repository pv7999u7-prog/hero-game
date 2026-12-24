// 全遊戲共用的手繪風圖示（SVG，大小跟著文字 1em 走；不用漸層，避免 Safari 在隱藏區塊裡讀不到）
const K = '#33205c';   // 外框色
const S = `stroke="${K}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"`;
const wrap = (inner, cls = '') => `<svg class="ico${cls ? ' ' + cls : ''}" viewBox="0 0 48 48" aria-hidden="true">${inner}</svg>`;
const sword = (blade = '#eaf4ff', edge = '#a9c6ea', guard = '#ffc94d') => `<path d="M38 5l5 0 0 5L22 31l-5-5z" fill="${blade}" ${S}/><path d="M41 7L19.5 28.5" stroke="${edge}" stroke-width="2.4" stroke-linecap="round"/><path d="M12 24l12 12-3 3-12-12z" fill="${guard}" ${S}/><path d="M14 31l3 3-7 8-4-4z" fill="#b5713a" ${S}/><circle cx="7" cy="41" r="3" fill="${guard}" ${S}/>`;
const shield = (a = '#6fb6ff', b = '#3d86e0', c = '#ffd45e') => `<path d="M24 5l16 5v12c0 11-7 17-16 21C15 39 8 33 8 22V10z" fill="${a}" ${S}/><path d="M24 5l16 5v12c0 11-7 17-16 21z" fill="${b}"/><path d="M24 5l16 5v12c0 11-7 17-16 21C15 39 8 33 8 22V10z" fill="none" ${S}/><path d="M24 14l2.8 5.7 6.2.9-4.500 4.400 1.100 6.200L24 28.300l-5.600 2.900 1.100-6.200-4.500-4.400 6.200-.9z" fill="${c}" ${S}/>`;

export const SKILL_ICO = {
  basic: wrap(sword()),
  staffAtk: wrap(`<path d="M31 17L9 42" stroke="${K}" stroke-width="7.500" stroke-linecap="round"/><path d="M31 17L9 42" stroke="#b5713a" stroke-width="3.600" stroke-linecap="round"/><circle cx="34" cy="13" r="8.500" fill="#7fd8ff" ${S}/><circle cx="31.500" cy="10.500" r="2.600" fill="#fff"/><path d="M12 9v7M8.500 12.500h7M41 28v6M38 31h6" stroke="#fff3a8" stroke-width="2.600" stroke-linecap="round"/>`),
  spin: wrap(`<path d="M24 6a18 18 0 0 1 17 12l-6 2a12 12 0 0 0-20-5l5 5H6V6l5 5A18 18 0 0 1 24 6z" fill="#8fe0ff" ${S}/><path d="M24 42A18 18 0 0 1 7 30l6-2a12 12 0 0 0 20 5l-5-5h14v14l-5-5a18 18 0 0 1-13 5z" fill="#4eb0ff" ${S}/><circle cx="24" cy="24" r="4" fill="#fff" ${S}/>`),
  bash: wrap(`<g transform="translate(9 3) scale(.86)">${shield('#ffc06a', '#ef8b24', '#fff3c4')}</g><path d="M3 15h7M1 24h8M4 33h7" stroke="#fff3c4" stroke-width="3.400" stroke-linecap="round"/>`),
  crush: wrap(`<path d="M27 3L10 26h11l-5 19 22-26H26l7-16z" fill="#ffe14d" ${S}/><path d="M27 7L16 22h9" fill="none" stroke="#fffbd6" stroke-width="2.400" stroke-linecap="round"/>`),
  flame: wrap(`<path d="M25 3c2 8 12 12 12 25a13 13 0 0 1-26 0c0-7 4-9 5-15 3 2 4 4 4 7 4-4 6-10 5-17z" fill="#ff7a3a" ${S}/><path d="M24 22c1 5 6 6 6 12a6 6 0 0 1-12 0c0-5 5-6 6-12z" fill="#ffe26a" ${S}/>`),
  roar: wrap(`<path d="M7 19v10l7 1 16 9V9L14 18z" fill="#7ce8a4" ${S}/><path d="M14 30l3 10h6l-2-8" fill="#36b56c" ${S}/><path d="M35 17c3 4 3 10 0 14M39.500 12c5 7 5 17 0 24" fill="none" stroke="#fff" stroke-width="3.200" stroke-linecap="round"/>`),
  leap: wrap(`<path d="M9 30C10 14 24 8 33 15l3-6 6 17-18-3 5-3c-6-4-12 1-13 10z" fill="#8fe8c4" ${S}/><path d="M7 40h26M13 45h14" stroke="#fff" stroke-width="3.200" stroke-linecap="round"/>`),
  judge: wrap(`<path d="M24 2l5 8v18H19V10z" fill="#fff6d2" ${S}/><path d="M24 4v23" stroke="#ffc94d" stroke-width="2.400"/><path d="M12 27h24v5H12z" fill="#ffc94d" ${S}/><path d="M21 32h6v8h-6z" fill="#b5713a" ${S}/><circle cx="24" cy="43" r="3" fill="#ffc94d" ${S}/><path d="M9 6l3 5M39 6l-3 5M4 17l6 2M44 17l-6 2" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`),
  fire: wrap(`<path d="M44 4L27 14M42 15l-11 8M31 3L19 15" stroke="#ffd35e" stroke-width="3.600" stroke-linecap="round"/><circle cx="18" cy="29" r="14" fill="#ff7a3a" ${S}/><path d="M18 20c1 5 7 5 7 12a7 7 0 0 1-14 0c0-6 6-7 7-12z" fill="#ffe26a" ${S}/>`),
  nova: wrap(`<g stroke="${K}" stroke-width="7" stroke-linecap="round"><path d="M24 5v38M7.500 14.500l33 19M40.500 14.500l-33 19"/></g><g stroke="#bdf1ff" stroke-width="3.400" stroke-linecap="round"><path d="M24 5v38M7.500 14.500l33 19M40.500 14.500l-33 19M19 8l5 5 5-5M19 40l5-5 5 5M7 21l6-3-1-7M41 27l-6 3 1 7M41 21l-6-3 1-7M7 27l6 3-1 7"/></g><circle cx="24" cy="24" r="4" fill="#fff" ${S}/>`),
  chain: wrap(`<path d="M5 13l12 4-4 8 14 1-4 8 14 3" fill="none" stroke="${K}" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/><path d="M5 13l12 4-4 8 14 1-4 8 14 3" fill="none" stroke="#ffe14d" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="38" cy="10" r="6" fill="#ffb84d" ${S}/><circle cx="40" cy="37" r="5" fill="#fff" ${S}/><circle cx="6" cy="13" r="4" fill="#fff" ${S}/>`),
  vortex: wrap(`<path d="M24 24c0-4 7-4 7 1 0 7-14 8-15-1C15 12 32 8 38 19c6 13-7 25-20 21C7 36 3 25 8 15" fill="none" stroke="${K}" stroke-width="7.500" stroke-linecap="round"/><path d="M24 24c0-4 7-4 7 1 0 7-14 8-15-1C15 12 32 8 38 19c6 13-7 25-20 21C7 36 3 25 8 15" fill="none" stroke="#d9a8ff" stroke-width="3.800" stroke-linecap="round"/><circle cx="24" cy="24" r="3" fill="#fff"/>`),
  heal: wrap(`<path d="M24 42C10 32 5 25 5 17a9.500 9.500 0 0 1 19-3 9.500 9.500 0 0 1 19 3c0 8-5 15-19 25z" fill="#6fe39a" ${S}/><path d="M24 17v14M17 24h14" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`),
  blink: wrap(`<path d="M30 4l-3 12 13-1-20 29 4-17-14 2z" fill="#9fdcff" ${S}/><path d="M6 12h9M3 20h8M34 36h9M31 43h8" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`),
  storm: wrap(`<path d="M42 4L26 19M45 17l-11 9M29 3L18 14" stroke="#ffe9a0" stroke-width="3.600" stroke-linecap="round"/><path d="M17 14l4.600 9.200 10.200 1.500-7.400 7.200 1.800 10.100L17 37.200 7.800 42l1.800-10.100-7.400-7.200 10.200-1.500z" fill="#ffd34d" ${S}/>`),
  guard: wrap(shield('#8fdcff', '#4fb4f0', '#fff')),
  bubble: wrap(`<circle cx="24" cy="24" r="18" fill="#8fdcff" ${S}/><path d="M13 20a12 12 0 0 1 9-8" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="33" cy="32" r="3" fill="#fff"/>`),
  summon: wrap(`<circle cx="17" cy="16" r="8" fill="#ffd9b0" ${S}/><path d="M4 41c0-10 5-15 13-15s13 5 13 15z" fill="#5fc4f5" ${S}/><path d="M38 12v18M29 21h18" stroke="${K}" stroke-width="8" stroke-linecap="round"/><path d="M38 12v18M29 21h18" stroke="#ffe26a" stroke-width="4.200" stroke-linecap="round"/>`),
};
export const GEAR_ICO = {
  knight: {
    weapon: SKILL_ICO.basic,
    armor: wrap(`<path d="M15 6l9 5 9-5 10 7-5 9-4-2v22H14V20l-4 2-5-9z" fill="#a9c6ea" ${S}/><path d="M24 11v31M14 28h20" stroke="${K}" stroke-width="2"/><path d="M24 18l4 5-4 5-4-5z" fill="#ffd45e" ${S}/>`),
    off: wrap(shield()),
    acc: wrap(`<path d="M9 8c2 13 8 18 15 18S37 21 39 8" fill="none" stroke="${K}" stroke-width="6.500" stroke-linecap="round"/><path d="M9 8c2 13 8 18 15 18S37 21 39 8" fill="none" stroke="#ffd45e" stroke-width="3" stroke-linecap="round"/><path d="M24 24l8 8-8 12-8-12z" fill="#ff7aa8" ${S}/><path d="M24 24v20M16 32h16" stroke="#ffd0e0" stroke-width="1.800"/>`),
  },
  mage: {
    weapon: SKILL_ICO.staffAtk,
    armor: wrap(`<path d="M17 5h14l12 14-6 5-3-3 6 22H8l6-22-3 3-6-5z" fill="#a884f0" ${S}/><path d="M17 5l7 10 7-10" fill="#ffe9b0" ${S}/><path d="M24 15v28" stroke="${K}" stroke-width="2"/><path d="M13 31h22" stroke="#ffd45e" stroke-width="3.600"/>`),
    off: wrap(`<path d="M8 9c7-3 12-2 16 2 4-4 9-5 16-2v29c-7-3-12-2-16 2-4-4-9-5-16-2z" fill="#6b8cf0" ${S}/><path d="M12 12c5-1 9 0 12 3 3-3 7-4 12-3v22c-5-1-9 0-12 3-3-3-7-4-12-3z" fill="#fff8e4"/><path d="M24 15v22" stroke="${K}" stroke-width="2"/><path d="M16 19h4M16 25h4M28 19h4M28 25h4" stroke="#a884f0" stroke-width="2.400" stroke-linecap="round"/>`),
    acc: wrap(`<path d="M12 36h24l3 7H9z" fill="#ffc94d" ${S}/><circle cx="24" cy="21" r="16" fill="#b98cff" ${S}/><path d="M14 18a11 11 0 0 1 8-8" fill="none" stroke="#fff" stroke-width="3.600" stroke-linecap="round"/><circle cx="29" cy="26" r="4" fill="#e9d8ff"/>`),
  },
};
const wing = wrap(`<path d="M43 9C27 5 11 12 5 30c4-1 6 0 8 1-1 3-2 5-3 7 5 0 9-1 12-3l-1 6c13-3 21-15 22-32z" fill="#bfe8ff" ${S}/><path d="M38 14c-10 2-18 7-23 14M39 21c-6 2-11 6-15 12" fill="none" stroke="#5aa8e0" stroke-width="2.400" stroke-linecap="round"/>`);
GEAR_ICO.knight.wing = GEAR_ICO.mage.wing = wing;
export const ICO = {
  wing,
  paw: wrap(`<ellipse cx="24" cy="32" rx="11" ry="9" fill="#ffb46a" ${S}/><circle cx="10" cy="21" r="5" fill="#ffb46a" ${S}/><circle cx="19" cy="12" r="5" fill="#ffb46a" ${S}/><circle cx="30" cy="12" r="5" fill="#ffb46a" ${S}/><circle cx="39" cy="21" r="5" fill="#ffb46a" ${S}/>`),
  bag: wrap(`<path d="M16 14V9c0-3 3-5 8-5s8 2 8 5v5" fill="none" ${S}/><path d="M10 15c5-4 23-4 28 0l3 24c0 3-2 5-5 5H12c-3 0-5-2-5-5z" fill="#d98a4a" ${S}/><path d="M9 25h30" stroke="${K}" stroke-width="2.400"/><rect x="18" y="21" width="12" height="9" rx="2.500" fill="#ffd45e" ${S}/>`),
  lock: wrap(`<path d="M15 21v-7a9 9 0 0 1 18 0v7" fill="none" stroke="${K}" stroke-width="7"/><path d="M15 21v-7a9 9 0 0 1 18 0v7" fill="none" stroke="#e4e9f4" stroke-width="3"/><rect x="9" y="20" width="30" height="23" rx="6" fill="#ffc94d" ${S}/><circle cx="24" cy="30" r="3.200" fill="${K}"/><path d="M24 31v5" stroke="${K}" stroke-width="3" stroke-linecap="round"/>`),
  chart: wrap(`<rect x="6" y="26" width="9" height="16" rx="2.500" fill="#b98cff" ${S}/><rect x="19.500" y="16" width="9" height="26" rx="2.500" fill="#ff8ab4" ${S}/><rect x="33" y="6" width="9" height="36" rx="2.500" fill="#6cc8ff" ${S}/>`),
  cup: wrap(`<path d="M12 10H5c0 9 3 13 9 14M36 10h7c0 9-3 13-9 14" fill="none" stroke="${K}" stroke-width="3"/><path d="M12 6h24v11c0 9-5 14-12 14s-12-5-12-14z" fill="#ffc94d" ${S}/><path d="M21 31h6v6h-6zM14 37h20v6H14z" fill="#e59a2a" ${S}/>`),
  heart: wrap(`<path d="M24 42C10 32 5 25 5 17a9.500 9.500 0 0 1 19-3 9.500 9.500 0 0 1 19 3c0 8-5 15-19 25z" fill="#ff6a8a" ${S}/><path d="M11 17a4.500 4.500 0 0 1 4-4.500" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`),
  book: wrap(`<path d="M5 11c8-3 14-2 19 3 5-5 11-6 19-3v28c-8-3-14-2-19 3-5-5-11-6-19-3z" fill="#fffaf0" ${S}/><path d="M24 14v28" stroke="${K}" stroke-width="2.400"/><path d="M11 19h7M11 26h7M30 19h7M30 26h7" stroke="#8fb8ff" stroke-width="2.800" stroke-linecap="round"/>`),
  map: wrap(`<path d="M5 11l13-5 12 5 13-5v31l-13 5-12-5-13 5z" fill="#ffe8b0" ${S}/><path d="M18 6v31M30 11v31" stroke="${K}" stroke-width="2"/><path d="M10 31c4-6 6 1 11-5s6-8 9-5" fill="none" stroke="#ff7aa8" stroke-width="2.800" stroke-dasharray="3 4" stroke-linecap="round"/><circle cx="36" cy="17" r="3.400" fill="#ff5b84" ${S}/>`),
  coin: wrap(`<circle cx="24" cy="24" r="19" fill="#ffc53d" ${S}/><circle cx="24" cy="24" r="13" fill="#ffe07a"/><path d="M24 14l2.900 6 6.600.9-4.800 4.600 1.200 6.500-5.900-3.200-5.900 3.200 1.200-6.500-4.800-4.600 6.600-.9z" fill="#fff" />`),
  gem: wrap(`<path d="M13 7h22l9 12-20 23L4 19z" fill="#5fc4ff" ${S}/><path d="M13 7l5 12 6-12 6 12 5-12M4 19h40M18 19l6 23 6-23" fill="none" stroke="#d8f4ff" stroke-width="2"/>`),
  exp: wrap(`<path d="M24 4l6 12.500 13.700 1.900-10 9.500 2.500 13.600L24 34.900l-12.200 6.600 2.500-13.600-10-9.500L18 16.500z" fill="#ffd34d" ${S}/>`),
  scroll: wrap(`<path d="M12 8h26v30a5 5 0 0 1-5 5H15z" fill="#fff3d2" ${S}/><path d="M12 8a5 5 0 0 0-5 5v3h8v22a5 5 0 0 0 5 5h13" fill="none" ${S}/><path d="M21 17h11M21 24h11M21 31h7" stroke="#b98cff" stroke-width="2.800" stroke-linecap="round"/>`),
  hammer: wrap(`<path d="M22 19l5 5-16 18-6-6z" fill="#c98548" ${S}/><path d="M17 12l9-7 15 14-4 5-4-1-5 5-8-8z" fill="#c4d2e8" ${S}/>`),
  statue: wrap(`<path d="M24 5l5 5-1 6 6 6-3 11H17l-3-11 6-6-1-6z" fill="#c9c3dc" ${S}/><path d="M12 33h24v5H12zM8 38h32v6H8z" fill="#9a90b8" ${S}/>`),
  crown: wrap(`<path d="M6 37L4 14l11 8 9-15 9 15 11-8-2 23z" fill="#ffc94d" ${S}/><circle cx="24" cy="29" r="3.400" fill="#ff5b84" ${S}/><path d="M7 41h34" stroke="${K}" stroke-width="4" stroke-linecap="round"/>`),
  chest: wrap(`<path d="M6 20c0-8 4-12 10-12h16c6 0 10 4 10 12v3H6z" fill="#c97a3a" ${S}/><path d="M6 23h36v18H6z" fill="#a85d28" ${S}/><path d="M14 8v33M34 8v33" stroke="#ffc94d" stroke-width="3.600"/><rect x="19" y="19" width="10" height="10" rx="2" fill="#ffe07a" ${S}/>`),
  pause: wrap(`<path d="M17 11v26M31 11v26" stroke="#fff" stroke-width="7" stroke-linecap="round"/>`),
};
