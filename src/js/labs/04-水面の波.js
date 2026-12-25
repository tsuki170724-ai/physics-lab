'use strict';
/* ============================================================
   ラボ（水面の波）
   水槽を真上から見た2次元の波動方程式 ∂²u/∂t² ＝ v²∇²u を、格子の上で差分法で解く。
   波源・波を出す棒・すきまのある壁・浅い所（波が遅くなる所）・観測点を自由に置ける。
   ふちには波を吸いこむ層を置き、反射しないようにできる。長さの単位は cm。
   ============================================================ */
const LW_W = 120, LW_H = 72, LW_DX = 0.5, LW_NX = Math.round(LW_W / LW_DX), LW_NY = Math.round(LW_H / LW_DX), LW_DT = 1 / 120, LW_SP = 18;
const LW_TYPES = {
  src: { name: '波源（点）', short: '波源', def: { f: 1.5, A: 1, ph: 0, vx: 0, vy: 0, mode: 'cont', t0: 0.3 } },
  line: { name: '波を出す棒（平面波）', short: '波を出す棒', def: { f: 1.5, A: 1, L: 50, mode: 'cont', t0: 0.3 } },
  wall: { name: '壁（すきまを開けられる）', short: '壁', def: { L: 72, ns: 0, a: 6, d: 20, R: 0 } },
  shallow: { name: '浅い所（波が遅くなる）', short: '浅い所', def: { shape: 'rect', w: 30, hh: 60, n: 1.6 } },
  probe: { name: '観測点', short: '観測点', def: {} },
};
const LW_ICON = {
  select: LO_ICON.select, del: LO_ICON.del,
  src: '<circle cx="10" cy="10" r="2.5" fill="currentColor"/><circle cx="10" cy="10" r="5.5" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" stroke-width="1"/>',
  line: '<path d="M4 2v16" stroke="currentColor" stroke-width="3"/><path d="M9 3c2 4 2 10 0 14M14 3c2 4 2 10 0 14" fill="none" stroke="currentColor" stroke-width="1.3"/>',
  wall: '<path d="M10 1v6M10 10v0.1M10 13v6" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>',
  shallow: '<rect x="4" y="3" width="12" height="14" rx="2" fill="currentColor" opacity=".35" stroke="currentColor" stroke-width="1.4"/>',
  probe: '<circle cx="10" cy="10" r="5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 2v4M10 14v4M2 10h4M14 10h4" stroke="currentColor" stroke-width="1.5"/>',
};
const LW_TOOLS = [
  ['道具', [['select', '選ぶ・動かす'], ['del', '取り除く']]],
  ['波を出す', [['src', '波源（点）'], ['line', '波を出す棒']]],
  ['じゃまをする', [['wall', '壁・すきま'], ['shallow', '浅い所']]],
  ['測る', [['probe', '観測点']]],
];
const LW_PRESETS = {
  two: {
    name: '2つの波源による干渉',
    note: '同じ振動数・同じ位相の2つの波源から出た波が重なり、強め合う所（腹線）と弱め合う所（節線）ができます。表示を「揺れの大きさ」にすると節線がはっきり見えます。観測点を動かして、2つの波源からの距離の差を調べましょう。',
    opts: { view: 'inst' }, sel: 'probe',
    objs: [['src', 22, 46, 0, { f: 1.5 }], ['src', 22, 26, 0, { f: 1.5 }], ['probe', 80, 46, 0, {}]],
  },
  slit1: {
    name: '1つのすきまでの回折',
    note: '平面波がすきまを通りぬけると、すきまの後ろにも回りこんで広がります（回折）。壁を選んですきまの幅を変え、波長と比べて回折の広がり方がどう変わるか調べましょう。',
    sel: 'wall',
    objs: [['line', 10, 36, 0, { f: 1.5, L: 72 }], ['wall', 40, 36, 0, { L: 72, ns: 1, a: 8 }]],
  },
  slit2: {
    name: '2つのすきま（ヤングの実験の水波版）',
    note: '2つのすきまを通った波が干渉します。すきまの間隔 d を変えると、節線の数と向きが変わります。',
    opts: { view: 'int' }, sel: 'wall',
    objs: [['line', 10, 36, 0, { f: 1.5, L: 72 }], ['wall', 32, 36, 0, { L: 72, ns: 2, a: 4, d: 20 }], ['probe', 90, 36, 0, {}]],
  },
  reflect: {
    name: '壁での反射',
    note: '斜めに進む平面波が壁で反射します。入射角と反射角が等しいことを確かめましょう。壁を選んで向きを変えてみましょう。',
    sel: 'wall',
    objs: [['line', 26, 48, -40, { f: 1.4, L: 30 }], ['wall', 72, 22, 90, { L: 90, ns: 0 }]],
  },
  refract: {
    name: '浅い所での屈折',
    note: '水が浅い所では波の速さが遅く、波長が短くなります。境界に斜めに入った波は進む向きを変えます（屈折）。屈折率 n は、深い所と浅い所の速さの比です。',
    sel: 'shallow',
    objs: [['line', 10, 36, 0, { f: 1.4, L: 72 }], ['shallow', 78, 36, 30, { shape: 'rect', w: 50, hh: 120, n: 1.6 }]],
  },
  lens: {
    name: '浅い所でつくる波のレンズ',
    note: '凸レンズの形の浅い所を平面波が通ると、中央ほど遅れるので波面が曲がり、1点に集まります。観測点を集まる所に動かして、揺れの大きさを調べましょう。',
    opts: { view: 'int' }, sel: 'shallow',
    objs: [['line', 8, 36, 0, { f: 1.6, L: 72 }], ['shallow', 38, 36, 0, { shape: 'lens', w: 14, hh: 56, n: 1.7 }], ['probe', 80, 36, 0, {}]],
  },
  doppler: {
    name: '動く波源（ドップラー効果）',
    note: '波源が右へ動きながら波を出しています。前の方では波長が短く、後ろの方では長くなります。2つの観測点の揺れをグラフで比べると、前の観測点の方が振動数が大きくなっています。',
    sel: 'src',
    objs: [['src', 18, 36, 0, { f: 1.5, vx: 0.5 }], ['probe', 104, 36, 0, {}], ['probe', 6, 36, 0, {}]],
  },
  shock: {
    name: '波より速い波源（衝撃波）',
    note: '波源が波の速さより速く動くと、波面が重なり合って V 字の衝撃波ができます（船の航跡や、音速をこえた飛行機のソニックブーム）。V 字の角度は sin θ ＝ v／u で決まります。',
    sel: 'src',
    objs: [['src', 8, 36, 0, { f: 2, vx: 1.6 }]],
  },
  standing: {
    name: '反射でできる定常波',
    note: '平面波が壁で反射して、進む波と戻る波が重なると、まったく揺れない節と大きく揺れる腹が交互に並ぶ定常波ができます。節と節の間隔は半波長です。',
    opts: { view: 'int' }, sel: 'probe',
    objs: [['line', 12, 36, 0, { f: 1.5, L: 72 }], ['wall', 92, 36, 0, { L: 72, ns: 0 }], ['probe', 70, 36, 0, {}]],
  },
  pulse: {
    name: 'パルスの反射（鏡に映った波源）',
    note: '点の波源から 1 回だけ波（パルス）を出します。壁で反射した円形の波は、壁の向こう側の「鏡に映った位置」から出たように広がります。波源を選んで「パルスを出す」を押すと、もう一度出せます。壁を回してみましょう。',
    sel: 'src',
    objs: [['src', 40, 36, 0, { f: 1.5, mode: 'pulse', t0: 0.3 }], ['wall', 70, 36, 0, { L: 70, ns: 0 }]],
  },
  grating: {
    name: '回折格子（すきま 5 つ）',
    note: '同じ間隔で並んだ 5 つのすきまを平面波が通ると、すきまの数が 2 つのときより、強め合う向きがくっきりと細くなります（回折格子）。表示は「揺れの大きさ」です。壁を選んで、すきまの数や間隔を変えてみましょう。強め合う向きは d sin θ ＝ mλ で決まります。',
    opts: { view: 'int' }, sel: 'wall',
    objs: [['line', 8, 36, 0, { f: 1.6, L: 72 }], ['wall', 26, 36, 0, { L: 72, ns: 5, a: 2.5, d: 9 }]],
  },
  concave: {
    name: '凹面の壁で波を集める',
    note: '棒から 1 回だけ出たまっすぐな波（パルス）が凹面の壁で反射すると、波面が曲がって 1 点（焦点）に集まります。焦点は曲率半径の半分の所にあり、観測点 P1 の揺れ（グラフ）は反射した波が集まったときに大きくなります。棒を選んで「パルスを出す」を押すと、もう一度出せます。「続けて出す」にして「揺れの大きさ」で見ても、焦点が明るくなります。',
    opts: { view: 'inst' }, sel: 'line',
    objs: [['line', 16, 36, 0, { f: 1.6, L: 50, mode: 'pulse', t0: 0.3 }], ['wall', 100, 36, 180, { L: 56, ns: 0, R: 60 }], ['probe', 70, 36, 0, {}]],
  },
  beat: {
    name: 'うなり（振動数が少しちがう 2 つの波源）',
    note: '振動数が 1.5 Hz と 1.6 Hz の 2 つの波源が並んでいます。観測点の揺れ（グラフ）は、大きくなったり小さくなったりをくり返します（うなり）。うなりの回数は 1 秒あたり振動数の差の 0.1 回、つまり 10 秒に 1 回です。',
    sel: 'probe',
    objs: [['src', 30, 38.5, 0, { f: 1.5 }], ['src', 30, 33.5, 0, { f: 1.6 }], ['probe', 70, 36, 0, {}]],
  },
  phase: {
    name: '逆位相の 2 つの波源',
    note: '2 つの波源が、たがいに逆向きに揺れています（位相差 180°）。同じ位相のときとくらべて、強め合う所と弱め合う所が入れかわり、2 つの波源から等しい距離の線（まん中）は弱め合う線になります。片方の波源を選んで初期位相を変えると、模様が動いていきます。',
    opts: { view: 'int' }, sel: 'src',
    objs: [['src', 22, 46, 0, { f: 1.5, ph: 0 }], ['src', 22, 26, 0, { f: 1.5, ph: 180 }], ['probe', 80, 36, 0, {}]],
  },
  empty: { name: '何もない水槽', note: '', sel: null, objs: [] },
};

/* ----- 状態 ----- */
function lwWorld() {
  const n = LW_NX * LW_NY;
  return { objs: [], nid: 1, sel: null, tool: 'select', hist: [], note: '', dirty: true, toast: null, t: 0,
    u: new Float32Array(n), u0: new Float32Array(n), I: new Float32Array(n), wall: new Uint8Array(n), c2: new Float32Array(n), kind: new Uint8Array(n), mask: new Uint8Array(n), px: new Float32Array(n), py: new Float32Array(n), drive: [], probes: new Map() };
}
function lwAdd(s, type, x, y, ang, props) {
  const O = Object.assign({ id: 'w' + (s.nid++), type, x, y, ang: ang || 0 }, JSON.parse(JSON.stringify(LW_TYPES[type].def)), props || {});
  O.x0 = O.x; O.y0 = O.y; s.objs.push(O); s.dirty = true; return O;
}
function lwClear(s) {
  s.u.fill(0); s.u0.fill(0); s.I.fill(0); s.px.fill(0); s.py.fill(0); s.t = 0;
  /* 「パルスを出す」で書きかえた発射時刻も、はじめの 0.3 s にもどす（もどさないと、その時刻まで波が出ない） */
  for (const O of s.objs) { O.x = O.x0 ?? O.x; O.y = O.y0 ?? O.y; if (O.mode === 'pulse') O.t0 = 0.3; }
  s.probes = new Map();
}
function lwLoadPreset(r, key, silent) {
  const s = r.s, pr = LW_PRESETS[key];
  if (!silent) lwPush(r);
  s.objs = []; s.nid = 1;
  for (const [t, x, y, a, pp] of pr.objs) lwAdd(s, t, x, y, a, pp);
  s.note = pr.note; s.preset = key;
  const sp = pr.sel && s.objs.find(o => o.type === pr.sel); s.sel = sp ? sp.id : null;
  if (r.p) for (const [k, v] of Object.entries(Object.assign({ view: 'inst' }, pr.opts || {}))) { if (r.setParamValue) r.setParamValue(k, v); else r.p[k] = v; }
  lwClear(s); s.dirty = true;
  if (r._lwIns) { lwInspector(r); r.refreshSeries && r.refreshSeries(); }
  if (!silent) lwToast(s, `例題「${pr.name}」を開きました`);
}
const lwJSON = s => ({ v: 1, objs: s.objs.map(o => { const c = Object.assign({}, o); c.x = o.x0 ?? o.x; c.y = o.y0 ?? o.y; return c; }) });
function lwFromJSON(s, d) { s.objs = []; s.nid = 1; for (const o of d.objs || []) if (LW_TYPES[o.type]) s.objs.push(Object.assign({}, o, { id: 'w' + (s.nid++) })); s.sel = null; s.dirty = true; }
function lwPush(r) { const s = r.s; s.hist.push(JSON.stringify(lwJSON(s))); if (s.hist.length > 80) s.hist.shift(); if (r._lwUndo) r._lwUndo.disabled = false; }
function lwUndo(r) {
  const s = r.s; if (!s.hist.length) return;
  const sel = s.sel; lwFromJSON(s, JSON.parse(s.hist.pop())); if (s.objs.find(o => o.id === sel)) s.sel = sel;
  if (r._lwUndo) r._lwUndo.disabled = !s.hist.length;
  lwInspector(r); r.refreshSeries(); lwToast(s, '元に戻しました');
}
function lwToast(s, text) { s.toast = { text, until: performance.now() + 2600 }; }
const lwGet = (s, id) => s.objs.find(o => o.id === id) || null;

/* ----- 格子に焼きつける ----- */
/* 壁の線分（すきまを除いたもの）を返す */
function lwWallSegs(O) {
  const u = loU(O.ang), v = loV(O.ang), L = O.L / 2;
  // 曲げた壁（凹面）：曲率の中心は前方（u の向き）に R だけ離れた所。細かい線分に分ける
  if (O.R && Math.abs(O.R) > 1) {
    const R = O.R, half = Math.min(L, Math.abs(R) * 0.95), N = 36, pts = [];
    for (let k = 0; k <= N; k++) { const b = -half + 2 * half * k / N, sag = Math.sign(R) * (Math.abs(R) - Math.sqrt(R * R - b * b)); pts.push([O.x + v[0] * b + u[0] * sag, O.y + v[1] * b + u[1] * sag]); }
    const out = []; for (let k = 1; k < pts.length; k++) out.push([pts[k - 1], pts[k]]); return out;
  }
  const gaps = [], ns = Math.round(O.ns || 0);
  if (ns === 1) gaps.push([-O.a / 2, O.a / 2]);
  else for (let k = 0; k < ns; k++) { const c = (k - (ns - 1) / 2) * O.d; gaps.push([c - O.a / 2, c + O.a / 2]); }
  const out = []; let b = -L;
  for (const [g0, g1] of gaps.sort((p, q) => p[0] - q[0])) { if (g0 > b) out.push([b, Math.min(g0, L)]); b = Math.max(b, g1); }
  if (b < L) out.push([b, L]);
  return out.map(([b0, b1]) => [[O.x + v[0] * b0, O.y + v[1] * b0], [O.x + v[0] * b1, O.y + v[1] * b1]]);
}
function lwShallowIn(O, x, y) {
  const u = loU(O.ang), v = loV(O.ang), dx = x - O.x, dy = y - O.y, a = dx * u[0] + dy * u[1], b = dx * v[0] + dy * v[1];
  if (O.shape === 'rect') return Math.abs(a) <= O.w / 2 && Math.abs(b) <= O.hh / 2;
  if (O.shape === 'lens') { const H = O.hh / 2; return Math.abs(b) < H && Math.abs(a) < (O.w / 2) * (1 - (b / H) ** 2); }
  if (O.shape === 'prism') { const H = O.hh / 2; if (a < -O.w / 2 || a > O.w / 2) return false; const half = H * (O.w / 2 - a) / O.w; return Math.abs(b) <= half; }
  return false;
}
function lwOutline(O) {
  const u = loU(O.ang), v = loV(O.ang), P = (a, b) => [O.x + u[0] * a + v[0] * b, O.y + u[1] * a + v[1] * b];
  if (O.type === 'shallow') {
    if (O.shape === 'rect') { const a = O.w / 2, b = O.hh / 2; return [P(-a, -b), P(a, -b), P(a, b), P(-a, b), P(-a, -b)]; }
    if (O.shape === 'lens') { const H = O.hh / 2, pts = []; for (let k = 0; k <= 24; k++) { const b = -H + 2 * H * k / 24; pts.push(P((O.w / 2) * (1 - (b / H) ** 2), b)); } for (let k = 24; k >= 0; k--) { const b = -H + 2 * H * k / 24; pts.push(P(-(O.w / 2) * (1 - (b / H) ** 2), b)); } return pts; }
    const H = O.hh / 2; return [P(-O.w / 2, -H), P(O.w / 2, 0), P(-O.w / 2, H), P(-O.w / 2, -H)];
  }
  if (O.type === 'line') { const L = O.L / 2; return [P(0, -L), P(0, L)]; }
  if (O.type === 'wall') { if (O.R && Math.abs(O.R) > 1) { const sg = lwWallSegs(O); return [sg[0][0], ...sg.map(q => q[1])]; } const L = O.L / 2; return [P(0, -L), P(0, L)]; }
  return [[O.x, O.y]];
}
function lwBuild(s, p) {
  const wall = s.wall, c2 = s.c2;
  wall.fill(0);
  const C0 = (p.c * LW_DT / LW_DX) ** 2;
  c2.fill(C0);
  for (const O of s.objs) if (O.type === 'shallow') {
    const pts = lwOutline(O); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const i0 = clamp(Math.floor(x0 / LW_DX), 0, LW_NX - 1), i1 = clamp(Math.ceil(x1 / LW_DX), 0, LW_NX - 1), j0 = clamp(Math.floor(y0 / LW_DX), 0, LW_NY - 1), j1 = clamp(Math.ceil(y1 / LW_DX), 0, LW_NY - 1);
    const val = C0 / (O.n * O.n);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (lwShallowIn(O, (i + 0.5) * LW_DX, (j + 0.5) * LW_DX)) c2[j * LW_NX + i] = val;
  }
  const mark = (p1, p2, arr, val, thick) => {
    const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), N = Math.max(1, Math.ceil(L / (LW_DX * 0.3)));
    const nx = -(p2[1] - p1[1]) / (L || 1), ny = (p2[0] - p1[0]) / (L || 1);
    const cells = new Set();
    for (let k = 0; k <= N; k++) {
      const x = p1[0] + (p2[0] - p1[0]) * k / N, y = p1[1] + (p2[1] - p1[1]) * k / N;
      for (const o of thick ? [-0.45, 0, 0.45] : [0]) { const i = Math.floor((x + nx * o * LW_DX * 2) / LW_DX), j = Math.floor((y + ny * o * LW_DX * 2) / LW_DX); if (i >= 0 && i < LW_NX && j >= 0 && j < LW_NY) cells.add(j * LW_NX + i); }
    }
    if (arr) for (const id of cells) arr[id] = val;
    return cells;
  };
  for (const O of s.objs) if (O.type === 'wall') for (const [a, b] of lwWallSegs(O)) mark(a, b, wall, 1, true);
  s.drive = [];
  for (const O of s.objs) if (O.type === 'line') { const pts = lwOutline(O); const cells = [...mark(pts[0], pts[1], null, 0, false)]; s.drive.push({ O, cells, k: Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) / (Math.max(1, cells.length) * LW_DX) }); }
  /* ます目の種類：0 ふつう（4 次の精度で計算）、1 壁や浅い所の境目のとなり、2 壁、3 ふちの吸収層 */
  const nx = LW_NX, ny = LW_NY, kd = s.kind; kd.fill(0);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const id = j * nx + i;
    if (wall[id] || i === 0 || j === 0 || i === nx - 1 || j === ny - 1) { kd[id] = 2; continue; }
    if (!p.edge && Math.min(i, j, nx - 1 - i, ny - 1 - j) < LW_SP + 1) { kd[id] = 3; continue; }
  }
  /* 4 次の補正を使えるます目（左右・上下のとなりが同じ水）。補正は δ²(m δ²u) の形で入れる（対称な形なので、波のエネルギーが勝手に増えない） */
  const mk = s.mask; mk.fill(0);
  for (let id = 0; id < kd.length; id++) if (kd[id] === 0) { const ok = o => kd[id - o] === 0 && kd[id + o] === 0 && c2[id - o] === c2[id] && c2[id + o] === c2[id]; mk[id] = (ok(1) ? 1 : 0) | (ok(nx) ? 2 : 0); }
  for (let id = 0; id < kd.length; id++) if (kd[id] === 0 && !(mk[id] === 3 && (mk[id - 1] & 1) && (mk[id + 1] & 1) && (mk[id - nx] & 2) && (mk[id + nx] & 2))) kd[id] = 1;
  /* 吸収層での弱まり方（完全整合層：入ってきた波を、反射させずに弱める） */
  const smax = 1.5 * Math.sqrt(C0) * Math.log(1e4) / LW_SP, sg = (i, n) => { const d = LW_SP + 0.5 - Math.min(i, n - 1 - i); return p.edge || d <= 0 ? 0 : smax * (d / LW_SP) ** 2; };
  s.sx = Float32Array.from({ length: nx }, (_, i) => sg(i, nx)); s.sy = Float32Array.from({ length: ny }, (_, j) => sg(j, ny));
  s.px.fill(0); s.py.fill(0);
  s.dirty = false;
}
function lwStep(s, p, dt) {
  if (s.dirty) lwBuild(s, p);
  const nx = LW_NX, ny = LW_NY, u = s.u, u0 = s.u0, c2 = s.c2, wall = s.wall, kd = s.kind, sx = s.sx, sy = s.sy, px = s.px, py = s.py, free = p.wend !== 'fixed';
  const t = s.t;
  // 動く波源
  for (const O of s.objs) if (O.type === 'src' && (O.vx || O.vy)) {
    O.x += O.vx * p.c * dt; O.y += O.vy * p.c * dt;
    // ふちまで行ったら反対側から入ってくる
    if (O.x < 0) O.x += LW_W; else if (O.x > LW_W) O.x -= LW_W;
    if (O.y < 0) O.y += LW_H; else if (O.y > LW_H) O.y -= LW_H;
  }
  /* となりのます目 q から入ってくる分（浅さがちがう境目では、流れこむ水の量がつり合うように平均の c² を使う）。
     壁ぎわは、自由端なら水が出入りせず（0）、固定端なら壁の所の高さを 0 とする */
  const F = (id, q) => { if (kd[q] === 2) return free && (wall[q] || p.edge) ? 0 : -c2[id] * u[id]; const a = c2[id], b = c2[q]; return (a === b ? a : 2 * a * b / (a + b)) * (u[q] - u[id]); };
  // 次の時刻（u0 に上書きする）
  for (let j = 1; j < ny - 1; j++) {
    let id = j * nx + 1;
    for (let i = 1; i < nx - 1; i++, id++) {
      const k = kd[id];
      if (k === 0) {
        const v = u[id];
        u0[id] = 2 * v - u0[id] + c2[id] * (4 / 3 * (u[id - 1] + u[id + 1] + u[id - nx] + u[id + nx]) - 1 / 12 * (u[id - 2] + u[id + 2] + u[id - 2 * nx] + u[id + 2 * nx]) - 5 * v);
      } else if (k === 2) u0[id] = 0;
      else {
        const lap = F(id, id - 1) + F(id, id + 1) + F(id, id - nx) + F(id, id + nx);
        if (k === 1) {
          let q = 0; const m = s.mask;
          for (const [o, bit] of [[1, 1], [nx, 2]]) { if (m[id] & bit) q -= 2 * (u[id - o] - 2 * u[id] + u[id + o]); if (m[id - o] & bit) q += u[id - 2 * o] - 2 * u[id - o] + u[id]; if (m[id + o] & bit) q += u[id] - 2 * u[id + o] + u[id + 2 * o]; }
          u0[id] = 2 * u[id] - u0[id] + lap - c2[id] * q / 12; continue;
        }
        const a = sx[i], b = sy[j], h = (a + b) / 2;
        u0[id] = (2 * u[id] - (1 - h) * u0[id] - a * b * u[id] + lap + (px[id + 1] - px[id - 1] + py[id + nx] - py[id - nx]) / 2) / (1 + h);
      }
    }
  }
  if (!p.edge) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const id = j * nx + i; if (kd[id] !== 3) { if (kd[id] === 0 && i > LW_SP + 3 && i < nx - LW_SP - 4) i = nx - LW_SP - 4; continue; }
    const a = sx[i], b = sy[j], w = u0[id], v = q => (kd[q] === 2 && free && wall[q] ? w : u0[q]);
    px[id] = ((1 - a / 2) * px[id] + c2[id] * (b - a) * (v(id + 1) - v(id - 1)) / 2) / (1 + a / 2);
    py[id] = ((1 - b / 2) * py[id] + c2[id] * (a - b) * (v(id + nx) - v(id - nx)) / 2) / (1 + b / 2);
  }
  const tn = t + dt;
  // 波源（決まった振動をさせる）
  for (const O of s.objs) if (O.type === 'src') {
    const pv = lwPulse(O, tn); if (pv === null) continue;
    const ci = O.x / LW_DX, cj = O.y / LW_DX, val = O.mode === 'pulse' ? pv : O.A * Math.sin(TAU * O.f * tn + O.ph * DEG) * Math.min(1, tn / 0.5);
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
      const i = Math.floor(ci) + di, j = Math.floor(cj) + dj; if (i < 1 || i >= nx - 1 || j < 1 || j >= ny - 1) continue;
      const d = Math.hypot(i + 0.5 - ci, j + 0.5 - cj); if (d > 1.3) continue;
      const id = j * nx + i; if (!wall[id]) u0[id] = val;
    }
  }
  for (const D0 of s.drive) {
    const O = D0.O, pv = lwPulse(O, tn); if (pv === null) continue;
    const wv = q => O.A * 0.7 * Math.sin(TAU * O.f * q) * Math.min(1, q / 0.5);
    /* 続けて出す平面波は、高さを決めてしまわずに「足し入れる」。決めてしまうと棒が壁のように波をはね返し、
       前にある壁との間で波が何度も往復して、定常波の大きさが壁までの距離で変わってしまう。
       （ふちで反射する水槽では、足し続けると揺れが際限なく育つことがあるので、高さを決める） */
    if (O.mode !== 'pulse' && !p.edge) { const f1 = wv(tn), f0 = wv(Math.max(0, t));
      /* 吸収層の中では、弱まり方（σ）に合わせて足す量をふやす。こうすると、ふちの近くでもまっすぐな波のまま進む */
      for (const id of D0.cells) if (kd[id] !== 2) { const q = kd[id] === 3 ? sx[id % nx] + sy[(id / nx) | 0] : 0; u0[id] += Math.sqrt(c2[id]) * 2 * D0.k * (f1 - f0 + q * (f1 + f0) / 2) / (1 + q / 2); }
      continue; }
    const val = O.mode === 'pulse' ? pv * 0.7 : wv(tn);
    for (const id of D0.cells) if (!wall[id]) u0[id] = val;
  }
  s.u = u0; s.u0 = u;
  // 揺れの大きさ（2乗の時間平均）
  const I = s.I, un = s.u, k = Math.min(1, dt / 1.2);
  for (let id = 0; id < I.length; id++) I[id] += (un[id] * un[id] - I[id]) * k;
  // s.t は実行側（Runner.step）が進めるので、ここでは進めない（二重に進めると時計が 2 倍速になる）
}
/* パルス：t0 から 1 周期のあいだだけ、なめらかな山を 1 つ出す（そのあとは何もしない＝波を通す）。連続のときは 0 を返す */
function lwPulse(O, t) {
  if (O.mode !== 'pulse') return 0;
  const T = 1 / O.f, x = t - (O.t0 ?? 0.3);
  if (x < 0 || x > T) return null;
  return O.A * 1.6 * Math.sin(Math.PI * x / T) ** 2;
}
function lwAt(s, x, y, arr) { const i = clamp(Math.floor(x / LW_DX), 0, LW_NX - 1), j = clamp(Math.floor(y / LW_DX), 0, LW_NY - 1); return (arr || s.u)[j * LW_NX + i]; }

/* ----- 描画 ----- */
function lwDraw(g, s, p, st, r) {
  if (s.dirty) lwBuild(s, p);
  st.fit(0, LW_W, 0, LW_H, { l: 10, r: 10, t: 42, b: 10 });
  st.paper({ grid: false });
  if (!s.cv) { s.cv = document.createElement('canvas'); s.cv.width = LW_NX; s.cv.height = LW_NY; s.img = s.cv.getContext('2d').createImageData(LW_NX, LW_NY); }
  const data = s.img.data, u = s.u, I = s.I, wall = s.wall, c2 = s.c2, C0 = (p.c * LW_DT / LW_DX) ** 2;
  const base = Theme.dark ? [30, 70, 92] : [160, 196, 216], hi = Theme.dark ? [200, 232, 245] : [250, 253, 255], lo = Theme.dark ? [8, 26, 40] : [40, 86, 122];
  const shal = Theme.dark ? [70, 92, 60] : [196, 214, 170];
  const gain = p.gain;
  for (let j = 0; j < LW_NY; j++) for (let i = 0; i < LW_NX; i++) {
    const id = j * LW_NX + i, k4 = ((LW_NY - 1 - j) * LW_NX + i) * 4;
    if (wall[id]) { const w = Theme.dark ? 200 : 50; data[k4] = w; data[k4 + 1] = w; data[k4 + 2] = w + 6; data[k4 + 3] = 255; continue; }
    let z = p.view === 'inst' ? u[id] * gain : 2 * (1 - Math.exp(-Math.sqrt(2 * I[id]) * gain * 1.2)) - 1;
    z = clamp(z, -1, 1);
    const t = (z + 1) / 2, sh = c2[id] < C0 * 0.999;
    const b0 = sh ? [lerp(base[0], shal[0], 0.55), lerp(base[1], shal[1], 0.55), lerp(base[2], shal[2], 0.55)] : base;
    let c;
    if (t < 0.5) c = [lerp(lo[0], b0[0], t * 2), lerp(lo[1], b0[1], t * 2), lerp(lo[2], b0[2], t * 2)];
    else c = [lerp(b0[0], hi[0], t * 2 - 1), lerp(b0[1], hi[1], t * 2 - 1), lerp(b0[2], hi[2], t * 2 - 1)];
    data[k4] = c[0]; data[k4 + 1] = c[1]; data[k4 + 2] = c[2]; data[k4 + 3] = 255;
  }
  s.cv.getContext('2d').putImageData(s.img, 0, 0);
  g.save(); g.imageSmoothingEnabled = true; g.drawImage(s.cv, st.X(0), st.Y(LW_H), st.L(LW_W), st.L(LW_H)); g.restore();
  if (!p.edge) { const m = st.L(LW_SP * LW_DX); g.save(); g.strokeStyle = rgba(C('sheet'), 0.5); g.setLineDash([4, 5]); g.strokeRect(st.X(0) + m, st.Y(LW_H) + m, st.L(LW_W) - 2 * m, st.L(LW_H) - 2 * m); g.restore(); }
  { const x0 = st.X(0), y0 = st.Y(LW_H), w = st.L(LW_W), hh = st.L(LW_H), b = 8; g.save(); g.beginPath(); g.rect(x0 - b, y0 - b, w + 2 * b, hh + 2 * b); g.rect(x0, y0, w, hh); const gr = g.createLinearGradient(x0 - b, y0 - b, x0 + w + b, y0 + hh + b); gr.addColorStop(0, '#d5dbe0'); gr.addColorStop(0.5, '#9aa3ab'); gr.addColorStop(1, '#c9d0d6'); g.fillStyle = gr; g.fill('evenodd'); g.strokeStyle = '#59636c'; g.lineWidth = 1; g.strokeRect(x0 - b, y0 - b, w + 2 * b, hh + 2 * b); g.strokeRect(x0, y0, w, hh); g.restore(); }
  const X = st.X.bind(st), Y = st.Y.bind(st), ink = C('ink');
  for (const O of s.objs) {
    const sel = s.sel === O.id, hov = s.hover === O.id, hl = sel || hov ? rgba(s.tool === 'del' && hov ? C('q-force') : C('accent'), sel ? 0.55 : 0.35) : null;
    const pts = lwOutline(O).map(([x, y]) => [X(x), Y(y)]);
    if (O.type === 'shallow') { D.poly(g, pts, hl || rgba(ink, 0.55), hl ? 3 : 1.2, true); if (p.vals) D.text(g, `浅い所 n ${fmtFix(O.n, 2)}`, X(O.x), Y(O.y) + 4, { size: 10.5, align: 'center', color: ink, bg: rgba(C('sheet'), 0.75) }); }
    else if (O.type === 'wall') {
      if (hl) D.poly(g, pts, hl, 12);
      if (O.R && Math.abs(O.R) > 1 && p.vals) { const u = loU(O.ang), fx = O.x + u[0] * O.R / 2, fy = O.y + u[1] * O.R / 2; D.circle(g, X(fx), Y(fy), 3.5, C('q-force')); D.text(g, '焦点', X(fx), Y(fy) + 15, { size: 10.5, align: 'center', weight: 700, color: C('q-force'), bg: rgba(C('sheet'), 0.8) }); }
    }
    else if (O.type === 'line') { if (hl) D.poly(g, pts, hl, 12); g.save(); g.lineCap = 'round'; D.poly(g, pts, '#3e464e', 7); D.poly(g, pts, '#b9c1c8', 3.5); D.poly(g, pts, 'rgba(255,255,255,0.7)', 1); g.restore(); if (p.vals) D.text(g, O.mode === 'pulse' ? 'パルス' : `${fmt(O.f, 2)} Hz`, pts[1][0], pts[1][1] - 8, { size: 10.5, align: 'center', color: ink, bg: rgba(C('sheet'), 0.8) }); }
    else if (O.type === 'src') {
      const x = X(O.x), y = Y(O.y);
      if (hl) D.circle(g, x, y, 15, hl);
      if (O.mode !== 'pulse') { const ph = ((s.t || 0) * (O.f || 1)) % 1; D.circle(g, x, y, 8 + ph * 10, null, `rgba(255,255,255,${0.7 * (1 - ph)})`, 1.5); }
      kBall(g, x, y, 7.5, '#c9d0d6', 'rgba(0,0,0,0.4)'); D.circle(g, x, y, 3, '#e5484d');
      if (O.vx || O.vy) { const L = Math.hypot(O.vx, O.vy); D.arrow(g, x, y, x + O.vx / L * 26, y - O.vy / L * 26, C('q-vel'), 2.2, 8); }
      if (p.vals) D.text(g, O.mode === 'pulse' ? 'パルス' : `${fmt(O.f, 2)} Hz${O.ph ? `　${fmt(O.ph, 3)}°` : ''}`, x, y - 12, { size: 10.5, align: 'center', color: ink, bg: rgba(C('sheet'), 0.8) });
    } else if (O.type === 'probe') {
      const x = X(O.x), y = Y(O.y), idx = s.objs.filter(q => q.type === 'probe').indexOf(O);
      if (hl) D.circle(g, x, y, 14, hl);
      g.save(); g.lineWidth = 4.5; for (let k = 0; k < 4; k++) { g.strokeStyle = k % 2 ? '#ffffff' : '#e5484d'; g.beginPath(); g.arc(x, y, 7, k * Math.PI / 2, (k + 1) * Math.PI / 2); g.stroke(); } g.restore(); D.circle(g, x, y, 9.5, null, 'rgba(0,0,0,0.35)', 1); D.circle(g, x, y, 4.5, null, 'rgba(0,0,0,0.35)', 1);
      D.text(g, `P${idx + 1}`, x + 10, y - 9, { size: 12, weight: 700, color: C('q-pot'), bg: rgba(C('sheet'), 0.85) });
    }
  }
  const O = lwGet(s, s.sel);
  if (O && s.tool === 'select' && ['line', 'wall', 'shallow'].includes(O.type)) {
    const hd = lwHandle(O);
    D.line(g, X(O.x), Y(O.y), X(hd[0]), Y(hd[1]), rgba(C('accent'), 0.9), 1.4, [3, 3]);
    D.circle(g, X(hd[0]), Y(hd[1]), 7, C('sheet'), C('accent'), 2.4);
    D.text(g, '↻', X(hd[0]), Y(hd[1]) + 4, { size: 11, align: 'center', weight: 700, color: C('accent') });
  }
  const hint = { select: '物をドラッグで動かす。棒・壁・浅い所は ↻ で回せます', del: '取り除く物をクリック' }[s.tool] || `「${LW_TYPES[s.tool] ? LW_TYPES[s.tool].short : ''}」：置きたい場所をクリック`;
  st.barLeft(hint);
  st.barRight(`水槽 ${LW_W} cm × ${LW_H} cm`);
  if (s.toast && performance.now() < s.toast.until) {
    g.save(); g.font = `700 13px ${FONT}`; const tw = g.measureText(s.toast.text).width + 24; g.restore();
    D.rect(g, (st.w - tw) / 2, 30, tw, 28, rgba(C('ink'), 0.88)); D.text(g, s.toast.text, st.w / 2, 49, { size: 13, weight: 700, align: 'center', color: C('sheet') });
  }
}
function lwHandle(O) { const u = loU(O.ang), v = loV(O.ang); if (O.type === 'shallow') { const r = Math.max(O.w, 8) / 2 + 5; return [O.x + u[0] * r, O.y + u[1] * r]; } const L = Math.min(O.L / 2, 30) * 0.5; return [O.x + u[0] * 8 + v[0] * L, O.y + u[1] * 8 + v[1] * L]; }

/* ----- 操作 ----- */
function lwHit(s, w, st) {
  let best = null, bd = 12;
  for (const O of s.objs) {
    const pts = lwOutline(O).map(([x, y]) => [st.X(x), st.Y(y)]);
    let d = Infinity;
    if (pts.length === 1) d = Math.hypot(w.px - pts[0][0], w.py - pts[0][1]) - (O.type === 'probe' ? 4 : 2);
    for (let k = 1; k < pts.length; k++) d = Math.min(d, lcSegDist(w.px, w.py, pts[k - 1][0], pts[k - 1][1], pts[k][0], pts[k][1]));
    if (O.type === 'shallow' && loInside(pts, w.px, w.py)) d = Math.min(d, 6);
    if (d < bd) { bd = d; best = O; }
  }
  return best;
}
const LW_POINTER = {
  hover(s, p, w, r) {
    const st = r.stage;
    if (s.tool === 'select') { const O = lwGet(s, s.sel); if (O && ['line', 'wall', 'shallow'].includes(O.type)) { const hd = lwHandle(O); if (Math.hypot(w.px - st.X(hd[0]), w.py - st.Y(hd[1])) < 11) { s.hover = null; return 'grab'; } } }
    if (s.tool === 'select' || s.tool === 'del') { const O = lwHit(s, w, st); s.hover = O ? O.id : null; return O ? (s.tool === 'del' ? 'pointer' : 'grab') : ''; }
    s.hover = null; return 'crosshair';
  },
  down(s, p, w, r) {
    const st = r.stage;
    if (s.tool === 'select') {
      const Os = lwGet(s, s.sel);
      if (Os && ['line', 'wall', 'shallow'].includes(Os.type)) { const hd = lwHandle(Os); if (Math.hypot(w.px - st.X(hd[0]), w.py - st.Y(hd[1])) < 11) { const base = Math.atan2(hd[1] - Os.y, hd[0] - Os.x) / DEG - Os.ang; s.drag = { kind: 'rot', id: Os.id, base, pushed: false }; return true; } }
      const O = lwHit(s, w, st);
      if (!O) { s.sel = null; lwInspector(r); r.refreshSeries(); return false; }
      if (s.sel !== O.id) { s.sel = O.id; lwInspector(r); r.refreshSeries(); }
      s.drag = { kind: 'move', id: O.id, dx: O.x - w.x, dy: O.y - w.y, pushed: false };
      return true;
    }
    if (s.tool === 'del') { const O = lwHit(s, w, st); if (O) lwDelete(r, O.id); return false; }
    if (LW_TYPES[s.tool]) {
      lwPush(r);
      const O = lwAdd(s, s.tool, +clamp(w.x, 1, LW_W - 1).toFixed(1), +clamp(w.y, 1, LW_H - 1).toFixed(1), 0);
      s.sel = O.id; lwInspector(r); lwSetTool(r, 'select'); r.refreshSeries();
      lwToast(s, `${LW_TYPES[O.type].short}を置きました`);
    }
    return false;
  },
  move(s, p, w, r) {
    const d = s.drag; if (!d) return;
    const O = lwGet(s, d.id); if (!O) return;
    if (!d.pushed) { lwPush(r); d.pushed = true; }
    if (d.kind === 'move') { O.x = O.x0 = +clamp(w.x + d.dx, 0, LW_W).toFixed(1); O.y = O.y0 = +clamp(w.y + d.dy, 0, LW_H).toFixed(1); }
    else { let a = Math.round(Math.atan2(w.y - O.y, w.x - O.x) / DEG - d.base); const near = Math.round(a / 15) * 15; if (Math.abs(a - near) <= 2) a = near; O.ang = ((a + 540) % 360) - 180; }
    if (O.type !== 'src' && O.type !== 'probe') s.dirty = true;
  },
  up(s, p, w, r) { const d = s.drag; s.drag = null; if (d && d.pushed && d.kind === 'rot') lwInspector(r); },
};
function lwDelete(r, id) { const s = r.s; lwPush(r); s.objs = s.objs.filter(o => o.id !== id); if (s.sel === id) s.sel = null; s.dirty = true; lwInspector(r); r.refreshSeries(); }
function lwSetTool(r, k) { r.s.tool = k; (r._lwBtns || []).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === k))); }
/* 連続／パルスの切りかえと「パルスを出す」ボタン */
function lwPulseCtl(r, box, O, seg) {
  seg('出し方', [{ label: '続けて出す', value: 'cont' }, { label: 'パルス（1 回）', value: 'pulse' }], O.mode || 'cont', v => { O.mode = v; O.t0 = r.s.t + 0.1; });
  if (O.mode === 'pulse') { const b = h('button', { type: 'button', class: 'btn small primary', text: 'パルスを出す' }); b.onclick = () => { O.t0 = r.s.t; if (!r.playing) r.setPlaying(true); }; box.append(h('div', { class: 'actions', style: { margin: '4px 0 8px' } }, b)); }
}
function lwInspector(r) {
  const box = r._lwIns; if (!box) return;
  const s = r.s; box.innerHTML = '';
  box.append(h('h2', { text: '選んだ物' }));
  const O = lwGet(s, s.sel);
  if (!O) { box.append(h('p', { class: 'note', html: '「選ぶ・動かす」で物をクリックすると、ここで値を変えられます。' + (s.note ? `<br><br><b>この例題について</b><br>${s.note}` : '') })); return; }
  box.append(h('p', { class: 'ins-title', text: LW_TYPES[O.type].name }));
  let pushed = 0; const once = () => { const now = performance.now(); if (now - pushed > 900) lwPush(r); pushed = now; };
  const add = (q, v, f, rebuild = true) => box.append(makeSlider(Object.assign({ key: uid('lw') }, q), v, x => { once(); f(x); if (rebuild) s.dirty = true; }));
  const seg = (label, opts, val, f) => box.append(makeSeg({ key: uid('lw'), label, options: opts }, val, v => { lwPush(r); f(v); s.dirty = true; lwInspector(r); }));
  switch (O.type) {
    case 'src':
      add({ label: '振動数', sym: 'f', unit: 'Hz', min: 0.5, max: 3, step: 0.05 }, O.f, v => { O.f = v; }, false);
      add({ label: '初期位相', sym: 'φ', unit: '°', min: 0, max: 360, step: 5 }, O.ph, v => { O.ph = v; }, false);
      add({ label: '右へ動く速さ（波の速さの何倍か）', sym: 'v/u', unit: '', min: -2, max: 2, step: 0.05 }, O.vx, v => { O.vx = v; }, false);
      add({ label: '上へ動く速さ（波の速さの何倍か）', sym: 'v/u', unit: '', min: -2, max: 2, step: 0.05 }, O.vy, v => { O.vy = v; }, false);
      lwPulseCtl(r, box, O, seg);
      box.append(h('p', { class: 'note', text: '動く波源は、水槽のふちまで行くと反対側から入ってきます。「はじめから」で元の位置にもどります。' }));
      break;
    case 'line':
      add({ label: '振動数', sym: 'f', unit: 'Hz', min: 0.5, max: 3, step: 0.05 }, O.f, v => { O.f = v; }, false);
      lwPulseCtl(r, box, O, seg);
      add({ label: '棒の長さ', unit: 'cm', min: 4, max: 140, step: 1 }, O.L, v => { O.L = v; });
      add({ label: '向き', sym: 'θ', unit: '°', min: -180, max: 180, step: 1 }, O.ang, v => { O.ang = v; });
      break;
    case 'wall':
      seg('形', [{ label: 'まっすぐ', value: 0 }, { label: '曲げる（凹面）', value: 1 }], O.R ? 1 : 0, v => { O.R = v ? 60 : 0; if (v) O.ns = 0; });
      if (O.R) add({ label: '曲率半径（焦点はその半分の所）', sym: 'R', unit: 'cm', min: 20, max: 200, step: 1 }, O.R, v => { O.R = v; });
      else {
        seg('すきま', [{ label: 'なし', value: 0 }, { label: '1', value: 1 }, { label: '2', value: 2 }, { label: '3', value: 3 }, { label: '4', value: 4 }, { label: '5', value: 5 }], O.ns, v => { O.ns = v; });
        if (O.ns) add({ label: 'すきまの幅', sym: 'a', unit: 'cm', min: 1, max: 30, step: 0.5 }, O.a, v => { O.a = v; });
        if (O.ns >= 2) add({ label: 'すきまの間隔（中心どうし）', sym: 'd', unit: 'cm', min: 3, max: 50, step: 0.5 }, O.d, v => { O.d = v; });
      }
      add({ label: '壁の長さ', unit: 'cm', min: 4, max: 140, step: 1 }, O.L, v => { O.L = v; });
      add({ label: '向き', sym: 'θ', unit: '°', min: -180, max: 180, step: 1 }, O.ang, v => { O.ang = v; });
      break;
    case 'shallow':
      seg('形', [{ label: '長方形', value: 'rect' }, { label: '凸レンズ形', value: 'lens' }, { label: '三角形', value: 'prism' }], O.shape, v => { O.shape = v; });
      add({ label: '屈折率（深い所と浅い所の速さの比）', sym: 'n', unit: '', min: 1, max: 2.5, step: 0.05 }, O.n, v => { O.n = v; });
      add({ label: '厚み', unit: 'cm', min: 2, max: 100, step: 1 }, O.w, v => { O.w = v; });
      add({ label: '長さ', unit: 'cm', min: 4, max: 140, step: 1 }, O.hh, v => { O.hh = v; });
      add({ label: '向き', sym: 'θ', unit: '°', min: -180, max: 180, step: 1 }, O.ang, v => { O.ang = v; });
      break;
    case 'probe': box.append(h('p', { class: 'note', text: 'この点の水面の高さがグラフに出ます。ドラッグで動かせます。' })); break;
  }
  const b = h('button', { type: 'button', class: 'btn small quiet', text: 'この物を取り除く' }); b.onclick = () => lwDelete(r, O.id);
  const dup = h('button', { type: 'button', class: 'btn small', text: '複製する' }); dup.onclick = () => { lwPush(r); const c = lwAdd(s, O.type, Math.min(LW_W - 2, O.x + 8), Math.max(2, O.y - 8), O.ang, Object.fromEntries(Object.entries(O).filter(([k]) => !['id', 'type', 'x', 'y', 'ang', 'x0', 'y0'].includes(k)))); s.sel = c.id; lwInspector(r); r.refreshSeries(); };
  box.append(h('div', { class: 'actions', style: { marginTop: '8px' } }, dup, b));
}

defineSim({
  id: 'LABW', title: 'ラボ（水面の波）',
  layoutClass: 'lab', tools: ['ruler', 'watch'], dt: LW_DT, speeds: [0.25, 0.5, 1, 2], maxSteps: 12,
  params: [
    { key: 'c', label: '深い所での波の速さ', sym: 'u', unit: 'cm/s', min: 8, max: 30, step: 1, value: 24, group: '水槽' },
    { key: 'edge', label: '水槽のふちで反射させる', type: 'check', value: false, group: '水槽' },
    { key: 'wend', label: '壁での反射のしかた', type: 'seg', value: 'free', group: '水槽', options: [{ label: '自由端（本物の水面）', value: 'free' }, { label: '固定端', value: 'fixed' }] },
    { key: 'view', label: '見え方', type: 'seg', value: 'inst', group: '表示', options: [{ label: '水面の瞬間', value: 'inst' }, { label: '揺れの大きさ', value: 'int' }] },
    { key: 'gain', label: '色の濃さ', min: 0.5, max: 5, step: 0.1, value: 1.6, group: '表示' },
    { key: 'vals', label: '値を表示', type: 'check', value: true, group: '表示' },
  ],
  groupHints: { '水槽': 'ふちの点線より外側は、波を吸いこんで反射させない層です' },
  graph: { x: 't', y: 'P1' },
  onParam(key, s) { if (key === 'c' || key === 'edge') s.dirty = true; },
  init(p, r) {
    if (r.s && r.s.objs) { lwClear(r.s); r.s.dirty = true; return r.s; }
    const s = lwWorld(); lwLoadPreset({ s, p }, 'empty', true); return s;
  },
  mount(r) {
    const pal = h('nav', { class: 'palette', 'aria-label': '波源と部品' });
    r._lwBtns = [];
    for (const [group, list] of LW_TOOLS) {
      pal.append(h('h2', { text: group }));
      const grid = h('div', { class: 'pal-grid' + (group === '道具' ? '' : ' two') });
      for (const [k, label] of list) { const b = h('button', { type: 'button', class: 'pal-item', 'data-tool': k, 'aria-pressed': String(k === 'select'), html: `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">${LW_ICON[k]}</svg><span>${label}</span>` }); b.onclick = () => lwSetTool(r, k); grid.append(b); r._lwBtns.push(b); }
      if (group === '道具') { r._lwUndo = h('button', { type: 'button', class: 'pal-item undo', disabled: true, html: '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M7 5L3 9l4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M3.5 9H12a5 5 0 0 1 0 10H9" fill="none" stroke="currentColor" stroke-width="1.8"/></svg><span>元に戻す</span>' }); r._lwUndo.onclick = () => lwUndo(r); grid.append(r._lwUndo); }
      pal.append(grid);
    }
    pal.append(h('h2', { text: '例題から始める' }));
    const pl = h('div', { class: 'preset-list' });
    for (const [k, v] of Object.entries(LW_PRESETS)) { const b = h('button', { type: 'button', class: 'pal-item preset', text: v.name }); b.onclick = () => { lwLoadPreset(r, k); r.reset(); }; pl.append(b); }
    pal.append(pl);
    r.root.prepend(pal);
    r._lwKey = e => {
      if (!r.alive || e.target.closest('input,textarea,select,[contenteditable]')) return;
      const s = r.s;
      if ((e.key === 'Delete' || e.key === 'Backspace') && lwGet(s, s.sel)) { e.preventDefault(); lwDelete(r, s.sel); }
      else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); lwUndo(r); }
      else if (e.key === 'Escape') { s.drag = null; lwSetTool(r, 'select'); }
    };
    document.addEventListener('keydown', r._lwKey);
  },
  destroy(s, p, r) { document.removeEventListener('keydown', r._lwKey); },
  panelExtra(panel, r) { r._lwIns = h('section', { class: 'inspector' }); panel.append(r._lwIns); lwInspector(r); },
  panelBottom(panel, r) {
    const ta = h('textarea', { class: 'lab-io', id: uid('lw-io'), 'aria-label': '配置のデータ（JSON）', spellcheck: 'false' });
    const msg = h('p', { class: 'note' });
    const bOut = h('button', { type: 'button', class: 'btn small', text: '配置を書き出す' });
    bOut.onclick = () => { const txt = JSON.stringify(lwJSON(r.s)); ta.value = txt; ta.focus(); ta.select(); try { navigator.clipboard.writeText(txt).then(() => { msg.textContent = '書き出してコピーしました。'; }, () => { msg.textContent = '書き出しました。'; }); } catch (e) { msg.textContent = '書き出しました。'; } };
    const bIn = h('button', { type: 'button', class: 'btn small', text: '読み込む' });
    bIn.onclick = () => { let d; try { d = JSON.parse(ta.value); } catch (e) { msg.textContent = '読み込めませんでした。'; return; } lwPush(r); lwFromJSON(r.s, d); r.reset(); lwInspector(r); msg.textContent = '読み込みました。'; };
    const bClr = h('button', { type: 'button', class: 'btn small quiet', text: '水槽を空にする' });
    bClr.onclick = () => { lwPush(r); r.s.objs = []; r.s.sel = null; r.s.note = ''; r.s.dirty = true; lwClear(r.s); lwInspector(r); r.refreshSeries(); lwToast(r.s, '空にしました。「元に戻す」で取り消せます'); };
    panel.append(h('section', {}, h('h2', { text: '保存と共有' }), h('div', { class: 'actions' }, bOut, bIn, bClr), ta, msg));
  },
  update(s, p, dt) { lwStep(s, p, dt); },
  draw(g, s, p, st, r) { lwDraw(g, s, p, st, r); },
  pointer: LW_POINTER,
  readouts(s, p) {
    const out = [];
    const O = lwGet(s, s.sel);
    const srcs = s.objs.filter(q => q.type === 'src');
    if (O && (O.type === 'src' || O.type === 'line')) {
      out.push({ label: '振動数', sym: 'f', v: O.f, unit: 'Hz', sig: 3 }, { label: '深い所での波長 u/f', sym: 'λ', v: p.c / O.f, unit: 'cm', sig: 3 });
      if (O.type === 'src' && (O.vx || O.vy)) {
        const vv = Math.hypot(O.vx, O.vy);
        out.push({ label: '波源の速さ', sym: 'v', v: vv * p.c, unit: 'cm/s', sig: 3 });
        if (vv < 1) out.push({ label: '前方の波長 (u−v)/f', v: (p.c - vv * p.c) / O.f, unit: 'cm', sig: 3 }, { label: '後方の波長 (u＋v)/f', v: (p.c + vv * p.c) / O.f, unit: 'cm', sig: 3 });
        else out.push({ label: '衝撃波の半頂角 sin θ ＝ u/v', sym: 'θ', v: Math.asin(1 / vv) / DEG, unit: '°', digits: 1 });
      }
    }
    if (O && O.type === 'shallow') out.push({ label: '浅い所での波の速さ', v: p.c / O.n, unit: 'cm/s', sig: 3 });
    if (O && O.type === 'wall' && O.ns && !O.R) {
      const f = (s.objs.find(q => q.type === 'line' || q.type === 'src') || { f: 1.5 }).f, lam = p.c / f;
      out.push({ label: '波長 ÷ すきまの幅', sym: 'λ/a', v: lam / O.a, sig: 3 });
      if (O.ns >= 2) { out.push({ label: '波長 ÷ すきまの間隔', sym: 'λ/d', v: lam / O.d, sig: 3 }); if (lam / O.d < 1) out.push({ label: '1 次の強め合う向き sin θ ＝ λ/d', sym: 'θ_1', v: Math.asin(lam / O.d) / DEG, unit: '°', digits: 1 }); }
    }
    if (O && O.type === 'wall' && O.R) out.push({ label: '焦点距離 R/2', sym: 'f', v: O.R / 2, unit: 'cm', sig: 3 });
    const probes = s.objs.filter(q => q.type === 'probe');
    if (O && O.type === 'probe') {
      out.push({ label: 'この点の水面の高さ', v: lwAt(s, O.x, O.y), sig: 3 }, { label: 'この点の揺れの大きさ', v: Math.sqrt(2 * lwAt(s, O.x, O.y, s.I)), sig: 3 });
      if (srcs.length >= 2) {
        const l1 = Math.hypot(O.x - srcs[0].x, O.y - srcs[0].y), l2 = Math.hypot(O.x - srcs[1].x, O.y - srcs[1].y), lam = p.c / srcs[0].f;
        out.push({ label: '波源1からの距離', sym: 'l_1', v: l1, unit: 'cm', sig: 3 }, { label: '波源2からの距離', sym: 'l_2', v: l2, unit: 'cm', sig: 3 }, { label: '距離の差は波長の何倍か', sym: '|l_1−l_2|/λ', v: Math.abs(l1 - l2) / lam, sig: 3 });
      }
    }
    if (!out.length) out.push({ label: '物を選ぶと、ここに値が出ます', text: '' });
    void probes;
    return out;
  },
  series: (p, s) => {
    const probes = (s && s.objs ? s.objs : []).filter(q => q.type === 'probe');
    const cols = ['q-pot', 'q-force', 'q-vel'];
    return probes.slice(0, 3).map((P, k) => ({ key: 'P' + (k + 1), label: `観測点 P${k + 1} の水面の高さ`, sym: `u_${k + 1}`, unit: '', color: cols[k], get: s2 => { const q = s2.objs.filter(o => o.type === 'probe')[k]; return q ? lwAt(s2, q.x, q.y) : NaN; } }));
  },
});

