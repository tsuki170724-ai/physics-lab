/* ===== 3D：回転する台を、立体の剛体として動かす =====
   台の断面（曲線 ＋ 側面 ＋ 底）を奥行き d だけのばした柱（prism）を、一様な剛体とする。
   重心の位置・向き（四元数）・速度・角速度をもち、ほかの剛体（箱）と同じ接触の計算に入る。
   ・床やコースなどとは、台の外形の上に並べた点で接触を調べる（箱の角と同じ）
   ・球や箱は、台の立体（側面・上の面・手前と奥の面）に当たる
   形（制御点 c.pts）は「はじめの位置」のまま動かさず、絵は物体ごと動かす。 */
const c3On = c => cartRot(c);
/* 多角形の 2 次モーメント（重心のまわり）：∫y²、∫x²、∫xy */
function c3Moments(P) {
  let A = 0, cx = 0, cy = 0, Ix = 0, Iy = 0, Ixy = 0;
  for (let i = 0; i < P.length; i++) {
    const [x0, y0] = P[i], [x1, y1] = P[(i + 1) % P.length], cr = x0 * y1 - x1 * y0;
    A += cr; cx += (x0 + x1) * cr; cy += (y0 + y1) * cr;
    Ix += cr * (y0 * y0 + y0 * y1 + y1 * y1); Iy += cr * (x0 * x0 + x0 * x1 + x1 * x1); Ixy += cr * (x0 * y1 + 2 * x0 * y0 + 2 * x1 * y1 + x1 * y0);
  }
  A /= 2; const sg = A < 0 ? -1 : 1; cx /= 6 * A; cy /= 6 * A; Ix /= 12; Iy /= 12; Ixy /= 24;
  const Aa = Math.abs(A);
  return { A: Aa, cx, cy, Ix: sg * Ix - Aa * cy * cy, Iy: sg * Iy - Aa * cx * cx, Ixy: sg * Ixy - Aa * cx * cy };
}
function c3Inv3(M) {
  const [a, b, c] = M[0], [d, e, f] = M[1], [g, h, i] = M[2];
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C || 1e-12;
  return [[A / det, -(b * i - c * h) / det, (b * f - c * e) / det], [B / det, (a * i - c * g) / det, -(a * f - c * d) / det], [C / det, -(a * h - b * g) / det, (a * e - b * d) / det]];
}
const c3Mul = (M, v) => [M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2], M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2], M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]];
/* 台の剛体（なければ、はじめの位置から作る） */
function c3(c) {
  if (c._b && c._b.ref === c.pts && c._b.M === c.mvM && c._b.d === c.d) return c._b;
  const old = c._b;
  const P = labCurvePoly({ pts: c.pts }).pts, L = cartLoopPts(P, true).slice(0, -1);
  const mo = c3Moments(L), hd = c.d / 2, M = c.mvM, rho = M / (mo.A * c.d);
  const loc = L.map(q => [q[0] - mo.cx, q[1] - mo.cy]);
  const Ib = [[rho * c.d * mo.Ix + M * c.d * c.d / 12, -rho * c.d * mo.Ixy, 0], [-rho * c.d * mo.Ixy, rho * c.d * mo.Iy + M * c.d * c.d / 12, 0], [0, 0, rho * c.d * (mo.Ix + mo.Iy)]];
  /* 接触を調べる点：外形を 15 cm ほどの間かくに間引き（角は残す）、奥行きは両はしと、1 m ごとの中の層 */
  const pick = []; let last = null;
  for (let i = 0; i < loc.length; i++) {
    const q = loc[i], pr = loc[(i - 1 + loc.length) % loc.length], nx = loc[(i + 1) % loc.length];
    const turn = Math.abs(Math.atan2((q[0] - pr[0]) * (nx[1] - q[1]) - (q[1] - pr[1]) * (nx[0] - q[0]), (q[0] - pr[0]) * (nx[0] - q[0]) + (q[1] - pr[1]) * (nx[1] - q[1])));
    if (!last || turn > 0.25 || Math.hypot(q[0] - last[0], q[1] - last[1]) >= 0.15) { pick.push(q); last = q; }
  }
  const nl = Math.max(1, Math.ceil(c.d / 1)), zs = []; for (let k = 0; k <= nl; k++) zs.push(-hd + c.d * k / nl);
  const smp = []; for (const z of zs) for (const q of pick) smp.push([q[0], q[1], z]);
  let hm = 0; for (const q of loc) hm = Math.max(hm, Math.hypot(q[0], q[1], hd));
  const b = {
    id: c.id + '_rb', isCart: true, cart: c, ref: c.pts, M, d: c.d, m: M, rigid: true, fixed: false, held: false, shape: 'cart', q: 0, r: hm,
    e: c.mvE ?? 0.3, mu: c.mvMu ?? 0.4, muk: c.mvMu ?? 0.4, hd, loc, smp, hm, Ib, IbInv: c3Inv3(Ib),
    x0: mo.cx, y0: mo.cy, z0: c.z, x: mo.cx, y: mo.cy, z: c.z, vx: c.mvV0 || 0, vy: 0, vz: 0, qt: [0, 0, 0, 1], wv: [c.w0x || 0, c.w0y || 0, c.mvW0 || 0],
    contact: {}, _jN: [0, 0, 0], _jF: [0, 0, 0], _jC: [0, 0, 0], tq: [0, 0, 0],
  };
  /* 形や質量を変えただけなら、いまの位置・向き・速度を引きつぐ */
  if (crsTilted(c)) { const F = crsStatic(c, 'curve'), p = crsW(F, [b.x, b.y, b.z]); b.qt = F.q.slice(); b.x = p[0]; b.y = p[1]; b.z = p[2]; }
  crsAxSet(b, c);
  if (old && old.cart === c) { for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz']) b[k] = old[k] + (k === 'x' ? b.x0 - old.x0 : k === 'y' ? b.y0 - old.y0 : 0); b.qt = old.qt.slice(); b.wv = old.wv.slice(); }
  c._b = b;
  return b;
}
/* はじめから：重心・向き・速度をはじめにもどし、床にめりこんでいたら持ち上げる */
function c3Reset(c, floor, s) {
  c._b = null; const b = c3(c);
  if (floor) { let lo = Infinity; for (const S of b.smp) lo = Math.min(lo, b.y + S[1]); if (lo < 0) b.y += -lo; }
  /* コースなどにめりこんで置かれていたら、めりこまなくなるまで持ち上げる（5 mm ずつ、1.5 m まで） */
  if (s) {
    const tmp = { id: c.id + '_tmp', pts: c.pts, z: c.z, d: c.d, mvM: 0 }, obs = cartObstacles2(s, { walls: false }, tmp, c.z - c.d / 2, c.z + c.d / 2).filter(o => !o[4]);
    const P = cartLoopPts(labCurvePoly({ pts: c.pts }).pts, true).slice(0, -1), base = b.y - b.y0;
    const hit = up => { const Q = P.map(q => [q[0], q[1] + base + up]); return obs.some(o => segHitsPoly(o, Q)); };
    if (hit(0)) for (let k = 1; k <= 300; k++) if (!hit(0.005 * k)) { b.y += 0.005 * k; break; }
  }
  return b;
}
/* 台の点の、世界での位置 [x, y, z, 重心からのずれ] */
function c3Pts(b) { return b.smp.map(S => { const r = qrot(b.qt, S[0], S[1], S[2]); return [b.x + r[0], b.y + r[1], b.z + r[2], r]; }); }
/* 台の立体の表面でいちばん近い点。d は外なら正、中なら負（中のときは、いちばん近い面から外へ出る向き） */
function c3Closest(b, x, y, z) {
  if (b.sh) { const c = crsClosest(b.sf, x, y, z); return c ? { q: c.q, n: c.n, d: c.sd } : { q: [x, y, z], n: [0, 1, 0], d: 1e9 }; }
  const l = qrot(qinv(b.qt), x - b.x, y - b.y, z - b.z), P = b.loc, hd = b.hd;
  let bd = Infinity, bx = 0, by = 0;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], e = P[(i + 1) % P.length], dx = e[0] - a[0], dy = e[1] - a[1], L2 = dx * dx + dy * dy || 1e-12;
    let t = ((l[0] - a[0]) * dx + (l[1] - a[1]) * dy) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = a[0] + dx * t, py = a[1] + dy * t, d2 = (l[0] - px) ** 2 + (l[1] - py) ** 2;
    if (d2 < bd) { bd = d2; bx = px; by = py; }
  }
  const inside = cartInPoly(l[0], l[1], P), d2d = Math.sqrt(bd);
  let q, n, d;
  if (inside && Math.abs(l[2]) > hd) { const sg = l[2] > 0 ? 1 : -1; q = [l[0], l[1], sg * hd]; n = [0, 0, sg]; d = Math.abs(l[2]) - hd; }
  else if (inside) {
    const capd = hd - Math.abs(l[2]);
    if (capd < d2d) { const sg = l[2] >= 0 ? 1 : -1; q = [l[0], l[1], sg * hd]; n = [0, 0, sg]; d = -capd; }
    else { q = [bx, by, l[2]]; n = d2d > 1e-9 ? [(bx - l[0]) / d2d, (by - l[1]) / d2d, 0] : [0, 1, 0]; d = -d2d; }
  } else {
    const zc = clamp(l[2], -hd, hd); q = [bx, by, zc];
    const v = [l[0] - bx, l[1] - by, l[2] - zc], m = Math.hypot(v[0], v[1], v[2]); n = m > 1e-9 ? [v[0] / m, v[1] / m, v[2] / m] : [0, 1, 0]; d = m;
  }
  const qw = qrot(b.qt, q[0], q[1], q[2]), nw = qrot(b.qt, n[0], n[1], n[2]);
  return { q: [b.x + qw[0], b.y + qw[1], b.z + qw[2]], n: nw, d };
}
/* 台の運動エネルギー・位置エネルギー */
function c3KE(b) { const wl = qrot(qinv(b.qt), b.wv[0], b.wv[1], b.wv[2]); return 0.5 * b.m * (b.vx * b.vx + b.vy * b.vy + b.vz * b.vz) + 0.5 * dot(wl, c3Mul(b.Ib, wl)); }
/* 前半：重力で半分加速し、位置と向きを進める（ほかの物体と同じ進め方） */
function c3Drift(s, p, dt) {
  for (const b of s.curves.filter(c => c.mvM && c3On(c)).map(c3).concat(shAll(s))) {
    b._slid = false; b._hit = false; b._hitE = false; b._hitX = false; b._hitP = false; b._hitBig = false; b._hot = false; b._stuck = false; b._stuckDone = false; b._kin = false; b._belt = false; b._mvc = false;
    b._jN = [0, 0, 0]; b._jF = [0, 0, 0]; b._jC = [0, 0, 0];
    b._xs = b.x; b._ys = b.y; b._zs = b.z;
    if (b.axW) { const a = b.axW, wa = dot(a, b.wv); b.wv = [a[0] * wa, a[1] * wa, a[2] * wa]; b.vx = b.vy = b.vz = 0; const w = b.wv; b.qt = qnorm(qmul([w[0] * dt / 2, w[1] * dt / 2, w[2] * dt / 2, 0], b.qt).map((x, i) => x + b.qt[i])); continue; }
    b.vy -= p.g * dt / 2;
    /* ジャイロの項 ω × Iω（立体の回転は、角速度の向きが変わる） */
    const wl = qrot(qinv(b.qt), b.wv[0], b.wv[1], b.wv[2]), Iw = c3Mul(b.Ib, wl), gy = cross(wl, Iw), dw = c3Mul(b.IbInv, gy), dwW = qrot(b.qt, dw[0], dw[1], dw[2]);
    b.wv[0] -= dwW[0] * dt / 2; b.wv[1] -= dwW[1] * dt / 2; b.wv[2] -= dwW[2] * dt / 2;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    const w = b.wv; b.qt = qnorm(qmul([w[0] * dt / 2, w[1] * dt / 2, w[2] * dt / 2, 0], b.qt).map((x, i) => x + b.qt[i]));
  }
}
function c3Kick(s, p, dt) { for (const c of s.curves) if (c.mvM && c3On(c)) { const b = c3(c); if (!b.axW) b.vy -= p.g * dt / 2; } for (const b of shAll(s)) if (!b.axW) b.vy -= p.g * dt / 2; }
/* 台が面と接触するときの点と、ほかの物体が台に当たるときの面 */
function c3Surf(c) { const b = c3(c); return { id: c.id, kind: 'prism', body: b, mu: c.mu, muk: c.muk }; }
/* 同じ面との接触が多いときは、代表の点にしぼる（選んだ点からいちばん遠い点を順に足す） */
function c3Reduce(list, k) {
  if (list.length <= k) return list;
  /* 毎回同じ点から選びはじめる（選ぶ点がステップごとに入れかわると、力積を引きつげず、台が細かくゆれる） */
  const out = [list[0]], dmin = list.map(c => Infinity);
  const P = c => c.rB;
  while (out.length < k) {
    const last = P(out[out.length - 1]); let bi = -1, bd = -1;
    for (let i = 0; i < list.length; i++) { const r = P(list[i]), d = (r[0] - last[0]) ** 2 + (r[1] - last[1]) ** 2 + (r[2] - last[2]) ** 2; if (d < dmin[i]) dmin[i] = d; if (dmin[i] > bd) { bd = dmin[i]; bi = i; } }
    if (bd <= 1e-8) break; out.push(list[bi]); dmin[bi] = 0;
  }
  return out;
}
/* まわりの面の角・縁の点が、台の中に入っていたら押し返す（コースの角が台に突き刺さる当たり方） */
function c3SurfPts(sf) {
  if (sf._wp) return sf._wp;
  const P = [];
  if (sf.kind === 'rect') {
    const C = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b2]) => [0, 1, 2].map(k => sf.c[k] + sf.u[k] * sf.hu * a + sf.v[k] * sf.hv * b2));
    for (let i = 0; i < 4; i++) { const A = C[i], B = C[(i + 1) % 4], L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), n = Math.max(1, Math.ceil(L / 0.15)); for (let k = 0; k < n; k++) P.push([0, 1, 2].map(j => A[j] + (B[j] - A[j]) * k / n)); }
  } else if (sf.kind === 'curve' && !sf.rev && !sf.mv) {
    let last = null;
    for (const q of sf.poly.pts) {
      if (last && Math.hypot(q[0] - last[0], q[1] - last[1]) < 0.15) continue; last = q;
      for (const z of [sf.z - sf.hd, sf.z + sf.hd]) { const w = sf.ry ? crvToW(sf, q[0], q[1], z, [q[0], q[1], z]) : [q[0], q[1], z]; P.push(w); }
    }
  }
  return (sf._wp = P);
}
function c3WorldPts(s, b, surfs, G) {
  for (const sf of surfs) {
    if (sf.body === b || sf.mv) continue;
    const P = c3SurfPts(sf);
    P.forEach((w, i) => {
      if (Math.abs(w[0] - b.x) > b.hm || Math.abs(w[1] - b.y) > b.hm || Math.abs(w[2] - b.z) > b.hm) return;
      const pc = c3Closest(b, w[0], w[1], w[2]); if (pc.d >= 0 || pc.d < -0.3) return;
      G.push({ A: null, B: b, n: [-pc.n[0], -pc.n[1], -pc.n[2]], pen: -pc.d, rB: [w[0] - b.x, w[1] - b.y, w[2] - b.z], rA: null, mu: labMu(b, sf), e: b.e, persistent: true, sf, key: `${b.id}|${sf.id}|w${i}` });
    });
  }
}

/* ===== コースの傾き（どの軸のまわりにも回せる）と、重さ・厚みのある曲面（剛体として動く） =====
   o.rx・o.rz：x 軸・z 軸のまわりの傾き［°］（縦の軸のまわりの向き ry のあとにかける）
   o.rbM：曲面の質量［kg］（0 なら動かない）、o.th：厚み［m］
   面の計算は「回す前の形」で行い、点と向きだけを回して使う（xf：形の面＋回し方） */
const crsTilted = o => !!(o.rx || o.rz || o.rw);
const crsQt = o => qmul(qaxis(0, 0, 1, (o.rz || 0) * DEG), qmul(qaxis(1, 0, 0, (o.rx || 0) * DEG), qaxis(0, 1, 0, (o.rw || 0) * DEG)));
/* 向き（四元数）を、z・x・y 軸のまわりの角（この順にかける）に分ける */
function crsEuler(q) {
  const [x, y, z, w] = q, m01 = 2 * (x * y - w * z), m11 = 1 - 2 * (x * x + z * z), m21 = 2 * (y * z + w * x), m20 = 2 * (x * z - w * y), m22 = 1 - 2 * (x * x + y * y);
  return { rx: Math.asin(clamp(m21, -1, 1)) / DEG, rz: Math.atan2(-m01, m11) / DEG, rw: Math.atan2(-m20, m22) / DEG };
}
/* 世界の軸 a のまわりに th だけ回す（傾けたときの中心のまわり） */
function crsTurn(o, kind, a, th) {
  if (!o.tpv && kind !== 'fsurf') o.tpv = crsPivot(o, kind).map(v => +v.toFixed(4));
  const e = crsEuler(qnorm(qmul(qaxis(a[0], a[1], a[2], th), crsQt(o))));
  for (const k of ['rx', 'rz', 'rw']) o[k] = Math.abs(e[k]) < 1e-6 ? undefined : e[k];
  if (o.mvM && !o.mvRot) { o.mvRot = true; o.mvFall = true; }
}
/* 傾けるときの中心（回す前の形の上の点） */
function crsPivot(o, kind) {
  if (o.tpv && kind !== 'fsurf') return o.tpv;
  if (kind === 'seg') { const pv = segPv(o); return [pv[0], (o.y1 + o.y2) / 2, pv[1]]; }
  if (kind === 'fsurf') return [o.x, o.y || 0, o.z];
  let lo = Infinity, hi = -Infinity; for (const q of o.pts) { lo = Math.min(lo, q[1]); hi = Math.max(hi, q[1]); }
  const pv = crvPv(o); return [o.rev ? (o.ax ?? pv[0]) : pv[0], (lo + hi) / 2, pv[1]];
}
/* 動かない傾きだけの回し方 */
function crsStatic(o, kind) { if (!crsTilted(o)) return null; const P = crsPivot(o, kind); return { q: crsQt(o), x: P, P0: P }; }
const crsRbOn = o => o.rbM > 0;
/* 回し方 F で、形の座標 ⇄ 世界の座標 */
const crsW = (F, p) => { const r = qrot(F.q, p[0] - F.P0[0], p[1] - F.P0[1], p[2] - F.P0[2]); return [F.x[0] + r[0], F.x[1] + r[1], F.x[2] + r[2]]; };
const crsL = (F, x, y, z) => { const r = qrot(qinv(F.q), x - F.x[0], y - F.x[1], z - F.x[2]); return [F.P0[0] + r[0], F.P0[1] + r[1], F.P0[2] + r[2]]; };
const crsFrameOf = sf => (sf.body ? { q: sf.body.qt, x: [sf.body.x, sf.body.y, sf.body.z], P0: sf.body.c0 } : sf.F);
/* 回した面での、いちばん近い点。sd：面からの距離（厚みの分を引いた値。厚みの中なら負） */
function crsClosest(sf, x, y, z, prev) {
  const F = crsFrameOf(sf), L = crsL(F, x, y, z), c = surfClosest(sf.base, L[0], L[1], L[2], prev); if (!c) return null;
  let dd, nl;
  if (c.plane) { dd = c.sd; nl = c.n; }
  else { const v = [L[0] - c.q[0], L[1] - c.q[1], L[2] - c.q[2]]; dd = Math.hypot(v[0], v[1], v[2]); nl = dd > 1e-9 ? [v[0] / dd, v[1] / dd, v[2] / dd] : c.n; }
  const h = (sf.th || 0) / 2, qb = crsW(F, c.q), n = qrot(F.q, nl[0], nl[1], nl[2]);
  return { q: [qb[0] + n[0] * h, qb[1] + n[1] * h, qb[2] + n[2] * h], qb, n, sd: dd - h, plane: true, s: c.s, st: c.st, near: c.near };
}
/* ----- 重さのある曲面：面の上に点を並べ、質量・重心・慣性モーメントと、ほかの面に当たる点を決める ----- */
function crsSamples(o, kind, base) {
  const out = [];   // [x, y, z, nx, ny, nz, 面積]（回す前の形の、世界の座標）
  if (kind === 'fsurf') {
    const S = 2;
    for (let j = 0; j <= (o.nz - 1) * S; j++) for (let i = 0; i <= (o.nx - 1) * S; i++) {
      const e = fsEvalP(o, i / S, j / S), w = fsToW(o, e.P[0], e.P[2]), nn = cross(e.Pt, e.Ps), A = Math.hypot(nn[0], nn[1], nn[2]);
      const n = fsDirW(o, A > 1e-12 ? [nn[0] / A, nn[1] / A, nn[2] / A] : [0, 1, 0]);
      out.push([w[0], e.P[1], w[1], n[0], n[1], n[2], A / (S * S) * ((i === 0 || i === (o.nx - 1) * S ? 0.5 : 1) * (j === 0 || j === (o.nz - 1) * S ? 0.5 : 1))]);
    }
  } else if (o.rev) {
    const P = base.poly.pts, N = 28;
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-9) continue;
      const k = Math.max(1, Math.ceil(L / 0.15));
      for (let m = 0; m < k; m++) {
        const t = (m + 0.5) / k, r = a[0] + (b[0] - a[0]) * t - base.ax, y = a[1] + (b[1] - a[1]) * t, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
        for (let q = 0; q < N; q++) { const th = TAU * q / N, cs = Math.cos(th), sn = Math.sin(th); out.push([base.ax + r * cs, y, base.z + r * sn, nx * cs, ny, nx * sn, L / k * Math.max(Math.abs(r), 0.02) * TAU / N]); }
      }
    }
  } else {
    const P = base.poly.pts, nz = Math.max(1, Math.ceil(o.d / 0.2));
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-9) continue;
      const k = Math.max(1, Math.ceil(L / 0.15));
      for (let m = 0; m < k; m++) {
        const t = (m + 0.5) / k, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
        for (let q = 0; q <= nz; q++) {
          const z = o.z - o.d / 2 + o.d * q / nz, w = crvToW(base, x, y, z, [x, y, z]), n = crvNW(base, nx, ny, 0, [x, y, z]);
          out.push([w[0], w[1], w[2], n[0], n[1], n[2], L / k * o.d / nz * (q === 0 || q === nz ? 0.5 : 1)]);
        }
      }
    }
  }
  return out;
}
function crsBody(o, kind) {
  const base = kind === 'fsurf' ? { id: o.id, kind: 'fs', f: o, mu: o.mu, muk: o.muk } : crvSf(o);
  const key = (kind === 'fsurf' ? fsSamples(o).key : JSON.stringify(o.pts) + o.d + o.z + (o.rev ? 'r' + o.ax : '')) + '|' + (o.ry || 0) + '|' + o.rbM + '|' + (o.th || 0) + '|' + (o.fixAx || '');
  if (o._sb && o._sb.key === key) return o._sb;
  const old = o._sb, S = crsSamples(o, kind, base), M = o.rbM, h = Math.max(0, (o.th || 0) / 2);
  let W = 0, c0 = [0, 0, 0]; for (const p of S) { W += p[6]; c0[0] += p[0] * p[6]; c0[1] += p[1] * p[6]; c0[2] += p[2] * p[6]; }
  W = W || 1; c0 = c0.map(v => v / W);
  const I = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const p of S) { const m = M * p[6] / W, r = [p[0] - c0[0], p[1] - c0[1], p[2] - c0[2]], r2 = dot(r, r); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) I[a][b] += m * ((a === b ? r2 : 0) - r[a] * r[b]); }
  const reg = M * Math.max(h * h * 4, 0.0004) / 12; for (let a = 0; a < 3; a++) I[a][a] += reg;
  /* ほかの面に当たる点：面の上の点を 20 cm ほどの間かくに間引き、厚みの両側に置く */
  const smp = [], used = []; let hm = 0;
  for (const p of S) {
    if (used.some(u => (u[0] - p[0]) ** 2 + (u[1] - p[1]) ** 2 + (u[2] - p[2]) ** 2 < 0.04)) continue; used.push(p);
    for (const sg of h > 0.002 ? [1, -1] : [0]) { const q = [p[0] + p[3] * h * sg - c0[0], p[1] + p[4] * h * sg - c0[1], p[2] + p[5] * h * sg - c0[2]]; smp.push(q); hm = Math.max(hm, Math.hypot(q[0], q[1], q[2])); }
  }
  const b = {
    id: o.id + '_sb', isCart: true, sh: true, crs: o, key, base, m: M, rigid: true, fixed: false, held: false, shape: 'cart', q: 0, r: hm, hm: hm + 0.05,
    e: o.rbE ?? 0.3, mu: o.mu ?? 0.4, muk: o.muk ?? o.mu ?? 0.4, smp, Ib: I, IbInv: c3Inv3(I), c0,
    x0: c0[0], y0: c0[1], z0: c0[2], x: c0[0], y: c0[1], z: c0[2], vx: 0, vy: 0, vz: 0, qt: [0, 0, 0, 1], wv: [0, 0, 0],
    contact: {}, _jN: [0, 0, 0], _jF: [0, 0, 0], _jC: [0, 0, 0], tq: [0, 0, 0],
  };
  /* はじめの傾き */
  if (crsTilted(o)) { const F = crsStatic(o, kind), p = crsW(F, c0); b.qt = F.q.slice(); b.x = b.x0 = p[0]; b.y = b.y0 = p[1]; b.z = b.z0 = p[2]; }
  b.wv = [o.w0x || 0, o.w0y || 0, o.w0z || 0];
  if (old && old.crs === o) { for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz']) b[k] = old[k] + (['x', 'y', 'z'].includes(k) ? b[k + '0'] - old[k + '0'] : 0); b.qt = old.qt.slice(); b.wv = old.wv.slice(); }
  crsAxSet(b, o);
  b.sf = { id: o.id, kind: 'xf', base, body: b, th: o.th || 0, mu: o.mu, muk: o.muk };
  o._sb = b; return b;
}
/* 動く曲面の一覧 */
function shAll(s) {
  const out = [];
  for (const c of s.curves) if (!c.mvM && crsRbOn(c)) out.push(crsBody(c, 'curve'));
  for (const f of s.fsurfs || []) if (crsRbOn(f)) out.push(crsBody(f, 'fsurf'));
  return out;
}
/* はじめから：形から作り直し、床にめりこんでいたら持ち上げる */
function shResetAll(s, floor) {
  for (const c of s.curves) c._sb = null; for (const f of s.fsurfs || []) f._sb = null;
  for (const b of shAll(s)) { let lo = Infinity; for (const S of b.smp) { const r = qrot(b.qt, S[0], S[1], S[2]); lo = Math.min(lo, b.y + r[1]); } if (floor !== false && lo < 0) { b.y -= lo; b.y0 = b.y; } }
}
/* 面の一覧に入れるもの（曲線・自由曲面） */
function crsSurf(o, kind, plain) {
  if (crsRbOn(o) && !(kind === 'curve' && o.mvM)) return crsBody(o, kind).sf;
  const F = crsStatic(o, kind); if (!F) return plain;
  return { id: o.id, kind: 'xf', base: plain, F, th: o.th || 0, mu: o.mu, muk: o.muk };
}
/* 傾けた・動く面に落ちた水滴は、面に沿って流す（水はたまらない） */
const crsMoved = o => crsTilted(o) || crsRbOn(o);
function crsDrop(s, d) {
  const list = s.curves.filter(c => !c.mvM && crsMoved(c)).map(c => [c, 'curve']).concat((s.fsurfs || []).filter(crsMoved).map(f => [f, 'fsurf']));
  for (const [o, kind] of list) {
    const sf = crsSurf(o, kind, kind === 'fsurf' ? { id: o.id, kind: 'fs', f: o, mu: o.mu, muk: o.muk } : crvSf(o));
    const c = crsClosest(sf, d.x, d.y, d.z); if (!c || c.sd > 0.05 || c.sd < -0.2) continue;
    const n = c.n, B = sf.body, vs = B ? ptVel(B, [c.q[0] - B.x, c.q[1] - B.y, c.q[2] - B.z]) : [0, 0, 0];
    const vn = (d.vx - vs[0]) * n[0] + (d.vy - vs[1]) * n[1] + (d.vz - vs[2]) * n[2];
    if (vn < 0) { d.vx -= vn * n[0]; d.vy -= vn * n[1]; d.vz -= vn * n[2]; }
    d.x = c.q[0] + n[0] * 0.04; d.y = c.q[1] + n[1] * 0.04; d.z = c.q[2] + n[2] * 0.04;
    return 'slide';
  }
  return null;
}
/* ドラッグ：傾けた面の上で点を動かす */
function crsTiltPlane(pl, F) { const n = pl.n || [0, 0, 1], c = pl.c || [0, 0, pl.z || 0]; return { n: qrot(F.q, n[0], n[1], n[2]), c: crsW(F, c) }; }
function crsLp(F, pt) { const l = crsL(F, pt.x, pt.y, pt.z); return { x: l[0], y: l[1], z: l[2] }; }
/* 決まった軸のまわりにだけ回る（軸は重心を通る） */
const CRS_AX = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
function crsAxSet(b, o) {
  b.axW = CRS_AX[o.fixAx] || null;
  if (b.axW) { const a = b.axW, w = dot(a, b.wv); b.wv = [a[0] * w, a[1] * w, a[2] * w]; b.vx = b.vy = b.vz = 0; }
}
/* 重さのある曲面が面に触れるところ：並べた点のうちいちばん深い点の近くで、面上のいちばん出っぱった点を探して加える（丸い底がなめらかに転がるように） */
function shSupport(b, n) {
  const P = c3Pts(b); let best = null, bd = -Infinity;
  for (const p of P) { const d = -(p[3][0] * n[0] + p[3][1] * n[1] + p[3][2] * n[2]); if (d > bd) { bd = d; best = p; } }
  if (!best) return [];
  const out = [];
  for (const k of [0.4, 1.2]) {
    const X = [best[0] - n[0] * k, best[1] - n[1] * k, best[2] - n[2] * k], c = crsClosest(b.sf, X[0], X[1], X[2]);
    if (c) out.push([c.q[0], c.q[1], c.q[2], [c.q[0] - b.x, c.q[1] - b.y, c.q[2] - b.z]]);
  }
  return out;
}
function labSurfaces(s, p) {
  const out = [];
  for (const sg of s.segs) {
    const F = segFrame(sg), u = F.u;
    out.push(rectOf(sg.id, F.C[0], F.C[1], F.C[2], u, F.hu, F.v, F.hv, sg.mu, sg.muk, sg.belt ? { belt: [u[0] * sg.belt, u[1] * sg.belt, u[2] * sg.belt], sg } : { sg }));
  }
  for (const c of s.curves) out.push(c.mvM && c3On(c) ? c3Surf(c) : crsSurf(c, 'curve', crvSf(c)));
  for (const c of s.curves) if (c.mvM && !c3On(c)) { const L = cartLoop(c).pts; for (const sg of [1, -1]) out.push({ id: c.id + (sg > 0 ? 'cF' : 'cB'), kind: 'cap', loop: L, n: [0, 0, sg], c: [0, 0, c.z + sg * c.d / 2], mv: c, mu: c.mu, muk: c.muk }); }
  for (const f of s.fsurfs || []) out.push(crsSurf(f, 'fsurf', { id: f.id, kind: 'fs', f, mu: f.mu, muk: f.muk }));
  if (p.floor) out.push({ id: 'floor', kind: 'plane', n: [0, 1, 0], c: [0, 0, 0], mu: null });
  if (p.walls) out.push({ id: 'wallL', kind: 'plane', n: [1, 0, 0], c: [0, 0, 0], mu: null }, { id: 'wallR', kind: 'plane', n: [-1, 0, 0], c: [LAB_W, 0, 0], mu: null });
  if (p.wallsZ) out.push({ id: 'wallB', kind: 'plane', n: [0, 0, 1], c: [0, 0, -ZW], mu: null }, { id: 'wallF', kind: 'plane', n: [0, 0, -1], c: [0, 0, ZW], mu: null });
  for (const t of s.tanks) {
    const x1 = t.x, x2 = t.x + t.w, y1 = t.y, y2 = t.y + t.h, zm = t.z, hd = t.d / 2, ym = (y1 + y2) / 2, xm = (x1 + x2) / 2;
    out.push(
      rectOf(t.id + 'L', x1, ym, zm, [0, 1, 0], t.h / 2, [0, 0, 1], hd, 0.2),
      rectOf(t.id + 'R', x2, ym, zm, [0, 1, 0], t.h / 2, [0, 0, 1], hd, 0.2),
      rectOf(t.id + 'B', xm, y1, zm, [1, 0, 0], t.w / 2, [0, 0, 1], hd, 0.3),
      rectOf(t.id + 'K', xm, ym, zm - hd, [1, 0, 0], t.w / 2, [0, 1, 0], t.h / 2, 0.2),
      rectOf(t.id + 'F', xm, ym, zm + hd, [1, 0, 0], t.w / 2, [0, 1, 0], t.h / 2, 0.2));
  }
  return out;
}
/* 面の上で、点 (x, y, z) にいちばん近い点。{ q: 点, n: 面の向き（点の側）, s: 曲線の弧の長さ } */
function surfClosest(sf, x, y, z, prev) {
  if (sf.kind === 'xf') return crsClosest(sf, x, y, z, prev);
  /* 動く台のふた：台の外形の中にあるときだけ、ふたの面との距離 */
  if (sf.kind === 'prism') { const pc = c3Closest(sf.body, x, y, z); return { q: pc.q, n: pc.n, sd: pc.d, plane: true }; }
  if (sf.kind === 'cap') { if (!cartInPoly(x, y, sf.loop)) return null; const d = (z - sf.c[2]) * sf.n[2]; return { q: [x, y, sf.c[2]], n: sf.n, sd: d, plane: true }; }
  if (sf.kind === 'plane') {
    const d = (x - sf.c[0]) * sf.n[0] + (y - sf.c[1]) * sf.n[1] + (z - sf.c[2]) * sf.n[2];
    return { q: [x - sf.n[0] * d, y - sf.n[1] * d, z - sf.n[2] * d], n: sf.n, sd: d, plane: true };
  }
  if (sf.kind === 'fs') { if (!fsNear(sf.f, x, y, z, 1)) return null; const c = fsClosest(sf.f, x, y, z, prev && prev.st); return { q: c.q, n: c.n, s: 0, near: true, st: [c.s, c.t] }; }
  if (sf.kind === 'rect') {
    const rx = x - sf.c[0], ry = y - sf.c[1], rz = z - sf.c[2];
    const a = clamp(rx * sf.u[0] + ry * sf.u[1] + rz * sf.u[2], -sf.hu, sf.hu), b = clamp(rx * sf.v[0] + ry * sf.v[1] + rz * sf.v[2], -sf.hv, sf.hv);
    const q = [sf.c[0] + sf.u[0] * a + sf.v[0] * b, sf.c[1] + sf.u[1] * a + sf.v[1] * b, sf.c[2] + sf.u[2] * a + sf.v[2] * b];
    const side = rx * sf.n[0] + ry * sf.n[1] + rz * sf.n[2];
    const n = side >= 0 ? sf.n : [-sf.n[0], -sf.n[1], -sf.n[2]];
    return { q, n, sd: Math.abs(side), ua: a, va: b };
  }
  /* 曲線：前の接触点の前後だけを探す（ループの交差した所を通りぬけられる） */
  const Lc = crvToL(sf, x, y, z); x = Lc[0]; z = Lc[2];
  let cp = null, near = false;
  if (prev) { cp = labPolyClosest(sf.poly, x, y, prev.s, 1.2); near = !!cp; }
  if (!cp) cp = labPolyClosest(sf.poly, x, y);
  if (!cp) return null;
  if (cp.d2 < 1) cp = labPolySmooth(sf.poly, cp, x, y);
  const qz = sf.rev ? sf.z : clamp(z, sf.z - sf.hd, sf.z + sf.hd);
  let nx = -cp.ty, ny = cp.tx;
  if ((x - cp.cx) * nx + (y - cp.cy) * ny < 0) { nx = -nx; ny = -ny; }
  return { q: crvToW(sf, cp.cx, cp.cy, qz, Lc), n: crvNW(sf, nx, ny, 0, Lc), s: cp.s, near };
}

/* ----- 摩擦係数（物体と面の組み合わせ。μ' ≦ μ） ----- */
function labMu(b, sf) {
  const bk = b.muk ?? b.mu;
  if (!sf || sf.mu === null || sf.mu === undefined) return { s: b.mu, k: Math.min(b.mu, bk) };
  const ms = Math.sqrt(b.mu * sf.mu), mk = Math.sqrt(bk * (sf.muk ?? sf.mu));
  return { s: ms, k: Math.min(ms, mk) };
}

/* ----- 電場・磁場の領域 ----- */
const labInZone = (z, x, y, zz) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h && Math.abs(zz - z.z) <= z.d / 2;
const labZoneK = (z, t) => (z.f ? Math.cos(TAU * z.f * t + (z.ph || 0) * DEG) : 1);
function labZE(s, x, y, z, t) {
  const E = [0, 0, 0];
  for (const zn of s.zones) { if (!labInZone(zn, x, y, z)) continue; const k = labZoneK(zn, t); E[0] += zn.E[0] * k; E[1] += zn.E[1] * k; E[2] += zn.E[2] * k; }
  return E;
}
function labZB(s, x, y, z) { const B = [0, 0, 0]; for (const zn of s.zones) if (labInZone(zn, x, y, z)) { B[0] += zn.B[0]; B[1] += zn.B[1]; B[2] += zn.B[2]; } return B; }

/* ----- 力 ----- */
function labForces(s, p, heatDt) {
  const g = p.g, kd = p.k, om = p.om || 0;
  const bodies = s.bodies;
  for (const b of bodies) { b.fx = b.fy = b.fz = 0; b.fox = b.foy = b.foz = 0; b.tq = [0, 0, 0]; }
  qplRefresh(s);
  for (const b of bodies) {
    if (b.fixed || b.held) continue;
    const q = b.q * 1e-6;
    if (q && QPL.length) { const E = labPlateE(b.x, b.y, b.z); b.fx += q * E[0]; b.fy += q * E[1]; b.fz += q * E[2]; }
    b.fox += -kd * b.vx; b.foy += -kd * b.vy; b.foz += -kd * b.vz;
    /* 速さの 2 乗に比例する空気抵抗 F ＝ ½ρC_dAv²（A は動く向きから見た断面積） */
    if (p.ra) { const v = Math.hypot(b.vx, b.vy, b.vz); if (v > 1e-9) { const c = 0.5 * p.ra * labCdA(b, [b.vx / v, b.vy / v, b.vz / v]) * v; b.fox -= c * b.vx; b.foy -= c * b.vy; b.foz -= c * b.vz; if (heatDt) s._diss = true; } }
    b.fx += q * p.Ex; b.fy += -b.m * g + q * p.Ey; b.fz += q * p.Ez;
    if (om) {   /* 回っている実験台から見た遠心力とコリオリの力（軸は x = oax, z = 0 を通る鉛直線） */
      b.fx += b.m * om * om * (b.x - p.oax); b.fz += b.m * om * om * b.z;
      b.fx += -2 * b.m * om * b.vz; b.fz += 2 * b.m * om * b.vx;
    }
    if (q && s.zones.length) { const E = labZE(s, b.x, b.y, b.z, s.t || 0); b.fx += q * E[0]; b.fy += q * E[1]; b.fz += q * E[2]; }
    if (heatDt && kd) s._diss = true;
  }
  for (let i = 0; i < bodies.length; i++) for (let k = i + 1; k < bodies.length; k++) {
    const a = bodies[i], b = bodies[k];
    if (!a.q || !b.q || (p.nomut && !a.fixed && !b.fixed)) continue;
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.max(Math.hypot(dx, dy, dz), a.r + b.r);
    const f = KC * a.q * 1e-6 * b.q * 1e-6 / (d * d), dd = Math.hypot(dx, dy, dz) || 1, ux = dx / dd, uy = dy / dd, uz = dz / dd;
    a.fox -= f * ux; a.foy -= f * uy; a.foz -= f * uz; b.fox += f * ux; b.foy += f * uy; b.foz += f * uz;
  }
  for (const l of s.links) {
    if (l.type !== 'spring') continue;
    const A = labPos(s, l.a), B = labPos(s, l.b); if (!A || !B) continue;
    const dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, d = Math.hypot(dx, dy, dz) || 1e-9, ux = dx / d, uy = dy / d, uz = dz / d;
    const vA = l.a.kind === 'body' ? A : { vx: 0, vy: 0, vz: 0 }, vB = l.b.kind === 'body' ? B : { vx: 0, vy: 0, vz: 0 };
    const vrel = (vB.vx - vA.vx) * ux + (vB.vy - vA.vy) * uy + (vB.vz - vA.vz) * uz;
    const f = l.k * (d - l.L0) + (l.c || 0) * vrel;
    if (heatDt && l.c) s._diss = true;
    if (l.a.kind === 'body') { A.fox += f * ux; A.foy += f * uy; A.foz += f * uz; }
    if (l.b.kind === 'body') { B.fox -= f * ux; B.foy -= f * uy; B.foz -= f * uz; }
  }
  labSoftForces(s, heatDt);
  labWaterForces(s, p, heatDt);
  for (const b of bodies) { b.fx += b.fox; b.fy += b.foy; b.fz += b.foz; }
  if (s._flFD) flAddedMass(s, heatDt);
}
/* 付加質量：物体が加速すると、まわりの水もいっしょに加速させるので、その分だけ動きにくくなる。
   水の計算は物体より少し遅れて力を返すので、そのままだと軽い物体が細かく震えたり、はね飛ばされたりする（付加質量の不安定）。
   水に入っている体積 V の水の質量 m' = ρV を物体の質量に足したのと同じになるように、物体にはたらく力（ふれあいの力を除く）を
   F' = F × m / (m + m') にする（つり合いの位置は変わらない）。トルクも同じ割合にする。整えた分の力は、水からの力として数える */

function flAddedMass(s, heatDt) {
  for (const b of s.bodies) {
    if (!b._flOn || b.fixed) continue;
    const f = b._flFw;
    if (f) f.Fc = f.Tc = null;
    if (!f || b.held || !(f.Vw > 0)) { b._flMa = 0; continue; }
    const ma = f.rho * f.Vw, k = ma / (b.m + ma);
    /* 水に飛びこむとき：まわりの水を急に動かしはじめるので（付加質量が増える）、運動量を水と分け合って遅くなる。
       (m + m') a = F − v dm'/dt の右辺の −v dm'/dt（入るときだけ。エネルギーは水へ移る） */
    if (heatDt) { b._flMd = Math.max(0, (ma - (b._flMa || 0)) / heatDt); b._flMa = ma; }
    const md = Math.min(b._flMd || 0, 0.8 * (b.m + ma) / DT);   /* 1 ステップで速さが逆向きにならない大きさまで */
    const cx = -k * b.fx - (1 - k) * b.vx * md, cy = -k * b.fy - (1 - k) * b.vy * md, cz = -k * b.fz - (1 - k) * b.vz * md;
    if (!Number.isFinite(cx + cy + cz)) continue;
    b.fx += cx; b.fy += cy; b.fz += cz;
    let w = 0;
    if (labRot(b)) { const c2 = [-k * b.tq[0], -k * b.tq[1], -k * b.tq[2]]; if (Number.isFinite(c2[0] + c2[1] + c2[2])) { b.tq[0] += c2[0]; b.tq[1] += c2[1]; b.tq[2] += c2[2]; w = c2[0] * b.wv[0] + c2[1] * b.wv[1] + c2[2] * b.wv[2]; f.Tc = c2; } }
    f.Fc = [cx, cy, cz];
    if (heatDt) s.wwater = (s.wwater || 0) + (cx * b.vx + cy * b.vy + cz * b.vz + w) * heatDt;
  }
}
/* 重力・一様な電場・遠心力による位置エネルギー（物体1個ぶん） */
let QPL = [];
/* 一様に帯電した長方形の板（面密度 σ）の電場と電位を、式で求める。
   板の中に (u, w) 軸、板に垂直に n 軸をとり、点から見た 4 つの角 (a, b) について足し合わせる */
function qplOf(sg) {
  const F = segFrame(sg), S = [F.C[0] - F.u[0] * F.hu, F.C[1] - F.u[1] * F.hu, F.C[2] - F.u[2] * F.hu];
  return { S, C: F.C, L: F.L, hd: sg.d / 2, u: F.u, v: F.v, n: F.n, k: KC * sg.sig * 1e-6 };
}
function qplLocal(P, x, y, z) { const px = x - P.S[0], py = y - P.S[1], pz = z - P.S[2]; let hh = px * P.n[0] + py * P.n[1] + pz * P.n[2]; if (Math.abs(hh) < 1e-6) hh = hh < 0 ? -1e-6 : 1e-6; return [px * P.u[0] + py * P.u[1] + pz * P.u[2], (x - P.C[0]) * P.v[0] + (y - P.C[1]) * P.v[1] + (z - P.C[2]) * P.v[2], hh]; }
function labPlateE(x, y, z) {
  let ex = 0, ey = 0, ez = 0;
  for (const P of QPL) {
    if (P.fs) { const dx = x - P.C[0], dy = y - P.C[1], dz = z - P.C[2], r2 = dx * dx + dy * dy + dz * dz, sz = Math.max(P.L, 2 * P.hd); if (r2 > 36 * sz * sz) { const k = P.k * 2 * P.hd * P.L / (r2 * Math.sqrt(r2)); ex += k * dx; ey += k * dy; ez += k * dz; continue; } }
    const [pu, pw, hh] = qplLocal(P, x, y, z), A = [-pu, P.L - pu], B = [-P.hd - pw, P.hd - pw];
    let Eu = 0, Ew = 0, En = 0;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const a = A[i], b = B[j], sg = (i === j) ? 1 : -1, r = Math.hypot(a, b, hh), ra = Math.hypot(a, hh) || 1e-9, rb = Math.hypot(b, hh) || 1e-9;
      Eu += sg * Math.asinh(b / ra); Ew += sg * Math.asinh(a / rb); En += sg * Math.atan(a * b / (hh * r));
    }
    /* E_u は b について、E_w は a について差をとった形にそろえる（向きに注意） */
    Eu *= P.k; Ew *= P.k; En *= P.k;
    ex += Eu * P.u[0] + Ew * P.v[0] + En * P.n[0]; ey += Eu * P.u[1] + Ew * P.v[1] + En * P.n[1]; ez += Eu * P.u[2] + Ew * P.v[2] + En * P.n[2];
  }
  return [ex, ey, ez];
}
function labPlateV(x, y, z) {
  let V = 0;
  for (const P of QPL) {
    if (P.fs) { const r2 = (x - P.C[0]) ** 2 + (y - P.C[1]) ** 2 + (z - P.C[2]) ** 2, sz = Math.max(P.L, 2 * P.hd); if (r2 > 36 * sz * sz) { V += P.k * 2 * P.hd * P.L / Math.sqrt(r2); continue; } }
    const [pu, pw, hh] = qplLocal(P, x, y, z), A = [-pu, P.L - pu], B = [-P.hd - pw, P.hd - pw];
    let v = 0;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const a = A[i], b = B[j], sg = (i === j) ? 1 : -1, r = Math.hypot(a, b, hh), ra = Math.hypot(a, hh) || 1e-9, rb = Math.hypot(b, hh) || 1e-9;
      v += sg * (a * Math.asinh(b / ra) + b * Math.asinh(a / rb) - hh * Math.atan(a * b / (hh * r)));
    }
    V += P.k * v;
  }
  return V;
}
function qplRefresh(s) { QPL = s.segs.filter(g => g.sig).map(qplOf); for (const f of s.fsurfs || []) if (f.sig) QPL = QPL.concat(fsPlates(f)); }
const labHasQ = s => s.segs.some(g => g.sig) || (s.fsurfs || []).some(f => f.sig);
const labU = (b, p) => (b.q && QPL.length ? b.q * 1e-6 * labPlateV(b.x, b.y, b.z) : 0) + b.m * p.g * b.y - b.q * 1e-6 * (p.Ex * b.x + p.Ey * b.y + p.Ez * b.z) - (p.om ? 0.5 * b.m * p.om * p.om * (sq(b.x - p.oax) + sq(b.z)) : 0);

/* ----- 磁場で速度を回す（B のまわりに、角 −qB/m·dt だけ） ----- */
function labMagRot(b, B, dt) {
  const Bm = Math.hypot(B[0], B[1], B[2]); if (!Bm) return;
  const k = [B[0] / Bm, B[1] / Bm, B[2] / Bm], th = -b.q * 1e-6 * Bm / b.m * dt, c = Math.cos(th), sn = Math.sin(th);
  const v = [b.vx, b.vy, b.vz], kv = cross(k, v), kd = dot(k, v);
  b.vx = v[0] * c + kv[0] * sn + k[0] * kd * (1 - c);
  b.vy = v[1] * c + kv[1] * sn + k[1] * kd * (1 - c);
  b.vz = v[2] * c + kv[2] * sn + k[2] * kd * (1 - c);
}

/* ----- 接触の検出 ----- */
function boxCorners(b) {
  if (b.isCart) return c3Pts(b);
  if (b.shape === 'cyl') return cylSamples(b);
  const hx = labHX(b), hy = labHY(b), hz = labHZ(b), out = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) { const r = qrot(b.qt, sx * hx, sy * hy, sz * hz); out.push([b.x + r[0], b.y + r[1], b.z + r[2], r]); }
  return out;
}
/* 物体と面の接触を G に入れる */
function labSurfContacts(s, b, surfs, G, next) {
  const prevAll = b.contact || {};
  const rigidBox = (b.shape === 'box' || b.isCart || b.shape === 'cyl') && labRot(b);
  for (const sf of surfs) {
    if (sf.body === b) continue;   // 台は自分には当たらない
    const prev = prevAll[sf.id], recent = prev && prev.age <= 6 ? prev : null;
    if (rigidBox) {
      const hm = labHM(b);
      const c0 = surfClosest(sf, b.x, b.y, b.z, prev);
      if (!c0) continue;
      const dc = Math.hypot(b.x - c0.q[0], b.y - c0.q[1], b.z - c0.q[2]);
      if (dc > 1.8 * hm + 0.1) continue;
      let got = false, ci = -1;
      const G0 = G, Gs = b.isCart ? [] : G; G = Gs;
      for (const C of (b.shape === 'cyl' ? cylSupport(b, c0.n) : b.sh ? boxCorners(b).concat(shSupport(b, c0.n)) : boxCorners(b))) {
        ci++;
        let n, pen, q;
        if (sf.kind === 'prism') { const pc = c3Closest(sf.body, C[0], C[1], C[2]); if (pc.d >= 0 || pc.d < -2 * Math.min(hm, sf.body.hm)) continue; n = pc.n; pen = -pc.d; q = C; }
        else if (sf.kind === 'cap') { if (!cartInPoly(C[0], C[1], sf.loop)) continue; const d = (C[2] - sf.c[2]) * sf.n[2]; if (d >= 0 || d < -2 * hm) continue; n = sf.n; pen = -d; q = C; }
        else if (sf.kind === 'plane') { const d = (C[0] - sf.c[0]) * sf.n[0] + (C[1] - sf.c[1]) * sf.n[1] + (C[2] - sf.c[2]) * sf.n[2]; if (d >= 0) continue; n = sf.n; pen = -d; q = C; }
        else if (sf.kind === 'rect') {
          const n0 = c0.n, rx = C[0] - sf.c[0], ry = C[1] - sf.c[1], rz = C[2] - sf.c[2];
          const d = rx * n0[0] + ry * n0[1] + rz * n0[2]; if (d >= 0 || d < -2 * hm) continue;
          const a = rx * sf.u[0] + ry * sf.u[1] + rz * sf.u[2], bb = rx * sf.v[0] + ry * sf.v[1] + rz * sf.v[2];
          if (Math.abs(a) > sf.hu + 0.01 || Math.abs(bb) > sf.hv + 0.01) continue;
          n = n0; pen = -d; q = C;
        } else if (sf.kind === 'xf') {
          const cc = crsClosest(sf, C[0], C[1], C[2], prev); if (!cc) continue;
          const sg = dot(cc.n, c0.n) >= 0 ? 1 : -1, nC = [cc.n[0] * sg, cc.n[1] * sg, cc.n[2] * sg];
          const d = (C[0] - cc.qb[0]) * nC[0] + (C[1] - cc.qb[1]) * nC[1] + (C[2] - cc.qb[2]) * nC[2] - (sf.th || 0) / 2; if (d >= 0 || d < -2 * hm) continue;
          n = nC; pen = -d; q = C;
        } else if (sf.kind === 'fs') {
          const cc = fsClosest(sf.f, C[0], C[1], C[2], c0.st), sg = dot(cc.nu, c0.n) >= 0 ? 1 : -1, nC = [cc.nu[0] * sg, cc.nu[1] * sg, cc.nu[2] * sg];
          const d = (C[0] - cc.q[0]) * nC[0] + (C[1] - cc.q[1]) * nC[1] + (C[2] - cc.q[2]) * nC[2]; if (d >= 0 || d < -2 * hm) continue;
          n = nC; pen = -d; q = C;
        } else {
          const LC = crvToL(sf, C[0], C[1], C[2]), LB = crvToL(sf, b.x, b.y, b.z);
          const cp = labPolyClosest(sf.poly, LC[0], LC[1], c0.s, 1.5 * hm + 0.3); if (!cp) continue;
          if (!sf.rev && Math.abs(LC[2] - sf.z) > sf.hd + 0.01) continue;
          let nx = -cp.ty, ny = cp.tx; if ((LB[0] - cp.cx) * nx + (LB[1] - cp.cy) * ny < 0) { nx = -nx; ny = -ny; }
          const d = (LC[0] - cp.cx) * nx + (LC[1] - cp.cy) * ny; if (d >= 0 || d < -2 * hm) continue;
          n = crvNW(sf, nx, ny, 0, LC); pen = -d; q = C;
        }
        G.push({ A: sf.body || (sf.mv ? { mover: sf.mv } : null), B: b, n, pen, rB: C[3], rA: sf.body ? [C[0] - sf.body.x, C[1] - sf.body.y, C[2] - sf.body.z] : cartRot(sf.mv) ? [C[0] - cartCom(sf.mv)[0], C[1] - cartCom(sf.mv)[1], 0] : null, mu: sf.mv ? { s: 0, k: 0 } : labMu(b, sf), e: b.e, belt: sf.belt, persistent: !!recent, sf, key: `${b.id}|${sf.id}|${ci}` });
        got = true;
      }
      G = G0; if (b.isCart) for (const cc of c3Reduce(Gs, 8)) G.push(cc);
      if (got) next[sf.id] = { n: c0.n, s: c0.s || 0, age: 0, st: c0.st };
      else if (prev && prev.age < 6) next[sf.id] = Object.assign({}, prev, { age: prev.age + 1 });
      continue;
    }
    const c = surfClosest(sf, b.x, b.y, b.z, prev);
    if (!c) continue;
    let d, n;
    if (c.plane) { d = c.sd; n = c.n || sf.n; if (d >= b.r || d < -2 * b.r) { if (prev && prev.age < 6) next[sf.id] = Object.assign({}, prev, { age: prev.age + 1 }); continue; } }
    else {
      const dx = b.x - c.q[0], dy = b.y - c.q[1], dz = b.z - c.q[2]; d = Math.hypot(dx, dy, dz);
      if (d >= b.r) { if (prev && prev.age < (sf.kind === 'curve' && c.near && d < b.r + 0.6 ? 240 : 6) && (sf.kind !== 'curve' || c.near)) next[sf.id] = Object.assign({}, prev, { age: prev.age + 1, s: c.s ?? prev.s }); continue; }
      n = d > 1e-9 ? [dx / d, dy / d, dz / d] : (prev ? prev.n : c.n);
    }
    const persistent = !!recent && dot(recent.n, n) > 0.9;
    G.push({ A: sf.body || (sf.mv ? { mover: sf.mv } : null), B: b, n, pen: b.r - d, rB: [-n[0] * b.r, -n[1] * b.r, -n[2] * b.r], rA: sf.body ? [b.x - n[0] * b.r - sf.body.x, b.y - n[1] * b.r - sf.body.y, b.z - n[2] * b.r - sf.body.z] : cartRot(sf.mv) ? [b.x - n[0] * b.r - cartCom(sf.mv)[0], b.y - n[1] * b.r - cartCom(sf.mv)[1], 0] : null, mu: sf.mv ? { s: 0, k: 0 } : labMu(b, sf), e: b.e, belt: sf.belt, persistent, sf, key: `${b.id}|${sf.id}` });
    next[sf.id] = { n, s: c.s || 0, age: 0, st: c.st };
  }
}
/* 物体どうし */
function obbClosest(bx, x, y, z) {
  const l = qrot(qinv(bx.qt), x - bx.x, y - bx.y, z - bx.z), h = [labHX(bx), labHY(bx), labHZ(bx)];
  const c = [clamp(l[0], -h[0], h[0]), clamp(l[1], -h[1], h[1]), clamp(l[2], -h[2], h[2])];
  const inside = Math.abs(l[0]) <= h[0] && Math.abs(l[1]) <= h[1] && Math.abs(l[2]) <= h[2];
  return { l, c, h, inside };
}
/* 箱と箱：分離軸の判定（面 3+3、辺どうし 9）で、いちばん浅く重なっている向きを法線にする。
   面で触れているときは、相手の面を基準の面の縁で切り取って、その角を接触点にする（面どうし・角・辺が自然に扱える）。
   辺どうしのときは、2 本の辺のいちばん近い点を接触点にする。 */
function obbAxes(b) { return [qrot(b.qt, 1, 0, 0), qrot(b.qt, 0, 1, 0), qrot(b.qt, 0, 0, 1)]; }
function obbBoxBox(a, b, push) {
  const Ua = obbAxes(a), Ub = obbAxes(b), Ha = [labHX(a), labHY(a), labHZ(a)], Hb = [labHX(b), labHY(b), labHZ(b)];
  const D = [b.x - a.x, b.y - a.y, b.z - a.z];
  const rad = (U, H, L) => H[0] * Math.abs(dot(U[0], L)) + H[1] * Math.abs(dot(U[1], L)) + H[2] * Math.abs(dot(U[2], L));
  let fa = null, fb = null, ed = null;
  for (let k = 0; k < 3; k++) {
    for (const [U, which] of [[Ua, 'a'], [Ub, 'b']]) {
      const L = U[k], dist = dot(D, L), ov = rad(Ua, Ha, L) + rad(Ub, Hb, L) - Math.abs(dist);
      if (ov < 0) return;
      const f = { ov, k, L, sg: dist >= 0 ? 1 : -1 };
      if (which === 'a') { if (!fa || ov < fa.ov) fa = f; } else if (!fb || ov < fb.ov) fb = f;
    }
  }
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    let L = cross(Ua[i], Ub[j]); const m = Math.hypot(L[0], L[1], L[2]); if (m < 1e-5) continue;
    L = [L[0] / m, L[1] / m, L[2] / m];
    const dist = dot(D, L), ov = rad(Ua, Ha, L) + rad(Ub, Hb, L) - Math.abs(dist);
    if (ov < 0) return;
    if (!ed || ov < ed.ov) ed = { ov, i, j, L: dist >= 0 ? L : [-L[0], -L[1], -L[2]] };
  }
  /* 面を優先（わずかな差なら面）。b の面は a の面より十分浅いときだけ */
  let face = fa, refA = true;
  if (fb.ov < 0.95 * fa.ov - 5e-4) { face = fb; refA = false; }
  if (ed && ed.ov < 0.95 * face.ov - 1e-3) {
    /* 辺どうし：a の辺（向き i）と b の辺（向き j） */
    const n = ed.L;   // a → b
    const pa = [a.x, a.y, a.z], pb = [b.x, b.y, b.z];
    for (let k = 0; k < 3; k++) if (k !== ed.i) { const sg = dot(Ua[k], n) > 0 ? 1 : -1; for (let q = 0; q < 3; q++) pa[q] += Ua[k][q] * Ha[k] * sg; }
    for (let k = 0; k < 3; k++) if (k !== ed.j) { const sg = dot(Ub[k], n) > 0 ? -1 : 1; for (let q = 0; q < 3; q++) pb[q] += Ub[k][q] * Hb[k] * sg; }
    const da = Ua[ed.i], db = Ub[ed.j], r = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]];
    const e = dot(da, db), den = 1 - e * e;
    let sa = den > 1e-9 ? (dot(r, da) - e * dot(r, db)) / den : 0; sa = clamp(sa, -Ha[ed.i], Ha[ed.i]);
    let sb = dot(da, db) * sa - dot(r, db); sb = clamp(sb, -Hb[ed.j], Hb[ed.j]);
    const qa = [pa[0] + da[0] * sa, pa[1] + da[1] * sa, pa[2] + da[2] * sa], qb = [pb[0] + db[0] * sb, pb[1] + db[1] * sb, pb[2] + db[2] * sb];
    push(a, b, n, ed.ov, [(qa[0] + qb[0]) / 2, (qa[1] + qb[1]) / 2, (qa[2] + qb[2]) / 2], `e${ed.i}${ed.j}`);
    return;
  }
  const R = refA ? a : b, I = refA ? b : a, UR = refA ? Ua : Ub, UI = refA ? Ub : Ua, HR = refA ? Ha : Hb, HI = refA ? Hb : Ha;
  const sgn = refA ? face.sg : -face.sg;   // 基準の面の外向き法線 ＝ R → I
  const n = [UR[face.k][0] * sgn, UR[face.k][1] * sgn, UR[face.k][2] * sgn];
  const fc = [R.x + n[0] * HR[face.k], R.y + n[1] * HR[face.k], R.z + n[2] * HR[face.k]];
  /* 相手の箱の、n にいちばん逆を向いた面 */
  let m = 0, best = -1; for (let k = 0; k < 3; k++) { const v = Math.abs(dot(UI[k], n)); if (v > best) { best = v; m = k; } }
  const si = dot(UI[m], n) > 0 ? -1 : 1, a1 = (m + 1) % 3, a2 = (m + 2) % 3;
  const ic = [I.x + UI[m][0] * HI[m] * si, I.y + UI[m][1] * HI[m] * si, I.z + UI[m][2] * HI[m] * si];
  let poly = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([p, q]) => [0, 1, 2].map(t => ic[t] + UI[a1][t] * HI[a1] * p + UI[a2][t] * HI[a2] * q));
  /* 基準の面の 4 つの縁で切り取る */
  for (let t = 0; t < 3; t++) {
    if (t === face.k) continue;
    for (const sd of [1, -1]) {
      const u = [UR[t][0] * sd, UR[t][1] * sd, UR[t][2] * sd], lim = HR[t];
      const f = p => dot([p[0] - R.x, p[1] - R.y, p[2] - R.z], u) - lim;
      const out = [];
      for (let q = 0; q < poly.length; q++) {
        const P = poly[q], Q = poly[(q + 1) % poly.length], fp = f(P), fq = f(Q);
        if (fp <= 0) out.push(P);
        if ((fp < 0 && fq > 0) || (fp > 0 && fq < 0)) { const w = fp / (fp - fq); out.push([P[0] + (Q[0] - P[0]) * w, P[1] + (Q[1] - P[1]) * w, P[2] + (Q[2] - P[2]) * w]); }
      }
      poly = out; if (!poly.length) return;
    }
  }
  const t1 = (face.k + 1) % 3, t2 = (face.k + 2) % 3;
  for (const P of poly) {
    const sep = dot([P[0] - fc[0], P[1] - fc[1], P[2] - fc[2]], n);
    if (sep >= 0) continue;
    const C = [P[0] - n[0] * sep / 2, P[1] - n[1] * sep / 2, P[2] - n[2] * sep / 2];
    /* 力積を引きつぐための名前：基準の面と、面の上での位置（2 cm ごと） */
    const lr = [P[0] - R.x, P[1] - R.y, P[2] - R.z];
    push(R, I, n, -sep, C, `f${face.k}${sgn}:${Math.round(dot(lr, UR[t1]) / 0.02)},${Math.round(dot(lr, UR[t2]) / 0.02)}`);
  }
}
