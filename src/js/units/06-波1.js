'use strict';
/* ============================================================
   波
   ============================================================ */

/* 等高線（マーチングスクエア）。grid[j*nx+i] の値が level を横切る線分を cb(x1,y1,x2,y2) で返す */
function contour(grid, nx, ny, level, cb) {
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = grid[j * nx + i] - level, b = grid[j * nx + i + 1] - level, c = grid[(j + 1) * nx + i + 1] - level, d = grid[(j + 1) * nx + i] - level;
    if (!Number.isFinite(a + b + c + d)) continue;
    const idx = (a > 0 ? 8 : 0) | (b > 0 ? 4 : 0) | (c > 0 ? 2 : 0) | (d > 0 ? 1 : 0);
    if (idx === 0 || idx === 15) continue;
    const e = [];
    if ((a > 0) !== (b > 0)) e.push([i + a / (a - b), j]);
    if ((b > 0) !== (c > 0)) e.push([i + 1, j + b / (b - c)]);
    if ((d > 0) !== (c > 0)) e.push([i + d / (d - c), j + 1]);
    if ((a > 0) !== (d > 0)) e.push([i, j + a / (a - d)]);
    if (e.length === 2) cb(e[0][0], e[0][1], e[1][0], e[1][1]);
    else if (e.length === 4) { cb(e[0][0], e[0][1], e[1][0], e[1][1]); cb(e[2][0], e[2][1], e[3][0], e[3][1]); }
  }
}

/* ---------- W-01 波の表し方（W-02 も兼ねる） ---------- */
defineSim({
  id: 'W-01', title: '波の表し方',
  lead: '左端の波源を振動させ、ひもを伝わる波を見ます。観測点 P はドラッグで動かせます。ものさしで波長を測り、v ＝ fλ を確かめてください。',
  dt: 1 / 300, maxSteps: 2000,
  params: [
    { key: 'src', label: '波源の動き', type: 'seg', value: 'cont', reset: true, options: [{ label: '振動を続ける', value: 'cont' }, { label: 'パルスを1回', value: 'pulse' }] },
    { key: 'kind', label: '波の種類', type: 'seg', value: 'trans', options: [{ label: '横波', value: 'trans' }, { label: '縦波', value: 'long' }] },
    { key: 'end', label: '右端', type: 'seg', value: 'open', reset: true, options: [{ label: '固定端', value: 'fixed' }, { label: '自由端', value: 'free' }, { label: '反射しない', value: 'open' }] },
    { key: 'A', label: '振幅', sym: 'A', unit: 'm', min: 0.02, max: 0.25, step: 0.01, value: 0.12 },
    { key: 'f', label: '振動数', sym: 'f', unit: 'Hz', min: 0.2, max: 3, step: 0.05, value: 1 },
    { key: 'v', label: '波の速さ', sym: 'v', unit: 'm/s', min: 0.4, max: 2, step: 0.05, value: 1, reset: true },
    { key: 'dots', label: '媒質の点', type: 'check', value: true, group: '表示' },
    { key: 'wave', label: '波形の線', type: 'check', value: true, group: '表示' },
    { key: 'ans', label: '波長の計算値 v／f を表示', type: 'check', value: false, group: '表示' },
  ],
  actions: [{ label: 'パルスを送る', run: (s, p, r) => { s.pulseT = s.t; r.setPlaying(true); } }],
  graph: { x: 't', y: 'yP' },
  init(p) {
    const N = 241, L = 6;
    return { N, L, dx: L / (N - 1), y: new Float64Array(N), yo: new Float64Array(N), xP: 2, pulseT: p.src === 'pulse' ? 0 : -1, phase: 0 };
  },
  update(s, p, dt) {
    const N = s.N, r = p.v * dt / s.dx, r2 = r * r;
    const y = s.y, yo = s.yo, yn = new Float64Array(N);
    for (let i = 1; i < N - 1; i++) yn[i] = 2 * y[i] - yo[i] + r2 * (y[i + 1] - 2 * y[i] + y[i - 1]);
    s.phase += TAU * p.f * dt;
    if (p.src === 'cont') yn[0] = p.A * Math.sin(s.phase);
    else { const tau = 0.5 / p.f, tt = s.t + dt - s.pulseT; yn[0] = s.pulseT >= 0 && tt > 0 && tt < tau ? p.A * Math.sin(Math.PI * tt / tau) : 0; }
    if (p.end === 'fixed') yn[N - 1] = 0;
    else if (p.end === 'free') yn[N - 1] = 2 * y[N - 1] - yo[N - 1] + 2 * r2 * (y[N - 2] - y[N - 1]);
    else yn[N - 1] = y[N - 2] + (r - 1) / (r + 1) * (yn[N - 2] - y[N - 1]);
    s.yo = y; s.y = yn;
  },
  draw(g, s, p, st) {
    st.fit(-0.2, s.L + 0.2, -0.75, 0.6, { l: 16, r: 16, t: 26, b: 20 });
    st.paper(); st.cellNote();
    const N = s.N, long = p.kind === 'long';
    const y0 = long ? st.Y(0.3) : st.Y(0);
    D.line(g, st.X(0), y0, st.X(s.L), y0, C('ink-3'), 1, [4, 4]);
    D.rect(g, st.X(0) - 14, y0 - 30, 10, 60, C('ink-3'));
    D.text(g, '波源', st.X(0) - 18, y0 - 36, { size: 11, color: C('ink-2') });
    if (p.end === 'fixed') D.hatch(g, st.X(s.L) + 3, y0 - 40, st.X(s.L) + 3, y0 + 40, -1);
    else if (p.end === 'free') { D.line(g, st.X(s.L) + 4, y0 - 40, st.X(s.L) + 4, y0 + 40, C('ink-2'), 2); D.text(g, '自由端（輪が棒に沿って動く）', st.X(s.L) - 4, y0 - 46, { size: 11, align: 'right', color: C('ink-2') }); }
    else D.text(g, '先は無限に続くとみなす', st.X(s.L) - 4, y0 - 46, { size: 11, align: 'right', color: C('ink-2') });
    const iP = Math.round(s.xP / s.dx);
    if (!long) {
      if (p.wave) { g.save(); g.strokeStyle = C('ink'); g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i < N; i++) { const X = st.X(i * s.dx), Y = st.Y(s.y[i]); i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke(); g.restore(); }
      if (p.dots) for (let i = 0; i < N; i += 4) D.circle(g, st.X(i * s.dx), st.Y(s.y[i]), 3, C('ink-2'));
    } else {
      for (let i = 0; i < N; i += 2) {
        const xx = st.X(i * s.dx + s.y[i]);
        D.line(g, xx, y0 - 22, xx, y0 + 22, rgba(C('ink'), 0.55), 1);
      }
      if (p.dots) for (let i = 0; i < N; i += 8) D.circle(g, st.X(i * s.dx + s.y[i]), y0, 3.2, C('ink'));
      const by = st.Y(-0.4);
      D.line(g, st.X(0), by, st.X(s.L), by, C('ink-3'), 1, [4, 4]);
      D.text(g, '横波のように表したもの（右向きの変位を上向きに描く）', st.X(0), st.Y(-0.12), { size: 11, color: C('ink-2') });
      if (p.wave) { g.save(); g.strokeStyle = C('ink'); g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i < N; i++) { const X = st.X(i * s.dx), Y = by - st.L(s.y[i]); i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke(); g.restore(); }
    }
    const px = long ? st.X(s.xP + s.y[iP]) : st.X(s.xP), py = long ? y0 : st.Y(s.y[iP]);
    D.circle(g, px, py, 6, C('q-force'));
    D.text(g, 'P', px + 8, py - 8, { size: 13, weight: 700, color: C('q-force') });
    D.line(g, st.X(s.xP), st.Y(0.55), st.X(s.xP), st.Y(-0.7), rgba(C('q-force'), 0.4), 1, [2, 3]);
  },
  pointer: {
    hover(s, p, w, r) { return Math.abs(w.px - r.stage.X(s.xP)) < 10 ? 'ew-resize' : ''; },
    down(s, p, w, r) { return Math.abs(w.px - r.stage.X(s.xP)) < 14; },
    move(s, p, w) { s.xP = clamp(Math.round(w.x / s.dx) * s.dx, 0, s.L); },
  },
  readouts(s, p) {
    const iP = Math.round(s.xP / s.dx);
    const out = [
      { label: '振動数', sym: 'f', v: p.f, unit: 'Hz', digits: 2 },
      { label: '周期', sym: 'T', v: 1 / p.f, unit: 's', digits: 2 },
      { label: '観測点 P の位置', sym: 'x_P', v: s.xP, unit: 'm', digits: 2 },
      { label: '観測点 P の変位', sym: 'y_P', v: s.y[iP], unit: 'm', digits: 3 },
    ];
    if (p.ans) out.push({ label: '波長 v／f', sym: 'λ', v: p.v / p.f, unit: 'm', digits: 2 });
    return out;
  },
  series: [{ key: 'yP', label: 'P の変位', sym: 'y_P', unit: 'm', get: s => s.y[Math.round(s.xP / s.dx)] }],
});

/* ---------- W-05 うなり ---------- */
let AUDIO = null;
function audioCtx() {
  if (!AUDIO) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; AUDIO = new AC(); }
  return AUDIO;
}
defineSim({
  id: 'W-05', title: 'うなり',
  lead: '2つの音の振動数を少しだけずらすと、音が大きくなったり小さくなったりをくり返します。「音を鳴らす」で実際の音も聞けます（音量に注意）。',
  speeds: [1], tools: ['watch'],
  params: [
    { key: 'f1', label: '音1の振動数', sym: 'f_1', unit: 'Hz', min: 400, max: 480, step: 0.5, value: 440 },
    { key: 'f2', label: '音2の振動数', sym: 'f_2', unit: 'Hz', min: 400, max: 480, step: 0.5, value: 442 },
    { key: 'ans', label: 'うなりの振動数の計算値を表示', type: 'check', value: false, group: '表示' },
  ],
  actions: [
    { label: '音を鳴らす', run: (s, p) => beatSound(s, p, true) },
    { label: '音を止める', run: s => beatSound(s, null, false) },
  ],
  graph: { x: 't', y: 'env' },
  init(p, r) { const old = r.s; if (old && old.osc) beatSound(old, null, false); return { osc: null }; },
  update() {},
  onParam(key, s, p) { if (s.osc) { s.osc[0].frequency.value = p.f1; s.osc[1].frequency.value = p.f2; } },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h;
    const L = 40, R = W - 24;
    const rows = [Hh * 0.18, Hh * 0.38, Hh * 0.72];
    const amp = Math.min(Hh * 0.07, 40);
    D.text(g, '音1と音2（拡大：横幅 10 ms）', L, rows[0] - amp - 10, { size: 11.5, color: C('ink-2') });
    D.text(g, '重ね合わせた音（横幅 2 秒）', L, rows[2] - amp * 2.2 - 12, { size: 11.5, color: C('ink-2') });
    const t0 = s.t;
    const span1 = 0.01;
    for (const [k, f, yy, col] of [[0, p.f1, rows[0], C('q-vel')], [1, p.f2, rows[1], C('q-pot')]]) {
      D.line(g, L, yy, R, yy, C('grid-major'));
      g.save(); g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath();
      for (let i = 0; i <= 400; i++) { const tt = t0 + span1 * i / 400; const X = L + (R - L) * i / 400, Y = yy - amp * Math.sin(TAU * f * tt); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }
      g.stroke(); g.restore();
      void k;
    }
    const yy = rows[2], span2 = 2, df = Math.abs(p.f1 - p.f2);
    D.line(g, L, yy, R, yy, C('grid-major'));
    g.save(); g.fillStyle = rgba(C('ink'), 0.35); g.beginPath();
    const n = Math.floor(R - L);
    const upper = [], lower = [];
    for (let i = 0; i <= n; i++) {
      const tt = t0 - span2 + span2 * i / n;
      const e = 2 * Math.abs(Math.cos(Math.PI * df * tt));
      upper.push([L + i, yy - amp * e]); lower.push([L + i, yy + amp * e]);
    }
    g.moveTo(upper[0][0], upper[0][1]); for (const q of upper) g.lineTo(q[0], q[1]); for (let i = lower.length - 1; i >= 0; i--) g.lineTo(lower[i][0], lower[i][1]); g.closePath(); g.fill();
    g.strokeStyle = C('ink'); g.lineWidth = 1.2; g.beginPath(); upper.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke();
    g.beginPath(); lower.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); g.restore();
    D.line(g, R, yy - amp * 2.3, R, yy + amp * 2.3, C('q-force'), 1.5);
    D.text(g, 'いま', R - 4, yy - amp * 2.3 + 10, { size: 11, align: 'right', color: C('q-force'), bg: rgba(C('sheet'), 0.8) });
    for (let k = 0; k <= 4; k++) { const X = L + (R - L) * k / 4; D.line(g, X, yy + amp * 2.3, X, yy + amp * 2.3 + 5, C('ink-2')); D.text(g, `${fmtFix(-2 + k * 0.5, 1)} s`, X, yy + amp * 2.3 + 18, { size: 10.5, align: 'center', color: C('ink-2') }); }
    const e = Math.abs(Math.cos(Math.PI * df * t0));
    D.circle(g, R - 90, rows[2] - amp * 2.2 - 16, 9, rgba(C('q-heat'), 0.15 + 0.85 * e * e), C('ink-2'));
    D.text(g, 'いまの音の大きさ', R - 76, rows[2] - amp * 2.2 - 12, { size: 11, color: C('ink-2') });
    if (s.osc) D.text(g, '音を鳴らしています', R, 22, { size: 12, align: 'right', color: C('q-force') });
  },
  readouts(s, p) {
    const df = Math.abs(p.f1 - p.f2);
    const out = [
      { label: '音1の振動数', sym: 'f_1', v: p.f1, unit: 'Hz', digits: 1 },
      { label: '音2の振動数', sym: 'f_2', v: p.f2, unit: 'Hz', digits: 1 },
      { label: 'これまでのうなりの回数', sym: 'n', v: Math.floor(df * s.t + 1e-9), unit: '回', digits: 0 },
    ];
    if (p.ans) out.push({ label: 'うなりの振動数 |f₁ − f₂|', v: df, unit: 'Hz', digits: 1 });
    return out;
  },
  series: [{ key: 'env', label: '重ね合わせた音の振幅', sym: 'A', unit: '', get: (s, p) => 2 * Math.abs(Math.cos(Math.PI * Math.abs(p.f1 - p.f2) * s.t)) }],
  destroy(s) { beatSound(s, null, false); },
});
function beatSound(s, p, on) {
  if (s.osc) { try { s.osc.forEach(o => o.stop && o.stop()); s.gain.disconnect(); } catch (e) { /* noop */ } s.osc = null; }
  if (!on) return;
  const ac = audioCtx(); if (!ac) return;
  if (ac.state === 'suspended') ac.resume();
  const gain = ac.createGain(); gain.gain.value = 0.08; gain.connect(ac.destination);
  const o1 = ac.createOscillator(), o2 = ac.createOscillator();
  o1.frequency.value = p.f1; o2.frequency.value = p.f2; o1.connect(gain); o2.connect(gain); o1.start(); o2.start();
  s.osc = [o1, o2]; s.gain = gain;
}

/* ---------- W-06 水面波の干渉と回折 ---------- */
defineSim({
  id: 'W-06', title: '水面波の干渉と回折',
  lead: '水槽を真上から見ています（長さの単位は cm）。観測点 P をドラッグすると、2つの波源からの距離の差を読めます。差が半波長の奇数倍のところが節線です。',
  worldUnit: 'cm', speeds: [0.25, 0.5, 1],
  params: [
    { key: 'mode', label: '波を出すもの', type: 'seg', value: 'two', options: [{ label: '2つの波源', value: 'two' }, { label: '1つのすきま', value: 'slit' }, { label: '2つのすきま', value: 'dslit' }] },
    { key: 'lam', label: '波長', sym: 'λ', unit: 'cm', min: 1.5, max: 8, step: 0.1, value: 3 },
    { key: 'd', label: '波源（すきま）の間隔', sym: 'd', unit: 'cm', min: 3, max: 20, step: 0.5, value: 9, show: p => p.mode !== 'slit' },
    { key: 'a', label: 'すきまの幅', sym: 'a', unit: 'cm', min: 1, max: 16, step: 0.5, value: 4, show: p => p.mode !== 'two' },
    { key: 'ph', label: '2つの波源の振動', type: 'seg', value: 0, options: [{ label: '同位相', value: 0 }, { label: '逆位相', value: 1 }], show: p => p.mode === 'two' },
    { key: 'view', label: '見え方', type: 'seg', value: 'inst', group: '表示', options: [{ label: '水面の瞬間', value: 'inst' }, { label: '揺れの大きさ', value: 'int' }] },
    { key: 'nodal', label: '節線（2つの波源のとき）', type: 'check', value: false, group: '表示', color: 'q-force', dash: true },
  ],
  graph: { x: 't', y: 'zP' },
  init(p) { return { P: { x: 40, y: 12 }, key: '' }; },
  prep(s, p) {
    const key = [p.mode, p.lam, p.d, p.a, p.ph].join('|');
    if (s.key === key) return;
    s.key = key;
    const nx = 240, ny = 160, Wd = 60, Hd = 40, k = TAU / p.lam;
    const Ur = new Float32Array(nx * ny), Ui = new Float32Array(nx * ny), Dr = new Float32Array(nx * ny);
    const srcs = [];
    const xb = 12;
    if (p.mode === 'two') { srcs.push([xb, 20 + p.d / 2, 0], [xb, 20 - p.d / 2, p.ph ? Math.PI : 0]); }
    else {
      const slits = p.mode === 'slit' ? [20] : [20 + p.d / 2, 20 - p.d / 2];
      for (const yc of slits) { const M = Math.max(2, Math.min(24, Math.ceil(p.a / (p.lam / 5)))); for (let m = 0; m < M; m++) srcs.push([xb, yc - p.a / 2 + p.a * (m + 0.5) / M, 0, 1 / M]); }
    }
    s.srcs = srcs; s.xb = xb;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = (i + 0.5) * Wd / nx, y = (j + 0.5) * Hd / ny, id = j * nx + i;
      if (p.mode !== 'two' && x < xb) { Ur[id] = Math.cos(k * (x - xb)); Ui[id] = Math.sin(k * (x - xb)); continue; }
      let ur = 0, ui = 0;
      for (const sr of srcs) {
        const r = Math.hypot(x - sr[0], y - sr[1]), am = (sr[3] || 1) * (p.mode === 'two' ? 1.6 : 2.2) / Math.sqrt(k * r + 1.2);
        const ph = k * r + sr[2];
        ur += am * Math.cos(ph); ui += am * Math.sin(ph);
      }
      Ur[id] = ur; Ui[id] = ui;
      if (p.mode === 'two') Dr[id] = (Math.hypot(x - srcs[0][0], y - srcs[0][1]) - Math.hypot(x - srcs[1][0], y - srcs[1][1])) / p.lam;
    }
    s.Ur = Ur; s.Ui = Ui; s.Dr = Dr; s.nx = nx; s.ny = ny; s.Wd = Wd; s.Hd = Hd;
    if (!s.cv) { s.cv = document.createElement('canvas'); }
    s.cv.width = nx; s.cv.height = ny; s.img = s.cv.getContext('2d').createImageData(nx, ny);
  },
  update() {},
  draw(g, s, p, st) {
    this.prep(s, p);
    st.fit(0, 60, 0, 40, { l: 12, r: 12, t: 12, b: 12 });
    st.paper({ grid: false });
    const w = TAU * 1.0 * s.t, cw = Math.cos(w), sw = Math.sin(w);
    const data = s.img.data, n = s.nx * s.ny;
    const base = Theme.dark ? [30, 70, 92] : [160, 196, 216], hi = Theme.dark ? [190, 225, 240] : [245, 250, 252], lo = Theme.dark ? [10, 30, 45] : [52, 98, 132];
    for (let id = 0; id < n; id++) {
      let z;
      if (p.view === 'inst') z = s.Ur[id] * cw + s.Ui[id] * sw;
      else z = Math.min(1.4, Math.hypot(s.Ur[id], s.Ui[id])) * 1.4 - 0.9;
      z = clamp(z, -1, 1);
      const t = (z + 1) / 2;
      const c = t < 0.5 ? [lerp(lo[0], base[0], t * 2), lerp(lo[1], base[1], t * 2), lerp(lo[2], base[2], t * 2)] : [lerp(base[0], hi[0], t * 2 - 1), lerp(base[1], hi[1], t * 2 - 1), lerp(base[2], hi[2], t * 2 - 1)];
      const k4 = id * 4; data[k4] = c[0]; data[k4 + 1] = c[1]; data[k4 + 2] = c[2]; data[k4 + 3] = 255;
    }
    s.cv.getContext('2d').putImageData(s.img, 0, 0);
    g.save(); g.imageSmoothingEnabled = true;
    g.translate(st.X(0), st.Y(40)); g.scale(st.L(60) / s.nx, st.L(40) / s.ny);
    g.drawImage(s.cv, 0, 0); g.restore();
    D.rect(g, st.X(0), st.Y(40), st.L(60), st.L(40), null, C('ink'), 1.5);
    if (p.mode !== 'two') {
      const slits = p.mode === 'slit' ? [20] : [20 + p.d / 2, 20 - p.d / 2];
      const segs = []; let y = 0;
      const gaps = slits.map(c => [c - p.a / 2, c + p.a / 2]).sort((a, b) => a[0] - b[0]);
      for (const [g0, g1] of gaps) { if (g0 > y) segs.push([y, g0]); y = Math.max(y, g1); }
      if (y < 40) segs.push([y, 40]);
      for (const [a0, a1] of segs) D.rect(g, st.X(s.xb) - 4, st.Y(a1), 8, st.L(a1 - a0), C('ink-2'));
    } else for (const sr of s.srcs) D.circle(g, st.X(sr[0]), st.Y(sr[1]), 5, C('ink'), C('sheet'), 1.5);
    if (p.nodal && p.mode === 'two') {
      g.save(); g.strokeStyle = C('q-force'); g.lineWidth = 1.4; g.setLineDash([5, 4]);
      const sx = st.L(60) / s.nx, sy = st.L(40) / s.ny, ox = st.X(0), oy = st.Y(40);
      const off = p.ph ? 0 : 0.5;
      for (let m = -12; m <= 12; m++) {
        const lv = m + off; if (Math.abs(lv) > p.d / p.lam) continue;
        g.beginPath();
        contour(s.Dr, s.nx, s.ny, lv, (x1, y1, x2, y2) => { g.moveTo(ox + (x1 + 0.5) * sx, oy + (y1 + 0.5) * sy); g.lineTo(ox + (x2 + 0.5) * sx, oy + (y2 + 0.5) * sy); });
        g.stroke();
      }
      g.restore();
    }
    const px = st.X(s.P.x), py = st.Y(s.P.y);
    D.circle(g, px, py, 6, C('sheet'), C('q-force'), 2.2);
    D.text(g, 'P', px + 9, py - 7, { size: 13, weight: 700, color: C('q-force'), bg: rgba(C('sheet'), 0.8) });
    if (p.mode === 'two') for (const sr of s.srcs) D.line(g, st.X(sr[0]), st.Y(sr[1]), px, py, rgba(C('q-force'), 0.6), 1, [2, 3]);
  },
  pointer: {
    hover(s, p, w, r) { return Math.hypot(w.px - r.stage.X(s.P.x), w.py - r.stage.Y(s.P.y)) < 12 ? 'grab' : ''; },
    down(s, p, w, r) { return Math.hypot(w.px - r.stage.X(s.P.x), w.py - r.stage.Y(s.P.y)) < 16; },
    move(s, p, w) { s.P.x = clamp(w.x, 0.5, 59.5); s.P.y = clamp(w.y, 0.5, 39.5); },
  },
  readouts(s, p) {
    if (!s.srcs) return [];
    if (p.mode === 'two') {
      const r1 = Math.hypot(s.P.x - s.srcs[0][0], s.P.y - s.srcs[0][1]), r2 = Math.hypot(s.P.x - s.srcs[1][0], s.P.y - s.srcs[1][1]);
      return [
        { label: '波源 S₁ から P までの距離', sym: 'l_1', v: r1, unit: 'cm', digits: 2 },
        { label: '波源 S₂ から P までの距離', sym: 'l_2', v: r2, unit: 'cm', digits: 2 },
        { label: '距離の差', sym: '|l_1−l_2|', v: Math.abs(r1 - r2), unit: 'cm', digits: 2 },
        { label: '距離の差は波長の何倍か', v: Math.abs(r1 - r2) / p.lam, unit: '倍', digits: 2 },
      ];
    }
    const ang = Math.atan2(s.P.y - 20, s.P.x - s.xb) / DEG;
    return [{ label: 'すきまの中心から見た P の方向', sym: 'θ', v: ang, unit: '°', digits: 1 }, { label: '波長 ÷ すきまの幅', sym: 'λ/a', v: p.lam / p.a, digits: 2 }];
  },
  series: [{ key: 'zP', label: 'P の水面の高さ', sym: 'z_P', unit: '', get: s => { if (!s.Ur) return 0; const i = clamp(Math.floor(s.P.x / 60 * s.nx), 0, s.nx - 1), j = clamp(Math.floor((40 - s.P.y) / 40 * s.ny), 0, s.ny - 1); const id = j * s.nx + i; return s.Ur[id] * Math.cos(TAU * s.t) + s.Ui[id] * Math.sin(TAU * s.t); } }],
});

/* ---------- W-07 ドップラー効果 ---------- */
const DOP_PITCH = 22;   // 聞かせるときに振動数を何倍に上げるか（20 Hz → 440 Hz）
defineSim({
  id: 'W-07', title: 'ドップラー効果',
  lead: '音の速さは 340 m/s です。動きが速いので 10 分の 1 の速さで再生しています。観測者に届いた波面の間隔から、聞こえる振動数を測ります。「聞こえる音」で観測者の耳に届く音を鳴らせます。',
  timeScale: 0.1, dt: 1 / 2400, speeds: [0.25, 0.5, 1],
  params: [
    { key: 'f', label: '音源の振動数', sym: 'f', unit: 'Hz', min: 10, max: 40, step: 1, value: 20, reset: true },
    { key: 'vs', label: '音源の速度（右向き正）', sym: 'v_s', unit: 'm/s', min: -400, max: 400, step: 5, value: 100, reset: true },
    { key: 'vo', label: '観測者の速度（右向き正）', sym: 'v_o', unit: 'm/s', min: -200, max: 200, step: 5, value: 0, reset: true },
    { key: 'nav', label: '平均する波の数', sym: 'N', unit: '個', min: 2, max: 40, step: 1, value: 16, group: '測りかた' },
    { key: 'snd', label: '音を鳴らす', type: 'seg', value: 'off', group: '音', options: [{ label: '止める', value: 'off' }, { label: '聞こえる音', value: 'obs' }, { label: '音源の音', value: 'src' }] },
    { key: 'ans', label: '式から求めた振動数を表示', type: 'check', value: false, group: '表示' },
  ],
  groupHints: { '測りかた': '多いほどグラフがなめらかになり、変化への反応はゆっくりになります', '音': `振動数を ${DOP_PITCH} 倍に上げて鳴らします（音量に注意）` },
  graph: { x: 't', y: 'fo' },
  init(p, r) {
    const old = r.s; const snd = old && old.snd ? old.snd : null;
    return { xs: -150, xo: 120, fronts: [], nextE: 0, arr: [], fo: NaN, V: 340, snd };
  },
  update(s, p, dt) {
    if (s.t >= s.nextE) { s.fronts.push({ t: s.t, x: s.xs, hit: false }); s.nextE += 1 / p.f; }
    const xo1 = s.xo + p.vo * dt;
    for (const fr of s.fronts) {
      if (fr.hit) continue;
      const g0 = s.V * (s.t - fr.t) - Math.abs(s.xo - fr.x), g1 = s.V * (s.t + dt - fr.t) - Math.abs(xo1 - fr.x);
      if (g1 >= 0) {
        fr.hit = true;
        const th = g0 >= 0 ? s.t : s.t + dt * (-g0) / (g1 - g0);  // 1ステップの中で届いた時刻を補間する
        s.arr.push(th); if (s.arr.length > 60) s.arr.shift();
      }
    }
    s.xs += p.vs * dt; s.xo = xo1;
    const N = Math.min(p.nav + 1, s.arr.length);
    if (N >= 3) { const a = s.arr.slice(-N); s.fo = (N - 1) / (a[N - 1] - a[0]); }
    if (s.fronts.length > 220) s.fronts.shift();
    if (s.t > 0.4 && s.arr.length && s.t - s.arr[s.arr.length - 1] > 3 / p.f + 0.5) s.fo = NaN;
    if (s.xs > 260 || s.xs < -260 || s.xo > 260 || s.xo < -260) return 'pause';
  },
  onParam(key, s, p, r) { if (key === 'snd') dopSound(s, p, r); },
  draw(g, s, p, st, r) {
    st.fit(-250, 250, -110, 110, { l: 10, r: 10, t: 10, b: 10 });
    st.paper();
    g.save(); g.lineWidth = 1.6;
    for (const fr of s.fronts) { const R = s.V * (s.t - fr.t); if (R <= 0) continue; g.strokeStyle = rgba(Theme.dark ? '#7fb2ff' : '#2f5fb8', clamp(0.85 - R / 420, 0.12, 0.85)); g.beginPath(); g.arc(st.X(fr.x), st.Y(0), st.L(R), 0, TAU); g.stroke(); }
    g.restore();
    if (Math.abs(p.vs) > s.V && s.fronts.length > 2) {
      const mu = Math.asin(s.V / Math.abs(p.vs)), dir = Math.sign(p.vs);
      const L = 600;
      D.line(g, st.X(s.xs), st.Y(0), st.X(s.xs - dir * L * Math.cos(mu)), st.Y(L * Math.sin(mu)), C('q-force'), 1.5, [6, 4]);
      D.line(g, st.X(s.xs), st.Y(0), st.X(s.xs - dir * L * Math.cos(mu)), st.Y(-L * Math.sin(mu)), C('q-force'), 1.5, [6, 4]);
      D.text(g, '衝撃波（音源が音より速い）', 14, 24, { size: 12, color: C('q-force'), bg: rgba(C('sheet'), 0.9) });
    }
    kSpeaker(g, st.X(s.xs), st.Y(0), 0.9);
    D.text(g, '音源', st.X(s.xs), st.Y(0) + 24, { size: 12, align: 'center', weight: 700, bg: rgba(C('sheet'), 0.8) });
    const ox = st.X(s.xo), oy = st.Y(0);
    kPerson(g, ox, oy + 22, 44, '#2e9e4f');
    D.text(g, '観測者', ox, oy + 36, { size: 12, align: 'center', weight: 700, bg: rgba(C('sheet'), 0.8) });
    if (p.vs) D.arrow(g, st.X(s.xs), st.Y(0) - 18, st.X(s.xs) + p.vs * 0.12, st.Y(0) - 18, C('q-vel'));
    if (p.vo) D.arrow(g, ox, oy - 24, ox + p.vo * 0.12, oy - 24, C('q-vel'));
    // 平均に使っている波面に印をつける
    const N = Math.min(p.nav + 1, s.arr.length);
    if (N >= 3) {
      const span = s.arr[s.arr.length - 1] - s.arr[s.arr.length - N];
      D.text(g, `直近 ${N - 1} 波の平均（${fmtFix(span * 1000, 0)} ms 分）`, st.w - 14, 24, { size: 11.5, align: 'right', color: C('ink-2'), bg: rgba(C('sheet'), 0.85) });
    }
    if (s.snd) {
      dopSoundTick(s, p, r);
      const hz = s.sndHz || 0;
      D.text(g, (p.snd === 'obs' ? '聞こえる音' : '音源の音') + (hz ? `　${fmtFix(hz, 0)} Hz で鳴らしています` : '　（まだ届いていません）'), 14, st.h - 14, { size: 12, color: C('q-force'), bg: rgba(C('sheet'), 0.9), weight: 700 });
    }
  },
  readouts(s, p) {
    const sg = Math.sign(s.xo - s.xs) || 1;
    const th = p.f * (s.V - p.vo * sg) / (s.V - p.vs * sg);
    const out = [
      { label: '音源の振動数', sym: 'f', v: p.f, unit: 'Hz', digits: 1 },
      { label: '観測者が測った振動数', sym: 'f′', v: s.fo, unit: 'Hz', digits: 2 },
      { label: '音源の前方の波長', sym: 'λ_前', v: (s.V - Math.abs(p.vs)) / p.f, unit: 'm', digits: 1 },
    ];
    if (Math.abs(p.vs) >= s.V) out[2].v = NaN;
    if (p.ans) out.push({ label: '式 f(V − v_o)/(V − v_s) の値', v: Math.abs(p.vs) < s.V ? th : NaN, unit: 'Hz', digits: 2 });
    return out;
  },
  readNote: '速度は「音源から観測者へ向かう向き」を正として式に入れます。',
  series: [
    { key: 'fo', label: '観測された振動数', sym: 'f′', unit: 'Hz', get: s => s.fo },
    { key: 'fh', label: 'いま耳に届いている振動数', sym: 'f_耳', unit: 'Hz', get: (s, p) => dopHeard(s, p) },
  ],
  destroy(s) { dopStop(s); },
});
/* いま観測者に届いている波が出た時刻から、その瞬間に聞こえる振動数を求める（音源が音より遅いとき） */
function dopHeard(s, p) {
  if (Math.abs(p.vs) >= s.V) return s.fo;
  const d = s.xo - s.xs;
  const tau = d >= 0 ? d / (s.V - p.vs) : -d / (s.V + p.vs);
  if (s.t - tau < 0) return NaN;
  const sg = Math.sign(s.xo - (s.xs - p.vs * tau)) || 1;
  return p.f * (s.V - p.vo * sg) / (s.V - p.vs * sg);
}
function dopStop(s) {
  if (s.snd) { try { s.snd.o.stop(); s.snd.g.disconnect(); } catch (e) { /* noop */ } s.snd = null; }
}
function dopSound(s, p, r) {
  dopStop(s);
  if (p.snd === 'off') return;
  const ac = audioCtx(); if (!ac) return;
  if (ac.state === 'suspended') ac.resume();
  const gn = ac.createGain(); gn.gain.value = 0; gn.connect(ac.destination);
  const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = p.f * DOP_PITCH; o.connect(gn); o.start();
  s.snd = { o, g: gn };
  dopSoundTick(s, p, r);
}
function dopSoundTick(s, p, r) {
  const ac = audioCtx(); if (!ac || !s.snd) return;
  let f = p.snd === 'src' ? p.f : dopHeard(s, p);
  const dist = Math.abs(s.xo - s.xs);
  let vol = 0.09 / (1 + dist / 120);
  if (p.snd === 'src') vol = 0.07;
  if (!isFinite(f) || f <= 0 || !r.playing) { vol = 0; f = p.f; s.sndHz = 0; } else s.sndHz = f * DOP_PITCH;
  s.snd.o.frequency.setTargetAtTime(f * DOP_PITCH, ac.currentTime, 0.015);
  s.snd.g.gain.setTargetAtTime(vol, ac.currentTime, 0.03);
}

/* ---------- W-08 光の屈折と全反射 ---------- */
const MEDIA = [
  { label: '空気 1.00', value: 1.0 }, { label: '水 1.33', value: 1.33 }, { label: 'エタノール 1.36', value: 1.36 },
  { label: 'ガラス 1.50', value: 1.5 }, { label: 'ダイヤモンド 2.42', value: 2.42 },
];
defineSim({
  id: 'W-08', title: '光の屈折と全反射',
  lead: 'レーザーをドラッグして入射角を変えます。記録表に角度をためると、sin θ₁ と sin θ₂ の比が一定になることを確かめられます。',
  speeds: [1], tools: ['ruler'], world: true,
  params: [
    { key: 'n1', label: '上の物質（入射側）', type: 'select', options: MEDIA, value: 1.0 },
    { key: 'n2', label: '下の物質', type: 'select', options: MEDIA, value: 1.5 },
    { key: 'th', label: '入射角', sym: 'θ_1', unit: '°', min: 0, max: 89, step: 0.5, value: 40 },
    { key: 'lam', label: 'レーザーの色（波長）', sym: 'λ', unit: 'nm', min: 400, max: 700, step: 5, value: 532 },
    { key: 'prot', label: '分度器', type: 'check', value: true, group: '表示' },
  ],
  columns: [
    { key: 'th1', label: '入射角', sym: 'θ_1', unit: '°', get: (s, p) => p.th, digits: 1 },
    { key: 'th2', label: '屈折角', sym: 'θ_2', unit: '°', get: (s, p) => refr(p).th2 / DEG, digits: 1 },
    { key: 's1', label: 'sin θ₁', sym: 'sinθ_1', get: (s, p) => Math.sin(p.th * DEG), sig: 3 },
    { key: 's2', label: 'sin θ₂', sym: 'sinθ_2', get: (s, p) => Math.sin(refr(p).th2), sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 's1', y: 's2', fit: 'prop' } },
  init() { return {}; },
  update() {},
  draw(g, s, p, st) {
    st.fit(-1.3, 1.3, -1.05, 1.05, { l: 10, r: 10, t: 10, b: 10 });
    st.paper();
    const o = [st.X(0), st.Y(0)], R = st.L(1);
    D.rect(g, 0, o[1], st.w, st.h - o[1], rgba(C('water'), 0.15 + 0.12 * (p.n2 - 1)));
    D.rect(g, 0, 0, st.w, o[1], rgba(C('water'), 0.12 * (p.n1 - 1)));
    D.line(g, 0, o[1], st.w, o[1], C('ink'), 1.5);
    D.line(g, o[0], st.Y(1.05), o[0], st.Y(-1.05), C('ink-3'), 1, [5, 4]);
    D.text(g, `n₁ ＝ ${fmtFix(p.n1, 2)}`, 12, o[1] - 10, { size: 13, weight: 700 });
    D.text(g, `n₂ ＝ ${fmtFix(p.n2, 2)}`, 12, o[1] + 22, { size: 13, weight: 700 });
    D.text(g, '法線', o[0] + 6, st.Y(1.0), { size: 11, color: C('ink-2') });
    if (p.prot) {
      g.save(); g.strokeStyle = rgba(C('ink'), 0.5); g.lineWidth = 1; g.beginPath(); g.arc(o[0], o[1], R * 0.92, 0, TAU); g.stroke();
      for (let a = 0; a < 360; a += 5) {
        const rad = a * DEG, l = a % 10 ? 6 : 11;
        g.moveTo(o[0] + R * 0.92 * Math.sin(rad), o[1] - R * 0.92 * Math.cos(rad)); g.lineTo(o[0] + (R * 0.92 - l) * Math.sin(rad), o[1] - (R * 0.92 - l) * Math.cos(rad));
      }
      g.stroke();
      for (let a = -80; a <= 80; a += 20) for (const sg of [1, -1]) { const rad = a * DEG; D.text(g, `${Math.abs(a)}`, o[0] + R * 0.8 * Math.sin(rad), o[1] - sg * R * 0.8 * Math.cos(rad) + 4, { size: 10, align: 'center', color: C('ink-2') }); }
      g.restore();
    }
    const th = p.th * DEG, col = wlColor(p.lam), r = refr(p);
    const L = R * 1.1;
    const sx = o[0] - L * Math.sin(th), sy = o[1] - L * Math.cos(th);
    g.save(); g.lineCap = 'round';
    g.strokeStyle = col; g.lineWidth = 3.4; g.beginPath(); g.moveTo(sx, sy); g.lineTo(o[0], o[1]); g.stroke();
    g.globalAlpha = clamp(0.15 + r.R, 0.15, 1); g.beginPath(); g.moveTo(o[0], o[1]); g.lineTo(o[0] + L * Math.sin(th), o[1] - L * Math.cos(th)); g.stroke();
    if (!r.tir) { g.globalAlpha = clamp(1 - r.R, 0.2, 1); g.beginPath(); g.moveTo(o[0], o[1]); g.lineTo(o[0] + L * Math.sin(r.th2), o[1] + L * Math.cos(r.th2)); g.stroke(); }
    g.restore();
    g.save(); g.translate(sx, sy); g.rotate(Math.atan2(o[1] - sy, o[0] - sx));
    D.rect(g, -46, -9, 46, 18, C('ink'), null); D.rect(g, -6, -5, 6, 10, col); g.restore();
    D.text(g, 'ドラッグで角度を変える', sx, sy - 18, { size: 11, align: 'center', color: C('ink-2'), bg: rgba(C('sheet'), 0.85) });
    g.save(); g.strokeStyle = C('ink-2'); g.lineWidth = 1;
    g.beginPath(); g.arc(o[0], o[1], 46, -Math.PI / 2 - th, -Math.PI / 2); g.stroke();
    if (!r.tir) { g.beginPath(); g.arc(o[0], o[1], 52, Math.PI / 2 - r.th2, Math.PI / 2); g.stroke(); }
    g.restore();
    D.sym(g, 'θ_1', o[0] - 60 * Math.sin(th / 2) - 6, o[1] - 60 * Math.cos(th / 2), { size: 14 });
    if (!r.tir) D.sym(g, 'θ_2', o[0] + 66 * Math.sin(r.th2 / 2) - 4, o[1] + 66 * Math.cos(r.th2 / 2) + 8, { size: 14 });
    if (r.tir) D.text(g, '全反射', o[0] + 10, o[1] + 24, { size: 14, weight: 700, color: C('q-force') });
  },
  pointer: {
    down(s, p, w, r) { const st = r.stage; return w.py < st.Y(0) && Math.hypot(w.px - st.X(0), w.py - st.Y(0)) > 30; },
    hover(s, p, w, r) { const st = r.stage; return w.py < st.Y(0) ? 'grab' : ''; },
    move(s, p, w, r) {
      const st = r.stage;
      const a = Math.atan2(st.X(0) - w.px, st.Y(0) - w.py) / DEG;
      r.setParamValue('th', Math.round(clamp(a, 0, 89) * 2) / 2);
    },
  },
  readouts(s, p) {
    const r = refr(p);
    const out = [
      { label: '入射角', sym: 'θ_1', v: p.th, unit: '°', digits: 1 },
      { label: '屈折角', sym: 'θ_2', v: r.tir ? NaN : r.th2 / DEG, unit: '°', digits: 1 },
      { label: 'n₁ sin θ₁', v: p.n1 * Math.sin(p.th * DEG), sig: 3 },
      { label: 'n₂ sin θ₂', v: r.tir ? NaN : p.n2 * Math.sin(r.th2), sig: 3 },
      { label: '反射する光の割合', v: r.R * 100, unit: '%', digits: 1 },
    ];
    if (p.n1 > p.n2) out.push({ label: '臨界角', sym: 'θ_c', v: Math.asin(p.n2 / p.n1) / DEG, unit: '°', digits: 1 });
    return out;
  },
  series: [],
});
function refr(p) {
  const th = p.th * DEG, sn = p.n1 * Math.sin(th) / p.n2;
  if (sn >= 1) return { tir: true, th2: NaN, R: 1 };
  const t2 = Math.asin(sn), ci = Math.cos(th), ct = Math.cos(t2);
  const rs = sq((p.n1 * ci - p.n2 * ct) / (p.n1 * ci + p.n2 * ct)), rp = sq((p.n1 * ct - p.n2 * ci) / (p.n1 * ct + p.n2 * ci));
  return { tir: false, th2: t2, R: (rs + rp) / 2 };
}

/* ---------- W-09 レンズと像 ---------- */
defineSim({
  id: 'W-09', title: 'レンズと像',
  lead: '物体（矢印）をドラッグして動かします。代表的な3本の光線で像の位置を作図します。像の位置 b は、虚像のとき負の値で表します。',
  worldUnit: 'cm', speeds: [1], tools: ['ruler'],
  params: [
    { key: 'type', label: 'レンズ', type: 'seg', value: 'convex', options: [{ label: '凸レンズ', value: 'convex' }, { label: '凹レンズ', value: 'concave' }] },
    { key: 'f', label: '焦点距離', sym: 'f', unit: 'cm', min: 5, max: 30, step: 0.5, value: 12 },
    { key: 'a', label: 'レンズから物体までの距離', sym: 'a', unit: 'cm', min: 2, max: 60, step: 0.5, value: 30 },
    { key: 'h', label: '物体の高さ', sym: 'h', unit: 'cm', min: 1, max: 8, step: 0.5, value: 4 },
    { key: 'rays', label: '3本の光線', type: 'check', value: true, group: '表示' },
  ],
  columns: [
    { key: 'a', label: '物体までの距離', sym: 'a', unit: 'cm', get: (s, p) => p.a, digits: 1 },
    { key: 'b', label: '像までの距離', sym: 'b', unit: 'cm', get: (s, p) => lensImg(p).b, sig: 3 },
    { key: 'ia', label: '1/a', sym: '1/a', unit: 'cm⁻¹', get: (s, p) => 1 / p.a, sig: 3 },
    { key: 'ib', label: '1/b', sym: '1/b', unit: 'cm⁻¹', get: (s, p) => 1 / lensImg(p).b, sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'ia', y: 'ib', fit: 'lin' } },
  init() { return {}; },
  update() {},
  draw(g, s, p, st) {
    /* スマホなど狭い画面では、物体と焦点のまわりだけを大きく見せる（全体 ±66 cm だと図が細い帯になってしまう） */
    const Rx = st.w < 560 ? clamp(Math.max(p.a, 2.2 * p.f) + 8, 24, 66) : 66;
    st.fit(-Rx, Rx, -16, 16, { l: 10, r: 10, t: 20, b: 20 });
    st.paper(); st.cellNote();
    const f = p.type === 'convex' ? p.f : -p.f;
    const ax = st.Y(0);
    D.line(g, 0, ax, st.w, ax, C('ink-2'), 1);
    const lh = st.L(13);
    g.save(); g.strokeStyle = C('ink'); g.lineWidth = 2; g.fillStyle = rgba(C('water'), 0.35);
    g.beginPath();
    if (p.type === 'convex') { g.moveTo(st.X(0), ax - lh); g.quadraticCurveTo(st.X(2.2), ax, st.X(0), ax + lh); g.quadraticCurveTo(st.X(-2.2), ax, st.X(0), ax - lh); }
    else { g.moveTo(st.X(-1.6), ax - lh); g.lineTo(st.X(1.6), ax - lh); g.quadraticCurveTo(st.X(0.2), ax, st.X(1.6), ax + lh); g.lineTo(st.X(-1.6), ax + lh); g.quadraticCurveTo(st.X(-0.2), ax, st.X(-1.6), ax - lh); }
    g.fill(); g.stroke(); g.restore();
    for (const xf of [p.f, -p.f]) { D.circle(g, st.X(xf), ax, 3.5, C('ink')); D.text(g, xf > 0 ? 'F′' : 'F', st.X(xf), ax + 18, { size: 12, align: 'center' }); }
    for (const xf of [2 * p.f, -2 * p.f]) { D.circle(g, st.X(xf), ax, 2.5, null, C('ink-2')); D.text(g, xf > 0 ? '2f' : '2f', st.X(xf), ax + 18, { size: 10.5, align: 'center', color: C('ink-2') }); }
    const ox = -p.a, oh = p.h;
    D.arrow(g, st.X(ox), ax, st.X(ox), st.Y(oh), C('ink'), 3);
    D.text(g, '物体', st.X(ox), ax + 34, { size: 12, align: 'center', weight: 700 });
    const im = lensImg(p);
    const tip = [ox, oh];
    const xe = 66;
    const rayCol = C('q-force');
    const drawRay = (pts, virt) => {
      g.save(); g.strokeStyle = rayCol; g.lineWidth = 1.6; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(st.X(x), st.Y(y)) : g.moveTo(st.X(x), st.Y(y))); g.stroke();
      if (virt) { g.setLineDash([4, 4]); g.lineWidth = 1.1; g.globalAlpha = 0.8; g.beginPath(); virt.forEach(([x, y], i) => i ? g.lineTo(st.X(x), st.Y(y)) : g.moveTo(st.X(x), st.Y(y))); g.stroke(); }
      g.restore();
    };
    if (p.rays) {
      const s1 = -oh / f;
      drawRay([tip, [0, oh], [xe, oh + s1 * xe]], im.b < 0 || f < 0 ? [[0, oh], [-xe, oh - s1 * xe]] : null);
      const s2 = oh / ox;
      drawRay([tip, [xe, s2 * xe]]);
      if (Math.abs(ox + f) > 0.05) {
        const yl = oh + (0 - ox) * (0 - oh) / (-f - ox);
        if (Math.abs(yl) < 15) drawRay([tip, [0, yl], [xe, yl]], (im.b < 0 || f < 0) ? [[0, yl], [-xe, yl]] : (f > 0 && p.a < p.f ? [[tip[0], tip[1]], [-f, 0]] : null));
      }
    }
    if (Number.isFinite(im.b) && Math.abs(im.b) < 200) {
      const hb = -oh * im.b / p.a;
      g.save(); if (im.b < 0) g.setLineDash([5, 4]);
      D.arrow(g, st.X(im.b), ax, st.X(im.b), st.Y(hb), C('q-vel'), 3); g.restore();
      D.text(g, im.b > 0 ? '実像' : '虚像', st.X(im.b), ax + (hb > 0 ? 34 : -st.L(Math.abs(hb)) - 10), { size: 12, align: 'center', weight: 700, color: C('q-vel') });
    } else D.text(g, '像はできません（光線が平行に進む）', st.X(10), st.Y(14), { size: 12, color: C('ink-2') });
  },
  pointer: {
    hover(s, p, w, r) { return Math.abs(w.px - r.stage.X(-p.a)) < 14 && w.py < r.stage.Y(0) + 10 && w.py > r.stage.Y(p.h) - 12 ? 'grab' : ''; },
    down(s, p, w, r) { return Math.abs(w.px - r.stage.X(-p.a)) < 18 && w.py < r.stage.Y(0) + 14 && w.py > r.stage.Y(p.h) - 16; },
    move(s, p, w, r) { r.setParamValue('a', Math.round(clamp(-w.x, 2, 60) * 2) / 2); r.setParamValue('h', Math.round(clamp(w.y, 1, 8) * 2) / 2); },
  },
  readouts(s, p) {
    const im = lensImg(p), f = p.type === 'convex' ? p.f : -p.f;
    return [
      { label: '物体までの距離', sym: 'a', v: p.a, unit: 'cm', digits: 1 },
      { label: '像までの距離', sym: 'b', v: im.b, unit: 'cm', digits: 1 },
      { label: '倍率', sym: 'm', v: Math.abs(im.b / p.a), unit: '倍', digits: 2 },
      { label: '1/a ＋ 1/b', v: 1 / p.a + 1 / im.b, unit: 'cm⁻¹', sig: 3 },
      { label: '1/f', v: 1 / f, unit: 'cm⁻¹', sig: 3 },
      { label: '像のようす', text: !Number.isFinite(im.b) ? '像なし' : im.b > 0 ? '倒立の実像' : '正立の虚像' },
    ];
  },
  series: [],
});
function lensImg(p) { const f = p.type === 'convex' ? p.f : -p.f; const den = p.a - f; return { b: Math.abs(den) < 1e-9 ? Infinity : p.a * f / den }; }

/* ---------- W-10 光の干渉（複スリット・回折格子） ---------- */
defineSim({
  id: 'W-10', title: '光の干渉（複スリット・回折格子）',
  lead: 'スリットを通った光が重なり合い、スクリーンに明暗の縞ができます。上の図はスリットから広がる光の波のようすです（波長を大きくかいています）。2本のカーソルをドラッグして縞の間隔を測り、波長を求めてください。',
  speeds: [0.5, 1], tools: [],
  params: [
    { key: 'mode', label: '装置', type: 'seg', value: 'young', reset: true, rebuild: true, options: [{ label: '二重スリット', value: 'young' }, { label: '回折格子', value: 'grating' }] },
    { key: 'white', label: '白色光（いろいろな波長がまざった光）', type: 'check', value: false },
    { key: 'lam', label: '光の波長', sym: 'λ', unit: 'nm', min: 380, max: 750, step: 5, value: 600, show: p => !p.white },
    { key: 'd', label: 'スリットの間隔', sym: 'd', unit: 'mm', min: 0.1, max: 1, step: 0.01, value: 0.25, show: p => p.mode === 'young' },
    { key: 'lines', label: '1 mm あたりの本数', sym: 'n', unit: '本/mm', min: 100, max: 800, step: 10, value: 300, show: p => p.mode === 'grating' },
    { key: 'N', label: '光が当たるスリットの数', sym: 'N', unit: '本', min: 2, max: 40, step: 1, value: 2, show: p => p.mode === 'young' },
    { key: 'L', label: 'スクリーンまでの距離', sym: 'L', unit: 'm', min: 0.3, max: 3, step: 0.05, value: 1.5, range: p => (p.mode === 'young' ? [0.5, 3, 0.05] : [0.2, 1.2, 0.02]) },
    { key: 'k', label: 'カーソルの間にある縞の間隔の数', sym: 'k', unit: '個', min: 1, max: 10, step: 1, value: 4 },
    { key: 'ord', label: '明線の次数 m', type: 'check', value: true, group: '表示' },
    { key: 'ans', label: '式 Lλ／d の値を表示', type: 'check', value: false, group: '表示', show: p => !p.white },
    { key: 'path', label: '経路差（カーソル A の位置）', type: 'check', value: true, group: '表示' },
  ],
  columns: [
    { key: 'lam', label: '波長', sym: 'λ', unit: 'nm', get: (s, p) => p.lam, digits: 0 },
    { key: 'd', label: 'スリットの間隔', sym: 'd', unit: 'mm', get: (s, p) => slitD(p) * 1000, sig: 3 },
    { key: 'L', label: 'スクリーンまでの距離', sym: 'L', unit: 'm', get: (s, p) => p.L, digits: 2 },
    { key: 'dx', label: '縞の間隔', sym: 'Δx', unit: 'mm', get: (s, p) => Math.abs(s.c2 - s.c1) * 1000 / p.k, sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'L', y: 'dx', fit: 'prop' } },
  init(p) { const half = p.mode === 'young' ? 0.02 : 0.6; return { half, c1: -half * 0.5, c2: half * 0.5 }; },
  update() {},
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h, d = slitD(p), lam = p.lam * 1e-9, narrow = W < 560;
    /* 上：スリットから広がる波（上から見た図） */
    const top = 10, schemH = Math.max(110, Math.min(200, Hh * 0.34));
    w10Field(g, s, p, st, 14, top + 18, W - 28, schemH - 18);
    const half = s.half;
    const py0 = top + schemH + 34, ph = Math.max(50, Hh * 0.15), gy0 = py0 + ph + 22, gh = Math.max(70, Hh - gy0 - 40);
    const L = 30, R = W - 30;
    const X = x => L + (R - L) * (x + half) / (2 * half);
    const I = (x, lm) => slitI(Math.atan(x / p.L), d, lm, p);
    const bg = Theme.dark ? [8, 12, 10] : [24, 26, 30];
    /* スクリーンの縞（白色光なら、いろいろな波長の明るさを色ごとに足し合わせる） */
    const WL = p.white ? W10_WL : null;
    for (let px = Math.floor(L); px < R; px++) {
      const x = -half + 2 * half * (px - L) / (R - L);
      let r, gg, b;
      if (WL) {
        r = 0; gg = 0; b = 0;
        for (const [nm, cr, cg, cb] of WL) { const v = clamp(I(x, nm * 1e-9), 0, 1); r += v * cr; gg += v * cg; b += v * cb; }
        r = bg[0] + (255 - bg[0]) * Math.pow(clamp(r / W10_WN[0], 0, 1), 0.8); gg = bg[1] + (255 - bg[1]) * Math.pow(clamp(gg / W10_WN[1], 0, 1), 0.8); b = bg[2] + (255 - bg[2]) * Math.pow(clamp(b / W10_WN[2], 0, 1), 0.8);
      } else {
        const [cr, cg, cb] = wavelengthRGB(p.lam), v = Math.pow(clamp(I(x, lam), 0, 1), 0.8);
        r = lerp(bg[0], cr, v); gg = lerp(bg[1], cg, v); b = lerp(bg[2], cb, v);
      }
      g.fillStyle = `rgb(${Math.round(r)},${Math.round(gg)},${Math.round(b)})`;
      g.fillRect(px, py0, 1, ph);
    }
    D.rect(g, L, py0, R - L, ph, null, C('ink'), 1);
    D.text(g, (p.white ? 'スクリーンの縞（白色光）' : 'スクリーンに映った縞') + '　下の数字は明線の次数 m', L + 5, py0 + 14, { size: 11, color: '#fff', bg: 'rgba(0,0,0,0.55)' });
    /* 光の強さのグラフ */
    D.rect(g, L, gy0, R - L, gh, null, C('rule'));
    const curve = (lm, col, wdt) => {
      g.save(); g.strokeStyle = col; g.lineWidth = wdt; g.beginPath();
      for (let px = 0; px <= R - L; px++) { const x = -half + 2 * half * px / (R - L), v = I(x, lm), yy = gy0 + gh - v * (gh - 6); px ? g.lineTo(L + px, yy) : g.moveTo(L + px, yy); }
      g.stroke(); g.restore();
    };
    if (p.white) { for (const nm of [450, 550, 650]) curve(nm * 1e-9, wlColor(nm), 1.4); n1FitText(g, '光の強さ（青 450・緑 550・赤 650 nm）：波長が長いほど明線が外側にずれ、縞に色がつく', L + 4, gy0 + 14, R - L - 8, { size: 11, color: C('ink-2') }); }
    else { curve(lam, C('ink'), 1.5); D.text(g, '光の強さ', L + 4, gy0 + 14, { size: 11, color: C('ink-2') }); }
    const tk = niceTicks(-half * 1000, half * 1000, narrow ? 5 : 8);
    for (const t of tk.ticks) { const xx = X(t / 1000); D.line(g, xx, gy0 + gh, xx, gy0 + gh + 5, C('ink-2')); D.text(g, tickLabel(t, tk.step), xx, gy0 + gh + 17, { size: 10.5, align: 'center', color: C('ink-2') }); }
    D.text(g, '中央からの位置〔mm〕', R, gy0 + gh + 32, { size: 11, align: 'right', color: C('ink-2') });
    if (p.ord) {
      const lo = p.white ? 550e-9 : lam;
      let lastX = -1e9;
      for (let m = -20; m <= 20; m++) {
        const sn = m * lo / d; if (Math.abs(sn) >= 1) continue;
        const x = p.L * Math.tan(Math.asin(sn)); if (Math.abs(x) > half) continue;
        if (p.mode === 'young' && Math.abs(m) > 12) continue;
        if (X(x) - lastX < 16) continue; lastX = X(x);
        D.text(g, String(m), X(x), py0 + ph + 13, { size: 10.5, align: 'center', color: C('ink-2') });
      }
    }
    if (p.path && !p.white) {
      const ordA = d * Math.sin(Math.atan(s.c1 / p.L)) / lam, fr = Math.abs(ordA - Math.round(ordA));
      const kind = fr < 0.12 ? '：明線' : Math.abs(fr - 0.5) < 0.12 ? '：暗線' : '';
      const xa = X(s.c1), right = xa < (L + R) / 2;
      kLabel(g, `A の経路差 ${fmtFix(Math.abs(ordA), 2)} λ${kind}`, xa + (right ? 12 : -12), gy0 + 30, { size: 11, weight: 700, align: right ? 'left' : 'right', color: C('q-force') });
    }
    for (const [key, lab] of [['c1', 'A'], ['c2', 'B']]) {
      const xx = X(s[key]);
      D.line(g, xx, py0 - 4, xx, gy0 + gh, C('q-force'), 1.5);
      D.rect(g, xx - 9, py0 - 22, 18, 16, C('q-force'));
      D.text(g, lab, xx, py0 - 10, { size: 11, align: 'center', weight: 700, color: C('sheet') });
    }
    s._X = X; s._L = L; s._R = R; s._py0 = py0;
  },
  pointer: {
    hover(s, p, w) { if (!s._X) return ''; return (Math.abs(w.px - s._X(s.c1)) < 10 || Math.abs(w.px - s._X(s.c2)) < 10) && w.py > s._py0 - 26 ? 'ew-resize' : ''; },
    down(s, p, w) {
      if (!s._X || w.py < s._py0 - 26) return false;
      const d1 = Math.abs(w.px - s._X(s.c1)), d2 = Math.abs(w.px - s._X(s.c2));
      if (Math.min(d1, d2) > 14) return false;
      s.drag = d1 < d2 ? 'c1' : 'c2'; return true;
    },
    move(s, p, w) { if (!s.drag) return; const x = -s.half + 2 * s.half * (w.px - s._L) / (s._R - s._L); s[s.drag] = clamp(x, -s.half, s.half); },
    up(s) { s.drag = null; },
  },
  readouts(s, p) {
    const d = slitD(p), lam = p.lam * 1e-9;
    const out = [
      { label: 'スリットの間隔', sym: 'd', v: d * 1000, unit: 'mm', sig: 3 },
      { label: 'カーソル A・B の間隔', sym: 'AB', v: Math.abs(s.c2 - s.c1) * 1000, unit: 'mm', sig: 3 },
      { label: '縞の間隔（AB ÷ k）', sym: 'Δx', v: Math.abs(s.c2 - s.c1) * 1000 / p.k, unit: 'mm', sig: 3 },
    ];
    if (p.ans) out.push({ label: '式 Lλ／d の値', v: p.L * lam / d * 1000, unit: 'mm', sig: 3 });
    if (p.mode === 'grating') out.push({ label: '1次の明線の角度', sym: 'θ_1', v: Math.asin(Math.min(1, lam / d)) / DEG, unit: '°', digits: 1 });
    return out;
  },
  series: [],
});
function slitD(p) { return p.mode === 'young' ? p.d * 1e-3 : 1e-3 / p.lines; }
/* 白色光：400〜700 nm を 10 nm ごとにとり、色（RGB）と、全部が明るいときの合計（白くなるように割る値） */
const W10_WL = (() => { const out = []; for (let nm = 400; nm <= 700; nm += 10) { const [r, g, b] = wavelengthRGB(nm); out.push([nm, r, g, b]); } return out; })();
const W10_WN = [0, 1, 2].map(k => W10_WL.reduce((a, q) => a + q[k + 1], 0) * 0.55);
/* 本物の装置の配置（縮尺どおりではない）：光源・スリット・スクリーンと、L・d の値 */
function w10Setup(g, p, x0, y0, w, h) {
  const cy = y0 + h / 2, d = slitD(p);
  D.text(g, '本物の装置（縮尺は正しくありません）', x0, y0 - 5, { size: 11, color: C('ink-2') });
  kMetal(g, x0, cy - 10, 34, 20, '#4b535a', { r: 3, vert: false });
  D.text(g, '光源', x0 + 17, cy + 26, { size: 10.5, align: 'center', color: C('ink-2') });
  const sx = x0 + Math.min(110, w * 0.3), ex = x0 + w - 10;
  D.line(g, x0 + 34, cy, sx, cy, p.white ? '#f4f1e6' : wlColor(p.lam), 4);
  D.rect(g, sx - 3, y0 + 10, 6, h - 20, C('ink-2'));
  for (let i = 0; i < 3; i++) D.rect(g, sx - 3, cy - 7 + i * 7 - 1.5, 6, 3, C('sheet'));
  D.rect(g, ex - 4, y0 + 4, 8, h - 8, C('field'), C('ink'));
  g.save(); g.strokeStyle = rgba(C('ink-2'), 0.6); g.setLineDash([3, 3]); g.beginPath(); g.moveTo(sx + 4, cy); g.lineTo(ex - 6, cy); g.stroke(); g.restore();
  D.text(g, `L ＝ ${fmtFix(p.L, 2)} m`, (sx + ex) / 2, cy - 8, { size: 12, align: 'center', weight: 700 });
  D.text(g, p.mode === 'young' ? `d ＝ ${fmt(d * 1000, 3)} mm` : `d ＝ ${fmt(d * 1e6, 3)} µm`, sx, y0 + h + 4 - 0, { size: 11, align: 'center', color: C('ink-2') });
}
/* スリットから広がる波（上から見た図）。波長とスリットの間隔は見やすい大きさにかえているが、明線の向き（次数）は本物と同じ関係になるようにしている */
function w10Field(g, s, p, st, x0, y0, w, h) {
  const d = slitD(p), ns = p.mode === 'young' ? Math.min(p.N, 12) : 6;
  const lamN = p.white ? 550 : p.lam, lamD = 9 + 9 * (lamN - 380) / 370;          // 図での波長 [px]
  /* 図の幅は高さの 2.4 倍まで。右にあまった所には、本物の装置の配置（縮尺どおりではない）をかく */
  const fw = Math.min(w, h * 2.4), sw = w - fw;
  /* 図でのスリットの間隔 [px]。本物の d／λ（二重スリットでは数百）をそのまま使うと縞が細かすぎるので、
     d／λ に合わせて大きく・小さくなるように縮めている（d を広げる・λ を短くすると、明線の間隔がせまくなる） */
  const ratio = p.mode === 'young' ? clamp(3.2 * Math.pow(d / (lamN * 1e-9) / 417, 0.75), 1.3, 9) : clamp(d / (lamN * 1e-9), 1.5, 4);
  const dD = Math.min(lamD * ratio, h * 0.85 / Math.max(1, ns - 1));
  const slitX = x0 + Math.min(70, fw * 0.14), scrX = x0 + fw - 8, cy = y0 + h / 2;
  if (sw > 180) w10Setup(g, p, x0 + fw + 22, y0, sw - 22, h);
  /* 回折格子のビーム（幅 gA）の設定 */
  const gr = p.mode !== 'young', gA = clamp(h * 0.13, 14, 34), gM = 6;
  const gLam = nm => 4.5 + 3.5 * (nm - 380) / 370, gAmp = m => { if (!m) return 1; const x = Math.PI * m * 0.3; return Math.abs(Math.sin(x) / x); };
  const cell = gr ? 2 : p.white ? 4 : 3, nx = Math.ceil((scrX - x0) / cell), ny = Math.ceil(h / cell);
  if (!s._wf || s._wf.width !== nx || s._wf.height !== ny) { s._wf = document.createElement('canvas'); s._wf.width = nx; s._wf.height = ny; s._wfImg = s._wf.getContext('2d').createImageData(nx, ny); }
  const data = s._wfImg.data, t = s.t || 0, ys = [];
  for (let i = 0; i < ns; i++) ys.push(cy + (i - (ns - 1) / 2) * dD);
  const cols = p.white ? [[650, [255, 60, 40]], [530, [60, 255, 80]], [450, [70, 110, 255]]] : [[lamN, wavelengthRGB(lamN)]];
  const dark = Theme.dark, base = dark ? [10, 14, 18] : [16, 20, 26];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const X = x0 + (i + 0.5) * cell, Y = y0 + (j + 0.5) * cell, k4 = (j * nx + i) * 4;
    let r = base[0], gg = base[1], b = base[2];
    for (const [nm, c] of cols) {
      /* 各スリットからの波を複素数（大きさと位相）で足し、強め合う所は明るく・弱め合う所は暗くする。波の山は時間とともに進む */
      const lD = 9 + 9 * (nm - 380) / 370, kk = TAU / lD, om = TAU * 0.9;
      let amp, ph;
      if (X < slitX) { amp = 1; ph = kk * (X - slitX); }
      else if (gr) {
        /* 回折格子：本物は 1 mm に数百本のすき間があるので、すき間を出た光は「m 次の向き」にだけ細いビームとして進む。
           向きは本物と同じ sin θ ＝ mλ／d。各ビームを、格子を照らした幅 A の平面波として足し合わせる */
        let re = 0, im = 0; const kG = TAU / gLam(nm), sl = nm * 1e-9 / d;
        for (let m = -gM; m <= gM; m++) {
          const sn = m * sl; if (Math.abs(sn) >= 0.995) continue;
          const cs = Math.sqrt(1 - sn * sn), u = -(X - slitX) * sn + (Y - cy) * cs, wgt = clamp((gA / 2 - Math.abs(u)) / 2.5 + 0.5, 0, 1);
          if (wgt <= 0) continue;
          const a = gAmp(m), q = kG * ((X - slitX) * cs + (Y - cy) * sn);
          re += a * wgt * Math.cos(q); im += a * wgt * Math.sin(q);
        }
        amp = Math.hypot(re, im) * 1.15; ph = Math.atan2(im, re);
      }
      else {
        let re = 0, im = 0;
        for (const yy of ys) { const rr = Math.hypot(X - slitX, Y - yy) + 1, f = 1 / Math.sqrt(1 + rr / 40); re += Math.cos(kk * rr) * f; im += Math.sin(kk * rr) * f; }
        amp = Math.hypot(re, im) * 2.4 / ns; ph = Math.atan2(im, re);
      }
      const v = clamp(amp, 0, 1.3) * (0.55 + 0.45 * Math.cos(ph - om * t)) * (p.white ? 0.8 : 1);
      r += c[0] * v; gg += c[1] * v; b += c[2] * v;
    }
    data[k4] = Math.min(255, r); data[k4 + 1] = Math.min(255, gg); data[k4 + 2] = Math.min(255, b); data[k4 + 3] = 255;
  }
  s._wf.getContext('2d').putImageData(s._wfImg, 0, 0);
  g.save(); rrPath(g, x0, y0, scrX - x0, h, 8); g.clip(); g.imageSmoothingEnabled = true; g.drawImage(s._wf, x0, y0, nx * cell, ny * cell); g.restore();
  /* スリットの板とスクリーン */
  g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip(); g.fillStyle = dark ? '#59626b' : '#3b434b';
  let yPrev = y0;
  if (gr) {
    /* 格子：光が当たっている幅 A の部分に、細かいすき間が並んでいる（実際はもっとずっと細かい） */
    g.fillRect(slitX - 3, y0, 6, cy - gA / 2 - y0); g.fillRect(slitX - 3, cy + gA / 2, 6, y0 + h - cy - gA / 2);
    g.fillStyle = dark ? 'rgba(160,170,180,0.9)' : 'rgba(70,78,88,0.95)';
    for (let yy = cy - gA / 2; yy < cy + gA / 2; yy += 2.6) g.fillRect(slitX - 3, yy, 6, 1.2);
    g.restore();
  } else {
    for (const yy of ys) { g.fillRect(slitX - 3, yPrev, 6, Math.max(0, yy - 2.5 - yPrev)); yPrev = yy + 2.5; }
    g.fillRect(slitX - 3, yPrev, 6, y0 + h - yPrev); g.restore();
  }
  /* 図のスクリーンに映る明るさ（時間で平均した強さ）：波が強め合って届く所が明るい */
  for (let j = 0; j < h; j += 2) {
    const Y = y0 + j + 1; let I3 = [0, 0, 0];
    for (const [nm, c] of cols) {
      const lD = 9 + 9 * (nm - 380) / 370, kk = TAU / lD; let re = 0, im = 0, v;
      if (gr) {
        const kG = TAU / gLam(nm), sl = nm * 1e-9 / d, Xr = scrX - slitX;
        for (let m = -gM; m <= gM; m++) {
          const sn = m * sl; if (Math.abs(sn) >= 0.995) continue;
          const cs = Math.sqrt(1 - sn * sn), u = -Xr * sn + (Y - cy) * cs, wgt = clamp((gA / 2 - Math.abs(u)) / 2.5 + 0.5, 0, 1);
          if (wgt <= 0) continue; const a = gAmp(m), q = kG * (Xr * cs + (Y - cy) * sn);
          re += a * wgt * Math.cos(q); im += a * wgt * Math.sin(q);
        }
        v = (re * re + im * im) * 1.2;
      } else {
        for (const yy of ys) { const rr = Math.hypot(scrX - slitX, Y - yy); re += Math.cos(kk * rr); im += Math.sin(kk * rr); }
        v = (re * re + im * im) / (ns * ns);
      }
      I3 = I3.map((q, k) => q + c[k] * v);
    }
    g.fillStyle = `rgb(${Math.min(255, 20 + I3[0])},${Math.min(255, 20 + I3[1])},${Math.min(255, 20 + I3[2])})`; g.fillRect(scrX, y0 + j, 8, 2);
  }
  D.rect(g, scrX, y0, 8, h, null, C('ink'), 1);
  D.text(g, p.mode === 'young' ? (p.N === 2 ? '二重スリット' : `${p.N} 本のスリット`) : '回折格子（一部）', x0, y0 - 5, { size: 11, color: C('ink-2') });
  D.text(g, 'スクリーン', scrX + 4, y0 - 5, { size: 11, align: 'right', color: C('ink-2') });
  if (fw > 480) D.text(g, '上から見た光の波（波長などを大きくかいた図）', (slitX + scrX) / 2, y0 - 5, { size: 11, align: 'center', color: C('ink-2') });
  /* 明線の向き（m 次）と、カーソル A の位置への経路差 */
  const Ld = scrX - slitX, sinD = m => gr ? m * lamN * 1e-9 / d : m * lamD / dD;
  g.save(); g.beginPath(); g.rect(slitX, y0, scrX - slitX, h); g.clip(); g.setLineDash([3, 4]); g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1;
  const labs = [];
  for (const m of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6]) {
    const sn = sinD(m); if (Math.abs(sn) >= 0.97) continue;
    const th = Math.asin(sn), ex = slitX + Ld * Math.cos(th) * 1.5, ey = cy + Ld * Math.sin(th) * 1.5;
    g.beginPath(); g.moveTo(slitX, cy); g.lineTo(ex, ey); g.stroke();
    /* 次数の数字：線が図のふちに出る所に書く */
    const tEdge = Math.min((scrX - 14 - slitX) / Math.max(1e-6, Math.cos(th)), Math.abs(sn) > 1e-6 ? (h / 2 - 12) / Math.abs(Math.sin(th)) : 1e9);
    const lx = slitX + tEdge * Math.cos(th) - 4, ly = cy + tEdge * Math.sin(th) + 4;
    if (labs.every(([ax, ay]) => Math.abs(ax - lx) > 40 || Math.abs(ay - ly) > 12)) { labs.push([lx, ly]); D.text(g, `m＝${m}`, lx, ly, { size: 10.5, weight: 700, align: 'right', color: 'rgba(255,255,255,0.85)' }); }
  }
  g.restore();
  if (p.path && !p.white && !gr) {
    /* 本物の装置での A の位置の次数（経路差 ÷ 波長）を求め、図でも同じ次数になる点を選ぶ */
    const thA = Math.atan(s.c1 / p.L), ordA = d * Math.sin(thA) / (p.lam * 1e-9), sn = clamp(ordA * lamD / dD, -0.95, 0.95);
    const yA = cy + Ld * Math.tan(Math.asin(sn));
    if (yA > y0 + 4 && yA < y0 + h - 4) {
      const y1 = ys[0], y2 = ys[ns - 1 > 0 ? 1 : 0];
      D.line(g, slitX, y1, scrX, yA, '#ffe08a', 1.6); D.line(g, slitX, y2, scrX, yA, '#ffe08a', 1.6);
      D.circle(g, scrX, yA, 4, '#ffe08a');
      const frac = Math.abs(ordA - Math.round(ordA)), kind = frac < 0.12 ? '明線' : Math.abs(frac - 0.5) < 0.12 ? '暗線' : '';
      kLabel(g, `A：経路差 ＝ ${fmtFix(Math.abs(ordA), 2)} λ${kind ? `（${kind}）` : ''}`, scrX - 10, clamp(yA - 10, y0 + 14, y0 + h - 6), { size: 11, weight: 700, align: 'right', color: '#7a5a00' });
    }
  }
}
function slitI(th, d, lam, p) {
  const N = p.mode === 'young' ? p.N : 40;
  const ph = Math.PI * d * Math.sin(th) / lam;
  const sN = Math.sin(N * ph), s1 = Math.sin(ph);
  let v = Math.abs(s1) < 1e-9 ? 1 : sq(sN / (N * s1));
  if (p.mode === 'young') { const a = d * 0.22, b = Math.PI * a * Math.sin(th) / lam; v *= Math.abs(b) < 1e-9 ? 1 : sq(Math.sin(b) / b); }
  return v;
}

