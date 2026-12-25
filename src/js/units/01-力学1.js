'use strict';
/* ============================================================
   力学
   ============================================================ */

function drawCart(g, cx, groundY, wpx, hpx, label, o = {}) {
  /* 台車の幅に合わせて、高さと車輪の大きさを決める（幅が小さいときに車輪だけ大きくならないように） */
  hpx = Math.min(hpx, wpx * 0.5);
  const h = (hpx + 8) / 0.942, col = o.col || (label === 'B' ? '#e8833a' : '#3d7bd9');
  const wr = clamp(Math.min(h * 0.24, wpx * 0.11), 2.5, 12);
  const r = kCart(g, cx, groundY, wpx, h, col, { label, ang: cx / wr, wr });
  return { top: r.top, left: cx - wpx / 2, right: cx + wpx / 2 };
}
/* 記録テープ（記録タイマーの打点） */
function drawTape(g, st, xs, y0, x0, x1, label) {
  const a = st.X(x0), b = st.X(x1);
  g.save(); g.shadowColor = 'rgba(0,0,0,0.15)'; g.shadowBlur = 4; g.shadowOffsetY = 1.5;
  g.fillStyle = Theme.dark ? '#4a4538' : '#f6eedb'; g.fillRect(a, y0 - 8, b - a, 16); g.restore();
  D.line(g, a, y0 - 8, b, y0 - 8, Theme.dark ? '#6d6550' : '#d8cba8', 1); D.line(g, a, y0 + 8, b, y0 + 8, Theme.dark ? '#6d6550' : '#d8cba8', 1);
  for (const x of xs) { D.circle(g, st.X(x), y0, 2.4, Theme.dark ? '#e8e2d0' : '#2a2620'); }
  if (label) D.text(g, label, a + 4, y0 + 22, { size: 11, color: C('ink-2') });
}

/* ---------- M-01 等加速度直線運動 ---------- */
defineSim({
  id: 'M-01', title: '等加速度直線運動',
  lead: '一定の加速度で動く台車と、真上に投げた球を比べます。記録テープの打点は 0.1 秒ごとです。',
  params: [
    { key: 'mode', label: '実験', type: 'seg', value: 'cart', reset: true, rebuild: true, options: [{ label: '水平な台車', value: 'cart' }, { label: '真上に投げる', value: 'toss' }] },
    { key: 'v0', label: '初速度', sym: 'v_0', unit: 'm/s', min: -5, max: 10, step: 0.1, value: 2, reset: true, show: p => p.mode === 'cart' },
    { key: 'a', label: '加速度', sym: 'a', unit: 'm/s²', min: -3, max: 3, step: 0.1, value: 1, reset: true, show: p => p.mode === 'cart' },
    { key: 'u0', label: '投げ上げる速さ', sym: 'v_0', unit: 'm/s', min: 1, max: 25, step: 0.5, value: 12, reset: true, show: p => p.mode === 'toss' },
    { key: 'g', label: '重力加速度', sym: 'g', type: 'select', options: G_OPTIONS, value: 9.8, reset: true, show: p => p.mode === 'toss' },
    { key: 'sv', label: '速度', type: 'check', value: true, group: '表示', color: 'q-vel' },
    { key: 'sa', label: '加速度', type: 'check', value: true, group: '表示', color: 'q-acc' },
    { key: 'dots', label: '記録テープ（0.1 秒ごとの打点）', type: 'check', value: true, group: '表示' },
  ],
  graph: { x: 't', y: 'v' },
  init(p) {
    return { x: 0, v: p.mode === 'cart' ? p.v0 : p.u0, dots: [0], nextDot: 0.1, done: false };
  },
  update(s, p, dt) {
    const a = p.mode === 'cart' ? p.a : -p.g;
    const x0 = s.x, v0 = s.v;
    s.x += s.v * dt + 0.5 * a * dt * dt;
    s.v += a * dt;
    /* 地面に着いたら、着いた瞬間（1 コマの途中）までもどして止める（着地の速さが 1 コマ分大きくならないように） */
    if (p.mode === 'toss' && s.x < 0 && s.v < 0) {
      const f = clamp(x0 / (x0 - s.x), 0, 1);
      s.x = 0; s.v = v0 + a * dt * f; s.t -= (1 - f) * dt; s.done = true; return 'pause';
    }
    if (s.t + dt >= s.nextDot - 1e-9) { s.dots.push(s.x); s.nextDot += 0.1; }
    /* 台車が画面の端（−6 m・62 m）からはみ出す前に止める */
    if (p.mode === 'cart' && (s.x > 60 || s.x < -4.5 || s.t > 12)) return 'pause';
  },
  draw(g, s, p, st) {
    if (p.mode === 'cart') {
      st.fit(-6, 62, -2, 6, { l: 20, r: 20, t: 40, b: 60, alignY: 0.1 });
      st.paper(); st.cellNote();
      const gy = st.Y(0);
      kFloor(g, st.X(-6), gy, st.X(62));
      for (let x = 0; x <= 60; x += 10) {
        D.line(g, st.X(x), gy, st.X(x), gy + 6, C('ink-2'));
        D.text(g, `${x} m`, st.X(x), gy + 18, { size: 11, align: 'center', color: C('ink-2') });
      }
      /* 1 秒ごとの位置（旗）と、その 1 秒間に進んだ距離 */
      const marks = []; for (let i = 0; i < s.dots.length; i += 10) marks.push(s.dots[i]);
      const fy = gy - 74, by2 = gy - 96, placed = [];
      marks.forEach((x, k) => {
        const X = st.X(x); D.line(g, X, gy - 2, X, fy, rgba(C('ink-3'), 0.7), 1, [3, 3]);
        g.save(); g.fillStyle = k ? '#2f6fd8' : C('ink-2'); g.beginPath(); g.moveTo(X, fy); g.lineTo(X + 10, fy + 4); g.lineTo(X, fy + 8); g.closePath(); g.fill(); g.restore();
        /* 時刻の文字が、前に書いた文字と重なるときは、旗の下（ポールの横）へ段をずらして書く（行って戻る運動・はじめの短い区間） */
        let lv = 0; while (lv < 4 && placed.some(q => q.lv === lv && Math.abs(q.X - X) < 26)) lv++;
        placed.push({ X, lv });
        D.text(g, `${k} s`, X, lv ? fy + 6 + lv * 12 : fy - 4, { size: 10, align: lv ? 'left' : 'center', color: C('ink-2'), weight: 700, bg: lv ? rgba(C('sheet'), 0.85) : undefined });
        if (k > 0) {
          const X0 = st.X(marks[k - 1]), dx = x - marks[k - 1];
          /* 戻ってくるとき（はじめの向きと逆に進んだ区間）は、行きの区間と重ならないよう 1 段上にかく */
          const back = marks.length > 1 && Math.sign(dx) !== 0 && Math.sign(dx) !== Math.sign(marks[1] - marks[0]), yb = back ? by2 - 18 : by2;
          if (Math.abs(X - X0) > 6) {
            D.line(g, X0, yb, X, yb, '#2f6fd8', 1.4); D.line(g, X0, yb - 4, X0, yb + 4, '#2f6fd8', 1.4); D.line(g, X, yb - 4, X, yb + 4, '#2f6fd8', 1.4);
            if (Math.abs(X - X0) > 34) D.text(g, `${fmt(Math.abs(dx), 2)} m`, (X + X0) / 2, yb - 6, { size: 10, align: 'center', color: '#2f6fd8', weight: 700 });
          }
        }
      });
      if (marks.length > 1) D.text(g, '1 秒ごとに進んだ距離', st.X(-5.5), by2 - 38, { size: 11, weight: 700, color: '#2f6fd8' });
      /* 速度と時刻のグラフ（傾きが加速度） */
      { const gx0 = 70, gx1 = st.w - 170, gy1 = 64, gy0 = by2 - 60;
        if (gx1 - gx0 > 160 && gy0 - gy1 > 70) {
          kPlot(g, gx0, gy1, gx1 - gx0, gy0 - gy1);
          const vA = p.v0, vB = p.v0 + p.a * 12, vlo = Math.min(0, vA, vB), vhi = Math.max(0.5, vA, vB);
          const TX = tt => gx0 + (gx1 - gx0) * tt / 12, VY = v => gy0 - (gy0 - gy1) * (v - vlo) / (vhi - vlo);
          for (let k = 0; k <= 12; k += 2) { D.line(g, TX(k), gy0, TX(k), gy1, rgba(C('ink-3'), 0.2)); D.text(g, `${k}`, TX(k), gy0 + 12, { size: 9.5, align: 'center', color: C('ink-2') }); }
          const tk = niceTicks(vlo, vhi, 4); for (const v of tk.ticks) { D.line(g, gx0, VY(v), gx1, VY(v), rgba(C('ink-3'), 0.2)); D.text(g, tickLabel(v, tk.step), gx0 - 5, VY(v) + 3.5, { size: 9.5, align: 'right', color: C('ink-2') }); }
          D.line(g, gx0, VY(0), gx1, VY(0), C('ink-2'), 1);
          const tt = Math.min(s.t, 12);
          const pts = [[TX(0), VY(vA)], [TX(tt), VY(vA + p.a * tt)]];
          g.save(); g.beginPath(); g.moveTo(TX(0), VY(0)); g.lineTo(pts[0][0], pts[0][1]); g.lineTo(pts[1][0], pts[1][1]); g.lineTo(TX(tt), VY(0)); g.closePath(); g.fillStyle = rgba(C('q-vel'), 0.12); g.fill(); g.restore();
          D.line(g, pts[0][0], pts[0][1], pts[1][0], pts[1][1], C('q-vel'), 2.2);
          kParticle(g, pts[1][0], pts[1][1], 3.5, '#2f6fd8', 2);
          D.text(g, p.v0 < 0 || p.v0 + p.a * 12 < 0 ? '速度 v〔m/s〕と時刻 t〔s〕　傾き＝加速度、ぬった面積＝変位（横軸より下は負の向き）' : '速度 v〔m/s〕と時刻 t〔s〕　傾き＝加速度、ぬった面積＝進んだ距離', gx0, gy1 - 12, { size: 11, weight: 700 });
        } }
      const box = drawCart(g, st.X(s.x), gy, 72, 32, '');
      const cy = box.top + 11;
      kSpeedo(g, st.w - 74, 78, 50, s.v, Math.max(5, Math.ceil((Math.abs(p.v0) + Math.abs(p.a) * 12) / 5) * 5), { label: '台車の速さ', txt: `${fmtFix(Math.abs(s.v), 2)}` });
      if (p.sv && Math.abs(s.v) > 0.01) { D.arrow(g, st.X(s.x), box.top - 12, st.X(s.x) + s.v * 9, box.top - 12, C('q-vel')); D.sym(g, 'v', st.X(s.x) + s.v * 9 + (s.v > 0 ? 6 : -14), box.top - 8, { color: C('q-vel') }); }
      if (p.sa && Math.abs(p.a) > 0.01) { D.arrow(g, st.X(s.x), box.top - 28, st.X(s.x) + p.a * 18, box.top - 28, C('q-acc')); D.sym(g, 'a', st.X(s.x) + p.a * 18 + (p.a > 0 ? 6 : -14), box.top - 24, { color: C('q-acc') }); }
      if (p.dots) drawTape(g, st, s.dots, gy + 38, -6, 62, '');
      void cy;
    } else {
      const hmax = p.u0 * p.u0 / (2 * p.g);
      st.fit(-4, 4, -0.6, hmax * 1.12 + 0.5, { l: 30, r: 30, t: 24, b: 30 });
      st.paper(); st.cellNote();
      const gy = st.Y(0);
      kFloor(g, st.X(-4), gy, st.X(4));
      if (p.dots) {
        const tx = st.X(1.2);
        g.fillStyle = rgba(C('field'), 0.9); g.fillRect(tx - 7, st.Y(hmax * 1.05), 14, gy - st.Y(hmax * 1.05));
        for (const y of s.dots) D.circle(g, tx, st.Y(y), 2.2, C('ink'));
        D.text(g, '0.1 秒ごとの位置', tx + 12, st.Y(hmax * 1.05) + 12, { size: 11, color: C('ink-2') });
      }
      const bx = st.X(0), by = st.Y(s.x) - 8;
      kBall(g, bx, by, 9, '#e5484d');
      if (st.w > 520) kSpeedo(g, st.w - 74, 78, 50, s.v, Math.ceil(p.u0 / 5) * 5, { label: s.v >= 0 ? '球の速さ（上向き）' : '球の速さ（下向き）', txt: fmtFix(Math.abs(s.v), 2) });
      if (p.sv && Math.abs(s.v) > 0.01) { D.arrow(g, bx - 16, by, bx - 16, by - s.v * 5, C('q-vel')); D.sym(g, 'v', bx - 30, by - s.v * 2.5, { color: C('q-vel') }); }
      if (p.sa) { D.arrow(g, bx + 16, by, bx + 16, by + p.g * 3, C('q-acc')); D.sym(g, 'g', bx + 22, by + p.g * 1.5 + 4, { color: C('q-acc') }); }
    }
  },
  readouts(s, p) {
    const a = p.mode === 'cart' ? p.a : -p.g;
    return [
      { label: p.mode === 'cart' ? '位置' : '高さ', sym: p.mode === 'cart' ? 'x' : 'y', v: s.x, unit: 'm', digits: 2 },
      { label: '速度', sym: 'v', v: s.v, unit: 'm/s', digits: 2 },
      { label: '加速度', sym: 'a', v: a, unit: 'm/s²', digits: 2 },
    ];
  },
  series: p => [
    { key: 'x', label: p && p.mode === 'toss' ? '高さ' : '位置', sym: p && p.mode === 'toss' ? 'y' : 'x', unit: 'm', get: s => s.x },
    { key: 'v', label: '速度', sym: 'v', unit: 'm/s', color: 'q-vel', get: s => s.v },
    { key: 'a', label: '加速度', sym: 'a', unit: 'm/s²', color: 'q-acc', get: (s, p) => (p.mode === 'cart' ? p.a : -p.g) },
  ],
});

/* ---------- M-02 落下と放物運動 ---------- */
defineSim({
  id: 'M-02', title: '落下と放物運動',
  lead: '「発射」で投げます。投げた軌跡は残るので、角度や初速度を変えて比べてください。発射台はドラッグでも向きを変えられます。',
  autoPlay: false,
  params: [
    { key: 'v0', label: '初速度の大きさ', sym: 'v_0', unit: 'm/s', min: 0, max: 30, step: 0.5, value: 15, reset: true },
    { key: 'th', label: '投げる角度', sym: 'θ', unit: '°', min: 0, max: 90, step: 1, value: 45, reset: true },
    { key: 'h0', label: '投げる高さ', sym: 'h', unit: 'm', min: 0, max: 20, step: 0.5, value: 0, reset: true },
    { key: 'g', label: '重力加速度', sym: 'g', type: 'select', options: G_OPTIONS, value: 9.8, reset: true },
    { key: 'drag', label: '空気抵抗を入れる（速度に比例）', type: 'check', value: false, reset: true },
    { key: 'k', label: '抵抗の比例定数', sym: 'k', unit: 'kg/s', min: 0.02, max: 1, step: 0.02, value: 0.1, reset: true, show: p => p.drag },
    { key: 'm', label: '質量', sym: 'm', unit: 'kg', min: 0.1, max: 5, step: 0.1, value: 1, reset: true, show: p => p.drag },
    { key: 'sv', label: '速度', type: 'check', value: true, group: '表示', color: 'q-vel' },
    { key: 'sc', label: '速度の水平・鉛直成分', type: 'check', value: true, group: '表示', color: 'q-vel', dash: true },
    { key: 'strobe', label: '0.1 秒ごとの位置', type: 'check', value: true, group: '表示' },
    { key: 'theory', label: '空気抵抗がないときの軌道', type: 'check', value: false, group: '表示', color: 'ink-3', dash: true },
  ],
  actions: [
    { label: '発射', primary: true, play: true, run: (s, p, r) => { r.reset(); r.s.phase = 'fly'; } },
    { label: '軌跡を消す', run: s => { s.trails.length = 0; } },
  ],
  graph: { x: 't', y: 'vy' },
  init(p, r) {
    const th = p.th * DEG;
    const old = r.s;
    return { x: 0, y: p.h0, vx: p.v0 * Math.cos(th), vy: p.v0 * Math.sin(th), phase: 'ready', pts: [[0, p.h0]], strobe: [[0, p.h0]], nextS: 0.1, ymax: p.h0, range: NaN, trails: old && old.trails ? old.trails : [] };
  },
  update(s, p, dt) {
    if (s.phase !== 'fly') return 'pause';
    const kk = p.drag ? p.k / p.m : 0, g = p.g;
    const prev = [s.x, s.y, s.vx, s.vy];
    const n = rk4(prev, q => [q[2], q[3], -kk * q[2], -g - kk * q[3]], dt);
    [s.x, s.y, s.vx, s.vy] = n;
    if (s.y > s.ymax) s.ymax = s.y;
    if (s.t + dt >= s.nextS - 1e-9) { s.strobe.push([s.x, s.y]); s.nextS += 0.1; }
    if (s.pts.length < 6000) s.pts.push([s.x, s.y]);
    if (s.y <= 0 && s.vy < 0) {
      const f = prev[1] / (prev[1] - s.y);
      s.x = prev[0] + (s.x - prev[0]) * f; s.y = 0;
      s.pts.push([s.x, 0]);
      s.range = s.x; s.phase = 'land';
      s.trails.push({ pts: s.pts.slice(), strobe: s.strobe.slice(), label: `${p.th}°, ${p.v0} m/s` });
      if (s.trails.length > 6) s.trails.shift();
      return 'pause';
    }
  },
  layout() {},
  draw(g, s, p, st) {
    const th = p.th * DEG, vs = p.v0 * Math.sin(th), vc = p.v0 * Math.cos(th);
    const tl = (vs + Math.sqrt(vs * vs + 2 * p.g * p.h0)) / p.g;
    let xr = Math.max(8, vc * tl), yr = Math.max(4, p.h0 + vs * vs / (2 * p.g));
    for (const tr of s.trails) for (const [x, y] of tr.pts) { if (x > xr) xr = x; if (y > yr) yr = y; }
    st.fit(-2, xr * 1.06 + 1, -0.5, yr * 1.1 + 0.5, { l: 30, r: 20, t: 48, b: 50, alignY: 0.12 });
    st.paper(); st.cellNote();
    const gy = st.Y(0);
    kFloor(g, st.X(-2), gy, st.X(xr * 1.06 + 1));
    { g.save(); const gg = g.createLinearGradient(0, gy - 6, 0, gy + 2); gg.addColorStop(0, 'rgba(90,170,80,0)'); gg.addColorStop(1, 'rgba(90,170,80,0.55)'); g.fillStyle = gg; g.fillRect(st.X(-2), gy - 6, st.X(xr * 1.06 + 1) - st.X(-2), 7);
      g.strokeStyle = 'rgba(70,140,60,0.6)'; g.lineWidth = 1; g.beginPath(); for (let x = st.X(-2); x < st.X(xr * 1.06 + 1); x += 7) { g.moveTo(x, gy); g.lineTo(x + 2, gy - 5 - (x * 13 % 4)); } g.stroke(); g.restore(); }
    if (p.h0 > 0) { kBox(g, st.X(-1.2), st.Y(p.h0), st.X(0.4) - st.X(-1.2), gy - st.Y(p.h0), Theme.dark ? '#6b655c' : '#c9c1b3', { r: 3, shadow: false }); }
    /* 着地点のラベルは、近くのラベルと重ならないように段をずらす（新しい軌跡ほど下の段） */
    const lab = [];
    g.save(); g.font = '10.5px sans-serif';
    for (let i = 0; i < s.trails.length; i++) {
      const tr = s.trails[i], end = tr.pts[tr.pts.length - 1], X = st.X(end[0]), w = g.measureText(tr.label).width + 8;
      let lv = 0; while (lv < 6 && lab.some(q => q.lv === lv && Math.abs(q.X - X) < (q.w + w) / 2)) lv++;
      lab.push({ X, w, lv });
    }
    g.restore();
    for (let i = 0; i < s.trails.length; i++) {
      const tr = s.trails[i], last = i === s.trails.length - 1 && s.phase === 'land';
      g.save(); g.strokeStyle = last ? C('ink-2') : rgba(C('ink-3'), 0.8); g.lineWidth = 1.3;
      g.beginPath(); tr.pts.forEach(([x, y], k) => k ? g.lineTo(st.X(x), st.Y(y)) : g.moveTo(st.X(x), st.Y(y))); g.stroke(); g.restore();
      const L = lab[i];
      if (L.lv) D.line(g, L.X, gy - 2, L.X, gy - 6 - L.lv * 13 + 2, rgba(C('ink-3'), 0.6), 1);
      D.text(g, tr.label, L.X, gy - 6 - L.lv * 13, { size: 10.5, align: 'center', color: C('ink-2'), bg: L.lv ? rgba(C('sheet'), 0.85) : undefined });
    }
    if (p.theory) {
      g.save(); g.strokeStyle = C('ink-3'); g.setLineDash([5, 4]); g.lineWidth = 1.2; g.beginPath();
      for (let i = 0; i <= 80; i++) { const t = tl * i / 80; const x = vc * t, y = p.h0 + vs * t - 0.5 * p.g * t * t; i ? g.lineTo(st.X(x), st.Y(y)) : g.moveTo(st.X(x), st.Y(y)); }
      g.stroke(); g.restore();
    }
    if (s.phase === 'fly') {
      g.save(); g.strokeStyle = C('ink'); g.lineWidth = 1.5; g.beginPath();
      s.pts.forEach(([x, y], k) => k ? g.lineTo(st.X(x), st.Y(y)) : g.moveTo(st.X(x), st.Y(y))); g.stroke(); g.restore();
    }
    if (p.strobe && s.phase !== 'ready') for (const [x, y] of s.strobe) D.circle(g, st.X(x), st.Y(y), 3.2, C('sheet'), C('ink-2'), 1.2);
    const cx = st.X(0), cy = st.Y(p.h0);
    /* 狙いの向き（発射前） */
    if (s.phase === 'ready') {
      g.save(); g.strokeStyle = rgba(C('q-vel'), 0.6); g.setLineDash([6, 5]); g.lineWidth = 1.4; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(th) * 120, cy - Math.sin(th) * 120); g.stroke(); g.restore();
    }
    g.save(); g.strokeStyle = C('ink-2'); g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, 58, -th, 0); g.stroke(); g.restore();
    if (p.th > 4) D.sym(g, 'θ', cx + 64 * Math.cos(th / 2), cy - 64 * Math.sin(th / 2) + 5, { size: 13 });
    /* 発射台：車輪つきの台と砲身 */
    g.save(); g.translate(cx, cy); g.rotate(-th);
    rrPath(g, -14, -9, 58, 18, 7); const bg = g.createLinearGradient(0, -9, 0, 9); bg.addColorStop(0, '#4b545d'); bg.addColorStop(0.3, '#dfe4e8'); bg.addColorStop(0.6, '#8d969f'); bg.addColorStop(1, '#353c43');
    g.fillStyle = bg; g.fill(); g.strokeStyle = '#22272c'; g.lineWidth = 1.2; g.stroke();
    kMetal(g, 40, -11, 8, 22, '#5a636b', { r: 2 }); kMetal(g, 6, -11, 6, 22, '#5a636b', { r: 2 });
    g.restore();
    g.save(); g.beginPath(); g.moveTo(cx - 24, cy + 14); g.lineTo(cx + 8, cy + 14); g.lineTo(cx + 2, cy - 4); g.lineTo(cx - 14, cy - 4); g.closePath(); const wg = g.createLinearGradient(0, cy - 4, 0, cy + 14); wg.addColorStop(0, '#b07a45'); wg.addColorStop(1, '#7a4f26'); g.fillStyle = wg; g.fill(); g.strokeStyle = '#4e3216'; g.lineWidth = 1; g.stroke(); g.restore();
    D.circle(g, cx, cy, 12, '#3a4148', '#1e2226', 1.2); D.circle(g, cx, cy, 6, '#aab3bb'); D.circle(g, cx, cy, 2, '#3a4148');
    /* 着地したら、最高点の高さ H と到達距離 R を示す */
    if (s.phase === 'land' && s.pts.length > 2) {
      let top = s.pts[0]; for (const q of s.pts) if (q[1] > top[1]) top = q;
      const Rx = st.X(s.range), ry2 = gy + 24;
      D.line(g, cx, ry2, Rx, ry2, C('q-pot'), 1.3); D.arrow(g, (cx + Rx) / 2, ry2, Rx, ry2, C('q-pot'), 1.3, 8); D.arrow(g, (cx + Rx) / 2, ry2, cx, ry2, C('q-pot'), 1.3, 8);
      kLabel(g, `R ＝ ${fmt(s.range, 3)} m`, (cx + Rx) / 2, ry2 + 4, { align: 'center', size: 11, weight: 700, color: C('q-pot'), base: 'top' });
      const tx = st.X(top[0]), ty = st.Y(top[1]);
      if (gy - ty > 24) { g.save(); g.setLineDash([4, 3]); D.line(g, tx, ty, tx, gy, C('q-pot'), 1.2); g.restore(); kLabel(g, `H ＝ ${fmt(top[1], 3)} m`, tx + 6, (ty + gy) / 2, { size: 11, weight: 700, color: C('q-pot') }); }
    }
    const bx = st.X(s.x), by = st.Y(s.y);
    kBall(g, bx, by, 7, '#e5484d');
    {
      const k = 4;
      if (p.sc) {
        g.save(); g.setLineDash([4, 3]);
        D.arrow(g, bx, by, bx + s.vx * k, by, C('q-vel'), 1.6);
        D.arrow(g, bx, by, bx, by - s.vy * k, C('q-vel'), 1.6);
        g.restore();
        D.sym(g, 'v_x', bx + s.vx * k + 5, by + 14, { color: C('q-vel'), size: 13 });
        D.sym(g, 'v_y', bx + 6, by - s.vy * k + (s.vy > 0 ? -4 : 14), { color: C('q-vel'), size: 13 });
      }
      if (p.sv && p.v0 > 0) { D.arrow(g, bx, by, bx + s.vx * k, by - s.vy * k, C('q-vel')); D.sym(g, 'v', bx + s.vx * k + 6, by - s.vy * k - 4, { color: C('q-vel') }); }
    }
  },
  pointer: {
    hover(s, p, w, r) { const st = r.stage; return s.phase !== 'fly' && Math.hypot(w.px - st.X(0), w.py - st.Y(p.h0)) < 60 ? 'grab' : ''; },
    down(s, p, w, r) { const st = r.stage; return s.phase !== 'fly' && Math.hypot(w.px - st.X(0), w.py - st.Y(p.h0)) < 60; },
    move(s, p, w, r) {
      const st = r.stage;
      const ang = Math.round(clamp(Math.atan2(st.Y(p.h0) - w.py, w.px - st.X(0)) / DEG, 0, 90));
      r.setParamValue('th', ang);
      const th = ang * DEG;
      s.vx = p.v0 * Math.cos(th); s.vy = p.v0 * Math.sin(th);
    },
  },
  readouts(s) {
    return [
      { label: '水平距離', sym: 'x', v: s.x, unit: 'm', digits: 2 },
      { label: '高さ', sym: 'y', v: s.y, unit: 'm', digits: 2 },
      { label: '速度の水平成分', sym: 'v_x', v: s.vx, unit: 'm/s', digits: 2 },
      { label: '速度の鉛直成分', sym: 'v_y', v: s.vy, unit: 'm/s', digits: 2 },
      { label: '最高点の高さ', sym: 'H', v: s.ymax, unit: 'm', digits: 2 },
      { label: '到達距離', sym: 'R', v: s.range, unit: 'm', digits: 2 },
    ];
  },
  series: [
    { key: 'x', label: '水平距離', sym: 'x', unit: 'm', get: s => s.x },
    { key: 'y', label: '高さ', sym: 'y', unit: 'm', get: s => s.y },
    { key: 'vx', label: '速度の水平成分', sym: 'v_x', unit: 'm/s', color: 'q-vel', get: s => s.vx },
    { key: 'vy', label: '速度の鉛直成分', sym: 'v_y', unit: 'm/s', color: 'q-vel', get: s => s.vy },
  ],
});

/* ---------- M-04 運動方程式 ---------- */
defineSim({
  id: 'M-04', title: '運動方程式',
  lead: '台車を一定の力で引きます。力や質量を変えて加速度を記録し、記録表のグラフで関係を確かめてください。動き出す前の静止摩擦は考えません。',
  params: [
    { key: 'F', label: '引く力', sym: 'F', unit: 'N', min: 0, max: 10, step: 0.1, value: 2, reset: true },
    { key: 'm', label: '台車とおもりの質量', sym: 'm', unit: 'kg', min: 0.5, max: 5, step: 0.1, value: 1, reset: true },
    { key: 'mu', label: '動摩擦係数', sym: 'μ′', min: 0, max: 0.5, step: 0.01, value: 0, reset: true },
    { key: 'sf', label: 'はたらく力', type: 'check', value: true, group: '表示', color: 'q-force' },
    { key: 'sv', label: '速度', type: 'check', value: true, group: '表示', color: 'q-vel' },
    { key: 'dots', label: '記録テープ（0.1 秒ごと）', type: 'check', value: true, group: '表示' },
  ],
  graph: { x: 't', y: 'v', table: { x: 'p_F', y: 'r_0', fit: 'prop' } },
  /* 加速度は、動き出す前（t ＝ 0）から力と質量で決まる値にしておく（「はじめから」の直後に記録しても 0 にならない） */
  init(p) { return { x: 0, v: 0, a: Math.max(0, p.F - Math.min(p.F, p.mu * p.m * 9.8)) / p.m, dots: [0], next: 0.1 }; },
  update(s, p, dt) {
    const fr = s.v > 1e-9 ? p.mu * p.m * 9.8 : Math.min(p.F, p.mu * p.m * 9.8);
    const net = p.F - fr;
    s.a = Math.max(0, net) / p.m;
    s.x += s.v * dt + 0.5 * s.a * dt * dt; s.v += s.a * dt;
    if (s.t + dt >= s.next - 1e-9) { s.dots.push(s.x); s.next += 0.1; }
    if (s.x > 3.2) return 'pause';
  },
  draw(g, s, p, st) {
    /* 右側は、止まる位置（3.2 m）の台車の先にばねばかり（約 180 px）が入るだけあける */
    /* 右側は、止まる位置（3.2 m）の台車の先に、ばねばかりが入るだけあける。
       台車の幅 cw とばねばかりの長さ E（px）から、右の余白 r を決める（狭い画面では台車とばねばかりを小さく描く） */
    const nar = st.w < 560, cwMin = nar ? 60 : 84, bwid = nar ? 64 : 96, kF = nar ? 4 : 8, E = cwMin + 26 + 6 + p.F * 2.2 + bwid + 16 + (p.sf ? 38 + p.F * kF : 0);
    const rr = Math.max(40, (E - 0.5 * (st.w - 20) / 4.1) / (1 - 0.5 / 4.1));
    st.fit(-0.4, 3.7, -0.6, 0.8, { l: 20, r: rr, t: 40, b: 70, alignY: 0.12 });
    st.paper(); st.cellNote();
    const gy = st.Y(0);
    kFloor(g, st.X(-0.4), gy, st.X(4.6));
    /* 目もりの数字は、間が 40 px より狭いときは 1 m ごとに書く */
    const lstep = st.L(0.5) < 40 ? 1 : 0.5;
    for (let x = 0; x <= 3.5; x += 0.5) { D.line(g, st.X(x), gy, st.X(x), gy + 5, C('ink-2')); if (Math.abs(x / lstep - Math.round(x / lstep)) < 1e-9) D.text(g, `${x} m`, st.X(x), gy + 17, { size: 10.5, align: 'center', color: C('ink-2') }); }
    const w = Math.max(st.L(0.3), cwMin), cx = st.X(s.x) + w / 2;
    const box = drawCart(g, cx, gy, w, 34 + p.m * 3, `${fmt(p.m, 2)} kg`);
    const my = box.top + 13;
    /* ばねばかりで引く（目盛りが引く力を示す） */
    { const hx = box.right + 16, ext = 6 + p.F * 2.2;
      D.line(g, box.right, my, hx, my, '#8a7a5a', 1.4);
      D.line(g, hx, my, hx + 10 + ext, my, '#6b737b', 1.6);
      g.save(); rrPath(g, hx + 10 + ext, my - 11, bwid, 22, 8); const sg = g.createLinearGradient(0, my - 11, 0, my + 11); sg.addColorStop(0, '#f6f7f8'); sg.addColorStop(1, '#c9d0d6'); g.fillStyle = sg; g.fill(); g.strokeStyle = '#59636c'; g.lineWidth = 1; g.stroke(); g.restore();
      const sx0 = hx + 18 + ext;
      for (let k = 0; k <= 10; k++) { const x = sx0 + k * 7.6; D.line(g, x, my - 9, x, my - (k % 5 ? 5 : 2), '#3c3c3c', 1); if (k % 5 === 0) D.text(g, `${k}`, x, my + 9, { size: 8.5, align: 'center', color: '#3c3c3c' }); }
      D.line(g, sx0 + p.F * 7.6, my - 10, sx0 + p.F * 7.6, my + 1, '#d62828', 2.2);
      D.circle(g, hx + 10 + ext + bwid + 8, my, 6, null, '#59636c', 2.4);
      if (p.sf) { const ax = hx + 10 + ext + bwid + 14; D.arrow(g, ax, my, ax + 14 + p.F * kF, my, C('q-force')); D.sym(g, 'F', ax + 14 + p.F * kF + 6, my + 4, { color: C('q-force') }); }
    }
    kSpeedo(g, st.w - 70, 74, 46, s.v, Math.max(2, Math.ceil(Math.sqrt(2 * 10 / 0.5 * 3.2))), { label: '台車の速さ', txt: fmtFix(s.v, 2) });
    if (p.sf) {
      const fr = s.v > 1e-9 ? p.mu * p.m * 9.8 : Math.min(p.F, p.mu * p.m * 9.8);
      if (fr > 0.01) { D.arrow(g, box.left, gy - 2, box.left - fr * 11, gy - 2, C('q-force'), 1.8); D.text(g, '摩擦力', box.left - fr * 11 - 4, gy - 8, { size: 11, align: 'right', color: C('q-force') }); }
    }
    if (p.sv && s.v > 0.01) { D.arrow(g, cx, box.top - 14, cx + s.v * 16, box.top - 14, C('q-vel')); D.sym(g, 'v', cx + s.v * 16 + 5, box.top - 10, { color: C('q-vel') }); }
    if (p.dots) drawTape(g, st, s.dots, gy + 44, -0.4, 4.6, '');
  },
  readouts(s, p) {
    return [
      { label: '加速度', sym: 'a', v: s.a, unit: 'm/s²', sig: 3 },
      { label: '速さ', sym: 'v', v: s.v, unit: 'm/s', digits: 2 },
      { label: '位置', sym: 'x', v: s.x, unit: 'm', digits: 2 },
      { label: '質量の逆数', sym: '1/m', v: 1 / p.m, unit: 'kg⁻¹', sig: 3 },
    ];
  },
  series: [
    { key: 'x', label: '位置', sym: 'x', unit: 'm', get: s => s.x },
    { key: 'v', label: '速さ', sym: 'v', unit: 'm/s', color: 'q-vel', get: s => s.v },
  ],
});

/* ---------- M-05 摩擦と斜面 ---------- */
defineSim({
  id: 'M-05', title: '摩擦と斜面',
  lead: '「ゆっくり傾ける」を押すと、斜面が少しずつ傾きます。物体が滑り出した角度から静止摩擦係数を求めてください。',
  params: [
    { key: 'th', label: '斜面の角度', sym: 'θ', unit: '°', min: 0, max: 60, step: 0.5, value: 15 },
    { key: 'm', label: '物体の質量', sym: 'm', unit: 'kg', min: 0.2, max: 5, step: 0.1, value: 1 },
    { key: 'mus', label: '静止摩擦係数', sym: 'μ', min: 0, max: 1, step: 0.01, value: 0.5, reset: true },
    { key: 'muk', label: '動摩擦係数', sym: 'μ′', min: 0, max: 1, step: 0.01, value: 0.3, reset: true },
    { key: 'sf', label: 'はたらく力', type: 'check', value: true, group: '表示', color: 'q-force' },
    { key: 'comp', label: '重力の分解（斜面に平行・垂直）', type: 'check', value: false, group: '表示', color: 'q-force', dash: true },
  ],
  actions: [
    { label: 'ゆっくり傾ける', primary: true, play: true, run: (s, p, r) => { if (s.sliding || s.s > 0.05) { r.reset(); } r.s.tilt = true; r.s.slip = NaN; } },
  ],
  graph: { x: 't', y: 'v' },
  init() { return { s: 0, v: 0, sliding: false, tilt: false, slip: NaN, f: 0 }; },
  update(s, p, dt, r) {
    const g = 9.8, th = p.th * DEG, muk = Math.min(p.muk, p.mus);
    const along = g * Math.sin(th), perp = g * Math.cos(th);
    if (s.tilt && !s.sliding) {
      const nth = Math.min(60, p.th + 2 * dt);
      r.setParamValue('th', Math.round(nth * 100) / 100);
      if (nth >= 60) s.tilt = false;
    }
    if (!s.sliding) {
      if (along > p.mus * perp + 1e-9) { s.sliding = true; if (!Number.isFinite(s.slip)) s.slip = p.th; s.tilt = false; }
      else { s.f = p.m * along; s.v = 0; return; }
    }
    const a = along - muk * perp;
    s.v += a * dt;
    if (s.v <= 0) { s.v = 0; s.sliding = false; s.f = p.m * along; return; }
    s.f = muk * p.m * perp;
    s.s += s.v * dt;
    if (s.s >= 3.4) { s.s = 3.4; s.v = 0; s.sliding = false; return 'pause'; }
  },
  draw(g, s, p, st) {
    st.fit(-0.3, 4.4, -0.5, 3.8, { l: 30, r: 30, t: 30, b: 30, alignY: 0 });
    st.paper(); st.cellNote();
    const th = p.th * DEG, L = 4;
    const top = [0, L * Math.sin(th)], bot = [L * Math.cos(th), 0];
    kFloor(g, st.X(-0.3), st.Y(0), st.X(4.4));
    { const wg = g.createLinearGradient(0, st.Y(top[1]), 0, st.Y(0)); wg.addColorStop(0, Theme.dark ? '#7a6248' : '#e3c79c'); wg.addColorStop(1, Theme.dark ? '#5a4734' : '#c9a473');
      D.poly(g, [[st.X(0), st.Y(0)], [st.X(top[0]), st.Y(top[1])], [st.X(bot[0]), st.Y(bot[1])]], Theme.dark ? '#c9b08a' : '#8a6236', 1.5, true, wg);
      D.line(g, st.X(top[0]), st.Y(top[1]) + 1.5, st.X(bot[0]), st.Y(bot[1]) + 1.5, 'rgba(255,255,255,0.45)', 1.2); }
    if (th > 0.02) {
      g.save(); g.strokeStyle = C('ink-2'); g.lineWidth = 1; g.beginPath();
      g.arc(st.X(bot[0]), st.Y(0), 34, Math.PI, Math.PI + th, false); g.stroke(); g.restore();
      D.sym(g, 'θ', st.X(bot[0]) - 50, st.Y(0) - 6, { size: 14, color: C('ink-2') });
    }
    const ux = Math.cos(th), uy = -Math.sin(th);
    const pos = 0.3 + s.s;
    const px = top[0] + ux * pos, py = top[1] + uy * pos;
    const bw = 0.5, bh = 0.3;
    const nx = Math.sin(th), ny = Math.cos(th);
    const cxw = px + nx * bh / 2, cyw = py + ny * bh / 2;
    const cx = st.X(cxw), cy = st.Y(cyw);
    kBlock(g, cx, cy, st.L(bw), st.L(bh), { ang: th, col: '#5b8def', label: `${fmt(p.m, 2)} kg`, labelColor: '#ffffff' });
    if (p.sf) {
      const k = 9 / Math.max(1, p.m) * 1.0, mg = p.m * 9.8;
      const K = 60 / (9.8 * Math.max(1, p.m));
      D.arrow(g, cx, cy, cx, cy + mg * K, C('q-force'));
      D.text(g, '重力', cx + 6, cy + mg * K, { size: 11, color: C('q-force') });
      const N = mg * Math.cos(th);
      const sx = st.X(px), sy = st.Y(py);
      D.arrow(g, cx, cy, cx + nx * N * K, cy - ny * N * K, C('q-force'));
      D.text(g, '垂直抗力', cx + nx * N * K + 4, cy - ny * N * K - 4, { size: 11, color: C('q-force') });
      if (s.f > 0.005) {
        D.arrow(g, sx, sy, sx - ux * s.f * K, sy + uy * s.f * K, C('q-force'), 2);
        /* 摩擦力の名前は、物体と重ならないよう、斜面の面より下（斜面の中）に書く */
        D.text(g, s.sliding ? '動摩擦力' : '静止摩擦力', sx - ux * s.f * K - nx * 14 - 2, sy + uy * s.f * K + ny * 14 + 6, { size: 11, align: 'right', color: C('q-force'), bg: rgba(C('sheet'), 0.85) });
      }
      if (p.comp) {
        g.save(); g.setLineDash([4, 3]);
        const A = mg * Math.sin(th) * K, P = mg * Math.cos(th) * K;
        D.arrow(g, cx, cy, cx + ux * A, cy - uy * A, C('q-force'), 1.4);
        D.arrow(g, cx, cy, cx - nx * P, cy + ny * P, C('q-force'), 1.4);
        g.restore();
      }
      void k;
    }
    if (Number.isFinite(s.slip)) D.text(g, `滑り出した角度 ${fmtFix(s.slip, 1)}°`, 14, 50, { size: 13, weight: 700, bg: rgba(C('sheet'), 0.9) });
  },
  readouts(s, p) {
    const th = p.th * DEG, mg = p.m * 9.8;
    return [
      { label: '重力の斜面方向の成分', sym: 'mg sinθ', v: mg * Math.sin(th), unit: 'N', sig: 3 },
      { label: '垂直抗力', sym: 'N', v: mg * Math.cos(th), unit: 'N', sig: 3 },
      { label: '最大摩擦力', sym: 'μN', v: p.mus * mg * Math.cos(th), unit: 'N', sig: 3 },
      { label: '摩擦力', sym: 'f', v: s.f, unit: 'N', sig: 3 },
      { label: '速さ', sym: 'v', v: s.v, unit: 'm/s', digits: 2 },
      { label: '滑り出した角度', sym: 'θ_0', v: s.slip, unit: '°', digits: 1 },
      { label: '滑り出した角度の tan', sym: 'tanθ_0', v: Math.tan(s.slip * DEG), sig: 3 },
    ];
  },
  series: [
    { key: 'v', label: '速さ', sym: 'v', unit: 'm/s', color: 'q-vel', get: s => s.v },
    { key: 'f', label: '摩擦力', sym: 'f', unit: 'N', color: 'q-force', get: s => s.f },
    { key: 'th', label: '斜面の角度', sym: 'θ', unit: '°', get: (s, p) => p.th },
  ],
});

/* ---------- M-07 力学的エネルギーの保存 ---------- */
const TRACKS = {
  bowl: { f: x => 0.25 * x * x, d: x => 0.5 * x, dd: () => 0.5 },
  double: { f: x => 0.06 * sq(x * x - 6), d: x => 0.24 * x * (x * x - 6), dd: x => 0.24 * (3 * x * x - 6) },
  ramp: { f: x => 2.5 * (1 - Math.tanh(1.2 * x)), d: x => -3 * (1 - sq(Math.tanh(1.2 * x))), dd: x => { const t = Math.tanh(1.2 * x); return 7.2 * t * (1 - t * t); } },
};
defineSim({
  id: 'M-07', title: '力学的エネルギーの保存',
  lead: '球をドラッグして好きな高さから放してください。右の棒グラフで、運動エネルギー・位置エネルギー・熱の合計を見ます。高さの基準は方眼の 0 m です。',
  params: [
    { key: 'track', label: 'コース', type: 'seg', value: 'bowl', reset: true, options: [{ label: 'U字', value: 'bowl' }, { label: 'W字', value: 'double' }, { label: '坂道', value: 'ramp' }] },
    { key: 'm', label: '質量', sym: 'm', unit: 'kg', min: 0.5, max: 5, step: 0.1, value: 1 },
    { key: 'mu', label: '動摩擦係数', sym: 'μ′', min: 0, max: 0.3, step: 0.005, value: 0 },
    { key: 'g', label: '重力加速度', sym: 'g', type: 'select', options: G_OPTIONS, value: 9.8 },
    { key: 'sv', label: '速度', type: 'check', value: true, group: '表示', color: 'q-vel' },
    { key: 'lvl', label: '上がれる高さの目安', type: 'check', value: true, group: '表示', color: 'ink-3', dash: true },
  ],
  dt: 1 / 480,
  graph: { x: 't', y: 'K' },
  init(p) { const x0 = p.x0 ?? -3.4; return { x: x0, v: 0, Q: 0 }; },
  update(s, p, dt) {
    const T = TRACKS[p.track], g = p.g, mu = p.mu;
    const der = q => {
      const d1 = T.d(q[0]), c = 1 / Math.sqrt(1 + d1 * d1), sn = d1 * c;
      const kap = T.dd(q[0]) * c * c * c;
      let N = g * c + q[1] * q[1] * kap; if (N < 0) N = 0;
      const fr = Math.abs(q[1]) > 1e-6 ? -Math.sign(q[1]) * mu * N : 0;
      return [q[1] * c, -g * sn + fr, mu * N * Math.abs(q[1])];
    };
    const d1 = T.d(s.x), c = 1 / Math.sqrt(1 + d1 * d1), sn = d1 * c;
    if (Math.abs(s.v) < 0.015 && Math.abs(g * sn) <= mu * g * c) { s.v = 0; return; }
    const n = rk4([s.x, s.v, s.Q / p.m], der, dt);
    s.x = n[0]; s.v = n[1]; s.Q = n[2] * p.m;
    if (s.x > 4) { s.x = 4; s.v = -Math.abs(s.v); }
    if (s.x < -4) { s.x = -4; s.v = Math.abs(s.v); }
  },
  draw(g, s, p, st) {
    const T = TRACKS[p.track];
    /* 右の棒グラフには、画面幅に応じた一定の幅 [px] をとる（細くなりすぎて名前が重ならないように） */
    const barsW = clamp(st.w * 0.2, 112, 170);
    st.fit(-4.6, 4.2, -0.6, 6.4, { l: 20, r: barsW + 70, t: 26, b: 24 });
    st.paper(); st.cellNote();
    /* 左：高さの目盛り（方眼 1 マス＝1 m） */
    for (let k = 0; k <= 6; k++) { const yk = st.Y(k); D.line(g, st.X(-4.6), yk, st.X(-4.6) + 6, yk, C('ink-2')); D.text(g, `${k}`, st.X(-4.6) + 9, yk + 4, { size: 10.5, color: C('ink-2') }); }
    D.text(g, '高さ〔m〕', st.X(-4.6) + 2, st.Y(6) - 10, { size: 11, color: C('ink-2') });
    const pts = [];
    for (let i = 0; i <= 200; i++) { const x = -4 + 8 * i / 200; pts.push([st.X(x), st.Y(T.f(x))]); }
    { const by0 = st.Y(-0.6); g.save(); g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.lineTo(pts[pts.length - 1][0], by0); g.lineTo(pts[0][0], by0); g.closePath();
      const fg = g.createLinearGradient(0, st.Y(6), 0, by0); fg.addColorStop(0, rgba(C('ink-3'), 0.22)); fg.addColorStop(1, rgba(C('ink-3'), 0.05)); g.fillStyle = fg; g.fill(); g.restore();
      g.save(); g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
      g.lineWidth = 7; g.strokeStyle = Theme.dark ? '#8d97a0' : '#5d6670'; g.stroke(); g.lineWidth = 3; g.strokeStyle = Theme.dark ? '#cfd6dc' : '#c3cad0'; g.stroke(); g.restore(); }
    const E = 0.5 * p.m * s.v * s.v + p.m * p.g * T.f(s.x);
    /* 上がれる高さの目安の線は、右の棒グラフの「合計」の上端まで延ばす（同じ高さになる） */
    const bx0 = st.X(4.2) + 26, bw = Math.min(30, (barsW - 32) / 4);
    if (p.lvl) { const hy = E / (p.m * p.g); D.line(g, st.X(-4), st.Y(hy), bx0 + 4 * (bw + 8) - 2, st.Y(hy), C('ink-3'), 1.2, [6, 4]); D.text(g, `${fmtFix(hy, 2)} m`, Math.max(st.X(4) + 4, bx0 - 6), st.Y(hy) - 5, { size: 11, align: 'right', color: C('ink-2'), bg: rgba(C('sheet'), 0.8) }); }
    const d1 = T.d(s.x), c = 1 / Math.sqrt(1 + d1 * d1);
    const r = 9;
    const bx = st.X(s.x) - d1 * c * r, by = st.Y(T.f(s.x)) - c * r;
    kBall(g, bx, by, r, '#e5484d');
    if (p.sv && Math.abs(s.v) > 0.02) { const k = 8; D.arrow(g, bx, by, bx + s.v * c * k, by - s.v * d1 * c * k, C('q-vel')); }
    const K = 0.5 * p.m * s.v * s.v, U = p.m * p.g * T.f(s.x), Q = s.Q, tot = K + U + Q;
    const bars = [['運動', K, 'q-vel'], ['位置', U, 'q-pot'], ['熱', Q, 'q-heat'], ['合計', tot, 'ink']];
    const base = st.Y(0), top = st.Y(6);
    /* 棒グラフの縦軸は左の高さと共通：1 m の高さ ＝ mg〔J〕。位置エネルギーの棒の上端は、いつも球の高さにそろう */
    const mg = p.m * p.g, hOf = v => base - st.L(v / mg), xr = bx0 + 4 * (bw + 8) - 2;
    D.line(g, bx0 - 6, base, xr, base, C('ink-2'));
    D.line(g, xr, base, xr, top, C('ink-2'));
    /* 目盛りは左の高さの目盛りと同じ行にそろえる（k m の高さ ↔ mgk〔J〕） */
    for (let k = 0; k <= 6; k++) { const yk = st.Y(k); D.line(g, xr, yk, xr + 5, yk, C('ink-2')); D.text(g, fmtFix(mg * k, mg * 6 >= 100 ? 0 : 1), xr + 8, yk + 4, { size: 10, color: C('ink-2') }); }
    bars.forEach(([lab, v, col], i) => {
      const x = bx0 + i * (bw + 8), hh = base - hOf(Math.min(v, mg * 6.6));
      if (lab === '合計') { g.save(); rrPath(g, x, base - hh, bw, hh, 4); g.strokeStyle = C(col); g.lineWidth = 1.5; g.setLineDash([4, 3]); g.stroke(); g.restore(); }
      else if (hh > 0.5) { g.save(); rrPath(g, x, base - hh, bw, hh, 4); const bgr = g.createLinearGradient(x, 0, x + bw, 0); bgr.addColorStop(0, rgba(C(col), 0.95)); bgr.addColorStop(1, rgba(C(col), 0.65)); g.fillStyle = bgr; g.fill(); g.restore(); }
      D.text(g, lab, x + bw / 2, base + 15, { size: bw + 8 < 26 ? 10 : 11, align: 'center', color: C('ink-2') });
    });
    D.text(g, 'エネルギー〔J〕', xr + 6, top - 10, { size: 11, align: 'center', color: C('ink-2') });
  },
  pointer: {
    hover(s, p, w, r) { const T = TRACKS[p.track]; return Math.hypot(w.px - r.stage.X(s.x), w.py - r.stage.Y(T.f(s.x)) + 9) < 22 ? 'grab' : ''; },
    down(s, p, w, r) { const T = TRACKS[p.track]; if (Math.hypot(w.px - r.stage.X(s.x), w.py - r.stage.Y(T.f(s.x)) + 9) < 26) { r.setPlaying(false); return true; } return false; },
    move(s, p, w) { s.x = clamp(w.x, -3.95, 3.95); s.v = 0; s.Q = 0; },
    up(s, p, w, r) { p.x0 = s.x; r.reset(); r.setPlaying(true); },
  },
  readouts(s, p) {
    const T = TRACKS[p.track], K = 0.5 * p.m * s.v * s.v, U = p.m * p.g * T.f(s.x);
    return [
      { label: '高さ', sym: 'h', v: T.f(s.x), unit: 'm', digits: 2 },
      { label: '速さ', sym: 'v', v: Math.abs(s.v), unit: 'm/s', digits: 2 },
      /* エネルギーは小数第 2 位までで表す（止まる直前の 2×10⁻⁵ J のような値を 10 のべき乗で出さない） */
      { label: '運動エネルギー', sym: 'K', v: K, unit: 'J', digits: 2 },
      { label: '位置エネルギー', sym: 'U', v: U, unit: 'J', digits: 2 },
      { label: '摩擦で生じた熱', sym: 'Q', v: s.Q, unit: 'J', digits: 2 },
      { label: '力学的エネルギー', sym: 'K＋U', v: K + U, unit: 'J', sig: 4 },
      { label: '熱も含めた合計', sym: 'K＋U＋Q', v: K + U + s.Q, unit: 'J', sig: 4 },
    ];
  },
  series: [
    { key: 'h', label: '高さ', sym: 'h', unit: 'm', get: (s, p) => TRACKS[p.track].f(s.x) },
    { key: 'v', label: '速さ', sym: 'v', unit: 'm/s', color: 'q-vel', get: s => Math.abs(s.v) },
    { key: 'K', label: '運動エネルギー', sym: 'K', unit: 'J', color: 'q-vel', get: (s, p) => 0.5 * p.m * s.v * s.v },
    { key: 'U', label: '位置エネルギー', sym: 'U', unit: 'J', color: 'q-pot', get: (s, p) => p.m * p.g * TRACKS[p.track].f(s.x) },
    { key: 'Q', label: '熱', sym: 'Q', unit: 'J', color: 'q-heat', get: s => s.Q },
    { key: 'E', label: '力学的エネルギー', sym: 'E', unit: 'J', get: (s, p) => 0.5 * p.m * s.v * s.v + p.m * p.g * TRACKS[p.track].f(s.x) },
  ],
});

/* ---------- M-08 運動量と衝突 ---------- */
defineSim({
  id: 'M-08', title: '運動量と衝突',
  lead: '2台の台車を一直線上で衝突させます。はね返り係数 e を 1 にすると弾性衝突、0 にすると一体になって動きます。',
  params: [
    { key: 'm1', label: '台車 A の質量', sym: 'm_A', unit: 'kg', min: 0.5, max: 5, step: 0.1, value: 1, reset: true },
    { key: 'v1', label: '台車 A の速度', sym: 'v_A', unit: 'm/s', min: -3, max: 3, step: 0.1, value: 2, reset: true },
    { key: 'm2', label: '台車 B の質量', sym: 'm_B', unit: 'kg', min: 0.5, max: 5, step: 0.1, value: 2, reset: true },
    { key: 'v2', label: '台車 B の速度', sym: 'v_B', unit: 'm/s', min: -3, max: 3, step: 0.1, value: -1, reset: true },
    { key: 'e', label: 'はね返り係数', sym: 'e', min: 0, max: 1, step: 0.05, value: 1, reset: true },
    { key: 'sv', label: '速度', type: 'check', value: true, group: '表示', color: 'q-vel' },
    { key: 'sp', label: '運動量（棒）', type: 'check', value: true, group: '表示', color: 'q-mom' },
  ],
  graph: { x: 't', y: 'P' },
  init(p) { return { x1: -2.6, x2: 2.6, u1: p.v1, u2: p.v2, hit: false, before: null, after: null }; },
  update(s, p, dt) {
    s.x1 += s.u1 * dt; s.x2 += s.u2 * dt;
    const w = 1.0;
    if (!s.hit && s.x2 - s.x1 <= w && s.u1 > s.u2) {
      const m1 = p.m1, m2 = p.m2, e = p.e, P = m1 * s.u1 + m2 * s.u2;
      s.before = { u1: s.u1, u2: s.u2 };
      const n1 = (P - m2 * e * (s.u1 - s.u2)) / (m1 + m2);
      const n2 = (P + m1 * e * (s.u1 - s.u2)) / (m1 + m2);
      s.u1 = n1; s.u2 = n2; s.hit = true; s.after = { u1: n1, u2: n2 }; s.tHit = s.t;
      const over = w - (s.x2 - s.x1); s.x1 -= over / 2; s.x2 += over / 2;
    }
    if (s.x1 < -6.5 || s.x2 > 6.5 || s.t > 12 || (s.x1 > 6.5) || (s.x2 < -6.5)) return 'pause';
  },
  draw(g, s, p, st) {
    const narrow = st.w < 640;
    st.fit(-6.4, 6.4, -3.4, 1.4, { l: 16, r: 16, t: 20, b: 16, alignY: 0.5 });
    st.paper(); st.cellNote();
    const gy = st.Y(0);
    /* レール */
    g.save(); rrPath(g, st.X(-6.4), gy, st.X(6.4) - st.X(-6.4), 10, 3); const rg = g.createLinearGradient(0, gy, 0, gy + 10); rg.addColorStop(0, '#d5dbe0'); rg.addColorStop(0.4, '#9aa3ab'); rg.addColorStop(1, '#6b747c'); g.fillStyle = rg; g.fill(); g.restore();
    for (let x = -6; x <= 6; x += 1) { D.line(g, st.X(x), gy + 10, st.X(x), gy + 15, C('ink-2'), 1); if (x % 2 === 0) D.text(g, `${x}`, st.X(x), gy + 26, { size: 9.5, align: 'center', color: C('ink-2') }); }
    D.text(g, 'm', st.X(6.2), gy + 26, { size: 9.5, color: C('ink-2') });
    const w = st.L(1.0);
    const hA = 22 + p.m1 * 6, hB = 22 + p.m2 * 6;
    const a = drawCart(g, st.X(s.x1), gy, w, hA, 'A');
    const b = drawCart(g, st.X(s.x2), gy, w, hB, 'B');
    /* 衝突部：e が大きいとばね、0 だと粘土（くっつく） */
    const by = gy - 12;
    if (p.e > 0.05) { kSpring(g, a.right, by, a.right + 9, by, { coils: 3, r: 4, w: 1.4 }); kSpring(g, b.left, by, b.left - 9, by, { coils: 3, r: 4, w: 1.4 }); }
    else { kBall(g, a.right + 3, by, 5, '#c58b4a'); kBall(g, b.left - 3, by, 5, '#c58b4a'); }
    if (s.hit && s.t - s.tHit < 0.35) { const f = 1 - (s.t - s.tHit) / 0.35, xm = (a.right + b.left) / 2; kGlow(g, xm, by, 30 * f + 10, '#ffd27a', f); for (let i = 0; i < 8; i++) { const an = i * TAU / 8; D.line(g, xm + Math.cos(an) * 10, by + Math.sin(an) * 10, xm + Math.cos(an) * (16 + 20 * (1 - f)), by + Math.sin(an) * (16 + 20 * (1 - f)), rgba('#f5a623', f), 2); } }
    const k = 26;
    if (p.sv) {
      if (Math.abs(s.u1) > 0.01) { D.arrow(g, st.X(s.x1), a.top - 12, st.X(s.x1) + s.u1 * k, a.top - 12, C('q-vel')); D.sym(g, 'v_A', st.X(s.x1) + s.u1 * k + (s.u1 > 0 ? 4 : -22), a.top - 16, { color: C('q-vel'), size: 13 }); }
      if (Math.abs(s.u2) > 0.01) { D.arrow(g, st.X(s.x2), b.top - 12, st.X(s.x2) + s.u2 * k, b.top - 12, C('q-vel')); D.sym(g, 'v_B', st.X(s.x2) + s.u2 * k + (s.u2 > 0 ? 4 : -22), b.top - 16, { color: C('q-vel'), size: 13 }); }
    }
    if (p.sp) {
      /* 運動量の棒グラフ（衝突前と衝突後） */
      const cx0 = 16, cw = st.w - 32, cy0 = gy + 40, chh = st.h - cy0 - 12;
      if (chh > 90) {
        kPlot(g, cx0 + 8, cy0 + 8, cw - 16, chh - 16);
        D.text(g, '運動量 mv〔kg·m/s〕（右向きが正）', cx0 + 4, cy0 + 16, { size: 11.5, weight: 800 });
        const lw = narrow ? 52 : 70, x0 = cx0 + lw + (cw - lw) / 2;
        /* 棒の縮尺は、衝突前・後に出てくるいちばん大きい運動量が、数値の文字（約 60 px）を残して枠に入るように決める（軽い A が重い B に当たってはね返るとき、B の運動量は始めの A より大きくなる） */
        /* 縮尺は、はじめから衝突後の値（はね返り係数 e の式で求める）まで入るように決めておく（衝突の瞬間に縮尺が変わらないように） */
        const P0 = p.m1 * p.v1 + p.m2 * p.v2, du = p.v1 - p.v2, M12 = p.m1 + p.m2;
        const a1 = (P0 - p.m2 * p.e * du) / M12, a2 = (P0 + p.m1 * p.e * du) / M12;
        let maxP = Math.max(1, Math.abs(p.m1 * p.v1), Math.abs(p.m2 * p.v2), Math.abs(P0), Math.abs(p.m1 * a1), Math.abs(p.m2 * a2));
        for (const U of [s.before, s.after]) if (U) maxP = Math.max(maxP, Math.abs(p.m1 * U.u1), Math.abs(p.m2 * U.u2), Math.abs(p.m1 * U.u1 + p.m2 * U.u2));
        const kk = Math.max(10, (cw - lw - 40) / 2 - 62) / maxP;
        D.line(g, x0, cy0 + 26, x0, cy0 + chh - 6, C('ink-2'), 1);
        const rows = [['衝突前', s.before || { u1: s.u1, u2: s.u2 }], ['衝突後', s.after]];
        const rh = (chh - 34) / 2;
        rows.forEach(([lab, U], ri) => {
          const y = cy0 + 30 + ri * rh;
          D.text(g, lab, cx0 + 6, y + rh / 2, { size: 11.5, weight: 700, color: C('ink') });
          if (!U) { D.text(g, '（まだ衝突していません）', x0 + 8, y + rh / 2, { size: 10.5, color: C('ink-2') }); return; }
          const items = [['A', p.m1 * U.u1, '#3d7bd9'], ['B', p.m2 * U.u2, '#e8833a'], ['和', p.m1 * U.u1 + p.m2 * U.u2, '#7a3fe0']], bh2 = Math.min(14, (rh - 10) / 3 - 2);
          items.forEach(([nm, v, col], j) => {
            const yy = y + 2 + j * (bh2 + 3);
            g.save(); rrPath(g, Math.min(x0, x0 + v * kk), yy, Math.max(1.5, Math.abs(v * kk)), bh2, 3); g.fillStyle = rgba(col, nm === '和' ? 0.9 : 0.7); g.fill(); g.restore();
            D.text(g, `${nm} ${fmtFix(v, 2)}`, v >= 0 ? x0 + v * kk + 5 : x0 + v * kk - 5, yy + bh2 - 2, { size: 10, align: v >= 0 ? 'left' : 'right', color: C('ink-2'), weight: nm === '和' ? 700 : 400 });
          });
        });
      }
    }
  },
  readouts(s, p) {
    const P = p.m1 * s.u1 + p.m2 * s.u2, K = 0.5 * p.m1 * s.u1 * s.u1 + 0.5 * p.m2 * s.u2 * s.u2;
    const K0 = 0.5 * p.m1 * p.v1 * p.v1 + 0.5 * p.m2 * p.v2 * p.v2;
    return [
      { label: 'A の速度', sym: 'v_A', v: s.u1, unit: 'm/s', digits: 2 },
      { label: 'B の速度', sym: 'v_B', v: s.u2, unit: 'm/s', digits: 2 },
      { label: 'A の運動量', sym: 'p_A', v: p.m1 * s.u1, unit: 'kg·m/s', digits: 2 },
      { label: 'B の運動量', sym: 'p_B', v: p.m2 * s.u2, unit: 'kg·m/s', digits: 2 },
      { label: '運動量の和', sym: 'p_A＋p_B', v: P, unit: 'kg·m/s', digits: 2 },
      { label: '運動エネルギーの和', sym: 'K', v: K, unit: 'J', digits: 2 },
      { label: '衝突で失われた運動エネルギー', sym: 'ΔK', v: s.hit ? K0 - K : NaN, unit: 'J', digits: 2 },
    ];
  },
  series: [
    { key: 'v1', label: 'A の速度', sym: 'v_A', unit: 'm/s', color: 'q-vel', get: s => s.u1 },
    { key: 'v2', label: 'B の速度', sym: 'v_B', unit: 'm/s', color: 'q-vel', get: s => s.u2 },
    { key: 'P', label: '運動量の和', sym: 'P', unit: 'kg·m/s', color: 'q-mom', get: (s, p) => p.m1 * s.u1 + p.m2 * s.u2 },
    { key: 'K', label: '運動エネルギーの和', sym: 'K', unit: 'J', get: (s, p) => 0.5 * p.m1 * s.u1 * s.u1 + 0.5 * p.m2 * s.u2 * s.u2 },
  ],
});

/* ---------- M-11 単振動 ---------- */
defineSim({
  id: 'M-11', title: '単振動',
  lead: 'ばね振り子と単振り子の周期を測ります。周期は自動でも測りますが、ストップウォッチで 10 往復を測ると誤差が小さくなります。',
  params: [
    { key: 'mode', label: '振り子', type: 'seg', value: 'spring', reset: true, options: [{ label: 'ばね振り子', value: 'spring' }, { label: '単振り子', value: 'pend' }] },
    { key: 'k', label: 'ばね定数', sym: 'k', unit: 'N/m', min: 1, max: 100, step: 1, value: 20, reset: true, show: p => p.mode === 'spring' },
    { key: 'm', label: 'おもりの質量', sym: 'm', unit: 'kg', min: 0.1, max: 5, step: 0.1, value: 0.5, reset: true },
    { key: 'A', label: '初めの変位', sym: 'A', unit: 'm', min: 0.05, max: 0.5, step: 0.01, value: 0.2, reset: true, show: p => p.mode === 'spring' },
    { key: 'L', label: '糸の長さ', sym: 'L', unit: 'm', min: 0.2, max: 2.5, step: 0.05, value: 1, reset: true, show: p => p.mode === 'pend' },
    { key: 'th0', label: '初めの振れ角', sym: 'θ_0', unit: '°', min: 1, max: 80, step: 1, value: 10, reset: true, show: p => p.mode === 'pend' },
    { key: 'g', label: '重力加速度', sym: 'g', type: 'select', options: G_OPTIONS, value: 9.8, reset: true, show: p => p.mode === 'pend' },
    { key: 'damp', label: '空気抵抗で少しずつ減衰させる', type: 'check', value: false, reset: true },
    { key: 'sv', label: '速度', type: 'check', value: true, group: '表示', color: 'q-vel' },
    { key: 'circ', label: '等速円運動との対応（ばね振り子）', type: 'check', value: true, group: '表示', show: p => p.mode === 'spring' },
    { key: 'theory', label: '周期の式による値を表示', type: 'check', value: false, group: '表示' },
  ],
  dt: 1 / 600,
  graph: { x: 't', y: 'x' },
  init(p) {
    if (p.mode === 'spring') return { x: p.A, v: 0, last: NaN, T: NaN, n: 0, prev: p.A };
    return { x: p.th0 * DEG, v: 0, last: NaN, T: NaN, n: 0, prev: p.th0 * DEG };
  },
  update(s, p, dt) {
    let f;
    if (p.mode === 'spring') { const w2 = p.k / p.m, c = p.damp ? 0.08 * Math.sqrt(w2) : 0; f = q => [q[1], -w2 * q[0] - c * q[1]]; }
    else { const w2 = p.g / p.L, c = p.damp ? 0.08 * Math.sqrt(w2) : 0; f = q => [q[1], -w2 * Math.sin(q[0]) - c * q[1]]; }
    const n = rk4([s.x, s.v], f, dt);
    if (s.x > 0 && n[0] <= 0) {
      const tc = s.t + dt * s.x / (s.x - n[0]);
      if (Number.isFinite(s.last)) { s.T = tc - s.last; s.n++; }
      s.last = tc;
    }
    s.x = n[0]; s.v = n[1];
  },
  draw(g, s, p, st) {
    if (p.mode === 'spring') {
      st.fit(-0.9, 0.9, -0.35, 0.75, { l: 20, r: 20, t: 20, b: 24 });
      st.paper(); st.cellNote();
      const gy = st.Y(0), wallX = st.X(-0.85);
      kFloor(g, st.X(-0.9), gy, st.X(0.9));
      D.hatch(g, wallX, gy, wallX, gy - 80, 1);
      const bw = 44, bh = 34, bx = st.X(s.x);
      kSpring(g, wallX, gy - bh / 2 - 2, bx - bw / 2, gy - bh / 2 - 2, { coils: 12, r: 9 });
      kBlock(g, bx, gy - bh / 2 - 1, bw, bh, { col: '#8d98a3', label: `${fmt(p.m, 2)} kg`, labelColor: '#ffffff' });
      D.line(g, st.X(0), gy + 4, st.X(0), st.Y(0.7), C('ink-3'), 1, [4, 4]);
      D.text(g, 'つりあいの位置', st.X(0) + 4, gy + 16, { size: 10.5, color: C('ink-2') });
      if (p.circ) {
        const R = st.L(p.A), cy0 = st.Y(0.42);
        const w = Math.sqrt(p.k / p.m), ph = w * s.t;
        const amp = p.damp ? Math.hypot(s.x, s.v / w) : p.A;
        D.circle(g, st.X(0), cy0, R, null, C('ink-3'), 1);
        const qx = st.X(0) + st.L(amp) * Math.cos(ph), qy = cy0 - st.L(amp) * Math.sin(ph);
        D.line(g, st.X(0), cy0, qx, qy, C('ink-3'), 1);
        kBall(g, qx, qy, 5, '#e5484d');
        D.line(g, qx, qy, bx, gy - bh - 2, C('ink-3'), 1, [3, 3]);
        D.text(g, '等速円運動する点の影', st.X(0) - R - 6, cy0 - R - 6, { size: 10.5, color: C('ink-2') });
      }
      if (p.sv && Math.abs(s.v) > 0.005) { const k = 70; D.arrow(g, bx, gy - bh - 12, bx + s.v * k, gy - bh - 12, C('q-vel')); }
    } else {
      st.fit(-1.9, 1.9, -2.75, 0.15, { l: 20, r: 20, t: 20, b: 24, alignY: 1 });
      st.paper(); st.cellNote();
      const ox = st.X(0), oy = st.Y(0);
      D.hatch(g, st.X(-0.4), oy, st.X(0.4), oy, 1);
      const R = st.L(p.L);
      g.save(); g.strokeStyle = C('ink-3'); g.setLineDash([3, 4]); g.beginPath(); g.arc(ox, oy, R, Math.PI / 2 - p.th0 * DEG, Math.PI / 2 + p.th0 * DEG); g.stroke();
      g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox, oy + R + 12); g.stroke(); g.restore();
      const bx = ox + R * Math.sin(s.x), by = oy + R * Math.cos(s.x);
      D.line(g, ox, oy, bx, by, C('ink-2'), 1.2);
      kShadow(g, bx, oy + R + 18, 30, 0.12);
      kBall(g, bx, by, 10 + p.m * 1.5, '#c9a227');
      if (p.sv && Math.abs(s.v) > 0.01) { const vv = s.v * p.L * 40; D.arrow(g, bx, by, bx + vv * Math.cos(s.x), by - vv * Math.sin(s.x), C('q-vel')); }
    }
  },
  readouts(s, p) {
    const spring = p.mode === 'spring';
    const out = [
      spring ? { label: '変位', sym: 'x', v: s.x, unit: 'm', digits: 3 } : { label: '振れ角', sym: 'θ', v: s.x / DEG, unit: '°', digits: 2 },
      spring ? { label: '速度', sym: 'v', v: s.v, unit: 'm/s', digits: 3 } : { label: 'おもりの速さ', sym: 'v', v: Math.abs(s.v * p.L), unit: 'm/s', digits: 3 },
      { label: '自動で測った周期', sym: 'T', v: s.T, unit: 's', digits: 3 },
      { label: '振動した回数', sym: 'n', v: s.n, unit: '回', digits: 0 },
    ];
    if (p.theory) out.push(spring ? { label: '式 2π√(m/k) の値', v: TAU * Math.sqrt(p.m / p.k), unit: 's', digits: 3 } : { label: '式 2π√(L/g) の値', v: TAU * Math.sqrt(p.L / p.g), unit: 's', digits: 3 });
    return out;
  },
  series: p => [
    p && p.mode === 'pend' ? { key: 'x', label: '振れ角', sym: 'θ', unit: '°', get: s => s.x / DEG } : { key: 'x', label: '変位', sym: 'x', unit: 'm', get: s => s.x },
    p && p.mode === 'pend' ? { key: 'v', label: '角速度', sym: 'ω', unit: 'rad/s', color: 'q-vel', get: s => s.v } : { key: 'v', label: '速度', sym: 'v', unit: 'm/s', color: 'q-vel', get: s => s.v },
    p && p.mode === 'pend' ? { key: 'E', label: '力学的エネルギー', sym: 'E', unit: 'J', get: (s, q) => 0.5 * q.m * sq(s.v * q.L) + q.m * q.g * q.L * (1 - Math.cos(s.x)) } : { key: 'E', label: '力学的エネルギー', sym: 'E', unit: 'J', get: (s, q) => 0.5 * q.m * s.v * s.v + 0.5 * q.k * s.x * s.x },
  ],
});

/* ---------- M-12 万有引力と惑星の運動 ---------- */
defineSim({
  id: 'M-12', title: '万有引力と惑星の運動',
  lead: '長さは天文単位（au、地球と太陽の平均距離）、時間は年で表します。太陽の質量のとき、1 au の円軌道の速さは約 6.28 au/年です。',
  worldUnit: 'au', timeUnit: '年', timeScale: 0.5, dt: 1 / 4000, clockDigits: 2, watchDigits: 3,
  params: [
    { key: 'M', label: '恒星の質量（太陽 = 1）', sym: 'M', unit: '', min: 0.5, max: 2, step: 0.05, value: 1, reset: true },
    { key: 'r0', label: '初めの距離', sym: 'r_0', unit: 'au', min: 0.5, max: 3, step: 0.05, value: 1, reset: true },
    { key: 'v0', label: '初速度（半径に垂直）', sym: 'v_0', unit: 'au/年', min: 1, max: 12, step: 0.05, value: 5.2, reset: true },
    { key: 'trail', label: '軌道', type: 'check', value: true, group: '表示' },
    { key: 'sv', label: '速度', type: 'check', value: true, group: '表示', color: 'q-vel' },
    { key: 'sf', label: '万有引力', type: 'check', value: true, group: '表示', color: 'q-force' },
    { key: 'kep', label: '一定時間ごとに動径が通る面積', type: 'check', value: true, group: '表示' },
  ],
  graph: { x: 't', y: 'r' },
  init(p) {
    const GM = 4 * Math.PI * Math.PI * p.M;
    const eps = p.v0 * p.v0 / 2 - GM / p.r0;
    const a = eps < 0 ? -GM / (2 * eps) : NaN;
    const T = Number.isFinite(a) ? TAU * Math.sqrt(a * a * a / GM) : NaN;
    const sect = Number.isFinite(T) ? T / 12 : 0.1;
    return { x: p.r0, y: 0, vx: 0, vy: p.v0, GM, a, Tth: T, path: [[p.r0, 0]], sect, nextSect: sect, sectors: [], secPts: [[p.r0, 0]], ang: 0, prevAng: 0, Tm: NaN, lapN: 0, lapT: 0, crashed: false, F0: GM / (p.r0 * p.r0) };
  },
  update(s, p, dt) {
    if (s.crashed) return 'pause';
    const r = Math.hypot(s.x, s.y);
    const sub = Math.max(1, Math.ceil(dt / (0.004 * Math.pow(r, 1.5) / Math.sqrt(s.GM / 39.48))));
    const h2 = dt / sub;
    for (let i = 0; i < sub; i++) {
      let rr = Math.hypot(s.x, s.y), f = -s.GM / (rr * rr * rr);
      s.vx += 0.5 * h2 * f * s.x; s.vy += 0.5 * h2 * f * s.y;
      s.x += h2 * s.vx; s.y += h2 * s.vy;
      rr = Math.hypot(s.x, s.y); f = -s.GM / (rr * rr * rr);
      s.vx += 0.5 * h2 * f * s.x; s.vy += 0.5 * h2 * f * s.y;
      if (rr < 0.03) { s.crashed = true; return 'pause'; }
    }
    const a = Math.atan2(s.y, s.x);
    let d = a - s.prevAng; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
    const before = s.ang; s.ang += d; s.prevAng = a;
    /* 1 周の時間：回った角が 2π の整数倍をこえた時刻の差（2 周目からも「直前の 1 周」の時間になるようにする） */
    const lapN = Math.floor(s.ang / TAU);
    if (lapN > s.lapN) { const tc = s.t + dt * (lapN * TAU - before) / (s.ang - before); s.Tm = tc - s.lapT; s.lapN = lapN; s.lapT = tc; }
    if (s.path.length < 20000) { const lp = s.path[s.path.length - 1]; if (Math.hypot(lp[0] - s.x, lp[1] - s.y) > 0.01) s.path.push([s.x, s.y]); }
    const lq = s.secPts[s.secPts.length - 1];
    if (Math.hypot(lq[0] - s.x, lq[1] - s.y) > 0.004) s.secPts.push([s.x, s.y]);
    if (s.t + dt >= s.nextSect) {
      s.secPts.push([s.x, s.y]);
      s.sectors.push(s.secPts); s.secPts = [[s.x, s.y]];
      s.nextSect += s.sect;
      if (s.sectors.length > 24) s.sectors.shift();
    }
    if (Math.hypot(s.x, s.y) > 60) return 'pause';
  },
  draw(g, s, p, st) {
    const ecc = Number.isFinite(s.a) ? 2 * s.a - p.r0 : p.r0 * 3;
    const R = clamp(Math.max(p.r0, ecc) * 1.12, 1.2, 14);
    st.fit(-R, R, -R, R, { l: 16, r: 16, t: 16, b: 16 });
    st.paper(); st.cellNote();
    if (p.kep) {
      const n0 = Math.floor(s.t / s.sect) - s.sectors.length;
      s.sectors.forEach((sec, i) => {
        const pts = [[st.X(0), st.Y(0)], ...sec.map(q => [st.X(q[0]), st.Y(q[1])])];
        const col = (n0 + i) % 2 ? C('q-mag') : C('q-vel');
        D.poly(g, pts, rgba(col, 0.5), 0.8, true, rgba(col, 0.14));
      });
      D.line(g, st.X(0), st.Y(0), st.X(s.x), st.Y(s.y), C('ink-3'), 1);
    }
    if (p.trail) {
      g.save(); g.strokeStyle = C('ink-2'); g.lineWidth = 1.2; g.beginPath();
      s.path.forEach(([x, y], i) => i ? g.lineTo(st.X(x), st.Y(y)) : g.moveTo(st.X(x), st.Y(y)));
      g.lineTo(st.X(s.x), st.Y(s.y)); g.stroke(); g.restore();
    }
    kGlow(g, st.X(0), st.Y(0), 34, '#ffb020', 0.7); kBall(g, st.X(0), st.Y(0), 10, '#ffc53d');
    const px = st.X(s.x), py = st.Y(s.y);
    kBall(g, px, py, 7, '#3d7bd9');
    const r = Math.hypot(s.x, s.y);
    if (p.sv) { const k = 9; D.arrow(g, px, py, px + s.vx * k, py - s.vy * k, C('q-vel')); }
    if (p.sf) { const fm = s.GM / (r * r), len = clamp(36 * Math.sqrt(fm / s.F0), 6, 140); D.arrow(g, px, py, px - s.x / r * len, py + s.y / r * len, C('q-force')); }
    if (s.crashed) D.text(g, '恒星に落ちました。初速度を大きくしてください。', 14, 28, { size: 13, color: C('q-force'), bg: rgba(C('sheet'), 0.9) });
    else if (!Number.isFinite(s.a)) D.text(g, '速さが大きく、恒星から離れていく軌道です。', 14, 28, { size: 13, color: C('ink-2'), bg: rgba(C('sheet'), 0.9) });
  },
  readouts(s, p) {
    const r = Math.hypot(s.x, s.y), v = Math.hypot(s.vx, s.vy);
    const hA = 0.5 * Math.abs(s.x * s.vy - s.y * s.vx);
    return [
      { label: '恒星からの距離', sym: 'r', v: r, unit: 'au', digits: 3 },
      { label: '速さ', sym: 'v', v, unit: 'au/年', digits: 3 },
      { label: '面積速度', sym: '½rv sinφ', v: hA, unit: 'au²/年', sig: 4 },
      { label: '1周にかかった時間', sym: 'T', v: s.Tm, unit: '年', digits: 3 },
      { label: '長半径（エネルギーから）', sym: 'a', v: s.a, unit: 'au', digits: 3 },
      { label: 'T²／a³', v: Number.isFinite(s.Tm) ? s.Tm * s.Tm / (s.a * s.a * s.a) : NaN, unit: '年²/au³', digits: 3 },
    ];
  },
  readNote: '太陽系では T²／a³ はどの惑星でもほぼ 1 年²/au³ になります（ケプラーの第3法則）。',
  series: [
    { key: 'r', label: '距離', sym: 'r', unit: 'au', get: s => Math.hypot(s.x, s.y) },
    { key: 'v', label: '速さ', sym: 'v', unit: 'au/年', color: 'q-vel', get: s => Math.hypot(s.vx, s.vy) },
    { key: 'A', label: '面積速度', sym: 'A', unit: 'au²/年', get: s => 0.5 * Math.abs(s.x * s.vy - s.y * s.vx) },
  ],
});

