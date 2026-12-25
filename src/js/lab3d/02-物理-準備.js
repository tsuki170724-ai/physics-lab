/* ================= 3D ラボの物理（2D ラボの計算を立体に広げたもの） =================
   座標：x 右（0〜10 m）、y 上（0〜6 m）、z 手前（奥行き）。2D ラボの図は z = 0 の面。 */
const LAB_W = 10, LAB_H = 6, ZW = 3;          // 前後の壁は z = ±ZW
const DEG = Math.PI / 180, TAU = Math.PI * 2, KC = 8.99e9;
const sq = x => x * x;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const LAB_FWIN = 1 / 60, LAB_DROP_DT = 1 / 60;

/* ----- 小さなベクトルと四元数 ----- */
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qnorm = q => { const n = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / n, q[1] / n, q[2] / n, q[3] / n]; };
const qaxis = (ax, ay, az, th) => { const s = Math.sin(th / 2); return [ax * s, ay * s, az * s, Math.cos(th / 2)]; };
function qrot(q, x, y, z) {
  const qx = q[0], qy = q[1], qz = q[2], qw = q[3];
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  return [x + qw * tx + qy * tz - qz * ty, y + qw * ty + qz * tx - qx * tz, z + qw * tz + qx * ty - qy * tx];
}
const qinv = q => [-q[0], -q[1], -q[2], q[3]];
function qFromTo(a, b) { // a, b：単位ベクトル
  const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  if (d < -0.999999) return [1, 0, 0, 0];
  const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  return qnorm([c[0], c[1], c[2], 1 + d]);
}
function qslerp(a, b, t) {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  if (d < 0) { b = b.map(x => -x); d = -d; }
  if (d > 0.9995) return qnorm(a.map((x, i) => x + (b[i] - x) * t));
  const th = Math.acos(d), s = Math.sin(th);
  const ka = Math.sin((1 - t) * th) / s, kb = Math.sin(t * th) / s;
  return a.map((x, i) => x * ka + b[i] * kb);
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/* ----- 世界 ----- */
function labWorld() { return { bodies: [], anchors: [], pulleys: [], links: [], joints: [], segs: [], curves: [], rails: [], tanks: [], faucets: [], zones: [], gates: [], fsurfs: [], drops: [], heat: 0, t: 0, nid: 1, hist: [], comTr: [], comSb: [] }; }
function labId(s, prefix) { return `${prefix}${s.nid++}`; }
const LAB_SHAPE_KEYS = ['ball', 'box', 'wheel', 'cyl'];
const labHX = b => b.r * (b.shape === 'box' ? (b.asp || 1) : 1);
const labHY = b => b.r;
const labHZ = b => b.r;
const labHM = b => (b.isCart ? b.hm : b.shape === 'cyl' ? Math.hypot(b.r, b.hl > 0 ? b.hl : b.r * 0.6) : Math.max(labHX(b), labHY(b), labHZ(b)));
/* 正二十面体を 1 回分割した球面の点・三角形・辺 */
const LAB_ICO = {};
function labIco(lv = 1) {
  if (LAB_ICO[lv]) return LAB_ICO[lv];
  const t = (1 + Math.sqrt(5)) / 2, V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(v => { const l = Math.hypot(...v); return v.map(x => x / l); });
  let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const mid = new Map(), m = (a, b) => { const k = a < b ? a + ',' + b : b + ',' + a; if (mid.has(k)) return mid.get(k); const v = [0, 1, 2].map(i => V[a][i] + V[b][i]), l = Math.hypot(...v); V.push(v.map(x => x / l)); mid.set(k, V.length - 1); return V.length - 1; };
  for (let k = 0; k < lv; k++) { const F2 = []; for (const [a, b, c] of F) { const ab = m(a, b), bc = m(b, c), ca = m(c, a); F2.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); } F = F2; }
  const E = new Set(); for (const [a, b, c] of F) for (const [p, q] of [[a, b], [b, c], [c, a]]) E.add(p < q ? p + ',' + q : q + ',' + p);
  return (LAB_ICO[lv] = { V, F, E: [...E].map(k => k.split(',').map(Number)) });
}
/* 柔らかい物体（ゴムまり）：玉を球面にならべ（中心にも 1 個）、もとの形にもどろうとする力（シェイプマッチング）と、
   表面にそったばね（となりどうし）でまとめる。2D ラボと同じ式：F_i ＝ −K(x_i − c − R q_i)、U ＝ ½K Σ|x_i − c − R q_i|² */
function labSoftNew(s, o) {
  const R = o.R || 0.35, M = o.M || 0.5, e = o.e ?? 0.5, mu = o.mu ?? 0.6, tag = labId(s, 'sf'), I = labIco(o.fine ? 2 : 1), N = I.V.length;
  const rn = R * (o.fine ? 0.09 : 0.17), Rp = R - rn, m = M / (N + 1), q = (o.q || 0) / (N + 1), z = o.z || 0;
  const cen = labBody(s, { x: o.x, y: o.y, z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, m, r: rn * 0.9, e, mu, q, soft: tag, softR: R, softN: N, softD: 3, softF: o.fine ? true : undefined, softK: o.K || 6000, softC: o.c ?? 0.15, sq: [0, 0, 0] });
  I.V.forEach((v, i) => labBody(s, { x: o.x + Rp * v[0], y: o.y + Rp * v[1], z: z + Rp * v[2], vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, m, r: rn, e, mu, q, soft: tag, softI: i, sq: [Rp * v[0], Rp * v[1], Rp * v[2]] }));
  s._jset = null; return cen;
}
function labSoftGroups(s) {
  const G = new Map();
  for (const b of s.bodies) if (b.soft && b.sq) { let g = G.get(b.soft); if (!g) G.set(b.soft, g = { cen: null, ring: [] }); if (b.softR) g.cen = b; else g.ring[b.softI] = b; }
  const out = []; for (const g of G.values()) if (g.cen && g.ring.length >= 4 && g.ring.every(Boolean)) out.push(g); return out;
}
/* いちばんよく重なる回転（3 次元の極分解）。前の答えから始めて少しずつ回す（Müller ほかの方法） */
function softRot(A, q0) {
  let q = q0 ? q0.slice() : [0, 0, 0, 1];
  for (let it = 0; it < 12; it++) {
    const c0 = qrot(q, 1, 0, 0), c1 = qrot(q, 0, 1, 0), c2 = qrot(q, 0, 0, 1), a0 = [A[0], A[3], A[6]], a1 = [A[1], A[4], A[7]], a2 = [A[2], A[5], A[8]];
    const w = [0, 1, 2].map(k => cross(c0, a0)[k] + cross(c1, a1)[k] + cross(c2, a2)[k]), den = Math.abs(dot(c0, a0) + dot(c1, a1) + dot(c2, a2)) + 1e-12;
    const om = w.map(x => x / den), ang = Math.hypot(...om); if (ang < 1e-9) break;
    q = qnorm(qmul(qaxis(om[0] / ang, om[1] / ang, om[2] / ang, ang), q));
  }
  return q;
}
function labSoftForces(s, heatDt) {
  let U = 0;
  for (const g of labSoftGroups(s)) {
    const all = [g.cen, ...g.ring], n = all.length, K = (g.cen.softK || 6000) / n, zt = clamp(g.cen.softC ?? 0.15, 0, 1), ce = zt * 2 * Math.sqrt(K * g.ring[0].m), Cd = 0.1 * ce;
    if (heatDt) s._diss = true;
    let M = 0; const c = [0, 0, 0], v = [0, 0, 0];
    for (const b of all) { M += b.m; c[0] += b.m * b.x; c[1] += b.m * b.y; c[2] += b.m * b.z; v[0] += b.m * b.vx; v[1] += b.m * b.vy; v[2] += b.m * b.vz; }
    for (let k = 0; k < 3; k++) { c[k] /= M; v[k] /= M; }
    const A = [0, 0, 0, 0, 0, 0, 0, 0, 0], L = [0, 0, 0], I = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (const b of all) {
      const r = [b.x - c[0], b.y - c[1], b.z - c[2]], u = [b.vx - v[0], b.vy - v[1], b.vz - v[2]], rr = dot(r, r);
      for (let a = 0; a < 3; a++) for (let k = 0; k < 3; k++) { A[3 * a + k] += b.m * r[a] * b.sq[k]; I[3 * a + k] += b.m * ((a === k ? rr : 0) - r[a] * r[k]); }
      const lc = cross(r, u); L[0] += b.m * lc[0]; L[1] += b.m * lc[1]; L[2] += b.m * lc[2];
    }
    const q = g.cen._sqr = softRot(A, g.cen._sqr);
    /* 全体の角速度 ω ＝ I⁻¹L（減衰は、全体の並進と回転からのずれだけにかける） */
    const det = I[0] * (I[4] * I[8] - I[5] * I[7]) - I[1] * (I[3] * I[8] - I[5] * I[6]) + I[2] * (I[3] * I[7] - I[4] * I[6]);
    let om = [0, 0, 0];
    if (Math.abs(det) > 1e-18) { const iv = [I[4] * I[8] - I[5] * I[7], I[2] * I[7] - I[1] * I[8], I[1] * I[5] - I[2] * I[4], I[5] * I[6] - I[3] * I[8], I[0] * I[8] - I[2] * I[6], I[2] * I[3] - I[0] * I[5], I[3] * I[7] - I[4] * I[6], I[1] * I[6] - I[0] * I[7], I[0] * I[4] - I[1] * I[3]].map(x => x / det); om = [0, 1, 2].map(a => iv[3 * a] * L[0] + iv[3 * a + 1] * L[1] + iv[3 * a + 2] * L[2]); }
    for (const b of all) {
      const R0 = qrot(q, b.sq[0], b.sq[1], b.sq[2]), d = [b.x - c[0] - R0[0], b.y - c[1] - R0[1], b.z - c[2] - R0[2]];
      U += 0.5 * K * dot(d, d);
      if (b.fixed || b.held) continue;
      b.fox -= K * d[0]; b.foy -= K * d[1]; b.foz -= K * d[2];
      if (Cd > 0) { const r = [b.x - c[0], b.y - c[1], b.z - c[2]], wr = cross(om, r), u = [b.vx - v[0] - wr[0], b.vy - v[1] - wr[1], b.vz - v[2] - wr[2]]; b.fox -= Cd * u[0]; b.foy -= Cd * u[1]; b.foz -= Cd * u[2]; }
    }
    /* 表面のばね（球面の三角形の辺） */
    /* となりどうしの速さの差を弱める減衰（表面が細かく波打つのを止める。中の減衰 ζ が 0 なら、はたらかない） */
    for (const [ia, ib] of labIco(g.cen.softF ? 2 : 1).E) {
      const P0 = g.ring[ia], P1 = g.ring[ib]; if (!P0 || !P1) continue;
      const L0 = Math.hypot(P1.sq[0] - P0.sq[0], P1.sq[1] - P0.sq[1], P1.sq[2] - P0.sq[2]), dx = P1.x - P0.x, dy = P1.y - P0.y, dz = P1.z - P0.z, dd = Math.hypot(dx, dy, dz) || 1e-9, f = K * (dd - L0);
      U += 0.5 * K * (dd - L0) ** 2;
      const u = [P1.vx - P0.vx, P1.vy - P0.vy, P1.vz - P0.vz];
      if (!P0.fixed && !P0.held) { P0.fox += f * dx / dd + ce * u[0]; P0.foy += f * dy / dd + ce * u[1]; P0.foz += f * dz / dd + ce * u[2]; }
      if (!P1.fixed && !P1.held) { P1.fox -= f * dx / dd + ce * u[0]; P1.foy -= f * dy / dd + ce * u[1]; P1.foz -= f * dz / dd + ce * u[2]; }
    }
  }
  return U;
}
function labSoftLink(s, l) { if (l.type !== 'spring' || l.a.kind !== 'body' || l.b.kind !== 'body') return false; const A = labPos(s, l.a), B = labPos(s, l.b); return !!(A && B && A.soft && A.soft === B.soft); }
function labDragGroup(s, b, playing) { if (b.soft) return [b, ...s.bodies.filter(o => o.soft === b.soft && o !== b)]; return labJGroup(s, b); }
/* 平面のラボで作った柔らかい物体（softD が 3 でないもの）を、同じ中心・半径・質量・硬さで立体に作り直す */
function labSoftRebuild(s, D) {
  for (const tg of [...new Set(s.bodies.filter(b => b.soft).map(b => b.soft))]) {
    const all = s.bodies.filter(b => b.soft === tg), cen = all.find(b => b.softR); if (!cen || ((cen.softD || 2) === D && all.every(b => b.sq))) continue;
    labSoftRemake(s, cen, !!cen.softF);
  }
}
function labSoftRemake(s, cen, fine) {
  const all = s.bodies.filter(b => b.soft === cen.soft);
  const st = !s.t && cen.x0 !== undefined, o = { x: st ? cen.x0 : cen.x, y: st ? cen.y0 : cen.y, z: (st ? cen.z0 : cen.z) || 0, vx: cen.vx, vy: cen.vy, vz: cen.vz || 0, R: cen.softR, M: all.reduce((a, b) => a + b.m, 0), K: cen.softK || 6000, c: cen.softC ?? 0.15, e: cen.e, mu: cen.mu, q: all.reduce((a, b) => a + (b.q || 0), 0), fine };
  const ids = new Set(all.map(b => b.id));
  s.links = s.links.filter(l => !((l.a.kind === 'body' && ids.has(l.a.id)) || (l.b.kind === 'body' && ids.has(l.b.id))));
  s.bodies = s.bodies.filter(b => !ids.has(b.id));
  return labSoftNew(s, o);
}
function labBody(s, o) {
  const b = Object.assign({ x: 5, y: 3, z: 0, vx: 0, vy: 0, vz: 0, m: 1, r: 0.2, q: 0, e: 0.8, mu: 0.2, fixed: false, tr: false, shape: 'ball' }, o);
  if (!LAB_SHAPE_KEYS.includes(b.shape)) b.shape = 'ball';
  if (b.shape === 'box' && b.asp && b.asp !== 1) { b.asp = clamp(+b.asp || 1, 0.1, 80); b.rigid = true; }
  b.id = o && o.id ? o.id : labId(s, 'b');
  b.rigid = !!(o && o.rigid) || b.shape === 'cyl';
  for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz']) b[k + '0'] = o && o[k + '0'] !== undefined ? o[k + '0'] : b[k];
  b.ang0 = o && o.ang0 !== undefined ? o.ang0 : 0;           // はじめの傾き（z 軸のまわり、2D と同じ）
  b.w0 = (o && o.w0) || 0;                                     // はじめの角速度（z 軸のまわり）
  b.qt = o && o.qt ? o.qt.slice() : qaxis(0, 0, 1, b.ang0);
  b.wv = o && o.wv ? o.wv.slice() : [0, 0, b.w0];
  b.trail = []; b.sb = []; b.contact = {}; b.held = false;
  labFZero(b);
  s.bodies.push(b); return b;
}
function labFZero(b) {
  b._fh = null; b._acc = null;
  b.FN = [0, 0, 0]; b.FF = [0, 0, 0]; b.FC = [0, 0, 0];
  b._jN = [0, 0, 0]; b._jF = [0, 0, 0]; b._jC = [0, 0, 0];
  b.fx = b.fy = b.fz = 0; b.fox = b.foy = b.foz = 0; b.tq = [0, 0, 0];
}
/* 慣性モーメント（物体に固定した軸での値） */
function labIb(b) {
  if (b.shape === 'cyl') {
    const h = labCylH(b), ht = labHollowT(b);
    if (ht) { const R2 = b.r, h2 = h, Ri = R2 - ht, hi = h2 - ht, Vo = R2 * R2 * h2, Vi = Ri * Ri * hi, k = b.m / (Vo - Vi); const t = k * (Vo * (3 * R2 * R2 + 4 * h2 * h2) - Vi * (3 * Ri * Ri + 4 * hi * hi)) / 12; return [t, t, k * (Vo * R2 * R2 - Vi * Ri * Ri) / 2]; }
    const t = b.m * (3 * b.r * b.r + 4 * h * h) / 12; return [t, t, b.m * b.r * b.r / 2];
  }
  const ht = labHollowT(b);
  if (ht && b.shape === 'box') { const a = labHX(b), c = labHY(b), d = labHZ(b), a2 = a - ht, c2 = c - ht, d2 = d - ht, rho = b.m / (8 * (a * c * d - a2 * c2 * d2)), J = (p, q, u, v, w) => rho * 8 * (p * q * u * (v * v + w * w)) / 3; return [J(a, c, d, c, d) - J(a2, c2, d2, c2, d2), J(a, c, d, a, d) - J(a2, c2, d2, a2, d2), J(a, c, d, a, c) - J(a2, c2, d2, a2, c2)]; }
  if (ht) { const R = b.r, Ri = R - ht, k = 0.4 * b.m * (R ** 5 - Ri ** 5) / (R ** 3 - Ri ** 3); return [k, k, k]; }
  if (b.shape === 'box') { const a = labHX(b), c = labHY(b), d = labHZ(b); return [b.m * (c * c + d * d) / 3, b.m * (a * a + d * d) / 3, b.m * (a * a + c * c) / 3]; }
  const k = b.m * b.r * b.r * (b.shape === 'wheel' ? 0.5 : 0.4); return [k, k, k];
}
const labRot = b => !!b.rigid && !b.fixed;
/* 世界の向きでの I⁻¹ v */
function labIinv(b, v) {
  if (b.isCart) { const l = qrot(qinv(b.qt), v[0], v[1], v[2]), u = c3Mul(b.IbInv, l); return qrot(b.qt, u[0], u[1], u[2]); }
  if (!labRot(b) || b.held) return [0, 0, 0];
  const I = labIb(b), l = qrot(qinv(b.qt), v[0], v[1], v[2]);
  return qrot(b.qt, l[0] / I[0], l[1] / I[1], l[2] / I[2]);
}
function labIw(b, v) {
  if (b.isCart) { const l = qrot(qinv(b.qt), v[0], v[1], v[2]), u = c3Mul(b.Ib, l); return qrot(b.qt, u[0], u[1], u[2]); } const I = labIb(b), l = qrot(qinv(b.qt), v[0], v[1], v[2]); return qrot(b.qt, l[0] * I[0], l[1] * I[1], l[2] * I[2]); }
function labKE(b) {
  let K = 0.5 * b.m * (b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);
  if (labRot(b)) K += 0.5 * dot(b.wv, labIw(b, b.wv));
  return K;
}
const LAB_SHAPES = {
  valley: { pts: [[-2.3, 2.5], [-1.7, 1.05], [-0.9, 0.22], [0, 0], [0.9, 0.22], [1.7, 1.05], [2.3, 2.5]], xr: [2.4, LAB_W - 2.4], yr: [0.05, LAB_H - 2.6] },
  hill: { pts: [[-3.1, 0], [-2.5, 0], [-1.9, 0.12], [-1.3, 0.45], [-0.7, 0.85], [0, 1.0], [0.7, 0.85], [1.3, 0.45], [1.9, 0.12], [2.5, 0], [3.1, 0]], xr: [3.1, LAB_W - 3.1], yr: [0, LAB_H - 1.2] },
  ring: { pts: Array.from({ length: 37 }, (_, i) => [+(1.5 * Math.sin(i * 10 * DEG)).toFixed(4), +(1.5 * Math.cos(i * 10 * DEG)).toFixed(4)]), xr: [1.6, LAB_W - 1.6], yr: [1.6, LAB_H - 1.6] },
  loop: { pts: [[-4.45, 5.25], [-4.2, 4.0], [-3.7, 2.55], [-2.95, 1.35], [-2.0, 0.5], [-1.0, 0.1], [-0.25, 0], [0.55, 0.15], [1.1, 1.1], [0.55, 2.05], [-0.55, 2.05], [-1.1, 1.1], [-0.55, 0.15], [0.25, 0], [1.0, 0.1], [2.2, 0.35], [3.3, 1.0], [4.0, 2.3], [4.3, 3.8], [4.4, 5.2]], xr: [4.5, LAB_W - 4.5], yr: [0.05, LAB_H - 5.35] },
};
const labShapeAt = (k, x, y) => { const S = LAB_SHAPES[k], cx = clamp(x, S.xr[0], S.xr[1]), cy = clamp(y, S.yr[0], S.yr[1]); return S.pts.map(([u, v]) => [+(cx + u).toFixed(3), +(cy + v).toFixed(3)]); };
function labCurve(s, o) {
  const c = { id: labId(s, 'c'), pts: (o.shape ? labShapeAt(o.shape, o.at[0], o.at[1]) : o.pts).map(q => [q[0], q[1]]), z: o.z || 0, d: o.d ?? 1.2, mu: o.mu ?? 0, muk: o.muk, ry: +o.ry || undefined, pvx: o.pvx, rev: o.rev ? true : undefined, ax: o.ax, wl0: +o.wl0 || undefined, noWater: o.noWater ? true : undefined, noWheels: o.noWheels ? true : undefined };
  if (o.mvM > 0) { c.mvM = o.mvM; c.mvV0 = o.mvV0 || 0; c.mvV = c.mvV0; c.mvX = 0; c.mvFall = !!o.mvFall; c.mvVy = 0; c.mvDy = 0; if (o.mvRot) c.mvRot = true; if (o.mvMu !== undefined) c.mvMu = o.mvMu; if (o.mvE !== undefined) c.mvE = o.mvE; if (o.mvW0) c.mvW0 = o.mvW0; c.mvAng = 0; c.mvW = c.mvW0 || 0; }
  s.curves.push(c); return c;
}
const LAB_MOUNT = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] };
function labZoneNew(s, o) {
  const z = Object.assign({ x: 4, y: 2, z: 0, w: 2, h: 2, d: 2, E: [0, 0, 0], f: 0, ph: 0, B: [0, 0, 0] }, o, { id: labId(s, 'z') });
  /* 2D の書き方（E：大きさ、ang：向き、B：紙面に垂直）も読めるようにする */
  if (typeof z.E === 'number') { const a = (o.ang || 0) * DEG; z.E = [z.E * Math.cos(a), z.E * Math.sin(a), 0]; }
  if (typeof z.B === 'number') z.B = [0, 0, z.B];
  z.E = z.E.slice(); z.B = z.B.slice();
  s.zones.push(z); return z;
}
function labTankNew(s, o) {
  const t = Object.assign({ x: 3, y: 0, z: 0, w: 3, h: 2, d: 1, lvl: 1.2, rho: 1000, cd: 0.8, hole: 0 }, o, { id: labId(s, 'w') });
  t.lvl = clamp(t.lvl, 0, t.h); t.lvl0 = o.lvl0 ?? t.lvl; t._disp = 0; t._qout = 0;
  s.tanks.push(t); return t;
}
function labFaucetNew(s, o) {
  const f = Object.assign({ x: 4, y: 4.5, z: 0, rate: 30, on: true }, o, { id: labId(s, 'f') });
  s.faucets.push(f); return f;
}
/* 書き出し形式の world を組み立てる（id はつけ直す）。2D ラボの書き出しもそのまま読める */
function labFill(s, wd) {
  const idmap = {};
  for (const a of wd.anchors || []) { const id = labId(s, 'a'); idmap[a.id || id] = { kind: 'anchor', id }; s.anchors.push({ id, x: a.x, y: a.y, z: a.z || 0, auto: !!a.auto }); }
  for (const q of wd.pulleys || []) { const id = labId(s, 'p'); idmap[q.id || id] = { kind: 'pulley', id }; s.pulleys.push({ id, x: q.x, y: q.y, z: q.z || 0, r: q.r ?? 0.25, mount: LAB_MOUNT[q.mount] ? q.mount : 'up' }); }
  const smap = {};
  for (const b0 of wd.bodies || []) { const b = labBody(s, Object.assign({}, b0, { id: null }, b0.soft ? { soft: smap[b0.soft] || (smap[b0.soft] = labId(s, 'sf')) } : {})); idmap[b0.id || b.id] = { kind: 'body', id: b.id }; }
  for (const l of wd.links || []) {
    const a = idmap[l.a && l.a.id !== undefined ? l.a.id : l.a], b = idmap[l.b && l.b.id !== undefined ? l.b.id : l.b];
    if (!a || !b || a.kind === 'pulley' || b.kind === 'pulley' || !['spring', 'string', 'rod'].includes(l.type)) continue;
    const lk = { id: labId(s, 'l'), type: l.type, a, b, k: l.k ?? 20, L0: 0, c: l.c ?? 0 };
    if (l.type !== 'spring' && (l.cg || l.pump)) { lk.cg = true; lk.dl = l.dl ?? 0.3; lk.cgm = ['swing', 'rev', 'period'].includes(l.cgm) ? l.cgm : 'manual'; lk.cgT = l.cgT ?? 2; lk.cgP = l.cgP ?? 0; }
    if (l.type === 'string' && Array.isArray(l.via)) {
      const via = l.via.map(v => idmap[v && v.id !== undefined ? v.id : v]).filter(v => v && (v.kind === 'pulley' || v.kind === 'body') && !labSame(v, a) && !labSame(v, b));
      if (via.length) lk.via = via;
    }
    lk.L0 = l.L0 ?? Math.max(0.1, labLinkLen(s, lk));
    lk.Lb = l.Lb ?? lk.L0;
    s.links.push(lk);
  }
  if (!s.joints) s.joints = [];
  for (const j0 of wd.joints || []) {
    const a = idmap[j0.a], b = idmap[j0.b];
    if (!a || !b || a.kind !== 'body' || b.kind === 'pulley' || labSame(a, b)) continue;
    const j = { id: labId(s, 'j'), a, b, pa: labJ3V(j0.pa), pb: labJ3V(j0.pb), ax: labJ3V(j0.ax || [0, 0, 1]), axb: labJ3V(j0.axb || [0, 0, 1]) };
    if (j0.ball) j.ball = true;
    s.joints.push(j);
  }
  labTrolleyWiden(s);
  s._jset = null;
  labSoftRebuild(s, 3);
  for (const g0 of wd.segs || []) s.segs.push({ id: labId(s, 's'), x1: g0.x1, y1: g0.y1, x2: g0.x2, y2: g0.y2, z: g0.z || 0, d: g0.d ?? ((g0.sig ?? g0.lam) ? 2 * ZW : 1.2), mu: g0.mu ?? 0.2, muk: g0.muk, belt: typeof g0.belt === 'number' ? g0.belt : undefined, sig: Number.isFinite(+g0.sig) && +g0.sig ? clamp(+g0.sig, -100, 100) : undefined, ry: +g0.ry || undefined, pvx: g0.pvx });
  (wd.segs || []).forEach((g0, i) => { const sg = s.segs[s.segs.length - wd.segs.length + i]; if (sg) for (const k of ['rx', 'rz', 'rw', 'tpv']) if (g0[k]) sg[k] = g0[k]; });
  for (const c0 of wd.curves || []) if ((c0.pts && c0.pts.length >= 2) || c0.shape) { const c = labCurve(s, c0); if (c) for (const k of ['rx', 'rz', 'rw', 'rbM', 'th', 'tpv', 'fixAx', 'w0x', 'w0y', 'w0z']) if (c0[k]) c[k] = c0[k]; }
  for (const r0 of wd.rails || []) {
    const rl = Object.assign({ x: 5, y: 0.4, z: 0, ang: 90, len: 5, w: 1.2, R: 2, m: 0.1, s: 4.8, u: 0 }, r0, { id: labId(s, 'r'), I: 0, emf: 0 });
    rl.s0 = r0.s0 ?? rl.s; rl.u0 = r0.u0 ?? rl.u; s.rails.push(rl);
  }
  for (const t0 of wd.tanks || []) labTankNew(s, t0);
  for (const f0 of wd.faucets || []) labFaucetNew(s, f0);
  for (const g0 of wd.gates || []) labGateNew(s, g0);
  for (const z0 of wd.zones || []) labZoneNew(s, z0);
  for (const f0 of wd.fsurfs || []) labFsurfNew(s, f0);
  /* 落ちる台がコースにめりこんで置かれていたら、上に持ち上げておく */
  for (const c of s.curves) if (c.mvM && c.mvFall && !c3On(c)) cartSettle(s, c, cartObstacles2(s, { walls: false }, c, c.z - c.d / 2, c.z + c.d / 2));
  for (const c of s.curves) if (c.mvM && c3On(c)) c3Reset(c, true, s);
  shResetAll(s);
}
function labToJSON(s, p) {
  const ref = r => r.id;
  const round = v => (typeof v === 'number' ? +v.toFixed(5) : v);
  const pick = (o, keys) => { const x = {}; for (const k of keys) if (o[k] !== undefined) x[k] = Array.isArray(o[k]) ? o[k].map(round) : round(o[k]); return x; };
  const st = s.t > 0;
  return {
    v: 3, env: pick(p, ENV_KEYS), ...(p.efa || p.efl || p.eqp || p.mvlab === false ? { disp: { efa: !!p.efa, efs: p.efs || 'len', efl: !!p.efl, eqp: !!p.eqp, ...(p.mvlab === false ? { mvlab: false } : {}) } } : {}), note: s.note || '', presetKey: s.presetKey || null,
    world: {
      anchors: s.anchors.map(a => pick(a, ['id', 'x', 'y', 'z', 'auto'])),
      pulleys: s.pulleys.map(q => pick(q, ['id', 'x', 'y', 'z', 'r', 'mount'])),
      bodies: s.bodies.map(b => {
        const o = pick(b, ['id', 'm', 'r', 'q', 'e', 'mu', 'muk', 'fixed', 'tr', 'shape', 'asp', 'rigid', 'ang0', 'w0', 'chain', 'rod', 'trolley', 'twin', 'att', 'tire', 'hl', 'hollow', 'cd', 'crr', 'cs', 'soft', 'softR', 'softN', 'softD', 'softI', 'softF', 'softK', 'softC', 'sq']);
        /* 動かしている途中なら、はじめの位置と速度を書き出す */
        for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz']) o[k] = round(st ? b[k + '0'] : b[k]);
        if (b.shape === 'box' || labRot(b)) { o.qt = (st ? (b.qt0 || b.qt) : b.qt).map(round); if (labRot(b)) o.wv = (st ? (b.wv0 || b.wv) : b.wv).map(round); }
        return o;
      }),
      links: s.links.map(l => Object.assign(pick(l, ['type', 'k', 'L0', 'c', 'cg', 'dl', 'cgm', 'cgT', 'cgP']), { a: ref(l.a), b: ref(l.b) }, l.via ? { via: l.via.map(ref) } : {}, l.cg ? { L0: round(l.Lb), Lb: round(l.Lb) } : {})),
      joints: (s.joints || []).length ? s.joints.map(j => Object.assign({ a: j.a.id, b: j.b.id, pa: j.pa.map(round), pb: j.pb.map(round) }, j.ball ? { ball: 1 } : { ax: labJ3V(j.ax).map(round), axb: labJ3V(j.axb).map(round) })) : undefined,
      segs: s.segs.map(g => pick(g, ['x1', 'y1', 'x2', 'y2', 'z', 'd', 'mu', 'muk', 'belt', 'sig', 'ry', 'pvx', 'rx', 'rz', 'rw', 'tpv'])),
      curves: s.curves.map(c => Object.assign(pick(c, ['z', 'd', 'mu', 'muk', 'mvM', 'mvV0', 'mvFall', 'noWheels', 'mvRot', 'mvMu', 'mvE', 'mvW0', 'ry', 'pvx', 'rev', 'ax', 'wl0', 'noWater', 'rx', 'rz', 'rw', 'rbM', 'th', 'tpv', 'fixAx', 'w0x', 'w0y', 'w0z']), { pts: (c.mvM ? cartHome(c) : c.pts).map(q => [round(q[0]), round(q[1])]) })),
      rails: s.rails.map(r => Object.assign(pick(r, ['x', 'y', 'z', 'ang', 'len', 'w', 'R', 'm', 'notag']), { s: round(r.s0), u: round(r.u0) })),
      tanks: s.tanks.map(t => Object.assign(pick(t, ['x', 'y', 'z', 'w', 'h', 'd', 'rho', 'cd', 'hole', 'notag', 'fl']), { lvl: round(t.lvl0) })),
      faucets: s.faucets.map(f => pick(f, ['x', 'y', 'z', 'rate', 'on', 'notag', 'fl'])),
      gates: (s.gates || []).map(q => pick(q, ['x', 'y', 'z', 'L', 'ang', 'ry', 'stop', 'notag'])),
      zones: s.zones.map(z => pick(z, ['x', 'y', 'z', 'w', 'h', 'd', 'E', 'f', 'ph', 'B', 'notag'])),
      fsurfs: (s.fsurfs || []).map(f => pick(f, ['x', 'y', 'z', 'w', 'd', 'nx', 'nz', 'ry', 'mu', 'muk', 'ps', 'sig', 'wl0', 'noWater', 'rx', 'rz', 'rw', 'rbM', 'th', 'fixAx', 'w0x', 'w0y', 'w0z'])),
    },
  };
}
const ENV_KEYS = ['g', 'k', 'ra', 'Ex', 'Ey', 'Ez', 'Bx', 'By', 'Bz', 'floor', 'walls', 'wallsZ', 'om', 'oax', 'nomut', 'flres'];
const ENV0 = { g: 9.8, k: 0, Ex: 0, Ey: 0, Ez: 0, Bx: 0, By: 0, Bz: 0, floor: true, walls: false, wallsZ: false, om: 0, oax: 5, nomut: false, flres: 2 };
function labPos(s, ref) {
  if (!ref) return null;
  if (ref.kind === 'anchor') return s.anchors.find(a => a.id === ref.id) || null;
  if (ref.kind === 'body') {
    if (s._bmA !== s.bodies || s._bmN !== s.bodies.length) { s._bm = new Map(); for (const b of s.bodies) s._bm.set(b.id, b); s._bmA = s.bodies; s._bmN = s.bodies.length; }
    const o = s._bm.get(ref.id); return o && o.id === ref.id ? o : s.bodies.find(b => b.id === ref.id) || null;
  }
  if (ref.kind === 'pulley') return s.pulleys.find(q => q.id === ref.id) || null;
  return null;
}
function labGet(s, ref) {
  if (!ref) return null;
  const list = { body: s.bodies, anchor: s.anchors, pulley: s.pulleys, link: s.links, joint: s.joints || (s.joints = []), seg: s.segs, curve: s.curves, rail: s.rails, tank: s.tanks, faucet: s.faucets, zone: s.zones, fsurf: s.fsurfs, gate: s.gates || (s.gates = []) }[ref.kind];
  return list ? list.find(x => x.id === ref.id) || null : null;
}
const labSame = (a, b) => !!a && !!b && a.kind === b.kind && a.id === b.id;
/* 「はじめから」 */
function labRestart(s) {
  for (const b of s.bodies) {
    b.Qb = 0;
    for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz']) b[k] = b[k + '0'];
    b.trail = []; b.sb = []; b.contact = {}; b.held = false; labFZero(b);
    if (b.rigid || b.shape === 'box') { b.qt = b.qt0 ? b.qt0.slice() : qaxis(0, 0, 1, b.ang0 || 0); b.wv = b.wv0 ? b.wv0.slice() : [0, 0, b.w0 || 0]; }
  }
  for (const l of s.links) { l.T = 0; l._j = 0; if (l.cg) { l.L0 = l.Lb; l._up = false; l._vy = undefined; } }
  s.wzone = 0; s.wpump = 0;
  for (const c of s.curves) if (c.mvM) { if (c.mvX || c.mvDy || c.mvAng) c.pts = cartHome(c); c.mvX = 0; c.mvDy = 0; c.mvAng = 0; c.mvW = c.mvW0 || 0; c._rb = null; c.mvV = c.mvV0 || 0; c.mvVy = 0; c._onFloor = false; }
  for (const c of s.curves) if (c.mvM && c.mvFall && !c3On(c)) cartSettle(s, c, cartObstacles2(s, { walls: false }, c, c.z - c.d / 2, c.z + c.d / 2));
  for (const c of s.curves) if (c.mvM && c3On(c)) c3Reset(c, true, s);
  shResetAll(s);
  for (const rl of s.rails) { rl.s = rl.s0; rl.u = rl.u0; rl.I = 0; rl.emf = 0; }
  for (const t of s.tanks) { t.lvl = t.lvl0; t._disp = 0; t._hT = 0; t._qout = 0; t._vout = 0; }
  for (const c of s.curves) c._pool = null;
  for (const f of s.fsurfs || []) { f._pools = null; f._wl0done = false; }
  for (const f of s.faucets) f._t = 0;
  for (const q of s.gates || []) { q.ev = []; q.blk = false; }
  s.drops = []; s.wwater = 0; s._nd = 0;
  s.heat = 0; s.wbelt = 0; s.t = 0; s._trailT = 0; s._sbT = 0; s.comTr = []; s.comSb = [];
  if (typeof R !== 'undefined' && R.p && !s._settling) { s._settling = true; try { labSettle(s, R.p); } finally { s._settling = false; } }
}
function labSettle(s, p) {
  const bs = s.bodies.filter(b => !b.fixed); if (!bs.length) return;
  const keep = bs.map(b => [b.vx, b.vy, b.vz, b.wv ? b.wv.slice() : null, b.x, b.y, b.z, b.qt ? b.qt.slice() : null]);
  const rb = s.curves.filter(c => c.mvM && c3On(c)).map(c3).concat(shAll(s)), rkeep = rb.map(b => JSON.stringify([b.x, b.y, b.z, b.vx, b.vy, b.vz, b.qt, b.wv]));
  const CK = ['mvX', 'mvDy', 'mvAng', 'mvV', 'mvVy', 'mvW', 'pts', '_rb', '_prx', '_onFloor'], cs = s.curves.filter(c => c.mvM && !c3On(c)).map(c => [c, CK.map(k => c[k])]);
  const g0 = p.g; p.g = 0;
  try { for (let k = 0; k < 6; k++) { for (const b of bs) { b.vx = b.vy = b.vz = 0; if (b.wv) b.wv = [0, 0, 0]; } for (const b of rb) { b.vx = b.vy = b.vz = 0; b.wv = [0, 0, 0]; } labStep(s, p, 1e-5); } } finally { p.g = g0; }
  for (const [c, v] of cs) CK.forEach((k, i) => { c[k] = v[i]; });
  rb.forEach((b, i) => { const v = JSON.parse(rkeep[i]); [b.x, b.y, b.z, b.vx, b.vy, b.vz] = v; b.qt = v[6]; b.wv = v[7]; b.contact = {}; });
  bs.forEach((b, i) => {
    const k = keep[i], moved = Math.hypot(b.x - k[4], b.y - k[5], b.z - k[6]) > 1e-4 || (k[7] && b.qt && Math.abs(dot4(b.qt, k[7])) < 1 - 1e-8);
    b.vx = k[0]; b.vy = k[1]; b.vz = k[2]; if (k[3]) b.wv = k[3];
    if (moved) labMarkInitial(b); else { b.x = k[4]; b.y = k[5]; b.z = k[6]; if (k[7]) b.qt = k[7]; }
    b.trail = []; b.sb = []; b.contact = {}; labFZero(b);
  });
  for (const b of s.bodies) if (b.att) { const e = labEff(s, b); if (e) { const v = e.vel(); b.vx = b.vx0 = v[0]; b.vy = b.vy0 = v[1]; b.vz = b.vz0 = v[2]; } }
  s.t = 0; s.heat = 0; s.wbelt = 0; s.drops = []; s._trailT = 0; s._sbT = 0; s.comTr = []; s.comSb = [];
}
const dot4 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
/* はじめの状態として覚える（止めているときに編集したら呼ぶ） */
function labMarkInitial(b) {
  for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz']) b[k + '0'] = b[k];
  if (b.rigid || b.shape === 'box') { b.qt0 = b.qt.slice(); b.wv0 = b.wv.slice(); }
}

/* ----- 曲線（Catmull–Rom を細かい折れ線にする。xy 平面の上の線を奥行き d だけのばした面） ----- */
/* 曲線の制御点が変わったかを見分ける数（文字列にしないので速い） */
function labArrKey(A) { let a = A.length, b = 0; for (let i = 0; i < A.length; i++) { a = a * 1.000123 + A[i] * (i + 1.37); b += A[i] * A[i] * (i % 7 + 1); } return a + ':' + b; }
function labPtsKey(P) { let a = P.length, b = 0; for (let i = 0; i < P.length; i++) { const q = P[i]; a = a * 1.000123 + q[0] * (i + 1.37) + q[1] * 0.7071; b += q[0] * q[0] * (i + 2) - q[1] * q[1] * (3.1 + i) + q[0] * q[1]; } return a + '|' + b; }
function labCurvePoly(c) {
  const key = labPtsKey(c.pts);
  if (c._key === key && c._poly) return c._poly;
  const P = [];
  for (const q of c.pts) if (!P.length || Math.hypot(q[0] - P[P.length - 1][0], q[1] - P[P.length - 1][1]) > 1e-3) P.push(q);
  const pts = [];
  if (P.length < 3) pts.push(...P.map(q => [q[0], q[1]]));
  else {
    const n = P.length, E = [[2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]], ...P, [2 * P[n - 1][0] - P[n - 2][0], 2 * P[n - 1][1] - P[n - 2][1]]];
    const L = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
    const dd = (a, b) => Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
    for (let i = 1; i < E.length - 2; i++) {
      const p0 = E[i - 1], p1 = E[i], p2 = E[i + 1], p3 = E[i + 2];
      const t0 = 0, t1 = dd(p0, p1), t2 = t1 + dd(p1, p2), t3 = t2 + dd(p2, p3);
      const N = Math.max(6, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 0.04));
      for (let k = i === 1 ? 0 : 1; k <= N; k++) {
        const t = t1 + (t2 - t1) * k / N;
        const A1 = L(p0, p1, (t - t0) / (t1 - t0)), A2 = L(p1, p2, (t - t1) / (t2 - t1)), A3 = L(p2, p3, (t - t2) / (t3 - t2));
        const B1 = L(A1, A2, (t - t0) / (t2 - t0)), B2 = L(A2, A3, (t - t1) / (t3 - t1));
        pts.push(L(B1, B2, (t - t1) / (t2 - t1)));
      }
    }
  }
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  c._key = key; c._poly = { pts, cum };
  return c._poly;
}
function labPolyClosest(poly, x, y, s0, win) {
  /* いちばん近い辺を探す（途中では物を作らず、最後に 1 つだけ作る） */
  const P = poly.pts, cum = poly.cum;
  let bd = Infinity, bi = -1, bt = 0;
  for (let i = 0; i < P.length - 1; i++) {
    if (win && (cum[i + 1] < s0 - win || cum[i] > s0 + win)) continue;
    const a = P[i], b = P[i + 1], ax = a[0], ay = a[1], dx = b[0] - ax, dy = b[1] - ay, L2 = dx * dx + dy * dy || 1e-12;
    let t = ((x - ax) * dx + (y - ay) * dy) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = x - ax - dx * t, ey = y - ay - dy * t, d2 = ex * ex + ey * ey;
    if (d2 < bd) { bd = d2; bi = i; bt = t; }
  }
  if (bi < 0) return null;
  const a = P[bi], b = P[bi + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy) || 1e-6;
  return { d2: bd, cx: a[0] + dx * bt, cy: a[1] + dy * bt, s: cum[bi] + L * bt, i: bi, tx: dx / L, ty: dy / L };
}
/* 折れ線の辺を、両はしの接線の向きを使った滑らかな曲線（3 次曲線）とみなして、いちばん近い点を求め直す。
   折れ線のままだと、曲面をすべる球が受ける垂直抗力が、折れ目ごとに強くなったり 0 になったりしてちらつくため。
   とがった角（となりの辺との向きの差が約 20°より大きい所）は、角のまま扱う */
function labPolySmooth(poly, cp, x, y) {
  if (!cp) return cp;
  const P = poly.pts, n = P.length - 1; if (n < 3) return cp;
  const closed = Math.abs(P[0][0] - P[n][0]) + Math.abs(P[0][1] - P[n][1]) < 1e-9;
  const wrap = k => (k >= 0 && k < n ? k : closed ? (k + n) % n : -1);
  /* 辺 i の、となりの辺 k との境目での接線の傾き（辺の向きから測る） */
  const slope = (dx, dy, k) => {
    if (k < 0) return 0;
    const ex = P[k + 1][0] - P[k][0], ey = P[k + 1][1] - P[k][1], l2 = Math.sqrt(ex * ex + ey * ey); if (l2 < 1e-9) return 0;
    const c = (dx * ex + dy * ey) / l2, s = (dx * ey - dy * ex) / l2; return c > 0.94 ? s / (1 + c) : 0;
  };
  let i = cp.i, best = null;
  for (let hop = 0; hop < 3; hop++) {
    const a = P[i], b = P[i + 1]; let dx = b[0] - a[0], dy = b[1] - a[1]; const L = Math.sqrt(dx * dx + dy * dy); if (L < 1e-9) break;
    dx /= L; dy /= L;
    const ip = wrap(i - 1), iq = wrap(i + 1), ma = slope(dx, dy, ip), mb = slope(dx, dy, iq);
    const X = ((x - a[0]) * dx + (y - a[1]) * dy) / L, Y = (-(x - a[0]) * dy + (y - a[1]) * dx) / L;
    let t = clamp(X, 0, 1), h = 0, hp = 0;
    for (let k = 0; k < 4; k++) {
      h = ma * t * (1 - t) * (1 - t) - mb * t * t * (1 - t); hp = ma * (1 - t) * (1 - 3 * t) - mb * t * (2 - 3 * t);
      const h2 = ma * (6 * t - 4) - mb * (2 - 6 * t), f = X - t + (Y - h) * hp, d = -1 - hp * hp + (Y - h) * h2;
      if (d > -0.05) break;
      const dt = -f / d; t += clamp(dt, -1, 1); if (Math.abs(dt) < 1e-7) break;
      if (t < -0.5 || t > 1.5) break;
    }
    const go = t < 0 && ip >= 0 && ma !== 0 ? ip : t > 1 && iq >= 0 && mb !== 0 ? iq : -1;
    t = clamp(t, 0, 1); h = ma * t * (1 - t) * (1 - t) - mb * t * t * (1 - t); hp = ma * (1 - t) * (1 - 3 * t) - mb * t * (2 - 3 * t);
    const cx = a[0] + (dx * t - dy * h) * L, cy = a[1] + (dy * t + dx * h) * L, d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy), w = Math.sqrt(1 + hp * hp);
    if (!best || d2 < best.d2) best = { d2, cx, cy, s: poly.cum[i] + L * t, i, tx: (dx - dy * hp) / w, ty: (dy + dx * hp) / w };
    if (go < 0) break; i = go;
  }
  return best || cp;
}
/* 折れ線を囲む四角（遠いものを先に除くため） */
function labPolyBox(poly) { if (poly._bb) return poly._bb; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const q of poly.pts) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; } return (poly._bb = [x0, x1, y0, y1]); }
function distSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy || 1e-12, t = clamp(((px - x1) * dx + (py - y1) * dy) / L2, 0, 1);
  return Math.hypot(px - x1 - dx * t, py - y1 - dy * t);
}
function labSimplify(pts, eps) {
  if (pts.length < 3) return pts.slice();
  const keep = new Array(pts.length).fill(false); keep[0] = keep[pts.length - 1] = true;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [i0, i1] = st.pop(); let dm = 0, im = -1;
    for (let i = i0 + 1; i < i1; i++) { const d = distSeg(pts[i][0], pts[i][1], pts[i0][0], pts[i0][1], pts[i1][0], pts[i1][1]); if (d > dm) { dm = d; im = i; } }
    if (dm > eps) { keep[im] = true; st.push([i0, im], [im, i1]); }
  }
  const out = pts.filter((_, i) => keep[i]);
  const res = [out[0]];
  for (let i = 1; i < out.length; i++) {
    const a = out[i - 1], b = out[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.4);
    for (let k = 1; k < n; k++) res.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
    res.push(b);
  }
  return res.slice(0, 40).map(q => [+q[0].toFixed(3), +q[1].toFixed(3)]);
}


/* ----- 板・曲線の向き（真上から見た回転 ry、軸は pvx・z を通る縦の線）と、回転面（縦の軸 ax のまわりに曲線を回した面） ----- */
const segPv = sg => [sg.pvx ?? (sg.x1 + sg.x2) / 2, sg.z];
function segFrame(sg) {
  /* 同じ直線なら前の結果を使う */
  const fc = sg._fr; if (fc && fc.x1 === sg.x1 && fc.y1 === sg.y1 && fc.x2 === sg.x2 && fc.y2 === sg.y2 && fc.ry === sg.ry && fc.rx === sg.rx && fc.rz === sg.rz && fc.d === sg.d && fc.z === sg.z && fc.pvx === sg.pvx) return fc.v;
  const v = segFrame0(sg); sg._fr = { x1: sg.x1, y1: sg.y1, x2: sg.x2, y2: sg.y2, ry: sg.ry, rx: sg.rx, rz: sg.rz, d: sg.d, z: sg.z, pvx: sg.pvx, v }; return v;
}
function segFrame0(sg) {
  const dx = sg.x2 - sg.x1, dy = sg.y2 - sg.y1, L = Math.hypot(dx, dy) || 1e-9, ps = (sg.ry || 0) * DEG, cs = Math.cos(ps), sn = Math.sin(ps), ux = dx / L, uy = dy / L;
  const pv = segPv(sg), mx = (sg.x1 + sg.x2) / 2 - pv[0];
  const C = [pv[0] + mx * cs, (sg.y1 + sg.y2) / 2, pv[1] - mx * sn];
  const F = { C, L, u: [ux * cs, uy, -ux * sn], v: [sn, 0, cs], n: [uy * cs, -ux, -uy * sn], hu: L / 2, hv: sg.d / 2 };
  if (crsTilted(sg)) { const T = crsStatic(sg, 'seg'); F.C = crsW(T, C); for (const k of ['u', 'v', 'n']) F[k] = qrot(T.q, F[k][0], F[k][1], F[k][2]); }
  return F;
}
function crvPv(c) { if (c.pvx !== undefined) return [c.pvx, c.z]; let a = Infinity, b = -Infinity; for (const q of c.pts) { a = Math.min(a, q[0]); b = Math.max(b, q[0]); } return [(a + b) / 2, c.z]; }
/* 回転面の断面：軸より右（x ≧ ax）の部分。左だけにあるときは折り返す */
function labRevPoly(c) {
  const poly = labCurvePoly(c), ax = c.ax ?? crvPv(c)[0], key = poly.pts.length + '|' + c._key + '|' + ax;
  if (c._rkey === key) return c._rpoly;
  let P = poly.pts;
  if (!P.some(q => q[0] > ax + 1e-6)) P = P.map(q => [2 * ax - q[0], q[1]]);
  const out = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[i + 1];
    if (a[0] >= ax) out.push(a);
    if (b && (a[0] - ax) * (b[0] - ax) < 0) { const t = (ax - a[0]) / (b[0] - a[0]); const m = [ax, a[1] + (b[1] - a[1]) * t]; if (a[0] >= ax) { out.push(m); out.push(null); } else out.push(m); }
  }
  /* いちばん長い一続きの部分を使う */
  let best = [], cur = []; for (const q of out.concat([null])) { if (q) cur.push(q); else { if (cur.length > best.length) best = cur; cur = []; } }
  if (best.length < 2) best = [[ax, P[0][1]], [ax + 0.01, P[0][1]]];
  const cum = [0]; for (let i = 1; i < best.length; i++) cum.push(cum[i - 1] + Math.hypot(best[i][0] - best[i - 1][0], best[i][1] - best[i - 1][1]));
  c._rkey = key; c._rpoly = { pts: best, cum };
  return c._rpoly;
}
function crvToL(sf, x, y, z) {
  if (sf.rev) { const dx = x - sf.ax, dz = z - sf.z, r = Math.hypot(dx, dz); return [sf.ax + r, y, sf.z, r > 1e-9 ? [dx / r, dz / r] : [1, 0]]; }
  if (!sf.ry) return [x, y, z];
  const c = Math.cos(sf.ry), s = Math.sin(sf.ry), X = x - sf.pv[0], Z = z - sf.pv[1];
  return [sf.pv[0] + X * c - Z * s, y, sf.pv[1] + X * s + Z * c];
}
function crvToW(sf, lx, ly, lz, L) {
  if (sf.rev) { const r = lx - sf.ax, e = L[3]; return [sf.ax + r * e[0], ly, sf.z + r * e[1]]; }
  if (!sf.ry) return [lx, ly, lz];
  const c = Math.cos(sf.ry), s = Math.sin(sf.ry), X = lx - sf.pv[0], Z = lz - sf.pv[1];
  return [sf.pv[0] + X * c + Z * s, ly, sf.pv[1] - X * s + Z * c];
}
function crvNW(sf, nx, ny, nz, L) {
  if (sf.rev) { const e = L[3]; return [nx * e[0], ny, nx * e[1]]; }
  if (!sf.ry) return [nx, ny, nz];
  const c = Math.cos(sf.ry), s = Math.sin(sf.ry); return [nx * c + nz * s, ny, -nx * s + nz * c];
}
/* 曲線の面（ありのまま・回したもの・回転面）の情報 */
function crvSf(c) {
  const rev = !!c.rev && !c.mvM;
  return { id: c.id, kind: 'curve', c, poly: rev ? labRevPoly(c) : c.mvM ? cartLoop(c) : labCurvePoly(c), z: c.z, hd: c.d / 2, mu: c.mu, muk: c.muk, mv: c.mvM ? c : null, rev, ax: c.ax ?? crvPv(c)[0], ry: rev || c.mvM ? 0 : (c.ry || 0) * DEG, pv: crvPv(c) };
}
/* ----- 面（床・壁・直線・ベルト・水槽の壁は「長方形の板」、曲線は「折れ線をのばした面」） ----- */
function rectOf(id, cx, cy, cz, u, hu, v, hv, mu, muk, extra) {
  const n = cross(u, v);
  return Object.assign({ id, kind: 'rect', c: [cx, cy, cz], u, v, n, hu, hv, mu, muk }, extra || {});
}
