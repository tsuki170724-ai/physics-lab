'use strict';
/* ============================================================
   原子
   ============================================================ */
const HC_EVNM = 1239.84;

/* ---------- A-01 光電効果 ---------- */
const METALS_W = [
  { label: 'セシウム（2.14 eV）', value: 2.14 },
  { label: 'カリウム（2.29 eV）', value: 2.29 },
  { label: 'ナトリウム（2.36 eV）', value: 2.36 },
  { label: '亜鉛（4.33 eV）', value: 4.33 },
  { label: '銅（4.65 eV）', value: 4.65 },
];
defineSim({
  id: 'A-01', title: '光電効果',
  lead: '真空管の陰極に光を当て、飛び出した電子（光電子）による電流を測ります。陽極の電圧を負にしていき、電流が 0 になる電圧（阻止電圧）を探してください。',
  dt: 1 / 240, speeds: [0.5, 1, 2],
  params: [
    { key: 'lam', label: '光の波長', sym: 'λ', unit: 'nm', min: 200, max: 700, step: 1, value: 400 },
    { key: 'In', label: '光の強さ', sym: '', unit: '%', min: 0, max: 100, step: 1, value: 60 },
    { key: 'W', label: '陰極の金属', type: 'select', options: METALS_W, value: 2.29 },
    { key: 'V', label: '陽極の電圧（陰極に対して）', sym: 'V', unit: 'V', min: -3, max: 3, step: 0.01, value: 1 },
  ],
  actions: [{ label: '電圧を −3 V から 3 V まで変える', run: (s, p, r) => { s.sweep = -3; r.setParamValue('V', -3); r.refreshSeries(); r.setPlaying(true); } }],
  graph: { x: 'V', y: 'I' },
  init() { return { e: [], acc: 0, sweep: null, I: 0 }; },
  update(s, p, dt, r) {
    if (s.sweep !== null) { s.sweep += dt * 1.2; if (s.sweep >= 3) { s.sweep = null; r.setParamValue('V', 3); } else r.setParamValue('V', Math.round(s.sweep * 100) / 100); }
    const Eph = HC_EVNM / p.lam, K0 = Eph - p.W;
    s.I = photoI(p);
    if (K0 > 0 && p.In > 0) {
      s.acc += dt * p.In * 0.6;
      while (s.acc >= 1) { s.acc -= 1; s.e.push({ x: 0, y: Math.random(), v: Math.sqrt(2 * Math.random() * K0), done: false }); }
    }
    // 電子のエネルギー v²/2 − V·x が一定になるように動かす（陽極に届くのは K > −eV のとき）
    const c = 0.8;
    for (const q of s.e) {
      q.v += p.V * dt * c;
      q.x += q.v * dt * c;
      if (q.x >= 1) q.done = true;
      if (q.x < 0) q.done = true;
    }
    s.e = s.e.filter(q => !q.done);
    if (s.e.length > 400) s.e.splice(0, s.e.length - 400);
  },
  draw(g, s, p, st) { a1Draw(g, s, p, st); },
  readouts(s, p) {
    const Eph = HC_EVNM / p.lam, K0 = Eph - p.W;
    return [
      { label: '光の振動数', sym: 'ν', v: 2.998e8 / (p.lam * 1e-9) / 1e14, unit: '×10¹⁴ Hz', sig: 3 },
      { label: '光子のエネルギー', sym: 'hν', v: Eph, unit: 'eV', sig: 3 },
      { label: '光電子の運動エネルギーの最大値', sym: 'K_0', v: Math.max(0, K0), unit: 'eV', sig: 3 },
      { label: '光電流', sym: 'I', v: s.I, unit: 'nA', sig: 3 },
    ];
  },
  series: [
    { key: 'V', label: '陽極の電圧', sym: 'V', unit: 'V', get: (s, p) => p.V },
    { key: 'I', label: '光電流', sym: 'I', unit: 'nA', get: s => s.I },
  ],
});
function photoI(p) {
  const K0 = HC_EVNM / p.lam - p.W;
  if (K0 <= 0 || p.In <= 0) return 0;
  const sat = p.In * 1.0;
  if (p.V >= 0) return sat * (0.7 + 0.3 * (1 - Math.exp(-p.V / 0.5)));
  return sat * 0.7 * Math.pow(Math.max(0, 1 + p.V / K0), 1.4);
}

/* ---------- A-04 水素原子のスペクトル ---------- */
const H_SERIES = { 1: 'ライマン系列（紫外線）', 2: 'バルマー系列（可視光）', 3: 'パッシェン系列（赤外線）', 4: 'ブラケット系列（赤外線）', 5: 'プント系列（赤外線）' };
defineSim({
  id: 'A-04', title: '水素原子のスペクトル',
  lead: 'エネルギー準位 Eₙ ＝ −13.6／n² eV の間を電子が移るとき、差のエネルギーをもつ光子が出入りします。「放電する」で原子を次々に励起すると、スペクトル線がたまっていきます。',
  dt: 1 / 120, speeds: [0.5, 1, 2], tools: ['watch'],
  params: [
    { key: 'lam', label: '当てる光子の波長', sym: 'λ', unit: 'nm', min: 90, max: 1900, step: 0.1, value: 656.3, log: true },
    { key: 'auto', label: '放電を続ける（自動で励起）', type: 'check', value: true },
  ],
  actions: [
    { label: '光子を当てる', run: (s, p) => shootPhoton(s, p) },
    { label: '1回放電する', run: s => { if (s.n === 1) exciteH(s); } },
    { label: 'スペクトルを消す', run: s => { s.lines.clear(); } },
  ],
  columns: [
    { key: 'nu', label: '移る前の準位', sym: 'n', get: s => (s.last ? s.last.from : NaN), digits: 0 },
    { key: 'nl', label: '移った後の準位', sym: 'n′', get: s => (s.last ? s.last.to : NaN), digits: 0 },
    { key: 'lam', label: '光の波長', sym: 'λ', unit: 'nm', get: s => (s.last ? s.last.lam : NaN), sig: 4 },
    { key: 'x', label: '1/n′² − 1/n²', get: s => (s.last ? 1 / sq(s.last.to) - 1 / sq(s.last.from) : NaN), sig: 4 },
    { key: 'il', label: '1/λ', unit: '×10⁷ /m', get: s => (s.last ? 1 / (s.last.lam * 1e-9) / 1e7 : NaN), sig: 4 },
  ],
  graph: { mode: 'table', table: { x: 'x', y: 'il', fit: 'prop' } },
  init() { return { n: 1, wait: 0.8, ang: 0, lines: new Map(), last: null, photons: [], msg: '' }; },
  update(s, p, dt) {
    s.ang += dt * 4 / (s.n * s.n * 0.4 + 0.6);
    s.wait -= dt;
    for (const ph of s.photons) ph.r += dt * 260;
    s.photons = s.photons.filter(ph => ph.r < 600);
    if (s.wait <= 0) {
      if (s.n > 1) {
        const to = 1 + Math.floor(Math.random() * (s.n - 1));
        emitH(s, s.n, to);
        s.n = to; s.wait = 0.35 + Math.random() * 0.6;
      } else if (p.auto) { exciteH(s); }
      else s.wait = 0.2;
    }
  },
  draw(g, s, p, st) { a4Draw(g, s, p, st); },
  readouts(s) {
    const out = [
      { label: '電子のいる準位', sym: 'n', v: s.n, digits: 0 },
      { label: 'その準位のエネルギー', sym: 'E_n', v: -13.6 / (s.n * s.n), unit: 'eV', sig: 3 },
    ];
    if (s.last) out.push(
      { label: '直前に出た光の波長', sym: 'λ', v: s.last.lam, unit: 'nm', sig: 4 },
      { label: '光子のエネルギー', v: HC_EVNM / s.last.lam, unit: 'eV', sig: 3 },
      { label: '系列', text: H_SERIES[s.last.to] || '' });
    return out;
  },
  readNote: '記録表で 1/λ と (1/n′² − 1/n²) の比例を確かめると、比例定数がリュードベリ定数（約 1.097×10⁷ /m）になります。',
  series: [],
});
function hLam(from, to) { return HC_EVNM / (13.6 * (1 / (to * to) - 1 / (from * from))); }
function exciteH(s) { const r = Math.random(); s.n = r < 0.3 ? 2 : r < 0.55 ? 3 : r < 0.75 ? 4 : r < 0.9 ? 5 : 6; s.wait = 0.3 + Math.random() * 0.5; s.msg = ''; }
function emitH(s, from, to) {
  const lam = hLam(from, to), key = `${from}-${to}`;
  const v = s.lines.get(key) || { lam, c: 0 }; v.c++; s.lines.set(key, v);
  s.last = { from, to, lam };
  s.trans = (s.trans || []).filter(tr => s.t - tr.t < 4); s.trans.push({ from, to, lam, t: s.t });
  s.photons.push({ lam, r: 6, a: Math.random() * TAU });
}
function shootPhoton(s, p) {
  const E = HC_EVNM / p.lam;
  for (let m = s.n + 1; m <= 12; m++) {
    const dE = 13.6 * (1 / (s.n * s.n) - 1 / (m * m));
    if (Math.abs(E - dE) / dE < 0.002) { s.n = Math.min(m, 6); s.wait = 0.6 + Math.random() * 0.6; s.msg = `光子を吸収して n＝${m} に移りました`; return; }
  }
  if (E > 13.6 / (s.n * s.n)) { s.msg = '光子のエネルギーが大きく、電子が原子から飛び出しました（電離）'; s.n = 1; s.wait = 1; return; }
  s.msg = 'この波長の光子は吸収されません（準位の差と合わない）';
}

/* ---------- A-05 放射性崩壊と半減期 ---------- */
defineSim({
  id: 'A-05', title: '放射性崩壊と半減期',
  lead: 'それぞれの原子核は、いつ崩壊するかが確率でしか決まりません。たくさん集めると、残りの数は半減期ごとに半分になります。',
  dt: 1 / 60, speeds: [0.5, 1, 2, 4],
  params: [
    { key: 'N0', label: '初めの原子核の数', type: 'seg', value: 400, reset: true, options: [{ label: '100 個', value: 100 }, { label: '400 個', value: 400 }, { label: '1600 個', value: 1600 }] },
    { key: 'T', label: '半減期', sym: 'T', unit: 's', min: 1, max: 20, step: 0.5, value: 5, reset: true },
    { key: 'theory', label: '理論の曲線 N₀(1/2)^(t/T)', type: 'check', value: false, group: '表示', color: 'q-force', dash: true },
  ],
  graph: { x: 't', y: 'N' },
  init(p) { const n = p.N0; return { alive: new Uint8Array(n).fill(1), flash: new Float32Array(n), N: n, hist: [[0, n]] }; },
  update(s, p, dt) {
    const pr = 1 - Math.exp(-Math.LN2 / p.T * dt);
    for (let i = 0; i < s.alive.length; i++) { if (s.alive[i] && Math.random() < pr) { s.alive[i] = 0; s.N--; s.flash[i] = 1; } if (s.flash[i] > 0) s.flash[i] -= dt * 2; }
    if (Math.floor((s.t + dt) * 4) !== Math.floor(s.t * 4)) s.hist.push([s.t + dt, s.N]);
    if (s.N === 0) return 'pause';
  },
  draw(g, s, p, st) { a5Draw(g, s, p, st); },
  readouts(s, p) {
    return [
      { label: '残っている原子核', sym: 'N', v: s.N, unit: '個', digits: 0 },
      { label: '崩壊した原子核', v: s.alive.length - s.N, unit: '個', digits: 0 },
      { label: '経過時間 ÷ 半減期', sym: 't/T', v: s.t / p.T, digits: 2 },
      { label: '残りの割合', sym: 'N/N_0', v: s.N / s.alive.length, digits: 3 },
      ...(p.theory ? [{ label: '理論値 (1/2)^(t/T)', v: Math.pow(0.5, s.t / p.T), digits: 3 }] : []),
    ];
  },
  series: [{ key: 'N', label: '残っている原子核の数', sym: 'N', unit: '個', get: s => s.N }],
});

/* 光電管の絵：ガラス管・陰極（金属）・陽極、光源、回路（電流計と電源）、エネルギーの比較 */
const A1_METAL_COL = { 2.14: '#d9b44a', 2.29: '#b9b3c9', 2.36: '#c9ced3', 4.33: '#9fb3c2', 4.65: '#c97a4a' };
function a1Draw(g, s, p, st) {
  st.paper({ world: false });
  const W = st.w, Hh = st.h, narrow = W < 640;
  const Eph = HC_EVNM / p.lam, K0 = Eph - p.W, lc = wlHex(p.lam);
  const tx0 = narrow ? W * 0.05 : W * 0.13, tx1 = narrow ? W * 0.95 : W * 0.6;
  const ty0 = narrow ? Hh * 0.17 : Hh * 0.13, ty1 = narrow ? Hh * 0.47 : Hh * 0.55, tw = tx1 - tx0, th = ty1 - ty0;
  const kx = tx0 + tw * 0.14, ax = tx1 - tw * 0.13, ey0 = ty0 + th * 0.2, ey1 = ty1 - th * 0.2;
  /* ガラス管 */
  kGlass(g, tx0, ty0, tw, th, th * 0.45);
  kLabel(g, '真空', (tx0 + tx1) / 2, ty0 + 16, { align: 'center', bg: null });
  /* 光源と光 */
  const lx = narrow ? W * 0.08 : W * 0.055, ly = narrow ? Hh * 0.06 : Hh * 0.07, la = Math.atan2(ey0 - ly + th * 0.1, kx - lx);
  const on = p.In > 0, a = p.In / 100;
  if (on) {
    g.save(); g.beginPath(); g.moveTo(lx + Math.cos(la) * 14, ly + Math.sin(la) * 14 - 8); g.lineTo(kx + 4, ey0); g.lineTo(kx + 4, ey1); g.lineTo(lx + Math.cos(la) * 14, ly + Math.sin(la) * 14 + 8); g.closePath();
    const bg = g.createLinearGradient(lx, ly, kx, ey1); bg.addColorStop(0, rgba(lc, 0.45 * a + 0.08)); bg.addColorStop(1, rgba(lc, 0.12 * a + 0.03));
    g.fillStyle = bg; g.fill(); g.restore();
    const n = Math.max(1, Math.round(p.In / 14));
    for (let k = 0; k < n; k++) {
      const f = ((s.t * 0.9 + k / n) % 1), tt = (k + 0.5) / n;
      const sx = lx + Math.cos(la) * 16, sy = ly + Math.sin(la) * 16, exx = kx + 4, eyy = ey0 + (ey1 - ey0) * tt;
      const px = lerp(sx, exx, f), py = lerp(sy, eyy, f), L = Math.hypot(exx - sx, eyy - sy), ux = (exx - sx) / L, uy = (eyy - sy) / L;
      kPhoton(g, px - ux * 26, py - uy * 26, px, py, lc, { amp: 4, wl: Math.max(5, p.lam / 60), ph: s.t * 5, w: 1.6, alpha: 0.95 });
    }
  }
  kLamp(g, lx, ly, narrow ? 0.75 : 1, lc, on, la);
  D.text(g, p.lam < 380 ? '紫外線ランプ' : '光源', lx, ly + (narrow ? 26 : 32), { size: 10.5, align: 'center', color: C('ink-2') });
  /* 陰極（内側にへこんだ金属板） */
  const mc = A1_METAL_COL[p.W] || '#c0c6cc';
  g.save(); g.beginPath(); g.moveTo(kx - 8, ey0 - 6); g.quadraticCurveTo(kx + 10, (ey0 + ey1) / 2, kx - 8, ey1 + 6); g.lineTo(kx - 16, ey1 + 6); g.quadraticCurveTo(kx + 2, (ey0 + ey1) / 2, kx - 16, ey0 - 6); g.closePath();
  const mg = g.createLinearGradient(kx - 16, 0, kx + 4, 0); mg.addColorStop(0, mixHex(mc, '#000000', 0.35)); mg.addColorStop(0.6, mixHex(mc, '#ffffff', 0.45)); mg.addColorStop(1, mc);
  g.fillStyle = mg; g.fill(); g.strokeStyle = mixHex(mc, '#000000', 0.5); g.lineWidth = 1; g.stroke(); g.restore();
  /* 陽極（金属の棒） */
  kMetal(g, ax - 3, ey0 - 4, 6, ey1 - ey0 + 8, '#9aa5ae', { r: 3 });
  /* 導線（管の下から出る） */
  const cy = narrow ? Hh * 0.6 : Hh * 0.76;
  kWire(g, [[kx - 10, ey1 + 6], [kx - 10, cy], [kx + 30, cy]], C('ink'));
  kWire(g, [[ax, ey1 + 4], [ax, cy], [ax - 30, cy]], C('ink'));
  /* 電子 */
  for (const q of s.e) {
    const x = lerp(kx + 2, ax - 4, q.x), y = ey0 + (ey1 - ey0) * q.y;
    const back = clamp(q.v * 14, -14, 14);
    if (Math.abs(back) > 1) D.line(g, x, y, x - back, y, rgba('#4f8dff', 0.35), 2.5);
    kParticle(g, x, y, 2.6, '#3b7dff', 2.4);
  }
  kGlassShine(g, tx0, ty0, tw, th, th * 0.45);
  /* 名前は、管の下から出る導線と重ならないよう、導線の外側に書く */
  D.text(g, '陰極', kx - 16, ty1 + 16, { size: 12, align: 'right', weight: 700, bg: rgba(C('sheet'), 0.85) });
  D.text(g, '陽極', ax + 6, ty1 + 16, { size: 12, align: 'left', weight: 700, bg: rgba(C('sheet'), 0.85) });
  /* 電流計と電源 */
  const mw = narrow ? 92 : 108, mh = Math.round(mw * 0.78), mid = (kx + ax) / 2;
  const gx = narrow ? mid - mw - 10 : mid - mw - 24, sxw = narrow ? 100 : 128, sx = narrow ? mid + 10 : mid + 24;
  kWire(g, [[kx + 30, cy], [gx, cy]], C('ink')); kWire(g, [[gx + mw, cy], [sx, cy]], C('ink')); kWire(g, [[sx + sxw, cy], [ax - 30, cy]], C('ink'));
  const fullI = 100;
  n1Gauge(g, gx, cy - mh / 2, mw, mh, s.I, fullI, 'nA', '電流計', `${fmt(s.I, 3)} nA`);
  /* 電源：数字と＋−の端子 */
  const sh = narrow ? 52 : 60;
  kBox(g, sx, cy - sh / 2, sxw, sh, '#e9e4d8', { r: 8 });
  g.save(); rrPath(g, sx + 8, cy - sh / 2 + 7, sxw - 16, sh * 0.42, 4); g.fillStyle = '#0d1612'; g.fill(); g.restore();
  D.text(g, `${fmtFix(p.V, 2)} V`, sx + sxw / 2, cy - sh / 2 + 7 + sh * 0.21 + 5, { size: narrow ? 13 : 15, weight: 700, align: 'center', color: '#7dffa0' });
  const pl = p.V >= 0;
  D.text(g, pl ? '−' : '＋', sx + 12, cy + sh / 2 - 8, { size: 13, weight: 800, color: pl ? '#30363c' : '#d63a3a' });
  D.text(g, pl ? '＋' : '−', sx + sxw - 12, cy + sh / 2 - 8, { size: 13, weight: 800, align: 'right', color: pl ? '#d63a3a' : '#30363c' });
  D.text(g, '電源', sx + sxw / 2, cy + sh / 2 - 8, { size: 10.5, align: 'center', color: '#5a5448', weight: 700 });
  D.text(g, pl ? '陽極が＋：電子を引きよせる' : '陽極が−：電子をおし返す', sx + sxw / 2, cy + sh / 2 + 16, { size: 10.5, align: 'center', color: C('ink-2') });
  /* エネルギーの比較 */
  const R = narrow ? { x: 14, y: Hh * 0.72, w: W - 28, h: Hh * 0.27 } : { x: W * 0.66, y: Hh * 0.08, w: W * 0.34 - 18, h: Hh * 0.84 };
  a1Energy(g, R, Eph, p.W, K0, lc, narrow);
}
function a1Energy(g, R, Eph, Wf, K0, lc, horiz) {
  D.text(g, '電子 1 個のエネルギー〔eV〕', R.x, R.y + 12, { size: 12, weight: 800 });
  const ok = K0 > 0;
  const max = 6.5;
  if (!horiz) {
    const y0 = R.y + R.h - 46, y1 = R.y + 40, H = y0 - y1, Y = e => y0 - H * e / max, bw = Math.min(54, R.w * 0.2);
    const x1 = R.x + R.w * 0.18, x2 = R.x + R.w * 0.56;
    for (let e = 0; e <= 6; e++) { D.line(g, R.x + 18, Y(e), R.x + R.w, Y(e), rgba(C('ink-3'), e ? 0.18 : 0.6), 1); D.text(g, String(e), R.x + 12, Y(e) + 4, { size: 10, align: 'right', color: C('ink-2') }); }
    /* 光子 */
    g.save(); rrPath(g, x1, Y(Eph), bw, y0 - Y(Eph), 4); const gr = g.createLinearGradient(0, Y(Eph), 0, y0); gr.addColorStop(0, rgba(lc, 0.95)); gr.addColorStop(1, rgba(lc, 0.55)); g.fillStyle = gr; g.fill(); g.restore();
    D.text(g, `${fmt(Eph, 3)}`, x1 + bw / 2, Y(Eph) - 6, { size: 12, weight: 700, align: 'center' });
    D.text(g, '光子', x1 + bw / 2, y0 + 16, { size: 11, align: 'center', weight: 700 });
    D.text(g, 'hν', x1 + bw / 2, y0 + 30, { size: 11, align: 'center', color: C('ink-2') });
    /* 仕事関数＋運動エネルギー */
    g.save(); rrPath(g, x2, Y(Wf), bw, y0 - Y(Wf), 4); g.fillStyle = rgba(C('ink-3'), 0.5); g.fill(); g.restore();
    D.text(g, '仕事関数', x2 + bw / 2, (Y(Wf) + y0) / 2 + 4, { size: 10.5, align: 'center', weight: 700, color: '#fff' });
    if (ok) {
      g.save(); rrPath(g, x2, Y(Eph), bw, Y(Wf) - Y(Eph), 4); g.fillStyle = '#2e9e4f'; g.fill(); g.restore();
      D.text(g, `K₀ ${fmt(K0, 3)}`, x2 + bw + 6, (Y(Eph) + Y(Wf)) / 2 + 4, { size: 11, weight: 700, color: '#2e9e4f' });
    } else D.line(g, x2 - 4, Y(Eph), x2 + bw + 4, Y(Eph), C('q-force'), 2, [4, 3]);
    D.text(g, `W ${fmt(Wf, 3)}`, x2 + bw + 6, Y(Wf) + 12, { size: 11, color: C('ink-2') });
    D.text(g, '電子', x2 + bw / 2, y0 + 16, { size: 11, align: 'center', weight: 700 });
    D.text(g, 'W ＋ K₀', x2 + bw / 2, y0 + 30, { size: 11, align: 'center', color: C('ink-2') });
    D.text(g, ok ? '光子のエネルギーが仕事関数より大きい → 飛び出す' : '光子のエネルギーが足りない → 飛び出さない', R.x, R.y + 30, { size: 11, weight: 700, color: ok ? '#2e9e4f' : C('q-force') });
  } else {
    const x0 = R.x + 44, x1 = R.x + R.w - 8, X = e => x0 + (x1 - x0) * e / max, bh = Math.min(18, (R.h - 50) / 2.6);
    const y1 = R.y + 28, y2 = y1 + bh + 10;
    D.text(g, ok ? '飛び出す' : '飛び出さない', R.x + R.w, R.y + 12, { size: 11, weight: 700, align: 'right', color: ok ? '#2e9e4f' : C('q-force') });
    D.text(g, '光子', R.x, y1 + bh - 4, { size: 11, weight: 700 }); D.text(g, '電子', R.x, y2 + bh - 4, { size: 11, weight: 700 });
    g.save(); rrPath(g, x0, y1, X(Eph) - x0, bh, 4); g.fillStyle = rgba(lc, 0.9); g.fill(); g.restore();
    D.text(g, `hν ${fmt(Eph, 3)}`, X(Eph) + 4, y1 + bh - 4, { size: 10.5, weight: 700 });
    g.save(); rrPath(g, x0, y2, X(Wf) - x0, bh, 4); g.fillStyle = rgba(C('ink-3'), 0.5); g.fill(); g.restore();
    D.text(g, `W ${fmt(Wf, 3)}`, x0 + 4, y2 + bh - 4, { size: 10.5, weight: 700, color: '#fff' });
    if (ok) { g.save(); rrPath(g, X(Wf), y2, X(Eph) - X(Wf), bh, 4); g.fillStyle = '#2e9e4f'; g.fill(); g.restore(); D.text(g, `K₀ ${fmt(K0, 3)}`, Math.min(X(Eph) + 4, x1 - 50), y2 + bh - 4, { size: 10.5, weight: 700, color: '#2e9e4f' }); }
    const ya = y2 + bh + 14;
    for (let e = 0; e <= 6; e++) D.text(g, String(e), X(e), ya, { size: 9.5, align: 'center', color: C('ink-2') });
  }
}

/* 水素原子：ボーアの模型（暗い背景に光る軌道）・エネルギー準位と遷移の矢印・スペクトル */
function a4LamHex(l) { return l >= 380 && l <= 780 ? wlHex(l) : l < 380 ? '#9b7bff' : '#c0504d'; }
function a4Draw(g, s, p, st) {
  st.paper({ world: false });
  const W = st.w, Hh = st.h, narrow = W < 640;
  const specH = narrow ? 64 : 76, bodyH = Hh - specH - 26;
  /* 原子の窓 */
  const aw = narrow ? W * 0.46 : W * 0.4, ax0 = 12, ay0 = 12, ah = bodyH - 4;
  g.save(); rrPath(g, ax0, ay0, aw, ah, 12); const bgc = g.createRadialGradient(ax0 + aw / 2, ay0 + ah / 2, 10, ax0 + aw / 2, ay0 + ah / 2, Math.max(aw, ah) * 0.7);
  bgc.addColorStop(0, '#16233a'); bgc.addColorStop(1, '#070c16'); g.fillStyle = bgc; g.fill(); g.restore();
  g.save(); rrPath(g, ax0, ay0, aw, ah, 12); g.clip();
  const acx = ax0 + aw / 2, acy = ay0 + ah / 2, rmax = Math.min(aw, ah) / 2 - 10, r1 = rmax / 36;
  for (let n = 1; n <= 6; n++) {
    const cur = n === s.n, rr = a4R(n, r1);
    if (cur) { g.save(); g.shadowColor = '#7fb2ff'; g.shadowBlur = 10; D.circle(g, acx, acy, rr, null, 'rgba(150,195,255,0.85)', 1.8); g.restore(); }
    else D.circle(g, acx, acy, rr, null, 'rgba(140,175,230,0.22)', 1);
    if (n >= 2) D.text(g, `n＝${n}`, acx + rr * 0.707 + 3, acy - rr * 0.707 - 2, { size: 9.5, color: cur ? '#cfe0ff' : 'rgba(170,195,235,0.55)' });
  }
  for (const ph of s.photons) {
    const L = 46, r0 = ph.r, col = a4LamHex(ph.lam), al = clamp(1 - ph.r / 600, 0.1, 1);
    kPhoton(g, acx + Math.cos(ph.a) * r0, acy + Math.sin(ph.a) * r0, acx + Math.cos(ph.a) * (r0 + L), acy + Math.sin(ph.a) * (r0 + L), col, { amp: 5, wl: clamp(ph.lam / 50, 6, 18), ph: s.t * 6, w: 2, alpha: al });
  }
  kGlow(g, acx, acy, 10, '#ff6b6b', 0.6);
  kParticle(g, acx, acy, 3.6, '#ff4d4d', 1.8);
  const er = a4R(s.n, r1);
  g.save(); g.lineCap = 'round';
  for (let i = 1; i <= 14; i++) { const a0 = s.ang - i * 0.06; g.strokeStyle = `rgba(110,170,255,${0.5 * (1 - i / 14)})`; g.lineWidth = 3; g.beginPath(); g.arc(acx, acy, er, a0 - 0.06, a0); g.stroke(); }
  g.restore();
  kParticle(g, acx + er * Math.cos(s.ang), acy + er * Math.sin(s.ang), 4.2, '#4f9dff', 2.6);
  g.restore();
  n1FitText(g, 'ボーアの模型（半径は n² に比例。n＝1 は大きめ）', ax0 + 10, ay0 + ah - 10, aw - 20, { lines: 2, size: 10.5, color: '#b8c8e4' });
  /* エネルギー準位 */
  const lx0 = ax0 + aw + (narrow ? 10 : 26), lx1 = W - 14, ly0 = 34, ly1 = bodyH - 12;
  const yOf = n => { const E = -13.6 / (n * n); return ly1 - (ly1 - ly0) * Math.pow((E + 13.6) / 13.6, 1.8); };
  const labW = narrow ? 30 : 40;
  D.text(g, 'エネルギー準位', lx0, 16, { size: 12, weight: 800 });
  D.line(g, lx0 + labW, ly0 - 10, lx1, ly0 - 10, rgba(C('ink-3'), 0.7), 1, [3, 3]);
  D.text(g, '0 eV（n＝∞）', lx1, ly0 - 14, { size: 9.5, align: 'right', color: C('ink-2') });
  for (let n = 1; n <= 6; n++) {
    const y = yOf(n), cur = n === s.n;
    if (cur) { g.save(); g.shadowColor = rgba(C('accent'), 0.8); g.shadowBlur = 8; D.line(g, lx0 + labW, y, lx1, y, C('ink'), 2.6); g.restore(); }
    else D.line(g, lx0 + labW, y, lx1, y, rgba(C('ink-2'), 0.8), 1.2);
    if (n <= 5) D.text(g, `n＝${n}`, lx0 + labW - 4, y + 4, { size: 10.5, align: 'right', weight: cur ? 800 : 400, color: cur ? C('ink') : C('ink-2') });
    else D.text(g, `n＝${n}`, lx1, y - 3, { size: 9.5, align: 'right', weight: cur ? 800 : 400, color: cur ? C('ink') : C('ink-2') });
    if (n <= 4) D.text(g, `${fmt(-13.6 / (n * n), 3)} eV`, lx1, y + (n === 4 ? 11 : -4), { size: 9.5, align: 'right', color: C('ink-2') });
  }
  if (s.n > 1 || s.trans) {
    const cy = yOf(s.n), ex = lx0 + labW + 8 + (narrow ? 0 : 6);
    if (s.n > 1) kParticle(g, ex, cy, 3.4, '#3b7dff', 2.2);
  }
  /* 遷移の矢印（最近のものほど濃い）。系列ごとに列を分ける */
  const colW = (lx1 - lx0 - labW - 30) / 3;
  const trs = (s.trans || []).filter(tr => s.t - tr.t < 4);
  for (const tr of trs) {
    const col = a4LamHex(tr.lam), al = clamp(1 - (s.t - tr.t) / 4, 0.15, 1);
    const x = lx0 + labW + 24 + Math.min(2, tr.to - 1) * colW + (tr.from - tr.to - 1) * Math.min(12, colW / 6);
    g.save(); g.globalAlpha = al; D.arrow(g, x, yOf(tr.from), x, yOf(tr.to), col, 2.6); g.restore();
  }
  if (s.last) {
    const tr = s.last, x = lx0 + labW + 24 + Math.min(2, tr.to - 1) * colW + (tr.from - tr.to - 1) * Math.min(12, colW / 6);
    kLabel(g, `${fmt(tr.lam, 4)} nm`, x + 8, (yOf(tr.from) + yOf(tr.to)) / 2 + 4, { color: C('ink'), weight: 700 });
  }
  const sNames = ['ライマン', 'バルマー', 'パッシェン'];
  if (colW > 52) sNames.forEach((nm, i) => D.text(g, nm, lx0 + labW + 24 + i * colW, ly1 + 12, { size: 9.5, color: C('ink-2'), align: 'left' }));
  /* スペクトル */
  const sx0 = 14, sx1 = W - 14, sy = Hh - specH + 4, sh = specH - 30, lo = Math.log(80), hi = Math.log(2000);
  const SX = l => sx0 + (sx1 - sx0) * (Math.log(l) - lo) / (hi - lo);
  g.save(); rrPath(g, sx0, sy, sx1 - sx0, sh, 5); g.fillStyle = '#05070b'; g.fill(); g.clip();
  for (let l = 380; l <= 780; l += 2) D.rect(g, SX(l), sy + sh - 5, SX(l + 2) - SX(l) + 0.6, 5, wlColor(l, 0.55));
  let maxc = 1; for (const v of s.lines.values()) maxc = Math.max(maxc, v.c);
  g.globalCompositeOperation = 'lighter';
  for (const v of s.lines.values()) {
    const a = 0.35 + 0.65 * Math.min(1, v.c / Math.max(3, maxc * 0.5)), col = a4LamHex(v.lam), x = SX(v.lam);
    const gr = g.createLinearGradient(x - 7, 0, x + 7, 0); gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(0.5, rgba(col, 0.55 * a)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr; g.fillRect(x - 7, sy, 14, sh - 5);
    D.rect(g, x - 1, sy + 1, 2, sh - 7, rgba(mixHex(col, '#ffffff', 0.35), a));
  }
  g.restore();
  for (const [l, lab] of [[100, '100'], [200, '200'], [500, '500'], [1000, '1000'], [2000, '2000 nm']]) D.text(g, lab, Math.min(SX(l), sx1 - 2), sy + sh + 12, { size: 9.5, align: l === 2000 ? 'right' : 'center', color: C('ink-2') });
  D.text(g, '紫外線', SX(140), sy - 4, { size: 10, align: 'center', color: C('ink-2') });
  D.text(g, '可視光', SX(540), sy - 4, { size: 10, align: 'center', color: C('ink-2') });
  D.text(g, '赤外線', SX(1300), sy - 4, { size: 10, align: 'center', color: C('ink-2') });
  if (s.msg) kLabel(g, s.msg, ax0 + 10, ay0 + 20, { size: 11.5, color: C('ink'), weight: 700 });
}

/* 放射性崩壊：原子核を球で並べ、崩壊すると粒子が飛び出して色が変わる。右に残りの割合のグラフ */
function a5Draw(g, s, p, st) {
  st.paper({ world: false });
  const W = st.w, Hh = st.h, narrow = W < 640;
  const n = s.alive.length, cols = Math.round(Math.sqrt(n));
  const side = narrow ? Math.min(W - 28, Hh * 0.52) : Math.min(Hh - 56, W * 0.46), cell = side / cols;
  const ox = narrow ? (W - side) / 2 : 22, oy = narrow ? 34 : (Hh - side) / 2 + 8;
  g.save(); rrPath(g, ox - 8, oy - 8, side + 16, side + 16, 10); g.fillStyle = Theme.dark ? '#141a20' : '#f3efe6'; g.fill(); g.strokeStyle = rgba(C('ink-3'), 0.5); g.lineWidth = 1; g.stroke(); g.restore();
  const rA = cell * 0.42, rD = cell * 0.3;
  for (let i = 0; i < n; i++) {
    const x = ox + (i % cols + 0.5) * cell, y = oy + (Math.floor(i / cols) + 0.5) * cell;
    if (s.alive[i]) kBall(g, x, y, rA, '#f08c2e');
    else kBall(g, x, y, rD, Theme.dark ? '#5d6b78' : '#a9b6c1');
  }
  /* 崩壊したばかりの核：光と、飛び出す粒子 */
  g.save(); g.globalCompositeOperation = Theme.dark ? 'lighter' : 'source-over';
  for (let i = 0; i < n; i++) {
    const f = s.flash[i]; if (!(f > 0)) continue;
    const x = ox + (i % cols + 0.5) * cell, y = oy + (Math.floor(i / cols) + 0.5) * cell, k = 1 - f;
    D.circle(g, x, y, cell * (0.5 + 1.6 * k), null, rgba('#ffcc33', f * 0.9), 1.6);
    const a = (i * 2.399) % TAU, d = cell * (0.4 + 3.2 * k);
    kParticle(g, x + Math.cos(a) * d, y + Math.sin(a) * d, Math.max(1.4, cell * 0.16), '#ffd84a', 2.2);
  }
  g.restore();
  const ly = oy - 18;
  kBall(g, ox + 6, ly - 4, 5, '#f08c2e'); D.text(g, 'まだ崩壊していない原子核', ox + 16, ly, { size: 11, color: C('ink-2') });
  const lx2 = ox + 172;
  kBall(g, lx2, ly - 4, 4, '#a9b6c1'); D.text(g, '崩壊した', lx2 + 9, ly, { size: 11, color: C('ink-2') });
  /* グラフ */
  const G = narrow ? { x0: 48, x1: W - 16, y1: oy + side + 34, y0: Hh - 26 } : { x0: ox + side + 64, x1: W - 22, y1: 40, y0: Hh - 40 };
  const { x0: gx0, x1: gx1, y0: gy0, y1: gy1 } = G;
  if (gx1 - gx0 > 80 && gy0 - gy1 > 50) {
    kPlot(g, gx0, gy1, gx1 - gx0, gy0 - gy1);
    const tmax = Math.max(4 * p.T, s.t), X = t => gx0 + (gx1 - gx0) * t / tmax, Y = f => gy0 - (gy0 - gy1) * f;
    for (let k = 0; k * p.T <= tmax + 1e-9; k++) { const x = X(k * p.T); D.line(g, x, gy1, x, gy0, rgba(C('ink-3'), 0.25)); D.text(g, k ? `${k}T` : '0', x, gy0 + 14, { size: 10.5, align: 'center', color: C('ink-2') }); }
    for (const f of [1, 0.5, 0.25, 0.125]) { const y = Y(f); D.line(g, gx0, y, gx1, y, rgba(C('ink-3'), 0.25)); D.text(g, f === 1 ? '1' : f === 0.5 ? '1/2' : f === 0.25 ? '1/4' : '1/8', gx0 - 6, y + 4, { size: 10.5, align: 'right', color: C('ink-2') }); }
    D.line(g, gx0, gy0, gx1, gy0, C('ink-2'), 1.2); D.line(g, gx0, gy0, gx0, gy1, C('ink-2'), 1.2);
    D.text(g, '残りの割合 N/N₀', gx0, gy1 - 10, { size: 11, weight: 700 });
    D.text(g, '時間', gx1, gy0 - 6, { size: 10.5, align: 'right', color: C('ink-2') });
    if (p.theory) {
      g.save(); g.strokeStyle = C('q-force'); g.setLineDash([6, 4]); g.lineWidth = 1.6; g.beginPath();
      for (let i = 0; i <= 120; i++) { const t = tmax * i / 120, x = X(t), y = Y(Math.pow(0.5, t / p.T)); i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke(); g.restore();
      for (let k = 1; k <= 3; k++) if (k * p.T <= tmax) D.circle(g, X(k * p.T), Y(Math.pow(0.5, k)), 3.5, C('sheet'), C('q-force'), 1.5);
    }
    const pts = s.hist.map(([t, N]) => [X(t), Y(N / n)]);
    kFillUnder(g, pts, gy0, '#f08c2e', 0.4, 0.05);
    g.save(); g.strokeStyle = '#d9731a'; g.lineWidth = 2.4; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.restore();
    const last = pts[pts.length - 1]; if (last) kParticle(g, last[0], last[1], 3.5, '#f08c2e', 2);
    kLabel(g, `残り ${s.N} 個`, gx1 - 4, gy1 + 16, { align: 'right', size: 12, weight: 800, color: '#d9731a' });
  }
}
function a4R(n, r1) { return n === 1 ? Math.max(r1, 13) : r1 * n * n; }

