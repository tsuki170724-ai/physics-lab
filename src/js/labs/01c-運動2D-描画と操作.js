/* ----- 描画 ----- */
/* 名前のタグ（光電門・水槽・蛇口・領域・レールの文字）：表示でまとめて消せ、部品ごとにも消せる */
let LAB_TAGP = true, LAB_TAGOFF = false;
function labTag(...a) { if (!LAB_TAGOFF) D.text(...a); }
function labDraw(g, s, p, st, r) {
  LAB_TAGP = p.tags !== false;
  st.fit(0, LAB_W, -0.25, LAB_H, { l: 8, r: 8, t: 8, b: 8 });
  st.paper(); st.cellNote();
  const del = s.tool === 'del' ? s.hoverHit : null;
  const isDel = (kind, id) => !!del && del.kind === kind && (id === undefined || del.id === id);
  const isSel = (kind, id) => !!s.sel && s.sel.kind === kind && s.sel.id === id;
  const colOf = (kind, id, base) => (isDel(kind, id) ? C('q-force') : isSel(kind, id) ? C('q-vel') : base || C('ink'));
  if (p.fld && p.Bz) {
    const out = p.Bz > 0, col = rgba(C('q-mag'), 0.35);
    for (let x = 0.5; x < LAB_W; x += 1) for (let y = 0.5; y < LAB_H; y += 1) { const X = st.X(x), Y = st.Y(y); D.circle(g, X, Y, 5, null, col, 1); if (out) D.circle(g, X, Y, 1.5, col); else { D.line(g, X - 3.5, Y - 3.5, X + 3.5, Y + 3.5, col); D.line(g, X - 3.5, Y + 3.5, X + 3.5, Y - 3.5, col); } }
  }
  if (p.fld && (p.Ex || p.Ey)) {
    const E = Math.hypot(p.Ex, p.Ey), ux = p.Ex / E, uy = p.Ey / E, col = rgba(C('q-force'), 0.3);
    for (let x = 1; x < LAB_W; x += 1) for (let y = 1; y < LAB_H; y += 1) D.arrow(g, st.X(x) - ux * 12, st.Y(y) + uy * 12, st.X(x) + ux * 12, st.Y(y) - uy * 12, col, 1.2, 6);
  }
  labDrawZones(g, s, st, colOf, isDel, isSel);
  labDrawField(g, s, p, st);
  if (p.om) {
    const X = st.X(p.oax); D.line(g, X, st.Y(LAB_H), X, st.Y(0), rgba(C('q-pos'), 0.7), 1.6, [8, 5]);
    const yy = st.Y(LAB_H) + 44; g.save(); g.strokeStyle = C('q-pos'); g.lineWidth = 1.6; g.beginPath(); g.ellipse(X, yy, 16, 5, 0, 0.2, Math.PI * 1.8); g.stroke(); g.restore();
    D.text(g, `回転軸　ω ＝ ${fmt(p.om, 3)} rad/s`, X + 22, yy + 4, { size: 11, weight: 700, color: C('q-pos'), bg: rgba(C('sheet'), 0.8) });
  }
  if (p.floor) { labDrawGround(g, st.X(0) - 10, st.Y(0), st.X(LAB_W) + 10); if (isDel('floor')) D.line(g, st.X(0) - 10, st.Y(0), st.X(LAB_W) + 10, st.Y(0), C('q-force'), 3); }
  if (p.walls) {
    const wc = isDel('wall') ? C('q-force') : C('ink-2'), ww = isDel('wall') ? 3 : 1.6;
    labDrawWall(g, st.X(0), st.Y(LAB_H) - 4, st.Y(0), -1, isDel('wall') ? wc : null); labDrawWall(g, st.X(LAB_W), st.Y(LAB_H) - 4, st.Y(0), 1, isDel('wall') ? wc : null); void ww;
  }
  for (const sg of s.segs) {
    const col = colOf('seg', sg.id, C('ink-2'));
    if (sg.belt !== undefined) labDrawBelt(g, s, st, sg, col, isDel('seg', sg.id) || isSel('seg', sg.id));
    else labDrawPlank(g, st.X(sg.x1), st.Y(sg.y1), st.X(sg.x2), st.Y(sg.y2), sg.x2 >= sg.x1 ? -1 : 1, isDel('seg', sg.id) || isSel('seg', sg.id) ? col : null, sg.mu);
    if (sg.sig) {
      /* 帯電：板に沿って ＋／− の印 */
      const L = Math.hypot(sg.x2 - sg.x1, sg.y2 - sg.y1), n = Math.max(2, Math.round(L / 0.45)), col = sg.sig > 0 ? '#e5484d' : '#3d7bd9';
      for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, X = st.X(sg.x1 + (sg.x2 - sg.x1) * t), Y = st.Y(sg.y1 + (sg.y2 - sg.y1) * t); D.circle(g, X, Y, 6.5, col, '#ffffff', 1); D.text(g, sg.sig > 0 ? '+' : '−', X, Y + 0.5, { size: 11, weight: 800, align: 'center', base: 'middle', color: '#ffffff' }); }
    }
    if (isSel('seg', sg.id)) for (const [x, y] of [[sg.x1, sg.y1], [sg.x2, sg.y2]]) D.circle(g, st.X(x), st.Y(y), 6, C('sheet'), C('q-vel'), 2);
  }
  for (const c of s.curves) {
    const poly = labCurvePoly(c), col = colOf('curve', c.id, C('ink'));
    if (c.mvM) {
      const P = poly.pts, RW = cartRot(c) ? cartRB(c).closedW : null, yb = Math.max(0, Math.min(...P.map(q => q[1])) - 0.05), x0 = P[0][0], x1 = P[P.length - 1][0];
      g.save(); g.beginPath();
      if (RW) RW.forEach(([x, y], i) => (i ? g.lineTo(st.X(x), st.Y(y)) : g.moveTo(st.X(x), st.Y(y))));   // 回転する台：台に固定した底ごと回る
      else { P.forEach(([x, y], i) => (i ? g.lineTo(st.X(x), st.Y(y)) : g.moveTo(st.X(x), st.Y(y)))); g.lineTo(st.X(x1), st.Y(yb)); g.lineTo(st.X(x0), st.Y(yb)); }
      g.closePath();
      g.fillStyle = Theme.dark ? 'rgba(150,120,90,0.45)' : 'rgba(205,170,125,0.55)'; g.fill(); g.strokeStyle = Theme.dark ? '#8d7559' : '#9c7a52'; g.lineWidth = 1.5; g.stroke(); g.restore();
      if (!c.mvFall && !c.noWheels) for (const xx of [Math.min(x0, x1) + 0.2, Math.max(x0, x1) - 0.2]) { D.circle(g, st.X(xx), st.Y(yb) + 5, 5, '#5b636b', '#2a2f35', 1); }
      const mx = (x0 + x1) / 2;
      if (RW) { const cm = cartRB(c).com; D.circle(g, st.X(cm[0]), st.Y(cm[1]), 3, C('ink')); }
      if (p.mvlab !== false) D.text(g, `台 ${fmt(c.mvM, 3)} kg`, RW ? st.X(cartRB(c).com[0]) : st.X(mx), RW ? st.Y(cartRB(c).com[1]) - 10 : st.Y(yb) - 8, { size: 11, weight: 700, align: 'center', color: C('ink'), bg: rgba(C('sheet'), 0.75) });
      if (p.sv && Math.abs(c.mvV || 0) > 0.01) { const L = clamp(st.L(c.mvV * 0.25), -90, 90); D.arrow(g, st.X(mx), st.Y(yb) + 18, st.X(mx) + L, st.Y(yb) + 18, C('q-vel'), 2.4, 8); }
    }
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    const path = () => { g.beginPath(); poly.pts.forEach(([x, y], i) => (i ? g.lineTo(st.X(x), st.Y(y)) : g.moveTo(st.X(x), st.Y(y)))); };
    const hiC = isDel('curve', c.id) || isSel('curve', c.id);
    path(); g.strokeStyle = hiC ? col : '#3e464e'; g.lineWidth = isDel('curve', c.id) ? 9 : 7; g.stroke();
    path(); g.strokeStyle = '#9aa4ad'; g.lineWidth = 3.5; g.stroke();
    path(); g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1; g.stroke();
    g.restore();
    if (isSel('curve', c.id) && s.tool === 'select') c.pts.forEach(([x, y]) => D.circle(g, st.X(x), st.Y(y), 6, C('sheet'), C('q-vel'), 2));
  }
  for (const rl of s.rails) labDrawRail(g, s, p, st, rl, colOf('rail', rl.id));
  for (const t of s.tanks) labDrawTankBack(g, s, p, st, t);
  if (s.liq && p.liq !== 'simple') labDrawLiq(g, s, st);
  const trailPath = pts => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(st.X(x), st.Y(y)) : g.moveTo(st.X(x), st.Y(y)))); };
  if (p.trail && GH_ON && r) for (let k = r.past.list.length - 1; k >= 0; k--) for (const pts of r.past.list[k].tr || []) {
    g.save(); g.strokeStyle = PastRuns.color(k, 0.55); g.lineWidth = 1.6; g.lineJoin = 'round'; trailPath(pts); g.stroke(); g.restore();
  }
  if (p.trail) for (const b of s.bodies) {
    if (!b.tr || b.trail.length < 2) continue;
    g.save(); g.strokeStyle = rgba(C('ink-2'), 0.6); g.lineWidth = 1.3; g.setLineDash([2, 3]);
    trailPath(b.trail); g.lineTo(st.X(b.x), st.Y(b.y)); g.stroke(); g.restore();
  }
  if (p.trail && p.com && s.comTr && s.comTr.length > 1) { g.save(); g.strokeStyle = rgba(C('ink'), 0.55); g.lineWidth = 1.2; g.setLineDash([1, 4]); g.lineCap = 'round'; trailPath(s.comTr); g.stroke(); g.restore(); }
  if (p.strobe > 0) labDrawStrobe(g, s, p, st);
  /* 滑車（糸より先に描き、糸が上に重なるようにする） */
  for (const q of s.pulleys) labDrawPulley(g, st, q, colOf('pulley', q.id), isDel('pulley', q.id) || isSel('pulley', q.id));
  for (const b of s.bodies) if (b.shape === 'wheel') labDrawWheel(g, st.X(b.x), st.Y(b.y), Math.max(5, st.L(b.r)), colOf('body', b.id), C('field'));
  labDrawChains(g, s, st, isSel, isDel);
  labDrawSofts(g, s, st, p, isSel, isDel);
  for (const l of s.links) {
    if (labChainLink(s, l) || labSoftLink(s, l)) continue;
    const col = colOf('link', l.id), wd = isDel('link', l.id) ? 1.6 : 1;
    if (l.type === 'string') { const P = labStringPath(s, l); if (P) labDrawString(g, st, P, l.L0 - P.len, col === C('ink') ? (Theme.dark ? '#d9c7a6' : '#6b5a3a') : col, 1.5 * wd); continue; }
    const A = labPos(s, l.a), B = labPos(s, l.b); if (!A || !B) continue;
    const ax = st.X(A.x), ay = st.Y(A.y), bx = st.X(B.x), by = st.Y(B.y);
    if (l.type === 'spring') kSpring(g, ax, ay, bx, by, { coils: 12, r: 6.5, col: isDel('link', l.id) || isSel('link', l.id) ? col : '#7d8790', w: 1.8 * wd });
    else { const hiL = isDel('link', l.id) || isSel('link', l.id); g.save(); g.lineCap = 'round'; D.line(g, ax, ay, bx, by, hiL ? col : '#4b535a', 5 * wd); D.line(g, ax, ay, bx, by, '#b9c1c8', 2.4 * wd); g.restore(); D.circle(g, ax, ay, 2.5, '#4b535a'); D.circle(g, bx, by, 2.5, '#4b535a'); }
  }
  for (const a of s.anchors) {
    const X = st.X(a.x), Y = st.Y(a.y), col = colOf('anchor', a.id, C('ink-2'));
    labDrawAnchor(g, X, Y, col === C('ink-2') ? null : col);
  }
  /* 温度の上がりを色で表す：いちばん上がった物体をまっ赤にして、ほかはその割合で色をまぜる */
  let dTmax = 0; if (p.heatc) for (const b of s.bodies) if (!b.fixed) dTmax = Math.max(dTmax, labDT(b));
  s.bodies.forEach((b, bi) => {
    if (b.chain || b.att || b.soft) return;
    const X = st.X(b.x), Y = st.Y(b.y), R = Math.max(4, st.L(b.r));
    const ring = isDel('body', b.id) ? C('q-force') : isSel('body', b.id) ? C('q-vel') : null;
    const col0 = labBodyCol(b, bi), col = p.heatc && dTmax > 0 && !b.fixed ? mixHex(col0, '#e5341d', Math.min(1, labDT(b) / dTmax)) : col0;
    if (p.heatc && dTmax > 0 && !b.fixed && labDT(b) > 0 && !TC_NONUM) D.text(g, `＋${fmt(labDT(b), 2)} K`, X, Y - R - 14, { size: 10, weight: 700, align: 'center', base: 'bottom', color: C('q-heat'), bg: rgba(C('sheet'), 0.85) });
    if (b.shape !== 'wheel' && !b.held) kShadow(g, X + 2, Y + R + 3, st.L(labHM(b)) * 1.8, 0.12);
    if (b.shape === 'wheel') { if (ring) D.circle(g, X, Y, R + 3.5, null, ring, 2.5); }
    else if (labHollowT(b)) {
      /* 中空の殻：内側をくりぬいて描き、中の物体が見えるようにする */
      const T = Math.max(1.5, st.L(labHollowT(b)));
      g.save(); g.translate(X, Y); g.rotate(-(b.ang || 0)); g.beginPath();
      if (b.shape === 'box') { const RX = Math.max(4, st.L(labHX(b))); g.rect(-RX, -R, 2 * RX, 2 * R); g.rect(-RX + T, -R + T, 2 * RX - 2 * T, 2 * R - 2 * T); }
      else { g.arc(0, 0, R, 0, TAU); g.moveTo(R - T, 0); g.arc(0, 0, R - T, 0, TAU, true); }
      g.fillStyle = col; g.fill('evenodd'); g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1; g.stroke();
      if (b.rigid) { g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = Math.max(1.5, T * 0.5); g.beginPath(); g.moveTo(b.shape === 'box' ? Math.max(4, st.L(labHX(b))) - T / 2 : R - T / 2, -T * 0.8); g.lineTo(b.shape === 'box' ? Math.max(4, st.L(labHX(b))) - T / 2 : R - T / 2, T * 0.8); g.stroke(); }   // 回転が見える目印
      if (ring) { g.beginPath(); if (b.shape === 'box') { const RX = Math.max(4, st.L(labHX(b))); g.rect(-RX - 3, -R - 3, 2 * RX + 6, 2 * R + 6); } else g.arc(0, 0, R + 3, 0, TAU); g.strokeStyle = ring; g.lineWidth = 2.5; g.stroke(); }
      g.restore();
    }
    else if (b.shape === 'box') {
      g.save(); g.translate(X, Y); g.rotate(-(b.ang || 0));
      const RX = Math.max(4, st.L(labHX(b)));
      labDrawWeight(g, R, col, b.q ? '' : (R >= 15 || (R >= 8 && RX >= 30) ? `${fmt(b.m, 2)} kg` : ''), RX);
      if (ring) kitRound(g, -RX - 3, -R - 3, 2 * RX + 6, 2 * R + 6, Math.min(7, R * 0.3), null, ring, 2.5);
      g.restore();
    } else {
      /* 剛体の球はビーチボールのような模様にして、回転が見えるようにする */
      if (b.rigid && !b.q) labDrawSpinBall(g, X, Y, R, b.ang || 0, ring || C('sheet'), ring ? 3.5 : 1.5, b.w || 0);
      else { kBall(g, X, Y, R, col, 'rgba(0,0,0,0.35)'); if (ring) D.circle(g, X, Y, R + 3, null, ring, 2.5); }
    }
    if (b.q) D.text(g, b.q > 0 ? '+' : '−', X, Y + 1, { size: Math.min(16, R * 1.3), weight: 800, align: 'center', base: 'middle', color: '#ffffff' });
    else if (b.shape !== 'box' && b.shape !== 'wheel' && !b.rigid && R >= 16) D.text(g, `${fmt(b.m, 2)} kg`, X, Y + 1, { size: clamp(R * 0.42, 9, 12), weight: 700, align: 'center', base: 'middle', color: '#ffffff' });
    if (b.fixed) { kMetal(g, X - R - 6, Y + R + 2, 2 * R + 12, 5, '#7d868e', { r: 2, vert: false }); D.line(g, X, Y + R, X, Y + R + 2, '#59636c', 2); }
    if (p.sv && !b.fixed) { const vx = labVx(b), vy = labVy(b); if (Math.hypot(vx, vy) > 0.02) D.arrow(g, X, Y, X + vx * 22, Y - vy * 22, C('q-vel'), 2); }
  });
  labDrawDrops(g, s, st);
  /* 水に浮かんでいる剛体の箱は、水につかった部分が見えるよう、水を薄く重ねて描く */
  if (s.liq && p.liq !== 'simple') for (const b of s.bodies) {
    if (!(b._wV > 0) || b.shape !== 'box' || !labRot(b)) continue;
    const t = labTankOf(s, b), sf = t && t._pd !== undefined ? labSurf(t) : b.surf; if (sf == null) continue;
    const Q = labBoxSub(b, sf).Q; if (!Q || Q.length < 3) continue;
    g.save(); g.beginPath(); Q.forEach(([x, y], i) => (i ? g.lineTo(st.X(x), st.Y(y)) : g.moveTo(st.X(x), st.Y(y)))); g.closePath();
    g.fillStyle = Theme.dark ? 'rgba(70,130,200,0.45)' : 'rgba(80,150,220,0.42)'; g.fill(); g.restore();
  }
  for (const t of s.tanks) labDrawTankFront(g, s, p, st, t, isDel('tank', t.id) || isSel('tank', t.id) ? colOf('tank', t.id) : null);
  for (const f of s.faucets) labDrawFaucet(g, s, st, f, isDel('faucet', f.id) || isSel('faucet', f.id) ? colOf('faucet', f.id) : null);
  for (const q of s.gates || []) labDrawGate(g, s, st, q, isDel('gate', q.id) || isSel('gate', q.id) ? colOf('gate', q.id) : null);
  if (p.com) {
    const c = labCOM(s);
    if (c && s.bodies.some(b => !b.fixed)) { const X = st.X(c.x), Y = st.Y(c.y); labDrawCOM(g, X, Y, 7.5, C('ink')); D.text(g, '重心', X + 11, Y - 9, { size: 11, weight: 700, color: C('ink'), bg: rgba(C('sheet'), 0.8) }); }
  }
  /* 速度の成分（選んだ物体） */
  if (p.svc) for (const b of s.bodies) {
    if (b.fixed || b.soft || !isSel('body', b.id)) continue;
    const X = st.X(b.x), Y = st.Y(b.y), vx = labVx(b), vy = labVy(b), col = C('q-vel');
    if (Math.abs(vx) > 0.02) { labDashArrow(g, X, Y, X + vx * 22, Y, col); D.text(g, (TC_NONUM ? 'vₓ' : `vₓ ${fmt(vx, 3)}`), X + vx * 22 + (vx > 0 ? 6 : -6), Y + 14, { size: 11, weight: 700, color: col, align: vx > 0 ? 'left' : 'right', bg: rgba(C('sheet'), 0.85) }); }
    if (Math.abs(vy) > 0.02) { labDashArrow(g, X, Y, X, Y - vy * 22, col); D.text(g, (TC_NONUM ? 'v_y' : `v_y ${fmt(vy, 3)}`).replace('v_y', 'vᵧ'), X + 8, Y - vy * 22 + (vy > 0 ? -4 : 14), { size: 11, weight: 700, color: col, bg: rgba(C('sheet'), 0.85) }); }
    if (Math.abs(vx) > 0.02 && Math.abs(vy) > 0.02) { D.line(g, X + vx * 22, Y, X + vx * 22, Y - vy * 22, rgba(col, 0.5), 1, [3, 3]); D.line(g, X, Y - vy * 22, X + vx * 22, Y - vy * 22, rgba(col, 0.5), 1, [3, 3]); }
  }
  /* 力の矢印：選んだ物体は「はたらく力」を1つずつ、ほかは合力だけ */
  /* 「はたらく力」で物体を選んでいるときは、合力もその物体の分だけ描く（ほかの物体の合力まで出ると、どれがどの物体の合力かわからなくなる） */
  const fbdSel = p.fbd && s.sel && s.sel.kind === 'body' && labGet(s, s.sel);
  if (p.fbd || p.sf) for (const b of s.bodies) {
    if (b.fixed || b.held || b.soft || (b.chain && !isSel('body', b.id))) continue;
    if (p.fbd && isSel('body', b.id)) labDrawForces(g, s, p, st, b, p.sf);
    else if (p.sf && !fbdSel) labDrawForces(g, s, p, st, b, true, true);
  }
  /* 柔らかい物体：全体の重心に、全体の速度と、外からはたらく力（重力と合力）を描く（中の玉どうしの力は打ち消しあう） */
  for (const G of labSoftGroups(s)) {
    const all = [G.cen, ...G.ring]; let M = 0, cx = 0, cy = 0, vx = 0, vy = 0, fx = 0, fy = 0;
    for (const b of all) { M += b.m; cx += b.m * b.x; cy += b.m * b.y; vx += b.m * b.vx; vy += b.m * b.vy; fx += b.fx || 0; fy += b.fy || 0; }
    cx /= M; cy /= M; vx /= M; vy /= M;
    const X = st.X(cx), Y = st.Y(cy), sel = all.some(b => isSel('body', b.id));
    if (p.sv && Math.hypot(vx, vy) > 0.02) D.arrow(g, X, Y, X + vx * 22, Y - vy * 22, C('q-vel'), 2);
    if (p.svc && sel) { const col = C('q-vel'); if (Math.abs(vx) > 0.02) { labDashArrow(g, X, Y, X + vx * 22, Y, col); D.text(g, (TC_NONUM ? 'vₓ' : `vₓ ${fmt(vx, 3)}`), X + vx * 22 + (vx > 0 ? 6 : -6), Y + 14, { size: 11, weight: 700, color: col, align: vx > 0 ? 'left' : 'right', bg: rgba(C('sheet'), 0.85) }); } if (Math.abs(vy) > 0.02) { labDashArrow(g, X, Y, X, Y - vy * 22, col); D.text(g, (TC_NONUM ? 'vᵧ' : `vᵧ ${fmt(vy, 3)}`), X + 8, Y - vy * 22 + (vy > 0 ? -4 : 14), { size: 11, weight: 700, color: col, bg: rgba(C('sheet'), 0.85) }); } }
    if ((p.fbd && sel) || (p.sf && !fbdSel)) {
      /* 玉ごとの力を種類ごとに足し合わせる（形を保つ力は中の力なので入らない） */
      const agg = new Map(); for (const b of all) for (const f of labForceList(s, p, b)) { const q = agg.get(f.k) || { k: f.k, fx: 0, fy: 0 }; q.fx += f.fx; q.fy += f.fy; agg.set(f.k, q); }
      const pb = { x: cx, y: cy, vx, vy, m: M, r: G.cen.softR, shape: 'ball', _agg: [...agg.values()].filter(f => Math.hypot(f.fx, f.fy) > 1e-9) };
      if (p.fbd && sel) labDrawForces(g, s, p, st, pb, p.sf); else labDrawForces(g, s, p, st, pb, true, true);
    }
  }
  /* 円柱（タイヤ）：平面では円板として、ふちと軸を描きそえる */
  for (const b of s.bodies) if (b.shape === 'cyl' && !labHollowT(b)) {
    const X = st.X(b.x), Y = st.Y(b.y), R = Math.max(4, st.L(b.r));
    g.save(); g.lineWidth = Math.max(2, R * (b.tire ? 0.32 : 0.14)); g.strokeStyle = b.tire ? '#2b2f36' : 'rgba(0,0,0,0.45)';
    g.beginPath(); g.arc(X, Y, R - g.lineWidth / 2, 0, TAU); g.stroke(); g.restore();
    D.circle(g, X, Y, Math.max(2, R * 0.16), '#4b535a');
  }
  labDrawJoints(g, s, st, isSel);
  if (s.pend && s.hoverPt) {
    const A = labPos(s, s.pend);
    if (A) {
      const pts = [[st.X(A.x), st.Y(A.y)]];
      for (const v of s.pendVia || []) { const o = labPos(s, v); if (o) { pts.push([st.X(o.x), st.Y(o.y)]); D.circle(g, st.X(o.x), st.Y(o.y), Math.max(8, st.L(o.r) + 4), null, C('q-vel'), 2); } }
      pts.push([s.hoverPt.px, s.hoverPt.py]);
      D.circle(g, pts[0][0], pts[0][1], 9, null, C('q-vel'), 2);
      g.save(); g.setLineDash([4, 4]); D.poly(g, pts, C('q-vel'), 1.4); g.restore();
    }
  }
  if (s.drag && s.drag.kind === 'newseg' && s.drag.belt) { const T = Math.max(10, st.L(0.2)); D.line(g, st.X(s.drag.x1), st.Y(s.drag.y1) + T / 2, st.X(s.drag.x2), st.Y(s.drag.y2) + T / 2, rgba(C('ink-2'), 0.5), T); }
  if (s.drag && s.drag.kind === 'newzone') { const d = s.drag; g.save(); g.setLineDash([6, 4]); g.strokeStyle = C('q-force'); g.lineWidth = 1.6; g.strokeRect(st.X(Math.min(d.x1, d.x2)), st.Y(Math.max(d.y1, d.y2)), st.L(Math.abs(d.x2 - d.x1)), st.L(Math.abs(d.y2 - d.y1))); g.restore(); }
  if (s.drag && s.drag.kind === 'newseg') D.line(g, st.X(s.drag.x1), st.Y(s.drag.y1), st.X(s.drag.x2), st.Y(s.drag.y2), C('ink-2'), 2, [5, 4]);
  if (s.drag && s.drag.kind === 'newcurve') { g.save(); g.strokeStyle = C('ink-2'); g.lineWidth = 3; g.setLineDash([5, 4]); g.lineCap = 'round'; g.beginPath(); s.drag.pts.forEach(([x, y], i) => (i ? g.lineTo(st.X(x), st.Y(y)) : g.moveTo(st.X(x), st.Y(y)))); g.stroke(); g.restore(); }
  if ((s.tool === 'valley' || s.tool === 'loop') && s.hoverPt && !s.drag) {
    const pts = labShapeAt(s.tool, s.hoverPt.x, s.hoverPt.y), ghost = labCurvePoly({ pts });
    g.save(); g.strokeStyle = rgba(C('ink-2'), 0.5); g.lineWidth = 4; g.lineJoin = 'round'; g.beginPath(); ghost.pts.forEach(([x, y], i) => (i ? g.lineTo(st.X(x), st.Y(y)) : g.moveTo(st.X(x), st.Y(y)))); g.stroke(); g.restore();
  }
  for (const l of s.links) {
    const E = labCgEnds(s, l); if (!E || !l._up) continue;
    const bd = E.B;
    D.text(g, `重心 ↑${fmt(l.dl, 2)} m`, st.X(bd.x) + st.L(bd.r) + 6, st.Y(bd.y) - st.L(bd.r) - 4, { size: 11, weight: 800, color: C('q-mom'), bg: rgba(C('sheet'), 0.8) });
  }
  if (p.ebar) labDrawEnergy(g, s, p, st);
  let hint = LAB_HINT[s.tool] || '';
  if (s.pend && (s.tool === 'spring' || s.tool === 'rod')) hint = 'つなぐ相手をクリック（何もない所なら固定点ができます）';
  if (s.pendPin && s.tool === 'pin') hint = 'つなぐ相手（重なっている物体・固定点）をクリック。同じ物体や何もない所なら、その点が空間に固定された回転軸になります';
  if (s.pend && s.tool === 'string') hint = s.pendVia && s.pendVia.length ? '次の滑車か、つなぐ相手をクリック（動滑車を2回続けてクリックすると、そこに結びます）' : 'つなぐ相手をクリック。途中で滑車をクリックすると糸をかけられます';
  st.barLeft(hint);
  if (s.toast && performance.now() < s.toast.until) {
    g.save(); g.font = `700 13px ${FONT}`; const tw = g.measureText(s.toast.text).width; g.restore();
    const tx = st.w / 2, ty = 16, pw = tw + 28;
    g.save(); g.fillStyle = C('ink'); if (g.roundRect) { g.beginPath(); g.roundRect(tx - pw / 2, ty, pw, 30, 15); g.fill(); } else g.fillRect(tx - pw / 2, ty, pw, 30); g.restore();
    D.text(g, s.toast.text, tx, ty + 15, { size: 13, weight: 700, align: 'center', base: 'middle', color: C('sheet') });
  }
}
/* 糸：まっすぐな部分（たるんでいれば垂れ下がる）と、滑車に巻きついた弧 */
function labDrawString(g, st, P, slack, col, w) {
  g.save(); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round';
  const tot = P.S.reduce((a, q) => a + q.L, 0) || 1;
  for (const q of P.S) {
    const X1 = st.X(q.x1), Y1 = st.Y(q.y1), X2 = st.X(q.x2), Y2 = st.Y(q.y2);
    g.beginPath(); g.moveTo(X1, Y1);
    if (slack > 1e-3) { const e = slack * q.L / tot, sag = Math.sqrt(Math.max(0, sq(q.L + e) - q.L * q.L)) / 2; g.quadraticCurveTo((X1 + X2) / 2, (Y1 + Y2) / 2 + st.L(sag), X2, Y2); }
    else g.lineTo(X2, Y2);
    g.stroke();
  }
  for (const a of P.arcs) {
    if (a.sw < 1e-3) continue;
    g.beginPath();
    if (a.sg > 0) g.arc(st.X(a.cx), st.Y(a.cy), st.L(a.r), -a.a0, -a.a0 + a.sw, false);
    else g.arc(st.X(a.cx), st.Y(a.cy), st.L(a.r), -a.a0, -a.a0 - a.sw, true);
    g.stroke();
  }
  g.restore();
}
function labDrawWheel(g, X, Y, R, col, fill) {
  /* 金属の車輪：溝のあるふち、スポーク、軸 */
  const gr = g.createRadialGradient(X - R * 0.35, Y - R * 0.35, R * 0.1, X, Y, R);
  gr.addColorStop(0, '#f2f4f6'); gr.addColorStop(0.6, '#b8c0c7'); gr.addColorStop(1, '#6f7880');
  D.circle(g, X, Y, R, gr, col === C('ink') ? '#3e464e' : col, col === C('ink') ? 1.4 : 2.4);
  D.circle(g, X, Y, R * 0.82, null, 'rgba(60,70,80,0.55)', 1.2);
  g.save(); g.strokeStyle = 'rgba(60,70,80,0.6)'; g.lineWidth = Math.max(1, R * 0.08); g.beginPath();
  for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + 0.4; g.moveTo(X + Math.cos(a) * R * 0.2, Y + Math.sin(a) * R * 0.2); g.lineTo(X + Math.cos(a) * R * 0.78, Y + Math.sin(a) * R * 0.78); }
  g.stroke(); g.restore();
  D.circle(g, X, Y, Math.max(2.4, R * 0.2), '#4b535a'); D.circle(g, X - 0.6, Y - 0.6, Math.max(1, R * 0.07), '#c9d0d6');
  void fill;
}
/* 物体の色：電荷があれば赤（＋）・青（−）、固定は鋼の灰色、ほかは順に色分け */
const LAB_BODY_COLS = ['#e8833a', '#2e9e4f', '#c9a227', '#8a5cd6', '#2a9df4', '#d6336c'];
function labBodyCol(b, i) { return b.q > 0 ? '#e5484d' : b.q < 0 ? '#3d7bd9' : b.fixed ? '#7d868e' : b.chain ? '#8a7a66' : b.rod ? '#b9853f' : LAB_BODY_COLS[i % LAB_BODY_COLS.length]; }
/* おもり（金属の角ブロック）。原点が中心、R は半分の幅 */
function labDrawWeight(g, R, col, label, RX) {
  const W = RX || R;
  rrPath(g, -W, -R, 2 * W, 2 * R, Math.min(5, R * 0.22, W * 0.22));
  const gr = g.createLinearGradient(-W, -R, W, R); gr.addColorStop(0, mixHex(col, '#ffffff', 0.4)); gr.addColorStop(0.45, col); gr.addColorStop(1, mixHex(col, '#000000', 0.35));
  g.fillStyle = gr; g.fill(); g.strokeStyle = mixHex(col, '#000000', 0.5); g.lineWidth = 1.2; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-W + 3, -R + 2.5); g.lineTo(W - 3, -R + 2.5); g.stroke();
  if (R > 8) { g.strokeStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.moveTo(-W + 3, R - 3); g.lineTo(W - 3, R - 3); g.stroke(); }
  if (label) D.text(g, label, 0, 1, { size: clamp(R * 0.5, 9, 12), weight: 700, align: 'center', base: 'middle', color: '#ffffff' });
}
/* 床：土台の色の帯と上面の線 */
function labDrawGround(g, x0, y, x1) {
  g.save(); const gr = g.createLinearGradient(0, y, 0, y + 14);
  if (Theme.dark) { gr.addColorStop(0, '#5a5044'); gr.addColorStop(1, 'rgba(90,80,68,0)'); } else { gr.addColorStop(0, '#d9c7a6'); gr.addColorStop(1, 'rgba(217,199,166,0)'); }
  g.fillStyle = gr; g.fillRect(x0, y, x1 - x0, 14); g.restore();
  D.line(g, x0, y, x1, y, Theme.dark ? '#b9a98c' : '#8a7354', 2.2);
}
/* 壁：コンクリートの帯（side は外側の向き） */
function labDrawWall(g, x, y0, y1, side, hi) {
  const w = 9, xa = side < 0 ? x - w : x;
  g.save(); const gr = g.createLinearGradient(xa, 0, xa + w, 0); gr.addColorStop(0, '#9aa1a8'); gr.addColorStop(0.5, '#c9ced3'); gr.addColorStop(1, '#8a9097'); g.fillStyle = gr; g.fillRect(xa, y0, w, y1 - y0);
  g.strokeStyle = 'rgba(80,88,96,0.35)'; g.lineWidth = 1; g.beginPath(); for (let y = y0 + 6; y < y1; y += 12) { g.moveTo(xa, y); g.lineTo(xa + w, y + 4); } g.stroke(); g.restore();
  D.line(g, x, y0, x, y1, hi || (Theme.dark ? '#b9c1c8' : '#59636c'), hi ? 3 : 1.6);
}
/* 面（斜面・台）：木の板。side は D.hatch と同じで、固い側 */
function labDrawPlank(g, X1, Y1, X2, Y2, side, hi, mu) {
  const L = Math.hypot(X2 - X1, Y2 - Y1); if (L < 1) return;
  const ux = (X2 - X1) / L, uy = (Y2 - Y1) / L, nx = uy * side, ny = -ux * side, T = 10;
  g.save(); g.beginPath(); g.moveTo(X1, Y1); g.lineTo(X2, Y2); g.lineTo(X2 + nx * T, Y2 + ny * T); g.lineTo(X1 + nx * T, Y1 + ny * T); g.closePath();
  const gr = g.createLinearGradient(X1, Y1, X1 + nx * T, Y1 + ny * T); gr.addColorStop(0, mu > 0 ? '#d4a86a' : '#e4c79a'); gr.addColorStop(1, mu > 0 ? '#9c6f3a' : '#b89361'); g.fillStyle = gr; g.fill();
  g.clip(); g.strokeStyle = 'rgba(110,70,30,0.3)'; g.lineWidth = 1;
  for (let k = 1; k < 3; k++) { g.beginPath(); for (let d = 0; d <= L; d += 6) { const o = k * T / 3 + Math.sin(d * 0.05 + k) * 1.2; d ? g.lineTo(X1 + ux * d + nx * o, Y1 + uy * d + ny * o) : g.moveTo(X1 + ux * d + nx * o, Y1 + uy * d + ny * o); } g.stroke(); }
  g.restore();
  D.line(g, X1, Y1, X2, Y2, hi || (mu > 0 ? '#6b4a22' : '#8a6a3e'), hi ? 3.5 : 1.8);
  if (mu > 0 && !hi) { g.save(); g.strokeStyle = 'rgba(80,50,20,0.45)'; g.lineWidth = 1; for (let d = 4; d < L; d += 5) { const x = X1 + ux * d, y = Y1 + uy * d; g.beginPath(); g.moveTo(x, y); g.lineTo(x - nx * 1.5 + ux * 1.5, y - ny * 1.5 + uy * 1.5); g.stroke(); } g.restore(); }
}
/* 固定点（天井の金具とピン） */
function labDrawAnchor(g, X, Y, hi) {
  kMetal(g, X - 13, Y - 10, 26, 6, '#7d868e', { r: 2, vert: false });
  g.save(); g.strokeStyle = '#59636c'; g.lineWidth = 1; g.beginPath(); for (let k = -10; k <= 10; k += 5) { g.moveTo(X + k, Y - 10); g.lineTo(X + k + 4, Y - 15); } g.stroke(); g.restore();
  D.line(g, X, Y - 4, X, Y, '#59636c', 2);
  D.circle(g, X, Y, hi ? 6 : 4, hi || '#3e464e'); D.circle(g, X - 1, Y - 1, 1.3, '#c9d0d6');
}
/* 定滑車：支え（向きは選べる）と車輪 */
function labDrawPulley(g, st, q, col, hi) {
  const X = st.X(q.x), Y = st.Y(q.y), R = Math.max(5, st.L(q.r)), L = R + st.L(0.25);
  const u = LAB_MOUNT[q.mount] || LAB_MOUNT.up, dx = u[0], dy = -u[1];      // 画面の向き
  const ex = X + dx * L, ey = Y + dy * L, px = -dy, py = dx;
  const sc = hi ? col : C('ink-2');
  g.save(); g.lineCap = 'round'; D.line(g, X, Y, ex, ey, hi ? sc : '#4b535a', 5); D.line(g, X, Y, ex, ey, '#b9c1c8', 2); g.restore();
  g.save(); g.translate(ex, ey); g.rotate(Math.atan2(py, px)); kMetal(g, -14, -3, 28, 6, '#7d868e', { r: 2, vert: false }); g.restore();
  labDrawWheel(g, X, Y, R, col, C('field'));
}
/* ベルトコンベア：上の面が始点→終点の向きに動く。下に本体とローラーを描く */
function labDrawBelt(g, s, st, sg, col, hi) {
  const X1 = st.X(sg.x1), Y1 = st.Y(sg.y1), X2 = st.X(sg.x2), Y2 = st.Y(sg.y2), L = Math.hypot(X2 - X1, Y2 - Y1); if (L < 4) return;
  const ux = (X2 - X1) / L, uy = (Y2 - Y1) / L;
  let nx = -uy, ny = ux; if (ny < 0 || (Math.abs(ny) < 1e-6 && nx < 0)) { nx = -nx; ny = -ny; }
  const T = Math.max(10, st.L(0.2)), r = T / 2;
  const c1 = [X1 + nx * r, Y1 + ny * r], c2 = [X2 + nx * r, Y2 + ny * r];
  g.save();
  /* 台（脚） */
  g.strokeStyle = rgba(C('ink-2'), 0.6); g.lineWidth = 2;
  for (const c of [c1, c2]) { g.beginPath(); g.moveTo(c[0], c[1]); g.lineTo(c[0], c[1] + T * 1.4); g.stroke(); }
  /* ベルト（ゴム） */
  g.lineCap = 'round'; g.strokeStyle = hi ? col : (Theme.dark ? '#46525c' : '#3b4650'); g.lineWidth = T;
  g.beginPath(); g.moveTo(c1[0], c1[1]); g.lineTo(c2[0], c2[1]); g.stroke();
  /* 動く模様（ベルトの速さで流れる） */
  const off = ((s.t || 0) * (sg.belt || 0) * st.L(1)) % 16;
  g.save(); g.beginPath(); g.moveTo(c1[0], c1[1]); g.lineTo(c2[0], c2[1]); g.lineWidth = T - 3; g.strokeStyle = 'rgba(0,0,0,0)'; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 1.6; g.lineCap = 'butt';
  for (let d = ((off % 16) + 16) % 16; d < L; d += 16) { const x = X1 + ux * d, y = Y1 + uy * d; g.beginPath(); g.moveTo(x + nx * 1.5, y + ny * 1.5); g.lineTo(x + nx * (T - 2) - ux * 3, y + ny * (T - 2) - uy * 3); g.stroke(); }
  g.restore();
  /* ローラー（回転） */
  const ang = (s.t || 0) * (sg.belt || 0) * st.L(1) / Math.max(4, r);
  for (const c of [c1, c2]) {
    D.circle(g, c[0], c[1], r * 0.72, Theme.dark ? '#9aa6b0' : '#c9d1d8', C('ink'), 1.2);
    g.strokeStyle = C('ink'); g.lineWidth = 1.2; g.beginPath();
    for (let k = 0; k < 3; k++) { const a = ang + k * TAU / 3; g.moveTo(c[0], c[1]); g.lineTo(c[0] + Math.cos(a) * r * 0.7, c[1] + Math.sin(a) * r * 0.7); }
    g.stroke();
  }
  /* 向きと速さ */
  if (sg.belt) {
    const mx = (X1 + X2) / 2 + nx * (T + 14), my = (Y1 + Y2) / 2 + ny * (T + 14), dir = Math.sign(sg.belt);
    D.arrow(g, mx - ux * 18 * dir, my - uy * 18 * dir, mx + ux * 18 * dir, my + uy * 18 * dir, C('q-mom'), 2, 7);
    D.text(g, `${fmt(Math.abs(sg.belt), 2)} m/s`, mx + 24, my + 4, { size: 10.5, color: C('q-mom'), weight: 700, bg: rgba(C('sheet'), 0.8) });
  }
  g.restore();
}
/* 回転する球（6 色に塗り分け、回る向きの矢印つき） */
const LAB_SPIN_COLS = ['#f4c430', '#e63946', '#2a9df4', '#f4c430', '#e63946', '#2a9df4'];
function labDrawSpinBall(g, X, Y, R, ang, ring, lw, w) {
  g.save();
  for (let k = 0; k < 6; k++) {
    const a0 = -ang + k * Math.PI / 3;
    g.beginPath(); g.moveTo(X, Y); g.arc(X, Y, R, a0, a0 + Math.PI / 3); g.closePath();
    g.fillStyle = k % 2 ? LAB_SPIN_COLS[k] : '#ffffff'; g.fill();
  }
  g.beginPath(); g.arc(X, Y, R * 0.22, 0, TAU); g.fillStyle = '#ffffff'; g.fill(); g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1; g.stroke();
  const sh = g.createRadialGradient(X - R * 0.35, Y - R * 0.35, R * 0.1, X, Y, R);
  sh.addColorStop(0, 'rgba(255,255,255,0.35)'); sh.addColorStop(1, 'rgba(0,0,0,0.18)');
  g.beginPath(); g.arc(X, Y, R, 0, TAU); g.fillStyle = sh; g.fill();
  g.strokeStyle = ring === C('sheet') ? C('ink') : ring; g.lineWidth = lw === 1.5 ? 1.6 : lw; g.stroke();
  /* 回る向き（反時計回りが正） */
  if (Math.abs(w) > 0.3 && R >= 7) {
    const rr = R + 6, a1 = -Math.PI * 0.85, a2 = -Math.PI * 0.15, ccw = w > 0;
    g.strokeStyle = C('q-mom'); g.lineWidth = 1.8; g.beginPath(); g.arc(X, Y, rr, a1, a2); g.stroke();
    const ae = ccw ? a1 : a2, tx = X + Math.cos(ae) * rr, ty = Y + Math.sin(ae) * rr, dir = ccw ? -1 : 1;
    const ux = -Math.sin(ae) * dir, uy = Math.cos(ae) * dir;
    g.fillStyle = C('q-mom'); g.beginPath(); g.moveTo(tx + ux * 6, ty + uy * 6); g.lineTo(tx - uy * 3.5, ty + ux * 3.5); g.lineTo(tx + uy * 3.5, ty - ux * 3.5); g.closePath(); g.fill();
  }
  g.restore();
}
/* 重心の記号（4 つに分けた円） */
function labDrawCOM(g, X, Y, R, col) {
  D.circle(g, X, Y, R, C('sheet'), col, 1.5);
  g.save(); g.fillStyle = col;
  for (const a0 of [-Math.PI / 2, Math.PI / 2]) { g.beginPath(); g.moveTo(X, Y); g.arc(X, Y, R, a0, a0 + Math.PI / 2); g.closePath(); g.fill(); }
  g.restore();
}
const LAB_SB_COLS = ['ink', 'q-vel', 'q-pot', 'q-mom', 'q-heat', 'q-spring'];
function labDrawStrobe(g, s, p, st) {
  let n = 0;
  for (const b of s.bodies) {
    if (!b.sb || !b.sb.length || (b.soft && !b.softR)) continue;
    const ck = C(LAB_SB_COLS[n++ % LAB_SB_COLS.length]), fill = rgba(ck, 0.08), line = rgba(ck, 0.5);
    const R = Math.max(4, st.L(b.softR || b.r));
    for (const [x, y, a] of b.sb) {
      const X = st.X(x), Y = st.Y(y);
      if (b.shape === 'box') { const RX = Math.max(4, st.L(labHX(b))); g.save(); g.translate(X, Y); g.rotate(-a); kitRound(g, -RX, -R, 2 * RX, 2 * R, Math.min(5, R * 0.22), fill, line, 1.1); g.restore(); }
      else if (b.rigid) { D.circle(g, X, Y, R, fill, line, 1.1); g.save(); g.strokeStyle = line; g.lineWidth = 1.2; g.beginPath(); g.moveTo(X - Math.cos(a) * R, Y + Math.sin(a) * R); g.lineTo(X + Math.cos(a) * R, Y - Math.sin(a) * R); g.stroke(); g.restore(); }
      else D.circle(g, X, Y, R, fill, line, 1.1);
      D.circle(g, X, Y, 1.8, line);
    }
  }
  if (p.com && s.comSb) for (const [x, y] of s.comSb) labDrawCOM(g, st.X(x), st.Y(y), 4.5, rgba(C('ink'), 0.45));
}
/* 力の矢印。長さは力の大きさに比例（重力 mg がおよそ 52 px になる倍率を、物体ごとに使う） */
function labDrawForces(g, s, p, st, b, withNet, netOnly) {
  const L = labForceList(s, p, b), net = labSum(L);
  const Fn = Math.hypot(net.fx, net.fy), mags = L.map(f => Math.hypot(f.fx, f.fy));
  const fmax = Math.max(netOnly ? Fn : 0, ...(netOnly ? [] : mags), withNet ? Fn : 0, 1e-12);
  let k = p.g ? 80 / (b.m * p.g) : 80 / fmax;
  if (fmax * k > 170) k = 170 / fmax;
  const arrow = (X, Y, X2, Y2, col, w) => { D.arrow(g, X, Y, X2, Y2, rgba(C('sheet'), 0.85), w + 3, 6 + w * 2.2 + 3); D.arrow(g, X, Y, X2, Y2, col, w); };
  const placed = [];
  /* 重力の分力：接している面に沿う向きと、面に垂直な向き */
  const Nm = Math.hypot(b.FNx, b.FNy);
  if (!netOnly && p.fdec && p.g && Nm > 1e-3 * b.m * p.g) {
    const nx = b.FNx / Nm, ny = b.FNy / Nm, G = b.m * p.g;
    const gt = G * nx, gn = -G * ny;          // 重力 (0, −G) を t = (ny, −nx) と n に分ける
    const tx = ny, ty = -nx, X = st.X(b.x), Y = st.Y(b.y), col = rgba(C('q-force'), 0.75);
    const P1 = [X + tx * gt * k, Y - ty * gt * k], P2 = [X + nx * gn * k, Y - ny * gn * k], P3 = [X, Y + G * k];
    if (Math.abs(gt) * k > 3) {
      labDashArrow(g, X, Y, P1[0], P1[1], col); labDashArrow(g, X, Y, P2[0], P2[1], col);
      D.line(g, P1[0], P1[1], P3[0], P3[1], rgba(C('q-force'), 0.4), 1, [3, 3]); D.line(g, P2[0], P2[1], P3[0], P3[1], rgba(C('q-force'), 0.4), 1, [3, 3]);
      labForceLabel(g, placed, `面に沿う分力 ${fmt(Math.abs(gt), 3)} N`, P1[0], P1[1], tx * Math.sign(gt), -ty * Math.sign(gt), C('q-force'));
      labForceLabel(g, placed, `面に垂直な分力 ${fmt(Math.abs(gn), 3)} N`, P2[0], P2[1], nx * Math.sign(gn), -ny * Math.sign(gn), C('q-force'));
    }
  }
  if (!netOnly) L.forEach((f, i) => {
    const F = mags[i]; if (F * k < 2.5) return;
    const [name, ck] = LAB_FORCE[f.k], ux = f.fx / F, uy = f.fy / F;
    let [ax, ay] = f.at || [b.x, b.y];
    /* 箱の摩擦力：接する面の中央からだと箱に隠れるので、面にそって箱の角まで出したところから描く */
    if (f.k === 'f' && b.shape === 'box' && f.at) { ax += ux * b.r; ay += uy * b.r; }
    const X = st.X(ax), Y = st.Y(ay), X2 = X + ux * F * k, Y2 = Y - uy * F * k;
    arrow(X, Y, X2, Y2, C(ck), 2.6);
    labForceLabel(g, placed, `${f.name || name} ${fmt(F, 3)} N`, X2, Y2, ux, -uy, C(ck));
  });
  /* 合力：小さすぎるとき（つりあっているとき）は描かない */
  if (withNet && Fn > 0.02 * Math.max(b.m * (p.g || 0), 1e-9) && Fn * k > 3) {
    const ux = net.fx / Fn, uy = net.fy / Fn, X = st.X(b.x), Y = st.Y(b.y), X2 = X + ux * Fn * k, Y2 = Y - uy * Fn * k;
    arrow(X, Y, X2, Y2, C('ink'), 3.2);
    labForceLabel(g, placed, `合力 ${fmt(Fn, 3)} N`, X2, Y2, ux, -uy, C('ink'));
  }
}
/* 点線の矢印（成分・分力） */
function labDashArrow(g, X, Y, X2, Y2, col) {
  const L = Math.hypot(X2 - X, Y2 - Y); if (L < 2) return;
  const ux = (X2 - X) / L, uy = (Y2 - Y) / L, hl = Math.min(10, L * 0.5), hw = hl * 0.5;
  D.line(g, X, Y, X2 - ux * hl, Y2 - uy * hl, col, 2, [5, 4]);
  g.save(); g.fillStyle = col; g.beginPath(); g.moveTo(X2, Y2); g.lineTo(X2 - ux * hl - uy * hw, Y2 - uy * hl + ux * hw); g.lineTo(X2 - ux * hl + uy * hw, Y2 - uy * hl - ux * hw); g.closePath(); g.fill(); g.restore();
}
/* 力の名前と大きさを、矢印の先に重ならないように置く */
function labForceLabel(g, placed, text, X, Y, ux, uy, col) {
  if (TC_NONUM) text = text.replace(/ [^ ]*\d[^ ]*( [^ ]+)?$/, '');   /* 数値を隠す授業の設定：力の名前だけ */
  g.save(); g.font = `700 11px ${FONT}`; const w = g.measureText(text).width + 8; g.restore();
  const hh = 17;
  let x0, y0, sx = 0, sy = 1;
  if (Math.abs(ux) >= 0.4) { x0 = ux > 0 ? X + 5 : X - 5 - w; y0 = Y - hh / 2 + uy * 7; sy = uy >= 0 ? 1 : -1; }
  else { x0 = X - w / 2; y0 = uy > 0 ? Y + 3 : Y - 3 - hh; sy = uy > 0 ? 1 : -1; }
  /* 矢印の先が画面の外（床の下など）に出たときは、名前と数値を画面の中に入れ、矢印の横に置く */
  const T = g.getTransform(), CW = g.canvas.width / (T.a || 1), CH = g.canvas.height / (T.d || 1);
  if (y0 + hh > CH - 4 || y0 < 4) { y0 = clamp(y0, 4, CH - hh - 4); if (Math.abs(ux) < 0.4) { x0 = X + 8; sy = y0 > CH / 2 ? -1 : 1; } }
  x0 = clamp(x0, 4, Math.max(4, CW - w - 4));
  for (let n = 0; n < 8; n++) {
    if (!placed.some(q => x0 < q[0] + q[2] && x0 + w > q[0] && y0 < q[1] + q[3] && y0 + hh > q[1])) break;
    if ((sy > 0 && y0 + 2 * hh + 2 > CH - 4) || (sy < 0 && y0 - hh - 2 < 4)) sy = -sy;
    y0 += sy * (hh + 2); x0 += sx;
  }
  placed.push([x0, y0, w, hh]);
  D.rect(g, x0, y0, w, hh, rgba(C('sheet'), 0.9));
  D.text(g, text, x0 + 4, y0 + hh / 2 + 0.5, { size: 11, weight: 700, base: 'middle', color: col });
}
function labDrawRail(g, s, p, st, rl, col) {
  LAB_TAGOFF = !LAB_TAGP || !!rl.notag;
  const th = rl.ang * DEG, ux = Math.cos(th), uy = Math.sin(th), nx = -uy, ny = ux;
  const P = (a, b) => [st.X(rl.x + ux * a + nx * b), st.Y(rl.y + uy * a + ny * b)];
  const hw = rl.w / 2;
  for (const sgn of [-1, 1]) { const a = P(0, sgn * hw), b = P(rl.len, sgn * hw); D.line(g, a[0], a[1], b[0], b[1], col, 2.5); }
  const t1 = P(rl.len, -hw), t2 = P(rl.len, hw), tm1 = P(rl.len, -0.18), tm2 = P(rl.len, 0.18);
  g.save(); g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath(); g.moveTo(t1[0], t1[1]); g.lineTo(tm1[0], tm1[1]); g.moveTo(tm2[0], tm2[1]); g.lineTo(t2[0], t2[1]); g.stroke(); g.restore();
  const rc = P(rl.len, 0);
  g.save(); g.translate(rc[0], rc[1]); g.rotate(-th + Math.PI / 2);
  D.rect(g, -st.L(0.18), -7, st.L(0.36), 14, C('field'), col, 1.5); g.restore();
  labTag(g, `抵抗 ${fmt(rl.R, 2)} Ω`, rc[0] + 14, rc[1] - 10, { size: 11, color: C('ink-2'), bg: rgba(C('sheet'), 0.8) });
  const r1 = P(rl.s, -hw - 0.12), r2 = P(rl.s, hw + 0.12);
  D.line(g, r1[0], r1[1], r2[0], r2[1], C('q-mag'), 6);
  if (Math.abs(rl.I) > 1e-3) {
    const dir = Math.sign(rl.I), m = P(rl.s, 0), mm = P(rl.s, dir * 0.35);
    D.arrow(g, m[0], m[1] - 14, mm[0], mm[1] - 14, C('q-force'), 2, 8);
    labTag(g, `${fmt(Math.abs(rl.I), 2)} A`, m[0] + 10, m[1] - 22, { size: 11, color: C('q-force'), bg: rgba(C('sheet'), 0.8) });
  }
}
/* エネルギーのグラフの置き場所：ふつうは右上。コースなどに重なるときは、中央か左上のあいている所へ移す
   （動いている物体では決めない。再生中に場所が変わらないようにするため） */
function labEnergyX(s, st, w, y1) {
  const P = [], line = (a, b) => { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1)); for (let i = 0; i <= n; i++) P.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); };
  for (const c of s.curves) { const q = labCurvePoly(c).pts; for (let i = 1; i < q.length; i++) line(q[i - 1], q[i]); }
  for (const q of s.segs) line([q.x1, q.y1], [q.x2, q.y2]);
  for (const q of [...s.anchors, ...s.pulleys]) P.push([q.x, q.y]);
  for (const b of s.bodies) P.push([b.x0 ?? b.x, b.y0 ?? b.y]);
  const hit = x => P.some(q => { const X = st.X(q[0]), Y = st.Y(q[1]); return X > x - 6 && X < x + w + 6 && Y < y1 + 6; });
  const right = st.w - w - 8, c = [right, (st.w - w) / 2, 8].filter(x => x >= 8);
  return c.find(x => !hit(x)) ?? right;
}
function labDrawEnergy(g, s, p, st) {
  const E = labEnergy(s, p);
  const items = [['運動', E.K, 'q-vel'], ['重力', E.Ug, 'q-pot'], ['弾性', E.Us, 'q-spring'], ['電気', E.Ue, 'q-mag'], ['熱', E.Q, 'q-heat']];
  if (p.om) items.splice(4, 0, ['遠心', E.Uc, 'q-pos']);
  if (s.segs.some(sg => sg.belt)) items.push(['−仕事', -E.Wb, 'q-mom']);
  if (s.tanks.length || s.faucets.length) items.push(['−水', -E.Ww, 'q-acc']);
  if ((s.zones || []).some(z => z.E)) items.push(['−電場', -E.Wz, 'q-force']);
  if (s.links.some(l => l.cg)) items.push(['−人', -E.Wp, 'q-mom']);
  items.push(['合計', E.tot, 'ink']);
  const bw = 16, gap = 8, base = 150, top = 36, x0 = labEnergyX(s, st, items.length * (bw + gap) + 16, base + 26) + 10;
  const mx = Math.max(1e-6, ...items.map(([, v]) => Math.abs(v)));
  D.rect(g, x0 - 10, top - 22, items.length * (bw + gap) + 16, base - top + 48, rgba(C('sheet'), 0.92), C('rule'));
  D.text(g, 'エネルギー（0 の位置は床）', x0 - 4, top - 8, { size: 10.5, color: C('ink-2') });
  const anyNeg = items.some(([, v]) => v < -1e-9);
  const zy = anyNeg ? base - (base - top) * 0.5 : base;
  const scale = (base - top) * (anyNeg ? 0.5 : 0.95) / mx;
  D.line(g, x0 - 4, zy, x0 + items.length * (bw + gap), zy, C('ink-2'));
  items.forEach(([lab, v, col], i) => {
    const x = x0 + i * (bw + gap), hh = v * scale;
    if (lab === '合計') D.rect(g, x, Math.min(zy, zy - hh), bw, Math.abs(hh), null, C(col), 1.5);
    else D.rect(g, x, Math.min(zy, zy - hh), bw, Math.abs(hh), rgba(C(col), 0.8));
    D.text(g, lab, x + bw / 2, base + 14, { size: 10, align: 'center', color: C('ink-2') });
  });
  D.text(g, `合計 ${fmtFix(E.tot, labEDig(s, p))} J`, x0 - 4, base + 30, { size: 10.5, color: C('ink') });
}

/* ----- 操作 ----- */
function labHit(s, p, w, r, forDel) {
  const st = r.stage, near = (x, y, rad) => Math.hypot(w.px - st.X(x), w.py - st.Y(y)) < rad;
  const selC = s.sel && s.sel.kind === 'curve' && s.tool === 'select' ? labGet(s, s.sel) : null;
  if (selC) for (let i = 0; i < selC.pts.length; i++) if (near(selC.pts[i][0], selC.pts[i][1], 10)) return { kind: 'curve', id: selC.id, cp: i };
  const jHit = () => { for (const j of s.joints || []) { const P = labJPoint(s, j); if (P && near(P[0], P[1], 7)) return { kind: 'joint', id: j.id }; } return null; };
  if (forDel || s.tool === 'pin') { const jh = jHit(); if (jh) return jh; }
  for (let i = s.bodies.length - 1; i >= 0; i--) { const b = s.bodies[i]; if (b.shape === 'box' && (b.asp || 1) !== 1 ? labInBox(b, w.x, w.y, 0.04) : near(b.x, b.y, Math.max(11, st.L(b.softR ? b.softR * 0.8 : b.r) + 4))) return { kind: 'body', id: b.id }; }
  for (const q of s.pulleys) if (near(q.x, q.y, Math.max(11, st.L(q.r) + 4))) return { kind: 'pulley', id: q.id };
  { const jh = jHit(); if (jh) return jh; }
  for (const a of s.anchors) if (near(a.x, a.y, 11)) return { kind: 'anchor', id: a.id };
  for (const f of s.faucets) if (w.x > f.x - 0.75 && w.x < f.x + 0.15 && w.y > f.y - 0.05 && w.y < f.y + 0.6) return { kind: 'faucet', id: f.id };
  for (const q of s.gates || []) { const [x1, y1, x2, y2] = labGateEnds(q), dx = x2 - x1, dy = y2 - y1, u = clamp(((w.x - x1) * dx + (w.y - y1) * dy) / (dx * dx + dy * dy || 1), 0, 1); if (near(x1 + u * dx, y1 + u * dy, 9)) return { kind: 'gate', id: q.id }; }
  for (const rl of s.rails) {
    const th = rl.ang * DEG, ux = Math.cos(th), uy = Math.sin(th);
    const dx = w.x - rl.x, dy = w.y - rl.y, a = dx * ux + dy * uy, b = -dx * uy + dy * ux;
    if (a > -0.1 && a < rl.len + 0.2 && Math.abs(b) < rl.w / 2 + 0.15) return { kind: 'rail', id: rl.id, part: Math.abs(a - rl.s) < 0.25 ? 'rod' : 'frame' };
  }
  for (const sg of s.segs) {
    for (const [k, x, y] of [['p1', sg.x1, sg.y1], ['p2', sg.x2, sg.y2]]) if (near(x, y, 10)) return { kind: 'seg', id: sg.id, end: k };
    if (distSeg(w.px, w.py, st.X(sg.x1), st.Y(sg.y1), st.X(sg.x2), st.Y(sg.y2)) < 8) return { kind: 'seg', id: sg.id };
  }
  for (let i = s.curves.length - 1; i >= 0; i--) {
    const c = s.curves[i], cp = labPolyClosest(labCurvePoly(c), w.x, w.y);
    if (cp && Math.sqrt(cp.d2) * st.view.scale < 9) return { kind: 'curve', id: c.id };
  }
  for (const l of s.links) {
    if (labSoftLink(s, l)) continue;
    if (l.type === 'string') { const P = labStringPath(s, l); if (P && P.S.some(q => distSeg(w.px, w.py, st.X(q.x1), st.Y(q.y1), st.X(q.x2), st.Y(q.y2)) < 8)) return { kind: 'link', id: l.id }; continue; }
    const A = labPos(s, l.a), B = labPos(s, l.b); if (A && B && distSeg(w.px, w.py, st.X(A.x), st.Y(A.y), st.X(B.x), st.Y(B.y)) < 8) return { kind: 'link', id: l.id };
  }
  for (let i = s.tanks.length - 1; i >= 0; i--) { const t = s.tanks[i]; if (w.x > t.x - 0.12 && w.x < t.x + t.w + 0.12 && w.y > t.y - 0.12 && w.y < t.y + t.h + 0.12) return { kind: 'tank', id: t.id }; }
  const zs = s.zones || [];
  for (let i = zs.length - 1; i >= 0; i--) {
    const z = zs[i];
    if (s.sel && s.sel.kind === 'zone' && s.sel.id === z.id && near(z.x + z.w, z.y, 10)) return { kind: 'zone', id: z.id, corner: true };
    const onEdge = Math.min(Math.abs(w.px - st.X(z.x)), Math.abs(w.px - st.X(z.x + z.w))) < 7 && w.y > z.y - 0.1 && w.y < z.y + z.h + 0.1 || Math.min(Math.abs(w.py - st.Y(z.y)), Math.abs(w.py - st.Y(z.y + z.h))) < 7 && w.x > z.x - 0.1 && w.x < z.x + z.w + 0.1;
    if (onEdge || (s.tool !== 'zone' && labInZone(z, w.x, w.y))) return { kind: 'zone', id: z.id };
  }
  if (forDel) {
    if (p.floor && Math.abs(w.py - st.Y(0)) < 8) return { kind: 'floor' };
    if (p.walls && (Math.abs(w.px - st.X(0)) < 8 || Math.abs(w.px - st.X(LAB_W)) < 8)) return { kind: 'wall' };
  }
  return null;
}
function distSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / L2, 0, 1);
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}
const snap = v => Math.round(v * 20) / 20;
function labDown(s, p, w, r) {
  const hit = labHit(s, p, w, r, s.tool === 'del');
  const x = clamp(snap(w.x), 0, LAB_W), y = clamp(snap(w.y), 0, LAB_H);
  const before = () => labToJSON(s, p);
  switch (s.tool) {
    case 'select': {
      if (!hit) { if (s.sel) labSelect(r, null); return false; }
      const ref = { kind: hit.kind, id: hit.id };
      /* 物体を選んでいるときに、ばねの端（固定点・滑車）や、動かしている間のほかの物体をつかんでも、選んだ物体はそのまま
         （力の矢印と数値を見ながら手で動かせるように）。動かさずに離したときだけ、つかんだ物を選ぶ */
      const keep = s.sel && s.sel.kind === 'body' && !labSame(s.sel, ref) && (hit.kind === 'anchor' || hit.kind === 'pulley' || (hit.kind === 'body' && r.playing));
      if (!labSame(s.sel, ref) && !keep) labSelect(r, ref);
      const it = labGet(s, ref), snapData = before();
      if (hit.kind === 'body') { it.held = true; s.drag = { kind: 'body', b: it, hist: [[performance.now(), w.x, w.y]], snapData, off: [it.x - w.x, it.y - w.y], selLater: keep ? ref : null }; it.vx = 0; it.vy = 0; return true; }
      if (hit.kind === 'anchor' || hit.kind === 'pulley') { s.drag = { kind: 'anchor', a: it, snapData, selLater: keep ? ref : null }; return true; }
      if (hit.kind === 'seg') { s.drag = { kind: 'seg', sg: it, end: hit.end, last: w, snapData }; return true; }
      if (hit.kind === 'curve') { s.drag = { kind: 'curve', c: it, cp: hit.cp, last: w, snapData }; return true; }
      if (hit.kind === 'rail') { s.drag = { kind: hit.part === 'rod' ? 'railrod' : 'rail', rl: it, last: w, snapData }; return true; }
      if (hit.kind === 'tank' || hit.kind === 'faucet' || hit.kind === 'gate') { s.drag = { kind: 'move', o: it, last: w, snapData }; return true; }
      if (hit.kind === 'zone') { s.drag = { kind: 'zone', z: it, corner: !!hit.corner, last: w, snapData }; return true; }
      return false;
    }
    case 'del':
      if (hit) { labPush(r); labDelete(r, hit); labSelect(r, null); }
      return false;
    case 'ball': case 'charge': case 'block': case 'wheel': case 'cyl': {
      let inH = null;
      if (hit && hit.kind === 'body') { const H = labGet(s, hit); if (H && labHollowT(H) && s.tool !== 'charge' && s.tool !== 'wheel') inH = H; else { labSelect(r, { kind: 'body', id: hit.id }); return false; } }
      labPush(r);
      const o = {
        ball: { x, y: Math.max(0.2, y), m: 1, r: 0.2, tr: true },
        block: { x, y: Math.max(0.25, y), m: 1, r: 0.25, e: 0, mu: 0.2, shape: 'box' },
        cyl: { x, y: Math.max(0.25, y), m: 1, r: 0.25, hl: 0.2, e: 0, mu: 0.4, shape: 'cyl', rigid: true },
        wheel: { x, y: Math.max(0.3, y), m: 0.2, r: 0.3, e: 0, mu: 0, shape: 'wheel' },
        charge: { x, y, m: 1, r: 0.2, q: 50, fixed: true },
      }[s.tool];
      /* 中空の物体をクリックしたら、その中（クリックした所。中に入る大きさで）に置く */
      if (inH) { const f = Math.max(0.02, ((inH.shape === 'box' ? Math.min(labHX(inH), inH.r) : inH.r) - labHollowT(inH)) * 0.45); const ins = labInHollow(inH, { x, y, r: 0 }); Object.assign(o, { x: ins ? x : inH.x, y: ins ? y : inH.y, r: Math.min(o.r, f) }); if (o.hl) o.hl = Math.min(o.hl, f); labToast(s, '中空の物体の中に置きました'); }
      const b = labBody(s, o);
      labSelect(r, { kind: 'body', id: b.id }); return false;
    }
    case 'pulley': {
      if (hit && hit.kind === 'pulley') { labSelect(r, { kind: 'pulley', id: hit.id }); return false; }
      labPush(r);
      const q = { id: labId(s, 'p'), x, y: Math.max(0.3, y), r: 0.25, mount: 'up' }; s.pulleys.push(q);
      labSelect(r, { kind: 'pulley', id: q.id }); return false;
    }
    case 'anchor': {
      if (hit && hit.kind === 'anchor') { labSelect(r, { kind: 'anchor', id: hit.id }); return false; }
      labPush(r);
      const a = { id: labId(s, 'a'), x, y, auto: false }; s.anchors.push(a); labSelect(r, { kind: 'anchor', id: a.id }); return false;
    }
    case 'string': return labDownString(s, p, w, r, hit, x, y);
    case 'pin': return labDownPin(s, r, hit, x, y);
    case 'soft': {
      if (hit && hit.kind === 'body') { labSelect(r, { kind: 'body', id: hit.id }); return false; }
      labPush(r); const c = labSoftNew(s, { x: clamp(x, 0.4, LAB_W - 0.4), y: Math.max(y, (p.floor ? 0.36 : -1e9)) }); labSelect(r, { kind: 'body', id: c.id }); return false;
    }
    case 'trolley': {
      if (hit && hit.kind === 'body') { labSelect(r, { kind: 'body', id: hit.id }); return false; }
      labPush(r); const b = labTrolley(s, x, y); labSelect(r, { kind: 'body', id: b.id }); return false;
    }
    case 'spring': case 'rod': {
      if (s.pend && !labPos(s, s.pend)) s.pend = null;
      if (hit && hit.kind === 'pulley') { labToast(s, 'ばねや棒は滑車にはつなげません。糸を使います'); return false; }
      let ref = labAttachRef(s, r, hit, x, y);
      if (!s.pend) {
        if (!ref) { labPush(r); const a = { id: labId(s, 'a'), x, y, auto: true }; s.anchors.push(a); ref = { kind: 'anchor', id: a.id }; }
        s.pend = ref; return false;
      }
      if (ref && labSame(s.pend, ref)) { s.pend = null; return false; }
      labPush(r);
      if (!ref) { const a = { id: labId(s, 'a'), x, y, auto: true }; s.anchors.push(a); ref = { kind: 'anchor', id: a.id }; }
      const A = labPos(s, s.pend), B = labPos(s, ref);
      const L0 = Math.max(0.1, Math.hypot(B.x - A.x, B.y - A.y));
      const l = { id: labId(s, 'l'), type: s.tool, a: s.pend, b: ref, k: 20, L0, c: 0 };
      s.links.push(l); s.pend = null; labSelect(r, { kind: 'link', id: l.id }); return false;
    }
    case 'zone':
      if (hit && hit.kind === 'zone') { labSelect(r, { kind: 'zone', id: hit.id }); return false; }
      s.drag = { kind: 'newzone', x1: x, y1: y, x2: x, y2: y }; return true;
    case 'seg': case 'belt':
      s.drag = { kind: 'newseg', x1: x, y1: y, x2: x, y2: y, belt: s.tool === 'belt' }; return true;
    case 'ramp': {
      const L = 4, th = 30 * DEG, x1 = clamp(x, 0.2, LAB_W - 0.5), y1 = clamp(y, 0.8, LAB_H);
      let x2 = x1 + L * Math.cos(th), y2 = y1 - L * Math.sin(th);
      if (x2 > LAB_W) { x2 = LAB_W; } if (y2 < 0) { y2 = 0; }
      const k = Math.min((x2 - x1) / Math.cos(th), (y1 - y2) / Math.sin(th));
      labPush(r);
      const sg = { id: labId(s, 's'), x1, y1, x2: +(x1 + k * Math.cos(th)).toFixed(3), y2: +(y1 - k * Math.sin(th)).toFixed(3), mu: 0.2 };
      s.segs.push(sg); labSelect(r, { kind: 'seg', id: sg.id }); return false;
    }
    case 'curve':
      s.drag = { kind: 'newcurve', pts: [[w.x, w.y]] }; return true;
    case 'valley': case 'loop': case 'hill': case 'ring': {
      labPush(r);
      const c = labCurve(s, { shape: s.tool, at: [w.x, w.y], mu: 0 });
      labSetTool(r, 'select'); labSelect(r, { kind: 'curve', id: c.id });
      labToast(s, '白い丸をドラッグすると形を変えられます'); return false;
    }
    case 'tank': {
      if (hit && hit.kind === 'tank') { labSelect(r, { kind: 'tank', id: hit.id }); return false; }
      labPush(r);
      const t = labTankNew(s, { x: clamp(snap(x - 1.25), 0, LAB_W - 2.5), y: p.floor && y < 0.6 ? 0 : clamp(y, 0, LAB_H - 1.8), w: 2.5, h: 1.6, lvl: 1 });
      labSelect(r, { kind: 'tank', id: t.id }); return false;
    }
    case 'gate': {
      if (hit && hit.kind === 'gate') { labSelect(r, { kind: 'gate', id: hit.id }); return false; }
      labPush(r);
      const q = labGateNew(s, { x: clamp(x, 0.6, LAB_W - 0.2), y: clamp(y, 0.3, LAB_H - 0.6) });
      labSelect(r, { kind: 'gate', id: q.id }); return false;
    }
    case 'faucet': {
      if (hit && hit.kind === 'faucet') { labSelect(r, { kind: 'faucet', id: hit.id }); return false; }
      labPush(r);
      const f = labFaucetNew(s, { x: clamp(x, 0.8, LAB_W - 0.2), y: clamp(y, 0.3, LAB_H - 0.7), rate: 30 });
      labSelect(r, { kind: 'faucet', id: f.id }); return false;
    }
    case 'rail': {
      const y0 = Math.max(0.3, y), len = Math.min(5, LAB_H - y0 - 0.2);
      if (len < 1) { labToast(s, 'もう少し下をクリックしてください'); return false; }
      labPush(r);
      const rl = { id: labId(s, 'r'), x, y: y0, ang: 90, len, w: 1.2, R: 2, m: 0.1, s: len - 0.2, u: 0, I: 0, emf: 0 };
      rl.s0 = rl.s; rl.u0 = 0;
      s.rails.push(rl); labSelect(r, { kind: 'rail', id: rl.id }); return false;
    }
  }
  return false;
}
/* 糸：端 → （滑車をいくつでも）→ 端。動滑車を2回続けてクリックすると、そこに結ぶ */
function labDownString(s, p, w, r, hit, x, y) {
  if (s.pend && !labPos(s, s.pend)) { s.pend = null; s.pendVia = []; }
  const via = s.pendVia || (s.pendVia = []);
  const hb = hit && hit.kind === 'body' ? labGet(s, hit) : null;
  const newAnchor = () => { const a = { id: labId(s, 'a'), x, y, auto: true }; s.anchors.push(a); return { kind: 'anchor', id: a.id }; };
  if (!s.pend) {
    if (hit && hit.kind === 'pulley') { labToast(s, '糸の端は球・物体・固定点にします。滑車は途中でクリックします'); return false; }
    let ref = labAttachRef(s, r, hit, x, y);
    if (!ref) { labPush(r); ref = newAnchor(); }
    s.pend = ref; s.pendVia = []; return false;
  }
  const wheel = hit && (hit.kind === 'pulley' || (hb && hb.shape === 'wheel' && !labSame(s.pend, hit)));
  if (wheel) {
    const last = via[via.length - 1];
    if (!(last && labSame(last, hit))) {
      if (via.some(v => labSame(v, hit))) { labToast(s, '同じ滑車には一度だけかけられます'); return false; }
      via.push({ kind: hit.kind, id: hit.id });
      labToast(s, via.length === 1 ? '糸を滑車にかけました。次の滑車か、つなぐ相手をクリック' : `滑車 ${via.length} 個にかけました`);
      return false;
    }
    if (hit.kind === 'pulley') return false;
    via.pop();          // 同じ動滑車をもう一度：そこに結ぶ
  }
  let ref = labAttachRef(s, r, hit, x, y);
  if (ref && labSame(s.pend, ref)) { s.pend = null; s.pendVia = []; return false; }
  labPush(r);
  if (!ref) ref = newAnchor();
  const l = { id: labId(s, 'l'), type: 'string', a: s.pend, b: ref, k: 20, L0: 0.1, c: 0 };
  if (via.length) l.via = via.slice();
  l.L0 = Math.max(0.1, labLinkLen(s, l));
  s.links.push(l); s.pend = null; s.pendVia = [];
  labSelect(r, { kind: 'link', id: l.id }); return false;
}
function labMove(s, p, w, r) {
  const d = s.drag; if (!d) return;
  if (d.snapData && !d.pushed) { d.pushed = true; if (!(d.kind === 'body' && r.playing)) labPushData(r, d.snapData, null); }
  s._fDirty = true;
  if (d.kind === 'body') {
    const ox = d.b.x, oy = d.b.y;
    d.b.x = clamp(w.x + d.off[0], 0, LAB_W); d.b.y = clamp(w.y + d.off[1], d.b.r * 0.5, LAB_H); d.b.trail = []; d.b.sb = []; d.b.contact = {};
    d.hist.push([performance.now(), w.x, w.y]); if (d.hist.length > 6) d.hist.shift();
    if ((s.joints && s.joints.length) || d.b.soft) for (const o of labDragGroup(s, d.b, r.playing).slice(1)) { o.x += d.b.x - ox; o.y += d.b.y - oy; o.trail = []; o.sb = []; o.contact = {}; if (r.playing) { o.vx = d.b.vx; o.vy = d.b.vy; } }
  } else if (d.kind === 'anchor') {
    /* 動いている間は方眼にそろえない（5 cm ずつ跳ぶと、つないだばねの力が急に変わり、軽い物体がはねてしまう） */
    const sn = r.playing ? (v => v) : snap; d.a.x = clamp(sn(w.x), 0, LAB_W); d.a.y = clamp(sn(w.y), 0, LAB_H);
  }
  else if (d.kind === 'seg') {
    if (d.end === 'p1') { d.sg.x1 = snap(w.x); d.sg.y1 = snap(w.y); }
    else if (d.end === 'p2') { d.sg.x2 = snap(w.x); d.sg.y2 = snap(w.y); }
    else { const dx = w.x - d.last.x, dy = w.y - d.last.y; d.sg.x1 += dx; d.sg.x2 += dx; d.sg.y1 += dy; d.sg.y2 += dy; d.last = w; }
  } else if (d.kind === 'curve') {
    if (d.cp !== undefined) d.c.pts[d.cp] = [clamp(snap(w.x), -0.5, LAB_W + 0.5), clamp(snap(w.y), -0.2, LAB_H)];
    else { const dx = w.x - d.last.x, dy = w.y - d.last.y; d.c.pts = d.c.pts.map(([x, y]) => [x + dx, y + dy]); d.last = w; }
  } else if (d.kind === 'newseg') { d.x2 = clamp(snap(w.x), -0.5, LAB_W + 0.5); d.y2 = clamp(snap(w.y), 0, LAB_H); }
  else if (d.kind === 'newzone') { d.x2 = clamp(snap(w.x), 0, LAB_W); d.y2 = clamp(snap(w.y), 0, LAB_H); }
  else if (d.kind === 'zone') {
    const z = d.z;
    if (d.corner) { const x2 = clamp(snap(w.x), z.x + 0.1, LAB_W), y1 = clamp(snap(w.y), 0, z.y + z.h - 0.1); z.w = x2 - z.x; z.h = z.y + z.h - y1; z.y = y1; }
    else { z.x = clamp(z.x + w.x - d.last.x, -z.w + 0.2, LAB_W - 0.2); z.y = clamp(z.y + w.y - d.last.y, -z.h + 0.2, LAB_H - 0.2); d.last = w; }
  }
  else if (d.kind === 'newcurve') {
    const q = d.pts[d.pts.length - 1];
    if (Math.hypot(w.x - q[0], w.y - q[1]) > 0.05) d.pts.push([clamp(w.x, -0.5, LAB_W + 0.5), clamp(w.y, -0.2, LAB_H)]);
  } else if (d.kind === 'rail') { const dx = w.x - d.last.x, dy = w.y - d.last.y; d.rl.x += dx; d.rl.y += dy; d.last = w; }
  else if (d.kind === 'move') {
    const o = d.o, isT = o.w !== undefined;
    o.x = clamp(o.x + w.x - d.last.x, isT ? -0.2 : 0.6, isT ? LAB_W + 0.2 - o.w : LAB_W); o.y = clamp(o.y + w.y - d.last.y, isT ? 0 : 0.2, LAB_H - (isT ? o.h : 0.6)); d.last = w;
    if (isT && p.floor && o.y < 0.08) o.y = 0;
  }
  else if (d.kind === 'railrod') {
    const th = d.rl.ang * DEG; d.rl.s = clamp((w.x - d.rl.x) * Math.cos(th) + (w.y - d.rl.y) * Math.sin(th), 0.15, d.rl.len - 0.1); d.rl.u = 0;
    if (!r.playing) { d.rl.s0 = d.rl.s; d.rl.u0 = 0; }
  }
}
function labUp(s, p, w, r) {
  const d = s.drag; s.drag = null;
  if (!d) return;
  if (d.selLater && !d.pushed) labSelect(r, d.selLater);
  if (d.kind === 'body') {
    const b = d.b; b.held = false;
    if (r.playing) {
      const h0 = d.hist[0], h1 = d.hist[d.hist.length - 1], dtt = (h1[0] - h0[0]) / 1000;
      if (dtt > 0.01 && dtt < 0.4) { const sp = r.speed * r.timeScale(); b.vx = clamp((h1[1] - h0[1]) / dtt / sp, -15, 15); b.vy = clamp((h1[2] - h0[2]) / dtt / sp, -15, 15); }
      /* 柔らかい物体は、つまんだ玉だけでなく全体を同じ速さで投げる（1 つの玉だけが速いと、はじけ飛ぶため） */
      if (b.soft) { const g = s.bodies.filter(o => o.soft === b.soft); let vx = 0, vy = 0; for (const o of g) { vx += o.vx; vy += o.vy; } vx = (vx + b.vx * (g.length - 1)) / (2 * g.length - 1); vy = (vy + b.vy * (g.length - 1)) / (2 * g.length - 1); for (const o of g) { o.vx = vx; o.vy = vy; } }
    } else if (d.pushed) {
      for (const o of (s.joints && s.joints.length) || b.soft ? labDragGroup(s, b, false) : [b]) { o.x0 = o.x; o.y0 = o.y; if (s.t === 0) { o.vx = o.vx0; o.vy = o.vy0; } }
    }
    labInspector(r);
  } else if (d.kind === 'newseg') {
    if (Math.hypot(d.x2 - d.x1, d.y2 - d.y1) > 0.2) {
      labPush(r);
      const sg = { id: labId(s, 's'), x1: d.x1, y1: d.y1, x2: d.x2, y2: d.y2, mu: d.belt ? 0.5 : 0.2 }; if (d.belt) sg.belt = 1;
      s.segs.push(sg); labSelect(r, { kind: 'seg', id: sg.id });
    }
  } else if (d.kind === 'zone') {
    if (!d.corner && d.pushed) { d.z.x = snap(d.z.x); d.z.y = snap(d.z.y); }
    labInspector(r);
  } else if (d.kind === 'newzone') {
    const x1 = Math.min(d.x1, d.x2), y1 = Math.min(d.y1, d.y2), w2 = Math.abs(d.x2 - d.x1), h2 = Math.abs(d.y2 - d.y1);
    if (w2 < 0.1 || h2 < 0.1) { labToast(s, '角から対角の角までドラッグしてください'); return; }
    labPush(r);
    const z = labZoneNew(s, { x: x1, y: y1, w: w2, h: h2, E: 100, ang: 0, f: 0, ph: 0, B: 0 });
    labSelect(r, { kind: 'zone', id: z.id });
  } else if (d.kind === 'newcurve') {
    let len = 0; for (let i = 1; i < d.pts.length; i++) len += Math.hypot(d.pts[i][0] - d.pts[i - 1][0], d.pts[i][1] - d.pts[i - 1][1]);
    if (len < 0.4) { labToast(s, 'もう少し長くなぞってください'); return; }
    labPush(r);
    const c = labCurve(s, { pts: labSimplify(d.pts, 0.07), mu: 0 });
    labSelect(r, { kind: 'curve', id: c.id });
    labToast(s, '「選ぶ・動かす」で白い丸をドラッグすると形を直せます');
  } else if (d.kind === 'curve' && d.cp === undefined && d.pushed) {
    d.c.pts = d.c.pts.map(([x, y]) => [snap(x), snap(y)]);
  }
}
function labDelete(r, ref) {
  const s = r.s, p = r.p;
  if (ref.kind === 'floor') { p.floor = false; r.buildPanel(); labToast(s, '床を取り除きました。「環境」の床で戻せます'); return; }
  if (ref.kind === 'wall') { p.walls = false; r.buildPanel(); labToast(s, '壁を取り除きました'); return; }
  if (ref.kind === 'body' || ref.kind === 'anchor' || ref.kind === 'pulley') {
    const list = { body: s.bodies, anchor: s.anchors, pulley: s.pulleys }[ref.kind];
    const i = list.findIndex(x => x.id === ref.id);
    /* 台車の箱を消したら、その車輪も消す */
    if (i >= 0 && ref.kind === 'body' && list[i].trolley) { const ids = new Set((s.joints || []).filter(j => j.a.id === ref.id && j.b.kind === 'body').map(j => j.b.id).filter(id => (labPos(s, { kind: 'body', id }) || {}).tire)); s.bodies = s.bodies.filter(b => !ids.has(b.id)); }
    { const k = ref.kind === 'body' ? s.bodies : list, i2 = k.findIndex(x => x.id === ref.id); if (i2 >= 0) { const tg = k[i2].soft; k.splice(i2, 1); if (tg) s.bodies = s.bodies.filter(b => b.soft !== tg); } }
    /* 端や通り道の滑車がなくなった糸・ばね・棒も取り除く */
    s.links = s.links.filter(l => labPos(s, l.a) && labPos(s, l.b) && (l.via || []).every(v => labPos(s, v)));
    s.joints = (s.joints || []).filter(j => labPos(s, j.a) && labPos(s, j.b)); s._jset = null;
  } else if (ref.kind === 'link') s.links = s.links.filter(l => l.id !== ref.id);
  else if (ref.kind === 'joint') { s.joints = (s.joints || []).filter(j => j.id !== ref.id); s._jset = null; }
  else if (ref.kind === 'seg') s.segs = s.segs.filter(x => x.id !== ref.id);
  else if (ref.kind === 'curve') s.curves = s.curves.filter(x => x.id !== ref.id);
  else if (ref.kind === 'rail') s.rails = s.rails.filter(x => x.id !== ref.id);
  else if (ref.kind === 'tank') s.tanks = s.tanks.filter(x => x.id !== ref.id);
  else if (ref.kind === 'faucet') s.faucets = s.faucets.filter(x => x.id !== ref.id);
  else if (ref.kind === 'gate') s.gates = (s.gates || []).filter(x => x.id !== ref.id);
  else if (ref.kind === 'zone') s.zones = (s.zones || []).filter(x => x.id !== ref.id);
  labAttClean(s);
  /* ばね・糸・棒のために自動でできた固定点は、何ともつながっていなければ消す */
  s.anchors = s.anchors.filter(a => !a.auto || s.links.some(l => l.a.id === a.id || l.b.id === a.id) || (s.joints || []).some(j => j.b.id === a.id));
  if (s.pend && !labPos(s, s.pend)) s.pend = null;
  if (s.sel && !labGet(s, s.sel)) s.sel = null;
  s.hoverHit = null;
}

/* 直線のコースの傾きの角（水平から測った鋭角、度） */
function labSegAngle(sg) { return Math.atan2(Math.abs(sg.y2 - sg.y1), Math.abs(sg.x2 - sg.x1)) / DEG; }
/* まん中を中心に、傾きの角を th 度にする（下がる向きはそのまま）。上で接している物体もいっしょに回す */
function labSegRotate(s, sg, th) {
  const dx = sg.x2 - sg.x1, dy = sg.y2 - sg.y1, L = Math.hypot(dx, dy) || 1;
  const sx = Math.sign(dx) || 1, sy = Math.sign(dy) || -sx;
  const mx = (sg.x1 + sg.x2) / 2, my = (sg.y1 + sg.y2) / 2;
  const nx = sx * L * Math.cos(th * DEG), ny = sy * L * Math.sin(th * DEG);
  const d = Math.atan2(ny, nx) - Math.atan2(dy, dx), c = Math.cos(d), sn = Math.sin(d);
  sg.x1 = mx - nx / 2; sg.y1 = my - ny / 2; sg.x2 = mx + nx / 2; sg.y2 = my + ny / 2;
  for (const b of s.bodies) {
    const ct = b.contact && b.contact[sg.id];
    if (!ct || ct.age > 1 || b.fixed) continue;
    const rx = b.x - mx, ry = b.y - my;
    b.x = mx + rx * c - ry * sn; b.y = my + rx * sn + ry * c;
    if (b.shape === 'box') b.ang = (b.ang || 0) + d;
    b.contact = {}; b.trail = []; b.sb = [];
    if (!s.t) { b.x0 = b.x; b.y0 = b.y; }
  }
}

/* 静止摩擦係数 μ と動摩擦係数 μ'（μ' ≦ μ になるようにそろえる） */
function labFricSliders(r, box, it, where) {
  const tag = k => `insp:${it.id}:${k}`;
  let elS = null, elK = null;
  elS = makeSlider({ key: 'mu', label: `静止摩擦係数${where}`, sym: 'μ', min: 0, max: 1, step: 0.05 }, it.mu, v => { labPush(r, tag('mu')); it.mu = v; if ((it.muk ?? v) > v) { it.muk = v; if (elK && elK._show) elK._show(v); } });
  elK = makeSlider({ key: 'muk', label: `動摩擦係数${where}`, sym: "μ'", min: 0, max: 1, step: 0.05 }, it.muk ?? it.mu, v => { labPush(r, tag('muk')); it.muk = v; if (v > it.mu) { it.mu = v; if (elS && elS._show) elS._show(v); } });
  box.append(elS, elK, h('p', { class: 'note', text: '摩擦の大きさは、物体と面の両方の値で決まります（2 つの μ をかけて √ をとった値）。どちらかが 0 だと摩擦ははたらきません。面だけに摩擦をつけたいときは、物体にも同じ値を入れます。' }));
}
/* ----- 操作盤：選んだ部品 ----- */
function labInspector(r) {
  const box = r._labIns; if (!box) return;
  const s = r.s;
  labCgBar(r);
  box.innerHTML = '';
  box.append(h('h2', { text: '選んだ部品' }));
  box.dataset.tcfree = s.sel && s.sel.kind === 'gate' ? '1' : ''; if (r._tc) tcMark(r);
  const it = labGet(s, s.sel);
  if (!it) {
    labCgControls(r, box);
    box.append(h('p', { class: 'note', html: '部品をクリックすると、ここで値を変えられます。' + (s.note ? `<br><br><b>この例題について</b><br>${s.note}` : '') }));
    return;
  }
  const kind = s.sel.kind, tag = key => `insp:${it.id}:${key}`;
  const add = (q, v, f) => box.append(makeSlider(q, v, x => { labPush(r, tag(q.key)); f(x); }));
  const chk = (label, v, f) => box.append(makeCheck({ key: uid('c'), label }, v, x => { labPush(r, tag(label)); f(x); }));
  const title = t => box.append(h('p', { class: 'ins-title', text: t }));
  if (kind === 'body' && it.soft) {
    title('柔らかい物体（ゴムまり）');
    const all = s.bodies.filter(b => b.soft === it.soft), cen = all.find(b => b.softR) || it, Mt = all.reduce((a, b) => a + b.m, 0);
    box.append(makeSeg({ key: uid('softF'), label: '細かさ（玉の数。細かいほど形がなめらかで、計算は重い）', options: [{ label: 'ふつう（17 個）', value: false }, { label: '細かい（33 個）', value: true }] }, !!cen.softF, v => { labPush(r); const c = labSoftRemake(s, cen, v); s._fDirty = true; labSelect(r, { kind: 'body', id: c.id }); }));
    add({ key: 'softM', label: `全体の質量（玉 ${all.length} 個に等しく分ける）`, sym: 'M', unit: 'kg', min: 0.01, max: 50, log: true, step: 0.001 }, Mt, v => { for (const b of all) b.m = v / all.length; });
    add({ key: 'softK', label: '硬さ（形を保つ力の強さ。全体をばね定数で表したもの）', sym: 'K', unit: 'N/m', min: 200, max: 50000, log: true, step: 1 }, cen.softK || 6000, v => { cen.softK = v; });
    add({ key: 'softC', label: '中の減衰（0 なら熱にならない完全な弾性体。大きいほど、つぶれたときに熱になり、表面の揺れも早く止まる）', sym: 'ζ', unit: '', min: 0, max: 1, step: 0.01 }, cen.softC ?? 0.15, v => { cen.softC = v; });
    add({ key: 'softMu', label: '表面の摩擦係数', sym: 'μ', unit: '', min: 0, max: 1.5, step: 0.01 }, it.mu, v => { for (const b of all) { b.mu = v; b.muk = undefined; } });
    add({ key: 'softE', label: '玉のはね返り係数（ぶつかったときの、玉ごとの反発）', sym: 'e', unit: '', min: 0, max: 1, step: 0.01 }, it.e, v => { for (const b of all) b.e = v; });
    add({ key: 'softQ', label: '全体の電気量（玉に等しく分ける）', sym: 'q', unit: 'μC', min: -1000, max: 1000, step: 1 }, all.reduce((a, b) => a + (b.q || 0), 0), v => { for (const b of all) b.q = v / all.length; });
    box.append(h('p', { class: 'note', text: '小さな玉の集まりを、もとの形にもどろうとする力でまとめたモデルです。ぶつかるとつぶれ、その力にたくわえられたエネルギーでもとの形にもどります（硬さが小さいほど大きくつぶれます）。減衰があると、その分が熱になります。止めているときにドラッグすると全体が動き、再生中にドラッグすると、つまんで引っぱり、はなすと投げられます。' }));
  } else if (kind === 'body') {
    title(it.fixed ? '固定した物体（電荷）' : it.att ? '取り付け具（糸・ばね・棒をつなぐ点）' : it.rod ? '重さのある棒' : it.chain ? '鎖（重さのある糸）の玉' : { ball: '球', box: '物体（箱）', wheel: '動滑車', cyl: '円柱' }[it.shape] || '球');
    if (it.chain) {
      const all = s.bodies.filter(b => b.chain === it.chain), Mt = all.reduce((a, b) => a + b.m, 0);
      add({ key: 'chainM', label: `鎖全体の質量（玉 ${all.length} 個に等しく分ける）`, sym: 'M', unit: 'kg', min: 0.005, max: 50, log: true, step: 0.001 }, Mt, v => { for (const b of s.bodies) if (b.chain === it.chain) b.m = v / all.length; });
      box.append(h('p', { class: 'note', text: '鎖は小さな玉を短い糸でつないだものです。端の糸を選んで取り除くと、その端が自由になります。' }));
    }
    box.append(makeSeg({ key: uid('shape'), label: '形', options: [{ label: '球', value: 'ball' }, { label: '箱', value: 'box' }, { label: '円柱', value: 'cyl' }, { label: '動滑車', value: 'wheel' }] }, it.shape, v => { labPush(r); it.shape = v; it.ang = 0; if (v === 'cyl') { it.rigid = true; it.w = it.w || 0; if (!(it.hl > 0)) it.hl = it.r * 0.6; } labInspector(r); }));
    if (it.shape === 'cyl') box.append(h('p', { class: 'note', text: '円柱：平面では軸が紙面に垂直な円板として転がります（慣性モーメント I ＝ mr²/2。球は 2mr²/5）。3D ラボでは長さのある円柱になります。' }));
    add({ key: 'm', label: '質量', sym: 'm', unit: 'kg', min: 0.001, max: 1000, log: true, step: 0.001 }, it.m, v => { it.m = v; });
    if (!it.fixed && !it.att) add({ key: 'cs', label: '比熱（物質で決まる。鉄 450・アルミニウム 900・木 1700・水 4200）', sym: 'c', unit: 'J/(kg·K)', min: 100, max: 5000, log: true, step: 1 }, labCs(it), v => { it.cs = v; });
    if (!it.fixed && !it.att && it.shape !== 'box') add({ key: 'crr', label: '転がり抵抗の係数（0 で抵抗なし。タイヤとアスファルトで 0.01 くらい）', sym: 'C_rr', unit: '', min: 0, max: 0.3, step: 0.001 }, it.crr || 0, v => { it.crr = v || undefined; });
    if (r.p.ra > 0 && !it.fixed && !it.att) add({ key: 'cd', label: `抗力係数（形で決まる数。${{ box: '箱', cyl: '円柱', wheel: '円柱' }[it.shape] || '球'}のめやす ${LAB_CD[it.shape] || 0.47}）`, sym: 'C_d', unit: '', min: 0.05, max: 2, step: 0.01 }, labCd(it), v => { it.cd = v; });
    add({ key: 'r', label: it.shape === 'box' ? 'たての長さの半分' : '半径', sym: 'r', unit: 'm', min: 0.03, max: 1.5, step: 0.01 }, it.r, v => { it.r = v; if (it.trolley) labTrolleyFit(s, it, r.playing); });
    if (it.shape === 'box') add({ key: 'asp', label: '横の長さ（たての何倍か。1 以外は剛体として形どおりに当たる）', min: 0.2, max: 12, step: 0.05 }, it.asp || 1, v => { it.asp = v; if (it.trolley) labTrolleyFit(s, it, r.playing); if (v !== 1 && !it.rigid) { it.rigid = true; it.w = 0; } });
    if (it.shape !== 'wheel' && !it.tire && !it.chain && !it.rod && !it.att && !labIsWheel(s, it)) {
      chk('中空（中に物を入れられる殻）', !!(it.hollow > 0), v => { if (v) it.hollow = Math.min(0.04, it.r * 0.3); else delete it.hollow; if (it.trolley) labTrolleyFit(s, it, r.playing); labInspector(r); });
      if (it.hollow > 0) {
        add({ key: 'hollow', label: '殻の厚み', sym: 't', unit: 'm', min: 0.005, max: Math.max(0.01, (it.shape === 'box' ? Math.min(labHX(it), it.r) : it.r) * 0.9), step: 0.005 }, it.hollow, v => { it.hollow = v; });
        box.append(h('p', { class: 'note', text: `殻の中に物体を置くと、殻の内側の面に当たります。慣性モーメントは殻として計算（I ＝ ${fmt(labI(it), 3)} kg·m²。同じ質量の中身のつまった物体の ${fmt(labI(it) / (it.shape === 'box' ? it.m * (labHX(it) ** 2 + it.r ** 2) / 3 : 0.4 * it.m * it.r * it.r), 3)} 倍）。` }));
      }
    }
    add({ key: 'q', label: '電荷', sym: 'q', unit: 'μC', min: -1000, max: 1000, step: 1 }, it.q, v => { it.q = v; });
    if (!it.fixed) {
      add({ key: 'vx', label: '初速度の x 成分', sym: 'v_x', unit: 'm/s', min: -10, max: 10, step: 0.1 }, it.vx0, v => { it.vx0 = v; if (!r.playing) it.vx = v; });
      add({ key: 'vy', label: '初速度の y 成分', sym: 'v_y', unit: 'm/s', min: -10, max: 10, step: 0.1 }, it.vy0, v => { it.vy0 = v; if (!r.playing) it.vy = v; });
      add({ key: 'e', label: 'はね返り係数', sym: 'e', min: 0, max: 1, step: 0.05 }, it.e, v => { it.e = v; });
      labFricSliders(r, box, it, '（床・コースとの間）');
      box.append(makeSeg({ key: uid('rigid'), label: '扱い方', options: [{ label: '質点（大きさを考えない）', value: false }, { label: '剛体（回転する）', value: true }] }, !!it.rigid, v => { labPush(r); it.rigid = v; it.w = 0; if (!v && it.shape !== 'box') it.ang = 0; if (v) it.ang0 = it.ang || 0; labInspector(r); }));
      if (it.rigid && it.shape === 'box') add({ key: 'ang0', label: 'はじめの傾き', sym: 'θ', unit: '°', min: -45, max: 45, step: 1 }, Math.round((it.ang0 || 0) / DEG), v => { const da = v * DEG - (it.ang0 || 0); it.ang0 = v * DEG; if (!r.playing && !s.t) { it.ang = it.ang0; it.w = 0; labGroupTurn2(s, it, da); } });
      if (it.rigid) box.append(h('p', { class: 'note', text: it.shape === 'box' ? '剛体の箱は、角で床や斜面に触れ、回転したり倒れたりします（慣性モーメント I = 2mr²/3、r は一辺の半分）。' : '剛体の球は、摩擦があると転がります（中身のつまった球：I = 2mr²/5）。転がるぶん、すべるときより遅くなります。' }));
      else box.append(h('p', { class: 'note', text: '質点は回転しないので、ぶつかった瞬間には面に沿った速さを変えずにはね返ります（摩擦は、面に触れ続けてすべるときにはたらきます）。床で転がったり、ぶつかって回転が変わったりするようすは「剛体」で調べられます。' }));
      chk('軌跡を残す', it.tr, v => { it.tr = v; if (!v) it.trail = []; });
    }
    chk('この物体を固定する', it.fixed, v => { it.fixed = v; it.vx = 0; it.vy = 0; labInspector(r); });
    if (s.links.some(l => labCgEnds(s, l) && labCgEnds(s, l).B === it)) labCgControls(r, box);
    if (it.shape === 'wheel') box.append(h('p', { class: 'note', text: '糸の道具で、端 → この動滑車 → … の順にクリックすると、糸がこの滑車の下を通ります。' }));
  } else if (kind === 'joint') {
    title('ピン（回転軸）');
    const nm = ref => { const o = labPos(s, ref); return ref.kind === 'anchor' ? '空間に固定した点' : o ? ({ ball: '球', box: '物体（箱）', wheel: '動滑車' }[o.shape] || '物体') + `（${fmt(o.m, 3)} kg）` : '？'; };
    const P = labJPoint(s, it);
    box.append(h('p', { class: 'note', text: `${nm(it.a)} と ${nm(it.b)} を、1 点でつないでいます。この点のまわりには自由に回れます（摩擦のない軸）。${P ? `位置 (${fmt(P[0], 2)}, ${fmt(P[1], 2)}) m。` : ''}` }));
    const bx = h('button', { type: 'button', class: 'btn small', text: 'ピンを外す' });
    bx.onclick = () => { labPush(r); labDelete(r, { kind: 'joint', id: it.id }); labInspector(r); };
    box.append(h('div', { class: 'actions' }, bx));
  } else if (kind === 'link') {
    const nv = it.via ? it.via.length : 0, cur = labLinkLen(s, it);
    title({ spring: 'ばね', string: nv ? `糸（滑車 ${nv} 個にかけた糸）` : '糸', rod: '軽い棒' }[it.type]);
    if ((it.type === 'rod' || (it.type === 'string' && !nv)) && !it.cg) {
      const bm = h('button', { type: 'button', class: 'btn small', text: it.type === 'rod' ? '重さのある棒にする' : '重さのある糸（鎖）にする' });
      bm.onclick = () => { labPush(r); const b = it.type === 'rod' ? labRodToBody(s, it, 0.5) : labStringToChain(s, it, 0.2); if (b) labSelect(r, { kind: 'body', id: b.id }); labToast(s, it.type === 'rod' ? '質量 0.5 kg の棒にしました。両端はピンでつながっています（ピンを外すと端が自由になります）' : '質量 0.2 kg の鎖にしました。端の糸を取り除くと、その端が自由になります'); };
      box.append(h('div', { class: 'actions' }, bm));
    }
    add({ key: 'L0', label: it.type === 'spring' ? '自然の長さ' : it.cg ? '長さ（重心を下げたとき）' : '長さ', sym: 'L', unit: 'm', min: labStringMin(s, it), max: Math.max(8, Math.ceil(Math.max(cur, it.L0) * 1.5)), step: 0.05 }, it.cg ? it.Lb : it.L0, v => { it.Lb = v; it.L0 = it.cg && it._up ? Math.max(0.1, v - it.dl) : v; });
    if (it.type !== 'spring') {
      const ends = [labPos(s, it.a), labPos(s, it.b)], fixedEnd = ends.map((E, i) => ([it.a, it.b][i].kind !== 'body' || (E && E.fixed)));
      if (fixedEnd[0] !== fixedEnd[1]) {
        chk('物体の重心の高さを変えられるようにする（ブランコに乗った人など）', !!it.cg, v => { if (v) { it.Lb = it._up ? it.Lb : it.L0; it.cg = true; it.dl = it.dl ?? 0.3; it._up = false; } else { if (it.cg) { labCgSet(s, r.p, it, false); } delete it.cg; } labInspector(r); });
        if (it.cg) {
          add({ key: 'dl', label: '重心を上げる高さ', sym: 'h', unit: 'm', min: 0.02, max: 1, step: 0.01 }, it.dl, v => { const up = it._up; if (up) labCgSet(s, r.p, it, false); it.dl = Math.min(v, it.Lb - 0.1); if (up) labCgSet(s, r.p, it, true); });
          box.append(makeSeg({ key: uid('cgm'), label: '重心の切りかえ方', options: [{ label: 'ボタンで', value: 'manual' }, { label: '振れに合わせて', value: 'swing' }, { label: 'その逆', value: 'rev' }, { label: '一定の周期で', value: 'period' }] }, it.cgm || 'manual', v => { labPush(r); it.cgm = v; it._side = undefined; it._om = undefined; labInspector(r); }));
          if (it.cgm === 'period') {
            add({ key: 'cgT', label: '上げ下げの周期（前半に上げ、後半に下げる）', sym: 'T', unit: 's', min: 0.1, max: 10, step: 0.01 }, it.cgT ?? 2, v => { it.cgT = v; });
            add({ key: 'cgP', label: '時刻 0 での位相', sym: 'φ', unit: '°', min: 0, max: 345, step: 15 }, it.cgP || 0, v => { it.cgP = v; });
            const Lm = it.Lb - it.dl / 2, Tp = TAU * Math.sqrt(Lm / Math.max(0.01, r.p.g || 9.8));
            const bH = h('button', { type: 'button', class: 'btn small', text: `振り子の周期の半分（${fmt(Tp / 2, 3)} s）にする` });
            bH.onclick = () => { labPush(r); it.cgT = +(Tp / 2).toFixed(3); labInspector(r); };
            box.append(h('div', { class: 'actions' }, bH));
          }
          box.append(h('p', { class: 'note', text: { manual: '下のボタン（実験台の左上にもあります）を押した瞬間に、重心が上下します。', swing: '最下点を通るときに重心を上げ、振れの端で下げます（ブランコのこぎ方）。振れがだんだん大きくなります。', rev: '最下点で下げ、端で上げます。振れがだんだん小さくなります。', period: '振れとは関係なく、周期 T で重心を上げ下げします。T を振り子の周期の半分にすると、振れが大きくなっていきます（パラメーター励振）。' }[it.cgm || 'manual'] }));
          labCgControls(r, box);
        }
      }
    }
    if (it.type === 'spring') {
      add({ key: 'k', label: 'ばね定数', sym: 'k', unit: 'N/m', min: 1, max: 500, log: true, step: 1 }, it.k, v => { it.k = v; });
      add({ key: 'c', label: '減衰（摩擦のようにはたらく）', sym: 'c', unit: 'kg/s', min: 0, max: 5, step: 0.05 }, it.c, v => { it.c = v; });
    }
    const bLen = h('button', { type: 'button', class: 'btn small', text: it.type === 'spring' ? 'いまの長さを自然の長さにする' : 'いまの長さにする（ぴんと張る）' });
    bLen.onclick = () => { labPush(r); it.L0 = Math.max(0.1, +labLinkLen(s, it).toFixed(3)); labInspector(r); };
    box.append(h('div', { class: 'actions' }, bLen));
    if (it.type === 'string') box.append(h('p', { class: 'note', text: '糸はのび縮みせず、たるむことはあっても長さ L より長くはなりません。滑車は軽く、なめらかに回るものとします。' }));
  } else if (kind === 'pulley') {
    title('定滑車');
    add({ key: 'pr', label: '半径', sym: 'r', unit: 'm', min: 0.1, max: 0.6, step: 0.01 }, it.r, v => { it.r = v; });
    box.append(makeSeg({ key: uid('mount'), label: '支えの向き', options: [{ label: '上', value: 'up' }, { label: '下', value: 'down' }, { label: '左', value: 'left' }, { label: '右', value: 'right' }] }, it.mount, v => { labPush(r); it.mount = v; }));
    box.append(h('p', { class: 'note', text: '糸の道具で「端 → この滑車 → もう一方の端」の順にクリックすると、糸をかけられます。ドラッグで動かせます。' }));
  } else if (kind === 'seg') {
    title(it.belt !== undefined ? 'ベルトコンベア' : '直線のコース（床・斜面）');
    if (it.belt !== undefined) add({ key: 'belt', label: 'ベルトの速さ（負なら逆向き）', sym: 'u', unit: 'm/s', min: -5, max: 5, step: 0.1 }, it.belt, v => { it.belt = v; });
    labFricSliders(r, box, it, '');
    add({ key: 'th', label: '傾きの角（まん中を中心に回す）', sym: 'θ', unit: '°', min: 0, max: 90, step: 1 }, +labSegAngle(it).toFixed(1), v => { labSegRotate(s, it, v); });
    box.append(h('p', { class: 'note', text: '端の丸をドラッグしても、傾きや長さを変えられます。上にのっている物体は、いっしょに回ります。' }));
    add({ key: 'sig', label: '一様に帯電させる（面密度：1 m² あたりの電気量。0 で帯電なし）', sym: 'σ', unit: 'μC/m²', min: -100, max: 100, step: 0.5 }, it.sig || 0, v => { it.sig = v || undefined; });
    if (it.sig) box.append(h('p', { class: 'note', text: 'この線は、紙面に垂直な方向に十分長い板の断面です。板の面に電荷が一様に分布しているとします。＋と−の板を平行に置くと、板の幅にくらべて間が狭いほど、間の電場は一様（σ/ε0）に、外の電場は 0 に近づきます（平行板コンデンサー）。' }));
  } else if (kind === 'curve') {
    title(it.mvM ? '動く台（曲線の面）' : '曲線のコース');
    chk('動く台にする（床の上を水平になめらかに動く。面との摩擦はなし）', !!it.mvM, v => { if (v) { it.mvM = it.mvM || 2; it.mvV0 = 0; it.mvV = 0; it.mvX = 0; } else { delete it.mvM; delete it.mvV; delete it.mvV0; it.mvX = 0; } labInspector(r); });
    if (it.mvM) {
      add({ key: 'mvM', label: '台の質量', sym: 'M', unit: 'kg', min: 0.01, max: 100, log: true, step: 0.01 }, it.mvM, v => { it.mvM = v; });
      add({ key: 'mvV0', label: '台の初速度（右向きが正）', sym: 'V', unit: 'm/s', min: -5, max: 5, step: 0.1 }, it.mvV0 || 0, v => { it.mvV0 = v; if (!r.playing && !s.t) it.mvV = v; });
      chk('上下にも動く（重力で落ち、床で止まる）', !!it.mvFall, v => { it.mvFall = v; it.mvVy = 0; if (!v) { delete it.mvRot; it.mvAng = 0; it.mvW = 0; it._rb = null; } labInspector(r); });
      chk('回転もする（剛体として転がる・倒れる。床やコースとの摩擦あり）', !!it.mvRot, v => { if (v) { it.mvRot = true; it.mvFall = true; } else delete it.mvRot; it.mvAng = 0; it.mvW = 0; it._rb = null; it._prx = null; labInspector(r); });
      if (cartRot(it)) {
        add({ key: 'mvMu', label: '台と床・コースの摩擦係数', sym: 'μ', unit: '', min: 0, max: 1, step: 0.05 }, it.mvMu ?? 0.4, v => { it.mvMu = v; });
        add({ key: 'mvE', label: '台がぶつかるときのはね返り係数', sym: 'e', unit: '', min: 0, max: 1, step: 0.05 }, it.mvE ?? 0.3, v => { it.mvE = v; });
        add({ key: 'mvW0', label: '台のはじめの角速度（反時計回りが正）', sym: 'ω_0', unit: 'rad/s', min: -20, max: 20, step: 0.1 }, it.mvW0 || 0, v => { it.mvW0 = v; if (!r.playing && !s.t) it.mvW = v; });
        box.append(h('p', { class: 'note', text: `台の形（曲線と底）を一様な板と考えて、重心（黒い点）と慣性モーメント I ＝ ${fmt(cartRB(it).I, 3)} kg·m² を求めています。台どうしも、形どおりにぶつかります。` }));
      }
      if (!it.mvFall) chk('タイヤをかく（見た目だけ。動き方は同じ）', !it.noWheels, v => { if (v) delete it.noWheels; else it.noWheels = true; });
    } else labFricSliders(r, box, it, '');
    box.append(h('p', { class: 'note', text: '白い丸をドラッグすると形を変えられます。線の部分をドラッグすると、コース全体が動きます。' }));
    const bSm = h('button', { type: 'button', class: 'btn small', text: 'なめらかにする' });
    bSm.onclick = () => { labPush(r); const P = it.pts; it.pts = P.map((q, i) => (i === 0 || i === P.length - 1 ? q : [(P[i - 1][0] + 2 * q[0] + P[i + 1][0]) / 4, (P[i - 1][1] + 2 * q[1] + P[i + 1][1]) / 4])); };
    const bFl = h('button', { type: 'button', class: 'btn small', text: '左右を反転' });
    bFl.onclick = () => { labPush(r); const xs = it.pts.map(q => q[0]), cx = (Math.min(...xs) + Math.max(...xs)) / 2; it.pts = it.pts.map(([x, y]) => [2 * cx - x, y]).reverse(); };
    box.append(h('div', { class: 'actions' }, bSm, bFl));
    /* 伸び縮み：形の中心（左右）と、いちばん下（上下）を基準に、10 % ずつ */
    const scl = (fx, fy) => () => { labPush(r); const xs = it.pts.map(q => q[0]), ys = it.pts.map(q => q[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = Math.min(...ys); it.pts = it.pts.map(([x, y]) => [+(cx + (x - cx) * fx).toFixed(4), +(cy + (y - cy) * fy).toFixed(4)]); };
    const mk = (t, fx, fy) => { const b = h('button', { type: 'button', class: 'btn small', text: t }); b.onclick = scl(fx, fy); return b; };
    box.append(h('p', { class: 'note', text: '大きさ（10 % ずつ。左右はまん中、上下はいちばん下を基準にします）' }), h('div', { class: 'actions' }, mk('大きく', 1.1, 1.1), mk('小さく', 1 / 1.1, 1 / 1.1), mk('横に伸ばす', 1.1, 1), mk('横に縮める', 1 / 1.1, 1), mk('高くする', 1, 1.1), mk('低くする', 1, 1 / 1.1)));
  } else if (kind === 'rail') {
    title('導体棒とレール');
    chk('名前のタグを出す', !it.notag, v => { it.notag = v ? undefined : true; });
    add({ key: 'ang', label: 'レールの傾き', sym: 'θ', unit: '°', min: 0, max: 90, step: 1 }, it.ang, v => { it.ang = v; });
    add({ key: 'w', label: '導体棒の長さ（レールの間隔）', sym: 'l', unit: 'm', min: 0.3, max: 2, step: 0.05 }, it.w, v => { it.w = v; });
    add({ key: 'R', label: '抵抗', sym: 'R', unit: 'Ω', min: 0.1, max: 20, step: 0.1 }, it.R, v => { it.R = v; });
    add({ key: 'm', label: '導体棒の質量', sym: 'm', unit: 'kg', min: 0.01, max: 1, step: 0.01 }, it.m, v => { it.m = v; });
    add({ key: 'len', label: 'レールの長さ', sym: 'L', unit: 'm', min: 1, max: 6, step: 0.1 }, it.len, v => { it.len = v; it.s = Math.min(it.s, v - 0.1); it.s0 = Math.min(it.s0, v - 0.1); });
    box.append(h('p', { class: 'note', text: '導体棒はドラッグで上下できます。磁場の強さは「環境」で変えます。' }));
  } else if (kind === 'tank') {
    title('水槽');
    chk('名前のタグを出す', !it.notag, v => { it.notag = v ? undefined : true; });
    add({ key: 'tw', label: '幅', sym: 'w', unit: 'm', min: 0.6, max: 6, step: 0.1 }, it.w, v => { it.w = v; it.x = Math.min(it.x, LAB_W + 0.2 - v); });
    add({ key: 'th', label: '高さ', sym: 'h', unit: 'm', min: 0.4, max: 4, step: 0.1 }, it.h, v => { it.h = v; it.lvl = Math.min(it.lvl, v); it.lvl0 = Math.min(it.lvl0, v); });
    add({ key: 'lvl', label: 'はじめの水の深さ', sym: 'h_0', unit: 'm', min: 0, max: 4, step: 0.05 }, it.lvl0, v => { it.lvl0 = Math.min(v, it.h); if (!r.playing) it.lvl = it.lvl0; });
    add({ key: 'rho', label: '液体の密度（水 1000・海水 1030・油 900）', sym: 'ρ', unit: 'kg/m³', min: 100, max: 3000, step: 10 }, it.rho, v => { it.rho = v; });
    add({ key: 'cd', label: '水の抵抗の強さ', sym: 'C', min: 0, max: 2, step: 0.05 }, it.cd, v => { it.cd = v; });
    add({ key: 'hole', label: '側面の下の穴の面積（0 で穴なし）', sym: 'a', unit: 'cm²', min: 0, max: 200, step: 5 }, it.hole, v => { it.hole = v; });
    box.append(h('p', { class: 'note', text: r.p.liq === 'simple'
      ? '「簡単な式」：水面は平らで、物体は押しのけた液体の重さに等しい浮力 ρVg を受けます（球は球、箱は立方体として体積 V を考えます）。穴からは v = √(2gh) の速さで水が出ます。水槽の奥行きは 0.3 m です。'
      : '「粒子の流れ」：水を小さな粒子の集まりとして、圧力と粘性で動かします。波が立ち、穴からは水が勢いよく流れ出ます。物体は、まわりの水面の高さから求めた浮力 ρVg と、まわりの水との速さの差による力を受けます。粒子より小さい穴は、粒子が通れる大きさ（約 10 cm の高さ）まで広げて計算します。水槽の奥行きは 0.3 m です。' }));
  } else if (kind === 'gate') {
    title(`光電門 ${it.nm}`);
    chk('名前のタグを出す', !it.notag, v => { it.notag = v ? undefined : true; });
    add({ key: 'gL', label: '光の線の長さ', sym: 'L', unit: 'm', min: 0.1, max: 3, step: 0.05 }, it.L, v => { it.L = v; });
    add({ key: 'gang', label: '光の線の向き（右向きから反時計回り。90° で縦）', unit: '°', min: 0, max: 175, step: 5 }, it.ang, v => { it.ang = v; });
    box.append(makeSeg({ key: uid('gstop'), label: '物体が通ったら', options: [{ label: '止めない', value: '' }, { label: '一時停止', value: 'out' }] }, it.stop || '', v => { labPush(r); it.stop = v || undefined; }));
    box.append(h('p', { class: 'note', text: '光の線を物体がさえぎり始めた時刻と、さえぎっていた時間（遮光時間）を記録します。物体の幅と遮光時間から速さを、2 つの光電門を通った時刻の差から平均の速さや加速度を求められます。ドラッグで動かせます。' }));
    const ev = it.ev || [];
    if (ev.length) {
      const tb = h('table', { class: 'data' }, h('thead', {}, h('tr', {}, h('th', { text: '#' }), h('th', { html: 'さえぎり始めた時刻<br><i>t</i><span class="unit">〔s〕</span>' }), h('th', { html: '遮光時間<br>Δ<i>t</i><span class="unit">〔s〕</span>' }), h('th', { text: '物体' }))));
      const body = h('tbody');
      ev.slice(-12).forEach((e, k) => body.append(h('tr', {}, h('td', { text: String(ev.length - Math.min(12, ev.length) + k + 1) }), h('td', { text: fmtFix(e.t0, 4) }), h('td', { text: e.t1 === null ? '（通過中）' : fmtFix(e.t1 - e.t0, 4) }), h('td', { text: labGateBodyName(s, e.id) }))));
      tb.append(body); box.append(h('div', { class: 'tbl-wrap' }, tb));
      const clr = h('button', { type: 'button', class: 'btn small quiet', text: '記録を消す' }); clr.onclick = () => { it.ev = []; labInspector(r); };
      box.append(h('div', { class: 'actions' }, clr));
    } else box.append(h('p', { class: 'note', text: 'まだ記録はありません。再生して物体を通すと、ここに表がたまります。' }));
  } else if (kind === 'faucet') {
    title('蛇口');
    chk('名前のタグを出す', !it.notag, v => { it.notag = v ? undefined : true; });
    add({ key: 'rate', label: '流量（1 秒あたりに出る水）', sym: 'Q', unit: 'L/s', min: 0, max: 100, step: 1 }, it.rate, v => { it.rate = v; });
    chk('水を出す', it.on, v => { it.on = v; });
    box.append(h('p', { class: 'note', text: '水は放物運動をして落ち、水槽に入ると水が増えます。物体に当たると、水の運動量の分だけ押します。ドラッグで動かせます。' }));
  } else if (kind === 'zone') {
    title('電場・磁場の領域');
    chk('名前のタグを出す', !it.notag, v => { it.notag = v ? undefined : true; });
    add({ key: 'zE', label: '電場の強さ（0 で電場なし）', sym: 'E', unit: 'V/m', min: 0, max: 1000, step: 0.5 }, it.E, v => { it.E = v; });
    add({ key: 'zang', label: '電場の向き（右向きから反時計回り）', unit: '°', min: 0, max: 345, step: 15 }, it.ang, v => { it.ang = v; });
    add({ key: 'zf', label: '電場の周波数（0 で一定の電場）', sym: 'f', unit: 'Hz', min: 0, max: 5, step: 0.001 }, it.f, v => { it.f = v; });
    if (it.f) add({ key: 'zph', label: '時刻 0 での位相', sym: 'φ', unit: '°', min: 0, max: 345, step: 15 }, it.ph || 0, v => { it.ph = v; });
    add({ key: 'zB', label: '磁場（紙面の裏→表が正、0 で磁場なし）', sym: 'B', unit: 'T', min: -5, max: 5, step: 0.05 }, it.B, v => { it.B = v; });
    const ch = s.bodies.find(b => b.q && !b.fixed), Bres = (it.B || r.p.Bz || (s.zones || []).map(z => z.B).find(Boolean) || 0);
    if (ch && Bres) {
      const bRes = h('button', { type: 'button', class: 'btn small', text: '周波数を、球が磁場の中を回る周波数 qB/(2πm) にする' });
      bRes.onclick = () => { labPush(r); it.f = +Math.abs(ch.q * 1e-6 * Bres / (TAU * ch.m)).toFixed(4); labInspector(r); };
      box.append(h('div', { class: 'actions' }, bRes));
    }
    box.append(h('p', { class: 'note', text: '長方形の中だけに電場・磁場がはたらきます（環境の一様な場に足し合わされます）。電場は E cos(2πft + φ) で向きが入れかわる交流にできます。枠をドラッグすると動き、選んだときに出る右下の四角で大きさを変えられます。' }));
  } else if (kind === 'anchor') {
    title('固定点');
    box.append(h('p', { class: 'note', text: 'ばね・糸・棒の端をつなぐ点です。ドラッグで動かせます。' }));
  }
  const del = h('button', { type: 'button', class: 'btn small danger', text: 'この部品を取り除く' });
  del.onclick = () => { labPush(r); labDelete(r, s.sel); labSelect(r, null); };
  box.append(h('div', { class: 'actions', style: { marginTop: '8px' } }, del));
}
function labSelName(s) {
  const it = labGet(s, s.sel); if (!it) return '—';
  return { body: it.soft ? '柔らかい物体' : it.fixed ? '固定した物体' : { ball: '球', box: '物体', wheel: '動滑車' }[it.shape] || '球', rail: '導体棒', tank: '水槽', faucet: '蛇口', gate: `光電門 ${it.nm}`, zone: '電場・磁場の領域', link: { spring: 'ばね', string: '糸', rod: '棒' }[it.type], seg: '直線', curve: '曲線', anchor: '固定点', pulley: '定滑車' }[s.sel.kind] || '';
}
function labSelVal(s, k, p) {
  const it = labGet(s, s.sel); if (!it) return NaN;
  if (s.sel.kind === 'body') {
    if (k === 'x') return it.x; if (k === 'y') return it.y; if (k === 'v') return Math.hypot(labVx(it), labVy(it));
    if (k === 'vx') return labVx(it); if (k === 'vy') return labVy(it);
    if (k === 'a' && p) { if (it.fixed) return 0; const n = labSum(labForceList(s, p, it)); return Math.hypot(n.fx, n.fy) / it.m; }
    return NaN;
  }
  if (s.sel.kind === 'link' && k === 'T') return it.type === 'spring' ? NaN : (it.T || 0);
  if (s.sel.kind === 'rail') { const th = it.ang * DEG; return k === 'x' ? it.x + it.s * Math.cos(th) : k === 'y' ? it.y + it.s * Math.sin(th) : k === 'v' ? Math.abs(it.u) : NaN; }
  return NaN;
}
/* 力の値の、計算の端数（場面の重さの 10⁻⁹ 倍より小さい値。止まった物体の摩擦力 1.5×10⁻¹⁴ N など）は 0 と表示する */
function labTiny(s, p, v) { let W = 0; for (const b of s.bodies) if (!b.fixed) W += b.m || 0; return Math.abs(v) < 1e-9 * Math.max(1e-6, W * Math.max(1, p.g || 0)) ? 0 : v; }
function labReadouts(s, p) {
  const E = labEnergy(s, p), ED = labEDig(s, p);
  const out = [];
  const it = labGet(s, s.sel);
  if (it && s.sel.kind === 'body') {
    const n = it.fixed ? { fx: 0, fy: 0 } : labSum(labForceList(s, p, it)), v = Math.hypot(labVx(it), labVy(it));
    /* 面の上で止まっているとき（静止摩擦でつりあっているとき）に残る、計算の小さなずれは 0 と表示する */
    let F = Math.hypot(n.fx, n.fy); if (v < 0.01 && Math.hypot(it.FNx || 0, it.FNy || 0) > 0 && F < 0.02 * it.m * (p.g || 0)) F = 0;
    out.push({ label: '位置', text: `(${fmtFix(it.x, 2)}, ${fmtFix(it.y, 2)}) m` }, { label: '速さ', sym: 'v', v, unit: 'm/s', digits: 2 },
      { label: '加速度の大きさ', sym: 'a', v: F / it.m, unit: 'm/s²', sig: 3 },
      { label: '合力の大きさ', sym: 'F', v: F, unit: 'N', sig: 3 }, { label: '運動エネルギー', sym: 'K', v: it.fixed ? 0 : labKE(it), unit: 'J', digits: ED });
    if (!it.fixed && it.Qb > 0) out.push({ label: '物体が受け取った熱（はじめから）', sym: 'Q', v: it.Qb, unit: 'J', digits: ED }, { label: '物体の温度の上がり（はじめから）', sym: 'ΔT', v: labDT(it), unit: 'K', sig: 3 });
    if (p.ra > 0 && !it.fixed) { const ux = v > 1e-9 ? labVx(it) / v : 1, uy = v > 1e-9 ? labVy(it) / v : 0; out.push({ label: '動く向きから見た断面積', sym: 'A', v: labArea(it, ux, uy), unit: 'm²', sig: 3 }); }
    if (p.floor || p.walls || s.segs.length || s.curves.length) out.push({ label: '垂直抗力', sym: 'N', v: labTiny(s, p, Math.hypot(it.FNx, it.FNy)), unit: 'N', sig: 3 }, { label: '摩擦力', v: labTiny(s, p, Math.hypot(it.FFx, it.FFy)), unit: 'N', sig: 3 });
        /* 面にふれているとき、物体と面の組み合わせで実際に使われている摩擦係数 */
        if (it._muNow && labTiny(s, p, Math.hypot(it.FNx, it.FNy)) > 0) out.push({ label: 'いま使われている静止摩擦係数（物体と面の組み合わせ）', sym: 'μ', v: it._muNow.s, digits: 3 }, { label: 'いま使われている動摩擦係数', sym: "μ'", v: it._muNow.k, digits: 3 });
    if (s.tanks.length) { const wt = labWater(s, p, it); out.push({ label: '物体の密度', sym: 'ρ', v: it.m / labVol(it), unit: 'kg/m³', sig: 3 }, { label: '浮力', v: wt ? wt.by : 0, unit: 'N', sig: 3 }); }
    if (it.q && p.Bz) out.push({ label: 'ローレンツ力の大きさ', v: Math.abs(it.q * 1e-6 * Math.hypot(it.vx, it.vy) * p.Bz), unit: 'N', sig: 3 });
  } else if (it && s.sel.kind === 'rail') {
    out.push({ label: '導体棒の速さ', sym: 'v', v: Math.abs(it.u), unit: 'm/s', digits: 3 }, { label: '誘導起電力', sym: 'V', v: Math.abs(it.emf), unit: 'V', sig: 3 },
      { label: '誘導電流', sym: 'I', v: Math.abs(it.I), unit: 'A', sig: 3 }, { label: '磁場から受ける力', sym: 'F', v: Math.abs(p.Bz * it.I * it.w), unit: 'N', sig: 3 });
  } else if (it && s.sel.kind === 'tank') {
    const dpt = labDepth(it);
    out.push({ label: '水の深さ', sym: 'h', v: dpt, unit: 'm', digits: 3 }, { label: '水の体積', v: (p.liq === 'simple' ? it.lvl : dpt) * it.w * LAB_TANK_DZ * 1000, unit: 'L', sig: 3 },
      { label: '底での水圧（大気圧を除く）', sym: 'p', v: it.rho * p.g * dpt / 1000, unit: 'kPa', sig: 3 });
    if (it.hole > 0) out.push({ label: '穴から出る水の速さ', sym: 'v', v: it._vout || 0, unit: 'm/s', digits: 2 }, { label: '穴から出る流量', v: (it._qout || 0) * 1000, unit: 'L/s', sig: 3 });
  } else if (it && s.sel.kind === 'curve' && it.mvM) {
    out.push({ label: '台の速度（右向きが正）', sym: 'V', v: it.mvV || 0, unit: 'm/s', digits: 3 });
    if (it.mvFall) out.push({ label: '台の速度（上向きが正）', sym: 'V_y', v: it.mvVy || 0, unit: 'm/s', digits: 3 });
    if (cartRot(it)) out.push({ label: '台の角速度（反時計回りが正）', sym: 'ω', v: it.mvW || 0, unit: 'rad/s', digits: 3 }, { label: '台の傾き', v: ((it.mvAng || 0) / DEG), unit: '°', digits: 1 }, { label: '回転の運動エネルギー ½Iω²', v: 0.5 * cartRB(it).I * (it.mvW || 0) ** 2, unit: 'J', digits: ED });
    out.push({ label: '台の運動エネルギー', v: cartKE(it), unit: 'J', digits: ED });
    const c = labCOM(s); if (c) out.push({ label: '全体の重心の速度（水平）', sym: 'V_G', v: c.vx, unit: 'm/s', digits: 3 });
  } else if (it && s.sel.kind === 'zone') {
    out.push({ label: 'いまの電場', sym: 'E', v: labZoneE(it, s.t || 0), unit: 'V/m', sig: 3 });
    if (it.f) out.push({ label: '電場の周期', sym: 'T', v: 1 / it.f, unit: 's', sig: 4 });
    out.push({ label: '電場がした仕事の合計', v: s.wzone || 0, unit: 'J', digits: ED });
  } else if (it && s.sel.kind === 'faucet') {
    out.push({ label: '流量', sym: 'Q', v: it.on ? it.rate : 0, unit: 'L/s', sig: 3 });
  } else if (it && s.sel.kind === 'link' && it.type === 'spring') {
    const A = labPos(s, it.a), B = labPos(s, it.b);
    if (A && B) { const d = Math.hypot(B.x - A.x, B.y - A.y); out.push({ label: 'ばねの伸び', sym: 'x', v: d - it.L0, unit: 'm', digits: 3 }, { label: '弾性力の大きさ', sym: 'F', v: Math.abs(it.k * (d - it.L0)), unit: 'N', sig: 3 }); }
  } else if (it && s.sel.kind === 'seg' && it.sig) {
    out.push({ label: '面密度', sym: 'σ', v: it.sig, unit: 'μC/m²', sig: 3 }, { label: '奥行き 1 m あたりの電気量', sym: 'Q', v: it.sig * Math.hypot(it.x2 - it.x1, it.y2 - it.y1), unit: 'μC', sig: 3 }, { label: '理想的なコンデンサーの間の電場 σ/ε0', sym: 'E', v: Math.abs(it.sig) * 1e-6 / EPS0 / 1e3, unit: 'kV/m', sig: 3 });
  } else if (it && s.sel.kind === 'seg') {
    const th = labSegAngle(it);
    out.push({ label: '傾きの角', sym: 'θ', v: th, unit: '°', digits: 1 }, { label: 'tan θ（すべり出す μ の目安）', v: Math.tan(th * DEG), digits: 3 }, { label: '長さ', v: Math.hypot(it.x2 - it.x1, it.y2 - it.y1), unit: 'm', digits: 2 });
  } else if (it && s.sel.kind === 'link') {
    out.push({ label: it.type === 'rod' ? '棒が引く力（負なら押す力）' : '糸の張力', sym: 'T', v: labTiny(s, p, it.T || 0), unit: 'N', sig: 3 }, { label: 'いまの長さ', sym: 'L', v: labLinkLen(s, it), unit: 'm', digits: 3 });
  } else if (it && s.sel.kind === 'pulley') {
    let T = 0, Fx = 0, Fy = 0;
    for (const l of s.links) {
      const i = l.via ? l.via.findIndex(v => v.kind === 'pulley' && v.id === it.id) : -1; if (i < 0) continue;
      const P = labStringPath(s, l); if (!P) continue;
      const a = P.S[i], b = P.S[i + 1]; T = Math.max(T, l.T || 0);
      Fx += (l.T || 0) * (b.tx - a.tx); Fy += (l.T || 0) * (b.ty - a.ty);
    }
    out.push({ label: '糸の張力', sym: 'T', v: labTiny(s, p, T), unit: 'N', sig: 3 }, { label: '糸が滑車を引く力', v: labTiny(s, p, Math.hypot(Fx, Fy)), unit: 'N', sig: 3 });
  }
  if (p.com) { const c = labCOM(s); if (c) out.push({ label: '運動量の合計', text: `(${fmt(c.px, 3)}, ${fmt(c.py, 3)}) kg·m/s` }, { label: '重心の速さ', v: Math.hypot(c.vx, c.vy), unit: 'm/s', sig: 3 }); }
  if (s.segs.some(sg => sg.belt)) out.push({ label: 'ベルトがした仕事', sym: 'W', v: s.wbelt || 0, unit: 'J', digits: ED });
  out.push({ label: '運動エネルギーの合計', v: E.K, unit: 'J', digits: ED }, { label: '熱になったエネルギー', v: E.Q, unit: 'J', digits: ED }, { label: '全エネルギー', v: E.tot, unit: 'J', digits: ED });
  /* 光電門：最後に通った物体の遮光時間と、さえぎり始めた時刻 */
  for (const q of s.gates || []) {
    const e = [...(q.ev || [])].reverse().find(x => x.t1 !== null);
    out.push({ label: `光電門 ${q.nm} の遮光時間`, sym: 'Δt', v: e ? e.t1 - e.t0 : NaN, unit: 's', digits: 4 }, { label: `光電門 ${q.nm} をさえぎり始めた時刻`, sym: 't', v: e ? e.t0 : NaN, unit: 's', digits: 4 });
  }
  return out;
}
function labSeries(s) {
  return [
    { key: 'x', label: '選んだ部品の x', sym: 'x', unit: 'm', get: q => labSelVal(q, 'x') },
    { key: 'y', label: '選んだ部品の y', sym: 'y', unit: 'm', get: q => labSelVal(q, 'y') },
    { key: 'v', label: '選んだ部品の速さ', sym: 'v', unit: 'm/s', color: 'q-vel', get: q => labSelVal(q, 'v') },
    { key: 'vx', label: '選んだ部品の速度の x 成分', sym: 'v_x', unit: 'm/s', color: 'q-vel', get: q => labSelVal(q, 'vx') },
    { key: 'vy', label: '選んだ部品の速度の y 成分', sym: 'v_y', unit: 'm/s', color: 'q-vel', get: q => labSelVal(q, 'vy') },
    { key: 'a', label: '選んだ部品の加速度の大きさ', sym: 'a', unit: 'm/s²', color: 'q-acc', get: (q, p) => labSelVal(q, 'a', p) },
    { key: 'T', label: '選んだ糸・棒の張力', sym: 'T', unit: 'N', color: 'q-mom', get: q => labSelVal(q, 'T') },
    { key: 'h', label: '水槽の水の深さ', sym: 'h', unit: 'm', color: 'q-vel', get: q => { const t = q.sel && q.sel.kind === 'tank' ? labGet(q, q.sel) : (q.tanks || [])[0]; return t ? labDepth(t) : NaN; } },
    { key: 'K1', label: '選んだ物体の運動エネルギー', sym: 'K', unit: 'J', color: 'q-vel', get: q => { const b = q.sel && q.sel.kind === 'body' ? labGet(q, q.sel) : null; return b ? labKE(b) : NaN; } },
    { key: 'U1', label: '選んだ物体の重力による位置エネルギー（床が 0）', sym: 'U', unit: 'J', color: 'q-pot', get: (q, p) => { const b = q.sel && q.sel.kind === 'body' ? labGet(q, q.sel) : null; return b && !b.fixed ? b.m * p.g * b.y : NaN; } },
    { key: 'dT', label: '選んだ物体の温度の上がり', sym: 'ΔT', unit: 'K', color: 'q-heat', get: q => { const b = q.sel && q.sel.kind === 'body' ? labGet(q, q.sel) : null; return b && !b.fixed ? labDT(b) : NaN; } },
    { key: 'px', label: '運動量の合計（x 成分）', sym: 'p_x', unit: 'kg·m/s', color: 'q-mom', get: q => labMomentum(q).px },
    { key: 'K', label: '運動エネルギーの合計', sym: 'K', unit: 'J', color: 'q-vel', get: (q, p) => labEnergy(q, p).K },
    { key: 'Q', label: '熱になったエネルギー', sym: 'Q', unit: 'J', color: 'q-heat', get: (q, p) => labEnergy(q, p).Q },
    { key: 'E', label: '全エネルギー', sym: 'E', unit: 'J', get: (q, p) => labEnergy(q, p).tot },
  ];
}

