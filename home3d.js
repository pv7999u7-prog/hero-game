// 星光勇者 · BETA 空中浮島 3D 營地家園場景（對齊概念圖 home_overview / home_edit / home_styles_* / home_night_day）
import { buildDummy } from './training.js?v=20270101b';
import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js?v=20270101b';
import * as P from './progress.js?v=20270101b';
import { BUILD } from './monsters.js?v=20270101b';
import * as BOSS3D from './boss3d.js?v=20270101b';
import { STAR_TEX } from './world.js?v=20270101b';
import { buildHomeProp, HOME_PROPS } from './props3d.js?v=20270101b';
import { getSpriteTex, makeHomeSprite, onSpriteReady } from './sprites3d.js?v=20270101b';

// 營地家園 3D 模型快取（GLB 載入前或載入失敗一律自動退回程式生成造型，不可黑畫面）
const HOME_GLB_KEYS = [
  'island_base', 'stone_arch', 'mini_island', 'stump', 'home_tree',
  'tent_purple_star', 'tent_starry', 'tent_mushroom', 'tent_igloo',
  'tent_treehouse', 'tent_candy', 'tent_castle',
  'statue_stone_podium', 'statue_wood_shelf', 'statue_star_altar',
  'rug_tribal', 'rug_star_rug', 'rug_sakura_rug',
  'crystal_amethyst', 'crystal_aurora', 'crystal_golden',
  'rack_wood', 'rack_gold_trophy', 'rack_star_rack',
];
const HOME_GLB_KEY_SET = new Set(HOME_GLB_KEYS);
const homeGlbCache = new Map();
const homeGlbListeners = new Set();
const homeGlbLoader = new GLTFLoader();
let homeGlbNotifyScheduled = false;

function notifyHomeGlbReady() {
  if (homeGlbNotifyScheduled) return;
  homeGlbNotifyScheduled = true;
  const run = () => {
    homeGlbNotifyScheduled = false;
    for (const fn of homeGlbListeners) {
      try { fn(); } catch (_) {}
    }
  };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
  else setTimeout(run, 0);
}

function requestHomeGlb(key) {
  if (!HOME_GLB_KEY_SET.has(key) || homeGlbCache.has(key)) return;
  homeGlbCache.set(key, null);
  homeGlbLoader.loadAsync(`assets/home/${key}.glb?v=20270101b`).then(g => {
    g.scene.traverse(o => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = false;
        o.userData.sharedGeo = true;
        const conv = (m) => {
          if (!m) return m;
          const lm = new THREE.MeshLambertMaterial({
            color: m.color ? m.color.clone() : new THREE.Color('#ffffff'),
            map: m.map || null,
            emissive: m.emissiveMap ? new THREE.Color('#ffffff') : new THREE.Color('#000000'),
            emissiveMap: m.emissiveMap || null,
            emissiveIntensity: m.emissiveMap ? 1.05 : 0,
          });
          lm.userData = { sharedMat: true, sharedMap: true };
          m.dispose();
          return lm;
        };
        o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
      }
    });
    homeGlbCache.set(key, g.scene);
    notifyHomeGlbReady();
  }).catch(() => { homeGlbCache.delete(key); });
}

export function preloadHome3d(keys) {
  const list = Array.isArray(keys) && keys.length ? keys : ['island_base', 'stone_arch', 'mini_island', 'stump', 'home_tree'];
  list.forEach(requestHomeGlb);
}

function cloneHomeModel(key) {
  requestHomeGlb(key);
  const src = homeGlbCache.get(key);
  if (!src) return null;
  const c = src.clone(true);
  c.traverse(o => { if (o.isMesh) o.userData.sharedGeo = true; });
  return c;
}

function getFirstMesh(key) {
  requestHomeGlb(key);
  const src = homeGlbCache.get(key);
  if (!src) return null;
  let found = null;
  src.traverse(o => { if (!found && o.isMesh) found = o; });
  return found;
}

function makeTex(size, drawFn) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  drawFn(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function disposeObj(obj) {
  if (!obj) return;
  obj.traverse(o => {
    if (o.isMesh) {
      if (o.geometry && !o.userData.sharedGeo) o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m || m.userData?.sharedMat) continue;
        if (m.map && m.map !== STAR_TEX && !m.userData?.sharedMap) m.map.dispose();
        m.dispose();
      }
    } else if (o.isPoints || o.isSprite) {
      if (o.geometry && !o.userData?.sharedGeo) o.geometry.dispose();
      if (o.material && !o.material.userData?.sharedMat) {
        if (o.material.map && o.material.map !== STAR_TEX && !o.material.userData?.sharedMap) o.material.map.dispose();
        o.material.dispose();
      }
    }
  });
}

// 繪製空中浮島草地＋石板小徑＋中央金色符文石圓台（對齊 home_overview.jpg）
function drawIslandTop(g, S, isDay) {
  const cx = S / 2, cy = S / 2, R = S * 0.49;
  // 草地漸層
  const gr = g.createRadialGradient(cx, cy, R * 0.1, cx, cy, R);
  if (isDay) {
    gr.addColorStop(0, '#9ee07a');
    gr.addColorStop(0.55, '#78c45e');
    gr.addColorStop(0.88, '#5ea64c');
    gr.addColorStop(1, '#4c8c3e');
  } else {
    gr.addColorStop(0, '#85b868');
    gr.addColorStop(0.55, '#629858');
    gr.addColorStop(0.88, '#4a7a4c');
    gr.addColorStop(1, '#3b6242');
  }
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);

  // 柔和草叢斑紋
  let seed = 4219;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 240; i++) {
    const a = rnd() * Math.PI * 2, rr = (0.34 + rnd() * 0.58) * R;
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,210,0.08)' : 'rgba(24,52,30,0.10)';
    g.beginPath();
    g.ellipse(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 8 + rnd() * 18, 5 + rnd() * 10, rnd() * 3, 0, Math.PI * 2);
    g.fill();
  }

  // 外環暖土小徑（連結各擺放位）
  g.save();
  g.strokeStyle = isDay ? 'rgba(222,196,138,0.52)' : 'rgba(186,162,120,0.42)';
  g.lineWidth = S * 0.055;
  g.beginPath();
  g.arc(cx, cy, R * 0.52, 0, Math.PI * 2);
  g.stroke();
  g.restore();

  // 中央符文石圓台底圈（r ≈ 0.34 R）
  const pr = R * 0.34;
  // 外緣石塊環
  const blocks = 20;
  for (let i = 0; i < blocks; i++) {
    const a0 = (i / blocks) * Math.PI * 2 + 0.025;
    const a1 = ((i + 1) / blocks) * Math.PI * 2 - 0.025;
    g.beginPath();
    g.arc(cx, cy, pr * 1.06, a0, a1);
    g.arc(cx, cy, pr * 0.90, a1, a0, true);
    g.closePath();
    g.fillStyle = i % 2 ? '#c4c7cf' : '#b2b7c4';
    g.fill();
    g.strokeStyle = 'rgba(42,46,68,0.45)';
    g.lineWidth = 3;
    g.stroke();
  }

  // 圓台內部淺色石盤
  const pg = g.createRadialGradient(cx, cy, pr * 0.08, cx, cy, pr * 0.89);
  pg.addColorStop(0, '#f4ecc8');
  pg.addColorStop(0.55, '#dcd6bc');
  pg.addColorStop(1, '#b8bac2');
  g.fillStyle = pg;
  g.beginPath();
  g.arc(cx, cy, pr * 0.89, 0, Math.PI * 2);
  g.fill();

  // 八芒星石紋＋金色符文環
  g.save();
  g.translate(cx, cy);
  g.strokeStyle = '#ffd978';
  g.lineWidth = 4;
  g.beginPath(); g.arc(0, 0, pr * 0.72, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(0, 0, pr * 0.48, 0, Math.PI * 2); g.stroke();
  // 八芒星
  g.fillStyle = 'rgba(255,222,126,0.22)';
  g.strokeStyle = 'rgba(220,170,68,0.85)';
  g.lineWidth = 3;
  for (let k = 0; k < 2; k++) {
    g.save();
    g.rotate(k * Math.PI / 4);
    g.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const x = Math.cos(a) * pr * 0.84, y = Math.sin(a) * pr * 0.84;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }
  // 符文刻紋
  g.fillStyle = '#d49a38';
  g.font = `bold ${Math.round(S * 0.022)}px serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const runes = '✦✧☆◈❖✧✦☆◈❖✦✧';
  for (let i = 0; i < runes.length; i++) {
    const a = (i / runes.length) * Math.PI * 2;
    g.save();
    g.rotate(a);
    g.fillText(runes[i], 0, -pr * 0.60);
    g.restore();
  }
  g.restore();

  // 點綴小花點
  const cols = ['#fff6a8', '#ff9ec4', '#9be2ff', '#ffffff'];
  for (let i = 0; i < 65; i++) {
    const a = rnd() * Math.PI * 2, rr = (0.39 + rnd() * 0.48) * R;
    g.fillStyle = cols[i % cols.length];
    g.beginPath();
    g.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 2.5 + rnd() * 2.5, 0, Math.PI * 2);
    g.fill();
  }
}

// 帳篷／地毯／雪屋／糖果屋用程序貼圖
function makeStarFabricTex(bg1, bg2, starCol = '#ffe078') {
  return makeTex(256, (g, S) => {
    const gr = g.createLinearGradient(0, 0, 0, S);
    gr.addColorStop(0, bg1); gr.addColorStop(1, bg2);
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    // 底部金邊波浪
    g.fillStyle = starCol;
    g.fillRect(0, S - 22, S, 8);
    g.fillStyle = 'rgba(255,255,255,0.22)';
    for (let x = 0; x < S; x += 32) {
      g.beginPath(); g.arc(x + 16, S - 26, 10, 0, Math.PI, true); g.fill();
    }
    // 星星與彎月圖案
    g.fillStyle = starCol;
    for (let i = 0; i < 18; i++) {
      const x = ((i * 53 + 21) % 236) + 10;
      const y = ((i * 41 + 18) % 190) + 14;
      const r = i % 3 === 0 ? 11 : 6;
      g.beginPath();
      g.moveTo(x, y - r); g.lineTo(x + r * 0.32, y - r * 0.32); g.lineTo(x + r, y);
      g.lineTo(x + r * 0.32, y + r * 0.32); g.lineTo(x, y + r); g.lineTo(x - r * 0.32, y + r * 0.32);
      g.lineTo(x - r, y); g.lineTo(x - r * 0.32, y - r * 0.32); g.closePath(); g.fill();
    }
  });
}

function makeMushroomRoofTex() {
  return makeTex(256, (g, S) => {
    const gr = g.createLinearGradient(0, 0, 0, S);
    gr.addColorStop(0, '#ff6852'); gr.addColorStop(1, '#c8342e');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    g.fillStyle = '#fff5dc';
    const pts = [[45, 50, 26], [130, 42, 20], [210, 62, 24], [84, 130, 28], [182, 148, 25], [32, 188, 22], [138, 206, 22], [228, 200, 18]];
    for (const [x, y, r] of pts) {
      g.beginPath(); g.ellipse(x, y, r, r * 0.85, 0.2, 0, Math.PI * 2); g.fill();
    }
  });
}

function makeIglooBrickTex() {
  return makeTex(256, (g, S) => {
    g.fillStyle = '#bfe8ff'; g.fillRect(0, 0, S, S);
    g.strokeStyle = '#7bbce8'; g.lineWidth = 4;
    for (let row = 0; row < 8; row++) {
      const y = row * 32;
      g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke();
      const off = (row % 2) * 28;
      for (let x = off; x < S; x += 56) {
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke();
      }
    }
    g.fillStyle = 'rgba(255,255,255,0.28)';
    for (let i = 0; i < 20; i++) g.fillRect((i * 47) % 240, (i * 31) % 240, 22, 10);
  });
}

function makeRugTex(style) {
  return makeTex(256, (g, S) => {
    if (style === 'star_rug') {
      g.fillStyle = '#2d3b88'; g.fillRect(0, 0, S, S);
      g.strokeStyle = '#ffd966'; g.lineWidth = 10; g.strokeRect(14, 14, S - 28, S - 28);
      g.lineWidth = 4; g.strokeRect(28, 28, S - 56, S - 56);
      g.beginPath(); g.arc(S / 2, S / 2, 58, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#ffe98a';
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2, r = i % 2 === 0 ? 44 : 18;
        const x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath(); g.fill();
    } else if (style === 'sakura_rug') {
      g.fillStyle = '#ffd2e4'; g.fillRect(0, 0, S, S);
      g.strokeStyle = '#f282b2'; g.lineWidth = 12; g.strokeRect(12, 12, S - 24, S - 24);
      g.strokeStyle = '#fff5d0'; g.lineWidth = 4; g.strokeRect(26, 26, S - 52, S - 52);
      for (let i = 0; i < 14; i++) {
        const x = 44 + ((i * 59) % 168), y = 44 + ((i * 43) % 168);
        g.fillStyle = i % 2 ? '#ff8cb8' : '#fff8fc';
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          g.beginPath(); g.ellipse(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 6, 4, a, 0, Math.PI * 2); g.fill();
        }
        g.fillStyle = '#ffe078'; g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill();
      }
    } else {
      // tribal 幾何冒險織毯
      g.fillStyle = '#c86b52'; g.fillRect(0, 0, S, S);
      g.fillStyle = '#f2d08a'; g.fillRect(0, 22, S, 18); g.fillRect(0, S - 40, S, 18);
      g.fillStyle = '#4f6d9e'; g.fillRect(0, 52, S, 24); g.fillRect(0, S - 76, S, 24);
      g.fillStyle = '#ffe59c';
      g.beginPath(); g.moveTo(S / 2, 82); g.lineTo(S - 54, S / 2); g.lineTo(S / 2, S - 82); g.lineTo(54, S / 2); g.closePath(); g.fill();
      g.fillStyle = '#d45a4a';
      g.beginPath(); g.moveTo(S / 2, 102); g.lineTo(S - 84, S / 2); g.lineTo(S / 2, S - 102); g.lineTo(84, S / 2); g.closePath(); g.fill();
    }
  });
}

// 建構各個擺放位的 3D 造型（優先使用 GLB／去背立牌，載入中或失敗一律自動退回程式造型）
function buildSlotMesh(slotId, styleId, anims, bossIds = [], isDay = false) {
  const g = new THREE.Group();
  const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });
  const glow = (c, op = 0.85) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
  const spTint = (emissiveBright = false) => isDay ? '#ffffff' : (emissiveBright ? '#f0f3ff' : '#d2d7fa');

  if (HOME_PROPS.has(slotId)) {   // 營火、旗子、燈、花圃、寵物床：立體版
    try { buildHomeProp(g, slotId, styleId, anims, isDay); g.userData.spriteReady = true; return g; } catch (e) { console.warn('home prop', slotId, e); while (g.children.length) g.remove(g.children[0]); anims.length = 0; }
  }
  if (slotId === 'tent') {
    const glbTent = cloneHomeModel(`tent_${styleId}`);
    if (glbTent) {
      g.add(glbTent);
      g.userData.glbReady = true;
    } else if (styleId === 'mushroom') {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.35, 1.75, 12), lam('#f7ecd4'));
      stalk.position.y = 0.88; g.add(stalk);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(2.05, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), new THREE.MeshLambertMaterial({ map: makeMushroomRoofTex(), flatShading: true }));
      cap.position.y = 1.48; cap.scale.set(1.08, 0.82, 1.08); g.add(cap);
      const gill = new THREE.Mesh(new THREE.CircleGeometry(1.98, 14), lam('#f0d8b2'));
      gill.rotation.x = Math.PI / 2; gill.position.y = 1.50; g.add(gill);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.96, 0.16), lam('#8f5634'));
      door.position.set(0, 0.48, 1.24); g.add(door);
      const win = new THREE.Mesh(new THREE.CircleGeometry(0.24, 10), new THREE.MeshBasicMaterial({ color: '#ffe588' }));
      win.position.set(0.84, 0.92, 0.86); win.rotation.y = 0.72; g.add(win);
    } else if (styleId === 'igloo') {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1.85, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), new THREE.MeshLambertMaterial({ map: makeIglooBrickTex(), flatShading: true }));
      dome.scale.set(1, 0.95, 1); g.add(dome);
      const tun = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 1.05, 10, 1, false, 0, Math.PI), lam('#a6dcff'));
      tun.rotation.z = Math.PI / 2; tun.rotation.y = Math.PI / 2; tun.position.set(0, 0.1, 1.75); g.add(tun);
      const warm = new THREE.Mesh(new THREE.CircleGeometry(0.56, 10), new THREE.MeshBasicMaterial({ color: '#ffdf88' }));
      warm.position.set(0, 0.45, 2.08); g.add(warm);
      const snowCap = new THREE.Mesh(new THREE.SphereGeometry(1.32, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.34), lam('#f2fbff'));
      snowCap.position.y = 0.54; g.add(snowCap);
      [-1.5, 1.45].forEach((x, i) => {
        const sh = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), lam('#8ce2ff', { emissive: '#38a8ff', emissiveIntensity: 0.45 }));
        sh.position.set(x, 0.28, 1.1 - i * 0.2); sh.scale.set(0.7, 1.5, 0.7); g.add(sh);
      });
    } else if (styleId === 'treehouse') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 1.15, 2.4, 9), lam('#8a5a36'));
      trunk.position.y = 1.2; g.add(trunk);
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.65, 0.22, 10), lam('#b8804a'));
      deck.position.y = 1.45; g.add(deck);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 1.3), lam('#c9925a'));
      cabin.position.set(0, 2.15, -0.1); g.add(cabin);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ color: '#ffe588' }));
      win.position.set(0, 2.15, 0.57); g.add(win);
      // 樹冠
      const leafCol = ['#58b862', '#6ed072', '#479c52'];
      [[0, 3.25, 0, 1.6], [-1.1, 2.95, 0.4, 1.1], [1.1, 3.0, 0.2, 1.15], [0.2, 3.1, -1.0, 1.2]].forEach(([x, y, z, r], i) => {
        const f = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), lam(leafCol[i % 3]));
        f.position.set(x, y, z); g.add(f);
      });
      // 小梯子
      const lad = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.5, 0.1), lam('#9e683a'));
      lad.position.set(0.3, 0.72, 1.45); lad.rotation.x = -0.35; g.add(lad);
    } else if (styleId === 'candy') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.45, 2.0), lam('#ffd6e4'));
      base.position.y = 0.73; g.add(base);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.05, 1.55, 4), lam('#e8a866'));
      roof.position.y = 2.18; roof.rotation.y = Math.PI / 4; g.add(roof);
      const icing = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.22, 2.15), lam('#fff8fc'));
      icing.position.y = 1.46; g.add(icing);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.92, 0.12), lam('#ff7aa8'));
      door.position.set(0, 0.46, 1.02); g.add(door);
      // 兩支大棒棒糖
      [-1.45, 1.45].forEach((x, idx) => {
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 6), lam('#fff'));
        st.position.set(x, 0.5, 1.05); g.add(st);
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 12), lam(idx ? '#70d8ff' : '#ff6fa0'));
        top.rotation.x = Math.PI / 2; top.position.set(x, 1.05, 1.05); g.add(top);
      });
    } else if (styleId === 'castle') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.65, 1.95), lam('#e4ddf0'));
      body.position.y = 0.83; g.add(body);
      const gate = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.96, 0.18), lam('#8f5cd6'));
      gate.position.set(0, 0.48, 0.96); g.add(gate);
      [[-1.18, 1.15, 0.85, 0.46, 2.25], [1.18, 1.15, 0.85, 0.46, 2.25], [0, 1.5, -0.2, 0.62, 2.85]].forEach(([x, y, z, r, h]) => {
        const tw = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.06, h, 10), lam('#eee8f8'));
        tw.position.set(x, h / 2, z); g.add(tw);
        const sp = new THREE.Mesh(new THREE.ConeGeometry(r * 1.32, 1.1, 10), lam('#8c62d8'));
        sp.position.set(x, h + 0.52, z); g.add(sp);
        const fl = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, 0.04), lam('#ffe066', { emissive: '#c88010', emissiveIntensity: 0.4 }));
        fl.position.set(x + 0.22, h + 1.12, z); g.add(fl);
      });
    } else {
      // purple_star（預設紫色星光帳篷）or starry（星空帳篷）
      const isStarry = styleId === 'starry';
      const tex = makeStarFabricTex(isStarry ? '#283c8f' : '#6c49b0', isStarry ? '#162052' : '#4a2e82', '#ffe078');
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.15, 2.75, 8), new THREE.MeshLambertMaterial({ map: tex, flatShading: true }));
      cone.position.y = 1.38; g.add(cone);
      const door = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.32, 3), new THREE.MeshBasicMaterial({ color: '#ffd978' }));
      door.position.set(0, 0.66, 1.48); door.rotation.y = Math.PI; g.add(door);
      const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), lam('#ffe278', { emissive: '#ffaa20', emissiveIntensity: 0.55 }));
      finial.position.y = 2.92; g.add(finial);
      // 旁邊可愛小寶箱
      const chest = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.56, 0.56), lam('#9c6234'));
      chest.position.set(-1.68, 0.28, 1.35); chest.rotation.y = 0.35; g.add(chest);
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.14, 0.60), lam('#f4c450'));
      band.position.set(-1.68, 0.42, 1.35); band.rotation.y = 0.35; g.add(band);
      // 垂掛暖光小燈籠
      const lan = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffe488' }));
      lan.position.set(0.68, 1.15, 1.48); g.add(lan);
      anims.push((t) => { finial.rotation.y = t * 1.4; });
    }
  } else if (slotId === 'campfire') {
    const fCols = styleId === 'blue' ? ['#289cff', '#80e8ff', '#e8ffff'] : styleId === 'starlight' ? ['#a65cff', '#ff98e8', '#fff4a8'] : ['#ff5a22', '#ffad32', '#fff3a0'];
    const spCf = makeHomeSprite(`home_campfire_${styleId}`, 2.45, {
      color: spTint(true), emissiveBright: true, shadowRx: 1.25, shadowRz: 0.92,
    });
    if (spCf) {
      g.add(spCf.group);
      // 保留程式火焰動態特效疊加在營火立牌上（光暈＋搖曳內焰＋上升火星微粒）
      const halo = new THREE.Mesh(new THREE.CircleGeometry(1.45, 16), glow(fCols[1], 0.36));
      halo.rotation.x = -Math.PI / 2; halo.position.y = 0.055; g.add(halo);
      const flameGlow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: STAR_TEX, color: fCols[1], transparent: true, opacity: 0.58,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      flameGlow.scale.set(1.55, 1.85, 1);
      flameGlow.position.set(0, 1.32, 0.25);
      g.add(flameGlow);
      const embers = [];
      for (let i = 0; i < 4; i++) {
        const em = new THREE.Sprite(new THREE.SpriteMaterial({
          map: STAR_TEX, color: i % 2 ? fCols[2] : fCols[1], transparent: true, opacity: 0.8,
          blending: THREE.AdditiveBlending, depthWrite: false,
        }));
        em.scale.setScalar(0.24 + (i % 2) * 0.08);
        g.add(em);
        embers.push({ em, ph: i * 1.57, dx: (i - 1.5) * 0.22 });
      }
      anims.push((t) => {
        const pulse = 1 + Math.sin(t * 8.5) * 0.12 + Math.cos(t * 13.2) * 0.06;
        flameGlow.scale.set(1.45 * pulse, 1.78 * pulse, 1);
        flameGlow.material.opacity = 0.44 + 0.18 * Math.sin(t * 9.5);
        halo.material.opacity = 0.28 + 0.12 * Math.sin(t * 7);
        for (const e of embers) {
          const u = ((t * 0.72 + e.ph) % 1);
          e.em.position.set(e.dx + Math.sin(t * 3.5 + e.ph) * 0.16, 1.05 + u * 1.55, 0.28);
          e.em.material.opacity = Math.sin(u * Math.PI) * 0.85;
        }
      });
      g.userData.spriteReady = true;
    } else {
      // 石圈＋柴火（備用程式造型）
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 0), lam(styleId === 'blue' ? '#8ea8c2' : '#96949e'));
        st.position.set(Math.cos(a) * 0.92, 0.16, Math.sin(a) * 0.92); st.scale.set(1.1, 0.72, 1.0); g.add(st);
      }
      for (let i = 0; i < 3; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 1.15, 6), lam('#784c2e'));
        log.position.y = 0.18; log.rotation.z = Math.PI / 2 - 0.18; log.rotation.y = (i / 3) * Math.PI; g.add(log);
      }
      for (let i = 0; i < 3; i++) {
        const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.1, 7), lam('#8d5a38'));
        lg.rotation.z = Math.PI / 2; lg.position.set(-1.25, 0.14 + (i === 2 ? 0.22 : 0), -0.65 + (i === 1 ? 0.26 : i === 2 ? 0.13 : 0)); g.add(lg);
      }
      const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.56, 1.25, 7), new THREE.MeshBasicMaterial({ color: fCols[0], transparent: true, opacity: 0.9 }));
      f1.position.y = 0.68; g.add(f1);
      const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.92, 6), new THREE.MeshBasicMaterial({ color: fCols[1], transparent: true, opacity: 0.95 }));
      f2.position.y = 0.56; g.add(f2);
      const halo = new THREE.Mesh(new THREE.CircleGeometry(1.35, 16), glow(fCols[1], 0.35));
      halo.rotation.x = -Math.PI / 2; halo.position.y = 0.06; g.add(halo);
      anims.push((t) => {
        const s = 1 + Math.sin(t * 9.5) * 0.12;
        f1.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
        f2.scale.set(1, 0.92 + Math.cos(t * 13) * 0.16, 1);
        f1.rotation.y = t * 1.2;
        halo.material.opacity = 0.28 + 0.12 * Math.sin(t * 7);
      });
    }
  } else if (slotId === 'flag') {
    const isBunting = styleId === 'bunting';
    const spFl = makeHomeSprite(`home_flag_${styleId}`, isBunting ? 2.85 : 3.25, {
      color: spTint(false), shadowRx: isBunting ? 1.65 : 0.72, shadowRz: isBunting ? 0.58 : 0.48,
    });
    if (spFl) {
      g.add(spFl.group);
      if (!isBunting) {
        anims.push((t) => { spFl.sprite.material.rotation = Math.sin(t * 2.2) * 0.032; });
      }
      g.userData.spriteReady = true;
    } else if (isBunting) {
      [-2.1, 2.1].forEach(x => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.35, 7), lam('#8d5b34'));
        pole.position.set(x, 1.18, 0); g.add(pole);
      });
      const cols = ['#ff7a98', '#ffd85c', '#6ed0ff', '#8ce884', '#c58cff'];
      for (let i = 0; i < 7; i++) {
        const u = (i + 0.5) / 7;
        const x = -2.0 + u * 4.0, sag = Math.sin(u * Math.PI) * 0.42;
        const tri = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.46, 3), lam(cols[i % cols.length]));
        tri.rotation.x = Math.PI; tri.position.set(x, 2.02 - sag, 0); g.add(tri);
      }
    } else {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.85, 7), lam('#8d5b34'));
      pole.position.y = 1.42; g.add(pole);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.35, 6), lam('#c89242'));
      bar.rotation.z = Math.PI / 2; bar.position.y = 2.52; g.add(bar);
      const bCol = styleId === 'lion' ? '#d4423a' : styleId === 'moon' ? '#364d9c' : '#8a60d6';
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.42, 0.08), lam(bCol));
      cloth.position.set(0, 1.78, 0.06); g.add(cloth);
      const embCol = styleId === 'lion' ? '#ffcf54' : styleId === 'moon' ? '#fff098' : '#ffe678';
      const emb = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), lam(embCol, { emissive: '#b87610', emissiveIntensity: 0.4 }));
      emb.position.set(0, 1.85, 0.16); emb.scale.set(1, 1, 0.35); g.add(emb);
      const top = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), lam('#ffe070'));
      top.position.y = 2.95; g.add(top);
      anims.push((t) => { cloth.rotation.y = Math.sin(t * 2.6) * 0.14; });
    }
  } else if (slotId === 'light') {
    const lH = styleId === 'firefly' ? 2.05 : styleId === 'crystal' ? 2.75 : 2.95;
    const spLt = makeHomeSprite(`home_light_${styleId}`, lH, {
      color: spTint(true), emissiveBright: true, shadowRx: 0.78, shadowRz: 0.55,
    });
    if (spLt) {
      g.add(spLt.group);
      const glCol = styleId === 'crystal' ? '#82e4ff' : styleId === 'firefly' ? '#d4ff88' : '#ffdf78';
      const glY = styleId === 'firefly' ? 0.95 : styleId === 'crystal' ? 2.35 : 2.05;
      const gl = new THREE.Sprite(new THREE.SpriteMaterial({
        map: STAR_TEX, color: glCol, transparent: true, opacity: 0.62,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      gl.scale.setScalar(styleId === 'firefly' ? 1.55 : 1.75);
      gl.position.set(0, glY, 0.22);
      g.add(gl);
      anims.push((t) => {
        gl.scale.setScalar((styleId === 'firefly' ? 1.45 : 1.65) + Math.sin(t * 3.2) * 0.2);
        gl.material.opacity = 0.52 + Math.sin(t * 3.8) * 0.14;
      });
      g.userData.spriteReady = true;
    } else {
      [-1.45, 1.45].forEach(x => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.5, 7), lam('#8a5832'));
        post.position.set(x, 1.25, 0); g.add(post);
      });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.0, 6), lam('#784c2c'));
      beam.rotation.z = Math.PI / 2; beam.position.y = 2.38; g.add(beam);
      const orbs = [];
      [-0.92, 0, 0.92].forEach((x, idx) => {
        const y = 2.02 - (idx === 1 ? 0.14 : 0);
        let m;
        if (styleId === 'crystal') {
          m = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), lam('#84e2ff', { emissive: '#42b8ff', emissiveIntensity: 0.75 }));
          m.scale.set(0.85, 1.35, 0.85);
        } else if (styleId === 'firefly') {
          m = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.38, 9), new THREE.MeshBasicMaterial({ color: '#c8ff88', transparent: true, opacity: 0.88 }));
        } else {
          m = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffe688' }));
        }
        m.position.set(x, y, 0); g.add(m);
        const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: STAR_TEX, color: styleId === 'crystal' ? '#82e4ff' : styleId === 'firefly' ? '#d4ff88' : '#ffdf78', transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false }));
        gl.scale.setScalar(1.25); gl.position.set(x, y, 0); g.add(gl);
        orbs.push({ m, gl, idx, y });
      });
      anims.push((t) => {
        for (const o of orbs) {
          const dy = Math.sin(t * 2.5 + o.idx * 1.4) * 0.06;
          o.m.position.y = o.y + dy; o.gl.position.y = o.y + dy;
          o.gl.scale.setScalar(1.15 + Math.sin(t * 3.8 + o.idx) * 0.15);
        }
      });
    }
  } else if (slotId === 'garden') {
    const spGd = makeHomeSprite(`home_garden_${styleId}`, 2.08, {
      color: spTint(styleId === 'star_flower'), emissiveBright: styleId === 'star_flower',
      shadowRx: 1.58, shadowRz: 1.05,
    });
    if (spGd) {
      g.add(spGd.group);
      if (styleId === 'star_flower') {
        const spGlow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: STAR_TEX, color: '#a8eeff', transparent: true, opacity: 0.42,
          blending: THREE.AdditiveBlending, depthWrite: false,
        }));
        spGlow.scale.set(2.2, 1.4, 1); spGlow.position.set(0, 1.05, 0.2); g.add(spGlow);
        anims.push((t) => { spGlow.material.opacity = 0.32 + Math.sin(t * 2.4) * 0.14; });
      }
      g.userData.spriteReady = true;
    } else {
      const soil = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.32, 1.65), lam('#7c5438'));
      soil.position.y = 0.16; g.add(soil);
      const bCol = styleId === 'star_flower' ? '#ebe2ff' : '#a86e3c';
      for (let i = 0; i < 8; i++) {
        const x = -1.25 + (i / 7) * 2.5;
        [-0.85, 0.85].forEach(z => {
          const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.52, 6), lam(bCol));
          p.position.set(x, 0.26, z); g.add(p);
        });
      }
      const fCols = styleId === 'star_flower' ? ['#9ceeff', '#d8a6ff', '#fff4a8'] : styleId === 'mushroom_bed' ? ['#ff6e5a', '#ffa868', '#b88aff'] : ['#ff7aa8', '#ffe066', '#72ccff', '#ffffff', '#c084ff'];
      for (let i = 0; i < 12; i++) {
        const fx = -1.0 + (i % 6) * 0.40, fz = i < 6 ? -0.38 : 0.38;
        if (styleId === 'mushroom_bed') {
          const st = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.28, 6), lam('#fff4de'));
          st.position.set(fx, 0.42, fz); g.add(st);
          const cp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), lam(fCols[i % fCols.length], { emissive: fCols[i % fCols.length], emissiveIntensity: 0.25 }));
          cp.position.set(fx, 0.54, fz); g.add(cp);
        } else {
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.34, 5), lam('#4da852'));
          stem.position.set(fx, 0.44, fz); g.add(stem);
          const bud = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), lam(fCols[i % fCols.length], styleId === 'star_flower' ? { emissive: fCols[i % fCols.length], emissiveIntensity: 0.6 } : {}));
          bud.position.set(fx, 0.65, fz); g.add(bud);
        }
      }
    }
  } else if (slotId === 'petbed') {
    const spPb = makeHomeSprite(`home_petbed_${styleId}`, 1.78, {
      color: spTint(false), shadowRx: 1.28, shadowRz: 0.92,
    });
    if (spPb) {
      g.add(spPb.group);
      g.userData.spriteReady = true;
    } else if (styleId === 'cloud') {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 8), lam('#f4f2ff', { emissive: '#b8b4ff', emissiveIntensity: 0.16 }));
        p.position.set(Math.cos(a) * 0.72, 0.30, Math.sin(a) * 0.56); p.scale.set(1.1, 0.72, 1.0); g.add(p);
      }
      const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.32, 12), lam('#e8e4ff'));
      mid.position.y = 0.22; g.add(mid);
    } else if (styleId === 'star_cushion') {
      const sh = new THREE.Shape();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 === 0 ? 1.25 : 0.62;
        if (i === 0) sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); else sh.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.28, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 2 });
      const st = new THREE.Mesh(geo, lam('#ffe078'));
      st.rotation.x = Math.PI / 2; st.position.y = 0.36; g.add(st);
    } else {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.26, 8, 18), lam('#b87c44'));
      rim.rotation.x = Math.PI / 2; rim.scale.set(1.12, 0.88, 1); rim.position.y = 0.30; g.add(rim);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.92, 0.22, 14), lam('#f6e5c8'));
      pad.scale.set(1.08, 1, 0.86); pad.position.y = 0.18; g.add(pad);
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.44), lam('#7058b8'));
      pil.position.set(0.28, 0.34, -0.15); pil.rotation.y = -0.3; pil.rotation.z = 0.18; g.add(pil);
    }
  } else if (slotId === 'rack') {
    const glbRack = cloneHomeModel(`rack_${styleId}`);
    if (glbRack) {
      g.add(glbRack);
      g.userData.glbReady = true;
    } else {
      const wCol = styleId === 'star_rack' ? '#58449c' : '#8f5d38';
      [-0.95, 0.95].forEach(x => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.55, 0.2), lam(wCol));
        leg.position.set(x, 0.78, 0); g.add(leg);
      });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.16, 0.16), lam(wCol));
      bar.position.y = 1.25; g.add(bar);
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.16, 0.48), lam(wCol));
      base.position.y = 0.14; g.add(base);
      if (styleId === 'gold_trophy') {
        [-0.62, 0, 0.62].forEach((x, i) => {
          const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.12, 0.42 + (i === 1 ? 0.16 : 0), 10), lam('#ffd64a', { emissive: '#a86a08', emissiveIntensity: 0.35 }));
          cup.position.set(x, 1.54 + (i === 1 ? 0.08 : 0), 0); g.add(cup);
        });
      } else {
        const bCol = styleId === 'star_rack' ? '#92e2ff' : '#d8e4f5';
        const sw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.06), lam(bCol, styleId === 'star_rack' ? { emissive: '#4ea8ff', emissiveIntensity: 0.5 } : {}));
        sw.position.set(-0.35, 0.98, 0.12); g.add(sw);
        const gd = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.1), lam('#f4c448'));
        gd.position.set(-0.35, 1.38, 0.12); g.add(gd);
        const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.12, 6), lam(styleId === 'star_rack' ? '#b882ff' : '#8ea6c8'));
        sh.rotation.x = Math.PI / 2; sh.position.set(0.42, 0.85, 0.14); g.add(sh);
      }
    }
  } else if (slotId === 'statue') {
    const glbPed = cloneHomeModel(`statue_${styleId}`);
    if (glbPed) {
      g.add(glbPed);
      g.userData.glbReady = true;
    } else {
      const pCol = styleId === 'wood_shelf' ? '#9c683c' : styleId === 'star_altar' ? '#58449c' : '#a4aab8';
      const trimCol = styleId === 'star_altar' ? '#ffe078' : styleId === 'wood_shelf' ? '#e8ba62' : '#cfd4e0';
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.72, 1.25), lam(pCol));
      base.position.y = 0.36; g.add(base);
      const top = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.14, 1.38), lam(trimCol));
      top.position.y = 0.76; g.add(top);
    }

    const xs = [-1.1, 0, 1.1];
    for (let i = 0; i < 3; i++) {
      if (!glbPed) {
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.12, 14), lam('#d8b262'));
        disc.position.set(xs[i], 0.88, 0); g.add(disc);
      }
      const bid = bossIds[i];
      if (bid) {
        const fig = buildMiniBossStatue(bid);
        fig.position.set(xs[i], 0.94, 0);
        g.add(fig);
        anims.push((t) => { fig.rotation.y = Math.sin(t * 0.9 + i) * 0.28; });
      } else {
        // 未打倒時顯示金色發光問號底座（對齊 home_boss_statues.jpg）
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.9, 12, 1, true), glow('#ffe278', 0.24));
        beam.position.set(xs[i], 1.38, 0); g.add(beam);
        const qTex = makeTex(64, (ctx, S) => {
          ctx.fillStyle = '#fff5c0'; ctx.font = '900 48px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('?', S / 2, S / 2 + 2);
        });
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: qTex, transparent: true, depthWrite: false }));
        sp.scale.setScalar(0.68); sp.position.set(xs[i], 1.45, 0); g.add(sp);
        anims.push((t) => { sp.position.y = 1.44 + Math.sin(t * 2.4 + i) * 0.08; });
      }
    }
  } else if (slotId === 'rug') {
    const glbRug = cloneHomeModel(`rug_${styleId}`);
    const glbStump = cloneHomeModel('stump');
    if (glbRug) {
      glbRug.position.y = 0.01;
      g.add(glbRug);
    } else {
      const tex = makeRugTex(styleId);
      const geo = styleId === 'star_rug' ? new THREE.CircleGeometry(1.55, 24) : new THREE.PlaneGeometry(2.65, 1.85);
      const rug = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
      rug.rotation.x = -Math.PI / 2; rug.position.y = 0.05; g.add(rug);
    }
    if (glbStump) {
      glbStump.position.set(1.62, 0, 0.45);
      g.add(glbStump);
    } else {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.56, 9), lam('#8d5a36'));
      st.position.set(1.55, 0.28, 0.45); g.add(st);
      const stTop = new THREE.Mesh(new THREE.CircleGeometry(0.34, 9), lam('#e4c28e'));
      stTop.rotation.x = -Math.PI / 2; stTop.position.set(1.55, 0.57, 0.45); g.add(stTop);
    }
    if (glbRug && glbStump) g.userData.glbReady = true;
  } else if (slotId === 'crystal') {
    const cCol = styleId === 'aurora' ? ['#5cf0e8', '#1490a8'] : styleId === 'golden' ? ['#ffe066', '#d48218'] : ['#9c86ff', '#4664e8'];
    const glbCrystal = cloneHomeModel(`crystal_${styleId}`);
    if (glbCrystal) {
      g.add(glbCrystal);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: STAR_TEX, color: cCol[0], transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false }));
      sp.scale.setScalar(3.4); sp.position.y = 2.15; g.add(sp);
      anims.push((t) => {
        sp.scale.setScalar(3.15 + Math.sin(t * 2.5) * 0.35);
      });
      g.userData.glbReady = true;
    } else {
      // 底座石群
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55 + (i % 2) * 0.2, 0), lam('#7c829e'));
        rk.position.set(Math.cos(a) * 0.92, 0.35, Math.sin(a) * 0.82); rk.scale.set(1.2, 0.72, 1.0); g.add(rk);
      }
      const cMat = lam(cCol[0], { emissive: cCol[1], emissiveIntensity: 0.65 });
      const main = new THREE.Mesh(new THREE.OctahedronGeometry(1.05, 0), cMat);
      main.scale.set(0.85, 1.95, 0.75); main.position.y = 1.95; g.add(main);
      [[-0.85, 1.15, 0.35, 0.45, 0.25], [0.85, 1.05, 0.25, 0.42, -0.3]].forEach(([x, y, z, s, rz]) => {
        const sub = new THREE.Mesh(new THREE.OctahedronGeometry(s, 0), cMat);
        sub.scale.set(0.75, 1.7, 0.75); sub.position.set(x, y, z); sub.rotation.z = rz; g.add(sub);
      });
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: STAR_TEX, color: cCol[0], transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
      sp.scale.setScalar(3.4); sp.position.y = 2.05; g.add(sp);
      anims.push((t) => {
        main.position.y = 1.95 + Math.sin(t * 1.8) * 0.1;
        sp.scale.setScalar(3.2 + Math.sin(t * 2.6) * 0.35);
      });
    }
  }
  return g;
}

function buildMiniBossStatue(bossId) {
  const g = new THREE.Group();
  // 按需載入目前擺上雕像台的 3D Boss（不論程式造型或骨架型 Boss 如暗影騎士長／雙子護法，載好後自動切換為 3D GLB）
  if (BOSS3D.hasBoss3dAsset(bossId)) BOSS3D.preloadBoss3d(bossId);
  const buildKey = bossId === 'dragon' ? 'tripleDragon' : bossId;
  let m = null;
  if (BOSS3D.boss3dReady(bossId)) {
    let ref = null;
    if (BUILD[buildKey]) {
      try { ref = BUILD[buildKey](); } catch (_) { ref = null; }
    }
    m = BOSS3D.buildBoss3d(bossId, ref);
  }
  if (!m && BUILD[buildKey]) {
    try { m = BUILD[buildKey](); } catch (_) { m = null; }
  }
  if (!m) {
    // 備用可愛程式雕像（例如暗影騎士長尚未載入 GLB 時）
    const info = P.HOME_BOSS_STATUES.find(b => b.id === bossId) || { color: '#a884ff' };
    const mat = new THREE.MeshLambertMaterial({ color: info.color, flatShading: true });
    const bd = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.56, 8), mat);
    bd.position.y = 0.28;
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), mat);
    hd.position.y = 0.68;
    const cr = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.22, 5), new THREE.MeshLambertMaterial({ color: '#ffd85c', flatShading: true }));
    cr.position.y = 0.94;
    m = new THREE.Group(); m.add(bd, hd, cr);
  }
  const box = new THREE.Box3().setFromObject(m);
  const h = Math.max(0.2, box.max.y - box.min.y);
  const w = Math.max(0.2, box.max.x - box.min.x);
  const d = Math.max(0.2, box.max.z - box.min.z);
  const s = Math.min(0.96 / h, 1.04 / w, 1.04 / d);
  m.scale.multiplyScalar(s);
  const nb = new THREE.Box3().setFromObject(m);
  m.position.x -= (nb.min.x + nb.max.x) * 0.5;
  m.position.y -= nb.min.y;
  m.position.z -= (nb.min.z + nb.max.z) * 0.5;
  g.add(m);
  return g;
}

export function resolveHomeIsDay(timeMode = 'night') {
  if (timeMode === 'day') return true;
  if (timeMode === 'night') return false;
  const h = new Date().getHours();
  return h >= 6 && h < 18;
}

export function buildHomeWorld(scene, homeData, bossIds = []) {
  preloadHome3d();
  const root = new THREE.Group();
  const baseAnims = [];
  const slotAnims = [];
  const slotGroups = {};
  const slotSig = {};
  let curIsDay = resolveHomeIsDay(homeData && homeData.timeMode);
  let selectedSlotId = null;
  let lastHomeData = homeData;
  let lastBossIds = bossIds;
  let curLobbyView = false;

  const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });

  // 1. 圓形空中浮島本體（草地＋符文圓台維持動態日夜貼圖；下方岩體＋圍牆＋中央石圈＋石拱門優先用 GLB，失敗自動退回程式造型）
  const R = 9.4;
  let topTex = makeTex(1024, (g, S) => drawIslandTop(g, S, curIsDay));
  const topMat = new THREE.MeshLambertMaterial({ map: topTex });
  const topDisc = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.98, 0.45, 48), topMat);
  topDisc.position.y = -0.225;
  root.add(topDisc);

  const islandShell = new THREE.Group();
  root.add(islandShell);
  let islandShellIsGlb = false;

  function buildIslandShell() {
    while (islandShell.children.length) {
      const ch = islandShell.children[0];
      islandShell.remove(ch);
      disposeObj(ch);
    }
    const glb = cloneHomeModel('island_base');
    if (glb) {
      islandShell.add(glb);
      islandShellIsGlb = true;
      return;
    }
    islandShellIsGlb = false;
    // 備用程式造型：浮島下方倒錐岩石底座＋外圈石砌圍牆＋苔蘚草叢
    const rockUnder = new THREE.Mesh(new THREE.ConeGeometry(R * 0.96, 6.8, 16), lam('#5c5872'));
    rockUnder.rotation.x = Math.PI;
    rockUnder.position.y = -3.82;
    islandShell.add(rockUnder);
    const rockMid = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.94, R * 0.72, 1.6, 18), lam('#6e6b86'));
    rockMid.position.y = -1.2;
    islandShell.add(rockMid);
    const wallN = 28;
    for (let i = 0; i < wallN; i++) {
      const a = (i / wallN) * Math.PI * 2;
      const x = Math.cos(a) * (R - 0.35), z = Math.sin(a) * (R - 0.35);
      const blk = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.72 + (i % 3) * 0.10, 0.82), lam(i % 2 ? '#8f96aa' : '#7f869c'));
      blk.position.set(x, 0.24, z);
      blk.rotation.y = -a + Math.PI / 2;
      islandShell.add(blk);
      if (i % 3 === 0) {
        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), lam('#4f8f4e'));
        bush.position.set(Math.cos(a + 0.08) * (R - 0.55), 0.55, Math.sin(a + 0.08) * (R - 0.55));
        bush.scale.set(1.2, 0.72, 1.1);
        islandShell.add(bush);
      }
    }
  }
  buildIslandShell();

  // 兩座古老石拱門（左後與右後，對齊 home_overview.jpg）
  const archRoot = new THREE.Group();
  root.add(archRoot);
  let archIsGlb = false;

  function buildArches() {
    while (archRoot.children.length) {
      const ch = archRoot.children[0];
      archRoot.remove(ch);
      disposeObj(ch);
    }
    const hasGlb = !!homeGlbCache.get('stone_arch');
    archIsGlb = hasGlb;
    [[-2.35, 0.7], [-0.78, -0.7]].forEach(([ang, ry]) => {
      const x = Math.cos(ang) * (R - 0.15), z = Math.sin(ang) * (R - 0.15);
      if (hasGlb) {
        const arch = cloneHomeModel('stone_arch');
        arch.position.set(x, 0.26, z);
        arch.rotation.y = ry;
        archRoot.add(arch);
      } else {
        const arch = new THREE.Group();
        arch.position.set(x, 0.4, z);
        arch.rotation.y = ry;
        [-1.1, 1.1].forEach(px => {
          const pil = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.7, 0.62), lam('#8d93a8'));
          pil.position.set(px, 1.35, 0); arch.add(pil);
        });
        const top = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.62, 0.68), lam('#999fb4'));
        top.position.set(0, 2.85, 0); arch.add(top);
        archRoot.add(arch);
      }
    });
  }
  buildArches();

  // 固定景觀小樹（帳篷右後，對齊 home_overview.jpg；優先使用 home_tree.glb，失敗自動退回程式造型）
  const treeRoot = new THREE.Group();
  treeRoot.position.set(-2.9, 0, -7.2);
  root.add(treeRoot);
  let treeIsGlb = false;

  function buildHomeTree() {
    while (treeRoot.children.length) {
      const ch = treeRoot.children[0];
      treeRoot.remove(ch);
      disposeObj(ch);
    }
    const glb = cloneHomeModel('home_tree');
    if (glb) {
      treeRoot.add(glb);
      treeIsGlb = true;
      return;
    }
    treeIsGlb = false;
    const trk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 1.8, 7), lam('#7e5232'));
    trk.position.y = 0.9; treeRoot.add(trk);
    [[0, 2.25, 0, 1.08], [-0.65, 2.0, 0.3, 0.72], [0.65, 2.05, 0.25, 0.74]].forEach(([x, y, z, r]) => {
      const lf = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), lam('#5cb45a'));
      lf.position.set(x, y, z); treeRoot.add(lf);
    });
    [-0.55, 0.55].forEach(x => {
      const gl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffe682' }));
      gl.position.set(x, 1.65, 0.55); treeRoot.add(gl);
    });
  }
  buildHomeTree();

  // 周圍雲海（24 朵雲改用 1 個 InstancedMesh，省下 23 個 draw call）＋遠處漂浮小島（5 座使用 InstancedMesh）
  const cloudMat = lam(curIsDay ? '#ffffff' : '#6c649c');
  const cloudGeo = new THREE.DodecahedronGeometry(1, 1);
  const clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, 24);
  const _cMat = new THREE.Matrix4(), _cPos = new THREE.Vector3(), _cQuat = new THREE.Quaternion(), _cScale = new THREE.Vector3();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const rad = R + 4.8 + (i % 3) * 3.4;
    const r0 = 2.4 + (i % 4) * 0.7;
    _cPos.set(Math.cos(a) * rad, -2.6 - (i % 3) * 0.9, Math.sin(a) * rad);
    _cScale.set(r0 * 1.5, r0 * 0.58, r0 * 1.2);
    _cMat.compose(_cPos, _cQuat, _cScale);
    clouds.setMatrixAt(i, _cMat);
  }
  clouds.instanceMatrix.needsUpdate = true;
  root.add(clouds);
  baseAnims.push((t) => { clouds.rotation.y = t * 0.025; });

  const SAT_DEFS = [
    [-14.5, -0.5, -5.5, 1.7, 0.4],
    [14.8, 0.2, -3.5, 1.55, 1.5],
    [12.5, 1.1, -11.5, 1.3, 2.4],
    [-12.2, 0.8, -12.8, 1.25, 3.6],
    [14.2, -1.2, 6.2, 1.35, 4.9],
  ];
  const satRoot = new THREE.Group();
  root.add(satRoot);
  let satInst = null;
  let satFallbacks = [];
  let satIsGlb = false;
  const _satMat = new THREE.Matrix4();
  const _satPos = new THREE.Vector3();
  const _satQuat = new THREE.Quaternion();
  const _satScale = new THREE.Vector3();
  const _satEuler = new THREE.Euler();

  function buildSatIslands() {
    while (satRoot.children.length) {
      const ch = satRoot.children[0];
      satRoot.remove(ch);
      disposeObj(ch);
    }
    satInst = null;
    satFallbacks = [];
    const mesh = getFirstMesh('mini_island');
    if (mesh) {
      satIsGlb = true;
      satInst = new THREE.InstancedMesh(mesh.geometry, mesh.material, SAT_DEFS.length);
      satInst.userData.sharedGeo = true;
      satInst.castShadow = false;
      satInst.receiveShadow = false;
      SAT_DEFS.forEach(([x, y, z, s, ry], idx) => {
        _satEuler.set(0, ry, 0);
        _satQuat.setFromEuler(_satEuler);
        _satPos.set(x, y, z);
        _satScale.set(s, s, s);
        _satMat.compose(_satPos, _satQuat, _satScale);
        satInst.setMatrixAt(idx, _satMat);
      });
      satInst.instanceMatrix.needsUpdate = true;
      satRoot.add(satInst);
      return;
    }
    satIsGlb = false;
    SAT_DEFS.forEach(([x, y, z, s], idx) => {
      const isl = new THREE.Group();
      const gTop = new THREE.Mesh(new THREE.CylinderGeometry(s, s * 0.85, 0.45, 7), lam('#64a858'));
      const gBot = new THREE.Mesh(new THREE.ConeGeometry(s * 0.85, s * 1.4, 7), lam('#625e7a'));
      gBot.rotation.x = Math.PI; gBot.position.y = -s * 0.7 - 0.15;
      isl.add(gTop, gBot);
      isl.position.set(x, y, z);
      satRoot.add(isl);
      satFallbacks.push({ isl, y, idx });
    });
  }
  buildSatIslands();
  baseAnims.push((t) => {
    if (satInst) {
      for (let idx = 0; idx < SAT_DEFS.length; idx++) {
        const [x, y, z, s, ry] = SAT_DEFS[idx];
        _satEuler.set(0, ry, 0);
        _satQuat.setFromEuler(_satEuler);
        _satPos.set(x, y + Math.sin(t * 0.9 + idx * 1.3) * 0.35, z);
        _satScale.set(s, s, s);
        _satMat.compose(_satPos, _satQuat, _satScale);
        satInst.setMatrixAt(idx, _satMat);
      }
      satInst.instanceMatrix.needsUpdate = true;
    } else {
      for (const s of satFallbacks) s.isl.position.y = s.y + Math.sin(t * 0.9 + s.idx * 1.3) * 0.35;
    }
  });

  // 星空／微光粒子
  const pCount = 140;
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    const a = Math.random() * Math.PI * 2, r = 2.5 + Math.random() * 20;
    pPos[i * 3] = Math.cos(a) * r;
    pPos[i * 3 + 1] = 0.4 + Math.random() * 14;
    pPos[i * 3 + 2] = Math.sin(a) * r;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({ map: STAR_TEX, size: 0.42, color: curIsDay ? '#fff8cc' : '#ffeaa8', transparent: true, opacity: curIsDay ? 0.55 : 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const stars = new THREE.Points(pGeo, pMat);
  root.add(stars);
  baseAnims.push((t, dt) => {
    const arr = pGeo.attributes.position.array;
    for (let i = 0; i < pCount; i++) {
      arr[i * 3 + 1] += dt * 0.25;
      if (arr[i * 3 + 1] > 14.5) arr[i * 3 + 1] = 0.5;
    }
    pGeo.attributes.position.needsUpdate = true;
  });

  // 選中擺放位的金色光圈＋四向箭頭（對齊 home_edit.jpg）
  const selGroup = new THREE.Group();
  selGroup.visible = false;
  const selRing = new THREE.Mesh(
    new THREE.RingGeometry(1.72, 2.04, 36),
    new THREE.MeshBasicMaterial({ color: '#ffe070', transparent: true, opacity: 0.92, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  selRing.rotation.x = -Math.PI / 2; selRing.position.y = 0.08;
  selGroup.add(selRing);
  const selRing2 = new THREE.Mesh(
    new THREE.RingGeometry(2.15, 2.26, 36),
    new THREE.MeshBasicMaterial({ color: '#fff8cc', transparent: true, opacity: 0.65, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  selRing2.rotation.x = -Math.PI / 2; selRing2.position.y = 0.09;
  selGroup.add(selRing2);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const arr = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.44, 3), new THREE.MeshBasicMaterial({ color: '#ffe98a' }));
    arr.rotation.x = Math.PI / 2;
    arr.rotation.z = -a - Math.PI / 2;
    arr.position.set(Math.cos(a) * 2.52, 0.14, Math.sin(a) * 2.52);
    selGroup.add(arr);
  }
  root.add(selGroup);
  baseAnims.push((t) => {
    if (!selGroup.visible) return;
    selGroup.rotation.y = t * 0.7;
    const s = 1 + Math.sin(t * 4.5) * 0.05;
    selGroup.scale.set(s, 1, s);
  });

  // 2. 建立所有擺放位裝飾
  const decoRoot = new THREE.Group();
  root.add(decoRoot);
  // 訓練場入口：兩個練習木樁（大廳近景時藏起來，不擋主角）
  const trainRoot = new THREE.Group(); { const d1 = buildDummy(THREE), d2 = buildDummy(THREE); d1.scale.setScalar(0.92); d2.scale.setScalar(0.7); d2.position.set(1.25, 0, -0.35); d1.rotation.y = Math.PI - 0.4; d2.rotation.y = Math.PI - 0.8; trainRoot.add(d1, d2); trainRoot.position.set(3.1, 0, 6.8); root.add(trainRoot); }

  function applySkyTheme(isDay) {
    curIsDay = isDay;
    scene.background = new THREE.Color(isDay ? '#88d2ff' : '#261f52');
    scene.fog = new THREE.Fog(new THREE.Color(isDay ? '#bfe6ff' : '#3a2f6e'), 34, 88);
    cloudMat.color.set(isDay ? '#ffffff' : '#6c649c');
    pMat.color.set(isDay ? '#fff8cc' : '#ffeaa8');
    pMat.opacity = isDay ? 0.55 : 0.9;
    const oldTex = topTex;
    topTex = makeTex(1024, (g, S) => drawIslandTop(g, S, isDay));
    topMat.map = topTex;
    topMat.needsUpdate = true;
    if (oldTex) oldTex.dispose();
    // 同步更新立牌日夜色調
    decoRoot.traverse(o => {
      if (o.isSprite && o.material?.userData?.isSpriteMat) {
        o.material.color.set(isDay ? '#ffffff' : (o.material.userData.emissiveBright ? '#f0f3ff' : '#d2d7fa'));
      }
    });
  }

  function slotGlbTag(slotId, stId) {
    if (slotId === 'statue') {
      const bReady = (lastBossIds || []).map(id => BOSS3D.boss3dReady(id) ? '1' : '0').join('');
      return (homeGlbCache.get(`statue_${stId}`) ? 'g1' : 'g0') + '|b' + bReady;
    }
    if (slotId === 'tent' || slotId === 'rack' || slotId === 'crystal') {
      return homeGlbCache.get(`${slotId}_${stId}`) ? 'g1' : 'g0';
    }
    if (slotId === 'rug') {
      return (homeGlbCache.get(`rug_${stId}`) ? 'r1' : 'r0') + (homeGlbCache.get('stump') ? 's1' : 's0');
    }
    if (slotId === 'garden' || slotId === 'light' || slotId === 'flag' || slotId === 'campfire' || slotId === 'petbed') {
      return getSpriteTex(`home_${slotId}_${stId}`) ? 'sp1' : 'sp0';
    }
    return '';
  }

  function syncSlots(nextHome, nextBossIds = []) {
    lastHomeData = nextHome;
    lastBossIds = nextBossIds;
    const placed = (nextHome && nextHome.placed) || {};
    const bSig = (nextBossIds || []).join(',');
    let anyChanged = false;
    for (const s of P.HOME_SLOTS) {
      const stId = placed[s.id] || s.defaultStyle;
      const gTag = slotGlbTag(s.id, stId);
      const sig = s.id === 'statue' ? `${stId}|${bSig}|${gTag}` : `${stId}|${gTag}`;
      if (slotSig[s.id] === sig) continue;
      anyChanged = true;
      slotSig[s.id] = sig;
      if (slotGroups[s.id]) {
        decoRoot.remove(slotGroups[s.id]);
        disposeObj(slotGroups[s.id]);
      }
      const localAnims = [];
      const grp = buildSlotMesh(s.id, stId, localAnims, nextBossIds, curIsDay);
      grp.position.set(s.pos[0], s.pos[1], s.pos[2]);
      grp.rotation.y = s.rotY || 0;
      grp.userData.localAnims = localAnims;
      if (s.id === 'statue') grp.visible = !curLobbyView;
      decoRoot.add(grp);
      slotGroups[s.id] = grp;
    }
    if (anyChanged) {
      slotAnims.length = 0;
      for (const s of P.HOME_SLOTS) {
        const g = slotGroups[s.id];
        if (g && g.userData.localAnims) slotAnims.push(...g.userData.localAnims);
      }
    }
    const wantDay = resolveHomeIsDay(nextHome && nextHome.timeMode);
    if (wantDay !== curIsDay) applySkyTheme(wantDay);
  }

  const onHomeGlbReady = () => {
    if (!islandShellIsGlb && homeGlbCache.get('island_base')) buildIslandShell();
    if (!archIsGlb && homeGlbCache.get('stone_arch')) buildArches();
    if (!satIsGlb && homeGlbCache.get('mini_island')) buildSatIslands();
    if (!treeIsGlb && homeGlbCache.get('home_tree')) buildHomeTree();
    syncSlots(lastHomeData, lastBossIds);
  };
  homeGlbListeners.add(onHomeGlbReady);
  const unsubHomeSprite = onSpriteReady(() => syncSlots(lastHomeData, lastBossIds));
  const unsubBoss3d = BOSS3D.onBoss3dReady(() => syncSlots(lastHomeData, lastBossIds));

  function setSelectedSlot(slotId) {
    selectedSlotId = slotId || null;
    const s = slotId ? P.HOME_SLOT_MAP[slotId] : null;
    if (!s) { selGroup.visible = false; return; }
    selGroup.position.set(s.pos[0], 0, s.pos[2]);
    const radScale = s.id === 'tent' ? 1.15 : s.id === 'statue' ? 1.08 : s.id === 'campfire' ? 0.78 : 0.88;
    selGroup.scale.set(radScale, 1, radScale);
    selGroup.visible = true;
  }

  function getSlotAnchorPos(slotId) {
    const s = P.HOME_SLOT_MAP[slotId];
    if (!s) return new THREE.Vector3();
    const yOff = s.id === 'tent' ? 3.2 : s.id === 'crystal' ? 3.4 : s.id === 'flag' || s.id === 'light' ? 2.9 : s.id === 'statue' ? 2.2 : 1.75;
    return new THREE.Vector3(s.pos[0], yOff, s.pos[2]);
  }

  applySkyTheme(curIsDay);
  syncSlots(homeData, bossIds);
  scene.add(root);

  let elapsed = 0;
  return {
    isHome: true,
    get sun() { return curIsDay ? 2.35 : 1.45; },
    get hemi() { return curIsDay ? 2.25 : 1.75; },
    get tint() { return curIsDay ? '#fff6e0' : '#a994ff'; },
    update(dt) {
      elapsed += dt;
      for (const fn of baseAnims) fn(elapsed, dt);
      for (const fn of slotAnims) fn(elapsed, dt);
    },
    syncSlots,
    setSelectedSlot,
    setLobbyView(isLobby) {
      curLobbyView = !!isLobby;
      // 近景大廳視角時隱藏正前方的 Boss 雕像台，避免擋在鏡頭與勇者中間；家園俯視完整顯示
      if (slotGroups.statue) slotGroups.statue.visible = !curLobbyView;
      trainRoot.visible = !curLobbyView;
    },
    getSlotAnchorPos,
    islandRadius: R,
    getSlotGroup(slotId) { return slotGroups[slotId] || null; },
    get isDay() { return curIsDay; },
    dispose() {
      homeGlbListeners.delete(onHomeGlbReady);
      unsubHomeSprite();
      unsubBoss3d();
      scene.remove(root);
      disposeObj(root);
    },
  };
}
