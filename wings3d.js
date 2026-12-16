// 新版 3D 翅膀（騰訊 Hunyuan3D 轉檔＋概念圖投影上色）；左右兩片可拍動。還沒下載好時回傳 null，由呼叫端先用程式翅膀頂著
import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js?v=20261216f';

const cache = new Map(), loading = new Map();
const loader = new GLTFLoader();
let META = null;
const metaP = fetch('assets/wings/meta.json?v=20261216f').then(r => r.json()).then(m => { META = m; return m; }).catch(() => null);

export function preloadWing3d(key) {
  if (!loading.has(key)) {
    loading.set(key, metaP.then(() => loader.loadAsync(`assets/wings/${key}.glb?v=20261216f`)).then(g => { cache.set(key, g.scene); return g.scene; }).catch(() => null));
  }
  return loading.get(key);
}

// 回傳與程式冰晶翅膀相同介面 { group, ctrl }，ctrl.is3d 讓動畫走 3D 的拍動公式
export function buildWing3d(key, { boost = false, awakened = false, col = '#78dcff' } = {}) {
  const src = cache.get(key), meta = META && META[key];
  if (!src || !meta) return null;
  const root = new THREE.Group(); root.name = 'iceWings';
  const inner = src.clone(true);
  const m = meta.mount;
  inner.position.set(...m.position); inner.rotation.set(...m.rotation); inner.scale.setScalar(m.scale || 1);
  root.add(inner);
  const mats = [];
  inner.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.material = o.material.clone();
    if (o.material.emissiveMap) { o.material.emissive = new THREE.Color(0xffffff); mats.push(o.material); }
  });
  const node = (s) => { const n = meta.nodes[s]; const o = inner.getObjectByName(n.nodeName); if (o) o.userData.flap = n; return o; };
  const left = node('left'), right = node('right');
  return { group: root, ctrl: { is3d: true, left, right, core: null, crestRing: null, shards: [], mats, boost, awakened, glows: null, tipStars: [], col } };
}
