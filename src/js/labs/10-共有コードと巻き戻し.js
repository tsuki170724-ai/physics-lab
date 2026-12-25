'use strict';
/* ============================================================
   ラボの共通機能（すべてのラボで使う）
   ・共有コード：実験台をみじかい文字列にして、コピー・貼りつけで受けわたす
   ・巻き戻し：動かしている間の様子をためておき、スライダーで前の時刻にもどす
   ・まとめて編集：まとめて選ぶ・コピー・貼りつけ・方眼に合わせる
   ラボごとの違いは LX_AD（アダプター）に書く。
   ============================================================ */

/* ---------- アダプター ----------
   toJSON(r) / load(r, d)        共有コード用（load は「元に戻す」に積んでから読み込む）
   push(r) / refresh(r)          元に戻すに積む / 右の「選んだ物」を作り直す
   items(s)                      まとめて選べる物の参照の一覧
   anchor(s, ref)                物の基準点（世界座標）。null なら動かせない
   getPos(s, ref) / setPos(s, ref, orig, dx, dy)   位置を読む / orig から dx, dy ずらす
   copy(s, refs) / paste(r, data, dx, dy)          コピー（JSON）/ 貼りつけ（新しい参照の一覧を返す）
   del(r, refs)                  まとめて取り除く（積むのは呼ぶ側）
   hit(r, w)                     ポインターの下の物（参照）
   getSel(s) / setSel(r, ref)    いま選んでいる物
   same(a, b)                    参照が同じか
   dirty(s)                      動かした後の後始末
*/
const LX_AD = {};
const lxSameId = (a, b) => a != null && b != null && a === b;
/* s.objs に {id, x, y} が並ぶラボ用のひな形 */
function lxObjAdapter(o) {
  const get = (s, id) => s.objs.find(q => q.id === id) || null;
  return Object.assign({
    items: s => s.objs.map(q => q.id),
    anchor: (s, id) => { const q = get(s, id); return q ? [q.x, q.y] : null; },
    getPos: (s, id) => { const q = get(s, id); return q ? { x: q.x, y: q.y, x0: q.x0, y0: q.y0 } : null; },
    setPos: (s, id, P, dx, dy) => { const q = get(s, id); if (!q || !P) return; q.x = P.x + dx; q.y = P.y + dy; if (P.x0 !== undefined) { q.x0 = P.x0 + dx; q.y0 = P.y0 + dy; } },
    copy: (s, ids) => ids.map(id => get(s, id)).filter(Boolean).map(q => { const c = JSON.parse(JSON.stringify(q, (k, v) => (k === 'id' || (k[0] === '_' && k !== '_') ? undefined : v))); return c; }),
    del: (r, ids) => { const s = r.s; s.objs = s.objs.filter(q => !ids.includes(q.id)); if (ids.includes(s.sel)) s.sel = null; },
    getSel: s => s.sel || null,
    setSel: (r, id) => { r.s.sel = id; },
    same: lxSameId,
    dirty: s => { s.dirty = true; },
  }, o);
}

/* 光 */
LX_AD.LABO = lxObjAdapter({
  toJSON: r => loJSON(r.s),
  load: (r, d) => { loPush(r); loFromJSON(r.s, d); loInspector(r); },
  push: r => loPush(r), refresh: r => loInspector(r),
  paste: (r, data, dx, dy) => data.map(c => loAdd(r.s, c.type, c.x + dx, c.y + dy, c.ang, Object.fromEntries(Object.entries(c).filter(([k]) => !['id', 'type', 'x', 'y', 'ang'].includes(k)))).id),
  hit: (r, w) => { const O = loHit(r.s, w, r.stage); return O ? O.id : null; },
});
/* 水面の波 */
LX_AD.LABW = lxObjAdapter({
  toJSON: r => lwJSON(r.s),
  load: (r, d) => { lwPush(r); lwFromJSON(r.s, d); r.reset(); lwInspector(r); },
  push: r => lwPush(r), refresh: r => { lwInspector(r); r.refreshSeries(); },
  paste: (r, data, dx, dy) => data.map(c => lwAdd(r.s, c.type, (c.x0 ?? c.x) + dx, (c.y0 ?? c.y) + dy, c.ang, Object.fromEntries(Object.entries(c).filter(([k]) => !['id', 'type', 'x', 'y', 'x0', 'y0', 'ang'].includes(k)))).id),
  hit: (r, w) => { const O = lwHit(r.s, w, r.stage); return O ? O.id : null; },
});
/* 流体 */
LX_AD.LABF = lxObjAdapter({
  toJSON: r => lfJSON(r.s),
  load: (r, d) => { lfPush(r); lfFromJSON(r.s, d); r.reset(); lfInspector(r); },
  push: r => lfPush(r), refresh: r => { lfInspector(r); r.refreshSeries(); },
  anchor: (s, id) => { const q = s.objs.find(o => o.id === id); return q ? [q.x, q.type === 'nozzle' ? LF_H / 2 : q.y] : null; },
  paste: (r, data, dx, dy) => data.map(c => { const O = lfAdd(r.s, c.type, c.x + dx, c.y + dy, c.ang, Object.fromEntries(Object.entries(c).filter(([k]) => !['id', 'type', 'x', 'y', 'ang', 'Fx', 'Fy'].includes(k)))); if (O.type === 'rotor') { O.w = 0; O.th = c.th || 0; } return O.id; }),
  hit: (r, w) => { const O = lfHit(r.s, w, r.stage); return O ? O.id : null; },
});
/* 放射線 */
LX_AD.LABR = lxObjAdapter({
  toJSON: r => lrToJSON(r.s),
  load: (r, d) => { kitPush(r); lrFromJSON(r.s, d); r.reset(); lrInspector(r); },
  push: r => kitPush(r), refresh: r => lrInspector(r),
  copy: (s, ids) => ids.map(id => s.objs.find(o => o.id === id)).filter(Boolean).map(o => { const c = Object.assign({}, o); for (const k of ['id', 'N', 't0', 'times']) delete c[k]; return JSON.parse(JSON.stringify(c)); }),
  paste: (r, data, dx, dy) => data.map(c => { const o = lrObj(r.s, Object.assign({}, c, { x: c.x + dx, y: c.y + dy })); if (o.type === 'gm') lrGmReset(o, r.s.t); return o.id; }),
  hit: (r, w) => { const O = lrHit(r.s, w, r.stage); return O ? O.id : null; },
  dirty: () => {},
});
/* 気体（仕切り・温度を保つ板は両はしを、温度計は中心を動かす。ピストンは対象外） */
LX_AD.LABG = lxObjAdapter({
  toJSON: r => lgToJSON(r.s),
  load: (r, d) => { kitPush(r); lgFromJSON(r.s, d); r.reset(); lgInspector(r); },
  push: r => kitPush(r), refresh: r => lgInspector(r),
  items: s => s.objs.filter(o => o.type !== 'piston').map(o => o.id),
  anchor: (s, id) => { const o = lgGet(s, id); if (!o || o.type === 'piston') return null; return o.type === 'probe' ? [o.x, o.y] : [o.x1, o.y1]; },
  getPos: (s, id) => { const o = lgGet(s, id); if (!o || o.type === 'piston') return null; return o.type === 'probe' ? { x: o.x, y: o.y } : { x1: o.x1, y1: o.y1, x2: o.x2, y2: o.y2 }; },
  setPos: (s, id, P, dx, dy) => { const o = lgGet(s, id); if (!o || !P) return; if (o.type === 'probe') { o.x = clamp(P.x + dx, 0, LG_W); o.y = clamp(P.y + dy, 0, LG_H); } else { o.x1 = P.x1 + dx; o.y1 = P.y1 + dy; o.x2 = P.x2 + dx; o.y2 = P.y2 + dy; } },
  copy: (s, ids) => ids.map(id => lgGet(s, id)).filter(o => o && o.type !== 'piston').map(o => { const c = Object.assign({}, o); for (const k of ['Jlo', 'Jhi', 'n', 'ec', 'Tm', 'age', 'id']) delete c[k]; return JSON.parse(JSON.stringify(c)); }),
  paste: (r, data, dx, dy) => data.map(c => { const o = Object.assign({}, c); if (o.type === 'probe') { o.x += dx; o.y += dy; } else { o.x1 += dx; o.y1 += dy; o.x2 += dx; o.y2 += dy; } return lgObj(r.s, o).id; }),
  hit: (r, w) => { const H = lgHit(r.s, w, r.stage); return H && H.o && H.o.type !== 'piston' ? H.o.id : null; },
  dirty: () => {},
});
/* 天体（位置だけ動かす。速度はそのまま） */
LX_AD.LABS = {
  toJSON: r => lsToJSON(r.s),
  load: (r, d) => { kitPush(r); lsFromJSON(r.s, d, r); r.reset(); lsInspector(r); },
  push: r => kitPush(r), refresh: r => { lsEdited(r); lsInspector(r); },
  items: s => s.bodies.map(b => b.id),
  anchor: (s, id) => { const b = s.bodies.find(q => q.id === id); return b ? [b.x, b.y] : null; },
  getPos: (s, id) => { const b = s.bodies.find(q => q.id === id); return b ? { x: b.x, y: b.y } : null; },
  setPos: (s, id, P, dx, dy) => { const b = s.bodies.find(q => q.id === id); if (b && P) { b.x = P.x + dx; b.y = P.y + dy; b.tr = []; } },
  copy: (s, ids) => ids.map(id => s.bodies.find(b => b.id === id)).filter(Boolean).map(b => ({ kind: b.kind, name: b.name, m: b.m, R: b.R, col: b.col, x: b.x, y: b.y, vx: b.vx, vy: b.vy, fixed: !!b.fixed, spin: !!b.spin })),
  paste: (r, data, dx, dy) => data.map(c => lsAdd(r.s, c.kind, Object.assign({}, c, { x: c.x + dx, y: c.y + dy, name: undefined })).id),
  del: (r, ids) => { const s = r.s; s.bodies = s.bodies.filter(b => !ids.includes(b.id)); s.marks = (s.marks || []).filter(m => !ids.includes(m.on)); if (ids.includes(s.sel)) s.sel = null; },
  hit: (r, w) => { const H = lsHit(r.s, r.p, w, r.stage); return H && H.b ? H.b.id : null; },
  getSel: s => s.sel || null, setSel: (r, id) => { r.s.sel = id; }, same: lxSameId,
  dirty: s => { s.accOK = false; s.kep = null; s.lap = null; s.pred = null; if (typeof lsSnap === 'function') lsSnap(s); },
};
/* 格子点 "i,j" が線分 a–b の上（両はしをのぞく）にあるか */
function lxOnSeg(key, a, b) { const [i, j] = key.split(',').map(Number), cr = (b[0] - a[0]) * (j - a[1]) - (b[1] - a[1]) * (i - a[0]); if (cr !== 0) return false;
  const t = ((i - a[0]) * (b[0] - a[0]) + (j - a[1]) * (b[1] - a[1])), L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2; return t > 0 && t < L2; }
/* 電気回路（座標は格子の番号。いつも格子に合わせる） */
const LX_LC_KEYS = ['a', 'b', 'c', 'e'];
LX_AD.LABC = {
  grid: 1, forceSnap: true,
  toW: (r, w) => { const L = r.s.lay; return L ? { x: (w.px - L.ox) / L.cs, y: (w.py - L.oy) / L.cs } : { x: 0, y: 0 }; },
  toPx: (r, x, y) => { const L = r.s.lay; return L ? [L.X(x), L.Y(y)] : [0, 0]; },
  toJSON: r => lcToJSON(r.s),
  load: (r, d) => { lcPush(r); lcFromJSON(r.s, d); r.setParamValue('board', lcBoardKey(r.s)); r.reset(); lcInspector(r); },
  push: r => lcPush(r), refresh: r => { r.refreshSeries(); lcInspector(r); },
  items: s => s.parts.map(P => P.id),
  anchor: (s, id) => { const P = lcGet(s, id); if (!P) return null; return P.b ? [(P.a[0] + P.b[0]) / 2, (P.a[1] + P.b[1]) / 2] : [P.a[0], P.a[1]]; },
  getPos: (s, id) => { const P = lcGet(s, id); if (!P) return null; const o = {}; for (const k of LX_LC_KEYS) if (Array.isArray(P[k]) && P[k].length === 2) o[k] = P[k].slice(); return o; },
  setPos: (s, id, O, dx, dy) => {
    const P = lcGet(s, id); if (!P || !O) return;
    const NX = lcNX(s), NY = lcNY(s); dx = Math.round(dx); dy = Math.round(dy);
    for (const k of Object.keys(O)) P[k] = [clamp(O[k][0] + dx, 0, NX), clamp(O[k][1] + dy, 0, NY)];
    s.topo = null;
  },
  copy: (s, ids) => ids.map(id => lcGet(s, id)).filter(Boolean).map(P => { const o = {}; for (const [k, v] of Object.entries(P)) if (k !== 'st' && k !== 'pressed' && k !== 'id') o[k] = v;
    /* 導線の上にある「交差（つながない）」の点も、いっしょに写す */
    if (P.b) o._cross = (s.cross || []).filter(key => lxOnSeg(key, P.a, P.b));
    return JSON.parse(JSON.stringify(o)); }),
  paste: (r, data, dx, dy) => {
    const s = r.s, NX = lcNX(s), NY = lcNY(s); dx = Math.round(dx); dy = Math.round(dy);
    return data.map(c => {
      const P = Object.assign({}, JSON.parse(JSON.stringify(c)), { id: 'p' + (s.nid++) });
      for (const k of LX_LC_KEYS) if (Array.isArray(P[k]) && P[k].length === 2) P[k] = [clamp(P[k][0] + dx, 0, NX), clamp(P[k][1] + dy, 0, NY)];
      if (P._cross) { if (!s.cross) s.cross = []; for (const key of P._cross) { const [i, j] = key.split(',').map(Number), k2 = lcKey(clamp(i + dx, 0, NX), clamp(j + dy, 0, NY)); if (!s.cross.includes(k2)) s.cross.push(k2); } delete P._cross; }
      lcResetPart(P); s.parts.push(P); s.topo = null; return P.id;
    });
  },
  del: (r, ids) => { const s = r.s; s.parts = s.parts.filter(P => !ids.includes(P.id)); s.topo = null; if (ids.includes(s.sel)) s.sel = null; },
  hit: (r, w) => { const P = lcHit(r.s, w); return P ? P.id : null; },
  getSel: s => s.sel || null, setSel: (r, id) => { r.s.sel = id; }, same: lxSameId,
  dirty: s => { s.topo = null; },
};
/* 運動と力（参照は {kind, id}） */
const LX_LAB_LISTS = { body: 'bodies', anchor: 'anchors', pulley: 'pulleys', seg: 'segs', curve: 'curves', rail: 'rails', tank: 'tanks', faucet: 'faucets', zone: 'zones', gate: 'gates' };
LX_AD.LAB = {
  toJSON: r => labToJSON(r.s, r.p),
  load: (r, d) => { labPush(r); labApplyJSON(r, d); },
  push: r => labPush(r), refresh: r => { labInspector(r); r.refreshSeries(); },
  /* 自動でできた固定点（何もない所につないだ糸・ばね・棒の先）も含める。含めないと、振り子などをまとめて選んだときに取り残される */
  items: s => { const out = []; for (const [kind, key] of Object.entries(LX_LAB_LISTS)) for (const o of s[key] || []) out.push({ kind, id: o.id }); return out; },
  anchor: (s, ref) => {
    const o = labGet(s, ref); if (!o) return null;
    if (ref.kind === 'seg') return [(o.x1 + o.x2) / 2, (o.y1 + o.y2) / 2];
    if (ref.kind === 'curve') { const P = o.pts; let x = 0, y = 0; for (const q of P) { x += q[0]; y += q[1]; } return [x / P.length, y / P.length]; }
    if (ref.kind === 'tank') return [o.x + o.w / 2, o.y];
    return [o.x, o.y];
  },
  getPos: (s, ref) => {
    const o = labGet(s, ref); if (!o) return null;
    if (ref.kind === 'seg') return { x1: o.x1, y1: o.y1, x2: o.x2, y2: o.y2 };
    if (ref.kind === 'curve') return { pts: o.pts.map(q => [q[0], q[1]]) };
    if (ref.kind === 'body') return { x: o.x, y: o.y, x0: o.x0, y0: o.y0 };
    return { x: o.x, y: o.y };
  },
  setPos: (s, ref, P, dx, dy) => {
    const o = labGet(s, ref); if (!o || !P) return;
    if (ref.kind === 'seg') { o.x1 = P.x1 + dx; o.y1 = P.y1 + dy; o.x2 = P.x2 + dx; o.y2 = P.y2 + dy; }
    else if (ref.kind === 'curve') o.pts = P.pts.map(q => [q[0] + dx, q[1] + dy]);
    else { o.x = P.x + dx; o.y = P.y + dy; if (ref.kind === 'body') { o.x0 = P.x0 + dx; o.y0 = P.y0 + dy; o.trail = []; o.sb = []; } }
  },
  copy: (s, refs) => {
    /* 書き出し形式（labToJSON）の中から、選んだ物だけを取り出す。糸・ばね・棒は両はしとも選んだときだけ */
    const W = labToJSON(s, { g: 9.8 }).world, has = (kind, id) => refs.some(q => q.kind === kind && q.id === id);
    const pick = (kind, key, jkey) => (s[key] || []).map((o, i) => (has(kind, o.id) ? Object.assign({ id: o.id }, W[jkey || key][i]) : null)).filter(Boolean);
    const out = { anchors: pick('anchor', 'anchors'), pulleys: pick('pulley', 'pulleys'), bodies: pick('body', 'bodies'), segs: pick('seg', 'segs'), curves: pick('curve', 'curves'), rails: pick('rail', 'rails'), tanks: pick('tank', 'tanks'), faucets: pick('faucet', 'faucets'), zones: pick('zone', 'zones'), gates: pick('gate', 'gates') };
    const ids = new Set([...out.anchors, ...out.pulleys, ...out.bodies].map(o => o.id));
    out.links = W.links.filter(l => ids.has(l.a) && ids.has(l.b) && (!l.via || l.via.every(v => ids.has(v))));
    return out;
  },
  paste: (r, data, dx, dy) => {
    const s = r.s, d = JSON.parse(JSON.stringify(data));
    const sh = o => { if (o.x !== undefined) { o.x += dx; o.y += dy; } if (o.x0 !== undefined) { o.x0 += dx; o.y0 += dy; } };
    for (const k of ['anchors', 'pulleys', 'bodies', 'rails', 'tanks', 'faucets', 'zones', 'gates']) (d[k] || []).forEach(sh);
    for (const g of d.segs || []) { g.x1 += dx; g.y1 += dy; g.x2 += dx; g.y2 += dy; }
    for (const c of d.curves || []) c.pts = c.pts.map(q => [q[0] + dx, q[1] + dy]);
    const before = new Set(LX_AD.LAB.items(s).map(q => q.kind + ':' + q.id));
    labFill(s, d); s._fDirty = true;
    return LX_AD.LAB.items(s).filter(q => !before.has(q.kind + ':' + q.id));
  },
  del: (r, refs) => {
    const s = r.s;
    for (const ref of refs) {
      const key = LX_LAB_LISTS[ref.kind]; if (!key) continue;
      s[key] = s[key].filter(o => o.id !== ref.id);
      if (ref.kind === 'body' || ref.kind === 'anchor' || ref.kind === 'pulley') s.links = s.links.filter(l => !labSame(l.a, ref) && !labSame(l.b, ref) && !(l.via || []).some(v => labSame(v, ref)));
    }
    if (s.sel && refs.some(q => labSame(q, s.sel))) s.sel = null;
    s._fDirty = true;
  },
  hit: (r, w) => { const H = labHit(r.s, r.p, w, r); return H && LX_LAB_LISTS[H.kind] ? { kind: H.kind, id: H.id } : null; },
  getSel: s => (s.sel && LX_LAB_LISTS[s.sel.kind] ? { kind: s.sel.kind, id: s.sel.id } : null),
  setSel: (r, ref) => { r.s.sel = ref ? { kind: ref.kind, id: ref.id } : null; },
  same: (a, b) => labSame(a, b),
  dirty: s => { s._fDirty = true; },
  noSnapKinds: ['curve'],
};

/* ---------- 共有コード ---------- */
const LX_CODE_HEAD = 'PL1';
function lxB64(bytes) { let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function lxUnB64(str) { const b = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
async function lxPipe(bytes, stream) { const out = new Response(new Blob([bytes]).stream().pipeThrough(stream)); return new Uint8Array(await out.arrayBuffer()); }
async function lxEncode(sim, obj) {
  const raw = new TextEncoder().encode(JSON.stringify(obj));
  if (typeof CompressionStream === 'function') { try { return `${LX_CODE_HEAD}.${sim}.z.${lxB64(await lxPipe(raw, new CompressionStream('deflate-raw')))}`; } catch (e) { /* 下へ */ } }
  return `${LX_CODE_HEAD}.${sim}.j.${lxB64(raw)}`;
}
async function lxDecode(code) {
  const m = /PL1\.([A-Z][A-Z0-9]*)\.([zj])\.([A-Za-z0-9_-]+)/.exec(String(code).replace(/\s+/g, ''));
  if (!m) throw new Error('code');
  let bytes = lxUnB64(m[3]);
  if (m[2] === 'z') bytes = await lxPipe(bytes, new DecompressionStream('deflate-raw'));
  return { sim: m[1], data: JSON.parse(new TextDecoder().decode(bytes)) };
}
function lxParams(r) { const o = {}; for (const q of r.def.params || []) if (r.p[q.key] !== undefined) o[q.key] = r.p[q.key]; return o; }
function lxApply(r, data) {
  const ad = LX_AD[r.def.id]; if (!ad) return;
  if (data.p) { for (const q of r.def.params || []) if (data.p[q.key] !== undefined && typeof data.p[q.key] === typeof q.value) r.p[q.key] = data.p[q.key]; }
  ad.load(r, data.d || {});
  if (typeof data.note === 'string') { r.s.noteRaw = data.note.slice(0, 4000); r.s.note = lxEsc(r.s.noteRaw); r.s.sel = null; if ('selBig' in r.s) r.s.selBig = null; }
  if (data.gy && r.graphCfg) { r.graphCfg.y = data.gy; if (r.graph && r.graph.mode === 'live') r.graph.yKey = data.gy; }
  r._tc = Object.assign({}, TC0, data.tc || {}); r._tcOpen = false;
  r.buildPanel(); if (ad.refresh) ad.refresh(r);
  tcApply(r);
  lxTLClear(r);
  if (data.note && r.setPlaying) r.setPlaying(false);
  lxNoteCard(r, typeof data.note === 'string' && data.note.trim() ? r.s.note : '');   /* 説明つきのコードは、止めた状態で開く（先に読めるように） */
}
const lxEsc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])).replace(/\n/g, '<br>');
/* 共有コードの説明（問題文）を、実験台の上にカードで出す */
function lxNoteCard(r, html) {
  const sim = r.root; if (!sim || !sim.parentElement) return;
  const old = sim.parentElement.querySelector(':scope > .lx-card'); if (old) old.remove();
  if (!html) return;
  const x = h('button', { type: 'button', class: 'btn small quiet', text: '閉じる' });
  const card = h('details', { class: 'lx-card', open: '' }, h('summary', { text: 'この実験台について（共有コードの説明）' }), h('div', { class: 'lx-card-body', html }), h('div', { class: 'actions' }, x));
  x.onclick = () => card.remove();
  sim.parentElement.insertBefore(card, sim);
}
let LX_PENDING = null;   // ほかのラボのコードを開くとき、ページを切りかえてから読み込む
/* 共有コードを開くリンク。Web に置いた物理実験帳で開いているときはそのアドレス、ファイルやアーティファクトで開いているときは公開ページのアドレスを使う */
const LX_HOME = 'https://tsutsu1717.github.io/physics-lab/';
function lxLink(code, hash) { const own = /^https?:$/.test(location.protocol) && !/claude/i.test(location.hostname); return `${own ? location.origin + location.pathname : LX_HOME}#${hash}?c=${code}`; }
function lxCopyText(txt, msg, okText) {
  const fall = () => { msg.textContent = 'コピーできなかったので、下の欄の文字を選んでコピーしてください。'; };
  try { navigator.clipboard.writeText(txt).then(() => { msg.textContent = okText; }, fall); } catch (e) { fall(); }
}
/* ===== 授業用の設定（先生用）：全部のラボで共通。共有コードに入れて配る =====
   vals  'all' すべての値を見せる／'meas' 測る道具で測れる値（位置・時刻・光電門）だけ見せる（矢印などの数値も隠す）
   graph グラフと記録表を使うか
   lock  部品を動かしたり条件を変えたりできないようにする（選ぶ・再生・はじめから・ものさし・分度器・光電門は使える）
   code  合言葉。決めておくと、コードを開いた人は合言葉を入れるまで、この設定を変えられない */
let TC_NONUM = false;
const TC0 = { vals: 'all', graph: true, lock: false, code: '' };
function tcOf(r) { return (r && r._tc) || TC0; }
/* 合言葉は、全角・半角やひらがな・カタカナのちがい、前後の空白を気にせず比べる（日本語入力でも、パスワード欄でなく普通の欄で入れる） */
function tcNorm(s) { return String(s || '').normalize('NFKC').trim().replace(/\s+/g, ' ').replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60)).toLowerCase(); }
function tcMeasCol(c) { return /^(t|x|y|z|gdt|gt)$/.test(c.key) || c.unit === 'm' || c.unit === 's' || /光電門/.test(c.label || ''); }
function tcMark(r) {
  if (!r.root) return;
  const scope = r.root.parentElement || r.root;
  for (const sec of scope.querySelectorAll('section')) {
    const h2 = sec.querySelector(':scope > h2, :scope > .dock-head h2'), name = h2 ? h2.textContent.trim() : '';
    const free = sec.dataset.tcfree === '1' || sec.classList.contains('graph-sec') || sec.classList.contains('table-sec') || /^(表示|保存と共有|測定値|グラフ|記録表)/.test(name);
    if (free) sec.removeAttribute('data-tclock'); else sec.setAttribute('data-tclock', '');
  }
}
function tcApply(r) {
  const T = tcOf(r); TC_NONUM = T.vals === 'meas';
  if (r.root) r.root.classList.toggle('tc-lock', !!T.lock);
  const scope = r.root && (r.root.parentElement || r.root);
  if (scope) scope.classList.toggle('tc-lock', !!T.lock);
  if (T.lock && r.s && r.s.tool && r.s.tool !== 'select' && !(r.def.id === 'LAB' && r.s.tool === 'gate')) lxToolSelect(r);
  if (r.graph && r.graph.el) { r.graph.el.hidden = !T.graph; r.graph.refreshOptions(true); }
  if (r.table && r.table.el) { r.table.el.hidden = !T.graph; r.table.render(); }
  r._readSig = null; r._readRows = null;
  tcMark(r);
}
function tcPanel(r) {
  const T = r._tc || (r._tc = Object.assign({}, TC0));
  const det = h('details', { class: 'tc-box' }, h('summary', { text: '授業用の設定（先生用）' }));
  const body = h('div', { class: 'tc-body' }); det.append(body);
  const draw = () => {
    body.innerHTML = '';
    if (T.code && !r._tcOpen) {
      const inp = h('input', { type: 'text', class: 'tc-code', 'aria-label': '合言葉', placeholder: '合言葉', autocomplete: 'off', spellcheck: 'false' }), msg = h('p', { class: 'note' });
      const b = h('button', { type: 'button', class: 'btn small', text: '設定を変える' });
      b.onclick = () => { if (tcNorm(inp.value) === tcNorm(T.code)) { r._tcOpen = true; draw(); } else msg.textContent = '合言葉がちがいます。'; };
      body.append(h('p', { class: 'note', text: 'この実験台は先生が設定しています。変えるには合言葉を入れてください。' }), h('div', { class: 'actions' }, inp, b), msg);
      return;
    }
    body.append(makeSeg({ key: uid('tcv'), label: '数値の見せ方', options: [{ label: 'すべて見せる', value: 'all' }, { label: '測る道具の値だけ', value: 'meas' }] }, T.vals, v => { T.vals = v; tcApply(r); }));
    body.append(makeCheck({ key: uid('tcg'), label: 'グラフと記録表を使う' }, T.graph, v => { T.graph = v; tcApply(r); }));
    body.append(makeCheck({ key: uid('tcl'), label: '部品を動かしたり、条件を変えたりできないようにする' }, T.lock, v => { T.lock = v; tcApply(r); }));
    const code = h('input', { type: 'text', class: 'tc-code', 'aria-label': '合言葉', placeholder: '空なら、だれでも変えられる', value: T.code || '' });
    code.oninput = () => { T.code = tcNorm(code.value).slice(0, 40); };
    body.append(h('label', { class: 'tc-row' }, h('span', { text: '合言葉' }), code));
    body.append(h('p', { class: 'note', html: '「測る道具の値だけ」にすると、測定値の欄・グラフ・記録表には位置・時刻・光電門の値だけが出て、矢印の数値も隠れます。生徒はものさし・分度器・光電門で測って計算します。<br>この設定は「共有コードをコピー」で作るコードに入ります。合言葉を決めておくと、コードを開いた人は合言葉を入れるまで、この設定を変えられません。' }));
  };
  draw();
  if (T.vals !== 'all' || !T.graph || T.lock) det.open = !(T.code && !r._tcOpen);
  return det;
}
function lxSharePanel(r, panel) {
  const sec = [...panel.querySelectorAll('section')].find(x => { const h2 = x.querySelector('h2'); return h2 && h2.textContent.trim() === '保存と共有'; });
  const box = h('div', { class: 'lx-share' });
  const ta = h('textarea', { class: 'lab-io lx-code', 'aria-label': '共有コード', spellcheck: 'false', placeholder: '共有コード（PL1.〜）をここに貼りつけて「コードから開く」' });
  const msg = h('p', { class: 'note' });
  const noteTa = h('textarea', { class: 'lab-io lx-note', 'aria-label': '実験台の説明（問題文など）', spellcheck: 'false', placeholder: '説明や問題文を書くと、共有コードにいっしょに入ります（開いた人には「選んだ部品」の欄に表示されます）' });
  noteTa.value = r.s ? (r.s.noteRaw != null && lxEsc(r.s.noteRaw) === r.s.note ? r.s.noteRaw : String(r.s.note || '').replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '')) : '';
  const bCopy = h('button', { type: 'button', class: 'btn small primary', text: '共有コードをコピー' });
  const bLink = h('button', { type: 'button', class: 'btn small', text: 'リンクをコピー', title: '押すだけでこの実験台が開くリンクを作ります' });
  const make = async () => {
    const ad = LX_AD[r.def.id];
    const note = noteTa.value.trim();
    r.s.noteRaw = note; r.s.note = lxEsc(note);
    const T = tcOf(r), tc = (T.vals !== 'all' || !T.graph || T.lock || T.code) ? { vals: T.vals, graph: T.graph, lock: T.lock, code: T.code || undefined } : undefined;
    const code = await lxEncode(r.def.id, { d: ad.toJSON(r), p: lxParams(r), note: note || undefined, gy: r.graphCfg && r.graphCfg.y ? r.graphCfg.y : undefined, tc });
    return code;
  };
  bCopy.onclick = async () => {
    const code = ta.value = await make();
    lxCopyText(code, msg, `共有コードをコピーしました（${code.length} 文字）。チャットやプリントに貼りつけて配れます。受け取った人は、ラボの「コードから開く」に貼りつけます。`);
  };
  bLink.onclick = async () => {
    const mode = LAB_MODES.find(m => m.sim === r.def.id), url = ta.value = lxLink(await make(), mode ? mode.hash : 'lab');
    lxCopyText(url, msg, 'リンクをコピーしました。受け取った人は、リンクを押すだけでこの実験台が開きます。');
  };
  const bOpen = h('button', { type: 'button', class: 'btn small', text: 'コードから開く' });
  bOpen.onclick = async () => {
    let got; try { got = await lxDecode(ta.value); } catch (e) { msg.textContent = 'コードを読めませんでした。「PL1.」から最後まで、そのまま貼りつけてください。'; return; }
    if (got.sim === 'LAB3') { LX_PENDING = got; location.hash = '#lab-3d'; return; }
    if (got.sim !== r.def.id) {
      const mode = LAB_MODES.find(m => m.sim === got.sim);
      if (!mode) { msg.textContent = 'このコードのラボが見つかりませんでした。'; return; }
      LX_PENDING = got; location.hash = '#' + mode.hash; return;
    }
    lxApply(r, got.data); kitToast(r.s, '共有コードの実験台を開きました');
    msg.textContent = '開きました。「元に戻す」で前の実験台にもどせます。';
  };
  box.append(h('p', { class: 'note', html: '<b>共有コード</b>：実験台の配置と設定（と下の説明）を、みじかい文字列にします。' }), noteTa, h('div', { class: 'actions' }, bCopy, bLink, bOpen), ta, msg);
  box.append(tcPanel(r));
  if (sec) sec.insertBefore(box, sec.querySelector('h2').nextSibling);
  else panel.append(h('section', {}, h('h2', { text: '保存と共有' }), box));
}

/* ---------- 巻き戻し ---------- */
const LX_SKIP = new Set(['hist', 'toast', 'drag', 'pend', 'pendVia', 'tool', 'sel', 'hover', 'hoverPt', 'selBig', 'hoverBig', '_histTag', '_histAt', '_live']);
function lxClone(v, memo) {
  if (v === null || typeof v !== 'object') return v;
  const m = memo.get(v); if (m !== undefined) return m;
  let out;
  if (Array.isArray(v)) { out = new Array(v.length); memo.set(v, out); for (let i = 0; i < v.length; i++) out[i] = lxClone(v[i], memo); return out; }
  if (ArrayBuffer.isView(v)) { out = typeof v.slice === 'function' ? v.slice() : v; memo.set(v, out); return out; }
  if (v instanceof Map) { out = new Map(); memo.set(v, out); for (const [k, x] of v) out.set(k, lxClone(x, memo)); return out; }
  if (v instanceof Set) { out = new Set(); memo.set(v, out); for (const x of v) out.add(lxClone(x, memo)); return out; }
  const pr = Object.getPrototypeOf(v);
  if (pr !== Object.prototype && pr !== null) return v;          // キャンバスなどはそのまま使う
  out = {}; memo.set(v, out);
  for (const k of Object.keys(v)) out[k] = lxClone(v[k], memo);
  return out;
}
function lxSize(v, seen) {
  if (v === null || typeof v !== 'object') return typeof v === 'string' ? 2 * v.length : 8;
  if (seen.has(v)) return 0; seen.add(v);
  if (ArrayBuffer.isView(v)) return v.byteLength;
  if (Array.isArray(v)) { let n = 16; for (const x of v) n += lxSize(x, seen); return n; }
  const pr = Object.getPrototypeOf(v);
  if (pr !== Object.prototype && pr !== null && !(v instanceof Map) && !(v instanceof Set)) return 0;
  let n = 32; for (const k of Object.keys(v)) n += 16 + lxSize(v[k], seen); return n;
}
function lxSnap(s) { const top = {}; for (const k of Object.keys(s)) if (!LX_SKIP.has(k)) top[k] = s[k]; return lxClone(top, new Map()); }
function lxTLClear(r) {
  const T = r._lxTL; if (!T) return;
  T.snaps = []; T.cur = -1; T.dt = T.dt0; T.last = -Infinity; T.sig = lxHistSig(r.s); lxTLUI(r);
}
const lxHistSig = s => (s && s.hist ? s.hist.length + ':' + (s.hist.length ? s.hist[s.hist.length - 1].length : 0) : '');
function lxTLRecord(r, force) {
  const T = r._lxTL, s = r.s; if (!T || !s) return;
  if (T.cur >= 0) { T.snaps.length = T.cur + 1; T.cur = -1; }       // 前にもどしてから再生したら、その先は捨てる
  if (!force && s.t - T.last < T.dt * 0.999) return;
  T.last = s.t;
  const snap = lxSnap(s);
  if (!T.size || T.snaps.length % 25 === 0) T.size = Math.max(1, lxSize(snap, new Set()));
  T.snaps.push({ t: s.t, data: snap });
  const maxN = clamp(Math.floor(60e6 / T.size), 24, 400);
  if (T.snaps.length > maxN) { T.snaps = T.snaps.filter((_, i) => i % 2 === 0 || i === T.snaps.length - 1); T.dt *= 2; }
}
function lxTLRestore(r, i) {
  const T = r._lxTL, s = r.s; const sn = T.snaps[i]; if (!sn) return;
  const data = lxClone(sn.data, new Map());
  for (const k of Object.keys(s)) if (!LX_SKIP.has(k)) delete s[k];
  Object.assign(s, data);
  T.cur = i; T.last = sn.t;
  /* グラフの記録も、その時刻までにもどす */
  if (r.buf && r.buf[0]) { let n = r.buf[0].length; while (n > 0 && r.buf[0][n - 1] > sn.t + 1e-9) n--; for (const b of r.buf) b.length = n; r._lastSample = n ? r.buf[0][n - 1] : -Infinity; }
  const ad = LX_AD[r.def.id];
  if (ad && ad.getSel && ad.items) { const sel = ad.getSel(s); if (sel && !ad.items(s).some(q => ad.same(q, sel))) ad.setSel(r, null); }
  if (ad && ad.refresh) try { ad.refresh(r); } catch (e) { /* noop */ }
  r.updateReadouts();
}
function lxTLUI(r) {
  const T = r._lxTL; if (!T || !T.range) return;
  const n = T.snaps.length;
  T.range.max = String(Math.max(0, n - 1));
  T.range.disabled = n < 2;
  T.range.value = String(T.cur >= 0 ? T.cur : Math.max(0, n - 1));
  const sn = T.snaps[T.cur >= 0 ? T.cur : n - 1];
  /* 単位が「年」「時間」など日本語のときは、あとの助詞との間をあけない */
  const tu = /^[\x00-\x7f]+$/.test(r.timeUnit || '') ? r.timeUnit + ' ' : r.timeUnit;
  T.lab.textContent = n < 2 ? '再生すると、ここで前の時刻にもどせます' : (T.cur >= 0 ? `${fmtFix(sn.t, r.def.clockDigits ?? 2)} ${tu}にもどしています（再生すると、ここから続きます）` : `${fmtFix(T.snaps[0].t, r.def.clockDigits ?? 2)} 〜 ${fmtFix(sn.t, r.def.clockDigits ?? 2)} ${tu}をさかのぼれます`);
}
function lxTLMount(r) {
  const T = r._lxTL = { snaps: [], cur: -1, dt0: Math.max(r.stepDt(), r.timeScale() / 12), last: -Infinity, sig: '' };
  T.dt = T.dt0; T.sig = lxHistSig(r.s);
  T.range = h('input', { type: 'range', min: '0', max: '0', step: '1', value: '0', 'aria-label': '巻き戻し（前の時刻にもどす）' });
  T.lab = h('span', { class: 'lx-tl-t' });
  T.range.addEventListener('input', () => { if (r.playing) r.setPlaying(false); lxTLRestore(r, +T.range.value); lxTLUI(r); });
  const back = h('button', { type: 'button', class: 'btn small', title: '1 つ前の時刻へ', html: '◀' });
  back.onclick = () => { if (T.snaps.length < 2) return; if (r.playing) r.setPlaying(false); const i = (T.cur >= 0 ? T.cur : T.snaps.length - 1) - 1; if (i >= 0) { lxTLRestore(r, i); lxTLUI(r); } };
  const fwd = h('button', { type: 'button', class: 'btn small', title: '1 つ後の時刻へ', html: '▶' });
  fwd.onclick = () => { if (T.cur < 0) return; const i = T.cur + 1; if (i < T.snaps.length) { lxTLRestore(r, i); if (i === T.snaps.length - 1) T.cur = i; lxTLUI(r); } };
  T.el = h('div', { class: 'lx-tl' }, h('span', { class: 'lx-tl-h', html: '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M10 4a6 6 0 1 1-5.6 3.9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 4v4h4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>巻き戻し' }), back, T.range, fwd, T.lab);
  r.transport.append(T.el);
  lxTLUI(r);
}

/* ---------- まとめて編集（まとめて選ぶ・コピー・貼りつけ・方眼に合わせる） ---------- */
const LX_CLIP = {};
function lxGrid(r) { const ad = LX_AD[r.def.id]; return ad.grid || r.stage.gridMinor || 1; }
const lxSnapV = (v, g) => Math.round(v / g) * g;
function lxW(r, w) { const ad = LX_AD[r.def.id]; return ad.toW ? ad.toW(r, w) : { x: w.x, y: w.y }; }
function lxPx(r, x, y) { const ad = LX_AD[r.def.id]; return ad.toPx ? ad.toPx(r, x, y) : [r.stage.X(x), r.stage.Y(y)]; }
function lxSel(r) {
  /* まとめて選んだ物があればそれ、なければ右で選んでいる 1 つ */
  const E = r._lx, ad = LX_AD[r.def.id];
  if (E.msel.length) return E.msel.slice();
  const one = ad.getSel(r.s); return one ? [one] : [];
}
function lxPruneSel(r) { const E = r._lx, ad = LX_AD[r.def.id], all = ad.items(r.s); E.msel = E.msel.filter(q => all.some(x => ad.same(x, q))); }
function lxCopy(r, cut) {
  const ad = LX_AD[r.def.id], refs = lxSel(r);
  if (!refs.length) { kitToast(r.s, 'コピーする物を選んでください'); return; }
  LX_CLIP[r.def.id] = { data: ad.copy(r.s, refs), n: 0 };
  if (cut) { ad.push(r); ad.del(r, refs); r._lx.msel = []; ad.dirty(r.s); ad.refresh(r); kitToast(r.s, `${refs.length} 個を切り取りました`); }
  else kitToast(r.s, `${refs.length} 個をコピーしました（Ctrl+V で貼りつけ）`);
  lxEditUI(r);
}
function lxPaste(r) {
  const ad = LX_AD[r.def.id], C0 = LX_CLIP[r.def.id];
  if (!C0) { kitToast(r.s, '先に物を選んでコピーしてください'); return; }
  C0.n++;
  const g = lxGrid(r), off = (ad.grid ? 1 : g * 2) * C0.n;
  ad.push(r);
  const refs = ad.paste(r, C0.data, off, -off);
  ad.dirty(r.s);
  r._lx.msel = refs.length > 1 ? refs : [];
  if (refs.length) ad.setSel(r, refs[0]);
  ad.refresh(r); lxEditUI(r);
  kitToast(r.s, `${refs.length} 個を貼りつけました`);
}
function lxDelete(r) {
  const ad = LX_AD[r.def.id], refs = lxSel(r); if (!refs.length) return;
  ad.push(r); ad.del(r, refs); r._lx.msel = []; ad.dirty(r.s); ad.refresh(r); lxEditUI(r);
  kitToast(r.s, `${refs.length} 個を取り除きました。「元に戻す」で取り消せます`);
}
function lxNudge(r, dx, dy) {
  const ad = LX_AD[r.def.id], refs = lxSel(r); if (!refs.length) return false;
  const g = lxGrid(r);
  ad.push(r);
  for (const q of refs) ad.setPos(r.s, q, ad.getPos(r.s, q), dx * g, dy * g);
  ad.dirty(r.s); return true;
}
/* 方眼に合わせる：物の基準点を、いちばん近い格子点へ */
function lxSnapRefs(r, refs) {
  const ad = LX_AD[r.def.id], g = lxGrid(r); if (!refs.length) return;
  const a = ad.anchor(r.s, refs[0]); if (!a) return;
  const dx = lxSnapV(a[0], g) - a[0], dy = lxSnapV(a[1], g) - a[1];
  if (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9) return;
  for (const q of refs) ad.setPos(r.s, q, ad.getPos(r.s, q), dx, dy);
  ad.dirty(r.s);
}
function lxEditUI(r) {
  const E = r._lx; if (!E || !E.bar) return;
  const n = lxSel(r).length;
  E.bMode.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === E.mode)));
  E.bSnap.setAttribute('aria-pressed', String(E.snap));
  E.bCopy.disabled = !n; E.bDel.disabled = !n; E.bPaste.disabled = !LX_CLIP[r.def.id];
  E.info.textContent = E.mode === 'multi' ? (E.msel.length ? `${E.msel.length} 個を選んでいます（ドラッグでまとめて動かす）` : 'ドラッグで囲むと、まとめて選べます（Shift＋クリックで追加）') : '';
}
function lxEditBar(r) {
  const E = r._lx, ad = LX_AD[r.def.id];
  const pal = r.root.querySelector('.palette'); if (!pal) return;
  const mk = (mode, label, title) => { const b = h('button', { type: 'button', 'data-mode': mode, title, text: label }); b.onclick = () => { E.mode = mode; E.msel = []; if (mode === 'multi') lxToolSelect(r); lxEditUI(r); }; return b; };
  E.bMode = [mk('one', '1つずつ', '1 つずつ選んで動かします'), mk('multi', 'まとめて', 'ドラッグで囲んで、まとめて選びます')];
  E.bSnap = h('button', { type: 'button', class: 'btn small', 'aria-pressed': 'false', title: '置く・動かすとき、方眼のマス目に合わせます', text: ad.forceSnap ? '格子に合わせる（常に）' : '方眼に合わせる' });
  if (ad.forceSnap) E.bSnap.disabled = true;
  E.bSnap.onclick = () => { E.snap = !E.snap; lxEditUI(r); kitToast(r.s, E.snap ? '方眼に合わせます' : '方眼に合わせるのをやめました'); };
  E.bCopy = h('button', { type: 'button', class: 'btn small', title: 'Ctrl+C', text: 'コピー' }); E.bCopy.onclick = () => lxCopy(r);
  E.bPaste = h('button', { type: 'button', class: 'btn small', title: 'Ctrl+V', text: '貼りつけ' }); E.bPaste.onclick = () => lxPaste(r);
  E.bDel = h('button', { type: 'button', class: 'btn small quiet', title: 'Delete', text: '取り除く' }); E.bDel.onclick = () => lxDelete(r);
  E.info = h('p', { class: 'note lx-edit-info' });
  E.bar = h('div', { class: 'lx-edit' },
    h('h2', { text: '編集' }),
    h('div', { class: 'seg lx-mode', role: 'group', 'aria-label': '選び方' }, ...E.bMode),
    E.bSnap,
    h('div', { class: 'lx-edit-btns' }, E.bCopy, E.bPaste, E.bDel),
    E.info);
  pal.prepend(E.bar);
  lxEditUI(r);
}
/* まとめて選ぶときは、ラボの道具を「選ぶ・動かす」にしておく */
function lxToolSelect(r) {
  const s = r.s; if (!s || s.tool === 'select') return;
  const btn = r.root.querySelector('.palette .pal-item[data-tool="select"]'); if (btn) btn.click(); else s.tool = 'select';
}
function lxHook(r) {
  const E = r._lx, ad = LX_AD[r.def.id];
  const pxOf = q => { const a = ad.anchor(r.s, q); return a ? lxPx(r, a[0], a[1]) : null; };
  return {
    down(w, e) {
      /* 授業の設定で部品を変えられないとき：選ぶだけ（光電門は置いたり動かしたりできる） */
      if (tcOf(r).lock) {
        const ref = ad.hit(r, w);
        if (r.def.id === 'LAB' && (r.s.tool === 'gate' || (ref && ref.kind === 'gate'))) return false;
        ad.setSel(r, ref || null); ad.refresh(r); return true;
      }
      if (E.mode !== 'multi' || (r.s.tool && r.s.tool !== 'select')) { E.track = { sel: ad.getSel(r.s), n: ad.items(r.s).length }; return false; }
      const ref = ad.hit(r, w), W0 = lxW(r, w);
      if (ref) {
        if (e.shiftKey) { const i = E.msel.findIndex(q => ad.same(q, ref)); if (i >= 0) E.msel.splice(i, 1); else E.msel.push(ref); lxEditUI(r); return true; }
        if (!E.msel.some(q => ad.same(q, ref))) E.msel = [ref];
        ad.setSel(r, ref); ad.refresh(r);
        if (r.playing) r.setPlaying(false);
        E.drag = { kind: 'move', w0: W0, refs: E.msel.slice(), orig: E.msel.map(q => ad.getPos(r.s, q)), a0: ad.anchor(r.s, E.msel[0]), pushed: false };
      } else {
        if (!e.shiftKey) E.msel = [];
        E.drag = { kind: 'box', p0: [w.px, w.py], p1: [w.px, w.py], add: e.shiftKey ? E.msel.slice() : [] };
      }
      lxEditUI(r); return true;
    },
    move(w) {
      const D0 = E.drag; if (!D0) return;
      if (D0.kind === 'box') {
        D0.p1 = [w.px, w.py];
        const x0 = Math.min(D0.p0[0], D0.p1[0]), x1 = Math.max(D0.p0[0], D0.p1[0]), y0 = Math.min(D0.p0[1], D0.p1[1]), y1 = Math.max(D0.p0[1], D0.p1[1]);
        const inside = ad.items(r.s).filter(q => { const P = pxOf(q); return P && P[0] >= x0 && P[0] <= x1 && P[1] >= y0 && P[1] <= y1; });
        E.msel = D0.add.concat(inside.filter(q => !D0.add.some(x => ad.same(x, q))));
        lxEditUI(r); return;
      }
      const W1 = lxW(r, w); let dx = W1.x - D0.w0.x, dy = W1.y - D0.w0.y;
      if ((E.snap || ad.forceSnap) && D0.a0) { const g = lxGrid(r); dx = lxSnapV(D0.a0[0] + dx, g) - D0.a0[0]; dy = lxSnapV(D0.a0[1] + dy, g) - D0.a0[1]; }
      if (!D0.pushed && (Math.abs(dx) > 1e-9 || Math.abs(dy) > 1e-9)) { ad.push(r); D0.pushed = true; }
      D0.refs.forEach((q, i) => ad.setPos(r.s, q, D0.orig[i], dx, dy));
      ad.dirty(r.s);
    },
    up() { const D0 = E.drag; E.drag = null; if (D0 && D0.kind === 'move' && D0.pushed) ad.refresh(r); lxEditUI(r); },
    hover(w) {
      if (tcOf(r).lock) { const ref = ad.hit(r, w); return ref ? (ref.kind === 'gate' ? 'move' : 'pointer') : 'default'; }
      if (E.mode !== 'multi' || (r.s.tool && r.s.tool !== 'select')) return null;
      return ad.hit(r, w) ? 'move' : 'crosshair';
    },
    /* 1つずつのときの「方眼に合わせる」：ラボの操作で物が動いたら、基準点を格子に合わせる */
    afterDown() { if (E.mode === 'one') E.track = E.track || { sel: ad.getSel(r.s), n: ad.items(r.s).length }; },
    afterMove() {
      if (E.mode !== 'one' || !E.snap || r.playing) return;
      const ref = ad.getSel(r.s); if (!ref || (ad.noSnapKinds && ad.noSnapKinds.includes(ref.kind))) return;
      lxSnapRefs(r, [ref]);
    },
    afterUp() {
      const T0 = E.track; E.track = null;
      if (E.mode !== 'one' || !E.snap || !T0) return;
      const n = ad.items(r.s).length, ref = ad.getSel(r.s);
      if (n > T0.n && ref && !(ad.noSnapKinds && ad.noSnapKinds.includes(ref.kind))) lxSnapRefs(r, [ref]);   // 新しく置いた物
      lxEditUI(r);
    },
    draw(g) {
      const st = r.stage;
      lxPruneSel(r);
      /* 方眼に合わせるとき：ポインターの近くの格子点に小さな印 */
      g.save();
      g.strokeStyle = C('q-force'); g.lineWidth = 1.6; g.setLineDash([4, 3]);
      for (const q of E.msel) { const P = pxOf(q); if (!P) continue; g.beginPath(); g.arc(P[0], P[1], 13, 0, TAU); g.stroke(); }
      g.restore();
      /* 運動と力のラボ：2 個以上の物体を選んでいるときは、その重心と、重心を通る鉛直線を出す */
      if (r.def.id === 'LAB') {
        const bs = E.msel.filter(q => q.kind === 'body').map(q => labGet(r.s, q)).filter(b => b && !b.fixed);
        if (bs.length >= 2) {
          const M = bs.reduce((a, b) => a + b.m, 0), gx = bs.reduce((a, b) => a + b.m * b.x, 0) / M, gy = bs.reduce((a, b) => a + b.m * b.y, 0) / M;
          const X = st.X(gx), Y = st.Y(gy);
          D.line(g, X, Y, X, st.Y(0), rgba(C('q-pos'), 0.8), 1.4, [6, 4]);
          g.save(); g.fillStyle = C('sheet'); g.strokeStyle = C('ink'); g.lineWidth = 1.5; g.beginPath(); g.arc(X, Y, 7, 0, TAU); g.fill(); g.stroke();
          g.fillStyle = C('ink'); g.beginPath(); g.moveTo(X, Y); g.arc(X, Y, 7, -Math.PI / 2, 0); g.closePath(); g.fill(); g.beginPath(); g.moveTo(X, Y); g.arc(X, Y, 7, Math.PI / 2, Math.PI); g.closePath(); g.fill(); g.restore();
          D.text(g, `選んだ ${bs.length} 個の重心（x ＝ ${fmtFix(gx, 3)} m）`, X + 10, Y - 10, { size: 11, weight: 700, color: C('q-pos'), bg: rgba(C('sheet'), 0.85) });
        }
      }
      const D0 = E.drag;
      if (D0 && D0.kind === 'box') {
        const x0 = Math.min(D0.p0[0], D0.p1[0]), y0 = Math.min(D0.p0[1], D0.p1[1]);
        g.save(); g.fillStyle = rgba(C('q-force'), 0.08); g.strokeStyle = C('q-force'); g.setLineDash([5, 4]); g.lineWidth = 1.2;
        g.fillRect(x0, y0, Math.abs(D0.p1[0] - D0.p0[0]), Math.abs(D0.p1[1] - D0.p0[1])); g.strokeRect(x0, y0, Math.abs(D0.p1[0] - D0.p0[0]), Math.abs(D0.p1[1] - D0.p0[1])); g.restore();
      }
      if (E.mode === 'multi') D.text(g, 'まとめて選ぶモード', st.w - 10, st.h - 12, { size: 11, align: 'right', weight: 700, color: C('q-force'), bg: rgba(C('sheet'), 0.85) });
      /* 編集でラボの「元に戻す」が積まれたら、巻き戻しの記録は消す */
      const sig = lxHistSig(r.s); if (r._lxTL && sig !== r._lxTL.sig) lxTLClear(r);
      if (typeof lmDraw === 'function') lmDraw(r, g);
    },
    afterSteps() { lxTLRecord(r); if (r.def.id === 'LAB' && r.s.gates && r.s.gates.some(q => q._ui)) { for (const q of r.s.gates) q._ui = false; if (r.s.sel && r.s.sel.kind === 'gate') labInspector(r); } const T = r._lxTL; if (T && (!T._ui || performance.now() - T._ui > 250)) { T._ui = performance.now(); lxTLUI(r); } if (typeof lmCheck === 'function') lmCheck(r); },
    onReset() { lxTLClear(r); if (r._lxTL) lxTLRecord(r, true); if (typeof lmOnReset === 'function') lmOnReset(r); },
    panel(panel) { lxSharePanel(r, panel); if (typeof lmPanel === 'function') lmPanel(r, panel); setTimeout(() => tcMark(r), 0); },
  };
}
function lxKeys(r) {
  const E = r._lx;
  E.key = e => {
    if (!r.alive || e.target.closest('input,textarea,select,[contenteditable]')) return;
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (tcOf(r).lock && (k === 'delete' || k === 'backspace' || (mod && 'zxvyd'.includes(k)))) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (mod && !e.shiftKey && k === 'c') { if (lxSel(r).length) { e.preventDefault(); lxCopy(r); } }
    else if (mod && !e.shiftKey && k === 'x') { if (lxSel(r).length) { e.preventDefault(); e.stopImmediatePropagation(); lxCopy(r, true); } }
    else if (mod && !e.shiftKey && k === 'v') { if (LX_CLIP[r.def.id]) { e.preventDefault(); lxPaste(r); } }
    else if (mod && !e.shiftKey && k === 'd') { if (lxSel(r).length) { e.preventDefault(); lxCopy(r); lxPaste(r); } }
    else if (mod && !e.shiftKey && k === 'a' && E.mode === 'multi') { e.preventDefault(); E.msel = LX_AD[r.def.id].items(r.s); lxEditUI(r); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && E.msel.length) { e.preventDefault(); e.stopImmediatePropagation(); lxDelete(r); }
    else if (e.key === 'Escape' && E.msel.length) { E.msel = []; lxEditUI(r); }
    else if (e.key.startsWith('Arrow') && !mod && lxSel(r).length && !r.playing && (E.mode === 'multi' || r.stage.canvas.matches(':hover'))) {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, LX_AD[r.def.id].toW ? -1 : 1], ArrowDown: [0, LX_AD[r.def.id].toW ? 1 : -1] }[e.key];
      if (lxNudge(r, d[0], d[1])) { e.preventDefault(); e.stopImmediatePropagation(); LX_AD[r.def.id].refresh(r); }
    }
  };
  document.addEventListener('keydown', E.key, true);
}

/* ---------- 取りつけ ---------- */
function labxMount(r) {
  const ad = LX_AD[r.def.id]; if (!ad) return;
  r._lx = { mode: 'one', snap: false, msel: [], drag: null, track: null };
  r.hook = lxHook(r);
  lxTLMount(r);
  lxEditBar(r);
  lxKeys(r);
  r.buildPanel();
  lxTLRecord(r, true);
  const prevDestroy = r.destroy.bind(r);
  r.destroy = () => { document.removeEventListener('keydown', r._lx.key, true); TC_NONUM = false; prevDestroy(); };
  r._tc = r._tc || Object.assign({}, TC0); tcApply(r);
  /* ほかのラボから開いた共有コード・アドレスの ?c= */
  const pend = LX_PENDING; LX_PENDING = null;
  if (pend && pend.sim === r.def.id) { lxApply(r, pend.data); kitToast(r.s, '共有コードの実験台を開きました'); }
  else if (typeof App !== 'undefined' && App.query) {
    const m = /(?:^|&)c=([^&]+)/.exec(App.query);
    if (m) lxDecode(decodeURIComponent(m[1])).then(got => { if (got.sim === r.def.id && r.alive) { lxApply(r, got.data); kitToast(r.s, 'リンクの実験台を開きました'); } }).catch(() => {});
  }
}

