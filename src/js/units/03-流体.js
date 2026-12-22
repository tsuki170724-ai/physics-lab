'use strict';
/* ============================================================
   流体（発展）：連続の式とベルヌーイの定理、トリチェリの定理
   ============================================================ */
const RHO_W = 1000;

/* ---------- M-13 連続の式とベルヌーイの定理（ベンチュリ管） ----------
   太さが変わる水平な管に水を流す。体積流量 Q ＝ Sv は管のどこでも同じ（連続の式）。
   摩擦を無視すると p ＋ ½ρv² が一定（ベルヌーイの定理）なので、細い所ほど速く、圧力が低い。
   圧力は管に立てた細いガラス管（マノメーター）の水柱の高さ h ＝ p／ρg で読む。 */
function m13Geom(p) {
  const d1 = 4, d2 = p.d2, S1 = Math.PI * d1 * d1 / 4, S2 = Math.PI * d2 * d2 / 4;   // cm, cm²
  const v1 = p.v1, v2 = v1 * S1 / S2;                                                   // m/s
  const dp = 0.5 * RHO_W * (v2 * v2 - v1 * v1);                                         // Pa
  const h1 = p.h1, h2 = h1 - dp / (RHO_W * 9.8) * 100;                                  // cm
  return { d1, d2, S1, S2, v1, v2, dp, h1, h2, Q: S1 * 1e-4 * v1 * 1000 };              // Q は L/s
}
/* 管の位置 x（0〜1）での直径 [cm] */
function m13D(p, x) {
  const d1 = 4, d2 = p.d2, a = 0.36, b = 0.64;
  if (x < a - 0.12 || x > b + 0.12) return d1;
  if (x >= a && x <= b) return d2;
  const u = x < a ? (a - x) / 0.12 : (x - b) / 0.12;
  return d2 + (d1 - d2) * (1 - Math.cos(Math.PI * u)) / 2;
}
defineSim({
  id: 'M-13', title: '連続の式とベルヌーイの定理',
  lead: '太さが変わる水平な管（ベンチュリ管）に水を流します。細い所では流れが速くなり（連続の式）、圧力が低くなります（ベルヌーイの定理）。管に立てたガラス管の水の高さで、圧力のちがいを読み取ります。',
  speeds: [0.25, 0.5, 1], tools: ['ruler'],
  params: [
    { key: 'v1', label: '太い所の流れの速さ', sym: 'v_1', unit: 'm/s', min: 0.1, max: 1.2, step: 0.05, value: 0.5 },
    { key: 'd2', label: '細い所の直径', sym: 'd_2', unit: 'cm', min: 1.6, max: 4, step: 0.1, value: 2.5 },
    { key: 'h1', label: '太い所の水柱の高さ', sym: 'h_1', unit: 'cm', min: 10, max: 40, step: 1, value: 30 },
    { key: 'calc', label: 'ベルヌーイの定理で計算した値を表示', type: 'check', value: false, group: '表示' },
  ],
  columns: [
    { key: 'v1', label: '太い所の速さ', sym: 'v_1', unit: 'm/s', get: (s, p) => m13Geom(p).v1, sig: 3 },
    { key: 'v2', label: '細い所の速さ', sym: 'v_2', unit: 'm/s', get: (s, p) => m13Geom(p).v2, sig: 3 },
    { key: 'dv2', label: 'v₂² − v₁²', unit: 'm²/s²', get: (s, p) => { const q = m13Geom(p); return q.v2 * q.v2 - q.v1 * q.v1; }, sig: 3 },
    { key: 'dp', label: '圧力の差 p₁ − p₂', unit: 'Pa', get: (s, p) => m13Geom(p).dp, sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'dv2', y: 'dp', fit: 'prop' } },
  init() { return { ps: Array.from({ length: 140 }, () => ({ x: Math.random(), r: Math.random() * 2 - 1 })) }; },
  update(s, p, dt) {
    const L = 1.4;      // 管の長さ [m]
    for (const q of s.ps) {
      const d = m13D(p, q.x), v = p.v1 * (4 / d) ** 2;
      q.x += v * dt / L;
      if (q.x > 1) { q.x -= 1; q.r = Math.random() * 2 - 1; }
    }
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h, q = m13Geom(p), narrow = W < 640;
    const x0 = narrow ? 14 : 40, x1 = W - (narrow ? 14 : 40), cy = Hh * (narrow ? 0.72 : 0.7), k = Math.min(9, (Hh * 0.18) / 4);   // 1 cm の px
    const X = u => x0 + (x1 - x0) * u, R = u => m13D(p, u) / 2 * k;
    /* 管（ガラス）と水 */
    const top = [], bot = []; for (let i = 0; i <= 120; i++) { const u = i / 120; top.push([X(u), cy - R(u)]); bot.push([X(u), cy + R(u)]); }
    g.save(); g.beginPath(); top.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); for (let i = bot.length - 1; i >= 0; i--) g.lineTo(bot[i][0], bot[i][1]); g.closePath();
    const wg = g.createLinearGradient(0, cy - 2 * k, 0, cy + 2 * k); wg.addColorStop(0, rgba(C('water'), 0.55)); wg.addColorStop(0.5, rgba(C('water'), 0.35)); wg.addColorStop(1, rgba(C('water'), 0.6)); g.fillStyle = wg; g.fill(); g.restore();
    /* 水の粒（同じ流量なので、細い所では速く進む） */
    for (const pt of s.ps) { const u = pt.x, y = cy + pt.r * R(u) * 0.85, v = p.v1 * (4 / m13D(p, u)) ** 2; const tail = Math.min(26, v * 18); g.save(); g.strokeStyle = 'rgba(30,90,170,0.45)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(X(u) - tail, y); g.lineTo(X(u), y); g.stroke(); g.restore(); D.circle(g, X(u), y, 2, '#1e5aaa'); }
    for (const pts of [top, bot]) { g.save(); g.strokeStyle = Theme.dark ? 'rgba(190,220,240,0.8)' : 'rgba(70,110,150,0.9)'; g.lineWidth = 2.2; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.restore(); }
    g.save(); g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1.4; g.beginPath(); top.forEach(([x, y], i) => (i ? g.lineTo(x, y + 3) : g.moveTo(x, y + 3))); g.stroke(); g.restore();
    /* 流れの向き */
    D.arrow(g, x0 - 2, cy, x0 + 26, cy, C('q-vel'), 2.4); D.arrow(g, x1 - 26, cy, x1 + 2, cy, C('q-vel'), 2.4);
    /* マノメーター（太い所・細い所・もとの太さにもどった所） */
    const hk = Math.min(5.5, (cy - 2 * k - 60) / 42);   // 1 cm の水柱の px
    const tubes = [[0.18, q.h1, '1'], [0.5, q.h2, '2'], [0.82, q.h1, '3']];
    for (const [u, hcm, lab] of tubes) {
      const xt = X(u), yb = cy - R(u), tw = 9, ytop = cy - 2 * k - 42 * hk - 10;
      g.save(); rrPath(g, xt - tw / 2, ytop, tw, yb - ytop + 2, 3); g.fillStyle = Theme.dark ? 'rgba(220,240,255,0.12)' : 'rgba(255,255,255,0.85)'; g.fill(); g.strokeStyle = Theme.dark ? 'rgba(190,220,240,0.7)' : 'rgba(70,110,150,0.85)'; g.lineWidth = 1.3; g.stroke(); g.restore();
      const yw = yb - Math.max(0, hcm) * hk;
      if (hcm > 0) { g.save(); rrPath(g, xt - tw / 2 + 1.5, yw, tw - 3, yb - yw, 2); g.fillStyle = rgba(C('water'), 0.8); g.fill(); g.restore(); D.line(g, xt - 9, yw, xt + 9, yw, '#1e5aaa', 1.6); }
      for (let c = 0; c <= 40; c += 5) { const y = yb - c * hk; D.line(g, xt + tw / 2, y, xt + tw / 2 + (c % 10 ? 3 : 6), y, C('ink-2'), 1); if (c % 10 === 0 && lab === '1') D.text(g, `${c}`, xt + tw / 2 + 8, y + 3.5, { size: 9, color: C('ink-2') }); }
      kLabel(g, `h${['₁', '₂', '₃'][+lab - 1]} ${hcm > 0 ? fmtFix(hcm, 1) + ' cm' : '0（空気を吸いこむ）'}`, xt, ytop - 8, { size: 11, weight: 700, align: 'center', color: C('ink') });
    }
    /* 2 つの水面の差 */
    { const xa = X(0.18), xb = X(0.5), ya = cy - R(0.18) - q.h1 * hk, yb2 = cy - R(0.5) - Math.max(0, q.h2) * hk, xm = (xa + xb) / 2;
      g.save(); g.setLineDash([4, 3]); D.line(g, xa + 8, ya, xb + 14, ya, C('q-force'), 1.2); g.restore();
      if (yb2 - ya > 8) { D.arrow(g, xb + 14, ya, xb + 14, yb2, C('q-force'), 1.6, 7); kLabel(g, `Δh ${fmtFix(q.h1 - Math.max(0, q.h2), 1)} cm`, xb + 20, (ya + yb2) / 2 + 4, { size: 11, weight: 700, color: C('q-force') }); }
      void xm; }
    /* 速さの表示 */
    kLabel(g, `v₁ ＝ ${fmt(q.v1, 3)} m/s`, X(0.18), cy + 2 * k + 22, { size: 12, weight: 700, align: 'center', color: C('q-vel') });
    kLabel(g, `v₂ ＝ ${fmt(q.v2, 3)} m/s`, X(0.5), cy + 2 * k + 22, { size: 12, weight: 700, align: 'center', color: C('q-vel') });
    D.text(g, `直径 ${fmt(q.d1, 2)} cm`, X(0.08), cy + 2 * k + 42, { size: 10.5, align: 'center', color: C('ink-2') });
    D.text(g, `直径 ${fmt(q.d2, 2)} cm`, X(0.5), cy + 2 * k + 42, { size: 10.5, align: 'center', color: C('ink-2') });
    if (!narrow) D.text(g, `流量 Q ＝ ${fmt(q.Q, 3)} L/s（どこでも同じ）`, X(1), 22, { size: 12, weight: 700, align: 'right' });
    if (p.calc) kLabel(g, `p₁ − p₂ ＝ ½ρ(v₂² − v₁²) ＝ ${fmt(q.dp, 3)} Pa → Δh ＝ ${fmtFix(q.dp / (RHO_W * 9.8) * 100, 1)} cm`, 14, narrow ? 40 : 22, { size: 11.5, weight: 700, color: C('q-force') });
  },
  readouts(s, p) {
    const q = m13Geom(p);
    const out = [
      { label: '太い所の断面積', sym: 'S_1', v: q.S1, unit: 'cm²', sig: 3 },
      { label: '細い所の断面積', sym: 'S_2', v: q.S2, unit: 'cm²', sig: 3 },
      { label: '細い所の速さ（S₁v₁ ＝ S₂v₂ から）', sym: 'v_2', v: q.v2, unit: 'm/s', sig: 3 },
      { label: '水柱の高さの差', sym: 'Δh', v: q.h1 - q.h2, unit: 'cm', sig: 3 },
      { label: '圧力の差 ρgΔh', sym: 'p_1−p_2', v: q.dp, unit: 'Pa', sig: 3 },
    ];
    if (p.calc) out.push({ label: '½ρ(v₂² − v₁²)', v: q.dp, unit: 'Pa', sig: 3 });
    return out;
  },
  readNote: '水の密度を 1.0×10³ kg/m³、管の中の摩擦（粘り気）は無視しています。細い所を通りすぎて太さがもとにもどると、速さも圧力ももとにもどります（3 本目のガラス管）。',
  series: [],
});

/* ---------- M-14 トリチェリの定理（水槽から流れ出す水） ----------
   水面から深さ h の穴から出る水の速さは v ＝ √(2gh)（高さ h から自由落下したときと同じ）。
   水が出るにつれて水面が下がり、勢いが弱まる。台の上の水槽から出た水は放物線を描いて床に落ちる。 */
const M14 = { A: 120, a: 0.5, Ht: 50 };   // 水槽の断面積 cm²・穴の面積 cm²・水槽の高さ cm
function m14Stand(p) { return p.mode === 'three' ? 0 : 30; }   // 台の高さ cm（3 つの穴のときは床に置く）
function m14Holes(p) { return p.mode === 'three' ? [10, 25, 40] : [p.y]; }
defineSim({
  id: 'M-14', title: 'トリチェリの定理（流れ出す水の速さ）',
  lead: '台の上の水槽の横に穴をあけ、流れ出す水の速さと、床に落ちる位置を調べます。穴から出る水の速さは、水面からの深さ h で決まり v ＝ √(2gh) になります（トリチェリの定理）。水が出ていくと水面が下がり、勢いが弱まります。',
  dt: 1 / 240, speeds: [0.5, 1, 2, 4], tools: ['ruler', 'watch'], worldUnit: 'cm',
  params: [
    { key: 'mode', label: '穴', type: 'seg', value: 'one', reset: true, options: [{ label: '1 つ', value: 'one' }, { label: '高さのちがう 3 つ', value: 'three' }] },
    { key: 'H0', label: 'はじめの水面の高さ（水槽の底から）', sym: 'H', unit: 'cm', min: 15, max: 48, step: 1, value: 45, reset: true },
    { key: 'y', label: '穴の高さ（水槽の底から）', sym: 'y', unit: 'cm', min: 2, max: 40, step: 1, value: 10, reset: true, show: p => p.mode === 'one' },
    { key: 'keep', label: '水を足して水面の高さを保つ', type: 'check', value: false },
    { key: 'g', label: '重力加速度', sym: 'g', type: 'select', options: G_OPTIONS, value: 9.8, reset: true },
  ],
  columns: [
    { key: 'h', label: '穴の深さ（水面から）', sym: 'h', unit: 'cm', get: (s, p) => Math.max(0, s.H - m14Holes(p)[0]), sig: 3 },
    { key: 'v', label: '流れ出る速さ', sym: 'v', unit: 'm/s', get: (s, p) => Math.sqrt(2 * p.g * Math.max(0, s.H - m14Holes(p)[0]) / 100), sig: 3 },
    { key: 'v2', label: 'v²', unit: 'm²/s²', get: (s, p) => 2 * p.g * Math.max(0, s.H - m14Holes(p)[0]) / 100, sig: 3 },
  ],
  graph: { x: 't', y: 'H' },
  init(p) { return { H: p.H0, drops: [], acc: 0 }; },
  update(s, p, dt) {
    const holes = m14Holes(p), g = p.g;
    let out = 0;
    for (const y of holes) if (s.H > y) out += M14.a * Math.sqrt(2 * g * (s.H - y) / 100) * 100;   // cm³/s
    if (!p.keep) s.H = Math.max(Math.min(...holes), s.H - out / M14.A * dt);
    /* しぶき（飛んでいく水の粒） */
    s.acc += dt;
    if (s.acc > 0.03) {
      s.acc = 0;
      for (const y of holes) if (s.H > y + 0.05) { const v = Math.sqrt(2 * g * (s.H - y) / 100) * 100; s.drops.push({ x: 0, y: m14Stand(p) + y, vx: v, vy: 0, ok: true }); }
    }
    for (const d of s.drops) { d.vy -= g * 100 * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
    s.drops = s.drops.filter(d => d.y > 0 && d.x < 400);
    if (!p.keep && holes.every(y => s.H <= y + 0.02) && !s.drops.length) return 'pause';
  },
  draw(g, s, p, st) {
    const holes = m14Holes(p), gg = p.g;
    const Rmax = 2 * Math.sqrt(Math.max(1, p.H0 / 2 * (m14Stand(p) + p.H0) / 2) ) + 20;
    st.fit(-34, Math.max(110, Rmax + 10), -4, m14Stand(p) + M14.Ht + 8, { l: 14, r: 14, t: 24, b: 30, alignY: 0 });
    st.paper(); st.cellNote();
    const X = st.X.bind(st), Y = st.Y.bind(st), L = st.L.bind(st);
    kFloor(g, X(-34), Y(0), X(Math.max(110, Rmax + 10)));
    /* 台 */
    if (m14Stand(p) > 0) kBlock(g, X(-14), Y(m14Stand(p) / 2), L(30), L(m14Stand(p)), { col: '#c99a62', wood: true });
    /* 水槽（ガラス）と水 */
    const tw = 22, tx0 = -tw - 2, ty0 = m14Stand(p);
    g.save(); const wgr = g.createLinearGradient(0, Y(ty0 + s.H), 0, Y(ty0)); wgr.addColorStop(0, rgba(C('water'), 0.45)); wgr.addColorStop(1, rgba(C('water'), 0.75)); g.fillStyle = wgr; g.fillRect(X(tx0), Y(ty0 + s.H), L(tw), L(s.H)); g.restore();
    g.save(); g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1.4; g.beginPath(); for (let x = tx0; x <= tx0 + tw; x += 0.5) g.lineTo(X(x), Y(ty0 + s.H) + Math.sin(x * 1.3 + (s.t || 0) * 4) * 0.8); g.stroke(); g.restore();
    kGlass(g, X(tx0) - 3, Y(ty0 + M14.Ht), L(tw) + 6, L(M14.Ht) + 3, 3, { fill: 'rgba(220,238,250,0.15)' }); kGlassShine(g, X(tx0) - 3, Y(ty0 + M14.Ht), L(tw) + 6, L(M14.Ht) + 3, 3);
    if (p.keep) { const fx = X(tx0 + tw * 0.4); for (let k = 0; k < 4; k++) { const yy = Y(ty0 + M14.Ht + 6) + ((s.t || 0) * 120 + k * 12) % 40; D.circle(g, fx, Math.min(yy, Y(ty0 + s.H)), 2, rgba(C('water'), 0.9)); } kMetal(g, fx - 10, Y(ty0 + M14.Ht + 10), 20, 6, '#8d969f', { r: 2, vert: false }); }
    /* 目盛り（水槽の底から） */
    for (let c = 0; c <= M14.Ht; c += 5) { const y = Y(ty0 + c); D.line(g, X(tx0) - 3, y, X(tx0) - 3 - (c % 10 ? 4 : 8), y, C('ink-2'), 1); if (c % 10 === 0) D.text(g, `${c}`, X(tx0) - 14, y + 3.5, { size: 9.5, align: 'right', color: C('ink-2') }); }
    D.text(g, 'cm', X(tx0) - 14, Y(ty0 + M14.Ht) - 8, { size: 9.5, align: 'right', color: C('ink-2') });
    /* 穴と、流れ出る水の放物線 */
    holes.forEach((y, i) => {
      const hx = X(-2), hy = Y(ty0 + y), on = s.H > y + 0.05, h = Math.max(0, s.H - y), v = Math.sqrt(2 * gg * h / 100) * 100;
      D.circle(g, hx, hy, 3, '#1b2a3a');
      if (on) {
        const T = Math.sqrt(2 * (ty0 + y) / (gg * 100)), R = v * T;
        g.save(); g.strokeStyle = rgba(C('water'), 0.75); g.lineWidth = Math.max(2, L(0.9)); g.lineCap = 'round'; g.beginPath();
        for (let k = 0; k <= 40; k++) { const t2 = T * k / 40; g.lineTo(X(-2 + v * t2), Y(ty0 + y - 0.5 * gg * 100 * t2 * t2)); } g.stroke(); g.restore();
        const col = ['#e5484d', '#2e9e4f', '#3d7bd9'][holes.length > 1 ? i : 0];
        D.line(g, X(-2 + R), Y(0) - 6, X(-2 + R), Y(0) + 6, col, 2.2);
        kLabel(g, `${fmt(R, 3)} cm`, X(-2 + R), Y(0) + 18 + (holes.length > 1 ? i * 14 : 0), { size: 10.5, align: 'center', weight: 700, color: col });
        kLabel(g, `h ${fmtFix(h, 1)} cm ・ v ${fmt(v / 100, 3)} m/s`, hx + 8, hy - 6, { size: 10.5, weight: 700, color: col });
        /* 水面からの深さ h */
        if (holes.length === 1) { g.save(); g.setLineDash([3, 3]); D.line(g, X(tx0 + tw * 0.5), Y(ty0 + s.H), X(tx0 + tw * 0.5), hy, C('q-force'), 1.2); g.restore(); D.sym(g, 'h', X(tx0 + tw * 0.5) + 4, (Y(ty0 + s.H) + hy) / 2 + 4, { size: 13, color: C('q-force') }); }
      }
    });
    for (const d of s.drops) D.circle(g, X(-2 + d.x), Y(d.y), 1.8, rgba(C('water'), 0.9));
    /* 床のしぶき */
    if (m14Stand(p) > 0) kLabel(g, `台の高さ ${m14Stand(p)} cm`, X(-14), Y(m14Stand(p) / 2) + 4, { size: 10.5, align: 'center', color: '#3b2405', bg: 'rgba(255,255,255,0.6)' });
    if (holes.length === 3) n1FitText(g, '水面と床のちょうど真ん中の高さに近い穴ほど、遠くまで届きます', 12, 22, st.w - 24, { size: 11.5, weight: 700, color: C('ink') });
  },
  readouts(s, p) {
    const holes = m14Holes(p), y = holes[0], h = Math.max(0, s.H - y), v = Math.sqrt(2 * p.g * h / 100), T = Math.sqrt(2 * (m14Stand(p) + y) / 100 / p.g);
    return [
      { label: '水面の高さ（水槽の底から）', sym: 'H', v: s.H, unit: 'cm', digits: 1 },
      { label: holes.length > 1 ? 'いちばん下の穴の深さ' : '穴の深さ（水面から）', sym: 'h', v: h, unit: 'cm', digits: 1 },
      { label: '流れ出る速さ √(2gh)', sym: 'v', v: v, unit: 'm/s', sig: 3 },
      { label: '床までの落下時間', sym: 't', v: T, unit: 's', sig: 3 },
      { label: '床に届く距離 vt', v: v * T * 100, unit: 'cm', sig: 3 },
      { label: '流れ出る量（1 秒あたり）', v: holes.reduce((a2, yy) => a2 + (s.H > yy ? M14.a * Math.sqrt(2 * p.g * (s.H - yy) / 100) * 100 : 0), 0), unit: 'cm³/s', sig: 3 },
    ];
  },
  readNote: '水槽の断面積は 120 cm²、穴の面積は 0.5 cm²、台の高さは 30 cm（穴が 3 つのときは床に直接置く）です。穴のまわりの摩擦や、出る水の縮み（縮流）は無視しています。',
  series: [
    { key: 'H', label: '水面の高さ', sym: 'H', unit: 'cm', get: s => s.H },
    { key: 'v', label: '流れ出る速さ', sym: 'v', unit: 'm/s', color: 'q-vel', get: (s, p) => Math.sqrt(2 * p.g * Math.max(0, s.H - m14Holes(p)[0]) / 100) },
  ],
});

