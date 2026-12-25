'use strict';
/* ============================================================
   ラボ（流体）
   水路（風洞）を真上から見た 2 次元の流れを、格子ボルツマン法（D2Q9・BGK）で解く。
   左から一様な流れが入り、右から出ていく。円柱・角柱・板・翼・管のしぼり・壁を置くと、
   そのまわりの流れ（速さ・渦・圧力）と、物体が受ける力（抗力・揚力）がその場で求まる。
   長さの単位は cm。格子 1 マス ＝ 0.6 cm、格子の速さ 0.1 ＝ 10 cm/s、時間 1 ステップ ＝ 0.006 s。
   ============================================================ */
const LF_W = 120, LF_H = 48, LF_DX = 0.6;
/* 計算する範囲は、画面に見える水路（LF_W × LF_H）より広くとる：上流 LF_ML、下流 LF_MR、上下 LF_MY。
   見えない所まで流れを計算しておくと、水路のふちの影響（流れがせばめられる効果）が小さくなる */
const LF_ML = 24, LF_MR = 20, LF_MY = 24;
const LF_X0 = -LF_ML, LF_Y0 = -LF_MY;
const LF_NX = Math.round((LF_W + LF_ML + LF_MR) / LF_DX), LF_NY = Math.round((LF_H + 2 * LF_MY) / LF_DX);
const LF_VI = Math.round(LF_ML / LF_DX), LF_VJ = Math.round(LF_MY / LF_DX), LF_VNX = Math.round(LF_W / LF_DX), LF_VNY = Math.round(LF_H / LF_DX);
const lfGX = x => (x - LF_X0) / LF_DX, lfGY = y => (y - LF_Y0) / LF_DX;     // cm → 格子の座標
const lfCX = i => LF_X0 + (i + 0.5) * LF_DX, lfCY = j => LF_Y0 + (j + 0.5) * LF_DX;  // マスの中心 → cm
const LF_C = 150;                  // 格子の速さ 1 が何 cm/s か
const LF_DTL = LF_DX / LF_C;       // 1 ステップの時間 [s]
/* 1 コマの計算回数：1 回の計算にかかる時間をはかって、計算に使うのが 1 コマ 14 ms ほどになるようにする（1〜7 回） */
const LF_KF = { k: 7, ms: 0 };
const LF_SUB = 1;                  // 1 回の計算で進める格子のステップ数（1 コマに何回計算するかは、端末の速さに合わせて決まる）
const LF_EX = [0, 1, 0, -1, 0, 1, -1, -1, 1], LF_EY = [0, 0, 1, 0, -1, 1, 1, -1, -1], LF_WT = [4 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 36, 1 / 36, 1 / 36, 1 / 36], LF_OPP = [0, 3, 4, 1, 2, 7, 8, 5, 6];
const LF_REFL = [0, 1, 4, 3, 2, 8, 7, 6, 5];   // 上下の向きだけを反対にする（すべる壁）
const LF_ROTOR = { savonius: 'サボニウス（半円の羽根）', paddle: '平らな羽根（水車）', cup: 'カップ（風速計）', gyro: '翼（ジャイロミル）' };
const LF_TYPES = {
  cyl: { name: '円柱', short: '円柱', def: { R: 4, spin: 0 } },
  rotor: { name: '風車・水車（回る物体）', short: '風車', def: { kind: 'savonius', n: 2, R: 10, mode: 'free', load: 0.15, lam: 1, th: 0, w: 0 } },
  box: { name: '角柱', short: '角柱', def: { w: 8, hh: 8 } },
  plate: { name: '板', short: '板', def: { L: 12 } },
  wing: { name: '翼', short: '翼', def: { c: 26, camber: 2 } },
  nozzle: { name: '管のしぼり（上下対称）', short: 'しぼり', def: { L: 36, gap: 20 } },
  wall: { name: '壁', short: '壁', def: { L: 20 } },
  probe: { name: '観測点（速さと圧力）', short: '観測点', def: {} },
  smoke: { name: '煙の出口', short: '煙', def: {} },
};
const LF_ICON = {
  select: '<path d="M5 3l11 6.5-4.8 1.4L9 16z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>',
  del: '<path d="M5 6h10M8 6V4h4v2M6.5 6l.8 10h5.4l.8-10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  cyl: '<circle cx="10" cy="10" r="6" fill="currentColor"/>',
  rotor: '<path d="M10 10a4 4 0 0 1 8 0M10 10a4 4 0 0 1-8 0" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="10" cy="10" r="1.6" fill="currentColor"/>',
  box: '<rect x="4.5" y="4.5" width="11" height="11" rx="1" fill="currentColor"/>',
  plate: '<rect x="8.6" y="2" width="2.8" height="16" rx="1" fill="currentColor"/>',
  wing: '<path d="M2 11c3-5 10-6 16-2-5 1-11 3-16 2z" fill="currentColor"/>',
  nozzle: '<path d="M1 3h5l4 4h0l4-4h5M1 17h5l4-4 4 4h5" fill="none" stroke="currentColor" stroke-width="2"/>',
  wall: '<path d="M10 2v16" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/>',
  probe: '<circle cx="10" cy="10" r="5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 2v4M10 14v4M2 10h4M14 10h4" stroke="currentColor" stroke-width="1.5"/>',
  smoke: '<path d="M3 10h4" stroke="currentColor" stroke-width="2.4"/><circle cx="10" cy="10" r="1.6" fill="currentColor"/><circle cx="14" cy="9" r="1.6" fill="currentColor"/><circle cx="17.5" cy="11" r="1.6" fill="currentColor"/>',
};
const LF_TOOLS = [
  ['道具', [['select', '選ぶ・動かす'], ['del', '取り除く']]],
  ['流れの中に置く', [['cyl', '円柱'], ['box', '角柱'], ['plate', '板'], ['wing', '翼'], ['wall', '壁'], ['nozzle', '管のしぼり']]],
  ['回る物', [['rotor', '風車・水車']]],
  ['見る・測る', [['smoke', '煙の出口'], ['probe', '観測点']]],
];
const LF_PRESETS = {
  karman: {
    name: '円柱のうしろにできる渦（カルマン渦）',
    note: '流れの中に円柱を置くと、うしろに左右交互の渦が並んで流れていきます（カルマン渦）。旗がはためいたり、電線が風で鳴ったりするのはこの渦のためです。円柱は渦がはがれるたびに上下に押され、揚力の向きが交互に入れかわります（グラフ）。',
    opts: { U: 10, nu: 0.45, view: 'vort', walls: false, rake: true }, sel: 'cyl',
    objs: [['cyl', 22, 24.3, 0, { R: 4 }]],
  },
  wing: {
    name: '翼にはたらく揚力',
    note: '翼の上側では流れが速く、圧力が低くなります（青）。下側では流れが遅く、圧力が高くなります（赤）。この圧力の差で、翼は上向きの力（揚力）を受けます。翼を選んで迎え角を変え、揚力係数がどう変わるか調べましょう。',
    opts: { U: 10, nu: 0.7, view: 'press', walls: false, rake: true }, sel: 'wing',
    objs: [['wing', 40, 24, 6, { c: 30, camber: 2 }]],
  },
  stall: {
    name: '迎え角を大きくすると流れがはがれる（はく離）',
    note: '迎え角を大きくすると、翼の上側で流れが翼の面からはがれ、うしろに大きな渦ができます（はく離）。抗力係数は迎え角 4° のときの約 2.5 倍になり、力もゆれるようになります。本物の飛行機のような速い流れ（レイノルズ数が 100 万以上）では、このとき揚力が急に小さくなります（失速）。このラボの流れはおそく粘り気が大きい（Re が数百）ので、揚力が急に落ちるところまでは現れません。迎え角を少しずつ小さくして、流れが翼に沿うようになるところを探しましょう。',
    opts: { U: 10, nu: 0.7, view: 'vort', walls: false, rake: true }, sel: 'wing',
    objs: [['wing', 40, 24, 24, { c: 30, camber: 2 }]],
  },
  venturi: {
    name: '管の太い所と細い所（連続の式・ベルヌーイの定理）',
    note: '管がしぼられた所では、同じ時間に同じ量の水が通るため流れが速くなります（連続の式 S₁v₁ ＝ S₂v₂）。速い所ほど圧力が低くなります（ベルヌーイの定理 p ＋ ½ρv² ＝ 一定）。観測点 P1・P2 の速さと圧力（グラフ）を比べましょう。',
    opts: { U: 5, nu: 1.2, view: 'speed', walls: true, rake: true }, sel: 'nozzle',
    objs: [['nozzle', 62, 24, 0, { L: 40, gap: 20 }], ['probe', 22, 24, 0, {}], ['probe', 62, 24, 0, {}]],
  },
  reynolds: {
    name: '粘り気と渦（レイノルズ数）',
    note: '粘り気が大きい（レイノルズ数が小さい）と、円柱のうしろの渦は 2 つ並んだまま止まっています。「流体の粘り気」を小さくしていくと、ある所から渦が交互にはがれて流れ出します。レイノルズ数 Re ＝ UD／ν は、流れのようすを決める大事な数です。',
    opts: { U: 8, nu: 3, view: 'vort', walls: false, rake: true }, sel: 'cyl',
    objs: [['cyl', 22, 24.3, 0, { R: 4 }]],
  },
  shapes: {
    name: '形による抵抗のちがい',
    note: '流れに向けた板・円柱・流線形（翼）が受ける抗力を比べます。うしろに大きな渦をつくる形ほど、抗力が大きくなります（板 ＞ 円柱 ＞ 流線形）。それぞれを選ぶと、右に抗力と抗力係数 C_D が出ます。C_D は、板と円柱では流れに向いた幅、流線形では前後の長さをもとに計算した値なので、形のちがうものどうしは抗力で比べましょう。たがいの渦がぶつからないように、ずらして並べてあります。',
    opts: { U: 8, nu: 0.8, view: 'vort', walls: false, rake: true }, sel: 'plate',
    objs: [['plate', 20, 40, 0, { L: 8 }], ['cyl', 55, 24.2, 0, { R: 4 }], ['wing', 90, 8, 0, { c: 22, camber: 0 }]],
  },
  savonius: {
    name: '流れで回る風車（サボニウス風車）',
    note: '半円の羽根を 2 枚組み合わせた風車です。へこんだ側に流れを受けると大きな力、ふくらんだ側では小さな力しか受けないので、その差で回ります。羽根を選んで、羽根の数や形、発電機の負荷を変えてみましょう。負荷が軽すぎると速く空回りし、重すぎると止まってしまいます。効率（グラフ）がいちばん大きくなる負荷を探しましょう。中心のすきまを小さくすると、止まった状態から回り出せない向き（死点）ができます。止まってしまったら「手で回す」ではずみをつけましょう。粘り気は空気と同じにしてあります。風車のうしろの渦の流れが大きくゆれるので、回転数もゆっくり上下します。',
    opts: { U: 12, nu: 0.15, view: 'vort', walls: false, rake: true }, sel: 'rotor',
    objs: [['rotor', 34, 24, 0, { kind: 'savonius', n: 2, R: 11, mode: 'free', load: 0.25 }]],
  },
  waterwheel: {
    name: '下半分だけに流れが当たる水車',
    note: '平らな羽根の水車は、まわりじゅうから同じように流れを受けると回りません（上と下で力が打ち消し合う）。水路の上半分を板でふさいで、下半分だけに流れが当たるようにすると回り出します。昔の水車（下掛け水車）と同じしくみです。',
    opts: { U: 6, nu: 0.4, view: 'speed', walls: true, rake: true }, sel: 'rotor',
    objs: [['wall', 24, 34, 0, { L: 20 }], ['rotor', 36, 24, 0, { kind: 'paddle', n: 6, R: 10, mode: 'free', load: 0.1 }]],
  },
  magnus: {
    name: '回転する円柱にはたらく力（マグヌス効果）',
    note: '円柱を反時計回りに回すと、上側の表面は流れと逆向き、下側の表面は流れと同じ向きに動きます。下側の流れが速く（圧力が低く）なり、円柱は下向きの力（揚力）を受けます（色は圧力）。回す向きを変えると、力の向きも反対になります。',
    opts: { U: 8, nu: 0.7, view: 'press', walls: false, rake: true }, sel: 'cyl',
    objs: [['cyl', 30, 24, 0, { R: 5, spin: 2 }]],
  },
  empty: { name: '何もない水路', note: '', opts: { U: 10, nu: 0.8, view: 'speed', walls: false, rake: true }, sel: null, objs: [] },
};

/* ----- 状態 ----- */
function lfWorld() {
  const n = LF_NX * LF_NY;
  return { objs: [], nid: 1, sel: null, tool: 'select', hist: [], note: '', dirty: true, toast: null,
    f: Array.from({ length: 9 }, () => new Float32Array(n)), f2: Array.from({ length: 9 }, () => new Float32Array(n)), rho: new Float32Array(n), ux: new Float32Array(n), uy: new Float32Array(n), solid: new Uint8Array(n),
    uwx: new Float32Array(n), uwy: new Float32Array(n), F: [], ps: [], emitT: 0, blown: 0, ready: false };
}
function lfAdd(s, type, x, y, ang, props) {
  const O = Object.assign({ id: 'f' + (s.nid++), type, x, y, ang: ang || 0, Fx: 0, Fy: 0 }, JSON.parse(JSON.stringify(LF_TYPES[type].def)), props || {});
  s.objs.push(O); s.dirty = true; return O;
}
function lfLoadPreset(r, key, silent) {
  const s = r.s, pr = LF_PRESETS[key];
  if (!silent) lfPush(r);
  s.objs = []; s.nid = 1;
  for (const [t, x, y, a, pp] of pr.objs) lfAdd(s, t, x, y, a, pp);
  s.note = pr.note; s.preset = key;
  const sp = pr.sel && s.objs.find(o => o.type === pr.sel); s.sel = sp ? sp.id : null;
  if (r.p) for (const [k, v] of Object.entries(pr.opts || {})) { if (r.setParamValue) r.setParamValue(k, v); else r.p[k] = v; }
  s.ready = false; s.dirty = true;
  if (r._lfIns) { lfInspector(r); r.refreshSeries && r.refreshSeries(); }
  if (!silent) lfToast(s, `例題「${pr.name}」を開きました`);
}
const lfJSON = s => ({ v: 1, objs: s.objs.map(o => { const c = Object.assign({}, o); delete c.Fx; delete c.Fy; return c; }) });
function lfFromJSON(s, d) { s.objs = []; s.nid = 1; for (const o of d.objs || []) if (LF_TYPES[o.type]) s.objs.push(Object.assign({ Fx: 0, Fy: 0 }, o, { id: 'f' + (s.nid++) })); s.sel = null; s.dirty = true; }
function lfPush(r) { const s = r.s; s.hist.push(JSON.stringify(lfJSON(s))); if (s.hist.length > 80) s.hist.shift(); if (r._lfUndo) r._lfUndo.disabled = false; }
function lfUndo(r) {
  const s = r.s; if (!s.hist.length) return;
  const sel = s.sel; lfFromJSON(s, JSON.parse(s.hist.pop())); if (s.objs.find(o => o.id === sel)) s.sel = sel;
  if (r._lfUndo) r._lfUndo.disabled = !s.hist.length;
  lfInspector(r); r.refreshSeries(); lfToast(s, '元に戻しました');
}
function lfToast(s, text) { s.toast = { text, until: performance.now() + 2600 }; }
const lfGet = (s, id) => s.objs.find(o => o.id === id) || null;

/* ----- 形 ----- */
function lfRot(O) { return (O.type === 'wing' ? -O.ang : O.ang) * DEG; }
/* 物体の座標系（a：流れの向き、b：それに垂直）に直す */
function lfLocal(O, x, y) { const t = lfRot(O), c = Math.cos(t), sn = Math.sin(t), dx = x - O.x, dy = y - O.y; return [dx * c + dy * sn, -dx * sn + dy * c]; }
function lfWingY(O, xc) {
  /* NACA 4 けた翼（厚さは翼弦の thick %、ふつうは 12 %）。xc は前縁 0 〜 後縁 1 */
  const t = clamp(O.thick ?? 12, 2, 30) / 100, m = (O.camber || 0) / 100, P = 0.4, x = clamp(xc, 0, 1);
  const yt = 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
  const yc = m ? (x < P ? m / (P * P) * (2 * P * x - x * x) : m / ((1 - P) ** 2) * ((1 - 2 * P) + 2 * P * x - x * x)) : 0;
  return [yc * O.c, yt * O.c];
}
function lfInside(O, x, y) {
  switch (O.type) {
    case 'cyl': return (x - O.x) ** 2 + (y - O.y) ** 2 <= O.R * O.R;
    case 'rotor': return lfRotorInside(O, x, y);
    case 'box': { const [a, b] = lfLocal(O, x, y); return Math.abs(a) <= O.w / 2 && Math.abs(b) <= O.hh / 2; }
    case 'plate': { const [a, b] = lfLocal(O, x, y); return Math.abs(a) <= 0.6 && Math.abs(b) <= O.L / 2; }
    case 'wall': { const [a, b] = lfLocal(O, x, y); return Math.abs(a) <= 0.7 && Math.abs(b) <= O.L / 2; }
    case 'wing': { const [a, b] = lfLocal(O, x, y), xc = (a + O.c / 2) / O.c; if (xc < 0 || xc > 1) return false; const [yc, yt] = lfWingY(O, xc); return Math.abs(b - yc) <= Math.max(yt, 0.35); }
    case 'nozzle': { const d = Math.abs(x - O.x); if (d > O.L / 2) return false; const half = LF_H / 2 - (LF_H / 2 - O.gap / 2) * 0.5 * (1 + Math.cos(Math.PI * d / (O.L / 2))); return Math.abs(y - LF_H / 2) > half; }
  }
  return false;
}
const LF_SOLID = ['cyl', 'box', 'plate', 'wall', 'wing', 'nozzle', 'rotor'];
/* 風車・水車の形。羽根 1 枚を a 軸（中心から外へ）・b 軸の座標で作り、羽根の数だけ回して並べる。
   形のパラメータ（ないときは標準の値）：
   サボニウス  gap：重なり比 e/d（羽根の内側の端どうしのずれ ÷ 羽根の幅。負なら中心で離れる）、flat：扁平率、arc：羽根の開き角
   平らな羽根  pl：根元の位置（半径に対する割合）、pitch：板の傾き
   カップ      cs：カップの大きさ（半径に対する割合）、flat：扁平率
   翼          ch：翼弦（半径に対する割合）、pitch：取り付け角 */
const LF_RSHAPE = { gap: 0.3, flat: 0, arc: 180, pl: 0.1, pitch: 0, cs: 0.3, ch: 0.55 };
const lfRS = (O, k) => (O[k] ?? LF_RSHAPE[k]);
function lfBladeLocal(O) {
  const R = O.R, out = [];
  const arcPts = (ac, A, B, u0, u1, n) => { const pts = []; for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n; pts.push([ac + A * Math.cos(u), B * Math.sin(u)]); } return pts; };
  if (O.kind === 'savonius') {
    const g = lfRS(O, 'gap'), d = R / (1 - g / 2), rb = d / 2, ac = R - rb, B = rb * (1 - lfRS(O, 'flat')), al = lfRS(O, 'arc') * DEG;
    out.push({ line: arcPts(ac, rb, B, Math.PI / 2 - al / 2, Math.PI / 2 + al / 2, 28), w: 1.1 });
  } else if (O.kind === 'paddle') {
    const a0 = lfRS(O, 'pl') * R, L = R - a0, ph = lfRS(O, 'pitch') * DEG;
    out.push({ line: [[a0, 0], [a0 + L * Math.cos(ph), L * Math.sin(ph)]], w: 1.2 });
  } else if (O.kind === 'cup') {
    const rc = lfRS(O, 'cs') * R, B = rc * (1 - lfRS(O, 'flat'));
    out.push({ line: [[0, 0], [R - rc, 0]], w: 0.7 }, { line: arcPts(R - rc, rc, B, 0, Math.PI, 20), w: 1.1 });
  } else if (O.kind === 'gyro') {
    const c = lfRS(O, 'ch') * R, ph = lfRS(O, 'pitch') * DEG, cp = Math.cos(ph), sp = Math.sin(ph), up = [], lo = [];
    for (let i = 0; i <= 24; i++) {
      const sc = (1 - Math.cos(Math.PI * i / 24)) / 2, [, yt] = lfWingY({ c, camber: 0 }, sc), t = Math.max(yt, 0.3), bb = c / 2 - sc * c;
      /* 翼弦は円の接線の向き（b 軸）。取り付け角だけ、翼の中心のまわりに回す */
      up.push([R + t * cp - bb * sp, t * sp + bb * cp]); lo.push([R - t * cp - bb * sp, -t * sp + bb * cp]);
    }
    out.push({ poly: up.concat(lo.reverse()) }, { line: [[0.13 * R, 0], [R - 0.4, 0]], w: 0.5, deco: true });
  }
  return out;
}
/* 置いた位置・回転角での形（cm）。当たり判定用に、それぞれの囲み（bb）もつける */
function lfRotorShapes(O) {
  const loc = lfBladeLocal(O), out = [];
  for (let k = 0; k < O.n; k++) {
    const th = (O.th || 0) + TAU * k / O.n, c = Math.cos(th), sn = Math.sin(th), P = ([a, b]) => [O.x + a * c - b * sn, O.y + a * sn + b * c];
    for (const sh of loc) {
      const pts = (sh.line || sh.poly).map(P), m = (sh.w || 0) / 2 + 0.6;
      const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
      out.push(Object.assign({}, sh, sh.line ? { line: pts } : { poly: pts }, { bb: [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m] }));
    }
  }
  return out;
}
function lfSegD2(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-12, t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / L2, 0, 1);
  return sq(x - a[0] - dx * t) + sq(y - a[1] - dy * t);
}
function lfRotorInside(O, x, y, shapes) {
  const r = Math.hypot(x - O.x, y - O.y);
  if (O.kind !== 'savonius' && r <= 0.13 * O.R + 0.5) return true;   // 軸（サボニウスは軸がなく、真ん中を流れが通りぬける）
  if (r > O.R + 3) return false;
  for (const sh of shapes || lfRotorShapes(O)) {
    if (sh.deco || x < sh.bb[0] || x > sh.bb[2] || y < sh.bb[1] || y > sh.bb[3]) continue;
    if (sh.line) { const hw = Math.max(sh.w / 2, 0.35); for (let i = 1; i < sh.line.length; i++) if (lfSegD2(x, y, sh.line[i - 1], sh.line[i]) <= hw * hw) return true; continue; }
    const P = sh.poly; let inn = false;
    for (let i = 0, k = P.length - 1; i < P.length; k = i++) if ((P[i][1] > y) !== (P[k][1] > y) && x < (P[k][0] - P[i][0]) * (y - P[i][1]) / (P[k][1] - P[i][1]) + P[i][0]) inn = !inn;
    if (inn) return true;
  }
  return false;
}
/* 物体の輪郭（描画用、cm） */
function lfOutline(O) {
  const t = lfRot(O), c = Math.cos(t), sn = Math.sin(t), P = (a, b) => [O.x + a * c - b * sn, O.y + a * sn + b * c];
  switch (O.type) {
    case 'cyl': { const pts = []; for (let k = 0; k <= 40; k++) { const a = TAU * k / 40; pts.push([O.x + O.R * Math.cos(a), O.y + O.R * Math.sin(a)]); } return pts; }
    case 'box': return [P(-O.w / 2, -O.hh / 2), P(O.w / 2, -O.hh / 2), P(O.w / 2, O.hh / 2), P(-O.w / 2, O.hh / 2), P(-O.w / 2, -O.hh / 2)];
    case 'plate': return [P(-0.6, -O.L / 2), P(0.6, -O.L / 2), P(0.6, O.L / 2), P(-0.6, O.L / 2), P(-0.6, -O.L / 2)];
    case 'wall': return [P(-0.7, -O.L / 2), P(0.7, -O.L / 2), P(0.7, O.L / 2), P(-0.7, O.L / 2), P(-0.7, -O.L / 2)];
    case 'wing': { const up = [], lo = []; for (let k = 0; k <= 40; k++) { const xc = (1 - Math.cos(Math.PI * k / 40)) / 2, [yc, yt] = lfWingY(O, xc), a = xc * O.c - O.c / 2; up.push(P(a, yc + yt)); lo.push(P(a, yc - yt)); } return up.concat(lo.reverse()); }
    case 'nozzle': {
      const top = [], bot = [];
      for (let k = 0; k <= 40; k++) { const x = O.x - O.L / 2 + O.L * k / 40, d = Math.abs(x - O.x), half = LF_H / 2 - (LF_H / 2 - O.gap / 2) * 0.5 * (1 + Math.cos(Math.PI * d / (O.L / 2))); top.push([x, LF_H / 2 + half]); bot.push([x, LF_H / 2 - half]); }
      return { top, bot };
    }
  }
  return [[O.x, O.y]];
}
/* 力を求めるときの代表の長さ（流れに垂直な幅、翼は翼弦） */
function lfRefLen(O) {
  switch (O.type) {
    case 'cyl': return 2 * O.R;
    case 'rotor': return 2 * O.R;
    case 'box': { const t = lfRot(O); return Math.abs(O.hh * Math.cos(t)) + Math.abs(O.w * Math.sin(t)); }
    case 'plate': case 'wall': return Math.max(1.2, Math.abs(O.L * Math.cos(lfRot(O))));
    case 'wing': return O.c;
    case 'nozzle': return LF_H - O.gap;
  }
  return 1;
}

/* ----- 格子ボルツマン法 ----- */
function lfTau(p) { const nu = p.nu * LF_DTL / (LF_DX * LF_DX); return 0.5 + 3 * nu; }
function lfULat(p) { return p.U / LF_C; }
/* 開いた境界：となりのマス nb の速さを使い、密度は 1（圧力は入口と同じ）にする。平衡からのずれはとなりと同じにする */
const LF_NB = new Float64Array(9);
function lfOpenBC(f, c, nb) {
  let r = 0, mx = 0, my = 0;
  for (let q = 0; q < 9; q++) { const v = f[q][nb]; LF_NB[q] = v; r += v; mx += LF_EX[q] * v; my += LF_EY[q] * v; }
  if (!(r > 0.2)) r = 1;
  const vx = mx / r, vy = my / r, u2 = 1.5 * (vx * vx + vy * vy);
  for (let q = 0; q < 9; q++) { const eu = LF_EX[q] * vx + LF_EY[q] * vy, e = LF_WT[q] * (1 + 3 * eu + 4.5 * eu * eu - u2); f[q][c] = e + (LF_NB[q] - r * e); }
}
/* f は向きごとの 9 枚の配列（f[q][マスの番号]） */
function lfEqInto(f, c, rho, ux, uy) {
  const u2 = 1.5 * (ux * ux + uy * uy);
  for (let i = 0; i < 9; i++) { const eu = LF_EX[i] * ux + LF_EY[i] * uy; f[i][c] = LF_WT[i] * rho * (1 + 3 * eu + 4.5 * eu * eu - u2); }
}
function lfBuild(s, p) {
  const n = LF_NX * LF_NY, solid = s.solid, prev = new Uint8Array(solid), pux = new Float32Array(s.uwx), puy = new Float32Array(s.uwy);
  solid.fill(0); s.uwx.fill(0); s.uwy.fill(0);
  const U = lfULat(p);
  s.objs.forEach((O, k) => {
    if (!LF_SOLID.includes(O.type)) return;
    let x0 = 0, x1 = LF_W, y0 = LF_Y0, y1 = LF_H - LF_Y0;
    if (O.type !== 'nozzle') { const r = O.type === 'cyl' ? O.R : O.type === 'rotor' ? O.R + 3 : O.type === 'wing' ? O.c / 2 + 1 : O.type === 'box' ? Math.hypot(O.w, O.hh) / 2 : O.L / 2 + 1; x0 = O.x - r - 1; x1 = O.x + r + 1; y0 = O.y - r - 1; y1 = O.y + r + 1; }
    else { x0 = O.x - O.L / 2 - 1; x1 = O.x + O.L / 2 + 1; }
    const i0 = clamp(Math.floor(lfGX(x0)), 1, LF_NX - 2), i1 = clamp(Math.ceil(lfGX(x1)), 1, LF_NX - 2), j0 = clamp(Math.floor(lfGY(y0)), 0, LF_NY - 1), j1 = clamp(Math.ceil(lfGY(y1)), 0, LF_NY - 1);
    /* 回る物の表面の速さ（格子の単位）：角速度 ω（1 ステップあたり）× 中心からの距離 */
    const om = O.type === 'rotor' ? (O.w || 0) : O.type === 'cyl' && O.spin ? O.spin * U / (O.R / LF_DX) : 0;
    const cxc = lfGX(O.x), cyc = lfGY(O.y);
    let I = 0;
    const RS = O.type === 'rotor' ? lfRotorShapes(O) : null;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (RS ? lfRotorInside(O, lfCX(i), lfCY(j), RS) : lfInside(O, lfCX(i), lfCY(j))) {
      const c = j * LF_NX + i; solid[c] = k + 1;
      const rx = i + 0.5 - cxc, ry = j + 0.5 - cyc;
      if (om) { s.uwx[c] = -om * ry; s.uwy[c] = om * rx; }
      I += rx * rx + ry * ry;
    }
    if (O.type === 'rotor') O._I = Math.max(400, 10 * I);
  });
  /* 管（上下が壁）のときは、見える水路の上下のふちを壁にし、その外は計算しない */
  if (p.walls) for (let j = 0; j < LF_NY; j++) if (j <= LF_VJ || j >= LF_VJ + LF_VNY - 1) for (let i = 0; i < LF_NX; i++) solid[j * LF_NX + i] = 255;
  /* 物体がどいた所には、流れを入れなおす（動いていた壁の速さで） */
  /* 密度は、まわりの流体のマスの平均にする（1 にすると、圧力の低い所に急に高い圧力のマスができて、羽根をたたいてしまう） */
  for (let c = 0; c < n; c++) if (prev[c] && !solid[c]) {
    const vx = prev[c] < 255 && (pux[c] || puy[c]) ? pux[c] : U, vy = prev[c] < 255 && (pux[c] || puy[c]) ? puy[c] : 0;
    const i = c % LF_NX, j = (c - i) / LF_NX; let rs = 0, rn = 0;
    for (let q = 1; q < 9; q++) { const a = i + LF_EX[q], b = j + LF_EY[q]; if (a < 0 || a >= LF_NX || b < 0 || b >= LF_NY) continue; const d = b * LF_NX + a; if (!solid[d] && !prev[d]) { rs += s.rho[d]; rn++; } }
    const r = rn ? rs / rn : 1;
    lfEqInto(s.f, c, r, vx, vy); s.rho[c] = r; s.ux[c] = vx; s.uy[c] = vy;
  }
  lfLinks(s); s._lk = new Float64Array(s.links.length / 6);
  s.dirty = false;
}
function lfReset(s, p) {
  const n = LF_NX * LF_NY, U = lfULat(p);
  s.dirty = true; lfBuild(s, p);
  for (let c = 0; c < n; c++) {
    const j = Math.floor(c / LF_NX), i = c % LF_NX;
    /* 左右対称な形でも渦がはがれ始めるように、ほんの少しだけ乱す */
    const vy = U * 0.02 * Math.sin(TAU * i / LF_NX * 3) * Math.sin(Math.PI * j / LF_NY);
    lfEqInto(s.f, c, 1, U, vy); s.rho[c] = 1; s.ux[c] = U; s.uy[c] = vy;
  }
  s.ps = []; s.emitT = 0; s.ready = true; s.Ui = U;
  for (const O of s.objs) { O.Fx = 0; O.Fy = 0; O.fxs = []; if (O.type === 'rotor') { O.w = O.mode === 'motor' ? O.lam * U / (O.R / LF_DX) : 0; O.tq = 0; O.tqI = 0; O.pw = 0; O._acc = null; } }
}
const LF_G = new Float64Array(9);
/* 格子ボルツマン法の 1 ステップ：衝突（正則化 BGK）と流れ（押し出し）をまとめて行う */
function lfStepLB(s, p) {
  const NX = LF_NX, NY = LF_NY, f = s.f, f2 = s.f2, solid = s.solid, rho = s.rho, ux = s.ux, uy = s.uy, G = LF_G;
  const [F0, F1, F2, F3, F4, F5, F6, F7, F8] = f, [H0, H1, H2, H3, H4, H5, H6, H7, H8] = f2;
  const tau = lfTau(p), U = lfULat(p), walls = p.walls, CS2 = 18 * Math.SQRT2 * 0.13 ** 2;
  const nObj = s.objs.length, Fx = new Float64Array(nObj + 1), Fy = new Float64Array(nObj + 1), Tq = new Float64Array(nObj + 1), uwx = s.uwx, uwy = s.uwy;
  const ocx = new Float64Array(nObj + 1), ocy = new Float64Array(nObj + 1); s.objs.forEach((O, k) => { ocx[k + 1] = lfGX(O.x); ocy[k + 1] = lfGY(O.y); });
  const W0 = 4 / 9, W1 = 1 / 9, W2 = 1 / 36;
  for (let j = 0; j < NY; j++) {
    const edgeRow = j === 0 || j === NY - 1;
    for (let i = 0; i < NX; i++) {
      const c = j * NX + i; if (solid[c]) continue;
      const f0 = F0[c], f1 = F1[c], fa = F2[c], f3 = F3[c], f4 = F4[c], f5 = F5[c], f6 = F6[c], f7 = F7[c], f8 = F8[c];
      let r = f0 + f1 + fa + f3 + f4 + f5 + f6 + f7 + f8;
      if (!(r > 0.2 && r < 5)) r = 1;
      const ir = 1 / r;
      let vx = (f1 - f3 + f5 - f6 - f7 + f8) * ir, vy = (fa - f4 + f5 + f6 - f7 - f8) * ir;
      const sp = vx * vx + vy * vy; if (sp > 0.16) { const q = 0.4 / Math.sqrt(sp); vx *= q; vy *= q; }
      rho[c] = r; ux[c] = vx; uy[c] = vy;
      /* 応力（平衡からのずれ）：Π = Σ e e f − ρ(1/3 + u u) */
      const pxx = f1 + f3 + f5 + f6 + f7 + f8 - r * (1 / 3 + vx * vx), pyy = fa + f4 + f5 + f6 + f7 + f8 - r * (1 / 3 + vy * vy), pxy = f5 - f6 + f7 - f8 - r * vx * vy;
      /* 格子より小さい渦の効果（スマゴリンスキーのモデル）：ひずみの大きい所だけ粘り気を足す。
         空気くらいの小さい粘り気では、格子で表せない細かい渦がノイズになるのを防ぐ */
      const Qn = Math.sqrt(pxx * pxx + pyy * pyy + 2 * pxy * pxy), te = 0.5 * (tau + Math.sqrt(tau * tau + CS2 * Qn * ir)), A = (1 - 1 / te) * 4.5;
      const u2 = 1.5 * (vx * vx + vy * vy), rw0 = W0 * r, rw1 = W1 * r, rw2 = W2 * r;
      const nx = A * W1 * (2 / 3 * pxx - 1 / 3 * pyy), ny = A * W1 * (2 / 3 * pyy - 1 / 3 * pxx), nd = A * W2 * (2 / 3) * (pxx + pyy), nxy = A * W2 * 2 * pxy;
      const a = vx + vy, b = vy - vx;
      const e1 = 4.5 * vx * vx - u2, e2 = 4.5 * vy * vy - u2, e5 = 4.5 * a * a - u2, e6 = 4.5 * b * b - u2;
      const g1 = rw1 * (1 + 3 * vx + e1) + nx, g3 = rw1 * (1 - 3 * vx + e1) + nx, g2 = rw1 * (1 + 3 * vy + e2) + ny, g4 = rw1 * (1 - 3 * vy + e2) + ny;
      const g5 = rw2 * (1 + 3 * a + e5) + nd + nxy, g7 = rw2 * (1 - 3 * a + e5) + nd + nxy, g6 = rw2 * (1 + 3 * b + e6) + nd - nxy, g8 = rw2 * (1 - 3 * b + e6) + nd - nxy;
      H0[c] = rw0 * (1 - u2) - A * W0 * (pxx + pyy) / 3;
      if (!edgeRow && i > 0 && i < NX - 1) {
        /* 内側のマス：となりへ押し出す。となりが物体なら、はね返して力を記録する（8 方向を書き下して速くしている） */
        let t, sd;
          t = c+1; sd = solid[t];
          if (!sd) H1[t] = g1;
          else { const cu = uwx[t], fb = g1 - 6 * W1 * r * cu; H3[c] = fb; if (sd < 255) { const m = g1 + fb; Fx[sd] += m;  Tq[sd] += (i + 1.0 - ocx[sd]) * (0) - (j + 0.5 - ocy[sd]) * (m); } }
          t = c+NX; sd = solid[t];
          if (!sd) H2[t] = g2;
          else { const cu = uwy[t], fb = g2 - 6 * W1 * r * cu; H4[c] = fb; if (sd < 255) { const m = g2 + fb;  Fy[sd] += m; Tq[sd] += (i + 0.5 - ocx[sd]) * (m) - (j + 1.0 - ocy[sd]) * (0); } }
          t = c-1; sd = solid[t];
          if (!sd) H3[t] = g3;
          else { const cu = -uwx[t], fb = g3 - 6 * W1 * r * cu; H1[c] = fb; if (sd < 255) { const m = g3 + fb; Fx[sd] += -m;  Tq[sd] += (i + 0.0 - ocx[sd]) * (0) - (j + 0.5 - ocy[sd]) * (-m); } }
          t = c-NX; sd = solid[t];
          if (!sd) H4[t] = g4;
          else { const cu = -uwy[t], fb = g4 - 6 * W1 * r * cu; H2[c] = fb; if (sd < 255) { const m = g4 + fb;  Fy[sd] += -m; Tq[sd] += (i + 0.5 - ocx[sd]) * (-m) - (j + 0.0 - ocy[sd]) * (0); } }
          t = c+1+NX; sd = solid[t];
          if (!sd) H5[t] = g5;
          else { const cu = uwx[t]+uwy[t], fb = g5 - 6 * W2 * r * cu; H7[c] = fb; if (sd < 255) { const m = g5 + fb; Fx[sd] += m; Fy[sd] += m; Tq[sd] += (i + 1.0 - ocx[sd]) * (m) - (j + 1.0 - ocy[sd]) * (m); } }
          t = c-1+NX; sd = solid[t];
          if (!sd) H6[t] = g6;
          else { const cu = -uwx[t]+uwy[t], fb = g6 - 6 * W2 * r * cu; H8[c] = fb; if (sd < 255) { const m = g6 + fb; Fx[sd] += -m; Fy[sd] += m; Tq[sd] += (i + 0.0 - ocx[sd]) * (m) - (j + 1.0 - ocy[sd]) * (-m); } }
          t = c-1-NX; sd = solid[t];
          if (!sd) H7[t] = g7;
          else { const cu = -uwx[t]-uwy[t], fb = g7 - 6 * W2 * r * cu; H5[c] = fb; if (sd < 255) { const m = g7 + fb; Fx[sd] += -m; Fy[sd] += -m; Tq[sd] += (i + 0.0 - ocx[sd]) * (-m) - (j + 0.0 - ocy[sd]) * (-m); } }
          t = c+1-NX; sd = solid[t];
          if (!sd) H8[t] = g8;
          else { const cu = uwx[t]-uwy[t], fb = g8 - 6 * W2 * r * cu; H6[c] = fb; if (sd < 255) { const m = g8 + fb; Fx[sd] += m; Fy[sd] += -m; Tq[sd] += (i + 1.0 - ocx[sd]) * (-m) - (j + 0.0 - ocy[sd]) * (m); } }

        continue;
      }
      G[1] = g1; G[2] = g2; G[3] = g3; G[4] = g4; G[5] = g5; G[6] = g6; G[7] = g7; G[8] = g8;
      /* ふちのマス */
      for (let q = 1; q < 9; q++) {
        const ti = i + LF_EX[q], tj = j + LF_EY[q];
        if (ti < 0 || ti >= NX) continue;
        if (tj < 0 || tj >= NY) {
          if (walls) { f2[LF_OPP[q]][c] = G[q]; continue; }
          /* 計算範囲の上下のふち：いったんすべる壁としてはね返し、このあと「開いた境界」に置きかえる */
          const sc = j * NX + ti; if (solid[sc]) f2[LF_OPP[q]][c] = G[q]; else f2[LF_REFL[q]][sc] = G[q];
          continue;
        }
        const tc = tj * NX + ti;
        if (solid[tc]) f2[LF_OPP[q]][c] = G[q]; else f2[q][tc] = G[q];
      }
    }
  }
  lfCurved(s, f2, rho, Fx, Fy);
  /* 入口から入る速さの調整：入口は圧力も決めてあるので、管の中で流れにくいと、入る量が設定より少なくなる。
     実際に流れている量を入口の近くで測り、設定の速さになるように、ゆっくり合わせる（音の波がはね返らない、やわらかい入口のまま） */
  if (!walls) s.Ui = U;
  else { let fl = 0, nf = 0; for (let j = 0; j < NY; j++) { const c = j * NX + 4; if (!solid[c]) { fl += ux[c]; nf++; } }
    if (nf) s.Ui = clamp((s.Ui ?? U) + 0.0015 * (U - fl / nf), 0.3 * U, 2 * U); }
  /* 入口（左）：決まった速さで流れこむ。出口（右）：となりと同じにする */
  for (let j = 0; j < NY; j++) {
    const c0 = j * NX; if (!solid[c0]) lfEqInto(f2, c0, 1, s.Ui ?? U, 0);
    const c1 = j * NX + NX - 1, c2 = c1 - 1; if (!solid[c1] && !solid[c2]) lfOpenBC(f2, c1, c2);
  }
  /* 上下の見えないふち：圧力をまわりと同じに保った「開いた境界」（流れが物体をよけて外へふくらめるので、せまい水路の影響が小さくなる） */
  if (!walls) for (let i = 1; i < NX - 1; i++) { const a = i, b = (NY - 1) * NX + i; if (!solid[a] && !solid[a + NX]) lfOpenBC(f2, a, a + NX); if (!solid[b] && !solid[b - NX]) lfOpenBC(f2, b, b - NX); }
  s.f = f2; s.f2 = f;
  /* 力（ならして表示する） */
  for (let k = 0; k < nObj; k++) {
    const O = s.objs[k]; O.Fx += (Fx[k + 1] - O.Fx) * 0.02; O.Fy += (Fy[k + 1] - O.Fy) * 0.02; O.FxI = Fx[k + 1]; O.FyI = Fy[k + 1];
    if (O.type === 'rotor') {
      /* 回転の運動方程式 Iα ＝ τ（流体）− τ（発電機の負荷） */
      const Rc = O.R / LF_DX, tq = Tq[k + 1];
      O.tqI = tq; O._ts = (O._ts || 0) + tq; O._tn = (O._tn || 0) + 1;
      /* トルクと仕事率は、羽根 1 枚ぶん回るあいだの平均で表示する（回る角度によって大きく変わるため） */
      O._acc = O._acc || { t: 0, p: 0, a: 0, n: 0 }; O._acc.t += tq;
      /* 流れで回るときの仕事率は、発電機が取り出した分（負荷のトルク × 角速度）。流れがした仕事から、回転の勢いの増減を除いたものになる */
      O._acc.p += O.mode === 'motor' ? tq * O.w : O.load * 0.5 * U * Rc ** 3 * O.w * O.w; O._acc.a += Math.abs(O.w); O._acc.n++;
      if (O._acc.a >= TAU / O.n || O._acc.n > 4000) { O.tq = O._acc.t / O._acc.n; O.pw = O._acc.p / O._acc.n; O._acc = { t: 0, p: 0, a: 0, n: 0 }; }
      if (O.mode === 'motor') O.w = clamp(O.lam, -1.8, 1.8) * U / Rc;
      else { const load = O.load * 0.5 * U * Rc ** 3; O.w += (tq - load * O.w) / O._I; O.w = clamp(O.w, -0.15 / Rc, 0.15 / Rc); }
      O.th = ((O.th || 0) + O.w) % TAU;
    }
  }
}
/* 物体の表面の位置：流体のマスの中心から物体のマスの中心へ向かう線の上で、表面までの割合 q（0〜1）を求めておく。
   これを使ってはね返しを補間すると（Bouzidi ほか 2001 年）、丸い物体や傾いた物体が、マス目の階段ではなく、本当の形として流れにはたらく */
function lfLinks(s) {
  const A = [];
  s.objs.forEach((O, k) => {
    if (!LF_SOLID.includes(O.type) || O.type === 'rotor' || O.type === 'nozzle') return;
    const r = O.type === 'cyl' ? O.R : O.type === 'wing' ? O.c / 2 + 1 : O.type === 'box' ? Math.hypot(O.w, O.hh) / 2 : O.L / 2 + 1;
    const i0 = clamp(Math.floor(lfGX(O.x - r)) - 2, 2, LF_NX - 3), i1 = clamp(Math.ceil(lfGX(O.x + r)) + 2, 2, LF_NX - 3), j0 = clamp(Math.floor(lfGY(O.y - r)) - 2, 2, LF_NY - 3), j1 = clamp(Math.ceil(lfGY(O.y + r)) + 2, 2, LF_NY - 3);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const c = j * LF_NX + i; if (s.solid[c]) continue;
      for (let d = 1; d < 9; d++) {
        const b = c + LF_EX[d] + LF_EY[d] * LF_NX, a = c - LF_EX[d] - LF_EY[d] * LF_NX; if (s.solid[b] !== k + 1 || s.solid[a]) continue;
        const x = lfCX(i), y = lfCY(j), ex = LF_EX[d] * LF_DX, ey = LF_EY[d] * LF_DX; let lo = 0, hi = 1;
        for (let n = 0; n < 12; n++) { const m = (lo + hi) / 2; if (lfInside(O, x + ex * m, y + ey * m)) hi = m; else lo = m; }
        const cu = LF_EX[d] * s.uwx[b] + LF_EY[d] * s.uwy[b];
        A.push(c, d, a, (lo + hi) / 2, 6 * LF_WT[d] * cu, k + 1);
      }
    }
  });
  s.links = Float64Array.from(A);
}
/* 流れを進めたあと、物体の表面ではね返った分を、表面の本当の位置に合わせて直す（受ける力も同じだけ直す） */
function lfCurved(s, f, rho, Fx, Fy) {
  const A = s.links; if (!A) return;
  for (let n = 0; n < A.length; n += 6) {
    const c = A[n], d = A[n + 1], a = A[n + 2], q = A[n + 3], w = A[n + 4] * rho[c], k = A[n + 5], o = LF_OPP[d], old = f[o][c], g = old + w;   // g：物体へ向かっていた分
    const v = q < 0.5 ? 2 * q * g + (1 - 2 * q) * f[d][c] - w : (g + (2 * q - 1) * f[o][a] - w) / (2 * q);
    A[n + 1] = d; s._lk[n / 6] = v; Fx[k] += LF_EX[d] * (v - old); Fy[k] += LF_EY[d] * (v - old);
  }
  for (let n = 0; n < A.length; n += 6) f[LF_OPP[A[n + 1]]][A[n]] = s._lk[n / 6];
}
/* 格子の値を、(x, y) cm で双一次補間して読む */
function lfAt(s, arr, x, y) {
  const fx = clamp(lfGX(x) - 0.5, 0, LF_NX - 1.001), fy = clamp(lfGY(y) - 0.5, 0, LF_NY - 1.001), i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j, c = j * LF_NX + i;
  return arr[c] * (1 - a) * (1 - b) + arr[c + 1] * a * (1 - b) + arr[c + LF_NX] * (1 - a) * b + arr[c + LF_NX + 1] * a * b;
}
function lfSolidAt(s, x, y) { const i = Math.floor(lfGX(x)), j = Math.floor(lfGY(y)); if (i < 0 || i >= LF_NX || j < 0 || j >= LF_NY) return false; return !!s.solid[j * LF_NX + i]; }
/* 物体の表面の圧力：入口の圧力より高い所は面を押す赤い矢印、低い所は面から引く青い矢印。長さは圧力係数 Cp ＝ (p − p∞)／(½ρU²) に比例 */
function lfDrawSurfP(g, s, p, st, O) {
  if (!s.rho) return;
  let pts = lfOutline(O); if (!pts || pts.length < 4) return;
  const n0 = pts.length, step = Math.max(1, Math.round(n0 / 44));
  const pInf = lfProbe(s, 3, LF_H / 2).p, q = 0.5 * 1000 * (p.U / 100) ** 2;
  if (!(q > 0)) return;
  for (let i = 0; i < n0; i += step) {
    const a = pts[(i - 1 + n0) % n0], b = pts[(i + 1) % n0], c = pts[i];
    let nx = b[1] - a[1], ny = -(b[0] - a[0]); const L = Math.hypot(nx, ny); if (L < 1e-6) continue; nx /= L; ny /= L;
    if (lfInside(O, c[0] + nx * 0.8, c[1] + ny * 0.8)) { nx = -nx; ny = -ny; }
    const ox = c[0] + nx * 1.3, oy = c[1] + ny * 1.3;
    if (ox < 0 || ox > LF_W || oy < 0 || oy > LF_H || lfSolidAt(s, ox, oy)) continue;
    const cp = (lfProbe(s, ox, oy).p - pInf) / q, len = clamp(Math.abs(cp), 0, 2.5) * 16;
    if (len < 2) continue;
    const X0 = st.X(c[0]), Y0 = st.Y(c[1]), ux = nx, uy = -ny;
    if (cp > 0) D.arrow(g, X0 + ux * (len + 2), Y0 + uy * (len + 2), X0 + ux * 2, Y0 + uy * 2, 'rgba(229,72,77,0.85)', 1.6, 5);
    else D.arrow(g, X0 + ux * 2, Y0 + uy * 2, X0 + ux * (len + 2), Y0 + uy * (len + 2), 'rgba(61,123,217,0.85)', 1.6, 5);
  }
}
/* 観測点の速さ [cm/s] と、入口との圧力の差 [Pa]（水の密度 1000 kg/m³ として） */
function lfProbe(s, x, y) {
  const vx = lfAt(s, s.ux, x, y), vy = lfAt(s, s.uy, x, y), r = lfAt(s, s.rho, x, y);
  return { v: Math.hypot(vx, vy) * LF_C, p: 1000 * (LF_C / 100) ** 2 * (r - 1) / 3 };
}
function lfStep(s, p, dt) {
  if (!s.ready) lfReset(s, p);
  if (s.dirty) lfBuild(s, p);
  const moving = s.objs.some(O => O.type === 'rotor');
  { const cy = s.objs.find(O => O.type === 'cyl' && O.spin); if (cy) s.cylAng = ((s.cylAng || 0) + Math.abs(cy.spin) * lfULat(p) / (cy.R / LF_DX) * LF_SUB) % TAU; }
  const tq = performance.now();
  for (let k = 0; k < LF_SUB; k++) { if (moving && (s._kb = (s._kb || 0) + 1) % 2) lfBuild(s, p); lfStepLB(s, p); }
  { const ms = performance.now() - tq; LF_KF.ms = LF_KF.ms ? LF_KF.ms * 0.95 + ms * 0.05 : ms; LF_KF.k = clamp(Math.floor(14 / Math.max(0.3, LF_KF.ms)), 1, 7); }
  /* 計算がこわれたら、やり直す */
  let bad = false; if ((s._kc = (s._kc || 0) + 1) % 7 === 0) for (let c = 0; c < s.rho.length; c += 97) if (!Number.isFinite(s.rho[c]) || s.rho[c] > 3) { bad = true; break; }
  if (bad) { lfReset(s, p); s.blown++; lfToast(s, '流れが速すぎて計算がくずれたので、はじめからにしました。速さを下げるか、粘り気を大きくしてください'); return; }
  /* 煙：入口に並べた口と、置いた「煙の出口」から出す */
  s.emitT += dt;
  if (s.emitT >= 0.06) {
    s.emitT = 0;
    if (p.rake) for (let k = 0; k < 16; k++) s.ps.push({ x: 0.4, y: LF_H * (k + 0.5) / 16, a: 0, g: k % 2 });
    for (const O of s.objs) if (O.type === 'smoke') for (let k = 0; k < 2; k++) s.ps.push({ x: O.x + (Math.random() - 0.5) * 0.3, y: O.y + (Math.random() - 0.5) * 0.3, a: 0, g: 2 });
  }
  /* 煙の粒は、7 ステップ分ためてまとめて動かす（粒が多くても重くならないように） */
  s._pdt = (s._pdt || 0) + dt; if (s._pdt < 7 * LF_DTL - 1e-9) return;
  const pdt = s._pdt; s._pdt = 0;
  const step = pdt * LF_C, keep = [];
  for (const q of s.ps) {
    const vx = lfAt(s, s.ux, q.x, q.y), vy = lfAt(s, s.uy, q.x, q.y);
    q.x += vx * step; q.y += vy * step; q.a += pdt;
    if (q.x > LF_W || q.x < 0 || q.y < 0 || q.y > LF_H || q.a > 40 || lfSolidAt(s, q.x, q.y)) continue;
    keep.push(q);
  }
  s.ps = keep.length > 7000 ? keep.slice(keep.length - 7000) : keep;
}

/* ----- 描画 ----- */
const LF_PAL_SPEED = [[20, 40, 90], [40, 110, 200], [80, 200, 220], [245, 230, 100], [240, 140, 46], [214, 51, 108]];
function lfPal(pal, t) { t = clamp(t, 0, 1) * (pal.length - 1); const i = Math.min(pal.length - 2, Math.floor(t)), u = t - i, a = pal[i], b = pal[i + 1]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; }
function lfDiv(z) { /* -1 青 ← 白 → 赤 +1 */
  z = clamp(z, -1, 1); const w = Theme.dark ? [28, 36, 44] : [250, 251, 252], R = [214, 51, 60], B = [40, 100, 214];
  const c = z > 0 ? R : B, u = Math.abs(z) ** 0.8; return [w[0] + (c[0] - w[0]) * u, w[1] + (c[1] - w[1]) * u, w[2] + (c[2] - w[2]) * u];
}
function lfDraw(g, s, p, st, r) {
  if (!s.ready) lfReset(s, p);
  if (s.dirty) lfBuild(s, p);
  st.fit(0, LF_W, 0, LF_H, { l: 14, r: 14, t: 42, b: 34 });
  st.paper({ grid: false });
  if (!s.cv) { s.cv = document.createElement('canvas'); s.cv.width = LF_VNX; s.cv.height = LF_VNY; s.img = s.cv.getContext('2d').createImageData(LF_VNX, LF_VNY); }
  const data = s.img.data, U = Math.max(1e-4, lfULat(p)), NX = LF_NX, NY = LF_NY, ux = s.ux, uy = s.uy, rho = s.rho, solid = s.solid;
  const ref = 8 / LF_DX;                 // 渦の強さの目安に使う長さ（8 cm）
  for (let vj = 0; vj < LF_VNY; vj++) for (let vi = 0; vi < LF_VNX; vi++) {
    const i = vi + LF_VI, j = vj + LF_VJ, c = j * NX + i, k4 = ((LF_VNY - 1 - vj) * LF_VNX + vi) * 4;
    let col;
    if (solid[c]) col = Theme.dark ? [70, 78, 86] : [120, 128, 136];
    else if (p.view === 'speed') col = lfPal(LF_PAL_SPEED, Math.hypot(ux[c], uy[c]) / (U * 2.2) * p.gain);
    else if (p.view === 'press') col = lfDiv((rho[c] - 1) / 3 / (0.5 * U * U) * 0.6 * p.gain);
    else {
      const ip = Math.min(NX - 1, i + 1), im = Math.max(0, i - 1), jp = Math.min(NY - 1, j + 1), jm = Math.max(0, j - 1);
      const w = (uy[j * NX + ip] - uy[j * NX + im]) / 2 - (ux[jp * NX + i] - ux[jm * NX + i]) / 2;
      col = lfDiv(w * ref / U * 0.35 * p.gain);
    }
    data[k4] = col[0]; data[k4 + 1] = col[1]; data[k4 + 2] = col[2]; data[k4 + 3] = 255;
  }
  s.cv.getContext('2d').putImageData(s.img, 0, 0);
  const X = st.X.bind(st), Y = st.Y.bind(st), L = st.L.bind(st);
  g.save(); g.imageSmoothingEnabled = true; g.drawImage(s.cv, X(0), Y(LF_H), L(LF_W), L(LF_H)); g.restore();
  /* 煙 */
  if (s.ps.length) {
    const dark = p.view === 'speed' || Theme.dark;
    g.save();
    for (const q of s.ps) {
      const al = clamp(1 - q.a / 40, 0.15, 1);
      g.fillStyle = q.g === 2 ? `rgba(255,140,40,${0.85 * al})` : dark ? `rgba(255,255,255,${(q.g ? 0.55 : 0.85) * al})` : `rgba(40,48,58,${(q.g ? 0.45 : 0.75) * al})`;
      g.fillRect(X(q.x) - 1, Y(q.y) - 1, 2.2, 2.2);
    }
    g.restore();
  }
  /* 速度の矢印 */
  if (p.arrows) {
    g.save(); g.strokeStyle = Theme.dark || p.view === 'speed' ? 'rgba(255,255,255,0.75)' : 'rgba(30,40,50,0.6)'; g.fillStyle = g.strokeStyle; g.lineWidth = 1.1;
    for (let y = 3; y < LF_H; y += 6) for (let x = 3; x < LF_W; x += 6) {
      if (lfSolidAt(s, x, y)) continue;
      const vx = lfAt(s, ux, x, y) / U, vy = lfAt(s, uy, x, y) / U, len = Math.min(1.6, Math.hypot(vx, vy)) * L(2.4);
      if (len < 1.5) continue; const a = Math.atan2(vy, vx), x0 = X(x), y0 = Y(y), x1 = x0 + Math.cos(a) * len, y1 = y0 - Math.sin(a) * len;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - Math.cos(a - 0.5) * 4, y1 + Math.sin(a - 0.5) * 4); g.lineTo(x1 - Math.cos(a + 0.5) * 4, y1 + Math.sin(a + 0.5) * 4); g.closePath(); g.fill();
    }
    g.restore();
  }
  /* 水路のふち（壁があるときは管の壁） */
  { const x0 = X(0), y0 = Y(LF_H), w = L(LF_W), hh = L(LF_H);
    if (p.walls) for (const yy of [y0 - 7, y0 + hh]) kMetal(g, x0 - 4, yy, w + 8, 7, '#8d969f', { r: 2, vert: false });
    else { g.save(); g.setLineDash([5, 5]); g.strokeStyle = rgba(C('ink-3'), 0.7); g.lineWidth = 1; g.strokeRect(x0, y0, w, hh); g.restore(); }
    /* 入口の矢印 */
    for (let k = 0; k < 4; k++) { const yy = Y(LF_H * (k + 0.5) / 4); D.arrow(g, x0 - 12, yy, x0 + 4, yy, C('q-vel'), 2, 7); }
  }
  /* 物体 */
  const ink = C('ink');
  s.objs.forEach((O, k) => {
    const sel = s.sel === O.id, hov = s.hover === O.id, hl = sel || hov ? rgba(s.tool === 'del' && hov ? C('q-force') : C('accent'), sel ? 0.55 : 0.35) : null;
    if (LF_SOLID.includes(O.type)) {
      if (O.type === 'rotor') {
        const cx = X(O.x), cy = Y(O.y);
        if (hl) D.circle(g, cx, cy, L(O.R) + 6, null, hl, 4);
        g.save(); g.setLineDash([3, 4]); D.circle(g, cx, cy, L(O.R), null, rgba(C('ink-3'), 0.6), 1); g.restore();
        for (const sh of lfRotorShapes(O)) {
          g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
          if (sh.poly) { g.beginPath(); sh.poly.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.closePath(); g.fillStyle = '#e6e9ec'; g.fill(); g.strokeStyle = '#3e464e'; g.lineWidth = 1.2; g.stroke(); }
          else { g.beginPath(); sh.line.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.strokeStyle = '#3e464e'; g.lineWidth = L(sh.w) + 2.4; g.stroke(); g.strokeStyle = O.kind === 'savonius' ? '#e8833a' : '#c9d0d6'; g.lineWidth = L(sh.w); g.stroke(); }
          g.restore();
        }
        if (O.kind !== 'savonius') kBall(g, cx, cy, Math.max(4, L(0.13 * O.R)), '#59636c'); D.circle(g, cx, cy, 2.4, '#59636c');
        if (p.vals) {
          const rpm = O.w / LF_DTL / TAU * 60, Rc = O.R / LF_DX, lam = O.w * Rc / U, cp = O.pw / (0.5 * U ** 3 * 2 * Rc);
          kLabel(g, `${fmt(Math.abs(rpm), 3)} 回/分 ${rpm >= 0 ? '↺' : '↻'}`, cx, cy - L(O.R) - 10, { size: 11, weight: 700, align: 'center', color: C('ink') });
          if (O.mode === 'free') kLabel(g, `周速比 ${fmtFix(Math.abs(lam), 2)} ・ 効率 ${fmtFix(cp * 100, 1)} %`, cx, cy + L(O.R) + 18, { size: 10.5, align: 'center', color: C('ink-2') });
          else kLabel(g, `モーターで回す ・ 周速比 ${fmtFix(O.lam, 2)}`, cx, cy + L(O.R) + 18, { size: 10.5, align: 'center', color: C('ink-2') });
        }
      } else if (O.type === 'nozzle') {
        const o = lfOutline(O);
        for (const [edge, yb] of [[o.top, LF_H], [o.bot, 0]]) {
          g.save(); g.beginPath(); g.moveTo(X(edge[0][0]), Y(yb)); edge.forEach(([x, y]) => g.lineTo(X(x), Y(y))); g.lineTo(X(edge[edge.length - 1][0]), Y(yb)); g.closePath();
          const gr = g.createLinearGradient(0, Y(yb), 0, Y(LF_H / 2)); gr.addColorStop(0, '#6b737b'); gr.addColorStop(1, '#c9d0d6'); g.fillStyle = gr; g.fill(); g.strokeStyle = hl || '#3e464e'; g.lineWidth = hl ? 3 : 1.2; g.stroke(); g.restore();
        }
      } else {
        const pts = lfOutline(O).map(([x, y]) => [X(x), Y(y)]);
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        g.save(); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
        const gr = O.type === 'cyl' ? g.createRadialGradient(X(O.x) - L(O.R) * 0.35, Y(O.y) - L(O.R) * 0.35, 1, X(O.x), Y(O.y), L(O.R)) : g.createLinearGradient(x0, y0, x0, y1);
        const base = O.type === 'wing' ? '#e6e9ec' : O.type === 'wall' ? '#8d969f' : '#b9c1c8';
        gr.addColorStop(0, mixHex(base, '#ffffff', 0.6)); gr.addColorStop(0.5, base); gr.addColorStop(1, mixHex(base, '#000000', 0.35));
        g.fillStyle = gr; g.fill(); g.strokeStyle = hl || '#3e464e'; g.lineWidth = hl ? 3 : 1.2; g.stroke(); g.restore();
        if (O.type === 'cyl' && O.spin) { const a0 = (s.cylAng || 0) * Math.sign(O.spin), rr = L(O.R) * 0.6; for (let q = 0; q < 3; q++) { const a = a0 + q * TAU / 3; D.line(g, X(O.x), Y(O.y), X(O.x) + Math.cos(a) * rr, Y(O.y) - Math.sin(a) * rr, '#59636c', 1.6); } g.save(); g.strokeStyle = C('q-mom'); g.lineWidth = 2; g.beginPath(); g.arc(X(O.x), Y(O.y), L(O.R) + 6, O.spin > 0 ? -2.4 : -0.7, O.spin > 0 ? -0.7 : -2.4, O.spin < 0); g.stroke(); g.restore(); }
      }
      /* 力の矢印（抗力・揚力） */
      if (p.force && O.type !== 'nozzle' && O.type !== 'wall' && O.type !== 'rotor') {
        const Lr = lfRefLen(O) / LF_DX, q = 0.5 * U * U * Lr, cd = O.Fx / q, cl = O.Fy / q, cx = X(O.x), cy = Y(O.y), kk = 22;
        if (Math.abs(cd) > 0.02) D.arrow(g, cx, cy, cx + clamp(cd, -4, 4) * kk, cy, '#e5484d', 2.6, 9);
        if (Math.abs(cl) > 0.02) D.arrow(g, cx, cy, cx, cy - clamp(cl, -4, 4) * kk, '#2e9e4f', 2.6, 9);
        if (p.vals) { const lx = cx + Math.max(L(lfRefLen(O)) / 2, 12) + 6; D.text(g, `C_D ${fmtFix(cd, 2)}`.replace('C_D', 'Cᴅ'), lx, cy - L(lfRefLen(O)) / 2 - 4, { size: 10.5, weight: 700, color: '#c0392b', bg: rgba(C('sheet'), 0.8) }); D.text(g, `Cʟ ${fmtFix(cl, 2)}`, lx, cy - L(lfRefLen(O)) / 2 + 10, { size: 10.5, weight: 700, color: '#2e7d32', bg: rgba(C('sheet'), 0.8) }); }
      }
      if (p.surfp && O.type !== 'nozzle' && O.type !== 'wall' && O.type !== 'rotor') lfDrawSurfP(g, s, p, st, O);
      if (p.vals && O.type === 'wing') D.text(g, `迎え角 ${fmt(O.ang, 3)}°`, X(O.x), Y(O.y) + L(O.c * 0.12) + 18, { size: 10.5, align: 'center', color: ink, bg: rgba(C('sheet'), 0.8) });
    } else if (O.type === 'probe') {
      const x = X(O.x), y = Y(O.y), idx = s.objs.filter(q => q.type === 'probe').indexOf(O);
      if (hl) D.circle(g, x, y, 14, hl);
      D.circle(g, x, y, 7, null, '#ffffff', 3.5); D.circle(g, x, y, 7, null, C('q-pot'), 2);
      D.line(g, x - 11, y, x - 4, y, C('q-pot'), 2); D.line(g, x + 4, y, x + 11, y, C('q-pot'), 2);
      const v = lfProbe(s, O.x, O.y);
      D.text(g, `P${idx + 1}  ${fmt(v.v, 3)} cm/s  ${v.p >= 0 ? '+' : ''}${fmtFix(v.p, 2)} Pa`, x + 10, y - 10, { size: 11, weight: 700, color: C('q-pot'), bg: rgba(C('sheet'), 0.88) });
    } else if (O.type === 'smoke') {
      const x = X(O.x), y = Y(O.y);
      if (hl) D.circle(g, x, y, 13, hl);
      kMetal(g, x - 12, y - 3, 12, 6, '#8d969f', { r: 2, vert: false }); D.circle(g, x, y, 3.5, '#ff8c28', '#7a3a10', 1);
    }
  });
  /* 選んだ物の回転のつまみ */
  const Os = lfGet(s, s.sel);
  if (Os && s.tool === 'select' && ['box', 'plate', 'wing', 'wall'].includes(Os.type)) {
    const hd = lfHandle(Os);
    D.line(g, X(Os.x), Y(Os.y), X(hd[0]), Y(hd[1]), rgba(C('accent'), 0.9), 1.4, [3, 3]);
    D.circle(g, X(hd[0]), Y(hd[1]), 7, C('sheet'), C('accent'), 2.4);
    D.text(g, '↻', X(hd[0]), Y(hd[1]) + 4, { size: 11, align: 'center', weight: 700, color: C('accent') });
  }
  /* 色の説明 */
  const lx = X(0), ly = Y(0) + 22;
  const lab = { speed: '色：流れの速さ（青 遅い → 赤 速い）', vort: '色：渦（赤 反時計回り・青 時計回り）', press: '色：圧力（赤 高い・青 低い）' }[p.view];
  D.text(g, lab, lx, ly, { size: 11, color: C('ink-2') });
  if (st.w >= 640) D.text(g, `流れ ${fmt(p.U, 3)} cm/s ・ 粘り気 ${fmt(p.nu, 2)} cm²/s`, X(LF_W), ly, { size: 11, align: 'right', color: C('ink-2') });
  const hint = { select: '物をドラッグで動かす。板・角柱・翼・壁は ↻ で回せます', del: '取り除く物をクリック' }[s.tool] || `「${LF_TYPES[s.tool] ? LF_TYPES[s.tool].short : ''}」：置きたい場所をクリック`;
  st.barLeft(hint);
  st.barRight(`水路 ${LF_W} cm × ${LF_H} cm`);
  kitDrawToast(g, s, st, 34);
}
function lfHandle(O) {
  const t = lfRot(O), u = [Math.cos(t), Math.sin(t)], v = [-Math.sin(t), Math.cos(t)];
  if (O.type === 'wing') return [O.x + u[0] * (O.c / 2 + 3), O.y + u[1] * (O.c / 2 + 3)];
  if (O.type === 'box') { const r = Math.hypot(O.w, O.hh) / 2 + 3; return [O.x + v[0] * r, O.y + v[1] * r]; }
  return [O.x + v[0] * (O.L / 2 + 3), O.y + v[1] * (O.L / 2 + 3)];
}

/* ----- 操作 ----- */
function lfHit(s, w, st) {
  for (let k = s.objs.length - 1; k >= 0; k--) {
    const O = s.objs[k];
    if (O.type === 'probe' || O.type === 'smoke') { if (Math.hypot(w.px - st.X(O.x), w.py - st.Y(O.y)) < 12) return O; continue; }
    if (O.type === 'nozzle') { if (Math.abs(w.x - O.x) < O.L / 2 && Math.abs(w.y - LF_H / 2) > O.gap / 2 - 1) return O; continue; }
    if (O.type === 'rotor') { if (Math.hypot(w.x - O.x, w.y - O.y) < O.R) return O; continue; }
    if (lfInside(O, w.x, w.y)) return O;
    const pts = lfOutline(O); let d = Infinity;
    for (let i = 1; i < pts.length; i++) d = Math.min(d, lcSegDist(w.px, w.py, st.X(pts[i - 1][0]), st.Y(pts[i - 1][1]), st.X(pts[i][0]), st.Y(pts[i][1])));
    if (d < 8) return O;
  }
  return null;
}
const LF_POINTER = {
  hover(s, p, w, r) {
    const st = r.stage;
    if (s.tool === 'select') { const O = lfGet(s, s.sel); if (O && ['box', 'plate', 'wing', 'wall'].includes(O.type)) { const hd = lfHandle(O); if (Math.hypot(w.px - st.X(hd[0]), w.py - st.Y(hd[1])) < 11) { s.hover = null; return 'grab'; } } }
    if (s.tool === 'select' || s.tool === 'del') { const O = lfHit(s, w, st); s.hover = O ? O.id : null; return O ? (s.tool === 'del' ? 'pointer' : 'grab') : ''; }
    s.hover = null; return 'crosshair';
  },
  down(s, p, w, r) {
    const st = r.stage;
    if (s.tool === 'select') {
      const Os = lfGet(s, s.sel);
      if (Os && ['box', 'plate', 'wing', 'wall'].includes(Os.type)) { const hd = lfHandle(Os); if (Math.hypot(w.px - st.X(hd[0]), w.py - st.Y(hd[1])) < 11) { s.drag = { kind: 'rot', id: Os.id, pushed: false }; return true; } }
      const O = lfHit(s, w, st);
      if (!O) { s.sel = null; lfInspector(r); r.refreshSeries(); return false; }
      if (s.sel !== O.id) { s.sel = O.id; lfInspector(r); r.refreshSeries(); }
      s.drag = { kind: 'move', id: O.id, dx: O.x - w.x, dy: O.y - w.y, pushed: false };
      return true;
    }
    if (s.tool === 'del') { const O = lfHit(s, w, st); if (O) lfDelete(r, O.id); return false; }
    if (LF_TYPES[s.tool]) {
      lfPush(r);
      const O = lfAdd(s, s.tool, +clamp(w.x, 2, LF_W - 2).toFixed(1), +clamp(w.y, 1, LF_H - 1).toFixed(1), 0);
      if (O.type === 'nozzle') O.y = LF_H / 2;
      s.sel = O.id; lfInspector(r); lfSetTool(r, 'select'); r.refreshSeries();
      lfToast(s, `${LF_TYPES[O.type].short}を置きました`);
    }
    return false;
  },
  move(s, p, w, r) {
    const d = s.drag; if (!d) return;
    const O = lfGet(s, d.id); if (!O) return;
    if (!d.pushed) { lfPush(r); d.pushed = true; }
    if (d.kind === 'move') { O.x = +clamp(w.x + d.dx, 2, LF_W - 2).toFixed(1); O.y = O.type === 'nozzle' ? LF_H / 2 : +clamp(w.y + d.dy, 0, LF_H).toFixed(1); }
    else {
      const phi = Math.atan2(w.y - O.y, w.x - O.x) / DEG;
      let a = O.type === 'wing' ? -phi : phi - 90;
      a = Math.round(a); const near = Math.round(a / 15) * 15; if (Math.abs(a - near) <= 2) a = near;
      a = ((a + 540) % 360) - 180;
      O.ang = O.type === 'wing' ? clamp(a, -20, 40) : a;
    }
    if (LF_SOLID.includes(O.type)) s.dirty = true;
  },
  up(s, p, w, r) { const d = s.drag; s.drag = null; if (d && d.pushed) lfInspector(r); },
};
function lfDelete(r, id) { const s = r.s; lfPush(r); s.objs = s.objs.filter(o => o.id !== id); if (s.sel === id) s.sel = null; s.dirty = true; lfInspector(r); r.refreshSeries(); }
function lfSetTool(r, k) { r.s.tool = k; (r._lfBtns || []).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === k))); }
function lfInspector(r) {
  const box = r._lfIns; if (!box) return;
  const s = r.s; box.innerHTML = '';
  box.append(h('h2', { text: '選んだ物' }));
  const O = lfGet(s, s.sel);
  if (!O) { box.append(h('p', { class: 'note', html: '「選ぶ・動かす」で物をクリックすると、ここで値を変えられます。' + (s.note ? `<br><br><b>この例題について</b><br>${s.note}` : '') })); return; }
  box.append(h('p', { class: 'ins-title', text: LF_TYPES[O.type].name }));
  let pushed = 0; const once = () => { const now = performance.now(); if (now - pushed > 900) lfPush(r); pushed = now; };
  const add = (q, v, f) => box.append(makeSlider(Object.assign({ key: uid('lf') }, q), v, x => { once(); f(x); s.dirty = true; }));
  switch (O.type) {
    case 'cyl':
      add({ label: '半径', sym: 'r', unit: 'cm', min: 1, max: 12, step: 0.5 }, O.R, v => { O.R = v; });
      add({ label: '回転（表面の速さ ÷ 流れの速さ、＋は反時計回り）', unit: '', min: -3, max: 3, step: 0.1 }, O.spin || 0, v => { O.spin = v; });
      box.append(h('p', { class: 'note', text: '円柱を回すと、流れに垂直な力（揚力）がはたらきます（マグヌス効果）。野球のカーブやサッカーのボールが曲がるのと同じしくみです。' }));
      break;
    case 'rotor': {
      const seg = (label, opts, val, f) => box.append(makeSeg({ key: uid('lf'), label, options: opts }, val, v => { lfPush(r); f(v); s.dirty = true; lfInspector(r); }));
      seg('羽根の形', Object.entries(LF_ROTOR).map(([k, v]) => ({ label: v.replace(/（.*/, ''), value: k })), O.kind, v => { O.kind = v; });
      box.append(h('p', { class: 'note', text: LF_ROTOR[O.kind] + { savonius: '：へこんだ面で流れを受けて回る（抗力型）。羽根 2 枚で中心のすきま（重なり比）が小さいと、止まった状態から回り出せない向き（死点。およそ 90°〜165°）ができ、そこで止まると前後にゆれるだけになります。そのときは「手で回す」ではずみをつけるか、すきまを 0.3 くらいに広げてください（実物の風車でも、すきまの大きさや羽根を 2 段にずらす工夫で死点をなくしています）。', paddle: '：まわりじゅうから同じように流れを受けると、上と下の力が打ち消し合って回りません。板で半分をかくすと回ります。', cup: '：カップの開いた側と丸い側で受ける力の差で回ります（風速計）。', gyro: '：翼にはたらく揚力で回る（揚力型）。止まった状態からは回り出しにくいので、「モーターで回す」で回してから切りかえてみましょう。このラボの遅い流れでは、翼が失速しやすく力が出にくいです。' }[O.kind] }));
      add({ label: '羽根の数', unit: '枚', min: 2, max: 6, step: 1 }, O.n, v => { O.n = Math.round(v); });
      add({ label: '半径', sym: 'R', unit: 'cm', min: 4, max: 14, step: 0.5 }, O.R, v => { O.R = v; });
      const shp = (k, q) => add(q, lfRS(O, k), v => { O[k] = v; });
      if (O.kind === 'savonius') {
        shp('gap', { label: '中心のすきま（重なり比 e/d、0 で羽根の端が中心で合う、負なら離れる）', unit: '', min: -0.3, max: 0.6, step: 0.02 });
        shp('flat', { label: '扁平率（0 で半円、大きいほど浅い羽根）', unit: '', min: 0, max: 0.8, step: 0.05 });
        shp('arc', { label: '羽根の開き角（180° で半円）', unit: '°', min: 90, max: 240, step: 5 });
      } else if (O.kind === 'paddle') {
        shp('pl', { label: '板の根元の位置（半径に対する割合）', unit: '', min: 0.1, max: 0.8, step: 0.05 });
        shp('pitch', { label: '板の傾き', unit: '°', min: -60, max: 60, step: 5 });
      } else if (O.kind === 'cup') {
        shp('cs', { label: 'カップの大きさ（半径に対する割合）', unit: '', min: 0.15, max: 0.5, step: 0.01 });
        shp('flat', { label: '扁平率（0 で半円、大きいほど浅いカップ）', unit: '', min: 0, max: 0.8, step: 0.05 });
      } else if (O.kind === 'gyro') {
        shp('ch', { label: '翼弦の長さ（半径に対する割合）', unit: '', min: 0.2, max: 1, step: 0.05 });
        shp('pitch', { label: '取り付け角（翼の向きのずれ）', unit: '°', min: -20, max: 20, step: 1 });
      }
      { const bR = h('button', { type: 'button', class: 'btn small', text: '形を標準にもどす' }); bR.onclick = () => { lfPush(r); for (const k in LF_RSHAPE) delete O[k]; s.dirty = true; lfInspector(r); }; box.append(h('div', { class: 'actions' }, bR)); }
      seg('回し方', [{ label: '流れで回る（発電）', value: 'free' }, { label: 'モーターで回す', value: 'motor' }], O.mode, v => { O.mode = v; });
      if (O.mode === 'free') {
        add({ label: '発電機の重さ（負荷）', unit: '', min: 0, max: 3, step: 0.05 }, O.load, v => { O.load = v; });
        /* 止まってしまったときに、手で軽く回してはずみをつける（周速比 0.6 の速さにする） */
        const bK = h('button', { type: 'button', class: 'btn small', text: '手で回す（はずみをつける）' });
        bK.onclick = () => { const U = lfULat(r.p); O.w = 0.6 * U / (O.R / LF_DX) * (O.w < 0 ? -1 : 1); };
        box.append(h('div', { class: 'actions' }, bK));
        /* レイノルズ数が小さいと、粘り気の力が勝って羽根のトルクが弱くなる */
        const Re = r.p.U * 2 * O.R / r.p.nu;
        if (Re < 300) box.append(h('p', { class: 'note', text: `いまの流れでは、レイノルズ数（流れの速さ × 直径 ÷ 粘り気）が約 ${Math.round(Re)} と小さく、粘り気の力が強いため、風車はほとんど回りません。流れを速く、粘り気を小さく、半径を大きくすると回りやすくなります。` }));
      }
      else add({ label: '回す速さ（周速比：羽根の先の速さ ÷ 流れの速さ、−は時計回り）', sym: 'λ', unit: '', min: -1.8, max: 1.8, step: 0.05 }, O.lam, v => { O.lam = v; });
      box.append(h('p', { class: 'note', text: '「流れで回る」ときは、流れから受けるトルクと発電機の負荷がつりあう速さで回ります。負荷を変えると、取り出せる仕事率（効率）が変わります。' }));
      break;
    }
    case 'box':
      add({ label: '流れの向きの長さ', unit: 'cm', min: 1, max: 30, step: 0.5 }, O.w, v => { O.w = v; });
      add({ label: '流れに垂直な長さ', unit: 'cm', min: 1, max: 30, step: 0.5 }, O.hh, v => { O.hh = v; });
      add({ label: '向き', sym: 'θ', unit: '°', min: -180, max: 180, step: 1 }, O.ang, v => { O.ang = v; });
      break;
    case 'plate': case 'wall':
      add({ label: '長さ', unit: 'cm', min: 2, max: 48, step: 0.5 }, O.L, v => { O.L = v; });
      add({ label: '向き（0° で流れに垂直）', sym: 'θ', unit: '°', min: -180, max: 180, step: 1 }, O.ang, v => { O.ang = v; });
      break;
    case 'wing':
      add({ label: '迎え角', sym: 'α', unit: '°', min: -20, max: 40, step: 1 }, O.ang, v => { O.ang = v; });
      add({ label: '翼弦の長さ', sym: 'c', unit: 'cm', min: 8, max: 50, step: 1 }, O.c, v => { O.c = v; });
      add({ label: '反り（翼弦の何 %）', unit: '%', min: 0, max: 6, step: 0.5 }, O.camber, v => { O.camber = v; });
      add({ label: '厚さ（翼弦の何 %）', unit: '%', min: 4, max: 24, step: 1 }, O.thick ?? 12, v => { O.thick = v; });
      {
        /* よく使う翼の形 */
        const shapes = [['うすい翼', 6, 2], ['ふつうの翼', 12, 2], ['あつい翼', 18, 2], ['対称な翼', 12, 0], ['反りの大きい翼', 10, 6]];
        const row = h('div', { class: 'actions', style: { marginTop: '6px' } });
        for (const [nm, th, cm] of shapes) { const b = h('button', { type: 'button', class: 'btn small', text: nm }); b.onclick = () => { lfPush(r); O.thick = th; O.camber = cm; s.dirty = true; lfInspector(r); }; row.append(b); }
        box.append(h('p', { class: 'note', style: { margin: '6px 0 0' }, text: '翼の形' }), row);
      }
      break;
    case 'nozzle':
      add({ label: 'しぼった所のすきま', unit: 'cm', min: 6, max: 44, step: 1 }, O.gap, v => { O.gap = v; });
      add({ label: 'しぼりの長さ', unit: 'cm', min: 8, max: 80, step: 1 }, O.L, v => { O.L = v; });
      box.append(h('p', { class: 'note', text: '管のしぼりは、「水路の上下を壁にする（管）」と合わせて使います。' }));
      break;
    case 'probe': box.append(h('p', { class: 'note', text: 'この点の流れの速さと、入口との圧力の差がグラフに出ます。ドラッグで動かせます。' })); break;
    case 'smoke': box.append(h('p', { class: 'note', text: 'ここからオレンジの煙が出て、流れに乗って運ばれます。' })); break;
  }
  const b = h('button', { type: 'button', class: 'btn small quiet', text: 'この物を取り除く' }); b.onclick = () => lfDelete(r, O.id);
  const dup = h('button', { type: 'button', class: 'btn small', text: '複製する' }); dup.onclick = () => { lfPush(r); const c = lfAdd(s, O.type, Math.min(LF_W - 2, O.x + 8), O.type === 'nozzle' ? LF_H / 2 : Math.max(2, O.y - 8), O.ang, Object.fromEntries(Object.entries(O).filter(([k]) => !['id', 'type', 'x', 'y', 'ang', 'Fx', 'Fy', 'FxI', 'FyI', 'fxs'].includes(k)))); s.sel = c.id; lfInspector(r); r.refreshSeries(); };
  box.append(h('div', { class: 'actions', style: { marginTop: '8px' } }, dup, b));
}

defineSim({
  id: 'LABF', title: 'ラボ（流体）',
  layoutClass: 'lab', clockPos: 'tl', tools: ['ruler', 'watch'], dt: LF_SUB * LF_DTL, timeScale: 1.5, speeds: [0.5, 1, 2], get maxSteps() { return LF_KF.k; },   /* 1 コマに計算する回数は、端末の速さに合わせて決める（遅い端末では、画面を止めずに流れをゆっくり進める） */
  params: [
    { key: 'U', label: '流れこむ速さ', sym: 'U', unit: 'cm/s', min: 1, max: 14, step: 0.5, value: 10, group: '流れ' },
    { key: 'nu', label: '流体の粘り気（動粘性係数、空気は 0.15）', sym: 'ν', unit: 'cm²/s', min: 0.15, max: 8, step: 0.05, value: 0.45, log: true, group: '流れ' },
    { key: 'walls', label: '水路の上下を壁にする（管）', type: 'check', value: false, group: '流れ' },
    { key: 'view', label: '色で表すもの', type: 'seg', value: 'vort', group: '表示', options: [{ label: '速さ', value: 'speed' }, { label: '渦', value: 'vort' }, { label: '圧力', value: 'press' }] },
    { key: 'rake', label: '入口から煙を流す', type: 'check', value: true, group: '表示' },
    { key: 'arrows', label: '速度の矢印', type: 'check', value: false, group: '表示' },
    { key: 'surfp', label: '物体の表面の圧力（矢印：赤は押す、青は引く）', type: 'check', value: false, group: '表示' },
    { key: 'force', label: '物体が受ける力（抗力・揚力）', type: 'check', value: true, group: '表示' },
    { key: 'gain', label: '色の濃さ', min: 0.3, max: 3, step: 0.1, value: 1, group: '表示' },
    { key: 'vals', label: '値を表示', type: 'check', value: true, group: '表示' },
  ],
  groupHints: { '流れ': '流れは画面の外（上下 24 cm・上流 24 cm・下流 20 cm）まで計算していて、計算範囲の上下のふちは、流れが自由に出入りできるようにしています。見える水路のふちが流れをせばめる影響は小さくなっています。粘り気は空気と同じ 0.15 cm²/s まで小さくできます（水は 0.01 cm²/s ですが、この細かさの格子では計算できません）' },
  graph: { x: 't', y: 'L1' },
  onParam(key, s) { if (key === 'walls' || key === 'U') s.dirty = true; },
  init(p, r) {
    if (r.s && r.s.objs) { r.s.ready = false; return r.s; }
    const s = lfWorld(); lfLoadPreset({ s, p }, 'empty', true); return s;
  },
  mount(r) {
    const pal = h('nav', { class: 'palette', 'aria-label': '流れの中に置く物' });
    r._lfBtns = [];
    for (const [group, list] of LF_TOOLS) {
      pal.append(h('h2', { text: group }));
      const grid = h('div', { class: 'pal-grid' + (group === '道具' ? '' : ' two') });
      for (const [k, label] of list) { const b = h('button', { type: 'button', class: 'pal-item', 'data-tool': k, 'aria-pressed': String(k === 'select'), html: `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">${LF_ICON[k]}</svg><span>${label}</span>` }); b.onclick = () => lfSetTool(r, k); grid.append(b); r._lfBtns.push(b); }
      if (group === '道具') { r._lfUndo = h('button', { type: 'button', class: 'pal-item undo', disabled: true, html: '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M7 5L3 9l4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M3.5 9H12a5 5 0 0 1 0 10H9" fill="none" stroke="currentColor" stroke-width="1.8"/></svg><span>元に戻す</span>' }); r._lfUndo.onclick = () => lfUndo(r); grid.append(r._lfUndo); }
      pal.append(grid);
    }
    pal.append(h('h2', { text: '例題から始める' }));
    const pl = h('div', { class: 'preset-list' });
    for (const [k, v] of Object.entries(LF_PRESETS)) { const b = h('button', { type: 'button', class: 'pal-item preset', text: v.name }); b.onclick = () => { lfLoadPreset(r, k); r.reset(); }; pl.append(b); }
    pal.append(pl);
    r.root.prepend(pal);
    r._lfKey = e => {
      if (!r.alive || e.target.closest('input,textarea,select,[contenteditable]')) return;
      const s = r.s;
      if ((e.key === 'Delete' || e.key === 'Backspace') && lfGet(s, s.sel)) { e.preventDefault(); lfDelete(r, s.sel); }
      else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); lfUndo(r); }
      else if (e.key === 'Escape') { s.drag = null; lfSetTool(r, 'select'); }
    };
    document.addEventListener('keydown', r._lfKey);
  },
  destroy(s, p, r) { document.removeEventListener('keydown', r._lfKey); },
  panelExtra(panel, r) { r._lfIns = h('section', { class: 'inspector' }); panel.append(r._lfIns); lfInspector(r); },
  panelBottom(panel, r) {
    const ta = h('textarea', { class: 'lab-io', id: uid('lf-io'), 'aria-label': '配置のデータ（JSON）', spellcheck: 'false' });
    const msg = h('p', { class: 'note' });
    const bOut = h('button', { type: 'button', class: 'btn small', text: '配置を書き出す' });
    bOut.onclick = () => { const txt = JSON.stringify(lfJSON(r.s)); ta.value = txt; ta.focus(); ta.select(); try { navigator.clipboard.writeText(txt).then(() => { msg.textContent = '書き出してコピーしました。'; }, () => { msg.textContent = '書き出しました。'; }); } catch (e) { msg.textContent = '書き出しました。'; } };
    const bIn = h('button', { type: 'button', class: 'btn small', text: '読み込む' });
    bIn.onclick = () => { let d; try { d = JSON.parse(ta.value); } catch (e) { msg.textContent = '読み込めませんでした。'; return; } lfPush(r); lfFromJSON(r.s, d); r.reset(); lfInspector(r); msg.textContent = '読み込みました。'; };
    const bClr = h('button', { type: 'button', class: 'btn small quiet', text: '水路を空にする' });
    bClr.onclick = () => { lfPush(r); r.s.objs = []; r.s.sel = null; r.s.note = ''; r.s.dirty = true; lfInspector(r); r.refreshSeries(); lfToast(r.s, '空にしました。「元に戻す」で取り消せます'); };
    panel.append(h('section', {}, h('h2', { text: '保存と共有' }), h('div', { class: 'actions' }, bOut, bIn, bClr), ta, msg));
  },
  update(s, p, dt) { lfStep(s, p, dt); },
  draw(g, s, p, st, r) { lfDraw(g, s, p, st, r); },
  pointer: LF_POINTER,
  readouts(s, p) {
    const out = [], O = lfGet(s, s.sel), U = lfULat(p);
    out.push({ label: '流れこむ速さ', sym: 'U', v: p.U, unit: 'cm/s', sig: 3 });
    if (O && O.type === 'rotor') {
      const Rc = O.R / LF_DX, lam = O.w * Rc / U, cq = O.tq / (0.5 * U * U * 2 * Rc * Rc), cp = O.pw / (0.5 * U ** 3 * 2 * Rc);
      out.push({ label: '回転数', v: Math.abs(O.w / LF_DTL / TAU * 60), unit: '回/分', sig: 3 }, { label: '周速比（羽根の先の速さ ÷ 流れの速さ）', sym: 'λ', v: Math.abs(lam), sig: 3 });
      out.push({ label: 'トルク係数', sym: 'C_Q', v: cq, digits: 3 }, { label: '効率（取り出した仕事率 ÷ 流れが運ぶ仕事率）', sym: 'C_P', v: cp * 100, unit: '%', digits: 1 });
      out.push({ label: '取り出した仕事率（奥行き 1 m あたり）', v: O.pw * 1000 * (LF_C / 100) ** 3 * (LF_DX / 100), unit: 'W', sig: 3 });
    }
    if (O && LF_SOLID.includes(O.type) && O.type !== 'nozzle' && O.type !== 'wall' && O.type !== 'rotor') {
      const D0 = lfRefLen(O), q = 0.5 * U * U * D0 / LF_DX;
      out.push({ label: 'レイノルズ数 UD／ν', sym: 'Re', v: p.U * D0 / p.nu, sig: 3 });
      out.push({ label: '抗力係数（流れの向きの力）', sym: 'C_D', v: O.Fx / q, digits: 2 }, { label: '揚力係数（流れに垂直な力）', sym: 'C_L', v: O.Fy / q, digits: 2 });
      out.push({ label: '抗力（奥行き 1 m あたり）', v: O.Fx * 1000 * (LF_C / 100) ** 2 * (LF_DX / 100), unit: 'N', sig: 3 }, { label: '揚力（奥行き 1 m あたり）', v: O.Fy * 1000 * (LF_C / 100) ** 2 * (LF_DX / 100), unit: 'N', sig: 3 });
    }
    if (O && O.type === 'nozzle') out.push({ label: '太い所と細い所の幅の比', v: (p.walls ? LF_H - 1.2 : LF_H) / O.gap, sig: 3 }, { label: '連続の式から予想される速さの比', v: (p.walls ? LF_H - 1.2 : LF_H) / O.gap, unit: '倍', sig: 3 });
    const probes = s.objs.filter(q => q.type === 'probe');
    probes.slice(0, 3).forEach((P, k) => { const v = lfProbe(s, P.x, P.y); out.push({ label: `P${k + 1} の速さ`, v: v.v, unit: 'cm/s', sig: 3 }, { label: `P${k + 1} の圧力（入口との差）`, v: v.p, unit: 'Pa', digits: 2 }); });
    if (probes.length >= 2) {
      const a = lfProbe(s, probes[0].x, probes[0].y), b = lfProbe(s, probes[1].x, probes[1].y);
      out.push({ label: 'P1 と P2 の圧力の差', v: a.p - b.p, unit: 'Pa', digits: 2 }, { label: '½ρ(v₂² − v₁²)（ベルヌーイの定理の予想）', v: 0.5 * 1000 * ((b.v / 100) ** 2 - (a.v / 100) ** 2), unit: 'Pa', digits: 2 });
    }
    return out;
  },
  series: (p, s) => {
    const objs = s && s.objs ? s.objs : [];
    const out = [];
    const rot = objs.find(o => o.type === 'rotor');
    if (rot) {
      out.push({ key: 'L1', label: '風車の回転数', unit: '回/分', color: 'q-vel', get: s2 => { const q = s2.objs.find(o => o.type === 'rotor'); return q ? Math.abs(q.w / LF_DTL / TAU * 60) : NaN; } });
      out.push({ key: 'CP', label: '風車の効率', sym: 'C_P', unit: '%', color: 'q-pot', get: (s2, p2) => { const q = s2.objs.find(o => o.type === 'rotor'); if (!q) return NaN; const U = lfULat(p2), Rc = q.R / LF_DX; return q.pw / (0.5 * U ** 3 * 2 * Rc) * 100; } });
      out.push({ key: 'CQ', label: '風車のトルク係数', sym: 'C_Q', unit: '', color: 'q-force', get: (s2, p2) => { const q = s2.objs.find(o => o.type === 'rotor'); if (!q) return NaN; const U = lfULat(p2), Rc = q.R / LF_DX; return q.tqI / (0.5 * U * U * 2 * Rc * Rc); } });
    }
    const bodies = objs.filter(o => ['cyl', 'box', 'plate', 'wing'].includes(o.type));
    bodies.slice(0, 2).forEach((O, k) => {
      out.push({ key: 'L' + (k + 1), label: `${LF_TYPES[O.type].short}${bodies.length > 1 ? k + 1 : ''}の揚力係数`, sym: 'C_L', unit: '', color: k ? 'q-vel' : 'q-pot', get: (s2, p2) => { const q = (s2.objs || []).filter(o => ['cyl', 'box', 'plate', 'wing'].includes(o.type))[k]; if (!q) return NaN; const U = lfULat(p2); return (q.FyI ?? q.Fy) / (0.5 * U * U * lfRefLen(q) / LF_DX); } });
      out.push({ key: 'D' + (k + 1), label: `${LF_TYPES[O.type].short}${bodies.length > 1 ? k + 1 : ''}の抗力係数`, sym: 'C_D', unit: '', color: 'q-force', get: (s2, p2) => { const q = (s2.objs || []).filter(o => ['cyl', 'box', 'plate', 'wing'].includes(o.type))[k]; if (!q) return NaN; const U = lfULat(p2); return q.Fx / (0.5 * U * U * lfRefLen(q) / LF_DX); } });
    });
    objs.filter(o => o.type === 'probe').slice(0, 2).forEach((P, k) => {
      out.push({ key: 'V' + (k + 1), label: `P${k + 1} の速さ`, sym: `v_${k + 1}`, unit: 'cm/s', color: k ? 'q-vel' : 'q-pot', get: s2 => { const q = s2.objs.filter(o => o.type === 'probe')[k]; return q ? lfProbe(s2, q.x, q.y).v : NaN; } });
      out.push({ key: 'Pp' + (k + 1), label: `P${k + 1} の圧力（入口との差）`, sym: `p_${k + 1}`, unit: 'Pa', color: k ? 'q-mom' : 'q-force', get: s2 => { const q = s2.objs.filter(o => o.type === 'probe')[k]; return q ? lfProbe(s2, q.x, q.y).p : NaN; } });
    });
    if (!out.length) out.push({ key: 'L1', label: '（物体か観測点を置くとグラフが出ます）', unit: '', get: () => NaN });
    if (!out.some(q => q.key === 'L1')) out[0].key = 'L1';
    return out;
  },
});

