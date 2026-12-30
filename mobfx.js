// 小怪與菁英的招式粒子：蓄力、出手、落地、衝刺、施法各一套，顏色與形狀依怪物種類
// 只有畫面：不改傷害範圍、時間、預警圈。雙人時由 api.fx 自動請隊友那邊放同一份。
const T = {   // [形狀, 主色, 描邊色]
  slime: ['drop', '#7fe89a', '#1f6b3a'], spore: ['dot', '#c58cff', '#4a1f78'], bone: ['bone', '#fff6e0', '#3a2a52'], leaf: ['leaf', '#6fd36a', '#1d5a2a'], petal: ['petal', '#ff9ac8', '#8a2a5a'],
  honey: ['shard', '#ffd23d', '#7a4a00'], candy: ['star', '#ff7ab8', '#8a1f55'], sand: ['rock', '#e6b86a', '#6b4418'], salt: ['shard', '#bff0ff', '#2a6a8a'], ice: ['flake', '#bfeaff', '#2a6aa8'],
  snow: ['smoke', '#ffffff', '#7fa8c8'], shadow: ['flame', '#a86aff', '#24104a'], star: ['star', '#ffe88a', '#6a4ab0'], fire: ['flame', '#ff8a3a', '#8a1f0a'], metal: ['shard', '#ffe0a0', '#7a5a2a'], stone: ['rock', '#efe6ff', '#4a3a6a'], volt: ['shard', '#8affd0', '#1f6a6a'],
};
const OF = {
  slime: 'slime', mushroom: 'spore', minion: 'bone', frogBubble: 'slime', hedgehog: 'leaf', dandelion: 'petal', ladybug: 'petal', mole: 'sand', butterflyFairy: 'petal',
  sprite: 'leaf', bee: 'honey', snail: 'candy', acornBomb: 'fire', vineFlower: 'leaf', fireflyNurse: 'honey', gummyBear: 'candy', cupcakeMimic: 'candy', owlMage: 'star',
  cactus: 'leaf', archer: 'bone', scorpion: 'sand', sandWorm: 'sand', boomerangLizard: 'sand', mummyRabbit: 'sand', crystalCrab: 'salt', fennec: 'sand', scarabShaman: 'honey',
  snowball: 'snow', iceSpirit: 'ice', penguin: 'ice', iceBat: 'ice', snowNinja: 'snow', crystalTurtle: 'ice', yetiBaby: 'snow', sealCannon: 'ice', auroraJelly: 'volt',
  darkKnight: 'shadow', golem: 'stone', wisp: 'star', shadowCat: 'shadow', pumpkinBomb: 'fire', splitBlob: 'shadow', splitMini: 'shadow', clockworkSoldier: 'metal', mirrorSprite: 'star', mirrorDecoy: 'star', starOrbBot: 'volt',
};
const HEAVY = { sand: 1, stone: 1, bone: 1, metal: 1, salt: 1 };
const CAST = { shot: 1, volley: 1, nova: 1, lob: 1, spikes: 1, pulse: 1, laser: 1, mend: 1, guardAlly: 1, decoy: 1, boomerang: 1, snowroll: 1 };
const RUN = { charge: 1, roll: 1, thrust3: 1 };

export default function installMob(api) {
  const fx = {}, E = (at, o) => api.emit(at, o), th = (o) => T[o.th] || T.star;
  // 蓄力：粒子往身上收
  fx.mobGather = (at, o, e) => { const [s, c, d] = th(o), k = o.k || 1; E(at, { shape: s, col: c, edge: d, path: 'converge', n: 18 * k, R: 2.1 * k, R0: 0.3, H: 1.9 * k, life: 0.55, stag: 0.15, size: 0.52 * k, follow: e && e.pos, while: e ? () => e.alive : undefined }); };
  // 施法：繞著身體往上轉
  fx.mobCast = (at, o, e) => { const [s, c, d] = th(o), k = o.k || 1; E(at, { shape: s, col: c, edge: d, path: 'swirl', n: 20 * k, R0: 1.0 * k, R: 0.4, H: 2.3 * k, life: 0.65, stag: 0.15, turn: 1.1, size: 0.52 * k, follow: e && e.pos, while: e ? () => e.alive : undefined }); };
  // 揮擊：扇形一刀，由左掃到右
  fx.mobSlash = (at, o) => {
    const [s, c, d] = th(o), k = o.k || 1, R = o.R || 2.3;
    for (let i = 0; i < 5; i++) E(at, { shape: s, col: c, edge: d, path: 'line', n: 8, L: R * 1.1, W: 0.5, H: 0.8, rot: o.ang + (i - 2) * 0.32, life: 0.36 + i * 0.03, stag: 0.05 + i * 0.03, size: 0.66 * k });
    E(api.at(at, o.ang, R * 0.75), { shape: 'smoke', col: c, edge: d, path: 'burst', n: 8 * k, R: 1.0 * k, H: 0.9, life: 0.4, size: 0.5 * k, op: 0.7 });
  };
  // 落地、重砸：一圈往外推＋碎塊噴起
  fx.mobLand = (at, o) => {
    const [s, c, d] = th(o), k = o.k || 1, R = o.R || 1.5;
    E(at, { shape: 'smoke', col: c, edge: d, path: 'ring', n: 18 * k, R0: 0.3, R: R * 1.05, H: 0.5, life: 0.5, size: 0.62 * k, op: 0.75 });
    E(at, { shape: s, col: c, edge: d, path: 'fountain', n: 14 * k, R, H: 1.7 * k, life: 0.6, size: 0.46 * k });
    if (HEAVY[o.th] || k > 1) E(at, { shape: 'rock', col: c, edge: d, path: 'fountain', n: 8 * k, R: R * 0.9, H: 2.0, life: 0.65, size: 0.42 * k });
  };
  // 衝刺：身後拖一道粒子
  fx.mobTrail = (at, o) => {
    const [s, c, d] = th(o), k = o.k || 1;
    E(at, { shape: 'smoke', col: c, edge: d, path: 'burst', n: 7 * k, R: 0.8 * k, H: 0.7, life: 0.45, size: 0.55 * k, op: 0.7 });
    E(at, { shape: s, col: c, edge: d, path: 'burst', n: 5 * k, R: 0.7 * k, H: 1.2, life: 0.42, size: 0.42 * k });
  };
  // 發射：槍口往前噴
  fx.mobMuzzle = (at, o) => { const [s, c, d] = th(o), k = o.k || 1; E(api.at(at, o.ang, 0.6 * k), { shape: s, col: c, edge: d, path: 'line', n: 12 * k, L: 1.9 * k, W: 0.8, H: 0.8, rot: o.ang, life: 0.34, stag: 0.08, size: 0.45 * k }); };
  // 範圍招放出去：整圈向外
  fx.mobNova = (at, o) => { const [s, c, d] = th(o), k = o.k || 1; E(at, { shape: s, col: c, edge: d, path: 'ring', n: 26 * k, R0: 0.4, R: o.R || 3, H: 1.1, life: 0.6, size: 0.5 * k }); };
  // 落彈命中
  fx.mobDrop = (at, o) => { const [s, c, d] = th(o); E(at, { shape: s, col: c, edge: d, path: 'fountain', n: 14, R: (o.R || 1.6) * 0.95, H: 1.8, life: 0.6, size: 0.46 }); E(at, { shape: 'smoke', col: c, edge: d, path: 'ring', n: 10, R0: 0.2, R: o.R || 1.6, H: 0.4, life: 0.5, size: 0.55, op: 0.7 }); };

  let live = 0;   // 同時最多幾組，怪很多時不拖慢 iPad
  const play = (e, name, o = {}, at = e.pos) => {
    if (live >= 14 && !e.elite) return;
    live++; setTimeout(() => { live--; }, 500);
    api.fx(e, name, at, { th: OF[e.type] || 'star', k: e.elite ? 1.45 : 1, ang: +(e.ang || 0).toFixed(2), ...o });
  };
  return { fx, mob: {
    snap: (e) => { e._fs = e.state; e._fb = e.sub; e._fh = e.hitDone; e._fl = e.lobDone || 0; e._ft = e.st; },
    /** 更新完一格後，比對招式進度，在對的時間點放粒子 */
    tick(e, dt) {
      const m = e.state; if (!e.alive || e.hidden || m === 'spawn' || m === 'stunned') return;
      const fresh = m !== e._fs || e.st < e._ft && e.sub === 0 && e._fb !== 0, R = e.elite ? e.radius + 2.4 : 2.3;
      if (m === 'chase') return;
      if (fresh) { play(e, CAST[m] ? 'mobCast' : 'mobGather'); return; }
      if (!e._fh && e.hitDone) {
        if (m === 'swing' || m === 'grab') play(e, 'mobSlash', { R });
        else if (m === 'slam') play(e, 'mobLand', { R: e.big ? 3.2 : 2.2 });
        else if (m === 'nova' || m === 'pulse') play(e, 'mobNova', { R: m === 'pulse' ? 3.4 : 3 });
        else if (m === 'shot' || m === 'volley' || m === 'boomerang' || m === 'snowroll') play(e, 'mobMuzzle');
      }
      if (m === 'lob' && (e.lobDone || 0) > e._fl && e.lobPts) play(e, 'mobDrop', { R: (e.d.lob && e.d.lob.r) || 1.6 }, e.lobPts[e.lobDone - 1]);
      if (e.sub !== e._fb) {
        if (m === 'hop' && e.sub === 2) play(e, 'mobLand', { R: e.big ? 2.8 : 1.4 });
        else if (m === 'burrow' && e.sub === 3) play(e, 'mobLand', { R: 1.9 });
        else if (m === 'blink' && e.sub === 2) play(e, 'mobSlash', { R: 2.3 });
        else if (m === 'thrust3' && e.sub % 2 === 1) play(e, 'mobMuzzle');
      }
      if (RUN[m] && e.sub % 2 === 1 && (e._trT = (e._trT || 0) - dt) <= 0) { e._trT = e.elite ? 0.1 : 0.14; play(e, 'mobTrail'); }
    },
  } };
}
