// Claude 版 v4：參考希望 Online 類 3D Q 版比例——臉短而圓潤、小下巴、厚瀏海蓋額頭、側髮包臉、柔和光影（原創）
import { drawMangaFace } from './mangaface.js';
export function geminiHead(THREE, key) {
  const ramp = (steps) => { const d = new Uint8Array(steps.length * 4); steps.forEach((v, i) => d.set([v, v, v, 255], i * 4)); const t = new THREE.DataTexture(d, steps.length, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
  const RAMP = ramp([200, 225, 245, 255]), RAMP_H = ramp([205, 240, 255]);
  const faceTex = new THREE.CanvasTexture(drawMangaFace(key === 'knight' ? { iris: '#3a7bd5', mood: 'brave' } : { iris: '#8a5bd0', mood: 'gentle', brow: '#6a5a8a' }));
  faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.anisotropy = 4;
  // 外框線：把幾何沿法線往外推一點，只畫背面、深色
  const outline = (mesh, w, col) => { return null;
    const geo = mesh.geometry.clone(), a = geo.attributes.position, n = geo.attributes.normal;
    for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i) + n.getX(i) * w, a.getY(i) + n.getY(i) * w, a.getZ(i) + n.getZ(i) * w);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, side: THREE.BackSide })); mesh.parent.add(m); return m;
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const C = V(0, 0.5, 0.02), R = 0.62;
  const P = key === 'knight'
    ? { hair: '#4aa6f5', dark: '#2f7ad6', light: '#b4e0ff' }
    : { hair: '#d6cef0', dark: '#aa9fd6', light: '#f6f3ff' };
  const g = new THREE.Group(); g.name = 'cutehead';
  const top = new THREE.Group(); top.name = 'hairtop'; g.add(top);

  // ── 臉型：球體逐頂點變形 → 寬顴骨、V 型尖下巴、飽滿後腦 ──
  // 漫畫立體臉型（以單位球座標雕塑）：寬圓頭頂、顴骨以下斜線收成 V 型尖下巴且下巴往前、
  // 正面略平、小尖鼻、鼻下微凹、臉頰微鼓、後腦飽滿、下顎底往後斜接脖子
  const shape = (p) => {
    let { x, y, z } = p.clone().divideScalar(R);
    const g = (dx, dy, sx, sy) => Math.exp(-((dx / sx) ** 2 + (dy / sy) ** 2));
    if (y >= 0) { x *= 1.04; z *= z > 0 ? 0.98 : 1.05; }
    else {
      const t = -y, k = t < 0.15 ? 0 : Math.pow((t - 0.15) / 0.85, 1.6);
      x *= 1.04 * (1 - 0.48 * k);
      z = z * (z > 0 ? 0.96 : 1 - 0.45 * t) + 0.2 * t * t;
      y *= 0.94;
    }
    if (z > 0.2) {
      const f = Math.min(1, (z - 0.2) / 0.3);
      z += f * 0.035 * g(x, y + 0.42, 0.05, 0.06);                                              // 很小的鼻尖
      z += f * 0.05 * (g(x - 0.4, y + 0.38, 0.22, 0.2) + g(x + 0.4, y + 0.38, 0.22, 0.2));    // 圓潤臉頰
    }
    p.set(x * R, y * R, z * R);
  };
  const headGeo = (r) => {
    const geo = new THREE.SphereGeometry(r, 64, 48), a = geo.attributes.position, v = V(0, 0, 0);
    for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).multiplyScalar(R / r); shape(v); v.multiplyScalar(r / R).add(C); a.setXYZ(i, v.x, v.y, v.z); }
    geo.computeVertexNormals(); return geo;
  };
  // 只保留符合條件的三角形（做臉部貼片、髮帽用）
  const keepTris = (geo, test) => {
    const a = geo.attributes.position, idx = geo.index.array, out = [], m = V(0, 0, 0);
    for (let i = 0; i < idx.length; i += 3) {
      m.set(0, 0, 0); for (let k = 0; k < 3; k++) m.add(V(a.getX(idx[i + k]), a.getY(idx[i + k]), a.getZ(idx[i + k])));
      m.multiplyScalar(1 / 3); if (test(m)) out.push(idx[i], idx[i + 1], idx[i + 2]);
    }
    geo.setIndex(out); return geo;
  };
  const skin = new THREE.MeshToonMaterial({ color: '#ffe0cc', gradientMap: RAMP });
  const headM = new THREE.Mesh(headGeo(R), skin); g.add(headM); outline(headM, 0.014, '#5a3a34');

  // 臉：正面平面投影貼圖，只留正面
  const FW = 1.12, FH = 1.12, EY = 0.37;
  const fg = keepTris(headGeo(R * 1.004), m => m.z > C.z + 0.25), fa = fg.attributes.position, uv = fg.attributes.uv;
  for (let i = 0; i < fa.count; i++) uv.setXY(i, fa.getX(i) / FW + 0.5, (fa.getY(i) - EY) / FH + 0.5);
  const faceTexC = faceTex;
  const face = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ map: faceTexC, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  face.renderOrder = 1; g.add(face);
  // 腮紅、耳朵
  [-1, 1].forEach(sd => {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), skin); ear.scale.set(0.5, 1, 0.75); ear.position.set(sd * 0.665, 0.42, -0.02); ear.rotation.z = sd * -0.15; g.add(ear); outline(ear, 0.012, '#5a3a34');
  });

  // ── 頭髮 ──
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: RAMP_H, side: THREE.DoubleSide });
  const capMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: RAMP_H, side: THREE.DoubleSide });
  const OL = key === 'knight' ? '#123a78' : '#4a3d78';
  const cDark = new THREE.Color(P.dark), cHair = new THREE.Color(P.hair), cLight = new THREE.Color(P.light);
  // 髮帽：放大的頭型，只留頭頂與後腦
  const capGeo = keepTris(headGeo(R * 1.07), m => {
    const y = m.y - C.y, z = m.z - C.z;
    return z > 0.25 ? y > 0.02 : z > -0.05 ? y > 0.22 - Math.min(1, Math.abs(m.x) / 0.62) * 0.36 : y > -0.32;
  });
  { const a = capGeo.attributes.position, col = []; for (let i = 0; i < a.count; i++) { const t = Math.max(0, Math.min(1, (a.getY(i) - C.y + 0.2) / 0.9)); const c = cDark.clone().lerp(cHair, t); if (t > 0.85) c.lerp(cLight, (t - 0.85) * 2); col.push(c.r, c.g, c.b); } capGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); }
  const capM = new THREE.Mesh(capGeo, capMat); top.add(capM); outline(capM, 0.014, OL);

  // 一撮髮束：沿二次貝茲曲線，菱形截面由粗變尖；n 是「扁」的方向（貼頭皮）
  const lock = (parent, p0, p1, p2, w0, flat = 0.45, seg = 7) => {
    const pos = [], col = [], idx = [], curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, p = curve.getPoint(t), T = curve.getTangent(t).normalize();
      let N = p.clone().sub(C).normalize(); N.sub(T.clone().multiplyScalar(N.dot(T))).normalize(); const B = T.clone().cross(N);
      const w = w0 * Math.pow(1 - t, 0.85) + 0.002, th = w * flat;
      [[B, w], [N, th], [B, -w], [N, -th]].forEach(([d, s]) => { const q = p.clone().addScaledVector(d, s); pos.push(q.x, q.y, q.z); });
      const c = t < 0.35 ? cDark.clone().lerp(cHair, t / 0.35) : cHair.clone().lerp(cLight, Math.max(0, (t - 0.55) / 0.45) * 0.6);
      for (let k = 0; k < 4; k++) { const cc = k === 1 ? c.clone().lerp(cLight, 0.25) : c; col.push(cc.r, cc.g, cc.b); }
    }
    for (let i = 0; i < seg; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4; idx.push(a, b, a + 4, b, b + 4, a + 4); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); parent.add(m); return m;
  };
  const S = (yaw, pitch, r) => C.clone().add(V(Math.sin(yaw) * Math.cos(pitch) * 1.06, Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch) * (Math.cos(yaw) > 0 ? 0.9 : 1.06)).multiplyScalar(r));

  if (key === 'knight') {
    // 大刺刺頭：往上、往右上衝，外圈往兩側炸開（照原圖不對稱）
    const spikes = [
      [0.15, 1.25, 1.0, 0.55, 0.4, 0.26], [-0.35, 1.05, 0.9, 0.25, 0.5, 0.25], [0.6, 1.0, 1.0, 0.75, 0.2, 0.25],
      [-0.85, 0.75, 0.85, -0.2, 0.55, 0.23], [1.05, 0.7, 0.95, 0.95, 0.05, 0.23], [-1.35, 0.45, 0.7, -0.55, 0.3, 0.2],
      [1.5, 0.45, 0.75, 0.9, -0.1, 0.2], [2.4, 0.75, 0.85, 0.5, 0.35, 0.25], [-2.4, 0.75, 0.8, -0.3, 0.45, 0.25],
      [3.14, 0.9, 0.85, 0.15, 0.55, 0.26], [3.14, 0.35, 0.65, 0.05, 0.1, 0.25], [2.0, 0.3, 0.6, 0.6, -0.2, 0.2], [-2.0, 0.3, 0.6, -0.55, -0.15, 0.2],
    ];
    spikes.forEach(([yaw, pitch, len, sx, sy, w]) => {
      const p0 = S(yaw, pitch, 0.52), out = p0.clone().sub(C).normalize(); len *= 0.72; w *= 1.35;
      const dir = out.clone().multiplyScalar(0.6).add(V(sx, 0.7 + sy, -0.12)).normalize();
      const p2 = p0.clone().addScaledVector(dir, len), p1 = p0.clone().addScaledVector(out, len * 0.45).addScaledVector(dir, len * 0.2);
      lock(top, p0, p1, p2, w, 0.5);
    });
    // 厚瀏海：蓋住額頭，尖端停在眼睛上方，往兩側撇
    [[-0.78, -0.12, 0.12], [-0.52, -0.08, 0.04], [-0.26, -0.04, -0.02], [0, 0.02, -0.04], [0.26, 0.06, -0.02], [0.52, 0.1, 0.04], [0.78, 0.14, 0.12]].forEach(([yaw, sx, endP], i) => {
      const p0 = S(yaw * 0.8, 0.95, 0.62), p1 = S(yaw, 0.45, 0.72), p2 = S(yaw + sx * 1.5, endP, 0.68);
      lock(g, p0, p1, p2, 0.2, 0.38);
    });
    // 側髮：蓋住耳朵、包住臉頰
    [-1, 1].forEach(sd => [[1.2, -0.45], [1.5, -0.55], [1.85, -0.4]].forEach(([yaw, endP]) => lock(g, S(sd * (yaw - 0.1), 0.6, 0.62), S(sd * (yaw + 0.05), 0.0, 0.76), S(sd * (yaw - 0.08), endP, 0.68), 0.2, 0.4)));
  } else {
    // 法師：柔順短髮（頂髮往前梳＋內彎側髮）、瀏海、呆毛
    for (let i = -3; i <= 3; i++) {
      const yaw = i * 0.24, p0 = S(yaw * 0.6, 1.05, 0.64), p1 = S(yaw, 0.45, 0.74), p2 = S(yaw * 1.05 + (i === 0 ? 0.08 : i * 0.02), -0.02 + Math.abs(i) * 0.05, 0.69);
      lock(g, p0, p1, p2, 0.19, 0.38);
    }
    [-1, 1].forEach(sd => [[1.15, -0.55], [1.45, -0.65], [1.8, -0.5]].forEach(([yaw, endP]) => {
      lock(g, S(sd * (yaw - 0.15), 0.8, 0.62), S(sd * yaw, 0.05, 0.77), S(sd * (yaw - 0.15), endP, 0.67), 0.21, 0.4);
    }));
    for (let i = 0; i < 7; i++) {   // 後腦髮尾
      const yaw = Math.PI + (i - 3) * 0.32; lock(top, S(yaw, 0.6, 0.66), S(yaw, 0.0, 0.76), S(yaw * 1.0, -0.4, 0.66), 0.17, 0.4);
    }
    lock(top, S(0.1, 1.3, 0.62), C.clone().add(V(0.1, 0.95, 0.25)), C.clone().add(V(0.28, 0.82, 0.32)), 0.06, 0.6, 9);   // 呆毛
  }
  g.scale.setScalar(1.0);
  return g;
}
