// 新版 3D Boss（Hunyuan3D 轉檔＋概念圖投影上色）。改為按需載入（進該關卡或營地雕像台有擺放才抓）；
// 下載好之前或沒有 3D 檔的 Boss 仍用程式方塊模型，攻擊判定完全不變，只換外觀。
import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js?v=20270101g';

export const BOSS3D_LIST = [
  'iceWolf', 'frostColossus', 'slimeKing', 'grassKing', 'beeCaptain', 'treeGuard', 'queenTree', 'general', 'skMage', 'darkLord',
  'rockScorpion', 'hourglassLord', 'snowman', 'twinSun', 'twinMoon', 'dragon',
];
const BOSS3D_SET = new Set(BOSS3D_LIST);
const cache = new Map();
const inflight = new Map();
const listeners = new Set();
const loader = new GLTFLoader();
let notifyQueued = false;

function scheduleNotify() {
  if (notifyQueued) return;
  notifyQueued = true;
  const run = () => {
    notifyQueued = false;
    for (const fn of [...listeners]) {
      try { fn(); } catch (_) {}
    }
  };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
  else setTimeout(run, 0);
}

export const boss3dReady = (id) => !!cache.get(id);
export const hasBoss3dAsset = (id) => BOSS3D_SET.has(id);

export function onBoss3dReady(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// 冰晶狼：原模型的臉朝旁邊偏，貼圖又只有一側畫得清楚，另一側的眼睛和嘴巴是硬拉過去的。
// 先把臉轉正（轉動量從脖子往臉慢慢增加，接縫不裂），再沿鼻子中線切開，用畫得好的半邊鏡射到另一邊。
function fixWolfFace(scene) {
  const head = scene.getObjectByName('head'); if (!head || !head.geometry) return;
  const G = head.geometry.index ? head.geometry.toNonIndexed() : head.geometry, P = G.attributes.position, N = G.attributes.normal, U = G.attributes.uv; if (!N || !U) return;
  const CX = -0.03, MID = -0.21, TURN = -0.38, SHIFT = -0.05 - MID, V = [];
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i) - CX, z = P.getZ(i), k = Math.max(0, Math.min(1, (z + 0.12) / 0.47)), a = TURN * k * k * (3 - 2 * k), c = Math.cos(a), q = Math.sin(a), nx = N.getX(i), nz = N.getZ(i);
    V.push([CX + x * c + z * q, P.getY(i), -x * q + z * c, nx * c + nz * q, N.getY(i), -nx * q + nz * c, U.getX(i), U.getY(i)]);
  }
  const half = [], cut = (a, b) => { const t = (MID - a[0]) / (b[0] - a[0]), r = a.map((v, i) => v + (b[i] - v) * t); r[0] = MID; return r; };
  for (let i = 0; i < V.length; i += 3) {
    const poly = [];
    for (let k = 0; k < 3; k++) { const a = V[i + k], b = V[i + (k + 1) % 3], ia = a[0] >= MID, ib = b[0] >= MID; if (ia) poly.push(a); if (ia !== ib) poly.push(cut(a, b)); }
    for (let k = 1; k + 1 < poly.length; k++) half.push(poly[0], poly[k], poly[k + 1]);
  }
  const mir = (v) => [2 * MID - v[0], v[1], v[2], -v[3], v[4], v[5], v[6], v[7]], all = half.slice();
  for (let i = 0; i < half.length; i += 3) all.push(mir(half[i]), mir(half[i + 2]), mir(half[i + 1]));
  const g = new THREE.BufferGeometry();
  for (const [name, s, n] of [['position', 0, 3], ['normal', 3, 3], ['uv', 6, 2]]) {
    const a = new Float32Array(all.length * n); all.forEach((v, i) => { for (let j = 0; j < n; j++) a[i * n + j] = v[s + j] + (s + j === 0 ? SHIFT : 0); });
    g.setAttribute(name, new THREE.BufferAttribute(a, n));
  }
  head.geometry = g;
}

// 炎龍：左右兩顆頭原本是側臉、貼圖又糊，眼睛一高一低。整顆換成畫得好的中間頭（縮小、朝外轉），脖子收細接上。
// hd 屬性記下每個點屬於哪顆頭（1 左、2 中、3 右），骨架靠它分辨，避免靠太近時互相拉扯。
function fixDragonHeads(scene) {
  const body = scene.getObjectByName('body'); if (!body || !body.geometry) return;
  const G = body.geometry.index ? body.geometry.toNonIndexed() : body.geometry, P = G.attributes.position, N = G.attributes.normal, U = G.attributes.uv; if (!N || !U) return;
  const NX = 0.61, NZ = 1.15, MY = 2.2, SIZE = 0.87, YAW = 0.3, PITCH = 0.06;
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const edge = (y) => 0.31 + 0.06 * sm(2.4, 2.55, y) + 0.1 * sm(2.8, 2.88, y);   // 中間頭和左右頭的分界（照實際切面量的）
  const bend = (y) => 0.13 * sm(1.85, 2.3, y);   // 左右脖子往外彎一點，三顆頭才不會擠在一起
  const clip = (poly, f) => {   // 只留 f(v) >= 0 的那一側
    const r = [];
    for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], x = f(a), y = f(b); if (x >= 0) r.push(a); if ((x >= 0) !== (y >= 0)) r.push(a.map((v, k) => v + (b[k] - v) * x / (x - y))); }
    return r;
  };
  const out = [], head = [], put = (list, poly, id) => { for (let k = 1; k + 1 < poly.length; k++) for (const v of [poly[0], poly[k], poly[k + 1]]) list.push([...v.slice(0, 8), id]); };
  const neck = (v) => v[1] + 0.35 * (v[2] - 1.1) - 2.24;   // 斜切面：前面低（切掉下巴）、後面高
  for (let i = 0; i < P.count; i += 3) {
    const T = [0, 1, 2].map(k => { const j = i + k; return [P.getX(j), P.getY(j), P.getZ(j), N.getX(j), N.getY(j), N.getZ(j), U.getX(j), U.getY(j)]; });
    if (Math.max(T[0][1], T[1][1], T[2][1]) < 1.8 || Math.max(T[0][2], T[1][2], T[2][2]) < 0.35) { put(out, T, 0); continue; }
    const mid = clip(clip(T, v => v[0] + edge(v[1])), v => edge(v[1]) - v[0]);
    put(out, mid, 2); put(head, clip(mid, v => v[1] - 2.04), 2);
    put(out, clip(clip(T, v => -edge(v[1]) - v[0]), v => -neck(v)), 1);
    put(out, clip(clip(T, v => v[0] - edge(v[1])), v => -neck(v)), 3);
  }
  for (const v of out) {
    if ((v[8] === 1 || v[8] === 3) && v[2] > 0.74) v[0] += (v[8] === 1 ? -1 : 1) * bend(v[1]);
    if (v[1] < 1.98) v[8] = 0;
  }
  for (const s of [-1, 1]) {
    const c = Math.cos(s * YAW), q = Math.sin(s * YAW), cp = Math.cos(PITCH), sp = Math.sin(PITCH);
    const rot = (x, y, z) => { const y1 = y * cp - z * sp, z1 = y * sp + z * cp; return [x * c + z1 * q, y1, -x * q + z1 * c]; };
    for (const v of head) { const w = SIZE * (0.84 + 0.16 * sm(2.08, 2.34, v[1])), a = rot(v[0] * w, (v[1] - MY) * SIZE, (v[2] - NZ) * w), n = rot(v[3], v[4], v[5]); out.push([a[0] + s * (NX + 0.01 + 0.26 * Math.min(1, Math.max(0, (v[1] - 2.04) / 0.42))), a[1] + MY, a[2] + NZ, ...n, v[6], v[7], s < 0 ? 1 : 3]); }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, s, n] of [['position', 0, 3], ['normal', 3, 3], ['uv', 6, 2], ['hd', 8, 1]]) { const a = new Float32Array(out.length * n); out.forEach((v, i) => { for (let j = 0; j < n; j++) a[i * n + j] = v[s + j]; }); g.setAttribute(name, new THREE.BufferAttribute(a, n)); }
  body.geometry = g;
}

function loadOneBoss(id) {
  if (!BOSS3D_SET.has(id)) return Promise.resolve(null);
  if (cache.get(id)) return Promise.resolve(cache.get(id));
  if (inflight.has(id)) return inflight.get(id);
  const p = loader.loadAsync(`assets/bosses/boss_${id}.glb?v=20270101g`).then(g => {
    g.scene.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    if (id === 'iceWolf' && g.scene.getObjectByName('head')) fixWolfFace(g.scene);
    if (id === 'dragon') fixDragonHeads(g.scene);
    cache.set(id, g.scene);
    inflight.delete(id);
    scheduleNotify();
    return g.scene;
  }).catch(() => {
    inflight.delete(id);
    return null;
  });
  inflight.set(id, p);
  return p;
}

// 按需預載指定 Boss（可傳單一 id 或陣列；不傳則載全部）
export function preloadBoss3d(ids = null) {
  const list = ids == null ? BOSS3D_LIST : (Array.isArray(ids) ? ids : [ids]);
  return Promise.all([...new Set(list)].map(loadOneBoss));
}

// 針對三頭炎龍：原 GLB 的 11 塊零件是由同一隻無縫模型直接切平面拆開（頭頸甚至被切到耳朵與臉頰），
// 若各塊各自轉動必會裂開破圖。這裡把它們合併回單一連續 SkinnedMesh，並依 3D 空間座標賦予平滑權重，
// 同座標接縫頂點拿到完全一致的骨架權重 → 任何動作、噴火、掃射、甩尾、移動都絕不裂開！
function skinDragonParts(inner, nodes) {
  const bodyMesh = nodes.body;
  if (!bodyMesh || !bodyMesh.isMesh) return;
  const worldNode = bodyMesh.parent || inner;
  inner.updateMatrixWorld(true);

  const meshes = [];
  worldNode.children.forEach(o => {
    if (o.isMesh && o.geometry && o.geometry.attributes.position) meshes.push(o);
  });
  if (meshes.length < 1) return;

  // 合併所有子網格（共用同一材質 boss_dragon_mat，轉換到 worldNode 空間）
  let totalVerts = 0, totalIdx = 0;
  const baked = [];
  for (const m of meshes) {
    m.updateMatrix();
    const g = m.geometry.clone();
    g.applyMatrix4(m.matrix);
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    const idx = g.index;
    const nIdx = idx ? idx.count : pos.count;
    baked.push({ pos, norm, uv, idx, count: pos.count, nIdx, g });
    totalVerts += pos.count;
    totalIdx += nIdx;
  }

  const posArr = new Float32Array(totalVerts * 3);
  const normArr = new Float32Array(totalVerts * 3);
  const uvArr = new Float32Array(totalVerts * 2);
  const idxArr = new Uint32Array(totalIdx);
  const skinIndices = new Uint16Array(totalVerts * 4);
  const skinWeights = new Float32Array(totalVerts * 4);

  const smoothstep = (e0, e1, x) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  // 7 根骨頭：0=body(根), 1=head_l(-X 左頭), 2=head_c(中頭), 3=head_r(+X 右頭), 4=tail, 5=wing_l, 6=wing_r
  let vOff = 0, iOff = 0;
  for (const b of baked) {
    const { pos, norm, uv, idx, count, nIdx, g } = b;
    for (let i = 0; i < count; i++) {
      const vi = vOff + i;
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      posArr[vi * 3] = x; posArr[vi * 3 + 1] = y; posArr[vi * 3 + 2] = z;
      if (norm) {
        normArr[vi * 3] = norm.getX(i); normArr[vi * 3 + 1] = norm.getY(i); normArr[vi * 3 + 2] = norm.getZ(i);
      }
      if (uv) {
        uvArr[vi * 2] = uv.getX(i); uvArr[vi * 2 + 1] = uv.getY(i);
      }

      // 純依 3D 空間座標 (x, y, z) 計算連續權重（對齊對稱三視圖 v2 模型，X∈[-1.88,1.88], Y∈[0,3.60], Z∈[-1.93,1.93]）：
      // 三個頭在 X 軸清楚分區：head_l(x < -0.52), head_c(-0.52 ~ +0.52), head_r(x > +0.52)
      // 頸部在 y=1.70..2.28、z=0.45..0.88 從 body 平滑過渡到對應的頭骨（絕不沾染左右翅膀）
      const wingGuard = 1 - smoothstep(1.16, 1.36, Math.abs(x)) * (1 - smoothstep(2.04, 2.22, y));
      const vy = smoothstep(1.70, 2.28, y) * smoothstep(0.45, 0.88, z) * wingGuard;
      const hd = g.attributes.hd ? g.attributes.hd.getX(i) : 0;
      const hl = hd ? (hd === 1 ? 1 : 0) : 1 - smoothstep(-0.38, -0.24, x);
      const hr = hd ? (hd === 3 ? 1 : 0) : smoothstep(0.24, 0.38, x);
      const hc = Math.max(0, Math.min(1, 1 - hl - hr));
      const wHL = vy * hl;
      const wHC = vy * hc;
      const wHR = vy * hr;
      const wTail = smoothstep(-0.68, -1.12, z) * (1 - smoothstep(0.78, 1.18, y));
      const wWingMask = smoothstep(0.95, 1.25, y) * (1 - smoothstep(1.96, 2.20, y)) * (1 - smoothstep(0.60, 0.85, z));
      const wWL = smoothstep(-0.88, -1.24, x) * wWingMask;
      const wWR = smoothstep(0.88, 1.24, x) * wWingMask;

      // 取權重最大的最多 3 個部位骨頭，其餘歸 body(0)，確保總和精確 = 1
      const cands = [
        [1, wHL], [2, wHC], [3, wHR], [4, wTail], [5, wWL], [6, wWR],
      ].filter(p => p[1] > 1e-4);
      cands.sort((a, c) => c[1] - a[1]);
      let sum = 0;
      const top = cands.slice(0, 3);
      for (const p of top) sum += p[1];
      let wBody = Math.max(0, 1 - sum);
      const inv = sum > 1 ? 1 / sum : 1;
      if (sum > 1) wBody = 0;

      const o4 = vi * 4;
      skinIndices[o4] = 0;
      skinWeights[o4] = wBody;
      for (let k = 0; k < top.length; k++) {
        skinIndices[o4 + 1 + k] = top[k][0];
        skinWeights[o4 + 1 + k] = top[k][1] * inv;
      }
    }
    if (idx) {
      for (let i = 0; i < nIdx; i++) idxArr[iOff + i] = idx.getX(i) + vOff;
    } else {
      for (let i = 0; i < nIdx; i++) idxArr[iOff + i] = i + vOff;
    }
    vOff += count;
    iOff += nIdx;
    g.dispose();
  }

  const mergedGeo = new THREE.BufferGeometry();
  mergedGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  mergedGeo.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
  mergedGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  mergedGeo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  mergedGeo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  mergedGeo.setIndex(new THREE.BufferAttribute(idxArr, 1));

  // 建立 7 根骨架（支點都埋在真正的頸根／尾根／翼根位置）
  const bBody = new THREE.Bone(); bBody.name = 'body';
  const mkBone = (name, x, y, z) => {
    const bn = new THREE.Bone(); bn.name = name; bn.position.set(x, y, z); bBody.add(bn); return bn;
  };
  const bHeadL = mkBone('head_l', -0.78, 1.80,  0.98);
  const bHeadC = mkBone('head_c',  0.00, 1.95,  1.05);
  const bHeadR = mkBone('head_r',  0.78, 1.80,  0.98);
  const bTail  = mkBone('tail',    0.00, 0.56, -0.78);
  const bWingL = mkBone('wing_l', -0.86, 1.56,  0.36);
  const bWingR = mkBone('wing_r',  0.86, 1.56,  0.36);

  const skinned = new THREE.SkinnedMesh(mergedGeo, bodyMesh.material);
  skinned.name = 'dragon_skin';
  skinned.castShadow = false;
  skinned.receiveShadow = false;
  skinned.frustumCulled = false;
  skinned.add(bBody);

  for (const m of meshes) worldNode.remove(m);
  worldNode.add(skinned);
  inner.updateMatrixWorld(true);
  skinned.bind(new THREE.Skeleton([bBody, bHeadL, bHeadC, bHeadR, bTail, bWingL, bWingR]));

  // 更新 nodes 對照表（讓 game.js 與 animBoss3d 透過名稱直接操控正確骨頭）
  for (const k of ['leg_fl', 'leg_fr', 'leg_bl', 'leg_br']) delete nodes[k];
  nodes.body = bBody;
  nodes.head_l = bHeadL;
  nodes.head_c = bHeadC;
  nodes.head_r = bHeadR;
  nodes.tail = bTail;
  nodes.wing_l = bWingL;
  nodes.wing_r = bWingR;
  nodes.dragon_skin = skinned;
}

// 整隻是一張連續的皮：模型檔記著骨頭（部位名稱＋關節位置）和每個點跟哪幾根骨頭走，揮手、甩尾都不會裂開
// 舊格式（_part）：手臂、頭、翅膀三個數字，正負號＝左右；新格式（_bi／_bw）：骨頭編號＋比重
const SKIN_PIVOT = {
  treeGuard: { arm: [0.38, 1.34, 0], head: [0, 1.3, 0.05] },
  queenTree: { arm: [0.27, 1.06, 0], head: [0, 1.16, 0.05], wing: [0.1, 1.05, -0.16] },
  hourglassLord: { arm: [0.35, 1.32, 0], head: [0, 1.28, 0] },
};
function skinParts(inner, nodes, id) {
  const mesh = nodes.body, g = mesh && mesh.geometry, pv = SKIN_PIVOT[id]; if (!g) return false;
  let bones = mesh.userData.bones;
  if (!bones && g.attributes._part && pv) { const w = pv.wing || [0, 1, 0]; bones = [['arm_l', ...pv.arm], ['arm_r', -pv.arm[0], pv.arm[1], pv.arm[2]], ['head', ...pv.head], ['wing_l', ...w], ['wing_r', -w[0], w[1], w[2]]]; }
  if (!bones) return false;
  if (!g.attributes.skinIndex) {
    const W = g.attributes._part, I = g.attributes._bi, B = g.attributes._bw, n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      if (W) { const a = W.getX(i), h = W.getY(i), w = W.getZ(i), A = Math.abs(a), C = Math.abs(w), q = Math.max(1, A + h + C); si.set([0, a >= 0 ? 1 : 2, 3, w >= 0 ? 4 : 5], i * 4); sw.set([Math.max(0, 1 - (A + h + C) / q), A / q, h / q, C / q], i * 4); }
      else { si.set([I.getX(i), I.getY(i), I.getZ(i), I.getW(i)], i * 4); sw.set([B.getX(i), B.getY(i), B.getZ(i), B.getW(i)], i * 4); }
    }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  }
  const root = new THREE.Bone(), list = [root]; root.name = 'body';
  for (const [name, x, y, z] of bones) { const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); root.add(b); list.push(b); nodes[name] = b; }
  const sk = new THREE.SkinnedMesh(g, mesh.material), par = mesh.parent; sk.name = 'boss_skin'; sk.castShadow = sk.receiveShadow = false; sk.frustumCulled = false; sk.add(root);
  par.remove(mesh); par.add(sk); inner.updateMatrixWorld(true); sk.bind(new THREE.Skeleton(list)); nodes.body = root;
  return true;
}
// 手臂照招式階段揮動：跳在空中＝高舉、蓄力＝往後或往上舉、打中＝往前揮下。cast＝施法型（雙手輪流揮）、melee＝揮擊型、smash＝重擊型
const ARM_STYLE = { treeGuard: 'smash', frostColossus: 'smash', slimeKing: 'smash', general: 'melee', darkLord: 'melee', beeCaptain: 'melee' };
const STRIDE = { treeGuard: 2.3, hourglassLord: 2.3 };   // 走路時手擺動跟著實際走的距離：每公尺轉多少（走快擺快、走慢擺慢）
function swingArms(u, t, moving, attacking, mo) {
  const N = u.nodes, R = u.rest, c = u.armCur || (u.armCur = { l: 0, r: 0, ly: 0, ry: 0, lz: 0, rz: 0, t }), dt = Math.max(0, Math.min(0.1, t - c.t)); c.t = t;
  const { y = 0, sq = 0, lean = 0, st = '' } = mo || {}, kind = ARM_STYLE[u.id] || 'cast'; let l, r, ly = 0, ry = 0, lz = 0, rz = 0, sp = 14;
  const k = Math.sin(t * 4.6);
  if (!attacking) { const w = Math.sin(moving && STRIDE[u.id] && mo && mo.go != null ? mo.go * STRIDE[u.id] : t * (moving ? 7 : 2.2)), a = moving ? (kind === 'smash' ? 0.6 : 0.42) : 0.1; l = w * a; r = -w * a * (kind === 'melee' || u.id === 'skMage' || u.id === 'grassKing' ? 0.5 : 1); sp = 30; }
  else if (kind === 'smash') {
    if (st === 'a_halfSweep') { if (lean <= 0) { l = 0.3; r = -1.35; ry = -1.0 * Math.min(1, -lean / 0.3); } else { l = 0.4; r = -1.4; ry = 1.25; sp = 11; } }
    else if (y > 0.05) { l = r = u.id === 'treeGuard' ? -2.75 : -2.1; lz = -0.25; rz = 0.25; sp = 20; }
    else if (lean > 0.05) { l = r = -0.75; lz = -0.3; rz = 0.3; sp = 32; }
    else if (sq > 0.01) { l = r = 0.85 * Math.min(1, sq / 0.45); }
    else if (u.id === 'treeGuard') l = r = -2.5 * Math.min(1, 0.25 - lean * 3);
    else { l = -1.0 + 0.6 * k; r = -1.0 - 0.6 * k; }
  } else if (kind === 'melee') {   // 武器手：蓄力往後拉高，打中往前劈
    if (lean > 0.05) { r = -1.35; ry = 0.5; l = 0.35; sp = 26; }
    else if (lean < -0.02 || sq > 0.05) { r = -2.0 * Math.min(1, 0.35 + Math.max(-lean, sq * 0.6) * 3); ry = -0.35; l = 0.25; }
    else { r = -1.0 + 0.55 * Math.sin(t * 7); ry = 0.35 * Math.sin(t * 7 + 1); l = 0.2; }
  } else if (lean > 0.05) { l = r = -1.25; sp = 24; }
  else if (u.id === 'skMage' || u.id === 'grassKing') { r = -0.55 + 0.35 * k; l = -1.3 - 0.8 * k; lz = -0.2; }   // 拿法杖的手小幅舉起，空手大幅揮
  else { l = -1.55 + 1.05 * k; r = -1.55 - 1.05 * k; lz = -0.3; rz = 0.3; }
  const f = 1 - Math.exp(-sp * dt), go = (q, v) => { c[q] += (v - c[q]) * f; return c[q]; };
  if (N.arm_l) N.arm_l.rotation.set(R.arm_l.x + go('l', l), R.arm_l.y + go('ly', ly), R.arm_l.z + go('lz', lz));
  if (N.arm_r) N.arm_r.rotation.set(R.arm_r.x + go('r', r), R.arm_r.y + go('ry', ry), R.arm_r.z + go('rz', rz));
}

// 三頭炎龍專屬程式火焰／鼻煙特效（疊在 3D 翅膀邊緣、尾尖、中口火苗、左右頭鼻煙）＋噴火口掛點
function attachDragonExtras(inner, nodes) {
  const fx = [];
  const flameMatOut = new THREE.MeshBasicMaterial({ color: '#ff5a18', transparent: true, opacity: 0.78, depthWrite: false, blending: THREE.AdditiveBlending });
  const flameMatIn = new THREE.MeshBasicMaterial({ color: '#ffe46a', transparent: true, opacity: 0.88, depthWrite: false, blending: THREE.AdditiveBlending });
  const smokeMat = new THREE.MeshBasicMaterial({ color: '#e6ecf5', transparent: true, opacity: 0.42, depthWrite: false });
  const coneGeo = new THREE.ConeGeometry(0.11, 0.34, 7);
  const innerGeo = new THREE.ConeGeometry(0.065, 0.22, 6);
  const puffGeo = new THREE.SphereGeometry(0.075, 7, 6);

  const addFlame = (parent, pos, scale = 1, rotZ = 0, phase = 0) => {
    if (!parent) return;
    const grp = new THREE.Group();
    grp.position.copy(pos);
    grp.rotation.z = rotZ;
    grp.scale.setScalar(scale);
    const out = new THREE.Mesh(coneGeo, flameMatOut); out.position.y = 0.14;
    const inn = new THREE.Mesh(innerGeo, flameMatIn); inn.position.y = 0.10;
    grp.add(out, inn);
    parent.add(grp);
    fx.push({ kind: 'flame', obj: grp, baseScale: scale, phase });
  };
  const addSmoke = (parent, pos, phase = 0) => {
    if (!parent) return;
    const m = new THREE.Mesh(puffGeo, smokeMat);
    m.position.copy(pos);
    parent.add(m);
    fx.push({ kind: 'smoke', obj: m, basePos: pos.clone(), phase });
  };

  // 為三個頭建立噴火口 anchor（mouthL / mouthM / mouthR），對準實測的三個真龍嘴位置（worldNode 座標轉回各頭骨本地座標）
  const worldNode = nodes.dragon_skin ? nodes.dragon_skin.parent : inner;
  inner.updateMatrixWorld(true);
  const worldPtToBone = (bone, wx, wy, wz) => {
    const v = new THREE.Vector3(wx, wy, wz);
    worldNode.localToWorld(v);
    return bone.worldToLocal(v);
  };
  const headAnchors = [
    ['head_l', 'mouthL', 'smoke', -1.10, 2.43, 1.74],
    ['head_c', 'mouthM', 'flame', -0.04, 2.50, 1.88],
    ['head_r', 'mouthR', 'smoke',  1.10, 2.43, 1.74],
  ];
  for (let i = 0; i < headAnchors.length; i++) {
    const [hk, mk, fxKind, mx, my, mz] = headAnchors[i];
    const hn = nodes[hk];
    if (!hn) continue;
    const lMouth = worldPtToBone(hn, mx, my, mz);
    const anchor = new THREE.Object3D();
    anchor.name = mk;
    anchor.position.copy(lMouth);
    hn.add(anchor);
    if (fxKind === 'flame') {
      addFlame(hn, lMouth.clone().add(new THREE.Vector3(0, 0.02, 0.08)), 1.05, 0.16, 0.5);
    } else {
      addSmoke(hn, lMouth.clone().add(new THREE.Vector3(i === 0 ? -0.08 : 0.08, 0.14, 0.08)), i * 2.1);
    }
  }

  // 尾巴尖端火焰
  if (nodes.tail) {
    addFlame(nodes.tail, worldPtToBone(nodes.tail, 0.02, 0.44, -1.88), 1.35, 0.0, 1.3);
  }
  // 雙翼邊緣火苗
  if (nodes.wing_l) {
    addFlame(nodes.wing_l, worldPtToBone(nodes.wing_l, -1.78, 1.55, 0.30), 1.0, 0.32, 3.7);
    addFlame(nodes.wing_l, worldPtToBone(nodes.wing_l, -1.42, 1.98, 0.36), 0.78, 0.18, 1.9);
  }
  if (nodes.wing_r) {
    addFlame(nodes.wing_r, worldPtToBone(nodes.wing_r,  1.78, 1.50, 0.28), 1.0, -0.32, 2.4);
    addFlame(nodes.wing_r, worldPtToBone(nodes.wing_r,  1.42, 1.96, 0.35), 0.78, -0.18, 0.8);
  }
  return fx;
}

// 依程式模型的大小（高度）縮放 3D 模型，讓碰撞、血條高度都對得上；若無 refModel（例如營地雕像台）預設目標高 1.8
export function buildBoss3d(id, refModel) {
  const src = cache.get(id);
  if (!src) return null;
  const inner = src.clone(true);
  inner.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); if (o.material.emissive) o.material.emissiveIntensity = 1; } });
  const ib = new THREE.Box3().setFromObject(inner);
  const ih = ib.max.y - ib.min.y;
  let rh = 1.8;
  if (refModel) {
    const rb = new THREE.Box3().setFromObject(refModel);
    rh = rb.max.y - rb.min.y;
  }
  if (ih > 0 && rh > 0) inner.scale.multiplyScalar(rh / ih * 1.05);
  const g = new THREE.Group();
  const breathGrp = new THREE.Group();
  breathGrp.add(inner);
  g.add(breathGrp);
  const nb = new THREE.Box3().setFromObject(g); inner.position.y -= nb.min.y;
  const nodes = {}; inner.traverse(o => { if (o.name && o !== inner) nodes[o.name] = o; });
  if (id === 'dragon') skinDragonParts(inner, nodes);
  const skinned = id !== 'dragon' && skinParts(inner, nodes, id);
  const dragonFx = id === 'dragon' ? attachDragonExtras(inner, nodes) : null;
  g.userData.boss3d = { id, nodes, breathGrp, skinned, rest: Object.fromEntries(Object.entries(nodes).map(([k, o]) => [k, o.rotation.clone()])), dragonFx };
  return g;
}

// 部位動作：依節點名稱通用處理（四腳、雙臂、頭／三頭星龍、尾、翅膀、雙鉗、法杖、身體）；攻擊時加大
export const strideOf = id => STRIDE[id] || 0;
export function animBoss3d(model, t, moving, attacking, lockHeadYaw = false, mo = null) {
  const u = model && model.userData.boss3d; if (!u) return;
  const N = u.nodes, R = u.rest, w = moving ? 9 : 2.2, a = moving ? 1 : 0.25;
  const isDragon = u.id === 'dragon';
  const set = (n, ax, v) => { if (N[n] && R[n]) N[n].rotation[ax] = R[n][ax] + v; };
  const sw = Math.sin(t * w);
  // 四腳：對角同步
  const legAmp = isDragon ? 0.28 : 0.5;
  set('leg_fl', 'x', sw * legAmp * a); set('leg_br', 'x', sw * legAmp * a);
  set('leg_fr', 'x', -sw * legAmp * a); set('leg_bl', 'x', -sw * legAmp * a);
  set('leg_l', 'x', sw * 0.45 * a); set('leg_r', 'x', -sw * 0.45 * a);
  // 雙臂：走路前後擺，攻擊時舉起
  const arm = attacking ? -1.1 : sw * 0.35 * a;
  set('arm_l', 'x', arm); set('arm_r', 'x', attacking ? arm : -arm);
  if (u.skinned) swingArms(u, t, moving, attacking, mo);
  // 雙鉗（岩甲蠍王）
  const snap = attacking ? 0.38 * Math.sin(t * 14) : 0.14 * Math.sin(t * 3.5);
  set('pincer_l', 'y', snap); set('pincer_r', 'y', -snap);
  // 法杖（雙子護法）與砂漏核心
  set('staff', 'x', attacking ? -0.65 + Math.sin(t * 10) * 0.18 : Math.sin(t * 2.6) * 0.12);
  if (N.sand_core) N.sand_core.rotation.y = R.sand_core.y + t * (attacking ? 2.4 : 0.7);
  // 尾巴、頭、三頭星龍各自獨立擺動、翅膀、身體呼吸
  set('tail', 'y', Math.sin(t * 6) * (isDragon ? 0.32 : 0.45));
  set('tail_tip', 'x', attacking ? -0.45 + Math.sin(t * 12) * 0.22 : Math.sin(t * 4.2) * 0.15);
  set('head', 'x', attacking ? -0.25 : Math.sin(t * 2.2) * 0.05); set('head', 'y', Math.sin(t * 1.3) * 0.12);
  // 星龍三頭：已改為接縫蒙皮，可自然擺動不裂開（角度適度收斂避免過度拉扯頸部貼圖）
  if (!lockHeadYaw) set('head_l', 'y', Math.sin(t * 3.4 + 0.5) * 0.14);
  set('head_l', 'x', (attacking ? -0.16 : 0.03) + Math.sin(t * 4.8) * 0.06);
  set('head_c', 'x', attacking ? -0.22 + Math.sin(t * 9.0) * 0.08 : Math.sin(t * 2.1) * 0.06);
  set('head_c', 'y', Math.sin(t * 1.4) * 0.09);
  set('head_r', 'x', (attacking ? -0.09 : 0.08) + Math.sin(t * 1.2 + 1.8) * 0.07);
  if (!lockHeadYaw) set('head_r', 'z', Math.sin(t * 0.9 + 0.9) * 0.07);
  const fl = Math.sin(t * (attacking ? 16 : 12)) * (isDragon ? (attacking ? 0.30 : 0.22) : (attacking ? 0.56 : 0.44));
  set('wing_l', 'z', fl);
  set('wing_r', 'z', -fl);
  if (isDragon && u.breathGrp) {
    // 整隻龍一起微幅呼吸（不單獨縮放 body），避免身體與脖子／四肢錯位裂縫
    const b = 1 + Math.sin(t * 2.4) * 0.02 + (attacking ? 0.03 : 0);
    u.breathGrp.scale.set(b, 1 / Math.sqrt(b), b);
  } else if (N.body) {
    const b = 1 + Math.sin(t * 2.4) * 0.03 + (attacking ? 0.06 : 0);
    N.body.scale.set(b, 1 / Math.sqrt(b), b);
  }
  if (u.dragonFx) {
    for (const fx of u.dragonFx) {
      if (fx.kind === 'flame') {
        const s = fx.baseScale * ((attacking ? 1.25 : 0.95) + Math.sin(t * 14 + fx.phase) * 0.22);
        fx.obj.scale.set(s * 0.9, s * (1.05 + Math.cos(t * 18 + fx.phase) * 0.2), s * 0.9);
      } else if (fx.kind === 'smoke') {
        const cyc = ((t * 0.85 + fx.phase) % 1 + 1) % 1;
        fx.obj.position.set(fx.basePos.x, fx.basePos.y + cyc * 0.32, fx.basePos.z + cyc * 0.08);
        fx.obj.scale.setScalar(0.55 + cyc * 0.95);
        fx.obj.visible = cyc < 0.88;
      }
    }
  }
}

// 依星級換色但保留貼圖細節：在貼圖取色後做色相旋轉＋飽和度＋亮度（YIQ），不會整隻變成單一顏色；
// redMask=true 時只轉紅橘色系（鱗片／翅膀／角），奶黃肚子／白／低飽和區保持原色
export function hueShiftModel(model, hue = 0, sat = 1, lum = 1, redMask = false) {
  model.traverse(o => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const out = mats.map(m0 => {
      if (m0.blending === THREE.AdditiveBlending) return m0;
      const m = m0.clone();
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uHue = { value: hue * Math.PI * 2 };
        sh.uniforms.uSat = { value: sat };
        sh.uniforms.uLum = { value: lum };
        sh.uniforms.uRedMask = { value: redMask ? 1.0 : 0.0 };
        sh.fragmentShader = 'uniform float uHue; uniform float uSat; uniform float uLum; uniform float uRedMask;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  {
    vec3 c = diffuseColor.rgb;
    float w = 1.0;
    if (uRedMask > 0.5) {
      vec3 s = pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
      float mx = max(s.r, max(s.g, s.b));
      float mn = min(s.r, min(s.g, s.b));
      float df = mx - mn;
      float sv = mx > 1e-4 ? df / mx : 0.0;
      float hv = 0.0;
      if (df > 1e-4) {
        if (mx == s.r) hv = mod((s.g - s.b) / df, 6.0) / 6.0;
        else if (mx == s.g) hv = ((s.b - s.r) / df + 2.0) / 6.0;
        else hv = ((s.r - s.g) / df + 4.0) / 6.0;
      }
      float hDist = min(hv, 1.0 - hv);
      float redDom = (s.r - s.g) / max(s.r, 1e-4);
      float mHue = 1.0 - smoothstep(0.042, 0.072, hDist);
      float mSat = smoothstep(0.24, 0.42, sv);
      float mRd  = smoothstep(0.32, 0.52, redDom);
      w = mHue * mSat * mRd;
    }
    if (w > 0.001) {
      float Y = dot(c, vec3(0.299, 0.587, 0.114));
      float I = dot(c, vec3(0.596, -0.274, -0.322));
      float Q = dot(c, vec3(0.211, -0.523, 0.312));
      float ch = length(vec2(I, Q)) * uSat, a = atan(Q, I) + uHue;
      I = ch * cos(a); Q = ch * sin(a); Y *= uLum;
      vec3 shifted = clamp(vec3(Y + 0.956 * I + 0.621 * Q, Y - 0.272 * I - 0.647 * Q, Y - 1.106 * I + 1.703 * Q), 0.0, 1.0);
      diffuseColor.rgb = mix(c, shifted, w);
    }
  }`);
      };
      m.customProgramCacheKey = () => `hue${hue}_${sat}_${lum}_${redMask ? 1 : 0}`;
      return m;
    });
    o.material = Array.isArray(o.material) ? out : out[0];
  });
}
