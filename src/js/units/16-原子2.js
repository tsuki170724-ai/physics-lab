'use strict';
/* ============================================================
   原子・エネルギー（続き）
   ============================================================ */

/* ---------- A-02 X線の発生 ---------- */
const ANODES = {
  Cu: { name: '銅', Z: 29, ka: 0.1542, kb: 0.1392, Vk: 8.98 },
  Mo: { name: 'モリブデン', Z: 42, ka: 0.0711, kb: 0.0632, Vk: 20.0 },
  W: { name: 'タングステン', Z: 74, ka: 0.0210, kb: 0.0184, Vk: 69.5 },
};
defineSim({
  id: 'A-02', title: 'X線の発生',
  lead: '電子を高い電圧で加速して金属（陽極）に当てると X 線が出ます。なめらかに広がる連続 X 線と、金属に特有の波長の特性 X 線があります。',
  speeds: [1], tools: [],
  params: [
    { key: 'V', label: '加速電圧', sym: 'V', unit: 'kV', min: 5, max: 50, step: 0.5, value: 30 },
    { key: 'an', label: '陽極の金属', type: 'seg', value: 'Mo', options: Object.entries(ANODES).map(([k, v]) => ({ label: v.name, value: k })) },
    { key: 'I', label: '管電流', sym: 'I', unit: 'mA', min: 1, max: 20, step: 1, value: 10 },
  ],
  columns: [
    { key: 'V', label: '加速電圧', sym: 'V', unit: 'kV', get: (s, p) => p.V, digits: 1 },
    { key: 'lm', label: '最短波長', sym: 'λ_0', unit: 'nm', get: (s, p) => 1.2398 / p.V, sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'V', y: 'lm', fit: 'inv' } },
  init() { return {}; },
  update() {},
  draw(g, s, p, st) { a2Draw(g, s, p, st); },
  readouts(s, p) {
    const A = ANODES[p.an];
    return [
      { label: '電子1個が得る運動エネルギー', v: p.V, unit: 'keV', sig: 3 },
      { label: '連続 X 線の最短波長 hc／eV', sym: 'λ_0', v: 1.2398 / p.V, unit: 'nm', sig: 3 },
      { label: '特性 X 線 Kα の波長', v: p.V > A.Vk ? A.ka : NaN, unit: 'nm', sig: 3 },
    ];
  },
  readNote: '最短波長 λ₀ は電圧だけで決まり、陽極の金属にはよりません。特性 X 線の波長は金属の種類で決まります。',
  series: [],
});
function a2Spec(l, p) {
  const A = ANODES[p.an], l0 = 1.2398 / p.V;
  let v = l > l0 ? A.Z * p.I * (l / l0 - 1) / (l * l) * 1e-3 : 0;
  if (p.V > A.Vk) {
    const k = p.I * A.Z * 0.9 * Math.pow(p.V / A.Vk - 1, 1.6) / (A.ka * A.ka) * 1e-3, w = 0.0012;
    v += k * Math.exp(-sq((l - A.ka) / w)) + 0.2 * k * Math.exp(-sq((l - A.kb) / w));
  }
  return v;
}

/* ---------- A-03 電子線回折と物質波 ---------- */
defineSim({
  id: 'A-03', title: '電子線回折と物質波',
  lead: '加速した電子をグラファイト（黒鉛）の薄い膜に当てると、蛍光面に同心円の輪ができます。電子が波としてふるまい、結晶で回折した結果です。',
  speeds: [1], tools: [],
  params: [
    { key: 'V', label: '加速電圧', sym: 'V', unit: 'kV', min: 1, max: 10, step: 0.1, value: 4 },
    { key: 'calc', label: 'ド・ブロイ波長の計算値を表示', type: 'check', value: false, group: '表示' },
  ],
  columns: [
    { key: 'V', label: '加速電圧', sym: 'V', unit: 'kV', get: (s, p) => p.V, digits: 1 },
    { key: 'iv', label: '1/√V', unit: '1/√kV', get: (s, p) => 1 / Math.sqrt(p.V), sig: 3 },
    { key: 'R', label: '内側の輪の半径', sym: 'R', unit: 'mm', get: (s, p) => a3Rings(p)[0] * 1000, sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'iv', y: 'R', fit: 'prop' } },
  init() { return {}; },
  update() {},
  draw(g, s, p, st) { a3Draw(g, s, p, st); },
  readouts(s, p) {
    const r = a3Rings(p), lam = a3Lambda(p.V);
    const out = [
      { label: '内側の輪の半径', sym: 'R_1', v: r[0] * 1000, unit: 'mm', sig: 3 },
      { label: '外側の輪の半径', sym: 'R_2', v: r[1] * 1000, unit: 'mm', sig: 3 },
    ];
    if (p.calc) out.push({ label: 'ド・ブロイ波長 h／p', sym: 'λ', v: lam * 1e12, unit: 'pm', sig: 3 });
    return out;
  },
  readNote: '膜から蛍光面までの距離は 13.5 cm、グラファイトの結晶面の間隔は 0.213 nm と 0.123 nm です。',
  series: [],
});
function a3Lambda(kV) { const V = kV * 1000, m = ME, e = QE, c = 2.998e8; return 6.626e-34 / Math.sqrt(2 * m * e * V * (1 + e * V / (2 * m * c * c))); }
function a3Rings(p) { const lam = a3Lambda(p.V); return [0.213e-9, 0.123e-9].map(d => 0.135 * Math.tan(2 * Math.asin(lam / (2 * d)))); }

/* ---------- A-06 核反応とエネルギー ---------- */
const MASS_U = { n: 1.008665, H2: 2.014102, H3: 3.016049, He3: 3.016029, He4: 4.002603, U235: 235.043930, Ba141: 140.914411, Kr92: 91.926156, Ra226: 226.025410, Rn222: 222.017578 };
const NUC = { n: { s: 'n', Z: 0, A: 1 }, H2: { s: '²H', Z: 1, A: 2 }, H3: { s: '³H', Z: 1, A: 3 }, He3: { s: '³He', Z: 2, A: 3 }, He4: { s: '⁴He', Z: 2, A: 4 }, U235: { s: '²³⁵U', Z: 92, A: 235 }, Ba141: { s: '¹⁴¹Ba', Z: 56, A: 141 }, Kr92: { s: '⁹²Kr', Z: 36, A: 92 }, Ra226: { s: '²²⁶Ra', Z: 88, A: 226 }, Rn222: { s: '²²²Rn', Z: 86, A: 222 } };
const REACTIONS = {
  dt: { name: '核融合 ²H ＋ ³H → ⁴He ＋ n', L: ['H2', 'H3'], R: ['He4', 'n'] },
  dd: { name: '核融合 ²H ＋ ²H → ³He ＋ n', L: ['H2', 'H2'], R: ['He3', 'n'] },
  fis: { name: '核分裂 ²³⁵U ＋ n → ¹⁴¹Ba ＋ ⁹²Kr ＋ 3n', L: ['U235', 'n'], R: ['Ba141', 'Kr92', 'n', 'n', 'n'] },
  alpha: { name: 'α崩壊 ²²⁶Ra → ²²²Rn ＋ ⁴He', L: ['Ra226'], R: ['Rn222', 'He4'] },
};
defineSim({
  id: 'A-06', title: '核反応とエネルギー',
  lead: '核反応の前後で、質量の和はわずかに減ります。減った質量 Δm がエネルギー E ＝ Δmc² として放出されます。原子の質量は原子質量単位 u（1.6605×10⁻²⁷ kg）で表します。',
  speeds: [1], tools: [],
  params: [{ key: 'rx', label: '反応', type: 'select', value: 'dt', options: Object.entries(REACTIONS).map(([k, v]) => ({ label: v.name, value: k })) }],
  actions: [{ label: '反応させる', primary: true, run: s => { s.anim = 0; } }],
  init() { return { anim: -1 }; },
  update(s, p, dt) { if (s.anim >= 0 && s.anim < 2) s.anim = Math.min(2, s.anim + dt * 0.8); },
  draw(g, s, p, st) { a6Draw(g, s, p, st); },
  readouts(s, p) {
    const e = a6Energy(p.rx);
    return [
      { label: '反応前の質量の和', v: e.mL, unit: 'u', digits: 6 },
      { label: '反応後の質量の和', v: e.mR, unit: 'u', digits: 6 },
      { label: '質量の減少', sym: 'Δm', v: e.dm, unit: 'u', digits: 6 },
      { label: '放出されるエネルギー', sym: 'E', v: e.MeV, unit: 'MeV', sig: 4 },
      { label: '同じエネルギーをジュールで', v: e.MeV * 1.602e-13, unit: 'J', sig: 3 },
      { label: '反応する原子 1 kg あたり', v: e.perKg, unit: 'J/kg', sig: 3 },
      { label: '石油（約 4.2×10⁷ J/kg）の何倍か', v: e.perKg / 4.2e7, unit: '倍', sig: 2 },
    ];
  },
  readNote: '1 u の質量はエネルギーにして約 931.5 MeV です。',
  series: [],
});
function a6Energy(k) {
  const rx = REACTIONS[k];
  const mL = rx.L.reduce((a, x) => a + MASS_U[x], 0), mR = rx.R.reduce((a, x) => a + MASS_U[x], 0), dm = mL - mR;
  const MeV = dm * 931.494;
  return { mL, mR, dm, MeV, perKg: MeV * 1.602e-13 / (mL * 1.66054e-27) };
}
function semfBA(A) {
  const Z = Math.round(A / (1.98 + 0.0155 * Math.pow(A, 2 / 3)));
  const B = 15.75 * A - 17.8 * Math.pow(A, 2 / 3) - 0.711 * Z * (Z - 1) / Math.cbrt(A) - 23.7 * sq(A - 2 * Z) / A;
  return B / A;
}

/* ---------- A-07 放射線の性質 ---------- */
const SHIELDS = [{ label: 'なし', value: 'none' }, { label: '紙', value: 'paper' }, { label: 'アルミニウム', value: 'al' }, { label: '鉛', value: 'pb' }];
const MU_SH = { alpha: { paper: Infinity, al: Infinity, pb: Infinity }, beta: { paper: 0.05, al: 1.1, pb: 3.5 }, gamma: { paper: 0.0005, al: 0.015, pb: 0.066 } };
defineSim({
  id: 'A-07', title: '放射線の性質',
  lead: 'ガイガー・ミュラー計数管で放射線を数えます。線源から計数管までの距離や、間に置く物質の種類・厚さを変えて、1 秒あたりの数がどう変わるかを調べます。',
  dt: 1 / 120, speeds: [1, 2, 5], tools: ['watch'],
  params: [
    { key: 'src', label: '放射線の種類', type: 'seg', value: 'beta', reset: true, options: [{ label: 'α線', value: 'alpha' }, { label: 'β線', value: 'beta' }, { label: 'γ線', value: 'gamma' }] },
    { key: 'sh', label: '間に置く物質', type: 'select', options: SHIELDS, value: 'none', reset: true },
    { key: 'x', label: '物質の厚さ', sym: 'x', unit: 'mm', min: 0.1, max: 30, step: 0.1, value: 1, reset: true, show: p => p.sh !== 'none' },
    { key: 'r', label: '線源から計数管までの距離', sym: 'r', unit: 'cm', min: 2, max: 40, step: 0.5, value: 5, reset: true },
    { key: 'click', label: '数えるたびに音を出す', type: 'check', value: false },
  ],
  columns: [
    { key: 'x', label: '厚さ', sym: 'x', unit: 'mm', get: (s, p) => (p.sh === 'none' ? 0 : p.x), digits: 1 },
    { key: 'r', label: '距離', sym: 'r', unit: 'cm', get: (s, p) => p.r, digits: 1 },
    { key: 'n', label: '1 秒あたりの数', sym: 'n', unit: '/s', get: s => (s.ct > 0 ? s.N / s.ct : NaN), sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'x', y: 'n', fit: 'none' } },
  init() { return { N: 0, ct: 0, parts: [], blips: [], hist: [], cur: 0, binT: 0 }; },
  update(s, p, dt) {
    const rate = a7Rate(p), k = poissonA7(rate * dt);
    s.N += k; s.ct += dt;
    s.cur += k; s.binT += dt; if (s.binT >= 1) { s.hist.push(s.cur); s.cur = 0; s.binT -= 1; if (s.hist.length > 40) s.hist.shift(); }
    if (k > 0 && p.click) a7Click();
    for (let i = 0; i < Math.min(k, 4); i++) s.blips.push({ a: 1 });
    for (const b of s.blips) b.a -= dt * 4; s.blips = s.blips.filter(b => b.a > 0);
    if (Math.random() < 0.6) s.parts.push({ x: 0, y: (Math.random() - 0.5) * 0.4, stop: a7StopAt(p, s), ph: Math.random() * TAU, wq: 0.5 + Math.random() });
    for (const q of s.parts) q.x += dt * (p.src === 'alpha' ? 0.5 : 1.2);
    s.parts = s.parts.filter(q => q.x < Math.min(1.05, q.stop));
  },
  draw(g, s, p, st) { a7Draw(g, s, p, st); },
  readouts(s, p) {
    return [
      { label: '数えた数', sym: 'N', v: s.N, unit: '個', digits: 0 },
      { label: '数えた時間', sym: 't', v: s.ct, unit: 's', digits: 1 },
      { label: '1 秒あたりの数', sym: 'n', v: s.ct > 0.5 ? s.N / s.ct : NaN, unit: '/s', sig: 3 },
    ];
  },
  readNote: '線源がないときも、自然放射線などで 1 秒あたり 0.5 個ほど数えます（バックグラウンド）。条件を変えると数え直しになります。',
  series: [],
  destroy() {},
});
function a7Rate(p) {
  let R = 200 * sq(5 / p.r);
  if (p.src === 'alpha' && p.r > 4.5) R = 0;
  if (p.sh !== 'none') { const mu = MU_SH[p.src][p.sh]; R *= mu === Infinity ? 0 : Math.exp(-mu * p.x); if (p.src === 'beta' && p.sh === 'al' && p.x > 4) R *= 0.01; }
  return R + 0.5;
}
/* 粒子がどこで止まるか（線源 0 〜 計数管 1 の割合）。遮へい板で止まるものは板の中（α 線は板の表面）で止める */
function a7StopAt(p, s) {
  const air = p.src === 'alpha' && p.r > 4.5 ? 4.5 / p.r : 2;
  if (p.sh === 'none') return air;
  const f = (s && s._shF) || 0.5, b = (s && s._shB) || 0.5;
  if (air < f) return air;
  const mu = MU_SH[p.src][p.sh];
  if (Math.random() < (mu === Infinity ? 0 : Math.exp(-mu * p.x))) return air;
  return p.src === 'alpha' ? f : f + (b - f) * Math.random();
}
function poissonA7(lam) { if (lam < 30) { const L = Math.exp(-lam); let k = 0, q = 1; do { k++; q *= Math.random(); } while (q > L); return k - 1; } return Math.max(0, Math.round(lam + Math.sqrt(lam) * gaussRand())); }
function a7Click() {
  const ac = audioCtx(); if (!ac) return;
  if (ac.state === 'suspended') ac.resume();
  const o = ac.createOscillator(), gn = ac.createGain();
  o.type = 'square'; o.frequency.value = 2400; gn.gain.value = 0.05;
  o.connect(gn); gn.connect(ac.destination);
  const t = ac.currentTime; gn.gain.setValueAtTime(0.05, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);
  o.start(t); o.stop(t + 0.015);
}

/* ---------- N-01 エネルギーの変換（手回し発電機） ----------
   手回し発電機のハンドルを回すと、手がした仕事が電気エネルギーになり、
   つないだものによって光・熱・位置エネルギー・電気（コンデンサー）・回転の運動エネルギーに変わる。
   発電機：起電力 e = kω、内部抵抗 r。ハンドルには電流に比例する逆向きのトルク kI がはたらく（重くなる）。
   すべての行き先の合計が、手がした仕事と等しくなることを確かめる。 */
const N1 = { k: 0.3, rg: 2, J: 1.5e-3, b: 4e-3, b2: 3e-4, c: 0.008, Rh: 0.08, Rb: 8, Vf: 1.9, Rl: 100, km: 0.02, Rm: 3, rd: 0.005, Jm: 2e-5, C: 1, Rc: 1, Rw: 5, mw: 30 };
const N1_LOADS = [
  { label: 'なにもつながない', value: 'none' },
  { label: '豆電球', value: 'bulb' },
  { label: '発光ダイオード（LED）', value: 'led' },
  { label: 'モーターでおもりを持ち上げる', value: 'motor' },
  { label: 'コンデンサー（1 F）にためる', value: 'cap' },
  { label: 'ためた電気で LED をつける', value: 'capled' },
  { label: 'ヒーターで水をあたためる', value: 'heater' },
  { label: 'もう 1 台の手回し発電機', value: 'gen2' },
];
function n1Init() { return { th: 0, w: 0, th2: 0, w2: 0, wm: 0, h: 0, Vc: 0, Tw: 20, I: 0, V: 0, tau: 0, W: 0, Elight: 0, Ewater: 0, Efric: 0, Eeh: 0, Eheat: 0, drag: null, dots: 0, pw: {}, pmax: 1, touched: false }; }
/* 発電機の端子電圧 e から、流れる電流（と負荷の状態） */
function n1Current(s, p, e) {
  switch (p.load) {
    case 'bulb': return e / (N1.rg + N1.Rb);
    case 'led': return Math.max(0, Math.abs(e) - N1.Vf) / (N1.rg + N1.Rl) * Math.sign(e);
    case 'motor': return (e - N1.km * s.wm) / (N1.rg + N1.Rm);
    case 'cap': return (e - s.Vc) / (N1.rg + N1.Rc);
    case 'heater': return e / (N1.rg + N1.Rw);
    case 'gen2': return (e - N1.k * s.w2) / (2 * N1.rg);
  }
  return 0;
}
function n1RotL(s, p) { return 0.5 * N1.J * s.w2 * s.w2 + 0.5 * (N1.Jm + p.mw * N1.rd * N1.rd) * s.wm * s.wm; }
function n1Step(s, p, dt) {
  const k = N1.k;
  /* 歯車などの摩擦トルク（一定の部分＋速さに比例＋速さの 2 乗に比例） */
  const fr = w => (Math.abs(w) < 1e-6 ? 0 : Math.sign(w) * N1.c);
  const fv = w => N1.b * w + N1.b2 * w * Math.abs(w);
  const r1a = 0.5 * N1.J * s.w * s.w, rLa = n1RotL(s, p), ca = 0.5 * N1.C * s.Vc * s.Vc, ha = s.h;
  /* ハンドルの角速度 */
  const w0 = s.w;
  let I = p.load === 'capled' ? 0 : n1Current(s, p, k * s.w);
  let tauHand;
  if (s.drag) {
    const target = s.drag.th;
    const wNew = clamp((target - s.th) * 25, -80, 80);
    tauHand = N1.J * (wNew - w0) / dt + k * I + fv(w0) + fr(w0);
    s.w = wNew;
  } else if (p.auto) {
    tauHand = p.F * N1.Rh;
    let a = (tauHand - k * I - fv(s.w) - fr(s.w)) / N1.J;
    if (Math.abs(s.w) < 0.05 && Math.abs(tauHand - k * I) < N1.c) { a = 0; s.w = 0; }
    s.w += a * dt;
  } else {
    tauHand = 0;
    let a = (-k * I - fv(s.w) - fr(s.w)) / N1.J;
    if (Math.abs(s.w) < 0.05 && Math.abs(k * I) < N1.c) { a = 0; s.w = 0; }
    s.w += a * dt;
  }
  const wa = (w0 + s.w) / 2;
  s.th += wa * dt;
  const eHand = tauHand * wa * dt;
  s.W += eHand;
  s.tau = tauHand;
  /* 電気 */
  const e = k * s.w;
  I = p.load === 'capled' ? 0 : n1Current(s, p, e);
  s.I = I; s.V = e - I * N1.rg;
  let fric = (fv(wa) * wa + Math.abs(fr(wa)) * Math.abs(wa)) * dt, eh = I * I * N1.rg * dt, light = 0, water = 0;
  switch (p.load) {
    case 'bulb': { const P = I * I * N1.Rb * dt; light += 0.05 * P; eh += 0.95 * P; break; }
    case 'led': { const P = Math.abs(I) * N1.Vf * dt; light += 0.3 * P; eh += 0.7 * P + I * I * N1.Rl * dt; break; }
    case 'motor': {
      const m = p.mw, tl = s.h < 1 ? m * 9.8 * N1.rd : 0, Jt = N1.Jm + m * N1.rd * N1.rd;
      const wm0 = s.wm;
      const a = (N1.km * I - tl - 1e-6 * s.wm) / Jt;
      s.wm += a * dt;
      if (s.wm < 0) s.wm = 0;                       // 歯止めがあり、おもりは下がらない
      if (s.h >= 1) { s.h = 1; s.wm = 0; }
      const wma = (wm0 + s.wm) / 2;
      s.h = Math.min(1, s.h + N1.rd * wma * dt);
      eh += I * I * N1.Rm * dt; fric += 1e-6 * wma * wma * dt;
      /* 歯止めで止めたぶんの運動エネルギーは熱に */
      if (wm0 > 0 && s.wm === 0) fric += 0.5 * Jt * wm0 * wm0;
      break;
    }
    case 'cap': { s.Vc += I * dt / N1.C; eh += I * I * N1.Rc * dt; break; }
    case 'capled': {
      const Il = Math.max(0, s.Vc - N1.Vf) / N1.Rl; s.I = Il; s.V = s.Vc;
      const dV = Il * dt / N1.C; light += 0.3 * Il * N1.Vf * dt; eh += 0.7 * Il * N1.Vf * dt + Il * Il * N1.Rl * dt;
      s.Vc = Math.max(0, s.Vc - dV); break;
    }
    case 'heater': { const P = I * I * N1.Rw * dt; water += P; s.Tw += P / (N1.mw * 4.19 + 10); break; }
    case 'gen2': {
      const a2 = (k * I - fv(s.w2) - fr(s.w2)) / N1.J, w20 = s.w2;
      if (Math.abs(s.w2) < 0.05 && Math.abs(k * I) < N1.c) s.w2 = 0; else s.w2 += a2 * dt;
      const w2a = (w20 + s.w2) / 2; s.th2 += w2a * dt;
      eh += I * I * N1.rg * dt; fric += (fv(w2a) * w2a + Math.abs(fr(w2a)) * Math.abs(w2a)) * dt;
      break;
    }
  }
  s.Elight += light; s.Ewater += water; s.Efric += fric; s.Eeh += eh; s.Eheat = s.Efric + s.Eeh;
  s.dots += I * dt * 40;
  /* いまのエネルギーの流れ（1 秒あたり）。急な変化をならして表示する */
  const d = {
    hand: eHand, fric, eh, light, water,
    pot: p.mw * 9.8 * (s.h - ha), cap: 0.5 * N1.C * s.Vc * s.Vc - ca,
    rot1: 0.5 * N1.J * s.w * s.w - r1a, rotL: n1RotL(s, p) - rLa,
  };
  const f = Math.min(1, dt / 0.25);
  for (const key in d) s.pw[key] = (s.pw[key] || 0) + (d[key] / dt - (s.pw[key] || 0)) * f;
}
/* 行き先ごとのエネルギー（これまでの合計） */
function n1Budget(s, p) {
  const m = p.mw;
  const rot = 0.5 * N1.J * s.w * s.w + n1RotL(s, p);
  const items = [
    ['回転の運動エネルギー', rot, '#2f6fd8'],
    ['光', s.Elight, '#f0b000'],
    ['おもりの位置エネルギー', m * 9.8 * s.h, '#2e9e4f'],
    ['コンデンサーの電気', 0.5 * N1.C * s.Vc * s.Vc, '#8a5cd6'],
    ['水をあたためた熱', s.Ewater, '#e0443a'],
    ['摩擦の熱', s.Efric, '#f5bf93'],
    ['電流による熱', s.Eeh, '#ee8a52'],
  ];
  return { items, sum: items.reduce((a, it) => a + it[1], 0) };
}
defineSim({
  id: 'N-01', title: 'エネルギーの変換',
  lead: '手回し発電機のハンドル（赤い取っ手）をドラッグして回してみましょう。手がした仕事が電気エネルギーになり、つないだものによって光・熱・位置エネルギーなどに姿を変えます。何もつながないときと、豆電球や LED をつないだときで、ハンドルの重さ（手ごたえ）がどう変わるでしょうか。下の図で、いまのエネルギーの流れと、これまでの合計が手がした仕事と等しいこと（エネルギー保存）を確かめられます。',
  dt: 1 / 600, speeds: [1], tools: ['watch'], stageHeight: 'clamp(460px, 74vh, 760px)',
  params: [
    { key: 'load', label: 'つなぐもの', type: 'select', value: 'bulb', options: N1_LOADS },
    { key: 'auto', label: '一定の力で自動で回す', type: 'check', value: false },
    { key: 'F', label: 'ハンドルを押す力', sym: 'F', unit: 'N', min: 0, max: 8, step: 0.1, value: 3, show: p => p.auto },
    { key: 'mw', label: 'おもりの質量', sym: 'm', unit: 'kg', min: 0.05, max: 0.5, step: 0.01, value: 0.1, show: p => p.load === 'motor' },
  ],
  actions: [{ label: 'エネルギーの記録を 0 にもどす', run: s => { s.W = 0; s.Elight = 0; s.Ewater = 0; s.Efric = 0; s.Eeh = 0; s.Eheat = 0; } }],
  graph: { x: 't', y: 'P' },
  init() { return n1Init(); },
  update(s, p, dt) { n1Step(s, p, dt); },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h, narrow = W < 640;
    const L = n1Layout(W, Hh, narrow);
    const { cx, cy, sc } = L;
    s._gc = [cx, cy, 60 * sc];
    /* 場面と下の図の境目 */
    D.line(g, 12, L.Hs, W - 12, L.Hs, rgba(C('ink-3'), 0.35), 1, [5, 5]);
    /* つないだもの（位置だけ先に求めて、導線を引いてから描く） */
    const lg = n1Load(g, s, p, L.box, false);
    const gen = n1GenGeom(cx, cy, sc, false);
    const flowI = p.load === 'capled' ? 0 : s.I;
    if (lg.a) {
      const [pa, pb] = n1Route(gen.ex[0], gen.ex[1], lg.a, lg.b, L.box.x - 30, L.box.x - 14);
      n1Cable(g, pb, '#30363c', -flowI, s.dots * 10);
      n1Cable(g, pa, '#d63a3a', flowI, s.dots * 10);
    }
    n1Load(g, s, p, L.box, true);
    /* 手回し発電機 */
    n1DrawGen(g, cx, cy, sc, s.th, { drag: !!s.drag, tint: 'y' });
    /* 発電機の下の説明：名前・回転数・手ごたえ */
    const ty = cy + 72 * sc + 16, tq = Math.abs(s.tau) / N1.Rh;
    D.text(g, '手回し発電機', cx, ty, { size: 12.5, weight: 800, align: 'center' });
    D.text(g, `${fmtFix(Math.abs(s.w) / TAU, 1)} 回/秒`, cx, ty + 18, { size: 12, weight: 700, align: 'center', color: C('q-vel') });
    const idle = !s.touched && !p.auto && Math.abs(s.w) < 0.1;
    if (idle) D.text(g, '赤い取っ手をドラッグ！', cx, ty + 38, { size: 12, weight: 700, align: 'center', color: C('q-force'), bg: rgba(C('sheet'), 0.92) });
    else {
      const bw = clamp(L.genW - 100, 50, 110), x0 = Math.max(8, cx - (bw + 100) / 2), bx = x0 + 52, by = ty + 30;
      D.text(g, '手ごたえ', bx - 6, by + 9, { size: 11, align: 'right', color: C('ink-2') });
      g.save(); rrPath(g, bx, by, bw, 10, 5); g.fillStyle = rgba(C('ink-3'), 0.2); g.fill();
      const fq = clamp(tq / 10, 0, 1);
      if (fq > 0.005) { rrPath(g, bx, by, Math.max(10, bw * fq), 10, 5); g.fillStyle = mixHex('#3aa655', '#e63946', fq); g.fill(); }
      g.restore();
      D.text(g, `${fmtFix(tq, 1)} N`, bx + bw + 6, by + 9, { size: 11.5, weight: 700 });
    }
    /* 電圧計と電流計 */
    const fullI = p.load === 'led' || p.load === 'capled' ? 100 : 1000;
    n1Gauge(g, L.m1[0], L.m1[1], L.mw, L.mh, s.V, 10, 'V', '電圧計', fmtFix(s.V, 2) + ' V');
    n1Gauge(g, L.m2[0], L.m2[1], L.mw, L.mh, s.I * 1000, fullI, 'mA', '電流計', fmtFix(s.I * 1000, 0) + ' mA');
    /* いまの流れ（1 秒あたり）と、これまでの合計 */
    n1DrawFlow(g, s, p, L.flow);
    n1DrawBudget(g, s, p, L.bud);
  },
  pointer: {
    hover(s, p, w) { const c = s._gc; if (!c) return ''; const hx = c[0] + Math.cos(s.th) * c[2], hy = c[1] + Math.sin(s.th) * c[2]; return Math.hypot(w.px - hx, w.py - hy) < 26 || Math.hypot(w.px - c[0], w.py - c[1]) < c[2] + 20 ? 'grab' : ''; },
    down(s, p, w, r) {
      const c = s._gc; if (!c || Math.hypot(w.px - c[0], w.py - c[1]) > c[2] + 30) return false;
      s.drag = { last: Math.atan2(w.py - c[1], w.px - c[0]), th: s.th }; s.touched = true;
      if (!r.playing) r.setPlaying(true);
      return true;
    },
    move(s, p, w) {
      const c = s._gc, d = s.drag; if (!c || !d) return;
      const a = Math.atan2(w.py - c[1], w.px - c[0]); let da = a - d.last;
      da -= Math.round(da / TAU) * TAU; d.th += da; d.last = a;
    },
    up(s) { s.drag = null; },
  },
  readouts(s, p) {
    const B = n1Budget(s, p), useful = B.items[1][1] + B.items[2][1] + B.items[3][1] + B.items[4][1];
    return [
      { label: '回転数', v: Math.abs(s.w) / TAU, unit: '回/s', digits: 2 },
      { label: '電圧', sym: 'V', v: s.V, unit: 'V', digits: 2 },
      { label: '電流', sym: 'I', v: s.I * 1000, unit: 'mA', sig: 3 },
      { label: '発電している電力', sym: 'P', v: s.V * s.I, unit: 'W', sig: 3 },
      { label: '手がした仕事', sym: 'W', v: s.W, unit: 'J', sig: 4 },
      { label: '行き先の合計', v: B.sum, unit: 'J', sig: 4 },
      { label: '役に立ったエネルギー（光・位置・電気・水の熱）', v: useful, unit: 'J', sig: 3 },
      { label: '手がした仕事のうち役に立った割合', v: s.W > 0.01 ? useful / s.W * 100 : 0, unit: '%', digits: 1 },
    ];
  },
  readNote: 'コンデンサーにためてから「ためた電気で LED をつける」に切りかえると、ためたエネルギーで LED が光ります。コンデンサーにためたまま手をはなすと、電気が逆に流れて発電機がモーターとして回り出します（電流計の針が逆にふれます）。',
  series: [
    { key: 'P', label: '発電している電力', sym: 'P', unit: 'W', color: 'q-heat', get: s => s.V * s.I },
    { key: 'V', label: '電圧', sym: 'V', unit: 'V', get: s => s.V },
    { key: 'I', label: '電流', sym: 'I', unit: 'mA', color: 'q-force', get: s => s.I * 1000 },
    { key: 'f', label: '回転数', unit: '回/s', color: 'q-vel', get: s => Math.abs(s.w) / TAU },
    { key: 'W', label: '手がした仕事', sym: 'W', unit: 'J', get: s => s.W },
    { key: 'h', label: 'おもりの高さ', sym: 'h', unit: 'm', color: 'q-pot', get: s => s.h },
    { key: 'Vc', label: 'コンデンサーの電圧', unit: 'V', get: s => s.Vc },
    { key: 'Tw', label: '水温', unit: '℃', color: 'q-heat', get: s => s.Tw },
  ],
});
/* 画面の割りつけ。場面（上）・下の図（流れと合計）に分け、どれも重ならないように位置を決める */
function n1Layout(W, Hh, narrow) {
  const L = { narrow };
  if (!narrow) {
    L.Hs = Math.round(Hh * 0.56);
    L.sc = clamp(Math.min((L.Hs - 110) / 150, W / 700), 0.7, 1.4);
    L.cx = 14 + 74 * L.sc; L.cy = 46 + 72 * L.sc + Math.max(0, (L.Hs - 116 - 144 * L.sc) / 2);
    L.genW = 150 * L.sc + 24;
    const bx = Math.max(L.cx + 84 * L.sc + 230, W * 0.56);
    L.box = { x: bx, y: 14, w: W - bx - 14, h: L.Hs - 20 };
    const g0 = L.cx + 84 * L.sc + 14, g1 = L.box.x - 40, mid = (g0 + g1) / 2;
    L.mw = clamp((g1 - g0 - 12) / 2, 84, 124); L.mh = Math.round(L.mw * 0.78);
    L.m1 = [mid - L.mw - 6, 40]; L.m2 = [mid + 6, 40];
    L.flow = { x: 16, y: L.Hs + 10, w: W * 0.56 - 16, h: Hh - L.Hs - 18 };
    L.bud = { x: W * 0.6, y: L.Hs + 10, w: W * 0.4 - 18, h: Hh - L.Hs - 18 };
  } else {
    L.Hs = Math.round(Hh * 0.37);
    L.sc = clamp(Math.min((L.Hs - 104) / 144, W / 420), 0.5, 0.9);
    L.cx = 8 + 74 * L.sc; L.cy = 44 + 72 * L.sc + Math.max(0, (L.Hs - 110 - 144 * L.sc) / 2);
    L.genW = 150 * L.sc + 16;
    const bx = L.cx + 80 * L.sc + 34;
    L.box = { x: bx, y: 10, w: W - bx - 6, h: L.Hs - 14 };
    L.mw = Math.min(118, (W - 40) / 2); L.mh = Math.round(L.mw * 0.76);
    L.m1 = [W / 2 - L.mw - 6, L.Hs + 8]; L.m2 = [W / 2 + 6, L.Hs + 8];
    const fy = L.Hs + L.mh + 16;
    L.flow = { x: 10, y: fy, w: W - 20, h: (Hh - fy) * 0.54 };
    L.bud = { x: 10, y: fy + L.flow.h + 4, w: W - 20, h: Hh - fy - L.flow.h - 8 };
  }
  return L;
}
/* 発電機の形（ケースの範囲と導線の出口） */
function n1GenGeom(cx, cy, sc, mirror) {
  const m = mirror ? -1 : 1, xr = cx + m * 76 * sc;
  return { l: cx - 54 * sc, r: cx + 76 * sc, t: cy - 46 * sc, b: cy + 46 * sc, ex: [[xr + m * 8 * sc, cy + 14 * sc], [xr + m * 8 * sc, cy + 28 * sc]] };
}
/* 歯車 */
function n1Gear(g, r, n, th, fill, edge, holes) {
  g.beginPath();
  const td = Math.max(2, r * 0.16);
  for (let i = 0; i < n; i++) {
    const a = i * TAU / n, w = TAU / n;
    const pts = [[a - w * 0.5, r - td], [a - w * 0.28, r - td], [a - w * 0.17, r], [a + w * 0.17, r], [a + w * 0.28, r - td]];
    for (const [aa, rr] of pts) { const x = Math.cos(aa) * rr, y = Math.sin(aa) * rr; i === 0 && aa === pts[0][0] ? g.moveTo(x, y) : g.lineTo(x, y); }
  }
  g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = edge; g.lineWidth = 1.1; g.stroke();
  if (holes) {
    for (let i = 0; i < holes; i++) { const a = th0(i); g.beginPath(); g.arc(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, r * 0.18, 0, TAU); g.fillStyle = 'rgba(80,60,20,0.18)'; g.fill(); g.strokeStyle = edge; g.lineWidth = 0.8; g.stroke(); }
  }
  function th0(i) { return i * TAU / holes + 0.4; }
  g.beginPath(); g.arc(0, 0, r * 0.22, 0, TAU); g.fillStyle = '#d9dde2'; g.fill(); g.strokeStyle = edge; g.stroke();
}
/* 手回し発電機の絵。透明なケースの中に、大きな歯車・小さな歯車・モーター（発電機）が見える */
function n1DrawGen(g, cx, cy, sc, th, o = {}) {
  const G = n1GenGeom(cx, cy, sc, false), ink = C('ink');
  const blue = o.tint === 'b';
  g.save();
  if (o.mirror) { g.translate(cx, 0); g.scale(-1, 1); g.translate(-cx, 0); }
  /* ケース（奥） */
  const cw = G.r - G.l, chh = G.b - G.t;
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.18)'; g.shadowBlur = 10 * sc; g.shadowOffsetY = 4 * sc;
  rrPath(g, G.l, G.t, cw, chh, 18 * sc);
  const gb = g.createLinearGradient(0, G.t, 0, G.b);
  if (blue) { gb.addColorStop(0, 'rgba(150,205,255,0.75)'); gb.addColorStop(1, 'rgba(60,140,220,0.8)'); }
  else { gb.addColorStop(0, 'rgba(255,224,110,0.78)'); gb.addColorStop(1, 'rgba(240,160,20,0.85)'); }
  g.fillStyle = gb; g.fill(); g.restore();
  /* 中の部品：モーター（発電機本体） */
  const px = cx + 50 * sc, R = 34 * sc, rp = 11 * sc;
  const mg = g.createRadialGradient(px - 8 * sc, cy - 8 * sc, 2, px, cy, 24 * sc);
  mg.addColorStop(0, '#f4f6f8'); mg.addColorStop(0.6, '#b7c0c8'); mg.addColorStop(1, '#7b8691');
  D.circle(g, px, cy, 22 * sc, mg, '#59636c', 1.2);
  for (let i = 0; i < 3; i++) { const a = -0.9 + i * 0.9; D.line(g, px + Math.cos(a) * 15 * sc, cy + Math.sin(a) * 15 * sc, px + Math.cos(a) * 19 * sc, cy + Math.sin(a) * 19 * sc, '#59636c', 1.6 * sc); }
  /* 小さな歯車（モーターの軸）と大きな歯車 */
  g.save(); g.translate(px, cy); g.rotate(-th * R / rp + 0.2); n1Gear(g, rp, 8, 0, '#fafafa', '#6b5a3a', 0); g.restore();
  g.save(); g.translate(cx, cy); g.rotate(th); n1Gear(g, R, 26, 0, blue ? 'rgba(235,245,255,0.95)' : 'rgba(255,251,240,0.96)', blue ? '#3a6a99' : '#8a6a20', 4); g.restore();
  /* 導線の出口（ゴムのブッシュ） */
  rrPath(g, G.r - 4 * sc, cy + 8 * sc, 12 * sc, 26 * sc, 4 * sc); g.fillStyle = '#3a3f45'; g.fill();
  /* ケース（手前）：ふち・つや・ねじ */
  rrPath(g, G.l, G.t, cw, chh, 18 * sc); g.strokeStyle = blue ? '#2c5d8f' : '#9b6a00'; g.lineWidth = 2; g.stroke();
  g.save(); rrPath(g, G.l, G.t, cw, chh, 18 * sc); g.clip();
  const sh = g.createLinearGradient(G.l, G.t, G.l + cw * 0.5, G.b);
  sh.addColorStop(0, 'rgba(255,255,255,0.55)'); sh.addColorStop(0.35, 'rgba(255,255,255,0.12)'); sh.addColorStop(0.36, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sh; g.fillRect(G.l, G.t, cw, chh); g.restore();
  for (const [sx, sy] of [[G.l + 9 * sc, G.t + 9 * sc], [G.r - 9 * sc, G.t + 9 * sc], [G.l + 9 * sc, G.b - 9 * sc], [G.r - 9 * sc, G.b - 9 * sc]]) { D.circle(g, sx, sy, 3 * sc, '#e9ecef', '#7a7f85', 0.8); D.line(g, sx - 2 * sc, sy, sx + 2 * sc, sy, '#7a7f85', 0.8); }
  g.restore();
  /* ハンドル（うで＋にぎり）。ケースより手前 */
  const mx = o.mirror ? -1 : 1, Lh = 60 * sc, ang = o.mirror ? Math.PI - th : th;
  const hx = cx + Math.cos(ang) * Lh, hy = cy + Math.sin(ang) * Lh;
  g.save(); g.lineCap = 'round';
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 11 * sc; g.beginPath(); g.moveTo(cx + 1.5, cy + 2.5); g.lineTo(hx + 1.5, hy + 2.5); g.stroke();
  g.strokeStyle = '#3d4248'; g.lineWidth = 10 * sc; g.beginPath(); g.moveTo(cx, cy); g.lineTo(hx, hy); g.stroke();
  g.strokeStyle = '#8b939b'; g.lineWidth = 3 * sc; g.beginPath(); g.moveTo(cx, cy - 2 * sc); g.lineTo(hx, hy - 2 * sc); g.stroke();
  g.restore();
  D.circle(g, cx, cy, 9 * sc, '#4a5057', '#22262a', 1.2); D.circle(g, cx - 2 * sc, cy - 2 * sc, 3 * sc, '#9aa2aa');
  /* にぎり：手前に向いた円柱を上から見た形 */
  const kr = 12 * sc;
  if (o.drag) D.circle(g, hx, hy, kr + 6, rgba(C('accent'), 0.25));
  const kg = g.createRadialGradient(hx - kr * 0.35, hy - kr * 0.35, 1, hx, hy, kr);
  if (blue) { kg.addColorStop(0, '#9fd4ff'); kg.addColorStop(1, '#1f6fb8'); } else { kg.addColorStop(0, '#ff8a80'); kg.addColorStop(1, '#c62828'); }
  D.circle(g, hx, hy, kr, kg, o.drag ? C('accent') : '#5a1010', o.drag ? 2.5 : 1.4);
  D.circle(g, hx - kr * 0.32, hy - kr * 0.32, kr * 0.28, 'rgba(255,255,255,0.65)');
  void mx; void ink;
  return G;
}
/* 導線の道すじ（直角に曲げる）。＋と−が交差しないよう、曲がる位置をずらす */
function n1Route(pa0, pb0, a, b, x1, x2) {
  const up = a[1] < pa0[1];
  const xa = up ? Math.min(x1, x2) : Math.max(x1, x2), xb = up ? Math.max(x1, x2) : Math.min(x1, x2);
  return [[pa0, [xa, pa0[1]], [xa, a[1]], a], [pb0, [xb, pb0[1]], [xb, b[1]], b]];
}
function n1RoundPath(g, pts, r) {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
    const rr = Math.min(r, Math.hypot(x1 - x0, y1 - y0) / 2, Math.hypot(x2 - x1, y2 - y1) / 2);
    if (rr < 0.5) g.lineTo(x1, y1); else g.arcTo(x1, y1, x2, y2, rr);
  }
  g.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
}
/* ビニール導線。電流が流れているときは、向きと速さがわかるように光る点が動く */
function n1Cable(g, pts, col, I, phase) {
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  n1RoundPath(g, pts, 10);
  g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 6.5; g.stroke();
  g.strokeStyle = col; g.lineWidth = 4.6; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.2; g.stroke();
  if (Math.abs(I) > 2e-4) {
    const seg = []; let tot = 0;
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); tot += l; }
    const gap = 18, off = ((phase * Math.sign(I) % gap) + gap) % gap;
    g.fillStyle = '#ffe45c'; g.strokeStyle = 'rgba(120,80,0,0.7)'; g.lineWidth = 0.8;
    for (let d = off; d < tot; d += gap) {
      let rem = d, i = 0; while (i < seg.length - 1 && rem > seg[i]) { rem -= seg[i]; i++; }
      const t = seg[i] > 0 ? rem / seg[i] : 0, x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t;
      g.beginPath(); g.arc(x, y, 2.3, 0, TAU); g.fill(); g.stroke();
    }
  }
  g.restore();
}
/* 端子（ねじ止め）。＋は赤、−は黒 */
function n1Term(g, x, y, plus, u) {
  D.circle(g, x, y, 6 * u + 1, plus ? '#d63a3a' : '#30363c', 'rgba(0,0,0,0.5)', 1);
  D.circle(g, x, y, 3.4 * u, '#e7eaed', '#6b7177', 0.8);
  D.line(g, x - 2.2 * u, y - 2.2 * u, x + 2.2 * u, y + 2.2 * u, '#6b7177', 1);
}
function n1TermBlock(g, x, ya, yb, u) {
  g.save(); rrPath(g, x - 10 * u, ya - 12 * u, 20 * u, yb - ya + 24 * u, 5 * u); g.fillStyle = Theme.dark ? '#d8d2c4' : '#efe7d6'; g.fill(); g.strokeStyle = 'rgba(90,80,60,0.7)'; g.lineWidth = 1; g.stroke(); g.restore();
  n1Term(g, x, ya, true, u); n1Term(g, x, yb, false, u);
}
function n1Wire(g, pts, col) { g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; n1RoundPath(g, pts, 6); g.strokeStyle = col || '#b06a2c'; g.lineWidth = 2; g.stroke(); g.restore(); }
/* 指針つきメーター（中央が 0。逆向きに流れると左にふれる） */
function n1Gauge(g, x, y, w, h, v, full, unit, title, txt) {
  const u = w / 118;
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.2)'; g.shadowBlur = 6; g.shadowOffsetY = 2;
  rrPath(g, x, y, w, h, 9 * u); g.fillStyle = Theme.dark ? '#2a3036' : '#39414a'; g.fill(); g.restore();
  const fx = x + 6 * u, fy = y + 6 * u, fw = w - 12 * u, fh = h * 0.6;
  g.save(); rrPath(g, fx, fy, fw, fh, 5 * u); g.fillStyle = '#fbfaf5'; g.fill(); g.clip();
  const pcx = fx + fw / 2, pcy = fy + fh - 5 * u, R = Math.min(fh - 9 * u, fw * 0.55), A0 = 0.9;
  g.strokeStyle = '#3c3c3c'; g.lineWidth = 1.2; g.beginPath(); g.arc(pcx, pcy, R, -Math.PI / 2 - A0, -Math.PI / 2 + A0); g.stroke();
  g.strokeStyle = 'rgba(214,40,40,0.5)'; g.lineWidth = 3; g.beginPath(); g.arc(pcx, pcy, R - 2, -Math.PI / 2 - A0, -Math.PI / 2 - A0 * 0.98); g.stroke();
  g.strokeStyle = '#3c3c3c'; g.lineWidth = 1;
  for (let i = -10; i <= 10; i++) {
    const a = -Math.PI / 2 + A0 * i / 10, mj = i % 5 === 0, r1 = R - (mj ? 7 : 4) * u;
    g.beginPath(); g.moveTo(pcx + Math.cos(a) * R, pcy + Math.sin(a) * R); g.lineTo(pcx + Math.cos(a) * r1, pcy + Math.sin(a) * r1); g.stroke();
  }
  g.fillStyle = '#3c3c3c'; g.font = `${Math.round(8 * u + 1)}px ${FONT}`;
  g.textAlign = 'center'; g.fillText('0', pcx, pcy - R + 17 * u);
  for (const i of [-1, 1]) { const a = -Math.PI / 2 + A0 * i * 0.86, rr = R - 12 * u; g.fillText(i < 0 ? '−' : '＋', pcx + Math.cos(a) * rr, pcy + Math.sin(a) * rr + 4 * u); }
  g.textAlign = 'right'; g.fillText(`±${full}`, fx + fw - 5 * u, fy + fh - 6 * u);
  g.font = `700 ${Math.round(12 * u + 1)}px ${FONT}`; g.fillStyle = '#2a2a2a'; g.textAlign = 'left'; g.fillText(unit, fx + 6 * u, fy + fh - 6 * u);
  const a = -Math.PI / 2 + A0 * clamp(v / full, -1.06, 1.06);
  g.strokeStyle = 'rgba(0,0,0,0.15)'; g.lineWidth = 2; g.beginPath(); g.moveTo(pcx + 1, pcy + 1.5); g.lineTo(pcx + Math.cos(a) * R * 0.96 + 1, pcy + Math.sin(a) * R * 0.96 + 1.5); g.stroke();
  g.strokeStyle = '#d62828'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(pcx, pcy); g.lineTo(pcx + Math.cos(a) * R * 0.96, pcy + Math.sin(a) * R * 0.96); g.stroke();
  D.circle(g, pcx, pcy, 3.2 * u, '#2a2a2a');
  g.restore();
  D.text(g, title, x + 8 * u, y + h - 9 * u, { size: Math.round(10 * u + 1), color: '#cfd6dc', weight: 700 });
  D.text(g, txt, x + w - 8 * u, y + h - 9 * u, { size: Math.round(12 * u + 1), color: '#8dffa8', weight: 700, align: 'right' });
}
/* つないだもの。box の中に収めて描き、＋端子 a と−端子 b の位置を返す（dr が false なら位置だけ） */
function n1Load(g, s, p, B, dr) {
  const A = { x: B.x, y: B.y, w: B.w, h: B.h - 40 };
  const u = clamp(Math.min(A.w / 250, A.h / 200), 0.3, 1.3), cx = A.x + A.w / 2, by = A.y + A.h, ink = C('ink');
  const P = s.V * s.I;
  let a = null, b = null, label = '', status = '';
  const tx = A.x + 14 * u;
  switch (p.load) {
    case 'none': {
      a = [cx - 36 * u, by - 70 * u]; b = [cx - 36 * u, by - 40 * u];
      label = 'なにもつないでいない'; status = '回路が切れていて、電流は 0';
      if (dr) { n1Clip(g, a[0], a[1], u, true); n1Clip(g, b[0], b[1], u, false); }
      break;
    }
    case 'bulb': {
      const yb = by - 16 * u, gy = yb - 92 * u, bxx = cx + 10 * u;
      a = [tx, yb - 50 * u]; b = [tx, yb - 22 * u];
      label = '豆電球'; status = `電力 ${fmtFix(Math.max(0, P), 2)} W`;
      if (!dr) break;
      const glow = clamp(P / 1.0, 0, 1.3);
      /* 台 */
      g.save(); rrPath(g, tx - 16 * u, yb, bxx + 60 * u - tx + 16 * u, 12 * u, 3 * u); g.fillStyle = '#c99a62'; g.fill(); g.strokeStyle = '#8a6236'; g.lineWidth = 1; g.stroke(); g.restore();
      n1TermBlock(g, tx, a[1], b[1], u);
      /* ソケットへの線 */
      n1Wire(g, [a, [bxx - 30 * u, a[1]], [bxx - 30 * u, yb - 30 * u], [bxx - 14 * u, yb - 30 * u]]);
      n1Wire(g, [b, [bxx - 14 * u, b[1]]]);
      /* ソケット */
      g.save(); rrPath(g, bxx - 16 * u, yb - 40 * u, 32 * u, 40 * u, 4 * u); g.fillStyle = '#e6e1d6'; g.fill(); g.strokeStyle = '#7f7a70'; g.lineWidth = 1; g.stroke(); g.restore();
      /* 口金（ねじの山） */
      g.save(); rrPath(g, bxx - 11 * u, yb - 60 * u, 22 * u, 22 * u, 3 * u);
      const mg = g.createLinearGradient(bxx - 11 * u, 0, bxx + 11 * u, 0); mg.addColorStop(0, '#8d949b'); mg.addColorStop(0.4, '#eef1f3'); mg.addColorStop(1, '#7c838a');
      g.fillStyle = mg; g.fill(); g.strokeStyle = '#5f666d'; g.lineWidth = 0.8; g.stroke();
      for (let i = 1; i < 4; i++) D.line(g, bxx - 11 * u, yb - 60 * u + i * 5.5 * u, bxx + 11 * u, yb - 60 * u + i * 5.5 * u - 2 * u, '#6b7279', 0.8);
      g.restore();
      /* 光のにじみ */
      if (glow > 0.02) {
        const gr = g.createRadialGradient(bxx, gy, 4, bxx, gy, 95 * u); gr.addColorStop(0, `rgba(255,214,90,${0.75 * Math.min(1, glow)})`); gr.addColorStop(1, 'rgba(255,214,90,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(bxx, gy, 95 * u, 0, TAU); g.fill();
        g.save(); g.strokeStyle = `rgba(240,170,0,${0.6 * Math.min(1, glow)})`; g.lineWidth = 2; g.lineCap = 'round';
        for (let i = 0; i < 8; i++) { const an = -Math.PI / 2 + (i - 3.5) * 0.36; g.beginPath(); g.moveTo(bxx + Math.cos(an) * 38 * u, gy + Math.sin(an) * 38 * u); g.lineTo(bxx + Math.cos(an) * (46 + 10 * Math.min(1, glow)) * u, gy + Math.sin(an) * (46 + 10 * Math.min(1, glow)) * u); g.stroke(); }
        g.restore();
      }
      /* ガラス球 */
      g.save(); g.beginPath(); g.arc(bxx, gy, 30 * u, Math.PI * 0.72, Math.PI * 2.28); g.lineTo(bxx + 10 * u, yb - 60 * u); g.lineTo(bxx - 10 * u, yb - 60 * u); g.closePath();
      const gg = g.createRadialGradient(bxx - 10 * u, gy - 12 * u, 2, bxx, gy, 32 * u);
      if (glow > 0.02) { gg.addColorStop(0, '#fffdf0'); gg.addColorStop(1, `rgba(255,${200 + 30 * (1 - Math.min(1, glow))},120,${0.55 + 0.4 * Math.min(1, glow)})`); }
      else { gg.addColorStop(0, 'rgba(255,255,255,0.95)'); gg.addColorStop(1, 'rgba(200,220,235,0.55)'); }
      g.fillStyle = gg; g.fill(); g.strokeStyle = 'rgba(80,100,120,0.8)'; g.lineWidth = 1.3; g.stroke(); g.restore();
      /* フィラメント */
      g.save(); g.strokeStyle = '#6b6b6b'; g.lineWidth = 1; g.beginPath(); g.moveTo(bxx - 5 * u, yb - 60 * u); g.lineTo(bxx - 9 * u, gy + 2 * u); g.moveTo(bxx + 5 * u, yb - 60 * u); g.lineTo(bxx + 9 * u, gy + 2 * u); g.stroke();
      g.strokeStyle = glow > 0.02 ? mixHex('#d9480f', '#fff6c8', Math.min(1, glow)) : '#555'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(bxx - 9 * u, gy + 2 * u);
      for (let i = 1; i <= 12; i++) g.lineTo(bxx - 9 * u + i * 1.5 * u, gy + 2 * u + (i % 2 ? -3.5 : 0) * u);
      g.stroke(); g.restore();
      D.circle(g, bxx - 12 * u, gy - 12 * u, 5 * u, 'rgba(255,255,255,0.75)');
      status += glow > 0.15 ? '（明るく光る）' : glow > 0.02 ? '（うっすら光る）' : '';
      break;
    }
    case 'led': case 'capled': {
      const cap = p.load === 'capled';
      const ly = by - 92 * u, lx = cap ? cx + 62 * u : cx + 40 * u;
      label = cap ? 'コンデンサー → LED' : 'LED（赤）と抵抗 100 Ω';
      const lit = clamp(Math.abs(s.I) / 0.012, 0, 1.4);
      if (cap) {
        a = [A.x + 8 * u, by - 96 * u]; b = [A.x + 8 * u, by - 66 * u];
        status = `発電機は切りはなし・${fmtFix(s.Vc, 2)} V`;
      } else {
        a = [tx, ly - 4 * u]; b = [tx, ly + 58 * u];
        status = Math.abs(s.V) < N1.Vf ? `約 ${N1.Vf} V 未満では光らない` : `電流 ${fmtFix(s.I * 1000, 0)} mA で光る`;
      }
      if (!dr) break;
      const rx0 = cap ? cx - 18 * u : tx + 28 * u, rx1 = rx0 + 46 * u, ry = ly - 4 * u;
      if (cap) {
        n1Clip(g, a[0], a[1], u, true); n1Clip(g, b[0], b[1], u, false);
        const ccx = cx - 54 * u;
        n1DrawCap(g, s, ccx, by - 70 * u, u, false);
        n1Wire(g, [[ccx - 7 * u, by - 70 * u + 34 * u], [ccx - 7 * u, by - 70 * u + 44 * u], [ccx - 26 * u, by - 70 * u + 44 * u], [ccx - 26 * u, ry], [rx0, ry]]);
        n1Wire(g, [[ccx + 7 * u, by - 70 * u + 34 * u], [ccx + 7 * u, by - 6 * u], [lx + 6 * u, by - 6 * u], [lx + 6 * u, ly + 40 * u]]);
      } else {
        n1TermBlock(g, tx, a[1], b[1], u);
        n1Wire(g, [a, [rx0, ry]]);
        n1Wire(g, [b, [lx + 6 * u, b[1]], [lx + 6 * u, ly + 40 * u]]);
      }
      n1Resistor(g, rx0, rx1, ry, u);
      n1Wire(g, [[rx1, ry], [lx - 16 * u, ry], [lx - 16 * u, ly + 48 * u], [lx - 6 * u, ly + 48 * u], [lx - 6 * u, ly + 24 * u]]);
      /* 足 */
      D.line(g, lx - 6 * u, ly + 24 * u, lx - 6 * u, ly + 48 * u, '#9aa1a8', 2);
      D.line(g, lx + 6 * u, ly + 24 * u, lx + 6 * u, ly + 40 * u, '#9aa1a8', 2);
      if (lit > 0.02) { const gr = g.createRadialGradient(lx, ly, 2, lx, ly, 70 * u); gr.addColorStop(0, `rgba(255,50,50,${0.75 * Math.min(1, lit)})`); gr.addColorStop(1, 'rgba(255,50,50,0)'); g.fillStyle = gr; g.beginPath(); g.arc(lx, ly, 70 * u, 0, TAU); g.fill(); }
      /* 本体（ドーム） */
      g.save(); g.beginPath(); g.moveTo(lx - 13 * u, ly + 18 * u); g.lineTo(lx - 13 * u, ly - 8 * u); g.arc(lx, ly - 8 * u, 13 * u, Math.PI, 0); g.lineTo(lx + 13 * u, ly + 18 * u); g.closePath();
      const lg = g.createLinearGradient(lx - 13 * u, 0, lx + 13 * u, 0);
      if (lit > 0.02) { lg.addColorStop(0, '#ff6b6b'); lg.addColorStop(0.45, '#fff0f0'); lg.addColorStop(1, '#ff3b3b'); } else { lg.addColorStop(0, 'rgba(200,40,40,0.75)'); lg.addColorStop(0.45, 'rgba(255,170,170,0.75)'); lg.addColorStop(1, 'rgba(170,30,30,0.8)'); }
      g.fillStyle = lg; g.fill(); g.strokeStyle = '#7a1414'; g.lineWidth = 1.2; g.stroke(); g.restore();
      g.save(); rrPath(g, lx - 16 * u, ly + 18 * u, 32 * u, 6 * u, 2 * u); g.fillStyle = lit > 0.02 ? '#ff5a5a' : 'rgba(190,40,40,0.85)'; g.fill(); g.strokeStyle = '#7a1414'; g.lineWidth = 1; g.stroke(); g.restore();
      D.line(g, lx - 5 * u, ly + 18 * u, lx - 5 * u, ly - 2 * u, 'rgba(110,20,20,0.7)', 1.4);
      g.save(); g.fillStyle = 'rgba(110,20,20,0.7)'; g.beginPath(); g.moveTo(lx + 2 * u, ly + 18 * u); g.lineTo(lx + 2 * u, ly + 2 * u); g.lineTo(lx + 8 * u, ly + 6 * u); g.lineTo(lx + 6 * u, ly + 18 * u); g.closePath(); g.fill(); g.restore();
      D.text(g, '＋', lx - 18 * u, ly + 46 * u, { size: 10, align: 'right', color: C('ink-2'), weight: 700 });
      break;
    }
    case 'motor': {
      /* 机の上のモーター → 巻き上げドラム → 糸 → おもり。右に高さの目盛り */
      const my = A.y + 34 * u, mxx = cx - 34 * u, dx = cx + 36 * u, dr2 = 13 * u;
      const top = my + dr2, bot = by - 4 * u, Hpx = bot - top - 54 * u;
      a = [tx, my - 10 * u]; b = [tx, my + 14 * u];
      label = 'モーターでおもりを持ち上げる';
      status = `${s.h >= 1 ? 'いちばん上まで上がった' : '高さ ' + fmtFix(s.h * 100, 1) + ' cm'} ・ ${fmtFix(p.mw * 9.8 * s.h, 2)} J`;
      if (!dr) break;
      /* 台（机の端） */
      g.save(); rrPath(g, A.x + 2 * u, my + 22 * u, dx - 22 * u - A.x - 2 * u, 8 * u, 2 * u); g.fillStyle = '#c99a62'; g.fill(); g.strokeStyle = '#8a6236'; g.lineWidth = 1; g.stroke(); g.restore();
      n1TermBlock(g, tx, a[1], b[1], u);
      n1Wire(g, [a, [mxx - 30 * u, a[1]], [mxx - 30 * u, my - 4 * u], [mxx - 24 * u, my - 4 * u]]);
      n1Wire(g, [b, [mxx - 24 * u, b[1]], [mxx - 24 * u, my + 6 * u]]);
      /* モーター（横から見た円筒） */
      g.save(); rrPath(g, mxx - 24 * u, my - 16 * u, 52 * u, 34 * u, 8 * u);
      const mg = g.createLinearGradient(0, my - 16 * u, 0, my + 18 * u); mg.addColorStop(0, '#dfe4e8'); mg.addColorStop(0.35, '#ffffff'); mg.addColorStop(1, '#8d979f');
      g.fillStyle = mg; g.fill(); g.strokeStyle = '#59636c'; g.lineWidth = 1.2; g.stroke(); g.restore();
      g.save(); rrPath(g, mxx - 24 * u, my - 16 * u, 12 * u, 34 * u, 6 * u); g.fillStyle = 'rgba(60,70,80,0.35)'; g.fill(); g.restore();
      D.text(g, 'M', mxx + 4 * u, my + 6 * u, { size: Math.round(13 * u + 2), weight: 800, align: 'center', color: '#3a434c' });
      /* 軸とドラム（回転が見えるように、しま模様が流れる） */
      D.line(g, mxx + 28 * u, my + 1 * u, dx - 16 * u, my + 1 * u, '#59636c', 3);
      const rot = s.h / N1.rd;
      g.save(); rrPath(g, dx - 16 * u, my + 1 * u - dr2, 32 * u, 2 * dr2, 3 * u); g.fillStyle = '#e8d3a8'; g.fill(); g.clip();
      g.strokeStyle = '#a07a3a'; g.lineWidth = 1.4;
      for (let i = 0; i < 8; i++) { const ph = ((rot + i * TAU / 8) % TAU + TAU) % TAU; if (ph < Math.PI) { const yy = my + 1 * u - Math.cos(ph) * dr2; g.beginPath(); g.moveTo(dx - 16 * u, yy); g.lineTo(dx + 16 * u, yy); g.stroke(); } }
      g.restore();
      g.save(); rrPath(g, dx - 16 * u, my + 1 * u - dr2, 32 * u, 2 * dr2, 3 * u); g.strokeStyle = '#7a5a26'; g.lineWidth = 1.2; g.stroke(); g.restore();
      /* 糸とおもり */
      const wy = top + 10 * u + Hpx * (1 - s.h), mw = (34 + p.mw * 40) * u, mh = (16 + p.mw * 30) * u;
      D.line(g, dx, my + 1 * u + dr2, dx, wy, '#555', 1.2);
      D.line(g, dx, wy, dx, wy + 6 * u, '#555', 1.5);
      g.save(); rrPath(g, dx - mw / 2, wy + 6 * u, mw, mh, 3 * u);
      const wg = g.createLinearGradient(dx - mw / 2, 0, dx + mw / 2, 0); wg.addColorStop(0, '#5b6670'); wg.addColorStop(0.4, '#a4afb8'); wg.addColorStop(1, '#4b555e');
      g.fillStyle = wg; g.fill(); g.strokeStyle = '#2f363c'; g.lineWidth = 1; g.stroke(); g.restore();
      D.text(g, `${fmt(p.mw, 2)} kg`, dx - mw / 2 - 5, wy + 6 * u + mh / 2 + 4, { size: 10.5, weight: 700, align: 'right', color: C('ink-2') });
      /* 高さの目盛り（0〜100 cm） */
      const sx = dx + mw / 2 + 16 * u, y0 = top + 10 * u + Hpx + 6 * u + mh, y1 = top + 10 * u + 6 * u + mh;
      D.line(g, sx, y0, sx, y1, C('ink-2'), 1.2);
      for (let i = 0; i <= 10; i++) { const yy = y0 + (y1 - y0) * i / 10; D.line(g, sx, yy, sx + (i % 5 ? 4 : 8) * u, yy, C('ink-2'), 1); if (i % 5 === 0) D.text(g, `${i * 10}`, sx + 10 * u, yy + 3.5, { size: 9.5, color: C('ink-2') }); }
      D.text(g, 'cm', sx + 10 * u, y1 - 8, { size: 9.5, color: C('ink-2') });
      D.line(g, sx - 3, wy + 6 * u + mh, sx + 3, wy + 6 * u + mh, C('q-pot'), 2.5);
      break;
    }
    case 'cap': {
      const ccx = cx + 20 * u, ccy = by - 104 * u;
      a = [tx, ccy + 40 * u]; b = [tx, ccy + 66 * u];
      label = 'コンデンサー（1 F）';
      status = `${fmtFix(s.Vc, 2)} V ・ ${fmtFix(0.5 * N1.C * s.Vc * s.Vc, 2)} J たまった`;
      if (!dr) break;
      n1TermBlock(g, tx, a[1], b[1], u);
      n1Wire(g, [a, [ccx - 7 * u, a[1]], [ccx - 7 * u, ccy + 34 * u]]);
      n1Wire(g, [b, [ccx + 7 * u, b[1]], [ccx + 7 * u, ccy + 34 * u]]);
      n1DrawCap(g, s, ccx, ccy, u, true);
      break;
    }
    case 'heater': {
      const bw = 124 * u, bh = 116 * u, bcx = cx + 22 * u, btop = by - bh - 4 * u;
      a = [tx, btop - 2 * u]; b = [tx, btop + 24 * u];
      label = 'ヒーターで水をあたためる';
      status = `水温 ${fmtFix(s.Tw, 2)} ℃ ・ ${fmtFix(s.Ewater, 1)} J`;
      if (!dr) break;
      const hot = clamp(P / 3, 0, 1);
      const Bk = drawBeaker(g, bcx, btop, bw, bh);
      const ys = Bk.bot - bh * 0.62;
      drawWater(g, Bk.l, Bk.r, ys, Bk.bot, { wave: hot * 0.6, t: s.t });
      /* ニクロム線ヒーター：2 本の支柱の下にコイル */
      const hx0 = bcx - 36 * u, hx1 = bcx + 10 * u, hy = Bk.bot - 18 * u;
      n1TermBlock(g, tx, a[1], b[1], u);
      n1Wire(g, [a, [hx0, a[1]], [hx0, btop + 8 * u]]);
      n1Wire(g, [b, [hx1 - 16 * u, b[1]], [hx1 - 16 * u, btop - 14 * u], [hx1, btop - 14 * u], [hx1, btop + 8 * u]]);
      D.line(g, hx0, btop + 8 * u, hx0, hy, '#7d858c', 3); D.line(g, hx1, btop + 8 * u, hx1, hy, '#7d858c', 3);
      if (hot > 0.05) { const gr = g.createRadialGradient((hx0 + hx1) / 2, hy, 2, (hx0 + hx1) / 2, hy, 40 * u); gr.addColorStop(0, `rgba(255,120,40,${0.5 * hot})`); gr.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = gr; g.fillRect(hx0 - 30 * u, hy - 40 * u, hx1 - hx0 + 60 * u, 60 * u); }
      g.save(); g.strokeStyle = hot > 0.05 ? mixHex('#a33', '#ffb347', hot) : '#6c4a3a'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(hx0, hy);
      const n = 9; for (let i = 0; i <= n * 8; i++) { const t = i / (n * 8), x = hx0 + (hx1 - hx0) * t, an = t * n * TAU; g.lineTo(x + Math.sin(an) * 2 * u, hy + Math.cos(an) * 6 * u); }
      g.lineTo(hx1, hy); g.stroke(); g.restore();
      if (hot > 0.1) { g.save(); g.strokeStyle = `rgba(255,255,255,${0.5 * hot})`; g.lineWidth = 1.2; for (let i = 0; i < 3; i++) { const x = hx0 + 8 * u + i * 14 * u; g.beginPath(); for (let k = 0; k < 12; k++) { const yy = hy - 10 * u - k * 5 * u, xx = x + Math.sin(s.t * 6 + k * 0.8 + i) * 2.5 * u; k ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); } g.restore(); }
      drawThermometer(g, Bk.r - 22 * u, btop - 26 * u, Bk.bot - 14 * u, s.Tw, 15, 35, '', { inset: true });
      drawBeakerShine(g, Bk);
      break;
    }
    case 'gen2': {
      const sc2 = 0.82 * u, gcx = cx + 46 * u, gcy = by - 74 * u;
      const G2 = n1GenGeom(gcx, gcy, sc2, true);
      a = [tx, G2.ex[0][1] - 10 * u]; b = [tx, G2.ex[1][1] + 10 * u];
      label = 'もう 1 台の手回し発電機';
      status = `${fmtFix(Math.abs(s.w2) / TAU, 1)} 回/秒（モーターとして回る）`;
      if (!dr) break;
      n1TermBlock(g, tx, a[1], b[1], u);
      n1Wire(g, [a, [G2.ex[0][0] - 14 * u, a[1]], [G2.ex[0][0] - 14 * u, G2.ex[0][1]], G2.ex[0]], '#d63a3a');
      n1Wire(g, [b, [G2.ex[1][0] - 8 * u, b[1]], [G2.ex[1][0] - 8 * u, G2.ex[1][1]], G2.ex[1]], '#30363c');
      n1DrawGen(g, gcx, gcy, sc2, s.th2, { tint: 'b', mirror: true });
      break;
    }
  }
  if (dr) {
    D.text(g, label, B.x + B.w / 2, B.y + B.h - 22, { size: 12.5, weight: 800, align: 'center' });
    D.text(g, status, B.x + B.w / 2, B.y + B.h - 5, { size: 11, align: 'center', color: C('ink-2') });
  }
  return { a, b };
}
/* わにぐちクリップ（何にもつながっていない導線の先） */
function n1Clip(g, x, y, u, plus) {
  g.save(); g.translate(x, y);
  g.fillStyle = plus ? '#d63a3a' : '#30363c'; rrPath(g, 0, -5 * u, 18 * u, 10 * u, 3 * u); g.fill();
  g.fillStyle = '#c3c9ce'; g.strokeStyle = '#6b7177'; g.lineWidth = 0.8;
  g.beginPath(); g.moveTo(18 * u, -5 * u); g.lineTo(32 * u, -9 * u); g.lineTo(32 * u, -3 * u); g.lineTo(18 * u, -1 * u); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(18 * u, 5 * u); g.lineTo(32 * u, 9 * u); g.lineTo(32 * u, 3 * u); g.lineTo(18 * u, 1 * u); g.closePath(); g.fill(); g.stroke();
  g.restore();
}
/* 抵抗器（色の帯） */
function n1Resistor(g, x0, x1, y, u) {
  const w = x1 - x0;
  D.line(g, x0, y, x0 + w * 0.2, y, '#9aa1a8', 2); D.line(g, x0 + w * 0.8, y, x1, y, '#9aa1a8', 2);
  g.save(); rrPath(g, x0 + w * 0.2, y - 6 * u, w * 0.6, 12 * u, 5 * u); g.fillStyle = '#e8d2a6'; g.fill(); g.strokeStyle = '#8a7350'; g.lineWidth = 1; g.stroke(); g.restore();
  ['#8b4513', '#111', '#8b4513', '#d4af37'].forEach((c, i) => D.rect(g, x0 + w * (0.29 + i * 0.12), y - 5.5 * u, w * 0.05, 11 * u, c));
}
/* 電気二重層コンデンサー（1 F）。たまったエネルギーを横の目盛りで示す */
function n1DrawCap(g, s, x, y, u, big) {
  const w = 34 * u, hh = 52 * u, yt = y - hh / 2 + 8 * u;
  g.save(); rrPath(g, x - w / 2, yt, w, hh, 6 * u);
  const cg = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); cg.addColorStop(0, '#1f3e73'); cg.addColorStop(0.4, '#4a74b8'); cg.addColorStop(1, '#17305a');
  g.fillStyle = cg; g.fill(); g.strokeStyle = '#10213f'; g.lineWidth = 1.1; g.stroke();
  rrPath(g, x + w * 0.14, yt, w * 0.24, hh, 2); g.fillStyle = 'rgba(220,230,245,0.8)'; g.fill();
  g.restore();
  for (let i = 0; i < 3; i++) D.text(g, '−', x + w * 0.26, yt + 14 * u + i * 13 * u, { size: Math.round(10 * u + 1), align: 'center', color: '#17305a', weight: 800 });
  g.save(); g.beginPath(); g.ellipse(x, yt + 1, w / 2 - 1, 4 * u, 0, 0, TAU); g.fillStyle = '#c9d0d6'; g.fill(); g.strokeStyle = '#7f878e'; g.lineWidth = 0.8; g.stroke(); g.restore();
  D.text(g, '1F', x - w * 0.18, yt + hh * 0.62, { size: Math.round(10 * u + 1), weight: 800, align: 'center', color: '#e8f0ff' });
  D.line(g, x - 7 * u, yt + hh, x - 7 * u, yt + hh + 8 * u, '#9aa1a8', 2); D.line(g, x + 7 * u, yt + hh, x + 7 * u, yt + hh + 8 * u, '#9aa1a8', 2);
  /* たまり具合の目盛り（最大 6 V） */
  const gx = x + w / 2 + 12 * u, gh = hh + 4 * u, f = clamp(s.Vc / 6, 0, 1);
  g.save(); rrPath(g, gx, yt - 2 * u, 10 * u, gh, 5 * u); g.fillStyle = rgba(C('ink-3'), 0.18); g.fill(); g.strokeStyle = rgba(C('ink-3'), 0.6); g.lineWidth = 1; g.stroke();
  if (f > 0.005) { rrPath(g, gx, yt - 2 * u + gh * (1 - f), 10 * u, gh * f, 5 * u); g.fillStyle = '#8a5cd6'; g.fill(); }
  g.restore();
  if (big) D.text(g, `${fmtFix(s.Vc, 2)} V`, gx + 16 * u, yt + gh * (1 - f) + 6, { size: 12, weight: 700, color: '#7a4cc6' });
}
/* いまのエネルギーの流れ（1 秒あたり）。左が入ってくるもの、右が行き先。帯の太さが量 */
function n1DrawFlow(g, s, p, R) {
  const pw = s.pw || {}, v = k => pw[k] || 0;
  const rotLName = p.load === 'gen2' ? 'もう 1 台の回転' : 'モーターの回転';
  const src = [
    ['手がする仕事', Math.max(0, v('hand')), '#e0565b'],
    ['ハンドルの回転（おそくなる）', Math.max(0, -v('rot1')), '#2f6fd8'],
    [rotLName + '（おそくなる）', Math.max(0, -v('rotL')), '#4fa3e0'],
    ['コンデンサーから', Math.max(0, -v('cap')), '#8a5cd6'],
  ];
  const snk = [
    ['ハンドルの回転（速くなる）', Math.max(0, v('rot1')), '#2f6fd8'],
    ['摩擦の熱', Math.max(0, v('fric')), '#f5bf93'],
    ['電流による熱', Math.max(0, v('eh')), '#ee8a52'],
    ['光', Math.max(0, v('light')), '#f0b000'],
    ['おもりの位置エネルギー', Math.max(0, v('pot')), '#2e9e4f'],
    ['コンデンサーにたまる', Math.max(0, v('cap')), '#8a5cd6'],
    ['水の温度を上げる', Math.max(0, v('water')), '#e0443a'],
    [rotLName + '（速くなる）', Math.max(0, v('rotL')), '#4fa3e0'],
  ];
  const tS = src.reduce((a2, it) => a2 + it[1], 0), tK = snk.reduce((a2, it) => a2 + it[1], 0), tot = Math.max(tS, tK);
  s.pmax = Math.max(tot, (s.pmax || 1) * 0.995, 0.5);
  D.text(g, 'いまのエネルギーの流れ（1 秒あたり）', R.x, R.y + 12, { size: 12.5, weight: 800 });
  const fy0 = R.y + 24, fh = R.h - 28;
  if (tot < 0.01) { D.text(g, 'いまはエネルギーが流れていません', R.x + R.w / 2, fy0 + fh / 2, { size: 12, align: 'center', color: C('ink-2') }); return; }
  const narrow = R.w < 420;
  const Lw = narrow ? 70 : 104, Rw = narrow ? 118 : 160;
  const xL = R.x + Lw, xR = R.x + R.w - Rw, bw = 10;
  const thr = tot * 0.004;
  const S = src.filter(it => it[1] > thr), K = snk.filter(it => it[1] > thr);
  const gap = 5, kmax = (fh - gap * Math.max(S.length, K.length)) / s.pmax, k = Math.max(0, kmax);
  /* 各ブロックの位置 */
  const place = (arr) => { const tH = arr.reduce((a2, it) => a2 + it[1] * k, 0) + gap * (arr.length - 1); let y = fy0 + (fh - tH) / 2; return arr.map(it => { const o = { it, y, h: Math.max(1.5, it[1] * k) }; y += it[1] * k + gap; return o; }); };
  const PS = place(S), PK = place(K);
  /* 帯（累積の量で左右を対応させる） */
  let cS = 0;
  const cumK = []; { let c = 0; for (const o of PK) { cumK.push(c); c += o.it[1]; } }
  const scaleS = tS > 0 ? tot / tS : 1, scaleK = tK > 0 ? tot / tK : 1;
  for (const os of PS) {
    const s0 = cS * scaleS, s1 = (cS + os.it[1]) * scaleS; cS += os.it[1];
    PK.forEach((ok, j) => {
      const k0 = cumK[j] * scaleK, k1 = (cumK[j] + ok.it[1]) * scaleK, o0 = Math.max(s0, k0), o1 = Math.min(s1, k1);
      if (o1 - o0 <= 1e-9) return;
      const yl0 = os.y + (o0 - s0) / scaleS * k, yl1 = os.y + (o1 - s0) / scaleS * k, yr0 = ok.y + (o0 - k0) / scaleK * k, yr1 = ok.y + (o1 - k0) / scaleK * k;
      const xa = xL + bw, xb = xR, xm = (xa + xb) / 2;
      g.beginPath(); g.moveTo(xa, yl0); g.bezierCurveTo(xm, yl0, xm, yr0, xb, yr0); g.lineTo(xb, yr1); g.bezierCurveTo(xm, yr1, xm, yl1, xa, yl1); g.closePath();
      const gr = g.createLinearGradient(xa, 0, xb, 0); gr.addColorStop(0, rgba(os.it[2], 0.5)); gr.addColorStop(1, rgba(ok.it[2], 0.55));
      g.fillStyle = gr; g.fill();
    });
  }
  /* ブロックとラベル（重ならないよう上下にずらす） */
  const labels = (arr, x, align) => {
    const lh = 14, ys = arr.map(o => o.y + o.h / 2 + 4);
    for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + lh);
    const over = ys.length ? ys[ys.length - 1] - (fy0 + fh) : 0; if (over > 0) for (let i = ys.length - 1; i >= 0; i--) { ys[i] -= over; if (i && ys[i] - ys[i - 1] >= lh) break; }
    for (let i = ys.length - 2; i >= 0; i--) ys[i] = Math.min(ys[i], ys[i + 1] - lh);
    arr.forEach((o, i) => {
      const nm = o.it[0], val = `${fmtFix(o.it[1], o.it[1] < 0.1 ? 3 : 2)} W`;
      const txt = narrow ? nm.replace(/（.*?）/, '') : nm;
      g.save(); g.font = `700 11px ${FONT}`; const vw = g.measureText(val).width; g.restore();
      if (align === 'left') { D.text(g, val, x, ys[i], { size: 11, weight: 700 }); n1FitText(g, txt, x + vw + 5, ys[i], R.x + R.w - x - vw - 7, { size: 11, color: C('ink-2') }); }
      else { D.text(g, val, x, ys[i], { size: 11, weight: 700, align: 'right' }); D.text(g, txt, x - vw - 5, ys[i], { size: 11, color: C('ink-2'), align: 'right' }); }
    });
  };
  for (const o of PS) { D.rect(g, xL, o.y, bw, o.h, o.it[2]); }
  for (const o of PK) { D.rect(g, xR, o.y, bw, o.h, o.it[2]); }
  /* 左のラベルは幅が狭いので 2 行に分けて値だけ。名前はブロックの上に */
  const lab2 = PS.map(o => o);
  const lys = lab2.map(o => o.y + o.h / 2);
  for (let i = 1; i < lys.length; i++) lys[i] = Math.max(lys[i], lys[i - 1] + 30);
  lab2.forEach((o, i) => {
    const nm = narrow ? o.it[0].replace(/（.*?）/, '') : o.it[0];
    D.text(g, `${fmtFix(o.it[1], o.it[1] < 0.1 ? 3 : 2)} W`, xL - 6, lys[i] + 12, { size: 11, weight: 700, align: 'right' });
    n1FitText(g, nm, xL - 6, lys[i] - 1, Lw - 8, { size: 11, color: C('ink-2'), align: 'right' });
  });
  labels(PK, xR + bw + 6, 'left');
}
/* 幅に収まるよう文字を小さくして書く */
/* 幅 maxW に収まるように文字を書く。
   長いときは（ ）の中を省き、少し小さくし、それでも入らず lines: 2 なら 2 行に分ける（下の行が y、上の行はその上）。
   使った行数を返す（上に別の文字を書くときに、その分だけ上へずらせるように） */
function n1FitText(g, txt, x, y, maxW, o) {
  const minS = o.minSize || 9, base = o.size || 11, lines = o.lines ?? 1;
  g.save();
  const width = (t, sz) => { g.font = `${o.weight || 400} ${sz}px ${FONT}`; return g.measureText(t).width; };
  let size = base;
  if (width(txt, size) > maxW && /（.*?）/.test(txt)) txt = txt.replace(/（.*?）/g, '');
  let w = width(txt, size);
  if (w > maxW) size = Math.max(minS, size * maxW / w);
  w = width(txt, size);
  if (w <= maxW + 0.5 || lines < 2) {
    if (w > maxW) size = Math.max(6, size * maxW / w);
    g.restore(); D.text(g, txt, x, y, Object.assign({}, o, { size })); return 1;
  }
  /* 2 行に分ける：真ん中に近い区切り（読点・矢印・空白）で分け、なければ文字数の真ん中で分ける */
  const chars = [...txt], mid = chars.length / 2; let cut = -1, best = 1e9;
  /* 区切りやすさ：読点・矢印・空白がいちばん、次に助詞（が・を・に・で・は・の・と）のあと */
  chars.forEach((ch, i) => {
    if (i <= 2 || i >= chars.length - 2) return;
    const pen = '、。，→・ '.includes(ch) ? 0 : 'がをにではのと'.includes(ch) && !'がをにではのと'.includes(chars[i + 1]) ? 2.5 : -1;
    if (pen < 0) return;
    const d = Math.abs(i + 1 - mid) + pen; if (d < best) { best = d; cut = i + 1; }
  });
  if (cut < 0) cut = Math.round(mid);
  const l1 = chars.slice(0, cut).join('').trim(), l2 = chars.slice(cut).join('').trim();
  size = base; const wm = Math.max(width(l1, size), width(l2, size));
  if (wm > maxW) size = Math.max(6, size * maxW / wm);
  g.restore();
  const lh = size * 1.3, oo = Object.assign({}, o, { size });
  D.text(g, l2, x, y, oo); D.text(g, l1, x, y - lh, oo);
  return 2;
}
/* これまでの合計（帯グラフ）。上の帯：手がした仕事、下の帯：行き先の合計 */
function n1DrawBudget(g, s, p, R) {
  const B = n1Budget(s, p), max = Math.max(1, s.W, B.sum) * 1.04;
  const useful = B.items[1][1] + B.items[2][1] + B.items[3][1] + B.items[4][1];
  const x = R.x, w = R.w;
  D.text(g, 'これまでの合計', x, R.y + 12, { size: 12.5, weight: 800 });
  if (s.W > 0.01) D.text(g, `役に立った割合 ${fmtFix(useful / s.W * 100, 1)} %`, x + w, R.y + 12, { size: 11.5, weight: 700, align: 'right', color: C('q-pot') });
  const bh = 14;
  let y = R.y + 32;
  D.text(g, `手がした仕事  ${fmtFix(s.W, 2)} J`, x, y, { size: 11, weight: 700 });
  g.save(); rrPath(g, x, y + 4, w, bh, 4); g.fillStyle = rgba(C('ink-3'), 0.12); g.fill(); g.restore();
  if (s.W > 0) { g.save(); rrPath(g, x, y + 4, Math.max(2, w * s.W / max), bh, 4); g.fillStyle = '#e0565b'; g.fill(); g.restore(); }
  y += bh + 22;
  D.text(g, `行き先の合計  ${fmtFix(B.sum, 2)} J`, x, y, { size: 11, weight: 700 });
  g.save(); rrPath(g, x, y + 4, w, bh, 4); g.fillStyle = rgba(C('ink-3'), 0.12); g.fill(); rrPath(g, x, y + 4, w, bh, 4); g.clip();
  let xx = x; for (const [, v2, col] of B.items) { const ww = w * Math.max(0, v2) / max; g.fillStyle = col; g.fillRect(xx, y + 4, ww, bh); xx += ww; }
  g.restore();
  y += bh + 20;
  /* 凡例：0 でないものだけ、2 列で */
  const shown = B.items.filter(it => it[1] > Math.max(0.005, B.sum * 0.001));
  const cols = 2, cw = w / cols;
  shown.forEach(([label, v2, col], i) => {
    const cx2 = x + (i % cols) * cw, cy2 = y + Math.floor(i / cols) * 16;
    if (cy2 > R.y + R.h) return;
    D.rect(g, cx2, cy2 - 9, 10, 10, col);
    const val = `${fmtFix(v2, 2)} J`;
    g.save(); g.font = `700 11px ${FONT}`; const vw = g.measureText(val).width; g.restore();
    D.text(g, val, cx2 + cw - 8, cy2, { size: 11, weight: 700, align: 'right' });
    n1FitText(g, label, cx2 + 14, cy2, cw - vw - 28, { size: 11, color: C('ink-2') });
  });
}

/* ---------- N-02 原子力発電のしくみ ---------- */
defineSim({
  id: 'N-02', title: '原子力発電のしくみ',
  lead: 'ウラン 235 の原子核は、遅い中性子を吸収すると分裂し、2〜3 個の速い中性子と熱を出します。減速材（水）で中性子を遅くし、制御棒で中性子を吸収して、分裂の連鎖が一定の割合で続くように調節します。',
  dt: 1 / 120, speeds: [0.5, 1, 2],
  params: [
    { key: 'rod', label: '制御棒を差しこむ深さ', sym: '', unit: '%', min: 0, max: 100, step: 1, value: 50 },
    { key: 'mod', label: '減速材（水）がある', type: 'check', value: true },
    { key: 'auto', label: '出力が一定になるよう自動で制御棒を動かす', type: 'check', value: false },
  ],
  actions: [{ label: '中性子を入れる', run: s => { for (let i = 0; i < 12; i++) n2Spawn(s, 50 + gaussRand() * 5, 30 + gaussRand() * 5, true); } }],
  graph: { x: 't', y: 'P' },
  init() {
    const fuel = [];
    for (let i = 0; i < 11; i++) for (let j = 0; j < 6; j++) fuel.push({ x: 8 + i * 8.4, y: 7 + j * 9.2, fl: 0 });
    const s = { fuel, ns: [], fis: [], P: 0, cap: false };
    for (let i = 0; i < 60; i++) n2Spawn(s, 20 + Math.random() * 60, 10 + Math.random() * 40, true);
    return s;
  },
  update(s, p, dt, r) {
    if (p.auto) {
      if (s.rodf === undefined) s.rodf = p.rod;
      s.rodf = clamp(s.rodf + (s.ns.length - 140) * 0.05 * dt, 0, 100);
      if (Math.round(s.rodf) !== p.rod) r.setParamValue('rod', Math.round(s.rodf));
    } else s.rodf = p.rod;
    const depth = 60 * p.rod / 100, rods = [21, 46, 71];
    const born = [];
    for (const nt of s.ns) {
      const sp = nt.fast ? 34 : 9;
      nt.x += nt.vx * sp * dt; nt.y += nt.vy * sp * dt;
      if (nt.fast && p.mod) { nt.d += sp * dt; if (nt.d > 10) { nt.fast = false; const a = Math.random() * TAU; nt.vx = Math.cos(a); nt.vy = Math.sin(a); } }
      if (nt.x < 0 || nt.x > 100 || nt.y < 0 || nt.y > 60) { if (Math.random() < 0.3) { nt.vx = nt.x < 0 || nt.x > 100 ? -nt.vx : nt.vx; nt.vy = nt.y < 0 || nt.y > 60 ? -nt.vy : nt.vy; nt.x = clamp(nt.x, 0, 100); nt.y = clamp(nt.y, 0, 60); } else nt.dead = true; }
      for (const rx of rods) if (Math.abs(nt.x - rx) < 2.0 && nt.y > 60 - depth) nt.dead = true;
      if (!nt.fast && Math.random() < 0.6 * dt) nt.dead = true;
      if (nt.dead) continue;
      for (const f of s.fuel) {
        if (Math.abs(nt.x - f.x) > 1.6 || Math.abs(nt.y - f.y) > 1.6) continue;
        const pr = nt.fast ? 0.004 : 0.08;
        if (Math.random() < pr) { nt.dead = true; f.fl = 1; s.fis.push(s.t); const k = Math.random() < 0.5 ? 2 : 3; for (let i = 0; i < k; i++) born.push([f.x, f.y]); break; }
      }
    }
    s.ns = s.ns.filter(nt => !nt.dead);
    for (const [x, y] of born) n2Spawn(s, x, y, true);
    s.cap = s.ns.length > 500; if (s.cap) s.ns.splice(0, s.ns.length - 500);
    for (const f of s.fuel) if (f.fl > 0) f.fl -= dt * 3;
    while (s.fis.length && s.fis[0] < s.t - 1) s.fis.shift();
    s.P = s.fis.length;
  },
  draw(g, s, p, st) { n2Draw(g, s, p, st); },
  readouts(s, p) {
    return [
      { label: '中性子の数', v: s.ns.length, unit: '個', digits: 0 },
      { label: '1 秒あたりの核分裂の数（出力の目安）', sym: 'P', v: s.P, unit: '回/s', digits: 0 },
      { label: '制御棒の深さ', v: p.rod, unit: '%', digits: 0 },
    ];
  },
  readNote: 'しくみを見るための簡単なモデルで、実際の原子炉の大きさや数値とは異なります。',
  series: [{ key: 'P', label: '1 秒あたりの核分裂', sym: 'P', unit: '回/s', color: 'q-heat', get: s => s.P }, { key: 'n', label: '中性子の数', sym: 'N', unit: '個', get: s => s.ns.length }],
});
function n2Spawn(s, x, y, fast) { const a = Math.random() * TAU; s.ns.push({ x, y, vx: Math.cos(a), vy: Math.sin(a), fast, d: 0 }); }

/* X線管（クーリッジ管）とスペクトル */
const A2_COL = { Cu: '#c8794a', Mo: '#9aa3ad', W: '#7f8790' };
function a2Draw(g, s, p, st) {
  st.paper({ world: false });
  const W = st.w, Hh = st.h, A = ANODES[p.an], narrow = W < 640;
  const tx = 16, ty = narrow ? 40 : Math.max(84, Hh * 0.17), tw = narrow ? W - 32 : Math.min(W * 0.42, 460), th = narrow ? Math.min(90, Hh * 0.18) : 100;
  const cyy = ty + th / 2;
  kGlass(g, tx, ty, tw, th, th / 2);
  /* 陰極：集束カップとフィラメント */
  const kx = tx + th * 0.55;
  kMetal(g, kx - 16, cyy - 18, 18, 36, '#8d969f', { r: 4 });
  g.save(); g.strokeStyle = '#ffb347'; g.lineWidth = 1.6; g.shadowColor = '#ff9a2e'; g.shadowBlur = 8; g.beginPath();
  for (let i = 0; i <= 24; i++) { const t = i / 24; g.lineTo(kx + 4 + Math.sin(t * 6 * TAU) * 3, cyy - 9 + 18 * t); } g.stroke(); g.restore();
  kGlow(g, kx + 4, cyy, 16, '#ff9a2e', 0.4 + p.I / 40);
  /* 陽極：銅の棒の先に、斜めの的 */
  const axx = tx + tw - th * 0.7, tc = A2_COL[p.an];
  kMetal(g, axx, cyy - 15, tx + tw - axx + 10, 30, '#c8794a', { r: 3, vert: false });
  g.save(); g.beginPath(); g.moveTo(axx, cyy - 15); g.lineTo(axx + 14, cyy - 15); g.lineTo(axx - 4, cyy + 15); g.lineTo(axx - 18, cyy + 15); g.closePath();
  const tg = g.createLinearGradient(axx - 18, 0, axx + 14, 0); tg.addColorStop(0, mixHex(tc, '#000000', 0.3)); tg.addColorStop(0.5, mixHex(tc, '#ffffff', 0.4)); tg.addColorStop(1, tc);
  g.fillStyle = tg; g.fill(); g.strokeStyle = mixHex(tc, '#000000', 0.5); g.lineWidth = 1; g.stroke(); g.restore();
  const hot = clamp(p.I * p.V / 600, 0, 1);
  kGlow(g, axx - 3, cyy, 14 + 10 * hot, '#ff7a2e', 0.3 + 0.6 * hot);
  /* 電子線 */
  const bx0 = kx + 8, bx1 = axx - 4, spd = Math.sqrt(p.V) * 40;
  g.save(); const eg = g.createLinearGradient(bx0, 0, bx1, 0); eg.addColorStop(0, 'rgba(80,140,255,0.15)'); eg.addColorStop(1, 'rgba(80,140,255,0.55)');
  g.strokeStyle = eg; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(bx0, cyy); g.lineTo(bx1, cyy); g.stroke(); g.restore();
  const ne = 4 + Math.round(p.I / 2);
  for (let k = 0; k < ne; k++) { const f = ((s.t * spd / (bx1 - bx0) + k / ne) % 1); kParticle(g, lerp(bx0, bx1, f), cyy + Math.sin(k * 7.3) * 2.5, 2.2, '#4f8dff', 2.4); }
  /* X線（下向きの窓から出る） */
  const xn = 3 + Math.round(p.I / 4), xy0 = cyy + 8, reach = narrow ? 34 : Hh - 46 - xy0 - 40;
  for (let k = 0; k < xn; k++) {
    const ang = Math.PI / 2 + (k - (xn - 1) / 2) * 0.16, f = ((s.t * 1.2 + k * 0.37) % 1), r0 = 10 + f * reach;
    kPhoton(g, axx - 4 + Math.cos(ang) * r0, xy0 + Math.sin(ang) * r0, axx - 4 + Math.cos(ang) * (r0 + 34), xy0 + Math.sin(ang) * (r0 + 34), '#9b5cff', { amp: 3, wl: 5, ph: s.t * 8, w: 1.5, alpha: 1 - f * 0.7 });
  }
  D.rect(g, axx - 20, ty + th - 3, 32, 4, 'rgba(155,92,255,0.5)');
  kGlassShine(g, tx, ty, tw, th, th / 2);
  n1FitText(g, '陰極（フィラメント）', tx + 8, ty - 8, tw / 2 - 16, { size: 10.5, color: C('ink-2') });
  n1FitText(g, `陽極（${A.name}）`, tx + tw - 8, ty - 8, tw / 2 - 16, { size: 10.5, align: 'right', color: C('ink-2') });
  /* 高電圧電源 */
  const py = ty - 70;
  if (!narrow) {
    kWire(g, [[kx - 7, cyy - 18], [kx - 7, py + 18], [tx + tw / 2 - 60, py + 18]], C('ink'));
    kWire(g, [[tx + tw - 4, cyy - 10], [tx + tw + 8, cyy - 10], [tx + tw + 8, py + 18], [tx + tw / 2 + 60, py + 18]], C('ink'));
    /* X線が当たるフィルム */
    const fy = Hh - 44, fw = Math.min(reach * 0.9, 2 * (axx - 4 - Math.max(160, axx - 60 - 16) - 30));
    g.save(); rrPath(g, axx - 4 - fw / 2, fy, fw, 12, 3); g.fillStyle = '#1d232a'; g.fill(); g.clip();
    kGlow(g, axx - 4, fy + 6, fw * 0.45, '#b98cff', clamp(p.I * p.V / 500, 0.15, 1)); g.restore();
    { const iwp = 16 + Math.max(160, axx - 60 - 16); D.text(g, 'X線を感じるフィルム', Math.max(axx - 4, iwp + 62), fy + 28, { size: 10.5, align: 'center', color: C('ink-2') }); }
    kBox(g, tx + tw / 2 - 60, py, 120, 36, '#e9e4d8', { r: 6 });
    D.text(g, '−', tx + tw / 2 - 52, py + 23, { size: 13, weight: 800 }); D.text(g, '＋', tx + tw / 2 + 52, py + 23, { size: 13, weight: 800, align: 'right', color: '#d63a3a' });
    D.text(g, `高電圧 ${fmt(p.V, 3)} kV`, tx + tw / 2, py + 23, { size: 12, weight: 700, align: 'center', color: '#3a342a' });
    kLabel(g, 'X線', axx + 18, cyy + reach * 0.75, { size: 13, weight: 800, color: '#7a3fe0' });
  } else kLabel(g, 'X線', axx - 34, ty + th + 22, { size: 12, weight: 800, color: '#7a3fe0', align: 'right' });
  /* 原子の中で起きること（説明の図） */
  if (!narrow) {
    const ix = 16, iw = Math.max(160, axx - 60 - ix), iy0 = ty + th + 20, ih = (Hh - 12 - iy0 - 8) / 2;
    if (ih > 80 && iw > 150) { a2Brems(g, s, ix, iy0, iw, ih); a2Kshell(g, s, p, ix, iy0 + ih + 8, iw, ih); }
  }
  /* スペクトル */
  const gx0 = narrow ? 48 : Math.max(tx + tw + 70, W * 0.5), gx1 = W - 20, gy1 = narrow ? ty + th + 84 : 40, gy0 = Hh - 40, lmax = 0.25;
  kPlot(g, gx0, gy1, gx1 - gx0, gy0 - gy1);
  const X = l => gx0 + (gx1 - gx0) * l / lmax;
  let mx = 0; for (let i = 1; i <= 500; i++) mx = Math.max(mx, a2Spec(lmax * i / 500, p));
  mx = Math.max(mx, 1e-9);
  const Y = v => gy0 - (gy0 - gy1 - 10) * Math.min(1, v / mx);
  const tk = niceTicks(0, lmax, 5);
  for (const t of tk.ticks) { D.line(g, X(t), gy0, X(t), gy1, rgba(C('ink-3'), 0.25)); D.text(g, tickLabel(t, tk.step), X(t), gy0 + 14, { size: 10.5, align: 'center', color: C('ink-2') }); }
  D.line(g, gx0, gy0, gx1, gy0, C('ink-2'), 1.2); D.line(g, gx0, gy0, gx0, gy1, C('ink-2'), 1.2);
  D.text(g, '波長〔nm〕', gx1, gy0 + 28, { size: 11, align: 'right', color: C('ink-2') });
  D.text(g, 'X線の強さ（相対値）', gx0, gy1 - 10, { size: 11, weight: 700 });
  const pts = []; for (let i = 0; i <= 700; i++) { const l = lmax * i / 700; pts.push([X(l), Y(a2Spec(l, p))]); }
  kFillUnder(g, pts, gy0, '#9b5cff', 0.45, 0.05);
  g.save(); g.strokeStyle = '#7a3fe0'; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.restore();
  const l0 = 1.2398 / p.V;
  D.arrow(g, X(l0), gy0 - 34, X(l0), gy0 - 4, C('q-force'), 1.6);
  kLabel(g, `最短波長 λ₀ ＝ ${fmt(l0, 3)} nm`, X(l0) + 6, gy0 - 36, { size: 11, color: C('q-force'), weight: 700 });
  if (p.V > A.Vk) {
    const ya = Y(a2Spec(A.ka, p)), yb = Y(a2Spec(A.kb, p));
    kLabel(g, 'Kα（特性 X 線）', X(A.ka) + 8, Math.max(gy1 + 12, ya + 10), { size: 11, weight: 700, color: C('ink') });
    kLabel(g, 'Kβ', X(A.kb) - 8, Math.max(gy1 + 12, yb + 10), { size: 11, weight: 700, color: C('ink'), align: 'right' });
  } else kLabel(g, `特性 X 線は ${A.Vk} kV 以上で出ます`, gx1 - 6, gy1 + 16, { size: 11, align: 'right' });
}

/* 説明の図の枠（暗い背景） */
function aInset(g, x, y, w, h, title) {
  g.save(); rrPath(g, x, y, w, h, 10); const bg = g.createLinearGradient(0, y, 0, y + h); bg.addColorStop(0, '#16202e'); bg.addColorStop(1, '#0b111a'); g.fillStyle = bg; g.fill(); g.strokeStyle = 'rgba(120,150,190,0.5)'; g.lineWidth = 1; g.stroke(); g.restore();
  D.text(g, title, x + 10, y + 17, { size: 11.5, weight: 800, color: '#e8eef6' });
}
/* 連続 X 線：電子が原子核のそばを通って曲げられ、X 線を出して遅くなる */
function a2Brems(g, s, x, y, w, h) {
  aInset(g, x, y, w, h, '連続 X 線（制動 X 線）');
  g.save(); rrPath(g, x, y, w, h, 10); g.clip();
  const nx = x + w * 0.55, ny = y + 22 + (h - 46) * 0.62, ph = (s.t * 0.45) % 1;
  kGlow(g, nx, ny, 22, '#ff6b6b', 0.35); kNucleus(g, nx, ny, 6, 6, 10);
  D.text(g, '原子核', nx + 16, ny + 4, { size: 9.5, color: '#c9d4e0' });
  /* 電子の道すじ：左から来て、核のそばで曲がる */
  const path = []; for (let i = 0; i <= 60; i++) { const u = i / 60, xx = x + 14 + (w * 0.8) * u, bend = Math.exp(-sq((u - 0.55) / 0.12)); path.push([xx, ny - 22 + 14 * Math.max(0, u - 0.5) * 2 - 6 * bend]); }
  g.save(); g.setLineDash([3, 4]); g.strokeStyle = 'rgba(110,160,255,0.55)'; g.lineWidth = 1.4; g.beginPath(); path.forEach(([a, b2], i) => (i ? g.lineTo(a, b2) : g.moveTo(a, b2))); g.stroke(); g.restore();
  const k = Math.min(60, Math.floor(ph * 60 * 1.15)), pt = path[Math.min(60, k)];
  if (ph < 0.87) kParticle(g, pt[0], pt[1], 3.4, '#4f8dff', 2.6);
  /* 曲がったところから X 線 */
  if (ph > 0.5) { const f = (ph - 0.5) / 0.5, x0 = nx - 4, y0 = ny - 30; kPhoton(g, x0 + f * 30, y0 - f * 4, x0 + f * 30 + 44, y0 - f * 4 - 14, '#c39bff', { amp: 3.5, wl: 6, ph: s.t * 8, w: 1.6 }); }
  g.restore();
  n1FitText(g, '核のそばで曲げられ遅くなった電子が出す（波長はいろいろ）', x + 10, y + h - 9, w - 20, { size: 10, lines: 2, color: '#c9d4e0' });
}
/* 特性 X 線：K 殻の電子がはじき出され、L 殻の電子が落ちこむ */
function a2Kshell(g, s, p, x, y, w, h) {
  const A = ANODES[p.an], ok = p.V > A.Vk;
  aInset(g, x, y, w, h, `特性 X 線（${A.name}）`);
  g.save(); rrPath(g, x, y, w, h, 10); g.clip();
  const rL = Math.min(34, (h - 50) * 0.46), rK = rL * 0.5, cx = x + w * 0.5, cy = y + 24 + (h - 50) / 2 + 2, ph = (s.t * 0.35) % 1;
  for (const [r, lab] of [[rK, 'K'], [rL, 'L']]) { D.circle(g, cx, cy, r, null, 'rgba(160,190,230,0.45)', 1); D.text(g, lab, cx + r * 0.72 + 3, cy - r * 0.72, { size: 9.5, color: '#9fb4cc', weight: 700 }); }
  kNucleus(g, cx, cy, 5, 5, 7);
  /* 外の殻（L）の電子 8 個 */
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8 + s.t * 0.3;
    let ex = cx + Math.cos(a) * rL, ey = cy + Math.sin(a) * rL;
    if (ok && i === 0 && ph > 0.45) { const f = clamp((ph - 0.45) / 0.15, 0, 1), aK = Math.PI * 1.25; ex = lerp(ex, cx + Math.cos(aK) * rK, f); ey = lerp(ey, cy + Math.sin(aK) * rK, f); }
    kParticle(g, ex, ey, 2.6, '#4f8dff', 2.2);
  }
  /* K 殻の電子 2 個（1 個がはじき出される） */
  const aK = Math.PI * 1.25;
  kParticle(g, cx + Math.cos(aK + Math.PI) * rK, cy + Math.sin(aK + Math.PI) * rK, 2.6, '#4f8dff', 2.2);
  if (!ok || ph < 0.25) { kParticle(g, cx + Math.cos(aK) * rK, cy + Math.sin(aK) * rK, 2.6, '#4f8dff', 2.2); }
  else if (ph < 0.6) { const f = (ph - 0.25) / 0.35; kParticle(g, cx + Math.cos(aK) * rK - f * 70, cy + Math.sin(aK) * rK - f * 30, 2.6, '#4f8dff', 2.2); }
  if (ok && ph > 0.25 && ph < 0.47) D.circle(g, cx + Math.cos(aK) * rK, cy + Math.sin(aK) * rK, 4, null, '#ffd27a', 1.2);
  /* 飛びこんでくる電子 */
  if (ph < 0.3) { const f = ph / 0.3; kParticle(g, lerp(x + 10, cx + Math.cos(aK) * rK - 4, f), lerp(cy - h * 0.32, cy + Math.sin(aK) * rK - 2, f), 3, '#7fb0ff', 2.6); }
  /* 落ちこむときに X 線 */
  if (ok && ph > 0.6) { const f = (ph - 0.6) / 0.4; kPhoton(g, cx + 6 + f * w * 0.3, cy - 4 + f * 8, cx + 6 + f * w * 0.3 + 46, cy + 10 + f * 8, '#c39bff', { amp: 3.5, wl: 5, ph: s.t * 8, w: 1.6 }); if (f < 0.7) kLabel(g, 'Kα', cx + 30 + f * w * 0.3, cy + 30, { size: 10.5, weight: 800, color: '#7a3fe0' }); }
  g.restore();
  if (ok) {
    n1FitText(g, 'K 殻の空きに L 殻の電子が落ちるときに出る（波長は金属で決まる）', x + 10, y + h - 9, w - 20, { size: 10, lines: 2, color: '#c9d4e0' });
  } else {
    n1FitText(g, `${A.Vk} kV より低いと K 殻の電子をはじき出せず、出ない`, x + 10, y + h - 9, w - 20, { size: 10, lines: 2, color: '#ffcf8a' });
  }
}

/* 電子線回折管：横から見た管（電子銃→グラファイト膜→蛍光面）と、正面から見た蛍光面 */
function a3Draw(g, s, p, st) {
  st.paper({ world: false });
  const W = st.w, Hh = st.h, rings = a3Rings(p), narrow = W < 640;
  /* 正面から見た蛍光面 */
  const sR = narrow ? Math.min(W * 0.36, Hh * 0.26) : Math.min(W * 0.2, Hh * 0.4);
  const sx = narrow ? W / 2 : W * 0.79, scy = narrow ? Hh - sR - 34 : Hh / 2;
  const scale = sR / 0.06;
  /* 横から見た管 */
  const cy = narrow ? 20 + Math.min(Hh * 0.22, 110) : Hh / 2, x0 = 18, xn = narrow ? W * 0.42 : W * 0.26, xs = narrow ? W - 30 : W * 0.56;
  const bh = narrow ? Math.min(Hh * 0.2, 96) : Math.min(Hh * 0.36, 170), nh = 16;
  g.save(); g.beginPath();
  g.moveTo(x0 + nh, cy - nh); g.lineTo(xn, cy - nh); g.bezierCurveTo(xn + (xs - xn) * 0.35, cy - nh, xs - (xs - xn) * 0.4, cy - bh, xs - 10, cy - bh);
  g.quadraticCurveTo(xs + 12, cy, xs - 10, cy + bh); g.bezierCurveTo(xs - (xs - xn) * 0.4, cy + bh, xn + (xs - xn) * 0.35, cy + nh, xn, cy + nh); g.lineTo(x0 + nh, cy + nh); g.arc(x0 + nh, cy, nh, Math.PI / 2, Math.PI * 1.5); g.closePath();
  const gg = g.createLinearGradient(0, cy - bh, 0, cy + bh);
  if (Theme.dark) { gg.addColorStop(0, 'rgba(160,200,230,0.16)'); gg.addColorStop(1, 'rgba(160,200,230,0.1)'); } else { gg.addColorStop(0, 'rgba(220,238,250,0.9)'); gg.addColorStop(0.5, 'rgba(240,248,253,0.6)'); gg.addColorStop(1, 'rgba(205,228,244,0.9)'); }
  g.fillStyle = gg; g.fill(); g.strokeStyle = Theme.dark ? 'rgba(190,220,240,0.6)' : 'rgba(90,130,160,0.75)'; g.lineWidth = 1.6; g.stroke();
  g.restore();
  /* 蛍光面（横から見ると弧） */
  g.save(); g.beginPath(); g.moveTo(xs - 12, cy - bh + 4); g.quadraticCurveTo(xs + 8, cy, xs - 12, cy + bh - 4); g.strokeStyle = 'rgba(120,230,150,0.75)'; g.lineWidth = 4; g.shadowColor = '#7dff9a'; g.shadowBlur = 8; g.stroke(); g.restore();
  /* 電子銃 */
  const gx = x0 + 12;
  g.save(); g.strokeStyle = '#ffb347'; g.lineWidth = 1.4; g.shadowColor = '#ff9a2e'; g.shadowBlur = 6; g.beginPath(); for (let i = 0; i <= 16; i++) { const t = i / 16; g.lineTo(gx + Math.sin(t * 4 * TAU) * 2.5, cy - 6 + 12 * t); } g.stroke(); g.restore();
  kMetal(g, gx + 10, cy - 9, 26, 18, '#9aa5ae', { r: 3, vert: false });
  D.circle(g, gx + 36, cy, 2.5, '#2a2f35');
  /* グラファイト膜 */
  const fx = xn - 6;
  kMetal(g, fx - 3, cy - nh + 2, 6, 2 * nh - 4, '#5d646b', { r: 2 });
  /* 電子線と回折した電子 */
  g.save(); const eg = g.createLinearGradient(gx + 36, 0, fx, 0); eg.addColorStop(0, 'rgba(80,140,255,0.2)'); eg.addColorStop(1, 'rgba(80,140,255,0.7)');
  g.strokeStyle = eg; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(gx + 36, cy); g.lineTo(fx, cy); g.stroke(); g.restore();
  for (let k = 0; k < 5; k++) { const f = (s.t * 1.6 + k / 5) % 1; kParticle(g, lerp(gx + 36, fx, f), cy, 2, '#4f8dff', 2.2); }
  const reach = xs - 8 - fx, yScale = (bh - 8) / (sR);
  g.save(); g.globalCompositeOperation = Theme.dark ? 'lighter' : 'source-over';
  D.line(g, fx, cy, xs - 4, cy, 'rgba(120,230,150,0.55)', 2.5);
  rings.forEach((R, i) => {
    const yy = Math.min(bh - 6, R * scale * yScale);
    for (const sg of [1, -1]) {
      g.beginPath(); g.moveTo(fx, cy); g.lineTo(fx + reach, cy - sg * (yy - 3)); g.lineTo(fx + reach, cy - sg * (yy + 3)); g.closePath();
      g.fillStyle = `rgba(110,220,150,${i ? 0.16 : 0.24})`; g.fill();
      D.circle(g, fx + reach - 2, cy - sg * yy, 3, `rgba(140,255,170,${i ? 0.6 : 0.85})`);
    }
  });
  g.restore();
  kGlassShine(g, x0, cy - nh, xn - x0, 2 * nh, nh);
  const ly = cy + bh + 18;
  D.text(g, '電子銃', gx + 18, cy + nh + 16, { size: 10.5, align: 'center', color: C('ink-2') });
  D.text(g, 'グラファイト膜', fx, cy - nh - 8, { size: 10.5, align: 'center', color: C('ink-2') });
  if (!narrow) D.text(g, `加速電圧 ${fmt(p.V, 3)} kV`, (fx + xs) / 2, ly, { size: 11.5, weight: 700, align: 'center' });
  if (narrow) D.line(g, xs, cy + bh * 0.4, sx, scy - sR - 14, rgba(C('ink-3'), 0.5), 1, [3, 3]);
  if (!narrow) {
    const ix = 16, iw = Math.max(170, xn - 30);
    const top0 = 44, topH = cy - nh - 22 - top0, bot0 = cy + nh + 30, botH = Hh - 12 - bot0;
    if (topH > 90) a3Wave(g, s, p, ix, top0, iw, topH);
    if (botH > 110) a3Lattice(g, ix, bot0, iw, botH);
  }
  /* 正面から見た蛍光面 */
  g.save(); g.shadowColor = 'rgba(0,0,0,0.3)'; g.shadowBlur = 10; D.circle(g, sx, scy, sR + 8, '#59626b'); g.restore();
  const bz = g.createLinearGradient(sx - sR, scy - sR, sx + sR, scy + sR); bz.addColorStop(0, '#c7ced4'); bz.addColorStop(0.5, '#6f7880'); bz.addColorStop(1, '#a9b2ba');
  D.circle(g, sx, scy, sR + 7, bz); D.circle(g, sx, scy, sR + 1, '#1a221d');
  g.save(); g.beginPath(); g.arc(sx, scy, sR, 0, TAU); g.clip();
  const bg = g.createRadialGradient(sx, scy, 0, sx, scy, sR); bg.addColorStop(0, '#13261a'); bg.addColorStop(1, '#070d09'); g.fillStyle = bg; g.fillRect(sx - sR, scy - sR, 2 * sR, 2 * sR);
  g.globalCompositeOperation = 'lighter';
  kGlow(g, sx, scy, 26, '#9dffb5', 0.9); kGlow(g, sx, scy, 6, '#ffffff', 0.9);
  rings.forEach((R, i) => {
    const rr = R * scale;
    for (const [w, a] of [[12, 0.12], [6, 0.25], [2.5, 0.7]]) { g.strokeStyle = `rgba(140,255,175,${a * (i ? 0.75 : 1)})`; g.lineWidth = w; g.beginPath(); g.arc(sx, scy, rr, 0, TAU); g.stroke(); }
  });
  g.globalCompositeOperation = 'source-over';
  g.strokeStyle = 'rgba(210,230,215,0.35)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(sx - sR, scy); g.lineTo(sx + sR, scy); g.stroke();
  for (let mm = -60; mm <= 60; mm += 5) { const L = mm % 10 ? 3 : 6; g.beginPath(); g.moveTo(sx + mm / 1000 * scale, scy - L); g.lineTo(sx + mm / 1000 * scale, scy + L); g.stroke(); }
  g.restore();
  D.circle(g, sx - sR * 0.45, scy - sR * 0.55, sR * 0.12, 'rgba(255,255,255,0.08)');
  D.text(g, '蛍光面を正面から見た図（目盛り 10 mm）', sx, scy + sR + 24, { size: 11, align: 'center', color: C('ink-2') });
}

/* 電子の波（ド・ブロイ波）。波長は電圧で変わる */
function a3Wave(g, s, p, x, y, w, h) {
  const lam = a3Lambda(p.V) * 1e12;
  aInset(g, x, y, w, h, '電子の波（ド・ブロイ波）');
  g.save(); rrPath(g, x, y, w, h, 10); g.clip();
  const cy = y + h * 0.55, wl = lam * 2.4, amp = Math.min(16, h * 0.16), x0 = x + 12, x1 = x + w - 12;
  g.save(); g.strokeStyle = 'rgba(110,170,255,0.25)'; g.lineWidth = 6; g.beginPath();
  for (let xx = x0; xx <= x1; xx += 1) { const yy = cy + Math.sin((xx - x0) / wl * TAU - s.t * 6) * amp; xx === x0 ? g.moveTo(xx, yy) : g.lineTo(xx, yy); } g.stroke();
  g.strokeStyle = '#7fb0ff'; g.lineWidth = 1.8; g.stroke(); g.restore();
  /* 1 波長の幅 */
  const ph0 = ((s.t * 6) / TAU) % 1, xa = x0 + (Math.ceil((x0 - x0) / wl) + ph0 + 0.25) * wl, xb = xa + wl;
  if (xb < x1) { D.line(g, xa, cy - amp - 10, xb, cy - amp - 10, '#ffd27a', 1.4); D.line(g, xa, cy - amp - 14, xa, cy - amp - 6, '#ffd27a', 1.4); D.line(g, xb, cy - amp - 14, xb, cy - amp - 6, '#ffd27a', 1.4); D.text(g, 'λ', (xa + xb) / 2, cy - amp - 14, { size: 12, weight: 800, align: 'center', color: '#ffd27a', font: FSYM }); }
  g.restore();
  const nl = n1FitText(g, '電圧を上げる → 電子が速くなる → 波長が短くなる', x + 10, y + h - 8, w - 20, { size: 10, lines: 2, color: '#c9d4e0' });
  n1FitText(g, `λ ＝ h／p ＝ ${fmt(lam, 3)} pm（${fmt(p.V, 3)} kV）`, x + 10, y + h - 8 - 13.5 * nl, w - 20, { size: 10.5, weight: 700, color: '#e8eef6', lines: 1 });
}
/* グラファイトの原子の並び（六角形の網）と、回折をおこす面の間隔 */
function a3Lattice(g, x, y, w, h) {
  aInset(g, x, y, w, h, 'グラファイトの原子の並び');
  g.save(); g.beginPath(); g.rect(x + 1, y + 24, w - 2, h - 58); g.clip();
  const a = Math.min(14, (h - 50) / 7), cx = x + w / 2, cy = y + 24 + (h - 50) / 2;
  const pts = [];
  for (let i = -8; i <= 8; i++) for (let j = -6; j <= 6; j++) {
    const bx = cx + (i + j * 0.5) * a * Math.sqrt(3), by2 = cy + j * a * 1.5;
    pts.push([bx, by2], [bx, by2 + a]);
  }
  g.strokeStyle = 'rgba(160,180,200,0.5)'; g.lineWidth = 1.2;
  for (let i = 0; i < pts.length; i++) for (let k = i + 1; k < pts.length; k++) { const d = Math.hypot(pts[i][0] - pts[k][0], pts[i][1] - pts[k][1]); if (Math.abs(d - a) < 0.5) { g.beginPath(); g.moveTo(pts[i][0], pts[i][1]); g.lineTo(pts[k][0], pts[k][1]); g.stroke(); } }
  for (const [px, py] of pts) if (px > x - 6 && px < x + w + 6 && py > y + 20 && py < y + h - 28) kBall(g, px, py, a * 0.26, '#8c96a0');
  /* 面の間隔 d₁（0.213 nm）を示す平行線 */
  g.strokeStyle = 'rgba(255,210,122,0.7)'; g.lineWidth = 1.2; g.setLineDash([5, 4]);
  const d1 = a * 1.5;
  for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(x, cy + a * 0.5 + k * d1 * 1.0); g.lineTo(x + w, cy + a * 0.5 + k * d1 * 1.0); g.stroke(); }
  g.setLineDash([]); g.restore();
  /* 説明の文字の下は、原子の絵が透けないように暗くする */
  { const gb = g.createLinearGradient(0, y + h - 66, 0, y + h - 46); gb.addColorStop(0, 'rgba(14,20,28,0)'); gb.addColorStop(1, 'rgba(14,20,28,0.9)'); g.save(); rrPath(g, x, y, w, h, 8); g.clip(); g.fillStyle = gb; g.fillRect(x, y + h - 66, w, 66); g.restore(); }
  const nl = n1FitText(g, 'd ＝ 0.213 nm と 0.123 nm → 2 つの輪', x + 10, y + h - 8, w - 20, { size: 10, color: '#ffd27a', weight: 700 });
  n1FitText(g, '原子の面の間隔 d が、回折格子のすき間のはたらきをする', x + 10, y + h - 8 - 13.5 * nl, w - 20, { size: 10, lines: 2, color: '#c9d4e0' });
}

/* 核反応：陽子・中性子でできた原子核がぶつかって、別の核に変わる様子。質量の比較と結合エネルギーの曲線 */
function a6R(k) { return 12 + Math.cbrt(NUC[k].A) * 8; }
function a6Draw(g, s, p, st) {
  st.paper({ world: false });
  const W = st.w, Hh = st.h, rx = REACTIONS[p.rx], e = a6Energy(p.rx), narrow = W < 640;
  const S = narrow ? { x: 12, y: 40, w: W - 24, h: Hh * 0.27 } : { x: 16, y: 44, w: W * 0.5 - 24, h: Hh * 0.42 };
  D.text(g, `${rx.name.replace(/^\S+ /, '')}  ＋ ${fmt(e.MeV, 3)} MeV`, S.x, 26, { size: narrow ? 13 : 15, weight: 800 });
  /* 舞台 */
  g.save(); rrPath(g, S.x, S.y, S.w, S.h, 12); const bgc = g.createRadialGradient(S.x + S.w / 2, S.y + S.h / 2, 10, S.x + S.w / 2, S.y + S.h / 2, S.w * 0.6);
  bgc.addColorStop(0, '#1b2433'); bgc.addColorStop(1, '#0a0f17'); g.fillStyle = bgc; g.fill(); g.clip();
  const cx = S.x + S.w / 2, cy = S.y + S.h / 2, a = s.anim;
  const idle = a < 0, after = a >= 1;
  const list = after ? rx.R : rx.L, n = list.length;
  const t = idle ? 0 : Math.min(1, a), ease = t * t * (3 - 2 * t);
  /* 閃光 */
  if (a > 0.85 && a < 2) {
    const k = clamp((a - 0.85) / 1.15, 0, 1), I = Math.max(0, 1 - k) ;
    g.save(); g.globalCompositeOperation = 'lighter';
    kGlow(g, cx, cy, 30 + k * S.w * 0.5, '#ffd27a', I * 0.9);
    D.circle(g, cx, cy, 10 + k * S.w * 0.55, null, `rgba(255,220,140,${I * 0.8})`, 3);
    g.strokeStyle = `rgba(255,240,200,${I * 0.7})`; g.lineWidth = 1.5;
    for (let i = 0; i < 16; i++) { const an = i * TAU / 16 + 0.2, r0 = 14 + k * 40, r1 = r0 + 20 + k * 60; g.beginPath(); g.moveTo(cx + Math.cos(an) * r0, cy + Math.sin(an) * r0); g.lineTo(cx + Math.cos(an) * r1, cy + Math.sin(an) * r1); g.stroke(); }
    g.restore();
  }
  const sc = Math.min(1, S.h / 250);
  list.forEach((k, i) => {
    const nu = NUC[k], r = a6R(k) * sc;
    let x, y;
    if (!after) {
      const x0 = n === 1 ? cx : S.x + S.w * (i === 0 ? 0.14 : 0.86), tgt = n === 1 ? cx : cx + (i === 0 ? -r * 0.55 : r * 0.55);
      x = lerp(x0, tgt, ease); y = cy;
      if (!idle && t < 1 && n > 1) { g.save(); g.globalAlpha = 0.35; for (let j = 1; j <= 4; j++) kNucleus(g, lerp(x0, tgt, Math.max(0, ease - j * 0.04)), y, nu.Z, nu.A - nu.Z, r); g.restore(); }
    } else {
      const ang = n === 2 ? (i ? 0 : Math.PI) + 0.25 : TAU * i / n + 0.4, d = Math.min(1, a - 1) * Math.min(S.w, S.h * 1.6) * 0.42;
      x = cx + Math.cos(ang) * d; y = cy + Math.sin(ang) * d * 0.6;
      /* 飛び去る勢い（運動エネルギー）を尾で示す */
      const col = k === 'n' ? '#9fb3c8' : '#ffb35c', tl = Math.min(d, 26 + 40 / Math.sqrt(nu.A));
      const tx0 = x - Math.cos(ang) * tl * 2.2, ty0 = y - Math.sin(ang) * tl * 1.3;
      g.save(); const gr = g.createLinearGradient(tx0, ty0, x, y); gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(1, rgba(col, 0.45)); g.strokeStyle = gr; g.lineCap = 'round'; g.lineWidth = Math.max(3, r * 0.6); g.beginPath(); g.moveTo(tx0, ty0); g.lineTo(x, y); g.stroke(); g.restore();
    }
    if (k === 'n') kParticle(g, x, y, 8 * sc + 1, K_NEUTRON, 1.8);
    else kNucleus(g, x, y, nu.Z, nu.A - nu.Z, r);
    D.text(g, nu.s, x, y + r + 14, { size: 12, weight: 700, align: 'center', color: '#e8eef6' });
  });
  D.text(g, after ? '反応後' : '反応前', S.x + 12, S.y + 20, { size: 11.5, weight: 800, color: after ? '#ffd27a' : '#9fb4cc' });
  if (after && a < 2) { const k = a - 1; D.text(g, `＋ ${fmt(e.MeV, 3)} MeV`, cx, cy - 20 - k * 40, { size: 15, weight: 800, align: 'center', color: `rgba(255,214,110,${1 - k * 0.6})` }); }
  g.restore();
  if (idle) kLabel(g, '「反応させる」を押してください', cx, S.y + S.h - 12, { align: 'center', size: 11.5, weight: 700, color: C('ink') });
  /* 凡例 */
  const lgy = S.y + S.h + 16;
  kBall(g, S.x + 7, lgy - 4, 5, K_PROTON); D.text(g, '陽子', S.x + 16, lgy, { size: 11, color: C('ink-2') });
  kBall(g, S.x + 57, lgy - 4, 5, K_NEUTRON); D.text(g, '中性子', S.x + 66, lgy, { size: 11, color: C('ink-2') });
  /* 質量の和 */
  const bx = S.x, by = lgy + 30, bw = S.w;
  D.text(g, '質量の和（原子質量単位 u）', bx, by - 8, { size: 11.5, weight: 700 });
  const mL = e.mL, mR = e.mR, base = Math.min(mL, mR) - e.dm * 3, k2 = bw / (mL - base), bh = 20;
  const bar = (y, w, c1, c2, txt) => { g.save(); rrPath(g, bx, y, w, bh, 5); const gr = g.createLinearGradient(0, y, 0, y + bh); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fill(); g.restore(); D.text(g, txt, bx + 8, y + 14.5, { size: 11.5, weight: 700, color: '#fff' }); };
  bar(by, (mL - base) * k2, '#5b8def', '#2f62c9', `反応前 ${mL.toFixed(6)} u`);
  bar(by + bh + 8, (mR - base) * k2, '#4cb873', '#2e8b52', `反応後 ${mR.toFixed(6)} u`);
  const dx = bx + (mR - base) * k2, dw = (mL - mR) * k2, dy = by + bh + 8;
  g.save(); rrPath(g, dx, dy, dw, bh, 4); g.strokeStyle = '#e8590c'; g.lineWidth = 1.6; g.setLineDash([4, 3]); g.stroke(); g.clip();
  g.strokeStyle = 'rgba(232,89,12,0.45)'; g.lineWidth = 2; g.setLineDash([]); for (let x = dx - bh; x < dx + dw; x += 6) { g.beginPath(); g.moveTo(x, dy + bh); g.lineTo(x + bh, dy); g.stroke(); } g.restore();
  D.text(g, `Δm ＝ ${e.dm.toFixed(6)} u  →  E ＝ Δmc² ＝ ${fmt(e.MeV, 3)} MeV`, Math.min(dx + dw, bx + bw) - 2, dy + bh + 16, { size: 11.5, weight: 700, align: 'right', color: '#e8590c' });
  if (!narrow) D.text(g, '（棒の左端は 0 ではありません。違いを拡大しています）', bx, dy + bh + 32, { size: 10, color: C('ink-2') });
  /* 結合エネルギーの曲線 */
  const gx0 = narrow ? 46 : W * 0.56, gx1 = W - 22, gy1 = narrow ? dy + bh + 50 : 44, gy0 = Hh - 40;
  if (gy0 - gy1 < 60) return;
  kPlot(g, gx0, gy1, gx1 - gx0, gy0 - gy1);
  const AX = A => gx0 + (gx1 - gx0) * A / 250, BY = b => gy0 - (gy0 - gy1) * b / 9.5;
  for (const A of [0, 50, 100, 150, 200, 250]) { D.line(g, AX(A), gy0, AX(A), gy1, rgba(C('ink-3'), 0.22)); D.text(g, `${A}`, AX(A), gy0 + 14, { size: 10.5, align: 'center', color: C('ink-2') }); }
  for (const b of [0, 2, 4, 6, 8]) { D.line(g, gx0, BY(b), gx1, BY(b), rgba(C('ink-3'), 0.22)); D.text(g, `${b}`, gx0 - 6, BY(b) + 4, { size: 10.5, align: 'right', color: C('ink-2') }); }
  D.line(g, gx0, gy0, gx1, gy0, C('ink-2'), 1.2); D.line(g, gx0, gy0, gx0, gy1, C('ink-2'), 1.2);
  D.text(g, '質量数 A', gx1, gy0 + 28, { size: 11, align: 'right', color: C('ink-2') });
  D.text(g, '核子 1 個あたりの結合エネルギー〔MeV〕', gx0, gy1 - 10, { size: 11, weight: 700 });
  const cpts = [[2, 1.11], [3, 2.6], [4, 7.07], [6, 5.33], [7, 5.61], [9, 6.46], [12, 7.68], [16, 7.98], [20, 8.03]].map(([A, b]) => [AX(A), BY(b)]);
  for (let A = 24; A <= 250; A += 2) cpts.push([AX(A), BY(semfBA(A))]);
  kFillUnder(g, cpts, gy0, '#2f6fd8', 0.3, 0.03);
  g.save(); g.strokeStyle = '#2f5fb8'; g.lineWidth = 2.2; g.lineJoin = 'round'; g.beginPath(); cpts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.restore();
  /* 鉄の山と矢印 */
  D.circle(g, AX(56), BY(8.79), 4, '#5b6670');
  kLabel(g, '鉄 ⁵⁶Fe：もっとも安定', AX(56) + 4, BY(8.79) + 20, { size: 10.5, color: C('ink'), weight: 700 });
  const ay = BY(5.2);
  D.arrow(g, AX(8), BY(3.2), AX(40), BY(6.6), '#e8590c', 2.2); D.text(g, '核融合', AX(14), BY(5.6), { size: 11, weight: 800, color: '#e8590c' });
  D.arrow(g, AX(240), ay, AX(150), ay, '#7a3fe0', 2.2); D.text(g, '核分裂', AX(195), ay - 6, { size: 11, weight: 800, color: '#7a3fe0', align: 'center' });
  const ptsE = { H2: 1.112, H3: 2.827, He3: 2.573, He4: 7.074, Ba141: 8.326, Kr92: 8.513, U235: 7.591, Ra226: 7.662, Rn222: 7.695 };
  for (const [k, b] of Object.entries(ptsE)) {
    const on = rx.L.includes(k) || rx.R.includes(k);
    if (on) { kGlow(g, AX(NUC[k].A), BY(b), 12, '#ff9a2e', 0.7); D.circle(g, AX(NUC[k].A), BY(b), 5, '#e8590c', '#fff', 1.5); kLabel(g, NUC[k].s, AX(NUC[k].A) + 8, BY(b) + (k === 'He3' ? 14 : -7), { size: 11, weight: 800, color: C('ink') }); }
    else D.circle(g, AX(NUC[k].A), BY(b), 3, rgba(C('ink-3'), 0.8));
  }
}

/* 放射線の実験台：鉛の容器に入った線源 → 遮へい板 → GM 計数管 → 計数装置。下に 1 秒ごとの数の棒グラフ */
function a7Draw(g, s, p, st) {
  st.paper({ world: false });
  const W = st.w, Hh = st.h, narrow = W < 640;
  const Hs = Math.round(Hh * (narrow ? 0.6 : 0.62));
  const by = Hs - (narrow ? 34 : 46);                 // 実験台の上面
  const cy = by - (narrow ? 56 : 96);                  // 放射線の通り道の高さ
  const gmL = narrow ? 92 : 170, gmR = narrow ? 12 : 20;
  const cw = narrow ? 128 : 200, ch = narrow ? 70 : 116;
  const cxx = W - cw - 12, cyy = narrow ? 12 : by - ch;
  const x0 = narrow ? 64 : 114;
  const xmax = narrow ? W - gmL - 20 : cxx - gmL - 40;
  const xd = x0 + (xmax - x0) * Math.min(1, p.r / 40), xs = (x0 + xd) / 2, cmPx = (xd - x0) / p.r;
  const sw = clamp(p.x * 2.5, 2, 70);
  s._shF = 0.5 - sw / 2 / Math.max(1, xd - x0); s._shB = 0.5 + sw / 2 / Math.max(1, xd - x0);
  /* 実験台 */
  g.save(); rrPath(g, 6, by, W - 12, 14, 4); const tg = g.createLinearGradient(0, by, 0, by + 14); tg.addColorStop(0, '#e2bf8e'); tg.addColorStop(0.3, '#cfa36c'); tg.addColorStop(1, '#9c703f'); g.fillStyle = tg; g.fill(); g.restore();
  D.line(g, 8, by + 1, W - 8, by + 1, 'rgba(255,255,255,0.5)', 1);
  /* 台の上のものさし（線源の出口が 0） */
  const ry = by - 9;
  g.save(); rrPath(g, x0 - 8, ry, xd - x0 + 16, 9, 2); g.fillStyle = '#f6efd8'; g.fill(); g.strokeStyle = '#bfae80'; g.lineWidth = 1; g.stroke(); g.restore();
  const step = cmPx > 22 ? 1 : cmPx > 9 ? 2 : 5;
  for (let c = 0; c <= p.r + 1e-9; c += step) {
    const x = x0 + c * cmPx; D.line(g, x, ry, x, ry + 5, '#6b5d3a', 1);
    if ((cmPx * step > 16 || c === 0) && xd - x > 30) D.text(g, `${c}`, x, ry - 2, { size: 9, align: 'center', color: '#6b5d3a' });
  }
  D.line(g, xd, ry, xd, ry + 7, '#c0392b', 1.5);
  kLabel(g, `${fmt(p.r, 3)} cm`, xd, ry - 2, { size: 10, align: 'center', color: '#c0392b', weight: 700 });
  /* α 線が空気中で届くところ（約 4.5 cm） */
  if (p.src === 'alpha' && 4.5 * cmPx + x0 < xd - 4) {
    const xa = x0 + 4.5 * cmPx; D.line(g, xa, cy - 40, xa, by + 18, 'rgba(229,72,77,0.7)', 1.2, [4, 3]);
    kLabel(g, '空気中の α 線はここまで（約 4.5 cm）', clamp(xa, 120, W - 120), by + 31, { align: 'center', size: 10.5, color: '#c0392b', weight: 700 });
  }
  /* 線源：鉛の容器（コリメーターの穴が右向き） */
  const pw = narrow ? 44 : 72, ph = narrow ? 64 : 110, px = x0 - pw - 2, py = cy - ph * 0.42;
  D.rect(g, px + pw * 0.2, py + ph, pw * 0.6, by - py - ph, '#5a6168');
  g.save(); rrPath(g, px, py, pw, ph, 8);
  const lg = g.createLinearGradient(px, 0, px + pw, 0); lg.addColorStop(0, '#3f464d'); lg.addColorStop(0.35, '#9aa3ab'); lg.addColorStop(0.6, '#6c747c'); lg.addColorStop(1, '#353b41');
  g.fillStyle = lg; g.fill(); g.strokeStyle = '#23282d'; g.lineWidth = 1.2; g.stroke(); g.restore();
  kMetal(g, px + pw * 0.3, py - 9, pw * 0.4, 10, '#7f878f', { r: 4, vert: false });
  D.rect(g, x0 - 6, cy - 5, 8, 10, '#1b1f23');
  { const cxs = px + pw / 2, cys = py + ph * 0.36, rr = narrow ? 8 : 11;
    D.circle(g, cxs, cys, rr, '#f7d23a', '#5b4a00', 1); g.save(); g.fillStyle = '#2b2b2b';
    for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * TAU / 3; g.beginPath(); g.moveTo(cxs, cys); g.arc(cxs, cys, rr * 0.88, a - 0.5, a + 0.5); g.closePath(); g.fill(); }
    g.restore(); D.circle(g, cxs, cys, rr * 0.26, '#f7d23a'); D.circle(g, cxs, cys, rr * 0.15, '#2b2b2b'); }
  D.text(g, { alpha: 'α線源', beta: 'β線源', gamma: 'γ線源' }[p.src], px + pw / 2, py + ph * 0.8, { size: narrow ? 10 : 11.5, weight: 800, align: 'center', color: '#f2f4f6' });
  /* 遮へい板（スタンドにはさんで立てる） */
  if (p.sh !== 'none') {
    const hh = narrow ? 92 : 130, top = cy - hh / 2;
    D.line(g, xs, top + hh - 4, xs, by - 6, '#7a828a', 3);
    kMetal(g, xs - 22, by - 7, 44, 7, '#8d969f', { r: 2, vert: false });
    a7Plate(g, xs - sw / 2, top, sw, hh, p.sh);
    kMetal(g, xs - Math.max(sw, 8) / 2 - 4, top + hh - 12, Math.max(sw, 8) + 8, 10, '#6b737b', { r: 2, vert: false });
    kLabel(g, `${SHIELDS.find(q => q.value === p.sh).label} ${fmt(p.x, 3)} mm`, xs, top - 8, { align: 'center', color: C('ink'), weight: 700 });
  }
  /* 放射線（尾を引いて飛ぶ） */
  const spread = narrow ? 90 : 130;
  for (const q of s.parts) {
    const X = lerp(x0, xd, q.x), dy = q.y * spread * q.x;
    if (p.src === 'gamma') { kPhoton(g, X - 20, cy + dy, X, cy + dy, '#a35cff', { amp: 3, wl: 5, ph: s.t * 10, w: 1.4 }); continue; }
    const wig = p.src === 'beta' ? Math.sin(q.x * 40 * q.wq + q.ph) * 3 * q.x : 0, Y = cy + dy + wig;
    const tl = p.src === 'alpha' ? 0.05 : 0.08, Xb = lerp(x0, xd, Math.max(0, q.x - tl)), Yb = cy + q.y * spread * Math.max(0, q.x - tl) + (p.src === 'beta' ? Math.sin(Math.max(0, q.x - tl) * 40 * q.wq + q.ph) * 3 * q.x : 0);
    const col = p.src === 'alpha' ? '#ff6a3d' : '#3b7dff';
    g.save(); const gr = g.createLinearGradient(Xb, Yb, X, Y); gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(1, rgba(col, 0.55)); g.strokeStyle = gr; g.lineWidth = p.src === 'alpha' ? 4 : 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(Xb, Yb); g.lineTo(X, Y); g.stroke(); g.restore();
    if (p.src === 'alpha') kNucleus(g, X, Y, 2, 2, narrow ? 4 : 5); else kParticle(g, X, Y, 2.3, col, 2.4);
  }
  /* GM 計数管（スタンドのクランプでおさえる） */
  const gx = xd, gy = cy;
  D.line(g, gx + gmL * 0.55, gy + gmR, gx + gmL * 0.55, by - 6, '#7a828a', 3);
  kMetal(g, gx + gmL * 0.55 - 24, by - 7, 48, 7, '#8d969f', { r: 2, vert: false });
  g.save(); rrPath(g, gx + 6, gy - gmR, gmL - 6, 2 * gmR, gmR * 0.45);
  const mg = g.createLinearGradient(0, gy - gmR, 0, gy + gmR); mg.addColorStop(0, '#7f8991'); mg.addColorStop(0.28, '#f3f6f8'); mg.addColorStop(0.62, '#b2bbc3'); mg.addColorStop(1, '#5f6870');
  g.fillStyle = mg; g.fill(); g.strokeStyle = '#4b535a'; g.lineWidth = 1; g.stroke(); g.restore();
  kMetal(g, gx + gmL * 0.5, gy - gmR - 3, 12, 2 * gmR + 6, '#3f464d', { r: 2 });
  kMetal(g, gx + gmL - 10, gy - gmR * 0.6, 14, gmR * 1.2, '#2f353b', { r: 3 });
  g.save(); g.beginPath(); g.ellipse(gx + 6, gy, 5, gmR - 1, 0, 0, TAU); const wg = g.createRadialGradient(gx + 4, gy - 3, 1, gx + 6, gy, gmR); wg.addColorStop(0, '#f2c27a'); wg.addColorStop(1, '#a8702e'); g.fillStyle = wg; g.fill(); g.strokeStyle = '#5a3a14'; g.lineWidth = 1; g.stroke(); g.restore();
  { let mA = 0; for (const b of s.blips) mA = Math.max(mA, b.a); if (mA > 0) { kGlow(g, gx + 8, gy, 22, '#ffd84a', mA * 0.9); g.save(); g.globalAlpha = mA * 0.7; D.line(g, gx + 14, gy, gx + gmL * 0.5, gy, '#fff2a0', 2); g.restore(); } }
  D.text(g, 'GM 計数管', gx + gmL * 0.3, gy - gmR - 8, { size: 11, weight: 700, align: 'center' });
  /* 計数装置とケーブル */
  const cabY = narrow ? cyy + ch + 10 : gy;
  kWire(g, narrow ? [[gx + gmL + 4, gy], [gx + gmL + 12, gy], [gx + gmL + 12, cabY], [cxx + cw / 2, cabY], [cxx + cw / 2, cyy + ch]] : [[gx + gmL + 4, gy], [cxx - 14, gy], [cxx - 14, cyy + ch * 0.62], [cxx, cyy + ch * 0.62]], '#2b3036', 3.2);
  kBox(g, cxx, cyy, cw, ch, '#d9dde1', { r: 9 });
  const dh = ch * 0.48;
  g.save(); rrPath(g, cxx + 8, cyy + 8, cw - 16, dh, 5); g.fillStyle = '#0d1612'; g.fill(); g.restore();
  g.save(); g.shadowColor = '#7dffa0'; g.shadowBlur = 8;
  D.text(g, String(s.N).padStart(6, '0'), cxx + cw / 2, cyy + 8 + dh / 2 + 1, { size: narrow ? 20 : 30, weight: 700, align: 'center', base: 'middle', color: '#7dffa0', font: '"DSEG7 Classic","Consolas","Menlo",monospace' });
  g.restore();
  const ly = cyy + 8 + dh + (narrow ? 14 : 20);
  D.text(g, 'GM 計数装置', cxx + 10, ly, { size: narrow ? 9.5 : 11, weight: 800, color: '#3a4148' });
  { let mA = 0; for (const b of s.blips) mA = Math.max(mA, b.a);
    const lx = cxx + cw - 18, lyy = ly - 4; D.circle(g, lx, lyy, 5, mA > 0 ? '#ff5a5a' : '#7a2a2a', '#3a1a1a', 1); if (mA > 0) kGlow(g, lx, lyy, 14, '#ff5a5a', mA);
    D.text(g, '計数', lx - 9, lyy + 4, { size: 9, align: 'right', color: '#5a6168' }); }
  if (!narrow) { g.save(); for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) D.circle(g, cxx + 14 + j * 7, cyy + ch - 22 + i * 5 - 4, 1.4, '#5a6168'); g.restore();
    D.text(g, p.click ? '音 ON' : '音 OFF', cxx + 70, cyy + ch - 12, { size: 9.5, color: '#5a6168' }); }
  /* 下：1 秒あたりの数と、1 秒ごとに数えた数 */
  const n = s.ct > 0.5 ? s.N / s.ct : NaN;
  const B = narrow ? { x: 12, y: Hs + 10, w: W - 24, h: Hh - Hs - 18 } : { x: 16, y: Hs + 12, w: W - 32, h: Hh - Hs - 20 };
  const nw = narrow ? 0 : 230;
  if (!narrow) {
    D.text(g, '1 秒あたりの数', B.x, B.y + 14, { size: 12, weight: 800, color: C('ink-2') });
    D.text(g, isFinite(n) ? `${fmt(n, 3)}` : '…', B.x, B.y + 56, { size: 36, weight: 800, color: C('ink') });
    if (isFinite(n)) { g.save(); g.font = `800 36px ${FONT}`; const w = g.measureText(fmt(n, 3)).width; g.restore(); D.text(g, '個/s', B.x + w + 6, B.y + 56, { size: 15, weight: 700, color: C('ink-2') }); }
    D.text(g, `${fmtFix(s.ct, 1)} 秒間に ${s.N} 個`, B.x, B.y + 80, { size: 11.5, color: C('ink-2') });
    D.text(g, '長く数えるほど、値が安定します', B.x, B.y + 98, { size: 10.5, color: C('ink-2') });
  }
  const hx = B.x + nw + (narrow ? 22 : 0), hw = B.w - nw - (narrow ? 22 : 0), hy0 = B.y + B.h - 16, hy1 = B.y + (narrow ? 36 : 24);
  D.text(g, narrow ? `1 秒ごとに数えた数（平均 ${isFinite(n) ? fmt(n, 3) : '…'} 個/s）` : '1 秒ごとに数えた数（最近 30 秒）', hx, B.y + 12, { size: 11.5, weight: 800 });
  if (hy0 - hy1 > 30) {
    kPlot(g, hx, hy1, hw, hy0 - hy1);
    const H = s.hist.slice(-30), mx = Math.max(4, ...H, isFinite(n) ? n * 1.3 : 0) * 1.1, bwid = hw / 30;
    const Yv = v => hy0 - (hy0 - hy1) * v / mx;
    const tk = niceTicks(0, mx, 4);
    for (const v of tk.ticks) { D.line(g, hx, Yv(v), hx + hw, Yv(v), rgba(C('ink-3'), 0.22)); D.text(g, tickLabel(v, tk.step), hx - 4, Yv(v) + 3.5, { size: 9.5, align: 'right', color: C('ink-2') }); }
    const col = { alpha: '#ff6a3d', beta: '#3b7dff', gamma: '#a35cff' }[p.src];
    H.forEach((v, i) => { const x = hx + (30 - H.length + i) * bwid; g.save(); rrPath(g, x + bwid * 0.15, Yv(v), bwid * 0.7, hy0 - Yv(v), 2); g.fillStyle = rgba(col, 0.75); g.fill(); g.restore(); });
    { const x = hx + 30 * bwid - bwid, f = s.binT; g.save(); rrPath(g, x + bwid * 0.15, Yv(s.cur), bwid * 0.7, hy0 - Yv(s.cur), 2); g.fillStyle = rgba(col, 0.3); g.fill(); g.restore(); void f; }
    if (isFinite(n)) { D.line(g, hx, Yv(n), hx + hw, Yv(n), C('q-force'), 1.5, [6, 4]); kLabel(g, `平均 ${fmt(n, 3)}`, hx + 4, Yv(n) - 5, { size: 10, color: C('q-force'), weight: 700 }); }
    D.line(g, hx, hy0, hx + hw, hy0, C('ink-2'), 1);
    D.text(g, '← 前', hx, hy0 + 13, { size: 9.5, color: C('ink-2') }); D.text(g, 'いま →', hx + hw, hy0 + 13, { size: 9.5, align: 'right', color: C('ink-2') });
  }
}
/* 遮へい板の材質ごとの見た目 */
function a7Plate(g, x, y, w, h, mat) {
  g.save(); rrPath(g, x, y, w, h, Math.min(2, w / 2));
  if (mat === 'paper') { g.fillStyle = '#f4ecd8'; g.fill(); g.strokeStyle = '#b9ab88'; g.lineWidth = 1; g.stroke(); }
  else {
    const tone = mat === 'al' ? '#c4ccd3' : '#5d646b', gr = g.createLinearGradient(x, 0, x + w, 0);
    gr.addColorStop(0, mixHex(tone, '#000000', 0.2)); gr.addColorStop(0.4, mixHex(tone, '#ffffff', mat === 'al' ? 0.6 : 0.25)); gr.addColorStop(1, mixHex(tone, '#000000', 0.3));
    g.fillStyle = gr; g.fill(); g.strokeStyle = mixHex(tone, '#000000', 0.5); g.lineWidth = 1; g.stroke();
    if (mat === 'al') { g.clip(); g.strokeStyle = 'rgba(255,255,255,0.35)'; for (let yy = y + 3; yy < y + h; yy += 4) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy + 1); g.stroke(); } }
  }
  g.restore();
  if (mat === 'pb' && w > 14) D.text(g, 'Pb', x + w / 2, y + h / 2 + 4, { size: 11, weight: 800, align: 'center', color: '#d9dde1' });
}

/* 原子炉の断面：圧力容器・水（減速材）・燃料棒・制御棒・中性子。出力が大きいと水が青く光る */
function n2Draw(g, s, p, st) {
  const narrow = st.w < 640;
  st.fit(-2, 102, -2, 68, { l: 10, r: narrow ? 10 : 96, t: 34, b: 10 });
  st.paper({ grid: false });
  const X = st.X.bind(st), Y = st.Y.bind(st), L = st.L.bind(st);
  /* 容器の壁 */
  const wall = 10;
  g.save(); rrPath(g, X(0) - wall, Y(60) - wall, L(100) + 2 * wall, L(60) + 2 * wall, 16);
  const wg = g.createLinearGradient(X(0) - wall, 0, X(100) + wall, 0); wg.addColorStop(0, '#6b747c'); wg.addColorStop(0.15, '#c9d0d6'); wg.addColorStop(0.5, '#9aa3ab'); wg.addColorStop(0.85, '#c9d0d6'); wg.addColorStop(1, '#5f6870');
  g.fillStyle = wg; g.fill(); g.restore();
  g.save(); rrPath(g, X(0), Y(60), L(100), L(60), 8);
  const ig = g.createLinearGradient(0, Y(60), 0, Y(0));
  if (p.mod) { ig.addColorStop(0, '#1d5f9e'); ig.addColorStop(1, '#0b2c52'); } else { ig.addColorStop(0, '#2c3238'); ig.addColorStop(1, '#171b1f'); }
  g.fillStyle = ig; g.fill(); g.clip();
  /* チェレンコフ光（出力が大きいほど青白く光る） */
  if (p.mod) { const I = clamp(s.P / 120, 0, 1); kGlow(g, X(50), Y(30), L(70), '#6fd3ff', 0.15 + 0.6 * I); }
  /* 燃料棒 */
  const cols = [...new Set(s.fuel.map(f => f.x))];
  for (const fx of cols) {
    const w = L(3.2);
    g.save(); rrPath(g, X(fx) - w / 2, Y(58), w, L(56), w / 2);
    const fg = g.createLinearGradient(X(fx) - w / 2, 0, X(fx) + w / 2, 0); fg.addColorStop(0, 'rgba(150,160,170,0.55)'); fg.addColorStop(0.45, 'rgba(235,240,245,0.75)'); fg.addColorStop(1, 'rgba(120,130,140,0.55)');
    g.fillStyle = fg; g.fill(); g.restore();
  }
  for (const f of s.fuel) {
    if (f.fl > 0) { kGlow(g, X(f.x), Y(f.y), 8 + 22 * (1 - f.fl), '#ffb04a', f.fl); D.circle(g, X(f.x), Y(f.y), 5 + 16 * (1 - f.fl), null, `rgba(255,200,120,${f.fl})`, 1.6); }
    kBall(g, X(f.x), Y(f.y), Math.max(2.5, L(1.3)), f.fl > 0 ? '#ffd27a' : '#7cc142');
  }
  /* 中性子 */
  for (const nt of s.ns) {
    const x = X(nt.x), y = Y(nt.y), sp = nt.fast ? 9 : 4;
    D.line(g, x, y, x - nt.vx * sp, y + nt.vy * sp, nt.fast ? 'rgba(255,90,90,0.45)' : 'rgba(110,190,255,0.45)', 2);
    kParticle(g, x, y, nt.fast ? 2.2 : 1.9, nt.fast ? '#ff4d4d' : '#5fb4ff', 2.2);
  }
  g.restore();
  /* 制御棒（上から差しこむ）と駆動装置 */
  const depth = 60 * p.rod / 100;
  for (const rx of [21, 46, 71]) {
    const w = L(3.6), top = Y(68), bot = Y(60 - depth);
    g.save(); rrPath(g, X(rx) - w / 2, top, w, bot - top, 2);
    const rg = g.createLinearGradient(X(rx) - w / 2, 0, X(rx) + w / 2, 0); rg.addColorStop(0, '#22272c'); rg.addColorStop(0.45, '#5a636b'); rg.addColorStop(1, '#1b1f23');
    g.fillStyle = rg; g.fill(); g.restore();
    kBox(g, X(rx) - L(3.6), Y(68) - 2, L(7.2), 12, '#7d868e', { r: 3, shadow: false });
  }
  /* 凡例 */
  const ly = 16; let lx = 12;
  const item = (draw, txt) => { draw(lx + 6, ly - 4); D.text(g, txt, lx + 15, ly, { size: 11, color: C('ink-2') }); g.save(); g.font = `11px ${FONT}`; lx += g.measureText(txt).width + 30; g.restore(); };
  item((x, y) => kBall(g, x, y, 4.5, '#7cc142'), 'ウラン 235');
  item((x, y) => kParticle(g, x, y, 2.6, '#ff4d4d', 2), '速い中性子');
  item((x, y) => kParticle(g, x, y, 2.4, '#5fb4ff', 2), '遅い中性子');
  if (!narrow) item((x, y) => D.rect(g, x - 3, y - 6, 6, 12, '#3a4148'), '制御棒');
  if (!narrow) item((x, y) => D.rect(g, x - 5, y - 5, 10, 10, p.mod ? '#1d5f9e' : '#2c3238'), p.mod ? '減速材（水）' : '減速材なし');
  /* 出力計 */
  if (!narrow) {
    const bx = X(100) + wall + 30, bw = 26, by0 = Y(0), by1 = Y(60), f = clamp(s.P / 200, 0, 1);
    D.text(g, '出力', bx + bw / 2, by1 - 30, { size: 11.5, weight: 800, align: 'center' });
    D.text(g, `${s.P} 回/s`, bx + bw / 2, by1 - 12, { size: 11, weight: 700, align: 'center', color: C('ink-2') });
    g.save(); rrPath(g, bx, by1, bw, by0 - by1, 6); g.fillStyle = rgba(C('ink-3'), 0.15); g.fill(); g.strokeStyle = rgba(C('ink-3'), 0.6); g.lineWidth = 1; g.stroke();
    if (f > 0.003) { rrPath(g, bx, by0 - (by0 - by1) * f, bw, (by0 - by1) * f, 6); const pg = g.createLinearGradient(0, by1, 0, by0); pg.addColorStop(0, '#e5484d'); pg.addColorStop(0.5, '#f5a623'); pg.addColorStop(1, '#2e9e4f'); g.fillStyle = pg; g.fill(); }
    g.restore();
  }
  if (s.cap) kLabel(g, '中性子が増え続けています（表示の上限）。制御棒を深く差しこんでください。', 12, st.h - 14, { size: 12, weight: 700, color: C('q-force') });
  else if (!s.ns.length) kLabel(g, '連鎖反応が止まりました。「中性子を入れる」で再開できます。', 12, st.h - 14, { size: 12, color: C('ink') });
}

