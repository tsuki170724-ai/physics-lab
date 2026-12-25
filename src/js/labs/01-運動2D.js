'use strict';
/* ============================================================
   ラボ（自由実験モード）
   部品：球・物体（箱）・固定した電荷・固定点・ばね・糸・棒・定滑車・動滑車・導体棒とレール
   コース：直線（床・斜面）・曲線（なぞって描く）・U字の谷・ループ
   場：重力・空気抵抗・一様な電場・一様な磁場（紙面に垂直）・電荷どうしのクーロン力
   エネルギー：運動・重力・弾性・電気・熱（摩擦、衝突、空気抵抗、ばねの減衰、ジュール熱）
   表示：速度・合力・はたらく力（重力・垂直抗力・摩擦力・張力・弾性力…）・ストロボ・重心

   糸は滑車にかけられる。糸の長さ = まっすぐな部分（滑車への接線）＋ 滑車に巻きついた弧。
   張った糸は「長さ ≦ L」という条件として、位置と速度を毎ステップ直す（そのときの力積から張力を求める）。
   垂直抗力・摩擦力・張力などの「拘束の力」は、1 ステップに受けた力積 ÷ Δt を少しならして表示する。

   「はじめから」は、置いた部品をそれぞれ置いたときの位置と初速度にもどす。
   取り除いた部品はもどらず、あとから置いた部品も消えない。編集は「元に戻す」で取り消せる。
   ============================================================ */
const LAB_W = 10, LAB_H = 6;
const LAB_ENV_KEYS = ['g', 'k', 'ra', 'Ex', 'Ey', 'Bz', 'om', 'oax', 'floor', 'walls', 'liq', 'liqres'];
const LAB_TOOLS = [
  { k: 'select', g: '道具', label: '選ぶ・動かす', icon: '<path d="M5 3l11 6.5-4.8 1.4L9 16z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>' },
  { k: 'del', g: '道具', label: '取り除く', icon: '<path d="M5 6h10M8 6V4h4v2M6.5 6l.8 10h5.4l.8-10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>' },
  { k: 'ball', g: '部品', label: '球', icon: '<circle cx="10" cy="10" r="6" fill="currentColor"/>' },
  { k: 'block', g: '部品', label: '物体（箱）', icon: '<rect x="4" y="5.5" width="12" height="10" rx="1.6" fill="currentColor"/>' },
  { k: 'cyl', g: '部品', label: '円柱', icon: '<ellipse cx="10" cy="5.5" rx="5.5" ry="2.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M4.5 5.5v9c0 1.2 2.5 2.2 5.5 2.2s5.5-1 5.5-2.2v-9" fill="currentColor" fill-opacity="0.35" stroke="currentColor" stroke-width="1.5"/>' },
  { k: 'charge', g: '部品', label: '固定した電荷', icon: '<circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10 6.5v7M6.5 10h7" stroke="currentColor" stroke-width="1.6"/>' },
  { k: 'zone', g: '部品', label: '電場・磁場の領域', icon: '<rect x="3" y="4" width="14" height="12" rx="1" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2.5 2"/><path d="M6 10h7M11 8l2 2-2 2" fill="none" stroke="currentColor" stroke-width="1.5"/>' },
  { k: 'anchor', g: '部品', label: '固定点', icon: '<path d="M3 6h14" stroke="currentColor" stroke-width="1.6"/><path d="M5 6l-2-3M9 6l-2-3M13 6l-2-3M17 6l-2-3" stroke="currentColor"/><circle cx="10" cy="11" r="2.6" fill="currentColor"/>' },
  { k: 'spring', g: '部品', label: 'ばね', icon: '<path d="M2 10h3l1.5-4 3 8 3-8 3 8 1.5-4h1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>' },
  { k: 'string', g: '部品', label: '糸', icon: '<path d="M3 4c4 12 10 12 14 0" fill="none" stroke="currentColor" stroke-width="1.6"/>' },
  { k: 'rod', g: '部品', label: '軽い棒', icon: '<path d="M3 15L17 5" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>' },
  { k: 'pin', g: '部品', label: 'ピン（回転軸）', icon: '<path d="M4 15l7-9" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M10 6l6 4" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="10.5" cy="6.5" r="2.6" fill="var(--sheet, #fff)" stroke="currentColor" stroke-width="1.6"/>' },
  { k: 'soft', g: '部品', label: '柔らかい物体（ゴムまり）', icon: '<path d="M10 3c4.5 0 7 2.6 7 6.6 0 4.4-3 7.4-7 7.4s-7-2.6-7-6.8C3 6 5.6 3 10 3z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="10" cy="10" r="1.6" fill="currentColor"/><path d="M10 10L5 7M10 10l5-2M10 10l-1 5" stroke="currentColor" stroke-width="0.9"/>' },
  { k: 'trolley', g: '部品', label: '台車（車輪が回る）', icon: '<rect x="2.5" y="6" width="15" height="5.5" rx="1" fill="currentColor"/><circle cx="6" cy="14" r="2.6" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="14" cy="14" r="2.6" fill="none" stroke="currentColor" stroke-width="1.6"/>' },
  { k: 'pulley', g: '部品', label: '定滑車', icon: '<path d="M4 2.5h12M10 2.5v3.4" stroke="currentColor" stroke-width="1.6"/><circle cx="10" cy="10.5" r="4.6" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="10" cy="10.5" r="1.3" fill="currentColor"/><path d="M5.4 10.5V18M14.6 10.5V18" stroke="currentColor" stroke-width="1.2"/>' },
  { k: 'wheel', g: '部品', label: '動滑車', icon: '<path d="M5.4 2v8.5M14.6 2v8.5" stroke="currentColor" stroke-width="1.2"/><circle cx="10" cy="10.5" r="4.6" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="10" cy="10.5" r="1.3" fill="currentColor"/><path d="M10 15.1V18.5M7.5 18.5h5" stroke="currentColor" stroke-width="1.6"/>' },
  { k: 'rail', g: '部品', label: '導体棒とレール', icon: '<path d="M6 2v16M14 2v16M6 3h8" stroke="currentColor" stroke-width="1.5"/><path d="M4 11h12" stroke="currentColor" stroke-width="3"/>' },
  { k: 'tank', g: '液体', label: '水槽', icon: '<path d="M3 4v12h14V4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M4 9.5c2-1 4 1 6 0s4 1 6 0V15H4z" fill="currentColor" opacity="0.55"/>' },
  { k: 'faucet', g: '液体', label: '蛇口', icon: '<path d="M3 3v5h7a3 3 0 0 1 3 3v1" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M5.5 4.5h4" stroke="currentColor" stroke-width="1.6"/><path d="M13 14.5c-1 1.6-1 2.8 0 3.2 1-.4 1-1.6 0-3.2z" fill="currentColor"/>' },
  { k: 'seg', g: 'コース', label: '直線（床・斜面）', icon: '<path d="M2 15L18 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>' },
  { k: 'ramp', g: 'コース', label: '斜面（30°）', icon: '<path d="M2 16h16L2 5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 16a5 5 0 0 0-1-3" fill="none" stroke="currentColor" stroke-width="1.2"/>' },
  { k: 'belt', g: 'コース', label: 'ベルトコンベア', icon: '<rect x="1.5" y="8" width="17" height="6" rx="3" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="4.5" cy="11" r="1.4" fill="currentColor"/><circle cx="15.5" cy="11" r="1.4" fill="currentColor"/><path d="M7 5h6M11 3l2 2-2 2" fill="none" stroke="currentColor" stroke-width="1.5"/>' },
  { k: 'curve', g: 'コース', label: '曲線（なぞって描く）', icon: '<path d="M2 6c3 0 4 9 8 9s5-9 8-9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>' },
  { k: 'valley', g: 'コース', label: 'U字の谷', icon: '<path d="M2 4c0 9 3 12 8 12s8-3 8-12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>' },
  { k: 'loop', g: 'コース', label: 'ループ', icon: '<path d="M1 5c3 0 4 11 9 11 4 0 5-3 5-6s-2-5-5-5-5 2-5 5 2 6 6 6c2 0 4-1 8-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' },
  { k: 'hill', g: 'コース', label: 'なめらかな山', icon: '<path d="M1 16h3c3 0 4-10 6-10s3 10 6 10h3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>' },
  { k: 'ring', g: 'コース', label: '輪（円）', icon: '<circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/>' },
  { k: 'gate', g: '測定', label: '光電門', icon: '<path d="M5 3v14M15 3v14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M5 10h10" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2 1.6"/>' },
];
const LAB_HINT = {
  soft: '柔らかい物体を置く場所をクリック（小さな玉をばねでつないだもので、ぶつかるとつぶれて形が変わります）',
  gate: '光電門を置く場所をクリック（光の線を物体がさえぎった時刻と、さえぎっていた時間を測ります）',
  select: '部品をドラッグで動かせます。曲線は選ぶと白い丸で形を変えられます',
  del: '取り除く部品をクリック（床や壁も消せます）',
  zone: '領域の角から対角の角までドラッグ（その中だけに電場・磁場がはたらきます。電場は交流にもできます）',
  ball: '置きたい場所をクリック', cyl: '置きたい場所をクリック（平面では円板として転がります）', block: '置きたい場所をクリック', charge: '置きたい場所をクリック', anchor: '置きたい場所をクリック',
  pulley: '滑車を置く場所をクリック。糸の道具で「端 → 滑車 → 端」の順にクリックすると糸がかかります',
  wheel: '動滑車を置く場所をクリック。糸の道具で滑車としてクリックすると糸がかかります',
  pin: 'ピンを打つ点（物体の上）をクリックし、次につなぐ相手をクリック。2つの物体はその点のまわりに自由に回れるようにつながります（同じ物体や何もない所をクリックすると、その点が空間に固定された回転軸になります）',
  trolley: '台車を置く場所をクリック（箱と2つの車輪を車軸のピンでつないだもの。車輪は摩擦で転がります）',
  spring: '1つ目の端（球・固定点・何もない所）をクリック。箱などは中心から離れた点をクリックするとその点に、中空の物体はまん中あたりをクリックすると中の天井につながります', rod: '1つ目の端（球・固定点・何もない所）をクリック。箱などは中心から離れた点をクリックするとその点に、中空の物体はまん中あたりをクリックすると中の天井につながります',
  string: '1つ目の端（球・固定点・何もない所）をクリック。途中で滑車をクリックすると糸をかけられます',
  seg: '始点から終点までドラッグ', belt: 'ベルトの始点から終点までドラッグ（ベルトは始点→終点の向きに動きます）', ramp: '斜面のいちばん上にしたい場所をクリック', curve: '実験台の上をなぞってコースを描く',
  tank: '水槽の底のまん中にしたい場所をクリック（床の近くなら床の上に置きます）', faucet: '蛇口の口を置く場所をクリック',
  hill: '山のふもとのまん中にしたい場所をクリック', ring: '輪の中心にしたい場所をクリック', valley: '谷の底にしたい場所をクリック', loop: 'ループの底にしたい場所をクリック', rail: 'レールの下端を置く場所をクリック',
};
/* コースの形（クリックした点を底とする相対座標） */
const LAB_SHAPES = {
  valley: { pts: [[-2.3, 2.5], [-1.7, 1.05], [-0.9, 0.22], [0, 0], [0.9, 0.22], [1.7, 1.05], [2.3, 2.5]], xr: [2.4, LAB_W - 2.4], yr: [0.05, LAB_H - 2.6] },
  hill: { pts: [[-3.1, 0], [-2.5, 0], [-1.9, 0.12], [-1.3, 0.45], [-0.7, 0.85], [0, 1.0], [0.7, 0.85], [1.3, 0.45], [1.9, 0.12], [2.5, 0], [3.1, 0]], xr: [3.1, LAB_W - 3.1], yr: [0, LAB_H - 1.2] },
  ring: { pts: [[0.0, 1.5], [0.2605, 1.4772], [0.513, 1.4095], [0.75, 1.299], [0.9642, 1.1491], [1.1491, 0.9642], [1.299, 0.75], [1.4095, 0.513], [1.4772, 0.2605], [1.5, 0.0], [1.4772, -0.2605], [1.4095, -0.513], [1.299, -0.75], [1.1491, -0.9642], [0.9642, -1.1491], [0.75, -1.299], [0.513, -1.4095], [0.2605, -1.4772], [0.0, -1.5], [-0.2605, -1.4772], [-0.513, -1.4095], [-0.75, -1.299], [-0.9642, -1.1491], [-1.1491, -0.9642], [-1.299, -0.75], [-1.4095, -0.513], [-1.4772, -0.2605], [-1.5, -0.0], [-1.4772, 0.2605], [-1.4095, 0.513], [-1.299, 0.75], [-1.1491, 0.9642], [-0.9642, 1.1491], [-0.75, 1.299], [-0.513, 1.4095], [-0.2605, 1.4772], [-0.0, 1.5]], xr: [1.6, LAB_W - 1.6], yr: [1.6, LAB_H - 1.6] },
  loop: { pts: [[-4.45, 5.25], [-4.2, 4.0], [-3.7, 2.55], [-2.95, 1.35], [-2.0, 0.5], [-1.0, 0.1], [-0.25, 0], [0.55, 0.15], [1.1, 1.1], [0.55, 2.05], [-0.55, 2.05], [-1.1, 1.1], [-0.55, 0.15], [0.25, 0], [1.0, 0.1], [2.2, 0.35], [3.3, 1.0], [4.0, 2.3], [4.3, 3.8], [4.4, 5.2]], xr: [4.5, LAB_W - 4.5], yr: [0.05, LAB_H - 5.35] },
};
const labShapeAt = (k, x, y) => { const S = LAB_SHAPES[k], cx = clamp(x, S.xr[0], S.xr[1]), cy = clamp(y, S.yr[0], S.yr[1]); return S.pts.map(([u, v]) => [+(cx + u).toFixed(3), +(cy + v).toFixed(3)]); };

/* 例題を開いたときの表示（例題に disp があれば、その値で上書きする） */
const LAB_DISP_DEF = { sv: true, sf: false, fbd: false, fdec: false, svc: false, strobe: 0, com: false, trail: true, ebar: true, efa: false, efs: 'len', efl: false, eqp: false, mvlab: true };
const LAB_ENV0 = { g: 9.8, k: 0, Ex: 0, Ey: 0, Bz: 0, floor: true, walls: false };
/* 実験台を入れかえるとき、書かれていない環境はこの値にもどす（前の実験台の空気抵抗や回転を持ちこさない） */
const LAB_ENV_RST = Object.assign({ ra: 0, om: 0, oax: 5 }, LAB_ENV0);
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
    world: { tanks: [{ x: 2.5, y: 0, w: 5, h: 2, lvl: 1.2 }], bodies: [{ x: 3.6, y: 2.6, m: 32, r: 0.2, e: 0, mu: 0.3, shape: 'box' }, { x: 5, y: 2.6, m: 58, r: 0.2, e: 0, mu: 0.3, shape: 'box' }, { x: 6.4, y: 2.6, m: 80, r: 0.2, e: 0.2 }] },
  },
  faucet: {
    name: '蛇口から水をためる（トリチェリの定理）',
    note: '蛇口から水を入れると、水槽の水位が上がります。側面の下の穴から出る水は、水位が上がるほど勢いよく飛びます（トリチェリの定理 v = √(2gh)）。しばらくすると、入る量と出る量がつりあう水位で一定になります。右の水槽には軽い球が浮かんでいて、水位といっしょに上がります。水は粒子の集まりとして計算しています（「環境」で簡単な式に切りかえられます）。',
    env: { g: 9.8, k: 0, Ex: 0, Ey: 0, Bz: 0, floor: true, walls: false, liq: 'part' },
    disp: { trail: false, ebar: false }, graph: 'h', selTank: 0,
    world: { tanks: [{ x: 2.2, y: 2, w: 1.6, h: 2, lvl: 0, hole: 300 }, { x: 3.86, y: 0, w: 3.8, h: 1.1, lvl: 0.15 }], faucets: [{ x: 3, y: 4.9, rate: 80 }], bodies: [{ x: 6.6, y: 0.6, m: 8, r: 0.18, e: 0 }] },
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

defineSim({
  id: 'LAB', title: 'ラボ',
  layoutClass: 'lab', dt: 1 / 480, speeds: [0.25, 0.5, 1, 2], tools: ['ruler', 'watch'], frameBudget: 22,
  params: [
    { key: 'g', label: '重力加速度', sym: 'g', type: 'select', group: '環境', value: 9.8, options: [{ label: 'なし（0）', value: 0 }, { label: '月 1.62 m/s²', value: 1.62 }, { label: '地球 9.8 m/s²', value: 9.8 }, { label: '木星 24.8 m/s²', value: 24.8 }] },
    { key: 'k', label: '空気抵抗（速度に比例）', sym: 'k', unit: 'kg/s', min: 0, max: 0.5, step: 0.01, value: 0, group: '環境' },
    { key: 'ra', label: '空気抵抗（速さの2乗に比例）：空気の密度（地上の空気は 1.2）', sym: 'ρ', unit: 'kg/m³', min: 0, max: 5, step: 0.05, value: 0, group: '環境' },
    { key: 'Ex', label: '一様な電場（右向き）', sym: 'E_x', unit: 'V/m', min: -500, max: 500, step: 10, value: 0, group: '環境' },
    { key: 'Ey', label: '一様な電場（上向き）', sym: 'E_y', unit: 'V/m', min: -500, max: 500, step: 10, value: 0, group: '環境' },
    { key: 'Bz', label: '一様な磁場（紙面の裏→表が正）', sym: 'B', unit: 'T', min: -5, max: 5, step: 0.1, value: 0, group: '環境' },
    { key: 'floor', label: '床（高さ 0 m）', type: 'check', value: true, group: '環境' },
    { key: 'om', label: '実験台ごと回す（鉛直な軸のまわり）', sym: 'ω', unit: 'rad/s', min: 0, max: 10, step: 0.05, value: 0, group: '環境' },
    { key: 'oax', label: '回転軸の位置', sym: 'x', unit: 'm', min: 0, max: 10, step: 0.05, value: 5, group: '環境', show: p => p.om > 0 },
    { key: 'walls', label: '左右の壁', type: 'check', value: false, group: '環境' },
    { key: 'liq', label: '水槽・蛇口の水の計算', type: 'select', group: '環境', value: 'part', options: [{ label: '粒子の流れ（流体力学）', value: 'part' }, { label: '簡単な式（水面は平ら）', value: 'simple' }] },
    { key: 'liqres', label: '水の粒子の細かさ', type: 'select', group: '環境', value: 'normal', show: p => p.liq !== 'simple', options: [{ label: '粗い（軽い）', value: 'coarse' }, { label: 'ふつう', value: 'normal' }, { label: '細かい（重い）', value: 'fine' }] },
    { key: 'sv', label: '速度', type: 'check', value: true, group: '表示', color: 'q-vel' },
    { key: 'sf', label: '合力', type: 'check', value: false, group: '表示', color: 'ink' },
    { key: 'fbd', label: 'はたらく力（選んだ物体）', type: 'check', value: false, group: '表示', color: 'q-acc' },
    { key: 'fdec', label: '重力を面に沿う向きと垂直な向きに分解', type: 'check', value: false, group: '表示', show: p => p.fbd },
    { key: 'svc', label: '速度の x・y 成分（選んだ物体）', type: 'check', value: false, group: '表示' },
    { key: 'trail', label: '軌跡（球ごとに設定）', type: 'check', value: true, group: '表示' },
    { key: 'strobe', label: 'ストロボ（一定時間ごとの位置）', type: 'select', group: '表示', value: 0, options: [{ label: 'なし', value: 0 }, { label: '0.05 秒ごと', value: 0.05 }, { label: '0.1 秒ごと', value: 0.1 }, { label: '0.2 秒ごと', value: 0.2 }] },
    { key: 'com', label: '重心（動く物体全体）', type: 'check', value: false, group: '表示' },
    { key: 'tags', label: '名前のタグ（光電門・水槽・蛇口・領域・レールの文字）', type: 'check', value: true, group: '表示' },
    { key: 'heatc', label: '物体の温度の上がり（色と数値）', type: 'check', value: false, group: '表示', color: 'q-heat' },
    { key: 'ebar', label: 'エネルギーの棒グラフ', type: 'check', value: true, group: '表示' },
    { key: 'fld', label: '電場・磁場のしるし', type: 'check', value: true, group: '表示' },
    { key: 'efa', label: '電場の矢印（すべての電荷の合成）', type: 'check', value: false, group: '表示', color: 'q-force' },
    { key: 'mvlab', label: '動く台の質量の表示（「台 〜 kg」）', type: 'check', value: true, group: '表示' },
    { key: 'efs', label: '矢印の長さ', type: 'select', group: '表示', value: 'len', show: p => p.efa, options: [{ label: '強さに比例', value: 'len' }, { label: '向きだけ（同じ長さ・濃さで強さ）', value: 'dir' }] },
    { key: 'efl', label: '電気力線', type: 'check', value: false, group: '表示', color: 'ink' },
    { key: 'eqp', label: '等電位線', type: 'check', value: false, group: '表示', color: 'q-pot', dash: true },
  ],
  groupHints: { '環境': '実験台全体にはたらく' },
  graph: { x: 't', y: 'v' },
  init(p, r) {
    if (!r.s) {
      const w = labWorld();
      /* 開いたときは何もない台（床だけ）から */
      labFill(w, LAB_PRESETS.empty.world);
      Object.assign(p, LAB_PRESETS.empty.env);
      w.presetKey = 'empty'; w.note = LAB_PRESETS.empty.note; w.sel = null;
      return w;
    }
    labRestart(r.s); labSettle(r.s, p);
    return r.s;
  },
  onParam(key, s, p, r, old) {
    if (key === 'strobe') { for (const b of s.bodies) b.sb = []; s.comSb = []; s._sbT = 0; return; }
    if (key === 'com') { s.comTr = []; s.comSb = []; return; }
    if (key === 'liq') labLiqSwitch(s, p);
    if (!LAB_ENV_KEYS.includes(key)) return;
    s._fDirty = true;
    const snap = labToJSON(s, p); snap.env[key] = old;
    labPushData(r, snap, 'env:' + key);
  },
  mount(r) {
    const pal = h('nav', { class: 'palette', 'aria-label': '部品と道具' });
    r._labBtns = [];
    let grid = null, group = '';
    for (const t of LAB_TOOLS) {
      if (t.g !== group) {
        group = t.g;
        pal.append(h('h2', { text: group }));
        grid = h('div', { class: 'pal-grid' });
        pal.append(grid);
        if (group === '道具') {
          r._labUndo = h('button', { type: 'button', class: 'pal-item undo', disabled: true, html: '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M7 5L3 9l4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M3.5 9H12a5 5 0 0 1 0 10H9" fill="none" stroke="currentColor" stroke-width="1.8"/></svg><span>元に戻す</span>' });
          r._labUndo.onclick = () => labUndo(r);
        }
      }
      const b = h('button', { type: 'button', class: 'pal-item', 'data-tool': t.k, 'aria-pressed': String(t.k === 'select'), html: `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">${t.icon}</svg><span>${t.label}</span>` });
      b.onclick = () => labSetTool(r, t.k);
      grid.append(b); r._labBtns.push(b);
      if (t.k === 'del') grid.append(r._labUndo);
    }
    pal.append(h('h2', { text: '例題から始める' }));
    const pl = h('div', { class: 'preset-list' });
    for (const [k, v] of Object.entries(LAB_PRESETS)) {
      const b = h('button', { type: 'button', class: 'pal-item preset', text: v.name });
      b.onclick = () => labLoadPreset(r, k);
      pl.append(b);
    }
    pal.append(pl);
    r.root.prepend(pal);
    r._labKey = e => {
      if (!r.alive || e.target.closest('input,textarea,select,[contenteditable]')) return;
      const s = r.s;
      if ((e.key === 'Delete' || e.key === 'Backspace') && labGet(s, s.sel)) { e.preventDefault(); labPush(r); labDelete(r, s.sel); labSelect(r, null); }
      else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); labUndo(r); }
      else if (e.key === 'Escape') { s.pend = null; s.pendVia = []; s.drag = null; labSetTool(r, 'select'); }
    };
    document.addEventListener('keydown', r._labKey);
    labUndoBtn(r);
  },
  destroy(s, p, r) { document.removeEventListener('keydown', r._labKey); },
  panelExtra(panel, r) {
    r._labIns = h('section', { class: 'inspector' });
    panel.append(r._labIns);
    labInspector(r);
  },
  panelBottom(panel, r) {
    const ta = h('textarea', { class: 'lab-io', id: uid('lab-io'), 'aria-label': '実験台のデータ（JSON）', spellcheck: 'false' });
    const msg = h('p', { class: 'note' });
    const bOut = h('button', { type: 'button', class: 'btn small', text: '実験台を書き出す' });
    bOut.onclick = () => {
      const txt = JSON.stringify(labToJSON(r.s, r.p));
      ta.value = txt; ta.focus(); ta.select();
      try { navigator.clipboard.writeText(txt).then(() => { msg.textContent = '書き出してコピーしました。友だちに送ったり、あとで「読み込む」に貼りつけたりできます。'; }, () => { msg.textContent = '書き出しました。選択された文字をコピーしてください。'; }); } catch (e) { msg.textContent = '書き出しました。選択された文字をコピーしてください。'; }
    };
    const bIn = h('button', { type: 'button', class: 'btn small', text: '読み込む' });
    bIn.onclick = () => {
      let data;
      try { data = JSON.parse(ta.value); } catch (e) { msg.textContent = '読み込めませんでした。書き出した文字をそのまま貼りつけてください。'; return; }
      labPush(r); labApplyJSON(r, data); msg.textContent = '読み込みました。「元に戻す」で前の実験台にもどせます。';
    };
    const bClr = h('button', { type: 'button', class: 'btn small quiet', text: '実験台を空にする' });
    bClr.onclick = () => { labPush(r); labReplace(r, labWorld()); r.s.note = ''; labInspector(r); labToast(r.s, '空にしました。「元に戻す」で取り消せます'); };
    panel.append(h('section', {}, h('h2', { text: '保存と共有' }), h('div', { class: 'actions' }, bOut, bIn, bClr), ta, msg));
  },
  update(s, p, dt) { s._live = performance.now(); s._fDirty = false; return labStepSub(s, p, dt); },
  pathOf: s => s.bodies.filter(b => b.tr && !b.fixed && b.trail.length > 2).map(b => b.trail),
  draw(g, s, p, st, r) {
    /* 止まっているときに編集したら、少しだけ先を試しに計算して、垂直抗力や張力を求めておく */
    if (s._fDirty && !(s._live && performance.now() - s._live < 200)) { s._fDirty = false; labPreroll(s, p); }
    labDraw(g, s, p, st, r);
  },
  pointer: {
    hover(s, p, w, r) {
      s.hoverPt = w;
      const hit = labHit(s, p, w, r, s.tool === 'del');
      s.hoverHit = hit;
      if (s.tool === 'del') return hit ? 'pointer' : '';
      if (s.tool === 'select') return hit ? (hit.cp !== undefined ? 'move' : 'grab') : '';
      return 'crosshair';
    },
    down(s, p, w, r) { return labDown(s, p, w, r); },
    move(s, p, w, r) { s.hoverPt = w; labMove(s, p, w, r); },
    up(s, p, w, r) { labUp(s, p, w, r); },
  },
  readouts(s, p) { return labReadouts(s, p); },
  series: (p, s) => labSeries(s),
  columns: r => [
    { key: 'part', label: '部品', get: s => labSelName(s) },
    { key: 'x', label: '位置 x', sym: 'x', unit: 'm', get: s => labSelVal(s, 'x'), sig: 3 },
    { key: 'y', label: '位置 y', sym: 'y', unit: 'm', get: s => labSelVal(s, 'y'), sig: 3 },
    { key: 'v', label: '速さ', sym: 'v', unit: 'm/s', get: s => labSelVal(s, 'v'), sig: 3 },
    { key: 'a', label: '加速度の大きさ', sym: 'a', unit: 'm/s²', get: (s, p) => labSelVal(s, 'a', p), sig: 3 },
    { key: 'T', label: '選んだ糸の張力', sym: 'T', unit: 'N', get: s => labSelVal(s, 'T'), sig: 3 },
    { key: 'px', label: '運動量の合計（x 成分）', sym: 'p_x', unit: 'kg·m/s', get: s => labMomentum(s).px, sig: 4 },
    { key: 'gdt', label: '光電門の遮光時間（選んだ光電門。なければ最初の光電門）', sym: 'Δt', unit: 's', get: s => labGateLast(s, 'dt'), digits: 4 },
    { key: 'gt', label: '光電門をさえぎり始めた時刻', sym: 't', unit: 's', get: s => labGateLast(s, 't0'), digits: 4 },
    { key: 'E', label: '全エネルギー（熱を含む）', sym: 'E', unit: 'J', get: (s, p) => labEnergy(s, p).tot, sig: 4 },
  ],
});

/* ----- 世界の作成・読み書き ----- */
function labWorld() { return { bodies: [], anchors: [], pulleys: [], links: [], joints: [], segs: [], curves: [], rails: [], tanks: [], faucets: [], zones: [], gates: [], drops: [], heat: 0, sel: null, tool: 'select', pend: null, pendVia: [], drag: null, nid: 1, presetKey: null, note: '', hist: [], comTr: [], comSb: [], _fDirty: true }; }
function labId(s, prefix) { return `${prefix}${s.nid++}`; }
function labBody(s, o) {
  const b = Object.assign({ x: 5, y: 3, vx: 0, vy: 0, m: 1, r: 0.2, q: 0, e: 0.8, mu: 0.2, fixed: false, tr: false, shape: 'ball' }, o);
  if (!LAB_SHAPE_KEYS.includes(b.shape)) b.shape = 'ball';
  if (b.shape === 'box' && b.asp && b.asp !== 1) { b.asp = clamp(+b.asp || 1, 0.1, 80); b.rigid = true; }
  b.id = o && o.id ? o.id : labId(s, 'b');
  b.x0 = o && o.x0 !== undefined ? o.x0 : b.x; b.y0 = o && o.y0 !== undefined ? o.y0 : b.y;
  b.vx0 = o && o.vx0 !== undefined ? o.vx0 : b.vx; b.vy0 = o && o.vy0 !== undefined ? o.vy0 : b.vy;
  b.trail = []; b.sb = []; b.fx = 0; b.fy = 0; b.contact = {}; b.held = false;
  b.ang0 = o && o.ang0 !== undefined ? o.ang0 : 0; b.ang = o && o.ang !== undefined ? o.ang : b.ang0; b.w0 = (o && o.w0) || 0; b.w = o && o.w !== undefined ? o.w : b.w0; b.rigid = !!(o && o.rigid);
  if (b.shape === 'cyl') b.rigid = true;
  labFZero(b);
  s.bodies.push(b); return b;
}
const LAB_SHAPE_KEYS = ['ball', 'box', 'wheel', 'cyl'];
/* 力の表示のための記録（拘束の力：垂直抗力 N・摩擦力 f・他の物体から C） */
function labFZero(b) {
  b._fh = null; b._ax = b._ay = undefined;
  b.FNx = b.FNy = b.FFx = b.FFy = b.FCx = b.FCy = 0;
  b._jNx = b._jNy = b._jFx = b._jFy = b._jCx = b._jCy = 0;
}
function labCurve(s, o) {
  const c = { id: labId(s, 'c'), pts: (o.shape ? labShapeAt(o.shape, o.at[0], o.at[1]) : o.pts).map(q => [q[0], q[1]]), mu: o.mu ?? 0, muk: o.muk };
  if (o.mvM > 0) { c.mvM = o.mvM; c.mvV0 = o.mvV0 || 0; c.mvV = c.mvV0; c.mvX = 0; c.mvFall = !!o.mvFall; c.mvVy = 0; c.mvDy = 0; if (o.noWheels) c.noWheels = true; if (o.mvRot) c.mvRot = true; if (o.mvMu !== undefined) c.mvMu = o.mvMu; if (o.mvE !== undefined) c.mvE = o.mvE; if (o.mvW0) c.mvW0 = o.mvW0; c.mvAng = 0; c.mvW = c.mvW0 || 0; }
  s.curves.push(c); return c;
}
function labFirstSel(s) {
  const b = s.bodies.find(x => !x.fixed);
  return s.rails[0] ? { kind: 'rail', id: s.rails[0].id } : b ? { kind: 'body', id: b.id } : s.tanks[0] ? { kind: 'tank', id: s.tanks[0].id } : null;
}
/* 書き出し形式の world を空の世界に組み立てる（id はつけ直す） */
function labFill(s, wd) {
  const idmap = {};
  for (const a of wd.anchors || []) { const id = labId(s, 'a'); idmap[a.id || id] = { kind: 'anchor', id }; s.anchors.push({ id, x: a.x, y: a.y, auto: !!a.auto }); }
  for (const q of wd.pulleys || []) { const id = labId(s, 'p'); idmap[q.id || id] = { kind: 'pulley', id }; s.pulleys.push({ id, x: q.x, y: q.y, r: q.r ?? 0.25, mount: LAB_MOUNT[q.mount] ? q.mount : 'up' }); }
  const smap = {};
  for (const b0 of wd.bodies || []) { if (b0.twin) continue; const b = labBody(s, Object.assign({}, b0, { id: null, z: undefined }, b0.soft ? { soft: smap[b0.soft] || (smap[b0.soft] = labId(s, 'sf')) } : {})); idmap[b0.id || b.id] = { kind: 'body', id: b.id }; }
  for (const l of wd.links || []) {
    const a = idmap[l.a], b = idmap[l.b];
    if (!a || !b || a.kind === 'pulley' || b.kind === 'pulley' || !['spring', 'string', 'rod'].includes(l.type)) continue;
    const lk = { id: labId(s, 'l'), type: l.type, a, b, k: l.k ?? 20, L0: 0, c: l.c ?? 0 };
    if (l.type !== 'spring' && (l.cg || l.pump)) { lk.cg = true; lk.dl = l.dl ?? 0.3; lk.cgm = ['swing', 'rev', 'period'].includes(l.cgm) ? l.cgm : l.pump === 'pump' ? 'swing' : l.pump === 'rev' ? 'rev' : 'manual'; lk.cgT = l.cgT ?? 2; lk.cgP = l.cgP ?? 0; }
    if (l.type === 'string' && Array.isArray(l.via)) {
      const via = l.via.map(v => idmap[v]).filter(v => v && (v.kind === 'pulley' || v.kind === 'body') && !labSame(v, a) && !labSame(v, b));
      if (via.length) lk.via = via;
    }
    lk.L0 = l.L0 ?? Math.max(0.1, labLinkLen(s, lk));
    lk.Lb = lk.L0;
    s.links.push(lk);
  }
  for (const j0 of wd.joints || []) {
    const a = idmap[j0.a], b = idmap[j0.b];
    if (!a || !b || a.kind !== 'body' || b.kind === 'pulley' || labSame(a, b)) continue;
    const pt = q => (Array.isArray(q) ? [+q[0] || 0, +q[1] || 0] : [0, 0]);
    (s.joints || (s.joints = [])).push({ id: labId(s, 'j'), a, b, pa: pt(j0.pa), pb: pt(j0.pb) });
  }
  s._jset = null;
  labSoftRebuild(s, 2);
  for (const g0 of wd.segs || []) s.segs.push({ id: labId(s, 's'), x1: g0.x1, y1: g0.y1, x2: g0.x2, y2: g0.y2, mu: g0.mu ?? 0.2, muk: g0.muk, belt: typeof g0.belt === 'number' ? g0.belt : undefined, sig: (v => (Number.isFinite(v) && v ? clamp(v, -100, 100) : undefined))(+(g0.sig ?? g0.lam)) });
  for (const c0 of wd.curves || []) if ((c0.pts && c0.pts.length >= 2) || c0.shape) labCurve(s, c0);
  for (const r0 of wd.rails || []) {
    const rl = Object.assign({ x: 5, y: 0.4, ang: 90, len: 5, w: 1.2, R: 2, m: 0.1, s: 4.8, u: 0 }, r0, { id: labId(s, 'r'), I: 0, emf: 0 });
    rl.s0 = r0.s0 ?? rl.s; rl.u0 = r0.u0 ?? rl.u; s.rails.push(rl);
  }
  for (const t0 of wd.tanks || []) labTankNew(s, t0);
  for (const f0 of wd.faucets || []) labFaucetNew(s, f0);
  for (const z0 of wd.zones || []) labZoneNew(s, z0);
  for (const g0 of wd.gates || []) labGateNew(s, g0);
  /* 落ちる台がコースにめりこんで置かれていたら、上に持ち上げておく */
  for (const c of s.curves) if (c.mvM && c.mvFall) cartSettle(s, c, cartObstacles2(s, { walls: false }, c).concat(cartRot(c) ? [[-50, 0, 60, 0]] : []));
}
/* ----- 電場・磁場の領域（長方形の中だけに場がある。電場は E cos(2πft + φ) の交流にもできる） ----- */
function labZoneNew(s, o) {
  const z = Object.assign({ x: 4, y: 2, w: 2, h: 2, E: 0, ang: 0, f: 0, ph: 0, B: 0 }, o, { id: labId(s, 'z') });
  (s.zones || (s.zones = [])).push(z); return z;
}
const labInZone = (z, x, y) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h;
const labZoneE = (z, t) => (z.f ? z.E * Math.cos(TAU * z.f * t + (z.ph || 0) * DEG) : z.E);
function labZE(s, x, y, t) {
  let ex = 0, ey = 0;
  for (const z of s.zones || []) { if (!z.E || !labInZone(z, x, y)) continue; const e = labZoneE(z, t), a = (z.ang || 0) * DEG; ex += e * Math.cos(a); ey += e * Math.sin(a); }
  return [ex, ey];
}
function labZB(s, x, y) { let B = 0; for (const z of s.zones || []) if (z.B && labInZone(z, x, y)) B += z.B; return B; }
function labDrawZones(g, s, st, colOf, isDel, isSel) {
  for (const z of s.zones || []) {
    LAB_TAGOFF = !LAB_TAGP || !!z.notag;
    const X0 = st.X(z.x), Y0 = st.Y(z.y + z.h), W = st.L(z.w), H = st.L(z.h), hi = isDel('zone', z.id) || isSel('zone', z.id);
    const e = labZoneE(z, s.t || 0), hasE = !!z.E, hasB = !!z.B;
    g.save();
    g.fillStyle = rgba(C(hasE ? 'q-force' : 'q-mag'), hasE && hasB ? 0.07 : 0.09); g.fillRect(X0, Y0, W, H);
    if (hasB && hasE) { g.fillStyle = rgba(C('q-mag'), 0.06); g.fillRect(X0, Y0, W, H); }
    g.setLineDash([6, 4]); g.lineWidth = hi ? 2.4 : 1.4; g.strokeStyle = hi ? colOf('zone', z.id) : rgba(C(hasE ? 'q-force' : 'q-mag'), 0.7); g.strokeRect(X0, Y0, W, H);
    g.beginPath(); g.rect(X0, Y0, W, H); g.clip();
    if (hasB) {
      const col = rgba(C('q-mag'), 0.5), stp = Math.max(22, Math.min(W, H) / 3);
      for (let x = X0 + stp / 2; x < X0 + W; x += stp) for (let y = Y0 + stp / 2; y < Y0 + H; y += stp) { D.circle(g, x, y, 4.5, null, col, 1); if (z.B > 0) D.circle(g, x, y, 1.4, col); else { D.line(g, x - 3, y - 3, x + 3, y + 3, col); D.line(g, x - 3, y + 3, x + 3, y - 3, col); } }
    }
    if (hasE && Math.abs(e) > 1e-9) {
      const a = (z.ang || 0) * DEG, ux = Math.cos(a) * Math.sign(e), uy = Math.sin(a) * Math.sign(e), len = Math.min(16, Math.min(W, H) * 0.35) * (0.35 + 0.65 * Math.abs(e) / Math.abs(z.E));
      const col = rgba(C('q-force'), 0.35 + 0.5 * Math.abs(e) / Math.abs(z.E)), sx = Math.max(26, W / Math.max(1, Math.round(W / 46))), sy = Math.max(26, H / Math.max(1, Math.round(H / 46)));
      for (let x = X0 + sx / 2; x < X0 + W; x += sx) for (let y = Y0 + sy / 2; y < Y0 + H; y += sy) D.arrow(g, x - ux * len, y + uy * len, x + ux * len, y - uy * len, col, 1.6, 6);
    }
    g.restore();
    const lab = [hasE ? `E ${fmt(Math.abs(z.E), 3)} V/m${z.f ? `（交流 ${fmt(z.f, 3)} Hz）` : ''}` : '', hasB ? `B ${fmt(z.B, 2)} T` : ''].filter(Boolean).join('・') || '場なし';
    labTag(g, lab, X0 + 4, Y0 - 5, { size: 10.5, weight: 700, color: C(hasE ? 'q-force' : 'q-mag'), bg: rgba(C('sheet'), 0.8) });
    if (isSel('zone', z.id)) D.rect(g, X0 + W - 5, Y0 + H - 5, 10, 10, C('sheet'), colOf('zone', z.id));
  }
}
/* ----- 重心の高さを変える（糸・棒の先の物体を、固定点に向かって h だけ動かす）
   一瞬で動かすので、固定点のまわりの角運動量が保存される。変えたときの仕事を s.wpump に積む ----- */
function labCgEnds(s, l) {
  if (!l || !l.cg || l.type === 'spring') return null;
  let A = labPos(s, l.a), B = labPos(s, l.b); if (!A || !B) return null;
  const fa = l.a.kind !== 'body' || A.fixed, fb = l.b.kind !== 'body' || B.fixed;
  if (fa === fb) return null;
  return fb ? { A: B, B: A } : { A, B };
}
function labCgSet(s, p, l, up, auto) {
  const E = labCgEnds(s, l); if (!E) return;
  const { A, B } = E, Lnew = Math.max(0.1, up ? l.Lb - (l.dl || 0) : l.Lb);
  l._up = !!up;
  if (Math.abs(Lnew - l.L0) < 1e-9) return;
  const rx = B.x - A.x, ry = B.y - A.y, d = Math.hypot(rx, ry) || 1e-9;
  const E0 = labKE(B) + B.m * p.g * B.y;
  const ux = rx / d, uy = ry / d, vt = -uy * B.vx + ux * B.vy, vt2 = vt * d / Lnew;   /* 角運動量が保存される */
  B.x = A.x + ux * Lnew; B.y = A.y + uy * Lnew; B.vx = -uy * vt2; B.vy = ux * vt2;
  l.L0 = Lnew; B.contact = {};
  if (!s.t && !auto) { B.x0 = B.x; B.y0 = B.y; B.vx0 = B.vx; B.vy0 = B.vy; }
  else s.wpump = (s.wpump || 0) + labKE(B) + B.m * p.g * B.y - E0;
  s._fDirty = true;
}
/* 自動で切りかえる：swing＝最下点で上げ・端で下げる、rev＝その逆、period＝一定の周期 T で上げ下げ（前半で上げる） */
function labCgAuto(s, p) {
  for (const l of s.links) {
    if (!l.cgm || l.cgm === 'manual') continue;
    const E = labCgEnds(s, l); if (!E || E.B.held) continue;
    if (l.cgm === 'period') {
      const T = Math.max(0.05, l.cgT || 1), ph = ((s.t || 0) / T + (l.cgP || 0) / 360) % 1, up = ph < 0.5;
      if (up !== !!l._up) labCgSet(s, p, l, up, true);
      continue;
    }
    const { A, B } = E, rx = B.x - A.x, ry = B.y - A.y;
    const side = Math.sign(rx), om = Math.sign(rx * B.vy - ry * B.vx);
    let ev = null;
    if (l._side && side && side !== l._side && ry < 0) ev = 'bottom';
    else if (l._om && om && om !== l._om) ev = 'end';
    if (side) l._side = side; if (om) l._om = om;
    if (ev) labCgSet(s, p, l, (ev === 'bottom') === (l.cgm === 'swing'), true);
  }
}
/* 実験台の左上にも「重心を上げる・下げる」を出す（動かしながら押せるように） */
function labCgBar(r) {
  const wrap = r.stageWrap; if (!wrap) return;
  let bar = wrap.querySelector(':scope > .lab-cgbar');
  const has = r.s.links.some(l => labCgEnds(r.s, l));
  if (!has) { if (bar) bar.remove(); return; }
  if (bar) return;
  const bU = h('button', { type: 'button', class: 'btn small primary', text: '重心を上げる' }), bD = h('button', { type: 'button', class: 'btn small', text: '重心を下げる' });
  const each = up => () => { for (const l of r.s.links) if (labCgEnds(r.s, l)) labCgSet(r.s, r.p, l, up); };
  bU.onclick = each(true); bD.onclick = each(false);
  bar = h('div', { class: 'lab-cgbar', role: 'group', 'aria-label': '重心の高さ' }, bU, bD);
  if (getComputedStyle(wrap).position === 'static') wrap.style.position = 'relative';
  wrap.append(bar);
}
/* 「重心を上げる・下げる」のボタン（選んだ部品の欄に出す） */
function labCgControls(r, box) {
  const s = r.s, ls = s.links.filter(l => labCgEnds(s, l));
  for (const l of ls) {
    const bU = h('button', { type: 'button', class: 'btn primary', text: '重心を上げる（立つ）' }), bD = h('button', { type: 'button', class: 'btn', text: '重心を下げる（しゃがむ）' });
    bU.onclick = () => labCgSet(s, r.p, l, true); bD.onclick = () => labCgSet(s, r.p, l, false);
    box.append(h('div', { class: 'actions', style: { marginTop: '8px' } }, bU, bD), h('p', { class: 'note', text: `押した瞬間に、重心が固定点に向かって ${fmt(l.dl, 2)} m 動きます（糸の長さ ${fmt(l.Lb, 3)} m ⇄ ${fmt(l.Lb - l.dl, 3)} m）。動かしている間に押せます。` }));
  }
}
function labToJSON(s, p) {
  const f = v => +(+v).toFixed(4);
  return {
    v: 2, env: { g: p.g, k: p.k, ra: p.ra || undefined, Ex: p.Ex, Ey: p.Ey, Bz: p.Bz, om: p.om || 0, oax: p.oax ?? 5, floor: p.floor, walls: p.walls, liq: p.liq, liqres: p.liqres },
    ...(p.efa || p.efl || p.eqp || p.mvlab === false ? { disp: { efa: !!p.efa, efs: p.efs || 'len', efl: !!p.efl, eqp: !!p.eqp, ...(p.mvlab === false ? { mvlab: false } : {}) } } : {}),
    world: {
      anchors: s.anchors.map(a => ({ id: a.id, x: f(a.x), y: f(a.y), auto: !!a.auto })),
      pulleys: s.pulleys.map(q => ({ id: q.id, x: f(q.x), y: f(q.y), r: q.r, mount: q.mount })),
      bodies: s.bodies.map(b => ({ id: b.id, x: f(b.x), y: f(b.y), vx: f(b.vx), vy: f(b.vy), x0: f(b.x0), y0: f(b.y0), vx0: f(b.vx0), vy0: f(b.vy0), m: b.m, r: b.r, q: b.q, e: b.e, mu: b.mu, fixed: b.fixed, tr: b.tr, shape: b.shape !== 'ball' ? b.shape : undefined, muk: b.muk !== undefined && b.muk !== b.mu ? b.muk : undefined, asp: b.shape === 'box' && (b.asp || 1) !== 1 ? b.asp : undefined, rigid: b.rigid || undefined, ang0: b.rigid && b.ang0 ? +(+b.ang0).toFixed(8) : undefined, ang: b.ang ? f(b.ang) : undefined, w: b.w ? f(b.w) : undefined, w0: b.rigid && b.w0 ? f(b.w0) : undefined, hollow: labHollowT(b) ? f(b.hollow) : undefined, chain: b.chain || undefined, rod: b.rod || undefined, trolley: b.trolley || undefined, att: b.att || undefined, tire: b.tire || undefined, hl: b.shape === 'cyl' ? b.hl : undefined, cd: b.cd > 0 ? b.cd : undefined, crr: b.crr > 0 ? b.crr : undefined, cs: b.cs > 0 && b.cs !== 450 ? b.cs : undefined, soft: b.soft || undefined, softR: b.softR || undefined, softD: b.softR ? b.softD || 2 : undefined, softF: b.softR && b.softF ? true : undefined, softK: b.softR ? b.softK : undefined, softC: b.softR ? b.softC : undefined, softI: b.softI, sq: b.sq ? b.sq.map(f) : undefined })),
      links: s.links.map(l => ({ type: l.type, a: l.a.id, b: l.b.id, via: l.via && l.via.length ? l.via.map(v => v.id) : undefined, k: l.k, L0: f(l.cg ? l.Lb : l.L0), c: l.c, cg: l.cg ? 1 : undefined, dl: l.cg ? l.dl : undefined, cgm: l.cg && l.cgm !== 'manual' ? l.cgm : undefined, cgT: l.cg && l.cgm === 'period' ? l.cgT : undefined, cgP: l.cg && l.cgm === 'period' && l.cgP ? l.cgP : undefined })),
      joints: s.joints && s.joints.length ? s.joints.map(j => ({ a: j.a.id, b: j.b.id, pa: j.pa.map(f), pb: j.pb.map(f) })) : undefined,
      zones: s.zones && s.zones.length ? s.zones.map(z => ({ x: f(z.x), y: f(z.y), w: f(z.w), h: f(z.h), E: z.E, ang: z.ang, f: z.f, ph: z.ph, B: z.B, notag: z.notag || undefined })) : undefined,
      gates: s.gates && s.gates.length ? s.gates.map(q => ({ x: f(q.x), y: f(q.y), L: f(q.L), ang: q.ang, stop: q.stop || undefined, notag: q.notag || undefined })) : undefined,
      segs: s.segs.map(g => ({ x1: f(g.x1), y1: f(g.y1), x2: f(g.x2), y2: f(g.y2), mu: g.mu, muk: g.muk !== undefined && g.muk !== g.mu ? g.muk : undefined, belt: g.belt !== undefined ? g.belt : undefined, sig: g.sig || undefined })),
      curves: s.curves.map(c => ({ pts: (c.mvM ? cartHome(c) : c.pts).map(q => [f(q[0]), f(q[1])]), mu: c.mu, muk: c.muk !== undefined && c.muk !== c.mu ? c.muk : undefined, mvM: c.mvM || undefined, mvV0: c.mvM ? c.mvV0 : undefined, mvFall: c.mvM && c.mvFall ? true : undefined, noWheels: c.mvM && c.noWheels ? true : undefined, mvRot: cartRot(c) ? true : undefined, mvMu: cartRot(c) && c.mvMu !== undefined ? c.mvMu : undefined, mvE: cartRot(c) && c.mvE !== undefined ? c.mvE : undefined, mvW0: cartRot(c) && c.mvW0 ? c.mvW0 : undefined })),
      rails: s.rails.map(r => ({ x: r.x, y: r.y, ang: r.ang, len: r.len, w: r.w, R: r.R, m: r.m, s: f(r.s), u: f(r.u), s0: f(r.s0), u0: f(r.u0), notag: r.notag || undefined })),
      tanks: s.tanks.length ? s.tanks.map(t => ({ x: f(t.x), y: f(t.y), w: t.w, h: t.h, lvl: f(s.liq && p.liq !== 'simple' ? labDepth(t) : t.lvl), lvl0: f(t.lvl0), rho: t.rho, cd: t.cd, hole: t.hole, notag: t.notag || undefined })) : undefined,
      faucets: s.faucets.length ? s.faucets.map(q => ({ x: f(q.x), y: f(q.y), rate: q.rate, on: q.on, notag: q.notag || undefined })) : undefined,
    },
  };
}
/* 世界の中身を入れかえる（履歴・道具・例題の説明は残す） */
function labReplace(r, w) {
  const s = r.s, keep = { hist: s.hist, tool: s.tool, note: s.note, presetKey: s.presetKey };
  Object.keys(s).forEach(k => delete s[k]);
  Object.assign(s, w, keep, { t: 0, _fDirty: true });
  s.sel = labFirstSel(s);
  r.refreshSeries(); labInspector(r); labUndoBtn(r);
}
function labApplyJSON(r, data) {
  const w = labWorld(); labFill(w, data.world || {});
  if (data.env || data.disp) { Object.assign(r.p, data.env ? LAB_ENV_RST : {}, Object.fromEntries(Object.entries(data.env || {}).filter(q => q[1] !== undefined)), data.disp || {}); r.buildPanel(); }
  labReplace(r, w);
}
function labLoadPreset(r, key) {
  const pr = LAB_PRESETS[key];
  labPush(r);
  const w = labWorld(); labFill(w, pr.world);
  Object.assign(r.p, LAB_ENV_RST, pr.env, LAB_DISP_DEF, pr.disp || {});
  r.buildPanel();
  r.s.note = pr.note; r.s.presetKey = key;
  /* グラフの縦軸（「時間変化」のとき） */
  const gy = pr.graph || 'v';
  if (r.graphCfg) r.graphCfg.y = gy;
  if (r.graph && r.graph.mode === 'live') r.graph.yKey = gy;
  labReplace(r, w);
  if (pr.sel !== undefined && r.s.bodies[pr.sel]) { r.s.sel = { kind: 'body', id: r.s.bodies[pr.sel].id }; labInspector(r); r.refreshSeries(); }
  if (pr.selTank !== undefined && r.s.tanks[pr.selTank]) { r.s.sel = { kind: 'tank', id: r.s.tanks[pr.selTank].id }; labInspector(r); r.refreshSeries(); }
  labToast(r.s, `例題「${pr.name}」を開きました`);
}
/* 「はじめから」：置いたときの位置と初速度にもどす */
/* はじめから：置いたときにめりこんでいる物体を押し出し、ピン・棒・糸を合わせてから始める（再生した瞬間に跳ねてエネルギーが増えないように） */
function labSettle(s, p) {
  const bs = s.bodies.filter(b => !b.fixed); if (!bs.length) return;
  const keep = bs.map(b => [b.vx, b.vy, b.w || 0]), g0 = p.g, x0 = bs.map(b => [b.x, b.y, b.ang || 0]);
  /* 動く台は、そのまま（押し出しの間に動かさない） */
  const CK = ['mvX', 'mvDy', 'mvAng', 'mvV', 'mvVy', 'mvW', 'pts', '_rb', '_prx', '_onFloor'], cs = s.curves.filter(c => c.mvM).map(c => [c, CK.map(k => c[k])]);
  p.g = 0;
  try { for (let k = 0; k < 6; k++) { for (const b of bs) { b.vx = 0; b.vy = 0; if (labRot(b)) b.w = 0; } labStep(s, p, 1e-5); } } finally { p.g = g0; for (const [c, v] of cs) CK.forEach((k, i) => { c[k] = v[i]; }); }
  bs.forEach((b, i) => {
    [b.vx, b.vy] = keep[i]; if (labRot(b)) b.w = keep[i][2];
    if (Math.hypot(b.x - x0[i][0], b.y - x0[i][1]) > 1e-4 || Math.abs((b.ang || 0) - x0[i][2]) > 1e-4) { b.x0 = b.x; b.y0 = b.y; if (labRot(b)) b.ang0 = b.ang; }
    else { b.x = x0[i][0]; b.y = x0[i][1]; if (labRot(b)) b.ang = x0[i][2]; }
    b.trail = []; b.sb = []; b.contact = {}; labFZero(b);
  });
  /* 取り付け具は、留めている本体のその点の速さで動き出す */
  for (const b of s.bodies) if (b.att) { const e = labEff(s, b); if (e) { const v = e.vel(); b.vx = b.vx0 = v[0]; b.vy = b.vy0 = v[1]; } }
  s.t = 0; s.heat = 0; s.wbelt = 0; s._trailT = 0; s._sbT = 0; s.comTr = []; s.comSb = [];
}
function labRestart(s) {
  for (const b of s.bodies) { b.Qb = 0; b.x = b.x0; b.y = b.y0; b.vx = b.vx0; b.vy = b.vy0; b.trail = []; b.sb = []; b.contact = {}; b.fx = 0; b.fy = 0; b.held = false; labFZero(b); if (b.rigid) { b.ang = b.ang0 || 0; b.w = b.w0 || 0; } }
  for (const l of s.links) { l.T = 0; l._j = 0; if (l.cg) { l.L0 = l.Lb; l._up = false; l._side = undefined; l._om = undefined; } }
  s.wzone = 0; s.wpump = 0;
  for (const c of s.curves) if (c.mvM) { if (c.mvX || c.mvDy || c.mvAng) c.pts = cartHome(c); c.mvX = 0; c.mvDy = 0; c.mvAng = 0; c.mvW = c.mvW0 || 0; c._rb = null; c._prx = null; c.mvV = c.mvV0 || 0; c.mvVy = 0; c._onFloor = false; }
  for (const c of s.curves) if (c.mvM && c.mvFall) cartSettle(s, c, cartObstacles2(s, { walls: false }, c).concat(cartRot(c) ? [[-50, 0, 60, 0]] : []));
  for (const rl of s.rails) { rl.s = rl.s0; rl.u = rl.u0; rl.I = 0; rl.emf = 0; }
  for (const t of s.tanks) { t.lvl = t.lvl0; t._disp = 0; t._hT = 0; t._qout = 0; delete t._pd; }
  for (const f of s.faucets) f._t = 0;
  for (const q of s.gates || []) { q.ev = []; q.blk = false; }
  s.drops = []; s.wwater = 0; s._nd = 0; s.liq = null; s._liqAcc = 0;
  s.heat = 0; s.wbelt = 0; s.drag = null; s._trailT = 0; s._sbT = 0; s.comTr = []; s.comSb = []; s._fDirty = true;
}
function labPos(s, ref) {
  if (!ref) return null;
  if (ref.kind === 'anchor') return s.anchors.find(a => a.id === ref.id) || null;
  if (ref.kind === 'body') {
    /* id から物体を引く表（物体の一覧が変わったら作り直す） */
    if (s._bmA !== s.bodies || s._bmN !== s.bodies.length) { s._bm = new Map(); for (const b of s.bodies) s._bm.set(b.id, b); s._bmA = s.bodies; s._bmN = s.bodies.length; }
    const o = s._bm.get(ref.id); return o && o.id === ref.id ? o : s.bodies.find(b => b.id === ref.id) || null;
  }
  if (ref.kind === 'pulley') return (s.pulleys || []).find(q => q.id === ref.id) || null;
  return null;
}
function labGet(s, ref) {
  if (!ref) return null;
  const list = { body: s.bodies, anchor: s.anchors, pulley: s.pulleys, link: s.links, joint: s.joints || (s.joints = []), seg: s.segs, curve: s.curves, rail: s.rails, tank: s.tanks, faucet: s.faucets, zone: s.zones || (s.zones = []), gate: s.gates || (s.gates = []) }[ref.kind];
  return list ? list.find(x => x.id === ref.id) || null : null;
}
const labSame = (a, b) => !!a && !!b && a.kind === b.kind && a.id === b.id;

/* ----- 元に戻す ----- */
function labPushData(r, data, tag) {
  const s = r.s, now = performance.now();
  s._fDirty = true;
  if (tag && s._histTag === tag && now - s._histAt < 900) { s._histAt = now; return; }
  s._histTag = tag; s._histAt = now;
  s.hist.push(JSON.stringify(data));
  if (s.hist.length > 60) s.hist.shift();
  labUndoBtn(r);
}
function labPush(r, tag) { labPushData(r, labToJSON(r.s, r.p), tag); }
function labUndo(r) {
  const s = r.s;
  if (!s.hist.length) { labToast(s, 'これより前にはもどせません'); return; }
  const data = JSON.parse(s.hist.pop());
  s._histTag = null;
  labApplyJSON(r, data);
  labToast(s, '1つ前にもどしました');
}
function labUndoBtn(r) { if (r._labUndo && r.s) r._labUndo.disabled = !r.s.hist.length; }
function labToast(s, text) { s.toast = { text, until: performance.now() + 2600 }; }

/* ----- 道具と選択 ----- */
function labSetTool(r, k) {
  const s = r.s;
  s.tool = k; s.pend = null; s.pendVia = []; s.drag = null;
  (r._labBtns || []).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === k)));
  if (k !== 'select' && k !== 'del' && r.playing) { r.setPlaying(false); labToast(s, '組み立てるあいだは止めています。再生で動きます'); }
}
function labSelect(r, ref) { r.s.sel = ref; labInspector(r); r.refreshSeries(); }

/* ----- 曲線（中心を通る Catmull–Rom 曲線を細かい折れ線にする） ----- */
/* ----- 動く台が、まわりのコース（直線・曲線・水槽の壁・左右の壁）をすりぬけないようにする（2D） ----- */
function cartObstacles2(s, p, c) {
  const out = [];
  for (const sg of s.segs) out.push([sg.x1, sg.y1, sg.x2, sg.y2]);
  for (const o of s.curves) { if (o === c || o.mvM) continue; const P = labCurvePoly(o).pts; for (let i = 1; i < P.length; i++) out.push([P[i - 1][0], P[i - 1][1], P[i][0], P[i][1]]); }
  for (const t of s.tanks || []) out.push([t.x, t.y, t.x, t.y + t.h], [t.x + t.w, t.y, t.x + t.w, t.y + t.h], [t.x, t.y, t.x + t.w, t.y]);
  if (p.walls) out.push([0, -1, 0, 100], [LAB_W, -1, LAB_W, 100]);
  if (c.mvFall) for (const o of s.curves) if (o !== c && o.mvM && (o.z === undefined || Math.abs(o.z - c.z) < (o.d + c.d) / 2)) { const P = cartPoly(o, 0, 0); for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; out.push([a[0], a[1], b[0], b[1], 'cart']); } }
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
  if (dy && !yOk) { if (dy < 0) { sup = true; const vy = (c.mvVy || 0) + p.g * dt; if (vy < -2.5 * p.g * dt) s.heat = (s.heat || 0) + 0.5 * c.mvM * vy * vy; } c.mvVy = 0; dy = 0; }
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
