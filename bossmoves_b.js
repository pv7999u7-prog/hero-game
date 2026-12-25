// Boss 專屬招式 B：砂漏領主、冰晶狼、雪人大叔、霜角巨像、暗影騎士長、雙子護法・日／月、三頭炎龍
export default function installB(api) {
  const moves = {}, fx = {}, sets = {}, ults = {};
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
  // 1. 砂漏領主 hourglassLord (72) — 流沙漩渦、時間倒流、大絕「沙漏倒數」
  // =========================================================================
  fx.b_sandCharge = (at, o) => {
    const dur = o.dur || 1.0;
    api.emit(at, { shape: 'dot', col: '#ffc63e', edge: '#4a2604', path: 'converge', n: 26, R: o.R || 3.4, R0: 0.4, H: 2.6, life: dur * 0.85, stag: dur * 0.15, size: 0.6 });
    api.emit(at, { shape: 'star', col: '#5ff2e8', edge: '#0b3c4a', path: 'orbit', n: 14, R: 2.0, H: 2.8, turn: 1.8, life: dur, size: 0.62 });
  };
  fx.b_sandVortex = (at, o) => {
    const R = o.R || 3.8;
    api.emit(at, { shape: 'rock', col: '#e69b24', edge: '#3d1f04', path: 'swirl', n: 64, R0: 0.5, R: R * 0.98, H: 4.4, turn: 2.6, life: 1.0, stag: 0.2, size: 0.82 });
    api.emit(at, { shape: 'dot', col: '#ffe27a', edge: '#542e06', path: 'ring', n: 36, R0: R * 0.3, R: R * 1.02, H: 2.2, life: 0.72, size: 0.72 });
    api.emit(at, { shape: 'smoke', col: '#d49434', edge: '#4d2b08', path: 'swirl', n: 24, R0: 0.8, R: R * 0.9, H: 2.8, turn: 1.6, life: 1.05, size: 1.25, op: 0.82 });
    api.skFx('bNova', at, { R: R * 0.9, th: 'sand' });
  };
  moves.b_sandVortex = {
    warn: 1.15, range: [0, 13], w: 3,
    start(e, p) {
      clearAllTele(e);
      e._vPos = clampIn(p.clone(), 2.2);
      e.tele = api.tele(e._vPos, 3.2, 1.15);
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_sandCharge', e.pos, { dur: 1.1, R: 3.0 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e.ang;
      if (e.st < 1.15) { e.lift = 0.38 * (e.st / 1.15); return; }
      if (!e.hitDone) {
        e.hitDone = true; e.lift = 0; api.clearTele(e);
        api.sfx('boom'); api.shake(0.28);
        api.fx(e, 'b_sandVortex', e._vPos, { R: 3.2 });
        api.hitCircle(e, e._vPos, 3.2, 1.15, { pull: 1.1, slow: 0.9 });
        api.hazard(e, e._vPos.x, e._vPos.z, 2.5, 2.2, 'sand');
      }
      if (e.st > 1.8) api.done(e, api.rand(2.5, 3.2) * enr);
    },
  };

  fx.b_timeSeal = (at, o) => {
    const rev = !!o.rev, R = o.R || 2.8;
    if (!rev) {
      api.emit(at, { shape: 'rock', col: '#eb9f26', edge: '#422004', path: 'ring', n: 26, R0: 0.3, R, H: 2.3, life: 0.65, size: 0.78 });
      api.emit(at, { shape: 'smoke', col: '#d9993c', edge: '#522f0a', path: 'burst', n: 16, R: R * 0.85, H: 2.0, life: 0.7, size: 1.05, op: 0.8 });
    } else {
      api.emit(at, { shape: 'star', col: '#4cf5ea', edge: '#093444', path: 'converge', n: 26, R: R * 1.05, R0: 0.25, H: 2.4, life: 0.55, size: 0.82 });
      api.emit(at, { shape: 'dot', col: '#ffe066', edge: '#4a2604', path: 'ring', n: 20, R0: 0.35, R, H: 1.9, life: 0.62, size: 0.7 });
      api.skFx('bPop', at, { R: R * 0.75, th: 'sand' });
    }
  };
  fx.b_timePulse = (at) => {
    api.emit(at, { shape: 'star', col: '#5ff5ec', edge: '#0a3848', path: 'swirl', n: 30, R0: 0.8, R: 3.6, H: 3.2, turn: -2.4, life: 0.75, size: 0.76 });
  };
  moves.b_timeRewind = {
    warn: 1.05, range: [0, 14], w: 3,
    start(e, p) {
      clearAllTele(e);
      const a0 = api.ang(e.pos, p), side = api.rand(0, 1) < 0.5 ? 1 : -1;
      const p0 = clampIn(p.clone(), 2.2);
      const p1 = clampIn(api.at(p0, a0 + side * 1.15, 3.6), 2.2);
      const p2 = clampIn(api.at(p0, a0 - side * 1.15, 3.6), 2.2);
      e._pts = [p0, p1, p2];
      e._step = 0; e._revTele = 0; e._revHit = 0; e._revPulse = false;
      e.tele = trackTele(e, api.tele(p0, 2.35, 1.05));
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_sandCharge', e.pos, { dur: 1.0, R: 2.6 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e.ang;
      const pts = e._pts;
      if (e._step === 0 && e.st >= 0.30) { e._step = 1; trackTele(e, api.tele(pts[1], 2.35, 1.05)); }
      if (e._step === 1 && e.st >= 0.60) { e._step = 2; trackTele(e, api.tele(pts[2], 2.35, 1.05)); }
      const fTimes = [1.05, 1.35, 1.65];
      while (e.sub < 3 && e.st >= fTimes[e.sub]) {
        const idx = e.sub++;
        api.sfx('boom'); api.shake(0.18);
        api.fx(e, 'b_timeSeal', pts[idx], { R: 2.35, rev: false });
        api.hitCircle(e, pts[idx], 2.35, 0.72);
      }
      if (!e._revPulse && e.st >= 1.72) {
        e._revPulse = true; api.sfx('cast_blink');
        api.fx(e, 'b_timePulse', e.pos, {});
      }
      const rtTimes = [1.75, 2.02, 2.29];
      while (e._revTele < 3 && e.st >= rtTimes[e._revTele]) {
        const idx = 2 - e._revTele++;
        trackTele(e, api.tele(pts[idx], 2.35, 0.95));
      }
      const rhTimes = [2.70, 2.97, 3.24];
      while (e._revHit < 3 && e.st >= rhTimes[e._revHit]) {
        const idx = 2 - e._revHit++;
        api.sfx('thunder'); api.shake(0.22);
        api.fx(e, 'b_timeSeal', pts[idx], { R: 2.35, rev: true });
        api.hitCircle(e, pts[idx], 2.35, 0.80);
      }
      if (e.st > 3.55) { clearAllTele(e); api.done(e, api.rand(2.6, 3.3) * enr); }
    },
  };

  fx.b_clockCharge = (at, o) => {
    const dur = o.dur || 1.9;
    api.emit(at, { shape: 'dot', col: '#ffd248', edge: '#4a2403', path: 'converge', n: 38, R: 5.8, R0: 0.6, H: 3.8, life: dur * 0.82, stag: dur * 0.18, size: 0.72 });
    api.emit(at, { shape: 'star', col: '#4cf5ea', edge: '#083444', path: 'orbit', n: 18, R: 2.8, H: 3.4, turn: 2.6, life: dur, size: 0.76 });
  };
  fx.b_clockHand = (at, o) => {
    const ang = o.ang || 0, L = o.L || 13.0;
    for (const off of [-0.42, -0.14, 0.14, 0.42]) {
      const mid = Math.abs(off) < 0.2;
      api.emit(at, { shape: mid ? 'star' : 'rock', col: mid ? '#55f5ec' : '#eba228', edge: mid ? '#093444' : '#452204', path: 'line', n: 11, L, W: 1.5, H: 1.8, rot: ang + off, life: 0.48, stag: 0.12, size: mid ? 0.84 : 0.74 });
    }
    api.skFx('bSwing', at, { R: L * 0.75, rot: ang, arc: 1.32, th: 'sand' });
  };
  moves.b_hourglassSweep = {
    warn: 2.0, range: [0, 18], w: 0,
    start(e, p) {
      clearAllTele(e);
      e._cBase = api.ang(e.pos, p) - 0.48;
      e._cStep = Math.PI / 3; // 每次轉 60°，共 6 格繞場一圈
      e._cArc = 1.15;         // 66° 清晰時針扇形，相鄰微重疊
      e._cR = 10.5;
      e._cTele = 1;
      e._cHit = 0;
      e.tele = trackTele(e, api.tele(e.pos, e._cR, 2.0, { arc: e._cArc, angle: e._cBase }));
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_clockCharge', e.pos, { dur: 2.0 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 2.0) {
        e.lift = 0.72 * Math.sin(Math.min(1, e.st / 2.0) * Math.PI * 0.5);
        e.root.rotation.y = e._cBase;
      } else {
        e.lift = 0.72 * Math.max(0, 1 - (e.st - 2.0) / 3.0);
      }
      while (e._cTele < 6 && e.st >= 2.0 + e._cTele * 0.56 - 0.95) {
        const i = e._cTele++;
        trackTele(e, api.tele(e.pos, e._cR, 0.95, { arc: e._cArc, angle: e._cBase + i * e._cStep }));
      }
      while (e._cHit < 6 && e.st >= 2.0 + e._cHit * 0.56) {
        const i = e._cHit++;
        const a = e._cBase + i * e._cStep;
        e.root.rotation.y = a;
        api.sfx(i % 2 === 0 ? 'bigBoom' : 'swing3'); api.shake(0.28);
        api.fx(e, 'b_clockHand', e.pos, { ang: a, L: e._cR });
        api.hitArc(e, e.pos, e._cR, a, e._cArc, 1.18);
      }
      if (e.st > 5.1) { e.lift = 0; clearAllTele(e); api.done(e, api.rand(3.0, 3.6) * enr); }
    },
  };
  sets.hourglassLord = ['volley', 'b_sandVortex', 'b_timeRewind'];
  ults.hourglassLord = { move: 'b_hourglassSweep', name: '沙漏倒數', at: [0.75, 0.5, 0.25] };

  // =========================================================================
  // 2. 冰晶狼 iceWolf (80) — 冰爪三連、暴雪衝刺、大絕「月夜狼嚎」
  // =========================================================================
  fx.b_iceCharge = (at, o) => {
    const dur = o.dur || 0.9;
    api.emit(at, { shape: 'flake', col: '#45c4ff', edge: '#0a2d66', path: 'converge', n: 22, R: o.R || 3.4, R0: 0.4, H: 2.2, life: dur * 0.85, stag: dur * 0.15, size: 0.62 });
    api.emit(at, { shape: 'shard', col: '#b8f0ff', edge: '#114488', path: 'orbit', n: 12, R: 1.9, H: 2.0, turn: 1.8, life: dur, size: 0.58 });
  };
  fx.b_iceClaw = (at, o) => {
    const ang = o.ang || 0, L = o.L || 5.8, big = !!o.big;
    for (const off of [-0.36, 0, 0.36]) {
      api.emit(at, { shape: 'shard', col: off === 0 ? '#a8f0ff' : '#2ea8ff', edge: '#082558', path: 'line', n: big ? 13 : 10, L, W: 0.9, H: 1.5, rot: ang + off, life: 0.46, stag: 0.1, size: big ? 0.82 : 0.72 });
    }
    api.emit(at, { shape: 'flake', col: '#d8f8ff', edge: '#12468a', path: 'burst', n: big ? 20 : 14, R: L * 0.65, H: 2.0, life: 0.55, size: 0.65 });
    api.skFx('bSwing', at, { R: L, rot: ang, arc: big ? 2.0 : 1.6, th: 'ice' });
  };
  moves.b_iceClaw3 = {
    warn: 0.85, range: [0, 7.8], w: 3,
    start(e, p) {
      clearAllTele(e);
      e._cAng = api.ang(e.pos, p);
      e._cHit = 0; e._cTele = 1;
      e.tele = trackTele(e, api.tele(e.pos, 5.8, 0.85, { arc: 1.65, angle: e._cAng }));
      api.anim(e, 'swing', { loop: false, speed: 0.85 });
      api.fx(e, 'b_iceCharge', e.pos, { dur: 0.8, R: 2.8 });
    },
    update(e, dt, p, dist, big, enr) {
      const hitT = [0.85, 1.55, 2.25];
      const teleT = [0, 0.88, 1.58];
      if (e._cTele < 3 && e.st >= teleT[e._cTele]) {
        const i = e._cTele++;
        e._cAng = api.ang(e.pos, p);
        e.root.rotation.y = e._cAng;
        const R = i === 2 ? 6.5 : 5.8, arc = i === 2 ? 2.05 : 1.65;
        trackTele(e, api.tele(e.pos, R, 0.67, { arc, angle: e._cAng }));
        api.anim(e, 'swing', { loop: false, speed: 0.9 });
      }
      if (e._cHit < 3 && e.st >= hitT[e._cHit]) {
        const i = e._cHit++;
        const R = i === 2 ? 6.5 : 5.8, arc = i === 2 ? 2.05 : 1.65;
        e.root.rotation.y = e._cAng;
        const nx = e.pos.x + Math.sin(e._cAng) * 0.7, nz = e.pos.z + Math.cos(e._cAng) * 0.7;
        e.pos.x = nx; e.pos.z = nz; api.clampArena(e.pos);
        api.sfx(i === 2 ? 'ice' : 'swing3'); api.shake(i === 2 ? 0.28 : 0.18);
        api.fx(e, 'b_iceClaw', e.pos, { ang: e._cAng, L: R, big: i === 2 });
        api.hitArc(e, e.pos, R, e._cAng, arc, i === 2 ? 0.48 : 0.36, { slow: i === 2 ? 1.3 : 0.5, push: i === 2 ? 0.8 : 0.25 });
      }
      e.lean = e._cHit > 0 && e.st - hitT[e._cHit - 1] < 0.25 ? 0.35 : -0.18;
      if (e.st > 2.65) { e.lean = 0; clearAllTele(e); api.done(e, api.rand(2.3, 3.0) * enr); }
    },
  };

  fx.b_blizzardTrail = (at, o) => {
    const ang = o.ang || 0, L = o.L || 11.0;
    api.emit(at, { shape: 'flake', col: '#d8f9ff', edge: '#0a2d66', path: 'line', n: 38, L, W: 2.6, H: 2.4, rot: ang, life: 1.1, stag: 0.3, size: 0.96 });
    api.emit(at, { shape: 'shard', col: '#28a6ff', edge: '#071f4f', path: 'line', n: 30, L, W: 2.3, H: 1.8, rot: ang, life: 1.0, stag: 0.24, size: 0.9 });
  };
  fx.b_icePatch = (at) => {
    api.emit(at, { shape: 'flake', col: '#7ae0ff', edge: '#0a2f6e', path: 'ring', n: 20, R0: 0.3, R: 2.1, H: 1.0, life: 2.2, stag: 0.15, size: 0.88, op: 0.92 });
    api.emit(at, { shape: 'shard', col: '#229eff', edge: '#071d4d', path: 'orbit', n: 14, R: 1.8, H: 0.9, turn: 1.3, life: 2.2, size: 0.78 });
    api.skFx('bNova', at, { R: 1.9, th: 'ice' });
  };
  moves.b_blizzardDash = {
    warn: 1.0, range: [2.2, 13.5], w: 3,
    start(e, p) {
      clearAllTele(e);
      e._dAng = api.ang(e.pos, p);
      e._dFrom = e.pos.clone();
      const d = api.dist(e.pos, p);
      e._dLen = Math.min(Math.max(d + 3.2, 7.5), 12.5);
      e._dHit = new Set();
      e._dPatches = [];
      e.root.rotation.y = e._dAng;
      e.tele = trackTele(e, api.tele(e.pos, 0, 1.0, { rect: [e._dLen, 2.8], angle: e._dAng }));
      api.anim(e, 'idle');
      api.fx(e, 'b_iceCharge', e.pos, { dur: 0.95, R: 3.2 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._dAng;
      if (e.st < 1.0) {
        e.lean = -0.32 * (e.st / 1.0); e.sq = 0.28 * (e.st / 1.0);
        return;
      }
      if (e.sub === 0) {
        e.sub = 1; api.clearTele(e);
        api.sfx('ice'); api.shake(0.28);
        api.anim(e, 'charge', { speed: 1.7 });
        api.fx(e, 'b_blizzardTrail', e._dFrom, { ang: e._dAng, L: e._dLen });
        for (const frac of [0.22, 0.55, 0.85]) {
          const pt = clampIn(api.at(e._dFrom, e._dAng, e._dLen * frac), 1.4);
          e._dPatches.push(pt);
          api.fx(e, 'b_icePatch', pt, {});
        }
      }
      const k = Math.min(1, (e.st - 1.0) / 0.42);
      const target = clampIn(api.at(e._dFrom, e._dAng, e._dLen * k), 1.0);
      e.pos.x = target.x; e.pos.z = target.z;
      e.lean = k < 1 ? 0.42 : 0; e.sq = k < 1 ? -0.15 : 0.15 * Math.max(0, 1 - (e.st - 1.42) / 0.4);
      if (k <= 1 && e.st < 1.52) {
        api.hitRect(e, e._dFrom, e._dAng, e._dLen, 2.8, 1.15, { once: e._dHit, slow: 1.8, push: 0.8 });
      }
      for (const pl of api.players()) {
        if (e._dPatches.some(pt => api.dist(pl.pos, pt) < 1.95)) pl.slowT = Math.max(pl.slowT || 0, 0.45);
      }
      if (e.st > 2.0) { e.lean = 0; e.sq = 0; clearAllTele(e); api.done(e, api.rand(2.3, 3.0) * enr); }
    },
  };

  fx.b_wolfHowlCharge = (at, o) => {
    const dur = o.dur || 1.9;
    api.emit(at, { shape: 'moon', col: '#c2e8ff', edge: '#0b2566', path: 'orbit', n: 16, R: 2.9, H: 4.2, turn: 2.2, life: dur, size: 0.92 });
    api.emit(at, { shape: 'flake', col: '#45c8ff', edge: '#082558', path: 'converge', n: 36, R: 5.8, R0: 0.6, H: 3.4, life: dur * 0.82, stag: dur * 0.18, size: 0.76 });
  };
  fx.b_wolfPhantom = (at, o) => {
    const ang = o.ang || 0, L = o.L || 22.0;
    api.emit(at, { shape: 'shard', col: '#28a6ff', edge: '#071f4f', path: 'line', n: 16, L, W: 2.1, H: 1.9, rot: ang, life: 0.56, stag: 0.22, size: 0.9 });
    api.emit(at, { shape: 'moon', col: '#d8f6ff', edge: '#113f88', path: 'line', n: 12, L, W: 1.8, H: 2.2, rot: ang, life: 0.54, stag: 0.24, size: 0.84 });
  };
  moves.b_moonWolfHowl = {
    warn: 1.9, range: [0, 18], w: 0,
    start(e, p) {
      clearAllTele(e);
      e._wWaves = [];
      e._wBuilt = 0; e._wHit = 0;
      const mkWave = (center, baseAng, count, spread, dur) => {
        const lanes = [];
        const half = (count - 1) / 2;
        for (let i = 0; i < count; i++) {
          const off = (i - half) * spread;
          const perp = baseAng + Math.PI / 2;
          const mid = api.at(center, perp, off);
          const startPos = api.at(mid, baseAng + Math.PI, 11.0);
          lanes.push({ pos: startPos, ang: baseAng, len: 22.0, wid: 2.5 });
          const t = api.tele(startPos, 0, dur, { rect: [22.0, 2.5], angle: baseAng });
          if (i === 0 && e._wBuilt === 0) e.tele = t;
          trackTele(e, t);
        }
        return lanes;
      };
      e._mkWave = mkWave;
      e._baseA = api.ang(e.pos, p);
      e._wWaves.push(mkWave(p.clone(), e._baseA, 3, 4.4, 1.9));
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
        e.lean = 0; e.lift = 0.55 * Math.max(0, 1 - (e.st - 1.9) / 2.0);
      }
      if (e._wBuilt === 1 && e.st >= 1.92) {
        e._wWaves.push(e._mkWave(p.clone(), e._baseA + 1.12, 3, 4.4, 0.90));
        e._wBuilt = 2;
      }
      if (e._wBuilt === 2 && e.st >= 2.84) {
        const c = p.clone(), a1 = e._baseA + 0.58, a2 = e._baseA - 0.58;
        const s1 = api.at(c, a1 + Math.PI, 11.0), s2 = api.at(c, a2 + Math.PI, 11.0);
        trackTele(e, api.tele(s1, 0, 0.90, { rect: [22.0, 2.5], angle: a1 }));
        trackTele(e, api.tele(s2, 0, 0.90, { rect: [22.0, 2.5], angle: a2 }));
        e._wWaves.push([{ pos: s1, ang: a1, len: 22.0, wid: 2.5 }, { pos: s2, ang: a2, len: 22.0, wid: 2.5 }]);
        e._wBuilt = 3;
      }
      const fireT = [1.90, 2.82, 3.74];
      while (e._wHit < e._wWaves.length && e.st >= fireT[e._wHit]) {
        const lanes = e._wWaves[e._wHit++];
        const once = new Set();
        api.sfx('ice'); api.shake(0.32);
        for (const ln of lanes) {
          api.fx(e, 'b_wolfPhantom', ln.pos, { ang: ln.ang, L: ln.len });
          api.hitRect(e, ln.pos, ln.ang, ln.len, ln.wid, 1.22, { once, slow: 0.9 });
        }
      }
      if (e.st > 4.25) { e.lean = 0; e.lift = 0; clearAllTele(e); api.done(e, api.rand(2.5, 3.2) * enr); }
    },
  };
  sets.iceWolf = ['swing', 'b_iceClaw3', 'b_blizzardDash'];
  ults.iceWolf = { move: 'b_moonWolfHowl', name: '月夜狼嚎', at: [0.75, 0.5, 0.25] };

  // =========================================================================
  // 3. 雪人大叔 snowman (88) — 越滾越大的雪球、冰柱落點、大絕「大雪崩」
  // =========================================================================
  fx.b_snowRollStep = (at, o) => {
    const r = o.r || 1.2, sz = o.sz || 1.0;
    api.emit(at, { shape: 'smoke', col: '#eaf6ff', edge: '#0d2e6a', path: 'burst', n: 16, R: r * 1.15, H: r * 1.55, life: 0.72, size: sz * 1.55, op: 0.95 });
    api.emit(at, { shape: 'flake', col: '#3ec2ff', edge: '#082256', path: 'swirl', n: 14, R0: r * 0.2, R: r * 1.15, H: r * 1.8, turn: 1.6, life: 0.72, size: sz * 1.05 });
  };
  fx.b_snowBurst = (at, o) => {
    const r = o.r || 2.1;
    api.emit(at, { shape: 'rock', col: '#dff5ff', edge: '#0b2d68', path: 'burst', n: 26, R: r * 1.35, H: 2.8, life: 0.7, size: 1.05 });
    api.emit(at, { shape: 'flake', col: '#32b8ff', edge: '#082356', path: 'ring', n: 20, R0: 0.4, R: r * 1.45, H: 1.8, life: 0.65, size: 0.92 });
    api.skFx('bPop', at, { R: r, th: 'ice' });
  };
  moves.b_giantSnowball = {
    warn: 1.05, range: [1.5, 14.5], w: 3,
    start(e, p) {
      clearAllTele(e);
      e._sAng = api.ang(e.pos, p);
      e._sFrom = e.pos.clone();
      e._sLen = 12.5;
      e._sStep = 0;
      e._sHit = new Set();
      e.root.rotation.y = e._sAng;
      e.tele = trackTele(e, api.tele(e.pos, 0, 1.05, { rect: [e._sLen, 3.2], angle: e._sAng }));
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_iceCharge', e.pos, { dur: 1.0, R: 3.0 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._sAng;
      if (e.st < 1.05) { e.sq = 0.25 * (e.st / 1.05); return; }
      if (e.sub === 0) {
        e.sub = 1; api.clearTele(e); api.sfx('swing3');
        api.fx(e, 'b_snowRollStep', api.at(e._sFrom, e._sAng, 1.8), { r: 1.05, sz: 1.15 });
      }
      const k = Math.min(1, (e.st - 1.05) / 1.05);
      const curD = 1.0 + (e._sLen - 1.2) * k;
      const curR = 0.8 + 0.75 * k;
      const curPos = api.at(e._sFrom, e._sAng, curD);
      const targetStep = Math.min(6, Math.floor(k * 6) + 1);
      while (e._sStep < targetStep) {
        e._sStep++;
        api.fx(e, 'b_snowRollStep', curPos, { r: curR, sz: 0.85 + 0.85 * k });
        if (e._sStep % 2 === 0) api.sfx('hit');
      }
      if (k < 1) {
        api.hitCircle(e, curPos, curR, 1.32, { once: e._sHit, push: 1.5, slow: 1.2 });
      } else if (!e.hitDone) {
        e.hitDone = true;
        api.sfx('ice'); api.shake(0.26);
        api.fx(e, 'b_snowBurst', curPos, { r: 1.9 });
        api.hitCircle(e, curPos, 1.55, 1.32, { once: e._sHit, push: 1.5, slow: 1.2 });
      }
      if (e.st > 2.5) { e.sq = 0; clearAllTele(e); api.done(e, api.rand(2.6, 3.3) * enr); }
    },
  };

  fx.b_icicleFall = (at, o) => {
    const R = o.R || 2.5;
    api.emit(at, { shape: 'shard', col: '#30b2ff', edge: '#082254', path: 'fall', n: 26, R: R * 0.88, H: 7.2, life: 0.45, stag: 0.08, size: 1.02 });
    api.emit(at, { shape: 'flake', col: '#d8f7ff', edge: '#0f397a', path: 'ring', n: 18, R0: 0.3, R: R * 1.02, H: 1.6, life: 0.58, size: 0.8 });
    api.skFx('bPop', at, { R: R * 0.85, th: 'ice' });
  };
  moves.b_icicleDrop = {
    warn: 1.0, range: [0, 14.5], w: 3,
    start(e, p) {
      clearAllTele(e);
      const a0 = api.ang(e.pos, p);
      const p0 = clampIn(p.clone(), 2.2);
      const p1 = clampIn(api.at(p0, a0 + 1.4, 3.8), 2.2);
      const p2 = clampIn(api.at(p0, a0 - 1.4, 3.8), 2.2);
      e._icW1 = [p0, p1, p2];
      e._icW2 = [];
      e._icW2Built = false;
      e._icHit1 = false; e._icHit2 = false;
      for (let i = 0; i < 3; i++) {
        const t = api.tele(e._icW1[i], 2.5, 1.0);
        if (i === 0) e.tele = t;
        trackTele(e, t);
      }
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_iceCharge', e.pos, { dur: 0.95, R: 3.0 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e.ang;
      if (!e._icW2Built && e.st >= 0.62) {
        e._icW2Built = true;
        const c = clampIn(p.clone(), 2.2);
        const side = api.at(c, e.ang + Math.PI / 2 * (api.rand(0, 1) < 0.5 ? 1 : -1), 3.6);
        e._icW2 = [c, clampIn(side, 2.2)];
        for (const pt of e._icW2) trackTele(e, api.tele(pt, 2.5, 1.0));
      }
      if (!e._icHit1 && e.st >= 1.0) {
        e._icHit1 = true; api.sfx('ice'); api.shake(0.24);
        const once = new Set();
        for (const pt of e._icW1) {
          api.fx(e, 'b_icicleFall', pt, { R: 2.5 });
          api.hitCircle(e, pt, 2.5, 0.72, { once, slow: 1.0 });
        }
      }
      if (!e._icHit2 && e.st >= 1.62) {
        e._icHit2 = true; api.sfx('ice'); api.shake(0.26);
        const once = new Set();
        for (const pt of e._icW2) {
          api.fx(e, 'b_icicleFall', pt, { R: 2.5 });
          api.hitCircle(e, pt, 2.5, 0.78, { once, slow: 1.2 });
        }
      }
      if (e.st > 2.3) { clearAllTele(e); api.done(e, api.rand(2.3, 3.0) * enr); }
    },
  };

  fx.b_avalancheCharge = (at, o) => {
    const dur = o.dur || 1.9;
    api.emit(at, { shape: 'flake', col: '#d4f6ff', edge: '#0a2b66', path: 'swirl', n: 30, R0: 0.8, R: 4.5, H: 4.4, turn: 2.4, life: dur, size: 0.9 });
    api.emit(at, { shape: 'rock', col: '#55c6ff', edge: '#092252', path: 'converge', n: 24, R: 6.0, R0: 0.7, H: 3.2, life: dur * 0.82, stag: dur * 0.18, size: 0.85 });
  };
  fx.b_avalancheSlab = (at, o) => {
    const ang = o.ang || 0, L = o.L || 24.0, W = o.W || 9.0;
    api.emit(at, { shape: 'smoke', col: '#eef8ff', edge: '#0d3272', path: 'line', n: 42, L, W: W * 0.92, H: 3.0, rot: ang, life: 0.85, stag: 0.35, size: 1.65, op: 0.95 });
    api.emit(at, { shape: 'rock', col: '#32b4ff', edge: '#082154', path: 'line', n: 34, L, W: W * 0.9, H: 2.4, rot: ang, life: 0.8, stag: 0.35, size: 1.12 });
  };
  moves.b_avalanche = {
    warn: 2.05, range: [0, 18], w: 0,
    start(e, p) {
      clearAllTele(e);
      e._avWalls = [];
      e._avBuilt = 0; e._avHit = 0;
      const buildWall = (baseAng, gapCenter, dur) => {
        const perp = baseAng + Math.PI / 2;
        const slabs = [];
        for (const sgn of [-1, 1]) {
          // 中間留 5.0m 清楚安全缺口（半缺口 2.5 + 半牆寬 4.2 = 6.7）
          const mid = api.at(gapCenter, perp, sgn * 6.7);
          const startPos = api.at(mid, baseAng + Math.PI, 12.0);
          slabs.push({ pos: startPos, ang: baseAng, len: 24.0, wid: 8.4 });
          const t = api.tele(startPos, 0, dur, { rect: [24.0, 8.4], angle: baseAng });
          if (sgn === -1 && e._avBuilt === 0) e.tele = t;
          trackTele(e, t);
        }
        return slabs;
      };
      e._buildWall = buildWall;
      e._avAng = api.ang(e.pos, p);
      e._avSide = api.rand(0, 1) < 0.5 ? 1 : -1;
      const gap1 = api.at(p, e._avAng + Math.PI / 2, e._avSide * 4.5);
      e._avWalls.push(buildWall(e._avAng, gap1, 2.05));
      e._avBuilt = 1;
      api.anim(e, 'cast', { loop: false });
      api.sfx('cast_roar');
      api.fx(e, 'b_avalancheCharge', e.pos, { dur: 2.05 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 2.05) {
        e.sq = 0.3 * Math.sin(Math.min(1, e.st / 2.05) * Math.PI * 0.5);
        e.lift = 0.5 * Math.sin(Math.min(1, e.st / 2.05) * Math.PI * 0.5);
      } else {
        e.sq = 0; e.lift = 0.5 * Math.max(0, 1 - (e.st - 2.05) / 1.7);
      }
      if (e._avBuilt === 1 && e.st >= 2.1) {
        const a2 = e._avAng + Math.PI / 2;
        const gap2 = api.at(p, a2 + Math.PI / 2, -e._avSide * 4.5);
        e._avWalls.push(e._buildWall(a2, gap2, 1.35));
        e._avBuilt = 2;
      }
      const fireT = [2.05, 3.45];
      while (e._avHit < e._avWalls.length && e.st >= fireT[e._avHit]) {
        const slabs = e._avWalls[e._avHit++];
        const once = new Set();
        api.sfx('bigBoom'); api.shake(0.36);
        for (const sl of slabs) {
          api.fx(e, 'b_avalancheSlab', sl.pos, { ang: sl.ang, L: sl.len, W: sl.wid });
          api.hitRect(e, sl.pos, sl.ang, sl.len, sl.wid, 1.38, { once, slow: 1.0 });
        }
      }
      if (e.st > 4.0) { e.sq = 0; e.lift = 0; clearAllTele(e); api.done(e, api.rand(2.8, 3.5) * enr); }
    },
  };
  sets.snowman = ['volley', 'b_giantSnowball', 'b_icicleDrop'];
  ults.snowman = { move: 'b_avalanche', name: '大雪崩', at: [0.75, 0.5, 0.25] };

  // =========================================================================
  // 4. 霜角巨像 frostColossus (96) — 六道地裂、冰牆夾擊、大絕「絕對零度」
  // =========================================================================
  fx.b_fissureBlast = (at, o) => {
    const base = o.base || 0, L = o.L || 12.5;
    api.skFx('bSlam', at, { R: 3.6, th: 'ice' });
    for (let i = 0; i < 6; i++) {
      const a = base + i * (Math.PI / 3);
      api.emit(at, { shape: 'shard', col: '#229cff', edge: '#071d4d', path: 'line', n: 18, L, W: 1.55, H: 2.3, rot: a, life: 0.72, stag: 0.16, size: 0.96 });
      api.emit(at, { shape: 'rock', col: '#c4f0ff', edge: '#0d316e', path: 'line', n: 12, L, W: 1.4, H: 1.5, rot: a, life: 0.68, stag: 0.16, size: 0.85 });
    }
  };
  moves.b_sixFissures = {
    warn: 1.05, range: [0, 14], w: 3,
    start(e, p) {
      clearAllTele(e);
      e._fBase = api.ang(e.pos, p);
      e._fLen = 12.5;
      for (let i = 0; i < 6; i++) {
        const a = e._fBase + i * (Math.PI / 3);
        const t = api.tele(e.pos, 0, 1.05, { rect: [e._fLen, 1.85], angle: a });
        if (i === 0) e.tele = t;
        trackTele(e, t);
      }
      api.anim(e, 'slam', { loop: false, speed: 0.85 });
      api.fx(e, 'b_iceCharge', e.pos, { dur: 1.0, R: 3.8 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._fBase;
      if (e.st < 1.05) { e.lift = 0.55 * Math.sin(Math.min(1, e.st / 1.05) * Math.PI * 0.5); return; }
      if (!e.hitDone) {
        e.hitDone = true; e.lift = 0; e.sq = 0.35; clearAllTele(e);
        api.sfx('bigBoom'); api.sfx('ice'); api.shake(0.36);
        api.fx(e, 'b_fissureBlast', e.pos, { base: e._fBase, L: e._fLen });
        const once = new Set();
        for (let i = 0; i < 6; i++) {
          api.hitRect(e, e.pos, e._fBase + i * (Math.PI / 3), e._fLen, 1.85, 1.02, { once, slow: 1.3 });
        }
      }
      e.sq = 0.35 * Math.max(0, 1 - (e.st - 1.05) / 0.5);
      if (e.st > 1.85) { e.sq = 0; api.done(e, api.rand(2.6, 3.2) * enr); }
    },
  };

  fx.b_iceClamp = (at, o) => {
    const perp = o.perp || 0;
    for (const sgn of [-1, 1]) {
      const sp = api.at(at, perp, sgn * 4.8);
      const a = sgn === -1 ? perp : perp + Math.PI;
      api.emit(sp, { shape: 'rock', col: '#30a8ff', edge: '#071f52', path: 'line', n: 26, L: 5.0, W: 4.2, H: 2.6, rot: a, life: 0.68, stag: 0.15, size: 1.15 });
      api.emit(sp, { shape: 'shard', col: '#d4f6ff', edge: '#0e3678', path: 'line', n: 22, L: 5.0, W: 4.0, H: 3.1, rot: a, life: 0.65, stag: 0.15, size: 1.05 });
    }
    api.emit(at, { shape: 'flake', col: '#b8f2ff', edge: '#09265c', path: 'burst', n: 28, R: 3.2, H: 3.4, life: 0.72, size: 0.95 });
    api.skFx('bSlam', at, { R: 3.4, th: 'ice' });
  };
  moves.b_iceWallClamp = {
    warn: 1.15, range: [0, 14], w: 3,
    start(e, p) {
      clearAllTele(e);
      e._clCenter = clampIn(p.clone(), 2.6);
      e._clPerp = api.ang(e.pos, p) + Math.PI / 2;
      e._clLeft = api.at(e._clCenter, e._clPerp, -4.8);
      e._clRight = api.at(e._clCenter, e._clPerp, 4.8);
      e.tele = trackTele(e, api.tele(e._clLeft, 0, 1.15, { rect: [5.0, 4.6], angle: e._clPerp }));
      trackTele(e, api.tele(e._clRight, 0, 1.15, { rect: [5.0, 4.6], angle: e._clPerp + Math.PI }));
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_iceCharge', e.pos, { dur: 1.1, R: 3.4 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e.ang;
      if (e.st < 1.15) { e.sq = 0.22 * (e.st / 1.15); return; }
      if (!e.hitDone) {
        e.hitDone = true; e.sq = 0; clearAllTele(e);
        api.sfx('ice'); api.sfx('boom'); api.shake(0.32);
        api.fx(e, 'b_iceClamp', e._clCenter, { perp: e._clPerp });
        const once = new Set();
        api.hitRect(e, e._clLeft, e._clPerp, 5.0, 4.6, 1.1, { once, root: 0.75 });
        api.hitRect(e, e._clRight, e._clPerp + Math.PI, 5.0, 4.6, 1.1, { once, root: 0.75 });
      }
      if (e.st > 1.95) api.done(e, api.rand(2.7, 3.3) * enr);
    },
  };

  fx.b_zeroCharge = (at, o) => {
    const dur = o.dur || 2.15;
    api.emit(at, { shape: 'flake', col: '#50c8ff', edge: '#071d4d', path: 'converge', n: 42, R: 7.5, R0: 0.8, H: 4.5, life: dur * 0.82, stag: dur * 0.18, size: 0.92 });
    api.emit(at, { shape: 'shard', col: '#d8f8ff', edge: '#0e3678', path: 'orbit', n: 22, R: 3.2, H: 4.0, turn: 2.5, life: dur, size: 0.9 });
  };
  fx.b_zeroBlast = (at, o) => {
    const R = o.R || 14.0;
    api.emit(at, { shape: 'shard', col: '#2296ff', edge: '#061a47', path: 'ring', n: 64, R0: 1.0, R, H: 3.8, life: 0.85, stag: 0.12, size: 1.15 });
    api.emit(at, { shape: 'flake', col: '#e2f9ff', edge: '#0b2d6b', path: 'ring', n: 46, R0: 2.5, R: R * 1.02, H: 2.8, life: 0.95, stag: 0.15, size: 1.05 });
    api.skFx('bNova', at, { R: 6.5, th: 'ice' });
  };
  moves.b_absoluteZero = {
    warn: 2.1, range: [0, 18], w: 0,
    start(e, p) {
      clearAllTele(e);
      const a0 = api.ang(e.pos, p) + Math.PI / 2;
      const s1 = clampIn(api.at(p, a0, 5.4), 3.4);
      const s2 = clampIn(api.at(p, a0 + Math.PI, 5.4), 3.4);
      e._zSafes = [s1, s2];
      e._zPulse = 0;
      // 兩個綠色安全圈，維持到第 2 道凍波結束（2.85s）
      e.tele = trackTele(e, api.safe(s1, 3.0, 2.85));
      trackTele(e, api.safe(s2, 3.0, 2.85));
      api.anim(e, 'cast', { loop: false });
      api.sfx('cast_nova');
      api.fx(e, 'b_zeroCharge', e.pos, { dur: 2.1 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 2.1) {
        e.lift = 0.75 * Math.sin(Math.min(1, e.st / 2.1) * Math.PI * 0.5);
        return;
      }
      e.lift = 0.75 * Math.max(0, 1 - (e.st - 2.1) / 1.2);
      const pulseT = [2.10, 2.75];
      while (e._zPulse < 2 && e.st >= pulseT[e._zPulse]) {
        e._zPulse++;
        api.sfx('bigBoom'); api.sfx('ice'); api.shake(0.42);
        api.fx(e, 'b_zeroBlast', e.pos, { R: api.arena() });
        api.hitOutside(e, e._zSafes, 3.0, 1.32, { slow: 1.8, root: 0.7 });
      }
      if (e.st > 3.4) { e.lift = 0; clearAllTele(e); api.done(e, api.rand(2.5, 3.2) * enr); }
    },
  };
  sets.frostColossus = ['swing', 'b_sixFissures', 'b_iceWallClamp'];
  ults.frostColossus = { move: 'b_absoluteZero', name: '絕對零度', at: [0.75, 0.5, 0.25] };

  // =========================================================================
  // 5. 暗影騎士長 darkLord (104) — 影分身三方斬、十字劍氣、大絕「千劍墜落」
  // =========================================================================
  fx.b_shadowCharge = (at, o) => {
    const dur = o.dur || 0.95;
    api.emit(at, { shape: 'smoke', col: '#7c22a8', edge: '#ff66c4', path: 'converge', n: 24, R: o.R || 3.6, R0: 0.4, H: 2.4, life: dur * 0.85, stag: dur * 0.15, size: 0.82 });
    api.emit(at, { shape: 'sword', col: '#ff52b8', edge: '#2a0526', path: 'orbit', n: 12, R: 2.0, H: 2.6, turn: 2.0, life: dur, size: 0.72 });
  };
  fx.b_shadowCloneSlash = (at, o) => {
    const ang = o.ang || 0, L = o.L || 7.6;
    // 分身現形暗影煙霧
    api.emit(at, { shape: 'smoke', col: '#4a126e', edge: '#ff5ec2', path: 'burst', n: 18, R: 1.4, H: 2.6, life: 0.65, size: 1.05, op: 0.9 });
    // 影刃斬擊軌跡
    api.emit(at, { shape: 'sword', col: '#ff52ba', edge: '#ffe8fa', path: 'line', n: 18, L, W: 1.5, H: 1.6, rot: ang, life: 0.56, stag: 0.12, size: 1.14 });
    api.emit(at, { shape: 'shard', col: '#c85eff', edge: '#240533', path: 'line', n: 14, L, W: 1.4, H: 1.4, rot: ang, life: 0.48, stag: 0.12, size: 0.78 });
  };
  moves.b_shadowTriSlash = {
    warn: 1.0, range: [0, 12.5], w: 3,
    start(e, p) {
      clearAllTele(e);
      const c = clampIn(p.clone(), 2.4), a0 = api.ang(e.pos, p);
      e._triC = c;
      e._triLanes = [];
      for (let i = 0; i < 3; i++) {
        const a = a0 + i * (Math.PI * 2 / 3);
        const startPos = clampIn(api.at(c, a + Math.PI, 3.8), 1.2);
        const slashAng = api.ang(startPos, c);
        e._triLanes.push({ pos: startPos, ang: slashAng, len: 7.6, wid: 2.0 });
        const t = api.tele(startPos, 0, 1.0, { rect: [7.6, 2.0], angle: slashAng });
        if (i === 0) e.tele = t;
        trackTele(e, t);
      }
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_shadowCharge', e.pos, { dur: 0.95, R: 3.4 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e.ang;
      if (e.st < 1.0) { e.lean = -0.25 * (e.st / 1.0); return; }
      if (!e.hitDone) {
        e.hitDone = true; e.lean = 0.35; clearAllTele(e);
        api.sfx('swing3'); api.sfx('cast_blink'); api.shake(0.3);
        const once = new Set();
        for (const ln of e._triLanes) {
          api.fx(e, 'b_shadowCloneSlash', ln.pos, { ang: ln.ang, L: ln.len });
          api.hitRect(e, ln.pos, ln.ang, ln.len, ln.wid, 1.22, { once });
        }
      }
      if (e.st > 1.8) { e.lean = 0; api.done(e, api.rand(2.1, 2.8) * enr); }
    },
  };

  fx.b_crossBeam = (at, o) => {
    const base = o.base || 0, L = o.L || 13.5;
    api.skFx('bNova', at, { R: 3.0, th: 'shadow' });
    for (let i = 0; i < 4; i++) {
      const a = base + i * (Math.PI / 2);
      api.emit(at, { shape: 'sword', col: '#ff52b8', edge: '#ffe8fa', path: 'line', n: 16, L, W: 1.7, H: 1.7, rot: a, life: 0.58, stag: 0.14, size: 1.14 });
      api.emit(at, { shape: 'smoke', col: '#7c22a8', edge: '#ff8ad8', path: 'line', n: 10, L, W: 1.5, H: 1.3, rot: a, life: 0.62, stag: 0.14, size: 1.0, op: 0.85 });
    }
  };
  moves.b_crossBlade = {
    warn: 0.95, range: [0, 14.5], w: 3,
    start(e, p) {
      clearAllTele(e);
      e._crBase = api.ang(e.pos, p);
      e._crLen = 13.5;
      e._crStage = 0;
      for (let i = 0; i < 4; i++) {
        const a = e._crBase + i * (Math.PI / 2);
        const t = api.tele(e.pos, 0, 0.95, { rect: [e._crLen, 2.2], angle: a });
        if (i === 0) e.tele = t;
        trackTele(e, t);
      }
      api.anim(e, 'swing', { loop: false });
      api.fx(e, 'b_shadowCharge', e.pos, { dur: 0.9, R: 3.2 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._crBase;
      if (e._crStage === 0 && e.st >= 0.95) {
        e._crStage = 1; clearAllTele(e);
        api.sfx('swing3'); api.shake(0.28);
        api.fx(e, 'b_crossBeam', e.pos, { base: e._crBase, L: e._crLen });
        const once = new Set();
        for (let i = 0; i < 4; i++) api.hitRect(e, e.pos, e._crBase + i * (Math.PI / 2), e._crLen, 2.2, 1.32, { once });
        // 立刻預警第 2 段（旋轉 45° 的 X 十字）
        const b2 = e._crBase + Math.PI / 4;
        for (let i = 0; i < 4; i++) trackTele(e, api.tele(e.pos, 0, 0.9, { rect: [e._crLen, 2.2], angle: b2 + i * (Math.PI / 2) }));
      }
      if (e._crStage === 1 && e.st >= 1.85) {
        e._crStage = 2; clearAllTele(e);
        const b2 = e._crBase + Math.PI / 4;
        api.sfx('swing3'); api.shake(0.3);
        api.fx(e, 'b_crossBeam', e.pos, { base: b2, L: e._crLen });
        const once = new Set();
        for (let i = 0; i < 4; i++) api.hitRect(e, e.pos, b2 + i * (Math.PI / 2), e._crLen, 2.2, 1.32, { once });
      }
      if (e.st > 2.45) { clearAllTele(e); api.done(e, api.rand(2.2, 2.9) * enr); }
    },
  };

  fx.b_swordRainCharge = (at, o) => {
    const dur = o.dur || 1.9;
    api.emit(at, { shape: 'sword', col: '#ff52ba', edge: '#ffe6f8', path: 'orbit', n: 22, R: 3.1, H: 4.5, turn: 2.6, life: dur, size: 1.02 });
    api.emit(at, { shape: 'star', col: '#c668ff', edge: '#2a053d', path: 'converge', n: 28, R: 6.2, R0: 0.6, H: 3.8, life: dur * 0.82, stag: dur * 0.18, size: 0.78 });
  };
  fx.b_swordRowFall = (at, o) => {
    const ang = o.ang || 0, L = o.L || 22.0;
    // 一整列魔劍從天而降＋落地震波
    api.emit(at, { shape: 'sword', col: '#ff4ab2', edge: '#ffe8fa', path: 'line', n: 22, L, W: 2.2, H: 3.6, rot: ang, life: 0.56, stag: 0.14, size: 1.1 });
    const mid = api.at(at, ang, L * 0.5);
    api.emit(mid, { shape: 'sword', col: '#d264ff', edge: '#2a0538', path: 'fall', n: 14, R: 3.4, H: 7.4, life: 0.45, stag: 0.08, size: 1.05 });
  };
  moves.b_thousandSwords = {
    warn: 1.9, range: [0, 18], w: 0,
    start(e, p) {
      clearAllTele(e);
      e._swWaves = [];
      e._swBuilt = 0; e._swHit = 0;
      const mkRows = (center, baseAng, dur) => {
        const rows = [], perp = baseAng + Math.PI / 2;
        for (const off of [-4.8, 0, 4.8]) {
          const mid = api.at(center, perp, off);
          const startPos = api.at(mid, baseAng + Math.PI, 11.0);
          rows.push({ pos: startPos, ang: baseAng, len: 22.0, wid: 2.5 });
          const t = api.tele(startPos, 0, dur, { rect: [22.0, 2.5], angle: baseAng });
          if (off === 0 && e._swBuilt === 0) e.tele = t;
          trackTele(e, t);
        }
        return rows;
      };
      e._mkRows = mkRows;
      e._swAng = api.ang(e.pos, p);
      e._swWaves.push(mkRows(p.clone(), e._swAng, 1.9));
      e._swBuilt = 1;
      api.anim(e, 'cast', { loop: false });
      api.sfx('cast_judge');
      api.fx(e, 'b_swordRainCharge', e.pos, { dur: 1.9 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 1.9) {
        e.lift = 0.85 * Math.sin(Math.min(1, e.st / 1.9) * Math.PI * 0.5);
      } else {
        e.lift = 0.85 * Math.max(0, 1 - (e.st - 1.9) / 1.9);
      }
      // 第 2 列（轉 90°）、第 3 列（轉 45°），各自提前 0.90s 預警
      if (e._swBuilt === 1 && e.st >= 1.72) {
        e._swWaves.push(e._mkRows(p.clone(), e._swAng + Math.PI / 2, 0.90));
        e._swBuilt = 2;
      }
      if (e._swBuilt === 2 && e.st >= 2.42) {
        e._swWaves.push(e._mkRows(p.clone(), e._swAng + Math.PI / 4, 0.90));
        e._swBuilt = 3;
      }
      const fireT = [1.90, 2.62, 3.32];
      while (e._swHit < e._swWaves.length && e.st >= fireT[e._swHit]) {
        const rows = e._swWaves[e._swHit++];
        const once = new Set();
        api.sfx('swing3'); api.sfx('boom'); api.shake(0.32);
        for (const rw of rows) {
          api.fx(e, 'b_swordRowFall', rw.pos, { ang: rw.ang, L: rw.len });
          api.hitRect(e, rw.pos, rw.ang, rw.len, rw.wid, 1.32, { once });
        }
      }
      if (e.st > 3.85) { e.lift = 0; clearAllTele(e); api.done(e, api.rand(2.5, 3.2) * enr); }
    },
  };
  sets.darkLord = ['swing', 'b_shadowTriSlash', 'b_crossBlade'];
  ults.darkLord = { move: 'b_thousandSwords', name: '千劍墜落', at: [0.75, 0.5, 0.25] };

  // =========================================================================
  // 6. 雙子護法・日 twinSun (112) — 環繞火球、日輪扇、大絕「烈日審判」
  // =========================================================================
  fx.b_sunOrbitCharge = (at, o) => {
    const dur = o.dur || 1.0, R = o.R || 4.6;
    api.emit(at, { shape: 'flame', col: '#ff7a18', edge: '#fff2a6', path: 'orbit', n: 26, R, H: 2.0, turn: 2.0, life: dur, size: 0.92 });
    api.emit(at, { shape: 'star', col: '#ffd242', edge: '#5a1604', path: 'orbit', n: 16, R: R * 0.72, H: 2.4, turn: -1.6, life: dur, size: 0.76 });
  };
  fx.b_sunOrbitBlast = (at, o) => {
    const r0 = o.r0 || 2.4, r1 = o.r1 || 6.8;
    api.emit(at, { shape: 'flame', col: '#ff6614', edge: '#fff0a0', path: 'ring', n: 52, R0: r0, R: r1, H: 2.6, life: 0.72, size: 1.05 });
    api.emit(at, { shape: 'star', col: '#ffd84a', edge: '#611804', path: 'ring', n: 32, R0: r0, R: r1, H: 1.8, life: 0.68, size: 0.84 });
    api.skFx('bNova', at, { R: r1 * 0.9, th: 'sun' });
  };
  moves.b_orbitFireballs = {
    warn: 1.0, range: [0, 14], w: 3,
    start(e, p) {
      clearAllTele(e);
      e._sunC = e.pos.clone();
      e.tele = trackTele(e, api.tele(e._sunC, 6.8, 1.0, { rIn: 2.4 }));
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_sunOrbitCharge', e._sunC, { dur: 1.0, R: 4.6 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e.ang;
      if (e.st < 1.0) { e.lift = 0.35 * (e.st / 1.0); return; }
      if (!e.hitDone) {
        e.hitDone = true; e.lift = 0; clearAllTele(e);
        api.sfx('cast_fire'); api.sfx('boom'); api.shake(0.28);
        api.fx(e, 'b_sunOrbitBlast', e._sunC, { r0: 2.4, r1: 6.8 });
        api.hitCircle(e, e._sunC, 6.8, 1.35, { rIn: 2.4 });
        // 往 6 個方向釋放慢速火球（外圍走位可輕鬆穿過）
        for (let i = 0; i < 6; i++) {
          api.shot(e, e.ang + i * (Math.PI / 3) + 0.3, 6.8, 0.7, { th: 'sun', size: 1.15, life: 2.2 });
        }
      }
      if (e.st > 1.8) api.done(e, api.rand(2.5, 3.2) * enr);
    },
  };

  fx.b_solarFan = (at, o) => {
    const base = o.base || 0, L = o.L || 13.5;
    api.skFx('bCast', at, { R: 2.2, rot: base, th: 'sun' });
    for (let i = -2; i <= 2; i++) {
      const a = base + i * 0.42;
      api.emit(at, { shape: 'flame', col: '#ff6e14', edge: '#fff2a8', path: 'line', n: 18, L, W: 1.35, H: 1.7, rot: a, life: 0.58, stag: 0.14, size: 0.96 });
      api.emit(at, { shape: 'star', col: '#ffd94a', edge: '#5a1604', path: 'line', n: 10, L, W: 1.1, H: 1.4, rot: a, life: 0.54, stag: 0.14, size: 0.78 });
    }
  };
  moves.b_solarFan = {
    warn: 0.95, range: [0, 14.5], w: 3,
    start(e, p) {
      clearAllTele(e);
      e._sfAng = api.ang(e.pos, p);
      e._sfLen = 13.5;
      for (let i = -2; i <= 2; i++) {
        const a = e._sfAng + i * 0.42;
        const t = api.tele(e.pos, 0, 0.95, { rect: [e._sfLen, 1.7], angle: a });
        if (i === 0) e.tele = t;
        trackTele(e, t);
      }
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_sunOrbitCharge', e.pos, { dur: 0.9, R: 2.4 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._sfAng;
      if (e.st < 0.95) { e.lift = 0.32 * (e.st / 0.95); return; }
      if (!e.hitDone) {
        e.hitDone = true; e.lift = 0; clearAllTele(e);
        api.sfx('cast_fire'); api.sfx('boom'); api.shake(0.28);
        api.fx(e, 'b_solarFan', e.pos, { base: e._sfAng, L: e._sfLen });
        const once = new Set();
        for (let i = -2; i <= 2; i++) api.hitRect(e, e.pos, e._sfAng + i * 0.42, e._sfLen, 1.7, 1.55, { once });
      }
      if (e.st > 1.8) api.done(e, api.rand(2.5, 3.2) * enr);
    },
  };

  fx.b_sunUltCharge = (at, o) => {
    const dur = o.dur || 1.95;
    api.emit(at, { shape: 'flame', col: '#ff7014', edge: '#fff4b0', path: 'converge', n: 36, R: 6.2, R0: 0.6, H: 4.4, life: dur * 0.82, stag: dur * 0.18, size: 0.96 });
    api.emit(at, { shape: 'star', col: '#ffe052', edge: '#5a1404', path: 'orbit', n: 20, R: 2.8, H: 4.0, turn: 2.6, life: dur, size: 0.9 });
  };
  fx.b_sunPillar = (at, o) => {
    const R = o.R || 3.4;
    api.emit(at, { shape: 'flame', col: '#ff6a12', edge: '#fff2a6', path: 'fall', n: 20, R: R * 0.8, H: 8.2, life: 0.46, stag: 0.08, size: 1.15 });
    api.emit(at, { shape: 'star', col: '#ffdf48', edge: '#5c1504', path: 'ring', n: 16, R0: 0.3, R: R * 1.02, H: 1.9, life: 0.56, size: 0.88 });
    api.skFx('bNova', at, { R: R * 0.9, th: 'sun' });
  };
  moves.b_solarJudgment = {
    warn: 1.95, range: [0, 18], w: 0,
    start(e, p) {
      clearAllTele(e);
      e._sjWaves = [];
      e._sjBuilt = 0; e._sjHit = 0;
      const mkPil = (center, R, dur) => {
        const a0 = api.ang(e.pos, center);
        const pts = [
          clampIn(center.clone(), 2.6),
          clampIn(api.at(center, a0 + 1.5, 5.2), 2.6),
          clampIn(api.at(center, a0 - 1.5, 5.2), 2.6),
        ];
        for (let i = 0; i < pts.length; i++) {
          const t = api.tele(pts[i], R, dur);
          if (i === 0 && e._sjBuilt === 0) e.tele = t;
          trackTele(e, t);
        }
        return { pts, R };
      };
      e._mkPil = mkPil;
      e._sjWaves.push(mkPil(p.clone(), 3.4, 1.95));
      e._sjBuilt = 1;
      api.anim(e, 'cast', { loop: false });
      api.sfx('cast_judge');
      api.fx(e, 'b_sunUltCharge', e.pos, { dur: 1.95 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 1.95) {
        e.lift = 0.9 * Math.sin(Math.min(1, e.st / 1.95) * Math.PI * 0.5);
      } else {
        e.lift = 0.9 * Math.max(0, 1 - (e.st - 1.95) / 1.9);
      }
      if (e._sjBuilt === 1 && e.st >= 1.78) {
        e._sjWaves.push(e._mkPil(p.clone(), 4.2, 0.92));
        e._sjBuilt = 2;
      }
      const fireT = [1.95, 2.70];
      const mults = [1.65, 1.85];
      while (e._sjHit < e._sjWaves.length && e.st >= fireT[e._sjHit]) {
        const idx = e._sjHit++, wv = e._sjWaves[idx];
        const once = new Set();
        api.sfx('bigBoom'); api.shake(0.35);
        for (const pt of wv.pts) {
          api.fx(e, 'b_sunPillar', pt, { R: wv.R });
          api.hitCircle(e, pt, wv.R, mults[idx], { once });
        }
      }
      if (e.st > 3.35) { e.lift = 0; clearAllTele(e); api.done(e, api.rand(2.6, 3.3) * enr); }
    },
  };
  sets.twinSun = ['volley', 'b_orbitFireballs', 'b_solarFan'];
  ults.twinSun = { move: 'b_solarJudgment', name: '烈日審判', at: [0.7, 0.25] };

  // =========================================================================
  // 7. 雙子護法・月 twinMoon (112) — 月刃回旋、星軌、大絕「月蝕」
  // =========================================================================
  fx.b_moonCharge = (at, o) => {
    const dur = o.dur || 0.95;
    api.emit(at, { shape: 'moon', col: '#90beff', edge: '#eef6ff', path: 'orbit', n: 16, R: o.R || 2.4, H: 2.6, turn: 2.0, life: dur, size: 0.85 });
    api.emit(at, { shape: 'star', col: '#ffe888', edge: '#1b2c70', path: 'converge', n: 18, R: 4.0, R0: 0.4, H: 2.2, life: dur * 0.85, stag: dur * 0.15, size: 0.72 });
  };
  fx.b_moonBladeLine = (at, o) => {
    const ang = o.ang || 0, L = o.L || 12.0, back = !!o.back;
    api.emit(at, { shape: 'moon', col: back ? '#b89eff' : '#80b6ff', edge: '#f0f7ff', path: 'line', n: 16, L, W: 1.7, H: 1.6, rot: ang, life: 0.56, stag: 0.18, size: 1.05 });
    api.emit(at, { shape: 'star', col: '#ffe88c', edge: '#1a2868', path: 'line', n: 10, L, W: 1.4, H: 1.4, rot: ang, life: 0.52, stag: 0.18, size: 0.72 });
  };
  moves.b_crescentBoomerang = {
    warn: 0.95, range: [0, 14.5], w: 3,
    start(e, p) {
      clearAllTele(e);
      e._mbAng = api.ang(e.pos, p);
      e._mbFrom = e.pos.clone();
      e._mbLen = 12.0;
      e._mbStage = 0;
      for (const off of [-0.38, 0, 0.38]) {
        const t = api.tele(e._mbFrom, 0, 0.95, { rect: [e._mbLen, 2.1], angle: e._mbAng + off });
        if (off === 0) e.tele = t;
        trackTele(e, t);
      }
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_moonCharge', e.pos, { dur: 0.9, R: 2.4 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._mbAng;
      if (e._mbStage === 0 && e.st >= 0.95) {
        e._mbStage = 1; clearAllTele(e);
        api.sfx('swing3'); api.shake(0.24);
        const once = new Set();
        for (const off of [-0.38, 0, 0.38]) {
          const a = e._mbAng + off;
          api.fx(e, 'b_moonBladeLine', e._mbFrom, { ang: a, L: e._mbLen, back: false });
          api.hitRect(e, e._mbFrom, a, e._mbLen, 2.1, 0.78, { once });
        }
        // 回旋預警：從終點反向飛回雙子月
        for (const off of [-0.38, 0, 0.38]) {
          const a = e._mbAng + off;
          const endPt = api.at(e._mbFrom, a, e._mbLen);
          trackTele(e, api.tele(endPt, 0, 0.85, { rect: [e._mbLen, 2.1], angle: a + Math.PI }));
        }
      }
      if (e._mbStage === 1 && e.st >= 1.80) {
        e._mbStage = 2; clearAllTele(e);
        api.sfx('cast_blink'); api.shake(0.26);
        const once = new Set();
        for (const off of [-0.38, 0, 0.38]) {
          const a = e._mbAng + off;
          const endPt = api.at(e._mbFrom, a, e._mbLen);
          api.fx(e, 'b_moonBladeLine', endPt, { ang: a + Math.PI, L: e._mbLen, back: true });
          api.hitRect(e, endPt, a + Math.PI, e._mbLen, 2.1, 0.86, { once });
        }
      }
      if (e.st > 2.45) { clearAllTele(e); api.done(e, api.rand(2.5, 3.2) * enr); }
    },
  };

  fx.b_starNode = (at, o) => {
    const R = o.R || 2.8;
    api.emit(at, { shape: 'star', col: '#ffe878', edge: '#1a286c', path: 'ring', n: 22, R0: 0.3, R: R * 1.02, H: 2.2, life: 0.62, size: 0.92 });
    api.emit(at, { shape: 'moon', col: '#78b0ff', edge: '#eef6ff', path: 'swirl', n: 16, R0: 0.5, R: R * 0.95, H: 2.6, turn: 1.8, life: 0.68, size: 0.82 });
    api.skFx('bPop', at, { R: R * 0.85, th: 'moon' });
  };
  moves.b_starTrack = {
    warn: 0.95, range: [0, 14.5], w: 3,
    start(e, p) {
      clearAllTele(e);
      const a0 = api.ang(e.pos, p), dir = api.rand(0, 1) < 0.5 ? 1 : -1;
      const p0 = clampIn(p.clone(), 2.4);
      const pts = [p0];
      for (let i = 1; i < 4; i++) {
        pts.push(clampIn(api.at(pts[i - 1], a0 + dir * (0.85 + i * 0.42), 3.3), 2.4));
      }
      e._stPts = pts;
      e._stTele = 1; e._stHit = 0; e._stOnce = new Set();
      e.tele = trackTele(e, api.tele(pts[0], 2.8, 0.95));
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_moonCharge', e.pos, { dur: 0.9, R: 2.4 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e.ang;
      const tTele = [0, 0.28, 0.56, 0.84];
      const tHit = [0.95, 1.23, 1.51, 1.79];
      while (e._stTele < 4 && e.st >= tTele[e._stTele]) {
        const i = e._stTele++;
        trackTele(e, api.tele(e._stPts[i], 2.8, 0.95));
      }
      while (e._stHit < 4 && e.st >= tHit[e._stHit]) {
        const i = e._stHit++;
        api.sfx('cast_nova'); api.shake(0.2);
        api.fx(e, 'b_starNode', e._stPts[i], { R: 2.8 });
        api.hitCircle(e, e._stPts[i], 2.8, 1.55, { once: e._stOnce });
      }
      if (e.st > 2.35) { clearAllTele(e); api.done(e, api.rand(2.5, 3.2) * enr); }
    },
  };

  fx.b_eclipseCharge = (at, o) => {
    const dur = o.dur || 2.0;
    api.emit(at, { shape: 'moon', col: '#84b2ff', edge: '#f0f7ff', path: 'orbit', n: 22, R: 3.4, H: 4.2, turn: 2.6, life: dur, size: 1.05 });
    api.emit(at, { shape: 'star', col: '#b88aff', edge: '#151d52', path: 'converge', n: 34, R: 7.0, R0: 0.6, H: 3.8, life: dur * 0.82, stag: dur * 0.18, size: 0.85 });
  };
  fx.b_eclipseRing = (at, o) => {
    const r0 = o.r0 || 0, r1 = o.r1 || 14.0;
    api.emit(at, { shape: 'moon', col: '#6c9eff', edge: '#eef6ff', path: 'ring', n: 48, R0: Math.max(0.5, r0), R: r1, H: 2.8, life: 0.72, size: 1.05 });
    api.emit(at, { shape: 'star', col: '#ffe87c', edge: '#192666', path: 'ring', n: 36, R0: Math.max(0.5, r0), R: r1, H: 2.2, life: 0.72, size: 0.86 });
    api.skFx('bNova', at, { R: Math.min(8.5, r1 * 0.65), th: 'moon' });
  };
  moves.b_lunarEclipse = {
    warn: 2.0, range: [0, 18], w: 0,
    start(e) {
      clearAllTele(e);
      e._ecC = e.pos.clone();
      e._ecStage = 0;
      e._ecR = api.arena();
      // 階段 1：外圈月蝕（4.0m 內安全，進圈躲）
      e.tele = trackTele(e, api.tele(e._ecC, e._ecR, 2.0, { rIn: 4.0 }));
      api.anim(e, 'cast', { loop: false });
      api.sfx('cast_storm');
      api.fx(e, 'b_eclipseCharge', e._ecC, { dur: 2.0 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 2.0) {
        e.lift = 0.9 * Math.sin(Math.min(1, e.st / 2.0) * Math.PI * 0.5);
        return;
      }
      e.lift = 0.9 * Math.max(0, 1 - (e.st - 2.0) / 2.0);
      if (e._ecStage === 0 && e.st >= 2.0) {
        e._ecStage = 1; clearAllTele(e);
        api.sfx('bigBoom'); api.shake(0.36);
        api.fx(e, 'b_eclipseRing', e._ecC, { r0: 4.0, r1: e._ecR });
        api.hitCircle(e, e._ecC, e._ecR, 1.75, { rIn: 4.0 });
        // 階段 2：內圈月蝕（6.6m 外安全，出圈躲）
        trackTele(e, api.tele(e._ecC, 6.6, 0.85));
      }
      if (e._ecStage === 1 && e.st >= 2.85) {
        e._ecStage = 2; clearAllTele(e);
        api.sfx('bigBoom'); api.shake(0.36);
        api.fx(e, 'b_eclipseRing', e._ecC, { r0: 0.4, r1: 6.6 });
        api.hitCircle(e, e._ecC, 6.6, 1.75);
        // 階段 3：外圈再現（4.0m 內安全，回圈躲）
        trackTele(e, api.tele(e._ecC, e._ecR, 0.85, { rIn: 4.0 }));
      }
      if (e._ecStage === 2 && e.st >= 3.70) {
        e._ecStage = 3; clearAllTele(e);
        api.sfx('bigBoom'); api.shake(0.4);
        api.fx(e, 'b_eclipseRing', e._ecC, { r0: 4.0, r1: e._ecR });
        api.hitCircle(e, e._ecC, e._ecR, 1.85, { rIn: 4.0 });
      }
      if (e.st > 4.25) { e.lift = 0; clearAllTele(e); api.done(e, api.rand(2.6, 3.3) * enr); }
    },
  };
  sets.twinMoon = ['volley', 'b_crescentBoomerang', 'b_starTrack'];
  ults.twinMoon = { move: 'b_lunarEclipse', name: '月蝕', at: [0.45] };

  // =========================================================================
  // 8. 三頭炎龍／星龍 dragon (120 與 ★1/★2/★3) — 火焰龍捲、三頭連噴、大絕「末日火海」
  // =========================================================================
  const dragPal = (fl) => fl === 'blue'
    ? { c1: '#1e8cff', c2: '#72e4ff', c3: '#e8fbff', e1: '#071d52', e2: '#0c3a82', th: 'blue' }
    : fl === 'dark'
    ? { c1: '#a82cff', c2: '#ff5ce2', c3: '#ffe2ff', e1: '#260442', e2: '#4d0a6e', th: 'hell' }
    : { c1: '#ff6414', c2: '#ffd038', c3: '#fff4aa', e1: '#4d0e02', e2: '#7a2204', th: 'fire' };

  fx.b_dragCharge = (at, o, e) => {
    const P = dragPal(o.fl || (e && e.flame) || 'fire'), dur = o.dur || 1.0;
    api.emit(at, { shape: 'flame', col: P.c1, edge: P.c3, path: 'converge', n: 32, R: o.R || 5.2, R0: 0.7, H: 4.0, life: dur * 0.85, stag: dur * 0.15, size: 1.0 });
    api.emit(at, { shape: 'star', col: P.c2, edge: P.e1, path: 'orbit', n: 18, R: 3.2, H: 4.2, turn: 2.2, life: dur, size: 0.88 });
  };
  fx.b_dragTornado = (at, o, e) => {
    const P = dragPal(o.fl || (e && e.flame) || 'fire'), R = o.R || 2.8;
    api.emit(at, { shape: 'flame', col: P.c1, edge: P.c3, path: 'swirl', n: 28, R0: 0.4, R: R * 0.96, H: 5.4, turn: 3.0, life: 1.3, stag: 0.15, size: 1.22 });
    api.emit(at, { shape: 'smoke', col: P.c2, edge: P.e1, path: 'swirl', n: 16, R0: 0.6, R: R * 0.9, H: 3.8, turn: 2.0, life: 1.3, size: 1.28, op: 0.86 });
  };
  moves.b_flameTornado = {
    warn: 1.0, range: [0, 15.5], w: 3,
    start(e, p) {
      clearAllTele(e);
      const a0 = api.ang(e.pos, p);
      const p0 = clampIn(p.clone(), 2.8);
      const p1 = clampIn(api.at(p0, a0 + 1.45, 4.6), 2.8);
      const p2 = clampIn(api.at(p0, a0 - 1.45, 4.6), 2.8);
      e._ftW1 = [p0, p1, p2];
      e._ftAng = a0;
      e._ftW2 = e._ftW1.map((pt, i) => clampIn(api.at(pt, a0 + (i - 1) * 0.55, 4.0), 2.8));
      e._ftStage = 0;
      for (let i = 0; i < 3; i++) {
        const t = api.tele(e._ftW1[i], 2.8, 1.0);
        if (i === 0) e.tele = t;
        trackTele(e, t);
      }
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_dragCharge', e.pos, { dur: 0.95, R: 4.5, fl: e.flame || 'fire' });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._ftAng;
      if (e._ftStage === 0 && e.st >= 1.0) {
        e._ftStage = 1; clearAllTele(e);
        api.sfx('cast_fire'); api.sfx('boom'); api.shake(0.3);
        const once = new Set(), fl = e.flame || 'fire';
        for (const pt of e._ftW1) {
          api.fx(e, 'b_dragTornado', pt, { R: 2.8, fl });
          api.hitCircle(e, pt, 2.8, 1.12, { once, push: 0.9 });
        }
        // 龍捲風往前推進 4 公尺（提前 0.85 秒預警）
        for (const pt of e._ftW2) trackTele(e, api.tele(pt, 2.7, 0.85));
      }
      if (e._ftStage === 1 && e.st >= 1.85) {
        e._ftStage = 2; clearAllTele(e);
        api.sfx('boom'); api.shake(0.28);
        const once = new Set(), fl = e.flame || 'fire';
        for (const pt of e._ftW2) {
          api.fx(e, 'b_dragTornado', pt, { R: 2.7, fl });
          api.hitCircle(e, pt, 2.7, 1.05, { once, push: 1.1 });
        }
      }
      if (e.st > 2.45) { clearAllTele(e); api.done(e, api.rand(2.3, 3.0) * enr); }
    },
  };

  fx.b_dragHeadBeam = (at, o, e) => {
    const P = dragPal(o.fl || (e && e.flame) || 'fire'), ang = o.ang || 0, L = o.L || 14.0, W = o.W || 2.6;
    api.emit(at, { shape: 'flame', col: P.c1, edge: P.c3, path: 'line', n: 32, L, W: W * 0.88, H: 2.4, rot: ang, life: 0.56, stag: 0.16, size: 1.15 });
    api.emit(at, { shape: 'dot', col: P.c2, edge: P.e1, path: 'line', n: 20, L, W: W * 0.72, H: 1.8, rot: ang, life: 0.52, stag: 0.16, size: 0.88 });
    api.skFx('bCast', at, { R: 2.2, rot: ang, th: P.th });
  };
  moves.b_triHeadVolley = {
    warn: 0.9, range: [0, 16], w: 3,
    start(e, p) {
      clearAllTele(e);
      e._thAng = api.ang(e.pos, p);
      e._thTele = 1; e._thHit = 0;
      e._thLanes = [{ ang: e._thAng, len: 14.0, wid: 2.8 }];
      e.tele = trackTele(e, api.tele(e.pos, 0, 0.9, { rect: [14.0, 2.8], angle: e._thAng }));
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'b_dragCharge', e.pos, { dur: 0.85, R: 4.0, fl: e.flame || 'fire' });
    },
    update(e, dt, p, dist, big, enr) {
      const teleT = [0, 0.78, 1.48];
      const hitT = [0.90, 1.62, 2.32];
      const mults = [0.42, 0.44, 0.54];
      if (e._thTele < 3 && e.st >= teleT[e._thTele]) {
        const i = e._thTele++;
        const a = api.ang(e.pos, p), wid = i === 2 ? 3.5 : 2.8, len = i === 2 ? 14.5 : 14.0;
        e._thLanes.push({ ang: a, len, wid });
        trackTele(e, api.tele(e.pos, 0, 0.84, { rect: [len, wid], angle: a }));
      }
      if (e._thHit < e._thLanes.length && e.st >= hitT[e._thHit]) {
        const i = e._thHit++, ln = e._thLanes[i], fl = e.flame || 'fire', P = dragPal(fl);
        e.root.rotation.y = ln.ang;
        api.sfx('cast_fire'); api.shake(i === 2 ? 0.3 : 0.2);
        api.fx(e, 'b_dragHeadBeam', e.pos, { ang: ln.ang, L: ln.len, W: ln.wid, fl });
        api.hitRect(e, e.pos, ln.ang, ln.len, ln.wid, mults[i]);
        // 順著噴吐方向加發 3 顆火球（中頭發 5 顆小扇）
        const cnt = i === 2 ? 5 : 3;
        for (let k = 0; k < cnt; k++) {
          const off = (k - (cnt - 1) / 2) * 0.24;
          api.shot(e, ln.ang + off, 8.2, 0.42, { th: P.th, size: 1.15, life: 2.0 });
        }
      }
      if (e.st > 2.8) { clearAllTele(e); api.done(e, api.rand(2.3, 3.0) * enr); }
    },
  };

  fx.b_dragCrater = (at, o, e) => {
    const P = dragPal(o.fl || (e && e.flame) || 'fire'), R = o.R || 4.0;
    api.emit(at, { shape: 'flame', col: P.c1, edge: P.c3, path: 'fountain', n: 18, R: R * 0.9, H: 4.8, life: 0.72, size: 1.15 });
    api.emit(at, { shape: 'rock', col: P.c2, edge: P.e1, path: 'ring', n: 10, R0: 0.4, R: R * 1.0, H: 2.2, life: 0.65, size: 0.9 });
    api.skFx('bNova', at, { R: R * 0.85, th: P.th });
  };
  fx.b_dragRiver = (at, o, e) => {
    const P = dragPal(o.fl || (e && e.flame) || 'fire'), ang = o.ang || 0, L = o.L || 24.0;
    api.emit(at, { shape: 'flame', col: P.c1, edge: P.c3, path: 'line', n: 22, L, W: 2.8, H: 2.6, rot: ang, life: 0.62, stag: 0.16, size: 1.2 });
  };
  fx.b_dragSeaRing = (at, o, e) => {
    const P = dragPal(o.fl || (e && e.flame) || 'fire'), R = o.R || 14.5;
    api.emit(at, { shape: 'flame', col: P.c1, edge: P.c3, path: 'ring', n: 44, R0: 8.2, R, H: 3.6, life: 0.78, size: 1.2 });
    api.emit(at, { shape: 'star', col: P.c2, edge: P.e1, path: 'ring', n: 24, R0: 8.2, R, H: 2.4, life: 0.72, size: 0.95 });
  };
  moves.b_apocalypseSea = {
    warn: 2.0, range: [0, 18], w: 0,
    start(e, p) {
      clearAllTele(e);
      const fl = e.flame || 'fire';
      const p0 = clampIn(p.clone(), 3.2), a0 = api.ang(e.pos, p0);
      e._apC = p0; e._apAng = a0; e._apStage = 0; e._apR = api.arena();
      // 波 1：5 座末日火山口（玩家腳下 + 四方，中間留空道）
      e._apW1 = [p0];
      for (let i = 0; i < 4; i++) {
        e._apW1.push(clampIn(api.at(p0, a0 + i * (Math.PI / 2) + Math.PI / 4, 7.2), 3.0));
      }
      for (let i = 0; i < e._apW1.length; i++) {
        const t = api.tele(e._apW1[i], 4.0, 2.0);
        if (i === 0) e.tele = t;
        trackTele(e, t);
      }
      api.anim(e, 'cast', { loop: false });
      api.sfx('cast_roar');
      api.fx(e, 'b_dragCharge', e.pos, { dur: 2.0, R: 6.5, fl });
    },
    update(e, dt, p, dist, big, enr) {
      const fl = e.flame || 'fire';
      if (e.st < 2.0) {
        e.lift = 1.15 * Math.sin(Math.min(1, e.st / 2.0) * Math.PI * 0.5);
        return;
      }
      e.lift = 1.15 * Math.max(0, 1 - (e.st - 2.0) / 2.0);
      // 提前預警波 2（十字火河）
      if (e._apStage === 0 && e.st >= 2.0) {
        e._apStage = 1; clearAllTele(e);
        api.sfx('bigBoom'); api.shake(0.4);
        const once = new Set();
        for (const pt of e._apW1) {
          api.fx(e, 'b_dragCrater', pt, { R: 4.0, fl });
          api.hitCircle(e, pt, 4.0, 1.02, { once });
          if (fl === 'fire') api.hazard(e, pt.x, pt.z, 2.5, 2.0, 'fire');
        }
        // 波 2：通過當前玩家的十字火河（0.82s 預警）
        e._apW2C = clampIn(p.clone(), 2.0);
        e._apW2Lanes = [];
        for (const a of [e._apAng, e._apAng + Math.PI / 2]) {
          const sp = api.at(e._apW2C, a + Math.PI, 12.0);
          e._apW2Lanes.push({ pos: sp, ang: a, len: 24.0, wid: 3.2 });
          trackTele(e, api.tele(sp, 0, 0.82, { rect: [24.0, 3.2], angle: a }));
        }
      }
      if (e._apStage === 1 && e.st >= 2.82) {
        e._apStage = 2; clearAllTele(e);
        api.sfx('cast_fire'); api.sfx('bigBoom'); api.shake(0.38);
        const once = new Set();
        for (const ln of e._apW2Lanes) {
          api.fx(e, 'b_dragRiver', ln.pos, { ang: ln.ang, L: ln.len, fl });
          api.hitRect(e, ln.pos, ln.ang, ln.len, ln.wid, 1.05, { once });
        }
        // 波 3：外圍火海環（8.4m 外）＋中心火山口（4.0m 內），中環 4.0~8.4m 安全！
        e._apW3C = clampIn(p.clone(), 2.6);
        trackTele(e, api.tele(e._apW3C, 4.0, 0.82));
        trackTele(e, api.tele(e.pos, e._apR, 0.82, { rIn: 8.4 }));
      }
      if (e._apStage === 2 && e.st >= 3.64) {
        e._apStage = 3; clearAllTele(e);
        api.sfx('bigBoom'); api.shake(0.45);
        const once = new Set();
        api.fx(e, 'b_dragCrater', e._apW3C, { R: 4.0, fl });
        api.fx(e, 'b_dragSeaRing', e.pos, { R: e._apR, fl });
        api.hitCircle(e, e._apW3C, 4.0, 1.12, { once });
        api.hitCircle(e, e.pos, e._apR, 1.12, { rIn: 8.4, once });
      }
      if (e.st > 4.2) { e.lift = 0; clearAllTele(e); api.done(e, api.rand(2.6, 3.3) * enr); }
    },
  };
  sets.dragon = ['breath', 'sweep', 'b_flameTornado', 'b_triHeadVolley'];
  ults.dragon = { move: 'b_apocalypseSea', name: '末日火海', at: [0.75, 0.5, 0.25] };

  return { moves, fx, sets, ults };
}
