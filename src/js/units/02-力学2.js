'use strict';
/* ============================================================
   力学（続き）
   ============================================================ */

/* ---------- M-03 力のつりあいと作用・反作用 ---------- */
/* 3 つの力の合力の大きさ。糸の力の和にくらべて 10⁻⁹ 倍より小さいものは計算の端数なので 0 とする */
function fRes(f, p) { const R = Math.hypot(f.fx, f.fy), S = (p.m1 + p.m2 + p.m3) / 1000 * 9.8; return R < 1e-9 * Math.max(S, 1e-9) ? 0 : R; }
defineSim({
  id: 'M-03', title: '力のつりあいと作用・反作用',
  lead: '力の合成台を真上から見ています。3本の糸の先におもりをつるし、中央の輪が中心のピンから離れなくなる（つりあう）ようにおもりと向きを調節してください。',
  world: false, tools: [], speeds: [1],
  params: [
    { key: 'mode', label: '実験', type: 'seg', value: 'table', reset: true, options: [{ label: '力の合成台', value: 'table' }, { label: '作用・反作用', value: 'pair' }] },
    { key: 'm1', label: 'おもり 1', sym: 'm_1', unit: 'g', min: 0, max: 500, step: 10, value: 200, show: p => p.mode === 'table' },
    { key: 'a1', label: '糸 1 の向き', sym: 'θ_1', unit: '°', min: 0, max: 360, step: 1, value: 0, show: p => p.mode === 'table' },
    { key: 'm2', label: 'おもり 2', sym: 'm_2', unit: 'g', min: 0, max: 500, step: 10, value: 200, show: p => p.mode === 'table' },
    { key: 'a2', label: '糸 2 の向き', sym: 'θ_2', unit: '°', min: 0, max: 360, step: 1, value: 120, show: p => p.mode === 'table' },
    { key: 'm3', label: 'おもり 3', sym: 'm_3', unit: 'g', min: 0, max: 500, step: 10, value: 150, show: p => p.mode === 'table' },
    { key: 'a3', label: '糸 3 の向き', sym: 'θ_3', unit: '°', min: 0, max: 360, step: 1, value: 240, show: p => p.mode === 'table' },
    { key: 'F', label: '左の人が引く力', sym: 'F', unit: 'N', min: 0, max: 20, step: 0.5, value: 6, show: p => p.mode === 'pair' },
    { key: 'para', label: '糸 1 と糸 2 の力を平行四辺形で合成', type: 'check', value: true, group: '表示', show: p => p.mode === 'table' },
    { key: 'res', label: '3つの力の合力', type: 'check', value: true, group: '表示', show: p => p.mode === 'table', color: 'q-force', dash: true },
  ],
  init() { return { rx: 0, ry: 0, vx: 0, vy: 0, pull: 0 }; },
  update(s, p, dt) {
    if (p.mode === 'pair') { s.pull = lerp(s.pull, p.F, 0.1); return; }
    const f = m3Forces(p);
    const m = 0.03, c = 6;
    s.vx += (f.fx / m - c * s.vx) * dt; s.vy += (f.fy / m - c * s.vy) * dt;
    s.rx += s.vx * dt; s.ry += s.vy * dt;
    const r = Math.hypot(s.rx, s.ry), lim = 0.012;
    if (r > lim) { s.rx *= lim / r; s.ry *= lim / r; const vr = (s.vx * s.rx + s.vy * s.ry) / lim; if (vr > 0) { s.vx -= vr * s.rx / lim; s.vy -= vr * s.ry / lim; } }
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h;
    if (p.mode === 'pair') { m3DrawPair(g, s, p, W, Hh); return; }
    const cx = W / 2, cy = Hh / 2, R = Math.min(W, Hh) * 0.4, sc = R / 0.25;
    { g.save(); g.shadowColor = 'rgba(0,0,0,0.22)'; g.shadowBlur = 12; g.shadowOffsetY = 4; D.circle(g, cx, cy, R + 6, Theme.dark ? '#5a4734' : '#b98a55'); g.restore();
      const tg = g.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R); tg.addColorStop(0, Theme.dark ? '#7a6248' : '#f1dcb6'); tg.addColorStop(1, Theme.dark ? '#5e4b37' : '#dcbc88');
      D.circle(g, cx, cy, R, tg, Theme.dark ? '#c9b08a' : '#8a6236', 1.5); D.circle(g, cx, cy, R * 0.62, null, rgba(C('ink-3'), 0.3), 1); }
    g.save(); g.strokeStyle = C('ink-2'); g.lineWidth = 1; g.beginPath();
    for (let a = 0; a < 360; a += 5) { const rad = a * DEG, l = a % 30 ? 5 : 10; g.moveTo(cx + R * Math.cos(rad), cy - R * Math.sin(rad)); g.lineTo(cx + (R - l) * Math.cos(rad), cy - (R - l) * Math.sin(rad)); }
    g.stroke(); g.restore();
    for (let a = 0; a < 360; a += 30) D.text(g, `${a}°`, cx + (R - 22) * Math.cos(a * DEG), cy - (R - 22) * Math.sin(a * DEG) + 4, { size: 10, align: 'center', color: C('ink-2') });
    const rx = cx + s.rx * sc, ry = cy - s.ry * sc;
    const fs = [[p.m1, p.a1, '1'], [p.m2, p.a2, '2'], [p.m3, p.a3, '3']];
    const K = R * 0.55 / 4.9;
    for (const [m, a, lab] of fs) {
      if (m <= 0) continue;
      const ux = Math.cos(a * DEG), uy = Math.sin(a * DEG);
      const px = cx + R * ux, py = cy - R * uy;
      D.line(g, rx, ry, px, py, C('ink-2'), 1);
      { const qx = px + ux * 10, qy = py - uy * 10; D.circle(g, qx, qy, 10, '#59626b'); kBall(g, qx, qy, 8, '#c3cad0'); D.circle(g, qx, qy, 2.5, '#3a4148'); }
      D.text(g, `${m} g`, px + ux * 34, py - uy * 34 + 4, { size: 11, align: 'center', weight: 700 });
      const T = m / 1000 * 9.8;
      D.arrow(g, rx, ry, rx + ux * T * K, ry - uy * T * K, C('q-force'), 2.4);
      D.text(g, lab, rx + ux * (T * K + 10), ry - uy * (T * K + 10) + 4, { size: 12, weight: 700, align: 'center', color: C('q-force') });
    }
    if (p.para && p.m1 > 0 && p.m2 > 0) {
      const f1 = [Math.cos(p.a1 * DEG) * p.m1 / 1000 * 9.8 * K, Math.sin(p.a1 * DEG) * p.m1 / 1000 * 9.8 * K];
      const f2 = [Math.cos(p.a2 * DEG) * p.m2 / 1000 * 9.8 * K, Math.sin(p.a2 * DEG) * p.m2 / 1000 * 9.8 * K];
      g.save(); g.setLineDash([4, 4]);
      D.line(g, rx + f1[0], ry - f1[1], rx + f1[0] + f2[0], ry - f1[1] - f2[1], C('ink-3'), 1);
      D.line(g, rx + f2[0], ry - f2[1], rx + f1[0] + f2[0], ry - f1[1] - f2[1], C('ink-3'), 1);
      g.restore();
      D.arrow(g, rx, ry, rx + f1[0] + f2[0], ry - f1[1] - f2[1], rgba(C('q-force'), 0.55), 1.8);
      D.text(g, '1 と 2 の合力', rx + f1[0] + f2[0] + 6, ry - f1[1] - f2[1] - 6, { size: 11, color: C('ink-2'), bg: rgba(C('sheet'), 0.8) });
    }
    const f = m3Forces(p);
    if (p.res && Math.hypot(f.fx, f.fy) > 0.01) { g.save(); g.setLineDash([5, 3]); D.arrow(g, rx, ry, rx + f.fx * K, ry - f.fy * K, C('q-force'), 2); g.restore(); }
    D.circle(g, cx, cy, 3, C('ink'));
    D.circle(g, rx, ry, 0.012 * sc + 4, null, '#4f575e', 4.5); D.circle(g, rx, ry, 0.012 * sc + 4, null, '#d5dbe0', 1.6);
    const ok = Math.hypot(f.fx, f.fy) < 0.02;
    nvChip(g, 14, 24, ok ? 'つりあっている' : 'つりあっていない（輪がピンに押しつけられている）', ok ? '#2f9e44' : '#d05a2f', { size: 12.5 });
  },
  readouts(s, p) {
    if (p.mode === 'pair') return [{ label: '左のばねばかりの読み', v: s.pull, unit: 'N', digits: 1 }, { label: '右のばねばかりの読み', v: s.pull, unit: 'N', digits: 1 }];
    const f = m3Forces(p);
    return [
      { label: '糸 1 が引く力', sym: 'T_1', v: p.m1 / 1000 * 9.8, unit: 'N', sig: 3 },
      { label: '糸 2 が引く力', sym: 'T_2', v: p.m2 / 1000 * 9.8, unit: 'N', sig: 3 },
      { label: '糸 3 が引く力', sym: 'T_3', v: p.m3 / 1000 * 9.8, unit: 'N', sig: 3 },
      /* 合力は小数第 3 位まで（計算の端数の 10⁻¹⁶ N などを「0.000」と表示する。ごく小さい合力を 10 のべき乗で出さない） */
      { label: '3つの力の合力の大きさ', sym: 'F', v: fRes(f, p), unit: 'N', digits: 3 },
      { label: '合力の向き', v: fRes(f, p) > 0 ? ((Math.atan2(f.fy, f.fx) / DEG) + 360) % 360 : NaN, unit: '°', digits: 0 },
    ];
  },
  series: [],
});
function m3Forces(p) {
  let fx = 0, fy = 0;
  for (const [m, a] of [[p.m1, p.a1], [p.m2, p.a2], [p.m3, p.a3]]) { const T = m / 1000 * 9.8; fx += T * Math.cos(a * DEG); fy += T * Math.sin(a * DEG); }
  return { fx, fy };
}
function m3DrawPair(g, s, p, W, Hh) {
  const cy = Hh * 0.5, cx = W / 2, F = s.pull;
  const ext = 8 + F * 4;
  const scale = (x, label) => {
    kBox(g, x - 36, cy - 16, 72, 32, '#e9e4d8', { r: 8 });
    g.save(); rrPath(g, x - 26, cy - 10, 52, 20, 4); g.fillStyle = '#fbfaf5'; g.fill(); g.strokeStyle = '#8f8a7e'; g.lineWidth = 0.8; g.stroke(); g.restore();
    for (let i = 0; i <= 10; i++) D.line(g, x - 22 + i * 4.4, cy + 10, x - 22 + i * 4.4, cy + (i % 5 ? 7 : 4), '#6b665c', 0.8);
    D.text(g, label, x, cy - 24, { size: 11, align: 'center', color: C('ink-2') });
    D.text(g, `${fmtFix(F, 1)} N`, x, cy + 4, { size: 13, weight: 700, align: 'center', color: '#2a2620' });
  };
  const xA = cx - 70 - ext, xB = cx + 70 + ext;
  scale(xA, 'ばねばかり A'); scale(xB, 'ばねばかり B');
  kSpring(g, xA + 36, cy, cx - 6, cy, { coils: 7, r: 6 });
  kSpring(g, cx + 6, cy, xB - 36, cy, { coils: 7, r: 6 });
  D.circle(g, cx, cy, 6, null, C('ink'), 2);
  D.line(g, xA - 34, cy, xA - 90, cy, C('ink'), 2); D.line(g, xB + 34, cy, xB + 90, cy, C('ink'), 2);
  /* 人の文字は、ばねばかりの箱や名前と重ならないよう、ひもの下に書く */
  D.text(g, '左の人が引く', xA - 90, cy + 32, { size: 11, color: C('ink-2') });
  D.text(g, '右の人が支える', xB + 90, cy + 32, { size: 11, align: 'right', color: C('ink-2') });
  const K = 9;
  D.arrow(g, cx - 8, cy + 40, cx - 8 - F * K, cy + 40, C('q-force'));
  /* 2 つの力の名前は、中央から左右に分けて書く（力が小さくても重ならない）。どちらも作用点は中央の引っかけ */
  D.text(g, 'A が B を引く力（B が受ける）', cx - 12, cy + 58, { size: 11, align: 'right', color: C('q-force') });
  D.arrow(g, cx + 8, cy + 40, cx + 8 + F * K, cy + 40, C('q-force'));
  D.text(g, 'B が A を引く力（A が受ける）', cx + 12, cy + 58, { size: 11, color: C('q-force') });
  D.text(g, '2つのばねばかりの読みはいつも等しく、向きは反対です（作用・反作用の法則）。', 14, Hh - 20, { size: 12, color: C('ink-2') });
}

/* ---------- M-06 圧力と浮力 ---------- */
const LIQUIDS = [{ label: '水（1.00 g/cm³）', value: 1.0 }, { label: '濃い食塩水（1.20 g/cm³）', value: 1.2 }, { label: 'サラダ油（0.92 g/cm³）', value: 0.92 }, { label: '水銀（13.6 g/cm³）', value: 13.6 }];
const SOLIDS = [{ label: '木（0.50 g/cm³）', value: 0.5 }, { label: 'アルミニウム（2.70 g/cm³）', value: 2.7 }, { label: '鉄（7.87 g/cm³）', value: 7.87 }, { label: '鉛（11.3 g/cm³）', value: 11.3 }];
const M6_AREA = 400, M6_FLOOR = -30;
/* 物体の下面の位置 yb〔cm〕（初めの液面が 0）から、液面の上がり方と沈んだ体積を求める */
function m6State(yb, p) {
  const a = Math.cbrt(p.V);
  let surf = 0;
  for (let i = 0; i < 12; i++) surf = a * a * clamp(surf - yb, 0, a) / M6_AREA;
  const s0 = clamp(surf - yb, 0, a), sub = s0 < 1e-5 ? 0 : s0, Vs = sub * a * a;   // 水面にちょうど触れたときの計算の端数は 0 にする
  return { a, surf, sub, Vs, Fb: p.liq * Vs / 1000 * 9.8, mg: p.rho * p.V / 1000 * 9.8 };
}
defineSim({
  id: 'M-06', title: '圧力と浮力',
  lead: 'ばねばかりにつるした物体を液体に沈めていきます。深さと水圧、浮力の大きさを調べます。「手を離す」と、浮くか沈むかを確かめられます。',
  worldUnit: 'cm', speeds: [1], tools: ['ruler'], dt: 1 / 240,
  params: [
    { key: 'liq', label: '液体', type: 'select', options: LIQUIDS, value: 1.0 },
    { key: 'rho', label: '物体の材料', type: 'select', options: SOLIDS, value: 2.7, reset: true },
    { key: 'V', label: '物体の体積', sym: 'V', unit: 'cm³', min: 50, max: 500, step: 10, value: 216, reset: true },
    { key: 'h', label: '物体の下面の位置（初めの液面から下向き）', sym: 'h', unit: 'cm', min: -10, max: 22, step: 0.5, value: -4 },
    { key: 'free', label: '手を離す（糸を切る）', type: 'check', value: false },
    { key: 'pa', label: '面にはたらく水圧の矢印', type: 'check', value: true, group: '表示', color: 'q-force' },
  ],
  init(p) { return { y: -p.h, v: 0 }; },
  update(s, p, dt) {
    /* 糸は引くことしかできない：手の位置より下には行けないが、浮力が重力より大きければ糸がゆるんで浮き上がる */
    const st = m6State(s.y, p), m = p.rho * p.V / 1000, yHand = -p.h;
    if (!p.free && s.y <= yHand + 1e-6 + 0.02 && st.Fb <= st.mg) { s.y = lerp(s.y, yHand, 0.15); s.v = 0; return; }
    const acc = (st.Fb - st.mg) / m * 100 - 4 * s.v;
    s.v += acc * dt; s.y += s.v * dt;
    if (!p.free && s.y < yHand) { s.y = yHand; s.v = Math.max(0, s.v); }
    if (s.y < M6_FLOOR) { s.y = M6_FLOOR; s.v = Math.max(0, s.v); }
  },
  draw(g, s, p, st) {
    st.fit(-26, 26, -34, 42, { l: 10, r: 10, t: 10, b: 10 });
    st.paper(); st.cellNote();
    const q = m6State(s.y, p), a = q.a;
    /* スタンド（台・支柱・腕） */
    { const px = st.X(19), armY = st.Y(41), fy = st.Y(M6_FLOOR) + 4;
      kMetal(g, st.X(13.5), fy - 6, st.L(11), 8, '#6d767e', { vert: false });
      kMetal(g, px - 4, armY - 3, 8, fy - 6 - armY + 3, '#a9b2ba', { vert: true });
      kMetal(g, st.X(-1.2), armY - 3, px - st.X(-1.2) + 2, 7, '#a9b2ba', { vert: false });
      D.line(g, st.X(0), armY + 4, st.X(0), st.Y(38.6) - 9 - 5, C('ink-2'), 1.6); }
    { const B = { l: st.X(-10), r: st.X(10), top: st.Y(8), bot: st.Y(M6_FLOOR) };
      kGlass(g, B.l - 4, B.top, B.r - B.l + 8, B.bot - B.top + 4, 6);
      if (p.liq > 5) { const lg = g.createLinearGradient(B.l, 0, B.r, 0); lg.addColorStop(0, '#8d969e'); lg.addColorStop(0.4, '#e3e8ec'); lg.addColorStop(1, '#7f8890'); g.fillStyle = lg; g.fillRect(B.l, st.Y(q.surf), B.r - B.l, B.bot - st.Y(q.surf)); }
      else drawWater(g, B.l, B.r, st.Y(q.surf), B.bot, {}); }
    for (let d = 0; d <= 30; d += 2) { const y = st.Y(-d); D.line(g, st.X(10), y, st.X(10) + (d % 10 ? 4 : 8), y, C('ink-2')); if (d % 10 === 0) D.text(g, `${d}`, st.X(10) + 11, y + 4, { size: 10, color: C('ink-2') }); }
    D.text(g, '深さ〔cm〕', st.X(10) + 8, st.Y(0) - 10, { size: 10.5, color: C('ink-2') });
    if (q.surf > 0.01) D.text(g, `液面が ${fmtFix(q.surf, 2)} cm 上がった`, Math.max(st.X(-10) - 6, 132), st.Y(q.surf) + 4, { size: 11, align: 'right', color: C('ink-2') });
    const top = s.y + a, x0 = -a / 2;
    { const mat = p.rho < 1 ? { col: '#d8a866', wood: true } : p.rho < 4 ? { col: '#c4ccd3' } : p.rho < 9 ? { col: '#7d868e' } : { col: '#5d646b' };
      kBlock(g, st.X(0), st.Y(top) + st.L(a) / 2, st.L(a), st.L(a), mat); }
    drawBeakerShine(g, { l: st.X(-10), r: st.X(10), top: st.Y(8), bot: st.Y(M6_FLOOR), w: st.L(20), hh: st.Y(M6_FLOOR) - st.Y(8) });
    /* ばねばかり（目盛りの最大は、物体の重力が入るきりのよい値） */
    const slack = !p.free && s.y > -p.h + 0.05;
    { const Fr = p.free || slack ? 0 : Math.max(0, q.mg - q.Fb), Fmax = [1, 2, 5, 10, 20, 50, 100, 200].find(v => v >= q.mg * 1.001) || 200;
      const hookY = kSpringScale(g, st.X(0), st.Y(38.6), st.L(9.5), st.L(18.4), Fr, Fmax);
      if (slack) {
        /* ゆるんだ糸：長さは手の位置で張ったときと同じ。たるみを曲線でかく */
        const L0 = st.Y(-p.h + a) - hookY, y1 = st.Y(top), sag = Math.sqrt(Math.max(0, L0 * L0 - (y1 - hookY) * (y1 - hookY))) * 0.5;
        g.save(); g.strokeStyle = C('ink-2'); g.lineWidth = 1.2; g.beginPath(); g.moveTo(st.X(0), hookY);
        g.bezierCurveTo(st.X(0) + sag, hookY + (y1 - hookY) * 0.3, st.X(0) + sag, hookY + (y1 - hookY) * 0.7, st.X(0), y1); g.stroke(); g.restore();
      } else if (!p.free) D.line(g, st.X(0), hookY, st.X(0), st.Y(top), C('ink-2'), 1.2);
      else D.line(g, st.X(0), hookY, st.X(0), hookY + 10, C('ink-2'), 1.2); }
    if (p.pa) {
      const pr = d => Math.min(80, Math.max(0, d) * p.liq * 9.8 * 10 * 0.02), K = 1;
      const dTop = q.surf - top, dBot = q.surf - s.y;
      if (dTop > 0) for (const xx of [-a / 4, a / 4]) D.arrow(g, st.X(xx), st.Y(top) - pr(dTop) * K - 4, st.X(xx), st.Y(top) - 2, C('q-force'), 1.6, 6);
      /* 下面の矢印は、水槽の底より下にはかかない（底に着いたときは、すき間がないのでかかない） */
      const room = st.Y(M6_FLOOR) - st.Y(s.y) - 6;
      if (dBot > 0 && room > 10) for (const xx of [-a / 4, a / 4]) D.arrow(g, st.X(xx), st.Y(s.y) + Math.min(pr(dBot) * K + 4, room), st.X(xx), st.Y(s.y) + 2, C('q-force'), 1.6, 6);
      for (const sgn of [-1, 1]) for (const yy of [s.y + a * 0.25, s.y + a * 0.75]) { const d = q.surf - yy; if (d > 0) D.arrow(g, st.X(sgn * a / 2) + sgn * (pr(d) * K + 4), st.Y(yy), st.X(sgn * a / 2) + sgn * 2, st.Y(yy), rgba(C('q-force'), 0.6), 1.2, 5); }
    }
  },
  readouts(s, p) {
    const q = m6State(s.y, p);
    const dBot = Math.max(0, q.surf - s.y), dTop = Math.max(0, q.surf - s.y - q.a);
    return [
      { label: '物体にはたらく重力', sym: 'mg', v: q.mg, unit: 'N', sig: 3 },
      { label: 'ばねばかりの読み', v: p.free ? NaN : Math.max(0, q.mg - q.Fb), unit: 'N', sig: 3 },
      { label: '浮力', sym: 'F', v: q.Fb, unit: 'N', sig: 3 },
      { label: '液体に沈んだ体積', sym: 'V′', v: q.Vs, unit: 'cm³', sig: 3 },
      { label: '下面の水圧（液体による分）', sym: 'ρgh', v: p.liq * 9.8 * dBot * 10 / 1000, unit: 'kPa', sig: 3 },
      { label: '上面の水圧（液体による分）', v: p.liq * 9.8 * dTop * 10 / 1000, unit: 'kPa', sig: 3 },
      { label: '（下面 − 上面）× 面積', v: p.liq * 9.8 * (dBot - dTop) * 10 * (q.a * q.a * 1e-4), unit: 'N', sig: 3 },
    ];
  },
  readNote: '大気圧（約 101 kPa）は上下の面に同じようにはたらくので、浮力には関係しません。',
  series: [],
  columns: [
    { key: 'h', label: '下面の位置', sym: 'h', unit: 'cm', get: (s, p) => p.h, digits: 1 },
    { key: 'Fs', label: 'ばねばかりの読み', unit: 'N', get: (s, p) => { const q = m6State(s.y, p); return Math.max(0, q.mg - q.Fb); }, sig: 3 },
    { key: 'Fb', label: '浮力', sym: 'F', unit: 'N', get: (s, p) => m6State(s.y, p).Fb, sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'h', y: 'Fb', fit: 'none' } },
});

/* ---------- M-09 剛体のつりあい ---------- */
defineSim({
  id: 'M-09', title: '剛体のつりあい',
  lead: '長さ 2.0 m の棒を支点で支え、おもりをつるします。おもりは棒の上をドラッグして動かせます。左回りと右回りの力のモーメントが等しいと棒は傾きません。',
  speeds: [1], tools: ['ruler'], dt: 1 / 240,
  params: [
    { key: 'xp', label: '支点の位置（左端から）', sym: 'x_0', unit: 'm', min: 0.1, max: 1.9, step: 0.05, value: 1.0 },
    { key: 'M', label: '棒の質量（一様）', sym: 'M', unit: 'kg', min: 0, max: 5, step: 0.1, value: 0 },
    { key: 'm1', label: 'おもり A の質量', sym: 'm_A', unit: 'kg', min: 0, max: 5, step: 0.1, value: 2 },
    { key: 'x1', label: 'おもり A の位置', sym: 'x_A', unit: 'm', min: 0, max: 2, step: 0.05, value: 0.4 },
    { key: 'm2', label: 'おもり B の質量', sym: 'm_B', unit: 'kg', min: 0, max: 5, step: 0.1, value: 1 },
    { key: 'x2', label: 'おもり B の位置', sym: 'x_B', unit: 'm', min: 0, max: 2, step: 0.05, value: 1.8 },
    { key: 'm3', label: 'おもり C の質量', sym: 'm_C', unit: 'kg', min: 0, max: 5, step: 0.1, value: 0 },
    { key: 'x3', label: 'おもり C の位置', sym: 'x_C', unit: 'm', min: 0, max: 2, step: 0.05, value: 1.5 },
    { key: 'lock', label: '手で棒を水平に支えておく', type: 'check', value: false },
    { key: 'arm', label: 'うでの長さ', type: 'check', value: true, group: '表示' },
    { key: 'cg', label: '重心', type: 'check', value: true, group: '表示' },
  ],
  init() { return { th: 0, w: 0, drag: null }; },
  update(s, p, dt) {
    if (p.lock) { s.th = 0; s.w = 0; return; }
    const t = m9Torque(p), I = m9Inertia(p);
    s.w += (t * Math.cos(s.th) / I - 1.5 * s.w) * dt; s.th += s.w * dt;
    const lim = 14 * DEG;
    if (s.th > lim) { s.th = lim; s.w = 0; } if (s.th < -lim) { s.th = -lim; s.w = 0; }
  },
  draw(g, s, p, st) {
    st.fit(-0.3, 2.3, -0.9, 0.9, { l: 16, r: 16, t: 30, b: 16 });
    st.paper(); st.cellNote();
    const py = 0.05, gy = -0.75;
    kFloor(g, st.X(-0.3), st.Y(gy), st.X(2.3));
    { const fg = g.createLinearGradient(st.X(p.xp) - 22, 0, st.X(p.xp) + 22, 0); fg.addColorStop(0, '#6b747c'); fg.addColorStop(0.45, '#d5dbe0'); fg.addColorStop(1, '#5f6870');
      D.poly(g, [[st.X(p.xp), st.Y(py)], [st.X(p.xp) - 22, st.Y(gy)], [st.X(p.xp) + 22, st.Y(gy)]], '#3f474f', 1.2, true, fg); }
    const P = x => { const d = x - p.xp; return [st.X(p.xp + d * Math.cos(s.th)), st.Y(py - d * Math.sin(s.th))]; };
    const a = P(0), b = P(2);
    { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); g.save(); g.translate(a[0], a[1]); g.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
      rrPath(g, -4, -6, L + 8, 12, 3); const wg = g.createLinearGradient(0, -6, 0, 6); wg.addColorStop(0, '#f0d3a2'); wg.addColorStop(1, '#b98a55'); g.fillStyle = wg; g.fill(); g.strokeStyle = '#7a5428'; g.lineWidth = 1; g.stroke(); g.restore(); }
    for (let x = 0; x <= 2.001; x += 0.1) { const q = P(x); D.line(g, q[0], q[1] - 4, q[0], q[1] + (Math.round(x * 10) % 5 ? 0 : 6), C('ink-2'), 1); }
    for (const x of [0, 0.5, 1, 1.5, 2]) { const q = P(x); D.text(g, `${x}`, q[0], q[1] - 10, { size: 10, align: 'center', color: C('ink-2') }); }
    const ws = [['A', p.m1, p.x1], ['B', p.m2, p.x2], ['C', p.m3, p.x3]];
    for (const [lab, m, x] of ws) {
      if (m <= 0) continue;
      const q = P(x), hh = 22 + m * 5, w = 26 + m * 2;
      D.line(g, q[0], q[1], q[0], q[1] + 20, C('ink-2'), 1.2);
      g.save(); rrPath(g, q[0] - w / 2, q[1] + 20, w, hh, 4); const mg = g.createLinearGradient(q[0] - w / 2, 0, q[0] + w / 2, 0); mg.addColorStop(0, '#5b6670'); mg.addColorStop(0.4, '#c5ced6'); mg.addColorStop(1, '#4b555e'); g.fillStyle = mg; g.fill(); g.strokeStyle = '#2f363c'; g.lineWidth = 1; g.stroke(); g.restore();
      D.line(g, q[0] - w / 2 + 2, q[1] + 20 + hh * 0.33, q[0] + w / 2 - 2, q[1] + 20 + hh * 0.33, 'rgba(0,0,0,0.25)', 1);
      D.text(g, lab, q[0], q[1] + 20 + hh / 2 + 4, { size: 11, align: 'center', weight: 800, color: '#ffffff' });
      D.text(g, `${fmt(m, 2)} kg`, q[0] + w / 2 + 4, q[1] + 20 + hh / 2 + 4, { size: 10.5, weight: 700 });
      D.arrow(g, q[0], q[1] + 20 + hh + 2, q[0], q[1] + 20 + hh + 2 + m * 9.8 * 1.6, C('q-force'), 2);
      if (p.arm) { D.line(g, st.X(p.xp), st.Y(gy) + 14, q[0], st.Y(gy) + 14, C('ink-3'), 1, [3, 3]); D.text(g, `${fmtFix(Math.abs(x - p.xp), 2)} m`, (st.X(p.xp) + q[0]) / 2, st.Y(gy) + 28, { size: 10.5, align: 'center', color: C('ink-2') }); }
    }
    if (p.M > 0) { const q = P(1); D.arrow(g, q[0], q[1], q[0], q[1] + p.M * 9.8 * 1.6, rgba(C('q-force'), 0.6), 1.8); D.text(g, '棒の重力', q[0] + 6, q[1] + 18, { size: 10.5, color: C('q-force') }); }
    const N = (p.m1 + p.m2 + p.m3 + p.M) * 9.8;
    const pv = P(p.xp);
    if (N > 0 && (p.lock || Math.abs(m9Torque(p)) < 1e-6)) D.arrow(g, pv[0] + 12, pv[1] + 40, pv[0] + 12, pv[1] + 40 - N * 1.2, C('q-force'), 2);
    if (p.cg) {
      const tot = p.m1 + p.m2 + p.m3 + p.M;
      if (tot > 0) { const xg = (p.m1 * p.x1 + p.m2 * p.x2 + p.m3 * p.x3 + p.M * 1) / tot, q = P(xg); D.circle(g, q[0], q[1], 6, C('sheet'), C('q-vel'), 2); D.text(g, 'G', q[0] - 4, q[1] - 10, { size: 12, weight: 700, color: C('q-vel') }); }
    }
    const t = m9Torque(p);
    nvChip(g, 14, 22, Math.abs(t) < 1e-6 ? 'つりあっている' : (t > 0 ? '右側が下がる向きに回る' : '左側が下がる向きに回る'), Math.abs(t) < 1e-6 ? '#2f9e44' : '#d05a2f', { size: 12.5 });
  },
  pointer: {
    hover(s, p, w, r) { return m9Hit(s, p, w, r) ? 'ew-resize' : ''; },
    down(s, p, w, r) { const k = m9Hit(s, p, w, r); if (k) { s.drag = k; return true; } return false; },
    move(s, p, w, r) { if (!s.drag) return; const x = clamp(p.xp + (w.x - p.xp) / Math.cos(s.th), 0, 2); r.setParamValue(s.drag, Math.round(x * 20) / 20); },
    up(s) { s.drag = null; },
  },
  readouts(s, p) {
    let ccw = 0, cw = 0;
    for (const [m, x] of [[p.m1, p.x1], [p.m2, p.x2], [p.m3, p.x3], [p.M, 1]]) { const t = m * 9.8 * (x - p.xp); if (t > 0) cw += t; else ccw -= t; }
    return [
      { label: '左回りの力のモーメントの和', v: ccw, unit: 'N·m', sig: 3 },
      { label: '右回りの力のモーメントの和', v: cw, unit: 'N·m', sig: 3 },
      { label: '支点が棒を支える力（つりあいのとき）', sym: 'N', v: (p.m1 + p.m2 + p.m3 + p.M) * 9.8, unit: 'N', sig: 3 },
      { label: '棒の傾き', v: s.th / DEG, unit: '°', digits: 1 },
    ];
  },
  series: [],
});
function m9Torque(p) { let t = 0; for (const [m, x] of [[p.m1, p.x1], [p.m2, p.x2], [p.m3, p.x3], [p.M, 1]]) t += m * 9.8 * (x - p.xp); return t; }
function m9Inertia(p) { let I = p.M * (4 / 12 + sq(1 - p.xp)) + 0.05; for (const [m, x] of [[p.m1, p.x1], [p.m2, p.x2], [p.m3, p.x3]]) I += m * sq(x - p.xp); return I; }
function m9Hit(s, p, w, r) {
  const st = r.stage;
  for (const [k, m, x] of [['x1', p.m1, p.x1], ['x2', p.m2, p.x2], ['x3', p.m3, p.x3]]) {
    if (m <= 0) continue;
    const d = x - p.xp, qx = st.X(p.xp + d * Math.cos(s.th)), qy = st.Y(0.05 - d * Math.sin(s.th));
    if (Math.abs(w.px - qx) < 20 && w.py > qy - 8 && w.py < qy + 60) return k;
  }
  return null;
}

/* ---------- M-10 等速円運動 ---------- */
defineSim({
  id: 'M-10', title: '等速円運動',
  lead: 'なめらかな水平面の上で、糸につないだ球を中心のまわりに回します（真上から見た図）。「糸を切る」と、球はそのときの速度の向きにまっすぐ進みます。',
  dt: 1 / 240,
  params: [
    { key: 'r', label: '半径', sym: 'r', unit: 'm', min: 0.2, max: 1.5, step: 0.05, value: 1, reset: true },
    { key: 'w', label: '角速度', sym: 'ω', unit: 'rad/s', min: 0.5, max: 6, step: 0.1, value: 2, reset: true },
    { key: 'm', label: '質量', sym: 'm', unit: 'kg', min: 0.1, max: 2, step: 0.1, value: 0.5 },
    { key: 'sv', label: '速度', type: 'check', value: true, group: '表示', color: 'q-vel' },
    { key: 'sf', label: '向心力（糸が引く力）', type: 'check', value: true, group: '表示', color: 'q-force' },
    { key: 'cf', label: '遠心力（いっしょに回る人から見た力）', type: 'check', value: false, group: '表示', color: 'q-force', dash: true },
    { key: 'dots', label: '0.1 秒ごとの位置', type: 'check', value: true, group: '表示' },
  ],
  actions: [{ label: '糸を切る', run: s => { if (!s.cut) { s.cut = true; } } }],
  graph: { x: 't', y: 'x' },
  init(p) { return { ph: 0, x: p.r, y: 0, vx: 0, vy: p.r * p.w, cut: false, dots: [], next: 0 }; },
  update(s, p, dt) {
    if (!s.cut) { s.ph += p.w * dt; s.x = p.r * Math.cos(s.ph); s.y = p.r * Math.sin(s.ph); s.vx = -p.r * p.w * Math.sin(s.ph); s.vy = p.r * p.w * Math.cos(s.ph); }
    else { s.x += s.vx * dt; s.y += s.vy * dt; if (Math.hypot(s.x, s.y) > 4) return 'pause'; }
    if (s.t >= s.next) { s.dots.push([s.x, s.y]); s.next += 0.1; if (s.dots.length > 80) s.dots.shift(); }
  },
  draw(g, s, p, st) {
    const narrow = st.w < 640;
    st.fit(-2, 2, -1.7, 1.7, { l: 10, r: narrow ? 10 : st.w * 0.3, t: 10, b: 10 });
    st.paper(); st.cellNote();
    const O = [st.X(0), st.Y(0)];
    /* なめらかな台（真上から見た図） */
    g.save(); D.circle(g, O[0], O[1], st.L(1.85), null); const tg = g.createRadialGradient(O[0] - st.L(0.5), O[1] - st.L(0.6), st.L(0.2), O[0], O[1], st.L(1.85));
    tg.addColorStop(0, Theme.dark ? '#3b4a57' : '#f4f8fb'); tg.addColorStop(1, Theme.dark ? '#24303a' : '#d8e3ea'); g.fillStyle = tg; g.fill(); g.strokeStyle = Theme.dark ? '#6b7c8a' : '#9fb0bd'; g.lineWidth = 2; g.stroke(); g.restore();
    D.circle(g, O[0], O[1], st.L(p.r), null, rgba(C('ink-3'), 0.7), 1, );
    /* 通ったあと（だんだん薄く） */
    if (!s.cut) { g.save(); g.lineCap = 'round'; for (let i = 0; i < 24; i++) { const a0 = s.ph - (i + 1) * 0.06, a1 = s.ph - i * 0.06; g.strokeStyle = `rgba(229,72,77,${0.4 * (1 - i / 24)})`; g.lineWidth = 6; g.beginPath(); g.arc(O[0], O[1], st.L(p.r), -a1, -a0); g.stroke(); } g.restore(); }
    if (p.dots) for (const [x, y] of s.dots) D.circle(g, st.X(x), st.Y(y), 2.4, C('sheet'), C('ink-2'), 1);
    const bx = st.X(s.x), by = st.Y(s.y);
    /* 中心のくい */
    kShadow(g, O[0] + 3, O[1] + 4, 20, 0.25); kBall(g, O[0], O[1], 7, '#59636c');
    if (!s.cut) {
      D.line(g, O[0], O[1], bx, by, '#6b5a3a', 1.6);
      if (!narrow) { const mx = (O[0] + bx) / 2, my = (O[1] + by) / 2, nx = -(by - O[1]), ny = bx - O[0], L = Math.hypot(nx, ny) || 1; D.sym(g, 'r', mx + nx / L * 12 - 4, my + ny / L * 12 + 4, { size: 13, color: C('ink-2') }); }
    } else { g.save(); g.setLineDash([4, 4]); D.line(g, O[0], O[1], O[0] + (bx - O[0]) * 0.15, O[1] + (by - O[1]) * 0.15, '#6b5a3a', 1.2); g.restore(); }
    kShadow(g, bx + 4, by + 6, 28, 0.3);
    kBall(g, bx, by, 11, '#e5484d');
    if (p.sv) { D.arrow(g, bx, by, bx + s.vx * 18, by - s.vy * 18, C('q-vel')); D.sym(g, 'v', bx + s.vx * 18 + 6, by - s.vy * 18, { color: C('q-vel') }); }
    if (!s.cut) {
      const F = p.m * p.r * p.w * p.w, L = clamp(F * 12, 10, 140), ux = -s.x / p.r, uy = -s.y / p.r;
      if (p.sf) { D.arrow(g, bx, by, bx + ux * L, by - uy * L, C('q-force')); D.text(g, '向心力', bx + ux * (L + 10), by - uy * (L + 10) + 4, { size: 11, color: C('q-force'), align: 'center', bg: rgba(C('sheet'), 0.85) }); }   /* 矢印の先の向こう側に書く（球と重ならない） */
      if (p.cf) { g.save(); g.setLineDash([5, 3]); D.arrow(g, bx, by, bx - ux * L, by + uy * L, C('q-force'), 2); g.restore(); D.text(g, '遠心力（見かけの力）', bx - ux * L + 6, by + uy * L + 4, { size: 11, color: C('q-force'), bg: rgba(C('sheet'), 0.8) }); }
    } else kLabel(g, '糸を切ったので、球は力を受けずに等速直線運動をします', 14, 24, { size: 12, color: C('ink') });
    /* 右：速度の変化は中心を向く（少し時間がたつ前と後の速度を並べる） */
    if (!narrow) {
      const R = { x: st.w * 0.7 + 10, y: 20, w: st.w * 0.3 - 26, h: Math.min(st.h - 40, 300) };
      kPlot(g, R.x + 8, R.y + 8, R.w - 16, R.h - 16);
      D.text(g, '速度の変化 Δv はどちら向き？', R.x + 6, R.y + 20, { size: 11.5, weight: 800 });
      /* 矢印は、題名と下の説明文の間（枠の中ほど）に収める */
      const c = [R.x + R.w / 2, R.y + R.h * 0.46], vl = Math.max(20, Math.min(R.w * 0.36, 90, R.h * 0.46 - 52)), dph = 0.6;
      const ph1 = s.cut ? 0 : s.ph, ph2 = ph1 + dph;
      const v1 = [-Math.sin(ph1), Math.cos(ph1)], v2 = [-Math.sin(ph2), Math.cos(ph2)];
      const P = v => [c[0] + v[0] * vl, c[1] - v[1] * vl];
      D.arrow(g, c[0], c[1], ...P(v1), '#7fa8e8', 2.2); D.arrow(g, c[0], c[1], ...P(v2), C('q-vel'), 2.2);
      D.arrow(g, ...P(v1), ...P(v2), C('q-force'), 2);
      const m = [(P(v1)[0] + P(v2)[0]) / 2, (P(v1)[1] + P(v2)[1]) / 2];
      D.sym(g, 'v_1', P(v1)[0] + 4, P(v1)[1] - 4, { size: 12, color: '#5a86c8' }); D.sym(g, 'v_2', P(v2)[0] + 4, P(v2)[1] - 4, { size: 12, color: C('q-vel') });
      D.text(g, 'Δv', m[0] + 8, m[1] + 4, { size: 12, weight: 800, color: C('q-force') });
      /* そのときの球の位置から見た中心の向き */
      const mid = (ph1 + ph2) / 2, cdir = [-Math.cos(mid), -Math.sin(mid)];
      g.save(); g.setLineDash([3, 3]); D.line(g, m[0], m[1], m[0] + cdir[0] * 40, m[1] - cdir[1] * 40, rgba(C('ink-3'), 0.9), 1.2); g.restore();
      /* 破線（中心の向き）の説明は、下の説明文にまとめる（矢印のそばに書くと Δv の文字と重なるため） */
      n1FitText(g, '破線はそのときの中心の向き。速さは同じでも向きが変わる → 中心向きの加速度', R.x + 6, R.y + R.h - 26, R.w - 12, { lines: 3, size: 10.5, color: C('ink-2') });
    }
  },
  readouts(s, p) {
    return [
      { label: '速さ rω', sym: 'v', v: p.r * p.w, unit: 'm/s', sig: 3 },
      /* 糸を切ったあとは円運動ではないので、周期は「—」、糸の力（向心力）と加速度は 0 */
      { label: '周期 2π／ω', sym: 'T', v: s.cut ? NaN : TAU / p.w, unit: 's', sig: 3 },
      { label: s.cut ? '加速度（糸が切れたので 0）' : '向心加速度 rω²', sym: 'a', v: s.cut ? 0 : p.r * p.w * p.w, unit: 'm/s²', sig: 3 },
      { label: s.cut ? '球が受ける力（糸が切れたので 0）' : '向心力 mrω²', sym: 'F', v: s.cut ? 0 : p.m * p.r * p.w * p.w, unit: 'N', sig: 3 },
    ];
  },
  series: [
    { key: 'x', label: '位置の x 成分', sym: 'x', unit: 'm', get: s => s.x },
    { key: 'y', label: '位置の y 成分', sym: 'y', unit: 'm', get: s => s.y },
    { key: 'vx', label: '速度の x 成分', sym: 'v_x', unit: 'm/s', color: 'q-vel', get: s => s.vx },
  ],
});

