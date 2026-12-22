'use strict';
/* ============================================================
   追加の単元（3）：電子の二重スリット（電子を 1 個ずつ送る実験）
   位置の単位 u：スリットの間隔 d を 1 とする。スリットは x＝0、蛍光面は x＝DS_L。
   ============================================================ */
const DS_L = 5, DS_GUN = -2.0, DS_YS = 2.4, DS_A = 0.26, DS_SIG = 0.55, DS_VP = 3.0;
const dsLam = p => 0.12 * Math.sqrt(10 / p.V);                     // 図の上での波長 [u]（加速電圧の √ に反比例）
const dsLamPm = p => 6.626e-34 / Math.sqrt(2 * 9.109e-31 * 1.602e-19 * p.V * 1e3) * 1e12;
const dsOpen = p => (p.open === 'both' ? [1, 1] : p.open === 'top' ? [1, 0] : [0, 1]);
const DS_Y = [0.5, -0.5];
/* スリット j から出る波の複素振幅（包絡なし）。x, y は u */
function dsAmp(p, j, x, y) {
  const dx = Math.max(x, 1e-3), dy = y - DS_Y[j], r = Math.hypot(dx, dy), th = Math.atan2(dy, dx) - 0.06 * Math.sign(DS_Y[j]), lam = dsLam(p), ts = 0.6 * lam / DS_A;
  const A = Math.exp(-th * th / (2 * ts * ts)) * Math.sqrt(0.6 / Math.max(r, 0.15)), ph = TAU * r / lam;
  return [A * Math.cos(ph), A * Math.sin(ph), r];
}
/* 蛍光面での確率分布（which：通ったスリットが決まっているときは 0／1） */
function dsDist(p, which) {
  const N = 480, P = new Float64Array(N), o = dsOpen(p);
  for (let i = 0; i < N; i++) {
    const y = -DS_YS + 2 * DS_YS * (i + 0.5) / N;
    if (which != null) { const a = dsAmp(p, which, DS_L, y); P[i] = a[0] * a[0] + a[1] * a[1]; continue; }
    let re = 0, im = 0; for (let j = 0; j < 2; j++) if (o[j]) { const a = dsAmp(p, j, DS_L, y); re += a[0]; im += a[1]; }
    P[i] = re * re + im * im;
  }
  return P;
}
function dsCdf(s, p, which) {
  const key = `${p.V}|${p.open}|${which}`;
  s._cdf = s._cdf || {};
  if (!s._cdf[key]) { const P = dsDist(p, which), C = new Float64Array(P.length); let a = 0; for (let i = 0; i < P.length; i++) { a += P[i]; C[i] = a; } for (let i = 0; i < C.length; i++) C[i] /= a; s._cdf[key] = C; }
  return s._cdf[key];
}
function dsSample(s, p, which) {
  const C = dsCdf(s, p, which), u = Math.random(); let lo = 0, hi = C.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (C[m] < u) lo = m + 1; else hi = m; }
  return -DS_YS + 2 * DS_YS * (lo + Math.random()) / C.length;
}
/* どちらを通ったか：両方開いていて検出器があるときだけ、50％ずつ決まる */
function dsPath(p) { const o = dsOpen(p); if (!(o[0] && o[1])) return o[0] ? 0 : 1; return p.detect ? (Math.random() < 0.5 ? 0 : 1) : null; }
function dsHit(s, p, which) {
  const y = dsSample(s, p, which);
  s.hy.push(y); s.hz.push(Math.random()); s.n++; s.flash.push({ y, z: s.hz[s.hz.length - 1], t: s.t });
  if (s.flash.length > 40) s.flash.shift();
  s.newHits.push(s.hy.length - 1);
}
defineSim({
  id: 'A-08', title: '電子の二重スリット',
  lead: '電子銃から電子を 1 個ずつ送り、2 本のスリットの先の蛍光面に当てます。電子は 1 個ずつ点として見つかるのに、たくさん集まると干渉縞ができます。2 つのスリットを同時に通り抜けて干渉するのは、電子が見つかる確率を決める「波動関数 ψ」です。',
  speeds: [1, 4, 16], tools: [], timeScale: 1, dt: 1 / 120, clockDigits: 1,
  params: [
    { key: 'mode', label: '見かた', type: 'seg', value: 'many', options: [{ label: 'たくさん送る', value: 'many' }, { label: '1 個ずつ（ψ を見る）', value: 'wave' }] },
    { key: 'V', label: '加速電圧', sym: 'V', unit: 'kV', min: 2, max: 20, step: 0.5, value: 10, reset: true },
    { key: 'open', label: '開いているスリット', type: 'seg', value: 'both', reset: true, options: [{ label: '両方', value: 'both' }, { label: '上だけ', value: 'top' }, { label: '下だけ', value: 'bot' }] },
    { key: 'detect', label: 'どちらを通ったか調べる検出器を置く', type: 'check', value: false, reset: true },
    { key: 'phase', label: 'ψ の位相を色で表す', type: 'check', value: false, group: '表示', show: p => p.mode === 'wave' },
    { key: 'th', label: '確率の分布 |ψ|²（理論）', type: 'check', value: false, group: '表示' },
    { key: 'sum', label: '片方ずつの分布の和 P₁＋P₂', type: 'check', value: false, group: '表示' },
  ],
  series: [{ key: 'n', label: '蛍光面に着いた電子の数', unit: '個', get: s => s.n }],
  graph: { x: 't', y: 'n' },
  init() { return { hy: [], hz: [], n: 0, flash: [], newHits: [], acc: 0, pc: -0.6, path: null, gunT: -9 }; },
  update(s, p, dt) {
    if (s.hy.length > 60000) return 'pause';
    if (p.mode === 'many') {
      s.acc += dt * 40;
      while (s.acc >= 1) { s.acc -= 1; s.path = dsPath(p); dsHit(s, p, s.path); s.gunT = s.t; }
      s.pc = -0.6; return;
    }
    if (s.pc < 0 && s.pc + DS_VP * dt >= 0) { s.path = dsPath(p); s.gunT = s.t; }
    s.pc += DS_VP * dt;
    if (s.pc >= DS_L - DS_GUN) { dsHit(s, p, s.path); s.pc = -0.7; }
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h, narrow = W < 600;
    /* 真空の箱（上から見た図）と、蛍光面を正面から見た図 */
    const fw = narrow ? Math.min(120, W * 0.3) : Math.min(340, W * 0.3);
    const B = { x: 10, y: 10, w: W - 30 - fw, h: Hh - 20 }, F = { x: B.x + B.w + 10, y: 10, w: fw, h: Hh - 20 };
    const pu = Math.min((B.w - 40) / (DS_L - DS_GUN + 0.5), (B.h - 60) / (2 * DS_YS)), ox = B.x + B.w - 14 - DS_L * pu, oy = B.y + B.h / 2 + 12;
    const X = x => ox + x * pu, Y = y => oy - y * pu;
    g.save(); g.shadowColor = 'rgba(0,0,0,0.25)'; g.shadowBlur = 12; g.shadowOffsetY = 3; rrPath(g, B.x, B.y, B.w, B.h, 14); const vg = g.createLinearGradient(0, B.y, 0, B.y + B.h); vg.addColorStop(0, '#141b26'); vg.addColorStop(1, '#0b1018'); g.fillStyle = vg; g.fill(); g.restore();
    g.save(); rrPath(g, B.x, B.y, B.w, B.h, 14); g.strokeStyle = '#4a5866'; g.lineWidth = 1.6; g.stroke(); g.restore();
    /* ψ（1 個ずつのとき） */
    if (p.mode === 'wave' && s.pc > -0.5) dsDrawPsi(g, s, p, B, pu, ox, oy);
    /* 電子銃 */
    const gx = X(DS_GUN), fl = clamp(1 - (s.t - s.gunT) / 0.25, 0, 1);
    kMetal(g, gx - 46, oy - 18, 40, 36, '#7d868e', { vert: false, r: 5 });
    kMetal(g, gx - 8, oy - 24, 8, 48, '#a9b2ba', { vert: true, r: 2 });
    D.circle(g, gx - 30, oy, 4, '#ff9c4a');
    if (fl > 0) kGlow(g, gx, oy, 20, '#7fdcff', fl);
    /* 二重スリット（板） */
    const o = dsOpen(p), sx = X(0), ah = DS_A * pu / 2;
    const edges = [Y(DS_YS + 0.2), Y(0.5) - ah, Y(0.5) + ah, Y(-0.5) - ah, Y(-0.5) + ah, Y(-DS_YS - 0.2)];
    const plate = (y0, y1) => kMetal(g, sx - 4, y0, 8, y1 - y0, '#9aa3ab', { vert: true, r: 1 });
    plate(edges[0], edges[1]); plate(edges[2], edges[3]); plate(edges[4], edges[5]);
    if (!o[0]) kMetal(g, sx - 4, edges[1], 8, edges[2] - edges[1], '#5b646d', { vert: true, r: 0 });
    if (!o[1]) kMetal(g, sx - 4, edges[3], 8, edges[4] - edges[3], '#5b646d', { vert: true, r: 0 });
    /* 検出器（どちらを通ったかを記録する） */
    if (p.detect) for (let j = 0; j < 2; j++) if (o[j]) {
      const y = Y(DS_Y[j]), on = s.path === j && ((p.mode === 'wave' && s.pc > -DS_GUN) || (p.mode === 'many' && s.t - s.gunT < 0.05));
      g.save(); g.strokeStyle = on ? '#ffd166' : '#8a97a5'; g.lineWidth = 2.4; g.beginPath(); g.arc(sx + 3, y, ah + 6, -1.2, 1.2); g.stroke(); g.restore();
      D.circle(g, sx + 18, y - ah - 8, 4.5, on ? '#ffd166' : '#3a4450', '#8a97a5', 1);
      if (on) kGlow(g, sx + 18, y - ah - 8, 14, '#ffd166', 0.9);
    }
    /* 蛍光面（横から） */
    const ex = X(DS_L);
    g.save(); const sg = g.createLinearGradient(ex, 0, ex + 8, 0); sg.addColorStop(0, '#2f6b45'); sg.addColorStop(1, '#173826'); g.fillStyle = sg; g.fillRect(ex, Y(DS_YS), 8, 2 * DS_YS * pu); g.restore();
    for (const f of s.flash) { const a = clamp(1 - (s.t - f.t) / 0.4, 0, 1); if (a > 0) kGlow(g, ex + 2, Y(f.y), 10, '#9dff9d', a); }
    D.text(g, '電子銃', Math.max(B.x + 26, gx - 26), B.y + B.h - 14, { size: 11, weight: 700, align: 'center', color: '#a9b8c6' });
    D.text(g, '二重スリット', sx, B.y + B.h - 14, { size: 11, weight: 700, align: 'center', color: '#a9b8c6' });
    D.text(g, '蛍光面', B.x + B.w - 12, B.y + B.h - 14, { size: 11, weight: 700, align: 'right', color: '#a9b8c6' });
    /* 蛍光面を正面から見た図（点がたまっていく） */
    dsDrawScreen(g, s, p, F, Y);
    nvChip(g, B.x + 12, B.y + 20, `電子 ${s.n.toLocaleString()} 個`, '#5fb3ff', { size: 12, fill: 'rgba(12,18,26,0.85)' });
  },
  readouts(s, p) {
    return [
      { label: '蛍光面に着いた電子の数', v: s.n, unit: '個', digits: 0 },
      { label: '電子の波長 λ ＝ h／√(2meV)', sym: 'λ', v: dsLamPm(p), unit: 'pm', sig: 3 },
      { label: '開いているスリット', text: p.open === 'both' ? '両方' : p.open === 'top' ? '上だけ' : '下だけ' },
      { label: 'どちらを通ったか', text: p.detect ? '調べている（記録が残る）' : '調べていない' },
    ];
  },
  readNote: '装置は大きさを変えてかいています（実際のスリットの間隔は約 1 μm）。外村彰らの実験（1989 年）では、スリットの代わりに電子線バイプリズムを使いましたが、2 つの道を通った波が重なって干渉するという原理は同じです。電子の波長は相対論の補正を入れていない値です。',
});
/* ψ：1 個の電子の波動関数（包絡つき）。明るさ＝|ψ|²、色＝位相（表示するとき） */
function dsDrawPsi(g, s, p, B, pu, ox, oy) {
  const rs = 1.6, cw = Math.max(20, Math.round(B.w / rs)), ch = Math.max(20, Math.round(B.h / rs));
  if (!s._pc || s._pc.width !== cw || s._pc.height !== ch) { s._pc = document.createElement('canvas'); s._pc.width = cw; s._pc.height = ch; s._pd = s._pc.getContext('2d').createImageData(cw, ch); }
  const id = s._pd, d = id.data, o = dsOpen(p), lam = dsLam(p), k = TAU / lam, c = s.pc, sig = DS_SIG, path = s.path;
  const ts = 0.6 * lam / DS_A;
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
    const px = B.x + (i + 0.5) * rs, py = B.y + (j + 0.5) * rs, x = (px - ox) / pu, y = -(py - oy) / pu, q = (j * cw + i) * 4;
    let re = 0, im = 0;
    if (x >= DS_GUN && x < 0) {
      const sd = x - DS_GUN, e = (sd - c) / sig; if (e * e < 9) { const A = Math.exp(-e * e) * Math.exp(-y * y / 1.4); re = A * Math.cos(k * sd); im = A * Math.sin(k * sd); }
    } else if (x >= 0 && x <= DS_L) {
      for (let jj = 0; jj < 2; jj++) {
        if (!o[jj] || (path != null && path !== jj)) continue;
        const dy = y - DS_Y[jj], r = Math.hypot(x, dy), sd = -DS_GUN + r, e = (sd - c) / sig; if (e * e > 9) continue;
        if (x < 0.06 && Math.abs(dy) > DS_A / 2) continue;
        const th = Math.atan2(dy, Math.max(x, 1e-3)) - 0.06 * Math.sign(DS_Y[jj]), A = Math.exp(-e * e) * Math.exp(-th * th / (2 * ts * ts)) * Math.sqrt(0.6 / Math.max(r, 0.15)) * (path != null ? 1.41 : 1);
        re += A * Math.cos(k * r); im += A * Math.sin(k * r);
      }
    }
    const I = re * re + im * im, b = 1 - Math.exp(-I * 2.2);
    if (b < 0.01) { d[q + 3] = 0; continue; }
    if (p.phase) { const h = (Math.atan2(im, re) / TAU + 1) % 1, [rr, gg, bb] = dsHue(h); d[q] = rr * 255; d[q + 1] = gg * 255; d[q + 2] = bb * 255; }
    else { d[q] = 120; d[q + 1] = 220; d[q + 2] = 255; }
    d[q + 3] = Math.min(255, b * 255);
  }
  s._pc.getContext('2d').putImageData(id, 0, 0);
  g.save(); rrPath(g, B.x, B.y, B.w, B.h, 14); g.clip(); g.globalCompositeOperation = 'lighter'; g.imageSmoothingEnabled = true; g.drawImage(s._pc, B.x, B.y, B.w, B.h); g.restore();
}
function dsHue(h) { const f = (n) => { const k = (n + h * 6) % 6; return 1 - Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)]; }
/* 蛍光面の正面図（縦の位置は横から見た図と同じ高さにそろえる） */
function dsDrawScreen(g, s, p, F, Y) {
  const y0 = Y(DS_YS), y1 = Y(-DS_YS), x0 = F.x + 10, w = F.w - 20;
  g.save(); g.shadowColor = 'rgba(0,0,0,0.25)'; g.shadowBlur = 12; g.shadowOffsetY = 3; rrPath(g, F.x, F.y, F.w, F.h, 14); g.fillStyle = '#12161c'; g.fill(); g.restore();
  g.save(); rrPath(g, x0, y0, w, y1 - y0, 6); g.fillStyle = '#0b2416'; g.fill(); g.strokeStyle = '#2f6b45'; g.lineWidth = 1.5; g.stroke(); g.restore();
  /* たまった点は別のキャンバスに描きためる */
  const cw = Math.max(10, Math.round(w)), chh = Math.max(10, Math.round(y1 - y0)), key = `${cw}x${chh}`;
  if (!s._sc || s._sk !== key) { s._sc = document.createElement('canvas'); s._sc.width = cw; s._sc.height = chh; s._sk = key; s.newHits = s.hy.map((_, i) => i); }
  const sg = s._sc.getContext('2d');
  if (s.newHits.length) {
    sg.fillStyle = 'rgba(157,255,157,0.7)';
    for (const i of s.newHits) { const x = 3 + s.hz[i] * (cw - 6), y = (DS_YS - s.hy[i]) / (2 * DS_YS) * chh; sg.fillRect(x - 0.75, y - 0.75, 1.5, 1.5); }
    s.newHits = [];
  }
  g.drawImage(s._sc, x0, y0, w, y1 - y0);
  for (const f of s.flash) { const a = clamp(1 - (s.t - f.t) / 0.5, 0, 1); if (a > 0) kGlow(g, x0 + 3 + f.z * (w - 6), y0 + (DS_YS - f.y) / (2 * DS_YS) * (y1 - y0), 9, '#c8ffc8', a); }
  /* 理論の分布（右から左へのびる線） */
  const curve = (P, col, dash) => {
    let m = 0; for (const v of P) m = Math.max(m, v);
    g.save(); g.beginPath(); g.rect(x0, y0, w, y1 - y0); g.clip(); g.strokeStyle = col; g.lineWidth = 2; if (dash) g.setLineDash([5, 4]);
    g.beginPath(); for (let i = 0; i < P.length; i++) { const y = y0 + (i + 0.5) / P.length * (y1 - y0), x = x0 + w - 4 - P[P.length - 1 - i] / m * (w - 10) * 0.9; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.restore();
  };
  const o = dsOpen(p);
  if (p.th) { let P; if (o[0] && o[1] && p.detect) { const a = dsDist(p, 0), b = dsDist(p, 1); P = a.map((v, i) => v + b[i]); } else P = dsDist(p, null); curve(P, '#ffd166', false); }
  if (p.sum) { const a = o[0] ? dsDist(p, 0) : null, b = o[1] ? dsDist(p, 1) : null; curve((a || b).map((v, i) => (a ? a[i] : 0) + (b ? b[i] : 0)), 'rgba(255,255,255,0.85)', true); }
  D.text(g, '蛍光面（正面）', F.x + F.w / 2, F.y + F.h - 14, { size: 11, weight: 700, align: 'center', color: '#a9b8c6' });
}

