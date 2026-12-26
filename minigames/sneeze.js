// 小遊戲 7：🌪️ 樹靈大噴嚏（sneeze）— 僅在 BETA 開啟時運作
// 場地左側大樹精靈會先「吸氣」拉近主角（趁機撿金蜜），接著「哈～～啾！」噴出強風；
// 躲在石頭後方的安全區或按住格擋可抗風，被吹進右側泥沼 3 次就輸，時間內收齊金蜜就贏！後期有二連噴嚏與黏腳蜜泡（普攻打破）。
import * as THREE from 'three';

export const id = 'sneeze';
export const attackLocked = false;
export const cameraConfig = { zoom: 1.32, centerBias: 0.45, zOff: -0.2 };

const DURATION = 90;
const MAX_MUD = 3;
const MUD_X = 8.15;
const TREE_X = -10.5;
const PLAY_R = 12.2;

const SKILL_BTN_IDS = ['b-s1', 'b-s2', 'b-s3', 'b-s4', 'b-s5', 'b-s6'];
const LOCKED_SKILL_KEYS = new Set(['KeyU', 'KeyI', 'KeyO', 'KeyP', 'KeyY', 'KeyT']);

const ROCK_SPOTS = [
  { x: -4.4, z: -4.7, r: 1.18 },
  { x: -1.3, z:  0.2, r: 1.24 },
  { x: -4.1, z:  4.9, r: 1.18 },
];

// 第 2～5 章難度曲線（目標金蜜數、吸氣秒數、強風速度、吸氣拉力、二連噴嚏啟動秒數）
const CH_CFG = [
  { target: 17, inhaleDur: 3.30, windSpd: 11.0, pullSpd: 2.4, sneezeDur: 2.05, doubleAt: 24, bubbleCnt: 2, honeyCd: 1.55 },
  { target: 19, inhaleDur: 3.10, windSpd: 11.8, pullSpd: 2.6, sneezeDur: 2.10, doubleAt: 22, bubbleCnt: 2, honeyCd: 1.48 },
  { target: 20, inhaleDur: 2.95, windSpd: 12.5, pullSpd: 2.8, sneezeDur: 2.15, doubleAt: 20, bubbleCnt: 3, honeyCd: 1.42 },
  { target: 21, inhaleDur: 2.80, windSpd: 13.2, pullSpd: 3.0, sneezeDur: 2.20, doubleAt: 18, bubbleCnt: 3, honeyCd: 1.36 },
];

function cfgOf(ch) {
  const idx = Math.max(0, Math.min(CH_CFG.length - 1, (ch || 2) - 2));
  return CH_CFG[idx];
}

function setSkillLock(active, pl, locked) {
  if (locked) {
    if (active._snSkillLocked) return;
    active._snSkillLocked = true;
    if (pl) {
      active._snOrigSl = pl.sl;
      active._snPlayer = pl;
      pl.sl = {};
    }
    active._snBtnSnap = [];
    for (const bid of SKILL_BTN_IDS) {
      const b = document.getElementById(bid);
      if (!b) continue;
      active._snBtnSnap.push({ el: b, disabled: b.disabled });
      b.classList.add('sp-disabled', 'sp-skill-lock');
      b.disabled = true;
      b.setAttribute('aria-disabled', 'true');
    }
    active._snKeyGuard = (e) => {
      if (LOCKED_SKILL_KEYS.has(e.code)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    window.addEventListener('keydown', active._snKeyGuard, true);
  } else {
    if (!active._snSkillLocked) return;
    active._snSkillLocked = false;
    const targetPl = active._snPlayer || pl;
    if (targetPl && active._snOrigSl) targetPl.sl = active._snOrigSl;
    active._snOrigSl = null;
    active._snPlayer = null;
    if (active._snBtnSnap) {
      for (const s of active._snBtnSnap) {
        s.el.classList.remove('sp-disabled', 'sp-skill-lock');
        s.el.disabled = s.disabled;
        s.el.removeAttribute('aria-disabled');
      }
      active._snBtnSnap = null;
    }
    if (active._snKeyGuard) {
      window.removeEventListener('keydown', active._snKeyGuard, true);
      active._snKeyGuard = null;
    }
  }
}

function getSafeZoneTex(api) {
  return api.cachedTex('sn_safe_zone', 256, (g, S) => {
    g.clearRect(0, 0, S, S);
    const grd = g.createLinearGradient(0, 0, S, 0);
    grd.addColorStop(0, 'rgba(72, 255, 168, 0.56)');
    grd.addColorStop(0.75, 'rgba(72, 255, 168, 0.28)');
    grd.addColorStop(1, 'rgba(72, 255, 168, 0.04)');
    g.fillStyle = grd;
    g.beginPath();
    g.roundRect(10, 18, S - 20, S - 36, 26);
    g.fill();

    g.strokeStyle = 'rgba(180, 255, 220, 0.92)';
    g.lineWidth = 7;
    g.setLineDash([16, 10]);
    g.beginPath();
    g.roundRect(12, 20, S - 24, S - 40, 24);
    g.stroke();
    g.setLineDash([]);

    // 清晰「安全區」標示（加深外框對比）
    g.strokeStyle = 'rgba(12, 74, 48, 0.85)';
    g.lineWidth = 8;
    g.font = 'bold 46px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.strokeText('安全區', S * 0.46, S * 0.5);
    g.fillStyle = '#eafff5';
    g.fillText('安全區', S * 0.46, S * 0.5);
  });
}

function getMudTex(api) {
  return api.cachedTex('sn_mud_swamp', 256, (g, S) => {
    const grd = g.createLinearGradient(0, 0, S, 0);
    grd.addColorStop(0, '#7c552e');
    grd.addColorStop(0.18, '#5a3a1d');
    grd.addColorStop(0.55, '#3e2511');
    grd.addColorStop(1, '#261508');
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
    // 有機泥流紋理與泡沫圈
    for (let i = 0; i < 24; i++) {
      const x = ((i * 59 + 29) % (S - 28)) + 20;
      const y = ((i * 97 + 13) % S);
      const r = 9 + (i % 5) * 4.5;
      g.fillStyle = i % 2 === 0 ? 'rgba(148, 102, 54, 0.38)' : 'rgba(38, 20, 8, 0.36)';
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
      if (i % 3 === 0) {
        g.strokeStyle = 'rgba(186, 138, 82, 0.32)';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x, y, r * 0.72, 0.2, Math.PI * 1.4);
        g.stroke();
      }
    }
    // 左側警戒條紋邊界（紅橘斜紋更醒目）
    g.fillStyle = '#ff6a42';
    g.fillRect(0, 0, 14, S);
    g.fillStyle = '#ffd258';
    for (let y = -16; y < S + 16; y += 28) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(14, y + 10);
      g.lineTo(14, y + 20);
      g.lineTo(0, y + 10);
      g.closePath();
      g.fill();
    }
  });
}

function buildTreeSpirit(api) {
  const root = new THREE.Group();
  const pivot = new THREE.Group();
  root.add(pivot);

  const modelHost = new THREE.Group();
  pivot.add(modelHost);

  const ud = {
    pivot,
    isGlb: false,
    crown: null,
    armL: null,
    armR: null,
    eyeL: null,
    eyeR: null,
    browL: null,
    browR: null,
    cheekL: null,
    cheekR: null,
    nose: null,
    noseMat: null,
    mouth: null,
    bodyMat: null,
    texNormal: null,
    texInhale: null,
    texSneeze: null,
    curExpr: 'normal',
  };

  const buildProcTree = (fb) => {
    const barkMat = api.lam('#7d502e', '#241206', 0.14);
    const leafMat1 = api.lam('#3cb458', '#14441e', 0.16);
    const leafMat2 = api.lam('#56cc68', '#1a5624', 0.18);
    const blossomMat = api.lam('#ff9ec8', '#802050', 0.25);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 2.25, 4.4, 14), barkMat);
    trunk.position.y = 2.2;
    fb.add(trunk);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const rt = new THREE.Mesh(new THREE.ConeGeometry(0.65, 2.1, 8), barkMat);
      rt.position.set(Math.cos(a) * 1.8, 0.5, Math.sin(a) * 1.8);
      rt.rotation.z = -Math.cos(a) * 0.9;
      rt.rotation.x = Math.sin(a) * 0.9;
      fb.add(rt);
    }

    const crown = new THREE.Group();
    crown.position.set(-0.55, 5.45, -0.2);
    crown.add(new THREE.Mesh(new THREE.SphereGeometry(2.55, 16, 12), leafMat1));
    [
      [1.4, 0.5, 1.3, 1.55],
      [1.3, 0.6, -1.4, 1.50],
      [-1.4, 0.8, 0.9, 1.65],
      [-1.2, 0.9, -1.2, 1.55],
      [0, 1.75, 0, 1.72],
    ].forEach(([x, y, z, r], i) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), i % 2 === 0 ? leafMat2 : leafMat1);
      puff.position.set(x, y, z);
      crown.add(puff);
    });
    [
      [1.9, 0.9, 0.9], [1.6, 1.5, -0.8], [0.8, 2.3, 1.0], [1.9, -0.1, -1.1],
    ].forEach(([x, y, z]) => {
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), blossomMat);
      fl.position.set(x, y, z);
      crown.add(fl);
    });
    fb.add(crown);

    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 2.4, 8), barkMat);
    armL.position.set(0.7, 2.9, 1.85);
    armL.rotation.x = 0.7;
    armL.rotation.z = -0.35;
    fb.add(armL);

    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 2.4, 8), barkMat);
    armR.position.set(0.7, 2.9, -1.85);
    armR.rotation.x = -0.7;
    armR.rotation.z = -0.35;
    fb.add(armR);

    const face = new THREE.Group();
    face.position.set(1.56, 2.75, 0.22);
    face.rotation.y = -0.34;
    fb.add(face);

    const whiteMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const pupilMat = new THREE.MeshBasicMaterial({ color: '#1a1026' });
    const eyeL = new THREE.Group(); eyeL.position.set(0.05, 0.55, 0.62);
    const eyeR = new THREE.Group(); eyeR.position.set(0.05, 0.55, -0.62);
    for (const eg of [eyeL, eyeR]) {
      const scl = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), whiteMat);
      scl.scale.set(0.55, 1.0, 1.0);
      const pup = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), pupilMat);
      pup.position.set(0.18, 0, 0);
      eg.add(scl, pup);
      eg.userData.pup = pup;
    }
    face.add(eyeL, eyeR);

    const browGeo = new THREE.BoxGeometry(0.24, 0.22, 0.78);
    const browL = new THREE.Mesh(browGeo, leafMat2); browL.position.set(0.14, 1.05, 0.64);
    const browR = new THREE.Mesh(browGeo, leafMat2); browR.position.set(0.14, 1.05, -0.64);
    face.add(browL, browR);

    const cheekMat = new THREE.MeshBasicMaterial({ color: '#ff7092', transparent: true, opacity: 0.72 });
    const cheekL = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), cheekMat); cheekL.position.set(0.05, -0.1, 0.92);
    const cheekR = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), cheekMat); cheekR.position.set(0.05, -0.1, -0.92);
    face.add(cheekL, cheekR);

    const noseMat = api.lam('#d88044', '#601800', 0.15);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), noseMat);
    nose.scale.set(1.25, 0.95, 0.95);
    nose.position.set(0.36, 0.12, 0);
    face.add(nose);

    const mouth = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 12, 10),
      new THREE.MeshBasicMaterial({ color: '#2b0d18' })
    );
    mouth.scale.set(0.55, 0.45, 1.15);
    mouth.position.set(0.14, -0.62, 0);
    face.add(mouth);

    ud.isGlb = false;
    ud.crown = crown;
    ud.armL = armL;
    ud.armR = armR;
    ud.eyeL = eyeL;
    ud.eyeR = eyeR;
    ud.browL = browL;
    ud.browR = browR;
    ud.cheekL = cheekL;
    ud.cheekR = cheekR;
    ud.nose = nose;
    ud.noseMat = noseMat;
    ud.mouth = mouth;
  };

  if (api.mountSpecialGlb) {
    api.mountSpecialGlb(modelHost, 'mg_tree_spirit', buildProcTree, null, (glb) => {
      // GLB 預設朝 +Z，旋轉面向 +X 場地並微朝鏡頭讓滑稽表情最清楚
      glb.rotation.y = Math.PI / 2 - 0.12;
      let bodyMat = null;
      let noseMat = null;
      glb.traverse(o => {
        if (o.name === 'crown') ud.crown = o;
        else if (o.name === 'arm_l') ud.armL = o;
        else if (o.name === 'arm_r') ud.armR = o;
        else if (o.name === 'nose') ud.nose = o;
        if (o.isMesh && o.material && !Array.isArray(o.material)) {
          if (o.name === 'nose' || (o.parent && o.parent.name === 'nose')) {
            if (!noseMat) {
              noseMat = o.material.clone();
              noseMat.userData = { sharedMap: true };
            }
            o.material = noseMat;
          } else {
            if (!bodyMat) {
              bodyMat = o.material.clone();
              bodyMat.userData = { sharedMap: true };
              ud.texNormal = bodyMat.map || null;
            }
            o.material = bodyMat;
          }
        }
      });
      ud.isGlb = true;
      ud.bodyMat = bodyMat;
      ud.noseMat = noseMat;
      ud.eyeL = ud.eyeR = ud.browL = ud.browR = ud.cheekL = ud.cheekR = ud.mouth = null;
      if (api.loadSpecialTex) {
        api.loadSpecialTex('mg_tree_inhale.webp', (t) => { ud.texInhale = t; });
        api.loadSpecialTex('mg_tree_sneeze.webp', (t) => { ud.texSneeze = t; });
      }
    });
  } else {
    buildProcTree(modelHost);
  }

  root.userData = ud;
  return root;
}

function buildBoulderWithSafeZone(api, spot) {
  const g = new THREE.Group();
  const stoneMat = api.lam('#7d879b', '#222838', 0.14);
  const darkStoneMat = api.lam('#646e82', '#1a2030', 0.12);
  const lightStoneMat = api.lam('#96a0b4', '#2a3244', 0.14);
  const mossMat = api.lam('#52b25e', '#1a4222', 0.16);
  const mossHiMat = api.lam('#6ece74', '#1f5026', 0.18);

  // 主巨石（多面體削石感）
  const mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(spot.r, 0), stoneMat);
  mainRock.scale.set(1.02, 1.18, 1.06);
  mainRock.rotation.set(0.14, 0.35, -0.08);
  mainRock.position.y = spot.r * 0.78;
  g.add(mainRock);

  // 兩顆伴生小岩與碎石增加層次（都在原碰撞半徑內）
  const sideRock1 = new THREE.Mesh(new THREE.DodecahedronGeometry(spot.r * 0.58, 0), darkStoneMat);
  sideRock1.scale.set(1.12, 0.88, 0.96);
  sideRock1.position.set(-0.46, spot.r * 0.42, 0.62);
  g.add(sideRock1);

  const sideRock2 = new THREE.Mesh(new THREE.DodecahedronGeometry(spot.r * 0.44, 0), lightStoneMat);
  sideRock2.scale.set(0.95, 0.82, 1.08);
  sideRock2.position.set(0.42, spot.r * 0.30, -0.68);
  g.add(sideRock2);

  // 頂部青苔墊＋兩小撮苔癬＋碎石點綴
  const mossCap = new THREE.Mesh(new THREE.SphereGeometry(spot.r * 0.74, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.48), mossMat);
  mossCap.scale.set(1.05, 0.85, 0.96);
  mossCap.position.set(-0.04, spot.r * 1.24, 0.04);
  g.add(mossCap);

  const mossTuft = new THREE.Mesh(new THREE.DodecahedronGeometry(spot.r * 0.30, 0), mossHiMat);
  mossTuft.scale.set(1.2, 0.55, 1.0);
  mossTuft.position.set(-0.42, spot.r * 0.86, 0.56);
  g.add(mossTuft);

  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.5;
    const peb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18 + (i % 2) * 0.06, 0), i === 0 ? lightStoneMat : darkStoneMat);
    peb.scale.set(1.2, 0.65, 1.0);
    peb.position.set(Math.cos(a) * (spot.r * 0.92), 0.10, Math.sin(a) * (spot.r * 0.92));
    g.add(peb);
  }

  // 石頭後方（+X 側）清楚標示地面安全區
  const safeMat = new THREE.MeshBasicMaterial({
    map: getSafeZoneTex(api),
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  safeMat.userData = { sharedMap: true };
  const safePlane = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.75), safeMat);
  safePlane.rotation.x = -Math.PI / 2;
  safePlane.position.set(spot.r + 1.65, 0.06, 0);
  g.add(safePlane);

  g.position.set(spot.x, 0, spot.z);
  g.userData = { safeMat, safePlane };
  return g;
}

function buildMudSwamp(api) {
  const g = new THREE.Group();
  const mudMat = new THREE.MeshBasicMaterial({
    map: getMudTex(api),
    transparent: true,
    opacity: 0.92,
  });
  mudMat.userData = { sharedMap: true };

  // 覆蓋右側泥沼帶（x = 8.15 .. 15.0）
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 22.0), mudMat);
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(MUD_X + 3.4, 0.045, 0);
  g.add(strip);

  // 泥沼邊界警示木樁與蘆葦叢（視覺點綴，不阻擋路徑）
  const postMat = api.lam('#7a4e28', '#221206', 0.14);
  const capMat = api.lam('#ff6a42', '#702008', 0.30);
  for (let i = 0; i < 5; i++) {
    const pz = -8.0 + i * 4.0;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.85, 7), postMat);
    post.position.set(MUD_X + 0.35, 0.42, pz);
    post.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.08;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.16, 7), capMat);
    cap.position.set(MUD_X + 0.35, 0.78, pz);
    g.add(post, cap);
  }

  // 冒泥泡＋水紋圈
  const bubbles = [];
  const bubMat = api.lam('#744c26', '#2a1608', 0.22);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#9c6e3c', transparent: true, opacity: 0.42, depthWrite: false });
  for (let i = 0; i < 8; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), bubMat);
    const bx = MUD_X + 1.1 + (i % 3) * 1.45;
    const bz = -7.5 + i * 2.15;
    b.position.set(bx, 0.1, bz);
    const br = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.56, 16), ringMat);
    br.rotation.x = -Math.PI / 2;
    br.position.set(bx, 0.055, bz);
    g.add(b, br);
    bubbles.push({ mesh: b, ring: br, phase: i * 0.9 });
  }

  g.userData = { bubbles };
  return g;
}

function buildHoneyMesh(api) {
  const g = new THREE.Group();
  const honeyGrp = new THREE.Group();
  honeyGrp.position.y = 0.86;
  g.add(honeyGrp);

  // 六角蜂巢晶體金蜜罐身＋頂部蠟蓋＋溢出金蜜滴
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.44, 0.50, 0.58, 6),
    api.lam('#ffd438', '#ff9400', 0.52)
  );
  honeyGrp.add(body);

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48, 0.48, 0.12, 6),
    api.lam('#fff1a4', '#ffb820', 0.55)
  );
  rim.position.y = 0.30;
  honeyGrp.add(rim);

  const drop = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 10, 8),
    api.lam('#fff49c', '#ffc018', 0.65)
  );
  drop.scale.set(1.0, 1.18, 1.0);
  drop.position.y = 0.46;
  honeyGrp.add(drop);

  // 兩滴外緣小蜜珠
  const beadMat = api.lam('#ffda48', '#ff9e00', 0.55);
  const bead1 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), beadMat);
  bead1.position.set(0.46, 0.14, 0.12);
  const bead2 = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), beadMat);
  bead2.position.set(-0.44, -0.05, -0.18);
  honeyGrp.add(bead1, bead2);

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.56, 0.96, 20),
    api.glowMat('#ffe468', 0.78, true)
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.07;
  g.add(halo);

  g.userData = { body: honeyGrp, drop: null, halo };
  return g;
}

function buildStickyBubbleMesh(api) {
  const g = new THREE.Group();
  const bubbleMat = new THREE.MeshLambertMaterial({
    color: '#ffa428',
    emissive: '#cc5400',
    emissiveIntensity: 0.42,
    transparent: true,
    opacity: 0.80,
  });
  const orbGrp = new THREE.Group();
  orbGrp.position.y = 0.45;
  g.add(orbGrp);

  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.82, 14, 10), bubbleMat);
  orb.scale.set(1.18, 0.72, 1.18);
  orbGrp.add(orb);

  // 兩顆附著小蜜泡＋白色高光點，更像黏呼呼蜂蜜泡泡
  const sub1 = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), bubbleMat);
  sub1.position.set(0.68, -0.08, 0.36);
  const sub2 = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), bubbleMat);
  sub2.position.set(-0.62, -0.14, -0.42);
  const shine = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 6),
    new THREE.MeshBasicMaterial({ color: '#fff8d4', transparent: true, opacity: 0.85 })
  );
  shine.scale.set(1.3, 0.65, 1.0);
  shine.position.set(-0.24, 0.46, 0.28);
  orbGrp.add(sub1, sub2, shine);

  const puddle = new THREE.Mesh(
    new THREE.CircleGeometry(1.28, 20),
    new THREE.MeshBasicMaterial({ color: '#e88a18', transparent: true, opacity: 0.45, depthWrite: false })
  );
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.y = 0.055;
  g.add(puddle);

  const rim = new THREE.Mesh(
    new THREE.RingGeometry(1.18, 1.38, 22),
    api.glowMat('#ffb438', 0.85, false)
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.07;
  g.add(rim);

  g.userData = { orb: orbGrp, rim };
  return g;
}

function isBehindRock(x, z) {
  for (const r of ROCK_SPOTS) {
    if (x >= r.x + 0.35 && x <= r.x + r.r + 3.65 && Math.abs(z - r.z) <= 1.48) {
      return true;
    }
  }
  return false;
}

function resolveRockAndTreeCollision(pl) {
  if (!pl) return;
  // 不能走進樹幹裡
  const tdx = pl.pos.x - TREE_X;
  const tdz = pl.pos.z;
  const td = Math.hypot(tdx, tdz);
  const minTreeD = 2.65;
  if (td < minTreeD && td > 1e-4) {
    pl.pos.x = TREE_X + (tdx / td) * minTreeD;
    pl.pos.z = (tdz / td) * minTreeD;
  }
  // 石頭圓形推開
  for (const r of ROCK_SPOTS) {
    const dx = pl.pos.x - r.x;
    const dz = pl.pos.z - r.z;
    const d = Math.hypot(dx, dz);
    const minD = r.r + 0.56;
    if (d < minD && d > 1e-4) {
      pl.pos.x = r.x + (dx / d) * minD;
      pl.pos.z = r.z + (dz / d) * minD;
    }
  }
}

function spawnHoney(active, api, biasLeft = false) {
  const { ctx, rand } = api;
  let bx = 0, bz = 0, bestSc = -1e9;
  for (let tries = 0; tries < 24; tries++) {
    const x = biasLeft ? rand(-7.6, -2.0) : rand(-7.4, 6.2);
    const z = rand(-7.6, 7.6);
    if (Math.hypot(x, z) > PLAY_R - 1.2) continue;
    let blocked = false;
    for (const r of ROCK_SPOTS) {
      if (Math.hypot(x - r.x, z - r.z) < r.r + 1.05) { blocked = true; break; }
    }
    if (blocked) continue;
    let minOther = 99;
    for (const h of active.snHoneys) {
      const d = Math.hypot(h.x - x, h.z - z);
      if (d < minOther) minOther = d;
    }
    const sc = Math.min(minOther, 4.5);
    if (sc > bestSc) { bestSc = sc; bx = x; bz = z; }
  }
  const mesh = buildHoneyMesh(api);
  mesh.position.set(bx, 0, bz);
  ctx.scene.add(mesh);
  active.snHoneys.push({ x: bx, z: bz, phase: rand(0, Math.PI * 2), mesh });
}

function spawnStickyBubble(active, api) {
  const { ctx, rand } = api;
  if (active.snBubbles.length >= 4) return;
  let bx = 0, bz = 0;
  for (let tries = 0; tries < 18; tries++) {
    const x = rand(-5.2, 5.2);
    const z = rand(-6.5, 6.5);
    if (Math.hypot(x, z) > PLAY_R - 1.5) continue;
    let bad = false;
    for (const r of ROCK_SPOTS) {
      if (Math.hypot(x - r.x, z - r.z) < r.r + 1.3) { bad = true; break; }
    }
    if (bad) continue;
    // 避開安全區正中央，但可落在通路旁
    if (isBehindRock(x, z)) continue;
    bx = x; bz = z; break;
  }
  const mesh = buildStickyBubbleMesh(api);
  mesh.position.set(bx, 0, bz);
  ctx.scene.add(mesh);
  active.snBubbles.push({ x: bx, z: bz, life: 16, phase: rand(0, Math.PI * 2), mesh });
  ctx.burst(new THREE.Vector3(bx, 0.6, bz), '#ffaa28', 8, 3.6);
}

function popBubble(active, idx, api) {
  const b = active.snBubbles[idx];
  if (!b) return false;
  const { ctx } = api;
  ctx.burst(new THREE.Vector3(b.x, 0.7, b.z), '#ffcf48', 14, 5.0);
  ctx.ring(new THREE.Vector3(b.x, 0.12, b.z), '#ffe478', 2.0, 0.3);
  ctx.floatText('💥 打破蜜泡！', new THREE.Vector3(b.x, 1.3, b.z), 'heal');
  ctx.AU.sfx('loot1');
  ctx.scene.remove(b.mesh);
  api.disposeObj(b.mesh);
  active.snBubbles.splice(idx, 1);
  active.snBubblesPopped++;
  return true;
}

function refreshHud(active, api) {
  const cfg = active.snCfg;
  const rem = Math.max(0, DURATION - active.elapsed);
  const hearts = '🛡️'.repeat(Math.max(0, MAX_MUD - active.snMudHits)) + '💦'.repeat(Math.min(MAX_MUD, active.snMudHits));
  const phaseTxt =
    active.snPhase === 'inhale' ? '😮 樹靈吸氣中…快撿金蜜準備躲！' :
    active.snPhase === 'inhale2' ? '😲 二連噴嚏吸氣！快穩住！' :
    active.snPhase === 'sneeze' ? '🌪️ 哈——啾！躲石頭後或格擋！' :
    '🌿 樹靈休息中…快去撿金蜜！';
  api.setHud(
    `🌪️ 樹靈大噴嚏｜金蜜 <b>${active.snScore}/${cfg.target}</b>｜${api.fmtMMSS(rem)}`,
    api.clamp(active.snScore / cfg.target, 0, 1),
    `機會 ${hearts}｜${phaseTxt}`
  );
}

const streakGeo = new THREE.BoxGeometry(2.6, 0.08, 0.14);   // 風絲共用一份，不要每場重建
export function init(active, api) {
  const { ctx } = api;
  const cfg = cfgOf(active.ch);
  ctx.setTimeLeft(DURATION);
  ctx.setStageTime(DURATION);
  api.setButtonsLocked(false);
  if (api.preloadSpecial3d) api.preloadSpecial3d(['mg_tree_spirit']);

  const pl = ctx.getPlayer();
  if (pl) {
    pl.pos.set(-1.5, 0, 2.5);
    pl.facing = -Math.PI / 2;
  }
  setSkillLock(active, pl, true);

  // 大樹精靈（左側，微微面向鏡頭讓滑稽表情超明顯！）
  const tree = buildTreeSpirit(api);
  tree.position.set(TREE_X, 0, 0);
  tree.rotation.y = -0.28;
  ctx.scene.add(tree);
  active.meshes.push(tree);

  // 右側泥沼區
  const mud = buildMudSwamp(api);
  ctx.scene.add(mud);
  active.meshes.push(mud);

  // 三顆躲風巨石＋安全區
  const rocks = [];
  for (const sp of ROCK_SPOTS) {
    const rm = buildBoulderWithSafeZone(api, sp);
    ctx.scene.add(rm);
    active.meshes.push(rm);
    rocks.push(rm);
  }

  // 強風線段特效池（12 條輕量風絲，不掉幀）
  const windStreaks = [];
  for (let i = 0; i < 12; i++) {
    const sm = new THREE.Mesh(
      streakGeo,
      new THREE.MeshBasicMaterial({ color: '#e4fbff', transparent: true, opacity: 0, depthWrite: false })
    );
    sm.userData.sharedGeo = true;
    sm.position.set(-8 + (i % 4) * 4.5, 0.8 + (i % 3) * 0.9, -7.2 + i * 1.3);
    ctx.scene.add(sm);
    active.meshes.push(sm);
    windStreaks.push({ mesh: sm, spd: 18 + (i % 4) * 3.5, z: -7.2 + i * 1.3 });
  }

  active.snCfg = cfg;
  active.snTree = tree;
  active.snMud = mud;
  active.snRocks = rocks;
  active.snWindStreaks = windStreaks;

  active.snScore = 0;
  active.snMudHits = 0;
  active.snBubblesPopped = 0;
  active.snGraceT = 0;
  active.snPhase = 'calm'; // 'calm' | 'inhale' | 'sneeze' | 'inhale2'
  active.snPhaseT = 0;
  active.snPhaseDur = 1.8;
  active.snSecondPending = false;
  active.snDoubleNotified = false;
  active.snPrevX = pl ? pl.pos.x : -1.5;
  active.snPrevZ = pl ? pl.pos.z : 2.5;
  active.snStuckWarnCd = 0;
  active.snBlockFxCd = 0;

  active.snHoneys = [];
  active.snBubbles = [];
  active.snHoneyCd = 0.8;

  for (let i = 0; i < 2; i++) spawnHoney(active, api, i === 0);
  refreshHud(active, api);
}

export function onHit(active, pos, radius, power, dir, isSkill, api) {
  if (!active || active.ended || !active.snBubbles) return false;
  let hit = false;
  for (let i = active.snBubbles.length - 1; i >= 0; i--) {
    const b = active.snBubbles[i];
    if (Math.hypot(b.x - pos.x, b.z - pos.z) <= radius + 2.15) {
      if (popBubble(active, i, api)) hit = true;
    }
  }
  return hit;
}

export function onProjectileHit(active, proj, api) {
  if (!active || active.ended || !proj || !proj.friendly || !active.snBubbles) return false;
  const p = proj.m.position;
  for (let i = active.snBubbles.length - 1; i >= 0; i--) {
    const b = active.snBubbles[i];
    if (Math.hypot(b.x - p.x, b.z - p.z) <= 1.85) {
      return popBubble(active, i, api);
    }
  }
  return false;
}

export function nearestInteractTarget(active, pos, maxD = 12) {
  if (!active || active.ended || !active.snBubbles || !pos) return null;
  let best = null, bd = maxD;
  for (const b of active.snBubbles) {
    const d = Math.hypot(b.x - pos.x, b.z - pos.z);
    if (d < bd) { bd = d; best = { pos: new THREE.Vector3(b.x, 0, b.z), radius: 1.0 }; }
  }
  return best;
}

export function onPlayerDown(active, p) {
  if (!p) return false;
  p.hp = p.maxHp;
  p.iframe = 1.0;
  return true;
}

function finishSneezeWin(active, api) {
  if (active.ended) return;
  active.ended = true;
  api.clearTopTip();
  api.renderArrows([]);
  const rem = Math.max(0, DURATION - active.elapsed);
  const stars = (active.snMudHits === 0 && rem >= 30) ? 3
    : ((active.snMudHits === 0 && rem >= 14) || (active.snMudHits === 1 && rem >= 22)) ? 2
    : 1;
  active.won = true;
  active.resultStars = stars;
  active.resultNote = `收齊 ${active.snScore} 顆金蜜（剩餘 ${Math.ceil(rem)} 秒・落泥沼 ${active.snMudHits} 次・打破 ${active.snBubblesPopped} 顆蜜泡）`;
  api.ctx.endGame(true, false);
}

function finishSneezeFail(active, api, reason) {
  if (active.ended) return;
  active.ended = true;
  api.clearTopTip();
  api.renderArrows([]);
  active.won = false;
  active.resultStars = 0;
  active.resultNote = `${reason}（已收集 ${active.snScore}/${active.snCfg.target} 顆金蜜）`;
  api.ctx.endGame(false, false);
}

export function update(active, dt, api) {
  const { ctx, clamp } = api;
  const pl = ctx.getPlayer();
  const cfg = active.snCfg;

  if (pl && pl.input) {
    pl.input.summon = false;
    pl.input.ult = false;
    if (pl.input.skill) {
      for (let i = 0; i < pl.input.skill.length; i++) pl.input.skill[i] = false;
    }
  }
  if (active.snGraceT > 0) active.snGraceT = Math.max(0, active.snGraceT - dt);

  const inPhase2 = active.elapsed >= cfg.doubleAt || active.snScore >= Math.ceil(cfg.target * 0.45);
  if (inPhase2 && !active.snDoubleNotified) {
    active.snDoubleNotified = true;
    ctx.AU.sfx('wave');
  }

  // 1) 狀態機：calm -> inhale -> sneeze -> (若 Phase2: inhale2 -> sneeze) -> calm
  active.snPhaseT += dt;
  if (active.snPhase === 'calm' && active.snPhaseT >= active.snPhaseDur) {
    active.snPhase = 'inhale';
    active.snPhaseT = 0;
    active.snPhaseDur = cfg.inhaleDur;
    active.snSecondPending = inPhase2;
    ctx.AU.sfx('rustle');
    // 吸氣開始時偏左側補 1 顆誘人金蜜
    if (active.snHoneys.length < 3 && active.snScore + active.snHoneys.length < cfg.target) spawnHoney(active, api, true);
  } else if ((active.snPhase === 'inhale' || active.snPhase === 'inhale2') && active.snPhaseT >= active.snPhaseDur) {
    const isSecond = active.snPhase === 'inhale2';
    active.snPhase = 'sneeze';
    active.snPhaseT = 0;
    active.snPhaseDur = isSecond ? cfg.sneezeDur * 0.82 : cfg.sneezeDur;
    ctx.floatText(isSecond ? '🌪️ 再來一啾！！' : '🌪️ 哈——啾！！', new THREE.Vector3(TREE_X + 3.2, 4.4, 0), 'hurt');
    ctx.AU.sfx('bigBoom');
    ctx.burst(new THREE.Vector3(TREE_X + 2.4, 2.5, 0), '#d8fbff', 22, 10.5, 1.4);
    // 噴嚏伴隨噴出黏腳蜜泡（第 12 秒起開始噴，後期更多）
    if (active.elapsed >= 12) {
      const cnt = inPhase2 ? (isSecond ? 1 : cfg.bubbleCnt) : 1;
      for (let k = 0; k < cnt; k++) spawnStickyBubble(active, api);
    }
  } else if (active.snPhase === 'sneeze' && active.snPhaseT >= active.snPhaseDur) {
    if (active.snSecondPending) {
      active.snSecondPending = false;
      active.snPhase = 'inhale2';
      active.snPhaseT = 0;
      active.snPhaseDur = 1.25;
      ctx.floatText('😲 二連噴嚏！', new THREE.Vector3(TREE_X + 3.2, 4.4, 0), 'hurt');
      ctx.AU.sfx('bossWarn');
    } else {
      active.snPhase = 'calm';
      active.snPhaseT = 0;
      active.snPhaseDur = 1.95;
    }
  }

  // 2) 大樹精靈滑稽表情與肢體動畫（3D GLB 與程式造型共用狀態機）
  const td = active.snTree && active.snTree.userData;
  if (td) {
    const pFrac = clamp(active.snPhaseT / Math.max(0.1, active.snPhaseDur), 0, 1);
    if (td.isGlb) {
      const wantExpr = active.snPhase === 'sneeze' ? 'sneeze'
        : (active.snPhase === 'inhale' || active.snPhase === 'inhale2') ? 'inhale' : 'normal';
      if (td.bodyMat) {
        const wantTex = wantExpr === 'sneeze' ? (td.texSneeze || td.texNormal)
          : wantExpr === 'inhale' ? (td.texInhale || td.texNormal) : td.texNormal;
        if (wantTex && td.bodyMat.map !== wantTex) {
          td.bodyMat.map = wantTex;
          td.bodyMat.needsUpdate = true;
          td.curExpr = wantExpr;
        }
      }
      if (active.snPhase === 'calm') {
        td.pivot.rotation.z = Math.sin(active.elapsed * 2.2) * 0.04;
        if (td.crown) td.crown.rotation.z = Math.sin(active.elapsed * 3.0) * 0.05;
        if (td.armL) { td.armL.rotation.z = Math.sin(active.elapsed * 2.5) * 0.10; td.armL.rotation.x = 0; }
        if (td.armR) { td.armR.rotation.z = -Math.sin(active.elapsed * 2.5) * 0.10; td.armR.rotation.x = 0; }
        if (td.nose) td.nose.scale.set(1, 1, 1);
        if (td.noseMat) { td.noseMat.emissive.set('#000000'); td.noseMat.emissiveIntensity = 0; }
      } else if (active.snPhase === 'inhale' || active.snPhase === 'inhale2') {
        const shake = Math.sin(active.elapsed * (26 + pFrac * 24)) * (0.035 + pFrac * 0.07);
        td.pivot.rotation.z = 0.08 + pFrac * 0.30 + shake * 0.5;
        if (td.crown) td.crown.rotation.z = shake * 1.25;
        if (td.armL) { td.armL.rotation.z = 0.22 + pFrac * 0.30; td.armL.rotation.x = 0.12 * pFrac; }
        if (td.armR) { td.armR.rotation.z = -(0.22 + pFrac * 0.30); td.armR.rotation.x = 0.12 * pFrac; }
        const nSc = 1.0 + pFrac * 0.42 + Math.sin(active.elapsed * 32) * 0.05;
        if (td.nose) td.nose.scale.set(nSc, nSc, nSc * 1.22);
        if (td.noseMat) { td.noseMat.emissive.set('#d02018'); td.noseMat.emissiveIntensity = 0.12 + pFrac * 0.26; }
      } else if (active.snPhase === 'sneeze') {
        const slam = Math.exp(-pFrac * 4.5);
        td.pivot.rotation.z = -0.32 * (0.55 + slam * 0.65) + Math.sin(active.elapsed * 42) * 0.04;
        if (td.crown) td.crown.rotation.z = Math.sin(active.elapsed * 48) * 0.14;
        if (td.armL) { td.armL.rotation.z = 0.12; td.armL.rotation.x = -0.52; }
        if (td.armR) { td.armR.rotation.z = -0.12; td.armR.rotation.x = -0.52; }
        if (td.nose) td.nose.scale.set(1.28, 0.92, 1.18);
        if (td.noseMat) { td.noseMat.emissive.set('#dd4420'); td.noseMat.emissiveIntensity = 0.22; }
      }
    } else if (active.snPhase === 'calm') {
      td.pivot.rotation.z = Math.sin(active.elapsed * 2.2) * 0.04;
      td.crown.rotation.z = Math.sin(active.elapsed * 3.0) * 0.05;
      td.armL.rotation.z = -0.35 + Math.sin(active.elapsed * 2.5) * 0.12;
      td.armR.rotation.z = -0.35 + Math.sin(active.elapsed * 2.5) * 0.12;
      td.nose.scale.set(1.2, 0.95, 0.95);
      td.noseMat.color.set('#d88044');
      td.noseMat.emissive.set('#601800');
      td.noseMat.emissiveIntensity = 0.14;
      td.cheekL.scale.setScalar(1.0);
      td.cheekR.scale.setScalar(1.0);
      td.eyeL.scale.set(1, 1, 1);
      td.eyeR.scale.set(1, 1, 1);
      td.browL.rotation.x = 0;
      td.browR.rotation.x = 0;
      td.mouth.scale.set(0.55, 0.40, 1.1);
    } else if (active.snPhase === 'inhale' || active.snPhase === 'inhale2') {
      const shake = Math.sin(active.elapsed * (26 + pFrac * 24)) * (0.04 + pFrac * 0.08);
      td.pivot.rotation.z = 0.08 + pFrac * 0.34 + shake * 0.5;
      td.crown.rotation.z = shake * 1.4;
      td.armL.rotation.z = 0.55 + pFrac * 0.55;
      td.armR.rotation.z = 0.55 + pFrac * 0.55;
      const nSc = 1.15 + pFrac * 0.85 + Math.sin(active.elapsed * 32) * 0.08;
      td.nose.scale.set(nSc * 1.25, nSc, nSc);
      td.noseMat.color.setRGB(0.95, 0.25 * (1 - pFrac), 0.2 * (1 - pFrac));
      td.noseMat.emissive.set('#ff1818');
      td.noseMat.emissiveIntensity = 0.25 + pFrac * 0.72;
      td.cheekL.scale.setScalar(1.0 + pFrac * 0.65);
      td.cheekR.scale.setScalar(1.0 + pFrac * 0.65);
      td.eyeL.scale.set(1, Math.max(0.28, 1 - pFrac * 0.7), 1);
      td.eyeR.scale.set(1, Math.max(0.28, 1 - pFrac * 0.7), 1);
      td.browL.rotation.x = -0.35 * pFrac;
      td.browR.rotation.x = 0.35 * pFrac;
      td.mouth.scale.set(0.55, 0.55 + pFrac * 0.45, 0.65);
    } else if (active.snPhase === 'sneeze') {
      const slam = Math.exp(-pFrac * 4.5);
      td.pivot.rotation.z = -0.34 * (0.55 + slam * 0.65) + Math.sin(active.elapsed * 42) * 0.04;
      td.crown.rotation.z = Math.sin(active.elapsed * 48) * 0.16;
      td.armL.rotation.z = -0.95;
      td.armR.rotation.z = -0.95;
      td.nose.scale.set(1.55, 0.85, 1.15);
      td.noseMat.emissive.set('#ff6638');
      td.noseMat.emissiveIntensity = 0.5;
      td.cheekL.scale.setScalar(0.85);
      td.cheekR.scale.setScalar(0.85);
      td.eyeL.scale.set(1, 0.22, 1);
      td.eyeR.scale.set(1, 0.22, 1);
      td.mouth.scale.set(0.75, 1.55, 1.55);
    }
  }

  // 3) 強風與吸氣氣流視覺＋安全區亮燈
  const safeGlow = (active.snPhase === 'sneeze') ? 0.96
    : (active.snPhase === 'inhale' || active.snPhase === 'inhale2') ? (0.62 + 0.32 * Math.sin(active.elapsed * 14))
    : 0.42;
  for (const rm of active.snRocks) {
    if (rm.userData && rm.userData.safeMat) rm.userData.safeMat.opacity = safeGlow;
  }

  for (const ws of active.snWindStreaks) {
    if (active.snPhase === 'sneeze') {
      ws.mesh.material.opacity = 0.68;
      ws.mesh.material.color.set('#e8fcff');
      ws.mesh.scale.set(1.3, 1, 1);
      ws.mesh.position.x += ws.spd * dt;
      if (ws.mesh.position.x > MUD_X + 3) ws.mesh.position.x = TREE_X + 2.2;
    } else if (active.snPhase === 'inhale' || active.snPhase === 'inhale2') {
      ws.mesh.material.opacity = 0.34;
      ws.mesh.material.color.set('#ffeaa8');
      ws.mesh.scale.set(0.75, 1, 1);
      ws.mesh.position.x -= ws.spd * 0.42 * dt;
      if (ws.mesh.position.x < TREE_X + 2.0) ws.mesh.position.x = MUD_X + 1.0;
    } else {
      ws.mesh.material.opacity = 0;
    }
  }

  // 泥沼冒泡動畫
  if (active.snMud && active.snMud.userData.bubbles) {
    for (const b of active.snMud.userData.bubbles) {
      const s = 0.45 + 0.55 * Math.abs(Math.sin(active.elapsed * 2.4 + b.phase));
      b.mesh.scale.set(s, s * 0.72, s);
    }
  }

  // 4) 主角受吸氣／強風／蜜泡黏腳與泥沼判定
  if (pl) {
    // 先檢查是否踩在黏腳蜜泡裡（拉住移動 70%，普攻打破即脫困）
    let stuck = false;
    for (const b of active.snBubbles) {
      if (Math.hypot(pl.pos.x - b.x, pl.pos.z - b.z) <= 1.38) { stuck = true; break; }
    }
    if (stuck) {
      pl.pos.x = active.snPrevX + (pl.pos.x - active.snPrevX) * 0.30;
      pl.pos.z = active.snPrevZ + (pl.pos.z - active.snPrevZ) * 0.30;
      active.snStuckWarnCd -= dt;
      if (active.snStuckWarnCd <= 0) {
        active.snStuckWarnCd = 1.2;
        ctx.floatText('🍯 黏住啦！按普攻打破！', new THREE.Vector3(pl.pos.x, 1.8, pl.pos.z), 'hurt');
      }
    }

    const behindRock = isBehindRock(pl.pos.x, pl.pos.z);
    const blocking = pl.state === 'block';

    if (active.snPhase === 'inhale' || active.snPhase === 'inhale2') {
      const pullMul = blocking ? 0.25 : 1.0;
      pl.pos.x -= cfg.pullSpd * pullMul * dt;
      const leftSec = Math.max(0, active.snPhaseDur - active.snPhaseT);
      if (leftSec <= 1.25) {
        api.showTopTip('⚠️ 要打噴嚏啦！躲安全區或格擋！', 'warn');
      } else {
        api.showTopTip('😮 吸氣中！趁機撿金蜜準備躲風');
      }
    } else if (active.snPhase === 'sneeze') {
      if (behindRock) {
        api.showTopTip('🛡️ 石頭安全區擋住強風！');
      } else if (blocking) {
        // 格擋強力抗風（只微微滑退 14%）
        pl.pos.x += cfg.windSpd * 0.14 * dt;
        active.snBlockFxCd -= dt;
        if (active.snBlockFxCd <= 0) {
          active.snBlockFxCd = 0.28;
          ctx.burst(new THREE.Vector3(pl.pos.x - 0.5, 1.1, pl.pos.z), '#88f2ff', 5, 3.2);
          ctx.AU.sfx('block');
        }
        api.showTopTip('🛡️ 格擋頂住強風中！');
      } else {
        // 沒躲石頭又沒格擋 → 被強風狂吹往右側泥沼！
        pl.pos.x += cfg.windSpd * dt;
        api.showTopTip('🌪️ 哈——啾！快躲安全區或格擋！', 'warn');
      }
    } else if (stuck) {
      api.showTopTip('🍯 黏住啦！按「普攻」打破蜜泡！', 'warn');
    } else {
      api.clearTopTip();
    }

    // 樹與石頭碰撞推開
    resolveRockAndTreeCollision(pl);
    // 場地邊界限制（允許滑入右側泥沼觸發落泥判定）
    pl.pos.z = clamp(pl.pos.z, -9.2, 9.2);
    pl.pos.x = clamp(pl.pos.x, TREE_X + 2.5, MUD_X + 2.8);

    active.snPrevX = pl.pos.x;
    active.snPrevZ = pl.pos.z;

    // 吹進右側泥沼判定！
    if (active.snGraceT <= 0 && pl.pos.x >= MUD_X + 0.15) {
      active.snMudHits++;
      ctx.burst(new THREE.Vector3(pl.pos.x, 0.5, pl.pos.z), '#7d5228', 22, 6.2);
      ctx.ring(new THREE.Vector3(pl.pos.x, 0.12, pl.pos.z), '#ff6844', 3.0, 0.42);
      ctx.edgeFlash();
      ctx.AU.sfx('boom');
      if (active.snMudHits >= MAX_MUD) {
        ctx.floatText('💦 掉進泥沼 3 次！', new THREE.Vector3(pl.pos.x, 1.8, pl.pos.z), 'hurt');
        finishSneezeFail(active, api, '被強風吹進泥沼 3 次啦！');
        return;
      }
      ctx.floatText(`💦 掉進泥沼！（${active.snMudHits}/${MAX_MUD}）`, new THREE.Vector3(pl.pos.x, 1.8, pl.pos.z), 'hurt');
      // 救回場中安全位置並給短暫保護
      pl.pos.set(-1.5, 0, 2.2);
      active.snPrevX = pl.pos.x;
      active.snPrevZ = pl.pos.z;
      active.snGraceT = 1.8;
    }
  }

  // 5) 更新蜜泡與金蜜
  for (let i = active.snBubbles.length - 1; i >= 0; i--) {
    const b = active.snBubbles[i];
    b.life -= dt;
    const s = 1 + 0.08 * Math.sin(active.elapsed * 5 + b.phase);
    if (b.mesh.userData.orb) b.mesh.userData.orb.scale.set(s, 1 / s, s);
    if (b.life <= 0) {
      ctx.scene.remove(b.mesh);
      api.disposeObj(b.mesh);
      active.snBubbles.splice(i, 1);
    }
  }

  const arrows = [];
  for (let i = active.snHoneys.length - 1; i >= 0; i--) {
    const h = active.snHoneys[i];
    if (h.mesh.userData.body) {
      h.mesh.userData.body.rotation.y += dt * 2.2;
      h.mesh.userData.body.position.y = 0.85 + Math.sin(active.elapsed * 3.8 + h.phase) * 0.14;
    }
    if (h.mesh.userData.drop) {
      h.mesh.userData.drop.position.y = 1.24 + Math.sin(active.elapsed * 3.8 + h.phase) * 0.14;
    }
    arrows.push({ x: h.x, z: h.z, color: '#ffd84d', label: '金蜜' });

    if (pl && Math.hypot(pl.pos.x - h.x, pl.pos.z - h.z) <= 1.52) {
      active.snScore++;
      ctx.burst(new THREE.Vector3(h.x, 0.9, h.z), '#ffe458', 14, 4.6);
      ctx.ring(new THREE.Vector3(h.x, 0.12, h.z), '#ffd848', 2.0, 0.32);
      ctx.floatText(`🍯 +1 金蜜（${active.snScore}/${cfg.target}）`, new THREE.Vector3(h.x, 1.4, h.z), 'heal');
      ctx.AU.sfx('loot1');
      ctx.scene.remove(h.mesh);
      api.disposeObj(h.mesh);
      active.snHoneys.splice(i, 1);
      if (active.snScore >= cfg.target) {
        finishSneezeWin(active, api);
        return;
      }
    }
  }

  // 依節奏定時補金蜜（最多維持 2 顆，吸氣時額外冒 1 顆，拉開 5 成力與 9 成力差距並保證體驗二連噴嚏）
  if (active.snHoneys.length < 2 && active.snScore + active.snHoneys.length < cfg.target) {
    active.snHoneyCd -= dt;
    if (active.snHoneyCd <= 0) {
      spawnHoney(active, api, Math.random() < 0.45);
      active.snHoneyCd = cfg.honeyCd;
    }
  }
  api.renderArrows(arrows.slice(0, 3));

  // 6) 計時與 HUD
  const rem = Math.max(0, DURATION - active.elapsed);
  ctx.setTimeLeft(rem);
  refreshHud(active, api);
  if (rem <= 0) {
    finishSneezeFail(active, api, '時間到！金蜜還沒收齊');
  }
}

export function cleanup(active, api) {
  const ctx = api && api.ctx;
  setSkillLock(active, ctx && ctx.getPlayer ? ctx.getPlayer() : null, false);
  if (api) {
    api.clearTopTip();
    api.clearCenterMsg();
    api.renderArrows([]);
  }
  if (ctx && active) {
    for (const h of active.snHoneys || []) { ctx.scene.remove(h.mesh); api.disposeObj(h.mesh); }
    for (const b of active.snBubbles || []) { ctx.scene.remove(b.mesh); api.disposeObj(b.mesh); }
    active.snHoneys = [];
    active.snBubbles = [];
    const pl = ctx.getPlayer && ctx.getPlayer();
    if (pl && pl.a && pl.a.root) {
      pl.a.root.position.y = 0;
    }
  }
}

export function buildDiagramSvg() {
  return `<svg viewBox="0 0 360 118" class="spi-svg" aria-hidden="true">
    <rect x="2" y="2" width="356" height="114" rx="14" fill="#1d2c36" stroke="rgba(134,242,196,.52)" stroke-width="2"/>
    <g transform="translate(52,60)">
      <rect x="-12" y="0" width="24" height="32" rx="6" fill="#8b5a34"/>
      <circle cx="0" cy="-14" r="24" fill="#46ba62" stroke="#9ef2ae" stroke-width="2"/>
      <circle cx="14" cy="8" r="7" fill="#ff4a4a"/>
      <text x="0" y="46" text-anchor="middle" font-size="10.5" font-weight="900" fill="#ffe898">大樹精靈</text>
    </g>
    <path d="M88,46 L142,46 M88,62 L146,62 M88,78 L138,78" stroke="#c8f6ff" stroke-width="3.2" stroke-dasharray="9 5" stroke-linecap="round"/>
    <g transform="translate(178,62)">
      <rect x="8" y="-18" width="54" height="36" rx="8" fill="rgba(76,255,172,.28)" stroke="#68ffba" stroke-width="2" stroke-dasharray="5 3"/>
      <polygon points="-14,14 -8,-14 10,-12 16,14" fill="#8490a4" stroke="#dce4f2" stroke-width="1.8"/>
      <text x="34" y="5" text-anchor="middle" font-size="11" font-weight="900" fill="#a8ffd8">安全區</text>
      <text x="20" y="34" text-anchor="middle" font-size="10.5" font-weight="900" fill="#9effd0">躲石頭後／格擋抗風</text>
    </g>
    <g transform="translate(314,60)">
      <rect x="-26" y="-34" width="52" height="68" rx="10" fill="#4f3218" stroke="#ff6e48" stroke-width="2"/>
      <text x="0" y="4" text-anchor="middle" font-size="14" font-weight="900" fill="#ffb898">泥沼</text>
      <text x="0" y="20" text-anchor="middle" font-size="10" font-weight="900" fill="#ff9478">3 次就輸</text>
    </g>
    <text x="180" y="18" text-anchor="middle" font-size="11.5" font-weight="800" fill="#fff0b4">🌪️ 吸氣撿 🍯金蜜・噴嚏躲石頭安全區・黏腳蜜泡用普攻打破！</text>
  </svg>`;
}

export function buildIntroGuide(active) {
  const cfg = cfgOf(active ? active.ch : 2);
  return {
    win: `90 秒內收集滿 <b>${cfg.target} 顆金蜜</b> 就過關（掉進泥沼越少、越快完成星級越高！）。`,
    lose: `被大樹精靈的強風吹進右側泥沼滿 <b>${MAX_MUD} 次</b>，或時間到還沒收齊金蜜就失敗。`,
    tip: '看到樹靈 <b>鼻子變紅後仰</b> 就要打噴嚏！快躲進石頭後的 <b>綠色安全區</b> 或按住 <b>「格擋」</b> 抗風；後期小心 <b>二連噴嚏</b>，黏腳蜜泡用 <b>普攻</b> 打破！',
  };
}
