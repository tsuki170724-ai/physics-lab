'use strict';
/* ============================================================
   電気と磁気
   ============================================================ */
const KC = 8.988e9, EPS0 = 8.854e-12, MU0 = 4e-7 * Math.PI, QE = 1.602e-19, ME = 9.109e-31, MP = 1.673e-27;

/* ----- 回路記号（E-07・E-09・E-11・回路ラボで共通） -----
   (x1,y1)→(x2,y2) の線分の上に記号を描く。o.I は流れる電流（光り方・向きの表示に使う）。 */
function ckSym(g, type, x1, y1, x2, y2, o = {}) {
  const L = Math.hypot(x2 - x1, y2 - y1); if (L < 4) return;
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const ink = o.color || C('ink'), lw = o.w || 2, mid = L / 2;
  const sz = o.size || Math.min(18, L * 0.32);
  g.save(); g.translate(x1, y1); g.rotate(ang); g.lineCap = 'round'; g.lineJoin = 'round';
  const lead = (a, b) => D.line(g, a, 0, b, 0, ink, lw);
  const upright = (fn, x, y) => { g.save(); g.translate(x, y); g.rotate(-ang); fn(); g.restore(); };
  const glow = (x, rad, col, k) => { if (k <= 0.02) return; const gr = g.createRadialGradient(x, 0, 1, x, 0, rad); gr.addColorStop(0, rgba(col, 0.9 * Math.min(1, k))); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.beginPath(); g.arc(x, 0, rad, 0, TAU); g.fill(); };
  switch (type) {
    case 'wire': lead(0, L); break;
    case 'res': case 'varres': case 'heater': {
      const hw = sz, hh = sz * 0.36;
      lead(0, mid - hw); lead(mid + hw, L);
      D.rect(g, mid - hw, -hh, 2 * hw, 2 * hh, o.fill || C('field'), ink, 1.8);
      if (type === 'varres') D.arrow(g, mid - hw * 0.9, hh * 1.9, mid + hw * 1.0, -hh * 2.1, ink, 1.4, 7);
      if (type === 'heater' && o.heat > 0.02) { g.fillStyle = rgba('#ff5a1f', clamp(o.heat, 0, 1) * 0.55); g.fillRect(mid - hw + 1.5, -hh + 1.5, 2 * hw - 3, 2 * hh - 3); }
      break;
    }
    case 'bulb': {
      const r = sz * 0.62, k = o.glow || 0;
      glow(mid, r * 3.4, '#ffd34d', k);
      lead(0, mid - r); lead(mid + r, L);
      D.circle(g, mid, 0, r, k > 0.05 ? rgba('#ffe48a', 0.35 + 0.5 * Math.min(1, k)) : C('field'), ink, 1.8);
      const q = r * 0.68; D.line(g, mid - q, -q, mid + q, q, ink, 1.5); D.line(g, mid - q, q, mid + q, -q, ink, 1.5);
      break;
    }
    case 'diode': case 'led': case 'zener': {
      // 向き：o.dir = 1 で x1→x2 が順方向（三角形の頂点が x2 側）
      const d = o.dir || 1, w = sz * 0.62, hgt = sz * 0.62;
      if (type === 'led') glow(mid, sz * 2.6, o.ledColor || '#ff3b30', o.glow || 0);
      lead(0, mid - w); lead(mid + w, L);
      g.save(); if (d < 0) { g.translate(L, 0); g.scale(-1, 1); }
      g.beginPath(); g.moveTo(mid - w, -hgt); g.lineTo(mid - w, hgt); g.lineTo(mid + w * 0.7, 0); g.closePath();
      g.fillStyle = type === 'led' ? (o.glow > 0.05 ? o.ledColor || '#ff3b30' : rgba(o.ledColor || '#ff3b30', 0.25)) : ink; g.fill();
      g.strokeStyle = ink; g.lineWidth = 1.6; g.stroke();
      D.line(g, mid - w, 0, mid + w, 0, ink, lw);
      D.line(g, mid + w * 0.7, -hgt, mid + w * 0.7, hgt, ink, 2.2);
      if (type === 'zener') { D.line(g, mid + w * 0.7, -hgt, mid + w * 0.35, -hgt - 4, ink, 2); D.line(g, mid + w * 0.7, hgt, mid + w * 1.05, hgt + 4, ink, 2); }
      if (type === 'led') for (const dx of [-2, 5]) D.arrow(g, mid + dx, -hgt - 3, mid + dx + 7, -hgt - 11, ink, 1.2, 5);
      g.restore();
      break;
    }
    case 'cap': {
      const gap = sz * 0.26, hh = sz * 0.8;
      lead(0, mid - gap); lead(mid + gap, L);
      D.line(g, mid - gap, -hh, mid - gap, hh, ink, 2.4); D.line(g, mid + gap, -hh, mid + gap, hh, ink, 2.4);
      if (o.charge) { const q = clamp(o.charge, -1, 1); upright(() => { D.text(g, q > 0 ? '+' : '−', 0, 0, { size: 11, weight: 700, align: 'center', base: 'middle', color: C(q > 0 ? 'q-pos' : 'q-neg') }); }, mid - gap - 7, -hh + 2); upright(() => { D.text(g, q > 0 ? '−' : '+', 0, 0, { size: 11, weight: 700, align: 'center', base: 'middle', color: C(q > 0 ? 'q-neg' : 'q-pos') }); }, mid + gap + 7, -hh + 2); }
      break;
    }
    case 'coil': {
      const n = 4, hw = sz * 1.05, rr = hw / n;
      lead(0, mid - hw); lead(mid + hw, L);
      g.strokeStyle = ink; g.lineWidth = 1.9; g.beginPath();
      for (let k = 0; k < n; k++) g.arc(mid - hw + rr * (2 * k + 1), 0, rr, Math.PI, 0, false);
      g.stroke();
      break;
    }
    case 'ac': case 'motor': case 'am': case 'vm': case 'galv': {
      const r = sz * 0.72;
      lead(0, mid - r); lead(mid + r, L);
      D.circle(g, mid, 0, r, C('field'), ink, 1.8);
      if (type === 'ac') { g.strokeStyle = ink; g.lineWidth = 1.7; g.beginPath(); for (let i = 0; i <= 24; i++) { const u = -r * 0.6 + r * 1.2 * i / 24; const v = -r * 0.36 * Math.sin(Math.PI * 2 * i / 24); i ? g.lineTo(mid + u, v) : g.moveTo(mid + u, v); } g.stroke(); }
      else upright(() => {
        if (type === 'motor') { g.save(); g.rotate(o.spin || 0); for (let k = 0; k < 3; k++) { g.rotate(TAU / 3); D.line(g, 0, 0, 0, -r * 0.62, ink, 1.6); } g.restore(); D.text(g, 'M', 0, 1, { size: r * 0.9, weight: 700, align: 'center', base: 'middle', color: C('ink-2') }); }
        else if (type === 'galv') { D.text(g, 'G', 0, 1, { size: r * 0.95, weight: 700, align: 'center', base: 'middle' }); }
        else D.text(g, type === 'am' ? 'A' : 'V', 0, 1, { size: r * 0.95, weight: 700, align: 'center', base: 'middle' });
      }, mid, 0);
      break;
    }
    case 'bat': case 'dc': {
      const d = o.dir || 1, gp = 4.5;
      const xp = d > 0 ? mid + gp : mid - gp, xm = d > 0 ? mid - gp : mid + gp;
      lead(0, Math.min(xp, xm)); lead(Math.max(xp, xm), L);
      D.line(g, xp, -sz * 0.78, xp, sz * 0.78, ink, 1.8); D.line(g, xm, -sz * 0.4, xm, sz * 0.4, ink, 4.5);
      upright(() => D.text(g, '+', 0, 0, { size: 12, weight: 700, align: 'center', base: 'middle', color: C('q-pos') }), xp + (d > 0 ? 8 : -8), -sz * 0.78);
      break;
    }
    case 'sw': {
      const hw = sz * 0.9;
      lead(0, mid - hw); lead(mid + hw, L);
      D.circle(g, mid - hw, 0, 3, C('sheet'), ink, 1.5); D.circle(g, mid + hw, 0, 3, C('sheet'), ink, 1.5);
      const a = o.on ? 0 : -0.55;
      D.line(g, mid - hw, 0, mid - hw + 2 * hw * Math.cos(a), 2 * hw * Math.sin(a), ink, 2.2);
      break;
    }
    case 'fuse': {
      const hw = sz, hh = sz * 0.32;
      lead(0, mid - hw); lead(mid + hw, L);
      D.rect(g, mid - hw, -hh, 2 * hw, 2 * hh, C('field'), ink, 1.6);
      if (o.blown) { D.line(g, mid - hw, 0, mid - 3, -2, ink, 1.4); D.line(g, mid + 3, 2, mid + hw, 0, ink, 1.4); }
      else D.line(g, mid - hw, 0, mid + hw, 0, ink, 1.4);
      break;
    }
    default: lead(0, L);
  }
  g.restore();
}
/* 導線の上を流れる電流を、動く点で表す（phase は流れた量に比例して増やしておく） */
function ckDots(g, pts, phase, color, gapPx = 16, skip) {
  let acc = 0; const segs = [];
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push([pts[i - 1], pts[i], acc, l]); acc += l; }
  if (acc < 1) return;
  const off = ((phase % gapPx) + gapPx) % gapPx;
  g.fillStyle = color || C('q-heat');
  for (let d = off; d < acc; d += gapPx) {
    const sg = segs.find(q => d >= q[2] && d <= q[2] + q[3]); if (!sg) continue;
    const u = (d - sg[2]) / (sg[3] || 1), x = sg[0][0] + (sg[1][0] - sg[0][0]) * u, y = sg[0][1] + (sg[1][1] - sg[0][1]) * u;
    if (skip && skip(x, y)) continue;
    g.beginPath(); g.arc(x, y, 2.3, 0, TAU); g.fill();
  }
}

/* ---------- E-01 電場と電位 ---------- */
defineSim({
  id: 'E-01', title: '電場と電位',
  lead: '電荷はドラッグで動かせます。クリックで選ぶと電気量を変えられ、ダブルクリックで取り除けます。試験電荷（＋1 nC）を置いた点の電場と電位を読み取れます。',
  speeds: [1], tools: ['ruler'],
  params: [
    { key: 'q', label: '選んだ電荷の電気量', sym: 'Q', unit: 'nC', min: -5, max: 5, step: 0.1, value: 2 },
    { key: 'lines', label: '電気力線', type: 'check', value: true, group: '表示', color: 'ink' },
    { key: 'equi', label: '等電位線', type: 'check', value: true, group: '表示', color: 'q-pot', dash: true },
    { key: 'dV', label: '等電位線の間隔', sym: 'ΔV', unit: 'V', min: 5, max: 50, step: 5, value: 20, group: '表示', show: p => p.equi },
    { key: 'shade', label: '電位の高低を色で表す', type: 'check', value: false, group: '表示' },
    { key: 'arrows', label: '電場の向き（格子）', type: 'check', value: false, group: '表示', color: 'q-force' },
  ],
  actions: [
    { label: '＋の電荷を置く', run: (s, p, r) => addCharge(s, r, 1) },
    { label: '−の電荷を置く', run: (s, p, r) => addCharge(s, r, -1) },
  ],
  columns: [
    { key: 'r', label: '電荷からの距離', sym: 'r', unit: 'm', get: s => nearest(s).d, sig: 3 },
    { key: 'E', label: '電場の強さ', sym: 'E', unit: 'N/C', get: s => fieldAt(s, s.probe.x, s.probe.y).E, sig: 3 },
    { key: 'V', label: '電位', sym: 'V', unit: 'V', get: s => fieldAt(s, s.probe.x, s.probe.y).V, sig: 3 },
    { key: 'ir2', label: '1/r²', sym: '1/r^2', unit: 'm⁻²', get: s => 1 / sq(nearest(s).d), sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'ir2', y: 'E', fit: 'prop' } },
  init(p) {
    if (p.single) return { ch: [{ x: -0.7, y: 0, q: 2 }], sel: 0, probe: { x: 0, y: 0 }, sig: '', drag: null };
    return { ch: [{ x: -0.45, y: 0, q: 2 }, { x: 0.45, y: 0, q: -2 }], sel: 0, probe: { x: 0, y: 0.45 }, sig: '', drag: null };
  },
  update() {},
  draw(g, s, p, st) {
    st.fit(-1.25, 1.25, -0.8, 0.8, { l: 8, r: 8, t: 8, b: 8 });
    st.paper(); st.cellNote();
    const sig = s.ch.map(c => `${c.x.toFixed(4)},${c.y.toFixed(4)},${c.q}`).join(';') + `|${st.w}x${st.h}|${p.dV}|${Theme.version}`;
    if (sig !== s.sig) { s.sig = sig; computeField(s, p, st); }
    if (p.shade && s.shadeCv) { g.save(); g.globalAlpha = 0.55; g.imageSmoothingEnabled = true; g.drawImage(s.shadeCv, 0, 0, st.w, st.h); g.restore(); }
    if (p.equi && s.contours) { g.save(); g.strokeStyle = C('q-pot'); g.lineWidth = 1.1; g.setLineDash([4, 3]); for (const seg of s.contours) { g.beginPath(); g.moveTo(seg[0], seg[1]); g.lineTo(seg[2], seg[3]); g.stroke(); } g.restore(); }
    if (p.lines && s.flines) {
      g.save(); g.strokeStyle = rgba(C('ink'), 0.75); g.lineWidth = 1.1;
      for (const ln of s.flines) {
        g.beginPath(); ln.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke();
        if (ln.length > 20) { const k = Math.floor(ln.length / 2), a = ln[k - 1], b = ln[k]; D.arrow(g, a[0], a[1], b[0] + (b[0] - a[0]) * 2, b[1] + (b[1] - a[1]) * 2, rgba(C('ink'), 0.75), 1, 7); }
      }
      g.restore();
    }
    if (p.arrows) {
      const stp = 0.15;
      for (let x = -1.2; x <= 1.21; x += stp) for (let y = -0.75; y <= 0.76; y += stp) {
        const f = fieldAt(s, x, y); if (!Number.isFinite(f.E) || f.E === 0) continue;
        const L = clamp(Math.log10(f.E + 1) * 6, 2, 16);
        D.arrow(g, st.X(x), st.Y(y), st.X(x) + f.ex / f.E * L, st.Y(y) - f.ey / f.E * L, rgba(C('q-force'), 0.7), 1, 5);
      }
    }
    s.ch.forEach((c, i) => {
      const col = c.q >= 0 ? C('q-pos') : C('q-neg'), r = 9 + 2.5 * Math.min(4, Math.abs(c.q));
      D.circle(g, st.X(c.x), st.Y(c.y), r, col, i === s.sel ? C('ink') : C('sheet'), i === s.sel ? 2.5 : 1.5);
      D.text(g, c.q >= 0 ? '+' : '−', st.X(c.x), st.Y(c.y) + 1, { size: 16, weight: 700, align: 'center', base: 'middle', color: '#ffffff' });
      D.text(g, `${fmt(c.q, 2)} nC`, st.X(c.x), st.Y(c.y) + r + 13, { size: 11, align: 'center', color: C('ink-2'), bg: rgba(C('sheet'), 0.8) });
    });
    const f = fieldAt(s, s.probe.x, s.probe.y), px = st.X(s.probe.x), py = st.Y(s.probe.y);
    if (Number.isFinite(f.E) && f.E > 0) { const L = clamp(28 * Math.sqrt(f.E / 50), 6, 130); D.arrow(g, px, py, px + f.ex / f.E * L, py - f.ey / f.E * L, C('q-force'), 2.4); }
    D.circle(g, px, py, 6, C('sheet'), C('q-pos'), 2);
    D.text(g, '試験電荷', px + 9, py - 8, { size: 11, color: C('ink-2'), bg: rgba(C('sheet'), 0.8) });
  },
  pointer: {
    hover(s, p, w, r) { return hitCharge(s, w, r) >= 0 || hitProbe(s, w, r) ? 'grab' : ''; },
    down(s, p, w, r) {
      const i = hitCharge(s, w, r);
      if (hitProbe(s, w, r)) { s.drag = 'probe'; return true; }
      if (i >= 0) { s.drag = i; s.sel = i; r.setParamValue('q', s.ch[i].q); return true; }
      return false;
    },
    move(s, p, w) {
      const x = clamp(w.x, -1.2, 1.2), y = clamp(w.y, -0.76, 0.76);
      if (s.drag === 'probe') { s.probe.x = x; s.probe.y = y; } else if (typeof s.drag === 'number') { s.ch[s.drag].x = x; s.ch[s.drag].y = y; }
    },
    up(s) { s.drag = null; },
    dbl(s, p, w, r) { const i = hitCharge(s, w, r); if (i >= 0) { s.ch.splice(i, 1); s.sel = Math.min(s.sel, s.ch.length - 1); } },
  },
  onParam(key, s, p) { if (key === 'q' && s.ch[s.sel]) { s.ch[s.sel].q = Math.abs(p.q) < 0.05 ? (p.q < 0 ? -0.1 : 0.1) : p.q; } },
  readouts(s) {
    const f = fieldAt(s, s.probe.x, s.probe.y), n = nearest(s);
    return [
      { label: '試験電荷の位置の電場の強さ', sym: 'E', v: f.E, unit: 'N/C', sig: 3 },
      { label: '電場の向き（右向きから反時計回り）', v: Math.atan2(f.ey, f.ex) / DEG, unit: '°', digits: 0 },
      { label: '電位（無限遠を 0 とする）', sym: 'V', v: f.V, unit: 'V', sig: 3 },
      { label: '＋1 nC が受ける力', sym: 'F', v: f.E * 1e-9, unit: 'N', sig: 3 },
      { label: 'いちばん近い電荷からの距離', sym: 'r', v: n.d, unit: 'm', digits: 3 },
    ];
  },
  series: [],
});
function addCharge(s, r, sign) {
  if (s.ch.length >= 8) return;
  const x = (Math.random() - 0.5) * 1.2, y = (Math.random() - 0.5) * 0.8;
  s.ch.push({ x, y, q: sign * 1 }); s.sel = s.ch.length - 1; r.setParamValue('q', sign * 1);
}
function hitCharge(s, w, r) { for (let i = s.ch.length - 1; i >= 0; i--) if (Math.hypot(w.px - r.stage.X(s.ch[i].x), w.py - r.stage.Y(s.ch[i].y)) < 16) return i; return -1; }
function hitProbe(s, w, r) { return Math.hypot(w.px - r.stage.X(s.probe.x), w.py - r.stage.Y(s.probe.y)) < 12; }
function nearest(s) { let d = Infinity; for (const c of s.ch) d = Math.min(d, Math.hypot(s.probe.x - c.x, s.probe.y - c.y)); return { d }; }
function fieldAt(s, x, y) {
  let ex = 0, ey = 0, V = 0;
  for (const c of s.ch) {
    const dx = x - c.x, dy = y - c.y, r2 = dx * dx + dy * dy, r = Math.sqrt(r2);
    if (r < 1e-4) return { ex: NaN, ey: NaN, E: NaN, V: NaN };
    const k = KC * c.q * 1e-9;
    ex += k * dx / (r2 * r); ey += k * dy / (r2 * r); V += k / r;
  }
  return { ex, ey, E: Math.hypot(ex, ey), V };
}
function computeField(s, p, st) {
  const lines = [];
  const pos = s.ch.filter(c => c.q > 0), neg = s.ch.filter(c => c.q < 0);
  const starts = pos.length ? pos : neg, dir = pos.length ? 1 : -1;
  for (const c of starts) {
    const n = Math.max(4, Math.round(6 * Math.abs(c.q)));
    for (let k = 0; k < n; k++) {
      const a = TAU * (k + 0.5) / n;
      let x = c.x + 0.04 * Math.cos(a), y = c.y + 0.04 * Math.sin(a);
      const ln = [[st.X(x), st.Y(y)]];
      for (let i = 0; i < 700; i++) {
        const f1 = fieldAt(s, x, y); if (!Number.isFinite(f1.E) || f1.E === 0) break;
        const h = 0.008;
        const mx = x + dir * h / 2 * f1.ex / f1.E, my = y + dir * h / 2 * f1.ey / f1.E;
        const f2 = fieldAt(s, mx, my); if (!Number.isFinite(f2.E) || f2.E === 0) break;
        x += dir * h * f2.ex / f2.E; y += dir * h * f2.ey / f2.E;
        ln.push([st.X(x), st.Y(y)]);
        if (x < -1.4 || x > 1.4 || y < -0.95 || y > 0.95) break;
        let hit = false; for (const o of s.ch) if (o !== c && Math.hypot(x - o.x, y - o.y) < 0.03) hit = true;
        if (hit) break;
      }
      lines.push(ln);
    }
  }
  s.flines = lines;
  const nx = 150, ny = 96, grid = new Float32Array(nx * ny);
  const x0 = st.wx(0), x1 = st.wx(st.w), y0 = st.wy(0), y1 = st.wy(st.h);
  let vmax = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + (x1 - x0) * i / (nx - 1), y = y0 + (y1 - y0) * j / (ny - 1);
    let V = 0; for (const c of s.ch) V += KC * c.q * 1e-9 / Math.max(0.02, Math.hypot(x - c.x, y - c.y));
    grid[j * nx + i] = V; vmax = Math.max(vmax, Math.abs(V));
  }
  const segs = [], sx = st.w / (nx - 1), sy = st.h / (ny - 1);
  const dV = p.dV;
  for (let lv = -Math.floor(800 / dV) * dV; lv <= 800; lv += dV) {
    if (Math.abs(lv) < 1e-9) continue;
    contour(grid, nx, ny, lv, (a, b, c, d) => segs.push([a * sx, b * sy, c * sx, d * sy]));
  }
  s.contours = segs;
  if (!s.shadeCv) s.shadeCv = document.createElement('canvas');
  s.shadeCv.width = nx; s.shadeCv.height = ny;
  const cx = s.shadeCv.getContext('2d'), img = cx.createImageData(nx, ny);
  const hp = parseColor(C('q-pos')), hn = parseColor(C('q-neg')), bg = parseColor(C('sheet'));
  for (let k = 0; k < nx * ny; k++) {
    const t = clamp(grid[k] / 120, -1, 1), c = t > 0 ? hp : hn, u = Math.pow(Math.abs(t), 0.6);
    img.data[k * 4] = lerp(bg[0], c[0], u); img.data[k * 4 + 1] = lerp(bg[1], c[1], u); img.data[k * 4 + 2] = lerp(bg[2], c[2], u); img.data[k * 4 + 3] = 255;
  }
  cx.putImageData(img, 0, 0);
}
function parseColor(c) { if (c && c[0] === '#') { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; } return [128, 128, 128]; }

/* ---------- E-02 コンデンサー ---------- */
const DIELECTRIC = [{ label: '空気（比誘電率 1.0）', value: 1.0 }, { label: '紙（2.0）', value: 2.0 }, { label: 'ガラス（5.0）', value: 5.0 }, { label: '雲母（7.0）', value: 7.0 }];
defineSim({
  id: 'E-02', title: 'コンデンサー',
  lead: '平行板コンデンサーの極板の面積・間隔を変え、電池につないで充電します。スイッチを開いてから間隔を変えると、電気量は変わらず電圧が変わります。',
  timeUnit: 'μs', timeScale: p => clamp(2.5 * capTau(p) * 1e6, 20, 1e6), dt: p => capTau(p) * 1e6 / 200, clockDigits: 0, speeds: [0.25, 0.5, 1, 2],
  params: [
    { key: 'sw', label: 'スイッチ', type: 'seg', value: 'charge', options: [{ label: '電池側（充電）', value: 'charge' }, { label: '開く', value: 'open' }, { label: '抵抗側（放電）', value: 'dis' }] },
    { key: 'S', label: '極板の面積', sym: 'S', unit: 'cm²', min: 20, max: 400, step: 10, value: 100 },
    { key: 'd', label: '極板の間隔', sym: 'd', unit: 'mm', min: 0.5, max: 5, step: 0.1, value: 1 },
    { key: 'er', label: '極板の間の物質', type: 'select', options: DIELECTRIC, value: 1.0 },
    { key: 'E', label: '電池の電圧', sym: 'V_0', unit: 'V', min: 1, max: 12, step: 0.5, value: 6 },
    { key: 'R', label: '抵抗', sym: 'R', unit: 'MΩ', min: 0.2, max: 10, step: 0.1, value: 1 },
    { key: 'flines', label: '極板の間の電気力線', type: 'check', value: true, group: '表示' },
  ],
  graph: { x: 't', y: 'V' },
  init() { return { q: 0, I: 0 }; },
  update(s, p, dt) {
    const Cc = capC(p), tau = p.R * 1e6 * Cc, h = dt * 1e-6;
    const q0 = s.q;
    if (p.sw === 'charge') { const qf = Cc * p.E; s.q = qf + (s.q - qf) * Math.exp(-h / tau); }
    else if (p.sw === 'dis') s.q = s.q * Math.exp(-h / tau);
    s.I = (s.q - q0) / h;
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    /* 狭い画面では全体を縮小して描く */
    const ks = Math.min(1, st.w / 520);
    g.save(); if (ks < 1) g.scale(ks, ks);
    const W = st.w / ks, Hh = st.h / ks, Cc = capC(p), V = s.q / Cc;
    const nb = W < 700;
    const pw = clamp(60 + Math.sqrt(p.S) * 9, 90, Math.min(240, W * 0.36)), cx = Math.max(W * 0.26, pw / 2 + 24), cy = Hh * 0.52;
    const gap = clamp(p.d * 26, 14, 140);
    const top = cy - gap / 2, bot = cy + gap / 2;
    if (p.er > 1) { D.rect(g, cx - pw / 2, top, pw, gap, rgba(C('q-mag'), 0.08 + 0.03 * p.er)); D.text(g, '誘電体', cx + pw / 2 - 4, bot - 4, { size: 10.5, align: 'right', color: C('ink-2') }); }
    D.rect(g, cx - pw / 2, top - 7, pw, 7, C('ink'));
    D.rect(g, cx - pw / 2, bot, pw, 7, C('ink'));
    const nq = Math.round(clamp(Math.abs(s.q) / 1e-9 * 4, 0, 24));
    for (let i = 0; i < nq; i++) {
      const x = cx - pw / 2 + pw * (i + 0.5) / nq;
      D.text(g, s.q >= 0 ? '+' : '−', x, top + 10, { size: 11, weight: 700, align: 'center', color: C(s.q >= 0 ? 'q-pos' : 'q-neg') });
      D.text(g, s.q >= 0 ? '−' : '+', x, bot - 3, { size: 11, weight: 700, align: 'center', color: C(s.q >= 0 ? 'q-neg' : 'q-pos') });
    }
    if (p.flines && nq > 0 && gap > 30) {
      const Ef = Math.abs(V) / (p.d * 1e-3), nl = Math.round(clamp(Ef / 600, 1, 22));
      for (let i = 0; i < nl; i++) { const x = cx - pw / 2 + pw * (i + 0.5) / nl + pw / nl / 4; if (s.q > 0) D.arrow(g, x, top + 14, x, bot - 14, rgba(C('q-force'), 0.7), 1.2, 6); else D.arrow(g, x, bot - 14, x, top + 14, rgba(C('q-force'), 0.7), 1.2, 6); }
    }
    /* 上の極板の中央から導線が上へのびるので、面積の文字は導線より左に書く */
    D.text(g, `面積 S ＝ ${fmt(p.S, 3)} cm²`, cx - 8, top - 16, { size: 12, align: 'right', color: C('ink-2'), bg: rgba(C('sheet'), 0.85) });
    D.text(g, `間隔 d ＝ ${fmt(p.d, 2)} mm`, cx + pw / 2 + 10, cy + 4, { size: 12, color: C('ink-2') });
    D.text(g, `${fmtFix(V, 2)} V`, nb ? cx - 22 : cx - pw / 2 - 14, nb ? bot + 31 : cy + 2, { size: 16, weight: 700, align: nb ? 'left' : 'right', bg: nb ? rgba(C('sheet'), 0.85) : undefined });
    D.text(g, 'コンデンサーの電圧', nb ? cx - 30 : cx - pw / 2 - 14, nb ? bot + 30 : cy + 20, { size: 11, align: 'right', color: C('ink-2') });
    // 回路：上の極板 → 抵抗 → スイッチ（電池側／放電側）、下の極板が共通
    const yT = Math.max(28, top - 70), yB = Math.min(Hh - 28, bot + 70);
    const rx = nb ? Math.max(Math.min(W - 330, cx + pw / 2 + 60), cx + pw / 2 + 40) : Math.min(W - 230, cx + pw / 2 + 120), px = rx + 90, c1 = [px + 70, yT], c2 = [px + 50, yT + 50], bx = px + 140;
    const ink = C('ink');
    g.save(); g.strokeStyle = ink; g.lineWidth = 1.6; g.beginPath();
    g.moveTo(cx, top - 7); g.lineTo(cx, yT); g.lineTo(rx - 24, yT);
    g.moveTo(rx + 24, yT); g.lineTo(px, yT);
    g.moveTo(c1[0], c1[1]); g.lineTo(bx, yT); g.lineTo(bx, (yT + yB) / 2 - 14);
    g.moveTo(bx, (yT + yB) / 2 + 14); g.lineTo(bx, yB);
    g.moveTo(c2[0], c2[1]); g.lineTo(c2[0], yB);
    g.moveTo(cx, bot + 7); g.lineTo(cx, yB); g.lineTo(bx, yB);
    g.stroke(); g.restore();
    D.rect(g, rx - 24, yT - 8, 48, 16, C('field'), ink, 1.6);
    D.text(g, `抵抗 R ＝ ${fmt(p.R, 2)} MΩ`, rx, yT - 14, { size: 11.5, align: 'center', color: C('ink-2') });
    const by = (yT + yB) / 2;
    D.line(g, bx - 16, by - 6, bx + 16, by - 6, ink, 1.8); D.line(g, bx - 9, by + 6, bx + 9, by + 6, ink, 4.5);
    D.text(g, '+', bx + 20, by - 4, { size: 13, weight: 700, color: C('q-pos') });
    D.text(g, `電池 ${fmt(p.E, 3)} V`, nb ? bx + 16 : bx + 26, nb ? by + 30 : by + 10, { size: 11.5, align: nb ? 'right' : 'left', color: C('ink-2') });
    for (const c of [c1, c2]) D.circle(g, c[0], c[1], 3.5, C('sheet'), ink, 1.5);
    D.text(g, '充電', c1[0] + 6, c1[1] - 8, { size: 11, color: C('ink-2') });
    D.text(g, '放電', c2[0] + 8, c2[1] + 4, { size: 11, color: C('ink-2') });
    const tip = p.sw === 'charge' ? c1 : p.sw === 'dis' ? c2 : [px + 52, yT - 40];
    D.line(g, px, yT, tip[0], tip[1], ink, 2.6);
    D.circle(g, px, yT, 4, ink);
    if (Math.abs(s.I) > 1e-9) {
      const dir = s.I > 0 ? 1 : -1;
      D.arrow(g, cx + 6, yT + 30, cx + 6, yT + 30 - dir * 18, C('q-force'), 1.8, 7);
      D.text(g, `電流 ${fmt(Math.abs(s.I) * 1e6, 2)} μA`, cx + 12, yT + 26, { size: 11, color: C('q-force') });
    }
    g.restore();
  },
  readouts(s, p) {
    const Cc = capC(p), V = s.q / Cc;
    return [
      { label: '電気容量', sym: 'C', v: Cc * 1e12, unit: 'pF', sig: 3 },
      { label: '電気量', sym: 'Q', v: s.q * 1e9, unit: 'nC', sig: 3 },
      { label: '電圧', sym: 'V', v: V, unit: 'V', digits: 2 },
      { label: '極板の間の電場', sym: 'E', v: V / (p.d * 1e-3), unit: 'V/m', sig: 3 },
      { label: '電流', sym: 'I', v: s.I * 1e6, unit: 'μA', sig: 3 },
      { label: '静電エネルギー', sym: 'U', v: 0.5 * Cc * V * V * 1e9, unit: 'nJ', sig: 3 },
      { label: '時定数 RC', sym: 'τ', v: capTau(p) * 1e6, unit: 'μs', sig: 3 },
    ];
  },
  series: [
    { key: 'V', label: '電圧', sym: 'V', unit: 'V', get: (s, p) => s.q / capC(p) },
    { key: 'Q', label: '電気量', sym: 'Q', unit: 'nC', get: s => s.q * 1e9 },
    { key: 'I', label: '電流', sym: 'I', unit: 'μA', get: s => s.I * 1e6 },
  ],
});
function capC(p) { return EPS0 * p.er * p.S * 1e-4 / (p.d * 1e-3); }
function capTau(p) { return p.R * 1e6 * capC(p); }

/* ---------- E-06 ローレンツ力と荷電粒子 ---------- */
const PARTICLES = {
  p: { name: '陽子', q: QE, m: MP, vu: 1e5, vlab: '×10⁵ m/s', B: 200, Eu: 1e4, Elab: '×10⁴ V/m', ts: 400, dt: 0.05 },
  a: { name: 'α粒子', q: 2 * QE, m: 6.645e-27, vu: 1e5, vlab: '×10⁵ m/s', B: 400, Eu: 1e4, Elab: '×10⁴ V/m', ts: 400, dt: 0.05 },
  e: { name: '電子', q: -QE, m: ME, vu: 1e6, vlab: '×10⁶ m/s', B: 2, Eu: 1e3, Elab: '×10³ V/m', ts: 40, dt: 0.005 },
};
defineSim({
  id: 'E-06', title: 'ローレンツ力と荷電粒子',
  lead: '紙面に垂直な一様磁場の中に荷電粒子を打ち出します。上下の極板で電場を加え、電場と磁場の力がつりあうと粒子はまっすぐ進みます（速度選別器）。',
  timeUnit: 'ns', timeScale: p => PARTICLES[p.part].ts, dt: p => PARTICLES[p.part].dt, clockDigits: 1, watchDigits: 1,
  params: [
    { key: 'part', label: '粒子', type: 'seg', value: 'p', reset: true, rebuild: true, options: [{ label: '陽子', value: 'p' }, { label: 'α粒子', value: 'a' }, { label: '電子', value: 'e' }] },
    { key: 'v', label: '速さ', sym: 'v', min: 1, max: 20, step: 0.5, value: 10, reset: true, range: p => [1, 20, 0.5, PARTICLES[p.part].vlab] },
    { key: 'ang', label: '打ち出す向き（右向きから）', sym: 'α', unit: '°', min: -60, max: 60, step: 1, value: 0, reset: true },
    { key: 'B', label: '磁束密度（＋は紙面の裏から表へ）', sym: 'B', min: -200, max: 200, step: 1, value: 100, reset: true, range: p => { const m = PARTICLES[p.part].B; return [-m, m, m / 200, 'mT']; } },
    { key: 'E', label: '電場（＋は上向き）', sym: 'E', min: -20, max: 20, step: 0.5, value: 0, reset: true, range: p => [-20, 20, 0.5, PARTICLES[p.part].Elab] },
    { key: 'sv', label: '速度', type: 'check', value: true, group: '表示', color: 'q-vel' },
    { key: 'sf', label: '粒子が受ける力', type: 'check', value: true, group: '表示', color: 'q-force' },
    { key: 'ans', label: '半径 mv／qB の計算値を表示', type: 'check', value: false, group: '表示' },
  ],
  graph: { x: 't', y: 'vy' },
  init(p) {
    const P = PARTICLES[p.part], v = p.v * P.vu, a = p.ang * DEG;
    // 円がまるごと見えるように、回る向きに合わせて打ち出す位置を決める（磁場がないときは左端から）
    const qb = P.q * p.B;
    const x0 = qb === 0 ? 0.03 : 0.3, y0 = qb > 0 ? 0.33 : qb < 0 ? 0.07 : 0.2;
    return { x: x0, y: y0, x0, y0, vx: v * Math.cos(a), vy: v * Math.sin(a), path: [[x0, y0]], out: false, turn: 0, T: NaN, a0: a, lastA: a };
  },
  update(s, p, dt) {
    if (s.out) return 'pause';
    const P = PARTICLES[p.part], h = dt * 1e-9, qm = P.q / P.m, B = p.B * 1e-3, E = p.E * P.Eu;
    const vx1 = s.vx, vy1 = s.vy + qm * E * h / 2;
    const tz = qm * B * h / 2, sz = 2 * tz / (1 + tz * tz);
    const vpx = vx1 + vy1 * tz, vpy = vy1 - vx1 * tz;
    const vx2 = vx1 + vpy * sz, vy2 = vy1 - vpx * sz;
    s.vx = vx2; s.vy = vy2 + qm * E * h / 2;
    s.x += s.vx * h; s.y += s.vy * h;
    const ang = Math.atan2(s.vy, s.vx); let d = ang - s.lastA; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
    s.turn += d; s.lastA = ang;
    if (!Number.isFinite(s.T) && Math.abs(s.turn) >= TAU) s.T = s.t + dt;
    const lp = s.path[s.path.length - 1];
    if (Math.hypot(lp[0] - s.x, lp[1] - s.y) > 0.002 && s.path.length < 8000) s.path.push([s.x, s.y]);
    if (s.x < 0 || s.x > 0.6 || s.y < 0 || s.y > 0.4) { s.out = true; return 'pause'; }
    if (Math.abs(s.turn) > TAU * 3) return 'pause';
  },
  draw(g, s, p, st) {
    st.fit(0, 0.6, 0, 0.4, { l: 10, r: 10, t: 22, b: 22 });
    st.paper(); st.cellNote();
    D.rect(g, st.X(0), st.Y(0.4), st.L(0.6), st.L(0.4), null, C('ink-2'), 1);
    if (p.B !== 0) {
      const out = p.B > 0;
      for (let x = 0.04; x < 0.6; x += 0.06) for (let y = 0.04; y < 0.4; y += 0.06) {
        const X = st.X(x), Y = st.Y(y), col = rgba(C('q-mag'), 0.7);
        D.circle(g, X, Y, 6, null, col, 1.2);
        if (out) D.circle(g, X, Y, 1.8, col); else { D.line(g, X - 4, Y - 4, X + 4, Y + 4, col, 1.2); D.line(g, X - 4, Y + 4, X + 4, Y - 4, col, 1.2); }
      }
      D.text(g, out ? '磁場：紙面の裏から表へ ⊙' : '磁場：紙面の表から裏へ ⊗', st.X(0.6), st.Y(0.4) - 6, { size: 11, align: 'right', color: C('q-mag') });
    }
    if (p.E !== 0) {
      const up = p.E > 0;
      D.rect(g, st.X(0), st.Y(0.4) - 6, st.L(0.6), 6, C(up ? 'q-neg' : 'q-pos'));
      D.rect(g, st.X(0), st.Y(0), st.L(0.6), 6, C(up ? 'q-pos' : 'q-neg'));
      D.text(g, up ? '−' : '+', st.X(0) + 8, st.Y(0.4) - 10, { size: 14, weight: 700, color: C(up ? 'q-neg' : 'q-pos') });
      D.text(g, up ? '+' : '−', st.X(0) + 8, st.Y(0) + 20, { size: 14, weight: 700, color: C(up ? 'q-pos' : 'q-neg') });
    }
    g.save(); g.strokeStyle = C('ink'); g.lineWidth = 1.4; g.beginPath(); s.path.forEach(([x, y], i) => i ? g.lineTo(st.X(x), st.Y(y)) : g.moveTo(st.X(x), st.Y(y))); g.lineTo(st.X(s.x), st.Y(s.y)); g.stroke(); g.restore();
    const P = PARTICLES[p.part], px = st.X(s.x), py = st.Y(s.y), v = Math.hypot(s.vx, s.vy);
    D.circle(g, px, py, 7, C(P.q > 0 ? 'q-pos' : 'q-neg'));
    D.text(g, P.q > 0 ? '+' : '−', px, py + 1, { size: 12, weight: 700, align: 'center', base: 'middle', color: '#ffffff' });
    if (p.sv && v > 0) D.arrow(g, px, py, px + s.vx / v * 40, py - s.vy / v * 40, C('q-vel'));
    if (p.sf) {
      const B = p.B * 1e-3, E = p.E * P.Eu;
      const fx = P.q * (E * 0 + s.vy * B), fy = P.q * (E - s.vx * B);
      const F = Math.hypot(fx, fy);
      if (F > 0) D.arrow(g, px, py, px + fx / F * 34, py - fy / F * 34, C('q-force'));
    }
    D.circle(g, st.X(s.x0), st.Y(s.y0), 4, C('sheet'), C('ink-2'), 1.5);
    D.text(g, '打ち出した点', st.X(s.x0) + 8, st.Y(s.y0) + (s.y0 > 0.2 ? -8 : 16), { size: 10.5, color: C('ink-2'), bg: rgba(C('sheet'), 0.88) });
  },
  readouts(s, p) {
    const P = PARTICLES[p.part], v = Math.hypot(s.vx, s.vy), B = Math.abs(p.B) * 1e-3;
    const out = [
      { label: '速さ', sym: 'v', v, unit: 'm/s', sig: 3 },
      { label: 'ローレンツ力の大きさ qvB', sym: 'F', v: Math.abs(P.q) * v * B, unit: 'N', sig: 3 },
      { label: '電場から受ける力 qE', v: Math.abs(P.q * p.E * P.Eu), unit: 'N', sig: 3 },
      { label: '1周にかかった時間', sym: 'T', v: s.T, unit: 'ns', sig: 3 },
      { label: 'まっすぐ進む速さ E／B', v: B > 0 ? Math.abs(p.E * P.Eu) / B : NaN, unit: 'm/s', sig: 3 },
    ];
    if (p.ans) out.push({ label: '半径 mv／|q|B', v: B > 0 ? P.m * v / (Math.abs(P.q) * B) : NaN, unit: 'm', sig: 3 }, { label: '周期 2πm／|q|B', v: B > 0 ? TAU * P.m / (Math.abs(P.q) * B) * 1e9 : NaN, unit: 'ns', sig: 3 });
    return out;
  },
  series: [
    { key: 'vx', label: '速度の x 成分', sym: 'v_x', unit: 'm/s', color: 'q-vel', get: s => s.vx },
    { key: 'vy', label: '速度の y 成分', sym: 'v_y', unit: 'm/s', color: 'q-vel', get: s => s.vy },
    { key: 'v', label: '速さ', sym: 'v', unit: 'm/s', get: s => Math.hypot(s.vx, s.vy) },
  ],
});

/* ---------- E-07 電磁誘導 ---------- */
const EI_BULB_R = 5, EI_LED_VF = 1.8, EI_LED_R = 5;
defineSim({
  id: 'E-07', title: '電磁誘導',
  lead: '磁石をドラッグしてコイルに出し入れします。検流計の針の向きと、コイルの両端にできる磁極（レンツの法則）を確かめてください。豆電球や LED をつなぐと、つくった電気で光らせられます。',
  worldUnit: 'cm', dt: 1 / 600,
  params: [
    { key: 'N', label: 'コイルの巻数', sym: 'N', unit: '回', min: 50, max: 3000, log: true, step: 10, value: 500 },
    { key: 'm', label: '磁石の強さ（磁気モーメント）', sym: 'm', unit: 'A·m²', min: 1, max: 30, step: 0.5, value: 5 },
    { key: 'R', label: 'コイルと導線の抵抗', sym: 'R', unit: 'Ω', min: 1, max: 50, step: 1, value: 10 },
    { key: 'flip', label: '磁石の向き', type: 'seg', value: 1, options: [{ label: 'N極がコイル側', value: 1 }, { label: 'S極がコイル側', value: -1 }] },
    { key: 'load', label: 'つなぐもの', type: 'seg', value: 'galv', options: [{ label: '検流計だけ', value: 'galv' }, { label: '豆電球', value: 'bulb' }, { label: 'LED 2個（逆向き）', value: 'led' }] },
    { key: 'auto', label: '磁石を自動で往復させる', type: 'check', value: false },
    { key: 'fa', label: '往復の振動数', sym: 'f', unit: 'Hz', min: 0.2, max: 3, step: 0.1, value: 0.8, show: p => p.auto },
    { key: 'fs', label: '検流計の最大目盛り', type: 'select', options: [{ label: '1 mA', value: 1 }, { label: '5 mA', value: 5 }, { label: '20 mA', value: 20 }, { label: '100 mA', value: 100 }, { label: '500 mA', value: 500 }], value: 20, group: '表示' },
    { key: 'lines', label: '磁石の磁力線', type: 'check', value: true, group: '表示', color: 'q-mag' },
    { key: 'pole', label: 'コイルにできる磁極', type: 'check', value: true, group: '表示' },
    { key: 'dots', label: '電流の向きを動く点で表示', type: 'check', value: true, group: '表示' },
  ],
  graph: { x: 't', y: 'V' },
  onParam(key, s, p) { if (key === 'N' || key === 'm' || key === 'flip') { s.phi = coilFlux(s.z, p); s.hold = 3; } },
  init() { return { z: -18, zt: -18, v: 0, phi: 0, emf: 0, I: 0, drag: false, ph: 0, pk: [], peak: 0, flow: 0, glow: 0, nd: 0, nw: 0, pole: 0 }; },
  update(s, p, dt) {
    const z0 = s.z;
    if (p.auto && !s.drag) { s.ph += TAU * p.fa * dt; s.z = s.zt = -10 - 12 * Math.cos(s.ph); }
    else s.z += (s.zt - s.z) * (1 - Math.exp(-dt / 0.035));   // 手の動きのように、マウスの位置へなめらかに追いつく
    s.v = (s.z - z0) / dt;
    const phi = coilFlux(s.z, p);
    let emf = -p.N * (phi - s.phi) / dt;
    if (s.hold > 0) { s.hold--; emf = s.emf; }   // 条件を変えた瞬間の磁束のとびは起電力に数えない
    s.emf = s.t > dt * 2 ? lerp(s.emf, emf, 0.5) : 0; s.phi = phi;
    if (Math.abs(s.emf) < 1e-7) s.emf = 0;
    s.I = eiCurrent(s.emf, p);
    s.flow += s.I * dt;
    // 検流計の針は少し重さがあるように動かす
    const goal = clamp(s.I * 1000 / p.fs, -1.15, 1.15), w0 = 28;
    s.nw += (-2 * 0.75 * w0 * s.nw - w0 * w0 * (s.nd - goal)) * dt; s.nd += s.nw * dt;
    // コイルにできる磁極の表示の濃さ（電流の大きさ）。向きは起電力の符号
    const pg = Math.sign(s.I) * Math.min(1, Math.abs(s.I) / Math.max(1e-6, p.fs * 1e-3 * 0.06));
    s.pole += (pg - s.pole) * Math.min(1, dt / 0.06);
    // 豆電球のフィラメントはすぐには冷めない（光り方を少しなめらかにする）
    const target = p.load === 'bulb' ? Math.sqrt(s.I * s.I * EI_BULB_R / 0.06) : p.load === 'led' ? Math.abs(s.I) / 0.008 : 0;
    s.glow += (target - s.glow) * Math.min(1, dt / (target > s.glow ? 0.01 : 0.06));
    s.pk.push([s.t, Math.abs(s.emf)]);
    while (s.pk.length && s.pk[0][0] < s.t - 2) s.pk.shift();
    s.peak = s.pk.reduce((m, q) => Math.max(m, q[1]), 0);
  },
  draw(g, s, p, st) {
    st.fit(-34, 34, -14, 15, { l: 10, r: 10, t: 10, b: 10 });
    st.paper(); st.cellNote();
    const cy0 = 2, a = 3, Lc = 7, NT = 14;
    const cy = st.Y(cy0);
    const mag = 10, mh = 2.4;
    const nRight = p.flip > 0;
    const xN = s.z + (nRight ? mag / 2 : -mag / 2), xS = s.z - (nRight ? mag / 2 : -mag / 2);
    if (p.lines) eiFieldLines(g, st, xN, xS, cy0, mag, mh);
    // コイルの奥側（うすく）
    const turnX = k => -Lc / 2 + Lc * (k + 0.5) / NT;
    g.save(); g.strokeStyle = rgba(C('q-mag'), 0.55); g.lineWidth = 2;
    for (let k = 0; k < NT; k++) { g.beginPath(); g.ellipse(st.X(turnX(k)), cy, st.L(0.8), st.L(a), 0, Math.PI / 2, Math.PI * 3 / 2); g.stroke(); }
    g.restore();
    // 磁石
    const mx = st.X(s.z) - st.L(mag) / 2, mw = st.L(mag), mhp = st.L(mh);
    g.save();
    g.fillStyle = C(nRight ? 'q-neg' : 'q-pos'); g.fillRect(mx, cy - mhp / 2, mw / 2, mhp);
    g.fillStyle = C(nRight ? 'q-pos' : 'q-neg'); g.fillRect(mx + mw / 2, cy - mhp / 2, mw / 2, mhp);
    g.strokeStyle = C('ink'); g.lineWidth = 1.5; g.strokeRect(mx, cy - mhp / 2, mw, mhp); g.restore();
    D.text(g, nRight ? 'S' : 'N', mx + mw * 0.25, cy + 5, { size: 14, weight: 700, align: 'center', color: '#ffffff' });
    D.text(g, nRight ? 'N' : 'S', mx + mw * 0.75, cy + 5, { size: 14, weight: 700, align: 'center', color: '#ffffff' });
    // コイルの手前側（磁石の上に重ねる）
    g.save(); g.strokeStyle = C('q-mag'); g.lineWidth = 2.4;
    for (let k = 0; k < NT; k++) { g.beginPath(); g.ellipse(st.X(turnX(k)), cy, st.L(0.8), st.L(a), 0, -Math.PI / 2, Math.PI / 2); g.stroke(); }
    g.restore();

    // 回路：コイル左端 → 検流計 → つなぐもの → コイル右端
    const X = u => st.X(u), Y = v => st.Y(v), ink = C('ink');
    const yb = -10, yt = -4.5, xr = 26, gx = 12, gR = 3.4;
    const wire = pts => D.poly(g, pts.map(([u, v]) => [X(u), Y(v)]), ink, 2);
    wire([[-Lc / 2 + 0.25, cy0 - a + 0.2], [-Lc / 2 + 0.25, yb], [gx - gR, yb]]);
    wire([[gx + gR, yb], [xr, yb], [xr, -8.6]]);
    wire([[xr, -5.9], [xr, yt], [Lc / 2 - 0.25, yt], [Lc / 2 - 0.25, cy0 - a + 0.2]]);
    const ly0 = Y(-8.6), ly1 = Y(-5.9);
    if (p.load === 'galv') D.line(g, X(xr), ly0, X(xr), ly1, ink, 2);
    else if (p.load === 'bulb') ckSym(g, 'bulb', X(xr), ly0, X(xr), ly1, { glow: s.glow, size: 20 });
    else {
      const xa = X(xr - 1.6), xb = X(xr + 1.6);
      D.line(g, xa, ly0, xb, ly0, ink, 2); D.line(g, xa, ly1, xb, ly1, ink, 2);
      // 起電力が正のとき回路の右側を下向きに流れる → 赤の LED（下向きが順方向）が光る
      ckSym(g, 'led', xa, ly1, xa, ly0, { dir: 1, ledColor: '#ff3b30', glow: s.I > 0 ? s.glow : 0, size: 15 });
      ckSym(g, 'led', xb, ly1, xb, ly0, { dir: -1, ledColor: '#22c55e', glow: s.I < 0 ? s.glow : 0, size: 15 });
    }
    const lbl = { galv: '', bulb: `豆電球（${EI_BULB_R} Ω）`, led: `LED（${EI_LED_VF} V 以上で光る）` }[p.load];
    if (lbl) D.text(g, lbl, X(xr), Y(-12.4), { size: 11, align: 'center', color: C('ink-2'), bg: rgba(C('sheet'), 0.85) });
    if (p.dots && Math.abs(s.I) > p.fs * 1e-3 * 0.02) {
      const path = [[-Lc / 2 + 0.25, cy0 - a], [-Lc / 2 + 0.25, yb], [xr, yb], [xr, yt], [Lc / 2 - 0.25, yt], [Lc / 2 - 0.25, cy0 - a]].map(([u, v]) => [X(u), Y(v)]);
      const gxp = X(gx), gyp = Y(yb), rp = st.L(gR);
      ckDots(g, path, -s.flow / (p.fs * 1e-3) * 140, C('q-heat'), 16, (x, y) => Math.hypot(x - gxp, y - gyp) < rp + 2 || (Math.abs(x - X(xr)) < 30 && y > ly1 - 4 && y < ly0 + 4));
    }
    // 検流計
    const gxp = X(gx), gyp = Y(yb), gr = st.L(gR);
    D.circle(g, gxp, gyp, gr, C('field'), ink, 1.8);
    g.save(); g.strokeStyle = C('ink-2'); g.lineWidth = 1;
    for (let k = -5; k <= 5; k++) { const an = -Math.PI / 2 + k * 0.13; g.beginPath(); g.moveTo(gxp + gr * 0.7 * Math.cos(an), gyp + gr * 0.25 + gr * 0.7 * Math.sin(an)); g.lineTo(gxp + gr * (k % 5 ? 0.8 : 0.86) * Math.cos(an), gyp + gr * 0.25 + gr * (k % 5 ? 0.8 : 0.86) * Math.sin(an)); g.stroke(); }
    g.restore();
    const defl = clamp(s.nd, -1.08, 1.08), an = -Math.PI / 2 + defl * 0.65;
    D.line(g, gxp, gyp + gr * 0.25, gxp + gr * 0.78 * Math.cos(an), gyp + gr * 0.25 + gr * 0.78 * Math.sin(an), C('q-force'), 2);
    D.circle(g, gxp, gyp + gr * 0.25, 2.6, ink);
    D.text(g, 'G', gxp, gyp + gr * 0.72, { size: 11, align: 'center', weight: 700, color: C('ink-2') });
    D.text(g, `検流計　${fmtFix(s.I * 1000, Math.max(0, 2 - Math.floor(Math.log10(p.fs))))} mA`, gxp, gyp + gr + 16, { size: 12, align: 'center', weight: 700, bg: rgba(C('sheet'), 0.85) });
    if (Math.abs(s.I) > p.fs * 1e-3 * 1.0) D.text(g, '針がふり切れています。目盛りを大きくしてください', gxp, gyp - gr - 8, { size: 11, align: 'center', color: C('q-force'), bg: rgba(C('sheet'), 0.9) });

    const pa = Math.abs(s.pole);
    if (pa > 0.04) {
      // 手前側の導線を流れる電流の向き（起電力が正＝コイル内に +x 向きの磁場をつくる向きなら下向き）
      const up = s.pole < 0;
      g.save(); g.globalAlpha = Math.min(1, pa * 1.4);
      for (const k of [2, 7, 11]) { const x = st.X(turnX(k)) + st.L(0.8); D.arrow(g, x, cy + (up ? 10 : -10), x, cy + (up ? -10 : 10), C('q-force'), 2, 7); }
      if (p.pole) {
        // コイルにできる磁極は、磁石の文字とまぎれないよう、コイルの上に札にして示す
        const right = s.pole > 0, yb = st.Y(cy0 + a + 2.4), xl = st.X(-Lc / 2), xr2 = st.X(Lc / 2);
        const badge = (x, lab) => {
          g.save(); g.fillStyle = mixHex(C('sheet'), C('q-mag'), 0.22); g.strokeStyle = C('q-mag'); g.lineWidth = 2;
          g.beginPath(); if (g.roundRect) g.roundRect(x - 12, yb - 12, 24, 24, 6); else g.rect(x - 12, yb - 12, 24, 24); g.fill(); g.stroke(); g.restore();
          D.text(g, lab, x, yb + 1, { size: 14, weight: 800, align: 'center', base: 'middle', color: C('ink') });
        };
        D.arrow(g, right ? xl + 14 : xr2 - 14, yb, right ? xr2 - 14 : xl + 14, yb, C('q-mag'), 2.4, 9);
        badge(xl, right ? 'S' : 'N'); badge(xr2, right ? 'N' : 'S');
        D.text(g, 'コイルにできる磁極（誘導電流の磁場）', (xl + xr2) / 2, yb - 20, { size: 11, align: 'center', weight: 700, color: C('q-mag'), bg: rgba(C('sheet'), 0.85) });
      }
      g.restore();
    }
    if (Math.abs(s.z) > 8.5) D.text(g, '磁石をドラッグ', mx + mw / 2, cy + mhp / 2 + 18, { size: 11, align: 'center', color: C('ink-2'), bg: rgba(C('sheet'), 0.75) });
    if (p.load !== 'galv') D.text(g, '明るくするには：巻数を増やす・強い磁石にする・速く動かす', 14, 24, { size: 11.5, color: C('ink-2'), bg: rgba(C('sheet'), 0.85) });
  },
  pointer: {
    hover(s, p, w, r) { return Math.abs(w.x - s.z) < 5.5 && Math.abs(w.y - 2) < 2 ? 'grab' : ''; },
    down(s, p, w, r) { if (Math.abs(w.x - s.z) < 6 && Math.abs(w.y - 2) < 2.5) { s.drag = true; s.off = w.x - s.z; s.zt = s.z; if (!r.playing) r.setPlaying(true); return true; } return false; },
    move(s, p, w) { s.zt = clamp(w.x - s.off, -28, 28); },
    up(s) { s.drag = false; },
  },
  readouts(s, p) {
    const out = [
      { label: '磁石の速さ', sym: 'v', v: Math.abs(s.v) / 100, unit: 'm/s', digits: 2 },
      { label: 'コイル1巻きを貫く磁束', sym: 'Φ', v: s.phi * 1e5, unit: '×10⁻⁵ Wb', sig: 3 },
      { label: '誘導起電力', sym: 'V', v: s.emf * 1000, unit: 'mV', sig: 3 },
      { label: '誘導電流', sym: 'I', v: s.I * 1000, unit: 'mA', sig: 3 },
      { label: '直近 2 秒の起電力の最大値', sym: 'V_max', v: s.peak * 1000, unit: 'mV', sig: 3 },
    ];
    if (p.load === 'bulb') out.push({ label: '豆電球の消費電力', sym: 'P', v: s.I * s.I * EI_BULB_R * 1000, unit: 'mW', sig: 3 });
    return out;
  },
  readNote: '誘導起電力 V ＝ −N ΔΦ／Δt。コイルの右向きに貫く磁束を正とします。LED は一方向にしか電流を通さないので、光る色で電流の向きがわかります。',
  series: [
    { key: 'phi', label: '1巻きの磁束', sym: 'Φ', unit: '×10⁻⁵ Wb', color: 'q-mag', get: s => s.phi * 1e5 },
    { key: 'V', label: '誘導起電力', sym: 'V', unit: 'mV', get: s => s.emf * 1000 },
    { key: 'I', label: '誘導電流', sym: 'I', unit: 'mA', get: s => s.I * 1000 },
    { key: 'z', label: '磁石の位置', sym: 'x', unit: 'cm', get: s => s.z },
  ],
});
function eiCurrent(emf, p) {
  if (p.load === 'bulb') return emf / (p.R + EI_BULB_R);
  if (p.load === 'led') { const e = Math.abs(emf) - EI_LED_VF; return e > 0 ? Math.sign(emf) * e / (p.R + EI_LED_R) : 0; }
  return emf / p.R;
}
/* 棒磁石の磁力線：両端の磁極（点）がつくる磁場を N 極からたどる */
function eiFieldLines(g, st, xN, xS, y0, mag, mh) {
  const B = (x, y) => { let bx = 0, by = 0; for (const [px, q] of [[xN, 1], [xS, -1]]) { const dx = x - px, dy = y - y0, r3 = Math.pow(dx * dx + dy * dy + 0.04, 1.5); bx += q * dx / r3; by += q * dy / r3; } return [bx, by]; };
  const dir = Math.sign(xN - xS);
  g.save(); g.strokeStyle = rgba(C('q-mag'), 0.42); g.lineWidth = 1.2;
  for (let k = 0; k < 16; k++) {
    const a0 = (k + 0.5) / 16 * TAU;
    if (Math.abs(Math.cos(a0) * dir + 1) < 0.25) continue;  // 磁石の内側に向かう線は描かない
    let x = xN + 0.5 * Math.cos(a0), y = y0 + 0.5 * Math.sin(a0);
    if (Math.abs(x - (xN + xS) / 2) < mag / 2 && Math.abs(y - y0) < mh / 2) continue;
    g.beginPath(); g.moveTo(st.X(x), st.Y(y));
    let mid = null;
    let len = 0;
    for (let i = 0; i < 900; i++) {
      const [bx, by] = B(x, y), bl = Math.hypot(bx, by) || 1;
      const h = clamp(0.05 * Math.min(Math.hypot(x - xN, y - y0), Math.hypot(x - xS, y - y0)), 0.1, 1.5);
      x += h * bx / bl; y += h * by / bl; len += h;
      g.lineTo(st.X(x), st.Y(y));
      if (!mid && len > 6) mid = [x, y, bx / bl, by / bl];
      if (Math.hypot(x - xS, y - y0) < 0.5 || Math.abs(x) > 200 || Math.abs(y) > 200) break;
      if (Math.abs(x - (xN + xS) / 2) < mag / 2 && Math.abs(y - y0) < mh / 2) break;
    }
    g.stroke();
    if (mid) { const X = st.X(mid[0]), Y = st.Y(mid[1]); D.arrow(g, X - mid[2] * 5, Y + mid[3] * 5, X + mid[2] * 5, Y - mid[3] * 5, rgba(C('q-mag'), 0.6), 1.2, 6); }
  }
  g.restore();
}
/* 棒磁石（両端に磁極があるとみなす）がコイルの各巻きを貫く磁束の平均 */
function coilFlux(zc, p) {
  const a = 0.03, ell = 0.08, g = p.m / ell, z = zc / 100;
  const xN = z + (p.flip > 0 ? ell / 2 : -ell / 2), xS = z - (p.flip > 0 ? ell / 2 : -ell / 2);
  const K = 24, Lc = 0.07;
  let sum = 0;
  for (let k = 0; k < K; k++) {
    const xc = -Lc / 2 + Lc * (k + 0.5) / K;
    const term = xp => { const d = xc - xp; return Math.sign(d) * (1 - Math.abs(d) / Math.sqrt(d * d + a * a)) / 2; };
    // 磁極がつくる磁場（H）による磁束 ＋ 巻きが磁石そのものを囲むときの磁石内部の磁束
    let ph = MU0 * g * (term(xN) - term(xS));
    const lo = Math.min(xN, xS), hi = Math.max(xN, xS);
    if (xc > lo && xc < hi) ph += MU0 * g * (xN > xS ? 1 : -1);
    sum += ph;
  }
  return sum / K;
}

/* ---------- E-09 交流回路（RLC） ---------- */
const E9_CKTS = [{ label: 'R・L・C 直列', value: 'RLC' }, { label: '抵抗だけ', value: 'R' }, { label: 'コイルだけ', value: 'L' }, { label: 'コンデンサーだけ', value: 'C' }, { label: 'R と L', value: 'RL' }, { label: 'R と C', value: 'RC' }];
defineSim({
  id: 'E-09', title: '交流回路（RLC）',
  lead: '交流電源に抵抗・コイル・コンデンサーを直列につないだ回路です。回路図の上の動く点が電流、各部品の電圧はグラフとフェーザー図で比べられます。周波数を変えて、電流が最大になる共振周波数を探してください。',
  timeScale: p => 1 / (1.5 * p.f), dt: p => 1 / (p.f * 240), timeUnit: 's', clockDigits: 4, speeds: [0.5, 1, 2],
  params: [
    { key: 'ckt', label: 'つなぐ部品', type: 'select', options: E9_CKTS, value: 'RLC', resample: true },
    { key: 'Ve', label: '電圧の実効値', sym: 'V_e', unit: 'V', min: 1, max: 10, step: 0.5, value: 5 },
    { key: 'f', label: '周波数', sym: 'f', unit: 'Hz', min: 10, max: 2000, log: true, step: 1, value: 160, resample: true },
    { key: 'R', label: '抵抗', sym: 'R', unit: 'Ω', min: 1, max: 200, step: 1, value: 20, show: p => p.ckt.includes('R') },
    { key: 'L', label: '自己インダクタンス', sym: 'L', unit: 'mH', min: 1, max: 500, step: 1, value: 100, show: p => p.ckt.includes('L') },
    { key: 'Cap', label: '電気容量', sym: 'C', unit: 'μF', min: 1, max: 100, step: 1, value: 10, show: p => p.ckt.includes('C') },
    { key: 'vR', label: '抵抗の電圧', type: 'check', value: true, group: '表示', color: 'q-pot', show: p => p.ckt.includes('R') },
    { key: 'vL', label: 'コイルの電圧', type: 'check', value: true, group: '表示', color: 'q-mom', show: p => p.ckt.includes('L') },
    { key: 'vC', label: 'コンデンサーの電圧', type: 'check', value: true, group: '表示', color: 'q-vel', show: p => p.ckt.includes('C') },
  ],
  columns: [
    { key: 'f', label: '周波数', sym: 'f', unit: 'Hz', get: (s, p) => p.f, sig: 4 },
    { key: 'I', label: '電流の実効値', sym: 'I_e', unit: 'mA', get: (s, p) => rlc(p).Ie * 1000, sig: 3 },
    { key: 'Z', label: 'インピーダンス', sym: 'Z', unit: 'Ω', get: (s, p) => rlc(p).Z, sig: 3 },
  ],
  graph: { x: 't', y: 'i' },
  init() { return {}; },
  update() {},
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, Hh = st.h, r = rlc(p), w = TAU * p.f, t = s.t;
    const V0 = p.Ve * Math.SQRT2, I0 = r.Ie * Math.SQRT2;
    const has = k => p.ckt.includes(k);
    const show = { R: has('R') && p.vR, L: has('L') && p.vL, C: has('C') && p.vC };
    const narrow = W < 700;
    const rowH = Hh * (narrow ? 0.62 : 0.56);
    // ① 回路図
    const cw = narrow ? W * 0.5 : W * 0.36;
    e9Circuit(g, s, p, r, 14, 14, cw - 10, rowH - 18);
    // ② フェーザー図
    const pr = Math.min((narrow ? W * 0.5 : W * 0.24) / 2 - 22, rowH * 0.36);
    const pcx = cw + 18 + pr + 6, pcy = rowH * 0.47;
    D.circle(g, pcx, pcy, pr, null, C('rule'));
    D.line(g, pcx - pr - 6, pcy, pcx + pr + 6, pcy, C('ink-3')); D.line(g, pcx, pcy - pr - 6, pcx, pcy + pr + 6, C('ink-3'));
    const vmax = Math.max(V0, I0 * r.XL, I0 * r.XC, I0 * r.Rv) || 1, sc = pr / vmax;
    const th = w * t - r.phi;
    const vec = (mag, ang, col, lab, wdt = 2.2) => { const x = pcx + mag * sc * Math.cos(ang), y = pcy - mag * sc * Math.sin(ang); D.arrow(g, pcx, pcy, x, y, col, wdt); if (lab) D.sym(g, lab, x + 4, y - 4, { size: 12, color: col }); };
    if (show.R) vec(I0 * r.Rv, th, C('q-pot'), 'V_R');
    if (show.L) vec(I0 * r.XL, th + Math.PI / 2, C('q-mom'), 'V_L');
    if (show.C) vec(I0 * r.XC, th - Math.PI / 2, C('q-vel'), 'V_C');
    vec(V0, w * t, C('ink'), 'V', 2.6);
    const ilen = pr * 0.85; D.arrow(g, pcx, pcy, pcx + ilen * Math.cos(th), pcy - ilen * Math.sin(th), C('q-force'), 1.4, 7);
    D.text(g, '電流 I', pcx + ilen * Math.cos(th) + 4, pcy - ilen * Math.sin(th) + 12, { size: 10.5, color: C('q-force') });
    D.text(g, 'フェーザー図（反時計回りに回転）', pcx, pcy + pr + 22, { size: 11, align: 'center', color: C('ink-2') });
    // ③ 電圧の時間変化
    if (!narrow) {
      const wx0 = pcx + pr + 34, wx1 = W - 18, wy = pcy, wa = pr;
      D.line(g, wx0, wy, wx1, wy, C('grid-major'));
      D.rect(g, wx0, wy - wa - 4, wx1 - wx0, 2 * wa + 8, null, C('rule'));
      const Tp = 1 / p.f, span = 2 * Tp;
      const curve = (fn, col, wdt = 1.6) => { g.save(); g.strokeStyle = col; g.lineWidth = wdt; g.beginPath(); for (let i = 0; i <= 240; i++) { const tt = t - span + span * i / 240; const X = wx0 + (wx1 - wx0) * i / 240, Y = wy - fn(tt) * sc * wa / pr; i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke(); g.restore(); };
      curve(tt => V0 * Math.sin(w * tt), C('ink'), 2);
      if (show.R) curve(tt => I0 * r.Rv * Math.sin(w * tt - r.phi), C('q-pot'));
      if (show.L) curve(tt => I0 * r.XL * Math.sin(w * tt - r.phi + Math.PI / 2), C('q-mom'));
      if (show.C) curve(tt => I0 * r.XC * Math.sin(w * tt - r.phi - Math.PI / 2), C('q-vel'));
      g.save(); g.setLineDash([5, 4]); curve(tt => Math.sin(w * tt - r.phi) * vmax * 0.6, C('q-force'), 1.4); g.restore();
      D.text(g, '電圧の時間変化（直近 2 周期）。破線は電流の向きと位相', wx0, wy + wa + 22, { size: 11, color: C('ink-2') });
    }
    // ④ 電流と周波数の関係
    const rx0 = 44, rx1 = W - 24, ry0 = Hh - 30, ry1 = rowH + 14;
    if (ry0 - ry1 > 50) {
      D.rect(g, rx0, ry1, rx1 - rx0, ry0 - ry1, null, C('rule'));
      const fmin = 10, fmax = 2000, FX = f => rx0 + (rx1 - rx0) * Math.log(f / fmin) / Math.log(fmax / fmin);
      let Imax = 0; const pts = [];
      for (let i = 0; i <= 300; i++) { const f = fmin * Math.pow(fmax / fmin, i / 300); const I = rlc(Object.assign({}, p, { f })).Ie; pts.push([f, I]); Imax = Math.max(Imax, I); }
      g.save(); g.strokeStyle = C('ink'); g.lineWidth = 1.6; g.beginPath(); pts.forEach(([f, I], i) => { const X = FX(f), Y = ry0 - (ry0 - ry1 - 8) * I / Imax; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke(); g.restore();
      for (const f of [10, 20, 50, 100, 200, 500, 1000, 2000]) { D.line(g, FX(f), ry0, FX(f), ry0 + 4, C('ink-2')); D.text(g, `${f}`, FX(f), ry0 + 15, { size: 10, align: 'center', color: C('ink-2') }); }
      D.text(g, '周波数〔Hz〕', rx1, ry0 + 28, { size: 10.5, align: 'right', color: C('ink-2') });
      D.text(g, has('L') && has('C') ? '電流の実効値と周波数の関係（共振曲線）' : '電流の実効値と周波数の関係', rx0 + 6, ry1 + 14, { size: 11, color: C('ink-2') });
      const X = FX(p.f), Y = ry0 - (ry0 - ry1 - 8) * r.Ie / Imax;
      D.line(g, X, ry1, X, ry0, C('q-force'), 1, [3, 3]); D.circle(g, X, Y, 4.5, C('q-force'));
    }
  },
  readouts(s, p) {
    const r = rlc(p), has = k => p.ckt.includes(k);
    const out = [];
    if (has('L')) out.push({ label: '誘導リアクタンス ωL', sym: 'X_L', v: r.XL, unit: 'Ω', sig: 3 });
    if (has('C')) out.push({ label: '容量リアクタンス 1／ωC', sym: 'X_C', v: r.XC, unit: 'Ω', sig: 3 });
    out.push(
      { label: 'インピーダンス', sym: 'Z', v: r.Z, unit: 'Ω', sig: 3 },
      { label: '電流の実効値', sym: 'I_e', v: r.Ie * 1000, unit: 'mA', sig: 3 },
      { label: '電流の位相の遅れ', sym: 'φ', v: r.phi / DEG, unit: '°', digits: 1 },
      { label: '消費電力', sym: 'P', v: r.Ie * r.Ie * r.Rv, unit: 'W', sig: 3 },
    );
    if (has('L') && has('C')) out.push({ label: '共振周波数 1／2π√(LC)', sym: 'f_0', v: 1 / (TAU * Math.sqrt(p.L * 1e-3 * p.Cap * 1e-6)), unit: 'Hz', sig: 4 });
    return out;
  },
  readNote: '電圧計の読みは実効値です。コイルの電圧は電流より 90° 進み、コンデンサーの電圧は 90° 遅れます。',
  series: [
    { key: 'v', label: '電源の電圧', sym: 'v', unit: 'V', get: (s, p) => p.Ve * Math.SQRT2 * Math.sin(TAU * p.f * s.t) },
    { key: 'i', label: '電流', sym: 'i', unit: 'mA', color: 'q-force', get: (s, p) => { const r = rlc(p); return r.Ie * Math.SQRT2 * 1000 * Math.sin(TAU * p.f * s.t - r.phi); } },
    { key: 'vR', label: '抵抗の電圧', sym: 'v_R', unit: 'V', color: 'q-pot', get: (s, p) => { const r = rlc(p); return r.Ie * Math.SQRT2 * r.Rv * Math.sin(TAU * p.f * s.t - r.phi); } },
    { key: 'vL', label: 'コイルの電圧', sym: 'v_L', unit: 'V', color: 'q-mom', get: (s, p) => { const r = rlc(p); return r.Ie * Math.SQRT2 * r.XL * Math.cos(TAU * p.f * s.t - r.phi); } },
    { key: 'vC', label: 'コンデンサーの電圧', sym: 'v_C', unit: 'V', color: 'q-vel', get: (s, p) => { const r = rlc(p); return -r.Ie * Math.SQRT2 * r.XC * Math.cos(TAU * p.f * s.t - r.phi); } },
  ],
});
/* 回路図：左に交流電源、上に R と L、右に C、下に電流計。電流は動く点、各部品の電圧計は実効値 */
function e9Circuit(g, s, p, r, x0, y0, w, hgt) {
  const ink = C('ink'), has = k => p.ckt.includes(k), wt = TAU * p.f * s.t;
  const I0 = r.Ie * Math.SQRT2, ii = I0 * Math.sin(wt - r.phi);
  const L = x0 + 34, R = x0 + w - 40, T = y0 + 44, B = y0 + hgt - 34;
  const xm = (L + R) / 2;
  const sz = clamp(Math.min(w, hgt) / 11, 14, 24);
  ckSym(g, 'ac', L, B, L, T, { size: sz });
  ckSym(g, has('R') ? 'res' : 'wire', L, T, xm, T, { size: sz });
  ckSym(g, has('L') ? 'coil' : 'wire', xm, T, R, T, { size: sz });
  ckSym(g, has('C') ? 'cap' : 'wire', R, T, R, B, { size: sz, charge: has('C') ? -Math.cos(wt - r.phi) : 0 });
  ckSym(g, 'am', R, B, L, B, { size: sz * 0.85 });
  // 電流（交流なので点は行ったり来たりする）
  const Ires = p.Ve / Math.max(r.Rv, 1);
  const amp = 34 * clamp(r.Ie / Math.max(Ires, 1e-9), 0.05, 1);
  const off = -Math.cos(wt - r.phi) * amp;
  ckDots(g, [[L, B], [L, T], [R, T], [R, B], [L, B]], off, C('q-heat'), 18, (x, y) => (Math.abs(x - L) < 14 && Math.abs(y - (T + B) / 2) < 16) || (Math.abs(y - B) < 2 && Math.abs(x - xm) < 14));
  const arrowLen = 18 * Math.sign(ii) * Math.min(1, Math.abs(ii) / Math.max(I0, 1e-9) * 1.5);
  if (Math.abs(ii) > 1e-6) D.arrow(g, L + (R - L) * 0.24 - arrowLen, T - 26, L + (R - L) * 0.24 + arrowLen, T - 26, C('q-force'), 2, 7);
  // 電圧計の読み（実効値）
  const lab = (txt, x, y, col, al = 'center') => D.text(g, txt, x, y, { size: 11.5, weight: 700, align: al, color: col, bg: rgba(C('sheet'), 0.88) });
  if (has('R')) lab(`抵抗 ${fmt(r.Ie * r.Rv, 3)} V`, (L + xm) / 2, T + sz + 18, C('q-pot'));
  if (has('L')) lab(`コイル ${fmt(r.Ie * r.XL, 3)} V`, (xm + R) / 2, T + sz + 18 + (has('R') && R - L < 320 ? 18 : 0), C('q-mom'));
  /* 回路が狭いときは、コンデンサーの文字を電源の文字と重ならないよう下にずらす */
  if (has('C')) { g.save(); g.font = '700 11.5px sans-serif'; const tc = `コンデンサー ${fmt(r.Ie * r.XC, 3)} V`, wc = g.measureText(tc).width, ws = g.measureText(`電源 ${fmt(p.Ve, 3)} V`).width; g.restore();
    const clash = R - sz - 6 - wc < L + sz + 4 + ws + 8;
    lab(tc, R - sz - 6, (T + B) / 2 + 4 + (clash ? 34 : 0), C('q-vel'), 'right'); }
  lab(`電源 ${fmt(p.Ve, 3)} V`, L + sz + 4, (T + B) / 2 - 6, C('ink'), 'left'); lab(`${fmt(p.f, 4)} Hz`, L + sz + 4, (T + B) / 2 + 14, C('ink-2'), 'left');
  lab(`I ${fmt(r.Ie * 1000, 3)} mA`, xm, B + 26, C('q-force'));
  D.text(g, '数値は実効値', x0 + w - 4, y0 + 14, { size: 10.5, align: 'right', color: C('ink-2') });
}
function rlc(p) {
  const ck = p.ckt || 'RLC', w = TAU * p.f;
  const Rv = ck.includes('R') ? p.R : 0.5;   // 抵抗をつながないときも導線とコイルに 0.5 Ω の抵抗がある
  const XL = ck.includes('L') ? w * p.L * 1e-3 : 0, XC = ck.includes('C') ? 1 / (w * p.Cap * 1e-6) : 0;
  const Z = Math.hypot(Rv, XL - XC);
  return { XL, XC, Z, Rv, Ie: p.Ve / Z, phi: Math.atan2(XL - XC, Rv) };
}

