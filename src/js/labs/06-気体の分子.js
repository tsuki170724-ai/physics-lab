'use strict';
/* ============================================================
   ラボ（気体の分子）
   薄い箱の中で分子を1つずつ動かす。分子は画面の上下左右のほか奥行きの方向にも動き
   （奥行き 1 nm、奥の面と手前の面はつながっているとみなす）、球どうしの弾性衝突をする。
   そのため 1 個あたりの運動エネルギーの平均は (3/2)kT、内部エネルギーは U ＝ (3/2)NkT になる。
   壁は、はね返すだけ（断熱）か、決まった温度の壁（当たった分子をその温度の速さで送り返す）。
   長さ nm、時間 ps、質量 u（原子質量単位）。
   内部の単位：エネルギー u·nm²/ps² ＝ 1.66054×10⁻²¹ J、圧力 u/(nm·ps²) ＝ 1660.54 kPa、kT ＝ LG_K·T。
   ============================================================ */
const LG_W = 100, LG_H = 60, LG_Z = 1, LG_DT = 0.025, LG_MAX = 900;
const LG_K = 0.00831446;            // k／u〔nm²/(ps²·K)〕
const LG_ZJ = 1.66054;              // 内部のエネルギー 1 ＝ 1.66054×10⁻²¹ J
const LG_KPA = 1660.54;             // 内部の圧力 1 ＝ 1660.54 kPa
const LG_AVG = 200;                 // 平均をとる時間〔ps〕
const LG_SPEC = [
  { key: 'he', name: 'ヘリウム', m: 4, r: 0.5, col: 'q-vel' },
  { key: 'ar', name: 'アルゴン', m: 40, r: 0.75, col: 'q-heat' },
  { key: 'big', name: '大きな粒子', m: 200, r: 2.4, col: 'ink' },
];
const LG_ICON = {
  select: KIT_ICON_SELECT, del: KIT_ICON_DEL,
  he: '<circle cx="6" cy="6" r="2.1" fill="currentColor"/><circle cx="13.5" cy="5" r="2.1" fill="currentColor"/><circle cx="10" cy="11.5" r="2.1" fill="currentColor"/><circle cx="15.5" cy="14.5" r="2.1" fill="currentColor"/><circle cx="5" cy="15" r="2.1" fill="currentColor"/>',
  ar: '<circle cx="6.5" cy="7" r="3.4" fill="currentColor"/><circle cx="13.5" cy="13" r="3.4" fill="currentColor"/>',
  big: '<circle cx="10" cy="10" r="5.5" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="3" cy="4" r="1.3" fill="currentColor"/><circle cx="17" cy="5" r="1.3" fill="currentColor"/><circle cx="16.5" cy="17" r="1.3" fill="currentColor"/><circle cx="3.5" cy="16" r="1.3" fill="currentColor"/>',
  vac: '<path d="M2 10h5M7 6.5v7l10 3.5V3z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  wall: '<path d="M10 2v6M10 12v6" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>',
  heat: '<path d="M3 15h14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M6 12c-1.6-2 1.6-3 0-6M10 12c-1.6-2 1.6-3 0-6M14 12c-1.6-2 1.6-3 0-6" fill="none" stroke="currentColor" stroke-width="1.4"/>',
  pistonx: '<path d="M2 3h9M2 17h9M2 3v14" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="10.5" y="3" width="3" height="14" fill="currentColor"/><path d="M13.5 10h5" stroke="currentColor" stroke-width="2"/>',
  pistony: '<path d="M3 9v9h14V9" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="3" y="7" width="14" height="3" fill="currentColor"/><path d="M10 7V1.5" stroke="currentColor" stroke-width="2"/>',
  probe: '<path d="M8.5 3.5a1.5 1.5 0 0 1 3 0v8a3 3 0 1 1-3 0z" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="10" cy="14.2" r="1.6" fill="currentColor"/>',
};
const LG_TOOLS = [
  ['道具', [['select', '選ぶ・動かす'], ['del', '取り除く']]],
  ['分子', [['he', '軽い分子（He）'], ['ar', '重い分子（Ar）'], ['big', '大きな粒子'], ['vac', '分子を吸い出す']]],
  ['しきり・熱', [['wall', '仕切り（穴をあけられる）'], ['heat', '温度を保つ板'], ['pistonx', 'ピストン（左右）'], ['pistony', 'ふた（上下・おもり）']]],
  ['測る', [['probe', '温度計']]],
];
const LG_HINT = {
  select: '物をドラッグで動かせます（ピストンも手で押せます）', del: '取り除く物をクリック',
  he: 'クリックした所に分子を入れる（ドラッグすると吹きつける）', ar: 'クリックした所に分子を入れる（ドラッグすると吹きつける）',
  big: '大きな粒子を置く場所をクリック', vac: 'クリック・ドラッグした所の分子を吸い出す',
  wall: '始点から終点までドラッグして仕切りを置く', heat: '始点から終点までドラッグして板を置く',
  pistonx: 'ピストンを置く位置（左右）をクリック', pistony: 'ふたを置く高さをクリック', probe: '温度計を置く場所をクリック',
};

/* ----- 例題 ----- */
const LG_TABLE = { x: 'V', y: 'p', fit: 'inv' };
const LG_PRESETS = {
  boyle: {
    name: 'ボイルの法則（温度を一定にして圧縮）',
    note: '箱の壁は 300 K に保たれています。ピストンをドラッグして体積を変え、測定値の「圧力（平均）」が落ち着いたら「いまの値を記録」を押しましょう。記録表のグラフで、圧力が体積に反比例すること（pV ＝ 一定）を確かめられます。',
    env: { wallT: 'bath', Tw: 300 },
    build: s => { lgPiston(s, 'x', 88, { mode: 'lock' }); lgGas(s, 0, 220, [2, 86, 2, 58], 300); },
    graphY: 'p', table: { x: 'V', y: 'p', fit: 'inv' },
  },
  charles: {
    name: 'シャルルの法則（おもりをのせたふた）',
    note: 'ふたには、おもりによる一定の圧力がかかっています。底の板（選んであります）の温度を上げると、気体がふくらんでふたが上がります。温度と体積を記録すると、体積が絶対温度に比例します（V ∝ T）。',
    env: { wallT: 'ins' },
    build: s => { lgObj(s, { type: 'heat', x1: 0, y1: 0, x2: 100, y2: 0, T: 300 }); lgPiston(s, 'y', 21, { mode: 'free', pext: 200, M: 800 }); lgGas(s, 0, 100, [2, 98, 2, 19], 300); },
    sel: 'heat', graphY: 'V', table: { x: 'T', y: 'V', fit: 'prop' },
  },
  gaylussac: {
    name: '体積一定で温める（圧力と温度）',
    note: '箱の壁の温度（右の「箱と分子」）を変えると、分子の速さが変わり、壁が受ける圧力も変わります。温度と圧力を記録すると、圧力が絶対温度に比例します（p ∝ T）。',
    env: { wallT: 'bath', Tw: 300 },
    build: s => { lgGas(s, 0, 200, [2, 98, 2, 58], 300); },
    graphY: 'p', table: { x: 'T', y: 'p', fit: 'prop' },
  },
  adiabatic: {
    name: '断熱圧縮（ピストンを押しこむ）',
    note: '壁は熱を通しません。ピストンが一定の速さで押しこまれると、分子は近づいてくるピストンにはね返されるたびに速くなり、温度が上がります（断熱圧縮）。Q ＝ 0 のまま、気体がされた仕事の分だけ内部エネルギーが増えます。ピストンの速さを正にすると、断熱膨張で温度が下がります。',
    env: { wallT: 'ins' },
    build: s => { lgPiston(s, 'x', 92, { mode: 'move', speed: -0.12, stop: 34 }); lgGas(s, 0, 180, [2, 90, 2, 58], 300); },
    sel: 'piston', graphY: 'T', table: { x: 'V', y: 'T' },
  },
  equi: {
    name: '同じ温度の2種類の気体',
    note: 'ヘリウム（4 u）とアルゴン（40 u）が同じ温度で混ざっています。軽いヘリウムの方がずっと速く動きますが、1 個あたりの運動エネルギーの平均は同じ (3/2)kT です（測定値を見ましょう）。速さの分布も比べてみましょう。',
    env: { wallT: 'ins', hist: true },
    build: s => { lgGas(s, 0, 150, [2, 98, 2, 58], 300); lgGas(s, 1, 150, [2, 98, 2, 58], 300); },
    graphY: 'T',
  },
  maxwell: {
    name: '速さの分布ができるまで',
    note: 'はじめは、すべての分子が同じ速さで、向きだけがばらばらです。分子どうしがぶつかり合ううちに速さがばらばらになり、右上のグラフの曲線（マクスウェル分布）にそろいます。「分子どうしの衝突」を切ると、分布は変わりません。',
    env: { wallT: 'ins', hist: true },
    build: s => { lgGas(s, 0, 360, [2, 98, 2, 58], 300, true); },
    graphY: 'T',
  },
  diffusion: {
    name: '2種類の気体を混ぜる（拡散）',
    note: '左にヘリウム、右にアルゴンが入っています。仕切り（選んであります）を「この物を取り除く」で外すと、分子がまじり合っていきます。しばらく待っても、ひとりでに元のように分かれることはありません（不可逆変化）。',
    env: { wallT: 'ins' },
    build: s => { lgObj(s, { type: 'wall', x1: 50, y1: 0, x2: 50, y2: 60, gap: 0 }); lgGas(s, 0, 140, [2, 48.5, 2, 58], 300); lgGas(s, 1, 140, [51.5, 98, 2, 58], 300); },
    sel: 'wall', graphY: 'rA',
  },
  effusion: {
    name: '小さな穴から逃げる分子（グレアムの法則）',
    note: '左の部屋に同じ数のヘリウムとアルゴンが入っていて、仕切りに穴があいています。分子がまばらな気体として、分子どうしの衝突は切ってあります。グラフの縦軸を「右側にあるヘリウム」「右側にあるアルゴン」に切りかえて比べると、軽いヘリウムの方が約 3 倍速く逃げます（グレアムの法則：質量の平方根に反比例、√10 ≒ 3.2）。',
    env: { wallT: 'bath', Tw: 300, coll: false },
    build: s => { lgObj(s, { type: 'wall', x1: 50, y1: 0, x2: 50, y2: 60, gap: 6 }); lgGas(s, 0, 110, [2, 48.5, 2, 58], 300); lgGas(s, 1, 110, [2, 48.5, 2, 58], 300); },
    graphY: 'rA', table: { x: 'rB', y: 'rA', fit: 'prop' },
  },
  gravity: {
    name: '重力の中の気体（高さと密度）',
    note: '見やすいよう重力をとても強くしてあるので、分子は下の方に多く集まります。右の棒は高さごとの分子の数、曲線は計算で求めた分布 n ∝ e^(−mgh/kT) です。重いアルゴンほど下に集まります。重力や壁の温度を変えてみましょう（大気が上空ほどうすいのと同じしくみです）。',
    env: { wallT: 'bath', Tw: 300, g: 3, prof: true },
    build: s => { lgGas(s, 0, 120, [2, 98, 2, 58], 300); lgGas(s, 1, 160, [2, 98, 2, 58], 300); },
    graphY: 'T',
  },
  conduction: {
    name: '熱の伝わり方（高温の板と低温の板）',
    note: '左の板は 600 K、右の板は 100 K に保たれています。分子が熱い板から受け取ったエネルギーを、ぶつかり合いながら冷たい板へ運びます。しばらくすると、場所によって温度が少しずつ変わる分布になります。3 つの温度計の値を比べましょう。',
    env: { wallT: 'ins' },
    build: s => { lgObj(s, { type: 'heat', x1: 0, y1: 0, x2: 0, y2: 60, T: 600 }); lgObj(s, { type: 'heat', x1: 100, y1: 0, x2: 100, y2: 60, T: 100 }); for (const x of [17, 50, 83]) lgObj(s, { type: 'probe', x, y: 30, R: 10 }); lgGas(s, 1, 220, [2, 98, 2, 58], 300); },
    graphY: 'Q',
  },
  brown: {
    name: 'ブラウン運動',
    note: '大きな粒子は、まわりの小さな分子にあちこちからぶつかられて、ふらふらと不規則に動きます（線は通った跡）。水に浮かべた花粉から出た微粒子が動き回るのも同じしくみです。アインシュタイン（1905 年）はこの動きの理論を作り、ペランの実験（1908 年）で分子が実在することが確かめられました。',
    env: { wallT: 'bath', Tw: 300, trail: true },
    build: s => { lgAddP(s, 2, 50, 30, 0, 0, 0); lgGas(s, 0, 420, [2, 98, 2, 58], 300); },
    sel: 'big', graphY: 'bx',
  },
  free: {
    name: '真空への膨張（自由膨張）',
    note: '左の部屋にだけ気体が入っていて、右は真空です。仕切り（選んであります）を「この物を取り除く」で外すと、気体は箱全体に広がります。仕事も熱の出入りもないので、温度は変わりません。逆に、気体がひとりでに左に集まることはありません。',
    env: { wallT: 'ins' },
    build: s => { lgObj(s, { type: 'wall', x1: 40, y1: 0, x2: 40, y2: 60, gap: 0 }); lgGas(s, 0, 220, [2, 38.5, 2, 58], 300); },
    sel: 'wall', xm: 40, graphY: 'p',
  },
  empty: { name: '何もない箱', note: '', env: { wallT: 'ins' }, build: () => {} },
};

/* ----- 世界 ----- */
function lgWorld() { return { ps: [], objs: [], nid: 1, sel: null, selBig: null, tool: 'select', hist: [], note: '', toast: null, t: 0, Q: 0, W: 0, U0: 0, Pm: NaN, xm: LG_W / 2, avg: null }; }
const lgE = q => 0.5 * LG_SPEC[q.k].m * (q.vx * q.vx + q.vy * q.vy + q.vz * q.vz);
function lgSigma(k, T) { return Math.sqrt(LG_K * Math.max(1, T) / LG_SPEC[k].m); }
function lgDir(v) { const c = 2 * Math.random() - 1, a = Math.random() * TAU, sn = Math.sqrt(1 - c * c); return [v * sn * Math.cos(a), v * sn * Math.sin(a), v * c]; }
function lgAddP(s, k, x, y, vx, vy, vz = 0, z = Math.random() * LG_Z) {
  const q = { k, x, y, z, vx, vy, vz, x0: x, y0: y, z0: z, vx0: vx, vy0: vy, vz0: vz, tr: k === 2 ? [] : null };
  s.ps.push(q); s.U0 += lgE(q); return q;
}
/* 運動量の合計を 0 にし、1 個あたりの運動エネルギーの平均をちょうど (3/2)kT にそろえる */
function lgFixT(s, qs, T) {
  if (qs.length < 2) return;
  let mx = 0, my = 0, mz = 0;
  for (const q of qs) { mx += q.vx; my += q.vy; mz += q.vz; }
  mx /= qs.length; my /= qs.length; mz /= qs.length;
  let e = 0;
  for (const q of qs) { s.U0 -= lgE(q); q.vx -= mx; q.vy -= my; q.vz -= mz; e += lgE(q); }
  const f = e > 0 ? Math.sqrt(1.5 * qs.length * LG_K * T / e) : 1;
  for (const q of qs) { q.vx *= f; q.vy *= f; q.vz *= f; q.vx0 = q.vx; q.vy0 = q.vy; q.vz0 = q.vz; s.U0 += lgE(q); }
}
/* 範囲 [x0,x1,y0,y1] に n 個の分子を、温度 T のマクスウェル分布で入れる（same なら全部同じ速さ） */
function lgGas(s, k, n, R, T, same) {
  const sg = lgSigma(k, T), qs = [];
  for (let i = 0; i < n; i++) {
    const x = R[0] + Math.random() * (R[1] - R[0]), y = R[2] + Math.random() * (R[3] - R[2]);
    const v = same ? lgDir(sg * Math.sqrt(3)) : [sg * gaussRand(), sg * gaussRand(), sg * gaussRand()];
    qs.push(lgAddP(s, k, x, y, v[0], v[1], v[2]));
  }
  if (!same) lgFixT(s, qs, T);
}
function lgObj(s, o) {
  const O = Object.assign({}, o, { id: 'g' + (s.nid++) });
  if (O.type === 'wall') O.gap = O.gap ?? 0;
  if (O.type === 'heat') O.T = O.T ?? 500;
  if (O.type === 'probe') { O.R = O.R ?? 8; O.n = NaN; O.ec = NaN; O.Tm = NaN; }
  s.objs.push(O); return O;
}
function lgPiston(s, dir, pos, o) {
  return lgObj(s, Object.assign({ type: 'piston', dir, pos, pos0: pos, u: 0, mode: 'free', pext: 100, M: 1000, speed: -0.1, stop: dir === 'x' ? 20 : 12, Jlo: 0, Jhi: 0 }, o || {}));
}
const lgGet = (s, id) => (id ? s.objs.find(o => o.id === id) || null : null);
const lgPis = s => s.objs.find(o => o.type === 'piston') || null;
function lgLoadPreset(r, key) {
  const s = r.s, pr = LG_PRESETS[key];
  s.ps = []; s.objs = []; s.nid = 1; s.U0 = 0; s.Q = 0; s.W = 0; s.xm = pr.xm ?? LG_W / 2;
  pr.build(s);
  s.note = pr.note; s.preset = key;
  for (const o of s.objs) if (o.type === 'piston') o.pos0 = o.pos;
  const env = Object.assign({ wallT: 'ins', Tw: 300, g: 0, coll: true, hist: false, prof: false, trail: false, col: 'kind' }, pr.env || {});
  for (const [k, v] of Object.entries(env)) { if (r.setParamValue) r.setParamValue(k, v); else r.p[k] = v; }
  if (r.buildPanel && r.ctls) r.buildPanel();
  const sp = pr.sel && pr.sel !== 'big' && s.objs.find(o => o.type === pr.sel); s.sel = sp ? sp.id : null;
  s.selBig = pr.sel === 'big' ? s.ps.find(q => q.k === 2) || null : null;
  // グラフ：「時間変化」で見る量と、「記録表」で比べる量
  if (r.graphCfg) { r.graphCfg.y = pr.graphY || 'T'; r.graphCfg.table = Object.assign({}, pr.table || LG_TABLE); }
  if (r.graph && r.graph.mode === 'live') r.graph.yKey = pr.graphY || 'T';
  if (r._kit && r._kit.inspector) r._kit.inspector(r);
}
function lgToJSON(s) {
  const f = v => +(+v).toFixed(3);
  return {
    v: 2, xm: s.xm,
    objs: s.objs.map(o => { const c = Object.assign({}, o); for (const k of ['Jlo', 'Jhi', 'n', 'ec', 'Tm', 'age', 'id']) delete c[k]; return c; }),
    ps: s.ps.map(q => [q.k, f(q.x), f(q.y), f(q.z), f(q.vx), f(q.vy), f(q.vz), f(q.x0), f(q.y0), f(q.z0), f(q.vx0), f(q.vy0), f(q.vz0)]),
  };
}
function lgFromJSON(s, d) {
  s.objs = []; s.nid = 1; s.ps = []; s.U0 = 0; s.Q = 0; s.W = 0; s.xm = Number.isFinite(d.xm) ? d.xm : LG_W / 2;
  const num = (v, a, b, def) => (v !== null && v !== '' && Number.isFinite(+v) ? clamp(+v, a, b) : def);
  for (const o of d.objs || []) {
    if (!o || !['wall', 'heat', 'piston', 'probe'].includes(o.type)) continue;
    const O = lgObj(s, o);
    if (O.type === 'piston') {
      O.dir = O.dir === 'y' ? 'y' : 'x'; const lim = O.dir === 'x' ? LG_W : LG_H;
      O.pos = num(O.pos, 3, lim - 3, lim / 2); O.pos0 = num(O.pos0, 3, lim - 3, O.pos); O.u = 0; O.Jlo = 0; O.Jhi = 0;
      O.mode = ['free', 'lock', 'move'].includes(O.mode) ? O.mode : 'free';
      O.M = num(O.M, 200, 20000, 1000); O.pext = num(O.pext, 0, 400, 100); O.speed = num(O.speed, -0.4, 0.4, -0.1); O.stop = num(O.stop, 3, lim - 3, 20);
    }
    if (O.type === 'probe') { O.x = num(O.x, 0, LG_W, 50); O.y = num(O.y, 0, LG_H, 30); O.R = num(O.R, 2, 25, 8); }
    if (O.type === 'wall' || O.type === 'heat') { O.x1 = num(O.x1, 0, LG_W, 0); O.x2 = num(O.x2, 0, LG_W, 0); O.y1 = num(O.y1, 0, LG_H, 0); O.y2 = num(O.y2, 0, LG_H, 0); }
    if (O.type === 'heat') O.T = num(O.T, 20, 1200, 500);
    if (O.type === 'wall') O.gap = num(O.gap, 0, 30, 0);
  }
  const V = 20;
  /* gen：[種類, 個数, [x0, x1, y0, y1], 温度]。分子を開いたときに作る（共有コードを短くするため） */
  for (const g0 of (Array.isArray(d.gen) ? d.gen : []).slice(0, 4)) {
    if (!Array.isArray(g0) || ![0, 1, 2].includes(g0[0]) || !Array.isArray(g0[2])) continue;
    const R = g0[2].map(v => +v), n = Math.min(num(g0[1], 1, LG_MAX, 100), LG_MAX - s.ps.length);
    if (R.length !== 4 || R.some(v => !Number.isFinite(v)) || n < 1) continue;
    lgGas(s, g0[0], Math.round(n), [clamp(R[0], 0, LG_W), clamp(R[1], 0, LG_W), clamp(R[2], 0, LG_H), clamp(R[3], 0, LG_H)], num(g0[3], 20, 1200, 300));
  }
  for (const a of (d.ps || []).slice(0, LG_MAX)) {
    if (!Array.isArray(a) || ![0, 1, 2].includes(a[0])) continue;
    const old = a.length < 13;    // 2 次元だけの古い形式 [k, x, y, vx, vy, x0, y0, vx0, vy0]
    const g = old ? i => [a[0], a[1], a[2], 0.5, a[3], a[4], 0, a[5], a[6], 0.5, a[7], a[8], 0][i] : i => a[i];
    const q = lgAddP(s, a[0], num(g(1), 0, LG_W, 50), num(g(2), 0, LG_H, 30), num(g(4), -V, V, 0), num(g(5), -V, V, 0), num(g(6), -V, V, 0), num(g(3), 0, LG_Z, 0.5));
    q.x0 = num(g(7), 0, LG_W, q.x); q.y0 = num(g(8), 0, LG_H, q.y); q.z0 = num(g(9), 0, LG_Z, q.z);
    q.vx0 = num(g(10), -V, V, q.vx); q.vy0 = num(g(11), -V, V, q.vy); q.vz0 = num(g(12), -V, V, q.vz);
  }
  s.sel = null; s.selBig = null; lgAvgReset(s);
}
/* 「はじめから」：分子とピストンを置いたときの状態にもどす */
function lgRestart(s) {
  s.U0 = 0;
  for (const q of s.ps) {
    q.x = q.x0; q.y = q.y0; q.z = q.z0; q.vx = q.vx0; q.vy = q.vy0; q.vz = q.vz0; q.held = false;
    if (q.tr) q.tr = []; s.U0 += lgE(q);
  }
  for (const o of s.objs) { if (o.type === 'piston') { o.pos = o.pos0; o.u = 0; } if (o.type === 'probe') { o.n = NaN; o.ec = NaN; o.Tm = NaN; } }
  s.Q = 0; s.W = 0; s.Pm = NaN; s.t = 0; s.drag = null; s.hstat = null; s.pstat = null; lgAvgReset(s);
}
/* 分子を置いたときの状態を、いまの状態にする */
function lgSnapshot(s) { for (const q of s.ps) { q.x0 = q.x; q.y0 = q.y; q.z0 = q.z; q.vx0 = q.vx; q.vy0 = q.vy; q.vz0 = q.vz; } for (const o of s.objs) if (o.type === 'piston') o.pos0 = o.pos; }

/* ----- 直近 200 ps の平均（1 ps ごとにまとめてためる） ----- */
const lgChunk = () => ({ t: 0, J: 0, L: 0, T: 0, V: 0, eA: 0, eB: 0 });
function lgAvgReset(s) { s.avg = { ch: [], cur: lgChunk() }; }
function lgAvgAdd(s, dt, J, per) {
  if (!s.avg) lgAvgReset(s);
  const c = s.avg.cur;
  let e = 0, eA = 0, nA = 0, eB = 0, nB = 0;
  for (const q of s.ps) { const E = lgE(q); e += E; if (q.k === 0) { eA += E; nA++; } else if (q.k === 1) { eB += E; nB++; } }
  c.t += dt; c.J += J; c.L += per * dt; c.V += lgVol(s) * dt;
  c.T += (s.ps.length ? e / s.ps.length / (1.5 * LG_K) : 0) * dt;
  c.eA += (nA ? eA / nA : 0) * dt; c.eB += (nB ? eB / nB : 0) * dt;
  if (c.t >= 1) { s.avg.ch.push(c); if (s.avg.ch.length > LG_AVG) s.avg.ch.shift(); s.avg.cur = lgChunk(); }
}
function lgAvg(s) {
  const a = s.avg, none = { t: 0, p: NaN, T: NaN, V: NaN, eA: NaN, eB: NaN };
  if (!a) return none;
  const S = lgChunk();
  for (const c of [...a.ch, a.cur]) for (const k in S) S[k] += c[k];
  if (S.t < 2) return Object.assign(none, { t: S.t });
  return { t: S.t, p: S.L > 0 ? S.J / (S.L * LG_Z) * LG_KPA : NaN, T: S.T / S.t, V: S.V / S.t, eA: S.eA / S.t * LG_ZJ, eB: S.eB / S.t * LG_ZJ };
}

/* ----- 物理 ----- */
/* 線分の一覧（仕切りは穴の部分を除く） */
function lgSegs(s) {
  const out = [];
  for (const o of s.objs) {
    if (o.type === 'wall') {
      const L = Math.hypot(o.x2 - o.x1, o.y2 - o.y1) || 1, g = clamp(o.gap || 0, 0, L), a = (L - g) / 2;
      const ux = (o.x2 - o.x1) / L, uy = (o.y2 - o.y1) / L;
      if (g < 1e-6) out.push({ o, x1: o.x1, y1: o.y1, x2: o.x2, y2: o.y2, heat: false });
      else if (a > 0.05) { out.push({ o, x1: o.x1, y1: o.y1, x2: o.x1 + ux * a, y2: o.y1 + uy * a, heat: false }); out.push({ o, x1: o.x2 - ux * a, y1: o.y2 - uy * a, x2: o.x2, y2: o.y2, heat: false }); }
    } else if (o.type === 'heat') out.push({ o, x1: o.x1, y1: o.y1, x2: o.x2, y2: o.y2, heat: true, T: o.T });
  }
  // 箱のふちに沿って置いた板・仕切り（ここが受けた力も、壁が受けた力として圧力に数える）
  for (const sg of out) sg.edge = (sg.x1 === sg.x2 && (sg.x1 <= 0 || sg.x1 >= LG_W)) || (sg.y1 === sg.y2 && (sg.y1 <= 0 || sg.y1 >= LG_H));
  return out;
}
/* 温度 T の面から送り返す：面に垂直な成分はレイリー分布、面に沿う 2 つの成分は正規分布。分子が得たエネルギーを返す */
function lgThermal(q, nx, ny, T) {
  const e0 = lgE(q), sg = lgSigma(q.k, T);
  const vn = sg * Math.sqrt(-2 * Math.log(Math.random() || 1e-12)), vt = sg * gaussRand();
  q.vx = nx * vn - ny * vt; q.vy = ny * vn + nx * vt; q.vz = sg * gaussRand();
  return lgE(q) - e0;
}
function lgCollide(s, ps, n) {
  const cs = 1.6, nx = Math.ceil(LG_W / cs) + 1, ny = Math.ceil(LG_H / cs) + 1, hz = LG_Z / 2;
  if (!s._head || s._head.length !== nx * ny) s._head = new Int32Array(nx * ny);
  const head = s._head; head.fill(-1);
  if (!s._next || s._next.length < n) s._next = new Int32Array(Math.max(64, n * 2));
  const next = s._next, bigs = [];
  for (let i = 0; i < n; i++) {
    const q = ps[i]; if (q.k === 2) { bigs.push(i); continue; }
    const c = clamp(Math.floor(q.x / cs), 0, nx - 1) + nx * clamp(Math.floor(q.y / cs), 0, ny - 1);
    next[i] = head[c]; head[c] = i;
  }
  const coll = (a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y; let dz = b.z - a.z;
    if (dz > hz) dz -= LG_Z; else if (dz < -hz) dz += LG_Z;
    const d2 = dx * dx + dy * dy + dz * dz, rr = LG_SPEC[a.k].r + LG_SPEC[b.k].r;
    if (d2 >= rr * rr || d2 === 0) return;
    const dot = dx * (b.vx - a.vx) + dy * (b.vy - a.vy) + dz * (b.vz - a.vz); if (dot >= 0) return;
    const ma = a.held ? 1e12 : LG_SPEC[a.k].m, mb = b.held ? 1e12 : LG_SPEC[b.k].m, f = 2 * dot / (d2 * (1 / ma + 1 / mb));
    if (!a.held) { a.vx += f / ma * dx; a.vy += f / ma * dy; a.vz += f / ma * dz; }
    if (!b.held) { b.vx -= f / mb * dx; b.vy -= f / mb * dy; b.vz -= f / mb * dz; }
  };
  for (let i = 0; i < n; i++) {
    const a = ps[i]; if (a.k === 2) continue;
    const cx = clamp(Math.floor(a.x / cs), 0, nx - 1), cy = clamp(Math.floor(a.y / cs), 0, ny - 1);
    for (let oy = -1; oy <= 1; oy++) {
      const yy = cy + oy; if (yy < 0 || yy >= ny) continue;
      for (let ox = -1; ox <= 1; ox++) { const xx = cx + ox; if (xx < 0 || xx >= nx) continue; for (let j = head[xx + nx * yy]; j >= 0; j = next[j]) if (j > i) coll(a, ps[j]); }
    }
  }
  for (const bi of bigs) { const b = ps[bi]; for (let j = 0; j < n; j++) if (j !== bi && (ps[j].k !== 2 || j > bi)) coll(b, ps[j]); }
}
function lgStep(s, p, dt) {
  const ps = s.ps, n = ps.length, g = p.g * 1e-3;
  // 1. 動かす（重力は下向き）。奥行きの方向は、奥の面と手前の面がつながっているとみなす
  for (const q of ps) {
    if (q.held) { q.vx = 0; q.vy = 0; q.vz = 0; continue; }
    if (g) q.vy -= g * dt;
    q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
    if (q.z >= LG_Z || q.z < 0) q.z -= LG_Z * Math.floor(q.z / LG_Z);
  }
  // 2. 分子どうしの衝突（近くの分子だけを格子で探す）
  if (p.coll && n > 1) lgCollide(s, ps, n);
  // 3. 仕切りと温度を保つ板（箱のふちに置いた板にも当たるよう、箱の壁より先に調べる）
  const segs = lgSegs(s), bath = p.wallT === 'bath', pis = lgPis(s);
  const onGas = q => !pis || (pis.dir === 'x' ? q.x < pis.pos : q.y < pis.pos);
  let Jbox = 0;
  if (segs.length) for (const q of ps) {
    const r = LG_SPEC[q.k].r;
    for (const sg of segs) {
      const dx = sg.x2 - sg.x1, dy = sg.y2 - sg.y1, L2 = dx * dx + dy * dy || 1e-9;
      const t = clamp(((q.x - sg.x1) * dx + (q.y - sg.y1) * dy) / L2, 0, 1), cx = sg.x1 + dx * t, cy = sg.y1 + dy * t;
      let nx = q.x - cx, ny = q.y - cy; const d = Math.hypot(nx, ny);
      if (d >= r) continue;
      if (d < 1e-9) { const L = Math.sqrt(L2); nx = -dy / L; ny = dx / L; } else { nx /= d; ny /= d; }
      q.x = cx + nx * r; q.y = cy + ny * r;
      const vn = q.vx * nx + q.vy * ny;
      if (vn >= 0 || q.held) continue;
      if (sg.heat) s.Q += lgThermal(q, nx, ny, sg.T); else { q.vx -= 2 * vn * nx; q.vy -= 2 * vn * ny; }
      if (sg.edge && onGas(q)) Jbox += LG_SPEC[q.k].m * (q.vx * nx + q.vy * ny - vn);
    }
  }
  // 4. 箱の壁（ピストンがあるときは、気体の側の壁が受けた力積だけを圧力に数える）
  for (const q of ps) {
    const r = LG_SPEC[q.k].r, m = LG_SPEC[q.k].m;
    const gas = onGas(q);
    let J = 0;
    if (q.x < r) { q.x = r; if (q.vx < 0) { const v0 = -q.vx; if (bath && !q.held) s.Q += lgThermal(q, 1, 0, p.Tw); else q.vx = v0; J += m * (v0 + Math.abs(q.vx)); } }
    else if (q.x > LG_W - r) { q.x = LG_W - r; if (q.vx > 0) { const v0 = q.vx; if (bath && !q.held) s.Q += lgThermal(q, -1, 0, p.Tw); else q.vx = -v0; J += m * (v0 + Math.abs(q.vx)); } }
    if (q.y < r) { q.y = r; if (q.vy < 0) { const v0 = -q.vy; if (bath && !q.held) s.Q += lgThermal(q, 0, 1, p.Tw); else q.vy = v0; J += m * (v0 + Math.abs(q.vy)); } }
    else if (q.y > LG_H - r) { q.y = LG_H - r; if (q.vy > 0) { const v0 = q.vy; if (bath && !q.held) s.Q += lgThermal(q, 0, -1, p.Tw); else q.vy = -v0; J += m * (v0 + Math.abs(q.vy)); } }
    if (gas) Jbox += J;
  }
  // 5. ピストン（自由に動くピストンは、分子との弾性衝突で動く。手・固定・一定の速さのときは十分重いとみなす）
  for (const o of s.objs) {
    if (o.type !== 'piston') continue;
    const isX = o.dir === 'x', span = isX ? LG_H : LG_W, lim = isX ? LG_W : LG_H;
    const dragging = s.drag && s.drag.kind === 'piston' && s.drag.id === o.id;
    if (dragging) { const du = s.drag.target - o.pos; o.u = Math.abs(du) < 0.4 * dt ? du / dt : Math.sign(du) * 0.4; }
    else if (o.mode === 'lock') o.u = 0;
    else if (o.mode === 'move') o.u = (o.speed < 0 && o.pos <= o.stop) || (o.speed > 0 && o.pos >= lim - 3) ? 0 : o.speed;
    const free = !dragging && o.mode === 'free', M = o.M;
    let Jlo = 0, Jhi = 0;
    for (const q of ps) {
      const r = LG_SPEC[q.k].r, c = isX ? q.x : q.y;
      if (Math.abs(c - o.pos) >= r) continue;
      const lo = c < o.pos, v = isX ? q.vx : q.vy;
      if (isX) q.x = lo ? o.pos - r : o.pos + r; else q.y = lo ? o.pos - r : o.pos + r;
      if (q.held || (lo ? v <= o.u : v >= o.u)) continue;
      const m = LG_SPEC[q.k].m, e0 = lgE(q);
      let nv;
      if (free) { nv = ((m - M) * v + 2 * M * o.u) / (m + M); o.u = ((M - m) * o.u + 2 * m * v) / (m + M); }
      else nv = 2 * o.u - v;
      if (isX) q.vx = nv; else q.vy = nv;
      if (lo) Jlo += m * (v - nv); else Jhi += m * (nv - v);
      s.W -= lgE(q) - e0;
    }
    o.Jlo = Jlo; o.Jhi = Jhi;
    if (free) {
      let Fext = -(o.pext / LG_KPA) * span * LG_Z;       // 外の圧力（おもり）が押す力
      if (!isX) Fext -= M * g;                            // ふたにはたらく重力
      o.u += Fext / M * dt;
    }
    o.pos += o.u * dt;
    if (o.pos < 3) { o.pos = 3; if (o.u < 0) o.u = 0; }
    if (o.pos > lim - 3) { o.pos = lim - 3; if (o.u > 0) o.u = 0; }
  }
  // 6. 圧力：気体をかこむ壁（とピストン）が受けた力積 ÷（時間 × 面積）
  const per = !pis ? 2 * (LG_W + LG_H) : pis.dir === 'x' ? 2 * (pis.pos + LG_H) : 2 * (LG_W + pis.pos);
  const Jall = Jbox + (pis ? pis.Jlo : 0);
  // 約 25 ps の移動平均（はじめのうちは、それまでの平均）
  const Pnow = Jall / (dt * per * LG_Z) * LG_KPA;
  s.Pn = Number.isFinite(s.Pm) ? (s.Pn || 0) + dt : dt;
  s.Pm = Number.isFinite(s.Pm) ? s.Pm + (Pnow - s.Pm) * Math.max(dt / 25, dt / s.Pn) : Pnow;
  // 7. 直近の平均（手で動かしている間や、ピストンが一定の速さで動いている間は取り直す）
  if ((s.drag && (s.drag.kind === 'piston' || s.drag.kind === 'big')) || s.objs.some(o => o.type === 'piston' && o.mode === 'move' && o.u !== 0)) lgAvgReset(s);
  lgAvgAdd(s, dt, Jall, per);
  // 8. 温度計（約 60 ps の平均）
  for (const o of s.objs) {
    if (o.type !== 'probe') continue;
    let c = 0, e = 0;
    for (const q of ps) { const dx = q.x - o.x, dy = q.y - o.y; if (dx * dx + dy * dy < o.R * o.R) { c++; e += lgE(q); } }
    o.age = Number.isFinite(o.n) ? (o.age || 0) + dt : dt;
    const k = Math.max(dt / 60, dt / o.age);
    o.n = Number.isFinite(o.n) ? o.n + (c - o.n) * k : c;
    o.ec = Number.isFinite(o.ec) ? o.ec + (e - o.ec) * k : e;
    o.Tm = o.n > 0.05 ? o.ec / o.n / (1.5 * LG_K) : NaN;
  }
  // 9. 大きな粒子の通った跡
  s._trT = (s._trT || 0) + dt;
  if (s._trT >= 0.5) { s._trT = 0; for (const q of ps) if (q.tr) { q.tr.push([q.x, q.y]); if (q.tr.length > 1600) q.tr.shift(); } }
}
function lgKE(s, k) { let e = 0; for (const q of s.ps) if (k === undefined || q.k === k) e += lgE(q); return e; }
function lgTemp(s) { return s.ps.length ? lgKE(s) / s.ps.length / (1.5 * LG_K) : NaN; }
/* 気体が入っている部分の体積〔nm³〕。ピストンがあれば、その手前（左・下）の部分 */
/* 箱全体（ピストン・ふたの内側）の範囲 [x0, x1, y0, y1] */
function lgFillRegion(s) {
  const pis = lgPis(s);
  if (pis && pis.dir === 'x') return [2, Math.max(4, pis.pos - 2), 2, LG_H - 2];
  if (pis && pis.dir === 'y') return [2, LG_W - 2, 2, Math.max(4, pis.pos - 2)];
  return [2, LG_W - 2, 2, LG_H - 2];
}
function lgVol(s) {
  const pis = lgPis(s);
  if (!pis) return LG_W * LG_H * LG_Z;
  return (pis.dir === 'x' ? pis.pos * LG_H : LG_W * pis.pos) * LG_Z;
}
/* 仕切りの右側（仕切りがなければ、最後に仕切りがあった位置の右側）にある分子の数 */
function lgRight(s, k) {
  const w = s.objs.find(o => o.type === 'wall');
  if (w) s.xm = (w.x1 + w.x2) / 2;
  const xm = s.xm ?? LG_W / 2;
  let c = 0; for (const q of s.ps) if (q.k === k && q.x > xm) c++;
  return c;
}

/* ----- 描画 ----- */
function lgDraw(g, s, p, st, r) {
  st.fit(-6, LG_W + 12, -3, LG_H + 9, { l: 8, r: 8, t: 42, b: 8 });
  st.paper({ grid: false });
  const X = st.X.bind(st), Y = st.Y.bind(st), ink = C('ink'), bath = p.wallT === 'bath';
  D.rect(g, X(0), Y(LG_H), st.L(LG_W), st.L(LG_H), rgba(C('field'), 0.55));
  // 箱の壁
  const wc = bath ? tempColor(p.Tw, 100, 900) : ink;
  { const x0 = X(0), y0 = Y(LG_H), w = st.L(LG_W), hh = st.L(LG_H), b = bath ? 9 : 8; g.save(); g.beginPath(); g.rect(x0 - b, y0 - b, w + 2 * b, hh + 2 * b); g.rect(x0, y0, w, hh); const gr = g.createLinearGradient(x0 - b, y0 - b, x0 + w + b, y0 + hh + b);
    if (bath) { gr.addColorStop(0, mixHex(wc, '#ffffff', 0.35)); gr.addColorStop(1, mixHex(wc, '#000000', 0.2)); } else { gr.addColorStop(0, '#d5dbe0'); gr.addColorStop(0.5, '#8d969f'); gr.addColorStop(1, '#c9d0d6'); }
    g.fillStyle = gr; g.fill('evenodd'); g.strokeStyle = bath ? mixHex(wc, '#000000', 0.4) : '#4b535a'; g.lineWidth = 1; g.strokeRect(x0 - b, y0 - b, w + 2 * b, hh + 2 * b); g.strokeRect(x0, y0, w, hh);
    if (!bath) { g.strokeStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.moveTo(x0 - b + 2, y0 - b + 2); g.lineTo(x0 + w + b - 2, y0 - b + 2); g.stroke(); } g.restore(); }
  D.text(g, bath ? `箱の壁：${fmt(p.Tw, 3)} K に保つ` : '箱の壁：熱を通さない（断熱）', X(0), Y(LG_H) - 14, { size: 11, color: bath ? mixHex(wc, '#000000', 0.3) : C('ink-2'), weight: 700 });
  if (p.prof) lgDrawProfile(g, s, p, st);
  // 板・仕切り
  const isSel = o => s.sel === o.id, isHov = o => s.hover === o.id;
  const hlCol = o => (isSel(o) || isHov(o) ? rgba(s.tool === 'del' && isHov(o) ? C('q-force') : C('accent'), isSel(o) ? 0.45 : 0.3) : null);
  for (const o of s.objs) {
    if (o.type !== 'wall' && o.type !== 'heat') continue;
    const hl = hlCol(o);
    if (hl) { g.save(); g.lineCap = 'round'; D.line(g, X(o.x1), Y(o.y1), X(o.x2), Y(o.y2), hl, 14); g.restore(); }
    if (o.type === 'heat') {
      const col = tempColor(o.T, 100, 900);
      g.save(); g.lineCap = 'round'; g.shadowColor = col; g.shadowBlur = 10; D.line(g, X(o.x1), Y(o.y1), X(o.x2), Y(o.y2), col, 7); g.restore(); g.save(); g.lineCap = 'round'; D.line(g, X(o.x1), Y(o.y1), X(o.x2), Y(o.y2), mixHex(col, '#ffffff', 0.4), 2); g.restore();
      const mx = (X(o.x1) + X(o.x2)) / 2, my = (Y(o.y1) + Y(o.y2)) / 2, vert = Math.abs(o.x2 - o.x1) < Math.abs(o.y2 - o.y1);
      const cxw = (o.x1 + o.x2) / 2, cyw = (o.y1 + o.y2) / 2;
      let lx = mx, ly = my - 12, al = 'center';
      if (vert && cxw <= 0.5) { lx = X(0) - 8; ly = Y(Math.min(LG_H - 4, Math.max(o.y1, o.y2) - 4)); al = 'right'; }
      else if (vert && cxw >= LG_W - 0.5) { lx = X(LG_W) + 8; ly = Y(Math.min(LG_H - 4, Math.max(o.y1, o.y2) - 4)); al = 'left'; }
      else if (!vert && cyw <= 0.5) { lx = X(Math.max(o.x1, o.x2)) - 4; ly = Y(0) + 13; al = 'right'; }
      else if (!vert && cyw >= LG_H - 0.5) { ly = Y(LG_H) - 10; }
      else if (vert) lx = mx + 30;
      D.text(g, `${fmt(o.T, 3)} K`, lx, ly, { size: 11.5, weight: 700, align: al, base: 'middle', color: ink, bg: rgba(C('sheet'), 0.88) });
    } else {
      for (const sg of lgSegs({ objs: [o] })) { g.save(); g.lineCap = 'round'; D.line(g, X(sg.x1), Y(sg.y1), X(sg.x2), Y(sg.y2), '#3e464e', 6); D.line(g, X(sg.x1), Y(sg.y1), X(sg.x2), Y(sg.y2), '#b9c1c8', 2.5); g.restore(); }
      if (o.gap > 0) { const mx = (o.x1 + o.x2) / 2, my = (o.y1 + o.y2) / 2; D.text(g, `穴 ${fmt(o.gap, 2)} nm`, X(mx) + 8, Y(my) - 8, { size: 10.5, color: C('ink-2'), bg: rgba(C('sheet'), 0.8) }); }
    }
    if (isSel(o) && s.tool === 'select') for (const [x, y] of [[o.x1, o.y1], [o.x2, o.y2]]) D.circle(g, X(x), Y(y), 6, C('sheet'), C('accent'), 2.4);
  }
  // 分子
  const T = lgTemp(s);
  for (const q of s.ps) {
    const sp = LG_SPEC[q.k];
    if (q.tr && p.trail && q.tr.length > 1) {
      g.save(); g.strokeStyle = rgba(C('q-mom'), 0.8); g.lineWidth = 1.5; g.lineJoin = 'round'; g.beginPath();
      q.tr.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.lineTo(X(q.x), Y(q.y)); g.stroke(); g.restore();
    }
    const R = Math.max(q.k === 2 ? 4 : 2, st.L(sp.r));
    if (q.k === 2) {
      const on = s.selBig === q || s.hoverBig === q;
      if (on) D.circle(g, X(q.x), Y(q.y), R + 4, rgba(s.tool === 'del' && s.hoverBig === q ? C('q-force') : C('accent'), 0.3));
      kBall(g, X(q.x), Y(q.y), R, '#8d98a3');
      continue;
    }
    let col = C(sp.col);
    if (p.col === 'speed') col = kTemp(Math.sqrt(q.vx * q.vx + q.vy * q.vy + q.vz * q.vz) / (lgSigma(q.k, T || 300) * Math.sqrt(3)), 0.2, 2.2);
    if (col && col[0] === '#' && R >= 2) kBall(g, X(q.x), Y(q.y), R + 0.4, col); else D.circle(g, X(q.x), Y(q.y), R, col);
  }
  // ピストン・温度計
  for (const o of s.objs) {
    if (o.type === 'piston') lgDrawPiston(g, s, p, st, o, hlCol(o));
    else if (o.type === 'probe') {
      const x = X(o.x), y = Y(o.y), R = st.L(o.R), on = isSel(o) || isHov(o);
      g.save(); g.setLineDash([4, 3]); D.circle(g, x, y, R, rgba(C('q-pot'), 0.07), on ? (s.tool === 'del' ? C('q-force') : C('accent')) : C('q-pot'), isSel(o) ? 2.6 : 1.6); g.restore();
      D.text(g, Number.isFinite(o.Tm) ? `${fmt(o.Tm, 3)} K` : '— K', x, Math.max(y - R - 6, Y(LG_H) + 14), { size: 12, weight: 700, align: 'center', color: C('q-pot'), bg: rgba(C('sheet'), 0.9) });
    }
  }
  if (p.hist) lgDrawHist(g, s, p, st, T);
  // 置いている途中の線
  const d = s.drag;
  if (d && d.kind === 'newseg') D.line(g, X(d.x1), Y(d.y1), X(d.x2), Y(d.y2), d.tool === 'heat' ? C('q-heat') : ink, 4, [6, 4]);
  if (s.tool === 'vac' && s.hoverPt) D.circle(g, s.hoverPt.px, s.hoverPt.py, st.L(3), null, C('q-force'), 1.5);
  st.barLeft(LG_HINT[s.tool] || '');
  st.barRight(`箱 ${LG_W} nm × ${LG_H} nm × 奥行き ${LG_Z} nm`);
  if (!s.ps.length) D.text(g, '左の「軽い分子」「重い分子」を選んで、箱の中をクリックすると分子が入ります', st.w / 2, Y(LG_H / 2), { size: 14, align: 'center', color: C('ink-2'), weight: 700, bg: rgba(C('sheet'), 0.85) });
  kitDrawToast(g, s, st, st.h - 46);
}
function lgDrawPiston(g, s, p, st, o, hl) {
  const X = st.X.bind(st), Y = st.Y.bind(st), ink = C('ink'), th = 1.6;
  const label = o.mode === 'free' ? null : o.mode === 'lock' ? '固定' : (o.u !== 0 ? `${fmt(Math.abs(o.speed) * 1000, 3)} m/s で動かす` : '止まった');
  if (o.dir === 'x') {
    const x0 = X(o.pos - th / 2), w = st.L(th);
    if (hl) D.rect(g, x0 - 5, Y(LG_H) - 5, w + 10, st.L(LG_H) + 10, hl);
    kMetal(g, X(o.pos + th / 2), Y(LG_H / 2) - 4, Math.max(0, X(LG_W + 9) - X(o.pos + th / 2)), 8, '#a9b2ba', { r: 3, vert: false });
    kMetal(g, x0, Y(LG_H), w, st.L(LG_H), '#8d969f', { r: 2 }); D.line(g, x0 + w * 0.3, Y(LG_H) + 2, x0 + w * 0.3, Y(0) - 2, '#3a4148', 1); D.line(g, x0 + w * 0.7, Y(LG_H) + 2, x0 + w * 0.7, Y(0) - 2, '#3a4148', 1);
    D.text(g, label || `外から ${fmt(o.pext, 3)} kPa`, X(LG_W + 9), Y(LG_H / 2) - 10, { size: 10.5, align: 'right', color: C('ink-2'), bg: rgba(C('sheet'), 0.85) });
  } else {
    const y0 = Y(o.pos + th / 2), hh = st.L(th);
    if (hl) D.rect(g, X(0) - 5, y0 - 5, st.L(LG_W) + 10, hh + 10, hl);
    kMetal(g, X(0), y0, st.L(LG_W), hh, '#8d969f', { r: 2, vert: false }); D.line(g, X(0) + 2, y0 + hh * 0.3, X(LG_W) - 2, y0 + hh * 0.3, '#3a4148', 1); D.line(g, X(0) + 2, y0 + hh * 0.7, X(LG_W) - 2, y0 + hh * 0.7, '#3a4148', 1);
    if (o.mode === 'free') {
      // おもり（外の圧力 25 kPa ごとに 1 個）
      const nW = clamp(Math.round(o.pext / 25), 0, 16), bw = st.L(7), bh = Math.max(5, Math.min(st.L(1.6), (y0 - 6) / Math.max(1, nW) - 1));
      for (let k = 0; k < nW; k++) kMetal(g, X(LG_W / 2) - bw / 2, y0 - (k + 1) * (bh + 1), bw, bh, '#5b6670', { r: 2, vert: false });
      D.text(g, `おもり：外から ${fmt(o.pext, 3)} kPa`, X(LG_W / 2) + bw / 2 + 8, y0 - 6, { size: 10.5, color: C('ink-2'), bg: rgba(C('sheet'), 0.85) });
    } else D.text(g, label, X(LG_W / 2), y0 - 6, { size: 10.5, align: 'center', color: C('ink-2'), bg: rgba(C('sheet'), 0.85) });
  }
}
function lgDrawHist(g, s, p, st, T) {
  const ks = [0, 1].filter(k => s.ps.some(q => q.k === k));
  const bw = Math.min(250, st.w * 0.32), bh = 96, hx = st.w - bw - 14, hy = 30;
  kitRound(g, hx, hy, bw, bh + 34, 10, rgba(C('sheet'), 0.86), C('rule'));
  D.text(g, '分子の速さの分布（曲線は理論）', hx + 10, hy + 15, { size: 10.5, color: C('ink-2') });
  if (!ks.length) return;
  const Tt = T || 300, vmax = Math.max(...ks.map(k => 4 * lgSigma(k, Tt))), nb = 20;
  const key = ks.join() + ':' + nb;
  if (!s.hstat || s.hstat.key !== key) s.hstat = { key, c: ks.map(() => new Float64Array(nb)), vmax };
  s.hstat.vmax += (vmax - s.hstat.vmax) * 0.1;
  const VM = s.hstat.vmax, DV = VM / nb;
  ks.forEach((k, i) => {
    const cnt = new Float64Array(nb);
    for (const q of s.ps) if (q.k === k) { const b = Math.floor(Math.sqrt(q.vx * q.vx + q.vy * q.vy + q.vz * q.vz) / DV); if (b < nb) cnt[b]++; }
    for (let b = 0; b < nb; b++) s.hstat.c[i][b] += (cnt[b] - s.hstat.c[i][b]) * 0.15;
  });
  // 理論：3 次元のマクスウェル分布 N·Δv·√(2/π)·v²/σ³·e^(−v²/2σ²)
  const theo = ks.map(k => { const N = s.ps.filter(q => q.k === k).length, sg = lgSigma(k, Tt); return v => N * DV * Math.sqrt(2 / Math.PI) * v * v / (sg * sg * sg) * Math.exp(-v * v / (2 * sg * sg)); });
  let fmax = 1;
  ks.forEach((k, i) => { for (let b = 0; b < nb; b++) fmax = Math.max(fmax, s.hstat.c[i][b]); for (let j = 0; j <= 40; j++) fmax = Math.max(fmax, theo[i](VM * j / 40)); });
  const x0 = hx + 10, w0 = bw - 20, y0 = hy + bh + 8, H0 = bh - 22;
  D.line(g, x0, y0, x0 + w0, y0, C('ink-3'), 1);
  ks.forEach((k, i) => {
    const col = C(LG_SPEC[k].col), bwid = w0 / nb / ks.length;
    for (let b = 0; b < nb; b++) { const hgt = s.hstat.c[i][b] / fmax * H0; D.rect(g, x0 + w0 * b / nb + i * bwid, y0 - hgt, Math.max(1, bwid - 1), hgt, rgba(col, 0.5)); }
    g.save(); g.strokeStyle = col; g.lineWidth = 1.8; g.beginPath();
    for (let j = 0; j <= 50; j++) { const v = VM * j / 50, yy = y0 - theo[i](v) / fmax * H0; j ? g.lineTo(x0 + w0 * j / 50, yy) : g.moveTo(x0 + w0 * j / 50, yy); }
    g.stroke(); g.restore();
  });
  D.text(g, '0', x0, y0 + 13, { size: 10, color: C('ink-2') });
  D.text(g, `${fmt(VM * 1000, 2)} m/s`, x0 + w0, y0 + 13, { size: 10, align: 'right', color: C('ink-2') });
  if (ks.length > 1) ks.forEach((k, i) => D.text(g, LG_SPEC[k].name, x0 + w0 - (ks.length - 1 - i) * 64, hy + 30, { size: 10, align: 'right', weight: 700, color: C(LG_SPEC[k].col) }));
}
function lgDrawProfile(g, s, p, st) {
  const X = st.X.bind(st), Y = st.Y.bind(st), nb = 12, dh = LG_H / nb, T = lgTemp(s) || 300, gg = p.g * 1e-3;
  const ks = [0, 1].filter(k => s.ps.some(q => q.k === k));
  const x0 = X(LG_W) + 6, wmax = X(LG_W + 11.5) - x0;
  if (!s.pstat || s.pstat.ks !== ks.join()) s.pstat = { ks: ks.join(), c: ks.map(() => new Float64Array(nb)) };
  let mx = 1;
  ks.forEach((k, i) => {
    const c = new Float64Array(nb);
    for (const q of s.ps) if (q.k === k) c[clamp(Math.floor(q.y / dh), 0, nb - 1)]++;
    for (let b = 0; b < nb; b++) { s.pstat.c[i][b] += (c[b] - s.pstat.c[i][b]) * 0.04; mx = Math.max(mx, s.pstat.c[i][b]); }
  });
  ks.forEach((k, i) => {
    const col = C(LG_SPEC[k].col), N = s.ps.filter(q => q.k === k).length, a = gg > 0 ? LG_SPEC[k].m * gg / (LG_K * T) : 0;
    const bh = (st.L(dh) - 2) / ks.length;
    for (let b = 0; b < nb; b++) D.rect(g, x0, Y((b + 1) * dh) + 1 + i * bh, s.pstat.c[i][b] / mx * wmax, bh - 1, rgba(col, 0.5));
    const Z = a > 1e-9 ? (1 - Math.exp(-a * LG_H)) / a : LG_H;
    g.save(); g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath();
    for (let j = 0; j <= 40; j++) { const y = LG_H * j / 40, xx = x0 + N * dh * Math.exp(-a * y) / Z / mx * wmax; j ? g.lineTo(xx, Y(y)) : g.moveTo(xx, Y(y)); }
    g.stroke(); g.restore();
  });
  D.text(g, '高さごとの数', x0, Y(LG_H) - 9, { size: 10.5, color: C('ink-2') });
}

/* ----- 操作 ----- */
function lgHit(s, w, st) {
  const X = st.X.bind(st), Y = st.Y.bind(st);
  const so = lgGet(s, s.sel);
  if (so && (so.type === 'wall' || so.type === 'heat')) for (const [k, x, y] of [['p1', so.x1, so.y1], ['p2', so.x2, so.y2]]) if (Math.hypot(w.px - X(x), w.py - Y(y)) < 10) return { o: so, end: k };
  for (const o of s.objs) if (o.type === 'probe' && Math.hypot(w.px - X(o.x), w.py - Y(o.y)) < Math.max(14, st.L(o.R) * 0.6)) return { o };
  for (const q of s.ps) if (q.k === 2 && Math.hypot(w.px - X(q.x), w.py - Y(q.y)) < Math.max(10, st.L(LG_SPEC[2].r) + 4)) return { big: q };
  for (const o of s.objs) {
    if (o.type === 'piston') {
      const d = o.dir === 'x' ? Math.abs(w.px - X(o.pos)) : Math.abs(w.py - Y(o.pos));
      const inside = o.dir === 'x' ? w.py > Y(LG_H) - 6 && w.py < Y(0) + 6 : w.px > X(0) - 6 && w.px < X(LG_W) + 6;
      if (d < 10 && inside) return { o };
    }
    if ((o.type === 'wall' || o.type === 'heat') && lcSegDist(w.px, w.py, X(o.x1), Y(o.y1), X(o.x2), Y(o.y2)) < 8) return { o };
  }
  return null;
}
const lgSnap = v => Math.round(v * 2) / 2;
function lgPuff(r, w, k, n) {
  const s = r.s, sg = lgSigma(k, r.p.T0);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, rr = 2.5 * Math.sqrt(Math.random());
    const x = clamp(w.x + rr * Math.cos(a), 1, LG_W - 1), y = clamp(w.y + rr * Math.sin(a), 1, LG_H - 1);
    lgAddP(s, k, x, y, sg * gaussRand(), sg * gaussRand(), sg * gaussRand());
  }
  if (s.ps.length > LG_MAX) {
    const extra = s.ps.splice(0, s.ps.length - LG_MAX);
    for (const q of extra) s.U0 -= lgE(q);
    if (s.selBig && !s.ps.includes(s.selBig)) s.selBig = null;
    kitToast(s, `分子は ${LG_MAX} 個までです（古い分子から取り除きました）`);
  }
}
function lgVacuum(s, w) {
  const keep = [];
  for (const q of s.ps) { if (q.k !== 2 && Math.hypot(q.x - w.x, q.y - w.y) < 3) s.U0 -= lgE(q); else keep.push(q); }
  s.ps = keep;
}
function lgDelete(r, id) { const s = r.s; s.objs = s.objs.filter(o => o.id !== id); if (s.sel === id) s.sel = null; }
function lgDelBig(r, q) {
  const s = r.s; s.U0 -= lgE(q); s.ps = s.ps.filter(x => x !== q);
  if (s.selBig === q) s.selBig = null;
  if (s.hoverBig === q) s.hoverBig = null;
}
const LG_POINTER = {
  hover(s, p, w, r) {
    s.hoverPt = w;
    if (s.tool === 'select' || s.tool === 'del') {
      const h0 = lgHit(s, w, r.stage);
      s.hover = h0 && h0.o ? h0.o.id : null; s.hoverBig = h0 && h0.big ? h0.big : null;
      if (!h0) return '';
      if (s.tool === 'del') return 'pointer';
      return h0.o && h0.o.type === 'piston' ? (h0.o.dir === 'x' ? 'ew-resize' : 'ns-resize') : 'grab';
    }
    s.hover = null; s.hoverBig = null; return 'crosshair';
  },
  down(s, p, w, r) {
    const st = r.stage, inBox = w.x > 0 && w.x < LG_W && w.y > 0 && w.y < LG_H;
    switch (s.tool) {
      case 'select': {
        const hit = lgHit(s, w, st);
        if (!hit) { if (s.sel || s.selBig) { s.sel = null; s.selBig = null; lgInspector(r); } return false; }
        kitPush(r);
        if (hit.big) { s.selBig = hit.big; s.sel = null; hit.big.held = true; s.drag = { kind: 'big', q: hit.big }; lgInspector(r); return true; }
        const o = hit.o;
        if (s.sel !== o.id) { s.sel = o.id; s.selBig = null; lgInspector(r); }
        if (o.type === 'piston') { s.drag = { kind: 'piston', id: o.id, target: o.pos }; if (!r.playing) r.setPlaying(true); return true; }
        if (o.type === 'probe') { s.drag = { kind: 'probe', o, dx: o.x - w.x, dy: o.y - w.y }; return true; }
        s.drag = { kind: 'line', o, end: hit.end, last: w }; return true;
      }
      case 'del': {
        const hit = lgHit(s, w, st); if (!hit) return false;
        kitPush(r);
        if (hit.big) lgDelBig(r, hit.big); else lgDelete(r, hit.o.id);
        s.hover = null; lgInspector(r); return false;
      }
      case 'he': case 'ar': {
        if (!inBox) return false;
        kitPush(r); const k = s.tool === 'he' ? 0 : 1;
        lgPuff(r, w, k, p.puff); s.drag = { kind: 'spray', k, last: w }; return true;
      }
      case 'big': {
        if (!inBox) return false;
        if (s.ps.filter(q => q.k === 2).length >= 5) { kitToast(s, '大きな粒子は 5 個までです'); return false; }
        kitPush(r); const q = lgAddP(s, 2, clamp(w.x, 3, LG_W - 3), clamp(w.y, 3, LG_H - 3), 0, 0, 0); s.selBig = q; s.sel = null; lgInspector(r); return false;
      }
      case 'vac': kitPush(r); lgVacuum(s, w); s.drag = { kind: 'vac' }; return true;
      case 'wall': case 'heat': { const x = clamp(lgSnap(w.x), 0, LG_W), y = clamp(lgSnap(w.y), 0, LG_H); s.drag = { kind: 'newseg', tool: s.tool, x1: x, y1: y, x2: x, y2: y }; return true; }
      case 'pistonx': case 'pistony': {
        if (!inBox) return false;
        const dir = s.tool === 'pistonx' ? 'x' : 'y';
        if (s.objs.some(o => o.type === 'piston')) { kitToast(s, 'ピストン（ふた）は 1 つまでです。いまのピストンを取り除いてから置きましょう'); return false; }
        kitPush(r);
        const pos = clamp(lgSnap(dir === 'x' ? w.x : w.y), 4, (dir === 'x' ? LG_W : LG_H) - 4);
        const o = lgPiston(s, dir, pos, { mode: 'free', pext: 100, M: 1000 }); s.sel = o.id; kitSetTool(r, 'select'); lgInspector(r);
        kitToast(s, dir === 'x' ? 'ピストンを置きました。ピストンの左側が気体の部屋です' : 'ふたを置きました。ふたの下が気体の部屋です'); return false;
      }
      case 'probe': {
        if (!inBox) return false;
        kitPush(r); const o = lgObj(s, { type: 'probe', x: lgSnap(w.x), y: lgSnap(w.y), R: 8 }); s.sel = o.id; kitSetTool(r, 'select'); lgInspector(r); return false;
      }
    }
    return false;
  },
  move(s, p, w, r) {
    s.hoverPt = w;
    const d = s.drag; if (!d) return;
    if (d.kind === 'spray') { if (Math.hypot(w.x - d.last.x, w.y - d.last.y) > 1.2 && w.x > 0 && w.x < LG_W && w.y > 0 && w.y < LG_H) { lgPuff(r, w, d.k, Math.max(1, Math.round(p.puff / 6))); d.last = w; } }
    else if (d.kind === 'vac') lgVacuum(s, w);
    else if (d.kind === 'big') { d.q.x = clamp(w.x, 3, LG_W - 3); d.q.y = clamp(w.y, 3, LG_H - 3); }
    else if (d.kind === 'piston') { const o = lgGet(s, d.id); if (o) d.target = clamp(o.dir === 'x' ? w.x : w.y, 3, (o.dir === 'x' ? LG_W : LG_H) - 3); }
    else if (d.kind === 'probe') { d.o.x = clamp(lgSnap(w.x + d.dx), 0, LG_W); d.o.y = clamp(lgSnap(w.y + d.dy), 0, LG_H); d.o.n = NaN; d.o.ec = NaN; }
    else if (d.kind === 'line') {
      const o = d.o;
      if (d.end === 'p1') { o.x1 = clamp(lgSnap(w.x), 0, LG_W); o.y1 = clamp(lgSnap(w.y), 0, LG_H); }
      else if (d.end === 'p2') { o.x2 = clamp(lgSnap(w.x), 0, LG_W); o.y2 = clamp(lgSnap(w.y), 0, LG_H); }
      else {
        const dx = clamp(w.x - d.last.x, -Math.min(o.x1, o.x2), LG_W - Math.max(o.x1, o.x2)), dy = clamp(w.y - d.last.y, -Math.min(o.y1, o.y2), LG_H - Math.max(o.y1, o.y2));
        o.x1 += dx; o.x2 += dx; o.y1 += dy; o.y2 += dy; d.last = { x: d.last.x + dx, y: d.last.y + dy };
      }
    } else if (d.kind === 'newseg') { d.x2 = clamp(lgSnap(w.x), 0, LG_W); d.y2 = clamp(lgSnap(w.y), 0, LG_H); }
  },
  up(s, p, w, r) {
    const d = s.drag; s.drag = null; if (!d) return;
    if (d.kind === 'big') { d.q.held = false; d.q.vx = 0; d.q.vy = 0; d.q.vz = 0; }
    else if (d.kind === 'line' && !d.end) { const o = d.o; o.x1 = lgSnap(o.x1); o.x2 = lgSnap(o.x2); o.y1 = lgSnap(o.y1); o.y2 = lgSnap(o.y2); }
    else if (d.kind === 'newseg') {
      if (Math.hypot(d.x2 - d.x1, d.y2 - d.y1) < 2.5) { kitToast(s, 'もう少し長くドラッグしてください'); return; }
      kitPush(r);
      const o = lgObj(s, d.tool === 'wall' ? { type: 'wall', x1: d.x1, y1: d.y1, x2: d.x2, y2: d.y2, gap: 0 } : { type: 'heat', x1: d.x1, y1: d.y1, x2: d.x2, y2: d.y2, T: 500 });
      s.sel = o.id; lgInspector(r);
    }
    if (d.kind === 'piston') lgInspector(r);
    lgAvgReset(s);
  },
};
function lgInspector(r) {
  const box = r._lgIns; if (!box) return;
  const s = r.s, O = lgGet(s, s.sel), q = s.selBig && s.ps.includes(s.selBig) ? s.selBig : null;
  const note = () => { if (s.note) box.append(h('p', { class: 'note', html: `<b>この例題について</b><br>${s.note}` })); };
  if (!O && !q) {
    kitInsHead(box, null, '「選ぶ・動かす」で仕切り・板・ピストン・温度計・大きな粒子をクリックすると、ここで値を変えられます。');
    const fill = k => () => { kitPush(r); const sumE = () => s.ps.reduce((a, q) => a + lgE(q), 0), E0 = sumE(), U0 = s.U0; lgGas(s, k, Math.min(r.p.puff, LG_MAX - s.ps.length), lgFillRegion(s), r.p.T0); s.U0 = U0 + sumE() - E0; lgAvgReset(s); kitToast(s, `${LG_SPEC[k].name}を箱全体に ${r.p.puff} 個入れました（${r.p.T0} K）`); };
    box.append(h('p', { class: 'note', text: `箱全体（ピストン・ふたの内側）に、「一度に入れる分子の数」（${r.p.puff} 個）の分子を、「新しく入れる分子の温度」（${r.p.T0} K）の速さの分布で、むらなく入れます。` }));
    kitButtons(box, kitBtn('ヘリウムを箱全体に入れる', fill(0)), kitBtn('アルゴンを箱全体に入れる', fill(1)));
    note(); return;
  }
  if (q) {
    kitInsHead(box, '大きな粒子');
    box.append(h('p', { class: 'note', text: `質量 ${LG_SPEC[2].m} u、半径 ${LG_SPEC[2].r} nm。まわりの分子にぶつかられて動きます。ドラッグで場所を変えられます。` }));
    kitButtons(box, kitBtn('通った跡を消す', () => { q.tr = []; }), kitBtn('この粒子を取り除く', () => { kitPush(r); lgDelBig(r, q); lgInspector(r); }, 'btn small quiet'));
    note(); return;
  }
  const names = { wall: '仕切り', heat: '温度を保つ板', probe: '温度計', piston: O.dir === 'x' ? 'ピストン（左右に動く）' : 'ふた（上下に動く）' };
  kitInsHead(box, names[O.type]);
  if (O.type === 'wall') {
    kitSlider(r, box, { label: '穴（すきま）の幅', sym: 'a', unit: 'nm', min: 0, max: 30, step: 0.5 }, O.gap, v => { O.gap = v; });
    box.append(h('p', { class: 'note', text: '端の丸をドラッグすると、向きや長さを変えられます。' }));
  } else if (O.type === 'heat') {
    kitSlider(r, box, { label: '板の温度', sym: 'T', unit: 'K', min: 20, max: 1200, step: 10 }, O.T, v => { O.T = v; });
    box.append(h('p', { class: 'note', text: '板に当たった分子は、この温度の気体の分子と同じような速さではね返ります。' }));
  } else if (O.type === 'piston') {
    kitSeg(r, box, '動き方', [{ label: '自由に動く', value: 'free' }, { label: '固定', value: 'lock' }, { label: '一定の速さ', value: 'move' }], O.mode, v => { O.mode = v; O.u = 0; });
    if (O.mode === 'free') {
      kitSlider(r, box, { label: O.dir === 'x' ? '外から押す圧力' : 'おもりによる圧力', sym: 'p_0', unit: 'kPa', min: 0, max: 400, step: 5 }, O.pext, v => { O.pext = v; });
      kitSlider(r, box, { label: '質量', sym: 'M', unit: 'u', min: 200, max: 20000, log: true, step: 10 }, O.M, v => { O.M = v; });
    } else if (O.mode === 'move') {
      kitSlider(r, box, { label: O.dir === 'x' ? '速さ（右向きが正）' : '速さ（上向きが正）', sym: 'u', unit: 'm/s', min: -400, max: 400, step: 10 }, O.speed * 1000, v => { O.speed = v / 1000; });
      kitSlider(r, box, { label: '押しこむときに止まる位置', unit: 'nm', min: 5, max: (O.dir === 'x' ? LG_W : LG_H) - 5, step: 1 }, O.stop, v => { O.stop = v; });
    }
    box.append(h('p', { class: 'note', text: `ピストンはドラッグでも動かせます（${O.dir === 'x' ? 'ピストンの左側' : 'ふたの下'}が気体の部屋）。` }));
  } else if (O.type === 'probe') {
    kitSlider(r, box, { label: '測る範囲の半径', unit: 'nm', min: 2, max: 25, step: 0.5 }, O.R, v => { O.R = v; O.n = NaN; O.ec = NaN; });
    box.append(h('p', { class: 'note', text: '円の中にある分子の運動エネルギーの平均から温度を求めます（約 60 ps の平均）。' }));
  }
  kitButtons(box, kitBtn('この物を取り除く', () => { kitPush(r); lgDelete(r, O.id); lgInspector(r); }, 'btn small quiet'));
  note();
}

defineSim({
  id: 'LABG', title: 'ラボ（気体の分子）',
  layoutClass: 'lab', clockPos: 'tr', worldUnit: 'nm', timeUnit: 'ps', timeScale: 20, dt: LG_DT, maxSteps: 40, speeds: [0.25, 0.5, 1, 2], clockDigits: 0, watchDigits: 1, tools: ['ruler', 'watch'],
  params: [
    { key: 'wallT', label: '箱の壁', type: 'seg', value: 'ins', group: '箱と分子', options: [{ label: '熱を通さない', value: 'ins' }, { label: '温度を一定に保つ', value: 'bath' }] },
    { key: 'Tw', label: '壁の温度', sym: 'T', unit: 'K', min: 20, max: 1200, step: 10, value: 300, group: '箱と分子', show: p => p.wallT === 'bath' },
    { key: 'T0', label: '新しく入れる分子の温度', sym: 'T_0', unit: 'K', min: 20, max: 1200, step: 10, value: 300, group: '箱と分子' },
    { key: 'puff', label: '一度に入れる分子の数', unit: '個', min: 1, max: 60, step: 1, value: 20, group: '箱と分子' },
    { key: 'g', label: '重力（見やすいよう、とても強くしてある）', sym: 'g', unit: '×10¹² m/s²', min: 0, max: 6, step: 0.1, value: 0, group: '箱と分子' },
    { key: 'coll', label: '分子どうしの衝突', type: 'check', value: true, group: '箱と分子' },
    { key: 'col', label: '分子の色', type: 'seg', value: 'kind', group: '表示', options: [{ label: '種類', value: 'kind' }, { label: '速さ（青→赤）', value: 'speed' }] },
    { key: 'hist', label: '速さの分布', type: 'check', value: false, group: '表示' },
    { key: 'prof', label: '高さごとの分子の数', type: 'check', value: false, group: '表示' },
    { key: 'trail', label: '大きな粒子の通った跡', type: 'check', value: true, group: '表示' },
  ],
  groupHints: { '箱と分子': '長さの単位 nm（10⁻⁹ m）、時間の単位 ps（10⁻¹² s）' },
  graph: { x: 't', y: 'T', table: LG_TABLE },
  init(p, r) {
    if (r.s && r.s.ps) { lgRestart(r.s); return r.s; }
    const s = lgWorld();
    lgLoadPreset({ s, p, graphCfg: r.graphCfg }, 'empty');
    lgAvgReset(s);
    return s;
  },
  mount(r) {
    r._kit = {
      toJSON: s => lgToJSON(s), fromJSON: (s, d) => lgFromJSON(s, d), get: (s, id) => lgGet(s, id),
      del: (rr, id) => { lgDelete(rr, id); lgInspector(rr); },
      loadPreset: (rr, k) => lgLoadPreset(rr, k),
      clear: s => { s.ps = []; s.objs = []; s.sel = null; s.selBig = null; s.note = ''; s.U0 = 0; s.Q = 0; s.W = 0; },
      inspector: rr => lgInspector(rr),
      onTool: (rr, k) => { if (k !== 'select') { rr.s.sel = null; rr.s.selBig = null; lgInspector(rr); } },
      onEdit: rr => { if (rr.s) lgAvgReset(rr.s); },
    };
    kitPalette(r, { tools: LG_TOOLS, icons: LG_ICON, presets: LG_PRESETS, label: '分子と部品' });
    kitKeys(r);
  },
  destroy(s, p, r) { kitUnkeys(r); },
  onParam(key, s) { lgAvgReset(s); },
  panelExtra(panel, r) {
    r._lgIns = h('section', { class: 'inspector' }); panel.append(r._lgIns); lgInspector(r);
    // 外から熱を加える（取り去る）のと同じなので、増えた運動エネルギーを熱 Q に数える
    const scale = f => { kitPush(r); const s = r.s, e0 = lgKE(s); for (const q of s.ps) { q.vx *= f; q.vy *= f; q.vz *= f; } s.Q += lgKE(s) - e0; kitToast(s, f > 1 ? '分子を速くしました（温度が上がる）' : '分子を遅くしました（温度が下がる）'); };
    const same = () => {
      kitPush(r); const s = r.s;
      for (const k of [0, 1, 2]) {
        const qs = s.ps.filter(q => q.k === k); if (!qs.length) continue;
        const v = Math.sqrt(qs.reduce((a, q) => a + q.vx * q.vx + q.vy * q.vy + q.vz * q.vz, 0) / qs.length);
        for (const q of qs) [q.vx, q.vy, q.vz] = lgDir(v);
      }
      kitToast(s, 'すべての分子を同じ速さにしました（エネルギーの合計は同じ）');
    };
    panel.append(h('section', {}, h('h2', { text: '分子をまとめて操作' }),
      h('div', { class: 'actions' }, kitBtn('温める（速さ ×1.2）', () => scale(1.2)), kitBtn('冷やす（速さ ×0.8）', () => scale(0.8)), kitBtn('速さをそろえる', same),
        kitBtn('いまの様子を「はじめ」にする', () => { lgSnapshot(r.s); kitToast(r.s, '「はじめから」で、いまの様子にもどるようにしました'); }),
        kitBtn('分子をすべて取り除く', () => { kitPush(r); const s = r.s; s.ps = []; s.U0 = 0; s.Q = 0; s.W = 0; s.selBig = null; lgInspector(r); }, 'btn small quiet'))));
  },
  panelBottom(panel, r) { kitIO(panel, r, '箱の様子'); },
  update(s, p, dt) { lgStep(s, p, dt); },
  draw(g, s, p, st, r) { lgDraw(g, s, p, st, r); },
  pointer: LG_POINTER,
  readouts(s, p) {
    const N = s.ps.length, T = lgTemp(s), V = lgVol(s), U = lgKE(s), A = lgAvg(s);
    const nA = s.ps.filter(q => q.k === 0).length, nB = s.ps.filter(q => q.k === 1).length;
    const out = [
      { label: '分子の数', sym: 'N', text: nA && nB ? `${N} 個（He ${nA}・Ar ${nB}）` : `${N} 個` },
      { label: '温度', sym: 'T', v: T, unit: 'K', sig: 3 },
      { label: '体積', sym: 'V', v: V, unit: 'nm³', sig: 3 },
      { label: '圧力', sym: 'p', v: s.Pm, unit: 'kPa', sig: 3 },
      { label: '圧力（平均）', v: A.p, unit: 'kPa', sig: 3 },
      { label: '温度（平均）', v: A.T, unit: 'K', sig: 3 },
      { label: '平均した時間', v: A.t, unit: 'ps', digits: 0 },
      { label: 'pV／NkT（平均）', v: N && Number.isFinite(A.p) ? A.p * 1e3 * A.V * 1e-27 / (N * KB * A.T) : NaN, sig: 3 },
      { label: '気体が受け取った熱', sym: 'Q', v: s.Q * LG_ZJ, unit: '×10⁻²¹ J', sig: 3 },
      { label: '気体がした仕事', sym: 'W', v: s.W * LG_ZJ, unit: '×10⁻²¹ J', sig: 3 },
      { label: '内部エネルギーの変化', sym: 'ΔU', v: (U - s.U0) * LG_ZJ, unit: '×10⁻²¹ J', sig: 3 },
    ];
    if (nA && nB) out.push({ label: 'He 1 個の運動エネルギー（平均）', v: A.eA, unit: '×10⁻²¹ J', sig: 3 }, { label: 'Ar 1 個の運動エネルギー（平均）', v: A.eB, unit: '×10⁻²¹ J', sig: 3 });
    const O = lgGet(s, s.sel);
    if (O && O.type === 'probe') out.push({ label: '温度計の温度', v: O.Tm, unit: 'K', sig: 3 }, { label: '温度計の円の中の分子（平均）', v: O.n, unit: '個', sig: 3 });
    if (O && O.type === 'piston') out.push({ label: 'ピストンの位置', v: O.pos, unit: 'nm', digits: 1 }, { label: 'ピストンの速さ', v: O.u * 1000, unit: 'm/s', sig: 3 });
    return out;
  },
  readNote: '熱力学第一法則 Q ＝ ΔU ＋ W が成り立ちます（重力が 0 のとき）。ΔU ＝ (3/2)NkΔT です。（平均）は最後に条件を変えてから（最大 200 ps）の平均で、記録表にはこの値が入ります。分子が大きさをもつため、pV／NkT は 1 より少し大きくなります。',
  series: [
    { key: 'T', label: '温度', sym: 'T', unit: 'K', color: 'q-heat', get: s => lgTemp(s) },
    { key: 'p', label: '圧力', sym: 'p', unit: 'kPa', get: s => s.Pm },
    { key: 'V', label: '体積', sym: 'V', unit: 'nm³', get: s => lgVol(s) },
    { key: 'N', label: '分子の数', sym: 'N', unit: '個', get: s => s.ps.length },
    { key: 'rA', label: '右側にあるヘリウム', sym: 'N_He', unit: '個', color: 'q-vel', get: s => lgRight(s, 0) },
    { key: 'rB', label: '右側にあるアルゴン', sym: 'N_Ar', unit: '個', color: 'q-heat', get: s => lgRight(s, 1) },
    { key: 'Q', label: '受け取った熱', sym: 'Q', unit: '×10⁻²¹ J', color: 'q-heat', get: s => s.Q * LG_ZJ },
    { key: 'W', label: '気体がした仕事', sym: 'W', unit: '×10⁻²¹ J', get: s => s.W * LG_ZJ },
    { key: 'dU', label: '内部エネルギーの変化', sym: 'ΔU', unit: '×10⁻²¹ J', get: s => (lgKE(s) - s.U0) * LG_ZJ },
    { key: 'bx', label: '大きな粒子の x', sym: 'x', unit: 'nm', get: s => { const q = s.ps.find(o => o.k === 2); return q ? q.x : NaN; } },
    { key: 'by', label: '大きな粒子の y', sym: 'y', unit: 'nm', get: s => { const q = s.ps.find(o => o.k === 2); return q ? q.y : NaN; } },
  ],
  columns: [
    { key: 'p', label: '圧力（平均）', sym: 'p', unit: 'kPa', get: s => lgAvg(s).p, sig: 3 },
    { key: 'V', label: '体積（平均）', sym: 'V', unit: 'nm³', get: s => lgAvg(s).V, sig: 3 },
    { key: 'T', label: '温度（平均）', sym: 'T', unit: 'K', get: s => lgAvg(s).T, sig: 3 },
    { key: 'pV', label: 'pV', unit: 'kPa·nm³', calc: r => r.p * r.V, sig: 3 },
    { key: 'iv', label: '1/V', sym: '1/V', unit: 'nm⁻³', calc: r => 1 / r.V, sig: 3 },
    { key: 't', label: '時間', sym: 't', unit: 'ps', get: s => s.t, sig: 4 },
    { key: 'rA', label: '右側の He', unit: '個', get: s => lgRight(s, 0), sig: 3 },
    { key: 'rB', label: '右側の Ar', unit: '個', get: s => lgRight(s, 1), sig: 3 },
  ],
});

