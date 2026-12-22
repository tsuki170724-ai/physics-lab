'use strict';
/* ============================================================
   ラボ（放射線）
   実験台（50 cm × 30 cm）を真上から見る。放射線は 3 次元で飛ばし（高さ z もある）、
   台の面に近い向き（|sin 仰角| < 0.4）に出るものだけを計算する（その分だけ数を減らしてある）。
   α 線：Po-210 の 5.3 MeV。空気中の飛程 3.9 cm、紙で止まる。正の電荷 +2e。
   β 線：Y-90 の連続スペクトル（最大 2.28 MeV）。飛程は Katz–Penfold の式。負の電荷 −e。
   γ 線：Cs-137 の 0.662 MeV。物質の中で指数関数的に吸収される（電荷なし）。
   画面の上で動く速さは見やすい速さにしてある（実際は光の速さに近い）。
   ============================================================ */
const LR_W = 50, LR_H = 30, LR_MAX = 2600, LR_AGE = 8;
const LR_ME = 0.511, LR_MA = 3727.4;
const LR_KIND = [
  { key: 'a', name: 'α線', q: 2, col: 'q-heat' },
  { key: 'b', name: 'β線', q: -1, col: 'q-vel' },
  { key: 'g', name: 'γ線', q: 0, col: 'q-mom' },
];
const LR_MAT = {
  paper: { name: '紙', rho: 0.8, mu: 0.07, col: '#efe6cf', t: [0.01, 0.5, 0.01], t0: 0.02 },
  al: { name: 'アルミニウム', rho: 2.7, mu: 0.20, col: '#c9cfd6', t: [0.05, 5, 0.05], t0: 0.5 },
  pb: { name: '鉛', rho: 11.35, mu: 1.25, col: '#6f7682', t: [0.05, 5, 0.05], t0: 1 },
};
const LR_SRC = { a: 'α線源', b: 'β線源', g: 'γ線源', m: 'α・β・γ線源' };
const LR_ICON = {
  select: KIT_ICON_SELECT, del: KIT_ICON_DEL,
  srcA: '<circle cx="6" cy="10" r="3.5" fill="currentColor"/><path d="M10 10h8" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
  srcB: '<circle cx="6" cy="10" r="3.5" fill="currentColor"/><path d="M10 10c2-4 4 4 8 0" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  srcG: '<circle cx="6" cy="10" r="3.5" fill="currentColor"/><path d="M10 10l1.5-2.5 1.5 5 1.5-5 1.5 5 1.5-2.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
  srcM: '<circle cx="5.5" cy="10" r="3.5" fill="currentColor"/><path d="M9.5 9l8-4M9.5 10h8.5M9.5 11l8 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  paper: '<rect x="8.5" y="2" width="3" height="16" fill="none" stroke="currentColor" stroke-width="1.4"/>',
  al: '<rect x="7.5" y="2" width="5" height="16" fill="currentColor" opacity=".45" stroke="currentColor" stroke-width="1.3"/>',
  pb: '<rect x="6.5" y="2" width="7" height="16" fill="currentColor" stroke="currentColor" stroke-width="1.3"/>',
  foil: '<path d="M10 2v16" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 1.2"/><path d="M2 10h7M11 10l6-6" stroke="currentColor" stroke-width="1.3"/>',
  bfield: '<rect x="2.5" y="2.5" width="15" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="7" cy="7" r="1.4" fill="currentColor"/><circle cx="13" cy="7" r="1.4" fill="currentColor"/><circle cx="7" cy="13" r="1.4" fill="currentColor"/><circle cx="13" cy="13" r="1.4" fill="currentColor"/>',
  efield: '<path d="M3 4h14M3 16h14" stroke="currentColor" stroke-width="2.4"/><path d="M10 6v7M8 11l2 2.5 2-2.5" fill="none" stroke="currentColor" stroke-width="1.3"/>',
  gm: '<rect x="6" y="5" width="12" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 5v10" stroke="currentColor" stroke-width="2.6"/><path d="M1.5 10h3" stroke="currentColor" stroke-width="1.4"/>',
};
const LR_TOOLS = [
  ['道具', [['select', '選ぶ・動かす'], ['del', '取り除く']]],
  ['線源', [['srcA', 'α線源'], ['srcB', 'β線源'], ['srcG', 'γ線源'], ['srcM', 'α・β・γ線源']]],
  ['さえぎる物', [['paper', '紙'], ['al', 'アルミニウム板'], ['pb', '鉛板'], ['foil', '金箔']]],
  ['場', [['bfield', '磁場'], ['efield', '電場（極板）']]],
  ['測る', [['gm', 'GM計数管']]],
];
const LR_HINT = {
  select: '物をドラッグで動かせます。選ぶと右で向きや厚さを変えられます', del: '取り除く物をクリック',
  srcA: '線源を置く場所をクリック', srcB: '線源を置く場所をクリック', srcG: '線源を置く場所をクリック', srcM: '線源を置く場所をクリック',
  paper: '板を置く場所をクリック', al: '板を置く場所をクリック', pb: '板を置く場所をクリック', foil: '金箔を置く場所をクリック',
  bfield: '磁場の領域の中心をクリック', efield: '極板の中心をクリック', gm: 'GM計数管を置く場所をクリック（窓は左向き）',
};

/* ----- 例題 ----- */
const LR_PRESETS = {
  penetrate: {
    name: '放射線の透過力（紙・アルミ・鉛）',
    note: '上から α 線、β 線、γ 線を出す線源です。α 線は空気中でも数 cm しか進めず、紙 1 枚で止まります。β 線は紙を通りぬけますが、数 mm のアルミニウム板で止まります。γ 線はアルミニウム板も通りぬけ、鉛板でようやく減ります。右の GM 計数管の数で確かめましょう。',
    env: { medium: 'air', view: 'dot' },
    build: s => {
      [['a', 23], ['b', 15], ['g', 7]].forEach(([k, y]) => lrObj(s, { type: 'src', kind: k, x: 3, y, mode: 'beam', ang: 0, A: 60 }));
      lrObj(s, { type: 'abs', mat: 'paper', x: 5.6, y: 15, ang: 0, th: 0.02, len: 24 });
      lrObj(s, { type: 'abs', mat: 'al', x: 13, y: 15, ang: 0, th: 0.5, len: 24 });
      lrObj(s, { type: 'abs', mat: 'pb', x: 21, y: 15, ang: 0, th: 2, len: 24 });
      for (const y of [23, 15, 7]) lrObj(s, { type: 'gm', x: 32, y, ang: 180, rw: 1 });
    },
  },
  magnet: {
    name: '磁場で分ける（α・β・γ）',
    note: '真空の中で、α・β・γ 線をまとめて磁場（紙面のおもてから裏へ ⊗）に入れます。正の電荷の α 線と負の電荷の β 線は逆向きに曲がり、電荷のない γ 線はまっすぐ進みます。β 線はエネルギーがばらばらなので、いろいろな半径の円をえがきます。α 線は重いのでほとんど曲がりません。磁場を強くしてみましょう。',
    env: { medium: 'vac', view: 'cloud' },
    build: s => { lrObj(s, { type: 'src', kind: 'm', x: 3, y: 15, mode: 'beam', ang: 0, A: 40 }); lrObj(s, { type: 'bf', x: 28, y: 15, w: 40, h: 30, B: -0.02 }); },
  },
  efield: {
    name: '電場で曲げる',
    note: '真空の中で、α・β・γ 線を極板のあいだの電場に通します。正の電荷の α 線は − 極板の方へ、負の電荷の β 線は ＋ 極板の方へ曲がり、γ 線はまっすぐ進みます。β 線の方が軽いので大きく曲がります。',
    env: { medium: 'vac', view: 'cloud' },
    build: s => { lrObj(s, { type: 'src', kind: 'm', x: 3, y: 15, mode: 'beam', ang: 0, A: 40 }); lrObj(s, { type: 'ef', x: 22, y: 15, len: 22, gap: 9, ang: 0, E: 120 }); },
  },
  inverse: {
    name: '距離と放射線の数（逆 2 乗の法則）',
    note: 'γ 線源から四方八方に出る γ 線を、GM 計数管で数えます。計数管を選んで「数え直す」を押し、しばらく数えてから「いまの値を記録」を押しましょう。距離を 2 倍にすると、数はおよそ 1/4 になります（記録表のグラフで 1/d² に比例することを確かめられます）。',
    env: { medium: 'air', view: 'dot' },
    build: s => { lrObj(s, { type: 'src', kind: 'g', x: 6, y: 15, mode: 'iso', ang: 0, A: 3000 }); lrObj(s, { type: 'gm', x: 16, y: 15, ang: 180, rw: 1.2 }); },
    sel: 'gm', table: { x: 'inv2', y: 'n', fit: 'prop' },
  },
  halfvalue: {
    name: '鉛で γ 線を減らす（半価層）',
    note: 'γ 線のビームを鉛板に当て、通りぬけた数を数えます。鉛板（選んであります）の厚さを変えて数え直し、記録しましょう。厚さが約 0.55 cm ふえるごとに、通りぬける数が半分になります（半価層）。記録表のグラフで ln n と厚さが直線の関係になることも確かめられます。',
    env: { medium: 'air', view: 'dot' },
    build: s => { lrObj(s, { type: 'src', kind: 'g', x: 4, y: 15, mode: 'beam', ang: 0, A: 200 }); lrObj(s, { type: 'abs', mat: 'pb', x: 15, y: 15, ang: 0, th: 0.5, len: 8 }); lrObj(s, { type: 'gm', x: 26, y: 15, ang: 180, rw: 1.2 }); },
    sel: 'abs', table: { x: 'x', y: 'ln', fit: 'lin' },
  },
  rutherford: {
    name: '金箔で α 線を散乱させる（ラザフォード）',
    note: '真空の中で α 線を薄い金箔に当てます。ほとんどの α 線はそのまま通りぬけますが、ごく一部は大きな角度で曲げられ、はね返されるものもあります（原子の中心に、正の電荷が集まった小さな原子核があるため）。まわりの計数管の数を比べましょう（自然放射線は数えない設定にしてあります）。見やすいよう、大きく曲がる割合を 4 倍にしてあります。',
    env: { medium: 'vac', view: 'dot', bg: false },
    build: s => {
      lrObj(s, { type: 'src', kind: 'a', x: 6, y: 15, mode: 'beam', ang: 0, A: 1500 });
      lrObj(s, { type: 'foil', x: 17, y: 15, ang: 0, len: 4, k: 4 });
      for (const th of [0, 30, 60, 120, 160]) { const a = th * DEG; lrObj(s, { type: 'gm', x: 17 + 10 * Math.cos(a), y: 15 + 10 * Math.sin(a), ang: th + 180, rw: 1.2, label: `${th}°` }); }
    },
  },
  cloud: {
    name: '霧箱で飛跡を見る',
    note: '霧箱では、放射線が通った跡に小さな霧のすじができます。α 線は太く短いまっすぐなすじ、β 線は細く長く曲がりくねったすじになります。γ 線はほとんどすじを残しません。',
    env: { medium: 'air', view: 'cloud' },
    build: s => { lrObj(s, { type: 'src', kind: 'm', x: 25, y: 15, mode: 'iso', ang: 0, A: 45 }); },
  },
  halflife: {
    name: '半減期',
    note: 'この線源の原子核は、30 秒ごとに半分の数に減っていきます（半減期）。GM 計数管の数（グラフは直近 10 秒の計数率）が、30 秒ごとに半分になっていく様子を見ましょう。線源を選ぶと半減期を変えられます。',
    env: { medium: 'air', view: 'dot' },
    build: s => { lrObj(s, { type: 'src', kind: 'b', x: 10, y: 15, mode: 'iso', ang: 0, A: 2500, half: 30 }); lrObj(s, { type: 'gm', x: 16, y: 15, ang: 180, rw: 1.2 }); },
    graphY: 'n10',
  },
  empty: { name: '何もない実験台', note: '', env: { medium: 'air', view: 'dot' }, build: () => {} },
};

/* ----- 物 ----- */
function lrWorld() { return { objs: [], ps: [], tracks: [], nid: 1, sel: null, tool: 'select', hist: [], note: '', toast: null, t: 0 }; }
function lrObj(s, o) {
  const O = Object.assign({ id: 'r' + (s.nid++) }, o);
  if (O.type === 'src') { O.mode = O.mode || 'beam'; O.A = O.A ?? 100; O.half = O.half || 0; O.ang = O.ang ?? 0; }
  if (O.type === 'abs') { O.th = O.th ?? LR_MAT[O.mat].t0; O.len = O.len ?? 8; O.ang = O.ang ?? 0; }
  if (O.type === 'foil') { O.len = O.len ?? 4; O.ang = O.ang ?? 0; O.k = O.k ?? 4; }
  if (O.type === 'bf') { O.w = O.w ?? 12; O.h = O.h ?? 12; O.B = O.B ?? -0.05; }
  if (O.type === 'ef') { O.len = O.len ?? 14; O.gap = O.gap ?? 6; O.ang = O.ang ?? 0; O.E = O.E ?? 80; }
  if (O.type === 'gm') { O.rw = O.rw ?? 1; O.ang = O.ang ?? 180; lrGmReset(O); }
  s.objs.push(O); return O;
}
const lrGet = (s, id) => (id ? s.objs.find(o => o.id === id) || null : null);
function lrGmReset(o, t = 0) { o.N = 0; o.t0 = t; o.times = []; }
function lrLoadPreset(r, key) {
  const s = r.s, pr = LR_PRESETS[key];
  s.objs = []; s.ps = []; s.tracks = []; s.nid = 1;
  pr.build(s); s.note = pr.note; s.preset = key;
  const env = Object.assign({ medium: 'air', view: 'dot', bg: true }, pr.env || {});
  for (const [k, v] of Object.entries(env)) { if (r.setParamValue) r.setParamValue(k, v); else r.p[k] = v; }
  const so = pr.sel && s.objs.find(o => o.type === pr.sel); s.sel = so ? so.id : null;
  if (r.graphCfg) { r.graphCfg.y = pr.graphY || 'n10'; r.graphCfg.table = Object.assign({}, pr.table || { x: 'd', y: 'n', fit: 'none' }); }
  if (r.graph && r.graph.mode === 'live') r.graph.yKey = pr.graphY || 'n10';
  if (r._kit && r._kit.inspector) r._kit.inspector(r);
}
function lrToJSON(s) {
  return { v: 1, objs: s.objs.map(o => { const c = Object.assign({}, o); for (const k of ['id', 'N', 't0', 'times']) delete c[k]; return c; }) };
}
function lrFromJSON(s, d) {
  s.objs = []; s.ps = []; s.tracks = []; s.nid = 1; s.sel = null;
  const num = (v, a, b, def) => (v !== null && v !== '' && Number.isFinite(+v) ? clamp(+v, a, b) : def);
  for (const o of (d && d.objs || []).slice(0, 60)) {
    if (!o || !['src', 'abs', 'foil', 'bf', 'ef', 'gm'].includes(o.type)) continue;
    const c = { type: o.type, x: num(o.x, -5, LR_W + 5, 10), y: num(o.y, -5, LR_H + 5, 15), ang: num(o.ang, -360, 360, 0) };
    if (o.type === 'src') Object.assign(c, { kind: ['a', 'b', 'g', 'm'].includes(o.kind) ? o.kind : 'g', mode: o.mode === 'iso' ? 'iso' : 'beam', A: num(o.A, 1, 5000, 100), half: num(o.half, 0, 600, 0) });
    if (o.type === 'abs') { const mat = LR_MAT[o.mat] ? o.mat : 'al'; Object.assign(c, { mat, th: num(o.th, LR_MAT[mat].t[0], LR_MAT[mat].t[1], LR_MAT[mat].t0), len: num(o.len, 1, 30, 8) }); }
    if (o.type === 'foil') Object.assign(c, { len: num(o.len, 1, 30, 4), k: num(o.k, 1, 20, 4) });
    if (o.type === 'bf') Object.assign(c, { w: num(o.w, 2, 60, 12), h: num(o.h, 2, 40, 12), B: num(o.B, -2, 2, -0.05) });
    if (o.type === 'ef') Object.assign(c, { len: num(o.len, 2, 50, 14), gap: num(o.gap, 1, 30, 6), E: num(o.E, -300, 300, 80) });
    if (o.type === 'gm') Object.assign(c, { rw: num(o.rw, 0.3, 3, 1), label: typeof o.label === 'string' ? o.label.slice(0, 12) : undefined });
    lrObj(s, c);
  }
}
function lrRestart(s) { s.ps = []; s.tracks = []; s.t = 0; for (const o of s.objs) if (o.type === 'gm') lrGmReset(o, 0); s.drag = null; }

/* ----- 放射線を出す ----- */
function lrPoisson(m) {
  if (m > 30) return Math.max(0, Math.round(m + Math.sqrt(m) * gaussRand()));
  let L = Math.exp(-m), k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1;
}
/* Y-90 の β 線のエネルギー（簡単な許容遷移の形 N(T) ∝ p·E·(Q−T)²） */
function lrBetaT() {
  const Q = 2.28;
  for (let i = 0; i < 200; i++) {
    const T = Math.random() * Q, E = T + LR_ME, p = Math.sqrt(T * T + 2 * T * LR_ME), f = p * E * (Q - T) ** 2 / 9.5;
    if (Math.random() < f) return Math.max(0.02, T);
  }
  return 0.9;
}
/* β 線の飛程〔g/cm²〕（Katz–Penfold） */
const lrBetaR = T => (T <= 2.5 ? 0.412 * Math.pow(T, 1.265 - 0.0954 * Math.log(T)) : 0.530 * T - 0.106);
function lrEmit(s, o, k, p) {
  if (s.ps.length >= LR_MAX) return;
  const a = o.ang * DEG;
  let ux, uy, uz;
  if (o.mode === 'beam') { const d = a + 2 * DEG * gaussRand() * 0.6; uz = 0.012 * gaussRand(); const c = Math.sqrt(1 - uz * uz); ux = c * Math.cos(d); uy = c * Math.sin(d); }
  else { uz = (Math.random() * 2 - 1) * 0.4; const c = Math.sqrt(1 - uz * uz), f = Math.random() * TAU; ux = c * Math.cos(f); uy = c * Math.sin(f); }
  const beam = o.mode === 'beam', x = beam ? o.x + Math.cos(a) * 0.9 : o.x + ux * 0.35, y = beam ? o.y + Math.sin(a) * 0.9 : o.y + uy * 0.35;
  // 出る点は線源の中心から u の向きに少しずらした所（高さ z も同じだけずらす：距離と数の関係がくずれないように）
  const q = { k, x, y, z: beam ? 0 : uz * 0.35, ux, uy, uz, age: 0, tr: p.view === 'cloud' ? [] : null, sc: false };
  if (k === 0) { q.T = 5.3; q.R = 3.9 * (1 + 0.012 * gaussRand()); q.v = 30; }
  else if (k === 1) { q.T = lrBetaT(); q.R = lrBetaR(q.T); const E = q.T + LR_ME; q.v = 55 * Math.sqrt(1 - (LR_ME / E) ** 2); }
  else { q.T = 0.662; q.v = 60; }
  if (q.tr) q.tr.push(q.x, q.y);
  s.ps.push(q);
}
/* 運動量 p〔MeV/c〕と pv〔MeV〕 */
function lrPV(q) {
  if (q.k === 0) { const T = 5.3 * Math.pow(Math.max(q.R, 0.01) / 3.9, 0.6); const p = Math.sqrt(T * T + 2 * T * LR_MA); return { p, pv: p * p / (T + LR_MA) }; }
  const p = Math.sqrt(q.T * q.T + 2 * q.T * LR_ME); return { p, pv: p * p / (q.T + LR_ME) };
}

/* ----- 形の判定 ----- */
const lrRot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
/* 板（吸収板）の中か：中心 (x,y)、法線の向き ang、厚さ th（法線方向）、長さ len */
/* 線分（p0→p1）のうち板の中にある部分（割合 [入る, 出る]）。通らなければ null（Liang–Barsky） */
function lrClip(o, x0, y0, x1, y1) {
  const a = o.ang * DEG, c = Math.cos(a), sn = Math.sin(a);
  const n0 = (x0 - o.x) * c + (y0 - o.y) * sn, t0 = -(x0 - o.x) * sn + (y0 - o.y) * c;
  const n1 = (x1 - o.x) * c + (y1 - o.y) * sn, t1 = -(x1 - o.x) * sn + (y1 - o.y) * c;
  const dn = n1 - n0, dt = t1 - t0, H = o.th / 2, L = o.len / 2;
  let lo = 0, hi = 1;
  for (const [pp, qq] of [[-dn, n0 + H], [dn, H - n0], [-dt, t0 + L], [dt, L - t0]]) {
    if (Math.abs(pp) < 1e-12) { if (qq < 0) return null; continue; }
    const rr = qq / pp;
    if (pp < 0) { if (rr > hi) return null; if (rr > lo) lo = rr; } else { if (rr < lo) return null; if (rr < hi) hi = rr; }
  }
  return hi > lo ? [lo, hi] : null;
}
function lrInAbs(o, x, y) { const a = o.ang * DEG, dx = x - o.x, dy = y - o.y, n = dx * Math.cos(a) + dy * Math.sin(a), t = -dx * Math.sin(a) + dy * Math.cos(a); return Math.abs(n) <= o.th / 2 && Math.abs(t) <= o.len / 2; }
/* 線分（p0→p1）が線分（a→b）と交わる位置（p0→p1 の割合 0〜1）。交わらなければ −1 */
function lrSegX(x0, y0, x1, y1, ax, ay, bx, by) {
  const rx = x1 - x0, ry = y1 - y0, sx = bx - ax, sy = by - ay, den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-12) return -1;
  const t = ((ax - x0) * sy - (ay - y0) * sx) / den, u = ((ax - x0) * ry - (ay - y0) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : -1;
}
/* 線分の両端 */
function lrEnds(o, len, ang) { const a = ang * DEG, tx = -Math.sin(a) * len / 2, ty = Math.cos(a) * len / 2; return [o.x - tx, o.y - ty, o.x + tx, o.y + ty]; }
/* 電場の極板：極板は向き ang の方向にのび、極板どうしは法線方向に gap だけ離れる */
function lrPlates(o) {
  const a = o.ang * DEG, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux, L = o.len / 2, G = o.gap / 2;
  return { ux, uy, nx, ny, top: [o.x + nx * G - ux * L, o.y + ny * G - uy * L, o.x + nx * G + ux * L, o.y + ny * G + uy * L], bot: [o.x - nx * G - ux * L, o.y - ny * G - uy * L, o.x - nx * G + ux * L, o.y - ny * G + uy * L] };
}
function lrInEf(o, x, y) { const P = lrPlates(o), dx = x - o.x, dy = y - o.y, t = dx * P.ux + dy * P.uy, n = dx * P.nx + dy * P.ny; return Math.abs(t) <= o.len / 2 && Math.abs(n) < o.gap / 2; }
/* GM 計数管：窓は (x,y)、窓の外向きの法線が ang。本体は窓のうしろ 5 cm */
function lrGmBody(o) { const a = o.ang * DEG, ux = Math.cos(a), uy = Math.sin(a); return { ux, uy, cx: o.x - ux * 2.6, cy: o.y - uy * 2.6 }; }
function lrInGmBody(o, x, y) { const B = lrGmBody(o), dx = x - B.cx, dy = y - B.cy, n = dx * B.ux + dy * B.uy, t = -dx * B.uy + dy * B.ux; return Math.abs(n) <= 2.5 && Math.abs(t) <= o.rw + 0.5; }

/* ----- 1 ステップ ----- */
function lrStep(s, p, dt) {
  const air = p.medium === 'air';
  // 線源から出す
  for (const o of s.objs) {
    if (o.type !== 'src') continue;
    const A = lrAct(o, s.t), m = A * dt * (o.mode === 'iso' ? 0.4 : 1);
    const n = lrPoisson(m);
    for (let i = 0; i < n; i++) { const k = o.kind === 'm' ? [0, 1, 2][Math.floor(Math.random() * 3)] : { a: 0, b: 1, g: 2 }[o.kind]; lrEmit(s, o, k, p); }
  }
  // 自然放射線（バックグラウンド）
  if (p.bg) for (const o of s.objs) if (o.type === 'gm' && Math.random() < 0.5 * dt) lrCount(s, o);
  const abs = s.objs.filter(o => o.type === 'abs'), gms = s.objs.filter(o => o.type === 'gm'), foils = s.objs.filter(o => o.type === 'foil');
  const bfs = s.objs.filter(o => o.type === 'bf'), efs = s.objs.filter(o => o.type === 'ef');
  const keep = [];
  for (const q of s.ps) {
    let rem = q.v * dt, alive = true, guard = 0;
    while (rem > 1e-9 && alive && guard++ < 400) {
      // この刻みでの曲がり方
      let kB = 0;
      if (q.k !== 2) for (const o of bfs) if (Math.abs(q.x - o.x) <= o.w / 2 && Math.abs(q.y - o.y) <= o.h / 2) kB += 2.9979 * LR_KIND[q.k].q * o.B / lrPV(q).p;
      let ex = 0, ey = 0;
      if (q.k !== 2) for (const o of efs) if (lrInEf(o, q.x, q.y)) { const P = lrPlates(o), f = LR_KIND[q.k].q * o.E * 1e-3 / lrPV(q).pv; ex += -P.nx * f; ey += -P.ny * f; }
      const curv = Math.abs(kB) + Math.hypot(ex, ey);
      let ds = Math.min(rem, 0.15, curv > 0 ? 0.08 / curv : 1); if (q.k === 0 && air) ds = Math.min(ds, Math.max(q.R, 1e-4));   /* α 線は飛程の所でちょうど止める */
      // 向きを変える（磁場：z 軸のまわりの回転、電場：場の向きに少しずつ）
      if (kB) { const th = -kB * ds, c = Math.cos(th), sn = Math.sin(th), x = q.ux * c - q.uy * sn; q.uy = q.ux * sn + q.uy * c; q.ux = x; }
      if (ex || ey) { const d = ex * q.ux + ey * q.uy; q.ux += (ex - d * q.ux) * ds; q.uy += (ey - d * q.uy) * ds; q.uz -= d * q.uz * ds; const L = Math.hypot(q.ux, q.uy, q.uz); q.ux /= L; q.uy /= L; q.uz /= L;
        /* β 線は軽いので、電場がした仕事 qE·Δs で運動エネルギーが目に見えて変わる（速くなると曲がりにくくなる） */
        if (q.k === 1) { const w = (ex * q.ux + ey * q.uy) * lrPV(q).pv * ds; q.T = Math.max(0.005, q.T + w); q.R = Math.max(0.0005, q.R + (lrBetaR(q.T) - lrBetaR(Math.max(0.005, q.T - w)))); q.v = 55 * Math.sqrt(1 - (LR_ME / (q.T + LR_ME)) ** 2); } }
      const x0 = q.x, y0 = q.y, z0 = q.z;
      let x1 = x0 + q.ux * ds, y1 = y0 + q.uy * ds, z1 = z0 + q.uz * ds;
      /* 計数管の窓のすぐ手前に板があっても、先に板を通るようにする：板に入る位置が窓より手前なら、この刻みを板の出口までに短くする */
      { let fin = 2, fout = 2;
        for (const o of abs) { const cl = lrClip(o, x0, y0, x1, y1); if (cl && cl[0] < fin) { fin = cl[0]; fout = cl[1]; } }
        if (fin < 1) {
          let hitAny = false;
          for (const o of gms) { const [ax, ay, bx, by] = lrEnds(o, 2 * o.rw, o.ang), tt = lrSegX(x0, y0, x1, y1, ax, ay, bx, by); if ((tt >= 0 && tt > fin) || lrInGmBody(o, x1, y1)) hitAny = true; }
          for (const o of efs) { const P = lrPlates(o); for (const pl of [P.top, P.bot]) { const tt = lrSegX(x0, y0, x1, y1, ...pl); if (tt >= 0 && tt > fin) hitAny = true; } }
          if (hitAny) { const f = Math.min(1, fin > 1e-3 ? fin + 2e-3 : fout + 1e-4); ds *= f; x1 = x0 + q.ux * ds; y1 = y0 + q.uy * ds; z1 = z0 + q.uz * ds; }
        }
      }
      // 計数管の窓・本体
      let hitT = 2, hitO = null, hitKind = '';
      for (const o of gms) {
        const [ax, ay, bx, by] = lrEnds(o, 2 * o.rw, o.ang), t = lrSegX(x0, y0, x1, y1, ax, ay, bx, by);
        if (t >= 0 && t < hitT && (q.ux * Math.cos(o.ang * DEG) + q.uy * Math.sin(o.ang * DEG)) < 0) { const z = z0 + (z1 - z0) * t; if (Math.abs(z) <= o.rw) { hitT = t; hitO = o; hitKind = 'win'; } }
        if (lrInGmBody(o, x1, y1) && Math.abs(z1) <= o.rw + 0.5 && hitT > 1) { hitT = 1; hitO = o; hitKind = 'body'; }
      }
      // 電場の極板にぶつかる
      for (const o of efs) { const P = lrPlates(o); for (const pl of [P.top, P.bot]) { const t = lrSegX(x0, y0, x1, y1, ...pl); if (t >= 0 && t < hitT) { hitT = t; hitO = o; hitKind = 'plate'; } } }
      if (hitO) {
        q.x = x0 + (x1 - x0) * hitT; q.y = y0 + (y1 - y0) * hitT; q.z = z0 + (z1 - z0) * hitT;
        if (hitKind === 'win') lrCount(s, hitO);
        alive = false; break;
      }
      // 金箔：α 線を散乱させる
      for (const o of foils) {
        const [ax, ay, bx, by] = lrEnds(o, o.len, o.ang);
        if (q.k === 0 && lrSegX(x0, y0, x1, y1, ax, ay, bx, by) >= 0 && q.foil !== o.id) { q.foil = o.id; lrScatter(q, o.k); }
      }
      q.x = x1; q.y = y1; q.z = z1; rem -= ds;
      // 板（物質）を通った部分。薄い紙でもとびこえないよう、線分で調べる
      let inLen = 0;
      for (const o of abs) {
        const cl = lrClip(o, x0, y0, x1, y1); if (!cl) continue;
        const M = LR_MAT[o.mat], Ls = (cl[1] - cl[0]) * ds; inLen += Ls;
        if (q.k === 0) { q.x = x0 + (x1 - x0) * cl[0]; q.y = y0 + (y1 - y0) * cl[0]; alive = false; }    // α 線は固体ですぐ止まる
        else if (q.k === 1) { q.R -= M.rho * Ls; if (q.R <= 0) { q.x = x0 + (x1 - x0) * (cl[0] + (cl[1] - cl[0]) * 0.5); q.y = y0 + (y1 - y0) * (cl[0] + (cl[1] - cl[0]) * 0.5); alive = false; } else lrJitter(q, 0.35 * Math.sqrt(M.rho * Ls) / Math.max(0.3, q.T)); }
        else if (Math.random() < 1 - Math.exp(-M.mu * Ls)) { const f = cl[0] + (cl[1] - cl[0]) * Math.random(); q.x = x0 + (x1 - x0) * f; q.y = y0 + (y1 - y0) * f; alive = false; }   // γ 線は確率で吸収される
        if (!alive) break;
      }
      if (alive && air && inLen < ds) {
        const da = ds - inLen;
        if (q.k === 0) { q.R -= da; if (q.R <= 0) alive = false; }
        else if (q.k === 1) { q.R -= 0.0012 * da; lrJitter(q, 0.04 * Math.sqrt(da) / Math.max(0.15, q.T)); if (q.R <= 0) alive = false; }
      }
      if (q.tr) { const n = q.tr.length; if (Math.hypot(q.x - q.tr[n - 2], q.y - q.tr[n - 1]) > 0.12) { q.tr.push(q.x, q.y); if (q.tr.length > 1600) q.tr.splice(0, 400); } }
    }
    q.age += dt;
    if (q.x < -3 || q.x > LR_W + 3 || q.y < -3 || q.y > LR_H + 3 || Math.abs(q.z) > 30 || q.age > LR_AGE) alive = false;
    if (alive) keep.push(q);
    else if (q.tr && q.k !== 2 && q.tr.length > 2) { q.tr.push(q.x, q.y); s.tracks.push({ k: q.k, tr: q.tr, t: s.t }); }
  }
  s.ps = keep;
  if (s.tracks.length > 400) s.tracks.splice(0, s.tracks.length - 400);
  const old = s.t - 2.2; while (s.tracks.length && s.tracks[0].t < old) s.tracks.shift();
}
function lrAct(o, t) { return o.half > 0 ? o.A * Math.pow(0.5, t / o.half) : o.A; }
function lrCount(s, o) { o.N++; o.times.push(s.t); if (o.times.length > 6000) o.times.splice(0, 3000); }
/* 向きを少しずつでたらめに変える（多重散乱） */
function lrJitter(q, sg) {
  if (!(sg > 0)) return;
  const a = gaussRand() * sg, b = gaussRand() * sg;
  q.ux += a * -q.uy; q.uy += a * q.ux; q.uz += b;
  const L = Math.hypot(q.ux, q.uy, q.uz); q.ux /= L; q.uy /= L; q.uz /= L;
}
/* ラザフォード散乱：f(θ > θ0) ＝ C·cot²(θ0/2)、C ＝ k／8000（k：強調の倍率）。θ < 10° は小さな角度のゆらぎ */
function lrScatter(q, k) {
  const C = k / 8000, th0 = 10 * DEG, f0 = Math.min(1, C / Math.tan(th0 / 2) ** 2);
  let th;
  if (Math.random() < f0) { const u = Math.random() * (1 / Math.tan(th0 / 2) ** 2); th = 2 * Math.atan(1 / Math.sqrt(Math.max(u, 1e-9))); q.sc = true; }
  else th = Math.abs(gaussRand()) * 1.2 * DEG;
  // 進む向き u に垂直なでたらめな向きへ θ だけ回す
  let ax = -q.uy, ay = q.ux, az = 0; let L = Math.hypot(ax, ay, az); if (L < 1e-9) { ax = 1; ay = 0; L = 1; }
  ax /= L; ay /= L;
  const bx = q.uy * az - q.uz * ay, by = q.uz * ax - q.ux * az, bz = q.ux * ay - q.uy * ax;
  const f = Math.random() * TAU, nx = ax * Math.cos(f) + bx * Math.sin(f), ny = ay * Math.cos(f) + by * Math.sin(f), nz = az * Math.cos(f) + bz * Math.sin(f);
  const c = Math.cos(th), sn = Math.sin(th);
  q.ux = q.ux * c + nx * sn; q.uy = q.uy * c + ny * sn; q.uz = q.uz * c + nz * sn;
  L = Math.hypot(q.ux, q.uy, q.uz); q.ux /= L; q.uy /= L; q.uz /= L;
}

/* ----- 描画 ----- */
function lrDraw(g, s, p, st, r) {
  st.fit(-1, LR_W + 1, -1, LR_H + 1, { l: 8, r: 8, t: 42, b: 8 });
  const cloud = p.view === 'cloud';
  if (cloud) { g.fillStyle = Theme.dark ? '#0f1a17' : '#1f2a33'; g.fillRect(0, 0, st.w, st.h); }
  else st.paper();
  const X = st.X.bind(st), Y = st.Y.bind(st), L = st.L.bind(st), ink = cloud ? '#e8eef2' : C('ink');
  // 実験台の枠
  g.save(); g.strokeStyle = cloud ? 'rgba(255,255,255,.25)' : C('rule'); g.lineWidth = 1.5; g.strokeRect(X(0), Y(LR_H), L(LR_W), L(LR_H)); g.restore();
  if (p.medium === 'vac') D.text(g, '真空', X(LR_W) - 6, Y(LR_H) + 16, { size: 11, align: 'right', weight: 700, color: cloud ? '#9fb3c8' : C('ink-2') });
  const isSel = o => s.sel === o.id, isHov = o => s.hover === o.id;
  const hl = o => (isSel(o) || isHov(o) ? rgba(s.tool === 'del' && isHov(o) ? C('q-force') : C('accent'), isSel(o) ? 0.4 : 0.25) : null);
  // 磁場・電場
  for (const o of s.objs) {
    if (o.type === 'bf') {
      const x = X(o.x - o.w / 2), y = Y(o.y + o.h / 2), w = L(o.w), hh = L(o.h);
      g.save(); g.fillStyle = rgba(C('q-mag'), cloud ? 0.12 : 0.07); g.fillRect(x, y, w, hh); g.setLineDash([6, 4]); g.strokeStyle = hl(o) || rgba(C('q-mag'), 0.6); g.lineWidth = hl(o) ? 3 : 1.4; g.strokeRect(x, y, w, hh); g.restore();
      const n = Math.max(1, Math.round(o.w / 3)), m = Math.max(1, Math.round(o.h / 3));
      if (Math.abs(o.B) > 1e-6) for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        const cx = x + w * (i + 0.5) / n, cy = y + hh * (j + 0.5) / m;
        g.save(); g.strokeStyle = rgba(C('q-mag'), 0.5); g.fillStyle = rgba(C('q-mag'), 0.5); g.lineWidth = 1.2;
        g.beginPath(); g.arc(cx, cy, 4.5, 0, TAU); g.stroke();
        if (o.B > 0) { g.beginPath(); g.arc(cx, cy, 1.4, 0, TAU); g.fill(); } else { g.beginPath(); g.moveTo(cx - 3, cy - 3); g.lineTo(cx + 3, cy + 3); g.moveTo(cx + 3, cy - 3); g.lineTo(cx - 3, cy + 3); g.stroke(); }
        g.restore();
      }
      D.text(g, `磁場 ${fmt(Math.abs(o.B), 2)} T ${o.B > 0 ? '⊙（裏→おもて）' : o.B < 0 ? '⊗（おもて→裏）' : ''}`, x + 6, y + 14, { size: 11, weight: 700, color: cloud ? '#d5c6f5' : C('q-mag'), bg: cloud ? null : rgba(C('sheet'), 0.8) });
    } else if (o.type === 'ef') {
      const P = lrPlates(o), h0 = hl(o);
      g.save(); g.fillStyle = rgba(C('q-pot'), cloud ? 0.1 : 0.06); g.beginPath(); g.moveTo(X(P.top[0]), Y(P.top[1])); g.lineTo(X(P.top[2]), Y(P.top[3])); g.lineTo(X(P.bot[2]), Y(P.bot[3])); g.lineTo(X(P.bot[0]), Y(P.bot[1])); g.closePath(); g.fill(); g.restore();
      const topPlus = o.E >= 0;
      for (const [pl, plus] of [[P.top, topPlus], [P.bot, !topPlus]]) {
        if (h0) D.line(g, X(pl[0]), Y(pl[1]), X(pl[2]), Y(pl[3]), h0, 12);
        D.line(g, X(pl[0]), Y(pl[1]), X(pl[2]), Y(pl[3]), plus ? C('q-pos') : C('q-neg'), 5);
        D.text(g, plus ? '＋' : '−', X((pl[0] + pl[2]) / 2 + (plus === topPlus ? P.nx : -P.nx) * 1.2), Y((pl[1] + pl[3]) / 2 + (plus === topPlus ? P.ny : -P.ny) * 1.2), { size: 15, weight: 800, align: 'center', base: 'middle', color: plus ? C('q-pos') : C('q-neg') });
      }
      if (Math.abs(o.E) > 1e-6) {
        const sg = o.E >= 0 ? -1 : 1, n = Math.max(2, Math.round(o.len / 4));
        for (let i = 0; i < n; i++) { const t = -o.len / 2 + o.len * (i + 0.5) / n, cx = o.x + P.ux * t, cy = o.y + P.uy * t, a = o.gap * 0.3; D.arrow(g, X(cx - sg * P.nx * a), Y(cy - sg * P.ny * a), X(cx + sg * P.nx * a), Y(cy + sg * P.ny * a), rgba(C('q-pot'), 0.55), 1.4, 7); }
      }
      D.text(g, `電場 ${fmt(Math.abs(o.E), 3)} kV/cm`, X(P.top[2]) + 6, Y(P.top[3]) - 6, { size: 11, weight: 700, color: cloud ? '#f4d9a8' : C('q-pot'), bg: cloud ? null : rgba(C('sheet'), 0.8) });
    }
  }
  // 霧箱の飛跡
  if (cloud) {
    const draw = (k, tr, alpha) => {
      g.save(); g.strokeStyle = `rgba(235,242,248,${alpha})`; g.lineWidth = k === 0 ? 3.2 : 1.2; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
      for (let i = 0; i < tr.length; i += 2) { const x = X(tr[i]), y = Y(tr[i + 1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke(); g.restore();
    };
    for (const T of s.tracks) draw(T.k, T.tr, clamp(1 - (s.t - T.t) / 2.2, 0, 1) * 0.85);
    for (const q of s.ps) if (q.tr && q.k !== 2) draw(q.k, q.tr.concat([q.x, q.y]), 0.9);
  }
  // 吸収板・金箔
  for (const o of s.objs) {
    if (o.type === 'abs') {
      const M = LR_MAT[o.mat], a = o.ang * DEG, h0 = hl(o);
      g.save(); g.translate(X(o.x), Y(o.y)); g.rotate(-a);
      const w = Math.max(2, L(o.th)), hh = L(o.len);
      if (h0) { g.fillStyle = h0; g.fillRect(-w / 2 - 5, -hh / 2 - 5, w + 10, hh + 10); }
      { const gr = g.createLinearGradient(-w / 2, 0, w / 2, 0); gr.addColorStop(0, mixHex(M.col, '#000000', 0.2)); gr.addColorStop(0.4, mixHex(M.col, '#ffffff', 0.45)); gr.addColorStop(1, mixHex(M.col, '#000000', 0.3)); g.fillStyle = gr; g.fillRect(-w / 2, -hh / 2, w, hh); g.strokeStyle = cloud ? '#cfd8e0' : mixHex(M.col, '#000000', 0.5); g.lineWidth = 1; g.strokeRect(-w / 2, -hh / 2, w, hh); }
      g.restore();
      const [ex, ey] = lrRot(0, o.len / 2 + 0.9, a);
      D.text(g, `${M.name} ${fmt(o.th * 10, 2)} mm`, X(o.x + ex), Y(o.y + ey) - 4, { size: 10.5, align: 'center', weight: 700, color: ink, bg: cloud ? null : rgba(C('sheet'), 0.8) });
    } else if (o.type === 'foil') {
      const [ax, ay, bx, by] = lrEnds(o, o.len, o.ang), h0 = hl(o);
      if (h0) D.line(g, X(ax), Y(ay), X(bx), Y(by), h0, 12);
      g.save(); g.lineCap = 'round'; D.line(g, X(ax), Y(ay), X(bx), Y(by), '#a77b00', 4.5); D.line(g, X(ax), Y(ay), X(bx), Y(by), '#f3d27a', 2); g.restore();
      D.text(g, '金箔', X(bx) + 6, Y(by) - 4, { size: 11, weight: 700, color: cloud ? '#f3d27a' : '#a77b00', bg: cloud ? null : rgba(C('sheet'), 0.8) });
    }
  }
  // 放射線（粒）
  if (!cloud) {
    for (const q of s.ps) {
      const col = C(LR_KIND[q.k].col), x = X(q.x), y = Y(q.y);
      if (q.k === 0) D.circle(g, x, y, q.sc ? 3.4 : 2.6, q.sc ? col : rgba(col, 0.85), q.sc ? ink : null, 1);
      else if (q.k === 1) D.circle(g, x, y, 1.9, col);
      else { g.save(); g.fillStyle = col; g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-1.7, -1.7, 3.4, 3.4); g.restore(); }
    }
  } else for (const q of s.ps) if (q.k === 2) D.circle(g, X(q.x), Y(q.y), 1.2, 'rgba(200,170,255,.5)');
  // 線源
  for (const o of s.objs) {
    if (o.type !== 'src') continue;
    const x = X(o.x), y = Y(o.y), a = o.ang * DEG, h0 = hl(o);
    if (h0) D.circle(g, x, y, 16, h0);
    if (o.mode === 'beam') {
      g.save(); g.translate(x, y); g.rotate(-a);
      rrPath(g, -13, -11, 26, 22, 4); const gr = g.createLinearGradient(0, -11, 0, 11); gr.addColorStop(0, '#9aa3ab'); gr.addColorStop(0.4, '#5d656d'); gr.addColorStop(1, '#353b41'); g.fillStyle = gr; g.fill(); g.strokeStyle = '#1b1f23'; g.lineWidth = 1; g.stroke();
      g.fillStyle = '#111'; g.fillRect(4, -2, 9, 4); g.restore();
    }
    const kc = o.kind === 'm' ? 'ink-2' : LR_KIND[{ a: 0, b: 1, g: 2 }[o.kind]].col;
    { D.circle(g, x, y, 7.5, '#f7d23a', '#5b4a00', 1); g.save(); g.fillStyle = '#2b2b2b'; for (let i = 0; i < 3; i++) { const aa = -Math.PI / 2 + i * TAU / 3; g.beginPath(); g.moveTo(x, y); g.arc(x, y, 6.6, aa - 0.5, aa + 0.5); g.closePath(); g.fill(); } g.restore(); D.circle(g, x, y, 1.8, '#f7d23a'); D.circle(g, x, y, 9, null, C(kc), 2); }
    D.text(g, { a: 'α', b: 'β', g: 'γ', m: 'αβγ' }[o.kind], x, y - 13, { size: 12, weight: 800, align: 'center', color: ink, bg: cloud ? null : rgba(C('sheet'), 0.8) });
    if (o.half > 0) D.text(g, `${fmt(lrAct(o, s.t), 3)} Bq`, x, y + 22, { size: 10, align: 'center', color: cloud ? '#cfd8e0' : C('ink-2') });
  }
  // GM 計数管
  for (const o of s.objs) {
    if (o.type !== 'gm') continue;
    const B = lrGmBody(o), a = o.ang * DEG, h0 = hl(o);
    g.save(); g.translate(X(B.cx), Y(B.cy)); g.rotate(-a);
    const w = L(5), hh = L(2 * o.rw + 1);
    if (h0) { g.fillStyle = h0; g.fillRect(-w / 2 - 5, -hh / 2 - 5, w + 10, hh + 10); }
    { rrPath(g, -w / 2, -hh / 2, w, hh, Math.min(6, hh * 0.3)); const gr = g.createLinearGradient(0, -hh / 2, 0, hh / 2); gr.addColorStop(0, '#7f8991'); gr.addColorStop(0.28, '#f3f6f8'); gr.addColorStop(0.62, '#b2bbc3'); gr.addColorStop(1, '#5f6870'); g.fillStyle = gr; g.fill(); g.strokeStyle = '#4b535a'; g.lineWidth = 1; g.stroke();
      g.fillStyle = '#3f464d'; g.fillRect(-w * 0.1, -hh / 2 - 1, w * 0.08, hh + 2);
      g.fillStyle = '#c58b3a'; g.fillRect(w / 2 - 3, -L(o.rw), 4, 2 * L(o.rw));   // 窓（雲母）
      const last = o.times.length ? o.times[o.times.length - 1] : -9; if (s.t - last < 0.12) { kGlow(g, w / 2, 0, 16, '#ffd84a', 1 - (s.t - last) / 0.12); } }
    g.restore();
    const n = lrRate(o, s.t, 10);
    const tx = X(B.cx - B.ux * 3.6), ty = Y(B.cy - B.uy * 3.6);
    D.text(g, `${o.label ? o.label + '：' : ''}${o.N} 回`, tx, ty - 6, { size: 11.5, weight: 800, align: 'center', color: ink, bg: cloud ? 'rgba(15,26,23,.7)' : rgba(C('sheet'), 0.88) });
    D.text(g, `${fmt(n, 3)} 回/秒`, tx, ty + 9, { size: 10.5, align: 'center', color: cloud ? '#cfd8e0' : C('ink-2'), bg: cloud ? 'rgba(15,26,23,.7)' : rgba(C('sheet'), 0.88) });
  }
  st.barLeft(LR_HINT[s.tool] || '');
  st.barRight(`実験台 ${LR_W} cm × ${LR_H} cm`);
  // 1 cm の目盛り
  const x0 = X(1), y0 = Y(0.8);
  g.save(); g.strokeStyle = ink; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y0 - 4); g.lineTo(x0, y0); g.lineTo(x0 + L(5), y0); g.lineTo(x0 + L(5), y0 - 4); g.stroke(); g.restore();
  D.text(g, '5 cm', x0 + L(2.5), y0 - 6, { size: 10.5, align: 'center', weight: 700, color: ink });
  if (!s.objs.length) D.text(g, '左の「線源」を選んで、実験台をクリックすると置けます', st.w / 2, st.h / 2, { size: 14, align: 'center', weight: 700, color: cloud ? '#e8eef2' : C('ink-2'), bg: cloud ? null : rgba(C('sheet'), 0.85) });
  kitDrawToast(g, s, st, st.h - 44);
}
/* 直近 win 秒の計数率（数えはじめてから win 秒たっていなければ、その間の平均） */
function lrRate(o, t, win) {
  const span = Math.min(win, t - o.t0); if (span <= 0.2) return NaN;
  let n = 0; for (let i = o.times.length - 1; i >= 0 && o.times[i] > t - span; i--) n++;
  return n / span;
}

/* ----- 操作 ----- */
function lrHit(s, w, st) {
  const X = st.X.bind(st), Y = st.Y.bind(st), px = w.px, py = w.py;
  for (let i = s.objs.length - 1; i >= 0; i--) {
    const o = s.objs[i];
    if (o.type === 'src' && Math.hypot(px - X(o.x), py - Y(o.y)) < 14) return o;
    if (o.type === 'gm') { const B = lrGmBody(o); if (lrInGmBody(o, w.x, w.y) || Math.hypot(px - X(o.x), py - Y(o.y)) < 10 || Math.hypot(px - X(B.cx), py - Y(B.cy)) < 12) return o; }
    if (o.type === 'abs') { const a = o.ang * DEG, dx = w.x - o.x, dy = w.y - o.y, n = dx * Math.cos(a) + dy * Math.sin(a), t = -dx * Math.sin(a) + dy * Math.cos(a); if (Math.abs(n) * st.view.scale <= Math.max(7, st.L(o.th) / 2 + 4) && Math.abs(t) <= o.len / 2 + 0.3) return o; }
    if (o.type === 'foil') { const [ax, ay, bx, by] = lrEnds(o, o.len, o.ang); if (lcSegDist(px, py, X(ax), Y(ay), X(bx), Y(by)) < 8) return o; }
    if (o.type === 'ef') { const P = lrPlates(o); for (const pl of [P.top, P.bot]) if (lcSegDist(px, py, X(pl[0]), Y(pl[1]), X(pl[2]), Y(pl[3])) < 8) return o; }
  }
  // 磁場の領域は、ふちの近くか、ほかに何もないときに中をクリック
  for (let i = s.objs.length - 1; i >= 0; i--) { const o = s.objs[i]; if (o.type === 'bf' && Math.abs(w.x - o.x) <= o.w / 2 && Math.abs(w.y - o.y) <= o.h / 2) return o; }
  for (let i = s.objs.length - 1; i >= 0; i--) { const o = s.objs[i]; if (o.type === 'ef' && lrInEf(o, w.x, w.y)) return o; }
  return null;
}
const LR_PLACE = {
  srcA: { type: 'src', kind: 'a', mode: 'beam', A: 100 }, srcB: { type: 'src', kind: 'b', mode: 'beam', A: 100 }, srcG: { type: 'src', kind: 'g', mode: 'beam', A: 100 }, srcM: { type: 'src', kind: 'm', mode: 'beam', A: 60 },
  paper: { type: 'abs', mat: 'paper' }, al: { type: 'abs', mat: 'al' }, pb: { type: 'abs', mat: 'pb' }, foil: { type: 'foil' },
  bfield: { type: 'bf' }, efield: { type: 'ef' }, gm: { type: 'gm', ang: 180 },
};
const LR_POINTER = {
  hover(s, p, w, r) {
    if (s.tool === 'select' || s.tool === 'del') { const o = lrHit(s, w, r.stage); s.hover = o ? o.id : null; return o ? (s.tool === 'del' ? 'pointer' : 'grab') : ''; }
    s.hover = null; return 'crosshair';
  },
  down(s, p, w, r) {
    const st = r.stage;
    if (s.tool === 'select') {
      const o = lrHit(s, w, st);
      if (!o) { if (s.sel) { s.sel = null; lrInspector(r); } return false; }
      kitPush(r);
      if (s.sel !== o.id) { s.sel = o.id; lrInspector(r); }
      s.drag = { o, dx: o.x - w.x, dy: o.y - w.y }; return true;
    }
    if (s.tool === 'del') { const o = lrHit(s, w, st); if (!o) return false; kitPush(r); lrDelete(r, o.id); return false; }
    const pl = LR_PLACE[s.tool]; if (!pl) return false;
    if (w.x < -1 || w.x > LR_W + 1 || w.y < -1 || w.y > LR_H + 1) return false;
    if (s.objs.length >= 60) { kitToast(s, '置ける物は 60 個までです'); return false; }
    kitPush(r);
    const o = lrObj(s, Object.assign({}, pl, { x: Math.round(w.x * 2) / 2, y: Math.round(w.y * 2) / 2 }));
    if (o.type === 'gm') lrGmReset(o, s.t);
    s.sel = o.id; kitSetTool(r, 'select'); lrInspector(r);
    return false;
  },
  move(s, p, w, r) {
    const d = s.drag; if (!d) return;
    d.o.x = clamp(Math.round((w.x + d.dx) * 4) / 4, -1, LR_W + 1); d.o.y = clamp(Math.round((w.y + d.dy) * 4) / 4, -1, LR_H + 1);
    if (d.o.type === 'gm') lrGmReset(d.o, s.t);
  },
  up(s) { s.drag = null; },
};
function lrDelete(r, id) { const s = r.s; s.objs = s.objs.filter(o => o.id !== id); if (s.sel === id) s.sel = null; lrInspector(r); }
function lrInspector(r) {
  const box = r._lrIns; if (!box) return;
  const s = r.s, o = lrGet(s, s.sel);
  const note = () => { if (s.note) box.append(h('p', { class: 'note', html: `<b>この例題について</b><br>${s.note}` })); };
  if (!o) { kitInsHead(box, null, '「選ぶ・動かす」で線源・板・計数管などをクリックすると、ここで向きや厚さなどを変えられます。'); note(); return; }
  const angle = (label = '向き') => kitSlider(r, box, { label, unit: '°', min: -180, max: 180, step: 5 }, ((o.ang + 540) % 360) - 180, v => { o.ang = v; if (o.type === 'gm') lrGmReset(o, s.t); });
  if (o.type === 'src') {
    kitInsHead(box, LR_SRC[o.kind]);
    kitSeg(r, box, '放射線の種類', [{ label: 'α', value: 'a' }, { label: 'β', value: 'b' }, { label: 'γ', value: 'g' }, { label: 'α・β・γ', value: 'm' }], o.kind, v => { o.kind = v; });
    kitSeg(r, box, '出し方', [{ label: 'ビーム（一方向）', value: 'beam' }, { label: '四方八方', value: 'iso' }], o.mode, v => { o.mode = v; });
    if (o.mode === 'beam') angle('ビームの向き');
    kitSlider(r, box, { label: o.mode === 'beam' ? '1 秒間に出る放射線の数' : '放射能（1 秒間に崩壊する数）', unit: o.mode === 'beam' ? '個' : 'Bq', min: 1, max: 5000, log: true, step: 1 }, o.A, v => { o.A = v; });
    kitSlider(r, box, { label: '半減期（0 は減らない）', sym: 'T', unit: '秒', min: 0, max: 300, step: 1 }, o.half, v => { o.half = v; });
    box.append(h('p', { class: 'note', text: { a: 'Po-210 の α 線（5.3 MeV）。', b: 'Sr-90／Y-90 の β 線（最大 2.28 MeV の連続スペクトル）。', g: 'Cs-137 の γ 線（0.662 MeV）。', m: 'α・β・γ 線を同じ数ずつ出します。' }[o.kind] + (o.mode === 'iso' ? '四方八方に出るうち、実験台の面に近い向きのものだけを計算しています。' : '') }));
  } else if (o.type === 'abs') {
    const M = LR_MAT[o.mat];
    kitInsHead(box, `${M.name}の板`);
    kitSeg(r, box, '材料', Object.entries(LR_MAT).map(([k, v]) => ({ label: v.name, value: k })), o.mat, v => { o.mat = v; o.th = clamp(o.th, LR_MAT[v].t[0], LR_MAT[v].t[1]); });
    kitSlider(r, box, { label: '厚さ', unit: 'mm', min: M.t[0] * 10, max: M.t[1] * 10, step: M.t[2] * 10 }, o.th * 10, v => { o.th = v / 10; });
    kitSlider(r, box, { label: '長さ', unit: 'cm', min: 1, max: 30, step: 0.5 }, o.len, v => { o.len = v; });
    angle('向き（板の面に垂直な向き）');
    box.append(h('p', { class: 'note', text: `${M.name}：密度 ${M.rho} g/cm³。γ 線（0.662 MeV）の吸収係数 ${M.mu} /cm、半価層 ${fmt(Math.LN2 / M.mu, 2)} cm。` }));
  } else if (o.type === 'foil') {
    kitInsHead(box, '金箔');
    kitSlider(r, box, { label: '大きく曲がる割合の強調', unit: '倍', min: 1, max: 20, step: 1 }, o.k, v => { o.k = v; });
    kitSlider(r, box, { label: '長さ', unit: 'cm', min: 1, max: 20, step: 0.5 }, o.len, v => { o.len = v; });
    angle('向き（箔の面に垂直な向き）');
    box.append(h('p', { class: 'note', text: 'α 線だけが散乱します。強調 1 倍のとき、90° 以上曲がるのは約 8000 個に 1 個です（ガイガーとマースデンの実験）。' }));
  } else if (o.type === 'bf') {
    kitInsHead(box, '磁場の領域');
    kitSlider(r, box, { label: '磁束密度（正：裏→おもて ⊙）', sym: 'B', unit: 'T', min: -2, max: 2, step: 0.01 }, o.B, v => { o.B = v; });
    kitSlider(r, box, { label: '横の長さ', unit: 'cm', min: 2, max: 50, step: 1 }, o.w, v => { o.w = v; });
    kitSlider(r, box, { label: 'たての長さ', unit: 'cm', min: 2, max: 30, step: 1 }, o.h, v => { o.h = v; });
    box.append(h('p', { class: 'note', text: '1 T のとき、β 線（1 MeV）の円の半径は約 0.5 cm、α 線（5.3 MeV）は約 33 cm です。' }));
  } else if (o.type === 'ef') {
    kitInsHead(box, '電場（極板）');
    kitSlider(r, box, { label: '電場の強さ（正：上の極板が ＋）', sym: 'E', unit: 'kV/cm', min: -300, max: 300, step: 5 }, o.E, v => { o.E = v; });
    kitSlider(r, box, { label: '極板の長さ', unit: 'cm', min: 2, max: 50, step: 1 }, o.len, v => { o.len = v; });
    kitSlider(r, box, { label: '極板の間隔', unit: 'cm', min: 1, max: 25, step: 0.5 }, o.gap, v => { o.gap = v; });
    angle('極板の向き');
  } else if (o.type === 'gm') {
    kitInsHead(box, `GM計数管${o.label ? '（' + o.label + '）' : ''}`);
    kitButtons(box, kitBtn('数え直す', () => { lrGmReset(o, s.t); kitToast(s, '計数を 0 にもどしました'); }, 'btn small primary'));
    kitSlider(r, box, { label: '窓の大きさ（半径）', unit: 'cm', min: 0.3, max: 3, step: 0.1 }, o.rw, v => { o.rw = v; lrGmReset(o, s.t); });
    angle('窓の向き');
    box.append(h('p', { class: 'note', text: '窓から入った放射線を 1 つずつ数えます。自然放射線（バックグラウンド）も 1 秒に約 0.5 回数えます。動かしたり向きを変えたりすると、数え直しになります。' }));
  }
  kitButtons(box, kitBtn('この物を取り除く', () => { kitPush(r); lrDelete(r, o.id); }, 'btn small quiet'));
  note();
}
/* 測る対象：選んだ計数管（なければ 1 つ目の計数管）と、いちばん近い線源 */
function lrPick(s) {
  const so = lrGet(s, s.sel), gm = so && so.type === 'gm' ? so : s.objs.find(o => o.type === 'gm');
  if (!gm) return { gm: null };
  let src = null, dmin = Infinity; for (const o of s.objs) if (o.type === 'src') { const d = Math.hypot(o.x - gm.x, o.y - gm.y); if (d < dmin) { dmin = d; src = o; } }
  let th = 0;
  if (src) for (const o of s.objs) if (o.type === 'abs') {
    // 線源と窓を結ぶ線が板を通る長さ（細かく区切って数える）
    let n = 0; const N = 400; for (let i = 0; i <= N; i++) { const x = src.x + (gm.x - src.x) * i / N, y = src.y + (gm.y - src.y) * i / N; if (lrInAbs(o, x, y)) n++; }
    if (n) th += o.th;
  }
  return { gm, src, d: src ? dmin : NaN, th };
}

defineSim({
  id: 'LABR', title: 'ラボ（放射線）',
  layoutClass: 'lab', worldUnit: 'cm', timeUnit: 's', timeScale: 1, dt: 1 / 120, maxSteps: 8, speeds: [0.25, 0.5, 1, 2], clockDigits: 1, tools: ['ruler', 'watch'],
  params: [
    { key: 'medium', label: '実験台のまわり', type: 'seg', value: 'air', group: '実験台', options: [{ label: '空気', value: 'air' }, { label: '真空', value: 'vac' }] },
    { key: 'view', label: '見え方', type: 'seg', value: 'dot', group: '実験台', options: [{ label: '粒', value: 'dot' }, { label: '霧箱（飛跡）', value: 'cloud' }] },
    { key: 'bg', label: '自然放射線（バックグラウンド）も数える', type: 'check', value: true, group: '実験台' },
  ],
  groupHints: { '実験台': '空気中では α 線は数 cm しか進めません' },
  graph: { x: 't', y: 'n10', table: { x: 'd', y: 'n', fit: 'none' } },
  init(p, r) {
    if (r.s && r.s.objs) { lrRestart(r.s); return r.s; }
    const s = lrWorld(); lrLoadPreset({ s, p, graphCfg: r.graphCfg }, 'empty'); return s;
  },
  mount(r) {
    r._kit = {
      toJSON: s => lrToJSON(s), fromJSON: (s, d) => lrFromJSON(s, d), get: (s, id) => lrGet(s, id),
      del: (rr, id) => lrDelete(rr, id), loadPreset: (rr, k) => lrLoadPreset(rr, k),
      clear: s => { s.objs = []; s.ps = []; s.tracks = []; s.sel = null; s.note = ''; },
      inspector: rr => lrInspector(rr),
      onTool: (rr, k) => { if (k !== 'select') { rr.s.sel = null; lrInspector(rr); } },
    };
    kitPalette(r, { tools: LR_TOOLS, icons: LR_ICON, presets: LR_PRESETS, label: '線源と道具' });
    kitKeys(r);
  },
  destroy(s, p, r) { kitUnkeys(r); },
  onParam(key, s, p) {
    if (key === 'view') { s.tracks = []; for (const q of s.ps) q.tr = p.view === 'cloud' ? [q.x, q.y] : null; }
    if (key === 'medium' || key === 'bg') for (const o of s.objs) if (o.type === 'gm') lrGmReset(o, s.t);
  },
  panelExtra(panel, r) {
    r._lrIns = h('section', { class: 'inspector' }); panel.append(r._lrIns); lrInspector(r);
    panel.append(h('section', {}, h('h2', { text: '計数' }), h('div', { class: 'actions' },
      kitBtn('すべての計数管を数え直す', () => { for (const o of r.s.objs) if (o.type === 'gm') lrGmReset(o, r.s.t); kitToast(r.s, 'すべての計数管を 0 にもどしました'); }))));
  },
  panelBottom(panel, r) { kitIO(panel, r, '実験台の配置'); },
  update(s, p, dt) { lrStep(s, p, dt); },
  draw(g, s, p, st, r) { lrDraw(g, s, p, st, r); },
  pointer: LR_POINTER,
  readouts(s, p) {
    const out = [{ label: '飛んでいる放射線', text: `${s.ps.length} 個` }];
    const { gm, src, d, th } = lrPick(s);
    if (!gm) { out.push({ label: 'GM計数管', text: '（置かれていません）' }); return out; }
    const T = s.t - gm.t0, n = T > 0.2 ? gm.N / T : NaN;
    out.push(
      { label: `計数${gm.label ? '（' + gm.label + '）' : ''}`, sym: 'N', v: gm.N, unit: '回', digits: 0 },
      { label: '数えた時間', v: T, unit: '秒', digits: 1 },
      { label: '計数率（数えはじめてから）', sym: 'n', v: n, unit: '回/秒', sig: 3 },
      { label: '計数率のばらつきの目安', text: T > 0.2 ? `± ${fmt(Math.sqrt(Math.max(gm.N, 1)) / T, 2)}<span class="unit">回/秒</span>` : '—' },
      { label: '直近 10 秒の計数率', v: lrRate(gm, s.t, 10), unit: '回/秒', sig: 3 },
      { label: 'いちばん近い線源までの距離', sym: 'd', v: d, unit: 'cm', sig: 3 },
      { label: 'あいだの板の厚さ', sym: 'x', v: th * 10, unit: 'mm', sig: 3 },
    );
    const so = lrGet(s, s.sel);
    if (so && so.type === 'src') out.push({ label: '選んだ線源の放射能', v: lrAct(so, s.t), unit: 'Bq', sig: 3 });
    return out;
  },
  readNote: '放射線は 1 つずつでたらめに出るので、計数はばらつきます。N 回数えたときのばらつきの目安は ±√N 回です。長く数えるほど、計数率は正確になります。',
  series: [
    { key: 'n10', label: '直近 10 秒の計数率', sym: 'n', unit: '回/秒', color: 'q-heat', get: s => { const { gm } = lrPick(s); return gm ? lrRate(gm, s.t, 10) : NaN; } },
    { key: 'N', label: '計数', sym: 'N', unit: '回', get: s => { const { gm } = lrPick(s); return gm ? gm.N : NaN; } },
    { key: 'A', label: '線源の放射能', sym: 'A', unit: 'Bq', get: s => { const o = s.objs.find(q => q.type === 'src'); return o ? lrAct(o, s.t) : NaN; } },
    { key: 'np', label: '飛んでいる放射線の数', unit: '個', get: s => s.ps.length },
  ],
  columns: [
    { key: 'd', label: '距離', sym: 'd', unit: 'cm', get: s => lrPick(s).d, sig: 3 },
    { key: 'x', label: '板の厚さ', sym: 'x', unit: 'mm', get: s => lrPick(s).th * 10, sig: 3 },
    { key: 'n', label: '計数率', sym: 'n', unit: '回/秒', get: s => { const { gm } = lrPick(s); const T = gm ? s.t - gm.t0 : 0; return T > 0.2 ? gm.N / T : NaN; }, sig: 3 },
    { key: 'N', label: '計数', sym: 'N', unit: '回', get: s => { const { gm } = lrPick(s); return gm ? gm.N : NaN; }, sig: 4 },
    { key: 'T', label: '数えた時間', unit: '秒', get: s => { const { gm } = lrPick(s); return gm ? s.t - gm.t0 : NaN; }, sig: 3 },
    { key: 'inv2', label: '1/d²', unit: 'cm⁻²', calc: q => 1 / (q.d * q.d), sig: 3 },
    { key: 'ln', label: 'ln n', calc: q => Math.log(q.n), sig: 3 },
  ],
});

