'use strict';
/* ============================================================
   熱
   ============================================================ */
const KB = 1.380649e-23, RGAS = 8.314, AMU = 1.66054e-27;

function tempColor(T, lo, hi) {
  const t = clamp((T - lo) / (hi - lo), 0, 1);
  const stops = Theme.dark
    ? [[0, [130, 180, 255]], [0.5, [235, 235, 220]], [1, [255, 140, 90]]]
    : [[0, [52, 101, 178]], [0.5, [190, 190, 175]], [1, [200, 72, 40]]];
  let i = 0; while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
  const a = stops[i], b = stops[i + 1], u = (t - a[0]) / (b[0] - a[0]);
  const c = a[1].map((v, k) => Math.round(lerp(v, b[1][k], u)));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
/* ---------- 実験器具の絵（温度計・ビーカー・水・氷・ガラス棒・かくはん棒・ヒーター） ---------- */
function rrPath(g, x, y, w, hh, r) { g.beginPath(); r = Math.max(0, Math.min(r || 0, Math.abs(w) / 2, Math.abs(hh) / 2)); if (g.roundRect) g.roundRect(x, y, w, hh, r); else g.rect(x, y, w, hh); }
/* 棒状温度計。o.inset なら台紙なし（ビーカーに差しこんだ形） */
function drawThermometer(g, x, yTop, yBot, T, lo, hi, label, o = {}) {
  g.save();
  const tw = 9, bulbR = 8.5, yb = yBot + bulbR + 2, frac = clamp((T - lo) / (hi - lo), 0, 1);
  const glass = Theme.dark ? 'rgba(220,240,255,0.16)' : 'rgba(255,255,255,0.9)', edge = Theme.dark ? 'rgba(200,225,240,0.7)' : 'rgba(70,90,110,0.85)';
  const liq = Theme.dark ? '#ff6b5e' : '#e0322b';
  if (!o.inset) {
    rrPath(g, x - 16, yTop - 14, 66, yb - yTop + bulbR + 24, 9);
    g.fillStyle = rgba(C('sheet'), 0.92); g.fill(); g.strokeStyle = rgba(C('ink-3'), 0.6); g.lineWidth = 1; g.stroke();
  }
  /* 目盛り */
  const step = niceStep((hi - lo) / 12), major = step * (Math.round((hi - lo) / step) > 14 ? 5 : 2);
  g.strokeStyle = C('ink-2'); g.lineWidth = 1; g.beginPath();
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) {
    const y = yBot - (yBot - yTop) * (v - lo) / (hi - lo), mj = Math.abs(v / major - Math.round(v / major)) < 1e-6;
    g.moveTo(x + tw / 2 + 1, y); g.lineTo(x + tw / 2 + (mj ? 9 : 5), y);
    if (mj) D.text(g, Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : fmt(Math.round(v * 1000) / 1000, 3), x + tw / 2 + 12, y + 3.5, { size: 9.5, color: C('ink-2') });
  }
  g.stroke();
  /* ガラスの管と球部 */
  rrPath(g, x - tw / 2, yTop - 6, tw, yb - yTop + 6, tw / 2); g.fillStyle = glass; g.fill(); g.strokeStyle = edge; g.lineWidth = 1.2; g.stroke();
  const gr = g.createRadialGradient(x - 3, yb - 3, 1, x, yb, bulbR);
  gr.addColorStop(0, '#ff9b8f'); gr.addColorStop(0.5, liq); gr.addColorStop(1, Theme.dark ? '#b3241c' : '#9e1c16');
  g.beginPath(); g.arc(x, yb, bulbR, 0, TAU); g.fillStyle = gr; g.fill(); g.strokeStyle = edge; g.stroke();
  /* 液柱 */
  const lv = yBot - (yBot - yTop) * frac;
  rrPath(g, x - 1.8, lv, 3.6, yb - lv, 1.8); g.fillStyle = liq; g.fill();
  /* つや */
  g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x - tw / 2 + 2.2, yTop); g.lineTo(x - tw / 2 + 2.2, yBot - 4); g.stroke();
  g.beginPath(); g.arc(x - 2.6, yb - 2.6, 2.2, 0, TAU); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fill();
  if (label) D.text(g, label, x + (o.inset ? 0 : 17), yTop - 18, { size: 11, align: 'center', color: C('ink-2'), weight: 700 });
  g.restore();
}
/* ビーカー（口の注ぎ口・目盛り・ガラスの厚み）。内側の範囲を返す */
function drawBeaker(g, cx, yTop, w, hh, o = {}) {
  const l = cx - w / 2, r = cx + w / 2, bot = yTop + hh, wall = 3;
  const glass = Theme.dark ? 'rgba(200,230,255,0.10)' : 'rgba(225,240,250,0.35)', edge = Theme.dark ? 'rgba(200,225,240,0.75)' : 'rgba(60,80,100,0.9)';
  g.save();
  g.fillStyle = glass; rrPath(g, l - wall, yTop, w + 2 * wall, hh + wall, [0, 0, 8, 8]); g.fill();
  g.strokeStyle = edge; g.lineWidth = 1.8; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(l - wall - 7, yTop - 5); g.quadraticCurveTo(l - wall, yTop - 2, l - wall, yTop + 6); g.lineTo(l - wall, bot - 5); g.quadraticCurveTo(l - wall, bot + wall, l + 5, bot + wall); g.lineTo(r - 5, bot + wall); g.quadraticCurveTo(r + wall, bot + wall, r + wall, bot - 5); g.lineTo(r + wall, yTop); g.lineTo(r + wall + 3, yTop - 2); g.stroke();
  g.lineWidth = 1; g.strokeStyle = rgba(edge, 0.5); g.beginPath(); g.moveTo(l, yTop + 4); g.lineTo(l, bot - 3); g.quadraticCurveTo(l, bot, l + 4, bot); g.lineTo(r - 4, bot); g.quadraticCurveTo(r, bot, r, bot - 3); g.lineTo(r, yTop); g.stroke();
  if (o.marks !== false) { g.strokeStyle = rgba(edge, 0.55); g.beginPath(); for (let k = 1; k <= 4; k++) { const y = bot - hh * 0.18 * k; g.moveTo(l + 6, y); g.lineTo(l + (k % 2 ? 16 : 11), y); } g.stroke(); }
  g.restore();
  return { l, r, top: yTop, bot, w, hh };
}
/* ビーカーのつや（中身を描いたあとに重ねる） */
function drawBeakerShine(g, B) {
  g.save(); const gr = g.createLinearGradient(B.l, 0, B.l + B.w * 0.18, 0);
  gr.addColorStop(0, 'rgba(255,255,255,0.0)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(B.l + 4, B.top + 10, B.w * 0.18, B.hh - 20); g.restore();
}
/* 水（上が明るいグラデーション、水面のふち、波立ち） */
function drawWater(g, l, r, ySurf, bot, o = {}) {
  if (bot - ySurf < 0.5) return;
  const c = C('water'), gr = g.createLinearGradient(0, ySurf, 0, bot);
  gr.addColorStop(0, rgba(mixHex(c, '#ffffff', 0.25), 0.75)); gr.addColorStop(1, rgba(mixHex(c, '#1d5f8a', Theme.dark ? 0.1 : 0.25), 0.8));
  g.save(); g.fillStyle = gr; g.beginPath();
  const amp = o.wave || 0, ph = o.t || 0;
  g.moveTo(l, ySurf); for (let x = l; x <= r; x += 4) g.lineTo(x, ySurf + amp * Math.sin((x - l) * 0.08 + ph * 6));
  g.lineTo(r, bot); g.lineTo(l, bot); g.closePath(); g.fill();
  g.strokeStyle = rgba(mixHex(c, '#ffffff', 0.5), 0.95); g.lineWidth = 2; g.beginPath();
  for (let x = l; x <= r; x += 4) { const y = ySurf + amp * Math.sin((x - l) * 0.08 + ph * 6); x === l ? g.moveTo(x, y) : g.lineTo(x, y); }
  g.stroke(); g.restore();
}
/* 氷のかたまり（少し立体的に。size は一辺の長さ） */
function drawIce(g, cx, cy, size, ang) {
  if (size < 2) return;
  const h = size / 2, d = size * 0.22;
  g.save(); g.translate(cx, cy); g.rotate(ang || 0);
  const edge = Theme.dark ? 'rgba(210,235,250,0.85)' : 'rgba(110,150,180,0.9)';
  g.fillStyle = Theme.dark ? 'rgba(200,230,250,0.45)' : 'rgba(205,232,248,0.92)';
  g.beginPath(); g.moveTo(-h + d, -h - d); g.lineTo(h + d, -h - d); g.lineTo(h + d, h - d); g.lineTo(h, h); g.lineTo(h, -h); g.lineTo(-h, -h); g.closePath(); g.fill();
  g.fillStyle = Theme.dark ? 'rgba(225,245,255,0.55)' : 'rgba(240,250,255,0.97)';
  rrPath(g, -h, -h, size, size, Math.min(4, size * 0.15)); g.fill();
  g.strokeStyle = edge; g.lineWidth = 1.1; g.stroke();
  g.beginPath(); g.moveTo(-h, -h); g.lineTo(-h + d, -h - d); g.lineTo(h + d, -h - d); g.lineTo(h, -h); g.moveTo(h + d, -h - d); g.lineTo(h + d, h - d); g.lineTo(h, h); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-h + 3, h - 4); g.lineTo(-h + 3, -h + 3); g.lineTo(-h * 0.2, -h + 3); g.stroke();
  g.strokeStyle = rgba(edge, 0.45); g.lineWidth = 0.8; g.beginPath(); g.moveTo(-h * 0.3, h * 0.2); g.lineTo(h * 0.25, -h * 0.1); g.lineTo(h * 0.45, h * 0.35); g.stroke();
  g.restore();
}
/* ガラス棒。水面より下は屈折で少しずれて見える */
function drawGlassRod(g, x1, y1, x2, y2, ySurf) {
  const seg = (a, b, c, d2, alpha) => {
    g.save(); g.lineCap = 'round';
    g.strokeStyle = rgba(Theme.dark ? '#9fb8c8' : '#6d8797', alpha); g.lineWidth = 7; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d2); g.stroke();
    g.strokeStyle = rgba(Theme.dark ? '#dbe9f2' : '#eef6fb', alpha); g.lineWidth = 4.5; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d2); g.stroke();
    g.strokeStyle = `rgba(255,255,255,${0.9 * alpha})`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(a - 1.2, b); g.lineTo(c - 1.2, d2); g.stroke();
    g.restore();
  };
  if (ySurf === undefined || ySurf <= y1 || ySurf >= y2) { seg(x1, y1, x2, y2, 1); return; }
  const u = (ySurf - y1) / (y2 - y1), xs = x1 + (x2 - x1) * u;
  seg(x1, y1, xs, ySurf, 1);
  const k = 0.75, x3 = xs + (x2 - xs) * k;   // 水中は傾きが小さく見える
  seg(xs + 2, ySurf, x3 + 2, y2, 0.8);
}
/* 熱量計のかくはん棒（輪のついた棒を上下させる） */
function drawRingStirrer(g, x, yTop, yRing, ringW, col) {
  g.save(); g.strokeStyle = col || C('ink-2'); g.lineCap = 'round';
  g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, yTop); g.lineTo(x, yRing); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.ellipse(x, yRing, ringW / 2, 4, 0, 0, TAU); g.stroke();
  g.lineWidth = 2; g.beginPath(); g.moveTo(x - 8, yTop); g.lineTo(x + 8, yTop); g.stroke();
  g.restore();
}
/* ホットプレート型のヒーター。power は 0〜1（赤く光る強さ） */
function drawHeater(g, cx, y, w, power, label) {
  g.save();
  rrPath(g, cx - w / 2, y + 8, w, 26, 6); g.fillStyle = Theme.dark ? '#3a4650' : '#d9dee3'; g.fill(); g.strokeStyle = C('ink-2'); g.lineWidth = 1.4; g.stroke();
  rrPath(g, cx - w / 2 + 6, y, w - 12, 10, 3); g.fillStyle = Theme.dark ? '#59626b' : '#9aa3ab'; g.fill(); g.stroke();
  const glow = clamp(power, 0, 1);
  if (glow > 0) {
    const gr = g.createRadialGradient(cx, y + 5, 2, cx, y + 5, w * 0.5);
    gr.addColorStop(0, `rgba(255,90,30,${0.55 * glow})`); gr.addColorStop(1, 'rgba(255,90,30,0)');
    g.fillStyle = gr; g.fillRect(cx - w / 2, y - 20, w, 40);
  }
  g.strokeStyle = glow > 0 ? mixHex('#7a2a10', '#ff5a1f', glow) : C('ink-3'); g.lineWidth = 2;
  g.beginPath(); for (let i = 0; i <= 24; i++) { const xx = cx - w / 2 + 12 + (w - 24) * i / 24; const yy = y + 5 + (i % 2 ? -2.5 : 2.5); i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke();
  D.circle(g, cx + w / 2 - 16, y + 21, 6, C('field'), C('ink-2'), 1.2);
  g.strokeStyle = C('ink'); g.lineWidth = 1.5; g.beginPath(); const a = -Math.PI * 0.75 + glow * Math.PI * 1.5; g.moveTo(cx + w / 2 - 16, y + 21); g.lineTo(cx + w / 2 - 16 + Math.cos(a) * 5, y + 21 + Math.sin(a) * 5); g.stroke();
  D.circle(g, cx - w / 2 + 14, y + 21, 3, glow > 0 ? '#ff5a1f' : C('ink-3'));
  if (label) D.text(g, label, cx, y + 52, { size: 12, align: 'center', color: C('q-heat'), weight: 700 });
  g.restore();
}
/* 水中の泡（沸騰） */
function drawBubbles(g, l, r, top, bot, t, n, seed) {
  g.save();
  for (let k = 0; k < n; k++) {
    const sp = 30 + ((k * 53 + (seed || 0)) % 40), ph = (k * 0.37) % 1;
    const u = (t * sp / Math.max(20, bot - top) + ph) % 1, y = bot - 4 - u * (bot - top - 6);
    const x = l + 8 + ((k * 71) % Math.max(10, r - l - 16)) + Math.sin(t * 4 + k) * 2, rr = 2 + 2.5 * u;
    g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fill(); g.strokeStyle = rgba(C('ink-2'), 0.5); g.lineWidth = 1; g.stroke();
  }
  g.restore();
}
/* 湯気・水蒸気 */
function drawSteam(g, l, r, y, t, k) {
  g.save();
  for (let i = 0; i < k; i++) {
    const x = l + (r - l) * (i + 0.5) / k, ph = (t * 0.6 + i * 0.27) % 1;
    g.strokeStyle = `rgba(${Theme.dark ? '220,230,240' : '150,165,180'},${0.55 * (1 - ph)})`; g.lineWidth = 3 + 4 * ph; g.lineCap = 'round';
    g.beginPath();
    for (let j = 0; j <= 14; j++) { const yy = y - 6 - ph * 40 - j * 3.2; const xx = x + Math.sin(j * 0.55 + t * 2.5 + i) * (4 + j * 0.5); j ? g.lineTo(xx, yy) : g.moveTo(xx, yy); }
    g.stroke();
  }
  g.restore();
}

/* ---------- T-01 比熱と熱量の保存 ---------- */
const METALS = [
  { label: '銅 0.385 J/(g·K)', value: 0.385, name: '銅' },
  { label: '鉄 0.448 J/(g·K)', value: 0.448, name: '鉄' },
  { label: 'アルミニウム 0.902 J/(g·K)', value: 0.902, name: 'アルミニウム' },
  { label: '鉛 0.129 J/(g·K)', value: 0.129, name: '鉛' },
  { label: '正体不明の金属', value: 0.235, name: '金属 X' },
];
defineSim({
  id: 'T-01', title: '比熱と熱量の保存',
  lead: '熱した金属を水に入れ、温度が等しくなるまで待ちます。水の比熱は 4.19 J/(g·K) です。正体不明の金属の比熱も測ってみてください。',
  timeScale: 5, dt: 1 / 30, speeds: [0.5, 1, 2, 5],
  params: [
    { key: 'c1', label: '金属の種類', type: 'select', options: METALS, value: 0.385, reset: true },
    { key: 'm1', label: '金属の質量', sym: 'm_1', unit: 'g', min: 50, max: 500, step: 10, value: 200, reset: true },
    { key: 'T1', label: '金属の初めの温度', sym: 't_1', unit: '℃', min: 40, max: 100, step: 1, value: 95, reset: true },
    { key: 'm2', label: '水の質量', sym: 'm_2', unit: 'g', min: 50, max: 500, step: 10, value: 150, reset: true },
    { key: 'T2', label: '水の初めの温度', sym: 't_2', unit: '℃', min: 5, max: 35, step: 1, value: 20, reset: true },
    { key: 'Cc', label: '容器（熱量計）の熱容量', sym: 'C', unit: 'J/K', min: 0, max: 200, step: 5, value: 0, reset: true },
    { key: 'loss', label: 'まわりの空気へ熱が逃げる', type: 'check', value: false },
    { key: 'pred', label: '平衡温度の計算値を表示', type: 'check', value: false, group: '表示' },
  ],
  actions: [{ label: '水に入れる', primary: true, play: true, run: (s, p, r) => { if (s.inW) r.reset(); r.s.inW = true; } }],
  autoPlay: false,
  graph: { x: 't', y: 'Tw' },
  init(p) { return { T1: p.T1, T2: p.T2, inW: false, stir: 0 }; },
  update(s, p, dt) {
    if (!s.inW) return 'pause';
    const k = 2.5, C1 = p.m1 * p.c1, C2 = p.m2 * 4.19 + p.Cc;
    const q = k * (s.T1 - s.T2) * dt;
    s.T1 -= q / C1; s.T2 += q / C2;
    if (p.loss) { const ql = 0.6 * (s.T2 - 20) * dt; s.T2 -= ql / C2; s.T1 -= 0.05 * (s.T1 - 20) * dt / C1; }
    s.stir += dt;
  },
  draw(g, s, p, st) {
    st.fit(0, 10, 0, 7, { l: 20, r: 20, t: 20, b: 20 });
    st.paper();
    const cx = st.X(3.6), bw = st.L(3.6), top = st.Y(5.0), bh = st.L(3.9);
    const cal = p.Cc > 0;
    /* 熱量計（断熱材でくるんだ容器）か、ビーカー */
    if (cal) {
      const ow = bw + 34, oh = bh + 26;
      g.save(); rrPath(g, cx - ow / 2, top - 6, ow, oh, 10); g.fillStyle = Theme.dark ? '#2c3a33' : '#efe6d6'; g.fill(); g.strokeStyle = C('ink-2'); g.lineWidth = 1.5; g.stroke();
      g.strokeStyle = rgba(C('ink-3'), 0.5); g.lineWidth = 1; g.beginPath();
      for (let y = top; y < top + oh - 10; y += 9) { g.moveTo(cx - ow / 2 + 4, y); g.lineTo(cx - ow / 2 + 13, y + 6); g.moveTo(cx + ow / 2 - 13, y); g.lineTo(cx + ow / 2 - 4, y + 6); }
      g.stroke(); g.restore();
    }
    const B = drawBeaker(g, cx, top, bw, bh, { marks: !cal });
    const level = top + bh * 0.3;
    const stirY = s.inW ? Math.sin(s.stir * 5) : 0;
    drawWater(g, B.l, B.r, level, B.bot, { wave: s.inW ? 1.5 * Math.abs(stirY) : 0, t: s.stir });
    /* 金属のかたまり（温度で色が変わる） */
    const mw = st.L(1.0) * Math.cbrt(p.m1 / 200 / (p.c1 > 0.6 ? 0.35 : 1));
    const mx = cx - bw * 0.12 - mw / 2;
    const my = s.inW ? B.bot - mw - 6 : top - mw - st.L(0.7);
    D.line(g, mx + mw / 2, st.Y(6.9), mx + mw / 2, my, C('ink-2'), 1.2);
    g.save();
    const base = { 0.385: '#c27a4a', 0.448: '#8d949c', 0.902: '#c9ced4', 0.129: '#7d8691' }[p.c1] || '#a99a6c';
    const hot = clamp((s.T1 - 30) / 70, 0, 1);
    const gm = g.createLinearGradient(mx, my, mx + mw, my + mw);
    gm.addColorStop(0, mixHex(mixHex(base, '#ffffff', 0.35), '#ff7a3c', hot * 0.5)); gm.addColorStop(1, mixHex(mixHex(base, '#000000', 0.25), '#d0401a', hot * 0.5));
    rrPath(g, mx, my, mw, mw, 4); g.fillStyle = gm; g.fill(); g.strokeStyle = C('ink'); g.lineWidth = 1.4; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(mx + 4, my + mw - 5); g.lineTo(mx + 4, my + 4); g.lineTo(mx + mw - 5, my + 4); g.stroke();
    if (hot > 0.05 && !s.inW) { g.strokeStyle = `rgba(255,120,60,${0.4 * hot})`; g.lineWidth = 2; for (let k = 0; k < 3; k++) { g.beginPath(); for (let j = 0; j < 8; j++) { const xx = mx + mw * (k + 1) / 4 + Math.sin(j * 0.9 + s.t * 3 + k) * 3, yy = my - 4 - j * 3.5; j ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); } }
    g.restore();
    const metal = METALS.find(m => m.value === p.c1);
    D.text(g, metal ? metal.name : '', mx + mw / 2, my + mw / 2 + 4, { size: 11, align: 'center', weight: 700, color: '#1b2a3a' });
    /* かくはん棒（輪を上下させて水をかき混ぜる） */
    const sx = cx + bw * 0.2;
    drawRingStirrer(g, sx, top - st.L(0.9) + stirY * 10, B.bot - 18 - (1 - Math.abs(stirY)) * 6 + stirY * 10, bw * 0.3);
    /* 水の温度計は水に差しこむ */
    const tx = cx + bw * 0.38;
    drawThermometer(g, tx, top - st.L(1.2), B.bot - 18, s.T2, 0, 100, '水の温度', { inset: true });
    drawBeakerShine(g, B);
    drawThermometer(g, st.X(8.3), st.Y(6.3), st.Y(1.2), s.T1, 0, 100, '金属の温度');
    D.text(g, `${fmtFix(s.T2, 1)} ℃`, tx, B.bot + 34, { size: 15, weight: 700, align: 'center' });
    D.text(g, `${fmtFix(s.T1, 1)} ℃`, st.X(8.3) + 17, st.Y(0.35), { size: 15, weight: 700, align: 'center' });
  },
  readouts(s, p) {
    const C1 = p.m1 * p.c1, C2 = p.m2 * 4.19 + p.Cc;
    const out = [
      { label: '水の温度', sym: 't_w', v: s.T2, unit: '℃', digits: 2 },
      { label: '金属の温度', sym: 't_m', v: s.T1, unit: '℃', digits: 2 },
      { label: '金属が失った熱量', sym: 'Q_1', v: C1 * (p.T1 - s.T1), unit: 'J', sig: 4 },
      { label: '水と容器が得た熱量', sym: 'Q_2', v: C2 * (s.T2 - p.T2), unit: 'J', sig: 4 },
    ];
    if (p.pred) out.push({ label: '平衡温度（計算値）', v: (C1 * p.T1 + C2 * p.T2) / (C1 + C2), unit: '℃', digits: 2 });
    return out;
  },
  series: [
    { key: 'Tw', label: '水の温度', sym: 't_w', unit: '℃', get: s => s.T2 },
    { key: 'Tm', label: '金属の温度', sym: 't_m', unit: '℃', color: 'q-heat', get: s => s.T1 },
  ],
});

/* ---------- T-03 気体分子の運動 ---------- */
const GASES = [
  { label: 'ヘリウム（4 u）', value: 4 },
  { label: 'ネオン（20 u）', value: 20 },
  { label: 'アルゴン（40 u）', value: 40 },
  { label: 'キセノン（131 u）', value: 131 },
];
defineSim({
  id: 'T-03', title: '気体分子の運動',
  lead: '平面の箱に閉じこめた気体分子を動かします。奥行きを 1 nm とみなして体積と圧力を求めます。左の壁を熱源にすると、壁に当たった分子が熱源の温度の速さではね返ります。',
  worldUnit: 'nm', timeUnit: 'ps', timeScale: 50, dt: 0.02, speeds: [0.25, 0.5, 1, 2], clockDigits: 0, watchDigits: 1,
  params: [
    { key: 'gas', label: '気体', type: 'select', options: GASES, value: 4, reset: true },
    { key: 'N', label: '分子の数', sym: 'N', unit: '個', min: 10, max: 200, step: 5, value: 100, reset: true },
    { key: 'T0', label: '初めの温度', sym: 'T_0', unit: 'K', min: 100, max: 1000, step: 10, value: 300, reset: true },
    { key: 'W', label: 'ピストンの位置（箱の幅）', sym: 'x', unit: 'nm', min: 25, max: 100, step: 1, value: 80 },
    { key: 'bath', label: '左の壁を熱源にする（温度一定）', type: 'check', value: true },
    { key: 'Tb', label: '熱源の温度', sym: 'T', unit: 'K', min: 100, max: 1000, step: 10, value: 300, show: p => p.bath },
    { key: 'coll', label: '分子どうしも衝突する', type: 'check', value: true },
    { key: 'hist', label: '速さの分布', type: 'check', value: true, group: '表示' },
  ],
  graph: { x: 't', y: 'p' },
  sampleDt: 1,
  init(p) {
    const m = p.gas * AMU, H = 40;
    const sig = Math.sqrt(KB * p.T0 / m) / 1000;
    const ps = [];
    for (let i = 0; i < p.N; i++) ps.push({ x: 1 + Math.random() * (p.W - 2), y: 1 + Math.random() * (H - 2), vx: gaussRand() * sig, vy: gaussRand() * sig });
    return { ps, m, H, Wp: p.W, imp: [], impSum: 0, P: NaN, Q: 0, r: 0.45, win: 25 };
  },
  update(s, p, dt) {
    const H = s.H, r = s.r, m = s.m;
    const target = p.W, maxV = 0.06;
    const dW = clamp(target - s.Wp, -maxV * dt, maxV * dt);
    const u = dW / dt;
    s.Wp += dW;
    let imp = 0;
    const sigB = Math.sqrt(KB * p.Tb / m) / 1000;
    for (const q of s.ps) {
      q.x += q.vx * dt; q.y += q.vy * dt;
      if (q.x < r) {
        q.x = r;
        if (p.bath) {
          const vin = Math.abs(q.vx);
          const vn = Math.sqrt(-2 * Math.log(Math.random() || 1e-9)) * sigB;
          const e0 = q.vx * q.vx + q.vy * q.vy;
          q.vx = vn; q.vy = gaussRand() * sigB;
          s.Q += 0.5 * m * (q.vx * q.vx + q.vy * q.vy - e0) * 1e6;
          imp += m * (vin + vn) * 1000;
        } else { imp += 2 * m * Math.abs(q.vx) * 1000; q.vx = Math.abs(q.vx); }
      }
      if (q.x > s.Wp - r) {
        q.x = s.Wp - r;
        if (q.vx > u) { imp += 2 * m * (q.vx - u) * 1000; q.vx = 2 * u - q.vx; }
      }
      if (q.y < r) { q.y = r; imp += 2 * m * Math.abs(q.vy) * 1000; q.vy = Math.abs(q.vy); }
      if (q.y > H - r) { q.y = H - r; imp += 2 * m * Math.abs(q.vy) * 1000; q.vy = -Math.abs(q.vy); }
    }
    if (p.coll) {
      const cell = 2 * r, nx = Math.ceil(100 / cell) + 1, ny = Math.ceil(H / cell) + 1;
      const grid = new Map();
      s.ps.forEach((q, i) => { const k = Math.floor(q.x / cell) + nx * Math.floor(q.y / cell); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(i); });
      const d2 = 4 * r * r;
      for (let i = 0; i < s.ps.length; i++) {
        const a = s.ps[i], cx = Math.floor(a.x / cell), cy = Math.floor(a.y / cell);
        for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
          const lst = grid.get(cx + ox + nx * (cy + oy)); if (!lst) continue;
          for (const j of lst) {
            if (j <= i) continue;
            const b = s.ps[j], dx = b.x - a.x, dy = b.y - a.y, dd = dx * dx + dy * dy;
            if (dd >= d2 || dd === 0) continue;
            const dvx = b.vx - a.vx, dvy = b.vy - a.vy, dot = dx * dvx + dy * dvy;
            if (dot >= 0) continue;
            const f = dot / dd;
            a.vx += f * dx; a.vy += f * dy; b.vx -= f * dx; b.vy -= f * dy;
          }
        }
      }
    }
    s.imp.push([s.t, imp]); s.impSum += imp;
    while (s.imp.length && s.imp[0][0] < s.t - s.win) s.impSum -= s.imp.shift()[1];
    const span = Math.min(s.win, s.t + dt);
    if (span > 2) {
      const perim = 2 * (s.Wp + H) * 1e-9;
      const F = s.impSum / (span * 1e-12);
      s.P = F / perim / 1e-9;
    }
  },
  draw(g, s, p, st) {
    st.fit(-6, 118, -4, 46, { l: 16, r: 16, t: 16, b: 20 });
    st.paper({ cell: 16 });
    const H = s.H;
    const x0 = st.X(0), y0 = st.Y(0), x1 = st.X(s.Wp), y1 = st.Y(H);
    D.rect(g, x0, y1, x1 - x0, y0 - y1, rgba(C('sheet'), 0.85));
    g.save(); g.strokeStyle = C('ink'); g.lineWidth = 2; g.beginPath(); g.moveTo(st.X(110), y1); g.lineTo(x0, y1); g.lineTo(x0, y0); g.lineTo(st.X(110), y0); g.stroke(); g.restore();
    if (p.bath) { D.rect(g, x0 - 9, y1, 8, y0 - y1, rgba(C('q-heat'), 0.35), C('q-heat'), 1); D.text(g, `熱源 ${p.Tb} K`, x0 - 4, y0 + 14, { size: 11, color: C('q-heat') }); }
    D.rect(g, x1, y1 + 1, 10, y0 - y1 - 2, C('ink-3'), C('ink'), 1);
    D.rect(g, x1 + 10, (y0 + y1) / 2 - 3, st.X(112) - x1 - 10, 6, C('ink-3'));
    const T = measTemp(s);
    const sig = Math.sqrt(KB * Math.max(T, 1) / s.m) / 1000;
    const pr = Math.max(2, st.L(s.r));
    for (const q of s.ps) {
      const v = Math.hypot(q.vx, q.vy);
      kBall(g, st.X(q.x), st.Y(q.y), pr, kTemp(v / sig, 0.3, 2.6));
    }
    if (p.hist) {
      const bw = Math.min(220, st.w * 0.3), bh = 90, hx = st.w - bw - 14, hy = 14;
      D.rect(g, hx, hy, bw, bh + 26, rgba(C('sheet'), 0.92), C('rule'));
      const vmax = 4 * sig, nb = 16, cnt = new Array(nb).fill(0);
      for (const q of s.ps) { const v = Math.hypot(q.vx, q.vy); const k = Math.floor(v / vmax * nb); if (k < nb) cnt[k]++; }
      const dv = vmax / nb, N = s.ps.length;
      const fmax = Math.max(...cnt, N * dv / sig * 0.61);
      for (let k = 0; k < nb; k++) { const hh = cnt[k] / fmax * (bh - 10); D.rect(g, hx + 8 + k * (bw - 16) / nb, hy + bh - hh, (bw - 16) / nb - 1, hh, rgba(C('ink-3'), 0.5)); }
      g.save(); g.strokeStyle = C('q-heat'); g.lineWidth = 1.5; g.beginPath();
      for (let i = 0; i <= 60; i++) { const v = vmax * i / 60; const f = N * dv * (v / (sig * sig)) * Math.exp(-v * v / (2 * sig * sig)); const X = hx + 8 + (bw - 16) * i / 60, Y = hy + bh - f / fmax * (bh - 10); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }
      g.stroke(); g.restore();
      D.text(g, `速さ（0〜${fmt(vmax * 1000, 2)} m/s）`, hx + 8, hy + bh + 16, { size: 10.5, color: C('ink-2') });
      D.text(g, '分子の数と理論の分布', hx + 8, hy + 12, { size: 10.5, color: C('ink-2') });
    }
  },
  readouts(s, p) {
    const T = measTemp(s), V = s.Wp * s.H * 1;
    const pv = s.P * V * 1e-27 / (s.ps.length * KB * T);
    return [
      { label: '温度（分子の運動エネルギーから）', sym: 'T', v: T, unit: 'K', sig: 3 },
      { label: '体積（奥行き 1 nm）', sym: 'V', v: V, unit: 'nm³', sig: 3 },
      { label: '圧力（壁が受ける力から）', sym: 'p', v: s.P / 1000, unit: 'kPa', sig: 3 },
      { label: '分子の数', sym: 'N', v: s.ps.length, unit: '個', digits: 0 },
      { label: 'pV ／ NkT', v: pv, sig: 3 },
      { label: '熱源から受け取った熱', sym: 'Q', v: s.Q / 1e-21, unit: '×10⁻²¹ J', sig: 3 },
    ];
  },
  readNote: '圧力は直近 25 ps に壁が受けた力の平均です。分子の数が少ないほどばらつきます。',
  series: [
    { key: 'p', label: '圧力', sym: 'p', unit: 'kPa', get: s => s.P / 1000 },
    { key: 'T', label: '温度', sym: 'T', unit: 'K', color: 'q-heat', get: s => measTemp(s) },
    { key: 'V', label: '体積', sym: 'V', unit: 'nm³', get: s => s.Wp * s.H },
  ],
});
function measTemp(s) {
  let e = 0; for (const q of s.ps) e += q.vx * q.vx + q.vy * q.vy;
  return s.m * (e / s.ps.length) * 1e6 / (2 * KB);
}

/* ---------- T-04 気体の状態変化（p-V図） ---------- */
const PROC = { iv: '定積変化', ip: '定圧変化', it: '等温変化', ad: '断熱変化' };
const PROC_COLOR = { iv: 'q-vel', ip: 'q-pot', it: 'q-heat', ad: 'q-mom' };
defineSim({
  id: 'T-04', title: '気体の状態変化',
  lead: '1 mol の単原子分子理想気体を、変化のしかたを選んで少しずつ変えます。p-V 図に道すじが残り、気体が吸収した熱 Q・した仕事 W・内部エネルギーの変化 ΔU を集計します。',
  params: [
    { key: 'proc', label: '変化のしかた', type: 'seg', value: 'ip', options: Object.entries(PROC).map(([k, v]) => ({ label: v, value: k })) },
    { key: 'heat', label: '加熱（−は冷却）', sym: 'Q̇', unit: 'W', min: -600, max: 600, step: 10, value: 200, show: p => p.proc === 'iv' || p.proc === 'ip' },
    { key: 'dv', label: 'ピストンを動かす速さ（＋は膨張）', sym: 'ΔV/Δt', unit: 'L/s', min: -3, max: 3, step: 0.1, value: 1, show: p => p.proc === 'it' || p.proc === 'ad' },
    { key: 'iso', label: '等温線（100 K ごと）', type: 'check', value: true, group: '表示', color: 'ink-3', dash: true },
    { key: 'area', label: 'いまの変化でした仕事（面積）', type: 'check', value: true, group: '表示' },
  ],
  actions: [{ label: '集計を0に戻す', run: s => { s.W = 0; s.Q = 0; s.T0 = s.T; s.path = [{ V: s.V, p: s.p, k: s.k }]; } }],
  graph: { x: 't', y: 'T' },
  init() { const T = 300, V = 24.9e-3; return { T, V, p: RGAS * T / V, W: 0, Q: 0, T0: T, path: [{ V, p: RGAS * T / V, k: 'start' }], k: 'ip', lim: '' }; },
  update(s, p, dt) {
    const Cv = 1.5 * RGAS, Cp = 2.5 * RGAS, g = 5 / 3;
    let dQ = 0, dW = 0;
    s.lim = '';
    const Vmin = 5e-3, Vmax = 80e-3;
    if (p.proc === 'iv') { const dT = p.heat * dt / Cv; const nT = clamp(s.T + dT, 50, 2000); dQ = Cv * (nT - s.T); s.T = nT; }
    else if (p.proc === 'ip') {
      let dT = p.heat * dt / Cp; let nT = clamp(s.T + dT, 50, 2000);
      let nV = RGAS * nT / s.p; if (nV > Vmax || nV < Vmin) { nV = clamp(nV, Vmin, Vmax); nT = s.p * nV / RGAS; s.lim = '体積の限界です'; }
      dQ = Cp * (nT - s.T); dW = s.p * (nV - s.V); s.T = nT; s.V = nV;
    } else if (p.proc === 'it') {
      const nV = clamp(s.V + p.dv * 1e-3 * dt, Vmin, Vmax); if (nV === Vmin || nV === Vmax) s.lim = '体積の限界です';
      dW = RGAS * s.T * Math.log(nV / s.V); dQ = dW; s.V = nV;
    } else {
      const nV = clamp(s.V + p.dv * 1e-3 * dt, Vmin, Vmax); if (nV === Vmin || nV === Vmax) s.lim = '体積の限界です';
      const nT = s.T * Math.pow(s.V / nV, g - 1); dW = -Cv * (nT - s.T); s.T = nT; s.V = nV;
    }
    s.p = RGAS * s.T / s.V;
    s.W += dW; s.Q += dQ; s.k = p.proc;
    const lp = s.path[s.path.length - 1];
    if (Math.abs(lp.V - s.V) > 0.05e-3 || Math.abs(lp.p - s.p) > 500 || lp.k !== s.k) { s.path.push({ V: s.V, p: s.p, k: s.k }); if (s.path.length > 6000) s.path.shift(); }
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h;
    const cx = 34, cw = Math.min(170, W * 0.24), cb = Hh - 64, ctop = 110;
    const frac = (s.V - 0) / 85e-3;
    const pistonY = cb - (cb - ctop) * frac, ph = 16;
    /* 断熱材・水槽（外側） */
    if (p.proc === 'ad') { g.save(); g.beginPath(); g.rect(cx - 22, ctop - 4, 14, cb - ctop + 26); g.rect(cx + cw + 8, ctop - 4, 14, cb - ctop + 26); g.rect(cx - 22, cb + 8, cw + 44, 14); g.fillStyle = Theme.dark ? '#6b6250' : '#efe2b8'; g.fill(); g.clip(); g.strokeStyle = 'rgba(160,130,60,0.45)'; g.lineWidth = 1; for (let y = ctop - 4; y < cb + 24; y += 6) { g.beginPath(); for (let x = cx - 22; x < cx + cw + 22; x += 6) g.lineTo(x, y + ((x / 6) % 2 ? 3 : 0)); g.stroke(); } g.restore(); }
    if (p.proc === 'it') { const wt = cb - (cb - ctop) * 0.5; g.save(); rrPath(g, cx - 18, wt, cw + 36, cb - wt + 14, 6); const wg = g.createLinearGradient(0, wt, 0, cb); wg.addColorStop(0, 'rgba(120,190,240,0.55)'); wg.addColorStop(1, 'rgba(60,130,200,0.6)'); g.fillStyle = wg; g.fill(); g.strokeStyle = 'rgba(70,110,150,0.8)'; g.lineWidth = 1.5; g.stroke(); g.restore();
      g.save(); g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1.2; g.beginPath(); for (let x = cx - 16; x <= cx + cw + 16; x += 3) g.lineTo(x, wt + 2 + Math.sin(x * 0.15 + s.t * 3) * 1.5); g.stroke(); g.restore(); }
    /* 気体（温度で色が変わり、分子が飛びまわる） */
    g.save(); const gg = g.createLinearGradient(0, pistonY, 0, cb); const tc = tempColor(s.T, 150, 900); gg.addColorStop(0, rgba(tc, 0.3)); gg.addColorStop(1, rgba(tc, 0.55)); g.fillStyle = gg; g.fillRect(cx, pistonY, cw, cb - pistonY);
    g.beginPath(); g.rect(cx + 2, pistonY + 2, cw - 4, cb - pistonY - 4); g.clip();
    const spd = Math.sqrt(s.T / 300) * 0.35, H2 = cb - pistonY - 8;
    for (let i = 0; i < 46; i++) { const a = (i * 0.6180339) % 1, b2 = (i * 0.7548776) % 1, vx = (0.5 + ((i * 0.31) % 1)) * spd, vy = (0.5 + ((i * 0.53) % 1)) * spd;
      const tri = u => { const f = ((u % 2) + 2) % 2; return f < 1 ? f : 2 - f; };
      const x = cx + 6 + (cw - 12) * tri(a * 2 + vx * s.t), y = pistonY + 6 + H2 * tri(b2 * 2 + vy * s.t * (cw / Math.max(20, H2)));
      kBall(g, x, y, 3, '#3d6fb5'); }
    g.restore();
    /* 金属のシリンダー */
    const wallW = 8;
    for (const xx of [cx - wallW, cx + cw]) { g.save(); rrPath(g, xx, ctop - 10, wallW, cb - ctop + 10 + wallW, 2); const mg = g.createLinearGradient(xx, 0, xx + wallW, 0); mg.addColorStop(0, '#7d868e'); mg.addColorStop(0.4, '#e3e7ea'); mg.addColorStop(1, '#6b737b'); g.fillStyle = mg; g.fill(); g.restore(); }
    kMetal(g, cx - wallW, cb, cw + 2 * wallW, wallW, '#9aa3ab', { r: 2, vert: false });
    /* ピストン・ロッド */
    kMetal(g, cx + cw / 2 - 5, pistonY - 46, 10, 34, '#a9b2ba', { r: 3 });
    kMetal(g, cx + 1, pistonY - ph, cw - 2, ph, '#8d969f', { r: 3, vert: false });
    for (const yy of [pistonY - ph + 4, pistonY - 5]) D.line(g, cx + 2, yy, cx + cw - 2, yy, '#3a4148', 1.5);
    if (p.proc === 'ip') { for (let k = 0; k < 3; k++) kMetal(g, cx + cw / 2 - 30 + k * 2, pistonY - 46 - (k + 1) * 12, 60 - k * 4, 11, '#5b6670', { r: 3, vert: false }); D.text(g, 'おもり（圧力一定）', cx + cw / 2, pistonY - 46 - 42, { size: 11, align: 'center', weight: 700 }); }
    if (p.proc === 'iv') { for (const xx of [cx - 14, cx + cw + 2]) kMetal(g, xx, pistonY - ph - 6, 12, 6, '#d6493f', { r: 2, vert: false }); D.text(g, 'ピストン固定', cx + cw / 2, pistonY - 54, { size: 11, align: 'center', color: C('q-force'), weight: 700 }); }
    if (p.proc === 'ad') D.text(g, '断熱材（熱が出入りしない）', cx + cw / 2, cb + 30, { size: 11, align: 'center', color: C('ink-2') });
    if (p.proc === 'it') D.text(g, '一定温度の水槽', cx + cw / 2, cb + 32, { size: 11, align: 'center', color: C('ink-2') });
    if ((p.proc === 'iv' || p.proc === 'ip') && Math.abs(p.heat) > 0 && s.lim === '') {
      const hot = p.heat > 0, n = Math.ceil(Math.abs(p.heat) / 120), fb = cb + wallW + 4;
      if (hot) { for (let i = 0; i < n + 1; i++) { const fx = cx + cw * (0.15 + 0.7 * i / Math.max(1, n)), fl = 12 + Math.sin(s.t * 11 + i * 2) * 3;
          g.save(); const fgr = g.createLinearGradient(0, fb + 18, 0, fb + 18 - fl - 8); fgr.addColorStop(0, '#3a7bff'); fgr.addColorStop(0.4, '#ffb347'); fgr.addColorStop(1, 'rgba(255,90,40,0.2)'); g.fillStyle = fgr;
          g.beginPath(); g.moveTo(fx - 5, fb + 18); g.quadraticCurveTo(fx - 6, fb + 8, fx, fb + 18 - fl - 6); g.quadraticCurveTo(fx + 6, fb + 8, fx + 5, fb + 18); g.closePath(); g.fill(); g.restore(); }
        kMetal(g, cx, fb + 18, cw, 6, '#59636c', { r: 2, vert: false }); D.text(g, `加熱 ${Math.abs(p.heat)} W`, cx + cw / 2, fb + 38, { size: 11, align: 'center', color: C('q-heat'), weight: 700 }); }
      else { g.save(); rrPath(g, cx, fb, cw, 14, 4); g.fillStyle = 'rgba(120,190,255,0.8)'; g.fill(); g.restore(); for (let i = 0; i < 5; i++) D.text(g, '❄', cx + cw * (0.1 + 0.2 * i), fb + 11, { size: 10, color: '#ffffff', align: 'center' }); D.text(g, `冷却 ${Math.abs(p.heat)} W`, cx + cw / 2, fb + 30, { size: 11, align: 'center', color: C('q-neg'), weight: 700 }); }
    }
    kLabel(g, `${fmtFix(s.T, 0)} K`, cx + cw / 2, cb - 10, { size: 13, weight: 800, align: 'center', color: '#1b2a3a', bg: 'rgba(255,255,255,0.75)' });
    // p-V 図
    const gx0 = Math.max(cx + cw + 110, W * 0.38), gx1 = W - 24, gy0 = Hh - 46, gy1 = 30;
    let Vm = 40e-3, Pm = 2e5;
    for (const q of s.path) { if (q.V > Vm) Vm = q.V; if (q.p > Pm) Pm = q.p; }
    Vm = niceStep(Vm * 1.1 / 4) * Math.ceil(Vm * 1.1 / niceStep(Vm * 1.1 / 4)); Pm = niceStep(Pm * 1.1 / 4) * Math.ceil(Pm * 1.1 / niceStep(Pm * 1.1 / 4));
    const X = V => gx0 + (gx1 - gx0) * V / Vm, Y = pp => gy0 - (gy0 - gy1) * pp / Pm;
    D.rect(g, gx0, gy1, gx1 - gx0, gy0 - gy1, rgba(C('sheet'), 0.9), C('rule'));
    const tvx = niceTicks(0, Vm * 1000, 5), tvy = niceTicks(0, Pm / 1e5, 5);
    for (const t of tvx.ticks) { D.line(g, X(t / 1000), gy0, X(t / 1000), gy1, C('grid')); D.text(g, tickLabel(t, tvx.step), X(t / 1000), gy0 + 14, { size: 10.5, align: 'center', color: C('ink-2') }); }
    for (const t of tvy.ticks) { D.line(g, gx0, Y(t * 1e5), gx1, Y(t * 1e5), C('grid')); D.text(g, tickLabel(t, tvy.step), gx0 - 6, Y(t * 1e5) + 4, { size: 10.5, align: 'right', color: C('ink-2') }); }
    D.line(g, gx0, gy0, gx1, gy0, C('ink-2')); D.line(g, gx0, gy0, gx0, gy1, C('ink-2'));
    D.sym(g, 'p', gx0 - 40, gy1 - 6, { size: 14 }); D.text(g, '〔×10⁵ Pa〕', gx0 - 30, gy1 - 6, { size: 10.5, color: C('ink-2') });
    D.sym(g, 'V', gx1 - 40, gy0 + 32, { size: 14 }); D.text(g, '〔L〕', gx1 - 28, gy0 + 32, { size: 10.5, color: C('ink-2') });
    g.save(); g.beginPath(); g.rect(gx0, gy1, gx1 - gx0, gy0 - gy1); g.clip();
    if (p.iso) {
      g.strokeStyle = rgba(C('ink-3'), 0.6); g.setLineDash([3, 4]); g.lineWidth = 1;
      for (let T = 100; T <= 2000; T += 100) { g.beginPath(); for (let i = 1; i <= 80; i++) { const V = Vm * i / 80; const pp = RGAS * T / V; i > 1 ? g.lineTo(X(V), Y(pp)) : g.moveTo(X(V), Y(pp)); } g.stroke(); }
      g.setLineDash([]);
    }
    if (p.area) {
      let i = s.path.length - 1; while (i > 0 && s.path[i - 1].k === s.k) i--;
      const seg = s.path.slice(i);
      if (seg.length > 1 && s.k !== 'iv') { const pts = seg.map(q => [X(q.V), Y(q.p)]); pts.push([X(seg[seg.length - 1].V), gy0], [X(seg[0].V), gy0]); D.poly(g, pts, null, 1, true, rgba(C(PROC_COLOR[s.k]), 0.15)); }
    }
    g.lineWidth = 2.2;
    for (let i = 1; i < s.path.length; i++) { const a = s.path[i - 1], b = s.path[i]; g.strokeStyle = C(PROC_COLOR[b.k] || 'ink'); g.beginPath(); g.moveTo(X(a.V), Y(a.p)); g.lineTo(X(b.V), Y(b.p)); g.stroke(); }
    g.restore();
    D.circle(g, X(s.V), Y(s.p), 5, C('ink'));
    let ly = gy1 + 14;
    for (const [k, nm] of Object.entries(PROC)) { D.line(g, gx1 - 96, ly - 4, gx1 - 76, ly - 4, C(PROC_COLOR[k]), 2.2); D.text(g, nm, gx1 - 70, ly, { size: 11, color: C('ink-2') }); ly += 16; }
    if (s.lim) D.text(g, s.lim, gx0 + 8, gy1 + 16, { size: 12, color: C('q-force') });
  },
  readouts(s) {
    const dU = 1.5 * RGAS * (s.T - s.T0);
    return [
      { label: '圧力', sym: 'p', v: s.p / 1e5, unit: '×10⁵ Pa', digits: 3 },
      { label: '体積', sym: 'V', v: s.V * 1000, unit: 'L', digits: 2 },
      { label: '温度', sym: 'T', v: s.T, unit: 'K', digits: 1 },
      { label: '吸収した熱の合計', sym: 'Q', v: s.Q, unit: 'J', sig: 4 },
      { label: '気体がした仕事の合計', sym: 'W', v: s.W, unit: 'J', sig: 4 },
      { label: '内部エネルギーの変化', sym: 'ΔU', v: dU, unit: 'J', sig: 4 },
      /* 断熱変化などで 0 になるはずの値に残る計算の端数（10⁻¹³ J など。ΔU や W の 10⁻⁹ 倍より小さい）は 0 と表示する */
      { label: 'ΔU ＋ W', v: Math.abs(dU + s.W) < 1e-9 * Math.max(1, Math.abs(dU), Math.abs(s.W), Math.abs(s.Q)) ? 0 : dU + s.W, unit: 'J', sig: 4 },
    ];
  },
  readNote: '熱力学第一法則では、吸収した熱 Q ＝ ΔU ＋ W になります。',
  series: [
    { key: 'T', label: '温度', sym: 'T', unit: 'K', color: 'q-heat', get: s => s.T },
    { key: 'p', label: '圧力', sym: 'p', unit: '×10⁵ Pa', get: s => s.p / 1e5 },
    { key: 'V', label: '体積', sym: 'V', unit: 'L', get: s => s.V * 1000 },
    { key: 'Q', label: '吸収した熱', sym: 'Q', unit: 'J', color: 'q-heat', get: s => s.Q },
    { key: 'W', label: '気体がした仕事', sym: 'W', unit: 'J', get: s => s.W },
  ],
});

