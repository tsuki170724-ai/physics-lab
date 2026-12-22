'use strict';
/* ============================================================
   追加の単元（2）：自己誘導と相互誘導・鉛直面内の円運動と円錐振り子・熱の伝わり方
   ============================================================ */


/* 折り返して下へ書く（返り値：使った行数） */
function nwText(g, txt, x, y, maxW, o = {}) {
  const size = o.size || 12.5; g.save(); g.font = `${o.weight || 400} ${size}px ${FONT}`;
  const lines = []; let line = '';
  for (const ch of txt) { if (line && g.measureText(line + ch).width > maxW && !'、。）」，'.includes(ch)) { lines.push(line); line = ch === ' ' ? '' : ch; } else line += ch; }
  if (line) lines.push(line); g.restore();
  lines.forEach((l, i) => D.text(g, l, x, y + i * (size + 6), o));
  return lines.length;
}

/* ---------- E-17 自己誘導と相互誘導 ---------- */
const LI = { E: 6, R: 10, rL: 2, Rb: 60, R1: 5, L1: 1, R2: 10 };
defineSim({
  id: 'E-17', title: '自己誘導と相互誘導',
  lead: 'コイルに流れる電流が変化すると、その変化をさまたげる向きに起電力が生じます（自己誘導）。スイッチを入れても電流はすぐには増えず、切ると大きな起電力が出て、並べた豆電球が一瞬明るく光ります。2 つのコイルを並べると、一方の電流の変化で、もう一方に起電力が生じます（相互誘導）。',
  timeScale: 0.25, dt: 1 / 4000, speeds: [0.25, 0.5, 1], clockDigits: 2, watchDigits: 2,
  params: [
    { key: 'mode', label: '調べるもの', type: 'seg', value: 'self', reset: true, options: [{ label: '自己誘導', value: 'self' }, { label: '相互誘導', value: 'mutual' }] },
    { key: 'sw', label: 'スイッチを入れる', type: 'check', value: false },
    { key: 'L', label: 'コイルの自己インダクタンス', sym: 'L', unit: 'H', min: 0.2, max: 5, step: 0.1, value: 2, show: p => p.mode === 'self' },
    { key: 'core', label: '2 つのコイルに鉄心を通す', type: 'check', value: true, show: p => p.mode === 'mutual' },
    { key: 'N', label: '巻数の比 N₂／N₁', unit: '倍', min: 0.5, max: 3, step: 0.1, value: 1, show: p => p.mode === 'mutual' },
    { key: 'dots', label: '電流の流れ（動く点）', type: 'check', value: true, group: '表示' },
  ],
  series: p => (p.mode === 'self' ? [
    { key: 'I', label: 'コイルの電流', sym: 'I', unit: 'A', color: 'q-force', get: s => s.I },
    { key: 'VL', label: 'コイルの誘導起電力 −L ΔI／Δt', sym: 'V', unit: 'V', color: 'q-pot', get: s => -s.VL },
    { key: 'Pb', label: '豆電球の電力', sym: 'P', unit: 'W', color: 'q-heat', get: s => s.Pb },
  ] : [
    { key: 'I1', label: '1 次コイルの電流', sym: 'I_1', unit: 'A', color: 'q-force', get: s => s.I1 },
    { key: 'I2', label: '2 次コイルの電流', sym: 'I_2', unit: 'mA', color: 'q-pot', get: s => s.I2 * 1000 },
  ]),
  graph: { x: 't', y: 'I' },
  init() { return { I: 0, VL: 0, Pb: 0, Vp: 0, I1: 0, I2: 0, V2: 0, ph1: 0, ph2: 0, ph3: 0, swPrev: false, flash: 0 }; },
  update(s, p, dt) {
    if (p.mode === 'self') {
      const L = p.L, { E, R, rL, Rb } = LI;
      let Vp, Ib;
      if (p.sw) { Vp = (E - R * s.I) / (1 + R / Rb); Ib = Vp / Rb; }
      else { Vp = -s.I * Rb; Ib = -s.I; }
      s.VL = Vp - rL * s.I;
      s.I += s.VL / L * dt;
      s.Vp = Vp; s.Ib = Ib; s.Pb = Ib * Ib * Rb; s.Isrc = p.sw ? s.I + Ib : 0;
      s.ph1 += (p.sw ? s.Isrc : 0) * dt * 40; s.ph2 += s.I * dt * 40; s.ph3 += Ib * dt * 40;
    } else {
      const L1 = LI.L1, L2 = L1 * p.N * p.N, k = p.core ? 0.95 : 0.35, M = k * Math.sqrt(L1 * L2);
      /* スイッチを切ると 1 次側の回路は開く（切れ目の大きな抵抗）。1 次コイルの電流はほぼ一瞬で 0 になる（200 Ω として扱う） */
      const R1 = p.sw ? LI.R1 : 200;
      const a = (p.sw ? LI.E : 0) - R1 * s.I1, b = -LI.R2 * s.I2, det = L1 * L2 - M * M;
      const d1 = (L2 * a - M * b) / det, d2 = (L1 * b - M * a) / det;
      s.I1 += d1 * dt; s.I2 += d2 * dt; s.V2 = -M * d1;
      s.ph1 += s.I1 * dt * 40; s.ph2 += s.I2 * dt * 400;
    }
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    if (p.mode === 'self') liSelf(g, s, p, st); else liMutual(g, s, p, st);
  },
  pointer: {
    hover(s, p, w) { return s._sw && Math.hypot(w.px - s._sw[0], w.py - s._sw[1]) < 30 ? 'pointer' : ''; },
    down(s, p, w, r) { if (s._sw && Math.hypot(w.px - s._sw[0], w.py - s._sw[1]) < 30) { r.setParam(r.def.params.find(q => q.key === 'sw'), !p.sw); if (!r.playing) r.setPlaying(true); return true; } return false; },
  },
  readouts(s, p) {
    if (p.mode === 'self') return [
      { label: 'コイルの電流', sym: 'I', v: s.I, unit: 'A', sig: 3 },
      { label: 'コイルの誘導起電力 −L ΔI／Δt', sym: 'V', v: -s.VL, unit: 'V', sig: 3 },   /* s.VL はコイルの両端の電圧 ＋L ΔI/Δt。誘導起電力はその逆 */
      { label: '豆電球の電流', v: s.Ib || 0, unit: 'A', sig: 3 },
      { label: '豆電球の電力', v: s.Pb, unit: 'W', sig: 3 },
      { label: '入れたときの時定数（目安）L／R', sym: 'τ', v: p.L / (LI.rL + LI.R * LI.Rb / (LI.R + LI.Rb)), unit: 's', sig: 3 },
    ];
    return [
      { label: '1 次コイルの電流', sym: 'I_1', v: s.I1, unit: 'A', sig: 3 },
      { label: '2 次コイルの電流', sym: 'I_2', v: s.I2 * 1000, unit: 'mA', sig: 3 },
      { label: '2 次コイルの誘導起電力 −M ΔI₁／Δt', v: s.V2, unit: 'V', sig: 3 },
      { label: '相互インダクタンス', sym: 'M', v: (p.core ? 0.95 : 0.35) * LI.L1 * p.N, unit: 'H', sig: 3 },
    ];
  },
  readNote: '電池 6 V、抵抗 10 Ω、コイルの抵抗 2 Ω、豆電球 60 Ω。時間は 4 倍ゆっくり動かしています。図のスイッチをクリックしても入れたり切ったりできます。',
});
/* コイル（縦向きのらせん）。cx, y0〜y1、半径 rx。磁場の線の数は |I| に比例 */
function liCoil(g, cx, y0, y1, rx, turns, I, Imax, o = {}) {
  const n = turns, h = (y1 - y0) / n, wireCol = '#b8732d';
  /* 後ろ側 */
  g.save(); g.strokeStyle = mixHex(wireCol, '#000000', 0.35); g.lineWidth = 2.2;
  for (let k = 0; k < n; k++) { const yc = y0 + h * (k + 0.5); g.beginPath(); g.ellipse(cx, yc, rx, h * 0.45, 0, Math.PI, TAU); g.stroke(); }
  g.restore();
  if (o.core) kMetal(g, cx - rx * 0.55, y0 - 14, rx * 1.1, y1 - y0 + 28, '#7d868e', { vert: true, r: 3 });
  g.save(); g.strokeStyle = wireCol; g.lineWidth = 2.8;
  for (let k = 0; k < n; k++) { const yc = y0 + h * (k + 0.5); g.beginPath(); g.ellipse(cx, yc, rx, h * 0.45, 0, 0, Math.PI); g.stroke(); }
  g.restore();
  /* 磁場の線（コイルの外を回るループ） */
  const nl = Math.round(clamp(Math.abs(I) / Imax, 0, 1) * 4);
  for (let k = 1; k <= nl; k++) {
    const w = rx * (1.4 + k * 0.55), hh = (y1 - y0) / 2 + 12 + k * 10, yc = (y0 + y1) / 2;
    g.save(); g.strokeStyle = rgba(C('q-mag'), 0.55); g.lineWidth = 1.4; g.setLineDash([5, 4]); g.beginPath(); g.ellipse(cx, yc, w, hh, 0, 0, TAU); g.stroke(); g.restore();
    const up = I > 0 ? -1 : 1; D.arrow(g, cx + w, yc - up * 6, cx + w, yc + up * 6, rgba(C('q-mag'), 0.8), 1.4, 6);
  }
}
/* 電流の点を経路にそって流す */
function liDots(g, pts, ph, col) {
  let L = 0; const seg = []; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); L += l; }
  const gap = 22, off = ((ph * 60) % gap + gap) % gap;
  for (let d = off; d < L; d += gap) {
    let rem = d, i = 0; while (i < seg.length && rem > seg[i]) { rem -= seg[i]; i++; } if (i >= seg.length) break;
    const t = rem / seg[i], x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t;
    D.circle(g, x, y, 3.2, col);
  }
}
/* ナイフスイッチ */
function liSwitch(g, x, y, on, s) {
  kBox(g, x - 34, y - 9, 68, 18, '#d8cfbd', { r: 4 });
  D.circle(g, x - 24, y, 5, '#4a5258'); D.circle(g, x + 24, y, 5, '#4a5258');
  const a = on ? 0 : -0.62;
  g.save(); g.translate(x - 24, y); g.rotate(a); kMetal(g, 0, -3.5, 52, 7, '#c9a227', { vert: false, r: 3 }); D.circle(g, 52, 0, 4.5, '#2b3137'); g.restore();
  nvChip(g, x, y - 26, on ? '入' : '切', on ? '#2f9e44' : '#d05a2f', { size: 11, align: 'center' });
  s._sw = [x, y];
}
/* 針の計器（電流計・検流計）。frac：−1〜1（zero：中央が 0） */
function liMeter(g, cx, cy, R, frac, label, zero) {
  g.save(); g.shadowColor = 'rgba(0,0,0,0.25)'; g.shadowBlur = 8; g.shadowOffsetY = 3;
  const bg = g.createLinearGradient(0, cy - R, 0, cy + R); bg.addColorStop(0, '#f1ece0'); bg.addColorStop(1, '#d6cfbf'); g.fillStyle = bg; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill(); g.restore();
  g.save(); g.strokeStyle = '#8f8676'; g.lineWidth = 1.4; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke(); g.restore();
  const a0 = Math.PI * 1.2, a1 = Math.PI * 1.8, py = cy + R * 0.38, rr = R * 0.92;
  g.save(); g.fillStyle = '#fdfaf2'; g.beginPath(); g.moveTo(cx, py); g.arc(cx, py, rr, a0 - 0.08, a1 + 0.08); g.closePath(); g.fill(); g.restore();
  for (let k = 0; k <= 10; k++) { const a = a0 + (a1 - a0) * k / 10; D.line(g, cx + Math.cos(a) * rr * 0.78, py + Math.sin(a) * rr * 0.78, cx + Math.cos(a) * rr * (k % 5 ? 0.88 : 0.95), py + Math.sin(a) * rr * (k % 5 ? 0.88 : 0.95), '#3a342a', k % 5 ? 1 : 1.8); }
  const f = zero ? (clamp(frac, -1, 1) + 1) / 2 : clamp(frac, 0, 1), na = a0 + (a1 - a0) * f;
  D.line(g, cx, py, cx + Math.cos(na) * rr * 0.9, py + Math.sin(na) * rr * 0.9, '#d93a3a', 2.2); D.circle(g, cx, py, 3.5, '#3a342a');
  D.text(g, label, cx, cy + R * 0.72, { size: Math.max(10, R * 0.3), weight: 800, align: 'center', color: '#3a342a' });
}
function liSelf(g, s, p, st) {
  const W = st.w, Hh = st.h, ink = C('ink'), narrow = W < 600;
  const cw = Math.min(W - 24, 900), ox = (W - cw) / 2, x0 = ox + (narrow ? 36 : 60), x1 = ox + cw - (narrow ? 34 : 70), y0 = 66, y1 = Hh - 34;
  const bx = x0, cxC = x0 + (x1 - x0) * 0.56, cxB = x1, ym = y0 + (y1 - y0) * 0.44, chh = Math.min(240, (y1 - y0) * 0.5), yc0 = ym - chh / 2, yc1 = ym + chh / 2;
  const mR = clamp((y1 - yc1) / 2 - 10, 18, 40), my = (yc1 + 14 + y1) / 2;
  nvPanel(g, { x: ox, y: 12, w: cw, h: Hh - 24 }, '#8a7a5c', { fill: Theme.dark ? 'rgba(40,36,30,0.6)' : 'rgba(250,246,236,0.85)' });
  /* 導線 */
  const bat = 34;
  kWire(g, [[bx, ym - bat], [bx, y0], [cxB, y0], [cxB, ym - 22]], ink, 2.2); kWire(g, [[cxB, ym + 22], [cxB, y1], [bx, y1], [bx, ym + bat]], ink, 2.2);
  kWire(g, [[cxC, y0], [cxC, yc0 - 14]], ink, 2.2); kWire(g, [[cxC, yc1 + 14], [cxC, my - mR]], ink, 2.2); kWire(g, [[cxC, my + mR], [cxC, y1]], ink, 2.2);
  D.circle(g, cxC, y0, 4, ink); D.circle(g, cxC, y1, 4, ink);
  /* 電池 */
  kBox(g, bx - 22, ym - bat, 44, bat * 2, '#3a4148', { r: 6 }); kMetal(g, bx - 8, ym - bat - 7, 16, 7, '#c0c7cd', { r: 2 });
  D.rect(g, bx - 22, ym - bat + 10, 44, 10, '#e5484d');
  D.text(g, '6 V', bx, ym + 10, { size: 12, weight: 800, align: 'center', color: '#fff' });
  /* スイッチと抵抗 */
  const sx = x0 + (cxC - x0) * 0.34; D.rect(g, sx - 34, y0 - 5, 68, 10, Theme.dark ? '#28241e' : '#faf6ec');
  liSwitch(g, sx, y0, p.sw, s);
  D.text(g, 'クリックで入／切', sx, y0 + 26, { size: 10.5, align: 'center', color: C('ink-3') });
  const rx = x0 + (cxC - x0) * 0.76; D.rect(g, rx - 30, y0 - 6, 60, 12, Theme.dark ? '#28241e' : '#faf6ec'); kBox(g, rx - 28, y0 - 10, 56, 20, '#e9dcc0', { r: 6, shadow: false });
  [['#8a4b2a', -16], ['#3a342a', -6], ['#3a342a', 4], ['#c9a227', 16]].forEach(([c, d]) => D.rect(g, rx + d - 2, y0 - 10, 5, 20, c));
  D.text(g, '10 Ω', rx, y0 - 18, { size: 11, weight: 700, align: 'center', color: C('ink-2') });
  /* コイル（鉄心入り）と電流計 */
  liCoil(g, cxC, yc0, yc1, Math.min(40, (x1 - x0) * 0.07), 9, s.I, LI.E / (LI.R + LI.rL), { core: true });
  nvChip(g, cxC + 14, yc0 - 30, `L ＝ ${fmt(p.L, 2)} H`, '#8a5a2b', { size: 11 });
  liMeter(g, cxC, my, mR, Math.abs(s.I) / 0.6, 'A', false);
  /* 豆電球 */
  const glow = clamp(s.Pb / 0.6, 0, 3);
  if (glow > 0.02) kGlow(g, cxB, ym, 30 + 40 * Math.min(1, glow), '#ffd84a', Math.min(1, glow));
  kMetal(g, cxB - 11, ym + 12, 22, 16, '#b4bdc5', { r: 2 });
  g.save(); g.beginPath(); g.arc(cxB, ym - 6, 22, 0, TAU); g.fillStyle = glow > 0.05 ? mixHex('#fff6c8', '#ffd84a', Math.min(1, glow)) : 'rgba(235,242,248,0.9)'; g.fill(); g.strokeStyle = 'rgba(80,90,100,0.8)'; g.lineWidth = 1.4; g.stroke(); g.restore();
  g.save(); g.strokeStyle = glow > 0.05 ? '#c2410c' : '#6b737b'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(cxB - 6, ym + 10); g.lineTo(cxB - 5, ym - 6); for (let k = 0; k < 5; k++) g.lineTo(cxB - 4 + k * 2, ym - 6 + (k % 2 ? -4 : 0)); g.lineTo(cxB + 5, ym - 6); g.lineTo(cxB + 6, ym + 10); g.stroke(); g.restore();
  /* 電流の点 */
  if (p.dots) {
    const dc = 'rgba(229,72,77,0.85)';
    if (Math.abs(s.Isrc || 0) > 0.002) liDots(g, [[bx, ym - bat], [bx, y0], [cxC, y0]], s.ph1, dc);
    if (Math.abs(s.I) > 0.002) { liDots(g, [[cxC, y0], [cxC, yc0 - 14]], s.ph2, dc); liDots(g, [[cxC, my + mR], [cxC, y1]], s.ph2, dc); }
    if (Math.abs(s.Ib || 0) > 0.002) liDots(g, [[cxC, y0], [cxB, y0], [cxB, y1], [cxC, y1]], s.ph3, dc);
    if (Math.abs(s.Isrc || 0) > 0.002) liDots(g, [[cxC, y1], [bx, y1], [bx, ym + bat]], s.ph1, dc);
  }
  /* 誘導起電力：コイルの両はしの＋−と矢印 */
  if (Math.abs(s.VL) > 0.05) {
    const up = s.VL > 0, L = clamp(Math.abs(s.VL) * 14, 26, chh * 0.9), ax = cxC - Math.min(40, (x1 - x0) * 0.07) - 42;
    D.arrow(g, ax, ym + (up ? L / 2 : -L / 2), ax, ym + (up ? -L / 2 : L / 2), C('q-pot'), 4, 12);
    if (!narrow) D.text(g, '誘導起電力', ax - 10, ym + 4, { size: 12, weight: 800, align: 'right', color: C('q-pot') });
    D.text(g, up ? '＋' : '−', ax + 18, yc0 + 4, { size: 16, weight: 800, align: 'center', color: C('q-pot') }); D.text(g, up ? '−' : '＋', ax + 18, yc1 + 2, { size: 16, weight: 800, align: 'center', color: C('q-pot') });
  }
}
function liMutual(g, s, p, st) {
  const W = st.w, Hh = st.h, ink = C('ink'), narrow = W < 600;
  const cw = Math.min(W - 24, 980), ox = (W - cw) / 2;
  nvPanel(g, { x: ox, y: 12, w: cw, h: Hh - 24 }, '#8a7a5c', { fill: Theme.dark ? 'rgba(40,36,30,0.6)' : 'rgba(250,246,236,0.85)' });
  const ch = Math.min(260, Hh * 0.46), cy = Hh * 0.52, c1 = ox + cw * (narrow ? 0.34 : 0.33), c2 = ox + cw * (narrow ? 0.62 : 0.58), rx = narrow ? 22 : 32;
  const yT = cy - ch / 2, yB = cy + ch / 2;
  /* 鉄心（ロの字） */
  if (p.core) { kMetal(g, c1 - rx * 0.6, yT - 32, c2 - c1 + rx * 1.2, 18, '#7d868e', { vert: false, r: 3 }); kMetal(g, c1 - rx * 0.6, yB + 14, c2 - c1 + rx * 1.2, 18, '#7d868e', { vert: false, r: 3 }); }
  liCoil(g, c1, yT, yB, rx, 9, s.I1, LI.E / LI.R1, { core: p.core });
  liCoil(g, c2, yT, yB, rx, Math.round(clamp(9 * p.N, 4, 20)), s.I2 * 30, LI.E / LI.R1, { core: p.core });
  D.text(g, '1 次', c1, yB + 54, { size: 12, weight: 800, align: 'center' }); D.text(g, '2 次', c2, yB + 54, { size: 12, weight: 800, align: 'center' });
  /* 1 次側：電池とスイッチ */
  const lx = ox + (narrow ? 30 : cw * 0.09), yw = yT - 56;
  kWire(g, [[c1 - 6, yT], [c1 - 6, yw], [lx, yw], [lx, cy - 32]], ink, 2.2); kWire(g, [[c1 - 6, yB], [c1 - 6, yB + 40], [lx, yB + 40], [lx, cy + 32]], ink, 2.2);
  kBox(g, lx - 20, cy - 32, 40, 64, '#3a4148', { r: 6 }); D.rect(g, lx - 20, cy - 22, 40, 10, '#e5484d'); D.text(g, '6 V', lx, cy + 12, { size: 12, weight: 800, align: 'center', color: '#fff' });
  const sx = (c1 + lx) / 2; D.rect(g, sx - 34, yw - 5, 68, 10, Theme.dark ? '#28241e' : '#faf6ec'); liSwitch(g, sx, yw, p.sw, s);
  if (p.dots && Math.abs(s.I1) > 0.003) liDots(g, [[lx, cy - 32], [lx, yw], [c1 - 6, yw], [c1 - 6, yT]], s.ph1, 'rgba(229,72,77,0.85)');
  /* 2 次側：検流計 */
  const gR = narrow ? 26 : 46, gx = narrow ? ox + cw - 34 : Math.min(c2 + (c2 - c1) * 0.75, ox + cw - gR - 30);
  kWire(g, [[c2 + 6, yT], [c2 + 6, yw], [gx, yw], [gx, cy - gR]], ink, 2.2); kWire(g, [[c2 + 6, yB], [c2 + 6, yB + 40], [gx, yB + 40], [gx, cy + gR]], ink, 2.2);
  liMeter(g, gx, cy, gR, s.I2 * 1000 / 150, 'G', true);
  if (p.dots && Math.abs(s.I2) > 2e-4) liDots(g, [[c2 + 6, yT], [c2 + 6, yw], [gx, yw], [gx, cy - gR]], s.ph2, 'rgba(61,123,217,0.9)');
}

/* ---------- M-17 鉛直面内の円運動と円錐振り子 ---------- */
defineSim({
  id: 'M-17', title: '鉛直面内の円運動と円錐振り子',
  lead: '糸につけたおもりを、鉛直面内で回します。最下点で速さが足りないと、上の方で糸がたるみ、おもりは円からはずれて落ちてしまいます。円錐振り子では、糸の張力と重力の合力が、水平面内の円運動の向心力になります。',
  timeScale: 1, dt: 1 / 1000, speeds: [0.25, 0.5, 1], clockDigits: 2,
  params: [
    { key: 'mode', label: '運動', type: 'seg', value: 'vert', reset: true, rebuild: true, options: [{ label: '鉛直面内の円運動', value: 'vert' }, { label: '円錐振り子', value: 'cone' }] },
    { key: 'r', label: '糸の長さ', sym: 'r', unit: 'm', min: 0.4, max: 1.5, step: 0.05, value: 1, reset: true },
    { key: 'v0', label: '最下点での速さ', sym: 'v_0', unit: 'm/s', min: 1, max: 10, step: 0.1, value: 6, reset: true, show: p => p.mode === 'vert' },
    { key: 'th', label: '糸と鉛直線のなす角', sym: 'θ', unit: '°', min: 5, max: 80, step: 1, value: 40, reset: true, show: p => p.mode === 'cone' },
    { key: 'm', label: 'おもりの質量', sym: 'm', unit: 'kg', min: 0.1, max: 1, step: 0.05, value: 0.2 },
    { key: 'sf', label: 'はたらく力', type: 'check', value: true, group: '表示', color: 'q-force' },
  ],
  series: [
    { key: 'T', label: '糸の張力', sym: 'T', unit: 'N', color: 'q-force', get: s => s.T },
    { key: 'v', label: '速さ', sym: 'v', unit: 'm/s', color: 'q-vel', get: s => s.v },
    { key: 'h', label: '最下点からの高さ', sym: 'h', unit: 'm', get: s => s.h },
  ],
  graph: { x: 't', y: 'T' },
  init(p) {
    if (p.mode === 'cone') return { psi: 0, T: 0, v: 0, h: 0 };
    return { taut: true, phi: 0, om: p.v0 / p.r, x: 0, y: -p.r, vx: p.v0, vy: 0, T: 0, v: p.v0, h: 0, tr: [], slackAt: null };
  },
  update(s, p, dt) {
    const g = 9.8, r = p.r;
    if (p.mode === 'cone') {
      const th = p.th * DEG, w = Math.sqrt(g / (r * Math.cos(th)));
      s.psi += w * dt; s.T = p.m * g / Math.cos(th); s.v = w * r * Math.sin(th); s.h = r * (1 - Math.cos(th)); return;
    }
    if (s.taut) {
      /* 角度 φ（最下点から反時計回り） */
      s.om += -(g / r) * Math.sin(s.phi) * dt; s.phi += s.om * dt;
      s.x = r * Math.sin(s.phi); s.y = -r * Math.cos(s.phi);
      s.vx = r * s.om * Math.cos(s.phi); s.vy = r * s.om * Math.sin(s.phi);
      s.T = p.m * (r * s.om * s.om + g * Math.cos(s.phi));
      if (s.T < 0) { s.taut = false; s.T = 0; s.slackAt = [s.x, s.y]; }
    } else {
      s.vy -= g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.T = 0;
      const d = Math.hypot(s.x, s.y);
      if (d >= r) {
        /* 糸がふたたび張る：半径方向の速度を失う */
        const ux = s.x / d, uy = s.y / d, vr = s.vx * ux + s.vy * uy;
        s.x = ux * r; s.y = uy * r; s.vx -= vr * ux; s.vy -= vr * uy;
        s.phi = Math.atan2(s.x, -s.y); s.om = (s.vx * Math.cos(s.phi) + s.vy * Math.sin(s.phi)) / r; s.taut = true;
      }
    }
    s.v = Math.hypot(s.vx, s.vy); s.h = s.y + r;
    if (!s._tt || s.t - s._tt > 0.01) { s._tt = s.t; s.tr.push([s.x, s.y]); if (s.tr.length > 400) s.tr.shift(); }
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    if (p.mode === 'vert') vcVert(g, s, p, st); else vcCone(g, s, p, st);
  },
  readouts(s, p) {
    const g = 9.8;
    if (p.mode === 'cone') { const th = p.th * DEG; return [
      { label: '回転の半径 r sinθ', v: p.r * Math.sin(th), unit: 'm', sig: 3 }, { label: '張力 mg／cosθ', sym: 'T', v: s.T, unit: 'N', sig: 3 },
      { label: '向心力 mg tanθ', v: p.m * g * Math.tan(th), unit: 'N', sig: 3 }, { label: '周期 2π√(r cosθ／g)', v: TAU * Math.sqrt(p.r * Math.cos(th) / g), unit: 's', sig: 3 }, { label: '速さ', sym: 'v', v: s.v, unit: 'm/s', sig: 3 }]; }
    return [
      { label: '速さ', sym: 'v', v: s.v, unit: 'm/s', sig: 3 }, { label: '糸の張力', sym: 'T', v: s.T, unit: 'N', sig: 3 },
      { label: '最下点からの高さ', sym: 'h', v: s.h, unit: 'm', sig: 3 },
      { label: '1 周するのに必要な最下点の速さ √(5gr)', v: Math.sqrt(5 * g * p.r), unit: 'm/s', sig: 3 },
      { label: '糸', text: s.taut ? 'ぴんと張っている' : 'たるんでいる（放物運動）' },
    ];
  },
  readNote: p => (p.mode === 'cone' ? '' : '最高点で糸がたるまない条件は、最高点の速さ v が √(gr) 以上（mv²／r ≥ mg）。力学的エネルギー保存から、最下点では √(5gr) 以上が必要です。'),
});
function vcVert(g, s, p, st) {
  const W = st.w, Hh = st.h, g0 = 9.8;
  const sc = Math.min(W, Hh - 70) * 0.37 / p.r, cx = W / 2, cy = Hh / 2 + 12, Rp = p.r * sc;
  const X = x => cx + x * sc, Y = y => cy - y * sc;
  /* 円形の背板（角度の目盛り） */
  g.save(); g.shadowColor = 'rgba(0,0,0,0.15)'; g.shadowBlur = 14; g.shadowOffsetY = 4; const bg = g.createRadialGradient(cx, cy, Rp * 0.2, cx, cy, Rp + 30); bg.addColorStop(0, Theme.dark ? 'rgba(40,46,54,0.9)' : 'rgba(255,255,255,0.95)'); bg.addColorStop(1, Theme.dark ? 'rgba(30,35,42,0.9)' : 'rgba(238,242,246,0.95)'); g.fillStyle = bg; g.beginPath(); g.arc(cx, cy, Rp + 28, 0, TAU); g.fill(); g.restore();
  g.save(); g.strokeStyle = rgba(C('ink-3'), 0.45); g.lineWidth = 1.2; g.setLineDash([5, 5]); g.beginPath(); g.arc(cx, cy, Rp, 0, TAU); g.stroke(); g.restore();
  for (let k = 0; k < 12; k++) { const a = k * TAU / 12; D.line(g, cx + Math.cos(a) * (Rp + 10), cy + Math.sin(a) * (Rp + 10), cx + Math.cos(a) * (Rp + 20), cy + Math.sin(a) * (Rp + 20), rgba(C('ink-3'), 0.6), k % 3 ? 1 : 2); }
  /* 道すじ */
  g.save(); g.strokeStyle = rgba(C('q-vel'), 0.5); g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); s.tr.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.stroke(); g.restore();
  if (s.slackAt) { D.circle(g, X(s.slackAt[0]), Y(s.slackAt[1]), 7, null, C('q-force'), 2.4); }
  /* 糸と軸 */
  const bx = X(s.x), by = Y(s.y);
  if (s.taut) D.line(g, cx, cy, bx, by, '#3a4148', 2.2);
  else { const mx = (cx + bx) / 2 + (by - cy) * 0.15, my = (cy + by) / 2 + 26; g.save(); g.strokeStyle = '#3a4148'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(mx, my, bx, by); g.stroke(); g.restore(); }
  kMetal(g, cx - 9, cy - 9, 18, 18, '#8b939b', { r: 9 }); D.circle(g, cx, cy, 3, '#2b3137');
  kBall(g, bx, by, 14, '#e5484d');
  /* 力 */
  if (p.sf) {
    const k = Math.min(60, Rp * 0.3) / (p.m * g0);
    D.arrow(g, bx, by, bx, by + p.m * g0 * k, C('q-force'), 3, 10);
    D.text(g, 'mg', bx + 8, by + p.m * g0 * k + 2, { size: 12.5, weight: 800, color: C('q-force') });
    if (s.T > 0.01) { const d = Math.hypot(bx - cx, by - cy), L = clamp(s.T * k, 6, d - 10); D.arrow(g, bx, by, bx + (cx - bx) / d * L, by + (cy - by) / d * L, IF_N, 3, 10); D.text(g, 'T', bx + (cx - bx) / d * L + 8, by + (cy - by) / d * L + 4, { size: 12.5, weight: 800, color: IF_N }); }
    const v = s.v; if (v > 0.05) { const L = Math.min(80, v * 10); D.arrow(g, bx, by, bx + s.vx / v * L, by - s.vy / v * L, C('q-vel'), 2.6, 9); D.text(g, 'v', bx + s.vx / v * (L + 12), by - s.vy / v * (L + 12) + 4, { size: 12.5, weight: 800, align: 'center', color: C('q-vel') }); }
  }
  const need = Math.sqrt(5 * g0 * p.r), ok = p.v0 >= need, back = p.v0 < Math.sqrt(2 * g0 * p.r);
  nvChip(g, W / 2, 24, ok ? '1 周する' : back ? 'ふり子のように往復する' : '途中で糸がたるむ', ok ? '#2f9e44' : back ? '#2f6fd0' : '#d05a2f', { align: 'center', size: 12.5 });
}
function vcCone(g, s, p, st) {
  const W = st.w, Hh = st.h, g0 = 9.8, th = p.th * DEG, e = 0.32;
  const sc = Math.min((W - 80) * 0.45 / Math.max(0.3, p.r * Math.sin(th)), (Hh - 150) / (p.r * Math.cos(th) + 0.2), W * 0.5 / p.r);
  const cx = W / 2, py = 54, R = p.r * Math.sin(th) * sc, hgt = p.r * Math.cos(th) * sc, cyc = py + hgt;
  /* 天井の金具と床の影 */
  kMetal(g, cx - 60, py - 16, 120, 12, '#8b939b', { vert: false }); D.hatch(g, cx - 60, py - 16, cx + 60, py - 16, -1);
  /* 円錐の面と回る円 */
  g.save(); g.fillStyle = rgba(C('q-vel'), 0.07); g.beginPath(); g.ellipse(cx, cyc, R, R * e, 0, 0, TAU); g.fill(); g.restore();
  g.save(); const cg = g.createLinearGradient(cx - R, 0, cx + R, 0); cg.addColorStop(0, rgba(C('q-vel'), 0.02)); cg.addColorStop(0.5, rgba(C('q-vel'), 0.08)); cg.addColorStop(1, rgba(C('q-vel'), 0.02)); g.fillStyle = cg; g.beginPath(); g.moveTo(cx, py); g.lineTo(cx - R, cyc); g.ellipse(cx, cyc, R, R * e, 0, Math.PI, 0, true); g.closePath(); g.fill(); g.restore();
  D.line(g, cx, py, cx - R, cyc, rgba(C('ink-3'), 0.35), 1, [4, 4]); D.line(g, cx, py, cx + R, cyc, rgba(C('ink-3'), 0.35), 1, [4, 4]);
  g.save(); g.strokeStyle = rgba(C('ink-3'), 0.7); g.setLineDash([5, 5]); g.lineWidth = 1.3; g.beginPath(); g.ellipse(cx, cyc, R, R * e, 0, 0, TAU); g.stroke(); g.restore();
  D.line(g, cx, py, cx, cyc + 30, rgba(C('ink-3'), 0.6), 1, [3, 4]); D.circle(g, cx, cyc, 3, C('ink-3'));
  D.line(g, cx, cyc, cx + R, cyc, rgba(C('ink-2'), 0.6), 1.2); D.text(g, 'r sinθ', cx + R / 2, cyc - 7, { size: 11.5, align: 'center', color: C('ink-2') });
  /* 角 θ の弧 */
  g.save(); g.strokeStyle = C('ink-2'); g.lineWidth = 1.2; g.beginPath(); g.arc(cx, py, 34, Math.PI / 2 - th * 0.92, Math.PI / 2); g.stroke(); g.restore();
  D.text(g, 'θ', cx + 10, py + 50, { size: 13, weight: 800, color: C('ink') });
  const bx = cx + R * Math.cos(s.psi), by = cyc + R * e * Math.sin(s.psi), front = Math.sin(s.psi) > 0;
  D.line(g, cx, py, bx, by, '#3a4148', 2.2);
  kBall(g, bx, by, front ? 15 : 12, '#e5484d');
  D.circle(g, cx, py, 4, '#3a4148');
  if (p.sf) {
    const k = Math.min(70, Hh * 0.13) / (p.m * g0), T = s.T, ux = (cx - bx), uy = (py - by), d = Math.hypot(ux, uy);
    D.arrow(g, bx, by, bx, by + p.m * g0 * k, C('q-force'), 3, 10); D.text(g, 'mg', bx + 8, by + p.m * g0 * k + 2, { size: 12.5, weight: 800, color: C('q-force') });
    D.arrow(g, bx, by, bx + ux / d * T * k, by + uy / d * T * k, IF_N, 3, 10); D.text(g, 'T', bx + ux / d * T * k + 8, by + uy / d * T * k, { size: 12.5, weight: 800, color: IF_N });
    const cxv = cx - bx, cyv = cyc - by, dc = Math.hypot(cxv, cyv) || 1, F = p.m * g0 * Math.tan(th) * k;
    D.arrow(g, bx, by, bx + cxv / dc * F, by + cyv / dc * F, IF_NET, 3, 10);
    D.text(g, '向心力', bx + cxv / dc * F + (cxv > 0 ? 8 : -8), by + cyv / dc * F + 16, { size: 12, weight: 800, align: cxv > 0 ? 'left' : 'right', color: IF_NET, bg: rgba(C('sheet'), 0.85) });
  }
}

/* ---------- T-07 熱の伝わり方 ---------- */
const HT_RODS = [
  { name: '銅', a: 1.11e-4, col: '#c8783a' },
  { name: 'アルミニウム', a: 9.7e-5, col: '#b4bdc5' },
  { name: '鉄', a: 2.3e-5, col: '#7f878f' },
  { name: 'ガラス', a: 3.4e-7, col: '#9fc6d6' },
];
const HT_N = 40, HT_LEN = 0.2, HT_WAX = [0.03, 0.06, 0.09, 0.12, 0.15, 0.18];
defineSim({
  id: 'T-07', title: '熱の伝わり方',
  lead: '熱の伝わり方には、物質の中を順に伝わる「伝導」、あたためられた液体や気体が動いて運ぶ「対流」、光（赤外線）として空間を伝わる「放射」の 3 つがあります。それぞれのようすを調べましょう。',
  speeds: [1, 2, 4], tools: ['watch'],
  timeScale: p => (p.mode === 'cond' ? 20 : p.mode === 'conv' ? 6 : 20), dt: p => (p.mode === 'cond' ? 0.02 : p.mode === 'conv' ? 0.01 : 0.05), clockDigits: 0,
  params: [
    { key: 'mode', label: '伝わり方', type: 'seg', value: 'cond', reset: true, options: [{ label: '伝導', value: 'cond' }, { label: '対流', value: 'conv' }, { label: '放射', value: 'rad' }] },
    { key: 'Th', label: '熱する温度', sym: 'T', unit: '℃', min: 60, max: 200, step: 5, value: 120, show: p => p.mode === 'cond' },
    { key: 'pos', label: '熱する場所', type: 'seg', value: 'bottom', reset: true, options: [{ label: '底の左はし', value: 'bottom' }, { label: '水面の近く', value: 'top' }], show: p => p.mode === 'conv' },
    { key: 'P', label: 'ランプの強さ', unit: 'W', min: 50, max: 300, step: 10, value: 150, show: p => p.mode === 'rad' },
    { key: 'dist', label: 'ランプからの距離', unit: 'cm', min: 10, max: 50, step: 1, value: 25, show: p => p.mode === 'rad' },
  ],
  series: p => (p.mode === 'cond' ? HT_RODS.map((R, i) => ({ key: 'c' + i, label: `${R.name}の棒の先の温度`, unit: '℃', get: s => s.rods[i][HT_N - 1] })) :
    p.mode === 'conv' ? [{ key: 'Ttop', label: '水面近くの水温', unit: '℃', get: s => s.Ttop }, { key: 'Tbot', label: '底の近くの水温', unit: '℃', get: s => s.Tbot }] :
      [{ key: 'Tb', label: '黒い缶の温度', unit: '℃', color: 'q-heat', get: s => s.Tb }, { key: 'Tw', label: '銀色の缶の温度', unit: '℃', get: s => s.Tw }]),
  graph: { x: 't', y: 'c0' },
  init(p) {
    const T0 = 20;
    if (p.mode === 'cond') return { rods: HT_RODS.map(() => new Float64Array(HT_N).fill(T0)), wax: HT_RODS.map(() => HT_WAX.map(() => ({ melt: null, y: 0, vy: 0 }))) };
    if (p.mode === 'conv') {
      const NX = 46, NY = 34, T = new Float64Array(NX * NY).fill(T0), ps = [];
      for (let k = 0; k < 140; k++) ps.push({ x: Math.random(), y: Math.random() });
      return { NX, NY, T, ps, Ttop: T0, Tbot: T0, A: 0 };
    }
    return { Tb: T0, Tw: T0, ph: 0 };
  },
  update(s, p, dt) {
    const T0 = 20;
    if (p.mode === 'cond') {
      const dx = HT_LEN / (HT_N - 1);
      s.rods.forEach((u, i) => {
        const a = HT_RODS[i].a, nsub = Math.max(1, Math.ceil(a * dt / (0.4 * dx * dx))), h = dt / nsub, k = a * h / (dx * dx);
        for (let n = 0; n < nsub; n++) {
          u[0] = p.Th;
          const prev = u.slice();
          for (let j = 1; j < HT_N - 1; j++) u[j] = prev[j] + k * (prev[j - 1] - 2 * prev[j] + prev[j + 1]) - 0.0003 * h * (prev[j] - T0);
          u[HT_N - 1] = prev[HT_N - 1] + k * 2 * (prev[HT_N - 2] - prev[HT_N - 1]) - 0.0003 * h * (prev[HT_N - 1] - T0);
        }
        HT_WAX.forEach((xw, k2) => { const w = s.wax[i][k2], T = u[Math.round(xw / dx)]; if (w.melt == null && T > 55) w.melt = s.t; if (w.melt != null && w.y < 200) { w.vy += 600 * dt / 20; w.y += w.vy * dt / 20 * 60; } });
      });
      return;
    }
    if (p.mode === 'conv') {
      /* 温度：熱源から加わり、流れに運ばれ（移流）、少し広がる（拡散）。流れの強さは、温まった水の浮き上がりで決まる */
      const { NX, NY, T } = s, hot = p.pos === 'bottom';
      let excess = 0; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const t = T[j * NX + i] - T0; if (hot) excess += t * (i < NX / 2 ? 1 : -1) * (j < NY / 2 ? 1 : 0.6); }
      s.A = hot ? clamp(excess / (NX * NY) * 0.9, 0, 6) + 0.02 : 0;
      const Ux = (x, y) => s.A * Math.sin(Math.PI * x) * Math.cos(Math.PI * y) * -1, Uy = (x, y) => s.A * Math.cos(Math.PI * x) * Math.sin(Math.PI * y);   // 左で上へ、右で下へ
      const N = T.slice(), D0 = 0.0006;
      for (let j = 1; j < NY - 1; j++) for (let i = 1; i < NX - 1; i++) {
        const x = i / (NX - 1), y = j / (NY - 1), ux = Ux(x, y) * 0.05, uy = Uy(x, y) * 0.05;
        const sx = clamp(i - ux * dt * (NX - 1), 0, NX - 1), sy = clamp(j - uy * dt * (NY - 1), 0, NY - 1);
        const i0 = Math.floor(sx), j0 = Math.floor(sy), fx = sx - i0, fy = sy - j0, i1 = Math.min(NX - 1, i0 + 1), j1 = Math.min(NY - 1, j0 + 1);
        const adv = T[j0 * NX + i0] * (1 - fx) * (1 - fy) + T[j0 * NX + i1] * fx * (1 - fy) + T[j1 * NX + i0] * (1 - fx) * fy + T[j1 * NX + i1] * fx * fy;
        const lap = T[j * NX + i - 1] + T[j * NX + i + 1] + T[(j - 1) * NX + i] + T[(j + 1) * NX + i] - 4 * T[j * NX + i];
        N[j * NX + i] = adv + (hot ? 0.004 : 0.01) * lap;
      }
      for (let i = 0; i < NX; i++) { N[i] = N[NX + i]; N[(NY - 1) * NX + i] = N[(NY - 2) * NX + i]; }
      for (let j = 0; j < NY; j++) { N[j * NX] = N[j * NX + 1]; N[j * NX + NX - 1] = N[j * NX + NX - 2]; }
      /* 熱源 */
      if (hot) for (let i = 1; i < 8; i++) N[1 * NX + i] = Math.min(98, N[1 * NX + i] + 30 * dt);
      else for (let i = NX / 2 - 6; i < NX / 2 + 6; i++) N[(NY - 3) * NX + i] = Math.min(98, N[(NY - 3) * NX + i] + 30 * dt);
      s.T = N;
      for (const q of s.ps) { q.x += Ux(q.x, q.y) * 0.05 * dt + (Math.random() - 0.5) * 0.002; q.y += Uy(q.x, q.y) * 0.05 * dt + (Math.random() - 0.5) * 0.002; q.x = clamp(q.x, 0.01, 0.99); q.y = clamp(q.y, 0.01, 0.99); }
      let tt = 0, tb = 0; for (let i = 0; i < NX; i++) { tt += N[(NY - 3) * NX + i]; tb += N[2 * NX + i]; } s.Ttop = tt / NX; s.Tbot = tb / NX;
      return;
    }
    /* 放射：受け取る放射の強さは距離の 2 乗に反比例。黒い缶はよく吸収し、銀色の缶はよく反射する */
    const I = p.P / (4 * Math.PI * (p.dist / 100) ** 2), A = 0.006, Cc = 150, h = 0.03;
    s.Tb += ((0.95 * I * A) - h * (s.Tb - T0)) / Cc * dt * 4;
    s.Tw += ((0.15 * I * A) - h * (s.Tw - T0)) / Cc * dt * 4;
    s.ph += dt;
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    if (p.mode === 'cond') htCond(g, s, p, st);
    else if (p.mode === 'conv') htConv(g, s, p, st);
    else htRad(g, s, p, st);
  },
  readouts(s, p) {
    if (p.mode === 'cond') return HT_RODS.map((R, i) => ({ label: `${R.name}の棒の先の温度（とけたろう ${s.wax[i].filter(w => w.melt != null).length}／${HT_WAX.length} 個）`, v: s.rods[i][HT_N - 1], unit: '℃', digits: 1 }));
    if (p.mode === 'conv') return [{ label: '水面近くの水温', v: s.Ttop, unit: '℃', digits: 1 }, { label: '底の近くの水温', v: s.Tbot, unit: '℃', digits: 1 }];
    return [{ label: '黒い缶の温度', v: s.Tb, unit: '℃', digits: 1 }, { label: '銀色の缶の温度', v: s.Tw, unit: '℃', digits: 1 }, { label: '受け取る放射の強さ（缶の位置）', v: p.P / (4 * Math.PI * (p.dist / 100) ** 2), unit: 'W/m²', sig: 3 }];
  },
  readNote: '棒に付けたろうは 55 ℃ をこえるととけて落ちます。対流のおがくずは水の流れを表します。伝導は 20 倍、対流は 6 倍、放射は 20 倍の速さで動かしています。',
});
/* ガスバーナー（x：中心、y：炎の先） */
function htBurner(g, x, y, t, sc = 1) {
  const by = y + 40 * sc;
  kMetal(g, x - 7 * sc, by, 14 * sc, 34 * sc, '#8b939b', { vert: true, r: 2 });
  kBox(g, x - 22 * sc, by + 34 * sc, 44 * sc, 10 * sc, '#4a525b', { r: 3, shadow: false });
  const f = 1 + Math.sin(t * 9) * 0.06;
  g.save(); g.translate(x, by);
  let gr = g.createLinearGradient(0, -40 * sc * f, 0, 0); gr.addColorStop(0, 'rgba(255,140,40,0)'); gr.addColorStop(0.5, 'rgba(255,150,60,0.55)'); gr.addColorStop(1, 'rgba(90,140,255,0.9)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(-9 * sc, 0); g.quadraticCurveTo(-10 * sc, -18 * sc, 0, -40 * sc * f); g.quadraticCurveTo(10 * sc, -18 * sc, 9 * sc, 0); g.closePath(); g.fill();
  gr = g.createLinearGradient(0, -20 * sc, 0, 0); gr.addColorStop(0, 'rgba(120,170,255,0.2)'); gr.addColorStop(1, 'rgba(60,110,255,1)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(-5 * sc, 0); g.quadraticCurveTo(-5 * sc, -10 * sc, 0, -20 * sc * f); g.quadraticCurveTo(5 * sc, -10 * sc, 5 * sc, 0); g.closePath(); g.fill();
  g.restore();
}
function htCond(g, s, p, st) {
  const W = st.w, Hh = st.h, ink = C('ink'), narrow = W < 600;
  const x0 = narrow ? 82 : Math.max(130, W * 0.12), x1 = W - (narrow ? 112 : Math.max(120, W * 0.1)), rh = narrow ? 16 : 20, w = x1 - x0, Tmax = Math.max(80, p.Th);
  const top = 64, by1 = Hh - 96, bot = Math.max(top + 3 * (rh + 22), by1 - rh - 24), gap = (bot - top) / 3, by0 = top - 22, bsc = clamp((Hh - by1) / 84, 0.7, 1.25);
  /* 熱源：熱した金属のブロックとバーナー */
  /* 熱源：下からバーナーで熱した金属のブロック（棒の左はしを差しこんである） */
  const hot = clamp((p.Th - 20) / 180, 0, 1);
  kGlow(g, x0 - 34, (by0 + by1) / 2, (by1 - by0) * 0.7, '#ff5a1f', 0.25 + 0.3 * hot);
  g.save(); rrPath(g, x0 - 56, by0, 44, by1 - by0, 6); const hb = g.createLinearGradient(0, by1, 0, by0); hb.addColorStop(0, mixHex('#ff3b0a', '#ffd166', 0.2 * hot)); hb.addColorStop(0.5, mixHex('#a9441c', '#ff6a2a', hot)); hb.addColorStop(1, mixHex('#8b939b', '#e2622b', hot * 0.8)); g.fillStyle = hb; g.fill();
  const hs = g.createLinearGradient(x0 - 56, 0, x0 - 12, 0); hs.addColorStop(0, 'rgba(0,0,0,0.25)'); hs.addColorStop(0.35, 'rgba(255,255,255,0.35)'); hs.addColorStop(1, 'rgba(0,0,0,0.3)'); g.fillStyle = hs; g.fill(); g.strokeStyle = '#5a2a12'; g.lineWidth = 1.2; g.stroke(); g.restore();
  htBurner(g, x0 - 34, by1 + 2, s.t, bsc);
  nvChip(g, x0 - 34, by0 - 14, narrow ? `${p.Th} ℃` : `${p.Th} ℃ に熱する`, '#c2410c', { size: 11.5, align: 'center' });
  /* 台（棒をのせるスタンド） */
  kBox(g, x1 - 8, top - 10, 14, bot - top + rh + 30, '#8d7b61', { r: 3 });
  HT_RODS.forEach((R, i) => {
    const y = top + i * gap, u = s.rods[i];
    g.save(); g.fillStyle = 'rgba(0,0,0,0.12)'; rrPath(g, x0 + 3, y + 5, w, rh, rh / 2); g.fill(); g.restore();
    D.rect(g, x0 - 14, y + 1, 18, rh - 2, mixHex(kTemp(p.Th, 20, Tmax), '#5a2a12', 0.25));
    g.save(); rrPath(g, x0, y, w, rh, rh / 2); g.clip();
    for (let j = 0; j < HT_N - 1; j++) { const xa = x0 + w * j / (HT_N - 1), xb = x0 + w * (j + 1) / (HT_N - 1); D.rect(g, xa, y, xb - xa + 0.6, rh, mixHex(kTemp((u[j] + u[j + 1]) / 2, 20, Tmax), R.col, 0.12)); }
    const gl = g.createLinearGradient(0, y, 0, y + rh); gl.addColorStop(0, 'rgba(255,255,255,0.6)'); gl.addColorStop(0.35, 'rgba(255,255,255,0.05)'); gl.addColorStop(1, 'rgba(0,0,0,0.28)'); g.fillStyle = gl; g.fillRect(x0, y, w, rh); g.restore();
    g.save(); rrPath(g, x0, y, w, rh, rh / 2); g.strokeStyle = mixHex(R.col, '#000000', 0.45); g.lineWidth = 1.3; g.stroke(); g.restore();
    /* 熱が入っていく向き（ブロックから棒へ） */
    if (gap >= 56) { const ax = x0 + 2, ay = y + rh + 11, tw = performance.now() / 1000; g.save(); g.strokeStyle = 'rgba(232,89,12,0.85)'; g.lineWidth = 2; g.beginPath(); for (let u = 0; u <= 1; u += 0.05) { const xx = ax + 34 * u, yy = ay + Math.sin(u * 12 - tw * 6) * 2.5; u ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); g.restore(); D.arrow(g, ax + 30, ay, ax + 40, ay, 'rgba(232,89,12,0.9)', 2, 7); }
    nvChip(g, x1 + (narrow ? 12 : 16), y + rh / 2, R.name, mixHex(R.col, '#000000', 0.3), { size: narrow ? 11 : 12.5, color: ink });
    /* ろうの粒（棒の上にのせてある）。55 ℃ をこえるととけて流れ落ち、あとには点線の印が残る */
    HT_WAX.forEach((xw, k) => {
      const ww = s.wax[i][k], X = x0 + w * xw / HT_LEN, Y = y - 6;
      if (ww.melt == null) {
        g.save(); const wg = g.createRadialGradient(X - 2.5, Y - 3, 1, X, Y, 8); wg.addColorStop(0, '#fffdf2'); wg.addColorStop(1, '#e8d49a'); g.fillStyle = wg; g.strokeStyle = '#b89d5c'; g.lineWidth = 1.2;
        g.beginPath(); g.arc(X, Y, 7.5, 0, TAU); g.fill(); g.stroke(); g.restore();
        return;
      }
      g.save(); g.setLineDash([2.5, 2.5]); g.strokeStyle = 'rgba(184,157,92,0.9)'; g.lineWidth = 1.2; g.beginPath(); g.arc(X, Y, 7.5, 0, TAU); g.stroke(); g.restore();
      const dt = (s.t - ww.melt) / 20;
      if (dt < 3) {   // とけたしずくが棒をつたって落ちる
        const dy = Math.min(1, dt / 0.8) * (rh + 6) + Math.max(0, dt - 0.8) * Math.max(0, dt - 0.8) * 30, al = clamp(1 - (dt - 1.6) / 1.4, 0, 1);
        g.save(); g.globalAlpha = al; g.fillStyle = '#f2e2b0'; g.strokeStyle = '#b89d5c'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(X, Y + dy - 9); g.quadraticCurveTo(X + 6, Y + dy, X, Y + dy + 5); g.quadraticCurveTo(X - 6, Y + dy, X, Y + dy - 9); g.fill(); g.stroke(); g.restore();
      }
    });
  });
  /* 目盛りと色の目安 */
  const yb = bot + rh + 34; D.line(g, x0, yb, x1, yb, C('ink-2'), 1);
  for (let k = 0; k <= 4; k++) { const x = x0 + w * k / 4; D.line(g, x, yb, x, yb + 6, C('ink-2')); D.text(g, `${k * 5} cm`, x, yb + 19, { size: 10.5, align: 'center', color: C('ink-2') }); }
  const lw = narrow ? 120 : Math.min(110, W - x1 - 50), lx = narrow ? x0 : x1 + 22, ly = narrow ? bot + rh + 76 : bot + rh + 30;
  { const qx = x0 + (narrow ? 34 : 64), ly = 22; g.save(); const wg = g.createRadialGradient(qx - 2, ly - 3, 1, qx, ly, 7); wg.addColorStop(0, '#fffdf2'); wg.addColorStop(1, '#e8d49a'); g.fillStyle = wg; g.strokeStyle = '#b89d5c'; g.beginPath(); g.arc(qx, ly, 6.5, 0, TAU); g.fill(); g.stroke(); g.restore();
    D.text(g, narrow ? 'ろう（55 ℃）' : 'ろう：55 ℃ をこえるととけて落ちる', qx + 12, ly + 4, { size: 11.5, weight: 700, color: C('ink-2') }); }
  for (let k = 0; k < 40; k++) D.rect(g, lx + lw * k / 40, ly - 5, lw / 40 + 0.6, 8, kTemp(20 + (Tmax - 20) * k / 39, 20, Tmax));
  D.text(g, '20 ℃', lx, ly + 20, { size: 10.5, color: C('ink-2') }); D.text(g, `${Tmax} ℃`, lx + lw, ly + 20, { size: 10.5, align: 'right', color: C('ink-2') });
}
function htConv(g, s, p, st) {
  const W = st.w, Hh = st.h;
  const bw = Math.min(W - (W < 600 ? 50 : 200), 680), bh = Math.min(Hh - 170, bw * 0.62), bx = (W - bw) / 2, by = Math.max(74, (Hh - bh - 96) / 2 + 30);
  /* 台（三脚と金網） */
  const B0 = { bot: by + bh + 10 };
  D.rect(g, bx + bw * 0.05, B0.bot + 4, bw * 0.9, 5, '#6b737b');
  for (let x = bx + bw * 0.05; x < bx + bw * 0.95; x += 8) D.line(g, x, B0.bot + 4, x + 4, B0.bot + 9, 'rgba(255,255,255,0.4)', 1);
  D.line(g, bx + bw * 0.08, B0.bot + 9, bx + bw * 0.02, Hh - 10, '#59636c', 4); D.line(g, bx + bw * 0.92, B0.bot + 9, bx + bw * 0.98, Hh - 10, '#59636c', 4);
  const B = drawBeaker(g, bx + bw / 2, by, bw, bh + 10);
  const l = B.l + 4, r = B.r - 4, t = by + 18, b = B.bot - 4, iw = r - l, ih = b - t;
  const { NX, NY, T } = s, cw = iw / NX, chh = ih / NY;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const v = T[j * NX + i]; g.fillStyle = rgba(kTemp(v, 20, 70), 0.72); g.fillRect(l + i * cw, b - (j + 1) * chh, cw + 0.6, chh + 0.6); }
  D.line(g, l, t, r, t, 'rgba(255,255,255,0.8)', 2);
  for (const q of s.ps) D.circle(g, l + q.x * iw, b - q.y * ih, 2.4, '#7a5a2e');
  if (s.A > 0.2) { const a = rgba('#ffffff', 0.85); D.arrow(g, l + iw * 0.12, b - ih * 0.3, l + iw * 0.12, b - ih * 0.7, a, 3, 10); D.arrow(g, l + iw * 0.3, t + ih * 0.13, l + iw * 0.7, t + ih * 0.13, a, 3, 10); D.arrow(g, r - iw * 0.12, b - ih * 0.7, r - iw * 0.12, b - ih * 0.3, a, 3, 10); D.arrow(g, l + iw * 0.7, b - ih * 0.12, l + iw * 0.3, b - ih * 0.12, a, 3, 10); }
  drawBeakerShine(g, B);
  /* デジタル温度計のセンサー 2 本（水面近くと底の近く） */
  for (const [k, yb, Tv] of [[0, t + ih * 0.12, s.Ttop], [1, b - ih * 0.1, s.Tbot]]) {
    const x = r - iw * (k ? (W < 600 ? 0.13 : 0.16) : (W < 600 ? 0.52 : 0.3)), dy = by - 52;
    kMetal(g, x - 2.5, dy + 30, 5, yb - dy - 30, '#b4bdc5', { vert: true, r: 2 }); D.circle(g, x, yb, 4, '#59636c');
    kDigital(g, x - 34, dy, 68, 30, `${fmtFix(Tv, 1)}`, { color: '#ffb36b' });
    D.text(g, k ? '底' : '上', x - 40, dy + 20, { size: 11, weight: 800, align: 'right', color: C('ink-2') });
  }
  /* 熱源 */
  if (p.pos === 'bottom') { kGlow(g, l + iw * 0.1, B.bot + 6, 40, '#ff7a2f', 0.5); htBurner(g, l + iw * 0.1, B.bot + 8, s.t, 0.8); }
  else { const hx = l + iw * 0.48, hy = t + ih * 0.1; D.line(g, hx, by - 40, hx, hy, '#3a4148', 2.4); kMetal(g, hx - iw * 0.12, hy - 5, iw * 0.24, 10, '#c2410c', { vert: false, r: 4 }); kGlow(g, hx, hy, 36, '#ff7a2f', 0.6); }
}
function htRad(g, s, p, st) {
  const W = st.w, Hh = st.h, narrow = W < 600, VW = narrow ? 420 : 760, VH = narrow ? 520 : 470, S = Math.min(W / VW, Hh / VH), ink = C('ink');
  const tr = performance.now() / 1000;
  g.save(); g.translate((W - VW * S) / 2, (Hh - VH * S) / 2); g.scale(S, S);
  /* 中央に赤外線電球、左右の同じ距離に黒い缶と銀色の缶 */
  const cx = VW / 2, ly = VH * 0.36, floor = VH - 78, minO = 86, maxO = VW / 2 - (narrow ? 52 : 120), off = minO + (maxO - minO) * (p.dist - 10) / 40, canW = narrow ? 64 : 96, canH = narrow ? 84 : 116;
  kFloor(g, 10, floor, VW - 10);
  /* 電球のスタンド */
  kMetal(g, cx - 4, ly + 34, 8, floor - ly - 40, '#6b737b', { vert: true, r: 0 }); kBox(g, cx - 36, floor - 10, 72, 10, '#4a525b', { r: 4 });
  const glow = Math.sqrt(p.P / 150);
  kGlow(g, cx, ly, 70 * glow, '#ff6a2a', 0.5);
  kMetal(g, cx - 12, ly + 18, 24, 18, '#b4bdc5', { r: 3 });
  g.save(); const bg = g.createRadialGradient(cx - 6, ly - 6, 2, cx, ly, 26); bg.addColorStop(0, '#fff3d6'); bg.addColorStop(0.45, '#ff9c4a'); bg.addColorStop(1, '#c2410c'); g.fillStyle = bg; g.beginPath(); g.arc(cx, ly, 24, 0, TAU); g.fill(); g.strokeStyle = 'rgba(120,40,10,0.6)'; g.lineWidth = 1.2; g.stroke(); g.restore();
  nvChip(g, cx, ly - 46, `赤外線電球 ${p.P} W`, '#c2410c', { size: 11.5, align: 'center' });
  const cans = [{ dir: -1, abs: true, T: s.Tb, name: '黒い缶' }, { dir: 1, abs: false, T: s.Tw, name: '銀色の缶' }];
  for (const c of cans) {
    const ccx = cx + c.dir * off, top = floor - canH, face = ccx - c.dir * canW / 2, cyc = top + canH * 0.45;
    /* 赤外線（電球から缶へ進む波） */
    for (let k = 0; k < 4; k++) {
      const y0 = ly + (k - 1.5) * 10, y1 = cyc + (k - 1.5) * canH * 0.2, x0 = cx + c.dir * 30, x1 = face - c.dir * 4;
      g.save(); g.strokeStyle = rgba('#e8590c', 0.3 + 0.2 * Math.min(1.6, glow)); g.lineWidth = 1.8; g.beginPath();
      for (let u = 0; u <= 1; u += 0.01) { const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u + Math.sin(u * 50 - tr * 9) * 4; u ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke(); g.restore();
      const ux = x1 - x0, uy = y1 - y0, ul = Math.hypot(ux, uy); D.arrow(g, x1 - ux / ul * 10, y1 - uy / ul * 10, x1, y1, rgba('#e8590c', 0.75), 1.8, 7);
      if (!c.abs) {   // 缶の側面（たての面）で鏡のように反射：横向きの成分だけ逆になる
        const rl = Math.min(80, (floor - y1) / Math.max(0.2, uy / ul) - 4), rx1 = x1 - ux / ul * rl, ry1 = y1 + uy / ul * rl;
        g.save(); g.strokeStyle = rgba('#e8590c', 0.35); g.lineWidth = 1.5; g.beginPath(); for (let u = 0; u <= 1; u += 0.02) { const x = x1 + (rx1 - x1) * u, y = y1 + (ry1 - y1) * u + Math.sin(u * 22 - tr * 9) * 3; u ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.restore();
        const vx = rx1 - x1, vy = ry1 - y1, vl = Math.hypot(vx, vy); D.arrow(g, rx1 - vx / vl * 9, ry1 - vy / vl * 9, rx1, ry1, rgba('#e8590c', 0.45), 1.5, 6);
      }
    }
    /* 缶（黒い缶はあたたまると赤くゆらめく） */
    const warm = clamp((c.T - 20) / 30, 0, 1);
    if (c.abs && warm > 0.05) kGlow(g, ccx, cyc, canW * 0.9, '#ff5a1f', 0.35 * warm);
    g.save(); g.shadowColor = 'rgba(0,0,0,0.25)'; g.shadowBlur = 10; g.shadowOffsetY = 4; const gr = g.createLinearGradient(ccx - canW / 2, 0, ccx + canW / 2, 0);
    if (c.abs) { gr.addColorStop(0, '#111315'); gr.addColorStop(0.35, '#4a4e54'); gr.addColorStop(0.5, '#2a2d31'); gr.addColorStop(1, '#0c0d0f'); }
    else { gr.addColorStop(0, '#8d969e'); gr.addColorStop(0.3, '#ffffff'); gr.addColorStop(0.55, '#c9d0d6'); gr.addColorStop(0.8, '#eef1f4'); gr.addColorStop(1, '#7d868e'); }
    const tx = ccx + c.dir * 10;
    drawThermometer(g, tx, top - 118, top - 4, c.T, 20, 45, '', { inset: true });
    g.fillStyle = gr; rrPath(g, ccx - canW / 2, top, canW, canH, 8); g.fill(); g.restore();
    g.save(); rrPath(g, ccx - canW / 2, top, canW, canH, 8); g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1.2; g.stroke();
    g.fillStyle = c.abs ? '#3a3e44' : '#dfe4e8'; g.beginPath(); g.ellipse(ccx, top, canW / 2, 7, 0, 0, TAU); g.fill(); g.stroke(); g.restore();
    /* 温度計はふたの穴からゴム栓で差しこみ、球部は缶の中 */
    g.save(); g.fillStyle = '#7a4a2a'; g.beginPath(); g.moveTo(tx - 9, top - 9); g.lineTo(tx + 9, top - 9); g.lineTo(tx + 7, top + 2); g.lineTo(tx - 7, top + 2); g.closePath(); g.fill(); g.restore();
    nvChip(g, ccx, floor + 18, c.name, c.abs ? '#2b2f33' : '#7d868e', { size: 12, align: 'center', color: ink });
    D.text(g, `${fmtFix(c.T, 1)} ℃`, tx, top - 130, { size: narrow ? 15 : 18, weight: 800, align: 'center', color: c.abs ? '#c2410c' : C('ink-2') });
    D.text(g, c.abs ? '赤外線を吸収する' : '赤外線を反射する', ccx, floor + 46, { size: 11, weight: 700, align: 'center', color: c.abs ? '#c2410c' : C('ink-2') });
    /* 距離 */
    const dyL = floor + 66; if (!narrow) { D.arrow(g, cx, dyL, ccx, dyL, rgba(C('ink-2'), 0.6), 1.2, 6); D.text(g, `${p.dist} cm`, (cx + ccx) / 2, dyL - 6, { size: 11, align: 'center', color: C('ink-2') }); }
  }
  g.restore();
}

