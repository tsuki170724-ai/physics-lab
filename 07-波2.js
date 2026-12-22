'use strict';
/* ============================================================
   波（続き）
   ============================================================ */

/* ---------- W-03 弦の振動（メルデの実験） ---------- */
defineSim({
  id: 'W-03', title: '弦の振動',
  lead: 'おんさ式の振動子で弦を振動させ、滑車の先につるしたおもりで張力をかけます（メルデの実験）。おもりや長さを変えて、弦に定常波ができる条件を探してください。縦方向は 5 倍に拡大しています。',
  speeds: [1],
  params: [
    { key: 'f', label: '振動子の振動数', sym: 'f', unit: 'Hz', min: 20, max: 200, step: 1, value: 100 },
    { key: 'M', label: 'おもりの質量', sym: 'M', unit: 'kg', min: 0.02, max: 4, step: 0.01, value: 0.45 },
    { key: 'L', label: '振動子から滑車までの長さ', sym: 'L', unit: 'm', min: 0.3, max: 1.5, step: 0.01, value: 1.0 },
    { key: 'mu', label: '弦の線密度', sym: 'ρ', unit: 'g/m', min: 0.5, max: 5, step: 0.1, value: 1.0 },
    { key: 'ans', label: '波の速さと波長の計算値を表示', type: 'check', value: false, group: '表示' },
  ],
  graph: { x: 'T', y: 'A' },
  init() { return {}; },
  update() {},
  draw(g, s, p, st) {
    st.fit(-0.42, 1.75, -0.55, 0.25, { l: 16, r: 16, t: 30, b: 16 });
    st.paper(); st.cellNote();
    const w = w3Wave(p), Om = TAU * 1.2 * s.t;
    const x0 = st.X(0), x1 = st.X(p.L), y0 = st.Y(0), N = 240;
    /* 机 */
    const ty = y0 + 52;
    g.save(); rrPath(g, x0 - 70, ty, x1 + 30 - (x0 - 70), 12, 3); const tg = g.createLinearGradient(0, ty, 0, ty + 12); tg.addColorStop(0, '#e2bf8e'); tg.addColorStop(1, '#a87a46'); g.fillStyle = tg; g.fill(); g.restore();
    /* 振動子（電磁石で板ばねをふるわせる） */
    kBox(g, x0 - 64, y0 - 14, 46, ty - y0 + 14, '#4a5560', { r: 6 });
    D.text(g, `${p.f} Hz`, x0 - 41, y0 + 22, { size: 11, align: 'center', weight: 700, color: '#e8eef6' });
    const vib = Math.sin(TAU * 1.2 * s.t * 8) * 1.5;
    kMetal(g, x0 - 18, y0 - 3 + vib, 18, 6, '#c9d0d6', { r: 2, vert: false });
    D.circle(g, x0 - 41, y0 + 2, 4, Math.sin(s.t * 20) > 0 ? '#ff5a5a' : '#7a2a2a');
    /* 滑車（机の端）とおもり */
    D.line(g, x1 + 8, y0 + 8, x1 + 8, ty, '#7a828a', 3);
    g.save(); g.translate(x1 + 8, y0 + 8); g.rotate(s.t); D.circle(g, 0, 0, 10, '#d9dde1', '#4b535a', 1.4); for (let k = 0; k < 3; k++) { const a = k * TAU / 3; D.line(g, 0, 0, Math.cos(a) * 8, Math.sin(a) * 8, '#4b535a', 1.4); } g.restore();
    D.circle(g, x1 + 8, y0 + 8, 2.5, '#4b535a');
    const wy = st.Y(-0.42);
    D.line(g, x1 + 18, y0 + 8, x1 + 18, wy, '#6b5a3a', 1.2);
    const nW = Math.max(1, Math.min(6, Math.round(p.M / 0.1)));
    for (let k = 0; k < nW; k++) kMetal(g, x1 + 4, wy + 4 + k * 7, 28, 6, '#5b6670', { r: 2, vert: false });
    D.line(g, x1 + 18, wy, x1 + 18, wy + 4, '#6b5a3a', 1.2);
    D.text(g, `${fmt(p.M, 2)} kg`, x1 + 38, wy + 4 + nW * 3.5 + 4, { size: 11, weight: 700 });
    /* 弦のふれ幅（残像のように淡くぬる）と、いまの弦 */
    const env = []; for (let i = 0; i <= N; i++) { const x = p.L * i / N, c = w.amp(x); env.push([st.X(x), Math.min(st.L(0.18), st.L(Math.hypot(c.re, c.im) * 5))]); }
    g.save(); g.beginPath(); env.forEach(([X, a], i) => (i ? g.lineTo(X, y0 - a) : g.moveTo(X, y0 - a))); for (let i = env.length - 1; i >= 0; i--) g.lineTo(env[i][0], y0 + env[i][1]); g.closePath();
    const eg = g.createLinearGradient(0, y0 - st.L(0.18), 0, y0 + st.L(0.18)); eg.addColorStop(0, rgba('#7fa8e8', 0.08)); eg.addColorStop(0.5, rgba('#7fa8e8', 0.35)); eg.addColorStop(1, rgba('#7fa8e8', 0.08)); g.fillStyle = eg; g.fill(); g.restore();
    g.save(); g.lineCap = 'round';
    for (const [lw, col] of [[3.4, 'rgba(0,0,0,0.15)'], [2, '#c0392b']]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath();
      for (let i = 0; i <= N; i++) { const x = p.L * i / N, c = w.amp(x), y = (c.re * Math.cos(Om) - c.im * Math.sin(Om)) * 5; const X = st.X(x), Y = st.Y(clamp(y, -0.18, 0.18)) + (lw > 3 ? 1.5 : 0); i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke(); }
    g.restore();
    /* 定常波のときは、節と腹に印 */
    { const nn = 2 * p.L / w.lam, m = Math.round(nn);
      if (Math.abs(nn - m) < 0.06 && m >= 1) for (let k = 0; k <= m; k++) { const X = st.X(p.L * k / m); D.circle(g, X, y0, 4, C('sheet'), '#2f6fd8', 1.6); if (k < m) { const Xa = st.X(p.L * (k + 0.5) / m); D.text(g, '腹', Xa, y0 - Math.min(st.L(0.18), 40) - 8, { size: 10.5, align: 'center', color: '#c0392b', weight: 700 }); } D.text(g, '節', X, y0 + 20, { size: 10.5, align: 'center', color: '#2f6fd8', weight: 700 }); } }
    /* 長さ L */
    D.line(g, x0, ty - 10, x1, ty - 10, C('ink-2'), 1); D.line(g, x0, ty - 14, x0, ty - 6, C('ink-2'), 1); D.line(g, x1, ty - 14, x1, ty - 6, C('ink-2'), 1);
    kLabel(g, `L ＝ ${fmt(p.L, 3)} m`, (x0 + x1) / 2, ty - 6, { size: 11, align: 'center', color: C('ink') });
    const n = 2 * p.L / w.lam;
    if (Math.abs(n - Math.round(n)) < 0.06 && Math.round(n) >= 1) nvChip(g, 14, 24, `腹が ${Math.round(n)} 個の定常波`, '#2f9e44', { size: 12.5 });
  },
  readouts(s, p) {
    const w = w3Wave(p), T = p.M * 9.8;
    const out = [
      { label: '弦の張力 Mg', sym: 'S', v: T, unit: 'N', sig: 3 },
      { label: '腹での振幅', sym: 'A', v: w.Amax * 1000, unit: 'mm', sig: 3 },
      { label: '長さ ÷ 半波長（腹の数の目安）', v: 2 * p.L / w.lam, digits: 2 },
    ];
    if (p.ans) out.push({ label: '波の速さ √(S／ρ)', sym: 'v', v: w.v, unit: 'm/s', sig: 3 }, { label: '波長 v／f', sym: 'λ', v: w.lam, unit: 'm', sig: 3 });
    return out;
  },
  series: [
    { key: 'T', label: '弦の張力', sym: 'S', unit: 'N', get: (s, p) => p.M * 9.8 },
    { key: 'A', label: '腹での振幅', sym: 'A', unit: 'mm', get: (s, p) => w3Wave(p).Amax * 1000 },
    { key: 'f', label: '振動数', sym: 'f', unit: 'Hz', get: (s, p) => p.f },
  ],
});
/* 一端を振幅 a0 で振動させ、他端を固定した弦の定常状態（減衰を少し入れた複素波数） */
function w3Wave(p) {
  const T = p.M * 9.8, mu = p.mu / 1000, v = Math.sqrt(T / mu), lam = v / p.f, k = TAU / lam, kap = 0.012 * k + 0.03, a0 = 0.0008;
  const sinc = (re, im) => ({ re: Math.sin(re) * Math.cosh(im), im: Math.cos(re) * Math.sinh(im) });
  const den = sinc(k * p.L, -kap * p.L), dd = den.re * den.re + den.im * den.im;
  const amp = x => { const nu = sinc(k * (p.L - x), -kap * (p.L - x)); return { re: a0 * (nu.re * den.re + nu.im * den.im) / dd, im: a0 * (nu.im * den.re - nu.re * den.im) / dd }; };
  let Amax = 0; for (let i = 0; i <= 120; i++) { const c = amp(p.L * i / 120); Amax = Math.max(Amax, Math.hypot(c.re, c.im)); }
  return { v, lam, amp, Amax };
}

/* ---------- W-04 気柱の共鳴 ---------- */
defineSim({
  id: 'W-04', title: '気柱の共鳴',
  lead: 'ガラス管の中の水面を上下させ、おんさの音が大きく響く（共鳴する）位置を探します。1回目と2回目の共鳴の位置の差は半波長です。水面はドラッグでも動かせます。',
  worldUnit: 'cm', speeds: [1],
  params: [
    { key: 'f', label: 'おんさの振動数', type: 'select', value: 440, options: [{ label: '256 Hz', value: 256 }, { label: '384 Hz', value: 384 }, { label: '440 Hz', value: 440 }, { label: '500 Hz', value: 500 }, { label: '512 Hz', value: 512 }] },
    { key: 'L', label: '管口から水面までの長さ', sym: 'l', unit: 'cm', min: 2, max: 100, step: 0.1, value: 10 },
    { key: 'tc', label: '気温', sym: 't', unit: '℃', min: 0, max: 35, step: 1, value: 20 },
    { key: 'env', label: '管の中の空気の振動のようす', type: 'check', value: true, group: '表示' },
  ],
  actions: [
    { label: '音を聞く', run: (s, p) => w4Sound(s, p, true) },
    { label: '音を止める', run: s => w4Sound(s, null, false) },
  ],
  graph: { x: 'L', y: 'A' },
  columns: [
    { key: 'L', label: '水面の位置', sym: 'l', unit: 'cm', get: (s, p) => p.L, digits: 1 },
    { key: 'A', label: '音の大きさ', unit: '%', get: (s, p) => w4Loud(p) * 100, digits: 0 },
  ],
  init(p, r) { const old = r.s; if (old && old.osc) w4Sound(old, null, false); return {}; },
  update(s, p) { if (s.gain) s.gain.gain.value = 0.02 + 0.18 * w4Loud(p); if (s.osc) s.osc.frequency.value = p.f; },
  draw(g, s, p, st) {
    st.fit(-40, 40, -108, 22, { l: 10, r: 10, t: 10, b: 10 });
    st.paper(); st.cellNote();
    const r = 2.0, rv = 4.5, X0 = st.X(-rv), X1 = st.X(rv); // 管の太さは見やすく拡大して描く
    const yw = st.Y(-p.L), yb = st.Y(-104);
    /* スタンド */
    kMetal(g, st.X(-30), st.Y(-104) + 2, st.L(24), 8, '#7d868e', { r: 3, vert: false });
    kMetal(g, st.X(-24), st.Y(4), 6, st.Y(-104) - st.Y(4) + 2, '#9aa3ab', { r: 2 });
    for (const yy of [st.Y(-20), st.Y(-80)]) { kMetal(g, st.X(-24), yy - 4, X0 - st.X(-24) + 3, 8, '#59636c', { r: 2, vert: false }); }
    /* 水だめ（ゴム管でつながっている。上下させると水面が動く） */
    const rx = st.X(26), ry = yw - 10;
    g.save(); g.strokeStyle = '#2b3036'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo((X0 + X1) / 2, yb + 4); g.bezierCurveTo((X0 + X1) / 2, yb + 20, rx, yb + 20, rx, ry + 34); g.stroke(); g.restore();
    kGlass(g, rx - 14, ry - 16, 28, 50, 8); D.rect(g, rx - 12, ry + 10, 24, 22, rgba(C('water'), 0.7)); kGlassShine(g, rx - 14, ry - 16, 28, 50, 8);
    /* 水 */
    g.save(); const wg = g.createLinearGradient(0, yw, 0, yb); wg.addColorStop(0, rgba(C('water'), 0.55)); wg.addColorStop(1, rgba(C('water'), 0.85)); g.fillStyle = wg; g.fillRect(X0, yw, X1 - X0, yb - yw); g.restore();
    D.line(g, X0, yw, X1, yw, '#2f6fd8', 2);
    /* 管の中の空気の振動（ふれ幅） */
    if (p.env) {
      const V = 331.5 + 0.6 * p.tc, lam = V / p.f * 100, k = TAU / lam, d = 0.6 * r;
      const A = w4Loud(p), amp = st.L(3.8) * (0.25 + 0.75 * A), osc = Math.cos(s.t * 14);
      g.save(); g.beginPath();
      for (let i = 0; i <= 120; i++) { const y = -p.L + (p.L + d) * i / 120, e = Math.abs(Math.sin(k * (y + p.L))); const X = st.X(0) + amp * e, Y = st.Y(Math.min(0, y)); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }
      for (let i = 120; i >= 0; i--) { const y = -p.L + (p.L + d) * i / 120, e = Math.abs(Math.sin(k * (y + p.L))); g.lineTo(st.X(0) - amp * e, st.Y(Math.min(0, y))); }
      g.closePath(); g.fillStyle = rgba(C('q-vel'), 0.14); g.fill(); g.strokeStyle = C('q-vel'); g.lineWidth = 1.4; g.stroke(); g.restore();
      /* 空気の粒（横に並べた点が上下に振動して見える） */
      for (let i = 0; i < 18; i++) { const y = -p.L * (i + 0.5) / 18, e = Math.sin(k * (y + p.L)); const dy = st.L(1.2) * (0.3 + A) * e * osc; D.circle(g, st.X(0), st.Y(y) + dy, 2, rgba(C('ink-2'), 0.7)); }
    }
    /* ガラス管 */
    kGlass(g, X0 - 4, st.Y(0) - 2, X1 - X0 + 8, yb - st.Y(0) + 6, 4, { fill: 'rgba(220,238,250,0.25)' });
    kGlassShine(g, X0 - 4, st.Y(0) - 2, X1 - X0 + 8, yb - st.Y(0) + 6, 4);
    for (let d = 0; d <= 100; d += 2) { const y = st.Y(-d); D.line(g, X1 + 4, y, X1 + 4 + (d % 10 ? 4 : 9), y, C('ink-2')); if (d % 10 === 0) D.text(g, `${d}`, X1 + 16, y + 4, { size: 10, color: C('ink-2'), bg: rgba(C('sheet'), 0.8) }); }   /* ゴム管と重なっても読めるように */
    D.text(g, '〔cm〕', X1 + 16, st.Y(4), { size: 10, color: C('ink-2') });
    /* おんさ（管口の上でふるえる） */
    const fx = st.X(-11), fy = st.Y(9), A = w4Loud(p), vib = Math.sin(s.t * 60) * 1.5;
    g.save(); g.lineCap = 'round'; g.strokeStyle = '#8d969f'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(fx - 8 - vib, fy - 40); g.lineTo(fx - 8, fy); g.quadraticCurveTo(fx, fy + 10, fx + 8, fy); g.lineTo(fx + 8 + vib, fy - 40); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 1.5; g.stroke();
    g.strokeStyle = '#5b636b'; g.lineWidth = 5; g.beginPath(); g.moveTo(fx, fy + 6); g.lineTo(fx, fy + 24); g.stroke(); g.restore();
    for (let i = 0; i < 3; i++) { const k = (s.t * 1.2 + i / 3) % 1; g.save(); g.strokeStyle = rgba(C('q-vel'), (1 - k) * (0.3 + 0.6 * A)); g.lineWidth = 1.5; g.beginPath(); g.arc(fx + 12, fy - 14, 10 + k * 40, -0.6, 0.6); g.stroke(); g.restore(); }
    D.text(g, `おんさ ${p.f} Hz`, fx - 16, fy - 18, { size: 11, color: C('ink-2'), weight: 700, align: 'right' });
    /* 音の大きさ */
    const mx = st.X(-38), my0 = st.Y(-10), mh = st.L(50);
    g.save(); rrPath(g, mx, my0, 18, mh, 8); g.fillStyle = rgba(C('ink-3'), 0.15); g.fill(); g.strokeStyle = rgba(C('ink-3'), 0.6); g.lineWidth = 1; g.stroke();
    if (A > 0.005) { rrPath(g, mx, my0 + mh * (1 - A), 18, mh * A, 8); const mg = g.createLinearGradient(0, my0 + mh, 0, my0); mg.addColorStop(0, '#2e9e4f'); mg.addColorStop(0.6, '#f5a623'); mg.addColorStop(1, '#e5484d'); g.fillStyle = mg; g.fill(); } g.restore();
    if (A > 0.8) kGlow(g, mx + 9, my0 + mh * (1 - A), 18, '#ff7a2e', 0.6);
    D.text(g, '音の大きさ', mx + 9, my0 - 8, { size: 11, align: 'center', color: C('ink-2') });
    D.text(g, `${fmtFix(A * 100, 0)} %`, mx + 9, my0 + mh + 16, { size: 12, align: 'center', weight: 700 });
    if (A > 0.8) kLabel(g, '共鳴！', mx + 9, my0 + mh + 34, { size: 13, align: 'center', weight: 800, color: '#e5484d' });
    /* 「音の大きさ」の文字・％の文字と同じ高さになるときは、少し下にずらす */
    { let ly = st.Y(-p.L) + 4; for (const yy of [my0 - 8, my0 + mh + 16, my0 + mh + 34]) if (Math.abs(ly - yy) < 15) ly = yy + 17;
      kLabel(g, '水面をドラッグ →', X0 - 10, ly, { size: 11, color: C('ink-2'), align: 'right' }); }
    if (s.osc) D.text(g, '音を鳴らしています', 14, 22, { size: 12, color: C('q-force') });
  },
  pointer: {
    hover(s, p, w, r) { return Math.abs(w.py - r.stage.Y(-p.L)) < 10 && Math.abs(w.x) < 10 ? 'ns-resize' : ''; },
    down(s, p, w, r) { return Math.abs(w.py - r.stage.Y(-p.L)) < 14 && Math.abs(w.x) < 12; },
    move(s, p, w, r) { r.setParamValue('L', Math.round(clamp(-w.y, 2, 100) * 10) / 10); },
  },
  readouts(s, p) {
    return [
      { label: '管口から水面まで', sym: 'l', v: p.L, unit: 'cm', digits: 1 },
      { label: '音の大きさ', v: w4Loud(p) * 100, unit: '%', digits: 0 },
    ];
  },
  readNote: '管口のすぐ外に腹ができるため、1回目の共鳴の長さは λ/4 より少し短くなります（開口端補正）。',
  series: [
    { key: 'L', label: '水面の位置', sym: 'l', unit: 'cm', get: (s, p) => p.L },
    { key: 'A', label: '音の大きさ', sym: 'A', unit: '%', get: (s, p) => w4Loud(p) * 100 },
  ],
  destroy(s) { w4Sound(s, null, false); },
});
function w4Loud(p) {
  const V = 331.5 + 0.6 * p.tc, lam = V / p.f * 100, k = TAU / lam, d = 1.2;
  const c = Math.cos(k * (p.L + d)), e = 0.06;
  return clamp(e / Math.sqrt(c * c + e * e), 0, 1);
}
function w4Sound(s, p, on) {
  if (s.osc) { try { s.osc.stop(); s.gain.disconnect(); } catch (e) { /* noop */ } s.osc = null; s.gain = null; }
  if (!on) return;
  const ac = audioCtx(); if (!ac) return;
  if (ac.state === 'suspended') ac.resume();
  const gain = ac.createGain(); gain.gain.value = 0.05; gain.connect(ac.destination);
  const o = ac.createOscillator(); o.frequency.value = p.f; o.connect(gain); o.start();
  s.osc = o; s.gain = gain;
}

