'use strict';
/* ============================================================
   熱（続き）
   ============================================================ */

/* ---------- T-02 状態変化 ---------- */
const H2O = { ci: 2.1, cw: 4.19, Lf: 334, Lv: 2257 };
defineSim({
  id: 'T-02', title: '状態変化',
  lead: '−20 ℃ の氷を一定の電力で加熱し続けます。温度が変わらない区間で、加えた熱が何に使われているかを考えてください。氷の比熱 2.1 J/(g·K)、水 4.19 J/(g·K) とします。',
  timeScale: 20, dt: 0.05, speeds: [0.5, 1, 2, 5], clockDigits: 0, watchDigits: 1,
  params: [
    { key: 'm', label: '氷の質量', sym: 'm', unit: 'g', min: 50, max: 200, step: 10, value: 100, reset: true },
    { key: 'T0', label: '氷の初めの温度', sym: 't_0', unit: '℃', min: -30, max: -5, step: 1, value: -20, reset: true },
    { key: 'P', label: 'ヒーターの電力', sym: 'P', unit: 'W', min: 100, max: 1000, step: 50, value: 500 },
  ],
  graph: { x: 't', y: 'T' },
  init() { return { H: 0, done: false }; },
  update(s, p, dt) { if (s.done) return 'pause'; s.H += p.P * dt; const st = t2State(s.H, p); if (st.steam >= p.m - 1e-9) { s.done = true; return 'pause'; } },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h, q = t2State(s.H, p);
    const narrow = W < 620;
    const cx = narrow ? W * 0.36 : W * 0.32, bw = Math.min(210, narrow ? W * 0.42 : W * 0.3), top = narrow ? Hh * 0.1 : Hh * 0.2, bh = narrow ? Hh * 0.46 : Hh * 0.56;
    const B = drawBeaker(g, cx, top, bw, bh);
    const iFrac = q.ice / p.m, wFrac = q.water / p.m;
    /* 水の深さ（水だけの体積で決める）と氷 */
    const full = bh * 0.55, wh = full * wFrac;
    const ySurf = B.bot - wh, boiling = q.T >= 100 && q.water > 0;
    if (q.water > 0.01) drawWater(g, B.l, B.r, ySurf, B.bot, { wave: boiling ? 1.6 : 0, t: s.t });
    if (boiling) drawBubbles(g, B.l, B.r, ySurf + 4, B.bot, s.t, 16, 3);
    /* 氷：6 個のかたまり。とけると小さくなり、水があれば浮かぶ */
    const tx = B.r - 52;
    /* 氷：6 個のかたまり（奥に 3 個、手前に 3 個）。ビーカーの内側（温度計より左）に必ず収める */
    const inL = B.l + 6, inR = tx - 12, pitch = (inR - inL) / 3;
    const side0 = Math.min(42, pitch / 1.4), side = side0 * Math.cbrt(Math.max(0, iFrac)), dd = side * 0.22;
    const floating = wh > side * 0.9;
    if (side > 2) for (const row of [1, 0]) for (let col = 0; col < 3; col++) {
      const i = row * 3 + col;
      let x = inL + pitch * (col + 0.5) + (row ? pitch * 0.18 : -pitch * 0.12) - dd / 2;
      x = clamp(x, inL + side * 0.6 + 1, inR - side * 0.6 - dd - 1);
      let y;
      if (floating) y = ySurf + side * 0.4 - side / 2 - (row ? side * 0.3 : 0) + Math.sin(s.t * 1.5 + i) * 1.2;      // 浮かぶ（9 割が水の中）
      else y = B.bot - side / 2 - 3 - row * side * 0.95;
      y = Math.max(y, B.top + side / 2 + dd + 4);
      drawIce(g, x, y, side, ((i * 37) % 11 - 5) * 0.03);
    }
    if (q.steam > 0 || boiling) drawSteam(g, B.l + 10, B.r - 10, B.top, s.t, 4);
    /* 温度計は差しこむ */
    drawThermometer(g, tx, top - 40, B.bot - 20, q.T, -30, 110, '', { inset: true });
    drawBeakerShine(g, B);
    drawHeater(g, cx, B.bot + 4, bw + 30, p.P / 1000, `ヒーター ${p.P} W`);
    const tx2 = Math.min(B.r + 60, W - 46);
    D.text(g, `${fmtFix(q.T, 1)} ℃`, tx2, top + bh * 0.5, { size: 22, weight: 700, align: 'center' });
    D.text(g, '温度', tx2, top + bh * 0.5 - 28, { size: 12, align: 'center', color: C('ink-2') });
    const lx = narrow ? 16 : Math.max(W * 0.62, tx2 + 56), ly0 = narrow ? B.bot + 80 : top, bw2 = clamp(W - lx - 74 - 70, 50, 140);
    const bar = (y, label, v, col) => {
      D.text(g, label, lx, y + 4, { size: 13 });
      D.rect(g, lx + 74, y - 8, bw2, 14, rgba(C('ink-3'), 0.18));
      D.rect(g, lx + 74, y - 8, bw2 * v / p.m, 14, col);
      D.text(g, `${fmtFix(v, 1)} g`, lx + 82 + bw2, y + 4, { size: 13, weight: 700 });
    };
    bar(ly0 + 20, '氷', q.ice, Theme.dark ? '#bfe3f7' : '#9fd0ea');
    bar(ly0 + 46, '水', q.water, C('water'));
    bar(ly0 + 72, '水蒸気', q.steam, rgba(C('ink-3'), 0.6));
    D.text(g, q.phase, lx, ly0 + 104, { size: 14, weight: 700, color: C('q-heat') });
    if (s.done) D.text(g, 'すべて水蒸気になりました', lx, ly0 + 126, { size: 12, color: C('ink-2') });
  },
  readouts(s, p) {
    const q = t2State(s.H, p);
    return [
      { label: '温度', sym: 't', v: q.T, unit: '℃', digits: 1 },
      { label: '加えた熱量', sym: 'Q', v: s.H / 1000, unit: 'kJ', sig: 3 },
      { label: '氷', v: q.ice, unit: 'g', digits: 1 },
      { label: '水', v: q.water, unit: 'g', digits: 1 },
      { label: '水蒸気（容器から出ていく）', v: q.steam, unit: 'g', digits: 1 },
    ];
  },
  readNote: '温度が一定の区間の長さ（時間 × 電力）を質量で割ると、融解熱・蒸発熱が求められます。',
  series: [
    { key: 'T', label: '温度', sym: 't', unit: '℃', color: 'q-heat', get: (s, p) => t2State(s.H, p).T },
    { key: 'Q', label: '加えた熱量', sym: 'Q', unit: 'kJ', get: s => s.H / 1000 },
  ],
});
function t2State(H, p) {
  const m = p.m, h1 = m * H2O.ci * (0 - p.T0), h2 = h1 + m * H2O.Lf, h3 = h2 + m * H2O.cw * 100, h4 = h3 + m * H2O.Lv;
  if (H < h1) return { T: p.T0 + H / (m * H2O.ci), ice: m, water: 0, steam: 0, phase: '氷の温度が上がっている' };
  if (H < h2) { const melt = (H - h1) / H2O.Lf; return { T: 0, ice: m - melt, water: melt, steam: 0, phase: '融解している（0 ℃）' }; }
  if (H < h3) return { T: (H - h2) / (m * H2O.cw), ice: 0, water: m, steam: 0, phase: '水の温度が上がっている' };
  const boil = Math.min(m, (H - h3) / H2O.Lv);
  return { T: 100, ice: 0, water: m - boil, steam: boil, phase: '沸騰している（100 ℃）' };
}

/* ---------- T-05 熱機関とヒートポンプ ----------
   1 mol の単原子分子理想気体を入れたシリンダーを、ピストン・連接棒・はずみ車でつなぐ。
   はずみ車の回転角からピストンの位置（＝体積）が決まり、各過程の式で温度と圧力を求める。
   シリンダーの下の台車が、高温熱源・断熱材・低温熱源を入れかえる。 */
const T5_LAM = 1 / 2.8;              // クランク半径 ÷ 連接棒の長さ
const T5_PC = 5;                     // はずみ車 1 回転の時間 [s]（速さ 1 倍）
/* はずみ車の角 θ（0：上死点＝体積最小、π：下死点）に対するピストンの位置（0〜1） */
const t5Pos = th => ((1 - Math.cos(th)) + (1 / T5_LAM) * (1 - Math.sqrt(1 - T5_LAM * T5_LAM * Math.sin(th) ** 2))) / 2;
function t5Theta(u, expand) {
  let a = 0, b = Math.PI; u = clamp(u, 0, 1);
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (t5Pos(m) < u) a = m; else b = m; }
  const th = (a + b) / 2; return expand ? th : TAU - th;
}
function t5Build(p) {
  const R = RGAS, Cv = 1.5 * R, Cp = 2.5 * R, legs = [];
  /* kind：iso 等温・adi 断熱・ich 定積・ipr 定圧。src：熱のやりとりの相手（hot・ins・cold・fire・exhaust） */
  const add = (kind, V1, V2, T1, T2, src, name, lab) => {
    let Q = 0, W = 0;
    if (kind === 'iso') { Q = W = R * T1 * Math.log(V2 / V1); }
    else if (kind === 'adi') { W = -Cv * (T2 - T1); }
    else if (kind === 'ich') { Q = Cv * (T2 - T1); }
    else { const P = R * T1 / V1; W = P * (V2 - V1); Q = Cp * P * (V2 - V1) / R; }
    legs.push({ kind, V1, V2, T1, T2, src, name, lab, Q, W });
  };
  const adT = (T1, V1, V2) => T1 * Math.pow(V1 / V2, 2 / 3);
  let tray = null, Th = 0, Tc = 0;
  if (p.cyc === 'carnot' || p.cyc === 'hp') {
    const hp = p.cyc === 'hp';
    const heat = p.ac !== 'cool';
    if (!hp) { Th = p.Th; Tc = Math.min(p.Tc, Th - 5); }
    else if (heat) { Th = p.Tin; Tc = Math.min(p.Tout, Th - 3); }
    else { Tc = p.Tin; Th = Math.max(p.Tout, Tc + 3); }
    const VA = hp ? 0.016 : 0.012, VB = VA * p.rv, k = Math.pow(Th / Tc, 1.5), VC = VB * k, VD = VA * k;
    if (!hp) {
      add('iso', VA, VB, Th, Th, 'hot', '等温膨張：高温熱源から熱を受け取る', 'A');
      add('adi', VB, VC, Th, Tc, 'ins', '断熱膨張：温度が下がる', 'B');
      add('iso', VC, VD, Tc, Tc, 'cold', '等温圧縮：低温熱源へ熱を捨てる', 'C');
      add('adi', VD, VA, Tc, Th, 'ins', '断熱圧縮：温度が上がる', 'D');
    } else {
      add('adi', VA, VD, Th, Tc, 'ins', heat ? '膨張弁：一気に膨張して外気より冷たくなる' : '膨張弁：一気に膨張して室温より冷たくなる', 'A');
      add('iso', VD, VC, Tc, Tc, 'cold', heat ? '室外機：外気から熱をくみ上げる' : '室内機：部屋から熱をうばう', 'D');
      add('adi', VC, VB, Tc, Th, 'ins', heat ? '圧縮機：圧縮されて室温より熱くなる' : '圧縮機：圧縮されて外気より熱くなる', 'C');
      add('iso', VB, VA, Th, Th, 'hot', heat ? '室内機：部屋へ熱を出す' : '室外機：外へ熱を捨てる', 'B');
    }
    tray = hp ? null : ['hot', 'ins', 'cold'];
  } else if (p.cyc === 'otto') {
    const V1 = 0.04, V2 = V1 / p.r, T1 = 300, T2 = adT(T1, V1, V2), T3 = Math.max(p.T3, T2 + 50), T4 = adT(T3, V2, V1);
    add('adi', V1, V2, T1, T2, 'ins', '圧縮：断熱圧縮で温度が上がる', 'A');
    add('ich', V2, V2, T2, T3, 'fire', '点火：燃料が燃えて定積で加熱', 'B');
    add('adi', V2, V1, T3, T4, 'ins', '膨張：断熱膨張でピストンを押す', 'C');
    add('ich', V1, V1, T4, T1, 'exhaust', '排気：熱いガスを捨てて入れかえる', 'D');
    Th = T3; Tc = T1;
  } else {
    const p1 = 1e5, p2 = p.p2 * 1e5, V1 = 0.015, V2 = p.V2 / 1000;
    add('ich', V1, V1, p1 * V1 / R, p2 * V1 / R, 'hot', '定積加熱', 'A');
    add('ipr', V1, V2, p2 * V1 / R, p2 * V2 / R, 'hot', '定圧膨張', 'B');
    add('ich', V2, V2, p2 * V2 / R, p1 * V2 / R, 'cold', '定積冷却', 'C');
    add('ipr', V2, V1, p1 * V2 / R, p1 * V1 / R, 'cold', '定圧圧縮', 'D');
    Th = p2 * V2 / R; Tc = p1 * V1 / R; tray = ['hot', 'cold'];
  }
  let Vmin = Infinity, Vmax = 0; for (const l of legs) { Vmin = Math.min(Vmin, l.V1, l.V2); Vmax = Math.max(Vmax, l.V1, l.V2); }
  const u = V => (V - Vmin) / (Vmax - Vmin);
  let t0 = 0;
  for (const l of legs) {
    if (l.kind === 'ich') { const exp = l.V1 === Vmin ? true : false; l.th1 = l.th2 = u(l.V1) > 0.5 ? Math.PI : 0; l.dur = p.cyc === 'otto' ? 0.45 : 1.4; }
    else { const ex = l.V2 > l.V1; l.th1 = t5Theta(u(l.V1), ex); l.th2 = t5Theta(u(l.V2), ex); if (!ex && l.th1 < 1e-9) l.th1 = TAU; if (ex && l.th2 < l.th1) l.th2 += TAU; l.dur = (l.th2 - l.th1) / TAU * T5_PC; }
    if (l.th1 === 0 && l.kind !== 'ich' && l.V2 < l.V1) l.th1 = TAU;
    l.t0 = t0; t0 += l.dur;
  }
  const Qin = legs.reduce((a, l) => a + Math.max(0, l.Q), 0), Qout = legs.reduce((a, l) => a - Math.min(0, l.Q), 0), W = legs.reduce((a, l) => a + l.W, 0);
  return { legs, Vmin, Vmax, period: t0, tray, Th, Tc, Qin, Qout, W, hp: p.cyc === 'hp' };
}
/* 過程の途中（割合 f）の状態 */
function t5At(c, l, f) {
  const R = RGAS;
  if (l.kind === 'ich') { const T = lerp(l.T1, l.T2, f); return { V: l.V1, T, p: R * T / l.V1, th: l.th1 }; }
  let th = lerp(l.th1, l.th2, f), V = c.Vmin + (c.Vmax - c.Vmin) * t5Pos(th);
  if (f <= 0) V = l.V1; else if (f >= 1) V = l.V2;
  let T;
  if (l.kind === 'iso') T = l.T1;
  else if (l.kind === 'adi') T = l.T1 * Math.pow(l.V1 / V, 2 / 3);
  else T = (R * l.T1 / l.V1) * V / R;
  return { V, T, p: R * T / V, th };
}
function t5Now(s) {
  const c = s.c; let k = 0; while (k < c.legs.length - 1 && s.ph >= c.legs[k].t0 + c.legs[k].dur) k++;
  const l = c.legs[k], f = clamp((s.ph - l.t0) / l.dur, 0, 1);
  return Object.assign({ k, l, f }, t5At(c, l, f));
}
defineSim({
  id: 'T-05', title: '熱機関とヒートポンプ',
  lead: '1 mol の単原子分子理想気体を入れたシリンダーが、はずみ車を回します。シリンダーの下の台が高温熱源・断熱材・低温熱源を入れかえ、気体は p-V 図の上を一周します。囲まれた面積が 1 サイクルの仕事です。逆向きに回すと、仕事を使って冷たい側から暖かい側へ熱を運ぶヒートポンプ（エアコンの暖房）になります。',
  speeds: [0.5, 1, 2], tools: ['watch'], stageHeight: 'clamp(540px, 80vh, 780px)',
  params: [
    { key: 'cyc', label: 'サイクル', type: 'seg', value: 'carnot', reset: true, options: [{ label: 'カルノー機関', value: 'carnot' }, { label: 'ガソリン機関（オットー）', value: 'otto' }, { label: '定積・定圧', value: 'box' }, { label: 'エアコン（ヒートポンプ）', value: 'hp' }] },
    { key: 'ac', label: '運転', type: 'seg', value: 'heat', options: [{ label: '暖房', value: 'heat' }, { label: '冷房', value: 'cool' }], show: p => p.cyc === 'hp' },
    { key: 'Th', label: '高温熱源', sym: 'T_H', unit: 'K', min: 300, max: 1000, step: 10, value: 600, reset: true, show: p => p.cyc === 'carnot' },
    { key: 'Tc', label: '低温熱源', sym: 'T_L', unit: 'K', min: 200, max: 900, step: 10, value: 300, reset: true, show: p => p.cyc === 'carnot' },
    { key: 'Tin', label: '室温', unit: 'K', min: 283, max: 303, step: 1, value: 295, reset: true, show: p => p.cyc === 'hp' },
    { key: 'Tout', label: '外気の温度', unit: 'K', min: 253, max: 313, step: 1, value: 273, reset: true, show: p => p.cyc === 'hp' },
    { key: 'rv', label: '等温過程の体積比', sym: 'V_B/V_A', min: 1.5, max: 4, step: 0.1, value: 2.5, reset: true, show: p => p.cyc === 'carnot' || p.cyc === 'hp' },
    { key: 'r', label: '圧縮比', sym: 'ε', min: 3, max: 12, step: 0.5, value: 8, reset: true, show: p => p.cyc === 'otto' },
    { key: 'T3', label: '燃焼後の最高温度', sym: 'T_3', unit: 'K', min: 1000, max: 2500, step: 50, value: 1800, reset: true, show: p => p.cyc === 'otto' },
    { key: 'p2', label: '高いほうの圧力', sym: 'p_2', unit: '×10⁵ Pa', min: 1.5, max: 4, step: 0.1, value: 2, reset: true, show: p => p.cyc === 'box' },
    { key: 'V2', label: '大きいほうの体積', sym: 'V_2', unit: 'L', min: 30, max: 60, step: 1, value: 45, reset: true, show: p => p.cyc === 'box' },
  ],
  graph: { x: 't', y: 'T' },
  /* 暖房と冷房を切りかえたら、その季節らしい温度にする（冬：室温 22 ℃・外気 0 ℃、夏：室温 26 ℃・外気 35 ℃） */
  onParam(key, s, p, r) {
    if (key !== 'ac') return;
    const [ti, to] = p.ac === 'cool' ? [299, 308] : [295, 273];
    p.Tin = ti; p.Tout = to; r.setParamValue('Tin', ti); r.setParamValue('Tout', to); r.reset();
  },
  init(p) {
    const c = t5Build(p), parts = [];
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 46; i++) { const a = rnd() * TAU; parts.push({ x: rnd(), y: rnd(), dx: Math.cos(a), dy: Math.sin(a), q: 0.7 + 0.6 * rnd() }); }
    const s = { c, ph: 0, n: 0, parts, tray: 0, flash: 0, puff: [] };
    const n = t5Now(s); s.tray = c.tray ? Math.max(0, c.tray.indexOf(n.l.src)) : 0; s.Lprev = n.V / c.Vmax;
    return s;
  },
  update(s, p, dt) {
    const c = s.c, k0 = t5Now(s).k;
    s.ph += dt; if (s.ph >= c.period) { s.ph -= c.period; s.n++; }
    const n = t5Now(s);
    if (n.k !== k0 && n.l.src === 'fire') s.flash = 1;
    if (n.l.src === 'exhaust' && Math.random() < dt * 14) s.puff.push({ x: 0, y: 0, a: 0, vx: -10 - Math.random() * 14, vy: -26 - Math.random() * 16 });
    s.flash = Math.max(0, s.flash - dt * 2.2);
    for (const q of s.puff) { q.x += q.vx * dt; q.y += q.vy * dt; q.a += dt; }
    s.puff = s.puff.filter(q => q.a < 1.4);
    if (c.tray) { const tg = Math.max(0, c.tray.indexOf(n.l.src)); s.tray += (tg - s.tray) * Math.min(1, dt * 7); }
    /* 気体分子：速さは √T に比例。ピストンが動いた分だけ位置も伸び縮みさせる */
    const L = n.V / c.Vmax, sc = L / (s.Lprev || L), sp = 0.55 * Math.sqrt(n.T / Math.sqrt(c.Th * c.Tc));
    for (const q of s.parts) {
      q.x *= sc; q.x += q.dx * sp * q.q * dt; q.y += q.dy * sp * q.q * dt * 1.3;
      if (q.x < 0) { q.x = -q.x; q.dx = Math.abs(q.dx); } if (q.x > L) { q.x = 2 * L - q.x; q.dx = -Math.abs(q.dx); }
      if (q.y < 0) { q.y = -q.y; q.dy = Math.abs(q.dy); } if (q.y > 1) { q.y = 2 - q.y; q.dy = -Math.abs(q.dy); }
      q.x = clamp(q.x, 0, L);
    }
    s.Lprev = L;
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, H = st.h, wide = W >= 700, m = 10;
    let Pa, Pp, Pf;
    if (wide) { const aw = Math.round(W * 0.53); Pa = { x: m, y: m, w: aw - m * 1.5, h: H - 2 * m }; const rx = aw + m * 0.5, rw = W - rx - m, ph = Math.round((H - 3 * m) * 0.56); Pp = { x: rx, y: m, w: rw, h: ph }; Pf = { x: rx, y: m * 2 + ph, w: rw, h: H - ph - 3 * m }; }
    else { const ah = Math.round((H - 4 * m) * 0.47), ph = Math.round((H - 4 * m) * 0.29); Pa = { x: m, y: m, w: W - 2 * m, h: ah }; Pp = { x: m, y: 2 * m + ah, w: W - 2 * m, h: ph }; Pf = { x: m, y: 3 * m + ah + ph, w: W - 2 * m, h: H - ah - ph - 4 * m }; }
    const n = t5Now(s);
    if (s.c.hp) t5Aircon(g, s, p, Pa, n); else t5Apparatus(g, s, p, Pa, n);
    t5PV(g, s, p, Pp, n);
    t5Flow(g, s, p, Pf, n);
  },
  readouts(s, p) {
    const c = s.c;
    if (c.hp && p.ac !== 'cool') return [
      { label: '部屋へ出す熱（1 サイクル）', sym: 'Q_1', v: c.Qout, unit: 'J', sig: 4 },
      { label: '外気からくみ上げる熱', sym: 'Q_2', v: c.Qin, unit: 'J', sig: 4 },
      { label: '圧縮機のモーターがする仕事', sym: 'W', v: -c.W, unit: 'J', sig: 4 },
      { label: '暖房の成績係数 Q₁／W', v: c.Qout / -c.W, unit: '', digits: 2 },
      { label: '電気ヒーターなら', v: 1, unit: '', digits: 2 },
    ];
    if (c.hp) return [
      { label: '部屋からうばう熱（1 サイクル）', sym: 'Q_2', v: c.Qin, unit: 'J', sig: 4 },
      { label: '外へ捨てる熱', sym: 'Q_1', v: c.Qout, unit: 'J', sig: 4 },
      { label: '圧縮機のモーターがする仕事', sym: 'W', v: -c.W, unit: 'J', sig: 4 },
      { label: '冷房の成績係数 Q₂／W', v: c.Qin / -c.W, unit: '', digits: 2 },
    ];
    let Tmax = 0, Tmin = Infinity; for (const l of c.legs) { Tmax = Math.max(Tmax, l.T1, l.T2); Tmin = Math.min(Tmin, l.T1, l.T2); }
    return [
      { label: '受け取る熱（1 サイクル）', sym: 'Q_1', v: c.Qin, unit: 'J', sig: 4 },
      { label: '捨てる熱', sym: 'Q_2', v: c.Qout, unit: 'J', sig: 4 },
      { label: 'する仕事 Q₁ − Q₂', sym: 'W', v: c.W, unit: 'J', sig: 4 },
      { label: '熱効率 W／Q₁', sym: 'e', v: c.W / c.Qin * 100, unit: '%', digits: 1 },
      { label: '同じ最高・最低温度のカルノー効率', v: (1 - Tmin / Tmax) * 100, unit: '%', digits: 1 },
    ];
  },
  readNote: 'カルノー機関の熱効率は e ＝ 1 − T_L／T_H で、二つの熱源の温度の差が大きいほど大きくなります。逆に回すエアコン（ヒートポンプ）の成績係数は、暖房で T_H／(T_H − T_L)、冷房で T_L／(T_H − T_L) です。温度の差が小さいほど、少ない仕事で多くの熱を運べます。実際のエアコンでは冷媒が液体と気体のあいだで変化し、膨張弁では仕事を取り出しませんが、ここでは理想気体の逆カルノーサイクルとして考えています。',
  series: [{ key: 'T', label: '気体の温度', sym: 'T', unit: 'K', color: 'q-heat', get: s => t5Now(s).T }],
});
/* 熱源の色（台の上の板） */
const T5_SRC = {
  hot: { col: '#e4572e', dark: '#9c2f12' }, cold: { col: '#4f9be0', dark: '#1f5f9c' }, ins: { col: '#c9a477', dark: '#7d6038' },
};
function t5Wavy(g, x, y0, y1, col, t, a = 1) {
  g.save(); g.strokeStyle = rgba(col, 0.9 * a); g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath();
  for (let i = 0; i <= 20; i++) { const u = i / 20, yy = lerp(y0, y1, u), xx = x + Math.sin(u * 9 - t * 7) * 3; i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); }
  g.stroke(); g.restore();
  D.arrow(g, x + Math.sin(9 - t * 7) * 3, y1 - Math.sign(y1 - y0) * 6, x + Math.sin(9 - t * 7) * 3, y1 + Math.sign(y1 - y0) * 2, rgba(col, a), 2.2, 8);
}
function t5Apparatus(g, s, p, P, n) {
  const c = s.c, hp = c.hp, otto = p.cyc === 'otto', box = p.cyc === 'box', tw = performance.now() / 1000, narrow = P.w < 420;
  nvPanel(g, P, C('rule'));
  nvClip(g, P);
  /* 縦置きのシリンダー：下にシリンダーヘッド（熱源の台に接する）、上にピストン・連接棒・はずみ車 */
  const q = c.Vmin / (c.Vmax - c.Vmin), burners = !!c.tray && !hp && !box;
  const trayH = c.tray ? clamp(P.h * 0.085, 22, 40) : 0;
  const trayY = P.y + P.h - (burners ? 46 : 14) - trayH, wall = 7;
  const yb = (c.tray ? trayY - 1 : P.y + P.h - 40) - wall;           // 気体の下の面（ヘッドの内側）
  const topY = P.y + 66, Hav = yb - topY;
  let rc = clamp((Hav - 12) / (6.98 + 2 * q), 18, 90);
  const Lr = rc / T5_LAM, tp = clamp(rc * 0.34, 12, 26), Lc = 2 * rc * q, Rf = rc + 12;
  const bore = clamp(rc * 1.55, 40, narrow ? 84 : 120), xc = P.x + P.w * (narrow ? 0.5 : 0.46);
  const yf = yb - Lc - tp / 2 - Lr - rc;                               // はずみ車の軸
  const th = n.th, pinX = xc - rc * Math.sin(th), pinY = yf + rc * Math.cos(th);
  const u = (n.V - c.Vmin) / (c.Vmax - c.Vmin), face = yb - Lc - 2 * rc * u, wrist = face - tp / 2;
  const cylTop = yb - Lc - 2 * rc - tp - 6, xl = xc - bore / 2, xr = xc + bore / 2;
  let Tlo = Infinity, Thi = 0; for (const l of c.legs) { Tlo = Math.min(Tlo, l.T1, l.T2); Thi = Math.max(Thi, l.T1, l.T2); }
  Tlo -= 10; Thi += 10;
  /* ---- 熱源の台（左右にすべって入れかわる） ---- */
  const bw = bore + 2 * wall + (narrow ? 8 : 26);
  if (c.tray) {
    c.tray.forEach((k, i) => {
      const bx = xc - bw / 2 + (i - s.tray) * (bw + 12), S = T5_SRC[k], Tk = k === 'hot' ? c.Th : k === 'cold' ? c.Tc : null;
      if (k === 'hot') kGlow(g, bx + bw / 2, trayY + trayH / 2, bw * 0.6, '#ff6a2a', hp ? 0.2 : 0.4);
      kBox(g, bx, trayY, bw, trayH, S.col, { r: 5 });
      if (k === 'ins') { g.save(); g.fillStyle = 'rgba(90,60,30,0.35)'; for (let j = 0; j < bw * trayH / 50; j++) g.fillRect(bx + 3 + ((j * 37) % (bw - 6)), trayY + 3 + ((j * 23) % (trayH - 6)), 2, 2); g.restore(); }
      if (k === 'cold') for (let j = 0; j < Math.floor((bw - 8) / 26); j++) { g.save(); rrPath(g, bx + 7 + j * 26, trayY + trayH * 0.22, 18, trayH * 0.56, 4); g.fillStyle = 'rgba(235,247,255,0.7)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 1; g.stroke(); g.restore(); }
      if (k === 'hot' && box) { g.save(); g.strokeStyle = 'rgba(255,230,180,0.95)'; g.lineWidth = 2; g.beginPath(); for (let x = bx + 8; x < bx + bw - 8; x++) { const yy = trayY + trayH / 2 + Math.sin((x - bx) * 0.45) * trayH * 0.25; x === bx + 8 ? g.moveTo(x, yy) : g.lineTo(x, yy); } g.stroke(); g.restore(); }
      if (k === 'hot' && burners) for (let j = 0; j < 2; j++) htBurner(g, bx + bw * (0.3 + 0.4 * j), trayY + trayH + 1, tw + j, 0.42);
      const name = k === 'ins' ? '断熱材' : hp ? (k === 'hot' ? '室内' : '外気') : box ? (k === 'hot' ? 'ヒーター' : '冷却器') : (k === 'hot' ? '高温熱源' : '低温熱源');
      const lab = Tk && !box ? (narrow ? `${fmtFix(Tk, 0)} K` : `${name} ${fmtFix(Tk, 0)} K`) : name;
      nvChip(g, bx + bw / 2, trayY + trayH / 2, lab, S.dark, { size: narrow ? 10 : 11, align: 'center' });
    });
  }
  /* ---- シリンダーの中の気体 ---- */
  const gasCol = kTemp(n.T, Tlo, Thi);
  const fire = otto && n.l.src === 'fire';
  g.save(); g.fillStyle = rgba(gasCol, 0.2 + (fire ? 0.3 : 0) + 0.25 * s.flash); g.fillRect(xl, face, bore, yb - face); g.restore();
  const L = n.V / c.Vmax;
  for (const qq of s.parts) kBall(g, xl + 4 + qq.y * (bore - 8), yb - 3 - (qq.x / L) * (yb - face - 6), narrow ? 2.6 : 3.4, gasCol, 'rgba(0,0,0,0.25)');
  /* 壁・ヘッド */
  kMetal(g, xl - wall, cylTop, wall, yb - cylTop + wall, '#9aa4ad', { vert: true });
  kMetal(g, xr, cylTop, wall, yb - cylTop + wall, '#9aa4ad', { vert: true });
  kMetal(g, xl - wall - 4, yb, bore + 2 * wall + 8, wall, '#8b959e');
  if (!c.tray) {
    /* ガソリン機関：ヘッドの下に点火プラグ、横に排気管 */
    for (let j = 0; j < 4; j++) kMetal(g, xl - wall - 14, cylTop + 10 + j * (yb - cylTop) / 4.4, 10, 4, '#a7b0b8');
    for (let j = 0; j < 4; j++) kMetal(g, xr + wall + 4, cylTop + 10 + j * (yb - cylTop) / 4.4, 10, 4, '#a7b0b8');
    kMetal(g, xc - 5, yb + wall, 10, 16, '#d9dde1', { vert: true }); D.rect(g, xc - 3, yb + wall + 16, 6, 6, '#5a5f66');
    if (fire || s.flash > 0) kGlow(g, xc, yb - 8, 20 + 46 * s.flash + (fire ? 10 : 0), '#ffb020', 0.5 + 0.5 * s.flash);
    const ex = xr + wall, ey = yb - 16, open = n.l.src === 'exhaust';
    kMetal(g, ex, ey - 6, 26, 12, open ? '#8f8a80' : '#7f8890');
    for (const pf of s.puff) { const a = 1 - pf.a / 1.4; g.save(); g.fillStyle = `rgba(130,130,130,${0.4 * a})`; g.beginPath(); g.arc(ex + 30 - pf.x * 1.2, ey + pf.y * 0.8, 4 + pf.a * 10, 0, TAU); g.fill(); g.restore(); }
  }
  /* ピストン・連接棒・はずみ車 */
  kMetal(g, xl + 1, face - tp, bore - 2, tp, '#b8c1c9', { r: 2 });
  for (let j = 1; j <= 2; j++) D.line(g, xl + 2, face - tp + j * 4, xr - 2, face - tp + j * 4, 'rgba(40,40,40,0.35)', 1);
  g.save(); g.lineCap = 'round'; g.strokeStyle = '#5b646d'; g.lineWidth = narrow ? 7 : 9; g.beginPath(); g.moveTo(xc, wrist); g.lineTo(pinX, pinY); g.stroke();
  g.strokeStyle = '#a9b2ba'; g.lineWidth = narrow ? 3.5 : 5; g.beginPath(); g.moveTo(xc, wrist); g.lineTo(pinX, pinY); g.stroke(); g.restore();
  D.circle(g, xc, wrist, 4, '#3d444b');
  g.save(); g.translate(xc, yf); g.rotate(th);
  const fg = g.createRadialGradient(-Rf * 0.3, -Rf * 0.3, 2, 0, 0, Rf); fg.addColorStop(0, '#c5ccd2'); fg.addColorStop(1, '#6d767e');
  g.fillStyle = fg; g.beginPath(); g.arc(0, 0, Rf, 0, TAU); g.arc(0, 0, Rf - 8, 0, TAU, true); g.fill();
  g.strokeStyle = '#7e8790'; g.lineWidth = 4; for (let j = 0; j < 5; j++) { const a = j * TAU / 5 + 0.3; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * (Rf - 7), Math.sin(a) * (Rf - 7)); g.stroke(); }
  g.restore();
  D.circle(g, xc, yf, 7, '#4a525a'); D.circle(g, pinX, pinY, 5, '#3d444b', '#c9d0d6', 1.5);
  /* 回る向き（時計回り）と仕事 */
  const wcol = hp ? '#7c4dcc' : '#2f9e44', ar = Rf + 9, a0 = -Math.PI * 0.8, a1 = -Math.PI * 0.3;
  g.save(); g.strokeStyle = rgba(wcol, 0.9); g.lineWidth = 3; g.beginPath(); g.arc(xc, yf, ar, a0, a1); g.stroke(); g.restore();
  { const ex = xc + ar * Math.cos(a1), ey = yf + ar * Math.sin(a1), tx = -Math.sin(a1), ty = Math.cos(a1); D.arrow(g, ex - 8 * tx, ey - 8 * ty, ex + 6 * tx, ey + 6 * ty, rgba(wcol, 0.95), 3, 10); }
  if (hp) {
    const mx = xc + Rf + 18, my = yf - 13;
    D.line(g, xc, yf, mx, yf, '#4a525a', 5);
    kBox(g, mx, my, 40, 26, '#6b4fb0', { r: 6 }); D.text(g, 'M', mx + 20, my + 18, { size: 14, weight: 800, align: 'center', color: '#fff' });
    kWire(g, [[mx + 40, my + 13], [mx + 56, my + 13], [mx + 56, my + 46]], '#444', 2);
    nvChip(g, mx + 20, my + 44, narrow ? 'モーター' : 'モーターで回す', '#6b4fb0', { size: 10.5, align: 'center' });
  } else nvChip(g, xc + Rf + 14, yf - Rf * 0.4, narrow ? '仕事 W' : '仕事 W を取り出す', wcol, { size: 11 });
  /* 熱の出入り（台とヘッドのあいだ） */
  const Ql = n.l.Q;
  if (c.tray && Math.abs(Ql) > 1e-6) {
    const col = n.l.src === 'cold' ? '#2f7fd0' : '#e8590c';
    for (let j = 0; j < 3; j++) { const x = xl + bore * (0.22 + 0.28 * j); if (Ql > 0) t5Wavy(g, x, trayY + trayH * 0.4, yb - Math.min(40, (yb - face) * 0.6), col, tw + j); else t5Wavy(g, x, yb - Math.min(40, (yb - face) * 0.6), trayY + trayH * 0.6, col, tw + j); }
  }
  /* 温度計（右はし）：T_H・T_L の目もり */
  if (!narrow) {
    const tx = P.x + P.w - 34, ty0 = P.y + 74, ty1 = (c.tray ? trayY : yb) - 24, Y = T => ty1 - (ty1 - ty0) * clamp((T - Tlo) / (Thi - Tlo), 0, 1);
    kGlass(g, tx - 6, ty0 - 8, 12, ty1 - ty0 + 16, 6);
    g.save(); rrPath(g, tx - 3, Y(n.T), 6, ty1 - Y(n.T) + 6, 3); g.fillStyle = '#e5484d'; g.fill(); g.restore();
    kBall(g, tx, ty1 + 12, 9, '#e5484d');
    for (const [T, col, lb] of [[c.Th, '#c2410c', 'T_H'], [c.Tc, '#1f5f9c', 'T_L']]) { D.line(g, tx - 12, Y(T), tx + 12, Y(T), col, 1.6); D.sym(g, lb, tx - 16, Y(T) + 4, { size: 11, color: col, align: 'right' }); }
  }
  /* いまの過程 */
  nvChip(g, P.x + 12, P.y + 20, n.l.name, n.l.Q > 1e-6 ? '#c2410c' : n.l.Q < -1e-6 ? '#1f5f9c' : C('ink-2'), { size: narrow ? 10.5 : 12 });
  nvChip(g, P.x + 12, P.y + 46, `気体 ${fmtFix(n.T, 0)} K`, mixHex(gasCol, '#000000', 0.3), { size: 11 });
  nvChip(g, P.x + P.w - 12, P.y + 46, `${s.n + 1} 回目`, C('ink-2'), { size: 11, align: 'right' });
  g.restore();
}
/* エアコン（ヒートポンプ）：室内機・室外機・圧縮機・膨張弁を冷媒の管でつなぐ。
   管の中を 1 mol の気体（冷媒のかわり）が一周し、各部分で上と同じ 4 つの過程を通る。 */
function t5Polyline(pts) { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, L, len: L[L.length - 1] }; }
function t5PolyAt(pl, f) {
  const d = clamp(f, 0, 1) * pl.len; let i = 1; while (i < pl.pts.length - 1 && pl.L[i] < d) i++;
  const a = pl.pts[i - 1], b = pl.pts[i], seg = pl.L[i] - pl.L[i - 1] || 1, u = (d - pl.L[i - 1]) / seg;
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
}
function t5Serp(x0, x1, y0, y1, n, vertical) {
  const P = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (!vertical) { const y = lerp(y0, y1, t); P.push(i % 2 ? [x1, y] : [x0, y]); if (i < n) P.push(i % 2 ? [x1, lerp(y0, y1, (i + 1) / n)] : [x0, lerp(y0, y1, (i + 1) / n)]); }
    else { const x = lerp(x0, x1, t); P.push(i % 2 ? [x, y1] : [x, y0]); if (i < n) P.push(i % 2 ? [lerp(x0, x1, (i + 1) / n), y1] : [lerp(x0, x1, (i + 1) / n), y0]); }
  }
  return P;
}
function t5Aircon(g, s, p, P, n) {
  const c = s.c, heat = p.ac !== 'cool', tw = performance.now() / 1000, narrow = P.w < 420;
  const Tin = heat ? c.Th : c.Tc, Tout = heat ? c.Tc : c.Th;
  nvPanel(g, P, C('rule')); nvClip(g, P);
  const wallX = P.x + P.w * 0.54, wt = narrow ? 10 : 16, gy = P.y + P.h - (narrow ? 22 : 34);
  /* 部屋と屋外 */
  const roomCol = heat ? (Theme.dark ? 'rgba(255,150,80,0.10)' : 'rgba(255,190,140,0.20)') : (Theme.dark ? 'rgba(90,160,255,0.10)' : 'rgba(150,200,255,0.20)');
  D.rect(g, P.x, P.y, wallX - P.x, gy - P.y, roomCol);
  const skyCol = heat ? (Theme.dark ? 'rgba(120,150,190,0.12)' : 'rgba(200,215,235,0.45)') : (Theme.dark ? 'rgba(255,200,90,0.08)' : 'rgba(255,236,190,0.45)');
  D.rect(g, wallX, P.y, P.x + P.w - wallX, gy - P.y, skyCol);
  kBox(g, P.x - 4, gy, wallX - P.x + 4, P.y + P.h - gy + 4, Theme.dark ? '#6a5a48' : '#c8a77d', { r: 0, shadow: false });       // 床
  kBox(g, wallX, gy, P.x + P.w - wallX + 4, P.y + P.h - gy + 4, heat ? '#e8eef4' : '#8fb86a', { r: 0, shadow: false });            // 地面（雪・芝）
  kBox(g, wallX - wt / 2, P.y - 4, wt, gy - P.y + 4, Theme.dark ? '#8a8478' : '#d9d2c4', { r: 0, shadow: false });                 // 壁
  if (heat) { g.save(); g.fillStyle = 'rgba(255,255,255,0.9)'; for (let i = 0; i < 26; i++) { const x = wallX + 8 + ((i * 53.7) % (P.x + P.w - wallX - 10)), y = P.y + ((i * 97.3 + tw * (16 + (i % 5) * 4)) % (gy - P.y)); g.beginPath(); g.arc(x, y, 1.6 + (i % 3) * 0.6, 0, TAU); g.fill(); } g.restore(); }
  else { const sx = P.x + P.w - 36, sy = P.y + 70; kGlow(g, sx, sy, 34, '#ffb020', 0.6); D.circle(g, sx, sy, 12, '#ffc531'); }
  /* 室内機 */
  const iw = Math.min(narrow ? 112 : 215, (wallX - P.x) * 0.72), ih = narrow ? 36 : 56, ix = wallX - wt / 2 - iw - 4, iy = P.y + (narrow ? 58 : 76);
  /* 室外機 */
  const ow = Math.min(narrow ? 118 : 190, P.x + P.w - wallX - (narrow ? 16 : 28)), oh = Math.min(narrow ? 88 : 132, (gy - iy) * 0.48), ox = P.x + P.w - ow - (narrow ? 8 : 14), oy = gy - oh - 6;
  const fanR = Math.min(oh * 0.36, ow * 0.22), fx = ox + ow * 0.32, fy = oy + oh * 0.5;
  const cpx = ox + ow * 0.78, cpy = oy + oh * 0.55, cpw = ow * 0.2, cph = oh * 0.5;
  /* 冷媒の通り道（暖房の向き）：圧縮機 → 室内機 → 膨張弁 → 室外機 → 圧縮機 */
  const y1 = iy + ih * 0.28, y2 = iy + ih * 0.78, xo1 = wallX + wt / 2 + (narrow ? 8 : 14), xo2 = xo1 + (narrow ? 10 : 16);
  const vx = xo2, vy = Math.min(oy - 22, lerp(y2, oy, 0.55));
  const comp = [[cpx, cpy + cph * 0.35], [cpx, cpy - cph * 0.35]];
  const toIn = [[cpx, cpy - cph * 0.35], [cpx, oy - 12], [xo1, oy - 12], [xo1, y1], [ix + iw - 6, y1]];
  const inPts = [[ix + iw - 6, y1], ...t5Serp(ix + iw - 10, ix + 10, y1, y2, 7, true), [ix + iw - 6, y2]];
  const back = [[ix + iw - 6, y2], [xo2, y2], [vx, vy - 9]];
  const valve = [[vx, vy - 9], [vx, vy + 9]];
  const toOut = [[vx, vy + 9], [vx, oy + 10], [ox + 10, oy + 10]];
  const outCoil = [[ox + 10, oy + 10], ...t5Serp(ox + 12, ox + ow * 0.55, oy + 12, oy + oh - 12, 6, false).slice(1), [cpx - cpw, oy + oh - 10], [cpx, oy + oh - 10], [cpx, cpy + cph * 0.35]];
  /* 4 つの過程を管のどこに当てるか */
  const seg = { comp: t5Polyline(comp), hot: t5Polyline(heat ? [...toIn, ...inPts.slice(1), ...back.slice(1)] : [...outCoil].reverse().concat([...toOut].reverse().slice(1))),
    valve: t5Polyline(heat ? valve : [...valve].reverse()), cold: t5Polyline(heat ? [...toOut, ...outCoil.slice(1)] : [...back].reverse().concat([...inPts].reverse().slice(1), [...toIn].reverse().slice(1))) };
  /* 冷房では圧縮機の出口が室外機側になるよう、圧縮機の中も逆向きに通す */
  if (!heat) seg.comp = t5Polyline([...comp].reverse());
  const where = l => (l.kind === 'adi' ? (l.T2 > l.T1 ? 'comp' : 'valve') : l.T1 >= (c.Th + c.Tc) / 2 ? 'hot' : 'cold');
  const posAt = ph => { let k = 0; while (k < c.legs.length - 1 && ph >= c.legs[k].t0 + c.legs[k].dur) k++; const l = c.legs[k], f = clamp((ph - l.t0) / l.dur, 0, 1); return { xy: t5PolyAt(seg[where(l)], f), T: t5At(c, l, f).T }; };
  const Tlo = c.Tc - 8, Thi = c.Th + 8;
  /* 管 */
  const pipeAll = [comp, toIn, inPts, back, valve, toOut, outCoil];
  for (const a of pipeAll) { g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = Theme.dark ? '#5b6168' : '#9aa2aa'; g.lineWidth = narrow ? 5 : 7; g.beginPath(); a.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.strokeStyle = Theme.dark ? '#2b3036' : '#e6eaee'; g.lineWidth = narrow ? 2.5 : 3.5; g.stroke(); g.restore(); }
  /* 室内機の箱（管の上に重ねて、中の熱交換器は少し見せる） */
  g.save(); rrPath(g, ix - 4, iy - 8, iw + 8, ih + 22, 10); g.fillStyle = Theme.dark ? 'rgba(220,226,232,0.20)' : 'rgba(250,251,252,0.55)'; g.fill(); g.strokeStyle = Theme.dark ? '#c8d0d8' : '#8d99a5'; g.lineWidth = 1.4; g.stroke(); g.restore();
  D.rect(g, ix + 6, iy + ih + 6, iw - 12, 4, Theme.dark ? '#9aa3ac' : '#6f7b86');
  /* 室外機の箱 */
  g.save(); rrPath(g, ox, oy, ow, oh, 6); g.fillStyle = Theme.dark ? 'rgba(200,205,210,0.18)' : 'rgba(236,238,240,0.55)'; g.fill(); g.strokeStyle = Theme.dark ? '#c8d0d8' : '#7d8994'; g.lineWidth = 1.6; g.stroke(); g.restore();
  D.rect(g, ox + 8, oy + oh, 8, 6, '#6f7b86'); D.rect(g, ox + ow - 16, oy + oh, 8, 6, '#6f7b86');
  /* ファン（回る） */
  g.save(); g.translate(fx, fy); g.rotate(tw * 9); g.fillStyle = Theme.dark ? 'rgba(160,170,180,0.65)' : 'rgba(110,120,130,0.55)';
  for (let j = 0; j < 3; j++) { g.rotate(TAU / 3); g.beginPath(); g.ellipse(fanR * 0.5, 0, fanR * 0.48, fanR * 0.18, 0.35, 0, TAU); g.fill(); } g.restore();
  D.circle(g, fx, fy, fanR, null, Theme.dark ? '#aab3bc' : '#6f7b86', 1.4); D.circle(g, fx, fy, 4, '#4a525a');
  /* 圧縮機（モーターで動く） */
  const compOn = where(n.l) === 'comp';
  if (compOn) kGlow(g, cpx, cpy, cpw * 2.2, '#7c4dcc', 0.45);
  g.save(); rrPath(g, cpx - cpw / 2, cpy - cph / 2, cpw, cph, cpw / 2.2); const cg = g.createLinearGradient(cpx - cpw / 2, 0, cpx + cpw / 2, 0); cg.addColorStop(0, '#4b3a82'); cg.addColorStop(0.4, '#8a6fd6'); cg.addColorStop(1, '#3d2f6e'); g.fillStyle = cg; g.fill(); g.restore();
  D.text(g, 'M', cpx, cpy + 5, { size: narrow ? 11 : 13, weight: 800, align: 'center', color: '#fff' });
  /* 膨張弁 */
  g.save(); g.fillStyle = where(n.l) === 'valve' ? '#2f7fd0' : '#6f7b86'; g.beginPath(); g.moveTo(vx - 8, vy - 8); g.lineTo(vx + 8, vy - 8); g.lineTo(vx - 8, vy + 8); g.lineTo(vx + 8, vy + 8); g.closePath(); g.fill(); g.restore();
  /* 冷媒の流れ：一周を 34 個の小さな塊で表し、それぞれの温度で色をつける */
  const N = 60;
  for (let i = 0; i < N; i++) { const q = posAt(((s.ph - i * c.period / N) % c.period + c.period) % c.period); kBall(g, q.xy[0], q.xy[1], narrow ? 2.8 : 4, kTemp(q.T, Tlo, Thi)); }
  const me = posAt(s.ph);
  D.circle(g, me.xy[0], me.xy[1], narrow ? 8 : 10, rgba(kTemp(me.T, Tlo, Thi), 0.35), C('ink'), 2);
  /* 空気の流れ：熱い側の熱交換器は空気をあたため、冷たい側は空気を冷やす */
  const hotC = '#e8590c', coldC = '#2f7fd0', inAir = heat ? hotC : coldC, outAir = heat ? coldC : hotC;
  const wn = where(n.l), inActive = heat ? wn === 'hot' : wn === 'cold', outActive = heat ? wn === 'cold' : wn === 'hot';
  g.save(); g.lineCap = 'round'; g.lineWidth = 3;
  for (let j = 0; j < 4; j++) {
    const x0 = ix + iw * (0.2 + 0.2 * j), y0 = iy + ih + 14;
    g.strokeStyle = rgba(inAir, inActive ? 0.85 : 0.35); g.setLineDash([8, 7]); g.lineDashOffset = -tw * 30;
    g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 - 18, y0 + 50, x0 - 50, y0 + (narrow ? 70 : 110)); g.stroke();
  }
  g.restore();
  /* 室外機の前に出る空気（左向き・壁ぎわはせまいので上へ） */
  g.save(); g.lineCap = 'round'; g.lineWidth = 2.4; g.setLineDash([8, 7]); g.lineDashOffset = -tw * 30;
  for (let j = 0; j < 3; j++) { const x0 = fx - fanR * 0.6 + j * fanR * 0.6, y0 = oy - 4; g.strokeStyle = rgba(outAir, outActive ? 0.85 : 0.35); g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + 6, y0 - 30, x0 + 20, y0 - (narrow ? 44 : 70)); g.stroke(); }
  g.restore();
  /* 部屋の人 */
  if (!narrow) nvHuman(g, P.x + 60, gy, Math.min(150, (gy - iy) * 0.55), { shirt: heat ? '#c2410c' : '#2f7fd0' });
  /* 名前と温度 */
  const sz = narrow ? 9.5 : 11;
  nvChip(g, ix + iw / 2, iy - 18, '室内機', C('ink-2'), { size: sz, align: 'center' });
  nvChip(g, ox + ow / 2, oy - (narrow ? 12 : 14), '室外機', C('ink-2'), { size: sz, align: 'center' });
  nvChip(g, cpx, cpy + cph / 2 + 12, '圧縮機', '#6b4fb0', { size: sz - 0.5, align: 'center' });
  nvChip(g, vx + 12, vy, '膨張弁', '#1f5f9c', { size: sz - 0.5 });
  const cel = T => `${fmtFix(T - 273.15, 0)} ℃`;
  nvChip(g, P.x + 12, gy - (narrow ? 14 : 16), `室内 ${cel(Tin)}（${fmtFix(Tin, 0)} K）`, heat ? '#c2410c' : '#1f5f9c', { size: sz });
  nvChip(g, P.x + P.w - 12, P.y + (narrow ? 46 : 46), `外気 ${cel(Tout)}（${fmtFix(Tout, 0)} K）`, heat ? '#1f5f9c' : '#c2410c', { size: sz, align: 'right' });
  nvChip(g, P.x + 12, P.y + 20, n.l.name, n.l.Q > 1e-6 ? '#1f5f9c' : n.l.Q < -1e-6 ? '#c2410c' : '#6b4fb0', { size: narrow ? 10 : 12 });
  nvChip(g, P.x + 12, P.y + 46, `冷媒 ${cel(n.T)}`, mixHex(kTemp(n.T, Tlo, Thi), '#000000', 0.3), { size: sz });
  g.restore();
}
function t5PV(g, s, p, P, n) {
  const c = s.c;
  nvPanel(g, P, C('rule'));
  const gx0 = P.x + 52, gx1 = P.x + P.w - 16, gy0 = P.y + P.h - 34, gy1 = P.y + 26;
  let Vm = c.Vmax * 1.08, Pm = 0; const pts = [];
  c.legs.forEach(l => { const a = []; for (let i = 0; i <= 50; i++) { const q = t5At(c, l, i / 50); a.push(q); Pm = Math.max(Pm, q.p); } pts.push(a); });
  Pm *= 1.12;
  const X = V => gx0 + (gx1 - gx0) * V / Vm, Y = pp => gy0 - (gy0 - gy1) * pp / Pm;
  const tvx = niceTicks(0, Vm * 1000, P.w < 400 ? 4 : 6), tvy = niceTicks(0, Pm / 1e5, 4);
  for (const t of tvx.ticks) { D.line(g, X(t / 1000), gy0, X(t / 1000), gy1, C('grid')); D.text(g, tickLabel(t, tvx.step), X(t / 1000), gy0 + 14, { size: 10, align: 'center', color: C('ink-2') }); }
  for (const t of tvy.ticks) { D.line(g, gx0, Y(t * 1e5), gx1, Y(t * 1e5), C('grid')); D.text(g, tickLabel(t, tvy.step), gx0 - 6, Y(t * 1e5) + 4, { size: 10, align: 'right', color: C('ink-2') }); }
  D.line(g, gx0, gy0, gx1, gy0, C('ink-2')); D.line(g, gx0, gy0, gx0, gy1, C('ink-2'));
  D.sym(g, 'p', gx0 - 40, gy1 - 8, { size: 13 }); D.text(g, '〔10⁵ Pa〕', gx0 - 31, gy1 - 8, { size: 9.5, color: C('ink-2') });
  D.sym(g, 'V', gx1 - 40, gy0 + 28, { size: 13 }); D.text(g, '〔L〕', gx1 - 30, gy0 + 28, { size: 9.5, color: C('ink-2') });
  /* 等温線（カルノー・ヒートポンプ） */
  if (p.cyc === 'carnot' || p.cyc === 'hp') {
    for (const [T, col, lab] of [[c.Th, '#e8590c', 'T_H'], [c.Tc, '#2f7fd0', 'T_L']]) {
      const a = []; for (let i = 0; i <= 60; i++) { const V = Vm * (0.04 + 0.96 * i / 60), pp = RGAS * T / V; if (pp < Pm) a.push([X(V), Y(pp)]); }
      g.save(); g.setLineDash([4, 4]); D.poly(g, a, rgba(col, 0.45), 1.2); g.restore();
      const e = a[a.length - 1]; if (e) D.sym(g, lab, e[0] - 22, e[1] - 6, { size: 11, color: col });
    }
  }
  const all = []; pts.forEach(a => a.forEach(q => all.push([X(q.V), Y(q.p)])));
  D.poly(g, all, null, 1, true, rgba(c.hp ? '#7c4dcc' : '#2f9e44', 0.14));
  c.legs.forEach((l, i) => {
    const col = l.Q > 1e-6 ? '#e8590c' : l.Q < -1e-6 ? '#2f7fd0' : C('ink');
    D.poly(g, pts[i].map(q => [X(q.V), Y(q.p)]), col, i === n.k ? 3.4 : 2.2);
    const a = pts[i][25], b = pts[i][27]; D.arrow(g, X(a.V), Y(a.p), X(b.V), Y(b.p), col, 2, 10);
    const st0 = pts[i][0]; D.circle(g, X(st0.V), Y(st0.p), 3.5, C('ink'));
    const off = X(st0.V) < (gx0 + gx1) / 2 ? -14 : 6;
    D.text(g, l.lab, X(st0.V) + off, Y(st0.p) - 7, { size: 12, weight: 800 });
  });
  D.circle(g, X(n.V), Y(n.p), 6.5, C('sheet'), C('ink'), 2.6);
  nvChip(g, gx1, P.y + 16, c.hp ? '左回り：仕事を加える' : '右回り：面積 ＝ 仕事', c.hp ? '#7c4dcc' : '#2f9e44', { size: 10.5, align: 'right' });
}
/* 熱の流れ（サンキー図）と、温度の比で効率がどう変わるか */
function t5Flow(g, s, p, P, n) {
  const c = s.c, hp = c.hp, cool = hp && p.ac === 'cool';
  nvPanel(g, P, C('rule'));
  const half = P.w >= 420, sw = half ? P.w * 0.56 : P.w;
  /* サンキー図：左から右へ流れる帯 */
  const x0 = P.x + 16, x1 = P.x + sw - 64, ymid = P.y + P.h * 0.5, Hmax = Math.min(P.h * 0.5, 80);
  const big = hp ? c.Qout : c.Qin, k = Hmax / big;
  const band = (xa, ya, ha, xb, yb, hb, col) => {
    const xm = (xa + xb) / 2; g.save(); g.beginPath(); g.moveTo(xa, ya); g.bezierCurveTo(xm, ya, xm, yb, xb, yb); g.lineTo(xb, yb + hb); g.bezierCurveTo(xm, yb + hb, xm, ya + ha, xa, ya + ha); g.closePath();
    const gr = g.createLinearGradient(xa, 0, xb, 0); gr.addColorStop(0, rgba(col, 0.75)); gr.addColorStop(1, rgba(col, 0.55)); g.fillStyle = gr; g.fill(); g.restore();
  };
  const hot = '#e8590c', cold = '#2f7fd0', work = hp ? '#7c4dcc' : '#2f9e44';
  const lab = (txt, v, x, y, col, al) => { nvChip(g, x, y, `${txt} ${fmt(v, 3)} J`, col, { size: 10.5, align: al }); };
  const act = n.l.src;
  if (!hp) {
    const h1 = c.Qin * k, hw = c.W * k, h2 = c.Qout * k, y1 = ymid - h1 / 2, gap = 14;
    const yw = ymid - (hw + h2 + gap) / 2, y2 = yw + hw + gap;
    band(x0, y1, hw, x1, yw, hw, work);
    band(x0, y1 + hw, h2, x1, y2, h2, cold);
    D.rect(g, x0 - 6, y1, 6, h1, hot);
    lab('Q₁', c.Qin, x0, y1 - 12, hot, 'left');
    lab('W', c.W, x1 + 4, yw + hw / 2, work, 'left');
    lab('Q₂', c.Qout, x1 + 4, y2 + h2 / 2, cold, 'left');
  } else {
    const h1 = c.Qout * k, hw = -c.W * k, h2 = c.Qin * k, gap = 14, y1 = ymid - h1 / 2;
    const yw = ymid - (hw + h2 + gap) / 2, y2 = yw + hw + gap;
    band(x0, yw, hw, x1, y1, hw, work);
    band(x0, y2, h2, x1, y1 + hw, h2, cold);
    D.rect(g, x1, y1, 6, h1, hot);
    lab('W', -c.W, x0, yw - 12, work, 'left');
    lab(cool ? 'Q₂ 部屋から' : 'Q₂ 外気から', c.Qin, x0, y2 + h2 + 14, cold, 'left');
    lab(cool ? 'Q₁ 外へ' : 'Q₁ 部屋へ', c.Qout, x1 + 2, y1 - 12, hot, 'right');
  }
  /* 効率（または成績係数）と、温度の比のグラフ */
  const e = hp ? (cool ? c.Qin : c.Qout) / -c.W : c.W / c.Qin, x = c.Tc / c.Th, eLab = hp ? `${cool ? '冷房' : '暖房'}の成績係数 ${fmtFix(e, 2)}` : `熱効率 ${fmtFix(e * 100, 1)} %`;
  const tx = half ? P.x + sw + 6 : P.x + 14, ty = half ? P.y + 14 : P.y + P.h - 14;
  if (!half) return void nvChip(g, P.x + P.w - 12, P.y + 18, eLab, hp ? work : hot, { size: 12, align: 'right' });
  const cx0 = tx + 30, cx1 = P.x + P.w - 14, cy0 = P.y + P.h - 30, cy1 = P.y + 44;
  const ymax = hp ? 20 : 1, F = hp ? (cool ? (r => r / (1 - r)) : (r => 1 / (1 - r))) : (r => 1 - r);
  const XX = r => cx0 + (cx1 - cx0) * r, YY = v => cy0 - (cy0 - cy1) * clamp(v / ymax, 0, 1.05);
  D.line(g, cx0, cy0, cx1, cy0, C('ink-2')); D.line(g, cx0, cy0, cx0, cy1 - 6, C('ink-2'));
  const a = []; for (let i = 0; i <= 80; i++) { const r = i / 80 * (hp ? 0.96 : 1); a.push([XX(r), YY(F(r))]); }
  D.poly(g, a, rgba(hp ? work : hot, 0.85), 2);
  D.text(g, '0', cx0, cy0 + 12, { size: 9.5, align: 'center', color: C('ink-2') }); D.text(g, '1', cx1, cy0 + 12, { size: 9.5, align: 'center', color: C('ink-2') });
  D.sym(g, 'T_L/T_H', (cx0 + cx1) / 2, cy0 + 22, { size: 11, align: 'center', color: C('ink-2') });
  D.text(g, hp ? '20' : '100%', cx0 - 4, cy1 + 4, { size: 9.5, align: 'right', color: C('ink-2') });
  const eC = F(x);
  D.circle(g, XX(x), YY(eC), 4.5, null, hp ? work : hot, 2);
  D.circle(g, XX(x), YY(e * (hp ? 1 : 1)), 5, hp ? work : hot, C('sheet'), 1.5);
  nvChip(g, cx1, P.y + 20, eLab, hp ? work : hot, { size: 12, align: 'right' });
}

/* ---------- T-06 不可逆変化 ---------- */
defineSim({
  id: 'T-06', title: '不可逆変化',
  lead: '仕切りの左側だけに入っていた気体分子が、仕切りを外すと箱全体に広がります。全部の分子の速度を逆向きにすると元に戻るでしょうか。分子どうしの衝突を入れたときと比べてください。',
  dt: 1 / 240, speeds: [0.5, 1, 2],
  params: [
    { key: 'N', label: '分子の数', sym: 'N', unit: '個', min: 10, max: 400, step: 10, value: 150, reset: true },
    { key: 'coll', label: '分子どうしも衝突する', type: 'check', value: false, reset: true },
  ],
  actions: [
    { label: '仕切りを外す', primary: true, run: s => { s.wall = false; } },
    { label: '全部の速度を逆向きにする', run: s => { for (const q of s.ps) { q.vx = -q.vx; q.vy = -q.vy; } s.rev++; } },
  ],
  graph: { x: 't', y: 'L' },
  init(p) {
    const ps = [];
    for (let i = 0; i < p.N; i++) { const a = Math.random() * TAU, v = 14 + Math.random() * 10; ps.push({ x: 1 + Math.random() * 47, y: 1 + Math.random() * 48, vx: v * Math.cos(a), vy: v * Math.sin(a) }); }
    return { ps, wall: true, rev: 0 };
  },
  update(s, p, dt) {
    const r = 0.6;
    for (const q of s.ps) {
      q.x += q.vx * dt; q.y += q.vy * dt;
      if (q.x < r) { q.x = 2 * r - q.x; q.vx = -q.vx; }
      if (q.x > 100 - r) { q.x = 2 * (100 - r) - q.x; q.vx = -q.vx; }
      if (q.y < r) { q.y = 2 * r - q.y; q.vy = -q.vy; }
      if (q.y > 50 - r) { q.y = 2 * (50 - r) - q.y; q.vy = -q.vy; }
      if (s.wall && q.x > 50 - r && q.x - q.vx * dt <= 50 - r) { q.x = 2 * (50 - r) - q.x; q.vx = -q.vx; }
    }
    if (p.coll) {
      const n = s.ps.length;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const a = s.ps[i], b = s.ps[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
        if (d2 > 4 * r * r || d2 === 0) continue;
        const dvx = b.vx - a.vx, dvy = b.vy - a.vy, dot = dx * dvx + dy * dvy; if (dot >= 0) continue;
        const f = dot / d2; a.vx += f * dx; a.vy += f * dy; b.vx -= f * dx; b.vy -= f * dy;
      }
    }
  },
  draw(g, s, p, st) {
    st.fit(-2, 102, -2, 52, { l: 10, r: 10, t: 34, b: 10 });
    st.paper({ grid: false });
    D.rect(g, st.X(0), st.Y(50), st.L(100), st.L(50), rgba(C('field'), 0.7), C('ink'), 2);
    if (s.wall) D.line(g, st.X(50), st.Y(50), st.X(50), st.Y(0), C('ink'), 4);
    else D.line(g, st.X(50), st.Y(50), st.X(50), st.Y(0), C('ink-3'), 1, [4, 4]);
    { const pr = Math.max(2.4, st.L(0.7)); for (const q of s.ps) kBall(g, st.X(q.x), st.Y(q.y), pr, '#3d7bd9'); }
    const L = s.ps.filter(q => q.x < 50).length;
    D.text(g, `左 ${L} 個`, st.X(25), st.Y(50) - 10, { size: 13, weight: 700, align: 'center' });
    D.text(g, `右 ${s.ps.length - L} 個`, st.X(75), st.Y(50) - 10, { size: 13, weight: 700, align: 'center' });
  },
  readouts(s) {
    const n = s.ps.length, L = s.ps.filter(q => q.x < 50).length;
    return [
      { label: '左側の分子', v: L, unit: '個', digits: 0 },
      { label: '右側の分子', v: n - L, unit: '個', digits: 0 },
      { label: '左側の割合', v: L / n, digits: 3 },
      { label: '偶然すべてが左に集まる確率 (1/2)ᴺ', v: Math.pow(0.5, n), sig: 2 },
      { label: '速度を逆にした回数', v: s.rev, unit: '回', digits: 0 },
    ];
  },
  readNote: '衝突がないときは速度を逆にするとほぼ元に戻ります。衝突があると、ごくわずかな計算の誤差が大きく広がり、元に戻らなくなります。',
  series: [{ key: 'L', label: '左側の割合', sym: 'f', unit: '', get: s => s.ps.filter(q => q.x < 50).length / s.ps.length }],
});

