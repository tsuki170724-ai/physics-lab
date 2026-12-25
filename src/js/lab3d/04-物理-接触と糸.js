/* ===== 中空の殻（箱・球）：b.hollow ＝ 殻の厚み。中の物体は内側の面に当たる ===== */
const labHollowT = b => (b.hollow > 0 && b.shape !== 'wheel' && !b.tire ? Math.min(b.hollow, (b.shape === 'box' ? Math.min(labHX(b), labHY(b), labHZ(b)) : b.shape === 'cyl' ? Math.min(b.r, labCylH(b)) : b.r) * 0.95) : 0);
function labInHollow(H, X) {
  const t = labHollowT(H); if (!t) return false;
  if (H.shape === 'box') { const l = qrot(qinv(H.qt), X.x - H.x, X.y - H.y, X.z - H.z); return Math.abs(l[0]) < labHX(H) - t && Math.abs(l[1]) < labHY(H) - t && Math.abs(l[2]) < labHZ(H) - t; }
  if (H.shape === 'cyl') { const l = qrot(qinv(H.qt), X.x - H.x, X.y - H.y, X.z - H.z); return Math.hypot(l[0], l[1]) < H.r - t && Math.abs(l[2]) < labCylH(H) - t; }
  return Math.hypot(X.x - H.x, X.y - H.y, X.z - H.z) < H.r - t;
}
/* 殻 H の内側の面と中の物体 X。push(A, B, n, pen, P, key)：n は A → B */
function labHollowIn(H, X, push) {
  const t = labHollowT(H), pts = X.shape === 'box' || X.shape === 'cyl' ? boxCorners(X).map(c => [c[0], c[1], c[2], 0]) : [[X.x, X.y, X.z, X.r]];
  const go = (o, pen, P, key) => { if (pen <= 0) return; push(H, X, [-o[0], -o[1], -o[2]], pen, P, 'h' + key); };   // o：外向き（壁へ向かう向き）。X を内向きに押す
  pts.forEach(([x, y, z, rr], i) => {
    if (H.shape === 'box') {
      const l = qrot(qinv(H.qt), x - H.x, y - H.y, z - H.z), ih = [labHX(H) - t, labHY(H) - t, labHZ(H) - t];
      let best = null;
      for (let k = 0; k < 3; k++) for (const sg of [1, -1]) {
        const pen = sg * l[k] + rr - ih[k]; if (pen <= 0) continue;
        const ax = [0, 0, 0]; ax[k] = sg; const o = qrot(H.qt, ax[0], ax[1], ax[2]);
        if (rr > 0) go(o, pen, [x + o[0] * rr, y + o[1] * rr, z + o[2] * rr], `${i}${k}${sg}`);
        else if (!best || pen > best.pen) best = { o, pen, k, sg };
      }
      if (best) go(best.o, best.pen, [x, y, z], `${i}${best.k}${best.sg}`);
    } else if (H.shape === 'cyl') {
      const l = qrot(qinv(H.qt), x - H.x, y - H.y, z - H.z), Ri = H.r - t, hi = labCylH(H) - t, rho = Math.hypot(l[0], l[1]);
      const pr = rho + rr - Ri; if (pr > 0 && rho > 1e-9) { const o = qrot(H.qt, l[0] / rho, l[1] / rho, 0); go(o, pr, [x + o[0] * rr, y + o[1] * rr, z + o[2] * rr], `${i}r`); }
      for (const sg of [1, -1]) { const pz = sg * l[2] + rr - hi; if (pz > 0) { const o = qrot(H.qt, 0, 0, sg); go(o, pz, [x + o[0] * rr, y + o[1] * rr, z + o[2] * rr], `${i}z${sg}`); } }
    } else {
      const Ri = H.r - t, dx = x - H.x, dy = y - H.y, dz = z - H.z, d = Math.hypot(dx, dy, dz) || 1e-9, pen = d + rr - Ri;
      if (pen > 0) { const o = [dx / d, dy / d, dz / d]; go(o, pen, [H.x + o[0] * Ri, H.y + o[1] * Ri, H.z + o[2] * Ri], `${i}`); }
    }
  });
}
/* ===== ピン（回転軸）：2 つの物体を 1 点でつなぐ =====
   j ＝ { id, a: 物体, b: 物体か固定点, pa, pb：つなぐ点（それぞれの物体に固定した向きで測ったずれ）,
         ax, axb：回転軸（a・b に固定した向き。b が固定点なら世界の向き）, ball：どの向きにも回れる玉継ぎ手 }
   ふつうは「ちょうつがい」で、軸（はじめは作業面に垂直な z 軸）のまわりにだけ回れる（2D のピンと同じ動き） */
const labJ3V = p => [p && p[0] || 0, p && p[1] || 0, p && p[2] || 0];
const labJ3Rot = (o, ref) => ref.kind === 'body' && labRot(o);
function labJ3R(o, ref, p) { const v = labJ3V(p); return labJ3Rot(o, ref) ? qrot(o.qt, v[0], v[1], v[2]) : v; }
function labJ3Local(o, ref, x, y, z) { const d = [x - o.x, y - o.y, z - o.z]; return labJ3Rot(o, ref) ? qrot(qinv(o.qt), d[0], d[1], d[2]) : d; }
function labJPoint(s, j) { const A = labPos(s, j.a); if (!A) return null; const r = labJ3R(A, j.a, j.pa); return [A.x + r[0], A.y + r[1], A.z + r[2]]; }
function labJ3Inv(m) {
  const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C || 1e-12;
  return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det, B / det, (a * i - c * g) / det, -(a * f - c * d) / det, C / det, -(a * h - b * g) / det, (a * e - b * d) / det];
}
const labJ3Mul = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
/* 小さな回転 th（ベクトル）を向きにかける */
function labJ3Turn(o, th) { if (!th[0] && !th[1] && !th[2]) return; const d = qmul([th[0] / 2, th[1] / 2, th[2] / 2, 0], o.qt); o.qt = qnorm([o.qt[0] + d[0], o.qt[1] + d[1], o.qt[2] + d[2], o.qt[3] + d[3]]); }
function labSolveJoint(s, j, dt, velOnly) {
  const A = labPos(s, j.a), B = labPos(s, j.b); if (!A || !B) return 0;
  const la = j.a.kind === 'body' && !A.fixed && !A.held ? A : null, lb = j.b.kind === 'body' && !B.fixed && !B.held ? B : null;
  if (!la && !lb) return 0;
  const wa = la ? 1 / A.m : 0, wb = lb ? 1 / B.m : 0;
  const Kof = (ra, rb) => {
    const M = [];
    for (let k = 0; k < 3; k++) {
      const e = [0, 0, 0]; e[k] = 1; let c = [e[0] * (wa + wb), e[1] * (wa + wb), e[2] * (wa + wb)];
      if (la && labRot(la)) { const t = cross(labIinv(la, cross(ra, e)), ra); c = [c[0] + t[0], c[1] + t[1], c[2] + t[2]]; }
      if (lb && labRot(lb)) { const t = cross(labIinv(lb, cross(rb, e)), rb); c = [c[0] + t[0], c[1] + t[1], c[2] + t[2]]; }
      M[k] = c;
    }
    return labJ3Inv([M[0][0], M[1][0], M[2][0], M[0][1], M[1][1], M[2][1], M[0][2], M[1][2], M[2][2]]);
  };
  let ra = labJ3R(A, j.a, j.pa), rb = labJ3R(B, j.b, j.pb), err = 0;
  const hinge = !j.ball && ((la && labRot(la)) || (lb && labRot(lb)));
  const axes = () => {
    const a1 = labJ3V(j.ax || [0, 0, 1]), b1 = labJ3V(j.axb || [0, 0, 1]);
    return [labJ3Rot(A, j.a) ? qrot(A.qt, a1[0], a1[1], a1[2]) : a1, labJ3Rot(B, j.b) ? qrot(B.qt, b1[0], b1[1], b1[2]) : b1];
  };
  if (!velOnly) {
    /* 位置：つなぐ点を重ねる */
    const C = [B.x + rb[0] - A.x - ra[0], B.y + rb[1] - A.y - ra[1], B.z + rb[2] - A.z - ra[2]], L = labJ3Mul(Kof(ra, rb), C);
    if (la) { A.x += wa * L[0]; A.y += wa * L[1]; A.z += wa * L[2]; if (labRot(la)) labJ3Turn(A, labIinv(A, cross(ra, L))); }
    if (lb) { B.x -= wb * L[0]; B.y -= wb * L[1]; B.z -= wb * L[2]; if (labRot(lb)) labJ3Turn(B, labIinv(B, cross(rb, L)).map(v => -v)); }
    err = Math.hypot(C[0], C[1], C[2]);
    /* ちょうつがい：2 つの軸の向きをそろえる */
    if (hinge) {
      const [aA, aB] = axes(), e = cross(aA, aB), n = Math.hypot(e[0], e[1], e[2]);
      if (n > 1e-9) {
        const u = [e[0] / n, e[1] / n, e[2] / n], ka = la ? dot(u, labIinv(la, u)) : 0, kb = lb ? dot(u, labIinv(lb, u)) : 0;
        if (ka + kb > 0) { const lam = Math.asin(Math.min(1, n)) / (ka + kb); if (la) labJ3Turn(A, labIinv(A, u).map(v => v * lam)); if (lb) labJ3Turn(B, labIinv(B, u).map(v => -v * lam)); }
        err = Math.max(err, n * 0.1);
      }
    }
    ra = labJ3R(A, j.a, j.pa); rb = labJ3R(B, j.b, j.pb);
  }
  /* 速度：つなぐ点の速度をそろえる */
  const vA = ptVel(la, ra), vB = ptVel(lb, rb), vr = [vB[0] - vA[0], vB[1] - vA[1], vB[2] - vA[2]], J = labJ3Mul(Kof(ra, rb), vr);
  if (!velOnly && Math.hypot(vr[0], vr[1], vr[2]) > 0.05) s._diss = true;   /* つないだ点の速さが食いちがっていた（急に引かれた）：失われた分は熱 */
  applyImp(la, ra, J); applyImp(lb, rb, [-J[0], -J[1], -J[2]]);
  /* ちょうつがい：軸に垂直な向きの相対的な回転を止める */
  if (hinge) {
    const [aA] = axes(), t1 = Math.abs(aA[0]) < 0.9 ? cross(aA, [1, 0, 0]) : cross(aA, [0, 1, 0]), n1 = Math.hypot(t1[0], t1[1], t1[2]);
    const u1 = [t1[0] / n1, t1[1] / n1, t1[2] / n1], u2 = cross(aA, u1);
    for (const u of [u1, u2]) {
      const wA = la && labRot(la) ? la.wv : [0, 0, 0], wB = lb && labRot(lb) ? lb.wv : [0, 0, 0], wr = dot([wB[0] - wA[0], wB[1] - wA[1], wB[2] - wA[2]], u);
      const ka = la ? dot(u, labIinv(la, u)) : 0, kb = lb ? dot(u, labIinv(lb, u)) : 0; if (ka + kb <= 0) continue;
      const imp = wr / (ka + kb);
      if (la && labRot(la)) { const d = labIinv(la, u); la.wv[0] += d[0] * imp; la.wv[1] += d[1] * imp; la.wv[2] += d[2] * imp; }
      if (lb && labRot(lb)) { const d = labIinv(lb, u); lb.wv[0] -= d[0] * imp; lb.wv[1] -= d[1] * imp; lb.wv[2] -= d[2] * imp; }
    }
  }
  return Math.max(err, Math.hypot(vr[0], vr[1], vr[2]) * (dt || 0));
}
/* ピンでつながった物体どうし（と、鎖の玉とそれに糸でつながった物体）は、ぶつからない */
function labJoined(s, a, b) {
  const key = (s.joints || []).length * 100003 + s.links.length;
  if (!s._jset || s._jsetN !== key || s._jsetB !== s.bodies) {
    s._jset = new Map(); s._jsetN = key; s._jsetB = s.bodies;
    const one = (x, y) => { let m = s._jset.get(x); if (!m) s._jset.set(x, m = new Set()); m.add(y); }, add = (x, y) => { one(x, y); one(y, x); };
    for (const j of s.joints || []) if (j.b.kind === 'body') add(j.a.id, j.b.id);
    for (const l of s.links) if (l.a.kind === 'body' && l.b.kind === 'body') { const A = labPos(s, l.a), B = labPos(s, l.b); if ((A && A.chain) || (B && B.chain)) add(l.a.id, l.b.id); }
  }
  const m = s._jset.get(a.id); return !!m && m.has(b.id);
}
function labJGroup(s, b) {
  const out = [b], seen = new Set([b.id]);
  for (let i = 0; i < out.length; i++) for (const j of s.joints || []) {
    if (j.b.kind !== 'body') continue;
    const o = j.a.id === out[i].id ? j.b.id : j.b.id === out[i].id ? j.a.id : null;
    if (o && !seen.has(o)) { seen.add(o); const B = s.bodies.find(x => x.id === o); if (B && !B.fixed) out.push(B); }
  }
  return out;
}
/* 台車：箱と 4 つの車輪を、車軸（ちょうつがい）でつなぐ。車輪は剛体の球なので摩擦で転がる */
function labTrolley(s, x, y, z) {
  const wr = 0.12, hy = 0.1, hx = 0.4, ax = 0.28, dz = 0.13, yw = Math.max(wr, y - hy);
  const box = labBody(s, { x, y: yw + hy, z, m: 1, r: hy, asp: hx / hy, shape: 'box', rigid: true, e: 0, mu: 0.2, trolley: true });
  for (const sx of [-1, 1]) for (const sz of [1, -1]) {
    const wh = labBody(s, { x: x + sx * ax, y: yw, z: z + sz * dz, m: 0.1, r: wr, hl: wr * 0.35, shape: 'cyl', rigid: true, e: 0, mu: 0.6, twin: sz < 0 || undefined, tire: true });
    s.joints.push({ id: labId(s, 'j'), a: { kind: 'body', id: box.id }, b: { kind: 'body', id: wh.id }, pa: [sx * ax, -hy, sz * dz], pb: [0, 0, 0], ax: [0, 0, 1], axb: [0, 0, 1] });
  }
  s._jset = null; labTrolleyFit(s, box, false);
  { const ws = s.bodies.filter(o => o.tire && s.joints.some(j => j.a.id === box.id && j.b.id === o.id)), lo = Math.min(...ws.map(o => o.y - o.r)), d = (yw - wr) - lo; if (isFinite(d)) for (const o of labJGroup(s, box)) { o.y += d; labMarkInitial(o); } }
  return box;
}
/* 2D から来た台車（車輪が 2 つ）は、奥にもう 2 つ車輪をつけて 4 輪にする。車輪はタイヤの形の円柱にする */
function labTrolleyWiden(s) {
  const isWheel = (A, W) => W && (W.tire || (A && A.trolley && W.rigid && W.shape !== 'box'));
  for (const j of s.joints) { if (j.b.kind !== 'body') continue; const A = labPos(s, j.a), W = labPos(s, j.b); if (isWheel(A, W) && W.shape !== 'cyl') { W.shape = 'cyl'; W.tire = true; W.hl = W.hl > 0 ? W.hl : W.r * 0.35; W.rigid = true; } }
  if (s.bodies.some(b => b.twin)) { s._jset = null; return; }
  for (const j of s.joints.slice()) {
    if (j.b.kind !== 'body' || Math.abs(labJ3V(j.pa)[2]) > 1e-6) continue;
    const A = labPos(s, j.a), W = labPos(s, j.b); if (!A || !isWheel(A, W)) continue;
    const dz = labHZ(A) + labCylH(W) + 0.02, tw = labBody(s, Object.assign({}, W, { id: null, z: W.z - dz, z0: W.z - dz, twin: true, qt: W.qt.slice(), wv: W.wv.slice() }));
    W.z += dz; W.z0 = W.z; const pa = labJ3V(j.pa); j.pa = [pa[0], pa[1], dz]; j.ax = [0, 0, 1]; j.axb = [0, 0, 1]; delete j.ball;
    s.joints.push({ id: labId(s, 'j'), a: j.a, b: { kind: 'body', id: tw.id }, pa: [pa[0], pa[1], -dz], pb: [0, 0, 0], ax: [0, 0, 1], axb: [0, 0, 1] });
  }
  /* 車輪の位置を、車軸の位置（箱の向きと大きさ）にそろえる（はじめの状態のとき） */
  if (!s.t) for (const j of s.joints) { const A = labPos(s, j.a), W = j.b.kind === 'body' ? labPos(s, j.b) : null; if (!A || !A.trolley || !W || !W.tire) continue; const r = labJ3R(A, j.a, j.pa); W.x = A.x + r[0]; W.y = A.y + r[1]; W.z = A.z + r[2]; labMarkInitial(W); }
  s._jset = null;
}
/* 軽い棒 → 重さのある棒（細長い剛体の箱）。両端はピン（玉継ぎ手）で、もとの相手につなぐ */
function labRodToBody(s, l, M) {
  const A = labPos(s, l.a), B = labPos(s, l.b); if (!A || !B) return null;
  const d = Math.max(0.1, Math.hypot(B.x - A.x, B.y - A.y, B.z - A.z)), u = [(B.x - A.x) / d, (B.y - A.y) / d, (B.z - A.z) / d], hy = 0.03;
  const rb = labBody(s, { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, z: (A.z + B.z) / 2, m: M, r: hy, asp: d / 2 / hy, shape: 'box', rigid: true, e: 0, mu: 0.3, rod: true, qt: qFromTo([1, 0, 0], u) });
  s.links = s.links.filter(x => x !== l);
  for (const [ref, sx] of [[l.a, -1], [l.b, 1]]) s.joints.push({ id: labId(s, 'j'), a: { kind: 'body', id: rb.id }, b: ref, pa: [sx * d / 2, 0, 0], pb: [0, 0, 0], ball: true });
  s._jset = null; return rb;
}
/* 糸 → 重さのある糸（小さな玉を短い糸でつないだ鎖） */
function labStringToChain(s, l, M) {
  const A = labPos(s, l.a), B = labPos(s, l.b); if (!A || !B) return null;
  const L = l.L0, N = clamp(Math.round(L / 0.06), 8, 48), seg = L / (N + 1), rr = Math.min(0.03, seg * 0.5), tag = labId(s, 'c'), beads = [];
  for (let i = 1; i <= N; i++) { const f = i / (N + 1); beads.push(labBody(s, { x: A.x + (B.x - A.x) * f, y: A.y + (B.y - A.y) * f, z: A.z + (B.z - A.z) * f, m: M / N, r: rr, e: 0, mu: 0.3, chain: tag })); }
  s.links = s.links.filter(x => x !== l);
  const refs = [l.a, ...beads.map(b => ({ kind: 'body', id: b.id })), l.b];
  for (let i = 0; i < refs.length - 1; i++) s.links.push({ id: labId(s, 'l'), type: 'string', a: refs[i], b: refs[i + 1], k: 20, L0: seg, Lb: seg, c: 0 });
  s._jset = null; return beads[0];
}
const labInJoint = (s, b) => !!(s.joints && s.joints.length) && s.joints.some(j => j.a.id === b.id || (j.b.kind === 'body' && j.b.id === b.id));
const labIsWheel = (s, b) => (s.joints || []).some(j => j.b.kind === 'body' && j.b.id === b.id && (labPos(s, j.a) || {}).trolley);
/* 台車の箱の大きさを変えたら、車軸を箱の下の面（奥行きの両側）に、車輪の大きさを箱に合わせる */
function labTrolleyFit(s, box, playing) {
  const hx = labHX(box), hy = labHY(box), hz = labHZ(box), wr = clamp(Math.min(hy * 1.1, hx * 0.3), 0.05, 1.2), ax = Math.max(hx - wr * 1.1, hx * 0.3);
  const js = s.joints.filter(j => j.a.id === box.id && j.b.kind === 'body');
  for (const j of js) {
    const W = labPos(s, j.b); if (!W) continue;
    const pa = labJ3V(j.pa); j.pa = [Math.sign(pa[0] || 1) * ax, labHollowT(box) ? -hy - wr : -hy, Math.sign(pa[2] || 1) * (hz + wr * 0.35 + 0.02)]; W.r = wr; W.hl = wr * 0.35; W.m = Math.max(0.02, box.m * 0.1);
    if (!playing) { const r = labJ3R(box, j.a, j.pa); W.x = box.x + r[0]; W.y = box.y + r[1]; W.z = box.z + r[2]; labMarkInitial(W); }
  }
  if (!playing) { let lo = Infinity; for (const j of js) { const W = labPos(s, j.b); if (W) lo = Math.min(lo, W.y - W.r); } if (lo < 0 && isFinite(lo)) for (const o of labJGroup(s, box)) { o.y -= lo; labMarkInitial(o); } }
}
/* 糸・ばね・棒を物体の中心から離れた点（箱の天井など）につなぐ：その点に小さな取り付け具を置き、玉継ぎ手で物体に留める
   中空の物体は、作業面の上でクリックした点が中にあれば、その点（中の天井などにつなげる） */
function labAttachRef3(s, hit, x, y, z) {
  if (!hit || (hit.kind !== 'body' && hit.kind !== 'anchor')) return null;
  if (hit.kind === 'anchor') return { kind: 'anchor', id: hit.id };
  const B = labGet(s, hit); if (!B) return null;
  if (B.att || B.chain || B.shape === 'wheel' || !(B.shape === 'box' || labHollowT(B) || B.rigid)) return { kind: 'body', id: B.id };
  if (labHollowT(B)) {
    const P = labHollowCeil(B), ex = s.bodies.find(o => o.att && Math.hypot(o.x - P[0], o.y - P[1], o.z - P[2]) < 0.08 && (s.joints || []).some(j => j.a.id === o.id && j.b.id === B.id));
    if (ex) return { kind: 'body', id: ex.id };
    labPush();
    const at = labBody(s, { x: P[0], y: P[1], z: P[2], m: 0.02, r: 0.03, e: 0, mu: 0, att: true });
    s.joints.push({ id: labId(s, 'j'), a: { kind: 'body', id: at.id }, b: { kind: 'body', id: B.id }, pa: [0, 0, 0], pb: labJ3Local(B, { kind: 'body' }, P[0], P[1], P[2]), ball: true });
    s._jset = null; R.ver++; toast('中空の物体の、中の天井につなぎました'); return { kind: 'body', id: at.id };
  }
  const l = qrot(qinv(B.qt), x - B.x, y - B.y, z - B.z), inside = B.shape === 'box' ? Math.abs(l[0]) <= labHX(B) && Math.abs(l[1]) <= labHY(B) && Math.abs(l[2]) <= labHZ(B) : Math.hypot(l[0], l[1], l[2]) <= B.r;
  const P = inside ? [x, y, z] : hit.point ? [hit.point.x, hit.point.y, hit.point.z] : [B.x, B.y, B.z];
  if (Math.hypot(P[0] - B.x, P[1] - B.y, P[2] - B.z) < Math.max(0.06, 0.3 * labHM(B))) return { kind: 'body', id: B.id };
  const ex = s.bodies.find(o => o.att && Math.hypot(o.x - P[0], o.y - P[1], o.z - P[2]) < 0.08 && (s.joints || []).some(j => j.a.id === o.id && j.b.id === B.id));
  if (ex) return { kind: 'body', id: ex.id };
  labPush();
  const at = labBody(s, { x: P[0], y: P[1], z: P[2], m: 0.02, r: 0.03, e: 0, mu: 0, att: true });
  s.joints.push({ id: labId(s, 'j'), a: { kind: 'body', id: at.id }, b: { kind: 'body', id: B.id }, pa: [0, 0, 0], pb: labJ3Local(B, { kind: 'body' }, P[0], P[1], P[2]), ball: true });
  s._jset = null; R.ver++; return { kind: 'body', id: at.id };
}
function labAttClean(s) {
  s.joints = (s.joints || []).filter(j => labPos(s, j.a) && labPos(s, j.b));
  s.bodies = s.bodies.filter(b => !b.att || (s.joints.some(j => j.a.id === b.id) && s.links.some(l => l.a.id === b.id || l.b.id === b.id)));
  s.joints = s.joints.filter(j => labPos(s, j.a) && labPos(s, j.b));
  s.links = s.links.filter(l => labPos(s, l.a) && labPos(s, l.b)); s._jset = null;
}
/* 糸・棒の端が動かす物体（取り付け具なら、それを留めている本体を回転もふくめて直接動かす） */
function labEff(s, o) {
  if (!o || o.m === undefined) return null;
  if (o.att) {
    const j = (s.joints || []).find(q => q.a.id === o.id && q.b.kind === 'body'), H = j && labPos(s, j.b);
    if (H) {
      if (H.fixed || H.held) return null;
      const rr = labJ3R(H, j.b, j.pb), w = 1 / H.m, rot = labRot(H);
      const sync = () => { const q = labJ3R(H, j.b, j.pb), v = ptVel(H, q); o.x = H.x + q[0]; o.y = H.y + q[1]; o.z = H.z + q[2]; o.vx = v[0]; o.vy = v[1]; o.vz = v[2]; };
      return {
        k: g => w * dot(g, g) + (rot ? dot(cross(rr, g), labIinv(H, cross(rr, g))) : 0),
        move: (g, lam) => { H.x -= w * lam * g[0]; H.y -= w * lam * g[1]; H.z -= w * lam * g[2]; if (rot) labJ3Turn(H, labIinv(H, cross(rr, g)).map(v => -v * lam)); sync(); },
        vel: () => ptVel(H, rr),
        imp: (g, jn) => { applyImp(H, rr, [-g[0] * jn, -g[1] * jn, -g[2] * jn]); sync(); },
      };
    }
  }
  if (o.fixed || o.held) return null;
  const w = 1 / o.m;
  return { k: g => w * dot(g, g), move: (g, lam) => { o.x -= w * lam * g[0]; o.y -= w * lam * g[1]; o.z -= w * lam * g[2]; }, vel: () => [o.vx, o.vy, o.vz], imp: (g, jn) => { o.vx -= w * jn * g[0]; o.vy -= w * jn * g[1]; o.vz -= w * jn * g[2]; } };
}
/* 中空の物体の中のいちばん狭い向きの半分の長さ（中に置く物の大きさの目安） */
function labHollowFit(H) { const t = labHollowT(H); return H.shape === 'box' ? Math.min(labHX(H), labHY(H), labHZ(H)) - t : H.shape === 'cyl' ? Math.min(H.r, labCylH(H)) - t : H.r - t; }
/* 中空の物体の、中の天井（真上の内側の面）の点 */
function labHollowCeil(H) {
  const t = labHollowT(H), u = qrot(qinv(H.qt), 0, 1, 0);
  let d;
  if (H.shape === 'box') { d = Infinity; const h = [labHX(H) - t, labHY(H) - t, labHZ(H) - t]; for (let k = 0; k < 3; k++) if (Math.abs(u[k]) > 1e-6) d = Math.min(d, h[k] / Math.abs(u[k])); }
  else if (H.shape === 'cyl') { const up = Math.hypot(u[0], u[1]); d = Math.min(up > 1e-6 ? (H.r - t) / up : Infinity, Math.abs(u[2]) > 1e-6 ? (labCylH(H) - t) / Math.abs(u[2]) : Infinity); }
  else d = H.r - t;
  d = Math.max(0, d - 0.01); return [H.x, H.y + d, H.z];
}
/* ピンでつながった物体（台車の車輪など）も、いっしょに回す・動かす */
function labGroupTurn(s, b, q) {
  for (const o of labJGroup(s, b).slice(1)) { const r = qrot(q, o.x - b.x, o.y - b.y, o.z - b.z); o.x = b.x + r[0]; o.y = b.y + r[1]; o.z = b.z + r[2]; o.qt = qnorm(qmul(q, o.qt)); if (o.wv) o.wv = qrot(q, o.wv[0], o.wv[1], o.wv[2]); o.contact = {}; o.trail = []; }
}
function labGroupShift(s, b, d) { for (const o of labJGroup(s, b).slice(1)) { o.x += d[0]; o.y += d[1]; o.z += d[2]; o.contact = {}; o.trail = []; } }
/* ===== 円柱：半径 r、軸（物体の z 軸）の向きの長さの半分 hl。剛体として転がる（タイヤにも使う） ===== */
const labCylH = b => (b.hl > 0 ? b.hl : b.r * 0.6);
/* 抗力係数と、向き u から見た断面積（箱・円柱は向きによって変わる。凸な立体の影の面積） */
const LAB_CD = { ball: 0.47, box: 1.05, cyl: 0.82, wheel: 0.82 };
const labCs = b => (b.cs > 0 ? b.cs : 450);
const labDT = b => (b.Qb || 0) / (b.m * labCs(b));
function labCd(b) { return b.cd > 0 ? b.cd : LAB_CD[b.shape] || 0.47; }
function labArea(b, u) {
  if (b.shape === 'box') { const l = qrot(qinv(b.qt || [0, 0, 0, 1]), u[0], u[1], u[2]), hx = labHX(b), hy = labHY(b), hz = labHZ(b); return 4 * (hy * hz * Math.abs(l[0]) + hx * hz * Math.abs(l[1]) + hx * hy * Math.abs(l[2])); }
  if (b.shape === 'cyl' || b.shape === 'wheel') { const a = qrot(b.qt || [0, 0, 0, 1], 0, 0, 1), c = Math.abs(a[0] * u[0] + a[1] * u[1] + a[2] * u[2]); return Math.PI * b.r * b.r * c + 4 * b.r * labCylH(b) * Math.sqrt(Math.max(0, 1 - c * c)); }
  return Math.PI * b.r * b.r;
}
function labCdA(b, u) { return labCd(b) * labArea(b, u); }
const cylAxis = b => qrot(b.qt, 0, 0, 1);
/* まわりの点：両はしの縁（12 点ずつ）と、ふたの中心 */
function cylSamples(b, inset) {
  /* inset（物体どうし）：側面の点は軸の向きに少し内側、ふたの点は半径を少し内側にして、ふた・側面の面の上に置く */
  const H = labCylH(b), out = [], N = inset ? 8 : 12, add = (x, y, z) => { const r = qrot(b.qt, x, y, z); out.push([b.x + r[0], b.y + r[1], b.z + r[2], r]); };
  for (const sz of [-1, 1]) {
    for (let k = 0; k < N; k++) {
      const th = TAU * k / N, c = Math.cos(th), sn = Math.sin(th);
      if (inset) { add(b.r * c, b.r * sn, sz * H * 0.97); add(b.r * 0.97 * c, b.r * 0.97 * sn, sz * H); if (k % 2 === 0) add(b.r * 0.5 * c, b.r * 0.5 * sn, sz * H); }
      else add(b.r * c, b.r * sn, sz * H);
    }
    add(0, 0, sz * H);
  }
  return out;
}
/* 向き d（面へ向かう向き）にいちばん出っぱった点：転がる面では両はしの縁の 2 点。傾いて、ふたが向くときはふたの縁も */
function cylSupport(b, n, inset) {
  const d = [-n[0], -n[1], -n[2]], a = cylAxis(b), ad = dot(a, d), hl = labCylH(b) * (inset ? 0.97 : 1), rr = b.r * (inset ? 0.97 : 1), out = [];
  const dp = [d[0] - a[0] * ad, d[1] - a[1] * ad, d[2] - a[2] * ad], m = Math.hypot(dp[0], dp[1], dp[2]);
  const add = r => out.push([b.x + r[0], b.y + r[1], b.z + r[2], r]);
  if (m > 1e-6) { const e = [dp[0] / m * b.r, dp[1] / m * b.r, dp[2] / m * b.r]; for (const sz of inset ? [1, 0, -1] : [1, -1]) add([e[0] + a[0] * hl * sz, e[1] + a[1] * hl * sz, e[2] + a[2] * hl * sz]); }
  if (Math.abs(ad) > 0.3) {
    const sg = ad > 0 ? 1 : -1, u1 = qrot(b.qt, 1, 0, 0), u2 = qrot(b.qt, 0, 1, 0);
    for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) add([a[0] * labCylH(b) * sg + (u1[0] * p + u2[0] * q) * rr, a[1] * labCylH(b) * sg + (u1[1] * p + u2[1] * q) * rr, a[2] * labCylH(b) * sg + (u1[2] * p + u2[2] * q) * rr]);
  }
  return out;
}
/* 点が物体の中にあれば、いちばん近い表面までの深さと、外向きの法線 */
function solidIn(B, p) {
  if (B.shape === 'box') {
    const o = obbClosest(B, p[0], p[1], p[2]); if (!o.inside) return null;
    let ax = 0, m = Infinity; for (let k = 0; k < 3; k++) { const g = o.h[k] - Math.abs(o.l[k]); if (g < m) { m = g; ax = k; } }
    const nl = [0, 0, 0]; nl[ax] = Math.sign(o.l[ax]) || 1; return { pen: m, n: qrot(B.qt, nl[0], nl[1], nl[2]) };
  }
  if (B.shape === 'cyl') {
    const l = qrot(qinv(B.qt), p[0] - B.x, p[1] - B.y, p[2] - B.z), rho = Math.hypot(l[0], l[1]), hl = labCylH(B);
    if (rho >= B.r || Math.abs(l[2]) >= hl) return null;
    const dr = B.r - rho, dz = hl - Math.abs(l[2]);
    const nl = dr < dz ? (rho > 1e-9 ? [l[0] / rho, l[1] / rho, 0] : [1, 0, 0]) : [0, 0, Math.sign(l[2]) || 1];
    return { pen: Math.min(dr, dz), n: qrot(B.qt, nl[0], nl[1], nl[2]) };
  }
  const v = [p[0] - B.x, p[1] - B.y, p[2] - B.z], d = Math.hypot(v[0], v[1], v[2]); if (d >= B.r) return null;
  return { pen: B.r - d, n: d > 1e-9 ? [v[0] / d, v[1] / d, v[2] / d] : [0, 1, 0] };
}
/* 円柱の表面でいちばん近い点（点が外にあるとき） */
function cylClosest(B, p) {
  const l = qrot(qinv(B.qt), p[0] - B.x, p[1] - B.y, p[2] - B.z), rho = Math.hypot(l[0], l[1]), hl = labCylH(B), sc = rho > B.r ? B.r / rho : 1;
  const q = [l[0] * sc, l[1] * sc, clamp(l[2], -hl, hl)], w = qrot(B.qt, q[0], q[1], q[2]);
  return { q: [B.x + w[0], B.y + w[1], B.z + w[2]], inside: rho < B.r && Math.abs(l[2]) < hl };
}
/* 円柱がからむ物体どうし */
function cylPair(a, b, push) {
  const sp = a.shape !== 'box' && a.shape !== 'cyl' ? a : b.shape !== 'box' && b.shape !== 'cyl' ? b : null;
  if (sp) {   /* 球と円柱 */
    const cy = sp === a ? b : a, c = cylClosest(cy, [sp.x, sp.y, sp.z]);
    let n, pen, P;
    if (!c.inside) { const v = [sp.x - c.q[0], sp.y - c.q[1], sp.z - c.q[2]], d = Math.hypot(v[0], v[1], v[2]); if (d >= sp.r || d < 1e-9) return; n = [v[0] / d, v[1] / d, v[2] / d]; pen = sp.r - d; P = c.q; }
    else { const h = solidIn(cy, [sp.x, sp.y, sp.z]); if (!h) return; n = h.n; pen = h.pen + sp.r; P = [sp.x - n[0] * sp.r, sp.y - n[1] * sp.r, sp.z - n[2] * sp.r]; }
    push(cy, sp, n, pen, P, 'c');
    return;
  }
  if (Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) > (labHM(a) + labHM(b)) * 1.2) return;
  /* 箱・円柱どうし：一方の角や縁の点が、もう一方の中に入っていたら押し返す */
  for (const [A, B, tag] of [[a, b, 'a'], [b, a, 'b']]) {
    const tw = [B.x - A.x, B.y - A.y, B.z - A.z], tm = Math.hypot(...tw) || 1;
    const pts = A.shape === 'cyl' ? cylSamples(A, true).concat(cylSupport(A, [-tw[0] / tm, -tw[1] / tm, -tw[2] / tm], true)) : boxCorners(A);
    const RB = (B.shape === 'box' ? Math.hypot(labHX(B), labHY(B), labHZ(B)) : B.shape === 'cyl' ? Math.hypot(B.r, labCylH(B)) : B.r) + 0.01; pts.forEach((P, i) => { if ((P[0] - B.x) ** 2 + (P[1] - B.y) ** 2 + (P[2] - B.z) ** 2 > RB * RB) return; const h = solidIn(B, P); if (h) push(A, B, [-h.n[0], -h.n[1], -h.n[2]], h.pen, [P[0], P[1], P[2]], tag + i); });
  }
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
    const x = o(B, 'x') - o(A, 'x'), y = o(B, 'y') - o(A, 'y'), z = o(B, 'z') - o(A, 'z'), d = Math.hypot(x, y, z); if (d < 1e-6) continue;
    const gB = [x / d, y / d, z / d], gA = gB.map(q => -q), W = (ea ? ea.k(gA) : 0) + (eb ? eb.k(gB) : 0); if (W < 1e-12) continue;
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
      const x = q.B.x - q.A.x, y = q.B.y - q.A.y, z = q.B.z - q.A.z, L0 = q.l.L0, C = (x * x + y * y + z * z - L0 * L0) / 2, pr = x * q.gB[0] + y * q.gB[1] + z * q.gB[2];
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
function labSolveRope(s, l, dt) {
  if (l._cB !== s.bodies || l._cA !== s.anchors) { l._A = labPos(s, l.a); l._B = labPos(s, l.b); l._cB = s.bodies; l._cA = s.anchors; }
  const A = l._A, B = l._B; if (!A || !B) return 0;
  if (A.att || B.att || l.a.kind === 'pulley' || l.b.kind === 'pulley' || A.shape === 'wheel' || B.shape === 'wheel') return labSolveString(s, l);
  const wa = l.a.kind === 'body' && !A.fixed && !A.held ? 1 / A.m : 0, wb = l.b.kind === 'body' && !B.fixed && !B.held ? 1 / B.m : 0, W = wa + wb;
  if (!W) return 0;
  const dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, d = Math.hypot(dx, dy, dz), C = d - l.L0; if (C <= 0 || d < 1e-12) return 0;
  const ux = dx / d, uy = dy / d, uz = dz / d, lam = C / W;
  A.x += wa * lam * ux; A.y += wa * lam * uy; A.z += wa * lam * uz; B.x -= wb * lam * ux; B.y -= wb * lam * uy; B.z -= wb * lam * uz;
  const ld = ((wb ? B.vx : 0) - (wa ? A.vx : 0)) * ux + ((wb ? B.vy : 0) - (wa ? A.vy : 0)) * uy + ((wb ? B.vz : 0) - (wa ? A.vz : 0)) * uz;
  if (ld <= 0) return C;
  const jn = ld / W; if (ld > 0.2) s._diss = true;
  if (wa) { A.vx += wa * jn * ux; A.vy += wa * jn * uy; A.vz += wa * jn * uz; }
  if (wb) { B.vx -= wb * jn * ux; B.vy -= wb * jn * uy; B.vz -= wb * jn * uz; }
  l._j += jn;
  return Math.max(C, ld * (dt || 0));
}
function labPairContacts(s, a, b, G) {
  const boxA = a.shape === 'box', boxB = b.shape === 'box';
  const wa = a.fixed || a.held ? 0 : 1 / a.m, wb = b.fixed || b.held ? 0 : 1 / b.m;
  if (wa + wb === 0) return;
  const e = Math.min(a.e, b.e), mu = { s: Math.sqrt(a.mu * b.mu), k: Math.sqrt((a.muk ?? a.mu) * (b.muk ?? b.mu)) };
  mu.k = Math.min(mu.k, mu.s);
  const push = (A, B, n, pen, P, key) => G.push({ A, B, n, pen, rA: [P[0] - A.x, P[1] - A.y, P[2] - A.z], rB: [P[0] - B.x, P[1] - B.y, P[2] - B.z], mu, e, pair: true, key: `${A.id}|${B.id}|${key || ''}` });
  /* 殻の中に入っている物体は、殻の内側の面に当たる */
  if (labInHollow(a, b)) { labHollowIn(a, b, push); return; }
  if (labInHollow(b, a)) { labHollowIn(b, a, push); return; }
  if (a.shape === 'cyl' || b.shape === 'cyl') { cylPair(a, b, push); return; }
  if (!boxA && !boxB) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz), rr = a.r + b.r;
    if (d >= rr || d < 1e-9) return;
    let n = [dx / d, dy / d, dz / d];
    /* コマの途中でぶつかったので、重なった今の向きではなく、ちょうど触れた瞬間の向きで力積を計算する */
    { const v = [b.vx - a.vx, b.vy - a.vy, b.vz - a.vz], dv = dx * v[0] + dy * v[1] + dz * v[2], v2 = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
      if (dv < -0.4 * d) { const tau = (dv + Math.sqrt(dv * dv + v2 * (rr * rr - d * d))) / v2; if (tau > 0 && tau < 0.01) n = [(dx - v[0] * tau) / rr, (dy - v[1] * tau) / rr, (dz - v[2] * tau) / rr]; } }
    push(a, b, n, rr - d, [a.x + n[0] * a.r, a.y + n[1] * a.r, a.z + n[2] * a.r]);
    return;
  }
  if (boxA !== boxB) {   /* 球と箱 */
    const bx = boxA ? a : b, sp = boxA ? b : a;
    const o = obbClosest(bx, sp.x, sp.y, sp.z);
    let nl, pen, cl;
    if (!o.inside) {
      const d = Math.hypot(o.l[0] - o.c[0], o.l[1] - o.c[1], o.l[2] - o.c[2]); if (d >= sp.r) return;
      nl = [(o.l[0] - o.c[0]) / d, (o.l[1] - o.c[1]) / d, (o.l[2] - o.c[2]) / d]; pen = sp.r - d; cl = o.c;
    } else {
      let ax = 0, m = Infinity; for (let k = 0; k < 3; k++) { const g = o.h[k] - Math.abs(o.l[k]); if (g < m) { m = g; ax = k; } }
      nl = [0, 0, 0]; nl[ax] = Math.sign(o.l[ax]) || 1; pen = m + sp.r; cl = o.l.slice(); cl[ax] = o.h[ax] * nl[ax];
    }
    const nw = qrot(bx.qt, nl[0], nl[1], nl[2]), cw = qrot(bx.qt, cl[0], cl[1], cl[2]), P = [bx.x + cw[0], bx.y + cw[1], bx.z + cw[2]];
    /* 法線は箱 → 球 */
    if (boxA) push(bx, sp, nw, pen, P); else push(bx, sp, nw, pen, P);
    return;
  }
  /* 箱と箱 */
  if (Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) > (labHM(a) + labHM(b)) * 1.8) return;
  obbBoxBox(a, b, push);
}

/* ----- 接触をまとめて解く（速度 → 位置） -----
   物理エンジンと同じ「力積を少しずつ足していく」解き方。
   ・前のステップにも同じ接触があれば、そのときの力積から始める（積み重ねや細長い箱が安定する）
   ・接触を解く順番を、行き・帰りで交互にする（かたよりが残らない）
   ・めりこみは、回転もふくめてもどす */
function ptVel(o, r) {
  if (!o) return [0, 0, 0];
  if (o.mover) { const P = o.mover, v = [P.mvV || 0, P.mvFall ? P.mvVy || 0 : 0, 0]; if (r && cartRot(P)) { const w = P.mvW || 0; v[0] -= w * r[1]; v[1] += w * r[0]; } return v; }
  if (o.fixed || o.held) return [0, 0, 0];
  if (o.axW) return r ? cross(o.wv, r) : [0, 0, 0];
  let v = [o.vx, o.vy, o.vz];
  if (r && labRot(o)) { const w = cross(o.wv, r); v = [v[0] + w[0], v[1] + w[1], v[2] + w[2]]; }
  return v;
}
function applyImp(o, r, J) {
  if (!o) return;
  if (o.mover) { const P = o.mover, rt = cartRot(P); P.mvV = (P.mvV || 0) + J[0] / P.mvM; if (P.mvFall && (rt || !(P._onFloor && J[1] < 0))) P.mvVy = (P.mvVy || 0) + J[1] / P.mvM; if (rt && r) P.mvW = (P.mvW || 0) + (r[0] * J[1] - r[1] * J[0]) / cartRB(P).I; return; }
  if (o.fixed || o.held) return;
  if (o.axW) { if (r) { const a = o.axW, Ia = dot(a, labIw(o, a)), d = dot(a, cross(r, J)) / Ia; o.wv[0] += a[0] * d; o.wv[1] += a[1] * d; o.wv[2] += a[2] * d; } return; }
  o.vx += J[0] / o.m; o.vy += J[1] / o.m; o.vz += J[2] / o.m;
  if (r && labRot(o)) { const d = labIinv(o, cross(r, J)); o.wv[0] += d[0]; o.wv[1] += d[1]; o.wv[2] += d[2]; }
}
function effMass(o, r, n) {
  if (!o) return 0;
  if (o.mover) { const P = o.mover, rt = cartRot(P), rn = rt && r ? r[0] * n[1] - r[1] * n[0] : 0; return (n[0] * n[0] + (P.mvFall && (rt || !P._onFloor) ? n[1] * n[1] : 0)) / P.mvM + (rt ? rn * rn / cartRB(P).I : 0); }
  if (o.fixed || o.held) return 0;
  if (o.axW) { if (!r) return 0; const a = o.axW, t = dot(a, cross(r, n)); return t * t / dot(a, labIw(o, a)); }
  let k = 1 / o.m;
  if (r && labRot(o)) { const rn = cross(r, n); k += dot(rn, labIinv(o, rn)); }
  return k;
}
/* 衝突と同時に解く棒・張った糸（ぶつかった物体につながっているものと、そこからたどれるもの）。
   衝突の力積を棒と別々に計算すると、棒の先の球がぶつかるたびにエネルギーが合わなくなる */
function labHitLinks(s, bodies) {
  const set = new Set(bodies), out = [], used = new Set();
  const ls = s.links.filter(l => l.type !== 'spring' && !(l.via && l.via.length) && (l.type === 'rod' || l._j > 0) && l.a.kind !== 'pulley' && l.b.kind !== 'pulley');
  for (let go = true; go;) { go = false;
    for (const l of ls) { if (used.has(l)) continue; const A = labPos(s, l.a), B = labPos(s, l.b); if (!A || !B || A.chain || B.chain || !(set.has(A) || set.has(B))) continue;
      used.add(l); go = true; if (l.a.kind === 'body') set.add(A); if (l.b.kind === 'body') set.add(B);
      const ea = l.a.kind === 'body' ? labEff(s, A) : null, eb = l.b.kind === 'body' ? labEff(s, B) : null, x = B.x - A.x, y = B.y - A.y, z = B.z - A.z; const d = Math.hypot(x, y, z) || 1e-9;
      const gB = [x / d, y / d, z / d], gA = gB.map(v => -v), W = (ea ? ea.k(gA) : 0) + (eb ? eb.k(gB) : 0); if (W > 1e-12) out.push({ l, ea, eb, gA, gB, W, J: 0 }); } }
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
function labSolveContacts(s, G, dt) {
  s._inPair = new Set(); for (const c of G) if (c.pair) { s._inPair.add(c.B); if (c.A) s._inPair.add(c.A); }
  /* 重さが大きくちがう物体が触れ合っているときは、力の計算が合うまでに、重さの比に応じた回数がいる */
  let ratio = 1; for (const c of G) if (c.pair && c.A && !c.A.fixed && !c.A.held && !c.B.fixed && !c.B.held) ratio = Math.max(ratio, c.A.m / c.B.m, c.B.m / c.A.m);
  const heavy = ratio > 50, wf = heavy ? 1 : 0.98;
  const prevC = s._wc && Math.abs((s.t || 0) - dt - s._wcT) < dt * 0.01 ? s._wc : null;
  s._wc = new Map(); s._wcT = s.t || 0;
  if (!G.length) return;
  for (const c of G) {
    const vA = ptVel(c.A, c.rA), vB = ptVel(c.B, c.rB);
    const vr = [vB[0] - vA[0], vB[1] - vA[1], vB[2] - vA[2]];
    c.vn0 = dot(vr, c.n);
    c.kn = effMass(c.A, c.rA, c.n) + effMass(c.B, c.rB, c.n);
    c.jn = 0; c.jt = [0, 0, 0];
    c.was = !!(prevC && c.key && prevC.has(c.key));
    /* 続けて触れていて、面に向かう速さが小さいときは「面に沿ってすべる」。そうでなければ衝突として扱う */
    let sp = Math.hypot(vr[0], vr[1], vr[2]);
    /* 転がる球・円柱は、接している点の速さが 0 なので、中心の速さで考える（なめらかなコースを転がるだけで「衝突」とみなさない） */
    if (!c.A && !c.pair && !c.belt && c.B.shape !== 'box' && !c.B.isCart && !c.B.sh) sp = Math.max(sp, Math.hypot(c.B.vx, c.B.vy, c.B.vz));
    c.slide = c.persistent && -c.vn0 <= 0.2 * sp + 0.02;
    const el1 = c.e >= 1 - 1e-9, bounce = (el1 ? !c.slide && c.vn0 < (c.pair || (s._inPair && s._inPair.has(c.B)) ? -0.4 : -0.05) : !c.persistent && c.vn0 < -0.4) ? c.e : 0;
    c.target = c.vn0 < 0 ? -bounce * c.vn0 : 0; c.bnc = bounce;
    /* 回転しない物体（質点）がぶつかった瞬間の力積は、摩擦の上限に入れない。大きさのない質点はぶつかる瞬間に転がれないので、
       衝突では面に沿った速さを変えないとする（触れ続けている間の摩擦はふつうにはたらく。転がりまで考えるときは剛体） */
    c.ji = !c.slide && c.vn0 < -0.3 && !labRot(c.B) && !(c.A && !c.A.mover && labRot(c.A)) && c.kn > 0 ? (c.target - c.vn0) / c.kn : 0;
    if (c.vn0 < 0 && !c.slide) { c.B._hit = true; if (c.pair && c.A) c.A._hit = true; if (c.vn0 < ((c.B && c.B.isCart) || (c.A && c.A.isCart) ? -0.08 : -0.02) && (bounce < 1 || c.vn0 < -0.3)) s._diss = true; }   /* 台は接点が多く、のっているだけでもこのくらいの速さになる */
    c.rig = labRot(c.B) || (!!c.A && !c.A.mover && labRot(c.A));
  }
  /* 触れ合って並んだ玉（ニュートンのゆりかごなど）：同時に解くと衝突が全部の玉に分かれてしまうので、いちばん速く近づく組から 1 組ずつはね返して、衝突を順に伝える */
  { const cnt = new Map(), pc = G.filter(c => c.pair && c.e > 0 && c.kn > 0 && c.A.shape === 'ball' && c.B.shape === 'ball');
    for (const c of pc) for (const o of [c.A, c.B]) if (!o.fixed && !o.held) cnt.set(o, (cnt.get(o) || 0) + 1);
    const vnow = c => { const a = ptVel(c.A, c.rA), b = ptVel(c.B, c.rB); return (b[0] - a[0]) * c.n[0] + (b[1] - a[1]) * c.n[1] + (b[2] - a[2]) * c.n[2]; };
    if (pc.length > 1 && pc.length < 60 && pc.some(c => c.bnc) && [...cnt.values()].some(v => v > 1)) for (let k = 0; k < 40 * pc.length; k++) {
      let m = null, mv = -0.05; for (const c of pc) { const v = vnow(c); if (v < mv) { mv = v; m = c; } }
      if (!m) break;
      const j = -(1 + m.e) * mv / m.kn, J = [m.n[0] * j, m.n[1] * j, m.n[2] * j]; m.jp = (m.jp || 0) + j; m.bnc = m.e; m.target = 0;
      for (const c of pc) c.target = 0;
      applyImp(m.A, m.rA, [-J[0], -J[1], -J[2]]); applyImp(m.B, m.rB, J); m.A._hit = m.B._hit = true; if (m.e < 1) s._diss = true;
    } }
  /* 前のステップの力積から始める（はね返るときは使わない）。ぶつかる速さ vn0 を全部の接点で測り終えてから足す
     （足しながら測ると、のっているだけの箱の接点がぶつかったように見えて、はね返ってしまう） */
  for (const c of G) {
    if (c.was && c.rig && c.kn > 0 && !c.bnc) {
      const w = prevC.get(c.key), jn = w.jn * wf;
      if (jn > 0) {
        let jt = w.jt.slice(); const d = dot(jt, c.n); jt = [jt[0] - c.n[0] * d, jt[1] - c.n[1] * d, jt[2] - c.n[2] * d];
        const tm = Math.hypot(jt[0], jt[1], jt[2]), lim = c.mu.s * jn * 0.98;
        if (tm > lim) { const f = tm > 0 ? lim / tm : 0; jt = [jt[0] * f, jt[1] * f, jt[2] * f]; }
        c.jn = jn; c.jt = jt;
        const J = [c.n[0] * jn + jt[0], c.n[1] * jn + jt[1], c.n[2] * jn + jt[2]];
        applyImp(c.A, c.rA, [-J[0], -J[1], -J[2]]); applyImp(c.B, c.rB, J);
      }
    }
  }
  /* 剛体が動かない面にいくつもの点でぶつかったときは、法線の力積を連立して一度に解く（左右対称なら答えも対称になる） */
  { const grp = new Map();
    for (const c of G) if (c.bnc > 0 && !c.pair && !c.A && c.kn > 0 && labRot(c.B) && !c.B.axW) { if (!grp.has(c.B)) grp.set(c.B, []); grp.get(c.B).push(c); }
    for (const [B, cs] of grp) {
      const n = cs.length; if (n < 2 || n > 40) continue;
      const u = cs.map(c => labIinv(B, cross(c.rB, c.n))), K = [], rhs = [];
      for (let i = 0; i < n; i++) { const ci = cs[i], row = []; for (let j = 0; j < n; j++) { const cj = cs[j]; row.push(dot(ci.n, cj.n) / B.m + dot(cross(u[j], ci.rB), ci.n)); } K.push(row);
        const v = ptVel(B, ci.rB); rhs.push(ci.target - dot(v, ci.n)); }
      let tr = 0; for (let i = 0; i < n; i++) tr += K[i][i]; const lam = 1e-7 * tr / n;
      /* (K + λI) x = rhs をガウスの消去法で（λ はごく小さく。面で支える点が多いときも、いちばん小さい力積の組を選ぶ） */
      const M = K.map((r, i) => r.map((x, j) => x + (i === j ? lam : 0)).concat([rhs[i]]));
      let ok = true;
      for (let k = 0; k < n && ok; k++) { let p = k; for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > Math.abs(M[p][k])) p = i; if (Math.abs(M[p][k]) < 1e-14) { ok = false; break; } [M[k], M[p]] = [M[p], M[k]];
        for (let i = k + 1; i < n; i++) { const f = M[i][k] / M[k][k]; if (f) for (let j = k; j <= n; j++) M[i][j] -= f * M[k][j]; } }
      if (!ok) continue;
      const x = new Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s2 = M[i][n]; for (let j = i + 1; j < n; j++) s2 -= M[i][j] * x[j]; x[i] = s2 / M[i][i]; }
      if (x.some(v => !(v >= -1e-12))) continue;   /* 引っぱる力積が出るときは使わない（ふだんの解き方にまかせる） */
      cs.forEach((c, i) => { const dj = Math.max(0, x[i]); c.jn += dj; const J = [c.n[0] * dj, c.n[1] * dj, c.n[2] * dj]; applyImp(null, null, J); applyImp(B, c.rB, J); });
    }
  }
  /* 剛体がからむときは順番を行き・帰りで交互に（質点だけのときは、いつも同じ順番） */
  const N = G.length, alt = G.some(c => c.rig);
  const JS = s.joints && s.joints.length ? s.joints : null;
  /* くり返しの回数：力積の変化がなくなるまで続ける（重い物体が軽い物体に乗る、斜面の箱をいくつもの角で支えるときは、多くの回数がいる）。
     変化がなくなれば早く終える。ピン・関節があるときは決まった回数 */
  const LK = s.links.length && G.some(c => c.bnc) ? labHitLinks(s, G.filter(c => c.bnc).flatMap(c => (c.A && !c.A.mover ? [c.A, c.B] : [c.B]))) : [];
  const itMax = JS ? (alt ? 16 : 14) : LK.length ? 300 : N <= 12 ? (heavy ? Math.min(4000, 6 * ratio) : 160) : N <= 40 ? (heavy ? Math.min(4000, 4 * ratio) : 80) : 16, tol = N > 40 ? 1e-3 : 1e-6; let jMax = 0;
  for (let it = 0; it < itMax; it++) {
    let ch = 0;
    if (JS) for (const j of JS) labSolveJoint(s, j, 0, true);
    for (const q of LK) ch = Math.max(ch, labHitLinkSolve(q));
    for (let ii = 0; ii < N; ii++) {
      const c = G[alt && it % 2 ? N - 1 - ii : ii];
      if (c.kn <= 0) continue;
      let vA = ptVel(c.A, c.rA), vB = ptVel(c.B, c.rB);
      let vr = [vB[0] - vA[0], vB[1] - vA[1], vB[2] - vA[2]];
      const vn = dot(vr, c.n);
      const jnew = Math.max(0, c.jn + (c.target - vn) / c.kn), dj = jnew - c.jn; c.jn = jnew;
      if (jnew > jMax) jMax = jnew; if (Math.abs(dj) > ch) ch = Math.abs(dj);
      if (dj) { const J = [c.n[0] * dj, c.n[1] * dj, c.n[2] * dj]; applyImp(c.A, c.rA, [-J[0], -J[1], -J[2]]); applyImp(c.B, c.rB, J); }
      /* 摩擦：接している点のすべり（ベルトに対する）を止められれば静止摩擦、こえれば動摩擦 */
      if (c.mu.s > 0) {
        vA = ptVel(c.A, c.rA); vB = ptVel(c.B, c.rB);
        vr = [vB[0] - vA[0], vB[1] - vA[1], vB[2] - vA[2]];
        if (c.belt) vr = [vr[0] - c.belt[0], vr[1] - c.belt[1], vr[2] - c.belt[2]];
        const vn2 = dot(vr, c.n), vt = [vr[0] - c.n[0] * vn2, vr[1] - c.n[1] * vn2, vr[2] - c.n[2] * vn2], vtm = Math.hypot(vt[0], vt[1], vt[2]);
        let want = c.jt;
        if (vtm > 1e-10) {
          const t = [vt[0] / vtm, vt[1] / vtm, vt[2] / vtm], kt = effMass(c.A, c.rA, t) + effMass(c.B, c.rB, t);
          want = [c.jt[0] - t[0] * vtm / kt, c.jt[1] - t[1] * vtm / kt, c.jt[2] - t[2] * vtm / kt];
        }
        const wm = Math.hypot(want[0], want[1], want[2]);
        let nj = want;
        const jf = c.ji ? (c.jp ? 0 : Math.max(0, c.jn - c.ji)) : c.jn + (c.jp || 0);
        if (wm > c.mu.s * jf) { const f = wm > 0 ? c.mu.k * jf / wm : 0; nj = [want[0] * f, want[1] * f, want[2] * f]; c.kin = ((c.B && c.B.isCart) || (c.A && c.A.isCart) ? c.jn > 1e-9 && vtm > 2e-3 : vtm > 1e-6) && !(c.ji && jf <= 0.01 * c.jn); } else c.kin = false;
        const dJ = [nj[0] - c.jt[0], nj[1] - c.jt[1], nj[2] - c.jt[2]]; c.jt = nj;
        if (dJ[0] || dJ[1] || dJ[2]) { applyImp(c.A, c.rA, [-dJ[0], -dJ[1], -dJ[2]]); applyImp(c.B, c.rB, dJ); const m = Math.abs(dJ[0]) + Math.abs(dJ[1]) + Math.abs(dJ[2]); if (m > ch) ch = m; }
      }
    }
    if (!JS && it > 2 && ch <= tol * jMax) break;
  }
  if (JS) for (let it = 0; it < 6; it++) for (const j of JS) labSolveJoint(s, j, 0, true);
  for (const q of LK) q.l._j += q.J;
  s._elk = LK.length && G.every(c => !(c.jn > 0) || (!c.pair && !c.A && !c.belt && c.bnc >= 1 - 1e-9 && Math.hypot(c.jt[0], c.jt[1], c.jt[2]) <= 0.01 * c.jn)) ? [...new Set(LK.flatMap(q => [labPos(s, q.l.a), labPos(s, q.l.b)]).filter(o => o.m !== undefined && !o.fixed))] : null;
  for (const c of G) if (c.jp) c.jn += c.jp;
  /* 引きつぐのは、静かに触れている接触の力積だけ（衝突の力積は引きつがない） */
  for (const c of G) if (c.rig && c.key && c.jn > 0 && !c.bnc && c.vn0 > -0.2) s._wc.set(c.key, { jn: c.jn, jt: c.jt });
  const dynP = c => c.pair && c.A && !c.A.fixed && !c.A.held;
  { const sum = new Map(); for (const c of G) if (c.vn0 < 0 && !c.slide && !dynP(c)) { const q = sum.get(c.B) || { jn: 0, jt: [0, 0, 0] }; q.jn += c.jn; q.jt[0] += c.jt[0]; q.jt[1] += c.jt[1]; q.jt[2] += c.jt[2]; sum.set(c.B, q); }
    for (const c of G) { if (dynP(c) && c.jn > 0) { c.B._hitP = true; c.A._hitP = true; } if (c.vn0 < -0.3 && !c.slide) c.B._hitBig = true; }
    for (const c of G) if (c.vn0 < 0 && !c.slide) { const q = sum.get(c.B), el = c.bnc >= 1 && !dynP(c) && !c.belt && !c.kin && !(c.A && c.A.mover) && q && Math.hypot(q.jt[0], q.jt[1], q.jt[2]) <= 0.01 * q.jn + 1e-12; if (el) c.B._hitE = true; else c.B._hitX = true; if (c.pair && c.A) c.A._hitX = true; } }
  { const par = new Map(), find = x => { while (par.get(x) !== x) { par.set(x, par.get(par.get(x))); x = par.get(x); } return x; };
    const pc = G.filter(c => dynP(c) && c.jn > 0);
    if (pc.length) {
      for (const c of pc) for (const o of [c.A, c.B]) if (!par.has(o)) par.set(o, o);
      for (const c of pc) par.set(find(c.A), find(c.B));
      const grp = new Map(); for (const o of par.keys()) { const r = find(o); if (!grp.has(r)) grp.set(r, { bodies: [], ok: true, imp: false }); grp.get(r).bodies.push(o); }
      for (const c of G) { const o = par.has(c.B) ? c.B : c.A && par.has(c.A) ? c.A : null; if (!o || !(c.jn > 0 || c.vn0 < 0)) continue; const g2 = grp.get(find(o));
        if (c.kin || c.belt || (c.A && c.A.mover) || Math.hypot(c.jt[0], c.jt[1], c.jt[2]) > 0.01 * c.jn + 1e-12 || (c.vn0 < -0.4 && !c.slide && c.bnc < 1)) g2.ok = false;
        if (c.bnc > 0) g2.imp = true; }
      for (const g2 of grp.values()) if (g2.ok && !g2.bodies.some(o => labInJoint(s, o) || o.e < 1 - 1e-9)) (s._elg = s._elg || []).push(g2);
    }
  }
  /* 力積を記録し、ベルトの仕事を数える */
  for (const c of G) {
    const JN = [c.n[0] * c.jn, c.n[1] * c.jn, c.n[2] * c.jn];
    const rec = (o, sg, kind) => { if (!o || o.mover || o.fixed) return; const a = kind === 'C' ? o._jC : o._jN; a[0] += sg * JN[0]; a[1] += sg * JN[1]; a[2] += sg * JN[2]; if (kind === 'C') { o._jC[0] += sg * c.jt[0]; o._jC[1] += sg * c.jt[1]; o._jC[2] += sg * c.jt[2]; } else { o._jF[0] += sg * c.jt[0]; o._jF[1] += sg * c.jt[1]; o._jF[2] += sg * c.jt[2]; } };
    if (c.pair) { rec(c.A, -1, 'C'); rec(c.B, 1, 'C'); }
    else rec(c.B, 1, 'N');
    if (c.belt) { s.wbelt = (s.wbelt || 0) + dot(c.jt, c.belt); c.B._belt = true; s._diss = true; }
    if (c.kin) { c.B._kin = true; if (c.pair && c.A) c.A._kin = true; s._diss = true; }
    if (c.jn > 0 && (c.slide || !(c.mu && (c.mu.s > 0 || c.mu.k > 0)))) c.B._slid = true;   /* 摩擦のない面をすべるときも、エネルギーが保たれるように直す */
    if (c.A && c.A.mover) c.B._mvc = true;
  }
  /* 位置：めりこみをもどす。剛体は回転もふくめて動かし、動かしたぶんを同じ物体のほかの接触のめりこみにも反映する */
  const live = o => o && !o.mover && !o.fixed && !o.held && !o.axW;
  const byB = new Map(), add = (o, c) => { if (!live(o)) return; if (!byB.has(o)) byB.set(o, []); byB.get(o).push(c); };
  /* 棒・糸つきの物体がはね返る瞬間は、位置を押しもどさない（棒の向きがずれて、エネルギーが合わなくなるため）。はね返る速さで自然に離れる */
  for (const c of G) { c._pen = LK.length && c.bnc >= 0.5 ? 0 : c.pen; add(c.A, c); add(c.B, c); }
  const posK = (o, r, n) => { if (!live(o)) return 0; let k = 1 / o.m; if (r && labRot(o)) { const rn = cross(r, n); k += dot(rn, labIinv(o, rn)); } return k; };
  const grd = new Set(); if (heavy) for (const c of G) if (!c.pair && c.n[1] > 0.5) grd.add(c.B);
  let deep = false;   /* 回転もふくめてもどすのは、深くめりこんだときだけ（ふだんは平行に動かす。積み重ねがかたむいていかない） */
  const move = (o, sg, r, n, lam) => {
    if (!live(o)) return;
    const dx = [sg * n[0] * lam / o.m, sg * n[1] * lam / o.m, sg * n[2] * lam / o.m];
    o.x += dx[0]; o.y += dx[1]; o.z += dx[2];
    let th = [0, 0, 0];
    if (r && labRot(o) && deep) { th = labIinv(o, cross(r, n)); th = [th[0] * sg * lam, th[1] * sg * lam, th[2] * sg * lam]; o.qt = qnorm(qmul([th[0] / 2, th[1] / 2, th[2] / 2, 0], o.qt).map((x, i) => x + o.qt[i])); }
    for (const d of byB.get(o)) {
      const rd = d.A === o ? d.rA : d.rB, w = rd ? cross(th, rd) : [0, 0, 0];
      const u = dot(d.n, [dx[0] + w[0], dx[1] + w[1], dx[2] + w[2]]);
      d._pen -= d.B === o ? u : -u;
    }
  };
  for (let it = 0; it < 6; it++) {
    let worst = 0;
    for (const c of G) {
      if (c._pen <= 0.0003) continue;
      if (c.pair && c.e < 1) s._diss = true;   /* 押しもどしで変わる位置エネルギーも、熱との帳じりに入れる */
      worst = Math.max(worst, c._pen);
      /* 重さが大きくちがうとき：床に支えられた軽い物体は動かさず、上の重い物体のほうを押し上げる（軽い物体を床に押しこまないように） */
      if (heavy && c.pair && c.A) { const ga = grd.has(c.A), gb = grd.has(c.B); if (ga !== gb && live(ga ? c.B : c.A)) { deep = false; const o = ga ? c.B : c.A; move(o, ga ? 1 : -1, ga ? c.rB : c.rA, c.n, (c._pen - 0.0002) * o.m); continue; } }
      deep = c._pen > 0.004;
      const k = deep ? posK(c.A, c.rA, c.n) + posK(c.B, c.rB, c.n) : (live(c.A) ? 1 / c.A.m : 0) + (live(c.B) ? 1 / c.B.m : 0); if (k <= 0) continue;
      const lam = (c._pen - 0.0002) * (deep ? 0.8 : 1) / k;
      move(c.A, -1, c.rA, c.n, lam); move(c.B, 1, c.rB, c.n, lam);
    }
    if (worst < 0.0005) break;
  }
  /* 静止摩擦で止まっている剛体（面だけで支えられ、どの接触もすべっていない）は、このステップで面に沿ってずれた分をもどす */
  const sb = new Map();
  for (const c of G) { if (c.pair) { if (c.jn > 0) { if (c.A) sb.set(c.A, false); sb.set(c.B, false); } continue; } if (!labRot(c.B) || c.B.fixed || c.B.held) continue; if (c.kin || c.belt || c.A || c.target > 0) { sb.set(c.B, false); continue; }   /* 動くもの（台）の上では、ずれをもどさない */ if (c.jn > 0 && sb.get(c.B) !== false) sb.set(c.B, sb.get(c.B) && sb.get(c.B).jn > c.jn ? sb.get(c.B) : c); }
  for (const [b, c] of sb) {
    if (!c) continue;
    const w = Math.hypot(b.wv[0], b.wv[1], b.wv[2]) * labHM(b), v = Math.hypot(b.vx, b.vy, b.vz);
    if (w > 0.05 || v > 0.05 || c.mu.s <= 0) continue;
    const d = [b.x - b._xs, b.y - b._ys, b.z - b._zs], dn = dot(d, c.n);
    b.x -= d[0] - c.n[0] * dn; b.y -= d[1] - c.n[1] * dn; b.z -= d[2] - c.n[2] * dn;
    b._stuck = true;
  }
  /* 静止摩擦で止まっている質点は、このステップで面に沿ってずれた分ももどす（斜面をじわじわ下がらないように） */
  for (const c of G) {
    const b = c.B;
    if (c.pair || c.kin || c.belt || labRot(b) || b._stuckDone || c.jn <= 0 || c.mu.s <= 0 || c.target > 0) continue;
    const vt = [b.vx - c.n[0] * (b.vx * c.n[0] + b.vy * c.n[1] + b.vz * c.n[2]), b.vy - c.n[1] * (b.vx * c.n[0] + b.vy * c.n[1] + b.vz * c.n[2]), b.vz - c.n[2] * (b.vx * c.n[0] + b.vy * c.n[1] + b.vz * c.n[2])];
    if (Math.hypot(vt[0], vt[1], vt[2]) > 0.02 || c.A) continue;
    const d = [b.x - b._xs, b.y - b._ys, b.z - b._zs], dn = dot(d, c.n);
    b.x -= d[0] - c.n[0] * dn; b.y -= d[1] - c.n[1] * dn; b.z -= d[2] - c.n[2] * dn;
    b._stuck = true; b._stuckDone = true;
  }
}

/* ----- 糸と滑車（滑車の面は xy 平面。奥行きの差は、まっすぐな部分の長さに入れる） ----- */
labStringPath.d3 = true;
function labStringPath(s, l) {
  const A = labPos(s, l.a), B = labPos(s, l.b);
  if (!A || !B) return null;
  const N = [{ x: A.x, y: A.y, z: A.z, r: 0, rho: 0, o: A, mov: l.a.kind === 'body' }];
  for (const v of l.via || []) { const o = labPos(s, v); if (!o) return null; N.push({ x: o.x, y: o.y, z: o.z, r: o.r, rho: 0, o, mov: v.kind === 'body' }); }
  N.push({ x: B.x, y: B.y, z: B.z, r: 0, rho: 0, o: B, mov: l.b.kind === 'body' });
  const n = N.length;
  for (let i = 1; i < n - 1; i++) {
    const P = N[i], Q0 = N[i - 1], Q1 = N[i + 1];
    const cr = (P.x - Q0.x) * (Q1.y - P.y) - (P.y - Q0.y) * (Q1.x - P.x);
    P.sg = cr <= 0 ? 1 : -1; P.rho = P.r * P.sg;
  }
  const S = [];
  let len = 0;
  for (let i = 0; i < n - 1; i++) {
    const P = N[i], Q = N[i + 1];
    const dx = Q.x - P.x, dy = Q.y - P.y, D = Math.hypot(dx, dy) || 1e-9, dl = Q.rho - P.rho;
    const th = Math.atan2(dy, dx) + Math.asin(clamp(dl / D, -1, 1));
    const tx = Math.cos(th), ty = Math.sin(th);
    const L2 = Math.sqrt(Math.max(0, D * D - dl * dl)), dz = Q.z - P.z, L = Math.hypot(L2, dz) || 1e-9;
    S.push({ x1: P.x - P.rho * ty, y1: P.y + P.rho * tx, z1: P.z, x2: Q.x - Q.rho * ty, y2: Q.y + Q.rho * tx, z2: Q.z, t: [tx * L2 / L, ty * L2 / L, dz / L], L, tx, ty });
    len += L;
  }
  const arcs = [];
  for (let i = 1; i < n - 1; i++) {
    const P = N[i], a = S[i - 1], b = S[i];
    const turn = Math.atan2(a.tx * b.ty - a.ty * b.tx, a.tx * b.tx + a.ty * b.ty);
    let sw = P.sg > 0 ? -turn : turn;
    if (sw < -Math.PI / 2) sw += 2 * Math.PI; else if (sw < 0) sw = 0;
    len += P.r * sw;
    arcs.push({ cx: P.x, cy: P.y, cz: P.z, r: P.r, a0: Math.atan2(a.y2 - P.y, a.x2 - P.x), sw, sg: P.sg });
  }
  const Gr = [];
  const add = (o, g) => { const e = Gr.find(q => q.o === o); if (e) { e.g[0] += g[0]; e.g[1] += g[1]; e.g[2] += g[2]; } else Gr.push({ o, g: g.slice() }); };
  if (N[0].mov) add(N[0].o, S[0].t.map(x => -x));
  for (let i = 1; i < n - 1; i++) if (N[i].mov) add(N[i].o, [S[i - 1].t[0] - S[i].t[0], S[i - 1].t[1] - S[i].t[1], S[i - 1].t[2] - S[i].t[2]]);
  if (N[n - 1].mov) add(N[n - 1].o, S[n - 2].t);
  return { N, S, arcs, len, G: Gr };
}
function labLinkLen(s, l) {
  if (l.type === 'string') { const P = labStringPath(s, l); return P ? P.len : 0; }
  const A = labPos(s, l.a), B = labPos(s, l.b);
  return A && B ? Math.hypot(B.x - A.x, B.y - A.y, B.z - A.z) : 0;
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
    if (vr > 0) { const j = vr / W; e.imp(g, j); if (eh) eh.imp(h, j); if (vr > 0.02) { s._diss = true; } }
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
    for (const b of S) { if (b._xs === undefined || b.fixed || b.held || b.att) continue; b.x = b._xs; b.y = b._ys; b.vx = b.vy = 0; b.z = b._zs; b.vz = 0; s._diss = true; }
  }
}
function labSolveString(s, l) {
  const P = labStringPath(s, l); if (!P) return 0;
  const C = P.len - l.L0; if (C <= 0) return 0;
  let W = 0; const E = [];
  for (const q of P.G) { const e = labEff(s, q.o); if (!e) continue; E.push([e, q.g]); W += e.k(q.g); }
  if (W < 1e-12) return 0;
  const lam = C / W;
  for (const [e, g] of E) e.move(g, lam);
  let ld = 0;
  for (const [e, g] of E) ld += dot(g, e.vel());
  if (ld <= 0) return C;
  const jn = ld / W;
  if (!l._jp && jn * W > 0.05) s._diss = true;
  for (const [e, g] of E) e.imp(g, jn);
  l._j += jn;
  return Math.max(C, ld * (s._dt || 0));
}

/* ----- 重心の高さを変える（ブランコ） ----- */
function labCgEnds(s, l) {
  if (!l || !l.cg || l.type === 'spring') return null;
  const A = labPos(s, l.a), B = labPos(s, l.b); if (!A || !B) return null;
  const fa = l.a.kind !== 'body' || A.fixed, fb = l.b.kind !== 'body' || B.fixed;
  if (fa === fb) return null;
  return fb ? { A: B, B: A } : { A, B };
}
function labCgSet(s, p, l, up, auto) {
  const E = labCgEnds(s, l); if (!E) return;
  const { A, B } = E, Lnew = Math.max(0.1, up ? l.Lb - (l.dl || 0) : l.Lb);
  l._up = !!up;
  if (Math.abs(Lnew - l.L0) < 1e-9) return;
  const r = [B.x - A.x, B.y - A.y, B.z - A.z], d = Math.hypot(...r) || 1e-9, u = r.map(x => x / d);
  const E0 = labKE(B) + labU(B, p);
  const v = [B.vx, B.vy, B.vz], vr = dot(v, u), vt = [v[0] - u[0] * vr, v[1] - u[1] * vr, v[2] - u[2] * vr], k = d / Lnew;   /* 角運動量が保存される */
  B.x = A.x + u[0] * Lnew; B.y = A.y + u[1] * Lnew; B.z = A.z + u[2] * Lnew; B.vx = vt[0] * k; B.vy = vt[1] * k; B.vz = vt[2] * k;
  l.L0 = Lnew; B.contact = {};
  if (!s.t && !auto) labMarkInitial(B);
  else s.wpump = (s.wpump || 0) + labKE(B) + labU(B, p) - E0;
}
function labCgAuto(s, p) {
  for (const l of s.links) {
    if (!l.cgm || l.cgm === 'manual') continue;
    const E = labCgEnds(s, l); if (!E || E.B.held) continue;
    if (l.cgm === 'period') {
      const T = Math.max(0.05, l.cgT || 1), ph = ((s.t || 0) / T + (l.cgP || 0) / 360) % 1, up = ph < 0.5;
      if (up !== !!l._up) labCgSet(s, p, l, up, true);
      continue;
    }
    /* 最下点：上下の速さが下向き → 上向き。振れの端：上向き → 下向き */
    const vy = E.B.vy;
    let ev = null;
    if (l._vy !== undefined) { if (l._vy < 0 && vy >= 0) ev = 'bottom'; else if (l._vy > 0 && vy <= 0) ev = 'end'; }
    l._vy = vy;
    if (ev) labCgSet(s, p, l, (ev === 'bottom') === (l.cgm === 'swing'), true);
  }
}

/* ----- 水槽と蛇口（簡単な式：水面は平ら） ----- */
const labVol = b => (b.shape === 'box' ? 8 * labHX(b) * labHY(b) * labHZ(b) : 4 / 3 * Math.PI * b.r ** 3);
function labTankOf(s, b) {
  for (const t of s.tanks) if (!t.fl && b.x > t.x && b.x < t.x + t.w && Math.abs(b.z - t.z) < t.d / 2 && b.y - b.r < t.y + t.h + 0.05 && b.y + b.r > t.y) return t;
  return (s.curves.length ? poolTankOf(s, b) : null) || (s.fsurfs && s.fsurfs.length ? fsTankOf(s, b) : null);
}
const labDepth = t => (t.fl && t._flLvl !== undefined ? Math.max(0, t._flLvl - t.y) : Math.min(t.h, t.lvl + (t._disp || 0)));
const labSurf = t => t.y + labDepth(t);
/* 水面 y0 より下にある部分の体積と、その重心（浮心） */
function labSub(b, y0) {
  if (b.shape === 'box' && (labRot(b) || b.qt)) {
    const hx = labHX(b), hy = labHY(b), hz = labHZ(b), N = 5;
    let n = 0, cx = 0, cy = 0, cz = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) {
      const r = qrot(b.qt, ((i + 0.5) / N * 2 - 1) * hx, ((j + 0.5) / N * 2 - 1) * hy, ((k + 0.5) / N * 2 - 1) * hz);
      if (b.y + r[1] <= y0) { n++; cx += r[0]; cy += r[1]; cz += r[2]; }
    }
    const V = labVol(b) * n / (N * N * N);
    return n ? { V, c: [b.x + cx / n, b.y + cy / n, b.z + cz / n] } : { V: 0, c: [b.x, b.y, b.z] };
  }
  const r = b.r, u = clamp(y0 - (b.y - r), 0, 2 * r);
  return { V: Math.PI * u * u * (3 * r - u) / 3, c: [b.x, b.y - r + u * 0.6, b.z] };
}
function labWater(s, p, b) {
  const t = labTankOf(s, b); if (!t) return null;
  const S = labSub(b, labSurf(t)); if (S.V <= 0) return null;
  const fr = S.V / labVol(b), A = b.shape === 'box' ? 4 * labHX(b) * labHZ(b) : Math.PI * b.r * b.r;
  const sp = Math.hypot(b.vx, b.vy, b.vz), dt = s._dt || 1 / 480;
  const c = Math.min(t.rho * A * (0.5 * t.cd * sp + 0.5) * fr, 0.8 * b.m / dt);
  const by = t.rho * p.g * S.V;
  const out = { t, V: S.V, fr, by, c, at: S.c };
  if (labRot(b)) {
    const r = [S.c[0] - b.x, S.c[1] - b.y, S.c[2] - b.z];
    out.tq = cross(r, [0, by, 0]);
    const I = labIb(b), Im = Math.max(I[0], I[1], I[2]);
    out.cw = Math.min(c * (labHX(b) ** 2 + b.r * b.r) / 3, 0.8 * Im / dt);
  }
  return out;
}
function labWaterForces(s, p, heatDt) {
  if (s._flFD && s._flFD.length) for (const b of s.bodies) {
    if (!b._flOn || b.fixed) { b._flFw = null; continue; }
    const f = flBodyForce(s, b); b._flFw = f; if (!f || b.held) continue;
    b.fox += f.F[0]; b.foy += f.F[1]; b.foz += f.F[2];
    const rot = labRot(b);
    if (rot) { b.tq[0] += f.T[0]; b.tq[1] += f.T[1]; b.tq[2] += f.T[2]; }
    if (heatDt) s.wwater = (s.wwater || 0) + (f.F[0] * b.vx + f.F[1] * b.vy + f.F[2] * b.vz + (rot ? f.T[0] * b.wv[0] + f.T[1] * b.wv[1] + f.T[2] * b.wv[2] : 0)) * heatDt;
  }
  if (!s.tanks.length && !s.curves.some(c => c._pool && c._pool.V > 0) && !(s.fsurfs || []).some(f => f._pools)) return;
  for (const b of s.bodies) {
    b._wV = 0; b._wt = null;
    if (b.fixed || b.held) continue;
    const w = labWater(s, p, b); if (!w) continue;
    b._wV = w.V; b._wt = w.t;
    if (w.tq) { b.tq[0] += w.tq[0] - w.cw * b.wv[0]; b.tq[1] += w.tq[1] - w.cw * b.wv[1]; b.tq[2] += w.tq[2] - w.cw * b.wv[2]; }
    b.fox += -w.c * b.vx; b.foy += w.by - w.c * b.vy; b.foz += -w.c * b.vz;
    if (heatDt) { s._diss = true; s.wwater = (s.wwater || 0) + w.by * b.vy * heatDt; }
  }
}
function labWaterStep(s, p, dt) {
  const drops = s.drops;
  if (s.faucets.length || drops.length || s.curves.some(c => c.wl0 || (c._pool && c._pool.V > 0))) poolStep(s, p, dt);
  if (s.fsurfs && s.fsurfs.some(f => f.wl0 || f._pools)) fsPoolStep(s);
  if (!s.tanks.length && !s.faucets.length && !drops.length) return;
  for (const t of s.tanks) {
    if (t.fl) continue;   /* 流体として計算する水槽は、水そのものを計算している */
    let V = 0; for (const b of s.bodies) if (b._wt === t) V += b._wV || 0;
    t._disp = V / (t.w * t.d);
    if (t.lvl + t._disp > t.h) t.lvl = Math.max(0, t.h - t._disp);
    const hh = labDepth(t) - 0.1;
    if (t.hole > 0 && hh > 0 && p.g > 0) {
      const v = Math.sqrt(2 * p.g * hh), Q = t.hole * 1e-4 * v;
      t.lvl = Math.max(0, t.lvl - Q * dt / (t.w * t.d)); t._qout = Q; t._vout = v;
      t._hT = (t._hT || 0) + dt;
      if (t._hT >= LAB_DROP_DT) { t._hT -= LAB_DROP_DT; s._nd = ((s._nd || 0) + 0.618034) % 1; if (drops.length < 1500) drops.push({ x: t.x + t.w + 0.07, y: t.y + 0.1, z: t.z + (s._nd - 0.5) * Math.min(0.16, Math.sqrt(t.hole) * 0.012), vx: v, vy: 0, vz: 0, dv: Q * LAB_DROP_DT, st: 1 }); }
    } else { t._qout = 0; t._vout = 0; }
  }
  for (const f of s.faucets) {
    if (!f.on || f.rate <= 0) continue;
    if (s._flFD && flm.fset && flm.fset.has(f.id)) continue;   /* 流体の蛇口：水は流体の計算の中で出す */
    f._t = (f._t || 0) + dt;
    while (f._t >= LAB_DROP_DT) {
      f._t -= LAB_DROP_DT;
      s._nd = ((s._nd || 0) + 0.618034) % 1;
      const a = s._nd * TAU, rr = 0.003;
      if (drops.length < 1500) drops.push({ x: f.x + Math.cos(a) * rr, y: f.y - 0.04, z: f.z + Math.sin(a) * rr, vx: 0, vy: -1.2, vz: 0, dv: f.rate * 1e-3 * LAB_DROP_DT, st: 1 });
    }
  }
  const g = p.g;
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.vy -= g * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
    let gone = (p.floor && d.y < 0) || d.y < -2 || d.x < -3 || d.x > LAB_W + 3 || Math.abs(d.z) > 8;
    if (!gone) for (const t of s.tanks) {
      if (d.y < t.y - 0.05 || d.y > t.y + t.h + 0.02 || Math.abs(d.z - t.z) > t.d / 2 + 0.03) continue;
      if (d.x > t.x && d.x < t.x + t.w && Math.abs(d.z - t.z) < t.d / 2) {
        if (t.fl) { if (d.y < t.y + t.h) { flDropIn(t, d); gone = true; break; } continue; }
        if (d.y <= Math.max(labSurf(t), t.y + 0.01)) { t.lvl = Math.min(Math.max(0, t.h - (t._disp || 0)), t.lvl + d.dv / (t.w * t.d)); gone = true; break; }
      } else if (Math.abs(d.x - t.x) < 0.03 || Math.abs(d.x - t.x - t.w) < 0.03) { gone = true; break; }
    }
    if (!gone) for (const b of s.bodies) {
      if (sq(d.x - b.x) + sq(d.y - b.y) + sq(d.z - b.z) > b.r * b.r) continue;
      gone = true;
      if (b.fixed || b.held) break;
      const md = 1000 * d.dv, mu = md * b.m / (md + b.m), K0 = labKE(b);
      b.vx += mu * (d.vx - b.vx) / b.m; b.vy += mu * (d.vy - b.vy) / b.m; b.vz += mu * (d.vz - b.vz) / b.m;
      s.wwater = (s.wwater || 0) + labKE(b) - K0;
      break;
    }
    if (!gone) crsDrop(s, d);
    if (!gone && s.curves.length && poolDrop(s, d) === 'gone') gone = true;
    if (!gone && s.segs.length) segDrop(s, d);
    if (!gone && s.fsurfs && s.fsurfs.length && fsDrop(s, d) === 'gone') gone = true;
    if (gone) { drops[i] = drops[drops.length - 1]; drops.pop(); }
  }
}

/* ----- コースにたまる水（簡単な式：水面は平ら）。曲線のくぼみ（回転面はお椀・じょうごなど）に、上から落ちた水がたまる ----- */
const POOL_RHO = 1000, POOL_CD = 0.8;
/* くぼみの形：断面（ローカル座標の折れ線）と、水位 h → 体積 V の表 */
function poolGeom(c) {
  if (c.mvM || c.noWater) return null;
  const sf = crvSf(c), key = (sf.rev ? 'r' : 'c') + (sf.rev ? c._rkey : labCurvePoly(c) && c._key) + '|' + c.d;
  if (c._pg && c._pg.key === key) return c._pg;
  let P = sf.poly.pts.slice();
  const rev = sf.rev;
  if (rev && P.length && P[0][0] > P[P.length - 1][0]) P = P.reverse();
  let im = 0; for (let i = 1; i < P.length; i++) if (P[i][1] < P[im][1] - 1e-9) im = i;
  const ymin = P[im][1];
  let hl = -Infinity, hr = -Infinity, il = 0, ir = P.length - 1;
  for (let i = 0; i <= im; i++) if (P[i][1] >= hl) { hl = P[i][1]; il = i; }
  for (let i = im; i < P.length; i++) if (P[i][1] > hr) { hr = P[i][1]; ir = i; }
  const axisSide = rev && P[0][0] - sf.ax < 0.08;   // 回転面の軸の側は、水がこぼれない
  if (axisSide) hl = Infinity;
  const hmax = Math.min(hl, hr);
  const g = { key, rev, P, im, ymin, hmax, ok: hmax > ymin + 0.01, lipR: hr <= hl, lip: hr <= hl ? P[ir] : P[il], ax: sf.ax, d: c.d, hs: [], Vs: [] };
  if (g.ok) {
    const N = 80;
    for (let k = 0; k <= N; k++) { const h = ymin + (hmax - ymin) * k / N, R = poolSpan(g, h); g.hs.push(h); g.Vs.push(R.V); }
    g.Vmax = g.Vs[N]; g.span = poolSpan(g, hmax);
  }
  c._pg = g; return g;
}
/* 水位 h のときの、水面の左右の端と体積 */
function poolSpan(g, h) {
  const P = g.P, im = g.im;
  let xl = P[0][0], xr = P[P.length - 1][0], i0 = 0, i1 = P.length - 1;
  for (let i = im; i > 0; i--) if (P[i - 1][1] >= h) { const a = P[i - 1], b = P[i], t = (h - a[1]) / ((b[1] - a[1]) || 1e-12); xl = a[0] + (b[0] - a[0]) * clamp(t, 0, 1); i0 = i; break; }
  for (let i = im; i < P.length - 1; i++) if (P[i + 1][1] >= h) { const a = P[i], b = P[i + 1], t = (h - a[1]) / ((b[1] - a[1]) || 1e-12); xr = a[0] + (b[0] - a[0]) * clamp(t, 0, 1); i1 = i; break; }
  /* 体積：断面で、水面より下・面より上の部分（回転面は 2πr をかけて足す） */
  const pts = [[xl, h]]; for (let i = i0; i <= i1; i++) pts.push(P[i]); pts.push([xr, h]);
  let V = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dx = b[0] - a[0]; if (Math.abs(dx) < 1e-12) continue;
    const da = Math.max(0, h - a[1]), db = Math.max(0, h - b[1]);
    if (g.rev) { const ra = a[0] - g.ax, rb = b[0] - g.ax; V += 2 * Math.PI * dx * (da * ra + db * rb) / 2; }
    else V += dx * (da + db) / 2 * g.d;
  }
  if (g.rev && g.P[0][0] - g.ax < 0.08) { /* 軸から最初の点までの円板 */ const r0 = P[0][0] - g.ax; if (r0 > 0) V += Math.PI * r0 * r0 * Math.max(0, h - P[0][1]); }
  return { xl, xr, V: Math.abs(V), pts };
}
function poolLevel(g, V) {
  if (V <= 0) return g.ymin;
  const Vs = g.Vs, hs = g.hs; if (V >= g.Vmax) return g.hmax;
  let k = 1; while (k < Vs.length - 1 && Vs[k] < V) k++;
  const t = (V - Vs[k - 1]) / ((Vs[k] - Vs[k - 1]) || 1e-12); return hs[k - 1] + (hs[k] - hs[k - 1]) * t;
}
const poolVolAt = (g, h) => (h <= g.ymin ? 0 : poolSpan(g, Math.min(h, g.hmax)).V);
/* 物体がこのくぼみの水の中にあるか（簡単な式の水槽と同じに扱うための「水槽」） */
function poolTankOf(s, b) {
  for (const c of s.curves) {
    const P = c._pool; if (!P || !(P.V > 0)) continue;
    const sf = crvSf(c), L = crvToL(sf, b.x, b.y, b.z), hb = b.shape === 'box' ? labHM(b) : b.r;
    if (b.y - hb > P.y + 0.02) continue;
    if (!sf.rev && Math.abs(L[2] - c.z) > c.d / 2) continue;
    if (L[0] < P.xl - 0.02 || L[0] > P.xr + 0.02) continue;
    return P;
  }
  return null;
}
/* 水の出入り：落ちてきた水滴を受け止める・あふれた分をこぼす・物体が押しのけた分だけ水位が上がる */
function poolStep(s, p, dt) {
  for (const c of s.curves) {
    const g = crsMoved(c) ? null : poolGeom(c);
    if (!g || !g.ok) { c._pool = null; continue; }
    const P = c._pool || (c._pool = { V: poolVolAt(g, g.ymin + (c.wl0 || 0)), lvl: 0, h: 1e9, _disp: 0, rho: POOL_RHO, cd: POOL_CD, isPool: true, c, spill: 0 });
    let Vd = 0; for (const b of s.bodies) if (b._wt === P) Vd += b._wV || 0;
    if (P.V + Vd > g.Vmax) { const ex = P.V + Vd - g.Vmax; P.V = Math.max(0, P.V - ex); P.spill += ex; }
    P.y = poolLevel(g, P.V + Vd); P.depth = P.y - g.ymin;
    const sp = poolSpan(g, P.y); P.xl = sp.xl; P.xr = sp.xr;
    /* あふれた水は、ふちから水滴にしてこぼす */
    const dv0 = 2e-4;
    while (P.spill >= dv0 && s.drops.length < 1500) {
      P.spill -= dv0; s._nd = ((s._nd || 0) + 0.618034) % 1;
      const sf = crvSf(c), lx = g.lip[0] + (g.lipR ? 0.03 : -0.03), ly = g.lip[1] + 0.03;
      let L = [lx, ly, c.z + (s._nd - 0.5) * c.d * 0.9];
      if (sf.rev) { const a = s._nd * TAU; L = [lx, ly, c.z, [Math.cos(a), Math.sin(a)]]; }
      const W = crvToW(sf, L[0], L[1], L[2], L), vdir = crvNW(sf, g.lipR ? 1 : -1, 0, 0, L);
      s.drops.push({ x: W[0], y: W[1], z: W[2], vx: vdir[0] * 0.5, vy: 0, vz: vdir[2] * 0.5, dv: dv0 });
    }
  }
}
/* 水滴が曲線・直線の面に当たったとき：くぼみの上なら水にする。そうでなければ面に沿って流れる */
function poolDrop(s, d) {
  for (const c of s.curves) {
    if (c.mvM || crsMoved(c)) continue;
    const sf = crvSf(c), L = crvToL(sf, d.x, d.y, d.z);
    if (!sf.rev && Math.abs(L[2] - c.z) > c.d / 2) continue;
    { const bb = labPolyBox(sf.poly); if (L[0] < bb[0] - 0.4 || L[0] > bb[1] + 0.4 || L[1] < bb[2] - 0.4 || L[1] > bb[3] + 0.4) continue; }   // 遠い曲線はとばす
    const P = c._pool, g = c._pg;
    /* くぼみの水面の上に落ちた */
    if (P && g && g.ok && L[0] >= P.xl && L[0] <= P.xr && L[1] <= Math.max(P.y, g.ymin) + 0.01 && L[1] > g.ymin - 0.3) {
      const cp = labPolyClosest(sf.poly, L[0], L[1]);
      if (cp && (cp.cy <= L[1] + 0.05 || Math.hypot(L[0] - cp.cx, L[1] - cp.cy) < 0.08)) { P.V += d.dv; return 'gone'; }
    }
    const cp = labPolyClosest(sf.poly, L[0], L[1]);
    if (!cp) continue;
    const dd = Math.hypot(L[0] - cp.cx, L[1] - cp.cy);
    if (dd > 0.04) continue;
    /* くぼみの中（水がまだない）に当たった */
    if (g && g.ok && P && cp.cx >= g.span.xl - 1e-6 && cp.cx <= g.span.xr + 1e-6 && cp.cy <= g.hmax) { P.V += d.dv; return 'gone'; }
    /* 面に沿って流れる：面に垂直な速さを消し、面の外へ出す */
    let nx = -cp.ty, ny = cp.tx; if ((L[0] - cp.cx) * nx + (L[1] - cp.cy) * ny < 0) { nx = -nx; ny = -ny; }
    const n = crvNW(sf, nx, ny, 0, L), vn = d.vx * n[0] + d.vy * n[1] + d.vz * n[2];
    if (vn < 0) { d.vx -= vn * n[0]; d.vy -= vn * n[1]; d.vz -= vn * n[2]; }
    const q = crvToW(sf, cp.cx + nx * 0.04, cp.cy + ny * 0.04, sf.rev ? sf.z : L[2], L); d.x = q[0]; d.y = q[1]; d.z = q[2];
    return 'slide';
  }
  return null;
}
/* 直線の面に当たった水滴は、面に沿って流れる */
function segDrop(s, d) {
  for (const sg of s.segs) {
    const F = segFrame(sg), r = [d.x - F.C[0], d.y - F.C[1], d.z - F.C[2]], a = r[0] * F.u[0] + r[1] * F.u[1] + r[2] * F.u[2], b = r[0] * F.v[0] + r[1] * F.v[1] + r[2] * F.v[2];
    if (Math.abs(a) > F.hu || Math.abs(b) > F.hv) continue;
    let h = r[0] * F.n[0] + r[1] * F.n[1] + r[2] * F.n[2]; if (Math.abs(h) > 0.04) continue;
    const sg1 = h >= 0 ? 1 : -1, n = [F.n[0] * sg1, F.n[1] * sg1, F.n[2] * sg1], vn = d.vx * n[0] + d.vy * n[1] + d.vz * n[2];
    if (vn < 0) { d.vx -= vn * n[0]; d.vy -= vn * n[1]; d.vz -= vn * n[2]; }
    const k = 0.04 - Math.abs(h); d.x += n[0] * k; d.y += n[1] * k; d.z += n[2] * k;
    if (sg.belt) { /* ベルトの上では運ばれる */ const bv = sg.belt; d.vx += (F.u[0] * bv - d.vx) * 0.2; d.vz += (F.u[2] * bv - d.vz) * 0.2; }
    return true;
  }
  return false;
}
/* ----- 自由曲面：制御点（格子に並んだ点、それぞれ x・y・z に動かせる）をなめらかにつないだ面（Catmull–Rom の双 3 次）。
   点を横に動かせば、オーバーハングやトンネルのように重なる形も作れる。局所座標 (u, y, v) は中心 (x, z) からのずれ（回す前） ----- */
function labFsurfNew(s, o) {
  const f = Object.assign({ x: 5, z: 0, y: 0.5, w: 4, d: 4, nx: 7, nz: 7, ry: 0, mu: 0, muk: undefined }, o, { id: o && o.id ? o.id : labId(s, 'm') });
  f.nx = clamp(Math.round(f.nx), 3, 15); f.nz = clamp(Math.round(f.nz), 3, 15);
  const N = f.nx * f.nz;
  if (!Array.isArray(f.ps) || f.ps.length !== 3 * N) {
    const hs = Array.isArray(f.hs) && f.hs.length === N ? f.hs : null;
    f.ps = []; for (let j = 0; j < f.nz; j++) for (let i = 0; i < f.nx; i++) f.ps.push(-f.w / 2 + f.w * i / (f.nx - 1), hs ? +hs[j * f.nx + i] : f.y, -f.d / 2 + f.d * j / (f.nz - 1));
  }
  f.ps = f.ps.map(Number); delete f.hs;
  f.sig = Number.isFinite(+f.sig) && +f.sig ? clamp(+f.sig, -100, 100) : undefined;
  f.wl0 = +f.wl0 || undefined;
  s.fsurfs.push(f); return f;
}
const crW = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
const crD = (p0, p1, p2, p3, t) => 0.5 * ((-p0 + p2) + 2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * t + 3 * (-p0 + 3 * p1 - 3 * p2 + p3) * t * t);
/* 端の外側の点は、端の点を延長して作る（端でも面がまっすぐのびる） */
function fsCP(f, i, j, k) {
  const ci = clamp(i, 0, f.nx - 1), cj = clamp(j, 0, f.nz - 1), P = (a, b) => f.ps[3 * (b * f.nx + a) + k];
  let v = P(ci, cj);
  if (i < 0) v = 2 * P(0, cj) - P(1, cj); else if (i > f.nx - 1) v = 2 * P(f.nx - 1, cj) - P(f.nx - 2, cj);
  if (j < 0 || j > f.nz - 1) { const jj = j < 0 ? 0 : f.nz - 1, j2 = j < 0 ? 1 : f.nz - 2, Q = b => (i < 0 ? 2 * P(0, b) - P(1, b) : i > f.nx - 1 ? 2 * P(f.nx - 1, b) - P(f.nx - 2, b) : P(ci, b)); v = 2 * Q(jj) - Q(j2); }
  return v;
}
/* 面の上の点 P(s, t)（s：0〜nx−1、t：0〜nz−1）と、s・t についての傾き（局所座標） */
function fsEvalP(f, s, t) {
  s = clamp(s, 0, f.nx - 1); t = clamp(t, 0, f.nz - 1);
  const i = Math.min(Math.floor(s), f.nx - 2), j = Math.min(Math.floor(t), f.nz - 2), a = s - i, b = t - j;
  const P = [0, 0, 0], Ps = [0, 0, 0], Pt = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    const r = [], dr = [];
    for (let m = -1; m <= 2; m++) { const p0 = fsCP(f, i - 1, j + m, k), p1 = fsCP(f, i, j + m, k), p2 = fsCP(f, i + 1, j + m, k), p3 = fsCP(f, i + 2, j + m, k); r.push(crW(p0, p1, p2, p3, a)); dr.push(crD(p0, p1, p2, p3, a)); }
    P[k] = crW(r[0], r[1], r[2], r[3], b); Ps[k] = crW(dr[0], dr[1], dr[2], dr[3], b); Pt[k] = crD(r[0], r[1], r[2], r[3], b);
  }
  return { P, Ps, Pt };
}
function fsToL(f, x, z) { const ps = (f.ry || 0) * DEG, c = Math.cos(ps), s = Math.sin(ps), X = x - f.x, Z = z - f.z; return [X * c - Z * s, X * s + Z * c]; }
function fsToW(f, u, v) { const ps = (f.ry || 0) * DEG, c = Math.cos(ps), s = Math.sin(ps); return [f.x + u * c + v * s, f.z - u * s + v * c]; }
function fsDirW(f, a) { const ps = (f.ry || 0) * DEG, c = Math.cos(ps), s = Math.sin(ps); return [a[0] * c + a[2] * s, a[1], -a[0] * s + a[2] * c]; }
function fsDirL(f, a) { const ps = (f.ry || 0) * DEG, c = Math.cos(ps), s = Math.sin(ps); return [a[0] * c - a[2] * s, a[1], a[0] * s + a[2] * c]; }
/* 細かく区切った点の表（描画・最初の当たりのつけ方・水・電荷に使う） */
function fsSamples(f) {
  const key = labArrKey(f.ps) + '|' + f.nx + '|' + f.nz;   // 文字列にしないで変化を見分ける
  if (f._smp && f._smp.key === key) return f._smp;
  const S = 6, GS = (f.nx - 1) * S + 1, GT = (f.nz - 1) * S + 1, P = new Float64Array(GS * GT * 3), A = new Float64Array(GS * GT);
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let j = 0; j < GT; j++) for (let i = 0; i < GS; i++) {
    const e = fsEvalP(f, i / S, j / S), k = j * GS + i;
    P[3 * k] = e.P[0]; P[3 * k + 1] = e.P[1]; P[3 * k + 2] = e.P[2];
    /* 真上から見た面積（水に使う） */
    A[k] = Math.abs(e.Ps[2] * e.Pt[0] - e.Ps[0] * e.Pt[2]) / (S * S);
    for (let m = 0; m < 3; m++) { lo[m] = Math.min(lo[m], e.P[m]); hi[m] = Math.max(hi[m], e.P[m]); }
  }
  f._smp = { key, S, GS, GT, P, A, lo, hi };
  f._pools = null; f._qp = null;
  return f._smp;
}
/* 点 (x, y, z) にいちばん近い面の上の点。{ q, n（点の側を向く）, s, t, side } */
function fsClosest(f, x, y, z, warm) {
  const sm = fsSamples(f), L = fsToL(f, x, z), p = [L[0], y, L[1]];
  let s, t;
  if (warm) { s = warm[0]; t = warm[1]; }
  else {
    let best = Infinity, bk = 0; const P = sm.P;
    for (let j = 0; j < sm.GT; j += (j + 2 < sm.GT || j === sm.GT - 1 ? 2 : 1)) for (let i = 0; i < sm.GS; i += (i + 2 < sm.GS || i === sm.GS - 1 ? 2 : 1)) { const k = j * sm.GS + i, dx = P[3 * k] - p[0], dy = P[3 * k + 1] - p[1], dz = P[3 * k + 2] - p[2], d2 = dx * dx + dy * dy + dz * dz; if (d2 < best) { best = d2; bk = k; } }
    s = (bk % sm.GS) / sm.S; t = Math.floor(bk / sm.GS) / sm.S;
  }
  let e = fsEvalP(f, s, t);
  for (let it = 0; it < 8; it++) {
    const r = [e.P[0] - p[0], e.P[1] - p[1], e.P[2] - p[2]];
    const a = dot(e.Ps, e.Ps), b = dot(e.Ps, e.Pt), c = dot(e.Pt, e.Pt), g1 = dot(r, e.Ps), g2 = dot(r, e.Pt), det = a * c - b * b;
    if (Math.abs(det) < 1e-12) break;
    const ds = clamp(-(c * g1 - b * g2) / det, -0.5, 0.5), dt = clamp(-(a * g2 - b * g1) / det, -0.5, 0.5);
    const ns = clamp(s + ds, 0, f.nx - 1), nt = clamp(t + dt, 0, f.nz - 1);
    const done = Math.abs(ns - s) + Math.abs(nt - t) < 1e-7; s = ns; t = nt; e = fsEvalP(f, s, t);
    if (done) break;
  }
  const nn = cross(e.Ps, e.Pt), nl = Math.hypot(nn[0], nn[1], nn[2]) || 1e-12, n = [nn[0] / nl, nn[1] / nl, nn[2] / nl];
  const r = [p[0] - e.P[0], p[1] - e.P[1], p[2] - e.P[2]], side = dot(r, n) >= 0 ? 1 : -1;
  const W = fsToW(f, e.P[0], e.P[2]), nw = fsDirW(f, n);
  return { q: [W[0], e.P[1], W[1]], n: [nw[0] * side, nw[1] * side, nw[2] * side], nu: nw, s, t, side };
}
/* 遠い物体は調べない（枠の箱で判定） */
function fsNear(f, x, y, z, m) {
  const sm = fsSamples(f), L = fsToL(f, x, z);
  return L[0] > sm.lo[0] - m && L[0] < sm.hi[0] + m && y > sm.lo[1] - m && y < sm.hi[1] + m && L[1] > sm.lo[2] - m && L[1] < sm.hi[2] + m;
}
/* ひな形（いまの大きさのまま。基準の高さは f.y、点は格子にならべなおす） */
function fsPreset(f, k) {
  const hw = f.w / 2, hd = f.d / 2; f.ps = [];
  for (let j = 0; j < f.nz; j++) for (let i = 0; i < f.nx; i++) {
    const u = -hw + f.w * i / (f.nx - 1), v = -hd + f.d * j / (f.nz - 1), a = u / hw, b = v / hd, r2 = a * a + b * b;
    let h = 0, uu = u, vv = v;
    if (k === 'bowl') h = 1.2 * Math.min(1, r2);
    else if (k === 'hill') h = 1.2 * Math.exp(-2.5 * r2);
    else if (k === 'saddle') h = 0.6 + 0.6 * (a * a - b * b);
    else if (k === 'wave') h = 0.4 + 0.4 * Math.sin(Math.PI * a * 1.5);
    else if (k === 'slope') h = 1.4 * (1 - a) / 2;
    else if (k === 'trough') h = 1.0 * b * b;
    else if (k === 'tunnel') { const th = Math.PI * (1 - (i / (f.nx - 1))); uu = hw * Math.cos(th); h = hw * Math.sin(th); }   // 半円のトンネル（x の向きに曲げる）
    else if (k === 'wave2') h = 0.5 + 0.35 * Math.sin(Math.PI * a) * Math.sin(Math.PI * b);
    f.ps.push(+uu.toFixed(3), +(f.y + h).toFixed(3), +vv.toFixed(3));
  }
}
function fsResample(f, nx, nz) {
  const old = Object.assign({}, f, { ps: f.ps.slice() }), ps = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const e = fsEvalP(old, i * (f.nx - 1) / (nx - 1), j * (f.nz - 1) / (nz - 1)); ps.push(+e.P[0].toFixed(3), +e.P[1].toFixed(3), +e.P[2].toFixed(3)); }
  f.nx = nx; f.nz = nz; f.ps = ps;
}
function fsSmooth(f) {
  const P = (i, j, k) => f.ps[3 * (clamp(j, 0, f.nz - 1) * f.nx + clamp(i, 0, f.nx - 1)) + k], out = [];
  for (let j = 0; j < f.nz; j++) for (let i = 0; i < f.nx; i++) for (let k = 0; k < 3; k++) {
    const edge = (k !== 1) && (i === 0 || j === 0 || i === f.nx - 1 || j === f.nz - 1);
    out.push(+(edge ? P(i, j, k) : 0.5 * P(i, j, k) + 0.125 * (P(i - 1, j, k) + P(i + 1, j, k) + P(i, j - 1, k) + P(i, j + 1, k))).toFixed(3));
  }
  f.ps = out;
}
/* ----- 帯電した自由曲面：小さな長方形の板に分けて、それぞれを一様に帯電した板として足し合わせる ----- */
function fsPlates(f) {
  if (!f.sig) return [];
  const sm = fsSamples(f), key = sm.key + '|' + f.sig + '|' + f.x + '|' + f.z + '|' + (f.ry || 0);
  if (f._qp && f._qp.key === key) return f._qp.list;
  const ds = Math.max(1, Math.floor(18 / (f.nx - 1))), dtn = Math.max(1, Math.floor(18 / (f.nz - 1))), list = [];
  for (let j = 0; j < (f.nz - 1) * dtn; j++) for (let i = 0; i < (f.nx - 1) * ds; i++) {
    const s = (i + 0.5) / ds, t = (j + 0.5) / dtn, e = fsEvalP(f, s, t);
    const nn = cross(e.Ps, e.Pt), area = Math.hypot(nn[0], nn[1], nn[2]) / (ds * dtn); if (area < 1e-9) continue;
    const ul = Math.hypot(e.Ps[0], e.Ps[1], e.Ps[2]) || 1e-9, uL = [e.Ps[0] / ul, e.Ps[1] / ul, e.Ps[2] / ul], m = Math.hypot(nn[0], nn[1], nn[2]), nU = [nn[0] / m, nn[1] / m, nn[2] / m];
    const vL = cross(nU, uL), hu = ul / ds / 2, hv = area / (4 * hu);
    const u = fsDirW(f, uL), v = fsDirW(f, vL), n = fsDirW(f, nU), W = fsToW(f, e.P[0], e.P[2]), Cw = [W[0], e.P[1], W[1]];
    list.push({ S: [Cw[0] - u[0] * hu, Cw[1] - u[1] * hu, Cw[2] - u[2] * hu], C: Cw, L: 2 * hu, hd: hv, u, v, n, k: KC * f.sig * 1e-6, area, fs: f });
  }
  f._qp = { key, list }; return list;
}
/* ----- 自由曲面にたまる水：細かい点の格子の上で、くぼみの底から水位を上げていく（低い点から順に水に入る） ----- */
function fsBasin(f, seed) {
  const sm = fsSamples(f), GS = sm.GS, GT = sm.GT, N = GS * GT, P = sm.P;
  const pools = f._pools || (f._pools = new Map());
  if (pools.has(seed)) return pools.get(seed);
  const Y = k => P[3 * k + 1], inQ = new Uint8Array(N), order = [], levels = [];
  const heap = [seed]; inQ[seed] = 1;
  const push = k => { heap.push(k); let i = heap.length - 1; while (i > 0) { const pa = (i - 1) >> 1; if (Y(heap[pa]) <= Y(heap[i])) break; [heap[pa], heap[i]] = [heap[i], heap[pa]]; i = pa; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && Y(heap[l]) < Y(heap[m])) m = l; if (r < heap.length && Y(heap[r]) < Y(heap[m])) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  let lev = Y(seed), spill = -1, hmax = Infinity;
  while (heap.length) {
    const k = pop(), y = Y(k), i = k % GS, j = (k / GS) | 0;
    /* 今の水位より低い点に出た：峠をこえて、別のくぼみへ流れ出す */
    if (y < lev - 1e-6) { hmax = lev; spill = k; break; }
    lev = Math.max(lev, y);
    /* 面の端に着いた：そこから外へこぼれる */
    if (i === 0 || j === 0 || i === GS - 1 || j === GT - 1) { hmax = lev; spill = k; order.push(k); levels.push(lev); break; }
    order.push(k); levels.push(lev);
    for (const q of [k - 1, k + 1, k - GS, k + GS]) if (q >= 0 && q < N && !inQ[q] && !(Math.abs((q % GS) - i) > 1)) { inQ[q] = 1; push(q); }
  }
  if (!Number.isFinite(hmax)) hmax = lev;
  /* 体積の表：水位 L のとき、L より低い点の (L − 高さ) × 面積 の和 */
  const Vs = [], Ls = [], ys = order.map(Y), A = order.map(k => sm.A[k]);
  let sA = 0, sAy = 0;
  for (let m = 0; m < order.length; m++) {
    const L = Math.min(m + 1 < order.length ? Math.max(levels[m], ys[m + 1]) : hmax, hmax);
    sA += A[m]; sAy += A[m] * ys[m]; Ls.push(L); Vs.push(Math.max(0, sA * L - sAy));
  }
  const B = { seed, order, ys, Ls, Vs, hmax, spill, ymin: Y(seed), Vmax: Vs.length ? Vs[Vs.length - 1] : 0, V: 0, rank: null, lvl: Y(seed), cnt: 0 };
  B.ok = B.Vmax > 1e-6 && hmax > B.ymin + 0.003;
  B.rank = new Int32Array(N).fill(-1); order.forEach((k, m) => { B.rank[k] = m; });
  pools.set(seed, B); return B;
}
/* 水位：体積 V から求める */
function fsBasinLevel(B, V) {
  if (V <= 0) return B.ymin;
  const Vs = B.Vs; if (V >= B.Vmax) return B.hmax;
  let m = 0; while (m < Vs.length - 1 && Vs[m] < V) m++;
  /* m 番目までの点が水に入っている：V ＝ ΣA·L − ΣA·y から L を求める */
  let sA = 0, sAy = 0; for (let q = 0; q <= m; q++) { const k = B.order[q]; sA += f_A(B, k); sAy += f_A(B, k) * B.ys[q]; }
  return Math.min(B.hmax, (V + sAy) / sA);
}
let _fsA = null; const f_A = (B, k) => _fsA[k];
/* 点 k から一番急な下り坂をたどって、くぼみの底の点へ */
function fsDescend(f, k) {
  const sm = fsSamples(f), GS = sm.GS, N = GS * sm.GT, P = sm.P;
  for (let it = 0; it < 4000; it++) {
    let best = k, by = P[3 * k + 1];
    const i = k % GS;
    for (const q of [k - 1, k + 1, k - GS, k + GS, k - GS - 1, k - GS + 1, k + GS - 1, k + GS + 1]) { if (q < 0 || q >= N || Math.abs((q % GS) - i) > 1) continue; if (P[3 * q + 1] < by - 1e-9) { by = P[3 * q + 1]; best = q; } }
    if (best === k) return k; k = best;
  }
  return k;
}
function fsNodeOf(f, s, t) { const sm = fsSamples(f); return Math.round(t * sm.S) * sm.GS + Math.round(s * sm.S); }
/* 水滴：面に当たったら、そこから下った先のくぼみの水になる。くぼみがなければ面に沿って流れる */
function fsDrop(s, d) {
  for (const f of s.fsurfs) {
    if (crsMoved(f) || !fsNear(f, d.x, d.y, d.z, 0.2)) continue;
    const c = fsClosest(f, d.x, d.y, d.z), dd = Math.hypot(d.x - c.q[0], d.y - c.q[1], d.z - c.q[2]);
    if (dd > 0.05) continue;
    if (!f.noWater) {
      const B = fsBasin(f, fsDescend(f, fsNodeOf(f, c.s, c.t)));
      if (B.ok && B.V < B.Vmax - 1e-9) { B.V += d.dv; return 'gone'; }
    }
    /* 上を向いた側にのせて、面に沿って流す */
    const up = c.nu[1] >= 0 ? c.nu : [-c.nu[0], -c.nu[1], -c.nu[2]], n = c.side * (c.nu[1] >= 0 ? 1 : -1) > 0 ? up : c.n;
    const vn = d.vx * n[0] + d.vy * n[1] + d.vz * n[2];
    if (vn < 0) { d.vx -= vn * n[0]; d.vy -= vn * n[1]; d.vz -= vn * n[2]; }
    d.x = c.q[0] + n[0] * 0.04; d.y = c.q[1] + n[1] * 0.04; d.z = c.q[2] + n[2] * 0.04;
    return 'slide';
  }
  return null;
}
/* たまった水：あふれたら、こぼれる点から水滴にする。物体が押しのけた分だけ水位が上がる */
function fsPoolStep(s) {
  for (const f of s.fsurfs) {
    const sm = fsSamples(f);
    if (f.noWater || crsMoved(f)) { f._pools = null; continue; }
    if (f.wl0 && !f._wl0done) {
      f._wl0done = true; let lo = 0; for (let k = 1; k < sm.GS * sm.GT; k++) if (sm.P[3 * k + 1] < sm.P[3 * lo + 1]) lo = k;
      const B = fsBasin(f, fsDescend(f, lo)); if (B.ok) { _fsA = sm.A; let V = 0; const L = Math.min(B.hmax, B.ymin + f.wl0); for (let q = 0; q < B.order.length; q++) if (B.ys[q] < L) V += sm.A[B.order[q]] * (L - B.ys[q]); B.V = Math.min(B.Vmax, V); }
    }
    if (!f._pools) continue;
    _fsA = sm.A;
    for (const B of f._pools.values()) {
      if (!B.ok || B.V <= 0) { B.lvl = B.ymin; B.cnt = 0; continue; }
      let Vd = 0; for (const b of s.bodies) if (b._wt === B.tank) Vd += b._wV || 0;
      if (B.V + Vd > B.Vmax) {
        const ex = B.V + Vd - B.Vmax; B.V = Math.max(0, B.V - ex); B.spillV = (B.spillV || 0) + ex;
      }
      B.lvl = fsBasinLevel(B, B.V + Vd);
      let m = 0; while (m < B.order.length && B.ys[m] < B.lvl) m++; B.cnt = m;
      const dv0 = 2e-4;
      while ((B.spillV || 0) >= dv0 && s.drops.length < 1500) {
        B.spillV -= dv0; const k = B.spill; if (k < 0) break;
        const W = fsToW(f, sm.P[3 * k], sm.P[3 * k + 2]);
        s.drops.push({ x: W[0], y: sm.P[3 * k + 1] + 0.06, z: W[1], vx: 0, vy: 0, vz: 0, dv: dv0 });
      }
      if (!B.tank) B.tank = { isPool: true, lvl: 0, h: 1e9, _disp: 0, rho: POOL_RHO, cd: POOL_CD, B, f };
      B.tank.y = B.lvl;
    }
  }
}
/* 物体が自由曲面の水の中にあるか */
function fsTankOf(s, b) {
  for (const f of s.fsurfs || []) {
    if (!f._pools) continue;
    for (const B of f._pools.values()) {
      if (!B.tank || !(B.V > 0) || b.y - b.r > B.lvl + 0.02) continue;
      const sm = fsSamples(f), L = fsToL(f, b.x, b.z);
      /* 物体の真下の点が水の中か：水に入っている点のうち、真上から見ていちばん近い点 */
      let best = Infinity, bk = -1;
      for (let m = 0; m < B.cnt; m++) { const k = B.order[m], dx = sm.P[3 * k] - L[0], dz = sm.P[3 * k + 2] - L[1], d2 = dx * dx + dz * dz; if (d2 < best) { best = d2; bk = k; } }
      if (bk >= 0 && best < sq(f.w / (sm.GS - 1) + 0.05) + sq(f.d / (sm.GT - 1) + 0.05)) return B.tank;
    }
  }
  return null;
}
/* ----- 動く台が、まわりのコース（直線の面・曲線のコース・水槽の壁・左右の壁）をすりぬけないようにする -----
   台は「断面の形（曲線と底）を奥行きの向きにのばした立体」とみなす。台の奥行きの範囲にあるものの断面（xy の線分）と重なったら止める */
/* 断面：台の奥行きの範囲の 3 つの面（手前・まん中・奥）で、まわりのものを切った線分（xy） */
function cartObstacles2(s, p, c, zlo, zhi) {
  const out = [], zs = [zlo + 0.02, (zlo + zhi) / 2, zhi - 0.02], cx0 = Math.min(...c.pts.map(q => q[0])) - 1, cx1 = Math.max(...c.pts.map(q => q[0])) + 1;
  for (const sg of s.segs) {
    if (!sg.ry) { if (Math.abs(sg.z - (zlo + zhi) / 2) > (zhi - zlo) / 2 + sg.d / 2) continue; out.push([sg.x1, sg.y1, sg.x2, sg.y2]); continue; }
    const F = segFrame(sg), v2 = F.v[2], u2 = F.u[2];
    if (Math.abs(v2) < 1e-9) continue;
    for (const zc of zs) {
      let a0 = -F.hu, a1 = F.hu;
      const bAt = a => (zc - F.C[2] - a * u2) / v2;
      if (Math.abs(u2) > 1e-9) { const aa = (zc - F.C[2] - F.hv * v2) / u2, ab = (zc - F.C[2] + F.hv * v2) / u2; a0 = Math.max(a0, Math.min(aa, ab)); a1 = Math.min(a1, Math.max(aa, ab)); }
      else if (Math.abs(bAt(0)) > F.hv) continue;
      if (a1 <= a0) continue;
      const P = a => { const b = bAt(a); return [F.C[0] + a * F.u[0] + b * F.v[0], F.C[1] + a * F.u[1] + b * F.v[1]]; };
      const A = P(a0), B = P(a1); out.push([A[0], A[1], B[0], B[1]]);
    }
  }
  for (const o of s.curves) {
    if (o === c || o.mvM) continue;
    const pl = labCurvePoly(o).pts;
    if (o.rev) {
      /* 回転面：軸からの距離 r の輪を、面 z ＝ zc で切ると x ＝ ax ± √(r² − Δz²) */
      const ax = o.ax ?? crvPv(o)[0], rp = labRevPoly(o).pts;
      for (const zc of zs) {
        const dz = zc - o.z; let L = null, Rr = null;
        for (const [x, y] of rp) {
          const r = x - ax; if (r < Math.abs(dz)) { L = Rr = null; continue; }
          const w = Math.sqrt(r * r - dz * dz), qL = [ax - w, y], qR = [ax + w, y];
          if (L) { out.push([L[0], L[1], qL[0], qL[1]], [Rr[0], Rr[1], qR[0], qR[1]]); }
          L = qL; Rr = qR;
        }
      }
      continue;
    }
    if (!o.ry) { if (Math.abs(o.z - (zlo + zhi) / 2) > (zhi - zlo) / 2 + o.d / 2) continue; for (let i = 1; i < pl.length; i++) out.push([pl[i - 1][0], pl[i - 1][1], pl[i][0], pl[i][1]]); continue; }
    /* 向きを回した曲線のコース：面 z ＝ zc との交わりは、断面を x の向きに 1/cos ψ 倍にのばしたもの */
    const ps = o.ry * DEG, cs = Math.cos(ps), sn = Math.sin(ps), pv = crvPv(o);
    for (const zc of zs) {
      if (Math.abs(cs) < 0.05) {
        /* ほぼ 90°：コースが z の向きにのびている。面 z ＝ zc はコースを横に切る（その所の断面の高さの水平な線） */
        const lx = pv[0] - (zc - pv[1]) / sn; let best = null;
        for (let i = 1; i < pl.length; i++) { const a = pl[i - 1], b = pl[i]; if ((a[0] - lx) * (b[0] - lx) <= 0 && a[0] !== b[0]) { const t = (lx - a[0]) / (b[0] - a[0]); best = a[1] + (b[1] - a[1]) * t; } }
        if (best !== null) { const xc = pv[0]; out.push([xc - o.d / 2, best, xc + o.d / 2, best]); }
        continue;
      }
      let prev = null;
      for (const [lx, y] of pl) {
        const lz = pv[1] + (zc - pv[1] + (lx - pv[0]) * sn) / cs;
        if (Math.abs(lz - o.z) > o.d / 2) { prev = null; continue; }
        const X = pv[0] + (lx - pv[0]) * cs + (lz - pv[1]) * sn, q = [X, y];
        if (prev) out.push([prev[0], prev[1], q[0], q[1]]); prev = q;
      }
    }
  }
  /* 自由曲面：細かい点の格子を、面 z ＝ zc で切る（マーチングスクエア） */
  for (const f of s.fsurfs || []) {
    const sm = fsSamples(f), GS = sm.GS, GT = sm.GT, P = sm.P;
    if (!f._wz || f._wz.key !== sm.key + '|' + f.x + '|' + f.z + '|' + (f.ry || 0)) {
      const W = new Float64Array(GS * GT * 2);
      for (let k = 0; k < GS * GT; k++) { const w = fsToW(f, P[3 * k], P[3 * k + 2]); W[2 * k] = w[0]; W[2 * k + 1] = w[1]; }
      const xsA = Array.from({ length: GS * GT }, (_, k) => W[2 * k]), zsA = Array.from({ length: GS * GT }, (_, k) => W[2 * k + 1]);
      f._wz = { key: sm.key + '|' + f.x + '|' + f.z + '|' + (f.ry || 0), W, zmin: Math.min(...zsA), zmax: Math.max(...zsA), xmin: Math.min(...xsA), xmax: Math.max(...xsA) };
    }
    const Wz = f._wz;
    if (Wz.xmax < cx0 || Wz.xmin > cx1 || Wz.zmax < zlo || Wz.zmin > zhi) continue;
    for (const zc of zs) {
      if (zc < Wz.zmin || zc > Wz.zmax) continue;
      const Z = k => Wz.W[2 * k + 1] - zc, X = k => Wz.W[2 * k], Y = k => P[3 * k + 1];
      for (let j = 0; j < GT - 1; j++) for (let i = 0; i < GS - 1; i++) {
        const q = [j * GS + i, j * GS + i + 1, (j + 1) * GS + i + 1, (j + 1) * GS + i], pts = [];
        for (let e = 0; e < 4; e++) { const a = q[e], b = q[(e + 1) % 4], za = Z(a), zb = Z(b); if ((za < 0) !== (zb < 0)) { const t = za / (za - zb); pts.push([X(a) + (X(b) - X(a)) * t, Y(a) + (Y(b) - Y(a)) * t]); } }
        if (pts.length >= 2) out.push([pts[0][0], pts[0][1], pts[1][0], pts[1][1]]);
        if (pts.length === 4) out.push([pts[2][0], pts[2][1], pts[3][0], pts[3][1]]);
      }
    }
  }
  for (const t of s.tanks) {
    if (Math.abs(t.z - (zlo + zhi) / 2) > (zhi - zlo) / 2 + t.d / 2) continue;
    out.push([t.x, t.y, t.x, t.y + t.h], [t.x + t.w, t.y, t.x + t.w, t.y + t.h], [t.x, t.y, t.x + t.w, t.y]);
  }
  if (p.walls) out.push([0, -1, 0, 100], [LAB_W, -1, LAB_W, 100]);
  if (c.mvFall) for (const o of s.curves) if (o !== c && o.mvM && !c3On(o) && (o.z === undefined || Math.abs(o.z - c.z) < (o.d + c.d) / 2)) { const P = cartPoly(o, 0, 0); for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; out.push([a[0], a[1], b[0], b[1], 'cart']); } }
  return out;
}
function cartPoly(c, dx, dy) {
  if (cartRot(c)) return cartRB(c).closedW.map(q => [q[0] + dx, q[1] + dy]);
  const P = labCurvePoly(c).pts, lo = Math.min(...P.map(q => q[1]));
  const poly = P.map(q => [q[0] + dx, q[1] + dy]); poly.push([P[P.length - 1][0] + dx, lo + dy], [P[0][0] + dx, lo + dy]);
  return poly;
}
function segHitsPoly(sg, poly) {
  const [ax, ay, bx, by] = sg, n = poly.length;
  const cr = (x1, y1, x2, y2, x3, y3) => (x2 - x1) * (y3 - y1) - (y2 - y1) * (x3 - x1);
  for (let i = 0; i < n; i++) {
    const [cx, cy] = poly[i], [dx, dy] = poly[(i + 1) % n];
    const d1 = cr(ax, ay, bx, by, cx, cy), d2 = cr(ax, ay, bx, by, dx, dy), d3 = cr(cx, cy, dx, dy, ax, ay), d4 = cr(cx, cy, dx, dy, bx, by);
    if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
  }
  /* 線分のはしが台の中 */
  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > ay) !== (yj > ay) && ax < (xj - xi) * (ay - yi) / (yj - yi) + xi) inside = !inside; }
  return inside;
}
/* 台を (dx, dy) 動かしてよいか調べ、ぶつかるなら止める（横は少しはね返る。落ちてきたら上に乗る）。返り値：[dx, dy, 乗っているか] */
function labCartBlock(s, p, c, dx, dy, obs, dt = 1 / 480) {
  if (!obs.length) return [dx, dy, false];
  /* 台の近く（動く分＋少し）にあるものだけを調べる */
  const poly0 = cartPoly(c, 0, 0), bx0 = Math.min(...poly0.map(q => q[0])) - Math.abs(dx) - 0.05, bx1 = Math.max(...poly0.map(q => q[0])) + Math.abs(dx) + 0.05, by0 = Math.min(...poly0.map(q => q[1])) - Math.abs(dy) - 0.05, by1 = Math.max(...poly0.map(q => q[1])) + Math.abs(dy) + 0.05;
  obs = obs.filter(o => Math.max(o[0], o[2]) >= bx0 && Math.min(o[0], o[2]) <= bx1 && Math.max(o[1], o[3]) >= by0 && Math.min(o[1], o[3]) <= by1);
  if (!obs.length) return [dx, dy, false];
  /* 落ちる台がコースに少しめりこんでいたら（置いたときなど）、上に持ち上げてコースに乗せる */
  if (c.mvFall) {
    const over = ly => { const pl = cartPoly(c, 0, ly); return obs.some(o => segHitsPoly(o, pl)); };
    if (over(0.001)) for (let k = 1; k <= 40; k++) if (!over(0.005 * k)) {
      const up = 0.005 * k; c.pts = c.pts.map(q => [q[0], q[1] + up]); c.mvDy = (c.mvDy || 0) + up; c.mvVy = 0;
      const okx = dx && !obs.some(o => !o[4] && segHitsPoly(o, cartPoly(c, dx, 0)));
      return [okx ? dx : 0, 0, true];
    }
  }
  /* いま重なっているもの（はじめから重ねて置いたもの）は、じゃまにしない（ちょうど乗っているだけのものは、じゃまものとして残す） */ { const pu = cartPoly(c, 0, 0.001); obs = obs.filter(o => !segHitsPoly(o, pu)); } if (!obs.length) return [dx, dy, false];
  const hit = (ddx, ddy) => { const poly = cartPoly(c, ddx, ddy); return obs.some(o => !(o[4] && !ddy) && segHitsPoly(o, poly)); };
  if (!hit(dx, dy)) return [dx, dy, false];
  let sup = false;
  const xOk = dx && !hit(dx, 0), yOk = dy && !hit(0, dy);
  if (dy && !yOk) { if (dy < 0) { sup = true; if (-(c.mvVy || 0) > 2.5 * p.g / 480) s._diss = true; } c.mvVy = 0; dy = 0; }
  if (dx && !(xOk || (!dy && !hit(dx, 0)))) {
    const e = 0.3, v = c.mvV || 0; s.heat = (s.heat || 0) + 0.5 * c.mvM * v * v * (1 - e * e); c.mvV = -e * v; dx = 0;
  }
  if (dx && dy && hit(dx, dy)) { dy = 0; c.mvVy = 0; }
  return [dx, dy, sup];
}

/* 台どうしの衝突（左右の向きの 1 次元。奥行きの範囲が重なる台だけ）。ずらした後の形が重なったら、動きを戻して速度を交換する */
function labCartPairs(s, p, overlapZ) {
  const carts = s.curves.filter(c => c.mvM);
  for (let i = 0; i < carts.length; i++) for (let j = i + 1; j < carts.length; j++) {
    const A = carts[i], B = carts[j];
    if (!overlapZ(A, B)) continue;
    const pa = cartPoly(A, 0, 0), pb = cartPoly(B, 0, 0);
    let hit = false;
    for (let k = 0; k < pb.length && !hit; k++) { const a = pb[k], b = pb[(k + 1) % pb.length]; if (segHitsPoly([a[0], a[1], b[0], b[1]], pa)) hit = true; }
    if (!hit) continue;
    const xa = pa.reduce((t, q) => t + q[0], 0) / pa.length, xb = pb.reduce((t, q) => t + q[0], 0) / pb.length, n = Math.sign(xb - xa) || 1;
    const va = A.mvV || 0, vb = B.mvV || 0, rel = (va - vb) * n;
    if (rel <= 0) continue;   // 離れていくときは何もしない
    const e = 0.3, Ma = A.mvM, Mb = B.mvM, P0 = Ma * va + Mb * vb;
    const na = (P0 - Mb * e * (va - vb)) / (Ma + Mb), nb = (P0 + Ma * e * (va - vb)) / (Ma + Mb);
    s.heat = (s.heat || 0) + 0.5 * Ma * (va * va - na * na) + 0.5 * Mb * (vb * vb - nb * nb);
    A.mvV = na; B.mvV = nb;
  }
}

/* はじめから：落ちる台がコースにめりこんで置かれていたら、上に持ち上げてコースに乗せておく（エネルギーの基準がずれないよう、動き出す前に） */
function cartSettle(s, c, obs) {
  const over = ly => { const pl = cartPoly(c, 0, ly); return obs.some(o => segHitsPoly(o, pl)); };
  if (!over(0)) return;
  for (let k = 1; k <= 60; k++) if (!over(0.005 * k)) { const up = 0.005 * k; c.pts = c.pts.map(q => [q[0], q[1] + up]); return; }
}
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
  if (q > 0) s._diss = true;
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
/* 2D の剛体の箱が回転する台に当たるとき、台を「物体」として扱うための窓口（読み書きは台の値に直接つながる） */
function cartProxy(c) {
  if (c._prx) return c._prx;
  const o = { rigid: true, fixed: false, held: false, shape: 'cart', e: c.mvE ?? 0.3,
    get m() { return c.mvM; }, get _cartI() { return cartRB(c).I; }, get x() { return cartRB(c).com[0]; }, get y() { return cartRB(c).com[1]; },
    get vx() { return c.mvV || 0; }, set vx(v) { c.mvV = v; }, get vy() { return c.mvVy || 0; }, set vy(v) { c.mvVy = v; }, get w() { return c.mvW || 0; }, set w(v) { c.mvW = v; } };
  c._prx = o; return o;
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
/* ----- 重心と運動量 ----- */
const labVx = b => (b._vex === b.vx && b._vey === b.vy && b._vez === b.vz ? b._vm[0] : b.vx);
const labVy = b => (b._vex === b.vx && b._vey === b.vy && b._vez === b.vz ? b._vm[1] : b.vy);
const labVz = b => (b._vex === b.vx && b._vey === b.vy && b._vez === b.vz ? b._vm[2] : b.vz);
function labCOM(s) {
  let M = 0, x = 0, y = 0, z = 0, px = 0, py = 0, pz = 0;
  for (const b of s.bodies) if (!b.fixed) { M += b.m; x += b.m * b.x; y += b.m * b.y; z += b.m * b.z; px += b.m * labVx(b); py += b.m * labVy(b); pz += b.m * labVz(b); }
  for (const c of s.curves) if (c.mvM) { const P = c.pts, rc = c3On(c) ? [c3(c).x, c3(c).y] : cartCom(c), cx = rc ? rc[0] : (Math.min(...P.map(q => q[0])) + Math.max(...P.map(q => q[0]))) / 2, cy = rc ? rc[1] : Math.min(...P.map(q => q[1])); M += c.mvM; x += c.mvM * cx; y += c.mvM * cy; z += c.mvM * c.z; px += c.mvM * (c.mvV || 0); py += c.mvM * (c.mvFall ? (c.mvVy || 0) : 0); }
  return M > 0 ? { x: x / M, y: y / M, z: z / M, vx: px / M, vy: py / M, vz: pz / M, M, px, py, pz } : null;
}

/* ----- 1 ステップ（速度ベルレ法：半分だけ速度を進め、位置を進め、拘束と接触を直し、新しい力でもう半分） ----- */
const labMech = (s, p) => { const E = labEnergy(s, p); return E.K + E.Ug + E.Us + E.Ue + E.Uc; };
const labWext = s => (s.wbelt || 0) + (s.wwater || 0) + (s.wzone || 0) + (s.wpump || 0);
function labSubN(s, p, dt) {
  let w = 0;
  const im = o => (o && o.m && !o.fixed && !o.held ? 1 / o.m : 0);
  let ws = 0;
  for (const l of s.links) if (l.type === 'spring') { const a = l.a.kind === 'body' ? labGet(s, l.a) : null, b = l.b.kind === 'body' ? labGet(s, l.b) : null, wl = Math.sqrt(l.k * (im(a) + im(b))); if (a && b && a.soft && a.soft === b.soft) ws = Math.max(ws, wl); else w = Math.max(w, wl); }
  for (const b of s.bodies) if (b.softR) { const n = (b.softN || 42) + 1; ws = Math.max(ws, Math.sqrt(4 * (b.softK || 6000) / n / b.m)); }
  let Bm = Math.hypot(p.Bx || 0, p.By || 0, p.Bz || 0); for (const z of s.zones || []) Bm = Math.max(Bm, Math.hypot(p.Bx || 0, p.By || 0, p.Bz || 0) + vlen(z.B || [0, 0, 0]));
  if (Bm) for (const b of s.bodies) if (b.q && !b.fixed) w = Math.max(w, Math.abs(b.q) * 1e-6 * Bm / b.m);
  let n2 = 1; if (labHasQ(s)) for (const b of s.bodies) if (b.q && !b.fixed) n2 = Math.max(n2, Math.ceil(Math.hypot(b.vx, b.vy, b.vz) * dt / 0.003));
  /* 速い物体は、1 コマで半径の半分より多く進まないように分ける（うすい板やほかの物体をすり抜けないように）。ぶつかる相手がないときは分けない */
  if (s.bodies.length > 1 || s.segs.length || s.curves.length || (s.fsurfs && s.fsurfs.length)) for (const b of s.bodies) if (!b.fixed && !b.held && !b.att) n2 = Math.max(n2, Math.ceil(Math.hypot(b.vx, b.vy, b.vz) * dt / (0.5 * b.r)));
  return clamp(Math.max(Math.ceil(w * dt / 0.05), Math.ceil(ws * dt / 0.25), n2), 1, 24);
}
function labStepSub(s, p, dt) {
  const n = labSubN(s, p, dt);
  for (let i = 0; i < n; i++) { labStep(s, p, dt / n); if (s.gates && s.gates.length) labGateStep(s, s.t, dt / n); }
  if (s._gatePause) { s._gatePause = false; return 'pause'; }
}
/* ----- 光電門：光の線（中心・長さ L・向き）を物体がさえぎった時刻と時間を記録する（2D ラボと同じ） ----- */
function labGateNew(s, o) {
  const used = new Set((s.gates || []).map(q => q.nm));
  let nm = 'A'; for (let k = 0; k < 26; k++) { const c = String.fromCharCode(65 + k); if (!used.has(c)) { nm = c; break; } }
  const q = Object.assign({ x: 4, y: 1, z: 0, L: 0.6, ang: 90, ry: 0 }, o, { id: labId(s, 'gt'), nm, ev: [], blk: false });
  (s.gates || (s.gates = [])).push(q); return q;
}
function labGateDir(q) { const a = q.ang * DEG, r = (q.ry || 0) * DEG; return [Math.cos(a) * Math.cos(r), Math.sin(a), -Math.cos(a) * Math.sin(r)]; }
function labGateEnds(q) { const d = labGateDir(q), h = q.L / 2; return [[q.x - d[0] * h, q.y - d[1] * h, q.z - d[2] * h], [q.x + d[0] * h, q.y + d[1] * h, q.z + d[2] * h]]; }
/* 線分 P1-P2 が、位置 c・向き qt の物体 b にさえぎられるか */
function labGateHits(b, c, qt, P1, P2) {
  const iq = qinv(qt), A = qrot(iq, P1[0] - c[0], P1[1] - c[1], P1[2] - c[2]), B = qrot(iq, P2[0] - c[0], P2[1] - c[1], P2[2] - c[2]), D = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
  const clip = (lim, axes) => { let u0 = 0, u1 = 1; for (const k of axes) { const hk = lim[k]; for (const [pp, qq] of [[-D[k], A[k] + hk], [D[k], hk - A[k]]]) { if (Math.abs(pp) < 1e-15) { if (qq < 0) return null; continue; } const r = qq / pp; if (pp < 0) { if (r > u1) return null; if (r > u0) u0 = r; } else { if (r < u0) return null; if (r < u1) u1 = r; } } } return u0 <= u1 ? [u0, u1] : null; };
  if (b.shape === 'box') return !!clip([labHX(b), labHY(b), labHZ(b)], [0, 1, 2]);
  if (b.shape === 'cyl') {
    const uu = clip([0, 0, labCylH(b)], [2]); if (!uu) return false;
    /* 軸からの距離（xy 面）の最小が半径以下か */
    const px = A[0] + D[0] * uu[0], py = A[1] + D[1] * uu[0], dx = D[0] * (uu[1] - uu[0]), dy = D[1] * (uu[1] - uu[0]), L2 = dx * dx + dy * dy;
    const u = L2 > 1e-18 ? clamp(-(px * dx + py * dy) / L2, 0, 1) : 0;
    return Math.hypot(px + u * dx, py + u * dy) <= b.r;
  }
  const L2 = D[0] * D[0] + D[1] * D[1] + D[2] * D[2], u = L2 > 1e-18 ? clamp(-(A[0] * D[0] + A[1] * D[1] + A[2] * D[2]) / L2, 0, 1) : 0;
  return Math.hypot(A[0] + u * D[0], A[1] + u * D[1], A[2] + u * D[2]) <= b.r;
}
function labGateBlocker(s, q, f) {
  const [P1, P2] = labGateEnds(q);
  for (const b of s.bodies) {
    if (b.att) continue;
    const mv = !b.fixed && b._xs !== undefined, c = mv ? [b._xs + (b.x - b._xs) * f, b._ys + (b.y - b._ys) * f, b._zs + (b.z - b._zs) * f] : [b.x, b.y, b.z];
    if (labGateHits(b, c, b.qt || [0, 0, 0, 1], P1, P2)) return b;
  }
  return null;
}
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
function labGateLastEv(q) { return [...(q.ev || [])].reverse().find(x => x.t1 !== null) || null; }
function labStep(s, p, dt) {
  if (s.t === 0 && !s._settling) { s._settling = true; try { labSettle(s, p); } finally { s._settling = false; } }
  s._dt = dt;
  /* 熱：摩擦・衝突・抵抗などがあったステップでは、力学的エネルギーの減った分（外からの仕事を除く）を熱とする */
  const Em0 = labMech(s, p), Wx0 = labWext(s), Hq0 = s.heat || 0;
  s._diss = false; s._elg = null; s._elk = null;
  for (const b of shAll(s)) if (Object.keys(b.contact || {}).length) s._diss = true;
  if (s.bodies.some(b => b.chain)) s._diss = true;   /* 鎖は玉どうしが引き合うたびにわずかに熱になる */
  const bodies = s.bodies;
  if (p.strobe > 0) {
    if (!(s._sbT > 1e-9)) {
      for (const b of bodies) if (!b.fixed) { b.sb.push([b.x, b.y, b.z, b.qt.slice()]); if (b.sb.length > 160) b.sb.shift(); }
      if (p.com) { const c = labCOM(s); if (c) { s.comSb.push([c.x, c.y, c.z]); if (s.comSb.length > 160) s.comSb.shift(); } }
      s._sbT = (s._sbT > 0 ? s._sbT : 0) + p.strobe;
    }
    s._sbT -= dt;
  }
  labForces(s, p, 0);
  for (const c of s.curves) if (c.mvM) c._Kp0 = 0.5 * c.mvM * (c.mvV || 0) ** 2;
  for (const b of bodies) {
    b._slid = false; b._hit = false; b._hitE = false; b._hitX = false; b._hitP = false; b._hitBig = false; b._hot = false; b._stuck = false; b._stuckDone = false; b._kin = false; b._belt = false; b._mvc = false;
    b._jN = [0, 0, 0]; b._jF = [0, 0, 0]; b._jC = [0, 0, 0];
    if (b.fixed || b.held) continue;
    b._K0 = labKE(b); b._U0 = labU(b, p); b._xs = b.x; b._ys = b.y; b._zs = b.z; b._fo0 = [b.fox, b.foy, b.foz];
    b.vx += b.fx / b.m * dt / 2; b.vy += b.fy / b.m * dt / 2; b.vz += b.fz / b.m * dt / 2;
    if (labRot(b)) {
      /* 回転：トルクと、ジャイロの項 ω × Iω */
      const Iw = labIw(b, b.wv), gy = cross(b.wv, Iw), d = labIinv(b, [b.tq[0] - gy[0], b.tq[1] - gy[1], b.tq[2] - gy[2]]);
      b.wv[0] += d[0] * dt / 2; b.wv[1] += d[1] * dt / 2; b.wv[2] += d[2] * dt / 2;
    }
    /* 磁場による回転は、位置を進める前後に半分ずつ */
    if (b.q) { const B = labZB(s, b.x, b.y, b.z); B[0] += p.Bx; B[1] += p.By; B[2] += p.Bz; labMagRot(b, B, dt / 2); }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.q) { const B = labZB(s, b.x, b.y, b.z); B[0] += p.Bx; B[1] += p.By; B[2] += p.Bz; labMagRot(b, B, dt / 2); }
    if (b.q && s.zones.length) { const E = labZE(s, (b.x + b._xs) / 2, (b.y + b._ys) / 2, (b.z + b._zs) / 2, (s.t || 0) + dt / 2); s.wzone = (s.wzone || 0) + b.q * 1e-6 * (E[0] * (b.x - b._xs) + E[1] * (b.y - b._ys) + E[2] * (b.z - b._zs)); }
    if (labRot(b)) { const w = b.wv; b.qt = qnorm(qmul([w[0] * dt / 2, w[1] * dt / 2, w[2] * dt / 2, 0], b.qt).map((x, i) => x + b.qt[i])); }
  }
  c3Drift(s, p, dt);
  s.t = (s.t || 0) + dt;
  if (s.links.some(l => l.cgm && l.cgm !== 'manual')) labCgAuto(s, p);
  /* 動く台：重力 → 台どうし・回転する台とまわりの接触（力積）→ 位置を進める → めりこみをもどす */
  const carts = s.curves.filter(c => c.mvM && !c3On(c)), ovZ = (A, B) => Math.abs(A.z - B.z) < (A.d + B.d) / 2;
  cartHeatBegin(s, carts, p.g);
  for (const c of carts) if (c.mvFall) c.mvVy = (c.mvVy || 0) - p.g * dt;
  const cObs = c => cartObstacles2(s, p, c, c.z - c.d / 2, c.z + c.d / 2).filter(o => !o[4]).concat(p.floor ? [[-50, 0, 60, 0, 'floor']] : []);
  if (carts.length > 1 || carts.some(cartRot)) cartImpulses(s, p, dt, carts, cObs, ovZ);
  for (const c of s.curves) {
    if (!c.mvM) continue;
    if (c3On(c)) continue;
    let dx = (c.mvV || 0) * dt, dy = c.mvFall ? (c.mvVy + 0.5 * p.g * dt) * dt : 0;   /* 重力だけのときは、はじめと終わりの速度の平均で進める（エネルギーが正確に保たれる） */
    let sup = false;
    if (dx || dy) [dx, dy, sup] = labCartBlock(s, p, c, dx, dy, cartObstacles2(s, p, c, c.z - c.d / 2, c.z + c.d / 2), dt);
    c._onFloor = sup;
    if (!dx && !dy) continue;
    c.pts = c.pts.map(q => [q[0] + dx, q[1] + dy]); c.mvX = (c.mvX || 0) + dx; c.mvDy = (c.mvDy || 0) + dy;
    if (c.mvFall && p.floor) {
      const low = Math.min(...labCurvePoly(c).pts.map(q => q[1]));
      if (low <= 1e-6) { const up = -low; c.pts = c.pts.map(q => [q[0], q[1] + up]); c.mvDy += up; if (c.mvVy < 0) { if (-c.mvVy > 2.5 * p.g * dt) s._diss = true; c.mvVy = 0; } c._onFloor = true; }
    }
  }
  cartPosFix(s, carts, cObs, ovZ);
  cartHeatEnd(s, carts, p.g);
  /* 糸・棒 */
  for (const l of s.links) { l._sl = !(l._j > 0); l._j = 0; }
  if (s._chE === undefined && s.bodies.some(b => b.chain)) s._chE = s.bodies.reduce((a, b) => a + (b.fixed ? 0 : labKE(b) + b.m * p.g * b.y), 0);
  labShakeLinks(s, dt);
  for (let it = 0, worst = 1; it < 40 && worst > 1e-9; it++) {
    worst = 0;
    for (const j of s.joints || []) worst = Math.max(worst, labSolveJoint(s, j, dt));
    if (it === 0 && s._chE === undefined && s.bodies.some(b => b.chain)) s._chE = s.bodies.reduce((a, b) => a + (b.fixed ? 0 : labKE(b) + b.m * p.g * b.y), 0);
    for (const l of s.links) {
      if (l.type === 'spring') continue;
      if (l.type === 'string') { worst = Math.max(worst, (l.via && l.via.length) || l.cg ? labSolveString(s, l) : labSolveRope(s, l, dt)); if (l.via && l.via.length) worst = Math.max(worst, labPulleyStop(s, l)); continue; }
      const A = labPos(s, l.a), B = labPos(s, l.b); if (!A || !B) continue;
      const ea = l.a.kind === 'body' ? labEff(s, A) : null, eb = l.b.kind === 'body' ? labEff(s, B) : null;
      if (!ea && !eb) continue;
      const dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, d = Math.hypot(dx, dy, dz) || 1e-9, ux = dx / d, uy = dy / d, uz = dz / d, gA = [-ux, -uy, -uz], gB = [ux, uy, uz];
      const W = (ea ? ea.k(gA) : 0) + (eb ? eb.k(gB) : 0); if (W < 1e-12) continue;
      const diff = d - l.L0, lam = diff / W;
      if (ea) ea.move(gA, lam); if (eb) eb.move(gB, lam);
      const vA = ea ? ea.vel() : [0, 0, 0], vB = eb ? eb.vel() : [0, 0, 0];
      const vrel = (vB[0] - vA[0]) * ux + (vB[1] - vA[1]) * uy + (vB[2] - vA[2]) * uz, jn = vrel / W;
      if (ea) ea.imp(gA, jn); if (eb) eb.imp(gB, jn);
      l._j += jn;
      worst = Math.max(worst, Math.abs(diff), Math.abs(vrel) * dt);
    }
  }
  labJamStop(s);
  if (s._chE !== undefined) { const dE = s._chE - s.bodies.reduce((a, b) => a + (b.fixed ? 0 : labKE(b) + b.m * p.g * b.y), 0); if (dE > 0) s.heat += dE; s._chE = undefined; }
  /* 接触 */
  const surfs = labSurfaces(s, p), G = [];
  for (const b of bodies) {
    if (b.fixed || b.held || b.att) continue;
    const next = {};
    labSurfContacts(s, b, surfs, G, next);
    b.contact = next;
  }
  /* 立体の台：外形の点と、まわりの面（床・コース・ほかの台）との接触 */
  for (const c of s.curves) if (c.mvM && c3On(c)) { const b = c3(c), next = {}; b.e = c.mvE ?? 0.3; b.mu = b.muk = c.mvMu ?? 0.4; labSurfContacts(s, b, surfs, G, next); c3WorldPts(s, b, surfs, G); b.contact = next; }
  for (const b of shAll(s)) { const next = {}; labSurfContacts(s, b, surfs, G, next); c3WorldPts(s, b, surfs, G); b.contact = next; }
  for (let i = 0; i < bodies.length; i++) for (let k = i + 1; k < bodies.length; k++) {
    const a = bodies[i], b = bodies[k];
    if (a.att || b.att || (a.soft && a.soft === b.soft)) continue;
    if (((s.joints && s.joints.length) || a.chain || b.chain) && labJoined(s, a, b)) continue;
    const R = (a.shape === 'box' || a.shape === 'cyl' ? labHM(a) * 1.75 : a.r) + (b.shape === 'box' || b.shape === 'cyl' ? labHM(b) * 1.75 : b.r);
    if (Math.abs(b.x - a.x) > R || Math.abs(b.y - a.y) > R || Math.abs(b.z - a.z) > R) continue;
    labPairContacts(s, a, b, G);
  }
  labSolveContacts(s, G, dt);
  /* 箱（質点）は、いちばん下で支えている面に底をそろえる */
  for (const b of bodies) {
    if (b.shape !== 'box' || labRot(b) || b.fixed) continue;
    let best = null;
    for (const k in b.contact) { const c = b.contact[k]; if (c.age === 0 && (!best || c.n[1] > best.n[1])) best = c; }
    if (best && best.n[1] > 0.2) {
      const up = qrot(b.qt, 0, 1, 0), tgt = qmul(qFromTo(up, best.n), b.qt);
      b.qt = qnorm(qslerp(b.qt, tgt, s._fast ? 1 : 0.12));
    }
  }
  labForces(s, p, dt);
  c3Kick(s, p, dt);
  for (const b of bodies) {
    b._vm = [b.vx, b.vy, b.vz];
    if (b.fixed || b.held) continue;
    b.vx += b.fx / b.m * dt / 2; b.vy += b.fy / b.m * dt / 2; b.vz += b.fz / b.m * dt / 2;
    if (labRot(b)) { const d = labIinv(b, b.tq); b.wv[0] += d[0] * dt / 2; b.wv[1] += d[1] * dt / 2; b.wv[2] += d[2] * dt / 2; }
  }
  /* 面に沿って動いた物体は、仕事とエネルギーの関係から速さをわずかに直す（折れ線の継ぎ目で目減りしないように） */
  let tied = null, anch = null;
  for (const b of bodies) {
    if (b._hit && b._hitX && b._hitBig && !b._hitP && !b._belt && !b._mvc && !b.fixed && !b.held && !b.att && !labInJoint(s, b) && b._K0 !== undefined && !s.links.some(l => (l.a.kind === 'body' && l.a.id === b.id) || (l.b.kind === 'body' && l.b.id === b.id))) {
      const K1 = labKE(b), W = 0.5 * ((b._fo0[0] + b.fox) * (b.x - b._xs) + (b._fo0[1] + b.foy) * (b.y - b._ys) + (b._fo0[2] + b.foz) * (b.z - b._zs)), Kt = b._K0 + b._U0 - labU(b, p) + W;
      if (K1 > 1e-9 && Kt < K1 - 1e-9) { s._diss = true; const f = Math.sqrt(Math.max(0, Kt) / K1); b.vx *= f; b.vy *= f; b.vz *= f; b._vm = b._vm.map(x => x * f); if (labRot(b)) b.wv = b.wv.map(x => x * f); }
    }
    const elAll = b._hit && b.e >= 1 - 1e-9 && !b._hitP && !b._kin && !b._belt && !b._mvc && (!(b.mu > 0) || b._hitE);
    if (elAll) b._hitE = true;
    if ((b._hit && !(b._hitE && (!b._hitX || elAll))) || b._stuck || b._kin || b._belt || b.fixed || b.held || b._mvc || labInJoint(s, b)) continue;
    if (!tied) {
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
    if (tied.has(b.id)) continue;
    if (!b._slid && !b._hitE && !(anch.get(b.id) > 0)) continue;
    const K1 = labKE(b);
    const W = 0.5 * ((b._fo0[0] + b.fox) * (b.x - b._xs) + (b._fo0[1] + b.foy) * (b.y - b._ys) + (b._fo0[2] + b.foz) * (b.z - b._zs));
    const Kt = b._K0 + b._U0 - labU(b, p) + W + (b._eres || 0);
    b._eres = 0;
    if (!(K1 > 1e-6 && Kt > 0) && Math.abs(Kt - K1) < 0.01) { b._eres = Kt - K1; continue; }
    if (K1 > 1e-6 && Kt > 0 && (Math.abs(Kt - K1) < 0.1 * K1 + 0.005 || (elAll && K1 > 0.2 * Kt && K1 < 1.2 * Kt))) {
      /* 面との弾性的な衝突（回転しない物体）：衝突は面に沿った速さを変えないので、ずれは面に垂直な速さだけで直す
         （全体を同じ割合で直すと、はね返るたびに面に沿った速さが少しずつ増えていた） */
      const jN = b._jN, jm = jN ? Math.hypot(jN[0], jN[1], jN[2]) : 0;
      if (b._hitE && (!labRot(b) || (b.shape === 'ball' && !labHollowT(b))) && jm > 1e-12) {
        const n = [jN[0] / jm, jN[1] / jm, jN[2] / jm], vn = b.vx * n[0] + b.vy * n[1] + b.vz * n[2], v2 = vn * vn + 2 * (Kt - K1) / b.m;
        if (v2 >= 0 && Math.abs(vn) > 1e-9) { const d = Math.sign(vn) * Math.sqrt(v2) - vn; b.vx += d * n[0]; b.vy += d * n[1]; b.vz += d * n[2]; b._vm = b._vm.map((x, i) => x + d * n[i]); continue; }
      }
      const f = Math.sqrt(Kt / K1);
      b.vx *= f; b.vy *= f; b.vz *= f; b._vm = b._vm.map(x => x * f); if (labRot(b)) b.wv = b.wv.map(x => x * f);
    }
  }
  /* 棒・糸でつないだ物体が、面と弾性的にぶつかったとき：速さをそろって少しだけ直し、力学的エネルギーを保つ（衝突がコマの途中で起きるためのずれ） */
  if (s._elk && !s._elk.some(o => o._K0 === undefined || o.held || o._mvc)) {
    let K1 = 0, Kt = 0; for (const o of s._elk) { K1 += labKE(o); Kt += o._K0 + o._U0 - labU(o, p) + 0.5 * ((o._fo0[0] + o.fox) * (o.x - o._xs) + (o._fo0[1] + o.foy) * (o.y - o._ys) + (o._fo0[2] + o.foz) * (o.z - o._zs)); }
    if (K1 > 1e-6 && Kt > 0 && Math.abs(Kt - K1) < 0.1 * K1) { const f = Math.sqrt(Kt / K1); for (const o of s._elk) { o.vx *= f; o.vy *= f; o.vz *= f; o._vm = o._vm.map(x => x * f); if (labRot(o)) o.wv = o.wv.map(x => x * f); } }
  }
  /* 物体どうしの弾性的な衝突のまとまり：運動量を変えずに（面にも触れていれば止まった枠で）力学的エネルギーをそろえ直す */
  if (s._elg) {
    const seen = new Set();
    for (const g2 of s._elg) {
      const bs = g2.bodies.filter(o => !seen.has(o)); if (!bs.length) continue; bs.forEach(o => seen.add(o));
      const linkOK = l => l.type !== 'spring' && !(l.via && l.via.length) && (l.a.kind !== 'body' || l.b.kind !== 'body');
      if (bs.some(o => o._mvc || o._belt || o.held || o.att || o._K0 === undefined || s.links.some(l => ((l.a.kind === 'body' && l.a.id === o.id) || (l.b.kind === 'body' && l.b.id === o.id)) && !linkOK(l)))) continue;
      let K1 = 0, Kt = 0, M = 0; const P = [0, 0, 0];
      for (const o of bs) { K1 += labKE(o); Kt += o._K0 + o._U0 - labU(o, p) + 0.5 * ((o._fo0[0] + o.fox) * (o.x - o._xs) + (o._fo0[1] + o.foy) * (o.y - o._ys) + (o._fo0[2] + o.foz) * (o.z - o._zs)); M += o.m; P[0] += o.m * o.vx; P[1] += o.m * o.vy; P[2] += o.m * o.vz; }
      const fx0 = bs.some(o => o._jN && Math.hypot(...o._jN) > 1e-12), vc = fx0 ? [0, 0, 0] : P.map(x => x / M), Kc = 0.5 * M * (vc[0] ** 2 + vc[1] ** 2 + vc[2] ** 2), Kr = K1 - Kc;
      /* 静かに積み重なっているだけ（ほとんど動いていない）なら直さない */
      if (K1 < 0.02 * M && !g2.imp) continue;
      if (Kr > 1e-9 && Kt - Kc > 0 && (Math.abs(Kt - K1) < 0.2 * K1 + 0.005 || (K1 > 0.2 * Kt && K1 < 1.2 * Kt))) {
        const f = Math.sqrt((Kt - Kc) / Kr);
        for (const o of bs) { const d = [o._vm[0] - o.vx, o._vm[1] - o.vy, o._vm[2] - o.vz]; o.vx = vc[0] + f * (o.vx - vc[0]); o.vy = vc[1] + f * (o.vy - vc[1]); o.vz = vc[2] + f * (o.vz - vc[2]); o._vm = [o.vx + d[0], o.vy + d[1], o.vz + d[2]]; if (labRot(o)) o.wv = o.wv.map(x => x * f); }
      }
    }
    s._elg = null;
  }
  if (s.joints && s.joints.length) {
    const done = new Set();
    for (const j of s.joints) {
      const A = labPos(s, j.a); if (!A || A.fixed || done.has(A.id)) continue;
      const grp = labJGroup(s, A); for (const o of grp) done.add(o.id);
      if (grp.some(o => o._hit || o._kin || o._belt || o.held || o._stuck || o._mvc || o.att || Object.keys(o.contact || {}).length || o._K0 === undefined || !o._fo0)) continue;
      if (s.links.some(l => grp.some(o => (l.a.kind === 'body' && l.a.id === o.id) || (l.b.kind === 'body' && l.b.id === o.id)))) continue;
      let K0 = 0, K1 = 0, dU = 0, W = 0;
      for (const o of grp) { K0 += o._K0; K1 += labKE(o); dU += labU(o, p) - o._U0; W += 0.5 * ((o._fo0[0] + o.fox) * (o.x - o._xs) + (o._fo0[1] + o.foy) * (o.y - o._ys) + (o._fo0[2] + o.foz) * (o.z - o._zs)); }
      const Kt = K0 - dU + W;
      if (K1 > 1e-6 && Kt > 0 && Math.abs(Kt - K1) < 0.05 * K1 + 0.002) { const f = Math.sqrt(Kt / K1); for (const o of grp) { o.vx *= f; o.vy *= f; o.vz *= f; o._vm = o._vm.map(x => x * f); if (labRot(o)) o.wv = o.wv.map(x => x * f); } }
    }
  }
  for (const b of bodies) { b._vex = b.vx; b._vey = b.vy; b._vez = b.vz; }
  for (const rl of s.rails) {
    const th = rl.ang * DEG, along = -p.g * Math.sin(th);
    const Bn = p.Bz + labZB(s, rl.x, rl.y + rl.s * Math.sin(th), rl.z)[2];
    const kk = Bn * Bn * rl.w * rl.w / (rl.m * rl.R);
    if (kk > 1e-9) { const ue = along / kk, ex = Math.exp(-kk * dt); rl.s += ue * dt + (rl.u - ue) * (1 - ex) / kk; rl.u = ue + (rl.u - ue) * ex; }
    else { rl.s += rl.u * dt + 0.5 * along * dt * dt; rl.u += along * dt; }
    rl.emf = Bn * rl.w * rl.u; rl.I = rl.emf / rl.R;
    if (rl.I) s._diss = true;
    if (rl.s <= 0.15) { if (rl.u < 0) s._diss = true; rl.s = 0.15; rl.u = Math.max(0, rl.u); }
    if (rl.s >= rl.len - 0.1) { if (rl.u > 0) s._diss = true; rl.s = rl.len - 0.1; rl.u = Math.min(0, rl.u); }
  }
  /* 転がり抵抗：面に押しつけられて転がる球・円柱は、垂直抗力 N に比例する力 C_rr N を受けたのと同じだけエネルギーを失う */
  for (const b of bodies) {
    if (!(b.crr > 0) || b.fixed || b.held || b.shape === 'box') continue;
    const jN = vlen(b._jN); if (jN <= 0) continue;
    const K = labKE(b), v = Math.hypot(b.vx, b.vy, b.vz); if (K <= 1e-12 || v <= 1e-9) continue;
    const dE = Math.min(K, b.crr * jN * v), f = Math.sqrt((K - dE) / K);
    b.vx *= f; b.vy *= f; b.vz *= f; if (labRot(b) && b.wv) { b.wv[0] *= f; b.wv[1] *= f; b.wv[2] *= f; }
    s._diss = true; b._hot = true;
  }
  labWaterStep(s, p, dt);
  if (s._diss) s.heat = Math.max(0, Hq0 + Em0 + labWext(s) - Wx0 - labMech(s, p));
  /* 物体の温度：このステップで出た熱の半分を、ぶつかったり・こすれたりした物体が等しく受け取る（残りは面・床・空気へ。2D ラボと同じ） */
  { const dq = s.heat - Hq0; if (dq > 1e-12) { const rc = bodies.filter(b => !b.fixed && !b.att && (b._hit || b._kin || b._hot)); for (const b of rc) b.Qb = (b.Qb || 0) + dq / 2 / rc.length; } }
  s._trailT = (s._trailT || 0) + dt;
  if (s._trailT > 0.02) {
    s._trailT = 0;
    for (const b of bodies) if (b.tr && !b.fixed) { b.trail.push([b.x, b.y, b.z]); if (b.trail.length > 1500) b.trail.shift(); }
    if (p.com) { const c = labCOM(s); if (c) { s.comTr.push([c.x, c.y, c.z]); if (s.comTr.length > 1500) s.comTr.shift(); } }
  }
  const K = Math.max(1, Math.round(LAB_FWIN / dt)), inv = 1 / dt;
  for (const b of bodies) {
    if (b.fixed || b.held) { b.FN = [0, 0, 0]; b.FF = [0, 0, 0]; b.FC = [0, 0, 0]; b._fh = null; b._acc = null; continue; }
    const h = b._fh && b._fh.K === K ? b._fh : (b._fh = { K, i: 0, n: 0, a: new Float64Array(9 * K), sum: new Float64Array(9), v: new Float64Array(3 * (K + 2)), vi: 0, vn: 0 });
    { const Q = K + 2; h.v[h.vi * 3] = b.x; h.v[h.vi * 3 + 1] = b.y; h.v[h.vi * 3 + 2] = b.z; h.vn = Math.min(Q, h.vn + 1);
      if (h.vn >= 3) { const at = j => ((h.vi - j) % Q + Q) % Q * 3, P0 = at(0), P1 = at(1), Pa = at(h.vn - 2), Pb = at(h.vn - 1), T = (h.vn - 2) * dt * dt;
        b._vp = [0, 1, 2].map(c => (h.v[P0 + c] - h.v[P1 + c]) / dt);
        b._acc = [0, 1, 2].map(c => ((h.v[P0 + c] - h.v[P1 + c]) - (h.v[Pa + c] - h.v[Pb + c])) / T); } else b._acc = null;
      h.vi = (h.vi + 1) % Q; }
    const o = h.i * 9, cur = [...b._jN, ...b._jF, ...b._jC];
    for (let j = 0; j < 9; j++) { h.sum[j] += cur[j] - h.a[o + j]; h.a[o + j] = cur[j]; }
    h.i = (h.i + 1) % K; h.n = Math.min(K, h.n + 1);
    const w = inv / h.n;
    for (let k = 0; k < 3; k++) { b.FN[k] = h.sum[k] * w; b.FF[k] = h.sum[3 + k] * w; b.FC[k] = h.sum[6 + k] * w; }
  }
  for (const l of s.links) if (l.type !== 'spring') {
    const h = l._fh && l._fh.K === K ? l._fh : (l._fh = { K, i: 0, n: 0, a: new Float64Array(K), sum: 0 });
    const j = l._j || 0; h.sum += j - h.a[h.i]; h.a[h.i] = j; h.i = (h.i + 1) % K; h.n = Math.min(K, h.n + 1);
    l.T = h.sum * inv / h.n; l._jp = j;
  }
}

/* ----- はたらく力の一覧 ----- */
const LAB_FORCE = { wf: ['水から受ける力', 'q-vel'], g: ['重力', 'q-force'], N: ['垂直抗力', 'q-acc'], f: ['摩擦力', 'q-heat'], T: ['張力', 'q-mom'], k: ['弾性力', 'q-spring'], e: ['静電気力', 'q-mag'], B: ['ローレンツ力', 'q-mag'], air: ['空気抵抗', 'ink-2'], cf: ['遠心力', 'q-pos'], co: ['コリオリの力', 'q-pos'], buoy: ['浮力', 'q-vel'], wd: ['水の抵抗', 'ink-2'], C: ['物体から受ける力', 'ink-2'] };
function labForceList(s, p, b) {
  const L = [], m = b.m, out = u => [b.x + u[0] * b.r, b.y + u[1] * b.r, b.z + u[2] * b.r];
  const vx = labVx(b), vy = labVy(b), vz = labVz(b);
  if (p.g) L.push({ k: 'g', f: [0, -m * p.g, 0] });
  if (p.om) {
    const rx = b.x - p.oax, rz = b.z;
    if (Math.hypot(rx, rz) > 1e-6) L.push({ k: 'cf', f: [m * p.om * p.om * rx, 0, m * p.om * p.om * rz] });
    if (Math.hypot(vx, vz) > 1e-6) L.push({ k: 'co', f: [-2 * m * p.om * vz, 0, 2 * m * p.om * vx] });
  }
  if (b.q) {
    const q = b.q * 1e-6, ZE = labZE(s, b.x, b.y, b.z, s.t || 0);
    qplRefresh(s); const PE = QPL.length ? labPlateE(b.x, b.y, b.z) : [0, 0, 0];
    const e = [q * (p.Ex + ZE[0] + PE[0]), q * (p.Ey + ZE[1] + PE[1]), q * (p.Ez + ZE[2] + PE[2])];
    for (const o of s.bodies) {
      if (o === b || !o.q || (p.nomut && !o.fixed && !b.fixed)) continue;
      const dx = b.x - o.x, dy = b.y - o.y, dz = b.z - o.z, dd = Math.hypot(dx, dy, dz) || 1, d = Math.max(dd, b.r + o.r), f = KC * q * o.q * 1e-6 / (d * d);
      e[0] += f * dx / dd; e[1] += f * dy / dd; e[2] += f * dz / dd;
    }
    if (Math.hypot(...e) > 0) L.push({ k: 'e', f: e });
    const B = labZB(s, b.x, b.y, b.z); B[0] += p.Bx; B[1] += p.By; B[2] += p.Bz;
    if (Math.hypot(...B)) { const F = cross([vx, vy, vz], B).map(x => x * q); if (Math.hypot(...F) > 0) L.push({ k: 'B', f: F }); }
  }
  if (p.k || p.ra) { const v = Math.hypot(vx, vy, vz), c = (p.k || 0) + (p.ra && v > 1e-9 ? 0.5 * p.ra * labCdA(b, [vx / v, vy / v, vz / v]) * v : 0); if (c) L.push({ k: 'air', f: [-c * vx, -c * vy, -c * vz] }); }
  if (s._flFD && !b.fixed && !b.held) { const f0 = b._flFw, f = f0 && { F: f0.Fc ? f0.F.map((v, k) => v + f0.Fc[k]) : f0.F }; if (f && Math.hypot(f.F[0], f.F[1], f.F[2]) > 1e-6) L.push({ k: 'wf', f: f.F.slice() }); }
  if (s.tanks.length && !b.fixed && !b.held) {
    const w = labWater(s, p, b);
    if (w) { if (w.by > 0) L.push({ k: 'buoy', f: [0, w.by, 0], at: labRot(b) ? w.at : undefined }); if (w.c * Math.hypot(vx, vy, vz) > 1e-4) L.push({ k: 'wd', f: [-w.c * vx, -w.c * vy, -w.c * vz] }); }
  }
  for (const l of s.links) {
    const isA = l.a.kind === 'body' && l.a.id === b.id, isB = l.b.kind === 'body' && l.b.id === b.id;
    const vi = l.via ? l.via.findIndex(v => v.kind === 'body' && v.id === b.id) : -1;
    if (!isA && !isB && vi < 0) continue;
    if (l.type === 'string') {
      const P = labStringPath(s, l), T = l.T || 0; if (!P || T <= 0) continue;
      if (isA) { const t = P.S[0].t; L.push({ k: 'T', f: t.map(x => T * x), at: out(t) }); }
      if (isB) { const t = P.S[P.S.length - 1].t; L.push({ k: 'T', f: t.map(x => -T * x), at: out(t.map(x => -x)) }); }
      if (vi >= 0) {
        const a = P.S[vi], c = P.S[vi + 1];
        L.push({ k: 'T', f: a.t.map(x => -T * x), at: [a.x2, a.y2, a.z2] }, { k: 'T', f: c.t.map(x => T * x), at: [c.x1, c.y1, c.z1] });
      }
      continue;
    }
    const A = labPos(s, l.a), B = labPos(s, l.b); if (!A || !B) continue;
    const dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, d = Math.hypot(dx, dy, dz) || 1e-9, u = [dx / d, dy / d, dz / d];
    const sgn = isA ? 1 : -1;
    if (l.type === 'spring') {
      const vA = l.a.kind === 'body' ? A : { vx: 0, vy: 0, vz: 0 }, vB = l.b.kind === 'body' ? B : { vx: 0, vy: 0, vz: 0 };
      const f = l.k * (d - l.L0) + (l.c || 0) * ((vB.vx - vA.vx) * u[0] + (vB.vy - vA.vy) * u[1] + (vB.vz - vA.vz) * u[2]);
      L.push({ k: 'k', f: u.map(x => sgn * f * x), at: out(u.map(x => sgn * x)) });
    } else {
      const T = l.T || 0;
      if (Math.abs(T) > 1e-9) L.push({ k: 'T', name: T >= 0 ? '棒が引く力' : '棒が押す力', f: u.map(x => sgn * T * x), at: out(u.map(x => sgn * x)) });
    }
  }
  const N = Math.hypot(...b.FN), thr = 2e-3 * Math.max(m * (p.g || 0), 1e-4);
  const cp = N > 0 ? out(b.FN.map(x => -x / N)) : null;
  if (N > thr) L.push({ k: 'N', f: b.FN.slice(), at: cp });
  if (Math.hypot(...b.FF) > thr && cp) L.push({ k: 'f', f: b.FF.slice(), at: cp });
  const Cc = Math.hypot(...b.FC);
  if (Cc > thr) L.push({ k: 'C', f: b.FC.slice(), at: out(b.FC.map(x => -x / Cc)) });
  if (b._acc && N > thr && Cc <= thr && !b.soft && !b.fixed && !b.held && !labInJoint(s, b)) {
    const S = [0, 0, 0]; for (const f of L) for (let c = 0; c < 3; c++) S[c] += f.f[c];
    const r = [0, 1, 2].map(c => m * b._acc[c] - S[c]), n = b.FN.map(x => x / N), rn = r[0] * n[0] + r[1] * n[1] + r[2] * n[2], t = r.map((x, c) => x - rn * n[c]);
    const iN = L.findIndex(f => f.k === 'N'); L[iN] = Object.assign({}, L[iN], { f: L[iN].f.map((x, c) => x + rn * n[c]) });
    const iF = L.findIndex(f => f.k === 'f');
    const vp = b._vp || [0, 0, 0], vn = vp[0] * n[0] + vp[1] * n[1] + vp[2] * n[2];
    if (Math.hypot(...vp.map((x, c) => x - vn * n[c])) > 1e-3) { /* すべっているときの摩擦力は μ'N のまま */ }
    else if (iF >= 0) L[iF] = Object.assign({}, L[iF], { f: L[iF].f.map((x, c) => x + t[c]) });
    else if ((b.mu || 0) > 0 && Math.hypot(...t) > thr) L.push({ k: 'f', f: t, at: cp });
  }
  return L;
}
function labSum(L) { const F = [0, 0, 0]; for (const f of L) { F[0] += f.f[0]; F[1] += f.f[1]; F[2] += f.f[2]; } return F; }
/* 止まっているとき：写しの世界を少しだけ動かして、垂直抗力・摩擦力・張力の平均を求める */
function labPreroll(s, p) {
  const w = labWorld(); labFill(w, labToJSON(s, p).world); w._fast = true;
  if (w.bodies.length !== s.bodies.length || w.links.length !== s.links.length) return;
  w.bodies.forEach((b, i) => { const o = s.bodies[i]; b.qt = o.qt.slice(); b.wv = o.wv.slice(); for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz']) b[k] = o[k]; });
  const dt = 1 / 480, n0 = 8, n1 = 40, acc = w.bodies.map(() => [0, 0, 0, 0, 0, 0, 0, 0, 0]), lac = w.links.map(() => 0);
  const q = Object.assign({}, p, { strobe: 0, com: false });
  let v0 = null, pp = null;
  for (let k = 0; k < n1; k++) {
    labStep(w, q, dt);
    if (k === n0 - 2) v0 = w.bodies.map(b => [b.x, b.y, b.z]); if (k === n0 - 1) v0 = w.bodies.map((b, i) => [(b.x - v0[i][0]) / dt, (b.y - v0[i][1]) / dt, (b.z - v0[i][2]) / dt]);
    if (k === n1 - 2) pp = w.bodies.map(b => [b.x, b.y, b.z]);
    if (k < n0) continue;
    w.bodies.forEach((b, i) => { const a = acc[i]; for (let j = 0; j < 3; j++) { a[j] += b._jN[j]; a[3 + j] += b._jF[j]; a[6 + j] += b._jC[j]; } });
    w.links.forEach((l, i) => { lac[i] += l._j || 0; });
  }
  const k = 1 / ((n1 - n0) * dt);
  s.bodies.forEach((b, i) => {
    const a = acc[i];
    if (b.fixed || b.held) { labFZero(b); return; }
    b.FN = [a[0] * k, a[1] * k, a[2] * k]; b.FF = [a[3] * k, a[4] * k, a[5] * k]; b.FC = [a[6] * k, a[7] * k, a[8] * k];
    { const W = w.bodies[i], v1 = [(W.x - pp[i][0]) / dt, (W.y - pp[i][1]) / dt, (W.z - pp[i][2]) / dt]; b._fh = null; b._acc = v1.map((x, c) => (x - v0[i][c]) * k); b._vp = v1; }
    if (b.shape === 'box' && !b.rigid) b.qt = w.bodies[i].qt.slice();
  });
  s.links.forEach((l, i) => { if (l.type !== 'spring') l.T = lac[i] * k; });
}
function labEnergy(s, p) {
  let K = 0, Ug = 0, Us = 0, Ue = 0, Uc = 0;
  for (const b of shAll(s)) { K += c3KE(b); Ug += b.m * p.g * (b.y - b.y0); }
  for (const c of s.curves) if (c.mvM) { if (c3On(c)) { const b = c3(c); K += c3KE(b); Ug += b.m * p.g * (b.y - b.y0); continue; } K += 0.5 * c.mvM * ((c.mvV || 0) ** 2 + (c.mvVy || 0) ** 2); if (c.mvFall) Ug += c.mvM * p.g * (c.mvDy || 0); }
  for (const b of s.bodies) {
    if (!b.fixed) { K += labKE(b); Ug += b.m * p.g * b.y; if (p.om) Uc -= 0.5 * b.m * p.om * p.om * (sq(b.x - p.oax) + sq(b.z)); }
    if (b.q && !b.fixed) Ue += -b.q * 1e-6 * (p.Ex * b.x + p.Ey * b.y + p.Ez * b.z) + (labHasQ(s) ? (qplRefresh(s), b.q * 1e-6 * labPlateV(b.x, b.y, b.z)) : 0);
  }
  const qb = s.bodies.filter(b => b.q);
  for (let i = 0; i < qb.length; i++) for (let k = i + 1; k < qb.length; k++) {
    const a = qb[i], b = qb[k]; if (p.nomut && !a.fixed && !b.fixed) continue;
    const d = Math.max(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), a.r + b.r);
    Ue += KC * a.q * 1e-6 * b.q * 1e-6 / d;
  }
  for (const l of s.links) if (l.type === 'spring') { const A = labPos(s, l.a), B = labPos(s, l.b); if (A && B) Us += 0.5 * l.k * sq(Math.hypot(B.x - A.x, B.y - A.y, B.z - A.z) - l.L0); }
  if (s.bodies.some(b => b.softR)) { const sv = s.bodies.map(b => [b.fox, b.foy, b.foz]); Us += labSoftForces(s, 0); s.bodies.forEach((b, i) => { b.fox = sv[i][0]; b.foy = sv[i][1]; b.foz = sv[i][2]; }); }
  for (const rl of s.rails) { K += 0.5 * rl.m * rl.u * rl.u; Ug += rl.m * p.g * (rl.y + rl.s * Math.sin(rl.ang * DEG)); }
  const Wb = s.wbelt || 0, Ww = s.wwater || 0, Wz = s.wzone || 0, Wp = s.wpump || 0;
  return { K, Ug, Us, Ue, Uc, Q: s.heat, Wb, Ww, Wz, Wp, tot: K + Ug + Us + Ue + Uc + s.heat - Wb - Ww - Wz - Wp };
}

const LAB_ENV0 = ENV0;
const LAB_PRESETS = {
  loop: {
    name: 'ジェットコースター（ループ）',
    note: '高い所から放した球が、ループを回りきれるか試します。「選ぶ・動かす」で球をドラッグして、放す高さを変えてみましょう。摩擦がなければ、運動エネルギーと位置エネルギーの和は一定です。',
    env: { g: 9.8, k: 0, Ex: 0, Ey: 0, Bz: 0, floor: true, walls: false },
    world: { curves: [{ shape: 'loop', at: [5.2, 0.3], mu: 0 }], bodies: [{ x: 1.12, y: 4.436, m: 1, r: 0.15, mu: 0, e: 0, tr: true }] },
  },
  valley: {
    name: 'U字の谷（エネルギーの移り変わり）',
    note: '摩擦のない谷を、球が行ったり来たりします。右上の棒グラフで、運動エネルギーと位置エネルギーの和が変わらないことを確かめましょう。谷を選んで摩擦係数を上げると、熱が増えていきます。',
    env: { g: 9.8, k: 0, Ex: 0, Ey: 0, Bz: 0, floor: true, walls: false },
    world: { curves: [{ shape: 'valley', at: [4.6, 0.4], mu: 0 }], bodies: [{ x: 2.5, y: 2.941, m: 1, r: 0.2, mu: 0, e: 0, tr: false }] },
  },
  strobe: {
    name: '水平投射と自由落下（ストロボ写真）',
    note: '0.1 秒ごとの位置（ストロボ）で、水平に投げた球と、静かに放した球を比べます。同じ時刻の高さがそろうので、水平に投げた球も鉛直方向には自由落下していることがわかります。水平方向は等速直線運動です。右の球を選んで、初速度を変えてみましょう。',
    env: Object.assign({}, LAB_ENV0, { walls: true }),
    disp: { strobe: 0.1, trail: false, ebar: false }, graph: 'vy', sel: 1,
    world: { bodies: [{ x: 0.5, y: 5.2, m: 1, r: 0.15, e: 0.3, mu: 0.3 }, { x: 0.95, y: 5.2, vx: 3.5, m: 1, r: 0.15, e: 0.3, mu: 0.3 }] },
  },
  incline2: {
    name: '斜面上で静止する物体（力のつりあい）',
    note: '摩擦のある斜面の上で、物体が静止しています（静止摩擦係数 0.6、動摩擦係数 0.4）。物体には重力・垂直抗力・静止摩擦力の 3 つの力がはたらき、つりあっています（合力 0）。斜面を選んで静止摩擦係数を 0.5 より小さくすると、すべり出します（この斜面は tan θ ＝ 0.5）。すべっている間は、動摩擦力 μ′N がはたらきます。',
    env: LAB_ENV0,
    disp: { fbd: true, ebar: false },
    world: { segs: [{ x1: 0.6, y1: 4.0, x2: 7.6, y2: 0.5, mu: 0.6, muk: 0.4 }], bodies: [{ x: 4.1565, y: 2.613, m: 1, r: 0.35, shape: 'box', e: 0, mu: 0.6, muk: 0.4 }] },
  },
  incline: {
    name: '斜面を滑る物体と摩擦熱',
    note: '摩擦のある斜面を滑り下りると、力学的エネルギーの一部が熱に変わります。右上のエネルギーの棒で、熱を含めた合計が一定になることを確かめてください。',
    env: { g: 9.8, k: 0, Ex: 0, Ey: 0, Bz: 0, floor: true, walls: true },
    world: { segs: [{ x1: 0.5, y1: 4, x2: 6, y2: 0.4, mu: 0.25 }], bodies: [{ x: 0.91, y: 3.975, m: 1, r: 0.2, q: 0, mu: 0.25, e: 0, shape: 'box', tr: false }] },
  },
  roll: {
    name: '転がる球とすべる球（剛体と質点）',
    note: '同じ傾きの斜面を、上は摩擦のない斜面をすべる球（質点）、下は摩擦のある斜面を転がる球（剛体）が下ります。転がる球は、位置エネルギーの一部が回転の運動エネルギーになるので、加速度が 5/7 倍（中身のつまった球）になり、遅れていきます。球を選んで「扱い方」を切りかえて比べましょう。',
    env: Object.assign({}, LAB_ENV0, { walls: true }),
    disp: { strobe: 0.2, trail: false }, sel: 1,
    world: {
      segs: [{ x1: 0.5, y1: 5.4, x2: 9.5, y2: 3.0, mu: 0 }, { x1: 0.5, y1: 2.9, x2: 9.5, y2: 0.5, mu: 0.5 }],
      bodies: [{ x: 0.9902, y: 5.6315, m: 1, r: 0.35, e: 0, mu: 0 }, { x: 0.9902, y: 3.1315, m: 1, r: 0.35, e: 0, mu: 0.5, rigid: true }],
    },
  },
  tip: {
    name: '机から落ちる箱（剛体の回転）',
    note: '机の上をすべってきた箱（剛体）が、机のはしで角を支点に回り始め、回転しながら落ちていきます。箱を選んで「扱い方」を質点にすると、回転せずにそのまま落ちます。箱の「はじめの傾き」や速さを変えて試しましょう。',
    env: LAB_ENV0,
    disp: { trail: false, strobe: 0.1 },
    world: { segs: [{ x1: 0.2, y1: 3, x2: 5, y2: 3, mu: 0.05 }], bodies: [{ x: 3, y: 3.3, vx: 2.5, m: 1, r: 0.3, e: 0.2, mu: 0.3, shape: 'box', rigid: true }] },
  },
  conveyor: {
    name: 'ベルトコンベアに物体をのせる',
    note: '右向きに 2 m/s で動くベルトの上に、静かに物体（1 kg）をのせます。はじめはベルトに対してすべるので、動摩擦力（μ′ ＝ 0.3）で加速し、ベルトと同じ速さになると一定の速さで運ばれます。すべっている間に熱になるエネルギーは ½mu² ＝ 2 J で、ベルトがした仕事 mu² ＝ 4 J のちょうど半分です（残りの半分が物体の運動エネルギー）。',
    env: LAB_ENV0,
    disp: { fbd: true, trail: false, strobe: 0.2 },
    world: { segs: [{ x1: 1, y1: 1.5, x2: 9, y2: 1.5, mu: 0.3, muk: 0.3, belt: 2 }], bodies: [{ x: 1.8, y: 1.75, m: 1, r: 0.25, shape: 'box', e: 0, mu: 0.3, muk: 0.3 }] },
  },
  conveyor2: {
    name: '斜めのベルトコンベアで運び上げる',
    note: '斜めのベルトコンベアが物体を運び上げます。物体がベルトと同じ速さになったあとは、静止摩擦力が重力の斜面方向の分力とつりあい、一定の速さで上がっていきます。ベルトがした仕事が、物体の位置エネルギーと熱になることを、右上のエネルギーの棒で確かめましょう。',
    env: LAB_ENV0,
    disp: { fbd: true, trail: false },
    world: { segs: [{ x1: 1, y1: 0.6, x2: 8.5, y2: 3.4, mu: 0.8, muk: 0.6, belt: 1.5 }], bodies: [{ x: 1.913, y: 1.208, m: 1, r: 0.25, shape: 'box', e: 0, mu: 0.8, muk: 0.6 }] },
  },
  atwood: {
    name: 'アトウッドの器械（定滑車）',
    note: '定滑車にかけた糸の両端に、1.2 kg と 1.0 kg のおもりをつるします。重いほうが下がり、加速度は a ＝ (m₁ − m₂)g ÷ (m₁ ＋ m₂) ≒ 0.89 m/s²、糸の張力は T ＝ 2m₁m₂g ÷ (m₁ ＋ m₂) ≒ 10.7 N です。v-t グラフの傾きと、おもりにはたらく力を確かめましょう。糸を選ぶと張力が読めます。',
    env: LAB_ENV0,
    disp: { fbd: true, trail: false },
    world: {
      pulleys: [{ id: 'p1', x: 5, y: 5.2, r: 0.25, mount: 'up' }],
      bodies: [{ id: 'b1', x: 4.75, y: 2.2, m: 1.2, r: 0.2, shape: 'box', e: 0, mu: 0 }, { id: 'b2', x: 5.25, y: 2.2, m: 1, r: 0.2, shape: 'box', e: 0, mu: 0 }],
      links: [{ type: 'string', a: 'b1', b: 'b2', via: ['p1'] }],
    },
  },
  cart: {
    name: '台車とおもり（滑車で引く）',
    note: 'なめらかな机の上の台車（2.0 kg）を、滑車にかけた糸でおもり（0.5 kg）が引きます。おもりが床に着くまでは等加速度運動（a ＝ mg ÷ (M ＋ m) ≒ 1.96 m/s²）、着いたあとは等速直線運動になることを v-t グラフで確かめましょう。机を選んで摩擦係数を変えることもできます。',
    env: LAB_ENV0,
    disp: { fbd: true, trail: false },
    world: {
      segs: [{ x1: 0.2, y1: 3, x2: 7, y2: 3, mu: 0 }, { x1: 6.5, y1: 3, x2: 6.5, y2: 3.45, mu: 0 }],
      pulleys: [{ id: 'p1', x: 7.2, y: 3.05, r: 0.2, mount: 'left' }],
      bodies: [{ id: 'b1', x: 1, y: 3.25, m: 2, r: 0.25, shape: 'box', e: 0, mu: 0 }, { id: 'b2', x: 7.4, y: 2.4, m: 0.5, r: 0.15, shape: 'box', e: 0, mu: 0 }],
      links: [{ type: 'string', a: 'b1', b: 'b2', via: ['p1'] }],
    },
  },
  mpulley: {
    name: '動滑車（力は半分、引く長さは 2 倍）',
    note: '天井から動滑車の下を通した糸を定滑車にかけ、はしにおもり（1.2 kg）をつるしています。動滑車と荷物（合わせて 2.0 kg）は 2 本の糸で支えられるので、張力は重さのほぼ半分で済みます。そのかわり、荷物が上がる距離はおもりが下がる距離の半分です。動滑車を選ぶと、上向きに張力 2 本分の力がはたらいているのがわかります。',
    env: LAB_ENV0,
    disp: { fbd: true, trail: false }, sel: 0,
    world: {
      anchors: [{ id: 'a1', x: 4.4, y: 5.6 }],
      pulleys: [{ id: 'p1', x: 5.3, y: 5.3, r: 0.3, mount: 'up' }],
      bodies: [{ id: 'w1', x: 4.7, y: 3.4, m: 0.2, r: 0.3, shape: 'wheel', e: 0, mu: 0 }, { id: 'b1', x: 4.7, y: 2.5, m: 1.8, r: 0.25, shape: 'box', e: 0, mu: 0 }, { id: 'b2', x: 5.6, y: 1.8, m: 1.2, r: 0.2, shape: 'box', e: 0, mu: 0 }],
      links: [{ type: 'string', a: 'a1', b: 'b2', via: ['w1', 'p1'] }, { type: 'string', a: 'w1', b: 'b1' }],
    },
  },
  vspring: {
    name: '鉛直ばね振り子（単振動）',
    note: 'ばね（ばね定数 20 N/m）につるした 0.5 kg のおもりは、つりあいの位置を中心に単振動します。周期は T ＝ 2π√(m/k) ≒ 0.99 s で、振幅や重力加速度によりません（「環境」で重力を月にしても周期は同じ）。グラフで y-t を見てみましょう。',
    env: LAB_ENV0,
    disp: { fbd: true, trail: false }, graph: 'y',
    world: { anchors: [{ id: 'a1', x: 5, y: 5.7 }], bodies: [{ id: 'b1', x: 5, y: 3.455, m: 0.5, r: 0.2, e: 0, mu: 0 }], links: [{ type: 'spring', a: 'a1', b: 'b1', k: 20, L0: 1.5 }] },
  },
  pend: {
    name: '単振り子（周期と糸の長さ）',
    note: '長さ 2.0 m の糸につるしたおもりを、少し傾けて放します。振れ幅が小さいとき、周期は T ＝ 2π√(L/g) ≒ 2.84 s で、おもりの質量や振れ幅によりません。糸を選んで長さを変えたり、「環境」で重力を月にしたりして、x-t グラフで周期の変化を確かめましょう。',
    env: LAB_ENV0,
    disp: { fbd: true, trail: true, strobe: 0.2 }, graph: 'x',
    world: { anchors: [{ id: 'a1', x: 5, y: 5.6 }], bodies: [{ id: 'b1', x: 5.5176, y: 3.6681, m: 0.5, r: 0.15, e: 0, mu: 0, tr: true }], links: [{ type: 'string', a: 'a1', b: 'b1', L0: 2 }] },
  },
  coupled: {
    name: 'ばねでつないだ2つのおもり（連成振動）',
    note: '片方だけを動かすと、振動がもう片方に移り、また戻ってきます。摩擦のない床の上で観察します。',
    env: { g: 9.8, k: 0, Ex: 0, Ey: 0, Bz: 0, floor: true, walls: false },
    world: { anchors: [{ id: 'a1', x: 1.5, y: 0.25 }, { id: 'a2', x: 8.5, y: 0.25 }], bodies: [{ id: 'b1', x: 4.1, y: 0.25, m: 1, r: 0.25, mu: 0, e: 0, shape: 'box' }, { id: 'b2', x: 6.1, y: 0.25, m: 1, r: 0.25, mu: 0, e: 0, shape: 'box' }], links: [{ type: 'spring', a: 'a1', b: 'b1', k: 20, L0: 2.3 }, { type: 'spring', a: 'b1', b: 'b2', k: 8, L0: 2.3 }, { type: 'spring', a: 'b2', b: 'a2', k: 20, L0: 2.3 }] },
  },
  collide: {
    name: '2球の衝突（運動量の保存）',
    note: 'なめらかな床の上で、2.0 kg の球が静止している 1.0 kg の球に衝突します。重心（⊕）は衝突の前後で同じ速さで進み、運動量の合計（グラフ）は変わりません。球を選んではね返り係数 e を変えてみましょう（e ＝ 1 のときは運動エネルギーも保存されます）。',
    env: LAB_ENV0,
    disp: { com: true, strobe: 0.2, trail: false }, graph: 'px',
    world: { bodies: [{ x: 1.6, y: 0.22, vx: 2, m: 2, r: 0.22, e: 1, mu: 0 }, { x: 5.5, y: 0.22, m: 1, r: 0.22, e: 1, mu: 0 }] },
  },
  cradle: {
    name: '糸でつるした球の衝突',
    note: '左の球を持ち上げて放すと、衝突で運動量とエネルギーが右の球へ受けわたされます。はね返り係数を変えて比べてください。',
    env: { g: 9.8, k: 0, Ex: 0, Ey: 0, Bz: 0, floor: true, walls: false },
    world: { anchors: [{ id: 'a1', x: 4.2, y: 5.5 }, { id: 'a2', x: 4.8, y: 5.5 }, { id: 'a3', x: 5.4, y: 5.5 }],
      bodies: [{ id: 'b1', x: 2.4634, y: 4.5049, m: 0.5, r: 0.3, e: 1 }, { id: 'b2', x: 4.8, y: 3.5, m: 0.5, r: 0.3, e: 1 }, { id: 'b3', x: 5.4, y: 3.5, m: 0.5, r: 0.3, e: 1 }],
      links: [{ type: 'string', a: 'a1', b: 'b1', L0: 2 }, { type: 'string', a: 'a2', b: 'b2', L0: 2 }, { type: 'string', a: 'a3', b: 'b3', L0: 2 }] },
  },
  space1: {
    name: '宇宙空間：ななめの衝突（運動量の保存）',
    note: '重力も床もない、何もない空間です。動いている球が、止まっている同じ質量の球にななめに衝突します。運動量は x・y の向きそれぞれで保存され、重心（⊕）はまっすぐ同じ速さで進みます。e ＝ 1 で同じ質量なら、衝突後の 2 球は直角の向きに分かれます。',
    env: { g: 0, k: 0, Ex: 0, Ey: 0, Bz: 0, floor: false, walls: false },
    disp: { com: true, strobe: 0.25, trail: false }, graph: 'px',
    world: { bodies: [{ x: 1.2, y: 3.25, vx: 2, m: 1, r: 0.3, e: 1, mu: 0 }, { x: 4.6, y: 2.95, m: 1, r: 0.3, e: 1, mu: 0 }] },
  },
  space2: {
    name: '宇宙空間：ばねでつないだ 2 物体（重心の運動）',
    note: 'ばねでつないだ 2 つの物体を、回しながら投げ出します。2 つは伸び縮みしながら回転しますが、外から力がはたらかないので、重心（⊕）は等速直線運動をします。',
    env: { g: 0, k: 0, Ex: 0, Ey: 0, Bz: 0, floor: false, walls: false },
    disp: { com: true, trail: true },
    world: { bodies: [{ id: 'b1', x: 2.0, y: 3.0, vx: 0.4, vy: 0.9, m: 2, r: 0.28, e: 1, mu: 0, tr: true }, { id: 'b2', x: 3.6, y: 3.0, vx: 0.4, vy: -1.8, m: 1, r: 0.2, e: 1, mu: 0, tr: true }], links: [{ type: 'spring', a: 'b1', b: 'b2', k: 15, L0: 1.4 }] },
  },
  space3: {
    name: '宇宙空間：回転する箱に球が当たる（剛体）',
    note: '回転しながら浮かんでいる箱（剛体）に、球が当たります。衝突で運動量だけでなく回転のようすも変わります。箱を選んで「質点」に切りかえると、回転を考えない場合と比べられます。',
    env: { g: 0, k: 0, Ex: 0, Ey: 0, Bz: 0, floor: false, walls: false },
    disp: { com: true, trail: true },
    world: { bodies: [{ x: 5.5, y: 3.0, m: 2, r: 0.5, shape: 'box', rigid: true, w0: 1.2, e: 0.6, mu: 0.3, tr: true }, { x: 1.2, y: 3.35, vx: 2.5, m: 0.5, r: 0.18, e: 0.6, mu: 0.3, tr: true }] },
  },
  epend: {
    name: '帯電した振り子と電場',
    note: '帯電した振り子を水平な電場の中に置くと、つりあいの位置が傾きます。重力と電気力を合わせた「見かけの重力」で振動します。',
    env: { g: 9.8, k: 0, Ex: 300, Ey: 0, Bz: 0, floor: true, walls: false },
    world: { anchors: [{ id: 'a1', x: 5, y: 5.6 }], bodies: [{ id: 'b1', x: 5, y: 3.4, m: 0.01, r: 0.15, q: 200, tr: false }], links: [{ type: 'rod', a: 'a1', b: 'b1' }] },
  },
  coulomb: {
    name: '2つの電荷（クーロン力）',
    note: '固定した電荷のそばに、同じ符号の電荷をもつ軽い球を置きます。重力がないので、反発力だけを受けて遠ざかります。',
    env: { g: 0, k: 0, Ex: 0, Ey: 0, Bz: 0, floor: false, walls: true },
    world: { bodies: [{ x: 3, y: 3, m: 1, r: 0.2, q: 20, fixed: true }, { x: 4.2, y: 3.4, m: 0.05, r: 0.12, q: 10, tr: true }] },
  },
  rail: {
    name: '落下する導体棒（電磁誘導と終端速度）',
    note: '磁場の中でレールに沿って落ちる導体棒には誘導電流が流れ、落下を妨げる力がはたらきます。速さは一定（終端速度）に近づき、位置エネルギーはジュール熱に変わります。',
    env: { g: 9.8, k: 0, Ex: 0, Ey: 0, Bz: 1, floor: true, walls: false },
    world: { rails: [{ x: 5, y: 0.4, ang: 90, len: 5, w: 1.2, R: 2, m: 0.1, s: 4.8, u: 0 }] },
  },
  cycloid: {
    name: '重力と磁場の中の荷電粒子',
    note: '静かに放した荷電粒子は、重力と磁場からのローレンツ力を受けて、サイクロイドという曲線を描きながら横へ流れていきます。',
    env: { g: 9.8, k: 0, Ex: 0, Ey: 0, Bz: 5, floor: true, walls: false },
    world: { bodies: [{ x: 8.5, y: 5.2, m: 0.002, r: 0.12, q: 1000, tr: true }] },
  },
  cyclotron: {
    name: '磁場の中の荷電粒子（等速円運動）',
    note: '重力をなくし、磁場だけの中で荷電粒子を打ち出すと等速円運動をします。電場を加えると、円がずれながら進みます（ドリフト）。',
    env: { g: 0, k: 0, Ex: 0, Ey: 0, Bz: 5, floor: false, walls: false },
    world: { bodies: [{ x: 5, y: 4.4, vx: 3, vy: 0, m: 0.002, r: 0.12, q: 1000, tr: true }] },
  },
  buoy: {
    name: '水に浮かぶ物体と沈む物体（浮力）',
    note: '物体は、押しのけた水の重さに等しい浮力 ρVg を受けます（アルキメデスの原理）。物体が落ちると水しぶきや波が立ちます。左の木の箱（密度 500 kg/m³）は半分、まん中の氷のような箱（約 900 kg/m³）は 9 割ほど沈んで浮かび、右の石の球（約 2400 kg/m³）は底まで沈みます。物体が入った分だけ水面も上がります。',
    env: { g: 9.8, k: 0, Ex: 0, Ey: 0, Bz: 0, floor: true, walls: false, liq: 'part' },
    disp: { fbd: true, trail: false }, graph: 'y', sel: 0,
    world: { tanks: [{ x: 2.5, y: 0, z: 0, w: 5, h: 2, d: 1.2, lvl: 1.2 }], bodies: [{ x: 3.6, y: 2.6, m: 32, r: 0.2, e: 0, mu: 0.3, shape: 'box' }, { x: 5, y: 2.6, m: 58, r: 0.2, e: 0, mu: 0.3, shape: 'box' }, { x: 6.4, y: 2.6, m: 80, r: 0.2, e: 0.2 }] },
  },
  faucet: {
    name: '蛇口から水をためる（トリチェリの定理）',
    note: '蛇口から水を入れると、水槽の水位が上がります。側面の下の穴から出る水は、水位が上がるほど勢いよく飛びます（トリチェリの定理 v = √(2gh)）。しばらくすると、入る量と出る量がつりあう水位で一定になります。右の水槽には軽い球が浮かんでいて、水位といっしょに上がります。3D ラボでは、水面を平らとする簡単な式で計算しています。',
    env: { g: 9.8, k: 0, Ex: 0, Ey: 0, Bz: 0, floor: true, walls: false, liq: 'part' },
    disp: { trail: false, ebar: false }, graph: 'h', selTank: 0,
    world: { tanks: [{ x: 2.2, y: 2, z: 0, w: 1.6, h: 2, d: 0.6, lvl: 0, hole: 300 }, { x: 3.86, y: 0, z: 0, w: 3.8, h: 1.1, d: 0.8, lvl: 0.15 }], faucets: [{ x: 3, y: 4.9, rate: 80 }], bodies: [{ x: 6.6, y: 0.6, m: 8, r: 0.18, e: 0 }] },
  },
  empty: {
    name: '何もない台',
    note: '',
    env: LAB_ENV0,
    world: {},
  },
  emptySpace: {
    name: '何もない空間（重力・床なし）',
    note: '',
    env: { g: 0, k: 0, Ex: 0, Ey: 0, Bz: 0, floor: false, walls: false },
    world: {},
  },
};

/* 立体ならではの例題（2D ラボの例題のあとに並べる） */
const LAB_PRESETS_3D = {
  helix: {
    name: '磁場の中の荷電粒子（らせん運動）',
    note: '上向きの一様な磁場（B ＝ 5 T）の中に、斜め上向きに荷電粒子を打ち出します。磁場に垂直な速さの成分は等速円運動に、平行な成分は等速直線運動になるので、粒子はらせんを描いて上っていきます。粒子を選んで、速度の向きや電荷の符号を変えてみましょう。',
    env: { g: 0, k: 0, Ex: 0, Ey: 0, Ez: 0, Bx: 0, By: 5, Bz: 0, floor: false, walls: false },
    disp: { trail: true }, cam: 'iso',
    world: { bodies: [{ x: 6.2, y: 0.3, z: 0, vx: 0, vy: 0.6, vz: 3, m: 0.002, r: 0.12, q: 1000, e: 1, tr: true }] },
  },
  exb: {
    name: '電場と磁場が直交する空間（E×B ドリフト）',
    note: '上向きの磁場（5 T）と、手前向きの電場（10 V/m）が直交しています。静かに放した荷電粒子はサイクロイドを描きながら、電場にも磁場にも垂直な向き（左）へ流れていきます。正の電荷（赤）と負の電荷（青）を比べると、回る向きは逆なのに、流れる向きは同じです（速さ E/B ＝ 2 m/s）。ここでは 2 つの粒子どうしのクーロン力は考えません（「環境」で切りかえられます）。',
    env: { g: 0, k: 0, Ex: 0, Ey: 0, Ez: 10, Bx: 0, By: 5, Bz: 0, floor: false, walls: false, nomut: true },
    disp: { trail: true }, cam: 'iso',
    world: { bodies: [{ x: 9.5, y: 3.6, z: -0.8, m: 0.002, r: 0.12, q: 1000, e: 1, tr: true }, { x: 9.5, y: 2.2, z: 0.8, m: 0.002, r: 0.12, q: -1000, e: 1, tr: true }] },
  },
  conical: {
    name: '円錐振り子',
    note: '長さ 2.5 m の糸につるした球が、水平な円をえがいて回ります。重力と張力の合力が向心力になっています（糸の傾き 37°）。周期は 2π√(L cos θ / g) ≒ 2.84 s です。「合力」を表示して、いつも円の中心を向くことを確かめましょう。',
    env: { g: 9.8 }, disp: { fbd: true, sf: true, trail: true }, cam: 'iso',
    world: { anchors: [{ id: 'a1', x: 5, y: 5.5, z: 0 }], bodies: [{ id: 'b1', x: 6.5, y: 3.5, z: 0, vz: 3.3204, m: 0.5, r: 0.15, e: 0.5, tr: true }], links: [{ type: 'string', a: 'a1', b: 'b1', L0: 2.5 }] },
  },
  springpend: {
    name: 'ばね振り子（立体の中の動き）',
    note: 'ばねにつるしたおもりを横にずらし、少し横向きの速さを与えて放します。ばねの伸び縮みと振り子の揺れがまじり合って、複雑な立体の道すじをえがきます。それでも、運動エネルギー・重力の位置エネルギー・ばねの弾性エネルギーの和は一定です。',
    env: { g: 9.8 }, disp: { trail: true }, cam: 'iso',
    world: { anchors: [{ id: 'a1', x: 5, y: 5.8, z: 0 }], bodies: [{ id: 'b1', x: 6.0, y: 3.3, z: 0.6, vz: 1.2, m: 0.8, r: 0.18, e: 0.5, tr: true }], links: [{ type: 'spring', a: 'a1', b: 'b1', k: 30, L0: 1.6 }] },
  },
  monkey: {
    name: 'モンキーハンティング（斜方投射）',
    note: '左手前から、右奥の高い所にある的（黄色の球）をまっすぐねらって球を打ち出します。打ち出すと同時に的も落ち始めます。2 つとも同じように重力で落ちるので、球は空中で必ず的に当たります。打ち出す速さを変えても当たるか試しましょう。',
    env: { g: 9.8 }, disp: { strobe: 0.1, trail: false }, cam: 'iso',
    world: { bodies: [{ x: 0.5, y: 0.15, z: 1.5, vx: 9.771, vy: 5.924, vz: -3.664, m: 0.5, r: 0.15, e: 0.6, mu: 0.3 }, { x: 8.5, y: 5, z: -1.5, m: 0.5, r: 0.2, e: 0.6, mu: 0.3 }] },
  },
  billiard: {
    name: 'ビリヤード（平面上の衝突と運動量）',
    note: '摩擦のない台の上で、手球を 6 個の球の山に当てます。球どうしの衝突では、運動量の和がいつも保存されます（はね返り係数 0.95）。真上から見ると、ななめの衝突で球が散らばるようすがよくわかります。',
    env: { g: 9.8, walls: true, wallsZ: true }, disp: { trail: true, com: true }, cam: 'top',
    world: {
      bodies: (() => {
        const r = 0.25, dx = r * Math.sqrt(3) + 0.004, out = [];
        for (let row = 0; row < 3; row++) for (let j = 0; j <= row; j++) out.push({ x: 6.5 + row * dx, y: r, z: (j - row / 2) * (2 * r + 0.004), m: 0.5, r, e: 0.95, mu: 0, tr: true });
        out.push({ x: 1.5, y: r, z: 0.08, vx: 7, m: 0.5, r, e: 0.95, mu: 0, tr: true });
        return out;
      })(),
    },
  },
  orbit: {
    name: '電荷のまわりを回る粒子（クーロン力）',
    note: '固定した正の電荷（+50 μC）のまわりを、負の電荷をもつ軽い球が回ります。引力は距離の 2 乗に反比例するので、惑星と同じように楕円を描きます。軌道の面が傾いていることを、カメラを回して確かめましょう。',
    env: { g: 0, floor: false }, disp: { trail: true }, cam: 'iso',
    world: { bodies: [{ x: 5, y: 3, z: 0, m: 1, r: 0.25, q: 50, fixed: true }, { x: 7, y: 3, z: 0, vy: 3.0, vz: 5.2, m: 0.05, r: 0.12, q: -10, e: 1, tr: true }] },
  },
  slopeoff: {
    name: '斜めに転がり落ちる球（斜面の横から落ちる）',
    note: '幅の決まった斜面の上を、斜め向きに球を転がします。球は斜面に沿って加速しながら横にも進み、斜面のふちから落ちて床で弾みます。2D では見えなかった、奥行き方向の動きを確かめましょう。',
    env: { g: 9.8 }, disp: { trail: true, strobe: 0.15 }, cam: 'iso',
    world: { segs: [{ x1: 1, y1: 4, x2: 8, y2: 1.2, z: 0, d: 1.6, mu: 0.4 }], bodies: [{ x: 1.474, y: 4.026, z: -0.6, vx: 0.4, vz: 0.8, m: 1, r: 0.2, e: 0.5, mu: 0.4, rigid: true, tr: true }] },
  },
};

  /* ---- 画面 ---- */
let ctlId = 0;




