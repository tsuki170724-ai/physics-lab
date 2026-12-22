'use strict';
/* ============================================================
   追加の単元（1）：薄膜による光の干渉・慣性力・相対速度と速度の合成
   ============================================================ */

/* ---------- W-11 薄膜による光の干渉 ---------- */
/* 2 つの反射光の明るさ：I ＝ 1 ＋ cos(2π·光路差／λ ＋ π·反転)（0〜2） */
const tfI = (opd, lam, flip) => 1 + Math.cos(TAU * opd / lam + (flip ? Math.PI : 0));
const TF_WL = []; for (let l = 400; l <= 700; l += 10) TF_WL.push([l, wavelengthRGB(l)]);
const TF_N = TF_WL.reduce((a, [, c]) => [a[0] + c[0], a[1] + c[1], a[2] + c[2]], [0, 0, 0]);
/* 白色光のとき、光路差に応じた色（反射光） */
function tfColor(opd, flip, white, lam) {
  if (!white) { const c = wavelengthRGB(lam), k = tfI(opd, lam, flip) / 2; return [c[0] * k, c[1] * k, c[2] * k]; }
  let r = 0, g = 0, b = 0;
  for (const [l, c] of TF_WL) { const k = tfI(opd, l, flip) / 2; r += c[0] * k; g += c[1] * k; b += c[2] * k; }
  return [255 * Math.min(1, 1.1 * r / TF_N[0]), 255 * Math.min(1, 1.1 * g / TF_N[1]), 255 * Math.min(1, 1.1 * b / TF_N[2])];
}
const tfRGB = c => `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;
const TF_MODES = [{ label: 'うすい膜（シャボン膜）', value: 'film' }, { label: 'くさび形の空気層', value: 'wedge' }, { label: 'ニュートンリング', value: 'newton' }];
defineSim({
  id: 'W-11', title: '薄膜による光の干渉',
  lead: 'うすい膜の上の面と下の面で反射した 2 つの光が重なって、強め合ったり弱め合ったりします。シャボン膜の色、くさび形の空気層の縞、ニュートンリングを調べましょう。屈折率の大きい物質との境界で反射すると、光の位相が π（半波長ぶん）ずれることに注意します。',
  tools: [], speeds: [1],
  params: [
    { key: 'mode', label: '調べるもの', type: 'seg', value: 'film', options: TF_MODES },
    { key: 'white', label: '白色光で照らす', type: 'check', value: true },
    { key: 'lam', label: '光の波長', sym: 'λ', unit: 'nm', min: 400, max: 700, step: 5, value: 550, show: p => !p.white },
    { key: 'n', label: '膜の屈折率', sym: 'n', min: 1.2, max: 2.0, step: 0.01, value: 1.33, show: p => p.mode === 'film' },
    { key: 'd', label: '膜の厚さ（印の所）', sym: 'd', unit: 'nm', min: 0, max: 1200, step: 5, value: 300, show: p => p.mode === 'film' },
    { key: 'D', label: 'はさんだ紙の厚さ', sym: 'D', unit: 'μm', min: 10, max: 80, step: 1, value: 30, show: p => p.mode === 'wedge' },
    { key: 'R', label: 'レンズの曲率半径', sym: 'R', unit: 'm', min: 0.5, max: 10, step: 0.1, value: 3, show: p => p.mode === 'newton' },
    { key: 'ng', label: 'すき間を満たす物質の屈折率（空気は 1.00）', sym: 'n', min: 1, max: 1.6, step: 0.01, value: 1, show: p => p.mode !== 'film' },
  ],
  columns: [
    { key: 'lam', label: '波長', sym: 'λ', unit: 'nm', get: (s, p) => (p.white ? NaN : p.lam), digits: 0 },
    { key: 'dx', label: 'くさびの縞の間隔', sym: 'Δx', unit: 'mm', get: (s, p) => tfDx(p), sig: 3 },
    { key: 'r1', label: 'ニュートンリング 1 番目の暗い輪の半径', sym: 'r_1', unit: 'mm', get: (s, p) => tfRm(p, 1), sig: 3 },
    { key: 'D', label: '紙の厚さ', sym: 'D', unit: 'μm', get: (s, p) => p.D, digits: 0 },
    { key: 'R', label: 'レンズの曲率半径', sym: 'R', unit: 'm', get: (s, p) => p.R, digits: 1 },
  ],
  graph: { mode: 'table', table: { x: 'lam', y: 'dx', fit: 'prop' } },
  series: [],
  init() { return { ph: 0, key: '' }; },
  update(s, p, dt) { s.ph += dt; },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h, wide = W >= 760, lam = p.white ? 550 : p.lam;
    const L = wide ? { x: 14, y: 14, w: W * 0.5 - 21, h: Hh - 28 } : { x: 10, y: 10, w: W - 20, h: Hh * 0.47 - 15 };
    const V = wide ? { x: W * 0.5 + 7, y: 14, w: W * 0.5 - 21, h: Hh - 28 } : { x: 10, y: Hh * 0.47 + 5, w: W - 20, h: Hh * 0.53 - 15 };
    nvPanel(g, L, '#4f7aa3'); nvPanel(g, V, '#4f7aa3', { fill: Theme.dark ? 'rgba(18,22,28,0.9)' : 'rgba(250,251,252,0.92)' });
    if (p.mode === 'film') tfDrawFilm(g, s, p, L, lam);
    else if (p.mode === 'wedge') tfDrawWedgeSide(g, s, p, L, lam);
    else tfDrawNewtonSide(g, s, p, L, lam);
    tfDrawView(g, s, p, V, lam);
    nvTitle(g, L, p.mode === 'film' ? '断面（厚さを拡大）' : '横から見た図（すき間を拡大）', '#3b6a96');
    nvTitle(g, V, p.mode === 'film' ? '正面から見た膜' : '上から見たようす', '#3b6a96');
  },
  readouts(s, p) {
    const lam = p.white ? 550 : p.lam;
    if (p.mode === 'film') return [{ label: '光路差 2nd', v: 2 * p.n * p.d, unit: 'nm', sig: 4 }, { label: '光路差 ÷ 波長', v: 2 * p.n * p.d / lam, sig: 3 }, { label: '膜の中での波長 λ／n', v: lam / p.n, unit: 'nm', sig: 3 }];
    if (p.mode === 'wedge') return [{ label: '縞の間隔 λL／2nD', sym: 'Δx', v: tfDx(p), unit: 'mm', sig: 3 }, { label: 'すき間の角度', v: Math.atan(p.D * 1e-6 / 0.1) / DEG * 60, unit: '分', sig: 3 }];
    return [1, 2, 3, 4].map(m => ({ label: `${m} 番目の暗い輪の半径`, sym: `r_${m}`, v: tfRm(p, m), unit: 'mm', sig: 3 }));
  },
  readNote: '白色光のときの数値は、波長 550 nm（緑）として求めています。',
});
const tfDx = p => (p.white ? 550 : p.lam) * 1e-9 * 0.1 / (2 * p.ng * p.D * 1e-6) * 1e3;
const tfRm = (p, m) => Math.sqrt(m * (p.white ? 550 : p.lam) * 1e-9 * p.R / p.ng) * 1e3;
/* 光線（波のうねりつき）。x0,y0 から x1,y1 へ */
function tfRay(g, x0, y0, x1, y1, col, ph, o = {}) {
  const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, k = TAU / (o.wl || 22), a = o.amp ?? 4;
  g.save(); g.strokeStyle = col; g.lineWidth = o.w || 2; g.globalAlpha = o.alpha ?? 1; g.beginPath();
  for (let t = 0; t <= L; t += 2) { const w = Math.sin(k * t - ph * 6 + (o.shift || 0)) * a; const x = x0 + ux * t - uy * w, y = y0 + uy * t + ux * w; t ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke(); g.restore();
  D.arrow(g, x1 - ux * 14, y1 - uy * 14, x1, y1, col, o.w || 2, 7);
}
/* 画面の中の小さな札・パネル（追加の単元で共通） */
function nvChip(g, x, y, txt, col, o = {}) {
  const size = o.size || 12; g.save(); g.font = `${o.weight || 800} ${size}px ${FONT}`; const w = g.measureText(txt).width + 18, h = size + 10;
  const x0 = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
  rrPath(g, x0, y - h / 2, w, h, h / 2); g.fillStyle = o.fill || (Theme.dark ? 'rgba(20,24,28,0.88)' : 'rgba(255,255,255,0.94)'); g.fill(); g.strokeStyle = rgba(col, 0.6); g.lineWidth = 1.2; g.stroke(); g.restore();
  D.text(g, txt, x0 + w / 2, y + size * 0.36, { size, weight: o.weight || 800, align: 'center', color: o.color || col, noClamp: true });
  return w;
}
function nvPanel(g, P, col, o = {}) {
  g.save(); g.shadowColor = 'rgba(0,0,0,0.14)'; g.shadowBlur = 12; g.shadowOffsetY = 3; rrPath(g, P.x, P.y, P.w, P.h, 14); g.fillStyle = o.fill || (Theme.dark ? 'rgba(24,29,35,0.85)' : 'rgba(255,255,255,0.8)'); g.fill(); g.restore();
  g.save(); rrPath(g, P.x, P.y, P.w, P.h, 14); g.strokeStyle = rgba(col, 0.7); g.lineWidth = 1.6; g.stroke(); g.restore();
}
/* 人のイラスト（教科書のさし絵ふう）。pose：'stand'（正面）・'run'（右向きに走る）。yb は足もと */
function nvHuman(g, x, yb, h, o = {}) {
  if (!(h > 6)) return;
  const shirt = o.shirt || '#3d7bd9', pants = o.pants || '#3b4656', skin = '#f1c9a5', hair = o.hair || '#3a2a20', shoe = '#2b2b2e', edge = 'rgba(40,30,20,0.35)';
  g.save(); g.fillStyle = 'rgba(0,0,0,0.16)'; g.beginPath(); g.ellipse(x, yb, h * 0.17, h * 0.025, 0, 0, TAU); g.fill(); g.restore();
  const limb = (pts, w, col) => { g.save(); g.strokeStyle = edge; g.lineWidth = w + 1.6; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke(); g.strokeStyle = col; g.lineWidth = w; g.stroke(); g.restore(); };
  const head = (hx, hy, r, face) => {
    g.save(); g.fillStyle = skin; g.strokeStyle = edge; g.lineWidth = 1; g.beginPath(); g.arc(hx, hy, r, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = hair; g.beginPath();
    if (face === 'front') { g.arc(hx, hy, r * 1.04, Math.PI * 1.05, Math.PI * 1.95); g.quadraticCurveTo(hx + r * 0.5, hy - r * 0.35, hx, hy - r * 0.45); g.quadraticCurveTo(hx - r * 0.6, hy - r * 0.3, hx - r * 1.02, hy - r * 0.1); }
    else { g.arc(hx, hy, r * 1.05, Math.PI * 0.75, Math.PI * 1.85); g.quadraticCurveTo(hx + r * 0.2, hy - r * 0.4, hx - r * 0.3, hy - r * 0.15); g.lineTo(hx - r * 0.55, hy + r * 0.45); }
    g.closePath(); g.fill(); g.restore();
    if (face === 'front') { D.circle(g, hx - r * 0.33, hy + r * 0.12, Math.max(1, r * 0.09), '#2b2b2e'); D.circle(g, hx + r * 0.33, hy + r * 0.12, Math.max(1, r * 0.09), '#2b2b2e'); }
    else D.circle(g, hx + r * 0.55, hy + r * 0.05, Math.max(1, r * 0.09), '#2b2b2e');
  };
  if ((o.pose || 'stand') === 'stand') {
    const hipY = yb - h * 0.47, shY = yb - h * 0.8, lw = h * 0.085;
    for (const s of [-1, 1]) { limb([[x + s * h * 0.05, hipY], [x + s * h * 0.055, yb - h * 0.04]], lw, pants); g.save(); g.fillStyle = shoe; rrPath(g, x + s * h * 0.055 - h * 0.05 + s * h * 0.01, yb - h * 0.045, h * 0.1, h * 0.045, h * 0.02); g.fill(); g.restore(); }
    g.save(); g.fillStyle = shirt; g.strokeStyle = edge; g.lineWidth = 1; g.beginPath(); g.moveTo(x - h * 0.13, shY + h * 0.02); g.quadraticCurveTo(x - h * 0.13, shY - h * 0.01, x - h * 0.09, shY - h * 0.015); g.lineTo(x + h * 0.09, shY - h * 0.015); g.quadraticCurveTo(x + h * 0.13, shY - h * 0.01, x + h * 0.13, shY + h * 0.02);
    g.lineTo(x + h * 0.11, hipY + h * 0.02); g.lineTo(x - h * 0.11, hipY + h * 0.02); g.closePath(); g.fill(); g.stroke(); g.restore();
    D.rect(g, x - h * 0.11, hipY - h * 0.005, h * 0.22, h * 0.025, mixHex(pants, '#000000', 0.3));
    for (const s of [-1, 1]) { limb([[x + s * h * 0.12, shY + h * 0.02], [x + s * h * 0.145, shY + h * 0.15]], h * 0.06, shirt); limb([[x + s * h * 0.145, shY + h * 0.15], [x + s * h * 0.15, hipY - h * 0.02]], h * 0.048, skin); }
    limb([[x, shY - h * 0.02], [x, shY - h * 0.06]], h * 0.05, skin);
    head(x, yb - h + h * 0.085, h * 0.085, 'front');
    return;
  }
  /* 走る（右向き） */
  const ph = o.phase || 0, amp = o.amp ?? 1, Lt = h * 0.25, Ls = h * 0.25;
  const leg = (q) => { const a = 0.65 * amp * Math.sin(q), kx = Math.sin(a) * Lt, ky = Math.cos(a) * Lt, b = a - amp * (0.25 + 1.0 * (0.5 + 0.5 * Math.sin(q - 1.4))); return [[0, 0], [kx, ky], [kx + Math.sin(b) * Ls, ky + Math.cos(b) * Ls], b]; };
  const L1 = leg(ph), L2 = leg(ph + Math.PI), lift = Math.max(L1[2][1], L2[2][1]);
  const Hx = x, Hy = yb - lift - h * 0.03, Sx = Hx + h * 0.07 * amp + h * 0.01, Sy = Hy - h * 0.29;
  const arm = (q) => { const a = -0.75 * amp * Math.sin(q), ex = Math.sin(a) * h * 0.15, ey = Math.cos(a) * h * 0.15, b = a + 0.4 + 1.1 * amp; return [[Sx, Sy + h * 0.02], [Sx + ex, Sy + h * 0.02 + ey], [Sx + ex + Math.sin(b) * h * 0.12, Sy + h * 0.02 + ey + Math.cos(b) * h * 0.12]]; };
  const drawLeg = (Lg, dark) => { const col = dark ? mixHex(pants, '#000000', 0.25) : pants; limb([[Hx, Hy], [Hx + Lg[1][0], Hy + Lg[1][1]], [Hx + Lg[2][0], Hy + Lg[2][1]]], h * 0.085, col);
    const fx = Hx + Lg[2][0], fy = Hy + Lg[2][1]; g.save(); g.translate(fx, fy); g.rotate(Math.min(0.5, Math.max(-0.6, -Lg[3] * 0.5))); g.fillStyle = shoe; rrPath(g, -h * 0.03, -h * 0.025, h * 0.1, h * 0.045, h * 0.02); g.fill(); g.restore(); };
  const drawArm = (A, dark) => { limb([A[0], A[1]], h * 0.058, dark ? mixHex(shirt, '#000000', 0.25) : shirt); limb([A[1], A[2]], h * 0.046, dark ? mixHex(skin, '#000000', 0.15) : skin); };
  drawArm(arm(ph), true); drawLeg(L2, true);
  { const dx = Sx - Hx, dy = Sy - Hy, dl = Math.hypot(dx, dy), nx = -dy / dl, ny = dx / dl;
    g.save(); g.fillStyle = shirt; g.strokeStyle = edge; g.lineWidth = 1; g.lineJoin = 'round'; g.beginPath();
    g.moveTo(Hx + nx * h * 0.06, Hy + ny * h * 0.06 + h * 0.015); g.lineTo(Sx + nx * h * 0.065, Sy + ny * h * 0.065);
    g.quadraticCurveTo(Sx, Sy - h * 0.035, Sx - nx * h * 0.065, Sy - ny * h * 0.065); g.lineTo(Hx - nx * h * 0.055, Hy - ny * h * 0.055 + h * 0.015); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  D.rect(g, Hx - h * 0.075, Hy - h * 0.005, h * 0.15, h * 0.025, mixHex(pants, '#000000', 0.3));
  drawLeg(L1, false);
  limb([[Sx, Sy - h * 0.02], [Sx + h * 0.02, Sy - h * 0.07]], h * 0.05, skin);
  head(Sx + h * 0.035, Sy - h * 0.13, h * 0.085, 'side');
  drawArm(arm(ph + Math.PI), false);
}
function nvTitle(g, P, title, col) { nvChip(g, P.x + 12, P.y + 20, title, col, { size: 12 }); }
function nvClip(g, P) { g.save(); rrPath(g, P.x, P.y, P.w, P.h, 14); g.clip(); }
/* 光源（小さな電球形のランプ） */
function tfLamp(g, x, y, col) {
  kGlow(g, x, y, 26, col, 0.55);
  g.save(); g.fillStyle = '#3a4148'; rrPath(g, x - 11, y - 30, 22, 16, 4); g.fill(); g.restore();
  D.circle(g, x, y - 4, 11, mixHex(col.startsWith('#') ? col : '#f2b33d', '#ffffff', 0.45), '#3a4148', 1.4);
}
/* シャボン膜：断面（膜をとても厚くかいている） */
function tfDrawFilm(g, s, p, P, lam) {
  const ink = C('ink'), x0 = P.x + 16, x1 = P.x + P.w - 16, cy = P.y + P.h * 0.58, th = clamp(28 + p.d / 1200 * 80, 28, 108), y0 = cy - th / 2;
  const col = p.white ? '#f2b33d' : tfRGB(wavelengthRGB(lam));
  nvClip(g, P);
  g.save(); const gr = g.createLinearGradient(0, y0, 0, y0 + th); gr.addColorStop(0, 'rgba(170,215,245,0.75)'); gr.addColorStop(0.5, 'rgba(200,232,250,0.55)'); gr.addColorStop(1, 'rgba(130,185,230,0.7)'); g.fillStyle = gr; g.fillRect(P.x, y0, P.w, th); g.restore();
  /* 膜のしま模様（シャボンの表面のうねり） */
  g.save(); g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1; for (let k = 1; k < 4; k++) { g.beginPath(); for (let x = P.x; x <= P.x + P.w; x += 6) { const y = y0 + th * k / 4 + Math.sin(x / 30 + k) * 2; x === P.x ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); } g.restore();
  D.line(g, P.x, y0, P.x + P.w, y0, 'rgba(60,110,165,0.9)', 1.8); D.line(g, P.x, y0 + th, P.x + P.w, y0 + th, 'rgba(60,110,165,0.9)', 1.8);
  g.restore();
  D.text(g, '空気', x0, y0 - 10, { size: 11, color: C('ink-2') }); D.text(g, `膜 n ＝ ${fmtFix(p.n, 2)}`, x0, cy + 4, { size: 11, weight: 700, color: '#2c5a85' }); D.text(g, '空気', x0, y0 + th + 20, { size: 11, color: C('ink-2') });
  /* 入射光と 2 つの反射光 */
  const ax = P.x + P.w * 0.36, ang = 26 * DEG, tl = Math.min(170, y0 - P.y - 60), sx = ax - Math.tan(ang) * tl, sy = y0 - tl;
  const rIn = Math.asin(Math.sin(ang) / p.n), bx0 = ax + th * Math.tan(rIn), bx = bx0 + th * Math.tan(rIn);
  tfLamp(g, sx - 6, sy - 10, col);
  tfRay(g, sx, sy, ax, y0, col, s.ph, { w: 2.4 });
  tfRay(g, ax, y0, ax + Math.tan(ang) * tl, y0 - tl, col, s.ph, { shift: Math.PI, w: 2.4 });
  g.save(); g.globalAlpha = 0.9; D.line(g, ax, y0, bx0, y0 + th, col, 2, [5, 3]); D.line(g, bx0, y0 + th, bx, y0, col, 2, [5, 3]); g.restore();
  tfRay(g, bx, y0, bx + Math.tan(ang) * tl, y0 - tl, col, s.ph, { alpha: 0.8, w: 2.4 });
  D.circle(g, ax, y0, 5.5, null, C('q-force'), 2.2); D.circle(g, bx0, y0 + th, 5.5, null, '#2f9e44', 2.2);
  nvChip(g, ax - 14, y0 - 22, '① π ずれる', C('q-force'), { size: 11, align: 'right' });
  nvChip(g, bx0 + 12, y0 + th + 20, '② ずれない', '#2f9e44', { size: 11 });
  /* 厚さの寸法線 */
  const dxp = x1 - 6; D.arrow(g, dxp, cy, dxp, y0 + 2, ink, 1.2, 5); D.arrow(g, dxp, cy, dxp, y0 + th - 2, ink, 1.2, 5);
  D.text(g, `d ＝ ${fmt(p.d, 3)} nm`, dxp - 8, cy + 4, { size: 11.5, weight: 800, align: 'right', color: ink });
}
/* くさび形の空気層：横から見た図 */
function tfDrawWedgeSide(g, s, p, P, lam) {
  const x0 = P.x + 18, x1 = P.x + P.w - 26, gt = 16, gap = clamp(P.h * 0.13, 30, 56), y0 = P.y + P.h * 0.66;
  const glass = (pts) => { g.save(); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); const gr = g.createLinearGradient(0, Math.min(...pts.map(q => q[1])), 0, Math.max(...pts.map(q => q[1]))); gr.addColorStop(0, 'rgba(215,240,250,0.9)'); gr.addColorStop(1, 'rgba(150,200,230,0.75)'); g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(60,110,165,0.9)'; g.lineWidth = 1.4; g.stroke(); g.restore(); };
  if (p.ng > 1.001) { g.save(); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 - 10, y0 - gap * (x1 - 10 - x0) / (x1 - x0)); g.lineTo(x1 - 10, y0); g.closePath(); g.fillStyle = 'rgba(110,165,230,0.4)'; g.fill(); g.restore(); }
  glass([[x0 - 6, y0], [x1 + 6, y0], [x1 + 6, y0 + gt], [x0 - 6, y0 + gt]]);
  glass([[x0, y0 - 1], [x1, y0 - gap], [x1, y0 - gap - gt], [x0, y0 - gt - 1]]);
  kBox(g, x1 - 12, y0 - gap, 12, gap, '#efe2c2', { r: 1, shadow: false });
  D.text(g, `紙 ${p.D} μm`, x1 - 6, y0 + gt + 20, { size: 11.5, weight: 700, align: 'right', color: C('ink-2') });
  const col = p.white ? '#f2b33d' : tfRGB(wavelengthRGB(lam)), yTop = P.y + 70;
  tfLamp(g, x0 + (x1 - x0) * 0.52, yTop - 20, col);
  for (const f of [0.3, 0.72]) {
    const x = x0 + (x1 - x0) * f, yt = y0 - gap * f;
    tfRay(g, x - 7, yTop, x - 7, yt - gt - 2, col, s.ph, { amp: 3, w: 2.2 });
    tfRay(g, x, yt - 2, x + 10, yTop + 6, col, s.ph, { amp: 3, alpha: 0.9, w: 2 });
    D.line(g, x - 7, yt, x - 7, y0, col, 1.8, [4, 3]);
    tfRay(g, x + 7, y0, x + 20, yTop + 6, col, s.ph, { amp: 3, alpha: 0.75, shift: Math.PI, w: 2 });
    D.circle(g, x - 7, y0, 4.5, null, C('q-force'), 2);
  }
  nvChip(g, x0 + (x1 - x0) * 0.3 + 4, y0 + gt + 22, 'ここで π ずれる', C('q-force'), { size: 11 });
}
/* ニュートンリング：横から見た図 */
function tfDrawNewtonSide(g, s, p, P, lam) {
  const cx = P.x + P.w / 2, y0 = P.y + P.h * 0.64, rw = Math.min(P.w * 0.38, 210), sag = clamp(70 / Math.sqrt(p.R), 16, 70);
  g.save(); let gr = g.createLinearGradient(0, y0, 0, y0 + 20); gr.addColorStop(0, 'rgba(215,240,250,0.9)'); gr.addColorStop(1, 'rgba(150,200,230,0.75)'); g.fillStyle = gr; g.strokeStyle = 'rgba(60,110,165,0.9)'; g.lineWidth = 1.4;
  rrPath(g, cx - rw - 34, y0, 2 * rw + 68, 20, 2); g.fill(); g.stroke();
  if (p.ng > 1.001) { g.fillStyle = 'rgba(110,165,230,0.4)'; g.beginPath(); g.moveTo(cx - rw, y0); g.lineTo(cx - rw, y0 - sag); g.quadraticCurveTo(cx, y0 + sag, cx + rw, y0 - sag); g.lineTo(cx + rw, y0); g.closePath(); g.fill(); }
  gr = g.createLinearGradient(0, y0 - sag - 34, 0, y0); gr.addColorStop(0, 'rgba(215,240,250,0.95)'); gr.addColorStop(1, 'rgba(150,200,230,0.8)'); g.fillStyle = gr;
  g.beginPath(); g.moveTo(cx - rw, y0 - sag - 34); g.lineTo(cx + rw, y0 - sag - 34); g.lineTo(cx + rw, y0 - sag); g.quadraticCurveTo(cx, y0 + sag, cx - rw, y0 - sag); g.closePath(); g.fill(); g.stroke(); g.restore();
  D.text(g, '平凸レンズ', cx - rw + 8, y0 - sag - 44, { size: 11.5, weight: 700, color: C('ink-2') });
  D.text(g, '平面ガラス', cx + rw + 30, y0 + 38, { size: 11.5, weight: 700, align: 'right', color: C('ink-2') });
  const col = p.white ? '#f2b33d' : tfRGB(wavelengthRGB(lam)), yTop = P.y + 70;
  tfLamp(g, cx, yTop - 20, col);
  for (const f of [-0.6, 0.45, 0.8]) {
    const x = cx + rw * f, yl = y0 - sag * f * f;
    tfRay(g, x, yTop, x, yl, col, s.ph, { amp: 3, w: 2.2 });
    D.line(g, x, yl, x, y0, col, 1.8, [4, 3]);
    tfRay(g, x + 7, y0, x + 18, yTop + 6, col, s.ph, { amp: 3, alpha: 0.75, shift: Math.PI, w: 2 });
    D.circle(g, x, y0, 4.5, null, C('q-force'), 2);
  }
  D.circle(g, cx, y0, 3.5, C('ink'));
}
/* 見えるようす（色の縞・輪） */
function tfDrawView(g, s, p, V, lam) {
  const narrow = V.w < 500, x = V.x + 18, y = V.y + 44, w = V.w - 36, h = V.h - 70;
  let bw = w, bh = h;
  if (p.mode === 'film') { bw = Math.min(w, h * 0.9); bh = Math.min(h, bw * 1.15); }
  if (p.mode === 'newton') { bw = bh = Math.min(w, h); }
  if (!(bw > 8 && bh > 8)) return;   /* 図の大きさが決まる前は描かない */
  const bx = x + (w - bw) / 2, by = y + (h - bh) / 2;
  const key = `${p.mode}|${p.white}|${p.lam}|${p.n}|${p.D}|${p.R}|${p.ng}|${Math.round(bw)}|${Math.round(bh)}`;
  if (s.key !== key || !s.img) {
    const cw = Math.max(40, Math.round(bw / 2)), ch = Math.max(40, Math.round(bh / 2));
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; const cg = cv.getContext('2d'), id = cg.createImageData(cw, ch);
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
      let c;
      if (p.mode === 'film') { const d = 1200 * Math.pow(j / (ch - 1), 1.15); c = tfColor(2 * p.n * d, true, p.white, lam); }
      else if (p.mode === 'wedge') { const X = i / (cw - 1), d = p.D * 1e3 * X / 10; c = tfColor(2 * p.ng * d, true, p.white, lam); }
      else { const rr = Math.hypot((i - cw / 2) / (cw / 2), (j - ch / 2) / (ch / 2)) * 4e-3, d = (rr * rr) / (2 * p.R) * 1e9; c = tfColor(2 * p.ng * d, true, p.white, lam); }
      const k = (j * cw + i) * 4; id.data[k] = c[0]; id.data[k + 1] = c[1]; id.data[k + 2] = c[2]; id.data[k + 3] = 255;
    }
    cg.putImageData(id, 0, 0); s.img = cv; s.key = key;
  }
  g.imageSmoothingEnabled = true;
  if (p.mode === 'film') {
    /* 針金の輪に張ったシャボン膜（上ほどうすい） */
    const cx = bx + bw / 2, cy = by + bh / 2, rx = bw / 2, ry = bh / 2;
    g.save(); g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); g.clip(); g.drawImage(s.img, bx, by, bw, bh);
    const sh = g.createRadialGradient(cx - rx * 0.4, cy - ry * 0.5, 4, cx - rx * 0.4, cy - ry * 0.5, rx * 0.7); sh.addColorStop(0, 'rgba(255,255,255,0.35)'); sh.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sh; g.fillRect(bx, by, bw, bh);
    const yl = by + bh * Math.pow(p.d / 1200, 1 / 1.15); D.line(g, bx, yl, bx + bw, yl, 'rgba(255,255,255,0.95)', 2, [6, 4]);
    g.restore();
    g.save(); g.lineWidth = 5; const mg = g.createLinearGradient(bx, by, bx + bw, by + bh); mg.addColorStop(0, '#d5dbe0'); mg.addColorStop(0.5, '#7d868e'); mg.addColorStop(1, '#b4bdc5'); g.strokeStyle = mg; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, TAU); g.stroke(); g.restore();
    const yy = by + bh * Math.pow(p.d / 1200, 1 / 1.15);
    nvChip(g, bx + bw - 6, yy, `d ＝ ${p.d} nm`, '#2c5a85', { size: 11, align: 'right' });
    return;
  }
  if (p.mode === 'newton') {
    const R = bw / 2, cx = bx + R, cy = by + R;
    g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.clip(); g.drawImage(s.img, bx, by, bw, bh); g.restore();
    g.save(); g.lineWidth = 8; const mg = g.createLinearGradient(bx, by, bx + bw, by + bh); mg.addColorStop(0, '#e1e6ea'); mg.addColorStop(0.5, '#6f7880'); mg.addColorStop(1, '#c0c8cf'); g.strokeStyle = mg; g.beginPath(); g.arc(cx, cy, R + 4, 0, TAU); g.stroke(); g.restore();
    D.text(g, '直径 8 mm', cx, by + bh + 22, { size: 10.5, align: 'center', color: C('ink-2') });
    return;
  }
  g.save(); rrPath(g, bx, by, bw, bh, 6); g.clip(); g.drawImage(s.img, bx, by, bw, bh);
  const sh = g.createLinearGradient(bx, by, bx, by + bh); sh.addColorStop(0, 'rgba(255,255,255,0.22)'); sh.addColorStop(0.3, 'rgba(255,255,255,0)'); g.fillStyle = sh; g.fillRect(bx, by, bw, bh); g.restore();
  g.save(); rrPath(g, bx, by, bw, bh, 6); g.strokeStyle = 'rgba(60,110,165,0.9)'; g.lineWidth = 2; g.stroke(); g.restore();
  D.text(g, '接している側', bx, by + bh + 18, { size: 10.5, color: C('ink-2') }); D.text(g, narrow ? '← 1 cm →' : '← 1 cm の範囲 →', bx + bw / 2, by + bh + 18, { size: 10.5, align: 'center', color: C('ink-2') });
}

/* ---------- M-15 慣性力 ---------- */
const IF_SCENES = [{ label: 'エレベーター', value: 'elev' }, { label: '加速する電車', value: 'train' }, { label: '回る円板', value: 'disk' }];
defineSim({
  id: 'M-15', title: '慣性力',
  lead: '加速している乗り物の中の物体を、地面（静止した人）から見た場合と、乗り物の中の人から見た場合で比べます。乗り物の中から見ると、加速度と逆向きに「慣性力」がはたらいているように見え、物体は力がつりあって止まっているように見えます。',
  tools: [], speeds: [0.5, 1],
  params: [
    { key: 'scene', label: '乗り物', type: 'seg', value: 'elev', reset: true, options: IF_SCENES },
    { key: 'a', label: '加速度の大きさ', sym: 'a', unit: 'm/s²', min: 0.5, max: 6, step: 0.1, value: 4, reset: true, show: p => p.scene !== 'disk' },
    { key: 'dir', label: '動きはじめる向き', type: 'seg', value: 'up', reset: true, options: [{ label: '上へ', value: 'up' }, { label: '下へ', value: 'down' }], show: p => p.scene === 'elev' },
    { key: 'm', label: '質量', sym: 'm', unit: 'kg', min: 20, max: 80, step: 1, value: 50, show: p => p.scene === 'elev' },
    { key: 'w', label: '円板の角速度', sym: 'ω', unit: 'rad/s', min: 0.5, max: 6, step: 0.1, value: 2.5, reset: true, show: p => p.scene === 'disk' },
    { key: 'r', label: '物体の位置（中心から）', sym: 'r', unit: 'm', min: 0.1, max: 0.5, step: 0.01, value: 0.3, reset: true, show: p => p.scene === 'disk' },
    { key: 'mu', label: '静止摩擦係数', sym: 'μ', min: 0.1, max: 1, step: 0.05, value: 0.4, reset: true, show: p => p.scene === 'disk' },
  ],
  series: [
    { key: 'ay', label: '乗り物の加速度', sym: 'a', unit: 'm/s²', get: s => s.acc },
    { key: 'N', label: '体重計の読み（エレベーター）', unit: 'kg', get: (s, p) => (p.scene === 'elev' ? p.m * (9.8 + s.acc) / 9.8 : NaN) },
    { key: 'th', label: 'つり革の傾き（電車）', unit: '°', get: (s, p) => (p.scene === 'train' ? s.th / DEG : NaN) },
  ],
  graph: { x: 't', y: 'ay' },
  init(p) { return { pos: 0, v: 0, acc: 0, th: 0, om: 0, ang: 0, bx: p.r, by: 0, bvx: 0, bvy: p.w * p.r, slip: false, off: false, phase: '' }; },
  update(s, p, dt) {
    const g = 9.8;
    if (p.scene === 'disk') {
      s.ang += p.w * dt;
      if (!s.slip) {
        const R = Math.hypot(s.bx, s.by), a0 = Math.atan2(s.by, s.bx) + p.w * dt; s.bx = R * Math.cos(a0); s.by = R * Math.sin(a0);
        s.bvx = -p.w * s.by; s.bvy = p.w * s.bx;
        if (p.w * p.w * R > p.mu * g) s.slip = true;
      } else if (!s.off) {
        /* すべり出したら動摩擦（係数 0.8μ）を受けながら、円板に対して外へすべる */
        const ux = -p.w * s.by, uy = p.w * s.bx, rx = s.bvx - ux, ry = s.bvy - uy, rv = Math.hypot(rx, ry) || 1, f = 0.8 * p.mu * g;
        s.bvx -= f * rx / rv * dt; s.bvy -= f * ry / rv * dt; s.bx += s.bvx * dt; s.by += s.bvy * dt;
        if (Math.hypot(s.bx, s.by) > 0.62) s.off = true;
      } else { s.bx += s.bvx * dt; s.by += s.bvy * dt; if (Math.hypot(s.bx, s.by) > 1.5) return 'pause'; }
      return;
    }
    if (p.scene === 'elev') {
      /* 上（下）へ：加速 → 一定 → 減速 → 停止、もどる向きにも同じ動き。くり返す */
      const T = s.t % 11.2, sg = p.dir === 'down' ? -1 : 1, h = T < 5.6 ? sg : -sg, u = T % 5.6;
      s.acc = u < 1.6 ? h * p.a : u < 2.4 ? 0 : u < 4 ? -h * p.a : 0;
      s.phase = (h > 0 ? '上へ ' : '下へ ') + (u < 1.6 ? '加速中' : u < 2.4 ? '一定の速さ' : u < 4 ? '減速中' : '止まっている');
      if (u >= 4) { s.phase = '止まっている'; s.v = 0; } else s.v += s.acc * dt;
      s.pos += s.v * dt; return;
    }
    /* 加速 → 一定の速さ → 減速 → 停止、をくり返す */
    const T = s.t % 12, sg = p.scene === 'elev' && p.dir === 'down' ? -1 : 1;
    s.acc = T < 3 ? sg * p.a : T < 6 ? 0 : T < 9 ? -sg * p.a : 0;
    s.phase = T < 3 ? '加速中' : T < 6 ? '一定の速さ' : T < 9 ? '減速中' : '止まっている';
    s.v += s.acc * dt; if (T >= 9) s.v = 0; s.pos += s.v * dt;
    if (p.scene === 'train') {
      /* つり革（ふり子）：電車の中では、重力と慣性力 −ma の合力の向きに傾く */
      const L = 0.5; s.om += (-(g * Math.sin(s.th) + s.acc * Math.cos(s.th)) / L - 1.6 * s.om) * dt; s.th += s.om * dt;
    }
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h, wide = W >= 700;
    const pw = wide ? (W - 36) / 2 : W - 20, ph = wide ? Hh - 58 : (Hh - 62) / 2;
    const P1 = { x: 12, y: 12, w: pw, h: ph }, P2 = wide ? { x: 24 + pw, y: 12, w: pw, h: ph } : { x: 10, y: 22 + ph, w: pw, h: ph };
    if (!wide) P1.x = 10;
    nvPanel(g, P1, '#2f6fd0'); nvPanel(g, P2, '#d05a2f');
    if (p.scene === 'elev') ifElev(g, s, p, P1, P2);
    else if (p.scene === 'train') ifTrain(g, s, p, P1, P2);
    else ifDisk(g, s, p, P1, P2);
    nvTitle(g, P1, '地面から見ると', '#2f6fd0'); nvTitle(g, P2, '乗っている人から見ると', '#d05a2f');
    const cy = Hh - (wide ? 23 : 20);
    if (p.scene !== 'disk') nvChip(g, W / 2, cy, `${s.phase}　a ＝ ${s.acc >= 0 ? '' : '−'}${fmtFix(Math.abs(s.acc), 1)} m/s²`, s.acc ? '#7c3aed' : '#5b6670', { align: 'center', size: 12 });
    else nvChip(g, W / 2, cy, s.off ? '円板から飛び出した' : s.slip ? 'すべり出した' : '円板といっしょに回っている', s.slip ? '#d05a2f' : '#2e9e4f', { align: 'center', size: 12 });
  },
  readouts(s, p) {
    const g = 9.8;
    if (p.scene === 'elev') return [{ label: '加速度（上向きが正）', sym: 'a', v: s.acc, unit: 'm/s²', digits: 1 }, { label: '床からの垂直抗力 m(g＋a)', sym: 'N', v: p.m * (g + s.acc), unit: 'N', sig: 3 }, { label: '体重計の読み', v: p.m * (g + s.acc) / g, unit: 'kg', sig: 3 }, { label: '慣性力の大きさ ma', v: p.m * Math.abs(s.acc), unit: 'N', sig: 3 }];
    if (p.scene === 'train') return [{ label: '加速度（右向きが正）', sym: 'a', v: s.acc, unit: 'm/s²', digits: 1 }, { label: 'つり革の傾き', sym: 'θ', v: s.th / DEG, unit: '°', digits: 1 }, { label: 'つりあう傾き tanθ ＝ a／g', v: Math.atan(Math.abs(s.acc) / g) / DEG, unit: '°', digits: 1 }];
    const R = Math.hypot(s.bx, s.by);
    return [{ label: '必要な向心力（1 kg あたり）mω²r', v: p.w * p.w * p.r, unit: 'N', sig: 3 }, { label: '最大摩擦力（1 kg あたり）μmg', v: p.mu * g, unit: 'N', sig: 3 }, { label: 'すべらない最大の角速度 √(μg／r)', v: Math.sqrt(p.mu * g / p.r), unit: 'rad/s', sig: 3 }, { label: '中心からの距離', v: R, unit: 'm', sig: 3 }, { label: '状態', text: s.off ? '円板から飛び出した' : s.slip ? 'すべっている' : '円板といっしょに回っている' }];
  },
  readNote: '慣性力は、加速している観測者から見たときだけ考える「見かけの力」です。地面から見ると、物体は実際の力の合力 ma で加速しています。',
});
/* 力の矢印（実線：実際の力、点線：慣性力） */
function ifForce(g, x, y, dx, dy, col, label, o = {}) {
  if (Math.hypot(dx, dy) < 2) return;
  if (o.dash) { D.arrow(g, x, y, x + dx, y + dy, 'rgba(255,255,255,0.9)', 7, 13); D.arrow(g, x, y, x + dx, y + dy, col, 3.4, 11); }
  else D.arrow(g, x, y, x + dx, y + dy, col, 3, 10);
  if (label) D.text(g, label, x + dx + (o.lx ?? 6), y + dy + (o.ly ?? 4), { size: 12, weight: 800, color: col, align: o.align || 'left', bg: rgba(C('sheet'), 0.85) });
}
const IF_G = '#e5484d', IF_N = '#2e9e4f', IF_IN = '#d0731f', IF_NET = '#7c3aed';
/* エレベーター：地面から（建物は止まっていて、かごが上下する）と、かごの中から */
function ifElevCab(g, cx, top, cw, ch, N, g0) {
  kBox(g, cx - cw / 2, top, cw, ch, '#c9d1d8', { r: 6 });
  g.save(); rrPath(g, cx - cw / 2 + 6, top + 6, cw - 12, ch - 16, 4); const ig = g.createLinearGradient(0, top, 0, top + ch); ig.addColorStop(0, Theme.dark ? '#3b444d' : '#f4f6f8'); ig.addColorStop(1, Theme.dark ? '#2c333a' : '#dde3e8'); g.fillStyle = ig; g.fill(); g.restore();
  D.rect(g, cx - cw * 0.3, top + 8, cw * 0.6, 3, '#fff6cf'); D.rect(g, cx - cw / 2 + 6, top + ch - 12, cw - 12, 6, '#6b737b');
}
function ifElev(g, s, p, P1, P2) {
  const g0 = 9.8, N = p.m * (g0 + s.acc);
  /* ── 地面から ── */
  {
    const P = P1, fl = 3, span = p.a * 3.84, view = Math.max(9, span + 5.5), sc = (P.h - 30) / view, cw = Math.min(P.w * 0.3, 2.0 * sc), ch = 2.6 * sc, cx = P.x + P.w * 0.5;
    const yOf = h => P.y + P.h - 14 - (h + 2.5) * sc;    // 高さ h [m] の画面の y（かごの床）
    const sl = cx - cw / 2 - 16, sr = cx + cw / 2 + 16;
    nvClip(g, P);
    g.save(); const wl = g.createLinearGradient(P.x, 0, P.x + P.w, 0); wl.addColorStop(0, Theme.dark ? '#2a3036' : '#e6e2da'); wl.addColorStop(0.5, Theme.dark ? '#353c43' : '#d9d3c7'); wl.addColorStop(1, Theme.dark ? '#2a3036' : '#e6e2da'); g.fillStyle = wl; g.fillRect(P.x, P.y, P.w, P.h); g.restore();
    g.fillStyle = Theme.dark ? '#1c2126' : '#b9b3a6'; g.fillRect(sl, P.y, sr - sl, P.h);
    kMetal(g, sl + 4, P.y, 4, P.h, '#8b939b', { vert: true, r: 0 }); kMetal(g, sr - 8, P.y, 4, P.h, '#8b939b', { vert: true, r: 0 });
    for (let n = -1; n <= Math.ceil(view / fl); n++) {
      const y = yOf(n * fl); if (y < P.y - 10 || y > P.y + P.h + 10) continue;
      D.rect(g, P.x, y, sl - P.x, 7, Theme.dark ? '#4a5259' : '#a39c8e'); D.rect(g, sr, y, P.x + P.w - sr, 7, Theme.dark ? '#4a5259' : '#a39c8e');
      if (y > P.y + 44 && n >= 0) D.text(g, `${n + 1}F`, sl - 8, y - 8, { size: 12, weight: 800, align: 'right', color: C('ink-3') });
      /* 各階の扉 */
      g.save(); g.fillStyle = Theme.dark ? 'rgba(120,130,140,0.25)' : 'rgba(150,145,135,0.45)'; g.fillRect(sl - 6 - cw * 0.5, y - ch * 0.85, cw * 0.45, ch * 0.85); g.restore();
    }
    const base = p.dir === 'down' ? span : 0, top = yOf(base + s.pos) - ch;
    D.line(g, cx - 6, P.y, cx - 6, top, '#3a4148', 1.6); D.line(g, cx + 6, P.y, cx + 6, top, '#3a4148', 1.6);
    ifElevCab(g, cx, top, cw, ch, N, g0);
    const feet = top + ch - 12, hp = ch * 0.62;
    nvHuman(g, cx, feet, hp, { shirt: '#3d7bd9' });
    g.restore();
    const k = Math.min(ch * 0.55, P.h * 0.16) / (p.m * g0), fy = feet - hp * 0.5;
    ifForce(g, cx - 8, fy, 0, p.m * g0 * k, IF_G, 'mg', { align: 'right', lx: -6, ly: 10 });
    ifForce(g, cx + 8, fy, 0, -N * k, IF_N, 'N', { ly: -2 });
    if (Math.abs(s.acc) > 0.05) ifForce(g, sr + 16, fy, 0, -p.m * s.acc * k, IF_NET, '合力 ma', { ly: s.acc > 0 ? -4 : 14 });
    if (Math.abs(s.v) > 0.05) { const L = Math.min(60, Math.abs(s.v) * 14), vx = sl - 22, vy = top + ch * 0.4; D.arrow(g, vx, vy + (s.v > 0 ? L / 2 : -L / 2), vx, vy + (s.v > 0 ? -L / 2 : L / 2), C('q-vel'), 3, 10); D.text(g, 'v', vx - 10, vy + 4, { size: 13, weight: 800, align: 'right', color: C('q-vel') }); }
  }
  /* ── かごの中から（外は見えない。自分といっしょに動くかごの中） ── */
  {
    const P = P2, cx = P.x + P.w / 2, fy0 = P.y + P.h - 40, bw = P.w * 0.52, bTop = P.y + P.h * 0.16, bBot = fy0 - P.h * 0.12;
    nvClip(g, P);
    /* 奥のかべ・横のかべ・天井・床（透視図） */
    g.fillStyle = Theme.dark ? '#3a434c' : '#e4e9ed'; g.fillRect(P.x, P.y, P.w, P.h);
    const side = (x0, x1, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x0, P.y); g.lineTo(x1, bTop); g.lineTo(x1, bBot); g.lineTo(x0, P.y + P.h); g.closePath(); g.fill(); };
    side(P.x, cx - bw / 2, Theme.dark ? '#323a42' : '#d5dce2'); side(P.x + P.w, cx + bw / 2, Theme.dark ? '#323a42' : '#d5dce2');
    g.fillStyle = Theme.dark ? '#2c333a' : '#f3f5f7'; g.beginPath(); g.moveTo(P.x, P.y); g.lineTo(P.x + P.w, P.y); g.lineTo(cx + bw / 2, bTop); g.lineTo(cx - bw / 2, bTop); g.closePath(); g.fill();
    g.fillStyle = Theme.dark ? '#4a525b' : '#8b939b'; g.beginPath(); g.moveTo(P.x, P.y + P.h); g.lineTo(P.x + P.w, P.y + P.h); g.lineTo(cx + bw / 2, bBot); g.lineTo(cx - bw / 2, bBot); g.closePath(); g.fill();
    D.rect(g, cx - bw * 0.3, P.y + (bTop - P.y) * 0.45, bw * 0.6, 5, '#fff6cf');
    /* 奥のかべの扉と、横のかべの操作盤 */
    D.line(g, cx, bTop, cx, bBot, 'rgba(0,0,0,0.18)', 1.5); g.save(); g.strokeStyle = 'rgba(0,0,0,0.18)'; g.strokeRect(cx - bw * 0.36, bTop + 10, bw * 0.72, bBot - bTop - 10); g.restore();
    { const px = P.x + P.w - (P.w - bw) * 0.32, py = P.y + P.h * 0.42; g.save(); g.fillStyle = '#5b646d'; g.beginPath(); g.moveTo(px - 10, py - 30); g.lineTo(px + 12, py - 40); g.lineTo(px + 12, py + 40); g.lineTo(px - 10, py + 30); g.closePath(); g.fill(); g.restore(); for (let k = 0; k < 4; k++) D.circle(g, px + 1, py - 22 + k * 15, 3.5, '#e8ecef'); }
    /* 体重計と人（大きく） */
    const hp = Math.min(P.h * 0.5, P.w * 0.9), feet = fy0 - 10;
    kBox(g, cx - hp * 0.16, feet - 8, hp * 0.32, 10, '#e9ecef', { r: 3, shadow: false });
    nvHuman(g, cx, feet - 8, hp, { shirt: '#3d7bd9' });
    kDigital(g, cx + hp * 0.22, feet - 44, 64, 30, `${fmtFix(N / g0, 1)}`, {});
    D.text(g, 'kg', cx + hp * 0.22 + 70, feet - 24, { size: 11, weight: 700, color: C('ink-2') });
    g.restore();
    const k = Math.min(hp * 0.5, P.h * 0.28) / (p.m * g0), fy = feet - 8 - hp * 0.5;
    ifForce(g, cx - 10, fy, 0, p.m * g0 * k, IF_G, '重力 mg', { align: 'right', lx: -6, ly: 10 });
    ifForce(g, cx + 10, fy, 0, -N * k, IF_N, '垂直抗力 N', { ly: -2 });
    if (Math.abs(s.acc) > 0.05) ifForce(g, cx - hp * 0.3, fy, 0, p.m * s.acc * k, IF_IN, '慣性力', { dash: true, align: 'right', lx: -6, ly: s.acc > 0 ? 14 : -4 });
  }
}
/* 電車（中が見えるように窓を大きくした断面） */
function ifCar(g, x, by, cw, ch) {
  const l = x - cw / 2;
  kBox(g, l, by - ch, cw, ch, '#2f8f6f', { r: 14 });
  g.save(); rrPath(g, l + 12, by - ch + 12, cw - 24, ch - 34, 8); g.fillStyle = Theme.dark ? 'rgba(30,40,46,0.92)' : 'rgba(246,249,247,0.95)'; g.fill(); g.strokeStyle = '#1f6a52'; g.lineWidth = 1.5; g.stroke(); g.restore();
  D.rect(g, l + 12, by - 30, cw - 24, 4, '#1f6a52');
  D.rect(g, l, by - ch + 30, cw, 3, 'rgba(255,255,255,0.35)');
  for (const wx of [l + cw * 0.16, l + cw * 0.3, l + cw * 0.7, l + cw * 0.84]) {
    g.save(); g.fillStyle = '#2b3137'; g.beginPath(); g.arc(wx, by + 6, 11, 0, TAU); g.fill(); g.fillStyle = '#9aa3ab'; g.beginPath(); g.arc(wx, by + 6, 5, 0, TAU); g.fill(); g.restore();
  }
}
/* 加速する電車：つり革の傾き */
function ifTrain(g, s, p, P1, P2) {
  const g0 = 9.8;
  for (const [P, ground] of [[P1, true], [P2, false]]) {
    const cw = Math.min(P.w * 0.6, 380), ch = Math.min(P.h * 0.46, cw * 0.62), by = P.y + P.h * 0.72, L = ch * 0.58;
    nvClip(g, P);
    /* 遠くの山と電柱。地面から見ると電車が動き、中から見ると景色が動く */
    g.save(); g.fillStyle = Theme.dark ? 'rgba(90,110,100,0.35)' : 'rgba(160,190,165,0.45)'; g.beginPath(); g.moveTo(P.x, by - ch * 0.7);
    const so = ground ? 0 : -(s.pos * 12) % 400;
    for (let x = P.x - 400; x <= P.x + P.w + 400; x += 20) { const X = x + so; g.lineTo(X, by - ch * 0.7 - 30 - 22 * Math.sin(x / 70) - 12 * Math.sin(x / 31)); }
    g.lineTo(P.x + P.w + 400, by + 20); g.lineTo(P.x - 400, by + 20); g.closePath(); g.fill(); g.restore();
    const off = ground ? 0 : (s.pos * 50) % 180;
    for (let x = P.x - 180 - off + 60; x < P.x + P.w + 180; x += 180) { kMetal(g, x, by - ch - 40, 6, ch + 58, '#8d7b61', { vert: true, r: 1 }); D.line(g, x - 14, by - ch - 30, x + 20, by - ch - 30, '#8d7b61', 3); }
    kFloor(g, P.x, by + 18, P.x + P.w);
    for (let x = P.x - 40 - off % 40; x < P.x + P.w; x += 40) D.rect(g, x, by + 18, 22, 4, '#7a6a55');
    const x = ground ? P.x - cw / 2 + ((s.pos * 40 + cw + 20) % (P.w + cw) + P.w + cw) % (P.w + cw) : P.x + P.w / 2;
    ifCar(g, x, by, cw, ch);
    /* つり革（ふり子） */
    const ox = x, oy = by - ch + 22, bx = ox + Math.sin(s.th) * L, byy = oy + Math.cos(s.th) * L;
    D.line(g, ox - cw * 0.3, oy, ox + cw * 0.3, oy, '#59636c', 4);
    D.line(g, ox, oy, bx, byy, '#3a4148', 2.4);
    D.circle(g, bx, byy, 11, null, '#3a4148', 3.5);
    const k = Math.min(120, ch * 0.5) / g0, T = Math.hypot(g0, s.acc);
    ifForce(g, bx, byy, 0, g0 * k, IF_G, 'mg', { ly: 12 });
    ifForce(g, bx, byy, -Math.sin(s.th) * T * k, -Math.cos(s.th) * T * k, IF_N, 'T', { align: 'right', lx: -6 });
    if (Math.abs(s.acc) > 0.05) {
      if (!ground) ifForce(g, bx, byy, -s.acc * k, 0, IF_IN, '慣性力', { dash: true, ly: 18, align: s.acc > 0 ? 'right' : 'left', lx: s.acc > 0 ? -4 : 4 });
      else ifForce(g, bx, byy + 30, s.acc * k, 0, IF_NET, '合力 ma', { ly: 16 });
    }
    if (ground && Math.abs(s.v) > 0.05) { const vy = by - ch - 18, L2 = Math.min(90, Math.abs(s.v) * 12); D.arrow(g, x - L2 / 2 * Math.sign(s.v), vy, x + L2 / 2 * Math.sign(s.v), vy, C('q-vel'), 3, 10); D.text(g, 'v', x, vy - 8, { size: 13, weight: 800, align: 'center', color: C('q-vel') }); }
    g.restore();
  }
}
/* 回る円板の上の物体 */
/* 上から見た人（face：向いている方向の角度、画面の座標で） */
function nvTopPerson(g, x, y, face, sc = 1, shirt = '#d05a2f') {
  g.save(); g.translate(x, y); g.rotate(face); g.scale(sc, sc);
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(2, 3, 9, 16, 0, 0, TAU); g.fill();
  g.fillStyle = shirt; g.strokeStyle = 'rgba(40,30,20,0.4)'; g.lineWidth = 1; g.beginPath(); g.ellipse(0, 0, 8, 15, 0, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#f1c9a5'; g.beginPath(); g.arc(5, -12, 3.2, 0, TAU); g.arc(5, 12, 3.2, 0, TAU); g.fill();
  g.fillStyle = '#3a2a20'; g.beginPath(); g.arc(0, 0, 7.5, 0, TAU); g.fill();
  g.fillStyle = '#f1c9a5'; g.beginPath(); g.arc(3.5, 0, 3.2, -1.2, 1.2); g.fill();
  g.restore();
}
/* 円板のまわりの地面（タイルと木・ベンチ）。rot：画面上で回す角（回る人から見るとき） */
function ifGround(g, cx, cy, Rp, rot, span) {
  g.save(); g.translate(cx, cy); g.rotate(rot);
  g.fillStyle = Theme.dark ? '#2c3238' : '#e9e4d8'; g.fillRect(-span, -span, 2 * span, 2 * span);
  const t = Rp * 0.42; g.strokeStyle = Theme.dark ? 'rgba(255,255,255,0.08)' : 'rgba(120,105,80,0.25)'; g.lineWidth = 1;
  for (let v = -Math.ceil(span / t) * t; v <= span; v += t) { g.beginPath(); g.moveTo(v, -span); g.lineTo(v, span); g.moveTo(-span, v); g.lineTo(span, v); g.stroke(); }
  const tree = (a, r) => { const x = Math.cos(a) * r, y = Math.sin(a) * r; g.fillStyle = 'rgba(0,0,0,0.15)'; g.beginPath(); g.arc(x + 4, y + 5, Rp * 0.17, 0, TAU); g.fill();
    for (const [dx, dy, rr, c] of [[0, 0, 0.17, '#4f8a3c'], [-0.06, -0.05, 0.1, '#67a64f'], [0.05, 0.04, 0.09, '#5c9a46']]) { g.fillStyle = c; g.beginPath(); g.arc(x + dx * Rp, y + dy * Rp, rr * Rp, 0, TAU); g.fill(); } };
  tree(-0.75, Rp * 1.42); tree(2.45, Rp * 1.4);
  { const a = 0.9, r = Rp * 1.35; g.save(); g.translate(Math.cos(a) * r, Math.sin(a) * r); g.rotate(a + Math.PI / 2); g.fillStyle = '#9a7b55'; rrPath(g, -Rp * 0.22, -Rp * 0.05, Rp * 0.44, Rp * 0.1, 3); g.fill(); g.fillStyle = '#7d6244'; for (let k = 0; k < 3; k++) g.fillRect(-Rp * 0.2 + k * Rp * 0.16, -Rp * 0.05, 2, Rp * 0.1); g.restore(); }
  { const a = 4.1, r = Rp * 1.38, x = Math.cos(a) * r, y = Math.sin(a) * r; g.fillStyle = '#c4b89f'; g.beginPath(); g.arc(x, y, Rp * 0.12, 0, TAU); g.fill(); for (let k = 0; k < 6; k++) { g.fillStyle = ['#e5484d', '#f2b33d', '#d05a9f'][k % 3]; g.beginPath(); g.arc(x + Math.cos(k) * Rp * 0.06, y + Math.sin(k) * Rp * 0.06, Rp * 0.03, 0, TAU); g.fill(); } }
  g.restore();
}
function ifDisk(g, s, p, P1, P2) {
  const R0 = 0.5, g0 = 9.8;
  const disk = (P, rot, ground) => {
    const cx = P.x + P.w / 2, cy = P.y + P.h / 2 + 10, Rp = Math.min(P.w, P.h - 40) * 0.34, sc = Rp / R0;
    ifGround(g, cx, cy, Rp, ground ? 0 : s.ang, P.w + P.h);
    g.save(); g.fillStyle = 'rgba(0,0,0,0.14)'; g.beginPath(); g.ellipse(cx + 4, cy + 8, Rp, Rp, 0, 0, TAU); g.fill(); g.restore();
    const gr = g.createRadialGradient(cx - Rp * 0.3, cy - Rp * 0.3, 4, cx, cy, Rp); gr.addColorStop(0, '#efe8da'); gr.addColorStop(1, '#c4b89f');
    g.save(); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, Rp, 0, TAU); g.fill(); g.strokeStyle = '#8d7b61'; g.lineWidth = 3; g.stroke(); g.restore();
    for (const rr of [0.33, 0.66]) { g.save(); g.strokeStyle = 'rgba(120,100,70,0.2)'; g.beginPath(); g.arc(cx, cy, Rp * rr, 0, TAU); g.stroke(); g.restore(); }
    for (let k = 0; k < 8; k++) { const a = rot + k * TAU / 8; D.line(g, cx, cy, cx + Math.cos(a) * Rp, cy - Math.sin(a) * Rp, 'rgba(120,100,70,0.3)', 1); }
    kMetal(g, cx - 7, cy - 7, 14, 14, '#8b939b', { r: 7 });
    /* 円板に乗っている人（地面から見ると円板といっしょに回り、自分から見ると止まっている） */
    { const a = ground ? s.ang + Math.PI : Math.PI, px = cx + Math.cos(a) * Rp * 0.8, py = cy - Math.sin(a) * Rp * 0.8; nvTopPerson(g, px, py, Math.atan2(cy - py, cx - px), Rp / 150, '#d05a2f'); }
    /* 地面に立っている人 */
    if (ground) nvTopPerson(g, cx + Math.cos(-2.6) * Rp * 1.3, cy + Math.sin(-2.6) * Rp * 1.3, -2.6 + Math.PI, Rp / 150, '#2f6fd0');
    else { const a = -2.6 + s.ang; nvTopPerson(g, cx + Math.cos(a) * Rp * 1.3, cy + Math.sin(a) * Rp * 1.3, a + Math.PI, Rp / 150, '#2f6fd0'); }
    if (ground) {   // 回る向き
      g.save(); g.strokeStyle = rgba(C('q-vel'), 0.8); g.lineWidth = 2.5; g.beginPath(); g.arc(cx, cy, Rp + 14, -2.3, -0.9); g.stroke(); g.restore();
      const a = -2.3; D.arrow(g, cx + Math.cos(a + 0.12) * (Rp + 14), cy + Math.sin(a + 0.12) * (Rp + 14), cx + Math.cos(a) * (Rp + 14), cy + Math.sin(a) * (Rp + 14), rgba(C('q-vel'), 0.8), 2.5, 9);
      D.text(g, 'ω', cx + Math.cos(-1.6) * (Rp + 30), cy + Math.sin(-1.6) * (Rp + 30) + 4, { size: 14, weight: 800, align: 'center', color: C('q-vel') });
    }
    return { cx, cy, sc };
  };
  const blk = (x, y) => { kBox(g, x - 11, y - 11, 22, 22, '#3d7bd9', { r: 4 }); };
  nvClip(g, P1); const A = disk(P1, s.ang, true); g.restore();
  nvClip(g, P2); const B = disk(P2, 0, false); g.restore();
  const R = Math.hypot(s.bx, s.by) || 1e-6, k = Math.min(P1.w, P1.h) / 14;
  /* 地面から（反時計回りに回る） */
  const ax = A.cx + s.bx * A.sc, ay = A.cy - s.by * A.sc;
  if (Math.hypot(ax - (P1.x + P1.w / 2), ay - (P1.y + P1.h / 2)) < Math.max(P1.w, P1.h)) {
    nvClip(g, P1); blk(ax, ay); g.restore();
    if (!s.off) { const fc = s.slip ? 0.8 * p.mu * g0 : p.w * p.w * R; ifForce(g, ax, ay, -s.bx / R * fc * k, s.by / R * fc * k, IF_N, s.slip ? '動摩擦力' : '静止摩擦力'); }
    const v = Math.hypot(s.bvx, s.bvy); if (v > 0.01) { const L = Math.min(70, v * 40); D.arrow(g, ax, ay, ax + s.bvx / v * L, ay - s.bvy / v * L, C('q-vel'), 2.4, 8); }
  }
  /* 回る人から：座標を −ωt 回して見る */
  const c = Math.cos(-s.ang), sn = Math.sin(-s.ang), rx = s.bx * c - s.by * sn, ry = s.bx * sn + s.by * c, bxp = B.cx + rx * B.sc, byp = B.cy - ry * B.sc;
  nvClip(g, P2); blk(bxp, byp); g.restore();
  if (!s.off && Math.hypot(rx, ry) < 0.9) {
    const fc = s.slip ? 0.8 * p.mu * g0 : p.w * p.w * R, ux = rx / R, uy = ry / R;
    ifForce(g, bxp, byp, -ux * fc * k, uy * fc * k, IF_N, '摩擦力', { align: 'right', lx: -6, ly: -8 });
    ifForce(g, bxp, byp, ux * p.w * p.w * R * k, -uy * p.w * p.w * R * k, IF_IN, '遠心力', { dash: true, ly: -8 });
  }
}

/* ---------- M-16 相対速度と速度の合成 ---------- */
const RV_SCENES = [{ label: '川をわたる船', value: 'river' }, { label: '雨の中を走る人', value: 'rain' }, { label: '2 台の自動車', value: 'cars' }];
defineSim({
  id: 'M-16', title: '相対速度と速度の合成',
  lead: '流れる川をわたる船の速度は、水に対する船の速度と、川の流れの速度を合成したものです。また、動いている人から見た相手の速度（相対速度）は、相手の速度から自分の速度を引いたものになります。',
  tools: ['watch'], speeds: [0.5, 1, 2],
  params: [
    { key: 'scene', label: '場面', type: 'seg', value: 'river', options: RV_SCENES },
    { key: 'u', label: '静水での船の速さ', sym: 'u', unit: 'm/s', min: 0.5, max: 4, step: 0.1, value: 2, reset: true, show: p => p.scene === 'river' },
    { key: 'V', label: '川の流れの速さ', sym: 'V', unit: 'm/s', min: 0, max: 3, step: 0.1, value: 1, reset: true, show: p => p.scene === 'river' },
    { key: 'ang', label: '船首の向き（対岸の方向から、上流へ ＋）', sym: 'θ', unit: '°', min: -80, max: 80, step: 1, value: 0, reset: true, show: p => p.scene === 'river' },
    { key: 'vr', label: '雨の落ちる速さ', unit: 'm/s', min: 2, max: 9, step: 0.5, value: 5, show: p => p.scene === 'rain' },
    { key: 'vp', label: '人の走る速さ', unit: 'm/s', min: 0, max: 8, step: 0.5, value: 3, show: p => p.scene === 'rain' },
    { key: 'vA', label: '自動車 A の速度（右向きが正）', sym: 'v_A', unit: 'km/h', min: -100, max: 100, step: 5, value: 60, reset: true, show: p => p.scene === 'cars' },
    { key: 'vB', label: '自動車 B の速度（右向きが正）', sym: 'v_B', unit: 'km/h', min: -100, max: 100, step: 5, value: 40, reset: true, show: p => p.scene === 'cars' },
  ],
  /* 真正面に着く向きは、角度を丸めずにそのまま入れる（1° きざみに丸めると、少し上流・下流へずれる） */
  actions: [{ label: '対岸の真正面に着く向きにする', show: p => p.scene === 'river', run: (s, p, r) => { if (p.scene !== 'river') return; const a = p.V < p.u ? Math.asin(p.V / p.u) / DEG : 80; r.setParamValue('ang', a); r.reset(); r.setPlaying(true); } }],
  /* 場面を切りかえたら、はじめからにして、グラフの縦軸もその場面の量にする */
  onParam(key, s, p, r) {
    if (key !== 'scene') return;
    const gy = p.scene === 'cars' ? 'dAB' : 'y';
    if (r.graphCfg) r.graphCfg.y = gy; if (r.graph && r.graph.mode === 'live') r.graph.yKey = gy;
    r.reset();
  },
  series: [
    { key: 'x', label: '船の下流への移動距離', sym: 'x', unit: 'm', get: (s, p) => (p.scene === 'river' ? s.bx : NaN) },
    { key: 'y', label: '船の対岸への移動距離', sym: 'y', unit: 'm', get: (s, p) => (p.scene === 'river' ? s.by : NaN) },
    { key: 'dAB', label: 'A から見た B の位置', unit: 'm', get: (s, p) => (p.scene === 'cars' ? s.xB - s.xA : NaN) },
  ],
  graph: { x: 't', y: 'y' },
  init(p) {
    const drops = []; for (let k = 0; k < 130; k++) drops.push({ x: Math.random(), y: Math.random() });
    const flow = []; for (let k = 0; k < 60; k++) flow.push({ x: Math.random(), y: Math.random() });
    return { bx: 0, by: 0, tr: [[0, 0]], done: false, drops, flow, px: 0, xA: 0, xB: 30 };
  },
  update(s, p, dt) {
    if (p.scene === 'river') {
      const a = p.ang * DEG, vx = p.V - p.u * Math.sin(a), vy = p.u * Math.cos(a), Wd = 40;
      if (!s.done) { s.bx += vx * dt; s.by += vy * dt; if (s.t % 0.2 < dt) s.tr.push([s.bx, s.by]); if (s.by >= Wd) { s.by = Wd; s.done = true; s.tr.push([s.bx, s.by]); return 'pause'; } }
    } else if (p.scene === 'rain') {
      s.px += p.vp * dt;
      for (const d of s.drops) { d.y += p.vr * dt / 8; if (d.y > 1) { d.y -= 1; d.x = Math.random(); } }
    } else { s.xA += p.vA / 3.6 * dt; s.xB += p.vB / 3.6 * dt; }
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    if (p.scene === 'river') rvRiver(g, s, p, st);
    else if (p.scene === 'rain') rvRain(g, s, p, st);
    else rvCars(g, s, p, st);
  },
  readouts(s, p) {
    if (p.scene === 'river') {
      const a = p.ang * DEG, vx = p.V - p.u * Math.sin(a), vy = p.u * Math.cos(a);
      return [{ label: '岸から見た船の速さ', v: Math.hypot(vx, vy), unit: 'm/s', sig: 3 }, { label: '対岸に着くまでの時間 W／(u cosθ)', v: vy > 0 ? 40 / vy : NaN, unit: 's', sig: 3 }, { label: '下流へ流される距離（負のときは上流へ）', v: vy > 0 ? (Math.abs(vx) < 1e-9 * Math.max(p.u, p.V) ? 0 : vx * 40 / vy) : NaN, unit: 'm', sig: 3 }];
    }
    if (p.scene === 'rain') return [{ label: '人から見た雨の速さ', v: Math.hypot(p.vr, p.vp), unit: 'm/s', sig: 3 }, { label: '人から見た雨の傾き（鉛直から）', v: Math.atan(p.vp / p.vr) / DEG, unit: '°', digits: 1 }];
    return [{ label: 'A から見た B の速度 v_B − v_A', v: p.vB - p.vA, unit: 'km/h', digits: 0 }, { label: 'B から見た A の速度 v_A − v_B', v: p.vA - p.vB, unit: 'km/h', digits: 0 }];
  },
  readNote: p => (p.scene === 'river' ? '川の幅は 40 m。速度の矢印は、合成の向きと大きさがわかるように同じ縮尺でかいています。' : '速度の矢印は、向きと大きさがわかるように同じ縮尺でかいています。'),
});
/* 速度の矢印（ラベルつき） */
function rvVec(g, x, y, dx, dy, col, label, o = {}) {
  if (Math.hypot(dx, dy) < 2) return;
  D.arrow(g, x, y, x + dx, y + dy, col, o.w || 3, 10);
  if (label) D.text(g, label, x + dx * (o.f ?? 0.55) + (o.lx ?? 8), y + dy * (o.f ?? 0.55) + (o.ly ?? 4), { size: 12, weight: 800, color: col, align: o.align || 'left', bg: o.bg || rgba(C('sheet'), 0.88) });
}
/* 上から見た手こぎボート（船首が rot の向き。rot＝0 で画面の上向き） */
function rvBoat(g, x, y, rot, sc = 1, row = 0) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc);
  g.fillStyle = 'rgba(0,30,60,0.22)'; g.beginPath(); g.moveTo(3, -26); g.quadraticCurveTo(17, -6, 15, 22); g.quadraticCurveTo(3, 28, -9, 22); g.quadraticCurveTo(-11, -6, 3, -26); g.fill();
  /* オール */
  const oa = Math.sin(row) * 0.5;
  for (const sd of [-1, 1]) { g.save(); g.translate(sd * 10, 2); g.rotate(sd * (0.25 + oa)); g.strokeStyle = '#8a6136'; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(sd * 26, 4); g.stroke(); g.fillStyle = '#a77b4a'; g.beginPath(); g.ellipse(sd * 28, 4.5, 5, 2.6, 0.1 * sd, 0, TAU); g.fill(); g.restore(); }
  /* 船体 */
  g.beginPath(); g.moveTo(0, -28); g.quadraticCurveTo(14, -10, 12, 18); g.quadraticCurveTo(0, 24, -12, 18); g.quadraticCurveTo(-14, -10, 0, -28); g.closePath();
  let gr = g.createLinearGradient(-13, 0, 13, 0); gr.addColorStop(0, '#9a5524'); gr.addColorStop(0.5, '#d99257'); gr.addColorStop(1, '#8a4b1e'); g.fillStyle = gr; g.fill(); g.strokeStyle = '#5e3210'; g.lineWidth = 1.3; g.stroke();
  g.beginPath(); g.moveTo(0, -23); g.quadraticCurveTo(10, -8, 8.5, 15); g.quadraticCurveTo(0, 19, -8.5, 15); g.quadraticCurveTo(-10, -8, 0, -23); g.closePath(); g.fillStyle = '#f0d6ae'; g.fill();
  for (let k = -1; k <= 1; k++) D.line(g, k * 4, -18, k * 4, 15, 'rgba(150,100,50,0.35)', 1);
  g.fillStyle = '#9a6a38'; g.fillRect(-9, -9, 18, 4); g.fillRect(-9, 9, 18, 4);
  g.restore();
  nvTopPerson(g, x - Math.sin(rot) * 2 * sc, y + Math.cos(rot) * 2 * sc, rot + Math.PI / 2, 0.72 * sc, '#e07a2f');
}
function rvRiver(g, s, p, st) {
  const W = st.w, Hh = st.h, wide = W >= 760, Wd = 40, tr = performance.now() / 1000;
  const P = wide ? { x: 12, y: 12, w: W * 0.68 - 18, h: Hh - 24 } : { x: 10, y: 10, w: W - 20, h: Hh * 0.64 - 15 };
  const Q = wide ? { x: P.x + P.w + 12, y: 12, w: W - P.w - 36, h: Hh - 24 } : { x: 10, y: P.y + P.h + 10, w: W - 20, h: Hh - P.h - 30 };
  const bank = Math.min(54, P.h * 0.13), ry0 = P.y + bank, ry1 = P.y + P.h - bank, sc = (ry1 - ry0) / Wd, X0 = P.x + P.w * 0.24, Lm = P.w / sc;
  const X = x => X0 + x * sc, Y = y => ry1 - y * sc;
  nvPanel(g, P, '#3f7f4a'); nvClip(g, P);
  /* 水（流れていく波紋） */
  g.save(); const wg = g.createLinearGradient(0, ry0, 0, ry1); wg.addColorStop(0, '#5f9fcf'); wg.addColorStop(0.15, '#74afdb'); wg.addColorStop(0.85, '#6aa8d6'); wg.addColorStop(1, '#5592c4'); g.fillStyle = wg; g.fillRect(P.x, ry0 - 8, P.w, ry1 - ry0 + 16); g.restore();
  for (const f of s.flow) {
    const x = P.x + ((f.x * Lm + s.t * p.V) % Lm) * sc, y = ry0 + 10 + f.y * (ry1 - ry0 - 20), l = 8 + 14 * ((f.y * 7) % 1);
    g.save(); g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 1.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - l, y + 2); g.quadraticCurveTo(x - l / 2, y - 2, x, y + 1); g.stroke(); g.restore();
  }
  /* 岸：波打つ砂のふちと草、石、木 */
  const shore = (yb, dir) => {
    g.save(); g.beginPath(); g.moveTo(P.x - 2, dir < 0 ? P.y : P.y + P.h);
    for (let x = P.x - 2; x <= P.x + P.w + 4; x += 8) g.lineTo(x, yb + dir * (3 * Math.sin(x / 23) + 2 * Math.sin(x / 9)));
    g.lineTo(P.x + P.w + 4, dir < 0 ? P.y : P.y + P.h); g.closePath();
    g.fillStyle = Theme.dark ? '#5a5240' : '#e2d2a6'; g.fill();
    g.translate(0, -dir * 7); g.fillStyle = Theme.dark ? '#3b4a33' : '#a9cd88'; g.fill(); g.restore();
    for (let x = P.x + 14; x < P.x + P.w; x += 29) { const yy = yb + dir * (14 + 18 * ((x * 0.37) % 1)); if (Math.abs(yy - (dir < 0 ? P.y : P.y + P.h)) < 6) continue; g.save(); g.strokeStyle = Theme.dark ? '#5b7a4a' : '#6f9f4f'; g.lineWidth = 1.4; g.beginPath(); for (const d of [-3, 0, 3]) { g.moveTo(x + d, yy + 3); g.lineTo(x + d * 1.4, yy - 4); } g.stroke(); g.restore(); }
    for (let x = P.x + 40; x < P.x + P.w; x += 97) { const yy = yb + dir * 3; D.circle(g, x, yy, 3, '#b7ab92'); D.circle(g, x + 5, yy + 1, 2, '#a59880'); }
  };
  shore(ry0, -1); shore(ry1, 1);
  for (const [fx, top] of [[0.62, true], [0.88, true], [0.45, false]]) { const x = P.x + P.w * fx, y = top ? P.y + bank * 0.35 : P.y + P.h - bank * 0.3, r = bank * 0.32; for (const [dx, dy, rr, c] of [[0, 0, 1, '#4f8a3c'], [-0.35, -0.3, 0.6, '#67a64f'], [0.3, 0.25, 0.55, '#5c9a46']]) { g.fillStyle = c; g.beginPath(); g.arc(x + dx * r, y + dy * r, rr * r, 0, TAU); g.fill(); } }
  /* 出発の桟橋と、真正面の目印 */
  g.save(); g.fillStyle = '#9a7b55'; g.fillRect(X(0) - 16, ry1 - 4, 32, bank * 0.7 + 4); g.fillStyle = 'rgba(0,0,0,0.15)'; for (let k = 0; k < 5; k++) g.fillRect(X(0) - 16, ry1 + k * 7, 32, 1.2); g.restore();
  D.line(g, X(0), ry1, X(0), ry0, 'rgba(255,255,255,0.7)', 1.4, [6, 6]);
  { const fx = X(0), fy = ry0 - 6; D.line(g, fx, fy, fx, fy - 26, '#5a4630', 2); g.save(); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(fx, fy - 26); g.lineTo(fx + 15, fy - 21); g.lineTo(fx, fy - 16); g.closePath(); g.fill(); g.restore(); }
  /* 道すじ */
  g.save(); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2; g.setLineDash([2, 5]); g.lineCap = 'round'; g.beginPath(); s.tr.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.lineTo(X(s.bx), Y(s.by)); g.stroke(); g.restore();
  if (s.done) { const fx = X(s.bx), fy = ry0 - 6; D.line(g, fx, fy, fx, fy - 30, '#5a4630', 2); g.save(); g.fillStyle = '#e5484d'; g.beginPath(); g.moveTo(fx, fy - 30); g.lineTo(fx + 18, fy - 24); g.lineTo(fx, fy - 18); g.closePath(); g.fill(); g.restore(); }
  /* 船と航跡 */
  const a = p.ang * DEG, bxp = X(s.bx), byp = Y(s.by), bsc = clamp(sc / 9, 0.8, 1.4), hx = -Math.sin(a), hy = -Math.cos(a);
  if (!s.done) for (const sd of [-1, 1]) { g.save(); g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(bxp - hx * 14 * bsc, byp - hy * 14 * bsc); g.lineTo(bxp - hx * 50 * bsc + sd * hy * 16 * bsc, byp - hy * 50 * bsc - sd * hx * 16 * bsc); g.stroke(); g.restore(); }
  rvBoat(g, bxp, byp, -a, bsc, s.done ? 0 : tr * 4);
  g.restore();
  nvChip(g, P.x + P.w - 14, ry0 + 22, `流れ V →`, '#2f6fd0', { size: 11.5, align: 'right' });
  /* 速度の合成（船の所に） */
  const k = clamp(sc * 2.6, 26, 56), ux = -p.u * Math.sin(a) * k, uy = -p.u * Math.cos(a) * k, Vx = p.V * k;
  if (!s.done) {
    rvVec(g, bxp, byp, ux, uy, '#d0731f', 'u', { f: 0.5, align: 'right', lx: -10 });
    rvVec(g, bxp + ux, byp + uy, Vx, 0, '#2f6fd0', 'V', { f: 0.5, ly: -10, align: 'center', lx: 0 });
    rvVec(g, bxp, byp, ux + Vx, uy, '#7c3aed', 'v', { f: 0.6, lx: 12 });
  }
  /* 速度の三角形 */
  nvPanel(g, Q, '#7c3aed');
  const vx = p.V - p.u * Math.sin(a), vy = p.u * Math.cos(a);
  const span = Math.max(p.u, p.V + Math.abs(p.u * Math.sin(a)), 1), k2 = Math.min((Q.h - 90) / Math.max(p.u * Math.cos(a), 0.5), (Q.w - 120) / span, 90);
  const minx = Math.min(0, -p.u * Math.sin(a), vx), maxx = Math.max(0, -p.u * Math.sin(a), vx);
  const ox = Q.x + Q.w / 2 - (minx + maxx) / 2 * k2, oy = Q.y + Q.h / 2 + p.u * Math.cos(a) * k2 / 2 + 14;
  rvVec(g, ox, oy, ux / k * k2, uy / k * k2, '#d0731f', `u ${fmtFix(p.u, 1)}`, { f: 0.5, align: 'right', lx: -8 });
  rvVec(g, ox + ux / k * k2, oy + uy / k * k2, Vx / k * k2, 0, '#2f6fd0', `V ${fmtFix(p.V, 1)}`, { f: 0.5, ly: -10, align: 'center', lx: 0 });
  rvVec(g, ox, oy, (ux + Vx) / k * k2, uy / k * k2, '#7c3aed', `v ${fmtFix(Math.hypot(vx, vy), 2)}`, { f: 0.6, lx: 10 });
  D.circle(g, ox, oy, 3.5, C('ink'));
  nvTitle(g, Q, 'v ＝ u ＋ V', '#7c3aed');
}
function rvRain(g, s, p, st) {
  const W = st.w, Hh = st.h, wide = W >= 700, pw = wide ? (W - 36) / 2 : W - 20, ph = wide ? Hh - 24 : (Hh - 30) / 2, tr = performance.now() / 1000;
  const P = [{ x: wide ? 12 : 10, y: 12, w: pw, h: ph, t: '地面から見ると', col: '#2f6fd0', rel: false }, wide ? { x: 24 + pw, y: 12, w: pw, h: ph, t: '走っている人から見ると', col: '#d05a2f', rel: true } : { x: 10, y: 20 + ph, w: pw, h: ph, t: '走っている人から見ると', col: '#d05a2f', rel: true }];
  for (const Q of P) {
    nvPanel(g, Q, Q.col); nvClip(g, Q);
    const by = Q.y + Q.h - 34, walk = by + 14;
    /* くもり空と雲 */
    g.save(); const sky = g.createLinearGradient(0, Q.y, 0, by); sky.addColorStop(0, Theme.dark ? '#1f262d' : '#9aa7b3'); sky.addColorStop(1, Theme.dark ? '#323b44' : '#d5dce2'); g.fillStyle = sky; g.fillRect(Q.x, Q.y, Q.w, Q.h); g.restore();
    const so = Q.rel ? -s.px * 10 : 0, cso = Q.rel ? -s.px * 2 : 0;
    g.save(); g.fillStyle = Theme.dark ? 'rgba(60,70,80,0.8)' : 'rgba(120,132,144,0.75)';
    for (let k = -1; k < 5; k++) { const cx = Q.x + ((k * 170 + cso) % (Q.w + 340) + Q.w + 340) % (Q.w + 340) - 170, cy = Q.y + 26 + (k % 2) * 14; for (const [dx, dy, r] of [[0, 0, 26], [28, -8, 22], [52, 2, 24], [-24, 6, 18]]) { g.beginPath(); g.arc(cx + dx, cy + dy, r, 0, TAU); g.fill(); } }
    g.restore();
    /* 町並み（窓の明かり）。人から見ると後ろへ流れる */
    const blds = [[0, 52, 70], [58, 40, 50], [104, 60, 92], [170, 46, 64], [222, 56, 80]], period = 290;
    const r0 = Math.floor(-so / period) - 1;
    for (let rep = r0; rep < r0 + Q.w / period + 3; rep++) blds.forEach(([bx, bw, bh], bi) => {
      const x = Q.x + rep * period + bx + so;
      if (x > Q.x + Q.w || x + bw < Q.x) return;
      g.save(); g.fillStyle = Theme.dark ? '#3a434c' : '#aeb7c0'; g.fillRect(x, by - bh, bw - 4, bh); g.fillStyle = Theme.dark ? '#59636c' : '#c7cfd6'; g.fillRect(x, by - bh, bw - 4, 4);
      for (let r = 0, wy = by - bh + 12; wy < by - 14; wy += 16, r++) for (let c = 0, wx = x + 7; wx < x + bw - 14; wx += 13, c++) { const hsh = (((rep * 31 + bi * 17 + r * 7 + c * 13) % 5) + 5) % 5; g.fillStyle = hsh === 0 ? 'rgba(255,214,120,0.85)' : 'rgba(70,82,95,0.45)'; g.fillRect(wx, wy, 7, 9); }
      g.restore();
    });
    /* 歩道とふち石、水たまり */
    g.save(); g.fillStyle = Theme.dark ? '#4a4f55' : '#b9b5ad'; g.fillRect(Q.x, by, Q.w, Q.h); g.fillStyle = Theme.dark ? '#5d636a' : '#d3cfc6'; g.fillRect(Q.x, by, Q.w, 5); g.restore();
    for (let x = Q.x + ((so % 40) + 40) % 40 - 40; x < Q.x + Q.w; x += 40) D.line(g, x, by + 5, x - 10, Q.y + Q.h, 'rgba(0,0,0,0.12)', 1);
    for (let k = 0; k < 3; k++) {
      const px = Q.x + ((k * 157 + 60 + so) % Q.w + Q.w) % Q.w, py = walk + 4 + (k % 2) * 6;
      g.save(); g.fillStyle = 'rgba(120,150,180,0.45)'; g.beginPath(); g.ellipse(px, py, 26, 5, 0, 0, TAU); g.fill();
      for (let r = 0; r < 2; r++) { const ph = ((tr * 0.9 + k * 0.37 + r * 0.5) % 1); g.strokeStyle = `rgba(255,255,255,${0.6 * (1 - ph)})`; g.lineWidth = 1; g.beginPath(); g.ellipse(px - 8 + r * 14, py, 3 + 12 * ph, 1 + 2.5 * ph, 0, 0, TAU); g.stroke(); }
      g.restore();
    }
    /* 雨つぶ：人から見ると、人の速度の分だけ後ろへ流れる */
    const ang = Q.rel ? Math.atan2(p.vp, p.vr) : 0, sx = Math.sin(ang), cy0 = Math.cos(ang);
    s.drops.forEach((d, i) => {
      const y = Q.y + d.y * (walk - Q.y), x = Q.x + ((((d.x * Q.w) - (Q.rel ? d.y * (walk - Q.y) * p.vp / p.vr : 0)) % Q.w) + Q.w) % Q.w, len = 12 + (i % 3) * 5;
      D.line(g, x + sx * len, y - cy0 * len, x, y, i % 4 ? 'rgba(40,90,170,0.6)' : 'rgba(40,90,170,0.35)', i % 3 ? 1.3 : 1.8);
      if (d.y > 0.94) { const sp = (d.y - 0.94) / 0.06; g.save(); g.strokeStyle = `rgba(60,110,190,${0.6 * (1 - sp)})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 2 - sp * 5, walk - sp * 5); g.lineTo(x - 1, walk); g.moveTo(x + 2 + sp * 5, walk - sp * 5); g.lineTo(x + 1, walk); g.stroke(); g.restore(); }
    });
    const hh = Math.min(118, Q.h * 0.42), hx = Q.rel ? Q.x + Q.w * 0.42 : Q.x + ((s.px * 18) % (Q.w + 80)) - 40;
    nvHuman(g, hx, walk, hh * 1.05, { pose: 'run', phase: s.px * 2.6, amp: clamp(p.vp / 3, 0, 1), shirt: '#e07a2f', pants: '#34495e' });
    g.restore();
    /* 速度の矢印 */
    const k = Math.min(10, Q.h / 30), oy = Q.y + 52;
    if (!Q.rel) { rvVec(g, Q.x + Q.w - 40, oy, 0, p.vr * k, '#2f6fd0', '雨', { f: 0.5, align: 'right', lx: -8 }); if (hx > Q.x && hx < Q.x + Q.w - 20) rvVec(g, hx, walk - hh * 1.05 - 18, p.vp * k, 0, '#d0731f', '人', { f: 1, ly: -8 }); }
    else { const x0 = Q.x + Q.w - 30; rvVec(g, x0, oy, 0, p.vr * k, '#2f6fd0', '雨', { f: 0.5, lx: 8 }); rvVec(g, x0, oy + p.vr * k, -p.vp * k, 0, '#d0731f', '−人', { f: 1, align: 'right', lx: -6, ly: 14 }); rvVec(g, x0, oy, -p.vp * k, p.vr * k, '#7c3aed', '見える雨', { f: 0.45, align: 'right', lx: -10 }); }
    nvTitle(g, Q, Q.t, Q.col);
  }
}
/* 上から見た自動車（dir：進む向き ±1） */
function rvCarTop(g, x, y, col, lab, dir) {
  const L = 76, Wd = 36;
  g.save(); g.translate(x, y); if (dir < 0) g.scale(-1, 1);
  g.fillStyle = 'rgba(0,0,0,0.3)'; rrPath(g, -L / 2 + 3, -Wd / 2 + 4, L, Wd, 9); g.fill();
  for (const wx of [-L * 0.3, L * 0.3]) for (const wy of [-Wd / 2 - 2, Wd / 2 - 4]) { g.fillStyle = '#16191c'; rrPath(g, wx - 8, wy, 16, 6, 2); g.fill(); }
  const gr = g.createLinearGradient(0, -Wd / 2, 0, Wd / 2); gr.addColorStop(0, mixHex(col, '#ffffff', 0.25)); gr.addColorStop(0.5, col); gr.addColorStop(1, mixHex(col, '#000000', 0.3));
  g.fillStyle = gr; rrPath(g, -L / 2, -Wd / 2, L, Wd, 10); g.fill(); g.strokeStyle = mixHex(col, '#000000', 0.5); g.lineWidth = 1.2; g.stroke();
  g.fillStyle = 'rgba(30,40,55,0.85)'; rrPath(g, L * 0.08, -Wd / 2 + 5, L * 0.18, Wd - 10, 4); g.fill(); rrPath(g, -L * 0.36, -Wd / 2 + 6, L * 0.12, Wd - 12, 3); g.fill();
  g.fillStyle = mixHex(col, '#ffffff', 0.15); rrPath(g, -L * 0.2, -Wd / 2 + 6, L * 0.26, Wd - 12, 4); g.fill();
  g.fillStyle = '#fff6c0'; g.fillRect(L / 2 - 4, -Wd / 2 + 4, 3, 6); g.fillRect(L / 2 - 4, Wd / 2 - 10, 3, 6);
  g.restore();
  D.text(g, lab, x - (dir < 0 ? -1 : 1) * 6, y + 5, { size: 13, weight: 800, align: 'center', color: '#ffffff' });
}
function rvCars(g, s, p, st) {
  const W = st.w, Hh = st.h, ph = (Hh - 34) / 2, sc = 6;    // 1 m ＝ 6 px
  const P = [{ y: 12, t: '地面から見ると', col: '#2f6fd0', rel: false }, { y: 22 + ph, t: 'A から見ると', col: '#d05a2f', rel: true }];
  const x0 = 10, w = W - 20, cx = x0 + w / 2, half = w / 2 / sc + 8, k = Math.min(2.2, (w / 2 - 70) / 200);
  const wrap = v => ((v + half) % (2 * half) + 2 * half) % (2 * half) - half;
  for (const Q of P) {
    const R = { x: x0, y: Q.y, w, h: ph };
    nvPanel(g, R, Q.col, { fill: Theme.dark ? '#2b2f33' : '#5c6268' }); nvClip(g, R);
    g.save(); const rg = g.createLinearGradient(0, Q.y, 0, Q.y + ph); rg.addColorStop(0, '#4f555b'); rg.addColorStop(0.5, '#5c6268'); rg.addColorStop(1, '#4f555b'); g.fillStyle = rg; g.fillRect(x0, Q.y, w, ph); g.restore();
    /* 道路の白線。A から見ると、道路が A と逆向きに流れて見える */
    const off = (((Q.rel ? -s.xA : 0) * sc) % 60 + 60) % 60;
    D.rect(g, x0, Q.y + 34, w, 3, '#e9e2c4'); D.rect(g, x0, Q.y + ph - 10, w, 3, '#e9e2c4');
    for (let x = x0 - 60 + off; x < x0 + w + 60; x += 60) D.rect(g, x, Q.y + 34 + (ph - 44) / 2 - 2, 30, 4, '#f2f2f2');
    const yA = Q.y + 34 + (ph - 44) * 0.76, yB = Q.y + 34 + (ph - 44) * 0.27;
    const xA = cx + (Q.rel ? 0 : wrap(s.xA - 40)) * sc, xB = cx + (Q.rel ? wrap(s.xB - s.xA + 30) : wrap(s.xB - 10)) * sc;
    rvCarTop(g, xA, yA, '#3d7bd9', 'A', p.vA >= 0 ? 1 : -1);
    rvCarTop(g, xB, yB, '#e5484d', 'B', p.vB >= 0 ? 1 : -1);
    g.restore();
    const vr = p.vB - p.vA, bg = 'rgba(20,24,28,0.75)';
    const lab = (v, t) => ({ f: 1, ly: 4, lx: v < 0 ? -8 : 8, align: v < 0 ? 'right' : 'left', bg });
    if (!Q.rel) {
      rvVec(g, xA, yA - 26, p.vA * k, 0, '#9cc2ff', `v_A ${p.vA}`, lab(p.vA));
      rvVec(g, xB, yB - 26, p.vB * k, 0, '#ffb3b5', `v_B ${p.vB}`, lab(p.vB));
    } else {
      nvChip(g, xA, yA + 34, '止まって見える', '#9cc2ff', { size: 11, align: 'center', fill: bg });
      if (vr) rvVec(g, xB, yB - 26, vr * k, 0, '#d9b8ff', `v_B − v_A ＝ ${vr}`, lab(vr));
      else nvChip(g, xB, yB - 30, '止まって見える', '#d9b8ff', { size: 11, align: 'center', fill: bg });
    }
    nvTitle(g, R, Q.t + '（km/h）', Q.col);
  }
}

