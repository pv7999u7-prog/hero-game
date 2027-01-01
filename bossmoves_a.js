// Boss 專屬招式 A：迷途骷髏將軍、史萊姆國王、草冠王、毒刺蜂隊長、糖晶猩猩、蜂后女皇、骷髏法師、岩甲蠍王
export default function installA(api) {
  const moves = {}, fx = {}, sets = {}, ults = {}, styles = {};
  const V3 = (x, y, z) => new api.THREE.Vector3(x, y, z);
  const clampIn = (p, pad = 1.4) => {
    const M = Math.max(4, api.arena() - pad), L = Math.hypot(p.x, p.z);
    if (L > M) { p.x *= M / L; p.z *= M / L; }
    return p;
  };
  const clearList = (e) => {
    api.clearTele(e);
    if (e._teles) { for (const t of e._teles) if (t) t.dead = true; e._teles = null; }
  };
  const addTele = (e, pos, R, dur, o) => {
    const t = api.tele(pos, R, dur, o);
    if (!e._teles) e._teles = [];
    e._teles.push(t);
    return t;
  };
  const addSafe = (e, pos, R, dur) => {
    const t = api.safe(pos, R, dur);
    if (!e._teles) e._teles = [];
    e._teles.push(t);
    return t;
  };
  // 暈眩或被打斷回到追擊時復原：不卡隱身、不卡半空／地下、不留殘餘預警圈
  const recoverBoss = (e, keepY = false) => {
    if (e.hidden) api.hide(e, false);
    if (!keepY && e.root.position.y !== 0) e.root.position.y = 0;
    if (e._teles) clearList(e);
    if (e.lean) e.lean = 0;
  };

  // ==================== 1. general 迷途骷髏將軍（軍團指揮官） ====================
  fx.a_genBanner = (at, o) => {
    api.emit(at, { shape: 'flame', col: '#9e7aff', edge: '#241047', path: 'swirl', n: 30, R0: 0.7, R: 3.4, H: 4.4, life: o.life || 0.95, turn: 1.5, size: 0.95 });
    api.emit(at, { shape: 'bone', col: '#fff7e3', edge: '#331e4d', path: 'orbit', n: 18, R: 2.4, H: 2.8, life: o.life || 0.95, turn: 1.2, size: 0.85 });
  };
  fx.a_genFormation = (at, o) => {
    const ang = o.ang || 0;
    api.emit(at, { shape: 'smoke', col: '#8464d9', edge: '#231340', path: 'ring', n: 28, R0: 0.5, R: 3.8, H: 1.4, life: 0.85, size: 1.2, op: 0.82 });
    api.emit(at, { shape: 'bone', col: '#fff8e6', edge: '#321c4a', path: 'fountain', n: 24, R: 3.2, H: 3.2, life: 0.8, size: 0.88 });
    api.skFx('bWave', at, { R: 4.0, rot: ang, th: 'soul' });
  };
  fx.a_genHornWarn = (at, o) => {
    const ang = o.ang || 0, L = o.L || 15;
    api.emit(at, { shape: 'flame', col: '#b894ff', edge: '#26114d', path: 'line', n: 18, L, W: 1.7, H: 1.0, rot: ang, life: 0.82, stag: 0.16, size: 0.92, op: 0.85 });
  };
  fx.a_genChargeLane = (at, o) => {
    const L = o.L || 15, ang = o.ang || 0;
    api.emit(at, { shape: 'sword', col: '#e8fbff', edge: '#261152', path: 'line', n: 24, L, W: 1.9, H: 1.5, rot: ang, life: 0.52, stag: 0.2, size: 1.22, spin: 0.1 });
    api.emit(at, { shape: 'bone', col: '#fff7e0', edge: '#321d52', path: 'line', n: 20, L, W: 2.0, H: 1.2, rot: ang, life: 0.56, stag: 0.2, size: 1.05 });
    api.emit(at, { shape: 'smoke', col: '#9574e8', edge: '#261447', path: 'line', n: 16, L, W: 2.1, H: 0.8, rot: ang, life: 0.6, stag: 0.2, size: 1.15, op: 0.8 });
  };
  fx.a_genCleaveWarn = (at, o) => {
    const ang = o.ang || 0;
    api.emit(at, { shape: 'flame', col: '#a884ff', edge: '#24104a', path: 'converge', n: 24, R: 4.5, R0: 0.5, H: 2.4, life: 0.92, size: 0.95 });
    for (const off of [-0.75, 0, 0.75]) {
      api.emit(at, { shape: 'sword', col: '#e8faff', edge: '#2b1357', path: 'line', n: 12, L: 6.6, W: 1.6, H: 1.2, rot: ang + off, life: 0.88, stag: 0.12, size: 1.02, spin: 0.08, op: 0.86 });
    }
  };
  fx.a_genCleaveHit = (at, o) => {
    const ang = o.ang || 0, R = o.R || 6.8;
    for (const off of [-0.75, 0, 0.75]) {
      api.emit(at, { shape: 'sword', col: '#ecfbff', edge: '#281154', path: 'line', n: 18, L: R, W: 2.3, H: 1.6, rot: ang + off, life: 0.54, stag: 0.12, size: 1.28, spin: 0.1 });
      api.emit(at, { shape: 'flame', col: '#9d7bff', edge: '#241047', path: 'line', n: 16, L: R, W: 2.3, H: 1.1, rot: ang + off, life: 0.58, stag: 0.12, size: 0.98 });
    }
    api.skFx('bSwing', at, { R, rot: ang, arc: 2.25, th: 'soul' });
  };
  fx.a_genUltGather = (at) => {
    api.emit(at, { shape: 'flame', col: '#a484ff', edge: '#26124d', path: 'converge', n: 36, R: 7.0, R0: 0.6, H: 3.6, life: 1.45, size: 1.0 });
    api.skFx('bGather', at, { R: 3.6, x: 1.8, dur: 1.5, th: 'soul' });
  };
  fx.a_ghostLane = (at, o) => {
    const L = o.L || 40, ang = o.ang || 0;
    api.emit(at, { shape: 'bone', col: '#fff7e0', edge: '#321d52', path: 'line', n: 30, L, W: 4.0, H: 1.9, rot: ang, life: 0.58, stag: 0.28, size: 1.32 });
    api.emit(at, { shape: o.w2 ? 'smoke' : 'sword', col: o.w2 ? '#9a78f0' : '#dcf5ff', edge: '#26144a', path: 'line', n: 26, L, W: 4.0, H: 1.5, rot: ang, life: 0.6, stag: 0.28, size: o.w2 ? 1.45 : 1.34, spin: o.w2 ? 0.5 : 0.08, op: o.w2 ? 0.88 : 1 });
  };

  styles.general = {
    spd: 0.82, cd: 1.28, keep: [8.5, 12.5], noAdds: true,
    chase(e) {
      recoverBoss(e);
      return false;
    },
  };

  moves.a_musterSquad = {
    warn: 1.0, range: [0, 22], w: 4,
    can: (e) => e.age - (e._lastMuster ?? -99) > 12,
    start(e, p) {
      clearList(e);
      e._lastMuster = e.age;
      e._msAng = api.ang(e.pos, p);
      e._msFront = clampIn(api.at(e.pos, e._msAng, 3.2), 2.2);
      e.root.rotation.y = e._msAng;
      e.tele = api.tele(e._msFront, 3.8, 1.0);
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'a_genBanner', e.pos, { life: 0.95 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._msAng;
      if (e.st < 1.0) { e.sq = 0.22 * (e.st / 1.0); return; }
      if (!e.hitDone) {
        e.hitDone = true; clearList(e); api.sfx('wave'); api.shake(0.2);
        api.fx(e, 'a_genFormation', e._msFront, { ang: e._msAng });
        const a = e._msAng;
        api.adds(e, { n: 5, type: 'minion', hp: 0.16, atk: 0.36, cap: 5, R: 3.0, at: e._msFront, angs: [a - 1.1, a - 0.55, a, a + 0.55, a + 1.1] });
        api.hitCircle(e, e._msFront, 3.6, 0.68, { push: 1.2 });
        // 側翼兩道緩慢骨靈彈掩護小兵推進
        for (const off of [-0.28, 0.28]) api.shot(e, a + off, 7.0, 0.5, { th: 'soul', size: 1.15, life: 2.6 });
      }
      if (e.st >= 1.65) { clearList(e); api.done(e, api.rand(2.0, 2.7) * enr); }
    },
  };

  moves.a_chargeOrder = {
    warn: 1.05, range: [0, 22], w: 4,
    start(e, p) {
      clearList(e);
      const a = api.ang(e.pos, p), perp = a + Math.PI / 2;
      e._coAng = a;
      e._coLen = 16;
      e._coPts = [-3.6, 0, 3.6].map(off => V3(e.pos.x + Math.sin(perp) * off, 0, e.pos.z + Math.cos(perp) * off));
      e.root.rotation.y = a;
      for (const pt of e._coPts) {
        addTele(e, pt, 0, 1.05, { rect: [e._coLen, 2.1], angle: a });
        api.fx(e, 'a_genHornWarn', pt, { ang: a, L: e._coLen });
      }
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'a_genBanner', e.pos, { life: 0.9 });
      api.sfx('bossIntro');
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._coAng;
      if (e.st < 1.05) { e.lean = -0.22 * (e.st / 1.05); return; }
      if (!e.hitDone) {
        e.hitDone = true; e.lean = 0.25; clearList(e); api.sfx('swing3'); api.shake(0.28);
        const once = new Set();
        for (const pt of e._coPts) {
          api.fx(e, 'a_genChargeLane', pt, { L: e._coLen, ang: e._coAng });
          api.hitRect(e, pt, e._coAng, e._coLen, 2.0, 0.85, { once, push: 1.2 });
        }
        // 號令同時在最前排補上 2 名衝鋒骷髏兵（不超過上限 5）
        const vanguard = clampIn(api.at(e.pos, e._coAng, 3.8), 2.0);
        api.adds(e, { n: 2, type: 'minion', hp: 0.16, atk: 0.36, cap: 5, R: 2.0, at: vanguard, angs: [e._coAng - 0.5, e._coAng + 0.5] });
      }
      if (e.st >= 1.78) { e.lean = 0; clearList(e); api.done(e, api.rand(2.0, 2.7) * enr); }
    },
  };

  moves.a_heavyCleave = {
    warn: 1.05, range: [0, 12], w: 3,
    start(e, p) {
      clearList(e);
      e._hcAng = api.ang(e.pos, p);
      e._hcOrig = e.pos.clone();
      e.root.rotation.y = e._hcAng;
      e.tele = api.tele(e._hcOrig, 6.8, 1.05, { arc: 2.25, angle: e._hcAng });
      api.anim(e, 'swing', { loop: false, speed: 0.65 });
      api.fx(e, 'a_genCleaveWarn', e._hcOrig, { ang: e._hcAng });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._hcAng;
      if (e.st < 1.05) { e.lean = -0.32 * (e.st / 1.05); e.sq = 0.22 * (e.st / 1.05); return; }
      if (!e.hitDone) {
        e.hitDone = true; e.lean = 0.4; e.sq = 0; clearList(e); api.sfx('bigBoom'); api.shake(0.32);
        api.fx(e, 'a_genCleaveHit', e._hcOrig, { ang: e._hcAng, R: 6.8 });
        api.hitArc(e, e._hcOrig, 6.7, e._hcAng, 2.25, 1.15, { push: 2.0 });
      }
      if (e.st >= 1.8) { e.lean = 0; clearList(e); api.done(e, api.rand(2.2, 2.9) * enr); }
    },
  };

  // 大絕「亡魂軍團」：先 5 條全場橫向戰線、再 5 條全場縱向戰線交錯穿縫（雙波覆蓋 >80% 全場）
  moves.a_ghostLegion = {
    warn: 1.9, range: [0, 24], w: 1,
    start(e, p) {
      clearList(e);
      const R = api.arena();
      e._legLen = R * 2 + 2;
      e._legWid = 4.6;
      const makeCoords = (anchor) => {
        const res = [];
        for (let k = -4; k <= 4; k++) {
          const v = anchor + k * 7.6;
          if (Math.abs(v) <= R - 0.8) res.push(v);
        }
        return res;
      };
      e._makeCoords = makeCoords;
      e._w1Pts = makeCoords(p.z).map(z => V3(-R - 1, 0, z));
      e._w2Pts = [];
      for (const pt of e._w1Pts) addTele(e, pt, 0, 1.9, { rect: [e._legLen, e._legWid], angle: Math.PI / 2 });
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'a_genUltGather', e.pos, {});
      const a = api.ang(e.pos, p);
      api.adds(e, { n: 2, type: 'minion', hp: 0.22, atk: 0.38, cap: 6, R: 3.0, angs: [a - 0.6, a + 0.6] });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.sub === 0) {
        e.sq = 0.24 * Math.sin(e.st * 8);
        if (e.st >= 1.9) {
          e.sub = 1; clearList(e); api.sfx('bigBoom'); api.shake(0.36);
          const once = new Set();
          for (const pt of e._w1Pts) {
            api.fx(e, 'a_ghostLane', pt, { L: e._legLen, ang: Math.PI / 2, w2: false });
            api.hitRect(e, pt, Math.PI / 2, e._legLen, e._legWid - 0.2, 2.35, { once });
          }
          const R = api.arena();
          e._w2Pts = e._makeCoords(p.x).map(x => V3(x, 0, -R - 1));
          for (const pt of e._w2Pts) addTele(e, pt, 0, 1.0, { rect: [e._legLen, e._legWid], angle: 0 });
        }
      } else if (e.sub === 1) {
        if (e.st >= 2.9) {
          e.sub = 2; clearList(e); api.sfx('bigBoom'); api.shake(0.36);
          const once = new Set();
          for (const pt of e._w2Pts) {
            api.fx(e, 'a_ghostLane', pt, { L: e._legLen, ang: 0, w2: true });
            api.hitRect(e, pt, 0, e._legLen, e._legWid - 0.2, 2.35, { once });
          }
        }
      } else if (e.st >= 3.7) {
        e.sq = 0; clearList(e); api.done(e, api.rand(2.0, 2.7) * enr);
      }
    },
  };

  sets.general = ['a_musterSquad', 'a_chargeOrder', 'a_heavyCleave'];
  ults.general = { move: 'a_ghostLegion', name: '亡魂軍團', at: [0.75, 0.5, 0.25] };

  // ==================== 2. slimeKing 史萊姆國王（跳跳王：絕不走路，血越少跳越快） ====================
  fx.a_slimeTarget = (at, o) => {
    const R = o.R || 2.8, life = o.life || 0.75;
    api.emit(at, { shape: 'dot', col: '#8ef2ff', edge: '#0b4b73', path: 'ring', n: 22, R0: R * 0.82, R: R * 0.96, H: 0.45, life, size: 0.85, op: 0.9 });
    api.emit(at, { shape: 'drop', col: '#3ed9ff', edge: '#083a5c', path: 'converge', n: 16, R, R0: 0.3, H: 1.5, life, size: 0.78 });
  };
  fx.a_slimeHopLand = (at, o) => {
    const R = o.R || 2.3;
    api.emit(at, { shape: 'drop', col: '#42dcff', edge: '#0c4c73', path: 'burst', n: 22, R, H: 2.0, g: 2.6, life: 0.58, size: 0.84 });
    api.emit(at, { shape: 'dot', col: '#c4f8ff', edge: '#157aa8', path: 'ring', n: 16, R0: 0.4, R, H: 0.9, life: 0.55, size: 0.7 });
  };
  fx.a_slimeSplash = (at, o) => {
    const R = o.R || 2.8, n = o.n || 32;
    api.emit(at, { shape: 'drop', col: '#42dcff', edge: '#0c4c73', path: 'burst', n, R, H: 2.5 + R * 0.35, g: 2.6, life: 0.8, size: 0.98 });
    api.emit(at, { shape: 'dot', col: '#c4f8ff', edge: '#157aa8', path: 'ring', n: Math.round(n * 0.72), R0: R * 0.25, R, H: 1.65, life: 0.82, size: 0.82 });
    api.emit(at, { shape: 'smoke', col: '#84e4ff', edge: '#14608a', path: 'ring', n: Math.round(n * 0.5), R0: R * 0.2, R, H: 0.85, life: 0.9, size: 1.18, op: 0.78 });
  };
  fx.a_slimeSpout = (at) => {
    api.emit(at, { shape: 'drop', col: '#4ee0ff', edge: '#0a4870', path: 'fountain', n: 38, R: 3.6, H: 4.8, life: 0.85, stag: 0.14, size: 0.9 });
    api.emit(at, { shape: 'dot', col: '#d4fcff', edge: '#1b82b0', path: 'fountain', n: 24, R: 4.0, H: 4.2, life: 0.88, stag: 0.12, size: 0.72 });
  };
  fx.a_slimeShadow = (at, o) => {
    const R = o.R || 3.8;
    api.emit(at, { shape: 'smoke', col: '#0f4769', edge: '#061d2e', path: 'ring', n: 20, R0: 0.4, R, H: 0.3, life: o.life || 0.5, size: 1.5, op: 0.86 });
    api.emit(at, { shape: 'drop', col: '#6ce8ff', edge: '#0c4d73', path: 'ring', n: 18, R0: R * 0.75, R, H: 0.6, life: o.life || 0.5, size: 0.85 });
  };
  fx.a_slimeTsunami = (at, o) => {
    const r0 = o.r0 || 0.5, r1 = o.r1 || 6.5;
    api.emit(at, { shape: 'drop', col: '#3ad4ff', edge: '#09436b', path: 'ring', n: 64, R0: Math.max(0.4, r0), R: Math.min(22, r1), H: 3.8, life: 0.9, stag: 0.1, size: 1.18 });
    api.emit(at, { shape: 'dot', col: '#d6fcff', edge: '#1273a3', path: 'ring', n: 48, R0: Math.max(0.6, r0), R: Math.min(22, r1), H: 2.3, life: 0.86, size: 0.95 });
    api.emit(at, { shape: 'smoke', col: '#7ae3ff', edge: '#105c87', path: 'ring', n: 34, R0: Math.max(0.5, r0), R: Math.min(22, r1), H: 1.3, life: 0.96, size: 1.45, op: 0.84 });
    api.skFx('bWave', at, { R: Math.min(18, r1), th: 'slime' });
  };

  styles.slimeKing = {
    spd: 1.0, cd: 1.38, noAdds: true,
    chase(e, dt, p, dist) {
      recoverBoss(e, true);
      const hpRatio = e.hp / Math.max(1, e.maxHp);
      const airT = 0.34 + 0.16 * hpRatio;
      // 2026-12-31 使用者：跳的次數少約 3 成、間隔忽長忽短，但每一跳落地都會震傷人
      const nextWait = () => (0.72 + 0.6 * hpRatio) * api.rand(0.5, 1.5);
      if (!e._hop) e._hop = { phase: 'wait', t: 0, dur: airT, wait: nextWait() };
      const h = e._hop, waitT = h.wait;
      h.t += dt;
      if (h.phase === 'wait') {
        e.styMove = false;
        e.root.position.y = 0;
        e.sq = 0.48 * Math.min(1, h.t / Math.max(0.14, waitT));
        if (h.t >= waitT) {
          h.phase = 'air'; h.t = 0; h.dur = airT;
          h.from = e.pos.clone();
          const a = api.ang(e.pos, p);
          const step = Math.min(Math.max(2.2, dist - 0.8), 4.8 + (1 - hpRatio) * 2.4);
          h.to = clampIn(api.at(e.pos, a, step), 1.6);
          e.root.rotation.y = a;
          api.sfx('cast_blink');
        }
      } else {
        e.styMove = true;
        const k = api.clamp(h.t / h.dur, 0, 1);
        e.pos.lerpVectors(h.from, h.to, k);
        e.root.position.y = Math.sin(k * Math.PI) * (2.7 + (1 - hpRatio) * 0.7);
        e.sq = -0.25 * Math.sin(k * Math.PI);
        if (k >= 1) {
          e.pos.copy(h.to); e.root.position.y = 0; e.sq = 0.5;
          h.phase = 'wait'; h.t = 0; h.wait = nextWait();
          api.fx(e, 'a_slimeHopLand', e.pos, { R: 2.3 });
          api.hitCircle(e, e.pos, 2.1, 0.26, { push: 0.9 });
          api.sfx('boom');
        }
      }
      return true;
    },
  };

  moves.a_slimeBounce3 = {
    warn: 0.85, range: [0, 18], w: 4,
    start(e, p) {
      clearList(e);
      e._hop = null;
      const hpRatio = e.hp / Math.max(1, e.maxHp);
      const pace = 0.72 + 0.28 * hpRatio;
      e._hopR = [2.6, 3.1, 3.7];
      { let t = 0; e._hopT = [0.85, 0.8, 0.87].map((g, i) => (t += g * pace * (i ? 1.43 * api.rand(0.62, 1.38) : api.rand(1.0, 1.6)))); }   // 三連跳的節奏每次都不同
      e._hopStart = 0;
      e._from = e.pos.clone();
      e._to = clampIn(p.clone(), 1.5);
      e.tele = api.tele(e._to, e._hopR[0], e._hopT[0]);
      e.root.rotation.y = api.ang(e.pos, e._to);
      api.fx(e, 'a_slimeTarget', e._to, { R: e._hopR[0], life: e._hopT[0] * 0.9 });
    },
    update(e, dt, p, dist, big, enr) {
      const idx = e.sub;
      if (idx < 3) {
        const t0 = e._hopStart, tEnd = e._hopT[idx], dur = tEnd - t0, wind = Math.max(0.2, dur - 0.6);   // 蹲得久一點才跳，看牠起跳再閃
        if (idx === 0 && e.warnMove) e.warnDur = tEnd;
       
        const u = e.st - t0;
        if (u < wind) {
          e.sq = 0.56 * (u / wind);
          e.root.position.y = 0;
        } else {
          const k = api.clamp((u - wind) / Math.max(0.1, dur - wind), 0, 1);
          e.pos.lerpVectors(e._from, e._to, k);
          e.root.position.y = Math.sin(k * Math.PI) * (3.1 + idx * 0.7);
          e.sq = -0.25 * Math.sin(k * Math.PI);
          if (e.st >= tEnd) {
            e.pos.copy(e._to); e.root.position.y = 0; e.sq = 0.48;
            clearList(e); api.sfx(idx === 2 ? 'bigBoom' : 'boom'); api.shake(0.22 + idx * 0.08);
            const R = e._hopR[idx];
            api.fx(e, 'a_slimeSplash', e._to, { R, n: 32 + idx * 10 });
            api.hitCircle(e, e._to, R - 0.1, [0.48, 0.58, 0.76][idx], { push: idx === 2 ? 1.8 : 1.0 });
            if (idx === 2) {
              // 最後一跳落地分裂出 2 隻脆弱小史萊姆
              api.adds(e, { n: 2, type: 'slime', hp: 0.16, atk: 0.34, cap: 4, R: 2.6, at: e._to });
            }
            e.sub = idx + 1;
            if (e.sub < 3) {
              e._hopStart = e.st;
              e._from = e.pos.clone();
              e._to = clampIn(p.clone(), 1.5);
              const nextDur = e._hopT[e.sub] - e.st;
              e.tele = api.tele(e._to, e._hopR[e.sub], nextDur);
              e.root.rotation.y = api.ang(e.pos, e._to);
              api.fx(e, 'a_slimeTarget', e._to, { R: e._hopR[e.sub], life: nextDur * 0.9 });
            }
          }
        }
      } else {
        e.sq = 0.4 * Math.max(0, 1 - (e.st - e._hopT[2]) / 0.5);
        if (e.st >= e._hopT[2] + 0.5) { e.root.position.y = 0; e.sq = 0; api.done(e, api.rand(1.6, 2.2) * enr); }
      }
    },
  };

  moves.a_splitSlam = {
    warn: 1.0, range: [0, 15], w: 3,
    start(e, p) {
      clearList(e);
      e._hop = null;
      e._ssFrom = e.pos.clone();
      e._ssTo = clampIn(p.clone(), 1.8);
      e.tele = api.tele(e._ssTo, 4.3, 1.0);
      e.root.rotation.y = api.ang(e.pos, e._ssTo);
      api.fx(e, 'a_slimeShadow', e._ssTo, { R: 4.3, life: 0.95 });
      api.sfx('cast_blink');
    },
    update(e, dt, p, dist, big, enr) {
      if (e.sub === 0) {
        if (e.st < 0.24) {
          e.sq = 0.62 * (e.st / 0.24);
          e.root.position.y = 0;
        } else {
          const k = api.clamp((e.st - 0.24) / 0.76, 0, 1);
          e.pos.lerpVectors(e._ssFrom, e._ssTo, k);
          e.root.position.y = Math.sin(k * Math.PI) * 5.0;
          e.sq = -0.28 * Math.sin(k * Math.PI);
        }
        if (e.st >= 1.0) {
          e.sub = 1; e.pos.copy(e._ssTo); e.root.position.y = 0; e.sq = 0.6;
          clearList(e); api.sfx('bigBoom'); api.shake(0.36);
          api.fx(e, 'a_slimeSplash', e._ssTo, { R: 4.3, n: 48 });
          api.hitCircle(e, e._ssTo, 4.2, 1.1, { push: 2.2 });
          api.adds(e, { n: 2, type: 'slime', hp: 0.16, atk: 0.34, cap: 4, R: 3.0, at: e._ssTo });
          for (let i = 0; i < 5; i++) api.shot(e, i * api.TAU / 5 + 0.3, 6.6, 0.38, { x: e._ssTo.x, z: e._ssTo.z, th: 'slime', size: 1.15, life: 2.2 });
        }
      } else {
        e.sq = 0.5 * Math.max(0, 1 - (e.st - 1.0) / 0.6);
        if (e.st >= 1.65) { e.root.position.y = 0; e.sq = 0; api.done(e, api.rand(1.8, 2.4) * enr); }
      }
    },
  };

  moves.a_jellyRain = {
    warn: 0.95, range: [0, 18], w: 2,
    start(e, p) {
      clearList(e);
      e._hop = null;
      const a0 = api.ang(e.pos, p), p0 = clampIn(p.clone(), 1.6);
      e._jrFrom = e.pos.clone();
      e._jrTo = clampIn(api.at(e.pos, a0 + Math.PI * 0.65, 4.5), 1.8);
      e._jPts = [
        p0,
        clampIn(api.at(p0, a0, 4.6), 1.6),
        clampIn(api.at(p0, a0 + 2.1, 4.4), 1.6),
        clampIn(api.at(p0, a0 - 2.1, 4.4), 1.6),
      ];
      for (const pt of e._jPts) {
        addTele(e, pt, 2.5, 0.95);
        api.fx(e, 'a_slimeTarget', pt, { R: 2.5, life: 0.9 });
      }
      api.sfx('wave');
      api.fx(e, 'a_slimeSpout', e.pos, {});
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 0.95) {
        const k = api.clamp(e.st / 0.7, 0, 1);
        e.pos.lerpVectors(e._jrFrom, e._jrTo, k);
        e.root.position.y = Math.sin(k * Math.PI) * 2.8;
        e.sq = -0.2 * Math.sin(k * Math.PI);
        return;
      }
      if (!e.hitDone) {
        e.hitDone = true; e.pos.copy(e._jrTo); e.root.position.y = 0; e.sq = 0.42;
        clearList(e); api.sfx('boom'); api.shake(0.25);
        const once = new Set();
        for (const pt of e._jPts) {
          api.fx(e, 'a_slimeSplash', pt, { R: 2.5, n: 24 });
          api.hazard(e, pt.x, pt.z, 2.1, 2.6, 'mud');
          api.hitCircle(e, pt, 2.4, 0.68, { once });
        }
      }
      if (e.st >= 1.6) { e.root.position.y = 0; e.sq = 0; clearList(e); api.done(e, api.rand(1.7, 2.3) * enr); }
    },
  };

  // 大絕「果凍海嘯壓頂」：同心三段海嘯衝擊環（內圈 0~6.5 → 中環 6.0~13.5 → 外環 12.5~26 + 中心再壓 0~6.2），100% 全場覆蓋
  const jellyMul = () => (api.isCoop() ? 1.38 : 1.85);   // 雙人時全場震波常把兩人同時打倒，傷害降低
  moves.a_megaJellyDrop = {
    warn: 1.95, range: [0, 24], w: 1,
    start(e, p) {
      clearList(e);
      e._hop = null;
      e._dropPos = clampIn(p.clone(), 2.0);
      e._lockFrom = e.pos.clone();
      e.tele = addTele(e, e._dropPos, 6.5, 1.95);
      api.fx(e, 'a_slimeShadow', e._dropPos, { R: 6.5, life: 1.3 });
      api.sfx('cast_blink');
    },
    update(e, dt, p, dist, big, enr) {
      if (e.sub === 0) {
        const k = api.clamp(e.st / 1.95, 0, 1);
        e.pos.lerpVectors(e._lockFrom, e._dropPos, Math.min(1, k * 1.2));
        e.root.position.y = k < 0.82 ? 5.6 * Math.sin(Math.min(1, k / 0.45) * Math.PI * 0.5) : 5.6 * (1 - ((k - 0.82) / 0.18) ** 2);
        e.sq = k < 0.82 ? 0.2 * Math.sin(e.st * 16) : -0.35;
        if (e.st >= 1.95) {
          e.sub = 1; e.pos.copy(e._dropPos); e.root.position.y = 0; e.sq = 0.65;
          clearList(e); api.sfx('bigBoom'); api.shake(0.45);
          api.fx(e, 'a_slimeTsunami', e._dropPos, { r0: 0.5, r1: 6.5 });
          api.hitCircle(e, e._dropPos, 6.4, jellyMul(), { push: 1.6 });
          // 第 2 波：中環 6.0~13.5（玩家往內縮即可躲開）
          addTele(e, e._dropPos, 13.5, 0.95, { rIn: 6.0 });
        }
      } else if (e.sub === 1) {
        e.sq = 0.35 * Math.sin((e.st - 1.95) * 10);
        if (e.st >= 2.9) {
          e.sub = 2; clearList(e); api.sfx('bigBoom'); api.shake(0.4);
          api.fx(e, 'a_slimeTsunami', e._dropPos, { r0: 6.0, r1: 13.5 });
          api.hitCircle(e, e._dropPos, 13.4, jellyMul(), { rIn: 6.0 });
          // 第 3 波：外環 12.5~26 + 中心再跳壓 0~6.2（中環 6.2~12.5 安全）
          addTele(e, e._dropPos, 26.0, 0.95, { rIn: 12.5 });
          addTele(e, e._dropPos, 6.2, 0.95);
        }
      } else if (e.sub === 2) {
        const u = api.clamp((e.st - 2.9) / 0.95, 0, 1);
        e.root.position.y = Math.sin(u * Math.PI) * 3.8;
        if (e.st >= 3.85) {
          e.sub = 3; e.root.position.y = 0; e.sq = 0.6;
          clearList(e); api.sfx('bigBoom'); api.shake(0.45);
          api.fx(e, 'a_slimeTsunami', e._dropPos, { r0: 12.5, r1: 21.0 });
          api.fx(e, 'a_slimeSplash', e._dropPos, { R: 6.2, n: 44 });
          const once = new Set();
          api.hitCircle(e, e._dropPos, 26.0, jellyMul(), { rIn: 12.5, once });
          api.hitCircle(e, e._dropPos, 6.1, jellyMul(), { once, push: 2.0 });
          api.adds(e, { n: 2, type: 'slime', hp: 0.2, atk: 0.38, cap: 5, R: 3.0, at: e._dropPos });
        }
      } else if (e.st >= 4.45) {
        e.root.position.y = 0; e.sq = 0; clearList(e); api.done(e, api.rand(1.9, 2.5) * enr);
      }
    },
  };

  sets.slimeKing = ['a_slimeBounce3', 'a_splitSlam', 'a_jellyRain'];
  ults.slimeKing = { move: 'a_megaJellyDrop', name: '果凍海嘯壓頂', at: [0.75, 0.5, 0.25] };

  // ==================== 3. grassKing 草冠王（場地控制砲台：站著不動種滿全場） ====================
  fx.a_vineWarn = (at, o) => {
    const L = o.L || 20, ang = o.ang || 0;
    api.emit(at, { shape: 'leaf', col: '#78f562', edge: '#16451a', path: 'line', n: 24, L, W: 1.9, H: 0.9, rot: ang, life: 0.95, stag: 0.14, size: 0.92, op: 0.88 });
  };
  fx.a_vineWhip = (at, o) => {
    const L = o.L || 20, ang = o.ang || 0;
    api.emit(at, { shape: 'leaf', col: '#52d846', edge: '#164219', path: 'line', n: 48, L, W: 2.4, H: 1.8, rot: ang, life: 0.68, stag: 0.18, size: 1.3 });
    api.emit(at, { shape: 'shard', col: '#b8ff54', edge: '#2a5914', path: 'line', n: 26, L, W: 2.1, H: 1.45, rot: ang, life: 0.6, stag: 0.18, size: 1.05 });
  };
  fx.a_budWarn = (at, o) => {
    const R = o.R || 2.7, pink = o.c ? '#ffe661' : '#ff85c0', pedge = o.c ? '#6e4a06' : '#6e1642';
    api.emit(at, { shape: 'petal', col: pink, edge: pedge, path: 'orbit', n: 16, R: R * 0.72, H: 1.0, life: o.life || 1.05, turn: 1.4, size: 0.88 });
    api.emit(at, { shape: 'leaf', col: '#62e850', edge: '#184a1c', path: 'ring', n: 14, R0: R * 0.78, R: R * 0.96, H: 0.4, life: o.life || 1.05, size: 0.76, op: 0.88 });
  };
  fx.a_seedToss = (at) => {
    api.emit(at, { shape: 'dot', col: '#d49a3a', edge: '#4a2e08', path: 'fountain', n: 24, R: 4.5, H: 4.2, life: 0.8, stag: 0.12, size: 0.76 });
    api.emit(at, { shape: 'leaf', col: '#60e04c', edge: '#1a4a1e', path: 'fountain', n: 18, R: 3.8, H: 3.4, life: 0.8, size: 0.8 });
  };
  fx.a_seedBloom = (at, o) => {
    const pink = o.c ? '#ffe259' : '#ff7eb8';
    const pedge = o.c ? '#704d08' : '#6e1743';
    api.emit(at, { shape: 'petal', col: pink, edge: pedge, path: 'burst', n: 28, R: 2.9, H: 3.2, g: 1.5, life: 0.85, size: 1.02 });
    api.emit(at, { shape: 'leaf', col: '#56db48', edge: '#17451b', path: 'ring', n: 20, R0: 0.4, R: 2.8, H: 1.6, life: 0.82, size: 0.86 });
  };
  fx.a_seedWarn = (at, o) => {
    const a0 = o.ang || 0;
    for (const off of [-0.55, 0, 0.55]) {
      api.emit(at, { shape: 'leaf', col: '#78f263', edge: '#17451b', path: 'line', n: 12, L: 9.0, W: 1.4, H: 1.2, rot: a0 + off, life: 0.78, stag: 0.1, size: 0.86, op: 0.84 });
    }
  };
  fx.a_grassUltGather = (at) => {
    api.emit(at, { shape: 'petal', col: '#ff82bc', edge: '#6b1640', path: 'converge', n: 36, R: 7.5, R0: 0.6, H: 3.4, life: 1.4, size: 1.02 });
    api.emit(at, { shape: 'leaf', col: '#5ee04c', edge: '#184a1c', path: 'swirl', n: 26, R0: 5.0, R: 1.0, H: 3.6, life: 1.4, turn: 1.8, size: 0.94 });
  };
  fx.a_petalWheel = (at, o) => {
    const base = o.ang || 0, R = o.R || 24, alt = !!o.alt;
    for (let i = 0; i < 6; i++) {
      const a = base + i * Math.PI / 3;
      const col = (i + (alt ? 1 : 0)) % 2 === 0 ? '#ff7eb8' : '#ffe35e';
      const edge = (i + (alt ? 1 : 0)) % 2 === 0 ? '#6e1743' : '#734f08';
      api.emit(at, { shape: i % 2 === 0 ? 'petal' : 'leaf', col: i % 2 === 0 ? col : '#56de48', edge: i % 2 === 0 ? edge : '#16451a', path: 'line', n: 28, L: R, W: 4.4, H: 2.1, rot: a, life: 0.68, stag: 0.18, size: 1.22 });
    }
    api.skFx('bWave', at, { R: 14, th: 'leaf' });
  };

  styles.grassKing = {
    still: true, cd: 1.38, noAdds: true,
    chase(e) { recoverBoss(e); return false; },
  };

  moves.a_vineWalls = {
    warn: 1.0, range: [0, 24], w: 4,
    start(e, p) {
      clearList(e);
      const a = api.ang(e.pos, p), mid = clampIn(p.clone(), 3.0);
      e._vwLines = [
        { s: api.at(mid, a + Math.PI, 10.5), ang: a, len: 21 },
        { s: api.at(mid, a - Math.PI / 2, 10.5), ang: a + Math.PI / 2, len: 21 },
      ];
      e._vwMid = mid;
      e.root.rotation.y = a;
      for (const ln of e._vwLines) {
        addTele(e, ln.s, 0, 1.0, { rect: [ln.len, 2.2], angle: ln.ang });
        api.fx(e, 'a_vineWarn', ln.s, { L: ln.len, ang: ln.ang });
      }
      api.anim(e, 'cast', { loop: false });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 1.0) { e.sq = 0.28 * (e.st / 1.0); return; }
      if (!e.hitDone) {
        e.hitDone = true; clearList(e); api.sfx('swing3'); api.shake(0.28);
        const once = new Set();
        for (const ln of e._vwLines) {
          api.fx(e, 'a_vineWhip', ln.s, { L: ln.len, ang: ln.ang });
          api.hitRect(e, ln.s, ln.ang, ln.len, 2.1, 0.76, { once, root: 0.45 });
          // 沿藤蔓牆留下 2 塊棘藤減速地帶切割場地
          for (const frac of [0.32, 0.68]) {
            const hp = clampIn(api.at(ln.s, ln.ang, ln.len * frac), 1.6);
            api.hazard(e, hp.x, hp.z, 1.9, 2.8, 'mud');
          }
        }
      }
      if (e.st >= 1.75) { e.sq = 0; clearList(e); api.done(e, api.rand(1.8, 2.4) * enr); }
    },
  };

  moves.a_bloomMines = {
    warn: 1.15, range: [0, 24], w: 4,
    start(e, p) {
      clearList(e);
      const a0 = api.ang(e.pos, p), p0 = clampIn(p.clone(), 2.0);
      e._seeds = [
        { pt: p0, t: 1.15, hit: false },
        { pt: clampIn(api.at(p0, a0 + 1.5, 4.6), 2.0), t: 1.15, hit: false },
        { pt: clampIn(api.at(p0, a0 - 1.5, 4.6), 2.0), t: 1.15, hit: false },
        { pt: clampIn(api.at(p0, a0, 5.2), 2.0), t: 1.48, hit: false },
        { pt: clampIn(api.at(p0, a0 + Math.PI, 4.5), 2.0), t: 1.48, hit: false },
      ];
      e._seedOnce = new Set();
      e._seeds.forEach((s, i) => {
        addTele(e, s.pt, 2.7, s.t);
        api.fx(e, 'a_budWarn', s.pt, { R: 2.7, life: s.t * 0.92, c: i % 2 });
      });
      api.sfx('wave');
      api.fx(e, 'a_seedToss', e.pos, {});
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 1.15) e.sq = 0.26 * Math.sin(e.st * Math.PI);
      let boomed = false;
      e._seeds.forEach((s, i) => {
        if (!s.hit && e.st >= s.t) {
          s.hit = true; boomed = true;
          api.fx(e, 'a_seedBloom', s.pt, { c: i % 2 });
          api.hitCircle(e, s.pt, 2.5, 0.72, { once: e._seedOnce });
          if (i === 0 || i === 3) api.hazard(e, s.pt.x, s.pt.z, 1.9, 2.4, 'mud');
        }
      });
      if (boomed) { api.sfx('boom'); api.shake(0.24); }
      if (e.st >= 2.05) { e.sq = 0; clearList(e); api.done(e, api.rand(1.8, 2.4) * enr); }
    },
  };

  moves.a_seedBarrage = {
    warn: 0.85, range: [0, 24], w: 3,
    start(e, p) {
      clearList(e);
      e._sbAng = api.ang(e.pos, p);
      e.root.rotation.y = e._sbAng;
      e.tele = api.tele(e.pos, 14.0, 0.85, { arc: 1.65, angle: e._sbAng });
      api.anim(e, 'shot', { loop: false });
      api.fx(e, 'a_seedWarn', e.pos, { ang: e._sbAng });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._sbAng;
      if (e.sub === 0) {
        e.sq = 0.25 * (e.st / 0.85);
        if (e.st >= 0.85) {
          e.sub = 1; clearList(e); api.sfx('bolt'); api.shake(0.16);
          for (let i = 0; i < 5; i++) {
            const a = e._sbAng + (i - 2) * 0.34;
            api.shot(e, a, 8.0, 0.48, { th: 'leaf', size: 1.15, life: 2.8 });
          }
          api.fx(e, 'a_seedToss', e.pos, {});
        }
      } else if (e.sub === 1) {
        if (e.st >= 1.38) {
          e.sub = 2; api.sfx('bolt');
          const a2 = api.ang(e.pos, p);
          for (let i = 0; i < 5; i++) {
            const a = a2 + (i - 2) * 0.34 + 0.16;
            api.shot(e, a, 7.4, 0.48, { th: 'leaf', size: 1.15, life: 2.8 });
          }
        }
      } else if (e.st >= 1.85) {
        e.sq = 0; clearList(e); api.done(e, api.rand(1.7, 2.3) * enr);
      }
    },
  };

  // 大絕「百花領域」：全場六瓣旋轉花盤（每波 6 片 36° 扇葉覆蓋 60%，相鄰波旋轉 30° 達成 100% 覆蓋，玩家左右換格躲避）
  moves.a_forestBloom = {
    warn: 1.95, range: [0, 26], w: 1,
    start(e, p) {
      clearList(e);
      e._fbOrig = e.pos.clone();
      e._fbBase = api.ang(e._fbOrig, p);
      e._fbR = api.arena() + 6;
      e._fbArc = 0.63;
      const showWheel = (base, dur) => {
        for (let i = 0; i < 6; i++) addTele(e, e._fbOrig, e._fbR, dur, { arc: e._fbArc, angle: base + i * Math.PI / 3 });
      };
      e._showWheel = showWheel;
      showWheel(e._fbBase, 1.95);
      api.fx(e, 'a_grassUltGather', e.pos, {});
    },
    update(e, dt, p, dist, big, enr) {
      const fireWheel = (base, alt) => {
        clearList(e); api.sfx('bigBoom'); api.shake(0.36);
        api.fx(e, 'a_petalWheel', e._fbOrig, { ang: base, R: Math.min(24, e._fbR), alt });
        const once = new Set();
        for (let i = 0; i < 6; i++) api.hitArc(e, e._fbOrig, e._fbR, base + i * Math.PI / 3, e._fbArc, 1.78, { once });
      };
      if (e.sub === 0) {
        e.sq = 0.25 * Math.sin(e.st * 7);
        if (e.st >= 1.95) {
          e.sub = 1; fireWheel(e._fbBase, false);
          e._showWheel(e._fbBase + Math.PI / 6, 0.85);
        }
      } else if (e.sub === 1) {
        if (e.st >= 2.8) {
          e.sub = 2; fireWheel(e._fbBase + Math.PI / 6, true);
          e._showWheel(e._fbBase, 0.85);
        }
      } else if (e.sub === 2) {
        if (e.st >= 3.65) {
          e.sub = 3; fireWheel(e._fbBase, false);
        }
      } else if (e.st >= 4.15) {
        e.sq = 0; clearList(e); api.done(e, api.rand(2.0, 2.6) * enr);
      }
    },
  };

  sets.grassKing = ['a_vineWalls', 'a_bloomMines', 'a_seedBarrage'];
  ults.grassKing = { move: 'a_forestBloom', name: '百花領域', at: [0.75, 0.5, 0.25] };

  // ==================== 4. beeCaptain 毒刺蜂隊長（高攻速連段＋高速繞圈＋連完喘氣） ====================
  fx.a_beeWarnLine = (at, o) => {
    const L = o.L || 8, ang = o.ang || 0;
    api.emit(at, { shape: 'shard', col: '#ff9e14', edge: '#261000', path: 'line', n: 20, L, W: 1.5, H: 1.25, rot: ang, life: 0.42, stag: 0.06, size: 1.06, op: 0.94 });
  };
  fx.a_beeWarnCone = (at, o) => {
    const ang = o.ang || 0;
    for (const off of [-0.45, 0, 0.45]) {
      api.emit(at, { shape: 'shard', col: '#ff9e14', edge: '#261000', path: 'line', n: 11, L: 5.0, W: 1.2, H: 1.25, rot: ang + off, life: 0.42, stag: 0.05, size: 1.02, op: 0.94 });
    }
  };
  fx.a_beeDash = (at, o) => {
    const L = o.L || 8, ang = o.ang || 0;
    api.emit(at, { shape: 'shard', col: '#ffd633', edge: '#3b2204', path: 'line', n: 28, L, W: 1.65, H: 1.45, rot: ang, life: 0.44, stag: 0.12, size: 1.18 });
    api.emit(at, { shape: 'smoke', col: '#fff0ad', edge: '#7a4d0c', path: 'line', n: 16, L, W: 1.75, H: 0.9, rot: ang, life: 0.46, stag: 0.12, size: 1.0, op: 0.78 });
  };
  fx.a_beeJabHit = (at, o) => {
    const ang = o.ang || 0;
    for (const off of [-0.4, 0, 0.4]) {
      api.emit(at, { shape: 'shard', col: '#ffd838', edge: '#331c03', path: 'line', n: 12, L: 5.2, W: 1.3, H: 1.4, rot: ang + off, life: 0.36, stag: 0.08, size: 1.12 });
    }
    api.skFx('bSwing', at, { R: 5.2, rot: ang, arc: 1.3, th: 'honey' });
  };
  fx.a_beePant = (at) => {
    api.emit(at, { shape: 'smoke', col: '#fff5cc', edge: '#8a6820', path: 'fountain', n: 18, R: 1.8, H: 2.6, life: 1.2, stag: 0.4, size: 0.9, op: 0.76 });
    api.emit(at, { shape: 'drop', col: '#a8ecff', edge: '#1e5b80', path: 'burst', n: 12, R: 1.6, H: 2.4, g: 2.4, life: 0.85, size: 0.65 });
  };
  fx.a_beeUltGather = (at) => {
    api.emit(at, { shape: 'shard', col: '#ffd22b', edge: '#2b1803', path: 'converge', n: 34, R: 6.5, R0: 0.6, H: 3.4, life: 1.3, size: 0.98 });
    api.skFx('bGather', at, { R: 3.4, x: 1.8, dur: 1.35, th: 'honey' });
  };
  fx.a_beeStormRing = (at, o) => {
    const r0 = o.r0 || 5.0, r1 = o.r1 || 20.0;
    api.emit(at, { shape: 'shard', col: '#ffd838', edge: '#261402', path: 'ring', n: 64, R0: r0, R: r1, H: 3.6, life: 0.78, stag: 0.1, size: 1.18 });
    api.emit(at, { shape: 'smoke', col: '#ffdf78', edge: '#694106', path: 'ring', n: 44, R0: r0, R: r1, H: 2.0, life: 0.84, size: 1.45, op: 0.82 });
    api.skFx('bWave', at, { R: 14, th: 'honey' });
  };

  styles.beeCaptain = {
    spd: 1.2, strafe: 1.0, keep: [2.5, 5.2], cd: 0.78,
    combo: [3, 5], gap: 0.3, rest: 2.0, noAdds: true,
    chase(e) {
      recoverBoss(e);
      if (e.comboN === 0 && e.cd > 0.7 && !e._panted) {
        e._panted = true;
        api.fx(e, 'a_beePant', e.pos, {});
      }
      if (e.comboN > 0) e._panted = false;
      return false;
    },
  };

  moves.a_quickSting = {
    warn: 0.55, range: [0, 13], w: 4,
    start(e, p) {
      clearList(e);
      const a = api.ang(e.pos, p), d = api.dist(e.pos, p);
      const L = api.clamp(d + 2.6, 5.2, 8.8);
      e._qsFrom = e.pos.clone();
      e._qsTo = clampIn(api.at(e.pos, a, L), 1.4);
      e._qsAng = api.ang(e._qsFrom, e._qsTo);
      e._qsLen = Math.max(2.5, api.dist(e._qsFrom, e._qsTo));
      e.root.rotation.y = e._qsAng;
      e._qsHit = new Set();
      e.tele = api.tele(e._qsFrom, 0, 0.55, { rect: [e._qsLen, 1.65], angle: e._qsAng });
      api.fx(e, 'a_beeWarnLine', e._qsFrom, { L: e._qsLen, ang: e._qsAng });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.sub === 0) {
        e.lean = -0.35 * Math.min(1, e.st / 0.55);
        if (e.st >= 0.55) {
          e.sub = 1; clearList(e); api.sfx('swing3'); api.shake(0.12);
          api.fx(e, 'a_beeDash', e._qsFrom, { L: e._qsLen, ang: e._qsAng });
        }
      } else {
        const k = api.clamp((e.st - 0.55) / 0.36, 0, 1);   // 衝刺放慢，衝到哪裡打到哪裡
        if (k < 1) api.hitRect(e, e._qsFrom, e._qsAng, e._qsLen * k + 0.8, 1.6, 0.42, { once: e._qsHit });
        e.pos.lerpVectors(e._qsFrom, e._qsTo, k);
        e.lean = k < 1 ? 0.4 : 0;
        if (e.st >= 1.0) { e.pos.copy(e._qsTo); e.lean = 0; api.done(e, api.rand(1.2, 1.7) * enr); }
      }
    },
  };

  moves.a_flankJab = {
    warn: 0.6, range: [0, 12], w: 4,
    start(e, p) {
      clearList(e);
      const a0 = api.ang(p, e.pos), side = Math.random() < 0.5 ? 1 : -1;
      e._fjFrom = e.pos.clone();
      e._fjTo = clampIn(api.at(p, a0 + side * 0.95, 3.4), 1.5);
      e._fjAng = api.ang(e._fjTo, p);
      e.tele = api.tele(e._fjTo, 5.2, 0.6, { arc: 1.3, angle: e._fjAng });
      api.fx(e, 'a_beeWarnCone', e._fjTo, { ang: e._fjAng });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.sub === 0) {
        const k = api.clamp(e.st / 0.4, 0, 1);
        e.pos.lerpVectors(e._fjFrom, e._fjTo, k);
        e.root.rotation.y = api.ang(e.pos, p);
        e.lean = -0.25;
        if (e.st >= 0.6) {
          e.sub = 1; e.pos.copy(e._fjTo); e.lean = 0.35;
          clearList(e); api.sfx('swing'); api.shake(0.12);
          api.fx(e, 'a_beeJabHit', e._fjTo, { ang: e._fjAng });
          api.hitArc(e, e._fjTo, 5.1, e._fjAng, 1.3, 0.35);
        }
      } else if (e.st >= 0.9) {
        e.lean = 0; api.done(e, api.rand(1.2, 1.7) * enr);
      }
    },
  };

  moves.a_dartBurst = {
    warn: 0.46, range: [0, 16], w: 3,
    start(e, p) {
      clearList(e);
      e._dbAng = api.ang(e.pos, p);
      e._dbSide = (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2;
      e.root.rotation.y = e._dbAng;
      e.tele = api.tele(e.pos, 12.0, 0.46, { arc: 0.75, angle: e._dbAng });
      api.fx(e, 'a_beeWarnLine', e.pos, { L: 9.0, ang: e._dbAng });
    },
    update(e, dt, p, dist, big, enr) {
      // 施法時高速橫向飄移
      const mAng = e._dbAng + e._dbSide;
      e.pos.x += Math.sin(mAng) * 3.6 * dt; e.pos.z += Math.cos(mAng) * 3.6 * dt;
      api.clampArena(e.pos);
      e.root.rotation.y = api.ang(e.pos, p);
      if (e.sub === 0 && e.st >= 0.46) {
        e.sub = 1; clearList(e); api.sfx('bolt');
        const a = api.ang(e.pos, p);
        for (const off of [-0.18, 0, 0.18]) api.shot(e, a + off, 11.4, 0.34, { th: 'honey', size: 1.0, life: 2.2 });
      } else if (e.st >= 0.76) {
        api.done(e, api.rand(1.2, 1.7) * enr);
      }
    },
  };

  // 大絕「蜂群風暴」：蜂隊長連續 3 次高速換位，每次在自身周圍形成半徑 5m 風眼，風眼外全場風暴（追著 Boss 貼身躲！）
  moves.a_swarmStorm = {
    warn: 1.85, range: [0, 26], w: 1,
    start(e, p) {
      clearList(e);
      const R = api.arena() + 14;
      const pickEye = (baseP, ang) => {
        const pt = api.at(baseP, ang, 6.2);
        const L = Math.hypot(pt.x, pt.z), M = api.arena() - 4.5;
        if (L > M) {
          // 靠近場邊時改往場內側偏移 6.2m，保證仍離玩家約 6.2m 且站得住
          const inAng = Math.atan2(-baseP.x, -baseP.z) + (Math.random() - 0.5) * 0.9;
          return clampIn(api.at(baseP, inAng, 6.2), 4.5);
        }
        return pt;
      };
      const a0 = api.ang(e.pos, p);
      e._ssR = R;
      e._ssEyes = [
        pickEye(p, a0 + 0.85),
      ];
      // 後兩個風眼接著上一個往旁邊移，走路就跟得上（原本隨機跳遠，沒有衝刺招的法師追不到）
      e._ssEyes.push(clampIn(api.at(e._ssEyes[0], a0 - 1.15, 4.6), 4.5));
      e._ssEyes.push(clampIn(api.at(e._ssEyes[1], a0 + 2.55, 4.6), 4.5));
      e._ssFrom = e.pos.clone();
      e.tele = addTele(e, e._ssEyes[0], R, 1.85, { rIn: 5.0 });
      api.fx(e, 'a_beeUltGather', e.pos, {});
    },
    update(e, dt, p, dist, big, enr) {
      const fireEye = (idx) => {
        const eye = e._ssEyes[idx];
        e.pos.copy(eye); e.lift = 0;
        clearList(e); api.sfx('bigBoom'); api.shake(0.36);
        api.fx(e, 'a_beeStormRing', eye, { r0: 5.0, r1: 20.0 });
        api.hitCircle(e, eye, e._ssR, 1.0, { rIn: 5.0 });
      };
      if (e.sub === 0) {
        const k = api.clamp(e.st / 0.65, 0, 1);
        e.pos.lerpVectors(e._ssFrom, e._ssEyes[0], k);
        e.lift = 0.5 + Math.sin(e.st * 18) * 0.2;
        if (e.st >= 1.85) {
          e.sub = 1; fireEye(0);
          e._ssFrom = e.pos.clone();
          addTele(e, e._ssEyes[1], e._ssR, 1.15, { rIn: 5.0 });
          api.fx(e, 'a_beeDash', e._ssFrom, { L: api.dist(e._ssFrom, e._ssEyes[1]), ang: api.ang(e._ssFrom, e._ssEyes[1]) });
        }
      } else if (e.sub === 1) {
        const k = api.clamp((e.st - 1.85) / 0.6, 0, 1);
        e.pos.lerpVectors(e._ssFrom, e._ssEyes[1], k);
        e.lift = 0.5 + Math.sin(e.st * 18) * 0.2;
        if (e.st >= 3.0) {
          e.sub = 2; fireEye(1);
          e._ssFrom = e.pos.clone();
          addTele(e, e._ssEyes[2], e._ssR, 1.15, { rIn: 5.0 });
          api.fx(e, 'a_beeDash', e._ssFrom, { L: api.dist(e._ssFrom, e._ssEyes[2]), ang: api.ang(e._ssFrom, e._ssEyes[2]) });
        }
      } else if (e.sub === 2) {
        const k = api.clamp((e.st - 3.0) / 0.6, 0, 1);
        e.pos.lerpVectors(e._ssFrom, e._ssEyes[2], k);
        e.lift = 0.5 + Math.sin(e.st * 18) * 0.2;
        if (e.st >= 4.15) {
          e.sub = 3; fireEye(2);
        }
      } else if (e.st >= 4.7) {
        e.lift = 0; clearList(e); api.done(e, api.rand(1.8, 2.4) * enr);
      }
    },
  };

  sets.beeCaptain = ['a_quickSting', 'a_flankJab', 'a_dartBurst'];
  ults.beeCaptain = { move: 'a_swarmStorm', name: '蜂群風暴', at: [0.75, 0.5, 0.25] };

  const KS_R = 7;   // 雙手槌地的範圍
  // ==================== 5. treeGuard 糖晶猩猩（超大範圍重擊：慢走、少出手、蓋住半個場地） ====================
  fx.a_treeGather = (at, o) => {
    api.emit(at, { shape: 'shard', col: '#ff5a4c', edge: '#5a0c18', path: 'swirl', n: 28, R0: 4.5, R: 1.0, H: 3.4, life: o.life || 1.0, turn: 1.4, size: 1.0 });
    api.emit(at, { shape: 'rock', col: '#e0485a', edge: '#4a0a1c', path: 'converge', n: 18, R: 5.2, R0: 0.8, H: 2.2, life: o.life || 1.0, size: 0.92 });
  };
  fx.a_treeSweepWarn = (at, o) => {
    const ang = o.ang || 0, R = o.R || 14.5;
    for (const off of [-1.05, -0.52, 0, 0.52, 1.05]) {
      api.emit(at, { shape: 'shard', col: '#ff8a6a', edge: '#6a1018', path: 'line', n: 12, L: R, W: 2.2, H: 1.3, rot: ang + off, life: 0.98, stag: 0.1, size: 0.96, op: 0.88 });
    }
  };
  fx.a_treeSweepHit = (at, o) => {
    const ang = o.ang || 0, R = o.R || 14.5;
    for (const off of [-0.95, -0.32, 0.32, 0.95]) {
      api.emit(at, { shape: 'rock', col: '#d83a4a', edge: '#450816', path: 'line', n: 18, L: R, W: 3.4, H: 1.9, rot: ang + off, life: 0.62, stag: 0.14, size: 1.24 });
      api.emit(at, { shape: 'shard', col: '#ff6a50', edge: '#5c0c18', path: 'line', n: 18, L: R, W: 3.8, H: 2.4, rot: ang + off, life: 0.68, stag: 0.14, size: 1.15 });
    }
    api.skFx('bSwing', at, { R, rot: ang, arc: 2.65, th: 'candy' });
  };
  fx.a_treeQuakeWarn = (at, o) => {
    const R = o.R || 12.0;
    api.emit(at, { shape: 'rock', col: '#f07a6a', edge: '#4a0a1a', path: 'ring', n: 32, R0: R * 0.82, R: R * 0.98, H: 0.8, life: 1.02, size: 1.02, op: 0.9 });
    api.emit(at, { shape: 'smoke', col: '#f0a8b0', edge: '#5a1a2c', path: 'converge', n: 24, R, R0: 1.0, H: 2.2, life: 1.02, size: 1.3, op: 0.8 });
  };
  fx.a_treeQuakeHit = (at, o) => {
    const R = o.R || 12.0;
    api.emit(at, { shape: 'rock', col: '#dc4454', edge: '#4a0a1a', path: 'ring', n: 54, R0: 1.0, R, H: 3.4, life: 0.78, size: 1.25 });
    api.emit(at, { shape: 'shard', col: '#ff7058', edge: '#5c0c18', path: 'ring', n: 50, R0: 1.2, R, H: 4.0, life: 0.82, size: 1.15 });
    api.emit(at, { shape: 'smoke', col: '#eaa0ac', edge: '#5a1a2c', path: 'ring', n: 30, R0: 0.8, R, H: 1.6, life: 0.84, size: 1.45, op: 0.82 });
    api.skFx('bWave', at, { R, th: 'candy' });
    crack(at, R * 1.02);
  };
  // 槌地後地板裂開：裂縫從落點往外竄，裡面透紅光，停一下再慢慢消失
  const crackMat = () => new api.THREE.ShaderMaterial({ ...api.BL, uniforms: { uT: { value: 0 }, uS: { value: 0 } }, vertexShader: 'varying vec2 vP; void main(){ vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `
varying vec2 vP; uniform float uT, uS;
float h1(float n){ return fract(sin(n * 127.1 + uS) * 43758.5453); }
vec2 h2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))) + uS) * 43758.5453); }
float edge(vec2 p){ vec2 n = floor(p), f = fract(p), mg, mr; float md = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), q = g + h2(n + g) - f; float d = dot(q, q); if (d < md) { md = d; mr = q; mg = g; } }
  md = 8.0; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = mg + vec2(float(i), float(j)), q = g + h2(n + g) - f; if (dot(mr - q, mr - q) > 0.0001) md = min(md, dot(0.5 * (mr + q), normalize(q - mr))); }
  return md; }
void main(){
  float r = length(vP); if (r > 1.0) discard;
  float a = atan(vP.y, vP.x), grow = smoothstep(0.0, 0.16, uT), line = 0.0, rim = 0.0;
  for (int i = 0; i < 11; i++) {   // 放射狀大裂縫：彎彎曲曲、越外面越細
    float k = float(i), c = (k + 0.7 * h1(k)) * 0.5712 + 0.16 * sin(r * 9.0 + k * 2.3) + 0.09 * sin(r * 23.0 + k * 5.1), L = (0.62 + 0.38 * h1(k + 20.0)) * grow;
    float d = abs(mod(a - c + 3.14159, 6.28318) - 3.14159) * r, w = 0.042 * (1.0 - r / L) * (0.6 + 0.8 * h1(floor(r * 14.0) + k)) + 0.004;
    if (r < L) { line = max(line, smoothstep(w, w * 0.45, d)); rim = max(rim, smoothstep(w * 2.6, w, d)); }
  }
  float e = edge(vP * 7.0), near = smoothstep(0.62 * grow, 0.22, r);   // 中間碎成一塊一塊
  line = max(line, smoothstep(0.055, 0.02, e) * near); rim = max(rim, smoothstep(0.12, 0.05, e) * near);
  float fade = 1.0 - smoothstep(1.7, 2.6, uT), glow = (1.0 - smoothstep(0.15, 1.0, uT)) * (1.0 - r * 0.6), dent = smoothstep(0.42, 0.0, r) * 0.42;
  vec3 col = mix(vec3(0.30, 0.10, 0.12), vec3(0.09, 0.02, 0.04), line); col = mix(col, vec3(1.0, 0.36, 0.24), line * glow * 0.7);
  float al = max(max(line * 0.96, rim * 0.42), dent) * fade;
  if (al < 0.01) discard; gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * al, al); }` });
  api.keep(crackMat());
  const crack = (at, R) => {
    const g = new api.THREE.PlaneGeometry(R * 2, R * 2).rotateX(-Math.PI / 2), m = new api.THREE.Mesh(g, crackMat()); m.position.set(at.x, 0.035, at.z); m.rotation.y = Math.random() * 6.28; m.renderOrder = 1; m.material.uniforms.uS.value = Math.random() * 9;
    api.addFx(m, 2.6, (o, k) => { m.material.uniforms.uT.value = k * 2.6; });
  };
  fx.a_treeFissureWarn = (at, o) => {
    const L = o.L || 19, ang = o.ang || 0;
    api.emit(at, { shape: 'rock', col: '#ee6e62', edge: '#480a18', path: 'line', n: 26, L, W: 4.8, H: 1.0, rot: ang, life: 0.96, stag: 0.1, size: 1.05, op: 0.88 });
  };
  fx.a_treeFissureHit = (at, o) => {
    const L = o.L || 19, ang = o.ang || 0;
    api.emit(at, { shape: 'rock', col: '#d63c4c', edge: '#480a18', path: 'line', n: 42, L, W: 5.2, H: 2.5, rot: ang, life: 0.65, stag: 0.16, size: 1.32 });
    api.emit(at, { shape: 'shard', col: '#ffb478', edge: '#6a2010', path: 'line', n: 32, L, W: 4.8, H: 2.2, rot: ang, life: 0.6, stag: 0.16, size: 1.18 });
    api.emit(at, { shape: 'shard', col: '#ff6a54', edge: '#5c0c18', path: 'line', n: 26, L, W: 5.4, H: 2.8, rot: ang, life: 0.72, stag: 0.16, size: 1.1 });
  };
  fx.a_wrathHalf = (at, o) => {
    const ang = o.ang || 0, L = o.L || 42, W = o.W || 24;
    api.emit(at, { shape: 'rock', col: '#d63c4c', edge: '#450816', path: 'line', n: 56, L, W: W * 0.82, H: 3.0, rot: ang, life: 0.72, stag: 0.22, size: 1.4 });
    api.emit(at, { shape: 'shard', col: '#ff5a4c', edge: '#5c0c18', path: 'line', n: 54, L, W: W * 0.88, H: 3.6, rot: ang, life: 0.78, stag: 0.22, size: 1.32 });
    api.emit(at, { shape: 'smoke', col: '#bfa06b', edge: '#3d2a10', path: 'line', n: 34, L, W: W * 0.85, H: 1.6, rot: ang, life: 0.8, stag: 0.22, size: 1.55, op: 0.82 });
  };

  styles.treeGuard = {
    spd: 0.64, cd: 1.85, keep: [0, 6.2], noAdds: true,
    chase(e) { recoverBoss(e); return false; },
  };

  moves.a_halfSweep = {
    warn: 1.25, range: [0, 18], w: 4,
    start(e, p) {
      clearList(e);
      e._hsAng = api.ang(e.pos, p);
      e._hsOrig = e.pos.clone();
      e.root.rotation.y = e._hsAng;
      e.tele = api.tele(e._hsOrig, 14.5, 1.25, { arc: 2.65, angle: e._hsAng });
      api.fx(e, 'a_treeGather', e.pos, { life: 1.15 });
      api.fx(e, 'a_treeSweepWarn', e._hsOrig, { ang: e._hsAng, R: 14.5 });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._hsAng;
      if (e.st < 1.25) { e.lean = -0.35 * (e.st / 1.25); e.sq = 0.26 * (e.st / 1.25); return; }
      if (!e.hitDone) {
        e.hitDone = true; e.lean = 0.42; e.sq = 0; clearList(e); api.sfx('bigBoom'); api.shake(0.42);
        api.fx(e, 'a_treeSweepHit', e._hsOrig, { ang: e._hsAng, R: 14.5 });
        api.hitArc(e, e._hsOrig, 14.3, e._hsAng, 2.65, 0.96, { push: 2.6 });
      }
      if (e.st >= 2.1) { e.lean = 0; clearList(e); api.done(e, api.rand(2.4, 3.1) * enr); }
    },
  };

  // 蹲下蓄力 → 高高跳起、雙手舉過頭 → 雙拳槌地（落地處＋往外擴散一圈）
  moves.a_kongSlam = {
    warn: 1.45, range: [0, 18], w: 4,
    start(e, p) {
      clearList(e);
      const ang = api.ang(e.pos, p), d = Math.min(9, Math.max(0, Math.hypot(p.x - e.pos.x, p.z - e.pos.z) - 1.6));
      e._ksFrom = e.pos.clone(); e._ksTo = clampIn(V3(e.pos.x + Math.sin(ang) * d, 0, e.pos.z + Math.cos(ang) * d), 2.2); e._ksAng = ang;
      e.root.rotation.y = ang;
      e.tele = api.tele(e._ksTo, KS_R, 1.45);
      api.fx(e, 'a_treeGather', e.pos, { life: 0.6 });
      api.fx(e, 'a_treeQuakeWarn', e._ksTo, { R: KS_R });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._ksAng;
      if (e.st < 0.6) { e.sq = 0.95 * Math.min(1, e.st / 0.42); e.lean = 0; e.root.position.y = 0; return; }   // 蹲下
      if (e.st < 1.45) {   // 跳起，到最高點稍微停一下再重重落下
        const k = (e.st - 0.6) / 0.85, h = k < 0.55 ? Math.sin(k / 0.55 * Math.PI / 2) : 1 - ((k - 0.55) / 0.45) ** 2;
        e.pos.lerpVectors(e._ksFrom, e._ksTo, Math.min(1, k / 0.8)); e.root.position.y = Math.max(0.06, 3.2 * h); e.sq = -0.3; e.lean = k < 0.55 ? -0.28 : 0.1; return;
      }
      if (!e.hitDone) {
        e.hitDone = true; e.pos.copy(e._ksTo); e.root.position.y = 0; clearList(e); api.sfx('bigBoom'); api.shake(0.5);
        api.fx(e, 'a_treeQuakeHit', e._ksTo, { R: KS_R });
        api.hitCircle(e, e._ksTo, KS_R - 0.2, 0.8, { push: 2.4 });
      }
      const q = Math.max(0, 1 - Math.max(0, e.st - 1.75) / 0.4); e.sq = 0.55 * q; e.lean = 0.5 * q;   // 雙拳停在地上一下再站起來
      if (e.st >= 2.25) { e.sq = 0; e.lean = 0; e.root.position.y = 0; clearList(e); api.done(e, api.rand(2.4, 3.1) * enr); }
    },
  };

  moves.a_colossusSmash = {
    warn: 1.15, range: [0, 18], w: 3,
    start(e, p) {
      clearList(e);
      e._csAng = api.ang(e.pos, p);
      e._csOrig = e.pos.clone();
      e.root.rotation.y = e._csAng;
      e.tele = api.tele(e._csOrig, 0, 1.15, { rect: [19.0, 5.4], angle: e._csAng });
      api.fx(e, 'a_treeGather', e.pos, { life: 1.05 });
      api.fx(e, 'a_treeFissureWarn', e._csOrig, { L: 19.0, ang: e._csAng });
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._csAng;
      if (e.st < 1.15) { e.lean = -0.32 * (e.st / 1.15); return; }
      if (!e.hitDone) {
        e.hitDone = true; e.lean = 0.38; clearList(e); api.sfx('bigBoom'); api.shake(0.4);
        api.fx(e, 'a_treeFissureHit', e._csOrig, { L: 19.0, ang: e._csAng });
        api.hitRect(e, e._csOrig, e._csAng, 18.8, 5.2, 0.94, { root: 0.5 });
      }
      if (e.st >= 2.0) { e.lean = 0; clearList(e); api.done(e, api.rand(2.4, 3.1) * enr); }
    },
  };

  // 大絕「糖晶狂怒」：依玩家位置切出超大左右半場，連續 3 波左右交替橫掃（跨線換邊躲避，全場 100% 覆蓋）
  moves.a_ancientWrath = {
    warn: 1.95, range: [0, 26], w: 1,
    start(e, p) {
      clearList(e);
      // 沿玩家到場心的軸線切半場，確保左右兩側都不會被場邊牆壁卡死
      const lineAng = Math.hypot(p.x, p.z) > 2 ? Math.atan2(-p.x, -p.z) : 0;
      const perp = lineAng + Math.PI / 2;
      const L = api.arena() * 2 + 4, W = 28;
      // shift +10.8 讓紅區蓋過玩家 3.2m（安全線只在 3.2m 外），同時覆蓋另一整半場
      const mkHalf = (side) => {
        const mid = V3(p.x + Math.sin(perp) * side * 10.8, 0, p.z + Math.cos(perp) * side * 10.8);
        return V3(mid.x - Math.sin(lineAng) * (L / 2), 0, mid.z - Math.cos(lineAng) * (L / 2));
      };
      e._awAng = lineAng; e._awL = L; e._awW = W;
      e._awSides = [mkHalf(1), mkHalf(-1), mkHalf(1)];
      addTele(e, e._awSides[0], 0, 1.95, { rect: [L, W], angle: lineAng });
      api.fx(e, 'a_treeGather', e.pos, { life: 1.4 });
    },
    update(e, dt, p, dist, big, enr) {
      const smash = (idx) => {
        clearList(e); api.sfx('bigBoom'); api.shake(0.45);
        api.fx(e, 'a_wrathHalf', e._awSides[idx], { ang: e._awAng, L: e._awL, W: e._awW });
        api.hitRect(e, e._awSides[idx], e._awAng, e._awL, e._awW - 0.3, 0.80, { push: 1.4 });
      };
      if (e.sub === 0) {
        e.sq = 0.3 * Math.sin(e.st * 7);
        if (e.st >= 1.95) {
          e.sub = 1; smash(0);
          addTele(e, e._awSides[1], 0, 0.9, { rect: [e._awL, e._awW], angle: e._awAng });
        }
      } else if (e.sub === 1) {
        if (e.st >= 2.85) {
          e.sub = 2; smash(1);
          addTele(e, e._awSides[2], 0, 0.9, { rect: [e._awL, e._awW], angle: e._awAng });
        }
      } else if (e.sub === 2) {
        if (e.st >= 3.75) { e.sub = 3; smash(2); }
      } else if (e.st >= 4.25) {
        e.sq = 0; clearList(e); api.done(e, api.rand(2.3, 3.0) * enr);
      }
    },
  };

  sets.treeGuard = ['a_kongSlam', 'a_halfSweep', 'a_colossusSmash'];
  ults.treeGuard = { move: 'a_ancientWrath', name: '糖晶狂怒', at: [0.75, 0.5, 0.25] };

  // ==================== 6. queenTree 蜂后女皇（不動＋召喚大量脆弱小蜂 6~8 隻＋螺旋毒針彈幕） ====================
  fx.a_queenGather = (at, o) => {
    api.emit(at, { shape: 'shard', col: '#ffca2b', edge: '#422002', path: 'orbit', n: 24, R: 3.0, H: 2.8, life: o.life || 0.85, turn: 1.8, size: 0.96 });
    api.emit(at, { shape: 'petal', col: '#ffe875', edge: '#6e4a08', path: 'converge', n: 18, R: 5.2, R0: 0.8, H: 2.6, life: o.life || 0.85, size: 0.88 });
  };
  fx.a_hiveSpawn = (at) => {
    api.emit(at, { shape: 'shard', col: '#ffd633', edge: '#361b02', path: 'fountain', n: 26, R: 4.2, H: 3.8, life: 0.72, size: 0.92 });
    api.emit(at, { shape: 'smoke', col: '#ffe680', edge: '#6e4606', path: 'ring', n: 18, R0: 0.6, R: 3.8, H: 1.5, life: 0.75, size: 1.25, op: 0.8 });
  };
  fx.a_hiveWarn = (at, o) => {
    const R = o.R || 2.6;
    api.emit(at, { shape: 'drop', col: '#ffb81c', edge: '#4a2300', path: 'ring', n: 16, R0: R * 0.78, R: R * 0.96, H: 0.45, life: o.life || 0.85, size: 0.84, op: 0.9 });
  };
  fx.a_hiveBlast = (at) => {
    api.emit(at, { shape: 'rock', col: '#eb9e1a', edge: '#4a2404', path: 'burst', n: 22, R: 2.7, H: 3.1, g: 2.4, life: 0.76, size: 0.96 });
    api.emit(at, { shape: 'drop', col: '#ffe047', edge: '#6b3b00', path: 'ring', n: 18, R0: 0.4, R: 2.6, H: 1.7, life: 0.78, size: 0.85 });
  };
  fx.a_queenFanWarn = (at, o) => {
    const a0 = o.ang || 0;
    for (const off of [-0.6, 0, 0.6]) {
      api.emit(at, { shape: 'shard', col: '#ffae14', edge: '#361900', path: 'line', n: 12, L: 10.5, W: 1.6, H: 1.3, rot: a0 + off, life: 0.78, stag: 0.08, size: 0.95, op: 0.88 });
    }
  };
  fx.a_queenUltGather = (at) => {
    api.emit(at, { shape: 'shard', col: '#ffcf2e', edge: '#3b1e02', path: 'converge', n: 36, R: 7.5, R0: 0.8, H: 3.6, life: 1.4, size: 1.0 });
    api.skFx('bGather', at, { R: 3.8, x: 1.8, dur: 1.45, th: 'honey' });
  };
  fx.a_queenStormAll = (at) => {
    api.emit(at, { shape: 'shard', col: '#ffd433', edge: '#361b02', path: 'ring', n: 72, R0: 2.0, R: 19.5, H: 4.2, life: 0.88, stag: 0.14, size: 1.24 });
    api.emit(at, { shape: 'smoke', col: '#ffdf6e', edge: '#754806', path: 'ring', n: 44, R0: 1.5, R: 19.0, H: 2.2, life: 0.92, size: 1.48, op: 0.82 });
    api.skFx('bWave', at, { R: 16, th: 'honey' });
  };

  styles.queenTree = {
    still: true, cd: 0.92, noAdds: true,
    chase(e, dt, p, dist) {
      recoverBoss(e);
      // 主角離太遠（超過 10 公尺）就飛過去，到 5.5 公尺附近落地；飛行中不出招，落地後至少停 2.5 秒才會再飛
      e._soarCd = Math.max(0, (e._soarCd || 0) - dt);
      if (!e.soar && dist > 10 && e._soarCd <= 0) { e.soar = true; e._soarT = 0; api.fx(e, 'a_hiveSpawn', e.pos, {}); api.sfx('wave'); }
      if (e.soar) {
        e._soarT += dt; e.cd = Math.max(e.cd, 0.35);
        const v = 8.5 * Math.min(1, e._soarT / 0.35), s = Math.min(v * dt, Math.max(0, dist - 5.5)), a = api.ang(e.pos, p);
        e.pos.x += Math.sin(a) * s; e.pos.z += Math.cos(a) * s;
        if (dist <= 5.9 || e._soarT > 3) { e.soar = false; e._soarCd = 2.5; }
      }
      e._soarH = Math.max(0, Math.min(1, (e._soarH || 0) + (e.soar ? dt * 3.5 : -dt * 3)));
      e.lift = 1.3 * e._soarH * (2 - e._soarH); e.lean = 0.2 * (e.soar ? e._soarH : 0);
      e._beeT = (e._beeT || 0) + dt;
      if (e._beeT >= 2.8) {
        e._beeT = 0;
        const added = api.adds(e, { n: 3, type: 'bee', hp: 0.16, atk: 0.34, cap: 8, R: 3.8 });
        if (added > 0) { api.fx(e, 'a_hiveSpawn', e.pos, {}); api.sfx('wave'); }
      }
      return false;
    },
  };

  moves.a_spiralNeedles = {
    warn: 0.85, range: [0, 26], w: 4,
    start(e, p) {
      clearList(e);
      e._snBase = api.ang(e.pos, p);
      e._snRing = 0;
      e.tele = api.tele(e.pos, 9.0, 0.85);
      api.fx(e, 'a_queenGather', e.pos, { life: 0.82 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 0.85) { e.sq = 0.25 * (e.st / 0.85); return; }
      const fireTimes = [0.85, 1.22, 1.59];
      while (e._snRing < 3 && e.st >= fireTimes[e._snRing]) {
        const k = e._snRing++;
        if (k === 0) clearList(e);
        api.sfx('bolt'); api.shake(0.14);
        const n = 7;
        for (let i = 0; i < n; i++) {
          const a = e._snBase + i * api.TAU / n + k * 0.34;
          api.shot(e, a, 7.6, 0.56, { th: 'honey', size: 1.15, life: 3.0 });
        }
        api.fx(e, 'a_hiveSpawn', e.pos, {});
      }
      if (e.st >= 2.05) { e.sq = 0; clearList(e); api.done(e, api.rand(1.6, 2.2) * enr); }
    },
  };

  moves.a_swarmHatch = {
    warn: 0.92, range: [0, 26], w: 3,
    start(e, p) {
      clearList(e);
      const a0 = api.ang(e.pos, p), p0 = clampIn(p.clone(), 1.8);
      e._shPts = [
        p0,
        clampIn(api.at(p0, a0 + 1.85, 4.5), 1.8),
        clampIn(api.at(p0, a0 - 1.85, 4.5), 1.8),
      ];
      for (const pt of e._shPts) {
        addTele(e, pt, 2.6, 0.92);
        api.fx(e, 'a_hiveWarn', pt, { R: 2.6, life: 0.88 });
      }
      api.fx(e, 'a_queenGather', e.pos, { life: 0.88 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 0.92) { e.sq = 0.28 * Math.sin(e.st * Math.PI); return; }
      if (!e.hitDone) {
        e.hitDone = true; clearList(e); api.sfx('boom'); api.shake(0.24);
        api.adds(e, { n: 4, type: 'bee', hp: 0.16, atk: 0.34, cap: 8, R: 4.0 });
        api.fx(e, 'a_hiveSpawn', e.pos, {});
        const once = new Set();
        for (const pt of e._shPts) {
          api.fx(e, 'a_hiveBlast', pt, {});
          api.hitCircle(e, pt, 2.5, 0.86, { once, slow: 0.8 });
        }
      }
      if (e.st >= 1.65) { e.sq = 0; clearList(e); api.done(e, api.rand(1.6, 2.2) * enr); }
    },
  };

  // 落點提示：地上一灘蜂蜜慢慢長大到實際範圍，正上方有蜜滴落下
  const honeyMat = () => new api.THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uK: { value: 0 }, uS: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uK, uS; varying vec2 vP;
      void main(){
        float a = atan(vP.y, vP.x), d = length(vP) * 1.12;
        float w = 0.035 * sin(a * 5.0 + uS) + 0.025 * sin(a * 9.0 - uS * 2.0);
        float rim = smoothstep(0.86, 0.89, d + w) * (1.0 - smoothstep(0.99, 1.02, d + w));
        float r = 0.2 + 0.7 * uK, pud = 1.0 - smoothstep(r - 0.03, r, d + w);
        float edge = smoothstep(r - 0.13, r - 0.09, d + w) * pud;
        float hi = 1.0 - smoothstep(0.08, 0.12, length((vP - vec2(-0.25, 0.3) * r) * vec2(0.7, 1.4)));
        vec3 c = mix(vec3(1.0, 0.70, 0.08), vec3(0.62, 0.30, 0.02), edge);
        c = mix(c, vec3(1.0, 0.94, 0.62), hi * pud);
        c = mix(c, vec3(0.42, 0.19, 0.02), rim * (1.0 - pud));
        gl_FragColor = vec4(c, max(pud * 0.78, rim * 0.9) * smoothstep(0.0, 0.08, uK));
      }`,
  });
  fx.a_honeyDropWarn = (at, o) => {
    const T = api.THREE, dur = o.dur || 0.95, R = o.R || 2.3, g = new T.Group();
    const m = honeyMat(); m.uniforms.uS.value = (at.x || 0) * 1.7 + (at.z || 0);
    const pud = new T.Mesh(new T.PlaneGeometry(R * 2.24, R * 2.24).rotateX(-Math.PI / 2), m); pud.position.y = 0.06;
    const drop = new T.Mesh(new T.SphereGeometry(0.42, 14, 10), new T.MeshBasicMaterial({ color: '#ffb81f' })); drop.scale.set(1, 1.5, 1);
    g.add(pud, drop); g.position.set(at.x, 0, at.z);
    api.addFx(g, dur, (_, k) => { m.uniforms.uK.value = k; drop.position.y = 0.4 + 7.5 * (1 - k * k); });
  };
  // 蜂蜜雨：落點先出預警圈，遠近都一樣好躲（取代貼身時躲不掉的扇形簾幕）
  moves.a_honeyRain = {
    warn: 0.95, range: [0, 26], w: 3,
    start(e, p) {
      clearList(e);
      e._hrWave = 0;
      const a0 = api.rand(0, 6.28);
      e._hrPts = [0, 1, 2, 3].map((i) => (i === 0 ? clampIn(p.clone(), 1.8) : clampIn(api.at(p, a0 + i * 2.09, 5.8), 1.8)));
      e.root.rotation.y = api.ang(e.pos, p);
      for (const q of e._hrPts) { addTele(e, q, 2.3, 0.95); api.fx(e, 'a_honeyDropWarn', q, { dur: 0.95, R: 2.3 }); }
    },
    update(e, dt, p, dist, big, enr) {
      const land = () => {
        clearList(e);
        api.sfx('boom'); api.shake(0.18);
        const once = new Set();
        for (const q of e._hrPts) { api.skFx('bPop', q, { R: 2.4, th: 'honey' }); api.hitCircle(e, q, 2.3, 0.52, { once }); }
      };
      if (e._hrWave === 0 && e.st >= 0.95) {
        e._hrWave = 1; land();
        e._hrPts = [clampIn(p.clone(), 1.8), clampIn(api.at(p, api.rand(0, 6.28), 4.8), 1.8)];
        for (const q of e._hrPts) { addTele(e, q, 2.3, 0.9); api.fx(e, 'a_honeyDropWarn', q, { dur: 0.9, R: 2.3 }); }
      } else if (e._hrWave === 1 && e.st >= 1.85) { e._hrWave = 2; land(); }
      else if (e.st >= 2.3) { clearList(e); api.done(e, api.rand(1.6, 2.2) * enr); }
    },
  };

  // 大絕「女王蜂巢號令」：2 波移動綠色安全區（全場轟炸，只留 2 個綠圈安全，第二波綠圈換位）
  moves.a_queenDecree = {
    warn: 2.0, range: [0, 26], w: 1,
    start(e, p) {
      clearList(e);
      const mkPair = (center, ang) => {
        const s1 = clampIn(api.at(center, ang, 5.6), 3.6);
        const s2 = clampIn(api.at(center, ang + Math.PI, 5.6), 3.6);
        // 若靠邊造成某側太近玩家，則改往場內側 5.6m 擺放
        const fix = (s, altA) => api.dist(s, center) < 3.8 ? clampIn(api.at(center, altA, 5.6), 3.6) : s;
        const inA = Math.atan2(-center.x, -center.z);
        return [fix(s1, inA + 0.65), fix(s2, inA - 0.65)];
      };
      const baseA = api.ang(e.pos, p) + Math.PI / 2;
      e._qPair1 = mkPair(p, baseA);
      e._qPair2 = mkPair(p, baseA + Math.PI / 2);
      for (const s of e._qPair1) addSafe(e, s, 3.2, 2.0);
      api.fx(e, 'a_queenUltGather', e.pos, {});
    },
    update(e, dt, p, dist, big, enr) {
      if (e.sub === 0) {
        e.sq = 0.25 * Math.sin(e.st * 7);
        if (e.st >= 2.0) {
          e.sub = 1; clearList(e); api.sfx('bigBoom'); api.shake(0.42);
          api.fx(e, 'a_queenStormAll', V3(0, 0, 0), {});
          api.hitOutside(e, e._qPair1, 3.2, 2.15);
          api.adds(e, { n: 3, type: 'bee', hp: 0.16, atk: 0.34, cap: 8, R: 4.0 });
          for (const s of e._qPair2) addSafe(e, s, 3.2, 1.05);
        }
      } else if (e.sub === 1) {
        if (e.st >= 3.05) {
          e.sub = 2; clearList(e); api.sfx('bigBoom'); api.shake(0.42);
          api.fx(e, 'a_queenStormAll', V3(0, 0, 0), {});
          api.hitOutside(e, e._qPair2, 3.2, 2.15);
        }
      } else if (e.st >= 3.7) {
        e.sq = 0; clearList(e); api.done(e, api.rand(1.9, 2.5) * enr);
      }
    },
  };

  sets.queenTree = ['a_spiralNeedles', 'a_swarmHatch', 'a_honeyRain'];
  ults.queenTree = { move: 'a_queenDecree', name: '女王蜂巢號令', at: [0.75, 0.5, 0.25] };

  // ==================== 7. skMage 骷髏法師（瞬移法師：出招前後瞬移、側背彈幕、真假幻影） ====================
  fx.a_mageVanish = (at) => {
    api.emit(at, { shape: 'smoke', col: '#6d2ec4', edge: '#180533', path: 'converge', n: 22, R: 2.6, R0: 0.2, H: 2.8, life: 0.38, size: 1.15, op: 0.88 });
    api.emit(at, { shape: 'star', col: '#94f8ff', edge: '#1e1c6b', path: 'burst', n: 16, R: 2.2, H: 2.6, g: 0.8, life: 0.4, size: 0.82 });
  };
  fx.a_mageAppear = (at) => {
    api.emit(at, { shape: 'flame', col: '#c46bff', edge: '#240745', path: 'ring', n: 24, R0: 0.3, R: 2.5, H: 2.6, life: 0.45, size: 1.0 });
    api.emit(at, { shape: 'star', col: '#a8fbff', edge: '#1b2069', path: 'fountain', n: 16, R: 2.0, H: 3.2, life: 0.46, size: 0.85 });
  };
  // 假身幻影：純視覺特效（無傷害、無碰撞），用於混淆玩家
  fx.a_mageDecoy = (at, o) => {
    const life = o.life || 1.15;
    api.emit(at, { shape: 'smoke', col: '#7d3ad6', edge: '#1d073d', path: 'swirl', n: 22, R0: 0.3, R: 1.25, H: 3.0, life, turn: 1.8, size: 1.25, op: 0.86 });
    api.emit(at, { shape: 'bone', col: '#f2e0ff', edge: '#331059', path: 'orbit', n: 12, R: 1.1, H: 2.4, life, turn: -1.6, size: 0.82 });
  };
  fx.a_mageFanWarn = (at, o) => {
    const ang = o.ang || 0;
    for (const off of [-0.55, 0, 0.55]) {
      api.emit(at, { shape: 'flame', col: '#d47aff', edge: '#26064a', path: 'line', n: 11, L: 9.5, W: 1.3, H: 1.4, rot: ang + off, life: 0.74, stag: 0.08, size: 0.94, op: 0.9 });
    }
    api.emit(at, { shape: 'star', col: '#94fbff', edge: '#1a276b', path: 'orbit', n: 14, R: 1.8, H: 3.2, life: 0.78, turn: 2.0, size: 0.9 });
  };
  fx.a_mageBeamWarn = (at, o) => {
    const ang = o.ang || 0, L = o.L || 17;
    api.emit(at, { shape: 'star', col: '#94fbff', edge: '#1a276b', path: 'line', n: 24, L, W: 1.9, H: 1.3, rot: ang, life: 0.82, stag: 0.08, size: 0.95, op: 0.9 });
    api.emit(at, { shape: 'flame', col: '#c46bff', edge: '#240745', path: 'orbit', n: 14, R: 2.1, H: 3.0, life: 0.84, turn: 2.2, size: 0.92 });
  };
  fx.a_mageBeamHit = (at, o) => {
    const ang = o.ang || 0, L = o.L || 17;
    api.emit(at, { shape: 'star', col: '#b8fcff', edge: '#1a286e', path: 'line', n: 36, L, W: 2.3, H: 1.6, rot: ang, life: 0.52, stag: 0.14, size: 1.3 });
    api.emit(at, { shape: 'flame', col: '#b854ff', edge: '#220642', path: 'line', n: 32, L, W: 2.5, H: 1.3, rot: ang, life: 0.58, stag: 0.14, size: 1.15 });
  };
  fx.a_runeWarn = (at, o) => {
    const R = o.R || 2.6;
    api.emit(at, { shape: 'flame', col: '#c86bff', edge: '#240647', path: 'ring', n: 16, R0: R * 0.78, R: R * 0.96, H: 0.6, life: o.life || 0.8, size: 0.9, op: 0.9 });
  };
  fx.a_runeBoom = (at, o) => {
    const R = o.R || 2.8;
    api.emit(at, { shape: 'flame', col: '#c46bff', edge: '#240647', path: 'ring', n: 28, R0: 0.4, R, H: 3.4, life: 0.72, size: 1.05 });
    api.emit(at, { shape: 'star', col: '#94fbff', edge: '#22146e', path: 'fountain', n: 22, R, H: 3.8, life: 0.76, size: 0.9 });
  };
  fx.a_bhPull = (at) => {
    api.emit(at, { shape: 'smoke', col: '#5c249e', edge: '#150429', path: 'converge', n: 22, R: 7.5, R0: 0.5, H: 2.2, life: 0.65, size: 1.32, op: 0.84 });
    api.emit(at, { shape: 'star', col: '#7bf7ee', edge: '#1a2c6e', path: 'converge', n: 16, R: 7.2, R0: 0.4, H: 2.6, life: 0.62, size: 0.88 });
  };
  fx.a_bhTile = (at, o) => {
    const R = o.R || 4.5;
    api.emit(at, { shape: 'flame', col: '#a24aff', edge: '#1c043b', path: 'ring', n: 28, R0: 0.6, R, H: 3.2, life: 0.74, size: 1.16 });
    api.emit(at, { shape: 'star', col: '#8cfaff', edge: '#1a2b6b', path: 'fountain', n: 20, R: R * 0.92, H: 4.4, life: 0.78, size: 0.96 });
  };

  // 2026-12-30 使用者：瞬移太頻繁 → 兩次瞬移之間至少隔幾秒，出招後只有被貼身才拉開
  const blinkDue = (e, sec) => (e.age || 0) - (e._bkAt ?? -99) >= sec;
  const blinkMage = (e, p, distToP, angShift) => {
    e._bkAt = e.age || 0;
    const old = e.pos.clone();
    const curA = api.ang(p, e.pos);
    const targetA = curA + (angShift ?? (Math.random() < 0.5 ? 1 : -1) * api.rand(1.3, 2.5));
    let dst = clampIn(api.at(p, targetA, distToP), 2.2);
    if (api.dist(dst, old) < 4.5) dst = clampIn(api.at(p, targetA + Math.PI, distToP), 2.2);
    api.fx(e, 'a_mageVanish', old, {});
    api.blink(e, dst.x, dst.z, 4.0);
    api.fx(e, 'a_mageAppear', e.pos, {});
    api.sfx('cast_blink');
  };

  styles.skMage = {
    spd: 0.78, cd: 1.38, keep: [7.5, 13.0], noAdds: true,
    chase(e, dt, p, dist) {
      recoverBoss(e);
      if (e._bkAt === undefined) e._bkAt = e.age || 0;
      if (blinkDue(e, 9) || (dist < 3.4 && blinkDue(e, 5))) {
        blinkMage(e, p, api.rand(7.5, 12.0));
      }
      return false;
    },
  };

  moves.a_flankBarrage = {
    warn: 0.82, range: [0, 26], w: 4,
    start(e, p) {
      clearList(e);
      // 出招前瞬移到玩家側面或背後，並在另外兩側留下假身幻影
      const side = Math.random() < 0.5 ? 1 : -1;
      if (blinkDue(e, 5)) blinkMage(e, p, 7.6, side * 1.85);
      const aReal = api.ang(p, e.pos);
      api.fx(e, 'a_mageDecoy', clampIn(api.at(p, aReal + 2.1, 7.6), 2.0), { life: 1.2 });
      api.fx(e, 'a_mageDecoy', clampIn(api.at(p, aReal - 2.1, 7.6), 2.0), { life: 1.2 });
      e._fbAng = api.ang(e.pos, p);
      e.root.rotation.y = e._fbAng;
      e.tele = api.tele(e.pos, 13.0, 0.82, { arc: 1.15, angle: e._fbAng });
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'a_mageFanWarn', e.pos, { ang: e._fbAng });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.sub === 0) {
        e.root.rotation.y = e._fbAng;
        if (e.st >= 0.82) {
          e.sub = 1; clearList(e); api.sfx('bolt'); api.shake(0.16);
          for (let i = 0; i < 5; i++) {
            const a = e._fbAng + (i - 2) * 0.28;
            api.shot(e, a, i === 2 ? 7.2 : 8.8, 0.46, { homing: i === 2, th: 'dark', size: i === 2 ? 1.45 : 1.15, life: 2.4 });
          }
        }
      } else if (e.sub === 1 && e.st >= 1.25) {
        e.sub = 2;
        if (dist < 4 && blinkDue(e, 4)) blinkMage(e, p, 11.2, (Math.random() < 0.5 ? 1 : -1) * 2.2);
      } else if (e.st >= 1.55) {
        clearList(e); api.done(e, api.rand(1.4, 2.0) * enr);
      }
    },
  };

  moves.a_mirrorIllusion = {
    warn: 0.88, range: [0, 26], w: 4,
    start(e, p) {
      clearList(e);
      const base = api.rand(0, api.TAU);
      const pts = [0, 1, 2].map(i => clampIn(api.at(p, base + i * api.TAU / 3, 7.8), 2.2));
      api.fx(e, 'a_mageVanish', e.pos.clone(), {});
      api.blink(e, pts[0].x, pts[0].z, 4.0); e._bkAt = e.age || 0;
      api.fx(e, 'a_mageAppear', e.pos, {});
      api.sfx('cast_blink');
      // 另外兩角放上逼真假身混淆視聽，真身會有亮青星紋光束蓄力
      api.fx(e, 'a_mageDecoy', pts[1], { life: 1.3 });
      api.fx(e, 'a_mageDecoy', pts[2], { life: 1.3 });
      e._miAng = api.ang(e.pos, p);
      e._miOrig = e.pos.clone();
      e.root.rotation.y = e._miAng;
      e.tele = api.tele(e._miOrig, 0, 0.88, { rect: [17.0, 2.4], angle: e._miAng });
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'a_mageBeamWarn', e._miOrig, { ang: e._miAng, L: 17.0 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.sub === 0) {
        e.root.rotation.y = e._miAng;
        if (e.st >= 0.88) {
          e.sub = 1; clearList(e); api.sfx('thunder'); api.shake(0.28);
          api.fx(e, 'a_mageBeamHit', e._miOrig, { ang: e._miAng, L: 17.0 });
          api.hitRect(e, e._miOrig, e._miAng, 16.8, 2.3, 0.62, { push: 1.0 });
          for (const off of [-0.4, 0.4]) api.shot(e, e._miAng + off, 7.0, 0.36, { homing: true, th: 'dark', size: 1.25, life: 2.2 });
        }
      } else if (e.sub === 1 && e.st >= 1.35) {
        e.sub = 2;
        if (dist < 4 && blinkDue(e, 4)) blinkMage(e, p, 10.5, Math.PI * 0.85);
      } else if (e.st >= 1.65) {
        clearList(e); api.done(e, api.rand(1.5, 2.1) * enr);
      }
    },
  };

  moves.a_blinkCross = {
    warn: 0.85, range: [0, 26], w: 3,
    start(e, p) {
      clearList(e);
      if (blinkDue(e, 5)) blinkMage(e, p, 6.0, (Math.random() < 0.5 ? 1 : -1) * 1.4);
      const a0 = api.ang(e.pos, p), p0 = clampIn(p.clone(), 1.8);
      e._bcPts = [
        p0,
        clampIn(api.at(p0, a0 + Math.PI / 2, 4.2), 1.8),
        clampIn(api.at(p0, a0 - Math.PI / 2, 4.2), 1.8),
      ];
      for (const pt of e._bcPts) {
        addTele(e, pt, 2.6, 0.85);
        api.fx(e, 'a_runeWarn', pt, { R: 2.6, life: 0.82 });
      }
      api.anim(e, 'cast', { loop: false });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.sub === 0 && e.st >= 0.85) {
        e.sub = 1; clearList(e); api.sfx('boom'); api.shake(0.24);
        const once = new Set();
        for (const pt of e._bcPts) {
          api.fx(e, 'a_runeBoom', pt, { R: 2.6 });
          api.hitCircle(e, pt, 2.5, 0.66, { once });
        }
      } else if (e.sub === 1 && e.st >= 1.28) {
        e.sub = 2;
        if (dist < 4 && blinkDue(e, 4)) blinkMage(e, p, 12.2, Math.PI);
      } else if (e.st >= 1.58) {
        clearList(e); api.done(e, api.rand(1.4, 2.0) * enr);
      }
    },
  };

  // 大絕「虛空星陣」：全場反轉棋盤格符文轟炸＋輕微黑洞引力＋波間瞬移（3 波覆蓋 >90% 全場）
  moves.a_blackHole = {
    warn: 1.95, range: [0, 26], w: 1,
    start(e, p) {
      clearList(e);
      blinkMage(e, p, 9.5, Math.PI);
      const R = api.arena() - 0.5, S = 8.4;
      e._bhCenter = p.clone();
      e._bhR = 4.5;
      e._bhPullT = 0;
      const buildParity = (par) => {
        const list = [];
        for (let ix = -4; ix <= 4; ix++) {
          for (let iz = -4; iz <= 4; iz++) {
            if (((ix + iz) & 1) !== par) continue;
            const pt = V3(p.x + ix * S, 0, p.z + iz * S);
            if (Math.hypot(pt.x, pt.z) <= R + 1.2) list.push(pt);
          }
        }
        return list;
      };
      e._bhEven = buildParity(0);
      e._bhOdd = buildParity(1);
      for (const pt of e._bhEven) addTele(e, pt, e._bhR, 1.95);
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'a_bhPull', e._bhCenter, {});
    },
    update(e, dt, p, dist, big, enr) {
      const boomTiles = (list) => {
        clearList(e); api.sfx('bigBoom'); api.shake(0.42);
        const once = new Set();
        for (const pt of list) api.hitCircle(e, pt, e._bhR - 0.1, 1.30, { once });
        // 只在離玩家最近的 4 個格子播粒子（嚴控同時 emit <= 10）
        const near = [...list].sort((a, b) => api.dist(a, p) - api.dist(b, p)).slice(0, 4);
        for (const pt of near) api.fx(e, 'a_bhTile', pt, { R: e._bhR });
        api.skFx('bNova', near[0] || p, { R: 7.5, th: 'dark' });
      };
      // 第一波蓄力時施加輕微黑洞引力，玩家邊抗引力邊走入斜角安全格
      if (e.sub === 0) {
        if (e.st >= 0.2) {
          for (const pl of api.players()) {
            if (pl.state === 'dodge') continue;
            const dx = e._bhCenter.x - pl.pos.x, dz = e._bhCenter.z - pl.pos.z, L = Math.hypot(dx, dz);
            if (L > 0.4 && L < 10) {
              pl.pos.x += dx / L * 1.25 * dt; pl.pos.z += dz / L * 1.25 * dt;
              api.clampArena(pl.pos);
            }
          }
        }
        if (e.st >= e._bhPullT + 0.55) { e._bhPullT = e.st; api.fx(e, 'a_bhPull', e._bhCenter, {}); }
        if (e.st >= 1.95) {
          e.sub = 1; boomTiles(e._bhEven);
          for (const pt of e._bhOdd) addTele(e, pt, e._bhR, 0.9);
        }
      } else if (e.sub === 1) {
        if (e.st >= 2.85) {
          e.sub = 2; boomTiles(e._bhOdd);
          for (const pt of e._bhEven) addTele(e, pt, e._bhR, 0.9);
        }
      } else if (e.sub === 2) {
        if (e.st >= 3.75) { e.sub = 3; boomTiles(e._bhEven); }
      } else if (e.st >= 4.25) {
        clearList(e); api.done(e, api.rand(1.8, 2.4) * enr);
      }
    },
  };

  sets.skMage = ['a_flankBarrage', 'a_mirrorIllusion', 'a_blinkCross'];
  ults.skMage = { move: 'a_blackHole', name: '虛空星陣', at: [0.75, 0.5, 0.25] };

  // ==================== 8. rockScorpion 岩甲蠍王（潛地伏擊：地面隆起追人≤3秒、破土連襲2~3次、現身給打） ====================
  fx.a_sandDig = (at) => {
    api.emit(at, { shape: 'rock', col: '#b88b4b', edge: '#2e1d08', path: 'burst', n: 26, R: 2.8, H: 2.8, g: 2.8, life: 0.6, size: 1.02 });
    api.emit(at, { shape: 'smoke', col: '#dfc07c', edge: '#4f3813', path: 'ring', n: 18, R0: 0.4, R: 2.6, H: 1.1, life: 0.65, size: 1.25, op: 0.84 });
  };
  fx.a_sandRidge = (at) => {
    api.emit(at, { shape: 'rock', col: '#c49854', edge: '#2e1c08', path: 'fountain', n: 14, R: 1.6, H: 2.0, life: 0.36, size: 0.95 });
    api.emit(at, { shape: 'smoke', col: '#e3c482', edge: '#4f3813', path: 'ring', n: 10, R0: 0.3, R: 1.8, H: 0.7, life: 0.38, size: 1.15, op: 0.84 });
  };
  fx.a_eruptWarn = (at, o) => {
    const R = o.R || 3.4;
    api.emit(at, { shape: 'rock', col: '#d4a152', edge: '#2b1906', path: 'ring', n: 20, R0: R * 0.78, R: R * 0.96, H: 0.6, life: o.life || 0.72, size: 0.96, op: 0.92 });
  };
  fx.a_rockErupt = (at, o) => {
    const R = o.R || 3.4;
    api.emit(at, { shape: 'rock', col: '#b88b4a', edge: '#2b1a07', path: 'fountain', n: 44, R, H: 5.2, life: 0.86, size: 1.28 });
    api.emit(at, { shape: 'shard', col: '#e3cca0', edge: '#3d2c12', path: 'burst', n: 28, R, H: 3.6, g: 2.8, life: 0.8, size: 1.05 });
    api.emit(at, { shape: 'smoke', col: '#e2c280', edge: '#4f3813', path: 'ring', n: 24, R0: 0.5, R, H: 1.6, life: 0.88, size: 1.38, op: 0.85 });
    api.skFx('bSlam', at, { R, th: 'sand' });
  };
  fx.a_venomWarn = (at, o) => {
    const ang = o.ang || 0;
    for (const off of [-0.6, 0, 0.6]) {
      api.emit(at, { shape: 'drop', col: '#8cff42', edge: '#0f3304', path: 'line', n: 10, L: 6.4, W: 1.4, H: 1.1, rot: ang + off, life: 0.7, stag: 0.08, size: 0.98, op: 0.92 });
    }
  };
  fx.a_venomArcHit = (at, o) => {
    const ang = o.ang || 0;
    for (const off of [-0.55, 0, 0.55]) {
      api.emit(at, { shape: 'shard', col: '#7ef538', edge: '#0f3004', path: 'line', n: 16, L: 6.4, W: 1.9, H: 1.4, rot: ang + off, life: 0.5, stag: 0.1, size: 1.25 });
    }
    api.skFx('bSwing', at, { R: 6.4, rot: ang, arc: 1.9, th: 'sand' });
  };
  fx.a_venomLine = (at, o) => {
    const L = o.L || 13.0, ang = o.ang || 0;
    api.emit(at, { shape: 'shard', col: '#7ef538', edge: '#0f3004', path: 'line', n: 36, L, W: 2.0, H: 1.5, rot: ang, life: 0.54, stag: 0.14, size: 1.32 });
    api.emit(at, { shape: 'drop', col: '#b8ff54', edge: '#153b06', path: 'line', n: 26, L, W: 2.0, H: 1.1, rot: ang, life: 0.58, stag: 0.14, size: 1.05 });
  };
  fx.a_rockUltGather = (at) => {
    api.emit(at, { shape: 'rock', col: '#b88a48', edge: '#2e1c08', path: 'swirl', n: 34, R0: 5.0, R: 1.0, H: 3.8, life: 1.35, turn: 1.6, size: 1.08 });
  };
  fx.a_canyonWall = (at, o) => {
    const ang = o.ang || 0, L = o.L || 42, W = o.W || 18;
    api.emit(at, { shape: 'rock', col: '#ab7e42', edge: '#291907', path: 'line', n: 50, L, W: W * 0.78, H: 4.5, rot: ang, life: 0.68, stag: 0.18, size: 1.38 });
    api.emit(at, { shape: 'smoke', col: '#e3c482', edge: '#4d3612', path: 'line', n: 32, L, W: W * 0.82, H: 2.0, rot: ang, life: 0.74, stag: 0.18, size: 1.52, op: 0.84 });
  };

  styles.rockScorpion = {
    spd: 1.05, cd: 1.15, keep: [0, 4.5], noAdds: true,
    chase(e, dt, p, dist, v) {
      // 被打斷／暈眩回追擊時立刻復原地面現身，絕不卡在地下或隱身
      if (e._inMove) { e._inMove = false; api.hide(e, false); e.root.position.y = 0; clearList(e); e._burrow = null; e._surfCd = 1.9; }
      e._surfCd = Math.max(0, (e._surfCd || 0) - dt);
      if (e._burrow) {
        e._burrow.t += dt;
        api.moveToward(e, p.x, p.z, v * 1.48, dt);
        api.clampArena(e.pos);
        e._burrow.tr += dt;
        if (e._burrow.tr >= 0.16) {
          e._burrow.tr = 0;
          api.fx(e, 'a_sandRidge', V3(e.pos.x, 0.08, e.pos.z), {});
        }
        e.styMove = true;
        // 潛地追擊最多 2.0 秒，或貼近玩家立刻破土現身給打
        if (e._burrow.t >= 2.0 || dist < 3.1) {
          e._burrow = null;
          e._surfCd = 2.2;
          api.hide(e, false);
          e.root.position.y = 0;
          api.sfx('boom');
          api.fx(e, 'a_rockErupt', e.pos, { R: 2.7 });
        }
        return true;
      }
      if (e.hidden) api.hide(e, false);
      if (e.root.position.y !== 0) e.root.position.y = 0;
      if (e._surfCd <= 0 && dist > 4.2 && e.cd > 0.35) {
        e._burrow = { t: 0, tr: 0 };
        api.fx(e, 'a_sandDig', e.pos, {});
        api.sfx('boom');
        api.hide(e, true);
        return true;
      }
      return false;
    },
  };

  // 連環破土突襲：2 次（半血以下 3 次）快速潛地破土，每次潛地僅 0.8s 並在每次破土後短暫現身，最後留長空檔給打
  moves.a_burrowChain = {
    warn: 0.95, range: [0, 20], w: 4,
    start(e, p) {
      clearList(e);
      e._inMove = true; e._burrow = null;
      api.hide(e, false); e.root.position.y = 0;
      e._bcCount = e.hp < e.maxHp * 0.6 ? 3 : 2;
      e._bcIdx = 0;
      e._bcPhase = 'dive'; // dive -> hide -> surface
      e._bcT = 0;
      e._bcTr = 0;
      e._bcFrom = e.pos.clone();
      e._bcTo = clampIn(p.clone(), 1.8);
      e.tele = api.tele(e._bcTo, 3.4, 0.95);
      api.fx(e, 'a_sandDig', e.pos, {});
      api.fx(e, 'a_eruptWarn', e._bcTo, { R: 3.4, life: 0.9 });
      api.sfx('boom');
    },
    update(e, dt, p, dist, big, enr) {
      const u = e.st - e._bcT;
      if (e._bcPhase === 'dive') {
        if (u < 0.2) {
          e.root.position.y = -1.8 * (u / 0.2);
        } else {
          e._bcPhase = 'hide'; e._bcT = e.st; e._bcTr = 0;
          api.hide(e, true);
        }
      } else if (e._bcPhase === 'hide') {
        const dur = e._bcIdx === 0 ? 0.75 : 0.72;
        const k = api.clamp(u / dur, 0, 1);
        e.pos.lerpVectors(e._bcFrom, e._bcTo, k);
        if (u >= e._bcTr) {
          e._bcTr = u + 0.18;
          api.fx(e, 'a_sandRidge', V3(e.pos.x, 0.08, e.pos.z), {});
        }
        if (u >= dur) {
          e._bcPhase = 'surface'; e._bcT = e.st;
          e.pos.copy(e._bcTo); e.root.position.y = 0; e.sq = -0.3;
          api.hide(e, false);
          clearList(e); api.sfx('bigBoom'); api.shake(0.34);
          api.fx(e, 'a_rockErupt', e._bcTo, { R: 3.4 });
          api.hitCircle(e, e._bcTo, 3.3, 0.6, { push: 1.5 });
        }
      } else {
        // 破土後清楚現身給玩家打！
        e.sq = -0.3 * Math.max(0, 1 - u / 0.35);
        const stay = e._bcIdx + 1 < e._bcCount ? 0.62 : 0.95;
        if (u >= stay) {
          e._bcIdx++;
          if (e._bcIdx < e._bcCount) {
            e._bcPhase = 'dive'; e._bcT = e.st;
            e._bcFrom = e.pos.clone();
            e._bcTo = clampIn(p.clone(), 1.8);
            e.tele = api.tele(e._bcTo, 3.4, 0.92);
            api.fx(e, 'a_sandDig', e.pos, {});
            api.fx(e, 'a_eruptWarn', e._bcTo, { R: 3.4, life: 0.88 });
            api.sfx('boom');
          } else {
            e._inMove = false; e._surfCd = 2.4; e.root.position.y = 0; e.sq = 0;
            clearList(e); api.done(e, api.rand(1.9, 2.5) * enr);
          }
        }
      }
    },
  };

  moves.a_sandTremor = {
    warn: 0.95, range: [0, 18], w: 3,
    start(e, p) {
      clearList(e);
      e._inMove = true; e._burrow = null;
      api.hide(e, false); e.root.position.y = 0;
      const a = api.ang(e.pos, p);
      e._stAng = a;
      e._stPts = [3.6, 7.6, 11.6].map(d => clampIn(api.at(e.pos, a, d), 1.8));
      e.root.rotation.y = a;
      e._stPts.forEach((pt, i) => {
        addTele(e, pt, 2.9, 0.95 + i * 0.24);
        api.fx(e, 'a_eruptWarn', pt, { R: 2.9, life: 0.9 + i * 0.24 });
      });
      api.fx(e, 'a_sandDig', e.pos, {});
    },
    update(e, dt, p, dist, big, enr) {
      e.root.rotation.y = e._stAng;
      const times = [0.95, 1.19, 1.43];
      while (e.sub < 3 && e.st >= times[e.sub]) {
        const idx = e.sub++;
        const pt = e._stPts[idx];
        api.sfx('bigBoom'); api.shake(0.28);
        api.fx(e, 'a_rockErupt', pt, { R: 2.9 });
        api.hitCircle(e, pt, 2.8, 0.86, { push: 1.4 });
        if (idx === 1) api.hazard(e, pt.x, pt.z, 2.4, 3.2, 'sand');
      }
      if (e.st >= 2.05) { e._inMove = false; e._surfCd = 1.6; clearList(e); api.done(e, api.rand(1.7, 2.3) * enr); }
    },
  };

  moves.a_venomTail = {
    warn: 0.78, range: [0, 14], w: 3,
    start(e, p) {
      clearList(e);
      e._inMove = true; e._burrow = null;
      api.hide(e, false); e.root.position.y = 0;
      e._vtAng = api.ang(e.pos, p);
      e._vtOrig = e.pos.clone();
      e.root.rotation.y = e._vtAng;
      e.tele = api.tele(e._vtOrig, 6.4, 0.78, { arc: 1.9, angle: e._vtAng });
      api.fx(e, 'a_venomWarn', e._vtOrig, { ang: e._vtAng });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.sub === 0) {
        e.lean = -0.3 * Math.min(1, e.st / 0.78);
        if (e.st >= 0.78) {
          e.sub = 1; e.lean = 0.32;
          clearList(e); api.sfx('swing3'); api.shake(0.24);
          api.fx(e, 'a_venomArcHit', e._vtOrig, { ang: e._vtAng });
          api.hitArc(e, e._vtOrig, 6.3, e._vtAng, 1.9, 0.74, { slow: 1.4 });
          e._vtAng = api.ang(e.pos, p); e._vtOrig = e.pos.clone();
          e.root.rotation.y = e._vtAng;
          e.tele = api.tele(e._vtOrig, 0, 0.62, { rect: [13.0, 2.1], angle: e._vtAng });
          api.fx(e, 'a_venomWarn', e._vtOrig, { ang: e._vtAng });
        }
      } else if (e.sub === 1) {
        e.lean = -0.24 * Math.min(1, (e.st - 0.78) / 0.62);
        if (e.st >= 1.4) {
          e.sub = 2; e.lean = 0.34;
          clearList(e); api.sfx('swing3'); api.shake(0.26);
          api.fx(e, 'a_venomLine', e._vtOrig, { L: 13.0, ang: e._vtAng });
          api.hitRect(e, e._vtOrig, e._vtAng, 12.8, 2.0, 0.72, { slow: 1.4 });
        }
      } else if (e.st >= 2.0) {
        e.lean = 0; e._inMove = false; e._surfCd = 1.6; clearList(e); api.done(e, api.rand(1.7, 2.3) * enr);
      }
    },
  };

  // 大絕「沙海崩裂」：3 波旋轉岩崩牆封鎖全場，只留一道寬 5.8m 的峽谷安全通道（玩家鑽入旋轉峽谷躲避，3 波覆蓋 100%）
  moves.a_rockslide = {
    warn: 1.95, range: [0, 26], w: 1,
    start(e, p) {
      clearList(e);
      e._inMove = true; e._burrow = null;
      api.hide(e, false); e.root.position.y = 0;
      const L = api.arena() * 2 + 4, wallW = 24, gapHalf = 2.9;
      const baseA = api.ang(e.pos, p);
      const mkWave = (ang) => {
        const perp = ang + Math.PI / 2;
        // 往場內側偏 5.6m 畫安全峽谷，確保靠場邊時峽谷也在場內、且玩家原本站位在岩崩區內（離安全口僅 2.7m）
        const candA = V3(p.x + Math.sin(perp) * 5.6, 0, p.z + Math.cos(perp) * 5.6);
        const candB = V3(p.x - Math.sin(perp) * 5.6, 0, p.z - Math.cos(perp) * 5.6);
        const safeMid = Math.hypot(candA.x, candA.z) <= Math.hypot(candB.x, candB.z) ? candA : candB;
        const off = gapHalf + wallW / 2;
        const mkSide = (s) => {
          const m = V3(safeMid.x + Math.sin(perp) * s * off, 0, safeMid.z + Math.cos(perp) * s * off);
          return V3(m.x - Math.sin(ang) * (L / 2), 0, m.z - Math.cos(ang) * (L / 2));
        };
        return { ang, L, wallW, sides: [mkSide(1), mkSide(-1)] };
      };
      e._rcWaves = [mkWave(baseA), mkWave(baseA + Math.PI / 3), mkWave(baseA + Math.PI * 2 / 3)];
      for (const s of e._rcWaves[0].sides) addTele(e, s, 0, 1.95, { rect: [L, wallW], angle: e._rcWaves[0].ang });
      api.fx(e, 'a_rockUltGather', e.pos, {});
    },
    update(e, dt, p, dist, big, enr) {
      const crash = (idx) => {
        const w = e._rcWaves[idx];
        clearList(e); api.sfx('bigBoom'); api.shake(0.45);
        const once = new Set();
        for (const s of w.sides) {
          api.fx(e, 'a_canyonWall', s, { ang: w.ang, L: w.L, W: w.wallW });
          api.hitRect(e, s, w.ang, w.L, w.wallW - 0.25, 1.24, { once, push: 1.4 });
        }
      };
      if (e.sub === 0) {
        e.sq = 0.26 * Math.sin(e.st * 8);
        if (e.st >= 1.95) {
          e.sub = 1; crash(0);
          const w1 = e._rcWaves[1];
          for (const s of w1.sides) addTele(e, s, 0, 0.9, { rect: [w1.L, w1.wallW], angle: w1.ang });
        }
      } else if (e.sub === 1) {
        if (e.st >= 2.85) {
          e.sub = 2; crash(1);
          const w2 = e._rcWaves[2];
          for (const s of w2.sides) addTele(e, s, 0, 0.9, { rect: [w2.L, w2.wallW], angle: w2.ang });
        }
      } else if (e.sub === 2) {
        if (e.st >= 3.75) { e.sub = 3; crash(2); }
      } else if (e.st >= 4.25) {
        e.sq = 0; e._inMove = false; e._surfCd = 2.0; clearList(e); api.done(e, api.rand(1.9, 2.5) * enr);
      }
    },
  };

  sets.rockScorpion = ['a_burrowChain', 'a_sandTremor', 'a_venomTail'];
  ults.rockScorpion = { move: 'a_rockslide', name: '沙海崩裂', at: [0.75, 0.5, 0.25] };

  return { moves, fx, sets, ults, styles };
}
