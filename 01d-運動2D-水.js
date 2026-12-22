/* ----- 水槽と蛇口 -----
   水槽：幅 w・高さ h（奥行きは LAB_TANK_DZ）。物体（立体として：球は球、箱は立方体）が水につかると、
   押しのけた水の重さに等しい浮力 ρVg と、水の抵抗を受ける。押しのけた分だけ水面が上がり、あふれた水は外へ出る。
   側面の下の穴からは、トリチェリの定理 v = √(2gh) の速さで水が出る。
   蛇口：水滴を出す。水滴は放物運動し、水槽に入ると水が増え、物体に当たると押す。 */
const LAB_TANK_DZ = 0.3, LAB_DROP_DT = 1 / 60;
function labTankNew(s, o) {
  const t = Object.assign({ x: 3, y: 0, w: 3, h: 2, lvl: 1.2, rho: 1000, cd: 0.8, hole: 0 }, o, { id: labId(s, 'w') });
  t.lvl = clamp(t.lvl, 0, t.h); t.lvl0 = o.lvl0 ?? t.lvl; t._disp = 0; t._qout = 0;
  s.tanks.push(t); return t;
}
/* ----- 光電門：光の線（中心 x, y・長さ L・向き ang°）を物体がさえぎった時刻と時間を記録する ----- */
function labGateNew(s, o) {
  const used = new Set((s.gates || []).map(q => q.nm));
  let nm = 'A'; for (let k = 0; k < 26; k++) { const c = String.fromCharCode(65 + k); if (!used.has(c)) { nm = c; break; } }
  const q = Object.assign({ x: 4, y: 1, L: 0.6, ang: 90 }, o, { id: labId(s, 'gt'), nm, ev: [], blk: false });
  (s.gates || (s.gates = [])).push(q); return q;
}
function labGateEnds(q) { const a = q.ang * DEG, c = Math.cos(a) * q.L / 2, sn = Math.sin(a) * q.L / 2; return [q.x - c, q.y - sn, q.x + c, q.y + sn]; }
/* 線分 (x1,y1)-(x2,y2) が物体 b にさえぎられるか（位置 x, y、向き ang で調べる） */
function labGateHits(b, x, y, ang, x1, y1, x2, y2) {
  if (b.shape === 'box') {
    const c = Math.cos(-ang), sn = Math.sin(-ang), hx = labHX(b), hy = labHY(b);
    const lx = (px, py) => [(px - x) * c - (py - y) * sn, (px - x) * sn + (py - y) * c];
    const [ax, ay] = lx(x1, y1), [bx, by] = lx(x2, y2), dx = bx - ax, dy = by - ay;
    let u0 = 0, u1 = 1;
    for (const [pp, qq] of [[-dx, ax + hx], [dx, hx - ax], [-dy, ay + hy], [dy, hy - ay]]) {
      if (Math.abs(pp) < 1e-15) { if (qq < 0) return false; continue; }
      const r = qq / pp; if (pp < 0) { if (r > u1) return false; if (r > u0) u0 = r; } else { if (r < u0) return false; if (r < u1) u1 = r; }
    }
    return u0 <= u1;
  }
  const dx = x2 - x1, dy = y2 - y1, u = clamp(((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(x1 + u * dx - x, y1 + u * dy - y) <= b.r;
}
function labGateBlocker(s, q, f) {
  const [x1, y1, x2, y2] = labGateEnds(q);
  for (const b of s.bodies) {
    if (b.att) continue;
    const x = b._xs === undefined || b.fixed ? b.x : b._xs + (b.x - b._xs) * f, y = b._ys === undefined || b.fixed ? b.y : b._ys + (b.y - b._ys) * f;
    if (labGateHits(b, x, y, b.ang || 0, x1, y1, x2, y2)) return b;
  }
  return null;
}
/* 1 コマの終わりに調べ、さえぎり始め・終わりが起きていたら、コマの中の時刻を二分法で細かく求める */
function labGateStep(s, tEnd, h) {
  for (const q of s.gates) {
    const B = labGateBlocker(s, q, 1), now = !!B;
    if (now === !!q.blk) continue;
    let lo = 0, hi = 1;
    for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (!!labGateBlocker(s, q, m) === now) hi = m; else lo = m; }
    const tc = tEnd - h + h * (lo + hi) / 2;
    q.ev = q.ev || [];
    if (now) { q.ev.push({ t0: tc, t1: null, id: B.id }); if (q.ev.length > 200) q.ev.shift(); }
    else { const e = q.ev[q.ev.length - 1]; if (e && e.t1 === null) e.t1 = tc; if (q.stop === 'out') s._gatePause = true; }
    q.blk = now; q._ui = true;
  }
}
function labGateBodyName(s, id) { const b = s.bodies.find(o => o.id === id); if (!b) return '—'; return b.chain ? '鎖の玉' : b.rod ? '棒' : { ball: '球', box: '箱', cyl: '円柱', wheel: '動滑車' }[b.shape] || '物体'; }
function labGateLast(s, what) {
  const q = (s.sel && s.sel.kind === 'gate' && (s.gates || []).find(x => x.id === s.sel.id)) || (s.gates || [])[0]; if (!q) return NaN;
  const e = [...(q.ev || [])].reverse().find(x => x.t1 !== null); if (!e) return NaN;
  return what === 'dt' ? e.t1 - e.t0 : e.t0;
}
function labDrawGate(g, s, st, q, hi) {
  LAB_TAGOFF = !LAB_TAGP || !!q.notag;
  const [x1, y1, x2, y2] = labGateEnds(q), X1 = st.X(x1), Y1 = st.Y(y1), X2 = st.X(x2), Y2 = st.Y(y2);
  const a = Math.atan2(Y2 - Y1, X2 - X1), ux = Math.cos(a), uy = Math.sin(a);
  g.save();
  /* 光の線（さえぎられているときは、うすく光る） */
  g.strokeStyle = q.blk ? rgba(C('q-force'), 0.4) : C('q-force'); g.lineWidth = q.blk ? 4 : 2; g.setLineDash(q.blk ? [] : [6, 3]);
  g.beginPath(); g.moveTo(X1, Y1); g.lineTo(X2, Y2); g.stroke(); g.setLineDash([]);
  /* 発光部と受光部（線の両端の小さな箱） */
  for (const [X, Y, dir] of [[X1, Y1, -1], [X2, Y2, 1]]) {
    g.save(); g.translate(X, Y); g.rotate(a);
    g.fillStyle = C('ink'); g.fillRect(dir > 0 ? 0 : -12, -6, 12, 12);
    g.fillStyle = q.blk && dir > 0 ? C('q-force') : C('sheet'); g.beginPath(); g.arc(dir > 0 ? 3 : -3, 0, 2.2, 0, TAU); g.fill();
    g.restore();
  }
  if (hi) { g.strokeStyle = hi; g.lineWidth = 2.5; g.strokeRect(Math.min(X1, X2) - 10, Math.min(Y1, Y2) - 10, Math.abs(X2 - X1) + 20, Math.abs(Y2 - Y1) + 20); }
  const e = [...(q.ev || [])].reverse().find(x => x.t1 !== null);
  const lab = `光電門 ${q.nm}` + (e ? `　Δt ＝ ${fmtFix(e.t1 - e.t0, 4)} s` : '');
  /* 名前と最後の遮光時間：線の中点から、画面の上側へ少し離して書く */
  let nx = -uy, ny = ux; if (ny > 0) { nx = -nx; ny = -ny; }
  const vert = Math.abs(uy) > 0.7, lx = vert ? Math.max(X1, X2) + 12 : (X1 + X2) / 2 + nx * 14, ly = vert ? (Y1 + Y2) / 2 : (Y1 + Y2) / 2 + ny * 14;
  labTag(g, lab, lx, ly, { size: 11, weight: 700, align: vert ? 'left' : 'center', base: vert ? 'middle' : 'bottom', color: C('ink'), bg: rgba(C('sheet'), 0.9) });
  g.restore();
}
function labFaucetNew(s, o) {
  const f = Object.assign({ x: 4, y: 4.5, rate: 30, on: true }, o, { id: labId(s, 'f') });
  s.faucets.push(f); return f;
}
const labVol = b => (b.shape === 'box' ? 8 * labHX(b) * b.r * b.r : 4 / 3 * Math.PI * b.r ** 3);
function labVsub(b, u) {
  const r = b.r; u = clamp(u, 0, 2 * r);
  return b.shape === 'box' ? 4 * labHX(b) * r * u : Math.PI * u * u * (3 * r - u) / 3;
}
function labTankOf(s, b) {
  for (const t of s.tanks || []) if (b.x > t.x && b.x < t.x + t.w && b.y - b.r < t.y + t.h + 0.05 && b.y + b.r > t.y) return t;
  return null;
}
const labSurf = t => t.y + labDepth(t);
const labDepth = t => (t._pd !== undefined ? t._pd : Math.min(t.h, t.lvl + (t._disp || 0)));
/* 浮力と水の抵抗。c は抵抗の係数（F = −c v）。数値が暴れないよう、1 ステップで速度を消しすぎない大きさまでにする */
/* 剛体の箱が水面 y0 より下にある部分（断面の面積と重心）。浮力はこの重心（浮心）にはたらく */
function labBoxSub(b, y0) {
  const P = labBoxCorners(b).map(q => [q[0], q[1]]), Q = [];
  for (let i = 0; i < 4; i++) {
    const a = P[i], c = P[(i + 1) % 4], ia = a[1] <= y0, ic = c[1] <= y0;
    if (ia) Q.push(a);
    if (ia !== ic) { const t = (y0 - a[1]) / (c[1] - a[1]); Q.push([a[0] + (c[0] - a[0]) * t, y0]); }
  }
  let A = 0, cx = 0, cy = 0;
  for (let i = 0; i < Q.length; i++) { const a = Q[i], c = Q[(i + 1) % Q.length], cr = a[0] * c[1] - c[0] * a[1]; A += cr; cx += (a[0] + c[0]) * cr; cy += (a[1] + c[1]) * cr; }
  if (Math.abs(A) < 1e-12) return { A: 0, x: b.x, y: b.y, Q };
  return { A: Math.abs(A) / 2, x: cx / (3 * A), y: cy / (3 * A), Q };
}
function labWater(s, p, b) {
  if (p.liq !== 'simple') return labWaterPart(s, p, b);
  const t = labTankOf(s, b); if (!t) return null;
  if (b.shape === 'box' && labRot(b)) {
    /* 剛体の箱：傾いた形のまま水につかった部分を求め、浮心 B に浮力を加える（回転させるモーメントになる） */
    const S = labBoxSub(b, labSurf(t)), V = S.A * 2 * b.r; if (V <= 0) return null;
    const fr = V / labVol(b), A = 2 * labHX(b) * 2 * b.r, by = t.rho * p.g * V;
    const c = Math.min(t.rho * A * (0.5 * t.cd * Math.hypot(b.vx, b.vy) + 0.5) * fr, 0.8 * b.m / (s._dt || 1 / 480));
    const cw = Math.min(c * (labHX(b) ** 2 + b.r * b.r) / 3, 0.8 * labI(b) / (s._dt || 1 / 480));
    return { t, V, fr, by, c, ux: 0, uy: 0, tq: by * (S.x - b.x), cw, bx: S.x, byy: S.y };
  }
  const V = labVsub(b, labSurf(t) - (b.y - b.r)); if (V <= 0) return null;
  const fr = V / labVol(b), A = Math.PI * b.r * b.r;
  const c = Math.min(t.rho * A * (0.5 * t.cd * Math.hypot(b.vx, b.vy) + 0.5) * fr, 0.8 * b.m / (s._dt || 1 / 480));
  return { t, V, fr, by: t.rho * p.g * V, c, ux: 0, uy: 0 };
}
function labWaterForces(s, p, heatDt) {
  if (!s.tanks || !s.tanks.length) return;
  for (const b of s.bodies) {
    b._wV = 0; b._wt = null; b._wB = null;
    if (b.fixed || b.held) continue;
    const w = labWater(s, p, b); if (!w) continue;
    b._wV = w.V; b._wt = w.t; s._wet = true;
    if (w.tq !== undefined) { b.tqo = (b.tqo || 0) + w.tq - w.cw * (b.w || 0); b._wB = [w.bx, w.byy, w.by]; if (heatDt) s.heat += w.cw * (b.w || 0) ** 2 * heatDt; }
    const fx = -w.c * (b.vx - w.ux), fy = w.by - w.c * (b.vy - w.uy);
    b.fox += fx; b.foy += fy;
    if (heatDt) {
      if (p.liq === 'simple') { s.heat += w.c * (b.vx * b.vx + b.vy * b.vy) * heatDt; s.wwater = (s.wwater || 0) + w.by * b.vy * heatDt; }
      else s.wwater = (s.wwater || 0) + (fx * b.vx + fy * b.vy) * heatDt;
    }
  }
}
function labWaterStep(s, p, dt) {
  if (p.liq !== 'simple') { labLiqStep(s, p, dt); return; }
  const drops = s.drops || (s.drops = []);
  if (!s.tanks.length && !s.faucets.length && !drops.length) return;
  for (const t of s.tanks) {
    let V = 0; for (const b of s.bodies) if (b._wt === t) V += b._wV || 0;
    t._disp = V / (t.w * LAB_TANK_DZ);
    if (t.lvl + t._disp > t.h) t.lvl = Math.max(0, t.h - t._disp);
    const hh = labDepth(t) - 0.1;
    if (t.hole > 0 && hh > 0 && p.g > 0) {
      const v = Math.sqrt(2 * p.g * hh), Q = t.hole * 1e-4 * v;
      t.lvl = Math.max(0, t.lvl - Q * dt / (t.w * LAB_TANK_DZ)); t._qout = Q; t._vout = v;
      t._hT = (t._hT || 0) + dt;
      if (t._hT >= LAB_DROP_DT) { t._hT -= LAB_DROP_DT; if (drops.length < 900) drops.push({ x: t.x + t.w + 0.07, y: t.y + 0.1, vx: v, vy: 0, dv: Q * LAB_DROP_DT }); }
    } else { t._qout = 0; t._vout = 0; }
  }
  for (const f of s.faucets) {
    if (!f.on || f.rate <= 0) continue;
    f._t = (f._t || 0) + dt;
    while (f._t >= LAB_DROP_DT) {
      f._t -= LAB_DROP_DT;
      s._nd = ((s._nd || 0) + 0.618034) % 1;
      if (drops.length < 900) drops.push({ x: f.x + (s._nd - 0.5) * 0.04, y: f.y - 0.04, vx: 0, vy: -1.2, dv: f.rate * 1e-3 * LAB_DROP_DT });
    }
  }
  const g = p.g;
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.vy -= g * dt; d.x += d.vx * dt; d.y += d.vy * dt;
    let gone = (p.floor && d.y < 0) || d.y < -1 || d.x < -0.5 || d.x > LAB_W + 0.5 || d.y > LAB_H + 2;
    if (!gone) for (const t of s.tanks) {
      if (d.y < t.y - 0.05 || d.y > t.y + t.h + 0.02) continue;
      if (d.x > t.x && d.x < t.x + t.w) {
        if (d.y <= Math.max(labSurf(t), t.y + 0.01)) { t.lvl = Math.min(Math.max(0, t.h - (t._disp || 0)), t.lvl + d.dv / (t.w * LAB_TANK_DZ)); gone = true; break; }
      } else if (Math.abs(d.x - t.x) < 0.03 || Math.abs(d.x - t.x - t.w) < 0.03) { gone = true; break; }
    }
    if (!gone) for (const b of s.bodies) {
      if (sq(d.x - b.x) + sq(d.y - b.y) > b.r * b.r) continue;
      gone = true;
      if (b.fixed || b.held) break;
      const md = 1000 * d.dv, mu = md * b.m / (md + b.m), K0 = labKE(b);
      b.vx += mu * (d.vx - b.vx) / b.m; b.vy += mu * (d.vy - b.vy) / b.m;
      s.wwater = (s.wwater || 0) + labKE(b) - K0; s._wet = true;
      break;
    }
    if (!gone) for (const sg of s.segs) if (distSeg(d.x, d.y, sg.x1, sg.y1, sg.x2, sg.y2) < 0.04) { gone = true; break; }
    if (gone) { drops[i] = drops[drops.length - 1]; drops.pop(); }
  }
}
/* 水槽の壁と底（物体がぶつかる面） */
function labTankSurfaces(s, out) {
  for (const t of s.tanks || []) {
    const x1 = t.x, x2 = t.x + t.w, y1 = t.y, y2 = t.y + t.h;
    out.push({ id: t.id + 'L', kind: 'seg', sg: { x1, y1: y2, x2: x1, y2: y1 }, mu: 0.2 },
      { id: t.id + 'B', kind: 'seg', sg: { x1, y1, x2, y2: y1 }, mu: 0.3 },
      { id: t.id + 'R', kind: 'seg', sg: { x1: x2, y1, x2, y2 }, mu: 0.2 });
  }
}
function labDrawTankBack(g, s, p, st, t) {
  const X1 = st.X(t.x), X2 = st.X(t.x + t.w), Yb = st.Y(t.y), Yt = st.Y(t.y + t.h);
  /* 台にのせた水槽は、床まで脚をつける */
  if (t.y > 0.05) for (const xx of [t.x + 0.12, t.x + t.w - 0.12]) { kMetal(g, st.X(xx) - 3, Yb, 6, st.Y(0) - Yb, '#7d868e', { r: 1.5, vert: true }); }
  D.rect(g, X1, Yt, X2 - X1, Yb - Yt, Theme.dark ? 'rgba(160,200,230,0.05)' : 'rgba(120,170,210,0.07)');
}
function labDrawTankFront(g, s, p, st, t, hi) {
  LAB_TAGOFF = !LAB_TAGP || !!t.notag;
  const X1 = st.X(t.x), X2 = st.X(t.x + t.w), Yb = st.Y(t.y), Yt = st.Y(t.y + t.h), Ys = st.Y(labSurf(t));
  if (Ys < Yb - 0.5 && p.liq === 'simple') {
    const gr = g.createLinearGradient(0, Ys, 0, Yb);
    gr.addColorStop(0, 'rgba(90,170,235,0.34)'); gr.addColorStop(1, 'rgba(30,105,185,0.52)');
    g.save(); g.fillStyle = gr; g.beginPath(); g.moveTo(X1, Yb);
    const n = 24, amp = Math.min(2.2, (Yb - Ys) * 0.3);
    for (let k = 0; k <= n; k++) { const x = X1 + (X2 - X1) * k / n; g.lineTo(x, Ys + amp * Math.sin(k * 1.3 + (s.t || 0) * 3)); }
    g.lineTo(X2, Yb); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(190,230,255,0.9)'; g.lineWidth = 1.6; g.beginPath();
    for (let k = 0; k <= n; k++) { const x = X1 + (X2 - X1) * k / n, y = Ys + amp * Math.sin(k * 1.3 + (s.t || 0) * 3); k ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke(); g.restore();
  }
  /* ガラスの壁 */
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  const ho = 0, Yh = st.Y(t.y + ho);
  const glass = () => { g.beginPath(); g.moveTo(X1, Yt); g.lineTo(X1, Yb); g.lineTo(X2, Yb); if (ho) g.moveTo(X2, Yh); g.lineTo(X2, Yt); };
  glass(); g.strokeStyle = hi || (Theme.dark ? 'rgba(170,200,225,0.75)' : 'rgba(80,115,145,0.8)'); g.lineWidth = hi ? 5 : 4.5; g.stroke();
  glass(); g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.2; g.stroke();
  g.restore();
  D.line(g, X1 + 5, Yt + 6, X1 + 5, Yt + Math.min(40, (Yb - Yt) * 0.4), 'rgba(255,255,255,0.45)', 2);
  if (t.hole > 0 && !ho) D.circle(g, X2, st.Y(t.y + 0.1), 3.2, '#22303b', 'rgba(255,255,255,0.6)', 1);
  labTag(g, `水深 ${fmt(labDepth(t), 2)} m`, X1 + 4, Yt - 8, { size: 11, weight: 700, color: Theme.dark ? '#8fc6ee' : '#1f6fb8', bg: rgba(C('sheet'), 0.8) });
}
function labDrawDrops(g, s, st) {
  const d = s.drops; if (!d || !d.length) return;
  g.save(); g.lineCap = 'round'; g.strokeStyle = Theme.dark ? 'rgba(120,190,245,0.85)' : 'rgba(40,120,205,0.8)'; g.lineWidth = 3.2; g.beginPath();
  for (const q of d) { const X = st.X(q.x), Y = st.Y(q.y); g.moveTo(X, Y); g.lineTo(X - st.L(q.vx * 0.025), Y + st.L(q.vy * 0.025)); }
  g.stroke(); g.restore();
}
function labDrawFaucet(g, s, st, f, hi) {
  LAB_TAGOFF = !LAB_TAGP || !!f.notag;
  const X = st.X(f.x), Y = st.Y(f.y), u = Math.max(8, st.L(0.11)), Yp = st.Y(f.y + 0.38), Xs = st.X(f.x - 0.6);
  g.save(); g.lineCap = 'butt'; g.lineJoin = 'round';
  const pipe = () => { g.beginPath(); g.moveTo(Xs, st.Y(LAB_H) - 2); g.lineTo(Xs, Yp); g.lineTo(X - u, Yp); g.quadraticCurveTo(X, Yp, X, Yp + u); g.lineTo(X, Y); };
  pipe(); g.strokeStyle = hi || '#4b535a'; g.lineWidth = u + 3; g.stroke();
  pipe(); g.strokeStyle = '#aab3bb'; g.lineWidth = u - 1; g.stroke();
  pipe(); g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = u * 0.22; g.stroke();
  g.restore();
  D.rect(g, X - u * 0.75, Y - 3, u * 1.5, 5, '#5d666e');
  /* ハンドル */
  const hx = Xs + (X - Xs) * 0.45, hy = Yp - u / 2;
  D.line(g, hx, hy, hx, hy - u * 0.9, '#5d666e', 3);
  D.rect(g, hx - u * 0.9, hy - u * 1.15, u * 1.8, 5, f.on ? '#3d7bd9' : '#e5484d', '#2c343b', 1);
  labTag(g, f.on ? `${fmt(f.rate, 2)} L/s` : '止めている', hx + u * 1.1, hy - u * 0.9, { size: 11, color: C('ink-2'), bg: rgba(C('sheet'), 0.8) });
}

/* ===== 力学ラボの液体：粒子法（2 次元） =====
   水を小さな粒子の集まりとして計算する（Clavet ほか 2005 の「二重密度緩和」）。
   1. 重力と粘性で速度を変え、位置を進める
   2. まわりの粒子の込み具合（密度）が基準より高ければ押し広げ、低ければ引きよせる（圧力）
   3. 壁・床・コース・物体からはみ出した粒子を押しもどす。物体は押しもどした分の力積を受ける（浮力や水の抵抗は、ここから自然に出てくる）
   4. 動いた距離から速度を求めなおす
   画面の水は、奥行き LIQ_DZ の板のような水を横から見たものとし、物体との力のやりとりでは、
   粒子 1 個の質量を「液体の密度 × 粒子 1 個の面積 × 物体の厚み（球は 4r/3、箱は 2r：体積が同じになる厚み）」とする。 */
/* 粒子の細かさ。間隔 LIQ_S を決めると、ほかの値は「同じ動き方になる」ように比例させて決める
   （影響半径・当たりの半径は LIQ_S に比例、圧力の強さは LIQ_S に比例、2 乗の粘性は LIQ_S に反比例） */
let LIQ_S, LIQ_H, LIQ_PR, LIQ_CAP, LIQ_K, LIQ_KN, LIQ_BETA, LIQ_RHO0, LIQ_DT;
const LIQ_FILL = 0.955;   /* 落ち着いた水の粒子は正方格子より少しつまって並ぶので、その分だけ基準の密度を下げて、水の体積（水面の高さ）を合わせる */
const LIQ_SIG = 10, LIQ_IT = 2, LIQ_DZ = 0.3, LIQ_MARGIN = 1.05, LIQ_HS = 2.33;
const LIQ_RES = { coarse: 0.07, normal: 0.05, fine: 0.04 };
function liqSetRes(S) {
  if (LIQ_S === S) return false;
  LIQ_S = S; LIQ_H = LIQ_HS * S; LIQ_PR = 0.53 * S;
  /* 1 ステップの時間も間隔に比例させる（細かいほど細かく刻む） */
  LIQ_DT = 1 / Math.round(240 * 0.07 / S);
  LIQ_K = 50000 * S; LIQ_KN = 13330 * S; LIQ_BETA = 0.035 / S;
  LIQ_CAP = Math.round(4200 * (0.07 / S) ** 2);
  /* 基準の密度：正方格子に並べたときの値 */
  let r = 0; const n = Math.ceil(LIQ_H / S);
  for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { if (!a && !b) continue; const q = Math.hypot(a, b) * S / LIQ_H; if (q < 1) r += (1 - q) ** 2; }
  LIQ_RHO0 = r * LIQ_FILL;
  return true;
}
liqSetRes(LIQ_RES.normal);

function liqNew() {
  const c = LIQ_CAP;
  return { n: 0, x: new Float64Array(c), y: new Float64Array(c), px: new Float64Array(c), py: new Float64Array(c), vx: new Float64Array(c), vy: new Float64Array(c), jet: new Uint8Array(c), j0: new Float32Array(c), jc: new Float32Array(c), jo: new Float32Array(c), acc: 0, emit: 0, full: false };
}
function liqAdd(L, x, y, vx, vy, jet) {
  if (L.n >= LIQ_CAP) { L.full = true; return false; }
  const i = L.n++; L.x[i] = x; L.y[i] = y; L.px[i] = x; L.py[i] = y; L.vx[i] = vx || 0; L.vy[i] = vy || 0;
  if (!L.jet || !L.j0 || L.jet.length < L.x.length) { const c = L.x.length; L.jet = new Uint8Array(c); L.j0 = new Float32Array(c); L.jc = new Float32Array(c); L.jo = new Float32Array(c); }
  L.jet[i] = jet ? 1 : 0;
  /* 蛇口から出た水：出たときの速さ、流れの中心、中心からのずれ（落ちて速くなると、流れは細くなる） */
  if (jet) { L.j0[i] = Math.hypot(vx || 0, vy || 0); L.jc[i] = jet.cx; L.jo[i] = x - jet.cx; }
  return true;
}
function liqRemove(L, i) {
  const k = --L.n;
  L.x[i] = L.x[k]; L.y[i] = L.y[k]; L.px[i] = L.px[k]; L.py[i] = L.py[k]; L.vx[i] = L.vx[k]; L.vy[i] = L.vy[k]; if (L.jet) { L.jet[i] = L.jet[k]; L.j0[i] = L.j0[k]; L.jc[i] = L.jc[k]; L.jo[i] = L.jo[k]; }
}
/* 水槽を深さ d まで満たす */
function liqFillBox(L, x0, y0, x1, y1) {
  for (let y = y0 + LIQ_S / 2; y < y1; y += LIQ_S) for (let x = x0 + LIQ_S / 2; x < x1 - LIQ_S / 4; x += LIQ_S) if (!liqAdd(L, x, y, 0, 0)) return;
}
/* 近くの粒子をさがすための格子（セルの大きさ LIQ_H） */
function liqGrid(L, G) {
  const n = L.n;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < n; i++) { const x = L.x[i], y = L.y[i]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (!n) { x0 = y0 = 0; x1 = y1 = 1; }
  const nx = Math.max(1, Math.floor((x1 - x0) / LIQ_H) + 1), ny = Math.max(1, Math.floor((y1 - y0) / LIQ_H) + 1), nc = nx * ny;
  if (!G.start || G.start.length < nc + 1) G.start = new Int32Array(nc + 1 + 64);
  if (!G.idx || G.idx.length < LIQ_CAP) { G.idx = new Int32Array(LIQ_CAP); G.cell = new Int32Array(LIQ_CAP); }
  const st = G.start, cell = G.cell, idx = G.idx;
  st.fill(0, 0, nc + 1);
  for (let i = 0; i < n; i++) { const c = Math.floor((L.y[i] - y0) / LIQ_H) * nx + Math.floor((L.x[i] - x0) / LIQ_H); cell[i] = c; st[c + 1]++; }
  for (let c = 0; c < nc; c++) st[c + 1] += st[c];
  const fill = G.fill && G.fill.length >= nc ? G.fill : (G.fill = new Int32Array(nc + 64));
  for (let c = 0; c < nc; c++) fill[c] = st[c];
  for (let i = 0; i < n; i++) idx[fill[cell[i]]++] = i;
  /* 粒子をセルの順に並べかえる（近い粒子がメモリでも近くなり、計算が速くなる） */
  if (!G.tmp || G.tmp.length < LIQ_CAP) G.tmp = new Float64Array(LIQ_CAP);
  const tmp = G.tmp;
  for (const A of [L.x, L.y, L.px, L.py, L.vx, L.vy].concat(L.jet && L.j0 ? [L.jet, L.j0, L.jc, L.jo] : [])) {   /* 噴流の印なども、粒子といっしょに並べかえる */
    for (let k = 0; k < n; k++) tmp[k] = A[idx[k]]; A.set(tmp.subarray(0, n)); }
  for (let k = 0; k < n; k++) idx[k] = k;
  G.x0 = x0; G.y0 = y0; G.nx = nx; G.ny = ny;
  return G;
}
/* 近い粒子の組（i < j）を作る。隣のセルとの組は、半分の向きだけ調べて 1 回ずつにする */
function liqPairs(L, G) {
  const X = L.x, Y = L.y, st = G.start, idx = G.idx, nx = G.nx, ny = G.ny, H2 = (LIQ_H * LIQ_MARGIN) ** 2;
  let cap = G.pa ? G.pa.length : 0, np = 0;
  if (!cap) { cap = 1 << 16; G.pa = new Int32Array(cap); G.pb = new Int32Array(cap); }
  let pa = G.pa, pb = G.pb;
  const push = (i, j) => { if (np >= cap) { cap *= 2; const a = new Int32Array(cap), b = new Int32Array(cap); a.set(pa); b.set(pb); pa = G.pa = a; pb = G.pb = b; } pa[np] = i; pb[np] = j; np++; };
  for (let cy = 0; cy < ny; cy++) for (let cx = 0; cx < nx; cx++) {
    const c = cy * nx + cx, s0 = st[c], s1 = st[c + 1]; if (s0 === s1) continue;
    for (let a = s0; a < s1; a++) {
      const i = idx[a], xi = X[i], yi = Y[i];
      for (let b = a + 1; b < s1; b++) { const j = idx[b], dx = X[j] - xi, dy = Y[j] - yi; if (dx * dx + dy * dy < H2) { if (np >= cap) push(i, j); else { pa[np] = i; pb[np] = j; np++; } } }
      /* 右・右上・上・左上のセル */
      for (let m = 0; m < 4; m++) {
        const qx = cx + LIQ_NBX[m], qy = cy + LIQ_NBY[m]; if (qx < 0 || qx >= nx || qy >= ny) continue;
        const d = qy * nx + qx;
        for (let b = st[d]; b < st[d + 1]; b++) { const j = idx[b], dx = X[j] - xi, dy = Y[j] - yi; if (dx * dx + dy * dy < H2) { if (np >= cap) push(i, j); else { pa[np] = i; pb[np] = j; np++; } } }
      }
    }
  }
  G.np = np;
}
const LIQ_NBX = [1, 1, 0, -1], LIQ_NBY = [0, 1, 1, 1];
/* (x, y) のまわり 3×3 セルの粒子について f(j) を呼ぶ */
function liqNear(G, x, y, f) {
  const cx = Math.floor((x - G.x0) / LIQ_H), cy = Math.floor((y - G.y0) / LIQ_H);
  for (let b = Math.max(0, cy - 1); b <= Math.min(G.ny - 1, cy + 1); b++) for (let a = Math.max(0, cx - 1); a <= Math.min(G.nx - 1, cx + 1); a++) {
    const c = b * G.nx + a; for (let k = G.start[c]; k < G.start[c + 1]; k++) f(G.idx[k]);
  }
}
/* 線分の当たり：線分を格子に分けておく */
function liqSegGrid(segs) {
  const m = new Map(), cs = LIQ_H, key = (a, b) => a * 73856093 ^ b * 19349663;
  for (const sg of segs) {
    const a0 = Math.floor((Math.min(sg[0], sg[2]) - LIQ_PR) / cs), a1 = Math.floor((Math.max(sg[0], sg[2]) + LIQ_PR) / cs);
    const b0 = Math.floor((Math.min(sg[1], sg[3]) - LIQ_PR) / cs), b1 = Math.floor((Math.max(sg[1], sg[3]) + LIQ_PR) / cs);
    if ((a1 - a0 + 1) * (b1 - b0 + 1) > 4000) continue;
    for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const k = key(a, b); let l = m.get(k); if (!l) m.set(k, l = []); l.push(sg); }
  }
  return { m, key, cs };
}
/* 1 ステップ。env = { g, floor, walls, W, H, segs: [[x1,y1,x2,y2],...], bodies: [{x,y,r,box,ang,m,vx,vy,t,fixed}], rho } */
function liqStep(L, env, G) {
  const n0 = L.n, dt = LIQ_DT, g = env.g;
  const X = L.x, Y = L.y, PX = L.px, PY = L.py, VX = L.vx, VY = L.vy;
  for (let i = 0; i < n0; i++) VY[i] -= g * dt;
  for (let i = 0; i < n0; i++) { PX[i] = X[i]; PY[i] = Y[i]; X[i] += VX[i] * dt; Y[i] += VY[i] * dt; }
  liqGrid(L, G); liqPairs(L, G);
  liqRelax(L, G); liqBodies(L, env, G); liqWalls(L, env);
  /* 速度を求めなおす（速すぎる粒子はおさえる）。外へ出た粒子は消す */
  const inv = 1 / dt, JT = L.jet;
  for (let i = n0 - 1; i >= 0; i--) {
    let vx = (X[i] - PX[i]) * inv, vy = (Y[i] - PY[i]) * inv; const v2 = vx * vx + vy * vy;
    if (JT && JT[i] === 1 && (vx - VX[i]) ** 2 + (vy - VY[i]) ** 2 > 0.01) JT[i] = 0;   /* 壁・床・物体に当たった水は、ふつうの水にもどる */
    if (v2 > 400) { const f = 20 / Math.sqrt(v2); vx *= f; vy *= f; }
    VX[i] = vx; VY[i] = vy;
    if (Y[i] < -1 || X[i] < -1 || X[i] > env.W + 1 || Y[i] > env.H + 3 || !(Math.abs(X[i]) < 1e6)) liqRemove(L, i);
  }
}
function liqVisc(L, G) {
  const n0 = L.n, dt = LIQ_DT, H = LIQ_H, H2 = H * H, SIG = LIQ_SIG, BETA = LIQ_BETA;
  const X = L.x, Y = L.y, PX = L.px, PY = L.py, VX = L.vx, VY = L.vy;
  /* 粘性（近づき合う粒子どうしの速度をならし、その分だけ位置も直す） */
  const PA = G.pa, PB = G.pb, np0 = G.np;
  for (let k = 0; k < np0; k++) {
    const i = PA[k], j = PB[k], dx = X[j] - X[i], dy = Y[j] - Y[i], r2 = dx * dx + dy * dy;
    if (r2 >= H2 || r2 < 1e-18) continue;
    const r = Math.sqrt(r2), q = r / H, ux = dx / r, uy = dy / r, u = (VX[i] - VX[j]) * ux + (VY[i] - VY[j]) * uy;
    if (u <= 0) continue;
    const I = dt * (1 - q) * (SIG * u + BETA * u * u) / 2, ix = I * ux, iy = I * uy;
    VX[i] -= ix; VY[i] -= iy; VX[j] += ix; VY[j] += iy;
  }
  /* 速度が変わった分だけ、進めた位置も直す */
  for (let i = 0; i < n0; i++) { X[i] = PX[i] + VX[i] * dt; Y[i] = PY[i] + VY[i] * dt; }
}
function liqRelax(L, G) {
  const n0 = L.n, dt = LIQ_DT, H = LIQ_H, H2 = H * H, iH = 1 / H, K = LIQ_K, KN = LIQ_KN, R2 = 2 * LIQ_RHO0, SIG = LIQ_SIG, BETA = LIQ_BETA;
  const X = L.x, Y = L.y, PX = L.px, PY = L.py, VX = L.vx, VY = L.vy, JT = L.jet || (L.jet = new Uint8Array(L.x.length));
  /* 密度の緩和（圧力）：粒子ごとに密度を求め、まわりの粒子を押す・引く */
  const np = G.np, pa = G.pa, pb = G.pb, rho = G.rho || (G.rho = new Float64Array(LIQ_CAP)), rn = G.rn || (G.rn = new Float64Array(LIQ_CAP));
  if (!G.pr || G.pr.length < pa.length) G.pr = new Float64Array(pa.length);
  const PR = G.pr;
  for (let it = 0; it < LIQ_IT; it++) {
    rho.fill(0, 0, n0); rn.fill(0, 0, n0);
    const visc = it === 0;
    for (let k = 0; k < np; k++) {
      const i = pa[k], j = pb[k], dx = X[j] - X[i], dy = Y[j] - Y[i], r2 = dx * dx + dy * dy;
      if (r2 >= H2) { PR[k] = -1; continue; }
      const r = Math.sqrt(r2), w = 1 - r * iH, w2 = w * w, w3 = w2 * w;
      PR[k] = r; rho[i] += w2; rho[j] += w2; rn[i] += w3; rn[j] += w3;
      /* 1 回目は粘性も（近づき合う粒子どうしの速度をならす） */
      if (visc && r > 1e-9 && !(JT[i] && JT[j]) && !((JT[i] || JT[j]) && (r > 0.9 * LIQ_S || JT[i] === 2 || JT[j] === 2))) {   /* 噴流とほかの水：ふれるほど近づくまでは引きずらない */
        const ux = dx / r, uy = dy / r, u = (VX[i] - VX[j]) * ux + (VY[i] - VY[j]) * uy;
        if (u > 0) { const I = dt * w * (SIG * u + BETA * u * u) / 2, ix = I * ux, iy = I * uy; VX[i] -= ix; VY[i] -= iy; VX[j] += ix; VY[j] += iy; }
      }
    }
    if (visc) for (let i = 0; i < n0; i++) { X[i] = PX[i] + VX[i] * dt; Y[i] = PY[i] + VY[i] * dt; }
    const h2 = dt * dt / 2;
    for (let k = 0; k < np; k++) {
      const r = PR[k]; if (r <= 1e-9) continue;
      const i = pa[k], j = pb[k], dx = X[j] - X[i], dy = Y[j] - Y[i], w = 1 - r * iH;
      /* 蛇口から出たばかりで、まだどこにも当たっていない水（JT = 1）どうしは、押し引きせずにそのまま落ちる。
         押し引きさせると、出た瞬間に横へはじけたり、細い流れが玉に分かれたりする。ほかの水にふれたら、ふつうの水にもどる */
      if (JT[i] && JT[j]) continue;
      if (JT[i] === 2 || JT[j] === 2) continue;   /* 穴から出たばかりの水（JT = 2）：壁ごしに中の水の影響を受けない */
      if (JT[i] || JT[j]) { if (r < 0.9 * LIQ_S) { JT[i] = 0; JT[j] = 0; } else continue; }   /* ほかの水に当たったら（粒子の間隔より近づいたら）ふつうの水に */
      const P = K * (rho[i] + rho[j] - R2), Pn = KN * (rn[i] + rn[j]);
      const D = h2 * (P * w + Pn * w * w) / (4 * r), ddx = D * dx, ddy = D * dy;
      X[j] += ddx; Y[j] += ddy; X[i] -= ddx; Y[i] -= ddy;
    }
  }
}
function liqBodies(L, env, G) {
  const n0 = L.n, dt = LIQ_DT;
  const X = L.x, Y = L.y, PX = L.px, PY = L.py, VX = L.vx, VY = L.vy;
  const rho = G.rho;
  /* 物体：中に入った粒子を外へ押し出す（物体が水を押しのける）。
     物体が受ける力は、浮力（まわりの水面の高さからアルキメデスの原理で求める）と、
     まわりの水との速度の差による抵抗（labWater で計算）。そのために、まわりの水面と水の速度をここで記録する */
  const rho0c = 0.45 * LIQ_RHO0;
  for (const b of env.bodies) {
    const hx = b.hx || b.r, ext = b.box ? Math.hypot(hx, b.r) : b.r, reach = ext + LIQ_PR + 0.03, band = 0.18, c = Math.cos(b.ang || 0), sn = Math.sin(b.ang || 0);
    let cnt = 0, rc = 0, svx = 0, svy = 0, sl = -Infinity, sr = -Infinity, nl = 0, nr = 0, below = 0;
    for (let i = 0; i < n0; i++) {
      const dx0 = X[i] - b.x, dy0 = Y[i] - b.y;
      if (dy0 < -ext - 0.3 || Math.abs(dx0) > reach + band) continue;
      /* 水面：物体のすぐ左・右の帯の中で、いちばん高い（まわりに粒子がある）粒子 */
      if (rho[i] > rho0c) {
        if (dx0 < -ext && dx0 > -ext - band) { nl++; if (Y[i] > sl) sl = Y[i]; }
        else if (dx0 > ext && dx0 < ext + band) { nr++; if (Y[i] > sr) sr = Y[i]; }
        else if (Math.abs(dx0) <= ext && dy0 < 0) below++;
      }
      if (Math.abs(dx0) > reach + 0.2 || Math.abs(dy0) > reach + 0.2) continue;
      let pen, nx, ny;
      if (!b.box) { const d = Math.sqrt(dx0 * dx0 + dy0 * dy0) || 1e-9; pen = b.r + LIQ_PR - d; nx = dx0 / d; ny = dy0 / d; }
      else {
        const lx = dx0 * c + dy0 * sn, ly = -dx0 * sn + dy0 * c, qx = Math.abs(lx) - hx, qy = Math.abs(ly) - b.r;
        let ex, ey, d;
        if (qx > 0 || qy > 0) { const ox = Math.max(qx, 0), oy = Math.max(qy, 0); d = Math.sqrt(ox * ox + oy * oy) || 1e-9; ex = Math.sign(lx) * ox / d; ey = Math.sign(ly) * oy / d; }
        else if (qx > qy) { d = qx; ex = Math.sign(lx) || 1; ey = 0; } else { d = qy; ex = 0; ey = Math.sign(ly) || 1; }
        pen = LIQ_PR - d;
        nx = ex * c - ey * sn; ny = ex * sn + ey * c;
      }
      /* まわりの流れの速さは、物体にふれている粒子（物体といっしょに動かされる）ではなく、少しはなれた輪の中の粒子で求める */
      if (pen < -0.03) { if (pen > -0.2) { rc++; svx += VX[i]; svy += VY[i]; } continue; }
      cnt++;
      if (pen > 0) { X[i] += nx * pen; Y[i] += ny * pen; }
    }
    const sides = (nl >= 2 ? 1 : 0) + (nr >= 2 ? 1 : 0);
    b.surf = sides ? ((nl >= 2 ? sl : 0) + (nr >= 2 ? sr : 0)) / sides + LIQ_S / 2 : null;
    b.wet = cnt; b.ufx = rc ? svx / rc : 0; b.ufy = rc ? svy / rc : 0;
  }
}
function liqWalls(L, env) {
  const n0 = L.n, dt = LIQ_DT;
  const X = L.x, Y = L.y, PX = L.px, PY = L.py, VX = L.vx, VY = L.vy;
  /* 線分（水槽の壁・コース） */
  const SG = env.sgrid;
  for (let i = 0; i < n0; i++) {
    let x = X[i], y = Y[i];
    if (SG) {
      const k1 = SG.key(Math.floor(x / SG.cs), Math.floor(y / SG.cs)), k0 = SG.key(Math.floor(PX[i] / SG.cs), Math.floor(PY[i] / SG.cs));
      let l = SG.m.get(k1);
      /* 前の位置のセルの線分も調べる（速く動いて、線分のないセルまで飛びこえたとき） */
      if (k0 !== k1) { const l0 = SG.m.get(k0); if (l0) l = l ? l.concat(l0.filter(q => !l.includes(q))) : l0; }
      if (l) for (const sg of l) {
        const ax = sg[0], ay = sg[1], ex = sg[2] - ax, ey = sg[3] - ay, L2 = ex * ex + ey * ey || 1e-12;
        /* すりぬけ：前の位置から今の位置への動きが線分を横切ったら、前の側にもどす */
        const ox = PX[i], oy = PY[i], s1 = ex * (oy - ay) - ey * (ox - ax), s2 = ex * (y - ay) - ey * (x - ax);
        if (s1 * s2 < 0) {
          const t = s1 / (s1 - s2), cx = ox + (x - ox) * t, cy = oy + (y - oy) * t, u = ((cx - ax) * ex + (cy - ay) * ey) / L2;
          if (u >= 0 && u <= 1) { const Ln = Math.sqrt(L2), nx = -ey / Ln * Math.sign(s1), ny = ex / Ln * Math.sign(s1); x = cx + nx * LIQ_PR; y = cy + ny * LIQ_PR; continue; }
        }
        const u = clamp(((x - ax) * ex + (y - ay) * ey) / L2, 0, 1), cx = ax + ex * u, cy = ay + ey * u, dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
        if (d < LIQ_PR) {
          let nx, ny;
          if (d > 1e-9) { nx = dx / d; ny = dy / d; } else { const Ln = Math.sqrt(L2); nx = -ey / Ln * (Math.sign(s1) || 1); ny = ex / Ln * (Math.sign(s1) || 1); }
          x = cx + nx * LIQ_PR; y = cy + ny * LIQ_PR;
          /* 壁にそって少しだけ摩擦 */
          const tx = ny * -1, ty = nx, vt = (x - ox) * tx + (y - oy) * ty; x -= tx * vt * 0.02; y -= ty * vt * 0.02;
        }
      }
    }
    if (env.floor && y < LIQ_PR) { y = LIQ_PR; x -= (x - PX[i]) * 0.05; }
    if (env.walls) { if (x < LIQ_PR) x = LIQ_PR; if (x > env.W - LIQ_PR) x = env.W - LIQ_PR; }
    X[i] = x; Y[i] = y;
  }
}

/* ----- 力学ラボとのつなぎ ----- */
const labLiqRho = s => (s.tanks[0] ? s.tanks[0].rho : 1000);
/* 粒子のときの側面の穴の高さ：面積 a（cm²）÷ 奥行き。ただし粒子が通れる大きさ以上にする */
/* 側面の下の穴（底から 10 cm）：穴は粒子の間隔より小さいので、壁は閉じたまま、Q ＝ a√(2gh)（トリチェリの定理）で出る体積の分だけ、
   穴にいちばん近い粒子を外へ速さ √(2gh) で出す（壁を粒子が通れるまで開けると、穴の面積を変えても出る量が変わらなかった） */
function labHoleFlow(s, p) {
  const L = s.liq;
  for (const t of s.tanks) {
    const h = labDepth(t) - 0.1; if (!(t.hole > 0 && h > 0 && p.g > 0)) { t._qout = 0; t._vout = 0; continue; }
    const v = Math.sqrt(2 * p.g * h), hx = t.x + t.w, hy = t.y + 0.1; t._vout = v; t._qout = t.hole * 1e-4 * v;
    t._hq = Math.min(4, (t._hq || 0) + LIQ_DT * t._qout / (LAB_TANK_DZ * LIQ_S * LIQ_S));
    for (let i = 0; i < L.n; i++) if (L.jet && L.jet[i] === 2 && (L.x[i] > hx + 2.6 * LIQ_S || L.x[i] < hx)) L.jet[i] = 1;
    let k = 0;
    while (t._hq >= 1) {
      let b = -1, bd = (4 * LIQ_S) ** 2; for (let i = 0; i < L.n; i++) { const x = L.x[i]; if (x >= hx || x < hx - 4 * LIQ_S) continue; const d = (x - hx) ** 2 + (L.y[i] - hy) ** 2; if (d < bd) { bd = d; b = i; } }
      if (b < 0) break; t._hq -= 1;
      liqRemove(L, b); if (liqAdd(L, hx + LIQ_S * (0.7 + 0.8 * k), hy, v, 0, { cx: 0 })) { const q = L.n - 1; L.j0[q] = 0; L.jet[q] = 2; L.jc[q] = hx; L.jo[q] = clamp(t.hole * 1e-4 / LAB_TANK_DZ, 0.015, 0.2); } k++;   /* 噴流：何かに当たるまで、ほかの水と引き合わない（j0 ＝ 0 なら流れの幅も変えない。描くために、穴の x 座標と流れの太さを覚えておく） */
    }
  }
}
function labBodyInShape(b, x, y) {
  if (b.shape !== 'box') return Math.hypot(x - b.x, y - b.y) < b.r + LIQ_PR * 0.5;
  const c = Math.cos(b.ang || 0), sn = Math.sin(b.ang || 0), dx = x - b.x, dy = y - b.y;
  return Math.abs(dx * c + dy * sn) < b.r + LIQ_PR * 0.5 && Math.abs(-dx * sn + dy * c) < b.r + LIQ_PR * 0.5;
}
/* 水槽の水（いまの深さ）を粒子にする */
function labLiqInit(s) {
  const L = liqNew();
  for (const t of s.tanks) {
    const d = Math.min(t.h, labDepth(t)); if (d < LIQ_S * 0.6) continue;
    liqFillBox(L, t.x, t.y, t.x + t.w, t.y + d);
  }
  for (let i = L.n - 1; i >= 0; i--) if (s.bodies.some(b => labBodyInShape(b, L.x[i], L.y[i]))) liqRemove(L, i);
  s.liq = L; s._liqG = {}; s._liqAcc = 0;
}
function labLiqDepths(s) {
  const L = s.liq; if (!L) return;
  const rho = s._liqG && s._liqG.rho, thr = 0.45 * LIQ_RHO0;
  for (const t of s.tanks) {
    /* 水面の高さ：水槽を細い列に分け、列ごとのいちばん上の粒子（しぶきは除く）の高さを平均する */
    const x0 = t.x, x1 = t.x + t.w, y0 = t.y, y1 = t.y + t.h + 0.3, nb = Math.max(1, Math.round(t.w / LIQ_S)), top = new Float64Array(nb).fill(-1);
    let n = 0;
    for (let i = 0; i < L.n; i++) {
      const x = L.x[i], y = L.y[i]; if (x <= x0 || x >= x1 || y <= y0 || y >= y1) continue;
      n++; if (rho && rho[i] < thr) continue;
      const k = Math.min(nb - 1, Math.floor((x - x0) / t.w * nb)); if (y > top[k]) top[k] = y;
    }
    /* 蛇口から落ちてくる水の筋やしぶきを水面と数えないように、高いほうと低いほうの 12 % ずつの列を除いて平均する */
    const hs = [...top].filter(v => v >= 0).sort((a, b) => a - b), cut = Math.floor(hs.length * 0.12); let sum = 0, cnt = 0; for (let k = cut; k < hs.length - cut; k++) { sum += hs[k]; cnt++; }
    t._pd = clamp(cnt >= Math.min(3, nb) ? sum / cnt + LIQ_S / 2 - t.y : (n * LIQ_S * LIQ_S) / t.w, 0, t.h);
    if (n === 0) t._pd = 0;
  }
}
/* 計算のしかたを切りかえる：粒子 → 平らな水面（いまの深さ）、平らな水面 → 粒子 */
function labLiqSwitch(s, p) {
  if (p.liq === 'simple') {
    for (const t of s.tanks) {
      if (t._pd !== undefined) {
        /* 平らな水面の計算では、物体が押しのけた分を別に足すので、その分を引いておく */
        let V = 0; for (const b of s.bodies) if (labTankOf(s, b) === t) V += labVsub(b, t.y + t._pd - (b.y - b.r));
        t.lvl = clamp(t._pd - V / (t.w * LAB_TANK_DZ), 0, t.h);
      }
      delete t._pd;
    }
    s.liq = null;
  }
  else { s.drops = []; labLiqInit(s); for (const t of s.tanks) t._disp = 0; }
  for (const b of s.bodies) { b.surf = null; b.wet = 0; }
}
function labLiqStep(s, p, dt) {
  if (s._fast || (!s.tanks.length && !s.faucets.length && !(s.liq && s.liq.n))) return;
  /* 粒子の細かさを変えたら、いまの水位のまま粒子を作りなおす */
  if (liqSetRes(LIQ_RES[p.liqres] || LIQ_RES.normal) && s.liq) labLiqInit(s);
  if (!s.liq) labLiqInit(s);
  s._liqAcc = (s._liqAcc || 0) + dt;
  while (s._liqAcc >= LIQ_DT - 1e-12) { s._liqAcc -= LIQ_DT; labLiqStep1(s, p); }
}
function labLiqStep1(s, p) {
  const L = s.liq;
  /* 蛇口：1 秒あたり Q ÷（奥行き × 粒子 1 個の面積）個の粒子を出す */
  for (const f of s.faucets) {
    if (!f.on || f.rate <= 0) continue;
    /* 口の幅（約 10 cm）に k 個ずつ並べて出す。出る速さは、流量 ÷（口の幅 × 奥行き） */
    const k = Math.max(1, Math.round(0.1 / LIQ_S)), Q2 = f.rate * 1e-3 / LIQ_DZ, v0 = clamp(Q2 / (k * LIQ_S), 0.6, 6);
    f._t = (f._t || 0) + LIQ_DT * Q2 / (LIQ_S * LIQ_S);
    while (f._t >= k) {
      f._t -= k; s._nd = ((s._nd || 0) + 0.618034) % 1;
      for (let m = 0; m < k; m++) liqAdd(L, f.x + (m - (k - 1) / 2) * LIQ_S, f.y - 0.03, 0, -v0, { cx: f.x });
    }
  }
  labHoleFlow(s, p);
  /* 当たる線分：水槽の壁・直線・ベルト・曲線 */
  const segs = [];
  for (const t of s.tanks) {
    const x1 = t.x, x2 = t.x + t.w, y1 = t.y, y2 = t.y + t.h;
    segs.push([x1, y2, x1, y1], [x1, y1, x2, y1], [x2, y1, x2, y2]);
  }
  for (const sg of s.segs) segs.push([sg.x1, sg.y1, sg.x2, sg.y2]);
  for (const c of s.curves) { const P = labCurvePoly(c).pts; for (let i = 1; i < P.length; i++) segs.push([P[i - 1][0], P[i - 1][1], P[i][0], P[i][1]]); }
  const bodies = s.bodies.filter(b => !b.held || true).map(b => ({ x: b.x, y: b.y, r: b.r, hx: labHX(b), box: b.shape === 'box', ang: b.ang || 0, ref: b }));
  liqStep(L, { g: p.g, floor: p.floor, walls: p.walls, W: LAB_W, H: LAB_H, sgrid: liqSegGrid(segs), bodies, rho: labLiqRho(s) }, s._liqG);
  /* 蛇口から出て落ちている水：連続の式（幅 × 速さ ＝ 一定）のとおりに、速くなった分だけ流れの幅をせばめる */
  if (L.jet) for (let i = 0; i < L.n; i++) if (L.jet[i] && L.j0[i] > 0) {
    const r = clamp(L.j0[i] / (Math.hypot(L.vx[i], L.vy[i]) || 1e-9), 0.12, 1), x = L.jc[i] + L.jo[i] * r;
    L.px[i] += x - L.x[i]; L.x[i] = x;
  }
  for (const q of bodies) { q.ref.surf = q.surf; q.ref.wet = q.wet; q.ref.ufx = q.ufx; q.ref.ufy = q.ufy; }
  labLiqDepths(s);
}
/* 粒子のときの浮力と、まわりの水から受ける力 */
function labWaterPart(s, p, b) {
  if (b.surf == null && !b.wet) return null;
  /* 水槽の中では、水槽全体の平均の水面（物体が押しのけた分をふくむ）を使う。物体自身が立てた波で浮力が増えたり減ったりしないようにするため */
  const t = labTankOf(s, b), sf = t && t._pd !== undefined ? labSurf(t) : b.surf;
  /* 剛体の箱は、傾いた形のまま水につかった部分を求め、浮心に浮力を加える */
  const S = sf != null && b.shape === 'box' && labRot(b) ? labBoxSub(b, sf) : null;
  const V = sf == null ? 0 : S ? S.A * 2 * b.r : labVsub(b, sf - (b.y - b.r)), fr = V / labVol(b);
  /* 水にふれている割合（流れに当たる面積の目安）：つかっている割合か、まわりの粒子の数の多いほう */
  const fw = Math.max(fr, Math.min(0.6, (b.wet || 0) * LIQ_S / 2.1));
  if (fw <= 0) return null;
  const ux = b.ufx || 0, uy = b.ufy || 0, rv = Math.hypot(b.vx - ux, b.vy - uy), A = Math.PI * b.r * b.r, rho = labLiqRho(s), cd = s.tanks[0] ? s.tanks[0].cd : 0.8;
  const c = Math.min(rho * A * (0.5 * cd * rv + 0.5) * fw, 0.8 * b.m / (s._dt || 1 / 480));
  if (S && V > 0) { const by = rho * p.g * V, cw = Math.min(c * (labHX(b) ** 2 + b.r * b.r) / 3, 0.8 * labI(b) / (s._dt || 1 / 480)); return { V, fr, by, c, ux, uy, tq: by * (S.x - b.x), cw, bx: S.x, byy: S.y }; }
  return { V, fr, by: rho * p.g * V, c, ux, uy };
}
/* 水の描き方：粒子のまわりに「水らしさ」の場を作り、その値が一定の線（等値線）で水面を描く（マーチング・スクエア法）。
   粒子の丸が並んだ見た目ではなく、なめらかな水面になる */
function labDrawLiq(g, s, st) {
  const L = s.liq; if (!L || !L.n) return;
  const n = L.n, PXs = L.x, PYs = L.y, S = LIQ_S, R = 2 * S, R2 = R * R, c = Math.max(S * 0.6, 3 / st.view.scale);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < n; i++) { const x = PXs[i], y = PYs[i]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  x0 -= R + c; y0 -= R + c; x1 += R + c; y1 += R + c;
  const nx = Math.ceil((x1 - x0) / c) + 1, ny = Math.ceil((y1 - y0) / c) + 1;
  if (nx * ny > 4e6) return;
  if (!s._lf || s._lf.length < nx * ny) s._lf = new Float32Array(nx * ny);
  const F = s._lf; F.fill(0, 0, nx * ny);
  const rc = Math.ceil(R / c);
  for (let i = 0; i < n; i++) {
    const fx = (PXs[i] - x0) / c, fy = (PYs[i] - y0) / c, ci = Math.round(fx), cj = Math.round(fy);
    for (let b = cj - rc; b <= cj + rc; b++) {
      const dy = (b - fy) * c, dy2 = dy * dy; if (dy2 >= R2) continue;
      const row = b * nx;
      for (let a = ci - rc; a <= ci + rc; a++) { const dx = (a - fx) * c, d2 = dx * dx + dy2; if (d2 < R2) { const w = 1 - d2 / R2; F[row + a] += w * w; } }
    }
  }
  /* 水の中の値（粒子が間隔 S で並んだとき）の 0.45 倍を水面とする */
  const iso = 0.45 * Math.PI * R2 / (3 * S * S);
  const X = a => st.X(x0 + a * c), Y = b => st.Y(y0 + b * c);
  const area = new Path2D(), line = new Path2D();
  const cx = [0, 1, 1, 0], cy = [0, 0, 1, 1];
  for (let b = 0; b < ny - 1; b++) {
    let run = -1;
    for (let a = 0; a < nx - 1; a++) {
      const f0 = F[b * nx + a], f1 = F[b * nx + a + 1], f2 = F[(b + 1) * nx + a + 1], f3 = F[(b + 1) * nx + a];
      const full = f0 >= iso && f1 >= iso && f2 >= iso && f3 >= iso;
      if (full) { if (run < 0) run = a; continue; }
      if (run >= 0) { area.rect(X(run), Y(b + 1), X(a) - X(run), Y(b) - Y(b + 1)); run = -1; }
      if (f0 < iso && f1 < iso && f2 < iso && f3 < iso) continue;
      const v = [f0, f1, f2, f3];
      /* 角を順にたどり、中の角と、値が iso になる辺上の点で多角形を作る */
      const pts = [], ed = [];
      for (let k = 0; k < 4; k++) {
        const k2 = (k + 1) & 3, va = v[k], vb = v[k2];
        if (va >= iso) pts.push([X(a + cx[k]), Y(b + cy[k])]);
        if ((va >= iso) !== (vb >= iso)) {
          const t = (iso - va) / (vb - va), q = [X(a + cx[k] + (cx[k2] - cx[k]) * t), Y(b + cy[k] + (cy[k2] - cy[k]) * t)];
          pts.push(q); ed.push(q);
        }
      }
      area.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) area.lineTo(pts[k][0], pts[k][1]); area.closePath();
      for (let k = 0; k + 1 < ed.length; k += 2) { line.moveTo(ed[k][0], ed[k][1]); line.lineTo(ed[k + 1][0], ed[k + 1][1]); }
    }
    if (run >= 0) area.rect(X(run), Y(b + 1), X(nx - 1) - X(run), Y(b) - Y(b + 1));
  }
  const dark = Theme.dark;
  const gr = g.createLinearGradient(0, st.Y(3), 0, st.Y(0));
  gr.addColorStop(0, dark ? 'rgba(110,185,245,0.6)' : 'rgba(90,170,235,0.55)'); gr.addColorStop(1, dark ? 'rgba(40,110,200,0.75)' : 'rgba(25,100,185,0.66)');
  g.save();
  g.fillStyle = gr; g.fill(area);
  g.strokeStyle = dark ? 'rgba(190,230,255,0.9)' : 'rgba(200,235,255,0.95)'; g.lineWidth = 1.6; g.lineCap = 'round'; g.stroke(line);
  /* まばらな粒子（水の筋・しぶき）は、動く向きに少しのばした線で描き、つながった水の流れに見せる */
  const rho = s._liqG && s._liqG.rho, thr = 0.6 * LIQ_RHO0, sw = Math.max(1.5, st.L(S * 1.2));
  const streak = new Path2D(), jets = []; let any = false;
  for (let i = 0; i < n; i++) {
    const vx = L.vx[i], vy = L.vy[i], jet = L.jet && L.jet[i];
    if (!rho || (!jet && rho[i] >= thr)) continue;
    const Xp = st.X(PXs[i]), Yp = st.Y(PYs[i]);
    /* 蛇口から出て落ちている水：うしろ（来た向き）へのばして、となりの粒とつなぐ。
       はねたしぶき：ほとんどのばさない小さな粒（のばすと、はねた向きにそろった線が矢印のように見える） */
    const tl = jet ? 0.04 : Math.min(0.01, 0.3 * S / (Math.hypot(vx, vy) + 1e-9));
    if (jet && L.j0 && !L.j0[i]) {   /* 側面の穴から出た水：1 つ前に出た粒までとどく長さ（穴より中へはのばさない） */
      const wd = L.jo[i], vh = Math.max(0.05, vx), tj = Math.max(0, Math.min(1.25 * S * S / (wd * vh), (PXs[i] - L.jc[i]) / vh));
      jets.push([Xp, Yp, Xp - st.L(vx * tj), Yp + st.L(vy * tj) + 0.01, Math.max(1.5, st.L(wd * vh / Math.max(vh, Math.hypot(vx, vy))))]); continue;
    }
    if (jet && L.j0) {
      /* 流れの幅：出たときの幅 × 出たときの速さ ÷ いまの速さ */
      const r = clamp(L.j0[i] / (Math.hypot(vx, vy) || 1e-9), 0.12, 1);
      /* 線の長さ：となりの粒（同じ時間あとに出た粒）までとどく長さ（出たときの間隔 S ÷ 出たときの速さ だけの時間に進む距離） */
      const tj = 1.1 * S / Math.max(L.j0[i], 0.3);
      jets.push([Xp, Yp, Xp - st.L(vx * tj), Yp + st.L(vy * tj) + 0.01, Math.max(1.2, st.L(S * 1.15 * r))]); continue;
    }
    streak.moveTo(Xp, Yp); streak.lineTo(Xp - st.L(vx * tl), Yp + st.L(vy * tl) + 0.01); any = true;
  }
  if (any) { g.strokeStyle = dark ? 'rgba(110,185,245,0.7)' : 'rgba(70,155,230,0.7)'; g.lineWidth = sw; g.stroke(streak); }
  if (jets.length) {
    /* 太さごとにまとめて描く（同じ色で重ねても濃くならないよう、1 本の道としてまとめる） */
    g.strokeStyle = dark ? 'rgba(110,185,245,0.72)' : 'rgba(70,155,230,0.72)';
    const by = new Map(); for (const q of jets) { const w = Math.round(q[4] * 2) / 2; let P = by.get(w); if (!P) by.set(w, P = new Path2D()); P.moveTo(q[0], q[1]); P.lineTo(q[2], q[3]); }
    for (const [w, P] of by) { g.lineWidth = w; g.stroke(P); }
  }
  g.restore();
}

