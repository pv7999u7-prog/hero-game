// 漫畫風五官（程式畫，原創）：回傳 1024x1024 透明 canvas
export function drawMangaFace(opt = {}) {
  const o = { iris: '#3a7bd5', brow: '#5a3a28', line: '#2a1a14', mood: 'brave', ...opt };
  const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d');
  const mix = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };
  const EX = 178, EY = 520, EW = 205, EH = 220;   // 眼睛中心距、高度、寬、高
  const eye = (sd) => {
    c.save(); c.translate(512 + sd * EX, EY); c.scale(sd, 1);   // sd=1 右眼；鏡像畫，內眼角在 -x
    const w = EW / 2, h = EH / 2;
    // 眼形：上眼皮由內角往外拱起、外角略下垂；下眼皮平緩
    const shape = () => { c.beginPath(); c.moveTo(-w, -h * 0.05); c.bezierCurveTo(-w * 0.75, -h * 1.05, w * 0.55, -h * 1.15, w, -h * 0.45);
      c.bezierCurveTo(w * 0.95, h * 0.35, w * 0.6, h * 0.98, 0, h * 0.98); c.bezierCurveTo(-w * 0.6, h * 0.98, -w * 0.95, h * 0.5, -w, -h * 0.05); c.closePath(); };
    c.save(); shape(); c.clip();
    c.fillStyle = '#fbfcff'; c.fillRect(-w - 10, -h - 20, EW + 20, EH + 40);
    // 虹膜：上深下亮
    const ix = w * 0.04, iy = h * 0.05, irx = w * 0.68, iry = h * 1.02;
    let gr = c.createLinearGradient(0, iy - iry, 0, iy + iry);
    gr.addColorStop(0, mix(o.iris, '#000000', 0.75)); gr.addColorStop(0.45, mix(o.iris, '#000000', 0.2)); gr.addColorStop(0.8, o.iris); gr.addColorStop(1, mix(o.iris, '#ffffff', 0.45));
    c.fillStyle = gr; c.beginPath(); c.ellipse(ix, iy, irx, iry, 0, 0, 7); c.fill();
    c.lineWidth = 7; c.strokeStyle = mix(o.iris, '#000000', 0.7); c.stroke();
    // 瞳孔
    c.fillStyle = mix(o.iris, '#000000', 0.85); c.beginPath(); c.ellipse(ix, iy - h * 0.05, irx * 0.42, iry * 0.5, 0, 0, 7); c.fill();
    // 虹膜下半亮紋
    c.globalAlpha = 0.55; c.fillStyle = mix(o.iris, '#ffffff', 0.6); c.beginPath(); c.ellipse(ix, iy + iry * 0.58, irx * 0.62, iry * 0.26, 0, 0, Math.PI); c.fill(); c.globalAlpha = 1;
    // 上眼皮投影
    gr = c.createLinearGradient(0, -h, 0, -h * 0.25); gr.addColorStop(0, 'rgba(30,20,60,0.55)'); gr.addColorStop(1, 'rgba(30,20,60,0)');
    c.fillStyle = gr; c.fillRect(-w - 10, -h - 20, EW + 20, h * 0.95);
    // 反光
    c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(ix - irx * 0.35, iy - iry * 0.42, irx * 0.3, iry * 0.24, -0.4, 0, 7); c.fill();
    c.beginPath(); c.ellipse(ix + irx * 0.38, iy + iry * 0.36, irx * 0.13, iry * 0.09, 0, 0, 7); c.fill();
    c.restore();
    // 上睫毛線：粗、往外角加粗並上翹收尖
    c.fillStyle = o.line; c.beginPath();
    c.moveTo(-w * 1.02, -h * 0.02);
    c.bezierCurveTo(-w * 0.75, -h * 1.1, w * 0.55, -h * 1.22, w * 1.08, -h * 0.5);
    c.lineTo(w * 1.32, -h * 0.72); c.lineTo(w * 1.12, -h * 0.3);   // 外角小勾
    c.bezierCurveTo(w * 0.55, -h * 0.98, -w * 0.7, -h * 0.82, -w * 1.02, -h * 0.02); c.fill();
    // 雙眼皮細線
    c.strokeStyle = o.line; c.globalAlpha = 0.6; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-w * 0.45, -h * 1.22); c.quadraticCurveTo(w * 0.3, -h * 1.45, w * 0.85, -h * 0.95); c.stroke(); c.globalAlpha = 1;
    // 下睫毛：只在外側一小段
    c.lineWidth = 6; c.beginPath(); c.moveTo(w * 0.15, h * 0.98); c.quadraticCurveTo(w * 0.75, h * 0.85, w * 0.98, h * 0.2); c.stroke();
    // 眉毛：細、尾端收尖
    const bt = o.mood === 'brave' ? -0.16 : 0.04;
    c.save(); c.translate(w * 0.05, -h * 1.85); c.rotate(bt); c.fillStyle = o.brow; c.beginPath();
    c.moveTo(-w * 0.85, 10); c.quadraticCurveTo(0, -18, w * 0.95, 6); c.quadraticCurveTo(0, -4, -w * 0.85, 22); c.closePath(); c.fill(); c.restore();
    c.restore();
  };
  eye(-1); eye(1);
  // 腮紅：柔光＋三條斜線
  [-1, 1].forEach(sd => {
    const x = 512 + sd * 250, y = 700, g = c.createRadialGradient(x, y, 5, x, y, 90);
    g.addColorStop(0, 'rgba(255,120,150,0.45)'); g.addColorStop(1, 'rgba(255,120,150,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, y, 100, 60, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(230,90,120,0.55)'; c.lineWidth = 5; for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(x + i * 26 - 8, y + 14); c.lineTo(x + i * 26 + 8, y - 14); c.stroke(); }
  });
  // 鼻子：一小筆陰影
  c.strokeStyle = 'rgba(190,110,90,0.85)'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(520, 680); c.quadraticCurveTo(530, 700, 514, 708); c.stroke();
  // 嘴巴：小小的微笑，嘴角上揚
  c.strokeStyle = '#7a3428'; c.lineWidth = 8; c.beginPath(); c.moveTo(468, 778); c.quadraticCurveTo(512, 808, 560, 772); c.stroke();
  c.lineWidth = 5; c.beginPath(); c.moveTo(560, 772); c.lineTo(570, 764); c.stroke();
  return cv;
}
