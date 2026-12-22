/* ================= 選ぶ・置く・動かす ================= */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function setRay(e) { const r = renderer.domElement.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera); }
function planeZ(z) { const pl = new THREE.Plane(new THREE.Vector3(0, 0, 1), -z), out = new THREE.Vector3(); return ray.ray.intersectPlane(pl, out) ? out : null; }
function planeY(y) { const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), out = new THREE.Vector3(); return ray.ray.intersectPlane(pl, out) ? out : null; }
const PRI = { body: 0, anchor: 0, pulley: 1, link: 2, rail: 2, faucet: 2, gate: 2, seg: 3, curve: 3, fsurf: 3, tank: 4, zone: 6 };
function pick(e, kinds) {
  setRay(e);
  const hits = ray.intersectObjects(world3.children, true);
  let best = null;
  for (const hh of hits) {
    const ref = hh.object.userData.ref; if (!ref) continue;
    if (kinds && !kinds.includes(ref.kind)) continue;
    if (!hh.object.visible) continue;
    if (hh.object.isLineSegments || hh.object.isLine) continue;
    const handle = ref.end || ref.cp !== undefined ? -1 : 0;
    const sc = (handle ? -1 : PRI[ref.kind] ?? 5) * 1000 + hh.distance;
    if (!best || sc < best.sc) best = { sc, ref: Object.assign({}, ref), point: hh.point };
  }
  /* 中空の物体ごしに見える、中の物体を優先する */
  if (best && best.ref.kind === 'body') {
    const H = labGet(R.s, best.ref);
    if (H && labHollowT(H)) for (const hh of hits) { const rf = hh.object.userData.ref; if (!rf || !hh.object.visible || hh.object.isLine || hh.object.isLineSegments || rf.kind !== 'body' || rf.id === H.id || (kinds && !kinds.includes('body'))) continue; const X = labGet(R.s, rf); if (X && labInHollow(H, X)) { best = { sc: 0, ref: Object.assign({}, rf), point: hh.point }; break; } }
  }
  const r0 = best ? Object.assign(best.ref, { point: best.point }) : null;
  if (r0 && (ENDK.includes(r0.kind) || r0.end || r0.cp !== undefined)) return r0;
  /* 光線が小さな球に当たらなくても、画面の上で近ければその部品を選ぶ */
  const ks = (kinds || ENDK).filter(k => ENDK.includes(k));
  const sp = ks.length ? snapPick(e, ks) : null;
  return sp || r0;
}
const LINKT = ['string', 'spring', 'rod'], ENDK = ['body', 'anchor', 'pulley'];
const _pv = new THREE.Vector3(), _pr = new THREE.Vector3();
function snapPick(e, kinds) {
  const rc = renderer.domElement.getBoundingClientRect(), mx = e.clientX - rc.left, my = e.clientY - rc.top;
  _pr.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
  const scr = (x, y, z) => { _pv.set(x, y, z).project(camera); return _pv.z > 1 ? null : [(_pv.x + 1) / 2 * rc.width, (1 - _pv.y) / 2 * rc.height]; };
  let best = null;
  const test = (kind, o, rad) => {
    const c = scr(o.x, o.y, o.z || 0); if (!c) return;
    const q = scr(o.x + _pr.x * rad, o.y + _pr.y * rad, (o.z || 0) + _pr.z * rad), pr = q ? Math.hypot(q[0] - c[0], q[1] - c[1]) : 0;
    const d = Math.hypot(c[0] - mx, c[1] - my), lim = LINKT.includes(R.tool) ? Math.max(60, pr + 40) : Math.max(24, pr + 14);
    if (d <= lim && (!best || d - pr < best.d)) best = { d: d - pr, kind, id: o.id, point: new THREE.Vector3(o.x, o.y, o.z || 0) };
  };
  if (kinds.includes('body')) for (const b of R.s.bodies) test('body', b, b.shape === 'box' ? labHM(b) : b.r);
  if (kinds.includes('anchor')) for (const a of R.s.anchors) test('anchor', a, 0.08);
  if (kinds.includes('pulley')) for (const q of R.s.pulleys) test('pulley', q, q.r || 0.25);
  return best ? { kind: best.kind, id: best.id, point: best.point } : null;
}
/* つなぐ途中のもう一方の端は、つなぎ始めた部品と同じ奥行きの面の上に置く */
function pendPt(e) { const A = R.pend && labPos(R.s, R.pend); setRay(e); const zz = A ? A.z : R.workZ; const q = planeZ(zz); return q ? { x: q.x, y: q.y, z: zz } : null; }
function hoverUpdate(e) {
  const hit = pick(e);
  R.hover = hit && hit.kind !== 'floor' ? hit : null;
  if (R.pend) { const o = R.hover && ENDK.includes(R.hover.kind) && !labSame(R.hover, R.pend) ? labPos(R.s, R.hover) : null; R.hoverPt = o ? { x: o.x, y: o.y, z: o.z } : pendPt(e); }
  return hit;
}
function workPt(e) { setRay(e); const q = planeZ(R.workZ); return q ? { x: q.x, y: q.y, z: R.workZ } : null; }
let pdown = null;
renderer.domElement.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  const claimed = onDown(e);
  if (claimed) { e.stopImmediatePropagation(); e.preventDefault(); orbit.enabled = false; renderer.domElement.setPointerCapture(e.pointerId); pdown = e.pointerId; }
}, { capture: true });
renderer.domElement.addEventListener('pointermove', e => {
  if (R.drag) { onMove(e); return; }
  if (e.buttons) return;
  /* 何もしていないとき：カーソル・取り除く物の強調・糸の行き先 */
  const now = performance.now(); if (now - (R._hvT || 0) < 40) return; R._hvT = now;
  gzHover = -1;
  if (R.tool === 'select' && R.sel && (() => { const hp = pick(e); return !(hp && (hp.cp !== undefined || hp.end)); })()) { const rk = rgHit(e); if (rk) { gzHover = rk; renderer.domElement.style.cursor = 'grab'; R.hover = null; return; } const ax = gzHit(e); gzHover = ax; if (ax >= 0) { renderer.domElement.style.cursor = 'move'; R.hover = null; return; } }
  const hit = hoverUpdate(e);
  if (LINKT.includes(R.tool)) { renderer.domElement.style.cursor = hit && ENDK.includes(hit.kind) ? 'pointer' : 'crosshair'; return; }
  renderer.domElement.style.cursor = R.tool === 'select' ? (hit ? (hit.end || hit.cp !== undefined ? 'move' : 'grab') : '') : R.tool === 'del' ? (hit ? 'pointer' : '') : 'crosshair';
});
const endDrag = e => { if (pdown === null) return; onUp(e); pdown = null; orbit.enabled = true; try { renderer.domElement.releasePointerCapture(e.pointerId); } catch (er) { /* noop */ } };
renderer.domElement.addEventListener('pointerup', endDrag);
renderer.domElement.addEventListener('pointercancel', endDrag);

function onDown(e) {
  const s = R.s, p = R.p, tool = R.tool;
  { const mh = measHit(e); if (mh) { R.drag = { kind: 'meas', h: mh, last: null }; return true; } }
  const hit = pick(e);
  /* 授業の設定で部品を変えられないとき：選ぶだけ（光電門は置いたり動かしたりできる） */
  if (l3Tc().lock && !(tool === 'gate' || (hit && hit.kind === 'gate'))) { select(hit ? { kind: hit.kind, id: hit.id } : null); return !!hit; }
  const w = R.pend && LINKT.includes(tool) ? pendPt(e) : workPt(e);
  const x = w ? clamp(snap(w.x), -1, LAB_W + 1) : null, y = w ? clamp(snap(w.y), 0, LAB_H + 1) : null, z = w ? w.z : R.workZ;
  const needW = () => { if (!w) { toast('作業面（点線の枠）の上をクリックしてください'); return false; } return true; };
  switch (tool) {
    case 'select': {
      if (R.sel && !(hit && (hit.cp !== undefined || hit.end)) && gzDown(e)) return true;
      if (!hit) { if (R.sel) select(null); return false; }
      const ref = { kind: hit.kind, id: hit.id };
      const keep = R.sel && R.sel.kind === 'body' && !labSame(R.sel, ref) && (hit.kind === 'anchor' || hit.kind === 'pulley' || (hit.kind === 'body' && R.playing));
      if (!labSame(R.sel, ref) && !keep) select(ref);
      const it = labGet(s, ref), snapData = labToJSON(s, p);
      const horiz = e.shiftKey;
      const base = it && it.z !== undefined ? it : null;
      const plane = horiz ? { y: hit.kind === 'body' ? it.y : hit.point.y } : { z: base ? base.z : R.workZ };
      const pt0 = planePoint(e, plane, hit.point);
      if (!pt0) return true;
      if (hit.kind === 'body') { it.held = true; R.drag = { kind: 'body', b: it, plane, hist: [[performance.now(), pt0.x, pt0.y, pt0.z]], snapData, off: [it.x - pt0.x, it.y - pt0.y, it.z - pt0.z], selLater: keep ? ref : null }; it.vx = it.vy = it.vz = 0; return true; }
      if (hit.kind === 'anchor' || hit.kind === 'pulley' || hit.kind === 'faucet' || hit.kind === 'gate' || hit.kind === 'tank' || hit.kind === 'zone' || hit.kind === 'rail') { R.drag = { kind: 'move', o: it, k: hit.kind, plane, last: pt0, snapData, selLater: keep ? ref : null }; return true; }
      if (hit.kind === 'seg') { const yw = hit.end && it.ry, pl0 = horiz && !hit.end ? plane : yw ? yawPlane(it.ry, segPv(it)) : { z: it.z }, tF = hit.end && crsTilted(it) ? crsStatic(it, 'seg') : null, pl = tF ? crsTiltPlane(pl0, tF) : pl0; R.drag = { kind: 'seg', sg: it, end: hit.end, plane: pl, yaw: yw, tilt: tF, last: planePoint(e, pl, hit.point), snapData }; return true; }
      if (hit.kind === 'curve') { const yw = hit.cp !== undefined && it.ry && !it.rev && !it.mvM, pl0 = horiz && hit.cp === undefined ? plane : yw ? yawPlane(it.ry, crvPv(it)) : { z: it.z }, tF = hit.cp !== undefined && !it.mvM && crsTilted(it) ? crsStatic(it, 'curve') : null, pl = tF ? crsTiltPlane(pl0, tF) : pl0; if (yw) it.pvx = crvPv(it)[0]; R.drag = { kind: 'curve', c: it, cp: hit.cp, yaw: yw, tilt: tF, plane: pl, last: planePoint(e, pl, hit.point), snapData }; return true; }
      if (hit.kind === 'fsurf') {
        if (hit.cp !== undefined) {
          R.fsPt = { id: it.id, i: hit.cp }; const W = fsToW(it, it.ps[3 * hit.cp], it.ps[3 * hit.cp + 2]);
          const P0 = [W[0], it.ps[3 * hit.cp + 1], W[1]]; R.drag = { kind: 'fsp', f: it, i: hit.cp, P0, last: gzParam(e, P0, [0, 1, 0]), y0: e.clientY, snapData }; inspector(); return true;
        }
        if (R.fsPt) { R.fsPt = null; inspector(); }
        const pl = { y: hit.point.y }; R.drag = { kind: 'move', o: it, k: 'fsurf', plane: pl, last: planePoint(e, pl, hit.point), snapData }; return true;
      }
      if (hit.kind === 'link') return true;
      return true;
    }
    case 'del':
      if (hit && hit.kind !== 'floor') { labPush(); labDelete(hit); select(null); }
      else if (hit && hit.kind === 'floor') { labPush(); R.p.floor = false; buildEnvPanel(); R.ver++; toast('床を取り除きました。「環境」の床で戻せます'); }
      return true;
    case 'ball': case 'charge': case 'block': case 'wheel': case 'cyl': {
      let inH = null;
      if (hit && hit.kind === 'body') { const H = labGet(s, hit); if (H && labHollowT(H) && tool !== 'charge' && tool !== 'wheel') inH = H; else { select({ kind: 'body', id: hit.id }); return true; } }
      if (!inH && !needW()) return true;
      labPush();
      const o = {
        ball: { x, y: Math.max(0.2, y), z, m: 1, r: 0.2, tr: true },
        block: { x, y: Math.max(0.25, y), z, m: 1, r: 0.25, e: 0, mu: 0.2, shape: 'box' },
        cyl: { x, y: Math.max(0.25, y), z, m: 1, r: 0.25, hl: 0.2, e: 0, mu: 0.4, shape: 'cyl', rigid: true },
        wheel: { x, y: Math.max(0.3, y), z, m: 0.2, r: 0.3, e: 0, mu: 0, shape: 'wheel' },
        charge: { x, y, z, m: 1, r: 0.2, q: 50, fixed: true },
      }[tool];
      /* 中空の物体をクリックしたら、その中（まん中）に、中に入る大きさで置く */
      if (inH) { const f = Math.max(0.02, labHollowFit(inH) * 0.45); Object.assign(o, { x: inH.x, y: inH.y, z: inH.z, r: Math.min(o.r, f) }); if (o.hl) o.hl = Math.min(o.hl, f); toast('中空の物体の中に置きました'); }
      const b = labBody(s, o); R.ver++; select({ kind: 'body', id: b.id }); return true;
    }
    case 'pulley': {
      if (hit && hit.kind === 'pulley') { select({ kind: 'pulley', id: hit.id }); return true; }
      if (!needW()) return true;
      labPush(); const q = { id: labId(s, 'p'), x, y: Math.max(0.3, y), z, r: 0.25, mount: 'up' }; s.pulleys.push(q); R.ver++; select({ kind: 'pulley', id: q.id }); return true;
    }
    case 'anchor': {
      if (hit && hit.kind === 'anchor') { select({ kind: 'anchor', id: hit.id }); return true; }
      if (!needW()) return true;
      labPush(); const a = { id: labId(s, 'a'), x, y, z, auto: false }; s.anchors.push(a); R.ver++; select({ kind: 'anchor', id: a.id }); return true;
    }
    case 'soft': {
      if (hit && hit.kind === 'body') { select({ kind: 'body', id: hit.id }); return true; }
      if (!needW()) return true;
      labPush(); const c = labSoftNew(s, { x: clamp(x, 0.4, LAB_W - 0.4), y: Math.max(y, R.p.floor ? 0.36 : -1e9), z }); R.ver++; select({ kind: 'body', id: c.id }); return true;
    }
    case 'trolley': {
      if (hit && hit.kind === 'body') { select({ kind: 'body', id: hit.id }); return true; }
      if (!needW()) return true;
      labPush(); const b = labTrolley(s, x, y, z); R.ver++; select({ kind: 'body', id: b.id }); return true;
    }
    case 'pin': {
      if (R.pendPin && !labPos(s, R.pendPin.a)) R.pendPin = null;
      if (hit && hit.kind === 'joint') { select({ kind: 'joint', id: hit.id }); return true; }
      if (!R.pendPin) {
        if (!hit || hit.kind !== 'body') { toast('まず、ピンを打つ物体の上の点をクリックします'); return true; }
        const A = labGet(s, hit), ref = { kind: 'body', id: A.id }, P = hit.point || { x: A.x, y: A.y, z: A.z };
        R.pendPin = { a: ref, pa: labJ3Local(A, ref, P.x, P.y, P.z), P: [P.x, P.y, P.z] };
        hintEl.textContent = 'つなぐ相手の物体をクリック（同じ物体や何もない所なら、空間に固定された軸。Esc でやめる）'; return true;
      }
      const pp = R.pendPin, A = labPos(s, pp.a), Pw = labJPoint(s, { a: pp.a, pa: pp.pa });
      /* 同じ物体をもう一度クリックしたら、その点で空間に留める（回転軸） */
      labPush();
      let B = null, ref = null;
      if (hit && hit.kind === 'body' && hit.id !== pp.a.id) { B = labGet(s, hit); ref = { kind: 'body', id: B.id }; }
      else if (hit && hit.kind === 'anchor') { B = labGet(s, hit); ref = { kind: 'anchor', id: B.id }; }
      else { B = { id: labId(s, 'a'), x: Pw[0], y: Pw[1], z: Pw[2], auto: true }; s.anchors.push(B); ref = { kind: 'anchor', id: B.id }; }
      const loc = (o, r, v) => (labJ3Rot(o, r) ? qrot(qinv(o.qt), v[0], v[1], v[2]) : v);
      const j = { id: labId(s, 'j'), a: pp.a, b: ref, pa: pp.pa, pb: ref.kind === 'anchor' ? [0, 0, 0] : labJ3Local(B, ref, Pw[0], Pw[1], Pw[2]), ax: loc(A, pp.a, [0, 0, 1]), axb: loc(B, ref, [0, 0, 1]) };
      for (const [o, q, r] of [[A, j.pa, pp.a], [B, j.pb, ref]]) if (r.kind === 'body' && !o.fixed && !o.rigid && Math.hypot(q[0], q[1], q[2]) > 0.01) { o.rigid = true; o.wv = [0, 0, 0]; }
      j.ax = loc(A, pp.a, [0, 0, 1]); j.axb = loc(B, ref, [0, 0, 1]);
      s.joints.push(j); s._jset = null; R.pendPin = null; R.ver++; select({ kind: 'joint', id: j.id }); setTool(tool); return true;
    }
    case 'string': { const was = !!R.pend, r2 = downString(hit, x, y, z, w); if (!was && R.pend) R.drag = { kind: 'linkdrag', x0: e.clientX, y0: e.clientY }; return r2; }
    case 'spring': case 'rod': {
      if (R.pend && !labPos(s, R.pend)) R.pend = null;
      if (hit && hit.kind === 'pulley') { toast('ばねや棒は滑車にはつなげません。糸を使います'); return true; }
      let ref = labAttachRef3(s, hit, x, y, z);
      if (!ref && !needW()) return true;
      if (!R.pend) {
        if (!ref) { labPush(); const a = { id: labId(s, 'a'), x, y, z, auto: true }; s.anchors.push(a); R.ver++; ref = { kind: 'anchor', id: a.id }; }
        R.pend = ref; R.hoverPt = w; R.drag = { kind: 'linkdrag', x0: e.clientX, y0: e.clientY }; hintEl.textContent = 'もう1つの端（球・固定点・何もない所）をクリック。そのままドラッグして離してもつなげます（Esc でやめる）'; return true;
      }
      if (ref && labSame(R.pend, ref)) { R.pend = null; setTool(tool); return true; }
      labPush();
      if (!ref) { const a = { id: labId(s, 'a'), x, y, z, auto: true }; s.anchors.push(a); ref = { kind: 'anchor', id: a.id }; }
      const A = labPos(s, R.pend), B = labPos(s, ref);
      const L0 = Math.max(0.1, Math.hypot(B.x - A.x, B.y - A.y, B.z - A.z));
      const l = { id: labId(s, 'l'), type: tool, a: R.pend, b: ref, k: 20, L0, c: 0 };
      s.links.push(l); R.pend = null; R.ver++; select({ kind: 'link', id: l.id }); setTool(tool); return true;
    }
    case 'zone':
      if (hit && hit.kind === 'zone') { select({ kind: 'zone', id: hit.id }); return true; }
      if (!needW()) return true;
      R.drag = { kind: 'newzone', x1: x, y1: y, x2: x, y2: y }; return true;
    case 'seg': case 'belt':
      if (!needW()) return true;
      R.drag = { kind: 'newseg', x1: x, y1: y, x2: x, y2: y, belt: tool === 'belt' }; return true;
    case 'ramp': {
      if (!needW()) return true;
      const L = 4, th = 30 * DEG, x1 = clamp(x, 0.2, LAB_W - 0.5), y1 = clamp(y, 0.8, LAB_H);
      let x2 = x1 + L * Math.cos(th), y2 = y1 - L * Math.sin(th);
      if (x2 > LAB_W) x2 = LAB_W; if (y2 < 0) y2 = 0;
      const k = Math.min((x2 - x1) / Math.cos(th), (y1 - y2) / Math.sin(th));
      labPush();
      const sg = { id: labId(s, 's'), x1, y1, x2: +(x1 + k * Math.cos(th)).toFixed(3), y2: +(y1 - k * Math.sin(th)).toFixed(3), z, d: 1.2, mu: 0.2 };
      s.segs.push(sg); R.ver++; select({ kind: 'seg', id: sg.id }); return true;
    }
    case 'curve':
      if (!needW()) return true;
      R.drag = { kind: 'newcurve', pts: [[w.x, w.y]] }; return true;
    case 'fsurf': {
      if (!needW()) return true;
      labPush();
      const f = labFsurfNew(s, { x: +w.x.toFixed(2), z: R.workZ, y: Math.max(0, +w.y.toFixed(2)), w: 4, d: Math.min(4, 2 * ZW), nx: 7, nz: 7 });
      fsPreset(f, 'bowl'); R.ver++; setTool('select'); R.fsPt = null; select({ kind: 'fsurf', id: f.id });
      toast('白い点を上下にドラッグして形を作れます。点をクリックすると矢印で横にも動かせます'); return true;
    }
    case 'bowl': case 'cone': case 'dome': case 'cup': {
      if (!needW()) return true;
      const ax = +w.x.toFixed(2), y0 = Math.max(0, +w.y.toFixed(2)), pts = [];
      if (tool === 'bowl') { const Rb = 1.5; for (let k = 0; k <= 12; k++) { const th = Math.PI + Math.PI * k / 12; pts.push([ax + Rb * Math.cos(th), y0 + Rb + Rb * Math.sin(th)]); } }
      else if (tool === 'dome') { const Rb = 1.5; for (let k = 0; k <= 12; k++) { const th = Math.PI - Math.PI * k / 12; pts.push([ax + Rb * Math.cos(th), y0 + Rb * Math.sin(th)]); } }
      else if (tool === 'cone') { for (let k = -4; k <= 4; k++) pts.push([ax + 0.5 * k, y0 + 0.5 * Math.abs(k)]); }
      else { const Rb = 1.2, H = 1.6; pts.push([ax - Rb, y0 + H], [ax - Rb, y0 + H / 2], [ax - Rb, y0 + 0.02], [ax - Rb / 2, y0], [ax, y0], [ax + Rb / 2, y0], [ax + Rb, y0 + 0.02], [ax + Rb, y0 + H / 2], [ax + Rb, y0 + H]); }
      labPush();
      const c = labCurve(s, { pts: pts.map(q => [+q[0].toFixed(3), +q[1].toFixed(3)]), z, mu: 0, rev: true, ax });
      R.ver++; setTool('select'); select({ kind: 'curve', id: c.id });
      toast('縦の軸のまわりに回した曲面です。白い丸で断面の形を変えられます'); return true;
    }
    case 'valley': case 'loop': case 'hill': case 'ring': {
      if (!needW()) return true;
      labPush();
      const c = labCurve(s, { shape: tool, at: [w.x, w.y], z, mu: 0 });
      R.ver++; setTool('select'); select({ kind: 'curve', id: c.id });
      toast('白い丸をドラッグすると形を変えられます'); return true;
    }
    case 'tank': {
      if (hit && hit.kind === 'tank') { select({ kind: 'tank', id: hit.id }); return true; }
      if (!needW()) return true;
      labPush();
      const t = labTankNew(s, { x: clamp(snap(x - 1.25), -1, LAB_W - 2.5), y: p.floor && y < 0.6 ? 0 : clamp(y, 0, LAB_H - 1.8), z, w: 2.5, h: 1.6, d: 1.2, lvl: 1 });
      R.ver++; select({ kind: 'tank', id: t.id }); return true;
    }
    case 'gate': {
      if (hit && hit.kind === 'gate') { select({ kind: 'gate', id: hit.id }); return true; }
      if (!needW()) return true;
      labPush();
      const q = labGateNew(s, { x: clamp(x, 0.4, LAB_W - 0.2), y: clamp(y, 0.2, LAB_H - 0.4), z, ang: 0, ry: 90 });
      R.ver++; select({ kind: 'gate', id: q.id }); return true;
    }
    case 'faucet': {
      if (hit && hit.kind === 'faucet') { select({ kind: 'faucet', id: hit.id }); return true; }
      if (!needW()) return true;
      labPush();
      const f = labFaucetNew(s, { x: clamp(x, 0.8, LAB_W), y: clamp(y, 0.3, LAB_H - 0.7), z, rate: 30 });
      R.ver++; select({ kind: 'faucet', id: f.id }); return true;
    }
    case 'rail': {
      if (!needW()) return true;
      const y0 = Math.max(0.3, y), len = Math.min(5, LAB_H - y0 - 0.2);
      if (len < 1) { toast('もう少し下をクリックしてください'); return true; }
      labPush();
      const rl = { id: labId(s, 'r'), x, y: y0, z, ang: 90, len, w: 1.2, R: 2, m: 0.1, s: len - 0.2, u: 0, I: 0, emf: 0 };
      rl.s0 = rl.s; rl.u0 = 0;
      s.rails.push(rl); R.ver++; select({ kind: 'rail', id: rl.id }); return true;
    }
  }
  return false;
}
/* 自由曲面の制御点を動かす（局所座標のずれ dv）。「まわりもなだらかに」が 0 より大きければ、まわりの点もいっしょに動かす */
function fsPull(f, k, dv) {
  const rs = R.fsSoft || 0, x0 = f.ps[3 * k], y0 = f.ps[3 * k + 1], z0 = f.ps[3 * k + 2];
  for (let q = 0; q < f.nx * f.nz; q++) {
    const r = Math.hypot(f.ps[3 * q] - x0, f.ps[3 * q + 1] - y0, f.ps[3 * q + 2] - z0);
    const w = q === k ? 1 : rs > 0 && r < rs ? 0.5 * (1 + Math.cos(Math.PI * r / rs)) : 0;
    if (w) { f.ps[3 * q] += dv[0] * w; f.ps[3 * q + 1] += dv[1] * w; f.ps[3 * q + 2] += dv[2] * w; }
  }
  R.dirty = true;
}
function planePoint(e, plane, fallback) {
  setRay(e);
  if (plane.n) { const nv = new THREE.Vector3(...plane.n), pl = new THREE.Plane(nv, -(nv.x * plane.c[0] + nv.y * plane.c[1] + nv.z * plane.c[2])), out = new THREE.Vector3(); return ray.ray.intersectPlane(pl, out) || fallback; }
  if (plane.z !== undefined) return planeZ(plane.z) || fallback;
  if (plane.y !== undefined && plane.y !== null) return planeY(plane.y) || fallback;
  return fallback;
}
/* 糸：端 → （滑車をいくつでも）→ 端。動滑車を2回続けてクリックすると、そこに結ぶ */
function downString(hit, x, y, z, w) {
  const s = R.s;
  if (R.pend && !labPos(s, R.pend)) { R.pend = null; R.pendVia = []; }
  const via = R.pendVia;
  const hb = hit && hit.kind === 'body' ? labGet(s, hit) : null;
  const newAnchor = () => { const a = { id: labId(s, 'a'), x, y, z, auto: true }; s.anchors.push(a); R.ver++; return { kind: 'anchor', id: a.id }; };
  if (!R.pend) {
    if (hit && hit.kind === 'pulley') { toast('糸の端は球・物体・固定点にします。滑車は途中でクリックします'); return true; }
    let ref = labAttachRef3(s, hit, x, y, z);
    if (!ref) { if (!w) { toast('作業面の上をクリックしてください'); return true; } labPush(); ref = newAnchor(); }
    R.pend = ref; R.pendVia = []; R.hoverPt = w; hintEl.textContent = '滑車をクリックすると糸をかけられます。最後につなぐ相手（球・固定点・何もない所）をクリック'; return true;
  }
  const wheel = hit && (hit.kind === 'pulley' || (hb && hb.shape === 'wheel' && !labSame(R.pend, hit)));
  if (wheel) {
    const last = via[via.length - 1];
    if (!(last && labSame(last, hit))) {
      if (via.some(v => labSame(v, hit))) { toast('同じ滑車には一度だけかけられます'); return true; }
      via.push({ kind: hit.kind, id: hit.id });
      toast(via.length === 1 ? '糸を滑車にかけました。次の滑車か、つなぐ相手をクリック' : `滑車 ${via.length} 個にかけました`);
      return true;
    }
    if (hit.kind === 'pulley') return true;
    via.pop();
  }
  let ref = labAttachRef3(s, hit, x, y, z);
  if (ref && labSame(R.pend, ref)) { R.pend = null; R.pendVia = []; setTool('string'); return true; }
  if (!ref && !w) { toast('作業面の上をクリックしてください'); return true; }
  labPush();
  if (!ref) ref = newAnchor();
  const l = { id: labId(s, 'l'), type: 'string', a: R.pend, b: ref, k: 20, L0: 0.1, c: 0 };
  if (via.length) l.via = via.map(v => ({ kind: v.kind, id: v.id }));
  l.L0 = Math.max(0.1, labLinkLen(s, l)); l.Lb = l.L0;
  s.links.push(l); R.pend = null; R.pendVia = []; R.ver++;
  select({ kind: 'link', id: l.id }); setTool('string'); return true;
}
function onMove(e) {
  const d = R.drag; if (!d) return;
  if (d.kind === 'meas') {
    const M = MEAS[d.h.k], P = M.pts[d.h.i]; setRay(e); const q = planeZ(P.z); if (!q) return;
    /* 分度器の頂点を動かすと全体が動く（2D と同じ） */
    if (d.h.k === 'prot' && d.h.i === 0) { const dx = q.x - P.x, dy = q.y - P.y; for (const Q of M.pts) { Q.x += dx; Q.y += dy; } } else { P.x = q.x; P.y = q.y; }
    R.dirty = true; return;
  }
  const s = R.s;
  if (d.kind === 'linkdrag') { d.moved = d.moved || Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 8; hoverUpdate(e); return; }
  if (d.snapData && !d.pushed) { d.pushed = true; if (!(d.kind === 'body' && R.playing)) labPushData(d.snapData, null); }
  R.dirty = true;
  if (d.kind === 'axis') { gzDrag(e, d); return; }
  if (d.kind === 'ring') { rgDrag(e, d); return; }
  if (d.kind === 'fsp') {
    const t = gzParam(e, d.P0, [0, 1, 0]); let dy;
    if (t === null || d.last === null) { dy = -(e.clientY - d.y0) * 0.01; d.y0 = e.clientY; } else { dy = t - d.last; d.last = t; }
    fsPull(d.f, d.i, [0, dy, 0]); return;
  }
  if (d.kind === 'newseg' || d.kind === 'newzone' || d.kind === 'newcurve') {
    const w = workPt(e); if (!w) return;
    if (d.kind === 'newseg') { d.x2 = clamp(snap(w.x), -1, LAB_W + 1); d.y2 = clamp(snap(w.y), 0, LAB_H + 1); }
    else if (d.kind === 'newzone') { d.x2 = clamp(snap(w.x), -1, LAB_W + 1); d.y2 = clamp(snap(w.y), 0, LAB_H + 1); }
    else { const q = d.pts[d.pts.length - 1]; if (Math.hypot(w.x - q[0], w.y - q[1]) > 0.05) d.pts.push([clamp(w.x, -1, LAB_W + 1), clamp(w.y, -0.2, LAB_H + 1)]); }
    return;
  }
  const pt = planePoint(e, d.plane, null); if (!pt) return;
  if (d.kind === 'body') {
    const b = d.b, o0 = [b.x, b.y, b.z];
    b.x = clamp(pt.x + d.off[0], -3, LAB_W + 3); b.y = clamp(pt.y + d.off[1], b.r * 0.5, LAB_H + 2); b.z = clamp(pt.z + d.off[2], -ZW - 2, ZW + 2);
    if (R.p.floor && b.y < (b.shape === 'box' ? labHY(b) : b.r)) b.y = b.shape === 'box' ? labHY(b) : b.r;
    b.trail = []; b.sb = []; b.contact = {};
    if ((s.joints && s.joints.length) || b.soft) for (const o of labDragGroup(s, b, R.playing).slice(1)) { o.x += b.x - o0[0]; o.y += b.y - o0[1]; o.z += b.z - o0[2]; o.trail = []; o.sb = []; o.contact = {}; if (!R.playing && !s.t) labMarkInitial(o); }
    d.hist.push([performance.now(), pt.x, pt.y, pt.z]); if (d.hist.length > 6) d.hist.shift();
  } else if (d.kind === 'move') {
    const o = d.o, dx = pt.x - d.last.x, dy = pt.y - d.last.y, dz = pt.z - d.last.z; d.last = pt;
    if (d.k === 'tank') { o.x += dx; o.y = Math.max(0, o.y + dy); o.z += dz; if (R.p.floor && o.y < 0.08) o.y = 0; }
    else if (d.k === 'rail' && d.part !== 'rod') { o.x += dx; o.y += dy; o.z += dz; }
    else { o.x += dx; o.y += dy; o.z += dz; if (d.k === 'anchor' || d.k === 'pulley') { o._sx = (o._sx || 0); } }
  } else if (d.kind === 'seg') {
    const sg = d.sg;
    const pt2 = d.tilt ? crsLp(d.tilt, pt) : pt, lp = d.yaw ? yawLocal(pt2, sg.ry, segPv(sg)) : pt2;
    if (d.end === 'p1') { sg.x1 = snap(lp.x); sg.y1 = snap(lp.y); }
    else if (d.end === 'p2') { sg.x2 = snap(lp.x); sg.y2 = snap(lp.y); }
    else { const dx = pt.x - d.last.x, dy = pt.y - d.last.y, dz = pt.z - d.last.z; sg.x1 += dx; sg.x2 += dx; sg.y1 += dy; sg.y2 += dy; sg.z += dz; if (sg.pvx !== undefined) sg.pvx += dx; if (sg.tpv) sg.tpv = [sg.tpv[0] + dx, sg.tpv[1] + dy, sg.tpv[2] + dz]; d.last = pt; }
  } else if (d.kind === 'curve') {
    const c = d.c;
    const pt2 = d.tilt ? crsLp(d.tilt, pt) : pt, lp = d.yaw ? yawLocal(pt2, c.ry, crvPv(c)) : pt2;
    if (d.cp !== undefined) c.pts[d.cp] = [clamp(snap(lp.x) + (c.mvX || 0), -3, LAB_W + 3), clamp(snap(lp.y), -0.2, LAB_H + 1)];
    else { const dx = pt.x - d.last.x, dy = pt.y - d.last.y, dz = pt.z - d.last.z; c.pts = c.pts.map(([x, y]) => [x + dx, y + dy]); c.z += dz; if (c.pvx !== undefined) c.pvx += dx; if (c.ax !== undefined) c.ax += dx; if (c.tpv) c.tpv = [c.tpv[0] + dx, c.tpv[1] + dy, c.tpv[2] + dz]; d.last = pt; }
  }
}
function onUp(e) {
  const d = R.drag; R.drag = null;
  if (!d) return;
  if (d.selLater && !d.pushed) select(d.selLater);
  if (d.kind === 'meas') { const M = MEAS[d.h.k]; if (M && !(d.h.k === 'prot' && d.h.i === 0)) measSnap(M.pts[d.h.i], e); R.dirty = true; return; }
  if (d.kind === 'linkdrag') { if (d.moved && R.pend) onDown(e); R.ver++; return; }
  if (d.kind === 'axis') { gzUp(d); return; }
  if (d.kind === 'ring') { rgUp(d); return; }
  if (d.kind === 'fsp') { d.f.ps = d.f.ps.map(h => +h.toFixed(3)); inspector(); R.dirty = true; return; }
  const s = R.s;
  if (d.kind === 'body') {
    const b = d.b; b.held = false;
    if (R.playing) {
      const h0 = d.hist[0], h1 = d.hist[d.hist.length - 1], dtt = (h1[0] - h0[0]) / 1000;
      if (dtt > 0.01 && dtt < 0.4) { const sp = R.speed; b.vx = clamp((h1[1] - h0[1]) / dtt / sp, -15, 15); b.vy = clamp((h1[2] - h0[2]) / dtt / sp, -15, 15); b.vz = clamp((h1[3] - h0[3]) / dtt / sp, -15, 15); }
      if (b.soft) { const g = s.bodies.filter(o => o.soft === b.soft), n = g.length, v = [0, 0, 0]; for (const o of g) { v[0] += o.vx; v[1] += o.vy; v[2] += o.vz; } const f = k => (v[k] + [b.vx, b.vy, b.vz][k] * (n - 1)) / (2 * n - 1), V = [f(0), f(1), f(2)]; for (const o of g) { o.vx = V[0]; o.vy = V[1]; o.vz = V[2]; } }
    } else if (d.pushed) {
      if (!s.t) { b.vx = b.vx0; b.vy = b.vy0; b.vz = b.vz0; }
      labMarkInitial(b);
    }
    inspector();
  } else if (d.kind === 'move' && d.pushed) {
    const o = d.o; if (!(R.playing && (d.k === 'anchor' || d.k === 'pulley'))) { o.x = snap(o.x); o.y = snap(o.y); o.z = snap(o.z); }
    if (d.k === 'rail' && !R.playing) { o.s0 = o.s; }
    inspector();
  } else if (d.kind === 'newseg') {
    if (Math.hypot(d.x2 - d.x1, d.y2 - d.y1) > 0.2) {
      labPush();
      const sg = { id: labId(s, 's'), x1: d.x1, y1: d.y1, x2: d.x2, y2: d.y2, z: R.workZ, d: 1.2, mu: d.belt ? 0.5 : 0.2 }; if (d.belt) sg.belt = 1;
      s.segs.push(sg); R.ver++; select({ kind: 'seg', id: sg.id });
    }
  } else if (d.kind === 'newzone') {
    const x1 = Math.min(d.x1, d.x2), y1 = Math.min(d.y1, d.y2), w2 = Math.abs(d.x2 - d.x1), h2 = Math.abs(d.y2 - d.y1);
    if (w2 < 0.1 || h2 < 0.1) { toast('角から対角の角までドラッグしてください'); return; }
    labPush();
    const z = labZoneNew(s, { x: x1, y: y1, z: R.workZ, w: w2, h: h2, d: 2, E: [100, 0, 0], f: 0, ph: 0, B: [0, 0, 0] });
    R.ver++; select({ kind: 'zone', id: z.id });
  } else if (d.kind === 'newcurve') {
    let len = 0; for (let i = 1; i < d.pts.length; i++) len += Math.hypot(d.pts[i][0] - d.pts[i - 1][0], d.pts[i][1] - d.pts[i - 1][1]);
    if (len < 0.4) { toast('もう少し長くなぞってください'); return; }
    labPush();
    const c = labCurve(s, { pts: labSimplify(d.pts, 0.07), z: R.workZ, mu: 0 });
    R.ver++; select({ kind: 'curve', id: c.id });
    toast('「選ぶ・動かす」で白い丸をドラッグすると形を直せます');
  } else if (d.kind === 'curve' && d.cp === undefined && d.pushed) {
    const ox = snap(d.c.pts[0][0]) - d.c.pts[0][0]; d.c.pts = d.c.pts.map(([x, y]) => [snap(x), snap(y)]); d.c.z = snap(d.c.z); if (d.c.pvx !== undefined) d.c.pvx += ox; if (d.c.ax !== undefined) d.c.ax += ox;
  } else if (d.kind === 'seg' && d.pushed) { d.sg.z = snap(d.sg.z); inspector(); }
  R.dirty = true;
}
function labDelete(ref) {
  const s = R.s;
  if (ref.kind === 'body' || ref.kind === 'anchor' || ref.kind === 'pulley') {
    /* 台車の箱を消したら、その車輪（奥の車輪も）も消す */
    { const it = ref.kind === 'body' ? labPos(s, ref) : null; if (it && it.trolley) { const ids = new Set(s.joints.filter(j => j.a.id === ref.id && j.b.kind === 'body').map(j => j.b.id).filter(id => (labPos(s, { kind: 'body', id }) || {}).tire)); s.bodies = s.bodies.filter(b => !ids.has(b.id)); } }
    const list = { body: s.bodies, anchor: s.anchors, pulley: s.pulleys }[ref.kind];
    const i = list.findIndex(x => x.id === ref.id); if (i >= 0) { const tg = list[i].soft; list.splice(i, 1); if (tg && ref.kind === 'body') s.bodies = s.bodies.filter(b => b.soft !== tg); }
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
  else if (ref.kind === 'zone') s.zones = s.zones.filter(x => x.id !== ref.id);
  else if (ref.kind === 'fsurf') s.fsurfs = s.fsurfs.filter(x => x.id !== ref.id);
  labAttClean(s);
  s.anchors = s.anchors.filter(a => !a.auto || s.links.some(l => l.a.id === a.id || l.b.id === a.id) || (s.joints || []).some(j => j.b.id === a.id));
  if (R.pend && !labPos(s, R.pend)) R.pend = null;
  if (R.sel && !labGet(s, R.sel)) R.sel = null;
  R.hover = null; R.ver++; R.dirty = true;
}

