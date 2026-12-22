'use strict';
/* ============================================================
   ラボ（電気回路）
   格子の点を結ぶように部品を置く。導線・電流計・閉じたスイッチでつながった点は1つの節点にまとめ、
   修正節点解析（MNA）で各節点の電位を求める。コンデンサーとコイルは台形公式、
   ダイオード・LED・ツェナー・トランジスタ（エバース・モルのモデル）はニュートン法で解く。
   ============================================================ */
const LC_NX = 16, LC_NY = 9;
/* 盤面の大きさ（格子の数）。標準・広い・とても広い */
const LC_BOARDS = { s: [16, 9], m: [24, 13], l: [32, 18] };
const lcNX = s => (s && s.board ? s.board[0] : LC_NX), lcNY = s => (s && s.board ? s.board[1] : LC_NY);
const LC_VT = 0.02585;
const LC_LED = {
  red: { name: '赤', Vf: 1.85, col: '#ff3b30' }, yellow: { name: '黄', Vf: 2.0, col: '#ffcc00' },
  green: { name: '緑', Vf: 2.2, col: '#22c55e' }, blue: { name: '青', Vf: 2.9, col: '#3b82f6' }, white: { name: '白', Vf: 3.0, col: '#f1f5f9' },
};
const LC_TYPES = {
  wire: { name: '導線', short: '導線' },
  bat: { name: '電池（直流電源）', short: '電池', def: { E: 3, r: 0.1 } },
  ac: { name: '交流電源', short: '交流電源', def: { Vp: 6, f: 1, r: 0.1, wave: 'sin' } },
  solar: { name: '太陽電池', short: '太陽電池', def: { light: 100, cells: 6 } },
  sw: { name: 'スイッチ', short: 'スイッチ', def: { on: false } },
  push: { name: '押しボタンスイッチ', short: '押しボタン', def: {} },
  clk: { name: 'クロック（パルス電源）', short: 'クロック', def: { V: 5, f: 1, duty: 50 } },
  res: { name: '抵抗器', short: '抵抗器', def: { R: 100 } },
  bulb: { name: '豆電球', short: '豆電球', def: { R: 10, Pr: 0.5 } },
  led: { name: '発光ダイオード（LED）', short: 'LED', def: { color: 'red' } },
  diode: { name: 'ダイオード', short: 'ダイオード', def: {} },
  zener: { name: 'ツェナーダイオード', short: 'ツェナー', def: { Vz: 5.1 } },
  cap: { name: 'コンデンサー', short: 'コンデンサー', def: { C: 1000, v0: 0 } },
  coil: { name: 'コイル', short: 'コイル', def: { L: 1000, rL: 1 } },
  motor: { name: 'モーター', short: 'モーター', def: { R: 4, k: 0.05 } },
  fuse: { name: 'ヒューズ', short: 'ヒューズ', def: { Imax: 0.5 } },
  npn: { name: 'トランジスタ（NPN 形）', short: 'トランジスタ', def: { beta: 100, flip: false } },
  buzzer: { name: '電子ブザー', short: 'ブザー', def: { R: 200 } },
  xfmr: { name: '変圧器', short: '変圧器', def: { N1: 100, N2: 200, L1: 2, R1: 0.5, R2: 0.5 } },
  am: { name: '電流計', short: '電流計', def: {} },
  vm: { name: '電圧計', short: '電圧計', def: {} },
  galv: { name: '検流計', short: '検流計', def: { fs: 1 } },
  osc: { name: 'オシロスコープ', short: 'オシロ', def: { tw: 2, vdiv: 0 } },
  pot: { name: '可変抵抗器（すべり抵抗器）', short: '可変抵抗', def: { R: 1000, pos: 50, rot: 0, flip: false } },
  sw2: { name: '切りかえスイッチ', short: '切りかえ', def: { up: true, rot: 0 } },
  isrc: { name: '定電流源', short: '定電流源', def: { I: 10 } },
  opamp: { name: 'オペアンプ（演算増幅器）', short: 'オペアンプ', def: { Vs: 15, flip: false, rot: 0 } },
  gate: { name: '論理ゲート（論理回路）', short: '論理ゲート', def: { fn: 'AND', rot: 0 } },
  gnd: { name: 'アース（接地）', short: 'アース', def: {} },
};
const LC_WIRELIKE = t => t === 'wire' || t === 'am' || t === 'galv';
const LC_NODEPART = t => t === 'npn' || t === 'xfmr' || LC_MULTI.includes(t);
const LC_ICON = {
  select: '<path d="M5 3l11 6.5-4.8 1.4L9 16z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>',
  del: '<path d="M5 6h10M8 6V4h4v2M6.5 6l.8 10h5.4l.8-10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  wire: '<path d="M3 15V6h8v8h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="3" cy="15" r="1.8" fill="currentColor"/><circle cx="17" cy="14" r="1.8" fill="currentColor"/>',
  push: '<path d="M1 14h4M15 14h4" stroke="currentColor" stroke-width="1.8"/><circle cx="5" cy="14" r="1.6" fill="currentColor"/><circle cx="15" cy="14" r="1.6" fill="currentColor"/><path d="M4 10h12M10 10V4M7 4h6" stroke="currentColor" stroke-width="1.8"/>',
  clk: '<circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5 13h2.5V7H10v6h2.5V7H15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  cross: '<path d="M10 2v16" stroke="currentColor" stroke-width="2"/><path d="M2 11h4.5a3.5 3.5 0 0 1 7 0H18" fill="none" stroke="currentColor" stroke-width="2"/>',
  bat: '<path d="M2 10h6M12 10h6M8 4v12M12 7v6" stroke="currentColor" stroke-width="1.8"/><path d="M12 7v6" stroke="currentColor" stroke-width="3.5"/>',
  ac: '<circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5.5 10c1.2-3.5 3.3-3.5 4.5 0s3.3 3.5 4.5 0" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  sw: '<path d="M2 13h4M14 13h4" stroke="currentColor" stroke-width="1.8"/><circle cx="6" cy="13" r="1.6" fill="currentColor"/><circle cx="14" cy="13" r="1.6" fill="currentColor"/><path d="M6 13l8-6" stroke="currentColor" stroke-width="1.8"/>',
  res: '<path d="M1 10h4M15 10h4" stroke="currentColor" stroke-width="1.8"/><rect x="5" y="6.5" width="10" height="7" rx="1" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  bulb: '<circle cx="10" cy="10" r="6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6 6l8 8M14 6l-8 8" stroke="currentColor" stroke-width="1.5"/>',
  led: '<path d="M2 11h4M14 11h4" stroke="currentColor" stroke-width="1.8"/><path d="M6 6.5v9l7-4.5z" fill="currentColor"/><path d="M13 6.5v9" stroke="currentColor" stroke-width="2"/><path d="M11 4l3-3M14 5l3-3" stroke="currentColor" stroke-width="1.3"/>',
  diode: '<path d="M2 10h4M14 10h4" stroke="currentColor" stroke-width="1.8"/><path d="M6 5.5v9l7-4.5z" fill="currentColor"/><path d="M13 5.5v9" stroke="currentColor" stroke-width="2"/>',
  zener: '<path d="M2 10h4M14 10h4" stroke="currentColor" stroke-width="1.8"/><path d="M6 5.5v9l7-4.5z" fill="currentColor"/><path d="M11 4.5l2 1v9l2 1" fill="none" stroke="currentColor" stroke-width="2"/>',
  cap: '<path d="M2 10h6M12 10h6M8 4v12M12 4v12" stroke="currentColor" stroke-width="1.9"/>',
  coil: '<path d="M1 12h2c0-5 4-5 4 0 0-5 4-5 4 0 0-5 4-5 4 0h4" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  motor: '<circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6.5 13.5V6.5l3.5 5 3.5-5v7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  fuse: '<path d="M1 10h4M15 10h4" stroke="currentColor" stroke-width="1.8"/><rect x="5" y="7" width="10" height="6" rx="1" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M5 10h10" stroke="currentColor" stroke-width="1.2"/>',
  npn: '<circle cx="11" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M2 10h6M8 5.5v9M8 8l6-5M8 12l6 5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M14 17l-3.2-.4 1.6-2z" fill="currentColor"/>',
  am: '<circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="1.6"/><text x="10" y="14" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">A</text>',
  vm: '<circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="1.6"/><text x="10" y="14" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">V</text>',
  galv: '<circle cx="10" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10 15.5L13.5 6.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M6 8.5l1 1M10 6v1.4M14 8.5l-1 1" stroke="currentColor" stroke-width="1.2"/>',
  pot: '<path d="M1 12h3M16 12h3" stroke="currentColor" stroke-width="1.8"/><rect x="4" y="9.5" width="12" height="5" rx="1" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10 3v3.5h3V8" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M13 9l-1.6-2.4h3.2z" fill="currentColor"/>',
  sw2: '<path d="M1 10h4M13 5h6M13 15h6" stroke="currentColor" stroke-width="1.8"/><path d="M5 10l8-5" stroke="currentColor" stroke-width="2"/><circle cx="5" cy="10" r="1.6" fill="currentColor"/><circle cx="13" cy="15" r="1.6" fill="none" stroke="currentColor" stroke-width="1.2"/>',
  isrc: '<path d="M1 10h3M16 10h3" stroke="currentColor" stroke-width="1.8"/><circle cx="10" cy="10" r="6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6.5 10h6M10.5 7.5l2.5 2.5-2.5 2.5" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  opamp: '<path d="M4 3v14l12-7z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M0 6.5h4M0 13.5h4M16 10h4" stroke="currentColor" stroke-width="1.6"/><path d="M5.6 6.5h2.4M5.6 13.5h2.4M6.8 12.3v2.4" stroke="currentColor" stroke-width="1.2"/>',
  gate: '<path d="M4 4h5a6 6 0 0 1 0 12H4z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M0 7h4M0 13h4M15 10h5" stroke="currentColor" stroke-width="1.6"/>',
  gnd: '<path d="M10 2v8M4 10h12M6.5 13h7M9 16h2" stroke="currentColor" stroke-width="1.8"/>',
  osc: '<rect x="2.5" y="3.5" width="15" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4.5 9.5c1.5-4 3-4 4.5 0s3 4 4.5 0" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M7 17.5h6" stroke="currentColor" stroke-width="1.6"/>',
  solar: '<rect x="2.5" y="6" width="13" height="10" rx="1" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M2.5 11h13M7 6v10M11.5 6v10" stroke="currentColor" stroke-width="1"/><circle cx="16.5" cy="3.5" r="2.2" fill="currentColor"/>',
  buzzer: '<path d="M1.5 14h4M14.5 14h4" stroke="currentColor" stroke-width="1.8"/><path d="M5.5 16v-5a4.5 4.5 0 0 1 9 0v5z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M15.5 3.5c1.4 1 1.4 3 0 4M17.5 2c2.4 2 2.4 5 0 7" fill="none" stroke="currentColor" stroke-width="1.2"/>',
  xfmr: '<path d="M6 2.5c-3 0-3 2.5 0 2.5-3 0-3 2.5 0 2.5-3 0-3 2.5 0 2.5-3 0-3 2.5 0 2.5-3 0-3 2.5 0 2.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M9 2.5v15M11 2.5v15" stroke="currentColor" stroke-width="1.4"/><path d="M14 2.5c3 0 3 2.5 0 2.5 3 0 3 2.5 0 2.5 3 0 3 2.5 0 2.5 3 0 3 2.5 0 2.5 3 0 3 2.5 0 2.5" fill="none" stroke="currentColor" stroke-width="1.5"/>',
};
const LC_TOOLS = [
  ['道具', [['select', '選ぶ・動かす'], ['del', '取り除く'], ['wire', '導線'], ['cross', '交差（つながない）']]],
  ['電源とスイッチ', [['bat', '電池'], ['ac', '交流電源'], ['clk', 'クロック'], ['solar', '太陽電池'], ['isrc', '定電流源'], ['gnd', 'アース'], ['sw', 'スイッチ'], ['push', '押しボタン'], ['sw2', '切りかえ']]],
  ['部品', [['res', '抵抗器'], ['pot', '可変抵抗'], ['bulb', '豆電球'], ['cap', 'コンデンサー'], ['coil', 'コイル'], ['motor', 'モーター'], ['fuse', 'ヒューズ'], ['buzzer', 'ブザー'], ['xfmr', '変圧器']]],
  ['半導体', [['led', 'LED'], ['diode', 'ダイオード'], ['zener', 'ツェナー'], ['npn', 'トランジスタ'], ['opamp', 'オペアンプ'], ['gate', '論理ゲート']]],
  ['測る', [['am', '電流計'], ['vm', '電圧計'], ['galv', '検流計'], ['osc', 'オシロスコープ']]],
];
const LC_HINT = {
  select: '部品をクリックで選ぶ（スイッチは入・切）。ドラッグで動かせます',
  del: '取り除く部品をクリック',
  wire: '格子の点から点へドラッグして導線を引く（ほかの導線をまっすぐ横切ると、つながらない「交差」になります）',
  cross: '上下左右から導線が来ている点をクリック：「交差（つながない）」と「つながる点（●）」を切りかえ',
  npn: 'トランジスタの中心にしたい点をクリック（左がベース、上がコレクタ、下がエミッタ）',
  xfmr: '変圧器の中心にしたい点をクリック（左の上下 2 点が 1 次コイル、右の上下 2 点が 2 次コイル）',
  pot: '可変抵抗器の中心にしたい点をクリック（左右が抵抗の両はし、上がすべる接点）',
  sw2: '切りかえスイッチの中心にしたい点をクリック（左が共通の端子、右上と右下を切りかえる）',
  opamp: 'オペアンプの中心にしたい点をクリック（左上が −、左下が ＋ の入力、右が出力）',
  gate: '論理ゲートの中心にしたい点をクリック（左が入力、右が出力。種類は右の欄で選ぶ）',
  gnd: 'アースにしたい点をクリック（電位 0 V の基準になります）',
};

/* ===== 中心の点で置く部品：可変抵抗・切りかえスイッチ・オペアンプ・論理ゲート・アース =====
   どれも 90° ずつ回せる（rot）。端子は中心から格子 1 つ分はなれた点。 */
const LC_MULTI = ['pot', 'sw2', 'opamp', 'gate', 'gnd'];
const LC_GATES = { NOT: 1, AND: 2, OR: 2, NAND: 2, NOR: 2, XOR: 2 };
const LC_GATE_NAME = { NOT: 'NOT（否定）', AND: 'AND（論理積）', OR: 'OR（論理和）', NAND: 'NAND', NOR: 'NOR', XOR: 'XOR（排他的論理和）' };
const lcRotN = P => (((P.rot || 0) % 4) + 4) % 4;
function lcRotOff(P, di, dj) { for (let k = 0; k < lcRotN(P); k++) [di, dj] = [-dj, di]; return [P.a[0] + di, P.a[1] + dj]; }
function lcMultiTerms(P) {
  switch (P.type) {
    case 'pot': return { A: lcRotOff(P, -1, 0), B: lcRotOff(P, 1, 0), W: lcRotOff(P, 0, P.flip ? 1 : -1) };
    case 'sw2': return { C: lcRotOff(P, -1, 0), T1: lcRotOff(P, 1, -1), T2: lcRotOff(P, 1, 1) };
    case 'opamp': return { N: lcRotOff(P, -1, P.flip ? 1 : -1), Pp: lcRotOff(P, -1, P.flip ? -1 : 1), O: lcRotOff(P, 1, 0) };
    case 'gate': return (LC_GATES[P.fn] || 2) === 1 ? { I1: lcRotOff(P, -1, 0), O: lcRotOff(P, 1, 0) } : { I1: lcRotOff(P, -1, -1), I2: lcRotOff(P, -1, 1), O: lcRotOff(P, 1, 0) };
    case 'gnd': return { G: [P.a[0], P.a[1]] };
  }
  return null;
}
/* 論理ゲートの出力（0〜1）。入力はしきい値（電源電圧の半分）のまわりでなめらかに 0 → 1 */
function lcGateOut(fn, a, b) {
  switch (fn) {
    case 'NOT': return 1 - a;
    case 'AND': return a * b;
    case 'OR': return a + b - a * b;
    case 'NAND': return 1 - a * b;
    case 'NOR': return 1 - (a + b - a * b);
    case 'XOR': return a + b - 2 * a * b;
  }
  return 0;
}
const LC_VH = 5;
const LC_GATE_TAU = 0.005;   // ゲートの遅れの時定数（s）
const LC_LW = 0.25;   // 入力が 0 から 1 に切りかわる電圧のはば（しきい値 2.5 V のまわり）
/* ゲートの出力 f と、入力の電位による変化の割合 d */
function lcGateLin(P, V, t) {
  const dl = v => { const x = (v - LC_VH / 2) / LC_LW; if (Math.abs(x) > 25) return 0; const q = 1 / (1 + Math.exp(-x)); return q * (1 - q) / LC_LW; };
  const va = V[t.I1] || 0, vb = t.I2 !== undefined ? V[t.I2] || 0 : 0, xa = lcLogic(va), xb = t.I2 !== undefined ? lcLogic(vb) : 0;
  const f = lcGateOut(P.fn, xa, xb);
  const pa = { NOT: -1, AND: xb, OR: 1 - xb, NAND: -xb, NOR: -(1 - xb), XOR: 1 - 2 * xb }[P.fn] ?? 0;
  const pb = { AND: xa, OR: 1 - xa, NAND: -xa, NOR: -(1 - xa), XOR: 1 - 2 * xa }[P.fn] ?? 0;
  const d = [['I1', pa * dl(va)]]; if (t.I2 !== undefined) d.push(['I2', pb * dl(vb)]);
  return { f, d };
}   // 論理回路の電源電圧（高い ＝ 5 V、低い ＝ 0 V）
const lcLogic = v => { const x = (v - LC_VH / 2) / LC_LW; return x > 25 ? 1 : x < -25 ? 0 : 1 / (1 + Math.exp(-x)); };   // しきい値から十分はなれていれば、ちょうど 0 か 1
/* オペアンプ：出力 ＝ Vs·tanh(A(V₊ − V₋)/Vs)（A ＝ 10⁵、出力抵抗 1 Ω、±Vs で飽和） */
const LC_OPA = { A: 1e5, Ro: 1 };
function lcOpF(P, d) { const Vs = Math.max(0.5, P.Vs || 15), x = LC_OPA.A * d / Vs, th = Math.tanh(clamp(x, -40, 40)); return [Vs * th, LC_OPA.A * (1 - th * th)]; }
/* 部品の端子の電位 */
function lcTV(s, P, name) { const T = s.topo; if (!T || !s.V) return 0; const q = lcTerms(P)[name]; const k = q && T.nodeOf.get(lcKey(...q)); return k === undefined ? 0 : s.V[k] || 0; }
/* 回路の行列に、ab の間の I_ab ＝ G (V_a − V_b) ＋ I0 を入れる */
function lcStampG(A, rhs, a, b, G, I0) { A[a][a] += G; A[b][b] += G; A[a][b] -= G; A[b][a] -= G; rhs[a] -= I0; rhs[b] += I0; }
/* 可変抵抗の 2 つの部分の抵抗（A–W と W–B） */
function lcPotR(P) { const R = Math.max(1, P.R), u = clamp((P.pos ?? 50) / 100, 0, 1); return [R * u + 0.01, R * (1 - u) + 0.01]; }
function lcMultiStamp(e, A, rhs, V, dt) {
  const P = e.P, st = P.st, t = e.t;
  if (P.type === 'pot') { const [R1, R2] = lcPotR(P); lcStampG(A, rhs, t.A, t.W, 1 / R1, 0); lcStampG(A, rhs, t.W, t.B, 1 / R2, 0); return; }
  if (P.type === 'opamp') {
    /* 出力の点から部品へ出ていく電流 (V_O − f(d)) / Ro を、d ＝ V₊ − V₋ のまわりで直線にして入れる（電源の帰り道は基準の点） */
    const d0 = (V[t.Pp] || 0) - (V[t.N] || 0), [f0, df] = lcOpF(P, d0), Go = 1 / LC_OPA.Ro, o = t.O;
    A[o][o] += Go; A[o][t.Pp] -= Go * df; A[o][t.N] += Go * df;
    rhs[o] += Go * (f0 - df * d0);
    return;
  }
  if (P.type === 'gate') {
    /* 出力の状態 y（0〜1）は、入力で決まる値 f に時定数 τ でおくれて追いつく（ゲートの遅れ）：
       y' ＝ (y_前 ＋ a f)/(1 ＋ a)、a ＝ Δt/τ。これを入力の電位のまわりで直線にして入れる（毎回の反復で解き直す） */
    const Go = 1 / 10, o = t.O, a = dt / LC_GATE_TAU;
    if (st.y === undefined) st.y = 1e-3 * ((parseInt(String(P.id).slice(1)) || 0) % 7);
    const g = lcGateLin(P, V, t), k = a / (1 + a), y0 = (st.y + a * g.f) / (1 + a);
    A[o][o] += Go; let c0 = y0;
    for (const [nm, d] of g.d) { A[o][t[nm]] -= Go * LC_VH * k * d; c0 -= k * d * (V[t[nm]] || 0); }
    rhs[o] += Go * LC_VH * c0;
    for (const nm of ['I1', 'I2']) if (t[nm] !== undefined) A[t[nm]][t[nm]] += 1e-6;   // 入力：1 MΩ で基準の点へ
  }
}
/* 解いたあと：端子から部品に入る電流（電流の点と、導線の電流のため）と、状態を進める */
function lcMultiAfter(e, V, dt) {
  const P = e.P, st = P.st, t = e.t, tc = {};
  if (P.type === 'pot') {
    const [R1, R2] = lcPotR(P), i1 = ((V[t.A] || 0) - (V[t.W] || 0)) / R1, i2 = ((V[t.W] || 0) - (V[t.B] || 0)) / R2;
    tc.A = i1; tc.W = i2 - i1; tc.B = -i2; st.i1 = i1; st.i2 = i2;
  } else if (P.type === 'opamp') {
    const d = (V[t.Pp] || 0) - (V[t.N] || 0), f = lcOpF(P, d)[0];
    tc.O = ((V[t.O] || 0) - f) / LC_OPA.Ro; tc.N = 0; tc.Pp = 0; st.vd = d;
  } else if (P.type === 'gate') {
    const yy = (st.y + (dt / LC_GATE_TAU) * lcGateLin(P, V, t).f) / (1 + dt / LC_GATE_TAU);
    tc.O = ((V[t.O] || 0) - LC_VH * yy) * 0.1;
    tc.I1 = (V[t.I1] || 0) * 1e-6; if (t.I2 !== undefined) tc.I2 = (V[t.I2] || 0) * 1e-6;
    /* はじめの値をゲートごとにごくわずかにずらしておくと、フリップフロップや発振回路が、
       実物と同じようにどちらかの状態に落ち着いたり、順に切りかわったりする */
    const a = dt / LC_GATE_TAU;
    if (st.y === undefined) st.y = 1e-3 * ((parseInt(String(P.id).slice(1)) || 0) % 7);
    st.y = (st.y + a * lcGateLin(P, V, t).f) / (1 + a);
  }
  st.tc = tc;
}

/* ----- 例題（格子の座標で書く） ----- */
function lcPath(pts) { const out = []; for (let k = 1; k < pts.length; k++) { let [i, j] = pts[k - 1]; const [i2, j2] = pts[k]; while (i !== i2 || j !== j2) { const ni = i + Math.sign(i2 - i), nj = i === i2 ? j + Math.sign(j2 - j) : j; out.push(['wire', [i, j], [ni, nj]]); i = ni; j = nj; } } return out; }
const LC_PRESETS = {
  opamp: {
    name: 'オペアンプの増幅回路（非反転増幅）',
    note: '可変抵抗器で 0〜3 V の電圧をつくり、オペアンプの ＋ 入力に入れています。出力から − 入力へ R₂ ＝ 2 kΩ でもどし（負帰還）、− 入力は R₁ ＝ 1 kΩ でアースにつないでいるので、増幅率は 1 ＋ R₂／R₁ ＝ 3 倍です。つまみを動かして、入力と出力（電圧計）を比べましょう。出力が ±15 V をこえないことも確かめられます。',
    sel: 'opamp',
    parts: () => [
      ['bat', [1, 8], [1, 2], { E: 3 }], ['gnd', [1, 8], [1, 8]], ...lcPath([[1, 2], [2, 2]]),
      ['pot', [3, 2], [3, 2], { R: 10000, pos: 50, flip: true }], ...lcPath([[4, 2], [5, 2]]), ['gnd', [5, 2], [5, 2]],
      ...lcPath([[3, 3], [3, 6], [8, 6]]),
      ['opamp', [9, 5], [9, 5], { Vs: 15 }],
      ...lcPath([[8, 4], [8, 3]]), ['res', [8, 3], [6, 3], { R: 1000 }], ['gnd', [6, 3], [6, 3]],
      ['res', [8, 3], [11, 3], { R: 2000 }], ...lcPath([[11, 3], [11, 5]]), ...lcPath([[10, 5], [11, 5]]),
      ...lcPath([[11, 5], [13, 5]]), ['vm', [13, 5], [13, 8]], ['gnd', [13, 8], [13, 8]],
      ['vm', [4, 6], [4, 8]], ['gnd', [4, 8], [4, 8]],
    ],
  },
  logic: {
    name: '論理ゲート（AND・OR・NOT など）',
    note: '2 つのスイッチで、論理ゲートの入力 A・B を 5 V（1）か 0 V（0）にします。スイッチを切ったとき入力が 0 V になるように、10 kΩ の抵抗でアースにつないでいます（プルダウン抵抗）。ゲートを選んで種類を AND・OR・NAND・NOR・XOR に変え、スイッチの組み合わせと LED の点灯の関係（真理値表）を調べましょう。',
    sel: 'gate',
    parts: () => [
      ['bat', [1, 8], [1, 1], { E: 5 }], ['gnd', [1, 8], [1, 8]], ...lcPath([[1, 1], [2, 1]]),
      ['sw', [2, 1], [4, 1], { on: true }], ...lcPath([[4, 1], [8, 1], [8, 3]]), ['res', [6, 1], [6, 3], { R: 10000 }], ['gnd', [6, 3], [6, 3]],
      ...lcPath([[2, 1], [2, 6]]), ['sw', [2, 6], [4, 6], { on: false }], ...lcPath([[4, 6], [8, 6], [8, 5]]), ['res', [6, 6], [6, 8], { R: 10000 }], ['gnd', [6, 8], [6, 8]],
      ['gate', [9, 4], [9, 4], { fn: 'AND' }],
      ['res', [10, 4], [12, 4], { R: 330 }], ['led', [12, 4], [12, 7], { color: 'red' }], ['gnd', [12, 7], [12, 7]],
    ],
  },
  lissajous: {
    name: 'リサージュ図形（オシロスコープの XY 表示）',
    note: '左の交流電源（1 Hz）の電圧をオシロスコープの CH1（横）に、右の交流電源（2 Hz）につないだ抵抗器の電圧を CH2（たて）に入れ、XY 表示にしています。周波数の比が 1：2 なので、8 の字の図形になります。右の電源の周波数を 1 Hz、3 Hz、1.5 Hz などに変えてみましょう。',
    sel: 'osc',
    parts: () => [
      ['ac', [2, 7], [2, 3], { Vp: 3, f: 1 }], ...lcPath([[2, 3], [5, 3]]), ['res', [5, 3], [5, 7], { R: 1000 }], ...lcPath([[5, 7], [2, 7]]),
      ...lcPath([[5, 3], [7, 3]]), ['osc', [7, 3], [7, 7], { tw: 1, mode: 'xy', ch2: 'tag:R2' }], ...lcPath([[7, 7], [5, 7]]),
      ['ac', [11, 7], [11, 3], { Vp: 3, f: 2 }], ...lcPath([[11, 3], [14, 3]]), ['res', [14, 3], [14, 7], { R: 1000, tag: 'R2' }], ...lcPath([[14, 7], [11, 7]]),
    ],
  },
  phase: {
    name: 'コンデンサーの電圧と電流の位相',
    note: '交流電源（5 Hz）に抵抗器とコンデンサーを直列につなぎ、オシロスコープの CH1（緑）でコンデンサーの電圧を、CH2（黄）でコンデンサーを流れる電流を見ています。電流の山が、電圧の山より 1/4 周期早く来ます（位相が π/2 進む）。コンデンサーをコイルに置きかえると、どうなるでしょうか。',
    sel: 'osc',
    parts: () => [
      ['ac', [2, 7], [2, 3], { Vp: 3, f: 5 }], ...lcPath([[2, 3], [3, 3]]), ['res', [3, 3], [6, 3], { R: 47 }], ...lcPath([[6, 3], [8, 3]]),
      ['cap', [8, 3], [8, 7], { C: 470, tag: 'C' }], ...lcPath([[8, 7], [2, 7]]),
      ...lcPath([[8, 3], [10, 3]]), ['osc', [10, 3], [10, 7], { tw: 0.4, ch2: 'tag:C', ch2q: 'i' }], ...lcPath([[10, 7], [8, 7]]),
    ],
  },
  led: {
    name: 'LED を光らせる（電流を制限する抵抗）',
    note: 'LED は電流を一方向にしか通さず、流しすぎるとこわれます。抵抗器を選んで抵抗値を小さくしていくと、電流が増えて明るくなり、やがて LED がこわれます。LED の向きを反対にすると光りません。',
    sel: 'res',
    parts: () => [
      ['bat', [3, 6], [3, 3], { E: 3 }], ...lcPath([[3, 3], [5, 3]]), ['sw', [5, 3], [7, 3], { on: true }], ['res', [7, 3], [10, 3], { R: 100 }], ...lcPath([[10, 3], [12, 3]]),
      ['led', [12, 3], [12, 6], { color: 'red' }], ...lcPath([[12, 6], [9, 6]]), ['am', [9, 6], [7, 6]], ...lcPath([[7, 6], [3, 6]]),
    ],
  },
  bulbs: {
    name: '豆電球の直列と並列',
    note: '左は2個の豆電球を直列に、右は2個を並列につないでいます（電池はどちらも 3 V）。電流計の読みと明るさを比べましょう。右のスイッチを切ると、もう一方の豆電球はどうなるでしょうか。',
    sel: null,
    parts: () => [
      ['bat', [1, 7], [1, 2], { E: 3 }], ...lcPath([[1, 2], [2, 2]]), ['bulb', [2, 2], [4, 2]], ['bulb', [4, 2], [6, 2]], ...lcPath([[6, 2], [7, 2], [7, 7], [5, 7]]), ['am', [5, 7], [3, 7]], ...lcPath([[3, 7], [1, 7]]),
      ['bat', [9, 7], [9, 2], { E: 3 }], ...lcPath([[9, 2], [15, 2]]),
      ...lcPath([[12, 2], [12, 3]]), ['bulb', [12, 3], [12, 5]], ...lcPath([[12, 5], [12, 7]]),
      ...lcPath([[15, 2], [15, 3]]), ['bulb', [15, 3], [15, 5]], ['sw', [15, 5], [15, 7], { on: true }],
      ...lcPath([[15, 7], [11, 7]]), ['am', [11, 7], [9, 7]],
    ],
  },
  rc: {
    name: 'コンデンサーの充電と放電',
    note: '左のスイッチを入れると、抵抗器を通してコンデンサーが充電されます（時定数 RC ＝ 1 秒）。充電したら左を切って右のスイッチを入れると、LED を光らせながら放電します。コンデンサーを選ぶと、電圧の変化がグラフに出ます。',
    sel: 'cap',
    parts: () => [
      ['bat', [2, 7], [2, 2], { E: 6 }], ...lcPath([[2, 2], [3, 2]]), ['sw', [3, 2], [5, 2], { on: false }], ['res', [5, 2], [8, 2], { R: 1000 }], ...lcPath([[8, 2], [9, 2]]),
      ['cap', [9, 2], [9, 7], { C: 1000 }], ...lcPath([[2, 7], [9, 7]]),
      ...lcPath([[9, 2], [10, 2]]), ['sw', [10, 2], [12, 2], { on: false }], ['res', [12, 2], [14, 2], { R: 220 }], ['led', [14, 2], [14, 7], { color: 'green' }], ...lcPath([[14, 7], [9, 7]]),
    ],
  },
  lc: {
    name: '電気振動（コンデンサーとコイル）',
    note: '充電してあるコンデンサー（5 V）をスイッチでコイルにつなぐと、電流の向きが周期的に変わる電気振動が起こります。コイルを選んで電流のグラフを見ましょう。周期は 2π√(LC) です。',
    sel: 'coil',
    parts: () => [
      ['cap', [5, 7], [5, 2], { C: 10000, v0: 5 }], ...lcPath([[5, 2], [7, 2]]), ['sw', [7, 2], [9, 2], { on: false }], ...lcPath([[9, 2], [11, 2]]),
      ['coil', [11, 2], [11, 7], { L: 1000, rL: 0.5 }], ...lcPath([[11, 7], [9, 7]]), ['am', [9, 7], [7, 7]], ...lcPath([[7, 7], [5, 7]]),
    ],
  },
  half: {
    name: '半波整流と平滑',
    note: '交流電源（1 Hz）とダイオード1個で、負荷の豆電球には一方向の電流だけが流れます。スイッチでコンデンサーをつなぐと、出力の電圧がなめらかになります。豆電球を選ぶと電圧のグラフが出ます。',
    sel: 'bulb',
    parts: () => [
      ['ac', [2, 7], [2, 2], { Vp: 6, f: 1 }], ...lcPath([[2, 2], [4, 2]]), ['diode', [4, 2], [7, 2]], ...lcPath([[7, 2], [12, 2]]),
      ['bulb', [12, 2], [12, 7], { R: 20 }], ...lcPath([[12, 7], [2, 7]]),
      ['sw', [9, 2], [9, 4], { on: false }], ['cap', [9, 4], [9, 7], { C: 22000 }],
    ],
  },
  bridge: {
    name: 'ブリッジ整流（ダイオード4個）',
    note: '4個のダイオードを組み合わせると、交流のどちらの向きのときも、負荷には同じ向きに電流が流れます（全波整流）。光っているダイオードを確かめましょう。',
    sel: 'bulb',
    parts: () => [
      ['diode', [5, 7], [5, 5]], ['diode', [5, 5], [5, 3]], ['diode', [10, 7], [10, 5]], ['diode', [10, 5], [10, 3]],
      ...lcPath([[5, 3], [10, 3], [13, 3]]), ...lcPath([[5, 7], [10, 7], [13, 7]]), ['bulb', [13, 3], [13, 7], { R: 20 }],
      ...lcPath([[5, 5], [6, 5]]), ['ac', [6, 5], [9, 5], { Vp: 6, f: 0.5 }], ...lcPath([[9, 5], [10, 5]]),
    ],
  },
  zener: {
    name: 'ツェナーダイオードで電圧を一定にする',
    note: 'ツェナーダイオードは逆向きに一定の電圧（5.1 V）がかかると電流を通します。電池を選んで電圧を 6〜12 V で変えても、電圧計の読みはほぼ 5.1 V のままです。',
    sel: 'bat',
    parts: () => [
      ['bat', [2, 7], [2, 2], { E: 9 }], ...lcPath([[2, 2], [4, 2]]), ['res', [4, 2], [7, 2], { R: 220 }], ...lcPath([[7, 2], [11, 2]]),
      ['zener', [7, 7], [7, 2], { Vz: 5.1 }], ['res', [11, 2], [11, 7], { R: 1000 }], ...lcPath([[11, 7], [2, 7]]),
      ...lcPath([[11, 2], [14, 2]]), ['vm', [14, 2], [14, 7]], ...lcPath([[14, 7], [11, 7]]),
    ],
  },
  tr: {
    name: 'トランジスタで大きな電流を操る',
    note: 'スイッチを入れると、ベースに小さな電流（左下の電流計）が流れ、コレクタにはその約 100 倍の電流（上の電流計）が流れて LED が光ります。ベースの抵抗器の値を変えて、2つの電流の比を調べましょう。抵抗を小さくしすぎると、コレクタの電流はそれ以上増えなくなります（飽和）。',
    sel: 'npn',
    parts: () => [
      ['bat', [2, 8], [2, 1], { E: 6 }], ...lcPath([[2, 1], [8, 1]]), ['am', [8, 1], [10, 1]], ['res', [10, 1], [10, 3], { R: 220 }], ['led', [10, 3], [10, 5], { color: 'blue' }],
      ['npn', [10, 6], [10, 6]], ...lcPath([[10, 7], [10, 8], [2, 8]]),
      ...lcPath([[4, 1], [4, 2]]), ['sw', [4, 2], [4, 4], { on: false }], ...lcPath([[4, 4], [4, 6]]), ['res', [4, 6], [7, 6], { R: 100000 }], ['am', [7, 6], [8, 6]], ...lcPath([[8, 6], [9, 6]]),
    ],
  },
  flipflop: {
    name: 'フリップフロップ（記憶する回路）',
    note: '2 つのトランジスタが、たがいに相手のベースへ電流を送っています（まん中で導線が交差していますが、つながってはいません）。片方が ON だと、もう片方は必ず OFF になり、その状態を覚えています。左の押しボタンを押すと緑の LED が、右の押しボタンを押すと赤の LED が光り、指をはなしても光ったままになります（セット・リセット）。点にカーソルを合わせると電位が読めます。',
    sel: 'push', cross: [[7, 5]],
    parts: () => [
      ['bat', [1, 8], [1, 1], { E: 6 }], ...lcPath([[1, 1], [11, 1]]), ...lcPath([[1, 8], [11, 8]]),
      ['res', [5, 1], [5, 3], { R: 470 }], ['led', [5, 3], [5, 5], { color: 'red' }], ['npn', [5, 6], [5, 6], { flip: true }], ...lcPath([[5, 7], [5, 8]]),
      ['res', [11, 1], [11, 3], { R: 470 }], ['led', [11, 3], [11, 5], { color: 'green' }], ['npn', [11, 6], [11, 6]], ...lcPath([[11, 7], [11, 8]]),
      ...lcPath([[5, 5], [8, 5]]), ['res', [8, 5], [8, 7], { R: 10000 }], ...lcPath([[8, 7], [9, 7], [9, 6], [10, 6]]),
      ...lcPath([[11, 5], [10, 5], [10, 4]]), ['res', [10, 4], [8, 4], { R: 10500 }], ...lcPath([[8, 4], [7, 4], [7, 6], [6, 6]]),
      ['push', [6, 6], [6, 8]], ['push', [10, 6], [10, 8]],
    ],
  },
  clock: {
    name: 'クロック回路（非安定マルチバイブレータ）',
    note: 'フリップフロップの 2 本の抵抗をコンデンサーに変えると、2 つの LED がひとりでに交互に点滅し続けます。コンデンサーの充電で、ON のトランジスタが一定の時間ごとに入れかわるためです。片側が光っている時間はおよそ 0.69 × R × C（47 kΩ × 22 µF で約 0.7 秒）。抵抗器やコンデンサーを選んで値を変え、点滅の速さを調べましょう。盤面は「広い」にしています。',
    sel: 'cap', board: 'm', cross: [[12, 6], [14, 7]],
    parts: () => [
      ['bat', [2, 12], [2, 1], { E: 6 }], ...lcPath([[2, 1], [18, 1]]), ...lcPath([[2, 12], [18, 12]]),
      ['res', [8, 1], [8, 3], { R: 470 }], ['led', [8, 3], [8, 5], { color: 'red' }], ...lcPath([[8, 5], [8, 8]]), ['npn', [8, 9], [8, 9], { flip: true }], ...lcPath([[8, 10], [8, 12]]),
      ['res', [18, 1], [18, 3], { R: 470 }], ['led', [18, 3], [18, 5], { color: 'green' }], ...lcPath([[18, 5], [18, 8]]), ['npn', [18, 9], [18, 9]], ...lcPath([[18, 10], [18, 12]]),
      ['res', [12, 1], [12, 4], { R: 47000 }], ...lcPath([[12, 4], [12, 9], [9, 9]]),
      ['res', [14, 1], [14, 4], { R: 51000 }], ...lcPath([[14, 4], [14, 9], [17, 9]]),
      ...lcPath([[8, 6], [9, 6]]), ['cap', [9, 6], [11, 6], { C: 22 }], ...lcPath([[11, 6], [14, 6]]),
      ...lcPath([[18, 7], [17, 7]]), ['cap', [17, 7], [15, 7], { C: 22 }], ...lcPath([[15, 7], [12, 7]]),
    ],
  },
  clkled: {
    name: 'クロック（パルス電源）で LED を点滅させる',
    note: 'クロックは、0 V と 5 V を一定のリズムでくり返す電源です。周波数を上げると点滅が速くなり、やがて目では点滅がわからなくなります。デューティ比（高い時間の割合）を変えると、明るく見える時間の割合が変わります。下のオシロスコープで電圧の形を確かめましょう。',
    sel: 'clk',
    parts: () => [
      ['clk', [3, 7], [3, 2], { V: 5, f: 1, duty: 50 }], ...lcPath([[3, 2], [5, 2]]), ['res', [5, 2], [7, 2], { R: 220 }], ...lcPath([[7, 2], [9, 2]]),
      ['led', [9, 2], [9, 5], { color: 'yellow' }], ...lcPath([[9, 5], [9, 7], [3, 7]]),
      ...lcPath([[9, 2], [11, 2]]), ['osc', [11, 2], [11, 7], { tw: 4 }], ...lcPath([[11, 7], [9, 7]]),
    ],
  },
  motor: {
    name: 'モーターと逆起電力',
    note: 'スイッチを入れた直後は大きな電流が流れ、モーターが速く回るにつれて電流が小さくなります。回るコイルに生じる誘導起電力（逆起電力）が電池の電圧を打ち消すからです。モーターを選ぶと電流のグラフが出ます。',
    sel: 'motor',
    parts: () => [
      ['bat', [3, 7], [3, 2], { E: 3 }], ...lcPath([[3, 2], [5, 2]]), ['sw', [5, 2], [7, 2], { on: false }], ['am', [7, 2], [9, 2]], ...lcPath([[9, 2], [12, 2]]),
      ['motor', [12, 2], [12, 7]], ...lcPath([[12, 7], [3, 7]]),
    ],
  },
  kirchhoff: {
    name: 'キルヒホッフの法則（電池 2 個）',
    note: '電池 2 個と抵抗器 3 個の回路です。真ん中の接続点では、流れこむ電流の和と流れ出る電流の和が等しくなります（第 1 法則）。どの 1 周をたどっても、起電力の和と電圧降下の和が等しくなります（第 2 法則）。右の電池には逆向きに電流が流れこんでいることにも注目しましょう（動く点の向き）。',
    sel: null,
    parts: () => [
      ['bat', [2, 7], [2, 2], { E: 6 }], ...lcPath([[2, 2], [3, 2]]), ['am', [3, 2], [5, 2]], ['res', [5, 2], [8, 2], { R: 100 }],
      ['res', [8, 2], [11, 2], { R: 200 }], ['am', [11, 2], [13, 2]], ...lcPath([[13, 2], [14, 2]]), ['bat', [14, 7], [14, 2], { E: 3 }],
      ['res', [8, 2], [8, 5], { R: 300 }], ['am', [8, 5], [8, 7]], ...lcPath([[2, 7], [8, 7], [14, 7]]),
    ],
  },
  internal: {
    name: '電池の内部抵抗（端子電圧と電流）',
    note: '電池（起電力 1.5 V）には内部抵抗（1 Ω）があり、電流を流すと端子電圧が下がります。抵抗器（選んであります）の値を変えながら「いまの値を記録」を押し、記録表のグラフで電圧と電流の関係を見ましょう。直線の傾きが −r、縦軸との交点が起電力 E です（V ＝ E − rI）。',
    sel: 'res', table: { x: 'I', y: 'V', fit: 'lin' },
    parts: () => [
      ['bat', [3, 7], [3, 2], { E: 1.5, r: 1 }], ...lcPath([[3, 2], [5, 2]]), ['am', [5, 2], [7, 2]], ...lcPath([[7, 2], [11, 2]]),
      ['res', [11, 2], [11, 7], { R: 10 }], ...lcPath([[11, 7], [3, 7]]),
      ...lcPath([[3, 2], [1, 2]]), ['vm', [1, 2], [1, 7]], ...lcPath([[1, 7], [3, 7]]),
    ],
  },
  wheatstone: {
    name: 'ホイートストンブリッジ（抵抗を測る）',
    note: '検流計の針が 0 になるように、右上の抵抗器 R₃（選んであります）の値を変えましょう。針が 0 のとき R₁：R₂ ＝ R₃：Rₓ が成り立つので、わからない抵抗 Rₓ（右下）の値が求められます（R₁ ＝ 100 Ω、R₂ ＝ 200 Ω）。',
    sel: 'res',
    parts: () => [
      ['res', [12, 1], [12, 4], { R: 100 }],
      ['bat', [1, 8], [1, 1], { E: 3 }], ...lcPath([[1, 1], [4, 1], [12, 1]]), ...lcPath([[1, 8], [4, 8], [12, 8]]),
      ['res', [4, 1], [4, 4], { R: 100 }], ...lcPath([[4, 4], [4, 5]]), ['res', [4, 5], [4, 8], { R: 200 }],
      ...lcPath([[12, 4], [12, 5]]), ['res', [12, 5], [12, 8], { R: 300 }],
      ...lcPath([[4, 4], [6, 4]]), ['galv', [6, 4], [10, 4], { fs: 1 }], ...lcPath([[10, 4], [12, 4]]),
    ],
  },
  transformer: {
    name: '変圧器（巻数と電圧）',
    note: '交流電源（50 Hz、100 倍ゆっくり表示）を変圧器の 1 次コイルにつなぎ、2 次コイルに豆電球をつないでいます。変圧器を選ぶと、1 次・2 次の電圧の実効値が測定値に出ます。巻数の比を変えると、電圧の比 V₁：V₂ ＝ N₁：N₂ が成り立つことを確かめましょう。電池（直流）では 2 次コイルに電圧は生じません。',
    sel: 'xfmr', env: { tsc: 0.01 },
    parts: () => [
      ['xfmr', [8, 4], [8, 4], { N1: 100, N2: 200 }],
      ['ac', [2, 6], [2, 2], { Vp: 8.5, f: 50 }], ...lcPath([[2, 2], [7, 2], [7, 3]]), ...lcPath([[7, 5], [7, 6], [2, 6]]),
      ...lcPath([[4, 2], [4, 3]]), ['vm', [4, 3], [4, 5]], ...lcPath([[4, 5], [4, 6]]),
      ...lcPath([[9, 3], [9, 2], [13, 2]]), ['bulb', [13, 2], [13, 6], { R: 60, Pr: 1.5 }], ...lcPath([[13, 6], [9, 6], [9, 5]]),
      ...lcPath([[11, 2], [11, 3]]), ['vm', [11, 3], [11, 5]], ...lcPath([[11, 5], [11, 6]]),
    ],
  },
  square: {
    name: '方形波で RC 回路を見る（オシロスコープ）',
    note: '交流電源から方形波（5 V と −5 V が 1 秒ごとに入れかわる）を出し、抵抗器を通してコンデンサーを充電・放電させます。オシロスコープの画面で、コンデンサーの電圧がだんだん近づいていく曲線が見られます。時定数 RC（0.47 秒）を変えると、曲線の形が変わります。',
    sel: 'osc',
    parts: () => [
      ['ac', [2, 7], [2, 2], { Vp: 5, f: 0.5, wave: 'sq' }], ...lcPath([[2, 2], [4, 2]]), ['res', [4, 2], [7, 2], { R: 1000 }], ...lcPath([[7, 2], [9, 2]]),
      ['cap', [9, 2], [9, 7], { C: 470 }], ...lcPath([[9, 7], [2, 7]]),
      ...lcPath([[9, 2], [11, 2]]), ['osc', [11, 2], [11, 7], { tw: 4 }], ...lcPath([[11, 7], [9, 7]]),
    ],
  },
  rlc: {
    name: 'RLC 直列回路の共振',
    note: '抵抗・コイル・コンデンサーを直列につなぎ、交流電源の周波数（電源を選んであります）を変えます。共振周波数 f₀ ＝ 1／(2π√(LC)) ≒ 159 Hz で電流がいちばん大きくなります。周波数を変えては「いまの値を記録」を押し、記録表のグラフで周波数と電流の実効値の関係（共振曲線）を描きましょう（100 倍ゆっくり表示）。',
    sel: 'ac', env: { tsc: 0.01 }, table: { x: 'f', y: 'Irms', fit: 'none' },
    parts: () => [
      ['ac', [2, 7], [2, 2], { Vp: 5, f: 100 }], ...lcPath([[2, 2], [3, 2]]), ['am', [3, 2], [5, 2]], ['res', [5, 2], [8, 2], { R: 10 }], ['coil', [8, 2], [11, 2], { L: 100, rL: 0 }],
      ...lcPath([[11, 2], [13, 2]]), ['cap', [13, 2], [13, 7], { C: 10 }], ...lcPath([[13, 7], [2, 7]]),
    ],
  },
  solar: {
    name: '太陽電池の電圧と電流',
    note: '太陽電池（セル 6 枚を直列）に抵抗器をつなぎました。太陽電池を選ぶと光の強さを変えられます。抵抗器の値を変えて電圧と電流を記録すると、電圧がある値をこえたところで電流が急に減る、太陽電池特有の関係がわかります。電力（電圧 × 電流）がいちばん大きくなる抵抗も探しましょう。',
    sel: 'res', table: { x: 'V', y: 'I', fit: 'none' },
    parts: () => [
      ['solar', [3, 2], [3, 7], { light: 100, cells: 6 }], ...lcPath([[3, 2], [5, 2]]), ['am', [5, 2], [7, 2]], ...lcPath([[7, 2], [10, 2]]),
      ['res', [10, 2], [10, 7], { R: 20 }], ...lcPath([[10, 7], [3, 7]]),
      ...lcPath([[10, 2], [12, 2]]), ['vm', [12, 2], [12, 7]], ...lcPath([[12, 7], [10, 7]]),
    ],
  },
  buzzer: {
    name: 'ブザーを鳴らす（音が出ます）',
    note: 'スイッチを入れるとブザーに電流が流れて鳴ります（右の「音を出す」がオンのとき、実際に音が出ます。音量に注意）。いっしょに LED も光ります。ブザーに流れる電流が小さすぎると鳴りません。',
    sel: null, env: { sound: true }, sound: true,
    parts: () => [
      ['bat', [3, 7], [3, 2], { E: 3 }], ...lcPath([[3, 2], [4, 2]]), ['sw', [4, 2], [6, 2], { on: false }], ...lcPath([[6, 2], [12, 2]]),
      ['buzzer', [9, 2], [9, 7], { R: 200 }], ['res', [12, 2], [12, 4], { R: 100 }], ['led', [12, 4], [12, 7], { color: 'green' }], ...lcPath([[12, 7], [3, 7]]),
    ],
  },
  empty: { name: '何もない台', note: '', sel: null, parts: () => [] },
};

/* ----- 状態 ----- */
function lcWorld() { return { parts: [], cross: [], board: LC_BOARDS.s.slice(), nid: 1, sel: null, tool: 'select', hist: [], drag: null, hover: null, note: '', preset: null, topo: null, V: null, I: new Map(), Vnode: new Map(), wI: new Map(), ph: new Map(), toast: null, lastFrame: 0 }; }
function lcAdd(s, type, a, b, props) {
  const P = Object.assign({ id: 'p' + (s.nid++), type, a: [a[0], a[1]], b: [b[0], b[1]] }, JSON.parse(JSON.stringify((LC_TYPES[type] || {}).def || {})), props || {});
  lcResetPart(P);
  s.parts.push(P); s.topo = null; return P;
}
function lcResetPart(P) { P.st = { v: P.v0 || 0, i: 0, w: 0, ang: 0, over: 0, dead: false, vd: 0, vbe: 0, vbc: 0, i1: 0, i2: 0, v1: 0, v2: 0, vq: 0, iq: 0, v2q: 0, i2q: 0, ra: null, fl: 0, buf: [], gal: 0 }; if (P.type === 'fuse') P.blown = false; }
function lcLoadPreset(r, key, silent) {
  const s = r.s, pr = LC_PRESETS[key];
  if (!silent) lcPush(r);
  s.parts = []; s.nid = 1; s.topo = null; s.V = null; s.I = new Map(); s.wI = new Map(); s.ph = new Map();
  s.cross = (pr.cross || []).map(q => lcKey(...q));
  s.board = (LC_BOARDS[pr.board || 's'] || LC_BOARDS.s).slice();
  for (const [type, a, b, props] of pr.parts()) lcAdd(s, type, a, b, props);
  /* 例題の中の「ほかの部品を指す」値（オシロスコープの CH2：'tag:名前'）を、部品の id にする */
  for (const P of s.parts) if (typeof P.ch2 === 'string' && P.ch2.startsWith('tag:')) { const Q = s.parts.find(q => q.tag === P.ch2.slice(4)); if (Q) P.ch2 = Q.id; else delete P.ch2; }
  for (const P of s.parts) delete P.tag;
  s.note = pr.note; s.preset = key; s.t = 0;
  const sp = pr.sel && s.parts.find(q => q.type === pr.sel);
  s.sel = sp ? sp.id : null;
  const env = Object.assign({ tsc: 1, sound: false, board: pr.board || 's' }, pr.env || {});
  for (const [k, v] of Object.entries(env)) { if (r.setParamValue) r.setParamValue(k, v); else if (r.p) r.p[k] = v; }
  if (pr.sound) { const ac = audioCtx(); if (ac && ac.state === 'suspended') ac.resume(); }
  if (r.graphCfg) r.graphCfg.table = Object.assign({}, pr.table || { x: 'V', y: 'I', fit: 'none' });
  if (r.refreshSeries) { r.refreshSeries(); lcInspector(r); }
  if (!silent) lcToast(s, `例題「${pr.name}」を開きました`);
}
function lcToJSON(s) { return { v: 1, parts: s.parts.map(P => { const o = {}; for (const [k, v] of Object.entries(P)) if (k !== 'st' && k !== 'pressed') o[k] = v; if (P.ch2) { const i = s.parts.findIndex(q => q.id === P.ch2); if (i >= 0) o.ch2 = i; else delete o.ch2; } return o; }), cross: (s.cross || []).slice(), board: lcBoardKey(s) }; }
function lcBoardKey(s) { return Object.keys(LC_BOARDS).find(k => LC_BOARDS[k][0] === lcNX(s) && LC_BOARDS[k][1] === lcNY(s)) || 's'; }
function lcFromJSON(s, data) {
  s.parts = []; s.nid = 1; s.topo = null; s.V = null;
  s.board = (LC_BOARDS[data.board] || LC_BOARDS.s).slice();
  s.cross = Array.isArray(data.cross) ? data.cross.filter(k => typeof k === 'string' && /^\d+,\d+$/.test(k)) : [];
  const src = (data.parts || []).filter(o => LC_TYPES[o.type]);
  for (const o of src) { const P = Object.assign({}, o, { id: 'p' + (s.nid++) }); lcResetPart(P); s.parts.push(P); }
  /* オシロスコープの CH2：保存では部品の番号、読みこんだら部品の名前（id）にもどす */
  for (const P of s.parts) if (P.ch2 !== undefined) { const Q = typeof P.ch2 === 'number' ? s.parts[P.ch2] : null; if (Q && Q !== P) P.ch2 = Q.id; else delete P.ch2; }
  s.sel = null;
}
function lcPush(r) { const s = r.s; s.hist.push(JSON.stringify(lcToJSON(s))); if (s.hist.length > 80) s.hist.shift(); lcUndoBtn(r); }
function lcUndo(r) {
  const s = r.s; if (!s.hist.length) return;
  const sel = s.sel;
  lcFromJSON(s, JSON.parse(s.hist.pop()));
  if (r.setParamValue) r.setParamValue('board', lcBoardKey(s));
  if (s.parts.find(P => P.id === sel)) s.sel = sel;
  r.refreshSeries(); lcInspector(r); lcUndoBtn(r); lcToast(s, '元に戻しました');
}
function lcUndoBtn(r) { if (r._lcUndo) r._lcUndo.disabled = !r.s.hist.length; }
function lcToast(s, text) { s.toast = { text, until: performance.now() + 2600 }; }
const lcKey = (i, j) => `${i},${j}`;
function lcTerms(P) {
  const m = lcMultiTerms(P); if (m) return m;
  if (P.type === 'npn') { const [i, j] = P.a, d = P.flip ? 1 : -1; return { B: [i + d, j], C: [i, j - 1], E: [i, j + 1] }; }
  if (P.type === 'xfmr') { const [i, j] = P.a; return { A1: [i - 1, j - 1], B1: [i - 1, j + 1], A2: [i + 1, j - 1], B2: [i + 1, j + 1] }; }
  return null;
}
function lcGet(s, id) { return s.parts.find(P => P.id === id) || null; }

/* ----- 交差（つながない点） -----
   上下左右から1本ずつ部品（導線など）が来ている格子点だけが交差になれる。
   交差点では、左右から来た部品どうし・上下から来た部品どうしだけがつながる。 */
function lcCrossSet(s) {
  const out = new Set();
  if (!s.cross || !s.cross.length) return out;
  const want = new Set(s.cross), rec = new Map();
  const get = k => { if (!rec.has(k)) rec.set(k, { l: 0, r: 0, u: 0, d: 0, x: 0 }); return rec.get(k); };
  for (const P of s.parts) {
    if (LC_NODEPART(P.type)) { for (const q of Object.values(lcTerms(P))) { const k = lcKey(...q); if (want.has(k)) get(k).x++; } continue; }
    for (const [q, o] of [[P.a, P.b], [P.b, P.a]]) {
      const k = lcKey(...q); if (!want.has(k)) continue;
      const c = get(k);
      if (q[1] === o[1]) { if (o[0] < q[0]) c.l++; else c.r++; } else { if (o[1] < q[1]) c.u++; else c.d++; }
    }
  }
  for (const [k, c] of rec) if (!c.x && c.l === 1 && c.r === 1 && c.u === 1 && c.d === 1) out.add(k);
  return out;
}
/* 2 端子の部品の端（w = 0 なら a、1 なら b）が属する節点の名前 */
function lcPK(T, P, w) {
  const q = w ? P.b : P.a, o = w ? P.a : P.b, k = lcKey(...q);
  return T && T.cross && T.cross.has(k) ? k + (q[1] === o[1] ? '|h' : '|v') : k;
}

/* ----- 回路の組み立て（節点をまとめる） ----- */
function lcTopo(s) {
  const cross = lcCrossSet(s), T0 = { cross };
  const par = new Map();
  const find = k => { if (!par.has(k)) par.set(k, k); let r = k; while (par.get(r) !== r) r = par.get(r); let x = k; while (par.get(x) !== r) { const n = par.get(x); par.set(x, r); x = n; } return r; };
  const uni = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) par.set(ra, rb); };
  const conn = P => LC_WIRELIKE(P.type) || (P.type === 'sw' && P.on) || (P.type === 'push' && P.pressed);
  for (const P of s.parts) {
    if (LC_NODEPART(P.type)) {
      const t = lcTerms(P); for (const q of Object.values(t)) find(lcKey(...q));
      /* 切りかえスイッチ：共通の端子を、上か下の端子とつなぐ。アース：すべてのアースをひとつの点（GND）に */
      if (P.type === 'sw2') uni(lcKey(...t.C), lcKey(...(P.up !== false ? t.T1 : t.T2)));
      if (P.type === 'gnd') uni(lcKey(...t.G), 'GND');
      continue;
    }
    const ka = lcPK(T0, P, 0), kb = lcPK(T0, P, 1); find(ka); find(kb);
    if (conn(P)) uni(ka, kb);
  }
  const idx = new Map(); let n = 0;
  if (par.has('GND')) idx.set(find('GND'), n++);   // アースがあれば、その点を電位の基準（0 V）にする
  for (const k of par.keys()) { const r = find(k); if (!idx.has(r)) idx.set(r, n++); }
  const nodeOf = new Map(); for (const k of par.keys()) nodeOf.set(k, idx.get(find(k)));
  const els = [];
  for (const P of s.parts) {
    if (P.type === 'npn') { const t = lcTerms(P); els.push({ P, kind: 'npn', b: nodeOf.get(lcKey(...t.B)), c: nodeOf.get(lcKey(...t.C)), e: nodeOf.get(lcKey(...t.E)), kb: lcKey(...t.B), kc: lcKey(...t.C), ke: lcKey(...t.E) }); continue; }
    if (P.type === 'xfmr') { const t = lcTerms(P), k = q => lcKey(...q); els.push({ P, kind: 'xfmr', a1: nodeOf.get(k(t.A1)), b1: nodeOf.get(k(t.B1)), a2: nodeOf.get(k(t.A2)), b2: nodeOf.get(k(t.B2)), ka1: k(t.A1), kb1: k(t.B1), ka2: k(t.A2), kb2: k(t.B2) }); continue; }
    if (P.type === 'pot' || P.type === 'opamp' || P.type === 'gate') { const t = lcTerms(P), tt = {}, kk = {}; for (const [nm, q] of Object.entries(t)) { kk[nm] = lcKey(...q); tt[nm] = nodeOf.get(kk[nm]); } els.push({ P, kind: 'multi', t: tt, k: kk }); continue; }
    if (LC_NODEPART(P.type)) continue;
    if (conn(P) || P.type === 'sw' || P.type === 'push') continue;
    if (P.st.dead || (P.type === 'fuse' && P.blown)) continue;
    const ka = lcPK(T0, P, 0), kb = lcPK(T0, P, 1), a = nodeOf.get(ka), b = nodeOf.get(kb);
    els.push({ P, kind: ['diode', 'led', 'zener', 'solar'].includes(P.type) ? 'diode' : 'lin', a, b, ka, kb });
  }
  return { cross, nodeOf, n, els, A: Array.from({ length: n }, () => new Float64Array(n)), rhs: new Float64Array(n) };
}
/* ダイオードのパラメーター（10 mA で順方向電圧 Vf になるように Is を決める） */
function lcDiodePar(P) {
  if (P.type === 'led') { const L = LC_LED[P.color] || LC_LED.red, n = 2; return { n, Is: 0.01 / Math.exp(L.Vf / (n * LC_VT)) }; }
  if (P.type === 'solar') return { n: 1.3 * Math.max(1, P.cells), Is: 3.5e-9 };   // セル 1 枚：開放電圧 約 0.6 V
  return { n: 1.6, Is: 0.01 / Math.exp(0.68 / (1.6 * LC_VT)) };
}
/* 指数関数（大きすぎる電流で発散しないよう、xl から先は直線でのばす） */
const lcExp = (x, xl = 40) => x < xl ? Math.exp(x) : Math.exp(xl) * (1 + x - xl);
const lcDExp = (x, xl = 40) => x < xl ? Math.exp(x) : Math.exp(xl);
function lcDiodeIV(P, v) {
  const { n, Is } = lcDiodePar(P), nv = n * LC_VT, xl = Math.log(2 / Is);
  let I = Is * (lcExp(v / nv, xl) - 1), G = Is * lcDExp(v / nv, xl) / nv;
  if (P.type === 'zener') { const x = -(v + P.Vz) / (1.2 * LC_VT) + Math.log(0.01 / 1e-12), xz = Math.log(2 / 1e-12); I -= 1e-12 * lcExp(x, xz); G += 1e-12 * lcDExp(x, xz) / (1.2 * LC_VT); }
  if (P.type === 'solar') I -= 0.25 * clamp(P.light, 0, 100) / 100;   // 光で生じる電流（光 100 % で 0.25 A）
  return [I + 1e-12 * v, G + 1e-12];
}
/* 接合の電圧を1回の反復で変えすぎないようにする（SPICE の pnjlim） */
function lcLim(vnew, vold, nv, Is = 1e-14) {
  const vcrit = nv * Math.log(nv / (Math.SQRT2 * Is));
  if (vnew > vcrit && Math.abs(vnew - vold) > 2 * nv) {
    if (vold > 0) { const arg = 1 + (vnew - vold) / nv; vnew = arg > 0 ? vold + nv * Math.log(arg) : vcrit; }
    else vnew = nv * Math.log(vnew / nv);
  }
  return vnew;
}
/* 線形な部品：I_ab ＝ G (V_a − V_b) ＋ I0 */
function lcLin(P, dt, t, be) {
  const st = P.st;
  switch (P.type) {
    case 'res': return [1 / Math.max(1e-3, P.R), 0];
    case 'bulb': return [1 / Math.max(0.1, P.R), 0];
    case 'vm': return [1e-7, 0];
    case 'fuse': return [1 / 0.05, 0];
    case 'bat': { const r = Math.max(1e-3, P.r); return [1 / r, P.E / r]; }
    case 'ac': { const r = Math.max(1e-3, P.r), e = P.Vp * lcWave(P.wave, P.f * t); return [1 / r, e / r]; }
    case 'clk': { const r = 0.1; return [1 / r, lcClk(P, t) / r]; }
    case 'osc': return [1e-7, 0];
    case 'isrc': return [1e-9, P.I / 1000];   // a → b の向きに、部品の中を一定の電流 I が流れる
    case 'buzzer': return [1 / Math.max(1, P.R), 0];
    case 'motor': { const R = Math.max(0.1, P.R); return [1 / R, -P.k * st.w / R]; }
    case 'cap': { if (be || st.fl > 1) { const G = P.C * 1e-6 / dt; return [G, -G * st.v]; } const G = 2 * P.C * 1e-6 / dt; return [G, -(G * st.v + st.i)]; }
    case 'coil': { if (be || st.fl > 1) { const a = P.L * 1e-3 / dt, q = a + P.rL; return [1 / q, st.i * a / q]; } const L = P.L * 1e-3, d = L / dt + P.rL / 2, G = 0.5 / d; return [G, (st.i * (L / dt - P.rL / 2) + st.v / 2) / d]; }
  }
  return [0, 0];
}
/* クロック：0 V と V をくり返す（1 周期のうち duty % の時間だけ V） */
function lcClk(P, t) { const ph = P.f * t - Math.floor(P.f * t); return ph < (P.duty ?? 50) / 100 ? P.V : 0; }
/* 交流の波形（1 周期で 1 をとる位相 u に対する値） */
function lcWave(w, u) {
  const ph = u - Math.floor(u);
  if (w === 'sq') return ph < 0.5 ? 1 : -1;
  if (w === 'tri') return ph < 0.25 ? 4 * ph : ph < 0.75 ? 2 - 4 * ph : 4 * ph - 4;
  return Math.sin(TAU * ph);
}
/* 変圧器：結合したコイル（台形公式）。i ＝ G v ＋ I0（2 行 2 列） */
function lcXfmr(P, dt, be) {
  if (be) {   /* 後退オイラー法（スイッチを切りかえた直後） */
    const st = P.st, L1 = Math.max(1e-3, P.L1), L2 = L1 * (P.N2 / P.N1) ** 2, M = 0.999 * Math.sqrt(L1 * L2), a = L1 / dt + P.R1, b = M / dt, d = L2 / dt + P.R2, det = a * d - b * b;
    const G = [[d / det, -b / det], [-b / det, a / det]], r1 = (L1 * st.i1 + M * st.i2) / dt, r2 = (M * st.i1 + L2 * st.i2) / dt;
    return { G, I0: [G[0][0] * r1 + G[0][1] * r2, G[1][0] * r1 + G[1][1] * r2] };
  }
  const st = P.st, L1 = Math.max(1e-3, P.L1), L2 = L1 * (P.N2 / P.N1) ** 2, M = 0.999 * Math.sqrt(L1 * L2);
  const a = L1 / dt + P.R1 / 2, b = M / dt, d = L2 / dt + P.R2 / 2, det = a * d - b * b;
  const Ai = [[d / det, -b / det], [-b / det, a / det]];
  const r1 = (L1 / dt - P.R1 / 2) * st.i1 + (M / dt) * st.i2 + st.v1 / 2, r2 = (M / dt) * st.i1 + (L2 / dt - P.R2 / 2) * st.i2 + st.v2 / 2;
  return { G: [[Ai[0][0] / 2, Ai[0][1] / 2], [Ai[1][0] / 2, Ai[1][1] / 2]], I0: [Ai[0][0] * r1 + Ai[0][1] * r2, Ai[1][0] * r1 + Ai[1][1] * r2] };
}
/* 実効値をとる時間（いちばん遅い交流電源の 1 周期。速い交流は 0.02 秒以上になる何周期か。なければ 0.5 秒） */
function lcTau(s) { let f = Infinity; for (const P of s.parts) if ((P.type === 'ac' || P.type === 'clk') && P.f > 0) f = Math.min(f, P.f); return Number.isFinite(f) ? Math.max(Math.ceil(0.02 * f) / f, 1e-3) : 0.5; }
function lcSolve(A, rhs, n) {
  for (let c = 0; c < n; c++) {
    let piv = c, mx = Math.abs(A[c][c]);
    for (let r2 = c + 1; r2 < n; r2++) { const v = Math.abs(A[r2][c]); if (v > mx) { mx = v; piv = r2; } }
    if (mx < 1e-30) continue;
    if (piv !== c) { const tmp = A[c]; A[c] = A[piv]; A[piv] = tmp; const tr = rhs[c]; rhs[c] = rhs[piv]; rhs[piv] = tr; }
    const Ac = A[c], d = Ac[c];
    for (let r2 = c + 1; r2 < n; r2++) {
      const Ar = A[r2], f = Ar[c] / d; if (!f) continue;
      for (let k = c; k < n; k++) Ar[k] -= f * Ac[k];
      rhs[r2] -= f * rhs[c];
    }
  }
  const x = new Float64Array(n);
  for (let r2 = n - 1; r2 >= 0; r2--) { let sum = rhs[r2]; for (let k = r2 + 1; k < n; k++) sum -= A[r2][k] * x[k]; x[r2] = Math.abs(A[r2][r2]) > 1e-30 ? sum / A[r2][r2] : 0; }
  return x;
}
/* 1 コマ進める。交流の 1 周期・コイルとコンデンサーの振動の 1 周期を十分細かく刻めるように、必要なときだけコマを分ける。
   スイッチの切りかえ・パルスの立ち上がりの直後は、台形公式だと電圧が 1 コマごとに上下に振れてしまうので、その 1 コマだけ後退オイラー法で 4 つに分けて進める */
function lcStep(s, p, dt, t) {
  let f = 0, Lm = Infinity, Cm = Infinity; const edge = [];
  for (const P of s.parts) {
    if (P.type === 'ac' || P.type === 'clk') { if (P.type === 'ac') f = Math.max(f, P.f); else f = Math.max(f, P.f / 2); if (P.type === 'clk') edge.push([P.f, (P.duty ?? 50) / 100]); else if (P.wave === 'sq') edge.push([P.f, 0.5]); }
    else if (P.type === 'coil') Lm = Math.min(Lm, P.L * 1e-3); else if (P.type === 'cap') Cm = Math.min(Cm, P.C * 1e-6);
  }
  const w = Lm < Infinity && Cm < Infinity ? 1 / Math.sqrt(Lm * Cm) : 0;
  const n = clamp(Math.ceil(Math.max(dt * f * 24, w * dt / 0.25) - 1e-6), 1, 24), h = dt / n;
  for (let i = 0; i < n; i++) {
    const t0 = t + i * h, ev = !s.topo || edge.some(([fr, du]) => { const a = fr * t0, b = fr * (t0 + h); return Math.floor(b + 1e-9) !== Math.floor(a + 1e-9) || Math.floor(b - du + 1e-9) !== Math.floor(a - du + 1e-9); });
    if (ev) for (let k = 1; k <= 4; k++) lcStep1(s, p, h / 4, t0 + h * k / 4, true); else lcStep1(s, p, h, t0 + h, false);
  }
}
/* 実効値：いちばん遅い交流電源の 1 周期（なければ 0.5 秒）ごとに、2 乗の平均を取り直す。最初の 1 周期は、そこまでの平均 */
function lcRms(s, st, dt, t, vals) {
  const T = s._rmsT, k1 = Math.floor(t / T + 1e-9), t0 = t - dt, cut = k1 * T, cross = k1 > Math.floor(t0 / T + 1e-9);
  const a = st.ra || (st.ra = {}), wa = cross ? clamp(cut - t0, 0, dt) : dt;
  a.w = (a.w || 0) + wa; for (const k in vals) a[k] = (a[k] || 0) + vals[k] * wa;
  if (cross) { for (const k in vals) { st[k] = a.w > 0 ? a[k] / a.w : 0; a[k] = vals[k] * (dt - wa); } a.w = dt - wa; a.done = true; }
  else if (!a.done) for (const k in vals) st[k] = a[k] / a.w;
}
function lcStep1(s, p, dt, t, be) {
  s._rmsT = lcTau(s);
  if (!s.topo) { s.topo = lcTopo(s); s.V = new Float64Array(s.topo.n); }
  const T = s.topo, n = T.n;
  if (!n) return;
  let V = s.V;
  const lin = T.els.map(e => e.kind === 'lin' ? lcLin(e.P, dt, t, be) : e.kind === 'xfmr' ? lcXfmr(e.P, dt, be) : null), linear = T.els.every(e => e.kind === 'lin' || e.kind === 'xfmr');
  for (let it = 0; it < 40; it++) {
    const A = T.A, rhs = T.rhs;
    for (let i = 0; i < n; i++) { A[i].fill(0); A[i][i] = 1e-9; }
    rhs.fill(0);
    T.els.forEach((e, k) => {
      if (e.kind === 'lin' || e.kind === 'diode') {
        let G, I0;
        if (e.kind === 'lin') [G, I0] = lin[k];
        else { const v = e.P.st.vd, [I, g] = lcDiodeIV(e.P, v); G = g; I0 = I - g * v; }
        const a = e.a, b = e.b;
        A[a][a] += G; A[b][b] += G; A[a][b] -= G; A[b][a] -= G;
        rhs[a] -= I0; rhs[b] += I0;
      } else if (e.kind === 'multi') {
        lcMultiStamp(e, A, rhs, V, dt);
      } else if (e.kind === 'xfmr') {
        const X2 = lin[k], pa = [e.a1, e.a2], pb = [e.b1, e.b2];
        for (let q = 0; q < 2; q++) {
          for (let m = 0; m < 2; m++) { const G = X2.G[q][m]; A[pa[q]][pa[m]] += G; A[pa[q]][pb[m]] -= G; A[pb[q]][pa[m]] -= G; A[pb[q]][pb[m]] += G; }
          rhs[pa[q]] -= X2.I0[q]; rhs[pb[q]] += X2.I0[q];
        }
      } else {
        const st = e.P.st, beta = e.P.beta, bR = 1, aR = bR / (1 + bR), Is = 1e-14, pol = e.P.pnp ? -1 : 1;   // PNP 形は電圧と電流の向きが反対
        const vbe = st.vbe, vbc = st.vbc;
        const IF = Is * (lcExp(vbe / LC_VT) - 1), IR = Is * (lcExp(vbc / LC_VT) - 1), gF = Is * lcDExp(vbe / LC_VT) / LC_VT + 1e-12, gR = Is * lcDExp(vbc / LC_VT) / LC_VT + 1e-12;
        const iC = pol * (IF - IR / aR), iB = pol * (IF / beta + IR / bR), iE = -(iC + iB);
        // 各端子から素子に入る電流の、電位 VB・VC・VE による偏微分
        const J = {
          c: { b: gF - gR / aR, c: gR / aR, e: -gF },
          b: { b: gF / beta + gR / bR, c: -gR / bR, e: -gF / beta },
        };
        J.e = { b: -(J.c.b + J.b.b), c: -(J.c.c + J.b.c), e: -(J.c.e + J.b.e) };
        const node = { b: e.b, c: e.c, e: e.e }, i0 = { c: iC, b: iB, e: iE };
        const v0 = { b: 0, c: -pol * vbc, e: -pol * vbe };   // VB を基準にした線形化点（VB − VC ＝ vbc、VB − VE ＝ vbe）
        for (const k1 of ['b', 'c', 'e']) {
          let cst = i0[k1];
          for (const k2 of ['b', 'c', 'e']) { A[node[k1]][node[k2]] += J[k1][k2]; cst -= J[k1][k2] * v0[k2]; }
          // VB 自体の値が入っていないので、線形化点の VB を足し戻す
          let jb = 0; for (const k2 of ['b', 'c', 'e']) jb += J[k1][k2];
          cst -= jb * (s.V[e.b] || 0);
          rhs[node[k1]] -= cst;
        }
      }
    });
    for (let k = 0; k < n; k++) A[0][k] = 0; A[0][0] = 1; rhs[0] = 0;
    const X = lcSolve(A, rhs, n);
    let dmax = 0;
    for (let i = 0; i < n; i++) dmax = Math.max(dmax, Math.abs(X[i] - V[i]));
    // 接合の電圧を更新（制限つき）
    let jmax = 0;
    for (const e of T.els) {
      if (e.kind === 'diode') { const { n: nn, Is: is } = lcDiodePar(e.P), vn = X[e.a] - X[e.b], vl = lcLim(vn, e.P.st.vd, nn * LC_VT, is); jmax = Math.max(jmax, Math.abs(vl - e.P.st.vd)); e.P.st.vd = e.P.type === 'zener' && vn < 0 ? vn : vl; }
      else if (e.kind === 'npn') { const st = e.P.st, pl = e.P.pnp ? -1 : 1, nbe = pl * (X[e.b] - X[e.e]), nbc = pl * (X[e.b] - X[e.c]); const lbe = lcLim(nbe, st.vbe, LC_VT), lbc = lcLim(nbc, st.vbc, LC_VT); jmax = Math.max(jmax, Math.abs(lbe - st.vbe), Math.abs(lbc - st.vbc)); st.vbe = lbe; st.vbc = lbc; }
    }
    V = X; s.V = V;
    if (linear || (dmax < 1e-6 && jmax < 1e-6)) break;
  }
  // 電流を求め、状態を進める
  const I = s.I;
  T.els.forEach((e, k) => {
    const P = e.P, st = P.st;
    if (e.kind === 'multi') { lcMultiAfter(e, V, dt); I.set(P.id, P.type === 'pot' ? st.i1 : (st.tc && st.tc.O) || 0); const v0 = lcVoltT(s, P, V); lcRms(s, st, dt, t, { vq: v0 * v0 }); return; }
    if (e.kind === 'npn') {
      const pol = P.pnp ? -1 : 1, beta = P.beta, aR = 0.5, Is = 1e-14, vbe = pol * (V[e.b] - V[e.e]), vbc = pol * (V[e.b] - V[e.c]);
      const IF = Is * (lcExp(vbe / LC_VT) - 1), IR = Is * (lcExp(vbc / LC_VT) - 1);
      st.iC = pol * (IF - IR / aR); st.iB = pol * (IF / beta + IR); st.iE = -(st.iC + st.iB);
      I.set(P.id, st.iC); return;
    }
    if (e.kind === 'xfmr') {
      const X2 = lin[k], v1 = V[e.a1] - V[e.b1], v2 = V[e.a2] - V[e.b2];
      st.i1 = X2.G[0][0] * v1 + X2.G[0][1] * v2 + X2.I0[0]; st.i2 = X2.G[1][0] * v1 + X2.G[1][1] * v2 + X2.I0[1];
      st.v1 = v1; st.v2 = v2; I.set(P.id, st.i1);
      lcRms(s, st, dt, t, { vq: v1 * v1, iq: st.i1 * st.i1, v2q: v2 * v2, i2q: st.i2 * st.i2 });
      if (Math.abs(st.i1) > 8 && !s._shortWarned) { s._shortWarned = true; lcToast(s, '変圧器の 1 次コイルに大きな電流が流れています（直流をつなぐとショートと同じです）'); }
      return;
    }
    const v = V[e.a] - V[e.b];
    let cur;
    if (e.kind === 'diode') cur = lcDiodeIV(P, v)[0];
    else { const [G, I0] = lin[k]; cur = G * v + I0; }
    I.set(P.id, cur);
    /* 1 コマごとに符号が入れかわり続けるのは、台形公式の見かけの振動。つづいたら、しずまるまで後退オイラー法に切りかえる（fl） */
    if (P.type === 'cap') { st.fl = cur * st.i < 0 && Math.abs(cur) > 1e-6 ? Math.min(4, (st.fl || 0) + 1) : Math.max(0, (st.fl || 0) - 1); st.v = v; st.i = cur; }
    else if (P.type === 'coil') { st.fl = v * st.v < 0 && Math.abs(v) > 1e-4 ? Math.min(4, (st.fl || 0) + 1) : Math.max(0, (st.fl || 0) - 1); st.i = cur; st.v = v; }
    else if (P.type === 'motor') {
      const J = 2e-4, b = 2e-4, tq = P.k * cur;
      st.w += (tq - b * st.w - 1e-4 * Math.sign(st.w)) / J * dt; st.ang += st.w * dt;
    }
    // こわれる部品
    const Pw = Math.abs(v * cur);
    if (P.type === 'bulb' || P.type === 'led' || P.type === 'fuse' || P.type === 'res') {
      const over = P.type === 'bulb' ? Pw > 4 * P.Pr : P.type === 'led' ? Math.abs(cur) > 0.06 || v < -6 : P.type === 'fuse' ? Math.abs(cur) > P.Imax : Pw > 5;
      st.over = over ? st.over + dt : Math.max(0, st.over - dt);
      const lim = P.type === 'fuse' ? 0.05 : P.type === 'res' ? 0.8 : 0.25;
      if (st.over > lim) {
        if (P.type === 'fuse') P.blown = true; else st.dead = true;
        s.topo = null;
        lcToast(s, { bulb: '豆電球のフィラメントが切れました', led: 'LED に電流が流れすぎてこわれました。抵抗器を入れましょう', fuse: 'ヒューズが切れて、電流が止まりました', res: '抵抗器が熱くなりすぎて焼き切れました' }[P.type] + '（「はじめから」で直ります）');
      }
    }
    if ((P.type === 'bat' || P.type === 'ac' || P.type === 'clk') && Math.abs(cur) > 8 && !s._shortWarned) { s._shortWarned = true; lcToast(s, 'ショートしています。電源から大きな電流が流れています'); }
    // 実効値（2 乗の平均）
    lcRms(s, st, dt, t, { vq: v * v, iq: cur * cur });
    if (P.type === 'osc') st._v1 = v;
  });
  // オシロスコープ：CH1 はつないだ 2 点の電圧、CH2 は選んだ部品の電圧か電流（時刻・CH1・CH2 の 3 つずつ記録）
  for (const P of s.parts) {
    if (P.type !== 'osc') continue;
    const st = P.st, last = st.buf.length ? st.buf[st.buf.length - 3] : -Infinity;
    if (t - last < P.tw / 300) continue;
    const Q = P.ch2 ? lcGet(s, P.ch2) : null;
    let v2 = NaN;
    if (Q) { if (P.ch2q === 'i') { if (LC_WIRELIKE(Q.type) || Q.type === 'sw' || Q.type === 'push' || Q.type === 'sw2') lcWireCurrents(s); v2 = Q.type === 'npn' ? Q.st.iC || 0 : lcCur(s, Q); } else v2 = lcVolt(s, Q); }
    st.buf.push(t, st._v1 || 0, v2);
    while (st.buf.length > 3 && st.buf[0] < t - P.tw * 1.02) st.buf.splice(0, 3);
  }
  // 電流計・検流計の電流（導線の網）と、その実効値
  if (s.parts.some(P => P.type === 'am' || P.type === 'galv')) {
    lcWireCurrents(s);
    for (const P of s.parts) if (P.type === 'am' || P.type === 'galv') { const c = s.wI.get(P.id) || 0; lcRms(s, P.st, dt, t, { iq: c * c }); if (P.type === 'galv') P.st.gal += (c - P.st.gal) * Math.min(1, dt / 0.08); }
  }
}
/* 導線（と電流計）を流れる電流：節点ごとに、部品へ出ていく電流を導線の網で配る */
function lcWireCurrents(s) {
  const T = s.topo; if (!T) return;
  const out = new Map();
  const add = (k, v) => out.set(k, (out.get(k) || 0) + v);
  for (const e of T.els) {
    const cur = s.I.get(e.P.id) || 0;
    if (e.kind === 'npn') { const st = e.P.st; add(e.kc, st.iC || 0); add(e.kb, st.iB || 0); add(e.ke, st.iE || 0); }
    else if (e.kind === 'xfmr') { const st = e.P.st; add(e.ka1, st.i1); add(e.kb1, -st.i1); add(e.ka2, st.i2); add(e.kb2, -st.i2); }
    else if (e.kind === 'multi') { const tc = e.P.st.tc || {}; for (const [nm, kk] of Object.entries(e.k)) add(kk, tc[nm] || 0); }
    else { add(e.ka, cur); add(e.kb, -cur); }
  }
  const wires = s.parts.filter(P => LC_WIRELIKE(P.type) || (P.type === 'sw' && P.on) || (P.type === 'push' && P.pressed));
  /* 切りかえスイッチは、共通の端子とつながっている側の端子の間の導線として扱う */
  for (const P of s.parts) if (P.type === 'sw2') { const t = lcTerms(P); wires.push({ id: P.id, type: 'wire', a: t.C, b: P.up !== false ? t.T1 : t.T2 }); }
  const groups = new Map();
  for (const P of wires) { const g = T.nodeOf.get(lcPK(T, P, 0)); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(P); }
  s.wI = new Map();
  for (const list of groups.values()) {
    const keys = new Map();
    for (const P of list) for (const w of [0, 1]) { const k = lcPK(T, P, w); if (!keys.has(k)) keys.set(k, keys.size); }
    const m = keys.size; if (m < 2) continue;
    const A = Array.from({ length: m }, () => new Float64Array(m)), rhs = new Float64Array(m);
    for (const P of list) { const a = keys.get(lcPK(T, P, 0)), b = keys.get(lcPK(T, P, 1)); A[a][a] += 1; A[b][b] += 1; A[a][b] -= 1; A[b][a] -= 1; }
    for (const [k, i] of keys) rhs[i] = -(out.get(k) || 0);
    for (let k = 0; k < m; k++) A[0][k] = 0; A[0][0] = 1; rhs[0] = 0;
    for (let i = 0; i < m; i++) A[i][i] += 1e-12;
    const phi = lcSolve(A, rhs, m);
    for (const P of list) s.wI.set(P.id, phi[keys.get(lcPK(T, P, 0))] - phi[keys.get(lcPK(T, P, 1))]);
  }
}
function lcCur(s, P) { return LC_WIRELIKE(P.type) || P.type === 'sw' || P.type === 'push' || P.type === 'sw2' ? (s.wI.get(P.id) || 0) : (s.I.get(P.id) || 0); }
/* 中心の点で置く部品の「電圧」：可変抵抗は両はし、オペアンプ・ゲートは出力の電位、切りかえスイッチは共通の端子と選んだ端子の間 */
function lcVoltT(s, P, V) {
  const T = s.topo; if (!T) return 0;
  const tv = nm => { const q = lcTerms(P)[nm]; const k = q && T.nodeOf.get(lcKey(...q)); return k === undefined ? 0 : (V || s.V || [])[k] || 0; };
  if (P.type === 'pot') return tv('A') - tv('B');
  if (P.type === 'opamp' || P.type === 'gate') return tv('O') - (T.nodeOf.has('GND') ? 0 : 0);
  if (P.type === 'sw2') return tv('C') - tv(P.up !== false ? 'T1' : 'T2');
  return 0;
}
function lcVolt(s, P) {
  const T = s.topo; if (!T || !s.V) return 0;
  if (P.type === 'npn') { const t = lcTerms(P); return (s.V[T.nodeOf.get(lcKey(...t.C))] || 0) - (s.V[T.nodeOf.get(lcKey(...t.E))] || 0); }
  if (P.type === 'xfmr') return P.st.v1 || 0;
  if (LC_MULTI.includes(P.type)) return lcVoltT(s, P);
  return (s.V[T.nodeOf.get(lcPK(T, P, 0))] || 0) - (s.V[T.nodeOf.get(lcPK(T, P, 1))] || 0);
}
/* 格子点の電位。交差点では part = 'h'（左右）か 'v'（上下） */
function lcNodeV(s, i, j, part) {
  const T = s.topo; if (!T || !s.V) return null;
  let key = lcKey(i, j); if (T.cross && T.cross.has(key)) key += part === 'v' ? '|v' : '|h';
  const k = T.nodeOf.get(key); return k === undefined ? null : s.V[k];
}

/* ----- 画面の配置 ----- */
function lcLayout(st, s) {
  const NX = lcNX(s), NY = lcNY(s);
  const cs = Math.min((st.w - 40) / NX, (st.h - 46) / NY);
  const ox = (st.w - cs * NX) / 2, oy = (st.h - cs * NY) / 2 + 8;
  return { cs, ox, oy, X: i => ox + i * cs, Y: j => oy + j * cs };
}
function lcNearNode(s, w) {
  const L = s.lay; if (!L) return null;
  const i = clamp(Math.round((w.px - L.ox) / L.cs), 0, lcNX(s)), j = clamp(Math.round((w.py - L.oy) / L.cs), 0, lcNY(s));
  return { ij: [i, j], d: Math.hypot(w.px - L.X(i), w.py - L.Y(j)) };
}
function lcNearEdge(s, w) {
  const L = s.lay; if (!L) return null;
  const fi = (w.px - L.ox) / L.cs, fj = (w.py - L.oy) / L.cs;
  let best = null, bd = 0.24;
  const i0 = Math.floor(fi), j0 = Math.floor(fj);
  for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) {
    if (i >= 0 && i < lcNX(s) && j >= 0 && j <= lcNY(s)) { const d = Math.abs(fj - j) + Math.max(0, Math.abs(fi - (i + 0.5)) - 0.4); if (d < bd) { bd = d; best = [[i, j], [i + 1, j]]; } }
    if (i >= 0 && i <= lcNX(s) && j >= 0 && j < lcNY(s)) { const d = Math.abs(fi - i) + Math.max(0, Math.abs(fj - (j + 0.5)) - 0.4); if (d < bd) { bd = d; best = [[i, j], [i, j + 1]]; } }
  }
  return best;
}
function lcSegDist(px, py, x1, y1, x2, y2) { const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy || 1; const u = clamp(((px - x1) * dx + (py - y1) * dy) / L2, 0, 1); return Math.hypot(px - x1 - u * dx, py - y1 - u * dy); }
function lcHit(s, w) {
  const L = s.lay; if (!L) return null;
  let best = null, bd = 11;
  for (const P of s.parts) {
    if (P.type === 'npn') { const d = Math.hypot(w.px - L.X(P.a[0]), w.py - L.Y(P.a[1])); if (d < L.cs * 0.55 && d < bd + 10) { best = P; bd = d - 10; } continue; }
    if (LC_MULTI.includes(P.type)) { const d = P.type === 'gnd' ? Math.hypot(w.px - L.X(P.a[0]), w.py - L.Y(P.a[1]) - L.cs * 0.25) : Math.hypot(w.px - L.X(P.a[0]), w.py - L.Y(P.a[1])); if (d < L.cs * (P.type === 'gnd' ? 0.4 : 0.85) && d < bd + 10) { best = P; bd = d - 10; } continue; }
    if (P.type === 'xfmr') { const dx = Math.abs(w.px - L.X(P.a[0])), dy = Math.abs(w.py - L.Y(P.a[1])); if (dx < L.cs * 0.95 && dy < L.cs * 1.05) { const d = Math.max(0, Math.hypot(dx, dy) - L.cs * 0.5); if (d < bd + 10) { best = P; bd = d - 10; } } continue; }
    const d = lcSegDist(w.px, w.py, L.X(P.a[0]), L.Y(P.a[1]), L.X(P.b[0]), L.Y(P.b[1]));
    const tol = P.type === 'wire' ? 0 : 6;
    if (d - tol < bd) { bd = d - tol; best = P; }
  }
  return best;
}
const lcSameSpan = (P, a, b) => (P.a[0] === a[0] && P.a[1] === a[1] && P.b[0] === b[0] && P.b[1] === b[1]) || (P.a[0] === b[0] && P.a[1] === b[1] && P.b[0] === a[0] && P.b[1] === a[1]);
/* 新しい部品を置く。同じ所の部品は置きかえる */
function lcPlace(r, type, a, b) {
  const s = r.s;
  if (!LC_NODEPART(type) && a[0] === b[0] && a[1] === b[1]) return null;
  if (LC_NODEPART(type) && Object.values(lcTerms(Object.assign({}, (LC_TYPES[type] || {}).def, { type, a, b: a, flip: false }))).some(q => q[0] < 0 || q[0] > lcNX(s) || q[1] < 0 || q[1] > lcNY(s))) { lcToast(s, 'ここには置けません（端子が台からはみ出します）'); return null; }
  lcPush(r);
  if (LC_NODEPART(type)) s.parts = s.parts.filter(P => !(LC_NODEPART(P.type) && P.a[0] === a[0] && P.a[1] === a[1]));
  else {
    // 置く区間と重なる導線は取り除く
    const cells = lcCells(a, b);
    s.parts = s.parts.filter(P => LC_NODEPART(P.type) || !(lcSameSpan(P, a, b) || (P.type === 'wire' && cells.some(c => lcSameSpan(P, c[0], c[1])))));
  }
  const P = lcAdd(s, type, a, b);
  if (type !== 'wire') { s.sel = P.id; lcInspector(r); }
  r.refreshSeries();
  return P;
}
function lcCells(a, b) { const out = []; let [i, j] = a; while (i !== b[0] || j !== b[1]) { const ni = i + Math.sign(b[0] - i), nj = i === b[0] ? j + Math.sign(b[1] - j) : j; out.push([[i, j], [ni, nj]]); i = ni; j = nj; } return out; }
function lcDelete(r, id) {
  const s = r.s; lcPush(r);
  s.parts = s.parts.filter(P => P.id !== id); s.topo = null;
  if (s.sel === id) s.sel = null;
  r.refreshSeries(); lcInspector(r);
}
/* 引いている導線（向き ax）が点 q をまっすぐ通りぬけるとき、q に垂直な導線が上下（左右）から1本ずつだけ来ていれば交差にする */
function lcAutoCross(s, q, ax, mine) {
  const k = lcKey(...q);
  if (!s.cross) s.cross = [];
  if (s.cross.includes(k)) return false;
  let n1 = 0, n2 = 0;
  for (const P of s.parts) {
    if (LC_NODEPART(P.type)) { if (Object.values(lcTerms(P)).some(t => t[0] === q[0] && t[1] === q[1])) return false; continue; }
    if (mine.has(P.id)) continue;
    for (const [e, o] of [[P.a, P.b], [P.b, P.a]]) {
      if (e[0] !== q[0] || e[1] !== q[1]) continue;
      if (P.type !== 'wire') return false;
      const pax = e[1] === o[1] ? 'h' : 'v';
      if (pax === ax) return false;
      if ((pax === 'h' ? o[0] - e[0] : o[1] - e[1]) < 0) n1++; else n2++;
    }
  }
  if (n1 !== 1 || n2 !== 1) return false;
  s.cross.push(k); s.topo = null;
  return true;
}
/* 「交差」の道具：交差とつながる点を切りかえる */
function lcToggleCross(r, q) {
  const s = r.s, k = lcKey(...q);
  if (!s.cross) s.cross = [];
  const i = s.cross.indexOf(k);
  if (i >= 0) { lcPush(r); s.cross.splice(i, 1); s.topo = null; lcToast(s, 'つながる点（●）にしました'); return; }
  s.cross.push(k);
  if (!lcCrossSet(s).has(k)) { s.cross.pop(); lcToast(s, '交差にできるのは、上下左右から導線などが1本ずつ来ている点だけです'); return; }
  s.cross.pop(); lcPush(r); s.cross.push(k); s.topo = null;
  lcToast(s, '交差（つながない）にしました。左右の線と上下の線は別々です');
}
function lcSetTool(r, k) {
  r.s.tool = k; r.s.drag = null;
  (r._lcBtns || []).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === k)));
}

/* ----- 描画 ----- */
function lcPotColor(v, lo, hi) {
  const u = hi - lo < 1e-6 ? 0.5 : clamp((v - lo) / (hi - lo), 0, 1);
  return mixHex(C('q-neg'), C('q-pos'), u);
}
function lcDraw(g, s, p, st, r) {
  st.paper({ grid: false });
  const L = lcLayout(st, s); s.lay = L; const NX = lcNX(s), NY = lcNY(s);
  g.strokeStyle = rgba(C('ink-3'), 0.22); g.lineWidth = 1; g.beginPath();
  for (let i = 0; i <= NX; i++) { g.moveTo(L.X(i) + 0.5, L.Y(0)); g.lineTo(L.X(i) + 0.5, L.Y(NY)); }
  for (let j = 0; j <= NY; j++) { g.moveTo(L.X(0), L.Y(j) + 0.5); g.lineTo(L.X(NX), L.Y(j) + 0.5); }
  g.stroke();
  const now = performance.now(), fdt = s.lastFrame ? Math.min(0.1, (now - s.lastFrame) / 1000) : 0; s.lastFrame = now;
  s._fdt = r && r.playing ? fdt : 0;   // トランジスタ・変圧器の電流の点も、止めているあいだは動かさない
  if (s.topo) lcWireCurrents(s);
  for (let i = 0; i <= NX; i++) for (let j = 0; j <= NY; j++) D.circle(g, L.X(i), L.Y(j), L.cs < 30 ? 1.5 : 2, C('ink-3'));
  let lo = Infinity, hi = -Infinity;
  if (p.pot && s.V) for (const v of s.V) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const ink = C('ink');
  // ドラッグ中の予告線
  if (s.drag && s.drag.kind === 'place' && s.drag.to) { const a = s.drag.from, b = s.drag.to; D.line(g, L.X(a[0]), L.Y(a[1]), L.X(b[0]), L.Y(b[1]), rgba(C('accent'), 0.5), 10); }
  const deg = new Map();
  for (const P of s.parts) {
    const sel = s.sel === P.id, hov = s.hover === P.id;
    const cur = lcCur(s, P), v = lcVolt(s, P);
    // 動く点の位置を進める
    const sp = Math.sign(cur) * clamp(Math.log10(Math.abs(cur) / 1e-5), 0, 6) * 16;
    s.ph.set(P.id, ((s.ph.get(P.id) || 0) + (r.playing ? sp * fdt : 0)) % 1e6);
    if (P.type === 'npn') { lcDrawNPN(g, s, p, P, L, sel, hov, del => del); continue; }
    if (P.type === 'xfmr') { lcDrawXfmr(g, s, p, P, L, sel, hov); continue; }
    if (LC_MULTI.includes(P.type)) { lcDrawMulti(g, s, p, P, L, sel, hov); continue; }
    const x1 = L.X(P.a[0]), y1 = L.Y(P.a[1]), x2 = L.X(P.b[0]), y2 = L.Y(P.b[1]);
    for (const k of [lcKey(...P.a), lcKey(...P.b)]) deg.set(k, (deg.get(k) || 0) + 1);
    if (sel || hov) D.line(g, x1, y1, x2, y2, rgba(s.tool === 'del' && hov ? C('q-force') : C('accent'), sel ? 0.35 : 0.22), 16);
    let col = ink;
    if (p.pot && s.V && (LC_WIRELIKE(P.type) || (P.type === 'sw' && P.on))) col = lcPotColor(lcNodeV(s, ...P.a, P.a[1] === P.b[1] ? 'h' : 'v') ?? 0, lo, hi);
    const o = { size: Math.min(18, L.cs * 0.3), color: col };
    let type = P.type;
    if (type === 'bat') o.dir = 1;
    if (type === 'bulb') o.glow = P.st.dead ? 0 : Math.sqrt(Math.abs(v * cur) / P.Pr);
    if (type === 'led') { o.ledColor = (LC_LED[P.color] || LC_LED.red).col; o.glow = P.st.dead ? 0 : clamp(cur / 0.012, 0, 1.4); o.dir = 1; }
    if (type === 'diode' || type === 'zener') { o.dir = 1; if (cur > 1e-3) o.color = C('q-pot'); }
    if (type === 'cap') o.charge = clamp(P.st.v / 3, -1, 1) * (Math.abs(P.st.v) > 0.05 ? 1 : 0);
    if (type === 'sw') o.on = P.on;
    if (type === 'fuse') o.blown = P.blown;
    if (type === 'motor') o.spin = P.st.ang;
    if (type === 'res' && Math.abs(v * cur) > 0.5) { type = 'heater'; o.heat = Math.abs(v * cur) / 5; }
    const real = p.look !== 'sym';
    if (real) { o.size = Math.min(26, L.cs * 0.44); o.wire = p.pot && s.V && col !== ink ? col : (Theme.dark ? '#7d8a96' : '#4a5560'); if (type === 'res' || type === 'heater') o.bands = lcBands(P.R); if (type === 'am') o.read = Math.abs(cur) / Math.max(1e-3, lcMeterFS(Math.abs(cur))); if (type === 'vm') o.read = Math.abs(v) / lcMeterFS(Math.abs(v)); }
    if (type === 'isrc') lcDrawIsrc(g, P, x1, y1, x2, y2, o);
    else if (type === 'solar' || type === 'buzzer' || type === 'osc' || type === 'galv' || type === 'push' || type === 'clk') (real ? lcReal2 : lcSym2)(g, P, x1, y1, x2, y2, Object.assign(o, { t: s.t || 0 }), cur);
    else (real ? ckReal : ckSym)(g, type, x1, y1, x2, y2, o);
    if (P.st.dead) { const mx = (x1 + x2) / 2, my = (y1 + y2) / 2; D.line(g, mx - 8, my - 8, mx + 8, my + 8, C('q-force'), 2.4); D.line(g, mx - 8, my + 8, mx + 8, my - 8, C('q-force'), 2.4); }
    // 電流の点
    if (p.dots && Math.abs(cur) > 2e-5 && P.type !== 'vm') {
      const Lp = Math.hypot(x2 - x1, y2 - y1), mid = Lp / 2, half = LC_WIRELIKE(P.type) && P.type === 'wire' ? -1 : Math.min(20, L.cs * 0.34);
      g.save(); g.translate(x1, y1); g.rotate(Math.atan2(y2 - y1, x2 - x1)); g.fillStyle = C('q-heat');
      const gap = 14, off = (((s.ph.get(P.id) || 0) % gap) + gap) % gap;
      for (let x = off; x < Lp; x += gap) { if (half > 0 && Math.abs(x - mid) < half + 3) continue; g.beginPath(); g.arc(x, 0, 2.2, 0, TAU); g.fill(); }
      g.restore();
    }
    // 値のラベル
    const vert = P.a[0] === P.b[0], off = p.look !== 'sym' && !LC_WIRELIKE(P.type) ? Math.max(16, o.size * 1.05 + 4) : 16, lx = (x1 + x2) / 2 + (vert ? off : 0), ly = (y1 + y2) / 2 + (vert ? 4 : -off);
    const lab = (txt, col2, bold) => D.text(g, txt, lx, ly, { size: 11, align: vert ? 'left' : 'center', color: col2 || C('ink-2'), weight: bold ? 700 : 400, bg: rgba(C('sheet'), 0.85) });
    if (P.type === 'am') lab(lcFmtI(Math.abs(cur)), ink, true);
    else if (P.type === 'vm') lab(`${fmt(v, 3)} V`, ink, true);
    else if (P.type === 'galv') lab(`${P.st.gal >= 0 ? '' : '−'}${lcFmtI(Math.abs(P.st.gal))}`, ink, true);
    else if (P.type === 'osc') { /* 画面はあとで描く */ }
    else if (p.vals) {
      const t2 = { bat: `${fmt(P.E, 3)} V`, ac: `${{ sin: '', sq: '方形波 ', tri: '三角波 ' }[P.wave] || ''}${fmt(P.Vp, 2)} V ${fmt(P.f, 3)} Hz`, solar: `光 ${fmt(P.light, 3)} %`, buzzer: lcFmtR(P.R), res: lcFmtR(P.R), bulb: `${fmt(P.R, 2)} Ω`, cap: lcFmtC(P.C), coil: lcFmtL(P.L), zener: `${fmt(P.Vz, 2)} V`, fuse: `${fmt(P.Imax, 2)} A`, led: (LC_LED[P.color] || LC_LED.red).name, sw: P.on ? '入' : '切', push: P.pressed ? '押している' : '', clk: `${fmt(P.V, 2)} V ${fmt(P.f, 3)} Hz`, motor: `${fmt(Math.abs(P.st.w) * 60 / TAU, 2)} 回/分`, isrc: lcFmtI(Math.abs(P.I) / 1000) }[P.type];
      if (t2) lab(t2);
    }
  }
  const crs = lcCrossSet(s);
  for (const [k, d] of deg) { if (d < 3 || crs.has(k)) continue; const [i, j] = k.split(',').map(Number); if (p.look !== 'sym') { D.circle(g, L.X(i), L.Y(j), 4.6, '#b9c0c7', '#59636c', 1); D.circle(g, L.X(i) - 1, L.Y(j) - 1, 1.5, '#f2f4f6'); } else D.circle(g, L.X(i), L.Y(j), 3.6, ink); }
  /* 交差：左右の線が上下の線を飛びこえる形に描く */
  for (const k of crs) {
    const [i, j] = k.split(',').map(Number), X = L.X(i), Y = L.Y(j), rr = clamp(L.cs * 0.17, 5, 9);
    const cH = p.pot && s.V && hi > lo ? lcPotColor(lcNodeV(s, i, j, 'h') ?? 0, lo, hi) : ink;
    const cV = p.pot && s.V && hi > lo ? lcPotColor(lcNodeV(s, i, j, 'v') ?? 0, lo, hi) : ink;
    D.circle(g, X, Y, rr + 2.5, C('sheet'));
    D.line(g, X, Y - rr - 3, X, Y + rr + 3, cV, 2);
    g.save(); g.strokeStyle = cH; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(X - rr - 3, Y); g.lineTo(X - rr, Y); g.arc(X, Y, rr, Math.PI, 0); g.lineTo(X + rr + 3, Y); g.stroke(); g.restore();
  }
  if (s.tool === 'cross' && s.hoverNode) { const [i, j] = s.hoverNode; D.circle(g, L.X(i), L.Y(j), 9, null, rgba(C('accent'), 0.8), 2); }
  // オシロスコープの画面
  for (const P of s.parts) if (P.type === 'osc') lcDrawScope(g, s, P, L, st);
  // ブザーの音
  lcBuzz(s, p, r);
  // 電位の表示（カーソルの下の点）
  if (s.hoverNode && s.tool === 'select') {
    const [i, j] = s.hoverNode, v0 = lcNodeV(s, i, j), v = v0 !== null && Math.abs(v0) < 1e-9 ? 0 : v0;
    const txt = crs.has(lcKey(i, j)) ? `電位 左右 ${fmt(v, 3)} V／上下 ${fmt(lcNodeV(s, i, j, 'v'), 3)} V（交差）` : `電位 ${fmt(v, 3)} V`;
    if (v !== null) { D.circle(g, L.X(i), L.Y(j), 5, null, C('q-pot'), 2); D.text(g, txt, L.X(i) + 8, L.Y(j) - 8, { size: 11.5, weight: 700, color: C('q-pot'), bg: rgba(C('sheet'), 0.9) }); }
  }
  if (p.pot && s.V && hi > lo) D.text(g, `色：電位（青 ${fmt(lo, 2)} V → 赤 ${fmt(hi, 2)} V）`, 12, st.h - 10, { size: 11, color: C('ink-2'), bg: rgba(C('sheet'), 0.85) });
  const hint = LC_HINT[s.tool] || (LC_TYPES[s.tool] ? `「${LC_TYPES[s.tool].short}」：格子の辺をクリック、または点から点へドラッグして置く` : '');
  st.barLeft(hint);
  if (!s.parts.length) D.text(g, '左の部品を選んで、格子の上に回路を組み立てましょう', st.w / 2, st.h / 2, { size: 14, align: 'center', color: C('ink-2'), weight: 700 });
  if (s.toast && performance.now() < s.toast.until) {
    g.save(); g.font = `700 13px ${FONT}`; const tw = g.measureText(s.toast.text).width + 24; g.restore();
    D.rect(g, (st.w - tw) / 2, 30, tw, 28, rgba(C('ink'), 0.88)); D.text(g, s.toast.text, st.w / 2, 49, { size: 13, weight: 700, align: 'center', color: C('sheet') });
  }
}
function lcDrawNPN(g, s, p, P, L, sel, hov) {
  const t = lcTerms(P), cx = L.X(P.a[0]), cy = L.Y(P.a[1]), R = L.cs * 0.42, ink = C('ink'), d = P.flip ? 1 : -1;
  if (sel || hov) D.circle(g, cx, cy, R + 8, rgba(s.tool === 'del' && hov ? C('q-force') : C('accent'), sel ? 0.3 : 0.2));
  if (p.look !== 'sym') {
    const wc = Theme.dark ? '#7d8a96' : '#4a5560';
    for (const q of [t.B, t.C, t.E]) { const X = L.X(q[0]), Y = L.Y(q[1]); D.line(g, X, Y, cx, cy, 'rgba(0,0,0,0.25)', 5.2); D.line(g, X, Y, cx, cy, wc, 3.6); }
    g.save(); g.beginPath(); g.arc(cx, cy, R * 0.7, Math.PI * 0.5 - d * 0, Math.PI * 1.5); g.closePath();
    g.beginPath(); g.moveTo(cx - d * R * 0.15, cy - R * 0.7); g.arc(cx - d * R * 0.15, cy, R * 0.7, -Math.PI / 2, Math.PI / 2, d > 0); g.closePath();
    const gr = g.createLinearGradient(cx - R, cy - R, cx + R, cy + R); gr.addColorStop(0, '#5a6168'); gr.addColorStop(1, '#111417'); g.fillStyle = gr; g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1; g.stroke(); g.restore();
    D.text(g, P.pnp ? 'PNP' : 'NPN', cx - d * R * 0.45, cy + 3.5, { size: Math.max(8, R * 0.3), weight: 700, align: 'center', color: '#d9dde1' });
    const lab = (txt, x, y) => D.text(g, txt, x, y, { size: 10, align: 'center', color: C('ink-2') });
    lab('B', L.X(t.B[0]) + d * -2, L.Y(t.B[1]) - 8); lab('C', L.X(t.C[0]) + 10, L.Y(t.C[1]) + 4); lab('E', L.X(t.E[0]) + 10, L.Y(t.E[1]) + 4);
    if (p.vals) D.text(g, `β ${fmt(P.beta, 3)}`, cx - d * (R + 6), cy + R + 14, { size: 10.5, align: 'center', color: C('ink-2') });
  } else {
  D.circle(g, cx, cy, R, C('field'), ink, 1.6);
  const bx = cx + d * R * 0.35;
  D.line(g, L.X(t.B[0]), L.Y(t.B[1]), bx, cy, ink, 2);
  D.line(g, bx, cy - R * 0.5, bx, cy + R * 0.5, ink, 3);
  D.line(g, bx, cy - R * 0.22, cx - d * R * 0.35, cy - R * 0.62, ink, 2); D.line(g, cx - d * R * 0.35, cy - R * 0.62, L.X(t.C[0]), L.Y(t.C[1]), ink, 2);
  D.line(g, bx, cy + R * 0.22, cx - d * R * 0.35, cy + R * 0.62, ink, 2); D.line(g, cx - d * R * 0.35, cy + R * 0.62, L.X(t.E[0]), L.Y(t.E[1]), ink, 2);
  const ax = cx - d * R * 0.35, ay = cy + R * 0.62;
  if (P.pnp) D.arrow(g, ax + (bx - ax) * 0.25, ay + (cy + R * 0.22 - ay) * 0.25, bx + (ax - bx) * 0.2, cy + R * 0.22 + (ay - cy - R * 0.22) * 0.2, ink, 2, 8);
  else D.arrow(g, bx + (ax - bx) * 0.3, cy + R * 0.22 + (ay - cy - R * 0.22) * 0.3, ax, ay, ink, 2, 8);
  const lab = (txt, x, y) => D.text(g, txt, x, y, { size: 10, align: 'center', color: C('ink-2') });
  lab('B', L.X(t.B[0]) + d * -2, L.Y(t.B[1]) - 8); lab('C', L.X(t.C[0]) + 10, L.Y(t.C[1]) + 4); lab('E', L.X(t.E[0]) + 10, L.Y(t.E[1]) + 4);
  if (p.vals) D.text(g, `β ${fmt(P.beta, 3)}`, cx - d * (R + 6), cy + R + 14, { size: 10.5, align: 'center', color: C('ink-2') });
  }
  if (p.dots) {
    const st = P.st;
    for (const [k, q] of [['iC', t.C], ['iE', t.E], ['iB', t.B]]) {
      const cur = st[k] || 0; if (Math.abs(cur) < 2e-5) continue;
      const sp = Math.sign(cur) * clamp(Math.log10(Math.abs(cur) / 1e-5), 0, 6) * 16;
      const id = P.id + k; s.ph.set(id, ((s.ph.get(id) || 0) + sp * (s._fdt || 0)) % 1e6);
      ckDots(g, [[L.X(q[0]), L.Y(q[1])], [cx, cy]], s.ph.get(id), C('q-heat'), 14, (x, y) => Math.hypot(x - cx, y - cy) < R - 2);
    }
  }
}
/* 中心の点で置く部品の絵（部品に固定した向きで描き、文字だけはまっすぐ） */
function lcDrawMulti(g, s, p, P, L, sel, hov) {
  const t = lcTerms(P), cx = L.X(P.a[0]), cy = L.Y(P.a[1]), cs = L.cs, ink = C('ink'), real = p.look !== 'sym';
  const wc = real ? (Theme.dark ? '#7d8a96' : '#4a5560') : ink, rot = lcRotN(P), ca = Math.cos(rot * Math.PI / 2), sa = Math.sin(rot * Math.PI / 2);
  const W = (lx, ly) => [cx + (lx * ca - ly * sa) * cs, cy + (lx * sa + ly * ca) * cs];   // 部品の向きの座標（格子 1 つ ＝ 1）→ 画面
  const hl = rgba(s.tool === 'del' && hov ? C('q-force') : C('accent'), sel ? 0.28 : 0.18);
  if (sel || hov) { if (P.type === 'gnd') D.circle(g, cx, cy + cs * 0.25, cs * 0.42, hl); else { g.save(); g.fillStyle = hl; g.beginPath(); g.arc(cx, cy, cs * 1.08, 0, TAU); g.fill(); g.restore(); } }
  const path = (pts, col = wc, w = 2) => { g.save(); g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); pts.forEach(([x, y], i) => { const [X, Y] = W(x, y); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke(); g.restore(); };
  const lab = (txt, lx, ly, o = {}) => { const [X, Y] = W(lx, ly); D.text(g, txt, X, Y, Object.assign({ size: 10.5, align: 'center', base: 'middle', color: C('ink-2') }, o)); };
  const body = real ? (Theme.dark ? '#2a3036' : '#39414a') : C('field'), bodyLine = real ? '#11161a' : ink, onBody = real ? '#e8ecef' : ink;
  g.save(); g.translate(cx, cy); g.rotate(rot * Math.PI / 2); g.scale(cs, cs);
  const lw = 1 / cs;
  const shape = (draw, fill = body, line = bodyLine, w = 1.6) => { g.beginPath(); draw(); g.fillStyle = fill; g.fill(); g.strokeStyle = line; g.lineWidth = w * lw; g.stroke(); };
  if (P.type === 'pot') {
    const fy = P.flip ? 1 : -1, u = clamp((P.pos ?? 50) / 100, 0, 1), xw = -0.55 + 1.1 * u;
    g.restore();
    path([[-1, 0], [-0.55, 0]]); path([[0.55, 0], [1, 0]]);
    path([[0, fy], [0, fy * 0.62], [xw, fy * 0.62], [xw, fy * 0.3]]);
    g.save(); g.translate(cx, cy); g.rotate(rot * Math.PI / 2); g.scale(cs, cs);
    shape(() => g.rect(-0.55, -0.15, 1.1, 0.3), real ? '#d9c39a' : C('field'), real ? '#6b5530' : ink);
    /* つまみ（矢印） */
    g.beginPath(); g.moveTo(xw, fy * 0.17); g.lineTo(xw - 0.08, fy * 0.32); g.lineTo(xw + 0.08, fy * 0.32); g.closePath(); g.fillStyle = real ? C('q-force') : ink; g.fill();
    g.restore();
    if (p.vals) lab(`${lcFmtR(P.R)}・${fmt(P.pos ?? 50, 3)} %`, 0, -fy * 0.5, { bg: rgba(C('sheet'), 0.85) });
  } else if (P.type === 'sw2') {
    g.restore();
    path([[-1, 0], [-0.35, 0]]); path([[1, -1], [0.45, -1], [0.45, -0.42]]); path([[1, 1], [0.45, 1], [0.45, 0.42]]);
    const up = P.up !== false;
    path([[-0.35, 0], [0.45, up ? -0.42 : 0.42]], ink, 2.6);
    for (const [x, y] of [[-0.35, 0], [0.45, -0.42], [0.45, 0.42]]) { const [X, Y] = W(x, y); D.circle(g, X, Y, 3, C('sheet'), ink, 1.5); }
    if (p.vals) lab(up ? '上へ' : '下へ', -0.35, 0.45);
    g.save(); g.restore();
  } else if (P.type === 'opamp') {
    const ny = P.flip ? 1 : -1;
    g.restore();
    path([[-1, ny], [-0.8, ny], [-0.8, ny * 0.4], [-0.6, ny * 0.4]]); path([[-1, -ny], [-0.8, -ny], [-0.8, -ny * 0.4], [-0.6, -ny * 0.4]]); path([[0.62, 0], [1, 0]]);
    g.save(); g.translate(cx, cy); g.rotate(rot * Math.PI / 2); g.scale(cs, cs);
    shape(() => { g.moveTo(-0.6, -0.78); g.lineTo(-0.6, 0.78); g.lineTo(0.66, 0); g.closePath(); });
    g.restore();
    lab('−', -0.44, ny * 0.4, { size: 14, weight: 800, color: onBody }); lab('+', -0.44, -ny * 0.4, { size: 13, weight: 800, color: onBody });
    if (p.vals) lab(`±${fmt(P.Vs || 15, 3)} V`, 0.1, 1.05, { bg: rgba(C('sheet'), 0.85) });
  } else if (P.type === 'gate') {
    const n = LC_GATES[P.fn] || 2, inv = P.fn === 'NOT' || P.fn === 'NAND' || P.fn === 'NOR', orish = P.fn === 'OR' || P.fn === 'NOR' || P.fn === 'XOR';
    g.restore();
    if (n === 1) path([[-1, 0], [-0.5, 0]]); else { path([[-1, -1], [-0.78, -1], [-0.78, -0.35], [-0.5, -0.35]]); path([[-1, 1], [-0.78, 1], [-0.78, 0.35], [-0.5, 0.35]]); }
    const xo = P.fn === 'NOT' ? 0.38 : 0.6, xe = inv ? xo + 0.18 : xo;
    path([[xe, 0], [1, 0]]);
    g.save(); g.translate(cx, cy); g.rotate(rot * Math.PI / 2); g.scale(cs, cs);
    if (P.fn === 'NOT') shape(() => { g.moveTo(-0.5, -0.5); g.lineTo(-0.5, 0.5); g.lineTo(0.38, 0); g.closePath(); });
    else if (orish) {
      shape(() => { g.moveTo(-0.58, -0.6); g.quadraticCurveTo(0.2, -0.62, 0.6, 0); g.quadraticCurveTo(0.2, 0.62, -0.58, 0.6); g.quadraticCurveTo(-0.3, 0, -0.58, -0.6); });
      if (P.fn === 'XOR') { g.beginPath(); g.moveTo(-0.72, -0.6); g.quadraticCurveTo(-0.44, 0, -0.72, 0.6); g.strokeStyle = bodyLine; g.lineWidth = 1.6 * lw; g.stroke(); }
    } else shape(() => { g.moveTo(-0.5, -0.6); g.lineTo(0, -0.6); g.arc(0, 0, 0.6, -Math.PI / 2, Math.PI / 2); g.lineTo(-0.5, 0.6); g.closePath(); });
    if (inv) shape(() => g.arc(xo + 0.09, 0, 0.09, 0, TAU), C('sheet'), bodyLine);
    g.restore();
    lab(P.fn, P.fn === 'NOT' ? -0.18 : -0.05, 0, { size: P.fn.length > 3 ? 8.5 : 10, weight: 700, color: onBody });
    /* 出力が「1」のときは、出力の端子を赤く光らせる */
    const hi = (P.st.y || 0) > 0.5, [ox, oy] = W(1, 0);
    D.circle(g, ox, oy, 4.2, hi ? C('q-pos') : C('sheet'), hi ? C('q-pos') : C('ink-3'), 1.4);
  } else if (P.type === 'gnd') {
    g.restore();
    D.line(g, cx, cy, cx, cy + cs * 0.3, wc, 2);
    for (const [w, y] of [[0.28, 0.3], [0.18, 0.4], [0.08, 0.5]]) D.line(g, cx - cs * w, cy + cs * y, cx + cs * w, cy + cs * y, ink, 2.2);
  } else g.restore();
  /* 電流の点（端子 → 中心） */
  if (p.dots && P.st.tc) {
    for (const [k, cur] of Object.entries(P.st.tc)) {
      if (Math.abs(cur) < 2e-5 || !t[k]) continue;
      const sp = Math.sign(cur) * clamp(Math.log10(Math.abs(cur) / 1e-5), 0, 6) * 16, id = P.id + k;
      s.ph.set(id, ((s.ph.get(id) || 0) + sp * (s._fdt || 0)) % 1e6);
      ckDots(g, [[L.X(t[k][0]), L.Y(t[k][1])], [cx, cy]], s.ph.get(id), C('q-heat'), 14, (x, y) => Math.hypot(x - cx, y - cy) < cs * 0.6);
    }
  }
}
/* 定電流源の記号：円の中に電流の向きの矢印（a → b の向きに一定の電流を流す） */
function lcDrawIsrc(g, P, x1, y1, x2, y2, o) {
  const Lp = Math.hypot(x2 - x1, y2 - y1); if (Lp < 4) return;
  const ang = Math.atan2(y2 - y1, x2 - x1), ink = o.color || C('ink'), mid = Lp / 2, R = (o.size || 16) * 0.85;
  g.save(); g.translate(x1, y1); g.rotate(ang);
  D.line(g, 0, 0, mid - R, 0, o.wire || ink, 2); D.line(g, mid + R, 0, Lp, 0, o.wire || ink, 2);
  D.circle(g, mid, 0, R, C('field'), ink, 1.8);
  D.arrow(g, mid - R * 0.6, 0, mid + R * 0.62, 0, ink, 2, 7);
  g.restore();
}

/* 太陽電池・ブザー・オシロスコープ・検流計の記号（(x1,y1)→(x2,y2) の線分の上に描く） */
function lcSym2(g, P, x1, y1, x2, y2, o, cur) {
  const Lp = Math.hypot(x2 - x1, y2 - y1); if (Lp < 4) return;
  const ang = Math.atan2(y2 - y1, x2 - x1), ink = o.color || C('ink'), mid = Lp / 2, sz = o.size || 16;
  g.save(); g.translate(x1, y1); g.rotate(ang); g.lineCap = 'round';
  const lead = (a, b) => D.line(g, a, 0, b, 0, ink, 2);
  const upright = (fn, x, y) => { g.save(); g.translate(x, y); g.rotate(-ang); fn(); g.restore(); };
  if (P.type === 'push') {
    const hw = sz * 0.9, down = !!P.pressed, yb = down ? -3 : -sz * 0.55;
    lead(0, mid - hw); lead(mid + hw, Lp);
    D.circle(g, mid - hw, 0, 3, C('sheet'), ink, 1.5); D.circle(g, mid + hw, 0, 3, C('sheet'), ink, 1.5);
    D.line(g, mid - hw - 2, yb, mid + hw + 2, yb, ink, 2.4);
    D.line(g, mid, yb, mid, yb - sz * 0.6, ink, 2);
    g.save(); g.fillStyle = down ? C('accent') : C('sheet'); g.strokeStyle = ink; g.lineWidth = 1.6; g.beginPath(); g.rect(mid - sz * 0.45, yb - sz * 0.6 - 6, sz * 0.9, 6); g.fill(); g.stroke(); g.restore();
  } else if (P.type === 'clk') {
    const R = sz * 0.95, on = lcClk(P, o.t) > 0;
    lead(0, mid - R); lead(mid + R, Lp);
    D.circle(g, mid, 0, R, on ? mixHex(C('sheet'), C('q-pos'), 0.25) : C('field'), ink, 1.8);
    upright(() => {
      const w = R * 0.62, hh = R * 0.42;
      g.strokeStyle = ink; g.lineWidth = 1.6; g.lineJoin = 'round'; g.beginPath();
      g.moveTo(-w, hh); g.lineTo(-w / 2, hh); g.lineTo(-w / 2, -hh); g.lineTo(0, -hh); g.lineTo(0, hh); g.lineTo(w / 2, hh); g.lineTo(w / 2, -hh); g.lineTo(w, -hh); g.stroke();
    }, mid, 0);
    upright(() => D.text(g, '+', 0, 0, { size: 12, weight: 700, align: 'center', base: 'middle', color: C('q-pos') }), mid + R + 6, -9);
  } else if (P.type === 'solar') {
    const w = sz * 1.1, hh = sz * 0.8;
    lead(0, mid - w); lead(mid + w, Lp);
    D.rect(g, mid - w, -hh, 2 * w, 2 * hh, mixHex(C('sheet'), '#3b6fd8', 0.35), ink, 1.6);
    g.strokeStyle = rgba(C('sheet'), 0.85); g.lineWidth = 1; g.beginPath();
    for (let k = 1; k < 3; k++) { g.moveTo(mid - w + 2 * w * k / 3, -hh); g.lineTo(mid - w + 2 * w * k / 3, hh); }
    g.moveTo(mid - w, 0); g.lineTo(mid + w, 0); g.stroke();
    upright(() => { D.text(g, '+', 0, 0, { size: 12, weight: 800, align: 'center', base: 'middle', color: C('q-pos') }); }, mid - w - 7, -hh);
    const k = clamp(P.light / 100, 0, 1);
    if (k > 0.02) upright(() => {
      g.strokeStyle = rgba('#f5b301', 0.5 + 0.5 * k); g.lineWidth = 1.6;
      for (let a = 0; a < 5; a++) { const th = -Math.PI * (0.15 + 0.175 * a); g.beginPath(); g.moveTo(Math.cos(th) * (hh + 5), Math.sin(th) * (hh + 5)); g.lineTo(Math.cos(th) * (hh + 5 + 7 * k), Math.sin(th) * (hh + 5 + 7 * k)); g.stroke(); }
    }, mid, 0);
  } else if (P.type === 'buzzer') {
    const r = sz * 0.75;
    lead(0, mid - r); lead(mid + r, Lp);
    const on = Math.abs(cur) > 3e-3;
    upright(() => {
      g.beginPath(); g.arc(0, 2, r, Math.PI, 0); g.closePath(); g.fillStyle = on ? mixHex(C('sheet'), C('q-heat'), 0.35) : C('field'); g.fill(); g.strokeStyle = ink; g.lineWidth = 1.6; g.stroke();
      if (on) { g.strokeStyle = C('q-heat'); g.lineWidth = 1.5; for (const rr of [r + 4, r + 9]) { g.beginPath(); g.arc(0, 2, rr, -Math.PI * 0.4, -Math.PI * 0.15); g.stroke(); g.beginPath(); g.arc(0, 2, rr, -Math.PI * 0.85, -Math.PI * 0.6); g.stroke(); } }
    }, mid, 0);
  } else if (P.type === 'osc') {
    const w = sz * 0.95, hh = sz * 0.7;
    lead(0, mid - w); lead(mid + w, Lp);
    upright(() => { D.rect(g, -w, -hh, 2 * w, 2 * hh, '#10241c', ink, 1.6); g.strokeStyle = '#5dff9a'; g.lineWidth = 1.4; g.beginPath(); for (let i = 0; i <= 16; i++) { const u = -w * 0.75 + 1.5 * w * i / 16, vv = -hh * 0.45 * Math.sin(TAU * i / 16); i ? g.lineTo(u, vv) : g.moveTo(u, vv); } g.stroke(); }, mid, 0);
  } else if (P.type === 'galv') {
    const r = sz * 0.8;
    lead(0, mid - r); lead(mid + r, Lp);
    upright(() => {
      D.circle(g, 0, 0, r, C('field'), ink, 1.8);
      g.strokeStyle = ink; g.lineWidth = 1; for (let k = -2; k <= 2; k++) { const th = -Math.PI / 2 + k * Math.PI / 8; g.beginPath(); g.moveTo(Math.cos(th) * r * 0.62, r * 0.35 + Math.sin(th) * r * 0.62); g.lineTo(Math.cos(th) * r * 0.8, r * 0.35 + Math.sin(th) * r * 0.8); g.stroke(); }
      const u = clamp((P.st.gal || 0) / (P.fs * 1e-3), -1.2, 1.2), th = -Math.PI / 2 + u * Math.PI / 4;
      D.line(g, 0, r * 0.35, Math.cos(th) * r * 0.85, r * 0.35 + Math.sin(th) * r * 0.85, C('q-force'), 2);
      D.circle(g, 0, r * 0.35, 2, ink);
    }, mid, 0);
  }
  g.restore();
}
/* 変圧器：左に 1 次コイル、右に 2 次コイル、まん中に鉄心 */
function lcDrawXfmr(g, s, p, P, L, sel, hov) {
  const t = lcTerms(P), cx = L.X(P.a[0]), cy = L.Y(P.a[1]), cs = L.cs, ink = C('ink');
  if (sel || hov) { g.save(); g.fillStyle = rgba(s.tool === 'del' && hov ? C('q-force') : C('accent'), sel ? 0.25 : 0.16); g.fillRect(cx - cs * 1.15, cy - cs * 1.15, cs * 2.3, cs * 2.3); g.restore(); }
  const top = cy - cs * 0.78, bot = cy + cs * 0.78;
  const coil = (x, dir, n) => {
    const m = clamp(Math.round(Math.log2(n) * 1.6), 3, 12), hgt = (bot - top) / m;
    g.strokeStyle = ink; g.lineWidth = 1.9; g.beginPath(); g.moveTo(x, top);
    for (let k = 0; k < m; k++) g.arc(x, top + hgt * (k + 0.5), hgt / 2, -Math.PI / 2, Math.PI / 2, dir < 0);
    g.stroke();
  };
  const xl = cx - cs * 0.42, xr = cx + cs * 0.42;
  D.line(g, L.X(t.A1[0]), L.Y(t.A1[1]), xl, L.Y(t.A1[1]), ink, 2); D.line(g, xl, L.Y(t.A1[1]), xl, top, ink, 2);
  D.line(g, L.X(t.B1[0]), L.Y(t.B1[1]), xl, L.Y(t.B1[1]), ink, 2); D.line(g, xl, L.Y(t.B1[1]), xl, bot, ink, 2);
  D.line(g, L.X(t.A2[0]), L.Y(t.A2[1]), xr, L.Y(t.A2[1]), ink, 2); D.line(g, xr, L.Y(t.A2[1]), xr, top, ink, 2);
  D.line(g, L.X(t.B2[0]), L.Y(t.B2[1]), xr, L.Y(t.B2[1]), ink, 2); D.line(g, xr, L.Y(t.B2[1]), xr, bot, ink, 2);
  if (p.look !== 'sym') {
    g.save(); rrPath(g, cx - cs * 0.62, top - 8, cs * 1.24, bot - top + 16, 4); g.fillStyle = '#6b737b'; g.fill(); g.restore();
    g.save(); rrPath(g, cx - cs * 0.28, top + 4, cs * 0.56, bot - top - 8, 2); g.fillStyle = C('sheet'); g.fill(); g.restore();
    for (const [x, n] of [[xl, P.N1], [xr, P.N2]]) {
      const m = clamp(Math.round(Math.log2(n) * 1.6), 3, 12), w = cs * 0.26;
      g.save(); rrPath(g, x - w / 2, top, w, bot - top, 3); const cg = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); cg.addColorStop(0, '#8a4b1c'); cg.addColorStop(0.5, '#e6a25a'); cg.addColorStop(1, '#8a4b1c'); g.fillStyle = cg; g.fill(); g.clip();
      g.strokeStyle = 'rgba(80,40,10,0.55)'; g.lineWidth = 1; for (let k = 1; k < m * 2; k++) { const y = top + (bot - top) * k / (m * 2); g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x + w / 2, y + 1.5); g.stroke(); } g.restore();
    }
  } else {
  coil(xl, 1, P.N1); coil(xr, -1, P.N2);
  D.line(g, cx - 3, top - 4, cx - 3, bot + 4, ink, 2.2); D.line(g, cx + 3, top - 4, cx + 3, bot + 4, ink, 2.2);
  }
  if (p.vals) { D.text(g, `N₁ ${fmt(P.N1, 3)}`, xl - 6, cy + cs * 1.42, { size: 10.5, align: 'right', color: C('ink-2'), bg: rgba(C('sheet'), 0.85) }); D.text(g, `N₂ ${fmt(P.N2, 3)}`, xr + 6, cy + cs * 1.42, { size: 10.5, align: 'left', color: C('ink-2'), bg: rgba(C('sheet'), 0.85) }); }
  if (p.dots) {
    const st = P.st;
    for (const [cur, a, b, x] of [[st.i1, t.A1, t.B1, xl], [st.i2, t.A2, t.B2, xr]]) {
      if (Math.abs(cur) < 2e-5) continue;
      const sp = Math.sign(cur) * clamp(Math.log10(Math.abs(cur) / 1e-5), 0, 6) * 16, id = P.id + x;
      s.ph.set(id, ((s.ph.get(id) || 0) + sp * (s._fdt || 0)) % 1e6);
      ckDots(g, [[L.X(a[0]), L.Y(a[1])], [x, L.Y(a[1])], [x, L.Y(b[1])], [L.X(b[0]), L.Y(b[1])]], s.ph.get(id), C('q-heat'), 14, (px, py) => py > top - 1 && py < bot + 1);
    }
  }
}
/* オシロスコープの画面（部品の横に出す）。CH1（緑）＝ つないだ 2 点の電圧、CH2（黄）＝ 選んだ部品の電圧か電流。XY 表示では CH1 を横、CH2 をたてにとる */
function lcDrawScope(g, s, P, L, st) {
  const vert = P.a[0] === P.b[0], mx = (L.X(P.a[0]) + L.X(P.b[0])) / 2, my = (L.Y(P.a[1]) + L.Y(P.b[1])) / 2;
  const xy = P.mode === 'xy', two = !!(P.ch2 && lcGet(s, P.ch2));
  const W = xy ? 120 : 150, H = xy ? 120 : 92, foot = two ? 34 : 22;
  let x = vert ? mx + 22 : mx - W / 2, y = vert ? my - H / 2 : my - H - 22;
  x = clamp(x, 4, st.w - W - 4); y = clamp(y, 26, st.h - H - foot - 4);
  kitRound(g, x - 3, y - 3, W + 6, H + foot, 8, C('ink-3'), C('ink'), 1.2);
  g.fillStyle = '#0d1f18'; g.fillRect(x, y, W, H);
  const nx = xy ? 8 : 10;
  g.strokeStyle = 'rgba(93,255,154,.16)'; g.lineWidth = 1; g.beginPath();
  for (let k = 1; k < nx; k++) { g.moveTo(x + W * k / nx, y); g.lineTo(x + W * k / nx, y + H); }
  for (let k = 1; k < 8; k++) { g.moveTo(x, y + H * k / 8); g.lineTo(x + W, y + H * k / 8); }
  g.stroke();
  g.strokeStyle = 'rgba(93,255,154,.35)'; g.beginPath(); g.moveTo(x, y + H / 2); g.lineTo(x + W, y + H / 2); if (xy) { g.moveTo(x + W / 2, y); g.lineTo(x + W / 2, y + H); } g.stroke();
  const b = P.st.buf, tn = s.t;
  let m1 = 0, m2 = 0; for (let i = 0; i < b.length; i += 3) { m1 = Math.max(m1, Math.abs(b[i + 1])); if (Number.isFinite(b[i + 2])) m2 = Math.max(m2, Math.abs(b[i + 2])); }
  const cur2 = P.ch2q === 'i', u2 = cur2 ? 1000 : 1;   // 電流は mA で表す
  const div1 = P.vdiv > 0 ? P.vdiv : niceStep(Math.max(m1, 0.05) / 3.2), div2 = P.div2 > 0 ? P.div2 / u2 : niceStep(Math.max(m2 * u2, cur2 ? 0.05 : 0.05) / 3.2) / u2;
  const s1 = (H / 8) / div1, s2 = (H / 8) / div2;
  g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip(); g.lineWidth = 1.8;
  if (xy) {
    g.strokeStyle = '#5dff9a'; g.beginPath(); let first = true;
    const sx = (W / nx) / div1;
    for (let i = 0; i < b.length; i += 3) { if (!Number.isFinite(b[i + 2])) continue; const px = x + W / 2 + b[i + 1] * sx, py = y + H / 2 - b[i + 2] * s2; first ? g.moveTo(px, py) : g.lineTo(px, py); first = false; }
    g.stroke();
  } else {
    for (const [k, col, sc] of [[1, '#5dff9a', s1], [2, '#ffd54a', s2]]) {
      if (k === 2 && !two) continue;
      g.strokeStyle = col; g.beginPath(); let first = true;
      for (let i = 0; i < b.length; i += 3) { const v = b[i + k]; if (!Number.isFinite(v)) { first = true; continue; } const px = x + W * (1 - (tn - b[i]) / P.tw), py = y + H / 2 - v * sc; if (px < x - 2) continue; first ? g.moveTo(px, py) : g.lineTo(px, py); first = false; }
      g.stroke();
    }
  }
  g.restore();
  const unit2 = cur2 ? 'mA' : 'V';
  if (xy) { D.text(g, `よこ CH1 ${fmt(div1, 2)} V／目`, x + 2, y + H + 14, { size: 10, color: '#5dff9a' }); if (two) D.text(g, `たて CH2 ${fmt(div2 * u2, 2)} ${unit2}／目`, x + 2, y + H + 27, { size: 10, color: '#ffd54a' }); }
  else {
    D.text(g, `CH1 ${fmt(div1, 2)} V／目`, x + 2, y + H + 14, { size: 10, color: '#5dff9a' });
    D.text(g, `よこ ${fmt(P.tw / 10, 2)} s／目`, x + W - 2, y + H + 14, { size: 10, align: 'right', color: C('sheet') });
    if (two) D.text(g, `CH2 ${fmt(div2 * u2, 2)} ${unit2}／目 ${LC_TYPES[lcGet(s, P.ch2).type].short}`, x + 2, y + H + 27, { size: 10, color: '#ffd54a' });
  }
}
/* ブザーの音（「音を出す」がオンで、再生中だけ） */
function lcBuzz(s, p, r) {
  let amp = 0;
  if (p.sound && r.playing) for (const P of s.parts) if (P.type === 'buzzer') { const c = Math.abs(s.I.get(P.id) || 0); if (c > 3e-3) amp = Math.max(amp, clamp(c / 0.02, 0.2, 1)); }
  if (!amp && !s.buzz) return;
  const ac = audioCtx(); if (!ac) return;
  if (!s.buzz) { const o = ac.createOscillator(), gn = ac.createGain(); o.type = 'square'; o.frequency.value = 1500; gn.gain.value = 0; o.connect(gn).connect(ac.destination); o.start(); s.buzz = { o, gn }; }
  s.buzz.gn.gain.setTargetAtTime(amp * 0.035, ac.currentTime, 0.015);
}
function lcBuzzStop(s) { if (s && s.buzz) { try { s.buzz.o.stop(); s.buzz.o.disconnect(); } catch (e) { /* noop */ } s.buzz = null; } }
const lcFmtR = R => R >= 1e6 ? `${fmt(R / 1e6, 3)} MΩ` : R >= 1e3 ? `${fmt(R / 1e3, 3)} kΩ` : `${fmt(R, 3)} Ω`;
const lcFmtC = Cu => Cu >= 1e3 ? `${fmt(Cu / 1e3, 3)} mF` : `${fmt(Cu, 3)} μF`;
const lcFmtL = Lm => Lm >= 1e3 ? `${fmt(Lm / 1e3, 3)} H` : `${fmt(Lm, 3)} mH`;
const lcFmtI = I => I >= 1 ? `${fmt(I, 3)} A` : I >= 1e-3 ? `${fmt(I * 1e3, 3)} mA` : `${fmt(I * 1e6, 3)} μA`;

/* ----- 操作 ----- */
const LC_POINTER = {
  hover(s, p, w) {
    const n = lcNearNode(s, w);
    s.hoverNode = n && n.d < (s.lay ? s.lay.cs * (s.tool === 'cross' ? 0.35 : 0.22) : 10) ? n.ij : null;
    if (s.tool === 'select' || s.tool === 'del') { const P = lcHit(s, w); s.hover = P ? P.id : null; return P ? (s.tool === 'del' ? 'pointer' : 'grab') : ''; }
    s.hover = null;
    return 'crosshair';
  },
  down(s, p, w, r) {
    const tool = s.tool;
    if (tool === 'select') {
      const P = lcHit(s, w);
      if (!P) { s.sel = null; lcInspector(r); r.refreshSeries(); return false; }
      s.drag = { kind: 'move', id: P.id, start: lcNearNode(s, w).ij, moved: false, pushed: false, push: P.type === 'push' };
      /* 押しボタン：押している間だけつながる */
      if (P.type === 'push') { P.pressed = true; s.topo = null; }
      if (s.sel !== P.id) { s.sel = P.id; lcInspector(r); r.refreshSeries(); }
      return true;
    }
    if (tool === 'del') { const P = lcHit(s, w); if (P) lcDelete(r, P.id); return false; }
    const n = lcNearNode(s, w);
    if (tool === 'cross') { if (n && n.d < s.lay.cs * 0.35) lcToggleCross(r, n.ij); return false; }
    if (tool === 'npn') { if (n) { const P = lcPlace(r, 'npn', n.ij, n.ij); if (P) lcToast(s, 'トランジスタを置きました。B・C・E の点に導線をつなぎます'); } return false; }
    if (LC_MULTI.includes(tool)) {
      if (n) { const P = lcPlace(r, tool, n.ij, n.ij); if (P) lcToast(s, { pot: '可変抵抗器を置きました。つまみの位置は右の欄で変えられます', sw2: '切りかえスイッチを置きました。クリックで上・下を切りかえます', opamp: 'オペアンプを置きました。電源（±）は省略しています。アースも置きましょう', gate: '論理ゲートを置きました。入力が 2.5 V より高いと「1」です。アースも置きましょう', gnd: 'アースを置きました。ここが電位 0 V の基準です' }[tool]); }
      return false;
    }
    if (tool === 'xfmr') { if (n) { const P = lcPlace(r, 'xfmr', n.ij, n.ij); if (P) lcToast(s, '変圧器を置きました。左の 2 点に交流電源、右の 2 点に豆電球などをつなぎます'); } return false; }
    if (n && n.d < s.lay.cs * 0.3) { s.drag = { kind: tool === 'wire' ? 'wire' : 'place', from: n.ij, last: n.ij, to: null, moved: false, pushed: false }; return true; }
    const e = lcNearEdge(s, w);
    if (e) lcPlace(r, tool, e[0], e[1]);
    return false;
  },
  move(s, p, w, r) {
    const d = s.drag; if (!d) return;
    const n = lcNearNode(s, w); if (!n) return;
    if (d.kind === 'wire') {
      if (n.d > s.lay.cs * 0.42) return;
      const [i0, j0] = d.last, [i1, j1] = n.ij;
      if (Math.abs(i0 - i1) + Math.abs(j0 - j1) === 1) {
        if (!d.pushed) { lcPush(r); d.pushed = true; }
        const ax = j0 === j1 ? 'h' : 'v';
        if (!d.ids) d.ids = new Set();
        /* ほかの導線をまっすぐ横切ったら、その点は「交差（つながない）」にする */
        if (d.ax === ax && lcAutoCross(s, d.last, ax, d.ids)) { if (!d.crossed) lcToast(s, '導線が交差した所はつながりません（●でつなぐには「交差」の道具でクリック）'); d.crossed = true; }
        if (!s.parts.some(P => lcSameSpan(P, d.last, n.ij))) d.ids.add(lcAdd(s, 'wire', d.last, n.ij).id);
        d.ax = ax; d.last = n.ij; d.moved = true; s.topo = null;
      }
    } else if (d.kind === 'place') {
      const [i0, j0] = d.from; let [i1, j1] = n.ij;
      if (Math.abs(i1 - i0) >= Math.abs(j1 - j0)) j1 = j0; else i1 = i0;
      d.to = i1 === i0 && j1 === j0 ? null : [i1, j1];
    } else if (d.kind === 'move') {
      const P = lcGet(s, d.id); if (!P) return;
      const di = n.ij[0] - d.start[0], dj = n.ij[1] - d.start[1];
      if (!di && !dj) return;
      const pts = [P.a, P.b];
      if (pts.some(q => q[0] + di < 0 || q[0] + di > lcNX(s) || q[1] + dj < 0 || q[1] + dj > lcNY(s))) return;
      if (LC_NODEPART(P.type)) { const t = lcTerms(Object.assign({}, P, { a: [P.a[0] + di, P.a[1] + dj] })); if (Object.values(t).some(q => q[0] < 0 || q[0] > lcNX(s) || q[1] < 0 || q[1] > lcNY(s))) return; }
      if (!d.pushed) { lcPush(r); d.pushed = true; }
      if (d.push && P.pressed) { P.pressed = false; s.topo = null; }
      P.a = [P.a[0] + di, P.a[1] + dj]; P.b = [P.b[0] + di, P.b[1] + dj]; d.start = n.ij; d.moved = true; s.topo = null;
    }
  },
  up(s, p, w, r) {
    const d = s.drag; s.drag = null; if (!d) return;
    if (d.push) { const P = lcGet(s, d.id); if (P && P.pressed) { P.pressed = false; s.topo = null; } }
    if (d.kind === 'place') {
      if (d.to) lcPlace(r, s.tool, d.from, d.to);
      else { const e = lcNearEdge(s, w); if (e) lcPlace(r, s.tool, e[0], e[1]); }
    } else if (d.kind === 'wire' && !d.moved) {
      const e = lcNearEdge(s, w); if (e) lcPlace(r, 'wire', e[0], e[1]);
    } else if (d.kind === 'move' && !d.moved) {
      const P = lcGet(s, d.id);
      if (P && P.type === 'sw') { lcPush(r); P.on = !P.on; s.topo = null; lcInspector(r); }
      if (P && P.type === 'sw2') { lcPush(r); P.up = P.up === false; s.topo = null; lcInspector(r); }
    }
    if (d.kind !== 'move' || d.moved) r.refreshSeries();
  },
};

/* ----- 右の「選んだ部品」 ----- */
function lcInspector(r) {
  const box = r._lcIns; if (!box) return;
  const s = r.s;
  box.innerHTML = '';
  box.append(h('h2', { text: '選んだ部品' }));
  const P = lcGet(s, s.sel);
  if (!P) { box.append(h('p', { class: 'note', html: '「選ぶ・動かす」で部品をクリックすると、ここで値を変えられ、電圧と電流がグラフに出ます。' + (s.note ? `<br><br><b>この例題について</b><br>${s.note}` : '') })); return; }
  box.append(h('p', { class: 'ins-title', text: LC_TYPES[P.type].name }));
  let pushed = 0;
  const once = () => { const now = performance.now(); if (now - pushed > 900) lcPush(r); pushed = now; };
  const add = (q, v, f) => box.append(makeSlider(Object.assign({ key: uid('lc') }, q), v, x => { once(); f(x); }));
  const btn = (label, f, cls = 'btn small') => { const b = h('button', { type: 'button', class: cls, text: label }); b.onclick = () => { lcPush(r); f(); s.topo = null; lcInspector(r); }; return b; };
  const acts = [];
  switch (P.type) {
    case 'bat':
      add({ label: '起電力', sym: 'E', unit: 'V', min: 0, max: 24, step: 0.1 }, P.E, v => { P.E = v; s._shortWarned = false; });
      add({ label: '内部抵抗', sym: 'r', unit: 'Ω', min: 0, max: 10, step: 0.05 }, P.r, v => { P.r = v; });
      acts.push(btn('向きを反対にする', () => { [P.a, P.b] = [P.b, P.a]; }));
      break;
    case 'ac':
      add({ label: '電圧の最大値', sym: 'V_0', unit: 'V', min: 0, max: 24, step: 0.1 }, P.Vp, v => { P.Vp = v; });
      add({ label: '周波数', sym: 'f', unit: 'Hz', min: 0.1, max: 1000, log: true, step: 0.1 }, P.f, v => { P.f = v; });
      box.append(makeSeg({ key: uid('lc'), label: '波形', options: [{ label: '正弦波', value: 'sin' }, { label: '方形波', value: 'sq' }, { label: '三角波', value: 'tri' }] }, P.wave || 'sin', v => { lcPush(r); P.wave = v; }));
      box.append(h('p', { class: 'note', text: '周波数が高いときは、右の「時間の進み方」をゆっくりにすると見やすくなります。' }));
      break;
    case 'clk':
      add({ label: '電圧（高いとき）', sym: 'V', unit: 'V', min: 0, max: 12, step: 0.1 }, P.V, v => { P.V = v; });
      add({ label: '周波数', sym: 'f', unit: 'Hz', min: 0.1, max: 100, log: true, step: 0.1 }, P.f, v => { P.f = v; });
      add({ label: '高い時間の割合（デューティ比）', unit: '%', min: 5, max: 95, step: 1 }, P.duty ?? 50, v => { P.duty = v; });
      box.append(h('p', { class: 'note', text: '0 V と V を一定の間隔でくり返す電源です（＋ の記号の側が正極）。デジタル回路の「クロック」のように、回路を一定のリズムで動かします。' }));
      acts.push(btn('向きを反対にする', () => { [P.a, P.b] = [P.b, P.a]; }));
      break;
    case 'push':
      box.append(h('p', { class: 'note', text: '「選ぶ・動かす」でボタンを押している間だけ、電流が流れます。指（マウス）をはなすと切れます。' }));
      break;
    case 'solar':
      add({ label: '光の強さ', unit: '%', min: 0, max: 100, step: 1 }, P.light, v => { P.light = v; });
      add({ label: '直列につないだセルの数', unit: '枚', min: 1, max: 12, step: 1 }, P.cells, v => { P.cells = Math.round(v); });
      box.append(h('p', { class: 'note', text: `光 100 % で、つないだときに流せる最大の電流は約 0.25 A、何もつながないときの電圧はセル 1 枚あたり約 0.6 V です（＋ の記号の側が正極）。` }));
      acts.push(btn('向きを反対にする', () => { [P.a, P.b] = [P.b, P.a]; }));
      break;
    case 'buzzer':
      add({ label: '抵抗', sym: 'R', unit: 'Ω', min: 10, max: 2000, log: true, step: 1 }, P.R, v => { P.R = v; });
      box.append(h('p', { class: 'note', text: '3 mA 以上の電流が流れると鳴ります。右の「音を出す」をオンにすると、実際に音が出ます。' }));
      break;
    case 'xfmr':
      add({ label: '1 次コイルの巻数', sym: 'N_1', unit: '回', min: 10, max: 1000, log: true, step: 1 }, P.N1, v => { P.N1 = Math.round(v); });
      add({ label: '2 次コイルの巻数', sym: 'N_2', unit: '回', min: 10, max: 1000, log: true, step: 1 }, P.N2, v => { P.N2 = Math.round(v); });
      add({ label: '1 次コイルの自己インダクタンス', sym: 'L_1', unit: 'H', min: 0.1, max: 20, log: true, step: 0.1 }, P.L1, v => { P.L1 = v; });
      box.append(h('p', { class: 'note', text: '左の上下 2 点が 1 次コイル、右の上下 2 点が 2 次コイルの端子です。鉄心でつながった 2 つのコイルの磁束の変化で、2 次コイルに電圧が生じます（結合係数 0.999）。' }));
      break;
    case 'galv':
      add({ label: '針がふり切れる電流', unit: 'mA', min: 0.01, max: 100, log: true, step: 0.01 }, P.fs, v => { P.fs = v; });
      box.append(h('p', { class: 'note', text: '流れる向きで針が左右にふれる、とても感度のよい電流計です。電流が 0 のとき、針はまん中を指します。' }));
      break;
    case 'osc': {
      add({ label: '画面の横はばの時間', unit: 's', min: 0.001, max: 20, log: true, step: 0.001 }, P.tw, v => { P.tw = v; P.st.buf = []; });
      add({ label: 'CH1 の 1 目盛りの電圧（0 は自動）', unit: 'V', min: 0, max: 10, step: 0.1 }, P.vdiv, v => { P.vdiv = v; });
      const others = s.parts.filter(q => q.id !== P.id && q.type !== 'wire' && q.type !== 'gnd');
      const nm = q => { const same = s.parts.filter(z => z.type === q.type); return LC_TYPES[q.type].short + (same.length > 1 ? ` ${same.indexOf(q) + 1}` : ''); };
      box.append(makeSelect({ key: uid('lc'), label: 'CH2 で測る部品', options: [{ label: 'なし', value: '' }, ...others.map(q => ({ label: nm(q), value: q.id }))] }, P.ch2 && lcGet(s, P.ch2) ? P.ch2 : '', v => { lcPush(r); P.ch2 = v || undefined; P.st.buf = []; lcInspector(r); }));
      if (P.ch2 && lcGet(s, P.ch2)) {
        box.append(makeSeg({ key: uid('lc'), label: 'CH2 で測る量', options: [{ label: '電圧', value: 'v' }, { label: '電流', value: 'i' }] }, P.ch2q === 'i' ? 'i' : 'v', v => { lcPush(r); P.ch2q = v === 'i' ? 'i' : undefined; P.div2 = 0; P.st.buf = []; lcInspector(r); }));
        add({ label: `CH2 の 1 目盛り（0 は自動）`, unit: P.ch2q === 'i' ? 'mA' : 'V', min: 0, max: P.ch2q === 'i' ? 500 : 10, step: 0.1 }, P.div2 || 0, v => { P.div2 = v; });
        box.append(makeSeg({ key: uid('lc'), label: '表示', options: [{ label: '時間変化', value: 't' }, { label: 'XY（リサージュ図形）', value: 'xy' }] }, P.mode === 'xy' ? 'xy' : 't', v => { lcPush(r); P.mode = v === 'xy' ? 'xy' : undefined; }));
      }
      box.append(h('p', { class: 'note', text: 'CH1（緑）は、つないだ 2 点の電圧です（電圧計と同じように、ほとんど電流は流れません）。CH2（黄）には、ほかの部品の電圧か電流を出せます。電圧と電流の位相のずれ（コンデンサー・コイル）や、XY 表示でのリサージュ図形を調べられます。' }));
      break;
    }
    case 'res': add({ label: '抵抗値', sym: 'R', unit: 'Ω', min: 1, max: 1e6, log: true, step: 1 }, P.R, v => { P.R = v; }); break;
    case 'bulb':
      add({ label: '抵抗', sym: 'R', unit: 'Ω', min: 1, max: 100, step: 0.5 }, P.R, v => { P.R = v; });
      add({ label: '定格の電力（ちょうどよい明るさ）', sym: 'P', unit: 'W', min: 0.05, max: 5, log: true, step: 0.01 }, P.Pr, v => { P.Pr = v; });
      break;
    case 'led': {
      const seg = makeSeg({ key: uid('lc'), label: '色', options: Object.entries(LC_LED).map(([k, v]) => ({ label: `${v.name}（${v.Vf} V）`, value: k })) }, P.color, v => { lcPush(r); P.color = v; });
      box.append(seg);
      acts.push(btn('向きを反対にする', () => { [P.a, P.b] = [P.b, P.a]; }));
      break;
    }
    case 'diode': acts.push(btn('向きを反対にする', () => { [P.a, P.b] = [P.b, P.a]; })); break;
    case 'zener':
      add({ label: 'ツェナー電圧', sym: 'V_Z', unit: 'V', min: 2, max: 15, step: 0.1 }, P.Vz, v => { P.Vz = v; });
      acts.push(btn('向きを反対にする', () => { [P.a, P.b] = [P.b, P.a]; }));
      break;
    case 'cap':
      add({ label: '電気容量', sym: 'C', unit: 'μF', min: 1, max: 100000, log: true, step: 1 }, P.C, v => { P.C = v; });
      add({ label: 'はじめの電圧（はじめからで、この電圧にもどる）', sym: 'V_0', unit: 'V', min: -12, max: 12, step: 0.1 }, P.v0, v => { P.v0 = v; if (!r.playing || s.t === 0) P.st.v = v; });
      break;
    case 'coil':
      add({ label: '自己インダクタンス', sym: 'L', unit: 'mH', min: 1, max: 100000, log: true, step: 1 }, P.L, v => { P.L = v; });
      add({ label: '巻線の抵抗', sym: 'r', unit: 'Ω', min: 0, max: 50, step: 0.1 }, P.rL, v => { P.rL = v; });
      break;
    case 'motor':
      add({ label: 'コイルの抵抗', sym: 'R', unit: 'Ω', min: 0.5, max: 50, step: 0.5 }, P.R, v => { P.R = v; });
      box.append(h('p', { class: 'note', text: `回転数 ${fmt(Math.abs(P.st.w) * 60 / TAU, 3)} 回/分（はじめからで止まる）` }));
      break;
    case 'fuse':
      add({ label: '切れる電流', sym: 'I_max', unit: 'A', min: 0.05, max: 5, log: true, step: 0.01 }, P.Imax, v => { P.Imax = v; });
      if (P.blown) acts.push(btn('新しいヒューズに替える', () => { P.blown = false; P.st.over = 0; }));
      break;
    case 'sw': acts.push(btn(P.on ? 'スイッチを切る' : 'スイッチを入れる', () => { P.on = !P.on; }, 'btn small primary')); break;
    case 'npn':
      box.append(makeSeg({ key: uid('lc'), label: '種類', options: [{ label: 'NPN 形', value: false }, { label: 'PNP 形', value: true }] }, !!P.pnp, v => { lcPush(r); P.pnp = v || undefined; P.st.vbe = 0; P.st.vbc = 0; s.topo = null; lcInspector(r); }));
      add({ label: '電流増幅率', sym: 'β', unit: '', min: 10, max: 500, log: true, step: 1 }, P.beta, v => { P.beta = v; });
      if (P.pnp) box.append(h('p', { class: 'note', text: 'PNP 形は、エミッタからベースへ電流が流れ出すと、エミッタからコレクタへ大きな電流が流れます（NPN 形と電圧・電流の向きが反対）。' }));
      acts.push(btn('左右を反対にする（ベースを右に）', () => { P.flip = !P.flip; }));
      break;
    case 'pot':
      add({ label: '全体の抵抗', sym: 'R', unit: 'Ω', min: 10, max: 1e6, log: true, step: 1 }, P.R, v => { P.R = v; });
      add({ label: 'つまみの位置（左のはしから）', unit: '%', min: 0, max: 100, step: 1 }, P.pos ?? 50, v => { P.pos = v; });
      box.append(h('p', { class: 'note', text: `左はし〜つまみ ${lcFmtR(lcPotR(P)[0])}、つまみ〜右はし ${lcFmtR(lcPotR(P)[1])}。両はしにつなぐと分圧器（ポテンショメーター）、片方のはしとつまみにつなぐと抵抗の大きさを変えられる抵抗器になります。` }));
      acts.push(btn('90° 回す', () => { P.rot = (lcRotN(P) + 1) % 4; }));
      acts.push(btn('つまみを反対側にする', () => { P.flip = !P.flip; }));
      break;
    case 'sw2':
      acts.push(btn(P.up !== false ? '下の端子に切りかえる' : '上の端子に切りかえる', () => { P.up = P.up === false; }, 'btn small primary'));
      box.append(h('p', { class: 'note', text: '左の共通の端子を、右上か右下の端子のどちらかにつなぎます。「選ぶ・動かす」でクリックしても切りかわります。' }));
      acts.push(btn('90° 回す', () => { P.rot = (lcRotN(P) + 1) % 4; }));
      break;
    case 'isrc':
      add({ label: '電流', sym: 'I', unit: 'mA', min: 0.1, max: 1000, log: true, step: 0.1 }, P.I, v => { P.I = v; });
      box.append(h('p', { class: 'note', text: 'つないだ回路の抵抗に関係なく、矢印の向きに一定の電流を流す電源です（両はしの電圧は、回路に合わせて変わります）。何もつながないと、とても大きな電圧になります。' }));
      acts.push(btn('向きを反対にする', () => { [P.a, P.b] = [P.b, P.a]; }));
      break;
    case 'opamp':
      add({ label: '電源電圧（＋ と − の電源）', sym: 'V_s', unit: 'V', min: 1, max: 18, step: 0.5 }, P.Vs ?? 15, v => { P.Vs = v; });
      box.append(h('p', { class: 'note', text: '2 つの入力の電圧の差 V₊ − V₋ を 10 万倍して出力します（出力は ±Vs をこえません）。出力の電位は、アースを基準にした値です。抵抗で出力を − の入力にもどす（負帰還）と、増幅率が抵抗の比で決まる増幅回路になります。' }));
      acts.push(btn('90° 回す', () => { P.rot = (lcRotN(P) + 1) % 4; }));
      acts.push(btn('＋ と − の入力を入れかえる', () => { P.flip = !P.flip; }));
      break;
    case 'gate':
      box.append(makeSelect({ key: uid('lc'), label: '種類', options: Object.keys(LC_GATES).map(k => ({ label: LC_GATE_NAME[k], value: k })) }, P.fn || 'AND', v => { lcPush(r); P.fn = v; s.topo = null; lcInspector(r); }));
      box.append(h('p', { class: 'note', html: `入力の電圧が 2.5 V より高いと「1」、低いと「0」として、出力に 5 V（1）か 0 V（0）を出します。電位はアースが基準です。出力が 1 のとき、出力の端子が赤くなります。出力は入力の変化に少しおくれて（時定数 5 ms）変わるので、ゲートをつないだフリップフロップや発振回路も働きます。<br>${{ NOT: '出力 ＝ 入力の反対', AND: '2 つの入力が両方 1 のときだけ出力が 1', OR: 'どちらかの入力が 1 なら出力が 1', NAND: 'AND の反対', NOR: 'OR の反対', XOR: '2 つの入力がちがうときだけ出力が 1' }[P.fn || 'AND']}` }));
      acts.push(btn('90° 回す', () => { P.rot = (lcRotN(P) + 1) % 4; }));
      break;
    case 'gnd':
      box.append(h('p', { class: 'note', text: 'ここを電位 0 V の基準にします。いくつ置いても、すべてのアースはつながっていると考えます（オペアンプや論理ゲートの電源の基準もアースです）。' }));
      break;
  }
  if (P.st && P.st.dead) acts.push(btn('新しい部品に替える', () => { P.st.dead = false; P.st.over = 0; }));
  acts.push(btn('この部品を取り除く', () => { s.parts = s.parts.filter(q => q.id !== P.id); s.sel = null; r.refreshSeries(); }, 'btn small quiet'));
  box.append(h('div', { class: 'actions', style: { marginTop: '8px' } }, ...acts));
}
function lcSelName(s) { const P = lcGet(s, s.sel); return P ? LC_TYPES[P.type].short : '—'; }

defineSim({
  id: 'LABC', title: 'ラボ（電気回路）',
  layoutClass: 'lab', world: false, tools: [], speeds: [0.25, 0.5, 1, 2], maxSteps: 400,
  timeScale: p => p.tsc, dt: p => 1e-3 * p.tsc, clockDigits: 3,
  params: [
    { key: 'tsc', label: '時間の進み方', type: 'select', value: 1, group: '表示', options: [{ label: '実際の速さ', value: 1 }, { label: '10 倍ゆっくり', value: 0.1 }, { label: '100 倍ゆっくり', value: 0.01 }, { label: '1000 倍ゆっくり', value: 0.001 }], resample: true },
    { key: 'look', label: '部品の見た目', type: 'seg', value: 'real', group: '表示', options: [{ label: '実物', value: 'real' }, { label: '回路図の記号', value: 'sym' }] },
    { key: 'dots', label: '電流を動く点で表示', type: 'check', value: true, group: '表示' },
    { key: 'pot', label: '導線の電位を色で表す', type: 'check', value: false, group: '表示' },
    { key: 'vals', label: '部品の値を表示', type: 'check', value: true, group: '表示' },
    { key: 'sound', label: '音を出す（ブザー）', type: 'check', value: false, group: '表示' },
    { key: 'board', label: '盤面の広さ', type: 'select', value: 's', group: '盤面', options: [{ label: '標準（16 × 9）', value: 's' }, { label: '広い（24 × 13）', value: 'm' }, { label: 'とても広い（32 × 18）', value: 'l' }] },
  ],
  groupHints: { '表示': '点の速さは電流の大きさの目安です（対数の目盛り）' },
  graph: { x: 't', y: 'V', table: { x: 'V', y: 'I', fit: 'none' } },
  init(p, r) {
    if (r.s && r.s.parts) {
      const s = r.s;
      for (const P of s.parts) lcResetPart(P);
      s.topo = null; s.V = null; s.I = new Map(); s.wI = new Map(); s._shortWarned = false;
      return s;
    }
    const s = lcWorld(); s.t = 0;
    lcLoadPreset({ s, p, graphCfg: r.graphCfg }, 'empty', true);
    return s;
  },
  mount(r) {
    const pal = h('nav', { class: 'palette', 'aria-label': '部品と道具' });
    r._lcBtns = [];
    for (const [group, list] of LC_TOOLS) {
      pal.append(h('h2', { text: group }));
      const grid = h('div', { class: 'pal-grid' + (group === '道具' ? '' : ' two') });
      for (const [k, label] of list) {
        const b = h('button', { type: 'button', class: 'pal-item', 'data-tool': k, 'aria-pressed': String(k === 'select'), html: `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">${LC_ICON[k]}</svg><span>${label}</span>` });
        b.onclick = () => lcSetTool(r, k);
        grid.append(b); r._lcBtns.push(b);
      }
      if (group === '道具') {
        r._lcUndo = h('button', { type: 'button', class: 'pal-item undo', disabled: true, html: '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M7 5L3 9l4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M3.5 9H12a5 5 0 0 1 0 10H9" fill="none" stroke="currentColor" stroke-width="1.8"/></svg><span>元に戻す</span>' });
        r._lcUndo.onclick = () => lcUndo(r);
        grid.append(r._lcUndo);
      }
      pal.append(grid);
    }
    pal.append(h('h2', { text: '例題から始める' }));
    const pl = h('div', { class: 'preset-list' });
    for (const [k, v] of Object.entries(LC_PRESETS)) {
      const b = h('button', { type: 'button', class: 'pal-item preset', text: v.name });
      b.onclick = () => { lcLoadPreset(r, k); r.reset(); };
      pl.append(b);
    }
    pal.append(pl);
    r.root.prepend(pal);
    r._lcKey = e => {
      if (!r.alive || e.target.closest('input,textarea,select,[contenteditable]')) return;
      const s = r.s;
      if ((e.key === 'Delete' || e.key === 'Backspace') && lcGet(s, s.sel)) { e.preventDefault(); lcDelete(r, s.sel); }
      else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); lcUndo(r); }
      else if (e.key === 'Escape') { s.drag = null; lcSetTool(r, 'select'); }
    };
    document.addEventListener('keydown', r._lcKey);
  },
  destroy(s, p, r) { document.removeEventListener('keydown', r._lcKey); lcBuzzStop(s); },
  onParam(key, s, p, r, old) {
    if (key === 'sound' && p.sound) { const ac = audioCtx(); if (ac && ac.state === 'suspended') ac.resume(); }
    if (key === 'board') {
      const B = LC_BOARDS[p.board] || LC_BOARDS.s;
      const out = s.parts.some(P => [P.a, P.b, ...(LC_NODEPART(P.type) ? Object.values(lcTerms(P)) : [])].some(q => q[0] > B[0] || q[1] > B[1]));
      if (out) { r.setParamValue('board', old); lcToast(s, '部品が盤面の外に出てしまうので、小さくできません'); return; }
      lcPush(r); s.board = B.slice(); s.topo = null;
    }
  },
  panelExtra(panel, r) { r._lcIns = h('section', { class: 'inspector' }); panel.append(r._lcIns); lcInspector(r); },
  panelBottom(panel, r) {
    const ta = h('textarea', { class: 'lab-io', id: uid('lc-io'), 'aria-label': '回路のデータ（JSON）', spellcheck: 'false' });
    const msg = h('p', { class: 'note' });
    const bOut = h('button', { type: 'button', class: 'btn small', text: '回路を書き出す' });
    bOut.onclick = () => { const txt = JSON.stringify(lcToJSON(r.s)); ta.value = txt; ta.focus(); ta.select(); try { navigator.clipboard.writeText(txt).then(() => { msg.textContent = '書き出してコピーしました。'; }, () => { msg.textContent = '書き出しました。選択された文字をコピーしてください。'; }); } catch (e) { msg.textContent = '書き出しました。選択された文字をコピーしてください。'; } };
    const bIn = h('button', { type: 'button', class: 'btn small', text: '読み込む' });
    bIn.onclick = () => { let data; try { data = JSON.parse(ta.value); } catch (e) { msg.textContent = '読み込めませんでした。書き出した文字をそのまま貼りつけてください。'; return; } lcPush(r); lcFromJSON(r.s, data); r.setParamValue('board', lcBoardKey(r.s)); r.reset(); lcInspector(r); msg.textContent = '読み込みました。'; };
    const bClr = h('button', { type: 'button', class: 'btn small quiet', text: '台を空にする' });
    bClr.onclick = () => { lcPush(r); r.s.parts = []; r.s.cross = []; r.s.sel = null; r.s.note = ''; r.s.topo = null; r.refreshSeries(); lcInspector(r); lcToast(r.s, '空にしました。「元に戻す」で取り消せます'); };
    panel.append(h('section', {}, h('h2', { text: '保存と共有' }), h('div', { class: 'actions' }, bOut, bIn, bClr), ta, msg));
  },
  update(s, p, dt) { lcStep(s, p, dt, s.t); },
  draw(g, s, p, st, r) { lcDraw(g, s, p, st, r); },
  pointer: LC_POINTER,
  readouts(s, p) {
    const P = lcGet(s, s.sel);
    let Pin = 0; for (const q of s.parts) if (q.type === 'bat' || q.type === 'ac' || q.type === 'clk' || q.type === 'solar') Pin -= lcVolt(s, q) * lcCur(s, q);
    const out = [{ label: '電源が送り出す電力', sym: 'P', v: Pin, unit: 'W', sig: 3 }];
    if (!P) return out;
    const v = lcVolt(s, P), I = lcCur(s, P);
    out.push({ label: '選んだ部品', text: LC_TYPES[P.type].short });
    if (P.type === 'opamp') {
      const d = lcTV(s, P, 'Pp') - lcTV(s, P, 'N');
      out.push({ label: '＋ 入力の電位', sym: 'V_+', v: lcTV(s, P, 'Pp'), unit: 'V', sig: 4 }, { label: '− 入力の電位', sym: 'V_−', v: lcTV(s, P, 'N'), unit: 'V', sig: 4 }, { label: '入力の電圧の差 V₊ − V₋', v: d * 1000, unit: 'mV', sig: 3 }, { label: '出力の電位', sym: 'V_out', v: lcTV(s, P, 'O'), unit: 'V', sig: 4 }, { label: '出力の電流', v: -I * 1000, unit: 'mA', sig: 3 });
      return out;
    }
    if (P.type === 'gate') {
      const t = lcTerms(P), bit = nm => (t[nm] ? (lcTV(s, P, nm) > LC_VH / 2 ? '1' : '0') + `（${fmt(lcTV(s, P, nm), 3)} V）` : null);
      out.push({ label: '入力 A', text: bit('I1') });
      if (t.I2) out.push({ label: '入力 B', text: bit('I2') });
      out.push({ label: '出力', text: bit('O') });
      return out;
    }
    if (P.type === 'gnd') return out;
    if (P.type === 'pot') { const [R1, R2] = lcPotR(P); out.push({ label: '左はし〜つまみの電圧', v: lcTV(s, P, 'A') - lcTV(s, P, 'W'), unit: 'V', sig: 3 }, { label: 'つまみ〜右はしの電圧', v: lcTV(s, P, 'W') - lcTV(s, P, 'B'), unit: 'V', sig: 3 }, { label: '左はし〜つまみの抵抗', v: R1, unit: 'Ω', sig: 3 }, { label: 'つまみ〜右はしの抵抗', v: R2, unit: 'Ω', sig: 3 }); }
    out.push({ label: P.type === 'npn' ? 'コレクタとエミッタの間の電圧' : P.type === 'sw2' ? 'スイッチの両はしの電圧' : '部品の両端の電圧', sym: 'V', v, unit: 'V', sig: 3 });
    if (P.type === 'npn') {
      out.push({ label: 'ベース電流', sym: 'I_B', v: (P.st.iB || 0) * 1000, unit: 'mA', sig: 3 }, { label: 'コレクタ電流', sym: 'I_C', v: (P.st.iC || 0) * 1000, unit: 'mA', sig: 3 });
      if (Math.abs(P.st.iB) > 1e-7) out.push({ label: '電流の比 I_C／I_B', v: P.st.iC / P.st.iB, sig: 3 });
    } else if (P.type !== 'xfmr') out.push({ label: '部品を流れる電流', sym: 'I', v: I * 1000, unit: 'mA', sig: 3 }, { label: P.type === 'solar' ? '取り出している電力' : '消費電力', sym: 'P', v: Math.abs(v * I), unit: 'W', sig: 3 });
    if (P.type === 'xfmr') {
      const V1 = Math.sqrt(P.st.vq), V2 = Math.sqrt(P.st.v2q), I1 = Math.sqrt(P.st.iq), I2 = Math.sqrt(P.st.i2q);
      out.push({ label: '1 次コイルの電圧（実効値）', sym: 'V_1', v: V1, unit: 'V', sig: 3 }, { label: '2 次コイルの電圧（実効値）', sym: 'V_2', v: V2, unit: 'V', sig: 3 },
        { label: '電圧の比 V₂／V₁', v: V1 > 1e-6 ? V2 / V1 : NaN, sig: 3 }, { label: '巻数の比 N₂／N₁', v: P.N2 / P.N1, sig: 3 },
        { label: '1 次コイルの電流（実効値）', sym: 'I_1', v: I1 * 1000, unit: 'mA', sig: 3 }, { label: '2 次コイルの電流（実効値）', sym: 'I_2', v: I2 * 1000, unit: 'mA', sig: 3 });
    }
    if (s.parts.some(q => q.type === 'ac') && P.type !== 'xfmr' && P.type !== 'npn') out.push({ label: '電圧の実効値', v: Math.sqrt(P.st.vq || 0), unit: 'V', sig: 3 }, { label: '電流の実効値', v: Math.sqrt(P.st.iq || 0) * 1000, unit: 'mA', sig: 3 });
    if (P.type === 'cap') out.push({ label: 'たくわえた電気量 CV', sym: 'Q', v: P.C * 1e-6 * v * 1000, unit: 'mC', sig: 3 }, { label: '静電エネルギー ½CV²', v: 0.5 * P.C * 1e-6 * v * v, unit: 'J', sig: 3 });
    if (P.type === 'coil') out.push({ label: '磁場のエネルギー ½LI²', v: 0.5 * P.L * 1e-3 * I * I, unit: 'J', sig: 3 });
    if (P.type === 'motor') out.push({ label: '回転数', v: Math.abs(P.st.w) * 60 / TAU, unit: '回/分', sig: 3 }, { label: '逆起電力', v: P.k * P.st.w, unit: 'V', sig: 3 });
    return out;
  },
  readNote: '電流の向きは、部品の1つ目の端から2つ目の端へ向かう向きを正とします。',
  series: (p, s) => [
    { key: 'V', label: '選んだ部品の電圧', sym: 'V', unit: 'V', get: s2 => { const P = lcGet(s2, s2.sel); return P ? lcVolt(s2, P) : NaN; } },
    ...(s && lcGet(s, s.sel) && lcGet(s, s.sel).type === 'xfmr' ? [{ key: 'V2', label: '2 次コイルの電圧', sym: 'V_2', unit: 'V', color: 'q-mom', get: s2 => { const P = lcGet(s2, s2.sel); return P && P.type === 'xfmr' ? P.st.v2 : NaN; } }] : []),
    { key: 'I', label: '選んだ部品の電流', sym: 'I', unit: 'mA', color: 'q-force', get: s2 => { const P = lcGet(s2, s2.sel); if (!P) return NaN; if (LC_WIRELIKE(P.type)) lcWireCurrents(s2); return (P.type === 'npn' ? P.st.iC || 0 : lcCur(s2, P)) * 1000; } },
    { key: 'P', label: '選んだ部品の電力', sym: 'P', unit: 'W', get: s2 => { const P = lcGet(s2, s2.sel); return P ? Math.abs(lcVolt(s2, P) * lcCur(s2, P)) : NaN; } },
  ],
  columns: () => [
    { key: 'part', label: '部品', get: s => lcSelName(s) },
    { key: 'V', label: '電圧', sym: 'V', unit: 'V', get: s => { const P = lcGet(s, s.sel); return P ? lcVolt(s, P) : NaN; }, sig: 3 },
    { key: 'I', label: '電流', sym: 'I', unit: 'mA', get: s => { const P = lcGet(s, s.sel); return P ? lcCur(s, P) * 1000 : NaN; }, sig: 3 },
    { key: 'Vrms', label: '電圧の実効値', unit: 'V', get: s => { const P = lcGet(s, s.sel); return P ? Math.sqrt(P.st.vq || 0) : NaN; }, sig: 3 },
    { key: 'Irms', label: '電流の実効値', unit: 'mA', get: s => { const P = lcGet(s, s.sel); return P ? Math.sqrt(P.st.iq || 0) * 1000 : NaN; }, sig: 3 },
    { key: 'f', label: '電源の周波数', sym: 'f', unit: 'Hz', get: s => { const P = s.parts.find(q => q.type === 'ac'); return P ? P.f : NaN; }, sig: 3 },
  ],
});

/* ===== 実物の見た目（「表示：実物」）。(x1,y1)→(x2,y2) の格子の辺の上に部品の絵を描く ===== */
const LC_BAND = ['#111111', '#8b4513', '#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa', '#9e9e9e', '#fafafa'];
function lcBands(R) {
  const e = Math.floor(Math.log10(Math.max(1, R))), d = Math.round(R / Math.pow(10, e - 1));
  const d1 = Math.floor(d / 10) % 10, d2 = d % 10, mul = clamp(e - 1, 0, 9);
  return [LC_BAND[d1], LC_BAND[d2], LC_BAND[mul], '#d4af37'];
}
function ckReal(g, type, x1, y1, x2, y2, o = {}) {
  const L = Math.hypot(x2 - x1, y2 - y1); if (L < 4) return;
  const ang = Math.atan2(y2 - y1, x2 - x1), mid = L / 2, sz = o.size || Math.min(18, L * 0.32);
  const wcol = o.wire || '#4a5560';
  g.save(); g.translate(x1, y1); g.rotate(ang); g.lineCap = 'round'; g.lineJoin = 'round';
  const lead = (a, b) => { if (b - a < 0.5) return; D.line(g, a, 0, b, 0, 'rgba(0,0,0,0.25)', 5.2); D.line(g, a, 0, b, 0, wcol, 3.6); D.line(g, a, -0.8, b, -0.8, 'rgba(255,255,255,0.3)', 0.9); };
  const metal = (a, b) => D.line(g, a, 0, b, 0, '#9aa1a8', 1.8);
  const upright = (fn, x, y) => { g.save(); g.translate(x, y); g.rotate(-ang); fn(); g.restore(); };
  const glow = (x, y, rad, col, k) => { if (k <= 0.02) return; const gr = g.createRadialGradient(x, y, 1, x, y, rad); gr.addColorStop(0, rgba(col, 0.85 * Math.min(1, k))); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill(); };
  const capsule = (a, b, hh, c0, c1, edge) => { rrPath(g, a, -hh, b - a, 2 * hh, hh); const gr = g.createLinearGradient(0, -hh, 0, hh); gr.addColorStop(0, c0); gr.addColorStop(0.35, mixHex(c0, '#ffffff', 0.35)); gr.addColorStop(1, c1); g.fillStyle = gr; g.fill(); g.strokeStyle = edge; g.lineWidth = 1; g.stroke(); };
  switch (type) {
    case 'wire': lead(0, L); break;
    case 'res': case 'heater': {
      const hw = sz * 1.0, hh = sz * 0.34;
      lead(0, mid - hw - 4); lead(mid + hw + 4, L); metal(mid - hw - 4, mid - hw); metal(mid + hw, mid + hw + 4);
      if (type === 'heater') glow(mid, 0, sz * 2, '#ff6a1f', clamp(o.heat, 0, 1));
      capsule(mid - hw, mid + hw, hh, type === 'heater' ? mixHex('#e8d2a6', '#ff7a2f', clamp(o.heat, 0, 1)) : '#e8d2a6', '#b89a66', '#8a7350');
      (o.bands || lcBands(1000)).forEach((c, i) => D.rect(g, mid - hw * 0.6 + i * hw * (i === 3 ? 0.36 : 0.3), -hh + 1, hw * 0.13, 2 * hh - 2, c));
      break;
    }
    case 'bulb': {
      const k = o.glow || 0, r = sz * 0.62;
      lead(0, mid - r * 0.6); lead(mid + r * 0.6, L);
      upright(() => {
        glow(0, -r * 0.5, r * 3.6, '#ffd34d', k);
        g.save(); rrPath(g, -r * 0.75, r * 0.15, r * 1.5, r * 0.75, 2); g.fillStyle = '#7b6a55'; g.fill(); g.restore();
        g.save(); rrPath(g, -r * 0.48, -r * 0.2, r * 0.96, r * 0.4, 1.5); const mg = g.createLinearGradient(-r * 0.5, 0, r * 0.5, 0); mg.addColorStop(0, '#8d949b'); mg.addColorStop(0.45, '#eef1f3'); mg.addColorStop(1, '#7c838a'); g.fillStyle = mg; g.fill(); g.restore();
        const gr = g.createRadialGradient(-r * 0.3, -r * 1.2, 1, 0, -r * 0.9, r); if (k > 0.05) { gr.addColorStop(0, '#fffdf0'); gr.addColorStop(1, rgba('#ffd34d', 0.55 + 0.4 * Math.min(1, k))); } else { gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(190,210,225,0.6)'); }
        g.beginPath(); g.arc(0, -r * 0.9, r * 0.8, Math.PI * 0.75, Math.PI * 2.25); g.closePath(); g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(70,90,110,0.8)'; g.lineWidth = 1; g.stroke();
        g.strokeStyle = k > 0.05 ? mixHex('#d9480f', '#fff6c8', Math.min(1, k)) : '#666'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-r * 0.3, -r * 0.25); g.lineTo(-r * 0.3, -r * 0.9); for (let i = 1; i <= 6; i++) g.lineTo(-r * 0.3 + i * r * 0.1, -r * 0.9 + (i % 2 ? -r * 0.12 : 0)); g.lineTo(r * 0.3, -r * 0.25); g.stroke();
      }, mid, 0);
      break;
    }
    case 'diode': case 'zener': {
      const d = o.dir || 1, hw = sz * 0.8, hh = sz * 0.3;
      lead(0, mid - hw - 3); lead(mid + hw + 3, L); metal(mid - hw - 3, mid - hw); metal(mid + hw, mid + hw + 3);
      capsule(mid - hw, mid + hw, hh, type === 'zener' ? '#e8833a' : '#2b2f33', type === 'zener' ? '#a85a1f' : '#111', '#000');
      const bx = d > 0 ? mid + hw * 0.55 : mid - hw * 0.75; D.rect(g, bx, -hh + 1, hw * 0.2, 2 * hh - 2, '#d9dde1');
      break;
    }
    case 'led': {
      const k = o.glow || 0, col = o.ledColor || '#ff3b30', r = sz * 0.55;
      lead(0, mid - r); lead(mid + r, L);
      glow(mid, 0, sz * 2.8, col, k);
      upright(() => {
        D.circle(g, 0, 0, r * 1.12, mixHex(col, '#000000', 0.25));
        const gr = g.createRadialGradient(-r * 0.35, -r * 0.35, 1, 0, 0, r); gr.addColorStop(0, k > 0.05 ? '#ffffff' : mixHex(col, '#ffffff', 0.55)); gr.addColorStop(1, k > 0.05 ? col : mixHex(col, '#000000', 0.3));
        D.circle(g, 0, 0, r, gr); g.globalAlpha = k > 0.05 ? 1 : 0.8; D.circle(g, -r * 0.35, -r * 0.35, r * 0.25, 'rgba(255,255,255,0.7)'); g.globalAlpha = 1;
      }, mid, 0);
      /* 向き（足の長い方が＋）：＋側に小さな印 */
      const d = o.dir || 1; upright(() => D.text(g, '+', 0, 0, { size: 10, weight: 800, align: 'center', base: 'middle', color: C('q-pos') }), d > 0 ? mid - r - 6 : mid + r + 6, -r - 2);
      break;
    }
    case 'cap': {
      const r = sz * 0.62;
      lead(0, mid - r); lead(mid + r, L);
      upright(() => {
        D.circle(g, 0, 0, r, '#2a4f8f', '#152a4f', 1);
        D.circle(g, 0, 0, r * 0.78, '#c9d0d6', '#7f878e', 0.8);
        g.strokeStyle = '#7f878e'; g.lineWidth = 1; g.beginPath(); g.moveTo(-r * 0.45, 0); g.lineTo(r * 0.45, 0); g.moveTo(0, -r * 0.45); g.lineTo(0, r * 0.45); g.stroke();
        g.save(); g.beginPath(); g.arc(0, 0, r, Math.PI * 0.2, Math.PI * 0.8); g.strokeStyle = '#d6dde6'; g.lineWidth = 2.4; g.stroke(); g.restore();
      }, mid, 0);
      if (o.charge) { const q = clamp(o.charge, -1, 1); upright(() => D.text(g, q > 0 ? '+' : '−', 0, 0, { size: 11, weight: 800, align: 'center', base: 'middle', color: C(q > 0 ? 'q-pos' : 'q-neg') }), mid - r - 7, -r); upright(() => D.text(g, q > 0 ? '−' : '+', 0, 0, { size: 11, weight: 800, align: 'center', base: 'middle', color: C(q > 0 ? 'q-neg' : 'q-pos') }), mid + r + 7, -r); }
      break;
    }
    case 'coil': {
      const hw = sz * 1.1, hh = sz * 0.5;
      lead(0, mid - hw); lead(mid + hw, L);
      g.save(); rrPath(g, mid - hw - 2, -hh * 0.55, 2 * hw + 4, hh * 1.1, 2); g.fillStyle = '#7d868e'; g.fill(); g.restore();
      for (let k = 0; k < 9; k++) { const x = mid - hw + 2 + k * (2 * hw - 4) / 8; g.save(); rrPath(g, x - 2.2, -hh, 4.4, 2 * hh, 2); const cg = g.createLinearGradient(x - 2.2, 0, x + 2.2, 0); cg.addColorStop(0, '#8a4b1c'); cg.addColorStop(0.5, '#e6a25a'); cg.addColorStop(1, '#8a4b1c'); g.fillStyle = cg; g.fill(); g.restore(); }
      break;
    }
    case 'bat': {
      const d = o.dir || 1, hw = sz * 1.15, hh = sz * 0.55;
      lead(0, mid - hw - 3); lead(mid + hw + 3, L);
      g.save(); if (d < 0) { g.translate(L, 0); g.scale(-1, 1); }
      capsule(mid - hw, mid + hw, hh, '#2e7d32', '#1b4d1f', '#0f2e12');
      g.save(); rrPath(g, mid - hw, -hh, hw * 0.75, 2 * hh, 3); g.fillStyle = '#c9d0d6'; g.fill(); g.restore();
      D.rect(g, mid + hw, -hh * 0.35, 3.5, hh * 0.7, '#c9d0d6');
      g.restore();
      upright(() => D.text(g, '+', 0, 0, { size: 12, weight: 800, align: 'center', base: 'middle', color: C('q-pos') }), d > 0 ? mid + hw + 8 : mid - hw - 8, -hh - 4);
      break;
    }
    case 'sw': {
      const hw = sz * 0.95;
      lead(0, mid - hw); lead(mid + hw, L);
      g.save(); rrPath(g, mid - hw - 4, -5, 2 * hw + 8, 10, 3); g.fillStyle = '#e7dfcf'; g.fill(); g.strokeStyle = '#a89c80'; g.lineWidth = 1; g.stroke(); g.restore();
      D.rect(g, mid + hw - 4, -4, 6, 8, '#b08d57');
      const a = o.on ? 0 : -0.6, lx = mid - hw + 2;
      g.save(); g.translate(lx, 0); g.rotate(a); rrPath(g, 0, -2.5, 2 * hw, 5, 2.5); g.fillStyle = '#c9a227'; g.fill(); g.strokeStyle = '#7a5f12'; g.lineWidth = 0.8; g.stroke();
      rrPath(g, 2 * hw - 9, -5, 12, 10, 4); g.fillStyle = '#d6493f'; g.fill(); g.restore();
      D.circle(g, lx, 0, 3.2, '#8a6a3e');
      break;
    }
    case 'fuse': {
      const hw = sz, hh = sz * 0.34;
      lead(0, mid - hw); lead(mid + hw, L);
      g.save(); rrPath(g, mid - hw * 0.75, -hh, hw * 1.5, 2 * hh, hh * 0.5); g.fillStyle = 'rgba(220,238,250,0.75)'; g.fill(); g.strokeStyle = 'rgba(90,130,160,0.8)'; g.lineWidth = 1; g.stroke(); g.restore();
      for (const sx of [-1, 1]) D.rect(g, sx < 0 ? mid - hw : mid + hw * 0.75, -hh - 1, hw * 0.25, 2 * hh + 2, '#b9c0c7');
      if (o.blown) { D.line(g, mid - hw * 0.75, 0, mid - 3, -2, '#555', 1.2); D.line(g, mid + 3, 2, mid + hw * 0.75, 0, '#555', 1.2); g.fillStyle = 'rgba(60,40,20,0.3)'; g.fillRect(mid - hw * 0.3, -hh + 1, hw * 0.6, 2 * hh - 2); }
      else D.line(g, mid - hw * 0.75, 0, mid + hw * 0.75, 0, '#777', 1);
      break;
    }
    case 'ac': case 'motor': case 'am': case 'vm': {
      const r = sz * (type === 'am' || type === 'vm' ? 0.95 : 0.85);
      lead(0, mid - r); lead(mid + r, L);
      upright(() => {
        if (type === 'ac') {
          kBox(g, -r * 1.1, -r * 0.85, r * 2.2, r * 1.7, '#d9dde1', { r: 4, shadow: false });
          g.save(); rrPath(g, -r * 0.85, -r * 0.6, r * 1.2, r * 0.8, 2); g.fillStyle = '#10241c'; g.fill(); g.restore();
          g.strokeStyle = '#5dff9a'; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i <= 16; i++) { const u = -r * 0.75 + r * 1.0 * i / 16, v = -r * 0.2 - r * 0.22 * Math.sin(TAU * i / 16); i ? g.lineTo(u, v) : g.moveTo(u, v); } g.stroke();
          D.circle(g, r * 0.65, -r * 0.2, r * 0.22, '#3a4148'); D.circle(g, -r * 0.5, r * 0.5, r * 0.12, '#d6493f'); D.circle(g, r * 0.5, r * 0.5, r * 0.12, '#2b3036');
        } else if (type === 'motor') {
          const mg = g.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r); mg.addColorStop(0, '#f4f6f8'); mg.addColorStop(0.6, '#b7c0c8'); mg.addColorStop(1, '#7b8691');
          D.circle(g, 0, 0, r, mg, '#59636c', 1.2); D.circle(g, 0, 0, r * 0.32, '#c9a227', '#7a5f12', 1);
          g.save(); g.rotate(o.spin || 0); D.line(g, -r * 0.28, 0, r * 0.28, 0, '#3a4148', 2.2); g.restore();
        } else {
          kBox(g, -r, -r * 0.8, 2 * r, r * 1.6, '#39414a', { r: 4, shadow: false });
          g.save(); rrPath(g, -r * 0.82, -r * 0.62, r * 1.64, r * 0.95, 3); g.fillStyle = '#fbfaf5'; g.fill(); g.restore();
          g.strokeStyle = '#3c3c3c'; g.lineWidth = 0.9; g.beginPath(); g.arc(0, r * 0.3, r * 0.68, -Math.PI * 0.8, -Math.PI * 0.2); g.stroke();
          const f = clamp(o.read || 0, -0.05, 1.05), th = -Math.PI * 0.8 + Math.PI * 0.6 * f;
          D.line(g, 0, r * 0.3, Math.cos(th) * r * 0.72, r * 0.3 + Math.sin(th) * r * 0.72, '#d62828', 1.4);
          D.text(g, type === 'am' ? 'A' : 'V', 0, r * 0.6, { size: Math.max(8, r * 0.5), weight: 800, align: 'center', base: 'middle', color: '#e8eef6' });
        }
      }, mid, 0);
      break;
    }
    default: lead(0, L);
  }
  g.restore();
}
/* 太陽電池・ブザー・オシロスコープ・検流計・押しボタン・クロックの実物風 */
function lcReal2(g, P, x1, y1, x2, y2, o, cur) {
  const Lp = Math.hypot(x2 - x1, y2 - y1); if (Lp < 4) return;
  const ang = Math.atan2(y2 - y1, x2 - x1), mid = Lp / 2, sz = o.size || 16;
  g.save(); g.translate(x1, y1); g.rotate(ang); g.lineCap = 'round';
  const wcol = o.wire || '#4a5560';
  const lead = (a, b) => { if (b - a < 0.5) return; D.line(g, a, 0, b, 0, 'rgba(0,0,0,0.25)', 5.2); D.line(g, a, 0, b, 0, wcol, 3.6); };
  const upright = (fn) => { g.save(); g.translate(mid, 0); g.rotate(-ang); fn(); g.restore(); };
  if (P.type === 'push') {
    const r = sz * 0.75, down = !!P.pressed; lead(0, mid - r); lead(mid + r, Lp);
    upright(() => { kBox(g, -r, -r, 2 * r, 2 * r, '#3a4148', { r: 3, shadow: false }); const gr = g.createRadialGradient(-r * 0.2, -r * 0.2, 1, 0, 0, r * 0.62); gr.addColorStop(0, down ? '#ff9a8a' : '#ffb3a8'); gr.addColorStop(1, down ? '#b52020' : '#d6493f'); D.circle(g, 0, down ? 1 : 0, r * (down ? 0.55 : 0.62), gr, '#5a1010', 1); });
  } else if (P.type === 'clk') {
    const r = sz * 0.9, on = lcClk(P, o.t) > 0; lead(0, mid - r); lead(mid + r, Lp);
    upright(() => { kBox(g, -r, -r * 0.7, 2 * r, r * 1.4, '#2b3036', { r: 3, shadow: false }); g.strokeStyle = '#7dffa0'; g.lineWidth = 1.3; g.beginPath(); const w = r * 0.6, hh = r * 0.25; g.moveTo(-w, hh); g.lineTo(-w / 2, hh); g.lineTo(-w / 2, -hh); g.lineTo(0, -hh); g.lineTo(0, hh); g.lineTo(w / 2, hh); g.lineTo(w / 2, -hh); g.lineTo(w, -hh); g.stroke(); D.circle(g, r * 0.7, -r * 0.45, 2.5, on ? '#ff5a5a' : '#6a2020'); if (on) kGlow(g, r * 0.7, -r * 0.45, 8, '#ff5a5a', 0.8); });
  } else if (P.type === 'solar') {
    const w = sz * 1.15, hh = sz * 0.85; lead(0, mid - w); lead(mid + w, Lp);
    upright(() => { g.save(); rrPath(g, -w, -hh, 2 * w, 2 * hh, 3); const gr = g.createLinearGradient(-w, -hh, w, hh); gr.addColorStop(0, '#3a5fb0'); gr.addColorStop(1, '#14285a'); g.fillStyle = gr; g.fill(); g.strokeStyle = '#c9d0d6'; g.lineWidth = 1.6; g.stroke(); g.strokeStyle = 'rgba(200,220,255,0.5)'; g.lineWidth = 0.8; g.beginPath(); for (let k = 1; k < 4; k++) { g.moveTo(-w + 2 * w * k / 4, -hh); g.lineTo(-w + 2 * w * k / 4, hh); } for (let k = 1; k < 3; k++) { g.moveTo(-w, -hh + 2 * hh * k / 3); g.lineTo(w, -hh + 2 * hh * k / 3); } g.stroke(); g.restore();
      const k = clamp(P.light / 100, 0, 1); if (k > 0.02) { g.strokeStyle = rgba('#f5b301', 0.5 + 0.5 * k); g.lineWidth = 1.6; for (let a = 0; a < 5; a++) { const th = -Math.PI * (0.15 + 0.175 * a); g.beginPath(); g.moveTo(Math.cos(th) * (hh + 5), Math.sin(th) * (hh + 5)); g.lineTo(Math.cos(th) * (hh + 5 + 7 * k), Math.sin(th) * (hh + 5 + 7 * k)); g.stroke(); } }
      D.text(g, '+', -w - 6, -hh, { size: 11, weight: 800, align: 'center', base: 'middle', color: C('q-pos') }); });
  } else if (P.type === 'buzzer') {
    const r = sz * 0.8, on = Math.abs(cur) > 3e-3; lead(0, mid - r); lead(mid + r, Lp);
    upright(() => { const gr = g.createRadialGradient(-r * 0.3, -r * 0.3, 1, 0, 0, r); gr.addColorStop(0, '#5a6168'); gr.addColorStop(1, '#16191c'); D.circle(g, 0, 0, r, gr, '#000', 1); D.circle(g, 0, 0, r * 0.22, '#0b0d0f'); if (on) { g.strokeStyle = C('q-heat'); g.lineWidth = 1.5; for (const rr of [r + 4, r + 9]) { g.beginPath(); g.arc(0, 0, rr, -Math.PI * 0.4, -Math.PI * 0.1); g.stroke(); g.beginPath(); g.arc(0, 0, rr, -Math.PI * 0.9, -Math.PI * 0.6); g.stroke(); } } });
  } else if (P.type === 'osc') {
    const w = sz, hh = sz * 0.75; lead(0, mid - w); lead(mid + w, Lp);
    upright(() => { kBox(g, -w, -hh, 2 * w, 2 * hh, '#c9ced3', { r: 3, shadow: false }); g.save(); rrPath(g, -w * 0.82, -hh * 0.75, w * 1.2, hh * 1.5, 2); g.fillStyle = '#10241c'; g.fill(); g.restore(); g.strokeStyle = '#5dff9a'; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i <= 16; i++) { const u = -w * 0.75 + 1.05 * w * i / 16, vv = -hh * 0.35 * Math.sin(TAU * i / 16); i ? g.lineTo(u, vv) : g.moveTo(u, vv); } g.stroke(); D.circle(g, w * 0.65, -hh * 0.3, w * 0.13, '#3a4148'); D.circle(g, w * 0.65, hh * 0.3, w * 0.13, '#3a4148'); });
  } else if (P.type === 'galv') {
    const r = sz * 0.85; lead(0, mid - r); lead(mid + r, Lp);
    upright(() => { kBox(g, -r, -r * 0.8, 2 * r, r * 1.6, '#39414a', { r: 4, shadow: false }); g.save(); rrPath(g, -r * 0.82, -r * 0.62, r * 1.64, r * 0.95, 3); g.fillStyle = '#fbfaf5'; g.fill(); g.restore();
      g.strokeStyle = '#3c3c3c'; g.lineWidth = 0.9; g.beginPath(); g.arc(0, r * 0.3, r * 0.68, -Math.PI * 0.8, -Math.PI * 0.2); g.stroke(); D.line(g, 0, r * 0.3 - r * 0.6, 0, r * 0.3 - r * 0.72, '#3c3c3c', 1);
      const u = clamp((P.st.gal || 0) / (P.fs * 1e-3), -1.2, 1.2), th = -Math.PI / 2 + u * Math.PI * 0.25; D.line(g, 0, r * 0.3, Math.cos(th) * r * 0.72, r * 0.3 + Math.sin(th) * r * 0.72, '#d62828', 1.4);
      D.text(g, 'G', 0, r * 0.6, { size: Math.max(8, r * 0.5), weight: 800, align: 'center', base: 'middle', color: '#e8eef6' }); });
  }
  g.restore();
}

/* 実物表示のメーターの目盛りの最大（1, 3, 10 … の段を自動で選ぶ） */
function lcMeterFS(x) { for (const f of [0.001, 0.003, 0.01, 0.03, 0.1, 0.3, 1, 3, 10, 30, 100, 300]) if (x <= f) return f; return 1000; }

