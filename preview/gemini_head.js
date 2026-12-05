// Gemini 原創 3D Q 版動漫小男生頭（對照 preview/gemini_knight.png 與 preview/gemini_mage.png）
// 僅使用傳入的 THREE，無任何外部 import

export function geminiHead(THREE, key, faceTex) {
  const isKnight = key === 'knight';
  const g = new THREE.Group();
  g.name = 'cutehead';

  const C = new THREE.Vector3(0, 0.5, 0.02);
  const RX = 0.62 * 1.04; // 0.6448
  const RY = 0.62 * 0.98; // 0.6076
  const RZ = 0.62 * 0.96; // 0.5952

  // 可愛 Q 版動漫頭形變形：微膨臉頰、柔和收下巴、正面微平讓五官更立體；上半球與頭盔/頭環相容
  function headPoint(ux, uy, uz, offset = 0) {
    let x = ux * (RX + offset);
    let y = uy * (RY + offset);
    let z = uz * (RZ + offset);

    // 臉頰微膨（可愛嬰兒肥輪廓）
    const cheekY = Math.exp(-Math.pow((uy + 0.28) / 0.28, 2));
    const cheekX = Math.exp(-Math.pow((Math.abs(ux) - 0.56) / 0.28, 2));
    const front = Math.max(0, uz);
    const cheek = cheekY * cheekX * Math.pow(front, 0.5) * 0.026;
    x += Math.sign(ux) * cheek;
    z += cheek * 0.45;

    // 柔和微收下巴
    if (uy < -0.42) {
      const chin = Math.min(1, (-0.42 - uy) / 0.58);
      x *= 1 - 0.055 * chin * chin;
      y -= 0.016 * chin * chin * Math.max(0, uz + 0.2);
    }

    // 正面眼鼻區域略微平緩，減少球面魚眼變形
    if (uz > 0.45) {
      const flat = Math.pow((uz - 0.45) / 0.55, 2) * Math.exp(-Math.pow((uy + 0.06) / 0.45, 2));
      z -= flat * 0.018;
    }

    return new THREE.Vector3(C.x + x, C.y + y, C.z + z);
  }

  function dirOf(yaw, pitch) {
    const cp = Math.cos(pitch);
    return new THREE.Vector3(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp);
  }

  // ===== 1. 頭部、臉部貼圖、耳朵、柔和腮紅 =====
  const skinMat = new THREE.MeshStandardMaterial({
    color: '#ffe5cc',
    emissive: '#ffb892',
    emissiveIntensity: 0.14,
    roughness: 0.78,
    metalness: 0,
  });
  const earInnerMat = new THREE.MeshStandardMaterial({
    color: '#f2b89b',
    emissive: '#e89878',
    emissiveIntensity: 0.1,
    roughness: 0.85,
    metalness: 0,
  });

  // 基礎頭球（套用 Q 版臉型微調）
  const headGeo = new THREE.SphereGeometry(1, 36, 28);
  {
    const p = headGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = headPoint(p.getX(i), p.getY(i), p.getZ(i), 0);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    headGeo.computeVertexNormals();
  }
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  g.add(headMesh);

  // 臉部貼圖球面片（與頭形完全貼合，略偏下營造 Q 版萌感且避免被戰盔帽簷遮眼）
  const FW = 1.56;
  const FH = 1.5;
  const fc = Math.PI / 2 + 0.075;
  const faceGeo = new THREE.SphereGeometry(1, 32, 24, Math.PI / 2 - FW / 2, FW, fc - FH / 2, FH);
  {
    const p = faceGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = headPoint(p.getX(i), p.getY(i), p.getZ(i), 0.005);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    faceGeo.computeVertexNormals();
  }
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    transparent: true,
    depthWrite: false,
    roughness: 0.68,
    metalness: 0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  faceMesh.renderOrder = 1;
  g.add(faceMesh);

  // 動漫風柔和粉嫩腮紅（含細緻斜線高光）
  let blushTex = null;
  if (typeof document !== 'undefined') {
    const cv = document.createElement('canvas');
    cv.width = 128;
    cv.height = 64;
    const ctx = cv.getContext('2d');
    if (ctx) {
      const gr = ctx.createRadialGradient(64, 32, 4, 64, 32, 56);
      gr.addColorStop(0, 'rgba(255, 130, 148, 0.58)');
      gr.addColorStop(0.55, 'rgba(255, 145, 162, 0.28)');
      gr.addColorStop(1, 'rgba(255, 150, 168, 0)');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, 128, 64);
      // 3 條可愛動漫腮紅斜線
      ctx.strokeStyle = 'rgba(242, 102, 118, 0.42)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      for (const ox of [-20, 0, 20]) {
        ctx.beginPath();
        ctx.moveTo(64 + ox - 7, 42);
        ctx.lineTo(64 + ox + 7, 22);
        ctx.stroke();
      }
      blushTex = new THREE.CanvasTexture(cv);
      blushTex.colorSpace = THREE.SRGBColorSpace;
    }
  }
  const blushMat = blushTex
    ? new THREE.MeshBasicMaterial({ map: blushTex, transparent: true, depthWrite: false })
    : new THREE.MeshBasicMaterial({ color: '#ff90a6', transparent: true, opacity: 0.38, depthWrite: false });

  [-1, 1].forEach((sd) => {
    // 貼合臉頰曲面的腮紅
    const bYaw = sd * 0.5;
    const bPitch = -0.34;
    const bw = 0.3;
    const bh = 0.15;
    const bGeo = new THREE.SphereGeometry(
      1,
      8,
      6,
      Math.PI / 2 - bYaw - bw / 2,
      bw,
      Math.PI / 2 - bPitch - bh / 2,
      bh
    );
    const bp = bGeo.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      const v = headPoint(bp.getX(i), bp.getY(i), bp.getZ(i), 0.009);
      bp.setXYZ(i, v.x, v.y, v.z);
    }
    bGeo.computeVertexNormals();
    const bl = new THREE.Mesh(bGeo, blushMat);
    bl.renderOrder = 2;
    g.add(bl);

    // 圓潤 Q 版雙耳＋耳窩陰影
    const earG = new THREE.Group();
    earG.position.set(sd * 0.635, 0.4, -0.01);
    earG.rotation.set(0, -sd * 0.18, -sd * 0.12);
    const earOuter = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), skinMat);
    earOuter.scale.set(0.54, 1.05, 0.78);
    earG.add(earOuter);
    const earIn = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), earInnerMat);
    earIn.scale.set(0.42, 0.85, 0.65);
    earIn.position.set(sd * 0.022, -0.008, 0.032);
    earG.add(earIn);
    g.add(earG);
  });

  // ===== 2. 動漫立體曲面髮束建模工具（菱形稜線截面＋頂點色光澤漸層） =====
  const PAL = isKnight
    ? {
        main: new THREE.Color('#4db8f8'),
        hi: new THREE.Color('#a8e6ff'),
        root: new THREE.Color('#2773cc'),
        tip: new THREE.Color('#3493eb'),
        under: new THREE.Color('#1f5eb0'),
        emissive: '#287dd6',
        emissiveIntensity: 0.13,
        roughness: 0.42,
      }
    : {
        main: new THREE.Color('#dcd6f2'),
        hi: new THREE.Color('#f7f5ff'),
        root: new THREE.Color('#b5a9d9'),
        tip: new THREE.Color('#a496cb'),
        under: new THREE.Color('#9587be'),
        emissive: '#b9addf',
        emissiveIntensity: 0.15,
        roughness: 0.46,
      };

  const hairMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    emissive: PAL.emissive,
    emissiveIntensity: PAL.emissiveIntensity,
    roughness: PAL.roughness,
    metalness: 0.04,
  });

  // 截面輪廓：[寬度係數, 厚度係數, 正面稜線權重(0..1)]（6 邊鑽石弧面，帶立體中央稜線與微內凹背面）
  const PROF = [
    [-1.0, -0.16, 0.15],
    [-0.48, 0.62, 0.72],
    [0.0, 1.0, 1.0],
    [0.48, 0.62, 0.72],
    [1.0, -0.16, 0.15],
    [0.0, -0.52, 0.0],
  ];
  const PCOUNT = PROF.length;

  /**
   * 建構單一立體彎曲動漫髮束
   * @param {Array<[number,number,number]>} pts 控制點（根部到髮尖）
   * @param {object} opt { w, th, segs, outDir, roll, hiPos, hiPow, shade, wMode }
   */
  function makeStrand(pts, opt = {}) {
    const {
      w = 0.16,
      th = w * 0.56,
      segs = 11,
      outDir = null,
      roll = 0,
      hiPos = 0.36,
      hiPow = 0.62,
      shade = 1.0,
      wMode = 'taper', // 'taper' | 'leaf' | 'ahoge'
    } = opt;

    const vecs = pts.map((a) => new THREE.Vector3(a[0], a[1], a[2]));
    const curve = new THREE.CatmullRomCurve3(vecs, false, 'centripetal', 0.5);

    const pos = [];
    const col = [];
    const idx = [];
    const tmpCol = new THREE.Color();
    const outFixed = outDir ? new THREE.Vector3(outDir[0], outDir[1], outDir[2]).normalize() : null;

    // 預先準備一個參考外法線，確保整條髮束不扭轉翻面
    let prevN = null;

    for (let i = 0; i < segs; i++) {
      const t = i / segs;
      const pt = curve.getPoint(t);
      const T = curve.getTangent(t).normalize();

      // 決定外向法線 N（垂直於切線 T）
      let refN;
      if (outFixed) {
        refN = outFixed.clone();
      } else {
        refN = pt.clone().sub(C);
        if (refN.lengthSq() < 1e-5) refN.set(0, 1, 0);
        refN.normalize();
      }
      // 投影到垂直於 T 的平面
      let N = refN.clone().addScaledVector(T, -refN.dot(T));
      if (N.lengthSq() < 1e-4) {
        N = (prevN ? prevN.clone() : new THREE.Vector3(0, 0, 1)).addScaledVector(T, -(prevN ? prevN.dot(T) : T.z));
        if (N.lengthSq() < 1e-4) N.set(1, 0, 0);
      }
      N.normalize();
      if (prevN && N.dot(prevN) < 0) N.negate();
      prevN = N.clone();

      let B = new THREE.Vector3().crossVectors(N, T).normalize();

      // 選擇性沿長度微旋轉
      if (roll !== 0) {
        const ang = roll * t;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const nN = N.clone().multiplyScalar(ca).addScaledVector(B, sa);
        const nB = B.clone().multiplyScalar(ca).addScaledVector(N, -sa);
        N = nN;
        B = nB;
      }

      // 寬度與厚度曲線
      let wf, thf;
      if (wMode === 'leaf') {
        wf = Math.pow(1 - t, 0.72) * (0.76 + 0.42 * Math.sin(Math.min(1, t * 1.35) * Math.PI * 0.7));
        thf = Math.pow(1 - t, 0.8) * (0.85 + 0.25 * Math.sin(t * Math.PI));
      } else if (wMode === 'ahoge') {
        wf = 0.48 * (1 - t) + 1.05 * Math.sin(Math.pow(t, 0.85) * Math.PI);
        wf *= Math.pow(1 - t, 0.38);
        thf = wf * 0.85;
      } else {
        wf = Math.pow(1 - t, 0.76) * (1.0 + 0.14 * Math.sin(t * Math.PI));
        thf = Math.pow(1 - t, 0.82);
      }
      const curW = w * Math.max(0.02, wf);
      const curTh = th * Math.max(0.02, thf);

      // 沿長度的色彩漸層（髮根加深 → 主色 → 天使光環高光 → 髮尾柔染）
      const rootMix = Math.max(0, 1 - t / 0.22);
      const tipMix = Math.max(0, (t - 0.65) / 0.35);
      const hiBand = Math.exp(-Math.pow((t - hiPos) / 0.16, 2)) * hiPow;

      for (let j = 0; j < PCOUNT; j++) {
        const [px, py, ridge] = PROF[j];
        const vx = pt.x + B.x * (px * curW) + N.x * (py * curTh);
        const vy = pt.y + B.y * (px * curW) + N.y * (py * curTh);
        const vz = pt.z + B.z * (px * curW) + N.z * (py * curTh);
        pos.push(vx, vy, vz);

        tmpCol.copy(PAL.main);
        if (rootMix > 0) tmpCol.lerp(PAL.root, rootMix * 0.52);
        if (tipMix > 0) tmpCol.lerp(PAL.tip, tipMix * 0.55);
        if (ridge < 0.25) tmpCol.lerp(PAL.under, (1 - ridge / 0.25) * 0.45);
        if (hiBand > 0 && ridge > 0.3) tmpCol.lerp(PAL.hi, hiBand * ridge);
        if (shade !== 1.0) tmpCol.multiplyScalar(shade);
        col.push(tmpCol.r, tmpCol.g, tmpCol.b);
      }
    }

    // 髮尖頂點
    const tipPt = curve.getPoint(1);
    const tipIdx = segs * PCOUNT;
    pos.push(tipPt.x, tipPt.y, tipPt.z);
    tmpCol.copy(PAL.tip).multiplyScalar(shade);
    col.push(tmpCol.r, tmpCol.g, tmpCol.b);

    // 根部封口中心（避免極端角度穿幫）
    const rootPt = curve.getPoint(0);
    const rootIdx = tipIdx + 1;
    pos.push(rootPt.x, rootPt.y, rootPt.z);
    tmpCol.copy(PAL.root).multiplyScalar(shade);
    col.push(tmpCol.r, tmpCol.g, tmpCol.b);

    // 側面索引（外向逆時針，已驗證法線朝外）
    for (let i = 0; i < segs - 1; i++) {
      for (let j = 0; j < PCOUNT; j++) {
        const jn = (j + 1) % PCOUNT;
        const a = i * PCOUNT + j;
        const b = (i + 1) * PCOUNT + j;
        const c = (i + 1) * PCOUNT + jn;
        const d = i * PCOUNT + jn;
        idx.push(a, b, c, a, c, d);
      }
    }
    // 髮尖三角扇
    const lastRing = (segs - 1) * PCOUNT;
    for (let j = 0; j < PCOUNT; j++) {
      const jn = (j + 1) % PCOUNT;
      idx.push(lastRing + j, tipIdx, lastRing + jn);
    }
    // 根部三角扇
    for (let j = 0; j < PCOUNT; j++) {
      const jn = (j + 1) % PCOUNT;
      idx.push(rootIdx, j, jn);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, hairMat);
  }

  /**
   * 建構帶頂點色光澤的雕塑髮帽（貼合頭型、可依角度自訂髮際線與頭環凹槽）
   */
  function makeSculptedCap(cfg) {
    const {
      uSegs = 40,
      vSegs = 22,
      radiusFn,
      yawStart = -Math.PI,
      yawEnd = Math.PI,
      thetaStartFn = () => 0.001,
      thetaEndFn,
      hiY = 0.94,
    } = cfg;

    const pos = [];
    const col = [];
    const idx = [];
    const tmpCol = new THREE.Color();

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const yaw = yawStart + u * (yawEnd - yawStart); // 0 = 正前(+Z), ±PI = 正後(-Z)
      const t0 = thetaStartFn(yaw);
      const t1 = thetaEndFn(yaw);

      for (let iv = 0; iv <= vSegs; iv++) {
        const v = iv / vSegs;
        const theta = t0 + (t1 - t0) * v; // 0 = 頭頂(+Y), PI = 頭底(-Y)
        const st = Math.sin(theta);
        const ct = Math.cos(theta);
        const ux = Math.sin(yaw) * st;
        const uy = ct;
        const uz = Math.cos(yaw) * st;

        const r = radiusFn(yaw, theta, ux, uy, uz);
        const vx = C.x + ux * r.x;
        const vy = C.y + uy * r.y;
        const vz = C.z + uz * r.z;
        pos.push(vx, vy, vz);

        // 頂點色：頭頂微亮＋天使光環高光＋下緣柔和加深
        tmpCol.copy(PAL.main);
        const crown = Math.max(0, (uy - 0.55) / 0.45);
        tmpCol.lerp(PAL.hi, crown * 0.25);
        const ring = Math.exp(-Math.pow((vy - hiY) / 0.13, 2)) * (0.45 + 0.55 * Math.max(0, uz));
        tmpCol.lerp(PAL.hi, ring * 0.42);
        const low = Math.max(0, (-uy - 0.1) / 0.7);
        tmpCol.lerp(PAL.under, low * 0.42);
        const edge = Math.pow(v, 3) * 0.28;
        tmpCol.lerp(PAL.root, edge);
        col.push(tmpCol.r, tmpCol.g, tmpCol.b);
      }
    }

    // 確認法線朝外：iu 增加 → yaw 增加（在 +Z 正面往 +X 右移），iv 增加 → theta 增加（往 -Y 下移）
    // a=(iu,iv) 上左, b=(iu,iv+1) 下左, c=(iu+1,iv+1) 下右, d=(iu+1,iv) 上右 → (a,b,c) 外法線朝 +Z！
    for (let iu = 0; iu < uSegs; iu++) {
      for (let iv = 0; iv < vSegs; iv++) {
        const a = iu * (vSegs + 1) + iv;
        const b = a + 1;
        const d = (iu + 1) * (vSegs + 1) + iv;
        const c = d + 1;
        idx.push(a, b, c, a, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, hairMat);
  }

  // ===== 3. hairtop 子群組（劍士第 2 章起戴頭盔會藏起） =====
  const top = new THREE.Group();
  top.name = 'hairtop';
  g.add(top);

  if (isKnight) {
    // =========================================================================
    // 劍士：藍色往上、往右（+X）動態飛揚的大刺刺頭（對照 gemini_knight.png）
    // =========================================================================

    // A. 下後腦貼合底髮（僅覆蓋後半球並歸入 hairtop，避免前額出現橫線及戴頭盔時從側下穿出）
    const backLower = makeSculptedCap({
      uSegs: 20,
      vSegs: 12,
      yawStart: Math.PI * 0.5,
      yawEnd: Math.PI * 1.5,
      thetaStartFn: () => Math.PI * 0.48,
      thetaEndFn: (yaw) => {
        const ay = Math.PI - Math.abs(yaw - Math.PI);
        const backK = Math.min(1, Math.max(0, (ay - 1.55) / 0.7));
        return Math.PI * (0.49 + 0.275 * backK);
      },
      radiusFn: () => ({ x: 0.642, y: 0.625, z: 0.635 }),
      hiY: 0.55,
    });
    top.add(backLower);

    // 後頸小髮尾（歸入 hairtop，無頭盔時自然銜接後頸、戴頭盔時完整收起）
    [
      [-0.26, 0.34, -0.56, -0.32, 0.14, -0.55],
      [-0.09, 0.32, -0.60, -0.10, 0.11, -0.58],
      [0.09, 0.32, -0.60, 0.11, 0.11, -0.58],
      [0.26, 0.34, -0.56, 0.32, 0.14, -0.55],
    ].forEach(([x0, y0, z0, x1, y1, z1]) => {
      top.add(
        makeStrand(
          [
            [x0, y0, z0],
            [(x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5 - 0.03],
            [x1, y1, z1],
          ],
          { w: 0.12, th: 0.055, segs: 6, hiPow: 0.2, shade: 0.92 }
        )
      );
    });

    // B. 上半頭蓬鬆底髮（放入 hairtop）
    const upperCap = makeSculptedCap({
      uSegs: 40,
      vSegs: 18,
      thetaEndFn: (yaw) => {
        const ay = Math.abs(yaw);
        if (ay < 1.0) return Math.PI * (0.37 + 0.07 * (ay / 1.0));
        if (ay < 1.65) return Math.PI * (0.44 + 0.10 * ((ay - 1.0) / 0.65));
        return Math.PI * 0.54;
      },
      radiusFn: (yaw, theta, ux, uy, uz) => {
        // 往右上方略微飽滿，呼應往右衝的刺刺頭動勢
        const sway = Math.max(0, ux) * Math.max(0, uy) * 0.035;
        return { x: 0.675 + sway, y: 0.655 + sway, z: 0.662 };
      },
      hiY: 0.92,
    });
    top.add(upperCap);

    // C. 層次彎曲瀏海（對照 gemini_knight.png 額前向左微傾、向右弧掃的厚實動漫瀏海）
    const knightBangs = [
      // 中央主瀏海（最大撮，往右微弧垂落於雙眼之間）
      {
        pts: [
          [-0.12, 0.98, 0.44],
          [-0.04, 0.78, 0.63],
          [0.08, 0.52, 0.655],
        ],
        w: 0.165,
        th: 0.088,
        outDir: [0.05, 0.18, 1],
        hiPos: 0.34,
        hiPow: 0.85,
        wMode: 'leaf',
      },
      // 中左副瀏海（疊在主瀏海左側，微往右彎）
      {
        pts: [
          [-0.26, 0.96, 0.39],
          [-0.19, 0.77, 0.60],
          [-0.07, 0.56, 0.645],
        ],
        w: 0.135,
        th: 0.075,
        outDir: [-0.22, 0.2, 1],
        hiPos: 0.36,
        hiPow: 0.78,
        wMode: 'leaf',
      },
      // 左眉外瀏海（往左眉上方弧落）
      {
        pts: [
          [-0.38, 0.91, 0.31],
          [-0.37, 0.72, 0.54],
          [-0.33, 0.54, 0.58],
        ],
        w: 0.145,
        th: 0.078,
        outDir: [-0.48, 0.18, 0.88],
        hiPos: 0.35,
        hiPow: 0.72,
        wMode: 'leaf',
      },
      // 最左鬢角前垂髮（貼臉頰前方、在左耳前收尖）
      {
        pts: [
          [-0.50, 0.84, 0.18],
          [-0.60, 0.60, 0.34],
          [-0.59, 0.35, 0.32],
        ],
        w: 0.13,
        th: 0.068,
        outDir: [-0.85, 0.08, 0.52],
        hiPos: 0.32,
        hiPow: 0.58,
        wMode: 'leaf',
      },
      // 中右瀏海（越過右眉往右弧垂）
      {
        pts: [
          [0.14, 0.97, 0.43],
          [0.22, 0.77, 0.60],
          [0.31, 0.54, 0.59],
        ],
        w: 0.155,
        th: 0.082,
        outDir: [0.34, 0.2, 0.92],
        hiPos: 0.36,
        hiPow: 0.8,
        wMode: 'leaf',
      },
      // 右眼外側瀏海
      {
        pts: [
          [0.34, 0.91, 0.33],
          [0.44, 0.72, 0.49],
          [0.49, 0.48, 0.45],
        ],
        w: 0.145,
        th: 0.075,
        outDir: [0.68, 0.15, 0.72],
        hiPos: 0.36,
        hiPow: 0.72,
        wMode: 'leaf',
      },
      // 最右鬢角前垂髮（貼右臉頰、在右耳前收尖）
      {
        pts: [
          [0.50, 0.82, 0.16],
          [0.61, 0.58, 0.31],
          [0.59, 0.34, 0.28],
        ],
        w: 0.125,
        th: 0.065,
        outDir: [0.88, 0.08, 0.48],
        hiPos: 0.32,
        hiPow: 0.55,
        wMode: 'leaf',
      },
    ];
    knightBangs.forEach((b) => top.add(makeStrand(b.pts, b)));

    // D. 招牌往右上方飛衝的大刺刺髮束（彎月鐮刀狀、層次交錯）
    const knightSpikes = [
      // 1. 頭頂主冠大刺：從左頂弧衝向右上（gemini_knight.png 最醒目的頂冠曲線）
      {
        pts: [
          [-0.22, 0.96, 0.16],
          [0.06, 1.28, 0.08],
          [0.46, 1.44, -0.06],
        ],
        w: 0.27,
        th: 0.155,
        outDir: [-0.08, 0.45, 0.88],
        hiPos: 0.42,
        hiPow: 0.72,
        shade: 1.04,
        segs: 13,
      },
      // 2. 右上巨刺（緊鄰主冠右側，向右上方張揚展開）
      {
        pts: [
          [0.10, 0.94, 0.08],
          [0.52, 1.14, 0.01],
          [0.92, 1.24, -0.10],
        ],
        w: 0.25,
        th: 0.145,
        outDir: [0.15, 0.35, 0.92],
        hiPos: 0.38,
        hiPow: 0.68,
        shade: 1.02,
        segs: 12,
      },
      // 3. 右中飛刺（錯層伸向右外上方）
      {
        pts: [
          [0.32, 0.83, 0.05],
          [0.68, 0.90, -0.03],
          [1.00, 0.96, -0.10],
        ],
        w: 0.215,
        th: 0.125,
        outDir: [0.28, 0.22, 0.93],
        hiPos: 0.36,
        hiPow: 0.6,
        shade: 0.98,
      },
      // 4. 右下側刺（耳上方往右飛揚）
      {
        pts: [
          [0.45, 0.70, 0.04],
          [0.74, 0.68, -0.04],
          [0.93, 0.66, -0.09],
        ],
        w: 0.175,
        th: 0.105,
        outDir: [0.42, 0.1, 0.9],
        hiPos: 0.35,
        hiPow: 0.5,
        shade: 0.95,
      },
      // 5. 右耳後下小刺
      {
        pts: [
          [0.48, 0.56, -0.06],
          [0.72, 0.48, -0.12],
          [0.85, 0.42, -0.16],
        ],
        w: 0.14,
        th: 0.085,
        outDir: [0.55, 0.05, 0.82],
        hiPos: 0.3,
        hiPow: 0.35,
        shade: 0.9,
      },
      // 6. 左頂反衝刺 #1（向上彎鉤呼應主冠）
      {
        pts: [
          [-0.32, 0.93, 0.10],
          [-0.38, 1.22, 0.04],
          [-0.18, 1.38, -0.03],
        ],
        w: 0.195,
        th: 0.115,
        outDir: [-0.22, 0.38, 0.9],
        hiPos: 0.4,
        hiPow: 0.65,
        shade: 1.02,
      },
      // 7. 左頂反衝刺 #2（左上小尖刺）
      {
        pts: [
          [-0.44, 0.87, 0.06],
          [-0.58, 1.08, 0.0],
          [-0.64, 1.22, -0.06],
        ],
        w: 0.155,
        th: 0.095,
        outDir: [-0.35, 0.3, 0.88],
        hiPos: 0.38,
        hiPow: 0.55,
        shade: 0.98,
      },
      // 8. 左側外展刺 #1（往左外微垂衝）
      {
        pts: [
          [-0.50, 0.80, 0.06],
          [-0.76, 0.82, 0.01],
          [-0.90, 0.72, -0.04],
        ],
        w: 0.175,
        th: 0.105,
        outDir: [-0.4, 0.18, 0.9],
        hiPos: 0.35,
        hiPow: 0.52,
        shade: 0.97,
      },
      // 9. 左耳外下掃刺（對照原圖左側兩撮向外垂弧）
      {
        pts: [
          [-0.52, 0.72, 0.10],
          [-0.75, 0.60, 0.06],
          [-0.86, 0.44, 0.02],
        ],
        w: 0.155,
        th: 0.092,
        outDir: [-0.55, 0.08, 0.82],
        hiPos: 0.34,
        hiPow: 0.48,
        shade: 0.94,
      },
      // 10. 後頂中心大刺（側面／3/4 視角關鍵造型）
      {
        pts: [
          [-0.02, 0.96, -0.18],
          [0.14, 1.22, -0.44],
          [0.32, 1.36, -0.66],
        ],
        w: 0.24,
        th: 0.14,
        outDir: [0.1, 0.75, -0.65],
        hiPos: 0.4,
        hiPow: 0.52,
        shade: 0.96,
      },
      // 11. 後頂左刺
      {
        pts: [
          [-0.26, 0.90, -0.22],
          [-0.44, 1.10, -0.46],
          [-0.56, 1.18, -0.68],
        ],
        w: 0.21,
        th: 0.125,
        outDir: [-0.45, 0.65, -0.6],
        hiPos: 0.38,
        hiPow: 0.45,
        shade: 0.93,
      },
      // 12. 後右大刺
      {
        pts: [
          [0.28, 0.86, -0.24],
          [0.56, 0.96, -0.48],
          [0.80, 1.00, -0.66],
        ],
        w: 0.22,
        th: 0.13,
        outDir: [0.55, 0.45, -0.7],
        hiPos: 0.38,
        hiPow: 0.46,
        shade: 0.93,
      },
      // 13. 後正中飛刺
      {
        pts: [
          [0.0, 0.76, -0.40],
          [0.06, 0.86, -0.68],
          [0.14, 0.94, -0.92],
        ],
        w: 0.22,
        th: 0.13,
        outDir: [0, 0.5, -0.86],
        hiPos: 0.36,
        hiPow: 0.42,
        shade: 0.91,
      },
      // 14. 後左中飛刺
      {
        pts: [
          [-0.32, 0.72, -0.36],
          [-0.56, 0.76, -0.58],
          [-0.74, 0.78, -0.76],
        ],
        w: 0.19,
        th: 0.115,
        outDir: [-0.6, 0.35, -0.7],
        hiPos: 0.35,
        hiPow: 0.38,
        shade: 0.9,
      },
      // 15. 後下三撮外翹小刺（讓側面和背面層次飽滿）
      {
        pts: [
          [0.0, 0.58, -0.52],
          [0.02, 0.56, -0.74],
          [0.04, 0.50, -0.88],
        ],
        w: 0.17,
        th: 0.1,
        outDir: [0, 0.25, -0.96],
        hiPos: 0.32,
        hiPow: 0.3,
        shade: 0.88,
      },
      {
        pts: [
          [-0.30, 0.56, -0.44],
          [-0.48, 0.52, -0.62],
          [-0.60, 0.44, -0.72],
        ],
        w: 0.155,
        th: 0.09,
        outDir: [-0.6, 0.15, -0.78],
        hiPos: 0.3,
        hiPow: 0.28,
        shade: 0.87,
      },
      {
        pts: [
          [0.32, 0.58, -0.44],
          [0.52, 0.54, -0.62],
          [0.64, 0.46, -0.72],
        ],
        w: 0.16,
        th: 0.092,
        outDir: [0.6, 0.15, -0.78],
        hiPos: 0.3,
        hiPow: 0.28,
        shade: 0.87,
      },
    ];
    knightSpikes.forEach((s) => top.add(makeStrand(s.pts, s)));
  } else {
    // =========================================================================
    // 法師：銀紫色柔順鮑伯短髮、層次瀏海、側臉包覆髮絲與俏皮呆毛（對照 gemini_mage.png）
    // =========================================================================

    // A. 柔順銀紫髮帽（完整蓋住頭環與頭頂之間區域，不留凹槽露膚，且保持頭環外露）
    const mageCap = makeSculptedCap({
      uSegs: 44,
      vSegs: 22,
      thetaEndFn: (yaw) => {
        const ay = Math.abs(yaw);
        if (ay < 1.15) return Math.PI * (0.405 + 0.075 * (ay / 1.15));
        if (ay < 1.75) return Math.PI * (0.48 + 0.28 * ((ay - 1.15) / 0.6));
        return Math.PI * 0.76;
      },
      radiusFn: (yaw, theta, ux, uy, uz) => {
        const ay = Math.abs(yaw);
        // 頭頂圓潤澎度 + 後腦柔和圓弧（移除頭環凹槽，半徑介於頭皮與頭環之間）
        const crownPuff = Math.max(0, uy - 0.65) * 0.04;
        const backMask = Math.min(1, Math.max(0, ay - 1.1) / 0.8);
        const sidePuff = Math.exp(-Math.pow((uy + 0.15) / 0.4, 2)) * backMask * 0.025;
        return {
          x: 0.66 + sidePuff,
          y: 0.652 + crownPuff,
          z: 0.632 + sidePuff,
        };
      },
      hiY: 0.96,
    });
    top.add(mageCap);

    // B. 柔順層次瀏海（從頭環下緣輕柔垂出，中分微弧、髮尖細緻，完全不遮頭環與寶石）
    const mageBangs = [
      // 正中微偏右柔順主瀏海
      {
        pts: [
          [-0.02, 0.74, 0.545],
          [0.01, 0.62, 0.625],
          [0.05, 0.46, 0.645],
        ],
        w: 0.115,
        th: 0.048,
        outDir: [0.05, 0.12, 1],
        hiPos: 0.42,
        hiPow: 0.78,
        wMode: 'leaf',
      },
      // 中左細瀏海（輕靠中央）
      {
        pts: [
          [-0.12, 0.74, 0.525],
          [-0.10, 0.63, 0.61],
          [-0.04, 0.53, 0.632],
        ],
        w: 0.095,
        th: 0.042,
        outDir: [-0.15, 0.12, 0.98],
        hiPos: 0.42,
        hiPow: 0.72,
        wMode: 'leaf',
      },
      // 中右細瀏海
      {
        pts: [
          [0.14, 0.74, 0.52],
          [0.15, 0.63, 0.605],
          [0.13, 0.51, 0.628],
        ],
        w: 0.095,
        th: 0.042,
        outDir: [0.2, 0.12, 0.97],
        hiPos: 0.42,
        hiPow: 0.72,
        wMode: 'leaf',
      },
      // 左眉柔弧瀏海
      {
        pts: [
          [-0.25, 0.74, 0.465],
          [-0.28, 0.62, 0.565],
          [-0.29, 0.50, 0.585],
        ],
        w: 0.12,
        th: 0.048,
        outDir: [-0.42, 0.12, 0.9],
        hiPos: 0.42,
        hiPow: 0.75,
        wMode: 'leaf',
      },
      // 右眉柔弧瀏海
      {
        pts: [
          [0.26, 0.74, 0.46],
          [0.30, 0.62, 0.56],
          [0.31, 0.50, 0.58],
        ],
        w: 0.12,
        th: 0.048,
        outDir: [0.42, 0.12, 0.9],
        hiPos: 0.42,
        hiPow: 0.75,
        wMode: 'leaf',
      },
      // 左眼外側修飾瀏海
      {
        pts: [
          [-0.40, 0.74, 0.35],
          [-0.47, 0.60, 0.465],
          [-0.48, 0.41, 0.45],
        ],
        w: 0.125,
        th: 0.052,
        outDir: [-0.68, 0.08, 0.73],
        hiPos: 0.4,
        hiPow: 0.68,
        wMode: 'leaf',
      },
      // 右眼外側修飾瀏海
      {
        pts: [
          [0.40, 0.74, 0.35],
          [0.47, 0.60, 0.465],
          [0.48, 0.41, 0.45],
        ],
        w: 0.125,
        th: 0.052,
        outDir: [0.68, 0.08, 0.73],
        hiPos: 0.4,
        hiPow: 0.68,
        wMode: 'leaf',
      },
    ];
    mageBangs.forEach((b) => top.add(makeStrand(b.pts, b)));

    // C. 兩側蓬鬆內彎鮑伯髮束（包覆臉頰與雙耳，從頭環下方澎開，對照 gemini_mage.png）
    [-1, 1].forEach((sd) => {
      // 1. 臉頰前側內彎修飾髮（耳前柔和向內收）
      g.add(
        makeStrand(
          [
            [sd * 0.50, 0.74, 0.20],
            [sd * 0.66, 0.50, 0.25],
            [sd * 0.58, 0.27, 0.27],
          ],
          { w: 0.13, th: 0.058, outDir: [sd * 0.88, 0.05, 0.46], hiPos: 0.38, hiPow: 0.68, wMode: 'leaf' }
        )
      );
      // 2. 中側柔順主層（蓋過耳上方，呈現可愛圓弧鮑伯）
      g.add(
        makeStrand(
          [
            [sd * 0.52, 0.74, 0.04],
            [sd * 0.73, 0.51, 0.05],
            [sd * 0.68, 0.25, 0.06],
          ],
          { w: 0.155, th: 0.072, outDir: [sd * 0.98, 0.1, 0.16], hiPos: 0.36, hiPow: 0.72, wMode: 'leaf' }
        )
      );
      // 3. 外層蓬鬆圓弧側髮（位於翅膀後方，營造原圖頭型寬度與輕盈層次）
      g.add(
        makeStrand(
          [
            [sd * 0.50, 0.85, -0.14],
            [sd * 0.75, 0.56, -0.15],
            [sd * 0.71, 0.28, -0.12],
          ],
          { w: 0.16, th: 0.078, outDir: [sd * 0.94, 0.14, -0.3], hiPos: 0.34, hiPow: 0.65, shade: 0.98, wMode: 'leaf' }
        )
      );
      // 4. 耳下微露的後頸尖髮尾（呼應 gemini_mage.png 雙耳下方的小紫灰髮尖）
      g.add(
        makeStrand(
          [
            [sd * 0.54, 0.36, -0.18],
            [sd * 0.55, 0.21, -0.14],
            [sd * 0.46, 0.08, -0.04],
          ],
          { w: 0.115, th: 0.055, outDir: [sd * 0.85, -0.05, -0.52], hiPos: 0.3, hiPow: 0.25, shade: 0.92, wMode: 'leaf' }
        )
      );
    });

    // 原圖左側（-X）招牌輕盈外翹小髮絲 + 右側微翹羽尖（位於頭環翅膀稍下方不互擋）
    top.add(
      makeStrand(
        [
          [-0.54, 0.72, -0.02],
          [-0.75, 0.62, -0.02],
          [-0.87, 0.57, -0.02],
        ],
        { w: 0.11, th: 0.05, outDir: [-0.7, 0.45, 0.55], hiPos: 0.38, hiPow: 0.65, wMode: 'leaf' }
      )
    );
    top.add(
      makeStrand(
        [
          [0.54, 0.71, -0.05],
          [0.75, 0.54, -0.06],
          [0.81, 0.36, -0.06],
        ],
        { w: 0.115, th: 0.052, outDir: [0.85, 0.15, 0.5], hiPos: 0.38, hiPow: 0.58, wMode: 'leaf' }
      )
    );

    // D. 後腦柔順多層鮑伯長片（7 片環繞後腦微內彎，側面與背面圓潤自然）
    const backAngles = [-1.18, -0.78, -0.39, 0.0, 0.39, 0.78, 1.18];
    backAngles.forEach((a, i) => {
      const yaw = Math.PI + a; // 以正後(-Z)為中心展開
      const lenOff = (i % 2 === 0 ? 0.0 : -0.04);
      const r0 = dirOf(yaw, 0.56).multiplyScalar(0.65).add(C);
      const r1 = dirOf(yaw, 0.05).multiplyScalar(0.73).add(C);
      const r2 = dirOf(yaw + (a === 0 ? 0.03 : Math.sign(a) * 0.02), -0.52 + lenOff).multiplyScalar(0.66).add(C);
      g.add(
        makeStrand(
          [
            [r0.x, r0.y, r0.z],
            [r1.x, r1.y, r1.z],
            [r2.x, r2.y, r2.z],
          ],
          {
            w: 0.17,
            th: 0.08,
            segs: 10,
            hiPos: 0.32,
            hiPow: 0.5,
            shade: i % 2 === 0 ? 0.98 : 0.94,
            wMode: 'leaf',
          }
        )
      );
    });

    // E. 頭頂招牌立體彎月呆毛（飽滿流暢曲線、漸細收尖，對照 gemini_mage.png）
    top.add(
      makeStrand(
        [
          [0.0, 1.07, 0.03],
          [-0.075, 1.24, 0.05],
          [0.04, 1.385, 0.03],
          [0.215, 1.31, 0.01],
        ],
        {
          w: 0.095,
          th: 0.068,
          segs: 16,
          outDir: [0.0, 0.25, 0.96],
          hiPos: 0.42,
          hiPow: 0.85,
          shade: 1.03,
          wMode: 'ahoge',
        }
      )
    );
  }

  g.scale.setScalar(1.08);
  return g;
}
