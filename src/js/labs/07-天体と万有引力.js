'use strict';
/* ============================================================
   ラボ（天体と万有引力）
   天体を置いて速さと向きを決め、万有引力だけで動かす（多体問題をそのまま数値計算）。
   単位：太陽のまわり … au・年・太陽の質量（G ＝ 4π²）
         地球のまわり … 千 km・時間・地球の質量（G ＝ 5165.9）
   計算：リープフロッグ法。天体どうしの距離と速さに合わせて刻みを細かくする。ぶつかると合体する。
   ============================================================ */
const LS_SC = {
  sun: {
    key: 'sun', G: 4 * Math.PI * Math.PI, lu: 'au', tu: '年', mu: '太陽の質量', eps: 1e-5,   /* 0 で割らないためだけの、ごく小さい値（ぶつかれば合体する） */
    kms: 4.740470,            // 1 au/年 ＝ 4.74 km/s
    jkg: 2.24725e7,           // (1 au/年)² ＝ 2.25×10⁷ J/kg
    areaU: 'au²/年', area: v => v,
    dist: v => v, distU: 'au', dDig: 3,
    T2a3U: '年²/au³', T2a3: v => v,
    zoom: [0.1, 120], zoom0: 1.6, tsc: [0.01, 30], tsc0: 0.5, vmax: 120, clock: 2,
    kinds: {
      big: { name: '恒星', m: 1, R: 0.02, col: 'q-heat', px: 10 },
      mid: { name: '惑星', m: 3e-6, R: 0.004, col: 'q-vel', px: 5 },
      small: { name: '小天体', m: 0, R: 0.001, col: 'ink-2', px: 3 },
    },
  },
  earth: {
    key: 'earth', G: 5165.9, lu: '千km', tu: '時間', mu: '地球の質量', eps: 1e-4,
    kms: 1 / 3.6,             // 1 千km/時 ＝ 0.278 km/s
    jkg: 7.71605e4,           // (1 千km/時)² ＝ 7.72×10⁴ J/kg
    areaU: 'km²/s', area: v => v * 1e6 / 3600,
    dist: v => v * 1000, distU: 'km', dDig: 4,
    T2a3U: 's²/m³', T2a3: v => v * 3600 * 3600 / 1e18,
    zoom: [5, 3000], zoom0: 25, tsc: [0.02, 300], tsc0: 0.5, vmax: 20, clock: 1,
    kinds: {
      big: { name: '地球', m: 1, R: 6.371, col: 'q-vel', px: 7 },
      mid: { name: '月', m: 0.0123, R: 1.737, col: 'ink-3', px: 4 },
      small: { name: '人工衛星', m: 0, R: 0.02, col: 'q-force', px: 3 },
    },
  },
};
const LS_DAY = 23.9345;   // 地球の自転の周期〔時間〕
/* 質量のスライダー：[単位, 内部の単位への係数, 最小, 最大, 刻み] */
const LS_MASS = {
  sun: { big: ['太陽の質量', 1, 0.01, 10, 0.01], mid: ['地球の質量', 3.0035e-6, 0.01, 30000, 0.01] },
  earth: { big: ['地球の質量', 1, 0.01, 100, 0.01], mid: ['地球の質量', 1, 0.0001, 1, 0.0001] },
};
const LS_ICON = {
  select: KIT_ICON_SELECT, del: KIT_ICON_DEL,
  big: '<circle cx="10" cy="10" r="5" fill="currentColor"/><path d="M10 1.5v2.5M10 16v2.5M1.5 10h2.5M16 10h2.5M4 4l1.8 1.8M14.2 14.2L16 16M4 16l1.8-1.8M14.2 5.8L16 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  mid: '<circle cx="10" cy="10" r="4.2" fill="currentColor"/><ellipse cx="10" cy="10" rx="8.5" ry="3" fill="none" stroke="currentColor" stroke-width="1.4" transform="rotate(-20 10 10)"/>',
  small: '<rect x="8" y="8" width="4" height="4" fill="currentColor"/><path d="M2.5 7.5h5v5h-5zM12.5 7.5h5v5h-5z" fill="none" stroke="currentColor" stroke-width="1.3"/>',
};
const LS_TOOLS = [
  ['道具', [['select', '選ぶ・動かす'], ['del', '取り除く']]],
  ['天体を置く', [['big', '重い天体（恒星・地球）'], ['mid', '中くらいの天体（惑星・月）'], ['small', '小さな天体（人工衛星など）']]],
];
const LS_HINT = {
  select: '天体や矢印の先をドラッグ。何もない所をドラッグすると、見る場所が動きます',
  del: '取り除く天体をクリック',
  big: 'クリックで置く。ドラッグすると、速さと向きを決めて置けます',
  mid: 'クリックで円軌道の速さで置く。ドラッグすると、速さと向きを決めて置けます',
  small: 'クリックで円軌道の速さで置く。ドラッグすると、速さと向きを決めて置けます',
};
const LS_FRAMES = [
  { label: '固定', value: 'fixed' }, { label: '重心が中心', value: 'com' },
  { label: '選んだ天体が中心', value: 'sel' }, { label: '選んだ天体といっしょに回る', value: 'rot' },
];

/* ----- 例題 ----- */
const LS_PRESETS = {
  empty: { name: '何もない宇宙', sc: 'sun', note: '', env: { zoom: 1.5, tsc: 0.5 }, build: () => {} },
  sunEarth: {
    name: '太陽と地球', sc: 'sun',
    note: '地球は太陽のまわりを、ほぼ円軌道で 1 年かけて 1 周します（速さ 約 30 km/s）。地球を選んで、速度の矢印の先をドラッグすると、速さを変えたときの軌道が調べられます。止めているときは、この先の道すじが点線で出ます。',
    env: { zoom: 1.5, tsc: 0.5 },
    build: s => { const S = lsAdd(s, 'big', { name: '太陽' }); const E = lsAdd(s, 'mid', { name: '地球', x: 1 }); lsCirc(s, E, S); lsZeroP(s); },
    sel: '地球',
  },
  kepler: {
    name: '楕円軌道とケプラーの法則', sc: 'sun',
    note: '惑星は、太陽を焦点の 1 つとする楕円の上を動きます（第 1 法則）。色のついた扇形は、同じ時間に太陽と惑星を結ぶ線が通った部分で、どれも面積が等しくなります（第 2 法則：面積速度一定）。太陽に近いところでは速く、遠いところではゆっくり動きます。',
    env: { zoom: 1.35, tsc: 0.35, kepler: true, panX: 0.75 },
    build: s => { const S = lsAdd(s, 'big', { name: '太陽' }); const P = lsAdd(s, 'mid', { name: '惑星' }); lsKep(s, P, S, 0.5, 0.6, Math.PI); },
    sel: '惑星', graphY: 'v',
  },
  inner: {
    name: '水星・金星・地球・火星', sc: 'sun',
    note: '4 つの惑星の軌道です。惑星を 1 つずつ選んで「いまの値を記録」を押し、記録表のグラフ（a³ と T²）を見ると、比例することがわかります（ケプラーの第 3 法則：T²／a³ が一定）。',
    env: { zoom: 1.8, tsc: 0.5 },
    build: s => {
      const S = lsAdd(s, 'big', { name: '太陽' });
      const P = [['水星', 0.387, 0.2056, 1.66e-7, 0.4, 'ink-3'], ['金星', 0.723, 0.0068, 2.45e-6, 2.2, 'q-heat'], ['地球', 1.0, 0.0167, 3.0e-6, 4.0, 'q-vel'], ['火星', 1.524, 0.0934, 3.2e-7, 5.4, 'q-force']];
      for (const [name, a, e, m, ang, col] of P) { const b = lsAdd(s, 'mid', { name, m, col }); lsKep(s, b, S, a * (1 - e), e, ang); }
      lsZeroP(s);
    },
    sel: '地球',
  },
  comet: {
    name: 'ハレー彗星（細長い楕円）', sc: 'sun',
    note: 'ハレー彗星の軌道は、とても細長い楕円です（離心率 0.97、周期 約 76 年）。太陽に近づくと速く、遠い所ではゆっくり動きます。扇形の面積はどれも等しくなっています。小さな円は地球の軌道です。',
    env: { zoom: 13, tsc: 8, kepler: true, panX: -16.5 },
    build: s => { const S = lsAdd(s, 'big', { name: '太陽' }); const E = lsAdd(s, 'mid', { name: '地球', x: 1 }); lsCirc(s, E, S); const H = lsAdd(s, 'small', { name: 'ハレー彗星', col: 'q-mom' }); lsKep(s, H, S, 0.586, 0.967, 0); },
    sel: 'ハレー彗星', graphY: 'r',
  },
  trojan: {
    name: '木星とトロヤ群（ラグランジュ点）', sc: 'sun',
    note: '木星と同じ軌道の上で、木星の 60° 前と 60° 後ろ（L4・L5 点）には、小天体がたまりやすい場所があります。見方を「木星といっしょに回る」にしてあるので、木星は止まって見え、小天体は L4・L5 のまわりをゆっくり行き来します（トロヤ群）。',
    env: { zoom: 6.5, tsc: 10, frame: 'rot', trail: 'long' },
    build: s => {
      const S = lsAdd(s, 'big', { name: '太陽' }), J = lsAdd(s, 'mid', { name: '木星', m: 9.55e-4, col: 'q-heat' });
      lsPair(s, S, J, 5.2, 0);
      const w = Math.sqrt(s.G * (S.m + J.m) / 5.2 ** 3);
      const offs = [[0, 0], [0.02, 0], [0, 0.25], [-0.03, 0], [0.01, -0.2]];   // 〔au, rad〕L4・L5 からのずれ
      offs.forEach(([dr, da], i) => {
        for (const sg of [1, -1]) {
          const ang = sg * (Math.PI / 3 + da), rr = 5.2 + dr;
          const x = rr * Math.cos(ang), y = rr * Math.sin(ang);
          lsAdd(s, 'small', { name: `${sg > 0 ? 'L4' : 'L5'}-${i + 1}`, x, y, vx: -w * y, vy: w * x, col: sg > 0 ? 'q-mom' : 'q-pos' });
        }
      });
    },
    sel: '木星',
  },
  binary: {
    name: '連星（重心のまわりを回る 2 つの星）', sc: 'sun',
    note: '2 つの恒星が、おたがいの引力で共通の重心のまわりを回ります。重い星ほど重心の近くを小さく回ります。見方を「固定」や「選んだ天体が中心」に変えると、動き方の見え方が変わります。',
    env: { zoom: 2.2, tsc: 0.6, frame: 'com' },
    build: s => { const A = lsAdd(s, 'big', { name: '星 A', m: 1 }), B = lsAdd(s, 'big', { name: '星 B', m: 0.5, col: 'q-vel' }); lsPair(s, A, B, 1.2, 0, 0.5); },
  },
  eight: {
    name: '3 つの星の 8 の字（3 体問題）', sc: 'sun',
    note: '同じ質量の 3 つの星が、同じ 8 の字の道すじを追いかけ合う、特別な解です（2000 年に証明）。3 つ以上の天体の動きは一般にはとても複雑で、少しのずれが大きく育ちます。星を 1 つ選んで速度の矢印を少し変えてみましょう。',
    env: { zoom: 1.3, tsc: 0.25, frame: 'com', trail: 'long' },
    build: s => {
      const k = 2 * Math.PI, x1 = -0.97000436, y1 = 0.24308753, vx3 = -0.93240737 * k, vy3 = -0.86473146 * k;
      lsAdd(s, 'big', { name: '星 1', x: x1, y: y1, vx: -vx3 / 2, vy: -vy3 / 2, col: 'q-heat' });
      lsAdd(s, 'big', { name: '星 2', x: -x1, y: -y1, vx: -vx3 / 2, vy: -vy3 / 2, col: 'q-vel' });
      lsAdd(s, 'big', { name: '星 3', x: 0, y: 0, vx: vx3, vy: vy3, col: 'q-mom' });
    },
  },
  swingby: {
    name: 'スイングバイ（引力で加速する）', sc: 'sun',
    note: '探査機が、動いている大きな惑星のすぐ後ろを通ると、惑星の引力に引っぱられて速くなります（スイングバイ）。惑星から見ると速さは変わらず向きだけが変わりますが、惑星が動いているので、太陽から見た速さが大きくなります。探査機を選んで、グラフで速さの変化を見ましょう。',
    env: { zoom: 1.4, tsc: 0.12 },
    build: s => {
      lsAdd(s, 'mid', { name: '惑星', m: 0.01, x: -1.6, y: 0, vx: 3, vy: 0, col: 'q-heat', R: 0.01 });
      lsAdd(s, 'small', { name: '探査機', x: LS_SWING.x, y: -1.4, vx: 0, vy: 2.6, col: 'q-mom' });
    },
    sel: '探査機', graphY: 'v',
  },
  cannon: {
    name: 'ニュートンの大砲（人工衛星）', sc: 'earth',
    note: 'とても高い山（高さ 200 km）の上から、ちがう速さで水平に打ち出します。速さが大きいほど遠くまで飛び、約 7.8 km/s で地球を回り続け（円軌道）、さらに速いと楕円軌道、11.2 km/s 以上では地球から離れていきます。地表すれすれの円軌道の速さ 7.9 km/s を第一宇宙速度、地球から脱出できる速さ 11.2 km/s を第二宇宙速度といいます。',
    env: { zoom: 22, tsc: 0.4 },
    build: s => {
      lsAdd(s, 'big', { name: '地球', fixed: true });
      s.mountain = { h: 0.2 };
      const r = 6.371 + 0.2;
      [[5.0, 'ink-2'], [7.0, 'q-force'], [7.79, 'q-pos'], [9.5, 'q-mom'], [11.2, 'q-heat']].forEach(([v, col]) => lsAdd(s, 'small', { name: `${v.toFixed(1)} km/s`, x: 0, y: r, vx: v * 3.6, vy: 0, col }));
    },
    sel: '7.8 km/s',
  },
  moon: {
    name: '地球と月', sc: 'earth',
    note: '月は地球のまわりを約 27.3 日（655 時間）で 1 周します（距離 約 38 万 km、速さ 約 1.0 km/s）。地球も、地球と月の重心（地球の中心から約 4700 km、地球の内側）のまわりを小さく回っています。見方を「固定」にすると、地球のゆれがわかります。',
    env: { zoom: 450, tsc: 40, frame: 'com' },
    build: s => { const E = lsAdd(s, 'big', { name: '地球' }), M = lsAdd(s, 'mid', { name: '月' }); lsPair(s, E, M, 384.4, Math.PI / 2); },
    sel: '月',
  },
  geo: {
    name: '静止衛星', sc: 'earth',
    note: '地上から約 3 万 6 千 km（中心から 42164 km）の円軌道では、1 周にかかる時間が地球の自転と同じ約 24 時間になります。赤い印（地上の 1 点）と静止衛星がいつも同じ向きにあるので、地上からは止まって見えます。低い所を回る国際宇宙ステーション（高さ約 400 km、約 1.5 時間で 1 周）と比べましょう。',
    env: { zoom: 50, tsc: 3 },
    build: s => {
      lsAdd(s, 'big', { name: '地球', fixed: true, spin: true });
      const G = s.G, r1 = 42.164, r2 = 6.771;
      lsAdd(s, 'small', { name: '静止衛星', x: 0, y: r1, vx: -Math.sqrt(G / r1), vy: 0, col: 'q-force' });
      lsAdd(s, 'small', { name: '宇宙ステーション', x: 0, y: -r2, vx: Math.sqrt(G / r2), vy: 0, col: 'q-mom' });
    },
    sel: '静止衛星',
  },
  emptySun: { name: '何もない空間（太陽のまわりの単位）', sc: 'sun', note: '', env: { zoom: 2, tsc: 0.5 }, build: () => {} },
  emptyEarth: { name: '何もない空間（地球のまわりの単位）', sc: 'earth', note: '', env: { zoom: 30, tsc: 0.5 }, build: () => {} },
};
const LS_SWING = { x: -0.07 };   // スイングバイの探査機のはじめの x（惑星のすぐ後ろを通るように調整した値）

/* ----- 天体 ----- */
function lsWorld(sc) {
  return { sc, G: LS_SC[sc].G, bodies: [], nid: 1, sel: null, tool: 'select', hist: [], note: '', toast: null, t: 0, marks: [], pan: { x: 0, y: 0 }, mountain: null, frameKey: '' };
}
function lsAdd(s, kind, o = {}) {
  const K = LS_SC[s.sc].kinds[kind], n = s.bodies.filter(b => b.kind === kind).length + 1;
  const b = Object.assign({ id: 'b' + (s.nid++), kind, name: `${K.name}${n}`, m: K.m, R: K.R, col: K.col, x: 0, y: 0, vx: 0, vy: 0, fixed: false, spin: false }, o);
  b.ax = 0; b.ay = 0; b.tr = [];
  if (kind === 'small') b.m = 0;
  s.bodies.push(b); s.accOK = false;
  return b;
}
/* いまの配置を「はじめ」として覚える（「はじめから」でここにもどる。合体した天体ももどる） */
const LS_KEEP = ['id', 'kind', 'name', 'm', 'R', 'col', 'x', 'y', 'vx', 'vy', 'fixed', 'spin', 'pass'];
function lsSnap(s) { s.init = s.bodies.map(b => { const o = {}; for (const k of LS_KEEP) o[k] = b[k]; return o; }); s.initMarks = s.mountain; }
const lsGet = (s, id) => (id ? s.bodies.find(b => b.id === id) || null : null);
function lsCOM(s, B = s.bodies) {
  let M = 0, x = 0, y = 0, vx = 0, vy = 0;
  for (const b of B) { M += b.m; x += b.m * b.x; y += b.m * b.y; vx += b.m * b.vx; vy += b.m * b.vy; }
  if (M <= 0) return { x: 0, y: 0, vx: 0, vy: 0, M: 0 };
  return { x: x / M, y: y / M, vx: vx / M, vy: vy / M, M };
}
/* 運動量の合計を 0 にする（いちばん重い天体の速度で調整） */
function lsZeroP(s) {
  const big = s.bodies.reduce((a, b) => (!a || b.m > a.m ? b : a), null); if (!big || big.fixed) return;
  let px = 0, py = 0; for (const b of s.bodies) if (b !== big) { px += b.m * b.vx; py += b.m * b.vy; }
  big.vx = -px / big.m; big.vy = -py / big.m;
}
/* b を P のまわりの円軌道の速さにする（反時計回り） */
function lsCirc(s, b, P, dir = 1) {
  const dx = b.x - P.x, dy = b.y - P.y, d = Math.hypot(dx, dy) || 1, v = Math.sqrt(s.G * (P.m + b.m) / d);
  b.vx = P.vx - dir * v * dy / d; b.vy = P.vy + dir * v * dx / d;
}
/* b を P のまわりの楕円軌道にのせる（近点距離 rp、離心率 e、近点の向き ang） */
function lsKep(s, b, P, rp, e, ang) {
  const mu = s.G * (P.m + b.m), v = Math.sqrt(mu * (1 + e) / rp);
  b.x = P.x + rp * Math.cos(ang); b.y = P.y + rp * Math.sin(ang);
  b.vx = P.vx - v * Math.sin(ang); b.vy = P.vy + v * Math.cos(ang);
}
/* 2 つの天体 A・B を、重心を原点として回らせる（距離 d は近点距離、離心率 e） */
function lsPair(s, A, B, d, ang, e = 0) {
  const M = A.m + B.m, v = Math.sqrt(s.G * M * (1 + e) / d), c = Math.cos(ang), sn = Math.sin(ang);
  const fa = B.m / M, fb = A.m / M;
  A.x = -fa * d * c; A.y = -fa * d * sn; B.x = fb * d * c; B.y = fb * d * sn;
  A.vx = fa * v * sn; A.vy = -fa * v * c; B.vx = -fb * v * sn; B.vy = fb * v * c;
}
/* b をいちばん強く引いている天体（中心の天体） */
function lsPrimary(s, b, B = s.bodies) {
  let best = null, f = 0;
  for (const o of B) { if (o === b || o.m <= 0) continue; const d2 = (o.x - b.x) ** 2 + (o.y - b.y) ** 2; const ff = o.m / Math.max(d2, 1e-12); if (ff > f) { f = ff; best = o; } }
  return best;
}
/* b の P に対する軌道の要素 */
function lsOrbit(s, b, P) {
  if (!b || !P) return null;
  const mu = s.G * (P.m + b.m), rx = b.x - P.x, ry = b.y - P.y, vx = b.vx - P.vx, vy = b.vy - P.vy;
  const r = Math.hypot(rx, ry), v2 = vx * vx + vy * vy, eps = v2 / 2 - mu / r, hz = rx * vy - ry * vx;
  const ex = ((v2 - mu / r) * rx - (rx * vx + ry * vy) * vx) / mu, ey = ((v2 - mu / r) * ry - (rx * vx + ry * vy) * vy) / mu;
  const a = eps < 0 ? -mu / (2 * eps) : NaN, T = eps < 0 ? 2 * Math.PI * Math.sqrt(a ** 3 / mu) : NaN;
  return { mu, r, v: Math.sqrt(v2), eps, hz, e: Math.hypot(ex, ey), a, T, rx, ry, ang: Math.atan2(ry, rx) };
}

/* ----- 計算 ----- */
function lsAcc(s, B, G, e2) {
  for (const b of B) { b.ax = 0; b.ay = 0; }
  for (let i = 0; i < B.length; i++) {
    const a = B[i];
    for (let j = i + 1; j < B.length; j++) {
      const b = B[j]; if (a.m <= 0 && b.m <= 0) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy + e2, dd = Math.sqrt(d2), f = G / (d2 * dd);
      /* 中を通れる天体（一様な密度）の内側では、引く力は中心からの距離に比例する */
      const fa = b.pass && dd < b.R ? G / (b.R * b.R * b.R) : f, fb = a.pass && dd < a.R ? G / (a.R * a.R * a.R) : f;
      a.ax += fa * b.m * dx; a.ay += fa * b.m * dy; b.ax -= fb * a.m * dx; b.ay -= fb * a.m * dy;
    }
  }
}
/* 刻みの大きさ：近い天体どうしの「落ちる時間」と「すれちがう時間」の 1/25（4 次の方法なので、1/100 の 2 次の方法より、同じ計算量でずっと正確） */
function lsSubDt(B, G) {
  let tau = Infinity;
  for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
    const a = B[i], b = B[j], M = a.m + b.m; if (M <= 0) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) + 1e-9, v = Math.hypot(b.vx - a.vx, b.vy - a.vy) + 1e-12;
    tau = Math.min(tau, Math.sqrt(d * d * d / (G * M)), d / v);
  }
  return 0.04 * tau;
}
/* ぶつかったら合体（質量のない天体は消える）。合体したら true */
function lsCollide(s, B, onHit) {
  let hit = false;
  for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
    const a = B[i], b = B[j]; if (!a || !b || (a.m <= 0 && b.m <= 0)) continue;
    if (Math.hypot(b.x - a.x, b.y - a.y) >= a.R + b.R || a.pass || b.pass) continue;
    const big = a.m > b.m || (a.m === b.m && a.fixed) ? a : b, sm = big === a ? b : a, M = big.m + sm.m;
    if (onHit) onHit(big, sm);
    if (!big.fixed && M > 0) { big.vx = (big.m * big.vx + sm.m * sm.vx) / M; big.vy = (big.m * big.vy + sm.m * sm.vy) / M; big.x = (big.m * big.x + sm.m * sm.x) / M; big.y = (big.m * big.y + sm.m * sm.y) / M; }
    if (sm.m > 0) big.R = Math.cbrt(big.R ** 3 + sm.R ** 3);
    big.m = M; B.splice(B.indexOf(sm), 1); hit = true; j = i;
  }
  return hit;
}
/* 4 次のシンプレクティック法（PEFRL、Omelyan ほか 2002 年）の係数。1 刻みに引力を 4 回計算する。細長い楕円でも軌道がずれにくい */
const LS_X = 0.1786178958448091, LS_L = -0.2123418310626054, LS_C = -0.06626458266981849;
/* dt だけ進める（B を直接動かす。予想の計算にも使う） */
function lsAdvance(B, G, e2, dt, s, maxSub = 3000) {
  let t = 0, n = 0;
  if (!s || !s.accOK) { lsAcc(s, B, G, e2); if (s) s.accOK = true; }
  while (t < dt - 1e-15 && n++ < maxSub) {
    const h = Math.min(dt - t, lsSubDt(B, G));
    const mv = k => { for (const b of B) if (!b.fixed && !b.held) { b.x += k * h * b.vx; b.y += k * h * b.vy; } };
    const kick = k => { lsAcc(s, B, G, e2); for (const b of B) if (!b.fixed && !b.held) { b.vx += k * h * b.ax; b.vy += k * h * b.ay; } };
    mv(LS_X); kick(0.5 - LS_L); mv(LS_C); kick(LS_L); mv(1 - 2 * (LS_C + LS_X)); kick(LS_L); mv(LS_C); kick(0.5 - LS_L); mv(LS_X);
    if (lsCollide(s, B, s && s.onHit)) lsAcc(s, B, G, e2);
    t += h;
  }
  lsAcc(s, B, G, e2);   /* 引力の矢印に使う、いまの位置での加速度 */
  if (t < dt - 1e-12) for (const b of B) if (!b.fixed && !b.held) { b.x += (dt - t) * b.vx; b.y += (dt - t) * b.vy; }
}
/* 見る座標（frame）：表示の座標 ＝ R(−θ)(位置 − 中心) */
function lsFrame(s, p, B = s.bodies, selId = s.sel) {
  const sel = B.find(b => b.id === selId);
  let mode = p.frame; if ((mode === 'sel' || mode === 'rot') && !sel) mode = 'com';
  let cx = 0, cy = 0, th = 0;
  if (mode === 'com') { const c = lsCOM({ bodies: B }, B); cx = c.x; cy = c.y; }
  else if (mode === 'sel') { cx = sel.x; cy = sel.y; }
  else if (mode === 'rot') { const c = lsCOM({ bodies: B }, B); cx = c.x; cy = c.y; th = Math.atan2(sel.y - cy, sel.x - cx); if (Math.hypot(sel.x - cx, sel.y - cy) < 1e-9) th = 0; }
  return { mode, cx, cy, th, c: Math.cos(th), s: Math.sin(th), key: mode + (mode === 'sel' || mode === 'rot' ? sel.id : '') };
}
const lsToD = (F, x, y) => { const dx = x - F.cx, dy = y - F.cy; return [dx * F.c + dy * F.s, -dx * F.s + dy * F.c]; };
const lsFromD = (F, X, Y) => [F.cx + X * F.c - Y * F.s, F.cy + X * F.s + Y * F.c];
const lsVecD = (F, vx, vy) => [vx * F.c + vy * F.s, -vx * F.s + vy * F.c];
const lsVecW = (F, X, Y) => [X * F.c - Y * F.s, X * F.s + Y * F.c];

function lsStep(s, p, dt) {
  const sc = LS_SC[s.sc], B = s.bodies;
  s.onHit = (big, sm) => {
    s.marks.push({ on: big.id, dx: sm.x - big.x, dy: sm.y - big.y, col: sm.col });
    if (s.marks.length > 60) s.marks.shift();
    kitToast(s, sm.m > 0 ? `${sm.name}が${big.name}にぶつかって合体しました` : `${sm.name}が${big.name}にぶつかりました`);
    if (s.sel === sm.id) s.sel = big.id;
    s.kep = null; s.lap = null; s.dirty = true;
  };
  const N = B.length, maxSub = clamp(Math.floor(1.2e5 / (N * N + 1)), 40, 3000);
  lsAdvance(B, s.G, sc.eps * sc.eps, dt, s, maxSub);
  // 通った跡（見る座標で記録する）
  const F = lsFrame(s, p);
  if (F.key !== s.frameKey) { for (const b of B) b.tr = []; s.frameKey = F.key; }
  s.trT = (s.trT || 0) + dt;
  const every = p.tsc / 90;
  if (s.trT >= every) {
    s.trT = 0; const max = p.trail === 'long' ? 2400 : p.trail === 'short' ? 240 : 0;
    for (const b of B) { const [X, Y] = lsToD(F, b.x, b.y); b.tr.push(X, Y); if (b.tr.length > max * 2) b.tr.splice(0, b.tr.length - max * 2); }
  }
  // 面積速度の扇形・1 周の時間（選んだ天体）
  const b = lsGet(s, s.sel), P = b && lsPrimary(s, b), o = lsOrbit(s, b, P);
  if (o && P) {
    if (!s.lap || s.lap.id !== b.id || s.lap.pid !== P.id) s.lap = { id: b.id, pid: P.id, ang: o.ang, acc: 0, t0: s.t + dt, T: NaN };
    else {
      let d = o.ang - s.lap.ang; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
      s.lap.acc += d; s.lap.ang = o.ang;
      if (Math.abs(s.lap.acc) >= TAU) { const te = s.t + dt - dt * (Math.abs(s.lap.acc) - TAU) / Math.max(1e-12, Math.abs(d));   /* ちょうど 1 周した時刻（コマの途中） */ s.lap.T = te - s.lap.t0; s.lap.t0 = te; s.lap.acc -= Math.sign(s.lap.acc) * TAU; }
    }
    if (p.kepler && Number.isFinite(o.T)) {
      if (!s.kep || s.kep.id !== b.id || s.kep.pid !== P.id) s.kep = { id: b.id, pid: P.id, T: o.T, t0: s.t, pts: [] };
      const K = s.kep, step = K.T / 12 / 24;
      const last = K.pts[K.pts.length - 1];
      if (!last || s.t + dt - last[2] >= step) K.pts.push([o.rx, o.ry, s.t + dt]);
      const keep = s.t + dt - K.T * 1.04;
      while (K.pts.length && K.pts[0][2] < keep - step) K.pts.shift();
    }
  } else { s.lap = null; }
  if (!p.kepler) s.kep = null;
}

/* ----- 描画 ----- */
function lsArrowK(s, p) { const v = Math.sqrt(s.G / p.zoom); return 60 / v; }   // 速さ 1（内部の単位）を何 px で描くか
function lsDraw(g, s, p, st, r) {
  const sc = LS_SC[s.sc], Z = p.zoom;
  st.fit(s.pan.x - Z, s.pan.x + Z, s.pan.y - Z, s.pan.y + Z, { l: 8, r: 8, t: 42, b: 8 });
  st.paper();
  const X = st.X.bind(st), Y = st.Y.bind(st), ink = C('ink'), F = lsFrame(s, p), B = s.bodies;
  const P = (x, y) => { const [a, b] = lsToD(F, x, y); return [X(a), Y(b)]; };
  const pxR = b => Math.max(LS_SC[s.sc].kinds[b.kind].px, st.L(b.R));
  // 面積速度の扇形
  if (s.kep && s.kep.pts.length > 1) lsDrawKepler(g, s, p, st, F);
  // 通った跡
  if (p.trail !== 'none' && GH_ON) for (let k = r.past.list.length - 1; k >= 0; k--) { const q = r.past.list[k]; if (q.frame !== s.frameKey) continue; for (const t of q.tr || []) {
    g.save(); g.strokeStyle = PastRuns.color(k, 0.5); g.lineWidth = 1.5; g.lineJoin = 'round'; g.beginPath();
    for (let i = 0; i < t.length; i += 2) { const x = X(t[i]), y = Y(t[i + 1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke(); g.restore();
  } }
  if (p.trail !== 'none') for (const b of B) {
    const t = b.tr; if (t.length < 4) continue;
    g.save(); g.strokeStyle = rgba(C(b.col), 0.75); g.lineWidth = 1.6; g.lineJoin = 'round'; g.beginPath();
    for (let i = 0; i < t.length; i += 2) { const x = X(t[i]), y = Y(t[i + 1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke(); g.restore();
  }
  // この先の道すじ（止めているとき）
  if (p.pred && !r.playing && B.length && B.length <= 30) lsDrawPred(g, s, p, st);
  // 地球の上の山（ニュートンの大砲）
  const earth = B.find(b => b.kind === 'big' && b.name === '地球');
  if (s.mountain && earth) {
    const [ex, ey] = P(earth.x, earth.y), R = Math.max(LS_SC[s.sc].kinds.big.px, st.L(earth.R)), Hh = Math.max(8, st.L(s.mountain.h));
    const [ux, uy] = lsVecD(F, 0, 1), sx = ux, sy = -uy, nx = -sy, ny = sx, wd = Math.max(9, Hh * 1.1);
    g.save(); g.beginPath();
    g.moveTo(ex + sx * (R - 2) + nx * wd, ey + sy * (R - 2) + ny * wd); g.lineTo(ex + sx * (R + Hh), ey + sy * (R + Hh)); g.lineTo(ex + sx * (R - 2) - nx * wd, ey + sy * (R - 2) - ny * wd); g.closePath();
    g.fillStyle = mixHex(C('sheet'), C('q-force'), 0.45); g.fill(); g.strokeStyle = ink; g.lineWidth = 1.2; g.stroke(); g.restore();
  }
  // ぶつかった所
  for (const m of s.marks) { const on = lsGet(s, m.on); if (!on) continue; const [x, y] = P(on.x + m.dx, on.y + m.dy); g.save(); g.strokeStyle = C(m.col); g.lineWidth = 2; g.beginPath(); g.moveTo(x - 4, y - 4); g.lineTo(x + 4, y + 4); g.moveTo(x + 4, y - 4); g.lineTo(x - 4, y + 4); g.stroke(); g.restore(); }
  // ラグランジュ点 L4・L5（回転する座標で、選んだ天体と中心の天体がつくる正三角形の頂点）
  const sel0 = lsGet(s, s.sel), pri0 = sel0 && lsPrimary(s, sel0);
  if (F.mode === 'rot' && sel0 && pri0 && sel0.m > 0) {
    const [ax, ay] = lsToD(F, pri0.x, pri0.y), [bx, by] = lsToD(F, sel0.x, sel0.y), mx = (ax + bx) / 2, my = (ay + by) / 2, h3 = Math.sqrt(3) / 2;
    for (const sg of [1, -1]) {
      const lx = mx - sg * (by - ay) * h3, ly = my + sg * (bx - ax) * h3;
      g.save(); g.setLineDash([3, 5]); g.strokeStyle = rgba(C('ink-2'), 0.6); g.lineWidth = 1; g.beginPath(); g.moveTo(X(ax), Y(ay)); g.lineTo(X(lx), Y(ly)); g.lineTo(X(bx), Y(by)); g.stroke(); g.restore();
      D.circle(g, X(lx), Y(ly), 4, null, C('ink-2'), 1.5);
      D.text(g, sg > 0 ? 'L4' : 'L5', X(lx) + 7, Y(ly) + 14, { size: 11, weight: 800, color: C('ink-2') });
    }
  }
  // 天体
  const k = lsArrowK(s, p), nSmall = B.filter(b => b.kind === 'small').length;
  for (const b of [...B].sort((u, w) => (w.pass ? 1 : 0) - (u.pass ? 1 : 0))) {
    const [x, y] = P(b.x, b.y), R = pxR(b), on = s.sel === b.id || s.hover === b.id;
    if (on) D.circle(g, x, y, R + 6, rgba(s.tool === 'del' && s.hover === b.id ? C('q-force') : C('accent'), s.sel === b.id ? 0.35 : 0.22));
    if (b.kind === 'big' && s.sc === 'sun') { const gr = g.createRadialGradient(x, y, R * 0.3, x, y, R * 2.2); gr.addColorStop(0, rgba(C(b.col), 0.35)); gr.addColorStop(1, rgba(C(b.col), 0)); g.fillStyle = gr; g.beginPath(); g.arc(x, y, R * 2.2, 0, TAU); g.fill(); }
    if (b.pass) g.globalAlpha = 0.55;
    if (R >= 3 && C(b.col)[0] === '#') { if (b.kind === 'big' && s.sc === 'sun') kGlow(g, x, y, R * 1.6, C(b.col), 0.6); kBall(g, x, y, R, C(b.col)); } else D.circle(g, x, y, R, C(b.col), b.kind === 'small' ? null : ink, b.kind === 'small' ? 1 : 1.3);
    if (b.pass) { g.globalAlpha = 1; for (const q of B) { if (q === b || q.kind !== 'small') continue; const [qx, qy] = P(q.x, q.y), a = Math.atan2(qy - y, qx - x); g.save(); g.setLineDash([5, 4]); D.line(g, x - R * Math.cos(a), y - R * Math.sin(a), x + R * Math.cos(a), y + R * Math.sin(a), rgba(C('ink'), 0.6), 2); g.restore(); break; } }
    if (b.spin) {   // 地球の自転（赤い印は地上の 1 点）
      const a = Math.PI / 2 + TAU * s.t / LS_DAY - F.th;
      g.save(); g.setLineDash([3, 3]); D.line(g, x, y, x + R * Math.cos(a), y - R * Math.sin(a), rgba(C('sheet'), 0.9), 1.4); g.restore();
      D.circle(g, x + R * Math.cos(a), y - R * Math.sin(a), 3.5, C('q-force'), C('sheet'), 1.2);
    }
    if (b.fixed) D.text(g, '固定', x, y + R + 12, { size: 9.5, align: 'center', color: C('ink-2') });
    if (p.vel && !b.fixed && s.sel !== b.id && (b.kind !== 'small' || B.length <= 6)) {
      const [vx, vy] = lsVecD(F, b.vx, b.vy); const L = Math.hypot(vx, vy) * k;
      if (L > 3) D.arrow(g, x, y, x + vx * k, y - vy * k, C('q-vel'), s.sel === b.id ? 2.4 : 1.6);
    }
    if (p.force && b.m >= 0 && !b.fixed) {
      const [ax, ay] = lsVecD(F, b.ax, b.ay), ka = 50 / (s.G / (p.zoom * p.zoom)), L = Math.hypot(ax, ay) * ka;
      if (L > 3) { const f = Math.min(1, 90 / L); D.arrow(g, x, y, x + ax * ka * f, y - ay * ka * f, C('q-force'), 1.8); }
    }
    if (p.names && (b.kind !== 'small' || nSmall <= 6 || s.sel === b.id)) D.text(g, b.name, x + R + 5, y - R - 3, { size: 11, weight: 700, color: ink, bg: rgba(C('sheet'), 0.7) });
  }
  // 選んだ天体の速度の矢印の先（ドラッグで変えられる）
  const sb = lsGet(s, s.sel);
  if (sb && s.tool === 'select' && !sb.fixed) {
    const [x, y] = P(sb.x, sb.y), [vx, vy] = lsVecD(F, sb.vx, sb.vy);
    D.arrow(g, x, y, x + vx * k, y - vy * k, C('q-vel'), 2.6);
    D.circle(g, x + vx * k, y - vy * k, 6.5, C('sheet'), C('q-vel'), 2.2);
  }
  // 置いている途中
  const d = s.drag;
  if (d && d.kind === 'place' && d.moved) { const [x, y] = P(d.b.x, d.b.y); D.arrow(g, x, y, d.px, d.py, C('q-vel'), 2.4, 10); D.text(g, `${fmt(Math.hypot(d.b.vx, d.b.vy) * sc.kms, 3)} km/s`, d.px + 8, d.py - 8, { size: 12, weight: 700, color: C('q-vel'), bg: rgba(C('sheet'), 0.85) }); }
  // 目盛り（見ている範囲の大きさ）
  lsScaleBar(g, s, st);
  st.barLeft(LS_HINT[s.tool] || '');
  if (F.mode === 'rot') st.barRight('回転する座標で見ています');
  if (!B.length) D.text(g, '左の「天体を置く」から選んで、クリックすると天体を置けます', st.w / 2, st.h / 2, { size: 14, align: 'center', weight: 700, color: C('ink-2'), bg: rgba(C('sheet'), 0.85) });
  kitDrawToast(g, s, st, st.h - 46);
}
function lsScaleBar(g, s, st) {
  const sc = LS_SC[s.sc], want = 110 / st.view.scale, L = niceStep(want);
  const px = L * st.view.scale, x0 = 16, y0 = st.h - 18;
  g.save(); g.strokeStyle = C('ink'); g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y0 - 5); g.lineTo(x0, y0); g.lineTo(x0 + px, y0); g.lineTo(x0 + px, y0 - 5); g.stroke(); g.restore();
  const val = s.sc === 'earth' ? `${fmt(L * 1000, 3)} km` : `${fmt(L, 3)} au`;
  D.text(g, val, x0 + px / 2, y0 - 7, { size: 11, align: 'center', weight: 700, color: C('ink-2') });
}
function lsDrawKepler(g, s, p, st, F) {
  const K = s.kep, P = lsGet(s, K.pid); if (!P) return;
  const X = st.X.bind(st), Y = st.Y.bind(st), dT = K.T / 12;
  const [cx, cy] = lsToD(F, P.x, P.y);
  const groups = new Map();
  for (const pt of K.pts) { const i = Math.floor((pt[2] - K.t0) / dT + 1e-9); if (!groups.has(i)) groups.set(i, []); groups.get(i).push(pt); }
  const keys = [...groups.keys()].sort((a, b) => a - b);
  const stepT = dT / 24;
  keys.forEach((i, n) => {
    const pts = groups.get(i), nx = groups.get(i + 1);
    if (pts[0][2] - (K.t0 + i * dT) > stepT * 1.5) return;   // はじめの方が欠けた扇形は描かない
    if (nx) pts.push(nx[0]);
    const done = !!nx;
    g.save(); g.beginPath(); g.moveTo(X(cx), Y(cy));
    for (const [rx, ry] of pts) { const [dx, dy] = lsVecD(F, rx, ry); g.lineTo(X(cx + dx), Y(cy + dy)); }
    g.closePath(); g.fillStyle = rgba(C(i % 2 ? 'q-mom' : 'q-pos'), done ? 0.2 : 0.1); g.fill();
    g.strokeStyle = rgba(C(i % 2 ? 'q-mom' : 'q-pos'), 0.55); g.lineWidth = 1; g.stroke(); g.restore();
    if (done && pts.length > 2) {
      let A = 0; for (let j = 0; j < pts.length - 1; j++) A += pts[j][0] * pts[j + 1][1] - pts[j + 1][0] * pts[j][1];
      A = Math.abs(A) / 2;
      const m = pts[Math.floor(pts.length / 2)], [dx, dy] = lsVecD(F, m[0] * 0.62, m[1] * 0.62);
      const val = s.sc === 'earth' ? `${fmt(A * 1e6, 2)} km²` : `${fmt(A, 2)} au²`;
      if (n % 2 === 0 || keys.length <= 7) D.text(g, val, X(cx + dx), Y(cy + dy), { size: 10, align: 'center', base: 'middle', weight: 700, color: C('ink-2'), bg: rgba(C('sheet'), 0.75) });
    }
  });
}
/* 止めているときに、この先の道すじを点線で描く */
function lsDrawPred(g, s, p, st) {
  const sc = LS_SC[s.sc], X = st.X.bind(st), Y = st.Y.bind(st);
  const key = JSON.stringify([s.bodies.map(b => [b.x, b.y, b.vx, b.vy, b.m, b.fixed]), p.frame, s.sel, p.tsc]);
  if (!s.pred || s.pred.key !== key) {
    const B = s.bodies.map(b => ({ id: b.id, kind: b.kind, m: b.m, R: b.R, x: b.x, y: b.y, vx: b.vx, vy: b.vy, fixed: b.fixed, ax: 0, ay: 0 }));
    const horizon = 6 * p.tsc, n = 300, h = horizon / n, paths = new Map(B.map(b => [b.id, []]));
    const tmp = { accOK: false };
    for (let i = 0; i <= n; i++) {
      const F = lsFrame(s, p, B, s.sel);
      for (const b of B) paths.get(b.id).push(lsToD(F, b.x, b.y));
      lsAdvance(B, s.G, sc.eps * sc.eps, h, tmp, 400);
    }
    s.pred = { key, paths };
  }
  g.save(); g.setLineDash([4, 5]); g.lineWidth = 1.4;
  for (const b of s.bodies) {
    const pts = s.pred.paths.get(b.id); if (!pts || pts.length < 2) continue;
    g.strokeStyle = rgba(C(b.col), 0.8); g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))));
    g.stroke();
  }
  g.restore();
}

/* ----- 操作 ----- */
function lsHit(s, p, w, st) {
  const F = lsFrame(s, p), k = lsArrowK(s, p);
  const sb = lsGet(s, s.sel);
  if (sb && !sb.fixed && s.tool === 'select') {
    const [X0, Y0] = lsToD(F, sb.x, sb.y), [vx, vy] = lsVecD(F, sb.vx, sb.vy);
    const tx = st.X(X0) + vx * k, ty = st.Y(Y0) - vy * k;
    if (Math.hypot(w.px - tx, w.py - ty) < 11) return { b: sb, vel: true };
  }
  let best = null, bd = Infinity;
  for (const b of s.bodies) {
    const [X0, Y0] = lsToD(F, b.x, b.y), d = Math.hypot(w.px - st.X(X0), w.py - st.Y(Y0));
    const R = Math.max(LS_SC[s.sc].kinds[b.kind].px, st.L(b.R));
    if (d < Math.max(11, R + 5) && d < bd) { bd = d; best = b; }
  }
  return best ? { b: best } : null;
}
function lsEdited(r) { const s = r.s; s.accOK = false; s.kep = null; s.lap = null; s.pred = null; }
const LS_POINTER = {
  hover(s, p, w, r) {
    if (s.tool === 'select' || s.tool === 'del') { const h0 = lsHit(s, p, w, r.stage); s.hover = h0 ? h0.b.id : null; return h0 ? (s.tool === 'del' ? 'pointer' : h0.vel ? 'crosshair' : 'grab') : (s.tool === 'select' ? 'move' : ''); }
    s.hover = null; return 'crosshair';
  },
  down(s, p, w, r) {
    const st = r.stage, F = lsFrame(s, p), [wx, wy] = lsFromD(F, w.x, w.y);
    if (s.tool === 'select') {
      const hit = lsHit(s, p, w, st);
      if (!hit) { s.drag = { kind: 'pan', px: w.px, py: w.py, pan0: { x: s.pan.x, y: s.pan.y } }; return true; }
      kitPush(r);
      if (s.sel !== hit.b.id) { s.sel = hit.b.id; lsInspector(r); }
      if (hit.vel) { s.drag = { kind: 'vel', b: hit.b }; return true; }
      hit.b.held = true; s.drag = { kind: 'move', b: hit.b, dx: hit.b.x - wx, dy: hit.b.y - wy }; return true;
    }
    if (s.tool === 'del') {
      const hit = lsHit(s, p, w, st); if (!hit) return false;
      kitPush(r); lsDelete(r, hit.b.id); return false;
    }
    if (s.tool === 'big' || s.tool === 'mid' || s.tool === 'small') {
      if (s.bodies.length >= 60) { kitToast(s, '天体は 60 個までです'); return false; }
      kitPush(r);
      const b = lsAdd(s, s.tool, { x: wx, y: wy }); b.held = true;
      s.drag = { kind: 'place', b, px0: w.px, py0: w.py, px: w.px, py: w.py, moved: false };
      return true;
    }
    return false;
  },
  move(s, p, w, r) {
    const d = s.drag; if (!d) return;
    const st = r.stage, F = lsFrame(s, p), k = lsArrowK(s, p);
    if (d.kind === 'pan') { s.pan.x = d.pan0.x - (w.px - d.px) / st.view.scale; s.pan.y = d.pan0.y + (w.py - d.py) / st.view.scale; return; }
    if (d.kind === 'move') { const [wx, wy] = lsFromD(F, w.x, w.y); d.b.x = wx + d.dx; d.b.y = wy + d.dy; d.b.tr = []; lsEdited(r); return; }
    if (d.kind === 'vel' || d.kind === 'place') {
      const b = d.b, [X0, Y0] = lsToD(F, b.x, b.y);
      let vxD = (w.px - st.X(X0)) / k, vyD = -(w.py - st.Y(Y0)) / k;
      const vmax = LS_SC[s.sc].vmax / LS_SC[s.sc].kms, vv = Math.hypot(vxD, vyD);
      if (vv > vmax) { vxD *= vmax / vv; vyD *= vmax / vv; }
      const [vx, vy] = lsVecW(F, vxD, vyD);
      if (d.kind === 'place') { d.px = w.px; d.py = w.py; if (Math.hypot(w.px - d.px0, w.py - d.py0) > 6) d.moved = true; if (!d.moved) return; }
      b.vx = vx; b.vy = vy; lsEdited(r);
    }
  },
  up(s, p, w, r) {
    const d = s.drag; s.drag = null; if (!d) return;
    if (d.kind === 'move') d.b.held = false;
    if (d.kind === 'place') {
      const b = d.b; b.held = false;
      if (!d.moved) {
        const P = lsPrimary(s, b);
        if (P && b.kind !== 'big') { lsCirc(s, b, P); kitToast(s, `${P.name}のまわりを回る円軌道の速さで置きました`); }
        else if (P && b.kind === 'big') { b.vx = P.vx; b.vy = P.vy; }
      }
      s.sel = b.id; kitSetTool(r, 'select');
    }
    if (d.kind !== 'pan') { lsSnap(s); lsEdited(r); lsInspector(r); }
  },
  dbl(s, p, w, r) { if (s.tool === 'select' && !lsHit(s, p, w, r.stage)) { s.pan = { x: 0, y: 0 }; kitToast(s, '見る場所を中心にもどしました'); } },
};
function lsDelete(r, id) {
  const s = r.s; s.bodies = s.bodies.filter(b => b.id !== id); s.marks = s.marks.filter(m => m.on !== id);
  if (s.sel === id) s.sel = null; lsEdited(r); lsInspector(r);
}
function lsInspector(r) {
  const box = r._lsIns; if (!box) return;
  const s = r.s, b = lsGet(s, s.sel), sc = LS_SC[s.sc];
  const note = () => { if (s.note) box.append(h('p', { class: 'note', html: `<b>この例題について</b><br>${s.note}` })); };
  if (!b) { kitInsHead(box, null, '「選ぶ・動かす」で天体をクリックすると、ここで質量や速さを変えられます。選んだ天体の速度の矢印の先をドラッグすると、速さと向きが変わります。'); note(); return; }
  kitInsHead(box, b.name);
  const K = sc.kinds[b.kind];
  {
    const inp = h('input', { type: 'text', class: 'lx-name', value: b.name, maxlength: '20', 'aria-label': '天体の名前' });
    inp.onchange = () => { const v = inp.value.trim().slice(0, 20); if (!v) { inp.value = b.name; return; } kitPush(r); b.name = v; lsSnap(s); lsInspector(r); };
    box.append(h('label', { class: 'lx-namerow' }, h('span', { text: '名前' }), inp));
    const COLS = [['q-vel', '青'], ['q-heat', 'だいだい'], ['q-mom', 'むらさき'], ['q-pot', '緑'], ['q-force', '赤'], ['q-pos', '水色'], ['q-mag', '黄'], ['ink-3', '灰']];
    kitSeg(r, box, '色', COLS.map(([value, label]) => ({ label, value })), COLS.some(c => c[0] === b.col) ? b.col : null, v => { b.col = v; lsSnap(s); });
  }
  if (b.kind !== 'small') {
    const [unit, f, lo, hi, step] = LS_MASS[s.sc][b.kind];
    kitSlider(r, box, { label: `質量（${unit}の何倍か）`, sym: 'M', min: lo, max: hi, log: true, step }, clamp(b.m / f, lo, hi), v => { b.m = v * f; lsSnap(s); lsEdited(r); });
  } else box.append(h('p', { class: 'note', text: `${K.name}の質量はとても小さいので、ほかの天体を引く力は考えません。` }));
  const v0 = Math.hypot(b.vx, b.vy) * sc.kms;
  if (!b.fixed) kitSlider(r, box, { label: '速さ（向きはそのまま）', sym: 'v', unit: 'km/s', min: 0, max: sc.vmax, step: 0.01 }, clamp(v0, 0, sc.vmax), v => {
    const cur = Math.hypot(b.vx, b.vy); const u = v / sc.kms;
    if (cur > 1e-12) { b.vx *= u / cur; b.vy *= u / cur; } else { b.vx = u; b.vy = 0; }
    lsSnap(s); lsEdited(r);
  });
  if (b.kind !== 'small') kitCheck(r, box, '中を通れるようにする（トンネル。中の密度は一様）', !!b.pass, v => { b.pass = v; lsSnap(s); lsEdited(r); });
  kitCheck(r, box, '動かないように固定する', b.fixed, v => { b.fixed = v; if (v) { b.vx = 0; b.vy = 0; } lsSnap(s); lsEdited(r); lsInspector(r); });
  const P = lsPrimary(s, b);
  if (!b.fixed) kitButtons(box,
    P && kitBtn('円軌道の速さ', () => { kitPush(r); lsCirc(s, b, P); lsSnap(s); lsEdited(r); lsInspector(r); kitToast(s, `${P.name}のまわりの円軌道の速さにしました`); }),
    P && kitBtn('脱出速度', () => {
      kitPush(r); const o = lsOrbit(s, b, P), ve = Math.sqrt(2 * o.mu / o.r);
      let ux = b.vx - P.vx, uy = b.vy - P.vy, u = Math.hypot(ux, uy); if (u < 1e-12) { ux = -(b.y - P.y); uy = b.x - P.x; u = Math.hypot(ux, uy); }
      b.vx = P.vx + ve * ux / u; b.vy = P.vy + ve * uy / u; lsSnap(s); lsEdited(r); lsInspector(r); kitToast(s, `${P.name}から脱出できる速さ（${fmt(ve * sc.kms, 3)} km/s）にしました`);
    }),
    kitBtn('止める', () => { kitPush(r); b.vx = 0; b.vy = 0; lsSnap(s); lsEdited(r); lsInspector(r); }),
    kitBtn('逆向き', () => { kitPush(r); b.vx = -b.vx; b.vy = -b.vy; lsSnap(s); lsEdited(r); lsInspector(r); }));
  kitButtons(box,
    kitBtn('この天体を中心に見る', () => { r.setParamValue('frame', 'sel'); s.pan = { x: 0, y: 0 }; lsEdited(r); }),
    kitBtn('通った跡を消す', () => { b.tr = []; }),
    kitBtn('この天体を取り除く', () => { kitPush(r); lsDelete(r, b.id); }, 'btn small quiet'));
  if (P) box.append(h('p', { class: 'note', text: `いちばん強く引いている天体：${P.name}。軌道の値は、この天体に対する値です。` }));
  note();
}

/* ----- 例題を開く・保存 ----- */
function lsSetScale(r, key) {
  const s = r.s, sc = LS_SC[key];
  s.sc = key; s.G = sc.G;
  if (r.def) { r.def.timeUnit = sc.tu; r.def.clockDigits = sc.clock; r.def.watchDigits = sc.clock; }
  if (r.stage) r.stage.worldUnit = sc.lu;
}
function lsLoadPreset(r, key) {
  const pr = LS_PRESETS[key], changed = r.s.sc !== pr.sc;
  r.s.bodies = []; r.s.nid = 1; r.s.marks = []; r.s.mountain = null; r.s.pan = { x: 0, y: 0 }; r.s.kep = null; r.s.lap = null; r.s.pred = null;
  lsSetScale(r, pr.sc);
  const s = r.s, sc = LS_SC[pr.sc];
  pr.build(s);
  s.note = pr.note; s.preset = key;
  const env = Object.assign({ scale: pr.sc, zoom: sc.zoom0, tsc: sc.tsc0, frame: 'fixed', trail: 'long', pred: true, vel: true, force: false, kepler: false, names: true }, pr.env || {});
  s.pan = { x: env.panX || 0, y: env.panY || 0 };
  for (const [k, v] of Object.entries(env)) { if (k === 'panX' || k === 'panY') continue; if (r.setParamValue) r.setParamValue(k, v); else r.p[k] = v; }
  if (r.buildPanel && r.ctls) r.buildPanel();
  const sb = pr.sel && s.bodies.find(b => b.name === pr.sel); s.sel = sb ? sb.id : null;
  if (r.graphCfg) { r.graphCfg.y = pr.graphY || 'r'; r.graphCfg.table = { x: 'a3', y: 'T2', fit: 'prop' }; }
  if (r.graph && r.graph.mode === 'live') r.graph.yKey = pr.graphY || 'r';
  lsSnap(s);
  if (changed && r.table && r.buildDock) r.buildDock();
  if (r._kit && r._kit.inspector) r._kit.inspector(r);
}
function lsToJSON(s) {
  const f = v => +(+v).toPrecision(9);
  return { v: 1, sc: s.sc, mountain: s.mountain, bodies: s.bodies.map(b => ({ kind: b.kind, name: b.name, m: f(b.m), R: f(b.R), col: b.col, x: f(b.x), y: f(b.y), vx: f(b.vx), vy: f(b.vy), fixed: !!b.fixed, spin: !!b.spin, pass: b.pass ? true : undefined })) };
}
function lsFromJSON(s, d, r) {
  const sc = LS_SC[d && d.sc] ? d.sc : 'sun', changed = s.sc !== sc;
  if (r) { lsSetScale(r, sc); if (r.setParamValue) r.setParamValue('scale', sc); } else { s.sc = sc; s.G = LS_SC[sc].G; }
  s.bodies = []; s.nid = 1; s.marks = []; s.sel = null; s.kep = null; s.lap = null; s.pred = null; s.mountain = d && d.mountain && Number.isFinite(+d.mountain.h) ? { h: clamp(+d.mountain.h, 0, 5) } : null;
  const num = (v, def) => (Number.isFinite(+v) && v !== null && v !== '' ? +v : def);
  const cols = ['q-heat', 'q-vel', 'q-mom', 'q-pos', 'q-force', 'ink-2', 'ink-3', 'q-neg', 'q-mag', 'q-pot'];
  for (const o of (d && d.bodies || []).slice(0, 60)) {
    if (!o || !['big', 'mid', 'small'].includes(o.kind)) continue;
    lsAdd(s, o.kind, { name: String(o.name || '').slice(0, 20) || undefined, m: o.kind === 'small' ? 0 : clamp(num(o.m, 1), 0, 1000), R: clamp(num(o.R, LS_SC[sc].kinds[o.kind].R), 0, 1e4), col: cols.includes(o.col) ? o.col : LS_SC[sc].kinds[o.kind].col,
      x: num(o.x, 0), y: num(o.y, 0), vx: num(o.vx, 0), vy: num(o.vy, 0), fixed: !!o.fixed, spin: !!o.spin, pass: !!o.pass });
  }
  for (const b of s.bodies) if (!b.name) b.name = LS_SC[sc].kinds[b.kind].name;
  lsSnap(s);
  /* 単位（au・年 と km・時間）が変わったら、グラフと記録表の軸も作り直す（例題の切りかえと同じ） */
  if (r && changed && r.table && r.buildDock) r.buildDock();
  if (r && r.buildPanel && r.ctls) r.buildPanel();
}
function lsRestart(s) {
  if (s.init) s.bodies = s.init.map(o => Object.assign({}, o, { tr: [], ax: 0, ay: 0, held: false }));
  if (s.sel && !lsGet(s, s.sel)) s.sel = null;
  s.marks = []; s.t = 0; s.accOK = false; s.kep = null; s.lap = null; s.pred = null; s.drag = null; s.frameKey = '';
}

/* ----- 測定値 ----- */
function lsMeasure(s) {
  const sc = LS_SC[s.sc], b = lsGet(s, s.sel), P = b && lsPrimary(s, b), o = lsOrbit(s, b, P);
  return { sc, b, P, o };
}
defineSim({
  id: 'LABS', title: 'ラボ（天体と万有引力）',
  layoutClass: 'lab', clockPos: 'tl', worldUnit: 'au', timeUnit: '年', clockDigits: 2, watchDigits: 2, tools: ['ruler', 'watch'], speeds: [0.25, 0.5, 1, 2, 4],
  timeScale: p => p.tsc, dt: p => p.tsc / 240, maxSteps: 30,
  params: [
    { key: 'scale', label: '単位', type: 'seg', value: 'sun', group: '空間と時間', options: [{ label: '太陽のまわり（au・年）', value: 'sun' }, { label: '地球のまわり（km・時間）', value: 'earth' }] },
    { key: 'zoom', label: '見える範囲（たての半分）', sym: 'L', min: 0.1, max: 120, log: true, value: 1.6, group: '空間と時間', record: false,
      range: p => { const sc = LS_SC[p.scale]; return [sc.zoom[0], sc.zoom[1], sc.zoom[0] / 10, sc.lu]; } },
    { key: 'tsc', label: '1 秒間に進む時間', min: 0.01, max: 30, log: true, value: 0.5, group: '空間と時間', record: false,
      range: p => { const sc = LS_SC[p.scale]; return [sc.tsc[0], sc.tsc[1], sc.tsc[0] / 10, sc.tu]; } },
    { key: 'frame', label: '見方', type: 'select', value: 'fixed', group: '空間と時間', options: LS_FRAMES },
    { key: 'trail', label: '通った跡', type: 'seg', value: 'long', group: '表示', options: [{ label: 'なし', value: 'none' }, { label: '短い', value: 'short' }, { label: '長い', value: 'long' }] },
    { key: 'pred', label: '止めているとき、この先の道すじを点線で表示', type: 'check', value: true, group: '表示' },
    { key: 'vel', label: '速度の矢印', type: 'check', value: true, color: 'q-vel', group: '表示' },
    { key: 'force', label: '引力（加速度）の矢印', type: 'check', value: false, color: 'q-force', group: '表示' },
    { key: 'kepler', label: '同じ時間に動いた面積（ケプラーの第 2 法則）', type: 'check', value: false, group: '表示' },
    { key: 'names', label: '名前', type: 'check', value: true, group: '表示' },
  ],
  groupHints: { '空間と時間': '何もない所をドラッグすると見る場所が動きます（ダブルクリックでもどる）' },
  graph: { x: 't', y: 'r', table: { x: 'a3', y: 'T2', fit: 'prop' } },
  init(p, r) {
    if (r.s && r.s.bodies) { lsRestart(r.s); return r.s; }
    const s = lsWorld('sun'); const rr = { s, p, def: r.def, stage: r.stage, graphCfg: r.graphCfg };
    lsLoadPreset(rr, 'empty');
    return s;
  },
  mount(r) {
    r._kit = {
      toJSON: s => lsToJSON(s), fromJSON: (s, d) => lsFromJSON(s, d, r), get: (s, id) => lsGet(s, id),
      del: (rr, id) => lsDelete(rr, id), loadPreset: (rr, k) => lsLoadPreset(rr, k),
      clear: s => { s.bodies = []; s.init = []; s.sel = null; s.marks = []; s.note = ''; s.mountain = null; s.kep = null; s.lap = null; s.pred = null; },
      inspector: rr => lsInspector(rr),
      onTool: (rr, k) => { if (k !== 'select') { rr.s.sel = null; lsInspector(rr); } },
      onEdit: rr => { if (rr.s) lsEdited(rr); },
    };
    kitPalette(r, { tools: LS_TOOLS, icons: LS_ICON, presets: LS_PRESETS, label: '天体' });
    kitKeys(r);
  },
  destroy(s, p, r) { kitUnkeys(r); r.def.timeUnit = '年'; r.def.clockDigits = 2; r.def.watchDigits = 2; },
  onParam(key, s, p, r) {
    if (key === 'scale' && p.scale !== s.sc) {
      kitPush(r); lsLoadPreset(r, p.scale === 'earth' ? 'emptyEarth' : 'emptySun'); r.reset();
      kitToast(r.s, p.scale === 'earth' ? '地球のまわりの単位（km・時間）にしました' : '太陽のまわりの単位（au・年）にしました');
    }
    if (key === 'frame') { s.pan = { x: 0, y: 0 }; s.pred = null; }
    if (key === 'kepler') s.kep = null;
  },
  panelExtra(panel, r) { r._lsIns = h('section', { class: 'inspector' }); panel.append(r._lsIns); lsInspector(r); },
  panelBottom(panel, r) { kitIO(panel, r, '天体の配置'); },
  update(s, p, dt) { lsStep(s, p, dt); },
  pathOf: s => s.bodies.filter(b => b.tr.length > 6).map(b => b.tr),
  draw(g, s, p, st, r) { lsDraw(g, s, p, st, r); },
  pointer: LS_POINTER,
  readouts(s, p) {
    const { sc, b, P, o } = lsMeasure(s);
    const out = [{ label: '天体の数', text: `${s.bodies.length} 個` }];
    if (!b) { out.push({ label: '選んだ天体', text: '（なし）' }); return out; }
    out.push({ label: '選んだ天体', text: b.name });
    if (!o) { out.push({ label: '速さ', sym: 'v', v: Math.hypot(b.vx, b.vy) * sc.kms, unit: 'km/s', sig: 3 }); return out; }
    const lapT = s.lap && s.lap.id === b.id ? s.lap.T : NaN;
    out.push(
      { label: '中心の天体', text: P.name },
      { label: '中心からの距離', sym: 'r', v: sc.dist(o.r), unit: sc.distU, sig: sc.dDig },
      { label: '速さ（中心に対して）', sym: 'v', v: o.v * sc.kms, unit: 'km/s', sig: 3 },
      { label: '長半径', sym: 'a', v: sc.dist(o.a), unit: sc.distU, sig: sc.dDig },
      { label: '離心率', sym: 'e', v: o.e, digits: 3 },
      { label: '周期（a から計算）', sym: 'T', v: o.T, unit: sc.tu, sig: 4 },
      { label: '1 周にかかった時間（測定）', v: lapT, unit: sc.tu, sig: 4 },
      { label: 'T²／a³', v: sc.T2a3(o.T * o.T / o.a ** 3), unit: sc.T2a3U, sig: 4 },
      { label: '面積速度', v: sc.area(Math.abs(o.hz) / 2), unit: sc.areaU, sig: 4 },
      { label: '力学的エネルギー（1 kg あたり）', v: o.eps * sc.jkg, unit: 'J/kg', sig: 3 },
    );
    return out;
  },
  readNote: '「中心の天体」は、選んだ天体をいちばん強く引いている天体です。周期・長半径・離心率は、その天体との 2 つだけの関係として計算した値です。力学的エネルギーは ½v² − GM/r（1 kg あたり）で、負なら楕円軌道、0 以上なら離れていきます。',
  series: p => {
    const sc = LS_SC[p.scale] || LS_SC.sun, M = s => lsMeasure(s);
    return [
      { key: 'r', label: '中心からの距離', sym: 'r', unit: sc.distU, get: s => { const { o } = M(s); return o ? sc.dist(o.r) : NaN; } },
      { key: 'v', label: '速さ', sym: 'v', unit: 'km/s', color: 'q-vel', get: s => { const { o } = M(s); return o ? o.v * sc.kms : NaN; } },
      { key: 'A', label: '面積速度', unit: sc.areaU, get: s => { const { o } = M(s); return o ? sc.area(Math.abs(o.hz) / 2) : NaN; } },
      { key: 'E', label: '力学的エネルギー（1 kg あたり）', unit: 'J/kg', get: s => { const { o } = M(s); return o ? o.eps * sc.jkg : NaN; } },
      { key: 'K', label: '運動エネルギー（1 kg あたり）', unit: 'J/kg', get: s => { const { o } = M(s); return o ? o.v * o.v / 2 * sc.jkg : NaN; } },
      { key: 'U', label: '位置エネルギー（1 kg あたり）', unit: 'J/kg', get: s => { const { o } = M(s); return o ? -o.mu / o.r * sc.jkg : NaN; } },
    ];
  },
  columns: r => {
    const sc = LS_SC[r.p.scale] || LS_SC.sun, M = s => lsMeasure(s);
    return [
      { key: 'a', label: '長半径', sym: 'a', unit: sc.distU, get: s => { const { o } = M(s); return o ? sc.dist(o.a) : NaN; }, sig: 4 },
      { key: 'T', label: '周期', sym: 'T', unit: sc.tu, get: s => { const { o } = M(s); return o ? o.T : NaN; }, sig: 4 },
      { key: 'a3', label: 'a³', unit: `${sc.distU}³`, calc: q => q.a ** 3, sig: 4 },
      { key: 'T2', label: 'T²', unit: `${sc.tu}²`, calc: q => q.T ** 2, sig: 4 },
      { key: 'e', label: '離心率', sym: 'e', get: s => { const { o } = M(s); return o ? o.e : NaN; }, sig: 3 },
      { key: 'v', label: '速さ', sym: 'v', unit: 'km/s', get: s => { const { o } = M(s); return o ? o.v * sc.kms : NaN; }, sig: 3 },
    ];
  },
});

