'use strict';
/* ============================================================
   電気と磁気（続き）
   ============================================================ */

/* ---------- E-04 ジュール熱 ---------- */
/* 水が得た熱（温度を上げるのに使った分）：蒸発した水も 20 ℃ → 100 ℃ に温められてから蒸発したので、その分も数える */
function e4WaterHeat(s, p) { const mw = Math.max(1, p.m - s.mv); return s.mv * 4.19 * 80 + mw * 4.19 * (s.T - 20); }
defineSim({
  id: 'E-04', title: 'ジュール熱',
  lead: '水に入れた電熱線に電流を流し、水温の上がり方を調べます。電熱線で発生する熱 Q ＝ VIt と、水が得た熱 mcΔt を比べてください。',
  timeScale: 10, dt: 0.05, speeds: [0.5, 1, 2, 5], clockDigits: 0, watchDigits: 1,
  params: [
    { key: 'sw', label: '電源', type: 'seg', value: 'on', options: [{ label: '切る', value: 'off' }, { label: '入れる', value: 'on' }] },
    { key: 'V', label: '電圧', sym: 'V', unit: 'V', min: 0, max: 12, step: 0.5, value: 6, reset: true },
    { key: 'R', label: '電熱線の抵抗', sym: 'R', unit: 'Ω', min: 1, max: 20, step: 0.5, value: 4, reset: true },
    { key: 'm', label: '水の質量', sym: 'm', unit: 'g', min: 50, max: 300, step: 10, value: 100, reset: true },
    { key: 'loss', label: 'まわりへ熱が逃げる', type: 'check', value: false },
  ],
  graph: { x: 't', y: 'T' },
  columns: [
    { key: 'I', label: '電流', sym: 'I', unit: 'A', get: (s, p) => p.V / p.R, sig: 3 },
    { key: 't', label: '電流を流した時間', sym: 't', unit: 's', get: s => s.on, digits: 0 },
    { key: 'Q', label: '発生した熱 VIt', sym: 'Q', unit: 'J', get: s => s.E, sig: 4 },
    { key: 'dT', label: '温度の上昇', sym: 'Δt', unit: 'K', get: s => s.T - 20, digits: 2 },
  ],
  /* 水の比熱 4.19 J/(g·K)、電熱線と容器の熱容量 15 J/K。100 ℃ になったら沸騰し、それ以上の熱は水を蒸発させる（蒸発熱 2260 J/g） */
  init() { return { T: 20, E: 0, on: 0, stir: 0, Qc: 0, Qloss: 0, Qvap: 0, mv: 0 }; },
  update(s, p, dt) {
    const mw = Math.max(1, p.m - s.mv), Cw = mw * 4.19 + 15;
    let q = 0;
    if (p.sw === 'on') { const P = p.V * p.V / p.R; q = P * dt; s.E += q; s.on += dt; }
    if (p.loss) { const ql = 0.6 * (s.T - 20) * dt; s.Qloss += ql; q -= ql; }
    if (s.T >= 100 && q > 0) { s.Qvap += q; s.mv = Math.min(p.m - 1, s.mv + q / 2260); }
    else { s.T += q / Cw; if (s.T > 100) { s.Qvap += (s.T - 100) * Cw; s.mv += (s.T - 100) * Cw / 2260; s.T = 100; } }
    s.stir += dt;
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h, narrow = W < 620, on = p.sw === 'on' && p.V > 0, Pw = p.V * p.V / p.R, boil = s.T >= 99.95;
    /* 配置：左に電源、まん中にビーカー、右（せまい画面では下）に熱の内訳 */
    const bw = narrow ? Math.min(160, W * 0.4) : Math.min(210, W * 0.22), bh = narrow ? Math.min(Hh * 0.33, 170) : Math.min(Hh * 0.56, 300);
    const bx = narrow ? W * 0.6 : W * 0.42, by = narrow ? 100 : Math.max(110, (Hh - bh) / 2 + 10);
    const Bk = drawBeaker(g, bx, by, bw, bh);
    const lev = Math.max(0.2, 1 - s.mv / p.m * 0.6), ySurf = Bk.bot - (Bk.bot - by) * 0.78 * lev;
    drawWater(g, Bk.l, Bk.r, ySurf, Bk.bot, { wave: boil ? 2.5 : 0.8, t: s.stir });
    /* 電熱線（底の近く、まん中）と導線 */
    const hx0 = Bk.l + bw * 0.36, hx1 = Bk.r - bw * 0.26, cy = Bk.bot - Math.min(34, bh * 0.14);
    const pts = []; for (let i = 0; i <= 18; i++) pts.push([hx0 + (hx1 - hx0) * i / 18, cy + (i % 2 ? -8 : 8)]);
    if (on) { g.save(); g.shadowColor = '#ff5a1f'; g.shadowBlur = clamp(Pw / 4, 2, 16); D.poly(g, pts, mixHex('#c2410c', '#ff7a2f', clamp(Pw / 60, 0, 1)), 3); g.restore(); }
    else D.poly(g, pts, C('ink-2'), 2.4);
    if (on) drawBubbles(g, hx0, hx1, ySurf + 6, cy, s.stir, Math.round(clamp(Pw / 8, 2, boil ? 16 : 10)), 7);
    if (boil) drawSteam(g, Bk.l + 10, Bk.r - 10, by - 4, s.stir, 1);
    /* 電源装置 */
    const pw = narrow ? 92 : 104, ph = narrow ? 62 : 72, px = narrow ? 14 : Math.max(16, bx - bw / 2 - pw - Math.min(120, W * 0.1)), py = narrow ? 18 : by - ph - 26;
    const wy1 = py + ph * 0.35, wy2 = py + ph * 0.7, rimY = by - 16;
    kWire(g, [[hx0, cy], [hx0, rimY], [hx0 - 4, rimY - 10], [px + pw + 2, rimY - 10], [px + pw + 2, wy2], [px + pw, wy2]], C('ink'));
    kWire(g, [[hx1, cy], [hx1, rimY - 22], [px + pw + 14, rimY - 22], [px + pw + 14, wy1], [px + pw, wy1]], C('ink'));
    kBox(g, px, py, pw, ph, '#e9e4d8', { r: 7 });
    D.rect(g, px + 8, py + 8, pw - 16, ph * 0.42, '#20262c');
    D.text(g, `${fmtFix(on ? p.V : 0, 1)} V`, px + pw / 2, py + 8 + ph * 0.3, { size: narrow ? 13 : 15, weight: 700, align: 'center', color: '#7dff9a' });
    D.text(g, `${fmtFix(on ? p.V / p.R : 0, 2)} A`, px + pw / 2, py + ph - 9, { size: 12, weight: 700, align: 'center', color: '#3a342a' });
    /* ガラス棒と温度計 */
    /* ガラス棒：ビーカーのふちに立てかけ、下の端を左右にゆらしてかき混ぜる */
    const sw = Math.sin(s.stir * 3) * bw * 0.05;
    { const xb = Bk.r - bw * 0.22 + sw, yb = Bk.bot - 8, xr = Bk.r - 2, yr = by - 2, k = 0.22;   // 下の端・ふちに当たる点
      drawGlassRod(g, xr + (xr - xb) * k, yr + (yr - yb) * k, xb, yb); }
    const thx = Bk.l + bw * 0.12;
    drawThermometer(g, thx, by - 36, Bk.bot - 26, s.T, 0, 100, '', { inset: true });
    drawBeakerShine(g, Bk);
    if (boil) kLabel(g, '沸騰中（100 ℃ より上がらない）', bx, by - 34, { size: 11, align: 'center', color: '#d6542b', weight: 700 });
    /* 水温と熱の内訳 */
    const rx = narrow ? 16 : bx + bw / 2 + 36, rw = narrow ? W - 32 : W - rx - 20, ry = narrow ? Bk.bot + 28 : by + 4;
    D.text(g, '水温', rx, ry, { size: 12, color: C('ink-2') });
    D.text(g, `${fmtFix(s.T, 2)} ℃`, rx, ry + 28, { size: 24, weight: 800, color: C('q-heat') });
    D.text(g, `（はじめ 20.00 ℃、上昇 ${fmtFix(s.T - 20, 2)} K）`, rx, ry + 46, { size: 11, color: C('ink-2') });
    const Qc = 15 * (s.T - 20);
    const items = [
      ['水が得た熱 mcΔt', Math.max(0, e4WaterHeat(s, p)), '#2a9df4'],
      ['容器と電熱線が得た熱', Math.max(0, Qc), '#8a94a0'],
    ];
    if (s.Qvap > 0.5) items.push(['水の蒸発に使われた熱', s.Qvap, '#a35ad6']);
    if (p.loss || s.Qloss > 0.5) items.push(['まわりへ逃げた熱', Math.max(0, s.Qloss), '#e8833a']);
    const by0 = ry + 70, barH = 14, gap = 30, mx = Math.max(1, s.E);
    D.text(g, `発生した熱 Q ＝ VIt ＝ ${fmt(s.E, 4)} J`, rx, by0, { size: 12, weight: 700 });
    D.rect(g, rx, by0 + 6, rw, barH, rgba(C('q-heat'), 0.85));
    D.text(g, 'その行き先', rx, by0 + 6 + barH + 20, { size: 11, color: C('ink-2') });
    let x = rx; const yb = by0 + barH + 32;
    for (const [lab, v, col] of items) { const w = rw * v / mx; if (w > 0.5) D.rect(g, x, yb, w, barH, col); x += w; }
    D.rect(g, rx, yb, rw, barH, null, C('rule'));
    items.forEach(([lab, v, col], k) => {
      const yy = yb + barH + 20 + k * 18;
      D.rect(g, rx, yy - 9, 10, 10, col);
      n1FitText(g, `${lab}　${fmt(v, 4)} J`, rx + 16, yy, rw - 16, { size: 11.5 });
    });
    void gap;
  },
  readouts(s, p) {
    const I = p.V / p.R;
    const out = [
      { label: '電流', sym: 'I', v: p.sw === 'on' ? I : 0, unit: 'A', sig: 3 },
      { label: '電力 VI', sym: 'P', v: p.sw === 'on' ? p.V * I : 0, unit: 'W', sig: 3 },
      { label: '電流を流した時間', sym: 't', v: s.on, unit: 's', digits: 0 },
      { label: '発生した熱 VIt', sym: 'Q', v: s.E, unit: 'J', sig: 4 },
      { label: '水が得た熱 mcΔt', v: e4WaterHeat(s, p), unit: 'J', sig: 4 },
      { label: '水温', sym: 't_w', v: s.T, unit: '℃', digits: 2 },
    ];
    if (s.mv > 0.01) out.push({ label: '蒸発した水', v: s.mv, unit: 'g', sig: 3 });
    return out;
  },
  readNote: '電熱線と容器も熱を受け取るため（熱容量 15 J/K とします）、水が得た熱は発生した熱より少し小さくなります。水は 100 ℃ で沸騰し、それ以上の熱は水の蒸発に使われます。',
  series: [{ key: 'T', label: '水温', sym: 't', unit: '℃', color: 'q-heat', get: s => s.T }, { key: 'Q', label: '発生した熱', sym: 'Q', unit: 'J', get: s => s.E }],
});

/* ---------- E-05 電流がつくる磁場 ---------- */
defineSim({
  id: 'E-05', title: '電流がつくる磁場',
  lead: '電流のまわりに方位磁針を並べて、磁場の向きを調べます。直線電流は真上から、円形電流とソレノイドは中心を通る断面で見ています。観測点はドラッグで動かせます。',
  worldUnit: 'cm', speeds: [1], tools: ['ruler'],
  params: [
    { key: 'mode', label: '電流の形', type: 'seg', value: 'line', reset: true, options: [{ label: '直線電流', value: 'line' }, { label: '円形電流', value: 'loop' }, { label: 'ソレノイド', value: 'sol' }] },
    { key: 'I', label: '電流（＋は紙面の裏から表へ／図の矢印の向き）', sym: 'I', unit: 'A', min: -20, max: 20, step: 0.5, value: 10 },
    { key: 'a', label: '円の半径', sym: 'r', unit: 'cm', min: 2, max: 8, step: 0.5, value: 5, show: p => p.mode !== 'line' },
    { key: 'n', label: '1 cm あたりの巻数', sym: 'n', unit: '回/cm', min: 1, max: 20, step: 1, value: 5, show: p => p.mode === 'sol' },
    { key: 'earth', label: '地磁気（北向き 3×10⁻⁵ T）を加える', type: 'check', value: false, show: p => p.mode === 'line' },
    { key: 'comp', label: '方位磁針', type: 'check', value: true, group: '表示' },
    { key: 'flines', label: '磁力線', type: 'check', value: true, group: '表示', color: 'q-mag' },
  ],
  columns: [
    { key: 'I', label: '電流', sym: 'I', unit: 'A', get: (s, p) => p.I, digits: 1 },
    { key: 'r', label: '導線からの距離', sym: 'r', unit: 'cm', get: s => Math.hypot(s.P.x, s.P.y), sig: 3 },
    { key: 'B', label: '磁束密度', sym: 'B', unit: 'μT', get: (s, p) => e5B(s, p, s.P.x, s.P.y, true).B * 1e6, sig: 3 },
    { key: 'ang', label: '方位磁針の振れ（北から）', sym: 'φ', unit: '°', get: (s, p) => e5Angle(s, p), digits: 1 },
  ],
  graph: { mode: 'table', table: { x: 'I', y: 'B', fit: 'prop' } },
  init(p) { return { P: p.mode === 'line' ? (p.oersted ? { x: 0, y: 4 } : { x: 4, y: 0 }) : { x: 0, y: 0 }, key: '' }; },
  update() {},
  draw(g, s, p, st) {
    st.fit(-16, 16, -10, 10, { l: 10, r: 10, t: 10, b: 10 });
    st.paper(); st.cellNote();
    const key = [p.mode, p.I, p.a, p.n, p.earth].join('|');
    if (s.key !== key) { s.key = key; e5Prep(s, p); }
    if (p.mode === 'line') {
      D.circle(g, st.X(0), st.Y(0), 9, C('field'), C('ink'), 1.8);
      if (p.I > 0) D.circle(g, st.X(0), st.Y(0), 3, C('ink')); else if (p.I < 0) { D.line(g, st.X(0) - 5, st.Y(0) - 5, st.X(0) + 5, st.Y(0) + 5, C('ink'), 1.6); D.line(g, st.X(0) - 5, st.Y(0) + 5, st.X(0) + 5, st.Y(0) - 5, C('ink'), 1.6); }
      D.text(g, p.I >= 0 ? '電流：紙面の裏から表へ ⊙' : '電流：紙面の表から裏へ ⊗', 12, 22, { size: 12, color: C('ink-2'), bg: rgba(C('sheet'), 0.85) });
      D.text(g, '北', st.w - 22, 22, { size: 12, weight: 700, align: 'center' }); D.arrow(g, st.w - 22, 48, st.w - 22, 28, C('ink'), 1.5, 7);
      if (p.flines && p.I !== 0) for (const R of [2, 4, 6, 8, 11, 14]) {
        D.circle(g, st.X(0), st.Y(0), st.L(R), null, rgba(C('q-mag'), 0.7), 1.2);
        const ang = Math.PI / 4, dir = Math.sign(p.I);
        const x = st.X(R * Math.cos(ang)), y = st.Y(R * Math.sin(ang));
        D.arrow(g, x, y, x - dir * 8 * Math.sin(ang) * 1, y - dir * 8 * Math.cos(ang), C('q-mag'), 1.4, 7);
      }
    } else {
      for (const lp of s.loops) {
        for (const [yy, out] of [[lp.a, true], [-lp.a, false]]) {
          const X = st.X(lp.x), Y = st.Y(yy), o = p.I >= 0 ? out : !out;
          D.circle(g, X, Y, 5, C('field'), C('ink'), 1.2);
          if (o) D.circle(g, X, Y, 1.8, C('ink')); else { D.line(g, X - 3, Y - 3, X + 3, Y + 3, C('ink')); D.line(g, X - 3, Y + 3, X + 3, Y - 3, C('ink')); }
        }
      }
      D.text(g, '上の導線は電流が手前へ ⊙、下の導線は奥へ ⊗（電流が＋のとき）', 12, 22, { size: 12, color: C('ink-2'), bg: rgba(C('sheet'), 0.85) });
      if (p.flines) { g.save(); g.strokeStyle = rgba(C('q-mag'), 0.75); g.lineWidth = 1.2; for (const ln of s.lines) { g.beginPath(); ln.forEach(([x, y], i) => i ? g.lineTo(st.X(x), st.Y(y)) : g.moveTo(st.X(x), st.Y(y))); g.stroke(); } g.restore(); }
    }
    if (p.comp) for (const c of s.comps) {
      const X = st.X(c.x), Y = st.Y(c.y), L = 11;
      if (Math.hypot(c.x, c.y) < 1.2 && p.mode === 'line') continue;
      if (p.oersted && Math.hypot(c.x - s.P.x, c.y - s.P.y) < 2.6) continue;
      D.circle(g, X, Y, 13, rgba(C('sheet'), 0.8), C('ink-3'), 1);
      if (c.B < 1e-12) continue;
      const ux = c.bx / c.B, uy = c.by / c.B;
      D.poly(g, [[X + ux * L, Y - uy * L], [X - uy * 3, Y - ux * 3], [X + uy * 3, Y + ux * 3]], null, 1, true, C('q-pos'));
      D.poly(g, [[X - ux * L, Y + uy * L], [X - uy * 3, Y - ux * 3], [X + uy * 3, Y + ux * 3]], null, 1, true, C('ink-3'));
    }
    const pb = e5B(s, p, s.P.x, s.P.y, true), X = st.X(s.P.x), Y = st.Y(s.P.y);
    if (p.oersted) {
      /* エルステッドの実験：観測点に大きな方位磁針を置き、北からの振れを読む */
      const R = 30;
      D.circle(g, X, Y, R, rgba(C('sheet'), 0.94), C('ink'), 1.5);
      for (let a = 0; a < 360; a += 30) { const r = a * DEG; D.line(g, X + Math.sin(r) * (R - 5), Y - Math.cos(r) * (R - 5), X + Math.sin(r) * R, Y - Math.cos(r) * R, C('ink-2')); }
      D.line(g, X, Y - R - 8, X, Y + R + 4, C('ink-3'), 1, [3, 3]);
      D.text(g, '北', X, Y - R - 12, { size: 11, align: 'center', color: C('ink-2') });
      if (pb.B > 0) {
        const ux = pb.bx / pb.B, uy = pb.by / pb.B, L = R - 6, ang = Math.atan2(pb.bx, pb.by);
        D.poly(g, [[X + ux * L, Y - uy * L], [X - uy * 4, Y - ux * 4], [X + uy * 4, Y + ux * 4]], null, 1, true, C('q-pos'));
        D.poly(g, [[X - ux * L, Y + uy * L], [X - uy * 4, Y - ux * 4], [X + uy * 4, Y + ux * 4]], null, 1, true, C('ink-3'));
        if (Math.abs(ang) > 0.01) { g.save(); g.strokeStyle = C('q-force'); g.lineWidth = 1.6; g.beginPath(); g.arc(X, Y, R + 8, -Math.PI / 2, -Math.PI / 2 + ang, ang < 0); g.stroke(); g.restore(); }
        D.text(g, `φ ＝ ${fmtFix(Math.abs(ang) / DEG, 1)}°`, X + R + 14, Y - R + 6, { size: 13, weight: 700, color: C('q-force'), bg: rgba(C('sheet'), 0.85) });
      }
      D.circle(g, X, Y, 2.5, C('ink'));
      D.text(g, '観測点の方位磁針（ドラッグで動かせます）', X - R, Y + R + 18, { size: 11, color: C('ink-2'), bg: rgba(C('sheet'), 0.85) });
    } else {
      D.circle(g, X, Y, 6, C('sheet'), C('q-vel'), 2);
      if (pb.B > 0) { const L = clamp(10 + 12 * Math.log10(pb.B / 1e-6 + 1), 6, 70); D.arrow(g, X, Y, X + pb.bx / pb.B * L, Y - pb.by / pb.B * L, C('q-mag'), 2.2); }
      D.text(g, '観測点', X + 8, Y - 8, { size: 11, color: C('q-vel'), bg: rgba(C('sheet'), 0.8) });
    }
  },
  pointer: {
    hover(s, p, w, r) { return Math.hypot(w.px - r.stage.X(s.P.x), w.py - r.stage.Y(s.P.y)) < (p.oersted ? 30 : 12) ? 'grab' : ''; },
    down(s, p, w, r) { return Math.hypot(w.px - r.stage.X(s.P.x), w.py - r.stage.Y(s.P.y)) < (p.oersted ? 32 : 16); },
    move(s, p, w) { s.P.x = clamp(w.x, -15.5, 15.5); s.P.y = clamp(w.y, -9.5, 9.5); },
  },
  readouts(s, p) {
    const b = e5B(s, p, s.P.x, s.P.y, false), out = [{ label: '観測点の磁束密度（電流による分）', sym: 'B', v: b.B * 1e6, unit: 'μT', sig: 3 }];
    if (p.mode === 'line') { const r = Math.hypot(s.P.x, s.P.y) / 100; out.push({ label: '導線からの距離', sym: 'r', v: r * 100, unit: 'cm', sig: 3 }, { label: '式 μ₀I／2πr の値', v: MU0 * Math.abs(p.I) / (TAU * r) * 1e6, unit: 'μT', sig: 3 }); if (p.earth) out.push({ label: '方位磁針の振れ（北から）', v: e5Angle(s, p), unit: '°', digits: 1 }); }
    else if (p.mode === 'loop') out.push({ label: '中心での式 μ₀I／2r の値', v: MU0 * Math.abs(p.I) / (2 * p.a / 100) * 1e6, unit: 'μT', sig: 3 });
    else out.push({ label: '内部での式 μ₀nI の値', v: MU0 * p.n * 100 * Math.abs(p.I) * 1e6, unit: 'μT', sig: 3 });
    return out;
  },
  readNote: '磁束密度の単位 μT はマイクロテスラ（10⁻⁶ T）。地球の磁場は日本付近で水平方向に約 30 μT です。',
  series: [],
});
function e5Prep(s, p) {
  s.loops = [];
  if (p.mode === 'loop') s.loops.push({ x: 0, a: p.a, w: 1 });
  if (p.mode === 'sol') { const len = 20, K = 16; for (let k = 0; k < K; k++) s.loops.push({ x: -len / 2 + len * (k + 0.5) / K, a: p.a, w: p.n * len / K }); }
  s.comps = [];
  for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) { const x = i * 4.4, y = j * 3.8; const b = e5B(s, p, x, y, true); s.comps.push({ x, y, bx: b.bx, by: b.by, B: b.B }); }
  s.lines = [];
  if (p.mode !== 'line' && p.I !== 0) {
    const seeds = []; for (let k = 1; k <= 5; k++) seeds.push([0, p.a * k / 6]); for (let k = 1; k <= 5; k++) seeds.push([0, -p.a * k / 6]);
    for (const [sx, sy] of seeds) for (const dir of [1, -1]) {
      let x = sx, y = sy; const ln = [[x, y]];
      for (let i = 0; i < 420; i++) {
        const b = e5B(s, p, x, y, false); if (b.B === 0) break;
        const h = 0.18 * dir;
        const mx = x + h / 2 * b.bx / b.B, my = y + h / 2 * b.by / b.B;
        const b2 = e5B(s, p, mx, my, false); if (b2.B === 0) break;
        x += h * b2.bx / b2.B; y += h * b2.by / b2.B;
        ln.push([x, y]);
        if (Math.abs(x) > 17 || Math.abs(y) > 11) break;
        if (i > 20 && Math.hypot(x - sx, y - sy) < 0.2) break;
        let near = false; for (const lp of s.loops) if (Math.hypot(x - lp.x, Math.abs(y) - lp.a) < 0.3) near = true; if (near) break;
      }
      s.lines.push(dir > 0 ? ln : ln);
    }
  }
}
/* 点 (x, y)〔cm〕の磁束密度〔T〕。直線電流は紙面に垂直、円形電流は軸が x 方向 */
function e5B(s, p, x, y, withEarth) {
  let bx = 0, by = 0;
  if (p.mode === 'line') {
    const r = Math.hypot(x, y) / 100;
    if (r > 1e-4) { const B = MU0 * p.I / (TAU * r); bx = -B * (y / 100) / r; by = B * (x / 100) / r; }
    if (withEarth && p.earth) by += 3e-5;
  } else {
    const X = x / 100, Y = y / 100, M = 40;
    for (const lp of s.loops || []) {
      const a = lp.a / 100, x0 = lp.x / 100, I = p.I * lp.w;
      for (let k = 0; k < M; k++) {
        const ph = TAU * (k + 0.5) / M, dph = TAU / M;
        const qx = x0, qy = a * Math.cos(ph), qz = a * Math.sin(ph);
        const lx = 0, ly = -a * Math.sin(ph) * dph, lz = a * Math.cos(ph) * dph;
        const rx = X - qx, ry = Y - qy, rz = -qz, r2 = rx * rx + ry * ry + rz * rz, r3 = Math.pow(r2, 1.5);
        if (r2 < 1e-8) continue;
        const cx = ly * rz - lz * ry, cy = lz * rx - lx * rz;
        bx += 1e-7 * I * cx / r3; by += 1e-7 * I * cy / r3;
      }
    }
  }
  return { bx, by, B: Math.hypot(bx, by) };
}
function e5Angle(s, p) { const b = e5B(s, p, s.P.x, s.P.y, true); return Math.atan2(b.bx, b.by) / DEG; }

/* ---------- E-08 発電機と交流 ---------- */
const E8_RL = 20;   // 豆電球の抵抗〔Ω〕
defineSim({
  id: 'E-08', title: '発電機と交流',
  lead: '磁石の間でコイルを回すと、コイルの辺が磁場を横切って起電力が生じます。左は斜めから見た発電機、右は回転軸の方向から見た図です。右の図をドラッグすると、手でコイルを回せます。',
  dt: 1 / 600, speeds: [0.25, 0.5, 1],
  params: [
    { key: 'drive', label: '回し方', type: 'seg', value: 'motor', options: [{ label: '一定の速さで回す', value: 'motor' }, { label: '手で回す（右の図をドラッグ）', value: 'hand' }] },
    { key: 'f', label: '1 秒あたりの回転数', sym: 'f', unit: 'Hz', min: 0.1, max: 3, step: 0.05, value: 0.4, show: p => p.drive === 'motor' },
    { key: 'B', label: '磁束密度', sym: 'B', unit: 'T', min: 0.05, max: 1, step: 0.05, value: 0.4 },
    { key: 'N', label: 'コイルの巻数', sym: 'N', unit: '回', min: 10, max: 500, step: 10, value: 200 },
    { key: 'S', label: 'コイルの面積', sym: 'S', unit: 'cm²', min: 20, max: 400, step: 10, value: 100 },
    { key: 'ring', label: '電気を取り出すしくみ', type: 'seg', value: 'slip', options: [{ label: 'スリップリング（交流）', value: 'slip' }, { label: '整流子（直流）', value: 'comm' }] },
    { key: 'vel', label: '辺の速度とその分け方', type: 'check', value: true, group: '表示', color: 'q-vel' },
    { key: 'area', label: '磁束（コイルを貫く磁力線）', type: 'check', value: true, group: '表示', color: 'q-mag' },
  ],
  graph: { x: 't', y: 'V' },
  init() { return { th: 0, w: 0, hist: [], phC: 0, phE: 0, drag: null, lastSample: -1 }; },
  update(s, p, dt) {
    if (p.drive === 'motor') { s.w = TAU * p.f; s.th += s.w * dt; }
    else if (s.drag) {
      let d = s.drag.target - s.th; d = Math.atan2(Math.sin(d), Math.cos(d));
      const wNew = d / Math.max(dt, 0.02);
      s.w = lerp(s.w, wNew, 0.25); s.th += s.w * dt;
    } else { s.w *= Math.exp(-dt / 1.2); s.th += s.w * dt; }   // 手をはなすと、摩擦でだんだん止まる
    const V = e8Out(s, p), Ic = e8Emf(s, p) / E8_RL;
    s.phC += Ic * dt; s.phE += V / E8_RL * dt;
    if (s.t - s.lastSample >= 1 / 200) { s.lastSample = s.t; s.hist.push([s.t, p.B * p.S * 1e-4 * Math.cos(s.th) * 1000, V]); }
    while (s.hist.length && s.hist[0][0] < s.t - 8) s.hist.shift();
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h;
    const narrow = W < 640;
    const topH = Hh * (narrow ? 0.7 : 0.66);
    const leftW = narrow ? W : W * 0.6;
    e8Draw3D(g, s, p, narrow ? W * 0.02 : 0, 0, leftW, narrow ? topH * 0.62 : topH);
    if (narrow) e8DrawEnd(g, s, p, W * 0.5, topH * 0.62 + (topH * 0.38) / 2, Math.min(W * 0.2, topH * 0.16), s.endBox = null, true);
    else { D.rect(g, leftW + 4, 6, W - leftW - 10, topH - 12, rgba(C('sheet'), 0.55), C('rule')); e8DrawEnd(g, s, p, leftW + (W - leftW) / 2, topH * 0.47, Math.min((W - leftW) * 0.19, topH * 0.25)); }
    e8DrawWave(g, s, p, 40, topH + 10, W - 24, Hh - 26);
  },
  pointer: {
    hover(s, p) { return p.drive === 'hand' && s.endC && 'grab'; },
    down(s, p, w, r) {
      if (p.drive !== 'hand' || !s.endC) return false;
      const [cx, cy, R] = s.endC;
      if (Math.hypot(w.px - cx, w.py - cy) > R * 1.6) return false;
      // ドラッグした向きにコイルの面の垂線（θ）を合わせる
      const a = Math.atan2(-(w.py - cy), w.px - cx);
      s.drag = { off: s.th - a, target: s.th };
      if (!r.playing) r.setPlaying(true);
      return true;
    },
    move(s, p, w) {
      if (!s.drag) return;
      const [cx, cy] = s.endC, a = Math.atan2(-(w.py - cy), w.px - cx) + s.drag.off;
      let d = a - s.drag.target; d = Math.atan2(Math.sin(d), Math.cos(d));
      s.drag.target += d;
    },
    up(s) { s.drag = null; },
  },
  onParam(key, s) { if (key === 'drive') { s.w = 0; s.drag = null; } },
  readouts(s, p) {
    const S = p.S * 1e-4, Vm = p.N * p.B * S * Math.abs(s.w);
    const deg = ((s.th / DEG) % 360 + 360) % 360;
    return [
      { label: 'コイルの回転角（面の垂線と磁場の角）', sym: 'θ', v: deg, unit: '°', digits: 0 },
      { label: 'コイル1巻きを貫く磁束 BS cos θ', sym: 'Φ', v: p.B * S * Math.cos(s.th) * 1000, unit: 'mWb', sig: 3 },
      { label: 'コイルの起電力 NBSω sin θ', sym: 'V', v: e8Emf(s, p), unit: 'V', sig: 3 },
      { label: '豆電球にかかる電圧', sym: 'V_L', v: e8Out(s, p), unit: 'V', sig: 3 },
      { label: '起電力の最大値 NBSω', sym: 'V_0', v: Vm, unit: 'V', sig: 3 },
      { label: '実効値 V₀／√2', sym: 'V_e', v: p.ring === 'slip' ? Vm / Math.SQRT2 : NaN, unit: 'V', sig: 3 },
    ];
  },
  readNote: `スリップリングでは辺 a・辺 b がいつも同じ端子につながるので交流、整流子では半回転ごとにつなぎかえるので向きの変わらない電流になります。赤い矢印はコイルを流れる電流、青い矢印は磁場を横切る速度の成分 v sin θ（起電力のもと）です。磁束が最大（θ ＝ 0°）のとき起電力は 0、磁束が 0（θ ＝ 90°）のとき起電力は最大です。豆電球の抵抗は ${E8_RL} Ω。家庭のコンセントの交流は、東日本で 50 Hz、西日本で 60 Hz です（実効値 100 V）。`,
  series: [
    { key: 'phi', label: '1巻きの磁束', sym: 'Φ', unit: 'mWb', color: 'q-mag', get: (s, p) => p.B * p.S * 1e-4 * Math.cos(s.th) * 1000 },
    { key: 'V', label: '豆電球にかかる電圧', sym: 'V', unit: 'V', get: (s, p) => e8Out(s, p) },
    { key: 'e', label: 'コイルの起電力', sym: 'e', unit: 'V', get: (s, p) => e8Emf(s, p) },
  ],
});
function e8Emf(s, p) { return p.N * p.B * p.S * 1e-4 * s.w * Math.sin(s.th); }
function e8Out(s, p) { const e = e8Emf(s, p); return p.ring === 'comm' ? Math.abs(e) * Math.sign(s.w || 1) : e; }
/* 斜めから見た発電機。+Z は手前（左下）、B は +X 向き */
function e8Draw3D(g, s, p, x0, y0, w, hgt) {
  const sc = Math.min(w / 5.4, hgt / 4.3), cx = x0 + w * 0.5, cy = y0 + hgt * 0.42;
  const P = (X, Y, Z) => [cx + sc * (X - 0.36 * Z), cy - sc * (Y - 0.24 * Z)];
  D.rect(g, x0 + 6, y0 + 6, w - 12, hgt - 12, rgba(C('sheet'), 0.55), C('rule'));
  const ink = C('ink');
  const th = s.th, ux = -Math.sin(th), uy = Math.cos(th), hz = 1.25;
  const poly = (pts, fill, stroke, lw = 1.5) => D.poly(g, pts.map(q => P(...q)), stroke, lw, true, fill);
  const box = (xa, xb, ya, yb, za, zb, col, lab, alpha = 1) => {
    g.save(); g.globalAlpha = alpha;
    poly([[xa, yb, za], [xb, yb, za], [xb, yb, zb], [xa, yb, zb]], mixHex(col, '#ffffff', 0.25), ink);   // 上の面
    poly([[xb, ya, za], [xb, yb, za], [xb, yb, zb], [xb, ya, zb]], mixHex(col, '#000000', 0.18), ink);   // 右の面
    poly([[xa, ya, zb], [xb, ya, zb], [xb, yb, zb], [xa, yb, zb]], col, ink);                             // 手前の面
    const c = P((xa + xb) / 2, (ya + yb) / 2, zb); D.text(g, lab, c[0], c[1] + 9, { size: 26, weight: 800, align: 'center', color: '#ffffff' });
    g.restore();
  };
  // 磁場（奥の磁石の前に描く）
  box(-1.95, -1.35, -1.15, 1.15, -0.95, 0.95, C('q-pos'), 'N');
  if (p.area) for (const yy of [-0.75, -0.25, 0.25, 0.75]) for (const zz of [-0.55, 0.55]) { const a = P(-1.3, yy, zz), b = P(1.3, yy, zz); D.arrow(g, a[0], a[1], b[0], b[1], rgba(C('q-mag'), 0.5), 1.2, 7); }
  // 回転軸
  const ax0 = P(0, 0, -1.7), ax1 = P(0, 0, 2.3); D.line(g, ax0[0], ax0[1], ax1[0], ax1[1], C('ink-3'), 2, [5, 4]);
  // コイルの面（磁束が多いほど濃い）
  const c1b = [ux, uy, -hz], c1f = [ux, uy, hz], c2b = [-ux, -uy, -hz], c2f = [-ux, -uy, hz];
  const fl = Math.abs(Math.cos(th));
  poly([c1b, c1f, c2f, c2b], rgba(C('q-mag'), 0.06 + 0.3 * fl), null);
  const emf = e8Emf(s, p), Ic = emf / E8_RL;
  // コイル（奥の辺→辺1→手前で導線→…）
  const L3 = (a, b, col, lw) => { const A = P(...a), B = P(...b); D.line(g, A[0], A[1], B[0], B[1], col, lw); };
  const zr1 = 1.65, zr2 = 2.0, rr = 0.22;
  L3(c2b, c1b, ink, 3); L3(c1b, c1f, ink, 3.4); L3(c2b, c2f, ink, 3.4);
  // 辺の名前
  const t1 = P(ux * 1.22, uy * 1.22, -0.3), t2 = P(-ux * 1.22, -uy * 1.22, -0.3);
  /* 辺の名前は、手前の S 極を描いたあとに書く（磁石に隠れないように） */
  // 取り出し口
  let brushA, brushB;
  if (p.ring === 'slip') {
    for (const [zr, k] of [[zr1, 1], [zr2, -1]]) {
      const c = P(0, 0, zr); D.circle(g, c[0], c[1], rr * sc, rgba(C('q-mag'), 0.25), ink, 2);
    }
    L3(c1f, [rr * ux, rr * uy, zr1], ink, 2); L3(c2f, [-rr * ux, -rr * uy, zr2], ink, 2);
    brushA = P(0, -rr, zr1); brushB = P(0, -rr, zr2);
  } else {
    const c = P(0, 0, zr1 + 0.15), R = rr * sc;
    const a0 = Math.atan2(uy, ux);
    for (const [k, col] of [[1, rgba(C('q-mag'), 0.35)], [-1, rgba(C('q-heat'), 0.3)]]) {
      const mid = k > 0 ? a0 : a0 + Math.PI;
      g.save(); g.strokeStyle = ink; g.lineWidth = 2; g.fillStyle = col; g.beginPath();
      g.arc(c[0], c[1], R, -(mid + Math.PI / 2 - 0.18), -(mid - Math.PI / 2 + 0.18), false); g.stroke(); g.restore();
    }
    L3(c1f, [rr * ux, rr * uy, zr1 + 0.15], ink, 2); L3(c2f, [-rr * ux, -rr * uy, zr1 + 0.15], ink, 2);
    brushA = P(rr + 0.02, 0, zr1 + 0.15); brushB = P(-rr - 0.02, 0, zr1 + 0.15);
  }
  // ブラシと外の回路（豆電球）
  const bulbX = cx + sc * 1.95, wy = cy + sc * 1.6;
  const bA2 = [brushA[0], brushA[1] + 14], bB2 = [brushB[0], brushB[1] + 14];
  D.rect(g, brushA[0] - 4, brushA[1] + 1, 8, 13, C('ink-3'), ink, 1); D.rect(g, brushB[0] - 4, brushB[1] + 1, 8, 13, C('ink-3'), ink, 1);
  const extA = [bA2, [bA2[0], wy + 14], [bulbX + 18, wy + 14]], extB = [bB2, [bB2[0], wy - 14], [bulbX + 18, wy - 14]];
  D.poly(g, extA, ink, 2); D.poly(g, extB, ink, 2);
  D.line(g, bulbX + 18, wy - 14, bulbX + 18, wy + 14, ink, 2);
  const Vout = e8Out(s, p), Pw = Vout * Vout / E8_RL;
  ckSym(g, 'bulb', bulbX + 18, wy - 14, bulbX + 18, wy + 14, { glow: Math.sqrt(Pw / 0.4), size: 24 });
  const lbBelow = wy + 52 < y0 + hgt;
  D.text(g, `豆電球 ${fmt(Vout, 3)} V`, lbBelow ? bulbX + 18 : bulbX, lbBelow ? wy + 46 : wy + 5, { size: 12, weight: 700, align: lbBelow ? 'center' : 'right', bg: rgba(C('sheet'), 0.85) });
  // 電流（動く点）
  if (Math.abs(Ic) > 1e-3) {
    const coil = [c1b, c1f, [rr * ux, rr * uy, zr1]].map(q => P(...q));
    ckDots(g, [P(...c2b), ...coil], s.phC * 300, C('q-heat'));
    ckDots(g, [P(...c2f), P(...c2b)], -s.phC * 300, C('q-heat'));
    ckDots(g, [extA[2], extA[1], extA[0]].reverse().concat([]), -s.phE * 300, C('q-heat'));
    ckDots(g, extB, s.phE * 300, C('q-heat'));
    // 辺 a の電流の向き
    const m1 = P(ux, uy, 0.15), m1b = P(ux, uy, -0.45), sg = Math.sign(Ic);
    D.arrow(g, sg > 0 ? m1b[0] : m1[0], sg > 0 ? m1b[1] : m1[1], sg > 0 ? m1[0] : m1b[0], sg > 0 ? m1[1] : m1b[1], C('q-force'), 2.4, 9);
    const m2 = P(-ux, -uy, -0.15), m2b = P(-ux, -uy, 0.45);
    D.arrow(g, sg > 0 ? m2b[0] : m2[0], sg > 0 ? m2b[1] : m2[1], sg > 0 ? m2[0] : m2b[0], sg > 0 ? m2[1] : m2b[1], C('q-force'), 2.4, 9);
  }
  box(1.35, 1.95, -1.15, 1.15, -0.95, 0.95, C('q-neg'), 'S', 0.62);
  D.text(g, '辺 a', t1[0], t1[1], { size: 12, weight: 700, align: 'center', bg: rgba(C('sheet'), 0.8) });
  D.text(g, '辺 b', t2[0], t2[1], { size: 12, weight: 700, align: 'center', bg: rgba(C('sheet'), 0.8) });
  nvChip(g, x0 + 14, y0 + 22, p.ring === 'slip' ? 'スリップリング → 交流' : '整流子 → 直流', '#5b6670', { size: 11.5 });
}
/* 回転軸の方向（手前）から見た図。辺の速度を、磁場に平行な成分と垂直な成分に分ける */
function e8DrawEnd(g, s, p, cx, cy, R, _nb, compact) {
  s.endC = [cx, cy, R];
  const ink = C('ink');
  D.rect(g, cx - R * 2.15, cy - R * 1.3, R * 0.5, R * 2.6, C('q-pos'));
  D.text(g, 'N', cx - R * 1.9, cy + 8, { size: 20, weight: 800, align: 'center', color: '#ffffff' });
  D.rect(g, cx + R * 1.65, cy - R * 1.3, R * 0.5, R * 2.6, C('q-neg'));
  D.text(g, 'S', cx + R * 1.9, cy + 8, { size: 20, weight: 800, align: 'center', color: '#ffffff' });
  for (let k = -2; k <= 2; k++) { const y = cy + k * R * 0.5; D.arrow(g, cx - R * 1.6, y, cx + R * 1.6, y, rgba(C('q-mag'), 0.38), 1.1, 6); }
  D.circle(g, cx, cy, R, null, C('ink-3'), 1);
  const th = s.th, ux = -Math.sin(th), uy = Math.cos(th);
  const A = [cx + ux * R, cy - uy * R], Bp = [cx - ux * R, cy + uy * R];
  D.line(g, A[0], A[1], Bp[0], Bp[1], ink, 3.4);
  // 面の垂線と θ
  const nx = Math.cos(th), ny = Math.sin(th);
  D.arrow(g, cx, cy, cx + nx * R * 0.62, cy - ny * R * 0.62, C('ink-2'), 1.4, 7);
  D.line(g, cx, cy, cx + R * 0.62, cy, C('ink-3'), 1, [3, 3]);
  g.save(); g.strokeStyle = C('ink-2'); g.lineWidth = 1; g.beginPath();
  const thw = Math.atan2(ny, nx); g.arc(cx, cy, R * 0.3, 0, -thw, thw > 0); g.stroke(); g.restore();
  D.sym(g, 'θ', cx + R * 0.36 * Math.cos(thw / 2), cy - R * 0.36 * Math.sin(thw / 2) + 5, { size: 14 });
  const emf = e8Emf(s, p);
  for (const [k, P0, lab] of [[1, A, 'a'], [-1, Bp, 'b']]) {
    D.circle(g, P0[0], P0[1], 9, C('field'), ink, 1.5);
    if (Math.abs(emf) > 1e-6) { const out = k * Math.sign(emf) > 0; if (out) D.circle(g, P0[0], P0[1], 3, C('q-force')); else { D.line(g, P0[0] - 4, P0[1] - 4, P0[0] + 4, P0[1] + 4, C('q-force'), 1.6); D.line(g, P0[0] - 4, P0[1] + 4, P0[0] + 4, P0[1] - 4, C('q-force'), 1.6); } }
    D.text(g, lab, P0[0] + 20 * k * ux, P0[1] - 20 * k * uy + 4, { size: 12, weight: 700, align: 'center', color: C('ink-2') });
    if (p.vel && Math.abs(s.w) > 0.05) {
      // 速度（反時計回りなら −u に垂直な向き）
      const dir = Math.sign(s.w), vx = -Math.cos(th) * k * dir, vy = -Math.sin(th) * k * dir, L = R * 0.62;
      D.arrow(g, P0[0], P0[1], P0[0] + vx * L, P0[1] - vy * L, rgba(C('q-vel'), 0.45), 1.6, 7);
      D.arrow(g, P0[0], P0[1], P0[0] + vx * L, P0[1], rgba(C('ink-3'), 0.9), 1.3, 6);
      if (Math.abs(vy) > 0.05) D.arrow(g, P0[0], P0[1], P0[0], P0[1] - vy * L, C('q-vel'), 2.6, 8);
    }
  }
  D.text(g, '回転軸の方向から見た図', cx, cy - R * 1.3 - 12, { size: 12, weight: 700, align: 'center', color: C('ink-2') });
  if (p.drive === 'hand') D.text(g, 'ここをドラッグして回す', cx, cy - R * 1.3 - 30, { size: 11.5, align: 'center', color: C('q-force') });
}
/* 磁束と電圧の時間変化（直近） */
function e8DrawWave(g, s, p, x0, y0, x1, y1) {
  if (y1 - y0 < 40) return;
  const span = p.drive === 'motor' ? clamp(2.2 / p.f, 1, 8) : 5;
  D.rect(g, x0, y0, x1 - x0, y1 - y0, null, C('rule'));
  const ym = (y0 + y1) / 2, amp = (y1 - y0) * 0.42;
  D.line(g, x0, ym, x1, ym, C('grid-major'));
  const Vm0 = Math.max(p.N * p.B * p.S * 1e-4 * TAU * (p.drive === 'motor' ? p.f : 1), 1e-9);
  let Vm = Vm0; for (const q of s.hist) Vm = Math.max(Vm, Math.abs(q[2]));
  const Pm = p.B * p.S * 1e-4 * 1000;
  const X = t => x1 - (s.t - t) / span * (x1 - x0);
  for (const [k, col, sc, dash] of [[1, C('q-mag'), Pm, [6, 4]], [2, C('ink'), Vm, null]]) {
    g.save(); g.strokeStyle = col; g.lineWidth = k === 2 ? 2 : 1.6; if (dash) g.setLineDash(dash); g.beginPath();
    let first = true;
    for (const q of s.hist) { if (q[0] < s.t - span) continue; const xx = X(q[0]), yy = ym - q[k] / sc * amp; if (first) { g.moveTo(xx, yy); first = false; } else g.lineTo(xx, yy); }
    g.stroke(); g.restore();
  }
  D.line(g, x1, y0, x1, y1, C('q-force'), 1.4);
  D.text(g, 'いま', x1 - 4, y0 + 14, { size: 11, align: 'right', color: C('q-force') });
  D.text(g, `破線：磁束 Φ　実線：豆電球の電圧 V（横幅 ${fmtFix(span, 1)} 秒）`, x0 + 8, y0 + 15, { size: 11, color: C('ink-2'), bg: rgba(C('sheet'), 0.85) });
}

/* ---------- E-10 変圧器と送電 ---------- */
defineSim({
  id: 'E-10', title: '変圧器と送電',
  lead: '発電所から遠くの町へ電力を送ります。同じ電力を送るとき、送電電圧を高くすると電流が小さくなり、送電線で熱になって失われる電力（I²R）が減ります。',
  speeds: [1], tools: [],
  params: [
    { key: 'P', label: '送る電力', sym: 'P', unit: 'kW', min: 100, max: 10000, step: 100, value: 5000 },
    { key: 'V', label: '送電電圧', type: 'select', value: 66, options: [{ label: '6.6 kV', value: 6.6 }, { label: '22 kV', value: 22 }, { label: '66 kV', value: 66 }, { label: '154 kV', value: 154 }, { label: '275 kV', value: 275 }, { label: '500 kV', value: 500 }] },
    { key: 'R', label: '送電線の抵抗（往復）', sym: 'R', unit: 'Ω', min: 1, max: 30, step: 0.5, value: 10 },
  ],
  columns: [
    { key: 'V', label: '送電電圧', sym: 'V', unit: 'kV', get: (s, p) => p.V, sig: 3 },
    { key: 'I', label: '電流', sym: 'I', unit: 'A', get: (s, p) => (e10(p).ok ? e10(p).I : NaN), sig: 3 },
    { key: 'L', label: '損失', unit: 'kW', get: (s, p) => (e10(p).ok ? e10(p).loss : NaN), sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'V', y: 'L', fit: 'none' } },
  init() { return {}; },
  update(s, p, dt) { s.ph = (s.ph || 0) + dt * Math.min(3, 0.012 * e10(p).I); },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h, e = e10(p), narrow = W < 640, lossFrac = clamp(e.loss / p.P, 0, 1);
    const gy = Math.round(Hh * (narrow ? 0.5 : 0.56));
    /* 空と地面 */
    g.save(); const sky = g.createLinearGradient(0, 0, 0, gy); sky.addColorStop(0, Theme.dark ? 'rgba(40,60,90,0.35)' : 'rgba(170,210,245,0.35)'); sky.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sky; g.fillRect(0, 0, W, gy);
    const gr = g.createLinearGradient(0, gy, 0, gy + 22); gr.addColorStop(0, Theme.dark ? '#3c5a3a' : '#8cc46f'); gr.addColorStop(1, 'rgba(140,196,111,0)'); g.fillStyle = gr; g.fillRect(0, gy, W, 22); g.restore();
    D.line(g, 0, gy, W, gy, Theme.dark ? '#5b7f55' : '#5e9c47', 2);
    const u = narrow ? 0.62 : 1;
    /* 発電所 */
    const px = narrow ? 10 : 20, pw = 86 * u, ph = 54 * u;
    kBox(g, px, gy - ph, pw, ph, '#c9cfd6', { r: 4 });
    for (let i = 0; i < 3; i++) D.rect(g, px + 10 * u + i * 24 * u, gy - ph + 12 * u, 14 * u, 12 * u, '#7fb2df');
    kMetal(g, px + pw - 22 * u, gy - ph - 40 * u, 14 * u, 40 * u, '#b9c0c7', { r: 2 });
    for (let i = 0; i < 3; i++) { const k = ((s.t || 0) * 0.4 + i / 3) % 1; D.circle(g, px + pw - 15 * u + k * 16, gy - ph - 44 * u - k * 30 * u, (5 + k * 10) * u, `rgba(200,205,210,${0.6 * (1 - k)})`); }
    D.text(g, '発電所', px + pw / 2, gy + 18, { size: 11.5, weight: 700, align: 'center' });
    D.text(g, '11 kV', px + pw / 2, gy + 32, { size: 10.5, align: 'center', color: C('ink-2') });
    /* 変電所（変圧器） */
    const sub = (x, up) => {
      const w = 54 * u, h = 44 * u;
      D.rect(g, x - w / 2 - 6, gy - 4, w + 12, 4, '#9aa3ab');
      kBox(g, x - w / 2, gy - h - 4, w, h, '#7d8b98', { r: 4 });
      for (let i = 0; i < 5; i++) D.line(g, x - w / 2 + 6, gy - h + 2 + i * 7 * u, x + w / 2 - 6, gy - h + 2 + i * 7 * u, 'rgba(255,255,255,0.25)', 1.2);
      for (const dx of [-w * 0.3, 0, w * 0.3]) { for (let k = 0; k < 4; k++) D.rect(g, x + dx - 3.5, gy - h - 6 - k * 5 * u, 7, 3.5 * u, '#c96a3a'); }
      kLabel(g, up ? '変圧器 ↑' : '変圧器 ↓', x, gy + 18, { size: 11, weight: 700, align: 'center', color: C('ink') });
      D.text(g, up ? `11 → ${p.V} kV` : `${p.V} → 6.6 kV`, x, gy + 32, { size: 10.5, align: 'center', color: C('ink-2') });
      return gy - h - 6 - 3 * 5 * u;
    };
    const x1 = px + pw + 48 * u, x3 = W - (narrow ? 104 : 160);
    const top1 = sub(x1, true), top3 = sub(x3, false);
    /* 鉄塔と送電線（たるみ）。電流が大きいと電線が赤く熱くなる */
    const nt = narrow ? 2 : 4, tH = Math.min(gy - 40, 150 * u + 30), xsT = [];
    for (let k = 1; k <= nt; k++) xsT.push(lerp(x1, x3, k / (nt + 1)));
    for (const x of xsT) {
      g.save(); g.strokeStyle = '#7d868e'; g.lineWidth = 1.6;
      const bw2 = 22 * u, tw2 = 5 * u, yt = gy - tH;
      g.beginPath(); g.moveTo(x - bw2, gy); g.lineTo(x - tw2, yt); g.moveTo(x + bw2, gy); g.lineTo(x + tw2, yt); g.stroke();
      g.lineWidth = 0.9; g.beginPath(); for (let i = 0; i < 6; i++) { const f0 = i / 6, f1 = (i + 1) / 6, xa = lerp(bw2, tw2, f0), xb = lerp(bw2, tw2, f1), ya = gy - tH * f0, yb = gy - tH * f1; g.moveTo(x - xa, ya); g.lineTo(x + xb, yb); g.moveTo(x + xa, ya); g.lineTo(x - xb, yb); } g.stroke();
      g.lineWidth = 2; g.beginPath(); for (const f of [0.82, 1]) { const yy = gy - tH * f, ww = f === 1 ? 26 * u : 34 * u; g.moveTo(x - ww, yy); g.lineTo(x + ww, yy); } g.stroke(); g.restore();
    }
    const heat = clamp(lossFrac * 4, 0, 1), wcol = mixHex('#3a4148', '#e8590c', heat);
    const wireYs = [gy - tH, gy - tH * 0.82], pts = [[x1, top1], ...xsT.map(x => [x, 0]), [x3, top3]];
    for (const [wi, wy] of wireYs.entries()) {
      const offs = wi ? [-30 * u, 30 * u] : [-20 * u, 20 * u];
      for (const ox of offs) {
        const P = pts.map(([x, y0], i) => [x + (i === 0 || i === pts.length - 1 ? ox * 0.3 : ox), i === 0 || i === pts.length - 1 ? y0 : wy]);
        g.save(); g.strokeStyle = wcol; g.lineWidth = 1.6 + heat * 1.6; if (heat > 0.2) { g.shadowColor = '#ff7a2e'; g.shadowBlur = 8 * heat; }
        g.beginPath(); g.moveTo(P[0][0], P[0][1]);
        for (let i = 1; i < P.length; i++) { const [xa, ya] = P[i - 1], [xb, yb] = P[i], sag = Math.abs(xb - xa) * 0.06; g.quadraticCurveTo((xa + xb) / 2, (ya + yb) / 2 + sag * 2, xb, yb); }
        g.stroke(); g.restore();
        /* 電流の流れ（点の速さが電流の大きさ） */
        if (wi === 0 && ox < 0) {
          for (let i = 1; i < P.length; i++) { const [xa, ya] = P[i - 1], [xb, yb] = P[i], sag = Math.abs(xb - xa) * 0.06;
            for (let k = 0; k < 3; k++) { const f = ((s.ph || 0) + k / 3) % 1, mx = (xa + xb) / 2, my = (ya + yb) / 2 + sag * 2, xx = (1 - f) * (1 - f) * xa + 2 * (1 - f) * f * mx + f * f * xb, yy = (1 - f) * (1 - f) * ya + 2 * (1 - f) * f * my + f * f * yb; kParticle(g, xx, yy, 2, '#ffd84a', 2); } }
        }
      }
    }
    if (heat > 0.05) for (let i = 0; i < 6; i++) { const x = lerp(x1, x3, (i + 0.5) / 6), k = ((s.t || 0) * 0.5 + i * 0.17) % 1; g.save(); g.strokeStyle = `rgba(232,89,12,${0.5 * heat * (1 - k)})`; g.lineWidth = 1.4; g.beginPath(); for (let j = 0; j < 8; j++) { const yy = wireYs[0] - 6 - k * 30 - j * 3, xx = x + Math.sin(j + k * 8) * 3; j ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); g.restore(); }
    kLabel(g, `送電線 ${p.V} kV ・ 電流 ${fmt(e.I, 3)} A`, (x1 + x3) / 2, Math.max(18, gy - tH - 14), { size: narrow ? 11 : 13, weight: 800, align: 'center', color: C('ink') });
    /* 町（届いた電力の割合で窓が明るい） */
    const tx0 = x3 + 34 * u, lit = 1 - lossFrac;
    const houses = narrow ? 2 : 4;
    for (let i = 0; i < houses; i++) {
      const hw = 26 * u, hh = (24 + (i % 2) * 14) * u, hx = tx0 + i * (hw + 6 * u);
      if (hx + hw > W - 4) break;
      kBox(g, hx, gy - hh, hw, hh, i % 2 ? '#e2c9a0' : '#d9d2c4', { r: 2, shadow: false });
      g.save(); g.fillStyle = i % 2 ? '#b0553a' : '#7a5a44'; g.beginPath(); g.moveTo(hx - 3, gy - hh); g.lineTo(hx + hw / 2, gy - hh - 12 * u); g.lineTo(hx + hw + 3, gy - hh); g.closePath(); g.fill(); g.restore();
      for (let k = 0; k < 2; k++) { const wx = hx + 5 * u + k * 10 * u, wy = gy - hh + 6 * u; D.rect(g, wx, wy, 7 * u, 7 * u, lit > 0.05 ? mixHex('#3a4148', '#ffd84a', lit) : '#3a4148'); if (lit > 0.3) kGlow(g, wx + 3.5 * u, wy + 3.5 * u, 10 * u, '#ffd84a', 0.4 * lit); }
    }
    D.text(g, '町', tx0 + 40 * u, gy + 18, { size: 11.5, weight: 700, align: 'center' });
    /* 下：電力の流れ（太さが電力） */
    const fy0 = gy + (narrow ? 50 : 56), fx0 = narrow ? 12 : 30, fx1 = W - (narrow ? 12 : 30), full = Math.min(56, (Hh - fy0) * 0.3);
    D.text(g, '電力の流れ（帯の太さ＝電力）', fx0, fy0 + 4, { size: 12, weight: 800 });
    /* 帯の幅＝電力。送電線の所で、熱になる分（下側の帯）が下へ分かれる */
    const yb = fy0 + 20, xm = fx0 + (fx1 - fx0) * 0.45;
    const showLoss = lossFrac > 0.001, lw = showLoss ? Math.min(full, Math.max(3, full * lossFrac)) : 0, dw = full - lw;
    const grad = () => { const bgc = g.createLinearGradient(fx0, 0, fx1, 0); bgc.addColorStop(0, rgba(C('q-pot'), 0.78)); bgc.addColorStop(1, rgba(C('q-pot'), 0.55)); return bgc; };
    g.save(); g.fillStyle = grad();
    g.beginPath(); g.moveTo(fx0, yb); g.lineTo(fx1 - 14, yb);
    if (dw > 0.5) { g.lineTo(fx1, yb + dw / 2); g.lineTo(fx1 - 14, yb + dw); }
    g.lineTo(xm, yb + dw); g.lineTo(xm, yb + full); g.lineTo(fx0, yb + full); g.closePath(); g.fill(); g.restore();
    if (showLoss) {
      /* 曲がる所の内側の半径 Ri、まっすぐな部分、矢じりの順に下へ。場所が足りなければ半径を小さくする */
      const ah = 8 + lw * 0.45, hw = lw / 2 + Math.min(10, 4 + lw * 0.2), stem = 8;
      const room = Hh - 26 - (yb + full), Ri = clamp(room - stem - ah, 6, Math.max(20, lw * 0.7));
      const Ro = Ri + lw, cx2 = xm, cy2 = yb + full + Ri, xi = cx2 + Ri, xo = cx2 + Ro, xc = (xi + xo) / 2;
      const yh = cy2 + stem, ly = yh + ah;
      g.save(); g.fillStyle = rgba('#e8590c', 0.82); g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(xm, yb + dw);                                  // 上のふち（外側の円弧）
      g.arc(cx2, cy2, Ro, -Math.PI / 2, 0);
      g.lineTo(xo, yh); g.lineTo(xc + hw, yh); g.lineTo(xc, ly); g.lineTo(xc - hw, yh); g.lineTo(xi, yh);
      g.lineTo(xi, cy2);
      g.arc(cx2, cy2, Ri, 0, -Math.PI / 2, true);              // 下のふち（内側の円弧）
      g.closePath(); g.fill(); g.restore();
      const lt = `送電線で熱になる ${fmt(Math.min(e.loss, p.P), 3)} kW ＝ 全体の ${fmtFix(lossFrac * 100, 1)} %`, lroom = W - (xc + hw + 10) - 8;
      if (lroom > 250) n1FitText(g, lt, xc + hw + 10, yh + 2, lroom, { size: 12, weight: 700, color: '#c2410c' });
      else n1FitText(g, lt, fx0, ly + 18, W - 2 * fx0, { size: 12, weight: 700, color: '#c2410c' });
    }
    D.text(g, `発電所から ${fmt(p.P, 4)} kW`, fx0 + 8, yb + full / 2 + 4, { size: 12, weight: 700, color: '#fff' });
    if (dw > 14) D.text(g, `町に届く ${fmt(Math.max(0, p.P - e.loss), 4)} kW`, fx1 - 20, yb + dw / 2 + 4, { size: 12, weight: 700, align: 'right', color: '#fff' });
    else D.text(g, `町に届く ${fmt(Math.max(0, p.P - e.loss), 4)} kW`, fx1 - 20, yb - 6, { size: 12, weight: 700, align: 'right' });
    if (!e.ok) kLabel(g, '電圧が低すぎて、この電力は送れません（送電線での電圧の下がり IR が送電電圧より大きい）', 14, 24, { size: 13, weight: 700, color: C('q-force') });
  },
  readouts(s, p) {
    const e = e10(p);
    return [
      ...(e.ok ? [
        { label: '送電線を流れる電流 P／V', sym: 'I', v: e.I, unit: 'A', sig: 3 },
        { label: '送電線で失われる電力 I²R', v: e.loss, unit: 'kW', sig: 3 },
        { label: '失われる割合', v: e.loss / p.P * 100, unit: '%', digits: 2 },
      ] : [
        { label: '送電線を流れる電流 P／V', sym: 'I', v: NaN, unit: 'A', sig: 3 },
        { label: '送電線で失われる電力 I²R', text: '送れない（I²R が P をこえる）' },
        { label: '失われる割合', v: NaN, unit: '%', digits: 2 },
      ]),
      { label: '変圧器の巻数の比（11 kV から）', v: p.V / 11, unit: '倍', sig: 3 },
    ];
  },
  readNote: '変圧器では電圧の比が巻数の比に等しく（V₁：V₂ ＝ N₁：N₂）、電力はほぼ変わりません。',
  series: [],
});
/* 送電電圧 V で電力 P を送り出すときの電流 I ＝ P／V と、送電線で失われる電力 I²R。
   送電線での電圧の下がり IR が V をこえる（I²R ＞ P）ときは、その電力は送れない（ok ＝ false） */
function e10(p) { const I = p.P * 1e3 / (p.V * 1e3), loss = I * I * p.R / 1000; return { I, loss, ok: loss < p.P }; }

/* ---------- E-11 半導体とダイオード ---------- */
/* pn 接合の粒子モデル：正孔と電子は熱運動（ランダムウォーク）と電場による力で動き、出会うと再結合して消える。
   電場は固定イオンとキャリアの電荷から1次元のガウスの法則で求める。両端の電極は多数キャリアの数を一定に保ち、
   両端の電位の差を「内蔵電位 − 加えた電圧」にする。 */

const PN = { cols: 14, rows: 6, NB: 56, D: 0.006, beta: 10, K: 0.5, rrec: 0.016, prec: 0.25, G: 0.5, Vbi: 0.75, contacts: true };
function pnInit() {
  const ions = [], car = [];
  for (const side of [-1, 1]) for (let i = 0; i < PN.cols; i++) for (let j = 0; j < PN.rows; j++) {
    const x = side < 0 ? (i + 0.5) / PN.cols * 0.5 : 0.5 + (i + 0.5) / PN.cols * 0.5, y = (j + 0.5) / PN.rows;
    ions.push({ x, y, q: side < 0 ? -1 : 1 });
    car.push({ x: side < 0 ? Math.random() * 0.49 : 0.51 + Math.random() * 0.49, y: Math.random(), q: side < 0 ? 1 : -1 });
  }
  return { ions, car, joined: false, Ein: new Float64Array(PN.NB + 1), rho: new Float64Array(PN.NB), flash: [], Iacc: [], rec: [], tj: 0 };
}
function pnField(m) {
  const NB = PN.NB, rho = m.rho; rho.fill(0);
  for (const o of m.ions) rho[Math.min(NB - 1, Math.floor(o.x * NB))] += o.q;
  for (const c of m.car) rho[clamp(Math.floor(c.x * NB), 0, NB - 1)] += c.q;
  let acc = 0; m.Ein[0] = 0;
  for (let b = 0; b < NB; b++) { acc += rho[b]; m.Ein[b + 1] = PN.K * acc; }
  let integ = 0; for (let b = 0; b < NB; b++) integ += (m.Ein[b] + m.Ein[b + 1]) / 2 / NB;
  m.drop0 = integ;
  if (PN.contacts) { const E0 = (m.Vdrop ?? integ) - integ; for (let b = 0; b <= NB; b++) m.Ein[b] += E0; }
}
function pnE(m, x) { const f = clamp(x, 0, 1) * PN.NB, b = Math.min(PN.NB - 1, Math.floor(f)), u = f - b; return m.Ein[b] * (1 - u) + m.Ein[b + 1] * u; }
function pnStep(m, Vb, dt, t) {
  m.Vdrop = -PN.Vbi + Vb;
  pnField(m);
  const sd = Math.sqrt(2 * PN.D * dt), mu = PN.D * PN.beta;
  let Icount = 0;
  const keep = [];
  for (const c of m.car) {
    const E = (m.joined ? pnE(m, c.x) : 0);
    const ox = c.x;
    c.x += clamp(c.q * mu * E * dt, -0.012, 0.012) + sd * gaussRand();
    c.y += sd * gaussRand();
    if (c.y < 0) c.y = -c.y; if (c.y > 1) c.y = 2 - c.y;
    if (!m.joined) { if (ox < 0.5 && c.x > 0.495) c.x = 0.99 - c.x; else if (ox > 0.5 && c.x < 0.505) c.x = 1.01 - c.x; }
    if (c.x < 0) { if (c.q > 0 || !PN.contacts) c.x = -c.x; else { Icount += 1; continue; } }   // 電子が左の電極へ出る
    if (c.x > 1) { if (c.q < 0 || !PN.contacts) c.x = 2 - c.x; else continue; }   // 正孔が右の電極に入る
    keep.push(c);
  }
  m.car = keep;
  // 再結合
  const cell = 0.04, grid = new Map();
  m.car.forEach((c, i) => { if (c.q > 0) { const k = Math.floor(c.x / cell) + ',' + Math.floor(c.y / cell); (grid.get(k) || grid.set(k, []).get(k)).push(i); } });
  const dead = new Set();
  m.car.forEach((c, i) => {
    if (c.q > 0 || dead.has(i)) return;
    const gx = Math.floor(c.x / cell), gy = Math.floor(c.y / cell);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const L = grid.get((gx + a) + ',' + (gy + b)); if (!L) continue;
      for (const j of L) { if (dead.has(j) || dead.has(i)) continue; const h = m.car[j]; if (Math.hypot(h.x - c.x, (h.y - c.y) * 0.5) < PN.rrec && Math.random() < PN.prec) { dead.add(i); dead.add(j); m.flash.push({ x: (c.x + h.x) / 2, y: (c.y + h.y) / 2, t }); m.rec.push(t); } }
    }
  });
  if (dead.size) m.car = m.car.filter((_, i) => !dead.has(i));
  // 熱による対生成（少しだけ）
  if (m.joined && Math.random() < PN.G * dt) { const x = Math.random(), y = Math.random(); m.car.push({ x, y, q: 1 }, { x: x + 0.004, y, q: -1 }); }
  // 電極：電極のそばはいつも中性に保つ
  if (m.joined && PN.contacts) {
    const zone = 1 / PN.cols * 0.5; // 1列ぶん
    const tgt = PN.rows;
    const nh = m.car.filter(c => c.q > 0 && c.x < zone).length;
    if (nh < tgt) { m.car.push({ x: Math.random() * zone, y: Math.random(), q: 1 }); Icount += 1; }
    else if (nh > tgt) { const i = m.car.findIndex(c => c.q > 0 && c.x < zone); m.car.splice(i, 1); Icount -= 1; }
    const ne = m.car.filter(c => c.q < 0 && c.x > 1 - zone).length;
    if (ne < tgt) m.car.push({ x: 1 - Math.random() * zone, y: Math.random(), q: -1 });
    else if (ne > tgt) { const i = m.car.findIndex(c => c.q < 0 && c.x > 1 - zone); m.car.splice(i, 1); }
  }
  m.Iacc.push([t, Icount]);
  while (m.Iacc.length && m.Iacc[0][0] < t - 2) m.Iacc.shift();
  while (m.rec.length && m.rec[0] < t - 1) m.rec.shift();
  while (m.flash.length && m.flash[0].t < t - 0.5) m.flash.shift();
}
function pnDepl(m) {
  // キャリアの数がドーピングの 3 割より少ない区間の幅
  const NB = 28, cnt = new Float64Array(NB);
  for (const c of m.car) cnt[clamp(Math.floor(c.x * NB), 0, NB - 1)]++;
  const per = PN.cols * PN.rows / (NB / 2);
  let lo = NB / 2, hi = NB / 2 - 1;
  while (lo > 0 && cnt[lo - 1] < 0.35 * per) lo--;
  while (hi < NB - 1 && cnt[hi + 1] < 0.35 * per) hi++;
  return Math.max(0, (hi - lo + 1) / NB);
}

const E11_W_UM = 2;   // 模式図の幅を 2 μm とみなす
function e11Bias(V) { return V > 0 ? 1.55 * Math.tanh(V / 0.9) : Math.max(-2.5, 0.5 * V); }
function e11Phase(s, p) {
  const m = s.m;
  if (!m.joined) return ['接合する前', 'p 型も n 型も、動ける正孔（○）・電子（●）と、動けない固定イオン（⊖・⊕）が同じ数あり、電気的に中性です。'];
  const since = s.t - m.tj, rr = m.rec.length;
  if (Math.abs(p.V) < 0.05) {
    if (since < 1.2 || rr > 6) return ['拡散と再結合', '境目を越えて広がった（拡散した）電子と正孔が出会い、対になって消えます（光った所）。境目の近くからキャリアがいなくなっていきます。'];
    return ['空乏層ができた', '境目の近くにはキャリアがなく、固定イオンだけが残りました（空乏層）。イオンの ⊖ と ⊕ がつくる電場（n → p 向き）が、それ以上の拡散をおし返します。'];
  }
  if (p.V > 0) return ['順方向の電圧', '外からの電圧が内部の電場を打ち消し、空乏層がせまくなります。電子と正孔が次々に境目へ入って再結合し、電流が流れ続けます。'];
  return ['逆方向の電圧', '正孔は p 側の電極へ、電子は n 側の電極へ引き寄せられ、空乏層が広がります。境目を越えるキャリアがほとんどなく、電流はほぼ流れません。'];
}
defineSim({
  id: 'E-11', title: '半導体とダイオード',
  lead: 'p 型半導体（正孔 ○ が多い）と n 型半導体（電子 ● が多い）を接合すると、境目にキャリアのない空乏層ができます。できていくようすを見てから、電圧を加えて電流の流れやすさを比べてください。',
  dt: 1 / 480, speeds: [0.5, 1, 2], tools: [], maxSteps: 2000,
  params: [
    { key: 'mode', label: '実験', type: 'seg', value: 'junc', rebuild: true, options: [{ label: 'pn 接合と電圧', value: 'junc' }, { label: '交流の整流', value: 'rect' }] },
    { key: 'V', label: '電源の電圧（p 側が＋なら正）', sym: 'V', unit: 'V', min: -5, max: 5, step: 0.05, value: 0, show: p => p.mode === 'junc' },
    { key: 'jt', label: '接合するまでの時間', sym: 't_j', unit: 's', min: 0.5, max: 5, step: 0.5, value: 1.5, show: p => p.mode === 'junc', reset: true },
    { key: 'bridge', label: '整流のしかた', type: 'seg', value: 'half', show: p => p.mode === 'rect', options: [{ label: 'ダイオード1個（半波）', value: 'half' }, { label: '4個のブリッジ（全波）', value: 'full' }] },
    { key: 'cap', label: 'コンデンサーで平滑にする', type: 'check', value: false, show: p => p.mode === 'rect' },
    { key: 'plots', label: '電荷と電位のグラフ', type: 'check', value: true, group: '表示', show: p => p.mode === 'junc' },
  ],
  actions: [{ label: '接合する前からやり直す', run: (s, p, r) => r.reset() }],
  graph: { x: 'V', y: 'I' },
  init(p) { return { m: pnInit(), vo: 0, Wd: 0, Ism: 0 }; },
  update(s, p, dt) {
    if (p.mode === 'junc') {
      const m = s.m;
      if (!m.joined && s.t >= p.jt) { m.joined = true; m.tj = s.t; }
      pnStep(m, m.joined ? e11Bias(p.V) : 0, dt, s.t);
      /* 空乏層の幅は粒子の数でゆれるので、長めの時間（数秒）でならした値を出す。はじめと電圧を変えた直後は早めに追いつく */
      if (Math.round(s.t / dt) % 12 === 0) { if (s.Vlast !== p.V) { s.Vlast = p.V; s.tV = s.t; } const w = pnDepl(m), fast = s.t - (s.tV || 0) < 1.5; s.Wd = lerp(s.Wd, w, fast ? 0.35 : 0.06); }
      // 表示用に電荷分布と電場を時間平均する
      if (!s.rhoA) { s.rhoA = new Float64Array(PN.NB); s.EA = new Float64Array(PN.NB + 1); }
      const k = Math.min(1, dt / 0.6);
      for (let b = 0; b < PN.NB; b++) s.rhoA[b] += (m.rho[b] - s.rhoA[b]) * k;
      for (let b = 0; b <= PN.NB; b++) s.EA[b] += ((m.joined ? m.Ein[b] : 0) - s.EA[b]) * k;
      if (!s.cntA) { s.cntA = new Float64Array(28).fill(PN.cols * PN.rows / 14); }
      const cnt = new Float64Array(28); for (const c of m.car) cnt[clamp(Math.floor(c.x * 28), 0, 27)]++;
      const k2 = Math.min(1, dt / 0.25); for (let b = 0; b < 28; b++) s.cntA[b] += (cnt[b] - s.cntA[b]) * k2;
    } else {
      const vin = 5 * Math.sin(TAU * 0.5 * s.t);
      let vout = p.bridge === 'half' ? Math.max(0, vin - 0.7) : Math.max(0, Math.abs(vin) - 1.4);
      if (p.cap) { s.vo = Math.max(vout, s.vo * Math.exp(-dt / 0.8)); vout = s.vo; } else s.vo = vout;
    }
  },
  onParam(key, s, p, r) { if (key === 'mode') r.reset(); },
  draw(g, s, p, st) {
    st.paper({ world: false });
    if (p.mode === 'junc') e11DrawJunction(g, s, p, st); else e11DrawRect(g, s, p, st);
  },
  readouts(s, p) {
    if (p.mode === 'rect') return [{ label: '出力の電圧', v: s.vo, unit: 'V', digits: 2 }];
    const d = e11(p.V), ph = e11Phase(s, p);
    return [
      { label: 'いまの段階', text: ph[0] },
      { label: '空乏層の幅（模式図の上で）', sym: 'W', v: s.m.joined ? s.Wd * E11_W_UM : NaN, unit: 'μm', digits: 2 },
      { label: '実物のダイオードにかかる電圧', sym: 'V_D', v: d.Vd, unit: 'V', digits: 3 },
      { label: '実物のダイオードに流れる電流', sym: 'I', v: d.I * 1000, unit: 'mA', sig: 3 },
    ];
  },
  readNote: p => (p.mode === 'rect' ? '' : '下の2つの値は、シリコンダイオードに 100 Ω の抵抗を直列につないだときの値です。模式図はキャリアの数を大きく減らして描いています。'),
  series: [
    { key: 'V', label: '電源の電圧', sym: 'V', unit: 'V', get: (s, p) => p.V },
    { key: 'I', label: '電流', sym: 'I', unit: 'mA', get: (s, p) => e11(p.V).I * 1000 },
  ],
});
function e11DrawJunction(g, s, p, st) {
  const W = st.w, Hh = st.h, m = s.m, ink = C('ink');
  /* 狭い画面では上の説明文が 3〜4 行になるので、模式図を少し下げる（「内部の電場」の文字と重ならないように） */
  const x0 = W * 0.12, x1 = W * 0.88, y0 = Hh * 0.17 + (W < 560 ? 36 : 0), y1 = Hh * 0.47 + (W < 560 ? 24 : 0);
  const gap = m.joined ? 0 : 16;
  const X = x => x < 0.5 ? lerp(x0, (x0 + x1) / 2 - gap / 2, x * 2) : lerp((x0 + x1) / 2 + gap / 2, x1, (x - 0.5) * 2);
  const Y = y => lerp(y0 + 6, y1 - 6, y);
  // キャリアの分布（ビンごと）→ どこが空乏層か
  const NBv = 28, cnt = s.cntA || new Float64Array(NBv).fill(99);
  const per = PN.cols * PN.rows / (NBv / 2);
  D.rect(g, x0, y0, (x1 - x0) / 2 - gap / 2, y1 - y0, rgba(C('q-pos'), 0.07), ink, 1.6);
  D.rect(g, (x0 + x1) / 2 + gap / 2, y0, (x1 - x0) / 2 - gap / 2, y1 - y0, rgba(C('q-neg'), 0.07), ink, 1.6);
  if (m.joined) {
    for (let b = 1; b < NBv - 1; b++) if (cnt[b] < 0.3 * per) { const xa = X(b / NBv), xb = X((b + 1) / NBv); D.rect(g, xa, y0 + 1, xb - xa, y1 - y0 - 2, rgba(C('ink-3'), 0.22)); }
  }
  D.text(g, 'p 型', x0 + 4, y1 + 18, { size: 14, weight: 800, color: C('q-pos') });
  D.text(g, 'n 型', x1 - 4, y1 + 18, { size: 14, weight: 800, align: 'right', color: C('q-neg') });
  // 固定イオン
  for (const o of m.ions) {
    const b = clamp(Math.floor(o.x * NBv), 0, NBv - 1), bare = m.joined && b > 0 && b < NBv - 1 && cnt[b] < 0.3 * per;
    const xx = X(o.x), yy = Y(o.y), col = o.q > 0 ? C('q-pos') : C('q-neg');
    g.save(); g.globalAlpha = bare ? 1 : 0.32;
    D.circle(g, xx, yy, 6, bare ? rgba(col, 0.18) : null, col, 1.3);
    D.line(g, xx - 3.2, yy, xx + 3.2, yy, col, 1.4); if (o.q > 0) D.line(g, xx, yy - 3.2, xx, yy + 3.2, col, 1.4);
    g.restore();
  }
  // キャリア
  for (const c of m.car) {
    const xx = X(c.x), yy = Y(c.y);
    if (c.q > 0) D.circle(g, xx, yy, 4.2, C('sheet'), C('q-pos'), 1.8); else D.circle(g, xx, yy, 4, C('q-neg'));
  }
  // 再結合の光
  for (const f of m.flash) {
    const a = 1 - (s.t - f.t) / 0.5; if (a <= 0) continue;
    const xx = X(f.x), yy = Y(f.y), r = 6 + 10 * (1 - a);
    const gr = g.createRadialGradient(xx, yy, 1, xx, yy, r); gr.addColorStop(0, `rgba(255,214,90,${0.95 * a})`); gr.addColorStop(1, 'rgba(255,214,90,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(xx, yy, r, 0, TAU); g.fill();
  }
  // 空乏層のラベルと内部の電場
  if (m.joined && s.Wd > 0.02) {
    const xa = X(0.5 - s.Wd / 2), xb = X(0.5 + s.Wd / 2), ym = y1 + 16;
    D.line(g, xa, ym - 6, xa, ym + 6, ink, 1.2); D.line(g, xb, ym - 6, xb, ym + 6, ink, 1.2); D.line(g, xa, ym, xb, ym, ink, 1.2);
    D.text(g, '空乏層', (xa + xb) / 2, ym + 18, { size: 12, weight: 700, align: 'center', bg: rgba(C('sheet'), 0.85) });
    if (xb - xa > 26) D.arrow(g, xb - 4, y0 - 12, xa + 4, y0 - 12, C('q-force'), 2.2, 9);
    D.text(g, '内部の電場', (xa + xb) / 2, y0 - 20, { size: 11, align: 'center', color: C('q-force'), bg: rgba(C('sheet'), 0.85) });
  }
  // 電荷と電位のグラフ
  let gy1 = y1 + 40;
  if (p.plots) {
    const py0 = y1 + 46, py1 = Math.min(Hh * 0.74, py0 + Hh * 0.26), pm = (py0 + py1) / 2;
    const NB = PN.NB / 2, rho = new Float64Array(NB), sc = (py1 - py0) * 0.42 / 6;
    if (s.rhoA) for (let b = 0; b < PN.NB; b++) rho[b >> 1] += s.rhoA[b];
    D.rect(g, x0, py0, x1 - x0, py1 - py0, null, C('rule'));
    D.line(g, x0, pm, x1, pm, C('grid-major'));
    for (let b = 0; b < NB; b++) {
      const v = rho[b], xa = X(b / NB), xb = X((b + 1) / NB);
      if (Math.abs(v) < 0.6) continue;
      const hgt = clamp(v * sc, -(py1 - py0) * 0.45, (py1 - py0) * 0.45);
      D.rect(g, xa + 0.5, hgt > 0 ? pm - hgt : pm, xb - xa - 1, Math.abs(hgt), rgba(C(v > 0 ? 'q-pos' : 'q-neg'), 0.5));
    }
    if (m.joined && s.EA) {
      const NE = PN.NB; let phi = 0; const pts = [[X(0), 0]]; let mn = 0, mx = 0;
      for (let b = 1; b < NE - 1; b++) { phi -= (s.EA[b] + s.EA[b + 1]) / 2 / NE; pts.push([X((b + 1) / NE), phi]); mn = Math.min(mn, phi); mx = Math.max(mx, phi); }
      const span = Math.max(1.2, mx - mn);
      D.poly(g, pts.map(([xx, v]) => [xx, py1 - 8 - (v - mn) / span * (py1 - py0 - 22)]), C('q-pot'), 2.2);
    }
    D.text(g, '棒：電荷の分布（赤 ＋、青 −）　緑の線：電位', x0 + 6, py0 + 14, { size: 11, color: C('ink-2'), bg: rgba(C('sheet'), 0.85) });
    gy1 = py1;
  }
  // 外の回路
  const cy = Math.min(Hh - 30, gy1 + (Hh - gy1) * 0.55), ym = (y0 + y1) / 2, bx = (x0 + x1) / 2;
  const lx = x0 - 26, rx = x1 + 26;
  D.poly(g, [[x0, ym], [lx, ym], [lx, cy], [bx - 70, cy]], ink, 2);
  D.poly(g, [[x1, ym], [rx, ym], [rx, cy], [bx + 70, cy]], ink, 2);
  D.rect(g, x0 - 6, y0 + 10, 6, y1 - y0 - 20, C('ink-3')); D.rect(g, x1, y0 + 10, 6, y1 - y0 - 20, C('ink-3'));
  if (Math.abs(p.V) < 0.025) D.line(g, bx - 70, cy, bx + 70, cy, ink, 2);
  else {
    ckSym(g, 'bat', bx - 70, cy, bx + 10, cy, { dir: p.V > 0 ? -1 : 1, size: 16 });
    ckSym(g, 'am', bx + 10, cy, bx + 70, cy, { size: 16 });
  }
  const d = e11(p.V);
  D.text(g, Math.abs(p.V) < 0.025 ? '電源なし（導線でつないだだけ）' : `${fmtFix(Math.abs(p.V), 2)} V（${p.V > 0 ? 'p 側が＋：順方向' : 'n 側が＋：逆方向'}）　電流 ${fmt(d.I * 1000, 3)} mA`, bx, cy + 30, { size: 12, align: 'center', weight: 700, bg: rgba(C('sheet'), 0.85) });
  const ph = e11Phase(s, p);
  D.text(g, `【${ph[0]}】`, 14, 22, { size: 13, weight: 800, color: ink, bg: rgba(C('sheet'), 0.9) });
  e11Wrap(g, ph[1], 14, 40, Math.min(W - 28, 640), { size: 11.5, color: C('ink-2') });
  if (!m.joined) D.text(g, `あと ${fmtFix(Math.max(0, p.jt - s.t), 1)} 秒で接合します`, (x0 + x1) / 2, y1 + 18, { size: 12, align: 'center', weight: 700, color: C('q-force') });
}
function e11Wrap(g, str, x, y, maxW, o) {
  g.save(); g.font = `${o.size || 12}px ${FONT}`;
  let line = '', yy = y;
  for (const ch of str) { if (g.measureText(line + ch).width > maxW) { D.text(g, line, x, yy, Object.assign({ bg: rgba(C('sheet'), 0.85) }, o)); line = ch; yy += (o.size || 12) + 5; } else line += ch; }
  if (line) D.text(g, line, x, yy, Object.assign({ bg: rgba(C('sheet'), 0.85) }, o));
  g.restore();
}
function e11DrawRect(g, s, p, st) {
  const W = st.w, Hh = st.h, ink = C('ink');
  // 回路図（左）
  const cw = Math.min(W * 0.36, 320), cx0 = 30, cy0 = Hh * 0.2, cy1 = Hh * 0.72, cx1 = cx0 + cw;
  const vin = 5 * Math.sin(TAU * 0.5 * s.t);
  D.text(g, p.bridge === 'half' ? '半波整流の回路' : 'ブリッジ（全波）整流の回路', cx0, cy0 - 26, { size: 12.5, weight: 700 });
  const on = (k) => p.bridge === 'half' ? vin > 0.7 : (k ? vin < -1.4 * 0.5 : vin > 1.4 * 0.5);
  if (p.bridge === 'half') {
    ckSym(g, 'ac', cx0, cy1, cx0, cy0, { size: 20 });
    ckSym(g, 'diode', cx0, cy0, cx1, cy0, { dir: 1, size: 16, color: vin > 0.7 ? C('q-pot') : ink });
    ckSym(g, 'res', cx1, cy0, cx1, cy1, { size: 18 });
    D.line(g, cx1, cy1, cx0, cy1, ink, 2);
    if (p.cap) { const xc = cx1 - cw * 0.3; D.line(g, xc, cy0, xc, cy0 + 6, ink, 2); ckSym(g, 'cap', xc, cy0 + 6, xc, cy1, { size: 16 }); D.circle(g, xc, cy0, 3, ink); D.circle(g, xc, cy1, 3, ink); }
  } else {
    const mx = (cx0 + cx1) / 2 + 10, my = (cy0 + cy1) / 2, dd = Math.min(cw, cy1 - cy0) * 0.34;
    const T = [mx, my - dd], B = [mx, my + dd], Lp = [mx - dd, my], Rp = [mx + dd, my];
    const pos = vin > 0.7, neg = vin < -0.7;   // 左の端子が＋のとき pos
    ckSym(g, 'diode', Lp[0], Lp[1], T[0], T[1], { dir: 1, size: 12, color: pos ? C('q-pot') : ink });
    ckSym(g, 'diode', Rp[0], Rp[1], T[0], T[1], { dir: 1, size: 12, color: neg ? C('q-pot') : ink });
    ckSym(g, 'diode', B[0], B[1], Lp[0], Lp[1], { dir: 1, size: 12, color: neg ? C('q-pot') : ink });
    ckSym(g, 'diode', B[0], B[1], Rp[0], Rp[1], { dir: 1, size: 12, color: pos ? C('q-pot') : ink });
    // 負荷はひし形の中（上 → 下）、交流電源は外を回す
    ckSym(g, 'res', T[0], T[1], B[0], B[1], { size: 14 });
    if (p.cap) { const xc = mx + dd * 0.42; D.poly(g, [[mx, T[1] + 10], [xc, T[1] + 10], [xc, my - 14]], ink, 2); ckSym(g, 'cap', xc, my - 14, xc, my + 14, { size: 11 }); D.poly(g, [[xc, my + 14], [xc, B[1] - 10], [mx, B[1] - 10]], ink, 2); }
    const xl = cx0, yb = cy1 + 18, xr = Rp[0] + 24;
    D.poly(g, [Lp, [xl, my]], ink, 2);
    ckSym(g, 'ac', xl, my, xl, yb, { size: 18 });
    D.poly(g, [[xl, yb], [xr, yb], [xr, my], Rp], ink, 2);
    for (const q of [T, B, Lp, Rp]) D.circle(g, q[0], q[1], 3, ink);
    D.text(g, '＋', T[0] + 10, T[1] + 4, { size: 12, weight: 700, color: C('q-pos') });
    void on;
  }
  if (p.bridge === 'half') { D.text(g, '交流電源', cx0 + 24, (cy0 + cy1) / 2 + 4, { size: 11, color: C('ink-2') }); D.text(g, '負荷', cx1 + 16, (cy0 + cy1) / 2 + 4, { size: 11, color: C('ink-2') }); }
  else { D.text(g, '交流電源', cx0 + 22, (cy0 + cy1) / 2 + 30, { size: 11, color: C('ink-2') }); D.text(g, '負荷', (cx0 + cx1) / 2 + 30, (cy0 + cy1) / 2 + 4, { size: 11, color: C('ink-2') }); }
  D.text(g, '緑：いま電流が流れているダイオード', cx0, cy1 + 52, { size: 11, color: C('q-pot') });
  // 波形（右）
  const L = cx1 + 90, R = W - 20, rows = [Hh * 0.28, Hh * 0.68], amp = Math.min(Hh * 0.14, 70), span = 4;
  for (const [k, y] of rows.entries()) {
    D.line(g, L, y, R, y, C('grid-major'));
    D.text(g, k ? '負荷にかかる電圧（出力）' : '交流電源の電圧（入力）', L, y - amp - 10, { size: 11.5, color: C('ink-2') });
    g.save(); g.strokeStyle = k ? C('q-vel') : ink; g.lineWidth = 2; g.beginPath();
    let vo = 0;
    for (let i = 0; i <= 400; i++) {
      const t = s.t - span + span * i / 400, vi = 5 * Math.sin(TAU * 0.5 * t);
      let v = vi;
      if (k) { const raw = p.bridge === 'half' ? Math.max(0, vi - 0.7) : Math.max(0, Math.abs(vi) - 1.4); if (p.cap) { vo = Math.max(raw, vo * Math.exp(-(span / 400) / 0.8)); v = vo; } else v = raw; }
      const Xp = L + (R - L) * i / 400, Yp = y - v / 5 * amp;
      i ? g.lineTo(Xp, Yp) : g.moveTo(Xp, Yp);
    }
    g.stroke(); g.restore();
  }
  D.text(g, '横幅は 4 秒（図は 0.5 Hz のゆっくりした交流で描いています）', L, Hh - 12, { size: 11, color: C('ink-2') });
}
/* 電源（電圧 V）と 100 Ω の抵抗とダイオードの直列回路 */
function e11(V) {
  const Is = 1e-9, nVt = 1.8 * 0.02585, R = 100;
  let Vd = Math.min(V, 0.7);
  for (let k = 0; k < 60; k++) {
    const I = Is * (Math.exp(Vd / nVt) - 1), f = V - Vd - I * R, df = -1 - Is * Math.exp(Vd / nVt) / nVt * R;
    const nv = Vd - f / df; if (Math.abs(nv - Vd) < 1e-9) { Vd = nv; break; } Vd = clamp(nv, V - 10, 1.2);
  }
  const I = Is * (Math.exp(Vd / nVt) - 1);
  const w = clamp(0.06 * Math.sqrt(Math.max(0.02, 0.7 - Math.min(Vd, 0.69))), 0.01, 0.3);
  return { Vd, I, w };
}

/* ---------- E-12 電磁波 ---------- */
const EM_BANDS = [
  [3e3, 3e11, '電波'], [3e11, 4e14, '赤外線'], [4e14, 7.9e14, '可視光'], [7.9e14, 3e16, '紫外線'], [3e16, 3e19, 'X線'], [3e19, 1e22, 'γ線'],
];
const EM_EXAMPLES = [[594e3, 'AM ラジオ（NHK 東京第1）'], [80e6, 'FM ラジオ'], [550e6, '地上デジタル放送'], [2.45e9, '電子レンジ・Wi-Fi'], [3e13, '体から出る赤外線'], [5.45e14, '緑の光'], [1.2e15, '日焼けを起こす紫外線'], [3e18, 'レントゲン撮影の X 線'], [3e20, '放射性物質の γ 線']];
defineSim({
  id: 'E-12', title: '電磁波',
  lead: '電場と磁場が、たがいに垂直に振動しながら光の速さで進むのが電磁波です。振動数によって、電波・赤外線・可視光・紫外線・X線・γ線とよび名が変わります。',
  speeds: [0.5, 1], tools: [],
  params: [
    { key: 'lf', label: '振動数（目盛りは 10 の何乗か）', sym: 'log₁₀f', unit: '', min: 4, max: 21, step: 0.05, value: 14.74 },
    { key: 'B', label: '磁場も描く', type: 'check', value: true, group: '表示', color: 'q-mag' },
  ],
  init() { return {}; },
  update() {},
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h, f = Math.pow(10, p.lf), lam = 2.998e8 / f;
    const ox = 60, oy = Hh * 0.38, len = W - 120, A = Math.min(70, Hh * 0.16), k = TAU / (len / 3.2), ph = TAU * 0.6 * s.t;
    D.arrow(g, ox, oy, ox + len + 20, oy, C('ink-2'), 1.2, 8);
    D.text(g, '進む向き', ox + len + 4, oy + 18, { size: 11, align: 'right', color: C('ink-2') });
    const col = f > 4e14 && f < 7.9e14 ? wlColor(lam * 1e9) : C('q-force');
    g.save(); g.strokeStyle = col; g.lineWidth = 2.2; g.beginPath();
    for (let i = 0; i <= 300; i++) { const x = len * i / 300, y = A * Math.sin(k * x - ph); i ? g.lineTo(ox + x, oy - y) : g.moveTo(ox + x, oy - y); } g.stroke();
    for (let i = 0; i <= 40; i++) { const x = len * i / 40, y = A * Math.sin(k * x - ph); g.globalAlpha = 0.35; g.beginPath(); g.moveTo(ox + x, oy); g.lineTo(ox + x, oy - y); g.stroke(); }
    g.restore();
    if (p.B) {
      g.save(); g.strokeStyle = C('q-mag'); g.lineWidth = 2; g.beginPath();
      for (let i = 0; i <= 300; i++) { const x = len * i / 300, z = A * 0.7 * Math.sin(k * x - ph); i ? g.lineTo(ox + x - z * 0.6, oy + z * 0.5) : g.moveTo(ox + x - z * 0.6, oy + z * 0.5); } g.stroke(); g.restore();
    }
    D.text(g, '電場', ox + 6, oy - A - 10, { size: 12, weight: 700, color: col });
    if (p.B) D.text(g, '磁場', ox + 6, oy + A * 0.6 + 26, { size: 12, weight: 700, color: C('q-mag') });
    const sx0 = 40, sx1 = W - 40, sy = Hh * 0.74, lo = 4, hi = 21, SX = l => sx0 + (sx1 - sx0) * (l - lo) / (hi - lo);
    for (const [a, b, nm] of EM_BANDS) {
      const xa = SX(Math.max(lo, Math.log10(a))), xb = SX(Math.min(hi, Math.log10(b)));
      if (nm === '可視光') { for (let x = xa; x < xb; x++) { const t = (x - xa) / (xb - xa); D.rect(g, x, sy, 1.2, 24, wlColor(lerp(750, 380, t))); } }
      else D.rect(g, xa, sy, xb - xa, 24, rgba(C('ink-3'), nm === '電波' ? 0.25 : nm === '赤外線' ? 0.35 : 0.45));
      D.text(g, nm, (xa + xb) / 2, sy + (nm === '可視光' ? -8 : 16), { size: 11, align: 'center', color: nm === '可視光' ? C('ink') : C('ink'), weight: 700 });
    }
    for (let e = 4; e <= 21; e += 2) { D.line(g, SX(e), sy + 24, SX(e), sy + 30, C('ink-2')); D.text(g, `10${toSup(e)}`, SX(e), sy + 44, { size: 10.5, align: 'center', color: C('ink-2') }); }
    D.text(g, '振動数〔Hz〕', sx1, sy + 60, { size: 10.5, align: 'right', color: C('ink-2') });
    const cx = SX(p.lf);
    D.poly(g, [[cx, sy - 2], [cx - 7, sy - 14], [cx + 7, sy - 14]], null, 1, true, C('q-force'));
    D.line(g, cx, sy - 2, cx, sy + 26, C('q-force'), 2);
    for (const [ef, nm] of EM_EXAMPLES) { const x = SX(Math.log10(ef)); D.circle(g, x, sy + 72, 2.5, C('ink-2')); }
    const near = EM_EXAMPLES.reduce((a, b) => Math.abs(Math.log10(b[0]) - p.lf) < Math.abs(Math.log10(a[0]) - p.lf) ? b : a);
    if (Math.abs(Math.log10(near[0]) - p.lf) < 0.6) D.text(g, `近いもの：${near[1]}`, cx, sy + 92, { size: 12, align: 'center', color: C('ink'), bg: rgba(C('sheet'), 0.9) });
  },
  readouts(s, p) {
    const f = Math.pow(10, p.lf), lam = 2.998e8 / f, band = (EM_BANDS.find(([a, b]) => f >= a && f < b) || [0, 0, '—'])[2];
    return [
      { label: '振動数', sym: 'f', v: f, unit: 'Hz', sig: 3 },
      { label: '波長 c／f', sym: 'λ', text: fmtLen(lam) },
      { label: '区分', text: band },
      { label: '光子1個のエネルギー hf', v: 6.626e-34 * f / 1.602e-19, unit: 'eV', sig: 3 },
    ];
  },
  readNote: 'どの電磁波も、真空中では同じ速さ c ＝ 3.00×10⁸ m/s で進みます。図の波長は見やすい長さにしてあります。',
  series: [],
});
function fmtLen(m) {
  const u = [[1e3, 'km'], [1, 'm'], [1e-2, 'cm'], [1e-3, 'mm'], [1e-6, 'μm'], [1e-9, 'nm'], [1e-12, 'pm'], [1e-15, 'fm']];
  for (const [k, nm] of u) if (m >= k) return `${fmt(m / k, 3)} ${nm}`;
  return `${fmt(m, 3)} m`;
}

