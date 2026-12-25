/* ================= 3D の実験台 ================= */
const stage = $('#stage');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.prepend(renderer.domElement);
const labelR = new CSS2DRenderer(); labelR.domElement.className = 'labels'; stage.append(labelR.domElement);
$('#loading').remove();
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 400);
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.enableDamping = true; orbit.dampingFactor = 0.12; orbit.maxDistance = 90; orbit.minDistance = 1.5;
const CAMS = { iso: ['ななめ', [14.5, 7.5, 12], [5, 2.2, 0]], front: ['正面', [5, 3, 15.5], [5, 3, 0]], top: ['真上', [5, 19, 0.01], [5, 0, 0]], side: ['横', [20, 3.5, 0], [5, 3, 0]] };
camera.position.set(...CAMS.iso[1]); orbit.target.set(...CAMS.iso[2]);

const hemi = new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.15); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1.55);
sun.position.set(9, 16, 10); sun.target.position.set(5, 0, 0); scene.add(sun.target);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 50 });
sun.shadow.bias = -0.0005; scene.add(sun);

const FLOOR = { x0: -4, x1: 14, z0: -6, z1: 6 };
const floorMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR.x1 - FLOOR.x0, FLOOR.z1 - FLOOR.z0), floorMat);
floorMesh.rotation.x = -Math.PI / 2; floorMesh.position.set((FLOOR.x0 + FLOOR.x1) / 2, 0, 0); floorMesh.receiveShadow = true;
floorMesh.userData.ref = { kind: 'floor' };
scene.add(floorMesh);
const gridGroup = new THREE.Group(); scene.add(gridGroup);
const axesGroup = new THREE.Group(); scene.add(axesGroup);
const envGroup = new THREE.Group(); scene.add(envGroup);     // 壁・場のしるし・回転軸
const workGroup = new THREE.Group(); scene.add(workGroup);   // 作業面
const world3 = new THREE.Group(); scene.add(world3);
const fxGroup = new THREE.Group(); scene.add(fxGroup);       // 軌跡・ストロボ・矢印など、毎回描きなおすもの
const previewGroup = new THREE.Group(); scene.add(previewGroup);

/* CSS2D の文字は、親を隠しても消えないので、いっしょに切りかえる */
function setVis(o, v) { if (o.visible === v && o.userData._vis === v) return; o.visible = v; o.userData._vis = v; o.traverse(c => { if (c.isCSS2DObject) c.visible = v; }); }
function dropLabels(o) { o.traverse(c => { if (c.isCSS2DObject && c.element) c.element.remove(); }); }
function label(text, cls, pos) { const el = h('div', { class: 'lbl ' + (cls || ''), html: text }); const o = new CSS2DObject(el); if (pos) o.position.copy(pos); return o; }
function lineMat(col, op = 1) { return new THREE.LineBasicMaterial({ color: new THREE.Color(col), transparent: op < 1, opacity: op }); }
function segLines(pts, col, op) { return new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), lineMat(col, op)); }
function buildGrid() {
  gridGroup.clear();
  const minor = [], major = [];
  for (let x = Math.ceil(FLOOR.x0); x <= FLOOR.x1; x += 0.5) (Number.isInteger(x) ? major : minor).push(new THREE.Vector3(x, 0.002, FLOOR.z0), new THREE.Vector3(x, 0.002, FLOOR.z1));
  for (let z = FLOOR.z0; z <= FLOOR.z1; z += 0.5) (Number.isInteger(z) ? major : minor).push(new THREE.Vector3(FLOOR.x0, 0.002, z), new THREE.Vector3(FLOOR.x1, 0.002, z));
  gridGroup.add(segLines(minor, C('grid')), segLines(major, C('grid-major')));
}
function buildAxes() {
  dropLabels(axesGroup); axesGroup.clear(); axesGroup.userData._vis = undefined;
  const ink = C('ink-2'), pts = [];
  for (let x = 0; x <= LAB_W; x += 1) { pts.push(new THREE.Vector3(x, 0.004, ZW + 0.5), new THREE.Vector3(x, 0.004, ZW + 0.7)); axesGroup.add(label(String(x), '', new THREE.Vector3(x, 0, ZW + 1.0))); }
  for (let z = -ZW; z <= ZW; z += 1) { pts.push(new THREE.Vector3(LAB_W + 0.5, 0.004, z), new THREE.Vector3(LAB_W + 0.7, 0.004, z)); axesGroup.add(label(String(z).replace('-', '−'), '', new THREE.Vector3(LAB_W + 1.0, 0, z))); }
  pts.push(new THREE.Vector3(0, 0.004, ZW + 0.6), new THREE.Vector3(LAB_W, 0.004, ZW + 0.6), new THREE.Vector3(LAB_W + 0.6, 0.004, -ZW), new THREE.Vector3(LAB_W + 0.6, 0.004, ZW));
  axesGroup.add(segLines(pts, ink));
  axesGroup.add(label('<i>x</i> [m]', 'ax', new THREE.Vector3(LAB_W + 1.1, 0, ZW + 1.0)), label('<i>z</i> [m]', 'ax', new THREE.Vector3(LAB_W + 1.1, 0, -ZW - 0.6)));
  const ax = (dir, col) => new THREE.ArrowHelper(new THREE.Vector3(...dir), new THREE.Vector3(-1.2, 0.01, ZW + 0.6), 0.8, col, 0.18, 0.09);
  axesGroup.add(ax([1, 0, 0], 0xe3343a), ax([0, 1, 0], 0x219a45), ax([0, 0, 1], 0x2563eb));
  axesGroup.add(label('x', 'axs', new THREE.Vector3(-0.25, 0.05, ZW + 0.6)), label('y', 'axs', new THREE.Vector3(-1.2, 1.0, ZW + 0.6)), label('z', 'axs', new THREE.Vector3(-1.2, 0.05, ZW + 1.6)));
}
/* 作業面：x 0〜10、y 0〜6 の点線の枠と方眼 */
let workPlane = null;
function buildWork() {
  dropLabels(workGroup); workGroup.clear();
  const minor = [], major = [];
  for (let x = 0; x <= LAB_W + 1e-9; x += 0.5) (Number.isInteger(x) ? major : minor).push(new THREE.Vector3(x, 0, 0), new THREE.Vector3(x, LAB_H, 0));
  for (let y = 0; y <= LAB_H + 1e-9; y += 0.5) (Number.isInteger(y) ? major : minor).push(new THREE.Vector3(0, y, 0), new THREE.Vector3(LAB_W, y, 0));
  const a = segLines(minor, C('accent'), 0.12), b = segLines(major, C('accent'), 0.3);
  const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(LAB_W, LAB_H).translate(LAB_W / 2, LAB_H / 2, 0)), new THREE.LineDashedMaterial({ color: new THREE.Color(C('accent')), dashSize: 0.18, gapSize: 0.1 }));
  frame.computeLineDistances();
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(LAB_W, LAB_H).translate(LAB_W / 2, LAB_H / 2, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(C('accent')), transparent: true, opacity: 0.035, side: THREE.DoubleSide, depthWrite: false }));
  workPlane = new THREE.Group(); workPlane.add(a, b, frame, fill);
  for (let y = 1; y <= LAB_H; y++) workPlane.add(label(String(y), '', new THREE.Vector3(-0.3, y, 0)));
  workPlane.add(label('<i>y</i> [m]', 'ax', new THREE.Vector3(-0.35, LAB_H + 0.35, 0)));
  workGroup.add(workPlane);
}

/* ----- 共有の形 ----- */
const sphereGeo = new THREE.SphereGeometry(1, 36, 22);
const boxGeo = new THREE.BoxGeometry(2, 2, 2);
const boxEdge = new THREE.EdgesGeometry(boxGeo);
const cylY = new THREE.CylinderGeometry(1, 1, 1, 14).translate(0, 0.5, 0);
const UP = new THREE.Vector3(0, 1, 0);
const handleGeo = new THREE.SphereGeometry(1, 14, 10);
let handleMat = null;
const springGeo = (() => {
  const pts = [], N = 12, Rr = 0.11;
  pts.push(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.06, 0));
  for (let i = 0; i <= 420; i++) { const t = i / 420, a = t * N * Math.PI * 2; pts.push(new THREE.Vector3(Rr * Math.cos(a), 0.08 + t * 0.84, Rr * Math.sin(a))); }
  pts.push(new THREE.Vector3(0, 0.94, 0), new THREE.Vector3(0, 1, 0));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 640, 0.016, 6, false);
})();
/* 回転が見えるように、球に色の帯をつける */
const spinTex = (() => {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const g = cv.getContext('2d');
  const cols = ['#f4c430', '#ffffff', '#e63946', '#ffffff', '#2a9df4', '#ffffff'];
  cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(i * 256 / 6, 0, 256 / 6 + 1, 128); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const beltTex = (() => {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 32; const g = cv.getContext('2d');
  g.fillStyle = '#2b3036'; g.fillRect(0, 0, 128, 32); g.strokeStyle = '#8b939b'; g.lineWidth = 4;
  for (let x = 0; x < 128; x += 32) { g.beginPath(); g.moveTo(x + 6, 4); g.lineTo(x + 18, 16); g.lineTo(x + 6, 28); g.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const BODY_COLS = ['#e8833a', '#2e9e4f', '#c9a227', '#8a5cd6', '#2a9df4', '#d6336c'];
const bodyCol = (b, i) => (b.q > 0 ? '#e5484d' : b.q < 0 ? '#3d7bd9' : b.fixed ? '#7d868e' : b.chain ? '#8a7a66' : b.rod ? '#b9853f' : BODY_COLS[i % BODY_COLS.length]);
function std(col, o = {}) { return new THREE.MeshStandardMaterial(Object.assign({ color: new THREE.Color(col), roughness: 0.45, metalness: 0.08 }, o)); }
function tag(o, ref) { o.traverse(c => { c.userData.ref = ref; }); return o; }

/* ================= 部品の見た目 ================= */
const views = new Map();   // key → view
const vkey = (kind, id) => kind + ':' + id;
function clearViews() {
  for (const v of views.values()) { world3.remove(v.obj); v.obj.traverse(c => { if (c.isCSS2DObject) c.element.remove(); if (c.geometry && v.ownGeo) c.geometry.dispose(); }); }
  views.clear();
}
function rebuildViews() {
  clearViews();
  const s = R.s;
  s.bodies.forEach((b, i) => { if (!b.soft) addView('body', b, makeBody(b, i)); else if (b.softR) { const v = makeSoft(b, i); addView('soft', b, v); tag(v.obj, { kind: 'body', id: b.id }); } });
  for (const a of s.anchors) addView('anchor', a, makeAnchor(a));
  for (const j of s.joints || []) addView('joint', j, makeJoint(j));
  for (const q of s.pulleys) addView('pulley', q, makePulley(q));
  for (const l of s.links) if (!labSoftLink(s, l)) addView('link', l, makeLink(l));
  for (const sg of s.segs) addView('seg', sg, makeSeg(sg));
  for (const c of s.curves) addView('curve', c, makeCurve(c));
  for (const rl of s.rails) addView('rail', rl, makeRail(rl));
  for (const t of s.tanks) addView('tank', t, makeTank(t));
  for (const f of s.faucets) addView('faucet', f, makeFaucet(f));
  for (const q of s.gates || []) addView('gate', q, makeGate(q));
  for (const z of s.zones) addView('zone', z, makeZone(z));
  for (const f of s.fsurfs || []) addView('fsurf', f, makeFsurf(f));
  buildEnvDeco();
  R.builtVer = R.ver;
}
function addView(kind, o, v) { v.kind = kind; v.id = o.id; tag(v.obj, { kind, id: o.id }); world3.add(v.obj); views.set(vkey(kind, o.id), v); }
function makeBody(b, i) {
  const col = bodyCol(b, i), g = new THREE.Group();
  let mesh, mat;
  if (labHollowT(b)) {
    mat = std(col, { roughness: 0.3, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
    mesh = new THREE.Mesh(b.shape === 'box' ? boxGeo : b.shape === 'cyl' ? new THREE.CylinderGeometry(1, 1, 2, 36).rotateX(Math.PI / 2) : sphereGeo, mat);
    if (b.shape === 'box') mesh.add(new THREE.LineSegments(boxEdge, lineMat(col, 0.95)));
    else if (b.shape === 'cyl') mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(1, 1, 2, 36).rotateX(Math.PI / 2), 30), lineMat(col, 0.95)));
    else { const eq = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 64), std(col)); eq.rotation.x = Math.PI / 2; const mer = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 6, 64), std(col)); mesh.add(eq, mer); }   // 回転が見える線
  } else if (b.shape === 'box') {
    mat = std(col, { roughness: 0.4, metalness: 0.25 });
    mesh = new THREE.Mesh(boxGeo, mat);
    mesh.add(new THREE.LineSegments(boxEdge, lineMat('#1d2340', 0.55)));
  } else if (b.tire || b.shape === 'cyl') {
    /* 円柱（タイヤ）：軸は物体の z 軸。長さの半分を 1 とした形を、(r, r, hl) に引きのばす。回るのが見えるように模様をつける */
    mat = b.tire ? std('#2b2f36', { roughness: 0.8 }) : std(col, { roughness: 0.4, metalness: 0.2 });
    mesh = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 2, 36).rotateX(Math.PI / 2), mat);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 2.04, 24).rotateX(Math.PI / 2), b.tire ? std('#c9ced4', { metalness: 0.5 }) : std(col, { roughness: 0.3, metalness: 0.35 }));
    const sp1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 2.08), std(b.tire ? '#e8833a' : '#ffffff')), sp2 = sp1.clone(); sp2.rotation.z = Math.PI / 2;
    mesh.add(tire, hub, sp1, sp2); mesh.material = mat;
  } else if (b.att) {
    mat = std('#2b3040', { metalness: 0.5 }); mesh = new THREE.Mesh(sphereGeo, mat);
  } else if (b.shape === 'wheel') {
    mat = std('#d8dde3', { metalness: 0.35 });
    mesh = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.3, 32).rotateX(Math.PI / 2), mat);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.1, 8, 40), std(col, { metalness: 0.3 }));
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.6, 12).rotateX(Math.PI / 2), std('#4b535a'));
    mesh.add(disc, rim, axle);
    mesh.material = mat;
  } else {
    mat = b.rigid ? std('#ffffff', { map: spinTex, roughness: 0.35 }) : std(col, { roughness: 0.32 });
    mesh = new THREE.Mesh(sphereGeo, mat);
  }
  mesh.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
  g.add(mesh);
  if (b.fixed) { const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.07, 8, 40), std('#1d2340')); ring.rotation.x = Math.PI / 2; mesh.add(ring); }
  let sign = null;
  if (b.q) { sign = label(b.q > 0 ? '+' : '−', 'sign'); g.add(sign); }
  const drop = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, -1, 0)]), new THREE.LineDashedMaterial({ color: new THREE.Color(C('ink-3')), dashSize: 0.1, gapSize: 0.07 }));
  const dot = new THREE.Mesh(new THREE.RingGeometry(0.75, 1, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(C('ink-3')), transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
  dot.rotation.x = -Math.PI / 2;
  const deco = new THREE.Group(); deco.add(drop, dot);
  g.userData.deco = deco;
  const root = new THREE.Group(); root.add(g, deco);
  return { obj: root, body: g, mesh, mat, drop, dot, sign, col, mats: collectMats(mesh) };
}
function collectMats(o) { const m = []; o.traverse(c => { if (c.isMesh && c.material && c.material.emissive && !m.includes(c.material)) m.push(c.material); }); return m; }
function makeJoint(j) {
  const g = new THREE.Group(), mat = std('#2b3040', { metalness: 0.5, roughness: 0.3 });
  const pin = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), mat); g.add(pin);
  if (!j.ball) { const ax = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 10), mat); ax.rotation.x = Math.PI / 2; g.add(ax); }
  return { obj: g, mats: [mat], ownGeo: true };
}
function makeAnchor(a) {
  const g = new THREE.Group(), mat = std('#3a4266', { metalness: 0.35 });
  if (!a.auto) { const plate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.5), mat); plate.position.y = 0.11; plate.castShadow = true; g.add(plate); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 8), mat); st.position.y = 0.05; g.add(st); }
  const pin = new THREE.Mesh(new THREE.SphereGeometry(a.auto ? 0.06 : 0.075, 16, 12), mat); pin.castShadow = true; g.add(pin);
  return { obj: g, mats: [mat], ownGeo: true };
}
function makePulley(q) {
  const g = new THREE.Group(), mat = std('#cfd5db', { metalness: 0.4 });
  const wheel = new THREE.Group();
  wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.22, 36).rotateX(Math.PI / 2), mat));
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 8, 40), std('#6c757d', { metalness: 0.4 })));
  for (let k = 0; k < 3; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 0.24), std('#8a939b')); sp.rotation.z = k * Math.PI / 3; wheel.add(sp); }
  wheel.traverse(c => { if (c.isMesh) c.castShadow = true; });
  const bracket = new THREE.Mesh(cylY, std('#4b535a')), base = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.34), std('#3a4266'));
  g.add(wheel, bracket, base);
  return { obj: g, wheel, bracket, base, mats: collectMats(g) };
}
/* 柔らかい物体：まわりの玉の外側を通る球面のメッシュ（点は毎コマ玉に合わせて動かす） */
/* 描くための細かい球面（玉の数より細かい）。各点は、玉の作る三角形の中で、玉の位置をなめらかにまぜて決める */
const SOFT_MAP = {};
function softMap(lv) {
  if (SOFT_MAP[lv]) return SOFT_MAP[lv];
  const P = labIco(lv), Rn = labIco(lv + 2), out = [];
  const cen = P.F.map(f => { const c = [0, 1, 2].map(k => P.V[f[0]][k] + P.V[f[1]][k] + P.V[f[2]][k]), l = Math.hypot(...c); return c.map(x => x / l); });
  for (const d of Rn.V) {
    let bf = 0, bd = -2; for (let f = 0; f < cen.length; f++) { const q = cen[f][0] * d[0] + cen[f][1] * d[1] + cen[f][2] * d[2]; if (q > bd) { bd = q; bf = f; } }
    /* 三角形の平面への中心からの射影で、重心座標を求める */
    const [a, b, c] = P.F[bf].map(k => P.V[k]), n = cen[bf], den = n[0] * a[0] + n[1] * a[1] + n[2] * a[2], dd = n[0] * d[0] + n[1] * d[1] + n[2] * d[2], s = den / dd, p = d.map(x => x * s);
    const v0 = b.map((x, k) => x - a[k]), v1 = c.map((x, k) => x - a[k]), v2 = p.map((x, k) => x - a[k]), dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
    const d00 = dot(v0, v0), d01 = dot(v0, v1), d11 = dot(v1, v1), d20 = dot(v2, v0), d21 = dot(v2, v1), dn = d00 * d11 - d01 * d01, w1 = (d11 * d20 - d01 * d21) / dn, w2 = (d00 * d21 - d01 * d20) / dn, w0 = 1 - w1 - w2;
    out.push({ f: P.F[bf], w: [w0, w1, w2], k: 1 / s });
  }
  return (SOFT_MAP[lv] = { map: out, F: Rn.F });
}
function makeSoft(cen, i) {
  const SM = softMap(cen.softF ? 2 : 1), col = bodyCol(cen, i), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SM.map.length * 3), 3)); geo.setIndex(SM.F.flat());
  const mat = std(col, { roughness: 0.55 }), mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.frustumCulled = false;
  const g = new THREE.Group(); g.add(mesh);
  return { obj: g, mesh, mat, col, mats: [mat], ownGeo: true, geo };
}
function makeLink(l) {
  let mesh, mat;
  if (l.type === 'spring') { mat = std(C('q-spring') || '#d23ca5', { metalness: 0.35, roughness: 0.35 }); mesh = new THREE.Mesh(springGeo, mat); }
  else if (l.type === 'rod') { mat = std('#8a6a3a', { roughness: 0.6 }); mesh = new THREE.Mesh(cylY, mat); mesh.userData.rad = 0.032; }
  else { mat = std(Look3.dark ? '#d9c7a6' : '#6b5a3a', { roughness: 0.85 }); mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); }
  mesh.castShadow = true;
  const g = new THREE.Group(); g.add(mesh);
  return { obj: g, mesh, mat, mats: [mat], strKey: '' };
}
function makeSeg(sg) {
  const g = new THREE.Group();
  let mat, mesh;
  if (sg.belt !== undefined) {
    const tex = beltTex.clone(); tex.needsUpdate = true;
    mat = std('#ffffff', { map: tex, roughness: 0.8 });
    mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
    const rl = std('#8a939b', { metalness: 0.5 });
    const r1 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 16).rotateX(Math.PI / 2), rl), r2 = r1.clone();
    g.add(mesh, r1, r2);
    g.userData.rollers = [r1, r2]; g.userData.tex = tex;
  } else {
    mat = std(sg.mu > 0 ? '#c9a77a' : '#aac7dc', { roughness: 0.85 });
    mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
    g.add(mesh);
  }
  mesh.castShadow = true; mesh.receiveShadow = true;
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), lineMat('#1d2340', 0.6)); mesh.add(edges);
  const handles = new THREE.Group(); g.add(handles);
  return { obj: g, mesh, mat, handles, mats: [mat] };
}
function ribbonGeo(pts, z, hd) {
  const n = pts.length, pos = new Float32Array(n * 6), idx = [];
  pts.forEach(([x, y], i) => { pos.set([x, y, z - hd, x, y, z + hd], i * 6); if (i < n - 1) { const a = 2 * i; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function polyTube(points, r, segs) {
  /* 重なった点があると向きが決まらないので除く */
  points = points.filter((q, i) => i === 0 || q.distanceTo(points[i - 1]) > 1e-4);
  if (points.length < 2) return new THREE.BufferGeometry();
  const path = new THREE.CurvePath();
  for (let i = 0; i < points.length - 1; i++) path.add(new THREE.LineCurve3(points[i], points[i + 1]));
  return new THREE.TubeGeometry(path, segs || Math.max(2, points.length * 2), r, 6, false);
}

/* 真上から見た回転：pv（x, z）を通る縦の軸のまわりに obj を回す */
function yawObj(obj, ryDeg, pv) {
  const ps = (ryDeg || 0) * DEG, c = Math.cos(ps), s = Math.sin(ps);
  obj.rotation.set(0, ps, 0);
  obj.position.set(pv[0] - (pv[0] * c + pv[1] * s), 0, pv[1] - (-pv[0] * s + pv[1] * c));
}
function yawLocal(pt, ryDeg, pv) {
  const ps = (ryDeg || 0) * DEG, c = Math.cos(ps), s = Math.sin(ps), X = pt.x - pv[0], Z = pt.z - pv[1];
  return { x: pv[0] + X * c - Z * s, y: pt.y, z: pv[1] + X * s + Z * c };
}
const yawPlane = (ryDeg, pv) => { const ps = (ryDeg || 0) * DEG; return { n: [Math.sin(ps), 0, Math.cos(ps)], c: [pv[0], 0, pv[1]] }; };
/* 絵：いまの置き方（形から世界へ）を、物の置き方にかさねる */
function crsObj(obj, o, kind) {
  const F = crsRbOn(o) && !(kind === 'curve' && o.mvM) ? crsFrameOf(crsBody(o, kind).sf) : crsStatic(o, kind); if (!F) return;
  const q0 = [obj.quaternion.x, obj.quaternion.y, obj.quaternion.z, obj.quaternion.w], p0 = [obj.position.x, obj.position.y, obj.position.z];
  const q = qmul(F.q, q0), p = crsW(F, p0); obj.quaternion.set(q[0], q[1], q[2], q[3]); obj.position.set(p[0], p[1], p[2]);
}
/* 厚みを見せる：面を表と裏にずらし、ふちを側面でふさいだ 1 つの立体にする */
function crsSolidGeo(src, th) {
  const P = src.attributes.position.array, nV = P.length / 3, ix = src.index ? Array.from(src.index.array) : Array.from({ length: nV }, (_, i) => i);
  const canon = new Map(), cid = new Int32Array(nV), pts = [];
  for (let i = 0; i < nV; i++) {
    const k = Math.round(P[3 * i] * 1e4) + ',' + Math.round(P[3 * i + 1] * 1e4) + ',' + Math.round(P[3 * i + 2] * 1e4);
    let c = canon.get(k); if (c === undefined) { c = pts.length; canon.set(k, c); pts.push([P[3 * i], P[3 * i + 1], P[3 * i + 2]]); } cid[i] = c;
  }
  const N = pts.length, nrm = pts.map(() => [0, 0, 0]), tris = [], edges = new Map();
  for (let f = 0; f + 2 < ix.length; f += 3) {
    const a = cid[ix[f]], b = cid[ix[f + 1]], c = cid[ix[f + 2]]; if (a === b || b === c || a === c) continue;
    tris.push([a, b, c]);
    const A = pts[a], B = pts[b], Cc = pts[c], fn = cross([B[0] - A[0], B[1] - A[1], B[2] - A[2]], [Cc[0] - A[0], Cc[1] - A[1], Cc[2] - A[2]]);
    for (const v of [a, b, c]) { nrm[v][0] += fn[0]; nrm[v][1] += fn[1]; nrm[v][2] += fn[2]; }
    for (const [u, w] of [[a, b], [b, c], [c, a]]) { const k = u < w ? u + '|' + w : w + '|' + u; const e = edges.get(k); if (e) e.n++; else edges.set(k, { u, w, n: 1 }); }
  }
  const h = th / 2, pos = [], idx = [];
  for (const sg of [1, -1]) for (let v = 0; v < N; v++) { const n = nrm[v], m = Math.hypot(n[0], n[1], n[2]) || 1; pos.push(pts[v][0] + n[0] / m * h * sg, pts[v][1] + n[1] / m * h * sg, pts[v][2] + n[2] / m * h * sg); }
  for (const [a, b, c] of tris) idx.push(a, b, c, N + a, N + c, N + b);
  for (const e of edges.values()) {
    if (e.n !== 1) continue;
    const base = pos.length / 3, q = [e.u, e.w, N + e.w, N + e.u];
    for (const v of q) pos.push(pos[3 * v], pos[3 * v + 1], pos[3 * v + 2]);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function crsThick(parent, mesh, o) {
  const th = o.th || 0, geo = mesh.geometry, key = th + '|' + (geo && geo.uuid) + '|' + (geo && geo.attributes.position ? geo.attributes.position.count : 0);
  if (parent.userData.thKey === key) { for (const m of parent.userData.thM || []) m.visible = mesh.visible; return; }
  parent.userData.thKey = key;
  for (const c of parent.userData.thM || []) { parent.remove(c); c.geometry.dispose(); }
  parent.userData.thM = [];
  if (th < 0.004 || !geo || !geo.attributes.position || !geo.attributes.position.count) return;
  const m = new THREE.Mesh(crsSolidGeo(geo, th), mesh.material); m.castShadow = true; m.receiveShadow = true;
  m.position.copy(mesh.position); m.quaternion.copy(mesh.quaternion); m.scale.copy(mesh.scale); m.visible = mesh.visible; m.userData.ref = mesh.userData.ref;
  parent.add(m); parent.userData.thM.push(m);
}
/* 調べる欄：傾き・質量・厚み・回り方 */
function crsCtl(it, add, box, kind) {
  const s = R.s, fresh = () => { if (!s.t) { it._sb = null; it._b = null; } R.ver++; R.dirty = true; };
  const tilt = (k, v) => { if (!it.tpv && kind !== 'fsurf') it.tpv = crsPivot(it, kind).map(x => +x.toFixed(4)); it[k] = v || undefined; if (it.mvM && v && !it.mvRot) { it.mvRot = true; it.mvFall = true; } fresh(); };
  add({ key: 'rx', label: '傾き（x 軸のまわり。左右に向いた軸で前後に傾ける）', sym: 'θₓ', unit: '°', min: -90, max: 90, step: 1 }, +(it.rx || 0).toFixed(1), v => tilt('rx', v));
  add({ key: 'rw', label: '回転（y 軸のまわり。縦の軸で回す）', sym: 'θᵧ', unit: '°', min: -180, max: 180, step: 1 }, +(it.rw || 0).toFixed(1), v => tilt('rw', v));
  add({ key: 'rz', label: '傾き（z 軸のまわり。手前に向いた軸で左右に傾ける）', sym: 'θ_z', unit: '°', min: -180, max: 180, step: 1 }, +(it.rz || 0).toFixed(1), v => tilt('rz', v));
  if (kind === 'seg') return;
  if (!it.mvM) {
    add({ key: 'rbM', label: '質量（0 なら動かないコース。重さを与えると剛体として動く）', sym: 'M', unit: 'kg', min: 0, max: 50, step: 0.1 }, it.rbM || 0, v => { it.rbM = v || undefined; fresh(); inspector(); });
    add({ key: 'th', label: '厚み', sym: 't', unit: 'm', min: 0, max: 0.3, step: 0.005 }, it.th || 0, v => { it.th = v || undefined; });
  }
  const rigid = it.mvM ? cartRot(it) : it.rbM > 0;
  if (!rigid) return;
  box.append(seg('回り方', [{ label: '自由に', value: '' }, { label: 'x 軸', value: 'x' }, { label: 'y 軸', value: 'y' }, { label: 'z 軸', value: 'z' }], it.fixAx || '', v => { labPush(); it.fixAx = v || undefined; fresh(); inspector(); }));
  box.append(h('p', { class: 'note', text: it.fixAx ? `重心を通る ${it.fixAx} 軸のまわりにだけ回ります（軸は空間に固定。回転台・シーソー・回るお椀など）。` : 'どの向きにも傾いたり転がったりします。' }));
  const ws = it.mvM ? [['w0x', 'x'], ['w0y', 'y']] : [['w0x', 'x'], ['w0y', 'y'], ['w0z', 'z']];
  for (const [k, a] of ws) if (!it.fixAx || it.fixAx === a) add({ key: k, label: `はじめの角速度（${a} 軸のまわり）`, sym: 'ω_' + a, unit: 'rad/s', min: -20, max: 20, step: 0.1 }, it[k] || 0, v => { it[k] = v || undefined; fresh(); });
  if (it.rbM > 0) box.append(h('p', { class: 'note', text: `面に一様に質量 ${fmt(it.rbM, 3)} kg が広がった、厚さ ${fmt(it.th || 0, 3)} m の剛体として動きます（重心・慣性モーメントは形から計算）。` }));
}

/* 回す輪：どの部品も x・y・z 軸のまわりに回せる（コースは傾けたときの中心のまわり） */
function crsRgAxes(ref) {
  const it = ref && labGet(R.s, ref); if (!it) return {};
  if (ref.kind === 'fsurf' && R.fsPt && R.fsPt.id === it.id) return {};
  if (['body', 'seg', 'curve', 'fsurf'].includes(ref.kind)) return { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  return {};
}
function crsRgRotate(ref, a, th) {
  const it = labGet(R.s, ref); if (!it || !th) return false;
  if (ref.kind === 'body') return false;
  if (!['seg', 'curve', 'fsurf'].includes(ref.kind)) return false;
  crsTurn(it, ref.kind, a, th); if (!R.s.t) { it._sb = null; it._b = null; } return true;
}
function makeCurve(c) {
  const g = new THREE.Group();
  const mat = std(c.mvM ? '#b8925e' : '#9aa4ad', { metalness: 0.4, roughness: 0.4, side: THREE.DoubleSide });
  const ribbon = new THREE.Mesh(new THREE.BufferGeometry(), mat); ribbon.castShadow = true; ribbon.receiveShadow = true;
  const railMat = std('#3e464e', { metalness: 0.5 });
  const rail1 = new THREE.Mesh(new THREE.BufferGeometry(), railMat), rail2 = new THREE.Mesh(new THREE.BufferGeometry(), railMat);
  const handles = new THREE.Group(), cart = new THREE.Group();
  const lathe = new THREE.Mesh(new THREE.BufferGeometry(), mat); lathe.castShadow = true; lathe.receiveShadow = true; lathe.visible = false;
  g.add(ribbon, rail1, rail2, handles, cart, lathe);
  return { obj: g, ribbon, rail1, rail2, handles, cart, lathe, mat, mats: [mat, railMat], key: '', ownGeo: true };
}
function makeFsurf(f) {
  const g = new THREE.Group(), mat = std('#9fb3c4', { metalness: 0.3, roughness: 0.45, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); mesh.castShadow = true; mesh.receiveShadow = true;
  const wire = new THREE.LineSegments(new THREE.BufferGeometry(), lineMat('#3e5568', 0.45));
  const water = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x3b8fd6, transparent: true, opacity: 0.55, roughness: 0.15, depthWrite: false, side: THREE.DoubleSide }));
  const handles = new THREE.Group();
  g.add(mesh, wire, water, handles);
  return { obj: g, mesh, wire, water, handles, mat, mats: [mat], key: '', wkey: '' };
}
function fsGeo(f) {
  const sm = fsSamples(f), GS = sm.GS, GT = sm.GT, pos = new Float32Array(sm.P), idx = [];
  for (let j = 0; j < GT - 1; j++) for (let i = 0; i < GS - 1; i++) { const a = j * GS + i, b = a + 1, c = a + GS, d = c + 1; idx.push(a, c, b, b, c, d); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  /* 制御点を通る線 */
  const L = [], P = sm.P, S = sm.S;
  for (let j = 0; j < GT; j += S) for (let i = 0; i < GS - 1; i++) { const a = j * GS + i; L.push(P[3 * a], P[3 * a + 1], P[3 * a + 2], P[3 * a + 3], P[3 * a + 4], P[3 * a + 5]); }
  for (let i = 0; i < GS; i += S) for (let j = 0; j < GT - 1; j++) { const a = j * GS + i, b = a + GS; L.push(P[3 * a], P[3 * a + 1], P[3 * a + 2], P[3 * b], P[3 * b + 1], P[3 * b + 2]); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(L, 3));
  return [geo, wg];
}
function fsWaterGeo(f) {
  const sm = fsSamples(f), GS = sm.GS, GT = sm.GT, P = sm.P, pos = [];
  for (const B of f._pools ? f._pools.values() : []) {
    if (!(B.V > 0) || !B.cnt) continue;
    const L = B.lvl + 0.003, inn = k => B.rank[k] >= 0 && B.rank[k] < B.cnt;
    for (let j = 0; j < GT - 1; j++) for (let i = 0; i < GS - 1; i++) {
      const a = j * GS + i, b = a + 1, c = a + GS, d = c + 1, n = inn(a) + inn(b) + inn(c) + inn(d);
      if (n < 3) continue;
      const V = k => [P[3 * k], L, P[3 * k + 2]];
      pos.push(...V(a), ...V(c), ...V(b), ...V(b), ...V(c), ...V(d));
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
function makeRail(rl) {
  const g = new THREE.Group(), metal = std('#9aa4ad', { metalness: 0.7, roughness: 0.3 });
  const r1 = new THREE.Mesh(cylY, metal), r2 = new THREE.Mesh(cylY, metal), top = new THREE.Mesh(cylY, metal);
  const res = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.14), std('#d9b24a'));
  const rod = new THREE.Mesh(cylY, std('#c56a2a', { metalness: 0.6 }));
  rod.castShadow = true;
  const lab = label('', 'tag'), resLab = label('', 'tag');
  g.add(r1, r2, top, res, rod, lab, resLab);
  return { obj: g, r1, r2, top, res, rod, lab, resLab, mats: [metal] };
}
function makeTank(t) {
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.16, roughness: 0.1, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide });
  const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0), glass);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0)), lineMat(Look3.dark ? '#aac8e1' : '#50738f', 0.9));
  const wmat = new THREE.MeshStandardMaterial({ color: 0x3b8fd6, transparent: true, opacity: 0.42, roughness: 0.15, depthWrite: false });
  const water = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0), wmat);
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 24, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0), new THREE.MeshStandardMaterial({ color: 0x9ed4ff, transparent: true, opacity: 0.55, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false }));
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.04, 16).rotateZ(Math.PI / 2), std('#22303b'));
  const legs = new THREE.Group();
  const lab = label('', 'tag');
  g.add(box, edges, water, surf, hole, legs, lab);
  return { obj: g, box, edges, water, surf, hole, legs, lab, mats: [], ownGeo: true };
}
function makeGate(q) {
  const g = new THREE.Group(), dark = std('#2b3138', { roughness: 0.6 });
  const ends = [0, 1].map(() => new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.13), dark));
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(C('q-force')), transparent: true, opacity: 0.85 }));
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshBasicMaterial({ visible: false }));
  const lab = label('', 'tag');
  g.add(...ends, beam, hit, lab);
  return { obj: g, ends, beam, hit, lab, mats: [dark], key: '' };
}
function makeFaucet(f) {
  const g = new THREE.Group(), metal = std('#aab3bb', { metalness: 0.7, roughness: 0.25 });
  const pipe = new THREE.Mesh(new THREE.BufferGeometry(), metal); pipe.castShadow = true;
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.1), std('#3d7bd9'));
  const lab = label('', 'tag');
  g.add(pipe, handle, lab);
  return { obj: g, pipe, handle, lab, mats: [metal], key: '' };
}
function makeZone(z) {
  const g = new THREE.Group();
  const hasE = vlen(z.E) > 0, col = new THREE.Color(hasE ? C('q-force') : C('q-mag'));
  const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide });
  const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0), mat);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0)), new THREE.LineDashedMaterial({ color: col, dashSize: 0.05, gapSize: 0.035 }));
  edges.computeLineDistances();
  const arrows = new THREE.Group(), lab = label('', 'tag');
  g.add(box, edges, arrows, lab);
  return { obj: g, box, edges, arrows, lab, mat, mats: [], col };
}
/* 壁・一様な場のしるし・回転軸 */
function buildEnvDeco() {
  dropLabels(envGroup); envGroup.clear();
  const p = R.p, wm = new THREE.MeshStandardMaterial({ color: new THREE.Color(C('accent')), transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
  const panel = (w, hh, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), wm); m.position.set(x, y, z); m.rotation.y = ry; envGroup.add(m); const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(w, hh)), lineMat(C('ink-2'), 0.6)); e.position.copy(m.position); e.rotation.copy(m.rotation); envGroup.add(e); };
  if (p.walls) { panel(2 * ZW, LAB_H, 0, LAB_H / 2, 0, Math.PI / 2); panel(2 * ZW, LAB_H, LAB_W, LAB_H / 2, 0, Math.PI / 2); }
  if (p.wallsZ) { panel(LAB_W, LAB_H, LAB_W / 2, LAB_H / 2, -ZW, 0); panel(LAB_W, LAB_H, LAB_W / 2, LAB_H / 2, ZW, 0); }
  if (p.fld) {
    const add = (vec, col) => {
      const m = vlen(vec); if (!m) return;
      const dir = new THREE.Vector3(...vec).normalize();
      for (const x of [1, 3.5, 6, 8.5]) for (const y of [1, 3, 5]) for (const z of [-2, 0, 2]) {
        const a = new THREE.ArrowHelper(dir, new THREE.Vector3(x, y, z).addScaledVector(dir, -0.4), 0.8, new THREE.Color(col), 0.22, 0.12);
        a.line.material.transparent = true; a.line.material.opacity = 0.4; a.cone.material.transparent = true; a.cone.material.opacity = 0.4;
        envGroup.add(a);
      }
    };
    add([p.Ex, p.Ey, p.Ez], C('q-force')); add([p.Bx, p.By, p.Bz], C('q-mag'));
  }
  if (p.om) {
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(p.oax, 0, 0), new THREE.Vector3(p.oax, LAB_H + 0.6, 0)]), new THREE.LineDashedMaterial({ color: new THREE.Color(C('q-pos')), dashSize: 0.2, gapSize: 0.12 }));
    l.computeLineDistances(); envGroup.add(l);
    const pts = []; for (let k = 0; k <= 40; k++) { const a = 0.2 + k / 40 * 1.6 * Math.PI; pts.push(new THREE.Vector3(p.oax + 0.45 * Math.cos(a), LAB_H + 0.4, 0.45 * Math.sin(a))); }
    envGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat(C('q-pos'))));
    envGroup.add(label(`回転軸　ω ＝ ${fmt(p.om, 3)} rad/s`, 'tag', new THREE.Vector3(p.oax, LAB_H + 0.8, 0)));
  }
  floorMesh.visible = !!p.floor; gridGroup.visible = true;
  gridGroup.children.forEach(c => { c.material.opacity = p.floor ? 1 : 0.35; c.material.transparent = !p.floor; });
}

/* ----- 毎回の更新 ----- */
const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _w = new THREE.Vector3();
function placeCyl(mesh, a, b, rad) {
  _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = _v.length() || 1e-6;
  mesh.position.set(a[0], a[1], a[2]); mesh.quaternion.setFromUnitVectors(UP, _v.divideScalar(L)); mesh.scale.set(rad, L, rad);
}
function isSel(kind, id) { return R.sel && R.sel.kind === kind && R.sel.id === id; }
function isDelHover(kind, id) { return R.tool === 'del' && R.hover && R.hover.kind === kind && R.hover.id === id; }
function isLinkHover(kind, id) { return LINKT.includes(R.tool) && R.hover && ENDK.includes(R.hover.kind) && R.hover.kind === kind && R.hover.id === id; }
function isPend(kind, id) { return (R.pend && R.pend.kind === kind && R.pend.id === id) || R.pendVia.some(v => v.kind === kind && v.id === id); }
const hiCol = new THREE.Color(), selCol = new THREE.Color(), delCol = new THREE.Color();
function highlight(v) {
  const sel = isSel(v.kind, v.id) || isPend(v.kind, v.id) || isLinkHover(v.kind, v.id), del = isDelHover(v.kind, v.id);
  for (const m of v.mats || []) { if (!m.emissive) continue; m.emissive.copy(del ? delCol : sel ? selCol : hiCol.setRGB(0, 0, 0)); m.emissiveIntensity = del || sel ? 0.55 : 0; }
  return { sel, del };
}
function syncViews() {
  const s = R.s, p = R.p;
  selCol.set(C('q-vel')); delCol.set(C('q-force'));
  if (!handleMat) handleMat = std('#ffffff', { emissive: new THREE.Color(C('q-vel')), emissiveIntensity: 0.45 });
  let dTmax = 0; if (p.heatc) for (const b of s.bodies) if (!b.fixed) dTmax = Math.max(dTmax, labDT(b));
  s.bodies.forEach((b, i) => {
    const v = views.get(vkey('body', b.id)); if (!v) return;
    v.body.position.set(b.x, b.y, b.z);
    /* 温度の上がり：いちばん上がった物体をまっ赤にして、ほかはその割合で色をまぜる */
    { const on = p.heatc && dTmax > 0 && !b.fixed && v.mat && v.col, fr = on ? Math.min(1, labDT(b) / dTmax) : 0, key = on ? fr.toFixed(3) : '';
      if (v._hk !== key) { v._hk = key; if (v.mat && v.col) v.mat.color.set(on ? mixHex(v.col, '#e5341d', fr) : v.col); }
      if (on && labDT(b) > 0) { if (!v.tlab) { v.tlab = label('', 'tag'); v.obj.add(v.tlab); } v.tlab.visible = true; v.tlab.position.set(b.x, b.y + labHY(b) + 0.25, b.z); const tx = `＋${fmt(labDT(b), 2)} K`; if (v.tlab.element.textContent !== tx) v.tlab.element.textContent = tx; }
      else if (v.tlab) v.tlab.visible = false; }
    v.body.quaternion.set(b.qt[0], b.qt[1], b.qt[2], b.qt[3]);
    if (b.shape === 'box') v.mesh.scale.set(labHX(b), labHY(b), labHZ(b));
    else if (b.shape === 'cyl') v.mesh.scale.set(b.r, b.r, labCylH(b));
    else v.mesh.scale.setScalar(b.r);
    if (v.sign) v.sign.position.set(0, 0, 0);
    const show = p.drop && p.floor && b.y > b.r + 0.05 && !b.fixed;
    v.drop.visible = v.dot.visible = show;
    if (show) {
      const a = v.drop.geometry.attributes.position.array; a[0] = b.x; a[1] = b.y - b.r; a[2] = b.z; a[3] = b.x; a[4] = 0.003; a[5] = b.z;
      v.drop.geometry.attributes.position.needsUpdate = true; v.drop.computeLineDistances(); v.drop.geometry.computeBoundingSphere();
      v.dot.position.set(b.x, 0.004, b.z); v.dot.scale.setScalar(Math.max(0.06, b.r * 0.7));
    }
    highlight(v);
  });
  for (const a of s.anchors) { const v = views.get(vkey('anchor', a.id)); if (v) { v.obj.position.set(a.x, a.y, a.z); highlight(v); } }
  for (const j of s.joints || []) {
    const v = views.get(vkey('joint', j.id)), P = labJPoint(s, j); if (!v || !P) continue;
    v.obj.position.set(P[0], P[1], P[2]);
    const A = labPos(s, j.a), a1 = labJ3V(j.ax || [0, 0, 1]), ax = labJ3Rot(A, j.a) ? qrot(A.qt, a1[0], a1[1], a1[2]) : a1;
    v.obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(ax[0], ax[1], ax[2]).normalize());
    { const Wb = j.b.kind === 'body' ? labPos(s, j.b) : null; v.obj.scale.set(1, 1, Wb && Wb.tire ? Math.max(0.2, 2.3 * labCylH(Wb) / 0.22) : 1); }
    highlight(v);
  }
  for (const q of s.pulleys) {
    const v = views.get(vkey('pulley', q.id)); if (!v) continue;
    v.obj.position.set(q.x, q.y, q.z); v.wheel.scale.set(q.r, q.r, 1);
    const m = LAB_MOUNT[q.mount] || [0, 1], L = q.r + 0.3;
    placeCyl(v.bracket, [0, 0, 0], [m[0] * L, m[1] * L, 0], 0.035);
    v.base.position.set(m[0] * L, m[1] * L, 0); v.base.rotation.z = Math.atan2(m[1], m[0]) - Math.PI / 2;
    highlight(v);
  }
  for (const l of s.links) {
    const v = views.get(vkey('link', l.id)); if (!v) continue;
    highlight(v);
    if (l.type === 'string') { updateString(v, l); continue; }
    const A = labPos(s, l.a), B = labPos(s, l.b); if (!A || !B) { v.obj.visible = false; continue; }
    v.obj.visible = true;
    _v.set(B.x - A.x, B.y - A.y, B.z - A.z); const L = _v.length() || 1e-6;
    v.mesh.position.set(A.x, A.y, A.z); v.mesh.quaternion.setFromUnitVectors(UP, _v.divideScalar(L));
    if (l.type === 'spring') v.mesh.scale.set(1, L, 1); else v.mesh.scale.set(v.mesh.userData.rad, L, v.mesh.userData.rad);
  }
  for (const sg of s.segs) {
    const v = views.get(vkey('seg', sg.id)); if (!v) continue;
    const dx = sg.x2 - sg.x1, dy = sg.y2 - sg.y1, L = Math.hypot(dx, dy) || 1e-6, ang = Math.atan2(dy, dx);
    const T = sg.belt !== undefined ? 0.2 : 0.07;
    let nx = -dy / L, ny = dx / L; if (ny < 0 || (Math.abs(ny) < 1e-6 && nx < 0)) { nx = -nx; ny = -ny; }
    const off = Math.abs(dx) >= Math.abs(dy) * 0.3 ? -T / 2 : 0;
    v.mesh.position.set((sg.x1 + sg.x2) / 2 + nx * off, (sg.y1 + sg.y2) / 2 + ny * off, sg.z);
    v.mesh.rotation.set(0, 0, ang); v.mesh.scale.set(L, T, sg.d);
    yawObj(v.obj, sg.ry, segPv(sg)); crsObj(v.obj, sg, 'seg');
    if (sg.belt !== undefined) {
      const [r1, r2] = v.obj.userData.rollers;
      for (const [rr, x, y] of [[r1, sg.x1, sg.y1], [r2, sg.x2, sg.y2]]) { rr.position.set(x + nx * off, y + ny * off, sg.z); rr.scale.set(1, 1, sg.d + 0.04); }
      const tex = v.obj.userData.tex; tex.repeat.set(L / 0.6, 1); tex.offset.x = -((s.t || 0) * sg.belt / 0.6) % 1;
    } else v.mat.color.set(sg.sig > 0 ? '#ef8a8d' : sg.sig < 0 ? '#86aef0' : sg.mu > 0 ? '#c9a77a' : '#aac7dc');
    const { sel } = highlight(v);
    v.handles.clear();
    if (sel && R.tool === 'select') for (const [x, y, part] of [[sg.x1, sg.y1, 'p1'], [sg.x2, sg.y2, 'p2']]) { const hd = new THREE.Mesh(handleGeo, handleMat); hd.scale.setScalar(0.09); hd.position.set(x, y, sg.z); hd.userData.ref = { kind: 'seg', id: sg.id, end: part }; v.handles.add(hd); }
  }
  for (const c of s.curves) {
    const v = views.get(vkey('curve', c.id)); if (!v) continue;
    const mvX = c.mvX || 0, mvY = c.mvDy || 0, HP = c.mvM ? cartHome(c) : c.pts, key = HP.map(q => q[0].toFixed(4) + ',' + q[1].toFixed(4)).join(';') + (cartRot(c) ? 'R' : '') + '|' + c.z + '|' + c.d + '|' + (c.mvM ? 1 : 0) + (c.mvFall ? 'f' : '') + '|' + (c.rev && !c.mvM ? 'r' + (c.ax ?? '') : '') + (c.noWheels ? 'n' : '') + (R.p.mvlab === false ? 'L' : '');
    if (key !== v.key) {
      v.key = key;
      const poly = labCurvePoly({ pts: HP });
      v.ribbon.geometry.dispose(); v.ribbon.geometry = ribbonGeo(poly.pts, c.z, c.d / 2);
      const P = z => poly.pts.map(([x, y]) => new THREE.Vector3(x, y, z));
      v.rail1.geometry.dispose(); v.rail1.geometry = polyTube(P(c.z - c.d / 2), 0.03);
      v.rail2.geometry.dispose(); v.rail2.geometry = polyTube(P(c.z + c.d / 2), 0.03);
      dropLabels(v.cart); v.cart.clear();
      if (c.mvM) {
        const pts = poly.pts, yb = Math.max(0, Math.min(...pts.map(q => q[1])) - 0.05), shape = new THREE.Shape();
        if (cartRot(c)) { const CL = cartLoopPts(pts, true); shape.moveTo(CL[0][0], CL[0][1]); for (const q of CL.slice(1, -1)) shape.lineTo(q[0], q[1]); shape.closePath(); }   // 回転する台：当たり方と同じ形（底の厚み 5 cm）
        else { const CL = cartLoopPts(pts, false); shape.moveTo(CL[0][0], CL[0][1]); for (const q of CL.slice(1, -1)) shape.lineTo(q[0], q[1]); shape.closePath(); }   // 当たり方と同じ形（曲線の下は中身のつまった台）
        const solid = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: c.d * 0.96, bevelEnabled: false }).translate(0, 0, c.z - c.d * 0.48), std('#cfa874', { roughness: 0.7 }));
        solid.castShadow = true; v.cart.add(solid);
        const xs = pts.map(q => q[0]);
        if (!c.mvFall && !c.noWheels) for (const xx of [Math.min(...xs) + 0.25, Math.max(...xs) - 0.25]) for (const zz of [c.z - c.d * 0.52, c.z + c.d * 0.52]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 16).rotateX(Math.PI / 2), std('#3a3f45')); wh.position.set(xx, Math.max(0.1, Math.min(yb + 0.12, Math.min(...pts.map(q => q[1])) - 0.05) + 0.02), zz); v.cart.add(wh); }
        if (R.p.mvlab !== false) v.cart.add(label(`台 ${fmt(c.mvM, 3)} kg`, 'tag', new THREE.Vector3((Math.min(...xs) + Math.max(...xs)) / 2, yb + 0.35, c.z + c.d / 2)));
        tag(v.cart, { kind: 'curve', id: c.id });
      }
      tag(v.ribbon, { kind: 'curve', id: c.id }); tag(v.rail1, { kind: 'curve', id: c.id }); tag(v.rail2, { kind: 'curve', id: c.id });
      /* 回転面：断面を縦の軸のまわりに回した面 */
      const rev = !!c.rev && !c.mvM;
      v.ribbon.visible = v.rail1.visible = v.rail2.visible = !rev; v.lathe.visible = rev;
      if (rev) {
        const ax = c.ax ?? crvPv(c)[0], rp = labRevPoly(c).pts.map(([x, y]) => new THREE.Vector2(Math.max(0, x - ax), y));
        v.lathe.geometry.dispose(); v.lathe.geometry = new THREE.LatheGeometry(rp, 72); v.lathe.position.set(ax, 0, c.z);
        tag(v.lathe, { kind: 'curve', id: c.id });
      }
    }
    {
      const P = c._pool, g = c._pg, has = !!(P && g && g.ok && P.V > 1e-7);
      if (!v.water) { v.water = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x3b8fd6, transparent: true, opacity: 0.5, roughness: 0.15, depthWrite: false, side: THREE.DoubleSide })); v.obj.add(v.water); v.mats.push(v.water.material); v.caps = new THREE.Group(); v.obj.add(v.caps); }
      v.water.visible = has;
      const wk = has ? P.y.toFixed(3) + '|' + key : '';
      if (has && v.wkey !== wk) {
        v.wkey = wk;
        const sp = poolSpan(g, P.y);
        v.water.geometry.dispose();
        if (g.rev) {
          const pts = []; const ax = g.ax;
          if (g.P[0][0] - ax < 0.08) pts.push(new THREE.Vector2(0, g.P[0][1]));
          for (const q of sp.pts.slice(1, -1)) pts.push(new THREE.Vector2(Math.max(0, q[0] - ax), q[1]));
          pts.push(new THREE.Vector2(Math.max(0, sp.xr - ax), P.y), new THREE.Vector2(0, P.y));
          v.water.geometry = new THREE.LatheGeometry(pts, 64); v.water.position.set(ax, 0, c.z);
        } else {
          const sh = new THREE.Shape(); sh.moveTo(sp.pts[0][0], sp.pts[0][1]); for (const q of sp.pts.slice(1)) sh.lineTo(q[0], q[1]); sh.closePath();
          v.water.geometry = new THREE.ExtrudeGeometry(sh, { depth: c.d * 0.98, bevelEnabled: false }).translate(0, 0, -c.d * 0.49); v.water.position.set(0, 0, c.z);
        }
      }
      /* 両はしの透明な壁（水がたまるとき） */
      const ck = has && !g.rev ? key + '|' + g.hmax : '';
      if (v.ckey !== ck) {
        v.ckey = ck; v.caps.traverse(o => { if (o.geometry) o.geometry.dispose(); }); v.caps.clear();
        if (ck) {
          const sp = g.span, sh = new THREE.Shape(); sh.moveTo(sp.pts[0][0], sp.pts[0][1]); for (const q of sp.pts.slice(1)) sh.lineTo(q[0], q[1]); sh.closePath();
          const gm = new THREE.ShapeGeometry(sh), mt = new THREE.MeshStandardMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });
          for (const zz of [c.z - c.d / 2, c.z + c.d / 2]) { const m = new THREE.Mesh(gm, mt); m.position.z = zz; v.caps.add(m); }
        }
      }
    }
    if (c.rev && !c.mvM) { v.obj.rotation.set(0, 0, 0); v.obj.position.set(0, 0, 0); }
    else if (c.ry && !c.mvM) yawObj(v.obj, c.ry, crvPv(c));
    else if (cartRot(c)) { const b = c3(c), r0 = qrot(b.qt, b.x0, b.y0, b.z0); v.obj.quaternion.set(b.qt[0], b.qt[1], b.qt[2], b.qt[3]); v.obj.position.set(b.x - r0[0], b.y - r0[1], b.z - r0[2]); }   // 立体の台：形は「はじめの位置」で作り、重心のまわりに回して置く
    else { v.obj.rotation.set(0, 0, 0); v.obj.position.set(mvX, mvY, 0); }
    if (!c.mvM) { crsObj(v.obj, c, 'curve'); crsThick(v.obj, c.rev ? v.lathe : v.ribbon, c); }
    v.mat.color.set(c.mvM ? '#b8925e' : c.rbM > 0 ? '#c79a62' : '#9aa4ad');
    { const rv = !!c.rev && !c.mvM; if (v.mat.transparent !== rv) { v.mat.transparent = rv; v.mat.opacity = rv ? 0.5 : 1; v.mat.depthWrite = !rv; v.mat.needsUpdate = true; } }
    const { sel } = highlight(v);
    v.handles.clear();
    if (sel && R.tool === 'select') HP.forEach(([x, y], i) => { const hd = new THREE.Mesh(handleGeo, handleMat); hd.scale.setScalar(0.08); hd.position.set(x, y, c.z); hd.userData.ref = { kind: 'curve', id: c.id, cp: i }; v.handles.add(hd); });
  }
  for (const f of s.fsurfs || []) {
    const v = views.get(vkey('fsurf', f.id)); if (!v) continue;
    const sm = fsSamples(f), key = sm.key;
    if (key !== v.key) { v.key = key; const [g1, g2] = fsGeo(f); v.mesh.geometry.dispose(); v.mesh.geometry = g1; v.wire.geometry.dispose(); v.wire.geometry = g2; tag(v.mesh, { kind: 'fsurf', id: f.id }); tag(v.wire, { kind: 'fsurf', id: f.id }); v.hk = ''; }
    v.obj.position.set(f.x, 0, f.z); v.obj.rotation.set(0, (f.ry || 0) * DEG, 0); crsObj(v.obj, f, 'fsurf'); crsThick(v.obj, v.mesh, f);
    v.mat.color.set(f.sig > 0 ? '#ef8a8d' : f.sig < 0 ? '#86aef0' : '#9fb3c4');
    let wk = ''; if (f._pools) for (const B of f._pools.values()) wk += B.seed + ':' + (B.V > 0 ? B.lvl.toFixed(3) + '/' + B.cnt : 0) + ';';
    if (wk !== v.wkey) { v.wkey = wk; v.water.geometry.dispose(); v.water.geometry = fsWaterGeo(f); }
    const { sel } = highlight(v);
    const pk = R.fsPt && R.fsPt.id === f.id ? R.fsPt.i : -1, hk = sel && R.tool === 'select' ? key + '|' + pk : '';
    if (hk !== v.hk) {
      v.hk = hk; v.handles.clear();
      if (hk) for (let k = 0; k < f.nx * f.nz; k++) {
        const on = k === pk;
        const hd = new THREE.Mesh(handleGeo, on ? std('#ffb000', { emissive: new THREE.Color('#ffb000'), emissiveIntensity: 0.5 }) : handleMat);
        hd.scale.setScalar(on ? 0.085 : 0.065); hd.position.set(f.ps[3 * k], f.ps[3 * k + 1], f.ps[3 * k + 2]);
        hd.userData.ref = { kind: 'fsurf', id: f.id, cp: k }; v.handles.add(hd);
      }
    }
  }
  for (const rl of s.rails) {
    const v = views.get(vkey('rail', rl.id)); if (!v) continue;
    const th = rl.ang * DEG, d = [Math.cos(th), Math.sin(th), 0], nrm = [-Math.sin(th), Math.cos(th), 0], hw = rl.w / 2;
    const P = (s0, o) => [rl.x + d[0] * s0 + nrm[0] * o, rl.y + d[1] * s0 + nrm[1] * o, rl.z];
    placeCyl(v.r1, P(0, -hw), P(rl.len, -hw), 0.025); placeCyl(v.r2, P(0, hw), P(rl.len, hw), 0.025);
    placeCyl(v.top, P(rl.len, -hw), P(rl.len, hw), 0.02);
    const pr = P(rl.len, 0); v.res.position.set(pr[0], pr[1], pr[2]); v.res.rotation.z = th + Math.PI / 2;
    placeCyl(v.rod, P(rl.s, -hw - 0.08), P(rl.s, hw + 0.08), 0.045);
    const pl = P(rl.s, hw + 0.3); v.lab.position.set(pl[0], pl[1], pl[2] + 0.1);
    v.lab.element.textContent = `I ＝ ${fmt(Math.abs(rl.I), 3)} A　v ＝ ${fmt(Math.abs(rl.u), 3)} m/s`;
    const pq = P(rl.len + 0.25, 0); v.resLab.position.set(pq[0], pq[1], pq[2]); v.resLab.element.textContent = `R ＝ ${fmt(rl.R, 3)} Ω`;
    highlight(v);
  }
  for (const t of s.tanks) {
    const v = views.get(vkey('tank', t.id)); if (!v) continue;
    v.obj.position.set(t.x, t.y, t.z);
    v.box.scale.set(t.w, t.h, t.d); v.edges.scale.set(t.w, t.h, t.d);
    const dp = labDepth(t);
    v.water.visible = v.surf.visible = dp > 0.005;
    v.water.scale.set(t.w * 0.995, Math.max(0.001, dp), t.d * 0.99);
    v.surf.position.y = dp; v.surf.scale.set(t.w * 0.995, 1, t.d * 0.99);
    const pa = v.surf.geometry.attributes.position, tt = s.t || 0;
    for (let k = 0; k < pa.count; k++) { const x = pa.getX(k); pa.setY(k, Math.min(0.03, dp * 0.3) * Math.sin(x * 24 * 1.3 + tt * 3)); }
    pa.needsUpdate = true;
    if (t.fl) v.water.visible = v.surf.visible = false;
    v.hole.visible = t.hole > 0; v.hole.position.set(t.w, 0.1, 0); v.hole.scale.set(0.05, Math.max(0.02, Math.sqrt(t.hole) * 0.006), Math.max(0.02, Math.sqrt(t.hole) * 0.006));
    v.lab.position.set(0.1, t.h + 0.2, t.d / 2); v.lab.element.textContent = `水深 ${fmt(dp, 3)} m`;
    v.edges.material.color.set(isSel('tank', t.id) || isPend('tank', t.id) ? C('q-vel') : isDelHover('tank', t.id) ? C('q-force') : (Look3.dark ? '#aac8e1' : '#50738f'));
    if (v._legKey !== t.y + ':' + t.w + ':' + t.d) {
      v._legKey = t.y + ':' + t.w + ':' + t.d; v.legs.clear();
      if (t.y > 0.05) for (const xx of [0.12, t.w - 0.12]) for (const zz of [-t.d / 2 + 0.08, t.d / 2 - 0.08]) { const lg = new THREE.Mesh(cylY, std('#7d868e', { metalness: 0.5 })); lg.position.set(xx, -t.y, zz); lg.scale.set(0.035, t.y, 0.035); v.legs.add(lg); }
      tag(v.legs, { kind: 'tank', id: t.id });
    }
  }
  for (const cen of s.bodies) {
    if (!cen.softR) continue;
    const v = views.get(vkey('soft', cen.id)); if (!v) continue;
    const pos = v.geo.attributes.position, nodes = s.bodies.filter(b => b.soft === cen.soft && b.softI !== undefined), SM = softMap(cen.softF ? 2 : 1), O = [];
    /* 玉の外側の点（中心から見て玉の半径だけ外）を、細かい球面の点にまぜて置く */
    /* 外側へずらす向きは、形を保つ力が求めた回転で回した「もとの向き」（中心の玉の位置によらないので、大きくつぶれても裏返らない） */
    const qr = cen._sqr || [0, 0, 0, 1];
    for (const b of nodes) { const n0 = qrot(qr, b.sq[0], b.sq[1], b.sq[2]), d = Math.hypot(...n0) || 1; O[b.softI] = [b.x - cen.x + n0[0] / d * b.r, b.y - cen.y + n0[1] / d * b.r, b.z - cen.z + n0[2] / d * b.r]; }
    if (O.length === nodes.length && nodes.length) SM.map.forEach((q, k) => { const A = O[q.f[0]], B = O[q.f[1]], Cc = O[q.f[2]]; if (!A || !B || !Cc) return; pos.setXYZ(k, cen.x + (A[0] * q.w[0] + B[0] * q.w[1] + Cc[0] * q.w[2]) * q.k, cen.y + (A[1] * q.w[0] + B[1] * q.w[1] + Cc[1] * q.w[2]) * q.k, cen.z + (A[2] * q.w[0] + B[2] * q.w[1] + Cc[2] * q.w[2]) * q.k); });
    pos.needsUpdate = true; v.geo.computeVertexNormals(); v.geo.computeBoundingSphere();
    const sel = s.bodies.some(b => b.soft === cen.soft && (isSel('body', b.id) || isDelHover('body', b.id)));
    v.mat.emissive && v.mat.emissive.set(sel ? C('q-vel') : '#000000'); if (v.mat.emissiveIntensity !== undefined) v.mat.emissiveIntensity = sel ? 0.35 : 0;
    const all = s.bodies.filter(b => b.soft === cen.soft), dT = all.reduce((a, b) => a + (b.Qb || 0), 0) / all.reduce((a, b) => a + b.m * labCs(b), 0);
    let dTm = 0; if (p.heatc) for (const b of s.bodies) if (!b.fixed) dTm = Math.max(dTm, labDT(b));
    v.mat.color.set(p.heatc && dTm > 0 ? mixHex(v.col, '#e5341d', Math.min(1, dT / dTm)) : v.col);
  }
  for (const q of s.gates || []) {
    const v = views.get(vkey('gate', q.id)); if (!v) continue;
    const [P1, P2] = labGateEnds(q), d = labGateDir(q), key = [q.x, q.y, q.z, q.L, q.ang, q.ry].join(',');
    if (key !== v.key) {
      v.key = key;
      v.ends[0].position.set(P1[0], P1[1], P1[2]); v.ends[1].position.set(P2[0], P2[1], P2[2]);
      const qq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(d[0], d[1], d[2]));
      for (const o of [v.beam, v.hit]) { o.position.set(q.x, q.y, q.z); o.quaternion.copy(qq); }
      v.hit.scale.set(0.05, q.L, 0.05);
      v.lab.position.set(q.x, q.y + 0.18 + Math.abs(d[1]) * q.L / 2, q.z);
    }
    v.beam.scale.set(q.blk ? 0.028 : 0.013, q.L, q.blk ? 0.028 : 0.013); v.beam.material.opacity = q.blk ? 0.35 : 0.85;
    const e = labGateLastEv(q), sel = isSel('gate', q.id) || isDelHover('gate', q.id);
    const txt = `光電門 ${q.nm}` + (e ? `　Δt ＝ ${fmtFix(e.t1 - e.t0, 4)} s` : '');
    if (v.lab.element.textContent !== txt) v.lab.element.textContent = txt;
    v.lab.element.style.outline = sel ? '2px solid ' + C('accent') : '';
  }
  for (const f of s.faucets) {
    const v = views.get(vkey('faucet', f.id)); if (!v) continue;
    const key = [f.x, f.y, f.z].join(',');
    if (key !== v.key) {
      v.key = key;
      const xs = f.x - 0.6, yp = f.y + 0.38, pts = [new THREE.Vector3(xs, LAB_H + 0.8, f.z), new THREE.Vector3(xs, yp, f.z)];
      for (let k = 0; k <= 8; k++) { const a = k / 8 * Math.PI / 2; pts.push(new THREE.Vector3(f.x - 0.12 + 0.12 * Math.sin(a), yp - 0.12 + 0.12 * Math.cos(a), f.z)); }
      pts.push(new THREE.Vector3(f.x, f.y, f.z));
      v.pipe.geometry.dispose(); v.pipe.geometry = polyTube(pts, 0.055, 40);
      v.handle.position.set(xs + 0.27, yp + 0.15, f.z);
      v.lab.position.set(xs + 0.6, yp + 0.3, f.z);
      tag(v.pipe, { kind: 'faucet', id: f.id });
    }
    v.handle.material.color.set(f.on ? '#3d7bd9' : '#e5484d');
    v.lab.element.textContent = f.on ? `${fmt(f.rate, 2)} L/s` : '止めている';
    highlight(v);
  }
  for (const z of s.zones) {
    const v = views.get(vkey('zone', z.id)); if (!v) continue;
    v.obj.position.set(z.x, z.y, z.z); v.box.scale.set(z.w, z.h, z.d); v.edges.scale.set(z.w, z.h, z.d);
    const k = labZoneK(z, s.t || 0), sel = isSel('zone', z.id), del = isDelHover('zone', z.id);
    v.mat.opacity = sel || del ? 0.16 : 0.07;
    v.edges.material.color.set(del ? C('q-force') : sel ? C('q-vel') : v.col);
    const akey = [z.w, z.h, z.d, ...z.E, ...z.B, Math.round(k * 20)].join(',');
    if (akey !== v.akey) {
      v.akey = akey;
      for (const a of v.arrows.children) { a.line.material.dispose(); a.cone.material.dispose(); }
      v.arrows.clear();
      const L = Math.min(z.w, z.h, z.d) * 0.3;
      const put = (vec, col, f) => {
        const m = vlen(vec) * Math.abs(f); if (m < 1e-9) return;
        const dir = new THREE.Vector3(...vec).normalize().multiplyScalar(Math.sign(f));
        const n = 2;
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let kk = 0; kk < n; kk++) {
          const pos = new THREE.Vector3((i + 0.5) / n * z.w, (j + 0.5) / n * z.h, ((kk + 0.5) / n - 0.5) * z.d).addScaledVector(dir, -L / 2);
          const ll = L * (0.4 + 0.6 * Math.abs(f));
          v.arrows.add(new THREE.ArrowHelper(dir, pos, ll, new THREE.Color(col), ll * 0.3, ll * 0.17));
        }
      };
      put(z.E, C('q-force'), k); put(z.B, C('q-mag'), 1);
    }
    v.lab.position.set(0.05, z.h + 0.15, z.d / 2);
    const hasE = vlen(z.E) > 0, hasB = vlen(z.B) > 0;
    v.lab.element.textContent = [hasE ? `E ${fmt(vlen(z.E), 3)} V/m${z.f ? `（交流 ${fmt(z.f, 3)} Hz）` : ''}` : '', hasB ? `B ${fmt(vlen(z.B), 3)} T` : ''].filter(Boolean).join('・') || '場なし';
  }
  workPlane.position.z = R.workZ;
  setVis(workPlane, R.tool !== 'select' || R.p.axes);
  setVis(axesGroup, !!R.p.axes);
}
/* 糸の形：まっすぐな部分（たるんでいれば下にたわませる）と、滑車に巻きついた弧 */
function updateString(v, l) {
  const P = labStringPath(R.s, l); if (!P) { v.obj.visible = false; return; }
  v.obj.visible = true;
  const slack = Math.max(0, l.L0 - P.len);
  const pts = [], totL = P.S.reduce((a, q) => a + q.L, 0) || 1;
  P.S.forEach((sg, i) => {
    const a = [sg.x1, sg.y1, sg.z1], b = [sg.x2, sg.y2, sg.z2], n = slack > 1e-3 ? 14 : 1;
    const sag = slack > 1e-3 ? Math.sqrt(3 * sg.L * slack * (sg.L / totL) / 8) : 0;
    const t = sg.t; let nx = -t[1], ny = t[0]; if (ny > 0) { nx = -nx; ny = -ny; } if (Math.abs(ny) < 0.2) { nx = 0; ny = -1; }
    for (let k = i === 0 ? 0 : 1; k <= n; k++) { const u = k / n, s4 = 4 * u * (1 - u) * sag; pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * u + nx * s4, a[1] + (b[1] - a[1]) * u + ny * s4, a[2] + (b[2] - a[2]) * u)); }
    const arc = P.arcs[i];
    if (arc && arc.r > 0) {
      const next = P.S[i + 1];
      const a0 = Math.atan2(sg.y2 - arc.cy, sg.x2 - arc.cx), a1 = Math.atan2(next.y1 - arc.cy, next.x1 - arc.cx);
      let d = arc.sg > 0 ? a0 - a1 : a1 - a0; d = ((d % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      const m = Math.max(2, Math.ceil(d / 0.15));
      for (let k = 1; k < m; k++) { const ang = a0 + (arc.sg > 0 ? -1 : 1) * d * k / m; pts.push(new THREE.Vector3(arc.cx + arc.r * Math.cos(ang), arc.cy + arc.r * Math.sin(ang), arc.cz)); }
    }
  });
  const key = pts.map(q => q.x.toFixed(3) + q.y.toFixed(3) + q.z.toFixed(3)).join('');
  if (key === v.strKey) return;
  v.strKey = key;
  v.mesh.geometry.dispose();
  v.mesh.geometry = pts.length >= 2 ? polyTube(pts, 0.014, Math.max(4, pts.length * 2)) : new THREE.BufferGeometry();
}

/* ----- 軌跡・ストロボ・重心・矢印（毎回描きなおす） ----- */
const arrowPool = [], labelPool = [];
let arrowN = 0, labelN = 0;
const dashMats = new Map();
function poolArrow(from, vec, col, opt = {}) {
  if (TC_NONUM && opt.label) opt = Object.assign({}, opt, { label: opt.label.replace(/ [^ ]*\d[^ ]*( [^ ]+)?$/, '') });   /* 数値を隠す授業の設定：名前だけ */
  const L = vlen(vec); if (L < 0.02) return null;
  let a = arrowPool[arrowN];
  if (!a) { a = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 1, 0xffffff, 0.2, 0.1); a.userData.solid = a.line.material; a.renderOrder = 5; arrowPool.push(a); fxGroup.add(a); }
  arrowN++;
  a.visible = true;
  const dir = _w.set(vec[0] / L, vec[1] / L, vec[2] / L);
  a.position.set(from[0], from[1], from[2]); a.setDirection(dir);
  const Lc = Math.min(L, 6);
  a.setLength(Lc, Math.min(opt.head || 0.22, Lc * 0.4), Math.min((opt.head || 0.22) * 0.5, Lc * 0.25));
  a.cone.material.color.set(col);
  if (opt.dashed) {
    let m = dashMats.get(col); if (!m) { m = new THREE.LineDashedMaterial({ color: new THREE.Color(col), dashSize: 0.06, gapSize: 0.05 }); dashMats.set(col, m); }
    a.line.material = m; a.line.computeLineDistances();
  } else { a.line.material = a.userData.solid; a.line.material.color.set(col); }
  /* 線は細いので、太さを出すために円柱を重ねる */
  if (!a.userData.thick) { a.userData.thick = new THREE.Mesh(cylY, new THREE.MeshBasicMaterial({ color: 0xffffff })); a.add(a.userData.thick); }
  const th = a.userData.thick; th.visible = !opt.dashed; th.material.color.set(col);
  th.scale.set(opt.w || 0.022, Math.max(0.001, Lc - Math.min(opt.head || 0.22, Lc * 0.4)), opt.w || 0.022);
  if (opt.label) poolLabel(opt.label, [from[0] + vec[0] / L * (Lc + 0.12), from[1] + vec[1] / L * (Lc + 0.12), from[2] + vec[2] / L * (Lc + 0.12)], col);
  return a;
}
function poolLabel(text, pos, col) {
  let o = labelPool[labelN];
  if (!o) { o = label('', 'flab'); labelPool.push(o); fxGroup.add(o); }
  labelN++;
  o.visible = true; o.position.set(pos[0], pos[1], pos[2]);
  if (o.element.textContent !== text) o.element.textContent = text;
  o.element.style.color = col;
  return o;
}
const trailLines = new Map();
/* 前の結果の軌跡（「前の結果を重ねる」） */
const ghLines = new THREE.Group(); let ghLineSig = '';
function ghLinesSync(on) {
  const g = on && R.past ? `${R.past.ver}|${Theme.version}` : ''; if (g === ghLineSig) return; ghLineSig = g;
  for (const c of ghLines.children.slice()) { ghLines.remove(c); c.geometry.dispose(); c.material.dispose(); }
  if (g) R.past.list.forEach((q, k) => { for (const pts of q.tr || []) { const m = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.55 }); m.color.set(C(GH_COL[k])); const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(v => new THREE.Vector3(...v))), m); ln.frustumCulled = false; ghLines.add(ln); } });
}
scene.add(ghLines);
const _dpos = new THREE.Vector3(), _dq = new THREE.Quaternion(), _dsc = new THREE.Vector3(), _dup = new THREE.Vector3(0, 1, 0), _dv = new THREE.Vector3();
let dropsMesh2 = null;
let ghostMesh = null, ghostBox = null, dropsMesh = null, comMesh = null, comTrail = null, comGhost = null;
function initFx() {
  ghostMesh = new THREE.InstancedMesh(sphereGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false }), 2000); ghostMesh.count = 0; ghostMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(6000), 3);
  ghostBox = new THREE.InstancedMesh(boxGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false }), 1000); ghostBox.count = 0; ghostBox.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3000), 3);
  dropsMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 12, 1), new THREE.MeshStandardMaterial({ color: 0x3b8fd6, roughness: 0.12 }), 1500); dropsMesh.count = 0;
  /* 続けて出る流れではない水滴（あふれた水・はねた水など）は、丸い粒で描く */
  dropsMesh2 = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), dropsMesh.material, 1500); dropsMesh2.count = 0; dropsMesh2.frustumCulled = false; scene.add(dropsMesh2);
  comMesh = new THREE.Group();
  const cm = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 10), std('#ffffff')); const cr = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 8, 24), std('#1d2340'));
  comMesh.add(cm, cr, label('重心', 'tag', new THREE.Vector3(0, 0.3, 0)));
  comTrail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: new THREE.Color(C('ink')), dashSize: 0.04, gapSize: 0.08 }));
  comGhost = new THREE.InstancedMesh(new THREE.TorusGeometry(0.13, 0.025, 8, 24), std('#1d2340', { transparent: true, opacity: 0.5 }), 200); comGhost.count = 0;
  for (const o of [ghostMesh, ghostBox, dropsMesh, comTrail, comGhost]) o.frustumCulled = false;
  scene.add(ghostMesh, ghostBox, dropsMesh, comMesh, comTrail, comGhost);
}
const _m4 = new THREE.Matrix4(), _s3 = new THREE.Vector3(), _c = new THREE.Color();
const MEAS = { ruler: null, prot: null }, measG = new THREE.Group();
scene.add(measG);
const measMat = new THREE.LineBasicMaterial({ color: 0x1f2a36, depthTest: false, transparent: true }), measArc = new THREE.LineBasicMaterial({ color: 0xe0631d, depthTest: false, transparent: true });
const measHG = new THREE.SphereGeometry(1, 14, 10), measHM = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false }), measHM2 = new THREE.MeshBasicMaterial({ color: 0x1f2a36, depthTest: false });
function measNew(kind) {
  const z = R.workZ || 0;
  if (kind === 'ruler') return { pts: [{ x: 1, y: 0.6, z }, { x: 3, y: 0.6, z }] };
  return { pts: [{ x: 6.5, y: 1, z }, { x: 8, y: 1, z }, { x: 7.56, y: 2.06, z }] };   /* 頂点 O・腕の端 A・腕の端 B */
}
/* 線をまとめて 1 本の LineSegments にする */
function measLines(segs, mat) { const a = new Float32Array(segs.length * 6); segs.forEach((q, i) => a.set([...q[0], ...q[1]], i * 6)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const L = new THREE.LineSegments(g, mat); L.renderOrder = 10; return L; }
function measSync() {
  for (const o of [...measG.children]) { measG.remove(o); if (o.geometry && o.geometry !== measHG) o.geometry.dispose(); }
  const cd = camera.position.distanceTo(orbit.target), hr = 0.006 * cd;
  const handle = (P, dark) => { const m = new THREE.Mesh(measHG, dark ? measHM2 : measHM); m.position.set(P.x, P.y, P.z); m.scale.setScalar(hr); m.renderOrder = 11; measG.add(m); const r2 = new THREE.Mesh(measHG, measHM2); r2.position.copy(m.position); r2.scale.setScalar(hr * 1.35); r2.renderOrder = 10; measG.add(r2); };
  const V = P => [P.x, P.y, P.z], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nrm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
  if (MEAS.ruler) {
    const [A, B] = MEAS.ruler.pts.map(V), d = sub(B, A), L = Math.hypot(...d), u = nrm(d);
    /* 目盛り：0.1 m ごと（0.5 m・1 m ごとに長く）。向きは、線と、上向き（または奥行き）の両方に垂直 */
    let w = cross(u, [0, 0, 1]); if (Math.hypot(...w) < 0.3) w = cross(u, [0, 1, 0]); w = nrm(w); if (w[1] < 0) w = w.map(x => -x);
    const segs = [[A, B]];
    for (let k = 0; k <= Math.floor(L / 0.1 + 1e-9) && k <= 400; k++) { const t = k * 0.1, len = k % 10 === 0 ? 0.16 : k % 5 === 0 ? 0.11 : 0.06, P = [A[0] + u[0] * t, A[1] + u[1] * t, A[2] + u[2] * t]; segs.push([P, [P[0] + w[0] * len, P[1] + w[1] * len, P[2] + w[2] * len]]); }
    measG.add(measLines(segs, measMat));
    handle(MEAS.ruler.pts[0]); handle(MEAS.ruler.pts[1]);
    const lb = MEAS.ruler.lab || (MEAS.ruler.lab = label('', 'tag')); lb.position.set((A[0] + B[0]) / 2 + w[0] * 0.3, (A[1] + B[1]) / 2 + w[1] * 0.3, (A[2] + B[2]) / 2 + w[2] * 0.3); measG.add(lb);
    lb.element.textContent = `${fmtFix(L, 3)} m（Δx ${fmtFix(d[0], 2)}・Δy ${fmtFix(d[1], 2)}・Δz ${fmtFix(d[2], 2)}）`;
  }
  if (MEAS.prot) {
    const [O, A, B] = MEAS.prot.pts.map(V), a = sub(A, O), b = sub(B, O), la = Math.hypot(...a), lb2 = Math.hypot(...b);
    const segs = [[O, A], [O, B]];
    let ang = 0;
    if (la > 1e-6 && lb2 > 1e-6) {
      const ua = nrm(a), ub = nrm(b); ang = Math.acos(clamp(dot(ua, ub), -1, 1));
      /* 角の弧：OA から OB へ、2 本の腕の作る平面の中で */
      let n = cross(ua, ub); if (Math.hypot(...n) < 1e-9) n = Math.abs(ua[2]) < 0.9 ? cross(ua, [0, 0, 1]) : cross(ua, [0, 1, 0]); n = nrm(n);
      const v = cross(n, ua), rr = Math.min(la, lb2) * 0.35, N = 32; let prev = null;
      for (let k = 0; k <= N; k++) { const t = ang * k / N, P = [O[0] + rr * (Math.cos(t) * ua[0] + Math.sin(t) * v[0]), O[1] + rr * (Math.cos(t) * ua[1] + Math.sin(t) * v[1]), O[2] + rr * (Math.cos(t) * ua[2] + Math.sin(t) * v[2])]; if (prev) segs.push([prev, P]); prev = P; }
      const tm = ang / 2, rl = rr + 0.3; MEAS.prot._lp = [O[0] + rl * (Math.cos(tm) * ua[0] + Math.sin(tm) * v[0]), O[1] + rl * (Math.cos(tm) * ua[1] + Math.sin(tm) * v[1]), O[2] + rl * (Math.cos(tm) * ua[2] + Math.sin(tm) * v[2])];
    }
    measG.add(measLines(segs.slice(0, 2), measMat)); if (segs.length > 2) measG.add(measLines(segs.slice(2), measArc));
    handle(MEAS.prot.pts[0], true); handle(MEAS.prot.pts[1]); handle(MEAS.prot.pts[2]);
    const lb = MEAS.prot.lab || (MEAS.prot.lab = label('', 'tag')); const lp = MEAS.prot._lp || O; lb.position.set(lp[0], lp[1], lp[2]); measG.add(lb);
    lb.element.textContent = `${fmtFix(ang / DEG, 1)}°`;
  }
}
/* 画面の上で、ものさし・分度器の点に近いか（近ければその点） */
function measHit(e) {
  const rc = renderer.domElement.getBoundingClientRect(), mx = e.clientX - rc.left, my = e.clientY - rc.top, v = new THREE.Vector3();
  let best = null, bd = 16;
  for (const k of ['ruler', 'prot']) { const M = MEAS[k]; if (!M) continue; M.pts.forEach((P, i) => { v.set(P.x, P.y, P.z).project(camera); if (v.z > 1) return; const d = Math.hypot((v.x + 1) / 2 * rc.width - mx, (1 - v.y) / 2 * rc.height - my); if (d < bd) { bd = d; best = { k, i }; } }); }
  return best;
}
/* はなした点の近くに物体・固定点・滑車の中心があれば、そこへくっつける */
function measSnap(P, e) {
  const rc = renderer.domElement.getBoundingClientRect(), mx = e.clientX - rc.left, my = e.clientY - rc.top, v = new THREE.Vector3(), s = R.s;
  let best = null, bd = 14;
  for (const o of [...s.bodies.filter(b => !b.soft || b.softR), ...s.anchors, ...s.pulleys]) { v.set(o.x, o.y, o.z || 0).project(camera); if (v.z > 1) continue; const d = Math.hypot((v.x + 1) / 2 * rc.width - mx, (1 - v.y) / 2 * rc.height - my); if (d < bd) { bd = d; best = o; } }
  if (best) { P.x = best.x; P.y = best.y; P.z = best.z || 0; }
}
function drawFx() {
  measSync();
  { const on = R.p.tags !== false, s = R.s;
    for (const [kind, list] of [['gate', s.gates], ['tank', s.tanks], ['faucet', s.faucets], ['zone', s.zones], ['rail', s.rails]]) for (const it of list || []) { const v = views.get(vkey(kind, it.id)); if (v) for (const L of [v.lab, v.resLab]) if (L) L.visible = on && !it.notag; } }
  const s = R.s, p = R.p;
  arrowN = 0; labelN = 0;
  /* 軌跡 */
  ghLinesSync(GH_ON && p.trail);
  const live = new Set();
  s.bodies.forEach((b, i) => {
    if (!p.trail || !b.tr || b.trail.length < 2 || b.fixed) return;
    live.add(b.id);
    let ln = trailLines.get(b.id);
    if (!ln) { ln = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ transparent: true, opacity: 0.7 })); ln.frustumCulled = false; scene.add(ln); trailLines.set(b.id, ln); ln.userData.n = -1; }
    ln.material.color.set(bodyCol(b, i));
    const n = b.trail.length + 1;
    if (ln.userData.n !== n || ln.userData.last !== b.trail[b.trail.length - 1]) {
      const arr = new Float32Array(n * 3); b.trail.forEach((q, k) => arr.set(q, k * 3)); arr.set([b.x, b.y, b.z], (n - 1) * 3);
      ln.geometry.dispose(); ln.geometry = new THREE.BufferGeometry(); ln.geometry.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      ln.userData.n = n; ln.userData.last = b.trail[b.trail.length - 1];
    } else { const a = ln.geometry.attributes.position; a.setXYZ(n - 1, b.x, b.y, b.z); a.needsUpdate = true; }
    ln.visible = true;
  });
  for (const [id, ln] of trailLines) if (!live.has(id)) { ln.visible = false; if (!s.bodies.some(b => b.id === id)) { scene.remove(ln); ln.geometry.dispose(); trailLines.delete(id); } }
  /* ストロボ */
  let ns = 0, nb = 0;
  if (p.strobe > 0) s.bodies.forEach((b, i) => {
    if (b.fixed || (b.soft && !b.softR)) return;
    _c.set(bodyCol(b, i));
    for (const q of b.sb) {
      _q.set(q[3][0], q[3][1], q[3][2], q[3][3]);
      if (b.shape === 'box') { if (nb >= 1000) continue; _m4.compose(_v.set(q[0], q[1], q[2]), _q, _s3.set(labHX(b), labHY(b), labHZ(b))); ghostBox.setMatrixAt(nb, _m4); ghostBox.setColorAt(nb, _c); nb++; }
      else { if (ns >= 2000) continue; _m4.compose(_v.set(q[0], q[1], q[2]), _q, _s3.setScalar(b.r)); ghostMesh.setMatrixAt(ns, _m4); ghostMesh.setColorAt(ns, _c); ns++; }
    }
  });
  ghostMesh.count = ns; ghostBox.count = nb;
  ghostMesh.instanceMatrix.needsUpdate = true; ghostBox.instanceMatrix.needsUpdate = true;
  if (ghostMesh.instanceColor) ghostMesh.instanceColor.needsUpdate = true; if (ghostBox.instanceColor) ghostBox.instanceColor.needsUpdate = true;
  /* 水滴 */
  const d = s.drops; let n1 = 0, n2 = 0;
  /* 水滴は、流れの向きの短い水の柱として描く。長さは次の水滴までの間隔（速さ×水滴の間隔の時間）、太さは体積から。
     蛇口や穴から続けて出る水は、となりの柱とつながって 1 本の水の流れに見える */
  for (let k = 0; k < Math.min(1500, d.length); k++) {
    const q = d[k], sv = Math.hypot(q.vx, q.vy, q.vz), dv = q.dv || 4e-4, rs = Math.cbrt(3 * dv / (4 * Math.PI));
    _dpos.set(q.x, q.y, q.z);
    if (sv > 1e-6) _dq.setFromUnitVectors(_dup, _dv.set(q.vx / sv, q.vy / sv, q.vz / sv)); else _dq.identity();
    if (q.st) {
      const L = Math.max(1.05 * sv * LAB_DROP_DT, 1.6 * rs), r = clamp(Math.sqrt(dv / (Math.PI * L)), 0.004, 0.08);
      _dsc.set(r, L, r); _m4.compose(_dpos, _dq, _dsc); dropsMesh.setMatrixAt(n1++, _m4);
    } else {
      /* 体積どおりの丸い粒。速いほど少しだけ流れの向きにのびる（体積は同じ） */
      const e = Math.min(1.8, 1 + sv * 0.08), r = clamp(0.7 * rs / Math.sqrt(e), 0.004, 0.06);   /* 水滴は、まとめた体積の球より少し小さく描く（大きな玉が並んで見えないように） */
      _dsc.set(r, r * e, r); _m4.compose(_dpos, _dq, _dsc); dropsMesh2.setMatrixAt(n2++, _m4);
    }
  }
  dropsMesh.count = n1; dropsMesh2.count = n2;
  dropsMesh.instanceMatrix.needsUpdate = true; dropsMesh2.instanceMatrix.needsUpdate = true;
  /* 重心 */
  const cm = p.com ? labCOM(s) : null;
  setVis(comMesh, !!cm); comTrail.visible = !!cm && p.trail && s.comTr.length > 1; comGhost.count = 0;
  if (cm) {
    comMesh.position.set(cm.x, cm.y, cm.z);
    if (comTrail.visible) { comTrail.geometry.dispose(); comTrail.geometry = new THREE.BufferGeometry().setFromPoints([...s.comTr.map(q => new THREE.Vector3(...q)), new THREE.Vector3(cm.x, cm.y, cm.z)]); comTrail.computeLineDistances(); }
    if (p.strobe > 0) { comGhost.count = Math.min(200, s.comSb.length); s.comSb.slice(0, 200).forEach((q, k) => { _m4.makeTranslation(q[0], q[1], q[2]); comGhost.setMatrixAt(k, _m4); }); comGhost.instanceMatrix.needsUpdate = true; }
    if (p.sv && vlen([cm.vx, cm.vy, cm.vz]) > 0.01) poolArrow([cm.x, cm.y, cm.z], [cm.vx * 0.3, cm.vy * 0.3, cm.vz * 0.3], C('q-vel'), { dashed: true });
  }
  /* 速度・合力・はたらく力 */
  const selB = R.sel && R.sel.kind === 'body' ? labGet(s, R.sel) : null;
  s.bodies.forEach(b => {
    if (b.fixed || (b.soft && !b.softR)) return;
    const vv = [labVx(b), labVy(b), labVz(b)];
    if (p.sv) poolArrow(vv.map((x, k) => [b.x, b.y, b.z][k] + x / (vlen(vv) || 1) * labHM(b) * 0.9), vv.map(x => x * 0.3), C('q-vel'), { w: 0.024 });
    if (p.sf && !(p.fbd && selB)) { const F = labSum(labForceList(s, p, b)); const k = forceScale(b, [F]); if (vlen(F) > 0.02 * Math.max(b.m * (p.g || 0), 1e-9)) poolArrow([b.x, b.y, b.z], F.map(x => x * k), C('ink'), { w: 0.03, label: `合力 ${fmt(vlen(F), 3)} N` }); }
  });
  if (selB && !selB.fixed) {
    if (p.fbd) drawForces(selB);
    if (p.svc) {
      const vv = [labVx(selB), labVy(selB), labVz(selB)], names = ['x', 'y', 'z'], o = [selB.x, selB.y, selB.z];
      for (let k = 0; k < 3; k++) { if (Math.abs(vv[k]) < 0.02) continue; const c = [0, 0, 0]; c[k] = vv[k] * 0.3; poolArrow(o, c, C('q-vel'), { dashed: true, label: `v${names[k]} ${fmt(vv[k], 3)} m/s` }); }
    }
  }
  /* 糸をつなぐ途中：つなぎ先までの線 */
  previewGroup.clear();
  if (R.pend && R.hoverPt) {
    const A = labPos(s, R.pend);
    if (A) {
      const pts = [new THREE.Vector3(A.x, A.y, A.z), ...R.pendVia.map(v => { const o = labPos(s, v); return new THREE.Vector3(o.x, o.y, o.z); }), new THREE.Vector3(R.hoverPt.x, R.hoverPt.y, R.hoverPt.z)];
      const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: new THREE.Color(C('q-vel')), dashSize: 0.1, gapSize: 0.06 })); ln.computeLineDistances(); previewGroup.add(ln);
    }
  }
  const dg = R.drag;
  if (dg && dg.kind === 'newseg') previewGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(dg.x1, dg.y1, R.workZ), new THREE.Vector3(dg.x2, dg.y2, R.workZ)]), lineMat(C('q-vel'))));
  if (dg && dg.kind === 'newcurve' && dg.pts.length > 1) previewGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(dg.pts.map(q => new THREE.Vector3(q[0], q[1], R.workZ))), lineMat(C('q-vel'))));
  if (dg && dg.kind === 'newzone') { const x1 = Math.min(dg.x1, dg.x2), x2 = Math.max(dg.x1, dg.x2), y1 = Math.min(dg.y1, dg.y2), y2 = Math.max(dg.y1, dg.y2); previewGroup.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[x1, y1], [x2, y1], [x2, y2], [x1, y2]].map(q => new THREE.Vector3(q[0], q[1], R.workZ))), lineMat(C('q-vel')))); }
  for (let k = arrowN; k < arrowPool.length; k++) arrowPool[k].visible = false;
  for (let k = labelN; k < labelPool.length; k++) labelPool[k].visible = false;
}
function forceScale(b, list) {
  const p = R.p, fmax = Math.max(1e-12, ...list.map(vlen));
  let k = p.g ? 1.0 / (b.m * p.g) : 1.1 / fmax;
  if (fmax * k > 2.6) k = 2.6 / fmax;
  return k;
}
function drawForces(b) {
  const s = R.s, p = R.p, L = labForceList(s, p, b), net = labSum(L);
  const k = forceScale(b, [...L.map(f => f.f), net]);
  const Nm = vlen(b.FN);
  if (p.fdec && p.g && Nm > 1e-3 * b.m * p.g) {
    const n = b.FN.map(x => x / Nm), G = [0, -b.m * p.g, 0], gn = dot(G, n), Gn = n.map(x => x * gn), Gt = G.map((x, i) => x - Gn[i]);
    if (vlen(Gt) * k > 0.05) {
      poolArrow([b.x, b.y, b.z], Gt.map(x => x * k), C('q-force'), { dashed: true, label: `面に沿う分力 ${fmt(vlen(Gt), 3)} N` });
      poolArrow([b.x, b.y, b.z], Gn.map(x => x * k), C('q-force'), { dashed: true, label: `面に垂直な分力 ${fmt(Math.abs(gn), 3)} N` });
    }
  }
  for (const f of L) {
    const F = vlen(f.f); if (F * k < 0.04) continue;
    const [name, ck] = LAB_FORCE[f.k];
    poolArrow(f.at || [b.x, b.y, b.z], f.f.map(x => x * k), C(ck), { w: 0.03, label: `${f.name || name} ${fmt(F, 3)} N` });
  }
  const Fn = vlen(net);
  if (p.sf && Fn > 0.02 * Math.max(b.m * (p.g || 0), 1e-9) && Fn * k > 0.05) poolArrow([b.x, b.y, b.z], net.map(x => x * k), C('ink'), { w: 0.036, label: `合力 ${fmt(Fn, 3)} N` });
}

