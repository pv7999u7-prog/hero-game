// Boss 專屬招式 B：時之法老、冰晶狼、雪人大叔、霜角巨像、暗影騎士長、雙子護法・日／月、三頭炎龍
export default function installB(api) {
  const moves = {}, fx = {}, sets = {}, ults = {}, styles = {};
  const clampIn = (p, pad = 1.6) => {
    const M = Math.max(2, api.arena() - pad), L = Math.hypot(p.x, p.z);
    if (L > M) { p.x *= M / L; p.z *= M / L; }
    return p;
  };
  const clearAllTele = (e) => {
    api.clearTele(e);
    if (e._teles) { for (const t of e._teles) if (t) t.dead = true; e._teles.length = 0; }
  };
  const trackTele = (e, t) => { if (!e._teles) e._teles = []; e._teles.push(t); return t; };

  // =========================================================================
  // 1. 時之法老 hourglassLord (72) — 時間操控：殘影重播、時停彈幕、慢速力場、大絕「流沙審判」
  // =========================================================================
  styles.hourglassLord = {
    spd: 0.92, cd: 1.12, keep: [6.5, 11.0], strafe: 0.42, noAdds: true,
    chase(e, dt, p) {
      if (e.hidden) api.hide(e, false);
      if (!e._hist) e._hist = [];
      e._histT = (e._histT || 0) + dt;
      if (e._histT >= 0.25) {
        e._histT = 0;
        e._hist.push(new api.THREE.Vector3(p.x, 0, p.z));
        if (e._hist.length > 14) e._hist.shift();
      }
      return false;
    },
  };

  fx.b_sandCharge = (at, o) => {
    const dur = o.dur || 0.9;
    api.emit(at, { shape: 'dot', col: '#ffc63e', edge: '#4a2604', path: 'converge', n: 24, R: o.R || 3.4, R0: 0.4, H: 2.6, life: dur * 0.85, stag: dur * 0.15, size: 0.62 });
    api.emit(at, { shape: 'star', col: '#5ff2e8', edge: '#0b3c4a', path: 'orbit', n: 12, R: 2.1, H: 2.8, turn: 1.8, life: dur, size: 0.64 });
  };
  fx.b_echoMark = (at, o) => {
    const dur = o.dur || 0.85, R = o.R || 2.8;
    api.emit(at, { shape: 'star', col: '#5ff5ec', edge: '#093444', path: 'orbit', n: 12, R: R * 0.65, H: 2.2, turn: -1.8, life: dur, size: 0.76 });
    api.emit(at, { shape: 'dot', col: '#ffd24c', edge: '#4a2404', path: 'converge', n: 14, R, R0: 0.3, H: 1.8, life: dur * 0.85, stag: dur * 0.15, size: 0.58 });
  };
  fx.b_echoPop = (at, o) => {
    const R = o.R || 2.8;
    api.emit(at, { shape: 'star', col: '#4cf5ea', edge: '#093444', path: 'ring', n: 22, R0: 0.3, R, H: 2.4, life: 0.56, size: 0.86 });
    api.emit(at, { shape: 'rock', col: '#eb9f26', edge: '#422004', path: 'burst', n: 16, R: R * 0.9, H: 2.6, life: 0.62, size: 0.78 });
    api.skFx('bPop', at, { R: R * 0.85, th: 'sand' });
  };
  moves.b_echoReplay = {
    warn: 0.88, range: [0, 18], w: 4,
    start(e, p) {
      clearAllTele(e);
      const pts = [];
      const hist = e._hist || [];
      if (hist.length >= 4) {
        const pickIdx = [Math.max(0, hist.length - 9), Math.max(0, hist.length - 6), Math.max(0, hist.length - 3), hist.length - 1];
        for (const k of pickIdx) {
          const cand = clampIn(hist[k].clone(), 2.4);
          if (!pts.length || api.dist(pts[pts.length - 1], cand) > 1.8) pts.push(cand);
        }
      }
      const a0 = api.ang(e.pos, p), side = api.rand(0, 1) < 0.5 ? 1 : -1;
      while (pts.length < 4) {
        const idx = pts.length;
        const base = idx === 0 ? p.clone() : api.at(pts[idx - 1], a0 + side * (1.2 - idx * 0.28), 3.3);
        pts.push(clampIn(base, 2.4));
      }
      e._ecPts = pts; e._ecTele = 1; e._ecHit = 0; e._ecOnce = new Set();
      e.tele = trackTele(e, api.tele(pts[0], 2.8, 0.88));
      api.fx(e, 'b_echoMark', pts[0], { dur: 0.88, R: 2.8 });
      api.fx(e, 'b_sandCharge', e.pos, { dur: 0.85, R: 2.8 });
      api.anim(e, 'cast', { loop: false });
      api.sfx('cast_blink');
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e.ang;
      const tT = [0, 0.28, 0.56, 0.84], hT = [0.88, 1.16, 1.44, 1.72];
      while (e._ecTele < 4 && e.st >= tT[e._ecTele]) {
        const i = e._ecTele++;
        trackTele(e, api.tele(e._ecPts[i], 2.8, 0.88));
        api.fx(e, 'b_echoMark', e._ecPts[i], { dur: 0.88, R: 2.8 });
      }
      while (e._ecHit < 4 && e.st >= hT[e._ecHit]) {
        const i = e._ecHit++;
        api.sfx('thunder'); api.shake(0.2);
        api.fx(e, 'b_echoPop', e._ecPts[i], { R: 2.8 });
        api.fx(e, 'b_sandJet1', e._ecPts[i], { R: 2.6, n: 4, H: 4.2 });
        api.hitCircle(e, e._ecPts[i], 2.8, 0.68, { once: e._ecOnce, slow: 0.8 });
      }
      if (e.st > 2.25) { clearAllTele(e); api.done(e, api.rand(2.4, 3.1) * enr); }
    },
  };

  fx.b_freezeRing = (at, o) => {
    const dur = o.dur || 0.9, ang = o.ang || 0;
    api.emit(at, { shape: 'star', col: '#5ff5ec', edge: '#093444', path: 'orbit', n: 18, R: 2.9, H: 1.9, turn: 0.15, life: dur, size: 0.92 });
    api.emit(at, { shape: 'shard', col: '#ffd858', edge: '#4a2404', path: 'line', n: 14, L: 9.0, W: 1.6, H: 1.4, rot: ang, life: dur, stag: 0.08, size: 0.72 });
  };
  fx.b_freezeBurst = (at, o) => {
    const ang = o.ang || 0;
    api.emit(at, { shape: 'star', col: '#5ff5ec', edge: '#093444', path: 'ring', n: 26, R0: 1.2, R: 5.5, H: 2.0, life: 0.5, size: 0.86 });
    api.skFx('bCast', at, { R: 2.4, rot: ang, th: 'sand' });
  };
  moves.b_chronoFreeze = {
    warn: 0.92, range: [0, 18], w: 4,
    start(e, p) {
      clearAllTele(e);
      e._cfAng = api.ang(e.pos, p);
      e._cfStage = 0;
      // 懸停預告：前方 5 道細長瞄準線
      for (let i = -2; i <= 2; i++) {
        const t = api.tele(e.pos, 0, 0.92, { rect: [13.5, 1.3], angle: e._cfAng + i * 0.3 });
        if (i === 0) e.tele = t;
        trackTele(e, t);
      }
      api.anim(e, 'cast', { loop: false });
      api.sfx('cast_blink');
      api.fx(e, 'b_freezeRing', e.pos, { dur: 0.92, ang: e._cfAng });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._cfAng;
      if (e.st < 0.92) { e.lift = 0.42 * (e.st / 0.92); return; }
      if (e._cfStage === 0) {
        e._cfStage = 1; e.lift = 0.25; clearAllTele(e);
        api.sfx('swing3'); api.shake(0.2);
        api.fx(e, 'b_freezeBurst', e.pos, { ang: e._cfAng });
        // 時間恢復流動：5 發高速星刃同時齊射
        for (let i = -2; i <= 2; i++) {
          api.shot(e, e._cfAng + i * 0.3, 9.6, 0.46, { th: 'sand', size: 1.2, life: 2.2 });
        }
        // 第 2 波：周圍 8 方向停滯星刃 0.55 秒後同時散射
        e._cfAng2 = api.ang(e.pos, p) + Math.PI / 8;   // 玩家在兩顆之間的空隙，站穩或小幅移動就能躲
        api.fx(e, 'b_freezeRing', e.pos, { dur: 0.55, ang: e._cfAng2 });
      }
      if (e._cfStage === 1 && e.st >= 1.48) {
        e._cfStage = 2; e.lift = 0;
        api.sfx('thunder'); api.shake(0.22);
        api.fx(e, 'b_freezeBurst', e.pos, { ang: e._cfAng2 });
        for (let i = 0; i < 8; i++) {
          api.shot(e, e._cfAng2 + i * (Math.PI / 4), 8.6, 0.42, { th: 'sand', size: 1.15, life: 2.2 });
        }
      }
      if (e.st > 2.05) { e.lift = 0; clearAllTele(e); api.done(e, api.rand(2.5, 3.2) * enr); }
    },
  };

  fx.b_slowFieldWarn = (at, o) => {
    const dur = o.dur || 0.95, R = o.R || 4.6;
    api.emit(at, { shape: 'dot', col: '#ffd248', edge: '#4a2403', path: 'ring', n: 24, R0: R * 0.92, R: R * 0.98, H: 0.7, life: dur, size: 0.74 });
    api.emit(at, { shape: 'star', col: '#5ff5ec', edge: '#093444', path: 'converge', n: 18, R, R0: 0.5, H: 2.2, life: dur * 0.88, stag: dur * 0.12, size: 0.72 });
  };
  fx.b_sandVortex = (at, o) => {
    const R = o.R || 4.6;
    api.emit(at, { shape: 'rock', col: '#e69b24', edge: '#3d1f04', path: 'swirl', n: 56, R0: 0.5, R: R * 0.98, H: 4.2, turn: 2.6, life: 1.0, stag: 0.18, size: 0.85 });
    api.emit(at, { shape: 'star', col: '#5ff5ec', edge: '#093444', path: 'ring', n: 28, R0: R * 0.25, R: R * 1.02, H: 2.0, life: 0.75, size: 0.78 });
    api.emit(at, { shape: 'smoke', col: '#d49434', edge: '#4d2b08', path: 'swirl', n: 22, R0: 0.8, R: R * 0.9, H: 2.6, turn: 1.6, life: 1.05, size: 1.25, op: 0.82 });
    api.skFx('bNova', at, { R: R * 0.9, th: 'sand' });
  };
  moves.b_slowField = {   // 2026-12-30 使用者：流沙範圍加大（4.1→5.4），預警也加長一點
    warn: 1.15, range: [0, 18], w: 3,
    start(e, p) {
      clearAllTele(e);
      e._vPos = clampIn(p.clone(), 2.8);
      e.tele = trackTele(e, api.tele(e._vPos, 5.4, 1.15));
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_sandCharge', e.pos, { dur: 1.1, R: 3.0 });
      api.fx(e, 'b_slowFieldWarn', e._vPos, { dur: 1.15, R: 5.4 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e.ang;
      if (e.st < 1.15) { e.lift = 0.38 * (e.st / 1.15); return; }
      if (!e.hitDone) {
        e.hitDone = true; e.lift = 0; clearAllTele(e);
        api.sfx('boom'); api.shake(0.28);
        api.fx(e, 'b_sandVortex', e._vPos, { R: 5.4 });
        api.fx(e, 'b_sandJet1', e._vPos, { R: 5.0, n: 7, H: 5.2 });
        api.hitCircle(e, e._vPos, 5.4, 0.64, { pull: 1.0, slow: 0.9 });
        api.hazard(e, e._vPos.x, e._vPos.z, 4.3, 1.8, 'sand');
      }
      if (e.st > 1.9) api.done(e, api.rand(2.5, 3.2) * enr);
    },
  };

  fx.b_clockCharge = (at, o) => {
    const dur = o.dur || 1.95;
    api.emit(at, { shape: 'dot', col: '#ffd248', edge: '#4a2403', path: 'converge', n: 34, R: 6.2, R0: 0.6, H: 3.8, life: dur * 0.82, stag: dur * 0.18, size: 0.76 });
    api.emit(at, { shape: 'star', col: '#4cf5ea', edge: '#083444', path: 'orbit', n: 18, R: 3.0, H: 3.4, turn: 2.6, life: dur, size: 0.82 });
  };
  // 沙柱噴射：一根根沙柱從地底衝上來（同一招只畫一次）
  const jetMat = () => { const m = new api.THREE.ShaderMaterial({ ...api.BL, side: api.THREE.DoubleSide, uniforms: { uT: { value: 0 } }, vertexShader: `
attribute float aD; uniform float uT; varying vec2 vU; varying float vK, vN; void main(){ vU = uv; float t = uT - aD, up = smoothstep(0.0, 0.17, t), dn = smoothstep(0.42, 0.95, t); vK = step(0.0, t) * (1.0 - dn);
  vec3 p = position; float y = uv.y, sw = sin(y * 9.0 - t * 16.0 + aD * 40.0) * 0.10 * y; p.xz *= (0.62 + 0.55 * y * y) * (0.75 + 0.45 * dn); p.x += sw; p.y = y * up * (1.0 - 0.45 * dn);
  vN = abs(normalize(normalMatrix * mat3(instanceMatrix) * normal).z); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0); }`, fragmentShader: `
varying vec2 vU; varying float vK, vN; uniform float uT; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){ float q = n(vec2(vU.x * 14.0, vU.y * 3.0 - uT * 9.0)) * 0.6 + n(vec2(vU.x * 30.0, vU.y * 8.0 - uT * 15.0)) * 0.4;
  float a = smoothstep(0.16, 0.62, q + 0.42 * (1.0 - vU.y)) * smoothstep(1.0, 0.72, vU.y + 0.25 * q) * smoothstep(0.05, 0.45, vN) * vK; if (a < 0.01) discard;
  vec3 c = mix(vec3(0.50, 0.30, 0.10), vec3(0.99, 0.80, 0.42), q * 0.9 + 0.25 * vU.y); gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
  a *= 0.94; gl_FragColor = vec4(gl_FragColor.rgb * a, a); }` }); m.userData.inst = true; return m; };
  api.keep(jetMat());
  const jets = (list, dur = 1.25) => {   // list：[x, z, 半徑, 高度, 延遲]
    const T = api.THREE, g = new T.CylinderGeometry(1, 1, 1, 14, 6, true).translate(0, 0.5, 0), d = new Float32Array(list.length), m = new T.InstancedMesh(g, jetMat(), list.length), M = new T.Matrix4();
    list.forEach(([x, z, r, h, t], i) => { M.makeScale(r, h, r); M.setPosition(x, 0, z); m.setMatrixAt(i, M); d[i] = t; }); g.setAttribute('aD', new T.InstancedBufferAttribute(d, 1)); m.frustumCulled = false; m.renderOrder = 4;
    api.addFx(m, dur, (o, k) => { m.material.uniforms.uT.value = k * dur; });
  };
  fx.b_sandJets = (at, o) => {   // 整個扇形噴沙柱，從法老腳邊一路往外衝
    const L = Math.min(o.L || 20, 21), arc = o.arc || 1.3, a0 = o.ang || 0, out = [];
    for (let r = 3.2, k = 0; r < L; r += 3.1, k++) { const n = Math.max(1, Math.round(r * arc / 3.3)); for (let i = 0; i < n; i++) { const a = a0 + ((i + 0.5) / n - 0.5) * arc + (Math.random() - 0.5) * 0.1; out.push([at.x + Math.sin(a) * r, at.z + Math.cos(a) * r, 0.95 + Math.random() * 0.4, 3.4 + Math.random() * 1.9, k * 0.035 + Math.random() * 0.05]); } }
    jets(out);
    for (const off of [-0.3, 0, 0.3]) api.emit(at, { shape: 'smoke', col: '#e2b25c', edge: '#6a4212', path: 'line', n: 20, L, W: 4.6, H: 2.6, rot: a0 + off * arc, life: 0.95, stag: 0.14, size: 1.5, op: 0.72 });
    api.emit(at, { shape: 'rock', col: '#d99a34', edge: '#4a2806', path: 'line', n: 26, L, W: 7, H: 4.2, rot: a0, life: 0.8, stag: 0.14, size: 0.62 });
  };
  fx.b_sandJet1 = (at, o) => { const R = o.R || 2.8, n = o.n || 4, out = [[at.x, at.z, R * 0.42, o.H || 4.4, 0]]; for (let i = 0; i < n; i++) { const a = i * 6.283 / n + 0.4; out.push([at.x + Math.sin(a) * R * 0.68, at.z + Math.cos(a) * R * 0.68, R * 0.24, (o.H || 4.4) * 0.66, 0.05 + i * 0.025]); } jets(out); };
  fx.b_clockHand = (at, o) => {
    const ang = o.ang || 0, L = o.L || 20.0;
    for (const off of [-0.36, 0, 0.36]) {
      const mid = off === 0;
      api.emit(at, { shape: mid ? 'star' : 'rock', col: mid ? '#55f5ec' : '#eba228', edge: mid ? '#093444' : '#452204', path: 'line', n: 16, L, W: 2.0, H: 1.9, rot: ang + off, life: 0.5, stag: 0.12, size: mid ? 0.96 : 0.82 });
    }
    api.skFx('bSwing', at, { R: L * 0.68, rot: ang, arc: 1.05, th: 'sand' });
  };
  const SAND = { color: '#e8a53a', op: 0.5, fillOp: 0.42 };   // 預警用流沙色，不用紅光
  moves.b_hourglassSweep = {
    warn: 1.95, range: [0, 22], w: 0,
    start(e, p) {
      clearAllTele(e);
      // 瞬移到場地中央展開巨型時鐘，全場（R=20）玩家一律捲入
      api.fx(e, 'b_sandCharge', e.pos, { dur: 0.45, R: 2.4 });
      api.blink(e, 0, 0, 0);
      e._cC = new api.THREE.Vector3(0, 0, 0);
      e._cBase = api.ang(e._cC, p);
      e._cStep = Math.PI / 5; // 每次順時針轉 36°，雙針（差 180°）共 5 波涵蓋全場 100%
      e._cArc = 1.32;         // 約 75°，兩針之間各有 105° 旋轉安全區
      e._cR = api.arena() + 0.5;
      e._cTele = 1;
      e._cHit = 0;
      e.tele = trackTele(e, api.tele(e._cC, e._cR, 1.95, { ...SAND, arc: e._cArc, angle: e._cBase }));
      trackTele(e, api.tele(e._cC, e._cR, 1.95, { ...SAND, arc: e._cArc, angle: e._cBase + Math.PI }));
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_clockCharge', e._cC, { dur: 1.95 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 1.95) {
        e.lift = 0.78 * Math.sin(Math.min(1, e.st / 1.95) * Math.PI * 0.5);
        e.root.rotation.y = e._cBase;
      } else {
        e.lift = 0.78 * Math.max(0, 1 - (e.st - 1.95) / 3.2);
      }
      const gap = 0.78;
      while (e._cTele < 5 && e.st >= 1.95 + e._cTele * gap - 0.78) {
        const i = e._cTele++;
        const a = e._cBase + i * e._cStep;
        trackTele(e, api.tele(e._cC, e._cR, 0.78, { ...SAND, arc: e._cArc, angle: a }));
        trackTele(e, api.tele(e._cC, e._cR, 0.78, { ...SAND, arc: e._cArc, angle: a + Math.PI }));
      }
      while (e._cHit < 5 && e.st >= 1.95 + e._cHit * gap) {
        const i = e._cHit++;
        const a = e._cBase + i * e._cStep;
        e.root.rotation.y = a;
        api.sfx(i % 2 === 0 ? 'bigBoom' : 'swing3'); api.shake(0.28);
        api.fx(e, 'b_sandJets', e._cC, { ang: a, L: e._cR, arc: e._cArc });
        api.fx(e, 'b_sandJets', e._cC, { ang: a + Math.PI, L: e._cR, arc: e._cArc });
        const once = new Set();
        api.hitArc(e, e._cC, e._cR, a, e._cArc, 1.12, { once, slow: 0.8 });
        api.hitArc(e, e._cC, e._cR, a + Math.PI, e._cArc, 1.12, { once, slow: 0.8 });
      }
      if (e.st > 5.35) { e.lift = 0; clearAllTele(e); api.done(e, api.rand(2.6, 3.2) * enr); }
    },
  };
  sets.hourglassLord = ['b_echoReplay', 'b_chronoFreeze', 'b_slowField'];
  ults.hourglassLord = { move: 'b_hourglassSweep', name: '流沙審判', at: [0.75, 0.5, 0.25] };

  // =========================================================================
  // 2. 冰晶狼 iceWolf (80) — 極速獵手：折返衝刺、突襲撕咬後撤、側奔冰刃、大絕「月夜狼嚎」
  // =========================================================================
  styles.iceWolf = {
    spd: 1.6, cd: 0.95, keep: [4.5, 9.5], strafe: 1.25, combo: [2, 3], gap: 0.4, rest: 2.55, noAdds: true,
    chase(e) {
      if (e.hidden) api.hide(e, false);
      return false;
    },
  };

  fx.b_iceCharge = (at, o) => {
    const dur = o.dur || 0.7;
    api.emit(at, { shape: 'flake', col: '#45c4ff', edge: '#0a2d66', path: 'converge', n: 20, R: o.R || 3.2, R0: 0.4, H: 2.0, life: dur * 0.85, stag: dur * 0.15, size: 0.62 });
    api.emit(at, { shape: 'shard', col: '#b8f0ff', edge: '#114488', path: 'orbit', n: 10, R: 1.8, H: 1.9, turn: 2.0, life: dur, size: 0.58 });
  };
  fx.b_wolfAim = (at, o) => {
    const ang = o.ang || 0, L = o.L || 15.0, dur = o.dur || 0.6;
    api.emit(at, { shape: 'shard', col: '#1a7cff', edge: '#041642', path: 'line', n: 18, L, W: 1.25, H: 1.0, rot: ang, life: dur, stag: 0.06, size: 0.78 });
  };
  fx.b_blizzardTrail = (at, o) => {
    const ang = o.ang || 0, L = o.L || 15.0;
    api.emit(at, { shape: 'flake', col: '#d8f9ff', edge: '#0a2d66', path: 'line', n: 28, L, W: 2.5, H: 2.2, rot: ang, life: 0.8, stag: 0.2, size: 0.92 });
    api.emit(at, { shape: 'shard', col: '#28a6ff', edge: '#071f4f', path: 'line', n: 22, L, W: 2.2, H: 1.7, rot: ang, life: 0.75, stag: 0.18, size: 0.86 });
  };
  moves.b_zigzagHunt = {
    warn: 0.68, range: [0, 19], w: 4,
    start(e, p) {
      clearAllTele(e);
      e._zhSeg = 0; e._zhPhase = 0; e._zhT0 = 0;
      const setupSeg = (warnDur) => {
        e._zhFrom = e.pos.clone();
        e._zhAng = api.ang(e.pos, p);
        const d = api.dist(e.pos, p);
        e._zhLen = Math.min(Math.max(d + 5.0, 12.0), 17.5);
        e._zhHit = new Set();
        e._zhWarn = warnDur;
        e.root.rotation.y = e._zhAng;
        const t = api.tele(e._zhFrom, 0, warnDur, { rect: [e._zhLen, 2.5], angle: e._zhAng });
        if (e._zhSeg === 0) e.tele = t;
        trackTele(e, t);
        api.fx(e, 'b_wolfAim', e._zhFrom, { ang: e._zhAng, L: e._zhLen, dur: warnDur });
        api.anim(e, 'idle');
      };
      e._setupSeg = setupSeg;
      setupSeg(0.68);
      api.fx(e, 'b_iceCharge', e.pos, { dur: 0.65, R: 2.8 });
    },
    update(e, dt, p, dist, big, enr) {
      const segT = e.st - e._zhT0;
      e.root.rotation.y = e._zhAng;
      if (e._zhPhase === 0) {
        e.lean = -0.34 * Math.min(1, segT / e._zhWarn);
        e.sq = 0.28 * Math.min(1, segT / e._zhWarn);
        if (segT >= e._zhWarn) {
          e._zhPhase = 1; e._zhT0 = e.st; clearAllTele(e);
          api.sfx('ice'); api.shake(0.22);
          api.anim(e, 'charge', { speed: 2.0 });
          api.fx(e, 'b_blizzardTrail', e._zhFrom, { ang: e._zhAng, L: e._zhLen });
        }
        return;
      }
      if (e._zhPhase === 1) {
        const dashDur = 0.64;
        const k = Math.min(1, segT / dashDur);
        const cur = clampIn(api.at(e._zhFrom, e._zhAng, e._zhLen * k), 1.3);
        e.pos.x = cur.x; e.pos.z = cur.z;
        e.lean = 0.42; e.sq = -0.15;
        api.hitRect(e, e._zhFrom, e._zhAng, e._zhLen * k + 1.0, 2.5, 0.36, { once: e._zhHit, slow: 0.8, push: 0.4 });
        if (k >= 1) {
          e._zhSeg++;
          if (e._zhSeg < 3) {
            e._zhPhase = 0; e._zhT0 = e.st;
            e._setupSeg(0.48);
          } else {
            e._zhPhase = 2; e._zhT0 = e.st;
            api.anim(e, 'idle');
          }
        }
        return;
      }
      e.lean = 0; e.sq = 0.12 * Math.max(0, 1 - segT / 0.35);
      if (segT > 0.42) { e.sq = 0; clearAllTele(e); api.done(e, api.rand(2.2, 2.8) * enr); }
    },
  };

  fx.b_iceClaw = (at, o) => {
    const ang = o.ang || 0, L = o.L || 5.8;
    for (const off of [-0.34, 0, 0.34]) {
      api.emit(at, { shape: 'shard', col: off === 0 ? '#a8f0ff' : '#2ea8ff', edge: '#082558', path: 'line', n: 11, L, W: 0.9, H: 1.5, rot: ang + off, life: 0.44, stag: 0.08, size: 0.78 });
    }
    api.emit(at, { shape: 'flake', col: '#d8f8ff', edge: '#12468a', path: 'burst', n: 16, R: L * 0.65, H: 1.9, life: 0.5, size: 0.68 });
    api.skFx('bSwing', at, { R: L, rot: ang, arc: 1.65, th: 'ice' });
  };
  moves.b_biteRetreat = {
    warn: 0.54, range: [0, 10.5], w: 4,
    start(e, p) {
      clearAllTele(e);
      e._brFrom = e.pos.clone();
      e._brAng = api.ang(e.pos, p);
      const d = Math.max(0, api.dist(e.pos, p) - 2.3);
      e._brLunge = clampIn(api.at(e.pos, e._brAng, Math.min(d, 5.5)), 1.5);
      e._brBack = clampIn(api.at(e._brLunge, e._brAng + Math.PI + api.rand(-0.45, 0.45), 7.5), 1.6);
      e.root.rotation.y = e._brAng;
      e.tele = trackTele(e, api.tele(e._brLunge, 5.2, 0.54, { arc: 1.65, angle: e._brAng }));
      api.anim(e, 'swing', { loop: false, speed: 1.1 });
      api.fx(e, 'b_wolfAim', e.pos, { ang: e._brAng, L: Math.min(d, 5.5) + 4.5, dur: 0.52 });
      api.fx(e, 'b_iceCharge', e.pos, { dur: 0.52, R: 2.4 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._brAng;
      if (e.st < 0.54) {
        const k = Math.max(0, (e.st - 0.24) / 0.30);
        e.pos.lerpVectors(e._brFrom, e._brLunge, k);
        e.lean = k > 0 ? 0.36 : -0.3;
        return;
      }
      if (!e.hitDone) {
        e.hitDone = true; clearAllTele(e);
        e.pos.copy(e._brLunge);
        api.sfx('ice'); api.sfx('swing3'); api.shake(0.22);
        api.fx(e, 'b_iceClaw', e.pos, { ang: e._brAng, L: 5.4 });
        api.hitArc(e, e.pos, 5.2, e._brAng, 1.65, 0.48, { slow: 0.9, push: 0.5 });
      }
      // 咬完立刻高速後躍退開
      if (e.st >= 0.66 && e.st <= 1.06) {
        const k = (e.st - 0.66) / 0.40;
        e.pos.lerpVectors(e._brLunge, e._brBack, k);
        e.lift = Math.sin(k * Math.PI) * 1.3;
        e.lean = -0.25;
      }
      if (e.st > 1.22) { e.lift = 0; e.lean = 0; api.done(e, api.rand(1.8, 2.4) * enr); }
    },
  };

  moves.b_frostSweep = {
    warn: 0.72, range: [0, 16.5], w: 3,
    start(e, p) {
      clearAllTele(e);
      e._fsAng = api.ang(e.pos, p);
      e._fsSide = api.rand(0, 1) < 0.5 ? 1 : -1;
      e._fsFrom = e.pos.clone();
      e._fsTo = clampIn(api.at(e.pos, e._fsAng + e._fsSide * 1.15, 7.2), 1.6);
      e.tele = trackTele(e, api.tele(e.pos, 11.5, 0.72, { arc: 1.25, angle: e._fsAng }));
      api.anim(e, 'charge', { speed: 1.4 });
      api.fx(e, 'b_wolfAim', e.pos, { ang: e._fsAng, L: 11.0, dur: 0.7 });
      api.fx(e, 'b_iceCharge', e.pos, { dur: 0.7, R: 2.8 });
    },
    update(e, dt, p, dist, big, enr) {
      const k = Math.min(1, e.st / 0.72);
      e.pos.lerpVectors(e._fsFrom, e._fsTo, k);
      e.root.rotation.y = api.ang(e.pos, p);
      if (e.st >= 0.72 && !e.hitDone) {
        e.hitDone = true; clearAllTele(e);
        const a = api.ang(e.pos, p);
        api.sfx('ice'); api.shake(0.2);
        api.fx(e, 'b_iceClaw', e.pos, { ang: a, L: 6.2 });
        for (let i = -2; i <= 2; i++) {
          api.shot(e, a + i * 0.24, 9.8, 0.42, { th: 'ice', size: 1.15, life: 2.1, slow: 0.7 });
        }
      }
      if (e.st > 1.25) api.done(e, api.rand(1.9, 2.6) * enr);
    },
  };

  fx.b_wolfHowlCharge = (at, o) => {
    const dur = o.dur || 1.9;
    api.emit(at, { shape: 'moon', col: '#c2e8ff', edge: '#0b2566', path: 'orbit', n: 16, R: 2.9, H: 4.2, turn: 2.2, life: dur, size: 0.92 });
    api.emit(at, { shape: 'flake', col: '#45c8ff', edge: '#082558', path: 'converge', n: 34, R: 5.8, R0: 0.6, H: 3.4, life: dur * 0.82, stag: dur * 0.18, size: 0.76 });
  };
  fx.b_wolfPhantom = (at, o) => {
    const ang = o.ang || 0, L = o.L || 40.0;
    api.emit(at, { shape: 'shard', col: '#28a6ff', edge: '#071f4f', path: 'line', n: 18, L, W: 3.4, H: 2.0, rot: ang, life: 0.56, stag: 0.18, size: 1.02 });
    api.emit(at, { shape: 'moon', col: '#d8f6ff', edge: '#113f88', path: 'line', n: 12, L, W: 2.8, H: 2.2, rot: ang, life: 0.54, stag: 0.2, size: 0.9 });
  };
  moves.b_moonWolfHowl = {
    warn: 1.9, range: [0, 22], w: 0,
    start(e, p) {
      clearAllTele(e);
      e._wWaves = [];
      e._wBuilt = 0; e._wHit = 0;
      const mkWave = (center, baseAng, dur) => {
        const lanes = [], perp = baseAng + Math.PI / 2, step = 6.8;
        // 以場地圓心鋪滿整張 R=20 場地，同時相位對齊玩家位置，保證玩家無論在中或邊都必有一道直壓且全場均勻覆蓋
        const proj = center.x * Math.sin(perp) + center.z * Math.cos(perp);
        const phase = ((proj % step) + step) % step;
        const origin = new api.THREE.Vector3(0, 0, 0);
        for (let off = phase - step * 3; off <= 20.5; off += step) {
          if (off < -20.5) continue;
          const mid = api.at(origin, perp, off);
          const startPos = api.at(mid, baseAng + Math.PI, 21.0);
          lanes.push({ pos: startPos, ang: baseAng, len: 42.0, wid: 4.0 });
          const t = api.tele(startPos, 0, dur, { rect: [42.0, 4.0], angle: baseAng });
          if (!e.tele && e._wBuilt === 0) e.tele = t;
          trackTele(e, t);
        }
        return lanes;
      };
      e._mkWave = mkWave;
      e._baseA = api.ang(e.pos, p);
      e._wWaves.push(mkWave(p.clone(), e._baseA, 1.9));
      e._wBuilt = 1;
      api.anim(e, 'cast', { loop: false });
      api.sfx('cast_roar');
      api.fx(e, 'b_wolfHowlCharge', e.pos, { dur: 1.9 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 1.9) {
        e.lean = -0.35 * Math.sin(Math.min(1, e.st / 1.9) * Math.PI * 0.5);
        e.lift = 0.55 * Math.sin(Math.min(1, e.st / 1.9) * Math.PI * 0.5);
      } else {
        e.lean = 0; e.lift = 0.55 * Math.max(0, 1 - (e.st - 1.9) / 2.2);
      }
      if (e._wBuilt === 1 && e.st >= 1.92) {
        e._wWaves.push(e._mkWave(p.clone(), e._baseA + Math.PI / 2, 0.96));
        e._wBuilt = 2;
      }
      if (e._wBuilt === 2 && e.st >= 2.88) {
        e._wWaves.push(e._mkWave(p.clone(), e._baseA + Math.PI / 4, 0.96));
        e._wBuilt = 3;
      }
      const fireT = [1.90, 2.88, 3.84];
      while (e._wHit < e._wWaves.length && e.st >= fireT[e._wHit]) {
        const lanes = e._wWaves[e._wHit++];
        const once = new Set();
        api.sfx('ice'); api.shake(0.32);
        for (const ln of lanes) {
          api.fx(e, 'b_wolfPhantom', ln.pos, { ang: ln.ang, L: ln.len });
          api.hitRect(e, ln.pos, ln.ang, ln.len, ln.wid, 1.28, { once, slow: 0.9 });
        }
      }
      if (e.st > 4.35) { e.lean = 0; e.lift = 0; clearAllTele(e); api.done(e, api.rand(2.2, 2.8) * enr); }
    },
  };
  sets.iceWolf = ['b_zigzagHunt', 'b_biteRetreat', 'b_frostSweep'];
  ults.iceWolf = { move: 'b_moonWolfHowl', name: '月夜狼嚎', at: [0.75, 0.5, 0.25] };

  // =========================================================================
  // 3. 雪人大叔 snowman (88) — 遠程投手：場邊反彈大雪球、拋物線連投、小雪人砲塔、大絕「大雪崩」
  // =========================================================================
  styles.snowman = {
    spd: 0.9, cd: 0.9, keep: [10.5, 14.5], strafe: 0.5, noAdds: true,
    chase(e) {
      if (e.hidden) api.hide(e, false);
      return false;
    },
  };

  fx.b_snowRollStep = (at, o) => {
    const r = o.r || 1.3, sz = o.sz || 1.05;
    api.emit(at, { shape: 'smoke', col: '#eaf6ff', edge: '#0a2b68', path: 'burst', n: 14, R: r * 1.1, H: r * 1.5, life: 0.55, size: sz * 1.5, op: 0.95 });
    api.emit(at, { shape: 'flake', col: '#1f98ff', edge: '#061c4c', path: 'swirl', n: 12, R0: r * 0.2, R: r * 1.1, H: r * 1.6, turn: 1.6, life: 0.55, size: sz * 0.98 });
  };
  fx.b_snowBurst = (at, o) => {
    const r = o.r || 2.2;
    api.emit(at, { shape: 'rock', col: '#dff5ff', edge: '#0a2a66', path: 'burst', n: 24, R: r * 1.35, H: 2.8, life: 0.68, size: 1.05 });
    api.emit(at, { shape: 'flake', col: '#1a96ff', edge: '#061d4e', path: 'ring', n: 18, R0: 0.4, R: r * 1.4, H: 1.8, life: 0.62, size: 0.9 });
    api.skFx('bPop', at, { R: r, th: 'ice' });
  };
  fx.b_snowAim = (at, o) => {
    const ang = o.ang || 0, L = o.L || 16.0, dur = o.dur || 0.85;
    api.emit(at, { shape: 'flake', col: '#1b88ff', edge: '#051a48', path: 'line', n: 16, L, W: 2.0, H: 1.1, rot: ang, life: dur, stag: 0.08, size: 0.84 });
  };
  moves.b_bounceSnowball = {
    warn: 0.92, range: [0, 20], w: 4,
    start(e, p) {
      clearAllTele(e);
      const a0 = api.ang(e.pos, p);
      e._sbAng = a0;
      e._sbBalls = [0, 0.6].map((off) => ({
        pos: e.pos.clone(),
        vx: Math.sin(a0 + off) * 14,
        vz: Math.cos(a0 + off) * 14,
        bounced: false,
        hit1: new Set(),
        hit2: new Set(),
        stepT: 0,
      }));
      e._sbDone = false;
      e.root.rotation.y = a0;
      e.tele = trackTele(e, api.tele(e.pos, 0, 0.92, { rect: [18.0, 2.8], angle: a0 }));
      trackTele(e, api.tele(e.pos, 0, 0.92, { rect: [18.0, 2.8], angle: a0 + 0.6 }));
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_iceCharge', e.pos, { dur: 0.88, R: 3.0 });
      api.fx(e, 'b_snowAim', e.pos, { ang: a0, L: 16.0, dur: 0.9 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._sbAng;
      if (e.st < 0.92) { e.sq = 0.25 * (e.st / 0.92); return; }
      if (e.sub === 0) {
        e.sub = 1; clearAllTele(e); api.sfx('swing3');
        for (const b of e._sbBalls) api.fx(e, 'b_snowRollStep', b.pos, { r: 1.25, sz: 1.1 });
      }
      const rim = api.arena() - 1.4;
      const runT = e.st - 0.92;
      if (runT <= 2.35) {
        for (const b of e._sbBalls) {
          b.pos.x += b.vx * dt;
          b.pos.z += b.vz * dt;
          const L = Math.hypot(b.pos.x, b.pos.z);
          // 撞到場邊（R=20）立即法線反彈折返！
          if (L >= rim && !b.bounced) {
            b.bounced = true;
            const nx = b.pos.x / L, nz = b.pos.z / L;
            b.pos.x = nx * (rim - 0.2); b.pos.z = nz * (rim - 0.2);
            const dot = b.vx * nx + b.vz * nz;
            b.vx -= 2 * dot * nx; b.vz -= 2 * dot * nz;
            const refA = Math.atan2(b.vx, b.vz);
            api.sfx('ice'); api.shake(0.22);
            api.fx(e, 'b_snowBurst', b.pos, { r: 2.2 });
            trackTele(e, api.tele(b.pos, 0, 1.1, { rect: [18.0, 2.8], angle: refA }));
          }
          b.stepT += dt;
          if (b.stepT >= 0.22) {
            b.stepT = 0;
            api.fx(e, 'b_snowRollStep', b.pos, { r: b.bounced ? 1.55 : 1.3, sz: b.bounced ? 1.28 : 1.05 });
          }
          api.hitCircle(e, b.pos, b.bounced ? 1.5 : 1.45, b.bounced ? 0.5 : 0.68, { once: b.bounced ? b.hit2 : b.hit1, push: 1.3, slow: 1.1 });
        }
      } else if (!e._sbDone) {
        e._sbDone = true; clearAllTele(e);
        for (const b of e._sbBalls) api.fx(e, 'b_snowBurst', b.pos, { r: 2.0 });
      }
      if (e.st > 3.45) { e.sq = 0; clearAllTele(e); api.done(e, api.rand(2.0, 2.7) * enr); }
    },
  };

  fx.b_snowLobWarn = (at, o) => {
    const dur = o.dur || 0.85, R = o.R || 2.7;
    api.emit(at, { shape: 'flake', col: '#1a8cff', edge: '#051a48', path: 'fall', n: 14, R: R * 0.75, H: 6.2, life: dur, stag: 0.08, size: 0.82 });
    api.emit(at, { shape: 'dot', col: '#45b8ff', edge: '#072258', path: 'ring', n: 14, R0: R * 0.85, R: R * 0.98, H: 0.5, life: dur, size: 0.65 });
  };
  fx.b_icicleFall = (at, o) => {
    const R = o.R || 2.7;
    api.emit(at, { shape: 'shard', col: '#1f9eff', edge: '#061c4e', path: 'fall', n: 22, R: R * 0.85, H: 6.8, life: 0.44, stag: 0.08, size: 0.98 });
    api.emit(at, { shape: 'flake', col: '#d8f7ff', edge: '#0b2f70', path: 'ring', n: 16, R0: 0.3, R: R * 1.02, H: 1.6, life: 0.55, size: 0.8 });
    api.skFx('bPop', at, { R: R * 0.85, th: 'ice' });
  };
  moves.b_snowLobBarrage = {
    warn: 0.88, range: [0, 20], w: 4,
    start(e, p) {
      clearAllTele(e);
      e._lbPts = []; e._lbTele = 0; e._lbHit = 0; e._lbOnce = new Set();
      const mkLob = (center) => {
        const pt = clampIn(center.clone(), 2.4);
        e._lbPts.push(pt);
        const t = api.tele(pt, 2.7, 0.88);
        if (e._lbTele === 0) e.tele = t;
        trackTele(e, t);
        api.fx(e, 'b_snowLobWarn', pt, { dur: 0.88, R: 2.7 });
        e._lbTele++;
      };
      e._mkLob = mkLob;
      mkLob(p);
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_iceCharge', e.pos, { dur: 0.85, R: 2.6 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e.ang;
      const tT = [0, 0.34, 0.68, 1.02];
      const hT = [0.88, 1.22, 1.56, 1.90];
      while (e._lbTele < 4 && e.st >= tT[e._lbTele]) {
        const offA = api.rand(0, api.TAU);
        e._mkLob(api.at(p, offA, e._lbTele === 3 ? 0 : api.rand(0.6, 2.2)));
        api.anim(e, 'cast', { loop: false });
      }
      while (e._lbHit < e._lbPts.length && e.st >= hT[e._lbHit]) {
        const pt = e._lbPts[e._lbHit++];
        api.sfx('ice'); api.shake(0.2);
        api.fx(e, 'b_icicleFall', pt, { R: 2.7 });
        api.hitCircle(e, pt, 2.7, 0.62, { once: e._lbOnce, slow: 1.0 });
      }
      if (e.st > 2.35) { clearAllTele(e); api.done(e, api.rand(2.0, 2.6) * enr); }
    },
  };

  moves.b_snowTurret = {
    warn: 0.9, range: [0, 20], w: 3,
    start(e, p) {
      clearAllTele(e);
      e._stAng = api.ang(e.pos, p);
      e.tele = trackTele(e, api.tele(e.pos, 14.0, 0.9, { arc: 0.95, angle: e._stAng }));
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_iceCharge', e.pos, { dur: 0.88, R: 3.4 });
      api.fx(e, 'b_snowAim', e.pos, { ang: e._stAng, L: 12.0, dur: 0.88 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._stAng;
      if (e.st < 0.9) { e.sq = 0.25 * (e.st / 0.9); return; }
      if (!e.hitDone) {
        e.hitDone = true; e.sq = 0; clearAllTele(e);
        api.sfx('ice'); api.shake(0.24);
        // 堆 2 座遠程小冰靈砲塔（場上上限 3 隻），同時雪人大叔拋出 3 顆扇形雪球
        const n = api.adds(e, { n: 2, type: 'iceSpirit', hp: 0.28, atk: 0.45, cap: 3, R: 4.2, angs: [e._stAng + 1.05, e._stAng - 1.05] });
        if (n > 0) api.fx(e, 'b_snowBurst', e.pos, { r: 3.4 });
        for (const off of [-0.34, 0, 0.34]) {
          api.shot(e, e._stAng + off, 9.5, 0.68, { th: 'ice', size: 1.25, life: 2.4, slow: 0.9 });
        }
      }
      if (e.st > 1.55) api.done(e, api.rand(2.3, 3.0) * enr);
    },
  };

  fx.b_avalancheCharge = (at, o) => {
    const dur = o.dur || 2.0;
    api.emit(at, { shape: 'flake', col: '#1f9eff', edge: '#061c4e', path: 'swirl', n: 30, R0: 0.8, R: 4.5, H: 4.4, turn: 2.4, life: dur, size: 0.92 });
    api.emit(at, { shape: 'rock', col: '#9ee8ff', edge: '#082252', path: 'converge', n: 24, R: 6.0, R0: 0.7, H: 3.2, life: dur * 0.82, stag: dur * 0.18, size: 0.88 });
  };
  fx.b_avalancheSlab = (at, o) => {
    const ang = o.ang || 0, L = o.L || 42.0, W = o.W || 18.0;
    api.emit(at, { shape: 'smoke', col: '#eaf6ff', edge: '#0a2c6e', path: 'line', n: 36, L, W: W * 0.88, H: 3.0, rot: ang, life: 0.82, stag: 0.28, size: 1.7, op: 0.95 });
    api.emit(at, { shape: 'rock', col: '#1e9cff', edge: '#061b4a', path: 'line', n: 28, L, W: W * 0.86, H: 2.4, rot: ang, life: 0.78, stag: 0.28, size: 1.15 });
  };
  moves.b_avalanche = {
    warn: 2.0, range: [0, 22], w: 0,
    start(e, p) {
      clearAllTele(e);
      e._avWalls = [];
      e._avBuilt = 0; e._avHit = 0;
      const buildWall = (baseAng, gapCenter, dur) => {
        const perp = baseAng + Math.PI / 2;
        const slabs = [];
        // 兩側各 18m 寬 × 42m 長巨型雪崩牆，中間留 5.2m 唯一安全缺口（半缺口 2.6 + 半牆寬 9.0 = 11.6）
        for (const sgn of [-1, 1]) {
          const mid = api.at(gapCenter, perp, sgn * 11.6);
          const startPos = api.at(mid, baseAng + Math.PI, 21.0);
          slabs.push({ pos: startPos, ang: baseAng, len: 42.0, wid: 18.0 });
          const t = api.tele(startPos, 0, dur, { rect: [42.0, 18.0], angle: baseAng });
          if (sgn === -1 && e._avBuilt === 0) e.tele = t;
          trackTele(e, t);
        }
        return slabs;
      };
      e._buildWall = buildWall;
      e._avAng = api.ang(e.pos, p);
      e._avSide = api.rand(0, 1) < 0.5 ? 1 : -1;
      const gap1 = clampIn(api.at(p, e._avAng + Math.PI / 2, e._avSide * 5.0), 4.5);
      e._avWalls.push(buildWall(e._avAng, gap1, 2.0));
      e._avBuilt = 1;
      api.anim(e, 'cast', { loop: false });
      api.sfx('cast_roar');
      api.fx(e, 'b_avalancheCharge', e.pos, { dur: 2.0 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 2.0) {
        e.sq = 0.3 * Math.sin(Math.min(1, e.st / 2.0) * Math.PI * 0.5);
        e.lift = 0.5 * Math.sin(Math.min(1, e.st / 2.0) * Math.PI * 0.5);
      } else {
        e.sq = 0; e.lift = 0.5 * Math.max(0, 1 - (e.st - 2.0) / 2.2);
      }
      if (e._avBuilt === 1 && e.st >= 2.02) {
        const a2 = e._avAng + Math.PI / 2;
        const gap2 = clampIn(api.at(p, a2 + Math.PI / 2, -e._avSide * 5.0), 4.5);
        e._avWalls.push(e._buildWall(a2, gap2, 1.15));
        e._avBuilt = 2;
      }
      if (e._avBuilt === 2 && e.st >= 3.18) {
        const a3 = e._avAng + Math.PI / 4;
        const gap3 = clampIn(api.at(p, a3 + Math.PI / 2, e._avSide * 5.0), 4.5);
        e._avWalls.push(e._buildWall(a3, gap3, 1.15));
        e._avBuilt = 3;
      }
      const fireT = [2.0, 3.17, 4.33];
      while (e._avHit < e._avWalls.length && e.st >= fireT[e._avHit]) {
        const slabs = e._avWalls[e._avHit++];
        const once = new Set();
        api.sfx('bigBoom'); api.shake(0.36);
        for (const sl of slabs) {
          api.fx(e, 'b_avalancheSlab', sl.pos, { ang: sl.ang, L: sl.len, W: sl.wid });
          api.hitRect(e, sl.pos, sl.ang, sl.len, sl.wid, 1.32, { once, slow: 1.0 });
        }
      }
      if (e.st > 4.85) { e.sq = 0; e.lift = 0; clearAllTele(e); api.done(e, api.rand(2.5, 3.2) * enr); }
    },
  };
  sets.snowman = ['b_bounceSnowball', 'b_snowLobBarrage', 'b_snowTurret'];
  ults.snowman = { move: 'b_avalanche', name: '大雪崩', at: [0.75, 0.5, 0.25] };

  // =========================================================================
  // 4. 霜角巨像 frostColossus (96) — 全場震撼：擴散冰環、冰柱縮場、巨型踩踏、大絕「絕對零度」
  // =========================================================================
  styles.frostColossus = {   // 慢慢走過來，離玩家太遠會跟上（2027-01-01 前是站著不動）
    spd: 0.55, keep: [0, 9], cd: 1.02, noAdds: true,
    chase(e) {
      if (e.hidden) api.hide(e, false);
      return false;
    },
  };

  fx.b_frostRingWave = (at, o) => {
    const r0 = o.r0 || 0.5, r1 = o.r1 || 7.0;
    api.emit(at, { shape: 'shard', col: '#d8f8ff', edge: '#072258', path: 'ring', n: 46, R0: r0, R: r1, H: 2.6, life: 0.72, size: 1.12 });
    api.emit(at, { shape: 'flake', col: '#6ee0ff', edge: '#061a48', path: 'ring', n: 32, R0: r0, R: r1, H: 1.8, life: 0.74, size: 0.96 });
    if (r0 < 2) api.skFx('bSlam', at, { R: 4.5, th: 'ice' });
  };
  fx.b_frostRingWarn = (at, o) => {
    const r0 = o.r0 || 0.5, r1 = o.r1 || 7.0, dur = o.dur || 0.85;
    api.emit(at, { shape: 'dot', col: '#e2faff', edge: '#08255c', path: 'ring', n: 26, R0: (r0 + r1) * 0.48, R: r1 * 0.98, H: 0.8, life: dur, size: 0.78 });
  };
  moves.b_frostRings = {
    warn: 0.95, range: [0, 22], w: 4,
    start(e) {
      clearAllTele(e);
      e._frC = e.pos.clone();
      e._frStage = 0;
      e._frBands = [[0, 7.2], [7.2, 14.2], [14.2, api.arena() + 0.5]];
      e.tele = trackTele(e, api.tele(e._frC, 7.2, 0.95));
      api.anim(e, 'slam', { loop: false, speed: 0.85 });
      api.fx(e, 'b_iceCharge', e._frC, { dur: 0.9, R: 4.0 });
      api.fx(e, 'b_frostRingWarn', e._frC, { r0: 0.5, r1: 7.2, dur: 0.92 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e.ang;
      if (e.st < 0.95) { e.lift = 0.55 * Math.sin((e.st / 0.95) * Math.PI * 0.5); return; }
      const hitT = [0.95, 1.78, 2.61];
      while (e._frStage < 3 && e.st >= hitT[e._frStage]) {
        const i = e._frStage++;
        const [r0, r1] = e._frBands[i];
        clearAllTele(e);
        if (i === 0) e.sq = 0.35;
        api.sfx(i === 0 ? 'bigBoom' : 'ice'); api.shake(0.32);
        api.fx(e, 'b_frostRingWave', e._frC, { r0: Math.max(0.5, r0), r1 });
        api.hitCircle(e, e._frC, r1, i === 0 ? 0.8 : 0.64, { rIn: r0, slow: 1.2, push: i === 0 ? 1.0 : 0.4 });
        if (i < 2) {
          const [nr0, nr1] = e._frBands[i + 1];
          trackTele(e, api.tele(e._frC, nr1, 0.83, { rIn: nr0 }));
          api.fx(e, 'b_frostRingWarn', e._frC, { r0: nr0, r1: nr1, dur: 0.8 });
        }
      }
      e.lift = 0;
      e.sq = e.st < 1.45 ? 0.35 * Math.max(0, 1 - (e.st - 0.95) / 0.5) : 0;
      if (e.st > 3.15) { e.sq = 0; clearAllTele(e); api.done(e, api.rand(2.3, 3.0) * enr); }
    },
  };

  fx.b_icePillarBurst = (at, o) => {
    const R = o.R || 4.0;
    api.emit(at, { shape: 'shard', col: '#1890ff', edge: '#051a4c', path: 'fountain', n: 20, R: R * 0.85, H: 4.8, life: 0.72, size: 1.1 });
    api.emit(at, { shape: 'rock', col: '#cceeff', edge: '#0a2d6b', path: 'ring', n: 14, R0: 0.4, R: R * 0.95, H: 2.2, life: 0.65, size: 0.92 });
    api.skFx('bPop', at, { R: R * 0.85, th: 'ice' });
  };
  moves.b_pillarShrink = {
    warn: 1.05, range: [0, 22], w: 3,
    start(e, p) {
      clearAllTele(e);
      const a0 = api.ang(e.pos, p);
      // 外圍 6 根巨型冰柱把場地縮小，再加 1 根落於玩家腳邊（柱間留清楚縫隙）
      const pts = [clampIn(p.clone(), 2.8)];
      for (let i = 0; i < 6; i++) {
        const a = a0 + i * (Math.PI / 3) + 0.35;
        pts.push(new api.THREE.Vector3(Math.sin(a) * 14.5, 0, Math.cos(a) * 14.5));
      }
      e._psPts = pts;
      for (let i = 0; i < pts.length; i++) {
        const R = i === 0 ? 3.5 : 4.6;
        const t = api.tele(pts[i], R, 1.05);
        if (i === 0) e.tele = t;
        trackTele(e, t);
      }
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_iceCharge', e.pos, { dur: 1.0, R: 4.2 });
      api.fx(e, 'b_snowLobWarn', pts[0], { dur: 1.0, R: 3.5 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e.ang;
      if (e.st < 1.05) { e.sq = 0.24 * (e.st / 1.05); return; }
      if (!e.hitDone) {
        e.hitDone = true; e.sq = 0; clearAllTele(e);
        api.sfx('ice'); api.sfx('bigBoom'); api.shake(0.36);
        const once = new Set();
        for (let i = 0; i < e._psPts.length; i++) {
          const pt = e._psPts[i], R = i === 0 ? 3.5 : 4.6;
          api.fx(e, 'b_icePillarBurst', pt, { R });
          api.hitCircle(e, pt, R, 0.84, { once, slow: 1.0 });
        }
      }
      if (e.st > 1.85) api.done(e, api.rand(2.4, 3.1) * enr);
    },
  };

  fx.b_fissureBlast = (at, o) => {
    const base = o.base || 0, L = o.L || 15.0;
    api.skFx('bSlam', at, { R: 4.6, th: 'ice' });
    api.skFx('bSwing', at, { R: L * 0.82, rot: base, arc: 1.9, th: 'ice' });
    for (let i = -2; i <= 2; i++) {
      const a = base + i * 0.4;
      api.emit(at, { shape: 'shard', col: '#188eff', edge: '#05194a', path: 'line', n: 18, L, W: 2.0, H: 2.5, rot: a, life: 0.72, stag: 0.14, size: 1.02 });
    }
  };
  moves.b_colossusStomp = {
    warn: 1.05, range: [0, 22], w: 3,
    start(e, p) {
      clearAllTele(e);
      e._fBase = api.ang(e.pos, p);
      e._fLen = 15.5;
      e.tele = trackTele(e, api.tele(e.pos, e._fLen, 1.05, { arc: 1.9, angle: e._fBase }));
      api.anim(e, 'slam', { loop: false, speed: 0.8 });
      api.fx(e, 'b_iceCharge', e.pos, { dur: 1.0, R: 4.5 });
      for (const off of [-0.6, 0, 0.6]) api.fx(e, 'b_snowAim', e.pos, { ang: e._fBase + off, L: e._fLen, dur: 1.0 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._fBase;
      if (e.st < 1.05) { e.lift = 0.65 * Math.sin((e.st / 1.05) * Math.PI * 0.5); return; }
      if (!e.hitDone) {
        e.hitDone = true; e.lift = 0; e.sq = 0.38; clearAllTele(e);
        api.sfx('bigBoom'); api.sfx('ice'); api.shake(0.4);
        api.fx(e, 'b_fissureBlast', e.pos, { base: e._fBase, L: e._fLen });
        api.hitArc(e, e.pos, e._fLen, e._fBase, 1.9, 0.92, { slow: 1.4, push: 1.4 });
      }
      e.sq = 0.38 * Math.max(0, 1 - (e.st - 1.05) / 0.5);
      if (e.st > 1.9) { e.sq = 0; api.done(e, api.rand(2.5, 3.1) * enr); }
    },
  };

  fx.b_zeroCharge = (at, o) => {
    const dur = o.dur || 2.05;
    api.emit(at, { shape: 'flake', col: '#1f9eff', edge: '#061a48', path: 'converge', n: 38, R: 7.5, R0: 0.8, H: 4.5, life: dur * 0.82, stag: dur * 0.18, size: 0.94 });
    api.emit(at, { shape: 'shard', col: '#d8f8ff', edge: '#0c3070', path: 'orbit', n: 20, R: 3.4, H: 4.0, turn: 2.5, life: dur, size: 0.9 });
  };
  fx.b_zeroBlast = (at, o) => {
    const R = o.R || 20.0;
    api.emit(at, { shape: 'shard', col: '#188eff', edge: '#051844', path: 'ring', n: 60, R0: 1.2, R, H: 3.8, life: 0.85, stag: 0.12, size: 1.18 });
    api.emit(at, { shape: 'flake', col: '#e2f9ff', edge: '#0a2b68', path: 'ring', n: 44, R0: 3.0, R: R * 1.02, H: 2.8, life: 0.92, stag: 0.14, size: 1.08 });
    api.skFx('bNova', at, { R: 7.5, th: 'ice' });
  };
  moves.b_absoluteZero = {
    warn: 2.05, range: [0, 22], w: 0,
    start(e, p) {
      clearAllTele(e);
      const a0 = api.ang(e.pos, p) + Math.PI / 2;
      const s1 = clampIn(api.at(p, a0, 5.4), 3.6);
      const s2 = clampIn(api.at(p, a0 + Math.PI, 5.4), 3.6);
      e._zSafes = [s1, s2];
      e._zSafes2 = null;
      e._zStage = 0;
      e.tele = trackTele(e, api.safe(s1, 3.4, 2.08));
      trackTele(e, api.safe(s2, 3.4, 2.08));
      api.anim(e, 'cast', { loop: false });
      api.sfx('cast_nova');
      api.fx(e, 'b_zeroCharge', e.pos, { dur: 2.05 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 2.05) {
        e.lift = 0.78 * Math.sin((e.st / 2.05) * Math.PI * 0.5);
        return;
      }
      e.lift = 0.78 * Math.max(0, 1 - (e.st - 2.05) / 1.8);
      if (e._zStage === 0 && e.st >= 2.05) {
        e._zStage = 1; clearAllTele(e);
        api.sfx('bigBoom'); api.sfx('ice'); api.shake(0.42);
        api.fx(e, 'b_zeroBlast', e.pos, { R: api.arena() });
        api.hitOutside(e, e._zSafes, 3.4, 1.54, { slow: 1.3 });
        // 第 2 波：綠色安全圈移位到垂直方向 5.6 公尺處，迫使玩家換位跑圈！
        const a1 = api.ang(e.pos, p);
        const s3 = clampIn(api.at(p, a1 + 0.65, 5.6), 3.6);
        const s4 = clampIn(api.at(p, a1 - 2.5, 5.6), 3.6);
        e._zSafes2 = [s3, s4];
        trackTele(e, api.safe(s3, 3.4, 1.32));
        trackTele(e, api.safe(s4, 3.4, 1.32));
      }
      if (e._zStage === 1 && e.st >= 3.35) {
        e._zStage = 2; clearAllTele(e);
        api.sfx('bigBoom'); api.sfx('ice'); api.shake(0.45);
        api.fx(e, 'b_zeroBlast', e.pos, { R: api.arena() });
        api.hitOutside(e, e._zSafes2, 3.4, 1.60, { slow: 1.5, root: 0.55 });
      }
      if (e.st > 4.0) { e.lift = 0; clearAllTele(e); api.done(e, api.rand(2.4, 3.0) * enr); }
    },
  };
  sets.frostColossus = ['b_frostRings', 'b_pillarShrink', 'b_colossusStomp'];
  ults.frostColossus = { move: 'b_absoluteZero', name: '絕對零度', at: [0.75, 0.5, 0.25] };

  // =========================================================================
  // 5. 暗影騎士長 darkLord (104) — 瞬移刺客連段：背刺瞬步四連斬、影分身合擊、瞬閃十字斬、大絕「千劍墜落」
  // =========================================================================
  styles.darkLord = {
    spd: 1.2, cd: 0.85, keep: [1.5, 4.5], strafe: 0.65, combo: [2, 2], gap: 0.5, rest: 2.1, noAdds: true,
    chase(e) {
      if (e.hidden) api.hide(e, false);
      return false;
    },
  };

  fx.b_shadowBlink = (at) => {
    api.emit(at, { shape: 'smoke', col: '#4a126e', edge: '#ff5ec2', path: 'burst', n: 18, R: 1.9, H: 2.8, life: 0.45, size: 1.1, op: 0.92 });
    api.emit(at, { shape: 'sword', col: '#ff52ba', edge: '#ffe8fa', path: 'ring', n: 10, R0: 0.4, R: 2.2, H: 1.8, life: 0.4, size: 0.85 });
  };
  fx.b_shadowCharge = (at, o) => {
    const dur = o.dur || 0.75;
    api.emit(at, { shape: 'smoke', col: '#7c22a8', edge: '#ff66c4', path: 'converge', n: 20, R: o.R || 3.4, R0: 0.4, H: 2.4, life: dur * 0.85, stag: dur * 0.15, size: 0.82 });
    api.emit(at, { shape: 'sword', col: '#ff52b8', edge: '#2a0526', path: 'orbit', n: 10, R: 2.0, H: 2.5, turn: 2.2, life: dur, size: 0.74 });
  };
  fx.b_shadowAim = (at, o) => {
    const ang = o.ang || 0, L = o.L || 8.0, dur = o.dur || 0.5;
    api.emit(at, { shape: 'sword', col: '#ff52ba', edge: '#ffe8fa', path: 'line', n: 12, L, W: 1.2, H: 1.2, rot: ang, life: dur, stag: 0.06, size: 0.82 });
  };
  fx.b_shadowSlash = (at, o) => {
    const ang = o.ang || 0, L = o.L || 5.4, big = !!o.big;
    api.emit(at, { shape: 'sword', col: '#ff52ba', edge: '#ffe8fa', path: 'line', n: big ? 16 : 12, L, W: 1.6, H: 1.6, rot: ang, life: 0.42, stag: 0.08, size: big ? 1.15 : 0.96 });
    api.skFx('bSwing', at, { R: L, rot: ang, arc: big ? 2.0 : 1.65, th: 'shadow' });
  };
  moves.b_blinkCombo = {
    warn: 0.50, range: [0, 18], w: 4,
    start(e, p) {
      clearAllTele(e);
      // 瞬移到玩家背後（反向 +3.0m）
      api.fx(e, 'b_shadowBlink', e.pos, {});
      const behind = api.ang(e.pos, p);
      const dst = api.at(p, behind, 3.0);
      api.blink(e, dst.x, dst.z, 2.3);
      api.sfx('cast_blink');
      api.fx(e, 'b_shadowBlink', e.pos, {});
      e._bcAng = api.ang(e.pos, p);
      e._bcStep = 0; e._bcSwapped = false;
      e.tele = trackTele(e, api.tele(e.pos, 5.2, 0.50, { arc: 1.65, angle: e._bcAng }));
      api.anim(e, 'swing', { loop: false, speed: 1.35 });
      api.fx(e, 'b_shadowAim', e.pos, { ang: e._bcAng, L: 5.2, dur: 0.48 });
    },
    update(e, dt, p, dist, big, enr) {
      // 4 段快斬：0.50(斬1) → 0.98(斬2) → 1.16(瞬移換邊) → 1.64(斬3) → 2.16(終結突刺)
      if (e._bcStep === 0 && e.st >= 0.50) {
        e._bcStep = 1; clearAllTele(e);
        api.sfx('swing3'); api.shake(0.16);
        api.fx(e, 'b_shadowSlash', e.pos, { ang: e._bcAng, L: 5.2 });
        api.hitArc(e, e.pos, 5.2, e._bcAng, 1.65, 0.27);
        // 立刻預警第 2 斬
        e._bcAng = api.ang(e.pos, p);
        trackTele(e, api.tele(e.pos, 5.2, 0.48, { arc: 1.65, angle: e._bcAng }));
        api.anim(e, 'swing', { loop: false, speed: 1.35 });
        api.fx(e, 'b_shadowAim', e.pos, { ang: e._bcAng, L: 5.2, dur: 0.46 });
      }
      if (e._bcStep === 1 && e.st >= 0.98) {
        e._bcStep = 2; clearAllTele(e);
        api.sfx('swing3'); api.shake(0.18);
        api.fx(e, 'b_shadowSlash', e.pos, { ang: e._bcAng, L: 5.2 });
        api.hitArc(e, e.pos, 5.2, e._bcAng, 1.65, 0.29);
      }
      if (!e._bcSwapped && e.st >= 1.16) {
        e._bcSwapped = true;
        // 玩家已經退開才瞬移追上去；還在旁邊就原地轉身接第 3 斬
        if (dist > 5) {
          api.fx(e, 'b_shadowBlink', e.pos, {});
          const dst2 = api.at(p, api.ang(p, e.pos), 3.1);
          api.blink(e, dst2.x, dst2.z, 2.3);
          api.sfx('cast_blink');
          api.fx(e, 'b_shadowBlink', e.pos, {});
        }
        e._bcAng = api.ang(e.pos, p);
        trackTele(e, api.tele(e.pos, 5.8, 0.48, { arc: 1.95, angle: e._bcAng }));
        api.anim(e, 'swing', { loop: false, speed: 1.3 });
        api.fx(e, 'b_shadowAim', e.pos, { ang: e._bcAng, L: 5.8, dur: 0.46 });
      }
      if (e._bcStep === 2 && e.st >= 1.64) {
        e._bcStep = 3; clearAllTele(e);
        api.sfx('swing3'); api.shake(0.22);
        api.fx(e, 'b_shadowSlash', e.pos, { ang: e._bcAng, L: 5.8, big: true });
        api.hitArc(e, e.pos, 5.8, e._bcAng, 1.95, 0.34, { push: 0.4 });
        // 第 4 段突刺預警
        e._bcAng = api.ang(e.pos, p);
        trackTele(e, api.tele(e.pos, 0, 0.52, { rect: [8.8, 2.3], angle: e._bcAng }));
        api.fx(e, 'b_shadowAim', e.pos, { ang: e._bcAng, L: 8.8, dur: 0.5 });
      }
      if (e._bcStep === 3 && e.st >= 2.16) {
        e._bcStep = 4; clearAllTele(e);
        api.sfx('boom'); api.shake(0.25);
        api.fx(e, 'b_shadowSlash', e.pos, { ang: e._bcAng, L: 8.8, big: true });
        api.hitRect(e, e.pos, e._bcAng, 8.8, 2.3, 0.42, { push: 0.8 });
      }
      e.root.rotation.y = e._bcAng;
      if (e.st > 2.55) { clearAllTele(e); api.done(e, api.rand(1.6, 2.2) * enr); }
    },
  };

  fx.b_shadowCloneSlash = (at, o) => {
    const ang = o.ang || 0, L = o.L || 11.5;
    api.emit(at, { shape: 'smoke', col: '#4a126e', edge: '#ff5ec2', path: 'burst', n: 16, R: 1.4, H: 2.6, life: 0.6, size: 1.05, op: 0.9 });
    api.emit(at, { shape: 'sword', col: '#ff52ba', edge: '#ffe8fa', path: 'line', n: 18, L, W: 1.6, H: 1.6, rot: ang, life: 0.52, stag: 0.1, size: 1.12 });
    api.emit(at, { shape: 'shard', col: '#c85eff', edge: '#240533', path: 'line', n: 12, L, W: 1.4, H: 1.4, rot: ang, life: 0.46, stag: 0.1, size: 0.8 });
  };
  moves.b_shadowTriSlash = {
    warn: 0.90, range: [0, 18], w: 4,
    start(e, p) {
      clearAllTele(e);
      if (api.dist(e.pos, p) < 3.5) {   // 貼身時才瞬移拉開
        api.fx(e, 'b_shadowBlink', e.pos, {});
        const awayA = api.ang(p, e.pos) + api.rand(-0.8, 0.8);
        const bDst = api.at(p, awayA, 6.5);
        api.blink(e, bDst.x, bDst.z, 3.0);
        api.sfx('cast_blink');
        api.fx(e, 'b_shadowBlink', e.pos, {});
      }
      const c = clampIn(p.clone(), 2.8), a0 = api.ang(e.pos, p);
      e._triLanes = [];
      for (let i = 0; i < 3; i++) {
        const a = a0 + i * (Math.PI * 2 / 3);
        const startPos = clampIn(api.at(c, a + Math.PI, 5.5), 1.4);
        const slashAng = api.ang(startPos, c);
        e._triLanes.push({ pos: startPos, ang: slashAng, len: 11.5, wid: 2.2 });
        const t = api.tele(startPos, 0, 0.90, { rect: [11.5, 2.2], angle: slashAng });
        if (i === 0) e.tele = t;
        trackTele(e, t);
        api.fx(e, 'b_shadowAim', startPos, { ang: slashAng, L: 11.0, dur: 0.88 });
      }
      api.anim(e, 'cast', { loop: false });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e.ang;
      if (e.st < 0.90) { e.lean = -0.22 * (e.st / 0.90); return; }
      if (!e.hitDone) {
        e.hitDone = true; e.lean = 0.35; clearAllTele(e);
        api.sfx('swing3'); api.sfx('cast_blink'); api.shake(0.3);
        const once = new Set();
        for (const ln of e._triLanes) {
          api.fx(e, 'b_shadowCloneSlash', ln.pos, { ang: ln.ang, L: ln.len });
          api.hitRect(e, ln.pos, ln.ang, ln.len, ln.wid, 0.84, { once });
        }
      }
      if (e.st > 1.65) { e.lean = 0; api.done(e, api.rand(1.8, 2.4) * enr); }
    },
  };

  fx.b_crossBeam = (at, o) => {
    const base = o.base || 0, L = o.L || 15.0;
    api.skFx('bNova', at, { R: 3.0, th: 'shadow' });
    for (let i = 0; i < 4; i++) {
      const a = base + i * (Math.PI / 2);
      api.emit(at, { shape: 'sword', col: '#ff52b8', edge: '#ffe8fa', path: 'line', n: 16, L, W: 1.7, H: 1.7, rot: a, life: 0.56, stag: 0.12, size: 1.12 });
    }
  };
  moves.b_phantomCross = {
    warn: 0.85, range: [0, 18], w: 3,
    start(e, p) {
      clearAllTele(e);
      api.fx(e, 'b_shadowBlink', e.pos, {});
      const sideA = api.ang(p, e.pos) + Math.PI / 2 * (api.rand(0, 1) < 0.5 ? 1 : -1);
      const dst = api.at(p, sideA, 4.8);
      api.blink(e, dst.x, dst.z, 2.6);
      api.sfx('cast_blink');
      api.fx(e, 'b_shadowBlink', e.pos, {});
      e._crBase = api.ang(e.pos, p);
      e._crLen = 15.0;
      e._crStage = 0;
      for (let i = 0; i < 4; i++) {
        const a = e._crBase + i * (Math.PI / 2);
        const t = api.tele(e.pos, 0, 0.85, { rect: [e._crLen, 2.2], angle: a });
        if (i === 0) e.tele = t;
        trackTele(e, t);
        api.fx(e, 'b_shadowAim', e.pos, { ang: a, L: 11.0, dur: 0.82 });
      }
      api.anim(e, 'swing', { loop: false });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._crBase;
      if (e._crStage === 0 && e.st >= 0.85) {
        e._crStage = 1; clearAllTele(e);
        api.sfx('swing3'); api.shake(0.28);
        api.fx(e, 'b_crossBeam', e.pos, { base: e._crBase, L: e._crLen });
        const once = new Set();
        for (let i = 0; i < 4; i++) api.hitRect(e, e.pos, e._crBase + i * (Math.PI / 2), e._crLen, 2.2, 0.85, { once });
        // 原地轉 45° 再放一次 X 十字斬（原本會再瞬移一次）
        e._crBase2 = e._crBase + Math.PI / 4;
        for (let i = 0; i < 4; i++) {
          const a = e._crBase2 + i * (Math.PI / 2);
          trackTele(e, api.tele(e.pos, 0, 0.85, { rect: [e._crLen, 2.2], angle: a }));
          api.fx(e, 'b_shadowAim', e.pos, { ang: a, L: 11.0, dur: 0.82 });
        }
      }
      if (e._crStage === 1 && e.st >= 1.70) {
        e._crStage = 2; clearAllTele(e);
        api.sfx('swing3'); api.shake(0.3);
        api.fx(e, 'b_crossBeam', e.pos, { base: e._crBase2, L: e._crLen });
        const once = new Set();
        for (let i = 0; i < 4; i++) api.hitRect(e, e.pos, e._crBase2 + i * (Math.PI / 2), e._crLen, 2.2, 0.90, { once });
      }
      if (e.st > 2.25) { clearAllTele(e); api.done(e, api.rand(1.8, 2.4) * enr); }
    },
  };

  fx.b_swordRainCharge = (at, o) => {
    const dur = o.dur || 1.9;
    api.emit(at, { shape: 'sword', col: '#ff52ba', edge: '#ffe6f8', path: 'orbit', n: 22, R: 3.2, H: 4.5, turn: 2.6, life: dur, size: 1.02 });
    api.emit(at, { shape: 'star', col: '#c668ff', edge: '#2a053d', path: 'converge', n: 26, R: 6.2, R0: 0.6, H: 3.8, life: dur * 0.82, stag: dur * 0.18, size: 0.78 });
  };
  fx.b_swordPieFall = (at, o) => {
    const base = o.base || 0, L = o.L || 20.0;
    for (let i = 0; i < 4; i++) {
      const a = base + i * (Math.PI / 2);
      api.emit(at, { shape: 'sword', col: '#ff4ab2', edge: '#ffe8fa', path: 'line', n: 18, L, W: 3.2, H: 3.4, rot: a, life: 0.56, stag: 0.14, size: 1.12 });
      api.skFx('bSwing', at, { R: L * 0.7, rot: a, arc: 0.86, th: 'shadow' });
    }
  };
  moves.b_thousandSwords = {
    warn: 1.9, range: [0, 22], w: 0,
    start(e, p) {
      clearAllTele(e);
      api.fx(e, 'b_shadowBlink', e.pos, {});
      api.blink(e, 0, 0, 0);
      e._swC = new api.THREE.Vector3(0, 0, 0);
      e._swBase = api.ang(e._swC, p);
      e._swR = api.arena() + 0.5;
      e._swArc = 0.86; // 約 49°，4 瓣奇偶交替共 100% 覆蓋全場
      e._swStage = 0;
      for (let i = 0; i < 4; i++) {
        const t = api.tele(e._swC, e._swR, 1.9, { arc: e._swArc, angle: e._swBase + i * (Math.PI / 2) });
        if (i === 0) e.tele = t;
        trackTele(e, t);
      }
      api.anim(e, 'cast', { loop: false });
      api.sfx('cast_judge');
      api.fx(e, 'b_swordRainCharge', e._swC, { dur: 1.9 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 1.9) {
        e.lift = 0.85 * Math.sin((e.st / 1.9) * Math.PI * 0.5);
      } else {
        e.lift = 0.85 * Math.max(0, 1 - (e.st - 1.9) / 2.2);
      }
      const fireWave = (angBase, mult) => {
        clearAllTele(e);
        api.sfx('swing3'); api.sfx('boom'); api.shake(0.32);
        api.fx(e, 'b_swordPieFall', e._swC, { base: angBase, L: e._swR });
        const once = new Set();
        for (let i = 0; i < 4; i++) api.hitArc(e, e._swC, e._swR, angBase + i * (Math.PI / 2), e._swArc, mult, { once });
      };
      if (e._swStage === 0 && e.st >= 1.90) {
        e._swStage = 1;
        fireWave(e._swBase, 1.56);
        // 波 2：奇數扇區（轉 45°）提前 0.92s 預警
        for (let i = 0; i < 4; i++) trackTele(e, api.tele(e._swC, e._swR, 0.92, { arc: e._swArc, angle: e._swBase + Math.PI / 4 + i * (Math.PI / 2) }));
      }
      if (e._swStage === 1 && e.st >= 2.82) {
        e._swStage = 2;
        fireWave(e._swBase + Math.PI / 4, 1.56);
        // 波 3：偶數扇區回歸
        for (let i = 0; i < 4; i++) trackTele(e, api.tele(e._swC, e._swR, 0.92, { arc: e._swArc, angle: e._swBase + i * (Math.PI / 2) }));
      }
      if (e._swStage === 2 && e.st >= 3.74) {
        e._swStage = 3;
        fireWave(e._swBase, 1.64);
      }
      if (e.st > 4.25) { e.lift = 0; clearAllTele(e); api.done(e, api.rand(2.3, 2.9) * enr); }
    },
  };
  sets.darkLord = ['b_blinkCombo', 'b_shadowTriSlash', 'b_phantomCross'];
  ults.darkLord = { move: 'b_thousandSwords', name: '千劍墜落', at: [0.75, 0.5, 0.25] };

  // =========================================================================
  // 6 & 7. 雙子護法・日 twinSun & 月 twinMoon (112) — 雙人配合：日遠程砲手／月瞬移近戰／互換位置／獨活加速
  // =========================================================================
  const twins = { sun: null, moon: null, swapT: 0 };
  fx.b_twinSwap = (at, o) => {
    const sun = !!o.sun;
    api.emit(at, { shape: sun ? 'flame' : 'moon', col: sun ? '#ff8a18' : '#78b2ff', edge: '#fff4c8', path: 'swirl', n: 22, R0: 0.4, R: 2.6, H: 3.2, turn: 2.2, life: 0.55, size: 0.95 });
    api.emit(at, { shape: 'star', col: '#ffe878', edge: '#2a1654', path: 'ring', n: 14, R0: 0.3, R: 2.8, H: 1.8, life: 0.45, size: 0.78 });
  };
  const syncTwins = (e, dt) => {
    if (e.hidden) api.hide(e, false);
    if (e.type === 'twinSun') twins.sun = e;
    else twins.moon = e;
    const o = e.type === 'twinSun' ? twins.moon : twins.sun;
    const partnerAlive = !!(o && o.alive && !o.gone && o.root && o.root.parent);
    if (partnerAlive) e._hadPartner = true;
    e.solo = !partnerAlive;
    if (e.solo && e._hadPartner && !e._soloAnnounced) {
      e._soloAnnounced = true;
      api.banner('✨ 雙子孤星共鳴・攻速暴增！', 1.4);
      api.sfx('cast_nova');
      api.fx(e, 'b_twinSwap', e.pos, { sun: e.type === 'twinSun' });
    }
    // 獨活時額外加速冷卻
    if (e.solo && e.cd > 0) e.cd = Math.max(0, e.cd - dt * 0.48);
    // 雙方都在場時每 6.5 秒累積一次互換，待雙方皆在 chase 時立即互換位置！
    if (e.type === 'twinSun' && partnerAlive) {
      twins.swapT += dt;
      if (twins.swapT >= 6.5 && o.state === 'chase') {
        twins.swapT = 0;
        const sx = e.pos.x, sz = e.pos.z, mx = o.pos.x, mz = o.pos.z;
        api.fx(e, 'b_twinSwap', e.pos, { sun: true });
        api.fx(o, 'b_twinSwap', o.pos, { sun: false });
        api.blink(e, mx, mz, 2.0);
        api.blink(o, sx, sz, 2.0);
        api.sfx('cast_blink');
        api.fx(e, 'b_twinSwap', e.pos, { sun: true });
        api.fx(o, 'b_twinSwap', o.pos, { sun: false });
      }
    }
    return partnerAlive ? o : null;
  };

  styles.twinSun = {
    spd: 1.0, cd: 0.90, keep: [10.0, 14.0], strafe: 0.72, noAdds: true,
    chase(e, dt, p, dist, v) {
      syncTwins(e, dt);
      if (!e.solo) return false;
      // 獨活時移動明顯變快（1.38 倍）
      const sv = v * 1.38;
      if (dist > 13.5) api.moveToward(e, p.x, p.z, sv, dt);
      else if (dist < 9.0) api.moveToward(e, e.pos.x * 2 - p.x, e.pos.z * 2 - p.z, sv * 0.9, dt);
      const a = api.ang(e.pos, p) + Math.PI / 2 * (e.strD || 1);
      e.pos.x += Math.sin(a) * sv * 0.85 * dt; e.pos.z += Math.cos(a) * sv * 0.85 * dt;
      clampIn(e.pos, 1.5);
      e.styMove = true;
      return true;
    },
  };
  styles.twinMoon = {
    spd: 1.25, cd: 0.85, keep: [1.5, 4.2], strafe: 0.7, combo: [2, 2], gap: 0.5, rest: 1.85, noAdds: true,
    chase(e, dt, p, dist, v) {
      syncTwins(e, dt);
      if (!e.solo) return false;
      const sv = v * 1.38;
      if (dist > 3.8) api.moveToward(e, p.x, p.z, sv, dt);
      else {
        const a = api.ang(e.pos, p) + Math.PI / 2 * (e.strD || 1);
        e.pos.x += Math.sin(a) * sv * 0.95 * dt; e.pos.z += Math.cos(a) * sv * 0.95 * dt;
      }
      clampIn(e.pos, 1.5);
      e.styMove = true;
      return true;
    },
  };

  fx.b_sunOrbitCharge = (at, o) => {
    const dur = o.dur || 0.9, R = o.R || 4.6;
    api.emit(at, { shape: 'flame', col: '#ff7a18', edge: '#fff2a6', path: 'orbit', n: 24, R, H: 2.0, turn: 2.0, life: dur, size: 0.92 });
    api.emit(at, { shape: 'star', col: '#ffd242', edge: '#5a1604', path: 'orbit', n: 14, R: R * 0.72, H: 2.4, turn: -1.6, life: dur, size: 0.76 });
  };
  fx.b_sunOrbitBlast = (at, o) => {
    const r0 = o.r0 || 2.5, r1 = o.r1 || 7.0;
    api.emit(at, { shape: 'flame', col: '#ff6614', edge: '#fff0a0', path: 'ring', n: 46, R0: r0, R: r1, H: 2.6, life: 0.7, size: 1.05 });
    api.emit(at, { shape: 'star', col: '#ffd84a', edge: '#611804', path: 'ring', n: 28, R0: r0, R: r1, H: 1.8, life: 0.65, size: 0.84 });
    api.skFx('bNova', at, { R: r1 * 0.88, th: 'sun' });
  };
  moves.b_sunSpiral = {
    warn: 0.82, range: [0, 22], w: 4,
    start(e, p) {
      clearAllTele(e);
      e._spAng = api.ang(e.pos, p);
      e._spWave = 0;
      e.tele = trackTele(e, api.tele(e.pos, 14.0, 0.82, { arc: 1.4, angle: e._spAng }));
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_sunOrbitCharge', e.pos, { dur: 0.82, R: 2.8 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._spAng;
      const fireT = [0.82, 1.38];
      while (e._spWave < 2 && e.st >= fireT[e._spWave]) {
        const w = e._spWave++;
        if (w === 0) clearAllTele(e);
        api.sfx('cast_fire'); api.shake(0.18);
        const cnt = e.solo ? 8 : 6;
        const base = e._spAng + (w === 1 ? 0.28 : 0);
        api.skFx('bCast', e.pos, { R: 2.2, rot: base, th: 'sun' });
        for (let i = 0; i < cnt; i++) {
          api.shot(e, base + i * (api.TAU / cnt), e.solo ? 9.8 : 8.4, 0.78, { th: 'sun', size: 1.18, life: 2.5 });
        }
      }
      if (e.st > 1.85) { clearAllTele(e); api.done(e, api.rand(1.9, 2.6) * enr * (e.solo ? 0.7 : 1)); }
    },
  };

  moves.b_orbitFireballs = {
    warn: 0.9, range: [0, 18], w: 3,
    start(e) {
      clearAllTele(e);
      e._sunC = e.pos.clone();
      e.tele = trackTele(e, api.tele(e._sunC, 7.0, 0.9, { rIn: 2.5 }));
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_sunOrbitCharge', e._sunC, { dur: 0.9, R: 4.8 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e.ang;
      if (e.st < 0.9) { e.lift = 0.35 * (e.st / 0.9); return; }
      if (!e.hitDone) {
        e.hitDone = true; e.lift = 0; clearAllTele(e);
        api.sfx('cast_fire'); api.sfx('boom'); api.shake(0.26);
        api.fx(e, 'b_sunOrbitBlast', e._sunC, { r0: 2.5, r1: 7.0 });
        api.hitCircle(e, e._sunC, 7.0, 1.02, { rIn: 2.5, push: 1.2 });
        const a0 = api.ang(e.pos, p);
        for (let i = -2; i <= 2; i++) {
          api.shot(e, a0 + i * 0.26, e.solo ? 10.0 : 8.5, 0.76, { th: 'sun', size: 1.15, life: 2.3 });
        }
      }
      if (e.st > 1.65) api.done(e, api.rand(2.0, 2.7) * enr * (e.solo ? 0.7 : 1));
    },
  };

  fx.b_solarFan = (at, o) => {
    const base = o.base || 0, L = o.L || 16.5;
    api.skFx('bCast', at, { R: 2.2, rot: base, th: 'sun' });
    for (let i = -2; i <= 2; i++) {
      const a = base + i * 0.46;
      api.emit(at, { shape: 'flame', col: '#ff6e14', edge: '#fff2a8', path: 'line', n: 18, L, W: 1.45, H: 1.7, rot: a, life: 0.56, stag: 0.14, size: 0.96 });
      api.emit(at, { shape: 'star', col: '#ffd94a', edge: '#5a1604', path: 'line', n: 10, L, W: 1.1, H: 1.4, rot: a, life: 0.52, stag: 0.14, size: 0.78 });
    }
  };
  fx.b_sunAim = (at, o) => {
    const base = o.base || 0, dur = o.dur || 0.88;
    for (const off of [-0.72, 0, 0.72]) {
      api.emit(at, { shape: 'star', col: '#ffd94a', edge: '#611804', path: 'line', n: 12, L: 14.0, W: 1.1, H: 1.2, rot: base + off, life: dur, stag: 0.06, size: 0.74 });
    }
  };
  moves.b_solarFan = {
    warn: 0.90, range: [0, 20], w: 4,
    start(e, p) {
      clearAllTele(e);
      e._sfAng = api.ang(e.pos, p);
      e._sfLen = 16.5;
      for (let i = -2; i <= 2; i++) {
        const a = e._sfAng + i * 0.46;
        const t = api.tele(e.pos, 0, 0.90, { rect: [e._sfLen, 1.75], angle: a });
        if (i === 0) e.tele = t;
        trackTele(e, t);
      }
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_sunOrbitCharge', e.pos, { dur: 0.88, R: 2.4 });
      api.fx(e, 'b_sunAim', e.pos, { base: e._sfAng, dur: 0.88 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._sfAng;
      if (e.st < 0.90) { e.lift = 0.32 * (e.st / 0.90); return; }
      if (!e.hitDone) {
        e.hitDone = true; e.lift = 0; clearAllTele(e);
        api.sfx('cast_fire'); api.sfx('boom'); api.shake(0.28);
        api.fx(e, 'b_solarFan', e.pos, { base: e._sfAng, L: e._sfLen });
        const once = new Set();
        for (let i = -2; i <= 2; i++) api.hitRect(e, e.pos, e._sfAng + i * 0.46, e._sfLen, 1.75, 0.7, { once });
      }
      if (e.st > 1.65) api.done(e, api.rand(2.0, 2.7) * enr * (e.solo ? 0.7 : 1));
    },
  };

  fx.b_sunUltCharge = (at, o) => {
    const dur = o.dur || 1.95;
    api.emit(at, { shape: 'flame', col: '#ff7014', edge: '#fff4b0', path: 'converge', n: 34, R: 6.2, R0: 0.6, H: 4.4, life: dur * 0.82, stag: dur * 0.18, size: 0.96 });
    api.emit(at, { shape: 'star', col: '#ffe052', edge: '#5a1404', path: 'orbit', n: 18, R: 2.8, H: 4.0, turn: 2.6, life: dur, size: 0.9 });
  };
  fx.b_sunPillar = (at, o) => {
    const R = o.R || 5.2;
    api.emit(at, { shape: 'flame', col: '#ff6a12', edge: '#fff2a6', path: 'fall', n: 16, R: R * 0.78, H: 8.2, life: 0.46, stag: 0.08, size: 1.2 });
    api.emit(at, { shape: 'star', col: '#ffdf48', edge: '#5c1504', path: 'ring', n: 14, R0: 0.4, R: R * 1.0, H: 1.9, life: 0.56, size: 0.92 });
    api.skFx('bNova', at, { R: R * 0.85, th: 'sun' });
  };
  moves.b_solarJudgment = {
    warn: 1.95, range: [0, 22], w: 0,
    start(e, p) {
      clearAllTele(e);
      e._sjWaves = [];
      e._sjBuilt = 0; e._sjHit = 0;
      const mkPil = (center, waveIdx, dur) => {
        const R = 5.4;
        const pts = [clampIn(center.clone(), 2.8)];
        // 鋪滿整張 R=20 場地的日柱陣列（內圈 + 外圈錯位，柱間留安全穿行空隙）
        const rot = waveIdx * 0.52;
        for (let i = 0; i < 6; i++) {
          const a = rot + i * (Math.PI / 3);
          const rad = waveIdx === 1 ? 13.5 : 12.2;
          pts.push(new api.THREE.Vector3(Math.sin(a) * rad, 0, Math.cos(a) * rad));
        }
        if (waveIdx !== 0) {
          for (let i = 0; i < 3; i++) {
            const a = rot + 0.52 + i * (Math.PI * 2 / 3);
            pts.push(new api.THREE.Vector3(Math.sin(a) * 5.8, 0, Math.cos(a) * 5.8));
          }
        }
        for (let i = 0; i < pts.length; i++) {
          const t = api.tele(pts[i], R, dur);
          if (i === 0 && e._sjBuilt === 0) e.tele = t;
          trackTele(e, t);
        }
        return { pts, R };
      };
      e._mkPil = mkPil;
      e._sjWaves.push(mkPil(p.clone(), 0, 1.95));
      e._sjBuilt = 1;
      api.anim(e, 'cast', { loop: false });
      api.sfx('cast_judge');
      api.fx(e, 'b_sunUltCharge', e.pos, { dur: 1.95 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 1.95) {
        e.lift = 0.9 * Math.sin((e.st / 1.95) * Math.PI * 0.5);
      } else {
        e.lift = 0.9 * Math.max(0, 1 - (e.st - 1.95) / 2.2);
      }
      if (e._sjBuilt === 1 && e.st >= 1.98) {
        e._sjWaves.push(e._mkPil(p.clone(), 1, 0.95));
        e._sjBuilt = 2;
      }
      if (e._sjBuilt === 2 && e.st >= 2.94) {
        e._sjWaves.push(e._mkPil(p.clone(), 2, 0.95));
        e._sjBuilt = 3;
      }
      const fireT = [1.95, 2.93, 3.89];
      while (e._sjHit < e._sjWaves.length && e.st >= fireT[e._sjHit]) {
        const wv = e._sjWaves[e._sjHit++];
        const once = new Set();
        api.sfx('bigBoom'); api.shake(0.35);
        for (let i = 0; i < wv.pts.length; i++) {
          const pt = wv.pts[i];
          if (i < 7) api.fx(e, 'b_sunPillar', pt, { R: wv.R });
          api.hitCircle(e, pt, wv.R, 1.52, { once });
        }
      }
      if (e.st > 4.4) { e.lift = 0; clearAllTele(e); api.done(e, api.rand(2.3, 3.0) * enr * (e.solo ? 0.72 : 1)); }
    },
  };
  sets.twinSun = ['b_sunSpiral', 'b_solarFan', 'b_orbitFireballs'];
  ults.twinSun = { move: 'b_solarJudgment', name: '烈日審判', at: [0.7, 0.25] };

  // =========================================================================
  // 7. 雙子護法・月 twinMoon (112) — 瞬移近戰：月影夾擊連斬、雙月回旋刃、星軌夾擊、大絕「月蝕」
  // =========================================================================
  fx.b_moonCharge = (at, o) => {
    const dur = o.dur || 0.85;
    api.emit(at, { shape: 'moon', col: '#90beff', edge: '#eef6ff', path: 'orbit', n: 14, R: o.R || 2.4, H: 2.6, turn: 2.0, life: dur, size: 0.85 });
    api.emit(at, { shape: 'star', col: '#ffe888', edge: '#1b2c70', path: 'converge', n: 16, R: 4.0, R0: 0.4, H: 2.2, life: dur * 0.85, stag: dur * 0.15, size: 0.72 });
  };
  fx.b_moonSlash = (at, o) => {
    const ang = o.ang || 0, L = o.L || 5.6;
    api.emit(at, { shape: 'moon', col: '#80b6ff', edge: '#f0f7ff', path: 'line', n: 14, L, W: 1.6, H: 1.6, rot: ang, life: 0.45, stag: 0.08, size: 1.05 });
    api.skFx('bSwing', at, { R: L, rot: ang, arc: 1.9, th: 'moon' });
  };
  const pincerDst = (e, p, rad) => {
    const sun = twins.sun;
    const baseA = (sun && sun.alive && !sun.gone) ? api.ang(sun.pos, p) : api.ang(e.pos, p);
    return api.at(p, baseA, rad);
  };
  moves.b_moonBlinkSlash = {
    warn: 0.56, range: [0, 20], w: 4,
    start(e, p) {
      clearAllTele(e);
      api.fx(e, 'b_twinSwap', e.pos, { sun: false });
      const dst = pincerDst(e, p, 3.1);
      api.blink(e, dst.x, dst.z, 2.3);
      api.sfx('cast_blink');
      api.fx(e, 'b_twinSwap', e.pos, { sun: false });
      e._msAng = api.ang(e.pos, p);
      e._msStep = 0;
      e.tele = trackTele(e, api.tele(e.pos, 5.5, 0.56, { arc: 1.9, angle: e._msAng }));
      api.anim(e, 'swing', { loop: false, speed: 1.2 });
      api.fx(e, 'b_moonCharge', e.pos, { dur: 0.54, R: 2.2 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._msAng;
      if (e._msStep === 0 && e.st >= 0.56) {
        e._msStep = 1; clearAllTele(e);
        api.sfx('swing3'); api.shake(0.2);
        api.fx(e, 'b_moonSlash', e.pos, { ang: e._msAng, L: 5.6 });
        api.hitArc(e, e.pos, 5.5, e._msAng, 1.9, 0.74);
        // 第 2 斬預警
        e._msAng = api.ang(e.pos, p);
        trackTele(e, api.tele(e.pos, 6.0, 0.52, { arc: 2.1, angle: e._msAng }));
        api.anim(e, 'swing', { loop: false, speed: 1.2 });
      }
      if (e._msStep === 1 && e.st >= 1.08) {
        e._msStep = 2; clearAllTele(e);
        api.sfx('swing3'); api.shake(0.24);
        api.fx(e, 'b_moonSlash', e.pos, { ang: e._msAng, L: 6.0 });
        api.hitArc(e, e.pos, 6.0, e._msAng, 2.1, 0.84, { push: 0.6 });
      }
      if (e.st > 1.55) { clearAllTele(e); api.done(e, api.rand(1.6, 2.2) * enr * (e.solo ? 0.7 : 1)); }
    },
  };

  fx.b_moonBladeLine = (at, o) => {
    const ang = o.ang || 0, L = o.L || 13.5, back = !!o.back;
    api.emit(at, { shape: 'moon', col: back ? '#b89eff' : '#80b6ff', edge: '#f0f7ff', path: 'line', n: 16, L, W: 1.7, H: 1.6, rot: ang, life: 0.56, stag: 0.16, size: 1.05 });
    api.emit(at, { shape: 'star', col: '#ffe88c', edge: '#1a2868', path: 'line', n: 10, L, W: 1.4, H: 1.4, rot: ang, life: 0.52, stag: 0.16, size: 0.72 });
  };
  moves.b_crescentBoomerang = {
    warn: 0.86, range: [0, 20], w: 3,
    start(e, p) {
      clearAllTele(e);
      const d0 = api.dist(e.pos, p);
      if (d0 < 3 || d0 > 9) {   // 太近或太遠才瞬移
        api.fx(e, 'b_twinSwap', e.pos, { sun: false });
        const flankA = api.ang(p, e.pos) + Math.PI / 2 * (api.rand(0, 1) < 0.5 ? 1 : -1);
        const dst = api.at(p, flankA, 5.6);
        api.blink(e, dst.x, dst.z, 2.8);
        api.sfx('cast_blink');
        api.fx(e, 'b_twinSwap', e.pos, { sun: false });
      }
      e._mbAng = api.ang(e.pos, p);
      e._mbFrom = e.pos.clone();
      e._mbLen = 13.5;
      e._mbStage = 0;
      for (const off of [-0.36, 0, 0.36]) {
        const t = api.tele(e._mbFrom, 0, 0.86, { rect: [e._mbLen, 2.1], angle: e._mbAng + off });
        if (off === 0) e.tele = t;
        trackTele(e, t);
      }
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_moonCharge', e.pos, { dur: 0.84, R: 2.4 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._mbAng;
      if (e._mbStage === 0 && e.st >= 0.86) {
        e._mbStage = 1; clearAllTele(e);
        api.sfx('swing3'); api.shake(0.22);
        const once = new Set();
        for (const off of [-0.36, 0, 0.36]) {
          const a = e._mbAng + off;
          api.fx(e, 'b_moonBladeLine', e._mbFrom, { ang: a, L: e._mbLen, back: false });
          api.hitRect(e, e._mbFrom, a, e._mbLen, 2.1, 0.55, { once });
        }
        for (const off of [-0.36, 0, 0.36]) {
          const a = e._mbAng + off;
          const endPt = api.at(e._mbFrom, a, e._mbLen);
          trackTele(e, api.tele(endPt, 0, 0.82, { rect: [e._mbLen, 2.1], angle: a + Math.PI }));
        }
      }
      if (e._mbStage === 1 && e.st >= 1.68) {
        e._mbStage = 2; clearAllTele(e);
        api.sfx('cast_blink'); api.shake(0.24);
        const once = new Set();
        for (const off of [-0.36, 0, 0.36]) {
          const a = e._mbAng + off;
          const endPt = api.at(e._mbFrom, a, e._mbLen);
          api.fx(e, 'b_moonBladeLine', endPt, { ang: a + Math.PI, L: e._mbLen, back: true });
          api.hitRect(e, endPt, a + Math.PI, e._mbLen, 2.1, 0.45, { once });
        }
      }
      if (e.st > 2.25) { clearAllTele(e); api.done(e, api.rand(1.9, 2.6) * enr * (e.solo ? 0.7 : 1)); }
    },
  };

  fx.b_starNode = (at, o) => {
    const R = o.R || 2.9;
    api.emit(at, { shape: 'star', col: '#ffe878', edge: '#1a286c', path: 'ring', n: 22, R0: 0.3, R: R * 1.02, H: 2.2, life: 0.62, size: 0.92 });
    api.emit(at, { shape: 'moon', col: '#78b0ff', edge: '#eef6ff', path: 'swirl', n: 16, R0: 0.5, R: R * 0.95, H: 2.6, turn: 1.8, life: 0.68, size: 0.82 });
    api.skFx('bPop', at, { R: R * 0.85, th: 'moon' });
  };
  moves.b_starPincer = {
    warn: 0.88, range: [0, 20], w: 3,
    start(e, p) {
      clearAllTele(e);
      api.fx(e, 'b_twinSwap', e.pos, { sun: false });
      const dst = pincerDst(e, p, 4.5);
      api.blink(e, dst.x, dst.z, 2.5);
      api.sfx('cast_blink');
      api.fx(e, 'b_twinSwap', e.pos, { sun: false });
      const a0 = api.ang(e.pos, p), dir = api.rand(0, 1) < 0.5 ? 1 : -1;
      const p0 = clampIn(p.clone(), 2.4);
      const pts = [p0];
      for (let i = 1; i < 4; i++) pts.push(clampIn(api.at(pts[i - 1], a0 + dir * (0.85 + i * 0.42), 3.4), 2.4));
      e._stPts = pts; e._stTele = 1; e._stHit = 0; e._stOnce = new Set();
      e.tele = trackTele(e, api.tele(pts[0], 2.9, 0.88));
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_moonCharge', e.pos, { dur: 0.85, R: 2.4 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e.ang;
      const tTele = [0, 0.26, 0.52, 0.78];
      const tHit = [0.88, 1.14, 1.40, 1.66];
      while (e._stTele < 4 && e.st >= tTele[e._stTele]) {
        const i = e._stTele++;
        trackTele(e, api.tele(e._stPts[i], 2.9, 0.88));
      }
      while (e._stHit < 4 && e.st >= tHit[e._stHit]) {
        const i = e._stHit++;
        api.sfx('cast_nova'); api.shake(0.2);
        api.fx(e, 'b_starNode', e._stPts[i], { R: 2.9 });
        api.hitCircle(e, e._stPts[i], 2.9, 0.8, { once: e._stOnce });
      }
      if (e.st > 2.2) { clearAllTele(e); api.done(e, api.rand(1.9, 2.6) * enr * (e.solo ? 0.7 : 1)); }
    },
  };

  fx.b_eclipseCharge = (at, o) => {
    const dur = o.dur || 1.95;
    api.emit(at, { shape: 'moon', col: '#84b2ff', edge: '#f0f7ff', path: 'orbit', n: 22, R: 3.4, H: 4.2, turn: 2.6, life: dur, size: 1.05 });
    api.emit(at, { shape: 'star', col: '#b88aff', edge: '#151d52', path: 'converge', n: 32, R: 7.0, R0: 0.6, H: 3.8, life: dur * 0.82, stag: dur * 0.18, size: 0.85 });
  };
  fx.b_eclipseRing = (at, o) => {
    const r0 = o.r0 || 0, r1 = o.r1 || 20.0;
    api.emit(at, { shape: 'moon', col: '#6c9eff', edge: '#eef6ff', path: 'ring', n: 44, R0: Math.max(0.5, r0), R: Math.min(22, r1), H: 2.8, life: 0.72, size: 1.05 });
    api.emit(at, { shape: 'star', col: '#ffe87c', edge: '#192666', path: 'ring', n: 34, R0: Math.max(0.5, r0), R: Math.min(22, r1), H: 2.2, life: 0.72, size: 0.86 });
    api.skFx('bNova', at, { R: Math.min(8.5, r1 * 0.55), th: 'moon' });
  };
  moves.b_lunarEclipse = {
    warn: 1.95, range: [0, 22], w: 0,
    start(e, p) {
      clearAllTele(e);
      // 月蝕圓心落在玩家往場心偏移 6.0 公尺處（確保安全內圈離玩家 ≤6m，且外環覆蓋整張 R=20 場地！）
      const toC = Math.hypot(p.x, p.z) > 1.0 ? api.ang(p, new api.THREE.Vector3(0, 0, 0)) : api.ang(p, e.pos);
      e._ecC = clampIn(api.at(p, toC, 6.0), 6.0);
      api.fx(e, 'b_twinSwap', e.pos, { sun: false });
      api.blink(e, e._ecC.x, e._ecC.z, 0);
      e._ecStage = 0;
      e._ecR = api.arena() * 1.65; // 33m 足夠覆蓋偏心後的全場每一個角落
      // 階段 1：外圈月蝕（5.2m 內安全 → 往月神跑進內圈！）
      e.tele = trackTele(e, api.tele(e._ecC, e._ecR, 1.95, { rIn: 5.2 }));
      api.anim(e, 'cast', { loop: false });
      api.sfx('cast_storm');
      api.fx(e, 'b_eclipseCharge', e._ecC, { dur: 1.95 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 1.95) {
        e.lift = 0.9 * Math.sin((e.st / 1.95) * Math.PI * 0.5);
        return;
      }
      e.lift = 0.9 * Math.max(0, 1 - (e.st - 1.95) / 2.2);
      if (e._ecStage === 0 && e.st >= 1.95) {
        e._ecStage = 1; clearAllTele(e);
        api.sfx('bigBoom'); api.shake(0.36);
        api.fx(e, 'b_eclipseRing', e._ecC, { r0: 5.2, r1: 22.0 });
        api.hitCircle(e, e._ecC, e._ecR, 1.05, { rIn: 5.2 });
        // 階段 2：內圈月蝕（7.6m 內）＋遠外圈（14.8m 外）→ 往外穿出到中環安全帶！
        trackTele(e, api.tele(e._ecC, 7.6, 0.96));
        trackTele(e, api.tele(e._ecC, e._ecR, 0.96, { rIn: 14.8 }));
      }
      if (e._ecStage === 1 && e.st >= 2.91) {
        e._ecStage = 2; clearAllTele(e);
        api.sfx('bigBoom'); api.shake(0.36);
        api.fx(e, 'b_eclipseRing', e._ecC, { r0: 0.4, r1: 7.6 });
        const once = new Set();
        api.hitCircle(e, e._ecC, 7.6, 1.05, { once });
        api.hitCircle(e, e._ecC, e._ecR, 1.05, { rIn: 14.8, once });
        // 階段 3：外圈再現（5.2m 內安全 → 再衝回內圈！）
        trackTele(e, api.tele(e._ecC, e._ecR, 0.96, { rIn: 5.2 }));
      }
      if (e._ecStage === 2 && e.st >= 3.87) {
        e._ecStage = 3; clearAllTele(e);
        api.sfx('bigBoom'); api.shake(0.4);
        api.fx(e, 'b_eclipseRing', e._ecC, { r0: 5.2, r1: 22.0 });
        api.hitCircle(e, e._ecC, e._ecR, 1.15, { rIn: 5.2 });
      }
      if (e.st > 4.4) { e.lift = 0; clearAllTele(e); api.done(e, api.rand(2.3, 3.0) * enr * (e.solo ? 0.72 : 1)); }
    },
  };
  sets.twinMoon = ['b_moonBlinkSlash', 'b_crescentBoomerang', 'b_starPincer'];
  ults.twinMoon = { move: 'b_lunarEclipse', name: '月蝕', at: [0.45] };

  // =========================================================================
  // 8. 三頭炎龍／星龍 dragon (120 與 ★1/★2/★3) — 空中全場轟炸：三頭分向噴火、高空俯衝、繞場轟炸、落地爪尾、大絕「末日火海」
  // =========================================================================
  const dragPal = (fl) => fl === 'blue'
    ? { c1: '#1e8cff', c2: '#72e4ff', c3: '#e8fbff', e1: '#071d52', e2: '#0c3a82', th: 'blue' }
    : fl === 'dark'
    ? { c1: '#a82cff', c2: '#ff5ce2', c3: '#ffe2ff', e1: '#260442', e2: '#4d0a6e', th: 'hell' }
    : { c1: '#ff6414', c2: '#ffd038', c3: '#fff4aa', e1: '#4d0e02', e2: '#7a2204', th: 'fire' };

  styles.dragon = {
    spd: 1.25, cd: 1.08, keep: [4.5, 9.5], strafe: 0.85, noAdds: true,
    chase(e, dt, p, dist, v) {
      if (e.hidden) api.hide(e, false);
      // 暈眩打斷復原：若剛進入 chase 且上次在空中，落地給近戰輸出空檔
      if (e._flyReset) { e._flyReset = false; e._airT = 0; }
      e._airT = (e._airT || 0) + dt;
      // 地面階段（0~5.5s）：落地近戰打法，留清楚近戰空檔
      if (e._airT < 5.5) {
        e.lift = 0;
        return false;
      }
      // 空中繞場階段（5.5~9.5s，最多 4.0 秒）：飛起來繞場噴火，影子提示，遠程仍可打到
      const airEl = e._airT - 5.5;
      if (airEl >= 4.0) {
        e._airT = 0;
        e.lift = 0;
        return false;
      }
      const ramp = airEl < 0.5 ? airEl / 0.5 : airEl > 3.5 ? (4.0 - airEl) / 0.5 : 1;
      e.lift = 3.8 * Math.max(0, Math.min(1, ramp));
      e._orbAng = (e._orbAng ?? api.ang(new api.THREE.Vector3(0, 0, 0), e.pos)) + dt * 0.95;
      const tx = Math.sin(e._orbAng) * 11.5, tz = Math.cos(e._orbAng) * 11.5;
      api.moveToward(e, tx, tz, v * 1.65, dt);
      e.root.rotation.y = api.ang(e.pos, p);
      e._trailT = (e._trailT || 0) + dt;
      if (e._trailT >= 1.15) {
        e._trailT = 0;
        const fl = e.flame || 'fire', P = dragPal(fl);
        api.fx(e, 'b_dragAirPuff', e.pos, { fl });
        api.shot(e, api.ang(e.pos, p), 8.6, 0.38, { th: P.th, size: 1.15, life: 2.0 });
      }
      e.styMove = true;
      return true;
    },
  };

  fx.b_dragAirPuff = (at, o, e) => {
    const P = dragPal(o.fl || (e && e.flame) || 'fire');
    api.emit(at, { shape: 'flame', col: P.c1, edge: P.c3, path: 'burst', n: 14, R: 2.6, H: 2.0, life: 0.6, size: 1.0 });
  };
  fx.b_dragCharge = (at, o, e) => {
    const P = dragPal(o.fl || (e && e.flame) || 'fire'), dur = o.dur || 0.95;
    api.emit(at, { shape: 'flame', col: P.c1, edge: P.c3, path: 'converge', n: 30, R: o.R || 5.2, R0: 0.7, H: 4.0, life: dur * 0.85, stag: dur * 0.15, size: 1.0 });
    api.emit(at, { shape: 'star', col: P.c2, edge: P.e1, path: 'orbit', n: 16, R: 3.2, H: 4.2, turn: 2.2, life: dur, size: 0.88 });
  };
  fx.b_dragAim = (at, o, e) => {
    const P = dragPal(o.fl || (e && e.flame) || 'fire'), ang = o.ang || 0, L = o.L || 16.0, dur = o.dur || 0.9;
    api.emit(at, { shape: 'flame', col: P.c2, edge: P.e1, path: 'line', n: 14, L, W: 2.0, H: 1.4, rot: ang, life: dur, stag: 0.08, size: 0.9 });
  };
  fx.b_dragHeadBeam = (at, o, e) => {
    const P = dragPal(o.fl || (e && e.flame) || 'fire'), ang = o.ang || 0, L = o.L || 16.5, W = o.W || 3.0;
    api.emit(at, { shape: 'flame', col: P.c1, edge: P.c3, path: 'line', n: 26, L, W: W * 0.88, H: 2.4, rot: ang, life: 0.56, stag: 0.14, size: 1.15 });
    api.emit(at, { shape: 'dot', col: P.c2, edge: P.e1, path: 'line', n: 16, L, W: W * 0.72, H: 1.8, rot: ang, life: 0.52, stag: 0.14, size: 0.88 });
    api.skFx('bCast', at, { R: 2.2, rot: ang, th: P.th });
  };
  moves.b_triHeadFork = {
    warn: 0.95, range: [0, 22], w: 4,
    start(e, p) {
      clearAllTele(e);
      e._flyReset = true;
      e._tfAng = api.ang(e.pos, p);
      e._tfStage = 0;
      const fl = e.flame || 'fire';
      // 三顆龍頭同時朝三個不同方向蓄力噴火（中、左、右）
      for (const off of [-0.68, 0, 0.68]) {
        const a = e._tfAng + off;
        const t = api.tele(e.pos, 0, 0.95, { rect: [16.5, 3.0], angle: a });
        if (off === 0) e.tele = t;
        trackTele(e, t);
        api.fx(e, 'b_dragAim', e.pos, { ang: a, L: 15.0, dur: 0.92, fl });
      }
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_dragCharge', e.pos, { dur: 0.92, R: 4.5, fl });
    },
    update(e, dt, p, dist, big, enr) {
      const fl = e.flame || 'fire', P = dragPal(fl);
      e.root.rotation.y = e._tfAng;
      if (e._tfStage === 0 && e.st >= 0.95) {
        e._tfStage = 1; clearAllTele(e);
        api.sfx('cast_fire'); api.shake(0.3);
        const once = new Set();
        for (const off of [-0.68, 0, 0.68]) {
          const a = e._tfAng + off;
          api.fx(e, 'b_dragHeadBeam', e.pos, { ang: a, L: 16.5, W: 3.0, fl });
          api.hitRect(e, e.pos, a, 16.5, 3.0, 0.62, { once });
        }
        // 第 2 段：左右兩頭內夾角度噴射（提前 0.85s 預警）
        e._tfAng2 = api.ang(e.pos, p);
        for (const off of [-0.5, 0.5]) {
          const a = e._tfAng2 + off;
          trackTele(e, api.tele(e.pos, 0, 0.85, { rect: [16.5, 3.0], angle: a }));
          api.fx(e, 'b_dragAim', e.pos, { ang: a, L: 15.0, dur: 0.82, fl });
        }
      }
      if (e._tfStage === 1 && e.st >= 1.80) {
        e._tfStage = 2; clearAllTele(e);
        api.sfx('cast_fire'); api.shake(0.28);
        const once = new Set();
        for (const off of [-0.5, 0.5]) {
          const a = e._tfAng2 + off;
          api.fx(e, 'b_dragHeadBeam', e.pos, { ang: a, L: 16.5, W: 3.0, fl });
          api.hitRect(e, e.pos, a, 16.5, 3.0, 0.66, { once });
        }
        for (let k = -2; k <= 2; k++) api.shot(e, e._tfAng2 + k * 0.32, 8.6, 0.30, { th: P.th, size: 1.15, life: 2.1 });
      }
      if (e.st > 2.4) { e.lift = 0; clearAllTele(e); api.done(e, api.rand(2.4, 3.1) * enr); }
    },
  };

  fx.b_dragCrater = (at, o, e) => {
    const P = dragPal(o.fl || (e && e.flame) || 'fire'), R = o.R || 4.0;
    api.emit(at, { shape: 'flame', col: P.c1, edge: P.c3, path: 'fountain', n: 18, R: R * 0.9, H: 4.8, life: 0.72, size: 1.15 });
    api.emit(at, { shape: 'rock', col: P.c2, edge: P.e1, path: 'ring', n: 10, R0: 0.4, R: R * 1.0, H: 2.2, life: 0.65, size: 0.9 });
    api.skFx('bNova', at, { R: R * 0.85, th: P.th });
  };
  fx.b_dragRiver = (at, o, e) => {
    const P = dragPal(o.fl || (e && e.flame) || 'fire'), ang = o.ang || 0, L = o.L || 26.0, W = o.W || 4.0;
    api.emit(at, { shape: 'flame', col: P.c1, edge: P.c3, path: 'line', n: 26, L, W: W * 0.9, H: 2.8, rot: ang, life: 0.68, stag: 0.16, size: 1.25 });
  };
  moves.b_skyDiveSwoop = {
    warn: 1.0, range: [0, 22], w: 4,
    start(e, p) {
      clearAllTele(e);
      e._flyReset = true;
      const fl = e.flame || 'fire';
      e._sdFrom = e.pos.clone();
      e._sdAng = api.ang(e.pos, p);
      e._sdLen = Math.min(24.0, Math.max(16.0, api.dist(e.pos, p) + 8.0));
      e._sdTo = clampIn(api.at(e._sdFrom, e._sdAng, e._sdLen), 2.2);
      e._sdHit = new Set();
      e.root.rotation.y = e._sdAng;
      e.tele = trackTele(e, api.tele(e._sdFrom, 0, 1.0, { rect: [e._sdLen, 4.2], angle: e._sdAng }));
      api.anim(e, 'cast', { loop: false });
      api.sfx('cast_roar');
      api.fx(e, 'b_dragCharge', e.pos, { dur: 0.98, R: 5.0, fl });
      api.fx(e, 'b_dragAim', e._sdFrom, { ang: e._sdAng, L: e._sdLen, dur: 0.98, fl });
    },
    update(e, dt, p, dist, big, enr) {
      const fl = e.flame || 'fire';
      e.root.rotation.y = e._sdAng;
      if (e.st < 1.0) {
        e.lift = 4.2 * Math.sin((e.st / 1.0) * Math.PI * 0.5);
        e.lean = -0.22;
        return;
      }
      if (e.sub === 0) {
        e.sub = 1; clearAllTele(e);
        api.sfx('cast_fire'); api.sfx('bigBoom'); api.shake(0.36);
        api.fx(e, 'b_dragRiver', e._sdFrom, { ang: e._sdAng, L: e._sdLen, W: 4.2, fl });
      }
      const k = Math.min(1, (e.st - 1.0) / 0.65);
      e.pos.lerpVectors(e._sdFrom, e._sdTo, k);
      e.lift = 4.2 * (1 - k);
      e.lean = k < 1 ? 0.42 : 0;
      if (k <= 1 && e.st < 1.72) {
        api.hitRect(e, e._sdFrom, e._sdAng, e._sdLen, 4.2, 0.78, { once: e._sdHit, push: 1.0 });
      }
      if (k >= 1 && !e.hitDone) {
        e.hitDone = true; e.lift = 0; e.lean = 0;
        api.sfx('boom'); api.shake(0.34);
        api.fx(e, 'b_dragCrater', e._sdTo, { R: 4.4, fl });
        if (fl === 'fire') {
          for (const f of [0.28, 0.62, 0.92]) {
            const hp = clampIn(api.at(e._sdFrom, e._sdAng, e._sdLen * f), 2.0);
            api.hazard(e, hp.x, hp.z, 2.8, 2.4, 'fire');
          }
        }
      }
      if (e.st > 2.25) { e.lift = 0; e.lean = 0; clearAllTele(e); api.done(e, api.rand(2.4, 3.1) * enr); }
    },
  };

  moves.b_aerialStrafe = {
    warn: 0.92, range: [0, 22], w: 3,
    start(e, p) {
      clearAllTele(e);
      e._flyReset = true;
      const fl = e.flame || 'fire';
      e._asStartA = api.ang(new api.THREE.Vector3(0, 0, 0), e.pos);
      e._asDir = api.rand(0, 1) < 0.5 ? 1 : -1;
      e._asPts = []; e._asTele = 0; e._asHit = 0; e._asOnce = new Set();
      const dropZone = (pt) => {
        const c = clampIn(pt.clone(), 2.8);
        e._asPts.push(c);
        const t = api.tele(c, 3.8, 0.92);
        if (e._asTele === 0) e.tele = t;
        trackTele(e, t);
        api.fx(e, 'b_dragCharge', c, { dur: 0.9, R: 3.6, fl });
        e._asTele++;
      };
      e._dropZone = dropZone;
      dropZone(p);
      api.anim(e, 'cast', { loop: false });
      api.sfx('cast_roar');
    },
    update(e, dt, p, dist, big, enr) {
      const fl = e.flame || 'fire';
      // 飛起來繞半圈（最多 3.2 秒）沿路轟炸 4 處落點，隨後落地！
      const k = Math.min(1, e.st / 3.0);
      const ramp = e.st < 0.45 ? e.st / 0.45 : e.st > 2.55 ? Math.max(0, (3.0 - e.st) / 0.45) : 1;
      e.lift = 3.8 * ramp;
      const a = e._asStartA + e._asDir * k * Math.PI * 1.15;
      const tx = Math.sin(a) * 11.0, tz = Math.cos(a) * 11.0;
      api.moveToward(e, tx, tz, 11.5, dt);
      e.root.rotation.y = api.ang(e.pos, p);
      const tT = [0, 0.48, 0.96, 1.44], hT = [0.92, 1.40, 1.88, 2.36];
      while (e._asTele < 4 && e.st >= tT[e._asTele]) e._dropZone(p);
      while (e._asHit < e._asPts.length && e.st >= hT[e._asHit]) {
        const pt = e._asPts[e._asHit++];
        api.sfx('boom'); api.shake(0.28);
        api.fx(e, 'b_dragCrater', pt, { R: 3.8, fl });
        api.hitCircle(e, pt, 3.8, 0.66, { once: e._asOnce, push: 0.6 });
        if (fl === 'fire') api.hazard(e, pt.x, pt.z, 2.4, 2.2, 'fire');
      }
      if (e.st > 3.15) { e.lift = 0; clearAllTele(e); api.done(e, api.rand(2.5, 3.2) * enr); }
    },
  };

  fx.b_dragTailSweep = (at, o, e) => {
    const P = dragPal(o.fl || (e && e.flame) || 'fire'), R = o.R || 8.0;
    api.emit(at, { shape: 'flame', col: P.c1, edge: P.c3, path: 'ring', n: 36, R0: 1.5, R, H: 2.2, life: 0.62, size: 1.1 });
    api.skFx('bNova', at, { R: R * 0.85, th: P.th });
  };
  moves.b_dragonTailClaw = {
    warn: 0.82, range: [0, 10.5], w: 3,
    start(e, p) {
      clearAllTele(e);
      e.lift = 0;
      e._tcAng = api.ang(e.pos, p);
      e._tcStage = 0;
      const fl = e.flame || 'fire';
      e.tele = trackTele(e, api.tele(e.pos, 7.6, 0.82, { arc: 2.0, angle: e._tcAng }));
      api.anim(e, 'swing', { loop: false });
      api.fx(e, 'b_dragAim', e.pos, { ang: e._tcAng, L: 7.5, dur: 0.8, fl });
    },
    update(e, dt, p, dist, big, enr) {
      const fl = e.flame || 'fire', P = dragPal(fl);
      e.lift = 0;
      e.root.rotation.y = e._tcAng;
      if (e._tcStage === 0 && e.st >= 0.82) {
        e._tcStage = 1; clearAllTele(e);
        api.sfx('swing3'); api.shake(0.28);
        api.skFx('bSwing', e.pos, { R: 7.6, rot: e._tcAng, arc: 2.0, th: P.th });
        api.hitArc(e, e.pos, 7.6, e._tcAng, 2.0, 0.58, { push: 0.8 });
        // 接 360° 龍尾橫掃（提前 0.92s 預警，衝出去就躲得掉）
        trackTele(e, api.tele(e.pos, 6.4, 0.92));
        api.fx(e, 'b_dragCharge', e.pos, { dur: 0.75, R: 5.5, fl });
      }
      if (e._tcStage === 1 && e.st >= 1.74) {
        e._tcStage = 2; clearAllTele(e);
        api.sfx('bigBoom'); api.shake(0.34);
        api.fx(e, 'b_dragTailSweep', e.pos, { R: 6.4, fl });
        api.hitCircle(e, e.pos, 6.4, 0.6, { push: 1.2 });
      }
      if (e.st > 2.2) { clearAllTele(e); api.done(e, api.rand(2.3, 3.0) * enr); }
    },
  };

  fx.b_dragHalfCarpet = (at, o, e) => {
    const P = dragPal(o.fl || (e && e.flame) || 'fire'), ang = o.ang || 0, L = o.L || 44.0, W = o.W || 22.0;
    api.emit(at, { shape: 'flame', col: P.c1, edge: P.c3, path: 'line', n: 46, L, W: W * 0.86, H: 3.4, rot: ang, life: 0.82, stag: 0.24, size: 1.45 });
    api.emit(at, { shape: 'smoke', col: P.c2, edge: P.e1, path: 'line', n: 26, L, W: W * 0.82, H: 2.6, rot: ang, life: 0.8, stag: 0.24, size: 1.5, op: 0.8 });
  };
  fx.b_dragSeaRing = (at, o, e) => {
    const P = dragPal(o.fl || (e && e.flame) || 'fire'), R = o.R || 20.5;
    api.emit(at, { shape: 'flame', col: P.c1, edge: P.c3, path: 'ring', n: 46, R0: 9.2, R, H: 3.6, life: 0.8, size: 1.25 });
    api.emit(at, { shape: 'star', col: P.c2, edge: P.e1, path: 'ring', n: 26, R0: 9.2, R, H: 2.4, life: 0.74, size: 0.98 });
  };
  moves.b_apocalypseSea = {
    warn: 1.95, range: [0, 22], w: 0,
    start(e, p) {
      clearAllTele(e);
      e._flyReset = true;
      const fl = e.flame || 'fire';
      const a0 = api.ang(e.pos, p);
      e._apAng = a0; e._apStage = 0; e._apR = api.arena() + 0.5;
      e._apCenter = new api.THREE.Vector3(0, 0, 0);
      // 建構覆蓋玩家所在半場的巨型火海（44m 長 × 22m 寬），分界線在玩家旁 3.6m 處，跨過分界線即安全！
      const mkHalf = (plPos, axisAng, dur) => {
        const perp = axisAng + Math.PI / 2;
        const side = (plPos.x * Math.sin(perp) + plPos.z * Math.cos(perp)) >= 0 ? 1 : -1;
        // 分界線置於玩家往反側 4.5m，半場中心距分界線 11.0m（玩家距安全半場永遠 ≤4.5m）
        const border = clampIn(api.at(plPos, perp, -side * 4.5), 10.0);
        const mid = api.at(border, perp, side * 11.0);
        const startPos = api.at(mid, axisAng + Math.PI, 22.0);
        const lane = { pos: startPos, ang: axisAng, len: 44.0, wid: 22.0 };
        const t = api.tele(startPos, 0, dur, { rect: [44.0, 22.0], angle: axisAng });
        if (!e.tele) e.tele = t;
        trackTele(e, t);
        return lane;
      };
      e._mkHalf = mkHalf;
      e._apW1 = mkHalf(p, a0, 1.95);
      api.anim(e, 'cast', { loop: false });
      api.sfx('cast_roar');
      api.fx(e, 'b_dragCharge', e.pos, { dur: 1.95, R: 6.5, fl });
    },
    update(e, dt, p, dist, big, enr) {
      const fl = e.flame || 'fire';
      if (e.st < 1.95) {
        e.lift = 4.4 * Math.sin((e.st / 1.95) * Math.PI * 0.5);
        return;
      }
      if (e._apStage === 0 && e.st >= 1.95) {
        e._apStage = 1; clearAllTele(e);
        api.sfx('bigBoom'); api.sfx('cast_fire'); api.shake(0.4);
        api.fx(e, 'b_dragHalfCarpet', e._apW1.pos, { ang: e._apW1.ang, L: e._apW1.len, W: e._apW1.wid, fl });
        api.hitRect(e, e._apW1.pos, e._apW1.ang, e._apW1.len, e._apW1.wid, 1.52);
        // 波 2：反側半場轟炸（轉 90° 或反向半場，提前 1.08s 預警）
        e._apW2 = e._mkHalf(p, e._apAng + Math.PI / 2, 1.08);
      }
      if (e._apStage === 1 && e.st >= 3.03) {
        e._apStage = 2; clearAllTele(e);
        api.sfx('bigBoom'); api.sfx('cast_fire'); api.shake(0.4);
        api.fx(e, 'b_dragHalfCarpet', e._apW2.pos, { ang: e._apW2.ang, L: e._apW2.len, W: e._apW2.wid, fl });
        api.hitRect(e, e._apW2.pos, e._apW2.ang, e._apW2.len, e._apW2.wid, 1.58);
        // 波 3：俯衝回場心引爆外圍火海（rIn: 9.2）＋中心火山口（R: 4.0），中環 4.0~9.2m 安全！
        trackTele(e, api.tele(e._apCenter, 4.0, 1.08));
        trackTele(e, api.tele(e._apCenter, e._apR, 1.08, { rIn: 9.2 }));
      }
      if (e._apStage === 2) {
        const k = Math.min(1, (e.st - 3.03) / 1.08);
        e.lift = 4.4 * (1 - k);
        api.moveToward(e, 0, 0, 14.0, dt);
        if (e.st >= 4.11) {
          e._apStage = 3; e.lift = 0; clearAllTele(e);
          api.sfx('bigBoom'); api.shake(0.45);
          const once = new Set();
          api.fx(e, 'b_dragCrater', e._apCenter, { R: 4.0, fl });
          api.fx(e, 'b_dragSeaRing', e._apCenter, { R: e._apR, fl });
          api.hitCircle(e, e._apCenter, 4.0, 1.66, { once });
          api.hitCircle(e, e._apCenter, e._apR, 1.66, { rIn: 9.2, once });
        }
      }
      if (e.st > 4.65) { e.lift = 0; clearAllTele(e); api.done(e, api.rand(2.4, 3.0) * enr); }
    },
  };
  sets.dragon = ['b_triHeadFork', 'b_skyDiveSwoop', 'b_aerialStrafe', 'b_dragonTailClaw'];
  ults.dragon = { move: 'b_apocalypseSea', name: '末日火海', at: [0.75, 0.5, 0.25] };

  return { moves, fx, sets, ults, styles };
}
