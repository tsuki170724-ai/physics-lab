/* ===== 回転もする台（剛体）と、台どうしの衝突 =====
   台の形（なめらかな曲線＋底）を、一様な板として重心・慣性モーメントを求め、
   重心の位置（mvX, mvDy：はじめからのずれ）・角度 mvAng・速度 (mvV, mvVy)・角速度 mvW で動かす。
   コース・床・壁との接触と、台どうしの接触は、力積をくり返し加えて解く（物理エンジンと同じ方法）。
   回転しない台は、横（落ちる台は上下も）にだけ動く剛体として、台どうしの衝突に加わる。 */
const cartRot = c => !!(c && c.mvM && c.mvFall && c.mvRot);
/* 多角形の面積・重心・重心のまわりの「面積の 2 次モーメント」（x² ＋ y² の積分） */
function cartPolyProps(P) {
  let A = 0, cx = 0, cy = 0, J = 0;
  for (let i = 0; i < P.length; i++) {
    const [x0, y0] = P[i], [x1, y1] = P[(i + 1) % P.length], cr = x0 * y1 - x1 * y0;
    A += cr; cx += (x0 + x1) * cr; cy += (y0 + y1) * cr; J += cr * (x0 * x0 + x0 * x1 + x1 * x1 + y0 * y0 + y0 * y1 + y1 * y1);
  }
  A /= 2; if (Math.abs(A) < 1e-9) { const n = P.length || 1; return { A: 1e-9, cx: P.reduce((t, q) => t + q[0], 0) / n, cy: P.reduce((t, q) => t + q[1], 0) / n, J: 1e-9 }; }
  cx /= 6 * A; cy /= 6 * A; J /= 12;
  return { A: Math.abs(A), cx, cy, J: Math.abs(J) - Math.abs(A) * (cx * cx + cy * cy) };
}
/* 台の形を、台に固定した向き（重心が原点）で用意する。形が変わったら（編集したら）作り直す */
function cartRB(c) {
  if (c._rb && c._rb.ref === c.pts) return c._rb;
  const ang = c.mvAng || 0, ca = Math.cos(-ang), sa = Math.sin(-ang);
  const U = c.pts.map(q => [q[0] * ca - q[1] * sa, q[0] * sa + q[1] * ca]);
  const cp = labCurvePoly({ pts: U }), poly = cp.pts, lo = Math.min(...poly.map(q => q[1])) - 0.05;   // 曲線の下に 5 cm の厚みの底
  const closed = poly.map(q => q.slice()); closed.push([poly[poly.length - 1][0], lo], [poly[0][0], lo]);
  const pr = cartPolyProps(closed), cu = [pr.cx, pr.cy];
  const sh = q => [q[0] - cu[0], q[1] - cu[1]];
  const cw = [cu[0] * Math.cos(ang) - cu[1] * Math.sin(ang), cu[0] * Math.sin(ang) + cu[1] * Math.cos(ang)];
  const rb = { loc: U.map(sh), locPoly: poly.map(sh), locClosed: closed.map(sh), cum: cp.cum, I: Math.max(1e-6, c.mvM * pr.J / pr.A), c0: [cw[0] - (c.mvX || 0), cw[1] - (c.mvDy || 0)], com: cw, ref: null };
  c._rb = rb;
  cartPose(c);
  return rb;
}
/* いまの位置・角度から、台の形（制御点・曲線・底をふくむ多角形）を置き直す */
function cartPose(c) {
  const rb = c._rb, a = c.mvAng || 0, ca = Math.cos(a), sa = Math.sin(a), X = rb.c0[0] + (c.mvX || 0), Y = rb.c0[1] + (c.mvDy || 0);
  const T = q => [X + q[0] * ca - q[1] * sa, Y + q[0] * sa + q[1] * ca];
  rb.com = [X, Y];
  c.pts = rb.loc.map(T); rb.ref = c.pts;
  c._key = labPtsKey(c.pts); c._poly = { pts: rb.locPoly.map(T), cum: rb.cum };
  rb.closedW = rb.locClosed.map(T);
  /* 物体が当たる面：曲線だけでなく、底と側面もふくめた外形（ひと回りする折れ線） */
  const L = rb.closedW.concat([rb.closedW[0]]), cum = [0];
  for (let i = 1; i < L.length; i++) cum.push(cum[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]));
  rb.loop = { pts: L, cum };
}
/* はじめの位置の形（「はじめから」でもどる形。保存にも使う） */
function cartHome(c) {
  if (cartRot(c) && c._rb && (c.mvAng || c.mvX || c.mvDy)) {
    const rb = cartRB(c), a = -(c.mvAng || 0), ca = Math.cos(a), sa = Math.sin(a), X = rb.c0[0] + (c.mvX || 0), Y = rb.c0[1] + (c.mvDy || 0);
    return c.pts.map(q => { const dx = q[0] - X, dy = q[1] - Y; return [rb.c0[0] + dx * ca - dy * sa, rb.c0[1] + dx * sa + dy * ca]; });
  }
  return c.pts.map(q => [q[0] - (c.mvX || 0), q[1] - (c.mvDy || 0)]);
}
/* 台を動かす（位置補正などで） */
function cartShift(c, dx, dy, da) {
  if (cartRot(c)) { cartRB(c); c.mvX = (c.mvX || 0) + dx; c.mvDy = (c.mvDy || 0) + dy; c.mvAng = (c.mvAng || 0) + da; cartPose(c); return; }
  if (!dx && !dy) return;
  c.pts = c.pts.map(q => [q[0] + dx, q[1] + dy]); c.mvX = (c.mvX || 0) + dx; c.mvDy = (c.mvDy || 0) + dy;
}
const cartCom = c => (cartRot(c) ? cartRB(c).com : null);
const cartInvMy = c => (c.mvFall ? 1 / c.mvM : 0);
const cartInvI = c => (cartRot(c) ? 1 / cartRB(c).I : 0);
function cartPtVel(c, r) { const w = cartRot(c) ? c.mvW || 0 : 0; return [(c.mvV || 0) - w * r[1], (c.mvFall ? c.mvVy || 0 : 0) + w * r[0]]; }
function cartApply(c, r, jx, jy) { c.mvV = (c.mvV || 0) + jx / c.mvM; if (c.mvFall) c.mvVy = (c.mvVy || 0) + jy / c.mvM; if (cartRot(c)) c.mvW = (c.mvW || 0) + (r[0] * jy - r[1] * jx) / cartRB(c).I; }
function cartK(c, r, nx, ny) { const rn = r[0] * ny - r[1] * nx; return nx * nx / c.mvM + ny * ny * cartInvMy(c) + rn * rn * cartInvI(c); }
function cartKE(c) { return 0.5 * c.mvM * ((c.mvV || 0) ** 2 + (c.mvFall ? (c.mvVy || 0) ** 2 : 0)) + (cartRot(c) ? 0.5 * cartRB(c).I * (c.mvW || 0) ** 2 : 0); }
function cartInPoly(x, y, P) { let inside = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside; } return inside; }
/* 点にいちばん近い多角形の辺：距離と、外向きの法線 */
function cartNearEdge(x, y, P) {
  let best = null;
  for (let i = 0; i < P.length; i++) {
    const [ax, ay] = P[i], [bx, by] = P[(i + 1) % P.length], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy; if (L2 < 1e-12) continue;
    const u = clamp(((x - ax) * dx + (y - ay) * dy) / L2, 0, 1), qx = ax + dx * u, qy = ay + dy * u, d = Math.hypot(x - qx, y - qy);
    if (!best || d < best.d) best = { d, i, ax, ay, dx, dy };
  }
  if (!best) return null;
  /* 外向き：辺の法線のうち、多角形の外を向くほう（辺の中点から少し出た点が外にあるか） */
  const L = Math.hypot(best.dx, best.dy); let nx = -best.dy / L, ny = best.dx / L;
  const mx = best.ax + best.dx / 2 + nx * 1e-4, my = best.ay + best.dy / 2 + ny * 1e-4;
  if (cartInPoly(mx, my, P)) { nx = -nx; ny = -ny; }
  return { d: best.d, nx, ny };
}
const cartBox = P => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const [x, y] of P) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return [x0, x1, y0, y1]; };
/* 回転する台と、まわりの線分（コース・床・壁など）との接触。法線は線分 → 台 */
function cartObsContacts(c, obs, G, ki) {
  const rb = cartRB(c), W = rb.closedW, com = rb.com, [x0, x1, y0, y1] = cartBox(W);
  obs.forEach((o, k) => {
    const [ax, ay, bx, by] = o;
    if (Math.max(ax, bx) < x0 - 0.05 || Math.min(ax, bx) > x1 + 0.05 || Math.max(ay, by) < y0 - 0.05 || Math.min(ay, by) > y1 + 0.05) return;
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy); if (L < 1e-9) return;
    /* 床はいつも上向き。ほかの線（コース）は、台の重心がある側を表とする */
    const floor = o[4] === 'floor';
    let nx = -dy / L, ny = dx / L; if (floor ? ny < 0 : (com[0] - ax) * nx + (com[1] - ay) * ny < 0) { nx = -nx; ny = -ny; }
    W.forEach(([vx, vy], i) => {
      const d = (vx - ax) * nx + (vy - ay) * ny; if (d >= 0.002 || d < (floor ? -2 : -0.3)) return;
      const u = ((vx - ax) * dx + (vy - ay) * dy) / (L * L); if (u < 0 || u > 1) return;
      G.push({ a: c, b: null, nx, ny, x: vx, y: vy, pen: -d, key: `${ki}|${c.id}|o${k}v${i}` });
    });
    for (const [ex, ey, w] of [[ax, ay, 'a'], [bx, by, 'b']]) {
      if (!cartInPoly(ex, ey, W)) continue;
      const e = cartNearEdge(ex, ey, W); if (!e) continue;
      G.push({ a: c, b: null, nx: -e.nx, ny: -e.ny, x: ex, y: ey, pen: e.d, key: `${ki}|${c.id}|o${k}${w}` });
    }
  });
}
/* 台どうし：一方の多角形の頂点が、もう一方に入っていれば接触（法線は b → a） */
function cartPairContacts(A, B, G, ki) {
  const PA = cartPoly(A, 0, 0), PB = cartPoly(B, 0, 0), ba = cartBox(PA), bb = cartBox(PB);
  if (ba[1] < bb[0] - 0.01 || bb[1] < ba[0] - 0.01 || ba[3] < bb[2] - 0.01 || bb[3] < ba[2] - 0.01) return;
  for (const [P, Q, a, b, tg] of [[PA, PB, A, B, 'A'], [PB, PA, B, A, 'B']]) {
    P.forEach(([x, y], i) => {
      if (!cartInPoly(x, y, Q)) return;
      const e = cartNearEdge(x, y, Q); if (!e || e.d > 0.3) return;
      G.push({ a, b, nx: e.nx, ny: e.ny, x, y, pen: e.d, key: `${ki}|${A.id}|${B.id}|${tg}${i}` });
    });
  }
}
function cartContactsAll(s, carts, obsFn, overlapZ) {
  const G = [];
  for (const c of carts) if (cartRot(c)) cartObsContacts(c, obsFn(c), G, 'o');
  for (let i = 0; i < carts.length; i++) for (let j = i + 1; j < carts.length; j++) if (overlapZ(carts[i], carts[j]) && (carts[i].mvFall || carts[j].mvFall || true)) cartPairContacts(carts[i], carts[j], G, 'p');
  return G;
}
/* 速度：接触の力積を求める（はね返り・摩擦をふくむ）。ぶつかったり、すべったりして失った運動エネルギーは熱 */
function cartImpulses(s, p, dt, carts, obsFn, overlapZ) {
  for (const c of carts) { c._cc = false; c._bnc = false; }
  const G = cartContactsAll(s, carts, obsFn, overlapZ);
  const prev = s._cw && Math.abs((s.t || 0) - s._cwT) < dt * 1.5 ? s._cw : null;
  s._cw = new Map(); s._cwT = (s.t || 0) + dt;
  if (!G.length) return;
  const rel = c => { const va = cartPtVel(c.a, c.ra), vb = c.b ? cartPtVel(c.b, c.rb) : [0, 0]; return [va[0] - vb[0], va[1] - vb[1]]; };
  const KE = c => cartKE(c.a) + (c.b ? cartKE(c.b) : 0);
  const app = (c, jx, jy) => { cartApply(c.a, c.ra, jx, jy); if (c.b) cartApply(c.b, c.rb, -jx, -jy); };
  for (const c of G) {
    const ca = cartCom(c.a), cb = c.b ? cartCom(c.b) : null;
    c.ra = ca ? [c.x - ca[0], c.y - ca[1]] : [0, 0]; c.rb = cb ? [c.x - cb[0], c.y - cb[1]] : [0, 0];
    c.tx = -c.ny; c.ty = c.nx;
    c.kn = cartK(c.a, c.ra, c.nx, c.ny) + (c.b ? cartK(c.b, c.rb, c.nx, c.ny) : 0);
    c.kt = cartK(c.a, c.ra, c.tx, c.ty) + (c.b ? cartK(c.b, c.rb, c.tx, c.ty) : 0);
    const v = rel(c); c.vn0 = v[0] * c.nx + v[1] * c.ny; c.vt0 = v[0] * c.tx + v[1] * c.ty;
    const e = c.b ? Math.min(c.a.mvE ?? 0.3, c.b.mvE ?? 0.3) : c.a.mvE ?? 0.3;
    c.mu = c.b ? Math.sqrt((c.a.mvMu ?? 0.4) * (c.b.mvMu ?? 0.4)) : c.a.mvMu ?? 0.4;
    c.impact = c.vn0 < -Math.max(2.5 * p.g * dt, 0.15);   // 物がのって押されているだけの小さな速さは、衝突としない
    /* はね返り：このステップで重力が加えた分を除いた、ぶつかる直前の速さで考える（はね返るたびにエネルギーが増えないように） */
    const gn = c.b ? 0 : (c.a.mvFall ? p.g * dt * c.ny : 0), vpre = c.vn0 + gn;
    /* はね返ったあとは、このステップの残りで重力の分だけおそくなる（位置は自由落下と同じに進める） */
    c.bounce = vpre < -0.4 && e > 0;
    c.target = c.bounce ? -e * vpre - gn : 0;
    c.jn = 0; c.jt = 0;
    c.a._cc = true; if (c.b) c.b._cc = true;
    if (c.bounce && !c.b) c.a._bnc = true;
    const w = prev && prev.get(c.key);
    if (w && !c.impact && c.kn > 0) { c.jn = w.jn * 0.95; c.jt = clamp(w.jt * 0.95, -c.mu * c.jn, c.mu * c.jn); app(c, c.jn * c.nx + c.jt * c.tx, c.jn * c.ny + c.jt * c.ty); }
  }
  const N = G.length;
  for (let it = 0; it < 14; it++) for (let ii = 0; ii < N; ii++) {
    const c = G[it % 2 ? N - 1 - ii : ii]; if (c.kn <= 0) continue;
    let v = rel(c);
    const vn = v[0] * c.nx + v[1] * c.ny, j0 = c.jn;
    c.jn = Math.max(0, j0 + (c.target - vn) / c.kn);
    const dj = c.jn - j0; if (dj) app(c, dj * c.nx, dj * c.ny);
    if (c.mu > 0 && c.kt > 0) {
      v = rel(c);
      const vt = v[0] * c.tx + v[1] * c.ty, t0 = c.jt;
      c.jt = clamp(t0 - vt / c.kt, -c.mu * c.jn, c.mu * c.jn);
      const dt2 = c.jt - t0; if (dt2) app(c, dt2 * c.tx, dt2 * c.ty);
    }
  }
  for (const c of G) if (c.jn > 0 && !c.impact) s._cw.set(c.key, { jn: c.jn, jt: c.jt });
  /* ぶつかった（または、すべった）ステップは、台の力学的エネルギーの減った分を熱にする（cartHeat） */
  s._cartDiss = G.some(c => c.impact || (c.jn > 0 && Math.abs(c.vt0) >= 0.02 && c.mu > 0));
  void KE;
}
/* 台の力学的エネルギー（運動エネルギー ＋ 重力の位置エネルギー） */
const cartE = (c, g) => cartKE(c) + (c.mvFall ? c.mvM * g * (c.mvDy || 0) : 0);
function cartHeatBegin(s, carts, g) { for (const c of carts) c._E0 = cartE(c, g); s._cartDiss = false; }
function cartHeatEnd(s, carts, g) {
  if (!s._cartDiss) return;
  let q = 0; for (const c of carts) if (c._cc) q += c._E0 - cartE(c, g);
  if (q > 0) { s.heat = (s.heat || 0) + q; s._diss = true; }
}
/* 回転する台の位置・角度を進める（ほかのものに触れていない間は、重力だけの落下を正確に） */
function cartIntegrate(s, p, c, dt) {
  cartRB(c);
  const dy = ((c.mvVy || 0) + (c._cc && !c._bnc ? 0 : 0.5 * p.g * dt)) * dt;
  c.mvX = (c.mvX || 0) + (c.mvV || 0) * dt; c.mvDy = (c.mvDy || 0) + dy; c.mvAng = (c.mvAng || 0) + (c.mvW || 0) * dt;
  cartPose(c); c._onFloor = false;
}
/* 位置：めりこみをもどす（回転もふくめて）。台が回転するときだけ */
function cartPosFix(s, carts, obsFn, overlapZ) {
  if (!carts.some(cartRot)) return;
  for (let it = 0; it < 4; it++) {
    const G = cartContactsAll(s, carts, obsFn, overlapZ).filter(c => c.pen > 0.001 && (cartRot(c.a) || cartRot(c.b)));
    if (!G.length) break;
    /* 同じ台の接触は、いちばん深いものから（重ねてもどしすぎない） */
    G.sort((u, v) => v.pen - u.pen);
    const done = new Set();
    for (const c of G) {
      const kk = c.a.id + '|' + (c.b ? c.b.id : ''); if (done.has(kk)) continue; done.add(kk);
      const ca = cartCom(c.a), cb = c.b ? cartCom(c.b) : null, ra = ca ? [c.x - ca[0], c.y - ca[1]] : [0, 0], rb = cb ? [c.x - cb[0], c.y - cb[1]] : [0, 0];
      const k = cartK(c.a, ra, c.nx, c.ny) + (c.b ? cartK(c.b, rb, c.nx, c.ny) : 0); if (k <= 0) continue;
      const lam = (c.pen - 0.0005) * 0.8 / k;
      const mv = (o, r, sg) => cartShift(o, sg * c.nx * lam / o.mvM, sg * c.ny * lam * cartInvMy(o), sg * (r[0] * c.ny - r[1] * c.nx) * lam * cartInvI(o));
      mv(c.a, ra, 1); if (c.b) mv(c.b, rb, -1);
    }
  }
}
/* 動く台の外形（曲線 ＋ 側面 ＋ 底）。物体はこの外形に当たる（台の中は空洞ではない） */
function cartLoopPts(P, rot) {
  const lo = Math.min(...P.map(q => q[1])), yb = rot ? lo - 0.05 : (lo >= 0 ? Math.max(0, lo - 0.05) : lo - 0.05);
  const L = P.map(q => q.slice()); L.push([P[P.length - 1][0], yb], [P[0][0], yb], [P[0][0], P[0][1]]);
  return L;
}
function cartLoop(c) {
  if (cartRot(c)) return cartRB(c).loop;
  const poly = labCurvePoly(c);
  if (poly._loop) return poly._loop;
  const L = cartLoopPts(poly.pts, false), cum = [0];
  for (let i = 1; i < L.length; i++) cum.push(cum[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]));
  return (poly._loop = { pts: L, cum });
}
/* 2D の剛体の箱が回転する台に当たるとき、台を「物体」として扱うための窓口（読み書きは台の値に直接つながる） */
function cartProxy(c) {
  if (c._prx) return c._prx;
  const o = { rigid: true, fixed: false, held: false, shape: 'cart', e: c.mvE ?? 0.3,
    get m() { return c.mvM; }, get _cartI() { return cartRB(c).I; }, get x() { return cartRB(c).com[0]; }, get y() { return cartRB(c).com[1]; },
    get vx() { return c.mvV || 0; }, set vx(v) { c.mvV = v; }, get vy() { return c.mvVy || 0; }, set vy(v) { c.mvVy = v; }, get w() { return c.mvW || 0; }, set w(v) { c.mvW = v; } };
  c._prx = o; return o;
}
/* 曲線の制御点が変わったかを見分ける数（文字列にしないので速い） */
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
/* 折れ線上で (x, y) にいちばん近い点。win があれば、弧の長さ s0 の前後 win だけを探す */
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
/* なぞった線を、曲線の通る点に間引く（Ramer–Douglas–Peucker） */
function labSimplify(pts, eps) {
  if (pts.length < 3) return pts.slice();
  const keep = new Array(pts.length).fill(false); keep[0] = keep[pts.length - 1] = true;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [i0, i1] = st.pop(); let dm = 0, im = -1;
    for (let i = i0 + 1; i < i1; i++) { const d = distSeg(pts[i][0], pts[i][1], pts[i0][0], pts[i0][1], pts[i1][0], pts[i1][1]); if (d > dm) { dm = d; im = i; } }
    if (dm > eps) { keep[im] = true; st.push([i0, im], [im, i1]); }
  }
  let out = pts.filter((_, i) => keep[i]);
  /* 長すぎる区間には点を足す（曲線が暴れないように） */
  const res = [out[0]];
  for (let i = 1; i < out.length; i++) {
    const a = out[i - 1], b = out[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.4);
    for (let k = 1; k < n; k++) res.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
    res.push(b);
  }
  return res.slice(0, 40).map(q => [+q[0].toFixed(3), +q[1].toFixed(3)]);
}

/* ----- 物理の1ステップ ----- */
function labSurfaces(s, p) {
  const out = [];
  for (const sg of s.segs) out.push({ id: sg.id, kind: 'seg', sg, mu: sg.mu, muk: sg.muk, belt: sg.belt || 0 });
  for (const c of s.curves) out.push({ id: c.id, kind: 'curve', poly: c.mvM ? cartLoop(c) : labCurvePoly(c), mu: c.mu, muk: c.muk, mv: c.mvM ? c : null });
  if (p.floor) out.push({ id: 'floor', kind: 'seg', sg: { x1: -50, y1: 0, x2: 60, y2: 0 }, mu: null });
  labTankSurfaces(s, out);
  if (p.walls) { out.push({ id: 'wallL', kind: 'seg', sg: { x1: 0, y1: -1, x2: 0, y2: 50 }, mu: null }, { id: 'wallR', kind: 'seg', sg: { x1: LAB_W, y1: 50, x2: LAB_W, y2: -1 }, mu: null }); }
  return out;
}
/* 面との接触。
   続けて触れている（面に沿って動いている）ときは、面に向かう速度を消すだけにして、
   そのステップのエネルギーの出入りを labStep の最後で合わせる（曲線を折れ線で表しても目減りしない）。
   急な折れ目にぶつかったときや、はじめて触れたときは、はね返り係数を使った衝突として扱う。 */
function labContact(s, b, sf, cx, cy, sPar, prev, next) {
  let nx = b.x - cx, ny = b.y - cy; const dist = Math.hypot(nx, ny);
  if (dist >= b.r) return;
  if (dist < 1e-9) { nx = prev ? prev.nx : 0; ny = prev ? prev.ny : 1; } else { nx /= dist; ny /= dist; }
  b.x += nx * (b.r - dist); b.y += ny * (b.r - dist);
  if (sf.mv) {
    /* 動く台：台は水平にだけ、なめらかに動く。台との間に摩擦はないとする。運動量は水平方向に保存 */
    /* 上下にも動く台は、床で支えられていて下へ押されるときを除き、上下にも押し返される */
    /* 回転する台は、接している点の速度（重心の速度 ＋ 回転の分）で考え、力積で回転も変える */
    const P = sf.mv, rt = cartRot(P), vert = P.mvFall && (rt || !(P._onFloor && ny > 0));
    const rr = rt ? [cx - cartCom(P)[0], cy - cartCom(P)[1]] : [0, 0], pv = cartPtVel(P, rr), rn = rr[0] * ny - rr[1] * nx, iI = rt ? 1 / cartRB(P).I : 0;
    const vn = (b.vx - pv[0]) * nx + (b.vy - pv[1]) * ny;
    b._mvc = true;
    if (vn < 0) {
      /* 続けて触れていて、面に向かう速さが小さいときだけ「すべる」。速くぶつかったときは、はね返り係数で衝突させる */
      const slp = !!prev && prev.nx * nx + prev.ny * ny > 0.9 && -vn <= 0.2 * Math.hypot(b.vx - pv[0], b.vy - pv[1]) + 0.05, persistent = slp, e = persistent || Math.abs(vn) < 0.4 ? 0 : b.e;
      const k = 1 / b.m + (nx * nx + (vert ? ny * ny : 0)) / P.mvM + rn * rn * iI, j = -(1 + e) * vn / k;
      b.vx += j / b.m * nx; b.vy += j / b.m * ny; P.mvV = (P.mvV || 0) - j * nx / P.mvM;
      if (vert) P.mvVy = (P.mvVy || 0) - j * ny / P.mvM;
      if (rt) P.mvW = (P.mvW || 0) - j * rn * iI;
      b._jNx += j * nx; b._jNy += j * ny;
      if (!persistent) { s.heat += 0.5 * vn * vn * (1 - e * e) / k; b._hit = true; b._hitX = true; s._diss2 = true; }
    }
    next[sf.id] = { nx, ny, s: sPar, age: 0 };
    return;
  }
  const persistent = !!prev && prev.nx * nx + prev.ny * ny > 0.9;
  const vn = b.vx * nx + b.vy * ny;
  /* 棒の先の球が面にぶつかるときは、棒の力と同時に解く */
  if (vn < -0.4 && !persistent && s._G2 && s.links.length && !labRot(b) && !b.chain && !b.soft && labRodded(s, b)) {
    b.x -= nx * (b.r - dist); b.y -= ny * (b.r - dist);   /* ぶつかった瞬間は位置を押しもどさない（棒の向きがずれて、エネルギーが合わなくなるため）。はね返る速さで自然に離れる */
    s._G2.push({ nopos: true, sf, kind: 'ball', nx, ny, x1: cx, y1: cy, ex: cx, ey: cy, px: b.x - nx * b.r, py: b.y - ny * b.r, A: null, B: b, mu: labMu(b, sf), e: b.e, thr: -0.4, surf: true });
    next[sf.id] = { nx, ny, s: sPar, age: 0 }; return;
  }
  if (vn < 0) {
    const tx = -ny, ty = nx, sp = Math.hypot(b.vx, b.vy);
    let vt = b.vx * tx + b.vy * ty;
    const vf = Math.min(0, (b.fx * nx + b.fy * ny) / b.m * (s._dt || 0));
    const vturn = Math.min(0, vn - vf);
    const jn = -vn;
    /* 摩擦の上限に使う垂直抗力の力積。質点（回転しない）がぶつかった瞬間の力積は、摩擦の上限に入れない
       （大きさのない質点はぶつかる瞬間に転がることができないので、衝突は面に沿った速さを変えないとする。
       面に触れ続けている間の摩擦はふつうにはたらく。転がりまで考えるときは剛体を選ぶ） */
    let jf = jn;
    if (persistent && -vturn <= 0.2 * sp) {
      b.vx = vt * tx; b.vy = vt * ty; b._slid = true;
      b._jNx -= b.m * vn * nx; b._jNy -= b.m * vn * ny;
    } else {
      /* 反発係数 1 の物体は、ゆっくりぶつかっても（続けて触れているのでなければ）はね返す */
      const el1 = b.e >= 1 - 1e-9, resting = el1 ? persistent && -vn < 0.05 : persistent || Math.abs(vn) < 0.4;
      const e = resting ? 0 : b.e, J = -(1 + e) * vn;
      b.vx += J * nx; b.vy += J * ny;
      b._jNx += b.m * J * nx; b._jNy += b.m * J * ny;
      if (!persistent || -vn > 0.3) { const dq = 0.5 * b.m * Math.max(0, vn * vn * (1 - e * e) - (resting ? vf * vf : 0)); s.heat += dq; b._qh = (b._qh || 0) + dq; s._diss2 = true; }
      if (!labRot(b) && -vn > 0.3) jf = 0;
      vt = b.vx * tx + b.vy * ty; b._hit = true; if (e >= 1) b._hitE = true; else b._hitX = true;
    }
    /* 摩擦：接している点のすべりの速さ u（剛体の球は回転のぶん ωr を引く）を止められるだけの力積が
       静止摩擦の上限 μN·Δt 以内なら止める（静止摩擦・転がり）。こえれば動摩擦 μ'N·Δt。 */
    const mu = labMu(b, sf), rot = labRot(b);
    const ki = rot ? 1 / b.m + b.r * b.r / labI(b) : 1 / b.m;
    /* ベルトコンベア：面そのものが動いているので、ベルトに対するすべりで考える */
    const vbt = sf.belt ? labBeltVt(sf.sg, sf.belt, tx, ty) : 0;
    if (sf.belt) b._belt = true;
    const u = vt - (rot ? b.w * b.r : 0) - vbt;
    if (mu.s > 0 && u !== 0 && jf > 0) {
      let Jt = -u / ki;
      const kinetic = Math.abs(Jt) > mu.s * b.m * jf;
      if (kinetic) { Jt = -Math.sign(u) * mu.k * b.m * jf; b._kin = true; }
      const K1 = labKE(b);
      b.vx += Jt / b.m * tx; b.vy += Jt / b.m * ty;
      if (rot) b.w -= b.r * Jt / labI(b);
      b._jFx += Jt * tx; b._jFy += Jt * ty;
      /* 熱 ＝ ベルト（面）がした仕事 − 増えた運動エネルギー */
      const wb = Jt * vbt; s.wbelt = (s.wbelt || 0) + wb;
      /* 静止摩擦で止まっている質点（下でずれを位置ごともどす）は、すべっていないので熱は出ない。
         このステップで重力が与えた見かけの運動エネルギーを消しただけなので、熱に数えない（数えると、止まっているのに熱が増え続ける） */
      const stuck = !kinetic && !rot && !sf.belt && Math.abs(u) < 0.05;
      /* すべらずに転がっているとき、静止摩擦は仕事をしない（コースの折れ目で生じるわずかなずれを熱に数えない） */
      const noslip = rot && !kinetic && !sf.belt && Math.abs(u) < 0.05 && b._slid;
      const dq = stuck || noslip ? 0 : Math.max(0, K1 - labKE(b) + wb);
      s.heat += dq; b._fric += dq; if (dq > 0) s._diss2 = true;
      /* 質点が静止摩擦で止まっているときは、このステップで面に沿ってずれた分ももどす（斜面をじわじわ下がらないように） */
      if (stuck) {
        const d = (b.x - b._xs) * tx + (b.y - b._ys) * ty;
        b.x -= d * tx; b.y -= d * ty; b._stuck = true;
      }
    }
  }
  next[sf.id] = { nx, ny, s: sPar, age: 0 };
}
/* ----- 剛体・形どおりの当たり方 ----- */
/* 箱の半分の幅・半分の高さ（asp ＝ 横の長さ ÷ たての長さ） */
const labHX = b => b.r * (b.shape === 'box' ? (b.asp || 1) : 1);
const labHY = b => b.r;
const labHM = b => Math.max(labHX(b), labHY(b));
/* ぶつかるかもしれない物体の組だけを選ぶ（x の範囲で並べかえて、重なる組だけを調べる）。物体が多いときも速く計算できる */
function labPairs(bodies) {
  const n = bodies.length, out = [];
  if (n < 24) { for (let i = 0; i < n; i++) for (let k = i + 1; k < n; k++) out.push([i, k]); return out; }
  const lo = new Float64Array(n), hi = new Float64Array(n), ylo = new Float64Array(n), yhi = new Float64Array(n), idx = new Array(n);
  for (let i = 0; i < n; i++) { const b = bodies[i], e = Math.max(b.r, labHM(b) * 1.5) + 0.02; lo[i] = b.x - e; hi[i] = b.x + e; ylo[i] = b.y - e; yhi[i] = b.y + e; idx[i] = i; }
  idx.sort((a, b) => lo[a] - lo[b]);
  for (let p = 0; p < n; p++) { const i = idx[p]; for (let q = p + 1; q < n; q++) { const k = idx[q]; if (lo[k] > hi[i]) break; if (ylo[k] > yhi[i] || ylo[i] > yhi[k]) continue; out.push(i < k ? [i, k] : [k, i]); } }
  out.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return out;
}
function labBoxCorners(b) {
  const c = Math.cos(b.ang || 0), sn = Math.sin(b.ang || 0), hx = labHX(b), hy = labHY(b);
  return [[hx, hy], [-hx, hy], [-hx, -hy], [hx, -hy]].map(([u, v]) => [b.x + u * c - v * sn, b.y + u * sn + v * c, u, v]);
}
function labToLocal(b, x, y) { const c = Math.cos(b.ang || 0), sn = Math.sin(b.ang || 0), dx = x - b.x, dy = y - b.y; return [dx * c + dy * sn, -dx * sn + dy * c]; }
function labToWorldDir(b, u, v) { const c = Math.cos(b.ang || 0), sn = Math.sin(b.ang || 0); return [u * c - v * sn, u * sn + v * c]; }
/* 点（中心からのずれ rx, ry）の速度と、そこに力積を加えたときの変化 */
const labPtVel = (b, rx, ry) => (labRot(b) ? [b.vx - b.w * ry, b.vy + b.w * rx] : [b.vx, b.vy]);
function labImp(b, rx, ry, jx, jy) {
  if (b.fixed || b.held) return;
  b.vx += jx / b.m; b.vy += jy / b.m;
  if (labRot(b)) b.w += (rx * jy - ry * jx) / labI(b);
}
const labInvM = b => (b.fixed || b.held ? 0 : 1 / b.m);
const labInvI = b => (labRot(b) && !b.held ? 1 / labI(b) : 0);
/* 剛体の箱と面（直線・曲線・床・壁）の接触 */
function labBoxSurfContacts(b, surfs) {
  const out = [], h = labHM(b), hx = labHX(b), hy = labHY(b), C = labBoxCorners(b);
  const seg = (sf, x1, y1, x2, y2, ends) => {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy); if (L < 1e-9) return;
    let nx = -dy / L, ny = dx / L;
    const dc = (b.x - x1) * nx + (b.y - y1) * ny;
    if (Math.abs(dc) > 1.5 * h + 0.05) return;
    if (dc < 0) { nx = -nx; ny = -ny; }
    const u0 = ((b.x - x1) * dx + (b.y - y1) * dy) / (L * L);
    if (u0 < -1.5 * h / L - 0.05 || u0 > 1 + 1.5 * h / L + 0.05) return;
    for (const [cx, cy, lu, lv] of C) {
      const d = (cx - x1) * nx + (cy - y1) * ny;
      if (d >= 0) continue;
      const u = ((cx - x1) * dx + (cy - y1) * dy) / (L * L);
      if (u < -0.01 || u > 1.01 || d < -2 * hy) continue;
      out.push({ sf, kind: 'corner', nx, ny, x1, y1, lu, lv, px: cx, py: cy });
    }
    if (ends) for (const [ex, ey] of [[x1, y1], [x2, y2]]) {
      const [lx, ly] = labToLocal(b, ex, ey);
      if (Math.abs(lx) >= hx || Math.abs(ly) >= hy) continue;
      const ax = hx - Math.abs(lx) < hy - Math.abs(ly) ? 0 : 1;
      const [wx, wy] = ax === 0 ? labToWorldDir(b, -Math.sign(lx), 0) : labToWorldDir(b, 0, -Math.sign(ly));
      out.push({ sf, kind: 'end', nx: wx, ny: wy, ex, ey, ax, px: ex, py: ey });
    }
  };
  for (const sf of surfs) {
    if (sf.kind === 'seg') { seg(sf, sf.sg.x1, sf.sg.y1, sf.sg.x2, sf.sg.y2, true); continue; }
    const P = sf.poly.pts, R = 1.5 * h + 0.1;
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], q = P[i + 1];
      if (Math.max(a[0], q[0]) < b.x - R || Math.min(a[0], q[0]) > b.x + R || Math.max(a[1], q[1]) < b.y - R || Math.min(a[1], q[1]) > b.y + R) continue;
      seg(sf, a[0], a[1], q[0], q[1], i === 0 || i === P.length - 2);
    }
  }
  return out;
}
/* 接触しているあいだの「めりこみ」（負なら食いこんでいる） */
function labSep(b, c) {
  if (c.kind === 'ball') return (b.x - c.x1) * c.nx + (b.y - c.y1) * c.ny - b.r;
  if (c.kind === 'corner') { const [wx, wy] = labToWorldDir(b, c.lu, c.lv); return (b.x + wx - c.x1) * c.nx + (b.y + wy - c.y1) * c.ny; }
  const l = labToLocal(b, c.ex, c.ey); return -((c.ax ? labHY(b) : labHX(b)) - Math.abs(l[c.ax]));
}
/* 剛体の箱と面の接触を集める（A = null：動かない面、B = 箱、法線は面 → 箱） */
function labRigidBoxSurf(s, b, surfs, next, G) {
  for (const c of labBoxSurfContacts(b, surfs)) {
    c.A = c.sf.mv && cartRot(c.sf.mv) ? cartProxy(c.sf.mv) : null; c.B = b; c.mu = labMu(b, c.sf); c.e = b.e; c.thr = -0.4; c.surf = true;
    G.push(c);
    const prev = next[c.sf.id]; if (!prev || c.ny > prev.ny) next[c.sf.id] = { nx: c.nx, ny: c.ny, s: 0, age: 0 };
  }
}
/* ピンでつながった剛体の球（台車の車輪など）と面の接触も、まとめて解く（ピンの力と同時に解くため） */
function labRigidBallSurf(s, b, surfs, next, G) {
  const prevAll = b.contact || {};
  for (const sf of surfs) {
    let cx, cy, sp = 0;
    if (sf.kind === 'seg') {
      const sg = sf.sg, dx = sg.x2 - sg.x1, dy = sg.y2 - sg.y1, L2 = dx * dx + dy * dy || 1e-12, u = clamp(((b.x - sg.x1) * dx + (b.y - sg.y1) * dy) / L2, 0, 1);
      cx = sg.x1 + dx * u; cy = sg.y1 + dy * u;
    } else {
      const prev = prevAll[sf.id]; let cp = prev ? labPolyClosest(sf.poly, b.x, b.y, prev.s, 1.2) : null;
      if (!cp || cp.d2 > sq(b.r + 0.1)) cp = labPolyClosest(sf.poly, b.x, b.y);
      if (cp && cp.d2 < sq(b.r + 0.02)) cp = labPolySmooth(sf.poly, cp, b.x, b.y);
      if (!cp) continue; cx = cp.cx; cy = cp.cy; sp = cp.s;
    }
    const d = Math.hypot(b.x - cx, b.y - cy); if (d >= b.r + 0.002 || d < 1e-9) continue;
    const nx = (b.x - cx) / d, ny = (b.y - cy) / d;
    G.push({ sf, kind: 'ball', nx, ny, x1: cx, y1: cy, ex: cx, ey: cy, px: b.x - nx * b.r, py: b.y - ny * b.r, A: sf.mv && cartRot(sf.mv) ? cartProxy(sf.mv) : null, B: b, mu: labMu(b, sf), e: b.e, thr: -0.4, surf: true });
    const pv = next[sf.id]; if (!pv || ny > pv.ny) next[sf.id] = { nx, ny, s: sp, age: 0 };
  }
}
/* ほかの玉と、いままさにぶつかっているか（床の上を転がる玉どうしの衝突では、床の摩擦も同時に解く。3D ラボと同じ） */
const labPairHit = (s, b) => s.bodies.some(o => { if (o === b || o.shape === 'box' || o.att) return false; const dx = o.x - b.x, dy = o.y - b.y, d2 = dx * dx + dy * dy, R = o.r + b.r; return d2 < R * R && dx * (o.vx - b.vx) + dy * (o.vy - b.vy) < -0.4 * Math.sqrt(d2); });
const labInJoint = (s, b) => !!(s.joints && s.joints.length) && s.joints.some(j => j.a.id === b.id || (j.b.kind === 'body' && j.b.id === b.id));
/* 接触をまとめて解く（剛体・箱がからむもの）。速度 → 静止摩擦の補正 → 位置の順 */
/* 衝突と同時に解く棒・張った糸（ぶつかった物体につながっているものと、そこからたどれるもの）。
   衝突の力積を棒と別々に計算すると、棒の先の球がぶつかるたびにエネルギーが合わなくなる */
function labHitLinks(s, bodies) {
  const set = new Set(bodies), out = [], used = new Set();
  const ls = s.links.filter(l => l.type !== 'spring' && !(l.via && l.via.length) && (l.type === 'rod' || l._j > 0) && l.a.kind !== 'pulley' && l.b.kind !== 'pulley');
  for (let go = true; go;) { go = false;
    for (const l of ls) { if (used.has(l)) continue; const A = labPos(s, l.a), B = labPos(s, l.b); if (!A || !B || A.chain || B.chain || !(set.has(A) || set.has(B))) continue;
      used.add(l); go = true; if (l.a.kind === 'body') set.add(A); if (l.b.kind === 'body') set.add(B);
      const ea = l.a.kind === 'body' ? labEff(s, A) : null, eb = l.b.kind === 'body' ? labEff(s, B) : null, x = B.x - A.x, y = B.y - A.y; const d = Math.hypot(x, y) || 1e-9;
      const gB = [x / d, y / d], gA = gB.map(v => -v), W = (ea ? ea.k(gA) : 0) + (eb ? eb.k(gB) : 0); if (W > 1e-12) out.push({ l, ea, eb, gA, gB, W, J: 0 }); } }
  return out;
}
/* 棒か張った糸で、ほかの動く物体とつながっているか */
const labRodded = (s, b) => s.links.some(l => l.type !== 'spring' && !(l.via && l.via.length) && (l.type === 'rod' || l._j > 0) && l.a.kind === 'body' && l.b.kind === 'body' && (l.a.id === b.id || l.b.id === b.id));
function labHitLinkSolve(q) {
  const vA = q.ea ? q.ea.vel() : [0, 0, 0], vB = q.eb ? q.eb.vel() : [0, 0, 0];
  let j = 0; for (let k = 0; k < q.gB.length; k++) j += (vB[k] - vA[k]) * q.gB[k]; j /= q.W;
  if (q.l.type === 'string') j = Math.max(j, -q.J);
  if (!j) return 0; q.J += j; if (q.ea) q.ea.imp(q.gA, j); if (q.eb) q.eb.imp(q.gB, j); return Math.abs(j);
}
function labSolveContacts(s, G) {
  if (!G.length) return;
  const vel = (c, Bd, rx, ry) => (Bd ? labPtVel(Bd, rx, ry) : c.bv || [0, 0]);
  const KE = c => (c.A ? labKE(c.A) : 0) + labKE(c.B);
  for (const c of G) {
    const A = c.A, B = c.B, ma = A ? labInvM(A) : 0, mb = labInvM(B), ia = A ? labInvI(A) : 0, ib = labInvI(B);
    c.tx = -c.ny; c.ty = c.nx;
    if (c.surf && c.sf.belt) { const sg = c.sf.sg, L = Math.hypot(sg.x2 - sg.x1, sg.y2 - sg.y1) || 1; c.bv = [c.sf.belt * (sg.x2 - sg.x1) / L, c.sf.belt * (sg.y2 - sg.y1) / L]; }
    if (!c.surf) { B._pair = true; if (A) A._pair = true; }
    c.rax = A ? c.px - A.x : 0; c.ray = A ? c.py - A.y : 0; c.rbx = c.px - B.x; c.rby = c.py - B.y;
    const ran = c.rax * c.ny - c.ray * c.nx, rbn = c.rbx * c.ny - c.rby * c.nx, rat = c.rax * c.ty - c.ray * c.tx, rbt = c.rbx * c.ty - c.rby * c.tx;
    c.kn = ma + mb + ran * ran * ia + rbn * rbn * ib; c.kt = ma + mb + rat * rat * ia + rbt * rbt * ib;
    const va = vel(c, A, c.rax, c.ray), vb = vel(c, B, c.rbx, c.rby);
    c.vn0 = (vb[0] - va[0]) * c.nx + (vb[1] - va[1]) * c.ny; c.vt0 = (vb[0] - va[0]) * c.tx + (vb[1] - va[1]) * c.ty;
    c.bias = c.vn0 < c.thr ? -c.e * c.vn0 : 0;
    c.Jn = 0; c.Jt = 0;
    /* 回転しない物体（質点）どうし・質点と面がぶつかった瞬間の力積は、摩擦の上限に入れない（labContact と同じ考え方） */
    c.ji = c.vn0 < c.thr && !labRot(B) && !(A && labRot(A)) ? (c.bias - c.vn0) / c.kn : 0;
    /* 動かない面との反発係数 1 の衝突は、あとで摩擦がはたらかなかったかを調べて「弾性的」かどうか決める（弾性的なら、エネルギーをそろえ直す） */
    if (c.vn0 < c.thr) { B._hit = true; if (A || !c.surf || c.e < 1) { B._hitX = true; if (A) { A._hit = true; A._hitX = true; } } else c.elc = true; }
  }
  /* 面（床など）に乗っている玉・質点の箱が、物体どうしの衝突で面に押しつけられたら、その分は面が受け止める
     （面にめりこむ速さを、同じくり返しの中で消す。消さないと次のステップで非弾性的に止められ、反発係数 1 でもエネルギーが減っていた） */
  const inG = new Set(); for (const c of G) if (c.surf) inG.add(c.B);   // 面との接触もここで解く物体は、面の力積（と摩擦）をその接触が受けもつ
  const onSurf = o => o && !inG.has(o) && !o.fixed && !o.held && o.contact && !(o.shape === 'box' && labRot(o)) && !(labRot(o) && labInJoint(s, o));
  const proj = o => { for (const k in o.contact) { const q = o.contact[k]; if (q.age !== 0) continue; const vn = o.vx * q.nx + o.vy * q.ny; if (vn < 0) { o.vx -= vn * q.nx; o.vy -= vn * q.ny; o._jNx -= o.m * vn * q.nx; o._jNy -= o.m * vn * q.ny; } } };
  const apply = (c, jx, jy) => { if (c.A) labImp(c.A, c.rax, c.ray, -jx, -jy); labImp(c.B, c.rbx, c.rby, jx, jy); if (!c.surf) { if (onSurf(c.A)) proj(c.A); if (onSurf(c.B)) proj(c.B); } };
  let q = 0;
  const JS = s.joints && s.joints.length ? s.joints : null;
  /* 重さが大きくちがう物体が触れ合っているとき（重い箱が軽い箱に乗るなど）は、力の計算が合うまでに、重さの比に応じた回数がいる */
  let ratio = 1; for (const c of G) if (!c.surf && c.A && !c.A.fixed && !c.A.held && !c.B.fixed && !c.B.held) ratio = Math.max(ratio, c.A.m / c.B.m, c.B.m / c.A.m);
  const heavy = ratio > 50, wf = heavy ? 1 : 0.98;
  /* 前のステップにも同じ接触があれば、そのときの力積から始める（重い物体が軽い物体に乗っても、すぐに正しい力になる）。はね返る接触・物体では使わない */
  { const prev = s._wc2 && Math.abs((s.t || 0) - s._wc2t) < 0.02 ? s._wc2 : null, cnt = new Map(), hitB = new Set();
    for (const c of G) if (c.vn0 < c.thr) { hitB.add(c.B); if (c.A) hitB.add(c.A); }
    for (const c of G) {
      const k0 = `${c.A ? c.A.id : c.sf ? c.sf.id : '-'}|${c.B.id}|${c.kind || ''}`, i = cnt.get(k0) || 0; cnt.set(k0, i + 1); c.wk = `${k0}|${i}`;
      if (JS || !prev || c.bias || hitB.has(c.B) || (c.A && hitB.has(c.A)) || c.kn <= 0) continue;
      const w = prev.get(c.wk); if (!w || w.nx * c.nx + w.ny * c.ny < 0.99) continue;
      c.Jn = wf * w.Jn; const lim = (Math.abs(c.vt0) >= 0.05 ? c.mu && c.mu.k : c.mu && c.mu.s) * c.Jn || 0; c.Jt = c.sf && c.sf.belt ? 0 : clamp(wf * w.Jt, -lim, lim);
      apply(c, c.Jn * c.nx + c.Jt * c.tx, c.Jn * c.ny + c.Jt * c.ty); if (Math.abs(c.vt0) >= 0.05 && c.Jt) s._diss2 = true;
    } }
  /* 触れ合って並んだ玉：いちばん速く近づく組から 1 組ずつはね返して、衝突を順に伝える（同時に解くと、衝突が全部の玉に分かれてしまう） */
  { const cnt = new Map(), pc = G.filter(c => !c.surf && c.A && c.e > 0 && c.kn > 0 && c.A.shape !== 'box' && c.B.shape !== 'box');
    for (const c of pc) for (const o of [c.A, c.B]) if (!o.fixed && !o.held) cnt.set(o, (cnt.get(o) || 0) + 1);
    const vnow = c => { const a = vel(c, c.A, c.rax, c.ray), b = vel(c, c.B, c.rbx, c.rby); return (b[0] - a[0]) * c.nx + (b[1] - a[1]) * c.ny; };
    if (pc.length > 1 && pc.length < 60 && pc.some(c => c.bias) && [...cnt.values()].some(v => v > 1)) for (let k = 0; k < 40 * pc.length; k++) {
      let m = null, mv = -0.05; for (const c of pc) { const v = vnow(c); if (v < mv) { mv = v; m = c; } }
      if (!m) break;
      const j = -(1 + m.e) * mv / m.kn, k0 = KE(m); for (const c of pc) c.bias = 0;
      m.jp = (m.jp || 0) + j; apply(m, j * m.nx, j * m.ny); m.A._hit = m.B._hit = m.A._hitX = m.B._hitX = true; if (m.e < 1) q += k0 - KE(m);
    } }
  /* 熱：ぶつかった接点と、ぶつかった物体が触れているほかの接点・ピンで失われた運動エネルギー（物体を介した受け渡しも数える） */
  const jobs = []; if (JS) for (const j of JS) for (const ref of [j.a, j.b]) if (ref.kind === 'body') { const o = labPos(s, ref); if (o && !o.fixed && !jobs.includes(o)) jobs.push(o); }
  const jK = () => { let k = 0; for (const o of jobs) k += labKE(o); return k; }, jHit = jobs.some(o => o._hitX);
  const hot = c => c.vn0 < c.thr || c.B._hitX || (c.A && c.A._hitX);
  /* くり返しの回数：力積の変化がなくなるまで（重い物体が軽い物体に乗るときは、多くの回数がいる）。変化がなくなれば早く終える */
  const LK = s.links.length && G.some(c => c.bias) ? labHitLinks(s, G.filter(c => c.bias).flatMap(c => (c.A ? [c.A, c.B] : [c.B]))) : [];
  const lkB = [...new Set(LK.flatMap(q => [labPos(s, q.l.a), labPos(s, q.l.b)]).filter(o => o.m !== undefined && !o.fixed))], lkK = () => lkB.reduce((a, o) => a + labKE(o), 0);
  const itMax = JS ? 14 : LK.length ? 300 : G.length <= 12 ? (heavy ? Math.min(4000, 6 * ratio) : 200) : G.length <= 24 ? (heavy ? Math.min(4000, 4 * ratio) : 80) : 14, tol = G.length > 24 ? 1e-3 : 1e-6; let jMax = 0;   /* 接触が多いときは、回数をおさえて軽くする（前のステップの力積から始めるので、少ない回数でも合う） */
  for (let it = 0; it < itMax; it++) { let ch = 0; if (JS) { const k0 = jHit ? jK() : 0; for (const j of JS) labSolveJoint(s, j, 0, true); if (jHit) q += k0 - jK(); }
    if (LK.length) { const k0 = lkK(); for (const l of LK) ch = Math.max(ch, labHitLinkSolve(l)); q += k0 - lkK(); }
    for (const c of G) {
    if (c.kn <= 0) continue;
    let va = vel(c, c.A, c.rax, c.ray), vb = vel(c, c.B, c.rbx, c.rby), kb = KE(c);
    const vn = (vb[0] - va[0]) * c.nx + (vb[1] - va[1]) * c.ny, J0 = c.Jn;
    c.Jn = Math.max(0, J0 + (c.bias - vn) / c.kn);
    const dJ = c.Jn - J0; apply(c, dJ * c.nx, dJ * c.ny); if (c.Jn > jMax) jMax = c.Jn; if (Math.abs(dJ) > ch) ch = Math.abs(dJ);
    if (hot(c)) { const dq = kb - KE(c); q += dq; c.dq = (c.dq || 0) + dq; c.B._hot = true; if (c.A) c.A._hot = true; }
    if (!c.mu || c.mu.s <= 0) continue;
    va = vel(c, c.A, c.rax, c.ray); vb = vel(c, c.B, c.rbx, c.rby); kb = KE(c);
    const vt = (vb[0] - va[0]) * c.tx + (vb[1] - va[1]) * c.ty, T0 = c.Jt;
    const slide = Math.abs(c.vt0) >= 0.05, lim = (slide ? c.mu.k : c.mu.s) * (c.jp ? (c.ji ? c.Jn : c.Jn + c.jp) : Math.max(0, c.Jn - c.ji));
    c.Jt = clamp(T0 - vt / c.kt, -lim, lim);
    const dT = c.Jt - T0; apply(c, dT * c.tx, dT * c.ty); if (Math.abs(dT) > ch) ch = Math.abs(dT);
    const wb = c.bv ? dT * (c.bv[0] * c.tx + c.bv[1] * c.ty) : 0;
    if (wb) s.wbelt = (s.wbelt || 0) + wb;
    if (slide) { const dq = kb - KE(c) + wb; q += dq; c.dq = (c.dq || 0) + dq; c.B._hot = true; if (c.A) c.A._hot = true; }
  }
    if (!JS && it > 2 && ch <= tol * jMax) break;
  }
  for (const l of LK) l.l._j += l.J;
  s._elk = LK.length && G.every(c => !(c.Jn > 0) || (c.surf && !c.sf.belt && c.bias && c.e >= 1 - 1e-9 && Math.abs(c.Jt) <= 0.01 * c.Jn)) ? lkB : null;
  for (const c of G) if (c.jp) c.Jn += c.jp;
  s._wc2 = new Map(); s._wc2t = s.t || 0; for (const c of G) if (c.Jn > 0 && !c.bias && !c.jp) s._wc2.set(c.wk, { Jn: c.Jn, Jt: c.Jt, nx: c.nx, ny: c.ny });
  if (JS) { const k0 = jHit ? jK() : 0; for (let it = 0; it < 6; it++) for (const j of JS) labSolveJoint(s, j, 0, true); if (jHit) q += k0 - jK(); }
  /* 反発係数 1 で面にぶつかった剛体：すべりがなく、摩擦の力積の合計が法線の 1% 以下なら弾性的（_hitE） */
  { const sum = new Map();
    for (const c of G) { if (!c.surf) { if (c.Jn > 0) { c.B._hitX = true; c.B._pair = true; if (c.A) { c.A._hitX = true; c.A._pair = true; } } continue; } const q2 = sum.get(c.B) || { n: 0, t: 0, bad: false, el: false }; q2.n += c.Jn; q2.t += c.Jt; if (c.Jn > 0 && (Math.abs(c.vt0) >= 0.05 || c.sf.belt)) q2.bad = true; if (c.elc) q2.el = true; sum.set(c.B, q2); }
    for (const [b, q2] of sum) if (q2.el && !b._hitX) { if (!q2.bad && Math.abs(q2.t) <= 0.01 * q2.n + 1e-12) { b._hitE = true; q = Math.max(0, q - 0); } else b._hitX = true; }
  }
  /* 物体どうしの反発係数 1 の衝突（中空の物体の中の玉など）：ぶつかり合った物体のまとまりで、摩擦がはたらかず、
     ほかに熱の出る接触もなければ「弾性的なまとまり」とし、熱には数えない（ステップの途中で向きを変えるための目減りは、
     ステップの終わりに、まとまりの運動量を変えずにエネルギーをそろえ直す） */
  { const par = new Map(), find = x => { while (par.get(x) !== x) { par.set(x, par.get(par.get(x))); x = par.get(x); } return x; }, uni = (a, b) => { par.set(find(a), find(b)); };
    const dyn = b => b && !b.fixed && !b.held;
    /* 押しもどした（重なりを直した）だけの接触も入れる（押しもどしで位置エネルギーがわずかに変わるので） */
    const pc = G.filter(c => !c.surf && c.A && (c.Jn > 0 || c.dep > 0));
    if (pc.length) {
      for (const c of pc) for (const o of [c.A, c.B]) if (dyn(o) && !par.has(o)) par.set(o, o);
      for (const c of pc) if (dyn(c.A) && dyn(c.B)) uni(c.A, c.B);
      const grp = new Map(); for (const o of par.keys()) { const r = find(o); if (!grp.has(r)) grp.set(r, { bodies: [], cs: [], fixed: false, ok: true, imp: false }); grp.get(r).bodies.push(o); }
      for (const c of G) { if (!(c.Jn > 0 || c.vn0 < c.thr)) continue; const o = dyn(c.B) && par.has(c.B) ? c.B : dyn(c.A) && par.has(c.A) ? c.A : null; if (!o) continue; const g2 = grp.get(find(o)); g2.cs.push(c);
        const el = c.e >= 1 - 1e-9 && !(c.surf && c.sf.belt) && Math.abs(c.Jt) <= 0.01 * c.Jn + 1e-12 && !(Math.abs(c.vt0) >= 0.05 && c.mu && c.mu.k > 0 && c.Jn > 0);
        if (!el) g2.ok = false; if (c.vn0 < c.thr) g2.imp = true; if (!c.surf && c.A && !dyn(c.A)) g2.fixed = true; if (c.surf) g2.fixed = true; }
      for (const g2 of grp.values()) if (g2.ok && !g2.bodies.some(o => labInJoint(s, o) || o.e < 1 - 1e-9)) {
        for (const c of g2.cs) q -= c.dq || 0;
        (s._elg = s._elg || []).push(g2);
      }
    }
  }
  if (q > 1e-9) s._diss2 = true;
  s.heat += Math.max(0, q);
  /* 力の表示のための記録 */
  for (const c of G) {
    const jx = c.Jn * c.nx + c.Jt * c.tx, jy = c.Jn * c.ny + c.Jt * c.ty;
    if (c.surf) { c.B._jNx += c.Jn * c.nx; c.B._jNy += c.Jn * c.ny; c.B._jFx += c.Jt * c.tx; c.B._jFy += c.Jt * c.ty; if (c.Jn > 0 && Math.abs(c.vt0) >= 0.05 && c.mu && c.mu.k > 0 && Math.abs(c.Jt) > 0) c.B._kin = true; }
    else { c.B._jCx += jx; c.B._jCy += jy; c.A._jCx -= jx; c.A._jCy -= jy; }
  }
  /* 静止摩擦で止まっている剛体の箱は、このステップで面に沿ってずれた分と回転をもどす */
  const byBody = new Map();
  for (const c of G) if (c.surf) { if (!byBody.has(c.B)) byBody.set(c.B, []); byBody.get(c.B).push(c); }
  for (const [b, cs] of byBody) {
    if (cs.some(c => c.Jn > 0 && Math.abs(c.vt0) >= 0.05) || !cs.some(c => c.Jn > 0) || cs.some(c => c.sf.belt)) continue;
    if (G.some(c => !c.surf && (c.A === b || c.B === b) && c.Jn > 0)) continue;
    if (labInJoint(s, b)) continue;
    const vmax = Math.max(...cs.map(c => { const v = labPtVel(b, c.rbx, c.rby); return Math.hypot(v[0], v[1]); }));
    if (vmax >= 0.05) continue;
    const m = cs.reduce((a, c) => (c.Jn > a.Jn ? c : a));
    const d = (b.x - b._xs) * m.tx + (b.y - b._ys) * m.ty;
    b.x -= d * m.tx; b.y -= d * m.ty;
  }
  /* 位置の食いこみを直す（面との接触：角が面の上にくるように、回転もふくめて） */
  for (let it = 0; it < 4; it++) for (const c of G) {
    if (!c.surf || c.nopos) continue;
    const b = c.B, sep = labSep(b, c); if (sep >= -2e-4) continue;
    if (sep < -1e-3) s._diss2 = true;   /* 大きく押し戻したコマは、位置エネルギーの変化も帳じりに入れる */
    let rx, ry;
    if (c.kind === 'corner') { [rx, ry] = labToWorldDir(b, c.lu, c.lv); } else { rx = c.ex - b.x; ry = c.ey - b.y; }
    const im = labInvM(b), iI = labInvI(b), rn = rx * c.ny - ry * c.nx, k = im + rn * rn * iI; if (k <= 0) continue;
    const lam = -(sep + 2e-4) * 0.8 / k;
    b.x += lam * im * c.nx; b.y += lam * im * c.ny; b.ang += lam * iI * rn;
  }
}
/* 玉と玉がちょうど触れた瞬間の向き。ぶつかるのはコマの途中なので、重なった今の位置から、触れた時刻までもどして求める */
function labTouchN(a, b, dx, dy, d, rr) {
  const vx = b.vx - a.vx, vy = b.vy - a.vy, dv = dx * vx + dy * vy, v2 = vx * vx + vy * vy;
  if (dv < -0.4 * d) { const tau = (dv + Math.sqrt(dv * dv + v2 * (rr * rr - d * d))) / v2; if (tau > 0 && tau < 0.01) return [(dx - vx * tau) / rr, (dy - vy * tau) / rr]; }
  return [dx / d, dy / d];
}
function labCircleBox(cB, bx) {   // 円 cB と箱 bx：法線は箱 → 円
  const [lx, ly] = labToLocal(bx, cB.x, cB.y), hx = labHX(bx), hy = labHY(bx);
  const qx = clamp(lx, -hx, hx), qy = clamp(ly, -hy, hy);
  if (qx !== lx || qy !== ly) {
    const dx = lx - qx, dy = ly - qy, d = Math.hypot(dx, dy); if (d >= cB.r) return null;
    const [nx, ny] = labToWorldDir(bx, dx / d, dy / d), [px, py] = labToWorldDir(bx, qx, qy);
    return { nx, ny, depth: cB.r - d, pts: [[bx.x + px, bx.y + py]] };
  }
  const ax = hx - Math.abs(lx) < hy - Math.abs(ly) ? 0 : 1;
  const [nx, ny] = ax === 0 ? labToWorldDir(bx, Math.sign(lx) || 1, 0) : labToWorldDir(bx, 0, Math.sign(ly) || 1);
  return { nx, ny, depth: cB.r + (ax === 0 ? hx - Math.abs(lx) : hy - Math.abs(ly)), pts: [[cB.x, cB.y]] };
}
function labInBox(b, x, y, tol) { const [lx, ly] = labToLocal(b, x, y); return Math.abs(lx) <= labHX(b) + tol && Math.abs(ly) <= labHY(b) + tol; }
function labBoxBox(A, B) {
  const dx = B.x - A.x, dy = B.y - A.y;
  let best = null;
  for (const bd of [A, B]) {
    const c = Math.cos(bd.ang || 0), sn = Math.sin(bd.ang || 0);
    for (const [ux, uy] of [[c, sn], [-sn, c]]) {
      const ext = q => { const c2 = Math.cos(q.ang || 0), s2 = Math.sin(q.ang || 0); return labHX(q) * Math.abs(ux * c2 + uy * s2) + labHY(q) * Math.abs(-ux * s2 + uy * c2); };
      const d = dx * ux + dy * uy, ov = ext(A) + ext(B) - Math.abs(d);
      if (ov <= 0) return null;
      if (!best || ov < best.depth - 1e-9) best = { depth: ov, nx: d >= 0 ? ux : -ux, ny: d >= 0 ? uy : -uy };
    }
  }
  const pts = [];
  for (const q of labBoxCorners(B)) if (labInBox(A, q[0], q[1], 1e-6)) pts.push([q[0], q[1]]);
  for (const q of labBoxCorners(A)) if (labInBox(B, q[0], q[1], 1e-6)) pts.push([q[0], q[1]]);
  if (!pts.length) pts.push([(A.x + B.x) / 2, (A.y + B.y) / 2]);
  best.pts = pts; return best;
}
/* ===== 中空の殻（箱・球）=====
   b.hollow ＝ 殻の厚み（0 なら中身のつまった物体）。殻は中に物を入れられ、中の物体は内側の面に当たる。 */
const labHollowT = b => (b.hollow > 0 && b.shape !== 'wheel' ? Math.min(b.hollow, (b.shape === 'box' ? Math.min(labHX(b), b.r) : b.r) * 0.95) : 0);
/* 物体 X の中心が、殻 H の内側にあるか */
function labInHollow(H, X) {
  const t = labHollowT(H); if (!t) return false;
  if (H.shape === 'box') { const [lx, ly] = labToLocal(H, X.x, X.y); return Math.abs(lx) < labHX(H) - t && Math.abs(ly) < H.r - t; }
  return Math.hypot(X.x - H.x, X.y - H.y) < H.r - t;
}
/* 殻 H の内側の面と、中の物体 X の接触。法線は a → b の向き（swap なら X が a） */
function labHollowIn(H, X, swap) {
  const t = labHollowT(H), out = [];
  const push = (ox, oy, depth, px, py) => { if (depth <= 0) return; const s2 = swap ? 1 : -1; out.push({ nx: s2 * ox, ny: s2 * oy, depth, pts: [[px, py]] }); };   // ox, oy：外向き（壁へ向かう向き）
  const pts = X.shape === 'box' ? labBoxCorners(X).map(c => [c[0], c[1], 0]) : [[X.x, X.y, X.r]];
  if (H.shape === 'box') {
    const ix = labHX(H) - t, iy = H.r - t;
    for (const [x, y, rr] of pts) {
      const [lx, ly] = labToLocal(H, x, y);
      const cand = [[lx + rr - ix, 1, 0], [-lx + rr - ix, -1, 0], [ly + rr - iy, 0, 1], [-ly + rr - iy, 0, -1]];
      if (rr > 0) { for (const [d, u, v] of cand) if (d > 0) { const [ox, oy] = labToWorldDir(H, u, v); push(ox, oy, d, x + ox * rr, y + oy * rr); } }
      else { let best = null; for (const c of cand) if (c[0] > 0 && (!best || c[0] > best[0])) best = c; if (best) { const [ox, oy] = labToWorldDir(H, best[1], best[2]); push(ox, oy, best[0], x, y); } }
    }
  } else {
    const Ri = H.r - t;
    for (const [x, y, rr] of pts) {
      const dx = x - H.x, dy = y - H.y, d = Math.hypot(dx, dy) || 1e-9, depth = d + rr - Ri;
      if (depth > 0) push(dx / d, dy / d, depth, H.x + dx / d * Ri, H.y + dy / d * Ri);
    }
  }
  return out;
}
/* 殻の慣性モーメント（外の立体から内の立体を引く） */
function labIHollow(b) {
  const t = labHollowT(b);
  if (b.shape === 'box') {
    const a = labHX(b), c = b.r, ax = a - t, ay = c - t, az = c - t, V = 8 * (a * c * c - ax * ay * az), rho = b.m / V;
    return rho * 8 * (a * c * c * (a * a + c * c) - ax * ay * az * (ax * ax + ay * ay)) / 3;
  }
  const R = b.r, Ri = R - t;
  /* 円柱の殻（ふたのある筒）：軸のまわりの慣性モーメント */
  if (b.shape === 'cyl') { const h = b.hl > 0 ? b.hl : R * 0.6, hi = Math.max(0, h - t), Vo = R * R * h, Vi = Ri * Ri * hi; return b.m * (Vo * R * R - Vi * Ri * Ri) / (2 * (Vo - Vi)); }
  return 0.4 * b.m * (R ** 5 - Ri ** 5) / (R ** 3 - Ri ** 3);
}
/* ===== ピン（回転軸）：2 つの物体を 1 点でつなぐ（その点のまわりには自由に回れる） =====
   j ＝ { id, a: 物体, b: 物体か固定点, pa, pb：つなぐ点（それぞれの中心からのずれ。物体の向きで測る） }
   剛体でない物体は回らないので、ずれは向きを考えずにそのまま使う。 */
const labJAng = b => (labRot(b) ? b.ang || 0 : 0);
function labJR(o, ref, p) {
  if (!p) return [0, 0];
  if (ref.kind !== 'body') return [p[0], p[1]];
  const c = Math.cos(labJAng(o)), sn = Math.sin(labJAng(o));
  return [p[0] * c - p[1] * sn, p[0] * sn + p[1] * c];
}
function labJLocal(o, ref, x, y) {
  const dx = x - o.x, dy = y - o.y; if (ref.kind !== 'body') return [dx, dy];
  const c = Math.cos(labJAng(o)), sn = Math.sin(labJAng(o));
  return [dx * c + dy * sn, -dx * sn + dy * c];
}
/* ピンの点（世界の座標） */
function labJPoint(s, j) { const A = labPos(s, j.a); if (!A) return null; const r = labJR(A, j.a, j.pa); return [A.x + r[0], A.y + r[1]]; }
/* 位置と速度のずれを直す（回転もふくめて）。くり返しの中でよぶ */
function labSolveJoint(s, j, dt, velOnly) {
  const A = labPos(s, j.a), B = labPos(s, j.b); if (!A || !B) return 0;
  const wa = j.a.kind === 'body' && !A.fixed && !A.held ? 1 / A.m : 0, wb = j.b.kind === 'body' && !B.fixed && !B.held ? 1 / B.m : 0;
  if (wa + wb === 0) return 0;
  const ia = wa && labRot(A) ? 1 / labI(A) : 0, ib = wb && labRot(B) ? 1 / labI(B) : 0;
  let ra = labJR(A, j.a, j.pa), rb = labJR(B, j.b, j.pb);
  const K = () => { const k11 = wa + wb + ia * ra[1] ** 2 + ib * rb[1] ** 2, k12 = -ia * ra[0] * ra[1] - ib * rb[0] * rb[1], k22 = wa + wb + ia * ra[0] ** 2 + ib * rb[0] ** 2, det = k11 * k22 - k12 * k12 || 1e-12; return (x, y) => [(k22 * x - k12 * y) / det, (k11 * y - k12 * x) / det]; };
  /* 位置：つなぐ点が重なるように動かす */
  const cx = velOnly ? 0 : B.x + rb[0] - (A.x + ra[0]), cy = velOnly ? 0 : B.y + rb[1] - (A.y + ra[1]);
  let sol = K(); const [px, py] = sol(cx, cy);
  if (velOnly) {} else if (wa) { A.x += wa * px; A.y += wa * py; if (ia) A.ang = (A.ang || 0) + ia * (ra[0] * py - ra[1] * px); }
  if (wb && !velOnly) { B.x -= wb * px; B.y -= wb * py; if (ib) B.ang = (B.ang || 0) - ib * (rb[0] * py - rb[1] * px); }
  ra = labJR(A, j.a, j.pa); rb = labJR(B, j.b, j.pb); sol = K();
  /* 速度：つなぐ点の速度をそろえる */
  const va = wa ? [A.vx - (ia ? (A.w || 0) * ra[1] : 0), A.vy + (ia ? (A.w || 0) * ra[0] : 0)] : [0, 0];
  const vb = wb ? [B.vx - (ib ? (B.w || 0) * rb[1] : 0), B.vy + (ib ? (B.w || 0) * rb[0] : 0)] : [0, 0];
  const [jx, jy] = sol(vb[0] - va[0], vb[1] - va[1]);
  if (!velOnly && Math.hypot(vb[0] - va[0], vb[1] - va[1]) > 0.05) s._diss2 = true;
  if (wa) { A.vx += wa * jx; A.vy += wa * jy; if (ia) A.w = (A.w || 0) + ia * (ra[0] * jy - ra[1] * jx); }
  if (wb) { B.vx -= wb * jx; B.vy -= wb * jy; if (ib) B.w = (B.w || 0) - ib * (rb[0] * jy - rb[1] * jx); }
  j._jx = (j._jx || 0) + jx; j._jy = (j._jy || 0) + jy;
  return Math.max(Math.hypot(cx, cy), Math.hypot(vb[0] - va[0], vb[1] - va[1]) * dt);
}
/* ピンでつながった物体どうしは、ぶつからない */
function labJoined(s, a, b) {
  const key = (s.joints || []).length * 100003 + s.links.length;
  if (!s._jset || s._jsetN !== key || s._jsetB !== s.bodies) {
    s._jset = new Map(); s._jsetN = key; s._jsetB = s.bodies;
    const one = (x, y) => { let m = s._jset.get(x); if (!m) s._jset.set(x, m = new Set()); m.add(y); }, add = (x, y) => { one(x, y); one(y, x); };
    for (const j of s.joints || []) if (j.b.kind === 'body') add(j.a.id, j.b.id);
    /* 鎖の玉と、それと糸でつながった物体もぶつからない */
    for (const l of s.links) if (l.a.kind === 'body' && l.b.kind === 'body') { const A = labPos(s, l.a), B = labPos(s, l.b); if ((A && A.chain) || (B && B.chain)) add(l.a.id, l.b.id); }
  }
  const m = s._jset.get(a.id); return !!m && m.has(b.id);
}
/* ピンでつながった（固定されていない）物体のまとまり */
function labJGroup(s, b) {
  const out = [b], seen = new Set([b.id]);
  for (let i = 0; i < out.length; i++) for (const j of s.joints || []) {
    if (j.b.kind !== 'body') continue;
    const o = j.a.id === out[i].id ? j.b.id : j.b.id === out[i].id ? j.a.id : null;
    if (o && !seen.has(o)) { seen.add(o); const B = s.bodies.find(x => x.id === o); if (B && !B.fixed) out.push(B); }
  }
  return out;
}
/* その点にある物体（ex 以外）。上に描かれたものから */
function labBodyAt(s, x, y, ex) {
  for (let i = s.bodies.length - 1; i >= 0; i--) {
    const b = s.bodies[i]; if (ex && b.id === ex) continue;
    if (b.shape === 'box' ? labInBox(b, x, y, 0.03) : Math.hypot(x - b.x, y - b.y) < b.r + 0.03) return b;
  }
  return null;
}
function labDrawJoints(g, s, st, isSel) {
  for (const j of s.joints || []) {
    const P = labJPoint(s, j); if (!P) continue;
    const X = st.X(P[0]), Y = st.Y(P[1]), sel = isSel('joint', j.id);
    if (j.b.kind === 'anchor') { const B = labPos(s, j.b); if (B && Math.hypot(B.x - P[0], B.y - P[1]) > 0.02) D.line(g, X, Y, st.X(B.x), st.Y(B.y), C('ink-2'), 1, [3, 3]); }
    D.circle(g, X, Y, sel ? 6 : 4.5, C('sheet'), sel ? C('q-vel') : C('ink'), sel ? 2.4 : 1.8);
    D.circle(g, X, Y, 1.5, C('ink'), null, 0);
  }
  if (s.pendPin && s.tool === 'pin') {
    const A = labPos(s, s.pendPin.a); if (A) { const r = labJR(A, s.pendPin.a, s.pendPin.pa); D.circle(g, st.X(A.x + r[0]), st.Y(A.y + r[1]), 8, null, C('q-vel'), 2); }
  }
}
/* ピンの道具：1 回目に物体の上の点、2 回目に相手（物体・固定点・何もない所）をクリック */
function labDownPin(s, r, hit, x, y) {
  if (s.pendPin && !labPos(s, s.pendPin.a)) s.pendPin = null;
  if (hit && hit.kind === 'joint') { labSelect(r, hit); return false; }
  if (!s.pendPin) {
    const A = hit && hit.kind === 'body' ? labGet(s, hit) : labBodyAt(s, x, y);
    if (!A) { labToast(s, 'まず、ピンを打つ物体の上の点をクリックします'); return false; }
    const ref = { kind: 'body', id: A.id };
    s.pendPin = { a: ref, pa: labJLocal(A, ref, x, y), x, y };
    /* 2 つの物体が重なっている点なら、そのままつなぐ */
    return false;
  }
  const P = s.pendPin, A = labPos(s, P.a), Pr = labJR(A, P.a, P.pa), px = A.x + Pr[0], py = A.y + Pr[1];
  let B = null, ref = null;
  if (hit && hit.kind === 'anchor') { B = labGet(s, hit); ref = { kind: 'anchor', id: B.id }; }
  else {
    B = hit && hit.kind === 'body' && hit.id !== P.a.id ? labGet(s, hit) : labBodyAt(s, x, y, P.a.id);
    if (B) ref = { kind: 'body', id: B.id };
  }
  /* 同じ物体をもう一度クリックしたら、その点で空間に留める（回転軸） */
  if (!B && hit && hit.kind === 'body' && hit.id !== P.a.id) { s.pendPin = null; return false; }
  labPush(r);
  if (!B) { B = { id: labId(s, 'a'), x: px, y: py, auto: true }; s.anchors.push(B); ref = { kind: 'anchor', id: B.id }; }
  const j = { id: labId(s, 'j'), a: P.a, b: ref, pa: P.pa, pb: ref.kind === 'anchor' ? [0, 0] : labJLocal(B, ref, px, py) };
  /* 中心からずれた点でとめた物体は、回転できるように剛体にする */
  for (const [o, q] of [[A, j.pa], [ref.kind === 'body' ? B : null, j.pb]]) if (o && !o.fixed && Math.hypot(q[0], q[1]) > 0.01 && !o.rigid) { o.rigid = true; o.w = 0; o.ang = o.ang || 0; o.ang0 = o.ang; }
  (s.joints || (s.joints = [])).push(j); s.pendPin = null; s._jset = null;
  labSelect(r, { kind: 'joint', id: j.id }); return false;
}
/* 台車：箱と 2 つの車輪を、車軸のピンでつなぐ（車輪は剛体の球なので、摩擦で転がる） */
function labTrolley(s, x, y) {
  const wr = 0.12, hy = 0.1, hx = 0.4, ax = 0.28, yw = Math.max(wr, y - hy);
  const box = labBody(s, { x, y: yw + hy, m: 1, r: hy, asp: hx / hy, shape: 'box', rigid: true, e: 0, mu: 0.2, ang: 0, ang0: 0, w: 0, trolley: true });
  for (const sx of [-1, 1]) {
    const wh = labBody(s, { x: x + sx * ax, y: yw, m: 0.1, r: wr, hl: wr * 0.35, shape: 'cyl', rigid: true, e: 0, mu: 0.6, w: 0, tire: true });
    (s.joints || (s.joints = [])).push({ id: labId(s, 'j'), a: { kind: 'body', id: box.id }, b: { kind: 'body', id: wh.id }, pa: [sx * ax, -hy], pb: [0, 0] });
  }
  s._jset = null; labTrolleyFit(s, box, false);
  /* 車輪の大きさを合わせたあと、車輪の下が置いた所（床）にちょうど来るようにする */
  { const ws = s.bodies.filter(o => o.tire && s.joints.some(j => j.a.id === box.id && j.b.id === o.id)), lo = Math.min(...ws.map(o => o.y - o.r)), d = (yw - wr) - lo; if (isFinite(d)) for (const o of labJGroup(s, box)) { o.y += d; o.y0 = o.y; } }
  return box;
}
/* 軽い棒 → 重さのある棒（細長い剛体の箱）。両端はピンで、もとの相手につなぐ */
function labRodToBody(s, l, M) {
  const A = labPos(s, l.a), B = labPos(s, l.b); if (!A || !B) return null;
  const d = Math.max(0.1, Math.hypot(B.x - A.x, B.y - A.y)), ang = Math.atan2(B.y - A.y, B.x - A.x), hy = 0.03;
  const rb = labBody(s, { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, m: M, r: hy, asp: d / 2 / hy, shape: 'box', rigid: true, ang, ang0: ang, w: 0, e: 0, mu: 0.3, rod: true });
  s.links = s.links.filter(x => x !== l);
  for (const [ref, sx] of [[l.a, -1], [l.b, 1]]) s.joints.push({ id: labId(s, 'j'), a: { kind: 'body', id: rb.id }, b: ref, pa: [sx * d / 2, 0], pb: [0, 0] });
  s._jset = null; return rb;
}
/* 糸 → 重さのある糸（小さな玉を短い糸でつないだ鎖）。重さでたれ下がる */
function labStringToChain(s, l, M) {
  const A = labPos(s, l.a), B = labPos(s, l.b); if (!A || !B) return null;
  const L = l.L0, N = clamp(Math.round(L / 0.06), 8, 48), seg = L / (N + 1), rr = Math.min(0.03, seg * 0.5), tag = labId(s, 'c');
  const beads = [];
  for (let i = 1; i <= N; i++) beads.push(labBody(s, { x: A.x + (B.x - A.x) * i / (N + 1), y: A.y + (B.y - A.y) * i / (N + 1), m: M / N, r: rr, e: 0, mu: 0.3, chain: tag }));
  s.links = s.links.filter(x => x !== l);
  const refs = [l.a, ...beads.map(b => ({ kind: 'body', id: b.id })), l.b];
  for (let i = 0; i < refs.length - 1; i++) s.links.push({ id: labId(s, 'l'), type: 'string', a: refs[i], b: refs[i + 1], k: 20, L0: seg, Lb: seg, c: 0 });
  s._jset = null; return beads[0];
}

const labIsWheel = (s, b) => (s.joints || []).some(j => j.b.kind === 'body' && j.b.id === b.id && (labPos(s, j.a) || {}).trolley);
/* 台車の箱の大きさを変えたら、車軸を箱の下の面に、車輪の大きさを箱に合わせる */
function labTrolleyFit(s, box, playing) {
  const hx = labHX(box), hy = labHY(box), wr = clamp(Math.min(hy * 1.1, hx * 0.3), 0.05, 1.2), ax = Math.max(hx - wr * 1.1, hx * 0.3);
  for (const j of s.joints || []) {
    if (j.a.id !== box.id || j.b.kind !== 'body') continue;
    const W = labPos(s, j.b); if (!W) continue;
    j.pa = [Math.sign(j.pa[0] || 1) * ax, labHollowT(box) ? -hy - wr : -hy]; W.r = wr; W.hl = wr * 0.35; W.m = Math.max(0.02, box.m * 0.1);
    if (!playing) { const r = labJR(box, j.a, j.pa); W.x = box.x + r[0]; W.y = box.y + r[1]; W.x0 = W.x; W.y0 = W.y; }
  }
  /* 車輪が床にめりこまないように、台車全体を持ち上げる */
  if (!playing) { const lo = Math.min(...s.joints.filter(j => j.a.id === box.id && j.b.kind === 'body').map(j => { const W = labPos(s, j.b); return W ? W.y - W.r : Infinity; })); if (lo < 0 && isFinite(lo)) for (const o of labJGroup(s, box)) { o.y -= lo; o.y0 = o.y; } }
}
/* ----- 柔らかい物体（ゴムまり）：N 個の玉を円にならべ（中心にも 1 個）、形を保とうとする力でまとめる -----
   形を保つ力（シェイプマッチング）：玉の集まりをいちばんよく重ねられる「回した元の形」を毎回求め、各玉をその位置へ引く。
   F_i ＝ −K(x_i − c − R q_i)。この力は位置エネルギー U ＝ ½K Σ|x_i − c − R q_i|² から導かれるので、力学的エネルギーが保たれ、
   運動量と角運動量も変えない。となりの玉どうしは、表面にそったばね（同じ硬さ）で結び、表面がギザギザにならないようにする。
   中心の玉に、半径 softR・玉の数 softN・次元 softD（2D は 2）・全体の硬さ softK・減衰 softC を持たせる */
function labSoftNew(s, o) {
  const R = o.R || 0.35, M = o.M || 0.5, N = o.fine ? 32 : 16, e = o.e ?? 0.5, mu = o.mu ?? 0.6, tag = labId(s, 'sf');
  const rn = R * Math.sin(Math.PI / N), Rp = R - rn, m = M / (N + 1), q = (o.q || 0) / (N + 1);
  const cen = labBody(s, { x: o.x, y: o.y, vx: o.vx || 0, vy: o.vy || 0, m, r: rn * 0.9, e, mu, q, soft: tag, softR: R, softN: N, softD: 2, softF: o.fine ? true : undefined, softK: o.K || 6000, softC: o.c ?? 0.15, sq: [0, 0] });
  for (let i = 0; i < N; i++) { const a = TAU * i / N; labBody(s, { x: o.x + Rp * Math.cos(a), y: o.y + Rp * Math.sin(a), vx: o.vx || 0, vy: o.vy || 0, m, r: rn, e, mu, q, soft: tag, softI: i, sq: [Rp * Math.cos(a), Rp * Math.sin(a)] }); }
  return cen;
}
/* 柔らかい物体ごとの玉の一覧（中心の玉と、まわりの玉を番号順に） */
function labSoftGroups(s) {
  const G = new Map();
  for (const b of s.bodies) if (b.soft && b.sq) { let g = G.get(b.soft); if (!g) G.set(b.soft, g = { cen: null, ring: [] }); if (b.softR) g.cen = b; else g.ring[b.softI] = b; }
  const out = []; for (const g of G.values()) if (g.cen && g.ring.length >= 3 && g.ring.every(Boolean)) out.push(g); return out;
}
/* 形を保つ力・表面のばね・形の変化だけを弱める減衰。U（位置エネルギー）も返す */
function labSoftForces(s, heatDt) {
  let U = 0;
  for (const g of labSoftGroups(s)) {
    /* 中の減衰 ζ（0〜1。0 なら熱にならない）から、減衰の強さを玉の質量と硬さに合わせて決める */
    const all = [g.cen, ...g.ring], n = all.length, K = (g.cen.softK || 6000) / n, zt = clamp(g.cen.softC ?? 0.15, 0, 1), ce = zt * 2 * Math.sqrt(K * g.ring[0].m), Cd = 0.1 * ce;
    if (heatDt) s._diss2 = true;
    let M = 0, cx = 0, cy = 0, vx = 0, vy = 0;
    for (const b of all) { M += b.m; cx += b.m * b.x; cy += b.m * b.y; vx += b.m * b.vx; vy += b.m * b.vy; }
    cx /= M; cy /= M; vx /= M; vy /= M;
    /* いちばんよく重なる回転の角 θ（2 次元の極分解） */
    let a00 = 0, a01 = 0, a10 = 0, a11 = 0, L = 0, I = 0;
    for (const b of all) { const px = b.x - cx, py = b.y - cy; a00 += b.m * px * b.sq[0]; a01 += b.m * px * b.sq[1]; a10 += b.m * py * b.sq[0]; a11 += b.m * py * b.sq[1]; L += b.m * (px * (b.vy - vy) - py * (b.vx - vx)); I += b.m * (px * px + py * py); }
    const th = Math.atan2(a10 - a01, a00 + a11), c = Math.cos(th), sn = Math.sin(th), w = I > 1e-12 ? L / I : 0;
    for (const b of all) {
      const gx = cx + c * b.sq[0] - sn * b.sq[1], gy = cy + sn * b.sq[0] + c * b.sq[1], dx = b.x - gx, dy = b.y - gy;
      U += 0.5 * K * (dx * dx + dy * dy);
      if (b.fixed || b.held) continue;
      b.fox -= K * dx; b.foy -= K * dy;
      /* 減衰：全体としての動き（並進と回転）からのずれだけを弱める */
      if (Cd > 0) { const ux = b.vx - (vx - w * (b.y - cy)), uy = b.vy - (vy + w * (b.x - cx)); b.fox -= Cd * ux; b.foy -= Cd * uy; if (heatDt) { s.heat += Cd * (ux * ux + uy * uy) * heatDt; s._diss2 = true; } }
    }
    /* 表面のばね（となりどうし）。となりどうしの速さの差を弱める減衰もつける（表面が細かく波打ってギザギザになるのを防ぐ） */
    const nr = g.ring.length;
    for (let i = 0; i < nr; i++) {
      const A = g.ring[i], B = g.ring[(i + 1) % nr], L0 = Math.hypot(B.sq[0] - A.sq[0], B.sq[1] - A.sq[1]), dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1e-9, f = K * (d - L0);
      U += 0.5 * K * (d - L0) ** 2;
      const ux = B.vx - A.vx, uy = B.vy - A.vy;
      if (!A.fixed && !A.held) { A.fox += f * dx / d + ce * ux; A.foy += f * dy / d + ce * uy; }
      if (!B.fixed && !B.held) { B.fox -= f * dx / d + ce * ux; B.foy -= f * dy / d + ce * uy; }
      if (heatDt && ce) s.heat += ce * (ux * ux + uy * uy) * heatDt;
    }
  }
  return U;
}
function labSoftLink(s, l) { if (l.type !== 'spring' || l.a.kind !== 'body' || l.b.kind !== 'body') return false; const A = labPos(s, l.a), B = labPos(s, l.b); return !!(A && B && A.soft && A.soft === B.soft); }
/* 柔らかい物体は、再生中もまとめて動かす（1 つの玉だけを大きく引っぱると、形を保つ力が急に大きくなり、はじけ飛ぶため） */
function labDragGroup(s, b, playing) { if (b.soft) { const g = s.bodies.filter(o => o.soft === b.soft && o !== b); return [b, ...g]; } return labJGroup(s, b); }
/* ほかの次元で作った柔らかい物体（2D では softD が 3 のもの）を、同じ中心・半径・質量・硬さで作り直す */
function labSoftRebuild(s, D) {
  for (const tg of [...new Set(s.bodies.filter(b => b.soft).map(b => b.soft))]) {
    const all = s.bodies.filter(b => b.soft === tg), cen = all.find(b => b.softR); if (!cen || ((cen.softD || 2) === D && all.every(b => b.sq))) continue;
    labSoftRemake(s, cen, !!cen.softF);
  }
}
/* 柔らかい物体を、同じ中心・半径・質量・硬さで作り直す（細かさを変えるとき、ほかの次元から読みこんだとき） */
function labSoftRemake(s, cen, fine) {
  {
    const tg = cen.soft, all = s.bodies.filter(b => b.soft === tg);
    const o = { x: cen.x0 !== undefined && !s.t ? cen.x0 : cen.x, y: cen.y0 !== undefined && !s.t ? cen.y0 : cen.y, vx: cen.vx, vy: cen.vy, R: cen.softR, M: all.reduce((a, b) => a + b.m, 0), K: cen.softK || 6000, c: cen.softC ?? 0.15, e: cen.e, mu: cen.mu, q: all.reduce((a, b) => a + (b.q || 0), 0), fine };
    const ids = new Set(all.map(b => b.id));
    s.links = s.links.filter(l => !((l.a.kind === 'body' && ids.has(l.a.id)) || (l.b.kind === 'body' && ids.has(l.b.id))));
    s.bodies = s.bodies.filter(b => !ids.has(b.id));
    return labSoftNew(s, o);
  }
}
/* 柔らかい物体は、まわりの玉の外側を通るなめらかな線で描く */
function labDrawSofts(g, s, st, p, isSel, isDel) {
  const tags = [...new Set(s.bodies.filter(b => b.soft).map(b => b.soft))];
  tags.forEach((tg, ti) => {
    const all = s.bodies.filter(b => b.soft === tg), cen = all.find(b => b.softR) || all[0], ring = all.filter(b => b !== cen).sort((a, b) => (a.softI || 0) - (b.softI || 0));
    if (ring.length < 3) return;
    /* 外側へずらす向きは、となりの玉を結ぶ向きに垂直な向き（玉は反時計回りに並んでいる）。中心の玉の位置にはよらないので、大きくつぶれても形が裏返らない */
    const nR = ring.length, pts = ring.map((b, i) => { const P = ring[(i - 1 + nR) % nR], Q = ring[(i + 1) % nR], tx = Q.x - P.x, ty = Q.y - P.y, d = Math.hypot(tx, ty) || 1; return [st.X(b.x + ty / d * b.r), st.Y(b.y - tx / d * b.r)]; });
    const n = pts.length;
    g.save(); g.beginPath();
    for (let i = 0; i < n; i++) { const P0 = pts[(i - 1 + n) % n], P1 = pts[i], P2 = pts[(i + 1) % n], P3 = pts[(i + 2) % n]; if (!i) g.moveTo(P1[0], P1[1]); g.bezierCurveTo(P1[0] + (P2[0] - P0[0]) / 6, P1[1] + (P2[1] - P0[1]) / 6, P2[0] - (P3[0] - P1[0]) / 6, P2[1] - (P3[1] - P1[1]) / 6, P2[0], P2[1]); }
    g.closePath();
    const bi = s.bodies.indexOf(cen), col0 = labBodyCol(cen, bi);
    let dTmax = 0; if (p.heatc) for (const b of s.bodies) if (!b.fixed) dTmax = Math.max(dTmax, labDT(b));
    const dT = all.reduce((a, b) => a + (b.Qb || 0), 0) / all.reduce((a, b) => a + b.m * labCs(b), 0);
    const col = p.heatc && dTmax > 0 ? mixHex(col0, '#e5341d', Math.min(1, dT / dTmax)) : col0;
    g.fillStyle = rgba(col, 0.82); g.fill();
    const hi = all.some(b => isSel('body', b.id) || isDel('body', b.id));
    g.strokeStyle = hi ? C('q-vel') : rgba(C('ink'), 0.7); g.lineWidth = hi ? 2.6 : 1.4; g.stroke();
    /* つぶれ方がわかるように、表面の玉の位置に小さな点を打つ */
    g.fillStyle = rgba('#ffffff', 0.5); for (const b of ring) { g.beginPath(); g.arc(st.X(b.x), st.Y(b.y), 1.4, 0, TAU); g.fill(); }
    if (p.heatc && dT > 0 && !TC_NONUM) D.text(g, `＋${fmt(dT, 2)} K`, st.X(cen.x), Math.min(...pts.map(q => q[1])) - 12, { size: 10, weight: 700, align: 'center', base: 'bottom', color: C('q-heat'), bg: rgba(C('sheet'), 0.85) });
    g.restore();
  });
}
/* 鎖（重さのある糸）の中の糸 */
function labChainLink(s, l) { const A = l.a.kind === 'body' ? labPos(s, l.a) : null, B = l.b.kind === 'body' ? labPos(s, l.b) : null; return !!((A && A.chain) || (B && B.chain)); }
/* 鎖は、玉を描かずに 1 本のなめらかな糸として描く */
function labDrawChains(g, s, st, isSel, isDel) {
  const tags = [...new Set(s.bodies.filter(b => b.chain).map(b => b.chain))];
  for (const tg of tags) {
    const beads = s.bodies.filter(b => b.chain === tg), ids = new Set(beads.map(b => b.id));
    const pts = [], first = s.links.find(l => l.b.kind === 'body' && l.b.id === beads[0].id && !(l.a.kind === 'body' && ids.has(l.a.id)));
    const last = s.links.find(l => l.a.kind === 'body' && l.a.id === beads[beads.length - 1].id && !(l.b.kind === 'body' && ids.has(l.b.id)));
    if (first) { const A = labPos(s, first.a); if (A) pts.push([A.x, A.y]); }
    for (const b of beads) pts.push([b.x, b.y]);
    if (last) { const B = labPos(s, last.b); if (B) pts.push([B.x, B.y]); }
    if (pts.length < 2) continue;
    const hi = beads.some(b => isSel('body', b.id) || isDel('body', b.id)), P = pts.map(q => [st.X(q[0]), st.Y(q[1])]);
    const W = Math.max(2.2, st.L(beads[0].r) * 1.6);
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    const path = () => { g.beginPath(); g.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length - 1; i++) g.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2); g.lineTo(P[P.length - 1][0], P[P.length - 1][1]); };
    if (hi) { path(); g.strokeStyle = C('q-vel'); g.lineWidth = W + 4; g.stroke(); }
    path(); g.strokeStyle = Theme.dark ? '#cdb58c' : '#7a5f3c'; g.lineWidth = W; g.stroke();
    path(); g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = Math.max(1, W * 0.3); g.setLineDash([2, 3]); g.stroke();
    g.restore();
    if (!last) { const q = P[P.length - 1]; D.circle(g, q[0], q[1], W * 0.7, Theme.dark ? '#cdb58c' : '#7a5f3c'); }
  }
}

/* 糸・ばね・棒を、物体の中心から離れた点（箱の天井など）につなぐ：その点に小さな取り付け具を置き、ピンで物体に留める */
function labAttachRef(s, r, hit, x, y) {
  if (!hit || (hit.kind !== 'body' && hit.kind !== 'anchor')) return null;
  if (hit.kind === 'anchor') return { kind: 'anchor', id: hit.id };
  const B = labGet(s, hit); if (!B) return null;
  /* 中空の物体のまん中あたりをクリックしたら、中の天井（真上の内側の面）につなぐ */
  if (labHollowT(B) && !B.att && Math.hypot(x - B.x, y - B.y) < Math.max(0.06, 0.3 * labHM(B))) {
    const t = labHollowT(B), c = Math.cos(labJAng(B)), sn = Math.sin(labJAng(B)), ux = sn, uy = c;   // 物体の向きで見た真上
    const hx = (B.shape === 'box' ? labHX(B) : B.r) - t, hy = B.r - t, d = B.shape === 'box' ? Math.min(Math.abs(ux) > 1e-6 ? hx / Math.abs(ux) : Infinity, Math.abs(uy) > 1e-6 ? hy / Math.abs(uy) : Infinity) : B.r - t;
    x = B.x; y = B.y + Math.max(0, d - 0.01); labToast(s, '中空の物体の、中の天井につなぎました');
  } else if (B.att || B.chain || B.shape === 'wheel' || !(B.shape === 'box' || labHollowT(B) || B.rigid) || Math.hypot(x - B.x, y - B.y) < Math.max(0.06, 0.3 * labHM(B))) return { kind: 'body', id: B.id };
  const ex = s.bodies.find(o => o.att && Math.hypot(o.x - x, o.y - y) < 0.08 && (s.joints || []).some(j => j.a.id === o.id && j.b.id === B.id));
  if (ex) return { kind: 'body', id: ex.id };
  labPush(r);
  const at = labBody(s, { x, y, m: 0.02, r: 0.03, e: 0, mu: 0, att: true });
  (s.joints || (s.joints = [])).push({ id: labId(s, 'j'), a: { kind: 'body', id: at.id }, b: { kind: 'body', id: B.id }, pa: [0, 0], pb: labJLocal(B, { kind: 'body' }, x, y) });
  s._jset = null; return { kind: 'body', id: at.id };
}
/* 何にもつながっていない取り付け具は消す */
function labAttClean(s) {
  s.joints = (s.joints || []).filter(j => labPos(s, j.a) && labPos(s, j.b));
  s.bodies = s.bodies.filter(b => !b.att || (s.joints.some(j => j.a.id === b.id) && s.links.some(l => l.a.id === b.id || l.b.id === b.id)));
  s.joints = s.joints.filter(j => labPos(s, j.a) && labPos(s, j.b));
  s.links = s.links.filter(l => labPos(s, l.a) && labPos(s, l.b)); s._jset = null;
}

/* 糸・棒の端が動かす物体：取り付け具なら、それを留めている本体を（回転もふくめて）直接動かす（重さのほぼない取り付け具を介すと、計算がゆっくりしか合わず、エネルギーが目減りする） */
function labEff(s, o) {
  if (!o || o.m === undefined) return null;
  if (o.att) {
    const j = (s.joints || []).find(q => q.a.id === o.id && q.b.kind === 'body'), H = j && labPos(s, j.b);
    if (H) {
      if (H.fixed || H.held) return null;
      const rr = labJR(H, j.b, j.pb), w = 1 / H.m, i = labRot(H) ? 1 / labI(H) : 0, cr = g => rr[0] * g[1] - rr[1] * g[0];
      const sync = () => { const q = labJR(H, j.b, j.pb); o.x = H.x + q[0]; o.y = H.y + q[1]; o.vx = H.vx - (i ? (H.w || 0) * q[1] : 0); o.vy = H.vy + (i ? (H.w || 0) * q[0] : 0); };
      return {
        k: g => w * (g[0] * g[0] + g[1] * g[1]) + i * cr(g) ** 2,
        move: (g, lam) => { H.x -= w * lam * g[0]; H.y -= w * lam * g[1]; if (i) H.ang = (H.ang || 0) - i * lam * cr(g); sync(); },
        vel: () => [H.vx - (i ? (H.w || 0) * rr[1] : 0), H.vy + (i ? (H.w || 0) * rr[0] : 0)],
        imp: (g, jn) => { H.vx -= w * jn * g[0]; H.vy -= w * jn * g[1]; if (i) H.w = (H.w || 0) - i * jn * cr(g); sync(); },
      };
    }
  }
  if (o.fixed || o.held) return null;
  const w = 1 / o.m;
  return { k: g => w * (g[0] * g[0] + g[1] * g[1]), move: (g, lam) => { o.x -= w * lam * g[0]; o.y -= w * lam * g[1]; }, vel: () => [o.vx, o.vy], imp: (g, jn) => { o.vx -= w * jn * g[0]; o.vy -= w * jn * g[1]; } };
}
/* ピンでつながった物体（台車の車輪など）も、いっしょに回す */
function labGroupTurn2(s, b, da) {
  if (!da) return; const c = Math.cos(da), sn = Math.sin(da);
  for (const o of labJGroup(s, b).slice(1)) { const dx = o.x - b.x, dy = o.y - b.y; o.x = b.x + dx * c - dy * sn; o.y = b.y + dx * sn + dy * c; o.x0 = o.x; o.y0 = o.y; if (labRot(o)) { o.ang = (o.ang || 0) + da; o.ang0 = o.ang; } o.contact = {}; o.trail = []; }
}
/* 棒と張った糸の連立方程式を、まとめて 1 回で解く（消去法）。動滑車がとても軽いときなど、質量の差が大きいと
   1 本ずつ順に直すくり返しでは収束しきらず、張力がずれるため、くり返しの続きとして使う。
   Q：[{ E: [[窓口 e, はたらかせる向き g, いまの勾配 h, 物体 o], …], C: のび, J: これまでの力積, str: 糸か }]。解けないときは null */
function labLinkDirect(Q) {
  const n = Q.length; if (n < 2 || n > 12) return null;
  const add = (a, b) => a.map((v, i) => v + b[i]), A = Q.map(p => Q.map(q => {
    let w = 0; for (const [e, , h, o] of p.E) for (const [e2, g, , o2] of q.E) if (o === o2) w += (e.k(add(h, g)) - e.k(h) - e2.k(g)) / 2; return w; }));
  const x = Q.map(q => q.C);
  for (let i = 0; i < n; i++) {
    let m = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[m][i])) m = k;
    if (Math.abs(A[m][i]) < 1e-12) return null;
    if (m !== i) { [A[m], A[i]] = [A[i], A[m]]; [x[m], x[i]] = [x[i], x[m]]; }
    for (let k = i + 1; k < n; k++) { const f = A[k][i] / A[i][i]; if (!f) continue; for (let c = i; c < n; c++) A[k][c] -= f * A[i][c]; x[k] -= f * x[i]; }
  }
  for (let i = n - 1; i >= 0; i--) { for (let k = i + 1; k < n; k++) x[i] -= A[i][k] * x[k]; x[i] /= A[i][i]; }
  for (let i = 0; i < n; i++) if (!Number.isFinite(x[i]) || (Q[i].str && Q[i].J + x[i] < 0)) return null;
  return x;
}
/* 棒・張っている糸：長さを合わせる力積を「コマの初めの向き」にはたらかせ、位置と速度をいっしょに直す（RATTLE 法）。
   位置だけを直すと、物体どうしを結んだ棒が回るたびに運動エネルギーが少しずつ消えてしまう。このあと、今の向きで速度をそろえる */
function labShakeLinks(s, dt) {
  const L = [];
  for (const l of s.links) {
    if (l.type === 'spring' || (l.via && l.via.length) || l.cg || l.a.kind === 'pulley' || l.b.kind === 'pulley' || (l.type === 'string' && l._sl !== false)) continue;
    const A = labPos(s, l.a), B = labPos(s, l.b); if (!A || !B || A.shape === 'wheel' || B.shape === 'wheel') continue;
    const ea = l.a.kind === 'body' ? labEff(s, A) : null, eb = l.b.kind === 'body' ? labEff(s, B) : null; if (!ea && !eb) continue;
    const o = (P, k) => (P._xs !== undefined && P.m !== undefined && !P.fixed && !P.held ? P['_' + k + 's'] : P[k]);
    const x = o(B, 'x') - o(A, 'x'), y = o(B, 'y') - o(A, 'y'), d = Math.hypot(x, y); if (d < 1e-6) continue;
    const gB = [x / d, y / d], gA = gB.map(q => -q), W = (ea ? ea.k(gA) : 0) + (eb ? eb.k(gB) : 0); if (W < 1e-12) continue;
    L.push({ l, A, B, ea, eb, gA, gB, W, J: 0 });
  }
  /* 滑車にかけた糸：コマの初めの形での、長さの変わり方（勾配）を使う */
  for (const l of s.links) if (l.type === 'string' && l.via && l.via.length && !l.cg && l._sl === false) {
    const mv = s.bodies.filter(b => b._xs !== undefined && !b.fixed && !b.held), D3 = labStringPath.d3, now = mv.map(b => [b.x, b.y, b.z]);
    for (const b of mv) { b.x = b._xs; b.y = b._ys; if (D3) b.z = b._zs; }
    const P = labStringPath(s, l); mv.forEach((b, i) => { b.x = now[i][0]; b.y = now[i][1]; if (D3) b.z = now[i][2]; });
    if (!P) continue; const E = []; for (const q of P.G) { const e = labEff(s, q.o); if (e) E.push([e, q.g || [q.gx, q.gy], q.o]); }
    if (E.length) L.push({ l, E, J: 0 });
  }
  let worst0 = 0, worst1 = 0;
  for (let it = 0, worst = 1; it < 60 && worst > 1e-11 && L.length; it++) {
    worst = 0;
    for (const q of L) {
      if (q.E) {
        const P = labStringPath(s, q.l); if (!P) continue; let W = 0;
        for (const [e, g, o] of q.E) { const h = P.G.find(z => z.o === o); if (!h) continue; const g1 = h.g || [h.gx, h.gy], a = e.k(g), m = g.map((v, i) => v + g1[i]); W += (e.k(m) - a - e.k(g1)) / 2; }   /* g1·M⁻¹·g */
        if (W < 1e-9) continue; const lam = Math.max((P.len - q.l.L0) / W, -q.J); if (!lam) continue;
        q.J += lam; for (const [e, g] of q.E) { e.move(g, lam); e.imp(g, lam / dt); } worst = Math.max(worst, Math.abs(lam * W)); continue;
      }
      const x = q.B.x - q.A.x, y = q.B.y - q.A.y, L0 = q.l.L0, C = (x * x + y * y - L0 * L0) / 2, pr = x * q.gB[0] + y * q.gB[1];
      if (pr < 0.3 * L0) continue;
      let lam = C / (pr * q.W); if (q.l.type === 'string') lam = Math.max(lam, -q.J); if (!lam) continue;
      q.J += lam; if (q.ea) q.ea.move(q.gA, lam); if (q.eb) q.eb.move(q.gB, lam);
      if (q.ea) q.ea.imp(q.gA, lam / dt); if (q.eb) q.eb.imp(q.gB, lam / dt);
      worst = Math.max(worst, Math.abs(lam * q.W));
    }
    worst0 = worst;
  }
  /* くり返しで収束しきらないとき（質量の差が大きいとき）は、連立方程式として解く */
  if (worst0 > 1e-10 && L.length > 1 && !(s.joints && s.joints.length)) for (let it = 0; it < 4; it++) {
    const Q = []; for (const q of L) {
      if (q.E) { const P = labStringPath(s, q.l); if (!P) break; const E = q.E.map(([e, g, o]) => { const z = P.G.find(v => v.o === o); return z && [e, g, z.g || [z.gx, z.gy], o]; }).filter(Boolean); Q.push({ E, C: P.len - q.l.L0, J: q.J, str: true }); continue; }
      const d3 = q.gB.length > 2, r = [q.B.x - q.A.x, q.B.y - q.A.y].concat(d3 ? [q.B.z - q.A.z] : []), d = Math.hypot(...r) || 1e-9, h = r.map(v => v / d), E = [];
      if (q.ea) E.push([q.ea, q.gA, h.map(v => -v), q.A]); if (q.eb) E.push([q.eb, q.gB, h, q.B]); Q.push({ E, C: d - q.l.L0, J: q.J, str: q.l.type === 'string' });
    }
    const x = Q.length === L.length ? labLinkDirect(Q) : null; if (!x) break;
    let w = 0; Q.forEach((q, i) => { L[i].J += x[i]; for (const [e, g] of q.E) { e.move(g, x[i]); e.imp(g, x[i] / dt); } w = Math.max(w, Math.abs(q.C)); }); if (w < 1e-11) break;
  }
  /* 今の向きで、のび縮みする速さを 0 にそろえる。張っている糸は、力積の合計が引く向きである限り棒と同じに扱う（1 コマごとに張ったりゆるんだりしないように） */
  const V = [];
  for (const q of L) {
    q.J /= dt; if (q.l.type === 'string' && !(q.J > 0)) continue;
    let E = null;
    if (q.E) { const P = labStringPath(s, q.l); if (P) E = P.G.map(h => [q.E.find(z => z[2] === h.o), h.g || [h.gx, h.gy]]).filter(z => z[0]).map(z => [z[0][0], z[1], z[0][2]]); }
    else { const d3 = q.gB.length > 2, r = [q.B.x - q.A.x, q.B.y - q.A.y].concat(d3 ? [q.B.z - q.A.z] : []), d = Math.hypot(...r) || 1e-9, g = r.map(v => v / d); E = []; if (q.ea) E.push([q.ea, g.map(v => -v), q.A]); if (q.eb) E.push([q.eb, g, q.B]); }
    if (!E || !E.length) continue; let W = 0; for (const [e, g] of E) W += e.k(g); if (W > 1e-12) V.push([q, E, W, E.map(z => z[2])]);
  }
  for (let it = 0, worst = 1; it < 60 && worst > 1e-10 && V.length; it++) {
    worst = 0;
    for (const [q, E, W] of V) {
      let ld = 0; for (const [e, g] of E) { const v = e.vel(); for (let k = 0; k < g.length; k++) ld += g[k] * v[k]; }
      let j = ld / W; if (q.l.type === 'string') j = Math.max(j, -q.J); if (!j) continue;
      q.J += j; for (const [e, g] of E) e.imp(g, j); worst = Math.max(worst, Math.abs(j * W));
    }
    worst1 = worst;
  }
  if (worst1 > 1e-9 && V.length > 1 && !(s.joints && s.joints.length)) for (let it = 0; it < 2; it++) {
    const Q = V.map(([q, E, , O]) => { let ld = 0; for (const [e, g] of E) { const v = e.vel(); for (let k = 0; k < g.length; k++) ld += g[k] * v[k]; } return { E: E.map(([e, g], i) => [e, g, g, O[i]]), C: ld, J: q.J, str: q.l.type === 'string' }; });
    const x = labLinkDirect(Q); if (!x) break; V.forEach(([q, E], i) => { q.J += x[i]; for (const [e, g] of E) e.imp(g, x[i]); });
  }
  for (const q of L) { q.l._j += q.J; if (q.l.type === 'string' && q.J > 0) q.l._tautNow = true; }
}
/* 滑車にかけていない 1 本の糸（鎖の中の糸など）：まっすぐな糸として速く解く */
function labSolveRope(s, l, dt) {
  if (l._cB !== s.bodies || l._cA !== s.anchors) { l._A = labPos(s, l.a); l._B = labPos(s, l.b); l._cB = s.bodies; l._cA = s.anchors; }
  const A = l._A, B = l._B; if (!A || !B) return 0;
  if (A.att || B.att || l.a.kind === 'pulley' || l.b.kind === 'pulley' || A.shape === 'wheel' || B.shape === 'wheel') return labSolveString(s, l);
  const wa = l.a.kind === 'body' && !A.fixed && !A.held ? 1 / A.m : 0, wb = l.b.kind === 'body' && !B.fixed && !B.held ? 1 / B.m : 0, W = wa + wb;
  if (!W) return 0;
  const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), C = d - l.L0; if (C <= 0 || d < 1e-12) return 0;
  const ux = dx / d, uy = dy / d, lam = C / W;
  A.x += wa * lam * ux; A.y += wa * lam * uy; B.x -= wb * lam * ux; B.y -= wb * lam * uy;
  const ld = ((wb ? B.vx : 0) - (wa ? A.vx : 0)) * ux + ((wb ? B.vy : 0) - (wa ? A.vy : 0)) * uy;
  if (ld <= 0) return C;
  const jn = ld / W;
  l._tautNow = true; if (l._sl && ld > 0.02) s._jerk = true; if (ld > 0.3 || (l._sl && ld > 0.02)) s._diss2 = true;
  if (wa) { A.vx += wa * jn * ux; A.vy += wa * jn * uy; }
  if (wb) { B.vx -= wb * jn * ux; B.vy -= wb * jn * uy; }
  l._j += jn;
  return Math.max(C, ld * (dt || 0));
}
function labPairShapes(s, a, b, G) {
  let C = null;
  /* 殻の中に入っている物体は、殻の内側の面に当たる */
  const hin = labInHollow(a, b) ? labHollowIn(a, b, false) : labInHollow(b, a) ? labHollowIn(b, a, true) : null;
  if (hin) { for (const c of hin) labPairApply(s, a, b, c, G); return; }
  if (a.shape === 'box' && b.shape === 'box') C = labBoxBox(a, b);
  else if (a.shape === 'box') C = labCircleBox(b, a);
  else if (b.shape === 'box') { C = labCircleBox(a, b); if (C) { C.nx = -C.nx; C.ny = -C.ny; } }
  else {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= a.r + b.r || d === 0) return;
    const [nx, ny] = labTouchN(a, b, dx, dy, d, a.r + b.r);
    C = { nx, ny, depth: a.r + b.r - d, pts: [[a.x + nx * a.r, a.y + ny * a.r]] };
  }
  if (!C) return;
  labPairApply(s, a, b, C, G);
}
function labPairApply(s, a, b, C, G) {
  let ma = labInvM(a), mb = labInvM(b);
  if (ma + mb === 0) return;
  /* 面（床など）に乗っている物体は、面に押しこむ向きには押しもどさない（押しこむと、次のステップで面が押し上げて位置エネルギーが増えていた） */
  const into = (o, dx, dy) => { if (!o.contact || (o.shape === 'box' && labRot(o) && a.m < 50 * b.m && b.m < 50 * a.m)) return false; for (const k in o.contact) { const q = o.contact[k]; if (q.age === 0 && dx * q.nx + dy * q.ny < -1e-9) return true; } return false; };
  if (ma && mb) { if (into(a, -C.nx, -C.ny)) ma = 0; else if (into(b, C.nx, C.ny)) mb = 0; }
  /* 重なりをもどす（質量の逆数の比で分ける。ごくわずかな重なりは残して、積み重ねがふるえないようにする） */
  const dep = Math.max(0, C.depth - 2e-4) * (C.pts.length > 1 ? 0.8 : 1);
  a.x -= C.nx * dep * ma / (ma + mb); a.y -= C.ny * dep * ma / (ma + mb);
  b.x += C.nx * dep * mb / (ma + mb); b.y += C.ny * dep * mb / (ma + mb);
  const fr = labRot(a) || labRot(b);
  const mu = fr ? { s: Math.sqrt(a.mu * b.mu), k: Math.min(Math.sqrt(a.mu * b.mu), Math.sqrt((a.muk ?? a.mu) * (b.muk ?? b.mu))) } : null;
  for (const [px, py] of C.pts) G.push({ A: a, B: b, nx: C.nx, ny: C.ny, px, py, e: Math.min(a.e, b.e), thr: C.pts.length > 1 ? -0.2 : 0, mu, surf: false, dep });
}

/* ベルトの速度の、接線 t 方向の成分（ベルトは始点 → 終点の向きに speed で動く） */
function labBeltVt(sg, speed, tx, ty) { const dx = sg.x2 - sg.x1, dy = sg.y2 - sg.y1, L = Math.hypot(dx, dy) || 1; return speed * (dx * tx + dy * ty) / L; }
/* 静止摩擦係数 μ と動摩擦係数 μ'（物体と面の組み合わせ。μ' ≦ μ） */
/* 物体が面にふれたステップの番号と、そのとき使った μ・μ'（測定値の「いま使われている摩擦係数」に出す） */
let LAB_STEPN = 0;
function labMu(b, sf) {
  const bk = b.muk ?? b.mu;
  let r;
  if (!sf || sf.mu === null || sf.mu === undefined) r = { s: b.mu, k: Math.min(b.mu, bk) };
  else { const ms = Math.sqrt(b.mu * sf.mu), mk = Math.sqrt(bk * (sf.muk ?? sf.mu)); r = { s: ms, k: Math.min(ms, mk) }; }
  b._muNow = r; b._muN = LAB_STEPN;
  return r;
}
/* 剛体（回転を考える物体）かどうか、慣性モーメント、運動エネルギー（回転をふくむ） */
const labRot = b => !!b.rigid && !b.fixed;
function labI(b) { if (b._cartI) return b._cartI; if (labHollowT(b)) return labIHollow(b); return b.shape === 'box' ? b.m * (labHX(b) ** 2 + labHY(b) ** 2) / 3 : b.m * b.r * b.r * (b.shape === 'wheel' || b.shape === 'cyl' ? 0.5 : 0.4); }
function labKE(b) { return 0.5 * b.m * (b.vx * b.vx + b.vy * b.vy) + (labRot(b) ? 0.5 * labI(b) * b.w * b.w : 0); }
/* 抗力係数 C_d（形ごとのめやす。物体ごとに変えられる）と、向き (ux, uy) から見た断面積 A の積。
   平面のラボでも物体は立体として考える：球は半径 r、箱は奥行き 2r、円柱は軸が紙面に垂直で長さ 2hl */
/* 比熱と温度の上がり ΔT ＝ Q ／ (mc) */
const labCs = b => (b.cs > 0 ? b.cs : 450);
const labDT = b => (b.Qb || 0) / (b.m * labCs(b));
const LAB_CD = { ball: 0.47, box: 1.05, cyl: 0.82, wheel: 0.82 };
function labCd(b) { return b.cd > 0 ? b.cd : LAB_CD[b.shape] || 0.47; }
function labArea(b, ux, uy) {
  if (b.shape === 'box') { const c = Math.cos(b.ang || 0), sn = Math.sin(b.ang || 0), lx = ux * c + uy * sn, ly = -ux * sn + uy * c; return 2 * b.r * (2 * labHY(b) * Math.abs(lx) + 2 * labHX(b) * Math.abs(ly)); }
  if (b.shape === 'cyl' || b.shape === 'wheel') return 2 * b.r * 2 * (b.hl > 0 ? b.hl : b.r * 0.6);
  return Math.PI * b.r * b.r;
}
function labCdA(b, ux, uy) { return labCd(b) * labArea(b, ux, uy); }
/* 力を求める。heatDt を渡すと、空気抵抗とばねの減衰で熱になった分も数える */
function labForces(s, p, heatDt) {
  const g = p.g, kd = p.k, Ex = p.Ex, Ey = p.Ey;
  const bodies = s.bodies;
  for (const b of bodies) { b.fx = 0; b.fy = 0; b.fox = 0; b.foy = 0; b.tqo = 0; }
  LAB_QSEGS = s.segs.filter(sg => sg.sig);
  for (const b of bodies) {
    if (b.fixed || b.held) continue;
    const q = b.q * 1e-6;
    if (q && LAB_QSEGS.length) { const [qx, qy] = labSegQE(b.x, b.y, b.r); b.fx += q * qx; b.fy += q * qy; }
    b.fox += -kd * b.vx; b.foy += -kd * b.vy;
    /* 速さの 2 乗に比例する空気抵抗 F ＝ ½ρC_dAv²（A は動く向きから見た断面積） */
    if (p.ra) { const v = Math.hypot(b.vx, b.vy); if (v > 1e-9) { const c = 0.5 * p.ra * labCdA(b, b.vx / v, b.vy / v) * v; b.fox -= c * b.vx; b.foy -= c * b.vy; if (heatDt) { s.heat += c * v * v * heatDt; s._diss2 = true; } } }
    b.fx += q * Ex; b.fy += -b.m * g + q * Ey;
    if (p.om) b.fx += b.m * p.om * p.om * (b.x - p.oax);   /* 回転している実験台にのって見たときの遠心力 */
    if (q && s.zones && s.zones.length) { const [zx, zy] = labZE(s, b.x, b.y, s.t || 0); b.fx += q * zx; b.fy += q * zy; }
    if (heatDt && kd) s.heat += kd * (b.vx * b.vx + b.vy * b.vy) * heatDt;
  }
  const qb = bodies.filter(b => b.q);
  for (let i = 0; i < qb.length; i++) for (let k = i + 1; k < qb.length; k++) {
    const a = qb[i], b = qb[k];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.max(Math.hypot(dx, dy), a.r + b.r);
    const f = KC * a.q * 1e-6 * b.q * 1e-6 / (d * d), ux = dx / d, uy = dy / d;
    a.fox -= f * ux; a.foy -= f * uy; b.fox += f * ux; b.foy += f * uy;
  }
  for (const l of s.links) {
    if (l.type !== 'spring') continue;
    const A = labPos(s, l.a), B = labPos(s, l.b); if (!A || !B) continue;
    const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1e-9, ux = dx / d, uy = dy / d;
    const vA = l.a.kind === 'body' ? A : { vx: 0, vy: 0 }, vB = l.b.kind === 'body' ? B : { vx: 0, vy: 0 };
    const vrel = (vB.vx - vA.vx) * ux + (vB.vy - vA.vy) * uy;
    const f = l.k * (d - l.L0) + l.c * vrel;
    if (heatDt && l.c) { s.heat += l.c * vrel * vrel * heatDt; s._diss2 = true; }
    if (l.a.kind === 'body') { A.fox += f * ux; A.foy += f * uy; }
    if (l.b.kind === 'body') { B.fox -= f * ux; B.foy -= f * uy; }
  }
  labSoftForces(s, heatDt);
  labWaterForces(s, p, heatDt);
  for (const b of bodies) { b.fx += b.fox; b.fy += b.foy; }
}
/* 重力と一様な電場による位置エネルギー（球1個ぶん） */
/* 一様に帯電した板（面密度 σ）。2D の実験台では、板は紙面に垂直な方向に十分長い（無限に長い）とする。
   断面は長さ L の線分で、電場は (σ/2πε0)·(角度) と (σ/2πε0)·ln(距離の比) で表せる。
   板が十分広く、間が狭ければ、間の電場は σ/ε0、外の電場はほぼ 0 になる */
let LAB_QSEGS = [];
function labSegQE(x, y, rmin) {
  let ex = 0, ey = 0;
  for (const g of LAB_QSEGS) {
    const dx = g.x2 - g.x1, dy = g.y2 - g.y1, L = Math.hypot(dx, dy) || 1e-9, ux = dx / L, uy = dy / L;
    const px = x - g.x1, py = y - g.y1, sp = px * ux + py * uy;          // 板に沿った位置（端 1 から）
    let nx = px - sp * ux, ny = py - sp * uy, d = Math.hypot(nx, ny);   // 板から点への向き
    if (d < 1e-9) { nx = -uy; ny = ux; d = 1e-9; } nx /= d; ny /= d; d = Math.max(d, rmin);
    const s1 = -sp, s2 = L - sp, k2 = 2 * KC * g.sig * 1e-6;             // 2kσ ＝ σ/(2πε0)
    const Eu = k2 * 0.5 * Math.log((s1 * s1 + d * d) / (s2 * s2 + d * d)), En = k2 * (Math.atan(s2 / d) - Math.atan(s1 / d));
    ex += Eu * ux + En * nx; ey += Eu * uy + En * ny;
  }
  return [ex, ey];
}
function labSegQV(x, y, rmin) {
  let V = 0;
  const F = (t, d) => (t ? t * Math.log(t * t + d * d) : 0) - 2 * t + 2 * d * Math.atan(t / d);
  for (const g of LAB_QSEGS) {
    const dx = g.x2 - g.x1, dy = g.y2 - g.y1, L = Math.hypot(dx, dy) || 1e-9, ux = dx / L, uy = dy / L;
    const px = x - g.x1, py = y - g.y1, sp = px * ux + py * uy, d = Math.max(Math.hypot(px - sp * ux, py - sp * uy), rmin);
    V += -KC * g.sig * 1e-6 * (F(L - sp, d) - F(-sp, d));
  }
  return V;
}
/* ----- 電場の見える化（矢印・電気力線・等電位線）：点電荷（帯電した球・固定した電荷）、帯電した直線、一様な電場、電場の領域を重ね合わせる ----- */
function labQSrc(s) {
  return { pts: s.bodies.filter(b => b.q).map(b => ({ x: b.x, y: b.y, r: b.r, q: b.q * 1e-6 })), segs: s.segs.filter(g => g.sig) };
}
function labFE(src, s, p, x, y, zones) {
  let ex = p.Ex || 0, ey = p.Ey || 0;
  for (const c of src.pts) { const dx = x - c.x, dy = y - c.y, d2 = Math.max(dx * dx + dy * dy, 1e-6), d = Math.sqrt(d2), f = KC * c.q / (d2 * d); ex += f * dx; ey += f * dy; }
  if (src.segs.length) { const keep = LAB_QSEGS; LAB_QSEGS = src.segs; const e = labSegQE(x, y, 0.01); LAB_QSEGS = keep; ex += e[0]; ey += e[1]; }
  if (zones && s.zones && s.zones.length) { const e = labZE(s, x, y, s.t || 0); ex += e[0]; ey += e[1]; }
  return [ex, ey];
}
function labFV(src, p, x, y) {
  let V = -((p.Ex || 0) * x + (p.Ey || 0) * y);
  for (const c of src.pts) V += KC * c.q / Math.max(Math.hypot(x - c.x, y - c.y), c.r * 0.5);
  if (src.segs.length) { const keep = LAB_QSEGS; LAB_QSEGS = src.segs; V += labSegQV(x, y, 0.01); LAB_QSEGS = keep; }
  return V;
}
const labNice = v => { const e = Math.pow(10, Math.floor(Math.log10(v))), m = v / e; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * e; };
const labFmtV = v => (Math.abs(v) >= 1e6 ? fmt(v / 1e6, 3) + ' MV' : Math.abs(v) >= 1e3 ? fmt(v / 1e3, 3) + ' kV' : fmt(v, 3) + ' V');
function labSegDist(g, x, y) {
  const dx = g.x2 - g.x1, dy = g.y2 - g.y1, L2 = dx * dx + dy * dy || 1e-9, t = clamp(((x - g.x1) * dx + (y - g.y1) * dy) / L2, 0, 1);
  return Math.hypot(x - g.x1 - t * dx, y - g.y1 - t * dy);
}
/* 電気力線：＋の電荷から出て −の電荷に入る。本数は電荷の大きさに比例（すべての電荷で同じ割合） */
function labFieldLines(src, s, p) {
  const X0 = -0.3, X1 = LAB_W + 0.3, Y0 = -0.25, Y1 = LAB_H + 0.3;
  const qs = src.pts.map(c => Math.abs(c.q)).concat(src.segs.map(g => Math.abs(g.sig * 1e-6) * Math.hypot(g.x2 - g.x1, g.y2 - g.y1)));
  const qmax = Math.max(0, ...qs), per = qmax > 0 ? 16 / qmax : 0;
  const hasU = !!(p.Ex || p.Ey) || (s.zones || []).some(z => z.E);
  const sinkHit = (x, y, sign) => {
    for (const c of src.pts) if (Math.sign(c.q) === sign && Math.hypot(x - c.x, y - c.y) < Math.max(0.04, c.r * 0.6)) return true;
    for (const g of src.segs) if (Math.sign(g.sig) === sign && labSegDist(g, x, y) < 0.03) return true;
    return false;
  };
  const trace = (x, y, dir) => {
    const pts = [[x, y]]; let end = 'out';
    for (let i = 0; i < 900; i++) {
      let dn = 1e9; for (const c of src.pts) dn = Math.min(dn, Math.hypot(x - c.x, y - c.y)); for (const g of src.segs) dn = Math.min(dn, labSegDist(g, x, y) + 0.05);
      const h = clamp(0.25 * dn, 0.008, 0.05) * dir;
      let [ex, ey] = labFE(src, s, p, x, y, true); let m = Math.hypot(ex, ey); if (m < 1e-12) { end = 'stop'; break; }
      const mx = x + 0.5 * h * ex / m, my = y + 0.5 * h * ey / m;
      [ex, ey] = labFE(src, s, p, mx, my, true); m = Math.hypot(ex, ey); if (m < 1e-12) { end = 'stop'; break; }
      x += h * ex / m; y += h * ey / m; pts.push([x, y]);
      if (x < X0 || x > X1 || y < Y0 || y > Y1) break;
      if (i > 2 && sinkHit(x, y, dir > 0 ? -1 : 1)) { end = 'sink'; break; }
    }
    return { pts, end };
  };
  const out = [];
  for (const sign of [1, -1]) {
    const seeds = [];
    for (const c of src.pts) if (Math.sign(c.q) === sign) { const n = Math.max(4, Math.round(per * Math.abs(c.q))), r0 = Math.max(0.05, c.r * 0.7); for (let k = 0; k < n; k++) { const a = (k + 0.5) / n * 2 * Math.PI; seeds.push([c.x + r0 * Math.cos(a), c.y + r0 * Math.sin(a)]); } }
    for (const g of src.segs) if (Math.sign(g.sig) === sign) {
      const L = Math.hypot(g.x2 - g.x1, g.y2 - g.y1) || 1e-9, nx = -(g.y2 - g.y1) / L, ny = (g.x2 - g.x1) / L, n = Math.max(4, Math.round(per * Math.abs(g.sig * 1e-6) * L));
      const M = 80, w = [], cand = [];
      for (const sd of [1, -1]) for (let k = 0; k < M; k++) {
        const t = (k + 0.5) / M, x = g.x1 + (g.x2 - g.x1) * t + sd * nx * 0.05, y = g.y1 + (g.y2 - g.y1) * t + sd * ny * 0.05, e = labFE(src, s, p, x, y, true);
        w.push(Math.max(0, sign * sd * (e[0] * nx + e[1] * ny))); cand.push([x, y]);
      }
      const W = w.reduce((a, b) => a + b, 0), W0 = 2 * Math.PI * KC * Math.abs(g.sig * 1e-6) * 2 * M;
      /* 出ていく量の合計に合わせて本数を決める（外にほとんど出ない面からは線を出さない） */
      const nn = Math.round(n * Math.min(1, W / W0) + 1e-9);
      let acc = 0, k = 0;
      for (let i = 0; i < w.length && k < nn; i++) { acc += w[i]; while (k < nn && acc >= (k + 0.5) / nn * W) { seeds.push(cand[i]); k++; } }
    }
    for (const [x, y] of seeds) {
      const L = trace(x, y, sign);
      /* −の電荷から逆にたどった線は、＋の電荷に着いたら（もう描いてあるので）捨てる */
      if (sign < 0 && L.end === 'sink') continue;
      if (L.pts.length > 3) out.push(sign > 0 ? L.pts : L.pts.reverse());
    }
  }
  /* 一様な電場：外から入ってくる線 */
  if (hasU) {
    for (let x = 0.5; x < LAB_W; x += 0.8) for (const y of [Y0 + 0.01, Y1 - 0.01]) { const [, ey] = labFE(src, s, p, x, y, true); if ((y < 1 && ey > 0) || (y > 1 && ey < 0)) { const L = trace(x, y, 1); if (L.pts.length > 3) out.push(L.pts); } }
    for (let y = 0.4; y < LAB_H; y += 0.8) for (const x of [X0 + 0.01, X1 - 0.01]) { const [ex] = labFE(src, s, p, x, y, true); if ((x < 1 && ex > 0) || (x > 1 && ex < 0)) { const L = trace(x, y, 1); if (L.pts.length > 3) out.push(L.pts); } }
  }
  return out;
}
/* 等電位線：格子の上で電位を求め、マーチングスクエア法で線を引く */
function labEquip(src, p) {
  const h = 0.1, nx = Math.round(LAB_W / h) + 1, ny = Math.round(LAB_H / h) + 1, V = new Float64Array(nx * ny), bad = new Uint8Array(nx * ny), vals = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = i * h, y = j * h, k = j * nx + i; V[k] = labFV(src, p, x, y);
    for (const c of src.pts) if (Math.hypot(x - c.x, y - c.y) < c.r) bad[k] = 1;
    if (!bad[k]) vals.push(V[k]);
  }
  if (vals.length < 4) return null;
  vals.sort((a, b) => a - b);
  const lo = vals[Math.floor(vals.length * 0.08)], hi = vals[Math.floor(vals.length * 0.92)];
  if (!(hi - lo > 1e-9)) return null;
  const dV = labNice((hi - lo) / 12), segs = [];
  const vlo = vals[Math.floor(vals.length * 0.02)], vhi = vals[Math.floor(vals.length * 0.98)], k0 = Math.ceil(vlo / dV), k1 = Math.floor(vhi / dV);
  if (k1 - k0 > 400) return null;
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx + 1, d = a + nx;
    if (bad[a] || bad[b] || bad[c] || bad[d]) continue;
    const va = V[a], vb = V[b], vc = V[c], vd = V[d], mn = Math.min(va, vb, vc, vd), mx = Math.max(va, vb, vc, vd);
    for (let k = Math.max(k0, Math.ceil(mn / dV)); k <= k1 && k * dV <= mx; k++) {
      const L = k * dV, P = [], x = i * h, y = j * h;
      const ed = (v1, v2, x1, y1, x2, y2) => { if ((v1 < L) !== (v2 < L)) { const t = (L - v1) / (v2 - v1); P.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]); } };
      ed(va, vb, x, y, x + h, y); ed(vb, vc, x + h, y, x + h, y + h); ed(vc, vd, x + h, y + h, x, y + h); ed(vd, va, x, y + h, x, y);
      if (P.length >= 2) segs.push(P[0], P[1]); if (P.length === 4) segs.push(P[2], P[3]);
    }
  }
  return { segs, dV };
}
function labDrawField(g, s, p, st) {
  if (!(p.efa || p.efl || p.eqp)) return;
  const src = labQSrc(s), any = src.pts.length || src.segs.length || p.Ex || p.Ey || (s.zones || []).some(z => z.E);
  if (!any) return;
  const key = JSON.stringify([src.pts.map(c => [c.x.toFixed(3), c.y.toFixed(3), c.q, c.r]), src.segs.map(g2 => [g2.x1, g2.y1, g2.x2, g2.y2, g2.sig]), p.Ex, p.Ey, (s.zones || []).map(z => [z.x, z.y, z.w, z.h, z.E, z.ang, z.f, z.ph]), (s.zones || []).some(z => z.E && z.f) ? s.t : 0]);
  const cache = s._fieldCache || (s._fieldCache = {});
  const now = performance.now();
  if (cache.key !== key && !(cache.key && cache.st !== s.t && now - (cache.t || 0) < 150)) { cache.key = key; cache.t = now; cache.lines = null; cache.eq = undefined; cache.ref = undefined; }
  cache.st = s.t;
  if (p.eqp) {
    if (cache.eq === undefined) cache.eq = labEquip(src, p);
    const E = cache.eq;
    if (E) {
      g.save(); g.strokeStyle = rgba(C('q-pot'), 0.75); g.lineWidth = 1.2; g.setLineDash([5, 4]); g.beginPath();
      for (let i = 0; i < E.segs.length; i += 2) { g.moveTo(st.X(E.segs[i][0]), st.Y(E.segs[i][1])); g.lineTo(st.X(E.segs[i + 1][0]), st.Y(E.segs[i + 1][1])); }
      g.stroke(); g.restore();
      D.text(g, `等電位線の間隔 ΔV ＝ ${labFmtV(E.dV)}`, st.X(0.1), st.Y(LAB_H) + 16, { size: 11, weight: 700, color: C('q-pot'), bg: rgba(C('sheet'), 0.8) });
    }
  }
  if (p.efl) {
    if (!cache.lines) cache.lines = labFieldLines(src, s, p);
    const col = Theme.dark ? 'rgba(230,236,242,0.6)' : 'rgba(40,48,56,0.55)';
    g.save(); g.strokeStyle = col; g.lineWidth = 1.1; g.lineJoin = 'round';
    for (const L of cache.lines) {
      g.beginPath(); L.forEach(([x, y], i) => (i ? g.lineTo(st.X(x), st.Y(y)) : g.moveTo(st.X(x), st.Y(y)))); g.stroke();
      /* 向きの矢じり（線の長さの半分のところ） */
      let tot = 0; for (let i = 1; i < L.length; i++) tot += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]);
      let acc = 0; for (let i = 1; i < L.length; i++) { acc += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); if (acc >= tot / 2) { const X1 = st.X(L[i][0]), Y1 = st.Y(L[i][1]), X0 = st.X(L[i - 1][0]), Y0 = st.Y(L[i - 1][1]), a = Math.atan2(Y1 - Y0, X1 - X0); g.beginPath(); g.moveTo(X1 + 5 * Math.cos(a), Y1 + 5 * Math.sin(a)); g.lineTo(X1 - 4 * Math.cos(a) + 3.5 * Math.sin(a), Y1 - 4 * Math.sin(a) - 3.5 * Math.cos(a)); g.lineTo(X1 - 4 * Math.cos(a) - 3.5 * Math.sin(a), Y1 - 4 * Math.sin(a) + 3.5 * Math.cos(a)); g.closePath(); g.fillStyle = col; g.fill(); break; } }
    }
    g.restore();
  }
  if (p.efa) {
    const pts = [];
    for (let x = 0.25; x < LAB_W; x += 0.5) for (let y = 0.25; y < LAB_H; y += 0.5) {
      if (src.pts.some(c => Math.hypot(x - c.x, y - c.y) < c.r + 0.08)) continue;
      const e = labFE(src, s, p, x, y, true), m = Math.hypot(e[0], e[1]); if (m > 0) pts.push([x, y, e[0] / m, e[1] / m, m]);
    }
    if (pts.length) {
      /* 矢印の長さは電場の強さに比例させる。基準は細かい格子で調べた強さの上位 1 %（電荷のすぐそばの極端な値は除く） */
      if (cache.ref === undefined) {
        const v = [];
        for (let x = 0.05; x < LAB_W; x += 0.1) for (let y = 0.05; y < LAB_H; y += 0.1) { if (src.pts.some(c => Math.hypot(x - c.x, y - c.y) < c.r + 0.3)) continue; const e = labFE(src, s, p, x, y, true); v.push(Math.hypot(e[0], e[1])); }
        v.sort((a, b) => a - b); cache.ref = v.length ? v[Math.floor(v.length * 0.99)] : pts[0][4];
      }
      const ref = cache.ref || 1, col = rgba(C('q-force'), 0.75);
      const dir = p.efs === 'dir';
      for (const [x, y, ux, uy, m] of pts) { const k = Math.min(m / ref, 1.3); if (!dir && k < 0.03) continue; const L = dir ? 15 : 22 * k, c = dir ? rgba(C('q-force'), clamp(0.35 + 0.65 * Math.sqrt(k), 0.35, 0.95)) : col; D.arrow(g, st.X(x) - ux * L / 2, st.Y(y) + uy * L / 2, st.X(x) + ux * L / 2, st.Y(y) - uy * L / 2, c, 1.3, Math.min(5, 2 + L / 3)); }
      D.text(g, (dir ? '電場の矢印：向きだけ（濃いほど強い）' : `電場の矢印：長さは強さに比例（ふつうの長さの矢印 ≈ ${ref >= 1e3 ? fmt(ref / 1e3, 3) + ' kV/m' : fmt(ref, 3) + ' V/m'}。弱すぎる所は省略）`), st.X(0.1), st.Y(LAB_H) + (p.eqp ? 32 : 16), { size: 11, weight: 700, color: C('q-force'), bg: rgba(C('sheet'), 0.8) });
    }
  }
}
const labU = (b, p) => (b.q && LAB_QSEGS.length ? b.q * 1e-6 * labSegQV(b.x, b.y, b.r) : 0) + b.m * p.g * b.y - b.q * 1e-6 * (p.Ex * b.x + p.Ey * b.y) - (p.om ? 0.5 * b.m * p.om * p.om * (b.x - p.oax) ** 2 : 0);
/* 1ステップ：速度ベルレ法（半分だけ速度を進め、位置を進め、新しい位置の力でもう半分）。
   一様な重力の中ではエネルギーが正確に保たれる。磁場によるローレンツ力は速度を回して扱う。 */
/* かたいばねに軽い物体をつけたときや、磁場の中で速く回るときは、1 コマを細かく分けて計算する（エネルギーがずれないように） */
function labSubN(s, p, dt) {
  let w = 0;
  const im = o => (o && o.m && !o.fixed && !o.held ? 1 / o.m : 0);
  /* 柔らかい物体の中のばねは、ほかのばねより 1 コマで進む角を大きくしてよい（玉がたくさんあり、刻みを細かくすると重くなるため。安定な範囲で、減衰が熱をうけもつ） */
  let ws = 0;
  for (const l of s.links) if (l.type === 'spring') { const a = l.a.kind === 'body' ? labGet(s, l.a) : null, b = l.b.kind === 'body' ? labGet(s, l.b) : null, wl = Math.sqrt(l.k * (im(a) + im(b))); if (a && b && a.soft && a.soft === b.soft) ws = Math.max(ws, wl); else w = Math.max(w, wl); }
  for (const b of s.bodies) if (b.softR) { const n = (b.softN || 16) + 1; ws = Math.max(ws, Math.sqrt(3 * (b.softK || 6000) / n / b.m)); }
  let Bm = Math.abs(p.Bz || 0); for (const z of s.zones || []) Bm = Math.max(Bm, Math.abs(p.Bz || 0) + Math.abs(z.B || 0));
  if (Bm) for (const b of s.bodies) if (b.q && !b.fixed) w = Math.max(w, Math.abs(b.q) * 1e-6 * Bm / b.m);
  /* 帯電した直線の近くは電場が急に変わるので、速い荷電粒子は 1 コマで 1 cm 以上進まないように */
  let n2 = 1; if (s.segs.some(sg => sg.sig)) for (const b of s.bodies) if (b.q && !b.fixed) n2 = Math.max(n2, Math.ceil(Math.hypot(b.vx, b.vy) * dt / 0.003));
  /* ピンでつないだ物体が速く回るときは、1 コマで回る角を小さくする（ピンの計算でエネルギーが目減りしないように） */
  if (s.joints && s.joints.length) for (const j of s.joints) for (const ref of [j.a, j.b]) { const o = ref.kind === 'body' ? labPos(s, ref) : null; if (o && labRot(o) && !o.att && !o.tire) n2 = Math.max(n2, Math.ceil(Math.abs(o.w || 0) * dt / 0.012)); }
  /* 速い物体は、1 コマで半径の半分より多く進まないように分ける（うすい板やほかの物体をすり抜けないように）。ぶつかる相手がないときは分けない */
  if (s.bodies.length > 1 || s.segs.length || s.curves.length) for (const b of s.bodies) if (!b.fixed && !b.held && !b.att) n2 = Math.max(n2, Math.ceil(Math.hypot(b.vx, b.vy) * dt / (0.5 * b.r)));
  return clamp(Math.max(Math.ceil(w * dt / 0.05), Math.ceil(ws * dt / 0.12), n2), 1, 24);
}
/* 1 コマ進める。ぶつかる・すべるなどでエネルギーが失われたコマは、力学的エネルギーの減りをそのまま熱とする（接点ごとに数えると、物体を介した受け渡しや位置の補正の分がもれる） */
function labStepSub(s, p, dt) {
  if (s.t === 0) labSettle(s, p);
  const n = labSubN(s, p, dt);
  for (let i = 0; i < n; i++) {
    const E0 = labEnergy(s, p), m0 = E0.tot - E0.Q, h0 = s.heat;
    s._diss2 = false; s._wet = false; labStep(s, p, dt / n);
    if (s._diss2) { const E1 = labEnergy(s, p); s.heat = Math.max(0, h0 + m0 - (E1.tot - E1.Q)); }
    /* 物体の温度：このコマで出た熱の半分を、こすれたり・ぶつかったりした物体が等しく受け取る（残りは面・床・空気へ） */
    const dq = s.heat - h0;
    if (dq > 1e-12) { let nb = 0; for (const b of s.bodies) if (!b.fixed && !b.att && (b._hot || b._hit || b._fric > 0)) nb++; if (nb) for (const b of s.bodies) if (!b.fixed && !b.att && (b._hot || b._hit || b._fric > 0)) b.Qb = (b.Qb || 0) + dq / 2 / nb; }
    /* 水の中で動いた物体があれば、帳じりの残りは水との間でやりとりした仕事とする（水の流れのエネルギーは数えていないため） */
    if (s._wet) { const E1 = labEnergy(s, p); s.wwater = (s.wwater || 0) + (E1.tot - E0.tot); }
    if (s.gates && s.gates.length) labGateStep(s, s.t + (i + 1) * dt / n, dt / n);
  }
  if (s._gatePause) { s._gatePause = false; return 'pause'; }
}
function labStep(s, p, dt) {
  s._dt = dt; LAB_STEPN++;
  const g = p.g, Bz = p.Bz;
  const bodies = s.bodies;
  /* ストロボ：一定時間ごとに位置を記録する（はじめの位置もふくむ） */
  if (p.strobe > 0) {
    if (!(s._sbT > 1e-9)) {
      for (const b of bodies) if (!b.fixed) { (b.sb || (b.sb = [])).push([b.x, b.y, b.ang || 0]); if (b.sb.length > 160) b.sb.shift(); }
      if (p.com) { const c = labCOM(s); if (c) { (s.comSb || (s.comSb = [])).push([c.x, c.y]); if (s.comSb.length > 160) s.comSb.shift(); } }
      s._sbT = (s._sbT > 0 ? s._sbT : 0) + p.strobe;
    }
    s._sbT -= dt;
  }
  labForces(s, p, 0);
  s._elg = null; s._elk = null;
  for (const b of bodies) {
    b._slid = false; b._hit = false; b._hitE = false; b._hitX = false; b._pair = false; b._hot = false; b._fric = 0; b._stuck = false; b._kin = false; b._belt = false; b._mvc = false;
    b._jNx = b._jNy = b._jFx = b._jFy = b._jCx = b._jCy = 0;
    if (b.fixed || b.held) continue;
    b._K0 = labKE(b); b._U0 = labU(b, p); b._qh = 0; for (const c of s.curves) if (c.mvM) c._Kp0 = 0.5 * c.mvM * (c.mvV || 0) ** 2; b._xs = b.x; b._ys = b.y; b._fo0x = b.fox; b._fo0y = b.foy;
    b.vx += b.fx / b.m * dt / 2; b.vy += b.fy / b.m * dt / 2;
    if (b.tqo && labRot(b)) b.w += b.tqo / labI(b) * dt / 2;
    const Bt = b.q ? Bz + labZB(s, b.x, b.y) : 0;
    /* 磁場による回転は、位置を進める前後に半分ずつ（左右対称にして、エネルギーがずれにくいように） */
    const rot = (B0, h2) => { const w = b.q * 1e-6 * B0 / b.m, th = -w * h2, c = Math.cos(th), sn = Math.sin(th); const vx = b.vx * c - b.vy * sn, vy = b.vx * sn + b.vy * c; b.vx = vx; b.vy = vy; };
    if (b.q && Bt) rot(Bt, dt / 2);
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.q) { const B2 = Bz + labZB(s, b.x, b.y); if (B2) rot(B2, dt / 2); }
    if (b.q && s.zones && s.zones.length) { const [zx, zy] = labZE(s, (b.x + b._xs) / 2, (b.y + b._ys) / 2, (s.t || 0) + dt / 2); s.wzone = (s.wzone || 0) + b.q * 1e-6 * (zx * (b.x - b._xs) + zy * (b.y - b._ys)); }
    if (labRot(b)) { b._as = b.ang; b.ang += b.w * dt; }
  }
  if (s.links.some(l => l.cgm && l.cgm !== 'manual')) labCgAuto(s, p);
  /* 動く台：重力 → 台どうし・回転する台とまわりの接触（力積）→ 位置を進める → めりこみをもどす */
  const carts = s.curves.filter(c => c.mvM);
  cartHeatBegin(s, carts, p.g);
  for (const c of carts) if (c.mvFall) c.mvVy = (c.mvVy || 0) - p.g * dt;
  const cObs = c => cartObstacles2(s, p, c).filter(o => !o[4]).concat(p.floor ? [[-50, 0, 60, 0, 'floor']] : []);
  if (carts.length > 1 || carts.some(cartRot)) cartImpulses(s, p, dt, carts, cObs, () => true);
  for (const c of s.curves) {
    if (!c.mvM) continue;
    if (cartRot(c)) { cartIntegrate(s, p, c, dt); continue; }
    let dx = (c.mvV || 0) * dt, dy = c.mvFall ? (c.mvVy + 0.5 * p.g * dt) * dt : 0;   /* 重力だけのときは、はじめと終わりの速度の平均で進める */
    let sup = false;
    if (dx || dy) [dx, dy, sup] = labCartBlock(s, p, c, dx, dy, cartObstacles2(s, p, c), dt);
    c._onFloor = sup;
    if (!dx && !dy) continue;
    c.pts = c.pts.map(q => [q[0] + dx, q[1] + dy]); c.mvX = (c.mvX || 0) + dx; c.mvDy = (c.mvDy || 0) + dy;
    if (c.mvFall && p.floor) {
      /* 床：台のいちばん下が床より下に入ったら押し戻し、上下の速さを 0 にする（ぶつかった分は熱） */
      const low = Math.min(...labCurvePoly(c).pts.map(q => q[1]));
      if (low <= 1e-6) { const up = -low; c.pts = c.pts.map(q => [q[0], q[1] + up]); c.mvDy += up; if (c.mvVy < 0) { if (-c.mvVy > 2.5 * p.g * dt) s.heat += 0.5 * c.mvM * c.mvVy * c.mvVy - c.mvM * p.g * up; c.mvVy = 0; } c._onFloor = true; }
    }
  }
  cartPosFix(s, carts, cObs, () => true);
  cartHeatEnd(s, carts, p.g);
  /* 糸・棒：長さの条件を満たすように位置と速度を直す（そのときの力積を張力として記録） */
  for (const l of s.links) l._j = 0;
  /* つながった糸・棒どうしは影響し合うので、ずれがなくなるまでくり返す（最大 40 回） */
  for (const j of s.joints || []) { j._jx = 0; j._jy = 0; }
  /* 糸・棒がぴんと張るときに失われる運動エネルギーは熱として数える */
  s._jerk = false; for (const l of s.links) l._tautNow = false;
  const lkE = () => s.bodies.reduce((a, b) => a + (b.fixed ? 0 : labKE(b) + b.m * p.g * b.y), 0);
  const lkK0 = s.links.length || (s.joints && s.joints.length) ? lkE() : 0;
  labShakeLinks(s, dt);
  for (let it = 0, worst = 1; it < 40 && worst > 1e-9; it++) {
   worst = 0;
   for (const j of s.joints || []) worst = Math.max(worst, labSolveJoint(s, j, dt));
   for (const l of s.links) {
    if (l.type === 'spring') continue;
    if (l.type === 'string') { worst = Math.max(worst, (l.via && l.via.length) || l.cg ? labSolveString(s, l) : labSolveRope(s, l, dt)); if (l.via && l.via.length) worst = Math.max(worst, labPulleyStop(s, l)); continue; }
    const A = labPos(s, l.a), B = labPos(s, l.b); if (!A || !B) continue;
    const ea = l.a.kind === 'body' ? labEff(s, A) : null, eb = l.b.kind === 'body' ? labEff(s, B) : null;
    if (!ea && !eb) continue;
    const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1e-9, ux = dx / d, uy = dy / d, gA = [-ux, -uy], gB = [ux, uy];
    const W = (ea ? ea.k(gA) : 0) + (eb ? eb.k(gB) : 0); if (W < 1e-12) continue;
    const diff = d - l.L0, lam = diff / W;
    if (ea) ea.move(gA, lam); if (eb) eb.move(gB, lam);
    const vA = ea ? ea.vel() : [0, 0], vB = eb ? eb.vel() : [0, 0];
    const vrel = (vB[0] - vA[0]) * ux + (vB[1] - vA[1]) * uy, jn = vrel / W;
    if (ea) ea.imp(gA, jn); if (eb) eb.imp(gB, jn);
    l._j += jn;
    worst = Math.max(worst, Math.abs(diff), Math.abs(vrel) * dt);
   }
  }
  labJamStop(s);
  for (const l of s.links) if (l.type === 'string') l._sl = !l._tautNow;
  if (lkK0) { const dK = lkK0 - lkE(); if (dK > 0 && (s._jerk || s.bodies.some(b => b.chain))) { s.heat += dK; s._diss2 = true; } }
  const surfs = labSurfaces(s, p), G = []; s._G2 = G;
  for (const b of bodies) {
    if (b.fixed || b.held || b.att) continue;
    const prevAll = b.contact || {}, next = {};
    /* 剛体の箱：4 つの角（と、箱に食いこんだ面の端）で接触を考え、回転もふくめて解く */
    if (b.shape === 'box' && labRot(b)) { labRigidBoxSurf(s, b, surfs, next, G); b.contact = next; continue; }
    if ((b.shape === 'ball' || b.shape === 'cyl') && labRot(b) && !labHollowT(b) && (labInJoint(s, b) || labPairHit(s, b))) { labRigidBallSurf(s, b, surfs, next, G); b.contact = next; continue; }
    for (const sf of surfs) {
      const prev = prevAll[sf.id];
      const recent = prev && prev.age <= 6 ? prev : null;
      if (sf.kind === 'seg') {
        const sg = sf.sg, dx = sg.x2 - sg.x1, dy = sg.y2 - sg.y1, L2 = dx * dx + dy * dy || 1e-12;
        const t = clamp(((b.x - sg.x1) * dx + (b.y - sg.y1) * dy) / L2, 0, 1);
        labContact(s, b, sf, sg.x1 + dx * t, sg.y1 + dy * t, 0, recent, next);
        /* 一瞬はなれても、数ステップは接触をおぼえておく */
        if (!next[sf.id] && prev && prev.age < 6) next[sf.id] = { nx: prev.nx, ny: prev.ny, s: 0, age: prev.age + 1 };
      } else {
        /* 曲線の近くを動いているあいだは、その場所の前後だけを探す（ループの交差した所を通りぬけられる） */
        let cp = null, near = false;
        if (prev) { cp = labPolyClosest(sf.poly, b.x, b.y, prev.s, 1.2); near = !!cp && cp.d2 < sq(b.r + 0.1); if (!near) cp = null; }
        if (!cp) cp = labPolyClosest(sf.poly, b.x, b.y);
        if (cp && cp.d2 < sq(b.r + 0.02)) cp = labPolySmooth(sf.poly, cp, b.x, b.y);
        if (cp && cp.d2 < b.r * b.r) labContact(s, b, sf, cp.cx, cp.cy, cp.s, recent, next);
        if (!next[sf.id] && near) next[sf.id] = { nx: prev.nx, ny: prev.ny, s: cp.s, age: prev.age + 1 };
      }
    }
    b.contact = next;
    /* 箱は、いちばん下で支えている面に底をそろえる */
    if (b.shape === 'box' && !labRot(b)) {
      let best = null;
      for (const k in next) { const c = next[k]; if (c.age === 0 && (!best || c.ny > best.ny)) best = c; }
      if (best) { let d = Math.atan2(best.ny, best.nx) - Math.PI / 2 - b.ang; d -= Math.round(d / (Math.PI / 2)) * (Math.PI / 2); b.ang += d * (s._fast ? 1 : 0.12); }
    }
  }
  for (const [i, k] of labPairs(bodies)) {
    const a = bodies[i], b = bodies[k];
    if (a.att || b.att || (a.soft && a.soft === b.soft)) continue;
    if (((s.joints && s.joints.length) || a.chain || b.chain) && labJoined(s, a, b)) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), rr = a.r + b.r;
    /* 箱がからむときや剛体どうしは、形どおりの当たり方で解く */
    if (a.shape === 'box' || b.shape === 'box' || labRot(a) || labRot(b) || labHollowT(a) || labHollowT(b) || (d < rr && (dx * (b.vx - a.vx) + dy * (b.vy - a.vy)) < -0.4 * d && (labRodded(s, a) || labRodded(s, b)))) { if (d < (labHM(a) + labHM(b)) * 1.5) labPairShapes(s, a, b, G); continue; }
    if (d >= rr || d === 0) continue;
    const wa = a.fixed || a.held ? 0 : 1 / a.m, wb = b.fixed || b.held ? 0 : 1 / b.m;
    if (wa + wb === 0) continue;
    a._pair = true; b._pair = true;
    let nx = dx / d, ny = dy / d; const pen = rr - d;
    a.x -= nx * pen * wa / (wa + wb); a.y -= ny * pen * wa / (wa + wb);
    b.x += nx * pen * wb / (wa + wb); b.y += ny * pen * wb / (wa + wb);
    [nx, ny] = labTouchN(a, b, dx, dy, d, rr);
    const vrel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (vrel >= 0) continue;
    const K0 = (wa ? 0.5 * a.m * (a.vx * a.vx + a.vy * a.vy) : 0) + (wb ? 0.5 * b.m * (b.vx * b.vx + b.vy * b.vy) : 0);
    const e = Math.min(a.e, b.e), J = -(1 + e) * vrel / (wa + wb);
    a._hit = true; b._hit = true; a._hitX = true; b._hitX = true;
    if (wa) { a.vx -= J * wa * nx; a.vy -= J * wa * ny; a._jCx -= J * nx; a._jCy -= J * ny; }
    if (wb) { b.vx += J * wb * nx; b.vy += J * wb * ny; b._jCx += J * nx; b._jCy += J * ny; }
    const K1 = (wa ? 0.5 * a.m * (a.vx * a.vx + a.vy * a.vy) : 0) + (wb ? 0.5 * b.m * (b.vx * b.vx + b.vy * b.vy) : 0);
    s.heat += Math.max(0, K0 - K1); s._diss2 = true;
    /* 反発係数 1 の玉どうし：ステップの終わりに、ぶつかった 2 つで力学的エネルギーをそろえ直す */
    if (e >= 1 - 1e-9) { const bs = [a, b].filter(o => !o.fixed && !o.held); (s._elg = s._elg || []).push({ bodies: bs, fixed: bs.length < 2 }); }
  }
  labSolveContacts(s, G);
  /* 転がり抵抗：面に押しつけられて転がる球・円柱は、面と物体のわずかな変形で、垂直抗力 N に比例する力 C_rr N を受けたのと同じだけエネルギーを失う */
  for (const b of bodies) {
    if (!(b.crr > 0) || b.fixed || b.held || b.shape === 'box') continue;
    const jN = Math.hypot(b._jNx, b._jNy); if (jN <= 0) continue;
    const K = labKE(b), v = Math.hypot(b.vx, b.vy); if (K <= 1e-12 || v <= 1e-9) continue;
    const dE = Math.min(K, b.crr * jN * v), f = Math.sqrt((K - dE) / K);
    b.vx *= f; b.vy *= f; if (labRot(b)) b.w *= f;
    s.heat += dE; b._fric += dE; s._diss2 = true;
  }
  labForces(s, p, dt);
  /* 表示用の速度は、拘束を満たしたこの時点の値（このあと重力などで半ステップ分だけ速度を進める） */
  for (const b of bodies) { b._vmx = b.vx; b._vmy = b.vy; if (b.fixed || b.held) continue; b.vx += b.fx / b.m * dt / 2; b.vy += b.fy / b.m * dt / 2; if (b.tqo && labRot(b)) b.w += b.tqo / labI(b) * dt / 2; }
  /* 面に沿って動いた球は、仕事とエネルギーの関係から速さをわずかに直す（棒・糸でつながった球は除く） */
  let tied = null, anch = null;
  for (const b of bodies) {
    /* 面だけにぶつかった質点（反発係数 1 未満）：衝突がステップの途中で起きるので、式で見積もった熱には少しずれがある。
       このステップで実際に減った力学的エネルギーを熱とする（エネルギーの合計がずれないように） */
    if (b._hitX && b._qh > 0 && !b._pair && !b._kin && !b._belt && !b._mvc && !(b._fric > 0) && !labRot(b) && !b.fixed && !b.held && !labInJoint(s, b) && !s.links.some(l => (l.a.kind === 'body' && l.a.id === b.id) || (l.b.kind === 'body' && l.b.id === b.id))) {
      const W = 0.5 * ((b._fo0x + b.fox) * (b.x - b._xs) + (b._fo0y + b.foy) * (b.y - b._ys)), real = b._K0 + b._U0 + W - labKE(b) - labU(b, p);
      if (real >= 0 && real < 2 * b._qh + 0.05 * b.m) s.heat += real - b._qh;
    }
    /* 反発係数 1 で、摩擦がはたらかなかった物体は、いくつの面にどう触れても（角・すきま・面から面への移りかわり）力学的エネルギーを保つ */
    const elAll = b._hit && b.e >= 1 - 1e-9 && !b._pair && !(b._fric > 0) && !b._kin && !b._belt && !b._mvc;
    if (elAll) b._hitE = true;
    if ((b._hit && !(b._hitE && (!b._hitX || elAll))) || b._stuck || b._kin || b._belt || b.fixed || b.held || labInJoint(s, b)) continue;
    if (!tied) {
      /* 糸・棒でつながった球は除く。ただし、固定した点だけにまっすぐつながれた球（ふり子）は、張力が仕事をしないので直してよい */
      tied = new Set(); anch = new Map();
      for (const l of s.links) if (l.type !== 'spring') {
        const ends = [l.a, l.b], simple = !(l.via && l.via.length);
        for (let k = 0; k < 2; k++) {
          const me = ends[k], other = ends[1 - k]; if (me.kind !== 'body') continue;
          const ob = other.kind === 'body' ? s.bodies.find(q => q.id === other.id) : null;
          const fixedEnd = other.kind === 'anchor' || (ob && ob.fixed);
          if (simple && fixedEnd && !tied.has(me.id)) { if (Math.abs(l._j || 0) > 0 && Math.abs(l._jp || 0) > 0) anch.set(me.id, (anch.get(me.id) || 0) + 1); else if (!anch.has(me.id)) anch.set(me.id, 0); }
          else { tied.add(me.id); anch.delete(me.id); }
        }
        for (const v of l.via || []) tied.add(v.id);
      }
    }
    if (tied.has(b.id) || b._mvc) continue;
    if (!b._slid && !b._hitE && !(anch.get(b.id) > 0)) continue;
    const K1 = labKE(b);
    const W = 0.5 * ((b._fo0x + b.fox) * (b.x - b._xs) + (b._fo0y + b.foy) * (b.y - b._ys));
    const Kt = b._K0 + b._U0 - labU(b, p) + W - b._fric;
    if (K1 > 1e-6 && Kt > 0 && (Math.abs(Kt - K1) < 0.1 * K1 + 0.005 || (elAll && K1 > 0.2 * Kt && K1 < 1.2 * Kt))) {
      /* 面との弾性的な衝突（回転しない物体）：ずれは面に垂直な速さだけで直す（面に沿った速さは衝突で変わらない） */
      const jm = Math.hypot(b._jNx, b._jNy);
      if (b._hitE && (!labRot(b) || b.shape !== 'box') && jm > 1e-12) {
        const nx = b._jNx / jm, ny = b._jNy / jm, vn = b.vx * nx + b.vy * ny, v2 = vn * vn + 2 * (Kt - K1) / b.m;
        if (v2 >= 0 && Math.abs(vn) > 1e-9) { const d = Math.sign(vn) * Math.sqrt(v2) - vn; b.vx += d * nx; b.vy += d * ny; b._vmx += d * nx; b._vmy += d * ny; continue; }
      }
      const f = Math.sqrt(Kt / K1); b.vx *= f; b.vy *= f; b._vmx *= f; b._vmy *= f; if (labRot(b)) b.w *= f;
    }
  }
  /* 棒・糸でつないだ物体が、面と弾性的にぶつかったとき：速さをそろって少しだけ直し、力学的エネルギーを保つ（衝突がコマの途中で起きるためのずれ） */
  if (s._elk && !s._elk.some(o => o._K0 === undefined || o.held || o._mvc)) {
    let K1 = 0, Kt = 0; for (const o of s._elk) { K1 += labKE(o); Kt += o._K0 + o._U0 - labU(o, p) + 0.5 * ((o._fo0x + o.fox) * (o.x - o._xs) + (o._fo0y + o.foy) * (o.y - o._ys)); }
    if (K1 > 1e-6 && Kt > 0 && Math.abs(Kt - K1) < 0.1 * K1) { const f = Math.sqrt(Kt / K1); for (const o of s._elk) { o.vx *= f; o.vy *= f; o._vmx *= f; o._vmy *= f; if (labRot(o)) o.w *= f; } }
  }
  /* 物体どうしの弾性的な衝突のまとまり：運動量を変えずに（動かない物体が入っていれば、まとめて）力学的エネルギーをそろえ直す */
  if (s._elg) {
    const seen = new Set();
    for (const g2 of s._elg) {
      const bs = g2.bodies.filter(o => !seen.has(o)); if (!bs.length) continue; bs.forEach(o => seen.add(o));
      /* 固定点にまっすぐつないだ糸・棒（ふり子）は仕事をしないので、そのままでよい。ばね・物体どうしの糸・滑車ごしの糸があるときは直さない */
      const linkOK = l => l.type !== 'spring' && !(l.via && l.via.length) && (l.a.kind !== 'body' || l.b.kind !== 'body');
      if (bs.some(o => o._mvc || o._belt || o.held || o.soft || s.links.some(l => ((l.a.kind === 'body' && l.a.id === o.id) || (l.b.kind === 'body' && l.b.id === o.id)) && !linkOK(l)))) continue;
      let K1 = 0, Kt = 0, M = 0, Px = 0, Py = 0;
      for (const o of bs) { K1 += labKE(o); Kt += o._K0 + o._U0 - labU(o, p) + 0.5 * ((o._fo0x + o.fox) * (o.x - o._xs) + (o._fo0y + o.foy) * (o.y - o._ys)) - (o._fric || 0); M += o.m; Px += o.m * o.vx; Py += o.m * o.vy; }
      /* 面（床など）にも触れている物体があれば、運動量は保たれないので、止まった枠でそろえる */
      const fx0 = g2.fixed || bs.some(o => Math.hypot(o._jNx, o._jNy) > 1e-12), vcx = fx0 ? 0 : Px / M, vcy = fx0 ? 0 : Py / M, Kc = 0.5 * M * (vcx * vcx + vcy * vcy), Kr = K1 - Kc;
      /* 静かに積み重なっているだけ（ほとんど動いていない）なら直さない */
      if (K1 < 0.02 * M && !g2.imp) continue;
      if (Kr > 1e-9 && Kt - Kc > 0 && (Math.abs(Kt - K1) < 0.2 * K1 + 0.005 || (K1 > 0.2 * Kt && K1 < 1.2 * Kt))) {
        const f = Math.sqrt((Kt - Kc) / Kr);
        for (const o of bs) { const dx = o._vmx - o.vx, dy = o._vmy - o.vy; o.vx = vcx + f * (o.vx - vcx); o.vy = vcy + f * (o.vy - vcy); o._vmx = o.vx + dx; o._vmy = o.vy + dy; if (labRot(o)) o.w *= f; }
      }
    }
    s._elg = null;
  }
  /* ピンでつないだ物体のまとまりが、何にも触れず、ばね・糸もつながっていないときは、力学的エネルギーが保たれるように速さを直す（ピンの計算での目減りを防ぐ） */
  /* 鎖（玉を糸でつないだもの）も、同じように一つのまとまりとして直す（糸がぴんと張るときの熱は、別に数える） */
  const seeds = []; if (s.joints) for (const j of s.joints) { const A = labPos(s, j.a); if (A) seeds.push(A); }
  if (!s._diss2) for (const b of bodies) if (b.chain) seeds.push(b);
  if (seeds.length) {
    const done = new Set();
    for (const A of seeds) {
      if (!A || A.fixed || done.has(A.id)) continue;
      /* ピンのまとまりに、伸びない糸・軽い棒でつながった物体も加える（内側の張力は、全体としては仕事をしない） */
      const grp = labJGroup(s, A).slice(), gid = new Set(grp.map(o => o.id));
      for (let k = 0; k < grp.length; k++) for (const l of s.links) {
        if (l.type === 'spring' || (l.via && l.via.length)) continue;
        const ends = [l.a, l.b];
        for (let e = 0; e < 2; e++) if (ends[e].kind === 'body' && ends[e].id === grp[k].id && ends[1 - e].kind === 'body' && !gid.has(ends[1 - e].id)) {
          const o = s.bodies.find(q => q.id === ends[1 - e].id); if (!o || o.fixed) continue;
          for (const q of labJGroup(s, o)) if (!gid.has(q.id)) { gid.add(q.id); grp.push(q); }
        }
      }
      for (const o of grp) done.add(o.id);
      /* 面に触れていても、すべらずに転がっているだけ（摩擦熱もぶつかりもない）なら、面の力は仕事をしないので直してよい */
      if (grp.some(o => o._hit || o._belt || o.held || o._stuck || o._mvc || o._K0 === undefined || (o._kin && !Object.keys(o.contact || {}).length))) continue;
      if (grp.some(o => Object.keys(o.contact || {}).length) && (s._diss2 || grp.some(o => o._slid || o._fric > 0 || o.wet))) continue;
      /* たるんでいる糸は力をおよぼさないので、つながっていてもよい */
      const touch = l => grp.some(o => (l.a.kind === 'body' && l.a.id === o.id) || (l.b.kind === 'body' && l.b.id === o.id));
      const inner = l => l.type !== 'spring' && !(l.via && l.via.length) && [l.a, l.b].every(e => (e.kind === 'body' && gid.has(e.id)) || e.kind === 'anchor');
      if (s.links.some(l => touch(l) && !inner(l) && !(l.type === 'string' && !(Math.abs(l._j || 0) > 0) && !(Math.abs(l._jp || 0) > 0)))) continue;
      let K0 = 0, K1 = 0, dU = 0, W = 0;
      for (const o of grp) { K0 += o._K0; K1 += labKE(o); dU += labU(o, p) - o._U0; W += 0.5 * ((o._fo0x + o.fox) * (o.x - o._xs) + (o._fo0y + o.foy) * (o.y - o._ys)); }
      const Kt = K0 - dU + W;
      if (K1 > 1e-6 && Kt > 0 && Math.abs(Kt - K1) < 0.05 * K1 + 0.002) { const f = Math.sqrt(Kt / K1); for (const o of grp) { o.vx *= f; o.vy *= f; o._vmx *= f; o._vmy *= f; if (labRot(o)) o.w *= f; } }
    }
  }
  /* 動く台の上をすべっている間は、物体と台の運動エネルギーの和が合うように、重心から見た速度をそろえて直す（運動量は変えない） */
  for (const c of s.curves) {
    if (!c.mvM || (c.mvFall && !c._onFloor) || cartRot(c)) continue;
    const on = bodies.filter(b => b._mvc && b.contact && b.contact[c.id]);
    if (on.length !== 1) continue;
    const b = on[0]; if (b._hit || Object.keys(b.contact).some(k => k !== c.id && k !== 'floor') || b.fixed || b.held) continue;
    const m = b.m, M = c.mvM, V = c.mvV || 0, Vg = (m * b.vx + M * V) / (m + M);
    const W = 0.5 * ((b._fo0x + b.fox) * (b.x - b._xs) + (b._fo0y + b.foy) * (b.y - b._ys));
    const Kt = b._K0 + (c._Kp0 || 0) + b._U0 - labU(b, p) + W - 0.5 * (m + M) * Vg * Vg;
    const K1 = 0.5 * m * ((b.vx - Vg) ** 2 + b.vy ** 2) + 0.5 * M * (V - Vg) ** 2;
    if (K1 > 1e-6 && Kt > 0 && Math.abs(Kt - K1) < 0.05 * K1 + 0.002) {
      const f = Math.sqrt(Kt / K1);
      b.vx = Vg + (b.vx - Vg) * f; b.vy *= f; c.mvV = Vg + (V - Vg) * f; b._vmx = b.vx; b._vmy = b.vy;
    }
  }
  for (const b of bodies) { b._vex = b.vx; b._vey = b.vy; }
  for (const rl of s.rails) {
    const th = rl.ang * DEG, along = -g * Math.sin(th);
    /* du/dt ＝ (重力の斜面方向の成分) − (B²w²/mR) u を、このコマの間は厳密に解く。失われた力学的エネルギーがそのまま抵抗の熱（ジュール熱） */
    const kk = Bz * Bz * rl.w * rl.w / (rl.m * rl.R), E0 = 0.5 * rl.m * rl.u * rl.u - rl.m * along * rl.s;
    if (kk > 1e-9) { const ue = along / kk, ex = Math.exp(-kk * dt); rl.s += ue * dt + (rl.u - ue) * (1 - ex) / kk; rl.u = ue + (rl.u - ue) * ex; }
    else { rl.s += rl.u * dt + 0.5 * along * dt * dt; rl.u += along * dt; }
    rl.emf = Bz * rl.w * rl.u; rl.I = rl.emf / rl.R;
    s.heat += Math.max(0, E0 - (0.5 * rl.m * rl.u * rl.u - rl.m * along * rl.s));
    /* 端の止め具に当たったら止まる：失われた力学的エネルギー（めりこんだ分の位置エネルギーもふくめて）は熱 */
    const Em = () => 0.5 * rl.m * rl.u * rl.u - rl.m * along * rl.s;
    if (rl.s <= 0.15) { const e0 = Em(); rl.s = 0.15; rl.u = Math.max(0, rl.u); s.heat = Math.max(0, s.heat + e0 - Em()); }
    if (rl.s >= rl.len - 0.1) { const e0 = Em(); rl.s = rl.len - 0.1; rl.u = Math.min(0, rl.u); s.heat = Math.max(0, s.heat + e0 - Em()); }
  }
  labWaterStep(s, p, dt);
  s._trailT = (s._trailT || 0) + dt;
  if (s._trailT > 0.03) {
    s._trailT = 0;
    for (const b of bodies) if (b.tr && !b.fixed) { b.trail.push([b.x, b.y]); if (b.trail.length > 900) b.trail.shift(); }
    if (p.com) { const c = labCOM(s); if (c) { (s.comTr || (s.comTr = [])).push([c.x, c.y]); if (s.comTr.length > 900) s.comTr.shift(); } }
  }
  /* 拘束の力（垂直抗力・摩擦力・物体どうし・張力）＝ 力積 ÷ Δt。
     1 ステップごとの値はゆれるので、直前の短い時間（LAB_FWIN 秒）の平均にする。
     指数でならすと遅れが残り、ばねの力などと足した合力が ma と合わなくなる（止まっているのに合力が出る、
     すべり出した瞬間に摩擦力がすぐ変わらない）ので、遅れの小さい「区間の平均」を使う */
  const K = Math.max(1, Math.round(LAB_FWIN / dt)), inv = 1 / dt;
  for (const b of bodies) {
    if (b.fixed || b.held) { b.FNx = b.FNy = b.FFx = b.FFy = b.FCx = b.FCy = 0; b._fh = null; b._ax = undefined; continue; }
    const h = b._fh && b._fh.K === K ? b._fh : (b._fh = { K, i: 0, n: 0, a: new Float64Array(6 * K), sum: new Float64Array(6), v: new Float64Array(2 * (K + 2)), vi: 0, vn: 0 });
    /* 同じ区間の平均の加速度（合力 ＝ 質量 × 加速度 にそろえるため）。速度の値は計算の都合で半ステップずれるので、
       位置の変化から求める：区間の最後と最初の「1 ステップの移動 ÷ Δt」の差 ÷ 区間の時間 */
    const Q = K + 2; h.v[h.vi * 2] = b.x; h.v[h.vi * 2 + 1] = b.y; h.vn = Math.min(Q, h.vn + 1);
    if (h.vn >= 3) { const at = j => ((h.vi - j) % Q + Q) % Q * 2, P0 = at(0), P1 = at(1), Pa = at(h.vn - 2), Pb = at(h.vn - 1), T = (h.vn - 2) * dt * dt;
      b._vp = [(h.v[P0] - h.v[P1]) / dt, (h.v[P0 + 1] - h.v[P1 + 1]) / dt];
      b._ax = ((h.v[P0] - h.v[P1]) - (h.v[Pa] - h.v[Pb])) / T; b._ay = ((h.v[P0 + 1] - h.v[P1 + 1]) - (h.v[Pa + 1] - h.v[Pb + 1])) / T; } else b._ax = undefined;
    h.vi = (h.vi + 1) % Q;
    const o = h.i * 6, cur = [b._jNx, b._jNy, b._jFx, b._jFy, b._jCx, b._jCy];
    for (let j = 0; j < 6; j++) { h.sum[j] += cur[j] - h.a[o + j]; h.a[o + j] = cur[j]; }
    h.i = (h.i + 1) % K; h.n = Math.min(K, h.n + 1);
    const w = inv / h.n;
    b.FNx = h.sum[0] * w; b.FNy = h.sum[1] * w; b.FFx = h.sum[2] * w; b.FFy = h.sum[3] * w; b.FCx = h.sum[4] * w; b.FCy = h.sum[5] * w;
  }
  for (const l of s.links) if (l.type !== 'spring') {
    const h = l._fh && l._fh.K === K ? l._fh : (l._fh = { K, i: 0, n: 0, a: new Float64Array(K), sum: 0 });
    const j = l._j || 0; h.sum += j - h.a[h.i]; h.a[h.i] = j; h.i = (h.i + 1) % K; h.n = Math.min(K, h.n + 1);
    l.T = h.sum * inv / h.n; l._jp = j;
  }
}

/* ----- 糸と滑車 -----
   糸の通り道：端 A → 滑車 1 → 滑車 2 → … → 端 B。
   それぞれの滑車について、糸が曲がる内側に滑車の中心がくるように巻きつける向きを決め、
   となり合う 2 つの円（端は半径 0）に接する線分と、滑車に巻きついた弧で長さを求める。
   長さを端や動滑車の中心で微分すると、端では「糸の向き」、動滑車では「入る向き − 出る向き」になる。 */
const LAB_MOUNT = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] };
function labStringPath(s, l) {
  const A = labPos(s, l.a), B = labPos(s, l.b);
  if (!A || !B) return null;
  const N = [{ x: A.x, y: A.y, r: 0, rho: 0, o: A, mov: l.a.kind === 'body' }];
  for (const v of l.via || []) { const o = labPos(s, v); if (!o) return null; N.push({ x: o.x, y: o.y, r: o.r, rho: 0, o, mov: v.kind === 'body' }); }
  N.push({ x: B.x, y: B.y, r: 0, rho: 0, o: B, mov: l.b.kind === 'body' });
  const n = N.length;
  for (let i = 1; i < n - 1; i++) {
    const P = N[i], Q0 = N[i - 1], Q1 = N[i + 1];
    const cr = (P.x - Q0.x) * (Q1.y - P.y) - (P.y - Q0.y) * (Q1.x - P.x);
    P.sg = cr <= 0 ? 1 : -1;            // 1：右に曲がる（時計回りに巻く）
    P.rho = P.r * P.sg;
  }
  const S = [];
  let len = 0;
  for (let i = 0; i < n - 1; i++) {
    const P = N[i], Q = N[i + 1];
    const dx = Q.x - P.x, dy = Q.y - P.y, D = Math.hypot(dx, dy) || 1e-9, dl = Q.rho - P.rho;
    const th = Math.atan2(dy, dx) + Math.asin(clamp(dl / D, -1, 1));
    const tx = Math.cos(th), ty = Math.sin(th);
    const L = Math.sqrt(Math.max(0, D * D - dl * dl));
    S.push({ x1: P.x - P.rho * ty, y1: P.y + P.rho * tx, x2: Q.x - Q.rho * ty, y2: Q.y + Q.rho * tx, tx, ty, L });
    len += L;
  }
  const arcs = [];
  for (let i = 1; i < n - 1; i++) {
    const P = N[i], a = S[i - 1], b = S[i];
    const turn = Math.atan2(a.tx * b.ty - a.ty * b.tx, a.tx * b.tx + a.ty * b.ty);
    let sw = P.sg > 0 ? -turn : turn;
    if (sw < -Math.PI / 2) sw += 2 * Math.PI; else if (sw < 0) sw = 0;
    len += P.r * sw;
    arcs.push({ cx: P.x, cy: P.y, r: P.r, a0: Math.atan2(a.y2 - P.y, a.x2 - P.x), sw, sg: P.sg });
  }
  /* 長さの勾配（動ける物体だけ） */
  const G = [];
  const add = (o, gx, gy) => { const e = G.find(q => q.o === o); if (e) { e.gx += gx; e.gy += gy; } else G.push({ o, gx, gy }); };
  if (N[0].mov) add(N[0].o, -S[0].tx, -S[0].ty);
  for (let i = 1; i < n - 1; i++) if (N[i].mov) add(N[i].o, S[i - 1].tx - S[i].tx, S[i - 1].ty - S[i].ty);
  if (N[n - 1].mov) add(N[n - 1].o, S[n - 2].tx, S[n - 2].ty);
  return { N, S, arcs, len, G };
}
function labLinkLen(s, l) {
  if (l.type === 'string') { const P = labStringPath(s, l); return P ? P.len : 0; }
  const A = labPos(s, l.a), B = labPos(s, l.b);
  return A && B ? Math.hypot(B.x - A.x, B.y - A.y) : 0;
}
/* 滑車にかけた糸の端の物体は、滑車に行き当たったら、それ以上は引きこまれない（糸を縮めすぎたり、速く回したりしたとき、
   行き場をなくした計算でエネルギーが際限なく増えるのを防ぐ）。糸とは逆向きの、押し返すだけの条件として解く */
function labPulleyStop(s, l) {
  const P = labStringPath(s, l); if (!P) return 0; const n = P.N.length; let w = 0;
  for (const [i, k, q, sg] of [[0, 1, 0, 1], [n - 1, n - 2, n - 2, -1]]) {
    const B = P.N[i], H = P.N[k], S = P.S[q]; if (!B.mov || !H.r) continue;
    const Lm = 0.5 * B.o.r, C = Lm - S.L; if (C <= 0) continue;
    const e = labEff(s, B.o); if (!e) continue; const eh = H.mov ? labEff(s, H.o) : null;
    const g = (S.t || [S.tx, S.ty]).map(v => v * sg), h = g.map(v => -v), W = e.k(g) + (eh ? eh.k(h) : 0); if (W < 1e-12) continue;   /* g：物体から滑車へ向かう向き */
    const lam = C / W; e.move(g, lam); if (eh) eh.move(h, lam);
    const v = e.vel(), u = eh ? eh.vel() : null; let vr = 0; for (let c = 0; c < g.length; c++) vr += g[c] * (v[c] - (u ? u[c] : 0));
    if (vr > 0) { const j = vr / W; e.imp(g, j); if (eh) eh.imp(h, j); if (vr > 0.02) { s._jerk = true; s._diss2 = true; } }
    w = Math.max(w, C, vr > 0 ? vr * (s._dt || 0) : 0);
  }
  return w;
}
/* 滑車にかけた糸の、いまの配置で縮められるいちばん短い長さ（両端の物体が滑車に行き当たる所まで） */
function labStringMin(s, l) {
  const P = l.type === 'string' && l.via && l.via.length ? labStringPath(s, l) : null; if (!P) return 0.1;
  const n = P.N.length; let m = P.len; for (const [i, k, q] of [[0, 1, 0], [n - 1, n - 2, n - 2]]) if (P.N[i].mov && P.N[k].r && !P.N[i].o.fixed) m -= Math.max(0, P.S[q].L - 0.5 * P.N[i].o.r);
  return clamp(Math.ceil(m * 20 + 0.2) / 20, 0.1, Math.max(0.1, Math.floor(P.len * 20) / 20));
}
/* どうしても長さを合わせられない糸（長さが短すぎるなど）は、物体をこのコマの初めの位置で止める */
function labJamStop(s) {
  for (const l of s.links) {
    if (l.type !== 'string' || !(l.via && l.via.length)) continue;
    const P = labStringPath(s, l); if (!P || P.len - l.L0 < 0.005) continue;
    /* 糸・棒・ピンでつながっている物体も、いっしょに止める（片方だけ止めると、つなぎ目で引き合い続ける） */
    const S = new Set(P.N.filter(N => N.mov).map(N => N.o)), ends = q => [q.a, q.b].concat(q.via || []).filter(v => v && v.kind === 'body').map(v => labPos(s, v)).filter(Boolean);
    for (let go = true; go;) { go = false; for (const q of s.links.concat(s.joints || [])) { const E = q.type === 'spring' ? [] : ends(q); if (E.some(o => S.has(o))) for (const o of E) if (!S.has(o)) { S.add(o); go = true; } } }
    for (const b of S) { if (b._xs === undefined || b.fixed || b.held || b.att) continue; b.x = b._xs; b.y = b._ys; b.vx = b.vy = 0; s._jerk = true; s._diss2 = true; }
  }
}
/* 糸：長さ ≦ L0。張っていれば、のびた分をもどし、のびる向きの速さを消す */
function labSolveString(s, l) {
  const P = labStringPath(s, l); if (!P) return 0;
  const C = P.len - l.L0; if (C <= 0) return 0;
  let W = 0; const E = [];
  for (const q of P.G) { const e = labEff(s, q.o); if (!e) continue; const g = [q.gx, q.gy]; E.push([e, g]); W += e.k(g); }
  if (W < 1e-12) return 0;
  const lam = C / W;
  for (const [e, g] of E) e.move(g, lam);
  let ld = 0;
  for (const [e, g] of E) { const v = e.vel(); ld += g[0] * v[0] + g[1] * v[1]; }
  if (ld <= 0) return C;
  const jn = ld / W;
  l._tautNow = true; if (l._sl && ld > 0.02) s._jerk = true; if (ld > 0.3 || (l._sl && ld > 0.02)) s._diss2 = true;
  /* ぴんと張った瞬間に失われる運動エネルギーは熱として数える */
  for (const [e, g] of E) e.imp(g, jn);
  l._j += jn;
  return Math.max(C, ld * (s._dt || 0));
}
/* 重心と運動量（固定していない物体全体） */
function labCOM(s) {
  let M = 0, x = 0, y = 0, px = 0, py = 0;
  for (const b of s.bodies) if (!b.fixed) { M += b.m; x += b.m * b.x; y += b.m * b.y; px += b.m * labVx(b); py += b.m * labVy(b); }
  for (const c of s.curves) if (c.mvM) { const P = c.pts, rc = cartCom(c), cx = rc ? rc[0] : (Math.min(...P.map(q => q[0])) + Math.max(...P.map(q => q[0]))) / 2, cy = rc ? rc[1] : Math.min(...P.map(q => q[1])); M += c.mvM; x += c.mvM * cx; y += c.mvM * cy; px += c.mvM * (c.mvV || 0); py += c.mvM * (c.mvVy || 0); }
  return M > 0 ? { x: x / M, y: y / M, vx: px / M, vy: py / M, M, px, py } : null;
}
function labMomentum(s) { const c = labCOM(s); return c ? { px: c.px, py: c.py } : { px: 0, py: 0 }; }
/* 表示する速度（そのあと速度を書きかえていなければ、拘束を満たした時点の値） */
const labVx = b => (b._vex === b.vx && b._vey === b.vy ? b._vmx : b.vx);
const labVy = b => (b._vex === b.vx && b._vey === b.vy ? b._vmy : b.vy);

/* ----- はたらく力の一覧（選んだ物体の力の図示に使う） -----
   at：力の作用点（なければ物体の中心）。重力は中心から、垂直抗力・摩擦力は接している点から、
   張力・弾性力は糸やばねが物体から出ていく点から描く。 */
const LAB_FWIN = 1 / 60;
const LAB_FORCE = { g: ['重力', 'q-force'], N: ['垂直抗力', 'q-acc'], f: ['摩擦力', 'q-heat'], T: ['張力', 'q-mom'], k: ['弾性力', 'q-spring'], e: ['静電気力', 'q-mag'], B: ['ローレンツ力', 'q-mag'], air: ['空気抵抗', 'ink-2'], cf: ['遠心力', 'q-pos'], buoy: ['浮力', 'q-vel'], wd: ['水の抵抗', 'ink-2'], C: ['物体から受ける力', 'ink-2'] };
function labForceList(s, p, b) {
  if (b._agg) return b._agg;
  const L = [], m = b.m, out = (u, d) => [b.x + u * b.r, b.y + d * b.r];
  if (p.g) L.push({ k: 'g', fx: 0, fy: -m * p.g });
  if (p.om && Math.abs(b.x - p.oax) > 1e-6) L.push({ k: 'cf', fx: m * p.om * p.om * (b.x - p.oax), fy: 0 });
  if (b.q) {
    const q = b.q * 1e-6;
    const ZE = labZE(s, b.x, b.y, s.t || 0), SE = s.segs.some(sg => sg.sig) ? (LAB_QSEGS = s.segs.filter(sg => sg.sig), labSegQE(b.x, b.y, b.r)) : [0, 0];
    let ex = q * (p.Ex + ZE[0] + SE[0]), ey = q * (p.Ey + ZE[1] + SE[1]);
    for (const o of s.bodies) {
      if (o === b || !o.q) continue;
      const dx = b.x - o.x, dy = b.y - o.y, d = Math.max(Math.hypot(dx, dy), b.r + o.r), f = KC * q * o.q * 1e-6 / (d * d);
      ex += f * dx / d; ey += f * dy / d;
    }
    if (Math.hypot(ex, ey) > 0) L.push({ k: 'e', fx: ex, fy: ey });
    const Bt = p.Bz + labZB(s, b.x, b.y);
    if (Bt) L.push({ k: 'B', fx: q * b.vy * Bt, fy: -q * b.vx * Bt });
  }
  if (p.k || p.ra) { const v = Math.hypot(b.vx, b.vy), c = (p.k || 0) + (p.ra && v > 1e-9 ? 0.5 * p.ra * labCdA(b, b.vx / v, b.vy / v) * v : 0); if (c) L.push({ k: 'air', fx: -c * b.vx, fy: -c * b.vy }); }
  if (s.tanks.length && !b.fixed && !b.held) {
    const w = labWater(s, p, b);
    if (w) { if (w.by > 0) L.push({ k: 'buoy', fx: 0, fy: w.by, at: w.tq !== undefined ? [w.bx, w.byy] : undefined }); if (w.c * Math.hypot(b.vx - w.ux, b.vy - w.uy) > 1e-4) L.push({ k: 'wd', name: p.liq === 'simple' ? '水の抵抗' : '流れ・抵抗', fx: -w.c * (b.vx - w.ux), fy: -w.c * (b.vy - w.uy) }); }
  }
  for (const l of s.links) {
    const isA = l.a.kind === 'body' && l.a.id === b.id, isB = l.b.kind === 'body' && l.b.id === b.id;
    const vi = l.via ? l.via.findIndex(v => v.kind === 'body' && v.id === b.id) : -1;
    if (!isA && !isB && vi < 0) continue;
    if (l.type === 'string') {
      const P = labStringPath(s, l), T = l.T || 0; if (!P || T <= 0) continue;
      if (isA) { const q = P.S[0]; L.push({ k: 'T', fx: T * q.tx, fy: T * q.ty, at: out(q.tx, q.ty) }); }
      if (isB) { const q = P.S[P.S.length - 1]; L.push({ k: 'T', fx: -T * q.tx, fy: -T * q.ty, at: out(-q.tx, -q.ty) }); }
      if (vi >= 0) {
        const a = P.S[vi], c = P.S[vi + 1];
        L.push({ k: 'T', fx: -T * a.tx, fy: -T * a.ty, at: [a.x2, a.y2] }, { k: 'T', fx: T * c.tx, fy: T * c.ty, at: [c.x1, c.y1] });
      }
      continue;
    }
    const A = labPos(s, l.a), B = labPos(s, l.b); if (!A || !B) continue;
    const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1e-9, ux = dx / d, uy = dy / d;
    const sgn = isA ? 1 : -1;            // A は B のほうへ（ux, uy）引かれる
    if (l.type === 'spring') {
      const vA = l.a.kind === 'body' ? A : { vx: 0, vy: 0 }, vB = l.b.kind === 'body' ? B : { vx: 0, vy: 0 };
      const f = l.k * (d - l.L0) + l.c * ((vB.vx - vA.vx) * ux + (vB.vy - vA.vy) * uy);
      L.push({ k: 'k', fx: sgn * f * ux, fy: sgn * f * uy, at: out(sgn * ux, sgn * uy) });
    } else {
      const T = l.T || 0;
      if (Math.abs(T) > 1e-9) L.push({ k: 'T', name: T >= 0 ? '棒が引く力' : '棒が押す力', fx: sgn * T * ux, fy: sgn * T * uy, at: out(sgn * ux, sgn * uy) });
    }
  }
  const N = Math.hypot(b.FNx, b.FNy), thr = 2e-3 * Math.max(m * (p.g || 0), 1e-4);
  const cp = N > 0 ? out(-b.FNx / N, -b.FNy / N) : null;
  if (N > thr) L.push({ k: 'N', fx: b.FNx, fy: b.FNy, at: cp });
  if (Math.hypot(b.FFx, b.FFy) > thr && cp) L.push({ k: 'f', fx: b.FFx, fy: b.FFy, at: cp });
  const Cc = Math.hypot(b.FCx, b.FCy);
  if (Cc > thr) L.push({ k: 'C', fx: b.FCx, fy: b.FCy, at: out(-b.FCx / Cc, -b.FCy / Cc) });
  /* 垂直抗力・摩擦力は短い区間の平均なので、その間に変わる力（手で動かしているばねなど）とは少しずれる。
     面に乗っているだけの物体では、合力が「質量 × 同じ区間の平均の加速度」になるよう、ずれの分を垂直抗力と摩擦力に入れる
     （止まっている物体の合力は 0、摩擦力は弾性力とちょうどつりあう）。ほかの物体や関節とつながる物体は、そのまま */
  if (b._ax !== undefined && N > thr && Cc <= thr && !b.soft && !b.chain && !b.fixed && !b.held && !labInJoint(s, b)) {
    const s0 = labSum(L), rx = m * b._ax - s0.fx, ry = m * b._ay - s0.fy, nx = b.FNx / N, ny = b.FNy / N, rn = rx * nx + ry * ny, tx = rx - rn * nx, ty = ry - rn * ny;
    const iN = L.findIndex(f => f.k === 'N'); L[iN] = Object.assign({}, L[iN], { fx: L[iN].fx + rn * nx, fy: L[iN].fy + rn * ny });
    const iF = L.findIndex(f => f.k === 'f');
    /* すべっているとき（動摩擦）は摩擦力は μ'N で決まっているので、ずれは入れない。止まっているとき（静止摩擦）だけ */
    const vp = b._vp || [0, 0], vn = vp[0] * nx + vp[1] * ny;
    if (Math.hypot(vp[0] - vn * nx, vp[1] - vn * ny) > 1e-3) { /* 何もしない */ }
    else if (iF >= 0) L[iF] = Object.assign({}, L[iF], { fx: L[iF].fx + tx, fy: L[iF].fy + ty });
    else if ((b.mu || 0) > 0 && Math.hypot(tx, ty) > thr) L.push({ k: 'f', fx: tx, fy: ty, at: cp });
  }
  return L;
}
function labSum(L) { let fx = 0, fy = 0; for (const f of L) { fx += f.fx; fy += f.fy; } return { fx, fy }; }
/* 止まっているとき：写しの世界を少しだけ動かして、垂直抗力・摩擦力・張力の平均を求める */
function labPreroll(s, p) {
  const w = labWorld(); labFill(w, labToJSON(s, p).world); w._fast = true;
  if (w.bodies.length !== s.bodies.length || w.links.length !== s.links.length) return;
  w.bodies.forEach((b, i) => { const o = s.bodies[i]; b.surf = o.surf; b.wet = o.wet; b.ufx = o.ufx; b.ufy = o.ufy; });
  const dt = 1 / 480, n0 = 8, n1 = 40, acc = w.bodies.map(() => [0, 0, 0, 0, 0, 0]), lac = w.links.map(() => 0);
  const q = Object.assign({}, p, { strobe: 0, com: false });
  let v0 = null;
  for (let k = 0; k < n1; k++) {
    labStep(w, q, dt);
    if (k === n0 - 2) v0 = w.bodies.map(b => [b.x, b.y]); if (k === n0 - 1) v0 = w.bodies.map((b, i) => [(b.x - v0[i][0]) / dt, (b.y - v0[i][1]) / dt]);
    if (k === n1 - 2) w._pp = w.bodies.map(b => [b.x, b.y]);
    if (k < n0) continue;
    w.bodies.forEach((b, i) => { const a = acc[i]; a[0] += b._jNx; a[1] += b._jNy; a[2] += b._jFx; a[3] += b._jFy; a[4] += b._jCx; a[5] += b._jCy; });
    w.links.forEach((l, i) => { lac[i] += l._j || 0; });
  }
  const k = 1 / ((n1 - n0) * dt);
  s.bodies.forEach((b, i) => {
    const a = acc[i];
    if (b.fixed || b.held) { labFZero(b); return; }
    b.FNx = a[0] * k; b.FNy = a[1] * k; b.FFx = a[2] * k; b.FFy = a[3] * k; b.FCx = a[4] * k; b.FCy = a[5] * k;
    b._fh = null; { const W = w.bodies[i], vx = (W.x - w._pp[i][0]) / dt, vy = (W.y - w._pp[i][1]) / dt; b._ax = (vx - v0[i][0]) * k; b._ay = (vy - v0[i][1]) * k; b._vp = [vx, vy]; }
    if (b.shape === 'box' && !b.rigid) b.ang = w.bodies[i].ang;
  });
  s.links.forEach((l, i) => { if (l.type !== 'spring') l.T = lac[i] * k; });
}
/* エネルギーの表示の小数の桁：はじめ（t = 0）の全エネルギーを 4 けたで表すときの桁に、すべてのエネルギーをそろえる */
function labEDig(s, p) {
  if (!(s.t > 0) || s._eRef === undefined) { const E = labEnergy(s, p); s._eRef = Math.max(Math.abs(E.tot), Math.abs(E.K) + Math.abs(E.Ug) + Math.abs(E.Us) + Math.abs(E.Ue)); }
  const r = s._eRef; return r > 1e-12 ? clamp(3 - Math.floor(Math.log10(r)), 0, 6) : 2;
}
function labEnergy(s, p) {
  let K = 0, Ug = 0, Us = 0, Ue = 0, Uc = 0;
  for (const c of s.curves) if (c.mvM) { K += 0.5 * c.mvM * ((c.mvV || 0) ** 2 + (c.mvVy || 0) ** 2) + (cartRot(c) ? 0.5 * cartRB(c).I * (c.mvW || 0) ** 2 : 0); if (c.mvFall) Ug += c.mvM * p.g * (c.mvDy || 0); }
  for (const b of s.bodies) {
    if (!b.fixed) { K += labKE(b); Ug += b.m * p.g * b.y; if (p.om) Uc -= 0.5 * b.m * p.om * p.om * (b.x - p.oax) ** 2; }
    if (b.q && !b.fixed) Ue += -b.q * 1e-6 * (p.Ex * b.x + p.Ey * b.y) + (s.segs.some(sg => sg.sig) ? (LAB_QSEGS = s.segs.filter(sg => sg.sig), b.q * 1e-6 * labSegQV(b.x, b.y, b.r)) : 0);
  }
  const qb = s.bodies.filter(b => b.q);
  for (let i = 0; i < qb.length; i++) for (let k = i + 1; k < qb.length; k++) {
    const a = qb[i], b = qb[k];
    const d = Math.max(Math.hypot(b.x - a.x, b.y - a.y), a.r + b.r);
    Ue += KC * a.q * 1e-6 * b.q * 1e-6 / d;
  }
  for (const l of s.links) if (l.type === 'spring') { const A = labPos(s, l.a), B = labPos(s, l.b); if (A && B) Us += 0.5 * l.k * sq(Math.hypot(B.x - A.x, B.y - A.y) - l.L0); }
  if (s.bodies.some(b => b.softR)) { const sv = s.bodies.map(b => [b.fox, b.foy]); Us += labSoftForces(s, 0); s.bodies.forEach((b, i) => { b.fox = sv[i][0]; b.foy = sv[i][1]; }); }
  for (const rl of s.rails) { K += 0.5 * rl.m * rl.u * rl.u; Ug += rl.m * p.g * (rl.y + rl.s * Math.sin(rl.ang * DEG)); }
  const Wb = s.wbelt || 0, Ww = s.wwater || 0, Wz = s.wzone || 0, Wp = s.wpump || 0;
  return { K, Ug, Us, Ue, Uc, Q: s.heat, Wb, Ww, Wz, Wp, tot: K + Ug + Us + Ue + Uc + s.heat - Wb - Ww - Wz - Wp };
}

