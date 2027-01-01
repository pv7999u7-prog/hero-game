// DailyStudy · 遊戲主程式
// 角色／骷髏模型：KayKit (Kay Lousberg) CC0；史萊姆、菇菇、場景為程式生成原創造型
import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js?v=20270101f';
import * as SkeletonUtils from './lib/SkeletonUtils.js';
import * as P from './progress.js?v=20270101f';
import * as WT from './winter.js?v=20270101f';
// 試玩新功能開關（家長專區開啟，只存在這台裝置；孩子的裝置預設關閉）：特殊關卡、星光通行證、營地家園
// 小遊戲、星光通行證、營地家園：預設開啟，家長可在「家長專區 → 遊戲」對這台裝置關閉
const BETA = P.preview || WT.wantGo() || /[?&]beta=1/.test(location.search) || (() => { try { return localStorage.getItem('heroFeatOff') !== '1'; } catch (_) { return true; } })();
const BETA_TOOLS = /[?&]beta=1/.test(location.search);   // 測試工具只有網址加 beta=1 才顯示
P.setBeta(BETA);
import { buildWorld as buildStageWorld, STAR_TEX } from './world.js?v=20270101f';
import { BUILD } from './monsters.js?v=20270101f';
import * as AU from './audio.js?v=20270101f';
import * as Study from './study/study.js?v=20270101f';
import * as NewHero from './newhero.js?v=20270101f';
import * as WING3D from './wings3d.js?v=20270101f';
import * as PETS3D from './pets3d.js?v=20270101f';
import * as BOSS3D from './boss3d.js?v=20270101f';
import { createSpecialManager, buildMimic } from './special.js?v=20270101f';
BUILD.mimic = buildMimic;
import * as HOME3D from './home3d.js?v=20270101f';
import { createHomeWalkManager } from './homewalk.js?v=20270101f';
import { windFx, precompileWindFx, getWindFxPoolStats } from './windfx.js?v=20270101f';
import { skillFx, precompileSkillFx, skillFxStats, bossShotMesh, tickBossShots } from './skillfx.js?v=20270101f';
import { createBossMoves } from './bossmoves.js?v=20270101f';
import createTraining, { buildDummy } from './training.js?v=20270101f';
import { buildLoot } from './props3d.js?v=20270101f';
import { SKILL_ICO, GEAR_ICO, ICO } from './icons.js?v=20270101f';

// ================= 平衡數值（之後 100 關都從這裡調） =================
const CLASSES = {
  knight: {
    name: '劍士', model: 'Knight', hp: 540, atk: 27, def: 13, speed: 6.2,
    show: ['1H_Sword', 'Round_Shield', 'Knight_Helmet', 'Knight_Cape'],
    anim: { idle: 'Idle', run: 'Running_A', block: 'Blocking', blockHit: 'Block_Hit', dodge: 'Dodge_Forward', hit: 'Hit_A', death: 'Death_A', win: 'Cheer',
      combo: ['1H_Melee_Attack_Chop', '1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Slice_Horizontal'] },
    skills: [
      { id: 'spin', name: '旋風斬', cd: 6.5 },
      { id: 'bash', name: '盾擊<br>衝鋒', cd: 7.5 },
      { id: 'roar', name: '勇氣<br>戰吼', cd: 32 },
      { id: 'leap', name: '躍擊', cd: 9 },
      { id: 'judge', name: '聖劍<br>審判', cd: 45, ult: true },
    ],
    extra: [   // 後期攻擊招（自選欄）
      { id: 'crush', name: '破甲<br>重斬', cd: 8.5 },
      { id: 'flame', name: '烈焰<br>劍痕', cd: 9 },
    ],
  },
  mage: {
    name: '法師', model: 'Mage', hp: 470, atk: 27, def: 11, speed: 6.0,
    show: ['2H_Staff', 'Mage_Hat', 'Mage_Cape'],
    anim: { idle: 'Idle', run: 'Running_A', block: 'Blocking', blockHit: 'Block_Hit', dodge: 'Dodge_Forward', hit: 'Hit_A', death: 'Death_A', win: 'Cheer',
      combo: ['Spellcast_Shoot'] },
    skills: [
      { id: 'fire', name: '火焰<br>爆裂', cd: 6.5 },
      { id: 'nova', name: '冰霜<br>新星', cd: 8.5 },
      { id: 'heal', name: '治癒<br>之光', cd: 21 },
      { id: 'blink', name: '閃現', cd: 8 },
      { id: 'storm', name: '星隕<br>風暴', cd: 45, ult: true },
    ],
    extra: [
      { id: 'chain', name: '雷光<br>鎖鏈', cd: 7 },
      { id: 'vortex', name: '星塵<br>漩渦', cd: 10.5 },
    ],
  },
};
// 技能定義查表＋依存檔組出戰鬥欄 5 格：[攻擊 A, 攻擊 B, 輔助, 位移, 大招]
const SKILL_DEFS = {}; for (const k of Object.keys(CLASSES)) for (const d of [...CLASSES[k].skills, ...CLASSES[k].extra]) SKILL_DEFS[d.id] = d;
const allSkillsOf = (key) => P.SKILL_IDS[key].map(id => SKILL_DEFS[id]);   // 營地技能頁：全部 7 招
const loadoutOf = (key, level, sl, slots) => { const fx = P.SKILL_FIXED[key]; return [...P.skSlotsOf(key, level, sl, slots), fx[0], fx[1], fx[2]].map(id => SKILL_DEFS[id]); };
// ================= 裝備外觀：每章一套造型（set 1～5），稀有度決定光的顏色，強化 +N 決定亮度 =================
const RARITY_COL = ['#ffffff', '#5aa8ff', '#b56cff', '#ffc23d'];
const SET_COL = ['#ffffff', '#7fdc8a', '#f0c060', '#8fd8ff', '#c39bff'];   // 見習／森林守衛／沙海／霜晶／星耀
// 舊版外觀，已停用（新版劍士／法師改由 newhero.js applyArmorLook + weapons.js 負責）
const LOOK = {
  knight: {
    weapon: [['1H_Sword', 1], ['1H_Sword', 1.1], ['1H_Sword', 1.2], ['1H_Sword', 1.3], ['2H_Sword', 1.1]],
    off: ['Round_Shield', 'Rectangle_Shield', 'Badge_Shield', 'Spike_Shield', 'Spike_Shield'],
    armor: [[], [], ['Knight_Cape'], ['Knight_Cape'], ['Knight_Cape']],   // 頭飾改成翅膀頭環（circlet 銀藍劍士版）
  },
  mage: {
    weapon: [['1H_Wand', 1.1], ['2H_Staff', 1], ['2H_Staff', 1.1], ['2H_Staff', 1.2], ['2H_Staff', 1.3]],
    off: ['Spellbook', 'Spellbook', 'Spellbook', 'Spellbook_open', 'Spellbook_open'],
    armor: [[], [], ['Mage_Cape'], ['Mage_Cape'], ['Mage_Cape']],   // 帽子改成翅膀頭環（circlet）
  },
};
// 舊版外觀，已停用（KayKit BODY_PARTS 染色）
const BODY_PARTS = /_(Body|ArmLeft|ArmRight|LegLeft|LegRight)$/;
// 怪物資料：ai 招式組 moves（swing 揮擊、hop 跳撲、charge 直線衝撞、shot 射擊、volley 扇形連射、nova 環狀彈幕、slam 跳砸、summon 召喚）
// build＝程式生成造型（monsters.js），kay＝KayKit 模型；big＝大型（攻擊範圍大）
const SHOT = { spore: ['#c58cff', '#e3c2ff'], candy: ['#ff7ab8', '#ffd0e8'], sting: ['#ffd84d', '#fff3b0'], bone: ['#f2ead8', '#c9b8ff'], sand: ['#e6b84d', '#fff0b8'], ice: ['#7fd4ff', '#dff8ff'], star: ['#b9a6ff', '#fff6b0'], fire: ['#ff7a3d', '#ffd08a'], dark: ['#a050ff', '#ff8ad0'], fluff: ['#ffffff', '#fff3c0'] };
const ENEMY = {
  // 第 1 章 微光草原
  slime:    { name: '果凍史萊姆', hp: 90,  atk: 22, def: 0, speed: 2.6, radius: 0.8, build: 'slime', moves: ['hop'], burst: '#a8f0b4' },
  mushroom: { name: '噴噴菇',     hp: 120, atk: 24, def: 2, speed: 2.2, radius: 0.8, build: 'mushroom', moves: ['shot'], shot: 'spore', kite: true },
  minion:   { name: '小骷髏兵',   hp: 220, atk: 30, def: 4, speed: 3.4, radius: 0.6, kay: 'Skeleton_Minion', moves: ['swing'] },
  general:  { name: '迷途骷髏將軍', hp: 5200, atk: 40, def: 8, speed: 3.0, radius: 1.25, kay: 'Skeleton_Warrior', scale: 1.6, blade: true, tint: ['#c9b8ff', 0.25], big: true, moves: ['swing', 'slam'], summon: 'minion' },
  slimeKing:{ name: '史萊姆國王', hp: 5200, atk: 40, def: 8, speed: 2.8, radius: 1.5, build: 'slimeKing', big: true, moves: ['slam', 'slam', 'nova'], shot: 'candy', summon: 'slime', burst: '#a8d8ff' },
  grassKing:{ name: '草冠王',     hp: 5600, atk: 42, def: 8, speed: 2.6, radius: 1.5, build: 'grassKing', big: true, moves: ['volley', 'nova', 'swing', 'slam'], shot: 'spore', summon: 'mushroom' },
  // 第 2 章 糖霜森林
  sprite:   { name: '小樹精',   hp: 100, atk: 22, def: 1, speed: 2.8, radius: 0.8, build: 'sprite', moves: ['swing'] },
  bee:      { name: '蜜蜂兵',   hp: 110, atk: 24, def: 1, speed: 3.0, radius: 0.7, build: 'bee', moves: ['charge'], fly: true },
  snail:    { name: '糖果蝸牛', hp: 190, atk: 20, def: 5, speed: 1.8, radius: 0.8, build: 'snail', moves: ['shot'], shot: 'candy', kite: true, n: 3 },
  beeCaptain:{ name: '毒刺蜂隊長', hp: 5000, atk: 31, def: 8, speed: 3.4, radius: 1.2, build: 'beeCaptain', big: true, fly: true, moves: ['charge', 'volley', 'swing'], shot: 'sting', summon: 'bee' },
  treeGuard:{ name: '糖晶猩猩', hp: 5200, atk: 40, def: 10, speed: 2.4, radius: 1.6, build: 'treeGuard', big: true, moves: ['swing', 'slam', 'nova'], shot: 'spore', summon: 'sprite' },
  queenTree:{ name: '蜂后女皇', hp: 4900, atk: 42, def: 10, speed: 2.0, radius: 2.0, build: 'queenTree', big: true, moves: ['volley', 'nova', 'swing', 'summonOnly'], shot: 'sting', summon: 'bee', summonCd: 14 },
  // 第 3 章 晶鹽沙海
  cactus:   { name: '仙人掌拳手', hp: 110, atk: 24, def: 2, speed: 3.0, radius: 0.8, build: 'cactus', moves: ['swing'] },
  archer:   { name: '骷髏弓手',   hp: 110, atk: 24, def: 2, speed: 2.6, radius: 0.6, kay: 'Skeleton_Rogue', tint: ['#ffe0a8', 0.2], moves: ['shot'], shot: 'bone', kite: true },
  scorpion: { name: '沙蠍',       hp: 220, atk: 30, def: 6, speed: 3.0, radius: 0.9, build: 'scorpion', moves: ['charge', 'swing'] },
  skMage:   { name: '骷髏法師',   hp: 4600, atk: 40, def: 6, speed: 2.6, radius: 1.1, kay: 'Skeleton_Mage', scale: 1.35, tint: ['#b98cff', 0.3], big: true, kite: true, moves: ['volley', 'nova', 'nova'], shot: 'dark', summon: 'archer' },
  rockScorpion:{ name: '岩甲蠍王', hp: 5200, atk: 34, def: 12, speed: 3.0, radius: 1.6, build: 'rockScorpion', big: true, moves: ['charge', 'swing', 'slam'], slamMul: 1.5, summon: 'scorpion' },
  hourglassLord:{ name: '時之法老', hp: 5480, atk: 37, def: 10, speed: 2.2, radius: 1.6, build: 'hourglassLord', big: true, moves: ['nova', 'volley', 'slam'], slamMul: 1.5, shot: 'sand', summon: 'scorpion' },
  // 第 4 章 雪絨高地
  snowball: { name: '雪球怪', hp: 100, atk: 22, def: 1, speed: 2.8, radius: 0.8, build: 'snowball', moves: ['hop'], burst: '#ffffff' },
  iceSpirit:{ name: '冰靈',   hp: 120, atk: 24, def: 2, speed: 2.4, radius: 0.8, build: 'iceSpirit', moves: ['shot'], shot: 'ice', kite: true, fly: true },
  penguin:  { name: '企鵝兵', hp: 220, atk: 30, def: 5, speed: 3.0, radius: 0.7, build: 'penguin', moves: ['charge', 'swing'] },
  iceWolf:  { name: '冰晶狼', hp: 5200, atk: 33, def: 8, speed: 3.2, radius: 1.3, build: 'iceWolf', scale: 1.3, big: true, moves: ['charge', 'swing', 'volley'], shot: 'ice', summon: 'snowball', burst: '#bfe9ff' },
  snowman:  { name: '雪人大叔', hp: 5200, atk: 40, def: 10, speed: 2.2, radius: 1.5, build: 'snowman', big: true, moves: ['volley', 'slam', 'nova'], shot: 'ice', summon: 'snowball', burst: '#ffffff' },
  frostColossus:{ name: '霜角巨像', hp: 5600, atk: 42, def: 12, speed: 2.0, radius: 1.8, build: 'frostColossus', big: true, moves: ['slam', 'swing', 'nova'], shot: 'ice', summon: 'penguin', burst: '#bfe9ff' },
  // 第 5 章 星塵要塞
  darkKnight:{ name: '暗影騎士', hp: 220, atk: 30, def: 6, speed: 3.2, radius: 0.6, kay: 'Knight', tint: ['#2a2040', 0.65, '#5a2fa0'], show: ['1H_Sword', 'Spike_Shield', 'Knight_Helmet', 'Knight_Cape'], moves: ['swing'] },
  golem:    { name: '符文魔像', hp: 110, atk: 24, def: 6, speed: 2.2, radius: 1.0, build: 'golem', moves: ['swing', 'slam'] },
  wisp:     { name: '星燈幽靈', hp: 110, atk: 24, def: 2, speed: 2.6, radius: 0.7, build: 'wisp', moves: ['shot'], shot: 'star', kite: true, fly: true },
  darkLord: { name: '暗影騎士長', hp: 5200, atk: 37, def: 10, speed: 3.2, radius: 1.2, kay: 'Knight', scale: 1.4, tint: ['#1a1030', 0.75, '#a02f6a'], show: ['2H_Sword', 'Knight_Helmet', 'Knight_Cape'], big: true, moves: ['swing', 'charge', 'slam'], slamMul: 1.5, summon: 'darkKnight' },
  twinSun:  { name: '雙子護法・日', hp: 2450, atk: 29, def: 8, speed: 2.8, radius: 1.0, kay: 'Mage', scale: 1.3, tint: ['#ffcf8a', 0.45, '#ff7a3d'], show: ['2H_Staff', 'Mage_Hat', 'Mage_Cape'], big: true, kite: true, moves: ['volley', 'nova'], castCdMul: 1.25, shot: 'fire', summon: 'wisp', summonCap: 2 },
  twinMoon: { name: '雙子護法・月', hp: 2450, atk: 29, def: 8, speed: 2.8, radius: 1.0, kay: 'Mage', scale: 1.3, tint: ['#8ab0ff', 0.45, '#5a2fa0'], show: ['1H_Wand', 'Spellbook', 'Mage_Hat', 'Mage_Cape'], big: true, kite: true, moves: ['volley', 'nova'], castCdMul: 1.25, shot: 'star', summon: 'golem', summonCap: 2 },
  dragon:   { name: '三頭炎龍', hp: 8500, atk: 41, def: 10, speed: 2.6, radius: 2.2, build: 'tripleDragon', scale: 0.58, big: true, moves: ['breath', 'sweep', 'volley', 'charge', 'slam', 'swing'], shot: 'fire', summon: 'wisp', burst: '#ffb04d' },
  // ===== 擴充小怪（每章再 +6 種，每種有自己的招式） =====
  frogBubble: { name: '泡泡蛙', hp: 110, atk: 22, def: 1, speed: 2.4, radius: 0.8, build: 'frogBubble', moves: ['hop', 'lob'], lob: { r: 1.8, mult: 0.6, zone: 'mud' }, burst: '#a8e0a0' },
  hedgehog: { name: '刺球蝟', hp: 110, atk: 24, def: 3, speed: 2.6, radius: 0.8, build: 'hedgehog', moves: ['roll'], burst: '#c89a6a' },
  dandelion: { name: '蒲公英精', hp: 110, atk: 22, def: 1, speed: 2.2, radius: 0.7, build: 'dandelion', moves: ['shot'], shot: 'fluff', slowHit: 2, kite: true },
  ladybug: { name: '瓢蟲盾兵', hp: 230, atk: 28, def: 5, speed: 2.6, radius: 0.8, build: 'ladybug', moves: ['swing'], guardFront: true },
  mole: { name: '鼴鼠礦工', hp: 120, atk: 24, def: 2, speed: 2.4, radius: 0.7, build: 'mole', moves: ['lob'], lob: { r: 1.6, mult: 1 }, kite: true, burst: '#c8a070' },
  butterflyFairy: { name: '蝴蝶粉粉', hp: 100, atk: 20, def: 1, speed: 2.8, radius: 0.7, build: 'butterflyFairy', fly: true, kite: true, moves: ['lob', 'shot'], shot: 'fluff', lob: { r: 1.7, mult: 0.4, zone: 'dust' } },
  acornBomb: { name: '橡果炸彈鼠', hp: 90, atk: 26, def: 1, speed: 3.4, radius: 0.7, build: 'acornBomb', moves: ['boom'] },
  vineFlower: { name: '藤蔓花', hp: 130, atk: 24, def: 3, speed: 1.4, radius: 0.8, build: 'vineFlower', moves: ['spikes'], kite: true },
  fireflyNurse: { name: '螢火蟲護士', hp: 110, atk: 20, def: 1, speed: 2.6, radius: 0.7, build: 'fireflyNurse', fly: true, kite: true, moves: ['mend', 'shot'], shot: 'sting' },
  gummyBear: { name: '軟糖熊', hp: 230, atk: 28, def: 4, speed: 2.4, radius: 0.9, build: 'gummyBear', moves: ['slam', 'swing'], burst: '#ff8ab0' },
  cupcakeMimic: { name: '杯子蛋糕怪', hp: 220, atk: 30, def: 4, speed: 3.2, radius: 0.8, build: 'cupcakeMimic', moves: ['swing'], ambush: true },
  owlMage: { name: '貓頭鷹法師', hp: 120, atk: 24, def: 2, speed: 2.3, radius: 0.7, build: 'owlMage', moves: ['shot'], shot: 'star', homing: true, kite: true },
  sandWorm: { name: '沙蟲', hp: 220, atk: 30, def: 5, speed: 2.4, radius: 0.9, build: 'sandWorm', moves: ['burrow', 'swing'], burst: '#e6c27a' },
  boomerangLizard: { name: '回旋鏢蜥蜴', hp: 120, atk: 24, def: 2, speed: 2.6, radius: 0.7, build: 'boomerangLizard', moves: ['boomerang'], kite: true },
  mummyRabbit: { name: '木乃伊兔', hp: 110, atk: 22, def: 2, speed: 2.6, radius: 0.7, build: 'mummyRabbit', moves: ['lob', 'swing'], lob: { r: 2.2, mult: 0.3, zone: 'sand' } },
  crystalCrab: { name: '鹽晶螃蟹', hp: 230, atk: 30, def: 7, speed: 2.6, radius: 0.9, build: 'crystalCrab', moves: ['grab', 'swing'] },
  fennec: { name: '沙漠耳廓狐', hp: 100, atk: 24, def: 1, speed: 4.0, radius: 0.7, build: 'fennec', moves: ['swing'], hitRun: true },
  scarabShaman: { name: '聖甲蟲祭司', hp: 120, atk: 24, def: 3, speed: 2.2, radius: 0.8, build: 'scarabShaman', moves: ['lob'], lob: { r: 1.7, mult: 1.3, delay: 1.25, fx: 'pillar' }, kite: true },
  iceBat: { name: '冰錐蝙蝠', hp: 100, atk: 22, def: 1, speed: 3.0, radius: 0.7, build: 'iceBat', fly: true, kite: true, moves: ['lob'], lob: { n: 3, spread: 2.6, r: 1.3, mult: 0.8, fx: 'ice' } },
  snowNinja: { name: '雪兔忍者', hp: 110, atk: 24, def: 2, speed: 3.4, radius: 0.7, build: 'snowNinja', moves: ['blink', 'swing'] },
  crystalTurtle: { name: '冰晶龜', hp: 240, atk: 26, def: 8, speed: 1.8, radius: 0.9, build: 'crystalTurtle', moves: ['guardAlly', 'swing'] },
  yetiBaby: { name: '小雪怪寶寶', hp: 230, atk: 27, def: 4, speed: 2.4, radius: 0.9, build: 'yetiBaby', moves: ['snowroll', 'swing'], burst: '#ffffff' },
  sealCannon: { name: '海豹砲手', hp: 120, atk: 24, def: 2, speed: 2.2, radius: 0.8, build: 'sealCannon', kite: true, moves: ['lob'], lob: { r: 2.0, mult: 1.1, fx: 'ice' } },
  auroraJelly: { name: '極光水母', hp: 110, atk: 22, def: 1, speed: 2.4, radius: 0.8, build: 'auroraJelly', fly: true, moves: ['pulse'] },
  shadowCat: { name: '影子貓', hp: 110, atk: 26, def: 2, speed: 3.6, radius: 0.7, build: 'shadowCat', moves: ['blink', 'swing'] },
  pumpkinBomb: { name: '南瓜炸彈', hp: 100, atk: 26, def: 1, speed: 3.2, radius: 0.8, build: 'pumpkinBomb', moves: ['boom'], boomFire: true },
  splitBlob: { name: '暗影分裂體', hp: 220, atk: 28, def: 4, speed: 2.6, radius: 0.9, build: 'splitBlob', moves: ['hop'], split: 'splitMini', burst: '#c58cff' },
  splitMini: { name: '小分裂體', hp: 70, atk: 20, def: 1, speed: 3.2, radius: 0.6, build: 'splitBlob', scale: 0.6, moves: ['hop'], burst: '#c58cff' },
  clockworkSoldier: { name: '發條兵', hp: 230, atk: 25, def: 6, speed: 2.6, radius: 0.7, build: 'clockworkSoldier', moves: ['thrust3', 'swing'] },
  mirrorSprite: { name: '鏡子精', hp: 120, atk: 22, def: 2, speed: 2.4, radius: 0.7, build: 'mirrorSprite', kite: true, fly: true, moves: ['shot', 'decoy'], shot: 'star' },
  mirrorDecoy: { name: '鏡像分身', hp: 40, atk: 18, def: 0, speed: 2.6, radius: 0.6, build: 'mirrorSprite', scale: 0.8, kite: true, fly: true, moves: ['shot'], shot: 'star', decoy: true },
  starOrbBot: { name: '星球機器人', hp: 120, atk: 24, def: 3, speed: 2.2, radius: 0.8, build: 'starOrbBot', kite: true, moves: ['laser'] },
  mimic:      { name: '寶箱怪', hp: 1150, atk: 24, def: 4, speed: 4.9, radius: 0.9, build: 'mimic', moves: [], burst: '#ffd84d' },
};
// 每章：三種小怪（a 衝前排、b 遠程或輔助、c 最強）＋中 Boss（第 8、16 關）＋章 Boss（第 24 關）
const CHAPTER_MON = [null,
  { a: 'slime', b: 'mushroom', c: 'minion', mid: ['general', 'slimeKing'], boss: 'grassKing' },
  { a: 'sprite', b: 'bee', c: 'snail', mid: ['beeCaptain', 'treeGuard'], boss: 'queenTree' },
  { a: 'cactus', b: 'archer', c: 'scorpion', mid: ['skMage', 'rockScorpion'], boss: 'hourglassLord' },
  { a: 'snowball', b: 'iceSpirit', c: 'penguin', mid: ['iceWolf', 'snowman'], boss: 'frostColossus' },
  { a: 'golem', b: 'wisp', c: 'darkKnight', mid: ['darkLord', ['twinSun', 'twinMoon']], boss: 'dragon' },
];
// 每章 9 種小怪分三類：a 成群衝前排、b 遠程／輔助／自爆（數量少）、c 較強
const CHAPTER_POOL = [null,
  { a: ['slime', 'hedgehog', 'frogBubble'], b: ['mushroom', 'dandelion', 'mole', 'butterflyFairy'], c: ['minion', 'ladybug'] },
  { a: ['sprite', 'bee', 'cupcakeMimic'], b: ['acornBomb', 'vineFlower', 'fireflyNurse', 'owlMage'], c: ['snail', 'gummyBear'] },
  { a: ['cactus', 'fennec', 'mummyRabbit'], b: ['archer', 'boomerangLizard', 'scarabShaman'], c: ['scorpion', 'sandWorm', 'crystalCrab'] },
  { a: ['snowball', 'snowNinja', 'auroraJelly'], b: ['iceSpirit', 'iceBat', 'sealCannon'], c: ['penguin', 'crystalTurtle', 'yetiBaby'] },
  { a: ['golem', 'shadowCat'], b: ['wisp', 'mirrorSprite', 'starOrbBot', 'pumpkinBomb'], c: ['darkKnight', 'splitBlob', 'clockworkSoldier'] },
];
// 每一關固定挑一組（同一關每次一樣、相鄰關卡不同）
function stageMon(stage, r = P.relOf(stage) - 1) {
  const pl = CHAPTER_POOL[P.chapterOf(stage)], pk = (arr, k) => arr[((k % arr.length) + arr.length) % arr.length];
  // 把 a×b×c 所有組合編號，每關跳 7 格取一組；C 欄加上 (i % la) 打破與 4 的倍數同餘鎖死 → 一章 24 關每關組合仍皆不重複且 Boss 關精英輪替
  const la = pl.a.length, lb = pl.b.length, i = r * 7, bi = Math.floor(i / la);
  return { A: pk(pl.a, i), B: pk(pl.b, bi), C: pk(pl.c, Math.floor(i / (la * lb)) + ((i % la) + la) % la), D: pk(pl.b, bi + 1) };
}
function stageWaves(stage, opts = {}) {
  const spType = !opts.normal ? P.specialStageOf(stage) : null;
  if (spType) return [{ special: spType, stage }];
  const ch = P.chapterOf(stage), m = CHAPTER_MON[ch], rel = P.relOf(stage), { A, B, C, D } = stageMon(stage);
  // 一般關 8 波（孩子約 4 分半）：中間第 5 波一隻精英，最後一波精英壓軸
  if (!P.isBossStage(stage)) return [{ [A]: 6 }, { [A]: 5, [B]: 3 }, { [A]: 5, [D]: 3 }, { [A]: 4, [C]: 3 }, { elite: 1, [A]: 4 },
    { [B]: 4, [C]: 3 }, { [A]: 4, [B]: 2, [D]: 2, [C]: 1 }, { elite: 1, [C]: 3, [D]: 2 }];
  // Boss 關（孩子約 8 分鐘，上限 12 分鐘）：4 波小怪＋精英，再見 Boss
  const b = rel === 24 ? m.boss : m.mid[rel === 8 ? 0 : 1];
  const last = {}; (Array.isArray(b) ? b : [b]).forEach(k => (last[k] = 1)); last.boss = true;
  return [{ [A]: 6, [B]: 2 }, { [A]: 5, [D]: 3 }, { [A]: 4, [C]: 3 }, { [B]: 3, [C]: 4 }, { elite: 1, [C]: 2 }, last];
}
const BOSS_HP = 1.38;
const BOSS_ATK_MUL = 1.32;                            // Boss 威脅強化（搭配 Boss 暈眩抗性、聖騎與補血收斂）
const DIFF_BUMP = 1.03;                               // 整體難度微調 +3%（全怪含精英與 Boss 攻擊 ×1.03；一般怪與精英血量 ×1.03；Boss 血量不變，適用主線／無盡／挑戰）
const CH_DIFF = [1.16, 1.48, 1.66, 1.84, 2.04];       // 第 1～5 章小怪血量整體加成（改善後期小怪太軟、1 秒秒殺問題）
const CH_DIFF_ATK = [1.08, 1.36, 1.44, 1.47, 1.50];   // 第 1～5 章怪物攻擊整體加成
// 新手適應期：第 1～12 關從 +0% 慢慢升到 CH_DIFF[0]；第 1 章精英攻擊打 85 折（1 級法師血少，精英波最容易倒）
const chDiff = (st) => st <= 12 ? 1 + (CH_DIFF[0] - 1) * (st - 1) / 11 : CH_DIFF[P.chapterOf(st) - 1];
const chDiffAtk = (st) => st <= 12 ? 1 + (CH_DIFF_ATK[0] - 1) * (st - 1) / 11 : CH_DIFF_ATK[P.chapterOf(st) - 1];
const ROOKIE_ELITE_ATK = 0.85;
// 一般關稍微難一點：血量後面章節多一點（讓一般關回到約 3～4 分鐘、小怪有打擊感），攻擊前幾關平緩
const stageHard = (st) => ({ hp: 1.12 + 0.08 * (P.chapterOf(st) - 1), atk: 1.05 + 0.07 * Math.min(1, (st - 1) / 12) });
const BOSS_HP_CH = [0.96, 0.98, 1.00, 1.02, 1.04];    // 各章 Boss 血量倍率（搭配 BOSS_HP=1.38，Boss 淨血量比改前降約 21～23%）
const bossHp = (st) => BOSS_HP * (BOSS_HP_CH[P.chapterOf(st) - 1] ?? 1);
const MAIN_UP = { hp: 1.2, atk: 1.2, gear: 1.8, gearBoss: 2.0 };   // 主線加強：傷害全部 +20%，血量 +20% 只加小怪與精英（Boss 血量在 makeBoss 除回來）；特殊關卡、星龍不套
const mainAtk = (s, boss) => MAIN_UP.atk * (1 + ((boss ? MAIN_UP.gearBoss : MAIN_UP.gear) - 1) * Math.max(0, Math.min(1, (s - 4) / 12)));   // 主線怪物傷害再加（一般關 ×1.8、Boss 關 ×2.0），用裝備的「主線減傷」抵；第 1～4 關不加，到第 16 關加滿
const BOSS_MOB = { 8: 0.85, 16: 0.85, 24: 0.85, 32: 0.75, 40: 0.9, 48: 0.9, 72: 0.75, 104: 0.6, 112: 0.55, 120: 0.6 };   // 這幾個 Boss 關前面的小怪傷害：原本還沒見到 Boss 就先磨掉一大半血
/*BAL*/
// ---- 難度表（怪物傷害 %，由大量模擬校正）：目標＝認真裝第 1～23 關約 80%、之後約 70～75%；好運裝約高 15 個百分點 ----
const MOB_EVEN = [   // 一般關每關一個數字（每行一章；第 8、16、24 關是 Boss，不看這裡）
  95, 81, 139, 154, 121, 149, 144, 100, 146, 125, 104, 117, 105, 85, 114, 100, 82, 110, 110, 91, 111, 108, 91, 100,
  117, 73, 71, 66, 78, 72, 72, 100, 84, 139, 171, 172, 156, 150, 159, 100, 185, 127, 161, 177, 132, 194, 132, 100,
  105, 120, 92, 94, 92, 114, 100, 100, 100, 96, 123, 94, 100, 111, 119, 100, 102, 114, 110, 112, 103, 99, 101, 100,
  138, 156, 136, 143, 186, 123, 162, 100, 137, 171, 123, 170, 111, 131, 121, 100, 158, 119, 135, 126, 134, 167, 137, 100,
  141, 133, 158, 110, 109, 101, 115, 100, 144, 116, 118, 151, 144, 116, 123, 100, 125, 119, 137, 126, 117, 140, 147, 100,
];
const BOSS_EVEN = [95.3, 61.6, 67.2, 76.8, 100.6, 83.0, 78.0, 84.1, 110.7, 103.3, 78.6, 90.0, 67.8, 71.9, 88.2];   // 第 8、16、24…120 關
const DRAGON_ATK = [0, 124.1, 133.2, 108.1];   // 最終龍 ★1～★3
const MOB_CLS = [[109, 109, 92, 92], [107, 107, 95, 95], [108, 108, 92, 96], [97, 108, 104, 94], [92, 113, 104, 95], [92, 103, 100, 107], [84, 94, 112, 116]];
const BOSS_CLS = [[93, 93, 108, 108], [99, 99, 101, 101], [97, 97, 103, 103], [98, 98, 102, 102], [94, 107, 99, 100], [89, 98, 109, 105], [111, 104, 92, 94], [89, 96, 110, 106], [101, 108, 96, 96], [104, 92, 98, 106], [106, 109, 86, 101], [93, 100, 97, 112], [98, 89, 102, 113], [94, 93, 99, 109], [103, 92, 96, 109]];
const DRAGON_CLS = [[110, 101, 93, 97], [94, 102, 99, 105], [95, 97, 101, 108]];
// 星級挑戰（星龍以外）傷害：星級倍率 × 每隻 Boss 倍率（第 8、16…112 關）；目標認真裝 ★1 約 85%、★2 70%、★3 50%
const CHAL_STAR = [0, 1.617, 1.565, 1.384];
const CHAL_EVEN = [100.4, 91.9, 88.3, 124.8, 116.7, 85.9, 104.5, 95.8, 117.9, 114.1, 97.8, 98.6, 101.2, 77.0];
const CHAL_CLS = [96, 98, 99, 109];
// 雙人合作 Boss 關傷害倍率（第 8、16…120 關）：目標約 80%，單人不套；第 16 關改由大絕招單獨調弱
const BOSS_PCT = { early: 0.3, main: 0.5, star: 0.58, mob: 0.3 };   // 傷害裡按最大生命比例算的部分（mob＝一般怪，第 25 關起）
const FLOWER_HEAL = 0.18;   // 每波之間的補血花
/*END*/
const SOLO_ATK = 1;   // 單人主線全部關卡的攻擊倍率（雙人不套）。模擬：1.12 會讓認真裝勝率從約 72% 掉到約 35%
const SOLO_BOSS_CLS = [[102, 102, 99, 99], [98, 98, 102, 102], [99, 99, 101, 101], [107, 107, 94, 94], [101, 97, 102, 101], [101, 101, 101, 96], [100, 102, 103, 95], [101, 97, 101, 100], [94, 99, 104, 103], [107, 106, 94, 94], [104, 98, 98, 100], [100, 99, 100, 101], [100, 100, 100, 101], [106, 95, 101, 99], [100, 101, 102, 97]];   // 單人主線 Boss 關各職業再校正（順序同 BOSS_CLS；雙人不套）
const SOLO_BOSS = { 8: 0.899, 16: 0.825, 24: 0.879, 32: 1.12, 40: 0.923, 48: 0.911, 56: 0.873, 64: 0.955, 72: 0.885, 80: 1.134, 88: 0.938, 96: 0.865, 104: 0.988, 112: 0.936, 120: 0.899 };   // 單人主線 Boss 關的攻擊倍率（雙人不套）；2026-12-31 以使用者的操作水準校正：認真裝約 80～88%
// 家長專區的難度：[名稱, 怪物攻擊力倍率, 出招頻率倍率]。普通＝基準，血量、打法不變；只套單人主線。存在這台裝置，重新開始也保留
const DIFF_LV = { easy: ['簡單', 0.9, 1], normal: ['普通', 1, 1], hard: ['困難', 1.1, 1.08] };
let diffRate = 1;   // 這一場的出招頻率倍率
const DIFF_KEY = 'heroDifficulty';
function readDiff() {
  let v = null; try { v = JSON.parse(localStorage.getItem(DIFF_KEY) || 'null'); } catch (_) {}
  const o = { all: v && DIFF_LV[v.all] ? v.all : 'normal', one: {} };
  for (const [st, lv] of Object.entries((v && v.one) || {})) { const n = Number(st); if (Number.isInteger(n) && n >= 1 && n <= P.STAGES && DIFF_LV[lv]) o.one[n] = lv; }
  return o;
}
function writeDiff(d) { try { localStorage.setItem(DIFF_KEY, JSON.stringify(d)); return true; } catch (_) { return false; } }
const diffOf = (st, d = readDiff()) => d.one[st] || d.all;
const mobEven = (st) => MOB_EVEN[st - 1] / 100;
const evenSeg = (st) => (st < 8 ? 0 : st < 24 ? 1 : st < 40 ? 2 : st < 64 ? 3 : st < 72 ? 4 : st < 96 ? 5 : 6);
// 各職業的耐打度校正（受到的傷害倍率）：讓四職業打每一關的勝率接近；順序＝聖騎士、狂戰士、元素大法師、星辰祭司，還沒轉職用同職業兩條路的平均
function clsEven(key, adv) {
  const row = mode === 'challenge' && curStage === P.STAGES ? DRAGON_CLS[chalStar - 1] : mode === 'challenge' ? CHAL_CLS : mode !== 'main' ? null : P.isBossStage(curStage) ? BOSS_CLS[curStage / 8 - 1] : MOB_CLS[evenSeg(curStage)];
  if (!row) return 1;
  const k = ['paladin', 'berserker', 'elem', 'star'].indexOf(adv), pick = (r) => (k >= 0 ? r[k] : key === 'knight' ? (r[0] + r[1]) / 2 : (r[2] + r[3]) / 2) / 100;
  return pick(row) * (mode === 'main' && P.isBossStage(curStage) ? pick(SOLO_BOSS_CLS[curStage / 8 - 1]) : 1);
}
const MAIN_CD = { boss: 0.8, half: 0.7, elite: 0.88, mob: 0.88 };   // 主線怪物出招空檔縮短（預警時間不變）；Boss 剩一半血以下更快
const ENDLESS_UP = { hp: 1.1, atk: 1.2 };   // 無盡練功：所有怪血量 +10%、傷害 +20%
// 2026-12-31 使用者定案：雙人＝單人普通難度的數值 × 下面的倍率，血量主要靠強的多出力
const COOP = { mobHp: 1.5, hp: 2.0, atk: 1.2, cdMul: 1, summon: 3 };   // Boss 血量 2 倍、小怪 1.5 倍、傷害 1.2 倍、出招和單人一樣；模擬：弱的單打 25%，和普通隊友一起 85%，兩個普通玩家 97%
const REVIVE = { dist: 1.5, time: 3.0, hpPct: 0.30, iframe: 3.0 };   // 合作倒地救援參數
const coopAtk = () => COOP.atk;
const TIME_LIMIT = 600;          // 10 分鐘
const ARENA = 20;                // 場地半徑
let curArena = ARENA;            // 目前場地半徑（BETA 救援關卡放大用，一般永遠＝ARENA）
const PERFECT_BLOCK = 0.3;       // 按下格擋後幾秒內被打到＝完美格擋

// ================= 基本場景 =================
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true });
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;   // 高光柔化、不壓灰（與 Antigravity 討論）
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));   // iPad 省電不發燙（介面文字是 HTML 不受影響）
renderer.setSize(innerWidth, innerHeight);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.5, 220);
const CAM_OFF = new THREE.Vector3(0, 11.5, 15).multiplyScalar(1.15);   // 鏡頭拉遠 15%，看得到更多
let camZoom = 1;
const BOSS_CAM = 1.2, BOSS_CAM_DRAGON = 1.45;   // Boss 戰鏡頭拉遠倍率（Boss 縮成主角 2 倍後只拉遠一點；星龍噴火範圍大維持 1.45）
const hemi = new THREE.HemisphereLight('#ffffff', '#6a6a8a', 2.2); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff4dd', 2.2);
sun.position.set(-8, 20, 10);
scene.add(sun);
const fxLight = new THREE.PointLight('#ffffff', 0, 22, 1.4); fxLight.position.set(0, 2, 0); scene.add(fxLight);
let fxLightT = 0, fxLightMax = 0, fxLightPow = 0;
function lightFlash(pos, color, power = 40, life = 0.35) {
  if (power < fxLight.intensity) return;
  fxLight.color.set(color); fxLight.position.set(pos.x, 2.2, pos.z); fxLight.intensity = power; fxLightPow = power; fxLightT = 0; fxLightMax = life;
}
function updateFxLight(dt) { if (fxLight.intensity <= 0) return; fxLightT += dt; fxLight.intensity = fxLightT >= fxLightMax ? 0 : fxLightPow * (1 - fxLightT / fxLightMax); }
// iPhone 轉向／網址列縮放時 innerWidth 可能晚一點才更新：多量幾次，確保畫面比例正確
let fitW = 0, fitH = 0;
// 畫質：auto＝卡頓時自動降低解析度與特效；high＝固定最好；save＝固定省電。只影響畫面，不影響玩法
const GFX_PR = [1.5, 1.15, 0.9], GFX_NAME = { auto: '自動', high: '最好', save: '省電' };
let gfxMode = (() => { try { return GFX_NAME[localStorage.getItem('dsGfx')] ? localStorage.getItem('dsGfx') : 'auto'; } catch (_) { return 'auto'; } })();
const gfx = { lv: 0, t: 0, n: 0, bad: 0, prev: 0, lock: false, wAcc: 0, skip: 0 };
function setGfxLevel(lv) {
  gfx.lv = lv; renderer.setPixelRatio(Math.min(devicePixelRatio, GFX_PR[lv])); fitW = 0; fitView();
  document.documentElement.classList.toggle('gfx-low', lv > 0);
}
function setGfxMode(m) {
  gfxMode = GFX_NAME[m] ? m : 'auto'; try { localStorage.setItem('dsGfx', gfxMode); } catch (_) {}
  Object.assign(gfx, { t: 0, n: 0, bad: 0, prev: 0, lock: false }); setGfxLevel(gfxMode === 'save' ? 2 : 0);
}
function watchGfx(raw) {   // 每 3 秒算一次平均張數；連兩次低於 40 就降一級，降了也沒變順就還原（例如系統本身限制 30 張）
  if (gfxMode !== 'auto' || gfx.lock || raw > 0.5) return;
  gfx.t += raw; gfx.n++;
  if (gfx.t < 3) return;
  const fps = gfx.n / gfx.t; gfx.t = 0; gfx.n = 0;
  if (gfx.prev) { const better = fps > gfx.prev * 1.08; gfx.prev = 0; if (!better) { gfx.lock = true; setGfxLevel(gfx.lv - 1); return; } }
  if (fps >= 40) { gfx.bad = 0; return; }
  if (++gfx.bad < 2) return;
  gfx.bad = 0; if (gfx.lv >= 2) { gfx.lock = true; return; }
  gfx.prev = fps; setGfxLevel(gfx.lv + 1);
}
function fitView() {
  const w = innerWidth, h = innerHeight;
  if (w === fitW && h === fitH) return;
  fitW = w; fitH = h;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
const refit = () => { fitView(); [100, 300, 700].forEach(t => setTimeout(fitView, t)); };
addEventListener('resize', refit);
addEventListener('orientationchange', refit);
if (window.visualViewport) visualViewport.addEventListener('resize', refit);
addEventListener('pageshow', refit);

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const $ = (id) => document.getElementById(id);

// 場景：依關卡換（world.js）；BETA 時營地改用空中浮島家園（home3d.js）
let world = null, worldKey = '', titleHome = false;
function setWorld(stage, boss, special = null, forStage = false) {
  if (BETA && (state === 'camp' || titleHome) && !forStage && sv) {
    const h = P.ensureHome(sv), bosses = P.getHomeStatueDisplay(sv);
    if (worldKey === 'beta-home' && world && world.isHome) {
      world.syncSlots(h, bosses);
      sun.intensity = world.sun; hemi.intensity = world.hemi; sun.color.set('#fff4dd').lerp(new THREE.Color(world.tint), 0.35);
      return;
    }
    worldKey = 'beta-home';
    if (world) world.dispose();
    world = HOME3D.buildHomeWorld(scene, h, bosses);
    sun.intensity = world.sun; hemi.intensity = world.hemi; sun.color.set('#fff4dd').lerp(new THREE.Color(world.tint), 0.35);
    return;
  }
  const cs = mode === 'challenge' && stage === P.STAGES ? chalStar : 0;
  const arenaR = (BETA && special === 'rescue') ? 42 : ARENA;
  curArena = arenaR;
  const key = stage + (boss ? 'b' : '') + (cs ? 'c' + cs : '') + (special ? 'sp_' + special : '') + (arenaR !== ARENA ? '_r' + arenaR : '');
  if (key === worldKey) return; worldKey = key;
  if (world) world.dispose();
  world = buildStageWorld(scene, stage, arenaR, boss, { challengeStar: cs, special });
  sun.intensity = world.sun; hemi.intensity = world.hemi; sun.color.set('#fff4dd').lerp(new THREE.Color(world.tint), 0.35);
}

// 腳底假陰影
const shadowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
function blobShadow(size) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.02;
  return m;
}

// ================= 讀取模型 =================
self.GLTF_NO_IMAGEBITMAP = true;   // iPhone／iPad Safari 用 ImageBitmap 解碼模型貼圖會卡住 → 改用傳統圖片解碼
const loader = new GLTFLoader();
const assets = {};
// 模型按需下載：開場只下載自己的角色（約 4 MB），其他在背景慢慢下載；要用時還沒好才等（手機網路慢也能快點進遊戲）
const modelP = {}, modelGot = {};
const MB = () => (Object.values(modelGot).reduce((x, y) => x + y, 0) / 1048576).toFixed(1);
function heroKeyOfModel(n) { return n === 'Knight' ? 'knight' : n === 'Mage' ? 'mage' : null; }
function isModelReady(n) {
  const hk = heroKeyOfModel(n);
  return Boolean(assets[n] && (!hk || NewHero.isNewHeroReady(hk)));
}
function loadModel(n) {
  const p = modelP[n] || (modelP[n] = loader.loadAsync(`models/${n}.glb`, (e) => { modelGot[n] = e.loaded || 0; window.__bootProg = Date.now(); if (modelUI) modelUI(); })
    .then(g => (assets[n] = g)).catch(err => { delete modelP[n]; throw err; }));
  const hk = heroKeyOfModel(n);
  if (!hk) return p;
  const tasks = [p, NewHero.preloadNewHero(hk, 'male')];
  if (NewHero.FEMALE_HERO_READY && sv && sv.gender === 'female') {
    tasks.push(NewHero.preloadNewHero(hk, 'female').catch(() => null));
  }
  return Promise.all(tasks).then(([g]) => g);
}
async function ensureHeroGender(clsKey, gender = 'male') {
  if (!NewHero.FEMALE_HERO_READY || gender !== 'female') return true;
  if (NewHero.isNewHeroReady(clsKey, 'female')) {
    const want = NewHero.resolveHeroKey(clsKey, 'female');
    if (want !== clsKey) {
      await NewHero.preloadNewHero(clsKey, 'female').catch(() => null);
    }
    return true;
  }
  await NewHero.preloadNewHero(clsKey, 'female').catch(() => null);
  return true;
}
let modelUI = null;
function chapterModels(ch) {
  const m = CHAPTER_MON[ch], ks = [m.a, m.b, m.c, ...m.mid.flat(), m.boss];
  ks.slice().forEach(k => ENEMY[k].summon && ks.push(ENEMY[k].summon));
  return [...new Set(ks.map(k => ENEMY[k].kay).filter(Boolean))];
}
// 需要的模型還沒下載好 → 顯示下載畫面等它；失敗回傳 false
async function ensureModels(names, label = '下載模型中…') {
  const need = [...new Set(names)].filter(n => !isModelReady(n));
  if (!need.length) return true;
  const L = $('loading'), base = Object.keys(assets).length;
  L.classList.remove('hidden'); $('loadtxt').textContent = label;
  modelUI = () => { const done = need.filter(n => isModelReady(n)).length; $('loadbar').style.width = (done / need.length * 100) + '%'; const el = $('loadinfo'); if (el) el.textContent = `${label.replace('…', '')} ${done} / ${need.length}（已下載 ${MB()} MB）`; };
  modelUI();
  try { await Promise.all(need.map(n => loadModel(n).then(() => modelUI && modelUI()))); }
  catch (err) { modelUI = null; (window.__bootFail || ((m) => { $('loadtxt').textContent = m; }))('下載失敗：' + err.message); return false; }
  modelUI = null; L.classList.add('hidden'); return true;
}
// 背景預先下載（一次一個，不搶頻寬）：另一個職業 → 目前章節的怪 → 其他章節（舊版外觀 HeroHead 已停用，不再預載）
async function prefetchModels() {
  const ch = sv ? P.chapterOf(sv.stage) : 1, order = [...(sv ? chapterModels(ch) : []), 'Knight', 'Mage'];
  for (let c = 1; c <= 5; c++) order.push(...chapterModels(c));
  for (const n of [...new Set(order)]) { if (isModelReady(n)) continue; try { await loadModel(n); } catch (e) { /* 用到時再試 */ } }
}
async function loadAll() {
  assets.blade = await loader.loadAsync('models/Skeleton_Blade.gltf');
  if (sv || CAMP2) { const ok = await ensureModels([CLASSES[sv ? sv.cls : 'knight'].model], '下載角色中…'); if (!ok) throw new Error('角色模型下載失敗'); }
}

function bladeClone() { const b = assets.blade.scene.clone(); b.traverse(o => (o.userData.shared = true)); return b; }
class Actor {
  constructor(gltf, scale = 1, heroCls = null, heroGender = 'male') {
    this.root = new THREE.Group();
    this.mats = [];
    this.isNewHero = false;
    this.heroCls = null;
    this.heroGender = heroGender === 'female' ? 'female' : 'male';
    this.weaponT = 0;
    if (heroCls && NewHero.isNewHeroReady(heroCls, this.heroGender)) {
      const baseScale = heroCls === 'mage' ? NewHero.NEW_MAGE_GAME_SCALE : NewHero.NEW_KNIGHT_GAME_SCALE;
      const heroScale = baseScale * (scale / 1.05);
      this.model = NewHero.createNewHeroSync(heroCls, { scale: heroScale, gender: this.heroGender });
      this.isNewHero = true;
      this.heroCls = heroCls;
      this.model.traverse(o => {
        if (o.isMesh) { o.frustumCulled = false; o.userData.glb = true; this.mats.push(o.material); }
      });
      keepEm(this.mats);
    } else {
      this.model = SkeletonUtils.clone(gltf.scene);
      this.model.scale.setScalar(scale);
      this.model.traverse(o => {
        if (o.isMesh) { o.material = o.material.clone(); o.frustumCulled = false; o.userData.glb = true; this.mats.push(o.material); }
      });
    }
    this.root.add(this.model);
    this.mixer = new THREE.AnimationMixer(this.model);
    this.clips = {};
    gltf.animations.forEach(c => (this.clips[c.name] = c));
    this.cur = null; this.curName = '';
    this.weaponsHidden = false;
  }
  setWeaponsVisible(visible) {
    const vis = Boolean(visible);
    this.weaponsHidden = !vis;
    if (this.isNewHero) {
      NewHero.setWeaponsVisible(this.model, vis);
    } else if (!vis) {
      this._savedWeaponVis = [];
      this.model.traverse(o => {
        if (/Sword|Shield|Staff|Wand|Spellbook/.test(o.name)) {
          this._savedWeaponVis.push([o, o.visible]);
          o.visible = false;
        }
      });
    } else if (this._savedWeaponVis) {
      for (const [o, v] of this._savedWeaponVis) o.visible = v;
      this._savedWeaponVis = null;
    }
    if (this.glow) {
      if (this.glow.aura && this.glow.aura.aura) this.glow.aura.aura.visible = vis;
      if (this.glow.halo && this.glow.halo.halo) this.glow.halo.halo.visible = vis;
    }
  }
  show(names) {
    if (this.isNewHero) return;
    const keep = new Set(names);
    this.model.traverse(o => {
      if (o.isMesh || o.type === 'Object3D' || o.isGroup) {
        const n = o.name;
        if (/Sword|Shield|Staff|Wand|Spellbook|Helmet|Cape|Hat/.test(n)) o.visible = keep.has(n);
      }
    });
  }
  play(name, { loop = true, speed = 1, fade = 0.12 } = {}) {
    const clip = this.clips[name]; if (!clip) return 0.5;
    if (loop && this.curName === name) return clip.duration / speed;
    const a = this.mixer.clipAction(clip);
    a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    a.clampWhenFinished = !loop; a.timeScale = speed; a.enabled = true;
    if (this.cur && this.cur !== a) this.cur.fadeOut(fade);
    a.fadeIn(fade).play();
    this.cur = a; this.curName = name;
    return clip.duration / speed;
  }
  flash(color = '#ffffff', t = 0.12) {
    this.mats.forEach(m => { if (m.emissive) { m.emissive.set(color); m.emissiveIntensity = 0.8; } });
    this.flashT = t;
  }
  update(dt) {
    this.mixer.update(dt);
    if (this.isNewHero) {
      this.weaponT += dt;
      NewHero.updateArmorFx(this.model, dt);
      if (!this.weaponsHidden) {
        const ud = this.model.userData;
        if (ud.sword) NewHero.animateWeapon(ud.sword, this.weaponT);
        if (ud.shield) NewHero.animateWeapon(ud.shield, this.weaponT);
        if (ud.staff) NewHero.animateWeapon(ud.staff, this.weaponT);
        if (ud.book) NewHero.animateWeapon(ud.book, this.weaponT, { dt, animName: this.curName });
      }
    }
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) restoreEm(this.mats); }
  }
}
// 發光顏色：記住原本的，閃白／冰凍後還原（有些怪本身會發光）
function keepEm(mats) { mats.forEach(m => { if (m.emissive && !m.userData.em0) { m.userData.em0 = m.emissive.clone(); m.userData.ei0 = m.emissiveIntensity; } }); }
function restoreEm(mats) { mats.forEach(m => { if (m.emissive) { m.emissive.copy(m.userData.em0 || BLACK); m.emissiveIntensity = m.userData.ei0 ?? 1; } }); }
const BLACK = new THREE.Color('#000000');

// ================= 特效：傷害數字、粒子、預警圈 =================
const fxLayer = $('fx');
const floats = [];
const tmpV = new THREE.Vector3();
// 頭頂血條：數值沒變就不寫 DOM（每幀幾十條，減少重新排版）
function setBarPos(el, x, y, vis) {
  x = Math.round(x); y = Math.round(y);
  if (el._x !== x) { el._x = x; el.style.left = x + 'px'; }
  if (el._y !== y) { el._y = y; el.style.top = y + 'px'; }
  if (el._v !== vis) { el._v = vis; el.style.display = vis ? '' : 'none'; }
}
function setBarFill(el, f) {
  const w = Math.round(Math.max(0, Math.min(1, f)) * 1000) / 10;
  if (el._f === w && el._i && el._i.isConnected) return;
  el._f = w; if (!el._i || !el._i.isConnected) { el._i = el.querySelector('i'); el._g = el.querySelector('s'); } if (el._i) el._i.style.width = w + '%'; if (el._g) el._g.style.width = w + '%';
}
function toScreen(pos) {
  tmpV.copy(pos).project(camera);
  return [(tmpV.x * 0.5 + 0.5) * innerWidth, (-tmpV.y * 0.5 + 0.5) * innerHeight, tmpV.z < 1];
}
function floatText(text, pos, cls = '', scale = 1) {
  if (floats.length > (gfx.lv ? 22 : 46)) { const o = floats.shift(); o.el.remove(); }
  const el = document.createElement('div');
  el.className = 'dmg ' + cls; el.textContent = text;
  if (scale !== 1) el.style.setProperty('--s', scale.toFixed(2));
  fxLayer.appendChild(el);
  floats.push({ el, pos: pos.clone().add(new THREE.Vector3(rand(-0.3, 0.3), 2.2, 0)), t: 0 });
}
function updateFloats(dt) {
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i]; f.t += dt; f.pos.y += dt * 1.6;
    const [x, y] = toScreen(f.pos);
    f.el.style.left = x + 'px'; f.el.style.top = y + 'px';
    f.el.style.opacity = f.t < 0.6 ? 1 : 1 - (f.t - 0.6) / 0.4;
    if (f.t > 1) { f.el.remove(); floats.splice(i, 1); }
  }
}

const BOLT = { core: new THREE.SphereGeometry(0.3, 10, 8), glow: new THREE.SphereGeometry(0.62, 10, 8), cm: new THREE.MeshBasicMaterial({ color: '#e8fbff' }), gm: new THREE.MeshBasicMaterial({ color: '#5fb8ff', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }) };
const SPORE = { core: new THREE.SphereGeometry(0.3, 10, 8), glow: new THREE.SphereGeometry(0.5, 10, 8), cm: new THREE.MeshBasicMaterial({ color: '#c58cff' }), gm: new THREE.MeshBasicMaterial({ color: '#e3c2ff', transparent: true, opacity: 0.35, depthWrite: false }) };
const makeBall = (k) => { const m = new THREE.Mesh(k.core, k.cm); m.add(new THREE.Mesh(k.glow, k.gm)); return m; };
const hexOf = (c) => typeof c === 'string' && c[0] === '#' && c.length === 7 ? c : '#' + new THREE.Color(c).getHexString();   // 特效顏色統一成 #rrggbb（配色表用它當鑰匙）
const inBattleFx = () => fxs.length < (gfx.lv ? 120 : 260);   // 保險：同時特效太多就先不加裝飾用的
function burst(pos, color, n = 10, spd = 5, size = 1, grav = 12) {   // 爆開的光點：整把一次畫完（原本每顆畫一次）
  if (n < 1 || !inBattleFx()) return;
  if (gfx.lv) n = Math.ceil(n * 0.6);
  skFx('uBurst', pos, { x: Math.min(60, Math.round(n)), th: hexOf(color), tick: (U, t) => { if (t === 0) U.uTo.value.set(spd, size, grav); } });
}
// 擴散光環（技能）
function ring(pos, color, maxR, life = 0.45) { skFx('uRing', pos, { y: 0, R: maxR + 0.2, dur: life, th: hexOf(color) }); }
// 紅色預警圈（圓形或扇形），fill 隨時間長大
// 主線 Boss 的一般招式不畫預警圈（看 Boss 的蓄力動作、特效和出手前的閃光判斷）；大絕招保留預警，但預備動作加快
let teleOwner = null;
const ULT_WIND = 1.45;   // 大絕招預備動作加快倍率（約 2 秒 → 1.4 秒），只影響第一次攻擊之前
const bmKey = (e) => (e.star ? 'dragon' + e.star : e.type);   // 三隻星龍各有自己的招式
const isUlt = (e) => { const u = e && e.boss && BM.ults[bmKey(e)]; return !!u && (u.move === e.state || !!(u.list && u.list.includes(e.state))); };
function telegraph(pos, radius, dur, opts = {}) {
  const quiet = !!teleOwner && teleOwner.boss && ((mode === 'main' && !isUlt(teleOwner)) || (mode === 'train' && TR.hideTele));
  if (mode === 'train') dur /= TR.speed;
  if (teleOwner && isUlt(teleOwner)) { const rem = Math.max(0, (BOSS_WARN_MOVES[teleOwner.state] || 0) - (teleOwner.ultT || 0)); dur = dur <= rem ? dur / ULT_WIND : rem / ULT_WIND + dur - rem; }
  const g = new THREE.Group();
  const arc = opts.arc || Math.PI * 2;
  const mk = (r, op) => {
    const geo = opts.rect ? new THREE.PlaneGeometry(opts.rect[0], opts.rect[1]).translate(opts.rect[0] / 2, 0, 0)
      : opts.rIn ? new THREE.RingGeometry(opts.rIn, r, 48)
      : arc >= Math.PI * 2 ? new THREE.CircleGeometry(r, 40) : new THREE.CircleGeometry(r, 24, -arc / 2, arc);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: opts.color || '#ff3355', transparent: true, opacity: op, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; return m;
  };
  const baseOp = opts.op ?? 0.22, fillOp = opts.fillOp ?? Math.min(0.35, baseOp * 1.6);
  const base = mk(radius, baseOp), fill = mk(radius, fillOp);
  base.position.y = 0.04; fill.position.y = 0.05;
  g.add(base, fill); g.position.set(pos.x, 0, pos.z);
  if (opts.angle !== undefined) g.rotation.y = opts.angle - Math.PI / 2;
  scene.add(g); if (quiet) g.visible = false;
  const t = { g, fill, fillOp, quiet, t: 0, dur, dead: false, x: pos.x, z: pos.z, radius, arc, subtle: !!opts.subtle };
  if (opts.rect) { const h = opts.rect[0] / 2; t.x += Math.sin(opts.angle) * h; t.z += Math.cos(opts.angle) * h; t.radius = h; }
  if (opts.rIn) t.rIn = opts.rIn;
  if (opts.safe) { t.safe = true; t.friendly = true; }   // 綠色安全區
  fill.scale.setScalar(0.01);
  teles.push(t);
  if (!quiet && isNetHost() && !net.inRemoteFx) {
    const px = +pos.x.toFixed(2), pz = +pos.z.toFixed(2), pr = +radius.toFixed(2), pd = +dur.toFixed(2);
    const arc = opts.arc !== undefined ? +opts.arc.toFixed(3) : undefined;
    const angle = opts.angle !== undefined ? +opts.angle.toFixed(3) : undefined;
    const rect = opts.rect ? [+opts.rect[0].toFixed(2), +opts.rect[1].toFixed(2)] : undefined;
    queueMicrotask(() => {
      if ((!t.friendly || t.safe) && !t.dead && isNetHost()) netEmit('tele', { x: px, z: pz, r: pr, dur: pd, arc, angle, rect, rIn: opts.rIn, col: opts.color, safe: opts.safe ? 1 : undefined, op: opts.op, fop: opts.fillOp });
    });
  }
  return t;
}
const teles = [];
function updateTeles(dt) {
  for (let i = teles.length - 1; i >= 0; i--) {
    const t = teles[i]; t.t += dt;
    if (t.rIn) { t.fill.scale.setScalar(1); t.fill.material.opacity = t.fillOp * Math.min(1, t.t / t.dur); } else t.fill.scale.setScalar(Math.max(0.01, Math.min(1, t.t / t.dur)));
    // 重招出手前最後 0.25 秒：預警圈微脈衝鎖定提示（不新增物件、無額外特效）
    if (!t.friendly && !t.subtle && t.dur >= 0.75 && t.dur - t.t <= 0.25) {
      t.fill.material.opacity = t.fillOp + 0.22 * (0.5 + 0.5 * Math.sin(t.t * 36));
    }
    if (t.dead || t.t > t.dur + 0.05) {
      scene.remove(t.g); t.g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
      teles.splice(i, 1);
    }
  }
}
let shake = 0, hitstop = 0, bossSlow = 0, localHitstop = 0, localBossSlow = 0;
function stopFrame(t) {
  if (coopMode || net.active) localHitstop = Math.max(localHitstop, t);
  else hitstop = Math.max(hitstop, t);
}
function startBossSlow() {
  if (coopMode || net.active) {
    localBossSlow = Math.max(localBossSlow, 0.3);
  } else {
    bossSlow = Math.max(bossSlow, 0.3);
    hitstop = Math.max(hitstop, 0.12);
  }
  edgeFlash('#ffe066');
}
function edgeFlash(color = '#fff1a8') { const el = $('edge'); el.style.setProperty('--c', color); el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); }


// ================= 遊戲狀態 =================
let state = 'loading';
let sv = P.load();            // 存檔（null＝還沒選職業）
let player, players = [], cls, ally = null, enemies = [], projectiles = [], pickups = [];
let coopMode = false;
let coopHelpMode = 'normal'; // 'normal' | 'help'
let coopHelperRole = null;   // 'host' | 'guest' | null
let isHelper = false;        // 本場戰鬥本機玩家是否為幫手
const COOP_BOSS_HP_MUL = (() => {
  const q = new URLSearchParams(location.search);
  const v = Number(q.get('bosshp'));
  return (q.get('coop') === '1' || q.has('test')) && v > 0 && v < 1 ? v : 1;
})();
const net = {
  active: false,
  role: null,             // 'host' | 'guest' | null
  peerPlayer: null,
  localReady: false,
  battleStarted: false,
  readyTimer: null,
  campTimer: null,
  snapAcc: 0,
  stateAcc: 0,
  lastRecvAt: 0,
  lastSnapT: 0,
  hiddenAt: 0,
  hiddenTimer: null,
  ended: false,
  nextEid: 1,
  nextFid: 1,
  enemyMap: new Map(),
  flowerMap: new Map(),
  snapBuf: [],
  peerTarget: null,
  guestBlocking: false,
  inRemoteFx: false,
  rttSamples: [],
  discMsg: '',
};
let coopPreReady = false;
const isNetHost = () => net.active && net.role === 'host';
const isNetGuest = () => net.active && net.role === 'guest';
function netSend(type, data, opts = { reliable: true }) {
  if (!coopMod || !net.active) return false;
  return coopMod.send(type, data, opts);
}
function netEmit(type, data) {
  if (!isNetHost() || net.inRemoteFx) return;
  netSend(type, data, { reliable: true });
}
const isAlivePlayer = (pl) => Boolean(pl && !pl.disposed && players.includes(pl) && pl.state !== 'dead' && pl.state !== 'down');
const alivePlayers = () => players.filter(isAlivePlayer);
const isLocal = (pl) => pl === player;
function makePeerInput() {
  return {
    mx: 0, mz: 0, attack: false, atk: false, atkPressed: false,
    dodge: false, block: false, summon: false, potion: false,
    skill: [false, false, false, false, false], skillAge: [0, 0, 0, 0, 0], ult: false,
  };
}
let lootDrops = [], lootCollected = [], lootCollecting = false, lastLootPos = null, pausePrevState = 'play';
let waveIdx = -1, waveDelay = 0, stageTime = TIME_LIMIT, timeLeft = TIME_LIMIT, kills = 0, stats = {};
let coopMatch = { ultT: [0, 0], lastResT: -99, resonance: 0, cards: null };
let lastBattleRating = null, lastCoopCards = null;
const input = { mx: 0, mz: 0, atk: false, atkPressed: false, dodge: false, block: false, summon: false, potion: false, skill: [false, false, false, false, false], skillAge: [0, 0, 0, 0, 0] };
const SUMMON_DUR = 10;           // 召喚夥伴持續秒數（短暫救援）
const SUMMON_CD = 240;           // 召喚冷卻秒數（4 分鐘）
const SUMMON_REGEN = 0.02;       // 召喚法師在場時每秒回血比例
const SUMMON_ATK = 1.7;          // 夥伴攻擊加成（只會普攻、場上只有約 9 秒，所以加乘）

// 翅膀頭環（原創）：額前細環＋寶石，兩側各一組往上後方翹的羽翼；章節換顏色、稀有度換寶石色、套數越高羽毛越多越大；劍士版配色偏銀／藍
const FEATHER = (() => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(0.26, 0.35, 0.1, 1.0); sh.quadraticCurveTo(0.0, 0.55, -0.14, 0.28); sh.quadraticCurveTo(-0.1, 0.08, 0, 0);
  return new THREE.ExtrudeGeometry(sh, { depth: 0.035, bevelEnabled: false }); })();
// 舊版外觀，已停用（新版英雄自帶頭環，不再呼叫 circlet）
function circlet(set, rarity, cls = 'mage') {
  const g = new THREE.Group(); g.name = 'circlet';
  const isKnight = cls === 'knight';
  const main = isKnight
    ? new THREE.Color(set === 1 ? '#d8ecff' : SET_COL[set - 1]).lerp(new THREE.Color('#e6f2ff'), 0.25)
    : new THREE.Color(set === 1 ? '#9fd0ff' : SET_COL[set - 1]).lerp(new THREE.Color('#ffffff'), 0.15);
  const deep = isKnight
    ? main.clone().lerp(new THREE.Color('#3b6aa8'), 0.48)
    : main.clone().multiplyScalar(0.55);
  const bandC = isKnight ? '#dce8f8' : '#f3e6b8';
  const gemC = rarity > 0 ? RARITY_COL[rarity] : (isKnight ? '#68d8ff' : '#ff7ab8');
  const mat = (c, em = 0.12, met = isKnight ? 0.5 : 0.35, rough = isKnight ? 0.35 : 0.45) =>
    new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: met, emissive: c, emissiveIntensity: em });
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.57, 0.035, 6, 40, Math.PI * 1.15), mat(bandC, 0.16));
  band.rotation.set(Math.PI / 2, 0, -Math.PI * 0.075); band.position.set(0, 0.63, 0.0); g.add(band);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.075), mat(gemC, 0.55, 0.25, 0.25)); gem.scale.set(0.8, 1.2, 0.6); gem.position.set(0, 0.66, 0.58); g.add(gem);
  const n = set >= 4 ? 4 : set >= 2 ? 3 : 2, size = 0.55 + 0.07 * set;
  if (isKnight) { g.add(knightBadge(set, main, deep, bandC, gemC, mat)); return g; }
  [-1, 1].forEach(sd => {
    const wing = new THREE.Group(); wing.position.set(sd * 0.56, 0.66, -0.06);
    wing.rotation.set(-0.3, sd * 0.2, -sd * 0.12);            // 往上、往後、往外翹
    for (let i = 0; i < n; i++) {
      const f = new THREE.Mesh(FEATHER, mat(i % 2 ? deep : main, 0.1));
      const k = 1 - i * 0.16; f.scale.set(sd * size * k * 1.1, size * k, 1);
      f.rotation.z = -sd * (i * 0.32); f.position.set(sd * 0.02 * i, -0.04 * i, -0.04 * i); wing.add(f);
    }
    const nub = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), mat(bandC, 0.16)); wing.add(nub);
    g.add(wing);
  });
  return g;
}
// 劍士單邊徽飾（原創）：只裝在角色右側，盾形徽章底座＋向上後方展開的劍刃形晶片，比法師羽翼更大更醒目；套數越高刃片越多越長
const BLADE = (() => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.13, 0.14); sh.lineTo(0.09, 0.8); sh.lineTo(0, 1.0); sh.lineTo(-0.09, 0.8); sh.lineTo(-0.13, 0.14); sh.lineTo(0, 0);
  return new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }); })();
const SHIELD = (() => { const sh = new THREE.Shape(); sh.moveTo(0, -0.2); sh.quadraticCurveTo(0.17, -0.08, 0.16, 0.14); sh.lineTo(-0.16, 0.14); sh.quadraticCurveTo(-0.17, -0.08, 0, -0.2);
  return new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 }); })();
function knightBadge(set, main, deep, bandC, gemC, mat) {
  const sd = -1;                                   // 角色自己的右側（模型面向 +z）
  const b = new THREE.Group(); b.position.set(sd * 0.66, 0.7, 0.12); b.rotation.set(-0.1, sd * 0.95, sd * 0.12); b.scale.setScalar(1.25);
  const plate = new THREE.Mesh(SHIELD, mat(bandC, 0.22, 0.6, 0.3)); plate.scale.setScalar(1.15); b.add(plate);
  const inner = new THREE.Mesh(SHIELD, mat(deep, 0.25)); inner.scale.set(0.8, 0.8, 1); inner.position.z = 0.035; b.add(inner);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.075), mat(gemC, 0.7, 0.25, 0.2)); gem.scale.set(0.8, 1.15, 0.6); gem.position.set(0, -0.01, 0.1); b.add(gem);
  const n = set >= 4 ? 5 : set >= 2 ? 4 : 3, len = 0.42 + 0.06 * set;
  const fan = new THREE.Group(); fan.position.set(-0.04, 0.1, -0.02); fan.rotation.y = 0.35; b.add(fan);   // 刃片往外後方扇形展開
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i / (n - 1) - 0.5;       // -0.5 ～ 0.5
    const f = new THREE.Mesh(BLADE, mat(i % 2 ? deep : main, i === Math.floor(n / 2) ? 0.55 : 0.3, 0.7, 0.25));
    const k = 1 - Math.abs(t) * 0.55; f.scale.set(0.9, len * k, 1);
    f.rotation.z = -t * 1.0 + 1.05;                  // 扇形展開、整體往外倒
    f.position.z = -0.03 * Math.abs(t * 4); fan.add(f);
  }
  const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), mat(gemC, 0.8, 0.2, 0.2));
  tip.position.set(-Math.sin(1.05) * len, Math.cos(1.05) * len, 0); fan.add(tip);
  return b;
}
// 劍士尖角戰盔（原創）：暗色金屬盔＋章節色描邊，頭頂刃狀頂冠、兩側後掠尖角、護頰、後頸護片；章節越後面頂冠越高、尖角越多
const CREST = (() => { const sh = new THREE.Shape(); sh.moveTo(-0.32, 0); sh.quadraticCurveTo(-0.1, 0.25, -0.05, 0.75); sh.lineTo(0.02, 1.0); sh.quadraticCurveTo(0.12, 0.45, 0.34, 0); sh.lineTo(-0.32, 0);
  return new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 }); })();
function knightHelm(set, rarity) {
  const g = new THREE.Group(); g.name = 'helm';
  const trimC = new THREE.Color(SET_COL[set - 1]), baseC = new THREE.Color('#3b4452').lerp(trimC, 0.18);
  const mat = (c, em = 0.05, met = 0.6) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.38, metalness: met, emissive: c, emissiveIntensity: em });
  const metal = mat(baseC), trim = mat(trimC, 0.25, 0.5);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.66, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), metal); dome.position.y = 0.5; dome.scale.y = 1.12; g.add(dome);
  const back = new THREE.Mesh(new THREE.CylinderGeometry(0.67, 0.72, 0.42, 24, 1, true, Math.PI * 0.62, Math.PI * 0.76), metal); back.material = metal.clone(); back.material.side = THREE.DoubleSide; back.position.y = 0.3; g.add(back);   // 後頸護片
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.665, 0.04, 6, 40), trim); rim.rotation.x = Math.PI / 2; rim.position.y = 0.48; g.add(rim);
  const brow = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 4), trim); brow.rotation.x = Math.PI; brow.position.set(0, 0.47, 0.66); brow.scale.set(1, 1, 0.5); g.add(brow);   // 額前尖飾
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), mat(rarity > 0 ? RARITY_COL[rarity] : '#ff5a7a', 0.6, 0.2)); gem.position.set(0, 0.58, 0.66); gem.scale.set(0.8, 1.1, 0.6); g.add(gem);
  const crest = new THREE.Mesh(CREST, mat(baseC.clone().multiplyScalar(0.8))); const ch = 0.3 + 0.07 * set;
  crest.rotation.y = Math.PI / 2; crest.scale.set(1.15, ch, 1); crest.position.set(0.03, 1.08, 0.02); g.add(crest);
  const crestTrim = new THREE.Mesh(CREST, trim); crestTrim.rotation.y = Math.PI / 2; crestTrim.scale.set(0.8, ch * 0.75, 1.6); crestTrim.position.set(0.045, 1.1, -0.02); g.add(crestTrim);
  const horns = set >= 4 ? 2 : 1;
  [-1, 1].forEach(sd => {
    for (let i = 0; i < horns; i++) {   // 兩側後掠尖角
      const len = 0.5 + 0.06 * set - i * 0.14, dir = new THREE.Vector3(sd * 0.75, 0.62 - i * 0.3, -0.35).normalize();
      const h = new THREE.Mesh(new THREE.ConeGeometry(0.11 - i * 0.025, len, 6), i ? trim : metal);
      h.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      h.position.set(sd * (0.56 - i * 0.04), 0.8 - i * 0.2, -0.05 - i * 0.08).addScaledVector(dir, len * 0.45); g.add(h);
      const base = new THREE.Mesh(new THREE.SphereGeometry(0.12 - i * 0.03, 10, 8), trim); base.position.set(sd * (0.56 - i * 0.04), 0.8 - i * 0.2, -0.05 - i * 0.08); g.add(base);
    }
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.36, 0.34), metal); cheek.position.set(sd * 0.64, 0.33, 0.12); cheek.rotation.z = sd * 0.12; g.add(cheek);   // 護頰
    const ct = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.35), trim); ct.position.set(sd * 0.645, 0.17, 0.12); g.add(ct);
  });
  return g;
}
// 舊版外觀，已停用（VRoid HeroHead / applyCute 已由 newhero.js 取代，不再被呼叫）
// 主角頭：VRoid 官方 CC0 範例模型（HairSample_Male）的臉＋頭髮，抽出瘦身成 models/HeroHead.glb（表情、圓下巴、位置已烘焙）
// 換到 KayKit Q 版身體的 head 骨頭上；身體與動作沿用。頭髮依職業換色；戴頭盔時只顯示帽緣以下的頭髮（hairlow）
const HEAD_FIT = { hs: 1.1, hy: 0.22, hz: -0.19, cs: 1.08, cy: 0.21, cz: 0.03, cut: 0.78 };
const HAIR_PAL = { knight: ['#1c4f9c', '#4ea2f2', '#bfe4ff'], mage: ['#7d72b0', '#cfc5f0', '#ffffff'] };
const heroMat = {}, hairLowGeo = new WeakMap();
function heroMaterial(m0, key) {
  const hair = /HAIR/.test(m0.name), id = hair ? 'hair_' + key : m0.name;
  if (heroMat[id]) return heroMat[id];
  const flat = /_(FACE|EYE)$/.test(m0.name);   // 眼睛、眉毛、睫毛、嘴巴不吃光影，保持清楚
  const m = new (flat ? THREE.MeshBasicMaterial : THREE.MeshToonMaterial)({ map: m0.map, transparent: m0.transparent, alphaTest: m0.alphaTest, side: m0.side, depthWrite: m0.depthWrite });
  if (hair && m0.map) {   // 依原貼圖亮度對應到新髮色的暗→亮
    const im = m0.map.image, cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height;
    const c = cv.getContext('2d'); c.drawImage(im, 0, 0); const d = c.getImageData(0, 0, cv.width, cv.height), a = d.data;
    const pal = (P.HAIR_COLORS[key] && P.HAIR_COLORS[key].pal) || HAIR_PAL[key] || P.HAIR_COLORS.sky.pal;
    const PL = pal.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
    let mx = 1; for (let i = 0; i < a.length; i += 4) mx = Math.max(mx, a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11);
    for (let i = 0; i < a.length; i += 4) {
      const l = Math.min(1, (a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11) / mx * 1.6), j = l < 0.5 ? 0 : 1, t = l < 0.5 ? l * 2 : (l - 0.5) * 2;
      for (let q = 0; q < 3; q++) a[i + q] = PL[j][q] + (PL[j + 1][q] - PL[j][q]) * t;
    }
    c.putImageData(d, 0, 0); m.map = new THREE.CanvasTexture(cv); m.map.colorSpace = THREE.SRGBColorSpace; m.map.flipY = m0.map.flipY;
  }
  return (heroMat[id] = m);
}
function heroHead(key) {
  const g = new THREE.Group(); g.name = 'cutehead';
  const top = new THREE.Group(); top.name = 'hairtop'; const low = new THREE.Group(); low.name = 'hairlow'; low.visible = false; g.add(top, low);
  assets.HeroHead.scene.traverse(o => {
    if (!o.isMesh) return;
    const m = heroMaterial(o.material, key), mesh = new THREE.Mesh(o.geometry, m); mesh.name = o.name; mesh.userData.shared = true;
    if (o.name !== 'Hair') { g.add(mesh); return; }
    top.add(mesh);
    if (!hairLowGeo.has(o.geometry)) {   // 帽緣以下的頭髮
      const pa = o.geometry.attributes.position, ix = o.geometry.index.array, keep = [];
      for (let i = 0; i < ix.length; i += 3) if (Math.max(pa.getY(ix[i]), pa.getY(ix[i + 1]), pa.getY(ix[i + 2])) < HEAD_FIT.cut) keep.push(ix[i], ix[i + 1], ix[i + 2]);
      const ng = o.geometry.clone(); ng.setIndex(keep); hairLowGeo.set(o.geometry, ng);
    }
    const lm = new THREE.Mesh(hairLowGeo.get(o.geometry), m); lm.userData.shared = true; low.add(lm);
  });
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.5, 16), new THREE.MeshToonMaterial({ color: '#f6d9c8' }));
  neck.position.set(0, 0.05, 0); g.add(neck);
  return g;
}
function applyCute(a, key) {
  if (!assets.HeroHead) return;   // 頭還沒下載好就先用原本的頭
  a.model.traverse(o => { if (o.isMesh && /_Head$/.test(o.name)) o.visible = false; });
  const head = a.model.getObjectByName('head'); if (!head) return;
  const old = head.getObjectByName('cutehead');
  if (old) {
    head.remove(old);
    old.traverse(o => { if (o.isMesh && !o.userData.shared) { o.geometry.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); } });
  }
  head.add(heroHead(key));
}
// 原創半透明冰晶翅膀：多面體晶刃扇翼＋雙層尾羽＋中央冰晶扣飾＋浮動冰稜，會緩慢搧動（支援染色；+12 時加亮；第 96 關覺醒大幅進化）
// 3D 翅膀（已下載好才用，否則先用程式翅膀）；冰晶之翼染色採色相旋轉保留原貼圖亮度與透亮感，科技／龍翼不吃染色
const WING3D_KEY = (kind = 'ice', aw = false) => {
  const info = P.wingKindInfo(kind);
  return (aw && info.awModel) ? info.awModel : info.model;
};
const WING3D_TINT = {
  sakura:   { hueShift:  0.367, satMul: 0.92, valMul: 1.03, valLift: 0.025, glint: 0.24, emBoost: 1.12, fresnel: 0.36, rim: '#ffeaf6', opacity: 0.90 },
  emerald:  { hueShift: -0.133, satMul: 0.94, valMul: 1.01, valLift: 0.015, glint: 0.22, emBoost: 1.04, fresnel: 0.32, rim: '#e6fff4', opacity: 0.90 },
  amethyst: { hueShift:  0.189, satMul: 0.90, valMul: 1.05, valLift: 0.03,  glint: 0.25, emBoost: 1.20, fresnel: 0.40, rim: '#f2e6ff', opacity: 0.90 },
  gold:     { hueShift:  0.558, satMul: 1.08, valMul: 1.04, valLift: 0.02,  glint: 0.24, emBoost: 1.08, fresnel: 0.34, rim: '#fff8d6', opacity: 0.91 },
  night:    { hueShift:  0.167, satMul: 1.00, valMul: 1.00, valLift: 0.00,  glint: 0.16, emBoost: 1.55, fresnel: 0.58, rim: '#b48cff', opacity: 0.93, night: true },
};
// 按需載入 3D 翅膀（裝備中／試穿預覽／進關卡時才抓，不拖慢首次開機）
function makeWingsAuto(colorId = 'ice', boost = false, awakened = false, kind = 'ice') {
  const k = P.WING_KINDS[kind] ? kind : 'ice';
  const info = P.WING_KINDS[k];
  const dyeable = !!info.dyeable;
  const wc = P.WING_COLORS[colorId] || P.WING_COLORS.ice;
  const tint = (dyeable && colorId !== 'ice') ? (WING3D_TINT[colorId] || null) : null;
  const key = WING3D_KEY(k, awakened);
  const hasAwModel = Boolean(awakened && info.awModel);
  const w3 = WING3D.buildWing3d(key, { boost, awakened, col: dyeable ? wc.glow : info.color, tint, kind: k, hasAwModel });
  if (w3) return w3;
  WING3D.preloadWing3d(key).then(ok => { if (ok && state === 'camp' && player && sv) refreshCampPlayer(true); });
  return makeIceWings(dyeable ? colorId : 'ice', boost, awakened);
}
function makeIceWings(colorId = 'ice', boost = false, awakened = false) {
  const wc = P.WING_COLORS[colorId] || P.WING_COLORS.ice;
  const root = new THREE.Group(); root.name = 'iceWings';
  const hi = boost || awakened;
  const makeBladeGeo = (len, wid, thick = 0.042) => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.lineTo(wid * 0.44, len * 0.16);
    sh.lineTo(wid * 0.56, len * 0.46);
    sh.lineTo(wid * 0.24, len * 0.78);
    sh.lineTo(0, len);
    sh.lineTo(-wid * 0.30, len * 0.72);
    sh.lineTo(-wid * 0.42, len * 0.34);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: true, bevelSize: 0.014, bevelThickness: 0.016, bevelSegments: 1 });
    g.translate(0, 0, -thick / 2);
    return g;
  };
  const paneCol = new THREE.Color(wc.pane);
  const deepCol = new THREE.Color(wc.deep);
  if (hi) { paneCol.lerp(new THREE.Color('#ffffff'), boost && awakened ? 0.28 : 0.20); deepCol.lerp(new THREE.Color('#ffffff'), boost && awakened ? 0.20 : 0.14); }
  const paneMat = new THREE.MeshStandardMaterial({
    color: paneCol, emissive: wc.paneEm, emissiveIntensity: awakened ? (boost ? 1.18 : 0.92) : (boost ? 0.92 : 0.52),
    roughness: 0.10, metalness: 0.22, transparent: true, opacity: awakened ? 0.78 : (boost ? 0.76 : 0.64),
    side: THREE.DoubleSide, depthWrite: false,
  });
  const deepMat = new THREE.MeshStandardMaterial({
    color: deepCol, emissive: wc.deepEm, emissiveIntensity: awakened ? (boost ? 1.05 : 0.82) : (boost ? 0.84 : 0.48),
    roughness: 0.14, metalness: 0.28, transparent: true, opacity: awakened ? 0.86 : (boost ? 0.82 : 0.74),
    side: THREE.DoubleSide, depthWrite: false,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: wc.frame, emissive: wc.frameEm, emissiveIntensity: awakened ? (boost ? 1.32 : 1.05) : (boost ? 1.08 : 0.68),
    roughness: 0.15, metalness: 0.62,
  });
  const veinMat = addMat(wc.vein, awakened ? 0.96 : (boost ? 0.95 : 0.72));
  const shardMat = new THREE.MeshStandardMaterial({
    color: wc.shard, emissive: wc.shardEm, emissiveIntensity: awakened ? (boost ? 1.55 : 1.25) : (boost ? 1.30 : 0.85),
    roughness: 0.08, metalness: 0.22, transparent: true, opacity: hi ? 0.95 : 0.82,
  });

  // 背後中央冰晶扣飾與柔光核心（覺醒時升級為雙星晶核＋旋轉光環）
  const clasp = new THREE.Group();
  clasp.position.set(0, 0.05, -0.29);
  const coreRing = new THREE.Mesh(new THREE.TorusGeometry(awakened ? 0.17 : 0.13, awakened ? 0.026 : 0.022, 6, 6), frameMat);
  clasp.add(coreRing);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(awakened ? 0.125 : 0.10), shardMat);
  core.scale.set(0.78, 1.55, 0.58); clasp.add(core);
  let crestRing = null;
  if (awakened) {
    const core2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.105), shardMat);
    core2.rotation.z = Math.PI / 4; core2.scale.set(1.25, 0.68, 0.65); core.add(core2);
    crestRing = new THREE.Group();
    const outerHalo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.015, 6, 36), addMat(wc.vein, 0.78));
    crestRing.add(outerHalo);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      const spk = new THREE.Mesh(new THREE.OctahedronGeometry(0.036), shardMat);
      spk.scale.set(0.6, 1.6, 0.6);
      spk.position.set(Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0);
      spk.rotation.z = a - Math.PI / 2;
      crestRing.add(spk);
    }
    crestRing.position.z = -0.04;
    clasp.add(crestRing);
  }
  const glowSp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: GLOW_TEX, color: wc.glow, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    opacity: awakened ? (boost ? 0.68 : 0.52) : (boost ? 0.56 : 0.36),
  }));
  glowSp.scale.setScalar(awakened ? (boost ? 2.85 : 2.35) : (boost ? 2.05 : 1.5));
  glowSp.position.z = -0.06; clasp.add(glowSp);
  root.add(clasp);

  const pivots = [], shards = [], glows = [glowSp], tipStars = [];
  const addRod = (parent, p0, p1, r0, r1) => {
    const d = p1.clone().sub(p0);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, d.length(), 5), frameMat);
    m.position.copy(p0).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    parent.add(m);
  };

  [-1, 1].forEach(sd => {
    const piv = new THREE.Group();
    piv.position.set(sd * 0.13, 0.07, -0.30);
    piv.rotation.y = sd * (awakened ? 0.32 : 0.36);

    if (!awakened) {
      // 主翼骨（兩段折線冰稜框）
      const p0 = new THREE.Vector3(0, 0, 0);
      const p1 = new THREE.Vector3(sd * 0.54, 0.48, -0.07);
      const p2 = new THREE.Vector3(sd * 1.22, 0.78, -0.18);
      addRod(piv, p0, p1, 0.036, 0.028);
      addRod(piv, p1, p2, 0.028, 0.014);
      const joint = new THREE.Mesh(new THREE.OctahedronGeometry(0.068), shardMat);
      joint.position.copy(p1); joint.scale.set(0.9, 1.35, 0.75); piv.add(joint);

      // 上層主冰晶扇刃（5 片層疊長晶刃，向外上方展開，正反兩面皆有晶脈發光）
      const upper = [
        { ax: 0.94, ay: 0.62, az: -0.13, len: 1.18, wid: 0.25, ang: -1.04, mat: paneMat },
        { ax: 0.75, ay: 0.52, az: -0.10, len: 1.08, wid: 0.24, ang: -1.25, mat: deepMat },
        { ax: 0.56, ay: 0.41, az: -0.08, len: 0.96, wid: 0.22, ang: -1.48, mat: paneMat },
        { ax: 0.38, ay: 0.28, az: -0.05, len: 0.82, wid: 0.20, ang: -1.72, mat: deepMat },
        { ax: 0.21, ay: 0.14, az: -0.03, len: 0.66, wid: 0.18, ang: -1.95, mat: paneMat },
      ];
      upper.forEach((b, idx) => {
        const grp = new THREE.Group();
        grp.position.set(sd * b.ax, b.ay, b.az - idx * 0.008);
        grp.rotation.z = sd * b.ang;
        grp.rotation.y = -sd * (0.08 + idx * 0.03);
        const blade = new THREE.Mesh(makeBladeGeo(b.len, b.wid, 0.04), b.mat);
        grp.add(blade);
        const vein = new THREE.Mesh(makeBladeGeo(b.len * 0.78, b.wid * 0.28, 0.046), veinMat);
        vein.position.set(0, b.len * 0.08, 0); grp.add(vein);
        piv.add(grp);
      });

      // 下層燕尾冰晶羽（3 片向下外展開的修長晶刃）
      const lower = [
        { ax: 0.24, ay: -0.03, az: -0.03, len: 0.82, wid: 0.20, ang: -2.14, mat: deepMat },
        { ax: 0.16, ay: -0.09, az: -0.02, len: 0.68, wid: 0.17, ang: -2.42, mat: paneMat },
        { ax: 0.08, ay: -0.13, az: -0.01, len: 0.52, wid: 0.14, ang: -2.70, mat: deepMat },
      ];
      lower.forEach((b, idx) => {
        const grp = new THREE.Group();
        grp.position.set(sd * b.ax, b.ay, b.az - idx * 0.008);
        grp.rotation.z = sd * b.ang;
        grp.rotation.y = -sd * 0.06;
        const blade = new THREE.Mesh(makeBladeGeo(b.len, b.wid, 0.034), b.mat);
        grp.add(blade);
        const vein = new THREE.Mesh(makeBladeGeo(b.len * 0.74, b.wid * 0.26, 0.04), veinMat);
        vein.position.set(0, b.len * 0.08, 0); grp.add(vein);
        piv.add(grp);
      });

      // 翼尖浮動小冰晶（2 顆緩慢上下漂浮自轉）
      [[1.42, 0.96, -0.22, 0.058], [1.14, 0.16, -0.18, 0.044]].forEach(([x, y, z, r]) => {
        const sh = new THREE.Mesh(new THREE.OctahedronGeometry(r), shardMat);
        sh.scale.set(0.68, 1.55, 0.68);
        sh.position.set(sd * x, y, z);
        sh.userData.y0 = y;
        piv.add(sh);
        shards.push(sh);
      });

      // +12 加亮發光：每側翼面柔光暈＋翼尖星芒點綴
      if (boost) {
        const wg = new THREE.Sprite(new THREE.SpriteMaterial({
          map: GLOW_TEX, color: wc.glow, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.30,
        }));
        wg.position.set(sd * 0.68, 0.36, -0.10);
        wg.scale.setScalar(1.55);
        piv.add(wg);
        glows.push(wg);
        const st = new THREE.Sprite(new THREE.SpriteMaterial({
          map: STAR_TEX, color: '#ffffff', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.72,
        }));
        st.position.set(sd * 1.42, 0.96, -0.22);
        st.scale.setScalar(0.45);
        piv.add(st);
        tipStars.push(st);
      }
    } else {
      // ==== 覺醒・冰晶之翼（更大、雙弧主骨＋三層重疊星穹晶羽＋發光星芒＋環繞棱晶） ====
      const p0 = new THREE.Vector3(0, 0, 0);
      const p1 = new THREE.Vector3(sd * 0.66, 0.64, -0.09);
      const p2 = new THREE.Vector3(sd * 1.54, 1.12, -0.24);
      const q1 = new THREE.Vector3(sd * 0.54, 0.16, -0.09);
      const q2 = new THREE.Vector3(sd * 1.16, 0.24, -0.18);
      addRod(piv, p0, p1, 0.044, 0.034);
      addRod(piv, p1, p2, 0.034, 0.016);
      addRod(piv, p0, q1, 0.028, 0.022);
      addRod(piv, q1, q2, 0.022, 0.012);
      addRod(piv, p1, q1, 0.020, 0.016);
      // 翼骨關節大星晶
      [[p1, 0.095], [p2, 0.072], [q1, 0.064]].forEach(([pt, sz]) => {
        const j = new THREE.Mesh(new THREE.OctahedronGeometry(sz), shardMat);
        j.position.copy(pt); j.scale.set(0.85, 1.45, 0.75); piv.add(j);
      });

      // 上層 7 片修長星穹主晶刃（向上外大幅展翼）
      const upperAw = [
        { ax: 1.24, ay: 0.92, az: -0.19, len: 1.56, wid: 0.30, ang: -0.84, mat: paneMat },
        { ax: 1.04, ay: 0.80, az: -0.16, len: 1.44, wid: 0.29, ang: -1.04, mat: deepMat },
        { ax: 0.84, ay: 0.66, az: -0.13, len: 1.32, wid: 0.27, ang: -1.25, mat: paneMat },
        { ax: 0.65, ay: 0.52, az: -0.10, len: 1.18, wid: 0.25, ang: -1.46, mat: deepMat },
        { ax: 0.47, ay: 0.38, az: -0.07, len: 1.04, wid: 0.23, ang: -1.67, mat: paneMat },
        { ax: 0.31, ay: 0.23, az: -0.05, len: 0.88, wid: 0.21, ang: -1.88, mat: deepMat },
        { ax: 0.18, ay: 0.11, az: -0.03, len: 0.72, wid: 0.19, ang: -2.06, mat: paneMat },
      ];
      upperAw.forEach((b, idx) => {
        const grp = new THREE.Group();
        grp.position.set(sd * b.ax, b.ay, b.az - idx * 0.008);
        grp.rotation.z = sd * b.ang;
        grp.rotation.y = -sd * (0.08 + idx * 0.025);
        const blade = new THREE.Mesh(makeBladeGeo(b.len, b.wid, 0.048), b.mat);
        grp.add(blade);
        const vein = new THREE.Mesh(makeBladeGeo(b.len * 0.84, b.wid * 0.32, 0.056), veinMat);
        vein.position.set(0, b.len * 0.07, 0); grp.add(vein);
        piv.add(grp);
      });

      // 中層 3 片立體疊羽（微前後角度增加正面與背面立體感）
      const midAw = [
        { ax: 0.74, ay: 0.44, az: -0.02, len: 0.96, wid: 0.22, ang: -1.32, mat: shardMat },
        { ax: 0.50, ay: 0.27, az: -0.01, len: 0.84, wid: 0.20, ang: -1.58, mat: paneMat },
        { ax: 0.28, ay: 0.10, az: 0.00,  len: 0.70, wid: 0.18, ang: -1.86, mat: shardMat },
      ];
      midAw.forEach((b, idx) => {
        const grp = new THREE.Group();
        grp.position.set(sd * b.ax, b.ay, b.az);
        grp.rotation.z = sd * b.ang;
        grp.rotation.y = sd * (0.14 - idx * 0.02);
        const blade = new THREE.Mesh(makeBladeGeo(b.len, b.wid, 0.036), b.mat);
        grp.add(blade);
        piv.add(grp);
      });

      // 下層 4 片華麗燕尾長晶羽
      const lowerAw = [
        { ax: 0.38, ay: -0.02, az: -0.06, len: 1.12, wid: 0.24, ang: -2.14, mat: deepMat },
        { ax: 0.27, ay: -0.08, az: -0.05, len: 0.96, wid: 0.21, ang: -2.36, mat: paneMat },
        { ax: 0.17, ay: -0.14, az: -0.04, len: 0.80, wid: 0.18, ang: -2.58, mat: deepMat },
        { ax: 0.08, ay: -0.18, az: -0.02, len: 0.62, wid: 0.15, ang: -2.80, mat: paneMat },
      ];
      lowerAw.forEach((b, idx) => {
        const grp = new THREE.Group();
        grp.position.set(sd * b.ax, b.ay, b.az - idx * 0.008);
        grp.rotation.z = sd * b.ang;
        grp.rotation.y = -sd * 0.06;
        const blade = new THREE.Mesh(makeBladeGeo(b.len, b.wid, 0.038), b.mat);
        grp.add(blade);
        const vein = new THREE.Mesh(makeBladeGeo(b.len * 0.78, b.wid * 0.28, 0.046), veinMat);
        vein.position.set(0, b.len * 0.08, 0); grp.add(vein);
        piv.add(grp);
      });

      // 4 顆浮動星晶棱柱
      [[1.88, 1.38, -0.28, 0.075], [1.62, 0.56, -0.24, 0.060], [1.34, -0.06, -0.20, 0.052], [0.84, -0.62, -0.14, 0.046]].forEach(([x, y, z, r]) => {
        const sh = new THREE.Mesh(new THREE.OctahedronGeometry(r), shardMat);
        sh.scale.set(0.65, 1.65, 0.65);
        sh.position.set(sd * x, y, z);
        sh.userData.y0 = y;
        piv.add(sh);
        shards.push(sh);
      });

      // 覺醒必備光暈＋雙翼尖星芒（+12 再疊亮）
      const wg1 = new THREE.Sprite(new THREE.SpriteMaterial({
        map: GLOW_TEX, color: wc.glow, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: boost ? 0.44 : 0.34,
      }));
      wg1.position.set(sd * 0.88, 0.54, -0.14);
      wg1.scale.setScalar(boost ? 2.35 : 2.0);
      piv.add(wg1); glows.push(wg1);
      const wg2 = new THREE.Sprite(new THREE.SpriteMaterial({
        map: GLOW_TEX, color: wc.vein, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: boost ? 0.34 : 0.24,
      }));
      wg2.position.set(sd * 0.56, -0.22, -0.08);
      wg2.scale.setScalar(1.35);
      piv.add(wg2); glows.push(wg2);
      [[1.88, 1.38, -0.28, boost ? 0.68 : 0.56], [1.34, -0.06, -0.20, boost ? 0.50 : 0.40]].forEach(([x, y, z, sc]) => {
        const st = new THREE.Sprite(new THREE.SpriteMaterial({
          map: STAR_TEX, color: '#ffffff', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.82,
        }));
        st.position.set(sd * x, y, z);
        st.scale.setScalar(sc);
        st.userData.base = sc;
        piv.add(st);
        tipStars.push(st);
      });
    }

    root.add(piv);
    pivots.push(piv);
  });
  // 覺醒前略縮小、覺醒後再放大，讓前後差異更明顯
  root.scale.setScalar(awakened ? 1.18 : 0.88);

  if (awakened) root.scale.multiplyScalar(1.35);   // 覺醒：翅膀整體變大一圈
  return { group: root, ctrl: { left: pivots[0], right: pivots[1], core, crestRing, shards, mats: [paneMat, deepMat], boost, awakened, glows, tipStars, col: wc.glow } };
}
function applyGear(a, key, equip, lookOpts = {}) {
  if (a.isNewHero) {
    const w = equip.weapon, ar = equip.armor, of = equip.off;
    const hasWing = !!equip.wing;
    const plus = w ? (w.plus || 0) : 0;
    NewHero.setHairColor(a.model, (lookOpts && lookOpts.hairColor) || P.defaultHairColor(key));
    NewHero.applyArmorLook(a.model, key, ar ? ar.set : 1, ar ? ar.rarity : 0, { hideBackFeathers: hasWing, plus: ar ? (ar.plus || 0) : 0 });
    if (key === 'knight') {
      NewHero.attachKnightWeapons(a.model, {
        sword: w ? { ch: w.set, rarity: w.rarity, plus: w.plus } : null,
        shield: of ? { ch: of.set, rarity: of.rarity, plus: of.plus } : null,
      });
    } else {
      NewHero.attachMageWeapons(a.model, {
        staff: w ? { ch: w.set, rarity: w.rarity, plus: w.plus } : null,
        book: of ? { ch: of.set, rarity: of.rarity, plus: of.plus } : null,
      });
    }
    const auraCfg = lookOpts && lookOpts.auraStyle && (P.AURA_STYLES || {})[lookOpts.auraStyle] ? P.AURA_STYLES[lookOpts.auraStyle] : null;
    const effPlus = auraCfg ? Math.max(plus, 7) : plus;
    const col = new THREE.Color(auraCfg ? auraCfg.col : (w && w.rarity > 0 ? RARITY_COL[w.rarity] : (w ? SET_COL[w.set - 1] : '#ffffff')));
    if (!auraCfg && w && w.rarity === 0 && w.set === 1) col.set('#8fd8ff');
    const g = { plus: effPlus, col, parts: [], armor: [], t: 0, sprites: [], stars: [], orbit: null, aura: null, halo: null, armorGlow: false };
    // 裝備翅膀（冰晶之翼）：掛在新骨架 chest 背後並依比例縮放對齊；+12 時加亮發光
    const oldW = a.root.getObjectByName('iceWings');
    if (oldW && oldW.parent) oldW.parent.remove(oldW);
    if (hasWing) {
      const mount = NewHero.findBone(a.model, 'chest') || a.root;
      const wKind = P.wingKindOf(equip.wing);
      const iw = makeWingsAuto((lookOpts && lookOpts.wingColor) || 'ice', plus >= 12, !!(equip.wing && equip.wing.awakened), wKind);
      if (mount === a.root) {
        iw.group.position.set(0, 1.25, -0.05);
      } else {
        const comp = 1.05 / (a.model.scale.y || 1.48);
        const s3d = iw.ctrl.hasAwModel ? 1.3 : (iw.ctrl.awakened ? 1.72 : 1.55);
        iw.group.scale.multiplyScalar(iw.ctrl.is3d ? s3d : comp);
        iw.group.position.set(0, iw.ctrl.is3d ? -0.12 : 0.03, -0.04);
      }
      mount.add(iw.group);
      g.iceWings = iw.ctrl;
    }
    a.glow = g;
    return;
  }
  // 舊版外觀，已停用（KayKit 裝備染色與 HeroHead / circlet 流程）
  const L = LOOK[key], w = equip.weapon, ar = equip.armor, of = equip.off;
  const hasWing = !!equip.wing;
  const wName = w ? L.weapon[w.set - 1][0] : null, oName = of ? L.off[of.set - 1] : null, aNames = ar ? L.armor[ar.set - 1] : [];
  const visArmor = hasWing ? aNames.filter(n => !/Cape/.test(n)) : aNames;
  a.show([wName, oName, ...visArmor].filter(Boolean));
  applyCute(a, (lookOpts && lookOpts.hairColor) || P.defaultHairColor(key));
  if (key === 'knight' || key === 'mage') {
    const head = a.model.getObjectByName('head');
    if (head) {
      for (const nm of ['helm', 'circlet']) { const old = head.getObjectByName(nm); if (old) head.remove(old); }
      const ht = head.getObjectByName('hairtop'), hl = head.getObjectByName('hairlow');
      if (ht) ht.visible = true; if (hl) hl.visible = false;
      const c = circlet(ar ? ar.set : 1, ar ? ar.rarity : 0, key), F = assets.HeroHead ? HEAD_FIT : { cs: 1, cy: 0, cz: 0 };
      c.scale.setScalar(F.cs); c.position.set(0, F.cy, F.cz); head.add(c);
    }
  }
  const tintOf = (it) => new THREE.Color(SET_COL[it.set - 1]);
  const glowParts = [], armorParts = [];
  a.model.traverse(o => {
    if (!o.isMesh) return;
    if (o.name === wName) { o.material.color.set('#ffffff').lerp(tintOf(w), 0.6); o.scale.multiplyScalar(L.weapon[w.set - 1][1]); glowParts.push(o); }
    else if (o.name === oName) { o.material.color.set('#ffffff').lerp(tintOf(of), 0.55); if (of.plus >= 4) glowParts.push(o); }
    else if (ar && (aNames.includes(o.name) || BODY_PARTS.test(o.name))) { o.material.color.set('#ffffff').lerp(tintOf(ar), BODY_PARTS.test(o.name) ? 0.25 : 0.6); armorParts.push(o); }
  });
  const auraCfg = lookOpts && lookOpts.auraStyle && (P.AURA_STYLES || {})[lookOpts.auraStyle] ? P.AURA_STYLES[lookOpts.auraStyle] : null;
  const plus = w ? w.plus : 0;
  const effPlus = auraCfg ? Math.max(plus, 7) : plus;
  const col = new THREE.Color(auraCfg ? auraCfg.col : (w && w.rarity > 0 ? RARITY_COL[w.rarity] : (w ? SET_COL[w.set - 1] : '#ffffff')));
  if (!auraCfg && w && w.rarity === 0 && w.set === 1) col.set('#8fd8ff');
  const hex = '#' + col.getHexString(), dark = auraCfg ? auraCfg.dark : '#' + col.clone().multiplyScalar(0.3).getHexString();
  // 強化發光分級（與 Antigravity 討論後）：
  // +4 武器呼吸光＋尖端星芒｜+7 雙層光暈＋菱形火花｜+9 三顆星鑽環繞＋上升星粒子＋移動星塵｜+12 腳下雙層星陣＋背後光輪＋光翼
  const g = { plus: effPlus, col, parts: glowParts, armor: armorParts, t: 0, sprites: [], stars: [], orbit: null, aura: null, halo: null, armorGlow: (ar && ar.plus >= 9) || !!auraCfg };
  const wMesh = glowParts.find(o => o.name === wName);
  if (wMesh && effPlus >= 4) {
    wMesh.geometry.computeBoundingBox(); const bb = wMesh.geometry.boundingBox;
    const ws = new THREE.Vector3(); wMesh.updateWorldMatrix(true, false); wMesh.getWorldScale(ws); const k = 1 / (ws.x || 1);
    const len = bb.max.y - bb.min.y, tipY = bb.max.y - len * 0.08;
    g.k = k; g.tipY = tipY; g.len = len;
    // 尖端星芒
    const tip = new THREE.Sprite(new THREE.SpriteMaterial({ map: STAR_TEX, color: auraCfg ? auraCfg.accent : '#ffffff', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    tip.position.set(0, tipY, 0); tip.userData.base = (effPlus >= 12 ? 1.6 : effPlus >= 9 ? 1.3 : effPlus >= 7 ? 1.0 : 0.7) * k; wMesh.add(tip); g.stars.push(tip);
    if (effPlus >= 7) {
      const n = effPlus >= 9 ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const y = bb.min.y + len * (0.4 + 0.55 * (i + 0.5) / n);
        const outer = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW_TEX, color: hex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
        const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW_TEX, color: auraCfg ? auraCfg.accent : '#ffffff', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
        outer.position.set(0, y, 0); core.position.set(0, y, 0);
        outer.userData.base = (effPlus >= 12 ? 1.9 : effPlus >= 9 ? 1.6 : 1.25) * k; core.userData.base = outer.userData.base * 0.4; core.userData.core = true;
        wMesh.add(outer, core); g.sprites.push(outer, core);
      }
    }
    if (effPlus >= 9) {
      const orbit = new THREE.Group(); orbit.position.set(0, bb.min.y + len * 0.65, 0); wMesh.add(orbit);
      for (let i = 0; i < 3; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: STAR_TEX, color: i === 1 ? '#ffffff' : hex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
        s.userData.a = i * 2.094; s.scale.setScalar(0.75 * k); orbit.add(s);
      }
      orbit.userData.r = len * 0.45; g.orbit = orbit;
    }
  }
  if (plus >= 12) {
    // 腳下雙層星陣：深色底（NormalBlending）＋亮色紋（Additive）
    const aura = new THREE.Group();
    const under = new THREE.Mesh(new THREE.CircleGeometry(1.45, 40), new THREE.MeshBasicMaterial({ color: dark, transparent: true, opacity: 0.45, depthWrite: false }));
    const r1 = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.45, 48), addMat(hex, 0.9));
    const r2 = new THREE.Mesh(new THREE.RingGeometry(0.85, 0.95, 6), addMat('#ffffff', 0.8));
    const r3 = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.05, 3), addMat(hex, 0.8));
    const r4 = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.05, 3), addMat(hex, 0.8)); r4.rotation.z = Math.PI;
    [under, r1, r2, r3, r4].forEach(m => { m.rotation.x = -Math.PI / 2; aura.add(m); });
    const spin = new THREE.Group(); [r2, r3, r4].forEach(m => { aura.remove(m); m.rotation.x = 0; spin.add(m); }); spin.rotation.x = -Math.PI / 2; aura.add(spin);
    aura.position.y = 0.04; a.root.add(aura); g.aura = { aura, r1, spin, under };
    // 背後光輪＋光翼（光輪置於頭後方適當高度與大小；戴著翅膀時隱藏光翼，改由冰晶之翼加亮）
    const halo = new THREE.Group(); halo.position.set(0, 2.15, -1.04);
    const h1 = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.024, 6, 48), addMat(hex, 0.68));
    const h2 = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.013, 6, 48), addMat('#ffe89a', 0.45));
    const hf = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW_TEX, color: hex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.20 })); hf.scale.setScalar(1.8);
    halo.add(h1, h2, hf);
    const wings = [];
    if (!hasWing) {
      const wingShape = new THREE.Shape(); wingShape.moveTo(0, 0); wingShape.quadraticCurveTo(0.6, 0.9, 1.5, 1.0); wingShape.quadraticCurveTo(1.0, 0.5, 1.3, 0.2); wingShape.quadraticCurveTo(0.8, 0.1, 1.0, -0.4); wingShape.quadraticCurveTo(0.5, -0.1, 0, 0);
      [-1, 1].forEach(sd => { const wg = new THREE.Mesh(new THREE.ShapeGeometry(wingShape), addMat(hex, 0.55)); wg.scale.set(sd * 0.9, 0.9, 0.9); wg.position.set(sd * 0.15, -0.67, 0.48); halo.add(wg); wings.push(wg); });
    }
    a.root.add(halo); g.halo = { halo, h1, h2, wings };
  }
  // 裝備翅膀（冰晶之翼）：掛在 chest 骨頭背後並隨動作緩慢搧動；+12 時加亮發光
  {
    const oldW = a.root.getObjectByName('iceWings');
    if (oldW && oldW.parent) oldW.parent.remove(oldW);
    if (hasWing) {
      const mount = a.model.getObjectByName('chest') || a.root;
      const iw = makeWingsAuto((lookOpts && lookOpts.wingColor) || 'ice', plus >= 12, !!(equip.wing && equip.wing.awakened), P.wingKindOf(equip.wing));
      if (mount === a.root) iw.group.position.set(0, 1.05, 0);
      mount.add(iw.group);
      g.iceWings = iw.ctrl;
    }
  }
  a.glow = g;
  if (LOOK_PREVIEW) rarityLook(a, key, equip);
  // 光效外觀換色：沿用現有 rarityLook 裝飾換色，不新增突出幾何避免穿模
  if (auraCfg) {
    const aCol = new THREE.Color(auraCfg.col), aAcc = new THREE.Color(auraCfg.accent);
    a.root.traverse(o => {
      if (o.name !== 'rarityLook') return;
      o.traverse(c => {
        if (c.isSprite && c.material && c.material.color) { c.material.color.lerp(aCol, 0.72); }
        else if (c.isMesh && c.material) {
          const mats = Array.isArray(c.material) ? c.material : [c.material];
          mats.forEach(m => {
            if (m.color) m.color.lerp(aAcc, 0.35);
            if (m.emissive) { m.emissive.lerp(aCol, 0.8); m.emissiveIntensity = Math.max(m.emissiveIntensity || 0, 0.55); }
          });
        }
      });
    });
  }
}
const LOOK_PREVIEW = !new URLSearchParams(location.search).has('oldlook');
// 舊版外觀，已停用（新版角色稀有度特效改由 newhero.js applyArmorLook 負責）
// 依裝備稀有度（0 普通／1 精良／2 稀有／3 傳說）附加原創程式幾何裝飾（預設啟用，網址加 ?oldlook 可關閉）
function rarityLook(a, key, equip) {
  const L = LOOK[key], w = equip.weapon, ar = equip.armor, of = equip.off;
  const wName = w ? L.weapon[w.set - 1][0] : null;
  const oName = of ? L.off[of.set - 1] : null;
  const capeName = key === 'knight' ? 'Knight_Cape' : 'Mage_Cape';
  const wMesh = wName ? a.model.getObjectByName(wName) : null;
  const oMesh = oName ? a.model.getObjectByName(oName) : null;
  const chest = a.model.getObjectByName('chest');
  const cape = a.model.getObjectByName(capeName);
  const rmOld = (root) => {
    if (!root) return;
    const hit = [];
    root.traverse(o => { if (o.name === 'rarityLook') hit.push(o); });
    hit.forEach(o => o.parent && o.parent.remove(o));
  };
  rmOld(a.root);
  const mkMat = (color, { em = color, ei = 0.28, met = 0.72, rough = 0.28, op = 1, side = THREE.FrontSide } = {}) =>
    new THREE.MeshStandardMaterial({ color, emissive: em, emissiveIntensity: ei, metalness: met, roughness: rough, transparent: op < 1, opacity: op, side });
  const makeWingGeo = (len = 0.32, wid = 0.11) => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.quadraticCurveTo(len * 0.42, wid * 1.15, len, wid * 0.55);
    sh.quadraticCurveTo(len * 0.72, wid * 0.15, len * 0.82, -wid * 0.18);
    sh.quadraticCurveTo(len * 0.38, -wid * 0.35, 0, -wid * 0.12);
    sh.closePath();
    return new THREE.ExtrudeGeometry(sh, { depth: 0.025, bevelEnabled: false });
  };
  const makeFeatherGeo = () => {
    const sh = new THREE.Shape();
    sh.moveTo(0, -0.44);
    sh.quadraticCurveTo(0.03, -0.32, 0.02, -0.22);
    sh.quadraticCurveTo(0.11, -0.10, 0.12, 0.08);
    sh.lineTo(0.075, 0.11);
    sh.quadraticCurveTo(0.135, 0.24, 0.095, 0.39);
    sh.quadraticCurveTo(0.06, 0.48, 0.015, 0.56);
    sh.quadraticCurveTo(-0.055, 0.44, -0.09, 0.28);
    sh.lineTo(-0.055, 0.24);
    sh.quadraticCurveTo(-0.125, 0.10, -0.095, -0.08);
    sh.quadraticCurveTo(-0.06, -0.20, -0.02, -0.24);
    sh.quadraticCurveTo(-0.025, -0.34, 0, -0.44);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.018, bevelEnabled: false });
    g.translate(0, 0, -0.009);
    return g;
  };
  // 貼合刀身斷面與劍尖輪廓的薄金屬鑲邊（同長同形、緊貼刀刃）
  const makeBladeEdgeGeo = (stations, frac = 0.28, outPad = 0.008, zEps = 0.004) => {
    const pos = [], idx = [];
    const n = stations.length, shY = stations[n - 2][0], tipY = stations[n - 1][0];
    const tipInY = tipY - (tipY - shY) * frac * 0.78;
    const addV = (x, y, z) => (pos.push(x, y, z), pos.length / 3 - 1);
    const tri = (a, b, c, flip) => flip ? idx.push(a, c, b) : idx.push(a, b, c);
    [-1, 1].forEach(sd => {
      const flip = sd < 0, rings = [];
      for (let i = 0; i < n; i++) {
        const [y, hw, hz] = stations[i];
        if (i < n - 1) {
          const xIn = sd * hw * (1 - frac - 0.03), zIn = Math.max(0.001, (frac + 0.03) * hz - 0.002);
          const xMid = sd * hw * (1 - frac), zMid = frac * hz + zEps;
          const xOut = sd * (hw + outPad);
          rings.push([
            addV(xIn, y, zIn), addV(xMid, y, zMid), addV(xOut, y, 0),
            addV(xMid, y, -zMid), addV(xIn, y, -zIn),
          ]);
        } else {
          rings.push([
            addV(0, tipInY - 0.014, 0.001), addV(0, tipInY, zEps * 1.15), addV(0, tipY + outPad * 1.9, 0),
            addV(0, tipInY, -zEps * 1.15), addV(0, tipInY - 0.014, -0.001),
          ]);
        }
      }
      for (let r = 0; r < rings.length - 1; r++) {
        const A = rings[r], B = rings[r + 1];
        for (let k = 0; k < 4; k++) { tri(A[k], A[k + 1], B[k + 1], flip); tri(A[k], B[k + 1], B[k], flip); }
      }
      const r0 = rings[0];
      tri(r0[0], r0[2], r0[1], flip); tri(r0[0], r0[3], r0[2], flip); tri(r0[0], r0[4], r0[3], flip);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  // 貼合劍脊中央的細長漸尖發光紋路
  const makeBladeSpineGeo = (y0, y1, y2, y3, hw, hz, wFrac = 0.16, zPad = 0.008) => {
    const pos = [], idx = [];
    const addV = (x, y, z) => (pos.push(x, y, z), pos.length / 3 - 1);
    const tri = (a, b, c, flip) => flip ? idx.push(a, c, b) : idx.push(a, b, c);
    const sw = hw * wFrac, zSide = (1 - wFrac) * hz - 0.002;
    const rows = [
      [y0, 0.001, hz - 0.001, hz - 0.002],
      [y1, sw, hz + zPad, zSide],
      [y2, sw, hz + zPad, zSide],
      [y3, 0.001, hz * 0.56 + zPad * 0.5, hz * 0.54],
    ];
    [-1, 1].forEach(sz => {
      const flip = sz < 0;
      const rings = rows.map(([y, w, zc, zs]) => [addV(-w, y, sz * zs), addV(0, y, sz * zc), addV(w, y, sz * zs)]);
      for (let r = 0; r < rings.length - 1; r++) {
        const A = rings[r], B = rings[r + 1];
        for (let k = 0; k < 2; k++) { tri(A[k], A[k + 1], B[k + 1], flip); tri(A[k], B[k + 1], B[k], flip); }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  // 緊貼法杖杖身的螺旋符文細帶
  const makeHelixGeo = (y0, y1, rad, turns, tubeR) => {
    const pts = [], segs = 32;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, ang = t * Math.PI * 2 * turns;
      pts.push(new THREE.Vector3(Math.cos(ang) * rad, y0 + (y1 - y0) * t, Math.sin(ang) * rad));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs, tubeR, 6, false);
  };
  const addBar = (parent, p0, p1, w, d, mat) => {
    const dv = p1.clone().sub(p0);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, dv.length(), d), mat);
    m.position.copy(p0).addScaledVector(dv, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv.clone().normalize());
    parent.add(m);
  };
  const lookFx = { crystals: null, feathers: null };

  // 1. 武器裝飾
  if (w && w.rarity > 0 && wMesh) {
    wMesh.geometry.computeBoundingBox();
    const bb = wMesh.geometry.boundingBox;
    const len = bb.max.y - bb.min.y, wid = bb.max.x - bb.min.x;
    const isStaff = /Staff|Wand/.test(wName), isWand = wName === '1H_Wand', is2H = wName === '2H_Sword';
    const orbX = isStaff ? (bb.min.x + bb.max.x) * 0.5 : 0;
    const orbR = isWand ? 0.13 : 0.30;
    const guardY = isStaff ? (isWand ? 0.14 : 0.61) : (is2H ? 0.36 : 0.21);
    const headY = isStaff ? (isWand ? 0.56 : 0.98) : bb.min.y + len * 0.62;
    const bladeStations = is2H
      ? [[0.514, 0.139, 0.048], [0.526, 0.187, 0.065], [0.621, 0.187, 0.065], [0.633, 0.139, 0.048], [1.717, 0.139, 0.048], [1.964, 0, 0]]
      : [[0.26, 0.157, 0.048], [1.199, 0.157, 0.048], [1.284, 0.116, 0.035], [1.409, 0, 0]];
    const spineArgs = is2H ? [0.64, 0.72, 1.68, 1.85, 0.139, 0.048] : [0.29, 0.36, 1.17, 1.31, 0.157, 0.048];
    const wg = new THREE.Group(); wg.name = 'rarityLook';

    if (w.rarity === 1) {
      // 精良(1)：貼合劍身／杖身的銀藍金屬鑲邊＋劍脊發光紋路＋貼合護手飾件
      const bMetal = mkMat('#4ea8ff', { em: '#2277ee', ei: 0.42, met: 0.84, rough: 0.22 });
      const bTrim = mkMat('#9ad8ff', { em: '#4ea8ff', ei: 0.56, met: 0.82, rough: 0.18 });
      const bVein = mkMat('#b8f0ff', { em: '#3cb4ff', ei: 0.95, met: 0.25, rough: 0.12 });
      const bGem = mkMat('#7ce0ff', { em: '#38a8ff', ei: 0.85, met: 0.2, rough: 0.12 });
      if (isStaff) {
        // 貼合杖頸與杖身的金屬套環＋螺旋符文帶（無浮空側棍）
        const collar = new THREE.Mesh(new THREE.TorusGeometry(isWand ? 0.074 : 0.115, isWand ? 0.018 : 0.024, 8, 20), bMetal);
        collar.rotation.x = Math.PI / 2; collar.position.y = guardY; wg.add(collar);
        [-1, 1].forEach(sz => {
          const g = new THREE.Mesh(new THREE.OctahedronGeometry(isWand ? 0.042 : 0.062), bGem);
          g.position.set(0, guardY, sz * (isWand ? 0.08 : 0.122)); g.scale.set(0.8, 1.15, 0.55); wg.add(g);
        });
        const orbRing = new THREE.Mesh(new THREE.TorusGeometry(orbR, 0.024, 8, 28), bTrim);
        orbRing.position.set(orbX, headY, 0); orbRing.rotation.x = Math.PI / 2; wg.add(orbRing);
        const orbRing2 = new THREE.Mesh(new THREE.TorusGeometry(orbR * 0.96, 0.02, 8, 24), bMetal);
        orbRing2.position.set(orbX, headY, 0); orbRing2.rotation.y = Math.PI / 4; wg.add(orbRing2);
        const helix = new THREE.Mesh(makeHelixGeo(isWand ? 0.16 : 0.20, isWand ? 0.40 : 0.52, isWand ? 0.048 : 0.058, 1.5, isWand ? 0.01 : 0.012), bVein);
        wg.add(helix);
        (isWand ? [[0.14, 0.072], [-0.12, 0.082]] : [[0.52, 0.06], [0.20, 0.06], [-0.64, 0.056], [-0.74, 0.095]]).forEach(([ry, rr]) => {
          const band = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.015, 6, 18), bTrim);
          band.rotation.x = Math.PI / 2; band.position.y = ry; wg.add(band);
        });
      } else {
        // 沿劍刃邊緣的薄金屬鑲邊（貼合刀身與劍尖）
        wg.add(new THREE.Mesh(makeBladeEdgeGeo(bladeStations, 0.28, 0.008, 0.004), bTrim));
        // 劍脊中央發光紋路（漸尖貼合＋柔和加法光暈）
        wg.add(new THREE.Mesh(makeBladeSpineGeo(...spineArgs, 0.15, 0.008), bVein));
        wg.add(new THREE.Mesh(makeBladeSpineGeo(...spineArgs, 0.19, 0.011), addMat('#5ec8ff', 0.42)));
        // 護手貼合飾件
        if (is2H) {
          [-1, 1].forEach(sd => {
            addBar(wg, new THREE.Vector3(sd * 0.12, 0.29, 0), new THREE.Vector3(sd * 0.425, 0.43, 0), 0.055, 0.115, bMetal);
            const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.068), bTrim);
            cap.position.set(sd * 0.435, 0.435, 0); cap.scale.set(1.25, 0.78, 0.72); wg.add(cap);
          });
          const ric = new THREE.Mesh(new THREE.CylinderGeometry(0.194, 0.194, 0.065, 4), bMetal);
          ric.rotation.y = Math.PI / 4; ric.scale.set(1, 1, 0.36); ric.position.y = 0.573; wg.add(ric);
          [-1, 1].forEach(sz => {
            const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.018, 6, 8), bTrim);
            bezel.position.set(0, 0.31, sz * 0.118); wg.add(bezel);
            const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.075), bGem);
            gem.position.set(0, 0.31, sz * 0.124); gem.scale.set(0.85, 1.25, 0.52); wg.add(gem);
          });
        } else {
          const guard = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.082, 0.138), bMetal);
          guard.position.y = guardY; wg.add(guard);
          [-1, 1].forEach(sd => {
            const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.064), bTrim);
            cap.position.set(sd * 0.262, guardY, 0); cap.scale.set(1.2, 0.8, 0.72); wg.add(cap);
          });
          [-1, 1].forEach(sz => {
            const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.015, 6, 8), bTrim);
            bezel.position.set(0, guardY, sz * 0.07); wg.add(bezel);
            const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.058), bGem);
            gem.position.set(0, guardY, sz * 0.076); gem.scale.set(0.85, 1.2, 0.5); wg.add(gem);
          });
        }
      }
    } else if (w.rarity === 2) {
      // 稀有(2)：紫色水晶尖刺＋浮在武器旁的 2 顆符文水晶（緩慢自轉繞行）
      const pMetal = mkMat('#7d46c8', { em: '#5b22aa', ei: 0.34, met: 0.78, rough: 0.26 });
      const pCrys = mkMat('#d28aff', { em: '#a84cff', ei: 0.8, met: 0.25, rough: 0.14 });
      const pRing = mkMat('#e6c8ff', { em: '#b56cff', ei: 0.52, met: 0.7, rough: 0.2 });
      const r2GuardY = isStaff ? bb.max.y - (isWand ? 0.26 : 0.64) : bb.min.y + len * 0.27;
      const base = new THREE.Mesh(isStaff ? new THREE.TorusGeometry(isWand ? 0.09 : 0.135, 0.032, 8, 20) : new THREE.BoxGeometry(wid * 0.96, 0.11, 0.17), pMetal);
      if (isStaff) base.rotation.x = Math.PI / 2;
      base.position.y = r2GuardY; wg.add(base);
      [-1, 1].forEach(sd => {
        const sp1 = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.34, 5), pCrys);
        sp1.position.set(sd * (isStaff ? 0.18 : wid * 0.44), r2GuardY + 0.13, 0);
        sp1.rotation.z = -sd * 0.55; wg.add(sp1);
        const sp2 = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.2, 5), pCrys);
        sp2.position.set(sd * (isStaff ? 0.13 : wid * 0.34), r2GuardY - 0.06, 0);
        sp2.rotation.z = -sd * 2.1; wg.add(sp2);
      });
      const crysGroup = new THREE.Group();
      crysGroup.position.set(orbX, headY, 0);
      const rad = isStaff ? orbR + 0.18 : 0.38;
      for (let i = 0; i < 2; i++) {
        const ang = i * Math.PI;
        const node = new THREE.Group();
        node.position.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
        const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.115), pCrys);
        cr.scale.set(0.65, 1.55, 0.65); node.add(cr);
        const halo = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.016, 6, 16), pRing);
        halo.rotation.x = Math.PI / 2.6; node.add(halo);
        crysGroup.add(node);
      }
      wg.add(crysGroup);
      lookFx.crystals = crysGroup;
    } else if (w.rarity >= 3) {
      // 傳說(3)：貼合刀身的金色薄鑲邊＋發光金脊紋路＋護手金色小翅膀與寶石／杖頭金冠＋杖身螺旋金飾
      const gold = mkMat('#ffd24d', { em: '#d89010', ei: 0.48, met: 0.88, rough: 0.2 });
      const goldHi = mkMat('#fff0a8', { em: '#ffbe2e', ei: 0.78, met: 0.78, rough: 0.16 });
      const goldVein = mkMat('#fff6c2', { em: '#ffb81c', ei: 0.98, met: 0.3, rough: 0.1 });
      const coreGem = mkMat('#fff7cc', { em: '#ffae00', ei: 0.95, met: 0.2, rough: 0.1 });
      if (isStaff) {
        const base = new THREE.Mesh(new THREE.TorusGeometry(isWand ? 0.078 : 0.118, isWand ? 0.022 : 0.028, 8, 20), gold);
        base.rotation.x = Math.PI / 2; base.position.y = guardY; wg.add(base);
        [-1, 1].forEach(sz => {
          const cGem = new THREE.Mesh(new THREE.OctahedronGeometry(isWand ? 0.05 : 0.075), coreGem);
          cGem.position.set(0, guardY, sz * (isWand ? 0.086 : 0.128)); cGem.scale.set(0.85, 1.25, 0.55); wg.add(cGem);
        });
        [-1, 1].forEach(sd => {
          const wing = new THREE.Group();
          wing.position.set(sd * (isWand ? 0.08 : 0.12), guardY + 0.03, 0);
          const w1 = new THREE.Mesh(makeWingGeo(isWand ? 0.24 : 0.34, isWand ? 0.085 : 0.12), gold);
          w1.scale.x = sd; w1.rotation.z = sd * 0.82; wing.add(w1);
          const w2 = new THREE.Mesh(makeWingGeo(isWand ? 0.17 : 0.24, isWand ? 0.068 : 0.095), goldHi);
          w2.scale.x = sd; w2.position.set(sd * 0.02, -0.02, 0.02); w2.rotation.z = sd * 0.52; wing.add(w2);
          wg.add(wing);
        });
        // 杖頭雙環金冠＋三芒金尖＋杖身緊貼螺旋金紋與套環
        const crown1 = new THREE.Mesh(new THREE.TorusGeometry(orbR + 0.015, 0.028, 8, 28), gold);
        crown1.position.set(orbX, headY, 0); wg.add(crown1);
        const crown2 = new THREE.Mesh(new THREE.TorusGeometry(orbR, 0.022, 8, 24), goldHi);
        crown2.position.set(orbX, headY, 0); crown2.rotation.y = Math.PI / 2; wg.add(crown2);
        for (let i = -1; i <= 1; i++) {
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.04, i === 0 ? 0.19 : 0.14, 4), goldHi);
          sp.position.set(orbX + i * 0.14, bb.max.y + (i === 0 ? 0.06 : -0.01), 0);
          sp.rotation.z = -i * 0.42; wg.add(sp);
        }
        wg.add(new THREE.Mesh(makeHelixGeo(isWand ? 0.16 : 0.20, isWand ? 0.40 : 0.52, isWand ? 0.048 : 0.059, 1.5, isWand ? 0.011 : 0.013), goldHi));
        (isWand ? [[-0.12, 0.084]] : [[0.52, 0.062], [0.20, 0.062], [-0.74, 0.098]]).forEach(([ry, rr]) => {
          const band = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.017, 6, 18), gold);
          band.rotation.x = Math.PI / 2; band.position.y = ry; wg.add(band);
        });
      } else {
        // 沿劍刃邊緣的金色薄金屬鑲邊（貼合刀身與劍尖）
        wg.add(new THREE.Mesh(makeBladeEdgeGeo(bladeStations, 0.31, 0.009, 0.0045), gold));
        // 劍脊中央發光金紋（漸尖貼合＋柔和金色光暈＋貼面菱形鑲紋）
        wg.add(new THREE.Mesh(makeBladeSpineGeo(...spineArgs, 0.17, 0.0085), goldVein));
        wg.add(new THREE.Mesh(makeBladeSpineGeo(...spineArgs, 0.22, 0.012), addMat('#ffc933', 0.48)));
        const rStart = is2H ? 0.84 : 0.46, rStep = is2H ? 0.34 : 0.27;
        for (let i = 0; i < 3; i++) {
          const ry = rStart + i * rStep;
          [-1, 1].forEach(sz => {
            const inlay = new THREE.Mesh(new THREE.OctahedronGeometry(is2H ? 0.056 : 0.05), goldHi);
            inlay.scale.set(0.95, 1.55, 0.22);
            inlay.position.set(0, ry, sz * 0.053); wg.add(inlay);
          });
        }
        // 貼合護手的金色鑲條＋核心寶石＋金色小翅膀
        if (is2H) {
          [-1, 1].forEach(sd => {
            addBar(wg, new THREE.Vector3(sd * 0.11, 0.29, 0), new THREE.Vector3(sd * 0.425, 0.43, 0), 0.064, 0.126, gold);
            const wing = new THREE.Group();
            wing.position.set(sd * 0.27, 0.41, 0);
            const w1 = new THREE.Mesh(makeWingGeo(0.40, 0.12), gold);
            w1.scale.x = sd; w1.rotation.z = sd * 0.86; wing.add(w1);
            const w2 = new THREE.Mesh(makeWingGeo(0.28, 0.095), goldHi);
            w2.scale.x = sd; w2.position.set(sd * 0.02, -0.02, 0.02); w2.rotation.z = sd * 0.56; wing.add(w2);
            wg.add(wing);
          });
          const ric = new THREE.Mesh(new THREE.CylinderGeometry(0.196, 0.196, 0.072, 4), gold);
          ric.rotation.y = Math.PI / 4; ric.scale.set(1, 1, 0.37); ric.position.y = 0.573; wg.add(ric);
          [-1, 1].forEach(sz => {
            const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.02, 6, 12), goldHi);
            bezel.position.set(0, 0.31, sz * 0.122); wg.add(bezel);
            const cGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.085), coreGem);
            cGem.position.set(0, 0.31, sz * 0.13); cGem.scale.set(0.85, 1.25, 0.55); wg.add(cGem);
          });
        } else {
          const base = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.095, 0.148), gold);
          base.position.y = guardY; wg.add(base);
          [-1, 1].forEach(sd => {
            const wing = new THREE.Group();
            wing.position.set(sd * 0.20, guardY + 0.03, 0);
            const w1 = new THREE.Mesh(makeWingGeo(0.32, 0.10), gold);
            w1.scale.x = sd; w1.rotation.z = sd * 0.84; wing.add(w1);
            const w2 = new THREE.Mesh(makeWingGeo(0.22, 0.08), goldHi);
            w2.scale.x = sd; w2.position.set(sd * 0.02, -0.015, 0.018); w2.rotation.z = sd * 0.54; wing.add(w2);
            wg.add(wing);
          });
          [-1, 1].forEach(sz => {
            const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.017, 6, 12), goldHi);
            bezel.position.set(0, guardY, sz * 0.075); wg.add(bezel);
            const cGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.066), coreGem);
            cGem.position.set(0, guardY, sz * 0.082); cGem.scale.set(0.85, 1.22, 0.52); wg.add(cGem);
          });
        }
      }
    }
    wMesh.add(wg);
  }

  // 2. 副手裝飾（盾牌／魔法書）
  if (of && of.rarity > 0 && oMesh) {
    oMesh.geometry.computeBoundingBox();
    const bb = oMesh.geometry.boundingBox;
    const isBook = /Spellbook/.test(oName), isOpen = oName === 'Spellbook_open';
    const og = new THREE.Group(); og.name = 'rarityLook';
    // 掛點：盾牌正面中心；翻開魔法書為書頁上方微浮（-X 朝上、+Z 朝前）；合起魔法書為書面外側
    const px = isBook ? (isOpen ? -0.36 : bb.max.x + 0.04) : 0.08;
    const py = isBook ? 0.02 : 0.02;
    const pz = isBook ? (isOpen ? bb.max.z + 0.12 : 0) : bb.max.z + 0.03;
    og.position.set(px, py, pz);
    if (isBook && !isOpen) og.rotation.y = Math.PI / 2;
    if (isOpen) og.rotation.z = Math.PI / 2;

    const addGemCrest = (parent, r, scale = 1) => {
      if (r === 1) {
        // 精良(1)：一顆小藍寶石＋銀藍鑲座
        const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.125 * scale, 0.028 * scale, 8, 16), mkMat('#8fd0ff', { em: '#2f82e8', ei: 0.42, met: 0.85, rough: 0.2 }));
        parent.add(bezel);
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.115 * scale), mkMat('#42c4ff', { em: '#1a8cff', ei: 0.88, met: 0.16, rough: 0.1 }));
        gem.scale.set(0.95, 1.25, 0.72); parent.add(gem);
      } else if (r === 2) {
        // 稀有(2)：紫色符文晶簇
        const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.145 * scale, 0.028 * scale, 8, 6), mkMat('#b088ee', { em: '#7b3ee0', ei: 0.45, met: 0.8, rough: 0.22 }));
        parent.add(bezel);
        const mainG = new THREE.Mesh(new THREE.OctahedronGeometry(0.125 * scale), mkMat('#d28aff', { em: '#a84cff', ei: 0.85, met: 0.2, rough: 0.12 }));
        mainG.scale.set(0.85, 1.4, 0.72); parent.add(mainG);
        [-1, 1].forEach(sd => {
          const sh = new THREE.Mesh(new THREE.ConeGeometry(0.05 * scale, 0.2 * scale, 5), mkMat('#b96eff', { em: '#8c35f0', ei: 0.75, met: 0.25, rough: 0.15 }));
          sh.position.set(sd * 0.13 * scale, -0.02 * scale, 0); sh.rotation.z = -sd * 0.55; parent.add(sh);
        });
      } else if (r >= 3) {
        // 傳說(3)：金色展翼紋章＋曜金核心寶石
        const gold = mkMat('#ffd24d', { em: '#d89010', ei: 0.48, met: 0.85, rough: 0.2 });
        const goldHi = mkMat('#fff2b2', { em: '#ffbe2e', ei: 0.72, met: 0.75, rough: 0.15 });
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16 * scale, 0.03 * scale, 8, 20), gold); parent.add(ring);
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.125 * scale), mkMat('#fff8d6', { em: '#ffb300', ei: 0.92, met: 0.18, rough: 0.1 }));
        gem.scale.set(0.9, 1.35, 0.72); parent.add(gem);
        [-1, 1].forEach(sd => {
          const wg = new THREE.Mesh(makeWingGeo(0.24 * scale, 0.09 * scale), goldHi);
          wg.scale.x = sd; wg.position.set(sd * 0.12 * scale, 0.02 * scale, 0); wg.rotation.z = sd * 0.35; parent.add(wg);
        });
      }
    };
    addGemCrest(og, of.rarity, isOpen ? 1.05 : 1.15);
    // 盾牌頂緣再加一顆小鑲飾（正面與側面視角都看得到）
    if (!isBook) {
      const topCrest = new THREE.Group(); topCrest.name = 'rarityLook';
      topCrest.position.set(bb.max.x + 0.01, 0.06, 0.02);
      topCrest.rotation.y = Math.PI / 2;
      addGemCrest(topCrest, of.rarity, 0.85);
      oMesh.add(topCrest);
    }
    oMesh.add(og);
  }

  // 3. 防具裝飾（肩甲／披風金邊）
  if (ar && ar.rarity >= 2 && chest) {
    const ag = new THREE.Group(); ag.name = 'rarityLook';
    const isLeg = ar.rarity >= 3;
    const plateMat = isLeg
      ? mkMat('#f2d06b', { em: '#b87a10', ei: 0.32, met: 0.82, rough: 0.24 })
      : mkMat('#7e52c8', { em: '#4a208c', ei: 0.28, met: 0.72, rough: 0.3 });
    const trimMat = isLeg
      ? mkMat('#fff0a6', { em: '#ffbe2e', ei: 0.62, met: 0.88, rough: 0.18 })
      : mkMat('#d6a8ff', { em: '#9d4eff', ei: 0.55, met: 0.75, rough: 0.22 });
    const studMat = isLeg
      ? mkMat('#fff8d6', { em: '#ffb300', ei: 0.88, met: 0.2, rough: 0.12 })
      : mkMat('#e0a8ff', { em: '#b855ff', ei: 0.82, met: 0.2, rough: 0.15 });

    [-1, 1].forEach(sd => {
      const sh = new THREE.Group();
      sh.position.set(sd * 0.35, 0.16, 0.0);
      sh.rotation.z = -sd * 0.42;
      const r = isLeg ? 0.24 : 0.2;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), plateMat);
      dome.scale.set(1.08, 0.72, 1.15); sh.add(dome);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 1.02, isLeg ? 0.028 : 0.022, 6, 20), trimMat);
      rim.rotation.x = Math.PI / 2; rim.scale.set(1.06, 1.12, 1); sh.add(rim);
      const stud = new THREE.Mesh(new THREE.OctahedronGeometry(isLeg ? 0.068 : 0.055), studMat);
      stud.position.set(0, r * 0.72, 0.03); stud.scale.set(0.85, 1.25, 0.85); sh.add(stud);
      if (isLeg) {
        // 傳說肩甲：外緣第二層金色翼片
        const fin = new THREE.Mesh(makeWingGeo(0.24, 0.09), trimMat);
        fin.scale.x = sd; fin.position.set(sd * 0.12, 0.08, -0.02); fin.rotation.z = sd * 0.55; sh.add(fin);
      }
      ag.add(sh);
    });
    chest.add(ag);

    // 傳說(3)：背後披風加金邊與紋章
    if (isLeg && cape && cape.visible) {
      cape.geometry.computeBoundingBox();
      const cb = cape.geometry.boundingBox;
      const cg = new THREE.Group(); cg.name = 'rarityLook';
      const goldTrim = mkMat('#ffd24d', { em: '#e09a14', ei: 0.52, met: 0.85, rough: 0.2 });
      const goldEm = mkMat('#fff2b0', { em: '#ffbe2e', ei: 0.75, met: 0.8, rough: 0.18 });
      const topY = cb.max.y - 0.06, botY = cb.min.y + 0.03;
      const topZ = cb.max.z - 0.09, botZ = cb.min.z - 0.01;
      const botW = (cb.max.x - cb.min.x) * 0.96;
      const hem = new THREE.Mesh(new THREE.BoxGeometry(botW, 0.055, 0.055), goldTrim);
      hem.position.set(0, botY, botZ); cg.add(hem);
      [-1, 1].forEach(sd => {
        const p0 = new THREE.Vector3(sd * 0.34, topY, topZ);
        const p1 = new THREE.Vector3(sd * (botW * 0.5), botY, botZ);
        const d = p1.clone().sub(p0);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.052, d.length(), 0.052), goldTrim);
        bar.position.copy(p0).addScaledVector(d, 0.5);
        bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
        cg.add(bar);
      });
      for (let i = -1; i <= 1; i++) {
        const dia = new THREE.Mesh(new THREE.OctahedronGeometry(0.065), goldEm);
        dia.position.set(i * 0.24, botY + 0.06, botZ - 0.02); dia.scale.set(0.9, 1.35, 0.55); cg.add(dia);
      }
      cape.add(cg);
    }
  }

  // 4. 傳說(3)：身邊 3 片緩慢旋轉的發光金色光羽（加大加亮＋加法混色外羽＋光暈星芒，傾斜軌道不擋臉）
  const maxR = Math.max(w ? w.rarity : 0, of ? of.rarity : 0, ar ? ar.rarity : 0);
  if (maxR >= 3) {
    const fg = new THREE.Group(); fg.name = 'rarityLook';
    fg.position.y = 1.12;
    for (let i = 0; i < 3; i++) {
      const fNode = new THREE.Group();
      const coreMat = new THREE.MeshBasicMaterial({ color: '#ffcf3d', transparent: true, opacity: 0.94, side: THREE.DoubleSide });
      const feather = new THREE.Mesh(makeFeatherGeo(), coreMat);
      feather.scale.set(1.22, 1.26, 1); fNode.add(feather);
      const auraPlume = new THREE.Mesh(makeFeatherGeo(), addMat('#ff9e14', 0.62));
      auraPlume.scale.set(1.48, 1.38, 1.5); fNode.add(auraPlume);
      const quill = new THREE.Mesh(new THREE.OctahedronGeometry(0.026), addMat('#fffbe8', 0.98));
      quill.scale.set(0.65, 20.5, 0.65); quill.position.y = 0.05; fNode.add(quill);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: GLOW_TEX, color: '#ffb824', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.68,
      }));
      glow.scale.setScalar(1.55); glow.position.y = 0.08; fNode.add(glow);
      const star = new THREE.Sprite(new THREE.SpriteMaterial({
        map: STAR_TEX, color: '#fff8d4', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.88,
      }));
      star.scale.setScalar(0.62); star.position.y = 0.18; fNode.add(star);
      fNode.userData = { glow, star };
      const an = i * (Math.PI * 2 / 3) - 0.25;
      fNode.position.set(Math.cos(an) * 1.36, -Math.sin(an) * 0.40, Math.sin(an) * 1.36);
      fNode.rotation.set(0.16, -an * 0.4 + 0.2, 0.26);
      fg.add(fNode);
    }
    a.root.add(fg);
    lookFx.feathers = fg;
  }

  if (lookFx.crystals || lookFx.feathers) a.glow.lookFx = lookFx;
}
// 每幀更新強化光效
const _wp = new THREE.Vector3(), _lastPos = new THREE.Vector3();
function updateGlow(a, dt) {
  const g = a.glow; if (!g) return;
  const hasGlow = g.plus >= 4 || g.armorGlow;
  if (!hasGlow && !g.lookFx && !g.iceWings) return;
  g.t += dt;
  if (g.iceWings) {
    const W = g.iceWings;
    const spd = W.awakened ? 1.85 : 2.1;
    const flap = Math.sin(g.t * spd), lift = Math.sin(g.t * spd - 0.6);
    if (W.is3d) {
      for (const nd of [W.left, W.right]) {
        if (!nd || !nd.userData.flap) continue;
        const f = nd.userData.flap;
        nd.rotation.y = f.flapSign * (f.restFlapRad + flap * f.flapAmplitudeRad);
      }
    } else {
    const baseY = W.awakened ? 0.30 : 0.34, ampY = W.awakened ? 0.25 : 0.22;
    W.left.rotation.y = -(baseY + flap * ampY);
    W.right.rotation.y = baseY + flap * ampY;
    W.left.rotation.z = -(0.04 + lift * 0.05);
    W.right.rotation.z = 0.04 + lift * 0.05;
    }
    const baseShim = W.awakened
      ? ((W.boost ? 1.06 : 0.84) + 0.28 * Math.sin(g.t * 3.0))
      : W.boost
        ? (0.86 + 0.30 * Math.sin(g.t * 3.0))
        : (0.45 + 0.22 * Math.sin(g.t * 2.8));
    const shim = (W.is3d && W.awakened && !W.hasAwModel) ? baseShim * 1.45 : baseShim;
    W.mats.forEach(m => { m.emissiveIntensity = shim; });
    if (W.updateFx) W.updateFx(g.t, dt);
    if ((W.boost || W.awakened) && W.glows) {
      const p = 0.5 + 0.5 * Math.sin(g.t * 3.2);
      W.glows.forEach((sp, i) => {
        const hi = W.awakened ? (W.boost ? 0.10 : 0.04) : 0;
        sp.material.opacity = i === 0 ? (0.46 + hi + 0.18 * p) : (0.24 + hi * 0.6 + 0.12 * p);
      });
      W.tipStars.forEach((st, i) => {
        const base = st.userData.base || 0.45;
        const tw = Math.max(0, Math.sin(g.t * 3.0 + i * 1.6));
        st.scale.setScalar(base * (0.65 + 0.65 * tw));
        st.material.opacity = 0.38 + 0.58 * tw;
        st.material.rotation = g.t * 1.4 + i;
      });
    }
    if (W.core) W.core.rotation.y = g.t * 1.4;
    if (W.crestRing) W.crestRing.rotation.z = g.t * 0.9;
    W.shards.forEach((s, i) => {
      s.position.y = s.userData.y0 + Math.sin(g.t * 2.6 + i * 1.7) * 0.06;
      s.rotation.y = g.t * 2.2 + i;
    });
    if (W.awakened && Math.random() < 5 * dt) {
      const side = Math.random() < 0.5 ? -1 : 1;
      _wp.set(a.root.position.x + side * rand(0.4, 1.4), rand(0.9, 2.2), a.root.position.z + rand(-0.6, 0.2));
      burst(_wp, Math.random() < 0.35 ? '#ffffff' : (W.col || '#8ce6ff'), 1, 0.55, 1.1, -1.2);
    }
  }
  if (g.lookFx) {
    const fx = g.lookFx;
    if (fx.crystals) {
      fx.crystals.rotation.y = g.t * 1.3;
      fx.crystals.children.forEach((c, i) => {
        c.rotation.y = g.t * 2.2;
        c.position.y = Math.sin(g.t * 2.4 + i * Math.PI) * 0.08;
      });
    }
    if (fx.feathers) {
      fx.feathers.children.forEach((f, i) => {
        const an = i * (Math.PI * 2 / 3) - 0.25 + g.t * 0.9;
        const bob = Math.sin(g.t * 2.0 + i * 2.1) * 0.08;
        f.position.set(Math.cos(an) * 1.36, -Math.sin(an) * 0.40 + bob, Math.sin(an) * 1.36);
        f.rotation.set(0.16 * Math.sin(g.t * 1.6 + i), -an * 0.4 + 0.2, 0.26 + 0.1 * Math.cos(g.t * 1.5 + i));
        const u = f.userData;
        if (u && u.glow) {
          const p = 0.5 + 0.5 * Math.sin(g.t * 3.4 + i * 2.1);
          u.glow.material.opacity = 0.56 + 0.24 * p;
          u.glow.scale.setScalar(1.44 + 0.22 * p);
          u.star.material.opacity = 0.55 + 0.45 * p;
          u.star.material.rotation = g.t * 1.4 + i;
          u.star.scale.setScalar(0.52 + 0.2 * p);
        }
      });
    }
  }
  if (a.weaponsHidden) return;
  if (!hasGlow) return;
  const pulse = 0.5 + 0.5 * Math.sin(g.t * (g.plus >= 12 ? 6 : 4));
  let c = g.col;
  if (g.plus >= 12) c = _hue.copy(g.col).offsetHSL(Math.sin(g.t * 1.5) * 0.06, 0, 0.06 * pulse);
  const hx = '#' + c.getHexString();
  if (!(a.flashT > 0)) {
    const lv = g.plus >= 12 ? 1.0 : g.plus >= 9 ? 0.8 : g.plus >= 7 ? 0.55 : g.plus >= 4 ? 0.3 : 0;
    g.parts.forEach(o => { o.material.emissive.copy(c); o.material.emissiveIntensity = lv * (0.6 + 0.4 * pulse); });
    if (g.plus >= 12 || g.armorGlow) g.armor.forEach(o => { o.material.emissive.copy(c); o.material.emissiveIntensity = 0.03 + 0.04 * pulse; });
  }
  // 尖端星芒：一閃一閃＋自轉
  g.stars.forEach(s => { const tw = Math.max(0, Math.sin(g.t * 3.2)); s.scale.setScalar(s.userData.base * (0.4 + 0.9 * tw)); s.material.rotation = g.t * 1.5; s.material.opacity = 0.3 + 0.7 * tw; });
  g.sprites.forEach((sp, i) => { sp.scale.setScalar(sp.userData.base * (0.85 + 0.3 * Math.sin(g.t * 5 + i))); if (!sp.userData.core) sp.material.color.copy(c); sp.material.opacity = 0.7 + 0.3 * pulse; });
  if (g.orbit) g.orbit.children.forEach(s => { const an = s.userData.a + g.t * 3.5, r = g.orbit.userData.r; s.position.set(Math.cos(an) * r, Math.sin(an * 2) * r * 0.5, Math.sin(an) * r); s.material.rotation = -g.t * 3; s.scale.setScalar(g.k * (0.55 + 0.25 * Math.sin(g.t * 6 + s.userData.a))); });
  if (g.aura) { const A = g.aura; A.r1.material.opacity = 0.55 + 0.4 * pulse; A.r1.material.color.copy(c); A.spin.rotation.z += dt * 1.6; A.under.material.opacity = 0.35 + 0.15 * pulse; }
  if (g.halo) { const H = g.halo; H.halo.rotation.y = -a.root.rotation.y * 0 ; H.h1.rotation.z += dt * 1.2; H.h2.rotation.z -= dt * 2; H.h1.material.color.copy(c);
    H.halo.position.y = 2.15 + Math.sin(g.t * 2) * 0.05; H.wings.forEach((wg, i) => { wg.rotation.y = (i ? -1 : 1) * (0.25 + 0.2 * Math.sin(g.t * 3)); wg.material.opacity = 0.4 + 0.25 * pulse; }); }
  // 粒子：武器火花、上升星粒子、移動星塵
  const src = g.orbit ? g.orbit : g.stars[0];
  const rate = g.plus >= 12 ? 30 : g.plus >= 9 ? 18 : g.plus >= 7 ? 7 : 0;
  if (rate && src && Math.random() < rate * dt) { src.getWorldPosition(_wp); _wp.x += rand(-0.3, 0.3); _wp.y += rand(-0.3, 0.3); burst(_wp, Math.random() < 0.35 ? '#ffffff' : hx, 1, 0.8, g.plus >= 12 ? 1.5 : 1.15, -1.6); }
  if (g.plus >= 9) {
    const moved = _wp.copy(a.root.position).distanceTo(_lastPos); _lastPos.copy(a.root.position);
    if (moved > 0.02 && Math.random() < 25 * dt) { burst(new THREE.Vector3(a.root.position.x + rand(-0.4, 0.4), 0.15, a.root.position.z + rand(-0.4, 0.4)), hx, 1, 0.5, 1.2, -2); }
  }
  if (g.plus >= 12 && Math.random() < 12 * dt) {
    const ang = rand(0, 7); _wp.set(a.root.position.x + Math.cos(ang) * 1.3, 0.1, a.root.position.z + Math.sin(ang) * 1.3);
    burst(_wp, hx, 1, 0.6, 1.3, -3.5);
  }
}
const _hue = new THREE.Color();
function gearTrail(pl = player) { const g = pl && pl.a.glow; return g && g.plus >= 9 ? '#' + g.col.getHexString() : null; }

function disposeReviveRing(pl) {
  if (!pl || !pl.revRing) return;
  scene.remove(pl.revRing);
  pl.revRing.traverse(o => {
    if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); }
  });
  pl.revRing = null;
}

function disposePlayer(pl) {
  if (!pl || pl.disposed) return;
  pl.disposed = true;
  pl.state = 'dead';
  if (pl.bar) { pl.bar.remove(); pl.bar = null; }
  if (pl.titleBar) { pl.titleBar.remove(); pl.titleBar = null; }
  if (pl.helpEl) { pl.helpEl.remove(); pl.helpEl = null; }
  disposeReviveRing(pl);
  if (pl.blockFx) { pl.blockFx.off = true; pl.blockFx = null; }
  if (pl.a.isNewHero) NewHero.disposeArmorFx(pl.a.model);
  scene.remove(pl.a.root); pl.a.mixer.stopAllAction(); pl.a.mixer.uncacheRoot(pl.a.model);
  pl.a.root.traverse(o => {
    if (o.isSprite) { o.material.dispose(); return; }
    if (o.isLineSegments) { o.geometry.dispose(); o.material.dispose(); return; }
    if (!o.isMesh || o.userData.shared) return;
    if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose();
    if (!o.isSkinnedMesh && !o.userData.glb && o.geometry !== FEATHER && o.geometry !== CREST) o.geometry.dispose();
    (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
  });
}
// 轉職光環：一轉腳下光圈、二轉再加外圈＋繞身星光
function makeAura(color, tier) {
  const g = new THREE.Group();
  const r1 = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.2, 40), addMat(color, 0.55)); r1.rotation.x = -Math.PI / 2; r1.position.y = 0.05; g.add(r1);
  const runes = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.32, 6, 1), addMat(color, 0.4)); runes.rotation.x = -Math.PI / 2; runes.position.y = 0.05; g.add(runes);
  g.userData = { r1, runes, stars: [] };
  if (tier >= 2) {
    const r2 = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.55, 48), addMat('#ffffff', 0.35)); r2.rotation.x = -Math.PI / 2; r2.position.y = 0.05; g.add(r2); g.userData.r2 = r2;
    for (let i = 0; i < 4; i++) { const st = new THREE.Sprite(new THREE.SpriteMaterial({ map: STAR_TEX, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); st.scale.setScalar(0.45); st.userData.a = i * Math.PI / 2; g.add(st); g.userData.stars.push(st); }
  }
  g.userData.t = 0;
  return g;
}
function ensureGearAura(pl) {   // 武器 +9 以上：腳邊的流動光圈（換裝、換場會重建）
  const g = pl && pl.a && pl.a.glow; if (!g || pl.disposed || pl.gearFx || g.plus < 9 || (state !== 'play' && state !== 'camp' && state !== 'loot')) return;
  pl.gearFx = skFx('gAura', pl.pos, { y: 0, R: 1.35, th: '#' + g.col.getHexString(), tier: g.plus >= 12 ? 1 : 0, dur: 9999, follow: pl.pos, tick: (U, t, o) => { if (pl.disposed) return false; o.visible = pl.state !== 'dead' && pl.state !== 'down'; } });
}
function updateAura(pl, dt) {
  ensureGearAura(pl);
  const g = pl && pl.aura; if (!g) return;
  const u = g.userData; u.t += dt;
  u.r1.material.opacity = 0.4 + 0.2 * Math.sin(u.t * 3); u.runes.rotation.z += dt * 0.8;
  if (u.r2) u.r2.rotation.z -= dt * 0.5;
  u.stars.forEach((st, i) => { const a = st.userData.a + u.t * 1.6; st.position.set(Math.cos(a) * 1.1, 0.5 + 0.9 * (0.5 + 0.5 * Math.sin(u.t * 1.3 + i * 1.7)), Math.sin(a) * 1.1); });
}
// 玩家被 Boss 等大型物體擋住時的 X 光透視剪影材質（共用單一實例，不每幀新建）
// 搭配 renderer({ stencil: true })：玩家可見本體寫入 stencil=1，透視層僅在被擋住（GreaterDepth）且 stencil!==1 時畫一次並標記 stencil=1，
// 既避免未遮擋時四肢／披風自遮擋透出，也避免多層重疊讓剪影變濃。
const XRAY_MAT = new THREE.MeshBasicMaterial({
  color: '#9fd8ff',
  transparent: true,
  opacity: 0.45,
  depthTest: true,
  depthFunc: THREE.GreaterDepth,
  depthWrite: false,
  stencilWrite: true,
  stencilRef: 1,
  stencilFunc: THREE.NotEqualStencilFunc,
  stencilFail: THREE.KeepStencilOp,
  stencilZFail: THREE.KeepStencilOp,
  stencilZPass: THREE.ReplaceStencilOp,
  fog: false,
  toneMapped: false,
});
function setXrayStencilMask(mat) {
  mat.stencilWrite = true;
  mat.stencilRef = 1;
  mat.stencilFunc = THREE.AlwaysStencilFunc;
  mat.stencilFail = THREE.KeepStencilOp;
  mat.stencilZFail = THREE.KeepStencilOp;
  mat.stencilZPass = THREE.ReplaceStencilOp;
}
function attachPlayerXray(a) {
  const isVis = (o) => {
    for (let p = o; p && p !== a.model; p = p.parent) if (!p.visible) return false;
    return true;
  };
  const isSkipped = (o) => {
    for (let p = o; p && p !== a.model; p = p.parent) {
      if (p.name === 'iceWings' || p.name === 'rarityLook' || p.name === 'circlet' || p.name === 'armorRarityFx' || p.name === 'newKnightSword' || p.name === 'newKnightShield' || p.name === 'newMageStaff' || p.name === 'newMageBook') return true;
    }
    return /(_EYE|_FACE)$/.test(o.name);
  };
  const targets = [];
  a.model.traverse(o => {
    if (!o.isMesh || o.userData.xray || !isVis(o)) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.every(m => m.transparent)) return;
    o.renderOrder = 10;
    if (o.userData.shared) {
      o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone();
      o.userData.shared = false;
      o.userData.glb = true;
    }
    (Array.isArray(o.material) ? o.material : [o.material]).forEach(setXrayStencilMask);
    if (!isSkipped(o)) targets.push(o);
  });
  for (const o of targets) {
    if (!o.parent) continue;
    let clone;
    if (o.isSkinnedMesh) {
      clone = new THREE.SkinnedMesh(o.geometry, XRAY_MAT);
      clone.bindMode = o.bindMode;
      clone.bind(o.skeleton, o.bindMatrix);
    } else {
      clone = new THREE.Mesh(o.geometry, XRAY_MAT);
    }
    clone.name = 'xray';
    clone.position.copy(o.position);
    clone.quaternion.copy(o.quaternion);
    clone.scale.copy(o.scale);
    clone.frustumCulled = false;
    clone.renderOrder = 50;
    clone.userData.shared = true;
    clone.userData.xray = true;
    o.parent.add(clone);
  }
}

function newPlayer(key, xray = false, custom = null) {
  const c0 = CLASSES[key];
  const lvNow = custom ? (custom.lv || 1) : sv.level, slNow = custom ? (custom.sl || {}) : sv.sl;
  const c = { ...c0, skills: loadoutOf(key, lvNow, slNow, custom ? custom.skSlots : sv.skSlots) };   // 戰鬥欄：自選 2 招＋固定 3 招
  const gender = custom ? P.normalizeGender(custom.gender) : P.normalizeGender(sv && sv.gender);
  const a = new Actor(assets[c.model], 1.05, key, gender);
  const pv = !custom && state === 'camp' ? activeCampPreview() : null;
  let srcEquip = custom ? (custom.equip || {}) : sv.equip;
  if (!custom && pv) {
    if (pv.type === 'wingKind') {
      srcEquip = { ...sv.equip, wing: { slot: 'wing', kind: pv.id, awakened: !!sv.wingAwakened } };
    } else if (pv.type === 'wing' && !sv.equip.wing) {
      srcEquip = { ...sv.equip, wing: { slot: 'wing', kind: 'ice', awakened: false } };
    }
  }
  const auraId = custom
    ? (custom.auraStyle && P.AURA_STYLES[custom.auraStyle] ? custom.auraStyle : '')
    : (sv && sv.auraStyle && P.isAuraUnlocked(sv, sv.auraStyle) ? sv.auraStyle : '');
  const lookOpts = custom
    ? { hairColor: custom.hairColor || P.defaultHairColor(key), wingColor: custom.wingColor || 'ice', auraStyle: auraId }
    : {
        hairColor: pv && pv.type === 'hair' ? pv.id : sv.hairColor,
        wingColor: pv && pv.type === 'wing' ? pv.id : sv.wingColor,
        auraStyle: auraId,
      };
  applyGear(a, key, srcEquip, lookOpts);
  if (xray) attachPlayerXray(a);
  const st = custom ? custom.stats : P.calcStats(sv);
  a.root.add(blobShadow(1.6));
  scene.add(a.root);
  // 法師護盾泡泡
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(1.22, 20, 14), new THREE.MeshBasicMaterial({ color: '#9fe6ff', transparent: true, opacity: 0.28, depthWrite: false }));
  bubble.position.y = 1.25; bubble.visible = false; a.root.add(bubble);
  const advId = custom ? (custom.adv || '') : (P.advTier(sv) ? sv.adv : '');
  const at = custom ? (custom.advT || 0) : P.advTier(sv);
  const ad = at && advId && P.ADV[key] && P.ADV[key][advId] ? P.ADV[key][advId] : null;
  if (at && advId === 'star' && at >= 2) { bubble.material.color.set('#d9b8ff'); }
  const auraStyleCfg = auraId ? P.AURA_STYLES[auraId] : null;
  const auraCol = auraStyleCfg ? auraStyleCfg.col : (ad ? ad.color : null);
  const auraTier = auraStyleCfg ? Math.max(1, at) : at;
  const aura = auraCol ? makeAura(auraCol, auraTier) : null; if (aura) a.root.add(aura);
  const srcSl = custom ? (custom.sl || {}) : sv.sl;
  const local = !custom;
  const pTitle = local ? P.titleText(sv) : (custom.titleText || P.titleNameById(custom.title) || '');
  let bar = null, titleBar = null;
  if (!local) {
    bar = document.createElement('div');
    bar.className = 'pbar';
    const dispName = custom.heroName ? `${custom.heroName}　Lv.${custom.lv || 1}` : custom.name || `Lv.${custom.lv || 1} ${custom.advName || c.name}`;
    bar.innerHTML = '<span class="pbar-title"></span><b></b><div><i></i></div>';
    const tb = bar.querySelector('.pbar-title');
    if (pTitle) tb.textContent = `✦ ${pTitle}`; else tb.style.display = 'none';
    bar.querySelector('b').textContent = dispName;
    fxLayer.appendChild(bar);
  } else if (coopMode && pTitle) {
    titleBar = document.createElement('div');
    titleBar.className = 'pbar-local-title';
    titleBar.textContent = `✦ ${pTitle}`;
    fxLayer.appendChild(titleBar);
  }
  return {
    isLocal: local,
    input: local ? input : makePeerInput(),
    lv: custom ? (custom.lv || 1) : sv.level,
    name: custom ? (custom.heroName || custom.name || `Lv.${custom.lv || 1} ${custom.advName || c.name}`) : sv.name || `Lv.${sv.level} ${P.advName(sv)}`,
    titleText: pTitle, auraStyle: auraId,
    bar, titleBar, helpEl: null, revRing: null, reviveT: 0,
    cStat: { bossDmg: 0, totalDmg: 0, revives: 0, perfectBlock: 0, perfectDodge: 0, minHpFrac: 1, survived: true, ults: 0 },
    adv: ad ? advId : '', advT: ad ? at : 0, aura, starCd: 0, sg: { v: 0, t: 0, a: 0, g: null },
    a, c, key, bubble, hp: st.hp, maxHp: st.hp, atk: st.atk, def: st.def, crit: st.crit ?? 10, cdr: st.cdr ?? 0, skillBonus: st.skill ?? 0, bless: st.bless ?? 1,
    mdrMul: mode === 'main' ? 1 - P.mainDr(custom ? custom.equip : sv.equip, curStage) / 100 : 1, even: clsEven(key, ad ? advId : ''), ref: hitRef(key, ad ? advId : ''),
    dmgPct: st.dmgPct || 0, aspd: st.aspd || 0, wingRegen: st.regen || 0, dr: st.dr || 0, wingRegenAcc: 0, wingRegenTicks: 0, wingRegenShown: 0,
    activePet: custom ? (custom.activePet || '') : ((sv && sv.activePet && P.PETS[sv.activePet]) ? sv.activePet : ''), pet: null, petName: custom ? custom.petName || '' : '',
    sl: Object.fromEntries(P.SKILL_IDS[key].map(id => [id, P.skLvOf(lvNow, srcSl, id)])), regen: 0, guard: 0, petShield: false, petGuard: 0,
    pos: a.root.position, facing: 0, state: 'idle', st: 0, dur: 0,
    combo: 0, queued: false, hitDone: false, iframe: 0, blockT: 0, dodgeCd: 0,
    cds: [0, 0, 0, 0, 0], summonCd: 0, potionCd: 0, potionWarnT: 0, buff: 0, dashDir: null, hitSet: null,
  };
}

function makeReviveRing() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.RingGeometry(REVIVE.dist - 0.12, REVIVE.dist + 0.04, 48),
    new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false })
  );
  base.rotation.x = -Math.PI / 2;
  g.add(base);
  const progGeo = new THREE.RingGeometry(REVIVE.dist - 0.32, REVIVE.dist, 48);
  progGeo.setDrawRange(0, 0);
  const prog = new THREE.Mesh(
    progGeo,
    new THREE.MeshBasicMaterial({ color: '#66ff99', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
  );
  prog.rotation.x = -Math.PI / 2;
  prog.position.y = 0.02;
  g.add(prog);
  g.userData = { base, prog, segs: 48 };
  return g;
}

function showDownUI(pl, on) {
  if (!pl) return;
  if (on) {
    if (!pl.helpEl) {
      pl.helpEl = document.createElement('div');
      pl.helpEl.className = 'phelp';
      pl.helpEl.textContent = '🆘 救我！';
      fxLayer.appendChild(pl.helpEl);
    }
    if (!pl.revRing) {
      pl.revRing = makeReviveRing();
      pl.revRing.position.set(pl.pos.x, 0.08, pl.pos.z);
      scene.add(pl.revRing);
    }
  } else {
    if (pl.helpEl) { pl.helpEl.remove(); pl.helpEl = null; }
    disposeReviveRing(pl);
  }
}

function addPeer(profile = {}) {
  const key = profile.cls === 'mage' ? 'mage' : 'knight';
  if (!isModelReady(CLASSES[key].model)) return null;
  let st = profile.stats;
  if (!st) {
    if (profile.hp && profile.atk) {
      st = {
        hp: profile.hp, atk: profile.atk, def: profile.def ?? 8,
        crit: profile.crit ?? 10, cdr: profile.cdr ?? 0, skill: profile.skill ?? 0,
        dmgPct: profile.dmgPct ?? 0, aspd: profile.aspd ?? 0, regen: profile.regen ?? 0, dr: profile.dr ?? 0, bless: profile.bless ?? 1,
      };
    } else {
      st = P.calcStats(P.refProfile(curStage, key, 'base'));
    }
  }
  const lv = Number(profile.lv) || 1;
  const advId = profile.adv && P.ADV[key] && P.ADV[key][profile.adv] ? profile.adv : '';
  const advT = advId ? Math.max(1, Math.min(2, Number(profile.advT) || 1)) : 0;
  const advName = profile.advName || (advT ? P.ADV[key][advId].name[advT - 1] : CLASSES[key].name);
  const custom = {
    lv,
    adv: advId,
    advT,
    advName,
    heroName: P.cleanName(profile.name), name: `Lv.${lv} ${advName}`,
    gender: P.normalizeGender(profile.gender),
    equip: profile.equip || {},
    hairColor: profile.hairColor || P.defaultHairColor(key),
    wingColor: profile.wingColor || 'ice',
    activePet: profile.activePet && P.PETS[profile.activePet] ? profile.activePet : '',
    petName: P.cleanName(profile.petName),
    title: profile.title || '',
    titleText: profile.titleText || P.titleNameById(profile.title) || '',
    auraStyle: profile.auraStyle && P.AURA_STYLES[profile.auraStyle] ? profile.auraStyle : '',
    sl: profile.sl || {},
    skSlots: profile.skSlots || [],
    stats: st,
  };
  const peer = newPlayer(key, false, custom);
  const basePos = player ? player.pos : new THREE.Vector3();
  const idx = players.length;
  const ang = idx * 1.4;
  peer.pos.set(basePos.x + Math.cos(ang) * 2.2, 0, basePos.z + Math.sin(ang) * 2.2);
  const L = Math.hypot(peer.pos.x, peer.pos.z);
  if (L > ARENA - 1) peer.pos.multiplyScalar((ARENA - 1) / L);
  peer.a.play(peer.c.anim.idle);
  players.push(peer);
  return peer;
}

function checkAllDown() {
  if (state !== 'play' || alivePlayers().length > 0) return false;
  let anyDown = false;
  for (const pl of players) {
    if (pl.state === 'down') { pl.state = 'dead'; anyDown = true; }
    if (pl.revRing || pl.helpEl) showDownUI(pl, false);
  }
  if (anyDown) endGame(false);
  return anyDown;
}

function removePeer(pl) {
  if (!pl || isLocal(pl)) return false;
  if (peerPetObj && peerPetObj.owner === pl) { disposePet(peerPetObj); peerPetObj = null; }
  pl.pet = null;
  const idx = players.indexOf(pl);
  if (idx >= 0) players.splice(idx, 1);
  disposePlayer(pl);
  checkAllDown();
  return idx >= 0;
}

function makeCoopBotProfile() {
  const peerCls = sv.cls === 'knight' ? 'mage' : 'knight';
  const botSv = P.refProfile(curStage, peerCls, 'mid');
  botSv.level = sv.level;
  const pts = (sv.level - 1) * P.STAT_PER_LV, main = Math.round(pts * 0.6);
  botSv.stats = { str: peerCls === 'knight' ? main : 0, int: peerCls === 'mage' ? main : 0, vit: pts - main, agi: 0 };
  if (sv.level >= P.ADV_LV[0]) {
    botSv.adv = Object.keys(P.ADV[peerCls])[0];
    botSv.advT = sv.level >= P.ADV_LV[1] ? 2 : 1;
  } else {
    botSv.adv = null; botSv.advT = 0;
  }
  for (const slot of P.SLOTS) {
    const it = sv.equip && sv.equip[slot];
    if (it) botSv.equip[slot] = { slot, set: it.set, rarity: it.rarity, plus: it.plus };
  }
  if (sv.equip && sv.equip.wing) {
    botSv.equip.wing = { slot: 'wing', kind: P.wingKindOf(sv.equip.wing), awakened: !!sv.equip.wing.awakened, affixes: (sv.equip.wing.affixes || []).map(x => ({ k: x.k, v: x.v })) };
  }
  const prof = P.coopProfileStats(botSv);
  prof.name = '';
  return prof;
}

function updateCoopBot(pl, dt) {
  if (!pl || !pl.isBot || pl.botPaused) return;
  const inp = pl.input;
  inp.mx = 0; inp.mz = 0; inp.attack = false; inp.atk = false; inp.block = false;
  if (!isAlivePlayer(pl) || state !== 'play') return;

  // 優先救倒地隊友
  const downed = players.find(o => o !== pl && o.state === 'down');
  if (downed) {
    const dx = downed.pos.x - pl.pos.x, dz = downed.pos.z - pl.pos.z, d = Math.hypot(dx, dz);
    if (d > 0.75) {
      inp.mx = dx / d; inp.mz = dz / d;
    } else {
      inp.block = true;
    }
    return;
  }

  // 遇到預警圈往外跑
  for (const t of teles) {
    if (t.dead || t.friendly) continue;
    const dx = pl.pos.x - t.x, dz = pl.pos.z - t.z, d = Math.hypot(dx, dz) || 0.001;
    const rad = (t.radius || 2.5) + 0.6;
    if (d < rad) {
      inp.mx = dx / d; inp.mz = dz / d;
      if (t.t / (t.dur || 1) > 0.55 && pl.dodgeCd <= 0) inp.dodge = true;
      return;
    }
  }

  // 找最近活著的敵人
  const target = nearestEnemy(99, pl);
  if (!target) return;
  const dx = target.pos.x - pl.pos.x, dz = target.pos.z - pl.pos.z;
  const cdist = Math.hypot(dx, dz) || 1;
  const dist = Math.max(0.4, cdist - (target.radius || 0) * 0.8);
  const isK = pl.key === 'knight';
  const wantMin = isK ? 1.4 : 4.5, wantMax = isK ? 2.6 : 7.5;
  if (dist > wantMax) { inp.mx = dx / cdist; inp.mz = dz / cdist; }
  else if (dist < wantMin) { inp.mx = -dx / cdist; inp.mz = -dz / cdist; }
  else { inp.mx = -dz / cdist * 0.35; inp.mz = dx / cdist * 0.35; }

  inp.attack = dist <= (isK ? 3.2 : 9.5);
  pl.botThinkT = (pl.botThinkT || 0) - dt;
  if (pl.botThinkT <= 0) {
    pl.botThinkT = rand(0.9, 1.6);
    const botAim = (id) => {
      const r = RANGE[id] || 9.5;
      const len = clamp((cdist - 2.5) / Math.max(0.1, r - 2.5) * 90, 15, 90);
      return { dx: (dx / cdist) * len, dy: (dz / cdist) * len, len };
    };
    const hpPct = pl.hp / pl.maxHp;
    if (hpPct < 0.65 && pl.cds[2] <= 0) inp.skill[2] = true;
    else {
      // 依戰鬥欄實際招式決定距離與瞄準（攻擊欄可換招；未學會的大招跳過）
      const BOT_R = { spin: 3.6, nova: 3.6, crush: 3.8, bash: 6.5, flame: 7.5, fire: 9.5, chain: 9.5, vortex: 9.5 };
      const ok = (i) => pl.cds[i] <= 0 && pl.sl[pl.c.skills[i].id] > 0;
      const use = (i) => { const id = pl.c.skills[i].id; inp.skill[i] = AIMED[id] ? botAim(id) : true; };
      let done = false;
      for (const i of [0, 1]) if (!done && ok(i) && dist < (BOT_R[pl.c.skills[i].id] || 4)) { use(i); done = true; }
      if (!done && isK && dist < 7.0 && ok(3)) { use(3); done = true; }
      if (!done && dist < (isK ? 7.5 : 9.5) && ok(4) && (target.boss || target.elite)) use(4);
    }
  }
}

function updateRevive(dt) {
  if (state !== 'play') return;
  if (players.length <= 1) { checkAllDown(); return; }
  if (checkAllDown()) return;
  for (const pl of players) {
    if (pl.state !== 'down') {
      if (pl.revRing || pl.helpEl) showDownUI(pl, false);
      continue;
    }
    showDownUI(pl, true);
    const helper = players.find(o => o !== pl && isAlivePlayer(o) && Math.hypot(o.pos.x - pl.pos.x, o.pos.z - pl.pos.z) <= REVIVE.dist);
    if (helper) {
      pl.reviveT = (pl.reviveT || 0) + dt;
      if (pl.reviveT >= REVIVE.time) {
        if (helper && helper.cStat) helper.cStat.revives++;
        pl.hp = Math.max(1, Math.round(pl.maxHp * REVIVE.hpPct));
        pl.iframe = REVIVE.iframe;
        pl.reviveT = 0;
        backToIdle(pl);
        showDownUI(pl, false);
        ring(pl.pos, '#8dff9c', 3.5, 0.5);
        rise(pl.pos, '#8dff9c', 22, 1.6, 'plus');
        floatText('✨ 救起來了！', pl.pos, 'heal');
        AU.sfx('levelUp');
        banner(isLocal(pl) ? '💚 隊友把你救起來了！' : `💚 救起了 ${pl.name || '隊友'}！`, 1.4, true);
        continue;
      }
    } else {
      pl.reviveT = 0;
    }
    if (pl.revRing) {
      pl.revRing.position.set(pl.pos.x, 0.08, pl.pos.z);
      const frac = clamp((pl.reviveT || 0) / REVIVE.time, 0, 1);
      const { prog, segs } = pl.revRing.userData;
      prog.geometry.setDrawRange(0, Math.round(frac * segs) * 6);
    }
  }
}

// ================= 原創低多邊形寵物夥伴（飛行繞行／地面跑跳跟隨，營地與戰鬥皆顯示） =================
let petObj = null;
let peerPetObj = null;
const PET_SCALE = 2, PET_D = 1.35, PET_CAMP = 2, PET_CAMP_D = 1.35;   // 寵物一律放大 2 倍，跟隨距離拉開一點
// 各寵物技能發射／特效口位置（以 body 區域座標為準，與 3D／程式模型對齊）
const PET_MUZZLE = {
  starling:  { y: 0.04, z: 0.34 },
  emberfox:  { y: 0.46, z: 0.44 },
  gearegg:   { y: 0.02, z: 0.32 },
  cloudpuff: { y: 0.44, z: 0.36 },
  frostpen:  { y: 0.48, z: 0.28 },
  stardrake: { y: 0.11, z: 0.64 },
};
function petMuzzlePos(pt) {
  const mz = PET_MUZZLE[pt.id] || { y: pt.fly ? 0.05 : 0.45, z: 0.34 };
  const s = (pt.body && pt.body.scale.x) || PET_SCALE;
  const ang = pt.body ? pt.body.rotation.y : 0;
  const localY = pt.p3d && pt.p3d.animRoot ? pt.p3d.animRoot.position.y : 0;
  return new THREE.Vector3(
    pt.pos.x + Math.sin(ang) * mz.z * s,
    (pt.body ? pt.body.position.y : 0) + (mz.y + localY) * s,
    pt.pos.z + Math.cos(ang) * mz.z * s
  );
}
function disposePetBodyChildren(body) {
  if (!body) return;
  for (let i = body.children.length - 1; i >= 0; i--) {
    const ch = body.children[i];
    body.remove(ch);
    ch.traverse(o => {
      if (o.isSprite) { o.material.dispose(); return; }
      if (!o.isMesh || o.userData.shared) return;
      if (!o.userData.glb) o.geometry.dispose();
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
    });
  }
}
function makePetModel(petId) {
  const root = new THREE.Group(); root.name = 'pet_' + petId;
  const body = new THREE.Group(); root.add(body);
  const sh = blobShadow(0.68); sh.position.y = 0.02; root.add(sh);
  const p3 = PETS3D.buildPet3d(petId, { addMat });
  if (p3) {
    body.add(p3.animRoot);
    sh.userData.base = sh.scale.x;
    return { root, body, shadow: sh, parts: p3.parts, p3d: p3 };
  }
  const std = (col, em = '#000000', emI = 0, rough = 0.45, metal = 0.08, op = 1) => new THREE.MeshStandardMaterial({
    color: col, emissive: em, emissiveIntensity: emI, roughness: rough, metalness: metal,
    transparent: op < 1, opacity: op,
  });
  const eyeM = std('#1d1830', '#000000', 0, 0.15, 0.1);
  const hiM = std('#ffffff', '#ffffff', 0.6, 0.1, 0);
  const blushM = std('#ff8db8', '#ff6ea6', 0.25, 0.5, 0);
  const addCuteFace = (parent, z, y, sep = 0.09, r = 0.042, withBlush = true) => {
    [-1, 1].forEach(sd => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), eyeM);
      e.position.set(sd * sep, y, z); e.scale.set(0.9, 1.12, 0.7); parent.add(e);
      const h = new THREE.Mesh(new THREE.SphereGeometry(r * 0.38, 8, 6), hiM);
      h.position.set(sd * (sep - r * 0.25), y + r * 0.35, z + r * 0.55); parent.add(h);
      if (withBlush) {
        const bl = new THREE.Mesh(new THREE.SphereGeometry(r * 0.8, 8, 6), blushM);
        bl.position.set(sd * (sep + r * 1.15), y - r * 0.65, z - r * 0.1);
        bl.scale.set(1.2, 0.55, 0.4); parent.add(bl);
      }
    });
  };
  const parts = { leftWing: null, rightWing: null, legs: [], tail: null, haloRing: null, orbs: [], glow: null, shieldRing: null, head: null };

  if (petId === 'starling') {
    // 小星靈：暖金星核小精靈＋頭頂星冠＋半透明仙女小翼＋拖尾星光珠
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), std('#fff4c4', '#ffd24d', 0.48, 0.25, 0.1));
    core.scale.set(1.04, 0.96, 1.0); body.add(core);
    addCuteFace(body, 0.23, 0.02, 0.088, 0.040, true);
    // 頭頂五角小星冠
    const crown = new THREE.Group(); crown.position.set(0, 0.32, 0);
    const goldM = std('#ffe169', '#ffae24', 0.55, 0.2, 0.4);
    crown.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.08), goldM));
    for (let i = 0; i < 5; i++) {
      const a = i * (Math.PI * 2 / 5);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.11, 5), goldM);
      tip.position.set(Math.cos(a) * 0.075, 0.02, Math.sin(a) * 0.075);
      tip.rotation.z = -Math.cos(a) * 0.85; tip.rotation.x = Math.sin(a) * 0.85;
      crown.add(tip);
    }
    body.add(crown);
    // 雙層透明小星翼
    const wingM = std('#dff8ff', '#ffe27a', 0.65, 0.15, 0.1, 0.78);
    [-1, 1].forEach(sd => {
      const w = new THREE.Group(); w.position.set(sd * 0.20, 0.06, -0.10);
      const u = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), wingM);
      u.scale.set(1.35, 0.62, 0.16); u.position.set(sd * 0.17, 0.07, -0.02); u.rotation.z = sd * 0.35; w.add(u);
      const lo = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), wingM);
      lo.scale.set(1.15, 0.52, 0.15); lo.position.set(sd * 0.12, -0.07, -0.02); lo.rotation.z = -sd * 0.3; w.add(lo);
      body.add(w);
      if (sd < 0) parts.leftWing = w; else parts.rightWing = w;
    });
    // 環繞小星珠
    const orbM = std('#fff6a8', '#ffcc33', 0.9, 0.1, 0);
    for (let i = 0; i < 2; i++) {
      const o = new THREE.Mesh(new THREE.OctahedronGeometry(0.055), orbM);
      o.userData.ang = i * Math.PI;
      body.add(o); parts.orbs.push(o);
    }
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW_TEX, color: '#ffe57a', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.55 }));
    gl.scale.setScalar(1.15); body.add(gl); parts.glow = gl;
  } else if (petId === 'emberfox') {
    // 尾火小狐：橘白相間圓耳小靈狐＋蓬鬆漸層火焰大尾
    const furM = std('#ff8238', '#d9480f', 0.10, 0.58, 0.05);
    const creamM = std('#fff2dc', '#ffe2b8', 0.06, 0.62, 0);
    const darkM = std('#4a281d', '#000', 0, 0.55, 0);
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), furM);
    torso.scale.set(0.95, 0.85, 1.32); torso.position.set(0, 0.28, -0.04); body.add(torso);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), creamM);
    belly.scale.set(0.92, 0.72, 1.05); belly.position.set(0, 0.24, 0.04); body.add(belly);
    const head = new THREE.Group(); head.position.set(0, 0.50, 0.18); body.add(head); parts.head = head;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), furM);
    skull.scale.set(1.12, 0.96, 1.02); head.add(skull);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), creamM);
    cheek.scale.set(1.16, 0.65, 0.82); cheek.position.set(0, -0.06, 0.07); head.add(cheek);
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.15, 8), creamM);
    snout.rotation.x = Math.PI / 2; snout.position.set(0, -0.04, 0.22); head.add(snout);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), darkM);
    nose.position.set(0, -0.025, 0.28); head.add(nose);
    addCuteFace(head, 0.19, 0.03, 0.10, 0.038, true);
    [-1, 1].forEach(sd => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 5), furM);
      ear.position.set(sd * 0.14, 0.22, -0.02); ear.rotation.z = -sd * 0.28; ear.rotation.x = 0.12; head.add(ear);
      const inE = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.15, 5), creamM);
      inE.position.set(sd * 0.14, 0.21, 0.02); inE.rotation.z = -sd * 0.28; inE.rotation.x = 0.12; head.add(inE);
    });
    // 4 隻小短腿
    [[-0.12, 0.14], [0.12, 0.14], [-0.12, -0.18], [0.12, -0.18]].forEach(([x, z]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.20, 8), darkM);
      leg.position.set(x, 0.10, z); body.add(leg); parts.legs.push(leg);
    });
    // 蓬鬆火焰漸層大尾巴
    const tail = new THREE.Group(); tail.position.set(0, 0.30, -0.30); body.add(tail); parts.tail = tail;
    const t1 = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), furM);
    t1.scale.set(0.95, 0.95, 1.35); t1.position.set(0, 0.08, -0.12); tail.add(t1);
    const t2 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), std('#ffb336', '#ff8014', 0.45, 0.35, 0));
    t2.scale.set(0.88, 1.05, 1.25); t2.position.set(0, 0.20, -0.24); tail.add(t2);
    const t3 = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.22, 7), std('#fff3a6', '#ffd038', 0.85, 0.2, 0));
    t3.position.set(0, 0.34, -0.30); t3.rotation.x = -0.35; tail.add(t3);
  } else if (petId === 'gearegg') {
    // 機巧小蛋：薄荷銀藍圓蛋小機器人＋LED 微笑雙眼＋旋轉陀螺光環＋天線
    const shellM = std('#eef9f7', '#8cf2e4', 0.14, 0.22, 0.32);
    const mintM = std('#4dd6c4', '#26b8a6', 0.35, 0.22, 0.45);
    const visorM = std('#1a2338', '#10182a', 0.2, 0.12, 0.5);
    const ledM = std('#94fff4', '#40ffea', 1.25, 0.1, 0);
    const egg = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 14), shellM);
    egg.scale.set(0.92, 1.12, 0.92); body.add(egg);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), mintM);
    cap.scale.set(0.94, 1.12, 0.94); cap.position.y = 0.02; body.add(cap);
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.252, 0.14, 16, 1, false, -0.85, 1.7), visorM);
    visor.position.set(0, 0.04, 0.01); body.add(visor);
    [-1, 1].forEach(sd => {
      const led = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.012, 6, 10, Math.PI), ledM);
      led.position.set(sd * 0.08, 0.035, 0.245); body.add(led);
    });
    // 頭頂小天線＋發光珠
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.15, 6), mintM);
    ant.position.set(0, 0.36, 0); body.add(ant);
    const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), ledM);
    antTip.position.set(0, 0.45, 0); body.add(antTip);
    // 腰部旋轉陀螺光環
    const haloRing = new THREE.Group(); haloRing.rotation.x = 0.28; body.add(haloRing); parts.haloRing = haloRing;
    const ringM = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.022, 8, 24), std('#ffe28a', '#f0b840', 0.4, 0.25, 0.65));
    ringM.rotation.x = Math.PI / 2; haloRing.add(ringM);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      const dot = new THREE.Mesh(new THREE.OctahedronGeometry(0.042), ledM);
      dot.position.set(Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36); haloRing.add(dot);
    }
    // 底部懸浮小噴焰
    const jet = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.18, 8), std('#84fff2', '#2ce8d5', 1.0, 0.1, 0, 0.78));
    jet.rotation.x = Math.PI; jet.position.set(0, -0.36, 0); body.add(jet);
    // 護盾就緒光環（戰鬥中就緒時亮起）
    const shieldRing = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.018, 6, 24), addMat('#7cf7ea', 0.85));
    shieldRing.rotation.x = Math.PI / 2; shieldRing.visible = false; body.add(shieldRing); parts.shieldRing = shieldRing;
  } else if (petId === 'cloudpuff') {
    // 雲朵綿羊：雪白棉花雲團身體＋粉嫩垂耳＋金色小彎角＋軟綿四蹄
    const woolM = std('#ffffff', '#ffe6f4', 0.14, 0.82, 0);
    const pinkWoolM = std('#fff0f7', '#ffcce6', 0.14, 0.82, 0);
    const faceM = std('#ffe3d4', '#ffcab0', 0.06, 0.62, 0);
    const hornM = std('#ffd466', '#f0a624', 0.22, 0.3, 0.35);
    const hoofM = std('#c9a28c', '#000', 0, 0.65, 0);
    // 雲團身體（多顆圓球疊出蓬鬆感）
    [[0, 0.34, 0, 0.26, woolM], [-0.14, 0.34, -0.06, 0.18, pinkWoolM], [0.14, 0.34, -0.06, 0.18, pinkWoolM],
      [0, 0.44, -0.05, 0.20, woolM], [0, 0.34, -0.20, 0.19, woolM], [0, 0.32, 0.12, 0.18, woolM]].forEach(([x, y, z, r, m]) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 11, 9), m);
      puff.position.set(x, y, z); body.add(puff);
    });
    const head = new THREE.Group(); head.position.set(0, 0.44, 0.24); body.add(head); parts.head = head;
    head.add(new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), faceM));
    const topPoof = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), woolM);
    topPoof.scale.set(1.15, 0.78, 1.0); topPoof.position.set(0, 0.13, -0.01); head.add(topPoof);
    addCuteFace(head, 0.15, 0.01, 0.075, 0.034, true);
    [-1, 1].forEach(sd => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), pinkWoolM);
      ear.scale.set(1.35, 0.55, 0.55); ear.position.set(sd * 0.18, 0.01, -0.02); ear.rotation.z = -sd * 0.45; head.add(ear);
      const horn = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.022, 6, 10, Math.PI * 1.15), hornM);
      horn.position.set(sd * 0.11, 0.14, 0.01); horn.rotation.y = sd * 0.6; horn.rotation.z = sd * 0.4; head.add(horn);
    });
    [[-0.11, 0.12], [0.11, 0.12], [-0.11, -0.14], [0.11, -0.14]].forEach(([x, z]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.040, 0.18, 8), hoofM);
      leg.position.set(x, 0.09, z); body.add(leg); parts.legs.push(leg);
    });
  } else if (petId === 'frostpen') {
    // 霜晶企鵝：圓滾滾天藍白肚小企鵝＋亮黃圍巾＋冰晶頭飾＋擺動小鰭
    const blueM = std('#5cbcf5', '#2a8ee0', 0.15, 0.38, 0.08);
    const whiteM = std('#f7fcff', '#d6f2ff', 0.08, 0.52, 0);
    const beakM = std('#ff9e36', '#e06c14', 0.15, 0.35, 0);
    const scarfM = std('#ffd43b', '#f0a614', 0.2, 0.55, 0);
    const iceM = std('#c8f4ff', '#68d4ff', 0.85, 0.1, 0.25, 0.9);
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 12), blueM);
    torso.scale.set(0.98, 1.24, 0.92); torso.position.set(0, 0.36, 0); body.add(torso);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), whiteM);
    belly.scale.set(0.92, 1.12, 0.68); belly.position.set(0, 0.33, 0.11); body.add(belly);
    const facePatch = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), whiteM);
    facePatch.scale.set(1.05, 0.78, 0.65); facePatch.position.set(0, 0.55, 0.12); body.add(facePatch);
    addCuteFace(body, 0.22, 0.56, 0.082, 0.036, true);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.12, 6), beakM);
    beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.51, 0.27); body.add(beak);
    // 暖黃色圍巾＋飄帶
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.05, 8, 16), scarfM);
    scarf.rotation.x = Math.PI / 2; scarf.position.set(0, 0.44, 0.01); body.add(scarf);
    const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.18, 0.035), scarfM);
    scarfTail.position.set(0.14, 0.34, 0.14); scarfTail.rotation.z = 0.28; body.add(scarfTail);
    // 頭頂小冰晶
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.075), iceM);
    gem.scale.set(0.8, 1.45, 0.8); gem.position.set(0, 0.76, 0.02); body.add(gem);
    // 左右拍動小鰭
    [-1, 1].forEach(sd => {
      const fin = new THREE.Group(); fin.position.set(sd * 0.24, 0.42, 0);
      const fm = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), blueM);
      fm.scale.set(0.45, 1.45, 0.75); fm.position.set(sd * 0.05, -0.09, 0); fm.rotation.z = sd * 0.32; fin.add(fm);
      body.add(fin);
      if (sd < 0) parts.leftWing = fin; else parts.rightWing = fin;
    });
    // 橘色小腳掌
    [-0.10, 0.10].forEach(x => {
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), beakM);
      foot.scale.set(0.95, 0.42, 1.45); foot.position.set(x, 0.04, 0.07); body.add(foot); parts.legs.push(foot);
    });
  } else {
    // stardrake 星輝幼龍：薰衣紫＋星金小角＋拍翼小龍翼＋星芒尾尖
    const scaleM = std('#a476f5', '#6b36cc', 0.22, 0.34, 0.18);
    const bellyM = std('#fff0c4', '#ffd87a', 0.18, 0.45, 0.08);
    const hornM = std('#ffe078', '#f0a620', 0.42, 0.25, 0.45);
    const wingM = std('#d8b8ff', '#a868ff', 0.55, 0.2, 0.15, 0.84);
    const starM = std('#fff5a8', '#ffd24d', 1.15, 0.1, 0.2);
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), scaleM);
    torso.scale.set(0.92, 0.92, 1.25); body.add(torso);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), bellyM);
    belly.scale.set(0.85, 0.8, 1.1); belly.position.set(0, -0.05, 0.06); body.add(belly);
    const head = new THREE.Group(); head.position.set(0, 0.22, 0.22); body.add(head); parts.head = head;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.20, 12, 10), scaleM);
    skull.scale.set(1.04, 0.94, 1.08); head.add(skull);
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), scaleM);
    snout.scale.set(1.05, 0.72, 1.1); snout.position.set(0, -0.03, 0.17); head.add(snout);
    addCuteFace(head, 0.17, 0.03, 0.088, 0.038, true);
    [-1, 1].forEach(sd => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.16, 6), hornM);
      horn.position.set(sd * 0.11, 0.18, -0.03); horn.rotation.z = -sd * 0.35; horn.rotation.x = -0.22; head.add(horn);
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.13, 5), scaleM);
      ear.position.set(sd * 0.18, 0.08, -0.05); ear.rotation.z = -sd * 1.1; head.add(ear);
    });
    // 小龍翼
    [-1, 1].forEach(sd => {
      const w = new THREE.Group(); w.position.set(sd * 0.17, 0.08, -0.04);
      const mem = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.34, 4), wingM);
      mem.rotation.z = -sd * 1.25; mem.rotation.y = sd * 0.35; mem.scale.set(1.0, 1.0, 0.18);
      mem.position.set(sd * 0.20, 0.10, -0.04); w.add(mem);
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.32, 5), hornM);
      rib.position.set(sd * 0.15, 0.14, -0.02); rib.rotation.z = -sd * 0.95; w.add(rib);
      body.add(w);
      if (sd < 0) parts.leftWing = w; else parts.rightWing = w;
    });
    // 長尾巴＋尾尖星鑽
    const tail = new THREE.Group(); tail.position.set(0, -0.02, -0.24); body.add(tail); parts.tail = tail;
    const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.085, 0.28, 7), scaleM);
    t1.rotation.x = Math.PI / 2 - 0.25; t1.position.set(0, 0.02, -0.12); tail.add(t1);
    const t2 = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.048, 0.24, 7), scaleM);
    t2.rotation.x = Math.PI / 2 - 0.65; t2.position.set(0, 0.11, -0.30); tail.add(t2);
    const stGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.088), starM);
    stGem.position.set(0, 0.21, -0.40); tail.add(stGem);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW_TEX, color: '#d49eff', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.48 }));
    gl.scale.setScalar(1.05); gl.position.set(0, 0.21, -0.40); tail.add(gl); parts.glow = gl;
  }

  sh.userData.base = sh.scale.x;
  return { root, body, shadow: sh, parts, p3d: null };
}
function disposePet(pt) {
  if (!pt) return;
  scene.remove(pt.root);
  pt.root.traverse(o => {
    if (o.isSprite) { o.material.dispose(); return; }
    if (!o.isMesh || o.userData.shared) return;
    if (!o.userData.glb) o.geometry.dispose();
    (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
  });
}
function createPetFor(owner, petId) {
  if (!owner || !petId || !P.PETS[petId]) return null;
  const cfg = P.PETS[petId];
  const m = makePetModel(petId);
  const fly = cfg.move === 'fly';
  const ox = 1.25 * PET_D, oz = 0.25;
  m.root.position.set(owner.pos.x + ox, 0, owner.pos.z + oz);
  m.body.position.y = fly ? 1.48 : 0;
  scene.add(m.root);
  const obj = {
    id: petId, cfg, fly, owner, root: m.root, body: m.body, shadow: m.shadow, parts: m.parts, p3d: m.p3d || null,
    pos: m.root.position, t: 0, ang: 0.35, cd: cfg.id === 'gearegg' ? 1.5 : Math.min(3.5, cfg.cd || 5),
    facing: 0, fetchTarget: null, castT: 0, castDur: 0.55,
  };
  owner.pet = obj;
  if (BETA && owner === player && sv && sv.pass && sv.pass.eq && sv.pass.eq.petAcc) attachPetAccessory(obj, sv.pass.eq.petAcc);
  // 按需下載 3D 寵物：還沒載好先用程式寵物頂著，載好後原地無縫替換
  if (!obj.p3d) {
    PETS3D.preloadPet3d(petId).then(ok => {
      if (!ok || !owner || owner.disposed || owner.pet !== obj) return;
      if (obj !== petObj && obj !== peerPetObj) return;
      const p3 = PETS3D.buildPet3d(petId, { addMat });
      if (!p3) return;
      disposePetBodyChildren(obj.body);
      obj.body.add(p3.animRoot);
      obj.parts = p3.parts;
      obj.p3d = p3;
      p3.update(obj.t, 0.016, 'idle', 0);
      if (BETA && owner === player && sv && sv.pass && sv.pass.eq && sv.pass.eq.petAcc) attachPetAccessory(obj, sv.pass.eq.petAcc);
    });
  }
  return obj;
}
function spawnPet(petId = sv && sv.activePet) {
  disposePet(petObj); petObj = null;
  disposePet(peerPetObj); peerPetObj = null;
  if (player) player.pet = null;
  petObj = createPetFor(player, petId);
  return petObj;
}
function spawnPeerPet(peerPl, petId = peerPl && peerPl.activePet) {
  disposePet(peerPetObj); peerPetObj = null;
  if (peerPl) peerPl.pet = null;
  peerPetObj = createPetFor(peerPl, petId);
  return peerPetObj;
}
function shootPetBolt(pt, target) {
  const owner = pt.owner || player;
  const from = petMuzzlePos(pt);
  const dir = new THREE.Vector3(target.pos.x - from.x, 0, target.pos.z - from.z).normalize();
  const vel = dir.multiplyScalar(16);
  const col = pt.cfg.shotCol || '#ffd478';
  const m = bossShotMesh(col, 0.62); m.rotation.y = Math.atan2(vel.x, vel.z);
  m.position.copy(from);
  scene.add(m);
  projectiles.push({
    m, friendly: true, pet: true, owner, v: vel, target,
    life: 1.3, mult: pt.cfg.atkMul || 0.35, slow: pt.cfg.slow || 0, slowR: pt.cfg.slowR || 0, burn: pt.cfg.burn || 0, color: col, th: col, pierce: 0, hit: new Set(),
  });
  skFx('uFlash', from, { R: 0.6, th: col, dur: 0.2 });
  if (isNetHost()) {
    netEmit('fx', { k: 'petShot', who: owner === player ? 0 : 1, x: +from.x.toFixed(2), y: +from.y.toFixed(2), z: +from.z.toFixed(2), vx: +vel.x.toFixed(2), vz: +vel.z.toFixed(2), col, slowR: pt.cfg.slowR || 0 });
  }
}
function updateOnePet(pt, dt) {
  if (!pt) return;
  const owner = pt.owner || player;
  if (!owner || owner.disposed) return;
  const cfg = pt.cfg, P2 = pt.parts;
  pt.t += dt;
  const near = state === 'petpick' || state === 'camp', ps = near ? PET_CAMP : PET_SCALE;
  if (pt.body.scale.x !== ps) { pt.body.scale.setScalar(ps); if (pt.shadow) pt.shadow.scale.setScalar((pt.shadow.userData.base || 1) * ps * 0.8); }

  // 1. 營地／選寵物預覽／戰鬥中的跟隨與繞行移動
  if (state === 'petpick') {
    // 選寵物畫面：固定展示在主角右側前方，完整露出不遮擋
    const tx = owner.pos.x + 1.38 * PET_CAMP_D, tz = owner.pos.z + 0.25;
    pt.pos.x += (tx - pt.pos.x) * Math.min(1, dt * 10);
    pt.pos.z += (tz - pt.pos.z) * Math.min(1, dt * 10);
    if (pt.fly) {
      pt.body.position.y = pt.p3d ? 1.38 : (1.35 + Math.sin(pt.t * 3.2) * 0.14);
      pt.body.rotation.y = Math.sin(pt.t * 1.4) * 0.35 - 0.18;
    } else {
      const hop = Math.abs(Math.sin(pt.t * 4.5));
      pt.body.position.y = pt.p3d ? 0 : (hop * 0.14);
      pt.body.rotation.y = Math.sin(pt.t * 1.5) * 0.28 - 0.18;
    }
    pt._moving = false;
  } else if (state === 'camp') {
    if (BETA && HW.isActive() && HW.updatePet(pt, dt)) return;
    if (pt.fly) {
      pt.ang += dt * 0.95;
      const r = 1.52 * PET_CAMP_D;
      pt.pos.set(owner.pos.x + Math.cos(pt.ang) * r, 0, owner.pos.z + Math.sin(pt.ang) * r);
      pt.body.position.y = pt.p3d ? 1.48 : (1.50 + Math.sin(pt.t * 3.4) * 0.15);
      pt.body.rotation.y = Math.atan2(-Math.sin(pt.ang), Math.cos(pt.ang));
      pt._moving = true;
    } else {
      // 地面型在營地裡在主角右前方輕鬆蹦跳張望，面向鏡頭方便欣賞
      const sw = Math.sin(pt.t * 0.9) * 0.16;
      const tx = owner.pos.x + 1.34 * PET_CAMP_D + sw, tz = owner.pos.z + 0.42 + Math.cos(pt.t * 0.9) * 0.10;
      pt.pos.x += (tx - pt.pos.x) * Math.min(1, dt * 6);
      pt.pos.z += (tz - pt.pos.z) * Math.min(1, dt * 6);
      const hop = Math.abs(Math.sin(pt.t * 4.8));
      pt.body.position.y = pt.p3d ? 0 : (hop * 0.12);
      pt.body.rotation.y = -0.22 + Math.sin(pt.t * 1.4) * 0.24;
      pt._moving = false;
    }
  } else {
    // 戰鬥／撿寶／結算期間
    let moving = false;
    // 自動撿花目標（尾火小狐／星輝幼龍）
    let fetchPos = null;
    if (cfg.pickup && (state === 'play' || state === 'loot')) {
      let bestD = 10;
      for (const k of pickups) {
        const d = Math.hypot(k.g.position.x - owner.pos.x, k.g.position.z - owner.pos.z);
        if (d < bestD) { bestD = d; fetchPos = k.g.position; }
      }
      if (!fetchPos && state === 'loot') {
        let bestL = 7.5;
        for (const ld of lootDrops) {
          if (ld.collected || !ld.ready) continue;
          const d = Math.hypot(ld.pos.x - owner.pos.x, ld.pos.z - owner.pos.z);
          if (d < bestL) { bestL = d; fetchPos = ld.pos; }
        }
      }
    }
    if (fetchPos) {
      const dx = fetchPos.x - pt.pos.x, dz = fetchPos.z - pt.pos.z, d = Math.hypot(dx, dz) || 0.001;
      const spd = 10.5 * dt;
      pt.pos.x += dx / d * Math.min(d, spd);
      pt.pos.z += dz / d * Math.min(d, spd);
      pt.body.rotation.y = Math.atan2(dx, dz);
      pt.body.position.y = pt.fly ? (pt.p3d ? 1.18 : (1.15 + Math.sin(pt.t * 5) * 0.14)) : (pt.p3d ? 0 : Math.abs(Math.sin(pt.t * 13)) * 0.24);
      moving = true;
    } else if (pt.fly) {
      pt.ang += dt * 1.45;
      const r = 1.38 * PET_D;
      const tx = owner.pos.x + Math.cos(pt.ang) * r, tz = owner.pos.z + Math.sin(pt.ang) * r;
      const dx = tx - pt.pos.x, dz = tz - pt.pos.z;
      pt.pos.x += dx * Math.min(1, dt * 6.5);
      pt.pos.z += dz * Math.min(1, dt * 6.5);
      pt.body.position.y = pt.p3d ? 1.45 : (1.45 + Math.sin(pt.t * 3.6) * 0.16);
      pt.body.rotation.y = Math.atan2(-Math.sin(pt.ang), Math.cos(pt.ang));
      moving = true;
    } else {
      // 地面型：跟在主人斜後方小跑跳
      const sideAng = owner.facing - Math.PI * 0.65;
      const tx = owner.pos.x + Math.sin(sideAng) * 1.35 * PET_D, tz = owner.pos.z + Math.cos(sideAng) * 1.35 * PET_D;
      const dx = tx - pt.pos.x, dz = tz - pt.pos.z, d = Math.hypot(dx, dz);
      if (d > 0.28) {
        const spd = Math.max(owner.c.speed * 1.18, d * 4.2) * dt;
        pt.pos.x += dx / d * Math.min(d, spd);
        pt.pos.z += dz / d * Math.min(d, spd);
        pt.body.rotation.y = Math.atan2(dx, dz);
        pt.body.position.y = pt.p3d ? 0 : (Math.abs(Math.sin(pt.t * 11)) * 0.22);
        moving = true;
      } else {
        pt.body.position.y = pt.p3d ? 0 : (Math.abs(Math.sin(pt.t * 4.2)) * 0.07);
        pt.body.rotation.y = owner.facing;
      }
    }
    // 2. 寵物戰鬥主動能力（單人／合作皆運作；連線模式由房主端統一模擬房主與隊友的寵物，並同步特效至隊友端）
    if (state === 'play' && !isNetGuest() && isAlivePlayer(owner)) {
      const who = owner === player ? 0 : 1;
      if (cfg.id === 'starling') {
        pt.cd -= dt;
        if (pt.cd <= 0 && owner.hp < owner.maxHp) {
          pt.cd = cfg.cd;
          pt.castT = pt.castDur || 0.55;
          const gain = Math.max(1, Math.round(owner.maxHp * cfg.healPct));
          owner.hp = Math.min(owner.maxHp, owner.hp + gain);
          floatText('✨+' + gain, owner.pos, 'heal');
          ring(owner.pos, '#ffe078', 2.0, 0.38);
          burst(petMuzzlePos(pt), '#ffe88a', 8, 3, 1.0);
          if (isNetHost()) netEmit('fx', { k: 'petHeal', who, amt: gain });
        }
      } else if (cfg.id === 'gearegg') {
        if (!owner.petShield) {
          pt.cd -= dt;
          if (pt.cd <= 0) {
            owner.petShield = true;
            pt.castT = pt.castDur || 0.55;
            ring(owner.pos, '#64e8d8', 1.8, 0.35);
            burst(petMuzzlePos(pt), '#84fff2', 7, 2.8, 0.9);
            if (isNetHost()) netEmit('fx', { k: 'petShield', who, on: true });
          }
        }
      } else if (cfg.id === 'cloudpuff') {
        pt.cd -= dt;
        if (pt.cd <= 0) {
          pt.cd = cfg.cd;
          pt.castT = pt.castDur || 0.55;
          owner.petGuard = cfg.guardDur;
          ring(owner.pos, '#ffd6ec', 2.3, 0.45);
          burst(petMuzzlePos(pt), '#ffd6ec', 7, 2.8, 0.95);
          burst(new THREE.Vector3(owner.pos.x, 1.0, owner.pos.z), '#ffffff', 10, 3.2, 1.1);
          if (isNetHost()) netEmit('fx', { k: 'petGuard', who });
        }
      } else if (cfg.atkMul) {
        pt.cd -= dt;
        if (pt.cd <= 0) {
          const t = nearestEnemyFrom(pt.pos, 11.8);
          if (t) {
            pt.cd = cfg.cd;
            pt.castT = pt.castDur || 0.55;
            pt.body.rotation.y = Math.atan2(t.pos.x - pt.pos.x, t.pos.z - pt.pos.z);
            shootPetBolt(pt, t);
          }
        }
      }
    }
    if (P2.shieldRing) {
      P2.shieldRing.visible = state === 'play' && isAlivePlayer(owner) && !!owner.petShield;
      if (P2.shieldRing.visible) P2.shieldRing.rotation.z = pt.t * 2.5;
    }
    // 移動擺動腿部速度
    pt._moving = moving;
  }

  // 3. 3D 寵物骨架節點動作（待機／移動／施法）或程式寵物局部動畫
  if (pt.p3d) {
    let mode = pt._moving ? 'move' : 'idle';
    let castPhase = 0;
    if (pt.castT > 0) {
      const dur = pt.castDur || 0.55;
      castPhase = 1 - pt.castT / dur;
      pt.castT = Math.max(0, pt.castT - dt);
      mode = 'cast';
    }
    pt.p3d.update(pt.t, dt, mode, castPhase);
    return;
  }
  const flap = Math.sin(pt.t * (pt.fly ? 12 : 7.5));
  if (P2.leftWing && P2.rightWing) {
    if (pt.id === 'frostpen') {
      P2.leftWing.rotation.z = 0.25 + flap * 0.28;
      P2.rightWing.rotation.z = -(0.25 + flap * 0.28);
    } else {
      P2.leftWing.rotation.y = -0.35 - flap * 0.55;
      P2.rightWing.rotation.y = 0.35 + flap * 0.55;
    }
  }
  if (P2.legs.length) {
    const amp = pt._moving || state === 'camp' ? 0.55 : 0.16;
    const freq = pt._moving ? 14 : 6;
    P2.legs.forEach((leg, i) => { leg.rotation.x = Math.sin(pt.t * freq + (i % 2 ? Math.PI : 0)) * amp; });
  }
  if (P2.tail) {
    P2.tail.rotation.y = Math.sin(pt.t * 6.5) * 0.35;
    P2.tail.rotation.x = Math.sin(pt.t * 3.5) * 0.12;
  }
  if (P2.haloRing) { P2.haloRing.rotation.y = pt.t * 2.4; }
  if (P2.orbs.length) {
    P2.orbs.forEach((o, i) => {
      const a = o.userData.ang + pt.t * 2.8;
      o.position.set(Math.cos(a) * 0.42, Math.sin(pt.t * 4 + i * 2) * 0.12, Math.sin(a) * 0.42);
      o.rotation.y = pt.t * 3;
    });
  }
  if (P2.glow) { P2.glow.material.opacity = 0.42 + 0.18 * Math.sin(pt.t * 4); }
}
function updatePet(dt) {
  if (petObj) updateOnePet(petObj, dt);
  if (peerPetObj) updateOnePet(peerPetObj, dt);
}

// ================= 第 3 章結束（第 72 關首通）夥伴召喚 =================
function disposeAlly(al) {
  if (!al) return;
  if (al.a.isNewHero) NewHero.disposeArmorFx(al.a.model);
  scene.remove(al.a.root); al.a.mixer.stopAllAction(); al.a.mixer.uncacheRoot(al.a.model);
  al.a.root.traverse(o => {
    if (o.isSprite) { o.material.dispose(); return; }
    if (!o.isMesh || o.userData.shared) return;
    if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose();
    if (!o.isSkinnedMesh && !o.userData.glb && o.geometry !== FEATHER && o.geometry !== CREST) o.geometry.dispose();
    (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
  });
}
function dismissAlly(withFx = true) {
  if (!ally) return;
  if (withFx) {
    const pos = ally.pos.clone();
    flash(pos.clone().setY(1), ally.col, 1.8, 0.35);
    ring(pos, ally.col, 2.6, 0.4);
    burst(pos.clone().setY(0.8), ally.col, 18, 5, 1.3);
  }
  disposeAlly(ally); ally = null;
}
function nearestEnemyFrom(pos, maxD = 99) {
  let best = null, bd = maxD;
  for (const e of enemies) {
    if (!e.alive || e.state === 'spawn' || e.hidden) continue;
    const d = Math.hypot(e.pos.x - pos.x, e.pos.z - pos.z);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
function damageEnemyByAlly(e, al, mult, opts = {}) {
  if (isNetGuest()) return;
  if (!e.alive || e.state === 'spawn' || e.hidden || e.invuln) return;
  if (e.shieldT > 0) mult *= 0.5;
  if (BETA && e.dmgScale) mult *= e.dmgScale;
  const { d, crit } = calcDmg(al.atk, mult, e.def, al.crit);
  e.hp -= d;
  floatText(d, e.pos, crit ? 'crit' : 'info');
  burst(new THREE.Vector3(e.pos.x, 1, e.pos.z), opts.color || '#9fe8ff', crit ? 10 : 5, 4);
  if (e.actor) e.actor.flash(); else { e.flashT = 0.1; e.mats.forEach(m => m.emissive && m.emissive.set('#ffffff')); }
  if (!e.boss && opts.kb !== 0 && (e.state === 'chase' || e.state === 'stunned')) {
    const dx = e.pos.x - al.pos.x, dz = e.pos.z - al.pos.z, L = Math.hypot(dx, dz) || 1;
    const kb = (opts.kb ?? 0.3) * (e.elite ? 0.3 : 1); e.pos.x += dx / L * kb; e.pos.z += dz / L * kb;
  }
  if (BETA && e.hp > 0) SP.onEnemyDamaged(e, d, {}, player);
  if (e.hp <= 0) killEnemy(e);
}
function shootAllyBolt(al, target) {
  const f = new THREE.Vector3(Math.sin(al.facing), 0, Math.cos(al.facing));
  const th = HERO_COL.bolt, m = bossShotMesh(th, 0.95); m.rotation.y = al.facing;
  m.position.set(al.pos.x + f.x * 0.8, 1.3, al.pos.z + f.z * 0.8);
  scene.add(m);
  projectiles.push({ m, th, friendly: true, ally: al, v: f.multiplyScalar(17), target, life: 1.2, mult: 1, color: '#9fe8ff', pierce: 0, hit: new Set() });
}
function castSummon() {
  if (BETA && SP.isAttackLocked()) return false;
  if (!player || state !== 'play' || !isAlivePlayer(player)) return false;
  if (coopMode) { toast('合作中不能召喚夥伴'); return false; }
  if (!sv || !P.canSummon(sv) || player.summonCd > 0 || ally) return false;
  const st = P.summonStats(sv, curStage), c = CLASSES[st.cls];
  if (!isModelReady(c.model)) return false;
  player.summonCd = SUMMON_CD; AU.sfx('cast_summon');
  const ang = player.facing + Math.PI * 0.35;
  const pos = new THREE.Vector3(player.pos.x + Math.sin(ang) * 1.9, 0, player.pos.z + Math.cos(ang) * 1.9);
  const L = Math.hypot(pos.x, pos.z); if (L > curArena - 1) pos.multiplyScalar((curArena - 1) / L);
  const col = st.cls === 'knight' ? '#ffd04d' : '#7fd4ff';
  const a = new Actor(assets[c.model], 1.0, st.cls);
  applyGear(a, st.cls, st.equip);
  a.root.add(blobShadow(1.5));
  const aura = makeAura(col, 1); a.root.add(aura);
  a.root.position.copy(pos);
  a.root.rotation.y = player.facing;
  a.play(c.anim.idle);
  scene.add(a.root);
  magicCircle(pos, col, 2.2, 1.0);
  pillar(pos, col, { r: 1.0, h: 8, life: 0.85 });
  flash(pos.clone().setY(1), col, 2.2, 0.35);
  burst(pos.clone().setY(0.8), col, 24, 6, 1.4);
  lightFlash(pos, col, 35, 0.4);
  banner(`召喚夥伴！${c.name} Lv.${st.level}`, 1.2);
  ally = {
    a, c, key: st.cls, level: st.level, atk: Math.round(st.atk * SUMMON_ATK), crit: st.crit,
    pos: a.root.position, facing: player.facing, life: SUMMON_DUR, maxLife: SUMMON_DUR,
    state: 'intro', st: 0, dur: 0.2, combo: 0, mult: 1, hitDone: false,
    supportDone: false, atkCd: 0, aura, col, fading: false, target: null,
  };
  return true;
}
function updateAlly(dt) {
  if (!ally) return;
  if (!player || !isAlivePlayer(player) || (state !== 'play' && state !== 'loot')) { dismissAlly(false); return; }
  ally.life -= dt; ally.st += dt; ally.atkCd = Math.max(0, ally.atkCd - dt);
  if (ally.life <= 0.5) {
    if (!ally.fading) {
      ally.fading = true;
      magicCircle(ally.pos, ally.col, 1.6, 0.55);
      pillar(ally.pos, ally.col, { r: 0.8, h: 6, life: 0.55 });
    }
    ally.a.root.scale.setScalar(Math.max(0.01, ally.life / 0.5));
    if (Math.random() < 18 * dt) burst(new THREE.Vector3(ally.pos.x + rand(-0.4, 0.4), rand(0.4, 1.4), ally.pos.z + rand(-0.4, 0.4)), ally.col, 1, 1.5, 1.1, -3);
    ally.a.update(dt); updateGlow(ally.a, dt); updateAura(ally, dt);
    if (ally.life <= 0) dismissAlly(true);
    return;
  }
  // 召喚法師：補完血後，在場期間每秒再回主角 2% 生命
  if (ally.key === 'mage' && ally.supportDone && player.hp < player.maxHp) {
    ally.regAcc = (ally.regAcc || 0) + dt;
    if (ally.regAcc >= 1) { ally.regAcc -= 1; heal(Math.round(player.maxHp * SUMMON_REGEN)); rise(player.pos, '#8dff9c', 5, 0.9, 'plus'); }
  }
  switch (ally.state) {
    case 'intro':
      if (ally.st >= ally.dur) {
        ally.state = 'support'; ally.st = 0; ally.hitDone = false;
        if (ally.key === 'knight') {
          ally.dur = ally.a.play('Cheer', { loop: false, speed: 1.8 });
          magicCircle(ally.pos, '#ffd04d', 2.0, ally.dur, ally.pos);
          spiral(ally.pos, '#ffe066', ally.dur, 1.2, 3);
        } else {
          ally.a.play('Spellcasting', { loop: true, speed: 1.5 }); ally.dur = 0.65;
          magicCircle(ally.pos, '#8dff9c', 1.8, 0.75, ally.pos);
          spiral(player.pos, '#8dff9c', 1.0, 1.4, 3.5);
        }
      }
      break;
    case 'support':
      if (!ally.hitDone && ally.st >= ally.dur * 0.45) {
        ally.hitDone = true; ally.supportDone = true;
        if (ally.key === 'knight') {
          const mul = +(1.20 + Math.min(0.10, (ally.level - 1) * 0.007)).toFixed(2);
          player.buff = Math.max(player.buff, SUMMON_DUR);
          player.buffMul = Math.max(player.buffMul || 1.2, mul);
          floatText(`戰吼！攻擊 +${Math.round((mul - 1) * 100)}%`, player.pos, 'info');
          pillar(player.pos, '#ffd04d', { r: 1.1, h: 8, life: 0.8 });
          ring(player.pos, '#ffd04d', 4.5, 0.5); rise(player.pos, '#ffe066', 16, 1.6);
        } else {
          const pct = Math.min(0.45, 0.35 + (ally.level - 1) * 0.007);
          heal(Math.round(player.maxHp * pct));
          pillar(player.pos, '#8dff9c', { r: 0.9, h: 6, life: 0.7 });
          ring(player.pos, '#8dff9c', 2.8, 0.45); rise(player.pos, '#8dff9c', 16, 1.4, 'plus');
        }
      }
      if (ally.st >= ally.dur) { ally.state = 'idle'; ally.st = 0; ally.a.play(ally.c.anim.idle); }
      break;
    case 'idle': case 'run': {
      const t = nearestEnemyFrom(ally.pos, 99);
      if (!t) {
        const dp = Math.hypot(player.pos.x - ally.pos.x, player.pos.z - ally.pos.z);
        if (dp > 3.5) {
          ally.facing = Math.atan2(player.pos.x - ally.pos.x, player.pos.z - ally.pos.z);
          ally.pos.x += (player.pos.x - ally.pos.x) / dp * ally.c.speed * dt;
          ally.pos.z += (player.pos.z - ally.pos.z) / dp * ally.c.speed * dt;
          if (ally.state !== 'run') { ally.state = 'run'; ally.a.play(ally.c.anim.run); }
        } else if (ally.state !== 'idle') { ally.state = 'idle'; ally.a.play(ally.c.anim.idle); }
        break;
      }
      const dx = t.pos.x - ally.pos.x, dz = t.pos.z - ally.pos.z, d = Math.hypot(dx, dz) || 0.001;
      ally.facing = Math.atan2(dx, dz);
      if (ally.key === 'knight') {
        if (d <= 2.3 + t.radius && ally.atkCd <= 0) {
          ally.state = 'attack'; ally.st = 0; ally.hitDone = false;
          ally.dur = ally.a.play(ally.c.anim.combo[ally.combo % 3], { loop: false, speed: 1.85, fade: 0.06 });
          ally.mult = [1, 1.1, 1.35][ally.combo % 3];
        } else if (d > 1.9 + t.radius) {
          ally.pos.x += dx / d * ally.c.speed * 1.05 * dt;
          ally.pos.z += dz / d * ally.c.speed * 1.05 * dt;
          if (ally.state !== 'run') { ally.state = 'run'; ally.a.play(ally.c.anim.run); }
        } else if (ally.state !== 'idle') { ally.state = 'idle'; ally.a.play(ally.c.anim.idle); }
      } else {
        if (d <= 12.5 && ally.atkCd <= 0) {
          ally.state = 'attack'; ally.st = 0; ally.hitDone = false; ally.target = t;
          ally.dur = ally.a.play('Spellcast_Shoot', { loop: false, speed: 1.9, fade: 0.06 });
        } else if (d > 9.5) {
          ally.pos.x += dx / d * ally.c.speed * dt;
          ally.pos.z += dz / d * ally.c.speed * dt;
          if (ally.state !== 'run') { ally.state = 'run'; ally.a.play(ally.c.anim.run); }
        } else if (d < 4.5) {
          ally.pos.x -= dx / d * ally.c.speed * 0.85 * dt;
          ally.pos.z -= dz / d * ally.c.speed * 0.85 * dt;
          if (ally.state !== 'run') { ally.state = 'run'; ally.a.play(ally.c.anim.run); }
        } else if (ally.state !== 'idle') { ally.state = 'idle'; ally.a.play(ally.c.anim.idle); }
      }
      break;
    }
    case 'attack':
      if (!ally.hitDone && ally.st >= ally.dur * 0.38) {
        ally.hitDone = true;
        if (ally.key === 'knight') {
          const third = ally.combo % 3 === 2;
          const f = new THREE.Vector3(Math.sin(ally.facing), 0, Math.cos(ally.facing));
          skFx('aSlash', ally.pos, { R: third ? 3.4 : 2.9, rot: ally.facing, arc: Math.PI * 0.6, combo: ally.combo % 3, th: third ? HERO_COL.third : HERO_COL.knight, follow: ally.pos });
          for (const e of enemies) {
            if (!e.alive || e.state === 'spawn') continue;
            const dx = e.pos.x - ally.pos.x, dz = e.pos.z - ally.pos.z, dd = Math.hypot(dx, dz);
            const front = (dx * f.x + dz * f.z) / (dd || 1) > Math.cos(Math.PI / 4);
            if (dd < (third ? 3.1 : 2.7) + e.radius && (front || dd < e.radius + 0.6)) damageEnemyByAlly(e, ally, ally.mult);
            if (!ally) return;   // 打倒最後一隻、關卡結束時夥伴會被收走
          }
          ally.combo = (ally.combo + 1) % 3;
        } else {
          const target = (ally.target && ally.target.alive) ? ally.target : nearestEnemyFrom(ally.pos, 15);
          shootAllyBolt(ally, target);
        }
      }
      if (ally.st >= ally.dur * 0.9) {
        ally.state = 'idle'; ally.st = 0; ally.atkCd = ally.key === 'knight' ? 0.12 : 0.25;
        ally.a.play(ally.c.anim.idle);
      }
      break;
  }
  const L = Math.hypot(ally.pos.x, ally.pos.z);
  if (L > curArena) { ally.pos.x *= curArena / L; ally.pos.z *= curArena / L; }
  const cur = ally.a.root.rotation.y; let diff = ally.facing - cur;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  ally.a.root.rotation.y = cur + diff * Math.min(1, dt * 16);
  ally.a.update(dt); updateGlow(ally.a, dt); updateAura(ally, dt);
}

let stageScale = { hp: 1, atk: 1, def: 1 }, curStage = 1, curWaves = [];
const KAY_ANIM = {
  skel: { run: 'Running_C', walk: 'Walking_D_Skeletons', idle: 'Idle_Combat', spawn: 'Spawn_Ground', spawnBig: 'Spawn_Ground_Skeletons', death: 'Death_A', deathBig: 'Death_C_Skeletons', swing: 'Unarmed_Melee_Attack_Punch_A', swingArmed: '1H_Melee_Attack_Chop', slam: '1H_Melee_Attack_Jump_Chop', shot: '1H_Ranged_Shoot', cast: 'Spellcast_Shoot', summon: 'Spellcast_Summon', charge: 'Running_B' },
  hero: { run: 'Running_A', walk: 'Walking_A', idle: 'Idle', spawn: 'Jump_Land', spawnBig: 'Jump_Land', death: 'Death_A', deathBig: 'Death_B', swing: '1H_Melee_Attack_Slice_Diagonal', swingArmed: '2H_Melee_Attack_Chop', slam: '2H_Melee_Attack_Spin', shot: 'Spellcast_Shoot', cast: 'Spellcast_Long', summon: 'Spellcast_Raise', charge: 'Running_B' },
};
function eAnim(e, k, o) { if (!e.actor) return; const t = e.anims; const name = t[k + (e.big ? 'Big' : '')] || t[k]; if (k === 'swing' && (e.big || e.d.blade || e.d.show)) return e.actor.play(t.swingArmed, o); return e.actor.play(name, o); }
// 全破後 Boss 挑戰：最終 Boss 依星級變大、換顏色、多新招
const DRAGON_STAR = [null,
  { name: '赤金三頭龍', size: 1.12, flame: 'fire', extra: ['quake'], moves: '貫穿火焰炮、流星追擊、俯衝，大絕招「滿天流星雨」' },
  { name: '蒼焰三頭龍', size: 1.25, flame: 'blue', extra: ['quake', 'tail'], moves: '三道龍捲風、落雷、疾風連衝，大絕招「蒼焰龍捲陣」' },
  { name: '暗黑三頭龍', size: 1.4, flame: 'dark', extra: ['quake', 'tail', 'meteorRain'], moves: '熔岩裂縫、三頭貫穿炮、瞬移重踩，大絕招「熔岩大地」「三頭末日」' },
];
function recolorDragon(model, star) {
  if (model.userData && model.userData.boss3d) {
    // 3D 模型：保留貼圖細節；★1 赤金維持全體暖金微偏，★2 蒼焰／★3 暗黑只轉紅橘鱗片翅膀角、奶黃肚子保原色
    const cfg = star === 1 ? [-0.03, 1.15, 1.1, '#ffb03a', 0.1, false] : star === 2 ? [0.33, 1.0, 1.0, '#4ad4ff', 0.12, true] : [0.17, 0.75, 0.5, '#a84aff', 0.15, true];
    BOSS3D.hueShiftModel(model, cfg[0], cfg[1], cfg[2], cfg[5]);
    model.traverse(o => {
      if (!o.isMesh || !o.material) return;
      if (o.material.blending === THREE.AdditiveBlending) { o.material = o.material.clone(); o.material.color.set(cfg[3]); return; }
      if (o.material.emissive && !o.material.emissiveMap) { o.material.emissive.set(cfg[3]); o.material.emissiveIntensity = cfg[4]; }
    });
    return;
  }
  const hsl = {};
  model.traverse(o => {
    if (!o.isMesh || !o.material || !o.material.color) return;
    const m = o.material; m.color.getHSL(hsl);
    if (hsl.s < 0.15 || hsl.l > 0.92 || hsl.l < 0.08) return;   // 眼白、眼珠、牙齒不動
    const warm = hsl.h < 0.1 || hsl.h > 0.9, yel = hsl.h >= 0.1 && hsl.h < 0.2;
    if (star === 1) { if (warm) m.color.setHSL(0.045, Math.min(1, hsl.s * 1.05), Math.min(0.6, hsl.l * 1.05)); else if (yel) m.color.setHSL(0.13, 0.95, Math.min(0.7, hsl.l * 1.1)); }
    else if (star === 2) { if (warm) m.color.setHSL(hsl.h > 0.9 ? 0.64 : 0.58, hsl.s * 0.85, hsl.l * 0.95); else if (yel) m.color.setHSL(0.52, 0.6, Math.min(0.82, hsl.l * 1.15)); }
    else { if (warm) m.color.setHSL(0.74, 0.25, hsl.l * 0.3); else if (yel && m.emissive) { m.color.setHSL(0.78, 0.45, 0.35); m.emissive.set('#8a2aff'); m.emissiveIntensity = 0.45; } }
  });
}
const FLAME = { fire: ['#ff3a0a', '#ffa030', ['#fff0a0', '#ffb04d', '#ff6a2a', '#ff3a1a']], blue: ['#1a5aff', '#8fe0ff', ['#e8fbff', '#9fe8ff', '#4fa8ff', '#2a6aff']], dark: ['#7a1aff', '#ff4ad0', ['#ffd0ff', '#ff6ae0', '#b04aff', '#6a1aff']] };
const DRAGON_HP = [0, 1, 1.22, 0.82];    // 最終龍各星級血量係數（實際 ×1.2／×1.83／×1.64）
const BOSS_SIZE = 2.4, BOSS_RAD = 1.25;   // 碰撞半徑 1.6→1.25（2026-12-19 Boss 外觀縮小後配合）
const BOSS_H = 5.4;   // 2026-12-19 使用者：Boss 約主角（高 2.7）的 2 倍；最終星龍（dragon，第 120 關與星級挑戰）不縮   // Boss 外觀放大 2.4 倍才有魄力；碰撞半徑只放大 1.6 倍，攻擊範圍不會跟著暴增
// 2026-12-31 使用者：每章最終 Boss（第 24／48／72／96／120 關）體型 1.5 倍；碰撞半徑只放大 1.25 倍，招式範圍不變
const CH_BOSS_BIG = { grassKing: 1.5, queenTree: 1.5, hourglassLord: 1.5, frostColossus: 1.5, dragon: 1.5 }, CH_BOSS_RAD = 1.25;
function kayRef() { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.75, 0.8)); m.position.y = 0.875; g.add(m); return g; }   // 骨架角色的身高參考（Q 版 3D 模型較壯，取原身高 7 成）
function spawnEnemy(type, pos, elite = false, bossBig = false) {
  const d = ENEMY[type], sc = stageScale, eh = elite ? 6 : 1, hpBump = bossBig ? 1 : DIFF_BUMP;
  const e = { type, d, elite, boss: false, big: !!d.big || elite, hp: Math.round(d.hp * sc.hp * eh * hpBump), maxHp: Math.round(d.hp * sc.hp * eh * hpBump), atk: Math.round(d.atk * sc.atk * DIFF_BUMP * (bossBig ? 1 : mode === 'main' ? BOSS_MOB[curStage] || 1 : mode === 'challenge' && curStage === P.STAGES && chalStar > 1 ? 0.55 : 1) * (elite ? 1.25 * (P.chapterOf(curStage) === 1 ? ROOKIE_ELITE_ATK : 1) : 1)), def: Math.round(d.def * sc.def), speed: d.speed, radius: d.radius * (elite ? 1.3 : 1) * (bossBig ? (type === 'dragon' ? 1.6 : BOSS_RAD) : 1),
    moves: elite ? [...new Set([...d.moves.filter(m => m !== 'summonOnly'), 'slam', 'charge'])] : d.moves,   // 菁英多會重擊、衝撞
    state: 'spawn', st: 0, cd: rand(0.5, 1.5), stun: 0, slow: 0, alive: true, tele: null, sq: 0, lean: 0, lift: 0 };
  const size = (d.scale || 1) * (elite ? 1.35 : 1) * (bossBig ? BOSS_SIZE : 1);
  const bigK = (bossBig && !(type === 'dragon' && mode === 'challenge') && CH_BOSS_BIG[type]) || 1;   // 星級挑戰的星龍本來就更大，不再放大
  if (bigK > 1) e.radius *= CH_BOSS_RAD;
  const kay3d = !d.build && BOSS3D.boss3dReady(type);   // 骷髏將軍／骷髏法師／暗影騎士長：有上色好的 3D 模型就不用骨架角色
  if (d.build || kay3d) {
    const dStar = bossBig && type === 'dragon' && mode === 'challenge' ? DRAGON_STAR[chalStar] : null;
    let model = d.build ? BUILD[d.build]() : kayRef(); model.scale.multiplyScalar(size * (dStar ? dStar.size : 1) * (bigK > 1 && type === 'dragon' ? bigK : 1));
    const m3 = BOSS3D.buildBoss3d(type, model) || (d.build ? BOSS3D.buildBoss3d(d.build, model) : null);
    if (m3) { model = m3; e.m3d = m3; }   // 有上色好的 3D Boss 就換外觀（含三頭炎龍與星級挑戰龍）
    if (dStar) { recolorDragon(model, chalStar); e.star = chalStar; e.flame = dStar.flame; e.dispName = dStar.name; e.moves = BM.sets[bmKey(e)] || [...d.moves, ...dStar.extra]; e.radius *= dStar.size; }
    e.body = new THREE.Group(); e.body.add(model);
    e.root = new THREE.Group(); e.root.add(e.body);
    e.mats = []; model.traverse(o => o.isMesh && o.material.emissive && e.mats.push(o.material));
    if (elite) e.mats.forEach(m => m.color.lerp(new THREE.Color('#ff7a6a'), 0.35));
    e.root.updateMatrixWorld(true);
    let box = new THREE.Box3().setFromObject(model);
    if (bossBig && type !== 'dragon' && box.max.y - box.min.y > 0.1) { const k = BOSS_H * bigK / (box.max.y - box.min.y); model.scale.multiplyScalar(k); model.position.y *= k; e.root.updateMatrixWorld(true); box = new THREE.Box3().setFromObject(model); e.shrink = k; }
    e.height = box.max.y + 0.45; e.fly = !!d.fly;
    e.root.add(blobShadow(Math.max(1.4, d.radius * 1.9 * (elite ? 1.3 : 1) * (bossBig ? BOSS_SIZE * 0.8 * Math.min(1, e.shrink || 1) : 1))));
    e.root.scale.setScalar(0.01);
  } else {
    const kSize = bossBig ? BOSS_H / 2.5 : size;   // 骨架 Boss（3D 還沒下載好時）也縮到主角 2 倍
    e.actor = new Actor(assets[d.kay], 1.05 * kSize); e.anims = KAY_ANIM[/Skeleton/.test(d.kay) ? 'skel' : 'hero'];
    e.root = e.actor.root; e.mats = e.actor.mats; e.height = 2.5 * kSize + (e.big ? 0.2 : 0);
    if (d.show) e.actor.show(d.show);
    if (d.tint) e.mats.forEach(m => { m.color && m.color.lerp(new THREE.Color(d.tint[0]), d.tint[1]); if (d.tint[2] && m.emissive) { m.emissive.set(d.tint[2]); m.emissiveIntensity = 0.3; } });
    if (elite) e.mats.forEach(m => m.color && m.color.lerp(new THREE.Color('#ff9a7a'), 0.35));
    if (d.blade || elite) { const hand = e.actor.model.getObjectByName('handslot.r'); if (hand && !d.show) hand.add(bladeClone()); }
    e.root.add(blobShadow(1.5 * kSize));
    eAnim(e, 'spawn', { loop: false });
  }
  keepEm(e.mats);
  if (d.ambush) e.disguise = true;
  if (d.build) {
    const md = e.body.children[0];
    ['headL', 'headR', 'headM', 'mouthL', 'mouthR', 'mouthM'].forEach(n => { const o = md.getObjectByName(n); if (o) e[n] = o; });
    if (!e.headL) e.headL = md.getObjectByName('head_l') || null;
    if (!e.headR) e.headR = md.getObjectByName('head_r') || null;
    if (!e.headM) e.headM = md.getObjectByName('head_c') || null;
  }
  if (bossBig) e.mats.forEach(m => { if (m.transparent && m.opacity >= 0.7) { m.stencilWrite = true; m.stencilRef = 0; m.stencilFunc = THREE.AlwaysStencilFunc; m.stencilFail = THREE.KeepStencilOp; m.stencilZFail = THREE.KeepStencilOp; m.stencilZPass = THREE.ReplaceStencilOp; } });
  e.pos = e.root.position; e.pos.copy(pos);
  scene.add(e.root);
  e.bar = document.createElement('div');
  e.bar.className = 'ebar'; e.bar.innerHTML = '<div><i></i></div>';
  if (elite) { e.bar.className = 'ebar elite'; e.bar.innerHTML = `<b>★ 精英・${d.name}</b><div><i></i></div>`; }
  fxLayer.appendChild(e.bar);
  enemies.push(e);
  if (isNetHost() && !net.inRemoteFx) {
    e.nid = net.nextEid++;
    queueMicrotask(() => {
      if (isNetHost() && e.alive) {
        netEmit('espawn', {
          id: e.nid, type: e.type, x: +e.pos.x.toFixed(2), z: +e.pos.z.toFixed(2),
          elite: !!e.elite, boss: !!e.boss, hp: e.hp, maxHp: e.maxHp, star: e.star || 0,
        });
      }
    });
  }
  return e;
}
function makeBoss(e) {
  const k = stageScale.boss || { hp: 1, atk: 1 };   // 固定難度下皆為 1
  const coopBossMul = coopMode ? COOP.hp / COOP.mobHp : 1;   // 合作模式：小怪用 COOP.mobHp，Boss 本體維持 COOP.hp (1.9×)
  const mainHp = mode === 'main' ? 1 / MAIN_UP.hp : 1;   // 主線 Boss 血量不加
  const bossAtk = mode === 'challenge' ? 1.00 : (e.type === 'dragon' ? 1.09 : BOSS_ATK_MUL);   // 挑戰模式已套 CHALLENGE.atk 不重複疊乘；主線星龍多段招頻高，取 1.09 平衡雙職生存
  e.hp = e.maxHp = Math.max(10, Math.round(e.maxHp * k.hp * bossHp(mode === 'challenge' ? P.STAGES : curStage) * coopBossMul * COOP_BOSS_HP_MUL * mainHp)); e.atk = Math.round(e.atk * k.atk * bossAtk);
  e.boss = true; e.big = true; e.phase = 0;
  e.bar.className = 'ebar elite boss'; e.bar.innerHTML = `<b>${ICO.crown} ${e.dispName || e.d.name}</b><div><s></s><i></i></div>`; e.bar._i = null;
}
// Boss 登場：單人時鏡頭拉近約 2 秒（戰鬥先停住，點畫面可跳過）；雙人不能停，只滑入名字橫幅
const INTRO_T = 2.1;
let introT = 0, introBoss = null;
function bossPlate(name) {
  const el = $('boss-plate'); el.querySelector('b').textContent = name;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(bossPlate.h); bossPlate.h = setTimeout(() => el.classList.remove('show'), 2500);
}
function startBossIntro() {
  if (coopMode || net.active) return;
  introBoss = enemies.find(e => e.boss && e.alive) || null; introT = introBoss ? INTRO_T : 0;
  $('hud').classList.toggle('intro', introT > 0); if (introT) resetInput();
}
function endBossIntro() {
  if (player && player.a) player.a.root.visible = true; if (petObj && petObj.root) petObj.root.visible = true;
  introT = 0; introBoss = null; $('hud').classList.remove('intro'); }
addEventListener('pointerdown', () => { if (introT > 0.45 && introT < INTRO_T - 0.4) introT = 0.45; });
const bossNames = w => Object.keys(w).filter(k => ENEMY[k] && w.boss).map(k => ENEMY[k].name);

// ---- 無盡練功 ----
let endlessBase = null, endlessFinal = false, endlessGot = null;
function endlessWave(n) {
  const m = CHAPTER_MON[P.chapterOf(curStage)], cnt = Math.min(14, 5 + Math.floor(n / 2)), w = {};
  const sm = stageMon(curStage, Math.floor((n - 1) / 3) + (sv ? sv.bestWave || 0 : 0)), pick = [sm.A, sm.B, sm.A, sm.C].slice(0, n < 3 ? 2 : n < 6 ? 3 : 4);
  for (let i = 0; i < cnt; i++) { const k = pick[i % pick.length]; w[k] = (w[k] || 0) + 1; }
  if (n % 5 === 0) w.elite = 1 + Math.floor(n / 15);
  return w;
}
function endlessCleared(n) {     // 第 n 波打完（清場當下）：發這波的獎勵＋里程碑，每波只發一次
  if (n <= endlessGot.waves) return;
  const r = P.endlessWaveReward(sv, n);
  endlessGot.waves = n; endlessGot.exp += r.exp; endlessGot.coins += r.coins;
  endlessGot.ups += P.addExp(sv, r.exp); sv.coins += r.coins;
  const ms = P.endlessMilestone(sv, n);
  if (ms) {
    sv.coins += ms.coins; sv.stones += ms.stones; sv.bag.push(...ms.items); endlessGot.ms.push(ms);
    banner(`🎁 第 ${n} 波里程碑！${ms.item.rarity >= 2 ? `✨ ${P.RARITY_NAME[ms.item.rarity]}・${P.itemName(ms.item, sv.cls)}` : ''}`, 2.2);
  }
  if (n > (sv.bestWave || 0)) sv.bestWave = n;
  if (BETA && !demoBak && sv) recordPassAndToast('endless', n);
  if (!TEST) P.save(sv);
}
function startWave(i) {
  if (mode === 'endless') {
    const n = i + 1;
    stageScale = { ...endlessBase, hp: endlessBase.hp * (1 + P.ENDLESS.hpGrow * (n - 1)), atk: endlessBase.atk * (1 + P.ENDLESS.atkGrow * (n - 1)) };
    if (!endlessFinal) curWaves[i + 1] = endlessWave(n + 1);
  }
  waveIdx = i;
  (window.__hpLog = window.__hpLog || []).push(Math.round(player.hp));
  const w = curWaves[i];
  const isBoss = !!w.boss, isElite = !!w.elite;
  const eliteType = isElite && stageMon(curStage).C;
  if (mode === 'endless') { $('wave').textContent = `♾️ 第 ${i + 1} 波`; banner(endlessFinal ? `最後一波！第 ${i + 1} 波` : `♾️ 第 ${i + 1} 波${isElite ? '・精英出現' : ''}`); }
  else { $('wave').textContent = isBoss ? 'Boss 戰' : isElite ? '精英戰' : `第 ${i + 1} 波 / ${curWaves.length - 1}`;
  banner(isBoss ? `Boss 來襲！${mode === 'challenge' && curStage === P.STAGES ? DRAGON_STAR[chalStar].name : bossNames(w).length > 1 ? '雙子護法' : bossNames(w)[0]}` : isElite ? `精英來襲！${ENEMY[eliteType].name}` : `第 ${i + 1} 波`); }
  if (isBoss) { AU.sfx('bossIntro'); AU.music('boss', P.chapterOf(curStage) - 1); } else { if (i > 0) AU.sfx('wave'); AU.music('battle', P.chapterOf(curStage) - 1); }
  let bi = 0;
  const ap = alivePlayers();
  const anchorCenter = ap.length ? ap.reduce((v, pl) => v.add(pl.pos), new THREE.Vector3()).multiplyScalar(1 / ap.length) : player.pos;
  for (const [type, n] of Object.entries(w)) {
    if (type === 'boss') continue;
    for (let k = 0; k < n; k++) {
      let p;
      if (isBoss && ENEMY[type].hp >= 1000 || type === 'elite') { p = new THREE.Vector3(-anchorCenter.x * 0.3 + (bi ? 5 : 0) - (bossNames(w).length > 1 ? 2.5 : 0), 0, -anchorCenter.z * 0.3 - 6); bi++; }
      else {
        const refP = ap.length ? ap[Math.floor(Math.random() * ap.length)].pos : player.pos;
        const a = rand(0, Math.PI * 2), r = rand(9, 15);
        p = new THREE.Vector3(refP.x + Math.cos(a) * r, 0, refP.z + Math.sin(a) * r);
        const L = Math.hypot(p.x, p.z); if (L > ARENA - 1) p.multiplyScalar((ARENA - 1) / L);
      }
      const e = type === 'elite' ? spawnEnemy(eliteType, p, true) : spawnEnemy(type, p, false, isBoss);
      if (isBoss && type !== 'elite') makeBoss(e);
    }
  }
  if (isBoss) startBossIntro();
  if (BETA) SP.maybeSpawnBonusMimic(i);
}

let timers = [];
function later(sec, fn) { timers.push({ t: sec, fn }); }
const plAlive = (pl) => Boolean(pl && state === 'play' && isAlivePlayer(pl));
const alive = () => plAlive(player);
function updateTimers(dt) {
  for (let i = timers.length - 1; i >= 0; i--) { const k = timers[i]; k.t -= dt; if (k.t <= 0) { timers.splice(i, 1); k.fn(); } }
}
let bannerT = 0;
function banner(text, t = 1.8, localOnly = false) {
  if (String(text).startsWith('Boss 來襲！')) bossPlate(String(text).slice(8));
  const b = $('banner'); b.classList.toggle('boss-hid', String(text).startsWith('Boss 來襲！')); b.textContent = text; b.classList.toggle('elite', String(text).includes('精英')); b.classList.toggle('ult', text === '聖劍審判！' || text === '星隕風暴！'); b.classList.add('show'); bannerT = t;
  if (!localOnly && isNetHost() && !net.inRemoteFx) netEmit('banner', { text, t });
}

// ================= 戰鬥計算 =================
const rageGuard = (p) => 1 - 0.2 * clamp(1 - p.hp / p.maxHp, 0, 1);   // 狂戰士：越受傷越耐打（最多 -20%）
function calcDmg(atk, mult, def, critRate = 10) {
  const crit = Math.random() < critRate / 100;
  let d = atk * mult * rand(0.9, 1.1) * (crit ? 1.6 : 1) - def * 0.5;
  return { d: Math.max(1, Math.round(d)), crit };
}
const ADV_SK = { paladin: ['bash', 'flame', 'judge'], berserker: ['spin', 'crush'], elem: ['fire', 'nova', 'chain', 'vortex'] };   // 轉職強化的技能（含後期招，換招不吃虧）
const ADV_SK_MUL = { paladin: 1.25, berserker: 1.25, elem: 1.20 };
const SKILL_BOOST = 1.4, BASIC_MUL = 0.9;   // 技能傷害 ×1.4、普攻 ×0.9：放技能明顯比普攻痛
let hitFeelT = 0;
function damageEnemy(e, mult, opts = {}, pl = null) {
  if (isNetGuest()) return;
  if (!e.alive || e.state === 'spawn' || e.hidden) return;
  if (e.invuln) {
    if ((e.invulnTxt || 0) < (e.age || 0)) { e.invulnTxt = (e.age || 0) + 0.65; floatText(BETA && e.isShadowClone ? '💨 閃過了！' : '🛡️ 蓋起來了！無敵', e.pos, 'info'); AU.sfx(BETA && e.isShadowClone ? 'dodge' : 'block'); }
    return;
  }
  const att = opts.pl || pl || player;
  if (!att) return;
  if (e.shieldT > 0) mult *= 0.5;   // 冰晶龜護盾
  if (BETA && e.dmgScale) mult *= e.dmgScale;   // BETA 小遊戲專用承傷平衡（如暗影分身）
  if (e.disguise) { e.disguise = false; e.cd = 0; }
  let guarded = false;
  if (e.d.guardFront && !(e.stun > 0)) {   // 瓢蟲盾兵：從正面打剩 5.5 成（技能 8 成），繞到背後更痛
    const a = e.root.rotation.y, dx = att.pos.x - e.pos.x, dz = att.pos.z - e.pos.z, L = Math.hypot(dx, dz) || 1;
    if ((dx * Math.sin(a) + dz * Math.cos(a)) / L > 0.35) { mult *= opts.skill ? 0.8 : 0.55; guarded = true; }
  }
  if (opts.skill) mult *= SKILL_BOOST; else if (opts.basic) mult *= BASIC_MUL;
  const sid = opts.sid || '';   // 技能編號由呼叫端傳入（延遲落下的技能也不會算錯）
  let am = 1;
  if (att.adv === 'berserker') { am *= 1 + 0.3 * clamp(1 - att.hp / att.maxHp, 0, 1); if (att.sg.v > 1) am *= 1.15; if (opts.basic || opts.skill) sigRage(att); }   // 越受傷越猛；狂暴中再 +15%
  if (att.dmgPct) am *= 1 + att.dmgPct / 100;
  if (att.dodgeBuff > 0) am *= 1.2;   // 完美閃避反擊增傷 +20%
  if (sid && (ADV_SK[att.adv] || []).includes(sid)) am *= ADV_SK_MUL[att.adv] || 1.25;
  const atk = am * att.atk * (att.buff > 0 ? att.buffMul || 1.28 : 1) * (opts.skill ? 1 + att.skillBonus / 100 : 1);
  const { d, crit } = calcDmg(atk, mult, e.def, att.crit + (opts.critAdd || 0));
  e.hp -= d; if (mode === 'train') { TR.onDamage(d); e.hp = e.maxHp; }
  if (att && att.cStat) { att.cStat.totalDmg += d; if (e.boss) att.cStat.bossDmg += d; }
  if (e.boss && players.length > 1) { e.dmgHist = e.dmgHist || []; e.dmgHist.push({ pl: att, d, t: e.age || 0 }); }
  floatText(d, e.pos, (crit ? 'crit' : '') + (opts.skill ? ' skill' : ''), clamp(0.82 + 0.2 * Math.log2(1 + d / Math.max(1, att.atk)), 0.85, 1.5)); AU.sfx(guarded ? 'block' : crit ? 'crit' : att.key === 'mage' ? 'hitm' : 'hitk');
  if (guarded && (e.guardTxt || 0) < e.age) { e.guardTxt = e.age + 1.2; floatText('🛡️ 擋！繞到背後打', e.pos, 'info'); }
  const passFxCol = (BETA && opts.skill && isLocal(att) && sv && sv.pass && sv.pass.eq && sv.pass.eq.skillFx && P.SKILL_FX_COLORS[sv.pass.eq.skillFx]) ? P.SKILL_FX_COLORS[sv.pass.eq.skillFx].color : null;
  if (BETA && opts.skill && isLocal(att) && !demoBak && sv) recordPassAndToast('skill_atk', 1);
  if (opts.basic && !passFxCol) skFx('aHit', e.pos, { R: (crit ? 1.7 : 1.2) * (e.boss ? 1.4 : 1), th: opts.pl && opts.pl.key === 'mage' ? boltCol(opts.pl) : opts.heavy || crit ? HERO_COL.third : gearTrail(opts.pl) || HERO_COL.knight });   // 普攻命中火花（一次繪製，比原本 7～12 個貼圖省）
  else burst(new THREE.Vector3(e.pos.x, 1, e.pos.z), passFxCol || opts.color || '#fff6b0', crit ? 12 : 7, 5);
  if (passFxCol) ring(e.pos, passFxCol, 1.8, 0.25);
  if (e.actor) e.actor.flash(); else { e.flashT = 0.1; e.mats.forEach(m => m.emissive && m.emissive.set('#ffffff')); }
  if (opts.stun) {
    if (e.boss) {
      if (!(e.bossStunImm > 0)) { e.stun = Math.max(e.stun, opts.stun * 0.45); e.bossStunImm = 5.0; }
    } else {
      e.stun = Math.max(e.stun, opts.stun);
    }
  }
  if (opts.slow) e.slow = Math.max(e.slow, opts.slow);
  if (opts.burn) { e.burnT = 3; e.burnMul = opts.burn; e.burnAcc = e.burnAcc || 0; e.burnPl = att; }   // 尾火小狐：燒傷 3 秒、每秒扣血
  if (opts.freeze) e.frozen = true;
  // 受擊後仰與平滑擊退（Boss 不吃擊退；一般小怪受技能或重擊命中時有短暫微硬直）
  if (!e.boss) {
    e.hitRecoil = Math.max(e.hitRecoil || 0, opts.skill ? 0.16 : 0.11);
    if (!e.elite && e.state === 'chase' && (opts.skill || opts.heavy)) e.flinchT = Math.max(e.flinchT || 0, 0.16);
    if (opts.kb !== 0 && (e.state === 'chase' || e.state === 'stunned' || opts.skill)) {
      const dx = e.pos.x - att.pos.x, dz = e.pos.z - att.pos.z, L = Math.hypot(dx, dz) || 1;
      const kb = (opts.kb ?? 0.6) * (e.elite ? 0.3 : 1);
      e.kbVx = (e.kbVx || 0) + (dx / L) * kb * 8.5;
      e.kbVz = (e.kbVz || 0) + (dz / L) * kb * 8.5;
    }
  }
  if (isLocal(att)) {   // 打擊感：普攻輕、技能中、爆擊重、打倒精英最重；持續傷害不停頓，免得一直頓
    if (crit) { shake = Math.max(shake, opts.skill ? 0.2 : 0.15); stopFrame(opts.skill ? 0.055 : 0.04); }
    else if (opts.skill && opts.kb !== 0 && performance.now() - hitFeelT > 260) { hitFeelT = performance.now(); shake = Math.max(shake, 0.11); stopFrame(0.028); }
    if (e.hp <= 0 && e.elite) { shake = Math.max(shake, 0.3); stopFrame(0.09); }
  }
  else if (crit && isNetHost() && att === net.peerPlayer) { netSend('fx', { k: 'crit' }, { reliable: false }); }
  if (BETA && e.hp > 0) SP.onEnemyDamaged(e, d, opts, att);
  if (e.hp <= 0) killEnemy(e, att);
}
// 怪物倒下時碎塊的顏色（跟身體同色系）；沒列到的用淡粉色
const MOB_COL = { slime: '#5fd07a', mushroom: '#c06ae0', minion: '#d8ccb0', frogBubble: '#5ec458', hedgehog: '#a8703e', dandelion: '#ffd84d', ladybug: '#f0484a', mole: '#a8784a', butterflyFairy: '#ff7ac0',
  sprite: '#8a5a34', bee: '#ffb81e', snail: '#ff7ab8', cupcakeMimic: '#ff8ab8', acornBomb: '#a8642e', vineFlower: '#4fb36b', fireflyNurse: '#b8e04a', owlMage: '#8a6ad0', gummyBear: '#ff5a90',
  cactus: '#4fae5a', archer: '#e0cfa0', scorpion: '#d08a3a', fennec: '#f0b060', mummyRabbit: '#e0d0a8', boomerangLizard: '#6ab04a', scarabShaman: '#2ea89a', sandWorm: '#dba860', crystalCrab: '#ff8a7a',
  snowball: '#a9c8ec', iceSpirit: '#5ac8f8', penguin: '#4a6aa0', snowNinja: '#a9c0e8', auroraJelly: '#6ae8c8', iceBat: '#5a9af0', sealCannon: '#8aa8c8', crystalTurtle: '#48c0e0', yetiBaby: '#a9d0f0',
  golem: '#b05a78', wisp: '#a890ff', darkKnight: '#7a40d0', shadowCat: '#7a4af0', mirrorSprite: '#8ad0f0', mirrorDecoy: '#8ad0f0', starOrbBot: '#ff7ac8', pumpkinBomb: '#ff8a2a', splitBlob: '#a050f0', splitMini: '#a050f0', clockworkSoldier: '#d8a040', mimic: '#ffb82e' };
function fxDeath(e) {
  if (e.boss) skFx('bDie', e.pos, { y: 0, R: 4.2, th: bossTh(e) });
  else skFx('mDie', e.pos, { y: 0, R: Math.max(0.8, e.radius * (e.elite ? 1.6 : 1.15)), th: MOB_COL[e.type] || e.d.burst || '#ff9ec7', tier: e.elite ? 1 : 0 });
}
// 小怪招式共用畫面（自己和隊友那邊都用同一份）
function fxBoom(c) { skFx('mBoom', c, { y: 0, R: 2.4 }); lightFlash(c, '#ffb04d', 40, 0.35); shake = Math.max(shake, 0.25); AU.sfx('boom'); }
function fxThorn(pt) { skFx('mThorn', pt, { y: 0, R: 0.9, th: 'leaf' }); }
function fxPulse(at) { skFx('mPulse', at, { y: 0, R: 3.4 }); lightFlash(at, '#8affd0', 30, 0.3); AU.sfx('thunder'); }
function fxLob(pt, r, fx, zone) {
  const c = { mud: '#8a6a3a', dust: '#ff8ade', sand: 'sand' }[zone] || (fx === 'pillar' ? '#ffb82e' : 'sand');
  if (fx === 'pillar') { pillar(pt, '#ffd84d', { r: 0.9, h: 7, life: 0.6 }); lightFlash(pt, '#ffd84d', 20, 0.3); AU.sfx('thunder'); }
  else if (fx === 'ice') { iceSpikes(pt, r); AU.sfx('ice'); return; }
  else AU.sfx('boom');
  skFx('mLand', pt, { y: 0, R: r, th: c });
}
function fxBeam(e, angOf, alive, dur) { return skFx('mBeam', e.pos, { y: 0, x: 10.3, dur, follow: e.pos, rotFn: angOf, tick: () => (alive() ? undefined : false) }); }
const dirtAt = (e, th, r = 0.9) => skFx('mDirt', e.pos, { y: 0, R: r, th });
function killEnemy(e, killer = null) {
  e.alive = false; e.hp = 0; kills++;
  if (BETA) SP.onEnemyKilled(e);
  if (BETA && !demoBak && sv && state === 'play' && !e.minion) recordPassAndToast('kill', 1);
  if (isNetHost() && e.nid) netEmit('ekill', { id: e.nid, x: +e.pos.x.toFixed(2), z: +e.pos.z.toFixed(2), boss: !!e.boss });
  if (e.beamFx) e.beamFx.visible = false;
  if (e.d.split && state === 'play' && !isNetGuest()) for (let i = 0; i < 2; i++) { const a = rand(0, 7); spawnEnemy(e.d.split, new THREE.Vector3(e.pos.x + Math.cos(a) * 1.2, 0, e.pos.z + Math.sin(a) * 1.2)); }
  if (e.boss || e.elite || !lastLootPos) lastLootPos = e.pos.clone();
  const kp = killer || player;
  if (kp && kp.adv === 'berserker' && kp.advT >= 2 && isAlivePlayer(kp) && state === 'play' && !isNetGuest()) heal(Math.round(kp.maxHp * 0.04), kp);
  if (e.tele) e.tele.dead = true;
  if (e.bar) { e.bar.remove(); e.bar = null; }
  fxDeath(e);
  if (e.boss && !isNetGuest() && !enemies.some(x => x.boss && x.alive && x !== e)) enemies.forEach(x => { if (x.minion && x.alive) killEnemy(x, killer); });
  if (e.boss) { shake = Math.max(shake, 0.4); later(0.6, () => { shake = Math.max(shake, 0.6); lightFlash(e.pos, '#fff0c0', 60, 0.5); }); AU.sfx('bossKill'); if (state === 'play') startBossSlow(); } else AU.sfx('kill');
  if (e.tele) { e.tele.dead = true; e.tele = null; }
  if (e.actor) {
    eAnim(e, 'death', { loop: false });
    e.deadT = 0;
  } else { e.deadT = 0; }
}
// 玩家倒下：單人直接結束；多人進入倒地狀態等隊友救，全倒才輸
function handlePlayerDown(p) {
  if (!p || p.state === 'dead' || p.state === 'down') return;
  if (mode === 'train') { p.hp = p.maxHp; floatText('恢復！', p.pos, 'heal'); return; }
  if (BETA && SP.onPlayerDown(p)) return;
  p.hp = 0;
  p.a.root.position.y = 0;
  if (isLocal(p)) dismissAlly(true);
  if (players.length <= 1) {
    if (BETA) SP.stopJudging();
    setState(p, 'dead');
    p.a.play(p.c.anim.death, { loop: false });
    later(1.8, () => endGame(false));
    return;
  }
  setState(p, 'down');
  p.reviveT = 0;
  p.a.play(p.c.anim.death, { loop: false });
  showDownUI(p, true);
  if (alivePlayers().length === 0) {
    for (const pl of players) {
      if (pl.state === 'down') pl.state = 'dead';
      showDownUI(pl, false);
    }
    later(1.8, () => endGame(false));
  } else {
    banner(isLocal(p) ? '💫 你倒下了！等隊友來救你！' : `💫 ${p.name || '隊友'} 倒下了！快去救他！`, 2.0, true);
  }
}
// 怪打玩家
const STUN_MOVES = ['slam', 'charge', 'hop'];
const STUN = { elite: 0.25, boss: 0.3, enraged: 0.1, eliteT: 0.8, bossT: 1.0, imm: 4 };
function hurtPlayer(src, mult, target = player) {
  if (isNetGuest()) return;
  if (BETA && SP.isBlocking()) return;
  const p = target || player;
  if (!p || !isAlivePlayer(p) || state !== 'play') return;
  if (p.iframe > 0) {
    if (p.state === 'dodge') {
      if (!p.perfectDodged) { p.perfectDodged = true; triggerPerfectDodge(p); }
      else { floatText('MISS', p.pos, 'info'); AU.sfx('miss'); }
      return;
    }
    floatText('MISS', p.pos, 'info'); AU.sfx('miss'); return;
  }
  if (p.state === 'block') {
    if (p.st < PERFECT_BLOCK) {
      floatText('完美格擋！', p.pos, 'info'); AU.sfx('perfect');
      perfectBlockFx(p);
      if (p.cds) { p.cds[0] = Math.max(0, p.cds[0] - 1.0); p.cds[1] = Math.max(0, p.cds[1] - 1.0); }
      if (isLocal(p)) { stopFrame(0.06); shake = Math.max(shake, 0.14); }
      if (src) src.stun = Math.max(src.stun, src.boss ? 1.6 : 2);
      if (p.adv === 'paladin') heal(Math.round(p.maxHp * 0.05), p);
      p.a.play(p.c.anim.blockHit, { loop: false, speed: 1.4 });
      later(0.3, () => p && !p.disposed && p.state === 'block' && p.a.play(p.c.anim.block));
      if (p.cStat) p.cStat.perfectBlock++;
      if (isLocal(p)) {
        stats.perfect = (stats.perfect || 0) + 1;
        if (BETA && !demoBak && sv) recordPassAndToast('pblock', 1);
      }
      if (BETA) SP.onPlayerPerfect(p);
      if (isNetHost() && p === net.peerPlayer) netEmit('fx', { k: 'perfectBlock', who: 1 });
      return;
    }
    let { d } = heroHit(src, mult * 0.25, p);
    d = softenHit(p, d);
    d = mageAbsorb(p, sigAbsorb(p, d)); p.hp -= d; floatText(d || '護盾', p.pos, d ? 'hurt' : 'info'); AU.sfx('block');
    if (BETA) SP.onPlayerHurt(p);
    if (mode === 'train') TR.onHurt();
    if (d) noteHurt(p);   // 護盾全部擋下不算受傷
    p.a.play(p.c.anim.blockHit, { loop: false, speed: 1.4 });
    later(0.3, () => p && !p.disposed && p.state === 'block' && p.a.play(p.c.anim.block));
  } else {
    if (p.adv === 'star' && p.advT >= 2 && p.starCd <= 0) {   // 星盾：每 24 秒自動擋一次
      p.starCd = 24; p.iframe = 0.4; floatText('星盾！', p.pos, 'info'); AU.sfx('block');
      ring(p.pos, '#d9b8ff', 2.6, 0.35); flash(new THREE.Vector3(p.pos.x, 1, p.pos.z), '#e3c2ff', 1.6, 0.3); burst(new THREE.Vector3(p.pos.x, 1.2, p.pos.z), '#e3c2ff', 14, 5);
      return;
    }
    let { d } = heroHit(src, mult, p, isUlt(src) ? 0 : 5);
    d = softenHit(p, d);
    if (p.petShield) {
      p.petShield = false;
      if (p.pet && p.pet.id === 'gearegg') p.pet.cd = p.pet.cfg.cd;
      d = Math.max(1, Math.round(d * 0.5));
      floatText('🥚 護盾減傷！', p.pos, 'info');
      ring(p.pos, '#64e8d8', 2.4, 0.35);
      burst(new THREE.Vector3(p.pos.x, 1.1, p.pos.z), '#84fff2', 12, 4.5);
      if (isNetHost()) netEmit('fx', { k: 'petShield', who: p === player ? 0 : 1, on: false, proc: true });
    }
    d = mageAbsorb(p, sigAbsorb(p, d)); p.hp -= d; floatText(d || '護盾', p.pos, d ? 'hurt' : 'info'); AU.sfx(d ? 'hurt' : 'block');
    if (BETA) SP.onPlayerHurt(p);
    if (mode === 'train') TR.onHurt();
    if (d) noteHurt(p);   // 護盾全部擋下不算受傷
    if (isLocal(p) && window.__dmgLog) { const k = (src ? src.type : '?') + (mult > 1.5 ? '-slam' : ''); window.__dmgLog[k] = (window.__dmgLog[k] || 0) + d; }
    p.a.flash('#ff4060', 0.15);
    if (isLocal(p)) shake = Math.max(shake, 0.25);
    p.iframe = 0.5;
    // 菁英／Boss 的重攻擊有機率暈眩（格擋、閃避、無敵時不會；暈過後 4 秒內不會再暈）
    const heavy = src && (src.boss || src.elite) && (STUN_MOVES.includes(src.state) || (src.boss && src.state === 'swing'));
    const sc = (heavy ? (src.state === 'swing' ? 0.15 : src.boss ? STUN.boss : STUN.elite) + (src.enraged ? STUN.enraged : 0) : 0) * (p.key === 'mage' && src && src.state === 'charge' ? 0.5 : 1);   // 法師血少、遠程，被衝撞暈眩機率減半
    if (sc && p.state !== 'skill' && p.stunImm <= 0 && Math.random() < sc) {
      setState(p, 'hit'); p.dur = src.boss ? STUN.bossT : STUN.eliteT; p.stunImm = STUN.imm; p.iframe = p.dur * 0.6;
      p.a.play(p.c.anim.hit, { loop: false, speed: 0.9 }); floatText('暈眩！', p.pos, 'info');
      ring(p.pos, '#ffe066', 1.4, p.dur); burst(new THREE.Vector3(p.pos.x, 2.6, p.pos.z), '#ffe066', 12, 2, 1.2);
    } else if (p.state !== 'skill' && p.state !== 'dodge') { setState(p, 'hit'); p.dur = 0.35; p.a.play(p.c.anim.hit, { loop: false, speed: 1.6 }); }
  }
  if (p.hp <= 0) handlePlayerDown(p);
}

// ================= 玩家 =================
function setState(pl, s) { if (typeof pl === 'string') { s = pl; pl = player; } pl.state = s; pl.st = 0; }
function nearestEnemy(maxD = 99, pl = player) {
  let best = null, bd = maxD;
  for (const e of enemies) {
    if (!e.alive || e.hidden) continue;
    const d = Math.hypot(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
function faceTarget(maxD, pl = player) {
  const t = nearestEnemy(maxD, pl) || (BETA ? SP.nearestInteractTarget(pl.pos, maxD) : null);
  if (t) pl.facing = Math.atan2(t.pos.x - pl.pos.x, t.pos.z - pl.pos.z);
  return t;
}
function forward(pl = player) { return new THREE.Vector3(Math.sin(pl.facing), 0, Math.cos(pl.facing)); }

// ================= 技能特效 =================
const fxs = [];
const addMat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
function disposeFxObj(obj) {
  scene.remove(obj);
  if (obj.userData && typeof obj.userData.onDispose === 'function') {
    obj.userData.onDispose();
    return;
  }
  obj.traverse(o => {
    if (o.isMesh || o.isPoints) {
      if (o.userData && o.userData.tex) { o.userData.tex.dispose(); o.userData.tex = null; }
      if (!(o.userData && o.userData.keepGeo) && o.geometry) o.geometry.dispose();
      if (!(o.userData && o.userData.keepMat) && o.material) o.material.dispose();
    } else if (o.isSprite) {
      if (o.userData && o.userData.ownTex) { o.userData.ownTex.dispose(); o.userData.ownTex = null; }
      if (!(o.userData && o.userData.keepMat) && o.material) o.material.dispose();
    }
  });
}
function addFx(obj, life, upd) { scene.add(obj); fxs.push({ obj, t: 0, life, upd }); upd(obj, 0, 0); return obj; }
function updateFx(dt) {
  for (let i = fxs.length - 1; i >= 0; i--) {
    const f = fxs[i]; f.t += dt; const k = Math.min(1, f.t / f.life);
    const keep = f.upd(f.obj, k, dt);
    if (k >= 1 || keep === false) { disposeFxObj(f.obj); fxs.splice(i, 1); }
  }
}
// 柔光貼圖
const GLOW_TEX = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.7)'); gr.addColorStop(0.6, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
// 大片光暈（永遠面向鏡頭）
function flare(pos, color, size = 4, life = 0.4) { skFx('uFlash', pos, { R: size * 0.34, dur: life, th: hexOf(color) }); }
// 立起來的衝擊波牆
function shockwave(pos, color, maxR = 5, h = 1.4, life = 0.45) { skFx('uShock', pos, { y: 0, R: maxR, dur: life, th: hexOf(color) }); }
// 地面放射光芒
function rays(pos, color, n = 10, len = 5, life = 0.55, y = 0.15) { skFx('uRays', pos, { y: 0, R: len, dur: life, th: hexOf(color) }); }
// 天上落下的細光束
function beams(pos, color, n = 6, r = 3, life = 0.7, h = 10) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, 7), d = rand(0, r), delay = rand(0, 0.35);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, h, 8, 1, true), addMat(color, 0.9));
    m.position.set(pos.x + Math.cos(a) * d, h / 2, pos.z + Math.sin(a) * d);
    addFx(m, life, (o, k) => { const kk = clamp((k - delay) / (1 - delay), 0, 1); o.scale.set(kk > 0 ? 1 + (1 - kk) * 2 : 0.001, 1, kk > 0 ? 1 + (1 - kk) * 2 : 0.001); o.material.opacity = kk > 0 ? 0.9 * (1 - kk) : 0; });
  }
}
// 螺旋上升光帶（治癒、戰吼）
function spiral(follow, color, life = 1.0, r = 1.6, h = 4) { return skFx('uSpiral', follow, { y: 0, R: r, h, dur: life, th: hexOf(color), follow }); }
// 殘影（閃現、衝鋒）
function afterimage(from, to, color, n = 6, life = 0.4) { skFx('uDash', from, { y: 0, to, dur: life, th: hexOf(color) }); }
// Boss 攻擊出手前約 0.3 秒：主角盾牌／身上閃光提示「現在格擋／閃避」
function findShieldAnchor(p, out) {
  let shield = null;
  if (p.key === 'knight' && p.a && p.a.model) {
    p.a.model.traverse(o => { if (!shield && o.visible && /Shield/i.test(o.name)) shield = o; });
  }
  if (shield) {
    shield.getWorldPosition(out);
    if (Number.isFinite(out.x) && Number.isFinite(out.z)) { out.y = Math.max(out.y, 1.05); return out; }
  }
  const fx = Math.sin(p.facing || 0), fz = Math.cos(p.facing || 0);
  return out.set(p.pos.x + fx * 0.45, 1.25, p.pos.z + fz * 0.45);
}
function bossParryFlash(p = player) {
  if (!p || !p.pos) return;
  const g = new THREE.Group();
  const mkMat = (col, op) => { const m = addMat(col, op); m.depthTest = false; return m; };
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW_TEX, color: '#fff080', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false }));
  halo.scale.setScalar(3.6); halo.renderOrder = 20; g.add(halo);
  const starG = new THREE.Group();
  const bar1 = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.26), mkMat('#ffffff', 0.98));
  const bar2 = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 3.0), mkMat('#ffffff', 0.98));
  const diag1 = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.16), mkMat('#ffd84d', 0.92)); diag1.rotation.z = Math.PI / 4;
  const diag2 = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.16), mkMat('#ffd84d', 0.92)); diag2.rotation.z = -Math.PI / 4;
  const shRing = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.96, 32), mkMat('#ffe066', 0.95));
  [bar1, bar2, diag1, diag2, shRing].forEach(m => (m.renderOrder = 21));
  starG.add(bar1, bar2, diag1, diag2, shRing);
  g.add(starG);
  const anchor = new THREE.Vector3();
  if (p.a) p.a.flash('#ffe880', 0.18);
  addFx(g, 0.34, (o, k) => {
    findShieldAnchor(p, anchor);
    o.position.copy(anchor);
    starG.quaternion.copy(camera.quaternion);
    const pop = k < 0.22 ? 0.55 + (k / 0.22) * 0.75 : 1.3 - (k - 0.22) * 0.72;
    const fade = k < 0.28 ? 1 : Math.max(0, 1 - (k - 0.28) / 0.72);
    halo.scale.setScalar(3.6 * (0.7 + k * 0.75));
    halo.material.opacity = 0.92 * fade;
    bar1.scale.set(pop, pop, 1); bar2.scale.set(pop, pop, 1);
    diag1.scale.setScalar(pop * 0.95); diag2.scale.setScalar(pop * 0.95);
    bar1.material.opacity = 0.98 * fade; bar2.material.opacity = 0.98 * fade;
    diag1.material.opacity = 0.92 * fade; diag2.material.opacity = 0.92 * fade;
    shRing.scale.setScalar(0.68 + k * 1.4);
    shRing.material.opacity = 0.95 * (1 - k);
  });
}
// 完美閃避金色殘影（不做慢動作）
function perfectDodgeFx(p, fromPos = null) {
  if (!p || !p.pos) return;
  const f = forward(p);
  let start = fromPos ? fromPos.clone() : null;
  if (!start || Math.hypot(p.pos.x - start.x, p.pos.z - start.z) < 2.2) {
    start = new THREE.Vector3(p.pos.x - f.x * 2.8, 0, p.pos.z - f.z * 2.8);
  }
  const n = 4;
  for (let i = 0; i < n; i++) {
    const t = i / n, pt = start.clone().lerp(p.pos, t);
    const g = new THREE.Group();
    const baseOp = 0.32 + t * 0.36;
    const bodyMat = new THREE.MeshBasicMaterial({ color: '#5fb8ff', transparent: true, opacity: baseOp, depthWrite: false });
    const headMat = new THREE.MeshBasicMaterial({ color: '#cfeaff', transparent: true, opacity: baseOp + 0.08, depthWrite: false });
    const rimMat = addMat('#2f7fff', baseOp * 0.55);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.85, 4, 10), bodyMat);
    body.position.y = 0.88;
    const rim = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 0.92, 4, 10), rimMat);
    rim.position.y = 0.88;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), headMat);
    head.position.y = 1.62;
    g.add(body, rim, head);
    g.position.set(pt.x, 0, pt.z);
    g.rotation.y = p.facing || 0;
    addFx(g, 0.55, (o, k) => {
      const kk = clamp(k * 1.25 - t * 0.25, 0, 1);
      const fade = 1 - kk;
      bodyMat.opacity = baseOp * fade;
      headMat.opacity = (baseOp + 0.08) * fade;
      rimMat.opacity = baseOp * 0.55 * fade;
      o.scale.setScalar(1 + kk * 0.18);
      o.position.y = kk * 0.14;
    });
  }
  skFx('dClock', p.pos, { R: 2.5 });   // 藍色時鐘（時間變慢）
  if (p.a) p.a.flash('#9fd8ff', 0.15);
}
function triggerPerfectDodge(p = player) {
  if (!p) return;
  if (p.cStat) p.cStat.perfectDodge++;
  // 完美閃避實質戰術回饋：攻擊招冷卻 -1.5s、2.5s 反擊增傷 +20%
  if (p.cds) { p.cds[0] = Math.max(0, p.cds[0] - 1.5); p.cds[1] = Math.max(0, p.cds[1] - 1.5); }
  p.dodgeBuff = Math.max(p.dodgeBuff || 0, 2.5);
  p.iframe = Math.max(p.iframe || 0, 0.35);
  const from = p.dodgeStart ? p.dodgeStart.clone() : null;
  perfectDodgeFx(p, from);
  floatText('完美閃避！反擊 +20%', p.pos, 'dodge-perfect');
  if (BETA) SP.onPlayerPerfect(p);
  if (isLocal(p)) {
    AU.sfx('perfectDodge');
    stopFrame(0.05);
    stats.perfectDodge = (stats.perfectDodge || 0) + 1;
    if (BETA && !demoBak && sv) recordPassAndToast('pdodge', 1);
  }
  if (isNetHost() && !net.inRemoteFx) {
    const sx = from ? from.x : p.pos.x, sz = from ? from.z : p.pos.z;
    netEmit('fx', { k: 'perfectDodge', who: p === player ? 0 : 1, x: +p.pos.x.toFixed(2), z: +p.pos.z.toFixed(2), sx: +sx.toFixed(2), sz: +sz.toFixed(2), r: +(p.facing || 0).toFixed(2) });
  }
}
// 扇形刀光（朝 facing）
// 光柱
function pillar(pos, color, { r = 1.2, h = 7, life = 0.8 } = {}) { return skFx('uPillar', pos, { y: 0, R: r, dur: life, th: hexOf(color) }); }
// 地面魔法陣
function magicCircle(pos, color, r = 1.6, life = 0.6, follow = null) { return skFx('uRune', pos, { y: 0, R: r * 1.25, dur: life, th: hexOf(color), follow }); }
// 擴散的發光球（爆炸閃光）
function flash(pos, color, maxR, life = 0.35) { return skFx('uFlash', pos, { R: maxR * 0.95, dur: life, th: hexOf(color) }); }
// 上升的小粒子（治癒、戰吼）
function rise(pos, color, n = 14, r = 1.4, shape = 'dot') { skFx(shape === 'plus' ? 'uPlus' : 'uRise', pos, { y: 0, R: r, th: hexOf(color) }); }
// 焦痕
function scorch(pos, r, color, life = 1.8) { return skFx('uScorch', pos, { y: 0, R: r, dur: life }); }
// 隕石火球從天而降
// 隕石：岩石核心＋火焰外層＋長尾巴；size 越大越壯觀（技能升級會變大）
function meteor(target, dur, blue = false, size = 1) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 1), new THREE.MeshStandardMaterial({ color: blue ? '#24304a' : '#3a2418', emissive: blue ? '#3f8fff' : '#ff5a1e', emissiveIntensity: 0.9, flatShading: true, roughness: 0.9 }));
  { const pa = rock.geometry.attributes.position;   // 凹凸不平（同一個頂點用同一個比例，才不會裂開）
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), f = 0.85 + (Math.abs(Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5) % 1) * 0.3; pa.setXYZ(i, x * f, y * f, z * f); } }
  rock.geometry.computeVertexNormals();
  const hot = new THREE.Mesh(new THREE.SphereGeometry(0.92, 14, 10), addMat(blue ? '#5fb8ff' : '#ff9a3d', 0.3));
  const glow = new THREE.Mesh(new THREE.SphereGeometry(1.4, 14, 10), addMat(blue ? '#2f8fff' : '#ff7a2e', 0.3));
  const tail = new THREE.Mesh(new THREE.ConeGeometry(1.25, 6.5, 14, 1, true), addMat(blue ? '#1f6fff' : '#ff5a1e', 0.5)); tail.position.y = 3.4;
  const tail2 = new THREE.Mesh(new THREE.ConeGeometry(0.7, 4.5, 12, 1, true), addMat(blue ? '#dff8ff' : '#ffe066', 0.6)); tail2.position.y = 2.4;
  body.add(rock, hot, glow, tail, tail2);
  const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW_TEX, color: blue ? '#7fc8ff' : '#ffb347', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); fl.scale.setScalar(4); fl.material.opacity = 0.7; body.add(fl);
  body.scale.setScalar(size);
  const hgt = 8 + size * 1.5;   // 從畫面後上方斜斜落下，整段都看得到
  const from = new THREE.Vector3(target.x - 3 - size * 0.5, hgt, target.z - 6 - size);
  const dir = new THREE.Vector3().subVectors(target, from).normalize();
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  return addFx(g, dur, (o, k, dt) => {
    o.position.lerpVectors(from, new THREE.Vector3(target.x, 0.5 * size, target.z), k * k);
    rock.rotation.x += dt * 6; rock.rotation.z += dt * 4;
    const n = Math.round(2 * size);
    burst(o.position, blue ? (Math.random() < 0.5 ? '#7fc8ff' : '#ffffff') : (Math.random() < 0.5 ? '#ffb347' : '#ffe066'), n, 2 * size, 1.6 * size, 0);
  });
}
// 火焰爆裂落地：同一次施法多顆隕石重複命中同一目標時遞減，避免後期 3～4 顆全疊在大型 Boss 上爆發過高（Lv1～2 單顆與散怪清場不受影響）
const FIRE_MULTI = [1, 0.36, 0.14, 0.14];
function fireBoom(t, m, r, aw, hitCnt = null, pl = player) {
  const c1 = aw ? '#5fb8ff' : '#ff9a3d', c2 = aw ? '#dff8ff' : '#ffe066', c3 = aw ? '#2f7fff' : '#ff7a2e';
  flash(t.clone().setY(0.8), '#fff1a8', 1.2, 0.2);
  scorch(t, 2.4 * r, aw ? '#10204a' : '#3a2010');
  burst(t.clone().setY(0.6), c1, 40, 10, 2); burst(t.clone().setY(0.6), c2, 20, 7, 1.5); if (isLocal(pl)) shake = Math.max(shake, 0.4);
  lightFlash(t, c1, 60, 0.45); if (isLocal(pl)) stopFrame(0.05); AU.sfx('boom');
  if (BETA && SP.isActive()) SP.onPlayerHit(t, 2.8 * r, m, null, true);
  for (const e of near(t, 2.8 * r)) {
    const c = hitCnt ? (hitCnt.get(e) || 0) : 0;
    if (hitCnt) hitCnt.set(e, c + 1);
    const k = FIRE_MULTI[c] ?? FIRE_MULTI[FIRE_MULTI.length - 1];
    damageEnemy(e, 1.95 * m * k, { color: aw ? '#9fd8ff' : '#ffb066', kb: 1, skill: true, sid: 'fire', pl });
  }
}
// 冰刺
function iceSpikes(pos, r = 4) {
  const n = 24;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand(-0.1, 0.1), d = rand(r * 0.35, r * 1.05), h = rand(1.4, 2.8);
    const m = new THREE.Mesh(new THREE.ConeGeometry(rand(0.3, 0.45), h, 5), new THREE.MeshLambertMaterial({ color: '#bdeeff', emissive: '#4fb8ff', emissiveIntensity: 0.5, transparent: true, opacity: 0.9, flatShading: true }));
    m.position.set(pos.x + Math.cos(a) * d, 0, pos.z + Math.sin(a) * d);
    m.rotation.set(rand(-0.3, 0.3), 0, rand(-0.3, 0.3));
    const delay = d / r * 0.15;
    addFx(m, 0.9, (o, k) => {
      const kk = clamp((k * 0.9 - delay) / 0.15, 0, 1);
      o.scale.set(1, Math.max(0.01, kk), 1); o.position.y = h / 2 * kk;
      if (k > 0.65) o.material.opacity = 0.9 * (1 - k) / 0.35;
    });
  }
}
// 龍捲風（旋風斬 Lv3 以上）：上寬下窄的漏斗，氣流條紋往上轉、螺旋帶、捲起的碎片
const WIND_TEX = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  for (let i = 0; i < 46; i++) {
    const x = Math.random() * 256, w = 2 + Math.random() * 7, a = 0.15 + Math.random() * 0.55;
    const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.strokeStyle = gr; g.lineWidth = w; g.beginPath(); g.moveTo(x, 256); g.bezierCurveTo(x + 40, 170, x + 70, 90, x + 120, 0); g.stroke();
    g.beginPath(); g.moveTo(x - 256, 256); g.bezierCurveTo(x - 216, 170, x - 186, 90, x - 136, 0); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
})();
function tornado(follow, dur, rad = 1, gold = false) {
  const fire = gold === 'fire';
  const g = new THREE.Group(), H = gold ? 6.2 : 4.8, rT = 2.8 * rad, rB = 0.55;
  const c1 = fire ? '#ff6a2a' : gold ? '#e8b040' : '#d8f4ff', c2 = fire ? '#b02a08' : gold ? '#c07a10' : '#7fc8ff';
  const shells = [];
  [[1, 0.9, c1, 2], [0.8, 0.75, c2, 3], [0.58, 0.95, fire ? '#ffc070' : gold ? '#ffe9b0' : '#ffffff', 4]].forEach(([s, op, col, rep_]) => {
    const tex = WIND_TEX.clone(); tex.needsUpdate = true; tex.repeat.set(rep_, 1);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rT * s, rB * s, H, 40, 6, true), new THREE.MeshBasicMaterial({ map: tex, color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.y = H / 2; m.userData.tex = tex; m.userData.spd = 1.6 + rep_ * 0.5; g.add(m); shells.push(m);
  });
  // 螺旋氣流帶
  for (let k = 0; k < 3; k++) {
    const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * Math.PI * 3 + k * Math.PI * 2 / 3, r = rB + (rT - rB) * t * 1.05; pts.push(new THREE.Vector3(Math.cos(a) * r, t * H, Math.sin(a) * r)); }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.035, 4), addMat(k % 2 ? c2 : '#ffffff', 0.35));
    g.add(tube);
  }
  // 地面捲起的塵土圈
  const dust = new THREE.Mesh(new THREE.RingGeometry(0.6, rT * 0.9, 40), addMat(fire ? '#ff9050' : gold ? '#ffd890' : '#cfe8ff', 0.35)); dust.rotation.x = -Math.PI / 2; dust.position.y = 0.06; g.add(dust);
  // 被捲起來的碎片（亮片＋小石頭）
  const bits = [];
  for (let i = 0; i < 46; i++) {
    const rockBit = i % 3 === 0;
    const o = rockBit ? new THREE.Mesh(new THREE.TetrahedronGeometry(rand(0.08, 0.16)), new THREE.MeshBasicMaterial({ color: fire ? '#ff5a1a' : gold ? '#a07a30' : '#6a7a8a' }))
      : new THREE.Sprite(new THREE.SpriteMaterial({ map: STAR_TEX, color: i % 2 ? c1 : c2, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    if (!rockBit) o.scale.setScalar(rand(0.25, 0.5));
    o.userData = { a: rand(0, 7), h: rand(0, 1), v: rand(0.25, 0.6), w: rand(7, 12) }; g.add(o); bits.push(o);
  }
  return addFx(g, dur, (o, k, dt) => {
    o.position.set(follow.x, 0, follow.z);
    const grow = Math.min(1, k / 0.15), fade = k < 0.8 ? 1 : (1 - k) / 0.2;
    o.scale.set(0.6 + 0.4 * grow, grow, 0.6 + 0.4 * grow);
    o.rotation.y -= dt * 9;
    shells.forEach((m, i) => { m.userData.tex.offset.x += dt * m.userData.spd; m.userData.tex.offset.y -= dt * 0.8; m.rotation.y -= dt * (4 + i * 3); m.material.opacity = [0.9, 0.75, 0.95][i] * fade * (gold ? 0.7 : 1); });
    bits.forEach(b => { const u = b.userData; u.h += dt * u.v; if (u.h > 1) u.h -= 1; u.a += dt * u.w; const r = rB + (rT - rB) * u.h * 1.1; b.position.set(Math.cos(u.a) * r, u.h * H, Math.sin(u.a) * r); if (b.isMesh) b.rotation.x += dt * 9; b.material.opacity = fade; });
    dust.rotation.z += dt * 6; dust.material.opacity = 0.35 * fade;
    if (k >= 1) shells.forEach(m => m.userData.tex.dispose());
  });
}
// 序列圖特效（Gemini 影片去綠幕後拆格）：面向鏡頭的貼片，循環播放
const FX_SHEETS = {};
const FX_N = { tornado_blue: 23, spin_gold: 24, spin_fire: 24, judge: 24, bash: 24, roar: 24, leap: 24, spin_lv1: 24, mage_fire: 24, mage_fire_blue: 24, mage_nova: 24, mage_heal: 24, mage_heal_gold: 24, mage_blink: 24, mage_storm: 24, knight_crush: 24, knight_crush_aw: 24, knight_flame: 24, knight_flame_aw: 24, mage_chain: 24, mage_chain_aw: 24, mage_vortex: 24, mage_vortex_aw: 24, dodge: 24, perfect_dodge: 24, perfect_block: 24, block_shield: 24 };   // 每張序列圖的格數（6×4）
function fxSheet(name, cols, rows, n) {
  if (!FX_SHEETS[name]) { const t = new THREE.TextureLoader().load(`assets/fx/${name}.webp?v=20270101f`); t.colorSpace = THREE.SRGBColorSpace; FX_SHEETS[name] = { t, cols, rows, n }; }
  return FX_SHEETS[name];
}
// 序列圖：整張一個 sprite（不再拆上下兩層，避免中間一條切線、怪物一半在前一半在後）。
// 地面點以下那段會被地板吃掉 → 把整張往鏡頭方向拉近 d（剛好讓最底邊在地面上），再縮小抵銷近大遠小，
// 螢幕上的位置與大小不變；深度一致：比主角還靠近鏡頭的怪會擋住特效，其餘被特效蓋住。
const _fxV = new THREE.Vector3(), _fxW = new THREE.Vector3();
// 兩張疊在一起的 sprite：目前格＋下一格依小數部分淡入 → 24 格的序列圖播起來不會一格一格跳
function fxDuo(S) {
  const mk = () => { const t = S.t.clone(); t.needsUpdate = true; t.repeat.set(1 / S.cols, 1 / S.rows); return t; };
  const t1 = mk(), t2 = mk();
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t1, transparent: true, depthWrite: false }));
  const sp2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: t2, transparent: true, depthWrite: false, opacity: 0 }));
  sp.userData.ownTex = t1; sp2.userData.ownTex = t2;
  sp2.renderOrder = 1; sp.add(sp2);   // 子 sprite 跟著母 sprite 的位置與大小
  const off = (t, f) => t.offset.set((f % S.cols) / S.cols, 1 - (Math.floor(f / S.cols) + 1) / S.rows);
  let a = 1, mix = 0;
  const D = {
    sp,
    frame(ff, loop = false) {   // ff 可以有小數
      const n = S.n, f0 = Math.floor(ff); let f1 = f0 + 1;
      if (f1 >= n) f1 = loop ? 0 : n - 1;
      off(t1, Math.min(n - 1, f0)); off(t2, f1); mix = f1 === f0 ? 0 : ff - f0; D.opacity(a);
    },
    opacity(v) { a = v; sp.material.opacity = v; sp2.material.opacity = v * mix; },
    center(x, y) { sp.center.set(x, y); sp2.center.set(x, y); },
    rotation(r) { sp.material.rotation = r; sp2.material.rotation = r; },
    noDepth() { sp.material.depthTest = false; sp2.material.depthTest = false; sp.renderOrder = 5; sp2.renderOrder = 6; },
    dispose() {
      if (sp.userData.ownTex) { t1.dispose(); sp.userData.ownTex = null; }
      if (sp2.userData.ownTex) { t2.dispose(); sp2.userData.ownTex = null; }
    },
  };
  return D;
}
function splitSheet(name, size, cy) {
  const S = fxSheet(name, 6, 4, FX_N[name] || 24), F = fxDuo(S), sp = F.sp;
  F.center(0.5, cy);
  const g = new THREE.Group(); g.add(sp);
  let w0 = size, h0 = size;
  const place = () => {   // 每幀：依鏡頭角度把 sprite 往鏡頭拉、等比縮小
    _fxW.copy(g.position); _fxV.copy(camera.position).sub(_fxW);
    const D = _fxV.length() || 1, sinP = Math.max(0.2, Math.min(1, _fxV.y / D)), cosP = Math.sqrt(1 - sinP * sinP);
    const d = Math.min(D * 0.6, h0 * cy * cosP / sinP + 0.25), k = (D - d) / D;
    sp.position.copy(_fxV).multiplyScalar(d / D);
    sp.scale.set(w0 * k, h0 * k, 1);
  };
  return {
    g, S,
    frame(f, loop) { F.frame(f, loop); place(); },
    size(w, h) { w0 = w; h0 = h; place(); },
    opacity(a) { F.opacity(a); },
    noDepth() { F.noDepth(); },   // 很大的特效（星隕）：整張蓋在最上面
    dispose() { F.dispose(); },
  };
}
function sheetFx(name, follow, dur, size, fps = 12, cy = 0.3) {   // 循環播放、跟著主角（主角在龍捲風中心）
  const L = splitSheet(name, size, cy);
  return addFx(L.g, dur, (o, k) => {
    o.position.set(follow.x, 0, follow.z);
    L.frame((k * dur * fps) % L.S.n, true);
    const grow = Math.min(1, k / 0.12), fade = k < 0.85 ? 1 : (1 - k) / 0.15;
    L.size(size * (0.7 + 0.3 * grow), size * grow); L.opacity(fade);
    if (k >= 1) L.dispose();
  });
}
// 序列圖特效（只播一次）：cy = 地面點在貼圖由下往上的比例
function sheetOnce(name, at, dur, size, cy = 0.1, f0 = 0, slowIn = null, opt = {}) {   // slowIn=[秒, 格]：前段放慢（例如隕石落下）；opt.size2＝慢段之後改用的大小，opt.noDepth＝整張不被地面切
  const L = splitSheet(name, size, cy);
  L.g.position.set(at.x, 0, at.z); L.size(size, size); if (opt.noDepth) L.noDepth();
  return addFx(L.g, dur, (o, k) => {
    let fr;
    if (slowIn) { const t = k * dur, [ts, fs] = slowIn; fr = t < ts ? t / ts * fs : fs + (t - ts) / (dur - ts) * (L.S.n - fs); }
    else fr = f0 + k * (L.S.n - f0);
    fr = Math.min(L.S.n - 1, fr); L.frame(fr);
    if (opt.size2 && slowIn) { const z = fr >= slowIn[1] ? opt.size2 : size; L.size(z, z); }
    L.opacity(k < 0.9 ? 1 : (1 - k) / 0.1);
    if (k >= 1) L.dispose();
  });
}
// 即時粒子招式特效（skillfx.js）
const skFx = (name, at, opt = {}) => skillFx(name, { addFx, camera, renderer, at, ...opt });
// 浮在空中的序列圖（只播一次）：中心點在 pos（含高度），一般深度
function floatFx(name, pos, dur, size) {
  const S = fxSheet(name, 6, 4, FX_N[name] || 24), F = fxDuo(S), sp = F.sp;
  F.center(0.5, 0.5); sp.scale.set(size, size, 1); sp.position.copy(pos);
  return addFx(sp, dur, (o, k) => {
    F.frame(Math.min(S.n - 1, k * S.n));
    F.opacity(k < 0.85 ? 1 : (1 - k) / 0.15);
    if (k >= 1) F.dispose();
  });
}
// 有方向的序列圖（只播一次）：跟著主角，依面向在螢幕上旋轉；圖中前端朝右、在 x=cx 處
function dirFx(name, p, dur, size, cx = 0.8, y = 0.9) {
  const S = fxSheet(name, 6, 4, FX_N[name] || 24), F = fxDuo(S), sp = F.sp;
  F.center(cx, 0.5); sp.scale.set(size, size, 1);
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  return addFx(sp, dur, (o, k) => {
    F.frame(Math.min(S.n - 1, k * S.n));
    const fw = forward(p);
    o.position.set(p.pos.x, y, p.pos.z);
    a.set(p.pos.x, y, p.pos.z).project(camera); b.set(p.pos.x + fw.x, y, p.pos.z + fw.z).project(camera);
    F.rotation(Math.atan2((b.y - a.y) * innerHeight, (b.x - a.x) * innerWidth));
    F.opacity(k < 0.85 ? 1 : (1 - k) / 0.15);
    if (k >= 1) F.dispose();
  });
}
// 劍士格擋：盾前半透明藍色能量盾（Gemini 序列圖循環），側身時變窄
function updateBlockShield(p, dt) {
  const on = p.key === 'knight' && p.state === 'block' && isAlivePlayer(p);
  if (!on || p.blockFx) return;
  const B = p.blockFx = { a: 0, off: false };
  skFx('dShield', p.pos, { R: 1.4, rot: p.facing, follow: p.pos, rotFn: () => p.facing, tick: (U, t, o, d = 0) => {   // 放開格擋就淡出收掉
    const hold = !B.off && p.state === 'block' && isAlivePlayer(p);
    B.a += ((hold ? 1 : 0) - B.a) * Math.min(1, d * 14); U.uTo.value.x = B.a;
    if (!hold && B.a < 0.03) { if (p.blockFx === B) p.blockFx = null; return t === 0 ? undefined : false; }
  } });
}
// 完美格擋：盾前爆出金色火花和衝擊波
function perfectBlockFx(p) {
  if (!p || !p.pos) return;
  const fw = forward(p);
  skFx('dPerfect', new THREE.Vector3(p.pos.x + fw.x * 0.9, 0, p.pos.z + fw.z * 0.9), { R: 2.0 });
}
// 盾擊衝鋒序列圖：跟著主角，依衝刺方向在螢幕上旋轉（圖中盾牌朝右、在 x=0.8 處）
function bashFx(p, dur, r) { return skFx('bash', p.pos, { R: r, dur, follow: p.pos, rot: p.facing, rotFn: () => p.facing }); }
// 旋風（跟著玩家轉）
function whirl(follow, dur) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(new THREE.RingGeometry(1.4 + i * 0.55, 2.0 + i * 0.55, 28, 1, i * 1.3, 2.4), addMat(i % 2 ? '#bfe9ff' : '#ffffff', 0.8));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.3 + i * 0.32; g.add(m);
  }
  const tw = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 1.2, 3, 24, 1, true), addMat('#9fd8ff', 0.25)); tw.position.y = 1.5; g.add(tw);
  return addFx(g, dur, (o, k, dt) => {
    o.position.set(follow.x, 0, follow.z); o.rotation.y -= dt * 22;
    o.children.forEach(m => (m.material.opacity = 0.8 * (k < 0.8 ? 1 : (1 - k) / 0.2)));
  });
}

// ---- 位移技能與大招 ----
function holySword(target, dur) {
  const g = new THREE.Group();
  const blade = new THREE.Mesh(new THREE.BoxGeometry(1.0, 7.5, 0.25), addMat('#fff6c8', 0.95));
  const glow = new THREE.Mesh(new THREE.BoxGeometry(2.4, 8.5, 0.7), addMat('#ffd04d', 0.35));
  const guard = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.5, 0.5), addMat('#ffe066', 0.95));
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.8, 8), addMat('#ffd04d', 0.95));
  const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW_TEX, color: '#ffd04d', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); fl.scale.setScalar(9); g.add(fl);
  blade.position.y = 0; glow.position.y = 0; guard.position.y = 3.9; hilt.position.y = 4.9;
  g.add(blade, glow, guard, hilt);
  return addFx(g, dur, (o, k) => { o.position.set(target.x, 3.75 + (1 - k * k) * 18, target.z); o.rotation.y += 0.05; if (Math.random() < 0.8) burst(new THREE.Vector3(target.x + rand(-0.5, 0.5), o.position.y + rand(-3, 3), target.z), '#ffe066', 1, 1, 1.5, 0); });
}
// 星隕風暴各技能等級單顆倍率（Lv1～2 不動；Lv3/Lv5 顆數增至 14/18 顆時收斂單顆倍率並固定直擊半徑 2.0，避免對大型 Boss 疊加過高）
const STORM_LV_MUL = [1, 0.90, 0.90, 0.68, 0.68, 0.48];
// ---------- 新攻擊招（2026-12-19）：特效影片還沒做好前先用程式特效頂著 ----------
const fxSheetReady = (name) => !!FX_N[name];
function nearestFoe(pt, r, skip = null) {
  let best = null, bd = r;
  for (const e of enemies) { if (!e.alive || e.hidden || e.state === 'spawn' || (skip && skip.has(e))) continue; const d = Math.hypot(e.pos.x - pt.x, e.pos.z - pt.z) - e.radius; if (d < bd) { bd = d; best = e; } }
  return best;
}
function startFlameScar(pl, f, m, s3, aw) {   // 烈焰劍痕：先瞬斬重擊＋長條燃燒區（每 0.5 秒燒傷＋緩速）
  const from = pl.pos.clone(), len = FLAME_LEN, w = FLAME_W * (s3 ? 1.3 : 1), dur = s3 ? 5 : 4, col = aw ? '#7fd4ff' : '#ff7a2e';
  const slowDur = aw ? 2.0 : s3 ? 1.5 : 1.0, tickMul = aw ? 0.36 : 0.30;
  AU.sfx('boom'); if (isLocal(pl)) { shake = Math.max(shake, 0.28); stopFrame(0.04); }
  if (BETA && SP.isActive()) SP.onPlayerHit(from.clone().addScaledVector(f, len * 0.45), len * 0.5, m, f, true);
  // 瞬斬首段傷害（即使 Boss 移動也能穩定打中並上緩速）
  for (const e of enemies) {
    if (!e.alive || e.hidden) continue;
    const dx = e.pos.x - from.x, dz = e.pos.z - from.z, along = dx * f.x + dz * f.z, side = Math.abs(dx * f.z - dz * f.x);
    if (along > -0.5 && along < len + e.radius && side < w + e.radius) damageEnemy(e, 1.25 * m, { kb: 0.5, slow: slowDur, skill: true, sid: 'flame', color: aw ? '#bfe6ff' : '#ffb066', pl });
  }
  skFx('flame', from, { R: w, x: len, rot: Math.atan2(f.x, f.z), tier: aw ? 2 : s3 ? 1 : 0, dur });
  const ticks = Math.round(dur / 0.5);
  for (let t = 1; t <= ticks; t++) later(t * 0.5, () => {
    if (!plAlive(pl)) return;
    for (const e of enemies) {
      if (!e.alive || e.hidden) continue;
      const dx = e.pos.x - from.x, dz = e.pos.z - from.z, along = dx * f.x + dz * f.z, side = Math.abs(dx * f.z - dz * f.x);
      if (along > -0.5 && along < len + e.radius && side < w + e.radius) damageEnemy(e, tickMul * m, { kb: 0, slow: slowDur, skill: true, sid: 'flame', color: aw ? '#bfe6ff' : '#ffb066', pl });
    }
  });
}
function startChain(pl, m, s3, aw) {   // 雷光鎖鏈：跳 4／5／6 隻，爆擊率加倍，小機率暈眩；單體（打 Boss 無其他怪可跳）觸發連續聚雷落雷
  const n = aw ? 6 : s3 ? 5 : 4, hit = new Set(), col = aw ? '#ffe066' : '#c9a8ff';
  let from = pl.pos.clone().setY(1.2), cur = nearestFoe(pl.pos, 11);
  if (!cur) { flash(from, col, 1.6, 0.3); return; }
  const first = cur;
  AU.sfx('thunder');
  let jumps = 0;
  for (let k = 0; k < n && cur; k++) {
    const e = cur, a = from.clone(), b = new THREE.Vector3(e.pos.x, 1, e.pos.z);
    hit.add(e); jumps++;
    later(k * 0.08, () => {
      if (!plAlive(pl)) return;
      const ft = aw ? 2 : s3 ? 1 : 0;
      skFx('link', a, { to: b, tier: ft }); skFx('zap', e.pos, { R: k === 0 ? 2.3 : 1.8, tier: ft });   // 雷光鎖鏈：目標之間真的連著閃電
      if (e.alive) {
        if (k === 0 && isLocal(pl)) stopFrame(0.035);
        damageEnemy(e, (k === 0 ? 1.85 : 1.25) * m, { critAdd: pl.crit, stun: Math.random() < (aw ? 0.35 : 0.2) ? 0.8 : 0, kb: 0.25, skill: true, sid: 'chain', color: col, pl });
      }
    });
    from = b; cur = nearestFoe(e.pos, 6.5, hit);
  }
  // 單體聚雷：場上無其他可跳敵人時（特別是單挑 Boss），追加第 2 道落雷（覺醒再追加第 3 道）
  if (jumps === 1 && first) {
    const extras = aw ? [0.70, 0.60] : [0.70];
    extras.forEach((em, idx) => later(0.18 + idx * 0.16, () => {
      if (!plAlive(pl) || !first.alive) return;
      const b = new THREE.Vector3(first.pos.x, 1, first.pos.z);
      skFx('link', b.clone().setY(11), { to: b, tier: aw ? 2 : 0 }); skFx('zap', first.pos, { R: 2.3, tier: aw ? 2 : 0 });
      AU.sfx('thunder');
      damageEnemy(first, em * m, { critAdd: pl.crit, stun: Math.random() < (aw ? 0.3 : 0.15) ? 0.6 : 0, kb: 0.2, skill: true, sid: 'chain', color: col, pl });
    }));
  }
  if (isLocal(pl)) shake = Math.max(shake, 0.22);
}
function startVortex(pl, at, m, r, s3, aw) {   // 星塵漩渦：3 秒吸怪＋每 0.5 秒傷害與緩速；覺醒結束時強力爆炸
  const R0 = AOE_R.vortex * r * (s3 ? 1.15 : 1), pull = s3 ? 2.6 : 1.8, col = aw ? '#ffd04d' : '#9a7cff', dur = 3;
  skFx('vortex', at, { R: R0, tier: aw ? 2 : s3 ? 1 : 0, dur });
  if (BETA && SP.isActive()) SP.onPlayerHit(at, R0, m, null, true);
  const tl = telegraph(at, R0, 0.4); tl.friendly = true; tl.g.children.forEach(c => c.material.color.set(col));
  addFx(new THREE.Group(), dur, (o, k, dt) => {   // 每幀把怪往中心拉（Boss 不吸；合作時只由主機算位置）
    if (!plAlive(pl) || k >= 1 || !(dt > 0) || isNetGuest()) return;
    for (const e of near(at, R0 + 1)) { if (e.boss) continue; const dx = at.x - e.pos.x, dz = at.z - e.pos.z, L = Math.hypot(dx, dz) || 1; if (L > 0.6) { const s = Math.min(L - 0.5, pull * dt); e.pos.x += dx / L * s; e.pos.z += dz / L * s; } }
  });
  for (let t = 1; t <= 6; t++) later(t * 0.5, () => {
    if (!plAlive(pl)) return;
    for (const e of near(at, R0)) damageEnemy(e, 0.42 * m, { kb: 0, slow: 1.0, skill: true, sid: 'vortex', color: aw ? '#ffe066' : '#d9c8ff', pl });
  });
  if (aw) later(dur, () => { if (!plAlive(pl)) return; lightFlash(at, '#ffd04d', 40, 0.4); shockwave(at, '#ffd04d', R0 * 1.3, 1.4, 0.45); AU.sfx('boom'); if (isLocal(pl)) { shake = Math.max(shake, 0.3); stopFrame(0.04); }
    for (const e of near(at, R0 * 1.2)) damageEnemy(e, 1.40 * m, { kb: 1.2, skill: true, sid: 'vortex', color: '#ffe066', pl }); });
}
function startUltStorm(center, lv = 1, extra = 0, pl = player) {
  const n = (lv >= 5 ? 9 : lv >= 3 ? 7 : 5) + extra, m = P.skillDmg(lv) * (STORM_LV_MUL[lv] ?? 0.65), aw = lv >= 5, sc = aw ? '#ffd04d' : '#c58cff', ms = aw ? 2.4 : lv >= 3 ? 1.8 : 1.3;
  const R = 5 * P.skillRad(lv);   // 法陣範圍＝傷害範圍：圈內每顆星隕落地都會被波及，正中星隕再多一段傷害
  magicCircle(center, '#c58cff', R, 3.2); magicCircle(center, '#ffffff', R * 0.52, 3.2);
  for (let k = 0; k < n; k++) {
    later(0.25 + k * 2.4 / n, () => {
      if (!plAlive(pl)) return;
      const a = rand(0, 7), d = Math.sqrt(Math.random()) * 4.5 * P.skillRad(lv);
      const pt = new THREE.Vector3(center.x + Math.cos(a) * d, 0, center.z + Math.sin(a) * d);
      const tl = telegraph(pt, 2.5, 1.3); tl.friendly = true; tl.g.children.forEach(c => c.material.color.set(sc));
      skFx('storm', pt, { R: aw ? 3.4 : lv >= 3 ? 3.0 : 2.7, tier: aw ? 2 : lv >= 3 ? 1 : 0 });   // 1.3 秒落地，對準落地傷害
      later(1.3, () => {
        if (!plAlive(pl)) return;
        
        AU.sfx('thunder'); lightFlash(pt, '#c58cff', 35, 0.3);
        burst(pt.clone().setY(0.5), '#e3c2ff', 18, 7, 1.6); if (isLocal(pl)) shake = Math.max(shake, 0.35);
        const hit = new Set(near(pt, 2.5));
        for (const e of near(center, R)) damageEnemy(e, (hit.has(e) ? 1.27 : 0.5) * m, { color: aw ? '#ffe066' : '#e3c2ff', kb: hit.has(e) ? 0.9 : 0, slow: 1, skill: true, sid: 'storm', pl });
      });
    });
  }
}

// ================= 招牌能力：每個轉職從一轉起就有一個看得見的特色 =================
// p.sg.v：聖騎士＝護盾剩餘比例 0～1；狂戰士＝怒氣 0～1，大於 1 是狂暴中；元素大法師＝元素球 0～3；星辰祭司＝守護星充能 0～1
const SIG = { shieldCd: 10, shieldPct: [0.16, 0.21], rageHits: 16, rageDur: 6, starCd: 4.5, starHeal: [0.018, 0.02125] };
const sigTier = (p) => (p.advT >= 2 ? 1 : 0);
function sigRage(p) {   // 狂戰士：打中累積怒氣；狂暴中打中回血（每 0.25 秒最多一次）
  if (isNetGuest() || state !== 'play' || !isAlivePlayer(p)) return;
  if (p.sg.v > 1) { if (p.sg.t <= 0) { p.sg.t = 0.25; const n = Math.round(p.maxHp * 0.021); if (p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + n); } return; }
  if (p.sg.t > 0) return;
  p.sg.t = 0.12; p.sg.v = Math.min(1, p.sg.v + 1 / SIG.rageHits);
  if (p.sg.v >= 0.999) { p.sg.v = 2; sigFx(p, 'rage', p.pos); }
}
// 法師轉職後的魔法護盾，吸收最大血量 [一轉 Lv20, 二轉 Lv35]（星辰祭司會自動補血，護盾較薄）；每 12 秒補滿一層，閃現後立刻補滿
const MSH = { cd: 12, pct: { elem: [0.15, 0.15], star: [0.08, 0.08] } };
const mshPct = (p) => (p.key === 'mage' && MSH.pct[p.adv] ? MSH.pct[p.adv][sigTier(p)] : 0);
function mageShield(p) { if (!mshPct(p) || isNetGuest() || !isAlivePlayer(p)) return; p.msh = 1; p.mshT = MSH.cd; }
function mageAbsorb(p, d) {
  if (p.key !== 'mage' || !(p.msh > 0) || d <= 0) return d;
  const cap = p.maxHp * mshPct(p), left = p.msh * cap - d;
  if (p.msh >= 1) p.mshT = MSH.cd;   // 滿盾第一次被打到才開始算 12 秒，之後被擦到不重算
  if (left > 0) { p.msh = left / cap; return 0; }
  p.msh = 0; ring(p.pos, '#9fd8ff', 2.2, 0.35); floatText('護盾破了', p.pos, 'info');
  return Math.round(-left);
}
function sigAbsorb(p, d) {   // 聖騎士：聖光護盾先吸收，破掉時反擊
  if (p.adv !== 'paladin' || !(p.sg.v > 0)) return d;
  const cap = p.maxHp * SIG.shieldPct[sigTier(p)], left = p.sg.v * cap - d;
  if (left > 0) { p.sg.v = left / cap; return 0; }
  p.sg.v = 0; p.sg.t = SIG.shieldCd; sigFx(p, 'holy', p.pos);
  for (const e of near(p.pos, 3.8)) damageEnemy(e, 1.6, { color: '#ffe066', kb: 1.2, stun: 0.6, skill: true, pl: p });
  return Math.round(-left);
}
function sigFx(p, s, at) {
  const c = at.clone().setY(0);
  if (s === 'holy') { skFx('aWave', c, { R: 3.9, th: HERO_COL.holy }); ring(c, '#ffe066', 3.8, 0.4); floatText('聖光反擊！', p.pos, 'info'); AU.sfx('perfect'); }
  else if (s === 'shield') { ring(c, '#ffe28a', 1.9, 0.35); floatText('聖光護盾', p.pos, 'info'); }
  else if (s === 'rage') { ring(c, '#ff5a3c', 3.0, 0.45); burst(new THREE.Vector3(c.x, 1.1, c.z), '#ff7a3c', 22, 6, 1.3); floatText('狂暴！', p.pos, 'info'); AU.sfx('cast_roar'); if (isLocal(p)) edgeFlash('#ff5a3c'); }
  else if (s === 'elem') { skFx('aWave', c, { R: 3.9, th: HERO_COL.elem }); ring(c, '#8fe0ff', 3.2, 0.45); ring(c, '#c58cff', 2.2, 0.55); burst(new THREE.Vector3(c.x, 1, c.z), '#ffb066', 20, 6, 1.3); floatText('元素爆發！', p.pos, 'info'); AU.sfx('boom'); if (isLocal(p)) shake = Math.max(shake, 0.2); }
  else if (s === 'star') {   // 守護星飛向敵人
    const m = sigSprite('star', '#9a5cff', 1.3), a = new THREE.Vector3(p.pos.x, 2.3, p.pos.z), b = c.clone().setY(1);
    addFx(m, 0.26, (o, k) => { o.position.lerpVectors(a, b, k); o.material.rotation = k * 8; }); later(0.26, () => { if (state === 'play') skFx('bPop', b, { R: 1.1, th: '#d9b8ff' }); }); AU.sfx('bolt');
  }
  if (isNetHost() && !net.inRemoteFx) netEmit('fx', { k: 'sig', s, who: p === player ? 0 : 1, x: +c.x.toFixed(1), z: +c.z.toFixed(1) });
}
const sigTexes = {};
function sigTex(kind, c) {   // 專用貼圖：實色＋描邊，淺色地面也看得清楚（共用，不隨角色釋放）
  const key = kind + c; if (sigTexes[key]) return sigTexes[key];
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'), gr = (r0, r1, cy, st) => { const q = x.createRadialGradient(64, cy, r0, 64, cy, r1); st.forEach(([k, v]) => q.addColorStop(k, v)); return q; };
  if (kind === 'flame' || kind === 'flameR') {
    if (kind === 'flameR') { x.translate(128, 0); x.scale(-1, 1); }   // Sprite 不能用負縮放翻面，另畫一張鏡像
    x.translate(8, 8); x.scale(0.875, 0.875); x.shadowColor = c; x.shadowBlur = 12;   // 柔邊
    x.beginPath(); x.moveTo(72, 2); x.bezierCurveTo(70, 30, 104, 50, 102, 88); x.bezierCurveTo(100, 114, 84, 126, 64, 126); x.bezierCurveTo(42, 126, 26, 112, 26, 86); x.bezierCurveTo(26, 70, 36, 60, 40, 46); x.bezierCurveTo(46, 58, 50, 62, 54, 62); x.bezierCurveTo(52, 38, 58, 18, 72, 2);
    x.fillStyle = gr(2, 92, 104, [[0, '#fff0a0'], [0.2, '#ffc23a'], [0.45, c], [0.8, c], [1, c + '30']]); x.fill();
  } else if (kind === 'star') {
    x.fillStyle = gr(10, 64, 64, [[0, c], [0.55, c + '66'], [1, c + '00']]); x.fillRect(0, 0, 128, 128);
    x.beginPath(); for (let k = 0; k < 10; k++) { const q = k * Math.PI / 5 - Math.PI / 2, L = k % 2 ? 17 : 46; x[k ? 'lineTo' : 'moveTo'](64 + Math.cos(q) * L, 66 + Math.sin(q) * L); } x.closePath();
    x.lineJoin = 'round'; x.lineWidth = 6; x.strokeStyle = '#ffffff'; x.stroke(); x.fillStyle = gr(2, 40, 62, [[0, '#ffffff'], [0.4, c], [1, c]]); x.fill();
  } else {
    x.fillStyle = gr(20, 64, 64, [[0, c], [0.5, c + '80'], [1, c + '00']]); x.fillRect(0, 0, 128, 128);
    x.beginPath(); x.arc(64, 64, 33, 0, 7); { const q = x.createRadialGradient(54, 52, 3, 64, 64, 34); q.addColorStop(0, '#ffffff'); q.addColorStop(0.35, c); q.addColorStop(0.75, c); q.addColorStop(1, '#' + new THREE.Color(c).multiplyScalar(0.55).getHexString()); x.fillStyle = q; } x.fill(); x.lineWidth = 2.5; x.strokeStyle = '#ffffffcc'; x.stroke(); x.beginPath(); x.arc(54, 53, 9, 0, 7); x.fillStyle = '#ffffffd0'; x.fill();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return sigTexes[key] = t;
}
const sigSprite = (kind, c, sc) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: sigTex(kind, c), transparent: true, depthWrite: false })); o.scale.setScalar(sc); return o; };
function makeSig(p) {
  const g = new THREE.Group(), k = g.userData.k = [], put = (o) => { g.add(o); k.push(o); };
  if (p.adv === 'paladin') {   // 底色只畫背面，才不會把臉蓋灰
    const geo = new THREE.IcosahedronGeometry(1.75, 1);
    put(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffcf3a', transparent: true, opacity: 0.4, side: THREE.BackSide, depthWrite: false })));
    put(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.9, depthWrite: false })));
    k.forEach(o => { o.position.y = 1.3; });
  } else if (p.adv === 'berserker') for (let i = 0; i < 14; i++) put(sigSprite(i % 2 ? 'flameR' : 'flame', ['#ff2f14', '#ff5a1c', '#ff7a20'][i % 3], 1));
  else (p.adv === 'elem' ? [['orb', '#ff7a2e'], ['orb', '#3fb8ff'], ['orb', '#a45cff']] : [['star', '#9a5cff'], ['star', '#ffb81e']]).forEach(([a, c]) => put(sigSprite(a, c, 1)));
  p.a.root.add(g); return g;
}
function updateSig(p, dt) {
  if (!p.adv) return;
  const s = p.sg, live = state === 'play' && isAlivePlayer(p), t = sigTier(p);
  s.t = Math.max(0, s.t - dt); s.a += dt;
  if (live && !isNetGuest()) {
    if (p.adv === 'paladin' && s.v <= 0 && s.t <= 0) { s.v = 1; sigFx(p, 'shield', p.pos); }
    else if (p.adv === 'berserker' && s.v > 1) { s.v -= dt / SIG.rageDur; if (s.v <= 1) s.v = 0; }
    else if (p.adv === 'star') {
      s.v = Math.min(1, s.v + dt / SIG.starCd);
      const e = s.v >= 1 ? nearestEnemy(11, p) : null;
      if (e) {
        s.v = 0; sigFx(p, 'star', e.pos); later(0.26, () => { if (state === 'play' && e.alive) damageEnemy(e, 1.5 + 0.4 * t, { color: '#e3c2ff', kb: 0.3, pl: p }); });
        for (const o of players) if (isAlivePlayer(o) && o.hp < o.maxHp && Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z) < 9) heal(Math.round(o.maxHp * SIG.starHeal[t]), o);
      }
    }
  }
  if (!s.g) s.g = makeSig(p);
  const g = s.g, k = g.userData.k; g.visible = live; if (!live) return;
  if (p.adv === 'paladin') { g.visible = s.v > 0; k[1].rotation.y = k[0].rotation.y = s.a * 0.6; k[1].material.opacity = 0.3 + 0.65 * s.v; k[0].material.opacity = 0.15 + 0.3 * s.v; }
  else if (p.adv === 'berserker') {
    const on = s.v > 1, amt = on ? 1 : s.v;
    k.forEach((o, i) => { const u = (s.a * (on ? 1.5 : 0.8) + i / k.length) % 1, a = i * 2.4 + s.a * 0.7, rr = on ? 1.12 : 0.95; o.visible = i < Math.ceil(amt * k.length); o.position.set(Math.cos(a) * rr, (on ? 0.75 : 0.4) + u * (on ? 1.9 : 0.8), Math.sin(a) * rr); { const z = (on ? 1.3 : 0.6) * (1 - u * 0.55); o.scale.set(z * 0.72, z * (1.1 + 0.2 * Math.sin(s.a * 14 + i * 2)), 1); } o.material.opacity = (on ? 0.95 : 0.8) * (1 - u * u); });
  } else if (p.adv === 'elem') k.forEach((o, i) => { const full = s.v >= 3, a = s.a * (full ? 5 : 2.2) + i * 2.094; o.visible = i < s.v; o.position.set(Math.cos(a) * 1.65, 1.7 + 0.12 * Math.sin(s.a * 3 + i), Math.sin(a) * 1.65); o.scale.setScalar(full ? 1.65 : 1.3); });
  else k.forEach((o, i) => { const a = s.a * 1.8 + i * Math.PI; o.position.set(Math.cos(a) * 1.65, 2.1 + 0.15 * Math.sin(s.a * 2.4 + i), Math.sin(a) * 1.65); o.scale.setScalar(1 + 0.6 * s.v); o.material.rotation = s.a * (i ? -1.2 : 1.2); });
}

// ================= 攻擊與技能 =================
function doAttack(pl = player, inp = pl?.input) {
  if (!pl) return;
  if (BETA && (SP.isAttackLocked() || SP.isBlocking())) return;
  const p = pl;
  const sp = (1 + (p.aspd || 0) / 100) * (p.adv === 'berserker' && p.sg.v > 1 ? 1.3 : 1);   // 狂暴：攻速 +30%
  p.lunge = 0;
  if (p.key === 'knight') {
    const t = faceTarget(7.5, p);
    const third = p.combo % 3 === 2;
    if (t) {
      const d = Math.hypot(t.pos.x - p.pos.x, t.pos.z - p.pos.z);
      p.lunge = clamp(d - 1.6 - t.radius, 0, 2.6);
      if (third && d > 1.7 + t.radius) p.lunge = Math.max(p.lunge, 0.7);
    } else {
      if (inp && Math.hypot(inp.mx, inp.mz) > 0.15) p.facing = Math.atan2(inp.mx, inp.mz);
      if (third) p.lunge = 0.7;
    }
    const name = p.c.anim.combo[p.combo % 3];
    p.dur = p.a.play(name, { loop: false, speed: 2.05 * sp, fade: 0.05 });
    p.mult = [1, 1.1, 1.35][p.combo % 3]; AU.sfx(p.combo % 3 === 2 ? 'swing3' : 'swing', 0.06);
  } else {
    faceTarget(13, p);
    p.dur = p.a.play('Spellcast_Shoot', { loop: false, speed: 2.0 * sp, fade: 0.06 });
    p.mult = 1; AU.sfx('bolt', 0.08);
  }
  p.hitDone = false; p.queued = false;
  setState(p, 'attack');
  if (net.active && isLocal(p) && !net.inRemoteFx) {
    netSend('act', { kind: 'attack', k: p.combo, x: +p.pos.x.toFixed(2), z: +p.pos.z.toFixed(2), r: +p.facing.toFixed(2) }, { reliable: true });
  }
}
const HERO_COL = { knight: '#2f8cff', third: '#ffb81e', holy: '#ffc83a', bolt: '#3fa8ff', star: '#8f7bff', elem: '#ff8a2a' };
const boltCol = (p) => gearTrail(p) || (p && p.adv === 'star' ? HERO_COL.star : HERO_COL.bolt);
function attackHit(pl = player) {
  const p = pl;
  if (p.key === 'knight') {
    const f = forward(p); const hitSet = new Set();
    const third = p.combo % 3 === 2;
    skFx('aSlash', p.pos, { R: third ? 4.3 : 3.7, rot: p.facing, arc: Math.PI * (third ? 0.95 : 0.76), combo: p.combo % 3, th: gearTrail(p) || (third ? HERO_COL.third : HERO_COL.knight), follow: p.pos });
    for (const e of enemies) {
      if (!e.alive || e.state === 'spawn') continue;
      const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz);
      // 普攻範圍：正前方左右各約 68 度（貼身 1.1m 內一定打得到）
      const front = (dx * f.x + dz * f.z) / (d || 1) > Math.cos(Math.PI * 0.38);
      if (d < (third ? 4.0 : 3.5) + e.radius && (front || d < e.radius + 1.1)) { damageEnemy(e, p.mult, { basic: true, heavy: third, pl: p }); hitSet.add(e); }
    }
    if (BETA && SP.isActive()) SP.onPlayerHit(p.pos.clone().addScaledVector(f, 1.8), third ? 2.8 : 2.3, p.mult, f, false);
    if (third) {
      const c = p.pos.clone().addScaledVector(f, 1.5);
      if (p.adv === 'paladin' && p.advT >= 2) {   // 光輝聖騎士：第 3 刀升級成大聖光波
        skFx('aWave', c, { R: 3.9, th: HERO_COL.holy });
        for (const e of near(c, 3.8)) { damageEnemy(e, hitSet.has(e) ? 0.85 : 0.95, { color: '#ffe066', kb: 0.4, basic: true, pl: p }); hitSet.add(e); }
      } else {                                    // 全劍士第 3 刀小範圍震波
        skFx('aWave', c, { R: 2.7, th: gearTrail(p) || HERO_COL.third });
        for (const e of near(c, 2.8)) {
          if (e.state === 'spawn') continue;
          if (!hitSet.has(e)) { damageEnemy(e, 0.85, { color: '#ffe8a0', kb: 0.4, basic: true, pl: p }); hitSet.add(e); }
          else damageEnemy(e, 0.15, { color: '#ffe8a0', kb: 0.2, basic: true, pl: p });
        }
      }
    }
    if (hitSet.size > 0) {
      if (isLocal(p)) {
        shake = Math.max(shake, third ? 0.14 : 0.08);
        if (third) stopFrame(0.06);
      }
      // 劍士普攻續航：只有第 3 刀命中時回血一次（0.5% 最大生命，第 1、2 刀不回）
      if (third && !isNetGuest() && p.hp > 0 && p.hp < p.maxHp) {
        const gain = Math.max(1, Math.round(p.maxHp * 0.005));
        const before = p.hp;
        p.hp = Math.min(p.maxHp, p.hp + gain);
        const real = Math.round(p.hp - before);
        if (real > 0) floatText('+' + real, p.pos, 'heal');
      }
    }
  } else {
    const t = nearestEnemy(14, p);
    shootBolt(t, p);
  }
}
function shootBolt(target, pl = player) {
  const p = pl, f = forward(p);
  const th = boltCol(p), m = bossShotMesh(th, 0.95); m.rotation.y = p.facing;
  m.position.set(p.pos.x + f.x * 0.8, 1.3, p.pos.z + f.z * 0.8);
  scene.add(m); skFx('bCast', new THREE.Vector3(p.pos.x + f.x * 0.7, 0, p.pos.z + f.z * 0.7), { R: 0.62, rot: p.facing, dur: 0.28, th });
  projectiles.push({ m, th, friendly: true, owner: p, v: f.multiplyScalar(17), target, life: 1.2, mult: p.mult, color: '#9fe8ff', pierce: p.adv === 'star' ? 1 : 0, hit: new Set() });
}

// 技能瞄準：拖曳方向（螢幕）→ 世界方向；沒拖曳就用搖桿方向或目前面向
const AIMED = { bash: 'line', fire: 'point', leap: 'point', blink: 'point', judge: 'point', storm: 'point', crush: 'line', flame: 'line', vortex: 'point' };
const AOE_R = { fire: 2.8, leap: 3.8, blink: 0.9, judge: 4.5, storm: 5, vortex: 3.4 };
const RANGE = { leap: 9, blink: 8, judge: 8, storm: 10, vortex: 9 };
const CRUSH_LEN = 4.2, CRUSH_W = 1.6, FLAME_LEN = 9, FLAME_W = 1.3;   // 破甲重斬（前方短距）、烈焰劍痕（長條）的範圍
const SELF_R = { spin: 3.7, nova: 4.2, roar: 2.5, heal: 2.5, chain: 11 };
const BASH_PATH_R = 2.6;
let aimSkillId = '';
function aimInfo(aim, id = '', pl = player, inp = pl?.input) {
  aimSkillId = id;
  if (!pl) return { dir: new THREE.Vector3(0, 0, 1), power: 0.6, target: new THREE.Vector3() };
  const p = pl;
  let dir, power = 0.6;
  if (aim && aim.len > 14) { dir = new THREE.Vector3(aim.dx / aim.len, 0, aim.dy / aim.len); power = clamp(aim.len / 90, 0, 1); }
  else if (inp && Math.hypot(inp.mx, inp.mz) > 0.15) dir = new THREE.Vector3(inp.mx, 0, inp.mz).normalize();
  else dir = forward(p);
  if (!Number.isFinite(dir.x) || !Number.isFinite(dir.z) || dir.lengthSq() < 1e-6) { dir = forward(p); if (!Number.isFinite(dir.x) || !Number.isFinite(dir.z)) { p.facing = 0; dir = new THREE.Vector3(0, 0, 1); } }   // 防呆：瞄準方向無效就用面向
  if (!Number.isFinite(power)) power = 0.6;
  const target = p.pos.clone().addScaledVector(dir, 2.5 + power * ((RANGE[aimSkillId] || 9.5) - 2.5));
  const L = Math.hypot(target.x, target.z); if (L > curArena) target.multiplyScalar(curArena / L);
  return { dir, power, target };
}
// 技能等級：SD 傷害倍率、SR 範圍倍率、S3 強化（Lv3）、AW 覺醒（Lv5）
const SD = (pl = player) => P.skDmg(pl.skill, pl.slv || 1), SR = (pl = player) => P.skillRad(pl.slv || 1);
const S3 = (pl = player) => P.skS3(pl.skill, pl.slv || 1), AW = (pl = player) => P.skAw(pl.skill, pl.slv || 1);
const near = (pt, r) => enemies.filter(e => e.alive && !e.hidden && Math.hypot(e.pos.x - pt.x, e.pos.z - pt.z) < r + e.radius);
function castSkill(i, aim, pl = player, inp = pl?.input) {
  if (!pl) return true;
  if (BETA && (SP.isAttackLocked() || SP.isBlocking())) return true;
  const p = pl, sk = p.c.skills[i];
  if (!sk || p.cds[i] > 0 || !isAlivePlayer(p)) return true;
  if (!(p.sl[sk.id] > 0)) return true;   // 還沒學會（大招 Lv7）：按鈕已鎖
  if (['skill', 'dodge', 'hit'].includes(p.state)) return false;   // 忙碌中：保留輸入稍後施放
  const { dir, target } = aimInfo(aim, sk.id, p, inp);
  const lvl = p.sl[sk.id] || 1;
  p.cds[i] = (sk.cd - ((sk.id === 'leap' || sk.id === 'blink') && lvl >= 3 ? 2 : 0)) * (1 - p.cdr / 100); p.skill = sk.id; p.hitDone = false; p.slv = lvl;
  if (p.adv === 'elem' && !isNetGuest()) p.sg.v = Math.min(3, p.sg.v + 1);
  setState(p, 'skill'); AU.sfx('cast_' + sk.id);
  if (net.active && isLocal(p) && !net.inRemoteFx) {
    let sendAim = null;
    if (aim && typeof aim === 'object' && aim.len > 14) {
      sendAim = { dx: +aim.dx.toFixed(1), dy: +aim.dy.toFixed(1), len: +aim.len.toFixed(1) };
    } else if (inp && Math.hypot(inp.mx, inp.mz) > 0.15) {
      const mL = Math.hypot(inp.mx, inp.mz) || 1;
      sendAim = { dx: +(inp.mx / mL * 54).toFixed(1), dy: +(inp.mz / mL * 54).toFixed(1), len: 54 };
    }
    netSend('act', {
      kind: i === 4 ? 'ult' : 'skill', k: i, sid: sk.id, aim: sendAim,
      x: +p.pos.x.toFixed(2), z: +p.pos.z.toFixed(2), r: +p.facing.toFixed(2),
    }, { reliable: true });
  }
  if (i === 4) {
    if (p.cStat) p.cStat.ults++;
    if (!isNetGuest() && players.length > 1) checkCoopResonance(p);
  }
  if (BETA && isLocal(p) && i >= 2 && !demoBak && sv) recordPassAndToast('skill_ctrl', 1);
  const sr = SR(p), s3 = S3(p), aw = AW(p);
  switch (sk.id) {
    case 'spin': {
      p.dur = p.a.play('2H_Melee_Attack_Spin', { loop: false, speed: 1.6 });
      p.spinTick = 0; p.fireSpin = p.adv === 'berserker' && p.advT >= 2;
      const tier = p.fireSpin ? 'fire' : (s3 && !aw) ? 's3' : s3 ? 'gold' : 'lv1';
      windFx({
        addFx, camera, renderer, follow: p.pos, dur: p.dur + 0.25, sr, tier,
        isAlive: () => isAlivePlayer(p),   // 打倒最後一隻怪（撿寶／結算階段）也要讓旋風自然散開；切場景由 fxs 統一清除
      });
      break;
    }
    case 'bash': {
      p.facing = Math.atan2(dir.x, dir.z); p.a.root.rotation.y = p.facing;
      p.dur = 0.45; p.a.play('Block_Attack', { loop: false, speed: 2 }); p.iframe = 0.5; p.hitSet = new Set(); p.bashWaveT = 0;
      p.bashFrom = p.pos.clone(); bashFx(p, p.dur + 0.15, 1.25 * sr);
      break;
    }
    case 'roar':
      p.dur = p.a.play('Cheer', { loop: false, speed: 1.8 });
      magicCircle(p.pos, '#ffd04d', 2.4 * sr, p.dur, p.pos); spiral(p.pos, '#ffe066', p.dur, 1.4, 3);
      break;
    case 'fire':
      p.facing = Math.atan2(dir.x, dir.z); p.fireAt = target;
      p.dur = p.a.play('Spellcast_Long', { loop: false, speed: 3.3 });
      { const n = (aw ? 3 : s3 ? 2 : 1) + (p.adv === 'elem' && p.advT >= 2 ? 1 : 0), side = new THREE.Vector3(-dir.z, 0, dir.x), fc = aw ? '#5fb8ff' : '#ff7a2e';
        p.fireTargets = [target, target.clone().addScaledVector(side, 2.2), target.clone().addScaledVector(side, -2.2), target.clone().addScaledVector(dir, 2.4)].slice(0, n);
        magicCircle(p.pos, aw ? '#5fb8ff' : '#ff9a3d', 1.6, p.dur, p.pos);
        p.fireTargets.forEach((t, k) => { magicCircle(t, fc, 2.6 * sr, p.dur * 0.5 + k * 0.15); const tl = telegraph(t, 2.8 * sr, p.dur * 0.45 + k * 0.15); tl.friendly = true; tl.g.children.forEach(c => c.material.color.set(aw ? '#7fd4ff' : '#ffb347')); const md = p.dur * 0.45; later(Math.max(0, md - 0.3) + k * 0.15, () => { if (state === 'play') skFx('fire', t, { R: 2.8 * sr, tier: aw ? 2 : s3 ? 1 : 0 }); }); }); }   // 火球落下→爆炸（第 0.3 秒落地）
      break;
    case 'nova':
      p.dur = p.a.play('Spellcast_Raise', { loop: false, speed: 2 });
      magicCircle(p.pos, '#9fe8ff', 2.4 * sr, p.dur, p.pos); spiral(p.pos, '#bff4ff', p.dur, 1.2, 2.5);
      break;
    case 'heal':
      p.a.play('Spellcasting', { loop: true, speed: 1.8 }); p.dur = 0.45;
      magicCircle(p.pos, aw ? '#ffe066' : '#8dff9c', 2.0, 0.9, p.pos); spiral(p.pos, aw ? '#ffe066' : '#8dff9c', 1.3, 1.6, 4);
      break;
    case 'leap':
      p.facing = Math.atan2(dir.x, dir.z); p.a.root.rotation.y = p.facing;
      p.from = p.pos.clone(); p.to = target; p.dur = 0.55; p.iframe = 0.6;
      p.a.play('Jump_Full_Short', { loop: false, speed: 1.8 });
      burst(new THREE.Vector3(p.pos.x, 0.2, p.pos.z), '#e8dcc8', 14, 4); skFx('leap', target, { R: 3.8 * sr });   // 第 0.55 秒落地
      break;
    case 'blink':
      p.facing = Math.atan2(dir.x, dir.z); p.a.root.rotation.y = p.facing;
      p.from = p.pos.clone(); p.to = target; p.dur = 0.3; p.iframe = 0.45;
      p.a.play('Spellcast_Shoot', { loop: false, speed: 3 });
      flash(new THREE.Vector3(p.pos.x, 1, p.pos.z), '#b98cff', 1.6, 0.3); skFx('blink', p.pos, { R: 2.0 });   // 閃現：原地收縮消失
      break;
    case 'judge':
      p.facing = Math.atan2(dir.x, dir.z); p.a.root.rotation.y = p.facing;
      p.from = p.pos.clone(); p.to = target; p.dur = 1.5; p.iframe = 1.6;
      p.a.play('Jump_Full_Long', { loop: false, speed: 1.1 });
      if (isLocal(p)) { edgeFlash('#ffe066'); }
      const jtl = telegraph(target, 4.5 * sr, 1.0); jtl.friendly = true; jtl.g.children.forEach(c => c.material.color.set('#ffd04d'));
      skFx('judge', target, { R: 4.5 * sr, tier: aw ? 2 : 0 });   // 聖劍：第 1.0 秒落地，對齊落地傷害
      if (aw) { const side = new THREE.Vector3(-dir.z, 0, dir.x); p.extraSwords = [target.clone().addScaledVector(side, 3.2), target.clone().addScaledVector(side, -3.2)];
        p.extraSwords.forEach(t => { skFx('judge', t, { R: 3 * sr, tier: 2 }); const tl = telegraph(t, 3, 1.0); tl.friendly = true; tl.g.children.forEach(c => c.material.color.set('#ffd04d')); }); } else p.extraSwords = null;
      break;
    case 'crush':   // 破甲重斬：蓄力後重劈前方，必定爆擊
      p.facing = Math.atan2(dir.x, dir.z); p.a.root.rotation.y = p.facing; p.crushDir = dir.clone();
      p.dur = 0.72; p.iframe = 0.35; p.a.play('1H_Melee_Attack_Chop', { loop: false, speed: 1.15 });
      flare(p.pos.clone().setY(1.4), aw ? '#ff5a4a' : '#ffe9a8', 2.2, 0.5); rise(p.pos, aw ? '#ff8a6a' : '#fff1a8', 10, 1.2);
      break;
    case 'flame':   // 烈焰劍痕：往前劈出一條持續燃燒的裂痕
      p.facing = Math.atan2(dir.x, dir.z); p.a.root.rotation.y = p.facing; p.flameDir = dir.clone();
      p.dur = 0.5; p.a.play('1H_Melee_Attack_Slice_Diagonal', { loop: false, speed: 1.6 });
      break;
    case 'chain':   // 雷光鎖鏈：自動找最近的怪，閃電連跳
      p.dur = p.a.play('Spellcast_Shoot', { loop: false, speed: 2.2 });
      { const t0 = nearestFoe(p.pos, 11); if (t0) { p.facing = Math.atan2(t0.pos.x - p.pos.x, t0.pos.z - p.pos.z); p.a.root.rotation.y = p.facing; } }
      flash(new THREE.Vector3(p.pos.x, 1.2, p.pos.z), aw ? '#ffe066' : '#c9a8ff', 1.4, 0.25);
      break;
    case 'vortex':   // 星塵漩渦：指定點放漩渦，吸怪＋持續傷害
      p.facing = Math.atan2(dir.x, dir.z); p.vortexAt = target;
      p.dur = p.a.play('Spellcast_Long', { loop: false, speed: 3.3 });
      magicCircle(p.pos, aw ? '#ffd04d' : '#9a7cff', 1.6, p.dur, p.pos);
      break;
    case 'storm':
      p.facing = Math.atan2(dir.x, dir.z); p.dur = 1.0; p.iframe = 1.0;
      p.a.play('Spellcasting', { loop: true, speed: 1.4 });
      if (isLocal(p)) { edgeFlash('#c58cff'); }
      magicCircle(p.pos, '#c58cff', 2.4, 1.0, p.pos); pillar(p.pos, '#c58cff', { r: 0.9, h: 12, life: 1.0 }); spiral(p.pos, '#e3c2ff', 1.0, 1.5, 4); lightFlash(p.pos, '#c58cff', 30, 1.0);
      startUltStorm(target, p.slv, p.adv === 'star' && p.advT >= 2 ? 2 : 0, p);
      break;
  }
  return true;
}
function skillTick(pl = player, inp = pl?.input) {
  if (!pl) return;
  const p = pl, k = p.st / p.dur;
  const sd = SD(p), sr = SR(p), s3 = S3(p), aw = AW(p), loc = isLocal(p);
  if (p.skill === 'leap' || p.skill === 'judge') {
    const air = p.skill === 'judge' ? 0.65 : 1;           // 聖劍：前 65% 在空中
    const kk = clamp(k / air, 0, 1);
    p.pos.x = p.from.x + (p.to.x - p.from.x) * kk; p.pos.z = p.from.z + (p.to.z - p.from.z) * kk;
    p.a.root.position.y = Math.sin(kk * Math.PI) * (p.skill === 'judge' ? 4 : 2);
    if (!p.hitDone && kk >= 1) {
      p.hitDone = true; p.a.root.position.y = 0;
      if (p.skill === 'leap') {
        scorch(p.pos, 2.6 * sr);
        burst(new THREE.Vector3(p.pos.x, 0.3, p.pos.z), '#e8dcc8', 28, 6.5, 1.4); lightFlash(p.pos, '#fff1a8', 28, 0.28); if (loc) { shake = 0.32; stopFrame(0.035); }
        AU.sfx('boom'); for (const e of near(p.pos, 3.8 * sr)) damageEnemy(e, 1.2 * sd, { stun: 0.8, kb: 1.0, skill: true, sid: 'leap', pl: p });
        if (BETA && SP.isActive()) SP.onPlayerHit(p.pos, 3.8 * sr, sd, forward(p), true);
        if (aw) { const c = p.pos.clone(), m = sd, r = sr; later(0.35, () => { if (!plAlive(p)) return; shockwave(c, '#ffd04d', 5.5 * r, 1.7, 0.45); ring(c, '#ffe066', 5.5 * r, 0.45); rays(c, '#ffe066', 12, 6 * r, 0.45); if (loc) shake = Math.max(shake, 0.25);
          for (const e of near(c, 4.8 * r)) damageEnemy(e, 0.7 * m, { stun: 0.8, kb: 1.4, skill: true, sid: 'leap', color: '#ffe066', pl: p }); }); }
      } else {
        scorch(p.pos, 4, '#5a4010', 2.5);
        burst(new THREE.Vector3(p.pos.x, 0.5, p.pos.z), '#ffe066', 60, 11, 2); rise(p.pos, '#fff1a8', 30, 4.5); if (loc) { shake = 1.3; stopFrame(0.16); edgeFlash('#ffe066'); }
        ring(p.pos, '#fff1a8', 9, 0.6); lightFlash(p.pos, '#ffd04d', 140, 1.0);
        AU.sfx('bigBoom'); for (const e of near(p.pos, 4.5 * sr)) damageEnemy(e, 3.5 * sd, { stun: 2, kb: 2, color: '#ffe066', skill: true, sid: 'judge', pl: p });
        if (BETA && SP.isActive()) SP.onPlayerHit(p.pos, 4.5 * sr, sd, forward(p), true);
        if (p.extraSwords) p.extraSwords.forEach(t => { shockwave(t, '#ffd04d', 4, 1.6, 0.5);
          for (const e of near(t, 3 * sr)) damageEnemy(e, 2.0 * sd, { stun: 1.5, kb: 1.5, color: '#ffe066', skill: true, sid: 'judge', pl: p }); });
      }
    }
    return;
  }
  if (p.skill === 'blink') {
    if (!p.hitDone && k >= 0.35) {
      p.hitDone = true;
      for (let n = 0; n < 8; n++) burst(p.from.clone().lerp(p.to, n / 7).setY(1), '#c9a8ff', 3, 1.5, 1.4, 0); afterimage(p.from, p.to, '#b98cff', 6, 0.45);
      p.pos.x = p.to.x; p.pos.z = p.to.z;
      flash(new THREE.Vector3(p.pos.x, 1, p.pos.z), '#b98cff', 1.8, 0.3); skFx('blink', p.pos, { R: 2.4 * sr }); lightFlash(p.pos, '#b98cff', 20, 0.3); mageShield(p);   // 閃現：到達點爆開
      for (const e of near(p.pos, 2.2 * sr)) damageEnemy(e, 0.6 * sd, { slow: 2, kb: 1.4, color: '#e3c2ff', skill: true, pl: p });
      if (aw) { const a = p.from.clone(), b = p.to.clone(), m = sd; [0.25, 0.5, 0.75].forEach((t, k) => later(0.12 * (k + 1), () => { if (!plAlive(p)) return; const c = a.clone().lerp(b, t);
        flash(c.clone().setY(0.8), '#e3c2ff', 1.8, 0.3); rays(c, '#ffffff', 8, 2.6, 0.35); ring(c, '#c58cff', 2.4, 0.35);
        for (const e of near(c, 1.9)) damageEnemy(e, 0.8 * m, { color: '#e3c2ff', kb: 0.8, skill: true, pl: p }); })); }
    }
    return;
  }
  if (p.skill === 'storm') return;
  if (p.skill === 'bash') {
    const f = forward(p); const sp = s3 ? 20 : 15;
    const x0 = p.pos.x, z0 = p.pos.z;
    p.pos.x += f.x * sp * DT; p.pos.z += f.z * sp * DT;
    const segDx = p.pos.x - x0, segDz = p.pos.z - z0, segL2 = segDx * segDx + segDz * segDz || 1e-6;
    const pathR = BASH_PATH_R * sr;
    if (p.st >= (p.bashWaveT || 0)) {
      p.bashWaveT = p.st + 0.12;
      if (BETA && SP.isActive()) SP.onPlayerHit(p.pos, pathR, sd, f, true);
    }
    for (const e of enemies) {
      if (!e.alive || e.state === 'spawn' || p.hitSet.has(e)) continue;
      const t = clamp(((e.pos.x - x0) * segDx + (e.pos.z - z0) * segDz) / segL2, 0, 1);
      const cx = x0 + segDx * t, cz = z0 + segDz * t;
      if (Math.hypot(e.pos.x - cx, e.pos.z - cz) < pathR + e.radius) {
        const firstHit = p.hitSet.size === 0;
        p.hitSet.add(e); damageEnemy(e, 1.45 * sd, { stun: s3 ? 2.2 : 1.4, kb: 1.6, skill: true, sid: 'bash', pl: p });
        flash(new THREE.Vector3(e.pos.x, 1, e.pos.z), '#bfe6ff', 1.6, 0.25); rays(e.pos, '#ffffff', 6, 2.4, 0.25, 0.9); if (loc) { shake = Math.max(shake, 0.22); if (firstHit) stopFrame(0.035); }
      }
    }
    burst(new THREE.Vector3(p.pos.x, 0.3, p.pos.z), '#e8dcc8', 2, 2.5, 1);
    if (!p.hitDone && p.st + DT >= p.dur) {
      p.hitDone = true; afterimage(p.bashFrom, p.pos, '#9fd8ff', 5, 0.35);
      if (aw) {
        ring(p.pos, '#bfe6ff', 4.0 * sr, 0.38); shockwave(p.pos, '#ffffff', 4.4 * sr, 1.8, 0.45); rays(p.pos, '#bfe6ff', 12, 4.6 * sr, 0.4); flare(p.pos.clone().setY(1), '#bfe6ff', 6, 0.35); if (loc) shake = 0.3;
        for (const e of near(p.pos, 3.8 * sr)) damageEnemy(e, (p.hitSet.has(e) ? 1.15 : 1.65) * sd, { stun: 1.6, kb: 1.8, skill: true, sid: 'bash', pl: p });
      } else {
        ring(p.pos, '#bfe6ff', 3.0 * sr, 0.32); shockwave(p.pos, '#bfe6ff', 3.2 * sr, 1.2, 0.35); rays(p.pos, '#dff4ff', 8, 3.2 * sr, 0.32); flare(p.pos.clone().setY(1), '#bfe6ff', 4.2, 0.28); if (loc) shake = Math.max(shake, 0.24);
        for (const e of near(p.pos, 2.8 * sr)) damageEnemy(e, (p.hitSet.has(e) ? 0.75 : 1.35) * sd, { stun: 1.2, kb: 1.4, skill: true, sid: 'bash', pl: p });
      }
    }
    return;
  }
  if (p.skill === 'spin') {
    // 旋風斬：可邊轉邊移動，轉兩圈打兩次
    const mLen = inp ? Math.hypot(inp.mx, inp.mz) : 0;
    if (mLen > 0.15) {
      const sp = p.c.speed * 0.8 * Math.min(1, mLen) * moveMul(p);
      p.pos.x += inp.mx / mLen * sp * DT; p.pos.z += inp.mz / mLen * sp * DT;
      p.facing = Math.atan2(inp.mx, inp.mz);
    }
    const ticks = aw ? [0.2, 0.4, 0.6, 0.8] : s3 ? [0.25, 0.5, 0.75] : [0.3, 0.6];
    if (p.spinTick < ticks.length && k >= ticks[p.spinTick]) {
      p.spinTick++;
      const sc = p.fireSpin ? '#ff7a2e' : aw ? '#ffd04d' : '#9fd8ff';
      if (aw) for (const e of near(p.pos, 6)) if (!e.boss) { const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, L = Math.hypot(dx, dz) || 1; e.pos.x += dx / L * Math.min(0.9, L - 1.2); e.pos.z += dz / L * Math.min(0.9, L - 1.2); }
      AU.sfx('swing3');   // 各等級旋風都有序列圖自帶刀光，不再畫整圈光盤
      burst(new THREE.Vector3(p.pos.x, 1, p.pos.z), '#ffffff', 18, 7, 1.3); if (loc) shake = 0.18;
      if (p.fireSpin) { scorch(p.pos, 2.8, '#3a1408', 1.2); burst(new THREE.Vector3(p.pos.x, 0.8, p.pos.z), '#ff7a2e', 14, 6, 1.4); }
      for (const e of near(p.pos, 3.7 * sr)) damageEnemy(e, 0.82 * sd * (p.fireSpin ? 1.15 : 1), { kb: 0.25, skill: true, sid: 'spin', color: p.fireSpin ? '#ffb066' : aw ? '#ffe066' : undefined, pl: p });
      if (BETA && SP.isActive()) SP.onPlayerHit(p.pos, 3.7 * sr, sd, forward(p), true);
    }
    return;
  }
  if (p.hitDone || k < 0.45) return;
  p.hitDone = true;
  switch (p.skill) {
    case 'crush': {   // 必定爆擊：critAdd 100
      const f = p.crushDir || forward(p), len = CRUSH_LEN * sr, w = CRUSH_W * sr, c = p.pos.clone().addScaledVector(f, len * 0.55);
      AU.sfx('bigBoom'); if (loc) { shake = Math.max(shake, aw ? 0.7 : 0.5); stopFrame(0.1); }
      lightFlash(c, aw ? '#ff5a4a' : '#ffe066', 25, 0.3); skFx('crush', c, { R: 3.0 * sr, tier: aw ? 2 : s3 ? 1 : 0 });
      if (BETA && SP.isActive()) SP.onPlayerHit(c, len * 0.6, sd, f, true);
      for (const e of enemies) {
        if (!e.alive || e.hidden) continue;
        const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, along = dx * f.x + dz * f.z, side = Math.abs(dx * f.z - dz * f.x);
        if (along > -0.5 && along < len + e.radius && side < w + e.radius) damageEnemy(e, 2.45 * sd, { critAdd: 100, kb: 1.2, stun: 0.5, skill: true, sid: 'crush', color: aw ? '#ff8a6a' : '#ffe066', pl: p });
      }
      if (aw) { const m = sd, r = sr; later(0.25, () => { if (!plAlive(p)) return; shockwave(c, '#ff5a4a', 4.5 * r, 1.6, 0.45); ring(c, '#ff8a6a', 4.5 * r, 0.4);
        for (const e of near(c, 4 * r)) damageEnemy(e, 0.85 * m, { critAdd: 50, kb: 1.4, skill: true, sid: 'crush', color: '#ff8a6a', pl: p }); }); }
      break;
    }
    case 'flame':
      startFlameScar(p, p.flameDir || forward(p), sd, s3, aw);
      break;
    case 'chain':
      startChain(p, sd, s3, aw);
      break;
    case 'vortex':
      startVortex(p, p.vortexAt || p.pos.clone(), sd, sr, s3, aw);
      break;
    case 'roar':
      heal(Math.round(p.maxHp * (s3 ? 0.20 : 0.15)), p); p.buff = s3 ? 10 : 8; p.buffMul = s3 ? 1.35 : 1.28; if (loc) banner(aw ? '攻擊提升＋受傷減少！' : '攻擊力提升！', 1);
      if (BETA) SP.onPlayerHealSkill(p);
      if (aw) { p.guard = p.buff; const au = magicCircle(p.pos, '#ffd04d', 1.4, p.buff, p.pos); }
      skFx('roar', p.pos, { R: 3.0 * sr, follow: p.pos });   // 勇氣戰吼（光柱→獅頭紋章）
      rise(p.pos, '#ffe066', 26, 2); lightFlash(p.pos, '#ffd04d', 40, 0.5); if (loc) shake = 0.2;
      break;
    case 'fire':
      { const m = sd, r = sr, hitCnt = new Map();
        p.fireTargets.forEach((t, k) => later(k * 0.15, () => { if (plAlive(p)) fireBoom(t, m, r, aw, hitCnt, p); })); }
      break;
    case 'nova':
      skFx('nova', p.pos, { R: 4.2 * sr, tier: aw ? 2 : s3 ? 1 : 0 }); flash(new THREE.Vector3(p.pos.x, 0.6, p.pos.z), '#bff4ff', 2.0, 0.3);
      burst(new THREE.Vector3(p.pos.x, 0.5, p.pos.z), '#ffffff', 36, 8, 1.5); if (loc) { shake = 0.28; stopFrame(0.035); }
      rise(p.pos, '#dff8ff', 20, 4); lightFlash(p.pos, '#7fd4ff', 45, 0.5);
      AU.sfx('ice'); for (const e of near(p.pos, 4.2 * sr)) damageEnemy(e, 1.55 * sd, { stun: (s3 ? 2.5 : 1.5) + (p.adv === 'elem' && p.advT >= 2 ? 1 : 0), slow: 3, color: '#bff4ff', kb: 0.8, freeze: true, skill: true, sid: 'nova', pl: p });
      if (BETA && SP.isActive()) SP.onPlayerHit(p.pos, 4.2 * sr, sd, forward(p), true);
      if (aw) { const c = p.pos.clone(), m = sd, r = sr; later(0.5, () => { if (!plAlive(p)) return; skFx('nova', c, { R: 6 * r, tier: 2 }); lightFlash(c, '#7fd4ff', 45, 0.5); if (loc) shake = Math.max(shake, 0.3);
        for (const e of near(c, 6 * r)) damageEnemy(e, 1.05 * m, { stun: 1.5, slow: 3, color: '#bff4ff', freeze: true, skill: true, sid: 'nova', pl: p }); }); }
      break;
    case 'heal':
      heal(Math.round(p.maxHp * ((s3 ? 0.34 : 0.28) + (p.adv === 'star' ? 0.08 : 0))), p); if (aw) p.regen = 5;
      if (BETA) SP.onPlayerHealSkill(p);
      skFx('heal', p.pos, { R: aw ? 2.8 : 2.4, tier: aw ? 2 : s3 ? 1 : 0, follow: p.pos });
      rise(p.pos, aw ? '#ffe066' : '#ffd8e8', 18, 1.6, 'plus'); lightFlash(p.pos, aw ? '#ffe066' : '#ffe8f0', 30, 0.6);
      break;
  }
}
function heal(n, pl = player) { if (!pl) return; if (!isNetGuest()) pl.hp = Math.min(pl.maxHp, pl.hp + n); floatText('+' + n, pl.pos, 'heal'); }
function usePotion() {
  if (!player || state !== 'play' || !isAlivePlayer(player)) return false;
  if (BETA && (SP.isBlocking() || SP.isRespawning())) return false;
  if (!sv || (sv.potions || 0) <= 0 || player.potionCd > 0) return false;
  if (player.hp >= player.maxHp) {
    if ((player.potionWarnT || 0) <= 0) { floatText('生命已滿', player.pos, 'info'); player.potionWarnT = 1.2; }
    return false;
  }
  sv.potions = Math.max(0, (sv.potions || 0) - 1);
  stats.potionsUsed = (stats.potionsUsed || 0) + 1;
  player.potionCd = P.POTION.cd;
  heal(Math.round(player.maxHp * P.POTION.healPct), player); AU.sfx('potion');
  ring(player.pos, '#ff7aa8', 2.8, 0.45);
  rise(player.pos, '#8dff9c', 16, 1.4, 'plus');
  flare(new THREE.Vector3(player.pos.x, 1.2, player.pos.z), '#ff9ec0', 5, 0.45);
  lightFlash(player.pos, '#8dff9c', 26, 0.45);
  if (net.active) netSend('act', { kind: 'potion' }, { reliable: true });
  if (!TEST) P.save(sv);
  return true;
}

let DT = 0;
function updatePlayer(pl, inp, dt) {
  const p = pl; p.st += dt;
  if (!inp) inp = p.input || input;
  if (!inp.skill) inp.skill = [false, false, false, false, false];
  if (!inp.skillAge) inp.skillAge = [0, 0, 0, 0, 0];
  // 防呆：位置或面向變成無效數字（會讓整關卡住）→ 拉回上一個正常位置
  if (!Number.isFinite(p.pos.x) || !Number.isFinite(p.pos.z)) { const g = p.safePos || { x: 0, z: 0 }; p.pos.x = g.x; p.pos.z = g.z; p.a.root.position.y = 0; if (p.state === 'skill') backToIdle(p); }
  else p.safePos = { x: p.pos.x, z: p.pos.z };
  if (!Number.isFinite(p.facing)) p.facing = 0;
  p.iframe = Math.max(0, p.iframe - dt); p.stunImm = Math.max(0, (p.stunImm || 0) - dt); p.dodgeCd = Math.max(0, p.dodgeCd - dt);
  p.slowT = Math.max(0, (p.slowT || 0) - dt); p.rootT = Math.max(0, (p.rootT || 0) - dt);
  p.buff = Math.max(0, p.buff - dt); p.guard = Math.max(0, p.guard - dt); p.petGuard = Math.max(0, (p.petGuard || 0) - dt); p.dodgeBuff = Math.max(0, (p.dodgeBuff || 0) - dt);
  if (p.regen > 0 && isAlivePlayer(p)) { p.regen -= dt; p.regenAcc = (p.regenAcc || 0) + dt; if (p.regenAcc >= 1) { p.regenAcc = 0; heal(Math.round(p.maxHp * 0.03), p); } }
  if (state === 'play' && isAlivePlayer(p) && p.wingRegen > 0 && p.hp > 0 && p.hp < p.maxHp && !isNetGuest()) {
    p.wingRegenAcc = (p.wingRegenAcc || 0) + dt;
    if (p.wingRegenAcc >= 1) {
      p.wingRegenAcc -= 1;
      const gain = Math.max(1, Math.round(p.maxHp * p.wingRegen / 100));
      const before = p.hp;
      p.hp = Math.min(p.maxHp, p.hp + gain);
      p.wingRegenShown = (p.wingRegenShown || 0) + Math.round(p.hp - before);
      p.wingRegenTicks = (p.wingRegenTicks || 0) + 1;
      if (p.wingRegenTicks >= 3 && p.wingRegenShown > 0) {
        floatText('+' + p.wingRegenShown, p.pos, 'heal');
        p.wingRegenTicks = 0; p.wingRegenShown = 0;
      }
    }
  }
  p.cds = p.cds.map(c => Math.max(0, c - dt));
  p.summonCd = Math.max(0, p.summonCd - dt);
  p.potionCd = Math.max(0, (p.potionCd || 0) - dt);
  p.potionWarnT = Math.max(0, (p.potionWarnT || 0) - dt);
  p.starCd = Math.max(0, p.starCd - dt); updateSig(p, dt);
  if (mshPct(p) && state === 'play' && !isNetGuest() && isAlivePlayer(p) && (p.msh || 0) < 1 && (p.mshT = Math.max(0, (p.mshT || 0) - dt)) <= 0) mageShield(p);
  const star = p.adv === 'star' && p.advT >= 2 && p.starCd <= 0 && isAlivePlayer(p);
  p.bubble.visible = (p.key === 'mage' && (p.state === 'block' || p.msh > 0)) || star;
  updateBlockShield(p, dt);
  p.bubble.material.opacity = p.state === 'block' ? 0.28 : p.msh > 0 ? 0.2 + 0.14 * p.msh : 0.13;
  if (!isAlivePlayer(p)) {
    if (inp) {
      inp.dodge = false; inp.atkPressed = false; inp.potion = false; inp.summon = false; inp.ult = false;
      for (let i = 0; i < 5; i++) { inp.skill[i] = false; inp.skillAge[i] = 0; }
    }
    if (isLocal(p) && aiming) clearAiming();
    return;
  }

  const inLoot = state === 'loot';
  const invMove = !inLoot && BETA && isLocal(p) && SP.isMoveInverted && SP.isMoveInverted();
  const inMx = invMove ? -inp.mx : inp.mx;
  const inMz = invMove ? -inp.mz : inp.mz;
  const moving = Math.hypot(inMx, inMz) > 0.15;
  if (!inLoot && BETA && SP.overrideMove && SP.overrideMove(p, inp, dt)) {
    inp.atkPressed = false;
    const L0 = Math.hypot(p.pos.x, p.pos.z);
    if (L0 > curArena) { p.pos.x *= curArena / L0; p.pos.z *= curArena / L0; }
    return;
  }
  // 閃避可以取消大部分動作（包含技能出手後搖 hitDone，戰利品停留期間只移動撿裝備，不誤觸技能）
  if (BETA && SP.isRespawning()) inp.dodge = false;   // 倒地等復活時不能翻滾站起來
  if (!inLoot && inp.dodge && p.dodgeCd <= 0 && (p.state !== 'skill' || p.hitDone)) {
    inp.dodge = false;
    if (moving) p.facing = Math.atan2(inMx, inMz);
    AU.sfx('dodge'); setState(p, 'dodge'); p.dur = 0.42; p.iframe = 0.38; p.dodgeCd = 0.9;
    p.dodgeStart = p.pos.clone(); p.perfectDodged = false;
    p.a.play(p.c.anim.dodge, { loop: false, speed: 2.2, fade: 0.05 });
    skFx('dDodge', p.pos, { R: 1.0, dur: 0.5, th: '#5fb8ff', rot: p.facing, follow: p.pos, rotFn: () => p.facing });   // 翻滾風痕
    if (net.active && isLocal(p) && !net.inRemoteFx) {
      netSend('act', { kind: 'dodge', x: +p.pos.x.toFixed(2), z: +p.pos.z.toFixed(2), r: +p.facing.toFixed(2) }, { reliable: true });
    }
  }
  inp.dodge = false;
  if (inLoot) {
    inp.summon = false; inp.potion = false; inp.atk = false; inp.attack = false; inp.atkPressed = false; inp.block = false; inp.ult = false;
    for (let i = 0; i < 5; i++) { inp.skill[i] = false; inp.skillAge[i] = 0; }
  } else {
    if (isLocal(p)) {
      if (inp.potion) { inp.potion = false; usePotion(); }
      if (inp.summon) { inp.summon = false; castSummon(); }
    } else {
      inp.potion = false; inp.summon = false;
    }
    if (inp.ult) { inp.skill[4] = inp.skill[4] || true; inp.ult = false; }
    for (let i = 0; i < 5; i++) if (inp.skill[i]) {
      const aim = typeof inp.skill[i] === 'object' ? inp.skill[i] : null;
      inp.skillAge[i] = (inp.skillAge[i] || 0) + dt;
      if (castSkill(i, aim, p, inp) || inp.skillAge[i] > 0.6) { inp.skill[i] = false; inp.skillAge[i] = 0; }
    }
  }

  const wantAtk = Boolean(inp.atk || inp.attack);
  switch (p.state) {
    case 'idle': case 'run':
      if (inp.block) { setState(p, 'block'); p.a.play(p.c.anim.block, { fade: 0.06 }); break; }
      if (inp.atkPressed || wantAtk) { p.combo = 0; doAttack(p, inp); break; }
      if (moving) {
        p.facing = Math.atan2(inMx, inMz);
        const mLen = Math.hypot(inMx, inMz);
        const sp = p.c.speed * Math.min(1, mLen) * moveMul(p);
        p.pos.x += inMx / mLen * sp * dt;
        p.pos.z += inMz / mLen * sp * dt;
        if (p.state !== 'run') { p.state = 'run'; p.a.play(p.c.anim.run); }
      } else if (p.state !== 'idle') { p.state = 'idle'; p.a.play(p.c.anim.idle); }
      break;
    case 'attack': {
      if (inp.atkPressed) p.queued = true;
      const isK = p.key === 'knight';
      if (p.lunge > 0 && p.st < p.dur * 0.35) { const f = forward(p), m = Math.min(p.lunge, (isK ? 13 : 9) * dt); p.pos.x += f.x * m; p.pos.z += f.z * m; p.lunge -= m; }
      if (!p.hitDone && p.st > p.dur * (isK ? 0.34 : 0.38)) { p.hitDone = true; attackHit(p); }
      if (p.st >= p.dur * (isK ? 0.66 : 0.75) && (p.queued || wantAtk)) {
        if (isK) p.combo = p.queuedCombo !== undefined ? p.queuedCombo : (p.combo + 1) % 3;
        p.queuedCombo = undefined;
        doAttack(p, inp);
      } else if (isK && p.st >= p.dur * 0.72 && moving && !p.queued && !wantAtk) backToIdle(p);
      else if (p.st >= p.dur * 0.9) backToIdle(p);
      break;
    }
    case 'dodge': {
      const f = forward(p), k = 1 - p.st / p.dur;
      p.pos.x += f.x * 16 * k * dt; p.pos.z += f.z * 16 * k * dt;
      if (p.st >= p.dur) backToIdle(p);
      break;
    }
    case 'block':
      if (!inp.block) backToIdle(p);
      break;
    case 'skill':
      skillTick(p, inp);
      if (p.st >= p.dur) backToIdle(p);
      break;
    case 'hit':
      if (p.st >= p.dur) backToIdle(p);
      break;
  }
  inp.atkPressed = false;
  const L = Math.hypot(p.pos.x, p.pos.z);
  if (L > curArena) { p.pos.x *= curArena / L; p.pos.z *= curArena / L; }
  // 平滑轉向
  const cur = p.a.root.rotation.y; let diff = p.facing - cur;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  p.a.root.rotation.y = cur + diff * Math.min(1, dt * 18);
}
function backToIdle(pl = player) { setState(pl, 'idle'); pl.a.play(pl.c.anim.idle); }

// ================= 怪物 AI =================
function enemyFace(e, tx, tz) { e.root.rotation.y = Math.atan2(tx - e.pos.x, tz - e.pos.z); }
function moveToward(e, tx, tz, sp, dt) {
  const dx = tx - e.pos.x, dz = tz - e.pos.z, L = Math.hypot(dx, dz);
  if (L < 0.01) return L;
  e.pos.x += dx / L * sp * dt; e.pos.z += dz / L * sp * dt;
  return L;
}
// Boss 不會被主角一路逼到牆角：最多連續後退 1.2 秒；場地外圈不再往外退，改從主角旁邊繞回場中央
function bossHold(e, ox, oz, p, sp, dt) {
  const ax = ox - p.x, az = oz - p.z, away = Math.hypot(ax, az), L0 = Math.hypot(ox, oz), L = Math.hypot(e.pos.x, e.pos.z);
  if (away < 0.01) return;
  const pinned = L0 > curArena * 0.6 && away < e.radius + 3 && Math.hypot(p.x, p.z) < L0;   // 跳撲、衝刺後停在牆邊又被貼住
  if (!pinned && (e.pos.x - ox) * ax + (e.pos.z - oz) * az <= 1e-6 * away) { e.backT = Math.max(0, (e.backT || 0) - dt * 0.5); return; }
  if (!pinned) e.backT = Math.min(2, (e.backT || 0) + dt);
  if (!pinned && e.backT < 1.2 && !(L > L0 && L > curArena * 0.5)) return;
  let tx = -az / away, tz = ax / away;
  if (L0 > 3) { if (tx * ox + tz * oz > 0) { tx = -tx; tz = -tz; } } else if (e.strD === -1) { tx = -tx; tz = -tz; }
  const k = L0 > curArena * 0.5 ? 0.8 : 0.35, inn = L0 > curArena * 0.55 ? sp * 0.7 * dt / L0 : 0;   // 已經在外圈：邊繞邊往中央走
  e.pos.x = ox + tx * sp * k * dt - ox * inn; e.pos.z = oz + tz * sp * k * dt - oz * inn;
}
function nearestAlivePlayer(pos) {
  const list = alivePlayers();
  if (!list.length) return player;
  if (list.length === 1) return list[0];
  let best = list[0], bd = Infinity;
  for (const pl of list) {
    const d = Math.hypot(pl.pos.x - pos.x, pl.pos.z - pos.z);
    if (d < bd) { bd = d; best = pl; }
  }
  return best;
}
function pickEnemyTarget(e) {
  const list = alivePlayers();
  if (!list.length) return isAlivePlayer(e.target) ? e.target : player;
  if (list.length === 1) return list[0];
  if (e.boss && e.dmgHist && e.dmgHist.length) {
    const cutoff = (e.age || 0) - 5;
    e.dmgHist = e.dmgHist.filter(x => x.t >= cutoff);
    if (e.dmgHist.length) {
      const sums = new Map();
      for (const x of e.dmgHist) {
        if (isAlivePlayer(x.pl)) sums.set(x.pl, (sums.get(x.pl) || 0) + x.d);
      }
      let best = null, bestD = 0;
      for (const [pl, sum] of sums) {
        if (sum > bestD) { bestD = sum; best = pl; }
      }
      if (best) return best;
    }
  }
  return nearestAlivePlayer(e.pos);
}
function updateEnemy(e, dt) {
  teleOwner = e;
  if (isUlt(e) && e.stun > 0) { e.stun = 0; if (e.frozen) { e.frozen = false; restoreEm(e.mats); } }   // 大絕招不會被暈眩、冰凍打斷
  if (isUlt(e)) { const w = BOSS_WARN_MOVES[e.state] || 0; if ((e.ultT || 0) < w) { e.st += dt * (ULT_WIND - 1); e.ultT = (e.ultT || 0) + dt * ULT_WIND; } }
  if (mode === 'train' && e.boss && e.state !== 'chase' && e.state !== 'spawn') e.st += dt * (TR.speed - 1);   // 閃避練習的快慢
  if (!e.boss) BM.mob.snap(e);
  try { updateEnemyCore(e, dt); } finally { teleOwner = null; }
  if (!e.boss) BM.mob.tick(e, dt);   // 小怪與菁英的招式粒子
}
function updateEnemyCore(e, dt) {
  e.st += dt; e.age = (e.age || 0) + dt;
  if (e.actor) e.actor.update(dt * (e.stun > 0 ? 0.2 : 1));
  if (e.flashT > 0) { e.flashT -= dt; if (e.flashT <= 0) restoreEm(e.mats); }
  if (!e.alive) {
    e.deadT += dt;
    if (!e.actor) { const s = Math.max(0.01, 1 - e.deadT * (e.boss ? 1.4 : 4)); e.root.scale.setScalar(s); e.body.rotation.z += dt * (e.boss ? 3 : 0); }
    if (e.deadT > (e.actor ? 2.2 : e.boss ? 0.75 : 0.3)) { disposeEnemy(e); e.gone = true; }
    return;
  }
  e.targetT = (e.targetT || 0) - dt;
  if (!e.target || !isAlivePlayer(e.target) || e.targetT <= 0) {
    e.target = pickEnemyTarget(e);
    e.targetT = 1.5;
  }
  const tgt = e.target || player;
  const p = tgt.pos, d = e.d;
  const dist = Math.hypot(p.x - e.pos.x, p.z - e.pos.z);
  const sp = e.speed * (e.slow > 0 ? 0.5 : 1) * (e.enraged ? 1.3 : 1);
  e.slow = Math.max(0, e.slow - dt);
  if (e.burnT > 0) {
    e.burnT -= dt; e.burnAcc += dt;
    if (e.burnAcc >= 1) { e.burnAcc -= 1; damageEnemy(e, e.burnMul, { color: '#ff7a3a', kb: 0, pl: e.burnPl || player }); if (!e.alive) return; }
  }
  e.cd -= dt;
  e.sq = 0; e.lean = 0; e.lift = 0;
  // 平滑擊退與受擊微硬直（純位移與姿態回饋，零額外粒子）
  if (e.kbVx || e.kbVz) {
    e.pos.x += e.kbVx * dt; e.pos.z += e.kbVz * dt;
    const damp = Math.exp(-11 * dt);
    e.kbVx *= damp; e.kbVz *= damp;
    if (Math.hypot(e.kbVx, e.kbVz) < 0.08) { e.kbVx = 0; e.kbVz = 0; }
  }
  if (e.hitRecoil > 0) {
    e.hitRecoil = Math.max(0, e.hitRecoil - dt);
    const rk = e.hitRecoil / 0.16;
    e.sq += 0.22 * rk; e.lean -= 0.26 * rk;
  }
  if (e.shieldT > 0) { e.shieldT -= dt; if (e.shieldT <= 0 && e.bubble) { e.root.remove(e.bubble); e.bubble.geometry.dispose(); e.bubble.material.dispose(); e.bubble = null; } }

  if (e.state === 'spawn') {
    if (!e.actor) { e.root.scale.setScalar(Math.min(1, e.st * 3)); pose(e); }
    if (e.st > (e.boss ? 1.8 : e.actor ? 1.0 : 0.4)) { e.state = 'chase'; e.st = 0; }
    return;
  }
  if (e.bossStunImm > 0) e.bossStunImm = Math.max(0, e.bossStunImm - dt);
  if (e.stun > 0) {
    e.stun -= dt;
    e.warnMove = null; e.warnFlashed = false;
    if (e.frozen) { e.mats.forEach(m => m.emissive && (m.emissive.set('#3fa9ff'), m.emissiveIntensity = 0.7)); if (e.stun <= 0) { e.frozen = false; restoreEm(e.mats); } }
    if (e.tele) { e.tele.dead = true; e.tele = null; }
    if (e.state !== 'stunned') { e.state = 'stunned'; e.hitDone = false; e.root.position.y = 0; e.actor && e.actor.play('Hit_B', { loop: false }); }
    if (e.stun <= 0) { e.state = 'chase'; e.st = 0; }
    if (!e.actor) { pose(e); e.body.rotation.z = Math.sin(e.st * 20) * 0.15; }
    return;
  }
  if (BETA && SP.updateEnemyAI(e, dt)) {
    if (!e.actor) pose(e);
    return;
  }
  if (e.boss) {
    // 血量 60%、30% 召喚手下；30% 以下狂暴
    if (e.phase === 0 && e.hp < e.maxHp * 0.6) { e.phase = 1; summon(e); }
    { const u = BM.ults[bmKey(e)], n = e.ultN || 0;   // 大絕招：血量每過一個門檻放一次（一場約 3 次），兩次至少隔 9 秒
      if (u && e.state === 'chase' && n < u.at.length && e.hp < e.maxHp * u.at[n] && e.age - (e.ultAge ?? -99) > 9) { e.ultN = n + 1; e.ultAge = e.age; clearTele(e); e.ultT = 0; startMove(e, u.list ? u.list[n % u.list.length] : u.move); AU.sfx('bossIntro'); if (!e.star) { const w = (BOSS_WARN_MOVES[e.state] || 1.9) / ULT_WIND; BM.api.fx(e, 'c_open', e.pos, { S: 27, dur: w + 2.2, cd: w, fl: bossTh(e), dim: 0.4 }); } } }
    if (e.phase === 1 && e.hp < e.maxHp * 0.3) { e.phase = 2; e.enraged = true; summon(e); bossFx('bRage', e.pos, { R: 3.6 }, e); banner(`${d.name}狂暴了！`, 1.4); }
  }
  if (e.elite && !e.enraged && e.hp < e.maxHp * 0.5) { e.enraged = true; banner(`${d.name}（精英）狂暴了！`, 1.2); ring(e.pos, '#ff7a6a', 3, 0.5); }
  const big = e.big, enr = e.enraged ? 0.72 : 1;
  const reach = big ? e.radius + 1.5 : 1.7;
  if (e.warnMove) {
    if (e.state !== e.warnMove) { e.warnMove = null; e.warnFlashed = false; }
    else if (!e.warnFlashed && e.st >= e.warnDur - 0.3) {
      e.warnFlashed = true;
      if (isAlivePlayer(player)) bossParryFlash(player);
    }
  }
  switch (e.state) {
    case 'chase': {
      if (mode === 'train') {   // 訓練場：木樁站著不動；練習閃避的怪物只會走近，出招由訓練場安排
        enemyFace(e, p.x, p.z); const hx = e.homeX - e.pos.x, hz = e.homeZ - e.pos.z, far = e.boss ? dist > 4.6 : Math.hypot(hx, hz) > 0.15;
        if (far) { if (e.boss) moveToward(e, p.x, p.z, sp, dt); else { e.pos.x += hx * Math.min(1, dt * 3); e.pos.z += hz * Math.min(1, dt * 3); } }
        eAnim(e, far && e.boss ? 'walk' : 'idle'); break;
      }
      if (e.flinchT > 0) { e.flinchT = Math.max(0, e.flinchT - dt); eAnim(e, 'idle'); break; }
      if (e.disguise) {   // 杯子蛋糕怪：假裝是甜點，靠近、被打或偽裝滿 2 秒自動現形追擊
        if (e.age > 2.0 || alivePlayers().some(pl => Math.hypot(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z) < 3.6) || e.hp < e.maxHp) { e.disguise = false; e.cd = 0; floatText('是怪物！', e.pos, 'info'); }
        else { eAnim(e, 'idle'); e.sq = 0.04 * Math.sin(e.age * 2); break; }
      }
      if (e.fleeT > 0) { e.fleeT -= dt; enemyFace(e, e.pos.x * 2 - p.x, e.pos.z * 2 - p.z); moveToward(e, e.pos.x * 2 - p.x, e.pos.z * 2 - p.z, sp * 1.15, dt); eAnim(e, 'run'); e.lift = Math.abs(Math.sin(e.age * 10)) * 0.14; break; }
      enemyFace(e, p.x, p.z);
      let moving = false; const ox = e.pos.x, oz = e.pos.z;
      const sty = e.boss && BM.styles[bmKey(e)];
      if (sty) {   // 每隻 Boss 自己的行動方式（bossmoves*.js 的 styles）
        const v = sp * (sty.spd || 1), [k0, k1] = sty.keep || [0, reach];
        if (sty.chase && sty.chase(e, dt, p, dist, v)) moving = !!e.styMove;
        else if (!sty.still) {
          if (dist > Math.max(k1, 0.5)) { moveToward(e, p.x, p.z, v, dt); moving = true; }
          else if (dist < k0) { moveToward(e, e.pos.x * 2 - p.x, e.pos.z * 2 - p.z, v * 0.85, dt); moving = true; }
          if (sty.strafe && dist < k1 + 3) {   // 繞著玩家轉
            if ((e.strT = (e.strT || 0) - dt) <= 0) { e.strT = rand(1.4, 2.8); e.strD = Math.random() < 0.5 ? 1 : -1; }
            const a = Math.atan2(p.x - e.pos.x, p.z - e.pos.z) + Math.PI / 2 * e.strD; e.pos.x += Math.sin(a) * v * sty.strafe * dt; e.pos.z += Math.cos(a) * v * sty.strafe * dt; moving = true;
          }
          const L = Math.hypot(e.pos.x, e.pos.z), M = curArena - 1.5; if (L > M) { e.pos.x *= M / L; e.pos.z *= M / L; e.strD = -(e.strD || 1); }
        }
      } else if (d.kite) {
        const far = big ? 10 : 7.5, near_ = big ? 5.5 : 4.5;
        if (dist > far) { moveToward(e, p.x, p.z, sp, dt); moving = true; }
        else if (dist < near_) { moveToward(e, e.pos.x * 2 - p.x, e.pos.z * 2 - p.z, sp * 0.8, dt); moving = true; }
      } else if (dist > reach) { moveToward(e, p.x, p.z, sp, dt); moving = true; }
      if (e.boss && e.state === 'chase') bossHold(e, ox, oz, p, sp, dt);
      eAnim(e, moving ? (e.boss ? 'walk' : 'run') : 'idle');
      if (moving && !e.fly && !e.soar) { const k = e.m3d && BOSS3D.strideOf(e.type); e.lift = Math.abs(Math.sin(k ? (e.walkD || 0) * k : e.age * 8)) * 0.14 * (big ? 1.4 : 1); }
      if (e.cd <= 0) pickMove(e, dist, reach);
      break;
    }
    case 'swing': {
      const wind = big ? 0.9 : 0.6, R = big ? e.radius + 2.4 : 2.3;
      if (e.st < wind) { e.lean = -0.3 * e.st / wind; e.sq = 0.25 * e.st / wind; }
      else e.lean = 0.45 * Math.max(0, 1 - (e.st - wind) / 0.4);
      if (e.st > wind && !e.hitDone) {
        e.hitDone = true; clearTele(e);
        const f = { x: Math.sin(e.ang), z: Math.cos(e.ang) };
        if (big) { bossFx('bSwing', e.pos, { R, rot: e.ang, arc: Math.PI * 0.75 }, e); shake = Math.max(shake, 0.2); }
        for (const pl of alivePlayers()) {
          const dx = pl.pos.x - e.pos.x, dz = pl.pos.z - e.pos.z, dd = Math.hypot(dx, dz);
          if (dd < R && (dx * f.x + dz * f.z) / (dd || 1) > Math.cos(Math.PI * 0.375)) hurtPlayer(e, e.boss ? 1.05 : 1, pl);
        }
        if (d.hitRun) e.fleeT = 1.5;   // 沙漠耳廓狐：打完就跑
      }
      if (e.st > wind + 0.6) done(e, e.boss ? rand(1.8, 2.8) * enr : rand(1.4, 2.2));
      break;
    }
    case 'hop': {      // 蓄力 → 跳撲到預警圈
      const W = 0.65, R = big ? 2.8 : 1.3;
      if (e.sub === 0) { const k = e.st / W; e.sq = k * 0.7; if (e.st > W) { e.sub = 1; e.st = 0; } }
      else if (e.sub === 1) {
        const k = Math.min(1, e.st / 0.4);
        e.pos.lerpVectors(e.from, e.landPos, k); e.lift = Math.sin(k * Math.PI) * 1.6; e.sq = -0.25;
        if (k >= 1) {
          clearTele(e); burst(new THREE.Vector3(e.pos.x, 0.3, e.pos.z), d.burst || '#d8ffe0', 8, 3);
          for (const pl of alivePlayers()) {
            if (Math.hypot(pl.pos.x - e.landPos.x, pl.pos.z - e.landPos.z) < R + 0.15) hurtPlayer(e, 1, pl);
          }
          e.sub = 2; e.st = 0;
        }
      } else { e.sq = 0.45 * Math.max(0, 1 - e.st / 0.7); if (e.st > 0.7) done(e, rand(1.8, 2.6)); }
      break;
    }
    case 'charge': {   // 蓄力（直線預警）→ 衝刺
      const W = big ? 0.95 : 0.75, V = big ? 17 : 14, Wd = big ? 2.6 : 1.4;
      if (e.sub === 0) {
        e.lean = -0.35 * Math.min(1, e.st / W); e.sq = 0.3 * Math.min(1, e.st / W);
        e.root.rotation.y = e.ang;
        if (e.st > W) { e.sub = 1; e.st = 0; e.trav = 0; eAnim(e, 'charge', { speed: 1.6 }); if (big) bossFx('bCharge', e.pos.clone(), { R: Wd * 0.5, rot: e.ang, x: V, dur: e.len / V }, e); }
      } else if (e.sub === 1) {
        const step = Math.min(V * dt, e.len - e.trav); e.trav += step;
        e.pos.x += Math.sin(e.ang) * step; e.pos.z += Math.cos(e.ang) * step; e.lean = 0.35;
        if (!big && Math.random() < 0.5) burst(new THREE.Vector3(e.pos.x, 0.3, e.pos.z), d.burst || '#e8d8c0', 1, 2, 1);
        for (const pl of alivePlayers()) {
          if (!e.hitPlayers.has(pl) && Math.hypot(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z) < Wd * 0.5 + 0.45) { e.hitPlayers.add(pl); hurtPlayer(e, e.boss ? 1.3 : 1.2, pl); }   // 命中寬度對齊紅色預警條：走出紅條就安全
        }
        if (e.trav >= e.len - 0.01) { clearTele(e); e.sub = 2; e.st = 0; eAnim(e, 'idle'); }
      } else { e.sq = 0.2; if (e.st > 0.6) done(e, e.boss ? rand(1.6, 2.4) * enr : rand(2.2, 3.2)); }
      break;
    }
    case 'shot': case 'volley': case 'nova': {
      const W = e.state === 'nova' ? 1.05 : big ? 0.85 : 0.6;
      if (!e.hitDone) { e.sq = 0.3 * Math.min(1, e.st / W); if (e.state !== 'nova') e.root.rotation.y = e.ang; }
      if (e.st > W && !e.hitDone) {
        e.hitDone = true; clearTele(e);
        if (e.state === 'nova') { const n = (big ? 12 : 8) + (e.enraged ? 4 : 0); for (let i = 0; i < n; i++) eShoot(e, i / n * Math.PI * 2 + e.age, 6, e.boss ? 0.75 : 0.7); if (big) bossFx('bNova', e.pos, { R: 3.4 }, e); else ring(e.pos, SHOT[d.shot || 'spore'][0], 4, 0.4); if (!big && isNetHost()) netEmit('fx', { k: 'ring', x: +e.pos.x.toFixed(2), z: +e.pos.z.toFixed(2), col: SHOT[d.shot || 'spore'][0], r: 4, life: 0.4 }); }
        else {
          const n = e.state === 'shot' ? (d.n || 1) : (big ? 5 : 3) + (e.enraged ? 2 : 0), sp_ = e.state === 'shot' ? 0.28 : 0.2;
          const a0 = e.ang;   // 鎖定預警方向，讓玩家看清瞄準線後走位就能確實躲開
          if (big && e.state === 'volley') bossFx('bCast', new THREE.Vector3(e.pos.x + Math.sin(a0) * (e.radius + 0.4), 0, e.pos.z + Math.cos(a0) * (e.radius + 0.4)), { R: 1.5, rot: a0 }, e);
          for (let i = 0; i < n; i++) eShoot(e, a0 + (i - (n - 1) / 2) * sp_, big ? 8.5 : 7.5, e.boss ? 0.8 : 0.75);
        }
      }
      if (e.st > W + 0.45) done(e, (e.state === 'shot' ? rand(2.8, 3.6) : rand(2.6, 3.6) * enr) * (d.castCdMul || 1));
      break;
    }
    case 'slam': {
      const R = big ? 3.2 : 2.2, H = big ? 2 : 1.4, wind = big ? 1.18 : 1.15;
      const k = clamp((e.st - 0.35) / (wind - 0.35), 0, 1);
      if (e.st < 0.35) e.sq = e.st / 0.35 * 0.5;
      e.pos.lerpVectors(e.from, e.landPos, k); enemyFace(e, e.landPos.x, e.landPos.z);
      e.root.position.y = Math.sin(k * Math.PI) * H;
      if (e.st > wind && !e.hitDone) {
        e.hitDone = true; e.root.position.y = 0; clearTele(e);
        if (big) bossFx('bSlam', e.landPos, { R }, e); else { ring(e.landPos, '#ffd0a0', R + 0.8); burst(new THREE.Vector3(e.landPos.x, 0.3, e.landPos.z), d.burst || '#e8d8c0', 12, 7, 1.4); } shake = Math.max(shake, big ? 0.4 : 0.2);
        if (!big && isNetHost()) netEmit('fx', { k: 'slam', x: +e.landPos.x.toFixed(2), z: +e.landPos.z.toFixed(2), r: R, big: !!big, col: d.burst || '#e8d8c0' });
        for (const pl of alivePlayers()) {
          if (Math.hypot(pl.pos.x - e.landPos.x, pl.pos.z - e.landPos.z) < R) hurtPlayer(e, d.slamMul ?? (big ? 1.75 : 1.3), pl);
        }
      }
      if (e.st > wind) e.sq = 0.4 * Math.max(0, 1 - (e.st - wind) / 0.4);
      if (e.st > wind + 0.75) done(e, rand(1.5, 2.4) * enr);
      break;
    }
    case 'summon': {
      e.lift = Math.sin(Math.min(1, e.st / 1.4) * Math.PI) * 0.6;
      if (e.st >= 1.4) done(e, rand(0.8, 1.4));
      break;
    }
    default: if (XM[e.state]) XM[e.state].update(e, dt, p, dist, big, enr);
  }
  if (!e.actor) pose(e);
  const L = Math.hypot(e.pos.x, e.pos.z);
  if (L > curArena) { e.pos.x *= curArena / L; e.pos.z *= curArena / L; }
}
function pose(e) {
  if (e.boss) { const wx = e._wx ?? e.pos.x, wz = e._wz ?? e.pos.z, m = Math.hypot(e.pos.x - wx, e.pos.z - wz); e.walkD = (e.walkD || 0) + (m < 0.6 ? m : 0); e._wx = e.pos.x; e._wz = e.pos.z; }   // 走了多遠（手擺動用）
        // 程式生成怪的動作：壓扁／伸長、前傾、跳起、飛行上下飄
  const f = e.fly ? Math.sin(e.age * 3) * 0.18 : 0, s = e.sq;
  e.body.scale.set(1 + s * 0.3, 1 - s * 0.3, 1 + s * 0.3);
  e.body.position.y = e.lift + f; e.body.rotation.x = e.lean; e.body.rotation.z = 0;
  if (e.m3d) BOSS3D.animBoss3d(e.m3d, e.age || 0, e.state === 'chase' || e.state === 'move', !['chase', 'move', 'idle', 'spawn'].includes(e.state), e.state === 'sweep', { y: e.root.position.y, sq: e.sq, lean: e.lean, st: e.state, go: e.walkD });
}
function clearTele(e) { if (e.tele) { e.tele.dead = true; e.tele = null; } }
function done(e, cd) {
  const sty = e.boss && BM.styles[bmKey(e)];
  if (sty && !isUlt(e)) {   // cd＝出招空檔倍率；combo＝[最少,最多] 連續出招，中間幾乎不停，連完休息 rest 秒
    cd *= sty.cd || 1;
    if (sty.combo) { if (!(e.comboN > 0)) e.comboN = Math.round(rand(sty.combo[0], sty.combo[1])); if (--e.comboN > 0) cd = sty.gap ?? 0.25; else cd = Math.max(cd, sty.rest || 0); }
  }
  if (mode === 'main') cd *= e.boss ? (e.hp < e.maxHp * 0.5 ? MAIN_CD.half : MAIN_CD.boss) : e.elite ? MAIN_CD.elite : MAIN_CD.mob; if (e.boss) cd *= 0.9; if (e.elite) cd *= 0.75; if (coopMode) cd *= COOP.cdMul; if (e.star) cd = Math.max(cd, 0.9);
  if (diffRate > 1 && cd > 0) cd = Math.max(cd * 0.4, cd - (Math.max(0, (e.age || 0) - (e._mvAt ?? e.age ?? 0)) + cd) * (1 - 1 / diffRate));   // 困難：一輪「出招＋空檔」加快（倍率見 DIFF_LV），只縮空檔，預警時間不變
  e.state = 'chase'; e.st = 0; e.sub = 0; e.hitDone = false; e.hitPlayers = null; e.warnMove = null; e.warnFlashed = false; e.root.position.y = 0; e.cd = cd; }
// ================= Boss 招式粒子特效（只有畫面；傷害範圍、時間、紅色預警圈都不變） =================
const BOSS_THEME = { general: 'soul', slimeKing: 'slime', grassKing: 'leaf', beeCaptain: 'honey', treeGuard: 'candy', queenTree: 'honey', skMage: 'dark', rockScorpion: 'sand', hourglassLord: 'sand', iceWolf: 'ice', snowman: 'ice', frostColossus: 'ice', darkLord: 'shadow', twinSun: 'sun', twinMoon: 'moon' };
const bossTh = (e) => e.type === 'dragon' || e.flame ? { blue: 'blue', dark: 'hell' }[e.flame] || 'fire' : BOSS_THEME[e.type] || ['dark', 'leaf', 'honey', 'sand', 'ice', 'dark'][P.chapterOf(curStage)] || 'dark';   // 菁英依章節配色
function bossFx(name, at, o, e) {   // 自己放一份，雙人時也請隊友那邊放同一份
  const th = bossTh(e), r2 = (v) => +(v || 0).toFixed(2);
  playBossFx(name, at, { ...o, th }, e);
  if (isNetHost() && !net.inRemoteFx) netEmit('fx', { k: 'bfx', n: name, x: r2(at.x), z: r2(at.z), R: r2(o.R), th, rot: +(o.rot || 0).toFixed(3), arc: o.arc && +o.arc.toFixed(3), dur: o.dur && r2(o.dur), xx: r2(o.x), eid: e.nid || 0 });
}
function playBossFx(name, at, o, e) {
  if (name === 'bCharge') {   // 衝撞：跟著 Boss 實際跑的距離走，被打斷就停
    const x0 = at.x, z0 = at.z, sx = Math.sin(o.rot), cz = Math.cos(o.rot), T = o.dur; let far = 0;
    return skFx(name, at, { ...o, dur: T + 1.1, tick: (U, t) => { const on = t < T && e && e.alive && (isNetGuest() || (e.state === 'charge' && e.sub === 1)); if (on) far = Math.max(far, (e.pos.x - x0) * sx + (e.pos.z - z0) * cz); U.uTo.value.x = far; U.uTo.value.y = on ? 1 : Math.max(0, U.uTo.value.y - 0.12); } });
  }
  if (name === 'bGather') return skFx(name, at, { ...o, tick: (U, t, g) => { if (!e || !e.alive || (!isNetGuest() && e.state !== o.st)) return false; g.position.set(e.pos.x, 0, e.pos.z); } });
  return skFx(name, at, o);
}
const bossMeteor = (pt, T) => later(Math.max(0, T - 1.3), () => { if (state !== 'play') return; const n = fxs.length; skFx('storm', pt, { R: 2.1, tier: 9 }); if (T < 1.3 && fxs[n]) fxs[n].t = 1.3 - T; });   // 隕石固定 1.3 秒落地，對準傷害時間
function bossBreath(e, key, getAng, life, st, half) {   // 三頭龍噴火：每個頭一道火流，跟著嘴巴走
  const m0 = mouthPos(e, key);
  return skFx('bBreath', m0, { R: 1, dur: life, th: bossTh(e), arc: half, x: Math.max(6, 11 - Math.hypot(m0.x - e.pos.x, m0.z - e.pos.z)), tick: (U, t, g) => {
    if (!e.alive || (!isNetGuest() && e.state !== st)) return false;
    const mp = mouthPos(e, key); g.position.copy(mp); g.rotation.y = getAng(); U.uTo.value.y = mp.y;
  } });
}
function pickMove(e, dist, reach) {
  const d = e.d, big = e.big, moves = e.moves || d.moves;
  const noClose = !moves.some(m => m === 'swing' || m === 'grab' || m === 'hop' || m === 'pulse' || m === 'boom' || m === 'shot' || m === 'volley' || m === 'nova' || m === 'lob');
  const ok = {
    swing: dist <= reach + 0.4, hop: dist < (big ? 8 : 3.4), charge: (noClose || dist > 2.5) && dist < 13,
    shot: dist < 11, volley: dist < 14, nova: dist < 12, slam: big ? dist > 3.5 && dist < 11 : dist > 2.2 && dist < 7,
    summonOnly: e.boss && e.age - (e.lastSummon ?? -99) >= (d.summonCd || 0) && enemies.filter(o => o.alive && !o.boss).length < (coopMode ? COOP.summon + 1 : 3),
    lob: dist < 11, roll: (noClose || dist > 2) && dist < 12, boom: dist < 2.4, spikes: dist < 10, burrow: dist > 3 && dist < 12, boomerang: dist < 10,
    grab: dist <= reach + 0.4, blink: dist > 3 && dist < 12, snowroll: dist > 2 && dist < 12, pulse: dist < 3.8, thrust3: dist > 1.8 && dist < 9, laser: dist < 9,
    breath: dist < 11, sweep: dist < 11, quake: dist < 13, tail: dist < 7, meteorRain: dist < 15,
    mend: !!mendTarget(e), guardAlly: !!guardTarget(e),
    decoy: !d.decoy && e.age - (e.lastDecoy ?? -99) > 9 && enemies.filter(o => o.alive && o.d.decoy).length < 2,
  };
  const c = moves.filter(m => { const b = BM.moves[m]; return b ? dist >= b.range[0] && dist <= b.range[1] && (!b.can || b.can(e)) : ok[m]; });
  if (!c.length) return;
  if (!e.boss) { startMove(e, c[Math.floor(Math.random() * c.length)]); return; }
  // Boss：專屬招式比重較高，而且盡量不連續用同一招
  const fresh = c.length > 1 ? c.filter(m => m !== e.lastMove) : c, wt = (m) => (BM.moves[m] ? BM.moves[m].w || 2 : 1);
  let k = Math.random() * fresh.reduce((a, m) => a + wt(m), 0); const pick = fresh.find(m => (k -= wt(m)) <= 0) || fresh[0];
  e.lastMove = pick; startMove(e, pick);
}
// Boss 重招預警（只在 e.boss 且具完美格擋／閃避機會的招式觸發；數值為出手前搖秒數，與傷害對齊）
const BOSS_WARN_MOVES = { swing: 0.9, volley: 0.85, charge: 0.95, nova: 1.05, slam: 1.18, breath: 1.0, sweep: 1.1, quake: 0.9, tail: 1.1, meteorRain: 1.2 };
function startMove(e, m) {
  e.ghost = false;
  const p = (e.target || player).pos, big = e.big;
  e._mvAt = e.age || 0; e.st = 0; e.sub = 0; e.hitDone = false; e.hitPlayers = new Set();
  e.warnMove = null; e.warnDur = 0; e.warnFlashed = false;
  e.ang = Math.atan2(p.x - e.pos.x, p.z - e.pos.z);
  if (m === 'summonOnly') return summon(e);
  e.state = m;
  if (e.boss && BOSS_WARN_MOVES[m]) {
    const wd = BOSS_WARN_MOVES[m];
    e.warnMove = m; e.warnDur = wd; e.warnFlashed = false;
    AU.sfx('bossWarn');
    if (isNetHost() && !net.inRemoteFx) netEmit('fx', { k: 'bossWarn', eid: e.nid || 0, move: m, dur: wd });
  }
  if (XM[m]) { XM[m].start(e, p, big); return; }
  if (m === 'swing') {
    e.tele = telegraph(e.pos, big ? e.radius + 2.4 : 2.3, big ? 0.9 : 0.6, { arc: Math.PI * 0.75, angle: e.ang });
    eAnim(e, 'swing', { loop: false, speed: big ? 0.75 : 0.9 });
  } else if (m === 'hop') {
    e.landPos = p.clone(); e.from = e.pos.clone(); e.tele = telegraph(e.landPos, big ? 2.8 : 1.3, 0.65 + 0.4);
  } else if (m === 'charge') {
    const dist = Math.hypot(p.x - e.pos.x, p.z - e.pos.z);
    e.len = Math.min(dist + 3, big ? 15 : 12); e.from = e.pos.clone();
    e.tele = telegraph(e.pos, 0, big ? 0.95 : 0.75, { rect: [e.len, big ? 2.6 : 1.4], angle: e.ang });
    eAnim(e, 'idle');
  } else if (m === 'shot') {
    e.tele = telegraph(e.pos, 0, 0.6, { rect: [9.5, (e.d.n || 1) > 1 ? 1.5 : 0.55], angle: e.ang, op: 0.12, fillOp: 0.22, subtle: true });
    eAnim(e, 'shot', { loop: false });
  } else if (m === 'volley') {
    e.tele = telegraph(e.pos, big ? 10 : 8, big ? 0.85 : 0.6, { arc: big ? 0.95 : 0.65, angle: e.ang, op: 0.14, fillOp: 0.24, subtle: !big });
    eAnim(e, 'shot', { loop: false });
    if (big) bossFx('bGather', e.pos, { R: 1.9, x: 1.6, dur: 0.85, st: 'volley' }, e);
  } else if (m === 'nova') { eAnim(e, 'cast', { loop: false }); e.tele = telegraph(e.pos, big ? 3 : 2, 1.05); if (big) bossFx('bGather', e.pos, { R: 2.7, x: 1.6, dur: 1.05, st: 'nova' }, e); }
  else if (m === 'slam') {
    e.landPos = p.clone(); e.from = e.pos.clone();
    e.tele = telegraph(e.landPos, big ? 3.2 : 2.2, big ? 1.18 : 1.15); eAnim(e, 'slam', { loop: false, speed: 0.9 });
  }
}
// ================= 擴充招式（新小怪＋三頭炎龍） =================
const moveMul = (p) => (p.rootT > 0 ? 0 : p.slowT > 0 ? 0.55 : 1);
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const hazards = [];
function addHazard(x, z, r, life, kind, src) {
  const h = { x, z, r, life, t: 0, kind, src, tick: 0, pTicks: new Map(), used: false, gone: false };
  skFx({ mud: 'hzMud', sand: 'hzSand', fire: 'hzFire', dust: 'hzDust' }[kind] || 'hzMud', new THREE.Vector3(x, 0, z), { R: r, dur: life, tick: (U) => { U.uDur.value = h.life; return h.gone ? false : undefined; } });
  hazards.push(h);
  if (isNetHost() && !net.inRemoteFx) netEmit('haz', { x: +x.toFixed(2), z: +z.toFixed(2), r: +r.toFixed(2), life: +life.toFixed(2), kind });
}
function clearHazards() { hazards.forEach(h => { h.gone = true; }); hazards.length = 0; }
function updateHazards(dt) {
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i]; h.t += dt; h.tick -= dt;
    if (state === 'play' && !isNetGuest()) {
      let dustHit = false;
      for (const p of alivePlayers()) {
        if (Math.hypot(p.pos.x - h.x, p.pos.z - h.z) >= h.r) continue;
        if (h.kind === 'mud') p.slowT = Math.max(p.slowT || 0, 0.3);
        else if (h.kind === 'sand') {   // 流沙：慢慢拉向中心
          const dx = h.x - p.pos.x, dz = h.z - p.pos.z, L = Math.hypot(dx, dz);
          if (L > 0.2 && p.state !== 'dodge') { p.pos.x += dx / L * 1.7 * dt; p.pos.z += dz / L * 1.7 * dt; }
          p.slowT = Math.max(p.slowT || 0, 0.3);
          if (h.t >= (h.pTicks.get(p) || 0)) { h.pTicks.set(p, h.t + 0.8); dotPlayer(h.src, 0.2, p); }
        }
        else if (h.kind === 'fire') { if (h.t >= (h.pTicks.get(p) || 0)) { h.pTicks.set(p, h.t + 0.6); dotPlayer(h.src, 0.3, p); } }
        else if (h.kind === 'dust' && !h.used) { dustHit = true; dazePlayer(0.7, p); }
      }
      if (dustHit) { h.used = true; h.life = Math.min(h.life, h.t + 0.5); }
    }
    if (h.t >= h.life) { h.gone = true; hazards.splice(i, 1); }
  }
}
// 怪物的傷害有一部分按「最大生命的比例」算（以認真裝為準）：好裝備仍然有用，但不會好到打不死；裝備差的也不會一下就倒
const hitRefs = new Map();
function hitRef(key, adv) {
  if (mode !== 'main' && mode !== 'challenge') return null;
  const st = mode === 'challenge' ? P.STAGES : curStage, id = `${mode}|${st}|${key}|${adv}`;
  if (!hitRefs.has(id)) {
    const r = P.refProfile(st, key, 'mid'); if (r.adv && adv) r.adv = adv;
    const c = P.calcStats(r); hitRefs.set(id, { hp: c.hp, def: c.def, mdr: mode === 'main' ? 1 - P.mainDr(r.equip, st) / 100 : 1 });
  }
  return hitRefs.get(id);
}
function heroHit(src, mult, p, crit) {   // 怪物打主角的基本傷害
  const atk = (src ? src.atk : 30) * (p.even || 1); let { d } = calcDmg(atk * p.mdrMul, mult, p.def, crit);
  if (src && p.ref) {
    const w = mode === 'challenge' ? BOSS_PCT.star : curStage < 24 ? (src.boss ? BOSS_PCT.early : 0) : src.boss ? BOSS_PCT.main : BOSS_PCT.mob, r = p.ref;
    const own = Math.max(1, atk * p.mdrMul * mult - p.def * 0.5), mid = Math.max(1, atk * r.mdr * mult - r.def * 0.5) * p.maxHp / ((p.bless || 1) * r.hp);
    d = Math.max(1, Math.round(d * (1 - w + w * Math.max(0.6, Math.min(1.5, mid / own)))));   // 上下限：高等級來幫忙的隊友不會被打回原形
  }
  return { d };
}
function noteHurt(p) {   // 結算評價用：最低血量、有沒有受傷
  const frac = Math.max(0, p.hp) / Math.max(1, p.maxHp); if (p.cStat && frac < p.cStat.minHpFrac) p.cStat.minHpFrac = frac;
  if (isLocal(p)) { stats.tookDmg = true; if (frac < (stats.minHpFrac ?? 1)) stats.minHpFrac = frac; }
}
function softenHit(p, d) {   // 主角身上的減傷效果（裝備、職業、技能、寵物），一般受傷、格擋、持續傷害都用同一套
  if (p.dr > 0) d *= 1 - Math.min(40, p.dr) / 100;
  if (p.adv === 'berserker') d *= rageGuard(p);
  if (p.guard > 0) d *= 0.90;
  if (p.regen > 0) d *= 0.88;
  if (p.petGuard > 0) d *= 0.85;
  if (p.adv === 'paladin' && p.advT >= 2) d *= 0.92;
  return Math.max(1, Math.round(d));
}
function dotPlayer(src, mult, target = player) {   // 持續傷害（不打斷動作）
  if (isNetGuest()) return;
  const p = target || player; if (!p || !isAlivePlayer(p) || p.iframe > 0) return;
  let { d } = heroHit(src, mult, p, 0);
  d = mageAbsorb(p, sigAbsorb(p, softenHit(p, d))); p.hp -= d; floatText(d || '護盾', p.pos, d ? 'hurt' : 'info'); if (d) { AU.sfx('hurt'); noteHurt(p); }
  if (p.hp <= 0) handlePlayerDown(p);
}
function dazePlayer(t, target = player) {
  if (isNetGuest()) return;
  const p = target || player; if (!p || !isAlivePlayer(p) || p.iframe > 0 || p.state === 'skill' || p.state === 'dodge' || p.stunImm > 0) return;
  setState(p, 'hit'); p.dur = t; p.stunImm = 3; p.a.play(p.c.anim.hit, { loop: false, speed: 0.9 }); floatText('暈眩！', p.pos, 'info');
}
function hitTick(e, mult, target = player) {
  const p = target || player;
  if (!e.nextHits) e.nextHits = new Map();
  if ((e.nextHits.get(p) || 0) > e.age) return;
  e.nextHits.set(p, e.age + 0.5);
  hurtPlayer(e, mult, p);
}   // 持續型攻擊：每 0.5 秒最多判一次
function inCone(e, p, R, ang, half) { const dx = p.x - e.pos.x, dz = p.z - e.pos.z; return Math.hypot(dx, dz) < R && Math.abs(angDiff(Math.atan2(dx, dz), ang)) < half; }
function mendTarget(e) { let best = null, bh = 0.85; for (const o of enemies) { if (o === e || !o.alive || o.boss || o.state === 'spawn') continue; const k = o.hp / o.maxHp; if (k < bh && Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < 9) { bh = k; best = o; } } return best; }
function guardTarget(e) { let best = null, bd = 8; for (const o of enemies) { if (o === e || !o.alive || o.boss || o.shieldT > 0 || o.state === 'spawn') continue; const d = Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z); if (d < bd) { bd = d; best = o; } } return best || (e.shieldT > 0 ? null : e); }   // 優先幫隊友，沒有才套自己
const ENEMY_BITS = { boomer: new THREE.TorusGeometry(0.42, 0.11, 6, 14, Math.PI * 1.3), snow: new THREE.IcosahedronGeometry(0.55, 1),
  bm: new THREE.MeshStandardMaterial({ color: '#ff9a3d', emissive: '#ff6a1a', emissiveIntensity: 0.5, flatShading: true }), sm: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#bfe6ff', emissiveIntensity: 0.25, flatShading: true }) };
function lobBall(from, to, dur, color) {   // 拋物線飛過去的小球（純特效）
  const m = bossShotMesh(hexOf(color), 0.75), a = from.clone().setY(1.2), n = new THREE.Vector3();
  const at = (v, k) => { v.lerpVectors(a, to, k); v.y = 1.2 * (1 - k) + Math.sin(k * Math.PI) * 4; return v; };
  return addFx(m, dur, (o, k) => { at(o.position, k); o.lookAt(at(n, Math.min(1.02, k + 0.02))); });
}
function lobHit(e, pt, L) {
  fxLob(pt, L.r, L.fx, L.zone);
  if (isNetHost()) netEmit('fx', { k: 'lobHit', x: +pt.x.toFixed(2), z: +pt.z.toFixed(2), r: L.r, fx: L.fx || '', zone: L.zone || '' });
  if (L.mult) {
    for (const pl of alivePlayers()) {
      if (Math.hypot(pl.pos.x - pt.x, pl.pos.z - pt.z) < L.r) hurtPlayer(e, L.mult, pl);
    }
  }
  if (L.zone) addHazard(pt.x, pt.z, L.r * 1.05, L.zone === 'dust' ? 3 : 4.5, L.zone, e);
}
function mouthPos(e, k) { const o = e[k]; if (!o) return new THREE.Vector3(e.pos.x, 3, e.pos.z); const v = new THREE.Vector3(); o.getWorldPosition(v); return v; }
const XM = {
  lob: {   // 泥巴／土塊／鱗粉／流沙／光柱／冰錐／雪砲：地上先出預警圈，再落下
    start(e, p) {
      const L = e.d.lob, n = (L.n || 1) + (e.elite ? 1 : 0), W = L.delay || 0.9; e.lobPts = []; e.lobDone = 0;
      for (let i = 0; i < n; i++) {
        const a = rand(0, 7), r = i === 0 ? 0 : rand(1.4, L.spread || 2.6);
        const pt = new THREE.Vector3(p.x + Math.cos(a) * r, 0, p.z + Math.sin(a) * r); e.lobPts.push(pt);
        telegraph(pt, L.r, W + i * 0.15);
        if (L.fx !== 'pillar') { const c = { mud: '#8a6a3a', dust: '#ffb0f0', sand: '#e6c27a' }[L.zone] || (L.fx === 'ice' ? '#bff4ff' : '#9a7a50'); later(i * 0.15, () => { if (e.alive && e.state === 'lob' && state === 'play') { lobBall(e.pos, pt, W, c); if (isNetHost()) netEmit('fx', { k: 'lob', x0: +e.pos.x.toFixed(2), z0: +e.pos.z.toFixed(2), x1: +pt.x.toFixed(2), z1: +pt.z.toFixed(2), dur: W, col: c }); } }); }
      }
      enemyFace(e, p.x, p.z); eAnim(e, 'shot', { loop: false });
    },
    update(e) {
      const L = e.d.lob, W = L.delay || 0.9, n = e.lobPts.length;
      e.sq = 0.3 * Math.max(0, 1 - Math.abs(e.st - 0.3) / 0.3);
      while (e.lobDone < n && e.st > W + e.lobDone * 0.15) { lobHit(e, e.lobPts[e.lobDone], L); e.lobDone++; }
      if (e.st > W + n * 0.15 + 0.35) done(e, rand(2.6, 3.6));
    },
  },
  roll: {   // 刺球蝟：縮成球滾過來，會慢慢轉彎
    start(e) { e.tele = telegraph(e.pos, 0, 0.6, { rect: [7, 1.4], angle: e.ang }); },
    update(e, dt, p) {
      if (e.sub === 0) { e.sq = 0.45 * Math.min(1, e.st / 0.6); e.root.rotation.y = e.ang; if (e.st > 0.6) { e.sub = 1; e.st = 0; clearTele(e); } return; }
      if (e.sub === 1) {
        e.ang += clamp(angDiff(Math.atan2(p.x - e.pos.x, p.z - e.pos.z), e.ang), -1.4 * dt, 1.4 * dt); e.root.rotation.y = e.ang;
        e.pos.x += Math.sin(e.ang) * 9 * dt; e.pos.z += Math.cos(e.ang) * 9 * dt; e.lean = e.st * 16; e.sq = 0.35;
        if ((e.dirtT = (e.dirtT || 0) - dt) <= 0) { e.dirtT = 0.11; dirtAt(e, 'sand', 0.8); }
        if (!e.hitDone) {
          let any = false;
          for (const pl of alivePlayers()) {
            if (Math.hypot(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z) < e.radius + 0.55) { any = true; hurtPlayer(e, 1.1, pl); }
          }
          if (any) { e.hitDone = true; e.st = 99; }
        }
        if (e.st > 1.7) { e.sub = 2; e.st = 0; }
        return;
      }
      e.sq = 0.2 * Math.max(0, 1 - e.st / 0.5); if (e.st > 0.6) done(e, rand(2.2, 3.2));
    },
  },
  boom: {   // 橡果炸彈鼠／南瓜炸彈：閃紅光後自爆
    start(e) { e.tele = telegraph(e.pos, 2.4, 1.0); floatText('💣', e.pos, 'info'); },
    update(e, dt, p) {
      e.sq = 0.2 + 0.2 * Math.sin(e.st * 28);
      if (Math.floor(e.st * 8) % 2 === 0) { e.mats.forEach(m => m.emissive && m.emissive.set('#ff2a2a')); e.flashT = 0.07; }
      if (e.st > 1.0 && e.alive) {
        clearTele(e); const c = e.pos.clone();
        fxBoom(c);
        if (isNetHost()) netEmit('fx', { k: 'boom', x: +c.x.toFixed(2), z: +c.z.toFixed(2) });
        for (const pl of alivePlayers()) {
          if (Math.hypot(pl.pos.x - c.x, pl.pos.z - c.z) < 2.4) hurtPlayer(e, 1.6, pl);
        }
        if (e.d.boomFire) addHazard(c.x, c.z, 2.0, 3.5, 'fire', e);
        killEnemy(e);
      }
    },
  },
  spikes: {   // 藤蔓花：地上一排藤刺朝玩家冒出
    start(e, p) {
      enemyFace(e, p.x, p.z); e.spk = []; e.spkDone = 0;
      for (let i = 0; i < 7; i++) { const d = 1.3 + i * 1.15, pt = new THREE.Vector3(e.pos.x + Math.sin(e.ang) * d, 0, e.pos.z + Math.cos(e.ang) * d); e.spk.push(pt); telegraph(pt, 0.85, 0.8 + i * 0.07); }
      eAnim(e, 'cast', { loop: false });
    },
    update(e, dt, p) {
      e.sq = 0.3 * Math.min(1, e.st / 0.5);
      while (e.spkDone < 7 && e.st > 0.8 + e.spkDone * 0.07) {
        const pt = e.spk[e.spkDone++];
        fxThorn(pt);
        if (isNetHost()) netEmit('fx', { k: 'spike', x: +pt.x.toFixed(2), z: +pt.z.toFixed(2) });
        for (const pl of alivePlayers()) {
          if (!e.hitPlayers.has(pl) && Math.hypot(pl.pos.x - pt.x, pl.pos.z - pt.z) < 0.95) { e.hitPlayers.add(pl); hurtPlayer(e, 1.1, pl); }
        }
      }
      if (e.st > 0.8 + 7 * 0.07 + 0.4) done(e, rand(2.6, 3.4));
    },
  },
  mend: {   // 螢火蟲護士：幫最需要的怪補血
    start(e) { e.mendT = mendTarget(e); if (e.mendT) magicCircle(e.mendT.pos, '#8dff9c', 1.2, 0.9, e.mendT.pos); eAnim(e, 'cast', { loop: false }); },
    update(e) {
      e.lift = Math.sin(Math.min(1, e.st / 0.9) * Math.PI) * 0.4;
      if (e.st > 0.9 && !e.hitDone) {
        e.hitDone = true; const o = e.mendT;
        if (o && o.alive) { const n = Math.round(o.maxHp * (o.elite ? 0.08 : 0.14)); o.hp = Math.min(o.maxHp, o.hp + n); skFx('uDash', e.pos, { y: 0, to: o.pos, th: '#4fe07a', dur: 0.55 }); floatText('+' + n, o.pos, 'heal'); rise(o.pos, '#8dff9c', 10, 0.9, 'plus'); }
      }
      if (e.st > 1.2) done(e, rand(5.5, 7.0));
    },
  },
  guardAlly: {   // 冰晶龜：替附近的怪套護盾（傷害減半 5 秒）
    start(e) { e.gT = guardTarget(e); eAnim(e, 'cast', { loop: false }); if (e.gT) ring(e.gT.pos, '#9fe8ff', 2, 0.5); },
    update(e) {
      e.sq = 0.3 * Math.min(1, e.st / 0.6);
      if (e.st > 0.7 && !e.hitDone) {
        e.hitDone = true; const o = e.gT;
        if (o && o.alive && !o.bubble) {
          o.shieldT = 5; o.bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: '#9fe8ff', transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending }));
          o.bubble.scale.set(o.radius * 1.6, (o.height || 2) * 0.7, o.radius * 1.6); o.bubble.position.y = (o.height || 2) * 0.45; o.root.add(o.bubble); floatText('護盾！', o.pos, 'info');
        }
      }
      if (e.st > 1.1) done(e, rand(4, 5));
    },
  },
  burrow: {   // 沙蟲：鑽地 → 從玩家腳下冒出
    start(e) { dirtAt(e, 'sand', 1.6); },
    update(e, dt, p) {
      if (e.sub === 0) { e.lift = -1.6 * Math.min(1, e.st / 0.5); if (e.st > 0.5) { e.sub = 1; e.st = 0; e.hidden = true; e.body.visible = false; if (e.bar) e.bar.style.visibility = 'hidden'; } return; }
      if (e.sub === 1) {
        moveToward(e, p.x, p.z, 7, dt); if ((e.dirtT = (e.dirtT || 0) - dt) <= 0) { e.dirtT = 0.11; dirtAt(e, 'sand'); }
        if (e.st > 1.0) { e.sub = 2; e.st = 0; e.landPos = p.clone(); e.tele = telegraph(e.landPos, 1.9, 0.6); }
        return;
      }
      if (e.sub === 2) {
        moveToward(e, e.landPos.x, e.landPos.z, 12, dt);
        if (e.st > 0.6) {
          e.pos.x = e.landPos.x; e.pos.z = e.landPos.z; e.sub = 3; e.st = 0; clearTele(e); e.hidden = false; e.body.visible = true; if (e.bar) e.bar.style.visibility = '';
          skFx('mLand', e.pos, { y: 0, R: 2.2, th: 'sand' }); dirtAt(e, 'sand', 1.8); shake = Math.max(shake, 0.2); AU.sfx('boom');
          for (const pl of alivePlayers()) {
            if (Math.hypot(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z) < 1.9) hurtPlayer(e, 1.4, pl);
          }
        }
        return;
      }
      e.lift = 0.8 * Math.max(0, 1 - e.st / 0.4); if (e.st > 0.7) done(e, rand(3, 4));
    },
  },
  boomerang: {   // 回旋鏢蜥蜴：丟出去會飛回來
    start(e, p) { enemyFace(e, p.x, p.z); eAnim(e, 'shot', { loop: false }); },
    update(e, dt, p) {
      e.sq = 0.3 * Math.min(1, e.st / 0.5);
      if (e.st > 0.5 && !e.hitDone) {
        e.hitDone = true; const a = Math.atan2(p.x - e.pos.x, p.z - e.pos.z), dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
        const m = new THREE.Mesh(ENEMY_BITS.boomer, ENEMY_BITS.bm); m.rotation.x = Math.PI / 2; m.position.set(e.pos.x + dir.x, 1.0, e.pos.z + dir.z); scene.add(m);
        const v = dir.multiplyScalar(11);
        projectiles.push({ m, friendly: false, v, life: 3.2, src: e, mult: 0.9, color: '#ffb04d', boomer: true, rad: 0.8 });
        if (isNetHost()) netEmit('eproj', { kind: 'boomer', x: +m.position.x.toFixed(2), y: 1.0, z: +m.position.z.toFixed(2), vx: +v.x.toFixed(2), vz: +v.z.toFixed(2), life: 3.2, eid: e.nid || 0 });
      }
      if (e.st > 1.0) done(e, rand(3, 3.8));
    },
  },
  grab: {   // 鹽晶螃蟹：大鉗子夾住，短暫不能移動
    start(e) { e.tele = telegraph(e.pos, 2.4, 0.7, { arc: Math.PI * 0.6, angle: e.ang }); eAnim(e, 'swing', { loop: false }); },
    update(e, dt, p) {
      if (e.st < 0.7) { e.lean = -0.3 * e.st / 0.7; e.sq = 0.25 * e.st / 0.7; return; }
      if (!e.hitDone) {
        e.hitDone = true; clearTele(e);
        for (const pl of alivePlayers()) {
          if (inCone(e, pl.pos, 2.4, e.ang, Math.PI * 0.3)) { const hp0 = pl.hp; hurtPlayer(e, 0.9, pl); if (isAlivePlayer(pl) && pl.hp < hp0) { pl.rootT = 1.0; floatText('被夾住了！', pl.pos, 'info'); } }
        }
      }
      e.lean = 0.4 * Math.max(0, 1 - (e.st - 0.7) / 0.4); if (e.st > 1.3) done(e, rand(2, 3));
    },
  },
  blink: {   // 雪兔忍者／影子貓：消失 → 出現在玩家背後偷襲
    start(e) { skFx('mVanish', e.pos, { y: 0, R: 1.1, th: e.type === 'shadowCat' ? 'dark' : 'ice' }); e.body.visible = false; e.hidden = true; if (e.bar) e.bar.style.visibility = 'hidden'; },
    update(e, dt, p) {
      if (e.sub === 0) {
        if (e.st > (e.type === 'shadowCat' ? 0.8 : 0.45)) {
          const tgt = e.target || player;
          const f = tgt.facing + rand(-0.65, 0.65), bx = p.x - Math.sin(f) * 2.0, bz = p.z - Math.cos(f) * 2.0, L = Math.hypot(bx, bz), k = L > ARENA - 1 ? (ARENA - 1) / L : 1;
          e.pos.set(bx * k, 0, bz * k); e.body.visible = true; e.hidden = false; if (e.bar) e.bar.style.visibility = '';
          skFx('mVanish', e.pos, { y: 0, R: 1.1, th: e.type === 'shadowCat' ? 'dark' : 'ice' }); e.ang = Math.atan2(p.x - e.pos.x, p.z - e.pos.z); e.root.rotation.y = e.ang;
          e.tele = telegraph(e.pos, 2.3, 0.5, { arc: Math.PI * 0.75, angle: e.ang }); eAnim(e, 'swing', { loop: false }); e.sub = 1; e.st = 0;
        }
        return;
      }
      if (e.sub === 1) {
        e.root.rotation.y = e.ang;
        if (e.st > 0.5) {
          clearTele(e);
          for (const pl of alivePlayers()) {
            if (inCone(e, pl.pos, 2.3, e.ang, Math.PI * 0.375)) hurtPlayer(e, 1.1, pl);
          }
          e.sub = 2; e.st = 0;
        }
        else { e.lean = -0.3 * e.st / 0.5; }
        return;
      }
      e.lean = 0.4 * Math.max(0, 1 - e.st / 0.4); if (e.st > 0.6) done(e, rand(3, 4));
    },
  },
  snowroll: {   // 小雪怪寶寶：滾出越滾越大的雪球
    start(e, p) { enemyFace(e, p.x, p.z); e.tele = telegraph(e.pos, 0, 0.7, { rect: [14, 2.2], angle: e.ang }); eAnim(e, 'shot', { loop: false }); },
    update(e) {
      e.root.rotation.y = e.ang; e.sq = 0.35 * Math.min(1, e.st / 0.7);
      if (e.st > 0.7 && !e.hitDone) {
        e.hitDone = true; clearTele(e); const dir = new THREE.Vector3(Math.sin(e.ang), 0, Math.cos(e.ang));
        const m = new THREE.Mesh(ENEMY_BITS.snow, ENEMY_BITS.sm); m.position.set(e.pos.x + dir.x * 1.2, 0.5, e.pos.z + dir.z * 1.2); scene.add(m);
        const v = dir.multiplyScalar(7.5);
        projectiles.push({ m, friendly: false, v, life: 2.0, src: e, mult: 1.3, color: '#ffffff', grow: true, rad: 0.55 });
        if (isNetHost()) netEmit('eproj', { kind: 'snow', x: +m.position.x.toFixed(2), y: 0.5, z: +m.position.z.toFixed(2), vx: +v.x.toFixed(2), vz: +v.z.toFixed(2), life: 2.0 });
      }
      if (e.st > 1.1) done(e, rand(3, 4));
    },
  },
  pulse: {   // 極光水母：放電環
    start(e) { e.tele = telegraph(e.pos, 3.4, 1.0); eAnim(e, 'cast', { loop: false }); },
    update(e, dt, p) {
      e.lift = 0.3 * Math.min(1, e.st); if (Math.random() < 0.3) burst(new THREE.Vector3(e.pos.x + rand(-1, 1), 1.2, e.pos.z + rand(-1, 1)), Math.random() < 0.5 ? '#8affd0' : '#c58cff', 1, 2, 0.9, 0);
      if (e.st > 1.0 && !e.hitDone) {
        e.hitDone = true; clearTele(e); fxPulse(e.pos);
        if (isNetHost()) netEmit('fx', { k: 'pulse', x: +e.pos.x.toFixed(2), z: +e.pos.z.toFixed(2) });
        for (const pl of alivePlayers()) { if (Math.hypot(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z) < 3.4) hurtPlayer(e, 1.1, pl); }
      }
      if (e.st > 1.4) done(e, rand(2.6, 3.6));
    },
  },
  thrust3: {   // 發條兵：連續三段突刺
    start(e) { e.tele = null; },
    update(e, dt, p) {
      if (e.sub % 2 === 0) {
        if (!e.tele) { e.ang = Math.atan2(p.x - e.pos.x, p.z - e.pos.z); e.root.rotation.y = e.ang; e.tele = telegraph(e.pos, 0, 0.4, { rect: [3.4, 1.3], angle: e.ang }); e.hitPlayers = new Set(); }
        e.lean = -0.3; if (e.st > 0.4) { clearTele(e); e.sub++; e.st = 0; e.trav = 0; AU.sfx('swing'); }
        return;
      }
      const step = Math.min(18 * dt, 3.2 - e.trav); e.trav += step; e.pos.x += Math.sin(e.ang) * step; e.pos.z += Math.cos(e.ang) * step; e.lean = 0.45;
      for (const pl of alivePlayers()) {
        if (!e.hitPlayers.has(pl) && Math.hypot(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z) < e.radius + 0.9) { e.hitPlayers.add(pl); hurtPlayer(e, 0.8, pl); }
      }
      if (e.trav >= 3.19) { e.sub++; e.st = 0; if (e.sub >= 6) done(e, rand(2.6, 3.4)); }
    },
  },
  decoy: {   // 鏡子精：變出一個分身
    start(e) { e.lastDecoy = e.age; eAnim(e, 'cast', { loop: false }); flash(new THREE.Vector3(e.pos.x, 1, e.pos.z), '#dff8ff', 1.2, 0.3); },
    update(e) {
      e.lift = 0.3 * Math.sin(Math.min(1, e.st / 0.7) * Math.PI);
      if (e.st > 0.7 && !e.hitDone) { e.hitDone = true; const a = rand(0, 7); spawnEnemy('mirrorDecoy', new THREE.Vector3(e.pos.x + Math.cos(a) * 2, 0, e.pos.z + Math.sin(a) * 2)); }
      if (e.st > 1.0) done(e, rand(2, 3));
    },
  },
  laser: {   // 星球機器人：雷射光束慢慢掃過
    start(e) { e.dirS = Math.random() < 0.5 ? 1 : -1; e.a0 = e.ang; e.tele = telegraph(e.pos, 10.3, 0.9, { arc: 0.9 + 0.25, angle: e.ang + e.dirS * 0.45 }); e.root.rotation.y = e.ang; },
    update(e, dt, p) {
      e.root.rotation.y = e.ang;
      if (e.sub === 0) {
        if (Math.random() < 0.4) burst(new THREE.Vector3(e.pos.x + Math.sin(e.ang), 1, e.pos.z + Math.cos(e.ang)), '#ff8ad0', 1, 1, 0.8, 0);
        if (e.st > 0.9) {
          clearTele(e); e.sub = 1; e.st = 0; AU.sfx('cast_blink');
          fxBeam(e, () => e.ang, () => e.alive && e.state === 'laser' && e.sub === 1, 1.4);
          if (isNetHost()) netEmit('fx', { k: 'laser', eid: e.nid || 0, a0: +e.a0.toFixed(3), dirS: e.dirS });
        }
        return;
      }
      if (e.sub === 1) {
        e.ang = e.a0 + e.dirS * 0.9 * Math.min(1, e.st / 1.3);
        for (const pl of alivePlayers()) {
          const dx = pl.pos.x - e.pos.x, dz = pl.pos.z - e.pos.z, along = dx * Math.sin(e.ang) + dz * Math.cos(e.ang), perp = Math.abs(dx * Math.cos(e.ang) - dz * Math.sin(e.ang));
          if (along > 0.3 && along < 10.3 && perp < 0.65) hitTick(e, 0.9, pl);
        }
        if (e.st > 1.3) { e.sub = 2; e.st = 0; }
        return;
      }
      if (e.st > 0.4) done(e, rand(2.8, 3.6));
    },
  },
  quake: {   // 星級三頭龍：跳起重踩，落地後震波一圈圈往外擴散（閃避或抓空檔穿過去）
    start(e) { e.tele = telegraph(e.pos, 4.5, 0.9);  },
    update(e, dt, p, dist, big, enr) {
      if (e.sub === 0) {
        const k = Math.min(1, e.st / 0.9); e.lift = Math.sin(k * Math.PI * 0.5) * 2.6 * (k < 0.85 ? 1 : (1 - k) / 0.15); e.sq = -0.2;
        if (e.st < 0.9) return;
        e.sub = 1; e.st = 0; e.lift = 0; clearTele(e); const c = e.pos.clone(), col = e.flame === 'blue' ? '#8fe0ff' : e.flame === 'dark' ? '#c58cff' : '#ffb04d';
        shake = Math.max(shake, 0.5); AU.sfx('bigBoom'); bossFx('bSlam', c, { R: 4.5 }, e);
        for (const pl of alivePlayers()) { if (Math.hypot(pl.pos.x - c.x, pl.pos.z - c.z) < 4.5) hurtPlayer(e, 1.5, pl); }
        const n = e.star >= 3 ? 3 : e.star >= 2 ? 2 : 1;
        if (isNetHost()) netEmit('fx', { k: 'quake', x: +c.x.toFixed(2), z: +c.z.toFixed(2), col, n, th: bossTh(e) });
        for (let i = 0; i < n; i++) later(i * 0.95, () => {   // 間隔 0.95 秒＞翻滾冷卻 0.9 秒，高手每圈都滾得過
          if (!e.alive || state !== 'play') return; const ringHit = new Set();
          skFx('bWave', c, { R: 4.5, x: 10.5, dur: 1.5, th: bossTh(e) });
          addFx(new THREE.Group(), 1.5, (o, k) => {
            const R = 4.5 + 10.5 * k;   // 和 bWave 畫面同一條公式
            if (e.alive && state === 'play') {
              for (const pl of alivePlayers()) {
                if (!ringHit.has(pl) && Math.abs(Math.hypot(pl.pos.x - c.x, pl.pos.z - c.z) - R) < 0.7) { ringHit.add(pl); hurtPlayer(e, 1.0, pl); }
              }
            }
          });
        });
        return;
      }
      e.sq = 0.4 * Math.max(0, 1 - e.st / 0.5); if (e.st > 1.0) done(e, rand(2.0, 2.8) * enr);
    },
  },
  tail: {   // 星級三頭龍：轉身甩尾（360 度全周）
    start(e) { e.back = e.ang + Math.PI; e.tele = telegraph(e.pos, 7, 1.1);  },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 1.1) { e.root.rotation.y = e.ang - 0.5 * (e.st / 1.1); e.lean = -0.15; return; }
      const k = Math.min(1, (e.st - 1.1) / 0.45); e.root.rotation.y = e.ang - 0.5 + Math.PI * 2 * k;
      if (!e.hitDone) {
        e.hitDone = true; clearTele(e); AU.sfx('swing3'); shake = Math.max(shake, 0.35);
        bossFx('bTail', e.pos, { R: 7, rot: e.back }, e);
        for (const pl of alivePlayers()) {
          if (Math.hypot(pl.pos.x - e.pos.x, pl.pos.z - e.pos.z) < 7) {
            const hp0 = pl.hp; hurtPlayer(e, 1.0, pl);
            if (pl.hp < hp0 && isAlivePlayer(pl)) { const dx = pl.pos.x - e.pos.x, dz = pl.pos.z - e.pos.z, L = Math.hypot(dx, dz) || 1; pl.pos.x += dx / L * 2.5; pl.pos.z += dz / L * 2.5; }
          }
        }
      }
      if (e.st > 1.8) { e.root.rotation.y = e.ang; done(e, rand(1.8, 2.6) * enr); }
    },
  },
  meteorRain: {   // ★3 暗黑三頭龍：隕石雨（地上預警圈，一顆顆落下）
    start(e, p) {
       eAnim(e, 'cast', { loop: false });
      for (let i = 0; i < 7; i++) {
        const a = rand(0, 7), r = i === 0 ? 0 : rand(2, 6), pt = new THREE.Vector3(p.x + Math.cos(a) * r, 0, p.z + Math.sin(a) * r), T = 1.2 + i * 0.18;
        telegraph(pt, 1.8, T); bossMeteor(pt, T);
        if (isNetHost()) netEmit('fx', { k: 'meteor', x: +pt.x.toFixed(2), z: +pt.z.toFixed(2), dur: +T.toFixed(2) });
        later(T, () => {
          if (!e.alive || state !== 'play') return;
          AU.sfx('boom');
          for (const pl of alivePlayers()) { if (Math.hypot(pl.pos.x - pt.x, pl.pos.z - pt.z) < 1.8) hurtPlayer(e, 1.2, pl); }
        });
      }
    },
    update(e, dt, p, dist, big, enr) { e.lift = 0.4 * Math.sin(Math.min(1, e.st / 1.2) * Math.PI); if (e.st > 2.3) done(e, rand(2.4, 3.2) * enr); },   // 等最後一顆落地才出下一招
  },
  breath: {   // 三頭炎龍：兩個頭一起朝玩家噴火（扇形）
    start(e) { e.tele = telegraph(e.pos, 11, 1.0, { arc: Math.PI * 0.42, angle: e.ang }); e.root.rotation.y = e.ang; eAnim(e, 'cast', { loop: false });  },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e.ang; if (e.headL) e.headL.rotation.y = 0; if (e.headR) e.headR.rotation.y = 0;
      if (e.st < 1.0) { e.lean = -0.25 * e.st; return; }
      if (e.sub === 0) { e.sub = 1; clearTele(e); AU.sfx('cast_fire'); shake = Math.max(shake, 0.2); ['mouthL', 'mouthR', 'mouthM'].forEach(k => { if (k !== 'mouthM' || e.mouthM) bossBreath(e, k, () => e.ang, 1.3, 'breath', 0.5); }); if (isNetHost()) netEmit('fx', { k: 'breath', eid: e.nid || 0, ang: +e.ang.toFixed(3) }); }
      if (Math.random() < 0.15) AU.sfx('boom');
      for (const pl of alivePlayers()) { if (inCone(e, pl.pos, 11, e.ang, Math.PI * 0.21)) hitTick(e, 0.9, pl); }
      if (e.st > 2.3) done(e, rand(2.0, 2.8) * enr);
    },
  },
  sweep: {   // 三頭炎龍：兩個頭一左一右往中間掃
    start(e) { e.tele = telegraph(e.pos, 11, 1.1, { arc: Math.PI * 0.9, angle: e.ang }); e.root.rotation.y = e.ang; eAnim(e, 'cast', { loop: false });  },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e.ang;
      const k = clamp((e.st - 1.1) / 1.6, 0, 1), off = 0.8 * (1 - k) + 0.05;
      const aL = e.ang + off, aR = e.ang - off;   // 左頭由左往中間、右頭由右往中間
      e.aL = aL; e.aR = aR;
      if (e.headL) e.headL.rotation.y = off * 0.8; if (e.headR) e.headR.rotation.y = -off * 0.8;
      if (e.st < 1.1) return;
      if (e.sub === 0) { e.sub = 1; clearTele(e); AU.sfx('cast_fire'); bossBreath(e, 'mouthL', () => e.aL, 1.6, 'sweep', 0.24); bossBreath(e, 'mouthR', () => e.aR, 1.6, 'sweep', 0.24); if (isNetHost()) netEmit('fx', { k: 'sweep', eid: e.nid || 0, ang: +e.ang.toFixed(3) }); }
      e.aL = aL; e.aR = aR;
      if (k < 1) {
        for (const pl of alivePlayers()) { if (inCone(e, pl.pos, 11, aL, 0.2) || inCone(e, pl.pos, 11, aR, 0.2)) hitTick(e, 1.0, pl); }
      } else { if (e.headL) e.headL.rotation.y = 0; if (e.headR) e.headR.rotation.y = 0; }
      if (e.st > 3.0) done(e, rand(2.2, 3.0) * enr);
    },
  },
};
// ================= Boss 專屬招式（bossmoves*.js） =================
// 大絕招的天色：把陽光調暗一陣子再恢復（amt 變暗多少；同時只有一個在作用）
let moodN = 0, moodBase = null;
function bossMood(dur, amt) {
  if (!inBattleFx()) return; const id = ++moodN; moodBase ||= [sun.intensity, hemi.intensity];
  addFx(new THREE.Group(), dur, (_, k) => { if (id !== moodN) return false; if (!moodBase) return false; const t = k * dur, v = 1 - amt * Math.min(1, t / 0.7, (dur - t) / 0.8); sun.intensity = moodBase[0] * v; hemi.intensity = moodBase[1] * v; if (k >= 1) { sun.intensity = moodBase[0]; hemi.intensity = moodBase[1]; moodBase = null; } });
}
function clearMood() { moodN++; if (moodBase) { sun.intensity = moodBase[0]; hemi.intensity = moodBase[1]; moodBase = null; } }
const BM = createBossMoves({
  mood: bossMood, isCoop: () => coopMode, key: bmKey, owner: () => teleOwner, ultWind: ULT_WIND, onHit: (e) => { if (mode === 'train') TR.onBossHit(e); },
  rand, clamp, addFx, skFx, ring, burst, telegraph, clearTele, done, later, moveToward,
  lowGfx: () => !!gfx.lv, canFx: inBattleFx, playing: () => state === 'play',
  pix: () => (renderer.domElement.clientHeight || innerHeight) * renderer.getPixelRatio() / (2 * Math.tan((camera.fov || 40) * Math.PI / 360)),
  send: (d) => { if (isNetHost() && !net.inRemoteFx) netEmit('fx', d); },
  hurt: hurtPlayer, hitTick, isAlive: isAlivePlayer, players: alivePlayers, sfx: (n, v) => AU.sfx(n, v), anim: eAnim,
  banner: () => {}, shake: (v) => { shake = Math.max(shake, Math.min(0.5, v)); }, arena: () => curArena,
  clampArena: (p) => { const L = Math.hypot(p.x, p.z), M = curArena - 0.5; if (L > M) { p.x *= M / L; p.z *= M / L; } return p; },
  hazard: (e, x, z, r, life, kind) => addHazard(x, z, r, life, kind, e),
  hide: (e, on) => { e.hidden = !!on; if (e.body) e.body.visible = !on; if (e.actor && e.actor.model) e.actor.model.visible = !on; if (e.bar) e.bar.style.visibility = on ? 'hidden' : ''; },
  adds: bossAdds, blink: bossBlink, reach: (e) => e.radius + 1.5,
  shot: (e, ang, speed, mult, o = {}) => {
    const x = o.x ?? e.pos.x + Math.sin(ang) * (e.radius + 0.3), z = o.z ?? e.pos.z + Math.cos(ang) * (e.radius + 0.3), th = o.th || bossTh(e), size = o.size || 1.25, life = o.life || 2.8;
    const m = bossShotMesh(th, size); m.rotation.y = ang; m.position.set(x, 1.4, z); scene.add(m);
    projectiles.push({ m, friendly: false, v: new THREE.Vector3(Math.sin(ang) * speed, 0, Math.cos(ang) * speed), life, src: e, mult, th, color: (SHOT[e.d.shot] || SHOT.spore)[1], slowHit: o.slow || 0, homing: !!o.homing, homeTarget: e.target || player });
    if (isNetHost()) netEmit('eproj', { kind: 'bm', x: +x.toFixed(2), z: +z.toFixed(2), vx: +(Math.sin(ang) * speed).toFixed(2), vz: +(Math.cos(ang) * speed).toFixed(2), life, th, size, hm: o.homing ? 1 : 0, k: bmKey(e) });
    return m;
  },
});
for (const [k, m] of Object.entries(BM.moves)) { if (XM[k]) console.error('招式名稱和原本的重複', k); XM[k] = m; if (m.warn) BOSS_WARN_MOVES[k] = m.warn; }
for (const [k, list] of Object.entries(BM.sets)) if (ENEMY[k]) ENEMY[k].moves = list;
function disposeEnemy(e) {
  scene.remove(e.root);
  e.root.traverse(o => {
    if (!o.isMesh) return;
    if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose();
    if (o.userData.shared) return;
    if (!o.userData.glb && !o.userData.sharedGeo) o.geometry.dispose();       // 模型共用的幾何不釋放
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && m !== BOLT.cm && !m.userData?.sharedMat) m.dispose();
  });
  if (e.actor) { e.actor.mixer.stopAllAction(); e.actor.mixer.uncacheRoot(e.actor.model); }
}
// Boss 召喚一群弱小手下（o：n 隻數、type、hp 血量倍率、atk、cap 場上上限、R 出現半徑、at 中心、angs 指定角度）。Boss 倒下時一起消失，不算擊殺任務
function bossAdds(boss, o = {}) {
  if (isNetGuest() || mode === 'train') return 0;
  const on = enemies.filter(x => x.alive && !x.boss).length, n = Math.max(0, Math.min(o.n || 3, Math.min(8, o.cap || 8) - on)), c = o.at || boss.pos, type = o.type || boss.d.summon || CHAPTER_MON[P.chapterOf(curStage)].a, out = [];
  for (let i = 0; i < n; i++) {
    const a = o.angs ? o.angs[i % o.angs.length] : i / n * Math.PI * 2 + rand(-0.2, 0.2), R = o.R ?? 3.5, sp = new THREE.Vector3(c.x + Math.sin(a) * R, 0, c.z + Math.cos(a) * R), L = Math.hypot(sp.x, sp.z);
    if (L > ARENA - 1) sp.multiplyScalar((ARENA - 1) / L);
    const m = spawnEnemy(type, sp); if (!m) continue;
    m.minion = true; m.hp = m.maxHp = Math.max(1, Math.round(m.maxHp * (o.hp ?? 0.3))); m.atk = Math.round(m.atk * (o.atk ?? 0.5)); out.push(m);
  }
  boss.lastSummon = boss.age; return out.length;
}
// 瞬移：原地消失、目的地出現（特效由招式自己放）。距離玩家至少 min 公尺，不會出場外
function bossBlink(e, x, z, min = 2.2) {
  for (const pl of alivePlayers()) { const dx = x - pl.pos.x, dz = z - pl.pos.z, d = Math.hypot(dx, dz); if (d < min) { const a = d > 0.01 ? Math.atan2(dx, dz) : rand(0, 6.28); x = pl.pos.x + Math.sin(a) * min; z = pl.pos.z + Math.cos(a) * min; } }
  const L = Math.hypot(x, z), M = curArena * 0.62; if (L > M) { x *= M / L; z *= M / L; }   // 不瞬移到牆邊
  e.pos.x = x; e.pos.z = z; const p = (e.target || player).pos; e.ang = Math.atan2(p.x - x, p.z - z); e.root.rotation.y = e.ang;
}
function summon(boss) {
  if (BM.styles[bmKey(boss)]?.noAdds) return;
  const aliveAdds = enemies.filter(o => o.alive && !o.boss).length;
  const cap = boss.d.summonCap ? (coopMode ? boss.d.summonCap + 1 : boss.d.summonCap) : BM.styles[bmKey(boss)] ? 8 : Infinity;
  const cnt = Math.max(0, Math.min(coopMode ? COOP.summon : 2, cap - aliveAdds));
  if (cnt <= 0) return;
  boss.lastSummon = boss.age;
  clearTele(boss);
  boss.root.position.y = 0; boss.hitDone = false;
  eAnim(boss, 'summon', { loop: false });
  boss.state = 'summon'; boss.st = 0;
  bossFx('bSummon', boss.pos, { R: 3.4 }, boss);
  const type = boss.d.summon || CHAPTER_MON[P.chapterOf(curStage)].a;
  for (let i = 0; i < cnt; i++) {
    const a = rand(0, 7);
    const sp = new THREE.Vector3(boss.pos.x + Math.cos(a) * 3, 0, boss.pos.z + Math.sin(a) * 3);
    const L = Math.hypot(sp.x, sp.z); if (L > ARENA - 1) sp.multiplyScalar((ARENA - 1) / L);
    spawnEnemy(type, sp);
  }
}
const SHOT_TH = { spore: 'mSpore', candy: 'mCandy', sting: 'honey', bone: 'mBone', sand: 'sand', ice: 'ice', star: 'mStar', fire: 'fire', dark: 'dark', fluff: 'mFluff' };   // 小怪子彈配色與造型
function eShoot(e, ang, speed, mult) {
  const key = e.d.shot || 'spore';
  const dir = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang));
  const th = e.big ? bossTh(e) : SHOT_TH[key] || 'mSpore', m = bossShotMesh(th, e.big ? 1.25 : 0.8); m.rotation.y = ang;
  m.position.set(e.pos.x + dir.x * (e.radius + 0.3), e.big ? 1.4 : 0.9, e.pos.z + dir.z * (e.radius + 0.3));
  scene.add(m); if (!e.big) skFx('uFlash', m.position, { R: 0.75, th, dur: 0.22 });
  const hm = !!e.d.homing;
  const v = dir.multiplyScalar(hm ? speed * 0.7 : speed);
  const life = hm ? 3.6 : 2.8;
  projectiles.push({ m, friendly: false, v, life, src: e, mult, th, color: SHOT[key][1], slowHit: e.d.slowHit || 0, homing: hm, homeTarget: e.target || player });
  if (isNetHost()) netEmit('eproj', { kind: 'shot', shot: key, big: !!e.big, th, hm, x: +m.position.x.toFixed(2), y: +m.position.y.toFixed(2), z: +m.position.z.toFixed(2), vx: +v.x.toFixed(2), vz: +v.z.toFixed(2), life });
}
let shotClock = 0;
function updateProjectiles(dt) {
  tickBossShots(shotClock += dt);
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const b = projectiles[i]; b.life -= dt;
    if (b.friendly && b.target && b.target.alive) {
      const want = new THREE.Vector3(b.target.pos.x - b.m.position.x, 0, b.target.pos.z - b.m.position.z).normalize().multiplyScalar(17);
      b.v.lerp(want, Math.min(1, dt * 8));
    }
    if (!b.friendly) {
      b.age = (b.age || 0) + dt; if (b.cool > 0) b.cool -= dt;
      if (b.cools) { for (const [pl, c] of b.cools) { if (c - dt <= 0) b.cools.delete(pl); else b.cools.set(pl, c - dt); } }
      if (b.homing) {
        const ht = (b.homeTarget && isAlivePlayer(b.homeTarget)) ? b.homeTarget : (b.homeTarget = nearestAlivePlayer(b.m.position));
        if (ht && isAlivePlayer(ht)) {
          const sp = b.v.length(), want = new THREE.Vector3(ht.pos.x - b.m.position.x, 0, ht.pos.z - b.m.position.z).normalize().multiplyScalar(sp);
          b.v.lerp(want, Math.min(1, dt * 1.5)).setLength(sp);
        }
      }
      if (b.boomer) {
        b.m.rotation.y += dt * 16; if ((b.dirtT = (b.dirtT || 0) - dt) <= 0) { b.dirtT = 0.07; skFx('uFlash', b.m.position, { R: 0.5, th: '#ff9a3d', dur: 0.24 }); }
        if (b.age > 0.9 && b.src) { const want = new THREE.Vector3(b.src.pos.x - b.m.position.x, 0, b.src.pos.z - b.m.position.z); if (want.length() < 0.9 || !b.src.alive && b.age > 1.6) b.life = 0; b.v.lerp(want.normalize().multiplyScalar(11), Math.min(1, dt * 4)); }
      }
      if (b.grow) { const k = 1 + b.age * 0.85; b.m.scale.setScalar(k); b.rad = 0.55 * k; b.m.position.y = 0.5 * k; b.m.rotation.x += dt * 8; if ((b.dirtT = (b.dirtT || 0) - dt) <= 0) { b.dirtT = 0.13; skFx('mDirt', b.m.position, { y: 0, R: 0.7 * k, th: 'ice' }); } }
    }
    b.m.position.addScaledVector(b.v, dt);
    if (b.th) b.m.rotation.y = Math.atan2(b.v.x, b.v.z);
    if (b.friendly && !b.th) burst(b.m.position, Math.random() < 0.5 ? '#bff4ff' : '#ffffff', 1, 0.6, 1.3, 0);
    let gone = b.life <= 0;
    if (b.friendly) {
      const owner = b.owner || player;
      for (const e of enemies) {
        if (!e.alive || e.state === 'spawn' || e.hidden) continue;
        if (b.hit && b.hit.has(e)) continue;
        if (Math.hypot(e.pos.x - b.m.position.x, e.pos.z - b.m.position.z) < e.radius + 0.45) {
          if (b.ally) {
            damageEnemyByAlly(e, b.ally, b.mult, { color: b.color, kb: 0.25 }); skFx('aHit', b.m.position.clone().setY(0.3), { R: 1.2, th: b.th });
            gone = true; break;
          }
          if (b.pet) {
            damageEnemy(e, b.mult, { color: b.color, kb: 0.15, slow: b.slow || 0, burn: b.burn || 0, pl: b.owner || player });
            if (b.slowR > 0) {
              if (!isNetGuest() && b.slow) {
                for (const o of near(e.pos, b.slowR)) if (o !== e && o.alive) o.slow = Math.max(o.slow, b.slow);
              }
              ring(e.pos, b.color || '#8ce6ff', b.slowR, 0.35);
            }
            skFx('bPop', b.m.position, { R: 0.95, th: b.color || '#ffe078' });
            gone = true; break;
          }
          damageEnemy(e, b.mult, { color: b.color, kb: 0.4, basic: true, pl: owner }); if (!b.th) { flash(b.m.position.clone(), '#9fe8ff', 0.9, 0.2); burst(b.m.position, '#bff4ff', 8, 4, 1.2); }
          if (owner && owner.adv === 'elem' && owner.sg.v >= 3 && !isNetGuest()) {   // 集滿 3 顆元素球：元素爆發
            owner.sg.v = 0; const c = e.pos.clone().setY(0); sigFx(owner, 'elem', c); mageShield(owner);
            for (const o of near(c, 3.8)) damageEnemy(o, owner.advT >= 2 ? 3 : 2.4, { color: '#ffb066', kb: 1, skill: true, stun: 0.8, pl: owner });
          }
          if (owner && owner.adv === 'elem') {   // 元素大法師：普攻小爆炸
            const c = b.m.position.clone().setY(0); skFx('aWave', c, { R: 1.9, th: HERO_COL.elem });
            for (const o of near(c, 1.8)) if (o !== e) damageEnemy(o, b.mult * 0.5, { color: '#ffb066', kb: 0.3, basic: true, pl: owner });
          }
          if (b.pierce > 0) {   // 星辰祭司：穿透，轉向下一隻
            b.pierce--; b.hit.add(e);
            b.target = enemies.find(o => o.alive && !b.hit.has(o) && Math.hypot(o.pos.x - b.m.position.x, o.pos.z - b.m.position.z) < 8) || null;
            b.life = Math.max(b.life, 0.6); gone = false; break;
          }
          gone = true; break;
        }
      }
      if (!gone && BETA && SP.onPlayerProjectileHit(b)) {
        skFx('aHit', b.m.position.clone().setY(0.3), { R: 1.2, th: b.th || HERO_COL.bolt });
        gone = true;
      }
    } else if (!b.noHit && !isNetGuest()) {
      for (const pl of alivePlayers()) {
        const cool = b.boomer ? ((b.cools && b.cools.get(pl)) || 0) : (b.cool || 0);
        if (cool > 0) continue;
        if (Math.hypot(pl.pos.x - b.m.position.x, pl.pos.z - b.m.position.z) < (b.rad || 0.75)) {
          const hp0 = pl.hp; hurtPlayer(b.src, b.mult || 0.75, pl); if (b.th) skFx('bPop', b.m.position, { R: 1.3, th: b.th }); else burst(b.m.position, b.color || '#d8b0ff', 8, 3);
          if (b.slowHit && pl.hp < hp0) pl.slowT = Math.max(pl.slowT || 0, b.slowHit);
          if (b.boomer) { b.cools = b.cools || new Map(); b.cools.set(pl, 0.6); }
          else { gone = true; break; }
        }
      }
    } else if (isNetGuest()) {
      for (const pl of alivePlayers()) {
        if (Math.hypot(pl.pos.x - b.m.position.x, pl.pos.z - b.m.position.z) < (b.rad || 0.75)) {
          if (b.th) skFx('bPop', b.m.position, { R: 1.3, th: b.th }); else burst(b.m.position, b.color || '#d8b0ff', 6, 3);
          if (!b.boomer) { gone = true; break; }
        }
      }
    }
    if (gone) { scene.remove(b.m); projectiles.splice(i, 1); }
  }
}
// 補血花（每波之間出現）
function spawnFlower(posOverride = null, fidOverride = 0) {
  const g = new THREE.Group();
  const petal = new THREE.MeshBasicMaterial({ color: '#ff9ec7' });
  for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), petal); s.position.set(Math.cos(i * 1.256) * 0.28, 0, Math.sin(i * 1.256) * 0.28); g.add(s); }
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffe066' })));
  if (posOverride) {
    g.position.set(posOverride.x, 0.5, posOverride.z);
  } else {
    const ap = alivePlayers();
    const c = ap.length ? ap.reduce((v, pl) => v.add(pl.pos), new THREE.Vector3()).multiplyScalar(1 / ap.length) : player.pos;
    const a = rand(0, 7), r = rand(3, 8);
    g.position.set(c.x * 0.5 + Math.cos(a) * r, 0.5, c.z * 0.5 + Math.sin(a) * r);
  }
  const fid = fidOverride || (isNetHost() ? net.nextFid++ : 0);
  const item = { g, t: 0, fid };
  scene.add(g); pickups.push(item);
  if (isNetHost() && !posOverride) netEmit('flower', { id: fid, x: +g.position.x.toFixed(2), z: +g.position.z.toFixed(2) });
  return item;
}
function updatePickups(dt) {
  const petPick = petObj && petObj.cfg.pickup;
  for (let i = pickups.length - 1; i >= 0; i--) {
    const k = pickups[i]; k.t += dt; k.g.rotation.y += dt * 2; k.g.position.y = 0.5 + Math.sin(k.t * 3) * 0.15;
    if (isNetGuest()) continue;
    let picker = null;
    for (const pl of alivePlayers()) {
      if (Math.hypot(pl.pos.x - k.g.position.x, pl.pos.z - k.g.position.z) < 1.2) { picker = pl; break; }
    }
    if (!picker && petPick && isAlivePlayer(player) && Math.hypot(petObj.pos.x - k.g.position.x, petObj.pos.z - k.g.position.z) < 1.35) {
      picker = player;
    }
    if (picker) {
      heal(Math.round(picker.maxHp * FLOWER_HEAL), picker); burst(k.g.position, '#ffc2dc', 14, 4);
      if (isNetHost() && k.fid) netEmit('flowerPick', { id: k.fid });
      scene.remove(k.g); pickups.splice(i, 1);
    }
  }
}

// ================= 精英／Boss 清場地上掉寶 =================
function disposeLootDrop(d) {
  if (!d) return;
  scene.remove(d.g);
  d.g.traverse(o => {
    if (o.isSprite) { o.material.dispose(); return; }
    if (o.isMesh && !o.userData.sharedGeo) { o.geometry.dispose(); o.material.dispose(); }
  });
  d.tag && d.tag.remove();
}
function makeLootMesh(item) {
  const r = item.rarity, col = RARITY_COL[r] || '#ffffff';
  const g = new THREE.Group();
  const h = [3.6, 4.8, 6.4, 8.4][r], rad = [0.28, 0.36, 0.46, 0.58][r], op = [0.34, 0.46, 0.62, 0.78][r];
  // 深色底墊讓白／金光柱在亮地面也清楚
  const base = new THREE.Mesh(new THREE.CircleGeometry(0.82 + r * 0.12, 24), new THREE.MeshBasicMaterial({ color: '#1b1430', transparent: true, opacity: 0.35, depthWrite: false }));
  base.rotation.x = -Math.PI / 2; base.position.y = 0.03; g.add(base);
  const ringM = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.78 + r * 0.1, 32), addMat(col, 0.85));
  ringM.rotation.x = -Math.PI / 2; ringM.position.y = 0.05; g.add(ringM);
  let rune = null;
  if (r >= 2) {
    rune = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.06, 6), addMat(r === 3 ? '#fff3b0' : '#e6c8ff', 0.85));
    rune.rotation.x = -Math.PI / 2; rune.position.y = 0.06; g.add(rune);
  }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 1.15, h, 20, 1, true), addMat(col, op));
  beam.position.set(0, h / 2, -0.8); g.add(beam);   // 光柱放在裝備後面，裝備形狀才看得清楚
  const core = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.36, rad * 0.42, h * 0.96, 14, 1, true), addMat('#ffffff', Math.min(0.95, op + 0.2)));
  core.position.set(0, h * 0.48, -0.8); g.add(core);
  const gem = buildLoot(item.slot, item.set, sv.cls, col); gem.scale.setScalar(1.2 + r * 0.08);
  gem.position.y = 1.0; g.add(gem);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW_TEX, color: col, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.75 }));
  halo.scale.setScalar(1.6 + r * 0.35); halo.position.y = 1.0; halo.material.opacity = 0.4; g.add(halo);
  return { g, beam, core, gem, halo, ringM, rune, op, col };
}
function spawnLootDrop(item, origin, target) {
  const m = makeLootMesh(item);
  m.g.position.set(origin.x, 0, origin.z);
  scene.add(m.g);
  const tag = document.createElement('div');
  tag.className = `loot-tag ${P.RARITY_CLS[item.rarity]}`;
  tag.textContent = `${P.RARITY_NAME[item.rarity]}・${P.itemName(item, sv.cls)}`;
  fxLayer.appendChild(tag);
  if (item.rarity >= 2) { m.beam.visible = m.core.visible = false; if (m.rune) m.rune.visible = false; }
  const d = { item, ...m, pos: m.g.position, from: origin.clone(), to: target.clone(), t: 0, ready: false, magnet: false, magT: 0, collected: false, tag };
  lootDrops.push(d);
  return d;
}
function updateLootUI() {
  const left = lootDrops.filter(d => !d.collected).length;
  $('loot-info').textContent = left > 0 ? `地上還有 ${left} 件戰利品・走過去撿或直接收下` : '全部戰利品已收下！';
  if (!lootCollecting) {
    $('b-collect').textContent = left > 0 ? '✨ 全部收下並結算' : '✅ 前往過關結算';
    $('b-collect').disabled = false;
  }
}
function collectLootDrop(d) {
  if (d.collected) return;
  d.collected = true;
  lootCollected.push(d.item);
  const r = d.item.rarity, col = RARITY_COL[r] || '#ffffff';
  const clsName = r === 3 ? 'legendary' : r === 2 ? 'rare' : 'info';
  floatText(`${P.RARITY_NAME[r]}・${P.itemName(d.item, sv.cls)}`, player.pos, clsName); AU.sfx('loot' + Math.min(3, r | 0));
  burst(new THREE.Vector3(d.pos.x, 0.9, d.pos.z), col, r >= 2 ? 22 : 12, 6, r >= 2 ? 1.4 : 1.1);
  if (r >= 2) skFx('gUp', player.pos, { y: 0, R: r === 3 ? 1.7 : 1.3, th: col, tier: r === 3 ? 2 : 0, follow: player.pos, dur: r === 3 ? 1.7 : 1.3 });
  disposeLootDrop(d);
  updateLootUI();
}
function showLootAlert(items) {
  const hi = items.filter(it => it.rarity >= 2);
  const el = $('loot-alert');
  if (!hi.length) { el.classList.add('hidden'); return; }
  const isLeg = hi.some(it => it.rarity === 3);
  const col = isLeg ? '#ffc23d' : '#b56cff';
  el.className = isLeg ? 'legendary' : 'rare';
  const badges = hi.map(it => `<span class="la-badge ${P.RARITY_CLS[it.rarity]}">${P.RARITY_NAME[it.rarity]}・${P.itemName(it, sv.cls)}</span>`).join('');
  el.innerHTML = `<div class="la-title">${isLeg ? '🌟 傳說裝備掉落！' : '💜 稀有裝備掉落！'}</div><div class="la-items">${badges}</div>`;
  el.classList.remove('hidden');
  edgeFlash(col);
  const pos = lastLootPos || player.pos;
  lightFlash(pos, col, isLeg ? 75 : 55, 0.8);
  ring(pos, col, isLeg ? 6.5 : 5, 0.65);
  burst(new THREE.Vector3(pos.x, 1.0, pos.z), col, isLeg ? 45 : 28, 8, 1.6);
}
function enterLootPhase() {
  clearHazards();
  AU.stopMusic();
  if (state !== 'play') return;
  if (isNetHost() && !net.ended) {
    net.ended = true;
    const cards = buildCoopCards();
    coopMatch.cards = cards;
    netSend('end', { win: true, loot: true, cards, resonance: coopMatch.resonance }, { reliable: true });
    stopNetSync();
  }
  if (isHelper) { endGame(true); return; }
  const items = mode === 'challenge' ? P.rollFieldDrops(P.STAGES, false, sv, chalStar) : P.rollFieldDrops(curStage, false, sv);
  if (!items.length) { endGame(true); return; }
  state = 'loot'; lootCollecting = false;
  resetInput();
  // 清場後清除殘留敵方子彈與預警圈，避免無怪時受傷
  for (let i = projectiles.length - 1; i >= 0; i--) { if (!projectiles[i].friendly) { scene.remove(projectiles[i].m); projectiles.splice(i, 1); } }
  teles.forEach(t => (t.dead = true)); updateTeles(0);
  for (const pl of players) {
    pl.a.root.position.y = 0;
    if (pl.state === 'down') { pl.hp = Math.max(1, Math.round(pl.maxHp * REVIVE.hpPct)); pl.reviveT = 0; showDownUI(pl, false); }
    if (pl.state !== 'idle' && pl.state !== 'run') backToIdle(pl);
  }
  $('btns').classList.add('hidden');
  $('lootbar').classList.remove('hidden');
  $('wave').textContent = P.isBossStage(curStage) ? 'Boss 戰利品' : '精英戰利品';
  const origin = (lastLootPos ? lastLootPos.clone() : player.pos.clone());
  const oL = Math.hypot(origin.x, origin.z);
  if (oL > ARENA - 3) origin.multiplyScalar((ARENA - 3) / oL);
  // 掉落點集中在玩家與怪之間偏畫面內側，確保 iPhone 直屏也能看清所有光柱，且不離玩家太近以免剛落地就被秒吸
  const spread = items.length === 1 ? 2.4 : 2.2;
  const cx = player.pos.x + clamp(origin.x - player.pos.x, -2.5, 2.5);
  const cz = player.pos.z + clamp(origin.z - player.pos.z, -3.0, 2.0);
  items.forEach((it, idx) => {
    const a = items.length === 1 ? Math.PI : (idx / items.length) * Math.PI * 2 + Math.PI * 0.75;
    let tx = cx + Math.sin(a) * spread, tz = cz + Math.cos(a) * spread;
    const dp = Math.hypot(tx - player.pos.x, tz - player.pos.z);
    if (dp < 2.1) { const ang = dp > 0.01 ? Math.atan2(tx - player.pos.x, tz - player.pos.z) : a; tx = player.pos.x + Math.sin(ang) * 2.3; tz = player.pos.z + Math.cos(ang) * 2.3; }
    const tL = Math.hypot(tx, tz);
    if (tL > ARENA - 1.5) { tx *= (ARENA - 1.5) / tL; tz *= (ARENA - 1.5) / tL; }
    spawnLootDrop(it, origin, new THREE.Vector3(tx, 0, tz));
  });
  showLootAlert(items);
  if (items.some(it => it.rarity >= 2)) { bannerT = 0; $('banner').classList.remove('show'); }
  else banner(P.isBossStage(curStage) ? '打倒 Boss！快撿戰利品吧' : '清場！快撿戰利品吧', 1.6);
  updateLootUI();
}
function collectAllLoot() {
  if (state !== 'loot' || lootCollecting) return;
  lootCollecting = true;
  $('b-collect').disabled = true;
  $('b-collect').textContent = '✨ 收取中…';
  if (!lootDrops.length) { endGame(true); return; }
  lootDrops.forEach(d => { d.magnet = true; d.ready = true; d.magT = 0; });
}
function updateLootDrops(dt) {
  for (let i = lootDrops.length - 1; i >= 0; i--) {
    const d = lootDrops[i];
    if (d.collected) { lootDrops.splice(i, 1); continue; }
    d.t += dt;
    if (!d.ready) {
      const k = Math.min(1, d.t / 0.45);
      d.pos.x = d.from.x + (d.to.x - d.from.x) * k;
      d.pos.z = d.from.z + (d.to.z - d.from.z) * k;
      d.gem.position.y = 1.0 + Math.sin(k * Math.PI) * 2.0;
      if (k >= 1) {
        d.ready = true;
        if (d.item.rarity >= 2) {
          const leg = d.item.rarity === 3;
          d.bp = new THREE.Vector3(d.pos.x, 0, d.pos.z - 1.0); skFx('lBeam', d.bp, { y: 0, R: leg ? 1.35 : 1.05, th: d.col, tier: leg ? 1 : 0, dur: 9999, follow: d.bp, tick: () => (d.collected ? false : undefined) });
          if (leg) { skFx('lLand', d.pos, { y: 0, R: 2.6, th: d.col }); lightFlash(d.pos, '#ffd84d', 50, 0.5); shake = Math.max(shake, 0.2); }
        }
      }
    } else {
      d.gem.position.y = 1.02 + Math.sin(d.t * 3.8) * 0.12;
    }
    d.gem.rotation.y = Math.sin(d.t * 1.6) * 0.75;   // 左右擺動，正面一直看得到，認得出是什麼裝備
    d.halo.position.y = d.gem.position.y; if (d.bp) d.bp.set(d.pos.x, 0, d.pos.z - 1.0);
    const pulse = 0.75 + 0.25 * Math.sin(d.t * 5);
    d.beam.material.opacity = d.op * pulse;
    d.beam.rotation.y += dt * 0.8;
    d.ringM.scale.setScalar(0.92 + 0.1 * Math.sin(d.t * 4));
    if (d.rune) d.rune.rotation.z += dt * 1.4;
    // 移動吸取或走過去撿
    const dx = player.pos.x - d.pos.x, dz = player.pos.z - d.pos.z, dist = Math.hypot(dx, dz);
    if (d.magnet) {
      d.magT += dt;
      const spd = 24 * dt;
      if (dist <= 1.05 || d.magT >= 0.55) { collectLootDrop(d); lootDrops.splice(i, 1); continue; }
      d.pos.x += dx / dist * Math.min(dist, spd);
      d.pos.z += dz / dist * Math.min(dist, spd);
    } else if (d.ready) {
      const petPick = petObj && petObj.cfg.pickup;
      const petDist = petPick ? Math.hypot(petObj.pos.x - d.pos.x, petObj.pos.z - d.pos.z) : 99;
      if (dist < 1.15 || petDist < 1.25) { collectLootDrop(d); lootDrops.splice(i, 1); continue; }
      if (dist < 1.7) { const spd = 9 * dt; d.pos.x += dx / dist * spd; d.pos.z += dz / dist * spd; }
      else if (petPick && dist < 7.5) { const spd = 11 * dt; d.pos.x += dx / dist * spd; d.pos.z += dz / dist * spd; }
    }
    if (d.tag) {
      const [x, y, vis] = toScreen(tmpV.set(d.pos.x, d.gem.position.y + 0.85, d.pos.z).clone());
      d.tag.style.left = x + 'px'; d.tag.style.top = y + 'px'; d.tag.style.display = vis ? '' : 'none';
    }
  }
  if (lootCollecting && !lootDrops.length && state === 'loot') endGame(true);
}

// ================= 主迴圈 =================
const clock = new THREE.Clock();
const SPEED = Math.max(1, Math.min(8, +new URLSearchParams(location.search).get('speed') || 1)); // 測試用加速
let prevBtnCd = {};
function triggerSkillReady(id) {
  const btn = $(id);
  if (!btn) return;
  btn.classList.remove('cd-ready');
  void btn.offsetWidth;
  btn.classList.add('cd-ready');
  clearTimeout(btn._rdT);
  btn._rdT = setTimeout(() => btn.classList.remove('cd-ready'), 520);
}
// 戰鬥按鈕：純文字，四個字排成兩行、字才夠大
const btnFace = (lb) => (lb.length === 4 ? `${lb.slice(0, 2)}<br>${lb.slice(2)}` : lb.length === 3 ? `<b class="t3">${lb}</b>` : lb);
function clearSkillBtnFx() {
  prevBtnCd = {};
  for (let i = 1; i <= 6; i++) {
    const btn = $('b-s' + i);
    if (!btn) continue;
    clearTimeout(btn._rdT);
    btn.classList.remove('cd-ready', 'ult-ready');
  }
}
let hudBossN = 0;
function updateHUD() {
  const p = player;
  $('php').style.width = (p.hp / p.maxHp * 100) + '%';
  $('phptxt').textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
  const tl = Math.max(0, timeLeft), m = Math.floor(tl / 60), s = Math.floor(tl % 60);
  $('timer').textContent = `${m}:${String(s).padStart(2, '0')}`;
  $('timer').classList.toggle('warn', timeLeft < 60);
  if (!TEST) {
    if (isHelper) { $('today').textContent = `🤝 幫手模式（不扣時間・本週幫忙獎勵剩 ${P.helpRewardsLeft(sv)} 次）`; $('today').classList.remove('warn'); }
    else { const L = graceLeft >= 0 ? graceLeft : P.battleLeft(sv); $('today').textContent = `${graceLeft >= 0 ? '⏰ 加時' : '今日'} ${Math.floor(L / 60)}:${String(Math.floor(L % 60)).padStart(2, '0')}`; $('today').classList.toggle('warn', graceLeft >= 0 || L < 60); }
  }
  if (mode === 'train') { $('timer').textContent = mmss(TEST ? P.DAY.camp : P.campLeft(sv)); $('today').textContent = ''; }
  const boss = enemies.find(e => e.boss && e.alive);
  if (boss) window.__bossHp = Math.round(boss.hp / boss.maxHp * 100);
  const setCd = (id, v, max) => { $(id).querySelector('.cd').style.setProperty('--p', max ? Math.max(0, v / max) : 0); };
  const canCast = state === 'play' && isAlivePlayer(p);
  setCd('b-guard', p.dodgeCd, 0.9);
  p.c.skills.forEach((sk, i) => {
    const id = 'b-s' + (i + 1), v = p.cds[i];
    setCd(id, v, sk.cd);
    if (canCast && prevBtnCd[id] > 0 && v <= 0) triggerSkillReady(id);
    prevBtnCd[id] = v;
  });
  const ultBtn = $('b-s5');
  if (ultBtn) ultBtn.classList.toggle('ult-ready', canCast && p.cds[4] <= 0 && p.sl[p.c.skills[4].id] > 0);
  const sb = $('b-s6');
  if (sb && !sb.classList.contains('hidden')) {
    setCd('b-s6', p.summonCd, SUMMON_CD);
    sb.classList.toggle('active', !!ally);
    if (canCast && !ally && prevBtnCd['b-s6'] > 0 && p.summonCd <= 0) triggerSkillReady('b-s6');
    prevBtnCd['b-s6'] = p.summonCd;
  }
  const pb = $('b-pot');
  if (pb) {
    const cnt = (sv && sv.potions) || 0;
    $('pot-n').textContent = `×${cnt}`;
    pb.classList.toggle('empty', cnt <= 0);
    pb.classList.toggle('cooling', p.potionCd > 0);
    setCd('b-pot', p.potionCd, P.POTION.cd);
    pb.querySelector('.pot-cd').textContent = p.potionCd > 0 ? Math.ceil(p.potionCd) : '';
  }
  const bossList = enemies.filter(e => e.alive && e.boss && e.bar);   // Boss 戰：最上面一排，左邊主角、右邊 Boss（兩隻就上下兩條），不擋戰場
  if (hudBossN !== bossList.length) { hudBossN = bossList.length; $('hud').classList.toggle('bossfight', hudBossN > 0); $('hud').style.setProperty('--bn', Math.max(1, hudBossN)); }
  for (const e of enemies) {
    if (!e.bar) continue;
    const bi = e.boss ? bossList.indexOf(e) : -1;
    if (e.bar._pin !== bi) { e.bar._pin = bi; e.bar.classList.toggle('boss-pin', bi >= 0); e.bar.style.setProperty('--bi', Math.max(0, bi)); if (bi >= 0) { e.bar.style.left = e.bar.style.top = e.bar.style.display = ''; e.bar._x = e.bar._y = e.bar._v = null; } }
    if (bi < 0) {
      const [x, y, vis] = toScreen(tmpV.set(e.pos.x, e.height, e.pos.z));
      setBarPos(e.bar, x, Math.max(70, y), vis);
    }
    setBarFill(e.bar, e.hp / e.maxHp);
  }
  for (const pl of players) {
    if (pl.bar) {
      const [x, y, vis] = toScreen(tmpV.set(pl.pos.x, 2.35, pl.pos.z));
      setBarPos(pl.bar, x, Math.max(70, y), vis);
      setBarFill(pl.bar, Math.max(0, pl.hp) / pl.maxHp);
    }
    if (pl.titleBar) {
      const [x, y, vis] = toScreen(tmpV.set(pl.pos.x, 2.32, pl.pos.z).clone());
      pl.titleBar.style.left = x + 'px'; pl.titleBar.style.top = Math.max(62, y) + 'px'; pl.titleBar.style.display = vis ? '' : 'none';
    }
    if (pl.helpEl) {
      const [x, y, vis] = toScreen(tmpV.set(pl.pos.x, pl.bar ? 2.85 : 2.35, pl.pos.z).clone());
      pl.helpEl.style.left = x + 'px'; pl.helpEl.style.top = Math.max(72, y) + 'px'; pl.helpEl.style.display = vis ? '' : 'none';
      const rev = (pl.reviveT || 0) > 0;
      pl.helpEl.classList.toggle('reviving', rev);
      pl.helpEl.textContent = rev ? `💚 救援中 ${Math.max(0.1, REVIVE.time - pl.reviveT).toFixed(1)}s` : '🆘 救我！';
    }
  }
}
function separate() {
  const all = enemies.filter(e => e.alive && !e.hidden && e.state !== 'hop' && e.state !== 'slam' && e.state !== 'charge');
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j], dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz), min = a.radius + b.radius;
    if (d < min && d > 0.001) { const push = min - d, ka = a.boss === b.boss ? 0.5 : a.boss ? 0 : 1, kb = 1 - ka; a.pos.x -= dx / d * push * ka; a.pos.z -= dz / d * push * ka; b.pos.x += dx / d * push * kb; b.pos.z += dz / d * push * kb; }   // 小怪推不動 Boss
  }
  // 玩家與怪物不重疊
  for (const pl of alivePlayers()) {
    for (const e of all) {
      if (e.ghost) continue;   // 衝刺中不推人，直接撞過去
      const dx = pl.pos.x - e.pos.x, dz = pl.pos.z - e.pos.z, d = Math.hypot(dx, dz), min = e.radius + 0.45;
      if (d < min && d > 0.001 && pl.state !== 'dodge') { pl.pos.x += dx / d * (min - d); pl.pos.z += dz / d * (min - d); }
    }
  }
}
const SP = createSpecialManager({
  scene, camera, ARENA, P, AU, ENEMY, CHAPTER_MON, CHAPTER_POOL, fxLayer, blobShadow, stageMon,
  getArena: () => curArena,
  getPlayer: () => player,
  getPlayers: () => players,
  alivePlayers: () => alivePlayers(),
  getEnemies: () => enemies,
  getProjectiles: () => projectiles,
  getStage: () => curStage,
  getStageScale: () => stageScale,
  getSv: () => sv,
  getState: () => state,
  getMode: () => mode,
  isCoop: () => coopMode,
  isNetGuest: () => isNetGuest(),
  isBeta: () => BETA,
  spawnEnemy: (t, pos, el, bb) => spawnEnemy(t, pos, el, bb),
  spawnShadowClone: (opts = {}) => {
    if (!player || !sv) return null;
    const key = player.key;
    const c = CLASSES[key];
    const gender = P.normalizeGender(sv && sv.gender);
    const a = new Actor(assets[c.model], 1.05, key, gender);
    const auraId = (sv.auraStyle && P.isAuraUnlocked(sv, sv.auraStyle)) ? sv.auraStyle : '';
    applyGear(a, key, sv.equip || {}, { hairColor: sv.hairColor, wingColor: sv.wingColor, auraStyle: auraId });
    const shadowMats = [];
    const darkTint = new THREE.Color('#180a2c');
    const emCol = new THREE.Color('#7b38f5');
    const tintOne = (mat) => {
      if (!mat || !mat.clone) return mat;
      const m = mat.clone();
      if (m.color) m.color.lerp(darkTint, 0.78);
      if (m.emissive) { m.emissive.copy(emCol); m.emissiveIntensity = 0.72; }
      m.transparent = true;
      m.opacity = 0.80;
      m.userData = { ...(m.userData || {}) };
      delete m.userData.em0;
      delete m.userData.ei0;
      shadowMats.push(m);
      return m;
    };
    a.model.traverse(o => {
      if (!o.isMesh || !o.material) return;
      o.userData.glb = true;
      o.material = Array.isArray(o.material) ? o.material.map(tintOne) : tintOne(o.material);
    });
    a.mats = shadowMats;
    keepEm(a.mats);
    a.root.add(blobShadow(1.65));
    const e = {
      type: 'shadowClone',
      d: { name: opts.label || '暗影分身', shot: 'dark', moves: [] },
      elite: false, boss: false, big: false,
      hp: opts.hp || 1000, maxHp: opts.hp || 1000,
      atk: opts.atk || 50, def: opts.def || 15,
      speed: opts.speed || c.speed,
      dmgScale: opts.dmgScale || 1,
      radius: 0.72, height: 2.55,
      actor: a, anims: KAY_ANIM.hero, root: a.root, mats: a.mats,
      pos: a.root.position,
      state: 'chase', st: 0, cd: 0.8, stun: 0, slow: 0, alive: true, tele: null, sq: 0, lean: 0, lift: 0,
    };
    if (opts.pos) e.pos.copy(opts.pos);
    scene.add(e.root);
    e.bar = document.createElement('div');
    e.bar.className = 'ebar elite shadow-bar';
    e.bar.innerHTML = `<b>${opts.label || '👤 暗影分身'}</b><div><i></i></div>`;
    fxLayer.appendChild(e.bar);
    enemies.push(e);
    a.play('Idle');
    return e;
  },
  stunPlayer: (p, dur = 0.9) => {
    if (!p || !isAlivePlayer(p) || state !== 'play' || p.iframe > 0 || p.state === 'block' || p.state === 'dodge' || p.stunImm > 0) return false;
    setState(p, 'hit'); p.dur = dur; p.stunImm = 3.2; p.iframe = 0.25;
    p.a.play(p.c.anim.hit, { loop: false, speed: 0.9 });
    floatText('⭐ 暈眩！', p.pos, 'hurt');
    ring(p.pos, '#ffe044', 1.6, dur);
    burst(new THREE.Vector3(p.pos.x, 2.4, p.pos.z), '#ffe044', 14, 2.5, 1.2);
    AU.sfx('hurt');
    return true;
  },
  slowPlayer: (p, dur = 2.8) => {
    if (!p || !isAlivePlayer(p) || state !== 'play' || p.iframe > 0 || p.state === 'dodge') return false;
    p.slowT = Math.max(p.slowT || 0, dur);
    floatText('❄️ 緩速！', p.pos, 'info');
    ring(p.pos, '#48c6ff', 1.8, 0.45);
    AU.sfx('ice');
    return true;
  },
  knockbackPlayer: (p, fromX, fromZ, dist = 4.2) => {
    if (!p || !isAlivePlayer(p) || state !== 'play' || p.iframe > 0 || p.state === 'dodge') return false;
    const dx = p.pos.x - fromX, dz = p.pos.z - fromZ, L = Math.hypot(dx, dz) || 1;
    p.pos.x += (dx / L) * dist; p.pos.z += (dz / L) * dist;
    const r = Math.hypot(p.pos.x, p.pos.z);
    if (r > curArena) { p.pos.x *= curArena / r; p.pos.z *= curArena / r; }
    floatText('💨 擊退！', p.pos, 'hurt');
    ring(p.pos, '#ff8844', 2.0, 0.35);
    return true;
  },
  damageEnemy, hurtPlayer, heal, burst, ring, flash, shockwave, telegraph, floatText, banner, edgeFlash, lightFlash, eShoot, toScreen, endGame,
  setTimeLeft: (v) => { timeLeft = v; },
  getTimeLeft: () => timeLeft,
  setStageTime: (v) => { stageTime = v; },
  getStageTime: () => stageTime,
  resetInput,
});

const HW = createHomeWalkManager({
  scene, camera, P, AU,
  isBeta: () => BETA,
  getState: () => state,
  getSv: () => sv,
  getPlayer: () => player,
  getPet: () => petObj,
  getHomeWorld: () => (world && world.isHome ? world : null),
  getInput: () => input,
  getCampLeft: () => (!sv ? 0 : (TEST && !sv.__forceCampTimer) ? P.DAY.camp : P.campLeft(sv)),
  toast, burst, ring, lightFlash, startTraining: () => startTraining(),
  onEnter: () => {
    closeShopDetail(true); clearDyePreview(true);
    camp2PanelOpen = false; camp2ShopOpen = false; camp2PassOpen = false; campHomeEdit = false; campBossShelfOpen = false;
    if (world && world.isHome) world.setSelectedSlot(null);
    renderCamp2();
  },
  onExit: (opts = {}) => {
    if (opts.openGear && CAMP2) {
      camp2Tab = 'gear'; camp2PanelOpen = true; camp2ShopOpen = false;
    } else if (opts.openShelf && BETA) {
      campBossShelfOpen = true;
    }
    if (state === 'camp') renderCamp2();
  },
});

function loop() {
  requestAnimationFrame(loop);
  const realDt = clock.getDelta();
  let dt = Math.min(realDt, 1 / 20);
  const rawDt = dt;
  if (state === 'play' && !TEST) watchGfx(realDt);
  if (state !== 'play' && state !== 'loot' && state !== 'ending' && state !== 'camp' && state !== 'petpick' && !(state === 'title' && CAMP2 && player)) dt = 0;
  const isCoopSim = coopMode || net.active;
  let frozen = false;
  let inSlow = false;
  let simDt = dt;
  if (!isCoopSim && state === 'play') {
    if (bossSlow > 0) { bossSlow = Math.max(0, bossSlow - rawDt); inSlow = true; }
    if (hitstop > 0) { hitstop = Math.max(0, hitstop - rawDt); frozen = true; }
    else if (inSlow) { simDt = dt * 0.15; }
  } else {
    hitstop = 0; bossSlow = 0;
    if (localHitstop > 0) localHitstop = Math.max(0, localHitstop - rawDt);
    if (localBossSlow > 0) localBossSlow = Math.max(0, localBossSlow - rawDt);
  }
  const animDt = isCoopSim ? (localHitstop > 0 ? 0 : localBossSlow > 0 ? dt * 0.15 : dt) : simDt;
  const vfxDt = isCoopSim ? (localHitstop > 0 ? 0 : localBossSlow > 0 ? dt * 0.15 : dt) : simDt;
  gfx.wAcc += rawDt;
  if (world && (!gfx.lv || (gfx.skip ^= 1))) { world.update(gfx.wAcc, camera.position.x, camera.position.z - 12); gfx.wAcc = 0; }
  DT = simDt;
  // 每 5 秒存一次今天用掉的時間、每秒更新營地的剩餘時間
  if (!TEST && sv && (state === 'play' || state === 'camp')) { saveT += rawDt; if (saveT > 5) { saveT = 0; P.save(sv); } }
  if (state === 'camp' && (renderDaily.t = (renderDaily.t || 0) + rawDt) > 0.5) { renderDaily.t = 0; renderDaily(); }
  const subs = inSlow ? 1 : SPEED;
  const intro = introT > 0 && state === 'play';
  if (intro) {
    introT -= rawDt;
    for (const e of enemies) if (e.state === 'spawn' && e.st < 1.75) updateEnemy(e, rawDt); else if (e.actor) e.actor.update(rawDt);
    player.a.update(rawDt); updatePet(rawDt); updateFx(rawDt); updateFxLight(rawDt);
    if (introT <= 0) endBossIntro();
  }
  if (state === 'result' && resultPose) for (const pl of players) pl.a.update(rawDt);
  if (player && !frozen && !intro) for (let sub = 0; sub < subs; sub++) {
    let spBlocked = false;
    if (state === 'camp') { if (!CAMP2) player.a.root.rotation.y += simDt * 0.35; if (!TEST && !pvPlanOpen && !Study.isOpen() && $('parent').classList.contains('hidden')) sv.campUsed += simDt; }
    else if (state === 'petpick') { player.a.root.rotation.y = 0.25 + Math.sin(clock.elapsedTime * 0.6) * 0.10; }
    else if (state === 'title') { if (!titleRotDrag && !titleHome) player.a.root.rotation.y += simDt * 0.42; }
    else if (state === 'play') {
      if (BETA && SP.isActive() && SP.updateIntro(simDt)) {
        spBlocked = true;
      } else if (isNetGuest()) {
        if (!TEST && net.battleStarted && mode !== 'endless' && !isHelper) sv.battleUsed += simDt;
        if (window.__bot) window.__bot(window.__game, simDt);
        updatePlayer(player, input, simDt);
        syncGuestBlock();
        if (net.peerPlayer) updateGuestPeer(net.peerPlayer, simDt);
        updateAlly(simDt);
        updateGuestEnemies(simDt, animDt);
        updateProjectiles(simDt);
        updateHazards(simDt);
        updatePickups(simDt);
        if (BETA) SP.update(simDt);
        net.stateAcc += simDt;
        if (net.stateAcc >= 0.05) { net.stateAcc = 0; sendGuestState(); }
        checkNetHeartbeat();
      } else {
        if (mode === 'train') {
          TR.update(simDt);
          if (!TEST) { sv.campUsed += simDt; if (P.campLeft(sv) <= 0 && TR.active) { TR.end(); setTimeout(() => { endDemo(); toast('⏰ 今天的營地時間用完了，明天再來練習！', 3000); }, 0); } }
        } else if (!inSlow && (!isNetHost() || net.battleStarted)) {
          timeLeft -= simDt;
          if (mode === 'endless') {      // 無盡：用每天剩下的時間；剩 30 秒宣告最後一波（換波空檔時就是下一波），打完就結束（最多再給 2 分鐘）
            if (!endlessFinal && timeLeft <= P.ENDLESS.warn) { endlessFinal = true; curWaves.length = Math.max(1, waveIdx + (enemies.some(e => e.alive) ? 1 : 2)); banner('⏰ 時間快到了！這是最後一波', 2.5); }
            if (timeLeft <= -P.ENDLESS.hardStop) endGame(false, 'day');
            if (!TEST && state === 'play') sv.battleUsed += simDt;
          } else if (BETA && SP.isActive()) {
            if (timeLeft < 0) timeLeft = 0;   // 特殊關的時間歸零判定交給 SP.update（水晶／生存歸零算過關、機關不失敗）
          } else if (timeLeft <= 0) { timeLeft = 0; endGame(false, true); }
          if (winter && state === 'play') winterTick(simDt);
          if (!TEST && state === 'play' && mode !== 'endless' && !isHelper) {
            sv.battleUsed += simDt;
            if (graceLeft < 0 && P.battleLeft(sv) <= 0 && !bossLong) { graceLeft = P.DAY.grace; banner('今天的戰鬥時間到了！再給你 2 分鐘打完這關', 2.5); }
            if (graceLeft >= 0) { graceLeft -= simDt; if (graceLeft <= 0) endGame(false, 'day'); }
          }
        }
        if (window.__bot) window.__bot(window.__game, simDt);
        for (const pl of players) {
          if (pl.isBot) updateCoopBot(pl, simDt);
          if (isNetHost() && pl === net.peerPlayer) {
            pl.input.mx = 0; pl.input.mz = 0;
            updatePlayer(pl, pl.input, simDt);
            syncHostPeerPose(pl, simDt);
          } else {
            updatePlayer(pl, pl.input, simDt);
          }
        }
        updateRevive(simDt);
        updateAlly(simDt);
        enemies.forEach(e => updateEnemy(e, simDt));
        enemies = enemies.filter(e => !e.gone);
        separate();
        updateProjectiles(simDt);
        updateHazards(simDt);
        updatePickups(simDt);
        if (BETA) SP.update(simDt);
        // 波次（特殊關由 SP.update 自行控波與結束）
        if (!inSlow && !(BETA && SP.isActive()) && waveIdx >= 0 && alivePlayers().length > 0 && enemies.every(e => !e.alive)) {
          if (mode === 'endless') endlessCleared(waveIdx + 1);
          if (waveIdx >= curWaves.length - 1) { if (mode === 'endless') endGame(true); else enterLootPhase(); }
          else {
            waveDelay += simDt;
            if (waveDelay > 0 && waveDelay - simDt <= 0) { /* noop */ }
            if (waveDelay > 2.2) { waveDelay = 0; spawnFlower(); startWave(waveIdx + 1); }
          }
        }
        if (isNetHost()) {
          net.snapAcc += simDt;
          if (net.snapAcc >= 1 / 15) { net.snapAcc = 0; sendHostSnapshot(); }
          checkNetHeartbeat();
        }
      }
    } else if (state === 'loot') {
      // 停留檢寶期間：關卡計時 timeLeft、每日戰鬥時間 sv.battleUsed 與 graceLeft 皆暫停
      if (window.__bot) window.__bot(window.__game, simDt);
      for (const pl of players) updatePlayer(pl, pl.input, simDt);
      updateAlly(simDt);
      enemies.forEach(e => updateEnemy(e, simDt));
      enemies = enemies.filter(e => !e.gone);
      updateProjectiles(simDt);
      updatePickups(simDt);
      updateLootDrops(simDt);
    } else if (state === 'ending') {
      enemies.forEach(e => updateEnemy(e, simDt));
    }
    if (!spBlocked) updateTimers(simDt);
    if (players.length) {
      for (const pl of players) { pl.a.update(isLocal(pl) ? animDt : simDt); updateGlow(pl.a, simDt); updateAura(pl, simDt); }
    } else if (player) {
      player.a.update(animDt); updateGlow(player.a, simDt); updateAura(player, simDt);
    }
    if (!spBlocked) {
      updatePet(simDt);
      updateTeles(simDt); updateFx(simDt); updateFxLight(simDt);
    }
  }
  if (player && state === 'petpick') {
    const dist = 9.8;
    camera.position.set(0.32, 1.45, dist);
    camera.lookAt(0.32, -0.58, 0);
  } else if (player && state === 'camp') {
    const aspect = innerWidth / innerHeight;
    if (CAMP2) {
      const portraitPhone = innerHeight > innerWidth && innerWidth <= 600;
      const portraitIpad = innerHeight > innerWidth && innerWidth > 600 && innerWidth <= 1024;
      const short = innerHeight < 500;
      const detail3d = !!(camp2ShopOpen && camp2ShopDetail && !dyePreview && (camp2ShopDetail.kind === 'wing' || camp2ShopDetail.kind === 'pet'));
      if (BETA && HW.isActive()) {
        HW.update(simDt, rawDt);
      } else if (BETA && campHomeEdit) {
        // 家園佈置模式：拉遠鏡頭俯看整座空中圓形浮島（對齊 home_edit.jpg）
        if (world && world.isHome) world.setLobbyView(false);
        const distY = portraitIpad || portraitPhone ? 17.5 : 15.6;
        const distZ = portraitIpad || portraitPhone ? 22.8 : 19.6;
        camera.position.lerp(tmpV.set(0, distY, distZ), 1 - Math.pow(0.001, rawDt || 0.016));
        camera.lookAt(0, -0.45, 1.35);
        updateHomePins();
      } else if (dyePreview && camp2ShopOpen) {
        if (world && world.isHome) world.setLobbyView(true);
        const dist = portraitPhone ? 10.6 : portraitIpad ? 8.8 : short ? 7.8 : 7.5;
        const lookY = portraitPhone ? 0.78 : portraitIpad ? 0.96 : short ? 1.04 : 1.08;
        camera.position.set(0, portraitPhone ? 1.72 : portraitIpad ? 1.85 : short ? 1.78 : 1.84, dist);
        camera.lookAt(0, lookY, 0);
      } else if (detail3d) {
        if (world && world.isHome) world.setLobbyView(true);
        if (portraitPhone || portraitIpad) {
          const dist = portraitPhone ? 10.6 : 9.4;
          const lookY = portraitPhone ? 0.28 : 0.42;
          const ndcX = camp2ShopDetail.kind === 'pet' ? -0.10 : 0;
          const cx = -ndcX * Math.tan(20 * Math.PI / 180) * dist * aspect;
          camera.position.set(cx, 1.85, dist);
          camera.lookAt(cx, lookY, 0);
        } else {
          const dist = short ? 8.2 : (camp2ShopDetail.kind === 'pet' ? 8.3 : 7.5);
          const lookY = short ? 1.0 : 1.05;
          const ndcX = camp2ShopDetail.kind === 'pet' ? -0.49 : -0.34;
          const cx = -ndcX * Math.tan(20 * Math.PI / 180) * dist * aspect;
          camera.position.set(cx, 1.82, dist);
          camera.lookAt(cx, lookY, 0);
        }
      } else if (camp2PanelOpen && camp2Tab === 'gear') {   // 裝備頁：角色站中間
        if (world && world.isHome) world.setLobbyView(true);
        const pt = aspect < 1, d = portraitPhone ? 12.5 : pt ? 11.4 : short ? 9 : 8.6;
        camera.position.set(0, 1.8, d); camera.lookAt(0, portraitPhone ? 0.4 : pt ? 0.15 : short ? 0.35 : 0.5, 0);
      } else if (portraitIpad) {
        if (world && world.isHome) world.setLobbyView(true);
        const dist = 9.0;
        const lookY = -0.08;
        const ndcX = -0.05;   // iPad 直式：人物與寵物完整落在上方舞台，不與下方關卡卡重疊
        const cx = -ndcX * Math.tan(20 * Math.PI / 180) * dist * aspect;
        camera.position.set(cx, 1.78, dist);
        camera.lookAt(cx, lookY, 0);
      } else {
        if (world && world.isHome) world.setLobbyView(true);
        const dist = portraitPhone ? 9.8 : short ? 8.0 : 7.35;
        const lookY = portraitPhone ? 0.15 : short ? 0.78 : 0.84;
        const ndcX = portraitPhone ? 0 : -0.06;   // 人物在畫面中央大展示，平衡右側關卡卡
        const cx = -ndcX * Math.tan(20 * Math.PI / 180) * dist * aspect;
        camera.position.set(cx, portraitPhone ? 1.76 : short ? 1.74 : 1.78, dist);
        camera.lookAt(cx, lookY, 0);
      }
    } else {
      const dist = 9.5, cx = -0.55 * Math.tan(20 * Math.PI / 180) * dist * aspect;   // 角色放在畫面右側
      camera.position.set(cx, 2.4, dist); camera.lookAt(cx, -0.2, 0);
    }
  } else if (player && state === 'title' && titleHome) {
    if (world && world.isHome) world.setLobbyView(true);
    const port = innerHeight > innerWidth, low = innerHeight < 500, d = port ? 10.6 : low ? 8 : 8.4;
    const cx = port ? 0 : -0.36 * Math.tan(20 * Math.PI / 180) * d * innerWidth / innerHeight;
    camera.position.set(cx, 1.8, d); camera.lookAt(cx, port ? -0.75 : 1.0, 0);
  } else if (player && state === 'title') {
    const aspect = innerWidth / innerHeight;
    const narrow = innerWidth <= 760;
    const dist = narrow ? 7.4 : 6.75;
    const lookY = narrow ? 0.35 : 1.06;
    const ndcX = narrow ? 0 : 0.56;
    const cx = -ndcX * Math.tan(20 * Math.PI / 180) * dist * aspect;
    camera.position.set(cx, narrow ? 1.7 : 1.78, dist);
    camera.lookAt(cx, lookY, 0);
  } else if (player) {
    // 鏡頭跟隨＋震動
    const target = new THREE.Vector3(player.pos.x, 0, player.pos.z);
    // Boss 在場時鏡頭拉遠、往 Boss 方向偏一點，巨大 Boss 才放得進畫面
    const bossOn = state === 'play' && enemies.find(e => e.boss && e.alive);
    const spType = (BETA && state === 'play') ? SP.isActive() : null;
    const camCfg = (BETA && spType && SP.getCameraConfig) ? SP.getCameraConfig() : null;
    const spZoom = camCfg && camCfg.zoom ? camCfg.zoom : (spType === 'crystal' ? 1.24 : (spType ? 1.18 : 1));
    const wantZoom = bossOn ? (bossOn.type === 'dragon' ? BOSS_CAM_DRAGON : BOSS_CAM) * (!CH_BOSS_BIG[bossOn.type] || bossOn.star ? 1 : bossOn.type === 'dragon' ? 1.27 : 1.12) : spZoom;
    camZoom += (wantZoom - camZoom) * Math.min(1, (dt || 0.016) * 1.5);
    if (bossOn) { target.x += (bossOn.pos.x - target.x) * 0.25; target.z += (bossOn.pos.z - target.z) * 0.25; }
    else if (camCfg && camCfg.centerBias != null) { const b = camCfg.centerBias; target.x *= b; target.z = target.z * b + (camCfg.zOff || 0) * (1 - b); }
    else if (spType === 'crystal') { target.x *= 0.62; target.z = target.z * 0.62 - 0.5 * 0.38; }
    const want = target.clone().addScaledVector(CAM_OFF, camZoom);
    camera.position.lerp(want, 1 - Math.pow(0.001, dt || 0.016));
    if (shake > 0) { camera.position.x += rand(-1, 1) * shake * 0.4; camera.position.y += rand(-1, 1) * shake * 0.3; shake = Math.max(0, shake - dt * 1.5); }
    if (state === 'result' && resultPose) {   // 過關：鏡頭到主角正面，結算卡放旁邊
      const port = innerHeight > innerWidth, d = port ? 14.5 : 8.6, f = player.a.root.rotation.y, hx = port ? 0 : 2.5 * Math.min(1.25, innerWidth / innerHeight / 1.44);
      const rx = Math.cos(f), rz = -Math.sin(f), ox = player.pos.x + rx * hx, oz = player.pos.z + rz * hx;
      camera.position.set(ox + Math.sin(f) * d, 2.2, oz + Math.cos(f) * d);
      camera.lookAt(ox, port ? -1.7 : 1.15, oz);
    } else if (intro && introBoss) {
      const a = Math.min(1, (INTRO_T - introT) / 0.45), b = Math.min(1, introT / 0.45), k = Math.min(a * a * (3 - 2 * a), b * b * (3 - 2 * b));
      const h = Math.max(2.5, introBoss.height || 4), bp = introBoss.pos;
      camera.position.copy(want).lerp(tmpV.set(bp.x + h * 0.35, h * 0.62, bp.z + h * 2.15), k);
      camera.lookAt(target.x + (bp.x - target.x) * k, 1 + (h * 0.5 - 1) * k, target.z + (bp.z - target.z) * k);
      player.a.root.visible = k < 0.35; if (petObj && petObj.root) petObj.root.visible = k < 0.35;
      if (k >= 1) shake = 0;
    } else camera.lookAt(target.x, 1, target.z);
    updateAim();
    updateHUD();
  }
  updateFloats(dt);
  updateCampNameplate(); updatePetTags();
  if (!player) { updateTeles(dt); updateFx(dt); }
  if (bannerT > 0) { bannerT -= dt || 0.016; if (bannerT <= 0) $('banner').classList.remove('show'); }
  if (resFxT > 0) { resFxT -= rawDt || 0.016; if (resFxT <= 0) { const rfx = $('res-fx'); if (rfx) { rfx.classList.remove('show'); rfx.classList.add('hidden'); } } }
  if (state === 'title' && sv && CAMP2 && !titleHome && !Study.isOpen() && !pvNeedPick()) { buildTitleHome(); renderTitleProg(); }
  if (Study.isOpen()) { drawMascot(rawDt); return; }
  if (mascot.a) dropMascot();
  renderer.render(scene, camera);
}
// ================= 陪讀角色：做題時把自己的 3D 角色畫進題目旁邊的小畫布 =================
const mascot = { a: null, sig: '', t: 0, skip: 0, busy: false, scene: null, cam: null };
function dropMascot() {
  if (!mascot.a) return;
  mascot.scene.remove(mascot.a.root); disposePlayer({ a: mascot.a }); mascot.a = null; mascot.sig = '';
}
function mascotLook() {
  if (sv) return { key: sv.cls, gender: P.normalizeGender(sv.gender), equip: sv.equip, o: { hairColor: sv.hairColor, wingColor: sv.wingColor, auraStyle: '' } };
  return { key: 'knight', gender: 'male', equip: { weapon: P.makeItem('weapon', 1, 0, 0, true), armor: P.makeItem('armor', 1, 0, 0, true), off: P.makeItem('off', 1, 0, 0, true), acc: P.makeItem('acc', 1, 0, 0, true), wing: null }, o: { hairColor: P.defaultHairColor('knight'), wingColor: 'ice' } };
}
async function readyMascot() {
  if (mascot.busy) return; mascot.busy = true;
  try {
    const L = mascotLook(), n = CLASSES[L.key].model;
    if (!isModelReady(n)) await loadModel(n);
    await ensureHeroGender(L.key, L.gender);
    if (!Study.isOpen()) return;
    if (!mascot.scene) {
      mascot.scene = new THREE.Scene(); mascot.cam = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
      mascot.scene.add(new THREE.HemisphereLight('#ffffff', '#b8b0d8', 2.4)); const d = new THREE.DirectionalLight('#fff4dd', 2); d.position.set(-3, 6, 6); mascot.scene.add(d);
    }
    const a = new Actor(assets[n], 1.05, L.key, L.gender); applyGear(a, L.key, L.equip, L.o);
    a.root.add(blobShadow(1.5)); a.root.rotation.y = 0.3; a.play(CLASSES[L.key].anim.idle); mascot.scene.add(a.root); mascot.a = a; mascot.t = 0;
  } catch (e) { mascot.fail = true; console.warn('mascot', e); } finally { mascot.busy = false; }
}
function mascotAct(kind) {
  const a = mascot.a; if (!a) return;
  const an = CLASSES[a.heroCls || (sv ? sv.cls : 'knight')].anim;
  if (kind === 'ok') { a.play(an.win, { loop: true }); mascot.t = 1.9; }
  else if (kind === 'streak') { mascot.t = a.play(an.combo[0], { loop: false }); mascot.next = 'ok'; }
  else if (kind === 'no') { a.play(an.block, { loop: true }); mascot.t = 1.1; }
}
function drawMascot(dt) {
  const cv = document.getElementById('st-mascot');
  if (!cv || !cv.offsetParent) return;
  if (!mascot.a) { if (!mascot.fail) readyMascot(); return; }
  const a = mascot.a; a.update(dt); updateGlow(a, dt);
  if (mascot.t > 0 && (mascot.t -= dt) <= 0) { const nx = mascot.next; mascot.next = ''; if (nx) mascotAct(nx); else a.play(CLASSES[a.heroCls || (sv ? sv.cls : 'knight')].anim.idle); }
  if (cv._on && (mascot.skip ^= 1)) return;   // 每秒約 30 張就夠
  const w = Math.min(cv.clientWidth, innerWidth), h = Math.min(cv.clientHeight, innerHeight), pr = renderer.getPixelRatio(), W = Math.round(w * pr), H = Math.round(h * pr);
  if (!W || !H) return;
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  mascot.cam.aspect = w / h; mascot.cam.position.set(0, 1.7, 8); mascot.cam.lookAt(0, 1.32, 0); mascot.cam.updateProjectionMatrix();
  const ca = renderer.getClearAlpha(); renderer.setClearAlpha(0); renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h); renderer.setScissorTest(true);
  renderer.render(mascot.scene, mascot.cam);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.setClearAlpha(ca);
  const c = cv.getContext('2d'), src = renderer.domElement; c.clearRect(0, 0, W, H); c.drawImage(src, 0, src.height - H, W, H, 0, 0, W, H); cv._on = true;
}

// ================= 流程 =================
function startGame(key) {      // 測試入口：沒有存檔就建一個
  if (!sv || sv.cls !== key) sv = P.newSave(key, CAMP2 ? pickedHair : '');
  startStage();
}
let mode = 'main', graceLeft = -1, saveT = 0, bossMain = false, bossLong = false, chalStar = 1, justFinishedMain = false;   // mode：main 主線／endless 無盡練功／special 每日特殊關／challenge 全破後 Boss 挑戰；bossLong：Boss 戰有自己的 12 分鐘，不被每天的時間切掉
async function startStage(opts = {}) {
  const st = opts.endless ? P.endlessStage(sv) : (BETA && opts.special) ? (opts.stage || P.dailySpecialStage(sv)) : (opts.stage || sv.stage);
  const need = [CLASSES[sv.cls].model, ...chapterModels(P.chapterOf(st))];
  // 按需預載本關卡會出現的 3D Boss 與目前裝備的 3D 翅膀（不阻擋開場）
  if (sv.equip && sv.equip.wing) {
    WING3D.preloadWing3d(WING3D_KEY(P.wingKindOf(sv.equip.wing), !!sv.equip.wing.awakened));
  }
  const bossPreloadIds = [];
  if (!opts.endless && !(BETA && opts.special) && (P.isBossStage(st) || opts.challenge)) {
    const ws = stageWaves(st, { normal: true });
    for (const w of ws) {
      for (const k of Object.keys(w)) {
        if (BOSS3D.hasBoss3dAsset(k)) bossPreloadIds.push(k);
      }
    }
  }
  const bossP = bossPreloadIds.length ? BOSS3D.preloadBoss3d(bossPreloadIds) : null;
  if (opts.train) { need.push(ENEMY.general.kay); await Promise.race([BOSS3D.preloadBoss3d(['general']), new Promise(r => setTimeout(r, 2500))]); }
  const wantCoop = Boolean(COOP_BOT || opts.coop || opts.peer);
  const altCls = sv.cls === 'knight' ? 'mage' : 'knight';
  if (P.canSummon(sv)) need.push(CLASSES[altCls].model);
  if (wantCoop) {
    const peerCls = opts.peer ? (opts.peer.cls === 'mage' ? 'mage' : 'knight') : altCls;
    need.push(CLASSES[peerCls].model);
  }
  if (!(await ensureModels(need, '下載這一章的怪物中…'))) {
    if (opts.coop) coopStarting = false;
    return false;
  }
  // 確保主角與合作隊友的女生 3D 模型已載入（避免男性房主遇到女性隊友時退回男模）
  await ensureHeroGender(sv.cls, sv.gender);
  if (wantCoop && opts.peer && opts.peer.gender === 'female') {
    const peerCls = opts.peer.cls === 'mage' ? 'mage' : 'knight';
    await ensureHeroGender(peerCls, 'female');
  }
  if (bossP && (opts.challenge || opts.demo)) {
    await Promise.race([bossP, new Promise(r => setTimeout(r, 2500))]);
  }
  if (opts.coop && (opts.role === 'host' || opts.role === 'guest')) {
    if (coopStartAbortMsg) {
      const m = coopStartAbortMsg;
      coopStartAbortMsg = '';
      coopStarting = false;
      toast(m, 3000);
      return false;
    }
    const cs = coopMod ? coopMod.getState() : null;
    if (!cs || !cs.code || !cs.peerAlive) {
      coopStarting = false;
      toast('隊友已斷線，取消開始合作');
      return false;
    }
    const el = checkCoopStartEligible(opts.peer || coopPeer, opts.role);
    if (!el.ok) {
      coopStarting = false;
      toast(el.msg);
      return false;
    }
  }
  const started = startStageNow(opts);
  if (!started && opts.coop) coopStarting = false;
  return started;
}
function startStageNow(opts = {}) {
  const startAsHelper = Boolean(opts.coop && opts.coopModeType === 'help' && opts.role && opts.role === opts.coopHelper);
  if (!TEST && !opts.demo) {
    if (!opts.coop && pvStale()) return false;   // 停在營地跨過搶先玩開始／到期日：先換存檔
    P.rollDay(sv);
    if (startAsHelper) {
      if (sv.dateWarn) { toast(MAIN_WHY.date); return false; }
      if (sv.helpDay === sv.day) { toast('你今天已經幫過忙了'); return false; }
    } else {
      if (!(opts.coop && COOP_FORCE) && studyMainLocked()) { toast('📚 請先完成今天的學習'); return false; }
      if (P.battleLeft(sv) <= 0) { toast('今天的戰鬥時間用完了'); return false; }
      if (opts.endless) { const ms = P.mainStatus(sv); if (ms.ok) { toast('先打今天的主線關卡，打完才能無盡練功'); return false; } if (ms.why === 'date') { toast(MAIN_WHY.date); return false; } }
      else if (BETA && opts.special) {
        if (sv.dateWarn) { toast(MAIN_WHY.date); return false; }
        if (!P.dailySpecialType(sv)) { toast('今天沒有排定特殊關卡'); return false; }
      }
      else if (opts.challenge) { if (sv.cleared < P.STAGES) return false; if (sv.dateWarn) { toast(MAIN_WHY.date); return false; } if (P.battleLeft(sv) < P.DAY.bossNeed) { toast(MAIN_WHY.bossTime); return false; } }
      else if (!(opts.coop && COOP_FORCE)) {
        const ms = P.mainStatus(sv); if (!ms.ok) { toast(MAIN_WHY[ms.why] || '現在不能打主線'); return false; }
      }
    }
  }
  const preReady = Boolean(opts.coop && coopPreReady);
  cleanup(); $('camp').classList.add('hidden');
  coopPreReady = preReady;   // 隊友比房主先載入完時，「準備好了」不能被 cleanup 清掉，否則兩邊乾等到逾時
  coopMode = Boolean(COOP_BOT || opts.coop || opts.peer);
  coopHelpMode = opts.coop && opts.coopModeType === 'help' ? 'help' : 'normal';
  coopHelperRole = opts.coop ? (opts.coopHelper || null) : null;
  isHelper = startAsHelper;
  mode = opts.train ? 'train' : opts.endless ? 'endless' : opts.challenge ? 'challenge' : (BETA && opts.special ? 'special' : 'main'); chalStar = opts.star || 1; graceLeft = -1;
  const key = sv.cls; cls = key; curStage = mode === 'endless' ? P.endlessStage(sv) : mode === 'special' ? (opts.stage || P.dailySpecialStage(sv)) : (opts.stage || sv.stage);
  stageScale = P.stageScaleFor(sv, mode === 'challenge' ? P.STAGES : curStage, mode !== 'main');
  if (mode === 'challenge') { const k = P.CHALLENGE[chalStar - 1]; stageScale.hp *= k.hp * (curStage === P.STAGES ? DRAGON_HP[chalStar] : 1); stageScale.atk *= curStage === P.STAGES ? DRAGON_ATK[chalStar] / 100 : k.atk * CHAL_STAR[chalStar] * CHAL_EVEN[curStage / 8 - 1] / 100; }   // 全破後 Boss 挑戰：用最終關強度×星級
  const boss = mode !== 'endless' && mode !== 'special' && P.isBossStage(curStage);
  { const s = mode === 'challenge' ? P.STAGES : curStage; stageScale.hp *= chDiff(s); stageScale.atk *= chDiffAtk(s); }   // 各章整體難度（小怪、精英、Boss 都套）
  if (!boss && (mode === 'main' || mode === 'special')) { const h = stageHard(curStage); stageScale.hp *= h.hp; stageScale.atk *= h.atk; }   // 一般關稍微難一點
  if (mode === 'main') { stageScale.hp *= MAIN_UP.hp; stageScale.atk *= mainAtk(curStage, boss) * (boss ? BOSS_EVEN[curStage / 8 - 1] / 100 : mobEven(curStage)); }
  if (mode === 'endless') { stageScale.hp *= ENDLESS_UP.hp; stageScale.atk *= ENDLESS_UP.atk; }
  if (coopMode) { stageScale.hp *= COOP.mobHp; stageScale.atk *= coopAtk(); }
  diffRate = !coopMode && mode === 'main' ? DIFF_LV[diffOf(curStage)][2] : 1;
  if (mode === 'main') stageScale.atk *= SOLO_ATK * (SOLO_BOSS[curStage] || 1) * (coopMode ? 1 : DIFF_LV[diffOf(curStage)][1]);   // 雙人固定用普通難度
  bossMain = boss && mode === 'main' && !isHelper; bossLong = bossMain || (boss && isHelper) || mode === 'challenge';
  if (bossMain && !TEST) { sv.bossTry = sv.day; P.save(sv); }   // 一進 Boss 關就算今天挑戰過了（中途關掉也算）
  if (isHelper && !TEST) { sv.helpDay = sv.day; P.save(sv); }   // 幫手開戰即記錄今天已幫過（不記 bossTry）
  const spType = (BETA && !coopMode && mode === 'special') ? opts.special : null;
  if (winter) stageScale.atk *= WT.ATK;
  let spPowerMul = 1;
  if (spType && P.SPECIAL_COMBAT_TYPES.has(spType)) {
    spPowerMul = P.specialPowerScale(sv, curStage).mul;
    if (spType !== 'puzzle') {
      stageScale.hp *= spPowerMul;
      stageScale.atk *= spPowerMul;
    }
    stageScale.spPowerMul = spPowerMul;
  }
  const spPractice = Boolean(spType && !opts.demo && sv && P.ensureDailySpecial(sv).settled);
  setWorld(curStage, boss, spType, true);
  curWaves = mode === 'endless' ? [endlessWave(1)] : stageWaves(curStage, { normal: true });
  endlessBase = { ...stageScale }; endlessFinal = false; endlessGot = { waves: 0, exp: 0, coins: 0, ups: 0, ms: [], lv: sv.level };
  player = newPlayer(key, true);
  player.a.play(player.c.anim.idle);
  players = [player];
  let peerObj = null;
  if (opts.peer) {
    peerObj = addPeer(opts.peer);
  } else if (COOP_BOT) {
    peerObj = addPeer(makeCoopBotProfile());
    if (peerObj) peerObj.isBot = true;
  }
  const isNetCoop = Boolean(opts.coop && (opts.role === 'host' || opts.role === 'guest') && coopMod);
  if (isNetCoop) {
    beginNetSession(opts.role, peerObj);
  }
  spawnPet();
  if (peerObj && peerObj.activePet) spawnPeerPet(peerObj, peerObj.activePet);
  camZoom = 1; camera.position.copy(player.pos).add(CAM_OFF);
  const titleTxt = P.titleText(sv);
  $('pname').textContent = (titleTxt ? `「${titleTxt}」 ` : '') + (sv.name ? `${sv.name}　` : '') + `Lv.${sv.level} ${P.advName(sv)}` + (player.bless > 1 ? `　祝福 +${Math.round((player.bless - 1) * 100)}%` : '');
  player.c.skills.forEach((sk, i) => { const b = $('b-s' + (i + 1)); b.querySelector('span').innerHTML = player.sl[sk.id] > 0 ? btnFace(sk.name) : `🔒<br>Lv${P.skLearnLv(sk.id)}`; b.classList.toggle('sk-locked', !(player.sl[sk.id] > 0)); });
  $('b-guard').querySelector('span').innerHTML = key === 'mage' ? btnFace('閃避護盾') : btnFace('閃避格擋');
  $('b-atk').innerHTML = '攻擊';
  const sb = $('b-s6');
  sb.classList.toggle('hidden', !P.canSummon(sv));
  sb.classList.remove('active');
  sb.querySelector('span').innerHTML = btnFace(key === 'knight' ? '召喚法師' : '召喚劍士');
  $('title').classList.add('hidden'); $('result').classList.add('hidden'); $('pet-pick').classList.add('hidden'); $('wing-cmp-modal').classList.add('hidden');
  $('hud').classList.remove('hidden'); $('btns').classList.remove('hidden');
  $('lootbar').classList.add('hidden'); $('loot-alert').classList.add('hidden');
  window.__hpLog = []; window.__dmgLog = {}; timeLeft = stageTime = bossLong ? P.DAY.bossTime : mode === 'endless' ? (TEST ? (window.__endlessT || TIME_LIMIT) : P.battleLeft(sv)) : TIME_LIMIT; kills = 0;
  stats = { start: performance.now(), perfect: 0, perfectDodge: 0, potionsUsed: 0, minHpFrac: 1, tookDmg: false, resonance: 0 };
  coopMatch = { role: opts.role || 'host', ultT: [0, 0], lastResT: -99, resonance: 0, cards: null };
  lastBattleRating = null; lastCoopCards = null;
  state = 'play';
  waveIdx = -1; waveDelay = 0;
  const ch = P.chapterOf(curStage);
  if (opts.train) { timeLeft = stageTime = 9999; $('wave').textContent = '🥋 訓練場'; $('today').textContent = ''; AU.music('battle', ch - 1); return true; }
  if (isNetCoop) {
    if (net.role === 'host') {
      if (coopPreReady) {
        coopPreReady = false;
        hostStartCoopBattle();
      } else {
        banner('等待隊友載入中…', 20, true);
      }
    } else {
      netSend('ready', {}, { reliable: true });
      banner('等待房主開始戰鬥…', 20, true);
    }
    return true;
  }
  if (spType) {
    const meta = P.SPECIAL_META[spType];
    $('wave').textContent = `${meta.icon} ${meta.name}${spPractice ? '（練習）' : ''}`;
    SP.startSpecial(spType, curStage, { ...opts, practice: spPractice, powerMul: spPowerMul });
    return true;
  }
  if (mode === 'challenge') banner(`👑 Boss 挑戰 ${'★'.repeat(chalStar)}・${bossTitle(curStage)}`, 1.6); else
  if (mode === 'endless') banner(`♾️ 無盡練功・${P.CHAPTER_NAMES[ch - 1]}　最高紀錄 ${sv.bestWave || 0} 波`, 1.6); else
  banner(`${mode === 'practice' ? '練功・' : ''}第 ${ch} 章 · ${P.CHAPTER_NAMES[ch - 1]} · 第 ${curStage} 關`, 1.6);
  later(1.6, () => startWave(0));
  return true;
}
function cleanup() { clearMood();
  curArena = ARENA; endBossIntro(); resultPose = false; $('boss-plate').classList.remove('show');
  if (BETA) HW.exit();
  TR.end();
  if (BETA) SP.cleanup();
  $('daily-sp-modal')?.classList.add('hidden');
  closeGearTip();
  closeSkillTip();
  lastResultDrops = [];
  bannerT = 0; $('banner').classList.remove('show');
  stopNetSync();
  timers = []; resetInput();
  enemies.forEach(e => { disposeEnemy(e); e.bar && e.bar.remove(); });
  projectiles.forEach(b => scene.remove(b.m)); pickups.forEach(k => scene.remove(k.g));
  floats.forEach(f => f.el.remove()); floats.length = 0;
  teles.forEach(t => (t.dead = true)); updateTeles(0);
  fxs.forEach(f => disposeFxObj(f.obj)); fxs.length = 0; fxLight.intensity = 0;
  enemies = []; projectiles = []; pickups = []; hitstop = 0; bossSlow = 0; localHitstop = 0; localBossSlow = 0; shake = 0; clearHazards(); clearSkillBtnFx();
  lootDrops.forEach(d => disposeLootDrop(d)); lootDrops = []; lootCollected = []; lootCollecting = false; lastLootPos = null;
  $('lootbar').classList.add('hidden'); $('loot-alert').classList.add('hidden'); $('btns').classList.remove('hidden');
  const rfx = $('res-fx'); if (rfx) { rfx.classList.add('hidden'); rfx.classList.remove('show'); }
  resFxT = 0;
  disposeAlly(ally); ally = null;
  disposePet(petObj); petObj = null;
  disposePet(peerPetObj); peerPetObj = null;
  const disposed = new Set();
  for (const pl of players) { disposePlayer(pl); disposed.add(pl); }
  if (player && !disposed.has(player)) disposePlayer(player);
  players = [];
  coopMode = false;
  if (dyePreview) {
    dyePreview = null;
    $('camp').classList.remove('dye-previewing');
    $('c2-shop-modal').classList.remove('previewing');
  }
  coopHelpMode = 'normal';
  coopHelperRole = null;
  isHelper = false;
}
function checkCoopResonance(p) {
  if (!p || players.length < 2 || state !== 'play') return;
  const now = performance.now() / 1000;
  const idx = p === players[0] ? 0 : (p === players[1] ? 1 : -1);
  if (idx < 0) return;
  const other = 1 - idx;
  coopMatch.ultT[idx] = now;
  if (coopMatch.ultT[other] > 0 && (now - coopMatch.ultT[other]) <= 3.0 && (now - coopMatch.lastResT) > 3.1) {
    coopMatch.lastResT = now;
    coopMatch.ultT[0] = 0;
    coopMatch.ultT[1] = 0;
    coopMatch.resonance++;
    stats.resonance = (stats.resonance || 0) + 1;
    triggerStarResonance();
    if (isNetHost()) netEmit('fx', { k: 'resonance' });
  }
}

let resFxT = 0;
function triggerStarResonance() {
  // 純視覺與音效特效：絕不加傷害、不改任何數值
  const p0 = players[0], p1 = players[1];
  AU.sfx('levelUp');
  bannerT = 0; $('banner').classList.remove('show');
  edgeFlash('#ffe078');
  shake = Math.max(shake, 0.32);
  const rfx = $('res-fx');
  if (rfx) {
    rfx.classList.remove('hidden', 'show');
    void rfx.offsetWidth;
    rfx.classList.add('show');
    resFxT = 2.35;
  }
  if (!p0 || !p1) return;
  const mid = p0.pos.clone().add(p1.pos).multiplyScalar(0.5);
  ring(p0.pos, '#ffd85e', 4.2, 0.9);
  ring(p1.pos, '#7ce6ff', 4.2, 0.9);
  shockwave(mid, '#ffe88a', 8.5, 2.0, 0.85);
  shockwave(mid, '#b88cff', 6.5, 1.4, 0.7);
  rays(mid, '#fff2b0', 16, 7.5, 0.85);
  rise(mid, '#ffe88a', 28, 4.5);
  lightFlash(mid, '#ffe078', 75, 1.1);

  const grp = new THREE.Group();
  const outerBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 1, 14, 1, true),
    addMat('#8ce6ff', 0.82)
  );
  const innerBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.09, 1, 10, 1, true),
    addMat('#fff6cc', 0.96)
  );
  const auraBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 1, 14, 1, true),
    addMat('#c88cff', 0.42)
  );
  const beamHolder = new THREE.Group();
  outerBeam.rotation.x = Math.PI / 2;
  innerBeam.rotation.x = Math.PI / 2;
  auraBeam.rotation.x = Math.PI / 2;
  beamHolder.add(auraBeam, outerBeam, innerBeam);
  grp.add(beamHolder);

  const midOrb = new THREE.Sprite(new THREE.SpriteMaterial({ map: STAR_TEX, color: '#fff4b8', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  midOrb.scale.setScalar(2.6);
  const midGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW_TEX, color: '#a8d8ff', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  midGlow.scale.setScalar(3.6);
  grp.add(midGlow, midOrb);

  const nodes = [];
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: STAR_TEX, color: i % 2 ? '#ffe066' : '#8ce6ff', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    sp.scale.setScalar(0.85);
    grp.add(sp);
    nodes.push(sp);
  }

  let sparkAcc = 0;
  addFx(grp, 2.25, (o, k) => {
    const a = p0 && !p0.disposed ? p0.pos : mid;
    const b = p1 && !p1.disposed ? p1.pos : mid;
    const ax = a.x, ay = (a.y || 0) + 1.15, az = a.z;
    const bx = b.x, by = (b.y || 0) + 1.15, bz = b.z;
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.max(0.2, Math.hypot(dx, dy, dz));
    const mx = (ax + bx) * 0.5, my = (ay + by) * 0.5, mz = (az + bz) * 0.5;
    beamHolder.position.set(mx, my, mz);
    beamHolder.lookAt(bx, by, bz);
    const fade = k < 0.12 ? k / 0.12 : k > 0.72 ? Math.max(0, (1 - k) / 0.28) : 1;
    const pulse = 0.85 + 0.25 * Math.sin(k * 28);
    outerBeam.scale.set(pulse, len, pulse);
    innerBeam.scale.set(pulse, len, pulse);
    auraBeam.scale.set(pulse * 1.1, len, pulse * 1.1);
    outerBeam.material.opacity = 0.82 * fade;
    innerBeam.material.opacity = 0.96 * fade;
    auraBeam.material.opacity = 0.42 * fade;
    midOrb.position.set(mx, my, mz);
    midGlow.position.set(mx, my, mz);
    midOrb.scale.setScalar((2.2 + 0.8 * Math.sin(k * 18)) * fade);
    midOrb.material.rotation = k * 7;
    midOrb.material.opacity = fade;
    midGlow.scale.setScalar(3.5 * fade);
    midGlow.material.opacity = 0.75 * fade;
    for (let i = 0; i < nodes.length; i++) {
      const f = (i + 1) / (nodes.length + 1);
      const ang = k * 12 + i * 1.2;
      nodes[i].position.set(
        ax + dx * f + Math.cos(ang) * 0.35,
        ay + dy * f + Math.sin(ang) * 0.35,
        az + dz * f
      );
      nodes[i].material.opacity = fade;
      nodes[i].material.rotation = -ang;
    }
    sparkAcc += DT;
    if (sparkAcc > 0.08 && fade > 0.2) {
      sparkAcc = 0;
      const rf = Math.random();
      burst(new THREE.Vector3(ax + dx * rf, ay + dy * rf, az + dz * rf), Math.random() < 0.5 ? '#ffe878' : '#96ecff', 2, 2.5, 1.1, -1.2);
    }
  });
}

function buildCoopCards() {
  if (!coopMode || players.length < 2) return null;
  const p0 = players[0], p1 = players[1];
  const s0 = { ...(p0.cStat || {}), survived: p0.state !== 'dead' && p0.hp > 0 };
  const s1 = { ...(p1.cStat || {}), survived: p1.state !== 'dead' && p1.hp > 0 };
  const [c0, c1] = P.pickCoopHighlightCards(s0, s1, coopMatch.resonance || 0);
  return {
    host:  { ...c0, who: p0.name || '勇者', playerTitle: p0.titleText || '' },
    guest: { ...c1, who: p1.name || '隊友', playerTitle: p1.titleText || '' },
  };
}

// 寵物名牌：營地看得到自己的，合作時兩隻都看得到；沒取名字就不顯示
function updatePetTags() {
  const coop = coopMode && (state === 'play' || state === 'loot'), camp = state === 'camp' && !$('camp-nameplate').classList.contains('hidden');
  [[petObj, coop || camp ? P.petNick(sv, petObj && petObj.id) : ''], [peerPetObj, coop && peerPetObj ? peerPetObj.owner.petName : '']].forEach(([pt, nm], i) => {
    let el = updatePetTags['e' + i];
    if (!pt || !nm) { if (el) el.style.display = 'none'; return; }
    if (!el) { el = updatePetTags['e' + i] = document.createElement('div'); el.className = 'pet-nm'; }
    const box = state === 'camp' ? $('camp') : fxLayer; if (el.parentNode !== box) box.appendChild(el);
    if (el.textContent !== nm) el.textContent = nm;
    const [x, y, vis] = toScreen(tmpV.set(pt.pos.x, pt.pos.y + (pt.fly ? 2.05 : 0.95), pt.pos.z).clone());
    el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.display = vis ? '' : 'none';
  });
}
function updateCampNameplate() {
  const el = $('camp-nameplate');
  if (!el) return;
  if (state !== 'camp' || !player || !sv || camp2ShopOpen || camp2PanelOpen || camp2PassOpen || campHomeEdit || campBossShelfOpen || !$('c2-map-modal').classList.contains('hidden') || !$('coop-modal').classList.contains('hidden') || !$('ui-confirm-modal').classList.contains('hidden') || ($('daily-sp-modal') && !$('daily-sp-modal').classList.contains('hidden'))) {
    el.classList.add('hidden');
    return;
  }
  const t = P.titleText(sv);
  if (!t && !sv.name && !P.petNick(sv, sv.activePet)) { el.classList.add('hidden'); return; }
  const [x, y, vis] = toScreen(tmpV.set(0, 2.92, 0).clone());
  if (!vis) { el.classList.add('hidden'); return; }
  const txt = [sv.name, t && `✦ ${t}`].filter(Boolean).join('　') || P.advName(sv);
  if (el.textContent !== txt) el.textContent = txt;
  el.style.left = x + 'px';
  el.style.top = Math.max(54, y) + 'px';
  el.classList.remove('hidden');
}

function fxLevelUp(win) {   // 過關時在結算視窗跳出來之前先播升級特效；沒過關時只有音效
  AU.sfx('levelUp', win ? 0.7 : 0.8);
  if (win) later(0.7, () => { if (!player || player.disposed) return; skFx('gUp', player.pos, { y: 0, R: 1.9, th: '#ffc23d', tier: 2, follow: player.pos }); lightFlash(player.pos, '#ffd84d', 45, 0.7); floatText('升級！', player.pos, 'legendary'); });
}
let resultPose = false;
const resLines = (l) => l.filter(Boolean).map(x => `<div class="rl">${x}</div>`).join('');
// 結算演出：星星 → 獎勵數字跳動 → 寶箱打開；點一下卡片可直接看完整結果
function playResult(win, stars = 0) {
  resultPose = Boolean(win && player && !player.disposed);
  if (resultPose) players.filter(q => q !== player && q.a && !q.disposed).forEach(q => {   // 隊友站到旁邊一起擺姿勢，不擋鏡頭
    const f = player.a.root.rotation.y; q.a.root.position.set(player.pos.x - Math.cos(f) * 1.9, 0, player.pos.z + Math.sin(f) * 1.9); q.a.root.rotation.y = f;
  });
  const el = $('result'); el.classList.toggle('win', resultPose); el.classList.remove('fast');
  $('rstars').innerHTML = win && stars ? [1, 2, 3].map(i => `<i class="${i <= stars ? 'on' : ''}" style="--d:${0.15 + i * 0.28}s">${ICO.exp}</i>`).join('') : '';
  const nums = [...el.querySelectorAll('.rw-chip b')].map(b => { const m = b.textContent.match(/^(\D*)(\d+)$/); return m && +m[2] > 0 ? { b, pre: m[1], n: +m[2] } : null; }).filter(Boolean);
  clearInterval(playResult.h); clearTimeout(playResult.h2);
  if (!resultPose) { el.classList.add('fast'); return; }
  const set = (k) => nums.forEach(x => { x.b.textContent = x.pre + Math.round(x.n * k); });
  const t0 = performance.now() + 1150; set(0);
  const finish = () => { clearInterval(playResult.h); clearTimeout(playResult.h2); set(1); el.classList.add('fast'); el.querySelector('.r-chest')?.classList.add('open'); };
  playResult.h = setInterval(() => { const k = clamp((performance.now() - t0) / 700, 0, 1); set(1 - (1 - k) * (1 - k)); if (k >= 1) clearInterval(playResult.h); }, 40);
  playResult.h2 = setTimeout(() => el.querySelector('.r-chest')?.classList.add('open'), 2300);
  playResult.finish = finish;
}
$('result').addEventListener('click', (ev) => { if (resultPose && !ev.target.closest('button')) playResult.finish?.(); });
function endGame(win, timeout = false) {
  if (state !== 'play' && state !== 'loot') return;
  const wasNetGuest = isNetGuest() || coopMatch.role === 'guest';
  let coopCards = coopMatch.cards;
  if (isNetHost() && !net.ended) {
    net.ended = true;
    coopCards = coopCards || buildCoopCards();
    coopMatch.cards = coopCards;
    netSend('end', { win: !!win, timeout: timeout || false, loot: false, cards: coopCards, resonance: coopMatch.resonance }, { reliable: true });
    stopNetSync();
  } else if (!wasNetGuest && coopMode && !coopCards) {
    coopCards = buildCoopCards();
    coopMatch.cards = coopCards;
  }
  endBossIntro(); state = 'ending'; resetInput();
  for (const pl of players) showDownUI(pl, false);
  // 若尚有未吸取的地上裝備，安全收進戰利品清單並清理畫面
  if (win && lootDrops.length) { lootDrops.forEach(d => { if (!d.collected) { d.collected = true; lootCollected.push(d.item); } disposeLootDrop(d); }); lootDrops = []; }
  else { lootDrops.forEach(d => disposeLootDrop(d)); lootDrops = []; }
  lootCollecting = false;
  $('lootbar').classList.add('hidden'); $('loot-alert').classList.add('hidden'); $('btns').classList.remove('hidden');
  const rfx = $('res-fx'); if (rfx) { rfx.classList.add('hidden'); rfx.classList.remove('show'); }
  resFxT = 0;
  dismissAlly(false);
  AU.stopMusic(); AU.sfx(win ? 'win' : 'lose', 0.3);
  if (mode === 'endless') { endEndless(win, timeout); return; }
  if (mode === 'special') { endDailySpecial(win, timeout); return; }
  const secs = Math.round(stageTime - timeLeft);
  const mm = `${Math.floor(secs / 60)} 分 ${secs % 60} 秒`;
  if (win) {
    for (const pl of players) pl.a.play(pl.c.anim.win, { loop: true });
    if (BETA && player && sv && sv.pass && sv.pass.eq && sv.pass.eq.winPose) playWinPoseFx(player, sv.pass.eq.winPose);
    banner(curStage === P.STAGES && mode === 'main' ? '🏆 恭喜破關！' : '過關！', 2);
  }
  // 發獎勵（測試模式 ?test 不寫存檔）
  if (BETA) SP.cleanup();
  const helperRun = isHelper;
  const rw = P.stageReward(curStage, win), lvBefore = sv.level;
  const practice = mode === 'challenge';
  let helpGotReward = false;
  if (helperRun) {
    helpGotReward = win && (TEST ? P.helpRewardsLeft(sv) > 0 : P.consumeHelpReward(sv));   // 輸了不扣本週次數
    if (helpGotReward) {
      rw.exp = Math.round(rw.exp * 0.3);
      rw.coins = Math.round(rw.coins * 0.3);
    } else {
      rw.exp = 0;
      rw.coins = 0;
    }
    rw.stones = 0;
    rw.sp = 0;
  } else if (practice) {
    const k = P.CHALLENGE[chalStar - 1], r = P.stageReward(P.STAGES, win);
    const m = win ? k.rw : 1;   // 輸了只給 ★1 的安慰獎（防故意輸高星刷獎勵）
    rw.exp = Math.round(r.exp * m); rw.coins = Math.round(r.coins * m);
    rw.stones = win ? r.stones + chalStar - 1 : 0; rw.sp = 0;
    if (win) { sv.bossStar = sv.bossStar || {}; sv.bossStar[curStage] = Math.max(sv.bossStar[curStage] || 0, chalStar); }
  }
  let noFailPay = false;
  if (!win && !helperRun) { if (sv.failPaid && !TEST) { rw.exp = rw.coins = rw.stones = 0; noFailPay = true; } sv.failPaid = true; }
  const ups = P.addExp(sv, rw.exp); if (ups) fxLevelUp(win);
  sv.coins += rw.coins; sv.stones += rw.stones; sv.skillPts += rw.sp;
  let drop = null, gotWing = null, gotPetUnlock = false, gotSummon = false, gotAwaken = null;
  const firstClear = win && !practice && !helperRun && !demoBak && curStage === P.STAGES && sv.cleared < P.STAGES;   // 第一次打倒最終 Boss
  const extraDrops = (win && !helperRun) ? lootCollected.slice() : [];
  if (win && !helperRun) {
    drop = P.rollDrop(practice ? P.STAGES : curStage, false, practice ? chalStar : 0); if (!practice) P.pityLegend(sv, curStage, drop, extraDrops); sv.bag.push(drop);
    for (const it of extraDrops) sv.bag.push(it);
    if (!practice) {
      if (curStage === P.PET_STAGE && !sv.petPicked) { sv.petPickPending = true; gotPetUnlock = true; }
      if (curStage === P.WING_STAGE && !sv.wingGot && !P.preview) { gotWing = P.makeWing(); sv.equip.wing = gotWing; sv.wingGot = true; sv.freeWingRerolls = (sv.freeWingRerolls || 0) + 3; }
      if (curStage === P.SUMMON_STAGE && !sv.summonGot) { sv.summonGot = true; gotSummon = true; }
      if (curStage === P.WING_AWAKEN_STAGE && !sv.wingAwakened) { gotAwaken = P.awakenWing(sv); }
      sv.stage = Math.min(P.preview ? P.PREVIEW.to : P.STAGES, curStage + 1); sv.fails = 0; sv.cleared = Math.max(sv.cleared, curStage);
      if (BETA && !demoBak) {
        const trigSp = P.triggerDailySpecialForStage(sv, curStage);
        if (trigSp) justFinishedMain = true;
      }
    }
  } else if (!win && !practice && !helperRun) {
    sv.fails = (sv.fails || 0) + 1;
    if (P.preview && !demoBak && P.isBossStage(curStage) && P.triggerDailySpecialForStage(sv, curStage)) justFinishedMain = true;   // 搶先玩：Boss 沒打贏，當天小遊戲一樣開放
  }

  // 戰鬥評價（主線、Boss、挑戰勝利時評等；純紀錄與視覺，不改任何資源與經濟）
  const battleRating = win ? P.calcBattleRating({
    stage: curStage, mode, chalStar, secs,
    minHpFrac: stats.minHpFrac ?? 1,
    tookDmg: !!stats.tookDmg,
    perfectBlock: stats.perfect || 0,
    perfectDodge: stats.perfectDodge || 0,
    potionsUsed: stats.potionsUsed || 0,
  }) : null;
  lastBattleRating = battleRating;
  let bestRes = { isNewGrade: false, isNewTime: false, rec: null };
  let newAchvs = [];
  if (!demoBak) {
    if (battleRating) {
      bestRes = P.recordStageBest(sv, P.stageBestKey(curStage, mode, chalStar), battleRating.grade, secs);
    }
    sv.achvStats = sv.achvStats || { perfectBlock: 0, perfectDodge: 0, coopWins: 0, coopHelps: 0, coopResonance: 0 };
    sv.achvStats.perfectBlock = (sv.achvStats.perfectBlock || 0) + (stats.perfect || 0);
    sv.achvStats.perfectDodge = (sv.achvStats.perfectDodge || 0) + (stats.perfectDodge || 0);
    sv.achvStats.coopResonance = (sv.achvStats.coopResonance || 0) + (stats.resonance || 0);
    if (win && coopMode && P.isBossStage(curStage)) sv.achvStats.coopWins = (sv.achvStats.coopWins || 0) + 1;
    if (win && helperRun) sv.achvStats.coopHelps = (sv.achvStats.coopHelps || 0) + 1;
    if (BETA && win) recordPassAndToast('clear_main', 1);
    newAchvs = P.syncAchievements(sv);
  }
  const myCard = coopCards ? (wasNetGuest ? coopCards.guest : coopCards.host) : null;
  const peerCard = coopCards ? (wasNetGuest ? coopCards.host : coopCards.guest) : null;
  lastCoopCards = myCard && peerCard ? { me: myCard, peer: peerCard, resonance: coopMatch.resonance || 0 } : null;

  if (!TEST && !P.save(sv)) banner('⚠️ 存檔失敗（儲存空間不足？）', 3);
  later(win ? 2.2 : 0.6, () => {
    state = 'result';
    $('hud').classList.add('hidden');
    $('rtitle').textContent = firstClear ? '🏆 恭喜破關！' : win ? '🎉 過關！' : timeout === 'day' ? '⏰ 今天時間到' : (timeout ? '⏰ 時間到' : '💫 倒下了');
    const rwChip = (ic, label, v) => `<span class="rw-chip"><i>${{ '⭐': ICO.exp, '🪙': ICO.coin, '💎': ICO.gem, '📘': ICO.scroll }[ic] || ic}</i>${label}<b>${v}</b></span>`;
    const rwRow = `<div class="rw-row">${rwChip('⭐', '經驗', '+' + rw.exp)}${rwChip('🪙', '遊戲幣', '+' + rw.coins)}${helperRun ? '' : rwChip('💎', '強化石', '×' + rw.stones)}${!helperRun && rw.sp ? rwChip('📘', '技能點', '+' + rw.sp) : ''}</div>`;
    const statRow = win ? `<div class="rs-stats">第 ${curStage} 關・用時 ${mm}・擊倒 ${kills} 隻${(stats.perfect || 0) + (stats.perfectDodge || 0) ? `・完美格擋 ${stats.perfect || 0}・完美閃避 ${stats.perfectDodge || 0}` : ''}</div>` : `<div class="rs-stats">第 ${curStage} 關・擊倒 ${kills} 隻・撐了 ${mm}</div>`;
    const lines = [statRow + rwRow];
    if (battleRating) {
      const gCls = battleRating.grade === 'S+' ? 'g-sp' : battleRating.grade === 'S' ? 'g-s' : battleRating.grade === 'A' ? 'g-a' : 'g-b';
      const bestTag = bestRes.isNewGrade || bestRes.isNewTime ? '<span class="rate-new">🏆 新紀錄！</span>' : '';
      const reasonsHtml = battleRating.reasons.map(r => `<span class="rate-chip${r.pts < 0 ? ' neg' : ''}">${r.icon} ${escHtml(r.label)} <b>${r.pts >= 0 ? '+' : ''}${r.pts}</b></span>`).join('');
      lines.unshift(`<div class="rate-box ${gCls}">
        <div class="rate-top">
          <div class="rate-grade">${battleRating.grade}</div>
          <div class="rate-meta">
            <div class="rate-score">戰鬥評價 <b>${battleRating.score}</b> 分 ${bestTag}</div>
            <div class="rate-sub">用時 ${P.formatRatingTime(secs)}（參考 ${P.formatRatingTime(battleRating.refSec)}）</div>
          </div>
        </div>
        <div class="rate-reasons">${reasonsHtml}</div>
      </div>`);
    }
    if (myCard && peerCard) {
      const renderCard = (c, tag) => `<div class="coop-hcard" style="--hc:${c.color}">
        <div class="coop-hcard-tag">${tag}</div>
        <div class="coop-hcard-ic">${c.icon}</div>
        <div class="coop-hcard-title">${escHtml(c.title)}</div>
        <div class="coop-hcard-who">${c.playerTitle ? `<span class="coop-hc-pt">✦ ${escHtml(c.playerTitle)}</span>` : ''}${escHtml(c.who)}</div>
        <div class="coop-hcard-desc">${escHtml(c.desc)}</div>
      </div>`;
      const resNote = (coopMatch.resonance || 0) > 0 ? `<div class="coop-res-note">✨ 本場觸發星光共鳴 ${coopMatch.resonance} 次</div>` : '';
      lines.push(`<div class="coop-cards-sec"><div class="coop-cards-hd">🌟 本場合作高光卡</div><div class="coop-cards-grid">${renderCard(myCard, '你的高光')}${renderCard(peerCard, '隊友高光')}</div>${resNote}</div>`);
    }
    if (newAchvs.length) {
      const itemsHtml = newAchvs.map(a => {
        const rwTxt = [a.title ? `稱號「${a.title}」` : '', a.aura && P.AURA_STYLES[a.aura] ? `光效「${P.AURA_STYLES[a.aura].name}」` : ''].filter(Boolean).join('＋');
        return `<div class="achv-unlock-row">${a.icon} <b>${escHtml(a.name)}</b><span>解鎖 ${escHtml(rwTxt)}</span></div>`;
      }).join('');
      lines.push(`<div class="achv-unlock-box"><div class="achv-unlock-hd">🏆 解鎖新成就！</div>${itemsHtml}</div>`);
    }
    if (helperRun) {
      const remHelp = P.helpRewardsLeft(sv);
      lines.unshift(helpGotReward
        ? `<div class="coop-help-reward">🤝 幫忙獎勵（本週幫忙獎勵剩 ${remHelp} 次）</div>`
        : win ? '<div class="coop-help-reward">🤝 幫忙完成！（本週幫忙獎勵剩 0 次，本次無經驗與金幣）</div>'
          : `<div class="coop-help-reward">🤝 這次沒打贏，不扣幫忙獎勵次數（本週還有 ${remHelp} 次）</div>`);
    }
    if (ups) lines.push(`<b style="color:#f0729f">升級！Lv.${lvBefore} → Lv.${sv.level}（能力點 +${ups * P.STAT_PER_LV}）</b>`);
    if (ups && P.ADV_LV.some(L => lvBefore < L && sv.level >= L) && P.canAdv(sv)) lines.push(`<b style="color:#f0a020">⭐ 可以${P.advTier(sv) ? '二轉' : '轉職'}了！回營地「${CAMP2 ? '數值' : '角色'}」頁選擇</b>`);
    lastResultDrops = [];
    const regDrop = (it, label) => { const idx = lastResultDrops.length; lastResultDrops.push({ item: it, label }); return idx; };
    const fmtDrop = (it, label = '掉落裝備') => {
      const idx = regDrop(it, label);
      return `<button type="button" class="item item-tap ${P.RARITY_CLS[it.rarity]}" data-drop-idx="${idx}">${P.RARITY_NAME[it.rarity]}・${P.itemName(it, sv.cls)} <em class="item-q">🔍</em></button>`;
    };
    const fmtWingDrop = (w, label = '翅膀裝備') => {
      const idx = regDrop(w, label);
      return `<button type="button" class="item item-tap wing-tag${w.awakened ? ' awakened' : ''}" data-drop-idx="${idx}">${P.wingAffixText(w)} <em class="item-q">🔍</em></button>`;
    };
    if (firstClear) lines.unshift(`<div class="drop-sec" style="text-align:center"><b style="font-size:1.25em;color:#e0335a">🏆 你打倒了最終 Boss「三頭炎龍」，完成星光勇者的冒險！</b><br>接下來可以在營地的「👑 Boss 挑戰」打 ★1～★3，收集更好的裝備：<br>★1 <b style="color:#e08a1a">赤金三頭龍</b>（新招：震波）<br>★2 <b style="color:#1a7ae0">蒼焰三頭龍</b>（震波、甩尾）<br>★3 <b style="color:#5a2aa0">暗黑三頭龍</b>（震波、甩尾、隕石雨）<br><small>星級越高龍越大、越強，傳說裝備掉率也越高</small></div>`);
    if (gotPetUnlock) lines.push(`<div class="drop-sec"><b style="color:#ec5d94">🐾 第 1 章通關獎勵！可以選擇一隻寵物夥伴！</b><br><small>點擊下方按鈕挑選陪你冒險的可愛小夥伴</small></div>`);
    if (gotWing) lines.push(`<div class="drop-sec"><b style="color:#1b8be0">🪽 獲得翅膀！冰晶之翼（已裝備）</b><div class="drop-list">${fmtWingDrop(gotWing, '第 2 章通關獎勵')}</div><small>🎁 附贈 3 次免費洗詞條，可到營地「裝備」頁使用</small></div>`);
    if (gotSummon) lines.push(`<div class="drop-sec"><b style="color:#1a96e8">✨ 學會召喚夥伴！</b><br><small>戰鬥中可召喚另一職業並肩作戰（夥伴等級＝主角等級 − ${P.SUMMON_LV_DIFF}）</small></div>`);
    if (gotAwaken) lines.push(`<div class="drop-sec"><b style="color:#8a3fd6">🌟 翅膀覺醒！所有翅膀已進化為覺醒版（「${gotAwaken.name}」）！</b><div class="drop-list">${fmtWingDrop(gotAwaken, '第 4 章翅膀覺醒')}</div><small>外觀華麗強化・增加第 3 條詞條且數值全面提升</small></div>`);
    if (drop) lines.push(`<div class="drop-sec r-chest-sec"><div class="r-chest"><span class="r-chest-ic"><i class="lid"></i><i class="box"></i></span><div class="drop-list">${fmtDrop(drop, '過關掉落')}</div></div></div>`);
    if (extraDrops.length) lines.push(`<div class="drop-sec">${P.isBossStage(curStage) ? 'Boss ' : '精英'}額外掉落：<div class="drop-list">${extraDrops.map(it => fmtDrop(it, P.isBossStage(curStage) ? 'Boss 額外掉落' : '精英額外掉落')).join('')}</div></div>`);
    if (lastResultDrops.length) lines.push(`<div class="drop-tap-hint">👆 點上方裝備可查看詳細數值與說明</div>`);
    if (!win && !helperRun && (sv.potions || 0) < P.POTION.maxCarry && sv.coins >= P.potionPrice(sv.stage)) lines.push(`<b style="color:#f0729f">🧪 小提醒：回營地「${CAMP2 ? '商城' : '商店'}」買血罐，打不過時喝一瓶回 30% 血！</b>`);
    if (!win && !practice && !helperRun) lines.push(`<small>再挑戰同一關會有「祝福 +${Math.min(5, sv.fails) * 10}%」幫你變強</small>`);
    if (noFailPay) lines.push('<small>（沒過關的安慰獎一天只領一次）</small>');
    if (practice) lines.push(`<small>Boss 挑戰 ${'★'.repeat(chalStar)}：獎勵 ×${P.CHALLENGE[chalStar - 1].rw}・傳說掉率 ${P.CHALLENGE_DROP_RARITY.clear[chalStar][3]}%${win ? '，已記錄星級' : ''}</small>`);
    if (!win && bossMain) lines.push('<b style="color:#f0a020">Boss 一天只能挑戰一次，明天帶著祝福再來！今天可以去無盡練功</b>');
    if (helperRun) lines.push('<small>（幫忙不扣今日戰鬥時間，也不影響自己的進度）</small>');
    if (P.preview && !demoBak) { if (win && !practice && !helperRun) lines.push(sv.cleared >= P.PREVIEW.to ? '<b style="color:#49c96d">🏁 假期搶先玩全部打完了！下學期正式冒險時，打贏這隻 Boss 會得到翅膀</b>' : P.mainStatus(sv).ok && sv.pv ? `<b style="color:#49c96d">今天的主線還有 ${P.previewPlan(sv).total - P.previewPlan(sv).done} 關，繼續加油！</b>` : '<b style="color:#49c96d">今天的主線完成了！剩下的時間可以玩小遊戲或無盡練功</b>'); }
    else if (win && !practice && !helperRun && !TEST) { const k = P.behind(sv); lines.push(k > 0 ? `<b style="color:#f0729f">還落後 ${k} 關，有時間可以繼續追進度！</b>` : sv.cleared < P.STAGES ? '<b style="color:#49c96d">今天的進度完成了！剩下的時間可以無盡練功</b>' : ''); }
    if (!TEST && !helperRun && P.battleLeft(sv) <= 0) lines.push(`<b style="color:#f0729f">今天的戰鬥時間用完了，回營地整理裝備吧（營地還有 ${Math.ceil(P.campLeft(sv) / 60)} 分鐘）</b>`);
    if (winter) { const rate = lines.filter(l => l.includes('rate-box')); lines.splice(0, lines.length, statRow || `<div class="rs-stats">用時 ${mm}・擊倒 ${kills} 隻</div>`, ...rate); winterDone(win, lines); }
    else if (demoBak) lines.push('<small>（家長試玩：不會存檔、不影響孩子的進度）</small>');
    { const ci = lines.findIndex(l => l.includes('r-chest-sec')), ri = lines.findIndex(l => l.includes('rw-row')); if (ci > ri + 1) lines.splice(ri + 1, 0, lines.splice(ci, 1)[0]); }   // 寶箱緊接在獎勵下面
    $('rbody').innerHTML = resLines(lines);
    $('again').textContent = winter ? '回選單' : demoBak ? '回家長專區' : (!helperRun && (gotPetUnlock || (sv && sv.petPickPending && !sv.petPicked))) ? '🐾 選擇寵物夥伴！' : '回營地';
    $('result').classList.remove('hidden');
    playResult(win, battleRating ? ({ 'S+': 3, S: 3, A: 2 }[battleRating.grade] || 1) : win ? 1 : 0);
  });
}
function endDailySpecial(win, timeout) {
  const spRes = BETA ? SP.getResultSummary(win) : null;
  const secs = Math.round(spRes && spRes.elapsedSec > 0 ? spRes.elapsedSec : stageTime - timeLeft);
  const mm = `${Math.floor(secs / 60)} 分 ${secs % 60} 秒`;
  if (BETA) SP.cleanup();
  if (win) {
    for (const pl of players) pl.a.play(pl.c.anim.win, { loop: true });
    if (player) player.pos.set(0, 0, 0);   // 站回場地中央，結算鏡頭才不會被場邊的樹擋住
    enemies.forEach(e => { if (e.root) e.root.visible = false; if (e.bar) e.bar.style.visibility = 'hidden'; });   // 剩下的怪不擋在主角前面（下一場開始時照常清除）
    if (BETA && player && sv && sv.pass && sv.pass.eq && sv.pass.eq.winPose) playWinPoseFx(player, sv.pass.eq.winPose);
    banner('🌟 特殊關卡過關！', 2);
  }
  const lvBefore = sv.level;
  const res = P.settleDailySpecial(sv, {
    win,
    stars: spRes ? spRes.stars : (win ? 1 : 0),
    bonusStarCoins: spRes ? (spRes.bonusStarCoins || 0) : 0,
  });
  const ups = P.addExp(sv, res.exp);
  if (ups) fxLevelUp(win);
  if (!TEST && !P.save(sv)) banner('⚠️ 存檔失敗（儲存空間不足？）', 3);

  later(win ? 2.2 : 0.6, () => {
    state = 'result';
    $('hud').classList.add('hidden');
    $('rtitle').textContent = win ? '🌟 特殊關卡過關！' : timeout === 'day' ? '⏰ 今天時間到' : (timeout ? '⏰ 時間到' : '💫 挑戰結束');
    const starTxt = win && spRes ? `${'★'.repeat(spRes.stars)}${'☆'.repeat(3 - spRes.stars)}` : '☆☆☆';
    const spName = spRes ? spRes.name : '今日特殊關卡';
    const lines = [];
    lines.push(`<div class="sp-res-box"><div>${escHtml(spName)}${winter ? '' : '・每日特殊關卡'}</div><div class="sp-res-stars">${starTxt}</div><div>${escHtml((spRes && spRes.note) || (win ? `用時 ${mm}` : `撐了 ${mm}`))}</div></div>`);
    if (res.practice) {
      lines.push('<div class="sp-practice-banner">🔁 練習重打模式：今日獎勵已領取，本次不發放任何獎勵</div>');
      lines.push(`第 ${P.chapterOf(curStage)} 章強度・用時 ${mm}・擊倒 ${kills} 隻`);
      lines.push('✨ 星彩幣 +0　經驗 +0　遊戲幣 +0　強化石 ×0');
    } else {
      const bonusNote = res.bonusStarCoins
        ? (spRes && spRes.type === 'shadow'
          ? ` <small>（基本 ${res.baseStarCoins}＋Lv${spRes.shadowLv || 1} 等級加碼 +${res.bonusStarCoins}）</small>`
          : ` <small>（含${escHtml((spRes && spRes.bonusStarLabel) || '寶箱加碼')} +${res.bonusStarCoins}）</small>`)
        : '';
      lines.push(`<div class="sp-starcoin-gain">✨ 星彩幣 <b>+${res.starCoins}</b>${bonusNote}　<small>目前持有 ✨${fmtNum(sv.starCoins || 0)}</small></div>`);
      lines.push(`第 ${P.chapterOf(curStage)} 章強度・用時 ${mm}・擊倒 ${kills} 隻`);
      lines.push(`經驗 +${res.exp}　遊戲幣 +${res.coins}　強化石 ×${res.stones}`);
      if (res.stonesCapped) lines.push(`<small>（今日特殊關與無盡共用強化石上限已達 ${P.DAILY_EXTRA_STONE_CAP} 顆）</small>`);
      if (res.expCapped || res.coinsCapped) lines.push('<small>（經驗／遊戲幣與無盡練功共用每日上限池）</small>');
      lines.push('<small>今日獎勵已發放（不掉落裝備）；當天剩餘戰鬥時間可「練習重打」（無獎勵）或刷無盡練功</small>');
    }
    if (ups) lines.push(`<b style="color:#f0729f">升級！Lv.${lvBefore} → Lv.${sv.level}（能力點 +${ups * P.STAT_PER_LV}）</b>`);
    if (!TEST && P.battleLeft(sv) <= 0) lines.push(`<b style="color:#f0729f">今天的戰鬥時間用完了，回營地整理裝備吧（營地還有 ${Math.ceil(P.campLeft(sv) / 60)} 分鐘）</b>`);
    if (winter) { lines.splice(1); winterDone(win, lines); }
    else if (demoBak) lines.push('<small>（家長試玩：不會存檔、不影響孩子的進度）</small>');
    $('rbody').innerHTML = resLines(lines);
    $('again').textContent = winter ? '回選單' : demoBak ? '回家長專區' : '回營地';
    $('result').classList.remove('hidden');
    playResult(win, spRes ? spRes.stars : win ? 1 : 0);
  });
}
function endEndless(win, timeout) {
  if (win) {
    for (const pl of players) pl.a.play(pl.c.anim.win, { loop: true });
    if (BETA && player && sv && sv.pass && sv.pass.eq && sv.pass.eq.winPose) playWinPoseFx(player, sv.pass.eq.winPose);
    banner('練功結束！', 2);
  }
  if (!TEST && !P.save(sv)) banner('⚠️ 存檔失敗（儲存空間不足？）', 3);
  const g = endlessGot;
  later(win ? 2.2 : 0.6, () => {
    state = 'result';
    $('hud').classList.add('hidden');
    lastResultDrops = [];
    const fmt = (it, label = '里程碑裝備') => {
      const idx = lastResultDrops.length;
      lastResultDrops.push({ item: it, label });
      return `<button type="button" class="item item-tap ${P.RARITY_CLS[it.rarity]}" data-drop-idx="${idx}">${P.RARITY_NAME[it.rarity]}・${P.itemName(it, sv.cls)} <em class="item-q">🔍</em></button>`;
    };
    $('again').textContent = '回營地';
    $('rtitle').textContent = win ? '♾️ 練功結束' : timeout === 'day' ? '⏰ 今天時間到' : '💫 倒下了';
    const lines = [`無盡練功・打完 <b>${g.waves}</b> 波・擊倒 ${kills} 隻　（最高紀錄 ${sv.bestWave || 0} 波）`,
      `經驗 +${g.exp}　遊戲幣 +${g.coins}` + (g.exp === 0 && g.waves ? '　<small>（今天練功的經驗、金幣已經拿滿了，里程碑還是有）</small>' : '')];
    if (g.ups) lines.push(`<b style="color:#f0729f">升級！Lv.${g.lv} → Lv.${sv.level}（能力點 +${g.ups * P.STAT_PER_LV}）</b>`);
    if (g.ms.length) {
      lines.push(`<div class="drop-sec">里程碑獎勵：<div class="drop-list">${g.ms.map(m => `<span>第 ${m.n} 波</span> ${m.items.map(it => fmt(it, `無盡第 ${m.n} 波里程碑`)).join(' ')}${m.stones ? ` 💎×${m.stones}` : ''}`).join('')}</div><div class="drop-tap-hint">👆 點裝備可查看詳細數值與說明</div></div>`);
      if (BETA && g.ms.some(m => m.stonesCapped)) lines.push(`<small>（今日特殊關與無盡共用強化石上限已達 ${P.DAILY_EXTRA_STONE_CAP} 顆）</small>`);
    }
    const next = [10, 15, 20, 25].find(n => n > g.waves && !(sv.endless && sv.endless.day === sv.day && sv.endless.ms.includes(n)));
    if (next) lines.push(`<small>下一個里程碑：第 ${next} 波</small>`);
    lines.push(win || timeout === 'day' ? '<small>獎勵已經存好了</small>' : '<small>倒下也沒關係，打完的波數獎勵都拿到了，可以再挑戰！</small>');
    if (!TEST && P.battleLeft(sv) <= 0) lines.push(`<b style="color:#f0729f">今天的戰鬥時間用完了，回營地整理裝備吧（營地還有 ${Math.ceil(P.campLeft(sv) / 60)} 分鐘）</b>`);
    $('rbody').innerHTML = resLines(lines);
    $('result').classList.remove('hidden');
    playResult(win, 0);
  });
}
const TEST = new URLSearchParams(location.search).has('test');
const CAMP2 = !new URLSearchParams(location.search).has('oldcamp');
const COOP_FORCE = new URLSearchParams(location.search).get('coop') === '1';
const COOP_BOT = new URLSearchParams(location.search).get('coopbot') === '1';
const STUDY_BYPASS = TEST || COOP_FORCE || COOP_BOT;
function studyMainLocked() {
  if (P.preview && !(P.previewCfg() || {}).study) return false;   // 假期搶先玩：家長沒勾「先完成學習」就直接玩
  return !STUDY_BYPASS && !demoBak && Study.isLocked();
}
// 假期搶先玩剛開始或已到期：重新載入，換成對應的存檔
let pvReloading = false;
function pvStale() {
  if (pvReloading) return true;
  if (TEST || demoBak || sbxBak || P.previewLive() === P.preview) return false;
  pvReloading = true; if (sv) P.save(sv); location.reload(); return true;
}
const pvNeedPick = () => !TEST && !demoBak && !sbxBak && P.previewNeedsPick(sv);

// ================= 營地（新版預設啟用；網址加 ?oldcamp 可切回舊版） =================
let campTab = 'char', campSpin = 0;
let camp2Tab = 'gear', camp2PanelOpen = false, camp2ShopOpen = false, camp2InspectId = null, camp2ShopTab = 'all';
let camp2PassOpen = false, camp2PassTab = 'track';
let campHomeEdit = false, campHomeSlot = null, campBossShelfOpen = false;
let camp2ShopDetail = null; // { kind: 'wing'|'pet'|'gear'|'sup', id: string|number, prevRot: number, backView: boolean } | null
let camp2SkillTargetSlot = 0; // 0 或 1：點攻擊招式卡時優先放進哪一欄
let dyePreview = null; // { type: 'hair'|'wing'|'wingKind'|'pet', id: string, prevRot: number, backView: boolean } | null
let c2BagPage = 0;
const SLOT_ICONS = GEAR_ICO;
const UI_ICO = {
  coin: '<svg class="ui-svg coin" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.6" fill="#f7b72b" stroke="#fff3b0" stroke-width="1.5"/><circle cx="10" cy="10" r="6" fill="#ffd95a" stroke="#d9890a" stroke-width="1"/><path d="M10 5.5l1.3 2.9 3.1.4-2.3 2.1.6 3.1L10 12.4 7.3 14l.6-3.1-2.3-2.1 3.1-.4z" fill="#fff7cc"/></svg>',
  gem:  '<svg class="ui-svg gem" viewBox="0 0 20 20" aria-hidden="true"><polygon points="10,1.6 17.5,7.2 10,18.4 2.5,7.2" fill="#46baff" stroke="#d8f6ff" stroke-width="1.3"/><polygon points="10,1.6 13.8,7.2 10,18.4 6.2,7.2" fill="#9ee6ff" opacity=".82"/><polygon points="2.5,7.2 17.5,7.2 10,10.2" fill="#ffffff" opacity=".45"/></svg>',
  pot:  '<svg class="ui-svg pot" viewBox="0 0 20 20" aria-hidden="true"><rect x="7.5" y="1.8" width="5" height="2.6" rx="1" fill="#e8b878" stroke="#fff2d6" stroke-width=".9"/><path d="M8 4.4h4v2.1l3.7 4.4a4.6 4.6 0 0 1-3.5 7.5H7.8a4.6 4.6 0 0 1-3.5-7.5L8 6.5z" fill="#ff5b84" stroke="#ffd8e4" stroke-width="1.3"/><path d="M6.4 11.4h7.2a3.3 3.3 0 0 1-2.5 5.4H8.9a3.3 3.3 0 0 1-2.5-5.4z" fill="#ff96b2" opacity=".75"/><circle cx="8" cy="12.5" r="1.2" fill="#fff" opacity=".85"/></svg>',
  star: '<span class="ui-star-ico" aria-hidden="true">✨</span>',
};
const C2_DOCK_SVG = {
  gear: `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="dg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f2f6ff"/><stop offset="55%" stop-color="#9fb4d8"/><stop offset="100%" stop-color="#60729e"/></linearGradient><linearGradient id="dg2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff4b8"/><stop offset="55%" stop-color="#f4ba48"/><stop offset="100%" stop-color="#b8721a"/></linearGradient></defs><path d="M32 7 L51 14 V31 C51 44 42 52 32 57 C22 52 13 44 13 31 V14 Z" fill="url(#dg1)" stroke="url(#dg2)" stroke-width="3.6" stroke-linejoin="round"/><path d="M32 13 L45 18 V30 C45 40 39 46 32 50 C25 46 19 40 19 30 V18 Z" fill="#6f87b8" opacity=".45"/><path d="M47 13 L21 43 L25 47 L51 17 Z" fill="#f7fbff" stroke="#536894" stroke-width="2"/><path d="M17 41 L27 51" stroke="url(#dg2)" stroke-width="4.5" stroke-linecap="round"/><path d="M14 52 L21 45" stroke="#a66424" stroke-width="4.5" stroke-linecap="round"/><circle cx="13" cy="53" r="3" fill="#ffe68c"/><path d="M11 16l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="#fff2a6"/></svg>`,
  skill: `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="ds1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff7d6"/><stop offset="100%" stop-color="#e3be84"/></linearGradient><linearGradient id="ds2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff078"/><stop offset="100%" stop-color="#ff9924"/></linearGradient></defs><rect x="15" y="10" width="34" height="44" rx="7" fill="url(#ds1)" stroke="#a86d32" stroke-width="3"/><ellipse cx="32" cy="12" rx="19" ry="5" fill="#f3d49c" stroke="#a86d32" stroke-width="2.5"/><ellipse cx="32" cy="52" rx="19" ry="5" fill="#dfb374" stroke="#a86d32" stroke-width="2.5"/><path d="M35 19 L23 35 H32 L28 46 L42 30 H33 Z" fill="url(#ds2)" stroke="#b55d10" stroke-width="1.8" stroke-linejoin="round"/><path d="M53 16l1.8 3.5 3.5 1.8-3.5 1.8-1.8 3.5-1.8-3.5-3.5-1.8 3.5-1.8z" fill="#fff4a8"/></svg>`,
  stat: `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="dt1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#d29dff"/><stop offset="100%" stop-color="#7c50d6"/></linearGradient><linearGradient id="dt2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffb8d4"/><stop offset="100%" stop-color="#f26b9a"/></linearGradient><linearGradient id="dt3" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#9cf2ff"/><stop offset="100%" stop-color="#3ea6f7"/></linearGradient></defs><rect x="11" y="34" width="11" height="19" rx="4" fill="url(#dt1)" stroke="#fff4c4" stroke-width="2.2"/><rect x="26.5" y="24" width="11" height="29" rx="4" fill="url(#dt2)" stroke="#fff4c4" stroke-width="2.2"/><rect x="42" y="13" width="11" height="40" rx="4" fill="url(#dt3)" stroke="#fff4c4" stroke-width="2.2"/><rect x="7" y="51" width="50" height="6" rx="3" fill="#ffe082" stroke="#9e621c" stroke-width="2"/><path d="M16 14l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="#fff4a8"/></svg>`,
  achv: `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="da1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff4ad"/><stop offset="48%" stop-color="#f5b832"/><stop offset="100%" stop-color="#ba6e12"/></linearGradient></defs><path d="M18 14 H10 C10 26 14 32 21 33" fill="none" stroke="#f5be42" stroke-width="4.2" stroke-linecap="round"/><path d="M46 14 H54 C54 26 50 32 43 33" fill="none" stroke="#f5be42" stroke-width="4.2" stroke-linecap="round"/><path d="M18 10 H46 V24 C46 34 40 41 32 42 C24 41 18 34 18 24 Z" fill="url(#da1)" stroke="#9a550c" stroke-width="2.5"/><rect x="28" y="41" width="8" height="9" fill="url(#da1)" stroke="#9a550c" stroke-width="2"/><rect x="20" y="49" width="24" height="7" rx="3.5" fill="url(#da1)" stroke="#9a550c" stroke-width="2.4"/><path d="M32 17l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" fill="#fff9d6"/></svg>`,
  shop: `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="dh1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#9e74df"/><stop offset="100%" stop-color="#5d3b9e"/></linearGradient></defs><rect x="12" y="25" width="40" height="30" rx="6" fill="url(#dh1)" stroke="#f6cf70" stroke-width="3"/><path d="M9 26 L15 11 H49 L55 26 Z" fill="#ff74a4" stroke="#f6cf70" stroke-width="2.6" stroke-linejoin="round"/><path d="M21 11 L19 26 H28 L28 11 Z M36 11 L36 26 H45 L43 11 Z" fill="#fff5f9"/><rect x="26" y="34" width="12" height="11" rx="3" fill="#ffe17c" stroke="#9e6014" stroke-width="2"/><circle cx="32" cy="39.5" r="2.2" fill="#8d4e10"/><path d="M12 37 H26 M38 37 H52" stroke="#f6cf70" stroke-width="2.6"/></svg>`,
  pass: `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="dp1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff4b0"/><stop offset="52%" stop-color="#f2b83a"/><stop offset="100%" stop-color="#c47218"/></linearGradient><linearGradient id="dp2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#8f68e6"/><stop offset="100%" stop-color="#4e3096"/></linearGradient></defs><rect x="9" y="15" width="46" height="34" rx="8" fill="url(#dp2)" stroke="url(#dp1)" stroke-width="3.2"/><path d="M32 20l3.2 6.8 7.4 1-5.4 5.2 1.3 7.4-6.5-3.5-6.5 3.5 1.3-7.4-5.4-5.2 7.4-1z" fill="url(#dp1)" stroke="#fff9d6" stroke-width="1.2"/><circle cx="15" cy="22" r="2" fill="#fff4a8"/><circle cx="49" cy="42" r="2" fill="#fff4a8"/></svg>`,
  home: `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="dm1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#a87cf0"/><stop offset="100%" stop-color="#603ca8"/></linearGradient></defs><ellipse cx="32" cy="49" rx="22" ry="7" fill="#6ac468" stroke="#f5ce72" stroke-width="2.4"/><path d="M15 34 L32 13 L49 34 Z" fill="url(#dm1)" stroke="#ffe28c" stroke-width="2.8" stroke-linejoin="round"/><path d="M20 34 H44 V48 H20 Z" fill="#f7e6c4" stroke="#b07c44" stroke-width="2.2"/><path d="M27 48 V38 C27 35 37 35 37 38 V48 Z" fill="#ffdf78" stroke="#9e6024" stroke-width="2"/><path d="M32 9l1.8 3.6 3.8.6-2.8 2.6.7 3.8-3.5-1.9-3.5 1.9.7-3.8-2.8-2.6 3.8-.6z" fill="#fff3a8"/></svg>`,
  study: `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="du1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fffdf4"/><stop offset="100%" stop-color="#f0dfbe"/></linearGradient></defs><path d="M8 22 C16 18 26 20 32 25 C38 20 48 18 56 22 V50 C48 46 38 48 32 53 C26 48 16 46 8 50 Z" fill="#8b62cc" stroke="#f5ce72" stroke-width="2.8" stroke-linejoin="round"/><path d="M11 19 C18 16 26 18 32 23 C38 18 46 16 53 19 V45 C46 42 38 44 32 48 C26 44 18 42 11 45 Z" fill="url(#du1)" stroke="#c79e54" stroke-width="2"/><path d="M32 23 V48" stroke="#c79e54" stroke-width="2"/><path d="M16 28 H27 M16 34 H26 M37 28 H48 M38 34 H48" stroke="#b697d6" stroke-width="2.2" stroke-linecap="round"/><path d="M32 6l2.4 5 5 2.4-5 2.4-2.4 5-2.4-5-5-2.4 5-2.4z" fill="#fff19a"/></svg>`,
};
function c2WingArtSvg(wk) {
  const c = wk.color || '#a878ff';
  const pal = {
    star:   ['#3a257d', '#8660ff', '#e7c8ff', '#ffe285'],
    dragon: ['#8c1c14', '#ff5b2e', '#ffcf6b', '#ffe285'],
    tech:   ['#104c8a', '#35d2ff', '#d6fbff', '#ffe285'],
    bat:    ['#2a1852', '#7a45d6', '#e0b8ff', '#f5c76b'],
    angel:  ['#d69b3a', '#fff0b2', '#ffffff', '#ffe588'],
    ice:    ['#206ec4', '#74d6ff', '#ebfbff', '#ffe588'],
  }[wk.id] || ['#4c2f96', c, '#f2e8ff', '#ffe285'];
  const uid = `wg_${wk.id}`;
  return `<svg class="c2-wing-svg" viewBox="0 0 160 110" aria-hidden="true"><defs><linearGradient id="${uid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${pal[0]}"/><stop offset="55%" stop-color="${pal[1]}"/><stop offset="100%" stop-color="${pal[2]}"/></linearGradient></defs><g stroke="${pal[3]}" stroke-width="2.4" stroke-linejoin="round"><path d="M74 62 C56 34 32 16 10 14 C16 32 20 46 28 56 C18 58 14 66 20 74 C32 72 44 74 42 92 C58 84 68 74 74 68 Z" fill="url(#${uid})"/><path d="M86 62 C104 34 128 16 150 14 C144 32 140 46 132 56 C142 58 146 66 140 74 C128 72 116 74 118 92 C102 84 92 74 86 68 Z" fill="url(#${uid})"/></g><g stroke="#fff8d6" stroke-width="1.2" opacity=".78" fill="none"><path d="M70 58 C52 40 34 28 20 24 M64 66 C48 62 34 62 24 67 M90 58 C108 40 126 28 140 24 M96 66 C112 62 126 62 136 67"/></g><g fill="#fff8c4"><circle cx="34" cy="36" r="2.2"/><circle cx="52" cy="48" r="1.8"/><circle cx="126" cy="36" r="2.2"/><circle cx="108" cy="48" r="1.8"/><path d="M80 20l2 4.5 4.5 2-4.5 2-2 4.5-2-4.5-4.5-2 4.5-2z"/></g></svg>`;
}
function c2HeroAvatarSvg(cls, hairId) {
  const hc = P.HAIR_COLORS[hairId] || P.HAIR_COLORS[P.defaultHairColor(cls)];
  const armor = cls === 'knight' ? '#f2ba46' : '#8b63e8';
  const armorHi = cls === 'knight' ? '#fff0a8' : '#d6b8ff';
  return `<svg class="c2-av-svg" viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="avbg" cx="50%" cy="38%" r="60%"><stop offset="0%" stop-color="#8b6cd4"/><stop offset="100%" stop-color="#3c286e"/></radialGradient></defs><circle cx="32" cy="32" r="31" fill="url(#avbg)"/><path d="M14 58 C16 44 23 40 32 40 C41 40 48 44 50 58 Z" fill="${armor}" stroke="${armorHi}" stroke-width="2"/><path d="M13 30 C13 15 22 9 32 9 C42 9 51 15 51 30 C49 23 45 20 32 20 C19 20 15 23 13 30 Z" fill="${hc.pal[1]}" stroke="${hc.pal[0]}" stroke-width="1.6"/><ellipse cx="32" cy="31" rx="14.5" ry="13.5" fill="#ffe6d4"/><path d="M16 27 C19 16 26 12 33 13 C41 13 47 18 48 27 C44 22 39 20 35 23 C31 19 25 19 20 24 Z" fill="${hc.pal[1]}"/><path d="M21 15 C27 11 35 11 41 15 L37 19 H25 Z" fill="#ffd966" stroke="#b57614" stroke-width="1.4"/><circle cx="26.5" cy="31.5" r="2.7" fill="#3a2334"/><circle cx="37.5" cy="31.5" r="2.7" fill="#3a2334"/><circle cx="25.6" cy="30.4" r="1" fill="#fff"/><circle cx="36.6" cy="30.4" r="1" fill="#fff"/><ellipse cx="22.5" cy="35.5" rx="2.4" ry="1.3" fill="#ff9eb5" opacity=".6"/><ellipse cx="41.5" cy="35.5" rx="2.4" ry="1.3" fill="#ff9eb5" opacity=".6"/><path d="M29 37.5 Q32 40 35 37.5" fill="none" stroke="#9e5a4a" stroke-width="1.8" stroke-linecap="round"/></svg>`;
}
function fmtNum(n) { return Number(n || 0).toLocaleString('en-US'); }
function activeCampPreview() {
  if (dyePreview) return dyePreview;
  if (camp2ShopOpen && camp2ShopDetail && (camp2ShopDetail.kind === 'wing' || camp2ShopDetail.kind === 'pet')) {
    return { type: camp2ShopDetail.kind === 'wing' ? 'wingKind' : 'pet', id: camp2ShopDetail.id, backView: camp2ShopDetail.backView, inDetail: true };
  }
  return null;
}
const plusTierCls = (p) => p >= 9 ? 'p-gold' : p >= 5 ? 'p-mid' : '';
async function openCamp() {
  if (pvStale()) return;
  if (pvNeedPick()) { showTitle(); return; }
  if (!(await ensureModels([CLASSES[sv.cls].model], '下載角色中…'))) return;
  await ensureHeroGender(sv.cls, sv.gender);
  openCampNow();
}
function openCampNow() {
  AU.music('camp', sv ? P.chapterOf(Math.max(1, sv.stage || 1)) - 1 : 0);
  if (!TEST && sv && sv.petPickPending && !sv.petPicked) { openPetPickNow(); return; }
  cleanup(); player = null;
  if (coopMod && coopMod.getState().code && $('coop-modal').classList.contains('hidden')) {
    coopMod.leave().catch(() => {});
  }
  if (!TEST) { P.rollDay(sv); P.syncAchievements(sv); P.save(sv); }
  else { P.syncAchievements(sv); }
  $('title').classList.add('hidden'); $('result').classList.add('hidden'); $('hud').classList.add('hidden'); $('pet-pick').classList.add('hidden'); closeConfirmModal(false); closeGearTip(); closeSkillTip();
  camp2PanelOpen = false; camp2ShopOpen = false; camp2ShopDetail = null; camp2InspectId = null; camp2ShopTab = 'all'; dyePreview = null;
  camp2PassOpen = false; campHomeEdit = false; campHomeSlot = null; campBossShelfOpen = false;
  $('c2-map-modal').classList.add('hidden'); closeGoMap();
  $('camp').classList.remove('dye-previewing', 'detail-3d-open', 'panel-open', 'pass-open', 'home-editing');
  $('camp').classList.toggle('beta-on', BETA); $('camp').classList.toggle('pv-on', P.preview);
  $('c2-pass-btn')?.classList.toggle('hidden', !BETA);
  $('c2-home-btn')?.classList.toggle('hidden', !BETA);
  $('c2-walk-btn')?.classList.toggle('hidden', !BETA);
  $('c2-pass-modal')?.classList.add('hidden');
  $('c2-home-ui')?.classList.add('hidden');
  $('c2-boss-shelf-modal')?.classList.add('hidden');
  $('daily-sp-modal')?.classList.add('hidden');
  $('c2-shop-modal').classList.remove('previewing', 'detail-mode', 'detail-3d');
  $('camp').classList.toggle('camp2', CAMP2);
  $('camp2-ui').classList.toggle('hidden', !CAMP2);
  const hint = $('c2-rot-hint'); if (hint) hint.classList.remove('fade');
  if (BETA && sv) { P.ensurePass(sv); P.ensureHome(sv); P.ensureDailySpecial(sv); P.ensureOwnedColors(sv); }
  state = 'camp'; setWorld(sv.stage, P.isBossStage(sv.stage)); refreshCampPlayer(false); $('camp').classList.remove('hidden'); renderCamp();
  syncStudyReview(); updateSlotBtn();
  const fromMain = justFinishedMain;
  justFinishedMain = false;
  if (P.hasWingPending(sv)) openWingCmpModal();
  else {
    $('wing-cmp-modal').classList.add('hidden');
    if (P.preview && !demoBak && !sbxBak && sv.pv && sv.pv.plan !== sv.day) openPvPlan();
    else if (BETA && sv && !demoBak) maybeAutoDailySpecialPopup(fromMain);
  }
}
// 假期搶先玩：每天第一次進營地說明今天可以玩什麼，之後按「今日任務」可再看
let pvPlanOpen = false;
function openPvPlan() {
  const d = P.previewPlan(sv), ms = P.mainStatus(sv), ds = P.ensureDailySpecial(sv), m = P.SPECIAL_META[P.dailySpecialType(sv) || P.previewSpecial(sv)];
  const boss = [P.PREVIEW.boss, 40, 48].find(b => b >= d.from && b <= d.to);
  const range = d.from === d.to ? `第 ${d.from} 關` : `第 ${d.from}～${d.to} 關`;
  const row = (ic, name, txt, st, ok) => `<div class="pvp-row${ok ? ' done' : ''}"><i>${ic}</i><div><b>${name}</b><small>${txt}</small></div><em>${st}</em></div>`;
  $('pvp-title').textContent = `第 ${d.n} 天可以玩什麼`; $('pvp-badge').textContent = `🎮 假期搶先玩，開放到 ${((P.previewCfg() || {}).to || '').slice(5).replace('-', '/')}`;
  $('pvp-rows').innerHTML = (d.total
      ? row('⚔️', `主線 ${d.total} 關`, `${range}${boss ? `，第 ${boss} 關是 👑 Boss（一天只能挑戰一次）` : ''}`, `${d.done} / ${d.total}`, d.done >= d.total)
      : row('⚔️', '主線', '第 2 章已經全部打完了', '完成', true))
    + (d.total || P.dailySpecialType(sv) ? row(m.icon, `小遊戲 1 種：${escHtml(m.name)}`, `${boss && d.from === boss ? '挑戰完 Boss' : '打完今天第一關主線'}就開放；第一次有獎勵，之後可以練習`, ds.settled ? '已領獎' : P.dailySpecialType(sv) ? '可以玩' : '未開放', ds.settled) : '')
    + row('♾️', '無盡練功', '今天的主線打完就開放，不限次數', !ms.ok && ms.why !== 'date' ? '可以玩' : '未開放', false);
  $('pvp-time').innerHTML = `⏱️ 以上三種合計 <b>${P.battleBase() / 60} 分鐘</b>（剩 ${mmss(P.battleLeft(sv))}）<br>🛒 營地 <b>${P.DAY.camp / 60} 分鐘</b>（剩 ${mmss(P.campLeft(sv))}）`;
  pvPlanOpen = true; $('pv-plan').classList.remove('hidden');
}
$('pvp-ok').addEventListener('click', () => {
  pvPlanOpen = false; $('pv-plan').classList.add('hidden');
  if (sv && sv.pv) { sv.pv.plan = sv.day; P.save(sv); }
});
$('daily').addEventListener('click', (ev) => { if (P.preview && sv && sv.pv && !demoBak && !sbxBak && ev.target.closest('#pv-plan-btn')) openPvPlan(); });
function refreshCampPlayer(keepRot = false, rotOverride = null) {
  if (!sv || !CLASSES[sv.cls] || !assets[CLASSES[sv.cls].model]) return;
  const prevRot = typeof rotOverride === 'number'
    ? rotOverride
    : (keepRot && player ? player.a.root.rotation.y : (CAMP2 ? 0.36 : 0.5));
  disposePet(petObj); petObj = null;
  disposePet(peerPetObj); peerPetObj = null;
  disposePlayer(player);
  player = newPlayer(sv.cls); player.pos.set(0, 0, 0); player.a.root.rotation.y = prevRot; player.a.play(player.c.anim.idle);
  if (BETA && HW && HW.isActive()) {
    player.a.setWeaponsVisible(false);
    player.a.play(player.a.clips && player.a.clips.Unarmed_Idle ? 'Unarmed_Idle' : player.c.anim.idle);
  }
  const pv = state === 'camp' ? activeCampPreview() : null;
  spawnPet(pv && pv.type === 'pet' ? pv.id : (sv && sv.activePet));
}
function clearDyePreview(restorePlayer = true) {
  if (!dyePreview) return false;
  const prevRot = dyePreview.prevRot;
  dyePreview = null;
  $('camp').classList.remove('dye-previewing');
  $('c2-shop-modal').classList.remove('previewing');
  if (restorePlayer && state === 'camp' && player && sv) {
    refreshCampPlayer(false, prevRot);
  }
  return true;
}
function closeShopDetail(restorePlayer = true) {
  if (!camp2ShopDetail) return false;
  const prevRot = camp2ShopDetail.prevRot;
  const was3d = camp2ShopDetail.kind === 'wing' || camp2ShopDetail.kind === 'pet';
  camp2ShopDetail = null;
  $('camp').classList.remove('detail-3d-open');
  $('c2-shop-modal').classList.remove('detail-mode', 'detail-3d');
  if (restorePlayer && was3d && state === 'camp' && player && sv) {
    refreshCampPlayer(false, prevRot);
  }
  return true;
}
function openShopDetail(kind, id) {
  if (!sv || state !== 'camp') return false;
  if (kind === 'wing' && !P.WING_KINDS[id]) return false;
  if (kind === 'pet' && !P.PETS[id]) return false;
  clearDyePreview(false);
  const prevRot = camp2ShopDetail ? camp2ShopDetail.prevRot : (player ? player.a.root.rotation.y : (CAMP2 ? 0.36 : 0.5));
  const backView = kind === 'wing';
  camp2ShopDetail = { kind, id, prevRot, backView };
  camp2ShopOpen = true;
  camp2PanelOpen = false;
  if (kind === 'wing' || kind === 'pet') {
    refreshCampPlayer(false, backView ? (Math.PI - 0.35) : 0.22);
  }
  renderCamp2();
  return true;
}
function startDyePreview(type, id) {
  if (!sv || state !== 'camp') return false;
  if (type === 'hair' && !P.HAIR_COLORS[id]) return false;
  if (type === 'wing') {
    if (!P.WING_COLORS[id]) return false;
    if (sv.equip && sv.equip.wing && !P.isWingDyeable(sv.equip.wing)) return false;
  }
  if (type === 'wingKind' && !P.WING_KINDS[id]) return false;
  if (type === 'pet' && !P.PETS[id]) return false;
  const isBackType = type === 'wing' || type === 'wingKind';
  const prevWasBack = dyePreview && (dyePreview.type === 'wing' || dyePreview.type === 'wingKind');
  const switchingView = !dyePreview || prevWasBack !== isBackType;
  const prevRot = dyePreview ? dyePreview.prevRot : (camp2ShopDetail ? camp2ShopDetail.prevRot : (player ? player.a.root.rotation.y : (CAMP2 ? 0.36 : 0.5)));
  const backView = switchingView ? isBackType : dyePreview.backView;
  const targetRot = switchingView
    ? (isBackType ? Math.PI - 0.35 : 0.36)
    : (player ? player.a.root.rotation.y : (backView ? Math.PI - 0.35 : 0.36));
  dyePreview = { type, id, prevRot, backView };
  camp2ShopOpen = true;
  camp2PanelOpen = false;
  refreshCampPlayer(true, targetRot);
  renderCamp2();
  return true;
}
function flipDyePreviewRot() {
  if (dyePreview && player) {
    dyePreview.backView = !dyePreview.backView;
    player.a.root.rotation.y = dyePreview.backView ? (Math.PI - 0.35) : 0.36;
    renderCamp2Shop();
    return;
  }
  if (camp2ShopDetail && player && (camp2ShopDetail.kind === 'wing' || camp2ShopDetail.kind === 'pet')) {
    camp2ShopDetail.backView = !camp2ShopDetail.backView;
    player.a.root.rotation.y = camp2ShopDetail.backView ? (Math.PI - 0.35) : 0.22;
    renderCamp2Shop();
  }
}
function toast(t, ms = 1400) { const el = $('toast'); el.innerHTML = t; el.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('show'), ms); }
function inheritHintText(oldIt, newIt) {
  const ip = P.inheritPlus(oldIt, newIt);
  if (!ip) return '';
  return newIt.set === oldIt.set
    ? `同章換裝強化完整保留（+${ip}）`
    : `${newIt.set > oldIt.set ? '換到新章' : '跨章'}裝備強化 -3（繼承 +${ip}）`;
}

// ================= 裝備說明卡（全遊戲通用：裝備欄／背包／商店／掉落結算） =================
let lastResultDrops = [];
let activeGearTip = null;
let activeSkillTip = null;

function gearNextPlusDeltas(it, cls) {
  if (!it || it.slot === 'wing' || (it.plus || 0) >= P.MAX_PLUS) return [];
  const cur = P.itemStats(it, cls);
  const nxt = P.itemStats({ ...it, plus: (it.plus || 0) + 1 }, cls);
  const out = [];
  for (const k of Object.keys(nxt)) {
    const d = +((nxt[k] || 0) - (cur[k] || 0)).toFixed(1);
    if (d > 0) out.push({ k, label: P.statLabel[k] || k, delta: d, nextVal: nxt[k] });
  }
  return out;
}

function gearSpecialEffects(it, cls) {
  if (!it) return [];
  if (it.slot === 'wing') {
    const wInfo = P.wingKindInfo(it);
    const aw = !!it.awakened;
    const out = [
      aw
        ? '🌟 覺醒翅膀：已解鎖 3 條高階強化詞條與華麗覺醒外觀！'
        : `🪽 覺醒潛力：通關第 ${P.WING_AWAKEN_STAGE} 關自動覺醒，詞條變 3 條且數值提升！`,
      `✨ 款式特性：${wInfo.desc}`,
    ];
    if (P.isWingDyeable(it)) out.push('🎨 可在商城造型沙龍自由替冰晶之翼換色喔！');
    return out;
  }
  const plus = it.plus || 0;
  const setName = P.SET_NAME[(it.set || 1) - 1] || '見習';
  const out = [
    `🎭 第 ${it.set} 章「${setName}」套裝外觀：換同章裝備強化完整保留，跨章換裝只減 3 級。`,
  ];
  if (plus >= 12) out.push('🌈 強化 +12 極致特效已啟動：武器光軌＋閃耀粒子＋全身星光光環！');
  else if (plus >= 9) out.push(`✨ 強化 +${plus} 光效啟動中（發光＋粒子＋武器光軌）；升到 +12 解鎖全身光環！`);
  else if (plus >= 7) out.push(`✨ 強化 +${plus} 發光啟動中！再升 ${9 - plus} 級到 +9 解鎖武器光軌與星塵粒子！`);
  else out.push(`🌟 強化特效：強化到 +7 會發光、+9 揮砍有星塵光軌、+12 解鎖全身光環！`);
  if (it.slot === 'off' && cls === 'mage') out.push('📘 魔法書專屬：同時增加攻擊與技能傷害%，放法術更痛！');
  else if (it.slot === 'acc') out.push('📿 飾品專屬：同時增加爆擊%與攻擊，更容易打出金色爆擊！');
  return out;
}

// 強化進度格：+10 以上要成功幾次才升級，亮起的是已成功的次數
function enhPips(it) {
  const n = P.enhanceNeed(it.plus, sv), k = P.enhanceStep(it, sv);
  return n > 1 ? `<span class="enh-pips">${Array.from({ length: n }, (_, i) => `<i class="${i < k ? 'on' : ''}">${ENH_STAR}</i>`).join('')}</span>` : '';
}
function buildGearTipHtml(it, opts = {}) {
  if (!it || !sv) return '';
  const cls = sv.cls;
  const src = opts.source || (it.slot === 'wing' ? 'wing' : 'equip');
  const isWing = it.slot === 'wing';
  const icMap = SLOT_ICONS[cls] || SLOT_ICONS.knight;

  if (isWing) {
    const wInfo = P.wingKindInfo(it);
    const aw = !!it.awakened;
    const wc = P.WING_COLORS[sv.wingColor] || P.WING_COLORS.ice;
    const badgeCol = P.isWingDyeable(it) ? wc.swatch : wInfo.color;
    const affRows = (it.affixes || []).map((a, idx) =>
      `<div class="gtip-stat-row"><span>${wInfo.mainAffix && idx === 0 ? '⭐ 主詞條' : '✨ 詞條'}</span><b>${escHtml(P.formatWingAffix(a))}</b></div>`
    ).join('');
    const effs = gearSpecialEffects(it, cls).map(t => `<li>${escHtml(t)}</li>`).join('');
    const wFree = sv.freeWingRerolls || 0, wCost = P.wingRerollCost(sv), canRoll = wFree > 0 || sv.coins >= wCost;
    const acts = src === 'wing'
      ? `<button class="btn gtip-btn alt" data-gtip-act="rerollWing" ${canRoll ? '' : 'disabled'}>🎲 洗詞條（${wFree > 0 ? `免費 ${wFree} 次` : `🪙${wCost}`}）</button><button class="btn ghost gtip-btn" data-gtip-close="1">關閉</button>`
      : `<button class="btn gtip-btn" data-gtip-close="1">👍 知道了</button>`;
    return `
      <div class="gtip-head wing ${aw ? 'awakened' : ''}">
        <div class="gtip-ic wing" style="--wc:${badgeCol}">${P.isWingDyeable(it) ? '🪽' : wInfo.icon}</div>
        <div class="gtip-htxt">
          <div class="gtip-badges">
            <span class="wing-tag ${aw ? 'awakened' : ''}">${aw ? '✨ 覺醒翅膀' : '🪽 翅膀'}</span>
            <span class="gtip-slot-tag">${P.SLOT_NAME.wing}</span>
            ${opts.dropLabel ? `<span class="gtip-src-tag">${escHtml(opts.dropLabel)}</span>` : ''}
          </div>
          <h3 class="gtip-name">${escHtml(it.name || wInfo.name)}</h3>
        </div>
      </div>
      <div class="gtip-sec">
        <div class="gtip-sec-hd">✨ 目前翅膀詞條（共 ${(it.affixes || []).length} 條）</div>
        <div class="gtip-stats">${affRows || '<div class="gtip-muted">無詞條</div>'}</div>
      </div>
      <div class="gtip-sec">
        <div class="gtip-sec-hd">🌟 特殊效果</div>
        <ul class="gtip-effs">${effs}</ul>
      </div>
      <div class="gtip-acts">${acts}</div>`;
  }

  const plus = it.plus || 0;
  const st = P.itemStats(it, cls);
  const old = src !== 'equip' ? sv.equip[it.slot] : null;
  const oldSt = old ? P.itemStats(old, cls) : {};
  const statKeys = [...new Set([...Object.keys(st), ...Object.keys(oldSt)])];
  const statRows = statKeys.map(k => {
    const v = st[k] || 0;
    let diffHtml = '';
    if (old) {
      const d = +(v - (oldSt[k] || 0)).toFixed(1);
      if (d > 0) diffHtml = `<em class="gtip-up">▲+${d}</em>`;
      else if (d < 0) diffHtml = `<em class="gtip-dn">▼${d}</em>`;
      else diffHtml = `<em class="gtip-eq">持平</em>`;
    }
    return `<div class="gtip-stat-row"><span>${escHtml(P.statLabel[k] || k)}</span><b>+${v}${diffHtml}</b></div>`;
  }).join('');

  const deltas = gearNextPlusDeltas(it, cls);
  let enhHtml = '';
  if (plus >= P.MAX_PLUS) {
    enhHtml = `<div class="gtip-enh-line max">✨ 目前強化 <b>+${plus} / +${P.MAX_PLUS}</b>（已達最高等級！）</div>`;
  } else {
    const c = P.enhanceCost(it), rate = Math.round(P.enhanceRate(plus) * 100);
    const deltaTxt = deltas.map(d => `${d.label} <b>+${d.delta}</b>`).join('、');
    enhHtml = `
      <div class="gtip-enh-line">目前強化：<b>+${plus}</b> / +${P.MAX_PLUS}　<span class="gtip-next-pill">下一級 (+${plus + 1})：${deltaTxt || '數值微幅提升'}</span></div>
      <div class="gtip-enh-sub">強化需要 💎${c.stones}・🪙${c.coins}・成功率 <b>${rate}%</b>（+1～+6 必成功，失敗不掉級）</div>${P.enhanceNeed(plus, sv) > 1 ? `<div class="gtip-enh-sub">成功 ${P.enhanceNeed(plus, sv)} 次亮滿星星就升級，失敗不扣星 ${enhPips(it)}</div>` : ''}`;
  }

  const inhTxt = old ? inheritHintText(old, it) : '';
  const effs = gearSpecialEffects(it, cls).map(t => `<li>${escHtml(t)}</li>`).join('');

  let acts = '';
  if (src === 'equip') {
    const c = P.enhanceCost(it);
    const canEnh = plus < P.MAX_PLUS && sv.stones >= c.stones && sv.coins >= c.coins;
    acts = (plus < P.MAX_PLUS
      ? `<button class="btn gtip-btn" data-gtip-act="enh" data-k="${it.slot}" ${canEnh ? '' : 'disabled'}>⬆️ 強化 +${plus + 1}（💎${c.stones} 🪙${c.coins}）</button>`
      : `<button class="btn gtip-btn" disabled>✨ 已滿級 +${P.MAX_PLUS}</button>`)
      + `<button class="btn ghost gtip-btn" data-gtip-close="1">關閉</button>`;
  } else if (src === 'bag') {
    const sp = P.sellPrice(it);
    acts = `<button class="btn gtip-btn" data-gtip-act="wear" data-k="${it.id}">✨ 換上裝備</button>`
      + `<button class="btn ghost gtip-btn" data-gtip-act="sell" data-k="${it.id}">${sp > 0 ? `賣出 🪙${sp}` : '丟掉（沒有金幣）'}</button>`
      + `<button class="btn ghost gtip-btn" data-gtip-close="1">關閉</button>`;
  } else if (src === 'shop' && opts.shopIdx != null) {
    const price = P.itemPrice(it), canBuy = sv.coins >= price;
    acts = `<button class="btn gtip-btn" data-gtip-act="buy" data-k="${opts.shopIdx}" ${canBuy ? '' : 'disabled'}>🛒 購買 🪙${fmtNum(price)}</button><button class="btn ghost gtip-btn" data-gtip-close="1">關閉</button>`;
  } else {
    acts = `<button class="btn gtip-btn" data-gtip-close="1">👍 知道了</button>`;
  }

  return `
    <div class="gtip-head r${it.rarity}">
      <div class="gtip-ic r${it.rarity}">${icMap[it.slot] || '⚔️'}${plus ? `<em class="c2-plus ${plusTierCls(plus)}">+${plus}</em>` : ''}</div>
      <div class="gtip-htxt">
        <div class="gtip-badges">
          <span class="c2-rar ${P.RARITY_CLS[it.rarity]}">${P.RARITY_NAME[it.rarity]}</span>
          <span class="gtip-slot-tag">${P.SLOT_NAME[it.slot]}</span>
          <span class="gtip-set-tag">第 ${it.set} 章・${P.SET_NAME[it.set - 1]}</span>
          ${opts.dropLabel ? `<span class="gtip-src-tag">${escHtml(opts.dropLabel)}</span>` : ''}
        </div>
        <h3 class="gtip-name">${escHtml(P.itemName(it, cls))}</h3>
      </div>
    </div>
    <div class="gtip-sec">
      <div class="gtip-sec-hd">⚔️ 主要數值${old ? ` <small>（對比身上：${escHtml(P.itemName(old, cls))}）</small>` : ''}</div>
      <div class="gtip-stats">${statRows}</div>
      ${inhTxt ? `<div class="gtip-inh">✨ ${escHtml(inhTxt)}</div>` : ''}
    </div>
    <div class="gtip-sec">
      <div class="gtip-sec-hd">⬆️ 強化等級與下一級成長</div>
      ${enhHtml}
    </div>
    <div class="gtip-sec">
      <div class="gtip-sec-hd">✨ 套裝與特殊效果</div>
      <ul class="gtip-effs">${effs}</ul>
    </div>
    <div class="gtip-acts">${acts}</div>`;
}

function openGearTip(it, opts = {}) {
  const modal = $('gear-tip-modal'), body = $('gear-tip-body');
  if (!modal || !body || !it || !sv) return false;
  activeGearTip = { item: it, opts };
  body.innerHTML = buildGearTipHtml(it, opts);
  modal.classList.remove('hidden');
  return true;
}
function closeGearTip() {
  activeGearTip = null;
  $('gear-tip-modal')?.classList.add('hidden');
}
function refreshGearTipIfOpen() {
  if (!activeGearTip || !sv) return;
  const { opts } = activeGearTip;
  if (opts.source === 'equip' && activeGearTip.item && sv.equip[activeGearTip.item.slot]) {
    openGearTip(sv.equip[activeGearTip.item.slot], opts);
  } else if (opts.source === 'wing' && sv.equip && sv.equip.wing) {
    openGearTip(sv.equip.wing, opts);
  } else {
    closeGearTip();
  }
}
const SKILL_META = {
  basic: { ic: SKILL_ICO.basic, col: '#4e9af5', role: '普攻' },
  spin:  { ic: SKILL_ICO.spin, col: '#359cf2', role: '範圍連轉' },
  bash:  { ic: SKILL_ICO.bash, col: '#ef8b24', role: '衝鋒暈眩' },
  crush: { ic: SKILL_ICO.crush, col: '#e64660', role: '必爆重斬' },
  flame: { ic: SKILL_ICO.flame, col: '#f25b32', role: '火焰裂痕' },
  roar:  { ic: SKILL_ICO.roar, col: '#28b468', role: '💚 輔助' },
  leap:  { ic: SKILL_ICO.leap, col: '#3b98f2', role: '💨 位移' },
  judge: { ic: SKILL_ICO.judge, col: '#e69b16', role: '⭐ 大招' },
  fire:  { ic: SKILL_ICO.fire, col: '#f25c30', role: '隕石爆發' },
  nova:  { ic: SKILL_ICO.nova, col: '#28a4f0', role: '冰凍控場' },
  chain: { ic: SKILL_ICO.chain, col: '#e09a12', role: '連鎖閃電' },
  vortex:{ ic: SKILL_ICO.vortex, col: '#9252f0', role: '星塵聚怪' },
  heal:  { ic: SKILL_ICO.heal, col: '#28b468', role: '💚 輔助' },
  blink: { ic: SKILL_ICO.blink, col: '#4a96f8', role: '💨 位移' },
  storm: { ic: SKILL_ICO.storm, col: '#e69b16', role: '⭐ 大招' },
};

// ================= 招數即時說明資料（全遊戲通用，所有數字從資料表即時讀取） =================
function buildSkillDetail(id) {
  if (!sv) return null;
  const cls = sv.cls;
  const st = P.calcStats(sv);
  const adv = sv.adv || '';
  const advT = P.advTier(sv);
  const paths = P.ADV[cls];

  const baseBasicAtk = st.atk * (1 + (st.dmgPct || 0) / 100) * BASIC_MUL;
  const skillAtkOf = (sid) => {
    let am = 1 + (st.dmgPct || 0) / 100;
    if (sid && (ADV_SK[adv] || []).includes(sid)) am *= ADV_SK_MUL[adv] || 1.25;
    return st.atk * am * (1 + (st.skill || 0) / 100) * SKILL_BOOST;
  };
  const cdInfoOf = (sid, lv) => {
    const d = SKILL_DEFS[sid];
    if (!d) return { base: 0, eff: 0, text: '無冷卻', short: '無冷卻' };
    const base = d.cd - ((sid === 'leap' || sid === 'blink') && lv >= 3 ? 2 : 0);
    const eff = +(base * (1 - (st.cdr || 0) / 100)).toFixed(1);
    const text = st.cdr > 0.05 && eff < base ? `${eff} 秒（原 ${base} 秒，已套用冷卻縮短）` : `${base} 秒`;
    return { base, eff, text, short: `${eff} 秒` };
  };

  // 普通攻擊（劍士三連斬 / 法師追蹤星光彈）
  if (id === 'basic') {
    const isK = cls === 'knight';
    const d1 = Math.round(baseBasicAtk * 1);
    const d2 = Math.round(baseBasicAtk * 1.1);
    const d3 = Math.round(baseBasicAtk * 1.35);
    const heal3 = Math.max(1, Math.round(st.hp * 0.005));
    const advLines = isK
      ? [
          { active: adv === 'paladin' && advT >= 2, title: `${paths.paladin.icon} ${paths.paladin.name[1]}（Lv.${P.ADV_LV[1]} 二轉）`, text: '第 3 刀升級成大聖光波，範圍與傷害大幅提升！' },
          { active: adv === 'paladin', title: `${paths.paladin.icon} ${paths.paladin.name[0]}（Lv.${P.ADV_LV[0]} 一轉）`, text: '每 10 秒自動長出聖光護盾吸收傷害，被打破時爆出聖光反擊周圍敵人！' },
          { active: adv === 'berserker', title: `${paths.berserker.icon} ${paths.berserker.name[0]}（Lv.${P.ADV_LV[0]} 一轉／二轉）`, text: '打中敵人累積怒氣，滿了進入狂暴 6 秒：攻速 +30%、傷害 +15%、打中回血！血量越少也打得越痛（最多 +30%）。' },
        ]
      : [
          { active: adv === 'elem', title: `${paths.elem.icon} ${paths.elem.name[0]}（Lv.${P.ADV_LV[0]} 一轉）`, text: '每放一招多一顆元素球，集滿 3 顆時下一發普攻引發「元素爆發」大範圍爆炸，還會補滿魔法護盾！平常普攻也會炸出小火花。' },
          { active: adv === 'star', title: `${paths.star.icon} ${paths.star.name[0]}（Lv.${P.ADV_LV[0]} 一轉）`, text: '兩顆守護星每 4.5 秒自動攻擊，同時幫自己和附近隊友補血！普攻還能穿透打中 2 隻怪物。' },
        ];
    return {
      id: 'basic',
      isBasic: true,
      name: isK ? '普通攻擊・三連斬' : '普通攻擊・星光彈',
      icon: isK ? SKILL_ICO.basic : SKILL_ICO.staffAtk,
      color: isK ? '#4e9af5' : '#9c6ef5',
      roleTag: '普攻・隨時可用',
      lv: 1, mx: 1, learnLv: 1, reqNext: 0,
      what: isK
        ? '連按揮出快速三連斬，第 3 刀會震出金色範圍衝擊波並回一點血！'
        : '從安全距離發射自動追蹤怪物的星光魔法彈，走位邊打超輕鬆！',
      effectNow: isK
        ? `第 1／2／3 刀約 ${d1}／${d2}／${d3} 傷；第 3 刀命中回血 +${heal3}（0.5% 生命）`
        : `每發星光彈約 ${d1} 傷害（自動追蹤射程 14m）`,
      effectShort: isK ? `三連斬約 ${d1}/${d2}/${d3} 傷・第3刀回 +${heal3}` : `每發約 ${d1} 傷（遠程追蹤）`,
      cdText: st.aspd > 0 ? `無冷卻（目前攻速 +${st.aspd}%）` : '無冷卻（隨時可連擊）',
      cdShort: '無冷卻',
      nextText: isK
        ? '不需技能點！每次人物升級、點力量或強化武器，普攻就會自動變痛喔！'
        : '不需技能點！每次人物升級、點智慧或強化法杖，星光彈就會自動變痛喔！',
      nextShort: '隨角色升級與武器強化自動變強',
      learnText: 'Lv.1 角色自帶（免費）',
      learnShort: 'Lv.1 自帶',
      advLines,
      advShort: isK ? '🛡️二轉聖光波 / 🔥狂戰低血增傷' : '☄️元素小爆炸 / 🌟星辰穿透2隻',
      miles: [],
    };
  }

  const d = SKILL_DEFS[id];
  if (!d) return null;
  const def = P.SKILL_DEF[id] || {};
  const m = SKILL_META[id] || { ic: '✨', col: '#7c5cc4', role: '' };
  const t = P.SKILL_TEXT[id] || ['', '', ''];
  const lv = P.skLv(sv, id);
  const mx = P.skMax(id);
  const learnLv = P.skLearnLv(id);
  const evalLv = Math.max(1, lv);
  const reqNext = lv >= 1 && lv < mx ? P.skReq(id, lv + 1) : (lv === 0 ? learnLv : 0);
  const isUlt = def.kind === 'ult' || !!d.ult;
  const roleTag = isUlt ? '⭐ 職業大招' : (def.kind === 'fix' ? m.role : (def.late ? '⚔️ 後期攻擊招' : '⚔️ 攻擊招'));

  const evalNumbers = (targetLv) => {
    const sd = P.skDmg(id, targetLv);
    const sr = P.skillRad(targetLv);
    const s3 = P.skS3(id, targetLv);
    const aw = P.skAw(id, targetLv);
    const skA = skillAtkOf(id);
    switch (id) {
      case 'spin': {
        const hits = aw ? 4 : s3 ? 3 : 2;
        const fMul = (adv === 'berserker' && advT >= 2) ? 1.15 : 1;
        const per = Math.round(skA * 0.82 * sd * fMul);
        const rad = +(SELF_R.spin * sr).toFixed(1);
        return {
          full: `連轉 ${hits} 圈，每圈約 ${per} 傷（全中約 ${per * hits} 傷）・半徑 ${rad}m${aw ? '・把怪吸向中心' : ''}`,
          short: `轉 ${hits} 圈・每圈約 ${per} 傷`,
          keyVal: per * hits,
        };
      }
      case 'bash': {
        const pathD = Math.round(skA * 1.45 * sd);
        const endD = Math.round(skA * (aw ? 1.65 : 1.35) * sd);
        const stunS = s3 ? 2.2 : 1.4;
        const rad = +((aw ? 3.8 : 2.8) * sr).toFixed(1);
        return {
          full: `衝鋒沿路約 ${pathD} 傷＋暈眩 ${stunS} 秒，終點震波約 ${endD} 傷（半徑 ${rad}m）`,
          short: `撞擊約 ${pathD} 傷＋暈 ${stunS}秒`,
          keyVal: pathD + endD,
        };
      }
      case 'crush': {
        const dmg = Math.round(skA * 2.45 * sd * 1.6);
        const awD = aw ? Math.round(skA * 0.85 * sd) : 0;
        const len = +(CRUSH_LEN * sr).toFixed(1);
        return {
          full: `必定爆擊約 ${dmg} 傷（前方 ${len}m）＋暈眩 0.5 秒${aw ? `，追加赤紅震波約 ${awD} 傷` : ''}`,
          short: `必爆約 ${dmg} 傷${aw ? `＋波 ${awD}` : ''}`,
          keyVal: dmg + awD,
        };
      }
      case 'flame': {
        const firstD = Math.round(skA * 1.25 * sd);
        const dur = s3 ? 5 : 4;
        const ticks = Math.round(dur / 0.5);
        const tickD = Math.round(skA * (aw ? 0.36 : 0.30) * sd);
        const slowS = aw ? 2.0 : s3 ? 1.5 : 1.0;
        return {
          full: `首斬約 ${firstD} 傷＋燃燒 ${dur} 秒（每 0.5 秒約 ${tickD} 傷×${ticks} 次，緩速 ${slowS} 秒）`,
          short: `首斬約 ${firstD}＋燒 ${dur}秒(${tickD}/跳)`,
          keyVal: firstD + tickD * ticks,
        };
      }
      case 'roar': {
        const hpPct = s3 ? 20 : 15;
        const healAmt = Math.round(st.hp * hpPct / 100);
        const atkPct = s3 ? 35 : 28;
        const dur = s3 ? 10 : 8;
        return {
          full: `立刻回血 ${healAmt}（${hpPct}% 生命）＋攻擊 +${atkPct}% 持續 ${dur} 秒${aw ? '＋受傷 -10%' : ''}`,
          short: `回血 ${healAmt}(${hpPct}%)・攻+${atkPct}%`,
          keyVal: healAmt,
        };
      }
      case 'leap': {
        const dmg = Math.round(skA * 1.2 * sd);
        const rad = +(AOE_R.leap * sr).toFixed(1);
        const awD = aw ? Math.round(skA * 0.7 * sd) : 0;
        return {
          full: `跳躍最多 ${RANGE.leap}m，砸地約 ${dmg} 傷（半徑 ${rad}m）＋暈 0.8 秒${aw ? `，二段震波約 ${awD} 傷` : ''}`,
          short: `砸地約 ${dmg} 傷＋暈 0.8秒`,
          keyVal: dmg + awD,
        };
      }
      case 'judge': {
        const dmg = Math.round(skA * 3.5 * sd);
        const rad = +(AOE_R.judge * sr).toFixed(1);
        const exD = aw ? Math.round(skA * 2.0 * sd) : 0;
        return {
          full: `主聖劍約 ${dmg} 傷（半徑 ${rad}m）＋暈 2 秒${aw ? `，左右再落 2 把聖劍各約 ${exD} 傷` : ''}`,
          short: `聖劍約 ${dmg} 傷${aw ? `×3把` : ''}＋暈2秒`,
          keyVal: dmg + exD * 2,
        };
      }
      case 'fire': {
        const n = (aw ? 3 : s3 ? 2 : 1) + (adv === 'elem' && advT >= 2 ? 1 : 0);
        const dmg = Math.round(skA * 1.95 * sd);
        const rad = +(AOE_R.fire * sr).toFixed(1);
        return {
          full: `召喚 ${n} 顆隕石，首顆約 ${dmg} 傷（爆炸半徑 ${rad}m）`,
          short: `${n} 顆隕石・首顆約 ${dmg} 傷`,
          keyVal: dmg,
        };
      }
      case 'nova': {
        const dmg = Math.round(skA * 1.55 * sd);
        const frz = (s3 ? 2.5 : 1.5) + (adv === 'elem' && advT >= 2 ? 1 : 0);
        const rad = +(SELF_R.nova * sr).toFixed(1);
        const awD = aw ? Math.round(skA * 1.05 * sd) : 0;
        return {
          full: `冰爆約 ${dmg} 傷（半徑 ${rad}m）＋冰凍 ${frz} 秒＋緩速 3 秒${aw ? `，第二波冰暴約 ${awD} 傷` : ''}`,
          short: `約 ${dmg} 傷＋冰凍 ${frz}秒`,
          keyVal: dmg + awD,
        };
      }
      case 'chain': {
        const n = aw ? 6 : s3 ? 5 : 4;
        const d0 = Math.round(skA * 1.85 * sd);
        const d1 = Math.round(skA * 1.25 * sd);
        const critP = Math.min(100, Math.round((st.crit || 10) * 2));
        return {
          full: `閃電連跳 ${n} 隻（首隻約 ${d0} 傷、後續約 ${d1} 傷，爆擊加倍至 ${critP}%，單挑 Boss 連續落雷）`,
          short: `跳 ${n} 隻・首擊約 ${d0} 傷`,
          keyVal: d0,
        };
      }
      case 'vortex': {
        const tickD = Math.round(skA * 0.42 * sd);
        const rad = +(AOE_R.vortex * sr * (s3 ? 1.15 : 1)).toFixed(1);
        const awD = aw ? Math.round(skA * 1.40 * sd) : 0;
        return {
          full: `持續 3 秒共 6 段，每段約 ${tickD} 傷（半徑 ${rad}m）＋吸怪緩速${aw ? `，結束再爆約 ${awD} 傷` : ''}`,
          short: `6段每段約 ${tickD} 傷＋吸怪`,
          keyVal: tickD * 6 + awD,
        };
      }
      case 'heal': {
        const hpPct = (s3 ? 34 : 28) + (adv === 'star' ? 8 : 0);
        const healAmt = Math.round(st.hp * hpPct / 100);
        const regenAmt = aw ? Math.round(st.hp * 0.15) : 0;
        return {
          full: `立刻回血 ${healAmt}（${hpPct}% 生命）${aw ? `＋5 秒再回 ${regenAmt}（15%）且受傷 -12%` : ''}`,
          short: `回血 ${healAmt}（${hpPct}% 生命）`,
          keyVal: healAmt + regenAmt,
        };
      }
      case 'blink': {
        const dmg = Math.round(skA * 0.6 * sd);
        const awD = aw ? Math.round(skA * 0.8 * sd) : 0;
        return {
          full: `瞬間移動最多 ${RANGE.blink}m，落點約 ${dmg} 傷＋緩速 2 秒${aw ? `，路徑留 3 顆星爆各約 ${awD} 傷` : ''}${advT > 0 ? '；魔法護盾立刻補滿' : ''}`,
          short: `瞬移 ${RANGE.blink}m・落點約 ${dmg} 傷`,
          keyVal: dmg + awD * 3,
        };
      }
      case 'storm': {
        const n = (targetLv >= 5 ? 9 : targetLv >= 3 ? 7 : 5) + (adv === 'star' && advT >= 2 ? 2 : 0);
        const mMul = P.skillDmg(targetLv) * (STORM_LV_MUL[targetLv] ?? 0.65);
        const hitD = Math.round(skA * 1.27 * mMul);
        const spD = Math.round(skA * 0.5 * mMul);
        const rad = +(AOE_R.storm * sr).toFixed(1);
        return {
          full: `落下 ${n} 顆大星隕（法陣半徑 ${rad}m），直擊約 ${hitD} 傷、波及約 ${spD} 傷＋緩速 1 秒`,
          short: `${n} 顆星隕・直擊約 ${hitD} 傷`,
          keyVal: hitD * n,
        };
      }
      default:
        return { full: t[0], short: t[0], keyVal: 0 };
    }
  };

  const WHAT_MAP = {
    spin:  '原地高速轉圈揮劍橫掃四周，轉的時候還能邊移動！',
    bash:  '舉盾往前衝鋒把一路上的怪物掃飛暈眩，終點再炸衝擊波！',
    crush: '蓄力重劈正前方，必定爆擊超痛，專打 Boss 的王牌招！',
    flame: '往前劈出一道熊熊燃燒裂痕，持續燒傷並讓怪物走超慢！',
    roar:  '大喊一聲立刻補血，還能讓自己的攻擊力短時間大爆發！',
    leap:  '高高跳起砸向指定地點，能快速閃開危險又能震暈敵人！',
    judge: '召喚巨大的金色聖劍從天而降，重創並震暈大片敵人！',
    fire:  '朝指定位置召喚炙熱隕石從天砸落，爆出超大範圍火焰！',
    nova:  '從自己身邊爆出冰刺，把周圍怪物凍成冰塊動彈不得！',
    chain: '放出高爆擊閃電在怪物間連環跳躍，單挑 Boss 會連續落雷！',
    vortex:'在指定處召喚星塵漩渦，把小怪吸在一起持續傷害並緩速！',
    heal:  '降下溫暖的星光幫自己大量補血，血少時的救命法寶！',
    blink: '瞬間傳送到指定地點躲開怪物包圍，落點還會緩速敵人！',
    storm: '在超大法陣裡降下漫天流星雨，連續猛炸所有敵人！',
  };

  const nowEval = evalNumbers(evalLv);
  const cdNow = cdInfoOf(id, evalLv);
  let nextText = '', nextShort = '';
  if (lv <= 0) {
    const req2 = P.skReq(id, 2);
    nextText = `角色 Lv.${learnLv} 自動免費學會 Lv.1；最高可升到 Lv.${mx}${mx > 1 ? `（Lv.${req2} 可升 Lv.2）` : ''}。`;
    nextShort = `Lv.${learnLv} 免費學會（上限 Lv.${mx}）`;
  } else if (lv >= mx) {
    nextText = `✨ 已達最高等級 Lv.${mx}！所有強化與覺醒特效都開滿囉！`;
    nextShort = `✨ 已滿級 Lv.${mx}`;
  } else {
    const nxtLv = lv + 1;
    const nxtEval = evalNumbers(nxtLv);
    const cdNxt = cdInfoOf(id, nxtLv);
    const extra = [];
    if (cdNxt.base < cdNow.base) extra.push(`冷卻縮短 ${cdNow.base}秒 → ${cdNxt.base}秒！`);
    if (nxtLv === (def.s3 || (def.late ? 2 : 3))) extra.push(`✨ 解鎖強化：${t[1]}`);
    if (nxtLv === (def.aw || (def.late ? mx : 5))) extra.push(`🌟 解鎖覺醒：${t[2]}`);
    nextText = `升到 Lv.${nxtLv}（需角色 Lv.${reqNext}）：${nxtEval.short}` + (extra.length ? `；${extra.join('；')}` : `（傷害倍率 ×${P.skDmg(id, lv).toFixed(2)} → ×${P.skDmg(id, nxtLv).toFixed(2)}）`);
    nextShort = cdNxt.base < cdNow.base
      ? `下級：冷卻 ${cdNow.base}→${cdNxt.base}秒`
      : nxtLv === (def.aw || (def.late ? mx : 5))
        ? `下級覺醒：${t[2].split('：').pop()}`
        : nxtLv === (def.s3 || (def.late ? 2 : 3))
          ? `下級強化：${t[1].split('：').pop()}`
          : `下級：${nxtEval.short}`;
  }

  // 轉職後變化（從 P.ADV / ADV_SK / ADV_SK_MUL 即時讀取）
  const advLines = [];
  let advShort = '';
  if (cls === 'knight') {
    const pal = paths.paladin, ber = paths.berserker;
    const palPct = Math.round((ADV_SK_MUL.paladin - 1) * 100);
    const berPct = Math.round((ADV_SK_MUL.berserker - 1) * 100);
    if (id === 'spin') {
      advLines.push({ active: adv === 'berserker', title: `${ber.icon} ${ber.name[0]}（Lv.${P.ADV_LV[0]} 一轉）`, text: `旋風斬傷害 +${berPct}%！` });
      advLines.push({ active: adv === 'berserker' && advT >= 2, title: `${ber.icon} ${ber.name[1]}（Lv.${P.ADV_LV[1]} 二轉）`, text: '進化為「火焰龍捲風」，傷害額外再 +15%！' });
      advShort = `🔥狂戰+${berPct}%・二轉火龍捲`;
    } else if (id === 'bash' || id === 'flame' || id === 'judge') {
      advLines.push({ active: adv === 'paladin', title: `${pal.icon} ${pal.name[0]}（Lv.${P.ADV_LV[0]} 一轉）`, text: `此招傷害直接 +${palPct}%！` });
      advShort = `🛡️聖騎傷害 +${palPct}%`;
    } else if (id === 'crush') {
      advLines.push({ active: adv === 'berserker', title: `${ber.icon} ${ber.name[0]}（Lv.${P.ADV_LV[0]} 一轉）`, text: `破甲重斬傷害直接 +${berPct}%！` });
      advShort = `🔥狂戰傷害 +${berPct}%`;
    } else if (id === 'roar') {
      advLines.push({ active: adv === 'paladin', title: `${pal.icon} ${pal.name[0]}（Lv.${P.ADV_LV[0]} 一轉／二轉）`, text: `血量上限 +${Math.round((pal.mul[0].hp - 1) * 100)}%／+${Math.round((pal.mul[1].hp - 1) * 100)}%，戰吼回血量一起增加！` });
      advLines.push({ active: adv === 'berserker', title: `${ber.icon} ${ber.name[0]}（Lv.${P.ADV_LV[0]} 一轉）`, text: `基礎攻擊 +${Math.round((ber.mul[0].atk - 1) * 100)}%，開戰吼後傷害更爆發！` });
      advShort = '🛡️聖騎回血變多 / 🔥狂戰爆發更痛';
    } else if (id === 'leap') {
      advLines.push({ active: adv === 'berserker', title: `${ber.icon} ${ber.name[0]}（Lv.${P.ADV_LV[0]} 一轉）`, text: '低血量攻擊加成（最多 +30%）也會套用到躍擊砸地！' });
      advLines.push({ active: adv === 'paladin', title: `${pal.icon} ${pal.name[0]}（Lv.${P.ADV_LV[0]} 一轉）`, text: `攻擊 +${Math.round((pal.mul[0].atk - 1) * 100)}%（二轉 +${Math.round((pal.mul[1].atk - 1) * 100)}%），跳砸更痛！` });
      advShort = '🔥狂戰低血增傷 / 🛡️聖騎加攻';
    }
  } else {
    const el = paths.elem, stP = paths.star;
    const elPct = Math.round((ADV_SK_MUL.elem - 1) * 100);
    if (id === 'fire') {
      advLines.push({ active: adv === 'elem', title: `${el.icon} ${el.name[0]}（Lv.${P.ADV_LV[0]} 一轉）`, text: `火焰爆裂傷害 +${elPct}%＋全技能傷 +${el.mul[0].skill}%！` });
      advLines.push({ active: adv === 'elem' && advT >= 2, title: `${el.icon} ${el.name[1]}（Lv.${P.ADV_LV[1]} 二轉）`, text: '每次施放額外多砸落 1 顆隕石！' });
      advShort = `☄️元素+${elPct}%・二轉多1顆`;
    } else if (id === 'nova') {
      advLines.push({ active: adv === 'elem', title: `${el.icon} ${el.name[0]}（Lv.${P.ADV_LV[0]} 一轉）`, text: `冰霜新星傷害 +${elPct}%！` });
      advLines.push({ active: adv === 'elem' && advT >= 2, title: `${el.icon} ${el.name[1]}（Lv.${P.ADV_LV[1]} 二轉）`, text: '冰凍敵人的時間額外 +1 秒！' });
      advShort = `☄️元素+${elPct}%・二轉冰凍+1秒`;
    } else if (id === 'chain' || id === 'vortex') {
      advLines.push({ active: adv === 'elem', title: `${el.icon} ${el.name[0]}（Lv.${P.ADV_LV[0]} 一轉）`, text: `此招傷害 +${elPct}%＋全技能傷 +${el.mul[0].skill}%！` });
      advLines.push({ active: adv === 'star', title: `${stP.icon} ${stP.name[0]}（Lv.${P.ADV_LV[0]} 一轉／二轉）`, text: `冷卻縮短 -${stP.mul[0].cdr}%／-${stP.mul[1].cdr}%，施放更頻繁！` });
      advShort = `☄️元素+${elPct}% / 🌟星辰減冷卻`;
    } else if (id === 'heal') {
      advLines.push({ active: adv === 'star', title: `${stP.icon} ${stP.name[0]}（Lv.${P.ADV_LV[0]} 一轉／二轉）`, text: `治癒之光額外多回 +8% 生命，且冷卻 -${stP.mul[0].cdr}%／-${stP.mul[1].cdr}%！` });
      advShort = '🌟星辰多回 +8% 血・冷卻更快';
    } else if (id === 'blink') {
      advLines.push({ active: adv === 'star', title: `${stP.icon} ${stP.name[0]}（Lv.${P.ADV_LV[0]} 一轉／二轉）`, text: `冷卻縮短 -${stP.mul[0].cdr}%／-${stP.mul[1].cdr}%，閃現逃生更靈活！` });
      advShort = `🌟星辰冷卻 -${stP.mul[0].cdr}%/-${stP.mul[1].cdr}%`;
    } else if (id === 'storm') {
      advLines.push({ active: adv === 'star' && advT >= 2, title: `${stP.icon} ${stP.name[1]}（Lv.${P.ADV_LV[1]} 二轉）`, text: `星隕風暴額外多降 2 顆流星，且冷卻 -${stP.mul[1].cdr}%！` });
      advLines.push({ active: adv === 'elem', title: `${el.icon} ${el.name[0]}（Lv.${P.ADV_LV[0]} 一轉／二轉）`, text: `全技能傷害 +${el.mul[0].skill}%／+${el.mul[1].skill}%，流星雨更痛！` });
      advShort = '🌟星辰二轉多2顆 / ☄️元素加傷';
    }
  }

  return {
    id, isBasic: false, isUlt,
    name: d.name.replace('<br>', ''),
    icon: m.ic,
    color: m.col,
    roleTag,
    lv, mx, learnLv, reqNext,
    what: WHAT_MAP[id] || t[0],
    effectNow: lv <= 0 ? `（Lv.1 預覽）${nowEval.full}` : nowEval.full,
    effectShort: nowEval.short,
    cdText: cdNow.text,
    cdShort: cdNow.short,
    nextText,
    nextShort,
    learnText: lv > 0 ? `角色 Lv.${learnLv} 學會（已學會 ✅）` : `角色 Lv.${learnLv} 自動免費學會（還差 ${Math.max(0, learnLv - sv.level)} 級）`,
    learnShort: `Lv.${learnLv} 學會`,
    advLines,
    advShort,
    miles: [
      { on: lv > 0 && P.skS3(id, lv), text: t[1], cls: 's3' },
      { on: lv > 0 && P.skAw(id, lv), text: t[2], cls: 'aw' },
    ],
  };
}

function buildSkillTipHtml(id) {
  const info = buildSkillDetail(id);
  if (!info || !sv) return '';
  const canUp = !info.isBasic && info.lv > 0 && P.skCanUp(sv, id) && sv.skillPts > 0;
  const lvTag = info.isBasic
    ? '<span class="stip-lv-pill basic">自帶普攻</span>'
    : info.lv > 0
      ? `<span class="stip-lv-pill">Lv.${info.lv} / ${info.mx}</span>`
      : `<span class="stip-lv-pill lock">🔒 尚未學會</span>`;

  const milesHtml = info.miles.length
    ? `<div class="stip-miles">${info.miles.map(mi => `<div class="stip-mile ${mi.on ? 'on ' + mi.cls : ''}"><span>${mi.on ? (mi.cls === 'aw' ? '🌟' : '✨') : '○'}</span><b>${escHtml(mi.text)}</b></div>`).join('')}</div>`
    : '';

  const advHtml = info.advLines.length
    ? info.advLines.map(a => `<div class="stip-adv-row ${a.active ? 'on' : ''}"><b>${escHtml(a.title)}${a.active ? ' <em class="stip-on-tag">已生效 ✨</em>' : ''}</b><span>${escHtml(a.text)}</span></div>`).join('')
    : '<div class="stip-muted">此招無專屬轉職變化</div>';

  const upBtn = !info.isBasic && info.lv > 0 && info.lv < info.mx
    ? (canUp
      ? `<button class="btn gtip-btn" data-stip-act="skill" data-k="${id}">⬆️ 升級到 Lv.${info.lv + 1}（消耗 1 技能點）</button>`
      : `<button class="btn gtip-btn" disabled>${sv.level < info.reqNext ? `🔒 需角色 Lv.${info.reqNext}` : '技能點不足'}</button>`)
    : '';

  return `
    <div class="stip-head" style="--skc:${info.color}">
      <div class="stip-ic">${info.icon}</div>
      <div class="stip-htxt">
        <div class="stip-badges"><span class="stip-role">${escHtml(info.roleTag)}</span>${lvTag}</div>
        <h3 class="stip-name">${escHtml(info.name)}</h3>
      </div>
    </div>
    <div class="stip-what">💬 ${escHtml(info.what)}</div>
    <div class="stip-grid">
      <div class="stip-box">
        <div class="stip-box-hd">⚡ 傷害與效果${info.isBasic ? '' : info.lv > 0 ? `（目前 Lv.${info.lv}）` : '（Lv.1 預覽）'}</div>
        <div class="stip-box-val">${escHtml(info.effectNow)}</div>
      </div>
      <div class="stip-box two">
        <div>
          <div class="stip-box-hd">⏱️ 冷卻時間</div>
          <div class="stip-box-val">${escHtml(info.cdText)}</div>
        </div>
        <div>
          <div class="stip-box-hd">🎓 學會等級</div>
          <div class="stip-box-val">${escHtml(info.learnText)}</div>
        </div>
      </div>
      <div class="stip-box">
        <div class="stip-box-hd">⬆️ 下一級變化</div>
        <div class="stip-box-val">${escHtml(info.nextText)}</div>
        ${milesHtml}
      </div>
      <div class="stip-box">
        <div class="stip-box-hd">⭐ 轉職後變化</div>
        <div class="stip-adv-list">${advHtml}</div>
      </div>
    </div>
    ${demoBak || sbxBak ? '' : `<div class="stip-train">🥋 光看不懂？可以到家園的訓練場，邊看說明邊試<button class="btn gtip-btn" data-train="${id}">去訓練場試這招</button></div>`}
    <div class="gtip-acts">${upBtn}<button class="btn ghost gtip-btn" data-stip-close="1">👍 知道了</button></div>`;
}

function openSkillTip(id) {
  const modal = $('skill-tip-modal'), body = $('skill-tip-body');
  if (!modal || !body || !sv) return false;
  const html = buildSkillTipHtml(id);
  if (!html) return false;
  activeSkillTip = id;
  body.innerHTML = html;
  modal.classList.remove('hidden');
  return true;
}
function closeSkillTip() {
  activeSkillTip = null;
  $('skill-tip-modal')?.classList.add('hidden');
}
function refreshSkillTipIfOpen() {
  if (!activeSkillTip || !sv) return;
  openSkillTip(activeSkillTip);
}
// 營地技能頁（舊營地與新營地共用）：卡片式「攻擊招 4 選 2」＋「固定招」
function skillTabHtml(rc) {
  const cls = sv.cls, slots = P.skSlotsOf(cls, sv.level, sv.sl, sv.skSlots);
  const slotChip = (n) => {
    const sid = slots[n], d = sid ? SKILL_DEFS[sid] : null, m = (sid && SKILL_META[sid]) || { ic: '⚡', col: '#9a78e8' };
    const nm = d ? d.name.replace('<br>', '') : '未配置';
    const lv = sid ? P.skLv(sv, sid) : 0;
    return `<div class="sk-ld-slot s${n + 1}" style="--skc:${m.col}">
      <span class="sk-ld-num">欄 ${n + 1}</span>
      <span class="sk-ld-ic">${m.ic}</span>
      <div class="sk-ld-info"><b>${nm}</b><small>${lv > 0 ? `Lv.${lv}` : '空'}</small></div>
    </div>`;
  };
  const basicInfo = buildSkillDetail('basic');
  const card = (id, isAtk) => {
    const info = buildSkillDetail(id);
    const d = SKILL_DEFS[id], nm = info.name, lv = info.lv, mx = info.mx;
    const t = P.SKILL_TEXT[id] || ['', '', ''], def = P.SKILL_DEF[id] || {}, late = !!def.late;
    const m = SKILL_META[id] || { ic: '✨', col: '#7c5cc4', role: '' };
    const learnLv = info.learnLv;
    const slotIdx = isAtk ? slots.indexOf(id) : -1;
    const isUlt = info.isUlt;

    if (lv <= 0) {
      return `<div class="sk-card locked ${rc} ${isUlt ? 'ult' : ''}" style="--skc:${m.col}">
        <div class="sk-head">
          <div class="sk-ico locked"><span class="sk-ico-dim">${m.ic}</span><em class="sk-lock-ic">🔒</em></div>
          <div class="sk-title-wrap">
            <div class="sk-title-row">
              <b>${nm}</b>
              ${late ? '<span class="sk-tag late">後期招</span>' : ''}
              ${!isAtk ? `<span class="sk-tag role ${isUlt ? 'ult' : ''}">${m.role}</span>` : ''}
            </div>
            <div class="sk-lock-pill">🔒 角色 Lv.${learnLv} 自動學會・⏱️ ${info.cdShort}</div>
          </div>
          <button type="button" class="sk-info-btn" data-skill-tip="${id}">📖 說明</button>
        </div>
        <div class="sk-desc">${escHtml(info.what)}</div>
        <div class="sk-meta-line"><span>⚡ ${escHtml(info.effectShort)}</span>${info.advShort ? `<em>⭐ ${escHtml(info.advShort)}</em>` : ''}</div>
      </div>`;
    }

    const can = P.skCanUp(sv, id) && sv.skillPts > 0;
    const req = lv < mx ? P.skReq(id, lv + 1) : 0;
    const s3On = P.skS3(id, lv), awOn = P.skAw(id, lv);
    const nextDmg = lv < mx ? P.skDmg(id, lv + 1).toFixed(2) : '';
    const eqCls = slotIdx === 0 ? 'equipped slot1' : slotIdx === 1 ? 'equipped slot2' : '';
    const eqPill = slotIdx >= 0 ? `<span class="sk-eq-pill s${slotIdx + 1}">戰鬥欄 ${slotIdx + 1}</span>` : '';
    const upBtn = lv >= mx
      ? `<button class="sk-up-btn max" disabled><span>✨ 已滿級</span><small>傷害 ×${P.skDmg(id, lv).toFixed(2)}</small></button>`
      : can
        ? `<button class="sk-up-btn ready" data-act="skill" data-k="${id}"><span>⬆️ 升級</span><small>傷害 ×${nextDmg}</small></button>`
        : sv.level < req
          ? `<button class="sk-up-btn wait" data-act="skill" data-k="${id}" disabled><span>🔒 需 Lv.${req}</span><small>下級 ×${nextDmg}</small></button>`
          : `<button class="sk-up-btn wait" data-act="skill" data-k="${id}" disabled><span>點數不足</span><small>下級 ×${nextDmg}</small></button>`;
    const slotBtns = isAtk
      ? `<div class="sk-slot-btns">${[0, 1].map(n => slots[n] === id
          ? `<button class="sk-slot-btn on s${n + 1}" disabled>✅ 戰鬥欄 ${n + 1}</button>`
          : `<button class="sk-slot-btn pick" data-act="skslot" data-k="${id}" data-n="${n}">放進欄 ${n + 1}</button>`).join('')}</div>`
      : '';

    return `<div class="sk-card ${rc} ${eqCls} ${isUlt ? 'ult' : ''} ${can ? 'can-up' : ''}" style="--skc:${m.col}">
      <div class="sk-head">
        <div class="sk-ico">${m.ic}<em class="sk-lv-badge">Lv.${lv}</em></div>
        <div class="sk-title-wrap">
          <div class="sk-title-row">
            <b>${nm}</b>
            ${eqPill}
            ${late ? '<span class="sk-tag late">後期招</span>' : ''}
            ${!isAtk ? `<span class="sk-tag role ${isUlt ? 'ult' : ''}">${m.role}</span>` : ''}
          </div>
          <div class="sk-lv-row">${dots(lv, mx)}<span class="sk-lv-num">${lv}/${mx}</span><span class="sk-cd-tag">⏱️ ${info.cdShort}</span><span class="sk-cd-tag">🎓 ${info.learnShort}</span></div>
        </div>
        <button type="button" class="sk-info-btn" data-skill-tip="${id}">📖 說明</button>
      </div>
      <div class="sk-desc">${escHtml(info.what)}</div>
      <div class="sk-meta-line"><span>⚡ ${escHtml(info.effectNow)}</span></div>
      <div class="sk-meta-line sub"><span>⬆️ ${escHtml(info.nextShort)}</span>${info.advShort ? `<em>⭐ ${escHtml(info.advShort)}</em>` : ''}</div>
      <div class="sk-miles">
        <div class="sk-mile ${s3On ? 'on s3' : ''}"><i>${s3On ? '✨' : '○'}</i><span>${t[1]}</span></div>
        <div class="sk-mile ${awOn ? 'on aw' : ''}"><i>${awOn ? '🌟' : '○'}</i><span>${t[2]}</span></div>
      </div>
      <div class="sk-foot ${isAtk ? '' : 'fix-foot'}">
        ${slotBtns}
        ${upBtn}
      </div>
    </div>`;
  };

  let h = `<div class="sk-hero-bar ${sv.skillPts > 0 ? 'has-pts' : ''}">
    <div class="sk-pts-pill">✨ 技能點 <b>${sv.skillPts}</b></div>
    <div class="sk-pts-tip">${sv.skillPts > 0 ? '點擊亮起的「⬆️ 升級」按鈕強化招式！' : '通關 Boss 與特定主線關卡可獲得技能點'}</div>
    <button class="mini gray" data-act="resetskill">🔄 重置技能點</button>
  </div>`;
  h += `<div class="sec sk-sec">⚔️ 普通攻擊 <small>隨時可按「攻擊」鍵施放</small></div>
    <div class="sk-card basic-card" style="--skc:${basicInfo.color}">
      <div class="sk-head">
        <div class="sk-ico">${basicInfo.icon}<em class="sk-lv-badge">普攻</em></div>
        <div class="sk-title-wrap">
          <div class="sk-title-row"><b>${escHtml(basicInfo.name)}</b><span class="sk-tag role">⏱️ ${escHtml(basicInfo.cdShort)}</span><span class="sk-tag">${escHtml(basicInfo.learnShort)}</span></div>
          <div class="sk-desc">${escHtml(basicInfo.what)}</div>
        </div>
        <button type="button" class="sk-info-btn" data-skill-tip="basic">📖 說明</button>
      </div>
      <div class="sk-meta-line"><span>⚡ ${escHtml(basicInfo.effectNow)}</span></div>
      <div class="sk-meta-line sub"><span>⬆️ ${escHtml(basicInfo.nextShort)}</span><em>⭐ ${escHtml(basicInfo.advShort)}</em></div>
    </div>`;
  h += `<div class="sk-loadout">
    <div class="sk-ld-hd">⚔️ 戰鬥欄裝備中（4 招選 2 招出戰）</div>
    <div class="sk-ld-grid">${slotChip(0)}${slotChip(1)}</div>
  </div>`;
  h += `<div class="sec sk-sec">⚔️ 攻擊招式 <small>4 選 2 放進戰鬥欄</small></div><div class="sk-grid">`;
  for (const id of P.SKILL_POOL[cls]) h += card(id, true);
  h += `</div><div class="sec sk-sec">🛡️ 固定招式 <small>輔助・位移・大招（永遠出戰）</small></div><div class="sk-grid">`;
  for (const id of P.SKILL_FIXED[cls]) h += card(id, false);
  h += `</div>`;
  return h;
}
const dots = (n, max) => '<span class="lvdots">' + Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('') + '</span>';
const fmtStats = (st) => Object.entries(st).map(([k, v]) => `${P.statLabel[k]} +${v}`).join('・');
function itemLine(it, btns, tipTag = '') {
  const tap = tipTag ? ` data-gear-tip="${tipTag}" class="grow gtip-row-tap"` : ' class="grow"';
  return `<div class="row"><div${tap}><b><span class="${P.RARITY_CLS[it.rarity]}">${P.RARITY_NAME[it.rarity]}</span> ${P.itemName(it, sv.cls)}${tipTag ? ' <em class="item-q">🔍</em>' : ''}</b><small>${P.SLOT_NAME[it.slot]}・${fmtStats(P.itemStats(it, sv.cls))}</small></div>${btns}</div>`;
}
function stageBestLine(svObj) {
  if (!svObj || !svObj.stageBest) return '';
  const curRec = svObj.stageBest[String(svObj.stage)];
  if (curRec) return `<br><span class="stage-best-tag">最佳：${curRec.grade} ${P.formatRatingTime(curRec.time)}</span>`;
  if (svObj.cleared > 0) {
    const prevRec = svObj.stageBest[String(svObj.cleared)];
    if (prevRec) return `<br><span class="stage-best-tag">第 ${svObj.cleared} 關最佳：${prevRec.grade} ${P.formatRatingTime(prevRec.time)}</span>`;
  }
  return '';
}
function renderAchvTabHtml() {
  const list = P.getAchvListState(sv);
  const doneCnt = list.filter(a => a.unlocked).length;
  const curTitle = sv.title && P.isAchvUnlocked(sv, sv.title) ? sv.title : '';
  const curAura = sv.auraStyle && P.isAuraUnlocked(sv, sv.auraStyle) ? sv.auraStyle : '';
  const unlockedTitles = list.filter(a => a.unlocked && a.title);

  let h = `<div class="achv-summary"><b>🏆 成就進度 ${doneCnt} / ${list.length}</b><small>所有獎勵皆為純稱號與光效外觀，不加戰力與資源</small></div>`;

  // 稱號選擇
  h += `<div class="sec">🏷️ 稱號名牌（營地與合作頭頂顯示）</div><div class="achv-title-list">
    <button class="achv-pill ${!curTitle ? 'on' : ''}" data-act="equipTitle" data-k="">不顯示</button>`;
  for (const a of unlockedTitles) {
    h += `<button class="achv-pill ${curTitle === a.id ? 'on' : ''}" data-act="equipTitle" data-k="${a.id}">${a.icon} ${escHtml(a.title)}</button>`;
  }
  if (!unlockedTitles.length) h += `<span class="achv-empty-hint">解鎖任意成就即可獲得稱號</span>`;
  h += `</div>`;

  // 光效外觀（3 款，零數值）
  h += `<div class="sec">✨ 光效外觀（武器光效與身上光環換色・零數值）</div><div class="achv-aura-grid">
    <button class="achv-aura-card ${!curAura ? 'on' : ''}" data-act="equipAura" data-k="">
      <i class="achv-aura-sw def"></i>
      <div class="achv-aura-info"><b>預設光效</b><small>依裝備強化顯示</small></div>
      ${!curAura ? '<em class="achv-use-tag">使用中</em>' : ''}
    </button>`;
  for (const st of P.AURA_STYLE_LIST) {
    const ok = P.isAuraUnlocked(sv, st.id);
    const req = P.ACHV_MAP[st.achv];
    const on = curAura === st.id;
    h += `<button class="achv-aura-card ${on ? 'on' : ''} ${ok ? '' : 'locked'}" data-act="equipAura" data-k="${st.id}" ${ok ? '' : 'disabled'}>
      <i class="achv-aura-sw" style="background:${st.swatch}"></i>
      <div class="achv-aura-info"><b>${escHtml(st.name)}</b><small>${ok ? escHtml(st.desc) : `🔒 成就「${req ? escHtml(req.name) : ''}」解鎖`}</small></div>
      ${on ? '<em class="achv-use-tag">使用中</em>' : ok ? '<em class="achv-use-tag pick">切換</em>' : ''}
    </button>`;
  }
  h += `</div>`;

  // 關卡最佳紀錄
  const bestEntries = Object.entries(sv.stageBest || {}).sort((a, b) => {
    const ca = a[0].startsWith('c') ? 1 : 0, cb = b[0].startsWith('c') ? 1 : 0;
    if (ca !== cb) return ca - cb;
    return parseInt(a[0].replace(/\D/g, ''), 10) - parseInt(b[0].replace(/\D/g, ''), 10);
  });
  if (bestEntries.length) {
    const splusCnt = P.countSPlusStages(sv);
    const shown = bestEntries.slice(-8).reverse();
    h += `<div class="sec">📊 關卡最佳紀錄（S+ 共 ${splusCnt} 關）</div><div class="achv-best-grid">`;
    for (const [k, rec] of shown) {
      let lbl = `第 ${k} 關`;
      if (k.startsWith('c')) {
        const [stPart, starPart] = k.slice(1).split('_');
        lbl = `挑戰第 ${stPart} 關 ${'★'.repeat(Number(starPart) || 1)}`;
      }
      const gCls = rec.grade === 'S+' ? 'g-sp' : rec.grade === 'S' ? 'g-s' : rec.grade === 'A' ? 'g-a' : 'g-b';
      h += `<div class="achv-best-chip"><span>${lbl}</span><b class="${gCls}">最佳：${rec.grade} ${P.formatRatingTime(rec.time)}</b></div>`;
    }
    h += `</div>`;
  }

  // 成就清單
  h += `<div class="sec">📜 成就清單</div><div class="achv-list">`;
  for (const a of list) {
    const pct = Math.min(100, Math.round((a.cur / Math.max(1, a.target)) * 100));
    const rw = [a.title ? `稱號：${a.title}` : '', a.aura && P.AURA_STYLES[a.aura] ? `光效：${P.AURA_STYLES[a.aura].name}` : ''].filter(Boolean).join('・');
    h += `<div class="achv-card ${a.unlocked ? 'done' : ''}">
      <div class="achv-ic">${a.icon}</div>
      <div class="achv-main">
        <div class="achv-top"><span class="achv-cat">${a.cat}</span><b>${escHtml(a.name)}</b>${a.unlocked ? '<em class="achv-ok">✅ 已解鎖</em>' : `<span class="achv-num">${a.cur} / ${a.target}</span>`}</div>
        <div class="achv-desc">${escHtml(a.desc)}</div>
        <div class="achv-rw">🎁 ${escHtml(rw)}</div>
        <div class="achv-bar"><i style="width:${pct}%"></i></div>
      </div>
    </div>`;
  }
  h += `</div>`;
  return h;
}
function renderCamp() {
  if (CAMP2) {
    renderCamp2();
    const ch = P.chapterOf(sv.stage), boss = P.isBossStage(sv.stage);
    $('cstage').innerHTML = `<div class="c2-ch-pill">✦ 第 ${ch} 章 · ${P.CHAPTER_NAMES[ch - 1]} ✦</div><div class="big">第 ${sv.stage} 關${boss ? ' 👑' : ''}</div>` +
      (sv.fails ? `<div class="c2-bless">✨ 祝福 +${Math.min(5, sv.fails) * 10}%（上次沒過）</div>` : '') +
      `<div class="c2-prog-row"><small>已通關 ${sv.cleared} / ${P.STAGES}</small>${stageBestLine(sv).replace(/^<br>/, '')}</div><div class="c2-map-link">${ICO.map} 看關卡地圖</div>`;
    renderDaily();
    return;
  }
  const C = CLASSES[sv.cls], st = P.calcStats(sv);
  const need = P.expNeed(sv.level);
  const tTxt = P.titleText(sv);
  $('chead').innerHTML = `<span class="lv">${tTxt ? `<em class="title-badge">✦ ${escHtml(tTxt)}</em> ` : ''}Lv.${sv.level} ${P.advTier(sv) ? P.ADV[sv.cls][sv.adv].icon + ' ' : ''}${P.advName(sv)}</span><span class="money">🪙 ${sv.coins}　💎 ${sv.stones}　🧪 ${sv.potions || 0}/${P.POTION.maxCarry}${BETA ? `　✨ ${sv.starCoins || 0}` : ''}</span>
    <div class="xp"><i style="width:${sv.level >= P.MAX_LV ? 100 : sv.exp / need * 100}%"></i></div>`;
  document.querySelectorAll('#ctabs button').forEach(b => b.classList.toggle('on', b.dataset.t === campTab));
  let h = '';
  h += `<div class="row"><div class="grow"><b>⚡ 一鍵整理</b><small>自動分配能力點（主屬性 6 成、體力 4 成）與技能點、換上背包裡最強的裝備（強化會自動傳承）</small></div><button class="mini alt" data-act="auto">整理</button></div>`;
  if (campTab === 'char') {
    h += advBlock();
    h += `<div class="statgrid"><div>生命<b>${st.hp}</b></div><div>攻擊<b>${st.atk}</b></div><div>防禦<b>${st.def}</b></div>
      <div>爆擊<b>${st.crit.toFixed(1)}%</b></div><div>冷卻縮短<b>${st.cdr.toFixed(1)}%</b></div><div>技能傷害<b>+${st.skill}%</b></div>` +
      (sv.equip.wing || st.dr > 0 ? `<div>傷害加成<b>+${st.dmgPct}%</b></div><div>攻擊速度<b>+${st.aspd}%</b></div><div>每秒回血<b>${st.regen ? +st.regen.toFixed(2) + '%' : '0%'}</b></div><div>受傷減免<b>${st.dr ? +st.dr.toFixed(1) + '%' : '0%'}</b></div>` : '') +
      `</div>`;
    h += `<div class="sec">能力點：${sv.statPts}</div>`;
    for (const [k, d] of Object.entries(P.STATS)) {
      h += `<div class="row"><div class="grow"><b>${d.name}　${sv.stats[k]}</b><small>每點 ${d.desc(sv.cls)}</small></div>
        <button class="mini" data-act="stat" data-k="${k}" data-n="1" ${sv.statPts < 1 ? 'disabled' : ''}>+1</button>
        <button class="mini" data-act="stat" data-k="${k}" data-n="5" ${sv.statPts < 5 ? 'disabled' : ''}>+5</button></div>`;
    }
    h += `<div class="row"><div class="grow"><b>重置能力點</b><small>全部退回重新分配（免費）</small></div><button class="mini gray" data-act="resetstat">重置</button></div>`;
    if (!P.preview) h += `<div class="row"><div class="grow"><b>換職業（${sv.cls === 'knight' ? '改當法師' : '改當劍士'}）</b><small>能力點、技能點全部退回；第一次換職業免費、裝備全部留著；之後裝備以 9 成價格換成金幣，再送一套見習裝；轉職路線要重新選</small></div><button class="mini alt" data-act="class">換職業</button></div>`;
  } else if (campTab === 'skill') {
    h += skillTabHtml('');
  } else if (campTab === 'gear') {
    h += `<div class="sec">身上裝備（強化 +7 開始會發光，+9 閃粒子，+12 全身光環）</div>`;
    for (const slot of P.SLOTS) {
      const it = sv.equip[slot];
      if (!it) { h += `<div class="row"><div class="grow"><b>${P.SLOT_NAME[slot]}：（空）</b><small>到商店買或打怪掉落</small></div></div>`; continue; }
      const c = P.enhanceCost(it), rate = Math.round(P.enhanceRate(it.plus) * 100);
      const can = it.plus < P.MAX_PLUS && sv.stones >= c.stones && sv.coins >= c.coins;
      h += itemLine(it, it.plus >= P.MAX_PLUS ? '<button class="mini" disabled>已 +12</button>'
        : `<button class="mini" data-act="enh" data-k="${slot}" ${can ? '' : 'disabled'}>強化 +${it.plus + 1} ${enhPips(it)}<br><small style="color:inherit">💎${c.stones} 🪙${c.coins}・${rate}%</small></button>`, `equip:${slot}`);
    }
    const wing = sv.equip.wing;
    if (wing) {
      const aw = !!wing.awakened, cnt = aw ? 3 : 2;
      const wFree = sv.freeWingRerolls || 0, wCost = P.wingRerollCost(sv), canRoll = wFree > 0 || sv.coins >= wCost;
      const wKind = P.wingKindOf(wing), wInfo = P.wingKindInfo(wKind);
      const chips = (wing.affixes || []).map((a, idx) => `<span class="wing-chip ${aw ? 'aw' : ''} ${wInfo.mainAffix && idx === 0 ? 'main' : ''}">${P.formatWingAffix(a)}</span>`).join('');
      const allWings = P.ownedWings(sv);
      const wPills = allWings.length > 1
        ? `<div class="pet-switch-row wing-switch-row"><span class="wing-sw-lbl">換翅膀：</span>${allWings.map(ow => { const ok = P.wingKindOf(ow), oi = P.wingKindInfo(ok); return `<button class="pet-pill wing-pill ${ok === wKind ? 'on' : ''}" data-act="equipWing" data-k="${ok}">${oi.icon}${oi.name}</button>`; }).join('')}</div>`
        : '';
      h += `<div class="row wing-row ${aw ? 'awakened' : ''}"><div class="grow"><b><span class="wing-tag ${aw ? 'awakened' : ''}">${aw ? '覺醒翅膀' : '翅膀'}</span> ${wInfo.icon} ${wing.name || wInfo.name}</b><div class="wing-chips">${chips}</div>${wPills}<small>重抽 ${cnt} 條不重複詞條${wInfo.mainAffix ? `（主詞條「${P.WING_AFFIXES[wInfo.mainAffix].name}」種類固定）` : ''}（今日已洗 ${sv.wingRerolls || 0} 次・明天重置為 🪙${P.WING_REROLL.base}）</small></div>
        <button class="mini wing-btn" data-act="rerollWing" ${canRoll ? '' : 'disabled'}>🎲 洗詞條<br><small style="color:inherit">${wFree > 0 ? `免費 ${wFree} 次` : `🪙${wCost}`}</small></button></div>`;
    } else {
      h += `<div class="row wing-row locked"><div class="grow"><b><span class="wing-tag">翅膀</span> 🪽 尚未獲得</b><small>首次打倒第 2 章 Boss（第 ${P.WING_STAGE} 關）即可獲得「冰晶之翼」</small></div></div>`;
    }
    const pet = P.activePetOf(sv), ownedPets = sv.pets || [];
    if (pet) {
      const pills = ownedPets.length > 1
        ? `<div class="pet-switch-row">${ownedPets.map(id => { const p = P.PETS[id]; return `<button class="pet-pill ${id === pet.id ? 'on' : ''}" data-act="equipPet" data-k="${id}">${p.icon} ${p.name}</button>`; }).join('')}</div>`
        : '';
      h += `<div class="row pet-row"><div class="grow"><b><span class="pet-tag">寵物</span> ${pet.icon} ${pet.name} <small style="display:inline;color:#8a7aa8">(${pet.tag})</small></b><small>${pet.desc}</small>${pills}</div></div>`;
    } else {
      h += `<div class="row pet-row locked"><div class="grow"><b><span class="pet-tag">寵物</span> 🐾 尚未獲得</b><small>首次打倒第 1 章 Boss（第 ${P.PET_STAGE} 關）即可選擇一隻寵物夥伴</small></div></div>`;
    }
    h += `<div class="sec">背包（${sv.bag.length}）</div>`;
    if (!sv.bag.length) h += `<small style="color:#8a7aa8">過關會掉裝備，商店也買得到</small>`;
    for (const it of sv.bag) h += itemLine(it, `<button class="mini alt" data-act="wear" data-k="${it.id}">裝備</button><button class="mini gray" data-act="sell" data-k="${it.id}">賣 ${P.sellPrice(it)}</button>`, `bag:${it.id}`);
  } else if (campTab === 'shop') {
    const set = P.chapterOf(sv.stage);
    const left = P.DAY.stoneLimit - (sv.stoneBuy || 0);
    const stPrice = P.stonePrice(sv.stage);
    const canStone = left > 0 && sv.coins >= stPrice;
    const pots = sv.potions || 0, potPrice = P.potionPrice(sv.stage), potFull = pots >= P.POTION.maxCarry, canPot = !potFull && sv.coins >= potPrice;
    const ICONS = { knight: { weapon: '⚔️', armor: '🛡️', off: '🔰', acc: '📿' }, mage: { weapon: '🪄', armor: '🧥', off: '📘', acc: '🔮' } };
    h += `<div class="shop-head"><div><div class="shop-title">🏪 ${P.SET_NAME[set - 1]}裝備商店 <span class="shop-ch">第 ${set} 章</span></div><small>商店提供普通與精良裝備；稀有、傳說裝備可由打怪掉落</small></div><div class="shop-coins">🪙 <b>${sv.coins}</b></div></div>`;
    h += `<div class="shop-stone"><div class="shop-ic gem">💎</div><div class="grow"><div class="shop-st-top"><b>強化石</b><span class="shop-stock ${left <= 0 ? 'out' : ''}">今日剩餘 ${left} / ${P.DAY.stoneLimit}</span></div><small>強化裝備必備素材，武器 +7 起開始發光！</small></div><button class="shop-buy ${canStone ? '' : 'poor'}" data-act="stone" ${canStone ? '' : 'disabled'}><span>🪙 ${stPrice}</span><b>${left <= 0 ? '已售完' : canStone ? '購買' : '金幣不足'}</b></button></div>`;
    h += `<div class="shop-stone shop-pot"><div class="shop-ic pot">🧪</div><div class="grow"><div class="shop-st-top"><b>回復血罐</b><span class="shop-stock ${potFull ? 'out' : ''}">持有 ${pots} / ${P.POTION.maxCarry}</span></div><small>戰鬥中隨時喝下回復 ${Math.round(P.POTION.healPct * 100)}% 生命（冷卻 ${P.POTION.cd} 秒・最多帶 ${P.POTION.maxCarry} 瓶）</small></div><button class="shop-buy ${canPot ? '' : 'poor'}" data-act="potion" ${canPot ? '' : 'disabled'}><span>🪙 ${potPrice}</span><b>${potFull ? '已帶滿' : canPot ? '購買' : '金幣不足'}</b></button></div>`;
    if (sv.petPicked) {
      h += `<div class="sec">🐾 寵物夥伴商店</div><div class="shop-grid" style="margin-bottom:10px">`;
      for (const p of P.PET_LIST) {
        const own = (sv.pets || []).includes(p.id), act = sv.activePet === p.id, can = !own && sv.coins >= p.price;
        h += `<div class="pet-scard ${act ? 'active' : own ? 'owned' : ''}">
          <div class="pet-sc-top"><div class="pet-sc-ic" style="--pc:${p.color}">${p.icon}</div><div><div class="pet-sc-nm">${p.name}</div><span class="pet-sc-tag">${p.tag}</span></div></div>
          <div class="pet-sc-desc">${p.desc}</div>
          ${act ? `<button class="pet-sc-btn cur" disabled>✅ 出戰中</button>`
            : own ? `<button class="pet-sc-btn use" data-act="equipPet" data-k="${p.id}">切換出戰</button>`
            : `<button class="pet-sc-btn buy ${can ? '' : 'poor'}" data-act="buyPet" data-k="${p.id}" ${can ? '' : 'disabled'}><span>🪙 ${p.price}</span><b>${can ? '購買' : '不足'}</b></button>`}
        </div>`;
      }
      h += `</div>`;
    }
    h += `<div class="shop-grid">`;
    P.shopItems(sv.stage).forEach((it, i) => {
      const price = P.itemPrice(it), can = sv.coins >= price, st = P.itemStats(it, sv.cls);
      const chips = Object.entries(st).map(([k, v]) => `<span>${P.statLabel[k]} +${v}</span>`).join('');
      h += `<div class="shop-card r${it.rarity}" data-gear-tip="shop:${i}">
        <div class="shop-card-top"><span class="shop-rar ${P.RARITY_CLS[it.rarity]}">${P.RARITY_NAME[it.rarity]}</span><span class="shop-slot">${P.SLOT_NAME[it.slot]} 🔍</span></div>
        <div class="shop-card-mid"><div class="shop-ic">${ICONS[sv.cls][it.slot]}</div><div class="shop-name">${P.itemName(it, sv.cls)}</div></div>
        <div class="shop-stats">${chips}</div>
        <button class="shop-buy ${can ? '' : 'poor'}" data-act="buy" data-k="${i}" ${can ? '' : 'disabled'}><span>🪙 ${price}</span><b>${can ? '購買' : '金幣不足'}</b></button>
      </div>`;
    });
    h += `</div>`;
  } else if (campTab === 'achv') {
    h = renderAchvTabHtml();
  }
  $('cbody').innerHTML = h;
  const ch = P.chapterOf(sv.stage), boss = P.isBossStage(sv.stage);
  $('cstage').innerHTML = `第 ${ch} 章 · ${P.CHAPTER_NAMES[ch - 1]}<br><span class="big">第 ${sv.stage} 關${boss ? '　👑 Boss' : ''}</span>` +
    (sv.fails ? `<br><span style="color:#f0729f">祝福 +${Math.min(5, sv.fails) * 10}%（上次沒過）</span>` : '') +
    `<br><small>已通關 ${sv.cleared} / ${P.STAGES}</small>` + stageBestLine(sv);
  renderDaily();
}
// ---- 新版營地（CAMP2：星光夢幻概念圖版） ----
function c2StarsHtml(lv, mx) {
  let s = '';
  for (let i = 0; i < mx; i++) s += `<i class="c2-star ${i < lv ? 'on' : ''}">★</i>`;
  return `<div class="c2-stars ${mx > 5 ? 'many' : ''}">${s}</div>`;
}
function renderCamp2SkillHtml() {
  const cls = sv.cls;
  const slots = P.skSlotsOf(cls, sv.level, sv.sl, sv.skSlots);
  const tgt = camp2SkillTargetSlot === 1 ? 1 : 0;
  const basic = buildSkillDetail('basic'), recs = P.recSkills(sv);
  const recTag = (id) => recs.includes(id) ? '<em class="c2-rec">推薦</em>' : '';

  const slotCard = (n) => {
    const sid = slots[n];
    const d = sid ? SKILL_DEFS[sid] : null;
    const m = (sid && SKILL_META[sid]) || { ic: '⚡', col: '#9a78e8' };
    const nm = d ? d.name.replace('<br>', '') : '未配置';
    const lv = sid ? P.skLv(sv, sid) : 0;
    const isSel = tgt === n;
    return `<button type="button" class="c2-sk-slot s${n + 1} ${isSel ? 'sel' : ''}" data-sk-target="${n}" style="--skc:${m.col}">
      <span class="c2-sk-slot-tag">欄 ${n + 1}</span>
      <span class="c2-sk-slot-ico">${m.ic}</span>
      <span class="c2-sk-slot-txt"><b>${nm}</b><small>${lv > 0 ? `Lv.${lv}` : '點下方招式配置'}</small></span>
    </button>`;
  };

  const atkCard = (id) => {
    const info = buildSkillDetail(id);
    const nm = info.name, lv = info.lv, mx = info.mx;
    const def = P.SKILL_DEF[id] || {};
    const m = SKILL_META[id] || { ic: '✨', col: '#8c6ae8', role: '' };
    const slotIdx = slots.indexOf(id);

    if (lv <= 0) {
      return `<div class="c2-sk-card locked" style="--skc:${m.col}">
        <button type="button" class="c2-sk-tip-btn" data-skill-tip="${id}" title="查看完整招數說明">說明</button>
        <div class="c2-sk-ico locked"><span class="c2-sk-dim">${m.ic}</span><em class="c2-sk-lock">${ICO.lock}</em></div>
        <div class="c2-sk-lock-lv">Lv.${info.learnLv} 學會</div>
        <div class="c2-sk-nm">${nm}</div>
        <div class="c2-sk-desc">${escHtml(info.what)}</div>
      </div>`;
    }

    const can = P.skCanUp(sv, id) && sv.skillPts > 0;
    const req = lv < mx ? P.skReq(id, lv + 1) : 0;
    const upBtn = lv >= mx
      ? `<button class="c2-sk-up max" disabled>已滿級</button>`
      : can
        ? `<button class="c2-sk-up ready" data-act="skill" data-k="${id}">升級${recTag(id)}</button>`
        : sv.level < req
          ? `<button class="c2-sk-up wait" data-act="skill" data-k="${id}" disabled>需 Lv.${req}</button>`
          : `<button class="c2-sk-up wait" data-act="skill" data-k="${id}" disabled>升級</button>`;
    const slotPick = `<div class="c2-sk-picks">${[0, 1].map(n => slots[n] === id
      ? `<button class="c2-sk-pick on s${n + 1}" disabled>欄${n + 1} ✓</button>`
      : `<button class="c2-sk-pick" data-act="skslot" data-k="${id}" data-n="${n}">放欄${n + 1}</button>`).join('')}</div>`;

    return `<div class="c2-sk-card ${slotIdx >= 0 ? `equipped s${slotIdx + 1}` : ''} ${can ? 'can-up' : ''}" data-sk-pick="${id}" style="--skc:${m.col}">
      <button type="button" class="c2-sk-tip-btn" data-skill-tip="${id}" title="查看完整招數說明">說明</button>
      ${slotIdx >= 0 ? `<span class="c2-sk-eq-badge">出戰中</span>` : def.late ? `<span class="c2-sk-late-badge">後期招</span>` : ''}
      <div class="c2-sk-ico">${m.ic}<em class="c2-sk-lv-tag">Lv.${lv}</em></div>
      <div class="c2-sk-nm">${nm}</div>
      ${c2StarsHtml(lv, mx)}
      <div class="c2-sk-desc">${escHtml(info.what)}</div>
      <div class="c2-sk-eff">${escHtml(info.effectShort)}</div>
      ${slotPick}
      ${upBtn}
    </div>`;
  };

  const fixCard = (id) => {
    const info = buildSkillDetail(id);
    const nm = info.name, lv = info.lv, mx = info.mx;
    const m = SKILL_META[id] || { ic: '✨', col: '#6ba8f5', role: '' };
    const isUlt = info.isUlt;

    if (lv <= 0) {
      return `<div class="c2-sk-fix locked ${isUlt ? 'ult' : ''}" data-skill-tip="${id}" style="--skc:${m.col}">
        <div class="c2-sk-ico sm locked"><span class="c2-sk-dim">${m.ic}</span><em class="c2-sk-lock">${ICO.lock}</em></div>
        <div class="c2-sk-fix-body">
          <div class="c2-sk-fix-top"><div class="c2-sk-nm">${nm}</div><button type="button" class="c2-sk-tip-btn inline" data-skill-tip="${id}">說明</button></div>
          <div class="c2-sk-chips left"><span>Lv.${info.learnLv} 學會</span></div>
          <div class="c2-sk-desc">${escHtml(info.what)}</div>
        </div>
      </div>`;
    }

    const can = P.skCanUp(sv, id) && sv.skillPts > 0;
    const req = lv < mx ? P.skReq(id, lv + 1) : 0;
    const upBtn = lv >= mx
      ? `<button class="c2-sk-up blue max" disabled>已滿級</button>`
      : can
        ? `<button class="c2-sk-up blue ready" data-act="skill" data-k="${id}">升級${recTag(id)}</button>`
        : sv.level < req
          ? `<button class="c2-sk-up blue wait" data-act="skill" data-k="${id}" disabled>需 Lv.${req}</button>`
          : `<button class="c2-sk-up blue wait" data-act="skill" data-k="${id}" disabled>升級</button>`;

    return `<div class="c2-sk-fix ${isUlt ? 'ult' : ''} ${can ? 'can-up' : ''}" data-skill-tip="${id}" style="--skc:${m.col}">
      <div class="c2-sk-ico sm">${m.ic}<em class="c2-sk-lv-tag">Lv.${lv}</em></div>
      <div class="c2-sk-fix-body">
        <div class="c2-sk-fix-top"><div class="c2-sk-nm">${nm}</div><button type="button" class="c2-sk-tip-btn inline" data-skill-tip="${id}">說明</button></div>
        ${c2StarsHtml(lv, mx)}
        <div class="c2-sk-desc">${escHtml(info.what)}</div>
        <div class="c2-sk-eff left">${escHtml(info.effectShort)}</div>
        ${upBtn}
      </div>
    </div>`;
  };

  let h = demoBak || sbxBak ? '' : `<div class="c2-sk-train"><span>🥋 不會用元素爆發、護盾？到訓練場邊看說明邊試，也能練習閃避</span><button type="button" data-train="">去訓練場</button></div>`;
  h += `<div class="c2-sk-sec"><span>✦ 普通攻擊 ✦</span><small>詳細數字、下一級和轉職變化都在「說明」</small></div>`;
  h += `<div class="c2-sk-basic" data-skill-tip="basic" style="--skc:${basic.color}">
    <div class="c2-sk-ico sm">${basic.icon}<em class="c2-sk-lv-tag">普攻</em></div>
    <div class="c2-sk-fix-body">
      <div class="c2-sk-fix-top"><div class="c2-sk-nm">${escHtml(basic.name)}</div><button type="button" class="c2-sk-tip-btn inline" data-skill-tip="basic">說明</button></div>
      <div class="c2-sk-desc">${escHtml(basic.what)}</div>
    </div>
  </div>`;
  h += `<div class="c2-sk-sec"><span>✦ 戰鬥欄 ✦</span><small>先點欄位，再點下面的招式</small></div>`;
  h += `<div class="c2-sk-slots">${slotCard(0)}${slotCard(1)}</div>`;
  h += `<div class="c2-sk-sec"><span>✦ 攻擊招式 ✦</span><small>4 招選 2 招出戰</small></div>`;
  h += `<div class="c2-sk-atk-grid">${P.SKILL_POOL[cls].map(atkCard).join('')}</div>`;
  h += `<div class="c2-sk-sec"><span>✦ 固定招式 ✦</span><small>永遠出戰，點卡片看說明</small></div>`;
  h += `<div class="c2-sk-fix-grid">${P.SKILL_FIXED[cls].map(fixCard).join('')}</div>`;
  h += '<div class="c2-util-row one"><button class="mini gray c2-util-btn" data-act="resetskill">🔄 重置技能點（免費）</button></div>';
  return h;
}
function renderCamp2() {
  const C = CLASSES[sv.cls], st = P.calcStats(sv), need = P.expNeed(sv.level), ic = SLOT_ICONS[sv.cls];
  const tTxt = P.titleText(sv);
  const xpPct = sv.level >= P.MAX_LV ? 100 : Math.min(100, Math.round(sv.exp / need * 100));
  const curHair = sv.hairColor || P.defaultHairColor(sv.cls);

  // 左上角英雄頭像名牌（概念圖 camp_main.png）；BETA 支援通行證頭像框外觀
  const frmId = BETA && sv.pass && sv.pass.eq && sv.pass.eq.frame && P.isPassCosmeticUnlocked(sv, 'frame', sv.pass.eq.frame) ? sv.pass.eq.frame : '';
  const frmCls = frmId && P.AVATAR_FRAMES[frmId] ? ` ${P.AVATAR_FRAMES[frmId].cls}` : '';
  $('c2-head').innerHTML = `
    <div class="c2-av-ring${frmCls}">${c2HeroAvatarSvg(sv.cls, curHair)}</div>
    <div class="c2-head-info">
      <div class="c2-head-row1">
        <span class="c2-lv-txt">Lv.${sv.level}</span>
        ${tTxt ? `<em class="c2-hd-title">✦ ${escHtml(tTxt)}</em>` : ''}
      </div>
      <div class="c2-cls-txt">${sv.name ? escHtml(sv.name) : P.advName(sv)}</div>
      <button type="button" class="c2-rename" data-rename>${sv.name ? `${P.advName(sv)}<i>✏️改名</i>` : '<i>✏️ 取名字</i>'}</button>
      <div class="c2-xp-wrap"><div class="xp"><i style="width:${xpPct}%"></i></div><span class="c2-xp-txt">${sv.level >= P.MAX_LV ? 'MAX' : `${xpPct}%`}</span></div>
    </div>`;

  $('c2-mini-stats').innerHTML = `
    <div class="c2-ms"><span>❤️ 生命</span><b>${st.hp}</b></div>
    <div class="c2-ms"><span>⚔️ 攻擊</span><b>${st.atk}</b></div>
    <div class="c2-ms"><span>🛡️ 防禦</span><b>${st.def}</b></div>
    <div class="c2-ms"><span>💥 爆擊</span><b>${st.crit.toFixed(0)}%</b></div>`;

  const statDot = sv.statPts > 0 || P.canAdv(sv);
  const skillDot = sv.skillPts > 0 && P.SKILL_IDS[sv.cls].some(id => P.skCanUp(sv, id));
  const canBuyAny = ((P.DAY.stoneLimit - (sv.stoneBuy || 0)) > 0 && sv.coins >= P.stonePrice(sv.stage))
    || (sv.wingGot && P.SHOP_WING_KINDS.some(w => P.canBuyWing(sv, w.id)));
  const passDot = BETA && sv ? P.getPassState(sv).unclaimed > 0 : false;

  // 底部 6 大圖示按鈕（BETA 額外顯示通行證、家園共 8 顆）
  document.querySelectorAll('#c2-dock .c2-dock-btn').forEach(btn => {
    const dk = btn.dataset.dock;
    const icEl = btn.querySelector('.c2-dock-ic');
    if (icEl && !icEl.dataset.ready && C2_DOCK_SVG[dk]) {
      icEl.innerHTML = C2_DOCK_SVG[dk];
      icEl.dataset.ready = '1';
    }
    const isOn = (camp2PanelOpen && camp2Tab === dk) || (camp2ShopOpen && dk === 'shop') || (camp2PassOpen && dk === 'pass') || (campHomeEdit && dk === 'home');
    btn.classList.toggle('on', isOn);
    btn.classList.toggle('has-dot', (dk === 'skill' && skillDot) || (dk === 'stat' && statDot) || (dk === 'pass' && passDot));
    if (dk === 'shop') btn.classList.toggle('has-new', canBuyAny);
  });

  // 頂部資源膠囊（金幣、強化石、血罐；BETA 追加星彩幣 ✨）
  $('c2-res').innerHTML = `<span class="c2-hud-cap coin" title="金幣">${UI_ICO.coin}<b>${fmtNum(sv.coins)}</b></span><span class="c2-hud-cap gem" title="強化石">${UI_ICO.gem}<b>${fmtNum(sv.stones)}</b></span>${BETA ? `<span class="c2-hud-cap star" title="星彩幣">${UI_ICO.star}<b>${fmtNum(sv.starCoins || 0)}</b></span>` : ''}<span class="c2-hud-cap pot" title="回復血罐">${UI_ICO.pot}<b>${sv.potions || 0}/${P.POTION.maxCarry}</b></span>`;

  // 面板頂部標籤切換（保留在彈窗內供快速切換）
  $('c2-tabs').innerHTML = `
    <button data-t="gear" class="${camp2Tab === 'gear' ? 'on' : ''}">${SKILL_ICO.guard} 裝備</button>
    <button data-t="skill" class="${camp2Tab === 'skill' ? 'on' : ''}">${SKILL_ICO.crush} 技能${skillDot ? '<i class="c2-dot"></i>' : ''}</button>
    <button data-t="stat" class="${camp2Tab === 'stat' ? 'on' : ''}">${ICO.chart} 數值${statDot ? '<i class="c2-dot"></i>' : ''}</button>
    <button data-t="achv" class="${camp2Tab === 'achv' ? 'on' : ''}">${ICO.cup} 成就</button>`;

  // 面板頂部大標題（照 camp_skill.png 風格：金色大字＋粉紅膠囊）
  const achvAll = P.getAchvListState(sv);
  const achvDone = achvAll.filter(a => a.unlocked).length;
  const panelTitles = {
    gear:  `<span class="c2-p-title">✦ 裝備與背包</span><button class="c2-p-pill act" data-act="auto" title="自動配點並換上最強裝備">⚡ 一鍵整理</button>`,
    skill: `<span class="c2-p-title">✦ 技能</span><span class="c2-p-pill ${sv.skillPts > 0 ? 'glow' : ''}">技能點 <b>${sv.skillPts}</b></span><button class="c2-p-pill act gold" data-act="build" title="免費重置後，照推薦重新配好">幫我配點</button>`,
    stat:  `<span class="c2-p-title">✦ 數值</span><span class="c2-p-pill ${sv.statPts > 0 ? 'glow' : ''}">能力點 <b>${sv.statPts}</b></span><button class="c2-p-pill act" data-act="auto" title="自動配點並換上最強裝備">⚡ 一鍵整理</button>`,
    achv:  `<span class="c2-p-title">✦ 成就</span><span class="c2-p-pill">已完成 <b>${achvDone}/${achvAll.length}</b></span>`,
  };
  const pHead = $('c2-panel-head');
  if (pHead) pHead.innerHTML = panelTitles[camp2Tab] || panelTitles.gear;

  // 控制左側面板（已改為點底部按鈕才打開的彈窗）開關
  const leftModal = $('c2-left');
  leftModal.classList.toggle('hidden', !camp2PanelOpen);
  leftModal.dataset.tab = camp2Tab;
  $('camp').classList.toggle('panel-open', camp2PanelOpen);
  const gearRight = $('c2-gear-right');
  if (gearRight) gearRight.classList.toggle('hidden', camp2Tab !== 'gear');

  let h = '';
  if (camp2Tab === 'gear') {
    h += '<div class="c2-gcol">';
    for (const slot of P.SLOTS) {
      if (slot === 'acc') h += `</div><div class="c2-ghero"><span class="c2-ghint">左右拖曳可以旋轉</span><div class="c2-gstats"><span>${ICO.heart}<b>${st.hp}</b></span><span>${SKILL_ICO.basic}<b>${st.atk}</b></span><span>${SKILL_ICO.guard}<b>${st.def}</b></span><span>${SKILL_ICO.crush}<b>${st.crit.toFixed(0)}%</b></span></div></div><div class="c2-gcol">`;
      const it = sv.equip[slot];
      if (!it) {
        h += `<div class="c2-eq-card empty" data-slot="${slot}">
          <div class="c2-eq-ic">${ic[slot]}</div>
          <div class="c2-eq-info"><div class="c2-eq-top"><span class="c2-slot-lb">${P.SLOT_NAME[slot]}</span><small>（空欄位・可拖曳裝備到此）</small></div></div>
        </div>`;
        continue;
      }
      const c = P.enhanceCost(it), rate = Math.round(P.enhanceRate(it.plus) * 100);
      const can = it.plus < P.MAX_PLUS && sv.stones >= c.stones && sv.coins >= c.coins;
      const stChips = Object.entries(P.itemStats(it, sv.cls)).map(([k, v]) => `<span>${P.statLabel[k]}+${v}</span>`).join('');
      const btn = it.plus >= P.MAX_PLUS
        ? '<button class="mini c2-enh-btn" disabled>已+12</button>'
        : `<button class="mini c2-enh-btn" data-act="enh" data-k="${slot}" ${can ? '' : 'disabled'}>強化+${it.plus + 1}${enhPips(it)}<small>${ICO.gem}${c.stones} ${ICO.coin}${c.coins}・${rate}%</small></button>`;
      h += `<div class="c2-eq-card r${it.rarity}" data-slot="${slot}" title="點擊查看裝備詳細說明">
        <div class="c2-eq-ic">${ic[slot]}${it.plus ? `<em class="c2-plus ${plusTierCls(it.plus)}">+${it.plus}</em>` : ''}</div>
        <div class="c2-eq-info">
          <div class="c2-eq-top"><span class="c2-rar ${P.RARITY_CLS[it.rarity]}">${P.RARITY_NAME[it.rarity]}</span><b>${P.itemName(it, sv.cls)}</b><em class="c2-eq-q">🔍</em></div>
          <div class="c2-eq-stats">${stChips}</div>
        </div>
        ${btn}
      </div>`;
    }
    const wing = sv.equip.wing;
    if (wing) {
      const aw = !!wing.awakened;
      const wFree = sv.freeWingRerolls || 0, wCost = P.wingRerollCost(sv), canRoll = wFree > 0 || sv.coins >= wCost;
      const wKind = P.wingKindOf(wing), wInfo = P.wingKindInfo(wKind), dyeable = P.isWingDyeable(wing);
      const wc = P.WING_COLORS[sv.wingColor] || P.WING_COLORS.ice;
      const badgeColor = dyeable ? wc.swatch : wInfo.color;
      const badgeLabel = dyeable ? wc.name : `主：${P.WING_AFFIXES[wInfo.mainAffix]?.name || '固定'}`;
      const chips = (wing.affixes || []).map((a, idx) => `<span class="wing-chip ${aw ? 'aw' : ''} ${wInfo.mainAffix && idx === 0 ? 'main' : ''}">${P.formatWingAffix(a)}</span>`).join('');
      const allWings = P.ownedWings(sv);
      const wingPills = allWings.length > 1
        ? `<div class="pet-switch-row wing-switch-row"><span class="wing-sw-lbl">換翅膀</span>${allWings.map(ow => { const ok = P.wingKindOf(ow), oi = P.wingKindInfo(ok); return `<button class="pet-pill wing-pill ${ok === wKind ? 'on' : ''}" data-act="equipWing" data-k="${ok}">${oi.icon}${oi.name}</button>`; }).join('')}</div>`
        : '';
      h += `<div class="c2-eq-card wing ${aw ? 'awakened' : ''}" data-slot="wing">
        <div class="c2-eq-ic wing-ic" style="--wc:${badgeColor}">${dyeable ? ICO.wing : wInfo.icon}</div>
        <div class="c2-eq-info">
          <div class="c2-eq-top"><span class="wing-tag ${aw ? 'awakened' : ''}">${aw ? '覺醒' : '翅膀'}</span><b>${wing.name || wInfo.name}</b><span class="c2-wc-tag" style="--wc:${badgeColor}">${badgeLabel}</span><em class="c2-eq-q">🔍</em></div>
          <div class="wing-chips c2-wchips">${chips}</div>
          ${wingPills}
        </div>
        <button class="mini wing-btn c2-enh-btn" data-act="rerollWing" ${canRoll ? '' : 'disabled'}>🎲 洗詞條<small>${wFree > 0 ? `免費 ${wFree} 次` : `🪙${wCost}`}</small></button>
      </div>`;
    } else {
      h += `<div class="c2-eq-card wing locked" data-slot="wing">
        <div class="c2-eq-ic">${ICO.lock}</div>
        <div class="c2-eq-info"><div class="c2-eq-top"><span class="wing-tag">翅膀</span><b>尚未獲得</b></div><small>通關第 2 章 Boss（第 ${P.WING_STAGE} 關）解鎖</small></div>
      </div>`;
    }
    const pet = P.activePetOf(sv), ownedPets = sv.pets || [];
    if (pet) {
      const pills = ownedPets.length > 1
        ? `<div class="pet-switch-row">${ownedPets.map(id => { const p = P.PETS[id]; return `<button class="pet-pill ${id === pet.id ? 'on' : ''}" data-act="equipPet" data-k="${id}">${p.icon}${escHtml(P.petName(sv, id))}</button>`; }).join('')}</div>`
        : '';
      h += `<div class="c2-eq-card pet" data-slot="pet">
        <div class="c2-eq-ic pet-ic" style="--pc:${pet.color}">${pet.icon}</div>
        <div class="c2-eq-info">
          <div class="c2-eq-top"><span class="pet-tag">寵物</span><b>${escHtml(P.petName(sv, pet.id))}</b><button type="button" class="pet-rename" data-act="petName" data-k="${pet.id}">✏️ ${P.petNick(sv, pet.id) ? '改名' : '取名字'}</button></div>
          <div class="pet-desc">${pet.desc}</div>
          ${pills}
        </div>
      </div>`;
    } else {
      h += `<div class="c2-eq-card pet locked" data-slot="pet">
        <div class="c2-eq-ic">${ICO.paw}</div>
        <div class="c2-eq-info"><div class="c2-eq-top"><span class="pet-tag">寵物</span><b>尚未獲得</b></div><small>通關第 1 章 Boss（第 ${P.PET_STAGE} 關）3 選 1</small></div>
      </div>`;
    }
    h += '</div>';
  } else if (camp2Tab === 'stat') {
    h += `<div class="c2-stat-cols">
      <div class="c2-stat-col">
        <div class="c2-sk-sec"><span>✦ 戰鬥數值 ✦</span></div>
        <div class="statgrid c2-statgrid">
          <div>❤️ 生命<b>${st.hp}</b></div><div>⚔️ 攻擊<b>${st.atk}</b></div><div>🛡️ 防禦<b>${st.def}</b></div>
          <div>💥 爆擊<b>${st.crit.toFixed(1)}%</b></div><div>⏱️ 冷卻縮短<b>${st.cdr.toFixed(1)}%</b></div><div>✨ 技能傷害<b>+${st.skill}%</b></div><div>🧿 主線減傷<b>${+P.mainDr(sv.equip, sv.stage).toFixed(1)}%</b></div>` +
          (sv.equip.wing || st.dr > 0 ? `<div>🔥 傷害加成<b>+${st.dmgPct}%</b></div><div>⚡ 攻擊速度<b>+${st.aspd}%</b></div><div>💚 每秒回血<b>${st.regen ? +st.regen.toFixed(2) + '%' : '0%'}</b></div><div>🔰 受傷減免<b>${st.dr ? +st.dr.toFixed(1) + '%' : '0%'}</b></div>` : '') +
        `</div>
        <div class="c2-adv-wrap">${advBlock()}</div>
      </div>
      <div class="c2-stat-col">
        <div class="c2-sk-sec"><span>✦ 能力配點 ✦</span><small>可用 ${sv.statPts} 點・可免費重置</small></div>`;
    for (const [k, d] of Object.entries(P.STATS)) {
      h += `<div class="row c2-row c2-stat-row"><div class="grow"><b>${d.name} <em class="c2-stat-val">${sv.stats[k]}</em>${k === P.mainStat(sv.cls) ? '<em class="c2-rec">推薦 6 成</em>' : k === 'vit' ? '<em class="c2-rec">推薦 4 成</em>' : ''}</b><small>${d.desc(sv.cls)}</small></div>
        <button class="mini c2-pt-btn" data-act="stat" data-k="${k}" data-n="1" ${sv.statPts < 1 ? 'disabled' : ''}>+1</button>
        <button class="mini alt c2-pt-btn" data-act="stat" data-k="${k}" data-n="5" ${sv.statPts < 5 ? 'disabled' : ''}>+5</button></div>`;
    }
    h += `<div class="c2-util-row">
          <button class="mini c2-util-btn gold" data-act="build">幫我配點（能力＋技能）</button>
          <button class="mini gray c2-util-btn" data-act="resetstat">🔄 重置能力點（免費）</button>
          ${P.preview ? '' : `<button class="mini alt c2-util-btn" data-act="class">🎭 改當${sv.cls === 'knight' ? '法師' : '劍士'}</button>`}
        </div>
      </div>
    </div>`;
  } else if (camp2Tab === 'skill') {
    h += renderCamp2SkillHtml();
  } else if (camp2Tab === 'achv') {
    h += renderAchvTabHtml();
  }
  $('c2-body').innerHTML = h;

  // 裝備面板內的背包格子（拖拉換裝功能保留）
  const BAG_PER = 8, bagPages = Math.max(3, Math.ceil(sv.bag.length / BAG_PER));
  if (camp2InspectId != null) { const ii = sv.bag.findIndex(x => x.id === camp2InspectId); if (ii >= 0) c2BagPage = Math.floor(ii / BAG_PER); }
  if (c2BagPage >= bagPages) c2BagPage = bagPages - 1;
  let tabs = '';
  for (let pg = 0; pg < bagPages; pg++) {
    const cnt = sv.bag.slice(pg * BAG_PER, pg * BAG_PER + BAG_PER).length;
    tabs += `<button class="c2-bag-tab${pg === c2BagPage ? ' on' : ''}" data-bagpg="${pg}">${pg + 1}<small>${cnt}/${BAG_PER}</small></button>`;
  }
  $('c2-bag-head').innerHTML = `<b>${ICO.bag} 背包 <em class="c2-bag-cnt">${sv.bag.length}</em></b><span class="c2-bag-tabs">${tabs}</span><small>拖到裝備格換上，點一下看說明</small>`;
  let bh = '';
  for (let i = c2BagPage * BAG_PER; i < c2BagPage * BAG_PER + BAG_PER; i++) {
    const it = sv.bag[i];
    if (!it) { bh += `<div class="c2-slot empty"></div>`; continue; }
    const sel = camp2InspectId === it.id ? ' sel' : '';
    const shortNm = P.SET_NAME[it.set - 1].slice(0, 2) + P.SLOT_NAME[it.slot].slice(0, 2);
    bh += `<div class="c2-slot r${it.rarity}${sel}" data-id="${it.id}" data-slot="${it.slot}" title="${P.RARITY_NAME[it.rarity]} ${P.itemName(it, sv.cls)}">
      <span class="c2-sdot ${P.RARITY_CLS[it.rarity]}"></span>
      ${it.plus ? `<span class="c2-splus ${plusTierCls(it.plus)}">+${it.plus}</span>` : ''}
      <div class="c2-sic">${ic[it.slot]}</div>
      <div class="c2-sname">${shortNm}</div>
    </div>`;
  }
  $('c2-bag-grid').innerHTML = bh;

  // 裝備面板內點擊詳情卡
  const pop = $('c2-item-pop');
  const inspectIt = camp2InspectId ? sv.bag.find(x => x.id === camp2InspectId) : null;
  if (!inspectIt) {
    camp2InspectId = null;
    pop.classList.add('hidden');
  } else {
    const old = sv.equip[inspectIt.slot], inhTxt = inheritHintText(old, inspectIt);
    const curSt = P.itemStats(inspectIt, sv.cls), oldSt = old ? P.itemStats(old, sv.cls) : {};
    const keys = [...new Set([...Object.keys(curSt), ...Object.keys(oldSt)])];
    const diffChips = keys.map(k => {
      const v = curSt[k] || 0, ov = oldSt[k] || 0, d = +(v - ov).toFixed(1);
      const dt = d > 0 ? `<em class="up">▲${d}</em>` : d < 0 ? `<em class="dn">▼${Math.abs(d)}</em>` : '';
      return `<span>${P.statLabel[k]} +${v}${dt}</span>`;
    }).join('');
    pop.innerHTML = `<div class="c2-pop-head">
        <div><span class="c2-rar ${P.RARITY_CLS[inspectIt.rarity]}">${P.RARITY_NAME[inspectIt.rarity]}</span> <b>${P.itemName(inspectIt, sv.cls)}</b> <small>${P.SLOT_NAME[inspectIt.slot]}</small></div>
        <button class="c2-x" data-c2="closePop">✕</button>
      </div>
      <div class="c2-pop-stats">${diffChips}</div>
      ${old ? `<div class="c2-pop-cmp">目前穿著：${P.RARITY_NAME[old.rarity]} ${P.itemName(old, sv.cls)}</div>` : ''}
      ${inhTxt ? `<div class="c2-pop-inh">✨ ${inhTxt}</div>` : ''}
      <div class="c2-pop-acts">
        <button class="mini alt" data-act="wear" data-k="${inspectIt.id}">✨ 裝備</button>
        <button class="mini gray" data-act="sell" data-k="${inspectIt.id}">賣出 🪙${P.sellPrice(inspectIt)}</button>
      </div>`;
    pop.classList.remove('hidden');
  }

  // 商城彈窗
  const modal = $('c2-shop-modal');
  if (!camp2ShopOpen) {
    if (dyePreview) clearDyePreview(true);
    if (camp2ShopDetail) closeShopDetail(true);
  }
  const inPv = !!(camp2ShopOpen && dyePreview);
  const inDet = !!(camp2ShopOpen && camp2ShopDetail && !dyePreview);
  const inDet3d = !!(inDet && (camp2ShopDetail.kind === 'wing' || camp2ShopDetail.kind === 'pet'));
  $('camp').classList.toggle('dye-previewing', inPv);
  $('camp').classList.toggle('detail-3d-open', inDet3d);
  modal.classList.toggle('previewing', inPv);
  modal.classList.toggle('detail-mode', inDet);
  modal.classList.toggle('detail-3d', inDet3d);
  modal.classList.toggle('hidden', !camp2ShopOpen);
  if (camp2ShopOpen) renderCamp2Shop();

  if (BETA) {
    $('camp').classList.toggle('pass-open', camp2PassOpen);
    $('camp').classList.toggle('home-editing', campHomeEdit);
    $('c2-pass-modal')?.classList.toggle('hidden', !camp2PassOpen);
    $('c2-home-ui')?.classList.toggle('hidden', !campHomeEdit);
    $('c2-boss-shelf-modal')?.classList.toggle('hidden', !campBossShelfOpen);
    if (camp2PassOpen) renderPassModal();
    if (campHomeEdit) renderHomeEditUI();
    if (campBossShelfOpen) renderBossShelfModal();
  }
}
function renderCamp2ShopDetail() {
  const det = camp2ShopDetail;
  if (!det) return;
  const set = P.chapterOf(sv.stage), ic = SLOT_ICONS[sv.cls];
  const hasWing = !!sv.equip.wing, curWingKind = hasWing ? P.wingKindOf(sv.equip.wing) : '';

  $('c2-shop-head').innerHTML = `
    <div class="c2-sh-left">
      <button class="c2-det-back" data-c2="closeDetail">← 返回商城</button>
    </div>
    <div class="c2-sh-right">
      <div class="c2-sh-cap coin">${UI_ICO.coin}<b>${fmtNum(sv.coins)}</b></div>
      <div class="c2-sh-cap gem">${UI_ICO.gem}<b>${fmtNum(sv.stones)}</b></div>
      ${BETA ? `<div class="c2-sh-cap star" title="星彩幣">${UI_ICO.star}<b>${fmtNum(sv.starCoins || 0)}</b></div>` : ''}
      <button class="c2-x bigx" data-c2="closeShop" title="關閉商城">✕</button>
    </div>`;

  let title = '', badge = '', rows = [], desc = '', priceHtml = '', leftBtn = '', rightBtn = '', stageHtml = '';

  if (det.kind === 'wing') {
    const wk = P.wingKindInfo(det.id);
    const aw = !!sv.wingAwakened;
    const tbl = aw ? P.WING_AFFIXES_AWAKENED : P.WING_AFFIXES;
    const ma = wk.mainAffix && tbl[wk.mainAffix] ? tbl[wk.mainAffix] : null;
    const own = P.hasWingKind(sv, wk.id);
    const eq = hasWing && curWingKind === wk.id;
    const can = P.canBuyWing(sv, wk.id);
    title = aw ? `覺醒・${wk.name}` : wk.name;
    badge = aw ? '覺醒限定翅膀' : '限定翅膀';
    if (ma) rows.push(['🛡️', `固定主詞條：${ma.name} +${ma.min}~${ma.max}${ma.unit}`]);
    rows.push(['✨', aw ? '額外附帶 2 條隨機覺醒詞條（共 3 條）' : '額外附帶 1 條隨機強化詞條（共 2 條）']);
    rows.push(['🌟', '附帶專屬 3D 羽翼特效・已擁有款式可免費切換']);
    desc = wk.desc;
    priceHtml = own ? `<div class="c2-det-owned-lbl">✨ 已收藏於翅膀衣櫥</div>` : `<div class="c2-det-price">${UI_ICO.coin}<b>${fmtNum(wk.price)}</b></div>`;
    leftBtn = `<button class="c2-det-btn try" data-pv="wingKind" data-k="${wk.id}">試穿</button>`;
    rightBtn = eq
      ? `<button class="c2-det-btn done" disabled>✅ 裝備中</button>`
      : own
        ? `<button class="c2-det-btn buy" data-act="equipWing" data-k="${wk.id}">換上翅膀</button>`
        : !sv.wingGot
          ? `<button class="c2-det-btn buy poor" disabled>🔒 需冰晶之翼</button>`
          : `<button class="c2-det-btn buy ${can ? '' : 'poor'}" data-act="buyWing" data-k="${wk.id}" ${can ? '' : 'disabled'}>${can ? '購買' : '金幣不足'}</button>`;
    stageHtml = `<div class="c2-det-stage live3d" data-rot3d="1">
      <div class="c2-det-pedestal" style="--pc:${wk.color}"></div>
      <div class="c2-det-stage-tools">
        <span class="c2-det-rot-lbl">↻ 拖曳旋轉 360°</span>
        <button class="c2-det-flip" data-c2="flipPreview">${det.backView ? '🔄 轉正面' : '🔄 轉背面'}</button>
      </div>
    </div>`;
  } else if (det.kind === 'pet') {
    const p = P.PETS[det.id];
    const own = (sv.pets || []).includes(p.id), act = sv.activePet === p.id, can = sv.petPicked && !own && sv.coins >= p.price;
    title = p.name;
    badge = p.tag || '寵物夥伴';
    rows = p.desc.split('・').map((part, idx) => [['✨', '⚡', '🛡️'][idx % 3], part]);
    rows.push(['🐾', p.move === 'fly' ? '飛行型夥伴・戰鬥中全程陪伴支援' : '奔跑型夥伴・戰鬥中全程陪伴支援']);
    desc = !sv.petPicked ? `通關第 1 章 Boss（第 ${P.PET_STAGE} 關）領取首隻寵物後開放購買` : '購買後立刻出戰，隨時可在裝備頁自由切換夥伴';
    priceHtml = own ? `<div class="c2-det-owned-lbl">✨ 已成為冒險夥伴</div>` : `<div class="c2-det-price">${UI_ICO.coin}<b>${fmtNum(p.price)}</b></div>`;
    leftBtn = `<button class="c2-det-btn try" data-pv="pet" data-k="${p.id}">試穿</button>`;
    rightBtn = act
      ? `<button class="c2-det-btn done" disabled>✅ 出戰中</button>`
      : own
        ? `<button class="c2-det-btn buy" data-act="equipPet" data-k="${p.id}">切換出戰</button>`
        : !sv.petPicked
          ? `<button class="c2-det-btn buy poor" disabled>🔒 需過第 ${P.PET_STAGE} 關</button>`
          : `<button class="c2-det-btn buy ${can ? '' : 'poor'}" data-act="buyPet" data-k="${p.id}" ${can ? '' : 'disabled'}>${can ? '購買' : '金幣不足'}</button>`;
    stageHtml = `<div class="c2-det-stage live3d" data-rot3d="1">
      <div class="c2-det-pedestal" style="--pc:${p.color}"></div>
      <div class="c2-det-stage-tools">
        <span class="c2-det-rot-lbl">↻ 拖曳旋轉 360°</span>
        <button class="c2-det-flip" data-c2="flipPreview">${det.backView ? '🔄 轉正面' : '🔄 轉背面'}</button>
      </div>
    </div>`;
  } else if (det.kind === 'gear') {
    const list = P.shopItems(sv.stage), idx = +det.id, it = list[idx];
    if (!it) { closeShopDetail(false); renderCamp2Shop(); return; }
    const price = P.itemPrice(it), can = sv.coins >= price, st = P.itemStats(it, sv.cls);
    const old = sv.equip[it.slot], oldSt = old ? P.itemStats(old, sv.cls) : {}, inh = inheritHintText(old, it);
    const nxtD = gearNextPlusDeltas(it, sv.cls);
    const nxtTxt = nxtD.map(d => `${d.label} +${d.delta}`).join('、');
    const enhC = P.enhanceCost(it), enhR = Math.round(P.enhanceRate(it.plus || 0) * 100);
    title = P.itemName(it, sv.cls);
    badge = `${P.RARITY_NAME[it.rarity]}・${P.SLOT_NAME[it.slot]}・第 ${it.set} 章`;
    rows = Object.entries(st).map(([k, v]) => {
      const ov = oldSt[k] || 0, d = +(v - ov).toFixed(1);
      const cmp = old ? (d > 0 ? `（比身上 +${d}）` : d < 0 ? `（比身上 ${d}）` : '（與身上相同）') : '';
      return ['⚔️', `${P.statLabel[k]} +${v}${cmp}`];
    });
    rows.push(['⬆️', `強化 +0 / +${P.MAX_PLUS}・下一級 (+1) 增加：${nxtTxt || '數值提升'}（💎${enhC.stones} 🪙${enhC.coins}・${enhR}%）`]);
    if (inh) rows.push(['✨', inh]);
    rows.push(['🎭', `第 ${it.set} 章「${P.SET_NAME[it.set - 1]}」套裝外觀・+7 發光 / +9 光軌 / +12 全身光環`]);
    desc = `第 ${set} 章・${P.SET_NAME[set - 1]}系列${P.SLOT_NAME[it.slot]}，購買後放進背包，可隨時點裝備欄查看說明與強化`;
    priceHtml = `<div class="c2-det-price">${UI_ICO.coin}<b>${fmtNum(price)}</b></div>`;
    leftBtn = `<button class="c2-det-btn try" data-c2="closeDetail">返回列表</button>`;
    rightBtn = `<button class="c2-det-btn buy ${can ? '' : 'poor'}" data-act="buy" data-k="${idx}" ${can ? '' : 'disabled'}>${can ? '購買' : '金幣不足'}</button>`;
    stageHtml = `<div class="c2-det-stage static r${it.rarity}">
      <div class="c2-det-big-ico">${ic[it.slot]}</div>
      <div class="c2-det-pedestal" style="--pc:${it.rarity >= 1 ? '#68b3ff' : '#c8a8ff'}"></div>
    </div>`;
  } else if (det.kind === 'sup') {
    const isStone = det.id === 'stone';
    const left = P.DAY.stoneLimit - (sv.stoneBuy || 0), stPrice = P.stonePrice(sv.stage), canStone = left > 0 && sv.coins >= stPrice;
    const pots = sv.potions || 0, potPrice = P.potionPrice(sv.stage), potFull = pots >= P.POTION.maxCarry, canPot = !potFull && sv.coins >= potPrice;
    title = isStone ? '強化石' : '回復血罐';
    badge = isStone ? '每日限量補給' : '戰鬥回復補給';
    rows = isStone
      ? [['💎', `今日剩餘可購：${left} / ${P.DAY.stoneLimit}`], ['✨', '強化武器與防具必備素材'], ['🌟', '武器 +7 起發光，+9 閃粒子，+12 全身光環']]
      : [['🧪', `目前持有：${pots} / ${P.POTION.maxCarry} 瓶`], ['💚', `戰鬥中立即回復 ${Math.round(P.POTION.healPct * 100)}% 生命`], ['⏱️', `使用冷卻 ${P.POTION.cd} 秒`]];
    desc = isStone ? '每日零點重置限購次數' : '關鍵時刻補血救命的必備藥水';
    priceHtml = `<div class="c2-det-price">${UI_ICO.coin}<b>${fmtNum(isStone ? stPrice : potPrice)}</b></div>`;
    leftBtn = `<button class="c2-det-btn try" data-c2="closeDetail">返回列表</button>`;
    rightBtn = isStone
      ? `<button class="c2-det-btn buy ${canStone ? '' : 'poor'}" data-act="stone" ${canStone ? '' : 'disabled'}>${left <= 0 ? '已售完' : canStone ? '購買' : '金幣不足'}</button>`
      : `<button class="c2-det-btn buy ${canPot ? '' : 'poor'}" data-act="potion" ${canPot ? '' : 'disabled'}>${potFull ? '已帶滿' : canPot ? '購買' : '金幣不足'}</button>`;
    stageHtml = `<div class="c2-det-stage static">
      <div class="c2-det-big-ico svg">${isStone ? UI_ICO.gem : UI_ICO.pot}</div>
      <div class="c2-det-pedestal" style="--pc:${isStone ? '#56c2ff' : '#ff6b98'}"></div>
    </div>`;
  }

  $('c2-shop-body').innerHTML = `
    <div class="c2-det-grid">
      ${stageHtml}
      <div class="c2-det-info">
        <div class="c2-det-title">${escHtml(title)}</div>
        <div class="c2-det-badge-row"><i class="c2-det-line"></i><span class="c2-det-badge">${escHtml(badge)}</span><i class="c2-det-line"></i></div>
        <div class="c2-det-card">
          <div class="c2-det-card-hd">✦ 專屬詞條 ✦</div>
          <div class="c2-det-rows">${rows.map(([ico, txt]) => `<div class="c2-det-row"><span>${ico}</span><b>${escHtml(txt)}</b></div>`).join('')}</div>
        </div>
        <div class="c2-det-desc">${escHtml(desc)}</div>
        ${priceHtml}
        <div class="c2-det-acts">${leftBtn}${rightBtn}</div>
      </div>
    </div>`;
}
function renderCamp2Shop() {
  const set = P.chapterOf(sv.stage), ic = SLOT_ICONS[sv.cls];
  const left = P.DAY.stoneLimit - (sv.stoneBuy || 0);
  const stPrice = P.stonePrice(sv.stage);
  const canStone = left > 0 && sv.coins >= stPrice;
  const pots = sv.potions || 0, potPrice = P.potionPrice(sv.stage), potFull = pots >= P.POTION.maxCarry, canPot = !potFull && sv.coins >= potPrice;
  const curHair = sv.hairColor || P.defaultHairColor(sv.cls);
  const curWing = sv.wingColor || 'ice';
  const hasWing = !!sv.equip.wing;
  const curWingKind = hasWing ? P.wingKindOf(sv.equip.wing) : '';
  const wingDyeable = !hasWing || P.isWingDyeable(sv.equip.wing);
  const tab = camp2ShopTab || 'all';

  // 造型／翅膀／寵物即時 3D 試穿預覽模式
  if (dyePreview) {
    if (dyePreview.type === 'pet') {
      const p = P.PETS[dyePreview.id] || P.PET_LIST[0];
      const own = (sv.pets || []).includes(p.id), act = sv.activePet === p.id, canBuy = sv.petPicked && !own && sv.coins >= p.price;
      const buyBtn = act
        ? `<button class="c2-pv-buy cur" disabled>✅ 出戰中</button>`
        : own
          ? `<button class="c2-pv-buy use" data-act="equipPet" data-k="${p.id}">✨ 切換出戰</button>`
          : !sv.petPicked
            ? `<button class="c2-pv-buy lock" disabled>🔒 需先過第 ${P.PET_STAGE} 關</button>`
            : `<button class="c2-pv-buy ${canBuy ? '' : 'poor'}" data-act="buyPet" data-k="${p.id}" ${canBuy ? '' : 'disabled'}>${UI_ICO.coin}<b>${fmtNum(p.price)}</b> ${canBuy ? '購買' : '金幣不足'}</button>`;

      $('c2-shop-head').innerHTML = `
        <div class="c2-pv-bar">
          <div class="c2-pv-info">
            <span class="c2-pv-wico" style="--pc:${p.color}">${p.icon}</span>
            <div class="c2-pv-txt">
              <b>👀 寵物預覽：${escHtml(p.name)}</b>
              <small>${escHtml(p.desc)}・不扣金幣</small>
            </div>
          </div>
          <div class="c2-pv-acts">
            <div class="shop-coins">${UI_ICO.coin}<b>${fmtNum(sv.coins)}</b></div>
            <button class="c2-pv-btn flip" data-c2="flipPreview">${dyePreview.backView ? '🔄 轉正面' : '🔄 轉背面'}</button>
            ${buyBtn}
            <button class="c2-pv-btn cancel" data-c2="cancelPreview">返回</button>
            <button class="c2-x bigx" data-c2="closeShop" title="關閉商城">✕</button>
          </div>
        </div>`;

      const swBtns = P.PET_LIST.map(pt => {
        const sel = dyePreview.id === pt.id, o = (sv.pets || []).includes(pt.id), a = sv.activePet === pt.id;
        return `<button class="c2-pv-sw ${sel ? 'on' : ''} ${o ? 'cur' : ''}" data-pv="pet" data-k="${pt.id}">
          <span class="c2-pv-wico sm" style="--pc:${pt.color}">${pt.icon}</span>
          <span>${pt.name}</span>${a ? '<em>出戰中</em>' : o ? '<em>已擁有</em>' : ''}
        </button>`;
      }).join('');

      $('c2-shop-body').innerHTML = `
        <div class="c2-pv-dock-wrap">
          <div id="c2-pv-rot-hint" class="c2-pv-rot-hint">👆 左右拖曳角色可 360° 旋轉查看寵物</div>
          <div class="c2-pv-dock">
            <div class="c2-pv-swlist wkind" style="grid-template-columns:repeat(${P.PET_LIST.length},minmax(0,1fr))">${swBtns}</div>
            <button class="c2-pv-back" data-c2="cancelPreview">← 返回</button>
          </div>
        </div>`;
      return;
    }

    if (dyePreview.type === 'wingKind') {
      const wk = P.wingKindInfo(dyePreview.id);
      const aw = !!sv.wingAwakened;
      const tbl = aw ? P.WING_AFFIXES_AWAKENED : P.WING_AFFIXES;
      const ma = wk.mainAffix && tbl[wk.mainAffix] ? tbl[wk.mainAffix] : null;
      const mainTxt = ma ? `主詞條固定「${ma.name} +${ma.min}~${ma.max}${ma.unit}」` : '隨機詞條・可染色';
      const isEq = hasWing && curWingKind === wk.id;
      const owned = P.hasWingKind(sv, wk.id);
      const canBuy = P.canBuyWing(sv, wk.id);
      const buyBtn = isEq
        ? `<button class="c2-pv-buy cur" disabled>✅ 裝備中</button>`
        : owned
          ? `<button class="c2-pv-buy use" data-act="equipWing" data-k="${wk.id}">✨ 換上翅膀</button>`
          : !wk.forSale
            ? `<button class="c2-pv-buy lock" disabled>🔒 非販售款式</button>`
            : !sv.wingGot
              ? `<button class="c2-pv-buy lock" disabled>🔒 需先有冰晶之翼</button>`
              : `<button class="c2-pv-buy ${canBuy ? '' : 'poor'}" data-act="buyWing" data-k="${wk.id}" ${canBuy ? '' : 'disabled'}>${UI_ICO.coin}<b>${wk.price}</b> ${canBuy ? '購買' : '金幣不足'}</button>`;

      $('c2-shop-head').innerHTML = `
        <div class="c2-pv-bar">
          <div class="c2-pv-info">
            <span class="c2-pv-wico" style="--pc:${wk.color}">${wk.icon}</span>
            <div class="c2-pv-txt">
              <b>👀 試穿預覽：${escHtml(aw ? `覺醒・${wk.name}` : wk.name)}</b>
              <small>${escHtml(mainTxt)}・${aw ? '已覺醒 3 條詞條' : '2 條詞條'}・不扣金幣</small>
            </div>
          </div>
          <div class="c2-pv-acts">
            <div class="shop-coins">${UI_ICO.coin}<b>${fmtNum(sv.coins)}</b></div>
            <button class="c2-pv-btn flip" data-c2="flipPreview">${dyePreview.backView ? '🔄 轉正面' : '🔄 轉背面'}</button>
            ${buyBtn}
            <button class="c2-pv-btn cancel" data-c2="cancelPreview">取消預覽</button>
            <button class="c2-x bigx" data-c2="closeShop" title="關閉商城">✕</button>
          </div>
        </div>`;

      const pvList = sv.wingGot ? [P.WING_KINDS.ice, ...P.SHOP_WING_KINDS] : [...P.SHOP_WING_KINDS];
      const swBtns = pvList.map(w => {
        const sel = dyePreview.id === w.id;
        const eq = hasWing && curWingKind === w.id;
        const own = P.hasWingKind(sv, w.id);
        return `<button class="c2-pv-sw ${sel ? 'on' : ''} ${own ? 'cur' : ''}" data-pv="wingKind" data-k="${w.id}">
          <span class="c2-pv-wico sm" style="--pc:${w.color}">${w.icon}</span>
          <span>${w.name}</span>${eq ? '<em>裝備中</em>' : own ? '<em>已擁有</em>' : ''}
        </button>`;
      }).join('');

      $('c2-shop-body').innerHTML = `
        <div class="c2-pv-dock-wrap">
          <div id="c2-pv-rot-hint" class="c2-pv-rot-hint">👆 左右拖曳角色可 360° 旋轉查看翅膀</div>
          <div class="c2-pv-dock">
            <div class="c2-pv-modes">
              <button class="c2-pv-mode" data-pv="hair" data-k="${curHair}">💇 髮色</button>
              <button class="c2-pv-mode on" disabled>🪽 翅膀款</button>
              <button class="c2-pv-mode" data-pv="wing" data-k="${curWing}" ${wingDyeable ? '' : 'disabled title="只有冰晶之翼可以染色"'}>🎨 染色</button>
            </div>
            <div class="c2-pv-swlist wkind" style="grid-template-columns:repeat(${pvList.length},minmax(0,1fr))">${swBtns}</div>
            <button class="c2-pv-back" data-c2="cancelPreview">← 返回商城</button>
          </div>
        </div>`;
      return;
    }

    const isWing = dyePreview.type === 'wing';
    const col = isWing ? (P.WING_COLORS[dyePreview.id] || P.WING_COLORS.ice) : (P.HAIR_COLORS[dyePreview.id] || P.HAIR_COLORS.sky);
    const price = isWing ? P.wingDyePrice() : P.hairDyePrice();
    const curBal = BETA ? (sv.starCoins || 0) : sv.coins;
    const curIco = BETA ? UI_ICO.star : UI_ICO.coin;
    const curPoorTxt = BETA ? '星彩幣不足' : '金幣不足';
    const isOwned = BETA ? (isWing ? P.isWingColorOwned(sv, col.id) : P.isHairColorOwned(sv, col.id)) : false;
    const isCur = isWing ? (hasWing && wingDyeable && curWing === col.id) : (curHair === col.id);
    const canBuy = !isCur && (!isWing || (hasWing && wingDyeable)) && (isOwned || curBal >= price);
    const swBg = isWing
      ? `linear-gradient(135deg,${col.frame},${col.pane} 48%,${col.deep})`
      : `linear-gradient(135deg,${col.pal[2]},${col.pal[1]} 55%,${col.pal[0]})`;
    const pvTitle = isWing ? `${col.name}翅膀` : `${col.name}髮色`;
    const buyBtn = isCur
      ? `<button class="c2-pv-buy cur" disabled>✅ 使用中</button>`
      : (isWing && !hasWing)
        ? `<button class="c2-pv-buy lock" disabled>🔒 拿到翅膀後可買</button>`
        : (isWing && !wingDyeable)
          ? `<button class="c2-pv-buy lock" disabled>🔒 僅限冰晶之翼</button>`
          : isOwned
            ? `<button class="c2-pv-buy use" data-act="${isWing ? 'dyeWing' : 'dyeHair'}" data-k="${col.id}">✨ 免費切換</button>`
            : `<button class="c2-pv-buy ${canBuy ? '' : 'poor'}" data-act="${isWing ? 'dyeWing' : 'dyeHair'}" data-k="${col.id}" ${canBuy ? '' : 'disabled'}>${curIco}<b>${price}</b> ${canBuy ? '購買' : curPoorTxt}</button>`;

    $('c2-shop-head').innerHTML = `
      <div class="c2-pv-bar">
        <div class="c2-pv-info">
          <i class="c2-swatch ${isWing ? 'crystal' : ''}" style="background:${swBg}"></i>
          <div class="c2-pv-txt">
            <b>👀 預覽中：${escHtml(pvTitle)}</b>
            <small>${isWing && !hasWing ? `試穿一般冰晶之翼（尚未獲得翅膀，不扣${BETA ? '星彩幣' : '金幣'}）` : `試穿預覽中・不會扣${BETA ? '星彩幣' : '金幣'}也不會存檔`}</small>
          </div>
        </div>
        <div class="c2-pv-acts">
          <div class="shop-coins${BETA ? ' star' : ''}">${curIco}<b>${fmtNum(curBal)}</b></div>
          <button class="c2-pv-btn flip" data-c2="flipPreview">${dyePreview.backView ? '🔄 轉正面' : '🔄 轉背面'}</button>
          ${buyBtn}
          <button class="c2-pv-btn cancel" data-c2="cancelPreview">取消預覽</button>
          <button class="c2-x bigx" data-c2="closeShop" title="關閉商城">✕</button>
        </div>
      </div>`;

    const list = isWing ? P.WING_COLOR_LIST : P.HAIR_COLOR_LIST;
    const swBtns = list.map(c => {
      const sel = dyePreview.id === c.id;
      const isActive = isWing ? (hasWing && wingDyeable && curWing === c.id) : (curHair === c.id);
      const owned = BETA ? (isWing ? P.isWingColorOwned(sv, c.id) : P.isHairColorOwned(sv, c.id)) : false;
      const bg = isWing
        ? `linear-gradient(135deg,${c.frame},${c.pane} 48%,${c.deep})`
        : `linear-gradient(135deg,${c.pal[2]},${c.pal[1]} 55%,${c.pal[0]})`;
      return `<button class="c2-pv-sw ${sel ? 'on' : ''} ${isActive ? 'cur' : ''}" data-pv="${dyePreview.type}" data-k="${c.id}">
        <i class="c2-swatch ${isWing ? 'crystal' : ''}" style="background:${bg}"></i>
        <span>${c.name}</span>${isActive ? '<em>使用中</em>' : owned ? '<em>已擁有</em>' : ''}
      </button>`;
    }).join('');

    $('c2-shop-body').innerHTML = `
      <div class="c2-pv-dock-wrap">
        <div id="c2-pv-rot-hint" class="c2-pv-rot-hint">👆 左右拖曳角色可 360° 旋轉查看${isWing ? '翅膀' : '髮色'}</div>
        <div class="c2-pv-dock">
          <div class="c2-pv-modes">
            <button class="c2-pv-mode ${!isWing ? 'on' : ''}" data-pv="hair" data-k="${curHair}" ${!isWing ? 'disabled' : ''}>💇 髮色</button>
            <button class="c2-pv-mode" data-pv="wingKind" data-k="${P.SHOP_WING_KINDS[0]?.id || 'tech'}">🪽 翅膀款</button>
            <button class="c2-pv-mode ${isWing ? 'on' : ''}" data-pv="wing" data-k="${curWing}" ${isWing || !wingDyeable ? 'disabled' : ''}>🎨 染色</button>
          </div>
          <div class="c2-pv-swlist ${isWing ? 'wing6' : 'hair8'}">${swBtns}</div>
          <button class="c2-pv-back" data-c2="cancelPreview">← 返回商城</button>
        </div>
      </div>`;
    return;
  }

  // 商品詳情模式（照 shop_item.png）
  if (camp2ShopDetail) {
    renderCamp2ShopDetail();
    return;
  }

  // 商城主畫面頂部列（照 shop_main.png）
  $('c2-shop-head').innerHTML = `
    <div class="c2-sh-left"><span class="c2-p-title">✦ 勇者商城 ✦</span><span class="shop-ch">第 ${set} 章・${P.SET_NAME[set - 1]}</span></div>
    <div class="c2-sh-right">
      <div class="c2-sh-cap coin">${UI_ICO.coin}<b>${fmtNum(sv.coins)}</b></div>
      <div class="c2-sh-cap gem">${UI_ICO.gem}<b>${fmtNum(sv.stones)}</b></div>
      ${BETA ? `<div class="c2-sh-cap star" title="星彩幣">${UI_ICO.star}<b>${fmtNum(sv.starCoins || 0)}</b></div>` : ''}
      <button class="c2-x bigx" data-c2="closeShop" title="關閉商城">✕</button>
    </div>`;

  const unownedWings = P.SHOP_WING_KINDS.filter(w => !P.hasWingKind(sv, w.id)).length;
  const unownedPets = sv.petPicked ? P.PET_LIST.filter(p => !(sv.pets || []).includes(p.id)).length : 0;
  const shTabs = [
    ['all', '⭐', '推薦', ''],
    ['gear', '⚔️', '裝備', set >= 2 ? 'NEW' : ''],
    ['wing', '🪽', '翅膀', unownedWings ? `${unownedWings}` : ''],
    ['pet', '🐾', '寵物', unownedPets ? `${unownedPets}` : ''],
    ['dye', '👑', '外觀', ''],
    ['sup', '🧪', '補給', left > 0 ? `剩${left}` : ''],
  ];
  const tabsEl = $('c2-shop-tabs');
  if (tabsEl) {
    tabsEl.innerHTML = shTabs.map(([id, ico, lb, bd]) => `<button data-st="${id}" class="${tab === id ? 'on' : ''}"><span class="c2-st-ic">${ico}</span><span class="c2-st-lb">${lb}</span>${bd ? `<em class="c2-st-bd ${bd === 'NEW' ? 'new' : ''}">${bd}</em>` : ''}</button>`).join('');
  }

  const wingCardHtml = (wk) => {
    const aw = !!sv.wingAwakened;
    const tbl = aw ? P.WING_AFFIXES_AWAKENED : P.WING_AFFIXES;
    const own = P.hasWingKind(sv, wk.id);
    const eq = hasWing && curWingKind === wk.id;
    const can = P.canBuyWing(sv, wk.id);
    const ma = wk.mainAffix && tbl[wk.mainAffix] ? tbl[wk.mainAffix] : null;
    const mainTag = ma ? `${ma.name} +${ma.min}~${ma.max}${ma.unit}` : '隨機詞條';
    const ribbon = eq ? '<span class="c2-srib owned">裝備中</span>'
      : own ? '<span class="c2-srib have">已擁有</span>'
      : '<span class="c2-srib new">新品</span>';
    const actBtn = eq
      ? `<button class="c2-sbuy pet-sc-btn cur" disabled>裝備中</button>`
      : own
        ? `<button class="c2-sbuy pet-sc-btn use" data-act="equipWing" data-k="${wk.id}">換上</button>`
        : !sv.wingGot
          ? `<button class="c2-sbuy pet-sc-btn poor" disabled>需冰晶</button>`
          : `<button class="c2-sbuy pet-sc-btn ${can ? '' : 'poor'}" data-act="buyWing" data-k="${wk.id}" ${can ? '' : 'disabled'}>${can ? '購買' : '金幣不足'}</button>`;
    return `<div class="c2-scard-v2 wing-scard ${eq ? 'active' : own ? 'owned' : can ? '' : 'cant-buy'}" data-wkind="${wk.id}" data-detail-kind="wing" data-detail-id="${wk.id}" style="--pc:${wk.color}">
      ${ribbon}
      <button class="c2-scard-pv" data-pv="wingKind" data-k="${wk.id}" title="3D 試穿預覽">👀 試穿</button>
      <div class="c2-scard-art">${c2WingArtSvg(wk)}<div class="c2-scard-ring"></div></div>
      <div class="c2-scard-nm">${aw ? `覺醒・${wk.name}` : wk.name}</div>
      <div class="c2-scard-sub">${mainTag}</div>
      <div class="c2-scard-foot">
        <span class="c2-scard-price">${UI_ICO.coin}<b>${fmtNum(wk.price)}</b></span>
        ${actBtn}
      </div>
    </div>`;
  };

  const petCardHtml = (p) => {
    const own = (sv.pets || []).includes(p.id), act = sv.activePet === p.id, can = sv.petPicked && !own && sv.coins >= p.price;
    const ribbon = act ? '<span class="c2-srib owned">出戰中</span>'
      : own ? '<span class="c2-srib have">已擁有</span>'
      : p.id === 'stardrake' ? '<span class="c2-srib hot">熱賣</span>'
      : !p.starter ? '<span class="c2-srib new">新品</span>' : '<span class="c2-srib new">人氣</span>';
    const actBtn = act
      ? `<button class="c2-sbuy pet-sc-btn cur" disabled>出戰中</button>`
      : own
        ? `<button class="c2-sbuy pet-sc-btn use" data-act="equipPet" data-k="${p.id}">切換</button>`
        : !sv.petPicked
          ? `<button class="c2-sbuy pet-sc-btn poor" disabled>未解鎖</button>`
          : `<button class="c2-sbuy pet-sc-btn ${can ? '' : 'poor'}" data-act="buyPet" data-k="${p.id}" ${can ? '' : 'disabled'}>${can ? '購買' : '金幣不足'}</button>`;
    return `<div class="c2-scard-v2 pet-scard ${act ? 'active' : own ? 'owned' : can ? '' : 'cant-buy'}" data-detail-kind="pet" data-detail-id="${p.id}" style="--pc:${p.color}">
      ${ribbon}
      <button class="c2-scard-pv" data-pv="pet" data-k="${p.id}" title="3D 預覽">👀 試穿</button>
      <div class="c2-scard-art"><div class="c2-pet-orb" style="--pc:${p.color}">${p.icon}</div><div class="c2-scard-ring"></div></div>
      <div class="c2-scard-nm">${p.name}</div>
      <div class="c2-scard-sub">${p.tag}</div>
      <div class="c2-scard-foot">
        <span class="c2-scard-price">${UI_ICO.coin}<b>${fmtNum(p.price)}</b></span>
        ${actBtn}
      </div>
    </div>`;
  };

  const supCardsHtml = () => `
    <div class="c2-scard-v2 sup-scard ${canStone ? '' : 'cant-buy'}" data-detail-kind="sup" data-detail-id="stone" style="--pc:#56c2ff">
      <span class="c2-srib hot">每日限量</span>
      <div class="c2-scard-art"><div class="c2-sup-orb gem">${UI_ICO.gem}</div><div class="c2-scard-ring"></div></div>
      <div class="c2-scard-nm">強化石</div>
      <div class="c2-scard-sub">今日剩 ${left}/${P.DAY.stoneLimit}・武器 +7 起發光</div>
      <div class="c2-scard-foot">
        <span class="c2-scard-price">${UI_ICO.coin}<b>${fmtNum(stPrice)}</b></span>
        <button class="c2-sbuy ${canStone ? '' : 'poor'}" data-act="stone" ${canStone ? '' : 'disabled'}>${left <= 0 ? '已售完' : canStone ? '購買' : '不足'}</button>
      </div>
    </div>
    <div class="c2-scard-v2 sup-scard ${canPot ? '' : 'cant-buy'}" data-detail-kind="sup" data-detail-id="potion" style="--pc:#ff6b98">
      <span class="c2-srib new">戰鬥必備</span>
      <div class="c2-scard-art"><div class="c2-sup-orb pot">${UI_ICO.pot}</div><div class="c2-scard-ring"></div></div>
      <div class="c2-scard-nm">回復血罐</div>
      <div class="c2-scard-sub">持有 ${pots}/${P.POTION.maxCarry}・補 ${Math.round(P.POTION.healPct * 100)}% 血</div>
      <div class="c2-scard-foot">
        <span class="c2-scard-price">${UI_ICO.coin}<b>${fmtNum(potPrice)}</b></span>
        <button class="c2-sbuy ${canPot ? '' : 'poor'}" data-act="potion" ${canPot ? '' : 'disabled'}>${potFull ? '已帶滿' : canPot ? '購買' : '不足'}</button>
      </div>
    </div>`;

  let h = '';
  if (tab === 'all') {
    // 推薦頁：優先展示精選翅膀＋寵物（對齊 shop_main.png），往下可逛補給與本章裝備
    const featWings = [P.WING_KINDS.star, P.WING_KINDS.dragon].filter(Boolean);
    const featPets = [P.PETS.starling, P.PETS.stardrake].filter(Boolean);
    h += `<div class="c2-shop-v2-grid">`;
    h += wingCardHtml(featWings[0]);
    h += petCardHtml(featPets[0]);
    h += wingCardHtml(featWings[1]);
    h += petCardHtml(featPets[1]);
    h += `</div>`;
    h += `<div class="c2-sh-sec">🧪 冒險補給 <small>點卡片看詳情</small></div><div class="c2-shop-v2-grid">${supCardsHtml()}</div>`;
    const bestGear = P.shopItems(sv.stage).map((it, i) => ({ it, i })).filter(x => x.it.rarity >= 1);
    if (bestGear.length) {
      h += `<div class="c2-sh-sec">⚔️ 第 ${set} 章精良裝備</div><div class="c2-shop-v2-grid">`;
      for (const { it, i } of bestGear) {
        const price = P.itemPrice(it), can = sv.coins >= price, st = P.itemStats(it, sv.cls);
        const sub = Object.entries(st).map(([k, v]) => `${P.statLabel[k]}+${v}`).join('・');
        h += `<div class="c2-scard-v2 r${it.rarity} ${can ? '' : 'cant-buy'}" data-detail-kind="gear" data-detail-id="${i}" style="--pc:#68b3ff">
          <span class="c2-srib new">精良</span>
          <div class="c2-scard-art"><div class="c2-gear-orb r${it.rarity}">${ic[it.slot]}</div><div class="c2-scard-ring"></div></div>
          <div class="c2-scard-nm">${P.itemName(it, sv.cls)}</div>
          <div class="c2-scard-sub">${sub}</div>
          <div class="c2-scard-foot">
            <span class="c2-scard-price">${UI_ICO.coin}<b>${fmtNum(price)}</b></span>
            <button class="c2-sbuy ${can ? '' : 'poor'}" data-act="buy" data-k="${i}" ${can ? '' : 'disabled'}>${can ? '購買' : '不足'}</button>
          </div>
        </div>`;
      }
      h += `</div>`;
    }
  } else if (tab === 'wing') {
    if (!sv.wingGot) {
      h += `<div class="pet-shop-lock wing-shop-lock">🔒 需先打倒第 2 章 Boss（第 ${P.WING_STAGE} 關）獲得「冰晶之翼」後，才能購買其他翅膀！（可先點卡片或「👀 試穿」預覽外觀）</div>`;
    }
    h += `<div class="c2-shop-v2-grid">${P.SHOP_WING_KINDS.map(wingCardHtml).join('')}</div>`;
  } else if (tab === 'pet') {
    if (!sv.petPicked) {
      h += `<div class="pet-shop-lock">🔒 首次打倒第 1 章 Boss（第 ${P.PET_STAGE} 關）免費領取第一隻寵物後，即可在此購買更多小夥伴！</div>`;
    }
    h += `<div class="c2-shop-v2-grid">${P.PET_LIST.map(petCardHtml).join('')}</div>`;
  } else if (tab === 'sup') {
    h += `<div class="c2-shop-v2-grid">${supCardsHtml()}</div>`;
  } else if (tab === 'gear') {
    h += `<div class="c2-sh-sec">⚔️ ${P.SET_NAME[set - 1]}裝備商店 <small>第 ${set} 章普通與精良裝備（點卡片看詳情）</small></div>`;
    h += `<div class="c2-shop-v2-grid">`;
    P.shopItems(sv.stage).forEach((it, i) => {
      const price = P.itemPrice(it), can = sv.coins >= price, st = P.itemStats(it, sv.cls);
      const sub = Object.entries(st).map(([k, v]) => `${P.statLabel[k]}+${v}`).join('・');
      const eqCur = sv.equip[it.slot];
      const isBetter = itemScore({ ...it, plus: P.inheritPlus(eqCur, it) }) > itemScore(eqCur);
      const ribbon = isBetter ? '<span class="c2-srib owned">▲ 更強</span>' : it.rarity >= 1 ? '<span class="c2-srib new">精良</span>' : '';
      h += `<div class="c2-scard-v2 r${it.rarity} ${can ? '' : 'cant-buy'}" data-detail-kind="gear" data-detail-id="${i}" style="--pc:${it.rarity >= 1 ? '#68b3ff' : '#c0a8f0'}">
        ${ribbon}
        <div class="c2-scard-art"><div class="c2-gear-orb r${it.rarity}">${ic[it.slot]}</div><div class="c2-scard-ring"></div></div>
        <div class="c2-scard-nm">${P.itemName(it, sv.cls)}</div>
        <div class="c2-scard-sub">${P.RARITY_NAME[it.rarity]} ${P.SLOT_NAME[it.slot]}・${sub}</div>
        <div class="c2-scard-foot">
          <span class="c2-scard-price">${UI_ICO.coin}<b>${fmtNum(price)}</b></span>
          <button class="c2-sbuy ${can ? '' : 'poor'}" data-act="buy" data-k="${i}" ${can ? '' : 'disabled'}>${can ? '購買' : '不足'}</button>
        </div>
      </div>`;
    });
    h += `</div>`;
  } else if (tab === 'dye') {
    const dyeIco = BETA ? UI_ICO.star : UI_ICO.coin;
    const hairPrice = P.hairDyePrice(), wingPrice = P.wingDyePrice();
    const hairBtns = P.HAIR_COLOR_LIST.map(c => {
      const isCur = curHair === c.id;
      const isOwned = BETA && P.isHairColorOwned(sv, c.id);
      return `<button class="c2-dye-btn ${isCur ? 'cur' : ''} ${isOwned ? 'owned' : ''}" data-pv="hair" data-k="${c.id}">
        <i class="c2-swatch" style="background:linear-gradient(135deg,${c.pal[2]},${c.pal[1]} 55%,${c.pal[0]})"></i>
        <span>${c.name}</span>${isCur ? '<em>使用中</em>' : isOwned ? '<em>已擁有</em>' : '<em class="pv">👀 試穿</em>'}
      </button>`;
    }).join('');
    const wingDyeLockedNonIce = hasWing && !wingDyeable;
    const wingBtns = P.WING_COLOR_LIST.map(c => {
      const isCur = hasWing && wingDyeable && curWing === c.id;
      const isOwned = BETA && P.isWingColorOwned(sv, c.id);
      return `<button class="c2-dye-btn ${isCur ? 'cur' : ''} ${isOwned ? 'owned' : ''} ${wingDyeLockedNonIce ? 'disabled' : ''}" data-pv="wing" data-k="${c.id}" ${wingDyeLockedNonIce ? 'disabled' : ''}>
        <i class="c2-swatch crystal" style="background:linear-gradient(135deg,${c.frame},${c.pane} 48%,${c.deep})"></i>
        <span>${c.name}</span>${wingDyeLockedNonIce ? '<em>🔒 鎖定</em>' : isCur ? '<em>使用中</em>' : isOwned ? '<em>已擁有</em>' : '<em class="pv">👀 試穿</em>'}
      </button>`;
    }).join('');
    h += `<div class="c2-sh-sec">👑 星光造型沙龍 <small>${BETA ? '純外觀零數值・使用 ✨ 星彩幣購買（已擁有款式免費切換）' : '點任一顏色即可免費 3D 試穿預覽，滿意再購買'}</small></div>`;
    h += `<div class="c2-sh-dyes">
      <div class="c2-dye-card">
        <div class="c2-dye-head"><b>💇 染髮沙龍</b><span class="c2-price${BETA ? ' star' : ''}">${dyeIco}${hairPrice} / ${BETA ? '款' : '次'}</span></div>
        <div class="c2-dye-grid">${hairBtns}</div>
      </div>
      <div class="c2-dye-card ${!hasWing || wingDyeLockedNonIce ? 'locked' : ''}" data-dye-sec="wing">
        <div class="c2-dye-head"><b>🪽 翅膀染色</b><span class="c2-price${BETA ? ' star' : ''}">${dyeIco}${wingPrice} / ${BETA ? '款' : '次'}</span></div>
        ${!hasWing
          ? `<div class="c2-wing-lock compact"><span>🔒 尚未獲得翅膀（第 ${P.WING_STAGE} 關解鎖後才能購買）</span><small>點下方色塊可先試穿預覽一般冰晶之翼！</small></div>`
          : wingDyeLockedNonIce
            ? `<div class="c2-wing-lock compact"><span>🔒 只有冰晶之翼可以染色</span><small>目前裝備「${escHtml(P.wingKindInfo(sv.equip.wing).name)}」顏色固定，請先在裝備頁換回冰晶之翼</small></div>`
            : ''}
        <div class="c2-dye-grid wing6">${wingBtns}</div>
      </div>
    </div>`;
  }
  $('c2-shop-body').innerHTML = h;
}
// 進階轉職區塊：Lv20 選路線（一轉）、Lv35 二轉、可免費改路線
function advBlock() {
  const t = P.advTier(sv), paths = P.ADV[sv.cls];
  let h = `<div class="sec">⭐ 進階轉職</div>`;
  if (t === 0) {
    const ok = sv.level >= P.ADV_LV[0];
    h += `<small style="color:#ddd0ff">${ok ? '可以轉職了！選一條路線（之後可以免費改）' : `Lv.${P.ADV_LV[0]} 可以轉職（還差 ${P.ADV_LV[0] - sv.level} 級）`}</small><div class="advcards">`;
    for (const [id, a] of Object.entries(paths))
      h += `<div class="advcard" style="--c:${a.color}"><b>${a.icon} ${a.name[0]}</b><small>${a.tag}</small><small>${a.t[0].split('｜').join('<br>')}</small><small style="opacity:.75">二轉 ${a.name[1]}（Lv.${P.ADV_LV[1]}）：${a.t[1].split('｜').join('、')}</small>
        <button class="mini" data-act="adv" data-k="${id}" ${ok ? '' : 'disabled'}>${ok ? '轉職！' : '還不能'}</button></div>`;
    return h + '</div>';
  }
  const a = paths[sv.adv], other = Object.entries(paths).find(([id]) => id !== sv.adv);
  h += `<div class="advcard on" style="--c:${a.color}"><b>${a.icon} ${a.name[t - 1]}${t === 2 ? '（二轉）' : ''}</b>` + (t === 1 ? `<small>${a.t[0].split('｜').join('<br>')}</small>` : '') +
    (t === 2 ? `<small style="color:${a.color}">${a.t[1].split('｜').join('<br>')}</small><small>（一轉被動保留）${a.t[0].split('｜').filter(x => !x.startsWith('生命 +')).join('、')}</small>` : `<small style="opacity:.75">二轉 ${a.name[1]}（Lv.${P.ADV_LV[1]}）：${a.t[1].split('｜').join('、')}</small>`) + `</div>`;
  if (t === 1) h += `<div class="row"><div class="grow"><b>二轉：${a.name[1]}</b><small>${sv.level >= P.ADV_LV[1] ? '可以二轉了！' : `Lv.${P.ADV_LV[1]} 可以二轉（還差 ${P.ADV_LV[1] - sv.level} 級）`}</small></div><button class="mini" data-act="adv2" ${sv.level >= P.ADV_LV[1] ? '' : 'disabled'}>二轉！</button></div>`;
  h += `<div class="row"><div class="grow"><b>改走「${other[1].name[t - 1]}」路線</b><small>${other[1].tag}（免費，轉數保留）</small></div><button class="mini alt" data-act="adv" data-k="${other[0]}">改路線</button></div>`;
  return h;
}
function advCelebrate() {
  const a = P.ADV[sv.cls][sv.adv], c = a.color, pos = player.pos.clone();
  pillar(pos, c, { r: 1.3, h: 9, life: 1.4 }); ring(pos, c, 3.5, 0.6); ring(pos, '#ffffff', 2.4, 0.5); rise(pos, c, 30, 1.6); spiral(player.pos, c, 1.4, 1.4, 4); lightFlash(pos, c, 40, 0.8);
}
// 一鍵整理：配點＋換最強裝備（給懶得逛營地的孩子）
const itemScore = (it) => { if (!it) return 0; const s = P.itemStats(it, sv.cls); return (s.atk || 0) * 3 + (s.hp || 0) * 0.12 + (s.def || 0) * 2 + (s.crit || 0) * 2 + (s.skill || 0) * 1.5; };
function autoSort() {
  const n = P.autoStats(sv); let w = 0;
  for (const slot of P.SLOTS) {
    const old = sv.equip[slot];
    let best = null, bestPlus = 0, bestScore = itemScore(old);
    for (const it of sv.bag) {
      if (it.slot !== slot) continue;
      const plus = Math.max(it.plus, P.inheritPlus(old, it));
      const sc = itemScore({ ...it, plus });
      if (sc > bestScore) { best = it; bestPlus = plus; bestScore = sc; }
    }
    if (best) {
      if (bestPlus > best.plus) P.passPlus(old, best, bestPlus);
      sv.bag.splice(sv.bag.indexOf(best), 1);
      if (old) sv.bag.push(old);
      sv.equip[slot] = best;
      w++;
    }
  }
  const sk = P.autoSkills(sv);
  refreshCampPlayer(); toast(n || w || sk ? `整理好了！${n ? `配了 ${n} 點` : ''}${sk ? `　技能升了 ${sk} 級` : ''}${w ? `　換了 ${w} 件裝備` : ''}` : '已經是最好的了');
}
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const MAIN_WHY = {
  done: '全部 120 關都通關了！可以挑戰 Boss 或無盡練功',
  date: 'iPad 的日期好像被改過，請家長檢查日期',
  pvEnd: '搶先玩已經打到第 2 章最後了！可以無盡練功',
  cap: '今天的進度已經完成了，不能超前喔！可以無盡練功',
  bossTried: 'Boss 今天已經挑戰過了，明天再來（會有祝福）',
  bossTime: 'Boss 戰需要 9 分鐘以上，今天時間不夠，明天一開始就來打',
  time: '今天的戰鬥時間用完了',
};
function renderDaily() {     // 營地右下：進度、今日剩餘時間、出發／練功按鈕
  if (!sv) return;
  if (!TEST && P.rollDay(sv)) { P.save(sv); if (pvStale()) return; const k = P.behind(sv); toast(k > 1 ? `新的一天！你落後 ${k - 1} 關，今天可以補進度` : '新的一天！'); }
  const bl = TEST ? P.battleBase() : P.battleLeft(sv), cl = TEST ? P.DAY.camp : P.campLeft(sv);
  const cap = TEST ? P.STAGES : P.progressCap(sv), lag = TEST ? 0 : Math.max(0, cap - sv.cleared - 1);
  const ms = TEST ? { ok: sv.cleared < P.STAGES } : P.mainStatus(sv);
  const pvd = P.preview && sv.pv ? P.previewPlan(sv) : null;
  const prog = P.preview ? `<span class="ok">🎮 ${pvd && pvd.total ? `今天主線 <b>${pvd.done}/${pvd.total}</b>` : '假期搶先玩'}</span>` : sv.cleared >= P.STAGES
    ? '<span>🏆 全破</span>'
    : lag > 0
      ? `<span class="warn">📅 落後 <b>${lag}</b> 天</span>`
      : '<span class="ok">📅 進度剛好</span>';
  $('daily').innerHTML = `${prog}<span class="${bl < 60 ? 'warn' : ''}">⚔️ 戰鬥 <b>${mmss(bl)}</b></span><span class="${cl < 60 ? 'warn' : ''}">🛒 營地 <b>${mmss(cl)}</b></span>`
    + (P.preview ? `${pvd ? '<button type="button" id="pv-plan-btn">📋 今日任務</button>' : ''}` : !TEST && P.trial(sv) ? `<small>（試玩期：${sv.startDate.slice(5).replace('-', '/')} 開學後正式開始）</small>` : '');
  const go = $('b-go');
  const stLocked = studyMainLocked();
  go.classList.toggle('study-locked', stLocked);
  if (stLocked) {
    go.disabled = false;
    go.textContent = '📚 先完成今天的學習';
  } else {
    go.disabled = !ms.ok;
    const spCur = BETA ? P.specialStageOf(sv.stage) : null;
    const tag = P.isBossStage(sv.stage) ? ' 👑 Boss' : (spCur ? ` ${P.SPECIAL_META[spCur].icon}` : '');
    go.textContent = ms.ok ? `出發！第 ${sv.stage} 關${tag}` : (MAIN_WHY[ms.why] || '').split(/[，！]/)[0];
  }
  const coopBtn = $('b-coop');
  if (coopBtn) {
    const cst = myCoopStatus();
    const canNormalCoop = cst.bossOk;
    const canHelpCoop = !canNormalCoop && cst.cleared >= 8 && !cst.helpDone && !sv.dateWarn;
    if (canNormalCoop) {
      coopBtn.textContent = '👫 邀請一起打';
      coopBtn.classList.remove('hidden');
    } else if (canHelpCoop) {
      coopBtn.textContent = '🤝 幫隊友打 Boss';
      coopBtn.classList.remove('hidden');
    } else if (COOP_FORCE && !cst.helpDone) {
      coopBtn.textContent = '👫 邀請一起打';
      coopBtn.classList.remove('hidden');
    } else {
      coopBtn.classList.add('hidden');
    }
  }
  // BETA：每日特殊關卡營地入口（今天打完表上排定主線關卡、或家長今天加開一場時開放）
  const dspBox = $('daily-sp');
  if (dspBox) {
    if (!BETA) {
      dspBox.classList.add('hidden');
    } else {
      const ds = P.ensureDailySpecial(sv);
      const spId = P.dailySpecialType(sv);
      const realMs = P.mainStatus(sv);
      const upSp = !spId && realMs.ok ? P.upcomingSpecial(sv) : null;
      const showSp = spId || upSp;
      if (!showSp) {
        dspBox.classList.add('hidden');
      } else {
        const spMeta = P.SPECIAL_META[showSp];
        const canDsp = Boolean(spId) && !sv.dateWarn && bl > 0 && !stLocked;
        dspBox.classList.remove('hidden');
        $('dsp-info').textContent = `${spMeta.icon} ${spMeta.name}${ds.settled ? '・已領獎' : ''}`;
        const bDsp = $('b-daily-sp');
        bDsp.disabled = !canDsp;
        bDsp.classList.toggle('ready', canDsp && !ds.settled);
        bDsp.textContent = !spId ? '🌟 打完主線才開' : (bl <= 0 ? '⏰ 時間用完' : (ds.settled ? '🔁 練習重打' : '🌟 今日特殊關'));
      }
    }
  }
  // 練功：主線打不了（進度追上、Boss 今天打過、時間不夠打 Boss）才開
  const tr = $('train'), canTrain = !stLocked && sv.cleared >= 1 && !ms.ok && ms.why !== 'date' && bl > 0;
  tr.classList.toggle('hidden', sv.cleared < 1);
  if (sv.cleared >= 1) {
    $('t-stage').textContent = `最高 ${sv.bestWave || 0} 波`;
    $('b-train').disabled = !canTrain;
    $('b-train').textContent = canTrain ? '♾️ 無盡練功' : stLocked ? '♾️ 先完成學習' : '♾️ 打完主線才開';
  }
  // 全破後：Boss 挑戰（選 Boss＋星級）
  const done = sv.cleared >= P.STAGES;
  $('chal').classList.toggle('hidden', !done);
  if (done) {
    const st = BOSS_LIST[chalIdx], st0 = (sv.bossStar || {})[st] || 0;
    const cRec = sv.stageBest && sv.stageBest[P.stageBestKey(st, 'challenge', chalPick)];
    const bestTxt = cRec ? ` · 最佳：${cRec.grade} ${P.formatRatingTime(cRec.time)}` : '';
    $('c-name').innerHTML = `${st === P.STAGES ? DRAGON_STAR[chalPick].name : bossTitle(st)}<small>${'★'.repeat(st0)}${'☆'.repeat(3 - st0)}${bestTxt}</small>`;
    $('c-star').textContent = '★'.repeat(chalPick);
    $('b-chal').disabled = stLocked || bl < P.DAY.bossNeed;
  }
  $('camp').classList.toggle('locked', cl <= 0);
  if (BETA && HW.isActive()) HW.onTimerTick((TEST && !sv.__forceCampTimer) ? P.DAY.camp : P.campLeft(sv));
  if (BETA && campHomeEdit) {
    const ht = $('c2-home-timer');
    if (ht) {
      ht.textContent = `營地時間 ${mmss(cl)}`;
      ht.classList.toggle('warn', cl < 60);
    }
    if (cl <= 0) renderHomeTray();
  }
}
let uiConfirmCb = null;
function closeConfirmModal(runCancel = false) {
  const modal = $('ui-confirm-modal');
  if (modal) modal.classList.add('hidden');
  const cb = uiConfirmCb;
  uiConfirmCb = null;
  if (runCancel && cb && cb.onCancel) cb.onCancel();
}
function openConfirmModal(opts, onOk, onCancel) {
  const modal = $('ui-confirm-modal');
  if (!modal) {
    if (confirm(opts.fallback || opts.msg || opts.title || '確定？')) { if (onOk) onOk(); }
    else if (onCancel) onCancel();
    return;
  }
  modal.classList.toggle('enh', opts.cls === 'enh'); modal.classList.toggle('build', opts.cls === 'build'); modal.classList.toggle('name', opts.cls === 'name');
  const badgeEl = $('ui-cfm-badge');
  if (opts.badge) {
    badgeEl.textContent = opts.badge;
    badgeEl.className = `ui-cfm-badge ${opts.badgeCls || ''}`;
  } else {
    badgeEl.className = 'ui-cfm-badge hidden';
  }
  const icEl = $('ui-cfm-ic');
  icEl.className = `ui-cfm-ic ${opts.icCls || ''}`;
  icEl.innerHTML = opts.iconHtml || opts.icon || '✨';
  if (opts.icStyle) icEl.setAttribute('style', opts.icStyle);
  else icEl.removeAttribute('style');
  $('ui-cfm-title').textContent = opts.title || '確認購買';
  const itemEl = $('ui-cfm-item');
  if (opts.itemHtml) {
    itemEl.innerHTML = opts.itemHtml;
    itemEl.classList.remove('hidden');
  } else {
    itemEl.innerHTML = '';
    itemEl.classList.add('hidden');
  }
  $('ui-cfm-msg').innerHTML = opts.msgHtml || escHtml(opts.msg || '').replace(/\n/g, '<br>');
  const costEl = $('ui-cfm-cost');
  if (opts.costHtml) {
    costEl.innerHTML = opts.costHtml;
    costEl.classList.remove('hidden');
  } else {
    costEl.innerHTML = '';
    costEl.classList.add('hidden');
  }
  $('ui-confirm-cancel').textContent = opts.cancelText || '取消';
  const okBtn = $('ui-confirm-ok');
  okBtn.textContent = opts.okText || '確認購買';
  okBtn.className = `btn ui-cfm-btn ${opts.okCls || 'ok'}`;
  uiConfirmCb = { onOk, onCancel, outsideNone: Boolean(opts.outsideNone) };
  modal.classList.remove('hidden');
}
$('ui-confirm-ok').addEventListener('click', () => {
  const cb = uiConfirmCb;
  uiConfirmCb = null;
  $('ui-confirm-modal').classList.add('hidden');
  if (cb && cb.onOk) cb.onOk();
});
$('ui-confirm-cancel').addEventListener('click', () => closeConfirmModal(true));
const dismissConfirm = () => closeConfirmModal(!(uiConfirmCb && uiConfirmCb.outsideNone));   // 有些視窗的「取消鈕」也是一個動作，點外面不可以當成按了它
$('ui-confirm-modal').addEventListener('click', (ev) => {
  if (ev.target === $('ui-confirm-modal')) dismissConfirm();
});
addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && $('ui-confirm-modal') && !$('ui-confirm-modal').classList.contains('hidden')) {
    dismissConfirm();
  }
  if (ev.key === 'Escape' && $('daily-sp-modal') && !$('daily-sp-modal').classList.contains('hidden')) {
    closeDailySpecialModal(true);
  }
});

// ================= BETA：每日特殊關卡視窗 =================
function openDailySpecialModal() {
  if (!BETA || !sv) return false;
  const modal = $('daily-sp-modal');
  if (!modal) return false;
  const ds = P.ensureDailySpecial(sv);
  const spId = P.dailySpecialType(sv);
  if (!spId) return false;
  const meta = P.SPECIAL_META[spId] || P.SPECIAL_META.crystal;
  const stNum = P.dailySpecialStage(sv);
  const ch = P.chapterOf(stNum);
  const pool = P.dailyPoolInfo(sv);
  const isPrac = !!ds.settled;

  $('dsp-badge').textContent = isPrac ? '🔁 今日特殊關卡・練習重打' : '🌟 今日特殊關卡';
  $('dsp-badge').classList.toggle('prac', isPrac);
  $('dsp-ic').textContent = meta.icon;
  $('dsp-title').textContent = meta.name;
  $('dsp-sub').textContent = `第 ${ch} 章・${P.CHAPTER_NAMES[ch - 1]}強度（第 ${stNum} 關）｜${ds.addedByParent ? '家長今日加開' : '主線排定特殊關卡'}`;
  $('dsp-desc').textContent = meta.intro;

  if (isPrac) {
    $('dsp-rewards').innerHTML = '<div class="dsp-prac-warn">⚠️ 今日獎勵已經領取！<br>本次為<b>練習重打模式</b>，過關或失敗均<b>無任何獎勵</b>（仍計入今日戰鬥時間）。</div>';
    $('dsp-notice').textContent = '想繼續賺經驗／金幣／裝備，可改去刷「♾️ 無盡練功」！';
    $('dsp-go').textContent = '🔁 練習重打（無獎勵）';
  } else {
    const puzBonus = spId === 'puzzle' ? `＋門後寶箱加碼 +${P.PUZZLE_CHEST_BONUS_STARS}` : '';
    const shadowBonus = spId === 'shadow' ? `（Lv2 +${P.SHADOW_LEVEL_BONUS_STARS[2]}／Lv3 +${P.SHADOW_LEVEL_BONUS_STARS[3]}）` : '';
    $('dsp-rewards').innerHTML = `
      <div class="dsp-rw-row"><span>✨ 星彩幣</span><b>過關 ${P.DAILY_SPECIAL_STAR_COINS[1]}～${P.DAILY_SPECIAL_STAR_COINS[3]}${puzBonus}${shadowBonus}（失敗保底 10）</b></div>
      <div class="dsp-rw-row"><span>💎 強化石</span><b>過關 2 顆・3 星 3 顆（今日剩餘上限 ${pool.stonesLeft}/${pool.stoneCap}）</b></div>
      <div class="dsp-rw-row"><span>🪙 經驗／幣</span><b>過關 35%・失敗 15%（與無盡共用上限池）</b></div>`;
    $('dsp-notice').textContent = `每天只有第一次結算給獎勵（不掉裝備），之後可練習重打但無獎勵；戰鬥時間照常計入每日 ${P.battleBase() / 60} 分鐘。`;
    $('dsp-go').textContent = '⚔️ 現在打';
  }
  const bl = TEST ? P.DAY.battle : P.battleLeft(sv);
  $('dsp-go').disabled = bl <= 0 || studyMainLocked();
  $('dsp-endless').disabled = bl <= 0 || sv.cleared < 1 || Boolean(sv.dateWarn) || P.mainStatus(sv).ok || studyMainLocked();
  modal.classList.remove('hidden');
  return true;
}
function closeDailySpecialModal(markShown = true) {
  const modal = $('daily-sp-modal');
  if (modal) modal.classList.add('hidden');
  if (markShown && BETA && sv) {
    const ds = P.ensureDailySpecial(sv);
    ds.popupShown = true;
    if (!TEST) P.save(sv);
  }
}
function maybeAutoDailySpecialPopup(fromMainFinish = false) {
  if (!BETA || !sv || demoBak || state !== 'camp') return false;
  if (P.preview && P.mainStatus(sv).ok) return false;   // 搶先玩：當天主線還沒打完先不跳，免得以為主線結束了
  const ds = P.ensureDailySpecial(sv);
  const spId = P.dailySpecialType(sv);
  if (!spId) return false;
  if (TEST && !fromMainFinish && !ds.addedByParent && !sv.__allowDailyPopup) return false;
  const bl = TEST ? P.DAY.battle : P.battleLeft(sv);
  if (sv.dateWarn || bl <= 0) return false;
  if (ds.settled || ds.popupShown) return false;
  return openDailySpecialModal();
}
$('dsp-go')?.addEventListener('click', () => {
  if (!BETA || !sv) return;
  const spId = P.dailySpecialType(sv);
  if (!spId) return;
  closeDailySpecialModal(true);
  startStage({ special: spId });
});
$('dsp-endless')?.addEventListener('click', () => {
  closeDailySpecialModal(true);
  startStage({ endless: true });
});
$('dsp-close')?.addEventListener('click', () => closeDailySpecialModal(true));
$('daily-sp-modal')?.addEventListener('click', (ev) => {
  if (ev.target === $('daily-sp-modal')) closeDailySpecialModal(true);
});
$('b-daily-sp')?.addEventListener('click', () => {
  if (!BETA || !sv) return;
  openDailySpecialModal();
});

// 強化演出：八聲「登」由慢到快，每一聲亮一顆燈、圖示震一下，最後才揭曉結果；期間背景音樂調小聲，結果音放完再恢復
let enhDuck = 0, statWarned = false;
const ENH_STAR = '<svg viewBox="0 0 24 24"><path d="M12 1.8l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.6l-6.3 3.6 1.5-7.1L1.8 9.2 9 8.4z"/></svg>';
const ENH_CIRCLE = `<svg class="enh-mc" viewBox="0 0 200 200"><g fill="none" stroke="currentColor"><circle cx="100" cy="100" r="96" stroke-width="1.5"/><circle cx="100" cy="100" r="80" stroke-width="1"/><circle cx="100" cy="100" r="60" stroke-width="2"/><rect x="43.5" y="43.5" width="113" height="113" stroke-width="1.3"/><rect x="43.5" y="43.5" width="113" height="113" stroke-width="1.3" transform="rotate(45 100 100)"/><circle cx="100" cy="100" r="70" stroke-width="5" stroke-dasharray="2 9" opacity=".7"/></g></svg>`;
const enhCells = (n, k, pop) => n > 1 ? `<div class="enh-cells">${Array.from({ length: n }, (_, i) => `<i class="${i < k ? 'on' : ''}${pop && i === k - 1 ? ' pop' : ''}">${ENH_STAR}</i>`).join('')}</div>` : '';
// 強化前後能力差（確認窗與結果畫面共用）
function enhStatRows(it, from, to) {
  const a = P.itemStats({ ...it, plus: from }, sv.cls), b = P.itemStats({ ...it, plus: to }, sv.cls);
  return `<div class="enh-stats">${Object.keys(b).map(k => `<span>${P.statLabel[k]} ${a[k] || 0}<em>➜</em><b>${b[k]}</b></span>`).join('')}</div>`;
}
// res()：揭曉當下呼叫（音效、存檔後的畫面更新），回傳 { cls, title, html } 顯示在法陣下方；點一下可提早關
function playEnhance(ic, it, res) {
  const el = $('enh-show'), at = AU.ENH_AT, end = AU.ENH_END;
  el.innerHTML = `<div class="enh-stage r${it.rarity}" style="--end:${end}s"><div class="enh-ring"><div class="enh-rays"></div><div class="enh-glow"></div>${ENH_CIRCLE}${at.map((t, i) => `<i class="enh-lamp" style="--a:${i * 45}deg;--d:${t}s">${ENH_STAR}</i>`).join('')}<div class="enh-ic" style="animation:${at.map((t, i) => `enhHit ${((at[i + 1] || end) - t).toFixed(2)}s ease-out ${t}s`).join()}">${ic}</div></div><div class="enh-res"><h3>強化中…</h3></div></div>`;
  el.classList.remove('hidden'); AU.sfx('enhanceRoll');
  const my = ++enhDuck; AU.duck(true); setTimeout(() => { if (my === enhDuck && state !== 'paused') AU.duck(false); }, end * 1000 + 1300);
  setTimeout(() => {
    const close = () => { if (my !== enhDuck) return; el.classList.add('hidden'); el.onclick = null; el.innerHTML = ''; };
    if (state !== 'camp') { close(); return; }
    const r = res(), st = el.firstElementChild;
    st.classList.add('done', r.cls); st.querySelector('.enh-ic').style.animation = '';
    st.querySelector('.enh-res').innerHTML = `<h3>${r.title}</h3>${r.html}`;
    setTimeout(() => { el.onclick = close; }, 350); setTimeout(close, r.cls === 'up' ? 2200 : 1700);
  }, end * 1000);
}
function campAction(act, k, n) {
  const C = CLASSES[sv.cls];
  if (!TEST && P.campLeft(sv) <= 0 && act !== 'wear' && act !== 'auto' && act !== 'petName' && act !== 'equipPet' && act !== 'equipWing' && act !== 'equipTitle' && act !== 'equipAura') { toast('今天的營地時間用完了'); return; }
  const finish = () => { if (!TEST) P.save(sv); renderCamp(); refreshGearTipIfOpen(); refreshSkillTipIfOpen(); };
  if (act === 'stat') {
    const add = () => { const m = Math.min(+n, sv.statPts); sv.stats[k] += m; sv.statPts -= m; };
    const main = P.mainStat(sv.cls), bad = main === 'str' ? 'int' : 'str';
    if (k === bad && !statWarned) {   // 點到別的職業的屬性：提醒一次，還是可以點
      openConfirmModal({
        badge: '小提醒', iconHtml: '💡', title: `${P.STATS[bad].name}比較適合${main === 'str' ? '法師' : '劍士'}`,
        msg: `你是${main === 'str' ? '劍士' : '法師'}，點「${P.STATS[main].name}」會更強。\n還是要點${P.STATS[bad].name}嗎？（之後可以免費重置）`,
        cancelText: '先不要', okText: '還是要點',
      }, () => { statWarned = true; add(); finish(); });
      return;
    }
    add();
  }
  else if (act === 'build') {
    const b = P.planBuild(sv), nm = (id) => SKILL_DEFS[id].name.replace('<br>', '');
    const rows = (l) => l.map(([t, x, y]) => `<span>${t} ${x}<em>➜</em><b class="${y > x ? 'up' : y < x ? 'dn' : ''}">${y}</b></span>`).join('');
    const st = Object.keys(P.STATS).map(id => [P.STATS[id].name, sv.stats[id], b.stats[id]]), sk = P.SKILL_IDS[sv.cls].map(id => [nm(id), P.skLv(sv, id), P.skLv({ ...sv, sl: b.sl }, id)]);
    const chg = (l) => l.filter(([, x, y]) => x !== y);
    if (!chg(st).length && !chg(sk).length) { toast('已經是推薦的配法了！'); return; }
    openConfirmModal({
      cls: 'build', badge: '免費', iconHtml: '✨', title: '幫你重新配點？',
      msgHtml: `${chg(st).length ? `<div class="cfm-build"><h4>能力點</h4>${rows(chg(st))}</div>` : ''}${chg(sk).length ? `<div class="cfm-build"><h4>技能等級</h4>${rows(chg(sk))}</div>` : ''}<p class="cfm-note">出戰的 2 招不會換，之後還能自己改</p>`,
      okText: '幫我配點',
    }, () => {
      const p2 = P.planBuild(sv); Object.assign(sv, p2);
      refreshCampPlayer(); toast('配好了！'); finish();
    });
    return;
  }
  else if (act === 'resetstat') { sv.statPts += Object.values(sv.stats).reduce((a, b) => a + b, 0); sv.stats = { str: 0, int: 0, vit: 0, agi: 0 }; }
  else if (act === 'resetskill') {
    const spent = Object.values(sv.sl || {}).reduce((a, b) => a + Math.max(0, (b || 1) - 1), 0);
    if (spent <= 0) { toast('還沒有點過技能喔'); return; }
    openConfirmModal({
      badge: '免費重置', iconHtml: '🔄', title: '要重置技能點嗎？',
      itemHtml: `<b>退回 ${spent} 點技能點</b>`, msg: '所有技能回到 Lv1，點數全部退回，可以重新分配（免費）。',
      okText: '確認重置',
    }, () => {
      const sp2 = Object.values(sv.sl || {}).reduce((a, b) => a + Math.max(0, (b || 1) - 1), 0);
      if (sp2 <= 0) return;
      sv.skillPts += sp2; sv.sl = {}; toast(`已免費退回 ${sp2} 點技能點！`);
      finish();
    });
    return;
  }
  else if (act === 'adv' || act === 'adv2') {
    const t = P.advTier(sv), a = act === 'adv' ? P.ADV[sv.cls][k] : P.ADV[sv.cls][sv.adv];
    const nm = act === 'adv2' ? a.name[1] : a.name[Math.max(1, t) - 1];
    const msg = act === 'adv2' ? `要二轉成「${nm}」嗎？\n${a.t[1].split('｜').join('\n')}` : t ? `要改走「${nm}」路線嗎？（免費，之後還能改回來）` : `要轉職成「${nm}」嗎？\n${a.t[0].split('｜').join('\n')}\n（之後可以免費改路線）`;
    openConfirmModal({
      badge: act === 'adv2' ? '二轉覺醒' : t ? '免費改路線' : '一轉進階',
      icon: a.icon,
      title: `${act === 'adv2' ? '進階二轉' : t ? '更換路線' : '職業轉職'}`,
      itemHtml: `<b>${escHtml(nm)}</b>`,
      msg,
      okText: act === 'adv2' ? '✨ 確定二轉' : t ? '確定改路線' : '✨ 確定轉職',
    }, () => {
      P.doAdvance(sv, act === 'adv' ? k : null); refreshCampPlayer(true); advCelebrate(); toast(`${a.icon} ${act === 'adv' && t ? '改路線' : '轉職成功'}！變成「${P.advName(sv)}」`);
      finish();
    });
    return;
  }
  else if (act === 'class') { if (P.preview) { toast('假期搶先玩每天選一次職業，明天可以再換'); return; }
    const to = sv.cls === 'knight' ? 'mage' : 'knight';
    openConfirmModal({
      badge: '更換職業',
      icon: to === 'knight' ? '⚔️' : '🔮',
      title: `確定換成${CLASSES[to].name}？`,
      msg: P.freeClassChange(sv) ? '能力點與技能點會全部退回。\n第一次換職業免費：身上和背包的裝備全部保留，自動變成新職業同等級的裝備。\n（之後再換，裝備會以 9 成價格換成金幣）' : '能力點與技能點會全部退回，現在的裝備會以 9 成價格換成金幣，並送一套見習裝。',
      okText: `換成${CLASSES[to].name}`,
      okCls: 'alt',
    }, () => {
      ensureModels([CLASSES[to].model], '下載角色中…').then(async ok => { if (!ok) return; await ensureHeroGender(to, sv.gender); const g = P.changeClass(sv, to); refreshCampPlayer(true); toast(g.free ? `變成${CLASSES[to].name}了！裝備全部保留` : `變成${CLASSES[to].name}了！（退回 🪙${g.refund}）`); finish(); });
    });
    return;
  }
  else if (act === 'skill') { if (!P.skCanUp(sv, k) || sv.skillPts <= 0) return; const lv = P.skLv(sv, k) + 1; sv.sl[k] = lv; sv.skillPts--; toast(P.skAw(k, lv) && !P.skAw(k, lv - 1) ? '✨ 技能覺醒！' : P.skS3(k, lv) && !P.skS3(k, lv - 1) ? '技能強化！' : `技能升到 Lv${lv}`); }
  else if (act === 'skslot') {   // 攻擊招放進戰鬥欄 1／2；已在另一欄就互換
    const sl = P.skSlotsOf(sv.cls, sv.level, sv.sl, sv.skSlots), i = +n, j = 1 - i;
    if (!(P.skLv(sv, k) > 0) || !P.SKILL_POOL[sv.cls].includes(k)) return;
    if (sl[j] === k) sl[j] = sl[i]; sl[i] = k; sv.skSlots = sl; toast(`${SKILL_DEFS[k].name.replace('<br>', '')} 放進戰鬥欄 ${i + 1}`);
  }
  else if (act === 'enh') {
    const it = sv.equip[k], c = P.enhanceCost(it);
    if (!it || it.plus >= P.MAX_PLUS || sv.stones < c.stones || sv.coins < c.coins) return;
    const rate = Math.round(P.enhanceRate(it.plus) * 100);
    const ic = SLOT_ICONS[sv.cls][k] || '⚔️';
    const need = P.enhanceNeed(it.plus, sv);
    openConfirmModal({
      cls: 'enh', icCls: `r${it.rarity}`,
      iconHtml: `<div class="enh-gauge" style="--p:${rate}">${ENH_CIRCLE}<div class="enh-ic">${ic}</div><span>成功率 <b>${rate}%</b></span></div>`,
      title: P.itemName(it, sv.cls).replace(/\s*\+\d+$/, ''),
      itemHtml: `<span>+${it.plus}</span><em>➜</em><b>+${it.plus + 1}</b>`,
      msgHtml: enhStatRows(it, it.plus, it.plus + 1) + (need > 1
        ? `${enhCells(need, P.enhanceStep(it, sv))}<p>成功一次亮一顆星，<b>${need} 顆</b>全亮就升級<br>失敗不扣星，也不會掉等級</p>`
        : `<p>${rate >= 100 ? '這一級一定會成功！' : '失敗也不會掉等級'}</p>`),
      costHtml: `<span class="cfm-cost-chip gem">${UI_ICO.gem}<b>${c.stones}</b></span><span class="cfm-cost-chip coin">${UI_ICO.coin}<b>${c.coins}</b></span>`,
      okText: '開始強化',
    }, () => {
      const cur = sv.equip[k]; if (!cur || cur.plus >= P.MAX_PLUS) return;
      const costNow = P.enhanceCost(cur); if (sv.stones < costNow.stones || sv.coins < costNow.coins) return;
      sv.stones -= costNow.stones; sv.coins -= costNow.coins;
      const enhRes = P.enhanceTry(cur, sv);
      if (!TEST) P.save(sv);   // 結果先存好，演出中關掉 App 也不會不見
      playEnhance(ic, cur, () => {
        const need = P.enhanceNeed(cur.plus, sv), got = P.enhanceStep(cur, sv), at0 = new THREE.Vector3(0, 0, 0); let r;
        if (enhRes === 'step') {
          skFx('gUp', at0, { R: 1.5, th: '#ffc23d', dur: 1.2 }); AU.sfx('enhanceOk');
          r = { cls: 'ok', title: '成功！', html: `${enhCells(need, got, true)}<p>再亮 ${need - got} 顆就升到 +${cur.plus + 1}</p>` };
        } else if (enhRes === 'up') {
          const big = cur.plus >= 7; refreshCampPlayer(true); skFx('gUp', at0, { R: big ? 1.7 : 1.3, th: '#ffc23d', tier: [7, 9, 12].includes(cur.plus) ? 2 : big ? 1 : 0 }); AU.sfx('enhanceUp');
          r = { cls: 'up', title: `強化成功 <b>+${cur.plus}</b>`, html: enhStatRows(cur, cur.plus - 1, cur.plus) };
        } else {
          skFx('enNo', at0, { R: 1.2 }); AU.sfx('enhanceFail');
          r = { cls: 'no', title: '差一點點！', html: `${enhCells(need, got)}<p>${got ? '等級和星星都沒少' : '等級沒有變'}，再試一次吧</p>` };
        }
        finish(); return r;
      });
    });
    return;
  }
  else if (act === 'wear') {
    const idx = sv.bag.findIndex(x => x.id === +k), it = sv.bag[idx]; if (idx < 0) return;
    const old = sv.equip[it.slot], ip = P.inheritPlus(old, it);
    const doEquip = (inherit) => {
      const curIdx = sv.bag.findIndex(x => x.id === +k); if (curIdx < 0) return;
      const curIt = sv.bag[curIdx], curOld = sv.equip[curIt.slot];
      if (inherit && curOld) { const nip = P.inheritPlus(curOld, curIt); if (nip) P.passPlus(curOld, curIt, nip); }
      sv.bag.splice(curIdx, 1); if (curOld) sv.bag.push(curOld); sv.equip[curIt.slot] = curIt; camp2InspectId = null; refreshCampPlayer(true); toast(`換上 ${P.itemName(curIt, sv.cls)}！`);
      finish();
    };
    if (ip) {
      const msg = it.set === old.set
        ? `要把舊${P.SLOT_NAME[it.slot]}的 +${old.plus} 完整保留到新裝備上嗎？\n（同章換裝強化完整保留；舊的變回 +0）`
        : `要把舊${P.SLOT_NAME[it.slot]}的強化 +${old.plus} 繼承給新裝備嗎？\n（${it.set > old.set ? '換到新章' : '跨章'}裝備強化 -3，新裝備會變成 +${ip}；舊的變回 +0）`;
      openConfirmModal({
        badge: `強化繼承 → +${ip}`,
        badgeCls: 'ok',
        icon: SLOT_ICONS[sv.cls][it.slot] || '✨',
        icCls: `r${it.rarity}`,
        title: '是否繼承強化等級？',
        itemHtml: `<span class="c2-rar ${P.RARITY_CLS[it.rarity]}">${P.RARITY_NAME[it.rarity]}</span> <b>${escHtml(P.itemName(it, sv.cls))}</b>`,
        msg,
        okText: `✨ 繼承 +${ip} 並裝備`,
        cancelText: '不繼承，直接換穿', outsideNone: true,
      }, () => doEquip(true), () => doEquip(false));
      return;
    }
    doEquip(false);
    return;
  }
  else if (act === 'sell') {
    const idx = sv.bag.findIndex(x => x.id === +k), it = sv.bag[idx]; if (idx < 0) return;
    const sp = P.sellPrice(it);
    openConfirmModal({
      badge: '裝備賣出',
      icon: SLOT_ICONS[sv.cls][it.slot] || '🎒',
      icCls: `r${it.rarity}`,
      title: '確認賣出裝備？',
      itemHtml: `<span class="c2-rar ${P.RARITY_CLS[it.rarity]}">${P.RARITY_NAME[it.rarity]}</span> <b>${escHtml(P.itemName(it, sv.cls))}</b>`,
      msg: '賣出後將無法取回，確認要換成金幣嗎？',
      costHtml: `<span class="cfm-cost-chip gain">獲得 ${UI_ICO.coin}<b>+${sp}</b></span>`,
      okText: '確認賣出',
    }, () => {
      const curIdx = sv.bag.findIndex(x => x.id === +k); if (curIdx < 0) return;
      const curIt = sv.bag[curIdx];
      sv.bag.splice(curIdx, 1); sv.coins += P.sellPrice(curIt); camp2InspectId = null;
      finish();
    });
    return;
  }
  else if (act === 'dyeHair') {
    const col = P.HAIR_COLORS[k]; if (!col) return;
    const cur = sv.hairColor || P.defaultHairColor(sv.cls);
    if (cur === k) return;
    if (BETA && P.isHairColorOwned(sv, k)) {
      sv.hairColor = k; clearDyePreview(false); refreshCampPlayer(true);
      toast(`💇 免費換成「${col.name}」髮色！`);
      rise(new THREE.Vector3(0, 1.3, 0), col.swatch, 18, 0.9);
      finish();
      return;
    }
    const price = P.hairDyePrice();
    const curBal = BETA ? (sv.starCoins || 0) : sv.coins;
    if (curBal < price) return;
    openConfirmModal({
      badge: '染髮沙龍',
      iconHtml: `<i class="cfm-swatch" style="background:linear-gradient(135deg,${col.pal[2]},${col.pal[1]} 55%,${col.pal[0]})"></i>`,
      title: '確認更換髮色？',
      itemHtml: `<b>💇 ${escHtml(col.name)}</b>`,
      msg: BETA ? `要用星彩幣解鎖並換上「${col.name}」髮色嗎？（解鎖後可隨時免費切換）` : `要把角色頭髮染成「${col.name}」嗎？`,
      costHtml: BETA
        ? `<span class="cfm-cost-chip star">花費 ${UI_ICO.star}<b>${price}</b></span>`
        : `<span class="cfm-cost-chip coin">花費 ${UI_ICO.coin}<b>${price}</b></span>`,
      okText: '✨ 確認染髮',
    }, () => {
      if ((sv.hairColor || P.defaultHairColor(sv.cls)) === k) return;
      if (BETA) {
        const pNow = P.hairDyePrice();
        if (!P.isHairColorOwned(sv, k)) {
          if ((sv.starCoins || 0) < pNow) return;
          sv.starCoins = Math.max(0, Math.floor(Number(sv.starCoins) || 0)) - pNow;
          P.ensureOwnedColors(sv).hair.push(k);
        }
      } else {
        if (sv.coins < P.HAIR_DYE_PRICE) return;
        sv.coins -= P.HAIR_DYE_PRICE;
      }
      sv.hairColor = k; clearDyePreview(false); refreshCampPlayer(true);
      toast(`💇 換成「${col.name}」髮色了！`);
      rise(new THREE.Vector3(0, 1.3, 0), col.swatch, 18, 0.9);
      finish();
    });
    return;
  }
  else if (act === 'dyeWing') {
    const col = P.WING_COLORS[k]; if (!col || !sv.equip.wing || !P.isWingDyeable(sv.equip.wing)) return;
    const cur = sv.wingColor || 'ice';
    if (cur === k) return;
    if (BETA && P.isWingColorOwned(sv, k)) {
      sv.wingColor = k; clearDyePreview(false); refreshCampPlayer(true);
      toast(`🪽 免費換成「${col.name}」翅膀色！`);
      rise(new THREE.Vector3(0, 1.0, 0), col.swatch, 22, 1.1);
      finish();
      return;
    }
    const price = P.wingDyePrice();
    const curBal = BETA ? (sv.starCoins || 0) : sv.coins;
    if (curBal < price) return;
    openConfirmModal({
      badge: '翅膀染色',
      iconHtml: `<i class="cfm-swatch crystal" style="background:linear-gradient(135deg,${col.frame},${col.pane} 48%,${col.deep})"></i>`,
      title: '確認翅膀染色？',
      itemHtml: `<b>🪽 ${escHtml(col.name)}</b>`,
      msg: BETA ? `要用星彩幣解鎖並把冰晶之翼染成「${col.name}」嗎？（解鎖後可隨時免費切換）` : `要把冰晶之翼染成「${col.name}」嗎？`,
      costHtml: BETA
        ? `<span class="cfm-cost-chip star">花費 ${UI_ICO.star}<b>${price}</b></span>`
        : `<span class="cfm-cost-chip coin">花費 ${UI_ICO.coin}<b>${price}</b></span>`,
      okText: '✨ 確認染色',
    }, () => {
      if (!sv.equip.wing || !P.isWingDyeable(sv.equip.wing) || (sv.wingColor || 'ice') === k) return;
      if (BETA) {
        const pNow = P.wingDyePrice();
        if (!P.isWingColorOwned(sv, k)) {
          if ((sv.starCoins || 0) < pNow) return;
          sv.starCoins = Math.max(0, Math.floor(Number(sv.starCoins) || 0)) - pNow;
          P.ensureOwnedColors(sv).wing.push(k);
        }
      } else {
        if (sv.coins < P.WING_DYE_PRICE) return;
        sv.coins -= P.WING_DYE_PRICE;
      }
      sv.wingColor = k; clearDyePreview(false); refreshCampPlayer(true);
      toast(`🪽 翅膀染成「${col.name}」了！`);
      rise(new THREE.Vector3(0, 1.0, 0), col.swatch, 22, 1.1);
      finish();
    });
    return;
  }
  else if (act === 'buyWing') {
    const wk = P.WING_KINDS[k];
    if (!wk || !P.canBuyWing(sv, k)) return;
    const aw = !!sv.wingAwakened;
    const tbl = aw ? P.WING_AFFIXES_AWAKENED : P.WING_AFFIXES;
    const ma = wk.mainAffix && tbl[wk.mainAffix] ? tbl[wk.mainAffix] : null;
    const mainTxt = ma ? `固定主詞條「${ma.name} +${ma.min}~${ma.max}${ma.unit}」` : '隨機詞條';
    openConfirmModal({
      badge: `翅膀商店・${ma ? ma.name : '限定款'}`,
      icon: wk.icon,
      icCls: 'pet',
      icStyle: `--pc:${wk.color}`,
      title: `購買翅膀「${aw ? `覺醒・${wk.name}` : wk.name}」？`,
      itemHtml: `<b>${wk.icon} ${escHtml(aw ? `覺醒・${wk.name}` : wk.name)}</b>`,
      msg: `${mainTxt}，顏色固定不可染色${aw ? '（已覺醒：直接獲得 3 條覺醒詞條）' : ''}。\n購買後會立刻裝備，原本的翅膀會保留並可隨時免費切換。`,
      costHtml: `<span class="cfm-cost-chip coin">花費 ${UI_ICO.coin}<b>${wk.price}</b></span>`,
      okText: '🪽 確認購買',
    }, () => {
      if (!P.canBuyWing(sv, k)) return;
      const w = P.buyWing(sv, k);
      if (!w) return;
      AU.sfx('buy');
      clearDyePreview(false);
      refreshCampPlayer(true);
      toast(`${wk.icon} 獲得並裝備「${w.name}」！`);
      flare(new THREE.Vector3(0, 1.3, 0), wk.color, 5, 0.7);
      rise(new THREE.Vector3(0, 0.9, 0), wk.color, 24, 1.2);
      finish();
    });
    return;
  }
  else if (act === 'equipWing') {
    const w = P.equipWing(sv, k); if (!w) return;
    const info = P.wingKindInfo(w);
    clearDyePreview(false);
    refreshCampPlayer(true);
    toast(`${info.icon} 換上「${w.name}」了！`);
    rise(new THREE.Vector3(0, 1.1, 0), info.color, 18, 1.0);
  }
  else if (act === 'stone') {
    const stPrice = P.stonePrice(sv.stage);
    if ((sv.stoneBuy || 0) >= P.DAY.stoneLimit || sv.coins < stPrice) return;
    openConfirmModal({
      badge: '冒險補給',
      iconHtml: UI_ICO.gem,
      icCls: 'gem',
      title: '確認購買強化石？',
      itemHtml: `<b>💎 強化石 × 1</b>`,
      msg: '強化裝備必備素材，武器 +7 起開始發光！',
      costHtml: `<span class="cfm-cost-chip coin">花費 ${UI_ICO.coin}<b>${stPrice}</b></span>`,
      okText: '確認購買',
    }, () => {
      const pNow = P.stonePrice(sv.stage);
      if ((sv.stoneBuy || 0) >= P.DAY.stoneLimit || sv.coins < pNow) return;
      AU.sfx('buy'); sv.coins -= pNow; sv.stones++; sv.stoneBuy = (sv.stoneBuy || 0) + 1; toast('💎 強化石 +1');
      finish();
    });
    return;
  }
  else if (act === 'potion') {
    const price = P.potionPrice(sv.stage);
    if ((sv.potions || 0) >= P.POTION.maxCarry || sv.coins < price) return;
    openConfirmModal({
      badge: '冒險補給',
      iconHtml: UI_ICO.pot,
      icCls: 'pot',
      title: '確認購買回復血罐？',
      itemHtml: `<b>🧪 回復血罐 × 1</b>`,
      msg: `戰鬥中可喝下回復 ${Math.round(P.POTION.healPct * 100)}% 生命（最多攜帶 ${P.POTION.maxCarry} 瓶）。`,
      costHtml: `<span class="cfm-cost-chip coin">花費 ${UI_ICO.coin}<b>${price}</b></span>`,
      okText: '確認購買',
    }, () => {
      const pNow = P.potionPrice(sv.stage);
      if ((sv.potions || 0) >= P.POTION.maxCarry || sv.coins < pNow) return;
      AU.sfx('buy'); sv.coins -= pNow; sv.potions = (sv.potions || 0) + 1; toast(`🧪 血罐 +1（${sv.potions}/${P.POTION.maxCarry}）`);
      finish();
    });
    return;
  }
  else if (act === 'rerollWing') {
    const w = sv.equip.wing; if (!w) return;
    if (P.hasWingPending(sv)) { openWingCmpModal(); return; }
    const aw = !!w.awakened, cnt = aw ? 3 : 2;
    const wFree = sv.freeWingRerolls || 0;
    const cost = P.wingRerollCost(sv); if (!wFree && sv.coins < cost) return;
    const wInfo = P.wingKindInfo(w);
    const mainHint = wInfo.mainAffix ? `\n（主詞條「${P.WING_AFFIXES[wInfo.mainAffix].name}」種類固定、只重洗數值）` : '';
    const nextCost = Math.min(P.WING_REROLL.cap, P.WING_REROLL.base + P.WING_REROLL.step * ((sv.wingRerolls || 0) + 1));
    if (wFree > 0 ? !confirm(`使用免費洗詞條（剩 ${wFree} 次）重洗「${w.name || wInfo.name}」的 ${cnt} 條詞條嗎？\n目前詞條：${P.wingAffixText(w)}${mainHint}\n（洗出後可選擇換成新的或保留舊的）`) : !confirm(`花 🪙${cost} 重洗「${w.name || wInfo.name}」的 ${cnt} 條詞條嗎？\n目前詞條：${P.wingAffixText(w)}${mainHint}\n（洗出後可選擇換成新的或保留舊的；費用照扣，下次 🪙${nextCost}，明天重置為 🪙${P.WING_REROLL.base}）`)) return;
    const rolled = P.rollWingAffixes(sv);
    if (!rolled) return;
    if (!TEST) P.save(sv);
    renderCamp();
    openWingCmpModal();
    return;
  }
  else if (act === 'petName') { askPetName(k); return; }
  else if (act === 'equipPet') {
    const p = P.PETS[k]; if (!p || !(sv.pets || []).includes(k)) return;
    sv.activePet = k;
    spawnPet(k);
    toast(`${p.icon} 換成「${P.petName(sv, k)}」陪你出戰！`);
    rise(new THREE.Vector3(1.1, 0.4, 0.2), p.color, 16, 0.9);
  }
  else if (act === 'buyPet') {
    const p = P.PETS[k]; if (!p || !sv.petPicked || (sv.pets || []).includes(k) || sv.coins < p.price) return;
    openConfirmModal({
      badge: p.tag,
      icon: p.icon,
      icCls: 'pet',
      icStyle: `--pc:${p.color}`,
      title: `購買寵物「${p.name}」？`,
      itemHtml: `<b>${p.icon} ${escHtml(p.name)}</b>`,
      msg: `能力：${p.desc}\n購買後會立刻跟隨出戰，之後也能在營地自由切換。`,
      costHtml: `<span class="cfm-cost-chip coin">花費 ${UI_ICO.coin}<b>${p.price}</b></span>`,
      okText: '🐾 確認購買',
    }, () => {
      if (!sv.petPicked || (sv.pets || []).includes(k) || sv.coins < p.price) return;
      AU.sfx('buy'); sv.coins -= p.price;
      sv.pets = sv.pets || []; sv.pets.push(k); sv.activePet = k;
      spawnPet(k);
      toast(`${p.icon} 歡迎新夥伴「${p.name}」加入！`);
      flare(new THREE.Vector3(1.1, 1.0, 0.2), p.color, 5, 0.6); rise(new THREE.Vector3(1.1, 0.2, 0.2), p.color, 22, 1.1);
      finish();
    });
    return;
  }
  else if (act === 'equipTitle') {
    if (!k) { sv.title = ''; toast('已隱藏稱號名牌'); }
    else if (P.isAchvUnlocked(sv, k)) { sv.title = k; toast(`🏷️ 換上稱號「${P.titleNameById(k)}」！`); }
  }
  else if (act === 'equipAura') {
    if (!k) { sv.auraStyle = ''; refreshCampPlayer(true); toast('✨ 切換回預設光效'); }
    else if (P.isAuraUnlocked(sv, k)) {
      sv.auraStyle = k; refreshCampPlayer(true);
      const st = P.AURA_STYLES[k];
      toast(`✨ 套用光效外觀「${st.name}」！`);
      rise(new THREE.Vector3(0, 0.8, 0), st.col, 24, 1.2);
    }
  }
  else if (act === 'auto') autoSort();
  else if (act === 'buy') {
    const t = P.shopItems(sv.stage)[+k]; if (!t) return;
    const price = P.itemPrice(t); if (sv.coins < price) return;
    const stTxt = fmtStats(P.itemStats(t, sv.cls));
    openConfirmModal({
      badge: `${P.RARITY_NAME[t.rarity]}・${P.SLOT_NAME[t.slot]}`,
      badgeCls: `r${t.rarity}`,
      icon: SLOT_ICONS[sv.cls][t.slot] || '⚔️',
      icCls: `r${t.rarity}`,
      title: '確認購買裝備？',
      itemHtml: `<span class="c2-rar ${P.RARITY_CLS[t.rarity]}">${P.RARITY_NAME[t.rarity]}</span> <b>${escHtml(P.itemName(t, sv.cls))}</b>`,
      msg: `${stTxt}\n購買後會放進背包中。`,
      costHtml: `<span class="cfm-cost-chip coin">花費 ${UI_ICO.coin}<b>${price}</b></span>`,
      okText: '確認購買',
    }, () => {
      const tNow = P.shopItems(sv.stage)[+k]; if (!tNow) return;
      const pNow = P.itemPrice(tNow); if (sv.coins < pNow) return;
      AU.sfx('buy'); sv.coins -= pNow; sv.bag.push(P.makeItem(tNow.slot, tNow.set, tNow.rarity)); toast('買到了！放進背包');
      finish();
    });
    return;
  }
  finish();
}
function openWingCmpModal() {
  if (!sv || !sv.equip || !sv.equip.wing) return false;
  const newAffixes = P.getWingPending(sv);
  if (!newAffixes) return false;
  const w = sv.equip.wing, aw = !!w.awakened;
  const oldAffixes = Array.isArray(w.affixes) ? w.affixes : [];
  const cmp = P.compareWingAffixes(sv, newAffixes);
  const modal = $('wing-cmp-modal');
  const panel = modal.querySelector('.wing-cmp-panel');
  if (panel) panel.classList.toggle('awakened', aw);
  $('wing-cmp-title').textContent = aw ? '✨ 選擇覺醒翅膀詞條' : '🪽 選擇翅膀詞條';
  $('wing-cmp-sub').textContent = `${w.name || '冰晶之翼'}（今日已洗 ${sv.wingRerolls || 0} 次・請二選一）`;
  $('wing-cmp-old').innerHTML = oldAffixes.map(a => `<div class="wing-cmp-item">${P.formatWingAffix(a)}</div>`).join('');
  $('wing-cmp-new-list').innerHTML = newAffixes.map(a => `<div class="wing-cmp-item">${P.formatWingAffix(a)}</div>`).join('');
  const pCls = cmp.powerPct > 0 ? 'up' : cmp.powerPct < 0 ? 'dn' : 'eq';
  const pTxt = cmp.powerPct > 0
    ? `📈 整體戰力 +${cmp.powerPct}%（變強）`
    : cmp.powerPct < 0
      ? `📉 整體戰力 ${cmp.powerPct}%（變弱）`
      : '⚖️ 整體戰力 持平（±0%）';
  const chips = cmp.diffs.length
    ? cmp.diffs.map(d => `<span class="wing-cmp-stat ${d.delta > 0 ? 'up' : 'dn'}">${d.label} ${d.delta > 0 ? '+' : ''}${d.delta}${d.unit}</span>`).join('')
    : '<span class="wing-cmp-stat">數值無變化</span>';
  $('wing-cmp-diff').innerHTML = `<div class="wing-cmp-power ${pCls}">${pTxt}</div><div class="wing-cmp-chips">${chips}</div>`;
  modal.classList.remove('hidden');
  return true;
}
function chooseWingPending(keepNew) {
  const modal = $('wing-cmp-modal');
  if (!sv || !P.hasWingPending(sv)) { modal.classList.add('hidden'); return false; }
  const w = sv.equip && sv.equip.wing;
  const aw = !!(w && w.awakened);
  P.applyWingPending(sv, keepNew);
  if (!TEST) P.save(sv);
  modal.classList.add('hidden');
  renderCamp();
  if (keepNew && w) {
    toast(`🪽 已換成新詞條：${P.wingAffixText(w)}`, 2000);
    flare(new THREE.Vector3(0, 1.3, 0), aw ? '#c58cff' : '#7fd8ff', 6, 0.6);
    rise(new THREE.Vector3(0, 0.2, 0), aw ? '#e8ccff' : '#bff4ff', 20, 1.2);
  } else {
    toast('↩️ 已保留原本詞條', 1800);
  }
  return true;
}
$('wing-cmp-use').addEventListener('click', () => chooseWingPending(true));
$('wing-cmp-keep').addEventListener('click', () => chooseWingPending(false));
$('b-train').addEventListener('click', () => startStage({ endless: true }));
const BOSS_LIST = Array.from({ length: P.STAGES }, (_, i) => i + 1).filter(P.isBossStage);
let chalIdx = BOSS_LIST.length - 1, chalPick = 1;
const bossTitle = (st) => { const w = stageWaves(st).at(-1); return Object.keys(w).filter(k => ENEMY[k]).map(k => ENEMY[k].name).join('＆'); };
$('c-prev').addEventListener('click', () => { chalIdx = (chalIdx + BOSS_LIST.length - 1) % BOSS_LIST.length; renderDaily(); });
$('c-next').addEventListener('click', () => { chalIdx = (chalIdx + 1) % BOSS_LIST.length; renderDaily(); });
$('c-star').addEventListener('click', () => { chalPick = chalPick % 3 + 1; renderDaily(); });
$('b-chal').addEventListener('click', () => { const k = P.CHALLENGE[chalPick - 1], leg = P.CHALLENGE_DROP_RARITY.clear[chalPick][3]; const st = BOSS_LIST[chalIdx], ds = st === P.STAGES ? DRAGON_STAR[chalPick] : null; if (confirm(`挑戰 ${ds ? ds.name : bossTitle(st)} ${'★'.repeat(chalPick)}？\n${ds ? `體型更大、新招式：${ds.moves}\n` : ''}怪物血量 ×${+(k.hp * (ds ? DRAGON_HP[chalPick] : 1)).toFixed(2)}、攻擊 ×${ds ? DRAGON_ATK[chalPick] / 100 : k.atk}，獎勵 ×${k.rw}，傳說裝備掉率 ${leg}%`)) startStage({ challenge: true, stage: BOSS_LIST[chalIdx], star: chalPick }); });
$('cbody').addEventListener('click', (ev) => {
  const b = ev.target.closest('button[data-act]');
  if (b) { if (!b.disabled) campAction(b.dataset.act, b.dataset.k, b.dataset.n); return; }
  const stBtn = ev.target.closest('[data-skill-tip]');
  if (stBtn) { openSkillTip(stBtn.dataset.skillTip); return; }
  const gtEl = ev.target.closest('[data-gear-tip]');
  if (gtEl && sv) {
    const [kind, val] = gtEl.dataset.gearTip.split(':');
    if (kind === 'equip' && sv.equip[val]) openGearTip(sv.equip[val], { source: 'equip' });
    else if (kind === 'bag') { const it = sv.bag.find(x => x.id === +val); if (it) openGearTip(it, { source: 'bag' }); }
    else if (kind === 'shop') { const it = P.shopItems(sv.stage)[+val]; if (it) openGearTip(it, { source: 'shop', shopIdx: +val }); }
  }
});
$('rbody').addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-drop-idx]');
  if (!btn) return;
  const entry = lastResultDrops[+btn.dataset.dropIdx];
  if (entry && entry.item) {
    openGearTip(entry.item, { source: 'drop', dropLabel: entry.label });
  }
});
$('gear-tip-modal').addEventListener('click', (ev) => {
  if (ev.target === $('gear-tip-modal') || ev.target.closest('#gear-tip-close') || ev.target.closest('[data-gtip-close]')) {
    closeGearTip(); return;
  }
  const b = ev.target.closest('button[data-gtip-act]');
  if (b && !b.disabled) {
    const act = b.dataset.gtipAct, k = b.dataset.k;
    if (act === 'wear' || act === 'sell' || act === 'buy' || act === 'rerollWing') closeGearTip();
    campAction(act, k);
  }
});
$('skill-tip-modal').addEventListener('click', (ev) => {
  if (ev.target === $('skill-tip-modal') || ev.target.closest('#skill-tip-close') || ev.target.closest('[data-stip-close]')) {
    closeSkillTip(); return;
  }
  const b = ev.target.closest('button[data-stip-act]');
  if (b && !b.disabled) campAction(b.dataset.stipAct, b.dataset.k);
});
$('ctabs').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (b) { campTab = b.dataset.t; renderCamp(); } });
$('b-go').addEventListener('click', () => { if (sv && studyMainLocked()) { Study.openStudy(); return; } if (sv && CAMP2 && state === 'camp' && !demoBak && !sbxBak && (TEST || (P.battleLeft(sv) > 0 && P.mainStatus(sv).ok))) { openGoMap(); return; } startStage(); });

// ---- 新版營地（CAMP2）互動：底部大按鈕、面板彈窗、商城與商品詳情、人物拖曳旋轉、背包拖拉換裝 ----
// 取名字（角色、寵物共用）：存在存檔裡，合作時會傳給隊友
function askName({ badge, icon, title, cur, note, save }) {
  openConfirmModal({
    cls: 'name', badge, iconHtml: icon, title,
    msgHtml: `<input id="hero-name-in" type="text" maxlength="${P.NAME_MAX}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="最多 ${P.NAME_MAX} 個字" value="${escHtml(cur).replace(/"/g, '&quot;')}"><p class="cfm-note">${note}</p>`,
    okText: '就叫這個！',
  }, () => {
    const nm = P.cleanName($('hero-name-in').value); $('hero-name-in').blur();
    if (nm !== cur) { save(nm); if (!TEST) P.save(sv); }
    if (state === 'camp') renderCamp2();
    if (!$('coop-modal').classList.contains('hidden') && coopView === 'menu') renderCoopModal();
  });
}
function askHeroName() {
  askName({
    badge: '角色名字', icon: '✏️', title: sv.name ? '改名字' : '幫你的勇者取名字', cur: sv.name || '',
    note: '合作打 Boss 時隊友會看到。<br>請取暱稱，不要用真實姓名。',
    save: (nm) => { sv.name = nm; toast(nm ? `你好，${nm}！` : '已清除名字'); },
  });
}
function askPetName(id) {
  const p = P.PETS[id]; if (!p || !(sv.pets || []).includes(id)) return;
  askName({
    badge: '寵物名字', icon: p.icon, title: `幫${p.name}取名字`, cur: P.petNick(sv, id),
    note: '合作打 Boss 時隊友會看到。<br>清空就變回原本的名字。',
    save: (nm) => { sv.petNames = { ...sv.petNames }; if (nm) sv.petNames[id] = nm; else delete sv.petNames[id]; toast(nm ? `${p.icon} ${nm}，請多指教！` : `${p.icon} 變回「${p.name}」了`); },
  });
}
document.addEventListener('keydown', (ev) => {   // 打字時不要觸發遊戲快捷鍵；注音選字的 Enter 不算送出
  if (ev.target.id !== 'hero-name-in') return;
  if (ev.key === 'Enter' && !ev.isComposing && ev.keyCode !== 229) { ev.preventDefault(); $('ui-confirm-ok').click(); }
  if (ev.key !== 'Escape') ev.stopPropagation();
});
$('c2-head').addEventListener('click', (ev) => {
  if (!CAMP2 || state !== 'camp') return;
  if (ev.target.closest('[data-rename]')) { askHeroName(); return; }
  closeShopDetail(true); clearDyePreview(true); camp2ShopOpen = false;
  camp2Tab = 'stat'; camp2PanelOpen = true; renderCamp2();
  const bd = $('c2-body'); if (bd) bd.scrollTop = 0;
});
$('c2-dock').addEventListener('click', (ev) => {
  const b = ev.target.closest('.c2-dock-btn[data-dock]');
  if (!b || !CAMP2 || state !== 'camp') return;
  const dk = b.dataset.dock;
  if (dk === 'shop' || dk === 'study' || dk === 'pass' || dk === 'home') return; // 由專屬監聽器處理
  closeShopDetail(true); clearDyePreview(true); camp2ShopOpen = false;
  if (camp2PanelOpen && camp2Tab === dk) {
    camp2PanelOpen = false; camp2InspectId = null;
  } else {
    camp2Tab = dk; camp2PanelOpen = true; camp2InspectId = null;
  }
  renderCamp2();
  const bd = $('c2-body'); if (bd) bd.scrollTop = 0;
});
$('c2-tabs').addEventListener('click', (ev) => { const b = ev.target.closest('button[data-t]'); if (b) { camp2Tab = b.dataset.t; camp2InspectId = null; renderCamp2(); const bd = $('c2-body'); if (bd) bd.scrollTop = 0; } });
$('c2-left').addEventListener('click', (ev) => {
  if ((camp2Tab !== 'gear' && ev.target === $('c2-left')) || ev.target.closest('[data-c2="closePanel"]')) {
    camp2PanelOpen = false; camp2InspectId = null; renderCamp2(); return;
  }
  const slotBtn = ev.target.closest('[data-sk-target]');
  if (slotBtn) { camp2SkillTargetSlot = +slotBtn.dataset.skTarget; renderCamp2(); return; }
  const b = ev.target.closest('button[data-act]');
  if (b) { if (!b.disabled) campAction(b.dataset.act, b.dataset.k, b.dataset.n); return; }
  const tipBtn = ev.target.closest('[data-skill-tip]');
  if (tipBtn) { openSkillTip(tipBtn.dataset.skillTip); return; }
  const eqCard = ev.target.closest('#c2-body .c2-eq-card[data-slot]');
  if (eqCard && !eqCard.classList.contains('empty') && !eqCard.classList.contains('locked')) {
    const sl = eqCard.dataset.slot;
    if (sl === 'wing' && sv.equip && sv.equip.wing) { openGearTip(sv.equip.wing, { source: 'wing' }); return; }
    if (P.SLOTS.includes(sl) && sv.equip[sl]) { openGearTip(sv.equip[sl], { source: 'equip' }); return; }
  }
  const skCard = ev.target.closest('.c2-sk-card[data-sk-pick]');
  if (skCard) {
    const id = skCard.dataset.skPick;
    const tgt = camp2SkillTargetSlot === 1 ? 1 : 0;
    campAction('skslot', id, tgt);
    camp2SkillTargetSlot = 1 - tgt;
    renderCamp2();
  }
});
$('c2-home').addEventListener('click', () => { if (sbxBak) { sbxEnd(); return; } closeShopDetail(false); clearDyePreview(false); camp2PanelOpen = false; camp2ShopOpen = false; if (!TEST) P.save(sv); showTitle(); });   // 主畫面 App 沒有重新整理，從營地回標題（家長專區在標題頁）
$('c2-study').addEventListener('click', () => { closeShopDetail(true); clearDyePreview(true); camp2PanelOpen = false; camp2ShopOpen = false; if (!TEST && sv) P.save(sv); Study.openStudy(); });
$('b-title-study').addEventListener('click', () => Study.openStudy());
$('b-winter').addEventListener('click', () => { if (WT.live(P.today())) openWinter(); else { toast('時間已經用完，請家長再開放一次'); showTitle(); } });
$('c2-shop-btn').addEventListener('click', () => { closeShopDetail(false); clearDyePreview(false); camp2PanelOpen = false; camp2InspectId = null; camp2ShopTab = 'all'; camp2ShopOpen = true; renderCamp2(); });
$('c2-shop-modal').addEventListener('click', (ev) => {
  if ((!dyePreview && ev.target === $('c2-shop-modal')) || ev.target.closest('[data-c2="closeShop"]')) {
    closeConfirmModal(false); clearDyePreview(false); closeShopDetail(false); camp2ShopOpen = false;
    if (state === 'camp' && player && sv) refreshCampPlayer(false);
    renderCamp2(); return;
  }
  if (ev.target.closest('[data-c2="closeDetail"]')) {
    closeConfirmModal(false); closeShopDetail(true); renderCamp2(); return;
  }
  if (ev.target.closest('[data-c2="cancelPreview"]')) {
    closeConfirmModal(false);
    if (camp2ShopDetail) {
      const d = camp2ShopDetail;
      clearDyePreview(false);
      if (d.kind === 'wing' || d.kind === 'pet') refreshCampPlayer(false, d.backView ? (Math.PI - 0.35) : 0.22);
      renderCamp2();
    } else {
      clearDyePreview(true); renderCamp2();
    }
    return;
  }
  if (ev.target.closest('[data-c2="flipPreview"]')) { flipDyePreviewRot(); return; }
  const pv = ev.target.closest('button[data-pv]');
  if (pv) { if (!pv.disabled) startDyePreview(pv.dataset.pv, pv.dataset.k); return; }
  const tb = ev.target.closest('#c2-shop-tabs button[data-st]');
  if (tb) { clearDyePreview(false); closeShopDetail(true); camp2ShopTab = tb.dataset.st; renderCamp2(); const sb = $('c2-shop-body'); if (sb) sb.scrollTop = 0; return; }
  const b = ev.target.closest('button[data-act]');
  if (b) { if (!b.disabled) campAction(b.dataset.act, b.dataset.k, b.dataset.n); return; }
  const detCard = ev.target.closest('[data-detail-kind]');
  if (detCard) { openShopDetail(detCard.dataset.detailKind, detCard.dataset.detailId); }
});
$('c2-item-pop').addEventListener('click', (ev) => {
  if (ev.target.closest('[data-c2="closePop"]')) { camp2InspectId = null; renderCamp2(); return; }
  const b = ev.target.closest('button[data-act]');
  if (b && !b.disabled) campAction(b.dataset.act, b.dataset.k, b.dataset.n);
});

// 人物左右拖曳旋轉（觸控＋滑鼠，支援營地大廳與商品詳情 3D 預覽）
let c2RotDrag = null;
const c2Stage = $('c2-stage');
function c2StartRot(ev, el) {
  if (!CAMP2 || state !== 'camp' || !player) return;
  c2RotDrag = { pid: ev.pointerId, lastX: ev.clientX, el };
  try { el.setPointerCapture(ev.pointerId); } catch (_) {}
  el.classList.add('grabbing');
}
c2Stage.addEventListener('pointerdown', (ev) => {
  if (!CAMP2 || state !== 'camp' || !player || camp2PanelOpen || (camp2ShopOpen && !dyePreview)) return;
  if (camp2InspectId) { camp2InspectId = null; renderCamp2(); }
  c2StartRot(ev, c2Stage);
});
$('c2-left').addEventListener('pointerdown', (ev) => {   // 裝備頁：中間空白處拖曳旋轉角色
  if (camp2Tab !== 'gear' || ev.target.closest('button,.c2-eq-card,#c2-bag,.c2-panel-bar,#c2-item-pop')) return;
  c2StartRot(ev, $('c2-left'));
});
$('c2-shop-modal').addEventListener('pointerdown', (ev) => {
  if (ev.target.closest('button')) return;
  const st = ev.target.closest('.c2-det-stage[data-rot3d]');
  if (st) c2StartRot(ev, st);
});
addEventListener('pointermove', (ev) => {
  if (!c2RotDrag || c2RotDrag.pid !== ev.pointerId || !player) return;
  const dx = ev.clientX - c2RotDrag.lastX;
  c2RotDrag.lastX = ev.clientX;
  player.a.root.rotation.y += dx * 0.013;
  const hint = $('c2-rot-hint'); if (hint && Math.abs(dx) > 1) hint.classList.add('fade');
  const pvHint = $('c2-pv-rot-hint'); if (pvHint && Math.abs(dx) > 2) pvHint.classList.add('fade');
});
const c2RotEnd = (ev) => { if (!c2RotDrag || c2RotDrag.pid !== ev.pointerId) return; c2RotDrag.el.classList.remove('grabbing'); c2RotDrag = null; };
addEventListener('pointerup', c2RotEnd);
addEventListener('pointercancel', c2RotEnd);

// 背包格子拖拉換裝（pointer 事件，iPad 觸控可用；輕點打開詳情卡）
let c2Drag = null;
function c2ClearDropHints() {
  document.querySelectorAll('.c2-eq-card').forEach(el => el.classList.remove('drop-ready', 'drop-over', 'drop-wrong'));
  $('c2-drag-ghost').classList.add('hidden');
}
function c2FindDropTarget(x, y) {
  const pad = 10;
  for (const el of document.querySelectorAll('#c2-body .c2-eq-card[data-slot]')) {
    const r = el.getBoundingClientRect();
    if (x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad) return el;
  }
  return null;
}
$('c2-bag-head').addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-bagpg]'); if (!b) return;
  c2BagPage = +b.dataset.bagpg; camp2InspectId = null; renderCamp2();
});
$('c2-bag-grid').addEventListener('pointerdown', (ev) => {
  if (!CAMP2 || state !== 'camp' || camp2ShopOpen) return;
  const cell = ev.target.closest('.c2-slot[data-id]');
  if (!cell) return;
  ev.preventDefault();
  const id = +cell.dataset.id, it = sv.bag.find(x => x.id === id);
  if (!it) return;
  c2Drag = { id, slot: it.slot, it, pid: ev.pointerId, sx: ev.clientX, sy: ev.clientY, moved: false };
});
addEventListener('pointermove', (ev) => {
  if (!c2Drag || c2Drag.pid !== ev.pointerId) return;
  const dx = ev.clientX - c2Drag.sx, dy = ev.clientY - c2Drag.sy;
  if (!c2Drag.moved && Math.hypot(dx, dy) > 8) {
    c2Drag.moved = true;
    camp2InspectId = null;
    if (camp2Tab !== 'gear') { camp2Tab = 'gear'; renderCamp2(); }
    else $('c2-item-pop').classList.add('hidden');
    const oldEq = sv.equip[c2Drag.slot];
    const ip = P.inheritPlus(oldEq, c2Drag.it);
    c2Drag.inhTxt = inheritHintText(oldEq, c2Drag.it);
    c2Drag.hoverToast = false;
    const ghost = $('c2-drag-ghost'), ic = SLOT_ICONS[sv.cls];
    ghost.className = `c2-ghost r${c2Drag.it.rarity}`;
    ghost.innerHTML = `<div class="c2-gic">${ic[c2Drag.slot]}</div><div class="c2-gnm">${P.itemName(c2Drag.it, sv.cls)}</div>${ip ? `<span class="c2-ginh">→+${ip}</span>` : ''}`;
    ghost.classList.remove('hidden');
    const match = document.querySelector(`#c2-body .c2-eq-card[data-slot="${c2Drag.slot}"]`);
    if (match) match.classList.add('drop-ready');
    if (c2Drag.inhTxt) toast(`✨ ${c2Drag.inhTxt}`, 2400);
  }
  if (!c2Drag.moved) return;
  const ghost = $('c2-drag-ghost');
  ghost.style.left = ev.clientX + 'px';
  ghost.style.top = ev.clientY + 'px';
  document.querySelectorAll('#c2-body .c2-eq-card').forEach(el => el.classList.remove('drop-over', 'drop-wrong'));
  const hit = c2FindDropTarget(ev.clientX, ev.clientY);
  if (hit) {
    const ok = hit.dataset.slot === c2Drag.slot;
    hit.classList.add(ok ? 'drop-over' : 'drop-wrong');
    if (ok && c2Drag.inhTxt && !c2Drag.hoverToast) { c2Drag.hoverToast = true; toast(`✨ ${c2Drag.inhTxt}`, 2400); }
  } else {
    c2Drag.hoverToast = false;
  }
});
const c2DragEnd = (ev) => {
  if (!c2Drag || c2Drag.pid !== ev.pointerId) return;
  const d = c2Drag; c2Drag = null;
  if (!d.moved) {
    c2ClearDropHints();
    camp2InspectId = null;
    openGearTip(d.it, { source: 'bag' });
    return;
  }
  const hit = ev.type === 'pointerup' ? c2FindDropTarget(ev.clientX, ev.clientY) : null;
  c2ClearDropHints();
  if (hit) {
    if (hit.dataset.slot === d.slot) campAction('wear', d.id);
    else toast(`只能拖到「${P.SLOT_NAME[d.slot]}」欄位喔！`);
  }
};
addEventListener('pointerup', c2DragEnd);
addEventListener('pointercancel', c2DragEnd);
const CLASS_INFO = {
  knight: {
    icon: '⚔️', role: '近戰・高血量・防禦反擊', tag: '前排坦克', color: '#4ea2f2',
    guardTitle: '格擋（舉盾）', guard: '站立按住舉盾大幅減傷；怪物命中瞬間按住觸發「完美格擋」擊暈敵人',
  },
  mage: {
    icon: '🔮', role: '遠程・高傷害・控場治癒', tag: '遠程輸出', color: '#a865f0',
    guardTitle: '護盾（魔法泡泡）', guard: '站立按住展開魔法護盾減傷；命中瞬間開啟同樣觸發「完美格擋」擊暈敵人',
  },
};
let pickedCls = null, pickedHair = '', pickedGender = 'male';
let titlePreviewSeq = 0, titleRotDrag = null;
function updateTitleBadge(clsKey, hairKey, genderKey = pickedGender) {
  const b = $('title-3d-badge');
  if (!b) return;
  const c = CLASSES[clsKey], info = CLASS_INFO[clsKey];
  const hc = P.HAIR_COLORS[hairKey] || P.HAIR_COLORS[P.defaultHairColor(clsKey)];
  const gTag = NewHero.FEMALE_HERO_READY ? (genderKey === 'female' ? '👧 女' : '👦 男') : '';
  b.innerHTML = `<span>${info.icon} ${gTag ? gTag + '・' : ''}${c.name}</span><small>${P.preview ? "森林守衛裝" : "見習裝"}</small><i style="background:linear-gradient(135deg,${hc.pal[2]},${hc.pal[1]} 55%,${hc.pal[0]})"></i><span>${hc.name}</span>`;
}
async function updateTitlePreview(clsKey, hairKey, genderKey = pickedGender) {
  if (!CAMP2 || state !== 'title') return;
  const gId = P.normalizeGender(genderKey);
  const hcId = (P.HAIR_COLORS[hairKey] && hairKey) || P.defaultHairColor(clsKey);
  updateTitleBadge(clsKey, hcId, gId);
  if (player && player.isPreview && player.key === clsKey && (player.a.heroGender || 'male') === gId) {
    if (player.a.isNewHero) NewHero.setHairColor(player.a.model, hcId);
    else applyCute(player.a, hcId);
    return;
  }
  const seq = ++titlePreviewSeq;
  const ok = await ensureModels([CLASSES[clsKey].model], '下載角色預覽中…');
  if (!ok || seq !== titlePreviewSeq || state !== 'title') return;
  await ensureHeroGender(clsKey, gId);
  if (seq !== titlePreviewSeq || state !== 'title') return;
  const prevRot = player && player.isPreview ? player.a.root.rotation.y : 0.28;
  disposePlayer(player);
  const c = CLASSES[clsKey];
  const a = new Actor(assets[c.model], 1.05, clsKey, gId);
  const equip = P.preview ? { ...(sv || P.refProfile(P.PREVIEW.from, clsKey, 'mid')).equip, wing: null } : {
    weapon: P.makeItem('weapon', 1, 0, 0, true),
    armor: P.makeItem('armor', 1, 0, 0, true),
    off: P.makeItem('off', 1, 0, 0, true),
    acc: P.makeItem('acc', 1, 0, 0, true),
    wing: null,
  };
  applyGear(a, clsKey, equip, { hairColor: hcId, wingColor: 'ice' });
  a.root.add(blobShadow(1.6));
  a.root.position.set(0, 0, 0);
  a.root.rotation.y = prevRot;
  a.play(c.anim.idle);
  scene.add(a.root);
  player = { a, c, key: clsKey, pos: a.root.position, aura: null, isPreview: true };
}
const title3dEl = $('title-3d');
title3dEl.addEventListener('pointerdown', (ev) => {
  if (!CAMP2 || state !== 'title' || !player) return;
  titleRotDrag = { pid: ev.pointerId, lastX: ev.clientX };
  try { title3dEl.setPointerCapture(ev.pointerId); } catch (_) {}
  title3dEl.classList.add('grabbing');
});
title3dEl.addEventListener('pointermove', (ev) => {
  if (!titleRotDrag || titleRotDrag.pid !== ev.pointerId || !player) return;
  const dx = ev.clientX - titleRotDrag.lastX;
  titleRotDrag.lastX = ev.clientX;
  player.a.root.rotation.y += dx * 0.013;
  const hint = $('title-3d-hint'); if (hint && Math.abs(dx) > 1) hint.classList.add('fade');
});
const titleRotEnd = (ev) => { if (!titleRotDrag || titleRotDrag.pid !== ev.pointerId) return; titleRotDrag = null; title3dEl.classList.remove('grabbing'); };
title3dEl.addEventListener('pointerup', titleRotEnd);
title3dEl.addEventListener('pointercancel', titleRotEnd);

function renderClassInfo(key) {
  if (pickedCls !== key || !pickedHair) pickedHair = P.defaultHairColor(key);
  pickedCls = key;
  const c = CLASSES[key], info = CLASS_INFO[key];
  document.querySelectorAll('.card').forEach(el => el.classList.toggle('sel', el.dataset.cls === key));
  const bars = [
    ['生命', c.hp, 600, '#49c96d'],
    ['攻擊', c.atk, 32, '#ff7a5c'],
    ['防禦', c.def, 18, '#55a6ff'],
    ['跑速', c.speed, 7.0, '#f5b638'],
  ].map(([lb, val, max, col]) =>
    `<div class="cbar"><span class="clb">${lb}</span><div class="ctrk"><i style="width:${Math.min(100, val / max * 100).toFixed(1)}%;background:${col}"></i></div><b>${val}</b></div>`
  ).join('');
  const sks = c.skills.map(sk => {
    const nm = sk.name.replace('<br>', ''), txt = P.SKILL_TEXT[sk.id] || [''];
    return `<div class="csk ${sk.ult ? 'ult' : ''}"><span class="csk-n">${nm}${sk.ult ? '<em>大招</em>' : ''}</span><span class="csk-d">${txt[0]}</span></div>`;
  }).join('');
  const genderHtml = NewHero.FEMALE_HERO_READY ? `<div id="gender-pick">
    <div class="gp-head"><span>🎭 選擇角色外型（免費・數值完全相同）</span><b id="gp-cur">${pickedGender === 'female' ? '👧 女生' : '👦 男生'}</b></div>
    <div class="gp-row">
      <button type="button" class="gswatch ${pickedGender !== 'female' ? 'on' : ''}" data-gender="male">👦 男生</button>
      <button type="button" class="gswatch ${pickedGender === 'female' ? 'on' : ''}" data-gender="female">👧 女生</button>
    </div>
  </div>` : '';
  const hairHtml = CAMP2 ? (() => {
    const cur = P.HAIR_COLORS[pickedHair] || P.HAIR_COLORS[P.defaultHairColor(key)];
    const sw = P.HAIR_COLOR_LIST.map(hc =>
      `<button type="button" class="hswatch ${hc.id === cur.id ? 'on' : ''}" data-hair="${hc.id}">
        <i style="background:linear-gradient(135deg,${hc.pal[2]},${hc.pal[1]} 55%,${hc.pal[0]})"></i><span>${hc.name}</span>
      </button>`
    ).join('');
    return `<div id="hair-pick"><div class="hp-head"><span>🎨 選擇頭髮顏色（免費）</span><b id="hp-cur" style="color:${cur.pal[0]}">${cur.name}</b></div><div class="hp-row">${sw}</div></div>`;
  })() : '';
  const el = $('cls-info');
  el.style.setProperty('--cc', info.color);
  el.innerHTML = `<div class="ci-head"><span class="ci-ic">${info.icon}</span><div><b>${c.name}</b> <span class="ci-tag">${info.tag}</span><small>${info.role}</small></div></div>
    <div class="ci-grid">
      <div class="ci-left"><div class="ci-sec">基礎能力</div>${bars}<div class="ci-guard"><b>🛡️ ${info.guardTitle}</b><small>${info.guard}</small></div></div>
      <div class="ci-right"><div class="ci-sec">職業技能（共 5 招）</div><div class="ci-skills">${sks}</div></div>
    </div>
    ${genderHtml}
    ${hairHtml}
    ${P.preview ? '<div class="pv-pick-note">選好後，今天都用這個職業；明天可以再換</div>' : ''}
    <button id="b-confirm" class="btn confirm-btn">${P.preview ? `今天玩「${c.name}」` : `確定選擇「${c.name}」`}</button>`;
  el.classList.remove('hidden');
  if (CAMP2 && state === 'title' && (!sv || pvNeedPick())) {
    $('title').classList.add('has-3d');
    $('title-3d').classList.remove('hidden');
    updateTitlePreview(key, pickedHair, pickedGender);
  }
}
// 已有存檔：開始畫面用自己的營地和角色當背景（等學習頁關掉、真的看得到時才建立）
let titleSeq = 0;
async function buildTitleHome() {
  titleHome = true; const seq = ++titleSeq;
  if (!isModelReady(CLASSES[sv.cls].model) && !(await ensureModels([CLASSES[sv.cls].model], '準備角色中…'))) return;
  await ensureHeroGender(sv.cls, sv.gender);
  if (seq !== titleSeq || state !== 'title' || !sv || player) return;
  setWorld(sv.stage, P.isBossStage(sv.stage));
  player = newPlayer(sv.cls); player.pos.set(0, 0, 0); player.a.root.rotation.y = 0.22; player.a.play(player.c.anim.idle);
  spawnPet();
  $('title').classList.add('home-3d'); $('title-3d').classList.remove('hidden');
  const tt = P.titleText(sv);
  $('title-3d-badge').innerHTML = `<span>${tt ? `✦ ${escHtml(tt)}　` : ''}Lv.${sv.level} ${P.advName(sv)}</span>`;
}
function renderTitleProg() {
  const el = $('title-prog'), t = sv && !pvNeedPick() ? Study.todayProgress() : null;
  el.classList.toggle('hidden', !t); if (!t) return;
  el.innerHTML = `<div><b>${t.allDone ? '今天的學習完成了！' : `今天的學習 ${t.done} / ${t.total} 科`}</b><span>${t.subjects.map(x => `<i class="${x.done ? 'on' : ''}">${x.icon}</i>`).join('')}</span></div><p><i style="width:${Math.round(t.done / Math.max(1, t.total) * 100)}%"></i></p>`;
}
function showTitle() {
  if (pvStale()) return;
  titleHome = false; titleSeq++; $('title').classList.remove('home-3d');
  AU.music('camp', 0);
  cleanup(); player = null;
  if (coopMod && coopMod.getState().code && $('coop-modal').classList.contains('hidden')) {
    coopMod.leave().catch(() => {});
  } state = 'title'; pickedCls = null; titleRotDrag = null; titlePreviewSeq++;
  const pick = !sv || pvNeedPick(), want3d = CAMP2 && pick;
  if (P.preview && sv && pick) { pickedHair = sv.hairColor; pickedGender = sv.gender; }
  $('camp').classList.add('hidden'); $('hud').classList.add('hidden'); $('result').classList.add('hidden'); $('pet-pick').classList.add('hidden'); $('wing-cmp-modal').classList.add('hidden'); closeConfirmModal(false); $('title').classList.remove('hidden');
  $('title').classList.toggle('camp2-title', CAMP2);
  $('title').classList.toggle('has-3d', want3d);
  $('title-3d').classList.toggle('hidden', !want3d);
  const th = $('title-3d-hint'); if (th) th.classList.remove('fade');
  $('b-winter').classList.toggle('hidden', !WT.live(P.today()));
  $('cont').classList.toggle('hidden', pick); $('cards').classList.toggle('hidden', !pick);
  $('title').classList.toggle('pv-pick', P.preview && pick);
  if (P.preview) $('title').querySelector('.sub').textContent = pick ? `🎮 假期搶先玩・第 ${sv ? sv.stage : P.PREVIEW.from} 關　今天想玩哪個職業？` : '🎮 假期搶先玩（不影響正式進度）';
  $('cls-info').classList.add('hidden');
  document.querySelectorAll('.card').forEach(c => c.classList.remove('sel'));
  if (sv) $('b-cont').innerHTML = `繼續冒險<small>第 ${sv.stage} 關${P.isBossStage(sv.stage) ? '・Boss' : ''}</small>`;
  $('title').classList.toggle('has-save', !pick); renderTitleProg();
  if (want3d) { setWorld(1, false); renderClassInfo(P.preview && sv ? sv.cls : 'knight'); }
}
$('b-cont').addEventListener('click', () => openCamp());
// ================= 家長試玩關卡：用該關的「參考角色」（等級、裝備、寵物、翅膀、召喚都照進度）直接打，不存檔 =================
let demoBak = null, demoCls = '', demoTier = 'mid', demoSt = 4;
// 試玩角色強度：基準＝運氣差；認真＝每天認真玩的中位數；好運＝認真玩又運氣好（前 10%，受當時資源限制）；滿裝＝全身傳說 +12
const DEMO_TIER = { base: { name: '基準' }, mid: { name: '認真' }, lucky: { name: '好運' }, max: { name: '滿裝' } };
const demoJobNow = () => demoCls || (CT_JOBS.find(j => j[0] === sv.adv) || CT_JOBS.find(j => j[2] === sv.cls) || CT_JOBS[0])[0];   // 沒選過就用孩子目前的職業
function demoHtml() {
  const rows = P.CHAPTER_NAMES.map((nm, i) => {
    const b = i * P.CH_LEN;
    const boss = [8, 16, 24].map(r => { const st = b + r; return `<div class="demo-row demo-boss-line"><span class="demo-boss-nm">${r === 24 ? '👑 ' : ''}第 ${st} 關　<b>${bossTitle(st)}</b></span><span class="demo-boss-act"><button class="mini" data-p="demo" data-st="${st}" aria-label="第 ${st} 關 ${bossTitle(st)} 整關試玩">整關</button><button class="mini boss-direct" data-p="demoBoss" data-st="${st}" aria-label="直打 ${bossTitle(st)}">⚡ 直打 Boss</button></span></div>`; }).join('');
    return `<div class="demo-ch"><div class="demo-row"><b>第 ${i + 1} 章</b><span class="demo-btns"><button class="mini alt" data-p="demo" data-st="${b + 1}">第 ${b + 1} 關（一般關）</button></span></div>${boss}</div>`;
  }).join('') + `<div class="demo-ch"><div class="demo-row"><b>🐉 星級龍</b><span class="demo-btns">${[1, 2, 3].map(k => `<button class="mini" data-p="demoStar" data-star="${k}">${'★'.repeat(k)} ${DRAGON_STAR[k].name}</button>`).join('')}</span></div><div class="demo-row demo-boss-row"><span class="demo-boss-lbl">直打星龍</span><span class="demo-btns">${[1, 2, 3].map(k => `<button class="mini boss-direct" data-p="demoStarBoss" data-star="${k}">⚡ ${'★'.repeat(k)} 直打</button>`).join('')}</span></div></div>`
    + (BETA ? `<div class="demo-ch"><div class="demo-row demo-sp-row"><b>🧪 特殊關卡</b><span class="demo-btns">${P.SPECIAL_LIST.filter(sp => P.isSpecialLoaded(sp.id)).map(sp => `<button class="mini alt" data-p="demoSpecial" data-sp="${sp.id}">${sp.icon} ${sp.name}</button>`).join('')}</span></div></div>` : '');
  return `<div class="pdemo"><div class="prow"><button class="mini sbx-entry" data-p="sandbox">🧪 自選測試角色（技能／等級／裝備／翅膀／寵物，可看外觀或直接打 Boss）</button></div><div class="prow demo-ctrl"><span>🎮 家長試玩關卡<small>照該關的等級與轉職進度直接開打，不存檔、不影響孩子的進度<br>基準＝全身稀有（後半傳武）｜認真＝每天認真玩、打到那一關時一般會有的裝備｜好運＝同樣認真但運氣好（不一定全滿）｜滿裝＝全身傳說 +12<br>約第 34～40 關起（Lv.${P.ADV_LV[0]}）才會轉職，前面的關卡會用劍士或法師</small></span><span class="demo-sels"><select id="p-demo-tier">${Object.entries(DEMO_TIER).map(([v, t]) => `<option value="${v}" ${demoTier === v ? 'selected' : ''}>${t.name}</option>`).join('')}</select><select id="p-demo-cls">${CT_JOBS.map(([v, t]) => `<option value="${v}" ${demoJobNow() === v ? 'selected' : ''}>${t}</option>`).join('')}</select></span></div><div class="prow demo-ctrl"><span><b>選任何一關</b><small>第 1～120 關都可以，選好按「試玩這一關」</small></span><span class="demo-sels"><select id="p-demo-st">${Array.from({ length: P.STAGES }, (_, i) => `<option value="${i + 1}" ${demoSt === i + 1 ? 'selected' : ''}>第 ${i + 1} 關${P.isBossStage(i + 1) ? '（Boss）' : ''}</option>`).join('')}</select><button class="mini" data-p="demoAny">試玩這一關</button><button class="mini alt" data-p="peekMap">🗺️ 看章節地圖</button></span></div><div class="prow demo-ctrl"><span><b>🎰 星光小瑪莉</b><small>學習完成後的抽獎，可以一直玩，也能指定看哪個獎項；不會存檔</small></span><span class="demo-sels"><button class="mini" data-p="peekSlot">試玩小瑪莉</button></span></div>${rows}</div>`;
}
async function startDemo(stage, jobId, star = 0, directBoss = false, special = '') {
  if (demoBak || sbxBak) return;   // 測試角色還開著時不能再疊一層，不然會把測試角色存成孩子的
  demoBak = sv || NO_SAVE; P.setSaveLock(true);
  const tier = winter ? 'lucky' : DEMO_TIER[demoTier] ? demoTier : 'base';
  const [job, , key] = ctJob(jobId);
  sv = P.refProfile(stage, key, tier); if (sv.adv) sv.adv = job;
  sv.pin = demoBak.pin; sv.potions = 3;
  sv.gender = P.normalizeGender(winter ? winter.gender : demoBak && demoBak.gender);
  if (star) sv.cleared = P.STAGES;   // 試玩星級龍＝已破關
  $('parent').classList.add('hidden');
  await startStage(star ? { stage, demo: true, challenge: true, star } : (special ? { stage, demo: true, special } : { stage, demo: true }));
  if (state !== 'play') { endDemo(); return; }
  if (directBoss) sbxJumpLastWave();
}
// ================= 家長雙人合作試打：兩台 iPad 各選職業，房主選 Boss，等級與裝備直接給該關「認真」程度；不存檔 =================
const CT_JOBS = [['paladin', '聖騎士', 'knight'], ['berserker', '狂戰士', 'knight'], ['elem', '元素大法師', 'mage'], ['star', '星辰祭司', 'mage']];
const NO_SAVE = {};   // 這台還沒有角色時，用來記住「原本沒有存檔」
const ctPick = { boss: '8', job: 'paladin', from: 'boss' };
let coopTry = null;   // { role, job, stage, star, direct }；房客連上房主後才知道 stage
const ctJob = (id) => CT_JOBS.find(j => j[0] === id) || CT_JOBS[0];
const ctBossName = (c) => (c.star ? `${'★'.repeat(c.star)} ${DRAGON_STAR[c.star].name}` : `第 ${c.stage} 關 ${bossTitle(c.stage)}`);
// 對方傳來的設定先檢查再用
function ctCfg(t) {
  const stage = Math.round(Number(t && t.stage)), star = Math.min(3, Math.max(0, Math.round(Number(t && t.star)) || 0));
  if (!P.isBossStage(stage) || (star && stage !== P.STAGES)) return null;
  return { stage, star, direct: Boolean(t.direct) };
}
function ctSave(jobId, c) {
  const [job, , key] = ctJob(jobId), s = P.refProfile(c.stage, key, 'mid');
  if (s.adv) s.adv = job;
  s.potions = 3; if (c.star) s.cleared = P.STAGES;
  return s;
}
function ctSetSave() {
  sv = ctSave(coopTry.job, coopTry);
  sv.pin = demoBak.pin || ''; sv.name = demoBak.name || ''; sv.gender = P.normalizeGender(demoBak.gender);
}
// 隊友的等級、裝備一律由這台照同一套規則算，兩台數值才會一致
function ctPeer(peer, c) {
  return { ...P.coopProfileStats(ctSave(peer.trial && peer.trial.job, c)), name: peer.name || '', gender: peer.gender, trial: peer.trial };
}
const ctStartOpts = () => (coopTry ? { demo: true, ...(coopTry.star ? { challenge: true, star: coopTry.star } : {}) } : {});
function coopTryHtml() {
  const opt = (list, cur) => list.map(([v, t]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${t}</option>`).join('');
  const bosses = P.CHAPTER_NAMES.map((nm, i) => `<optgroup label="第 ${i + 1} 章 ${nm}">${opt([8, 16, 24].map(r => { const st = i * P.CH_LEN + r; return [String(st), ctBossName({ stage: st })]; }), ctPick.boss)}</optgroup>`).join('')
    + `<optgroup label="星級龍">${opt([1, 2, 3].map(k => [`s${k}`, ctBossName({ star: k })]), ctPick.boss)}</optgroup>`;
  return `<div class="ct-card" id="ct-card"><b>👫 雙人合作試打</b>
  <small>兩台 iPad 都打開這裡。兩人都直接用該關「認真」程度的等級和裝備，不會存檔，也不影響孩子的進度。</small>
  <label><span>這台的職業</span><select id="ct-job">${opt(CT_JOBS, ctPick.job)}</select></label>
  <small>第 1 章的 Boss 還沒到轉職等級時，會用劍士或法師。</small>
  <label><span>要打的 Boss</span><select id="ct-boss">${bosses}</select></label>
  <label><span>從哪裡開始</span><select id="ct-from">${opt([['boss', '直接打 Boss'], ['all', '從第 1 波開始']], ctPick.from)}</select></label>
  <div class="ct-btns"><button class="mini" data-p="ctHost">開房間</button><button class="mini alt" data-p="ctJoin">輸入房號加入</button></div>
  <small>開房間的那台決定 Boss，加入的那台只要選職業。</small></div>`;
}
function startCoopTry(role) {
  if (demoBak || sbxBak || coopTry) return;
  const star = ctPick.boss[0] === 's' ? +ctPick.boss[1] : 0;
  coopTry = { role, job: ctPick.job, stage: star ? P.STAGES : role === 'host' ? +ctPick.boss : 8, star: role === 'host' ? star : 0, direct: ctPick.from === 'boss' };
  if (role === 'guest') coopTry.stage = 8;
  demoBak = sv || NO_SAVE; P.setSaveLock(true); ctSetSave();
  openCoopModal();
  if (role === 'host') startCoopHost(); else { coopView = 'keypad'; renderCoopModal(); }
}
// ================= 家園訓練場：用存檔分身練習，不存進度；時間算營地時間 =================
ENEMY.dummy = { name: '練習木樁', hp: 9999, atk: 24, def: 2, speed: 0.01, radius: 0.75, build: 'dummy', moves: [], burst: '#e2b659' }; BUILD.dummy = () => buildDummy(THREE);
let trainHome = false;
const TR = createTraining({
  P, cls: () => sv.cls, sv: () => sv, player: () => player, detail: (id) => buildSkillDetail(id), stats: () => stats, now: () => performance.now() / 1000,
  skillName: (id) => (SKILL_DEFS[id] ? SKILL_DEFS[id].name : id).replace(/<br\s*\/?>/gi, ''), hasMageShield: () => !!player && mshPct(player) > 0,
  clearMobs: () => { enemies.forEach(e => { clearTele(e); disposeEnemy(e); e.bar && e.bar.remove(); }); enemies.length = 0; projectiles.forEach(b => scene.remove(b.m)); projectiles.length = 0; teles.forEach(t => { t.dead = true; }); clearHazards(); timers.length = 0; },
  center: () => { if (player) { player.pos.set(0, 0, 0); player.facing = Math.PI; } },
  spawnDummy: (x, z) => { const e = spawnEnemy('dummy', new THREE.Vector3(x, 0, z)); e.hp = e.maxHp = 1e6; e.homeX = x; e.homeZ = z; return e; },
  spawnFoe: (x, z) => { const e = spawnEnemy('general', new THREE.Vector3(x, 0, z), false, true); makeBoss(e); e.hp = e.maxHp = 1e6; e.homeX = x; e.homeZ = z; return e; },
  warn: (m) => { if (!player) return; telegraph(player.pos.clone(), 1.7, 0.8); later(0.8, () => { if (mode === 'train' && player && m.alive) { skFx('bPop', player.pos.clone(), { R: 1.5, th: '#ff8a5c' }); hurtPlayer(m, 1.4); } }); },
  move: (e, m) => { teleOwner = e; try { startMove(e, m); } finally { teleOwner = null; } },
  swapSkill: (id) => { sv.skSlots = [id, P.skSlotsOf(sv.cls, sv.level, sv.sl, sv.skSlots).find(x => x !== id)]; if (startStageNow({ stage: curStage, demo: true, train: true })) TR.begin(id); },
  quit: () => endDemo(),
  saveTime: () => { if (TEST || !demoBak || demoBak === NO_SAVE) return; demoBak.campUsed = Math.max(demoBak.campUsed || 0, sv.campUsed || 0); P.setSaveLock(false); P.save(demoBak); P.setSaveLock(true); },
});
async function startTraining(skill = '') {
  if (demoBak || sbxBak || !sv || state !== 'camp') return;
  if (!TEST && P.campLeft(sv) <= 0) { toast('⏰ 今天的營地時間用完了，明天再來練習！'); return; }
  trainHome = BETA && HW.isActive(); closeSkillTip();
  demoBak = sv; P.setSaveLock(true); sv = JSON.parse(JSON.stringify(demoBak)); sv.potions = 3;
  if (skill && P.SKILL_POOL[sv.cls].includes(skill) && P.skLv(sv, skill) > 0) { const cur = P.skSlotsOf(sv.cls, sv.level, sv.sl, sv.skSlots); if (!cur.includes(skill)) sv.skSlots = [skill, cur[0]]; }
  let st = Math.min(P.STAGES, Math.max(1, sv.stage || 1)); if (P.isBossStage(st)) st--;
  let ok = false; try { ok = await startStage({ stage: st, demo: true, train: true }); } catch (e) { console.error(e); }
  if (!ok || state !== 'play') { endTraining(); return; }
  TR.begin(skill);
}
async function endTraining() {
  const used = sv && sv.campUsed || 0; cleanup(); player = null;
  sv = demoBak; demoBak = null; P.setSaveLock(false); if (!TEST) { sv.campUsed = Math.max(sv.campUsed || 0, used); P.save(sv); }
  $('hud').classList.add('hidden'); $('pause').classList.add('hidden');
  await openCamp(); if (trainHome && state === 'camp') HW.enter(); trainHome = false;
}
document.addEventListener('click', (ev) => { const b = ev.target.closest('[data-train]'); if (b) { ev.stopPropagation(); startTraining(b.dataset.train); } }, true);
function endDemo() {
  if (!demoBak) return;
  if (mode === 'train' && !coopTry) { mode = 'main'; endTraining(); return; }
  coopTry = null;
  cleanup(); player = null;
  if (coopMod && coopMod.getState().code && $('coop-modal').classList.contains('hidden')) {
    coopMod.leave().catch(() => {});
  }
  sv = demoBak === NO_SAVE ? null : demoBak; demoBak = null; if (!sbxBak) P.setSaveLock(false);
  $('hud').classList.add('hidden'); $('result').classList.add('hidden'); $('pause').classList.add('hidden');
  if (winter) { winterEnd(); return; }   // 孩子在玩：回選單，不能打開家長專區
  showTitle(); renderParent(); $('parent').classList.remove('hidden');
}
// ================= 寒假搶先玩：家長開放後，孩子自己選 5 天份的內容；內容與時間在 winter.js =================
let winter = null;   // 正在玩的項目 { it, cfg, gender, prefs, over, acc }
function openWinter() {
  if (demoBak || sbxBak) return;
  WT.setOut(false);
  if (!BETA) { WT.setGo(true); location.reload(); return; }   // 這台關掉小遊戲時，重新載入後只在搶先玩裡開啟
  let el = $('winter');
  if (!el) {
    el = document.createElement('div'); el.id = 'winter'; document.body.appendChild(el);
    el.addEventListener('click', (ev) => {
      const b = ev.target.closest('button[data-wt]'); if (!b || b.disabled) return;
      const k = b.dataset.wt, v = b.dataset.v;
      if (k === 'back') { closeWinter(); return; }
      if (k === 'play') { winterPlay(v); return; }
      const c = WT.read(); c[k] = v; WT.write(c); renderWinter();
    });
  }
  renderWinter(); el.classList.remove('hidden');
}
function renderWinter() {
  const el = $('winter'), old = el.querySelector('.wt-days'), x = old ? old.scrollLeft : 0, y = el.scrollTop;
  el.innerHTML = WT.menuHtml(P.today(), { names: P.SPECIAL_META, boss: (st) => escHtml(bossTitle(st)), map: mapUrl, girl: NewHero.FEMALE_HERO_READY, gender: P.normalizeGender(sv && sv.gender) });
  el.querySelector('.wt-days').scrollLeft = x; el.scrollTop = y;
}
function closeWinter() {
  WT.setOut(true); $('winter').classList.add('hidden');
  if (WT.wantGo()) { WT.setGo(false); let off = false; try { off = localStorage.getItem('heroFeatOff') === '1'; } catch (_) {} if (off) { location.reload(); return; } }
  showTitle();
}
async function winterPlay(key) {
  const it = WT.find(key), cfg = WT.read();
  if (!it || winter || demoBak || sbxBak) return;
  if (!WT.live(P.today(), cfg)) { renderWinter(); return; }
  winter = { it, cfg, gender: cfg.gender || P.normalizeGender(sv && sv.gender), prefs: WT.snapPrefs(), over: false, acc: 0 };
  $('winter').classList.add('hidden'); $('title').classList.add('hidden');
  try { await startDemo(it.stage, cfg.cls === 'mage' ? 'elem' : 'paladin', 0, !!it.boss, it.special || ''); }
  catch (e) { console.error(e); toast('這一關載入失敗，請再試一次'); endDemo(); }
}
function winterSave() {   // 家長可能同時改過設定：只更新剩餘時間和玩過的勾
  const c = WT.read(); c.left = winter.cfg.left; c.done = winter.cfg.done; WT.write(c);
}
function winterTick(dt) {
  const w = winter; w.cfg.left = Math.max(0, w.cfg.left - dt); w.acc += dt;
  if (w.acc >= 5) { w.acc = 0; winterSave(); }
  if (w.cfg.left <= 0 && !w.over) { w.over = true; winterSave(); banner('⏰ 搶先玩的時間到了！打完這一場就結束', 2.5); }
}
function winterDone(win, lines) {
  const d = winter.cfg.done, k = winter.it.k; d[k] = Math.max(d[k] || 0, win ? 2 : 1); winterSave();
  lines.push(`<b style="color:#49c96d">${win ? '過關了！選單裡已經打勾' : '沒關係，可以再挑戰一次'}</b>`, '<small>搶先玩沒有獎勵，也不影響正式進度</small>');
}
function winterEnd() {
  winterSave(); WT.restorePrefs(winter.prefs); winter = null;
  showTitle(); openWinter();
}
function winterAction(k) {
  const c = WT.read();
  if (k === 'wtOn') {
    c.min = +$('pv-wmin').value || 20; c.day = P.today(); c.left = c.min * 60;
    if (!WT.write(c)) { alert('儲存失敗，請檢查 iPad 空間'); return; }
    WT.setOut(true); toast(`❄️ 寒假搶先玩已開放 ${c.min} 分鐘`);
  } else if (k === 'wtOff') { c.left = 0; WT.write(c); toast('寒假搶先玩已關閉'); }
  else { parentFromStudy = false; $('parent').classList.add('hidden'); showTitle(); openWinter(); return; }
  renderParent();
}
// ================= 家長自選測試角色：自己挑職業、關卡、等級、轉職、技能與等級、每件裝備、翅膀、寵物、髮色，看外觀／數值／開打／直打 Boss；不存檔 =================
let sbxBak = null, sbxTimer = 0;
const SBX_SLOT_NAME = { weapon: '武器', off: '副手', armor: '盔甲', acc: '飾品' };
const sbxCfg = { cls: 'knight', gender: 'male', stage: 49, level: 0, adv: 'auto', skSlots: ['spin', 'bash'], sl: {}, eq: { weapon: [3, 2, 7], off: [3, 2, 7], armor: [3, 2, 7], acc: [3, 2, 7] }, wing: 'n', wingColor: 'ice', pet: 'starling', hair: '', summon: 1 };
const sbxSkName = (id) => (SKILL_DEFS[id] ? SKILL_DEFS[id].name : id).replace(/<br\s*\/?>/gi, '');
function sbxNormSkills() {
  const pool = P.SKILL_POOL[sbxCfg.cls] || P.SKILL_POOL.knight;
  const out = [];
  if (Array.isArray(sbxCfg.skSlots)) {
    for (const id of sbxCfg.skSlots) if (pool.includes(id) && !out.includes(id) && out.length < 2) out.push(id);
  }
  for (const id of pool) if (out.length < 2 && !out.includes(id)) out.push(id);
  sbxCfg.skSlots = out;
  if (!sbxCfg.sl || typeof sbxCfg.sl !== 'object') sbxCfg.sl = {};
  for (const id of P.SKILL_IDS[sbxCfg.cls]) {
    const v = Math.round(+sbxCfg.sl[id] || 0);
    sbxCfg.sl[id] = v > 0 ? Math.min(P.skMax(id), Math.max(1, v)) : 0;
  }
}
function sbxJumpLastWave() {
  if (state !== 'play' || !curWaves || !curWaves.length) return;
  timers = [];
  enemies.forEach(e => { disposeEnemy(e); e.bar && e.bar.remove(); });
  enemies.length = 0;
  startWave(curWaves.length - 1);
}
function sbxSetFold(el, fold) {
  if (!el) return;
  el.classList.toggle('fold', !!fold);
  const fb = el.querySelector('button[data-sbx="fold"]');
  if (fb) fb.textContent = fold ? '展開' : '收合';
}
function sbxBuild() {
  sbxNormSkills();
  const c = sbxCfg, st = Math.max(1, Math.min(P.STAGES, Math.round(+c.stage) || 1));
  const s = P.refProfile(st, c.cls, 'base');
  s.pin = (sbxBak || sv || {}).pin || '';
  const setLv = (lv) => {
    s.level = Math.min(P.MAX_LV, Math.max(1, Math.round(lv)));
    const pts = (s.level - 1) * P.STAT_PER_LV, main = Math.round(pts * 0.6);
    s.statPts = 0;
    s.stats = { str: c.cls === 'knight' ? main : 0, int: c.cls === 'mage' ? main : 0, vit: pts - main, agi: 0 };
  };
  if (+c.level > 0) {
    setLv(+c.level);
    s.sl = {};
  }
  const needLv = Math.max(
    1,
    ...c.skSlots.map(id => P.skLearnLv(id)),
    ...P.SKILL_FIXED[c.cls].filter(id => +(c.sl[id] || 0) > 0).map(id => P.skLearnLv(id))
  );
  if (s.level < needLv) setLv(needLv);
  s.skSlots = [...c.skSlots];
  if (!s.sl) s.sl = {};
  for (const id of P.SKILL_IDS[c.cls]) {
    const lv = Math.round(+(c.sl[id] || 0));
    if (lv > 0) s.sl[id] = Math.min(P.skMax(id), Math.max(1, lv));
  }
  if (c.adv === 'none') { s.adv = null; s.advT = 0; }
  else if (c.adv !== 'auto') { const [path, t] = c.adv.split(':'); s.adv = path; s.advT = +t; }
  for (const slot of P.SLOTS) {
    const [ch, r, pl] = c.eq[slot];
    s.equip[slot] = +ch > 0 ? P.makeItem(slot, +ch, +r, +pl) : null;
  }
  if (c.wing === 'none') { s.equip.wing = null; s.wingBag = []; s.wingGot = false; s.wingAwakened = false; }
  else {
    const wMap = {
      n: ['ice', false], aw: ['ice', true],
      tech: ['tech', false], tech_aw: ['tech', true],
      dragon: ['dragon', false], dragon_aw: ['dragon', true],
      bat: ['bat', false], bat_aw: ['bat', true],
      angel: ['angel', false], angel_aw: ['angel', true],
      star: ['star', false], star_aw: ['star', true],
    };
    const [wKind, wAw] = wMap[c.wing] || ['ice', false];
    s.equip.wing = P.makeWing(null, wAw, wKind);
    s.wingBag = wKind !== 'ice' ? [P.makeWing(null, wAw, 'ice')] : [];
    s.wingGot = true; s.wingAwakened = wAw;
  }
  s.wingColor = c.wingColor || 'ice';
  s.petPicked = true; s.petPickPending = false;
  if (c.pet) { s.pets = [c.pet]; s.activePet = c.pet; } else { s.pets = []; s.activePet = ''; }
  if (c.hair) s.hairColor = c.hair;
  s.gender = P.normalizeGender(c.gender);
  s.summonGot = !!+c.summon;
  s.stage = st; s.cleared = st - 1; s.coins = 99999; s.stones = 999; s.potions = 3; s.freeWingRerolls = 3;
  return s;
}
function sbxOpt(list, cur) { return list.map(([v, t]) => `<option value="${v}" ${String(cur) === String(v) ? 'selected' : ''}>${t}</option>`).join(''); }
function sbxSkLvOpts(id, cur) {
  const max = P.skMax(id), list = [[0, '自動']];
  for (let lv = 1; lv <= max; lv++) {
    const tag = P.skAw(id, lv) && !P.skAw(id, lv - 1) ? ' 覺醒' : P.skS3(id, lv) && !P.skS3(id, lv - 1) ? ' 強化' : '';
    list.push([lv, `Lv.${lv}${tag}`]);
  }
  return sbxOpt(list, cur || 0);
}
function sbxHtml() {
  sbxNormSkills();
  const c = sbxCfg, A = P.ADV[c.cls];
  const st = Math.max(1, Math.min(P.STAGES, Math.round(+c.stage) || 1));
  const ch = P.chapterOf(st), rel = P.relOf(st), bType = P.BOSS_STAGES[rel];
  const baseLv = +c.level > 0 ? Math.min(P.MAX_LV, Math.max(1, Math.round(+c.level))) : P.refProfile(st, c.cls, 'base').level;
  const advOpts = [['auto', '照關卡進度'], ['none', '未轉職'], ...Object.entries(A).flatMap(([k, a]) => [[`${k}:1`, `一轉 ${a.name[0]}`], [`${k}:2`, `二轉 ${a.name[1]}`]])];
  const pool = P.SKILL_POOL[c.cls], fixed = P.SKILL_FIXED[c.cls];
  const poolOpts = pool.map(id => {
    const lvReq = P.skLearnLv(id);
    return [id, `${sbxSkName(id)}${lvReq > 1 ? ` (Lv${lvReq})` : ''}`];
  });
  const atkRows = [0, 1].map(idx => {
    const sid = c.skSlots[idx], lvReq = P.skLearnLv(sid);
    return `<div class="sbx-sk-row"><b>攻擊${idx + 1}</b><select data-skslot="${idx}">${sbxOpt(poolOpts, sid)}</select><select data-sklv="${sid}">${sbxSkLvOpts(sid, c.sl[sid] || 0)}</select>${lvReq > baseLv ? `<span class="sbx-lv-tag">Lv${lvReq}</span>` : ''}</div>`;
  }).join('');
  const fixItems = fixed.map(id => {
    const lvReq = P.skLearnLv(id);
    return `<label class="sbx-fix-item"><span>${sbxSkName(id)}${lvReq > baseLv ? `<em>Lv${lvReq}</em>` : ''}</span><select data-sklv="${id}">${sbxSkLvOpts(id, c.sl[id] || 0)}</select></label>`;
  }).join('');
  const needSkills = [...c.skSlots, ...fixed.filter(id => +(c.sl[id] || 0) > 0)].filter(id => P.skLearnLv(id) > baseLv);
  const needLv = needSkills.length ? Math.max(...needSkills.map(id => P.skLearnLv(id))) : 0;
  const lockedFixed = fixed.filter(id => !(+(c.sl[id] || 0) > 0) && P.skLearnLv(id) > baseLv);
  const skWarn = needSkills.length
    ? `<div class="sbx-warn">⚠️ ${needSkills.map(id => `${sbxSkName(id)} 角色 Lv${P.skLearnLv(id)} 才學會`).join('、')}（測試時自動升至 Lv.${needLv}）</div>`
    : lockedFixed.length
      ? `<div class="sbx-hint">💡 ${lockedFixed.map(id => `${sbxSkName(id)} 角色 Lv${P.skLearnLv(id)} 才學會`).join('、')}（設 Lv.1 以上可自動升等測試）</div>`
      : '';
  const chOpts = [[0, '不裝'], ...P.CHAPTER_NAMES.map((n, i) => [i + 1, `第${i + 1}章 ${n}`])];
  const rOpts = P.RARITY_NAME.map((n, i) => [i, n]);
  const plOpts = Array.from({ length: P.MAX_PLUS + 1 }, (_, i) => [i, `+${i}`]);
  const eqRows = P.SLOTS.map(slot => { const [chv, r, pl] = c.eq[slot];
    return `<div class="sbx-eq-row"><b>${SBX_SLOT_NAME[slot] || slot}</b><select data-eq="${slot}" data-i="0">${sbxOpt(chOpts, chv)}</select><select data-eq="${slot}" data-i="1">${sbxOpt(rOpts, r)}</select><select data-eq="${slot}" data-i="2">${sbxOpt(plOpts, pl)}</select></div>`; }).join('');
  const sbxWingOpts = [
    ['none', '沒有'], ['n', '冰晶之翼'], ['aw', '覺醒・冰晶'],
    ['tech', '科技機翼'], ['tech_aw', '覺醒・科技'],
    ['dragon', '烈焰龍翼'], ['dragon_aw', '覺醒・龍翼'],
    ['bat', '暗夜蝠翼'], ['bat_aw', '覺醒・蝠翼'],
    ['angel', '聖光羽翼'], ['angel_aw', '覺醒・聖光'],
    ['star', '星辰幻翼'], ['star_aw', '覺醒・星辰'],
  ];
  const sbxCanDye = c.wing === 'n' || c.wing === 'aw';
  const foldEl = $('sbx');
  const folded = Boolean(foldEl && foldEl.classList.contains('fold'));
  return `<div class="sbx-h"><b>🧪 自選測試（不存檔）</b><button data-sbx="fold">${folded ? '展開' : '收合'}</button></div>
  <div class="sbx-body">
  <div class="sbx-g2">
    <div class="sbx-f"><b>職業</b><select data-k="cls">${sbxOpt([['knight', '劍士'], ['mage', '法師']], c.cls)}</select></div>
    <div class="sbx-f sbx-st-f"><b>關卡</b><input data-k="stage" type="number" min="1" max="${P.STAGES}" value="${st}"><span class="sbx-st-tag${bType ? ' boss' : ''}">第${ch}章${bType ? `・${bType}` : ''}</span></div>
    <div class="sbx-f"><b>等級</b><select data-k="level">${sbxOpt([[0, `照關卡(Lv${P.refProfile(st, c.cls, 'base').level})`], ...Array.from({ length: P.MAX_LV }, (_, i) => [i + 1, `Lv.${i + 1}`])], c.level)}</select></div>
    <div class="sbx-f"><b>轉職</b><select data-k="adv">${sbxOpt(advOpts, c.adv)}</select></div>
  </div>
  <div class="sbx-sub">⚔️ 技能：自選 2 招攻擊＋固定 3 招等級</div>
  <div class="sbx-sk-box">${atkRows}<div class="sbx-fix-grid">${fixItems}</div>${skWarn}</div>
  <div class="sbx-sub">🛡️ 裝備：章節／稀有度／強化</div>${eqRows}
  <div class="sbx-sub">✨ 外觀與夥伴</div>
  <div class="sbx-eq-row sbx-wing-row"><b>翅膀</b><select data-k="wing">${sbxOpt(sbxWingOpts, c.wing)}</select><select data-k="wingColor" ${sbxCanDye ? '' : 'disabled'}>${sbxOpt(P.WING_COLOR_LIST.map(w => [w.id, w.name]), c.wingColor)}</select></div>
  <div class="sbx-g2">
    <div class="sbx-f"><b>寵物</b><select data-k="pet">${sbxOpt([['', '沒有'], ...P.PET_LIST.map(p => [p.id, `${p.icon} ${p.name}`])], c.pet)}</select></div>
    <div class="sbx-f"><b>召喚</b><select data-k="summon">${sbxOpt([[1, '有'], [0, '沒有']], c.summon)}</select></div>
  </div>
  <div class="sbx-f sbx-hair-row"><b>髮色</b><select data-k="hair">${sbxOpt([['', '預設'], ...P.HAIR_COLOR_LIST.map(h => [h.id, h.name])], c.hair)}</select>${NewHero.FEMALE_HERO_READY ? `<b>外型</b><select data-k="gender">${sbxOpt([['male', '👦 男生'], ['female', '👧 女生']], c.gender || 'male')}</select>` : ''}</div>
  <div class="sbx-btns"><button data-sbx="apply">✅ 套用看營地</button><button data-sbx="go" class="sbx-go">⚔️ 開打</button><button data-sbx="boss" class="sbx-boss" title="跳至該關最後一波（非 Boss 關跳最後一波）">👑 直接打 Boss</button><button data-sbx="end" class="sbx-end">🚪 結束測試</button></div>
  <small>金幣 99999、寶石 999 可試商城；「直接打 Boss」跳該關最後一波；結束後還原孩子存檔。</small></div>`;
}
function sbxRender() { let el = $('sbx'); if (!el) { el = document.createElement('div'); el.id = 'sbx'; document.body.appendChild(el); sbxBind(el); } el.innerHTML = sbxHtml(); el.classList.remove('hidden'); }
function sbxBind(el) {
  el.addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.dataset.eq) { sbxCfg.eq[t.dataset.eq][+t.dataset.i] = +t.value; return; }
    if (t.dataset.skslot !== undefined) {
      const idx = +t.dataset.skslot, other = 1 - idx, val = t.value;
      sbxNormSkills();
      if (sbxCfg.skSlots[other] === val) sbxCfg.skSlots[other] = sbxCfg.skSlots[idx];
      sbxCfg.skSlots[idx] = val;
      sbxRender();
      return;
    }
    if (t.dataset.sklv) {
      sbxCfg.sl[t.dataset.sklv] = Math.max(0, Math.round(+t.value || 0));
      sbxRender();
      return;
    }
    if (t.dataset.k) {
      sbxCfg[t.dataset.k] = t.value;
      if (t.dataset.k === 'cls') {
        sbxCfg.adv = 'auto';
        sbxCfg.skSlots = P.SKILL_POOL[sbxCfg.cls].slice(0, 2);
        sbxCfg.sl = {};
        sbxRender();
      } else if (t.dataset.k === 'wing' || t.dataset.k === 'level' || t.dataset.k === 'stage') {
        sbxRender();
      }
    }
  });
  el.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button[data-sbx]'); if (!b) return;
    const k = b.dataset.sbx;
    if (k === 'fold') { sbxSetFold(el, !el.classList.contains('fold')); return; }
    if (k === 'end') { sbxEnd(); return; }
    if (state === 'play' || state === 'loot') { cleanup(); player = null; $('hud').classList.add('hidden'); $('pause').classList.add('hidden'); $('result').classList.add('hidden'); }
    sv = sbxBuild();
    if (k === 'apply') { await openCamp(); }
    if (k === 'go' || k === 'boss') {
      $('camp').classList.add('hidden');
      const ok = await startStage({ stage: sv.stage, demo: true });
      if (ok && state === 'play') {
        if (k === 'boss') sbxJumpLastWave();
        sbxSetFold(el, true);
      }
    }
  });
}
async function sbxStart() {
  if (sbxBak || demoBak) return;
  sbxBak = sv; P.setSaveLock(true);
  if (sbxBak && sbxBak.cls && sbxCfg.cls !== sbxBak.cls) {
    sbxCfg.cls = sbxBak.cls;
    sbxCfg.adv = 'auto';
    sbxCfg.skSlots = P.SKILL_POOL[sbxCfg.cls].slice(0, 2);
    sbxCfg.sl = {};
  }
  sbxNormSkills();
  $('parent').classList.add('hidden');
  sv = sbxBuild(); sbxRender();
  sbxSetFold($('sbx'), false);
  sbxTimer = setInterval(() => { if (sbxBak && sv) { sv.campUsed = 0; sv.battleUsed = 0; } }, 1000);
  await openCamp();
}
function sbxEnd() {
  if (!sbxBak) return;
  clearInterval(sbxTimer);
  cleanup(); player = null;
  sv = sbxBak; sbxBak = null; P.setSaveLock(false);
  const el = $('sbx'); if (el) el.classList.add('hidden');
  ['hud', 'result', 'pause', 'camp'].forEach(id => $(id) && $(id).classList.add('hidden'));
  showTitle(); renderParent(); $('parent').classList.remove('hidden');
}
// ================= 家長專區（4 位數密碼；忘記密碼用萬用碼 27140） =================
const MASTER_PIN = '27140';
// 還沒有角色時，密碼先記在學習存檔；有角色後以遊戲存檔為準
const parentPin = () => (P.preview ? P.mainPin() : sv && sv.pin) || Study.getSavedPin();
function setParentPin(pin) {
  Study.savePin(pin);
  if (P.preview) { P.patchMain({ pin }); return; }
  if (sv) { sv.pin = pin; if (!TEST) P.save(sv); }
}
function parentLogin() {
  const cur = parentPin();
  if (!cur) {
    const a = prompt('第一次使用：請設定 4 位數家長密碼'); if (a === null) return false;
    if (!/^\d{4}$/.test(a)) { alert('請輸入 4 位數字'); return false; }
    if (prompt('再輸入一次確認') !== a) { alert('兩次不一樣，請重來'); return false; }
    setParentPin(a); return true;
  }
  const a = prompt('請輸入家長密碼（忘記密碼請輸入萬用碼）'); if (a === null) return false;
  if (a === cur) return true;
  if (a === MASTER_PIN) { setParentPin(''); alert('萬用碼正確，請重新設定密碼'); if (parentLogin()) return true; setParentPin(cur); return false; }
  alert('密碼不對'); return false;
}
// GM 專區：試打、測試工具等進階項目，另外一組密碼（預設 0000，只記在這台裝置）
let gmOpen = false;
const gmPin = () => { try { return localStorage.getItem('heroGmPin') || '0000'; } catch (_) { return '0000'; } };
function gmLogin() {
  const a = prompt('請輸入 GM 專區密碼'); if (a === null) return false;
  if (a === gmPin()) return true;
  if (a === MASTER_PIN) { try { localStorage.removeItem('heroGmPin'); } catch (_) {} alert('萬用碼正確，GM 專區密碼已改回 0000'); return true; }
  alert('密碼不對'); return false;
}
function gmChangePin() {
  const a = prompt('請輸入新的 GM 專區密碼（4 位數字）'); if (a === null) return;
  if (!/^\d{4}$/.test(a)) { alert('請輸入 4 位數字'); return; }
  if (prompt('再輸入一次確認') !== a) { alert('兩次不一樣，請重來'); return; }
  try { localStorage.setItem('heroGmPin', a); toast('GM 專區密碼已更改'); } catch (_) { alert('這台裝置無法儲存密碼'); }
}
const gmEntryHtml = () => '<div class="prow"><span>GM 專區<small>主角外型、離線下載、試打與測試工具</small></span><button class="mini" data-p="gmOpen">GM 專區</button></div>';
const gmHeadHtml = () => '<div class="prow"><span><b>GM 專區</b></span><button class="mini gray" data-p="gmBack">← 回遊戲設定</button></div>';
const gmPinHtml = () => '<div class="prow"><span>更改 GM 專區密碼<small>只影響這台裝置；忘記時輸入家長萬用碼會改回 0000</small></span><button class="mini" data-p="gmPin">更改</button></div>';
let parentFromStudy = false;
function openParentPanel(tab, fromStudy) {
  if (!parentLogin()) return;
  parentTab = tab; parentFromStudy = fromStudy; gmOpen = false;
  if (fromStudy) Study.closeStudy();
  renderParent(); swRefreshStatus(); $('parent').classList.remove('hidden');
}
let parentTab = 'overview';
$('ptabs').addEventListener('click', (ev) => {
  const b = ev.target.closest('button[data-ptab]');
  if (!b) return;
  parentTab = b.dataset.ptab; gmOpen = false;
  renderParent();
});
function previewCardHtml() {
  const c = P.previewCfg(), t = P.today(), d = new Date(); d.setDate(d.getDate() + 6);
  const pad = (n) => String(n).padStart(2, '0'), wk = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const st = !c ? '未開放' : t < c.from ? `${c.from} 開始` : t > c.to ? '已結束' : `開放中，到 ${c.to}`, on = c && t <= c.to;
  return `<div class="pv-card" id="pv-card">
  <div class="prow"><span><b>🎮 假期搶先玩</b>：<b id="pv-st">${st}</b><small>從第 2 章第 ${P.PREVIEW.from} 關開始，附認真玩的裝備，還沒有翅膀。孩子每天自選劍士或法師。主線、小遊戲、無盡練功合計每天 15 分鐘，營地 5 分鐘。第 4 個遊玩日打 Boss。進度分開存，不影響下學期。</small></span></div>
  <div class="prow"><span>開始日期</span><input type="date" id="pv-from" value="${on ? c.from : t}"></div>
  <div class="prow"><span>結束日期<small>這天玩完就自動關閉</small></span><input type="date" id="pv-to" value="${on ? c.to : wk}"></div>
  <div class="prow"><span>要先完成當天學習才能玩</span><input type="checkbox" id="pv-study" ${c && c.study ? 'checked' : ''}></div>
  <div class="prow"><span><small>再次開放時會接著上次的進度</small></span><span><button class="mini" data-p="pvOn">${on ? '儲存' : '開放'}</button>${on ? ' <button class="mini alt" data-p="pvOff">現在關閉</button>' : ''} <button class="mini gray" data-p="pvReset">從頭重來</button></span></div></div>`;
}
function previewAction(k) {
  if (k === 'pvOn') {
    const from = $('pv-from').value, to = $('pv-to').value, start = Study.getSemesterDates().startDate, t = P.today();
    if (!from || !to || from > to || to < t) { alert('請檢查日期：結束日期不能早於開始日期或今天'); return; }
    if (t < start && to >= start) { alert(`結束日期要在開學日（${start}）之前`); return; }
    if (!P.setPreviewCfg({ from, to, study: $('pv-study').checked })) { alert('儲存失敗，請檢查 iPad 空間'); return; }
  } else if (k === 'pvOff') {
    if (!confirm('現在關閉假期搶先玩？進度會留著，下次開放可以接著玩。')) return;
    P.setPreviewCfg(null);
  } else {
    if (!confirm('把假期搶先玩的進度清掉，下次從第 25 關重新開始？（正式進度不受影響）')) return;
    P.wipePreview(); if (P.preview) { sv = null; pvReloading = true; location.reload(); return; }
    toast('假期搶先玩已重設');
  }
  if (!pvStale()) { toast('已儲存'); renderParent(); }
}
let diffSt = 0;   // 單關設定目前選的關卡
function diffHtml() {
  const d = readDiff(), st = diffSt || (diffSt = Math.max(1, Math.min(P.STAGES, (sv && sv.stage) || 1))), one = Object.entries(d.one), sp = P.isBossStage(st) ? null : P.specialStageOf(st);
  const btns = (k, on) => Object.entries(DIFF_LV).map(([id, [name]]) => `<button class="mini ${on === id ? '' : 'gray'}" data-p="${k}" data-lv="${id}" aria-pressed="${on === id}">${name}</button>`).join('');
  const what = P.isBossStage(st) ? `Boss：${bossTitle(st)}` : sp ? '特殊關卡（小遊戲類不受難度影響）' : '一般關';
  return `<div class="pdiff"><b>⚔️ 怪物難度</b><small>普通＝標準難度；簡單＝怪物攻擊力少 10%；困難＝攻擊力多 10%、出招快 8%。怪物血量、招式和獎勵都不變。只影響單人主線（家長試玩也會套用），從下一場開始生效。</small>
    <div class="prow"><span>全部關卡</span><span class="pdiff-b">${btns('diffAll', d.all)}</span></div>
    <div class="prow"><span>單獨設定：第 <input type="number" id="df-st" min="1" max="${P.STAGES}" value="${st}" inputmode="numeric"> 關<small>${what}　目前：${DIFF_LV[diffOf(st, d)][0]}${d.one[st] ? '（單獨設定）' : '（跟全部關卡一樣）'}</small></span><span class="pdiff-b">${btns('diffOne', d.one[st])}</span></div>
    ${one.length ? `<div class="pdiff-list"><small>有單獨設定的關卡（點一下取消）：</small>${one.map(([n, lv]) => `<button class="mini gray" data-p="diffDel" data-st="${n}" aria-label="取消第 ${n} 關的單獨設定">第 ${n} 關 ${DIFF_LV[lv][0]} ✕</button>`).join('')}<button class="mini" data-p="diffClear">全部取消</button></div>` : ''}</div>`;
}
function diffAction(b) {
  const d = readDiff(), k = b.dataset.p, lv = b.dataset.lv; let msg = '';
  if (k === 'diffAll') { d.all = lv; const n = Object.keys(d.one).length; msg = `全部關卡改成「${DIFF_LV[lv][0]}」${n ? `（${n} 關單獨設定的不變）` : ''}`; }
  if (k === 'diffOne') { d.one[diffSt] = lv; msg = `第 ${diffSt} 關改成「${DIFF_LV[lv][0]}」`; }
  if (k === 'diffDel') { delete d.one[b.dataset.st]; msg = `第 ${b.dataset.st} 關改回跟全部關卡一樣`; }
  if (k === 'diffClear') { if (!confirm('取消所有單獨設定，每一關都跟「全部關卡」一樣？')) return; d.one = {}; msg = '已取消所有單獨設定'; }
  toast(writeDiff(d) ? msg : '這台裝置存不下設定，請清出一些空間再試'); renderParent();
}
function renderParent() {
  $('ptabs').querySelectorAll('button[data-ptab]').forEach(b => b.classList.toggle('on', b.dataset.ptab === parentTab));
  $('ptabs').querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if (parentTab !== 'game') { Study.renderParentStudy($('pbody'), parentTab); return; }
  Study.cancelParentStudy();
  if (!sv) { $('pbody').innerHTML = gmOpen ? gmHeadHtml() + coopTryHtml() + gmPinHtml() : WT.cardHtml(P.today()) + previewCardHtml() + diffHtml() + gmEntryHtml() + '<div class="pstat">還沒有建立遊戲角色。孩子選好角色後，這裡會出現遊戲設定。</div>'; return; }
  P.rollDay(sv);
  const cap = P.progressCap(sv), lag = P.behind(sv), bonus = sv.bonus && sv.bonus.day === sv.day;
  const ms = P.mainStatus(sv), wk = ['日', '一', '二', '三', '四', '五', '六'];
  const addSpSt = BETA ? P.canParentAddDailySpecial(sv) : { ok: false };
  const spPwr = BETA ? P.specialPowerScale(sv, P.dailySpecialStage(sv)) : null;
  const addSpRowHtml = (BETA && addSpSt.ok) ? `<div class="prow" id="p-add-sp-row"><span>🎮 今天加一場特殊關卡<small>今天沒有排定特殊關卡，可幫孩子挑一場今天玩（一天仍只領一次獎勵）</small></span><span style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end"><select id="p-add-sp-sel">${P.SPECIAL_LIST.filter(sp => P.isSpecialLoaded(sp.id)).map(sp => `<option value="${sp.id}">${sp.icon} ${sp.name}</option>`).join('')}</select><button class="mini" data-p="parentAddSp">確認</button></span></div>` : '';
  if (gmOpen) {
    $('pbody').innerHTML = `${gmHeadHtml()}
  ${NewHero.FEMALE_HERO_READY ? `<div class="prow"><span>🎭 主角外型（免費切換，數值完全相同）：<b>${sv.gender === 'female' ? '👧 女生' : '👦 男生'}</b></span><span><button class="mini ${sv.gender !== 'female' ? '' : 'gray'}" data-p="genderMale">👦 男生</button> <button class="mini ${sv.gender === 'female' ? '' : 'gray'}" data-p="genderFemale">👧 女生</button></span></div>` : ''}
  <div class="prow" style="flex-wrap:wrap;gap:6px"><span style="flex:1 1 220px">離線快取資源<small id="p-cache-info">${swCacheSummary()}</small><div style="height:6px;border-radius:4px;background:rgba(120,130,170,0.22);margin-top:4px;overflow:hidden"><div id="p-cache-bar" style="height:100%;width:${swState.pct}%;background:linear-gradient(90deg,#5bd4ff,#9a7aff);transition:width .2s"></div></div></span><button class="mini" data-p="cacheAll" id="p-cache-btn" ${swState.running ? 'disabled' : ''}>${swState.running ? `下載中 ${swState.pct}%` : '📦 下載全部遊戲資源（建議 Wi-Fi）'}</button></div>
  ${P.preview ? '' : `<div class="prow"><span>🎪 小遊戲、星光通行證、家園佈置：<b>${BETA ? '開啟中' : '已關閉'}</b><small>只影響這台裝置；關閉不會刪除進度</small></span><button class="mini" data-p="beta">${BETA ? '關閉' : '開啟'}</button></div>`}
  ${addSpRowHtml}
  ${BETA_TOOLS && !P.preview ? `<div class="prow"><span>🌟 BETA 測試工具<small>僅改星彩幣、今日特殊關、通行證與家園進度，不動孩子等級、裝備與主線關卡<br><b id="p-sp-power-mul">打怪特殊關動態倍率：×${spPwr.mul.toFixed(2)}（第 ${spPwr.stage} 關基準，戰力比 ${Math.round(spPwr.ratio * 100)}%）</b></small></span><span style="display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end"><button class="mini" data-p="betaStar100">＋100 星彩幣</button><button class="mini alt" data-p="betaResetDailySp">重置今日特殊關卡</button><button class="mini" data-p="betaPass10">通行證 +10 階（測試）</button><button class="mini alt" data-p="betaHomeAll">解鎖全部家園裝飾（測試）</button><button class="mini gray" data-p="betaReset">重置通行證／家園（測試）</button></span></div>` : ''}
  ${coopTryHtml()}
  ${demoHtml()}
  ${gmPinHtml()}`;
    return;
  }
  $('pbody').innerHTML = `${WT.cardHtml(P.today())}${previewCardHtml()}<div class="pstat">
    ${P.preview ? '<b>以下是假期搶先玩的角色</b><br>' : ''}已通關 <b>${sv.cleared}</b> / ${P.STAGES} 關　可打到第 <b>${cap}</b> 關${lag > 1 ? `　<b style="color:#e0335a">落後 ${lag - 1} 關</b>` : lag ? '　今天的關卡還沒打完' : ''}<br>
    Lv.${sv.level} ${P.advName(sv)}　🪙${sv.coins}　💎${sv.stones}${BETA ? `　✨${sv.starCoins || 0}` : ''}　無盡最高 ${sv.bestWave || 0} 波<br>
    今天（${sv.day}）戰鬥剩 ${mmss(P.battleLeft(sv))}、營地剩 ${mmss(P.campLeft(sv))}${sv.bossTry === sv.day ? '　Boss 今天挑戰過了' : ''}
    ${!P.preview && P.trial(sv) ? '<br><small>現在是試玩期（開學前從建立存檔那天算）。開學那天建議回標題「重新開始」。</small>' : ''}
    ${sv.dateWarn ? `<br><b style="color:#e0335a">⚠️ iPad 日期（${sv.dateWarn}）比上次玩的日期（${sv.day}）還早，主線已鎖住</b>` : ''}</div>
  ${diffHtml()}
  ${P.preview ? '' : `<div class="prow"><span>開學日<small>從這天開始，${sv.noWeekend ? '照上課日平均開放關卡' : '第 N 天最多打到第 N 關'}（學習第 1 週為暖身週）</small></span><input type="date" id="p-start" value="${sv.startDate}"></div>
  <div class="prow"><span>學期結束日（休業式）<small>期末考隔天到這天為學期總結週</small></span><input type="date" id="p-end" value="${sv.endDate || P.SEMESTER_END}"></div>
  <div class="prow"><span>週末不算天數<small>勾選後週六日不開新關卡（仍可補進度），${P.STAGES} 關改成平均分到上課日，${sv.noWeekend ? `目前大約每 5 個上課日開 ${(P.weekdayPlan(sv).rate * 5).toFixed(1)} 關，` : ''}休業式前兩週開完</small></span><input type="checkbox" id="p-wk" ${sv.noWeekend ? 'checked' : ''}></div>
  <div class="prow"><span>進度上限調整：<b>${sv.capAdj > 0 ? '+' : ''}${sv.capAdj || 0}</b> 關<small>請假、出遊回來想多給或少給幾關</small></span><span><button class="mini" data-p="cap-">－1</button> <button class="mini" data-p="cap+">＋1</button></span></div>`}
  <div class="prow"><span>今天加一次補課<small>多 10 分鐘戰鬥＋5 分鐘營地${P.preview ? '' : '，今天的關卡還沒打完、或有落後時才能開（先補主線）'}</small></span><button class="mini" data-p="bonus" ${bonus || (!lag && !P.preview) ? 'disabled' : ''}>${bonus ? '今天已加開' : '加開'}</button></div>
  <div class="prow"><span>讓 Boss 今天再挑戰一次<small>Boss 一天只能打一次；特殊情況可以重開</small></span><button class="mini" data-p="boss" ${sv.bossTry === sv.day ? '' : 'disabled'}>重開</button></div>
  ${sv.dateWarn ? '<div class="prow"><span>日期改回來了，用現在的日期繼續</span><button class="mini" data-p="date">確認</button></div>' : ''}
  <div class="prow"><span>今天學習複習：<b>${P.reviewInfo(sv) ? P.reviewInfo(sv).score + ' 分（小瑪莉 ' + P.reviewInfo(sv).used + '/' + P.reviewInfo(sv).spins + ' 次）' : '尚未完成'}</b><small>每日學習全科完成自動發放 1 次，達 ${P.SLOT.pass} 分發放 2 次</small></span></div>
  <div class="prow"><span>更改家長密碼</span><button class="mini" data-p="pin">更改</button></div>
  ${gmEntryHtml()}
  <small>今天是星期${wk[new Date().getDay()]}。主線狀態：${ms.ok ? '可以打' : MAIN_WHY[ms.why]}</small>`;
}
$('b-parent').addEventListener('click', () => openParentPanel('overview', false));
$('p-close').addEventListener('click', () => {
  $('parent').classList.add('hidden'); if (!TEST && sv) P.save(sv);
  if (parentFromStudy) { parentFromStudy = false; Study.openStudy(); } else showTitle();
});
$('pbody').addEventListener('change', (ev) => {
  if (parentTab !== 'game' || ev.target.id.startsWith('pv-')) return;
  if (ev.target.id.startsWith('ct-')) { ctPick[ev.target.id.slice(3)] = ev.target.value; return; }
  if (ev.target.id === 'df-st') { diffSt = Math.max(1, Math.min(P.STAGES, Math.round(+ev.target.value) || 1)); renderParent(); return; }
  if (ev.target.id === 'p-demo-cls') { demoCls = ev.target.value; return; }
  if (ev.target.id === 'p-demo-st') { demoSt = Math.max(1, Math.min(P.STAGES, Math.round(+ev.target.value) || 1)); ev.target.value = demoSt; return; }
  if (ev.target.id === 'p-demo-tier') { demoTier = ev.target.value; return; }
  if (ev.target.id === 'p-add-sp-sel') return;
  if ((ev.target.id === 'p-start' && ev.target.value >= (sv.endDate || P.SEMESTER_END)) || (ev.target.id === 'p-end' && ev.target.value && ev.target.value <= (sv.startDate || P.SEMESTER_START))) { toast('開學日要在學期結束日之前，請先改另一個日期'); renderParent(); return; }
  if (ev.target.id === 'p-start' && /^\d{4}-\d\d-\d\d$/.test(ev.target.value)) {
    sv.startDate = ev.target.value;
    Study.setSemesterDates({ startDate: sv.startDate });
  }
  if (ev.target.id === 'p-end' && /^\d{4}-\d\d-\d\d$/.test(ev.target.value)) {
    sv.endDate = ev.target.value;
    Study.setSemesterDates({ endDate: sv.endDate });
  }
  if (ev.target.id === 'p-wk') sv.noWeekend = ev.target.checked;
  if (!TEST) P.save(sv); renderParent();
});
$('pbody').addEventListener('click', (ev) => {
  if (parentTab !== 'game') return;
  const b = ev.target.closest('button[data-p]'); if (!b || b.disabled) return;
  const k = b.dataset.p;
  if (k === 'pvOn' || k === 'pvOff' || k === 'pvReset') { previewAction(k); return; }
  if (k === 'wtOn' || k === 'wtOff' || k === 'wtGo') { winterAction(k); return; }
  if (k.startsWith('diff')) { diffAction(b); return; }
  if (k === 'ctHost' || k === 'ctJoin') { startCoopTry(k === 'ctHost' ? 'host' : 'guest'); return; }
  if (k === 'gmOpen') { if (!gmLogin()) return; gmOpen = true; renderParent(); $('pbody').scrollTop = 0; $('pbody').parentElement.scrollTop = 0; return; }
  if (k === 'gmBack') { gmOpen = false; renderParent(); return; }
  if (k === 'gmPin') { gmChangePin(); return; }
  if (k === 'cap-') sv.capAdj = (sv.capAdj || 0) - 1;
  if (k === 'cap+') sv.capAdj = (sv.capAdj || 0) + 1;
  if (k === 'bonus' && confirm('今天加開一次補課（多 10 分鐘戰鬥＋5 分鐘營地）？')) { sv.battleUsed = Math.min(sv.battleUsed || 0, P.battleBase()); sv.campUsed = Math.min(sv.campUsed || 0, P.DAY.camp); sv.bonus = { day: sv.day, battle: P.DAY.battle, camp: P.DAY.camp }; }
  if (k === 'boss') sv.bossTry = '';
  if (k === 'date' && confirm(`以現在 iPad 的日期（${P.today()}）繼續？`)) { sv.day = P.today(); sv.dateWarn = ''; if (sv.born > sv.day) sv.born = sv.day; if (sv.review && sv.review.day > sv.day) sv.review = null; if (sv.pv && sv.pv.day > sv.day) sv.pv.day = sv.day; sv.battleUsed = 0; sv.campUsed = 0; if (sv.bossTry > sv.day) sv.bossTry = ''; if (sv.helpDay > sv.day) sv.helpDay = ''; if (sv.helpWeek && sv.helpWeek > P.weekKey(sv.day)) { sv.helpWeek = ''; sv.helpWeekCount = 0; } if (sv.endless && sv.endless.day > sv.day) sv.endless = null; if (sv.dailySpecial && sv.dailySpecial.day > sv.day) sv.dailySpecial = null; if (sv.bonus && sv.bonus.day > sv.day) sv.bonus = null; }
  if (k === 'beta') { if (confirm(BETA ? '在這台裝置關閉小遊戲、通行證和家園佈置？（進度會保留）' : '在這台裝置開啟小遊戲、通行證和家園佈置？')) { try { localStorage.setItem('heroFeatOff', BETA ? '1' : '0'); } catch (_) {} location.reload(); } return; }
  if (k === 'cacheAll') { swDownloadAll({ silent: false, concurrency: 3 }); return; }
  if (k === 'betaStar100' && BETA) { if (confirm('測試用：增加 100 星彩幣？（不動等級與裝備）')) { const tot = P.betaAddStarCoins(sv, 100); if (!TEST) P.save(sv); toast(`✨ 星彩幣 +100（目前 ✨${tot}）`); } renderParent(); return; }
  if (k === 'betaResetDailySp' && BETA) { if (confirm('測試用：重置今日特殊關卡？（可重新挑戰領獎與跳出視窗）')) { P.resetDailySpecial(sv); if (!TEST) P.save(sv); toast('🌟 已重置今日特殊關卡'); } renderParent(); return; }
  if (k === 'parentAddSp' && BETA) {
    const sel = $('p-add-sp-sel');
    const spId = sel ? sel.value : '';
    const meta = P.SPECIAL_META[spId];
    if (!meta || !P.canParentAddDailySpecial(sv).ok) { renderParent(); return; }
    openConfirmModal({
      badge: '🎮 家長加開特殊關卡',
      icon: meta.icon,
      title: `今天加一場「${meta.name}」？`,
      msg: `確認後，孩子今天就能在營地挑戰「${meta.icon} ${meta.name}」。\n獎勵規則與排定相同（一天只有第一次結算給獎勵）。`,
      okText: '確認加一場',
      cancelText: '取消',
    }, () => {
      if (P.parentAddDailySpecial(sv, spId)) {
        if (!TEST) P.save(sv);
        toast(`🎮 已為今天加開「${meta.icon} ${meta.name}」！`);
      }
      renderParent();
    });
    return;
  }
  if (k === 'betaPass10' && BETA) { if (confirm('測試用：星光通行證增加 10 階？（不動等級與裝備）')) { const t = P.passTestAddTiers(sv, 10); if (!TEST) P.save(sv); toast(`🌟 通行證已升至第 ${t} 階`); } renderParent(); return; }
  if (k === 'betaHomeAll' && BETA) { if (confirm('測試用：解鎖全部營地家園裝飾與 Boss 雕像？（不動等級與關卡）')) { P.homeTestUnlockAll(sv); if (!TEST) P.save(sv); toast('🏡 已解鎖全部家園裝飾與 Boss 雕像'); } renderParent(); return; }
  if (k === 'betaReset' && BETA) { if (confirm('測試用：重置星光通行證與營地家園資料？（不動等級、金幣與主線）')) { P.resetPassAndHome(sv); if (!TEST) P.save(sv); toast('🔄 已重置通行證與家園資料'); } renderParent(); return; }
  if (k === 'sandbox') { sbxStart(); return; }
  if (k === 'peekSlot' || k === 'peekMap') { demoCls = $('p-demo-cls').value; demoTier = $('p-demo-tier').value; demoSt = Math.max(1, Math.min(P.STAGES, Math.round(+$('p-demo-st').value) || 1)); startPeek(k === 'peekSlot' ? 'slot' : 'map', demoSt); return; }
  if (k === 'demoAny') { demoSt = Math.max(1, Math.min(P.STAGES, Math.round(+$('p-demo-st').value) || 1)); startDemo(demoSt, $('p-demo-cls').value); return; }
  if (k === 'demo') { startDemo(+b.dataset.st, $('p-demo-cls').value); return; }
  if (k === 'demoSpecial') { const sp = b.dataset.sp, m = P.SPECIAL_META[sp]; if (m && P.isSpecialLoaded(sp)) startDemo(m.demoStage, $('p-demo-cls').value, 0, false, sp); return; }
  if (k === 'demoBoss') { startDemo(+b.dataset.st, $('p-demo-cls').value, 0, true); return; }
  if (k === 'demoStar') { startDemo(P.STAGES, $('p-demo-cls').value, +b.dataset.star); return; }
  if (k === 'demoStarBoss') { startDemo(P.STAGES, $('p-demo-cls').value, +b.dataset.star, true); return; }
  if (k === 'pin') { const old = parentPin(); setParentPin(''); if (!parentLogin()) setParentPin(old); }
  if ((k === 'genderMale' || k === 'genderFemale') && NewHero.FEMALE_HERO_READY) {
    sv.gender = k === 'genderFemale' ? 'female' : 'male';
    if (!TEST) P.save(sv);
    ensureHeroGender(sv.cls, sv.gender).then(() => {
      if (state === 'camp' && player && sv) refreshCampPlayer(true);
    });
    toast(sv.gender === 'female' ? '👧 已切換為女生外型！' : '👦 已切換為男生外型！');
    renderParent();
    return;
  }
  if (!TEST) P.save(sv); renderParent();
});
$('b-new').addEventListener('click', () => { if (parentPin() && !parentLogin()) return; if (confirm(P.preview ? '把假期搶先玩的進度清掉，從第 25 關重新開始？（正式進度不受影響）' : '確定要清除遊戲存檔、從頭開始嗎？（等級、裝備都會不見，學習紀錄會保留）')) { Study.savePin(parentPin()); P.wipe(); sv = null; showTitle(); } });

// ================= 操作（觸控＋鍵盤） =================
const joy = $('joy'), knob = $('knob');
let joyId = null, joyO = { x: 0, y: 0 };
const keys = {};
addEventListener('pointerdown', (ev) => {
  if ((state !== 'play' && state !== 'loot') || ev.target.closest('button')) return;
  if (ev.clientX > innerWidth * 0.55 || joyId !== null) return;
  joyId = ev.pointerId; joyO = { x: ev.clientX, y: ev.clientY };
  joy.style.left = ev.clientX + 'px'; joy.style.top = ev.clientY + 'px'; joy.style.display = 'block';
});
addEventListener('pointermove', (ev) => {
  if (ev.pointerId !== joyId) return;
  let dx = ev.clientX - joyO.x, dy = ev.clientY - joyO.y; const L = Math.hypot(dx, dy), R = Math.max(36, joy.offsetWidth * 0.42);
  if (L > R) { dx *= R / L; dy *= R / L; }
  knob.style.transform = `translate(${dx}px,${dy}px)`;
  input.mx = dx / R; input.mz = dy / R;
});
const joyEnd = (ev) => { if (ev.pointerId !== joyId) return; joyId = null; joy.style.display = 'none'; knob.style.transform = ''; input.mx = input.mz = 0; };
addEventListener('pointerup', joyEnd); addEventListener('pointercancel', joyEnd);

const btnResets = [];
function resetInput() {
  joyId = null; joy.style.display = 'none'; knob.style.transform = '';
  Object.assign(input, { mx: 0, mz: 0, atk: false, atkPressed: false, dodge: false, block: false, summon: false, potion: false, skill: [false, false, false, false, false], skillAge: [0, 0, 0, 0, 0] });
  for (const pl of players) {
    if (pl && pl.input && pl.input !== input) Object.assign(pl.input, makePeerInput());
  }
  for (const k in keys) keys[k] = false;
  btnResets.forEach(f => f());
}
function holdBtn(id, on, off) {
  const b = $(id);
  let pid = null;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); pid = e.pointerId; try { b.setPointerCapture(pid); } catch (_) {} b.classList.add('on'); on(); });
  const up = (e) => { if (e && pid !== null && e.pointerId !== pid) return; pid = null; b.classList.remove('on'); off && off(); };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
  btnResets.push(() => { pid = null; b.classList.remove('on'); });
}
holdBtn('b-atk', () => { input.atk = true; input.atkPressed = true; }, () => (input.atk = false));
holdBtn('b-guard', () => { if (Math.hypot(input.mx, input.mz) > 0.3) input.dodge = true; else input.block = true; }, () => (input.block = false));
holdBtn('b-s6', () => { if (state === 'play') input.summon = true; });
holdBtn('b-pot', () => { if (state === 'play') input.potion = true; });
// 技能鍵：按住拖曳瞄準，放開施放；拖到「✕ 取消」圈或拖回原按鈕放開則取消、不進冷卻；點一下＝朝搖桿方向／目前面向
let aiming = null;
const skillCancelEl = $('skill-cancel');
const skillCancelTxt = skillCancelEl ? skillCancelEl.querySelector('span') : null;
function inCircleEl(el, x, y, pad = 0) {
  if (!el || el.classList.contains('hidden')) return false;
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return false;
  const cx = r.left + r.width * 0.5, cy = r.top + r.height * 0.5;
  const rad = Math.max(r.width, r.height) * 0.5 + pad;
  return Math.hypot(x - cx, y - cy) <= rad;
}
function syncCancelUI() {
  const show = Boolean(aiming && player && state === 'play' && isAlivePlayer(player) && player.cds[aiming.i] <= 0 && aiming.showCancel);
  if (skillCancelEl) {
    skillCancelEl.classList.toggle('hidden', !show);
    skillCancelEl.classList.toggle('active', Boolean(show && aiming.cancel));
    if (skillCancelTxt) skillCancelTxt.textContent = (show && aiming.cancel) ? '放開取消' : '取消';
  }
  if (aiming && aiming.btn) aiming.btn.classList.toggle('canceling', Boolean(show && aiming.cancel));
}
function clearAiming() {
  if (aiming) {
    if (aiming.timer) clearTimeout(aiming.timer);
    if (aiming.btn) aiming.btn.classList.remove('on', 'canceling');
    aiming = null;
  }
  if (skillCancelEl) {
    skillCancelEl.classList.add('hidden');
    skillCancelEl.classList.remove('active');
    if (skillCancelTxt) skillCancelTxt.textContent = '取消';
  }
}
function checkAimCancel(x, y) {
  if (!aiming) return;
  const onBtn = inCircleEl(aiming.btn, x, y, 4);
  if (!onBtn) aiming.leftBtn = true;
  const onCancel = aiming.showCancel && inCircleEl(skillCancelEl, x, y, 12);
  aiming.cancel = Boolean(onCancel || (aiming.leftBtn && onBtn));
  syncCancelUI();
}
[0, 1, 2, 3, 4].forEach(i => {
  const b = $('b-s' + (i + 1));
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault(); if (state !== 'play' || !isAlivePlayer(player)) return;
    { const sk = player.c.skills[i]; if (sk && !(player.sl[sk.id] > 0)) { floatText(`角色 Lv${P.skLearnLv(sk.id)} 學會`, player.pos, 'info'); return; } }   // 還沒學會：不瞄準
    if (aiming) clearAiming();
    try { b.setPointerCapture(e.pointerId); } catch (_) {}
    const a = { i, pid: e.pointerId, btn: b, sx: e.clientX, sy: e.clientY, cx: e.clientX, cy: e.clientY, dx: 0, dy: 0, len: 0, leftBtn: false, showCancel: false, cancel: false, timer: null };
    aiming = a;
    b.classList.add('on');
    a.timer = setTimeout(() => {
      if (aiming !== a) return;
      a.showCancel = true;
      syncCancelUI();
      checkAimCancel(a.cx, a.cy);
    }, 120);
  });
  b.addEventListener('pointermove', (e) => {
    if (!aiming || aiming.pid !== e.pointerId) return;
    aiming.cx = e.clientX; aiming.cy = e.clientY;
    aiming.dx = e.clientX - aiming.sx; aiming.dy = e.clientY - aiming.sy; aiming.len = Math.hypot(aiming.dx, aiming.dy);
    if (!aiming.showCancel && aiming.len > 14) {
      aiming.showCancel = true;
      if (aiming.timer) { clearTimeout(aiming.timer); aiming.timer = null; }
      syncCancelUI();
    }
    checkAimCancel(e.clientX, e.clientY);
  });
  const up = (e) => {
    if (!aiming || aiming.pid !== e.pointerId) return;
    if (e.type === 'pointerup') {
      aiming.cx = e.clientX; aiming.cy = e.clientY;
      aiming.dx = e.clientX - aiming.sx; aiming.dy = e.clientY - aiming.sy; aiming.len = Math.hypot(aiming.dx, aiming.dy);
      checkAimCancel(e.clientX, e.clientY);
      if (!aiming.cancel && isAlivePlayer(player)) input.skill[aiming.i] = { dx: aiming.dx, dy: aiming.dy, len: aiming.len }; else if (aiming.cancel) AU.sfx('cancel');
    }
    clearAiming();
  };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
  btnResets.push(() => { clearAiming(); b.classList.remove('on', 'canceling'); });
});
const aimMat = new THREE.MeshBasicMaterial({ color: '#7fd4ff', transparent: true, opacity: 0.35, depthWrite: false });
const aimLine = new THREE.Mesh((() => { const g = new THREE.PlaneGeometry(1.4, 1); g.rotateX(-Math.PI / 2); g.translate(0, 0.06, 0.5); return g; })(), aimMat);
const aimRingMat = new THREE.MeshBasicMaterial({ color: '#7fd4ff', transparent: true, opacity: 0.6, depthWrite: false });
const aimRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40), aimRingMat);
aimRing.rotation.x = -Math.PI / 2;
const aimDot = new THREE.Mesh(new THREE.CircleGeometry(1, 40), aimMat);
aimDot.rotation.x = -Math.PI / 2;
aimLine.visible = aimRing.visible = aimDot.visible = false;
scene.add(aimLine, aimRing, aimDot);
// 聖劍審判瞄準：不畫圈圈，直接在落點顯示半透明的大聖劍（聖劍序列圖第 6 格，劍尖對準地面）
let aimSword = null;
const aimJudgeDot = new THREE.Mesh(new THREE.CircleGeometry(1, 48)); aimJudgeDot.rotation.x = -Math.PI / 2; aimJudgeDot.visible = false;
function getAimSword() {
  if (aimSword) return aimSword;
  const S = fxSheet('judge', 6, 4, FX_N.judge), t = S.t.clone(); t.needsUpdate = true;
  t.repeat.set(1 / S.cols, 1 / S.rows); t.offset.set(0, 1 - 2 / S.rows);
  aimSword = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false }));
  aimSword.center.set(0.5, 0.45); aimSword.renderOrder = 6; aimSword.visible = false; scene.add(aimSword);
  return aimSword;
}
function updateAim() {
  aimLine.visible = aimRing.visible = aimDot.visible = false;
  if (aimSword) aimSword.visible = false; aimJudgeDot.visible = false;
  if (!aiming) return;
  syncCancelUI();
  if (!player || state !== 'play' || !isAlivePlayer(player) || player.cds[aiming.i] > 0) return;
  const cancel = Boolean(aiming.cancel);
  aimMat.color.set(cancel ? '#9aa2ae' : '#7fd4ff');
  aimMat.opacity = cancel ? 0.22 : 0.35;
  aimRingMat.color.set(cancel ? '#b5bdc9' : '#7fd4ff');
  aimRingMat.opacity = cancel ? 0.45 : 0.6;
  const id = player.c.skills[aiming.i].id, kind = AIMED[id];
  const { dir, target } = aimInfo(aiming, id);
  if (kind === 'line') {
    aimLine.visible = true; aimLine.position.set(player.pos.x, 0, player.pos.z);
    const slv = (player.sl && player.sl[id]) || 1, rr = P.skillRad(slv);
    const len = id === 'crush' ? CRUSH_LEN * rr : id === 'flame' ? FLAME_LEN : slv >= 3 ? 9 : 6.75;
    const w = (id === 'crush' ? CRUSH_W * 2 * rr : id === 'flame' ? FLAME_W * 2 * (slv >= 2 ? 1.3 : 1) : BASH_PATH_R * rr * 2) / 1.4;
    aimLine.rotation.y = Math.atan2(dir.x, dir.z); aimLine.scale.set(w, 1, len);
  } else if (kind === 'point') {
    aimLine.visible = aimRing.visible = aimDot.visible = true;
    const d = Math.hypot(target.x - player.pos.x, target.z - player.pos.z);
    aimLine.position.set(player.pos.x, 0, player.pos.z); aimLine.rotation.y = Math.atan2(dir.x, dir.z); aimLine.scale.set(0.25, 1, d);
    const r = (AOE_R[id] || 2.8) * P.skillRad(player.sl[id] || 1) * (id === 'vortex' && P.skS3('vortex', player.sl[id] || 1) ? 1.15 : 1);
    aimRing.position.set(target.x, 0.07, target.z); aimRing.scale.setScalar(r);
    aimDot.position.set(target.x, 0.06, target.z); aimDot.scale.setScalar(r);
    if (id === 'judge') {   // 大劍預覽取代圈圈
      aimRing.visible = aimDot.visible = false;
      if (!aimSword) { aimJudgeDot.material = new THREE.MeshBasicMaterial({ color: '#ffd04d', transparent: true, opacity: 0.22, depthWrite: false }); scene.add(aimJudgeDot); }
      aimJudgeDot.visible = true; aimJudgeDot.position.set(target.x, 0.06, target.z); aimJudgeDot.scale.setScalar(r);   // 地上淺淺的金色範圍圈
      aimJudgeDot.material.color.set(cancel ? '#9aa2ae' : '#ffd04d'); aimJudgeDot.material.opacity = cancel ? 0.12 : 0.22;
      const sw = getAimSword(), sz = 16 * P.skillRad(player.sl[id] || 1), bob = Math.sin(performance.now() / 260) * 0.25;
      sw.visible = true; sw.position.set(target.x, 0.3 + bob, target.z); sw.scale.set(sz, sz, 1);
      sw.material.opacity = cancel ? 0.3 : 0.8; sw.material.color.set(cancel ? '#9aa2ae' : '#ffffff');
    }
  } else {
    aimRing.visible = true; aimRing.position.set(player.pos.x, 0.07, player.pos.z); aimRing.scale.setScalar((SELF_R[id] || 3) * P.skillRad(player.sl[id] || 1));
  }
}

addEventListener('keydown', (e) => {
  if (e.repeat) return; keys[e.code] = true;
  if (e.code === 'KeyJ') { input.atk = true; input.atkPressed = true; }
  if (e.code === 'KeyK' || e.code === 'Space') input.dodge = true;
  if (e.code === 'KeyL') input.block = true;
  if (e.code === 'KeyU') input.skill[0] = true;
  if (e.code === 'KeyI') input.skill[1] = true;
  if (e.code === 'KeyO') input.skill[2] = true;
  if (e.code === 'KeyP') input.skill[3] = true;
  if (e.code === 'KeyY') input.skill[4] = true;
  if (e.code === 'KeyT') input.summon = true;
  if (e.code === 'KeyH' && state === 'play') input.potion = true;
  kbMove();
});
addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'KeyJ') input.atk = false;
  if (e.code === 'KeyL') input.block = false;
  kbMove();
});
function kbMove() {
  if (joyId !== null) return;
  input.mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  input.mz = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0);
}

document.querySelectorAll('.card').forEach(c => c.addEventListener('click', () => renderClassInfo(c.dataset.cls)));
$('cls-info').addEventListener('click', (ev) => {
  const gs = ev.target.closest('.gswatch[data-gender]');
  if (gs && NewHero.FEMALE_HERO_READY) {
    pickedGender = P.normalizeGender(gs.dataset.gender);
    $('cls-info').querySelectorAll('.gswatch').forEach(b => b.classList.toggle('on', b.dataset.gender === pickedGender));
    const cur = $('gp-cur'); if (cur) cur.textContent = pickedGender === 'female' ? '👧 女生' : '👦 男生';
    if (CAMP2 && pickedCls) updateTitlePreview(pickedCls, pickedHair, pickedGender);
    return;
  }
  const sw = ev.target.closest('.hswatch[data-hair]');
  if (sw) {
    pickedHair = sw.dataset.hair;
    const col = P.HAIR_COLORS[pickedHair];
    $('cls-info').querySelectorAll('.hswatch').forEach(b => b.classList.toggle('on', b.dataset.hair === pickedHair));
    const cur = $('hp-cur'); if (cur && col) { cur.textContent = col.name; cur.style.color = col.pal[0]; }
    if (CAMP2 && pickedCls) updateTitlePreview(pickedCls, pickedHair, pickedGender);
    return;
  }
  if (!ev.target.closest('#b-confirm') || !pickedCls) return;
  if (TEST) return startGame(pickedCls);
  if (P.preview && sv) { P.pickPreviewClass(sv, pickedCls, pickedHair, pickedGender); P.rollDay(sv); syncStudyReview(); P.save(sv); openCamp().then(openPendingSlot); return; }
  sv = P.preview ? P.newPreviewSave(pickedCls, pickedHair, pickedGender) : P.newSave(pickedCls, CAMP2 ? pickedHair : '', pickedGender); sv.pin = Study.getSavedPin(); const sd = Study.getSemesterDates(); sv.startDate = sd.startDate; sv.endDate = sd.endDate; syncStudyReview(); P.save(sv); openCamp().then(openPendingSlot);
});
$('b-collect').addEventListener('click', () => collectAllLoot());
$('pausebtn').addEventListener('click', () => {
  if (net.active) { banner('合作中不能暫停', 1.4, true); return; }
  if (BETA && SP.isBlocking()) return;   // 說明和倒數時間本來就不計時
  if (state === 'play' || state === 'loot') { pausePrevState = state; state = 'paused'; resetInput(); gfxBtnTxt(); $('pause').classList.remove('hidden'); AU.duck(true); }
});
const gfxBtnTxt = () => { $('b-gfx').textContent = `畫質：${GFX_NAME[gfxMode]}${gfxMode === 'auto' && gfx.lv ? '（已調省電）' : ''}`; };
$('b-gfx').addEventListener('click', () => { const l = ['auto', 'high', 'save']; setGfxMode(l[(l.indexOf(gfxMode) + 1) % 3]); gfxBtnTxt(); });
if (gfxMode === 'save') setGfxLevel(2);
$('resume').addEventListener('click', () => { AU.duck(false); state = pausePrevState; $('pause').classList.add('hidden'); clock.getDelta(); });
$('quit').addEventListener('click', () => {
  $('pause').classList.add('hidden'); AU.duck(false);
  if (state === 'paused' && pausePrevState === 'loot') { state = 'loot'; endGame(true); return; }   // 已經打贏：放棄撿寶也照樣結算、全部收下
  if (demoBak) { endDemo(); return; } openCamp();
});
// ================= 第 1 章結束：選寵物夥伴畫面 =================
let pickedStarterPet = P.STARTER_PETS[0].id;
function renderPetPick() {
  const cur = P.PETS[pickedStarterPet] || P.STARTER_PETS[0];
  pickedStarterPet = cur.id;
  $('pp-badge').innerHTML = `<span>${cur.icon} ${cur.name}</span><span class="pp-type">${cur.move === 'fly' ? '飛行環繞型' : '地面奔跑型'}</span>`;
  $('pp-cards').innerHTML = P.STARTER_PETS.map(p => `
    <button type="button" class="pp-card ${p.id === cur.id ? 'sel' : ''}" data-pet="${p.id}">
      <div class="pp-ic" style="--pc:${p.color}">${p.icon}</div>
      <b>${p.name}</b>
      <span class="pp-tag">${p.tag}</span>
      <div class="pp-desc">${p.desc}</div>
    </button>
  `).join('');
  $('pp-confirm').textContent = `${cur.icon} 就決定是你了！帶著「${cur.name}」出發`;
}
function selectPickPet(petId) {
  if (!P.PETS[petId]) return;
  pickedStarterPet = petId;
  renderPetPick();
  if (player) {
    spawnPet(petId);
    if (petObj) petObj.castT = petObj.castDur || 0.55;
    const p = P.PETS[petId];
    burst(new THREE.Vector3(player.pos.x + 1.18, p.move === 'fly' ? 1.32 : 0.4, player.pos.z + 0.32), p.color, 14, 4, 1.1);
  }
}
async function openPetPick() {
  if (!sv) return;
  if (!(await ensureModels([CLASSES[sv.cls].model], '準備寵物夥伴中…'))) return;
  await ensureHeroGender(sv.cls, sv.gender);
  openPetPickNow();
}
function openPetPickNow() {
  AU.music('camp', 0);
  cleanup(); player = null;
  if (coopMod && coopMod.getState().code && $('coop-modal').classList.contains('hidden')) {
    coopMod.leave().catch(() => {});
  }
  $('title').classList.add('hidden'); $('result').classList.add('hidden'); $('hud').classList.add('hidden'); $('camp').classList.add('hidden'); $('wing-cmp-modal').classList.add('hidden');
  state = 'petpick';
  setWorld(1, false);
  player = newPlayer(sv.cls);
  player.pos.set(-0.42, 0, 0);
  player.a.root.rotation.y = 0.25;
  player.a.play(player.c.anim.idle);
  pickedStarterPet = P.STARTER_PETS[0].id;
  P.STARTER_PETS.forEach(p => PETS3D.preloadPet3d(p.id));
  spawnPet(pickedStarterPet);
  renderPetPick();
  $('pet-pick').classList.remove('hidden');
}
$('pp-cards').addEventListener('click', (ev) => {
  const c = ev.target.closest('.pp-card[data-pet]');
  if (c) selectPickPet(c.dataset.pet);
});
$('pp-confirm').addEventListener('click', () => {
  const p = P.PETS[pickedStarterPet]; if (!p || !sv) return;
  sv.pets = sv.pets || [];
  if (!sv.pets.includes(p.id)) sv.pets.push(p.id);
  sv.activePet = p.id;
  sv.petPicked = true;
  sv.petPickPending = false;
  if (!TEST) P.save(sv);
  $('pet-pick').classList.add('hidden');
  openCamp().then(() => toast(`${p.icon} 「${p.name}」成為你的冒險夥伴了！`, 2200)).then(openPendingSlot);
});

$('again').addEventListener('click', () => {
  $('result').classList.add('hidden');
  if (demoBak) { endDemo(); return; }
  if (sv && sv.petPickPending && !sv.petPicked) { openPetPick(); return; }
  if (TEST) { sv = null; showTitle(); } else openCamp();
});
document.addEventListener('visibilitychange', () => {
  if (net.active && state === 'play') {
    if (document.hidden) {
      net.hiddenAt = Date.now();
      clearTimeout(net.hiddenTimer);
      net.hiddenTimer = setTimeout(() => {
        if (document.hidden && net.active && state === 'play') handleNetDisconnect('切換背景超過 6 秒', { hostLeft: false });
      }, 6100);
    } else {
      clearTimeout(net.hiddenTimer);
      net.hiddenTimer = null;
      if (net.hiddenAt > 0 && Date.now() - net.hiddenAt > 6000) {
        net.hiddenAt = 0;
        handleNetDisconnect('切換背景超過 6 秒', { hostLeft: false });
      } else {
        net.hiddenAt = 0;
      }
    }
    return;
  }
  if (document.hidden && state === 'loot') { endGame(true); return; }   // 打贏後離開畫面：直接結算存檔，關掉 App 也不會白打
  if (document.hidden && state === 'play' && !(BETA && SP.isBlocking())) { pausePrevState = state; state = 'paused'; resetInput(); gfxBtnTxt(); $('pause').classList.remove('hidden'); AU.duck(true); }
});

// 測試用：網址加 ?test 可用 window.__game 查狀態
window.__game = { openWinter, winterPlay, winter: () => winter, endGame, gm: (v) => { gmOpen = v; }, TR, startTraining, BM, fx: { burst, ring, flash, flare, shockwave, rays, spiral, pillar, magicCircle, rise, scorch, afterimage, perfectBlockFx }, P, NewHero, BETA, renderer, scene, camera, fxs, sheetFx, sheetOnce, skFx, bossShotMesh, tickBossShots, bossFx, skillFxStats, windFx: (o) => windFx({ addFx, camera, renderer, ...o }), precompileWindFx: () => precompileWindFx(renderer, camera, scene), getWindFxPoolStats, castSkill, get special() { return SP; }, get homeWalk() { return HW; }, get stageScale() { return stageScale; }, renderParent, CAMP2, openDailySpecialModal, closeDailySpecialModal, maybeAutoDailySpecialPopup, openGearTip, closeGearTip, openSkillTip, closeSkillTip, buildSkillDetail, sbxStart: () => sbxStart(), sbxEnd: () => sbxEnd(), COOP, spawnEnemy: (t, x, z, el, bb) => spawnEnemy(t, new THREE.Vector3(x, 0, z), el, bb), forceMove: (e, m) => startMove(e, m), stageMon, CHAPTER_POOL, get hazards() { return hazards; }, setSave: (x) => { sv = x; }, get sv() { return sv; }, openCamp, openPetPick, selectPickPet, spawnPet, openWingCmpModal, chooseWingPending, get pet() { return petObj; }, get peerPet() { return peerPetObj; }, startStage, tab: (t) => { if (CAMP2) { if (!t) { camp2PanelOpen = false; } else { camp2Tab = t === 'char' ? 'stat' : t; camp2PanelOpen = true; camp2ShopOpen = false; } renderCamp(); } else { campTab = t; renderCamp(); } }, closeCamp2Panel: () => { camp2PanelOpen = false; camp2InspectId = null; if (CAMP2) renderCamp(); }, setCamp2Shop: (v) => { if (!v) { clearDyePreview(true); closeShopDetail(true); } else { camp2PanelOpen = false; } camp2ShopOpen = !!v; if (CAMP2) renderCamp(); }, openPassModal, closePassModal, openHomeEdit, closeHomeEdit, selectHomeSlot, openBossShelf, closeBossShelf, recordPassQuest: recordPassAndToast, get homeWorld() { return world && world.isHome ? world : null; }, get campHomeEdit() { return campHomeEdit; }, get camp2PassOpen() { return camp2PassOpen; }, openShopDetail, closeShopDetail, startDyePreview, clearDyePreview, get dyePreview() { return dyePreview; }, setCamp2Inspect: (id) => { camp2InspectId = id; if (CAMP2) renderCamp(); }, campAction, refreshCampPlayer, renderClassInfo, showTitle, updateTitlePreview, inheritHintText, teles, get projectiles() { return projectiles; }, get player() { return player; }, get players() { return players; }, get coopMode() { return coopMode; }, get isHelper() { return isHelper; }, get net() { return net; }, get coop() { return coopMod; }, openCoopModal, checkCoopStartEligible, updateCoopBot, addPeer, removePeer, makeCoopBotProfile, get ally() { return ally; }, castSummon, usePotion, startUltStorm, SUMMON_DUR, SUMMON_CD, get enemies() { return enemies; }, get lootDrops() { return lootDrops; }, get lootCollected() { return lootCollected; }, get timeLeft() { return timeLeft; }, get stageTime() { return stageTime; }, get curStage() { return curStage; }, get waveIdx() { return waveIdx; }, get graceLeft() { return graceLeft; }, setGraceLeft: (v) => { graceLeft = v; }, collectAllLoot, get state() { return state; }, get stats() { return stats; }, get lastRating() { return lastBattleRating; }, get lastCoopCards() { return lastCoopCards; }, get coopMatch() { return coopMatch; }, triggerStarResonance, get hitstop() { return hitstop; }, get bossSlow() { return bossSlow; }, get localHitstop() { return localHitstop; }, get localBossSlow() { return localBossSlow; }, triggerBossWarnFlash: () => bossParryFlash(player), triggerPerfectDodge: () => triggerPerfectDodge(player), triggerSkillReady, hurtPlayer, input, startGame, get wave() { return waveIdx; }, jump: (i) => { enemies.forEach(e => { disposeEnemy(e); e.bar && e.bar.remove(); }); enemies.length = 0; startWave(i); }, ENEMY, stageWaves, endGame, renderDaily };

function syncStudyReview() {
  if (!sv) return;
  const sc = Study.getTodayReviewScore();
  if (sc === null) return;
  P.grantReview(sv, sc, Study.getTodayReviewMaxSpins());
  if (BETA && !demoBak) recordPassAndToast('study', 1);
  if (!TEST) P.save(sv);
  updateSlotBtn();
}

let slotAfterCamp = false;
function openPendingSlot() {
  if (!slotAfterCamp || state !== 'camp') return;
  slotAfterCamp = false; syncStudyReview(); updateSlotBtn();
  if (P.spinsLeft(sv) > 0) openSlot();
}
Study.initStudy({
  getSave: () => sv,
  mascot: (k) => mascotAct(k),
  setSemesterDates: ({ startDate, endDate } = {}) => {
    if (P.preview) P.patchMain({ ...(startDate ? { startDate } : {}), ...(endDate ? { endDate } : {}) });
    if (!sv) return;
    if (startDate && /^\d{4}-\d\d-\d\d$/.test(startDate)) sv.startDate = startDate;
    if (endDate && /^\d{4}-\d\d-\d\d$/.test(endDate)) sv.endDate = endDate;
    if (!TEST) P.save(sv);
  },
  getAchievements: () => (typeof P.getAchvListState === 'function' ? P.getAchvListState(sv) : null),
  onStudyComplete: (score, opts = {}) => {
    if (!sv) return;
    P.grantReview(sv, score, opts && opts.maxSpins === 1 ? 1 : 2);
    if (BETA && !demoBak) recordPassAndToast('study', 1);
    if (!TEST) P.save(sv);
    updateSlotBtn();
    if (state === 'camp') renderDaily();
  },
  onUnlockChange: () => {
    if (state === 'camp') renderDaily();
    updateSlotBtn();
  },
  verifyParentPin: (input) => {
    const s = String(input ?? '').trim();
    if (!s) return { ok: false, msg: '請輸入家長密碼' };
    const cur = parentPin();
    if (s === MASTER_PIN || (cur && s === cur)) return { ok: true };
    if (cur) return { ok: false, msg: '密碼不對，請再試一次' };
    if (/^\d{4}$/.test(s)) { setParentPin(s); return { ok: true, created: true }; }
    return { ok: false, msg: '尚未設定家長密碼，請輸入 4 位數字' };
  },
  hasParentPin: () => Boolean(parentPin()),
  setParentPin,
  openParent: () => openParentPanel('overview', true),
  openParentTab: (tab) => { parentTab = tab; renderParent(); },
  closeParent: () => { $('parent').classList.add('hidden'); parentFromStudy = false; },
  beforeRestore: () => { P.setSaveLock(true); },
  goSlot: () => {   // 評分後直接玩小瑪莉，關掉就在營地；還沒有角色就先選角色
    slotAfterCamp = true;
    if (!sv || pvNeedPick()) { showTitle(); return; }
    if (state === 'camp') { renderCamp(); updateSlotBtn(); openPendingSlot(); } else openCamp().then(openPendingSlot);
  },
  goCamp: () => {
    if (!sv || pvNeedPick()) showTitle();
    else if (state === 'camp') { renderCamp(); updateSlotBtn(); if (P.hasWingPending(sv)) openWingCmpModal(); }
    else openCamp();
  },
  goTitle: () => showTitle(),
  toast,
});

setWorld(sv ? sv.stage : 1, false);
loop();

// ================= Service Worker 離線快取與背景預先下載 =================
const SW_APP_VER = '20270101f';
const SW_CORE_CACHE = `hero-core-${SW_APP_VER}`;
const SW_ASSET_CACHE = `hero-assets-${SW_APP_VER}`;
const SW_META_CACHE = 'hero-meta-v1';
const swState = {
  supported: typeof caches !== 'undefined' && 'serviceWorker' in navigator,
  running: false, done: false, failed: 0,
  cachedCount: 0, totalCount: 0, cachedBytes: 0, totalBytes: 0, pct: 0,
  msg: '',
};
let swManifestCache = null;

function fmtMB(bytes) {
  return (Math.max(0, bytes || 0) / 1048576).toFixed(1);
}

function swCacheSummary() {
  if (!swState.supported) return '此瀏覽器不支援離線快取';
  if (swState.running) return `正在下載：${fmtMB(swState.cachedBytes)} / ${fmtMB(swState.totalBytes)} MB（${swState.pct}%，${swState.cachedCount}/${swState.totalCount} 檔）`;
  if (swState.totalCount > 0) {
    if (swState.done) return `✅ 已全部下載到本機：${fmtMB(swState.cachedBytes)} MB（沒網路也能玩）`;
    return `已下載 ${fmtMB(swState.cachedBytes)} / ${fmtMB(swState.totalBytes)} MB（${swState.pct}%）${swState.failed ? `・${swState.failed} 檔失敗可重試` : ''}`;
  }
  return swState.msg || '尚未檢查本機快取（建議連上 Wi-Fi 下載）';
}

function swUpdateUI() {
  const info = $('p-cache-info'), bar = $('p-cache-bar'), btn = $('p-cache-btn');
  if (info) info.textContent = swCacheSummary();
  if (bar) bar.style.width = `${swState.pct}%`;
  if (btn) {
    btn.disabled = swState.running;
    btn.textContent = swState.running ? `下載中 ${swState.pct}%` : '📦 下載全部遊戲資源（建議 Wi-Fi）';
  }
}

async function swLoadManifest() {
  if (swManifestCache) return swManifestCache;
  const r = await fetch(`assets/manifest.json?v=${SW_APP_VER}`, { cache: 'no-store' });
  if (!r.ok) throw new Error('manifest ' + r.status);
  swManifestCache = await r.json();
  return swManifestCache;
}

async function swRefreshStatus() {
  if (!swState.supported) { swUpdateUI(); return swState; }
  try {
    const mf = await swLoadManifest();
    const [coreC, assetC] = await Promise.all([caches.open(SW_CORE_CACHE), caches.open(SW_ASSET_CACHE)]);
    const base = new URL('./', location.href).href;
    let cCnt = 0, cBytes = 0;
    const allItems = [
      ...(mf.core || []).map(x => ({ ...x, cache: coreC })),
      ...(mf.assets || []).map(x => ({ ...x, cache: assetC })),
    ];
    for (const it of allItems) {
      const hit = await it.cache.match(new URL(it.p, base).href);
      if (hit) { cCnt++; cBytes += it.b || 0; }
    }
    swState.totalCount = allItems.length;
    swState.totalBytes = mf.totalBytes || allItems.reduce((a, x) => a + (x.b || 0), 0);
    swState.cachedCount = cCnt;
    swState.cachedBytes = cBytes;
    swState.pct = swState.totalBytes > 0 ? Math.min(100, Math.round((cBytes / swState.totalBytes) * 100)) : 0;
    swState.done = swState.totalCount > 0 && cCnt >= swState.totalCount;
    swUpdateUI();
  } catch (_) {
    swState.msg = '離線或尚未連線，無法讀取資源清單';
    swUpdateUI();
  }
  return swState;
}

async function swDownloadAll(opts = {}) {
  if (!swState.supported) {
    if (!opts.silent) toast('此瀏覽器不支援離線快取');
    return swState;
  }
  if (swState.running) return swState;
  swState.running = true;
  swState.failed = 0;
  swUpdateUI();
  try {
    const mf = await swLoadManifest();
    const [coreC, assetC, metaC] = await Promise.all([
      caches.open(SW_CORE_CACHE),
      caches.open(SW_ASSET_CACHE),
      caches.open(SW_META_CACHE),
    ]);
    const base = new URL('./', location.href).href;
    const allItems = [
      ...(mf.core || []).map(x => ({ ...x, cache: coreC, isAsset: false })),
      ...(mf.assets || []).map(x => ({ ...x, cache: assetC, isAsset: true })),
    ];
    swState.totalCount = allItems.length;
    swState.totalBytes = mf.totalBytes || allItems.reduce((a, x) => a + (x.b || 0), 0);

    const missing = [];
    let cCnt = 0, cBytes = 0;
    const hashes = {};
    for (const it of allItems) {
      const url = new URL(it.p, base).href;
      const hit = await it.cache.match(url);
      if (hit) {
        cCnt++; cBytes += it.b || 0;
        if (it.isAsset && it.h) hashes[it.p] = it.h;
      } else {
        missing.push(it);
      }
    }
    swState.cachedCount = cCnt;
    swState.cachedBytes = cBytes;
    swState.pct = swState.totalBytes > 0 ? Math.min(100, Math.round((cBytes / swState.totalBytes) * 100)) : 100;
    swUpdateUI();

    const conc = Math.max(1, Math.min(4, opts.concurrency || 3));
    let cursor = 0, uiTick = 0;
    async function worker() {
      while (cursor < missing.length) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) break;
        const it = missing[cursor++];
        const canonUrl = new URL(it.p, base).href;
        try {
          const fetchUrl = it.isAsset ? canonUrl : `${canonUrl}?v=${SW_APP_VER}`;
          const res = await fetch(fetchUrl);
          if (res && res.ok && res.status === 200) {
            await it.cache.put(canonUrl, res.clone());
            swState.cachedCount++;
            swState.cachedBytes += it.b || 0;
            if (it.isAsset && it.h) hashes[it.p] = it.h;
          } else {
            swState.failed++;
          }
        } catch (_) {
          swState.failed++;
        }
        swState.pct = swState.totalBytes > 0 ? Math.min(100, Math.round((swState.cachedBytes / swState.totalBytes) * 100)) : 100;
        if (++uiTick % 3 === 0 || cursor >= missing.length) swUpdateUI();
      }
    }
    await Promise.all(Array.from({ length: conc }, worker));
    await metaC.put(new URL('./__asset_hashes.json', base).href, new Response(JSON.stringify(hashes), {
      headers: { 'Content-Type': 'application/json' },
    })).catch(() => {});
    swState.done = swState.totalCount > 0 && swState.cachedCount >= swState.totalCount;
    if (!opts.silent) {
      toast(swState.done ? `📦 已下載全部遊戲資源（${fmtMB(swState.cachedBytes)} MB）` : `📦 下載完成 ${swState.pct}%（${swState.failed} 檔失敗，連上 Wi-Fi 後可重試）`);
    }
  } catch (e) {
    swState.msg = '下載失敗，請確認網路連線';
    if (!opts.silent) toast('下載失敗，請確認網路連線');
  } finally {
    swState.running = false;
    swUpdateUI();
  }
  return swState;
}

if (swState.supported && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  navigator.serviceWorker.register(`./sw.js?v=${SW_APP_VER}`, { scope: './' }).catch(() => {});
}
window.__swCache = { getState: () => ({ ...swState }), refreshStatus: swRefreshStatus, downloadAll: swDownloadAll };

loadAll().then(() => {
  clearTimeout(window.__bootT); window.__bootDone = true;
  precompileWindFx(renderer, camera, scene); precompileSkillFx(renderer, camera, scene); BM.precompile(renderer, camera, scene);
  // 按需載入：開機不預抓全部 10 隻 Boss 與 7 款翅膀；等畫面穩定後再背景補快取
  if (!TEST && swState.supported) setTimeout(() => swDownloadAll({ silent: true, concurrency: 2 }), 6500);
  $('loading').classList.add('hidden'); showTitle();
  if (WT.wantGo() || (WT.live(P.today()) && !WT.wasOut())) openWinter();   // 家長開放中：打開 App 直接到選單
  else if (!STUDY_BYPASS) {   // 打開 App 的第一頁就是每日學習
    Study.openStudy();
  }
  setTimeout(prefetchModels, 4500);
}).catch(err => { clearTimeout(window.__bootT); console.error(err); (window.__bootFail || ((m) => { $('loadtxt').textContent = m; }))('讀取失敗：' + err.message); });

// ================= 音樂／音效開關（存在這台裝置） =================
document.addEventListener('click', (ev) => { const b = ev.target.closest && ev.target.closest('button'); if (b && !b.closest('#btns, .au-music, .au-sfx') && !b.disabled) AU.sfx('click'); }, true);
function syncAudioBtns() {
  document.querySelectorAll('.au-music').forEach(b => { const on = AU.isMusicOn(); b.textContent = b.classList.contains('ico') ? '🎵' : on ? '🎵 音樂：開' : '🎵 音樂：關'; b.classList.toggle('off', !on); });
  document.querySelectorAll('.au-sfx').forEach(b => { const on = AU.isSfxOn(); b.textContent = b.classList.contains('ico') ? (on ? '🔊' : '🔇') : on ? '🔊 音效：開' : '🔇 音效：關'; b.classList.toggle('off', !on); });
}
document.addEventListener('click', (ev) => {
  const t = ev.target.closest && ev.target.closest('.au-music, .au-sfx'); if (!t) return;
  if (t.classList.contains('au-music')) AU.setMusic(!AU.isMusicOn()); else AU.setSfx(!AU.isSfxOn());
  syncAudioBtns();
});
syncAudioBtns();

// ================= 複習獎勵：星光小瑪莉 =================
// 分數僅來自每日學習完成全部科目後依答對率算出的今日總分
let slotBusy = false, slotPos = 0, peekKind = '', peekPick = '';   // peekKind：家長試玩中（'slot' 小瑪莉、'map' 章節地圖），用假存檔、不影響孩子
function updateSlotBtn() { const b = $('c2-slot'); if (!b) return; const n = sv ? P.spinsLeft(sv) : 0; b.classList.toggle('hidden', n <= 0); b.textContent = `🎰 小瑪莉 ×${n}`; }
function buildSlot() {
  const g = $('slot-grid'); if (g.dataset.ok) return; g.dataset.ok = '1';
  const at = (i) => i < 7 ? [1, i + 1] : i < 12 ? [i - 5, 7] : i < 19 ? [7, 19 - i] : [25 - i, 1];   // 外圈 24 格（順時針）
  P.SLOT.cells.forEach((k, i) => {
    const c = document.createElement('div'), K = P.SLOT.kinds[k], [r, col] = at(i);
    c.className = 'sc ' + k; c.style.gridRow = r; c.style.gridColumn = col;
    c.innerHTML = `${K.icon}<small>${K.name}</small>`; g.appendChild(c);
  });
}
function renderSlotInfo() {
  const r = P.reviewInfo(sv), n = P.spinsLeft(sv);
  $('slot-close').textContent = peekKind ? '回家長專區' : '去營地';
  $('slot-info').innerHTML = peekKind ? `家長試玩：不會存檔，可以一直玩<br><select id="slot-pick" ${slotBusy ? 'disabled' : ''}><option value="">照真正機率抽</option>${Object.entries(P.SLOT.kinds).map(([k, v]) => `<option value="${k}" ${peekPick === k ? 'selected' : ''}>指定看「${v.name}」</option>`).join('')}</select>` : r && r.informal ? '完成今天的學習，可以玩 1 次！' : r ? `今天學習 <b>${r.score}</b> 分${r.score >= P.SLOT.pass ? `　🎉 ${P.SLOT.pass} 分以上，可以玩 2 次！` : `　（${P.SLOT.pass} 分以上可以玩 2 次）`}` : '完成今日 5 科學習就能玩喔！';
  $('slot-go').disabled = slotBusy || n <= 0; $('slot-go').textContent = peekKind ? '開始！' : n > 0 ? `開始！（還有 ${n} 次）` : '今天玩完了';
  $('slot-close').disabled = slotBusy; updateSlotBtn();
}
function openSlot() {
  if (!sv) return; clearDyePreview(true); buildSlot();
  if (state === 'camp') state = 'slot';   // 玩小瑪莉不算營地時間
  $('slot-res').innerHTML = ''; document.querySelectorAll('#slot-grid .sc').forEach(c => c.classList.remove('win'));
  renderSlotInfo(); $('slot').classList.remove('hidden');
}
function closeSlot() { if (slotBusy) return; if (peekKind) { endPeek(); return; } $('slot').classList.add('hidden'); if (state === 'slot') { state = 'camp'; renderCamp(); } updateSlotBtn(); }
function spinSlot() {
  if (slotBusy || !sv) return;
  if (peekKind) { const r = P.reviewInfo(sv); if (r) r.used = 0; }
  const res = P.rollSlot(sv, peekKind ? peekPick : ''); if (!res) return;
  slotBusy = true; if (!TEST) P.save(sv); renderSlotInfo(); $('slot-res').innerHTML = '';
  const cells = [...document.querySelectorAll('#slot-grid .sc')], N = cells.length;
  const total = N * 3 + ((res.idx - slotPos + N) % N || N); let step = 0;
  cells.forEach(c => c.classList.remove('on', 'win')); cells[slotPos].classList.add('on');
  const tick = () => {
    cells[slotPos].classList.remove('on'); slotPos = (slotPos + 1) % N; cells[slotPos].classList.add('on'); step++; AU.sfx('click');
    if (step >= total) return finish();
    const left = total - step;
    setTimeout(tick, left < 12 ? 55 + (12 - left) * 38 : step < 10 ? 130 - step * 9 : 38);   // 慢 → 快 → 慢慢停
  };
  setTimeout(tick, 150);
  function finish() {
    cells[slotPos].classList.add('win'); slotBusy = false;
    const k = res.kind, it = res.item;
    AU.sfx(k === 'jackpot' ? 'bossKill' : k === 'gear3' ? 'loot3' : k === 'gear2' ? 'loot2' : k === 'gear1' ? 'loot1' : 'buy');
    const itemTxt = it ? `<span class="item ${P.RARITY_CLS[it.rarity]}">${P.RARITY_NAME[it.rarity]}・${P.itemName(it, sv.cls)}</span>${peekKind ? '' : '（已放進背包）'}` : '';
    $('slot-res').innerHTML = `🎉 ${k === 'jackpot' ? res.text + '<br>' + itemTxt : it ? itemTxt : res.text}`;
    if (!TEST) P.save(sv); renderSlotInfo();
  }
}
// 家長試玩小瑪莉／章節地圖：換上假存檔打開，關掉就換回孩子的存檔
function startPeek(kind, stage = 1) {
  if (demoBak || sbxBak || !sv) return;
  const job = ctJob(demoJobNow());
  demoBak = sv; P.setSaveLock(true); peekKind = kind; peekPick = '';
  sv = P.refProfile(stage, job[2], DEMO_TIER[demoTier] ? demoTier : 'base'); if (sv.adv) sv.adv = job[0];
  sv.pin = demoBak.pin; sv.gender = P.normalizeGender(demoBak.gender); sv.stage = stage; sv.cleared = stage - 1;
  if (kind === 'slot') { P.grantReview(sv, 100); openSlot(); } else openGoMap();
  $('parent').classList.add('hidden');
}
function endPeek() {
  if (!peekKind) return; peekKind = ''; closeGoMap(); $('slot').classList.add('hidden');
  sv = demoBak; demoBak = null; if (!sbxBak) P.setSaveLock(false);
  renderParent(); $('parent').classList.remove('hidden');
}
$('slot-info').addEventListener('change', (ev) => { if (ev.target.id === 'slot-pick') peekPick = ev.target.value; });
$('slot-go').addEventListener('click', spinSlot);
$('slot-close').addEventListener('click', closeSlot);
$('c2-slot').addEventListener('click', () => { if (state === 'camp') openSlot(); });
window.__game.openSlot = openSlot; window.__game.spinSlot = spinSlot;

// ================= 合作打 Boss（連線大廳＋WebRTC/中繼同步＋斷線處理） =================
let coopModPromise = null;
let coopMod = null;
let coopView = 'menu';
let coopRoomCode = '';
let coopInput = '';
let coopPeer = null;
let coopPingMs = null;
let coopTransportMode = 'relay';
let coopErr = '';
let coopBusy = false;
let coopStatusMsg = '';
let coopStarting = false;
let coopStartAbortMsg = '', coopPeerRejected = false;   // coopPeerRejected：是對方先說不能開始，就不用再通知回去
let coopMsgWired = false;

const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function transportLabel(mode) {
  return mode === 'p2p' ? '直連' : '中繼';
}

function updateCoopHud() {
  const el = $('coop-hud');
  if (!el) return;
  if (!net.active) {
    el.classList.add('hidden');
    return;
  }
  const mode = coopMod ? coopMod.transport() : coopTransportMode;
  const rtt = coopMod ? coopMod.getRtt() : coopPingMs;
  el.classList.remove('hidden', 'p2p', 'relay');
  el.classList.add(mode === 'p2p' ? 'p2p' : 'relay');
  el.textContent = `${transportLabel(mode)} ${rtt !== null && rtt !== undefined ? `${rtt}ms` : '…'}`;
}

function updateLobbyPingUI() {
  const el = $('coop-ping');
  if (!el) return;
  const mode = coopMod ? coopMod.transport() : coopTransportMode;
  const rtt = coopPingMs !== null ? coopPingMs : (coopMod ? coopMod.getRtt() : null);
  el.textContent = `${transportLabel(mode)}・${rtt !== null && rtt !== undefined ? `延遲 ${rtt} ms` : '延遲測試中…'}`;
}

function stopNetSync() {
  clearTimeout(net.readyTimer); net.readyTimer = null;
  clearTimeout(net.hiddenTimer); net.hiddenTimer = null;
  clearTimeout(net.campTimer); net.campTimer = null;
  net.active = false;
  net.role = null;
  net.peerPlayer = null;
  net.localReady = false;
  net.battleStarted = false;
  net.snapAcc = 0;
  net.stateAcc = 0;
  net.lastSnapT = 0;
  net.hiddenAt = 0;
  net.enemyMap.clear();
  net.flowerMap.clear();
  net.snapBuf.length = 0;
  net.peerTarget = null;
  net.guestBlocking = false;
  coopStarting = false;
  coopPreReady = false;
  coopStartAbortMsg = '';
  updateCoopHud();
}

function beginNetSession(role, peerObj) {
  clearTimeout(net.campTimer); net.campTimer = null;
  net.active = true;
  net.role = role;
  net.peerPlayer = peerObj || null;
  net.localReady = true;
  net.battleStarted = false;
  net.ended = false;
  net.snapAcc = 0;
  net.stateAcc = 0;
  net.lastSnapT = 0;
  net.nextEid = 1;
  net.nextFid = 1;
  net.enemyMap.clear();
  net.flowerMap.clear();
  net.snapBuf.length = 0;
  net.peerTarget = null;
  net.guestBlocking = false;
  net.hiddenAt = 0;
  net.discMsg = '';
  net.rttSamples = [];
  net.lastRecvAt = Date.now();
  coopMod?.lockTransport?.();
  clearTimeout(net.readyTimer);
  net.readyTimer = setTimeout(() => {
    if (net.active && !net.battleStarted && !net.ended) {
      handleNetDisconnect(role === 'host' ? '隊友載入逾時' : '房主載入逾時', { hostLeft: false });
    }
  }, 20000);
  updateCoopHud();
}

const ctFirstWave = () => (coopTry && coopTry.direct ? curWaves.length - 1 : 0);
function hostStartCoopBattle() {
  if (!isNetHost() || net.battleStarted) return;
  net.battleStarted = true;
  clearTimeout(net.readyTimer); net.readyTimer = null;
  net.lastRecvAt = Date.now();
  netEmit('go', { stage: curStage, timeLeft: +timeLeft.toFixed(1) });
  const ch = P.chapterOf(curStage);
  banner(coopTry ? `👫 合作試打・${ctBossName(coopTry)}` : coopHelpMode === 'help' ? `🤝 幫手模式・第 ${curStage} 關 Boss` : `第 ${ch} 章 · ${P.CHAPTER_NAMES[ch - 1]} · 第 ${curStage} 關`, 1.4);
  sendHostSnapshot();
  later(1.2, () => { if (state === 'play') startWave(ctFirstWave()); });
}

function packPlayer(pl) {
  if (!pl) return null;
  return [
    +pl.pos.x.toFixed(2),
    +pl.pos.z.toFixed(2),
    +pl.a.root.rotation.y.toFixed(2),
    Math.max(0, Math.round(pl.hp)),
    Math.round(pl.maxHp),
    pl.state,
    pl.a.curName || '',
    +(pl.reviveT || 0).toFixed(2),
    +(pl.a.root.position.y || 0).toFixed(2),
    +pl.sg.v.toFixed(2),
    +(pl.msh || 0).toFixed(2),
  ];
}

function packEnemy(e) {
  const flags =
    (e.alive ? 1 : 0) |
    (e.elite ? 2 : 0) |
    (e.boss ? 4 : 0) |
    (e.hidden ? 8 : 0) |
    (e.enraged ? 16 : 0) |
    (e.shieldT > 0 ? 32 : 0) |
    (e.frozen ? 64 : 0);
  return [
    e.nid || 0,
    e.type,
    +e.pos.x.toFixed(2),
    +e.pos.z.toFixed(2),
    +e.root.rotation.y.toFixed(2),
    Math.max(0, Math.round(e.hp)),
    Math.round(e.maxHp),
    e.state,
    e.actor ? (e.actor.curName || '') : '',
    flags,
    +(e.root.position.y || 0).toFixed(2),
    +(e.lift || 0).toFixed(2),
    +(e.sq || 0).toFixed(2),
    +(e.lean || 0).toFixed(2),
  ];
}

function sendHostSnapshot() {
  if (!isNetHost() || state !== 'play') return;
  const snap = {
    t: +(performance.now() / 1000).toFixed(3),
    tl: +Math.max(0, timeLeft).toFixed(1),
    w: waveIdx,
    p: [packPlayer(player), packPlayer(net.peerPlayer)],
    e: enemies.map(packEnemy),
  };
  netSend('snap', snap, { reliable: false });
}

function sendGuestState() {
  if (!isNetGuest() || !player || state !== 'play') return;
  netSend('pstate', {
    x: +player.pos.x.toFixed(2),
    z: +player.pos.z.toFixed(2),
    r: +player.a.root.rotation.y.toFixed(2),
    s: player.state,
    a: player.a.curName || '',
  }, { reliable: false });
}

function syncGuestBlock() {
  if (!isNetGuest() || !player) return;
  const isBlk = player.state === 'block';
  if (isBlk !== net.guestBlocking) {
    net.guestBlocking = isBlk;
    netSend('act', {
      kind: 'block',
      on: isBlk,
      x: +player.pos.x.toFixed(2),
      z: +player.pos.z.toFixed(2),
      r: +player.facing.toFixed(2),
    }, { reliable: true });
  }
}

function syncHostPeerPose(peer, dt) {
  const tg = net.peerTarget;
  if (!peer || !tg || !isAlivePlayer(peer)) return;
  const dx = tg.x - peer.pos.x, dz = tg.z - peer.pos.z;
  const dist = Math.hypot(dx, dz);
  const freeState = peer.state === 'idle' || peer.state === 'run' || peer.state === 'block';
  const movableSkill = peer.state === 'skill' && peer.skill === 'spin';
  if (freeState || movableSkill) {
    if (dist > 4.5) {
      peer.pos.x = tg.x; peer.pos.z = tg.z;
    } else {
      const k = Math.min(1, dt * 18);
      peer.pos.x += dx * k; peer.pos.z += dz * k;
    }
    if (freeState) {
      if (Number.isFinite(tg.r)) peer.facing = tg.r;
      if (peer.state !== 'block') {
        const wantRun = tg.s === 'run' || dist > 0.25;
        if (wantRun && peer.state !== 'run') { peer.state = 'run'; peer.a.play(peer.c.anim.run); }
        else if (!wantRun && peer.state !== 'idle') { peer.state = 'idle'; peer.a.play(peer.c.anim.idle); }
      }
    }
  } else if (peer.state === 'attack' || peer.state === 'dodge') {
    const k = Math.min(1, dt * 10);
    peer.pos.x += dx * k; peer.pos.z += dz * k;
  }
  const L = Math.hypot(peer.pos.x, peer.pos.z);
  if (L > ARENA) { peer.pos.x *= ARENA / L; peer.pos.z *= ARENA / L; }
}

function applyRemoteAction(pl, data) {
  if (!pl || !data || !isAlivePlayer(pl) || state !== 'play') return;
  if (isNetHost() && Number.isFinite(data.x) && Number.isFinite(data.z)) {
    const L = Math.hypot(data.x, data.z);
    const sc = L > ARENA ? ARENA / L : 1;
    pl.pos.x = data.x * sc; pl.pos.z = data.z * sc;
    if (net.peerTarget) { net.peerTarget.x = pl.pos.x; net.peerTarget.z = pl.pos.z; }
  }
  if (Number.isFinite(data.r)) pl.facing = data.r;
  net.inRemoteFx = true;
  try {
    const kind = data.kind;
    if (kind === 'attack') {
      const combo = Number.isFinite(data.k) ? data.k : 0;
      if (pl.state === 'idle' || pl.state === 'run') {
        pl.combo = combo;
        doAttack(pl, pl.input);
      } else if (pl.state === 'attack') {
        if (pl.hitDone) {
          pl.combo = combo;
          doAttack(pl, pl.input);
        } else {
          pl.queued = true;
          pl.queuedCombo = combo;
        }
      }
    } else if (kind === 'skill' || kind === 'ult') {
      let idx = kind === 'ult' ? 4 : Number(data.k);
      if (data.sid && pl.c.skills[idx] && pl.c.skills[idx].id !== data.sid) { const j = pl.c.skills.findIndex(s => s.id === data.sid); if (j >= 0) idx = j; }   // 兩邊戰鬥欄不一致時以招式編號為準
      if (idx >= 0 && idx < 5) {
        if (pl.cds[idx] <= 0.4) pl.cds[idx] = 0;
        const aim = data.aim && typeof data.aim === 'object' ? data.aim : null;
        if (!castSkill(idx, aim, pl, pl.input)) {
          pl.input.skill[idx] = aim || true;
          pl.input.skillAge[idx] = 0;
        }
      }
    } else if (kind === 'dodge') {
      if (pl.dodgeCd <= 0.35) pl.dodgeCd = 0;
      pl.input.dodge = true;
    } else if (kind === 'block') {
      pl.input.block = Boolean(data.on);
      if (data.on && (pl.state === 'idle' || pl.state === 'run')) {
        setState(pl, 'block');
        pl.a.play(pl.c.anim.block, { fade: 0.06 });
      } else if (!data.on && pl.state === 'block') {
        backToIdle(pl);
      }
    } else if (kind === 'potion') {
      if (pl.potionCd <= 0.4) {
        pl.potionCd = P.POTION.cd;
        if (isNetHost()) heal(Math.round(pl.maxHp * P.POTION.healPct), pl);
        AU.sfx('potion');
        ring(pl.pos, '#ff7aa8', 2.8, 0.45);
        rise(pl.pos, '#8dff9c', 16, 1.4, 'plus');
        flare(new THREE.Vector3(pl.pos.x, 1.2, pl.pos.z), '#ff9ec0', 5, 0.45);
      }
    }
  } finally {
    net.inRemoteFx = false;
  }
}

function updateReviveRingVisual(pl) {
  if (!pl || !pl.revRing) return;
  pl.revRing.position.set(pl.pos.x, 0.08, pl.pos.z);
  const frac = clamp((pl.reviveT || 0) / REVIVE.time, 0, 1);
  const { prog, segs } = pl.revRing.userData;
  prog.geometry.setDrawRange(0, Math.round(frac * segs) * 6);
}

function spawnRemoteEnemy(d) {
  if (!d || !d.id || !ENEMY[d.type]) return null;
  if (net.enemyMap.has(d.id)) return net.enemyMap.get(d.id);
  net.inRemoteFx = true;
  let e = null;
  try {
    e = spawnEnemy(d.type, new THREE.Vector3(d.x || 0, 0, d.z || 0), Boolean(d.elite), Boolean(d.boss));
    if (d.boss) makeBoss(e);
    e.nid = d.id;
    e.hp = d.hp;
    e.maxHp = Math.max(1, d.maxHp || d.hp || 1);
    e.state = 'chase';
    if (!e.actor) e.root.scale.setScalar(1);
    net.enemyMap.set(d.id, e);
    if (e.boss || e.elite) lastLootPos = e.pos.clone();
  } finally {
    net.inRemoteFx = false;
  }
  return e;
}

function killRemoteEnemy(e) {
  if (!e || !e.alive) return;
  net.inRemoteFx = true;
  try {
    killEnemy(e);
  } finally {
    net.inRemoteFx = false;
  }
}

function syncRemotePlayerVital(pl, row, localPl) {
  if (!pl || !row) return;
  if (Number.isFinite(row[9])) pl.sg.v = row[9];   // 招牌能力的狀態跟著房主
  if (Number.isFinite(row[10])) pl.msh = row[10];
  const [, , , hp, maxHp, st, , revT] = row;
  const prevHp = pl.hp;
  pl.maxHp = Math.max(1, maxHp || pl.maxHp);
  if (localPl && hp < prevHp && prevHp - hp >= 1) {
    pl.a.flash('#ff4060', 0.15);
    shake = Math.max(shake, 0.22);
    AU.sfx('hurt');
    floatText(Math.round(prevHp - hp), pl.pos, 'hurt');
    stats.tookDmg = true;
    const frac = Math.max(0, hp) / Math.max(1, pl.maxHp);
    if (frac < (stats.minHpFrac ?? 1)) stats.minHpFrac = frac;
  }
  pl.hp = hp;
  if (st === 'down') {
    if (pl.state !== 'down') {
      setState(pl, 'down');
      pl.reviveT = revT || 0;
      pl.a.play(pl.c.anim.death, { loop: false });
      showDownUI(pl, true);
      banner(localPl ? '💫 你倒下了！等隊友來救你！' : `💫 ${pl.name || '隊友'} 倒下了！快去救他！`, 2.0, true);
    } else {
      pl.reviveT = revT || 0;
    }
    updateReviveRingVisual(pl);
  } else if (st === 'dead') {
    if (pl.state !== 'dead') {
      setState(pl, 'dead');
      pl.a.play(pl.c.anim.death, { loop: false });
      showDownUI(pl, false);
    }
  } else if (pl.state === 'down') {
    pl.reviveT = 0;
    backToIdle(pl);
    showDownUI(pl, false);
    ring(pl.pos, '#8dff9c', 3.5, 0.5);
    rise(pl.pos, '#8dff9c', 22, 1.6, 'plus');
    floatText('✨ 救起來了！', pl.pos, 'heal');
    AU.sfx('levelUp');
    banner(localPl ? '💚 隊友把你救起來了！' : `💚 救起了 ${pl.name || '隊友'}！`, 1.4, true);
  }
}

function applyGuestSnapshotImmediate(snap) {
  if (!isNetGuest() || !snap) return;
  if (typeof snap.t === 'number') {
    if (snap.t <= net.lastSnapT) return;
    net.lastSnapT = snap.t;
  }
  const nowS = performance.now() / 1000;
  net.snapBuf.push({ recvT: nowS, snap });
  if (net.snapBuf.length > 16) net.snapBuf.shift();

  if (typeof snap.tl === 'number') timeLeft = snap.tl;
  if (typeof snap.w === 'number' && snap.w >= 0 && snap.w !== waveIdx) {
    waveIdx = snap.w;
    const w = curWaves[waveIdx];
    const isBoss = Boolean(w && w.boss);
    const isElite = Boolean(w && w.elite);
    $('wave').textContent = isBoss ? 'Boss 戰' : isElite ? '精英戰' : `第 ${waveIdx + 1} 波 / ${curWaves.length - 1}`;
    if (isBoss) { AU.sfx('bossIntro'); AU.music('boss', P.chapterOf(curStage) - 1); }
    else { if (waveIdx > 0) AU.sfx('wave'); AU.music('battle', P.chapterOf(curStage) - 1); }
  }

  if (Array.isArray(snap.p)) {
    if (snap.p[1]) syncRemotePlayerVital(player, snap.p[1], true);
    if (snap.p[0] && net.peerPlayer) syncRemotePlayerVital(net.peerPlayer, snap.p[0], false);
  }

  if (Array.isArray(snap.e)) {
    const seen = new Set();
    for (const row of snap.e) {
      const [id, type, x, z, , hp, maxHp, st, , flags] = row;
      if (!id) continue;
      seen.add(id);
      const aliveF = Boolean(flags & 1);
      const eliteF = Boolean(flags & 2);
      const bossF = Boolean(flags & 4);
      const hiddenF = Boolean(flags & 8);
      const enragedF = Boolean(flags & 16);
      let e = net.enemyMap.get(id);
      if (!e && aliveF) {
        e = spawnRemoteEnemy({ id, type, x, z, elite: eliteF, boss: bossF, hp, maxHp });
      }
      if (!e) continue;
      if (e.alive && hp < e.hp && e.hp - hp >= 1) {
        floatText(Math.round(e.hp - hp), e.pos, '');
        if (e.actor) e.actor.flash();
        else { e.flashT = 0.1; e.mats.forEach(m => m.emissive && m.emissive.set('#ffffff')); }
      }
      e.hp = hp;
      e.maxHp = Math.max(1, maxHp || e.maxHp);
      e.state = st;
      e.enraged = enragedF;
      if (e.hidden !== hiddenF) {
        e.hidden = hiddenF;
        if (e.body) e.body.visible = !hiddenF;
        if (e.bar) e.bar.style.visibility = hiddenF ? 'hidden' : '';
      }
      if (!aliveF && e.alive) killRemoteEnemy(e);
      if (e.alive && (e.boss || e.elite)) lastLootPos = e.pos.clone();
    }
    for (const [id, e] of net.enemyMap) {
      if (!seen.has(id) && e.alive) killRemoteEnemy(e);
    }
  }
}

function pickGuestInterpPair() {
  const buf = net.snapBuf;
  if (!buf.length) return null;
  if (buf.length === 1) return { s0: buf[0].snap, s1: buf[0].snap, a: 1 };
  const renderT = performance.now() / 1000 - 0.10; // 約 100ms 插值緩衝
  if (renderT <= buf[0].recvT) return { s0: buf[0].snap, s1: buf[1].snap, a: 0 };
  const last = buf[buf.length - 1];
  if (renderT >= last.recvT) return { s0: buf[buf.length - 2].snap, s1: last.snap, a: 1 };
  for (let i = buf.length - 2; i >= 0; i--) {
    if (buf[i].recvT <= renderT) {
      const span = Math.max(0.001, buf[i + 1].recvT - buf[i].recvT);
      return { s0: buf[i].snap, s1: buf[i + 1].snap, a: clamp((renderT - buf[i].recvT) / span, 0, 1) };
    }
  }
  return { s0: buf[0].snap, s1: last.snap, a: 1 };
}

function lerpAng(a, b, t) {
  return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
}

function updateGuestPeer(peer, dt) {
  if (!peer) return;
  peer.input.mx = 0; peer.input.mz = 0;
  updatePlayer(peer, peer.input, dt);
  const pair = pickGuestInterpPair();
  if (!pair || !pair.s1.p || !pair.s1.p[0]) return;
  const r1 = pair.s1.p[0];
  const r0 = (pair.s0.p && pair.s0.p[0]) || r1;
  const a = pair.a;
  const tx = r0[0] + (r1[0] - r0[0]) * a;
  const tz = r0[1] + (r1[1] - r0[1]) * a;
  const tr = lerpAng(r0[2], r1[2], a);
  const ty = (r0[8] || 0) + ((r1[8] || 0) - (r0[8] || 0)) * a;
  if (peer.state !== 'skill') {
    const k = Math.min(1, dt * 16);
    if (Math.hypot(tx - peer.pos.x, tz - peer.pos.z) > 4.5) {
      peer.pos.x = tx; peer.pos.z = tz;
    } else {
      peer.pos.x += (tx - peer.pos.x) * k;
      peer.pos.z += (tz - peer.pos.z) * k;
    }
    peer.facing = tr;
    peer.a.root.position.y = ty;
    if ((peer.state === 'idle' || peer.state === 'run') && r1[6]) {
      const wantLoop = r1[5] === 'idle' || r1[5] === 'run' || r1[5] === 'block';
      if (peer.a.curName !== r1[6]) peer.a.play(r1[6], { loop: wantLoop });
    }
  }
}

function updateGuestEnemies(dt, animDt = dt) {
  const pair = pickGuestInterpPair();
  const m0 = new Map(), m1 = new Map();
  if (pair) {
    if (Array.isArray(pair.s0.e)) for (const r of pair.s0.e) m0.set(r[0], r);
    if (Array.isArray(pair.s1.e)) for (const r of pair.s1.e) m1.set(r[0], r);
  }
  for (const e of enemies) {
    e.age = (e.age || 0) + dt;
    if (e.actor) e.actor.update(animDt);
    if (e.flashT > 0) { e.flashT -= dt; if (e.flashT <= 0) restoreEm(e.mats); }
    if (e.warnActive) {
      if (!e.alive || e.state === 'stunned' || state !== 'play') { e.warnActive = false; e.warnRem = 0; }
      else {
        e.warnRem -= dt;
        if (e.warnRem <= 0) { e.warnActive = false; if (isAlivePlayer(player)) bossParryFlash(player); }
      }
    }
    if (!e.alive) {
      e.deadT = (e.deadT || 0) + dt;
      if (!e.actor) {
        const s = Math.max(0.01, 1 - e.deadT * (e.boss ? 1.4 : 4));
        e.root.scale.setScalar(s);
        e.body.rotation.z += dt * (e.boss ? 3 : 0);
      }
      if (e.deadT > (e.actor ? 2.2 : e.boss ? 0.75 : 0.3)) {
        disposeEnemy(e);
        e.gone = true;
        if (e.nid) net.enemyMap.delete(e.nid);
      }
      continue;
    }
    const r1 = m1.get(e.nid);
    if (r1) {
      const r0 = m0.get(e.nid) || r1;
      const a = Math.hypot(r1[2] - r0[2], r1[3] - r0[3]) > 3 ? 1 : pair.a;   // 瞬移：直接跳過去，不滑行
      e.pos.x = r0[2] + (r1[2] - r0[2]) * a;
      e.pos.z = r0[3] + (r1[3] - r0[3]) * a;
      e.root.rotation.y = lerpAng(r0[4], r1[4], a);
      e.root.position.y = (r0[10] || 0) + ((r1[10] || 0) - (r0[10] || 0)) * a;
      e.lift = (r0[11] || 0) + ((r1[11] || 0) - (r0[11] || 0)) * a;
      e.sq = (r0[12] || 0) + ((r1[12] || 0) - (r0[12] || 0)) * a;
      e.lean = (r0[13] || 0) + ((r1[13] || 0) - (r0[13] || 0)) * a;
      if (e.actor && r1[8] && e.actor.curName !== r1[8]) {
        const loopAnim = r1[7] === 'chase' || /Idle|Walk|Run/i.test(r1[8]);
        e.actor.play(r1[8], { loop: loopAnim });
      }
      if (!e.actor) {
        e.root.scale.setScalar(1);
        pose(e);
      }
    } else if (!e.actor) {
      pose(e);
    }
  }
  enemies = enemies.filter(e => !e.gone);
}

function spawnRemoteEnemyProj(d) {
  if (!d) return;
  if (d.kind === 'boomer') {
    const m = new THREE.Mesh(ENEMY_BITS.boomer, ENEMY_BITS.bm);
    m.rotation.x = Math.PI / 2;
    m.position.set(d.x, d.y || 1.0, d.z);
    scene.add(m);
    projectiles.push({ m, friendly: false, noHit: true, v: new THREE.Vector3(d.vx, 0, d.vz), life: d.life || 3.2, src: net.enemyMap.get(d.eid) || null, color: '#ffb04d', boomer: true, rad: 0.8 });
  } else if (d.kind === 'bm') {
    const m = bossShotMesh(d.th || 'dark', d.size || 1.25); m.rotation.y = Math.atan2(d.vx, d.vz); m.position.set(d.x, 1.4, d.z); scene.add(m);
    projectiles.push({ m, friendly: false, noHit: true, v: new THREE.Vector3(d.vx, 0, d.vz), life: d.life || 2.8, th: d.th || 'dark', color: '#ffffff', homing: !!d.hm, homeTarget: player }); BM.trail(d.k, m, d.life);
  } else if (d.kind === 'snow') {
    const m = new THREE.Mesh(ENEMY_BITS.snow, ENEMY_BITS.sm);
    m.position.set(d.x, d.y || 0.5, d.z);
    scene.add(m);
    projectiles.push({ m, friendly: false, noHit: true, v: new THREE.Vector3(d.vx, 0, d.vz), life: d.life || 2.0, color: '#ffffff', grow: true, rad: 0.55 });
  } else {
    const key = SHOT[d.shot] ? d.shot : 'spore';
    const th = d.th || SHOT_TH[key] || 'mSpore', m = bossShotMesh(th, d.big ? 1.25 : 0.8);
    m.position.set(d.x, d.y || 0.9, d.z);
    scene.add(m);
    projectiles.push({ m, friendly: false, noHit: true, v: new THREE.Vector3(d.vx, 0, d.vz), life: d.life || 2.8, th, color: SHOT[key][1], homing: Boolean(d.hm), homeTarget: player });
  }
}

function playRemoteFx(d) {
  if (!d || state !== 'play') return;
  net.inRemoteFx = true;
  try {
    const pt = new THREE.Vector3(d.x || 0, 0, d.z || 0);
    switch (d.k) {
      case 'bmv': BM.playFx(d.n, { x: d.x || 0, y: d.y || 0, z: d.z || 0 }, d.o, net.enemyMap.get(d.eid)); break;
      case 'bfx': {
        playBossFx(d.n, pt, { R: d.R || 1, th: d.th, rot: d.rot || 0, arc: d.arc || undefined, dur: d.dur || undefined, x: d.xx || 1 }, net.enemyMap.get(d.eid));
        if (d.n === 'bSlam') shake = Math.max(shake, 0.35); else if (d.n === 'bSwing') shake = Math.max(shake, 0.18); else if (d.n === 'bTail') { AU.sfx('swing3'); shake = Math.max(shake, 0.3); }
        break;
      }
      case 'slam':
        ring(pt, '#ffd0a0', (d.r || 2.5) + 0.8);
        burst(pt.clone().setY(0.3), d.col || '#e8d8c0', d.big ? 22 : 12, 7, 1.4);
        shake = Math.max(shake, d.big ? 0.35 : 0.18);
        break;
      case 'ring':
        ring(pt, d.col || '#c9b8ff', d.r || 4, d.life || 0.5);
        break;
      case 'lob':
        lobBall(new THREE.Vector3(d.x0 || 0, 0, d.z0 || 0), new THREE.Vector3(d.x1 || 0, 0, d.z1 || 0), d.dur || 0.9, d.col || '#9a7a50');
        break;
      case 'lobHit': {
        fxLob(pt, d.r || 2, d.fx, d.zone);
        break;
      }
      case 'boom':
        fxBoom(pt);
        break;
      case 'spike': {
        fxThorn(pt);
        break;
      }
      case 'pulse':
        fxPulse(pt);
        break;
      case 'laser': {
        const e = net.enemyMap.get(d.eid);
        if (!e) break;
        AU.sfx('cast_blink');
        const t0 = performance.now(); fxBeam(e, () => (d.a0 || 0) + (d.dirS || 1) * 0.9 * Math.min(1, (performance.now() - t0) / 1300), () => e.alive, 1.35);
        break;
      }
      case 'quake': {
        const n = d.n || 1;
        shake = Math.max(shake, 0.45); AU.sfx('bigBoom');
        for (let i = 0; i < n; i++) later(i * 0.95, () => {
          if (state !== 'play') return;
          skFx('bWave', pt, { R: 4.5, x: 10.5, dur: 1.5, th: d.th || 'fire' });
        });
        break;
      }
      case 'meteor': {
        const T = d.dur || 1.2;
        bossMeteor(pt, T);
        later(T, () => {
          if (state !== 'play') return;
          AU.sfx('boom');
        });
        break;
      }
      case 'breath': {
        const e = net.enemyMap.get(d.eid);
        if (!e) break;
        const ang = d.ang || 0;
        AU.sfx('cast_fire'); shake = Math.max(shake, 0.2);
        ['mouthL', 'mouthR', 'mouthM'].forEach(k => { if (k !== 'mouthM' || e.mouthM) bossBreath(e, k, () => ang, 1.3, 'breath', 0.5); });
        break;
      }
      case 'sweep': {
        const e = net.enemyMap.get(d.eid);
        if (!e) break;
        const base = d.ang || 0;
        e.aL = base + 0.85; e.aR = base - 0.85;
        AU.sfx('cast_fire');
        bossBreath(e, 'mouthL', () => e.aL, 1.6, 'sweep', 0.24); bossBreath(e, 'mouthR', () => e.aR, 1.6, 'sweep', 0.24);
        addFx(new THREE.Group(), 1.6, (_, k) => {
          if (!e.alive) return;
          const off = 0.8 * (1 - k) + 0.05;
          e.aL = base + off; e.aR = base - off;
          if (e.headL) e.headL.rotation.y = off * 0.8;
          if (e.headR) e.headR.rotation.y = -off * 0.8;
        });
        break;
      }
      case 'petHeal': {
        const pl = d.who === 1 ? player : net.peerPlayer;
        if (!pl) break;
        if (pl.pet) pl.pet.castT = pl.pet.castDur || 0.55;
        floatText('✨+' + (d.amt || 1), pl.pos, 'heal');
        ring(pl.pos, '#ffe078', 2.0, 0.38);
        burst(pl.pet ? petMuzzlePos(pl.pet) : new THREE.Vector3(pl.pos.x, 1.2, pl.pos.z), '#ffe88a', 8, 3, 1.0);
        break;
      }
      case 'sig': {
        const pl = d.who === 1 ? player : net.peerPlayer; if (pl) sigFx(pl, d.s, new THREE.Vector3(d.x || 0, 0, d.z || 0));
        break;
      }
      case 'petShield': {
        const pl = d.who === 1 ? player : net.peerPlayer;
        if (!pl) break;
        pl.petShield = Boolean(d.on);
        if (d.proc) {
          floatText('🥚 護盾減傷！', pl.pos, 'info');
          ring(pl.pos, '#64e8d8', 2.4, 0.35);
          burst(new THREE.Vector3(pl.pos.x, 1.1, pl.pos.z), '#84fff2', 12, 4.5);
        } else if (d.on) {
          if (pl.pet) pl.pet.castT = pl.pet.castDur || 0.55;
          ring(pl.pos, '#64e8d8', 1.8, 0.35);
          if (pl.pet) burst(petMuzzlePos(pl.pet), '#84fff2', 7, 2.8, 0.9);
        }
        break;
      }
      case 'petGuard': {
        const pl = d.who === 1 ? player : net.peerPlayer;
        if (!pl) break;
        if (pl.pet) {
          pl.pet.castT = pl.pet.castDur || 0.55;
          burst(petMuzzlePos(pl.pet), '#ffd6ec', 7, 2.8, 0.95);
        }
        ring(pl.pos, '#ffd6ec', 2.3, 0.45);
        burst(new THREE.Vector3(pl.pos.x, 1.0, pl.pos.z), '#ffffff', 10, 3.2, 1.1);
        break;
      }
      case 'petShot': {
        if (typeof d.who === 'number') {
          const pl = d.who === 1 ? player : net.peerPlayer;
          if (pl && pl.pet) pl.pet.castT = pl.pet.castDur || 0.55;
        }
        const col = d.col || '#ffd478';
        const m = bossShotMesh(col, 0.62); m.rotation.y = Math.atan2(d.vx || 0, d.vz || 0);
        m.position.set(d.x || 0, d.y || 1.0, d.z || 0);
        scene.add(m);
        projectiles.push({
          m, friendly: true, pet: true, v: new THREE.Vector3(d.vx || 0, 0, d.vz || 0),
          life: 1.3, slowR: d.slowR || 0, color: col, th: col, pierce: 0, hit: new Set(),
        });
        skFx('uFlash', m.position, { R: 0.6, th: col, dur: 0.2 });
        break;
      }
      case 'bossWarn': {
        AU.sfx('bossWarn');
        const delay = Math.max(0.05, (d.dur || 1.0) - 0.3);
        const e = d.eid ? net.enemyMap.get(d.eid) : null;
        if (e) { e.warnActive = true; e.warnRem = delay; }
        else later(delay, () => { if (state === 'play' && isAlivePlayer(player)) bossParryFlash(player); });
        break;
      }
      case 'perfectDodge': {
        const pl = d.who === 1 ? player : net.peerPlayer;
        if (!pl) break;
        const from = Number.isFinite(d.sx) && Number.isFinite(d.sz) ? new THREE.Vector3(d.sx, 0, d.sz) : null;
        perfectDodgeFx(pl, from);
        floatText('完美閃避！', pl.pos, 'dodge-perfect');
        if (isLocal(pl)) {
          AU.sfx('perfectDodge');
          stats.perfectDodge = (stats.perfectDodge || 0) + 1;
          if (BETA && !demoBak && sv) recordPassAndToast('pdodge', 1);
        }
        break;
      }
      case 'perfectBlock': {
        { const pl = d.who === 1 ? player : net.peerPlayer; if (pl) perfectBlockFx(pl); }
        if (d.who === 1) {
          AU.sfx('perfect');
          stats.perfect = (stats.perfect || 0) + 1;
          if (BETA && !demoBak && sv) recordPassAndToast('pblock', 1);
        }
        break;
      }
      case 'resonance': {
        coopMatch.resonance = (coopMatch.resonance || 0) + 1;
        stats.resonance = (stats.resonance || 0) + 1;
        triggerStarResonance();
        break;
      }
      case 'crit':
        shake = Math.max(shake, 0.15);
        stopFrame(0.04);
        AU.sfx('crit');
        break;
    }
  } finally {
    net.inRemoteFx = false;
  }
}

function handleNetDisconnect(reason, opts = {}) {
  if (!net.active || net.ended) return;
  const role = net.role;
  const peer = net.peerPlayer;
  const wasStarted = net.battleStarted;
  const bothDown = alivePlayers().length === 0;
  const localOnline = (typeof navigator === 'undefined' || navigator.onLine !== false) && !document.hidden && net.hiddenAt === 0;
  const hostLeft = Boolean(opts && opts.hostLeft), hostLost = Boolean(opts && opts.peerLost);   // peerLost：自己還在線，但收不到對方的訊息
  net.discMsg = reason || '對方斷線了';
  if (role === 'host' && !isHelper) {
    stopNetSync();
    coopMode = false;
    stageScale.hp /= COOP.mobHp;
    const atkMul = coopAtk();   // 變回單人：合作加的傷害也要拿掉
    stageScale.atk /= atkMul;
    for (const e of enemies) {
      if (!e.alive) continue;
      e.atk = Math.max(1, Math.round(e.atk / atkMul));
      const mul = e.boss ? COOP.hp : COOP.mobHp;
      e.maxHp = Math.max(1, Math.round(e.maxHp / mul));
      e.hp = Math.max(1, Math.min(e.maxHp, Math.round(e.hp / mul)));
    }
    if (peer) removePeer(peer);
    if (coopMod) coopMod.leave().catch(() => {});
    banner('隊友斷線了，繼續單人戰鬥！', 2.8, true);
    if (!wasStarted && waveIdx < 0 && state === 'play') {
      later(0.8, () => { if (state === 'play' && waveIdx < 0) startWave(ctFirstWave()); });
    }
  } else {   // 房客、或自己是來幫忙的房主：回營地，並退還今天的次數
    const fair = !wasStarted || ((role === 'host' || hostLeft || hostLost) && localOnline && !bothDown);
    const refundBossTry = fair && bossMain && !coopTry;
    if (fair && isHelper && !coopTry && sv && sv.helpDay === sv.day) { sv.helpDay = ''; if (!TEST) P.save(sv); }
    net.ended = true;
    stopNetSync();
    coopMode = false;
    if (refundBossTry && sv) {
      sv.bossTry = '';
      if (!TEST) P.save(sv);
    }
    if (coopMod) coopMod.leave().catch(() => {});
    state = 'ending';
    resetInput();
    AU.stopMusic();
    const banMsg = role === 'host' ? (reason || '隊友斷線了') : hostLeft ? '房主斷線了' : (reason || '連線已中斷');
    const toastMsg = refundBossTry
      ? `${banMsg}，本次不算 Boss 挑戰`
      : (hostLeft ? '房主斷線了' : `${banMsg}，已離開合作戰鬥`);
    banner(banMsg, 2.0, true);
    net.campTimer = setTimeout(() => {
      net.campTimer = null;
      if (demoBak) { endDemo(); toast(toastMsg, 3000); return; }
      openCamp().then(() => toast(toastMsg, 3000));
    }, 900);
  }
}

function checkNetHeartbeat() {
  if (!net.active || net.ended || state !== 'play' || !coopMod) return;
  const modLast = coopMod.getLastRecvAt();
  if (modLast > net.lastRecvAt) net.lastRecvAt = modLast;
  const now = Date.now();
  if (net.battleStarted && now - net.lastRecvAt > 6000) {
    handleNetDisconnect('連線逾時', { hostLeft: false, peerLost: true });
    return;
  }
  if (net.hiddenAt > 0 && now - net.hiddenAt > 6000) {
    handleNetDisconnect('切換背景超過 6 秒', { hostLeft: false });
  }
}

function handleCoopMessage(type, data) {
  net.lastRecvAt = Date.now();
  if (type === 'start') {
    if (coopStarting || net.active) return;
    const role = coopMod ? coopMod.getState().role : null;
    if (role !== 'guest') return;
    if (data?.hostProfile && !coopTry) coopPeer = data.hostProfile;
    const el = checkCoopStartEligible(coopPeer, 'guest');
    if (!el.ok) {
      toast(el.msg);
      coopMod?.send('startReject', { msg: el.msg }, { reliable: true });
      return;
    }
    coopStarting = true;
    coopStartAbortMsg = '';
    $('coop-modal').classList.add('hidden');
    const startMode = data?.mode === 'help' ? 'help' : (data?.mode === 'normal' ? 'normal' : (el.mode || 'normal'));
    const st = coopTry ? coopTry.stage : Number(data?.stage) || el.stage || sv.stage;
    const startHelper = data?.helper !== undefined ? data.helper : el.helper;
    const peerProf = coopTry ? coopPeer : data?.hostProfile || coopPeer;
    if (coopTry) $('parent').classList.add('hidden');
    startStage({ coop: true, role: 'guest', stage: st, peer: peerProf, coopModeType: startMode, coopHelper: startHelper, ...ctStartOpts() })
      .then((ok) => { if (!ok) coopStartFailed(); })
      .catch(coopStartFailed);
    return;
  }
  if (type === 'startReject') {
    const msg = data?.msg ? `隊友無法開始：${data.msg}` : '隊友目前無法開始合作';
    coopPeerRejected = true; setTimeout(() => { coopPeerRejected = false; }, 3000);
    if (coopStarting && !net.active) {
      coopStartAbortMsg = msg;
    } else if (net.active && !net.battleStarted) {
      toast(msg, 3000);
      handleNetDisconnect(msg, { hostLeft: false });
    } else if (!net.active) {
      toast(msg, 3000);
    }
    return;
  }
  if (type === 'ready') {
    if (isNetHost()) {
      hostStartCoopBattle();
    } else {
      coopPreReady = true;
    }
    return;
  }
  if (type === 'go') {
    if (isNetGuest()) {
      net.battleStarted = true;
      clearTimeout(net.readyTimer); net.readyTimer = null;
      if (data && typeof data.timeLeft === 'number') timeLeft = data.timeLeft;
      net.lastRecvAt = Date.now();
    }
    return;
  }
  if (!net.active) return;

  if (type === 'pstate' && isNetHost()) {
    if (data && Number.isFinite(data.x) && Number.isFinite(data.z)) {
      net.peerTarget = data;
    }
    return;
  }
  if (type === 'act') {
    applyRemoteAction(net.peerPlayer, data);
    return;
  }
  if (type === 'snap' && isNetGuest()) {
    if (!net.battleStarted) {
      net.battleStarted = true;
      clearTimeout(net.readyTimer); net.readyTimer = null;
    }
    applyGuestSnapshotImmediate(data);
    return;
  }
  if (type === 'espawn' && isNetGuest()) {
    spawnRemoteEnemy(data);
    return;
  }
  if (type === 'ekill' && isNetGuest()) {
    const e = net.enemyMap.get(data?.id);
    if (e) {
      if (data.boss || e.boss || e.elite) lastLootPos = new THREE.Vector3(data.x || e.pos.x, 0, data.z || e.pos.z);
      killRemoteEnemy(e);
      if (BETA && !demoBak && sv && state === 'play') recordPassAndToast('kill', 1);
    }
    return;
  }
  if (type === 'tele' && isNetGuest() && data) {
    net.inRemoteFx = true;
    try {
      const opts = {};
      if (data.arc !== undefined) opts.arc = data.arc;
      if (data.angle !== undefined) opts.angle = data.angle;
      if (data.rect) opts.rect = data.rect;
      if (data.rIn) opts.rIn = data.rIn;
      if (data.col) opts.color = data.col;
      if (data.safe) opts.safe = true;
      if (data.op !== undefined) opts.op = data.op;
      if (data.fop !== undefined) opts.fillOp = data.fop;
      telegraph(new THREE.Vector3(data.x || 0, 0, data.z || 0), data.r || 2, data.dur || 0.8, opts);
    } finally {
      net.inRemoteFx = false;
    }
    return;
  }
  if (type === 'eproj' && isNetGuest()) {
    spawnRemoteEnemyProj(data);
    return;
  }
  if (type === 'banner' && isNetGuest() && data && data.text) {
    banner(data.text, data.t || 1.8, true);
    return;
  }
  if (type === 'haz' && isNetGuest() && data) {
    net.inRemoteFx = true;
    try {
      addHazard(data.x || 0, data.z || 0, data.r || 2, data.life || 3, data.kind || 'mud', null);
    } finally {
      net.inRemoteFx = false;
    }
    return;
  }
  if (type === 'fx' && isNetGuest()) {
    playRemoteFx(data);
    return;
  }
  if (type === 'flower' && isNetGuest() && data) {
    const item = spawnFlower({ x: data.x || 0, z: data.z || 0 }, data.id || 0);
    if (data.id) net.flowerMap.set(data.id, item);
    return;
  }
  if (type === 'flowerPick' && isNetGuest() && data) {
    const item = net.flowerMap.get(data.id);
    if (item) {
      net.flowerMap.delete(data.id);
      const idx = pickups.indexOf(item);
      if (idx >= 0) pickups.splice(idx, 1);
      burst(item.g.position, '#ffc2dc', 14, 4);
      scene.remove(item.g);
    }
    return;
  }
  if (type === 'end' && isNetGuest()) {
    if (net.ended) return;
    net.ended = true;
    if (data?.cards) coopMatch.cards = data.cards;
    if (typeof data?.resonance === 'number') {
      coopMatch.resonance = Math.max(coopMatch.resonance || 0, data.resonance);
      stats.resonance = Math.max(stats.resonance || 0, data.resonance);
    }
    stopNetSync();
    const win = Boolean(data?.win);
    if (win && data?.loot) enterLootPhase();
    else endGame(win, data?.timeout || false);
  }
}

async function loadCoopMod() {
  if (coopMod) return coopMod;
  if (!coopModPromise) {
    coopModPromise = import('./coop.js?v=20270101f').then((m) => {
      coopMod = m;
      if (!coopMsgWired) {
        coopMsgWired = true;
        m.onMessage(handleCoopMessage);
      }
      return m;
    }).catch((err) => {
      coopModPromise = null;
      throw new Error('無法載入合作連線模組，請檢查網路後再試');
    });
  }
  return coopModPromise;
}

function myCoopStatus() {
  if (!sv) {
    return { stage: 1, cleared: 0, mainOk: false, mainWhy: '', bossOk: false, helpDone: false, battleLeft: 0 };
  }
  if (!TEST) P.rollDay(sv);
  const stage = Number(sv.stage) || 1;
  const cleared = Number(sv.cleared) || 0;
  const bl = TEST ? P.DAY.battle : P.battleLeft(sv);
  const todayStr = sv.day || P.today();
  const helpDone = !TEST && sv.helpDay === todayStr;
  let ms = TEST ? { ok: cleared < P.STAGES, why: cleared < P.STAGES ? '' : 'done' } : P.mainStatus(sv);
  if (COOP_FORCE && !ms.ok && ms.why === 'cap') {
    if (P.isBossStage(stage)) {
      if (sv.bossTry === sv.day) ms = { ok: false, why: 'bossTried' };
      else if (bl < P.DAY.bossNeed) ms = { ok: false, why: 'bossTime' };
      else if (bl <= 0) ms = { ok: false, why: 'time' };
      else ms = { ok: true, why: '' };
    } else if (bl <= 0) {
      ms = { ok: false, why: 'time' };
    } else {
      ms = { ok: true, why: '' };
    }
  }
  const mainOk = Boolean(ms.ok);
  const bossOk = mainOk && P.isBossStage(stage);
  const studyDone = !studyMainLocked();
  return { stage, cleared, mainOk, mainWhy: ms.why || '', bossOk, helpDone, battleLeft: bl, studyDone };
}

function myCoopWhyText(st) {
  if (!sv) return '尚未建立角色';
  if (st.mainWhy && MAIN_WHY[st.mainWhy]) return MAIN_WHY[st.mainWhy];
  if (!P.isBossStage(st.stage)) return `第 ${st.stage} 關不是 Boss 關，只有 Boss 關才能一起打`;
  return '現在不能打主線';
}

function checkCoopStartEligible(peer = coopPeer, role = null) {
  if (!sv) return { ok: false, mode: null, stage: 0, helper: null, msg: '尚未建立角色' };
  if (coopTry) {
    if (peer && !(peer.trial && (coopTry.role === 'host' || ctCfg(peer.trial)))) return { ok: false, mode: null, stage: 0, helper: null, msg: '對方要從「家長專區 → 遊戲 → 雙人合作試打」進來' };
    return { ok: true, mode: 'normal', stage: coopTry.stage, helper: null, msg: '' };
  }
  if (peer && peer.trial) return { ok: false, mode: null, stage: 0, helper: null, msg: '這是家長試打的房間，請從「家長專區 → 遊戲 → 雙人合作試打」加入' };
  const me = myCoopStatus();
  if (!me.studyDone) return { ok: false, mode: null, stage: 0, helper: null, msg: '請先完成今天的學習，才能一起打 Boss' };
  if (peer && peer.studyDone === false) return { ok: false, mode: null, stage: 0, helper: null, msg: '隊友還沒完成今天的學習' };
  const myRole = role === 'host' || role === 'guest' ? role : (coopMod ? coopMod.getState().role : null);
  if (!peer) {
    if (me.bossOk) return { ok: true, mode: 'normal', stage: me.stage, helper: null, msg: '' };
    if (me.cleared >= 8 && !me.helpDone && !sv.dateWarn) return { ok: true, mode: 'help', stage: 0, helper: myRole || 'host', msg: '' };
    if (me.cleared >= 8 && me.helpDone) return { ok: false, mode: null, stage: 0, helper: null, msg: '你今天已經幫過忙了，明天再來幫忙' };
    return { ok: false, mode: null, stage: 0, helper: null, msg: myCoopWhyText(me) };
  }

  const r = myRole === 'guest' ? 'guest' : 'host';
  const hostP = r === 'host' ? me : peer;
  const guestP = r === 'host' ? peer : me;
  const hSt = Number(hostP.stage) || 1;
  const gSt = Number(guestP.stage) || 1;
  const hClr = Number(hostP.cleared) || 0;
  const gClr = Number(guestP.cleared) || 0;
  const hNeed = Boolean(hostP.bossOk);
  const gNeed = Boolean(guestP.bossOk);

  // a) 雙方同一個 Boss 關且都可打 → 一般合作
  if (hSt === gSt && hNeed && gNeed) {
    return { ok: true, mode: 'normal', stage: hSt, helper: null, msg: '' };
  }
  // b) 幫手模式：一方是需要幫忙的人（bossOk），另一方 cleared >= 該 Boss 關且今天還沒幫過
  if (hNeed && gClr >= hSt && !guestP.helpDone) {
    return { ok: true, mode: 'help', stage: hSt, helper: 'guest', msg: '' };
  }
  if (gNeed && hClr >= gSt && !hostP.helpDone) {
    return { ok: true, mode: 'help', stage: gSt, helper: 'host', msg: '' };
  }

  // c) 其他情況 → 清楚說明原因
  const meSt = me.stage;
  const peerSt = Number(peer.stage) || 1;
  const meClr = me.cleared;
  const peerClr = Number(peer.cleared) || 0;
  const meNeed = me.bossOk;
  const peerNeed = Boolean(peer.bossOk);
  const meBoss = P.isBossStage(meSt);
  const peerBoss = P.isBossStage(peerSt);

  if (peerNeed && meClr >= peerSt && me.helpDone) {
    return { ok: false, mode: null, stage: 0, helper: null, msg: '你今天已經幫過忙了，明天再來幫忙' };
  }
  if (meNeed && peerClr >= meSt && peer.helpDone) {
    return { ok: false, mode: null, stage: 0, helper: null, msg: '隊友今天已經幫過忙了' };
  }
  if (meSt === peerSt && meBoss) {
    if (!meNeed) return { ok: false, mode: null, stage: 0, helper: null, msg: myCoopWhyText(me) };
    return { ok: false, mode: null, stage: 0, helper: null, msg: '隊友今日無法挑戰 Boss' };
  }
  if (meNeed && peerClr < meSt) {
    return { ok: false, mode: null, stage: 0, helper: null, msg: `隊友還沒打到第 ${meSt} 關` };
  }
  if (peerNeed && meClr < peerSt) {
    return { ok: false, mode: null, stage: 0, helper: null, msg: `你還沒打到第 ${peerSt} 關` };
  }
  if (meBoss && !meNeed) {
    return { ok: false, mode: null, stage: 0, helper: null, msg: myCoopWhyText(me) };
  }
  if (peerBoss && !peerNeed) {
    return { ok: false, mode: null, stage: 0, helper: null, msg: '隊友今日無法挑戰 Boss' };
  }
  return { ok: false, mode: null, stage: 0, helper: null, msg: '只有 Boss 關才能合作打' };
}

function coopProfile() {
  // 試打房間：不帶真實進度，沒更新的舊版也不會誤開一般合作
  if (coopTry) return { ...P.coopProfileStats(sv), stage: coopTry.stage, cleared: 0, mainOk: false, bossOk: false, helpDone: true, battleLeft: 0, canStart: true, studyDone: true, trial: { job: coopTry.job, stage: coopTry.stage, star: coopTry.star, direct: coopTry.direct } };
  const st = myCoopStatus();
  return {
    ...P.coopProfileStats(sv),
    stage: st.stage,
    cleared: st.cleared,
    mainOk: st.mainOk,
    bossOk: st.bossOk,
    helpDone: st.helpDone,
    battleLeft: st.battleLeft,
    canStart: st.bossOk || (st.cleared >= 8 && !st.helpDone),
    studyDone: st.studyDone,
  };
}

function formatPeerLine(peer) {
  const clsName = escHtml(peer?.clsName || (peer?.cls === 'mage' ? '法師' : '劍士'));
  const lv = Number(peer?.lv) || 1;
  const advRaw = peer?.advName || peer?.adv || '';
  const adv = advRaw ? escHtml(advRaw) : '';
  const advPart = adv && adv !== clsName ? `（${adv}）` : '';
  const st = Number(peer?.stage) || 1;
  const tTxt = peer?.titleText || P.titleNameById(peer?.title) || '';
  const tPart = tTxt ? `<span class="title-badge">✦ ${escHtml(tTxt)}</span> ` : '';
  const nm = P.cleanName(peer?.name), pd = P.PETS[peer?.activePet], pn = P.cleanName(peer?.petName), pet = pd && pn ? `<small class="coop-pet">${pd.icon} 寵物：${escHtml(pn)}</small>` : '';
  return `${tPart}${nm ? `<b class="coop-nm">${escHtml(nm)}</b>` : ''}${clsName} Lv.${lv}${advPart} 第 ${st} 關${pet}`;
}

function renderCoopModal() {
  const body = $('coop-body');
  if (!body) return;
  if (coopView === 'menu') {
    const helpNote = sv && sv.cleared >= 8
      ? `<div class="coop-sub">本週幫忙獎勵剩 <b>${P.helpRewardsLeft(sv)}</b> 次（每週上限 ${P.HELP_WEEKLY_LIMIT} 次）</div>`
      : '';
    body.innerHTML = `
      <button type="button" class="coop-myname" data-coop="name">${sv?.name ? `我的名字：<b>${escHtml(sv.name)}</b>` : '<b>先取個名字吧</b>'}<i>✏️ ${sv?.name ? '改名' : '取名字'}</i></button>
      <div class="coop-sub">跟另一台 iPad 用 4 碼房號連線，隊友會看到你的名字</div>
      ${helpNote}
      <button type="button" class="btn" data-coop="host">🏠 開房間</button>
      <button type="button" class="btn coop-btn-alt" data-coop="join">🔢 輸入房號</button>
      <button type="button" class="btn ghost" data-coop="close">✖ 取消</button>
    `;
  } else if (coopView === 'loading') {
    body.innerHTML = `
      <div class="coop-wait">${escHtml(coopStatusMsg || '連線中…')}</div>
      <button type="button" class="btn ghost" data-coop="close">✖ 取消</button>
    `;
  } else if (coopView === 'waiting') {
    body.innerHTML = `
      <div class="coop-code" id="coop-room-code">${escHtml(coopRoomCode)}</div>
      <div class="coop-sub">${coopTry ? `要打：<b>${ctBossName(coopTry)}</b><br>另一台 iPad 到「家長專區 → 遊戲 → 雙人合作試打」，選好職業後輸入這個房號` : '請另一台 iPad 輸入這個房號'}</div>
      <div class="coop-wait">等待隊友加入…</div>
      <button type="button" class="btn ghost" data-coop="leave">✖ 離開</button>
    `;
  } else if (coopView === 'keypad') {
    const slots = [0, 1, 2, 3].map((i) => {
      const ch = coopInput[i] || '';
      return `<div class="coop-slot${ch ? ' filled' : ''}">${ch}</div>`;
    }).join('');
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clr', '0', 'bs'].map((k) => {
      if (k === 'clr') return `<button type="button" class="coop-key fn" data-key="clr">清除</button>`;
      if (k === 'bs') return `<button type="button" class="coop-key fn" data-key="bs">⌫ 退格</button>`;
      return `<button type="button" class="coop-key" data-key="${k}">${k}</button>`;
    }).join('');
    body.innerHTML = `
      <div class="coop-slots" id="coop-slots">${slots}</div>
      ${coopErr ? `<div class="coop-err">${escHtml(coopErr)}</div>` : ''}
      <div class="coop-pad">${keys}</div>
      <button type="button" class="btn" data-coop="submit" ${coopInput.length !== 4 || coopBusy ? 'disabled' : ''}>${coopBusy ? '加入中…' : '加入'}</button>
      <div class="coop-btn-row">
        <button type="button" class="btn ghost" data-coop="menu" ${coopBusy ? 'disabled' : ''}>← 返回</button>
        <button type="button" class="btn ghost" data-coop="close">✖ 取消</button>
      </div>
    `;
  } else if (coopView === 'connected') {
    const role = coopMod ? coopMod.getState().role : null;
    const mode = coopMod ? coopMod.transport() : coopTransportMode;
    const el = checkCoopStartEligible(coopPeer, role);
    const peerClsName = escHtml(P.cleanName(coopPeer?.name) || coopPeer?.clsName || (coopPeer?.cls === 'mage' ? '法師' : '劍士'));
    let helpBannerHtml = '';
    if (el.ok && el.mode === 'help') {
      const remHelp = P.helpRewardsLeft(sv);
      helpBannerHtml = el.helper === role
        ? `<div class="coop-help-banner">🤝 幫手模式：一起幫 ${peerClsName} 打第 ${el.stage} 關 Boss<br><small>本週幫忙獎勵剩 ${remHelp} 次${remHelp <= 0 ? '（本次無經驗金幣，仍可熱心幫忙）' : ''}</small></div>`
        : `<div class="coop-help-banner">🤝 幫手模式：${peerClsName} 來幫你打第 ${el.stage} 關 Boss</div>`;
    }
    let actionHtml = '';
    if (!el.ok) {
      actionHtml = `<div class="coop-warn">⚠️ ${escHtml(el.msg)}</div>`;
    } else if (role === 'host') {
      actionHtml = `<button type="button" class="btn coop-start-btn" data-coop="start" ${coopStarting ? 'disabled' : ''}>⚔️ 開始一起打！</button>`;
    } else {
      actionHtml = `<div class="coop-wait">等待房主開始…</div>`;
    }
    body.innerHTML = `
      <div class="coop-ok">✅ 已連線！</div>
      <div class="coop-sub">房號 <b>${escHtml(coopRoomCode)}</b>${coopTry && el.ok ? `<br>要打：<b>${ctBossName(coopTry)}</b>${coopTry.direct ? '（直接打 Boss）' : ''}<br>這台：<b>Lv.${sv.level} ${P.advName(sv)}</b>` : ''}</div>
      <div class="coop-peer">
        <div class="coop-peer-info">${formatPeerLine(coopPeer)}</div>
        <div class="coop-ping" id="coop-ping">${transportLabel(mode)}・${coopPingMs !== null ? `延遲 ${coopPingMs} ms` : '延遲測試中…'}</div>
      </div>
      ${helpBannerHtml}
      ${actionHtml}
      <button type="button" class="btn ghost" data-coop="leave">✖ 離開</button>
    `;
  } else if (coopView === 'disconnected') {
    body.innerHTML = `
      <div class="coop-err">${escHtml(coopErr || '對方斷線了')}</div>
      <button type="button" class="btn" data-coop="close">關閉</button>
    `;
  } else if (coopView === 'error') {
    body.innerHTML = `
      <div class="coop-err">${escHtml(coopErr || '連線失敗，請稍後再試')}</div>
      <div class="coop-btn-row">
        <button type="button" class="btn" data-coop="menu">返回</button>
        <button type="button" class="btn ghost" data-coop="close">關閉</button>
      </div>
    `;
  }
}

function coopCallbacks() {
  return {
    onPeer(peer) {
      coopPeer = peer;
      if (coopTry && peer.trial) {
        const c = coopTry.role === 'guest' ? ctCfg(peer.trial) : coopTry;
        if (c) { if (coopTry.role === 'guest') { Object.assign(coopTry, c); ctSetSave(); } coopPeer = ctPeer(peer, coopTry); }
      }
      coopPingMs = null;
      coopTransportMode = coopMod ? coopMod.transport() : 'relay';
      coopView = 'connected';
      renderCoopModal();
    },
    onPing(ms) {
      coopPingMs = ms;
      if (net.active) {
        net.rttSamples.push(ms);
        if (net.rttSamples.length > 60) net.rttSamples.shift();
        updateCoopHud();
      }
      updateLobbyPingUI();
    },
    onTransport(mode) {
      coopTransportMode = mode;
      updateLobbyPingUI();
      updateCoopHud();
    },
    onChannelClose() {
      if (net.active && coopMod && !coopMod.getState().peerAlive) {
        handleNetDisconnect('連線通道已關閉', { hostLeft: false });
      } else {
        updateLobbyPingUI();
        updateCoopHud();
      }
    },
    onDisconnect(msg, kind) {
      if (net.active && !net.ended) {
        handleNetDisconnect(msg || '對方斷線了', { hostLeft: kind === 'host_left' });
        return;
      }
      if (net.ended) return; // 結算後隊友離開不干擾畫面
      const wasStarting = coopStarting;
      coopPeer = null;
      coopPingMs = null;
      coopStarting = false;
      if (wasStarting) coopStartAbortMsg = msg || '對方斷線了';
      coopErr = msg || '對方斷線了';
      coopView = 'disconnected';
      renderCoopModal();
    },
    onError(msg) {
      if (net.active) return;
      coopErr = msg || '連線發生錯誤';
      coopView = 'error';
      renderCoopModal();
    },
  };
}

function openCoopModal() {
  if (!sv) return;
  coopView = 'menu';
  coopRoomCode = '';
  coopInput = '';
  coopPeer = null;
  coopPingMs = null;
  coopTransportMode = 'relay';
  coopErr = '';
  coopBusy = false;
  coopStarting = false;
  coopStartAbortMsg = '';
  if (!net.active) net.ended = false;
  $('coop-title').textContent = coopTry ? '👫 雙人合作試打' : '👫 合作打 Boss';
  renderCoopModal();
  $('coop-modal').classList.remove('hidden');
}

async function closeCoopModal() {
  const wasTry = Boolean(coopTry);
  $('coop-modal').classList.add('hidden');
  coopBusy = false;
  coopStarting = false;
  coopStartAbortMsg = '';
  coopPeer = null;
  coopPingMs = null;
  coopRoomCode = '';
  coopInput = '';
  if (wasTry) { endDemo(); return; }   // 還原孩子的存檔、離開房間、回家長專區
  if (coopMod) {
    try { await coopMod.leave(); } catch (_) {}
  }
}

async function startCoopHost() {
  if (!sv) return;
  coopView = 'loading';
  coopStatusMsg = '建立房間中…';
  coopErr = '';
  renderCoopModal();
  try {
    const mod = await loadCoopMod();
    const res = await mod.createRoom(coopProfile(), coopCallbacks());
    if (!res || $('coop-modal').classList.contains('hidden')) return;
    coopRoomCode = res.code;
    if (coopView === 'loading') {
      coopView = 'waiting';
      renderCoopModal();
    }
  } catch (err) {
    if ($('coop-modal').classList.contains('hidden')) return;
    coopErr = err?.message || '建立房間失敗，請稍後再試';
    coopView = 'error';
    renderCoopModal();
  }
}

async function submitCoopJoin() {
  if (!sv || coopBusy || coopInput.length !== 4) return;
  coopBusy = true;
  coopErr = '';
  renderCoopModal();
  try {
    const mod = await loadCoopMod();
    const code = coopInput;
    coopRoomCode = code;
    const res = await mod.joinRoom(code, coopProfile(), coopCallbacks());
    coopBusy = false;
    if (!res || $('coop-modal').classList.contains('hidden')) return;
    coopRoomCode = res.code;
    if (coopView !== 'connected') {
      if (!coopTry) coopPeer = res.peer;
      coopView = 'connected';
      renderCoopModal();
    }
  } catch (err) {
    coopBusy = false;
    coopRoomCode = '';
    if ($('coop-modal').classList.contains('hidden')) return;
    coopErr = err?.message || '加入房間失敗，請稍後再試';
    coopView = 'keypad';
    renderCoopModal();
  }
}

async function hostClickStartCoop() {
  if (!sv || !coopMod || !coopPeer || coopStarting) return;
  const el = checkCoopStartEligible(coopPeer, 'host');
  if (!el.ok) { toast(el.msg); return; }
  const cs = coopMod.getState();
  if (!cs.code || !cs.peerAlive) { toast('隊友已離線'); return; }
  coopStarting = true;
  coopPreReady = false;
  coopStartAbortMsg = '';
  coopMod.lockTransport();
  const myProf = coopProfile();
  const peerProf = coopPeer;
  const st = el.stage;
  coopMod.send('start', { mode: el.mode, stage: st, helper: el.helper, hostProfile: myProf }, { reliable: true });
  $('coop-modal').classList.add('hidden');
  if (coopTry) $('parent').classList.add('hidden');
  try {
    const started = await startStage({ coop: true, role: 'host', stage: st, peer: peerProf, coopModeType: el.mode, coopHelper: el.helper, ...ctStartOpts() });
    if (!started) coopStartFailed();
  } catch (_) {
    coopStartFailed();
  }
}
// 自己這台開不了戰（例如模型下載失敗）：馬上告訴對方，不要讓對方乾等 20 秒
function coopStartFailed() {
  coopStarting = false;
  if (!coopPeerRejected) try { coopMod.send('startReject', { msg: '載入失敗' }, { reliable: true }); } catch (_) {}
  setTimeout(() => coopMod && coopMod.leave().catch(() => {}), 400);
  if (coopTry) endDemo();
}

$('b-coop').addEventListener('click', openCoopModal);
$('coop-modal').addEventListener('click', (ev) => {
  const keyBtn = ev.target.closest('button[data-key]');
  if (keyBtn && coopView === 'keypad' && !coopBusy) {
    const k = keyBtn.dataset.key;
    coopErr = '';
    if (k === 'bs') coopInput = coopInput.slice(0, -1);
    else if (k === 'clr') coopInput = '';
    else if (coopInput.length < 4) coopInput += k;
    renderCoopModal();
    return;
  }
  const actBtn = ev.target.closest('button[data-coop]');
  if (!actBtn || actBtn.disabled) return;
  const act = actBtn.dataset.coop;
  if (act === 'name') askHeroName();
  else if (act === 'host') startCoopHost();
  else if (act === 'join') { coopInput = ''; coopErr = ''; coopBusy = false; coopView = 'keypad'; renderCoopModal(); }
  else if (act === 'submit') submitCoopJoin();
  else if (act === 'start') hostClickStartCoop();
  else if (act === 'menu' && coopTry) closeCoopModal();
  else if (act === 'menu') {
    if (coopMod) coopMod.leave().catch(() => {});
    coopErr = ''; coopBusy = false; coopView = 'menu'; renderCoopModal();
  }
  else if (act === 'leave' || act === 'close') closeCoopModal();
});
addEventListener('pagehide', () => { if (coopMod) coopMod.leave().catch(() => {}); });


// ================= BETA：星光通行證、營地家園與外觀特效（僅 BETA 開啟時運作） =================
function recordPassAndToast(evType, amount = 1) {
  if (!BETA || !sv) return null;
  const res = P.recordPassQuest(sv, evType, amount);
  if (res.completed.length) {
    if (!TEST) P.save(sv);
    const q = res.completed[0];
    if (state === 'camp') {
      toast(res.tierUp ? `🌟 任務完成「${q.name}」！通行證升至第 ${res.newTier} 階！` : `🌟 完成通行證任務「${q.name}」＋${q.pts}點`);
      renderCamp2();
    }
  }
  return res;
}

// 寵物 3D 造型配件（通行證外觀，零戰力）
function attachPetAccessory(petObjInst, accId) {
  if (!BETA || !petObjInst || !petObjInst.body || !accId || !P.PET_ACCESSORIES[accId]) return;
  const old = petObjInst.body.getObjectByName('passPetAcc');
  if (old) petObjInst.body.remove(old);
  const g = new THREE.Group();
  g.name = 'passPetAcc';
  const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });
  const topY = petObjInst.p3d ? (petObjInst.fly ? 0.36 : 0.72) : (petObjInst.fly ? 0.38 : 0.66);
  if (accId === 'ribbon') {
    const mat = lam('#ff84be');
    [-1, 1].forEach(sd => {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 4), mat);
      wing.rotation.z = sd * Math.PI / 2; wing.position.set(sd * 0.11, topY, 0.04); g.add(wing);
    });
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), lam('#ffe078'));
    knot.position.set(0, topY, 0.05); g.add(knot);
  } else if (accId === 'crown') {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.14, 6), lam('#ffd95a', { emissive: '#b87610', emissiveIntensity: 0.35 }));
    c.position.set(0, topY + 0.04, 0); g.add(c);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), lam('#ff6498', { emissive: '#ff4278', emissiveIntensity: 0.5 }));
    gem.position.set(0, topY + 0.08, 0.13); g.add(gem);
  } else if (accId === 'star_hat') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 12), lam('#6e4cd6'));
    brim.position.set(0, topY, 0); g.add(brim);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.32, 8), lam('#8460ec'));
    cone.position.set(0, topY + 0.17, 0); cone.rotation.z = 0.12; g.add(cone);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), lam('#ffe478', { emissive: '#e6a020', emissiveIntensity: 0.5 }));
    star.position.set(0.04, topY + 0.34, 0); g.add(star);
  } else if (accId === 'halo') {
    const ringM = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.028, 8, 20), new THREE.MeshBasicMaterial({ color: '#fff098' }));
    ringM.rotation.x = Math.PI / 2; ringM.position.set(0, topY + 0.16, 0); g.add(ringM);
  } else if (accId === 'scarf') {
    const neckY = petObjInst.fly ? -0.14 : 0.28;
    const sc = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.055, 7, 16), lam('#6ecbff'));
    sc.rotation.x = Math.PI / 2; sc.position.set(0, neckY, 0); g.add(sc);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.04), lam('#9be0ff'));
    tail.position.set(0.16, neckY - 0.1, -0.14); tail.rotation.z = 0.35; g.add(tail);
  }
  petObjInst.body.add(g);
}

// 勝利動作慶祝粒子特效（通行證外觀，零戰力）
function playWinPoseFx(pl, poseId) {
  if (!BETA || !pl || !poseId || !P.WIN_POSES[poseId]) return;
  const p = pl.pos.clone();
  if (poseId === 'confetti') {
    burst(new THREE.Vector3(p.x, 1.8, p.z), '#ff9ac2', 18, 6, 1.2);
    burst(new THREE.Vector3(p.x, 1.8, p.z), '#ffe066', 16, 5.5, 1.2);
    burst(new THREE.Vector3(p.x, 1.8, p.z), '#7ce4ff', 14, 5, 1.1);
  } else if (poseId === 'starburst') {
    ring(p, '#ffe066', 4.2, 0.7);
    burst(new THREE.Vector3(p.x, 1.4, p.z), '#fff2a0', 26, 7.5, 1.4);
  } else if (poseId === 'fireworks') {
    [-1.4, 1.4].forEach((dx, i) => {
      later(i * 0.22, () => {
        burst(new THREE.Vector3(p.x + dx, 2.5, p.z), i ? '#7ce4ff' : '#ff8ec4', 24, 7, 1.3);
        ring(new THREE.Vector3(p.x + dx, 0.1, p.z), i ? '#7ce4ff' : '#ff8ec4', 2.6, 0.55);
      });
    });
  } else if (poseId === 'aurora_ring') {
    ring(p, '#c480ff', 4.6, 0.85);
    ring(p, '#6ef0e8', 3.4, 0.7);
    burst(new THREE.Vector3(p.x, 1.6, p.z), '#d8a6ff', 28, 6.5, 1.5);
  }
}

function openPassModal(tab = 'track') {
  if (!BETA || !sv || state !== 'camp') return;
  closeShopDetail(true); clearDyePreview(true);
  camp2PanelOpen = false; camp2ShopOpen = false; campHomeEdit = false; campBossShelfOpen = false;
  if (world && world.isHome) world.setSelectedSlot(null);
  camp2PassTab = tab === 'wardrobe' ? 'wardrobe' : 'track';
  camp2PassOpen = true;
  renderCamp2();
}
function closePassModal() {
  if (!camp2PassOpen) return;
  camp2PassOpen = false;
  renderCamp2();
}

function renderPassModal() {
  if (!BETA || !sv) return;
  const ps = P.getPassState(sv);
  const pct = ps.tier >= ps.maxTier ? 100 : Math.min(100, Math.round((ps.inTierXp / ps.needXp) * 100));
  const headEl = $('c2-pass-head');
  if (headEl) {
    headEl.innerHTML = `
      <div class="c2-pass-hl">
        <span class="c2-pass-title">✦ 星光通行證</span>
        <span class="c2-pass-tier-pill">第 ${ps.tier} / ${ps.maxTier} 階</span>
        <div class="c2-pass-tabs">
          <button data-ptab="track" class="${camp2PassTab === 'track' ? 'on' : ''}">🎖️ 任務與獎勵</button>
          <button data-ptab="wardrobe" class="${camp2PassTab === 'wardrobe' ? 'on' : ''}">🎨 外觀穿戴</button>
        </div>
      </div>
      <div class="c2-pass-hr">
        <button class="c2-pass-claimall" data-pact="claimAll" ${ps.unclaimed > 0 ? '' : 'disabled'}>✨ 一鍵領取${ps.unclaimed > 0 ? ` (${ps.unclaimed})` : ''}</button>
        <button class="c2-x bigx" data-pact="close" title="關閉">✕</button>
      </div>`;
  }

  const bodyEl = $('c2-pass-body');
  if (!bodyEl) return;

  if (camp2PassTab === 'wardrobe') {
    const p = P.ensurePass(sv);
    const curTitle = sv.title || '';
    const curFrame = p.eq.frame || '';
    const curAura = sv.auraStyle || '';
    const curPetAcc = p.eq.petAcc || '';
    const curWinPose = p.eq.winPose || '';
    const curSkillFx = p.eq.skillFx || '';
    const curHair = sv.hairColor || P.defaultHairColor(sv.cls);
    const curWing = sv.wingColor || 'ice';

    let wh = `<div class="c2-pass-sec-hd"><span>🎨 通行證外觀穿戴（零戰力加成・純外觀收藏）</span><small>領取通行證獎勵後可隨時免費切換</small></div>`;
    // 頭像框
    wh += `<div class="c2-wardrobe-sec"><div class="c2-wardrobe-hd">🖼️ 頭像框</div><div class="c2-wardrobe-list">
      <button class="c2-w-pill ${!curFrame ? 'on' : ''}" data-weq="frame" data-wid="">預設金框</button>`;
    for (const f of P.AVATAR_FRAME_LIST) {
      const ok = P.isPassCosmeticUnlocked(sv, 'frame', f.id);
      wh += `<button class="c2-w-pill ${curFrame === f.id ? 'on' : ''}" data-weq="frame" data-wid="${f.id}" ${ok ? '' : 'disabled'}>${f.icon} ${escHtml(f.name)}${ok ? '' : ' 🔒'}</button>`;
    }
    wh += `</div></div>`;

    // 稱號
    wh += `<div class="c2-wardrobe-sec"><div class="c2-wardrobe-hd">🏷️ 通行證稱號</div><div class="c2-wardrobe-list">
      <button class="c2-w-pill ${!curTitle ? 'on' : ''}" data-weq="title" data-wid="">不顯示</button>`;
    for (const t of Object.values(P.PASS_TITLES)) {
      const ok = P.isPassCosmeticUnlocked(sv, 'title', t.id);
      wh += `<button class="c2-w-pill ${curTitle === t.id ? 'on' : ''}" data-weq="title" data-wid="${t.id}" ${ok ? '' : 'disabled'}>${t.icon} ${escHtml(t.name)}${ok ? '' : ' 🔒'}</button>`;
    }
    wh += `</div></div>`;

    // 光環樣式
    const passAuras = Object.values(P.AURA_STYLES).filter(a => a.passOnly);
    wh += `<div class="c2-wardrobe-sec"><div class="c2-wardrobe-hd">✨ 光環樣式</div><div class="c2-wardrobe-list">
      <button class="c2-w-pill ${!curAura ? 'on' : ''}" data-weq="aura" data-wid="">預設光效</button>`;
    for (const a of passAuras) {
      const ok = P.isAuraUnlocked(sv, a.id);
      wh += `<button class="c2-w-pill ${curAura === a.id ? 'on' : ''}" data-weq="aura" data-wid="${a.id}" ${ok ? '' : 'disabled'}><i class="c2-w-sw" style="background:${a.swatch}"></i>${escHtml(a.name)}${ok ? '' : ' 🔒'}</button>`;
    }
    wh += `</div></div>`;

    // 髮色與翅膀色
    const passHairs = Object.values(P.HAIR_COLORS).filter(c => c.passOnly);
    wh += `<div class="c2-wardrobe-sec"><div class="c2-wardrobe-hd">💇 限定髮色</div><div class="c2-wardrobe-list">`;
    for (const c of passHairs) {
      const ok = P.isPassCosmeticUnlocked(sv, 'hairColor', c.id);
      wh += `<button class="c2-w-pill ${curHair === c.id ? 'on' : ''}" data-weq="hairColor" data-wid="${c.id}" ${ok ? '' : 'disabled'}><i class="c2-w-sw" style="background:${c.swatch}"></i>${escHtml(c.name)}${ok ? '' : ' 🔒'}</button>`;
    }
    wh += `</div></div>`;

    const passWings = Object.values(P.WING_COLORS).filter(c => c.passOnly);
    wh += `<div class="c2-wardrobe-sec"><div class="c2-wardrobe-hd">🪽 限定翅膀色（冰晶之翼適用）</div><div class="c2-wardrobe-list">`;
    for (const c of passWings) {
      const ok = P.isPassCosmeticUnlocked(sv, 'wingColor', c.id);
      wh += `<button class="c2-w-pill ${curWing === c.id ? 'on' : ''}" data-weq="wingColor" data-wid="${c.id}" ${ok ? '' : 'disabled'}><i class="c2-w-sw" style="background:${c.swatch}"></i>${escHtml(c.name)}${ok ? '' : ' 🔒'}</button>`;
    }
    wh += `</div></div>`;

    // 寵物配件
    wh += `<div class="c2-wardrobe-sec"><div class="c2-wardrobe-hd">🐾 寵物造型配件</div><div class="c2-wardrobe-list">
      <button class="c2-w-pill ${!curPetAcc ? 'on' : ''}" data-weq="petAcc" data-wid="">不戴配件</button>`;
    for (const a of P.PET_ACCESSORY_LIST) {
      const ok = P.isPassCosmeticUnlocked(sv, 'petAcc', a.id);
      wh += `<button class="c2-w-pill ${curPetAcc === a.id ? 'on' : ''}" data-weq="petAcc" data-wid="${a.id}" ${ok ? '' : 'disabled'}>${a.icon} ${escHtml(a.name)}${ok ? '' : ' 🔒'}</button>`;
    }
    wh += `</div></div>`;

    // 勝利動作 & 技能特效色
    wh += `<div class="c2-wardrobe-sec"><div class="c2-wardrobe-hd">🎉 勝利動作特效</div><div class="c2-wardrobe-list">
      <button class="c2-w-pill ${!curWinPose ? 'on' : ''}" data-weq="winPose" data-wid="">預設歡呼</button>`;
    for (const w of P.WIN_POSE_LIST) {
      const ok = P.isPassCosmeticUnlocked(sv, 'winPose', w.id);
      wh += `<button class="c2-w-pill ${curWinPose === w.id ? 'on' : ''}" data-weq="winPose" data-wid="${w.id}" ${ok ? '' : 'disabled'}>${w.icon} ${escHtml(w.name)}${ok ? '' : ' 🔒'}</button>`;
    }
    wh += `</div></div>`;

    wh += `<div class="c2-wardrobe-sec"><div class="c2-wardrobe-hd">⚡ 技能特效顏色</div><div class="c2-wardrobe-list">
      <button class="c2-w-pill ${!curSkillFx ? 'on' : ''}" data-weq="skillFx" data-wid="">預設顏色</button>`;
    for (const s of P.SKILL_FX_COLOR_LIST) {
      const ok = P.isPassCosmeticUnlocked(sv, 'skillFx', s.id);
      wh += `<button class="c2-w-pill ${curSkillFx === s.id ? 'on' : ''}" data-weq="skillFx" data-wid="${s.id}" ${ok ? '' : 'disabled'}><i class="c2-w-sw" style="background:${s.color}"></i>${escHtml(s.name)}${ok ? '' : ' 🔒'}</button>`;
    }
    wh += `</div></div>`;

    bodyEl.innerHTML = wh;
    return;
  }

  let h = `<div class="c2-pass-prog">
    <div class="c2-pass-prog-info">
      <b>🌟 目前第 ${ps.tier} 階（免費通行證）</b>
      <small>${ps.tier >= ps.maxTier ? '已達成學期滿階 50 階！' : `本階星光點數 ${ps.inTierXp} / ${ps.needXp}（累計 ${ps.xp} 點）`}</small>
    </div>
    <div class="c2-pass-bar-wrap"><div class="c2-pass-bar"><i style="width:${pct}%"></i></div></div>
  </div>`;

  // 今日 3 任務
  h += `<div class="c2-pass-sec-hd"><span>📋 今日 3 個小任務</span><small>每日自動更新・完成今日學習點數最多・合作模式也能累計</small></div><div class="c2-pq-grid">`;
  for (const q of ps.quests) {
    const qPct = Math.min(100, Math.round((q.cur / Math.max(1, q.target)) * 100));
    h += `<div class="c2-pq-card ${q.studyBonus ? 'study' : ''} ${q.done ? 'done' : ''}">
      <div class="c2-pq-top">
        <div class="c2-pq-ic">${q.icon}</div>
        <div class="c2-pq-name"><b>${escHtml(q.name)}</b><small>${escHtml(q.desc)}</small></div>
        <span class="c2-pq-pts">+${q.pts}點</span>
      </div>
      <div class="c2-pq-foot">
        <div class="c2-pq-trk"><i style="width:${qPct}%"></i></div>
        <span class="c2-pq-st">${q.done ? '✅ 已完成' : `${q.cur}/${q.target}`}</span>
      </div>
    </div>`;
  }
  h += `</div>`;

  // 50 階橫向捲動獎勵軌道
  h += `<div class="c2-pass-sec-hd"><span>🎁 50 階外觀收藏獎勵</span><small>全免費無抽獎・神秘寶箱公開內容保證必得・左右滑動查看</small></div><div class="c2-pt-track">`;
  for (const t of P.PASS_TIERS) {
    const claimed = ps.claimed.includes(t.tier);
    const unlocked = ps.tier >= t.tier;
    const cls = `${t.kind === 'chest' ? 'chest ' : ''}${claimed ? 'claimed' : unlocked ? 'ready' : 'locked'}`;
    const btnHtml = claimed
      ? `<button class="c2-pt-btn done" disabled>✅ 已領取</button>`
      : unlocked
        ? `<button class="c2-pt-btn claim" data-pclaim="${t.tier}">領取獎勵</button>`
        : `<button class="c2-pt-btn lock" disabled>第 ${t.tier} 階</button>`;
    h += `<div class="c2-pt-card ${cls}" data-ptier="${t.tier}">
      <span class="c2-pt-num">Lv.${t.tier}</span>
      <div class="c2-pt-ic">${t.icon}</div>
      <div class="c2-pt-nm">${escHtml(t.name)}</div>
      ${t.desc ? `<div class="c2-pt-desc">${escHtml(t.desc)}</div>` : ''}
      ${btnHtml}
    </div>`;
  }
  h += `</div>`;
  bodyEl.innerHTML = h;
}

// ---- 家園佈置模式與 Boss 小雕像架 ----
let homeDecor = false;   // 佈置模式：開了才顯示槌子和樣式列
function setHomeDecor(on) {
  homeDecor = on; campHomeSlot = on ? 'tent' : null;
  if (world && world.isHome) world.setSelectedSlot(campHomeSlot);
  renderHomeEditUI();
}
function openHomeEdit(initialSlot = '') {
  homeDecor = Boolean(initialSlot);
  if (!BETA || !sv || state !== 'camp') return;
  closeShopDetail(true); clearDyePreview(true);
  camp2PanelOpen = false; camp2ShopOpen = false; camp2PassOpen = false; campBossShelfOpen = false;
  campHomeEdit = true;
  campHomeSlot = homeDecor && P.HOME_SLOT_MAP[initialSlot] ? initialSlot : null;
  setWorld(sv.stage, P.isBossStage(sv.stage));
  if (world && world.isHome) world.setSelectedSlot(campHomeSlot);
  renderCamp2();
  renderDaily();
}
function closeHomeEdit() {
  if (!campHomeEdit) return;
  campHomeEdit = false; homeDecor = false;
  campHomeSlot = null;
  campBossShelfOpen = false;
  if (world && world.isHome) world.setSelectedSlot(null);
  renderCamp2();
}
function selectHomeSlot(slotId) {
  if (!BETA || !sv || !campHomeEdit || !P.HOME_SLOT_MAP[slotId]) return;
  campHomeSlot = slotId;
  if (world && world.isHome) world.setSelectedSlot(slotId);
  renderHomeEditUI();
}

function renderHomeEditUI() {
  if (!BETA || !sv || !campHomeEdit) return;
  const h = P.ensureHome(sv);
  const tb = $('c2-home-time-btn');
  if (tb) {
    tb.textContent = h.timeMode === 'day' ? '☀️ 白天' : h.timeMode === 'auto' ? '🌗 自動日夜' : '🌙 夜晚';
  }
  $('c2-home-ui').classList.toggle('decor', homeDecor);
  const db = $('c2-home-decor-btn'); if (db) { db.innerHTML = homeDecor ? '收起佈置' : `${ICO.hammer} 佈置`; db.classList.toggle('on', homeDecor); }
  const cl = TEST ? P.DAY.camp : P.campLeft(sv);
  const ht = $('c2-home-timer');
  if (ht) { ht.textContent = `營地時間 ${mmss(cl)}`; ht.classList.toggle('warn', cl < 60); }

  // 建立或更新 10 個浮動槌子圓圈圖示
  const pinsEl = $('c2-home-pins');
  if (pinsEl && !pinsEl.dataset.ready) {
    pinsEl.innerHTML = P.HOME_SLOTS.map(s =>
      `<button class="c2-hpin" data-hslot="${s.id}" title="${escHtml(s.name)}"><span class="c2-hpin-lb">${escHtml(s.name)}</span>${ICO.hammer}</button>`
    ).join('');
    pinsEl.dataset.ready = '1';
  }
  if (pinsEl) {
    pinsEl.querySelectorAll('.c2-hpin').forEach(btn => {
      btn.classList.toggle('sel', btn.dataset.hslot === campHomeSlot);
    });
  }
  updateHomePins();
  renderHomeTray();
}

function updateHomePins() {
  if (!BETA || !campHomeEdit || !world || !world.isHome) return;
  const pinsEl = $('c2-home-pins');
  if (!pinsEl) return;
  pinsEl.querySelectorAll('.c2-hpin').forEach(btn => {
    const sid = btn.dataset.hslot;
    const pos = world.getSlotAnchorPos(sid);
    const [sx, sy, vis] = toScreen(pos);
    if (!vis) { btn.style.display = 'none'; return; }
    btn.style.display = 'flex';
    btn.style.left = Math.max(36, Math.min(innerWidth - 36, sx)) + 'px';
    btn.style.top = Math.max(92, Math.min(innerHeight - 190, sy)) + 'px';
  });
}

function renderHomeTray() {
  const tray = $('c2-home-tray');
  if (!tray || !BETA || !sv) return;
  const slot = campHomeSlot ? P.HOME_SLOT_MAP[campHomeSlot] : null;
  if (!slot) { tray.classList.add('hidden'); return; }
  const h = P.ensureHome(sv);
  const cur = h.placed[slot.id] || slot.defaultStyle;
  const locked = !TEST && P.campLeft(sv) <= 0;

  let html = `<div class="c2-htray-hd">
    <span>${slot.icon} ${escHtml(slot.name)} <small>點選樣式切換或購買</small></span>
    <span class="c2-htray-r">${slot.id === 'statue' ? `<button class="mini" data-hact="openShelf">🏛️ 管理 Boss 雕像架</button>` : ''}<small class="c2-htray-star">✨ ${fmtNum(sv.starCoins || 0)}</small></span>
  </div>`;
  if (locked) {
    html += `<div class="c2-htray-lock-msg">⏰ 今天的營地 5 分鐘時間用完了，明天再來佈置或購買家園裝飾！</div>`;
  }
  html += `<div class="c2-htray-cards">`;
  for (const st of slot.styles) {
    const owned = P.isHomeStyleUnlocked(sv, slot.id, st.id);
    const on = owned && cur === st.id;
    const sub = on ? '✅ 使用中' : owned ? '點一下換上' : P.homeStyleLockText(st);
    html += `<button class="c2-hcard ${on ? 'on' : ''} ${owned ? '' : 'locked'}" data-hstyle="${st.id}" title="${escHtml(st.desc)}">
      <div class="c2-hcard-ic" style="--hc:${st.color || '#c8b4f0'}">${st.icon || slot.icon}${owned ? '' : '<span class="c2-hcard-lk">🔒</span>'}</div>
      <div class="c2-hcard-nm">${escHtml(st.name)}</div>
      <div class="c2-hcard-sub">${escHtml(sub)}</div>
    </button>`;
  }
  html += `</div>`;
  tray.innerHTML = html;
  tray.classList.remove('hidden');
}

// 關卡地圖：每章 24 關畫成一條路，只看進度、不能跳關
let mapCh = 1;
function openStageMap() {
  if (!sv || state !== 'camp') return;
  mapCh = P.chapterOf(sv.stage); renderStageMap(); $('c2-map-modal').classList.remove('hidden');
}
// 每章一張插畫地圖（assets/map/ch1～5.webp，3:2），24 關由左下走到右上角的章末 Boss；座標是圖上的百分比
const MAP_PTS0 = (() => {
  const L = []; const row = (n, y, x0, x1, amp) => { for (let i = 0; i < n; i++) L.push([x0 + (x1 - x0) * i / (n - 1), y + (i % 2 ? amp : -amp)]); };
  row(8, 78, 29, 77, 2.4); row(8, 59, 83, 18, 2.4); row(7, 40, 22, 70, 2.4); L.push([81, 27]); return L;
})();
const mapUrl = (ch) => `assets/map/ch${ch}.webp?v=${SW_APP_VER}`;
// 出發前的全螢幕地圖：依螢幕大小把 24 關攤開，避開上面的標題和下面的按鈕
function fullPts() {
  const W = innerWidth || 1, H = innerHeight || 1, tall = H > W, low = H <= 500, top = tall ? 190 : low ? 88 : Math.max(130, H * .2), bot = H - (low ? 92 : tall ? 170 : 165), x0 = tall ? 11 : 13, x1 = tall ? 87 : 88;
  return MAP_PTS0.map(([x, y]) => [x0 + (x - 18) / 65 * (x1 - x0), (top + (y - 27) / 53.4 * (bot - top)) / H * 100]);
}
function stageMapHtml(ch, walk = false, MAP_PTS = MAP_PTS0) {
  const base = (ch - 1) * P.CH_LEN, line = (n) => MAP_PTS.slice(0, n).map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
  const doneN = clamp(sv.cleared - base, 0, P.CH_LEN), ci = sv.stage - base - 1, here = ci >= 0 && ci < P.CH_LEN && sv.stage > sv.cleared, from = MAP_PTS[walk && ci > 0 ? ci - 1 : ci];
  return `<div class="cm-stage ch${ch}" style="background-image:url('${mapUrl(ch)}')"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${line(P.CH_LEN)}" class="bg"/>${doneN > 0 ? `<path d="${line(Math.min(P.CH_LEN, doneN + (here && !walk ? 1 : 0)))}" class="fg"/>` : ''}</svg>` + MAP_PTS.map(([x, y], i) => {
    const st = base + i + 1, boss = P.isBossStage(st), done = st <= sv.cleared, cur = here && i === ci, rec = sv.stageBest && sv.stageBest[String(st)];
    return `<div class="mp ${boss ? 'boss' : ''} ${done ? 'done' : ''} ${cur ? 'now' : ''} ${i === P.CH_LEN - 1 ? 'last' : ''}" style="left:${x}%;top:${y}%"><i>${boss ? ICO.crown : st}</i><small>${boss ? `${st} ${escHtml(bossTitle(st).replace(/・日.*$/, ""))}` : rec ? rec.grade : ''}</small></div>`;
  }).join('') + (here ? `<div class="mp cur ${ci === P.CH_LEN - 1 ? 'side' : ''}" style="left:${from[0]}%;top:${from[1]}%" data-to="${MAP_PTS[ci].join(',')}"><i>${c2HeroAvatarSvg(sv.cls, sv.hairColor || P.defaultHairColor(sv.cls))}</i><small>第 ${sv.stage} 關</small></div>` : '') + '</div>';
}
function renderStageMap() {
  const next = [...Array(P.STAGES - sv.cleared).keys()].map(i => sv.cleared + 1 + i).find(x => P.isBossStage(x));
  $('c2-map-tabs').innerHTML = P.CHAPTER_NAMES.map((n, i) => `<button data-mapch="${i + 1}" class="${mapCh === i + 1 ? 'on' : ''}">${i + 1}<span>${n}</span></button>`).join('');
  $('c2-map-info').innerHTML = `已通關 <b>${sv.cleared}</b> / ${P.STAGES} 關${next ? `　下一個 Boss：<b>第 ${next} 關 ${escHtml(bossTitle(next))}</b>` : ''}`;
  $('c2-map-path').innerHTML = stageMapHtml(mapCh);
}
// 按「出發」先看章節地圖：哪一章、今天打第幾關，主角走到那一格再進去
let goMapT = 0;
function closeGoMap() { clearTimeout(goMapT); $('go-map')?.classList.add('hidden'); }
function openGoMap() {
  const ch = P.chapterOf(sv.stage), boss = P.isBossStage(sv.stage), rel = sv.stage - (ch - 1) * P.CH_LEN;
  let el = $('go-map');
  if (!el) {
    el = document.createElement('div'); el.id = 'go-map'; document.body.appendChild(el);
    el.addEventListener('change', (ev) => { if (ev.target.id === 'gm-ch' && peekKind === 'map') { clearTimeout(goMapT); sv.stage = +ev.target.value; sv.cleared = sv.stage - 1; openGoMap(); } });
    addEventListener('resize', () => { if (!el.classList.contains('hidden')) { clearTimeout(goMapT); openGoMap(); } });
    el.addEventListener('click', (ev) => { const b = ev.target.closest('button[data-gm]'); if (!b) return; if (peekKind === 'map') {   // 家長試玩：換章、看下一關、或直接試打這一關
      const m = b.dataset.gm, to = +b.dataset.st;
      if (m === 'peek') { clearTimeout(goMapT); sv.stage = clamp(to, 1, P.STAGES); sv.cleared = sv.stage - 1; openGoMap(); return; }
      const st = sv.stage; endPeek(); if (m === 'go') startDemo(st, demoJobNow()); return;
    }
    closeGoMap(); if (b.dataset.gm === 'go' && state === 'camp') startStage(); });
  }
  const peek = peekKind ? `<div class="gm-peek"><button data-gm="peek" data-st="${sv.stage - 1}" ${sv.stage <= 1 ? 'disabled' : ''} aria-label="上一關">◀</button><select id="gm-ch" aria-label="換章節">${P.CHAPTER_NAMES.map((n, i) => `<option value="${i * P.CH_LEN + 1}" ${i + 1 === ch ? 'selected' : ''}>第 ${i + 1} 章</option>`).join('')}</select><button data-gm="peek" data-st="${sv.stage + 1}" ${sv.stage >= P.STAGES ? 'disabled' : ''} aria-label="下一關">▶</button></div>` : '<i></i>';
  el.innerHTML = `${stageMapHtml(ch, true, fullPts())}
    <div class="gm-hd"><button class="btn ghost" data-gm="back">${peekKind ? '← 回家長專區' : '← 回營地'}</button><div><b>第 ${ch} 章　${P.CHAPTER_NAMES[ch - 1]}</b><span>${rel === 1 ? '🎉 新章節開始！　' : ''}${boss ? `👑 第 ${sv.stage} 關　${escHtml(bossTitle(sv.stage))}` : `今天挑戰第 ${sv.stage} 關`}（本章 ${rel} / ${P.CH_LEN}）</span></div>${peek}</div>
    <div class="gm-ft"><button class="btn" data-gm="go">${boss ? '⚔️ 挑戰 Boss！' : '⚔️ 進入第 ' + sv.stage + ' 關！'}</button></div>`;
  el.classList.toggle('peek', !!peekKind); el.classList.remove('hidden');
  goMapT = setTimeout(() => { const c = el.querySelector('.mp.cur'); if (c) { const [x, y] = c.dataset.to.split(','); c.style.left = x + '%'; c.style.top = y + '%'; } }, 500);
}
$('cstage').addEventListener('click', () => { if (CAMP2) openStageMap(); });
$('c2-map-modal').addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-mapch]');
  if (t) { mapCh = +t.dataset.mapch; renderStageMap(); return; }
  if (ev.target === $('c2-map-modal') || ev.target.closest('.c2-x')) $('c2-map-modal').classList.add('hidden');
});
function openBossShelf() {
  if (!BETA || !sv) return;
  campBossShelfOpen = true;
  renderCamp2();
}
function closeBossShelf() {
  if (!campBossShelfOpen) return;
  campBossShelfOpen = false;
  renderCamp2();
}
function renderBossShelfModal() {
  if (!BETA || !sv) return;
  const head = $('c2-shelf-head');
  const body = $('c2-shelf-body');
  if (!head || !body) return;
  const shown = P.getHomeStatueDisplay(sv);
  const unlockedCnt = P.HOME_BOSS_STATUES.filter(b => P.isBossStatueUnlocked(sv, b.id)).length;
  head.innerHTML = `
    <div class="c2-pass-hl">
      <span class="c2-pass-title">🏛️ Boss 小雕像展示架</span>
      <span class="c2-pass-tier-pill">已收集 ${unlockedCnt} / ${P.HOME_BOSS_STATUES.length}・前台展示 ${shown.length}/3</span>
    </div>
    <button class="c2-x bigx" data-shelf="close" title="關閉">✕</button>`;

  let rowsHtml = '';
  const perRow = 4;
  const rowCount = Math.ceil(P.HOME_BOSS_STATUES.length / perRow);
  for (let r = 0; r < rowCount; r++) {
    const slice = P.HOME_BOSS_STATUES.slice(r * perRow, (r + 1) * perRow);
    rowsHtml += `<div class="c2-shelf-row">`;
    for (const b of slice) {
      const ok = P.isBossStatueUnlocked(sv, b.id);
      const isShown = ok && shown.includes(b.id);
      rowsHtml += `<button class="c2-boss-ped ${ok ? '' : 'locked'} ${isShown ? 'shown' : ''}" data-bsid="${b.id}">
        <div class="c2-boss-fig" style="--bc:${b.color}">${ok ? b.icon : '?'}</div>
        <span class="c2-boss-plate">${ok ? escHtml(b.name) : `第 ${b.stage} 關 Boss`}</span>
        <span class="c2-boss-sub">${isShown ? '✨ 營地展示中' : ok ? '點一下放上前台' : '未打倒'}</span>
      </button>`;
    }
    rowsHtml += `</div>`;
  }
  body.innerHTML = rowsHtml;
}

// ---- BETA 專屬按鈕事件監聽 ----
$('c2-pass-btn')?.addEventListener('click', () => { if (BETA) openPassModal('track'); });
$('c2-home-btn')?.addEventListener('click', () => { if (BETA) openHomeEdit(); });
$('c2-walk-btn')?.addEventListener('click', () => { if (BETA) HW.enter(); });

$('c2-pass-modal')?.addEventListener('click', (ev) => {
  if (!BETA || !sv) return;
  if (ev.target === $('c2-pass-modal') || ev.target.closest('[data-pact="close"]')) { closePassModal(); return; }
  const tb = ev.target.closest('[data-ptab]');
  if (tb) { camp2PassTab = tb.dataset.ptab; renderPassModal(); return; }
  if (ev.target.closest('[data-pact="claimAll"]')) {
    const got = P.claimAllPassTiers(sv);
    if (got.length) {
      if (!TEST) P.save(sv);
      if (world && world.isHome) setWorld(sv.stage, P.isBossStage(sv.stage));
      toast(`🎁 已一鍵領取 ${got.length} 階獎勵！`);
      renderCamp2();
    }
    return;
  }
  const cb = ev.target.closest('button[data-pclaim]');
  if (cb && !cb.disabled) {
    const res = P.claimPassTier(sv, +cb.dataset.pclaim);
    if (res) {
      if (!TEST) P.save(sv);
      if (world && world.isHome) setWorld(sv.stage, P.isBossStage(sv.stage));
      toast(`🎁 領取第 ${res.tier} 階：${res.got.join('、')}`);
      renderCamp2();
    }
    return;
  }
  const wb = ev.target.closest('button[data-weq]');
  if (wb && !wb.disabled) {
    const cat = wb.dataset.weq, id = wb.dataset.wid;
    if (P.equipPassCosmetic(sv, cat, id)) {
      if (!TEST) P.save(sv);
      if (['hairColor', 'wingColor', 'aura', 'petAcc'].includes(cat)) refreshCampPlayer(true);
      if (cat === 'winPose' && id && player) playWinPoseFx(player, id);
      toast('✨ 已套用外觀！');
      renderCamp2();
    }
  }
});

$('c2-home-done')?.addEventListener('click', () => closeHomeEdit());
$('c2-home-time-btn')?.addEventListener('click', () => {
  if (!BETA || !sv) return;
  const h = P.ensureHome(sv);
  h.timeMode = h.timeMode === 'night' ? 'day' : h.timeMode === 'day' ? 'auto' : 'night';
  if (!TEST) P.save(sv);
  setWorld(sv.stage, P.isBossStage(sv.stage));
  renderHomeEditUI();
});
$('c2-home-shelf-btn')?.addEventListener('click', () => openBossShelf());
$('c2-home-decor-btn')?.addEventListener('click', () => setHomeDecor(!homeDecor));
$('c2-home-pins')?.addEventListener('click', (ev) => {
  const b = ev.target.closest('.c2-hpin[data-hslot]');
  if (b) selectHomeSlot(b.dataset.hslot);
});
$('c2-home-tray')?.addEventListener('click', (ev) => {
  if (!BETA || !sv || !campHomeSlot) return;
  if (ev.target.closest('[data-hact="openShelf"]')) { openBossShelf(); return; }
  const card = ev.target.closest('.c2-hcard[data-hstyle]');
  if (!card) return;
  if (!TEST && P.campLeft(sv) <= 0) { toast('今天的營地時間用完了，明天再來佈置！'); return; }
  const slotId = campHomeSlot, styleId = card.dataset.hstyle;
  const slot = P.HOME_SLOT_MAP[slotId];
  const st = slot && slot.styles.find(x => x.id === styleId);
  if (!st) return;
  if (P.isHomeStyleUnlocked(sv, slotId, styleId)) {
    P.equipHomeStyle(sv, slotId, styleId);
    if (!TEST) P.save(sv);
    setWorld(sv.stage, P.isBossStage(sv.stage));
    renderHomeTray();
    toast(`🏡 已更換「${st.name}」`);
    return;
  }
  if (st.source === 'star' || st.source === 'coin') {
    const useStar = st.source === 'star';
    const bal = useStar ? (sv.starCoins || 0) : (sv.coins || 0);
    const ico = useStar ? '✨' : '🪙';
    const curNm = useStar ? '星彩幣' : '金幣';
    if (bal < st.price) { toast(`${curNm}不足（需要 ${ico}${st.price}）`); return; }
    openConfirmModal({
      badge: '🏡 家園裝飾',
      icon: slot.icon,
      title: `購買「${st.name}」`,
      itemHtml: `<b>${escHtml(slot.name)}・${escHtml(st.name)}</b>`,
      msg: st.desc,
      costHtml: `<span class="cfm-cost-chip ${useStar ? 'star' : 'coin'}">花費 ${ico} <b>${fmtNum(st.price)}</b></span> <small>（購買後剩餘 ${ico} ${fmtNum(bal - st.price)}）</small>`,
      okText: '確認購買',
    }, () => {
      if (!TEST && P.campLeft(sv) <= 0) { toast('營地時間已結束'); return; }
      if (P.buyHomeStyle(sv, slotId, styleId)) {
        if (!TEST) P.save(sv);
        setWorld(sv.stage, P.isBossStage(sv.stage));
        renderCamp2();
        toast(`🎉 已購買並擺上「${st.name}」！`);
      }
    });
    return;
  }
  toast(`🔒 ${P.homeStyleLockText(st)}`);
});

$('c2-boss-shelf-modal')?.addEventListener('click', (ev) => {
  if (!BETA || !sv) return;
  if (ev.target === $('c2-boss-shelf-modal') || ev.target.closest('[data-shelf="close"]')) { closeBossShelf(); return; }
  const ped = ev.target.closest('.c2-boss-ped[data-bsid]');
  if (!ped) return;
  const bid = ped.dataset.bsid;
  if (!P.isBossStatueUnlocked(sv, bid)) {
    const info = P.HOME_BOSS_STATUES.find(b => b.id === bid);
    toast(`🔒 打倒第 ${info ? info.stage : ''} 關 Boss 後自動解鎖雕像`);
    return;
  }
  if (!TEST && P.campLeft(sv) <= 0) { toast('今天的營地時間用完了，明天再來調整！'); return; }
  P.toggleHomeBossStatue(sv, bid);
  if (!TEST) P.save(sv);
  setWorld(sv.stage, P.isBossStage(sv.stage));
  renderBossShelfModal();
});
