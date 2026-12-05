// Anime 3D head builder based strictly on gemini_knight.png & gemini_mage.png
// Pure ES module, zero imports. Exports geminiHead(THREE, key, faceTex).

export function geminiHead(THREE, key, faceTex) {
  const isKnight = key === 'knight';
  const root = new THREE.Group();
  root.name = 'cutehead';

  // Local head space (root is scaled by 1.08 at the end -> ~1.30 wide, ~1.35 tall)
  // Chin tip at y = -0.145, cranium top at y = 1.075, center around (0, 0.49, 0.02)
  const Y_MIN = -0.145;
  const Y_MAX = 1.075;
  const Z_CENTER = 0.02;

  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  // ---------- Parametric Sculpted Anime Boy Head Surface ----------
  // v in [0, 1] (chin tip -> skull crown), phi in [-PI, PI] (0 = +Z front, +PI/2 = +X viewer right)
  function sampleHeadPoint(v, phi) {
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    const absSin = Math.abs(sinP);
    const frontW = smoothstep(-0.12, 0.55, cosP);
    const backW = 1 - frontW;

    // 1. Vertical Y: clean anime chin tip at front-bottom, smooth slope up toward nape
    let y = lerp(Y_MIN, Y_MAX, v);
    const napeLift = backW * Math.pow(1 - smoothstep(0.0, 0.46, v), 1.3) * 0.24;
    const jawSlope = (1 - smoothstep(0.15, 0.85, cosP)) * frontW * Math.pow(1 - smoothstep(0.0, 0.36, v), 1.4) * 0.055;
    y += napeLift + jawSlope;

    // 2. X half-width profile:
    //    Wide forehead & cheekbones (v ~ 0.42..0.68), tapering crisply down into a V-shaped anime chin
    let rx;
    if (v <= 0.0005) {
      rx = 0;
    } else if (v < 0.22) {
      // Crisp V-taper chin-to-lower-jaw (clean anime angle, NOT a round sphere bottom)
      const t = v / 0.22;
      rx = 0.418 * Math.pow(t, 0.78);
    } else if (v < 0.44) {
      // Lower cheek -> cheekbone with gentle youthful curve
      const t = (v - 0.22) / 0.22;
      rx = lerp(0.418, 0.548, Math.pow(t, 0.72));
    } else if (v < 0.68) {
      // Cheekbone -> temple/forehead (widest clean zone)
      const t = (v - 0.44) / 0.24;
      rx = 0.548 + Math.sin(t * Math.PI) * 0.018 - t * 0.014;
    } else {
      // Cranium top dome
      const t = (v - 0.68) / 0.32;
      rx = 0.534 * Math.cos(t * Math.PI * 0.5);
    }

    const frontJawSlim = frontW * (1 - smoothstep(0.18, 0.48, v)) * 0.055;
    const xScale = rx * (1 - frontJawSlim);

    // 3. Z depth profile: smooth front profile + rounded back occiput
    let rzFront;
    if (v <= 0.0005) {
      rzFront = 0;
    } else if (v < 0.16) {
      const t = v / 0.16;
      rzFront = 0.345 * Math.pow(t, 0.66);
    } else if (v < 0.40) {
      const t = (v - 0.16) / 0.24;
      rzFront = lerp(0.345, 0.495, Math.pow(t, 0.78));
    } else if (v < 0.70) {
      const t = (v - 0.40) / 0.30;
      rzFront = 0.495 + Math.sin(t * Math.PI) * 0.026 - t * 0.024;
    } else {
      const t = (v - 0.70) / 0.30;
      rzFront = 0.471 * Math.cos(t * Math.PI * 0.5);
    }

    let rzBack;
    if (v <= 0.0005) {
      rzBack = 0;
    } else if (v < 0.25) {
      const t = v / 0.25;
      rzBack = 0.34 * Math.pow(t, 0.85);
    } else if (v < 0.68) {
      const t = (v - 0.25) / 0.43;
      rzBack = lerp(0.34, 0.555, Math.sin(t * Math.PI * 0.5));
    } else {
      const t = (v - 0.68) / 0.32;
      rzBack = 0.555 * Math.cos(t * Math.PI * 0.5);
    }

    // Superellipse shaping on front face: clean cheek plane & turn in 3/4 view
    const frontFlat = frontW * smoothstep(0.10, 0.30, v) * (1 - smoothstep(0.64, 0.88, v));
    const sx = Math.sign(sinP) * Math.pow(absSin, lerp(1.0, 0.88, frontFlat));
    const cz = Math.sign(cosP) * Math.pow(Math.abs(cosP), lerp(1.0, 0.92, frontFlat));

    let x = xScale * sx;
    let z = Z_CENTER + (cosP >= 0 ? rzFront * cz : rzBack * cz);

    // Subtle forward chin anchor (+0.105 keeps profile aligned cleanly without protruding)
    const chinOffset = (1 - smoothstep(0.0, 0.28, v)) * 0.105;
    z += chinOffset;

    // Delicate anime nose bump (invisible harsh shadow in front, cute nose profile in 3/4 & side)
    if (cosP > 0.78) {
      const nX = Math.exp(-Math.pow(x / 0.066, 2));
      const nY = Math.exp(-Math.pow((y - 0.205) / 0.052, 2));
      const nBridge = Math.exp(-Math.pow((y - 0.285) / 0.072, 2)) * 0.32;
      z += (nY * 0.030 + nBridge * 0.011) * nX;
    }

    if (absSin > 0.72) {
      const band = Math.exp(-Math.pow((v - 0.54) / 0.14, 2));
      x *= 1 - 0.02 * band;
    }

    if (v <= 0.0001) {
      x = 0;
      y = Y_MIN;
      z = Z_CENTER + 0.105;
    } else if (v >= 0.9999) {
      x = 0;
      y = Y_MAX;
      z = Z_CENTER - 0.035;
    }

    return new THREE.Vector3(x, y, z);
  }

  // ---------- 1. Custom Sculpted Head Mesh ----------
  function buildHeadMesh() {
    const segU = 48;
    const segV = 34;
    const positions = [];
    const colors = [];
    const indices = [];

    const cBase = new THREE.Color('#ffe3c9');
    const cChinWarm = new THREE.Color('#f8d2b8');
    const cHairShadow = new THREE.Color('#f7ceb3');

    for (let iv = 0; iv <= segV; iv++) {
      const rawV = iv / segV;
      const v = rawV < 0.32 ? Math.pow(rawV / 0.32, 1.12) * 0.32 : rawV;
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const phi = (u - 0.5) * Math.PI * 2;
        const p = sampleHeadPoint(v, phi);
        positions.push(p.x, p.y, p.z);

        const c = cBase.clone();
        const lowTint = 1 - smoothstep(-0.145, -0.04, p.y);
        c.lerp(cChinWarm, lowTint * 0.22);
        const topTint = smoothstep(0.56, 0.78, p.y) * smoothstep(-0.1, 0.5, p.z);
        c.lerp(cHairShadow, topTint * 0.22);
        colors.push(c.r, c.g, c.b);
      }
    }

    const row = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * row + iu;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        indices.push(a, b, d, a, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    // Subtle warm emissive lifts lower-chin shadow so skin stays clean & bright like anime cel art
    const mat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      emissive: '#ffd8ba',
      emissiveIntensity: 0.08,
      roughness: 0.88,
      metalness: 0.0
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'headmesh';
    return mesh;
  }

  // ---------- 2. Planar-Projected Face Overlay (faceTex: eyes, brows, nose, mouth) ----------
  function buildFaceOverlay() {
    const segU = 26;
    const segV = 22;
    const phiSpan = 1.06;
    const vStart = 0.04;
    const vEnd = 0.72;

    // Front planar projection tuned to original art:
    // Big expressive eyes slightly below head midpoint (y ~ 0.335), small nose & mouth in lower half
    const projW = 1.15;
    const projH = 1.05;
    const projCy = 0.335;

    const positions = [];
    const uvs = [];
    const indices = [];

    const grid = [];
    for (let iv = 0; iv <= segV; iv++) {
      const v = lerp(vStart, vEnd, iv / segV);
      const rArr = [];
      for (let iu = 0; iu <= segU; iu++) {
        const phi = lerp(-phiSpan, phiSpan, iu / segU);
        rArr.push(sampleHeadPoint(v, phi));
      }
      grid.push(rArr);
    }

    const tU = new THREE.Vector3();
    const tV = new THREE.Vector3();
    const nrm = new THREE.Vector3();

    for (let iv = 0; iv <= segV; iv++) {
      for (let iu = 0; iu <= segU; iu++) {
        const p = grid[iv][iu];
        const pL = grid[iv][Math.max(0, iu - 1)];
        const pR = grid[iv][Math.min(segU, iu + 1)];
        const pD = grid[Math.max(0, iv - 1)][iu];
        const pU = grid[Math.min(segV, iv + 1)][iu];
        tU.subVectors(pR, pL);
        tV.subVectors(pU, pD);
        nrm.crossVectors(tU, tV).normalize();

        positions.push(p.x + nrm.x * 0.004, p.y + nrm.y * 0.004, p.z + nrm.z * 0.004);

        const u = clamp(0.5 + p.x / projW, 0.002, 0.998);
        const vCoord = clamp(0.5 + (p.y - projCy) / projH, 0.002, 0.998);
        uvs.push(u, vCoord);
      }
    }

    const row = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * row + iu;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        indices.push(a, b, d, a, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      map: faceTex,
      transparent: true,
      alphaTest: 0.02,
      depthWrite: false,
      roughness: 0.65,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 2;
    mesh.name = 'faceoverlay';
    return mesh;
  }

  // ---------- 3. Cheek Blush (soft peach-pink glow + 3 diagonal anime strokes) ----------
  function buildBlushOverlay() {
    let tex = null;
    if (typeof document !== 'undefined') {
      const cv = document.createElement('canvas');
      cv.width = 128;
      cv.height = 64;
      const ctx = cv.getContext('2d');
      const grad = ctx.createRadialGradient(64, 32, 4, 64, 32, 54);
      grad.addColorStop(0, 'rgba(255, 134, 130, 0.42)');
      grad.addColorStop(0.55, 'rgba(255, 152, 146, 0.16)');
      grad.addColorStop(1, 'rgba(255, 152, 146, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 64);

      ctx.strokeStyle = 'rgba(220, 88, 88, 0.62)';
      ctx.lineWidth = 4.0;
      ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i++) {
        const cx = 64 + i * 16;
        ctx.beginPath();
        ctx.moveTo(cx - 5, 42);
        ctx.lineTo(cx + 6, 22);
        ctx.stroke();
      }
      tex = new THREE.CanvasTexture(cv);
      if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    }

    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: tex ? '#ffffff' : '#ff9ca8',
      transparent: true,
      opacity: tex ? 0.86 : 0.30,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3
    });

    [-1, 1].forEach(sd => {
      const segX = 4, segY = 3;
      const pos = [], uvs = [], idx = [];
      for (let iy = 0; iy <= segY; iy++) {
        const v = lerp(0.225, 0.305, iy / segY);
        for (let ix = 0; ix <= segX; ix++) {
          const u = ix / segX;
          const phi = sd * lerp(0.42, 0.84, u);
          const p = sampleHeadPoint(v, phi);
          const dir = new THREE.Vector3(p.x, p.y - 0.38, p.z - Z_CENTER).normalize();
          pos.push(p.x + dir.x * 0.0055, p.y + dir.y * 0.0055, p.z + dir.z * 0.0055);
          uvs.push(sd > 0 ? u : 1 - u, iy / segY);
        }
      }
      const r = segX + 1;
      for (let iy = 0; iy < segY; iy++) {
        for (let ix = 0; ix < segX; ix++) {
          const a = iy * r + ix, b = a + 1, c = a + r, d = c + 1;
          if (sd > 0) idx.push(a, b, d, a, d, c);
          else idx.push(a, d, b, a, c, d);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(idx);
      const m = new THREE.Mesh(g, mat);
      m.renderOrder = 3;
      group.add(m);
    });
    return group;
  }

  // ---------- 4. Sculpted Anime Ears ----------
  function buildEars() {
    const group = new THREE.Group();
    const earMat = new THREE.MeshStandardMaterial({
      color: '#fad6b9',
      emissive: '#ffd8ba',
      emissiveIntensity: 0.06,
      roughness: 0.86,
      metalness: 0
    });
    const innerMat = new THREE.MeshStandardMaterial({ color: '#e4a384', roughness: 0.9, metalness: 0 });

    const earGeo = new THREE.SphereGeometry(0.112, 12, 10);
    const ep = earGeo.attributes.position;
    for (let i = 0; i < ep.count; i++) {
      let x = ep.getX(i), y = ep.getY(i), z = ep.getZ(i);
      const yn = y / 0.112;
      const lobe = yn < 0 ? 1 + yn * 0.24 : 1 - yn * 0.04;
      x *= 0.60 * lobe;
      y *= 1.15;
      z *= 0.48;
      if (x > 0) z += x * 0.25;
      ep.setXYZ(i, x, y, z);
    }
    earGeo.computeVertexNormals();

    const innerGeo = new THREE.SphereGeometry(0.064, 10, 8);
    innerGeo.scale(0.42, 0.92, 0.32);

    [-1, 1].forEach(sd => {
      const eg = new THREE.Group();
      const outer = new THREE.Mesh(earGeo, earMat);
      if (sd < 0) outer.scale.x = -1;
      eg.add(outer);
      const inner = new THREE.Mesh(innerGeo, innerMat);
      inner.position.set(sd * 0.015, -0.008, 0.032);
      eg.add(inner);
      eg.position.set(sd * 0.535, 0.285, -0.015);
      eg.rotation.set(0.05, -sd * 0.30, -sd * 0.15);
      group.add(eg);
    });
    return group;
  }

  // ---------- 5. Anime Hair System (Curved Ridged Strands + Cel Highlight/Shadow) ----------
  const hairMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: isKnight ? 0.58 : 0.50,
    metalness: 0.0
  });

  const PAL = isKnight
    ? {
        hi: new THREE.Color('#c8f2ff'),
        base: new THREE.Color('#57befa'),
        mid: new THREE.Color('#2480d4'),
        deep: new THREE.Color('#134e9c')
      }
    : {
        hi: new THREE.Color('#ffffff'),
        base: new THREE.Color('#e3dcf8'),
        mid: new THREE.Color('#b6a9de'),
        deep: new THREE.Color('#8072b2')
      };

  function makeStrandGeo(pts, w0, th0, opts = {}) {
    const segs = opts.segs || 8;
    const radial = 6;
    const rootPinch = opts.rootPinch !== undefined ? opts.rootPinch : 0.85;
    const tipPower = opts.tipPower !== undefined ? opts.tipPower : 0.80;
    const ridge = opts.ridge !== undefined ? opts.ridge : 1.14;
    const shade = opts.shade || 0;
    const rootShade = opts.rootShade !== undefined ? opts.rootShade : 0.34;
    const hiPos = opts.highlightAt !== undefined ? opts.highlightAt : 0.38;
    const hiStrength = opts.hiStrength !== undefined ? opts.hiStrength : 0.88;
    const twist = opts.twist || 0;

    const vPts = pts.map(p => new THREE.Vector3(p[0], p[1], p[2]));
    const curve = new THREE.CatmullRomCurve3(vPts, false, 'centripetal', 0.5);
    const headCenter = new THREE.Vector3(0, 0.46, -0.02);
    const hint = opts.outwardHint ? new THREE.Vector3(...opts.outwardHint).normalize() : null;

    const prof = [
      [0, ridge],
      [0.84, 0.34],
      [0.98, -0.34],
      [0, -0.76],
      [-0.98, -0.34],
      [-0.84, 0.34]
    ];

    const positions = [];
    const colors = [];
    const indices = [];

    const prevN = new THREE.Vector3();
    const tmpT = new THREE.Vector3();
    const tmpN = new THREE.Vector3();
    const tmpB = new THREE.Vector3();
    const col = new THREE.Color();

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = curve.getPoint(t);
      curve.getTangent(t, tmpT).normalize();

      if (hint) {
        tmpN.copy(hint);
      } else {
        tmpN.subVectors(p, headCenter);
        if (tmpN.lengthSq() < 1e-4) tmpN.set(0, 1, 0);
        tmpN.normalize();
      }
      tmpN.addScaledVector(tmpT, -tmpN.dot(tmpT));
      if (tmpN.lengthSq() < 1e-4) tmpN.set(0, 0, 1).addScaledVector(tmpT, -tmpT.z);
      tmpN.normalize();
      if (i > 0 && tmpN.dot(prevN) < 0) tmpN.negate();
      prevN.copy(tmpN);
      tmpB.crossVectors(tmpT, tmpN).normalize();

      if (twist !== 0) {
        const ang = twist * t;
        const cA = Math.cos(ang), sA = Math.sin(ang);
        const nX = tmpN.clone().multiplyScalar(cA).addScaledVector(tmpB, sA);
        const bX = tmpB.clone().multiplyScalar(cA).addScaledVector(tmpN, -sA);
        tmpN.copy(nX);
        tmpB.copy(bX);
      }

      const rootEnv = lerp(rootPinch, 1.0, smoothstep(0.0, 0.22, t));
      const tipEnv = t > 0.99 ? 0.0 : Math.pow(Math.max(0, 1 - t), tipPower);
      const w = w0 * rootEnv * tipEnv;
      const th = th0 * rootEnv * (t > 0.99 ? 0.0 : Math.pow(Math.max(0, 1 - t), tipPower * 0.9));

      const rootDark = 1 - smoothstep(0.0, 0.22, t);
      const hiBand = Math.exp(-Math.pow((t - hiPos) / 0.17, 2));
      const tipTone = smoothstep(0.55, 1.0, t);

      for (let j = 0; j < radial; j++) {
        const px = prof[j][0] * w;
        const py = prof[j][1] * th;
        positions.push(
          p.x + tmpB.x * px + tmpN.x * py,
          p.y + tmpB.y * px + tmpN.y * py,
          p.z + tmpB.z * px + tmpN.z * py
        );

        const innerFace = prof[j][1] < 0 ? 1 : 0;
        const ridgeFace = j === 0 ? 1 : 0;

        col.copy(PAL.base);
        if (shade > 0) col.lerp(PAL.mid, shade * 0.78);
        col.lerp(PAL.deep, rootDark * (rootShade + shade * 0.30));
        if (innerFace) col.lerp(PAL.deep, 0.45);
        if (!innerFace && shade < 0.75) {
          col.lerp(PAL.hi, hiBand * hiStrength * (ridgeFace ? 0.95 : 0.60) * (1 - shade * 0.55));
        }
        col.lerp(PAL.mid, tipTone * (isKnight ? 0.36 : 0.22));
        colors.push(col.r, col.g, col.b);
      }
    }

    for (let i = 0; i < segs; i++) {
      const r0 = i * radial, r1 = (i + 1) * radial;
      for (let j = 0; j < radial; j++) {
        const jn = (j + 1) % radial;
        indices.push(r0 + j, r1 + j, r1 + jn, r0 + j, r1 + jn, r0 + jn);
      }
    }

    const rCenterIdx = positions.length / 3;
    const p0 = vPts[0];
    positions.push(p0.x, p0.y, p0.z);
    colors.push(PAL.mid.r, PAL.mid.g, PAL.mid.b);
    for (let j = 0; j < radial; j++) {
      indices.push(rCenterIdx, (j + 1) % radial, j);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  function mergeGeos(geos) {
    let totalV = 0, totalI = 0;
    for (const g of geos) {
      totalV += g.attributes.position.count;
      totalI += g.index ? g.index.count : g.attributes.position.count;
    }
    const pos = new Float32Array(totalV * 3);
    const nrm = new Float32Array(totalV * 3);
    const col = new Float32Array(totalV * 3);
    const idx = new Uint32Array(totalI);
    let vOff = 0, iOff = 0;
    for (const g of geos) {
      pos.set(g.attributes.position.array, vOff * 3);
      nrm.set(g.attributes.normal.array, vOff * 3);
      col.set(g.attributes.color.array, vOff * 3);
      const vc = g.attributes.position.count;
      if (g.index) {
        const gi = g.index.array;
        for (let k = 0; k < gi.length; k++) idx[iOff + k] = gi[k] + vOff;
        iOff += gi.length;
      } else {
        for (let k = 0; k < vc; k++) idx[iOff + k] = vOff + k;
        iOff += vc;
      }
      vOff += vc;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    return out;
  }

  // Smooth sculpted hair shell conformal to custom head mesh
  function buildHairShellGeo(opts) {
    const segU = opts.segU || 40;
    const segV = opts.segV || 18;
    const { vFrontMin, vSideMin, vBackMin, thickTop, thickSide, thickBack, hiY, crownBoost = 0 } = opts;
    const positions = [];
    const colors = [];
    const indices = [];
    const col = new THREE.Color();

    for (let iv = 0; iv <= segV; iv++) {
      const tv = iv / segV;
      for (let iu = 0; iu <= segU; iu++) {
        const tu = iu / segU;
        const phi = (tu - 0.5) * Math.PI * 2;
        const sinP = Math.sin(phi), cosP = Math.cos(phi);
        const frontW = smoothstep(-0.1, 0.65, cosP);
        const backW = smoothstep(0.1, -0.65, cosP);
        const sideW = clamp(1 - frontW - backW, 0, 1);

        let vMin = vFrontMin * frontW + vSideMin * sideW + vBackMin * backW;
        if (opts.scallop && backW + sideW > 0.2) {
          vMin += Math.sin(phi * 7) * 0.024 * (backW + sideW * 0.7);
        }
        const v = lerp(vMin, 1.0, tv);
        const p = sampleHeadPoint(v, phi);

        // Flush hairline edge taper (0 at front rim for knight -> zero horizontal cap ridge!)
        const edgeTaper = smoothstep(0.0, 0.22, tv);
        const minEdge = opts.flushFrontEdge ? lerp(0.45, 0.08, frontW) : 0.42;
        let off = (thickTop * smoothstep(0.55, 1.0, v) +
          thickSide * sideW * (1 - smoothstep(0.65, 1.0, v)) +
          thickBack * backW * (1 - smoothstep(0.65, 1.0, v)) +
          (opts.thickFront || thickTop) * frontW * (1 - smoothstep(0.65, 1.0, v)));
        off *= (minEdge + (1 - minEdge) * edgeTaper);

        // For mage: keep radius cleanly snug at circlet height (y ~ 0.755) + round out upper dome shoulders
        if (opts.circletPinch) {
          const bandW = Math.exp(-Math.pow((p.y - 0.755) / 0.095, 2)) * (0.4 + 0.6 * frontW);
          off *= (1 - 0.36 * bandW);
        }
        if (opts.roundCrown) {
          const shoulderW = Math.exp(-Math.pow((v - 0.84) / 0.11, 2));
          off += shoulderW * opts.roundCrown;
        }

        const dir = new THREE.Vector3(p.x, (p.y - 0.44) * 0.9, p.z - Z_CENTER);
        if (dir.lengthSq() < 1e-5) dir.set(0, 1, 0);
        dir.normalize();

        let x = p.x + dir.x * off;
        let y = p.y + dir.y * off + crownBoost * Math.pow(smoothstep(0.65, 1.0, v), 1.4);
        let z = p.z + dir.z * off;

        if (opts.bobFlare) {
          const flareBand = Math.exp(-Math.pow((v - 0.45) / 0.18, 2)) * (sideW * 1.0 + backW * 0.7);
          x += Math.sign(sinP) * Math.abs(sinP) * flareBand * opts.bobFlare;
          z -= backW * flareBand * opts.bobFlare * 0.75;
        }

        positions.push(x, y, z);

        col.copy(PAL.base);
        const hiWave = hiY + Math.sin(phi * 3.0 + 0.4) * 0.025;
        const hi = Math.exp(-Math.pow((y - hiWave) / 0.10, 2)) * (0.35 + 0.65 * smoothstep(-0.35, 0.65, cosP));
        col.lerp(PAL.hi, hi * (isKnight ? 0.65 : 0.70));

        const lowShade = (1 - smoothstep(0.22, 0.56, y)) * (0.35 + 0.65 * (backW + sideW * 0.5));
        col.lerp(PAL.deep, lowShade * 0.75);

        const midShade = (1 - smoothstep(0.45, 0.76, y)) * (0.22 + 0.35 * backW);
        col.lerp(PAL.mid, midShade * 0.42);

        const whorlShade = smoothstep(0.95, 1.12, y);
        col.lerp(PAL.mid, whorlShade * 0.28);

        colors.push(col.r, col.g, col.b);
      }
    }

    const row = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * row + iu, b = a + 1, c = a + row, d = c + 1;
        indices.push(a, b, d, a, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  // ---------- Build Character Hair ----------
  const hairTopGroup = new THREE.Group();
  hairTopGroup.name = 'hairtop';
  const topGeos = [];
  const frontGeos = [];

  const addTop = (pts, w, th, opts) => topGeos.push(makeStrandGeo(pts, w, th, opts));
  const addFront = (pts, w, th, opts) => frontGeos.push(makeStrandGeo(pts, w, th, opts));

  if (isKnight) {
    // =========================================================================
    // KNIGHT — Bold sky-blue spiky anime boy hair sweeping UP & UPPER-RIGHT (+X)
    // Seamless strands from crown into bangs; strictly modeled after gemini_knight.png
    // =========================================================================

    // Slim inner scalp base inside hairtop (thin in front so sculpted strands define the entire silhouette—zero swim-cap ridge!)
    topGeos.push(buildHairShellGeo({
      vFrontMin: 0.62,
      vSideMin: 0.40,
      vBackMin: 0.14,
      thickTop: 0.050,
      thickFront: 0.016,
      thickSide: 0.052,
      thickBack: 0.068,
      hiY: 0.96,
      crownBoost: 0.025,
      flushFrontEdge: true
    }));

    // --- A. LAYERED ANIME BANGS (outside hairtop; roots tucked cleanly inside helmet r<=0.56, y<=0.74) ---
    // 1. Center iconic wide main bang curving right-down between the eyebrows
    addFront([
      [-0.08, 0.76, 0.42],
      [-0.05, 0.63, 0.550],
      [0.00, 0.505, 0.572],
      [0.085, 0.40, 0.535]
    ], 0.165, 0.048, { segs: 8, rootPinch: 0.96, rootShade: 0.12, highlightAt: 0.36, outwardHint: [0.06, 0.18, 1] });

    // 2. Center-left fine companion spike (leaves crisp brow glimpse on left like original!)
    addFront([
      [-0.17, 0.75, 0.40],
      [-0.17, 0.63, 0.532],
      [-0.13, 0.53, 0.548],
      [-0.075, 0.465, 0.525]
    ], 0.105, 0.036, { segs: 7, rootPinch: 0.94, rootShade: 0.14, shade: 0.18, highlightAt: 0.40, outwardHint: [-0.20, 0.18, 0.96] });

    // 3. Left forehead sweeping bang framing outer left brow (opens small clean gap over left inner brow)
    addFront([
      [-0.33, 0.73, 0.34],
      [-0.39, 0.60, 0.458],
      [-0.41, 0.485, 0.475],
      [-0.37, 0.415, 0.455]
    ], 0.135, 0.044, { segs: 7, rootPinch: 0.95, rootShade: 0.14, highlightAt: 0.38, outwardHint: [-0.52, 0.15, 0.85] });

    // 4. Far-left temple bang blending into sideburn
    addFront([
      [-0.42, 0.69, 0.25],
      [-0.50, 0.55, 0.345],
      [-0.525, 0.42, 0.355],
      [-0.49, 0.31, 0.332]
    ], 0.120, 0.038, { segs: 7, rootPinch: 0.92, rootShade: 0.20, shade: 0.26, highlightAt: 0.42, outwardHint: [-0.78, 0.1, 0.62] });

    // 5. Right-center sweeping bang angling right-down across right brow
    addFront([
      [0.08, 0.76, 0.41],
      [0.18, 0.63, 0.535],
      [0.27, 0.515, 0.538],
      [0.34, 0.43, 0.495]
    ], 0.150, 0.046, { segs: 8, rootPinch: 0.96, rootShade: 0.12, highlightAt: 0.36, outwardHint: [0.34, 0.18, 0.94] });

    // 6. Outer-right forehead bang curving cleanly over right temple
    addFront([
      [0.24, 0.73, 0.36],
      [0.36, 0.61, 0.462],
      [0.45, 0.49, 0.450],
      [0.49, 0.395, 0.408]
    ], 0.140, 0.044, { segs: 7, rootPinch: 0.95, rootShade: 0.16, shade: 0.14, highlightAt: 0.38, outwardHint: [0.64, 0.14, 0.76] });

    // 7. Far-right temple bang
    addFront([
      [0.37, 0.68, 0.28],
      [0.48, 0.55, 0.350],
      [0.54, 0.43, 0.335],
      [0.54, 0.32, 0.298]
    ], 0.118, 0.038, { segs: 7, rootPinch: 0.90, shade: 0.38, highlightAt: 0.42, outwardHint: [0.84, 0.08, 0.54] });

    // 8. Dark inner forehead shadow fringe right behind bangs (clean helmet transition)
    [-0.32, -0.13, 0.07, 0.27].forEach((bx) => {
      const bz = Math.sqrt(Math.max(0.08, 0.50 * 0.50 - bx * bx));
      addFront([
        [bx, 0.74, bz * 0.84],
        [bx * 1.07, 0.63, bz * 1.01],
        [bx * 1.11, 0.54, bz * 1.01]
      ], 0.125, 0.022, { segs: 5, rootPinch: 1.0, shade: 0.85, outwardHint: [bx, 0.15, bz] });
    });

    // --- B. CHEEK SIDEBURNS (outside hairtop, tucked inside helmet cheekguards) ---
    [-1, 1].forEach(sd => {
      addFront([
        [sd * 0.46, 0.62, 0.18],
        [sd * 0.545, 0.47, 0.22],
        [sd * 0.540, 0.33, 0.21],
        [sd * 0.495, 0.21, 0.19]
      ], 0.080, 0.032, { segs: 7, shade: 0.22, outwardHint: [sd * 0.9, 0, 0.42] });

      addFront([
        [sd * 0.49, 0.56, 0.06],
        [sd * 0.560, 0.41, 0.09],
        [sd * 0.545, 0.26, 0.08],
        [sd * 0.500, 0.15, 0.07]
      ], 0.068, 0.028, { segs: 6, shade: 0.65, outwardHint: [sd, 0, 0.15] });
    });

    // --- C. HERO CONTINUOUS CROWN-TO-BANGS STRANDS (inside hairtop -> unified anime bangs flowing directly from crown!) ---
    // Sculpted over the thin inner scalp so front crown reads as real layered anime locks, NOT a horizontal band!
    addTop([
      [-0.10, 1.08, 0.08],
      [-0.10, 0.93, 0.37],
      [-0.06, 0.74, 0.535],
      [0.00, 0.55, 0.585],
      [0.075, 0.415, 0.545]
    ], 0.195, 0.065, { segs: 10, rootPinch: 1.0, rootShade: 0.08, highlightAt: 0.46, hiStrength: 0.95, outwardHint: [-0.04, 0.34, 0.94] });

    addTop([
      [-0.22, 1.05, 0.08],
      [-0.24, 0.89, 0.35],
      [-0.22, 0.71, 0.505],
      [-0.16, 0.55, 0.552],
      [-0.09, 0.465, 0.532]
    ], 0.155, 0.056, { segs: 9, rootPinch: 1.0, rootShade: 0.10, shade: 0.10, highlightAt: 0.44, hiStrength: 0.92, outwardHint: [-0.26, 0.34, 0.90] });

    addTop([
      [0.08, 1.07, 0.08],
      [0.16, 0.91, 0.37],
      [0.23, 0.73, 0.515],
      [0.29, 0.55, 0.542],
      [0.34, 0.435, 0.505]
    ], 0.190, 0.064, { segs: 10, rootPinch: 1.0, rootShade: 0.08, highlightAt: 0.45, hiStrength: 0.95, outwardHint: [0.30, 0.34, 0.88] });

    addTop([
      [-0.32, 0.98, 0.08],
      [-0.39, 0.82, 0.33],
      [-0.43, 0.64, 0.455],
      [-0.42, 0.46, 0.475]
    ], 0.175, 0.060, { segs: 8, rootPinch: 1.0, rootShade: 0.12, highlightAt: 0.46, hiStrength: 0.90, outwardHint: [-0.55, 0.32, 0.76] });

    addTop([
      [0.24, 1.00, 0.08],
      [0.36, 0.84, 0.31],
      [0.44, 0.66, 0.435],
      [0.48, 0.46, 0.445]
    ], 0.180, 0.062, { segs: 8, rootPinch: 1.0, rootShade: 0.12, highlightAt: 0.46, hiStrength: 0.90, outwardHint: [0.60, 0.32, 0.72] });

    // --- D. UNIFIED WAVE-LIKE SWEEPING CROWN & UPPER-RIGHT SPIKES (matching gemini_knight.png!) ---
    // 1. Sweeping hero central crest arching smoothly from upper-left across top into sharp upper-right tip
    addTop([
      [-0.30, 0.98, 0.10],
      [-0.10, 1.18, 0.06],
      [0.18, 1.29, -0.01],
      [0.48, 1.36, -0.06]
    ], 0.34, 0.150, { segs: 9, rootPinch: 1.0, rootShade: 0.06, highlightAt: 0.38, hiStrength: 0.96, outwardHint: [-0.05, 0.92, 0.38] });

    // 2. Massive upper-right hero wing spike (strongest diagonal silhouette in gemini_knight.png)
    addTop([
      [0.06, 0.92, 0.08],
      [0.38, 1.06, 0.03],
      [0.70, 1.16, -0.03],
      [0.95, 1.28, -0.08]
    ], 0.31, 0.132, { segs: 9, rootPinch: 1.0, rootShade: 0.08, highlightAt: 0.42, hiStrength: 0.92, outwardHint: [0.35, 0.82, 0.45] });

    // 3. Mid-right bold layered spike curving outward & slightly up
    addTop([
      [0.26, 0.78, 0.08],
      [0.56, 0.84, 0.04],
      [0.82, 0.91, -0.03],
      [1.02, 0.99, -0.09]
    ], 0.26, 0.108, { segs: 8, rootPinch: 0.96, shade: 0.14, highlightAt: 0.42, outwardHint: [0.68, 0.48, 0.55] });

    // 4. Lower-right spike fanning right
    addTop([
      [0.36, 0.64, 0.06],
      [0.62, 0.66, 0.02],
      [0.80, 0.71, -0.05],
      [0.93, 0.77, -0.10]
    ], 0.20, 0.085, { segs: 7, rootPinch: 0.95, shade: 0.34, highlightAt: 0.42, outwardHint: [0.85, 0.22, 0.48] });

    // 5. Right cheek-level outer tucked spike
    addTop([
      [0.42, 0.54, 0.08],
      [0.60, 0.48, 0.06],
      [0.72, 0.43, -0.01],
      [0.78, 0.39, -0.07]
    ], 0.155, 0.068, { segs: 7, shade: 0.50, outwardHint: [0.92, 0.0, 0.38] });

    // 6. Upper-left compact curved crest (blends tightly into central wave)
    addTop([
      [-0.18, 0.98, 0.10],
      [-0.32, 1.12, 0.06],
      [-0.35, 1.24, 0.00],
      [-0.22, 1.32, -0.04]
    ], 0.24, 0.102, { segs: 8, rootPinch: 1.0, rootShade: 0.08, highlightAt: 0.44, outwardHint: [-0.36, 0.82, 0.42] });

    addTop([
      [-0.34, 0.88, 0.10],
      [-0.50, 0.97, 0.05],
      [-0.62, 0.98, -0.01],
      [-0.70, 0.94, -0.06]
    ], 0.19, 0.082, { segs: 8, rootPinch: 0.96, highlightAt: 0.42, outwardHint: [-0.72, 0.54, 0.42] });

    // 7. Left cascading curved spikes — tighter & more downward-swept hugging the left cheek like gemini_knight.png!
    addTop([
      [-0.38, 0.78, 0.15],
      [-0.58, 0.74, 0.12],
      [-0.72, 0.60, 0.05],
      [-0.78, 0.44, -0.02]
    ], 0.20, 0.084, { segs: 8, rootPinch: 0.96, highlightAt: 0.42, outwardHint: [-0.85, 0.25, 0.46] });

    addTop([
      [-0.42, 0.66, 0.13],
      [-0.60, 0.56, 0.10],
      [-0.70, 0.42, 0.04],
      [-0.74, 0.28, -0.03]
    ], 0.17, 0.072, { segs: 7, rootPinch: 0.94, shade: 0.24, highlightAt: 0.42, outwardHint: [-0.90, 0.08, 0.42] });

    addTop([
      [-0.44, 0.54, 0.10],
      [-0.58, 0.42, 0.06],
      [-0.64, 0.29, 0.01],
      [-0.65, 0.18, -0.03]
    ], 0.135, 0.058, { segs: 7, shade: 0.52, outwardHint: [-0.94, -0.1, 0.30] });

    // --- E. BACK & SIDE-BACK FULL 3D SPIKES ---
    const backSpikes = [
      [[0.0, 0.96, -0.12], [0.16, 1.12, -0.32], [0.34, 1.18, -0.50], [0.52, 1.18, -0.64], 0.26, 0.11, 0.12],
      [[-0.22, 0.94, -0.14], [-0.34, 1.08, -0.34], [-0.40, 1.12, -0.52], [-0.38, 1.08, -0.66], 0.24, 0.10, 0.18],
      [[0.34, 0.82, -0.14], [0.56, 0.88, -0.32], [0.74, 0.90, -0.48], [0.86, 0.90, -0.60], 0.23, 0.095, 0.24],
      [[0.42, 0.62, -0.20], [0.62, 0.60, -0.38], [0.74, 0.55, -0.52], [0.80, 0.48, -0.62], 0.19, 0.08, 0.44],
      [[0.32, 0.42, -0.30], [0.46, 0.33, -0.46], [0.54, 0.23, -0.54], [0.56, 0.14, -0.58], 0.15, 0.062, 0.72],
      [[-0.34, 0.80, -0.14], [-0.56, 0.82, -0.34], [-0.72, 0.76, -0.48], [-0.80, 0.68, -0.58], 0.22, 0.09, 0.26],
      [[-0.42, 0.60, -0.20], [-0.60, 0.53, -0.38], [-0.70, 0.44, -0.50], [-0.74, 0.34, -0.58], 0.18, 0.075, 0.48],
      [[-0.32, 0.40, -0.30], [-0.44, 0.31, -0.44], [-0.50, 0.21, -0.52], [-0.50, 0.12, -0.54], 0.14, 0.058, 0.74],
      [[0.02, 0.80, -0.34], [0.06, 0.82, -0.56], [0.12, 0.78, -0.72], [0.16, 0.70, -0.82], 0.25, 0.10, 0.30],
      [[-0.14, 0.62, -0.38], [-0.18, 0.56, -0.58], [-0.20, 0.46, -0.68], [-0.18, 0.34, -0.72], 0.21, 0.085, 0.54],
      [[0.18, 0.60, -0.38], [0.24, 0.52, -0.56], [0.28, 0.42, -0.66], [0.28, 0.30, -0.70], 0.21, 0.085, 0.54],
      [[0.0, 0.42, -0.42], [0.0, 0.28, -0.54], [0.0, 0.15, -0.58], [0.0, 0.04, -0.54], 0.18, 0.065, 0.82],
      [[-0.18, 0.38, -0.38], [-0.22, 0.24, -0.50], [-0.22, 0.12, -0.52], [-0.20, 0.02, -0.48], 0.14, 0.055, 0.84],
      [[0.18, 0.38, -0.38], [0.22, 0.24, -0.50], [0.22, 0.12, -0.52], [0.20, 0.02, -0.48], 0.14, 0.055, 0.84]
    ];
    for (const [p0, p1, p2, p3, w, th, sh] of backSpikes) {
      addTop([p0, p1, p2, p3], w, th, { segs: 7, rootPinch: 0.95, shade: sh, highlightAt: 0.42 });
    }

  } else {
    // =========================================================================
    // MAGE — Soft rounded silver-lavender short bob with bangs, side locks & ahoge
    // Strictly modeled after gemini_mage.png; cleanly fitted under winged circlet
    // =========================================================================

    // Smooth, softly rounded crown & bob shell (rounder upper shoulders, no egg-point!)
    topGeos.push(buildHairShellGeo({
      segU: 44,
      segV: 22,
      vFrontMin: 0.55,
      vSideMin: 0.34,
      vBackMin: 0.14,
      thickTop: 0.058,
      thickFront: 0.044,
      thickSide: 0.068,
      thickBack: 0.072,
      hiY: 0.91,
      crownBoost: 0.015,
      roundCrown: 0.055,
      circletPinch: true,
      bobFlare: 0.055,
      scallop: true
    }));

    // --- A. SILKY FEATHERED BANGS (outside hairtop; roots snugly under circlet band) ---
    // Iconic central inward-curving V-bang extending cleanly to between the eyebrows (like gemini_mage.png!)
    addFront([
      [-0.10, 0.76, 0.43],
      [-0.08, 0.64, 0.538],
      [-0.025, 0.515, 0.558],
      [0.055, 0.405, 0.528]
    ], 0.132, 0.035, { segs: 8, rootPinch: 0.96, rootShade: 0.16, highlightAt: 0.36, outwardHint: [-0.05, 0.15, 1] });

    addFront([
      [0.10, 0.76, 0.43],
      [0.12, 0.64, 0.538],
      [0.105, 0.525, 0.554],
      [0.05, 0.435, 0.528]
    ], 0.110, 0.031, { segs: 7, rootPinch: 0.96, rootShade: 0.18, shade: 0.15, highlightAt: 0.38, outwardHint: [0.12, 0.15, 1] });

    // Soft inner-left & inner-right bangs framing brows
    addFront([
      [-0.22, 0.75, 0.40],
      [-0.26, 0.63, 0.506],
      [-0.27, 0.52, 0.524],
      [-0.22, 0.435, 0.504]
    ], 0.128, 0.033, { segs: 7, rootPinch: 0.96, rootShade: 0.16, highlightAt: 0.38, outwardHint: [-0.34, 0.12, 0.94] });

    addFront([
      [0.22, 0.75, 0.40],
      [0.27, 0.63, 0.506],
      [0.29, 0.52, 0.524],
      [0.24, 0.435, 0.504]
    ], 0.128, 0.033, { segs: 7, rootPinch: 0.96, rootShade: 0.16, highlightAt: 0.38, outwardHint: [0.34, 0.12, 0.94] });

    // Outer temple bangs
    addFront([
      [-0.34, 0.73, 0.34],
      [-0.41, 0.60, 0.436],
      [-0.44, 0.485, 0.450],
      [-0.42, 0.40, 0.432]
    ], 0.122, 0.032, { segs: 7, rootPinch: 0.95, rootShade: 0.18, shade: 0.12, highlightAt: 0.40, outwardHint: [-0.60, 0.1, 0.80] });

    addFront([
      [0.34, 0.73, 0.34],
      [0.41, 0.60, 0.436],
      [0.44, 0.485, 0.450],
      [0.42, 0.40, 0.432]
    ], 0.122, 0.032, { segs: 7, rootPinch: 0.95, rootShade: 0.18, shade: 0.12, highlightAt: 0.40, outwardHint: [0.60, 0.1, 0.80] });

    // Soft under-bang lavender fill right below circlet -> zero forehead skin exposed under band
    [-0.26, -0.10, 0.08, 0.26].forEach((bx) => {
      const bz = Math.sqrt(Math.max(0.08, 0.52 * 0.52 - bx * bx));
      addFront([
        [bx, 0.77, bz * 0.88],
        [bx * 1.04, 0.66, bz * 0.99],
        [bx * 1.06, 0.55, bz * 0.99]
      ], 0.13, 0.022, { segs: 5, rootPinch: 1.0, rootShade: 0.25, shade: 0.55, outwardHint: [bx, 0.1, bz] });
    });

    // --- B. SILKY SIDE BOB LOCKS & DELICATE CHEEK/NECK WISPS ---
    [-1, 1].forEach(sd => {
      addFront([
        [sd * 0.43, 0.70, 0.24],
        [sd * 0.53, 0.54, 0.29],
        [sd * 0.545, 0.38, 0.27],
        [sd * 0.50, 0.23, 0.23]
      ], 0.105, 0.032, { segs: 8, rootPinch: 0.92, shade: 0.14, highlightAt: 0.42, outwardHint: [sd * 0.84, 0, 0.54] });

      addFront([
        [sd * 0.48, 0.70, 0.10],
        [sd * 0.64, 0.55, 0.11],
        [sd * 0.67, 0.39, 0.07],
        [sd * 0.60, 0.26, 0.03]
      ], 0.155, 0.048, { segs: 8, rootPinch: 0.95, highlightAt: 0.40, outwardHint: [sd * 0.96, 0.04, 0.26] });

      addFront([
        [sd * 0.48, 0.66, -0.04],
        [sd * 0.66, 0.52, -0.06],
        [sd * 0.70, 0.37, -0.10],
        [sd * (sd < 0 ? 0.72 : 0.74), 0.29, -0.14]
      ], 0.135, 0.042, { segs: 8, shade: 0.16, highlightAt: 0.44, outwardHint: [sd, 0.05, -0.15] });

      addFront([
        [sd * 0.45, 0.38, -0.14],
        [sd * 0.53, 0.24, -0.12],
        [sd * 0.52, 0.13, -0.08],
        [sd * 0.46, 0.06, -0.04]
      ], 0.072, 0.024, { segs: 6, shade: 0.66, outwardHint: [sd * 0.9, -0.1, -0.3] });
    });

    // Iconic playful left-side upward-flicked wisp (viewer's left -X in gemini_mage.png!)
    addFront([
      [-0.46, 0.73, 0.06],
      [-0.64, 0.64, 0.03],
      [-0.75, 0.58, -0.02],
      [-0.84, 0.63, -0.05]
    ], 0.095, 0.030, { segs: 7, rootPinch: 0.92, highlightAt: 0.46, outwardHint: [-0.95, 0.28, 0.12] });

    // --- C. SOFT FEATHERED LOWER-BACK TIPS (inside hairtop) ---
    [-0.40, -0.20, 0.0, 0.20, 0.40].forEach((bx, idx) => {
      const bz = -Math.sqrt(Math.max(0.1, 0.56 * 0.56 - bx * bx));
      addTop([
        [bx * 0.92, 0.54, bz * 0.96],
        [bx * 1.06, 0.34, bz * 1.08],
        [bx * 0.98, 0.18, bz * 1.00],
        [bx * 0.84, 0.06, bz * 0.86]
      ], 0.155, 0.044, { segs: 7, rootPinch: 0.95, shade: 0.52 + (idx % 2) * 0.18, outwardHint: [bx, -0.12, bz] });
    });

    // --- D. SIGNATURE PLUMP CRESCENT AHOGE ---
    addTop([
      [-0.01, 1.05, 0.02],
      [-0.07, 1.18, 0.025],
      [-0.01, 1.31, 0.018],
      [0.11, 1.35, 0.008],
      [0.20, 1.26, 0.00]
    ], 0.090, 0.046, {
      segs: 12,
      rootPinch: 0.58,
      tipPower: 0.74,
      ridge: 1.08,
      rootShade: 0.18,
      highlightAt: 0.44,
      hiStrength: 0.95,
      outwardHint: [0.0, 0.25, 1.0]
    });
  }

  // ---------- Assemble All Parts ----------
  root.add(buildHeadMesh());
  root.add(buildFaceOverlay());
  root.add(buildBlushOverlay());
  root.add(buildEars());

  if (topGeos.length > 0) {
    const topMesh = new THREE.Mesh(mergeGeos(topGeos), hairMat);
    topMesh.name = 'hairtop_mesh';
    hairTopGroup.add(topMesh);
  }
  root.add(hairTopGroup);

  if (frontGeos.length > 0) {
    const frontMesh = new THREE.Mesh(mergeGeos(frontGeos), hairMat);
    frontMesh.name = 'hairfront_mesh';
    root.add(frontMesh);
  }

  root.scale.setScalar(1.08);
  return root;
}
