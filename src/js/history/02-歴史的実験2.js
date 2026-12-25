'use strict';
/* ============================================================
   歴史的実験（続き）
   ============================================================ */
const ROOM = () => (Theme.dark ? '#0b100e' : '#161b1f');   // 暗くした部屋の色
const ROOM_INK = '#c9d4d8', ROOM_INK2 = '#8d9aa0';
const BEAM = () => (Theme.dark ? '#ffd86b' : '#c98a00');   // 方眼紙の上に描く光の色

/* ---------- H-03 トリチェリの真空 ---------- */
function atmP(z) { return 101.325 * Math.pow(1 - 2.25577e-5 * z, 5.25588); }
function h3Calc(p) {
  const hg = p.liq === 'hg', Lt = hg ? 1.0 : 12, rho = hg ? 13595 : 1000;
  const h = atmP(p.alt) * 1000 / (rho * 9.80665);
  const a = p.tilt * DEG, dip = Lt * 0.05;
  const need = (h + dip) / Math.cos(a);
  const full = need >= Lt, len = Math.min(Lt, need);
  return { hg, Lt, rho, h, a, dip, len, full, top: -dip + Math.cos(a) * len };
}
const H_TORR = defineSim({
  id: 'H-torr', title: 'トリチェリの真空', speeds: [1], tools: ['ruler'],
  params: [
    { key: 'liq', label: '管に入れる液体', type: 'seg', value: 'hg', options: [{ label: '水銀 13.6 g/cm³', value: 'hg' }, { label: '水 1.00 g/cm³', value: 'w' }] },
    { key: 'alt', label: '実験する場所の標高', sym: 'z', unit: 'm', min: 0, max: 4000, step: 10, value: 0 },
    { key: 'tilt', label: '管の傾き（鉛直から）', sym: 'α', unit: '°', min: 0, max: 60, step: 1, value: 0 },
  ],
  init() { return {}; },
  update() {},
  draw(g, s, p, st) {
    const c = h3Calc(p), Lt = c.Lt;
    st.fit(-0.72 * Lt, 1.0 * Lt, -0.14 * Lt, 1.06 * Lt, { l: 14, r: 14, t: 14, b: 14 });
    st.paper(); st.cellNote();
    const liq = c.hg ? mixHex(C('ink-3'), C('ink-2'), 0.4) : C('water');
    D.rect(g, st.X(-0.3 * Lt), st.Y(0), st.L(0.6 * Lt), st.L(0.09 * Lt), rgba(liq, 0.85));
    D.poly(g, [[st.X(-0.3 * Lt), st.Y(0.04 * Lt)], [st.X(-0.3 * Lt), st.Y(-0.09 * Lt)], [st.X(0.3 * Lt), st.Y(-0.09 * Lt)], [st.X(0.3 * Lt), st.Y(0.04 * Lt)]], C('ink'), 2);
    const ux = Math.sin(c.a), uy = Math.cos(c.a), nx = uy, ny = -ux, w = Lt * 0.022, by = -c.dip;
    const P = (t, sd) => [st.X(ux * t + nx * sd), st.Y(by + uy * t + ny * sd)];
    D.poly(g, [P(0, -w), P(c.len, -w), P(c.len, w), P(0, w)], null, 1, true, rgba(liq, 0.95));
    D.poly(g, [P(0, -w), P(Lt, -w), P(Lt, w), P(0, w)], C('ink'), 1.6);
    const top = c.top, xm = -0.5 * Lt;
    D.line(g, st.X(-0.62 * Lt), st.Y(top), st.X(ux * c.len + 0.06 * Lt), st.Y(top), C('q-force'), 1.2, [5, 4]);
    D.line(g, st.X(-0.62 * Lt), st.Y(0), st.X(-0.3 * Lt), st.Y(0), C('q-force'), 1.2, [5, 4]);
    D.arrow(g, st.X(xm), st.Y(top / 2), st.X(xm), st.Y(top), C('q-force'), 1.6, 8);
    D.arrow(g, st.X(xm), st.Y(top / 2), st.X(xm), st.Y(0), C('q-force'), 1.6, 8);
    const hv = c.hg ? `${fmtFix(top * 100, 1)} cm` : `${fmtFix(top, 2)} m`;
    D.text(g, hv, st.X(xm) + 8, st.Y(top / 2), { size: 14, weight: 700, color: C('q-force'), bg: rgba(C('sheet'), 0.85) });
    D.text(g, '皿の液面からの高さ', st.X(xm) + 8, st.Y(top / 2) + 18, { size: 11, color: C('ink-2'), bg: rgba(C('sheet'), 0.85) });
    if (!c.full) {
      const m = P((c.len + Lt) / 2, w);
      D.text(g, '真空', m[0] + 8, m[1] + 4, { size: 13, weight: 700, color: C('q-vel') });
    } else D.text(g, '管を傾けたら、液体が管の先まで満ちた（真空が消えた）', 12, 24, { size: 12, color: C('q-force'), bg: rgba(C('sheet'), 0.85) });
  },
  readouts(s, p) {
    const c = h3Calc(p);
    return [
      { label: 'その場所の大気圧', sym: 'p', v: atmP(p.alt), unit: 'kPa', sig: 4 },
      { label: '液柱の高さ（皿の液面から鉛直に）', sym: 'h', v: c.top * 100, unit: 'cm', sig: 4 },
      { label: '管の中の液柱の長さ（皿の液面より上）', v: c.top / Math.cos(c.a) * 100, unit: 'cm', sig: 4 },
    ];
  },
  readNote: '大気圧は標高 0 m で 101.3 kPa とし、高い所ほど小さくなるとしています。',
  series: [],
});
defineHistory({
  id: 'H-03', sim: H_TORR,
  columns: [
    { key: 'z', label: '標高', sym: 'z', unit: 'm', get: (s, p) => p.alt, digits: 0 },
    { key: 'p', label: '大気圧', sym: 'p', unit: 'kPa', get: (s, p) => atmP(p.alt), sig: 4 },
    { key: 'h', label: '液柱の高さ', sym: 'h', unit: 'cm', get: (s, p) => h3Calc(p).top * 100, sig: 4 },
  ],
  graph: { mode: 'table', table: { x: 'p', y: 'h', fit: 'prop' } },
  steps: {
    q: '<p>井戸のポンプでは、水を約 10 m より高く吸い上げられないことが知られていました。なぜでしょうか。水を押し上げているのは何でしょうか。</p>',
    apparatus: '<p>ガリレイの弟子だったトリチェリは、一端を閉じた長さ約 1 m のガラス管に水銀を満たし、口を指でふさいで、水銀を入れた皿に逆さに立てました。</p><p>水銀は少し下がって止まり、管の上には何もない空間が残りました。</p>',
    measure: '<ol><li>皿の液面から液柱の上端までの高さを読む</li><li>管を傾けても、鉛直の高さが変わらないか確かめる</li><li>標高を変えて（山に登って）高さを記録する</li><li>液体を水にするとどうなるか確かめる</li></ol>',
    analyze: '<p>液柱の高さ h と大気圧 p のグラフが原点を通る直線になれば、液柱は大気が皿の液面を押す力で支えられていることになります（p ＝ ρgh）。</p>',
    conclude: '<p>水銀柱の高さは約 76 cm で、管を傾けても鉛直の高さは変わりませんでした。液柱を支えていたのは、皿の液面を押す大気の圧力です。トリチェリはこの実験を 1643 年ごろに考えました。</p><p>1648 年には、パスカルの義兄ペリエがピュイ・ド・ドーム山で同じ実験をして、高い所ほど水銀柱が低くなることを確かめました。水では約 10 m になり、ポンプの限界も説明できます。</p>',
  },
  result: (rows, fit) => (fit ? `<p>比例定数 <b>${fmt(fit.a, 3)}</b> cm/kPa</p><p class="note">水銀なら 1／(ρg) ＝ 0.750 cm/kPa、水なら 10.2 cm/kPa です。</p>` : ''),
});

/* ---------- H-04 マクデブルクの半球 ---------- */
const h4F = p => Math.max(0, 101.3 - p.pin) * 1000 * Math.PI * p.r * p.r;
const H_MAGDE = defineSim({
  id: 'H-magde', title: 'マクデブルクの半球', speeds: [1, 2], tools: [], dt: 1 / 60, clockDigits: 1,
  params: [
    { key: 'r', label: '半球の半径', sym: 'r', unit: 'm', min: 0.1, max: 0.35, step: 0.01, value: 0.25 },
    { key: 'pin', label: '球の中の気圧', sym: 'p′', unit: 'kPa', min: 1, max: 101.3, step: 0.1, value: 101.3 },
  ],
  actions: [
    { label: '空気を抜く', primary: true, run: (s, p, r) => { s.pump = -1; r.setPlaying(true); } },
    { label: '空気を入れる', run: (s, p, r) => { s.pump = 1; r.setPlaying(true); } },
  ],
  init() { return { pump: 0 }; },
  update(s, p, dt, r) {
    if (s.pump < 0) { const v = p.pin - (p.pin - 0.9) * 0.8 * dt; if (v <= 1.05) { s.pump = 0; r.setParamValue('pin', 1); } else r.setParamValue('pin', v); }
    if (s.pump > 0) { const v = Math.min(101.3, p.pin + 60 * dt); r.setParamValue('pin', v); if (v >= 101.3) s.pump = 0; }
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h, cx = W / 2, cy = Hh * 0.44;
    const R = Math.min(Hh * 0.26, W * 0.16) * (0.45 + 0.55 * (p.r - 0.1) / 0.25);
    const F = h4F(p), cu = Theme.dark ? '#c98a55' : '#a8683a';
    for (const sg of [-1, 1]) {
      g.save(); g.fillStyle = cu; g.strokeStyle = C('ink'); g.lineWidth = 1.5;
      g.beginPath(); g.arc(cx + sg * 3, cy, R, sg < 0 ? Math.PI / 2 : -Math.PI / 2, sg < 0 ? Math.PI * 1.5 : Math.PI / 2); g.closePath(); g.fill(); g.stroke(); g.restore();
      D.rect(g, cx + (sg < 0 ? -5 : 1), cy - R - 7, 4, 2 * R + 14, mixHex(cu, C('ink'), 0.4));
      D.line(g, cx + sg * (R + 3), cy, cx + sg * (R + 12), cy, C('ink'), 3);
      D.circle(g, cx + sg * (R + 20), cy, 8, null, C('ink'), 3);
    }
    for (let k = 0; k < 12; k++) { const a = TAU * (k + 0.5) / 12, L = 26; D.arrow(g, cx + Math.cos(a) * (R + 8 + L), cy + Math.sin(a) * (R + 8 + L), cx + Math.cos(a) * (R + 8), cy + Math.sin(a) * (R + 8), rgba(C('q-force'), 0.8), 1.6, 7); }
    const Li = 24 * p.pin / 101.3;
    if (Li > 3) for (let k = 0; k < 8; k++) { const a = TAU * (k + 0.5) / 8; D.arrow(g, cx + Math.cos(a) * (R - 8 - Li), cy + Math.sin(a) * (R - 8 - Li), cx + Math.cos(a) * (R - 8), cy + Math.sin(a) * (R - 8), C('q-vel'), 1.4, 6); }
    D.arrow(g, 12, 18, 30, 18, C('q-force'), 1.6, 7); D.text(g, '外の大気が押す力', 36, 22, { size: 11.5, color: C('ink-2') });
    D.arrow(g, 152, 18, 170, 18, C('q-vel'), 1.4, 6); D.text(g, '中の空気が押す力', 176, 22, { size: 11.5, color: C('ink-2') });
    const room = W / 2 - R - 44, Lf = room * clamp(F / 25000, 0, 1);
    if (Lf > 4) for (const sg of [-1, 1]) D.arrow(g, cx + sg * (R + 28), cy, cx + sg * (R + 28 + Lf), cy, C('q-force'), 3.2, 12);
    if (F > 30) D.text(g, '引く力', cx + R + 30, cy - 12, { size: 11, color: C('q-force') });
    D.text(g, `引き離すのに必要な力 ${F >= 1000 ? fmt(F / 1000, 3) + ' kN' : fmt(F, 3) + ' N'}`, cx, cy + R + 52, { size: 15, weight: 700, align: 'center' });
    D.text(g, F < 30 ? '中と外の圧力が同じなので、力を入れなくても外れる' : `馬 1 頭が 1000 N で引くとすると、片側に ${Math.ceil(F / 1000)} 頭`, cx, cy + R + 74, { size: 12, align: 'center', color: C('ink-2') });
  },
  readouts(s, p) {
    const F = h4F(p);
    return [
      { label: '中の気圧', sym: 'p′', v: p.pin, unit: 'kPa', digits: 1 },
      { label: '引き離すのに必要な力 (p₀ − p′)πr²', sym: 'F', v: F, unit: 'N', sig: 3 },
      { label: 'この力で持ち上げられる質量', v: F / 9.8, unit: 'kg', sig: 3 },
    ];
  },
  readNote: '球面のあちこちを押す大気の力を合わせると、半径 r の円の面積に圧力の差をかけた大きさになります。p₀ ＝ 101.3 kPa。',
  series: [{ key: 'F', label: '必要な力', sym: 'F', unit: 'N', get: (s, p) => h4F(p) }, { key: 'pin', label: '中の気圧', sym: 'p′', unit: 'kPa', get: (s, p) => p.pin }],
});
defineHistory({
  id: 'H-04', sim: H_MAGDE,
  columns: [
    { key: 'pin', label: '中の気圧', sym: 'p′', unit: 'kPa', get: (s, p) => p.pin, digits: 1 },
    { key: 'r', label: '半径', sym: 'r', unit: 'm', get: (s, p) => p.r, digits: 2 },
    { key: 'F', label: '必要な力', sym: 'F', unit: 'N', get: (s, p) => h4F(p), sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'pin', y: 'F', fit: 'lin' } },
  steps: {
    q: '<p>空気には重さがあり、まわりのものを押している（大気圧）と考えられ始めていました。それはどれほど大きな力なのでしょうか。</p>',
    apparatus: '<p>マクデブルクの市長ゲーリケは、空気を抜くポンプを自分でつくりました。ぴったり合わせた直径約 50 cm の2つの銅の半球から空気を抜き、両側から馬に引かせました。</p>',
    measure: '<ol><li>「空気を抜く」を押して中の気圧を下げる</li><li>途中で一時停止して「いまの値を記録」をくり返す</li><li>半径を変えて、必要な力がどう変わるか調べる</li></ol>',
    analyze: '<p>必要な力 F は、外と中の圧力の差に比例し、半径の2乗に比例します。半径を変えずに記録すると、中の気圧 p′ と F のグラフは右下がりの直線になります。</p>',
    conclude: '<p>ゲーリケは 1654 年、レーゲンスブルクの帝国議会で、排気ポンプを使った真空の実験を見せました。馬で半球を引く実験は 1656 年に地元マクデブルクで行われ、8 頭ずつ 16 頭の馬でも半球は離れませんでした。弁を開いて空気を入れると、かんたんに外れました。この様子は 1657 年にショットの本で紹介され、ゲーリケ自身も 1672 年の著書に図を残しています（「1654 年のレーゲンスブルクで馬 30 頭」という話もよく紹介されますが、記録で確かめられるのはマクデブルクでの実験です）。</p><p>半径 25 cm の半球の中を真空にすると、引き離すのに約 20 kN の力が必要です。片側の馬を木につないでも、必要な力は変わりません。</p>',
  },
  result: (rows, fit) => (fit ? `<p>傾き <b>${fmt(fit.a, 3)}</b> N/kPa</p><p class="note">半径を変えていなければ、傾きは −πr² × 1000 になるはずです。</p>` : ''),
});

/* ---------- H-05 ニュートンのプリズム ---------- */
function nGlass(l) { return 1.60 + 12000 / (l * l); }
function rotPts(pts, cx, cy, a) { const c = Math.cos(a), s = Math.sin(a); return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]); }
function triPts(cx, cy, size, up) {
  const hh = size * Math.sqrt(3) / 2;
  return up ? [[cx, cy + hh * 2 / 3], [cx - size / 2, cy - hh / 3], [cx + size / 2, cy - hh / 3]]
    : [[cx, cy - hh * 2 / 3], [cx + size / 2, cy + hh / 3], [cx - size / 2, cy + hh / 3]];
}
/* 光線をプリズム（多角形）に通す。屈折と全反射を扱う */
function prismTrace(x, y, dx, dy, prisms, lam) {
  const path = [[x, y]];
  let inside = null;
  for (let it = 0; it < 8; it++) {
    let best = null;
    for (const pr of prisms) for (let i = 0; i < pr.pts.length; i++) {
      const a = pr.pts[i], b = pr.pts[(i + 1) % pr.pts.length];
      const ex = b[0] - a[0], ey = b[1] - a[1], den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-12) continue;
      const t = ((a[0] - x) * ey - (a[1] - y) * ex) / den, u = ((a[0] - x) * dy - (a[1] - y) * dx) / den;
      if (t > 1e-6 && u >= 0 && u <= 1 && (!best || t < best.t)) best = { t, pr, ex, ey };
    }
    if (!best) break;
    x += dx * best.t; y += dy * best.t; path.push([x, y]);
    let nx = -best.ey, ny = best.ex; const nl = Math.hypot(nx, ny); nx /= nl; ny /= nl;
    if (nx * dx + ny * dy > 0) { nx = -nx; ny = -ny; }
    const n1 = inside ? nGlass(lam) : 1, n2 = inside ? 1 : nGlass(lam), eta = n1 / n2;
    const ci = -(nx * dx + ny * dy), k = 1 - eta * eta * (1 - ci * ci);
    if (k < 0) { dx += 2 * ci * nx; dy += 2 * ci * ny; continue; }
    const ct = Math.sqrt(k);
    dx = eta * dx + (eta * ci - ct) * nx; dy = eta * dy + (eta * ci - ct) * ny;
    inside = inside ? null : best.pr;
  }
  return { path, dx, dy, x, y };
}
const H5 = { cx: 3.2, cy: 3.6, size: 1.8, th0: 25 * DEG, screenX: 9.4, boardX: 6.0, beam: 0.05, lams: [], key: '', val: null };
for (let l = 400; l <= 700; l += 10) H5.lams.push(l);
const angBetween = (ax, ay, bx, by) => Math.acos(clamp((ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by)), -1, 1)) / DEG;
function h5Compute(p) {
  const key = `${p.mode}|${p.ang}|${p.sel}`;
  if (H5.key === key) return H5.val;
  const hh = H5.size * Math.sqrt(3) / 2;
  const M = [H5.cx - H5.size / 4, H5.cy + hh / 6];
  const dx0 = Math.cos(H5.th0), dy0 = Math.sin(H5.th0), k0 = (M[0] - 0.55) / dx0;
  const hole = [M[0] - dx0 * k0, M[1] - dy0 * k0];
  const P1 = { pts: rotPts(triPts(H5.cx, H5.cy, H5.size, true), H5.cx, H5.cy, p.ang * DEG) };
  const out = { hole, P1, P2: null, rays: [], hole2: null, dev1: NaN, dev2: NaN, band: NaN, center: 3 };
  const first = H5.lams.map(l => ({ l, tr: prismTrace(hole[0], hole[1], dx0, dy0, [P1], l) }));
  if (p.mode === 'recomb') {
    const mid = first[15].tr, Q = [mid.x + mid.dx * 0.25, mid.y + mid.dy * 0.25];
    out.P2 = { pts: P1.pts.map(([x, y]) => [2 * Q[0] - x, 2 * Q[1] - y]) };
  }
  let selIdx = p.mode === 'cross' ? H5.lams.indexOf(p.sel) : -1;
  if (p.mode === 'cross' && selIdx < 0) selIdx = 13;
  const hits = [];
  for (const [i, { l, tr }] of first.entries()) {
    let pts = tr.path.slice(), x = tr.x, y = tr.y, dx = tr.dx, dy = tr.dy;
    if (i === selIdx) out.dev1 = angBetween(dx0, dy0, dx, dy);
    if (p.mode === 'cross') {
      const yb = y + dy * (H5.boardX - x) / dx;
      if (i !== selIdx) { pts.push([H5.boardX, yb]); out.rays.push({ l, pts, hit: [H5.boardX, yb], on: 'board' }); continue; }
      out.hole2 = [H5.boardX, yb];
      const x2 = H5.boardX + 0.9, y2 = y + dy * (x2 - x) / dx, s2 = 1.4, h2 = s2 * Math.sqrt(3) / 2;
      out.P2 = { pts: triPts(x2 + s2 / 4, y2 + h2 / 6, s2, false) };
      const t2 = prismTrace(H5.boardX, yb, dx, dy, [out.P2], l);
      out.dev2 = angBetween(dx, dy, t2.dx, t2.dy);
      pts.push([H5.boardX, yb]); pts = pts.concat(t2.path.slice(1)); x = t2.x; y = t2.y; dx = t2.dx; dy = t2.dy;
    } else if (p.mode === 'recomb') {
      const t2 = prismTrace(x, y, dx, dy, [out.P2], l);
      pts = pts.concat(t2.path.slice(1)); x = t2.x; y = t2.y; dx = t2.dx; dy = t2.dy;
    }
    if (dx <= 0) { out.rays.push({ l, pts, hit: null, on: 'screen' }); continue; }
    const ys = y + dy * (H5.screenX - x) / dx;
    pts.push([H5.screenX, ys]); hits.push(ys);
    out.rays.push({ l, pts, hit: [H5.screenX, ys], on: 'screen' });
  }
  if (hits.length) { out.band = (Math.max(...hits) - Math.min(...hits)) * 100; out.center = hits.reduce((a, b) => a + b, 0) / hits.length; }
  H5.key = key; H5.val = out;
  return out;
}
const H_PRISM = defineSim({
  id: 'H-prism', title: 'ニュートンのプリズム', speeds: [1], tools: [],
  params: [
    { key: 'mode', label: '実験', type: 'seg', value: 'split', options: [{ label: '白色光を分ける', value: 'split' }, { label: '1色を取り出す', value: 'cross' }, { label: '逆向きで戻す', value: 'recomb' }] },
    { key: 'sel', label: '板の穴を通す色の波長', sym: 'λ', unit: 'nm', min: 400, max: 700, step: 10, value: 530, show: p => p.mode === 'cross' },
    { key: 'ang', label: '1つ目のプリズムの回転', sym: 'β', unit: '°', min: -8, max: 8, step: 0.5, value: 0 },
  ],
  init() { return {}; },
  update() {},
  draw(g, s, p, st) {
    st.fit(0, 10, 0, 6, { l: 8, r: 8, t: 8, b: 8 });
    const c = h5Compute(p), W = st.w, Hh = st.h, sc = st.view.scale;
    g.fillStyle = ROOM(); g.fillRect(0, 0, W, Hh);
    const hx = st.X(c.hole[0]), hy = st.Y(c.hole[1]), wallC = '#3a444a';
    D.rect(g, hx - 7, 0, 7, hy - 4, wallC); D.rect(g, hx - 7, hy + 4, 7, Hh - hy - 4, wallC);
    const glass = pr => D.poly(g, pr.pts.map(([x, y]) => [st.X(x), st.Y(y)]), '#9fb4bf', 1.3, true, 'rgba(170,205,225,0.14)');
    glass(c.P1); if (c.P2) glass(c.P2);
    const screenTop = st.Y(5.7), screenBot = st.Y(0.3), sxp = st.X(H5.screenX);
    D.rect(g, sxp, screenTop, 12, screenBot - screenTop, '#2a3237');
    if (p.mode === 'cross' && c.hole2) {
      const bx = st.X(H5.boardX), hy2 = st.Y(c.hole2[1]);
      D.rect(g, bx - 3, screenTop, 6, hy2 - 3 - screenTop, '#4a555c'); D.rect(g, bx - 3, hy2 + 3, 6, screenBot - hy2 - 3, '#4a555c');
    }
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(255,255,250,0.85)'; g.lineWidth = 2.6;
    g.beginPath(); g.moveTo(0, hy + Math.tan(H5.th0) * hx); g.lineTo(hx, hy); g.stroke();
    for (const r of c.rays) {
      g.strokeStyle = wlColor(r.l, 0.62); g.lineWidth = 1.5;
      g.beginPath(); r.pts.forEach(([x, y], i) => (i ? g.lineTo(st.X(x), st.Y(y)) : g.moveTo(st.X(x), st.Y(y)))); g.stroke();
      if (r.hit) {
        g.fillStyle = wlColor(r.l, r.on === 'board' || p.mode === 'split' ? 0.7 : 0.9);
        const bh = Math.max(4, st.L(H5.beam));
        if (r.on === 'board') g.fillRect(st.X(r.hit[0]) - 6, st.Y(r.hit[1]) - bh / 2, 3, bh);
        else g.fillRect(sxp, st.Y(r.hit[1]) - bh / 2, 12, bh);
      }
    }
    g.restore();
    /* スクリーンの像（拡大） */
    const iw = Math.min(220, W * 0.42), ih = 40, ix = st.X(0.95), iy = Math.min(st.Y(0.25), Hh - 12) - ih;
    D.rect(g, ix, iy, iw, ih, '#07090a', '#4a555c', 1);
    g.save(); g.beginPath(); g.rect(ix, iy, iw, ih); g.clip(); g.globalCompositeOperation = 'lighter';
    const scr = c.rays.filter(r => r.hit && r.on === 'screen'), ux = r => ix + iw * ((c.center - r.hit[1]) / 0.9 + 0.5);
    scr.forEach((r, i) => {
      const x = ux(r), hw = iw * H5.beam / 0.9 / 2;
      let x0 = x - hw, x1 = x + hw;
      if (p.mode === 'split' && i + 1 < scr.length) { const xn = ux(scr[i + 1]); x0 = Math.min(x, xn) - hw; x1 = Math.max(x, xn) + hw; }
      g.fillStyle = wlColor(r.l, p.mode === 'cross' ? 1 : 0.42); g.fillRect(x0, iy + 4, x1 - x0, ih - 8);
    });
    g.restore();
    D.text(g, 'スクリーンに映った光（拡大）', ix, iy - 6, { size: 11, color: ROOM_INK2 });
    const lab = (t, x, y, o = {}) => D.text(g, t, x, y, Object.assign({ size: 11, color: ROOM_INK2 }, o));
    lab('日光', 8, hy + Math.tan(H5.th0) * hx - 26, { weight: 700 });
    lab('窓の板戸の穴', hx + 8, Math.min(hy + 40, iy - 24));
    lab('プリズム', st.X(H5.cx), st.Y(H5.cy - 0.95), { align: 'center' });
    lab('スクリーン', sxp + 12, screenTop - 6, { align: 'right' });
    if (p.mode === 'cross' && c.P2) { lab('穴のあいた板', st.X(H5.boardX), screenTop - 6, { align: 'center' }); lab('2つ目のプリズム', st.X(c.P2.pts[0][0]), st.Y(c.P2.pts[0][1]) + 18, { align: 'center' }); }
    if (p.mode === 'recomb' && c.P2) lab('逆向きに置いたプリズム', st.X((c.P2.pts[0][0] + c.P2.pts[1][0] + c.P2.pts[2][0]) / 3), st.Y(Math.max(c.P2.pts[0][1], c.P2.pts[1][1], c.P2.pts[2][1])) - 10, { align: 'center' });
    const msg = { split: '白い光が色ごとに違う角度で曲がり、色の帯ができる', cross: '1色だけにした光は、2つ目のプリズムで曲がっても色が変わらず、分かれない', recomb: '分かれた色をもう一度重ねると、白い光にもどる' }[p.mode];
    D.text(g, msg, 12, 22, { size: sc < 50 ? 11 : 12.5, weight: 700, color: ROOM_INK });
  },
  readouts(s, p) {
    const c = h5Compute(p);
    if (p.mode === 'cross') return [
      { label: '板の穴を通した光の波長', sym: 'λ', v: p.sel, unit: 'nm', digits: 0 },
      { label: '1つ目のプリズムで曲がった角度', v: c.dev1, unit: '°', digits: 2 },
      { label: '2つ目のプリズムで曲がった角度', v: c.dev2, unit: '°', digits: 2 },
    ];
    if (p.mode === 'recomb') return [{ label: 'スクリーン上の光の幅（色の重なりのずれ）', v: c.band, unit: 'cm', sig: 2 }];
    return [
      { label: '赤い光（700 nm）の屈折率', v: nGlass(700), digits: 4 },
      { label: '紫の光（400 nm）の屈折率', v: nGlass(400), digits: 4 },
      { label: 'スクリーン上の色の帯の長さ', v: c.band, unit: 'cm', sig: 3 },
    ];
  },
  readNote: 'ガラスの屈折率は、紫に近い（波長が短い）光ほど大きくなります（分散）。部屋の幅を約 10 m としています。',
  series: [],
});
defineHistory({
  id: 'H-05', sim: H_PRISM, minRows: 3,
  columns: [
    { key: 'mode', label: '実験', get: (s, p) => ({ split: '分ける', cross: '1色を取り出す', recomb: '戻す' }[p.mode]) },
    { key: 'lam', label: '通した色の波長', sym: 'λ', unit: 'nm', get: (s, p) => (p.mode === 'cross' ? p.sel : NaN), digits: 0 },
    { key: 'dev2', label: '2つ目のプリズムで曲がった角度', sym: 'δ', unit: '°', get: (s, p) => (p.mode === 'cross' ? h5Compute(p).dev2 : NaN), digits: 2 },
    { key: 'band', label: 'スクリーン上の光の幅', unit: 'cm', get: (s, p) => h5Compute(p).band, sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'lam', y: 'dev2', fit: 'none' } },
  steps: {
    q: '<p>プリズムに日光を通すと、虹のような色の帯ができます。この色はプリズムがつくり出したのでしょうか。それとも、白い光にはじめから含まれているのでしょうか。</p>',
    apparatus: '<p>ニュートンは部屋を暗くし、窓の板戸にあけた小さな穴から日光を入れて、プリズムに通しました。さらに、小さな穴のあいた板で色の帯の一部だけを取り出し、2つ目のプリズムに通しました。</p>',
    measure: '<ol><li>「白色光を分ける」で色の帯を観察し、記録する</li><li>「1色を取り出す」で、取り出した光が2つ目のプリズムでさらに分かれるか見る。色を変えて何回か記録する</li><li>「逆向きで戻す」で、色を重ねると何色になるか見て記録する</li></ol>',
    analyze: '<p>1色だけにした光は、2つ目のプリズムを通っても別の色に分かれませんでした。曲がる角度は色ごとに決まっていて、紫に近いほど大きく曲がります（グラフ）。分かれた光をもう一度重ねると、白に戻りました。</p>',
    conclude: '<p>白色光はさまざまな色の光が混ざったもので、プリズムは色ごとに曲がる角度が違うために（分散）、光を色に分けるだけだとわかりました。ニュートンはこの研究を 1666 年ごろから行い、1672 年に論文「光と色の新理論」で発表しました。2つ目のプリズムを使う実験は「決定実験」とよばれています。</p>',
  },
  result: rows => {
    const cr = rows.filter(r => Number.isFinite(r.dev2));
    if (cr.length < 2) return '<p class="note">「1色を取り出す」で色を変えて2回以上記録すると、色と曲がる角度の関係がグラフに表れます。</p>';
    const a = cr.reduce((m, r) => (r.lam < m.lam ? r : m)), b = cr.reduce((m, r) => (r.lam > m.lam ? r : m));
    return `<p>${a.lam} nm の光は ${fmtFix(a.dev2, 2)}°、${b.lam} nm の光は ${fmtFix(b.dev2, 2)}° 曲がりました。</p>`;
  },
});

/* ---------- H-06 レーマーの光速測定 ---------- */
function h6Earth(t) { const a = TAU * t / 365.25; return [Math.cos(a), Math.sin(a)]; }
function h6Jup(t) { const a = TAU * t / (11.862 * 365.25); return [5.2 * Math.cos(a), 5.2 * Math.sin(a)]; }
function h6Dist(t) { const e = h6Earth(t), j = h6Jup(t); return Math.hypot(j[0] - e[0], j[1] - e[1]); }
function h6Delay(t) { return (h6Dist(t) - 4.2) * 8.317; }
const H_ROMER = defineSim({
  id: 'H-romer', title: 'レーマーの観測', timeUnit: '日', timeScale: 25, dt: 0.05, speeds: [0.5, 1, 2, 4], clockDigits: 0, tools: [],
  params: [{ key: 'trail', label: '食の遅れのグラフ', type: 'check', value: true, group: '表示' }],
  init() { return { hist: [] }; },
  update(s, p, dt) { if (Math.floor(s.t / 3) !== Math.floor((s.t + dt) / 3)) { s.hist.push([s.t, h6Delay(s.t)]); if (s.hist.length > 400) s.hist.shift(); } },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h, cx = Math.min(W * 0.3, Hh * 0.5), cy = Hh / 2, R = Math.min(cx - 20, Hh / 2 - 24) / 5.4;
    const e = h6Earth(s.t), j = h6Jup(s.t);
    D.circle(g, cx, cy, R, null, C('ink-3'), 1); D.circle(g, cx, cy, R * 5.2, null, C('ink-3'), 1);
    D.circle(g, cx, cy, 8, C('q-heat'));
    const ex = cx + e[0] * R, ey = cy - e[1] * R, jx = cx + j[0] * R, jy = cy - j[1] * R;
    D.line(g, ex, ey, jx, jy, rgba(C('q-heat'), 0.7), 1.2, [4, 4]);
    D.circle(g, ex, ey, 5, C('q-vel'));
    D.circle(g, jx, jy, 8, C('q-mag'), C('ink'), 1);
    { const ux = (ex - cx) / (Math.hypot(ex - cx, ey - cy) || 1), uy = (ey - cy) / (Math.hypot(ex - cx, ey - cy) || 1); D.text(g, '地球', ex + ux * 16, ey + uy * 16 + 4, { size: 11, align: ux > 0.3 ? 'left' : ux < -0.3 ? 'right' : 'center', color: C('q-vel'), bg: rgba(C('sheet'), 0.8) }); }
    const jr = jx > cx;
    D.text(g, '木星とイオ', jx + (jr ? -12 : 12), jy - 10, { size: 11, align: jr ? 'right' : 'left', color: C('ink'), bg: rgba(C('sheet'), 0.8) });
    D.text(g, '中心は太陽。破線はイオの食の光が地球に届く道すじ', 12, Hh - 12, { size: 11, color: C('ink-2') });
    if (p.trail) {
      const gx0 = Math.max(cx * 2 + 30, W * 0.56), gx1 = W - 16, gy0 = Hh - 40, gy1 = 44;
      if (gx1 - gx0 > 80) {
        D.rect(g, gx0, gy1, gx1 - gx0, gy0 - gy1, C('sheet'), C('rule'));
        const t0 = Math.max(0, s.t - 800), X = t => gx0 + (gx1 - gx0) * (t - t0) / 800, Y = d => gy0 - (gy0 - gy1) * d / 18;
        for (const m of [0, 5, 10, 15]) { D.line(g, gx0, Y(m), gx1, Y(m), C('grid')); D.text(g, `${m}`, gx0 - 5, Y(m) + 4, { size: 10.5, align: 'right', color: C('ink-2') }); }
        D.text(g, '食が予定より遅れた時間〔分〕', gx0, gy1 - 10, { size: 11, color: C('ink-2') });
        D.text(g, '過去 800 日', gx1, gy0 + 16, { size: 10.5, align: 'right', color: C('ink-2') });
        g.save(); g.strokeStyle = C('ink'); g.lineWidth = 1.6; g.beginPath(); let f = true;
        for (const [t, d] of s.hist) { if (t < t0) continue; if (f) g.moveTo(X(t), Y(d)); else g.lineTo(X(t), Y(d)); f = false; }
        g.stroke(); g.restore();
      }
    }
  },
  readouts(s) {
    return [
      { label: '地球と木星の距離', sym: 'd', v: h6Dist(s.t), unit: 'au', digits: 2 },
      { label: 'イオの食が予定より遅れた時間', sym: 'Δt', v: h6Delay(s.t), unit: '分', digits: 1 },
    ];
  },
  readNote: '「予定」は、地球が木星にいちばん近いときに測った食の間隔から計算した時刻です。1 au は太陽と地球の距離（1.50×10¹¹ m）。',
  series: [{ key: 'd', label: '距離', sym: 'd', unit: 'au', get: s => h6Dist(s.t) }, { key: 'dl', label: '食の遅れ', sym: 'Δt', unit: '分', get: s => h6Delay(s.t) }],
});
defineHistory({
  id: 'H-06', sim: H_ROMER,
  columns: [
    { key: 'd', label: '地球と木星の距離', sym: 'd', unit: 'au', get: s => h6Dist(s.t), digits: 2 },
    { key: 'dl', label: '食の遅れ', sym: 'Δt', unit: '分', get: s => h6Delay(s.t), digits: 1 },
  ],
  graph: { mode: 'table', table: { x: 'd', y: 'dl', fit: 'lin' } },
  steps: {
    q: '<p>光は一瞬で届くのか、それとも有限の速さで進むのか。地上の実験では速すぎて、わかりませんでした。</p>',
    apparatus: '<p>木星の衛星イオは、約 1.77 日ごとに木星の影に入ります（食）。レーマーはパリ天文台で、この食の時刻を長い期間にわたって記録しました。</p>',
    measure: '<ol><li>再生して、地球と木星の位置が変わるのを見る</li><li>ときどき一時停止して「いまの値を記録」</li><li>近いときと遠いときの両方を記録する</li></ol>',
    analyze: '<p>地球が木星から遠ざかると、食は予定より遅れて見えます。遅れ Δt と距離 d のグラフの傾きは「光が 1 au 進むのにかかる時間」です。1 au ＝ 1.50×10¹¹ m として、光の速さを求めましょう。</p>',
    conclude: '<p>食の遅れは、光が長い道のりを進むのに時間がかかるためでした。レーマーは 1676 年、地球の公転軌道の直径を光が進むのに約 22 分かかると見積もりました（現在の値は約 16.6 分）。ホイヘンスはこの結果から光の速さを約 2.2×10⁸ m/s と計算し、光の速さが有限であることが示されました。</p>',
  },
  result: (rows, fit) => (fit ? `<p>傾き ${fmt(fit.a, 3)} 分/au</p><p>光の速さ <b>${fmt(1.496e11 / (fit.a * 60), 3)}</b> m/s</p>` : ''),
});

/* ---------- H-08 キャベンディッシュの実験 ---------- */
const CAV = { m: 0.73, L: 0.915, T0: 900, G: 6.674e-11, gam: 1 / 1200 };
CAV.I = 2 * CAV.m * CAV.L * CAV.L;
CAV.kap = 4 * Math.PI * Math.PI * CAV.I / (CAV.T0 * CAV.T0);
const H_CAV = defineSim({
  id: 'H-cav', title: 'キャベンディッシュのねじればかり', timeScale: 40, dt: 0.1, speeds: [1, 2, 4, 8], clockDigits: 0, tools: ['watch'],
  params: [
    { key: 'pos', label: '大きな球の位置', type: 'seg', value: 'A', options: [{ label: '位置 A', value: 'A' }, { label: '中間', value: 'mid' }, { label: '位置 B', value: 'B' }] },
    { key: 'M', label: '大きな鉛球の質量', sym: 'M', unit: 'kg', min: 50, max: 200, step: 1, value: 158 },
    { key: 'r', label: '球の中心どうしの距離', sym: 'r', unit: 'm', min: 0.18, max: 0.3, step: 0.005, value: 0.225 },
  ],
  init() { return { th: 0, w: 0, T: NaN, prevW: 0, turns: [] }; },
  update(s, p, dt) {
    const sg = p.pos === 'A' ? 1 : p.pos === 'B' ? -1 : 0;
    const tq = sg * 2 * CAV.G * p.M * CAV.m * CAV.L / (p.r * p.r);
    s.w += (-CAV.kap * s.th + tq - 2 * CAV.I * CAV.gam * s.w) / CAV.I * dt; s.th += s.w * dt;
    if ((s.prevW > 0 && s.w <= 0) || (s.prevW < 0 && s.w >= 0)) { s.turns.push(s.t); if (s.turns.length > 3) s.turns.shift(); if (s.turns.length >= 3) s.T = s.turns[2] - s.turns[0]; }
    s.prevW = s.w;
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h, dk = Theme.dark, narrow = W < 560;
    const wood = dk ? '#7a5636' : '#a0703f', woodD = mixHex(wood, '#000000', 0.35), lead = '#6f7780';
    const inside = dk ? '#1e252c' : '#f4efe4';
    const sg = p.pos === 'A' ? 1 : p.pos === 'B' ? -1 : 0;
    const fs = narrow ? 10.5 : 11.5;
    /* ---- 上：小屋の断面（横から見た図）。寸法は実物の比で描く ---- */
    const sy0 = 26, sh = Math.min(Hh * 0.47, 290), sx0 = 10, sw = W - 20;
    const roomT = sy0 + 12, roomB = sy0 + sh - 12;
    const wl = sx0 + Math.max(46, sw * 0.09), wr = sx0 + sw - Math.max(46, sw * 0.09);
    const cxs = (wl + wr) / 2, Ls = Math.min((wr - wl) * 0.36, 250), sc = Ls / 0.915;
    D.rect(g, wl, roomT, wr - wl, roomB - roomT, rgba(C('ink-3'), dk ? 0.1 : 0.05));
    kMetal(g, wl - 10, roomT - 9, wr - wl + 20, 10, wood, { r: 2 });
    kMetal(g, wl - 10, roomT, 10, roomB - roomT, wood, { vert: true, r: 0 });
    kMetal(g, wr, roomT, 10, roomB - roomT, wood, { vert: true, r: 0 });
    kFloor(g, sx0, roomB, sx0 + sw, { d: 8 });
    const RB = 0.149 * sc, rs = Math.max(2.6, 0.025 * sc);
    const armY = roomB - Math.max(RB + 26, (roomB - roomT) * 0.3);
    /* 斜めから見た投影：手前（z＞0）は右下、奥は左上にずらす */
    const zc = z => Math.sign(z) * Math.min(Math.abs(z), 0.3);   // 奥行きは 0.3 m までで打ち切って描く
    const PX = (x, z) => cxs + (x + 0.3 * zc(z)) * sc, PY = (y0, z) => y0 + 0.62 * zc(z) * sc;
    const la = sg === 0 ? Math.PI / 2 : sg * Math.atan2(p.r, 0.915), Rm = Math.hypot(0.915, p.r);
    const big = [1, -1].map(k => ({ x: k * Rm * Math.cos(la), z: -k * Rm * Math.sin(la) }));   // 真上から見た図と同じ配置
    const beamY = roomT + 14 + 0.62 * 0.3 * sc;
    kMetal(g, cxs - 3, roomT, 6, beamY - roomT, '#7d868e', { vert: true, r: 1 });
    g.strokeStyle = woodD; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath();
    g.moveTo(PX(big[0].x, big[0].z), PY(beamY, big[0].z)); g.lineTo(PX(big[1].x, big[1].z), PY(beamY, big[1].z)); g.stroke();
    const hang = b => { D.line(g, PX(b.x, b.z), PY(beamY, b.z) + 3, PX(b.x, b.z), PY(armY, b.z) - RB + 2, '#b07a40', 2); kBall(g, PX(b.x, b.z), PY(armY, b.z), RB, b.z < 0 ? mixHex(lead, '#000000', 0.2) : lead); };
    big.filter(b => b.z < 0).forEach(hang);
    /* 箱（棒を風から守る木の箱）と、針金を通す筒。前の板を切り取って中を見せる */
    const boxH = Math.max(20, rs * 6), boxL = cxs - Ls - rs - 16, boxR = cxs + Ls + rs + 16;
    const tubeW = 16, tubeT = roomT + 22;
    kBox(g, boxL, armY - boxH / 2, boxR - boxL, boxH, wood, { r: 2, shadow: false });
    kBox(g, cxs - tubeW / 2, tubeT, tubeW, armY - boxH / 2 - tubeT + 2, wood, { r: 2, shadow: false });
    D.rect(g, boxL + 4, armY - boxH / 2 + 3, boxR - boxL - 8, boxH - 6, inside);
    D.rect(g, cxs - tubeW / 2 + 3, tubeT + 3, tubeW - 6, armY - boxH / 2 - tubeT + 2, inside);
    kMetal(g, cxs - 5, tubeT - 4, 10, 6, '#7d868e', { r: 1 });                         // 針金をとめるねじ
    D.line(g, cxs, tubeT + 2, cxs, armY - 2, C('ink-2'), 1);                           // ねじれ針金
    D.line(g, cxs, armY - boxH / 2 + 4, cxs - Ls * 0.92, armY - 1, rgba(C('ink-3'), 0.8), 0.6);
    D.line(g, cxs, armY - boxH / 2 + 4, cxs + Ls * 0.92, armY - 1, rgba(C('ink-3'), 0.8), 0.6);   // 棒を支える糸
    kMetal(g, cxs - Ls, armY - 1.6, 2 * Ls, 3.2, '#9b7a4f', { r: 1.5 });              // 棒
    kBall(g, cxs - Ls, armY, rs, lead); kBall(g, cxs + Ls, armY, rs, lead);
    big.filter(b => b.z >= 0).forEach(hang);
    /* 壁の外の望遠鏡と、箱の中を照らすランプ */
    for (const k of [-1, 1]) {
      const tl = Math.min(40, (k < 0 ? wl - 10 - sx0 : sx0 + sw - wr - 10) - 2);
      kMetal(g, k < 0 ? wl - 10 - tl : wr + 10, armY - 4.5, tl, 9, '#8a7a55', { r: 3 });
      const lx = k < 0 ? wl - 10 - tl * 0.5 : wr + 10 + tl * 0.5, ly = armY - boxH / 2 - 26;
      kGlow(g, lx, ly, 10, '#ffcf6a', 0.75); D.circle(g, lx, ly, 3.4, '#ffe39a', '#9a7a30', 1);
    }
    kLabel(g, '斜め横から見た図（閉めきった小屋）', 12, 16, { size: fs, weight: 700 });
    const bf = big.find(b => b.z >= 0);
    kLabel(g, '大きな鉛球', PX(bf.x, bf.z), PY(armY, bf.z) + RB + 14, { size: fs, align: 'center' });
    kLabel(g, '小さな鉛球', cxs - Ls, armY - boxH / 2 - 8, { size: fs, align: 'center' });
    kLabel(g, '望遠鏡', wl - 14, armY + 22, { size: fs, align: 'right' });
    /* ---- 下：真上から見た図（左）と望遠鏡の視野（右） ---- */
    const by0 = sy0 + sh + 8, bh = Hh - by0 - 8;
    const half = narrow ? W / 2 : W * 0.5;
    const tcx = half * 0.5 + 6, tcy = by0 + bh * 0.52, Lt = Math.min(half * 0.36, bh * 0.4), scT = Lt / 0.915;
    const RBt = 0.149 * scT, rst = Math.max(2.4, 0.025 * scT), off = p.r * scT;
    const gap = off - RBt - rst - 1;
    const EX = 4, aRaw = s.th * EX, a = clamp(aRaw, -Math.max(0, gap) / Lt, Math.max(0, gap) / Lt);
    const Rl = Math.hypot(Lt, off), lt = sg === 0 ? Math.PI / 2 : sg * Math.atan2(off, Lt);
    /* 箱の輪かく（上から） */
    g.save(); g.setLineDash([4, 4]); g.strokeStyle = rgba(C('ink-3'), 0.8); g.lineWidth = 1;
    g.strokeRect(tcx - Lt - rst - 8, tcy - rst - 8, 2 * (Lt + rst + 8), 2 * (rst + 8)); g.restore();
    D.circle(g, tcx, tcy, Rl, null, rgba(C('ink-3'), 0.45), 1, [2, 4]);
    for (const k of [1, -1]) kBall(g, tcx + k * Rl * Math.cos(lt), tcy - k * Rl * Math.sin(lt), RBt, lead);
    const ex = Math.cos(a) * Lt, ey = Math.sin(a) * Lt;
    D.line(g, tcx - ex, tcy + ey, tcx + ex, tcy - ey, '#9b7a4f', 3);
    kBall(g, tcx - ex, tcy + ey, rst, lead); kBall(g, tcx + ex, tcy - ey, rst, lead);
    D.circle(g, tcx, tcy, 3, C('sheet'), C('ink'), 1.2);
    kLabel(g, `真上から見た図（回転は ${EX} 倍に誇張）`, 12, by0 + 14, { size: fs, weight: 700 });
    kLabel(g, sg === 0 ? '大きな球：中間' : `大きな球：位置 ${p.pos}`, tcx, tcy + Rl + RBt + 2 > by0 + bh - 6 ? by0 + bh - 6 : tcy + Rl + 14, { size: fs, align: 'center' });
    /* 望遠鏡で見た棒の端と目盛り（象牙の目盛りを、ランプで照らして読む） */
    const fx = half + (W - half) * 0.5, fy = by0 + bh * 0.48, fr = Math.min((W - half) * 0.4, bh * 0.36), mm = CAV.L * s.th * 1000;
    g.save(); g.beginPath(); g.arc(fx, fy, fr, 0, TAU); g.fillStyle = dk ? '#2a2620' : '#e9e2cf'; g.fill(); g.clip();
    const pxmm = fr * 2 / 16, X = v => fx + v * pxmm, ink = dk ? '#e6dcc4' : '#3b3528';
    g.fillStyle = dk ? '#3a342a' : '#d9cfb4'; g.fillRect(fx - fr, fy - 4, fr * 2, fr);
    for (let v = -8; v <= 8; v += 0.5) {
      const maj = Math.abs(v % 2) < 1e-9;
      D.line(g, X(v), fy - 4, X(v), fy - 4 + (maj ? 16 : Math.abs(v % 1) < 1e-9 ? 11 : 7), ink, 1);
      if (maj) D.text(g, `${v}`, X(v), fy + 28, { size: 11, align: 'center', color: ink });
    }
    const mx = X(clamp(mm, -9, 9));
    D.rect(g, mx - 2, fy - fr, 4, fr - 8, '#6b4a1a');
    D.line(g, mx, fy - 8, mx, fy + 4, '#c4422a', 2);
    g.restore();
    D.circle(g, fx, fy, fr, null, C('ink'), 3);
    kLabel(g, '望遠鏡の視野〔mm〕', fx, Math.min(by0 + bh - 4, fy + fr + 18), { size: fs, align: 'center' });
  },
  readouts(s) {
    return [
      { label: '棒の端の位置（目盛りの読み）', sym: 's', v: CAV.L * s.th * 1000, unit: 'mm', digits: 2 },
      { label: '振動の周期（自動で測った値）', sym: 'T', v: s.T, unit: 's', digits: 0 },
    ];
  },
  readNote: '小さな鉛球 0.73 kg、棒の長さ 1.83 m。周期が約 15 分と長いので、×8 で進めて振動がおさまるのを待ちます。',
  series: [{ key: 'sp', label: '棒の端の位置', sym: 's', unit: 'mm', get: s => CAV.L * s.th * 1000 }],
});
defineHistory({
  id: 'H-08', sim: H_CAV, minRows: 2,
  columns: [
    { key: 'pos', label: '大きな球', get: (s, p) => ({ A: '位置 A', mid: '中間', B: '位置 B' }[p.pos]) },
    { key: 'sp', label: '棒の端の位置', sym: 's', unit: 'mm', get: s => CAV.L * s.th * 1000, digits: 2 },
    { key: 'T', label: '周期', sym: 'T', unit: 's', get: s => s.T, digits: 0 },
  ],
  graph: { mode: 'live' },
  steps: {
    q: '<p>ニュートンの万有引力の法則 F ＝ GMm／r² の比例定数 G はいくらでしょうか。身近な大きさの物体どうしにはたらく引力は、とても小さいはずです。</p>',
    apparatus: '<p>細い針金で長さ 1.8 m の棒をつるし、両端に小さな鉛球（0.73 kg）をつけます（ねじればかり）。近くに大きな鉛球（158 kg）を置くと、引力で棒がわずかに回ります。空気の流れを避けるため、装置は閉め切った小屋に置かれ、キャベンディッシュは外から望遠鏡で棒の端の目盛りを読みました。</p>',
    measure: '<ol><li>大きな球を「位置 A」にして、振動がおさまるまで待つ（×8 がおすすめ）</li><li>止まった目盛りの読みを記録</li><li>「位置 B」に移して、同じように待って記録</li><li>周期 T は自動で測った値が記録されます。ストップウォッチで確かめてもかまいません</li></ol>',
    analyze: '<p>位置 A と B の読みの差から、棒の回転角 θ ＝ (s<sub>A</sub> − s<sub>B</sub>)／(2L) がわかります（L ＝ 0.915 m は棒の長さの半分）。周期 T から針金のねじれにくさがわかり、G ＝ 4π²Lθr²／(MT²) で G を求められます。</p>',
    conclude: '<p>キャベンディッシュは 1798 年、この実験から地球の平均密度を水の約 5.45 倍と求めました。「地球の重さを量る」実験とよばれます。装置はミッチェルが考案したもので、その死後にキャベンディッシュが受け継ぎました。最初の針金では、振動の周期は約 15 分でした。</p><p>キャベンディッシュ自身は G の値を書いていませんが、彼のデータから求めた G は約 6.7×10⁻¹¹ N·m²/kg² で、現在の値 6.674×10⁻¹¹ とよく一致します。</p>',
  },
  result: rows => {
    const last = k => [...rows].reverse().find(r => r.pos === k);
    const A = last('位置 A'), B = last('位置 B'), Tr = [...rows].reverse().find(r => Number.isFinite(r.T));
    if (!A || !B || !Tr) return '<p class="note">位置 A と位置 B の両方を記録すると、G を計算します。</p>';
    const th = (A.sp - B.sp) / 1000 / (2 * CAV.L), p = App.runner.p;
    const G = 4 * Math.PI * Math.PI * CAV.L * th * p.r * p.r / (p.M * Tr.T * Tr.T);
    return `<p>回転角 θ ＝ ${fmt(th, 3)} rad、周期 T ＝ ${fmt(Tr.T, 3)} s</p><p>G ＝ <b>${fmt(G, 3)}</b> N·m²/kg²</p>`;
  },
});

/* ---------- H-10 エルステッド ---------- */
defineHistory({
  id: 'H-10', sim: 'E-05', preset: { mode: 'line', earth: true, I: 2, oersted: true, flines: false },
  columns: [
    { key: 'I', label: '電流', sym: 'I', unit: 'A', get: (s, p) => p.I, digits: 1 },
    { key: 'ang', label: '方位磁針の振れ', sym: 'φ', unit: '°', get: (s, p) => Math.abs(e5Angle(s, p)), digits: 1 },
    { key: 'tan', label: 'tan φ', calc: r => { const q = Math.tan(r.ang * DEG); return Math.abs(q) < 1e-4 ? 0 : q; }, sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'I', y: 'tan', fit: 'prop' } },
  steps: {
    q: '<p>電気と磁気には関係があるのではないか。多くの人がそう考えていましたが、はっきりした証拠はありませんでした。</p>',
    apparatus: '<p>エルステッドは講義の最中に、電流を流した導線のそばの方位磁針が振れることに気づきました。ここでは紙面に垂直な導線を真上から見ていて、地球の磁場（北向き）も加えてあります。導線の北 4 cm にある観測点で、方位磁針の振れ φ を読みます。</p>',
    measure: '<ol><li>電流を 0 にして、方位磁針が北を向くことを確かめる</li><li>電流を 1 A, 2 A, 4 A, 8 A … と変えて、観測点の振れを記録</li><li>電流の向きを逆にすると、振れる向きがどうなるか確かめる</li></ol>',
    analyze: '<p>方位磁針は、地球の磁場と電流の磁場を合わせた向きを指します。tan φ ＝（電流の磁場）／（地球の磁場）なので、tan φ が電流に比例すれば、電流のつくる磁場は電流に比例します。</p>',
    conclude: '<p>電流は、そのまわりに導線を取り巻く向きの磁場をつくっていました。エルステッドは 1820 年にこれを発表し、電気と磁気の関係が初めて実験で示されました。この知らせを聞いたアンペールはすぐに電流どうしにはたらく力を調べ、電磁気学が急速に発展していきました。</p>',
  },
  result: (rows, fit) => (fit ? `<p>比例定数 <b>${fmt(fit.a, 3)}</b> /A</p><p class="note">μ₀／(2π × 0.04 m × 3×10⁻⁵ T) ＝ 0.167 /A と比べてみましょう。</p>` : ''),
});

/* ---------- H-13 フィゾーの歯車 ---------- */
const FIZ = { N: 720, L: 8633 };
function h13B(f) { const ph = 2 * FIZ.L / 2.998e8 * f * FIZ.N, fr = ph - Math.floor(ph); return Math.abs(1 - 2 * fr); }
const H_FIZ = defineSim({
  id: 'H-fizeau', title: 'フィゾーの歯車', speeds: [1], tools: [],
  params: [{ key: 'f', label: '歯車の回転数', sym: 'n', unit: '回/s', min: 0, max: 60, step: 0.01, value: 5 }],
  graph: { x: 'f', y: 'B' },
  init() { return { ang: 0 }; },
  update(s, p, dt) { s.ang += TAU * Math.min(p.f, 0.6) * dt * 0.25; },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h, A = Math.round(Hh * 0.3), B = h13B(p.f), yel = BEAM();
    const xe = W * 0.05, xm = W * 0.19, xw = W * 0.32, xl = W * 0.41, xb = W * 0.63, xl2 = W * 0.86, xM = W * 0.93;
    const ret = `rgba(${Theme.dark ? '255,216,107' : '201,138,0'},${0.12 + 0.88 * B})`;
    D.line(g, xm, A - 64, xm, A, yel, 2.5);
    D.line(g, xm, A - 2, xb - 8, A - 2, yel, 2.5); D.line(g, xb + 8, A - 2, xM, A - 2, yel, 2.5);
    D.line(g, xM, A + 3, xb + 8, A + 3, yel, 2.5); D.line(g, xb - 8, A + 3, xw, A + 3, yel, 2.5);
    D.line(g, xw, A + 3, xe + 10, A + 3, ret, 2.5);
    D.rect(g, xm - 14, A - 84, 28, 20, C('ink')); D.text(g, '光源', xm + 20, A - 70, { size: 11, color: C('ink-2') });
    D.line(g, xm - 13, A + 13, xm + 13, A - 13, C('ink-2'), 2.5); D.text(g, '半透明の鏡', xm, A + 30, { size: 10.5, align: 'center', color: C('ink-2') });
    D.rect(g, xw - 3, A - 10, 6, 78, C('ink-3'), C('ink'), 1); D.circle(g, xw, A + 64, 4, C('ink'));
    D.text(g, '歯車', xw + 8, A + 60, { size: 11, color: C('ink-2') });
    for (const x of [xl, xl2]) { g.save(); g.fillStyle = rgba(C('water'), 0.5); g.strokeStyle = C('ink'); g.lineWidth = 1; g.beginPath(); g.ellipse(x, A, 5, 20, 0, 0, TAU); g.fill(); g.stroke(); g.restore(); }
    D.rect(g, xM, A - 24, 6, 48, C('ink-3'), C('ink'), 1); D.text(g, '鏡', xM + 3, A - 30, { size: 11, align: 'center', color: C('ink-2') });
    D.line(g, xb - 10, A + 12, xb - 4, A - 12, C('ink'), 1.4); D.line(g, xb + 4, A + 12, xb + 10, A - 12, C('ink'), 1.4);
    D.text(g, '8.633 km', xb, A - 18, { size: 12, weight: 700, align: 'center' });
    D.text(g, '（シュレーヌ〜モンマルトル）', xb, A + 28, { size: 10.5, align: 'center', color: C('ink-2') });
    D.circle(g, xe, A + 3, 7, C('field'), C('ink'), 1.2); D.text(g, '目', xe, A + 24, { size: 11, align: 'center', color: C('ink-2') });
    /* 光の向きから見た歯車 */
    const wr = Math.min(W * 0.15, Hh * 0.2, 72), wx = Math.max(wr + 14, W * 0.2), wy = Math.min(Hh - wr - (W < 520 ? 110 : 30), A + 100 + wr);
    D.circle(g, wx, wy, wr - 9, rgba(C('ink-3'), 0.25), C('ink'), 1);
    g.save(); g.fillStyle = C('ink-2');
    for (let k = 0; k < 30; k++) { const a0 = s.ang + TAU * k / 30, a1 = a0 + TAU / 60; g.beginPath(); g.arc(wx, wy, wr, a0, a1); g.arc(wx, wy, wr - 9, a1, a0, true); g.closePath(); g.fill(); }
    g.restore();
    D.circle(g, wx, wy - wr + 4.5, 3.5, yel);
    D.text(g, '光の向きから見た歯車（実際の歯は 720 枚）', wx - wr, wy + wr + 18, { size: 10.5, color: C('ink-2') });
    const nar = W < 520, mx0 = nar ? 16 : Math.max(wx + wr + 24, W * 0.5), mx1 = W - 16, my = nar ? Math.min(Hh - 44, wy + wr + 58) : wy;
    D.text(g, `もどってきた光の明るさ ${fmtFix(B * 100, 0)} %`, mx0, my - 14, { size: 13, weight: 700 });
    D.rect(g, mx0, my - 6, mx1 - mx0, 18, C('field'), C('ink'), 1);
    D.rect(g, mx0 + 1, my - 5, (mx1 - mx0 - 2) * B, 16, yel);
    D.text(g, nar ? '速く回すと、往復した光が次の歯にさえぎられる' : '歯車を速く回すと、往復した光が次の歯にさえぎられる', mx0, my + 32, { size: nar ? 10.5 : 11, color: C('ink-2') });
  },
  readouts(s, p) {
    const tr = 2 * FIZ.L / 2.998e8;
    return [
      { label: '光が往復する時間 2L／c', v: tr * 1e6, unit: 'μs', sig: 4 },
      { label: 'そのあいだに歯車が回る歯の数', v: tr * p.f * FIZ.N, unit: '枚分', sig: 3 },
      { label: 'もどってきた光の明るさ', v: h13B(p.f) * 100, unit: '%', digits: 0 },
    ];
  },
  readNote: '歯とすきまは同じ幅で、720 組あります。数値の欄に直接打ち込むと細かく合わせられます。',
  series: [{ key: 'f', label: '回転数', sym: 'n', unit: '回/s', get: (s, p) => p.f }, { key: 'B', label: '明るさ', sym: 'B', unit: '%', get: (s, p) => h13B(p.f) * 100 }],
});
defineHistory({
  id: 'H-13', sim: H_FIZ, minRows: 1,
  columns: [
    { key: 'f', label: '暗くなった回転数', sym: 'n', unit: '回/s', get: (s, p) => p.f, digits: 2 },
    { key: 'B', label: '明るさ', unit: '%', get: (s, p) => h13B(p.f) * 100, digits: 0 },
    { key: 'c', label: '光の速さ 4NLn', sym: 'c', unit: 'm/s', calc: r => 4 * FIZ.N * FIZ.L * r.f, sig: 3 },
  ],
  steps: {
    q: '<p>光の速さを、天体を使わずに、地上の装置で直接測ることはできないでしょうか。</p>',
    apparatus: '<p>光を回転する歯車のすきまに通し、8.633 km 離れた鏡で反射させて、同じすきまに戻します。歯車を速く回すと、光が往復するあいだに次の歯がすきまの位置に来て、もどった光がさえぎられます。</p>',
    measure: '<ol><li>回転数を 0 からゆっくり上げ、もどってきた光が最初に暗くなる回転数を探す</li><li>いちばん暗くなったところで「いまの値を記録」</li></ol>',
    analyze: '<p>最初に暗くなるのは、往復の時間 2L／c のあいだに、歯車が歯半分（1／2N 回転）だけ回ったときです。2L／c ＝ 1／(2Nn) から c ＝ 4NLn。表の右端に計算した値が出ます。</p>',
    conclude: '<p>フィゾーは 1849 年、パリ郊外のシュレーヌとモンマルトルの間でこの実験を行い、光の速さを約 3.13×10⁸ m/s と求めました。翌 1850 年、フーコーは回転する鏡を使って、水の中では光が空気中より遅く進むことを示しました。光の波動説を支える結果でした。</p>',
  },
  result: rows => (rows.length ? `<p>光の速さ <b>${fmt(rows[rows.length - 1].c, 3)}</b> m/s</p>` : ''),
});

/* ---------- H-14 フーコーの振り子 ---------- */
const H_FOUC = defineSim({
  id: 'H-foucault', title: 'フーコーの振り子', timeUnit: '時間', timeScale: 1, dt: 0.005, speeds: [0.5, 1, 2, 5], clockDigits: 2, tools: [],
  params: [{ key: 'lat', label: '緯度（北緯を＋）', sym: 'φ', unit: '°', min: -90, max: 90, step: 0.1, value: 48.8, reset: true, note: 'パリ 48.8°、東京 35.7°、札幌 43.1°、那覇 26.2°' }],
  init() { return { psi: 0, trace: [] }; },
  update(s, p, dt) {
    s.psi -= 15.04 * Math.sin(p.lat * DEG) * dt * DEG;
    const sw = Math.sin(TAU * 18 * s.t);
    s.trace.push([Math.cos(s.psi) * sw, Math.sin(s.psi) * sw]); if (s.trace.length > 900) s.trace.shift();
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h, cx = W * 0.4, cy = Hh / 2 + 8, R = Math.min(W * 0.32, Hh * 0.4);
    D.circle(g, cx, cy, R, rgba(C('field'), 0.6), C('ink'), 1.5);
    for (let a = 0; a < 360; a += 10) { const rad = a * DEG, l = a % 30 ? 5 : 10; D.line(g, cx + R * Math.cos(rad), cy - R * Math.sin(rad), cx + (R - l) * Math.cos(rad), cy - (R - l) * Math.sin(rad), C('ink-2')); }
    g.save(); g.strokeStyle = rgba(C('q-mag'), 0.4); g.lineWidth = 1; g.beginPath();
    s.trace.forEach(([x, y], i) => { const X = cx + x * R * 0.9, Y = cy - y * R * 0.9; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); });
    g.stroke(); g.restore();
    const last = s.trace[s.trace.length - 1] || [0, 0];
    D.line(g, cx - Math.cos(s.psi) * R * 0.95, cy + Math.sin(s.psi) * R * 0.95, cx + Math.cos(s.psi) * R * 0.95, cy - Math.sin(s.psi) * R * 0.95, C('ink-3'), 1, [4, 4]);
    D.line(g, cx + R * 0.93, cy, cx + R * 1.06, cy, C('q-force'), 2.5);
    D.line(g, cx - R * 0.93, cy, cx - R * 1.06, cy, C('q-force'), 2.5);
    D.circle(g, cx + last[0] * R * 0.9, cy - last[1] * R * 0.9, 9, C('ink'));
    D.text(g, '真上から見た振り子。破線は振れる面、赤い印は初めの向き', 12, 22, { size: 11.5, color: C('ink-2') });
    const gr = Math.min(W * 0.09, 56), gx = W - gr - 22, gy = Hh * 0.32;
    D.circle(g, gx, gy, gr, rgba(C('water'), 0.35), C('ink'), 1.2);
    D.line(g, gx - gr, gy, gx + gr, gy, C('ink-3'), 1);
    const la = p.lat * DEG, ly = gy - gr * Math.sin(la), lx = gr * Math.cos(la);
    D.line(g, gx - lx, ly, gx + lx, ly, C('q-force'), 1.2, [3, 2]);
    D.circle(g, gx + lx, ly, 4, C('q-force'));
    D.text(g, `緯度 ${fmtFix(p.lat, 1)}°`, gx, gy + gr + 18, { size: 12, align: 'center' });
  },
  readouts(s, p) {
    const rate = 15.04 * Math.sin(p.lat * DEG);
    return [
      { label: '振れる面が回った角度（時計回りを＋）', v: -s.psi / DEG, unit: '°', digits: 1 },
      { label: '1時間あたりに回る角度', v: s.t > 0.05 ? -s.psi / DEG / s.t : NaN, unit: '°/h', digits: 2 },
      { label: '1回転にかかる時間', v: Math.abs(rate) > 1e-3 ? 360 / Math.abs(rate) : Infinity, unit: '時間', digits: 1 },
    ];
  },
  readNote: '北半球では上から見て時計回りに、南半球では反時計回りに回ります。赤道では回りません。振り子の往復は見やすいようにゆっくり描いています。',
  series: [{ key: 'psi', label: '回った角度', sym: 'ψ', unit: '°', get: s => -s.psi / DEG }],
});
defineHistory({
  id: 'H-14', sim: H_FOUC,
  columns: [
    { key: 'lat', label: '緯度', sym: 'φ', unit: '°', get: (s, p) => p.lat, digits: 1 },
    { key: 'sin', label: 'sin φ', get: (s, p) => Math.sin(p.lat * DEG), sig: 3 },
    { key: 'rate', label: '1時間に回る角度', unit: '°/h', get: s => (s.t > 0.05 ? -s.psi / DEG / s.t : NaN), digits: 2 },
  ],
  graph: { mode: 'table', table: { x: 'sin', y: 'rate', fit: 'prop' } },
  steps: {
    q: '<p>地球が自転していることを、星を見ずに、地上の実験だけで示すことはできるでしょうか。</p>',
    apparatus: '<p>長いワイヤーに重いおもりをつるした振り子は、何時間も同じ面の中で振れ続けます。振れる面は、まわりの床が回っても、宇宙に対して向きを変えません。</p>',
    measure: '<ol><li>再生して、振れる面が少しずつ回るのを観察する（×5 にするとよい）</li><li>数時間分すすんだら「いまの値を記録」</li><li>緯度を変えてくり返す（変えると最初からになります）</li></ol>',
    analyze: '<p>1時間に回る角度を sin φ に対してグラフにします。直線の傾きは、地球が1時間に自転する角度（約 15°）になるでしょうか。</p>',
    conclude: '<p>振れる面は北半球では時計回りに回り、その速さは1時間あたり 15° × sin φ でした。回っていたのは振り子ではなく、床（地球）のほうです。フーコーは 1851 年、パリのパンテオンで長さ 67 m の振り子を公開し、パリでは約 32 時間で振れる面が1回転することを示しました。</p>',
  },
  result: (rows, fit) => (fit ? `<p>比例定数 <b>${fmt(fit.a, 3)}</b> °/h（地球の自転は 15.04 °/h）</p>` : ''),
});

/* ---------- H-15 マイケルソン・モーリーの実験 ---------- */
function h15Shift(s, p) { const amp = 11 * sq(3e4) / (590e-9 * sq(2.998e8)); return p.hyp === 'ether' ? amp * Math.cos(2 * p.rot * DEG) : s.noise; }
const H_MM = defineSim({
  id: 'H-mm', title: 'マイケルソン・モーリーの干渉計', speeds: [0.5, 1], tools: [],
  params: [
    { key: 'hyp', label: '縞のずれ', type: 'seg', value: 'ether', options: [{ label: 'エーテルがあるとした予想', value: 'ether' }, { label: '1887年の観測', value: 'obs' }] },
    { key: 'rot', label: '装置の向き', sym: 'θ', unit: '°', min: 0, max: 360, step: 1, value: 0 },
    { key: 'auto', label: '装置をゆっくり回し続ける', type: 'check', value: true },
  ],
  init() { return { noise: 0 }; },
  update(s, p, dt, r) { if (p.auto) r.setParamValue('rot', (p.rot + 20 * dt) % 360); s.noise = lerp(s.noise, (Math.random() - 0.5) * 0.016, 0.05); },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h, L = Math.min(W * 0.15, Hh * 0.3), cx = Math.max(W * 0.28, L * 1.6 + 12), cy = Hh * 0.52, a = p.rot * DEG, yel = BEAM();
    const P = (x, y) => [cx + x * Math.cos(a) - y * Math.sin(a), cy - (x * Math.sin(a) + y * Math.cos(a))];
    D.poly(g, [P(-L * 1.12, -L * 1.12), P(L * 1.12, -L * 1.12), P(L * 1.12, L * 1.12), P(-L * 1.12, L * 1.12)], C('ink-3'), 1, true, rgba(C('ink-3'), 0.12));
    const o = P(0, 0), m1 = P(L, 0), m2 = P(0, L), src = P(-L, 0), tel = P(0, -L);
    for (const q of [src, m1, m2, tel]) D.line(g, o[0], o[1], q[0], q[1], yel, 2.2);
    const hm1 = P(-9, -9), hm2 = P(9, 9); D.line(g, hm1[0], hm1[1], hm2[0], hm2[1], C('ink-2'), 2.5);
    for (const q of [m1, m2]) { const dx = q[0] - o[0], dy = q[1] - o[1], dl = Math.hypot(dx, dy), nx = -dy / dl * 11, ny = dx / dl * 11; D.line(g, q[0] - nx, q[1] - ny, q[0] + nx, q[1] + ny, C('ink'), 3); }
    D.text(g, '鏡', m1[0] + 10, m1[1] - 10, { size: 11, color: C('ink-2') }); D.text(g, '鏡', m2[0] + 10, m2[1] - 10, { size: 11, color: C('ink-2') });
    D.circle(g, src[0], src[1], 7, C('q-heat')); D.text(g, '光源', src[0] - 10, src[1] - 10, { size: 11, align: 'right', color: C('ink-2') });
    D.rect(g, tel[0] - 6, tel[1] - 6, 12, 12, C('ink')); D.text(g, '望遠鏡', tel[0] + 10, tel[1] + 16, { size: 11, color: C('ink-2') });
    D.text(g, '石の台を水銀に浮かべ、ゆっくり回す', 12, 22, { size: 11.5, color: C('ink-2') });
    D.arrow(g, 14, Hh - 22, 14 + Math.min(130, W * 0.3), Hh - 22, C('q-vel'), 2); D.text(g, '地球の公転の向き（約 30 km/s）', 14, Hh - 32, { size: 11, color: C('q-vel') });
    const sh = h15Shift(s, p), fx = Math.max(W * 0.6, cx + L * 1.6 + 16), fw = Math.min(W * 0.36, W - fx - 16), fy = Hh * 0.18, fh = Hh * 0.46;
    g.save(); g.beginPath(); g.rect(fx, fy, fw, fh); g.clip(); g.fillStyle = '#0d1012'; g.fillRect(fx, fy, fw, fh);
    for (let x = fx; x < fx + fw; x += 1) { const ph = ((x - fx - fw / 2) / (fw / 5) - sh) * TAU; const v = 0.5 + 0.5 * Math.cos(ph); g.fillStyle = `rgba(255,214,110,${v * 0.92})`; g.fillRect(x, fy, 1, fh); }
    g.restore();
    D.rect(g, fx, fy, fw, fh, null, C('ink'), 1.5);
    D.line(g, fx + fw / 2, fy - 6, fx + fw / 2, fy + fh + 6, C('q-force'), 1.5);
    D.text(g, '望遠鏡で見た干渉縞', fx, fy - 12, { size: 11, color: C('ink-2') });
    D.text(g, `縞のずれ ${fmtFix(sh, 3)} 本分`, fx, fy + fh + 26, { size: 14, weight: 700 });
  },
  readouts(s, p) { return [{ label: '装置の向き', sym: 'θ', v: p.rot, unit: '°', digits: 0 }, { label: '干渉縞のずれ', sym: 'ΔN', v: h15Shift(s, p), unit: '本', digits: 3 }]; },
  readNote: '干渉縞の赤い線は、ずれを読むための目印です。鏡で何度も往復させた腕の長さは約 11 m、光の波長は 590 nm として計算しています。',
  series: [{ key: 'rot', label: '装置の向き', sym: 'θ', unit: '°', get: (s, p) => p.rot }, { key: 'sh', label: '縞のずれ', sym: 'ΔN', unit: '本', get: (s, p) => h15Shift(s, p) }],
  graph: { x: 't', y: 'sh', ranges: { sh: [-0.2, 0.2] } },
});
defineHistory({
  id: 'H-15', sim: H_MM,
  columns: [
    { key: 'hyp', label: '縞のずれ', get: (s, p) => (p.hyp === 'ether' ? '予想' : '観測') },
    { key: 'rot', label: '向き', sym: 'θ', unit: '°', get: (s, p) => p.rot, digits: 0 },
    { key: 'sh', label: '縞のずれ', sym: 'ΔN', unit: '本', get: (s, p) => h15Shift(s, p), digits: 3 },
  ],
  graph: { mode: 'table', table: { x: 'rot', y: 'sh', fit: 'none' } },
  steps: {
    q: '<p>光が波なら、それを伝える「エーテル」が宇宙を満たしているはずだと考えられていました。地球はエーテルの中を公転しているので、向きによって光の速さがわずかに違って見えるはずです。</p>',
    apparatus: '<p>光を2つに分けて、直角な2本の腕を往復させ、もう一度重ねて干渉縞をつくります（マイケルソン干渉計）。装置ごと回すと、2本の腕を進む光の時間の差が変わり、縞がずれるはずです。</p>',
    measure: '<ol><li>「エーテルがあるとした予想」で装置を回し、縞がどれだけずれるか見る。いくつかの向きで記録</li><li>「1887年の観測」に切り替えて、同じように記録</li></ol>',
    analyze: '<p>予想では、90° 回すと縞が約 0.4 本ずれるはずでした。観測ではどうでしょうか。グラフで比べてください。</p>',
    conclude: '<p>マイケルソンとモーリーは 1887 年、予想の 20 分の 1 より大きなずれを見つけられませんでした（おそらく 40 分の 1 より小さい）。地球の運動による光の速さの違いは見られなかったのです。この結果は、ローレンツらの研究を経て、1905 年のアインシュタインの特殊相対性理論（光の速さはだれから見ても同じ）につながりました。</p>',
  },
  result: rows => {
    const e = rows.filter(r => r.hyp === '予想').map(r => r.sh), o = rows.filter(r => r.hyp === '観測').map(r => r.sh);
    const span = a => (a.length > 1 ? Math.max(...a) - Math.min(...a) : NaN);
    return `<p>予想：ずれの幅 ${fmt(span(e), 2)} 本</p><p>観測：ずれの幅 ${fmt(span(o), 2)} 本</p>`;
  },
});

/* ---------- H-16 ヘルツの電磁波 ---------- */
function h16B(p) { const k = TAU * p.f * 1e6 / 2.998e8; return sq(Math.sin(k * p.x)); }
const H_HERTZ = defineSim({
  id: 'H-hertz', title: 'ヘルツの火花の実験', speeds: [1], tools: ['ruler'],
  params: [
    { key: 'f', label: '発振器の振動数', sym: 'f', unit: 'MHz', min: 20, max: 100, step: 1, value: 50 },
    { key: 'x', label: '受信器の位置（金属板から）', sym: 'x', unit: 'm', min: 0, max: 14, step: 0.05, value: 3.6 },
  ],
  graph: { x: 'x', y: 'B' },
  init() { return { ph: 0 }; },
  update(s, p, dt) { s.ph += dt * 8; },
  draw(g, s, p, st) {
    st.fit(-1, 17, -4.4, 3.5, { l: 10, r: 10, t: 16, b: 16 });
    st.paper(); st.cellNote();
    const k = TAU * p.f * 1e6 / 2.998e8;
    D.rect(g, st.X(-0.4), st.Y(3), st.L(0.4), st.L(6), C('ink-3'), C('ink'), 1); D.text(g, '金属板', st.X(-0.2), st.Y(3.15), { size: 11, align: 'center', color: C('ink-2') });
    D.rect(g, st.X(15.5), st.Y(0.6), st.L(1.1), st.L(1.2), C('field'), C('ink'), 1.4); D.text(g, '発振器', st.X(16.05), st.Y(0.8), { size: 11, align: 'center', color: C('ink-2') });
    g.save(); g.strokeStyle = rgba(C('q-force'), 0.35); g.lineWidth = 1;
    for (const sg of [1, -1]) { g.beginPath(); for (let i = 0; i <= 300; i++) { const x = 15.5 * i / 300, A = Math.abs(Math.sin(k * x)) * 2.2 * sg; if (i) g.lineTo(st.X(x), st.Y(A)); else g.moveTo(st.X(x), st.Y(A)); } g.stroke(); }
    g.strokeStyle = C('q-force'); g.lineWidth = 1.8; g.beginPath();
    for (let i = 0; i <= 300; i++) { const x = 15.5 * i / 300, A = Math.sin(k * x) * 2.2 * Math.cos(s.ph); if (i) g.lineTo(st.X(x), st.Y(A)); else g.moveTo(st.X(x), st.Y(A)); }
    g.stroke(); g.restore();
    D.text(g, '電場の振動（定常波）', st.X(8), st.Y(2.75), { size: 11, color: C('q-force'), bg: rgba(C('sheet'), 0.8) });
    const B = h16B(p), X = st.X(p.x), Y = st.Y(0), rr = st.L(0.45);
    D.circle(g, X, Y, rr, null, C('ink'), 2.5);
    if (B > 0.02) { const gr = g.createRadialGradient(X + rr, Y, 0, X + rr, Y, 18); gr.addColorStop(0, `rgba(140,180,255,${B})`); gr.addColorStop(1, 'rgba(140,180,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(X + rr, Y, 18, 0, TAU); g.fill(); }
    D.rect(g, X + rr - 2, Y - 2, 4, 4, C('sheet'));
    const yl = Math.max(st.Y(-2.75), st.Y(-2.2) + 16);
    D.text(g, '受信器（すきまのある輪）', X, yl, { size: 11, align: 'center', color: C('ink-2'), bg: rgba(C('sheet'), 0.85) });
    D.line(g, X, Y + rr + 2, X, yl - 12, C('ink-3'), 1, [3, 3]);
    D.text(g, `火花の明るさ ${fmtFix(B * 100, 0)} %`, X, yl + 20, { size: 12, weight: 700, align: 'center', bg: rgba(C('sheet'), 0.85) });
  },
  pointer: {
    hover(s, p, w) { return Math.abs(w.x - p.x) < 0.6 && Math.abs(w.y) < 0.8 ? 'ew-resize' : ''; },
    down(s, p, w) { return Math.abs(w.x - p.x) < 0.8 && Math.abs(w.y) < 1; },
    move(s, p, w, r) { r.setParamValue('x', Math.round(clamp(w.x, 0, 14) * 20) / 20); },
  },
  readouts(s, p) { return [{ label: '受信器の位置', sym: 'x', v: p.x, unit: 'm', digits: 2 }, { label: '火花の明るさ', v: h16B(p) * 100, unit: '%', digits: 0 }]; },
  readNote: '受信器は実験台の上でドラッグしても動かせます。',
  series: [{ key: 'x', label: '受信器の位置', sym: 'x', unit: 'm', get: (s, p) => p.x }, { key: 'B', label: '火花の明るさ', sym: 'B', unit: '%', get: (s, p) => h16B(p) * 100 }],
});
defineHistory({
  id: 'H-16', sim: H_HERTZ,
  columns: [
    { key: 'f', label: '振動数', sym: 'f', unit: 'MHz', get: (s, p) => p.f, digits: 0 },
    { key: 'x', label: '火花が消えた位置', sym: 'x', unit: 'm', get: (s, p) => p.x, digits: 2 },
    { key: 'B', label: '火花の明るさ', unit: '%', get: (s, p) => h16B(p) * 100, digits: 0 },
  ],
  graph: { mode: 'live', x: 'x', y: 'B' },
  steps: {
    q: '<p>マクスウェルは 1864 年ごろ、電場と磁場の振動が光と同じ速さで空間を伝わる「電磁波」を、理論から予言しました。本当にそんな波があるのでしょうか。</p>',
    apparatus: '<p>ヘルツは、すきまで火花を飛ばす発振器で電気の振動をつくり、少し離れた所に、すきまのある金属の輪（受信器）を置きました。輪のすきまに小さな火花が飛べば、電磁波が届いた証拠です。金属板で反射させると、定常波ができます。</p>',
    measure: '<ol><li>振動数を決めたら変えずに、受信器を金属板から少しずつ遠ざける</li><li>火花が消える位置（節）を見つけるたびに記録する</li><li>グラフで、位置と火花の明るさの関係を見る</li></ol>',
    analyze: '<p>となりあう節の間隔は半波長です。波長 λ を求め、振動数 f との積 fλ を計算すると、電磁波の速さがわかります。</p>',
    conclude: '<p>ヘルツは 1887〜1888 年の実験で電磁波をつくり出し、反射・屈折・偏りなど光と同じ性質をもつこと、その速さが光の速さと同じくらいであることを確かめました。光も電磁波の一種だとわかり、のちの無線通信につながりました。振動数の単位ヘルツ〔Hz〕は、彼の名前にちなんでいます。</p>',
  },
  result: rows => {
    if (rows.length < 2) return '<p class="note">節の位置を2つ以上記録すると、波長と速さを計算します。</p>';
    const xs = rows.map(r => r.x).sort((a, b) => a - b);
    let sp = 0; for (let i = 1; i < xs.length; i++) sp += xs[i] - xs[i - 1]; sp /= xs.length - 1;
    const f = rows[rows.length - 1].f * 1e6;
    if (!(sp > 0.01)) return '<p class="note">ちがう位置にある節を記録すると、波長と速さを計算します。</p>';
    return `<p>節の間隔 ${fmt(sp, 3)} m → 波長 ${fmt(2 * sp, 3)} m</p><p>速さ fλ ＝ <b>${fmt(f * 2 * sp, 3)}</b> m/s</p>`;
  },
});

/* ---------- H-17 レントゲンの X 線 ---------- */
const XMU = { tissue: 0.02, bone: 0.06, paper: 0.012, wood: 0.009, al: 0.1, pb: 9, gold: 30 };
function h17T(mat, x, V) { return Math.exp(-XMU[mat] * Math.pow(50 / V, 2.5) * x); }
function capD(u, v, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((u - a[0]) * dx + (v - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
  return Math.hypot(u - a[0] - dx * t, v - a[1] - dy * t);
}
const HAND = {
  fingers: [[0.335, 0.58, 0.29, 0.22], [0.435, 0.55, 0.415, 0.11], [0.535, 0.55, 0.545, 0.08], [0.63, 0.58, 0.665, 0.15]],
  thumb: [0.67, 0.76, 0.85, 0.5],
};
/* 手の模型の各点での厚さ〔mm〕：肉・骨・金 */
function h17Hand(u, v) {
  let flesh = 0, bone = 0, gold = 0;
  const cap = (a, b, r, mm) => { const d = capD(u, v, a, b); return d < r ? mm * Math.sqrt(1 - sq(d / r)) : 0; };
  const pe = Math.pow(Math.abs((u - 0.49) / 0.2), 4) + Math.pow(Math.abs((v - 0.71) / 0.17), 4);
  if (pe < 1) flesh = Math.max(flesh, 26 * Math.pow(1 - pe, 0.25));
  flesh = Math.max(flesh, cap([0.49, 0.84], [0.49, 1.1], 0.13, 32));
  /* 指は先へ行くほど細く、骨（指骨）は両端がふくらんだ形にする */
  const taper = (a, b, r0, r1, mm) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((u - a[0]) * dx + (v - a[1]) * dy) / (dx * dx + dy * dy), 0, 1), d = Math.hypot(u - a[0] - dx * t, v - a[1] - dy * t), r = lerp(r0, r1, t); return d < r ? mm * Math.sqrt(1 - sq(d / r)) : 0; };
  const knob = (c, r, mm) => { const d = Math.hypot(u - c[0], v - c[1]); return d < r ? mm * Math.sqrt(1 - sq(d / r)) : 0; };
  for (const [bu, bv, tu, tv] of HAND.fingers) {
    flesh = Math.max(flesh, taper([bu, bv], [tu, tv], 0.047, 0.033, 16));
    const L = [0, 0.46, 0.76, 1], pt = t => [bu + (tu - bu) * t, bv + (tv - bv) * t];
    for (let i = 0; i < 3; i++) { const w = lerp(0.017, 0.012, L[i]); bone = Math.max(bone, taper(pt(L[i] + 0.03), pt(L[i + 1] - 0.035), w, w * 0.8, 9), knob(pt(L[i] + 0.035), w * 1.35, 9.5), i < 2 ? knob(pt(L[i + 1] - 0.04), w * 1.25, 9.5) : 0); }
    bone = Math.max(bone, taper([bu + (0.49 - bu) * 0.35, 0.86], [bu, bv + 0.025], 0.014, 0.016, 9), knob([bu, bv + 0.02], 0.022, 10));
  }
  const [b0, b1, t0, t1] = HAND.thumb, tp = t => [b0 + (t0 - b0) * t, b1 + (t1 - b1) * t];
  flesh = Math.max(flesh, cap(tp(0), tp(1), 0.05, 20));
  bone = Math.max(bone, cap(tp(0.05), tp(0.5), 0.018, 10), cap(tp(0.56), tp(0.95), 0.017, 9), cap([0.58, 0.86], tp(0.02), 0.016, 9));
  const ce = sq((u - 0.49) / 0.12) + sq((v - 0.88) / 0.04);
  if (ce < 1) bone = Math.max(bone, 12 * Math.sqrt(1 - ce));
  bone = Math.max(bone, cap([0.43, 0.93], [0.43, 1.1], 0.032, 14), cap([0.56, 0.93], [0.56, 1.1], 0.03, 13));
  const [bu, bv, tu, tv] = HAND.fingers[1], fl = Math.hypot(tu - bu, tv - bv), ax = (tu - bu) / fl, ay = (tv - bv) / fl;
  const along = (u - bu) * ax + (v - bv) * ay, lat = Math.abs(-(u - bu) * ay + (v - bv) * ax);
  if (Math.abs(along - fl * 0.27) < 0.013 && lat < 0.05) gold = lat > 0.035 ? 4 : 1.2;
  return { flesh, bone, gold };
}
const H17 = { key: '', cv: null };
function h17Image(p) {
  const key = `${p.obj}|${p.x}|${p.V}`;
  if (H17.key === key && H17.cv) return H17.cv;
  const n = 260, cv = H17.cv || (H17.cv = document.createElement('canvas'));
  cv.width = n; cv.height = n;
  const cg = cv.getContext('2d'), img = cg.createImageData(n, n), f = Math.pow(50 / p.V, 2.5);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, v = (j + 0.5) / n;
    let T;
    if (p.obj === 'hand') { const hd = h17Hand(u, v); T = Math.exp(-(XMU.tissue * hd.flesh + XMU.bone * hd.bone + XMU.gold * hd.gold) * f); }
    else T = (u > 0.22 && u < 0.78 && v > 0.14 && v < 0.86) ? h17T(p.obj, p.x, p.V) : 1;
    /* 蛍光板の黄緑の光：周辺は少し暗く、細かいざらつきを入れる */
    const vig = 1 - 0.35 * Math.pow(Math.hypot(u - 0.5, v - 0.5) / 0.72, 2), grain = 1 + 0.05 * (Math.sin(i * 12.9898 + j * 78.233) * 43758.5453 % 1);
    const k = (j * n + i) * 4, b = clamp((0.04 + 0.96 * Math.pow(T, 0.85)) * vig * grain, 0, 1);
    img.data[k] = 10 + 150 * b; img.data[k + 1] = 18 + 232 * b; img.data[k + 2] = 14 + 120 * b; img.data[k + 3] = 255;
  }
  cg.putImageData(img, 0, 0);
  H17.key = key;
  return cv;
}
const H_XRAY = defineSim({
  id: 'H-xray', title: 'レントゲンの X 線', speeds: [1], tools: [],
  params: [
    { key: 'obj', label: '間に置く物', type: 'select', value: 'hand', options: [{ label: '手の模型（指輪つき）', value: 'hand' }, { label: '本（紙）', value: 'paper' }, { label: '木の板', value: 'wood' }, { label: 'アルミニウムの板', value: 'al' }, { label: '鉛の板', value: 'pb' }] },
    { key: 'x', label: '板の厚さ', sym: 'x', unit: 'mm', min: 0.5, max: 40, step: 0.5, value: 10, show: p => p.obj !== 'hand' },
    { key: 'V', label: '管にかける電圧', sym: 'V', unit: 'kV', min: 20, max: 100, step: 1, value: 50 },
  ],
  init() { return {}; },
  update() {},
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h, ty = Hh / 2, tx = 16;
    const sw = Math.min(W * 0.44, Hh * 0.78), sx = W - sw - 18, sy = ty - sw / 2;
    for (let k = -3; k <= 3; k++) D.line(g, tx + 92, ty, sx, ty + k * sw / 7, rgba(C('q-mom'), 0.3), 1, [4, 4]);
    /* 放電管（クルックス管）を黒い紙で包んだもの。両はしに電極の端子 */
    /* 誘導コイル（ルームコルフ・コイル）：木の台に、銅線を巻いた筒。両はしの端子から放電管へ */
    const icY = ty + 46;
    kMetal(g, tx - 4, icY + 22, 100, 10, Theme.dark ? '#6e4f33' : '#a0703f', { r: 2 });
    { const cg = g.createLinearGradient(0, icY, 0, icY + 22); cg.addColorStop(0, '#d89a5a'); cg.addColorStop(1, '#8a5a2e'); g.save(); g.fillStyle = cg; rrPath(g, tx + 8, icY, 76, 22, 9); g.fill(); g.restore();
      for (let i = 0; i < 10; i++) D.line(g, tx + 12 + i * 7, icY + 1, tx + 12 + i * 7, icY + 21, 'rgba(90,58,26,0.45)', 1); }
    kMetal(g, tx + 2, icY - 6, 8, 10, '#c9a24a', { r: 1 }); kMetal(g, tx + 82, icY - 6, 8, 10, '#c9a24a', { r: 1 });
    kWire(g, [[tx + 6, icY - 6], [tx + 6, ty + 18], [tx + 4, ty]], '#7a5a30', 1.4);
    kWire(g, [[tx + 86, icY - 6], [tx + 86, ty + 18], [tx + 88, ty]], '#7a5a30', 1.4);
    /* 放電管（ヒットルフ管、洋なしの形）を黒い紙で包んだもの */
    g.save(); g.beginPath();
    g.moveTo(tx + 6, ty - 8); g.bezierCurveTo(tx + 20, ty - 14, tx + 40, ty - 32, tx + 66, ty - 30); g.bezierCurveTo(tx + 92, ty - 28, tx + 92, ty + 28, tx + 66, ty + 30); g.bezierCurveTo(tx + 40, ty + 32, tx + 20, ty + 14, tx + 6, ty + 8); g.closePath();
    const pg = g.createLinearGradient(0, ty - 30, 0, ty + 30); pg.addColorStop(0, '#3a3f45'); pg.addColorStop(0.45, '#15181b'); pg.addColorStop(1, '#262a2e'); g.fillStyle = pg; g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1; for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(tx + 44 + k * 10, ty - 24); g.lineTo(tx + 48 + k * 10, ty + 24); g.stroke(); } g.restore();
    kMetal(g, tx, ty - 4, 8, 8, '#9aa3ab'); kMetal(g, tx + 84, ty - 4, 8, 8, '#9aa3ab');
    kLabel(g, '黒い紙で包んだ放電管', tx, ty - 44, { size: 11 });
    kLabel(g, `誘導コイル ${p.V} kV`, tx, icY + 50, { size: 11 });
    if (p.obj !== 'hand') {
      const bx = (tx + 92 + sx) / 2, bh = sw * 0.5, bw = Math.max(3, Math.min(40, p.x * 1.2));
      const mc = { paper: '#e8e2d0', wood: '#b88a52', al: '#b9c3c9', pb: '#5d6266' }[p.obj];
      D.rect(g, bx - bw / 2, ty - bh / 2, bw, bh, mc, C('ink'), 1);
      D.text(g, { paper: '本', wood: '木の板', al: 'アルミニウム', pb: '鉛' }[p.obj], bx, ty - bh / 2 - 8, { size: 11, align: 'center', color: C('ink-2') });
    }
    const img = h17Image(p);
    g.save(); g.imageSmoothingEnabled = true; g.drawImage(img, sx, sy, sw, sw); g.restore();
    D.rect(g, sx, sy, sw, sw, null, C('ink'), 1.5);
    D.text(g, '蛍光板（白金シアン化バリウム）', sx, sy - 8, { size: 11, color: C('ink-2') });
    if (p.obj !== 'hand') D.text(g, `通りぬけた割合 ${fmt(h17T(p.obj, p.x, p.V) * 100, 3)} %`, sx, sy + sw + 22, { size: 13, weight: 700 });
    else D.text(g, '明るい所ほど X 線が多く届いている', sx, sy + sw + 20, { size: 11, color: C('ink-2') });
  },
  readouts(s, p) {
    if (p.obj === 'hand') return [
      { label: '肉の部分を通りぬける割合', v: h17T('tissue', 26, p.V) * 100, unit: '%', sig: 3 },
      { label: '骨のある部分', v: h17T('tissue', 26, p.V) * h17T('bone', 12, p.V) * 100, unit: '%', sig: 3 },
      Object.assign({ label: '金の指輪', v: h17T('gold', 2, p.V) * 100, unit: '%', sig: 2 }, h17T('gold', 2, p.V) < 1e-4 ? { text: '0.01 未満' } : {}),
    ];
    return [{ label: '通りぬけた割合', v: h17T(p.obj, p.x, p.V) * 100, unit: '%', sig: 3 }];
  },
  readNote: '電圧を高くすると、X 線は物を通りぬけやすくなります（「硬い」X 線）。',
  series: [],
});
defineHistory({
  id: 'H-17', sim: H_XRAY, minRows: 3,
  columns: [
    { key: 'obj', label: '置いた物', get: (s, p) => ({ hand: '手の模型', paper: '紙', wood: '木', al: 'アルミニウム', pb: '鉛' }[p.obj]) },
    { key: 'x', label: '厚さ', sym: 'x', unit: 'mm', get: (s, p) => (p.obj === 'hand' ? NaN : p.x), digits: 1 },
    { key: 'T', label: '通りぬけた割合', unit: '%', get: (s, p) => (p.obj === 'hand' ? NaN : h17T(p.obj, p.x, p.V) * 100), sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'x', y: 'T', fit: 'none' } },
  steps: {
    q: '<p>陰極線の実験をしていたとき、黒い紙で包んだ放電管から離れた所にある蛍光板が光りました。管から、目に見えない何かが出ているのでしょうか。</p>',
    apparatus: '<p>レントゲンは、黒い紙で覆った放電管の近くに置いた白金シアン化バリウムの蛍光板が光ることに気づきました。間にいろいろな物を置いて、光り方の変化を調べました。</p>',
    measure: '<ol><li>手の模型を置いて、蛍光板に映る影を見る</li><li>紙・木・アルミニウム・鉛の板を置き、厚さを変えて、通りぬける割合を記録する</li><li>管の電圧を変えるとどうなるか確かめる</li></ol>',
    analyze: '<p>物によって、また厚さによって、通りぬける割合が大きく違います。同じ物では、厚さが一定量ふえるごとに、通りぬける割合が一定の比率で減っていくでしょうか。</p>',
    conclude: '<p>この目に見えない放射線は、紙や木は通りぬけ、骨や金属ではさえぎられました。正体がわからないため、レントゲンは「X 線」と名づけました。1895 年 11 月の発見です。12 月には妻ベルタの手（指輪をはめた）の X 線写真を撮り、X 線はすぐに医療に使われるようになりました。レントゲンは 1901 年、第1回のノーベル物理学賞を受けました。</p>',
  },
  result: () => '',
});

/* ---------- H-23 コンプトン散乱 ---------- */
const H_COMP = defineSim({
  id: 'H-compton', title: 'コンプトン散乱', speeds: [1], tools: [],
  params: [{ key: 'phi', label: '散乱角', sym: 'φ', unit: '°', min: 0, max: 180, step: 1, value: 90 }],
  init() { return { err: 0 }; },
  update(s) { s.err = lerp(s.err, gaussRand() * 0.04, 0.02); },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h, cx = W * 0.27, cy = Hh * 0.46, R = Math.min(W * 0.2, Hh * 0.32), ph = p.phi * DEG;
    D.line(g, 12, cy, cx - 16, cy, C('q-mom'), 2.5); D.text(g, '入射 X 線', 12, cy - 24, { size: 11, color: C('q-mom') }); D.text(g, '71 pm', 12, cy - 10, { size: 11, color: C('q-mom') });
    D.rect(g, cx - 14, cy - 20, 28, 40, C('ink-3'), C('ink'), 1.2); D.text(g, '黒鉛', cx, cy + 36, { size: 11, align: 'center', color: C('ink-2') });
    D.arrow(g, cx, cy, cx + R * Math.cos(ph), cy - R * Math.sin(ph), C('q-mom'), 2);
    const tx = cx + R * Math.cos(ph), ty = cy - R * Math.sin(ph);
    D.text(g, '散乱した X 線', Math.cos(ph) < -0.3 ? Math.max(4, tx - 80) : tx + 6, ty - 8, { size: 11, color: C('q-mom'), bg: rgba(C('sheet'), 0.8) });
    const l0 = 70.9, l1 = l0 + 2.426 * (1 - Math.cos(ph));
    const ex = 1 / l0 - Math.cos(ph) / l1, ey = -Math.sin(ph) / l1, ea = Math.atan2(ey, ex);
    if (p.phi > 0) { D.arrow(g, cx, cy, cx + R * 0.7 * Math.cos(ea), cy - R * 0.7 * Math.sin(ea), C('q-neg'), 2); D.text(g, 'はね飛ばされた電子', cx + R * 0.7 * Math.cos(ea), cy - R * 0.7 * Math.sin(ea) + 18, { size: 11, align: 'center', color: C('q-neg'), bg: rgba(C('sheet'), 0.8) }); }
    g.save(); g.strokeStyle = C('ink-2'); g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, 34, -ph, 0); g.stroke(); g.restore();
    D.sym(g, 'φ', cx + 42 * Math.cos(ph / 2), cy - 42 * Math.sin(ph / 2) + 4, { size: 14 });
    const gx0 = Math.max(W * 0.56, cx + R + 40), gx1 = W - 16, gy0 = Hh - 46, gy1 = 40, X = l => gx0 + (gx1 - gx0) * (l - 68) / 10;
    D.rect(g, gx0, gy1, gx1 - gx0, gy0 - gy1, C('sheet'), C('rule'));
    for (let l = 68; l <= 78; l += 2) { D.line(g, X(l), gy0, X(l), gy1, C('grid')); D.text(g, `${l}`, X(l), gy0 + 14, { size: 10.5, align: 'center', color: C('ink-2') }); }
    D.text(g, '波長〔pm〕', gx1, gy0 + 30, { size: 11, align: 'right', color: C('ink-2') });
    D.text(g, `角度 ${p.phi}° の向きに散乱した X 線の強さ`, gx0, gy1 - 10, { size: 11, color: C('ink-2') });
    g.save(); g.strokeStyle = C('q-mom'); g.lineWidth = 1.8; g.beginPath();
    for (let i = 0; i <= 300; i++) { const l = 68 + 10 * i / 300, v = 0.5 * Math.exp(-sq((l - l0) / 0.32)) + 0.85 * Math.exp(-sq((l - l1 - s.err) / 0.42)) + 0.03; const Y = gy0 - (gy0 - gy1) * Math.min(1, v); if (i) g.lineTo(X(l), Y); else g.moveTo(X(l), Y); }
    g.stroke(); g.restore();
    D.line(g, X(l0), gy1, X(l0), gy0, C('ink-3'), 1, [3, 3]);
    D.text(g, '元の波長', X(l0) - 4, gy1 + 14, { size: 10.5, align: 'right', color: C('ink-2') });
  },
  readouts(s, p) {
    const dl = 2.426 * (1 - Math.cos(p.phi * DEG));
    return [{ label: '散乱した X 線の波長', sym: 'λ′', v: 70.9 + dl + s.err, unit: 'pm', digits: 2 }, { label: '波長の変化', sym: 'Δλ', v: dl + s.err, unit: 'pm', digits: 2 }];
  },
  readNote: '1 pm（ピコメートル）は 10⁻¹² m。山が2つあるのは、原子に強く結びついた電子で散乱された X 線は、波長がほとんど変わらないためです。',
  series: [],
});
defineHistory({
  id: 'H-23', sim: H_COMP, minRows: 4,
  columns: [
    { key: 'phi', label: '散乱角', sym: 'φ', unit: '°', get: (s, p) => p.phi, digits: 0 },
    { key: 'oc', label: '1 − cos φ', get: (s, p) => 1 - Math.cos(p.phi * DEG), sig: 3 },
    { key: 'dl', label: '波長の変化', sym: 'Δλ', unit: 'pm', get: (s, p) => 2.426 * (1 - Math.cos(p.phi * DEG)) + s.err, sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'oc', y: 'dl', fit: 'prop' } },
  steps: {
    q: '<p>アインシュタインは、光が hν のエネルギーをもつ粒（光子）だと考えました。もしそうなら、光子は運動量ももち、電子とぶつかってはね返るはずです。</p>',
    apparatus: '<p>モリブデンから出る X 線（波長 71 pm）を黒鉛に当て、いろいろな角度に散乱した X 線の波長を、結晶を使った分光器で測ります。</p>',
    measure: '<ol><li>散乱角 φ を決め、散乱した X 線のスペクトルを見る</li><li>右にずれた山の波長の変化 Δλ を記録</li><li>角度を 30°, 60°, 90°, 120°, 150° などに変えてくり返す</li></ol>',
    analyze: '<p>光子と電子の衝突として、エネルギーと運動量の保存を考えると Δλ ＝ (h／mc)(1 − cos φ) となります。Δλ と 1 − cos φ のグラフの傾きが h／mc です。電子の質量 m ＝ 9.11×10⁻³¹ kg、c ＝ 3.00×10⁸ m/s から h を求めましょう。</p>',
    conclude: '<p>散乱した X 線の波長は、角度が大きいほど長くなり、その変化は 1 − cos φ に比例しました。X 線が運動量 h/λ をもつ粒子のようにふるまい、電子をはね飛ばしていることを示す結果です。コンプトンは 1923 年にこれを発表し、1927 年にノーベル物理学賞を受けました。</p>',
  },
  result: (rows, fit) => (fit ? `<p>傾き ${fmt(fit.a, 3)} pm</p><p>h ＝ <b>${fmt(fit.a * 1e-12 * 9.109e-31 * 2.998e8, 3)}</b> J·s</p>` : ''),
});

/* ---------- H-24 デビッソン・ジャーマーの実験 ---------- */
function h24Peak(V) { const lam = 1.2264 / Math.sqrt(V); return lam / 0.215 <= 1 ? Math.asin(lam / 0.215) / DEG : NaN; }
function h24I(V, a) {
  const bg = 0.38 * Math.cos(a * DEG * 0.9) + 0.1, pk = h24Peak(V), A = 0.5 * Math.exp(-sq((V - 54) / 12)) + 0.07;
  return Math.min(1, Number.isFinite(pk) ? bg + A * Math.exp(-sq((a - pk) / 5.5)) : bg);
}
const H_DG = defineSim({
  id: 'H-dg', title: 'デビッソン・ジャーマーの実験', speeds: [1], tools: [],
  params: [
    { key: 'V', label: '電子の加速電圧', sym: 'V', unit: 'V', min: 20, max: 100, step: 1, value: 54 },
    { key: 'phi', label: '検出器の角度', sym: 'φ', unit: '°', min: 0, max: 90, step: 0.5, value: 30 },
  ],
  graph: { x: 'phi', y: 'I' },
  init() { return {}; },
  update() {},
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h, R = Math.min(W * 0.5, Hh * 0.72), cx = Math.max(W * 0.45, R + 30), cy = Hh * 0.86;
    D.rect(g, cx - 50, cy, 100, 12, C('q-mag'), C('ink'), 1.2); D.text(g, 'ニッケルの結晶', cx + 56, cy + 11, { size: 11, color: C('ink-2') });
    g.save(); g.strokeStyle = rgba(C('ink-3'), 0.6); g.lineWidth = 1;
    for (const rr of [0.25, 0.5, 0.75, 1]) { g.beginPath(); g.arc(cx, cy, R * rr, Math.PI, Math.PI * 1.5); g.stroke(); }
    g.restore();
    for (let a = 0; a <= 90; a += 15) { const rad = (90 + a) * DEG; D.line(g, cx, cy, cx + R * Math.cos(rad), cy - R * Math.sin(rad), rgba(C('ink-3'), 0.5)); D.text(g, `${a}°`, cx + (R + 14) * Math.cos(rad), cy - (R + 14) * Math.sin(rad) + 4, { size: 10, align: 'center', color: C('ink-2') }); }
    D.line(g, cx, cy - R * 0.92, cx, cy, C('q-neg'), 2.5); D.rect(g, cx - 9, cy - R * 0.98, 18, 16, C('ink-2'));
    D.text(g, '電子銃', cx + 14, cy - R * 0.93, { size: 11, color: C('ink-2') });
    g.save(); g.strokeStyle = C('q-neg'); g.lineWidth = 2; g.fillStyle = rgba(C('q-neg'), 0.12); g.beginPath();
    for (let a = 0; a <= 90; a += 0.5) { const I = h24I(p.V, a), rad = (90 + a) * DEG, rr = R * 0.95 * I; const X = cx + rr * Math.cos(rad), Y = cy - rr * Math.sin(rad); if (a) g.lineTo(X, Y); else g.moveTo(X, Y); }
    g.lineTo(cx, cy); g.closePath(); g.fill(); g.stroke(); g.restore();
    const rad = (90 + p.phi) * DEG, dx = cx + R * Math.cos(rad), dy = cy - R * Math.sin(rad);
    D.line(g, cx, cy, dx, dy, C('q-force'), 1.5, [4, 4]); D.rect(g, dx - 8, dy - 8, 16, 16, C('q-force'));
    D.text(g, '検出器', cx + (R - 26) * Math.cos(rad), cy - (R - 26) * Math.sin(rad) + 4, { size: 11, align: 'center', color: C('q-force'), bg: rgba(C('sheet'), 0.85) });
    D.text(g, '青い曲線：はね返った電子の数（中心からの距離）', 12, 22, { size: 11.5, color: C('ink-2') });
  },
  readouts(s, p) { return [{ label: '検出器に届く電子の数（相対値）', v: h24I(p.V, p.phi) * 100, digits: 0 }, { label: '電子のド・ブロイ波長', sym: 'λ', v: 1.2264 / Math.sqrt(p.V), unit: 'nm', sig: 3 }]; },
  readNote: '結晶の表面に並ぶ原子の列の間隔は d ＝ 0.215 nm です。',
  series: [{ key: 'phi', label: '検出器の角度', sym: 'φ', unit: '°', get: (s, p) => p.phi }, { key: 'I', label: '電子の数', sym: 'N', unit: '', get: (s, p) => h24I(p.V, p.phi) * 100 }],
});
defineHistory({
  id: 'H-24', sim: H_DG, minRows: 3,
  columns: [
    { key: 'V', label: '加速電圧', sym: 'V', unit: 'V', get: (s, p) => p.V, digits: 0 },
    { key: 'phi', label: '電子が多く来た角度', sym: 'φ', unit: '°', get: (s, p) => p.phi, digits: 1 },
    { key: 'le', label: '回折から求めた波長 d sin φ', unit: 'nm', calc: r => 0.215 * Math.sin(r.phi * DEG), sig: 3 },
    { key: 'lt', label: 'ド・ブロイ波長 h／√(2meV)', unit: 'nm', calc: r => 1.2264 / Math.sqrt(r.V), sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'lt', y: 'le', fit: 'prop' } },
  steps: {
    q: '<p>ド・ブロイは 1924 年、電子のような粒子も波の性質をもち、その波長は λ ＝ h／p だと考えました。本当に電子は回折するのでしょうか。</p>',
    apparatus: '<p>真空の容器の中で、加速した電子をニッケルの結晶に垂直に当て、いろいろな角度にはね返った電子の数を検出器で数えます。</p>',
    measure: '<ol><li>加速電圧を 54 V にして検出器を動かし、電子の数が最も多くなる角度を探して記録</li><li>電圧を変えて、電子が多く来る角度がどう変わるか調べ、記録する</li></ol>',
    analyze: '<p>結晶の表面の原子の列（間隔 d ＝ 0.215 nm）からはね返った波が強め合う条件は d sin φ ＝ λ です。測った角度から求めた波長と、ド・ブロイの式から計算した波長を比べます。</p>',
    conclude: '<p>54 V では約 50° の向きに電子が強くはね返され、その波長はド・ブロイの式の値とよく一致しました。電子が波として回折したのです。デビッソンとジャーマーは 1927 年にこれを発表しました。きっかけは 1925 年、装置の事故で表面が酸化したニッケルを加熱したところ、大きな結晶ができたことでした。同じころ G.P. トムソンも、薄い膜を通した電子線の回折を観察しました。デビッソンとトムソンは 1937 年にノーベル物理学賞を受けました。</p>',
  },
  result: rows => (rows.length ? `<p>最後の記録：回折から ${fmt(rows[rows.length - 1].le, 3)} nm、ド・ブロイの式から ${fmt(rows[rows.length - 1].lt, 3)} nm</p>` : ''),
});

