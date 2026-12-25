'use strict';
/* ============================================================
   歴史的実験
   ============================================================ */

/* ---------- H-01 ガリレイの斜面 ---------- */
const H_GALILEO = defineSim({
  id: 'H-galileo', title: 'ガリレイの斜面',
  autoPlay: false, dt: 1 / 240, tools: ['ruler'],
  params: [
    { key: 'th', label: '斜面の傾き', sym: 'θ', unit: '°', min: 1, max: 12, step: 0.5, value: 3, reset: true },
    { key: 'd', label: '止め木の位置（上端からの距離）', sym: 'd', unit: 'm', min: 0.5, max: 5, step: 0.1, value: 2, reset: true },
    { key: 'err', label: '水時計の読みにばらつきを入れる', type: 'check', value: true },
    { key: 'marks', label: '1 秒ごとの球の位置', type: 'check', value: false, group: '表示' },
  ],
  actions: [{ label: '球を放す', primary: true, play: true, run: (s, p, r) => { r.reset(); r.s.go = true; } }],
  init() { return { x: 0, v: 0, go: false, w: 0, wGate: NaN, rang: 0, marks: [], next: 1, flow: true }; },
  update(s, p, dt) {
    if (!s.go) return 'pause';
    const a = (5 / 7) * 9.8 * Math.sin(p.th * DEG);
    s.x += s.v * dt + 0.5 * a * dt * dt; s.v += a * dt;
    if (s.flow) s.w += 25 * dt;
    if (s.t + dt >= s.next) { s.marks.push(s.x); s.next += 1; }
    if (!s.rang && s.x >= p.d) { s.x = p.d; s.v = 0; s.rang = s.t + dt; s.flow = false; s.wGate = s.w * (p.err ? 1 + 0.012 * gaussRand() : 1); }
    if (s.rang) { s.x = p.d; s.v = 0; if (s.t - s.rang > 0.8) return 'pause'; }
    if (s.x >= 5.2) { s.x = 5.2; return 'pause'; }
  },
  draw(g, s, p, st) {
    /* 下に斜面、右上に水時計（水そうと天びん） */
    const W = st.w, H = st.h, narrow = W < 560;
    st.fit(-0.3, 6.3, -0.5, -0.5 + 6.6 * (H - 36) / (W - 32), { l: 16, r: 16, t: 16, b: 20 });   // 斜面を下に置く
    st.paper(); st.cellNote();
    const th = p.th * DEG, L = 5.3, ux = Math.cos(th), uy = Math.sin(th);
    const top = [0, L * uy + 0.25], end = [L * ux, 0.25];
    kFloor(g, st.X(-0.3), st.Y(0), st.X(6.3));
    /* 板（木）と溝 */
    D.poly(g, [[st.X(top[0]), st.Y(top[1])], [st.X(end[0]), st.Y(end[1])], [st.X(end[0]), st.Y(0)], [st.X(0), st.Y(0)]], C('ink'), 1.4, true, '#c9a06b');
    D.line(g, st.X(top[0]), st.Y(top[1]) + 3, st.X(end[0]), st.Y(end[1]) + 3, rgba('#6b4a2a', 0.7), 2);
    for (let k = 0; k <= 5; k++) { const px = top[0] + ux * k, py = top[1] - uy * k, X = st.X(px), Y = st.Y(py);
      D.line(g, X, Y + 1, X, Y + 9, '#5a3d24', 1.2); D.text(g, `${k} m`, X, Y + 22, { size: 10.5, align: 'center', color: '#4a3220' }); }
    /* 止め木（球が当たると音がする。その音で水を止める） */
    const bpx = top[0] + ux * p.d, bpy = top[1] - uy * p.d, BX = st.X(bpx), BY = st.Y(bpy), ring = s.rang && s.t - s.rang < 0.5;
    g.save(); g.translate(BX, BY); g.rotate(th); kMetal(g, 7, -18, 10, 18, '#7a5230', { vert: true, r: 1 }); g.restore();
    if (ring) { g.save(); g.strokeStyle = rgba('#ffb020', 0.8 * (1 - (s.t - s.rang) / 0.5)); g.lineWidth = 2; for (const rr of [10, 18]) { g.beginPath(); g.arc(BX + 4, BY - 10, rr + (s.t - s.rang) * 30, -Math.PI * 0.8, -Math.PI * 0.2); g.stroke(); } g.restore(); }
    kLabel(g, '止め木', BX + 14, BY - 26, { size: 11 });
    if (p.marks) for (const m of s.marks) { const px = top[0] + ux * m, py = top[1] - uy * m; D.circle(g, st.X(px), st.Y(py) - 8, 4, null, C('q-vel'), 1.4); }
    const r = 7, bx = st.X(top[0] + ux * s.x), by = st.Y(top[1] - uy * s.x) - r;
    kBall(g, bx, by, r, '#b08d57');
    /* 水時計：高い所の大きな水おけ → 細い管 → 小さなコップ。たまった水を天びんで量る */
    const sc = narrow ? 0.78 : 1, wx = W - 170 * sc - 6, wy = 20;
    const pw = 84 * sc, ph = 64 * sc;
    kMetal(g, wx - 8 * sc, wy + ph, 6 * sc, 130 * sc, '#8a6a48', { vert: true, r: 1 });
    kMetal(g, wx - 8 * sc, wy + ph - 4, pw * 0.6, 6 * sc, '#8a6a48', { r: 1 });
    g.save(); const pg = g.createLinearGradient(wx, 0, wx + pw, 0); pg.addColorStop(0, '#6e4a2e'); pg.addColorStop(0.4, '#b88a57'); pg.addColorStop(1, '#5e3d24');
    g.fillStyle = pg; g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx + pw, wy); g.lineTo(wx + pw - 6 * sc, wy + ph); g.lineTo(wx + 6 * sc, wy + ph); g.closePath(); g.fill(); g.restore();
    for (const yy of [0.25, 0.75]) D.line(g, wx + 2 * sc, wy + ph * yy, wx + pw - 2 * sc, wy + ph * yy, '#3a3f45', 2);
    g.save(); g.fillStyle = rgba(C('water'), 0.8); g.beginPath(); g.ellipse(wx + pw / 2, wy + 3, pw / 2 - 2, 5 * sc, 0, 0, TAU); g.fill(); g.restore();
    const px0 = wx + pw / 2, py0 = wy + ph;
    kMetal(g, px0 - 2, py0, 4, 14 * sc, '#8a939b', { vert: true });
    if (s.flow && s.go) D.line(g, px0, py0 + 14 * sc, px0, py0 + 72 * sc, C('water'), 2);
    /* 天びん（左の皿にコップ、右の皿に分銅） */
    const arm = 46 * sc, bcx = px0 + arm, bTop = py0 + 70 * sc, tilt = clamp(((Number.isFinite(s.wGate) ? s.wGate : s.w) - 60) / 300, -0.12, 0.12);
    kMetal(g, bcx - 3, bTop, 6, 70 * sc, '#9a8450', { vert: true, r: 1 });
    kMetal(g, bcx - 22 * sc, bTop + 70 * sc, 44 * sc, 6, '#7a6a40', { r: 2 });
    const lx = bcx - arm * Math.cos(tilt), ly = bTop + arm * Math.sin(tilt), rx = bcx + arm * Math.cos(tilt), ry = bTop - arm * Math.sin(tilt);
    D.line(g, lx, ly, rx, ry, '#9a8450', 3); D.circle(g, bcx, bTop, 3, '#c9a24a');
    for (const [x, y] of [[lx, ly], [rx, ry]]) { D.line(g, x, y, x - 12 * sc, y + 24 * sc, C('ink-3'), 0.8); D.line(g, x, y, x + 12 * sc, y + 24 * sc, C('ink-3'), 0.8); kMetal(g, x - 16 * sc, y + 24 * sc, 32 * sc, 4, '#9aa3ab', { r: 2 }); }
    const cupX = lx - 9 * sc, cupY = ly + 24 * sc - 22 * sc;
    kGlass(g, cupX, cupY, 18 * sc, 22 * sc, 3);
    const fill = Math.min(20 * sc, s.w / 10 * sc);
    D.rect(g, cupX + 2, cupY + 21 * sc - fill, 14 * sc, fill, rgba(C('water'), 0.8));
    for (let k = 0; k < 3; k++) kMetal(g, rx - 6 * sc + k * 2, ry + 24 * sc - 7 * sc - k * 6 * sc, 12 * sc - k * 4, 6 * sc, '#c9a24a', { r: 1 });
    kLabel(g, '水時計', px0, wy - 6, { size: 11, align: 'center' });
    D.text(g, `${fmtFix(Number.isFinite(s.wGate) ? s.wGate : s.w, 1)} g`, bcx, bTop + 96 * sc, { size: 16, weight: 800, align: 'center', color: C('q-vel') });
    D.text(g, 'たまった水の重さ', bcx, bTop + 112 * sc, { size: 11, align: 'center', color: C('ink-2') });
  },
  readouts(s, p) {
    return [
      { label: '止め木の位置', sym: 'd', v: p.d, unit: 'm', digits: 2 },
      { label: '止め木に当たるまでにたまった水', sym: 'w', v: s.wGate, unit: 'g', digits: 1 },
      { label: '球の位置', sym: 'x', v: s.x, unit: 'm', digits: 2 },
    ];
  },
  readNote: '水は1秒間におよそ 25 g の割合でたまります。水の重さは時間に比例します。',
  series: [{ key: 'x', label: '球の位置', sym: 'x', unit: 'm', get: s => s.x }],
});

/* ---------- H-12 ジュールの羽根車 ---------- */
const H_JOULE = defineSim({
  id: 'H-joule', title: 'ジュールの実験',
  dt: 1 / 120, speeds: [1, 2, 5, 10], tools: [],
  params: [
    { key: 'M', label: 'おもり1個の質量（2個使う）', sym: 'M', unit: 'kg', min: 5, max: 20, step: 0.5, value: 13, reset: true },
    { key: 'hh', label: 'おもりが落ちる高さ', sym: 'h', unit: 'm', min: 0.5, max: 2, step: 0.1, value: 1.6, reset: true },
    { key: 'mw', label: '水の質量', sym: 'm', unit: 'kg', min: 2, max: 8, step: 0.5, value: 6, reset: true },
    { key: 'loss', label: '容器から少しずつ熱が逃げる', type: 'check', value: false },
  ],
  actions: [{ label: 'おもりを落とす', primary: true, run: (s, p, r) => { if (!s.fall) { s.fall = true; s.y = p.hh; r.setPlaying(true); } } }],
  init(p) { return { T: 15, T0: 15, y: p.hh, fall: false, n: 0, W: 0, ang: 0 }; },
  update(s, p, dt) {
    const v = 0.4;
    if (s.fall) {
      const dy = Math.min(v * dt, s.y);
      s.y -= dy; s.ang += dy * 4;
      const work = 2 * p.M * 9.8 * dy;
      s.W += work; s.T += work / (p.mw * 4186);
      if (s.y <= 0) { s.fall = false; s.n++; s.y = p.hh; }
    }
    if (p.loss) s.T -= 0.004 * (s.T - s.T0) * dt;
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h, narrow = W < 520;
    /* 左から：おもり、羽根車の入った容器、おもり、温度計（いちばん右） */
    const vw = Math.min(220, W * (narrow ? 0.3 : 0.28)), vh = Math.min(170, Hh * 0.34), vx = W * (narrow ? 0.4 : 0.42), vy = Hh * 0.6;
    const floorY = Hh - 26, wbox = narrow ? 30 : 38;
    kFloor(g, 12, floorY, W - 12);
    /* 容器（銅）と水 */
    kMetal(g, vx - vw / 2 - 8, vy - vh / 2 - 8, vw + 16, vh + 16, '#c27a4a', { r: 6 });
    D.rect(g, vx - vw / 2, vy - vh / 2, vw, vh, rgba(C('water'), 0.6));
    kMetal(g, vx - vw / 2 - 12, vy - vh / 2 - 14, vw + 24, 8, '#a0623a', { r: 3 });
    D.line(g, vx - 10, vy + vh / 2 + 8, vx - 30, floorY, '#6b4a2a', 3); D.line(g, vx + 10, vy + vh / 2 + 8, vx + 30, floorY, '#6b4a2a', 3);
    kLabel(g, '断熱した容器の中の水', vx, vy + vh / 2 + 24, { size: 11, align: 'center' });
    /* 羽根車 */
    const drumY = vy - vh / 2 - 56;
    kMetal(g, vx - 3, drumY, 6, vh + 46, '#5d656d', { vert: true });
    for (let k = 0; k < 4; k++) { const a = s.ang + k * Math.PI / 4, dx = Math.cos(a) * vw * 0.3, yy = vy - vh * 0.25 + k * vh * 0.17; D.line(g, vx - dx, yy, vx + dx, yy, '#4a525a', 5); }
    kLabel(g, '羽根車', vx - vw / 2 + 8, vy - vh / 2 + 16, { size: 11 });
    kMetal(g, vx - 32, drumY - 10, 64, 20, '#8a6a48', { r: 4 });
    /* 滑車・糸・おもり */
    const off = vw / 2 + (narrow ? 44 : 64), pl = vx - off, pr = vx + off, py = drumY - 36;
    const top = py + 22, bottom = floorY - wbox - 4, travel = bottom - top, wy = bottom - travel * (s.y / p.hh);
    for (const px of [pl, pr]) {
      const out = px < vx ? -1 : 1, sx = px + out * 14;
      D.line(g, px - out * 14, py, out < 0 ? vx - 32 : vx + 32, drumY, C('ink-2'), 1.2);
      D.circle(g, px, py, 14, '#c9ced3', C('ink'), 1.4); D.circle(g, px, py, 3, C('ink'));
      D.line(g, sx, py, sx, wy, C('ink-2'), 1.2);
      kMetal(g, sx - wbox / 2, wy, wbox, wbox, '#6f7880', { r: 3 });
    }
    if (narrow) D.text(g, `おもり ${fmt(p.M, 3)} kg × 2`, 18, 74, { size: 12, color: C('ink-2') });
    else kLabel(g, `${fmt(p.M, 3)} kg × 2`, pr + 14 + wbox / 2 + 6, wy + wbox / 2 + 4, { size: 11, weight: 700 });
    /* 落ちる高さ */
    const ax = pl - 14 - wbox / 2 - 12;
    D.arrow(g, ax, top + travel / 2, ax, top, C('q-force'), 1.4, 6); D.arrow(g, ax, top + travel / 2, ax, bottom + wbox, C('q-force'), 1.4, 6);
    kLabel(g, `${fmt(p.hh, 2)} m`, ax - 4, top + travel / 2 + 4, { size: 11, align: 'right', color: C('q-force') });
    /* 温度計（右はし） */
    const tx = Math.max(pr + 14 + wbox / 2 + 40, W - 52);
    drawThermometer(g, tx, vy - vh / 2 - 30, vy + vh / 2, Math.min(s.T, 15.6), 15, 15.6, '水温');
    D.text(g, `${fmtFix(s.T, 3)} ℃`, 18, 32, { size: 22, weight: 800, color: C('q-heat') });
    D.text(g, `落とした回数 ${s.n} 回`, 18, 54, { size: 13, color: C('ink-2') });
  },
  readouts(s, p) {
    const dT = s.T - s.T0, Q = p.mw * 1000 * dT;
    return [
      { label: '水温', sym: 't', v: s.T, unit: '℃', digits: 3 },
      { label: '温度の上昇', sym: 'Δt', v: dT, unit: 'K', digits: 3 },
      { label: '落とした回数', sym: 'n', v: s.n, unit: '回', digits: 0 },
      { label: 'おもりがした仕事', sym: 'W', v: s.W, unit: 'J', sig: 4 },
      { label: '水が得た熱量', sym: 'Q', v: Q, unit: 'cal', sig: 4 },
    ];
  },
  readNote: '1 cal は水 1 g の温度を 1 K 上げる熱量です。',
  series: [{ key: 'T', label: '水温', sym: 't', unit: '℃', get: s => s.T }],
});

/* ---------- H-18 トムソンの比電荷 ---------- */
const H_THOMSON = defineSim({
  id: 'H-thomson', title: 'トムソンの陰極線管',
  speeds: [1], tools: [],
  params: [
    { key: 'Va', label: '電子を加速する電圧', sym: 'V_a', unit: 'V', min: 500, max: 2000, step: 10, value: 1000 },
    { key: 'Vd', label: '極板の間の電圧', sym: 'V', unit: 'V', min: 0, max: 150, step: 1, value: 60 },
    { key: 'B', label: 'コイルの磁場（紙面の表から裏へ）', sym: 'B', unit: 'mT', min: 0, max: 1.5, step: 0.005, value: 0 },
  ],
  init() { return { Bbal: NaN, path: [], Y: 0, hit: false }; },
  update(s, p) { thomsonTrace(s, p); },
  draw(g, s, p, st) {
    if (!s.path.length) thomsonTrace(s, p);
    st.fit(-0.01, 0.31, -0.065, 0.065, { l: 20, r: 60, t: 20, b: 30 });
    st.paper(); st.cellNote();
    const l = 0.05, x0 = 0.08, Ls = 0.15, dgap = 0.015;
    /* ガラスの管（中は真空）：左の細い部分に陰極と陽極、右の広い部分の端が蛍光面 */
    const env = () => { g.beginPath(); g.moveTo(st.X(-0.004), st.Y(0.016)); g.quadraticCurveTo(st.X(-0.008), st.Y(0), st.X(-0.004), st.Y(-0.016));
      g.lineTo(st.X(0.135), st.Y(-0.02)); g.lineTo(st.X(0.278), st.Y(-0.058)); g.quadraticCurveTo(st.X(0.284), st.Y(0), st.X(0.278), st.Y(0.058)); g.lineTo(st.X(0.135), st.Y(0.02)); g.closePath(); };
    g.save(); env(); const eg = g.createLinearGradient(0, st.Y(0.06), 0, st.Y(-0.06));
    if (Theme.dark) { eg.addColorStop(0, 'rgba(160,200,230,0.16)'); eg.addColorStop(0.5, 'rgba(120,160,200,0.06)'); eg.addColorStop(1, 'rgba(160,200,230,0.14)'); }
    else { eg.addColorStop(0, 'rgba(215,235,248,0.9)'); eg.addColorStop(0.5, 'rgba(240,248,253,0.6)'); eg.addColorStop(1, 'rgba(205,228,244,0.9)'); }
    g.fillStyle = eg; g.fill(); g.strokeStyle = Theme.dark ? 'rgba(190,220,240,0.6)' : 'rgba(90,130,160,0.8)'; g.lineWidth = 1.6; g.stroke(); g.restore();
    g.save(); env(); g.clip(); g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(st.X(0.01), st.Y(0.014)); g.lineTo(st.X(0.13), st.Y(0.014)); g.lineTo(st.X(0.27), st.Y(0.05)); g.stroke(); g.restore();
    /* 外側のコイル（紙面に垂直な磁場をつくる。手前のコイルを半透明でかく） */
    { const ccx = st.X(x0 + l / 2), ccy = st.Y(0), cr = st.L(0.034);
      g.save(); g.strokeStyle = rgba('#b87333', p.B > 0 ? 0.75 : 0.35); g.lineWidth = 7; g.beginPath(); g.arc(ccx, ccy, cr, 0, TAU); g.stroke(); g.restore(); }
    /* 陰極（左の端）と、すきまのある陽極 2 枚 */
    kMetal(g, st.X(0.003), st.Y(0.009), st.L(0.006), st.L(0.018), '#8a939b', { vert: true, r: 1 });
    D.line(g, st.X(-0.004), st.Y(0), st.X(-0.012), st.Y(0), '#5b636b', 2);
    D.text(g, '陰極', st.X(0.006), st.Y(-0.03), { size: 11, align: 'center', color: C('ink-2') });
    for (const xa of [0.035, 0.05]) { kMetal(g, st.X(xa), st.Y(0.016), st.L(0.003), st.L(0.014), '#8a939b', { vert: true, r: 1 }); kMetal(g, st.X(xa), st.Y(-0.002), st.L(0.003), st.L(0.014), '#8a939b', { vert: true, r: 1 }); }
    D.text(g, '陽極（すきま）', st.X(0.043), st.Y(0.028), { size: 11, align: 'center', color: C('ink-2') });
    /* 極板（アルミニウム） */
    kMetal(g, st.X(x0), st.Y(dgap / 2) - 4, st.L(l), 4, '#c8d0d6', { r: 1 });
    kMetal(g, st.X(x0), st.Y(-dgap / 2), st.L(l), 4, '#c8d0d6', { r: 1 });
    kLabel(g, `極板 ＋${p.Vd} V`, st.X(x0 + l / 2), st.Y(0.04) - 4, { size: 11, align: 'center', color: C('q-pos') });
    if (p.B > 0) for (let x = x0 + 0.006; x < x0 + l; x += 0.012) for (const y of [0.026, -0.026]) { const X = st.X(x), Y = st.Y(y), col = rgba(C('q-mag'), 0.8); D.circle(g, X, Y, 5, null, col, 1.1); D.line(g, X - 3.5, Y - 3.5, X + 3.5, Y + 3.5, col, 1.1); D.line(g, X - 3.5, Y + 3.5, X + 3.5, Y - 3.5, col, 1.1); }
    if (p.B > 0) kLabel(g, 'コイルの磁場 ⊗', st.X(x0 + l / 2), st.Y(-0.04) + 14, { size: 11, align: 'center', color: C('q-mag') });
    const sx = st.X(x0 + l + Ls);
    D.line(g, sx, st.Y(0.055), sx, st.Y(-0.055), C('q-pot'), 3);
    for (let mm = -50; mm <= 50; mm += 5) { const y = st.Y(mm / 1000); D.line(g, sx + 2, y, sx + (mm % 10 ? 6 : 10), y, C('ink-2')); if (mm % 20 === 0) D.text(g, `${mm}`, sx + 13, y + 4, { size: 10, color: C('ink-2') }); }
    D.text(g, '蛍光面〔mm〕', sx + 10, st.Y(0.058), { size: 11, color: C('ink-2') });
    g.save(); g.strokeStyle = Theme.dark ? 'rgba(150,255,200,0.9)' : 'rgba(30,150,90,0.85)'; g.lineWidth = 2; g.beginPath();
    s.path.forEach(([x, y], i) => i ? g.lineTo(st.X(x), st.Y(y)) : g.moveTo(st.X(x), st.Y(y))); g.stroke(); g.restore();
    if (!s.hit) { const gr = g.createRadialGradient(sx, st.Y(s.Y), 1, sx, st.Y(s.Y), 12); gr.addColorStop(0, 'rgba(120,255,170,1)'); gr.addColorStop(1, 'rgba(120,255,170,0)'); g.fillStyle = gr; g.beginPath(); g.arc(sx, st.Y(s.Y), 12, 0, TAU); g.fill(); }
    else D.text(g, '電子が極板に当たっています。電圧を下げてください。', 16, 26, { size: 12, color: C('q-force'), bg: rgba(C('sheet'), 0.9) });
  },
  readouts(s, p) {
    const E = p.Vd / 0.015;
    return [
      { label: '極板の間の電場', sym: 'E', v: E, unit: 'V/m', sig: 3 },
      { label: '光点のずれ（上向き正）', sym: 'Y', v: s.hit ? NaN : s.Y * 1000, unit: 'mm', digits: 1 },
      { label: '最後に光点を中央に戻したときの磁場', sym: 'B_0', v: s.Bbal, unit: 'mT', digits: 3 },
      { label: 'そのときの電場', sym: 'E_0', v: s.Ebal, unit: 'V/m', sig: 3 },
    ];
  },
  readNote: '極板の長さ l ＝ 5.0 cm、間隔 1.5 cm、極板の端から蛍光面まで L ＝ 15.0 cm。',
  series: [],
});
function thomsonTrace(s, p) {
  const em = 1.759e11, v0 = Math.sqrt(2 * em * p.Va), E = p.Vd / 0.015, B = p.B * 1e-3;
  const l = 0.05, x0 = 0.08, Ls = 0.15;
  let x = 0.01, y = 0, vx = v0, vy = 0;
  const path = [[x, y], [x0, 0]];
  x = x0;
  const n = 300, dt = l / v0 / n;
  s.hit = false;
  // 電子（電荷 −e）：上の極板が＋なので電場の力は上向き、紙面の表から裏への磁場の力は −evB（下向き）
  for (let i = 0; i < n * 3 && x < x0 + l; i++) {
    const ax = em * B * vy, ay = em * (E - B * vx);
    vx += ax * dt; vy += ay * dt;
    x += vx * dt; y += vy * dt;
    if (i % 10 === 0) path.push([x, y]);
    if (Math.abs(y) > 0.0075) { s.hit = true; break; }
  }
  if (!s.hit) {
    const slope = vy / vx, yScreen = y + slope * (x0 + l + Ls - x);
    path.push([x, y], [x0 + l + Ls, yScreen]);
    s.Y = yScreen;
    if (B > 0 && Math.abs(yScreen) < 0.0003 && p.Vd > 0) { s.Bbal = p.B; s.Ebal = E; }
  }
  s.path = path;
}

/* ---------- H-19 ミリカンの油滴 ---------- */
const H_MILLIKAN = defineSim({
  id: 'H-millikan', title: 'ミリカンの油滴実験',
  dt: 1 / 120, speeds: [1, 2, 5, 10], tools: ['watch'],
  params: [
    { key: 'sw', label: '極板の電圧', type: 'seg', value: 'off', options: [{ label: '切る（油滴は落ちる）', value: 'off' }, { label: 'かける', value: 'on' }] },
    { key: 'V', label: '電圧の大きさ', sym: 'V', unit: 'V', min: 0, max: 6000, step: 1, value: 2000 },
  ],
  actions: [{ label: '新しい油滴を入れる', primary: true, play: true, run: (s, p, r) => { newDrop(s); } }],
  init(p, r) { const s = { y: 0.2, id: 0, tA: NaN, tFall: NaN, v: 0, lost: false }; newDrop(s); return s; },
  update(s, p, dt) {
    const eta = 1.82e-5, rho = 920, g = 9.8, d = 0.016, e = 1.602e-19;
    const m = 4 / 3 * Math.PI * Math.pow(s.r, 3) * rho;
    const E = p.sw === 'on' ? p.V / d : 0;
    const vup = (s.n * e * E - m * g) / (6 * Math.PI * eta * s.r);
    s.v = vup;
    const D0 = 1.380649e-23 * 293 / (6 * Math.PI * eta * s.r);
    const y0 = s.y;
    s.y -= vup * dt * 1000;
    s.y += gaussRand() * Math.sqrt(2 * D0 * dt) * 1000;
    if (p.sw === 'on') s.tA = NaN;
    if (y0 < 0.5 && s.y >= 0.5 && p.sw === 'off') s.tA = s.t + dt;
    if (y0 < 1.5 && s.y >= 1.5 && Number.isFinite(s.tA)) { s.tFall = s.t + dt - s.tA; s.tA = NaN; }
    if (s.y > 2.05 || s.y < -0.05) { s.lost = true; s.y = clamp(s.y, -0.05, 2.05); }
    else s.lost = false;
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h;
    const narrow = W < 620;
    const R = narrow ? Math.min(Hh / 2 - 24, W / 2 - 20) : Math.min(Hh / 2 - 18, W * 0.3), cx = narrow ? W / 2 : W * 0.62, cy = Hh / 2;
    const ax = 30, aw = Math.min(W * 0.26, 240);
    if (!narrow) {
    /* 装置の配置：霧吹き → 上の極板の小さな穴 → 2 枚の極板のあいだ → 横から顕微鏡でのぞく */
    kLabel(g, '装置の配置', ax - 16, 18, { size: 11.5, weight: 700 });
    const pt = Math.max(122, Hh * 0.32), pb = pt + Math.min(130, Hh * 0.3), mx = ax + aw * 0.5;
    /* 霧吹き */
    kBox(g, mx - 46, pt - 74, 26, 34, '#c9d4dc', { r: 5 }); D.line(g, mx - 20, pt - 64, mx - 4, pt - 64, C('ink-2'), 3);
    D.circle(g, mx - 33, pt - 80, 7, '#8a6a48');
    for (let k = 0; k < 6; k++) D.circle(g, mx + 2 + (k % 3) * 5, pt - 66 + Math.floor(k / 3) * 6 + (k % 2) * 2, 1.4, rgba(C('q-mag'), 0.7));
    kLabel(g, '霧吹き（油滴）', mx - 50, pt - 86, { size: 10.5, align: 'left' });
    /* 極板 */
    kMetal(g, ax, pt, aw / 2 - 3, 8, '#b8c1c9'); kMetal(g, mx + 3, pt, aw / 2 - 3, 8, '#b8c1c9');
    kMetal(g, ax, pb, aw, 8, '#b8c1c9');
    const on = p.sw === 'on';
    kLabel(g, on ? `＋ ${p.V} V` : '電圧なし', ax + aw, pt - 6, { size: 11, align: 'right', weight: 700, color: on ? C('q-pos') : C('ink-2') });
    kLabel(g, on ? '−（接地）' : '', ax + aw, pb + 22, { size: 11, align: 'right', color: C('q-neg') });
    if (on) for (let k = 1; k < 5; k++) D.arrow(g, ax + aw * k / 5, pt + 14, ax + aw * k / 5, pb - 6, rgba(C('q-force'), 0.35), 1, 5);
    /* 光と油滴 */
    const dy = pt + 8 + (pb - pt - 8) * (0.1 + 0.8 * s.y / 2);
    D.line(g, ax - 18, dy, mx, dy, rgba('#ffd27a', 0.5), 3);
    kGlow(g, mx, dy, 9, '#ffe9a8', 0.8); D.circle(g, mx, dy, 2.5, '#d9a400');
    kLabel(g, '光', ax - 16, dy - 8, { size: 10.5 });
    kLabel(g, '顕微鏡でのぞく（右の視野）', mx, pb + 40, { size: 11, align: 'center' });
    kLabel(g, '極板の間隔 16 mm', mx, pb + 58, { size: 11, align: 'center' });
    }
    g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fillStyle = '#0d1114'; g.fill(); g.clip();
    const Y = mm => cy - R * 0.92 + (2 * R * 0.92) * (mm / 2);
    g.strokeStyle = 'rgba(200,220,210,0.25)'; g.lineWidth = 1;
    for (let k = 0; k <= 20; k++) { const y = Y(k * 0.1); g.beginPath(); g.moveTo(cx - R, y); g.lineTo(cx + R, y); g.stroke(); }
    for (const [mm, lab] of [[0.5, 'A'], [1.5, 'B']]) { g.strokeStyle = 'rgba(255,190,120,0.8)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx - R, Y(mm)); g.lineTo(cx + R, Y(mm)); g.stroke(); D.text(g, lab, cx - R * 0.8, Y(mm) - 5, { size: 12, weight: 700, color: 'rgba(255,190,120,0.95)' }); }
    if (!s.lost) { const gr = g.createRadialGradient(cx, Y(s.y), 0.5, cx, Y(s.y), 9); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.3, 'rgba(255,240,180,0.7)'); gr.addColorStop(1, 'rgba(255,240,180,0)'); g.fillStyle = gr; g.beginPath(); g.arc(cx, Y(s.y), 9, 0, TAU); g.fill(); }
    g.restore();
    D.circle(g, cx, cy, R, null, C('ink'), 3);
    D.text(g, '目盛り 0.1 mm、A–B 間 1.00 mm', cx, cy + R + 16, { size: 11, align: 'center', color: C('ink-2') });
    if (s.lost) D.text(g, '油滴が視野から外れました。電圧で上下させるか、新しい油滴を入れてください。', 14, Hh - 14, { size: 12, color: C('q-force'), bg: rgba(C('sheet'), 0.9) });
    if (Number.isFinite(s.tA)) D.text(g, '計測中…', cx + R * 0.45, Y(0.5) - 6, { size: 11, color: 'rgba(255,190,120,0.95)' });
  },
  readouts(s, p) {
    return [
      { label: '油滴の番号', v: s.id, digits: 0 },
      { label: 'A から B まで落ちた時間（電圧なし）', sym: 't', v: s.tFall, unit: 's', digits: 2 },
      { label: '油滴の速さ（上向き正）', sym: 'v', v: s.v * 1000, unit: 'mm/s', digits: 4 },
      { label: '極板の電圧', sym: 'V', v: p.sw === 'on' ? p.V : 0, unit: 'V', digits: 0 },
    ];
  },
  readNote: '電圧を切ると A から B までの落下時間が自動で測られます。電圧をかけて速さがほぼ 0 になるように調節してから記録してください。',
  series: [{ key: 'y', label: '油滴の位置（下向き）', sym: 'y', unit: 'mm', get: s => s.y }, { key: 'v', label: '速さ', sym: 'v', unit: 'mm/s', get: s => s.v * 1000 }],
});
function newDrop(s) {
  s.id = (s.id || 0) + 1;
  s.r = (0.6 + Math.random() * 0.5) * 1e-6;
  const w = [0, 3, 4, 4, 3, 2, 2, 1]; let tot = w.reduce((a, b) => a + b, 0), x = Math.random() * tot, n = 1;
  for (let i = 1; i < w.length; i++) { x -= w[i]; if (x <= 0) { n = i; break; } }
  s.n = n; s.y = 0.15; s.tA = NaN; s.tFall = NaN; s.lost = false;
}

/* ---------- H-20 ラザフォード散乱 ---------- */
function poisson(lam) {
  if (lam < 30) { const L = Math.exp(-lam); let k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; }
  return Math.max(0, Math.round(lam + Math.sqrt(lam) * gaussRand()));
}
const H_RUTHERFORD = defineSim({
  id: 'H-rutherford', title: 'α線の散乱',
  timeUnit: '分', timeScale: 0.5, dt: 1 / 600, speeds: [1, 2, 5, 10], tools: [], clockDigits: 2, watchDigits: 2,
  params: [
    { key: 'model', label: '金の原子の模型', type: 'seg', value: 'R', options: [{ label: 'ラザフォード（原子核）', value: 'R' }, { label: 'トムソン（ぶどうパン）', value: 'T' }] },
    { key: 'phi', label: '検出器の角度', sym: 'φ', unit: '°', min: 5, max: 150, step: 1, value: 20 },
    { key: 'E', label: 'α粒子のエネルギー', sym: 'K', unit: 'MeV', min: 4, max: 8, step: 0.1, value: 5 },
    { key: 'view', label: '見るところ', type: 'seg', value: 'lab', group: '表示', options: [{ label: '装置全体', value: 'lab' }, { label: '原子のまわり（拡大）', value: 'zoom' }] },
  ],
  actions: [{ label: '数え直す', run: s => { s.N = 0; s.ct = 0; } }],
  init() { return { N: 0, ct: 0, fl: [], al: [], spawn: 0 }; },
  onParam(key, s) { if (key === 'phi' || key === 'model' || key === 'E') { s.N = 0; s.ct = 0; } },
  update(s, p, dt) {
    const rate = rRate(p);
    const k = poisson(rate * dt);
    s.N += k; s.ct += dt;
    for (let i = 0; i < Math.min(k, 6); i++) s.fl.push({ a: 1, x: (Math.random() - 0.5) * 0.8, y: (Math.random() - 0.5) * 0.8 });
    for (const f of s.fl) f.a -= dt * 6;
    s.fl = s.fl.filter(f => f.a > 0);
    if (p.view === 'zoom') {
      s.spawn -= dt;
      if (s.spawn <= 0) { s.spawn = 0.02; const b = (Math.random() * 2 - 1) * (p.model === 'R' ? 160 : 0.9); s.al.push({ x: p.model === 'R' ? -300 : -2, y: b, vx: 1, vy: 0, tr: [] }); }
      const d = 2 * 79 * 1.44 / p.E;
      for (const a of s.al) {
        const steps = 40;
        for (let i = 0; i < steps; i++) {
          const h2 = (p.model === 'R' ? 600 : 4) * dt / steps * 4;
          if (p.model === 'R') { const r2 = a.x * a.x + a.y * a.y, r = Math.sqrt(r2), f = (d / 2) / r2; a.vx += f * a.x / r * h2; a.vy += f * a.y / r * h2; }
          a.x += a.vx * h2; a.y += a.vy * h2;
        }
        a.tr.push([a.x, a.y]); if (a.tr.length > 400) a.tr.shift();
      }
      const lim = p.model === 'R' ? 320 : 2.2;
      s.al = s.al.filter(a => Math.abs(a.x) < lim && Math.abs(a.y) < lim * 0.75);
      if (s.al.length > 60) s.al.splice(0, s.al.length - 60);
    }
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h;
    if (p.view === 'lab') {
      const cx = W * 0.5, cy = Hh * 0.55, R = Math.min(W, Hh) * 0.36;
      D.circle(g, cx, cy, R + 20, null, C('rule'), 1);
      for (let a = 0; a <= 180; a += 30) for (const sg of [1, -1]) { if (sg > 0 && Math.abs(a - p.phi) < 24) continue; const rad = a * DEG; D.text(g, `${a}°`, cx + (R + 34) * Math.cos(rad), cy - sg * (R + 34) * Math.sin(rad) + 4, { size: 10, align: 'center', color: C('ink-2') }); }
      D.rect(g, cx - R - 10, cy - 14, 40, 28, C('ink-3'), C('ink'), 1.2);
      D.text(g, 'α線源（鉛の箱）', cx - R + 10, cy - 22, { size: 11, align: 'center', color: C('ink-2') });
      D.line(g, cx - R + 30, cy, cx - 4, cy, C('q-heat'), 3);
      D.rect(g, cx - 2, cy - 30, 4, 60, C('q-mag'));
      D.text(g, '金箔', cx + 6, cy + 42, { size: 11, color: C('ink-2') });
      const ph = p.phi * DEG, dx = cx + R * Math.cos(ph), dy = cy - R * Math.sin(ph);
      D.line(g, cx, cy, dx, dy, C('ink-3'), 1, [4, 4]);
      g.save(); g.translate(dx, dy); g.rotate(-ph);
      D.rect(g, -6, -18, 34, 36, C('field'), C('ink'), 1.5);
      D.rect(g, -8, -16, 4, 32, Theme.dark ? '#cfe8c8' : '#3a5a40');
      for (const f of s.fl) D.circle(g, -6, f.y * 28, 2.5, `rgba(140,255,160,${f.a})`);
      g.restore();
      D.text(g, '検出器（蛍光板と顕微鏡）', dx + 30 * Math.cos(ph) - 10, dy - 30 * Math.sin(ph) - 22, { size: 11, align: 'center', color: C('ink-2'), bg: rgba(C('sheet'), 0.85) });
      g.save(); g.strokeStyle = C('ink-2'); g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, 40, -ph, 0); g.stroke(); g.restore();
      D.sym(g, 'φ', cx + 46 * Math.cos(ph / 2), cy - 46 * Math.sin(ph / 2) + 4, { size: 14 });
    } else {
      const cx = W / 2, cy = Hh / 2;
      const sc = p.model === 'R' ? Math.min(W, Hh) / 640 * 1.2 : Math.min(W, Hh) / 4.8;
      if (p.model === 'R') {
        D.circle(g, cx, cy, Math.max(3, 7 * sc * 1.2), C('q-pos'));
        D.text(g, '金の原子核（＋79e）', cx + 10, cy - 12, { size: 11, color: C('ink-2'), bg: rgba(C('sheet'), 0.8) });
        const bar = 100 * sc; D.line(g, 20, Hh - 20, 20 + bar, Hh - 20, C('ink'), 2); D.text(g, '100 fm（10⁻¹³ m）', 20, Hh - 28, { size: 11, color: C('ink-2') });
      } else {
        D.circle(g, cx, cy, 1 * sc, rgba(C('q-pos'), 0.15), C('q-pos'), 1);
        for (let k = 0; k < 14; k++) { const a = k * 2.4, rr = Math.sqrt((k + 0.5) / 14) * sc * 0.9; D.circle(g, cx + rr * Math.cos(a), cy + rr * Math.sin(a), 3, C('q-neg')); }
        D.text(g, '原子全体に正の電気が広がった模型（半径 約 1×10⁻¹⁰ m）', 20, 24, { size: 11, color: C('ink-2') });
        D.text(g, 'α粒子はほとんど曲がらない（最大でも 0.01° 程度）', 20, 42, { size: 11, color: C('ink-2') });
      }
      for (const a of s.al) {
        g.save(); g.strokeStyle = rgba(C('q-heat'), 0.75); g.lineWidth = 1.2; g.beginPath();
        a.tr.forEach(([x, y], i) => { const X = cx + x * sc, Y = cy - y * sc; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke(); g.restore();
        D.circle(g, cx + a.x * sc, cy - a.y * sc, 2.5, C('q-heat'));
      }
    }
  },
  readouts(s, p) {
    return [
      { label: '検出器の角度', sym: 'φ', v: p.phi, unit: '°', digits: 0 },
      { label: '数えた光の数', sym: 'N', v: s.N, unit: '個', digits: 0 },
      { label: '数えた時間', sym: 't', v: s.ct, unit: '分', digits: 2 },
      { label: '1 分あたりの数', sym: 'n', v: s.ct > 0.05 ? s.N / s.ct : NaN, unit: '個/分', sig: 3 },
    ];
  },
  readNote: '角度や模型を変えると、数え直しになります。角度が大きいところは数が少ないので、長めに数えてください。',
  series: [],
});
function rRate(p) {
  const e2 = sq(5 / p.E), ph = p.phi * DEG;
  if (p.model === 'R') return 0.85 * e2 / Math.pow(Math.sin(ph / 2), 4);
  const p0 = 2.5 * 5 / p.E;
  return 3000 * Math.exp(-sq(p.phi / p0));
}

/* ---------- H-21 フランク・ヘルツの実験 ---------- */
const H_FRANCK = defineSim({
  id: 'H-franck', title: 'フランク・ヘルツの実験',
  dt: 1 / 60, speeds: [1], tools: [],
  params: [
    { key: 'V', label: '加速電圧', sym: 'V', unit: 'V', min: 0, max: 30, step: 0.05, value: 8 },
    { key: 'k', label: '記録する谷の番号', sym: 'k', unit: '番目', min: 1, max: 5, step: 1, value: 1 },
  ],
  actions: [{ label: '0 V から 30 V まで変える', run: (s, p, r) => { s.sweep = 0; r.setParamValue('V', 0); r.refreshSeries(); r.setPlaying(true); } }],
  graph: { x: 'V', y: 'I' },
  init() { return { I: 0, sweep: null, el: [], fl: [] }; },
  update(s, p, dt, r) {
    if (s.sweep !== null) { s.sweep += dt * 3; if (s.sweep >= 30) { s.sweep = null; r.setParamValue('V', 30); } else r.setParamValue('V', Math.round(s.sweep * 20) / 20); }
    const I = fhCurrent(p.V, s);
    s.I = s.sweep !== null ? I : lerp(s.I, I, 0.3);
    if (Math.random() < 0.5) s.el.push({ x: 0, E: 0, y: Math.random() });
    for (const e of s.el) {
      const dx = dt * 0.8; e.x += dx; e.E += p.V * dx;
      if (e.E >= 4.9 && Math.random() < dx / 0.06) { e.E -= 4.9; s.fl.push({ x: e.x, y: e.y, a: 1 }); }
    }
    s.el = s.el.filter(e => e.x < 1);
    for (const f of s.fl) f.a -= dt * 3;
    s.fl = s.fl.filter(f => f.a > 0);
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h;
    const x0 = W * 0.12, x1 = W * 0.78, y0 = Math.max(52, Hh * 0.16), y1 = Hh * 0.58;
    g.save(); g.fillStyle = rgba(C('field'), 0.6); g.strokeStyle = C('ink'); g.lineWidth = 1.6;
    g.beginPath(); g.roundRect ? g.roundRect(x0 - 30, y0 - 20, x1 - x0 + 90, y1 - y0 + 40, 20) : g.rect(x0 - 30, y0 - 20, x1 - x0 + 90, y1 - y0 + 40); g.fill(); g.stroke(); g.restore();
    D.text(g, '水銀の蒸気を入れた管（約 180 ℃）', x0 - 30, y0 - 28, { size: 11, color: C('ink-2') });
    kMetal(g, x0 - 9, y0, 7, y1 - y0, '#8a939b', { vert: true }); D.text(g, 'K', x0 - 5, y1 + 38, { size: 13, weight: 800, align: 'center' });
    for (let y = y0; y < y1; y += 8) D.line(g, x1, y, x1, y + 4, C('ink'), 2);
    D.text(g, 'G', x1, y1 + 38, { size: 13, weight: 800, align: 'center' });
    kMetal(g, x1 + 40, y0, 7, y1 - y0, '#8a939b', { vert: true }); D.text(g, 'P', x1 + 43, y1 + 38, { size: 13, weight: 800, align: 'center' });
    D.text(g, 'K：陰極　G：格子　P：陽極', x1 + 60, y0 - 28, { size: 11, align: 'right', color: C('ink-2') });
    for (const e of s.el) { const t = clamp(e.E / 4.9, 0, 1); D.circle(g, lerp(x0, x1, e.x), lerp(y0 + 6, y1 - 6, e.y), 2.6, `rgba(${Math.round(lerp(60, 230, t))},${Math.round(lerp(110, 120, t))},${Math.round(lerp(220, 60, t))},0.95)`); }
    for (const f of s.fl) D.circle(g, lerp(x0, x1, f.x), lerp(y0 + 6, y1 - 6, f.y), 6 * (1.3 - f.a), null, `rgba(170,120,255,${f.a})`, 1.5);
    const cy = y1 + 66, nar = W < 560;
    D.text(g, `加速電圧 ${fmtFix(p.V, 2)} V（K–G 間）`, x0 - 30, cy, { size: 13, weight: 700 });
    D.text(g, `陽極に届く電流 ${fmt(s.I, 3)} nA`, x0 - 30, cy + 20, { size: 13, weight: 700 });
    D.text(g, '逆電圧 1.5 V（G–P 間）', x0 - 30, cy + 40, { size: 12, color: C('ink-2') });
    const lx = nar ? x0 - 30 : x1 + 60, la = nar ? 'left' : 'right', ly = nar ? cy + 62 : cy;
    D.text(g, '点の色：電子のエネルギー（青→赤で 0〜4.9 eV）', lx, ly, { size: 11, align: la, color: C('ink-2') });
    D.text(g, '紫の輪：水銀原子を励起したところ', lx, ly + 18, { size: 11, align: la, color: C('ink-2') });
  },
  readouts(s, p) {
    return [
      { label: '加速電圧', sym: 'V', v: p.V, unit: 'V', digits: 2 },
      { label: '陽極電流', sym: 'I', v: s.I, unit: 'nA', sig: 3 },
    ];
  },
  readNote: '電流が急に小さくなる（谷になる）電圧を見つけ、谷の番号を合わせて記録してください。1 番目の谷は 4.9 V ちょうどではなく少し高い電圧に出ます（電子がエネルギーを失う前に少し進む分や、実際の装置では電極どうしの接触電位差のため）。大切なのは谷と谷の間隔です。',
  series: [{ key: 'V', label: '加速電圧', sym: 'V', unit: 'V', get: (s, p) => p.V }, { key: 'I', label: '陽極電流', sym: 'I', unit: 'nA', get: s => s.I }],
});
function fhCurrent(V, s) {
  const N = 500, steps = 60, lam = 0.06;
  let ok = 0;
  for (let i = 0; i < N; i++) {
    let E = 0;
    for (let k = 0; k < steps; k++) { E += V / steps; if (E >= 4.9 && Math.random() < (1 / steps) / lam) E -= 4.9; }
    if (E > 1.5) ok++;
  }
  return 12 * (ok / N) * Math.pow(0.15 + V / 8, 1.3);
}

/* ============================================================
   実験のすすめ方（問い・装置・測定・整理・結論）
   ============================================================ */
defineHistory({
  id: 'H-01', sim: H_GALILEO,
  columns: [
    { key: 'd', label: '止め木の位置', sym: 'd', unit: 'm', get: (s, p) => p.d, digits: 2 },
    { key: 'w', label: 'たまった水の重さ', sym: 'w', unit: 'g', get: s => s.wGate, digits: 1 },
    { key: 'w2', label: '水の重さの2乗', sym: 'w^2', unit: 'g²', calc: r => r.w * r.w, sig: 4 },
  ],
  graph: { mode: 'table', table: { x: 'w2', y: 'd', fit: 'prop' } },
  steps: {
    q: '<p>物体が落ちるとき、速さはどのように増えていくのでしょうか。自由落下は速すぎて、当時の時計では測れませんでした。</p><p>ガリレイは、斜面を使って運動をゆっくりにすれば、落下と同じ性質を調べられると考えました。</p>',
    apparatus: '<p>ガリレイは『新科学対話』（1638 年）に、こう書いています。長さ約 12 ブラッチョ（約 7 m）の板にまっすぐな溝を彫り、なめらかな羊皮紙をはって、一方の端を 1〜2 ブラッチョ持ち上げる。よく磨いた青銅の硬い球を転がす。</p><p>時間は水時計で測りました。高い所に置いた大きな水おけの底の細い管から、球が転がっている間だけ水を小さなコップに受け、その水の重さを精密な天びんで量ります。水の重さは経過時間に比例します。</p><p>このシミュでは、球が止め木に当たった音で水を止めます。</p>',
    measure: '<ol><li>斜面の傾きを決める</li><li>止め木の位置 <i>d</i> を決めて「球を放す」を押す</li><li>球が止め木に当たったら「いまの値を記録」</li><li>止め木の位置を変えて、5 回以上くり返す</li></ol><p>傾きを変えて同じ測定をしてもかまいません。</p>',
    analyze: '<p>グラフは、横軸に水の重さの2乗 <i>w</i>²、縦軸に距離 <i>d</i> をとっています。原点を通る直線にのっていれば、距離は時間の2乗に比例します。</p>',
    conclude: '<p>球が進んだ距離は、かかった時間の2乗に比例しました。等しい時間ごとに進む距離は 1 : 3 : 5 : 7 … と奇数の比で増えます（表示の「1 秒ごとの球の位置」で確かめられます）。</p><p>ガリレイは斜面の傾きを変えても同じ関係が成り立つことから、まっすぐ落ちる運動も同じく速さが一定の割合で増える運動（等加速度運動）だと考え、1638 年の『新科学対話』で発表しました。</p>',
  },
  result: (rows, fit) => fit ? `<p>比例定数 <b>${fmt(fit.a, 3)}</b> m/g²</p><p class="note">どの行も同じ比例定数にのれば、d ∝ t² です。</p>` : '<p class="note">2行以上記録すると比例定数が出ます。</p>',
});

defineHistory({
  id: 'H-02', sim: 'M-11', preset: { mode: 'pend', th0: 5, L: 1 },
  columns: [
    { key: 'th', label: '初めの振れ角', sym: 'θ_0', unit: '°', get: (s, p) => p.th0, digits: 0 },
    { key: 'T', label: '周期', sym: 'T', unit: 's', get: s => s.T, digits: 3 },
  ],
  graph: { mode: 'table', table: { x: 'th', y: 'T', fit: 'none' } },
  steps: {
    q: '<p>振り子の1往復にかかる時間（周期）は、振れ幅によって変わるのでしょうか。</p>',
    apparatus: '<p>長さ 1 m の糸におもりをつるし、振れ角 θ₀ から静かに放します。周期は自動で測られます（ストップウォッチで 10 往復を測るのもよい方法です）。</p>',
    measure: '<ol><li>「初めの振れ角」を 5° にして、数回振れるまで待つ</li><li>周期が表示されたら「いまの値を記録」</li><li>振れ角を 10°, 20°, 40°, 60°, 80° と変えてくり返す</li></ol>',
    analyze: '<p>横軸に振れ角、縦軸に周期をとったグラフで、周期がどのくらい変わるかを見ます。小さい角度ではほぼ一定でしょうか。大きい角度ではどうでしょうか。</p>',
    conclude: '<p>振れ角が小さいうちは、周期はほとんど変わりません（振り子の等時性）。ガリレイは 1602 年の手紙でこの性質を述べています。</p><p>ただし振れ角が大きくなると、周期は少しずつ長くなります。ホイヘンスは 1673 年の『振子時計』で、おもりがサイクロイドという曲線に沿って動くようにすれば、振れ幅によらず周期が等しくなることを示しました。</p>',
  },
  result: rows => rows.length ? `<p>記録した周期：${rows.map(r => `${fmtFix(r.T, 3)} s`).join('、')}</p>` : '',
});

defineHistory({
  id: 'H-07', sim: 'E-01', preset: { single: true, lines: true, equi: false },
  columns: [
    { key: 'r', label: '電荷からの距離', sym: 'r', unit: 'm', get: s => nearest(s).d, sig: 3 },
    { key: 'F', label: '＋1 nC が受ける力', sym: 'F', unit: 'N', get: s => fieldAt(s, s.probe.x, s.probe.y).E * 1e-9, sig: 3 },
    { key: 'ir2', label: '距離の2乗の逆数', sym: '1/r^2', unit: 'm⁻²', calc: r => 1 / (r.r * r.r), sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'ir2', y: 'F', fit: 'prop' } },
  steps: {
    q: '<p>帯電した物体どうしにはたらく力は、距離とどんな関係にあるのでしょうか。</p>',
    apparatus: '<p>クーロンは 1785 年、細い針金のねじれの強さで小さな力を測る「ねじればかり」を作り、帯電した小球の間の力を測りました。</p><p>ここでは、＋2 nC の電荷のまわりに試験電荷（＋1 nC）を置いて、受ける力を読み取ります。試験電荷はドラッグで動かせます。</p>',
    measure: '<ol><li>試験電荷を電荷から 0.2 m ほど離して置き、「いまの値を記録」</li><li>距離を 0.3 m、0.4 m … と変えてくり返す</li></ol>',
    analyze: '<p>横軸に 1/<i>r</i>²、縦軸に力 <i>F</i> をとったグラフが原点を通る直線になれば、力は距離の2乗に反比例します。</p>',
    conclude: '<p>静電気力は距離の2乗に反比例しました（クーロンの法則 F ＝ k q₁q₂ ／ r²）。万有引力の法則と同じ形の法則で、電気の量を測る基礎になりました。</p>',
  },
  result: (rows, fit) => fit ? `<p>比例定数 <b>${fmt(fit.a, 3)}</b> N·m²</p><p class="note">k q₁ q₂ ＝ 8.99×10⁹ × 2×10⁻⁹ × 1×10⁻⁹ ＝ 1.80×10⁻⁸ N·m² と比べてみましょう。</p>` : '',
});

defineHistory({
  id: 'H-09', sim: 'W-10', preset: { mode: 'young', N: 2, d: 0.25, lam: 600 },
  columns: [
    { key: 'd', label: 'スリットの間隔', sym: 'd', unit: 'mm', get: (s, p) => slitD(p) * 1000, sig: 3 },
    { key: 'L', label: 'スクリーンまでの距離', sym: 'L', unit: 'm', get: (s, p) => p.L, digits: 2 },
    { key: 'dx', label: '縞の間隔', sym: 'Δx', unit: 'mm', get: (s, p) => Math.abs(s.c2 - s.c1) * 1000 / p.k, sig: 3 },
    { key: 'lm', label: '求めた波長 dΔx／L', sym: 'λ', unit: 'nm', calc: r => r.d * 1e-3 * r.dx * 1e-3 / r.L * 1e9, sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'L', y: 'dx', fit: 'prop' } },
  steps: {
    q: '<p>光は粒子の流れなのか、波なのか。ニュートン以来、光は粒子だという考えが有力でした。</p>',
    apparatus: '<p>ヤングは、細いすきまを通した光を2つに分けて重ね合わせ、スクリーンに明暗の縞ができることを示しました。ここでは、1色の光と2本の細いスリット（二重スリット）を使います。</p>',
    measure: '<ol><li>カーソル A・B を、明るい縞の中心に合わせる</li><li>A・B の間にある縞の間隔の数を k に入れる</li><li>「いまの値を記録」</li><li>スクリーンまでの距離 L を変えてくり返す</li></ol>',
    analyze: '<p>縞の間隔 Δx が L に比例するかを確かめます。表の右端には λ ＝ dΔx／L で求めた波長が出ます。</p>',
    conclude: '<p>明暗の縞は、2つのスリットからの光の波が強め合い・弱め合うこと（干渉）でしか説明できません。ヤングは 1801〜1803 年ごろの講演と論文でこれを示し、色ごとの光の波長も見積もりました。</p><p>はじめはあまり受け入れられませんでしたが、その後フレネルらの研究によって光の波動説が確立しました。</p>',
  },
  result: rows => rows.length ? `<p>求めた波長の平均 <b>${fmt(rows.reduce((a, r) => a + r.lm, 0) / rows.length, 3)}</b> nm</p><p class="note">設定した光の波長と比べてみましょう。</p>` : '',
});

defineHistory({
  id: 'H-11', sim: 'E-07', preset: { auto: true, fa: 0.8 },
  columns: [
    { key: 'N', label: 'コイルの巻数', sym: 'N', unit: '回', get: (s, p) => p.N, digits: 0 },
    { key: 'f', label: '往復の振動数', sym: 'f', unit: 'Hz', get: (s, p) => p.fa, digits: 1 },
    { key: 'V', label: '起電力の最大値', sym: 'V_max', unit: 'mV', get: s => s.peak * 1000, sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'N', y: 'V', fit: 'prop' } },
  steps: {
    q: '<p>エルステッドは 1820 年、電流が磁場をつくることを発見しました。それなら逆に、磁石で電流をつくることはできないでしょうか。</p>',
    apparatus: '<p>ファラデーは 1831 年、鉄の輪に巻いた2つのコイルの一方の電流を入れたり切ったりした瞬間だけ、もう一方のコイルに電流が流れることを見つけました。磁石をコイルに出し入れしても電流が流れました。</p><p>ここでは、磁石を一定のしかたで往復させ、コイルに生じる起電力の最大値を測ります。</p>',
    measure: '<ol><li>巻数 N を決め、2 秒ほど待ってから「いまの値を記録」</li><li>巻数を変えてくり返す</li><li>往復の振動数（磁石の速さ）を変えて同じように調べる</li></ol>',
    analyze: '<p>起電力の最大値が巻数に比例するか、グラフで確かめます。往復を速くするとどうなるかも比べましょう。</p>',
    conclude: '<p>誘導起電力は、コイルを貫く磁束が変化する速さと巻数に比例しました（ファラデーの電磁誘導の法則）。磁束が変化しないときは電流は流れません。この発見が、発電機や変圧器につながりました。</p>',
  },
  result: (rows, fit) => fit ? `<p>比例定数 <b>${fmt(fit.a, 3)}</b> mV/回</p>` : '',
});

defineHistory({
  id: 'H-12', sim: H_JOULE,
  columns: [
    { key: 'n', label: '落とした回数', sym: 'n', unit: '回', get: s => s.n, digits: 0 },
    { key: 'W', label: 'おもりがした仕事', sym: 'W', unit: 'J', get: s => s.W, sig: 4 },
    { key: 'dT', label: '温度の上昇', sym: 'Δt', unit: 'K', get: s => s.T - s.T0, digits: 3 },
    { key: 'Q', label: '水が得た熱量', sym: 'Q', unit: 'cal', get: (s, p) => p.mw * 1000 * (s.T - s.T0), sig: 4 },
    { key: 'J', label: 'W ÷ Q', sym: 'J', unit: 'J/cal', calc: r => r.W / r.Q, sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'Q', y: 'W', fit: 'prop' } },
  steps: {
    q: '<p>熱は「熱素」という目に見えない物質だと考えられていました。熱はエネルギーの一つの形で、一定の仕事からはいつも同じ量の熱が生じるのではないか。ジュールはこれを確かめようとしました。</p>',
    apparatus: '<p>おもりが落ちると糸が巻き取られ、水の中の羽根車が回ります。羽根が水をかき混ぜ、その摩擦で水温がわずかに上がります。容器は熱が逃げないようにしてあります。</p><p>ジュールは 1845 年ごろからこの羽根車の実験を重ね、1850 年に結果をまとめました。</p>',
    measure: '<ol><li>「おもりを落とす」を押す（落ちきると自動で元の高さに戻る）</li><li>何回か落としたら「いまの値を記録」</li><li>さらに落として記録をくり返す</li></ol>',
    analyze: '<p>おもりがした仕事 W ＝ 2Mgh × 回数、水が得た熱量 Q〔cal〕＝ 水の質量〔g〕× 温度上昇。W と Q のグラフの傾きが、熱の仕事当量 J です。</p>',
    conclude: '<p>仕事と熱はいつも同じ割合で換わりました。ジュールの得た値は約 4.15 J/cal で、現在の値 4.19 J/cal にきわめて近いものでした。</p><p>熱がエネルギーの一つの形であることがわかり、エネルギー保存の法則（熱力学第一法則）が確立されていきました。「熱が逃げる」を入れて測ると、値が大きめにずれることも確かめてみましょう。</p>',
  },
  result: (rows, fit) => fit ? `<p>熱の仕事当量 J ＝ <b>${fmt(fit.a, 3)}</b> J/cal</p>` : '',
});

defineHistory({
  id: 'H-18', sim: H_THOMSON,
  columns: [
    { key: 'Vd', label: '極板の電圧', sym: 'V', unit: 'V', get: (s, p) => p.Vd, digits: 0 },
    { key: 'B0', label: '光点を戻した磁場', sym: 'B_0', unit: 'mT', get: s => s.Bbal, digits: 3 },
    { key: 'Y', label: '電場だけのときのずれ', sym: 'Y', unit: 'mm', get: s => s.Y * 1000, digits: 1 },
    { key: 'v', label: '電子の速さ E₀／B₀', sym: 'v', unit: 'm/s', get: s => s.Ebal / (s.Bbal * 1e-3), sig: 3 },
    { key: 'em', label: '比電荷 e／m', sym: 'e/m', unit: 'C/kg', calc: r => (r.Y / 1000) * r.v * r.v / ((r.Vd / 0.015) * 0.05 * (0.025 + 0.15)), sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'Vd', y: 'em', fit: 'none' } },
  steps: {
    q: '<p>真空にしたガラス管の陰極から出る「陰極線」は、光のような波なのか、電気をもった粒子の流れなのか。粒子なら、その電気量と質量の比はいくらか。</p>',
    apparatus: '<p>陰極線を極板の間に通し、電場と磁場を同時に加えます。電子は上の＋の極板に引かれ、磁場からは下向きの力を受けます。蛍光面に当たった所が光ります。</p>',
    measure: '<ol><li>極板の電圧 V を決める（光点が上にずれる）</li><li>磁場 B を強めていき、光点を中央の 0 mm に戻す（電場と磁場の力がつりあう）</li><li>磁場を 0 に戻し、電場だけのときの光点のずれ Y を読む</li><li>「いまの値を記録」</li><li>極板の電圧を変えてくり返す</li></ol>',
    analyze: '<p>力のつりあい eE ＝ evB から電子の速さ v ＝ E／B。電場だけのときのずれは Y ＝ (e/m)·E·l·(l/2 ＋ L)／v² なので、e/m ＝ Y v² ／ (E l (l/2 ＋ L))。表の右端に計算した値が出ます。条件を変えても同じ値になるでしょうか。</p>',
    conclude: '<p>陰極線は負の電気をもつ粒子の流れで、比電荷 e/m は水素イオンの値よりずっと大きい（現在の値は 1.76×10¹¹ C/kg で、水素イオンの約 1840 倍）ことがわかりました。陰極の金属や管の中の気体を変えても同じ値になったことから、トムソンは 1897 年、あらゆる原子に含まれる共通の粒子だと結論しました。これが電子です。</p>',
  },
  result: rows => { const v = rows.map(r => r.em).filter(Number.isFinite); return v.length ? `<p>比電荷の平均 <b>${fmt(v.reduce((a, b) => a + b, 0) / v.length, 3)}</b> C/kg</p>` : '<p class="note">光点を中央に戻してから、磁場を 0 にして記録してください。</p>'; },
});

defineHistory({
  id: 'H-19', sim: H_MILLIKAN, minRows: 5,
  columns: [
    { key: 'id', label: '油滴の番号', get: s => s.id, digits: 0 },
    { key: 't', label: 'A→B の落下時間', sym: 't', unit: 's', get: s => s.tFall, digits: 2 },
    { key: 'V', label: '静止させた電圧', sym: 'V', unit: 'V', get: (s, p) => (p.sw === 'on' ? p.V : NaN), digits: 0 },
    { key: 'r', label: '油滴の半径', sym: 'r', unit: 'μm', calc: r => Math.sqrt(9 * 1.82e-5 * (1e-3 / r.t) / (2 * 920 * 9.8)) * 1e6, sig: 3 },
    { key: 'q', label: '油滴の電荷', sym: 'q', unit: '×10⁻¹⁹ C', calc: r => { const rr = r.r * 1e-6, m = 4 / 3 * Math.PI * rr * rr * rr * 920; return m * 9.8 * 0.016 / r.V / 1e-19; }, sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'id', y: 'q', fit: 'none' } },
  steps: {
    q: '<p>電気の量には、それ以上分けられない最小の単位があるのでしょうか。あるとすれば、その大きさはいくらでしょうか。</p>',
    apparatus: '<p>霧吹きで油のとても細かいしずくを2枚の極板の間に入れ、横から光を当てて顕微鏡でのぞきます。しずくは霧吹きのときに帯電しています。極板に電圧をかけると、電場の力が重力と逆向きにはたらきます。</p><p>油の密度 920 kg/m³、空気の粘性係数 1.82×10⁻⁵ Pa·s、極板の間隔 16 mm とします。</p>',
    measure: '<ol><li>電圧を「切る」にして、油滴が A から B まで落ちる時間を測る（自動で表示）</li><li>「かける」にして電圧を調節し、油滴を止める（速さがほぼ 0）</li><li>「いまの値を記録」</li><li>「新しい油滴を入れる」で、5 個以上の油滴を測る</li></ol>',
    analyze: '<p>電圧がないとき、重力と空気の抵抗力がつりあって一定の速さ v で落ちます（mg ＝ 6πηrv）。これから半径 r と質量 m がわかります。止まったときは qV/d ＝ mg なので q ＝ mgd／V。</p><p>記録表に計算した電荷 q が出ます。グラフの点が、いくつかの決まった高さに並んでいないか見てください。それらはある数の整数倍になっていないでしょうか。</p>',
    conclude: '<p>どの油滴の電荷も、約 1.6×10⁻¹⁹ C の整数倍でした。電気量には最小の単位があり、これを電気素量 e といいます。ミリカンは 1909 年から 1913 年にかけて、何千もの油滴でこの測定を重ねました。</p><p>現在、電気素量は e ＝ 1.602176634×10⁻¹⁹ C と定められています。</p>',
  },
  result: rows => { const qs = rows.map(r => r.q).filter(Number.isFinite).sort((a, b) => a - b); return qs.length ? `<p>小さい順の電荷：${qs.map(q => fmt(q, 3)).join('、')}（×10⁻¹⁹ C）</p>` : ''; },
});

defineHistory({
  id: 'H-20', sim: H_RUTHERFORD, minRows: 4,
  columns: [
    { key: 'phi', label: '検出器の角度', sym: 'φ', unit: '°', get: (s, p) => p.phi, digits: 0 },
    { key: 'n', label: '1分あたりの数', sym: 'n', unit: '個/分', get: s => (s.ct > 0 ? s.N / s.ct : NaN), sig: 3 },
    { key: 'ns', label: 'n × sin⁴(φ/2)', calc: r => r.n * Math.pow(Math.sin(r.phi * DEG / 2), 4), sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'phi', y: 'ns', fit: 'none' } },
  steps: {
    q: '<p>原子の中で、正の電気と質量はどのように分布しているのでしょうか。トムソンは、正の電気が原子全体に広がり、その中に電子が散らばっていると考えました（ぶどうパン模型）。</p>',
    apparatus: '<p>放射性物質から出る α 線を薄い金箔に当てます。α 粒子が硫化亜鉛の蛍光板に当たると小さく光るので、それを顕微鏡でのぞいて数えます。顕微鏡は金箔のまわりを回せます。</p><p>この実験は 1909 年からガイガーとマースデンが行い、1911 年にラザフォードが結果を説明しました。</p>',
    measure: '<ol><li>検出器の角度 φ を決め、しばらく数える</li><li>「いまの値を記録」</li><li>角度を 10°, 20°, 40°, 60°, 90°, 120°, 150° などに変えてくり返す</li><li>模型を「トムソン」にして、大きい角度で光が見えるか確かめる</li></ol>',
    analyze: '<p>ラザフォードの計算では、1分あたりの数 n は 1／sin⁴(φ/2) に比例します。記録表の右端 n × sin⁴(φ/2) が角度によらずほぼ一定なら、計算と一致しています。</p>',
    conclude: '<p>わずかですが、90° 以上の大きな角度ではね返る α 粒子がありました。正の電気が原子全体に広がっている模型では、α 粒子はほとんど曲がらないはずです。</p><p>ラザフォードは、正の電気と質量のほとんどが原子の中心のごく小さな部分に集まっていると結論しました。これが原子核です。原子核の大きさは原子の約 1 万〜10 万分の 1 です。</p>',
  },
  result: rows => { const v = rows.map(r => r.ns).filter(Number.isFinite); return v.length ? `<p>n × sin⁴(φ/2) の値：${v.map(x => fmt(x, 2)).join('、')}</p>` : ''; },
});

defineHistory({
  id: 'H-21', sim: H_FRANCK, minRows: 3,
  columns: [
    { key: 'k', label: '谷の番号', sym: 'k', get: (s, p) => p.k, digits: 0 },
    { key: 'V', label: '谷の電圧', sym: 'V', unit: 'V', get: (s, p) => p.V, digits: 2 },
  ],
  graph: { mode: 'table', table: { x: 'k', y: 'V', fit: 'lin' } },
  steps: {
    q: '<p>原子がエネルギーを受け取るとき、その量はどんな値でもよいのでしょうか。それとも決まった値だけなのでしょうか。</p>',
    apparatus: '<p>水銀の蒸気を入れた管の中で、陰極 K から出た電子を格子 G との間の電圧で加速します。G を通りぬけた電子のうち、1.5 V の逆向きの電圧に打ち勝てたものだけが陽極 P に届いて電流になります。</p>',
    measure: '<ol><li>「0 V から 30 V まで変える」を押し、グラフで電流の変化を見る</li><li>電圧のつまみを動かして、電流が谷になる電圧を探す</li><li>谷の番号 k を合わせて「いまの値を記録」</li><li>3 つ以上の谷を記録する</li></ol>',
    analyze: '<p>谷の番号 k と谷の電圧 V のグラフの傾きが、谷と谷の間隔です。</p>',
    conclude: '<p>電流はほぼ 4.9 V ごとに落ちこみました。電子は 4.9 eV 以上のエネルギーをもつと、水銀原子にちょうど 4.9 eV を渡してしまいます。原子のエネルギーはとびとびの値しかとれないことを示す実験で、1913 年のボーアの原子模型を裏づけました。</p><p>フランクとヘルツは 1914 年にこの結果を発表し（はじめは電離のエネルギーと考えていました）、1925 年にノーベル物理学賞を受けました。</p>',
  },
  result: (rows, fit) => fit ? `<p>谷の間隔 <b>${fmt(fit.a, 3)}</b> V</p>` : '',
});

defineHistory({
  id: 'H-22', sim: 'A-01', preset: { lam: 400, V: -0.5, W: 2.29 },
  columns: [
    { key: 'nu', label: '光の振動数', sym: 'ν', unit: '×10¹⁴ Hz', get: (s, p) => 2.998e8 / (p.lam * 1e-9) / 1e14, sig: 3 },
    { key: 'V0', label: '阻止電圧', sym: 'V_0', unit: 'V', get: (s, p) => -p.V, digits: 2 },
  ],
  graph: { mode: 'table', table: { x: 'nu', y: 'V0', fit: 'lin' } },
  steps: {
    q: '<p>アインシュタインは 1905 年、光は hν のエネルギーをもつ粒（光子）として金属に吸収されると考えました。それなら、飛び出す電子の最大のエネルギーは、光の振動数 ν とともに直線的に増えるはずです。本当でしょうか。</p>',
    apparatus: '<p>真空にした光電管の陰極に1色の光を当て、陽極の電圧を負にしていきます。電流がちょうど 0 になる電圧の大きさを阻止電圧 V₀ といい、eV₀ が飛び出した電子の運動エネルギーの最大値です。</p>',
    measure: '<ol><li>光の波長を決める</li><li>陽極の電圧を下げていき、光電流がちょうど 0 になる電圧に合わせる</li><li>「いまの値を記録」</li><li>波長を変えて、4 回以上くり返す</li></ol>',
    analyze: '<p>横軸に振動数 ν、縦軸に阻止電圧 V₀ をとると直線になり、その傾きは h／e です。プランク定数は h ＝ e × 傾き で求められます（e ＝ 1.60×10⁻¹⁹ C）。</p>',
    conclude: '<p>阻止電圧は振動数の1次関数になり、傾きから求めた h は、熱放射の研究で得られていた値と一致しました。ミリカン自身は光子の考えに疑問をもっていましたが、1916 年に発表したこの精密な測定は、アインシュタインの式を裏づけるものになりました。</p>',
  },
  result: (rows, fit) => fit && fit.a > 0 && rows.filter(r => r.V0 > 0).length >= 2 ? `<p>傾き ${fmt(fit.a, 3)} ×10⁻¹⁴ V·s → h ＝ <b>${fmt(fit.a * 1e-14 * 1.602e-19, 3)}</b> J·s</p><p class="note">現在の値 6.63×10⁻³⁴ J·s と比べてみましょう。切片から仕事関数も求められます。</p>` : '',
});

