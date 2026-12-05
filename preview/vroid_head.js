// 用 VRoid 官方 CC0 範例模型（HairSample_Male）的臉＋頭髮，換到 KayKit Q 版身體上
// window.__vroidSrc 是先載好的 VRM（gltf.scene）
export function geminiHead(THREE, key) {
  const src = window.__vroidSrc, g = new THREE.Group(); g.name = 'cutehead';
  const top = new THREE.Group(); top.name = 'hairtop'; g.add(top);
  const parts = []; src.updateMatrixWorld(true);
  src.traverse(o => { if (o.isMesh && /^(Face|Hair)/.test(o.parent?.name || o.name) || (o.isMesh && /Face|Hair/.test(o.name))) parts.push(o); });
  const box = new THREE.Box3();
  parts.filter(o => /Face_00_SKIN/.test(o.material.name)).forEach(o => box.expandByObject(o));
  const size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  const s = (window.__vroidW || 1.42) / size.x;
  // 頭髮換色：依原貼圖亮度對應到新髮色的暗→亮
  const PAL = key === 'knight' ? ['#1c4f9c', '#4ea2f2', '#bfe4ff'] : ['#7d72b0', '#cfc5f0', '#ffffff'];
  const cache = (window.__vroidRecolor ||= {});
  const recolor = (tex, k) => {
    if (cache[k]) return cache[k];
    const im = tex.image, cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height;
    const c = cv.getContext('2d'); c.drawImage(im, 0, 0); const d = c.getImageData(0, 0, cv.width, cv.height), a = d.data;
    const P = PAL.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
    let mx = 1; for (let i = 0; i < a.length; i += 4) mx = Math.max(mx, a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11);
    for (let i = 0; i < a.length; i += 4) {
      const l = Math.min(1, (a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11) / mx * 1.6), j = l < 0.5 ? 0 : 1, t = l < 0.5 ? l * 2 : (l - 0.5) * 2;
      for (let q = 0; q < 3; q++) a[i + q] = P[j][q] + (P[j + 1][q] - P[j][q]) * t;
    }
    c.putImageData(d, 0, 0); const nt = new THREE.CanvasTexture(cv); nt.colorSpace = THREE.SRGBColorSpace; nt.flipY = tex.flipY; return (cache[k] = nt);
  };
  parts.forEach(o => {
    const m0 = o.material, isHair = /HAIR/.test(m0.name);
    const flat = /_(FACE|EYE)$/.test(m0.name);   // 眼睛、眉毛、睫毛、嘴巴不吃光影，保持清楚
    const m = new (flat ? THREE.MeshBasicMaterial : THREE.MeshToonMaterial)({ map: m0.map, transparent: m0.transparent, alphaTest: m0.alphaTest, side: m0.side, depthWrite: m0.depthWrite });
    if (isHair) m.map = recolor(m0.map, key);
    // 臉型修圓：下半臉縮短、下巴變寬變圓（只動臉，不動頭髮）
    let geo = o.geometry;
    if (!isHair) {
      const gc = (window.__vroidGeo ||= new Map());
      if (!gc.has(o.geometry)) {
        const ng = o.geometry.clone(), a = ng.attributes.position, hy = size.y / 2, R = window.__roundK ?? 1;
        const mx = o.matrixWorld, inv = mx.clone().invert(), v = new THREE.Vector3();
        for (let i = 0; i < a.count; i++) {
          v.fromBufferAttribute(a, i).applyMatrix4(mx);
          const ny = (v.y - ctr.y) / hy;
          if (ny < 0.1) {
            const t = Math.min(1.2, 0.1 - ny);
            v.y += R * 0.16 * hy * t * t;                       // 下巴往上收（臉變短）
            v.x = ctr.x + (v.x - ctr.x) * (1 + R * 0.3 * t * t); // 下巴與臉頰下緣變寬變圓
          }
          v.applyMatrix4(inv); a.setXYZ(i, v.x, v.y, v.z);
        }
        ng.computeVertexNormals(); gc.set(o.geometry, ng);
      }
      geo = gc.get(o.geometry);
    }
    const mesh = new THREE.Mesh(geo, m); mesh.applyMatrix4(o.matrixWorld); mesh.renderOrder = o.renderOrder;
    if (o.morphTargetDictionary) { mesh.morphTargetDictionary = o.morphTargetDictionary; mesh.morphTargetInfluences = o.morphTargetInfluences.map(() => 0);   // 表情：微笑、眼睛張大一點
      const IDX = { Fcl_BRW_Fun: 6, Fcl_EYE_Surprised: 20, Fcl_EYE_Spread: 21, Fcl_MTH_Fun: 34, Fcl_MTH_Joy: 35 };   // VRoid 表情順序
      const set = (n, v) => { mesh.morphTargetInfluences[IDX[n]] = v; };
      set('Fcl_MTH_Fun', 1); set('Fcl_BRW_Fun', 0.6); set('Fcl_EYE_Surprised', 0.6); set('Fcl_EYE_Spread', 0.3);
    }
    (isHair ? top : g).add(mesh);
  });
  const inner = new THREE.Group(); while (g.children.length) inner.add(g.children[0]);
  inner.position.set(ctr.x * s, -ctr.y * s + (window.__vroidY ?? 0.63), ctr.z * s + 0.02); inner.scale.setScalar(s); inner.rotation.y = Math.PI;   // VRM 0.x 臉朝 -Z
  g.add(inner);
  const tp = inner.getObjectByName('hairtop'); if (tp) { inner.remove(tp); tp.position.copy(inner.position); tp.scale.copy(inner.scale); tp.rotation.copy(inner.rotation); g.add(tp); }
  // 戴頭盔用：只留帽緣以下的頭髮（瀏海、鬢角、後頸），帽緣以上的整個去掉
  const T = window.__hairCut ?? 0.78, low = new THREE.Group(); low.name = 'hairlow'; low.visible = false; g.add(low);
  const htop = g.getObjectByName('hairtop'); htop.updateMatrix();
  htop.children.forEach(hm => {
    hm.updateMatrix(); const M = htop.matrix.clone().multiply(hm.matrix), a = hm.geometry.attributes.position, src = hm.geometry.index.array, keep = [], v = new THREE.Vector3();
    const ys = new Float32Array(a.count); for (let i = 0; i < a.count; i++) ys[i] = v.fromBufferAttribute(a, i).applyMatrix4(M).y;
    for (let i = 0; i < src.length; i += 3) if (Math.max(ys[src[i]], ys[src[i + 1]], ys[src[i + 2]]) < T) keep.push(src[i], src[i + 1], src[i + 2]);
    if (!keep.length) return;
    const ng = hm.geometry.clone(); ng.setIndex(keep); const m2 = new THREE.Mesh(ng, hm.material); m2.matrix.copy(M); m2.matrixAutoUpdate = false; low.add(m2);
  });
  // 脖子：頭往上提，中間補一段膚色脖子
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.5, 16), new THREE.MeshToonMaterial({ color: '#f6d9c8' }));
  neck.position.set(0, 0.05, 0.0); g.add(neck);
  return g;
}
