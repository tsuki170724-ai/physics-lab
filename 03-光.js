'use strict';
/* ============================================================
   ラボ（光）
   光源・レンズ・鏡・ガラスを台の上に自由に置き、光線を追跡する。
   ガラスの面ではスネルの法則で屈折し、フレネルの式で一部が反射する。臨界角をこえると全反射。
   ガラスの屈折率は波長でわずかに変わる（コーシーの式）ので、白色光はプリズムで分かれる。
   レンズは薄いレンズとして理想的に曲げる（1/a ＋ 1/b ＝ 1/f がそのまま成り立つ）。
   長さの単位は cm。
   ============================================================ */
const LO_W = 120, LO_H = 70;
const LO_COLORS = {
  red: { name: '赤', nm: 650 }, green: { name: '緑', nm: 532 }, blue: { name: '青', nm: 450 }, white: { name: '白色光', nm: 0 },
};
const LO_WHITE = [410, 450, 485, 520, 565, 600, 650];
const LO_TYPES = {
  laser: { name: 'レーザー（1本の光線）', short: 'レーザー', def: { color: 'red' } },
  beam: { name: '平行光線', short: '平行光線', def: { color: 'green', w: 12, n: 7 } },
  point: { name: '点光源', short: '点光源', def: { color: 'blue', spread: 40, n: 9 } },
  arrow: { name: '物体（矢印）', short: '物体', def: { H: 6, spread: 36, n: 7 } },
  lens: { name: 'レンズ', short: 'レンズ', def: { f: 15, h: 12 } },
  mirror: { name: '平面鏡', short: '平面鏡', def: { h: 10 } },
  cmirror: { name: '球面鏡（凹面鏡・凸面鏡）', short: '球面鏡', def: { R: 40, h: 12 } },
  block: { name: 'ガラスの板', short: 'ガラス板', def: { w: 16, hh: 26, n: 1.5 } },
  prism: { name: 'プリズム', short: 'プリズム', def: { a: 20, n: 1.5 } },
  semi: { name: '半円形のガラス', short: '半円ガラス', def: { R: 12, n: 1.5 } },
  fiber: { name: '細長いガラス（光ファイバー）', short: '光ファイバー', def: { w: 60, hh: 4, n: 1.5 } },
  drop: { name: '水滴（円形の水）', short: '水滴', def: { R: 12, n: 1.333 } },
  half: { name: 'ハーフミラー（半分反射・半分透過）', short: 'ハーフミラー', def: { h: 8 } },
  filter: { name: '色フィルター', short: '色フィルター', def: { h: 10, color: 'red' } },
  screen: { name: 'スクリーン', short: 'スクリーン', def: { h: 16 } },
};
/* 色フィルターが通す波長の範囲〔nm〕 */
const LO_FILTER = { red: [590, 720], green: [495, 580], blue: [420, 495] };
const LO_ICON = {
  select: '<path d="M5 3l11 6.5-4.8 1.4L9 16z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>',
  del: '<path d="M5 6h10M8 6V4h4v2M6.5 6l.8 10h5.4l.8-10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  laser: '<rect x="2" y="7" width="8" height="6" rx="1" fill="currentColor"/><path d="M10 10h8" stroke="currentColor" stroke-width="2"/>',
  beam: '<rect x="2" y="3" width="4" height="14" rx="1" fill="currentColor"/><path d="M6 5h12M6 10h12M6 15h12" stroke="currentColor" stroke-width="1.5"/>',
  point: '<circle cx="5" cy="10" r="2.6" fill="currentColor"/><path d="M7 10h11M7 9l10-5M7 11l10 5" stroke="currentColor" stroke-width="1.4"/>',
  arrow: '<path d="M10 18V4M6 8l4-5 4 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  lens: '<path d="M10 2c4 4 4 12 0 16-4-4-4-12 0-16z" fill="none" stroke="currentColor" stroke-width="1.7"/>',
  mirror: '<path d="M8 2v16" stroke="currentColor" stroke-width="2.4"/><path d="M10 4l3-2M10 8l3-2M10 12l3-2M10 16l3-2" stroke="currentColor" stroke-width="1.1"/>',
  cmirror: '<path d="M12 2c-5 4-5 12 0 16" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M14 5l3-2M13.4 10l3-2M14 15l3-2" stroke="currentColor" stroke-width="1.1"/>',
  block: '<rect x="5" y="3" width="10" height="14" rx="1" fill="none" stroke="currentColor" stroke-width="1.7"/>',
  prism: '<path d="M10 3l7 13H3z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
  semi: '<path d="M12 3v14A7 7 0 0 1 12 3z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
  fiber: '<path d="M1 8h18v4H1z" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M2 11l4-2.5 4 2.5 4-2.5 4 2.5" fill="none" stroke="currentColor" stroke-width="1"/>',
  screen: '<path d="M9 2v16" stroke="currentColor" stroke-width="3.5"/><path d="M12 6v8" stroke="currentColor" stroke-width="1"/>',
  drop: '<circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M6.5 8.5a4 4 0 0 1 2.5-3" fill="none" stroke="currentColor" stroke-width="1.2"/>',
  half: '<path d="M4 16L16 4" stroke="currentColor" stroke-width="2.2" stroke-dasharray="3 2"/><path d="M1 10h18" stroke="currentColor" stroke-width="1.2"/><path d="M10 10v8" stroke="currentColor" stroke-width="1.2"/>',
  filter: '<rect x="8" y="2" width="4" height="16" rx="1" fill="currentColor" opacity=".45" stroke="currentColor" stroke-width="1.2"/><path d="M1 10h6M13 10h6" stroke="currentColor" stroke-width="1.4"/>',
};
const LO_TOOLS = [
  ['道具', [['select', '選ぶ・動かす'], ['del', '取り除く']]],
  ['光源', [['laser', 'レーザー'], ['beam', '平行光線'], ['point', '点光源'], ['arrow', '物体（矢印）']]],
  ['レンズと鏡', [['lens', 'レンズ'], ['mirror', '平面鏡'], ['cmirror', '球面鏡'], ['half', 'ハーフミラー']]],
  ['ガラスと水', [['block', 'ガラス板'], ['prism', 'プリズム'], ['semi', '半円ガラス'], ['fiber', '光ファイバー'], ['drop', '水滴']]],
  ['受ける・こす', [['screen', 'スクリーン'], ['filter', '色フィルター']]],
];
const LO_PRESETS = {
  convex: {
    name: '凸レンズと焦点',
    note: '光軸に平行な光線は、凸レンズを通ったあと焦点 F に集まります。レンズを選んで焦点距離 f を変えたり、光源を回して斜めから入れたりしてみましょう。斜めの平行光線は、焦点を通る面（焦点面）の上の1点に集まります。',
    sel: 'lens',
    objs: [['beam', 16, 35, 0, { w: 16, n: 9, color: 'green' }], ['lens', 55, 35, 0, { f: 20, h: 14 }], ['screen', 100, 35, 0, { h: 20 }]],
  },
  image: {
    name: '凸レンズでできる実像',
    note: '物体（矢印）の先から出た光は、レンズを通ったあと1点に集まり、さかさまの実像をつくります。物体をドラッグして距離 a を変え、像の距離 b と倍率を調べましょう。1/a ＋ 1/b ＝ 1/f の関係が確かめられます。スクリーンを像の位置に動かすと、光が1点に集まります。',
    sel: 'arrow',
    objs: [['arrow', 22, 35, 0, { H: 7 }], ['lens', 52, 35, 0, { f: 15, h: 14 }], ['screen', 82, 35, 0, { h: 24 }]],
  },
  magnifier: {
    name: '虫めがね（凸レンズの虚像）',
    note: '物体を焦点より内側に置くと、レンズを通った光は広がって集まりません。光線を後ろへのばした点線が交わる所に、正立の虚像が見えます。物体を動かして、虚像の大きさを調べましょう。',
    sel: 'arrow', opts: { ext: true },
    objs: [['arrow', 45, 35, 0, { H: 5, spread: 30 }], ['lens', 56, 35, 0, { f: 18, h: 14 }]],
  },
  concave: {
    name: '凹レンズ（光が広がる）',
    note: '凹レンズを通った平行光線は広がります。後ろへのばした点線は、レンズの手前の焦点に集まります（f は負）。',
    sel: 'lens', opts: { ext: true },
    objs: [['beam', 14, 35, 0, { w: 14, n: 7, color: 'red' }], ['lens', 60, 35, 0, { f: -18, h: 14 }], ['screen', 108, 35, 0, { h: 30 }]],
  },
  mirror: {
    name: '凹面鏡で光を集める',
    note: '凹面鏡に平行に入った光は、半径の半分（f ＝ R/2）の所にある焦点に集まります。端に近い光ほど、少し手前に集まることにも注目しましょう（球面収差）。',
    sel: 'cmirror',
    objs: [['beam', 10, 35, 0, { w: 30, n: 11, color: 'blue' }], ['cmirror', 100, 35, 180, { R: 60, h: 20 }]],
  },
  total: {
    name: '全反射（半円形のガラス）',
    note: '半円形のガラスの中心に向けて光を入れます。レーザーを選んで向きを変え、ガラスの平らな面での入射角を大きくしていくと、屈折光が消えて全反射が起こります。ガラスを選ぶと臨界角が表示されます。',
    sel: 'laser', opts: { refl: true },
    objs: [['semi', 60, 35, 0, { R: 18, n: 1.5 }], ['laser', 35.4, 17.8, 35, { color: 'red' }]],
  },
  prism: {
    name: 'プリズムによる光の分散',
    note: '白色光をプリズムに入れると、色ごとに屈折率がわずかにちがうため、虹の色に分かれます（紫の方が大きく曲がる）。分散を強調すると分かれ方が見やすくなります。',
    sel: 'prism', opts: { disp: true },
    objs: [['laser', 18, 28, 12, { color: 'white' }], ['prism', 52, 34, 0, { a: 24, n: 1.5 }], ['screen', 104, 30, -20, { h: 28 }]],
  },
  fiber: {
    name: '光ファイバー（全反射をくり返す）',
    note: '細長いガラスに斜めに入った光は、側面で全反射をくり返して先まで進みます。レーザーの角度を変えて、光がもれ出す角度を調べましょう。',
    sel: 'laser',
    objs: [['fiber', 62, 35, 0, { w: 80, hh: 5, n: 1.5 }], ['laser', 9, 33, 18, { color: 'green' }]],
  },
  scope: {
    name: '望遠鏡（2枚の凸レンズ）',
    note: '焦点距離の和だけ離して2枚の凸レンズを置くと（ケプラー式望遠鏡）、平行光線は細い平行光線になって出ていきます。光源を少し回すと、出ていく光の角度が大きくなる（像が拡大される）ことがわかります。角倍率は f₁／f₂ です。',
    sel: 'beam',
    objs: [['beam', 10, 35, 3, { w: 18, n: 7, color: 'green' }], ['lens', 34, 35, 0, { f: 40, h: 14 }], ['lens', 84, 35, 0, { f: 10, h: 8 }]],
  },
  periscope: {
    name: '潜望鏡（2枚の平面鏡）',
    note: '45° に傾けた2枚の平面鏡で、光が2回反射します。入射角と反射角が等しいことを、鏡を回して確かめましょう。',
    sel: 'mirror',
    objs: [['laser', 14, 14, 0, { color: 'red' }], ['mirror', 50, 14, 135, { h: 8 }], ['mirror', 50, 56, -45, { h: 8 }], ['screen', 100, 56, 0, { h: 14 }]],
  },
  rainbow: {
    name: '虹（水滴の中での屈折と反射）',
    note: '白色光が水滴に入ると、入るときと出るときに屈折し、中で 1 回反射して、来た方へもどっていきます。色ごとに屈折率がちがうため、もどる光の向きが色で少しずつちがいます（赤は約 42°、紫は約 40°）。これが虹の色の並びです。見やすいよう、水滴の中で反射する光を明るく描き、分散を強調しています。',
    sel: 'drop', opts: { disp: true },
    objs: [['beam', 8, 47, 0, { w: 8, n: 5, color: 'white' }], ['drop', 70, 40, 0, { R: 14, n: 1.333 }], ['screen', 22, 18, 30, { h: 16 }]],
  },
  depth: {
    name: '見かけの深さ（水の中の点）',
    note: '水面から 20 cm の深さにある点から出た光は、水面で屈折して広がります。光線を後ろへのばした灰色の点線が集まる所が、真上から見たときの見かけの位置で、深さは約 20 ÷ 1.33 ≒ 15 cm です（ものさしで測れます）。点光源を上下に動かして確かめましょう。',
    sel: 'point', opts: { ext: true },
    objs: [['block', 60, 14, 0, { w: 80, hh: 24, n: 1.333 }], ['point', 60, 6, 90, { color: 'red', spread: 36, n: 9 }]],
  },
  halfmirror: {
    name: 'ハーフミラー（光を 2 つに分ける）',
    note: 'ハーフミラーは、光の半分を反射し、半分を通します。2 つのスクリーンに同じ明るさの光が届きます。ハーフミラーを回して、反射する向きを確かめましょう。',
    sel: 'half',
    objs: [['laser', 12, 35, 0, { color: 'green' }], ['half', 50, 35, 135, { h: 8 }], ['screen', 100, 35, 0, { h: 12 }], ['screen', 50, 64, 90, { h: 12 }]],
  },
  filter: {
    name: '色フィルターと光の色',
    note: '赤のフィルターは赤の光だけを通します。白色光を通すと赤い光になり、緑の光は通しません。フィルターを選んで色を変えたり、2 枚重ねたりしてみましょう。',
    sel: 'filter',
    objs: [['laser', 10, 48, 0, { color: 'white' }], ['laser', 10, 22, 0, { color: 'green' }], ['filter', 50, 35, 0, { h: 22, color: 'red' }], ['screen', 100, 35, 0, { h: 24 }]],
  },
  microscope: {
    name: '顕微鏡（2 枚の凸レンズ）',
    note: '焦点距離の短い対物レンズ（左）で、物体の拡大されたさかさまの実像をつくり、それを接眼レンズ（右）で虫めがねのように見ます。実像は接眼レンズの焦点の内側にできるので、さらに拡大された虚像が見えます。物体を少し動かすと、実像の位置と大きさが大きく変わります。',
    sel: 'arrow',
    objs: [['arrow', 18, 35, 0, { H: 1.6, spread: 72, n: 11 }], ['lens', 26, 35, 0, { f: 6, h: 6 }], ['lens', 58, 35, 0, { f: 10, h: 12 }]],
  },
  empty: { name: '何もない台', note: '', sel: null, objs: [] },
};

/* ----- 状態 ----- */
function loAdd(s, type, x, y, ang, props) {
  const O = Object.assign({ id: 'o' + (s.nid++), type, x, y, ang: ang || 0 }, JSON.parse(JSON.stringify(LO_TYPES[type].def)), props || {});
  s.objs.push(O); s.dirty = true; return O;
}
function loLoadPreset(r, key, silent) {
  const s = r.s, pr = LO_PRESETS[key];
  if (!silent) loPush(r);
  s.objs = []; s.nid = 1;
  for (const [t, x, y, a, pp] of pr.objs) loAdd(s, t, x, y, a, pp);
  s.note = pr.note; s.preset = key;
  const sp = pr.sel && s.objs.find(o => o.type === pr.sel); s.sel = sp ? sp.id : null;
  if (r.p) for (const [k, v] of Object.entries(Object.assign({ ext: false, refl: false, disp: false }, pr.opts || {}))) { if (r.setParamValue) r.setParamValue(k, v); else r.p[k] = v; }
  s.dirty = true;
  if (r._loIns) { loInspector(r); r.refreshSeries && r.refreshSeries(); }
  if (!silent) loToast(s, `例題「${pr.name}」を開きました`);
}
const loJSON = s => ({ v: 1, objs: s.objs.map(o => Object.assign({}, o)) });
function loFromJSON(s, d) { s.objs = []; s.nid = 1; for (const o of d.objs || []) if (LO_TYPES[o.type]) s.objs.push(Object.assign({}, o, { id: 'o' + (s.nid++) })); s.sel = null; s.dirty = true; }
function loPush(r) { const s = r.s; s.hist.push(JSON.stringify(loJSON(s))); if (s.hist.length > 80) s.hist.shift(); if (r._loUndo) r._loUndo.disabled = false; }
function loUndo(r) {
  const s = r.s; if (!s.hist.length) return;
  const sel = s.sel; loFromJSON(s, JSON.parse(s.hist.pop())); if (s.objs.find(o => o.id === sel)) s.sel = sel;
  if (r._loUndo) r._loUndo.disabled = !s.hist.length;
  loInspector(r); loToast(s, '元に戻しました');
}
function loToast(s, text) { s.toast = { text, until: performance.now() + 2600 }; }
const loGet = (s, id) => s.objs.find(o => o.id === id) || null;

/* ----- 幾何 ----- */
const loU = a => [Math.cos(a * DEG), Math.sin(a * DEG)];
const loV = a => [-Math.sin(a * DEG), Math.cos(a * DEG)];
const loCross = (ax, ay, bx, by) => ax * by - ay * bx;
/* ガラスの屈折率（コーシーの式。n は 589 nm での値。強調すると分散を 6 倍にする） */
function loN(n0, nm, p) { if (!nm) return n0; const B = 0.0042 * (n0 - 1) / 0.5 * (p.disp ? 6 : 1); return n0 + B * (1 / ((nm / 1000) ** 2) - 1 / 0.589 ** 2); }
/* 物体がつくる面の一覧 */
function loSurfaces(O) {
  const c = [O.x, O.y], u = loU(O.ang), v = loV(O.ang), P = (a, b) => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b];
  const seg = (p1, p2, kind) => { const ex = p2[0] - p1[0], ey = p2[1] - p1[1], L = Math.hypot(ex, ey) || 1; return { t: 'seg', kind, O, p1, p2, n: [-ey / L, ex / L] }; };   // n は進む向きの左側
  const poly = pts => { const out = []; for (let k = 0; k < pts.length; k++) out.push(seg(pts[k], pts[(k + 1) % pts.length], 'glass')); return out; };   // 時計回りに並べると n が外向き
  switch (O.type) {
    case 'lens': return [{ t: 'lens', O, c, u, v, h: O.h }];
    case 'mirror': return [seg(P(0, -O.h), P(0, O.h), 'mirror')];
    case 'screen': return [seg(P(0, -O.h), P(0, O.h), 'screen')];
    case 'half': return [seg(P(0, -O.h), P(0, O.h), 'half')];
    case 'filter': return [seg(P(0, -O.h), P(0, O.h), 'filter')];
    case 'drop': return [{ t: 'arc', kind: 'glass', O, cc: c, R: O.R, mid: 0, half: Math.PI }];
    case 'cmirror': {
      const R = O.R, cc = P(R, 0), Ra = Math.abs(R);
      const mid = Math.atan2(c[1] - cc[1], c[0] - cc[0]), half = Math.asin(Math.min(0.98, O.h / Ra));
      return [{ t: 'arc', kind: 'mirror', O, cc, R: Ra, mid, half }];
    }
    case 'block': case 'fiber': { const a = O.w / 2, b = O.hh / 2; return poly([P(-a, b), P(a, b), P(a, -b), P(-a, -b)]); }
    case 'prism': { const a = O.a, rr = a / Math.sqrt(3); return poly([P(0, rr), P(a / 2, -rr / 2), P(-a / 2, -rr / 2)]); }
    case 'semi': {
      const R = O.R, flat = seg(P(0, R), P(0, -R), 'glass');   // 平らな面（外向きは +u）
      return [flat, { t: 'arc', kind: 'glass', O, cc: c, R, mid: Math.atan2(-u[1], -u[0]), half: Math.PI / 2 }];
    }
  }
  return [];
}
function loHitSurf(S, o, d) {
  if (S.t === 'seg' || S.t === 'lens') {
    let p1 = S.p1, p2 = S.p2;
    if (S.t === 'lens') { p1 = [S.c[0] - S.v[0] * S.h, S.c[1] - S.v[1] * S.h]; p2 = [S.c[0] + S.v[0] * S.h, S.c[1] + S.v[1] * S.h]; }
    const ex = p2[0] - p1[0], ey = p2[1] - p1[1], den = loCross(d[0], d[1], ex, ey);
    if (Math.abs(den) < 1e-12) return null;
    const wx = p1[0] - o[0], wy = p1[1] - o[1], t = loCross(wx, wy, ex, ey) / den, q = loCross(wx, wy, d[0], d[1]) / den;
    if (t < 1e-6 || q < 0 || q > 1) return null;
    return { t, x: o[0] + d[0] * t, y: o[1] + d[1] * t };
  }
  const fx = o[0] - S.cc[0], fy = o[1] - S.cc[1], b = d[0] * fx + d[1] * fy, c0 = fx * fx + fy * fy - S.R * S.R, disc = b * b - c0;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  for (const t of [-b - sq, -b + sq]) {
    if (t < 1e-6) continue;
    const x = o[0] + d[0] * t, y = o[1] + d[1] * t;
    let da = Math.atan2(y - S.cc[1], x - S.cc[0]) - S.mid; da = Math.atan2(Math.sin(da), Math.cos(da));
    if (Math.abs(da) <= S.half + 1e-9) return { t, x, y };
  }
  return null;
}
/* 光源から出る光線 */
function loEmit(O) {
  const u = loU(O.ang), v = loV(O.ang), nm = O.color ? LO_COLORS[O.color].nm : 0, out = [];
  const ray = (o, d, main) => ({ o, d, nm, I: 1, main, src: O.id });
  if (O.type === 'laser') out.push(ray([O.x + u[0] * 3, O.y + u[1] * 3], u, true));
  else if (O.type === 'beam') { const N = Math.max(1, Math.round(O.n)); for (let k = 0; k < N; k++) { const b = N === 1 ? 0 : -O.w / 2 + O.w * k / (N - 1); out.push(ray([O.x + v[0] * b + u[0] * 1.2, O.y + v[1] * b + u[1] * 1.2], u, k === (N - 1) >> 1)); } }
  else if (O.type === 'point' || O.type === 'arrow') {
    const N = Math.max(1, Math.round(O.n)), tip = O.type === 'arrow' ? [O.x + v[0] * O.H, O.y + v[1] * O.H] : [O.x, O.y];
    for (let k = 0; k < N; k++) { const a = O.ang + (N === 1 ? 0 : -O.spread / 2 + O.spread * k / (N - 1)); out.push(Object.assign(ray(tip, loU(a), k === (N - 1) >> 1), { nm: O.type === 'arrow' ? 0 : nm, obj: O.type === 'arrow' })); }
  }
  return out;
}
/* 光線の追跡 */
function loTrace(s, p) {
  const surfs = []; for (const O of s.objs) surfs.push(...loSurfaces(O));
  const segs = [], hits = [], log = new Map();
  const stack = []; for (const O of s.objs) stack.push(...loEmit(O));
  let budget = 3500;
  const bx0 = -2, bx1 = LO_W + 2, by0 = -2, by1 = LO_H + 2;
  while (stack.length && budget-- > 0) {
    const r = stack.pop();
    if ((r.depth = (r.depth || 0) + 1) > 80) continue;
    let best = null, bs = null;
    for (const S of surfs) { if (S === r.from && S.t !== 'arc') continue; const q = loHitSurf(S, r.o, r.d); if (q && q.t > 1e-5 && (!best || q.t < best.t)) { best = q; bs = S; } }
    let ex, ey;
    if (!best) {
      let tt = 1e9; const [dx, dy] = r.d, [ox, oy] = r.o;
      if (dx > 1e-12) tt = Math.min(tt, (bx1 - ox) / dx); if (dx < -1e-12) tt = Math.min(tt, (bx0 - ox) / dx);
      if (dy > 1e-12) tt = Math.min(tt, (by1 - oy) / dy); if (dy < -1e-12) tt = Math.min(tt, (by0 - oy) / dy);
      ex = ox + dx * Math.max(0, tt); ey = oy + dy * Math.max(0, tt);
    } else { ex = best.x; ey = best.y; }
    if (!r.skip) segs.push({ x1: r.o[0], y1: r.o[1], x2: ex, y2: ey, nm: r.nm, I: r.I, ext: r.ext, extLen: r.extLen, obj: r.obj });
    if (!best) continue;
    const S = bs, d = r.d, hit = [ex, ey];
    const cont = (d2, I, extra) => stack.push(Object.assign({ o: hit, d: d2, nm: r.nm, I, main: r.main, src: r.src, depth: r.depth, from: S, obj: r.obj }, extra || {}));
    const note = e => { if (!r.main) return; const L = log.get(r.src) || []; if (L.length < 6) L.push(e); log.set(r.src, L); };
    if (S.kind === 'screen') { hits.push({ x: ex, y: ey, nm: r.nm, I: r.I, O: S.O }); note({ kind: 'screen' }); continue; }
    if (S.t === 'lens') {
      const O = S.O, du = d[0] * S.u[0] + d[1] * S.u[1], dv = d[0] * S.v[0] + d[1] * S.v[1], y = (ex - O.x) * S.v[0] + (ey - O.y) * S.v[1];
      const sg = du >= 0 ? 1 : -1, m = dv / Math.max(1e-9, Math.abs(du)), m2 = m - y / (O.f || 1e9);
      const nx = S.u[0] * sg + S.v[0] * m2, ny = S.u[1] * sg + S.v[1] * m2, L = Math.hypot(nx, ny);
      note({ kind: 'lens' });
      cont([nx / L, ny / L], r.I, { ext: true }); continue;
    }
    let nrm;
    if (S.t === 'seg') nrm = S.n; else { nrm = [(ex - S.cc[0]) / S.R, (ey - S.cc[1]) / S.R]; }
    const dn = d[0] * nrm[0] + d[1] * nrm[1];
    const N = dn < 0 ? nrm : [-nrm[0], -nrm[1]], ci = Math.abs(dn), thi = Math.acos(Math.min(1, ci)) / DEG;
    const refl = [d[0] + 2 * ci * N[0], d[1] + 2 * ci * N[1]];
    if (S.kind === 'mirror') { note({ kind: 'mirror', thi }); cont(refl, r.I * 0.98, { ext: true }); continue; }
    if (S.kind === 'half') { note({ kind: 'half', thi }); if (r.I * 0.5 > 0.02) { cont(refl, r.I * 0.5, { ext: true }); cont(d, r.I * 0.5, { main: false }); } continue; }
    if (S.kind === 'filter') {
      const [lo, hi] = LO_FILTER[S.O.color] || LO_FILTER.red;
      if (!r.nm) { if (!r.obj) { note({ kind: 'filter' }); cont(d, r.I * 0.4, { nm: (lo + hi) / 2 }); } else cont(d, r.I * 0.4); }   // 白色光は、通す色の光になる
      else if (r.nm >= lo && r.nm <= hi) { note({ kind: 'filter' }); cont(d, r.I * 0.9); }
      continue;
    }
    // ガラスの面
    const O = S.O, entering = dn < 0;
    if (!r.nm && !r.obj && ci < 0.99999) {
      // 白色光：反射は白のまま、屈折する分は色ごとに分ける
      const n1w = entering ? 1 : O.n, n2w = entering ? O.n : 1, kw = 1 - (n1w / n2w) ** 2 * (1 - ci * ci);
      if (kw > 0.02) {
        for (const nm of LO_WHITE) stack.push({ o: r.o, d: r.d, nm, I: r.I, main: r.main && nm === 565, src: r.src, depth: r.depth - 1, skip: true, from: r.from, noRefl: true, white: true });
        const Rw = loFresnel(ci, n1w, n2w);
        if (p.refl && r.I * Rw > 0.03) cont(refl, r.I * Rw, { nm: 0 });
        continue;
      }
    }
    const n0 = O.n, nn = loN(n0, r.nm, p), n1 = entering ? 1 : nn, n2 = entering ? nn : 1, eta = n1 / n2, k = 1 - eta * eta * (1 - ci * ci);
    if (k < 0) { note({ kind: 'tir', thi, n1, n2 }); cont(refl, r.I); continue; }
    const ct = Math.sqrt(k), tr = [eta * d[0] + (eta * ci - ct) * N[0], eta * d[1] + (eta * ci - ct) * N[1]], tht = Math.acos(Math.min(1, ct)) / DEG;
    const R = loFresnel(ci, n1, n2);
    note({ kind: 'refr', thi, tht, n1, n2 });
    // 水滴の中で反射する光（虹）：見やすいよう明るくし、1 回だけ追う
    if (O.type === 'drop' && !entering && (r.dropRef || 0) < 1 && r.I > 0.05) cont(refl, r.I * 0.75, { dropRef: (r.dropRef || 0) + 1, white: r.white });
    else if (p.refl && !r.noRefl && r.I * R > 0.03) cont(refl, r.I * R, { main: false });
    // 後ろへのばす長さ：屈折する前の光源の見かけの位置（近軸）の少し先まで
    const extLen = best.t * ci * (n2 / n1) / Math.max(ct, 0.05) * 1.35;
    cont(tr, O.type === 'drop' && !entering ? r.I * (r.dropRef ? 0.95 : 0.35) : r.I * (1 - R), { white: r.white, ext: true, extLen, dropRef: r.dropRef });
  }
  return { segs, hits, log };
}
function loFresnel(ci, n1, n2) {
  const st = n1 / n2 * Math.sqrt(Math.max(0, 1 - ci * ci)); if (st >= 1) return 1;
  const ct = Math.sqrt(1 - st * st), rs = (n1 * ci - n2 * ct) / (n1 * ci + n2 * ct), rp = (n1 * ct - n2 * ci) / (n1 * ct + n2 * ci);
  return (rs * rs + rp * rp) / 2;
}
/* 物体（矢印）の像を、光軸がそろったレンズまたは球面鏡について計算する */
function loImages(s) {
  const out = [];
  for (const A of s.objs) {
    if (A.type !== 'arrow') continue;
    const u = loU(A.ang);
    let best = null;
    for (const L of s.objs) {
      if (L.type !== 'lens' && L.type !== 'cmirror') continue;
      const lu = loU(L.ang), par = u[0] * lu[0] + u[1] * lu[1];
      if (Math.abs(par) < 0.9998) continue;
      const dx = L.x - A.x, dy = L.y - A.y, along = dx * u[0] + dy * u[1], off = Math.abs(loCross(u[0], u[1], dx, dy));
      if (along <= 0.5 || off > 0.6) continue;
      if (L.type === 'cmirror' && par > 0) continue;   // 鏡は物体の方を向いている必要がある
      if (!best || along < best.a) best = { L, a: along };
    }
    if (!best) continue;
    const { L, a } = best, f = L.type === 'lens' ? L.f : L.R / 2;
    if (Math.abs(a - f) < 1e-6) { out.push({ A, L, a, f, b: Infinity }); continue; }
    const b = a * f / (a - f), m = -b / a, dir = L.type === 'lens' ? 1 : -1;
    // 鏡の頂点（中心）から測る
    const bx = L.x + u[0] * b * dir, by = L.y + u[1] * b * dir;
    out.push({ A, L, a, f, b, m, x: bx, y: by, real: b > 0 });
  }
  return out;
}

/* ----- 描画 ----- */
function loOutline(O) {
  const c = [O.x, O.y], u = loU(O.ang), v = loV(O.ang), P = (a, b) => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b];
  switch (O.type) {
    case 'block': case 'fiber': { const a = O.w / 2, b = O.hh / 2; return [P(-a, b), P(a, b), P(a, -b), P(-a, -b), P(-a, b)]; }
    case 'prism': { const a = O.a, rr = a / Math.sqrt(3); return [P(0, rr), P(a / 2, -rr / 2), P(-a / 2, -rr / 2), P(0, rr)]; }
    case 'semi': { const pts = [P(0, O.R)]; for (let k = 0; k <= 40; k++) { const t = Math.PI / 2 + Math.PI * k / 40; pts.push(P(O.R * Math.cos(t), O.R * Math.sin(t))); } pts.push(P(0, O.R)); return pts; }
    case 'cmirror': { const S = loSurfaces(O)[0], pts = []; for (let k = 0; k <= 30; k++) { const t = S.mid - S.half + 2 * S.half * k / 30; pts.push([S.cc[0] + S.R * Math.cos(t), S.cc[1] + S.R * Math.sin(t)]); } return pts; }
    case 'lens': case 'mirror': case 'screen': case 'half': case 'filter': return [P(0, -O.h), P(0, O.h)];
    case 'drop': { const pts = []; for (let k = 0; k <= 48; k++) { const a = TAU * k / 48; pts.push([O.x + O.R * Math.cos(a), O.y + O.R * Math.sin(a)]); } return pts; }
    case 'laser': return [P(-5, -1.6), P(3, -1.6), P(3, 1.6), P(-5, 1.6), P(-5, -1.6)];
    case 'beam': return [P(-1.5, -O.w / 2 - 1), P(1.2, -O.w / 2 - 1), P(1.2, O.w / 2 + 1), P(-1.5, O.w / 2 + 1), P(-1.5, -O.w / 2 - 1)];
    case 'point': return [P(-1.2, 0), P(1.2, 0)];
    case 'arrow': return [P(0, 0), P(0, O.H)];
  }
  return [c];
}
function loSize(O) { return { half: O.h, filter: O.h, drop: O.R, lens: O.h, mirror: O.h, screen: O.h, cmirror: O.h, block: Math.max(O.w, O.hh) / 2, fiber: O.w / 2, prism: O.a * 0.6, semi: O.R, laser: 5, beam: O.w / 2 + 1, point: 2, arrow: Math.abs(O.H) }[O.type] || 4; }
function loHandle(O) { const u = loU(O.ang), v = loV(O.ang), r = loSize(O) + 4; const along = ['lens', 'mirror', 'screen', 'cmirror', 'beam', 'arrow', 'half', 'filter'].includes(O.type); return along ? [O.x + v[0] * r, O.y + v[1] * r] : [O.x + u[0] * r, O.y + u[1] * r]; }
function loRayColor(nm, a) {
  if (!nm) return Theme.dark ? `rgba(255,250,235,${a})` : `rgba(214,150,20,${a})`;
  return wlColor(nm, a);
}
function loDraw(g, s, p, st, r) {
  st.fit(0, LO_W, 0, LO_H, { l: 10, r: 10, t: 42, b: 10 });
  st.paper();
  const X = st.X.bind(st), Y = st.Y.bind(st), Ls = st.L.bind(st);
  if (s.dirty || !s.tr || s.trKey !== loKey(s, p)) { s.tr = loTrace(s, p); s.img = loImages(s); s.trKey = loKey(s, p); s.dirty = false; }
  const T = s.tr, ink = C('ink');
  // 光軸と焦点
  if (p.axis) for (const O of s.objs) {
    if (O.type !== 'lens' && O.type !== 'cmirror') continue;
    const u = loU(O.ang), f = O.type === 'lens' ? O.f : O.R / 2;
    D.line(g, X(O.x - u[0] * 200), Y(O.y - u[1] * 200), X(O.x + u[0] * 200), Y(O.y + u[1] * 200), rgba(C('ink-3'), 0.9), 1, [6, 5]);
    const pts = O.type === 'lens' ? [[f, 'F'], [-f, 'F'], [2 * f, '2F'], [-2 * f, '2F']] : [[-f, 'F'], [-2 * f, 'C']];
    for (const [dd, lab] of pts) { const x = X(O.x + u[0] * dd), y = Y(O.y + u[1] * dd); D.circle(g, x, y, 3.2, lab === 'F' ? C('q-force') : C('ink-2')); D.text(g, lab, x, y + 15, { size: 11, align: 'center', weight: 700, color: lab === 'F' ? C('q-force') : C('ink-2') }); }
  }
  // ガラスと部品
  for (const O of s.objs) loDrawObj(g, s, p, O, st);
  // 光線
  g.save(); g.lineCap = 'round';
  if (Theme.dark) g.globalCompositeOperation = 'lighter';
  for (const q of T.segs) {
    const a = clamp(q.I, 0, 1);
    if (p.ext && q.ext) { const dx = q.x2 - q.x1, dy = q.y2 - q.y1, L = Math.hypot(dx, dy) || 1, Le = Math.min(90, q.extLen || 90); D.line(g, X(q.x1), Y(q.y1), X(q.x1 - dx / L * Le), Y(q.y1 - dy / L * Le), q.extLen ? rgba(C('ink-2'), 0.8) : loRayColor(q.nm, 0.45 * a), q.extLen ? 1.3 : 1.1, [4, 4]); }
    g.strokeStyle = loRayColor(q.nm, 0.25 + 0.75 * a); g.lineWidth = q.obj ? 1.5 : 1.9; g.setLineDash([]);
    g.beginPath(); g.moveTo(X(q.x1), Y(q.y1)); g.lineTo(X(q.x2), Y(q.y2)); g.stroke();
  }
  g.restore();
  // スクリーンに当たった光
  for (const q of T.hits) { const gr = g.createRadialGradient(X(q.x), Y(q.y), 0, X(q.x), Y(q.y), 9); gr.addColorStop(0, loRayColor(q.nm, 0.9 * clamp(q.I, 0.2, 1))); gr.addColorStop(1, loRayColor(q.nm, 0)); g.fillStyle = gr; g.beginPath(); g.arc(X(q.x), Y(q.y), 9, 0, TAU); g.fill(); }
  // 像
  if (p.img) for (const im of s.img) {
    if (!isFinite(im.b)) { D.text(g, '像はできない（物体が焦点の上）', X(im.L.x), Y(im.L.y + im.L.h) - 10, { size: 11.5, align: 'center', weight: 700, color: C('q-force'), bg: rgba(C('sheet'), 0.85) }); continue; }
    const v = loV(im.A.ang), Hm = im.A.H * im.m;
    if (Math.abs(Hm) > 200 || im.x < -40 || im.x > LO_W + 40) continue;
    const col = C('q-force'), x1 = X(im.x), y1 = Y(im.y), x2 = X(im.x + v[0] * Hm), y2 = Y(im.y + v[1] * Hm);
    g.save(); if (!im.real) g.setLineDash([5, 4]); D.line(g, x1, y1, x2, y2, col, 2.6); g.restore();
    const L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L;
    g.fillStyle = col; g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - ux * 9 - uy * 5, y2 - uy * 9 + ux * 5); g.lineTo(x2 - ux * 9 + uy * 5, y2 - uy * 9 - ux * 5); g.closePath(); g.fill();
    D.text(g, im.real ? '実像' : '虚像', x1, y1 + (Hm > 0 ? 16 : -10), { size: 11.5, align: 'center', weight: 700, color: col, bg: rgba(C('sheet'), 0.85) });
  }
  // 選んだ物の回転のつまみ
  const O = loGet(s, s.sel);
  if (O && s.tool === 'select') {
    const hd = loHandle(O);
    D.line(g, X(O.x), Y(O.y), X(hd[0]), Y(hd[1]), rgba(C('accent'), 0.8), 1.4, [3, 3]);
    D.circle(g, X(hd[0]), Y(hd[1]), 7, C('sheet'), C('accent'), 2.4);
    D.text(g, '↻', X(hd[0]), Y(hd[1]) + 4, { size: 11, align: 'center', weight: 700, color: C('accent') });
  }
  const hint = { select: '物をドラッグで動かす。選ぶと出る ↻ をドラッグで回す', del: '取り除く物をクリック' }[s.tool] || `「${LO_TYPES[s.tool] ? LO_TYPES[s.tool].short : ''}」：置きたい場所をクリック`;
  st.barLeft(hint);
  st.barRight(`方眼の1マス ＝ ${fmt(st.gridMinor || 1, 2)} cm`);
  if (!s.objs.length) D.text(g, '左の光源・レンズ・鏡を選んで、台の上をクリックして置きましょう', st.w / 2, st.h / 2, { size: 14, align: 'center', color: C('ink-2'), weight: 700 });
  if (s.toast && performance.now() < s.toast.until) {
    g.save(); g.font = `700 13px ${FONT}`; const tw = g.measureText(s.toast.text).width + 24; g.restore();
    D.rect(g, (st.w - tw) / 2, 30, tw, 28, rgba(C('ink'), 0.88)); D.text(g, s.toast.text, st.w / 2, 49, { size: 13, weight: 700, align: 'center', color: C('sheet') });
  }
}
function loKey(s, p) { return [p.disp, p.refl].join('|'); }
function loDrawObj(g, s, p, O, st) {
  const X = st.X.bind(st), Y = st.Y.bind(st), ink = C('ink'), sel = s.sel === O.id, hov = s.hover === O.id;
  const pts = loOutline(O).map(([x, y]) => [X(x), Y(y)]);
  const u = loU(O.ang), v = loV(O.ang), P = (a, b) => [X(O.x + u[0] * a + v[0] * b), Y(O.y + u[1] * a + v[1] * b)];
  const hl = sel || hov ? rgba(s.tool === 'del' && hov ? C('q-force') : C('accent'), sel ? 0.4 : 0.25) : null;
  if (hl) { g.save(); g.lineJoin = 'round'; D.poly(g, pts, hl, 12, false); g.restore(); }
  /* ガラス：うすい青のグラデーションと、ふちの光 */
  const glassFill = () => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, Theme.dark ? 'rgba(170,215,245,0.32)' : 'rgba(200,232,250,0.75)'); gr.addColorStop(0.5, Theme.dark ? 'rgba(120,180,230,0.16)' : 'rgba(225,244,255,0.45)'); gr.addColorStop(1, Theme.dark ? 'rgba(150,200,240,0.3)' : 'rgba(170,215,240,0.7)'); return gr; };
  const glassPoly = path => { g.save(); g.beginPath(); path.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = glassFill(); g.fill(); g.strokeStyle = Theme.dark ? 'rgba(190,225,250,0.85)' : 'rgba(70,130,175,0.85)'; g.lineWidth = 1.4; g.stroke(); g.clip();
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 2; g.beginPath(); path.forEach(([x, y], i) => (i ? g.lineTo(x + 2, y + 2) : g.moveTo(x + 2, y + 2))); g.stroke(); g.restore(); };
  const band = (path, w, c0, c1) => { g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); path.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.strokeStyle = c0; g.lineWidth = w; g.stroke(); if (c1) { g.strokeStyle = c1; g.lineWidth = w * 0.4; g.stroke(); } g.restore(); };
  switch (O.type) {
    case 'block': case 'fiber': case 'prism': case 'semi': glassPoly(pts); D.text(g, `n ${fmtFix(O.n, 2)}`, X(O.x), Y(O.y) + 4, { size: 10.5, align: 'center', color: C('ink-2') }); break;
    case 'lens': {
      const k = clamp(Math.abs(O.h * O.h / (O.f || 1)) * 0.22, 0.6, 3.2), conv = O.f > 0, path = [];
      for (let i = 0; i <= 20; i++) { const b = -O.h + 2 * O.h * i / 20, w = conv ? k * (1 - (b / O.h) ** 2) + 0.3 : 0.4 + k * (b / O.h) ** 2; path.push(P(w, b)); }
      for (let i = 20; i >= 0; i--) { const b = -O.h + 2 * O.h * i / 20, w = conv ? k * (1 - (b / O.h) ** 2) + 0.3 : 0.4 + k * (b / O.h) ** 2; path.push(P(-w, b)); }
      glassPoly(path);
      /* レンズのふちの金具 */
      for (const sg of [-1, 1]) { const a = P(-0.9, sg * O.h), b = P(0.9, sg * O.h); band([a, b], 5, '#59636c', '#b9c1c8'); }
      if (p.vals) D.text(g, `f ${fmt(O.f, 3)} cm`, P(0, O.h + 3)[0], P(0, O.h + 3)[1] - 2, { size: 10.5, align: 'center', color: C('ink-2'), bg: rgba(C('sheet'), 0.8) });
      break;
    }
    case 'mirror': {
      /* 裏は灰色、表は銀色 */
      const back = [P(-0.9, -O.h), P(-0.9, O.h)];
      band(back, 6, Theme.dark ? '#59636c' : '#6b737b');
      g.save(); g.lineCap = 'butt'; const gr = g.createLinearGradient(pts[0][0], pts[0][1], pts[1][0], pts[1][1]); gr.addColorStop(0, '#c9d0d6'); gr.addColorStop(0.3, '#ffffff'); gr.addColorStop(0.6, '#aeb7bf'); gr.addColorStop(1, '#e8edf0');
      g.strokeStyle = gr; g.lineWidth = 4; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); g.lineTo(pts[1][0], pts[1][1]); g.stroke(); g.restore();
      break;
    }
    case 'cmirror': {
      const sgn = O.R > 0 ? -1 : 1, back = pts.map(([x, y], i) => { const [xa, ya] = pts[Math.max(0, i - 1)], [xb, yb] = pts[Math.min(pts.length - 1, i + 1)], tx = xb - xa, ty = yb - ya, L = Math.hypot(tx, ty) || 1; return [x - ty / L * 3.5 * sgn, y + tx / L * 3.5 * sgn]; });
      band(back, 6, Theme.dark ? '#59636c' : '#6b737b'); band(pts, 4, '#d5dbe0', '#ffffff');
      if (p.vals) { const q = P(0, -O.h - 3); D.text(g, `${O.R > 0 ? '凹面鏡' : '凸面鏡'} R ${fmt(Math.abs(O.R), 3)} cm`, q[0], q[1] + 10, { size: 10.5, align: 'center', color: C('ink-2'), bg: rgba(C('sheet'), 0.8) }); }
      break;
    }
    case 'screen': band(pts, 9, Theme.dark ? '#9aa3ab' : '#8d969f'); band(pts, 6.5, Theme.dark ? '#e8edf0' : '#ffffff'); break;
    case 'drop': glassPoly(pts); D.text(g, `水 n ${fmtFix(O.n, 2)}`, X(O.x), Y(O.y) + 4, { size: 10.5, align: 'center', color: C('ink-2') }); break;
    case 'half': band(pts, 6, 'rgba(160,200,230,0.55)'); g.save(); g.setLineDash([5, 4]); band(pts, 2, '#c9d0d6'); g.restore(); if (p.vals) { const q = P(0, -O.h - 2.5); D.text(g, 'ハーフミラー', q[0], q[1] + 10, { size: 10, align: 'center', color: C('ink-2'), bg: rgba(C('sheet'), 0.8) }); } break;
    case 'filter': { const [lo, hi] = LO_FILTER[O.color] || LO_FILTER.red; band(pts, 10, wlColor((lo + hi) / 2, 0.55)); band(pts, 3, wlColor((lo + hi) / 2, 0.35)); if (p.vals) { const q = P(0, -O.h - 2.5); D.text(g, `${{ red: '赤', green: '緑', blue: '青' }[O.color]}のフィルター`, q[0], q[1] + 10, { size: 10, align: 'center', color: C('ink-2'), bg: rgba(C('sheet'), 0.8) }); } break; }
    case 'laser': {
      g.save(); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
      const a = P(0, -1.6), b = P(0, 1.6), gr = g.createLinearGradient(a[0], a[1], b[0], b[1]); gr.addColorStop(0, '#59636c'); gr.addColorStop(0.35, '#c9d0d6'); gr.addColorStop(1, '#2b3036'); g.fillStyle = gr; g.fill(); g.strokeStyle = '#1b1f23'; g.lineWidth = 1; g.stroke(); g.restore();
      const q = P(3, 0), c = O.color === 'white' ? '#fff8e0' : wlColor(LO_COLORS[O.color].nm); kGlow(g, q[0], q[1], 10, c, 0.8); D.circle(g, q[0], q[1], 2.6, c);
      const sw = P(-1.5, -1.6); D.circle(g, sw[0], sw[1], 2.2, '#d6493f');
      break;
    }
    case 'beam': {
      g.save(); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
      const a = P(-1.5, 0), b = P(1.2, 0), gr = g.createLinearGradient(a[0], a[1], b[0], b[1]); gr.addColorStop(0, '#2b3036'); gr.addColorStop(0.6, '#59636c'); gr.addColorStop(1, '#3a4148'); g.fillStyle = gr; g.fill(); g.strokeStyle = '#1b1f23'; g.lineWidth = 1; g.stroke(); g.restore();
      const s1 = P(1.2, -O.w / 2), s2 = P(1.2, O.w / 2), c = O.color === 'white' ? '#fff3c4' : wlColor(LO_COLORS[O.color].nm); band([s1, s2], 3, c);
      break;
    }
    case 'point': { const q = P(0, 0), c = O.color === 'white' ? '#fff3c4' : wlColor(LO_COLORS[O.color].nm); kGlow(g, q[0], q[1], 16, c, 0.8); kBall(g, q[0], q[1], 6, O.color === 'white' ? '#ffe9a8' : c); break; }
    case 'arrow': {
      const a = P(0, 0), b = P(0, O.H), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, col = '#e8833a';
      D.line(g, a[0] + 1.5, a[1] + 1.5, b[0] + 1.5, b[1] + 1.5, 'rgba(0,0,0,0.15)', 4);
      D.line(g, a[0], a[1], b[0] - ux * 6, b[1] - uy * 6, col, 3.4);
      g.fillStyle = col; g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(b[0] - ux * 11 - uy * 6.5, b[1] - uy * 11 + ux * 6.5); g.lineTo(b[0] - ux * 11 + uy * 6.5, b[1] - uy * 11 - ux * 6.5); g.closePath(); g.fill();
      kMetal(g, a[0] - 8, a[1] - 2, 16, 4, '#7d868e', { r: 2, vert: false });
      D.text(g, '物体', a[0], a[1] + 30, { size: 11, align: 'center', weight: 700, color: C('ink-2') });
      break;
    }
  }
}

/* ----- 操作 ----- */
function loHit(s, w, st) {
  let best = null, bd = 12;
  for (const O of s.objs) {
    const pts = loOutline(O).map(([x, y]) => [st.X(x), st.Y(y)]);
    let d = Infinity;
    if (pts.length === 1) d = Math.hypot(w.px - pts[0][0], w.py - pts[0][1]);
    for (let k = 1; k < pts.length; k++) d = Math.min(d, lcSegDist(w.px, w.py, pts[k - 1][0], pts[k - 1][1], pts[k][0], pts[k][1]));
    if (['block', 'fiber', 'prism', 'semi', 'laser', 'beam', 'drop'].includes(O.type) && loInside(pts, w.px, w.py)) d = Math.min(d, 4);
    if (['point'].includes(O.type)) d = Math.min(d, Math.hypot(w.px - st.X(O.x), w.py - st.Y(O.y)) - 6);
    if (d < bd) { bd = d; best = O; }
  }
  return best;
}
function loInside(pts, x, y) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
const LO_POINTER = {
  hover(s, p, w, r) {
    const st = r.stage;
    if (s.tool === 'select') {
      const O = loGet(s, s.sel); if (O) { const hd = loHandle(O); if (Math.hypot(w.px - st.X(hd[0]), w.py - st.Y(hd[1])) < 11) { s.hover = null; return 'grab'; } }
    }
    if (s.tool === 'select' || s.tool === 'del') { const O = loHit(s, w, st); s.hover = O ? O.id : null; return O ? (s.tool === 'del' ? 'pointer' : 'grab') : ''; }
    s.hover = null; return 'crosshair';
  },
  down(s, p, w, r) {
    const st = r.stage;
    if (s.tool === 'select') {
      const Os = loGet(s, s.sel);
      if (Os) { const hd = loHandle(Os); if (Math.hypot(w.px - st.X(hd[0]), w.py - st.Y(hd[1])) < 11) { s.drag = { kind: 'rot', id: Os.id, pushed: false, off: Os.ang - Math.atan2(w.y - Os.y, w.x - Os.x) / DEG }; return true; } }
      const O = loHit(s, w, st);
      if (!O) { s.sel = null; loInspector(r); return false; }
      if (s.sel !== O.id) { s.sel = O.id; loInspector(r); }
      s.drag = { kind: 'move', id: O.id, dx: O.x - w.x, dy: O.y - w.y, pushed: false };
      return true;
    }
    if (s.tool === 'del') { const O = loHit(s, w, st); if (O) loDelete(r, O.id); return false; }
    if (LO_TYPES[s.tool]) {
      loPush(r);
      const O = loAdd(s, s.tool, +clamp(w.x, 1, LO_W - 1).toFixed(1), +clamp(w.y, 1, LO_H - 1).toFixed(1), 0);
      s.sel = O.id; loInspector(r); loSetTool(r, 'select');
      loToast(s, `${LO_TYPES[O.type].short}を置きました。↻ をドラッグすると向きを変えられます`);
    }
    return false;
  },
  move(s, p, w, r) {
    const d = s.drag; if (!d) return;
    const O = loGet(s, d.id); if (!O) return;
    if (!d.pushed) { loPush(r); d.pushed = true; }
    if (d.kind === 'move') { O.x = +clamp(w.x + d.dx, 0, LO_W).toFixed(1); O.y = +clamp(w.y + d.dy, 0, LO_H).toFixed(1); }
    else {
      let a = Math.atan2(w.y - O.y, w.x - O.x) / DEG + d.off;
      a = Math.round(a); const near = Math.round(a / 15) * 15; if (Math.abs(a - near) <= 2) a = near;
      O.ang = ((a + 540) % 360) - 180;
    }
    s.dirty = true;
  },
  up(s, p, w, r) { const d = s.drag; s.drag = null; if (d && d.pushed && d.kind === 'rot') loInspector(r); },
};
function loDelete(r, id) { const s = r.s; loPush(r); s.objs = s.objs.filter(o => o.id !== id); if (s.sel === id) s.sel = null; s.dirty = true; loInspector(r); }
function loSetTool(r, k) { r.s.tool = k; (r._loBtns || []).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === k))); }

function loInspector(r) {
  const box = r._loIns; if (!box) return;
  const s = r.s; box.innerHTML = '';
  box.append(h('h2', { text: '選んだ物' }));
  const O = loGet(s, s.sel);
  if (!O) { box.append(h('p', { class: 'note', html: '「選ぶ・動かす」で物をクリックすると、ここで値を変えられます。' + (s.note ? `<br><br><b>この例題について</b><br>${s.note}` : '') })); return; }
  box.append(h('p', { class: 'ins-title', text: LO_TYPES[O.type].name }));
  let pushed = 0; const once = () => { const now = performance.now(); if (now - pushed > 900) loPush(r); pushed = now; };
  const add = (q, v, f) => { const el = makeSlider(Object.assign({ key: uid('lo') }, q), v, x => { once(); f(x); s.dirty = true; }); box.append(el); return el; };
  add({ label: '向き（右向きが 0°、左回りが正）', sym: 'θ', unit: '°', min: -180, max: 180, step: 1 }, O.ang, v => { O.ang = v; });
  const seg = (label, opts, val, f) => box.append(makeSeg({ key: uid('lo'), label, options: opts }, val, v => { loPush(r); f(v); s.dirty = true; }));
  const colors = Object.entries(LO_COLORS).map(([k, v]) => ({ label: v.name, value: k }));
  switch (O.type) {
    case 'laser': seg('光の色', colors, O.color, v => { O.color = v; }); break;
    case 'beam': seg('光の色', colors, O.color, v => { O.color = v; }); add({ label: '光線の束の幅', sym: 'w', unit: 'cm', min: 1, max: 50, step: 0.5 }, O.w, v => { O.w = v; }); add({ label: '光線の本数', unit: '本', min: 1, max: 21, step: 1 }, O.n, v => { O.n = v; }); break;
    case 'point': seg('光の色', colors, O.color, v => { O.color = v; }); add({ label: '光の広がり', unit: '°', min: 0, max: 360, step: 1 }, O.spread, v => { O.spread = v; }); add({ label: '光線の本数', unit: '本', min: 1, max: 41, step: 1 }, O.n, v => { O.n = v; }); break;
    case 'arrow': add({ label: '物体の高さ', sym: 'h', unit: 'cm', min: -20, max: 20, step: 0.5 }, O.H, v => { O.H = v; }); add({ label: '光の広がり', unit: '°', min: 0, max: 120, step: 1 }, O.spread, v => { O.spread = v; }); add({ label: '光線の本数', unit: '本', min: 1, max: 21, step: 1 }, O.n, v => { O.n = v; }); break;
    case 'lens': add({ label: '焦点距離（負は凹レンズ）', sym: 'f', unit: 'cm', min: -60, max: 60, step: 0.5 }, O.f, v => { O.f = Math.abs(v) < 1 ? (v < 0 ? -1 : 1) : v; }); add({ label: 'レンズの半径', unit: 'cm', min: 2, max: 30, step: 0.5 }, O.h, v => { O.h = v; }); break;
    case 'mirror': case 'screen': add({ label: '長さの半分', unit: 'cm', min: 2, max: 40, step: 0.5 }, O.h, v => { O.h = v; }); break;
    case 'cmirror': add({ label: '曲率半径（負は凸面鏡）', sym: 'R', unit: 'cm', min: -120, max: 120, step: 1 }, O.R, v => { O.R = Math.abs(v) < 4 ? (v < 0 ? -4 : 4) : v; O.h = Math.min(O.h, Math.abs(O.R) * 0.95); }); add({ label: '鏡の半径', unit: 'cm', min: 2, max: 40, step: 0.5 }, O.h, v => { O.h = Math.min(v, Math.abs(O.R) * 0.95); }); break;
    case 'block': case 'fiber': add({ label: '屈折率（589 nm）', sym: 'n', unit: '', min: 1, max: 2.5, step: 0.01 }, O.n, v => { O.n = v; }); add({ label: '長さ', unit: 'cm', min: 2, max: 110, step: 0.5 }, O.w, v => { O.w = v; }); add({ label: '幅', unit: 'cm', min: 1, max: 60, step: 0.5 }, O.hh, v => { O.hh = v; }); break;
    case 'prism': add({ label: '屈折率（589 nm）', sym: 'n', unit: '', min: 1, max: 2.5, step: 0.01 }, O.n, v => { O.n = v; }); add({ label: '1辺の長さ', unit: 'cm', min: 4, max: 50, step: 0.5 }, O.a, v => { O.a = v; }); break;
    case 'semi': add({ label: '屈折率（589 nm）', sym: 'n', unit: '', min: 1, max: 2.5, step: 0.01 }, O.n, v => { O.n = v; }); add({ label: '半径', unit: 'cm', min: 3, max: 30, step: 0.5 }, O.R, v => { O.R = v; }); break;
    case 'drop': add({ label: '屈折率（589 nm）', sym: 'n', unit: '', min: 1, max: 2.5, step: 0.001 }, O.n, v => { O.n = v; }); add({ label: '半径', unit: 'cm', min: 3, max: 30, step: 0.5 }, O.R, v => { O.R = v; }); box.append(h('p', { class: 'note', text: '水の屈折率は約 1.33 です。見やすいよう、水滴の中で 1 回反射する光を明るく描いています。' })); break;
    case 'half': add({ label: '長さの半分', unit: 'cm', min: 2, max: 40, step: 0.5 }, O.h, v => { O.h = v; }); break;
    case 'filter': seg('通す色', [{ label: '赤', value: 'red' }, { label: '緑', value: 'green' }, { label: '青', value: 'blue' }], O.color, v => { O.color = v; }); add({ label: '長さの半分', unit: 'cm', min: 2, max: 40, step: 0.5 }, O.h, v => { O.h = v; }); break;
  }
  const b = h('button', { type: 'button', class: 'btn small quiet', text: 'この物を取り除く' }); b.onclick = () => loDelete(r, O.id);
  const dup = h('button', { type: 'button', class: 'btn small', text: '複製する' }); dup.onclick = () => { loPush(r); const c = loAdd(s, O.type, Math.min(LO_W - 2, O.x + 6), Math.max(2, O.y - 6), O.ang, Object.fromEntries(Object.entries(O).filter(([k]) => !['id', 'type', 'x', 'y', 'ang'].includes(k)))); s.sel = c.id; loInspector(r); };
  box.append(h('div', { class: 'actions', style: { marginTop: '8px' } }, dup, b));
}

defineSim({
  id: 'LABO', title: 'ラボ（光）',
  layoutClass: 'lab', tools: ['ruler'], speeds: [1],
  params: [
    { key: 'axis', label: '光軸と焦点（F）', type: 'check', value: true, group: '表示' },
    { key: 'img', label: '像の位置（レンズの式で計算）', type: 'check', value: false, group: '表示', color: 'q-force' },
    { key: 'ext', label: '光線を後ろへのばす（虚像を探す）', type: 'check', value: false, group: '表示', dash: true },
    { key: 'refl', label: 'ガラスの面での弱い反射も描く', type: 'check', value: false, group: '表示' },
    { key: 'disp', label: '色による屈折率のちがいを強調（6 倍）', type: 'check', value: false, group: '表示' },
    { key: 'vals', label: '値を表示', type: 'check', value: true, group: '表示' },
  ],
  groupHints: { '表示': '長さの単位は cm。物差し（上の道具）で長さを測れます' },
  columns: [
    { key: 'a', label: '物体とレンズの距離', sym: 'a', unit: 'cm', get: s => { const im = (s.img || [])[0]; return im ? im.a : NaN; }, sig: 3 },
    { key: 'b', label: '像とレンズの距離', sym: 'b', unit: 'cm', get: s => { const im = (s.img || [])[0]; return im && isFinite(im.b) ? im.b : NaN; }, sig: 3 },
    { key: 'th1', label: '入射角', sym: 'θ_1', unit: '°', get: s => loFirst(s, 'thi'), digits: 1 },
    { key: 'th2', label: '屈折角', sym: 'θ_2', unit: '°', get: s => loFirst(s, 'tht'), digits: 1 },
  ],
  graph: { mode: 'table', table: { x: 'th1', y: 'th2' } },
  init(p, r) {
    if (r.s && r.s.objs) { r.s.dirty = true; return r.s; }
    const s = { objs: [], nid: 1, sel: null, tool: 'select', hist: [], note: '', dirty: true, toast: null };
    loLoadPreset({ s, p }, 'empty', true);
    return s;
  },
  mount(r) {
    const pal = h('nav', { class: 'palette', 'aria-label': '光源と部品' });
    r._loBtns = [];
    for (const [group, list] of LO_TOOLS) {
      pal.append(h('h2', { text: group }));
      const grid = h('div', { class: 'pal-grid' + (group === '道具' ? '' : ' two') });
      for (const [k, label] of list) {
        const b = h('button', { type: 'button', class: 'pal-item', 'data-tool': k, 'aria-pressed': String(k === 'select'), html: `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">${LO_ICON[k]}</svg><span>${label}</span>` });
        b.onclick = () => loSetTool(r, k); grid.append(b); r._loBtns.push(b);
      }
      if (group === '道具') {
        r._loUndo = h('button', { type: 'button', class: 'pal-item undo', disabled: true, html: '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M7 5L3 9l4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M3.5 9H12a5 5 0 0 1 0 10H9" fill="none" stroke="currentColor" stroke-width="1.8"/></svg><span>元に戻す</span>' });
        r._loUndo.onclick = () => loUndo(r); grid.append(r._loUndo);
      }
      pal.append(grid);
    }
    pal.append(h('h2', { text: '例題から始める' }));
    const pl = h('div', { class: 'preset-list' });
    for (const [k, v] of Object.entries(LO_PRESETS)) { const b = h('button', { type: 'button', class: 'pal-item preset', text: v.name }); b.onclick = () => loLoadPreset(r, k); pl.append(b); }
    pal.append(pl);
    r.root.prepend(pal);
    r._loKey = e => {
      if (!r.alive || e.target.closest('input,textarea,select,[contenteditable]')) return;
      const s = r.s;
      if ((e.key === 'Delete' || e.key === 'Backspace') && loGet(s, s.sel)) { e.preventDefault(); loDelete(r, s.sel); }
      else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); loUndo(r); }
      else if (e.key === 'Escape') { s.drag = null; loSetTool(r, 'select'); }
      else if ((e.key === 'q' || e.key === 'e') && loGet(s, s.sel)) { loPush(r); const O = loGet(s, s.sel); O.ang = ((O.ang + (e.key === 'q' ? 1 : -1) * (e.shiftKey ? 15 : 1) + 540) % 360) - 180; s.dirty = true; loInspector(r); }
    };
    document.addEventListener('keydown', r._loKey);
  },
  destroy(s, p, r) { document.removeEventListener('keydown', r._loKey); },
  panelExtra(panel, r) { r._loIns = h('section', { class: 'inspector' }); panel.append(r._loIns); loInspector(r); },
  panelBottom(panel, r) {
    const ta = h('textarea', { class: 'lab-io', id: uid('lo-io'), 'aria-label': '配置のデータ（JSON）', spellcheck: 'false' });
    const msg = h('p', { class: 'note' });
    const bOut = h('button', { type: 'button', class: 'btn small', text: '配置を書き出す' });
    bOut.onclick = () => { const txt = JSON.stringify(loJSON(r.s)); ta.value = txt; ta.focus(); ta.select(); try { navigator.clipboard.writeText(txt).then(() => { msg.textContent = '書き出してコピーしました。'; }, () => { msg.textContent = '書き出しました。選択された文字をコピーしてください。'; }); } catch (e) { msg.textContent = '書き出しました。'; } };
    const bIn = h('button', { type: 'button', class: 'btn small', text: '読み込む' });
    bIn.onclick = () => { let d; try { d = JSON.parse(ta.value); } catch (e) { msg.textContent = '読み込めませんでした。'; return; } loPush(r); loFromJSON(r.s, d); loInspector(r); msg.textContent = '読み込みました。'; };
    const bClr = h('button', { type: 'button', class: 'btn small quiet', text: '台を空にする' });
    bClr.onclick = () => { loPush(r); r.s.objs = []; r.s.sel = null; r.s.note = ''; r.s.dirty = true; loInspector(r); loToast(r.s, '空にしました。「元に戻す」で取り消せます'); };
    panel.append(h('section', {}, h('h2', { text: '保存と共有' }), h('div', { class: 'actions' }, bOut, bIn, bClr), ta, msg));
  },
  update() {},
  draw(g, s, p, st, r) { loDraw(g, s, p, st, r); },
  pointer: LO_POINTER,
  readouts(s, p) {
    const O = loGet(s, s.sel), out = [];
    if (!O) return [{ label: '物を選ぶと、ここに角度や距離が出ます', text: '' }];
    out.push({ label: '選んだ物', text: LO_TYPES[O.type].short }, { label: '向き', sym: 'θ', v: O.ang, unit: '°', digits: 0 });
    if (['block', 'fiber', 'prism', 'semi', 'drop'].includes(O.type)) out.push({ label: O.type === 'drop' ? '臨界角（水→空気）' : '臨界角（ガラス→空気）', sym: 'θ_c', v: Math.asin(1 / O.n) / DEG, unit: '°', digits: 1 });
    const L = s.tr && s.tr.log.get(O.id);
    if (L) {
      const nameOf = { refr: '屈折', tir: '全反射', mirror: '鏡で反射', lens: 'レンズを通る', screen: 'スクリーンに届く', half: 'ハーフミラーで分かれる', filter: 'フィルターを通る' };
      L.forEach((e, k) => {
        let t = nameOf[e.kind];
        if (e.kind === 'refr') t += `　入射角 ${fmtFix(e.thi, 1)}° → 屈折角 ${fmtFix(e.tht, 1)}°`;
        else if (e.kind === 'tir' || e.kind === 'mirror' || e.kind === 'half') t += `　入射角 ${fmtFix(e.thi, 1)}°`;
        out.push({ label: `中央の光線 ${k + 1}`, text: t });
      });
    }
    for (const im of s.img || []) {
      if (im.A !== O && im.L !== O) continue;
      out.push({ label: '物体までの距離', sym: 'a', v: im.a, unit: 'cm', sig: 3 }, { label: im.L.type === 'lens' ? '焦点距離' : '焦点距離 R/2', sym: 'f', v: im.f, unit: 'cm', sig: 3 });
      if (isFinite(im.b)) out.push({ label: im.real ? '像までの距離（実像）' : '像までの距離（虚像は負）', sym: 'b', v: im.b, unit: 'cm', sig: 3 }, { label: '倍率（負はさかさま）', sym: 'm', v: im.m, sig: 3 }, { label: '1/a ＋ 1/b', v: 1 / im.a + 1 / im.b, unit: 'cm⁻¹', sig: 3 }, { label: '1/f', v: 1 / im.f, unit: 'cm⁻¹', sig: 3 });
      else out.push({ label: '像', text: 'できない（光が平行になる）' });
      break;
    }
    return out;
  },
  readNote: '「記録」を押すと、選んだ光源の中央の光線が最初に屈折したときの角度と、物体と像の距離が表にたまります。',
});
function loFirst(s, key) {
  const O = loGet(s, s.sel); if (!O || !s.tr) return NaN;
  const L = s.tr.log.get(O.id) || []; const e = L.find(q => q.kind === 'refr');
  return e ? e[key] : NaN;
}

