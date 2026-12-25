// Boss 專屬招式 A：迷途骷髏將軍、史萊姆國王、草冠王、毒刺蜂隊長、古樹守衛、蜂后巨樹、骷髏法師、岩甲蠍王
export default function installA(api) {
  const moves = {}, fx = {}, sets = {}, ults = {};
  const V3 = (x, y, z) => new api.THREE.Vector3(x, y, z);
  const clampIn = (p, pad = 1.2) => {
    const M = Math.max(4, api.arena() - pad), L = Math.hypot(p.x, p.z);
    if (L > M) { p.x *= M / L; p.z *= M / L; }
    return p;
  };
  const clearList = (e) => {
    if (e._teles) { for (const t of e._teles) if (t) t.dead = true; e._teles = null; }
  };
  const addTele = (e, pos, R, dur, o) => {
    const t = api.tele(pos, R, dur, o);
    if (!e._teles) e._teles = [];
    e._teles.push(t);
    return t;
  };

  // ==================== 1. general 迷途骷髏將軍 ====================
  fx.a_genGather = (at, o) => {
    api.emit(at, { shape: 'smoke', col: '#8e6ee8', edge: '#2a184a', path: 'converge', n: 26, R: o.R || 4.2, R0: 0.4, H: 2.4, life: o.life || 0.9, size: 1.05, op: 0.85 });
    api.emit(at, { shape: 'bone', col: '#fff5e0', edge: '#3a2554', path: 'orbit', n: 16, R: 2.0, H: 2.2, life: o.life || 0.9, turn: 1.2, size: 0.78 });
  };
  fx.a_boneCage = (at, o) => {
    const r0 = o.r0 || 1.7, r1 = o.r1 || 4.6;
    api.emit(at, { shape: 'bone', col: '#fff9ea', edge: '#321f4d', path: 'ring', n: 56, R0: r0 + 0.2, R: r1 - 0.15, H: 4.0, life: 1.1, stag: 0.12, size: 1.12 });
    api.emit(at, { shape: 'flame', col: '#9d7bff', edge: '#28154d', path: 'ring', n: 44, R0: r0 + 0.25, R: r1 - 0.1, H: 2.7, life: 0.95, stag: 0.1, size: 0.88 });
    api.emit(at, { shape: 'smoke', col: '#7d5ec4', edge: '#261742', path: 'ring', n: 34, R0: r0, R: r1, H: 1.1, life: 1.15, size: 1.18, op: 0.84 });
    api.skFx('bWave', at, { R: r1, th: 'soul' });
  };
  fx.a_soulSwordLine = (at, o) => {
    const L = o.L || 13, ang = o.ang || 0;
    api.emit(at, { shape: 'sword', col: '#ecfbff', edge: '#2b1457', path: 'line', n: 28, L, W: 1.45, H: 1.45, rot: ang, life: 0.52, stag: 0.2, size: 1.3, spin: 0.12 });
    api.emit(at, { shape: 'flame', col: '#8d72ff', edge: '#241447', path: 'line', n: 26, L, W: 1.55, H: 1.0, rot: ang, life: 0.58, stag: 0.2, size: 0.9 });
    api.emit(at, { shape: 'smoke', col: '#c7b8f5', edge: '#3c2966', path: 'line', n: 18, L, W: 1.6, H: 0.7, rot: ang, life: 0.62, stag: 0.2, size: 1.0, op: 0.76 });
  };
  fx.a_genUltGather = (at) => {
    api.emit(at, { shape: 'flame', col: '#a484ff', edge: '#26124d', path: 'converge', n: 38, R: 6.5, R0: 0.5, H: 3.4, life: 1.8, size: 0.98 });
    api.skFx('bGather', at, { R: 3.4, x: 1.8, dur: 1.85, th: 'soul' });
  };
  fx.a_ghostLane = (at, o) => {
    const L = o.L || 24, ang = o.ang || 0;
    api.emit(at, { shape: 'bone', col: '#fff7e0', edge: '#321d52', path: 'line', n: 18, L, W: 2.3, H: 1.7, rot: ang, life: 0.45, stag: 0.26, size: 1.15 });
    api.emit(at, { shape: o.w2 ? 'smoke' : 'sword', col: o.w2 ? '#9a78f0' : '#dcf5ff', edge: '#26144a', path: 'line', n: 16, L, W: 2.3, H: 1.3, rot: ang, life: 0.48, stag: 0.26, size: o.w2 ? 1.3 : 1.2, spin: o.w2 ? 0.5 : 0.08, op: o.w2 ? 0.86 : 1 });
  };

  moves.a_boneCage = {
    warn: 1.1, range: [0, 12], w: 3,
    start(e, p) {
      clearList(e);
      e.cage = clampIn(p.clone(), 1.5);
      e.tele = api.tele(e.cage, 4.6, 1.1, { rIn: 1.7 });
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'a_genGather', e.pos, { R: 3.8, life: 0.95 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 1.1) { e.sq = 0.22 * (e.st / 1.1); return; }
      if (!e.hitDone) {
        e.hitDone = true; api.clearTele(e); api.sfx('boom'); api.shake(0.28);
        api.fx(e, 'a_boneCage', e.cage, { r0: 1.7, r1: 4.6 });
        api.hitCircle(e, e.cage, 4.6, 1.35, { rIn: 1.7 });
      }
      if (e.st > 1.85) api.done(e, api.rand(1.8, 2.5) * enr);
    },
  };

  moves.a_soulSwords = {
    warn: 0.95, range: [1.5, 14], w: 3,
    start(e, p) {
      clearList(e);
      e._swAng = api.ang(e.pos, p);
      e._swOrig = e.pos.clone();
      e.root.rotation.y = e._swAng;
      e.tele = api.tele(e._swOrig, 0, 0.95, { rect: [13, 1.8], angle: e._swAng });
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'a_genGather', e.pos, { R: 3.2, life: 0.85 });
    },
    update(e, dt, p, dist, big, enr) {
      const fire = () => {
        api.clearTele(e); api.sfx('swing3'); api.shake(0.18);
        api.fx(e, 'a_soulSwordLine', e._swOrig, { L: 13, ang: e._swAng });
        api.hitRect(e, e._swOrig, e._swAng, 13, 1.7, 0.62);
      };
      if (e.sub === 0) {
        e.root.rotation.y = e._swAng;
        if (e.st >= 0.95) {
          fire(); e.sub = 1;
          e._swAng = api.ang(e.pos, p); e._swOrig = e.pos.clone();
          e.tele = api.tele(e._swOrig, 0, 0.62, { rect: [13, 1.8], angle: e._swAng });
          api.anim(e, 'swing', { loop: false, speed: 1.1 });
        }
      } else if (e.sub === 1) {
        e.root.rotation.y = e._swAng;
        if (e.st >= 1.57) {
          fire(); e.sub = 2;
          e._swAng = api.ang(e.pos, p); e._swOrig = e.pos.clone();
          e.tele = api.tele(e._swOrig, 0, 0.62, { rect: [13, 1.8], angle: e._swAng });
          api.anim(e, 'swing', { loop: false, speed: 1.1 });
        }
      } else if (e.sub === 2) {
        e.root.rotation.y = e._swAng;
        if (e.st >= 2.19) { fire(); e.sub = 3; }
      } else if (e.st >= 2.75) {
        clearList(e); api.done(e, api.rand(1.9, 2.6) * enr);
      }
    },
  };

  moves.a_ghostLegion = {
    warn: 1.9, range: [0, 22], w: 1,
    start(e, p) {
      clearList(e);
      const R = Math.min(13, api.arena() - 1);
      const sweepAng = Math.PI / 2;   // 由左往右橫越全場，中間留有可站空道
      e._legAng = sweepAng;
      e._legLen = R * 2;
      e._lanes = [];
      const baseZ = api.clamp(p.z, -R + 3, R - 3);
      for (const off of [-10.0, -5.0, 0, 5.0, 10.0]) {
        const z = baseZ + off;
        if (Math.abs(z) <= R - 1.2 && e._lanes.length < 4) e._lanes.push(V3(-R, 0, z));
      }
      if (!e._lanes.some(pt => Math.abs(pt.z - baseZ) < 0.5)) e._lanes[0] = V3(-R, 0, baseZ);
      for (const pt of e._lanes) addTele(e, pt, 0, 1.9, { rect: [e._legLen, 2.6], angle: sweepAng });
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'a_genUltGather', e.pos, {});
    },
    update(e, dt, p, dist, big, enr) {
      if (e.sub === 0) {
        e.sq = 0.25 * Math.sin(e.st * 8);
        if (e.st >= 1.9) {
          e.sub = 1; clearList(e); api.sfx('bigBoom'); api.shake(0.35);
          const once = new Set();
          for (const pt of e._lanes) {
            api.fx(e, 'a_ghostLane', pt, { L: e._legLen, ang: e._legAng, w2: false });
            api.hitRect(e, pt, e._legAng, e._legLen, 2.5, 2.0, { once });
          }
          for (const pt of e._lanes) addTele(e, pt, 0, 0.72, { rect: [e._legLen, 2.6], angle: e._legAng });
        }
      } else if (e.sub === 1) {
        if (e.st >= 2.62) {
          e.sub = 2; clearList(e); api.sfx('wave'); api.shake(0.32);
          const once = new Set();
          for (const pt of e._lanes) {
            api.fx(e, 'a_ghostLane', pt, { L: e._legLen, ang: e._legAng, w2: true });
            api.hitRect(e, pt, e._legAng, e._legLen, 2.5, 2.0, { once });
          }
        }
      } else if (e.st >= 3.45) {
        clearList(e); api.done(e, api.rand(2.0, 2.6) * enr);
      }
    },
  };

  sets.general = ['swing', 'a_boneCage', 'a_soulSwords'];
  ults.general = { move: 'a_ghostLegion', name: '亡魂軍團', at: [0.75, 0.5, 0.25] };

  // ==================== 2. slimeKing 史萊姆國王 ====================
  fx.a_slimeSplash = (at, o) => {
    const R = o.R || 2.8, n = o.n || 32;
    api.emit(at, { shape: 'drop', col: '#42dcff', edge: '#0c4c73', path: 'burst', n, R, H: 2.5 + R * 0.35, g: 2.6, life: 0.8, size: 0.96 });
    api.emit(at, { shape: 'dot', col: '#c4f8ff', edge: '#157aa8', path: 'ring', n: Math.round(n * 0.72), R0: R * 0.25, R, H: 1.65, life: 0.82, size: 0.78 });
    api.emit(at, { shape: 'smoke', col: '#84e4ff', edge: '#14608a', path: 'ring', n: Math.round(n * 0.5), R0: R * 0.2, R, H: 0.85, life: 0.9, size: 1.15, op: 0.78 });
  };
  fx.a_slimeSpout = (at) => {
    api.emit(at, { shape: 'drop', col: '#4ee0ff', edge: '#0a4870', path: 'fountain', n: 40, R: 3.4, H: 4.8, life: 0.9, stag: 0.15, size: 0.88 });
    api.emit(at, { shape: 'dot', col: '#d4fcff', edge: '#1b82b0', path: 'fountain', n: 26, R: 3.8, H: 4.2, life: 0.95, stag: 0.12, size: 0.68 });
  };
  fx.a_slimeUltGather = (at) => {
    api.emit(at, { shape: 'drop', col: '#4ae0ff', edge: '#0c4b75', path: 'converge', n: 36, R: 5.0, R0: 0.5, H: 2.8, life: 0.45, size: 0.9 });
    api.emit(at, { shape: 'dot', col: '#c8faff', edge: '#13719e', path: 'swirl', n: 24, R0: 2.6, R: 0.8, H: 3.2, life: 0.5, turn: 1.5, size: 0.7 });
  };
  fx.a_slimeShadow = (at) => {
    api.emit(at, { shape: 'smoke', col: '#134e70', edge: '#082236', path: 'ring', n: 16, R0: 0.4, R: 3.0, H: 0.25, life: 0.34, size: 1.55, op: 0.84 });
  };
  fx.a_slimeMegaLand = (at, o) => {
    const R = o.R || 5.4;
    api.emit(at, { shape: 'drop', col: '#3ad4ff', edge: '#09436b', path: 'fountain', n: 64, R, H: 5.2, life: 1.05, stag: 0.12, size: 1.05 });
    api.emit(at, { shape: 'dot', col: '#d6fcff', edge: '#1273a3', path: 'ring', n: 54, R0: 1.0, R: R * 1.02, H: 2.5, life: 0.98, size: 0.92 });
    api.emit(at, { shape: 'smoke', col: '#7ae3ff', edge: '#105c87', path: 'ring', n: 44, R0: 0.8, R, H: 1.35, life: 1.15, size: 1.4, op: 0.84 });
    api.emit(at, { shape: 'drop', col: '#78ffd6', edge: '#0e635a', path: 'burst', n: 36, R: R * 0.95, H: 3.8, g: 3.2, life: 0.95, size: 0.86 });
    api.skFx('bSlam', at, { R, th: 'slime' });
  };

  moves.a_slimeBounce3 = {
    warn: 0.95, range: [0, 14], w: 3,
    start(e, p) {
      clearList(e);
      e._hopR = [2.2, 2.8, 3.4];
      e._hopT = [0.95, 1.85, 2.8];
      e._hopStart = 0;
      e._from = e.pos.clone();
      e._to = clampIn(p.clone(), 1.5);
      e.tele = api.tele(e._to, e._hopR[0], 0.95);
      e.root.rotation.y = api.ang(e.pos, e._to);
    },
    update(e, dt, p, dist, big, enr) {
      const idx = e.sub;
      if (idx < 3) {
        const t0 = e._hopStart, tEnd = e._hopT[idx], dur = tEnd - t0, wind = idx === 0 ? 0.3 : 0.24;
        const u = e.st - t0;
        if (u < wind) {
          e.sq = 0.55 * (u / wind);
          e.root.position.y = 0;
        } else {
          const k = api.clamp((u - wind) / Math.max(0.1, dur - wind), 0, 1);
          e.pos.lerpVectors(e._from, e._to, k);
          e.root.position.y = Math.sin(k * Math.PI) * (2.8 + idx * 0.65);
          e.sq = -0.25 * Math.sin(k * Math.PI);
          if (e.st >= tEnd) {
            e.pos.copy(e._to); e.root.position.y = 0; e.sq = 0.45;
            api.clearTele(e); api.sfx(idx === 2 ? 'bigBoom' : 'boom'); api.shake(0.2 + idx * 0.08);
            const R = e._hopR[idx];
            api.fx(e, 'a_slimeSplash', e._to, { R, n: 32 + idx * 8 });
            api.hitCircle(e, e._to, R - 0.1, [0.46, 0.56, 0.68][idx]);
            e.sub = idx + 1;
            if (e.sub < 3) {
              e._hopStart = e.st;
              e._from = e.pos.clone();
              e._to = clampIn(p.clone(), 1.5);
              e.tele = api.tele(e._to, e._hopR[e.sub], e._hopT[e.sub] - e.st);
              e.root.rotation.y = api.ang(e.pos, e._to);
            }
          }
        }
      } else {
        e.sq = 0.4 * Math.max(0, 1 - (e.st - 2.8) / 0.55);
        if (e.st >= 3.35) { e.root.position.y = 0; api.done(e, api.rand(2.3, 3.0) * enr); }
      }
    },
  };

  moves.a_jellyFountain = {
    warn: 1.05, range: [0, 14], w: 3,
    start(e, p) {
      clearList(e);
      const a0 = api.ang(e.pos, p);
      const p0 = clampIn(p.clone(), 1.5);
      const p1 = clampIn(api.at(p0, a0 + 2.1, 4.3), 1.5);
      const p2 = clampIn(api.at(p0, a0 - 2.1, 4.3), 1.5);
      e._jPts = [p0, p1, p2];
      for (const pt of e._jPts) addTele(e, pt, 2.3, 1.05);
      api.sfx('wave');
      api.fx(e, 'a_slimeSpout', e.pos, {});
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 1.05) { e.sq = 0.45 * Math.sin(e.st * Math.PI); return; }
      if (!e.hitDone) {
        e.hitDone = true; clearList(e); api.sfx('boom'); api.shake(0.24);
        const once = new Set();
        for (const pt of e._jPts) {
          api.fx(e, 'a_slimeSplash', pt, { R: 2.3, n: 24 });
          api.hazard(e, pt.x, pt.z, 2.1, 3.5, 'mud');
          api.hitCircle(e, pt, 2.2, 1.12, { once });
        }
      }
      if (e.st >= 1.75) { clearList(e); api.done(e, api.rand(2.2, 2.9) * enr); }
    },
  };

  moves.a_megaJellyDrop = {
    warn: 2.15, range: [0, 22], w: 1,
    start(e, p) {
      clearList(e);
      e._dropPos = clampIn(p.clone(), 2.0);
      e._shT = 0;
      api.fx(e, 'a_slimeUltGather', e.pos, {});
    },
    update(e, dt, p, dist, big, enr) {
      if (e.sub === 0) {
        e.sq = 0.68 * Math.min(1, e.st / 0.35);
        if (e.st >= 0.35) { e.sub = 1; api.sfx('cast_blink'); }
      } else if (e.sub === 1) {
        // 0.35 ~ 0.85s 高高跳起，地面深影追著人跑（不隱藏、大絕期間仍可被打）
        const k = api.clamp((e.st - 0.35) / 0.3, 0, 1);
        e.root.position.y = 4.9 * Math.sin(k * Math.PI / 2);
        e.sq = -0.22;
        api.moveToward(e, p.x, p.z, 5.4, dt);
        api.clampArena(e.pos);
        if (e.st >= e._shT) {
          e._shT = e.st + 0.24;
          api.fx(e, 'a_slimeShadow', V3(e.pos.x, 0.05, e.pos.z), {});
        }
        if (e.st >= 0.85) {
          e.sub = 2;
          e._dropPos = clampIn(p.clone(), 2.0);
          e._lockFrom = e.pos.clone();
          e.tele = api.tele(e._dropPos, 4.4, 1.3);
          api.sfx('bossWarn');
        }
      } else if (e.sub === 2) {
        const u = e.st - 0.85;
        if (u < 1.05) {
          const k = api.clamp(u / 0.35, 0, 1);
          e.pos.x = e._lockFrom.x + (e._dropPos.x - e._lockFrom.x) * k;
          e.pos.z = e._lockFrom.z + (e._dropPos.z - e._lockFrom.z) * k;
          e.root.position.y = 4.9 + Math.sin(u * 26) * 0.22;
          e.sq = 0.22 * Math.sin(u * 22);
        } else {
          const k = api.clamp((u - 1.05) / 0.25, 0, 1);
          e.pos.x = e._dropPos.x; e.pos.z = e._dropPos.z;
          e.root.position.y = 4.9 * (1 - k * k);
          e.sq = -0.35 * (1 - k);
        }
        if (e.st >= 2.15) {
          e.sub = 3; e.pos.x = e._dropPos.x; e.pos.z = e._dropPos.z; e.root.position.y = 0; e.sq = 0.68;
          api.clearTele(e); api.sfx('bigBoom'); api.shake(0.45);
          api.fx(e, 'a_slimeMegaLand', e._dropPos, { R: 4.4 });
          api.hitCircle(e, e._dropPos, 4.3, 3.15, { push: 2.2 });
          for (let i = 0; i < 3; i++) {
            const mp = clampIn(api.at(e._dropPos, i * api.TAU / 3 + 0.4, 3.8), 1.5);
            api.hazard(e, mp.x, mp.z, 1.6, 3.5, 'mud');
          }
        }
      } else {
        const u = e.st - 2.15;
        e.sq = Math.sin(u * 16) * 0.42 * Math.max(0, 1 - u / 0.85);
        if (e.st >= 3.0) { e.root.position.y = 0; e.sq = 0; clearList(e); api.done(e, api.rand(2.4, 3.0) * enr); }
      }
    },
  };

  sets.slimeKing = ['swing', 'a_slimeBounce3', 'a_jellyFountain'];
  ults.slimeKing = { move: 'a_megaJellyDrop', name: '巨型果凍壓頂', at: [0.75, 0.5, 0.25] };

  // ==================== 3. grassKing 草冠王 ====================
  fx.a_grassGather = (at, o) => {
    api.emit(at, { shape: 'leaf', col: '#5be048', edge: '#18471c', path: 'swirl', n: 32, R0: 3.4, R: 0.7, H: 2.6, life: o.life || 0.9, turn: 1.5, size: 0.85 });
  };
  fx.a_vineWhip = (at, o) => {
    const L = o.L || 12.5, ang = o.ang || 0;
    api.emit(at, { shape: 'leaf', col: '#52d846', edge: '#164219', path: 'line', n: 24, L, W: 2.0, H: 1.25, rot: ang, life: 0.58, stag: 0.16, size: 0.98 });
    api.emit(at, { shape: 'shard', col: '#b0f252', edge: '#2a5914', path: 'line', n: 16, L, W: 1.7, H: 1.0, rot: ang, life: 0.52, stag: 0.16, size: 0.84 });
  };
  fx.a_seedToss = (at) => {
    api.emit(at, { shape: 'dot', col: '#d49a3a', edge: '#4a2e08', path: 'fountain', n: 26, R: 4.5, H: 4.2, life: 0.85, stag: 0.12, size: 0.72 });
    api.emit(at, { shape: 'leaf', col: '#60e04c', edge: '#1a4a1e', path: 'fountain', n: 18, R: 3.8, H: 3.4, life: 0.85, size: 0.75 });
  };
  fx.a_seedBloom = (at, o) => {
    const pink = o.c ? '#ffe259' : '#ff7eb8';
    const pedge = o.c ? '#704d08' : '#6e1743';
    api.emit(at, { shape: 'petal', col: pink, edge: pedge, path: 'burst', n: 28, R: 2.7, H: 3.0, g: 1.5, life: 0.85, size: 0.95 });
    api.emit(at, { shape: 'leaf', col: '#56db48', edge: '#17451b', path: 'ring', n: 20, R0: 0.4, R: 2.6, H: 1.6, life: 0.8, size: 0.82 });
  };
  fx.a_grassUltGather = (at) => {
    api.emit(at, { shape: 'petal', col: '#ff82bc', edge: '#6b1640', path: 'converge', n: 32, R: 6.5, R0: 0.5, H: 3.2, life: 1.85, size: 0.95 });
    api.emit(at, { shape: 'leaf', col: '#5ee04c', edge: '#184a1c', path: 'swirl', n: 24, R0: 4.5, R: 1.0, H: 3.5, life: 1.85, turn: 1.8, size: 0.88 });
  };
  fx.a_bloomHalf = (at, o) => {
    const a0 = o.ang || 0;
    for (const off of [-0.95, 0, 0.95]) {
      api.emit(at, { shape: 'petal', col: off === 0 ? '#ff7eb8' : '#ffe35e', edge: off === 0 ? '#6e1743' : '#734f08', path: 'line', n: 26, L: 14.5, W: 4.2, H: 2.1, rot: a0 + off, life: 0.72, stag: 0.18, size: 1.08 });
      api.emit(at, { shape: 'leaf', col: '#54d948', edge: '#17451b', path: 'line', n: 18, L: 14.0, W: 4.0, H: 1.5, rot: a0 + off, life: 0.7, stag: 0.18, size: 0.92 });
    }
    api.skFx('bSwing', at, { R: 14.5, rot: a0, arc: Math.PI, th: 'leaf' });
  };

  moves.a_vineCross = {
    warn: 1.1, range: [0, 14], w: 3,
    start(e, p) {
      clearList(e);
      e._vcAng = api.ang(e.pos, p);
      e._vcOrig = e.pos.clone();
      e.root.rotation.y = e._vcAng;
      for (let i = 0; i < 4; i++) addTele(e, e._vcOrig, 0, 1.1, { rect: [11.5, 1.85], angle: e._vcAng + i * Math.PI / 2 });
      api.fx(e, 'a_grassGather', e.pos, { life: 1.0 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 1.1) { e.sq = 0.28 * (e.st / 1.1); return; }
      if (!e.hitDone) {
        e.hitDone = true; clearList(e); api.sfx('swing3'); api.shake(0.26);
        const once = new Set();
        for (let i = 0; i < 4; i++) {
          const a = e._vcAng + i * Math.PI / 2;
          api.fx(e, 'a_vineWhip', e._vcOrig, { L: 11.5, ang: a });
          api.hitRect(e, e._vcOrig, a, 11.2, 1.75, 1.05, { once });
        }
      }
      if (e.st >= 1.85) { clearList(e); api.done(e, api.rand(2.3, 3.0) * enr); }
    },
  };

  moves.a_seedMines = {
    warn: 1.25, range: [0, 15], w: 3,
    start(e, p) {
      clearList(e);
      const a0 = api.ang(e.pos, p);
      const p0 = clampIn(p.clone(), 1.5);
      e._seeds = [
        p0,
        clampIn(api.at(p0, a0, 5.0), 1.5),
        clampIn(api.at(p0, a0 + 2.1, 4.8), 1.5),
        clampIn(api.at(p0, a0 - 2.1, 4.8), 1.5),
      ];
      for (const pt of e._seeds) addTele(e, pt, 2.3, 1.25);
      api.sfx('wave');
      api.fx(e, 'a_seedToss', e.pos, {});
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 1.25) { e.sq = 0.3 * Math.sin(e.st * Math.PI); return; }
      if (!e.hitDone) {
        e.hitDone = true; clearList(e); api.sfx('boom'); api.shake(0.24);
        const once = new Set();
        e._seeds.forEach((pt, i) => {
          api.fx(e, 'a_seedBloom', pt, { c: i % 2 });
          api.hitCircle(e, pt, 2.2, 0.98, { once });
        });
      }
      if (e.st >= 1.95) { clearList(e); api.done(e, api.rand(2.3, 3.0) * enr); }
    },
  };

  moves.a_forestBloom = {
    warn: 2.05, range: [0, 22], w: 1,
    start(e, p) {
      clearList(e);
      e._fbAng = api.ang(e.pos, p);
      e._fbOrig = e.pos.clone();
      e.root.rotation.y = e._fbAng;
      e.tele = api.tele(e._fbOrig, 11.5, 2.05, { arc: Math.PI * 0.85, angle: e._fbAng });
      api.fx(e, 'a_grassUltGather', e.pos, {});
    },
    update(e, dt, p, dist, big, enr) {
      if (e.sub === 0) {
        e.sq = 0.26 * Math.sin(e.st * 7);
        if (e.st >= 2.05) {
          e.sub = 1; api.clearTele(e); api.sfx('bigBoom'); api.shake(0.36);
          api.fx(e, 'a_bloomHalf', e._fbOrig, { ang: e._fbAng });
          api.hitArc(e, e._fbOrig, 11.3, e._fbAng, Math.PI * 0.85, 3.05);
          e.tele = api.tele(e._fbOrig, 11.5, 1.35, { arc: Math.PI * 0.85, angle: e._fbAng + Math.PI });
        }
      } else if (e.sub === 1) {
        e.root.rotation.y = e._fbAng + Math.PI;
        if (e.st >= 3.4) {
          e.sub = 2; api.clearTele(e); api.sfx('bigBoom'); api.shake(0.36);
          api.fx(e, 'a_bloomHalf', e._fbOrig, { ang: e._fbAng + Math.PI });
          api.hitArc(e, e._fbOrig, 11.3, e._fbAng + Math.PI, Math.PI * 0.85, 3.05);
        }
      } else if (e.st >= 4.2) {
        clearList(e); api.done(e, api.rand(2.4, 3.0) * enr);
      }
    },
  };

  sets.grassKing = ['volley', 'a_vineCross', 'a_seedMines'];
  ults.grassKing = { move: 'a_forestBloom', name: '森林綻放', at: [0.75, 0.5, 0.25] };

  // ==================== 4. beeCaptain 毒刺蜂隊長 ====================
  fx.a_beeDash = (at, o) => {
    const L = o.L || 10, ang = o.ang || 0;
    api.emit(at, { shape: 'shard', col: '#ffd633', edge: '#3b2204', path: 'line', n: 34, L, W: 1.75, H: 1.45, rot: ang, life: 0.52, stag: 0.14, size: 1.22 });
    api.emit(at, { shape: 'smoke', col: '#fff0ad', edge: '#7a4d0c', path: 'line', n: 20, L, W: 1.9, H: 0.9, rot: ang, life: 0.56, stag: 0.14, size: 1.05, op: 0.8 });
  };
  fx.a_honeyGather = (at) => {
    api.emit(at, { shape: 'drop', col: '#ffae14', edge: '#542700', path: 'orbit', n: 24, R: 2.2, H: 2.2, life: 0.9, turn: 1.5, size: 0.85 });
  };
  fx.a_honeySplash = (at, o) => {
    const R = o.R || 2.6;
    api.emit(at, { shape: 'drop', col: '#ffaa00', edge: '#522600', path: 'burst', n: 28, R, H: 2.8, g: 2.4, life: 0.8, size: 0.92 });
    api.emit(at, { shape: 'dot', col: '#ffe86b', edge: '#784400', path: 'ring', n: 20, R0: 0.4, R, H: 1.4, life: 0.82, size: 0.74 });
  };
  fx.a_beeUltGather = (at) => {
    api.emit(at, { shape: 'shard', col: '#ffd22b', edge: '#2b1803', path: 'converge', n: 38, R: 6.2, R0: 0.5, H: 3.4, life: 1.85, size: 0.95 });
    api.skFx('bGather', at, { R: 3.2, x: 1.7, dur: 1.9, th: 'honey' });
  };
  fx.a_beeWhirl = (at) => {
    api.emit(at, { shape: 'shard', col: '#ffd838', edge: '#261402', path: 'swirl', n: 18, R0: 0.45, R: 1.65, H: 3.8, life: 0.48, turn: 2.5, size: 1.08 });
  };

  moves.a_zigDive = {
    warn: 0.95, range: [0, 15], w: 3,
    start(e, p) {
      clearList(e);
      const startDash = (dur) => {
        const a = api.ang(e.pos, p), d = api.dist(e.pos, p);
        const L = api.clamp(d + 3.2, 5.2, 10.5);
        e._zdFrom = e.pos.clone();
        e._zdTo = clampIn(api.at(e.pos, a, L), 1.4);
        e._zdAng = api.ang(e._zdFrom, e._zdTo);
        e._zdLen = Math.max(2, api.dist(e._zdFrom, e._zdTo));
        e.root.rotation.y = e._zdAng;
        e.tele = api.tele(e._zdFrom, 0, dur, { rect: [e._zdLen, 1.8], angle: e._zdAng });
      };
      e._zdStart = startDash;
      e._zdT = 0;
      startDash(0.95);
      api.fx(e, 'a_honeyGather', e.pos, {});
    },
    update(e, dt, p, dist, big, enr) {
      // sub 0/2/4 = 預警，sub 1/3/5 = 衝刺
      const step = Math.floor(e.sub / 2), dashing = e.sub % 2 === 1;
      if (step >= 3) {
        if (e.st - e._zdT >= 0.4) { clearList(e); api.done(e, api.rand(2.3, 3.0) * enr); }
        return;
      }
      if (!dashing) {
        const wait = step === 0 ? 0.95 : 0.82;
        e.lean = -0.3 * Math.min(1, (e.st - e._zdT) / wait);
        if (e.st - e._zdT >= wait) {
          e.sub++; e._zdT = e.st;
          api.clearTele(e); api.sfx('swing3'); api.shake(0.16);
          api.fx(e, 'a_beeDash', e._zdFrom, { L: e._zdLen, ang: e._zdAng });
          api.hitRect(e, e._zdFrom, e._zdAng, e._zdLen, 1.7, step === 2 ? 0.82 : 0.68);
        }
      } else {
        const k = api.clamp((e.st - e._zdT) / 0.24, 0, 1);
        e.pos.lerpVectors(e._zdFrom, e._zdTo, k);
        e.lean = 0.35;
        if (k >= 1) {
          e.pos.copy(e._zdTo); e.lean = 0; e.sub++; e._zdT = e.st;
          if (e.sub < 6) e._zdStart(0.82);
        }
      }
    },
  };

  moves.a_honeyTrap = {
    warn: 1.05, range: [0, 15], w: 3,
    start(e, p) {
      clearList(e);
      const a0 = api.ang(e.pos, p), p0 = clampIn(p.clone(), 1.5);
      e._hPts = [
        p0,
        clampIn(api.at(p0, a0 + 2.0, 4.5), 1.5),
        clampIn(api.at(p0, a0 - 2.0, 4.5), 1.5),
      ];
      for (const pt of e._hPts) addTele(e, pt, 2.3, 1.05);
      api.fx(e, 'a_honeyGather', e.pos, {});
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 1.05) { e.sq = 0.25 * Math.sin(e.st * Math.PI); return; }
      if (!e.hitDone) {
        e.hitDone = true; clearList(e); api.sfx('boom'); api.shake(0.22);
        const once = new Set();
        for (const pt of e._hPts) {
          api.fx(e, 'a_honeySplash', pt, { R: 2.3 });
          api.hazard(e, pt.x, pt.z, 2.1, 3.5, 'mud');
          api.hitCircle(e, pt, 2.2, 1.28, { once, slow: 1.0 });
        }
      }
      if (e.st >= 1.75) { clearList(e); api.done(e, api.rand(2.3, 3.0) * enr); }
    },
  };

  moves.a_swarmStorm = {
    warn: 2.05, range: [0, 22], w: 1,
    start(e, p) {
      clearList(e);
      const R = Math.min(12.5, api.arena() - 1.5);
      const aim = api.ang(e.pos, p);
      // 3 道斜向／交錯蜂群旋風軌道：中間道穿過玩家，左右兩道偏移留下寬廣安全區
      const basePts = [
        { ang: aim, off: 0 },
        { ang: aim + 0.55, off: 5.2 },
        { ang: aim - 0.55, off: -5.2 },
      ];
      e._swTracks = basePts.map(({ ang, off }) => {
        const perp = ang + Math.PI / 2;
        const mid = V3(p.x + Math.sin(perp) * off, 0, p.z + Math.cos(perp) * off);
        const s = V3(mid.x - Math.sin(ang) * R, 0, mid.z - Math.cos(ang) * R);
        const len = R * 2;
        addTele(e, s, 0, 2.05, { rect: [len, 2.5], angle: ang });
        return { s, ang, len };
      });
      e._swStep = 0;
      e._swOnce = new Set();
      api.fx(e, 'a_beeUltGather', e.pos, {});
    },
    update(e, dt, p, dist, big, enr) {
      if (e.sub === 0) {
        e.lift = 0.65 + Math.sin(e.st * 16) * 0.25;
        if (e.st >= 2.05) { e.sub = 1; clearList(e); api.sfx('bigBoom'); api.shake(0.32); }
      } else if (e.sub === 1) {
        const u = e.st - 2.05, dur = 1.65;
        const k = api.clamp(u / dur, 0, 1);
        const needFx = u >= e._swStep * 0.33 && e._swStep < 5;
        if (needFx) {
          e._swStep++;
          if (e._swStep === 2 || e._swStep === 4) api.sfx('wave');
        }
        for (const tr of e._swTracks) {
          const cur = api.at(tr.s, tr.ang, k * tr.len);
          if (needFx) api.fx(e, 'a_beeWhirl', cur, {});
          api.hitCircle(e, cur, 1.25, 3.65, { once: e._swOnce });
        }
        if (u >= dur) { e.sub = 2; e.lift = 0; }
      } else if (e.st >= 4.1) {
        clearList(e); api.done(e, api.rand(2.4, 3.0) * enr);
      }
    },
  };

  sets.beeCaptain = ['volley', 'a_zigDive', 'a_honeyTrap'];
  ults.beeCaptain = { move: 'a_swarmStorm', name: '蜂群風暴', at: [0.75, 0.5, 0.25] };

  // ==================== 5. treeGuard 古樹守衛 ====================
  fx.a_treeGather = (at, o) => {
    api.emit(at, { shape: 'leaf', col: '#55d649', edge: '#154018', path: 'swirl', n: 26, R0: 3.8, R: 0.9, H: 3.0, life: o.life || 0.95, turn: 1.5, size: 0.9 });
    api.emit(at, { shape: 'rock', col: '#9c6632', edge: '#2b1606', path: 'converge', n: 16, R: 4.5, R0: 0.7, H: 2.0, life: o.life || 0.95, size: 0.85 });
  };
  fx.a_rootLine = (at, o) => {
    const L = o.L || 12.5, ang = o.ang || 0;
    api.emit(at, { shape: 'rock', col: '#945e2b', edge: '#291506', path: 'line', n: 20, L, W: 1.85, H: 1.45, rot: ang, life: 0.56, stag: 0.2, size: 1.05 });
    api.emit(at, { shape: 'shard', col: '#cfa048', edge: '#361f0a', path: 'line', n: 16, L, W: 1.65, H: 1.85, rot: ang, life: 0.54, stag: 0.2, size: 0.95 });
    api.emit(at, { shape: 'leaf', col: '#52cf46', edge: '#164218', path: 'line', n: 12, L, W: 2.0, H: 2.1, rot: ang, life: 0.62, stag: 0.2, size: 0.88 });
  };
  fx.a_leafSwirl = (at) => {
    api.emit(at, { shape: 'leaf', col: '#4fd446', edge: '#143d16', path: 'swirl', n: 24, R0: 0.45, R: 2.0, H: 5.0, life: 0.52, turn: 2.6, size: 1.24 });
    api.emit(at, { shape: 'leaf', col: '#f5a227', edge: '#542a06', path: 'swirl', n: 18, R0: 0.65, R: 2.15, H: 4.6, life: 0.54, turn: -2.2, size: 1.15 });
  };
  fx.a_wrathRing = (at, o) => {
    const r0 = o.r0 || 0.5, r1 = o.r1 || 6.5;
    api.emit(at, { shape: 'rock', col: '#946130', edge: '#291506', path: 'ring', n: 36, R0: r0, R: r1, H: 2.8, life: 0.72, size: 1.05 });
    api.emit(at, { shape: 'leaf', col: '#54d948', edge: '#144018', path: 'ring', n: 36, R0: r0, R: r1, H: 3.4, life: 0.78, size: 0.98 });
    api.emit(at, { shape: 'smoke', col: '#b89a68', edge: '#422e12', path: 'ring', n: 20, R0: r0, R: r1, H: 1.2, life: 0.75, size: 1.25, op: 0.78 });
    api.skFx('bWave', at, { R: r1, th: 'leaf' });
  };

  moves.a_rootStrike = {
    warn: 1.0, range: [0, 14], w: 3,
    start(e, p) {
      clearList(e);
      e._rsAng = api.ang(e.pos, p);
      e._rsOrig = e.pos.clone();
      e.root.rotation.y = e._rsAng;
      for (const off of [-0.55, 0, 0.55]) addTele(e, e._rsOrig, 0, 1.0, { rect: [12.5, 2.1], angle: e._rsAng + off });
      api.fx(e, 'a_treeGather', e.pos, { life: 0.95 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 1.0) { e.sq = 0.25 * (e.st / 1.0); return; }
      if (!e.hitDone) {
        e.hitDone = true; clearList(e); api.sfx('boom'); api.shake(0.3);
        const once = new Set();
        for (const off of [-0.55, 0, 0.55]) {
          const a = e._rsAng + off;
          api.fx(e, 'a_rootLine', e._rsOrig, { L: 12.5, ang: a });
          api.hitRect(e, e._rsOrig, a, 12.2, 2.0, 1.05, { once, root: 0.65 });
        }
      }
      if (e.st >= 1.8) { clearList(e); api.done(e, api.rand(1.9, 2.6) * enr); }
    },
  };

  moves.a_leafTornado = {
    warn: 1.0, range: [0, 14], w: 3,
    start(e, p) {
      clearList(e);
      e._torAng = api.ang(e.pos, p);
      e._torFrom = api.at(e.pos, e._torAng, 1.6);
      e._torLen = 10.5;
      e._torStep = 0;
      e._torOnce = new Set();
      e.root.rotation.y = e._torAng;
      e.tele = api.tele(e._torFrom, 0, 1.0, { rect: [e._torLen, 3.3], angle: e._torAng });
      api.fx(e, 'a_treeGather', e.pos, { life: 0.95 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.sub === 0) {
        e.sq = 0.22 * (e.st / 1.0);
        if (e.st >= 1.0) { e.sub = 1; api.clearTele(e); api.sfx('wave'); }
      } else if (e.sub === 1) {
        const u = e.st - 1.0, dur = 1.5;
        const k = api.clamp(u / dur, 0, 1);
        const cur = api.at(e._torFrom, e._torAng, k * e._torLen);
        if (u >= e._torStep * 0.3 && e._torStep < 5) {
          e._torStep++;
          api.fx(e, 'a_leafSwirl', cur, {});
        }
        api.hitCircle(e, cur, 1.6, 1.05, { once: e._torOnce, pull: 0.8 });
        if (u >= dur) e.sub = 2;
      } else if (e.st >= 2.85) {
        clearList(e); api.done(e, api.rand(1.9, 2.6) * enr);
      }
    },
  };

  moves.a_ancientWrath = {
    warn: 1.85, range: [0, 22], w: 1,
    start(e) {
      clearList(e);
      e._awPos = e.pos.clone();
      e.tele = api.tele(e._awPos, 6.5, 1.85);
      api.fx(e, 'a_treeGather', e.pos, { life: 1.75 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.sub === 0) {
        e.sq = 0.3 * Math.sin(e.st * 7);
        if (e.st >= 1.85) {
          e.sub = 1; api.clearTele(e); api.sfx('bigBoom'); api.shake(0.38);
          api.fx(e, 'a_wrathRing', e._awPos, { r0: 0.6, r1: 6.5 });
          api.hitCircle(e, e._awPos, 6.4, 1.65);
          e.tele = api.tele(e._awPos, 10.5, 0.72, { rIn: 5.0 });
        }
      } else if (e.sub === 1) {
        if (e.st >= 2.57) {
          e.sub = 2; api.clearTele(e); api.sfx('bigBoom'); api.shake(0.38);
          api.fx(e, 'a_wrathRing', e._awPos, { r0: 5.0, r1: 10.5 });
          api.hitCircle(e, e._awPos, 10.4, 1.65, { rIn: 5.0 });
          e.tele = api.tele(e._awPos, 15.0, 0.72, { rIn: 9.8 });
        }
      } else if (e.sub === 2) {
        if (e.st >= 3.29) {
          e.sub = 3; api.clearTele(e); api.sfx('bigBoom'); api.shake(0.35);
          api.fx(e, 'a_wrathRing', e._awPos, { r0: 9.8, r1: 15.0 });
          api.hitCircle(e, e._awPos, 14.8, 1.65, { rIn: 9.8 });
        }
      } else if (e.st >= 3.75) {
        clearList(e); api.done(e, api.rand(2.1, 2.8) * enr);
      }
    },
  };

  sets.treeGuard = ['swing', 'a_rootStrike', 'a_leafTornado'];
  ults.treeGuard = { move: 'a_ancientWrath', name: '古樹之怒', at: [0.75, 0.5, 0.25] };

  // ==================== 6. queenTree 蜂后巨樹 ====================
  fx.a_queenGather = (at, o) => {
    api.emit(at, { shape: 'drop', col: '#ffca2b', edge: '#542b04', path: 'orbit', n: 22, R: 2.8, H: 2.8, life: o.life || 1.0, turn: 1.4, size: 0.9 });
    api.emit(at, { shape: 'petal', col: '#ffe875', edge: '#6e4a08', path: 'converge', n: 18, R: 5.0, R0: 0.8, H: 2.6, life: o.life || 1.0, size: 0.85 });
  };
  fx.a_hiveBlast = (at) => {
    api.emit(at, { shape: 'rock', col: '#eb9e1a', edge: '#4a2404', path: 'burst', n: 22, R: 2.8, H: 3.1, g: 2.4, life: 0.8, size: 0.96 });
    api.emit(at, { shape: 'drop', col: '#ffe047', edge: '#6b3b00', path: 'ring', n: 20, R0: 0.4, R: 2.7, H: 1.7, life: 0.82, size: 0.85 });
  };
  fx.a_pollenFan = (at, o) => {
    const a0 = o.ang || 0;
    for (const off of [-0.55, 0, 0.55]) {
      api.emit(at, { shape: 'smoke', col: '#ffe970', edge: '#7d560a', path: 'line', n: 28, L: 10.2, W: 3.2, H: 1.6, rot: a0 + off, life: 0.78, stag: 0.16, size: 1.25, op: 0.82 });
      api.emit(at, { shape: 'petal', col: '#ffabd0', edge: '#732449', path: 'line', n: 22, L: 10.0, W: 3.0, H: 2.0, rot: a0 + off, life: 0.75, stag: 0.16, size: 0.95 });
    }
  };
  fx.a_queenUltGather = (at) => {
    api.emit(at, { shape: 'shard', col: '#ffcf2e', edge: '#3b1e02', path: 'converge', n: 36, R: 7.0, R0: 0.8, H: 3.6, life: 1.95, size: 0.95 });
    api.skFx('bGather', at, { R: 3.6, x: 1.8, dur: 2.0, th: 'honey' });
  };
  fx.a_hexBoom = (at) => {
    api.emit(at, { shape: 'shard', col: '#ffd433', edge: '#361b02', path: 'burst', n: 26, R: 3.3, H: 3.5, g: 1.8, life: 0.88, size: 1.02 });
    api.emit(at, { shape: 'smoke', col: '#ffdf6e', edge: '#754806', path: 'ring', n: 20, R0: 0.5, R: 3.2, H: 1.8, life: 0.92, size: 1.3, op: 0.82 });
  };

  moves.a_hiveBomb = {
    warn: 1.1, range: [0, 15], w: 3,
    start(e, p) {
      clearList(e);
      const a0 = api.ang(e.pos, p), p0 = clampIn(p.clone(), 1.5);
      e._hbPts = [
        p0,
        clampIn(api.at(p0, a0, 5.2), 1.5),
        clampIn(api.at(p0, a0 + 2.1, 5.0), 1.5),
        clampIn(api.at(p0, a0 - 2.1, 5.0), 1.5),
      ];
      for (const pt of e._hbPts) addTele(e, pt, 2.7, 1.1);
      api.fx(e, 'a_queenGather', e.pos, { life: 1.0 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 1.1) { e.sq = 0.24 * Math.sin(e.st * Math.PI); return; }
      if (!e.hitDone) {
        e.hitDone = true; clearList(e); api.sfx('boom'); api.shake(0.28);
        const once = new Set();
        for (const pt of e._hbPts) {
          api.fx(e, 'a_hiveBlast', pt, {});
          api.hitCircle(e, pt, 2.6, 1.1, { once });
        }
        const c0 = e._hbPts[0];
        for (let i = 0; i < 4; i++) api.shot(e, i * Math.PI / 2 + 0.4, 6.5, 0.55, { x: c0.x, z: c0.z, th: 'honey', size: 1.05, life: 2.0 });
      }
      if (e.st >= 1.8) { clearList(e); api.done(e, api.rand(2.0, 2.8) * enr); }
    },
  };

  moves.a_pollenMist = {
    warn: 1.0, range: [0, 14], w: 3,
    start(e, p) {
      clearList(e);
      e._pmAng = api.ang(e.pos, p);
      e._pmOrig = e.pos.clone();
      e.root.rotation.y = e._pmAng;
      e.tele = api.tele(e._pmOrig, 10.5, 1.0, { arc: 1.75, angle: e._pmAng });
      api.fx(e, 'a_queenGather', e.pos, { life: 0.95 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 1.0) { e.sq = 0.25 * (e.st / 1.0); return; }
      if (!e.hitDone) {
        e.hitDone = true; api.clearTele(e); api.sfx('wave'); api.shake(0.22);
        api.fx(e, 'a_pollenFan', e._pmOrig, { ang: e._pmAng });
        api.hitArc(e, e._pmOrig, 10.2, e._pmAng, 1.7, 0.88);
        for (const off of [-0.4, 0.4]) {
          const dp = clampIn(api.at(e._pmOrig, e._pmAng + off, 5.8), 1.6);
          api.hazard(e, dp.x, dp.z, 2.1, 4.8, 'dust');
        }
      }
      if (e.st >= 1.75) { clearList(e); api.done(e, api.rand(2.0, 2.8) * enr); }
    },
  };

  moves.a_queenDecree = {
    warn: 2.1, range: [0, 22], w: 1,
    start(e, p) {
      clearList(e);
      // 六角蜂巢陣：在玩家左右各留一格綠色安全區，其餘六角格亮紅轟炸
      const base = clampIn(p.clone(), 4.5);
      e._safePts = [
        clampIn(V3(base.x - 5.8, 0, base.z + 1.0), 2.8),
        clampIn(V3(base.x + 5.8, 0, base.z - 1.0), 2.8),
      ];
      e._hexDanger = [
        base.clone(),
        clampIn(V3(base.x, 0, base.z - 5.8), 2.2),
        clampIn(V3(base.x, 0, base.z + 5.8), 2.2),
        clampIn(V3(base.x - 5.2, 0, base.z - 4.8), 2.2),
      ];
      for (const pt of e._hexDanger) addTele(e, pt, 3.2, 2.1);
      for (const s of e._safePts) {
        const t = api.safe(s, 2.6, 2.1);
        if (!e._teles) e._teles = [];
        e._teles.push(t);
      }
      api.fx(e, 'a_queenUltGather', e.pos, {});
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 2.1) { e.sq = 0.25 * Math.sin(e.st * 7); return; }
      if (!e.hitDone) {
        e.hitDone = true; clearList(e); api.sfx('bigBoom'); api.shake(0.42);
        for (const pt of e._hexDanger) api.fx(e, 'a_hexBoom', pt, {});
        api.hitOutside(e, e._safePts, 2.6, 2.85);
      }
      if (e.st >= 3.0) { clearList(e); api.done(e, api.rand(2.2, 3.0) * enr); }
    },
  };

  sets.queenTree = ['volley', 'a_hiveBomb', 'a_pollenMist', 'summonOnly'];
  ults.queenTree = { move: 'a_queenDecree', name: '女王號令', at: [0.75, 0.5, 0.25] };

  // ==================== 7. skMage 骷髏法師 ====================
  fx.a_mageGather = (at, o) => {
    api.emit(at, { shape: 'flame', col: '#b85cff', edge: '#240745', path: 'orbit', n: 20, R: 2.2, H: 2.4, life: o.life || 0.9, turn: 1.5, size: 0.88 });
    api.emit(at, { shape: 'bone', col: '#f4e8ff', edge: '#331159', path: 'swirl', n: 16, R0: 2.4, R: 0.6, H: 2.6, life: o.life || 0.9, turn: -1.4, size: 0.78 });
  };
  fx.a_skullLaunch = (at) => {
    api.emit(at, { shape: 'bone', col: '#f6ebff', edge: '#2b0c4d', path: 'burst', n: 18, R: 2.2, H: 2.4, g: 1.2, life: 0.62, size: 0.92 });
    api.emit(at, { shape: 'flame', col: '#c066ff', edge: '#26084a', path: 'ring', n: 16, R0: 0.3, R: 2.1, H: 1.6, life: 0.6, size: 0.86 });
  };
  fx.a_runeBoom = (at) => {
    api.emit(at, { shape: 'flame', col: '#c46bff', edge: '#240647', path: 'ring', n: 26, R0: 0.4, R: 2.8, H: 3.4, life: 0.72, size: 1.02 });
    api.emit(at, { shape: 'star', col: '#ebd6ff', edge: '#3b1270', path: 'fountain', n: 20, R: 2.7, H: 3.8, life: 0.78, size: 0.85 });
    api.emit(at, { shape: 'smoke', col: '#6c34ab', edge: '#1b0736', path: 'ring', n: 16, R0: 0.3, R: 2.8, H: 1.3, life: 0.8, size: 1.22, op: 0.82 });
  };
  fx.a_bhPull = (at) => {
    api.emit(at, { shape: 'smoke', col: '#5c249e', edge: '#150429', path: 'converge', n: 18, R: 6.4, R0: 0.4, H: 2.0, life: 0.5, size: 1.28, op: 0.84 });
    api.emit(at, { shape: 'star', col: '#7bf7ee', edge: '#1a2c6e', path: 'converge', n: 12, R: 6.2, R0: 0.3, H: 2.4, life: 0.48, size: 0.82 });
  };
  fx.a_bhBoom = (at, o) => {
    const R = o.R || 6.0;
    api.emit(at, { shape: 'shard', col: '#d47aff', edge: '#210640', path: 'burst', n: 48, R, H: 4.5, g: 1.6, life: 0.92, size: 1.05 });
    api.emit(at, { shape: 'flame', col: '#8e3eff', edge: '#1a0436', path: 'ring', n: 44, R0: 0.6, R, H: 3.2, life: 0.95, size: 1.05 });
    api.emit(at, { shape: 'star', col: '#8cfaff', edge: '#1a2b6b', path: 'fountain', n: 36, R: R * 0.95, H: 5.0, life: 1.0, size: 0.92 });
    api.emit(at, { shape: 'smoke', col: '#4a1c82', edge: '#120424', path: 'ring', n: 30, R0: 0.8, R, H: 1.6, life: 1.05, size: 1.4, op: 0.85 });
    api.skFx('bNova', at, { R, th: 'dark' });
  };

  moves.a_homingSkulls = {
    warn: 1.0, range: [0, 16], w: 3,
    start(e, p) {
      clearList(e);
      e._hsAng = api.ang(e.pos, p);
      e.root.rotation.y = e._hsAng;
      e.tele = api.tele(e.pos, 11.0, 1.0, { arc: 0.85, angle: e._hsAng });
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'a_mageGather', e.pos, { life: 0.95 });
    },
    update(e, dt, p, dist, big, enr) {
      const fire = (off) => {
        const a = api.ang(e.pos, p) + off;
        e.root.rotation.y = a;
        const src = api.at(e.pos, a, e.radius + 0.5);
        api.sfx('bolt');
        api.fx(e, 'a_skullLaunch', src, {});
        api.shot(e, a, 6.2, 0.46, { homing: true, th: 'dark', size: 1.5, life: 2.4 });
      };
      if (e.sub === 0 && e.st >= 1.0) { api.clearTele(e); fire(0); e.sub = 1; }
      else if (e.sub === 1 && e.st >= 1.58) { fire(0.35); e.sub = 2; }
      else if (e.sub === 2 && e.st >= 2.16) { fire(-0.35); e.sub = 3; }
      else if (e.st >= 2.7) { clearList(e); api.done(e, api.rand(2.5, 3.2) * enr); }
    },
  };

  moves.a_shadowRunes = {
    warn: 1.05, range: [0, 16], w: 3,
    start(e, p) {
      clearList(e);
      e._runes = [{ pt: clampIn(p.clone(), 1.5), t: 1.05, boom: false }];
      e._runeSpawn = 1;
      addTele(e, e._runes[0].pt, 2.4, 1.05);
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'a_mageGather', e.pos, { life: 0.95 });
    },
    update(e, dt, p, dist, big, enr) {
      if (e._runeSpawn < 3 && e.st >= e._runeSpawn * 0.72) {
        const pt = clampIn(p.clone(), 1.5);
        e._runes.push({ pt, t: e.st + 1.05, boom: false });
        addTele(e, pt, 2.4, 1.05);
        e._runeSpawn++;
      }
      for (const r of e._runes) {
        if (!r.boom && e.st >= r.t) {
          r.boom = true; api.sfx('boom'); api.shake(0.2);
          api.fx(e, 'a_runeBoom', r.pt, {});
          api.hitCircle(e, r.pt, 2.3, 0.34);
        }
      }
      if (e.st >= 3.0) { clearList(e); api.done(e, api.rand(2.4, 3.1) * enr); }
    },
  };

  moves.a_blackHole = {
    warn: 2.15, range: [0, 22], w: 1,
    start(e, p) {
      clearList(e);
      e._bhPos = clampIn(p.clone(), 2.5);
      e._bhStep = 0;
      e.tele = api.tele(e._bhPos, 4.6, 2.15);
      api.anim(e, 'cast', { loop: false });
      api.fx(e, 'a_bhPull', e._bhPos, {});
      e._bhStep = 1;
    },
    update(e, dt, p, dist, big, enr) {
      if (e.sub === 0) {
        // 持續把玩家往黑洞中心拉，往外跑或閃避即可輕鬆逃出
        if (e.st >= 0.2) {
          for (const pl of api.players()) {
            if (pl.state === 'dodge') continue;
            const dx = e._bhPos.x - pl.pos.x, dz = e._bhPos.z - pl.pos.z, L = Math.hypot(dx, dz);
            if (L > 0.35 && L < 9.5) {
              pl.pos.x += dx / L * 1.55 * dt;
              pl.pos.z += dz / L * 1.55 * dt;
              api.clampArena(pl.pos);
            }
          }
        }
        if (e.st >= e._bhStep * 0.4 && e._bhStep < 5) {
          e._bhStep++;
          api.fx(e, 'a_bhPull', e._bhPos, {});
        }
        if (e.st >= 2.15) {
          e.sub = 1; api.clearTele(e); api.sfx('bigBoom'); api.shake(0.45);
          api.fx(e, 'a_bhBoom', e._bhPos, { R: 4.6 });
          api.hitCircle(e, e._bhPos, 4.45, 2.15, { push: 2.4 });
        }
      } else if (e.st >= 2.95) {
        clearList(e); api.done(e, api.rand(2.4, 3.1) * enr);
      }
    },
  };

  sets.skMage = ['volley', 'a_homingSkulls', 'a_shadowRunes'];
  ults.skMage = { move: 'a_blackHole', name: '暗影黑洞', at: [0.75, 0.5, 0.25] };

  // ==================== 8. rockScorpion 岩甲蠍王 ====================
  fx.a_venomLine = (at, o) => {
    const L = o.L || 10.8, ang = o.ang || 0;
    api.emit(at, { shape: 'shard', col: '#7ef538', edge: '#0f3004', path: 'line', n: 36, L, W: 1.9, H: 1.5, rot: ang, life: 0.56, stag: 0.14, size: 1.32 });
    api.emit(at, { shape: 'drop', col: '#b8ff54', edge: '#153b06', path: 'line', n: 28, L, W: 2.0, H: 1.1, rot: ang, life: 0.62, stag: 0.14, size: 1.05 });
    api.emit(at, { shape: 'smoke', col: '#c9a659', edge: '#45310f', path: 'line', n: 18, L, W: 2.0, H: 0.8, rot: ang, life: 0.62, stag: 0.14, size: 1.08, op: 0.78 });
  };
  fx.a_sandDig = (at) => {
    api.emit(at, { shape: 'rock', col: '#b88b4b', edge: '#2e1d08', path: 'burst', n: 24, R: 2.6, H: 2.6, g: 2.8, life: 0.65, size: 0.98 });
    api.emit(at, { shape: 'smoke', col: '#dfc07c', edge: '#4f3813', path: 'ring', n: 18, R0: 0.4, R: 2.5, H: 1.1, life: 0.7, size: 1.2, op: 0.8 });
  };
  fx.a_sandTrail = (at) => {
    api.emit(at, { shape: 'rock', col: '#c49854', edge: '#33200a', path: 'fountain', n: 12, R: 1.5, H: 1.8, life: 0.4, size: 0.85 });
  };
  fx.a_rockErupt = (at, o) => {
    const R = o.R || 3.4;
    api.emit(at, { shape: 'rock', col: '#b88b4a', edge: '#2b1a07', path: 'fountain', n: 46, R, H: 5.2, life: 0.92, size: 1.28 });
    api.emit(at, { shape: 'shard', col: '#e3cca0', edge: '#3d2c12', path: 'burst', n: 32, R, H: 3.6, g: 2.8, life: 0.85, size: 1.05 });
    api.emit(at, { shape: 'smoke', col: '#e2c280', edge: '#4f3813', path: 'ring', n: 28, R0: 0.5, R, H: 1.6, life: 0.95, size: 1.4, op: 0.85 });
    api.skFx('bSlam', at, { R, th: 'sand' });
  };
  fx.a_rockUltGather = (at) => {
    api.emit(at, { shape: 'rock', col: '#b88a48', edge: '#2e1c08', path: 'swirl', n: 32, R0: 4.5, R: 1.0, H: 3.6, life: 1.75, turn: 1.6, size: 1.0 });
  };
  fx.a_boulderFall = (at) => {
    api.emit(at, { shape: 'rock', col: '#ab7e42', edge: '#291907', path: 'fall', n: 18, R: 2.1, H: 7.5, life: 0.46, size: 1.22 });
    api.emit(at, { shape: 'smoke', col: '#e3c482', edge: '#4d3612', path: 'ring', n: 14, R0: 0.4, R: 2.5, H: 1.4, life: 0.55, size: 1.3, op: 0.82 });
  };

  moves.a_venomStings = {
    warn: 0.9, range: [0, 13], w: 3,
    start(e, p) {
      clearList(e);
      e._vsAng = api.ang(e.pos, p);
      e._vsOrig = e.pos.clone();
      e.root.rotation.y = e._vsAng;
      e.tele = api.tele(e._vsOrig, 0, 0.9, { rect: [10.8, 2.1], angle: e._vsAng });
      api.fx(e, 'a_sandDig', e.pos, {});
    },
    update(e, dt, p, dist, big, enr) {
      if (e.sub === 0) {
        e.lean = -0.3 * Math.min(1, e.st / 0.9);
        if (e.st >= 0.9) {
          e.sub = 1; e.lean = 0.3;
          api.clearTele(e); api.sfx('swing3'); api.shake(0.22);
          api.fx(e, 'a_venomLine', e._vsOrig, { L: 10.8, ang: e._vsAng });
          api.hitRect(e, e._vsOrig, e._vsAng, 10.5, 2.0, 0.4, { slow: 1.5 });
          e._vsAng = api.ang(e.pos, p); e._vsOrig = e.pos.clone();
          e.root.rotation.y = e._vsAng;
          e.tele = api.tele(e._vsOrig, 0, 0.65, { rect: [10.8, 2.1], angle: e._vsAng });
        }
      } else if (e.sub === 1) {
        e.lean = -0.25 * Math.min(1, (e.st - 0.9) / 0.65);
        if (e.st >= 1.55) {
          e.sub = 2; e.lean = 0.3;
          api.clearTele(e); api.sfx('swing3'); api.shake(0.24);
          api.fx(e, 'a_venomLine', e._vsOrig, { L: 10.8, ang: e._vsAng });
          api.hitRect(e, e._vsOrig, e._vsAng, 10.5, 2.0, 0.45, { slow: 1.5 });
        }
      } else if (e.st >= 2.2) {
        e.lean = 0; clearList(e); api.done(e, api.rand(1.8, 2.5) * enr);
      }
    },
  };

  moves.a_burrowAmbush = {
    warn: 1.15, range: [2, 15], w: 3,
    start(e, p) {
      clearList(e);
      e._ambFrom = e.pos.clone();
      e._ambPos = clampIn(p.clone(), 1.6);
      e._ambTr = 0;
      e.tele = api.tele(e._ambPos, 3.4, 1.15);
      api.sfx('boom');
      api.fx(e, 'a_sandDig', e.pos, {});
    },
    update(e, dt, p, dist, big, enr) {
      if (e.sub === 0) {
        if (e.st < 0.28) {
          e.root.position.y = -2.1 * (e.st / 0.28);
        } else if (e.st < 1.15) {
          const k = api.clamp((e.st - 0.28) / 0.87, 0, 1);
          e.pos.x = e._ambFrom.x + (e._ambPos.x - e._ambFrom.x) * k;
          e.pos.z = e._ambFrom.z + (e._ambPos.z - e._ambFrom.z) * k;
          e.root.position.y = -2.1;
          if (e.st >= e._ambTr) {
            e._ambTr = e.st + 0.26;
            api.fx(e, 'a_sandTrail', V3(e.pos.x, 0.1, e.pos.z), {});
          }
        } else {
          e.sub = 1;
          e.pos.x = e._ambPos.x; e.pos.z = e._ambPos.z; e.root.position.y = 0; e.sq = -0.3;
          api.clearTele(e); api.sfx('bigBoom'); api.shake(0.35);
          api.fx(e, 'a_rockErupt', e._ambPos, { R: 3.4 });
          api.hitCircle(e, e._ambPos, 3.3, 0.85, { push: 1.8 });
        }
      } else {
        e.sq = -0.3 * Math.max(0, 1 - (e.st - 1.15) / 0.4);
        if (e.st >= 1.9) { e.root.position.y = 0; e.sq = 0; clearList(e); api.done(e, api.rand(1.9, 2.6) * enr); }
      }
    },
  };

  moves.a_rockslide = {
    warn: 1.9, range: [0, 22], w: 1,
    start(e, p) {
      clearList(e);
      const px = api.clamp(p.x, -5, 5), pz = api.clamp(p.z, -5, 5);
      // 3 排落石由上往下依序推過，每排 3 顆巨石之間留出寬敞縫隙可穿行
      e._rsRows = [
        { tTele: 0, tFall: 1.9, teleDone: true, hit: false, pts: [V3(px - 6.0, 0, pz - 4.4), V3(px, 0, pz - 4.4), V3(px + 6.0, 0, pz - 4.4)].map(v => clampIn(v, 1.8)) },
        { tTele: 0.72, tFall: 2.52, teleDone: false, hit: false, pts: [V3(px - 5.8, 0, pz), V3(px, 0, pz), V3(px + 5.8, 0, pz)].map(v => clampIn(v, 1.8)) },
        { tTele: 1.44, tFall: 3.14, teleDone: false, hit: false, pts: [V3(px - 6.0, 0, pz + 4.4), V3(px, 0, pz + 4.4), V3(px + 6.0, 0, pz + 4.4)].map(v => clampIn(v, 1.8)) },
      ];
      for (const pt of e._rsRows[0].pts) addTele(e, pt, 2.5, 1.9);
      e._rsOnce = new Set();
      api.fx(e, 'a_rockUltGather', e.pos, {});
    },
    update(e, dt, p, dist, big, enr) {
      if (e.st < 1.9) e.sq = 0.25 * Math.sin(e.st * 8);
      for (const row of e._rsRows) {
        if (!row.teleDone && e.st >= row.tTele) {
          row.teleDone = true;
          for (const pt of row.pts) addTele(e, pt, 2.5, row.tFall - row.tTele);
        }
        if (!row.hit && e.st >= row.tFall) {
          row.hit = true; api.sfx('bigBoom'); api.shake(0.36);
          for (const pt of row.pts) {
            api.fx(e, 'a_boulderFall', pt, {});
            api.hitCircle(e, pt, 2.4, 2.35, { once: e._rsOnce, push: 2.0 });
          }
        }
      }
      if (e.st >= 3.75) { clearList(e); api.done(e, api.rand(2.1, 2.8) * enr); }
    },
  };

  sets.rockScorpion = ['swing', 'a_venomStings', 'a_burrowAmbush'];
  ults.rockScorpion = { move: 'a_rockslide', name: '落石崩塌', at: [0.75, 0.5, 0.25] };

  return { moves, fx, sets, ults };
}
