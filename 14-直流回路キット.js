'use strict';
/* ============================================================
   E-03 直流回路キット
   格子の辺に部品を置き、節点解析で電流と電圧を求める。
   ============================================================ */
const CK_TYPES = {
  wire: { name: '導線' },
  bat: { name: '電池', value: 1.5, r: 0, unit: 'V' },
  res: { name: '抵抗器', value: 10, unit: 'Ω' },
  bulb: { name: '豆電球', value: 5, unit: 'Ω' },
  sw: { name: 'スイッチ' },
  am: { name: '電流計' },
  vm: { name: '電圧計' },
};
const CK_TOOLS = [['select', '選ぶ・切り替える'], ['wire', '導線'], ['bat', '電池'], ['res', '抵抗器'], ['bulb', '豆電球'], ['sw', 'スイッチ'], ['am', '電流計'], ['vm', '電圧計'], ['del', '取り除く']];
const CK_PRESETS = {
  series: {
    name: '豆電球の直列つなぎ',
    parts: [['v', 1, 1, 'wire'], ['v', 1, 2, 'bat', { value: 3, dir: -1 }], ['v', 1, 3, 'wire'], ['h', 1, 1, 'wire'], ['h', 2, 1, 'sw', { on: true }], ['h', 3, 1, 'wire'], ['h', 4, 1, 'bulb'], ['h', 5, 1, 'wire'], ['h', 6, 1, 'wire'],
      ['v', 7, 1, 'wire'], ['v', 7, 2, 'bulb'], ['v', 7, 3, 'wire'], ['h', 6, 4, 'wire'], ['h', 5, 4, 'wire'], ['h', 4, 4, 'am'], ['h', 3, 4, 'wire'], ['h', 2, 4, 'wire'], ['h', 1, 4, 'wire'],
      ['v', 4, 0, 'wire'], ['h', 4, 0, 'vm'], ['v', 5, 0, 'wire']],
  },
  parallel: {
    name: '豆電球の並列つなぎ',
    parts: [['v', 1, 1, 'wire'], ['v', 1, 2, 'bat', { value: 3, dir: -1 }], ['v', 1, 3, 'wire'], ['h', 1, 1, 'wire'], ['h', 2, 1, 'am'], ['h', 3, 1, 'wire'], ['h', 4, 1, 'wire'],
      ['v', 5, 1, 'wire'], ['v', 5, 2, 'bulb'], ['v', 5, 3, 'wire'], ['h', 5, 1, 'wire'], ['h', 6, 1, 'wire'], ['v', 7, 1, 'wire'], ['v', 7, 2, 'bulb'], ['v', 7, 3, 'wire'],
      ['h', 6, 4, 'wire'], ['h', 5, 4, 'wire'], ['h', 4, 4, 'wire'], ['h', 3, 4, 'wire'], ['h', 2, 4, 'wire'], ['h', 1, 4, 'wire']],
  },
  internal: {
    name: '電池の内部抵抗を調べる',
    parts: [['v', 1, 1, 'wire'], ['v', 1, 2, 'bat', { value: 1.5, r: 0.8, dir: -1 }], ['v', 1, 3, 'wire'], ['h', 1, 1, 'wire'], ['h', 2, 1, 'sw', { on: true }], ['h', 3, 1, 'am'], ['h', 4, 1, 'wire'], ['h', 5, 1, 'wire'],
      ['v', 6, 1, 'wire'], ['v', 6, 2, 'res', { value: 4 }], ['v', 6, 3, 'wire'], ['h', 5, 4, 'wire'], ['h', 4, 4, 'wire'], ['h', 3, 4, 'wire'], ['h', 2, 4, 'wire'], ['h', 1, 4, 'wire'],
      ['h', 0, 2, 'wire'], ['v', 0, 2, 'vm'], ['h', 0, 3, 'wire']],
  },
  empty: { name: '何もない台', parts: [] },
};
const CK_NX = 9, CK_NY = 5;

defineSim({
  id: 'E-03', title: '直流回路キット',
  lead: '左の道具を選んで格子の線をクリックすると部品を置けます。導線は格子の上をドラッグして引けます。「選ぶ」でスイッチを押すと入・切が変わり、部品を選ぶと値を変えられます。',
  world: false, tools: [], speeds: [1],
  params: [
    { key: 'dots', label: '電流の向きを動く点で表示', type: 'check', value: true, group: '表示' },
    { key: 'pot', label: '各点の電位', type: 'check', value: false, group: '表示' },
  ],
  columns: [
    { key: 'name', label: '部品', get: s => (s.sel && s.comps.get(s.sel) ? CK_TYPES[s.comps.get(s.sel).type].name : '—') },
    { key: 'V', label: '電圧', sym: 'V', unit: 'V', get: s => selVI(s).V, sig: 3 },
    { key: 'I', label: '電流', sym: 'I', unit: 'A', get: s => selVI(s).I, sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'I', y: 'V', fit: 'prop' } },
  init(p, r) {
    const s = { comps: new Map(), tool: 'select', sel: null, sol: null, phase: new Map(), drag: null, preset: 'series' };
    loadPreset(s, 'series');
    return s;
  },
  update(s, p, dt) {
    if (!s.sol) return;
    for (const [k, c] of s.comps) {
      const I = s.sol.I.get(k) || 0;
      s.phase.set(k, ((s.phase.get(k) || 0) + clamp(I, -3, 3) * dt * 60) % 1e6);
    }
  },
  panelTop(panel, r) {
    const s = r.s;
    const sec = h('section', {}, h('h2', { text: '道具' }));
    const tb = h('div', { class: 'toolbar', role: 'toolbar', 'aria-label': '回路の道具' });
    r._ckBtns = CK_TOOLS.map(([k, label]) => {
      const b = h('button', { type: 'button', class: 'btn small', 'aria-pressed': String(s.tool === k), text: label });
      b.onclick = () => { s.tool = k; r._ckBtns.forEach(x => x.setAttribute('aria-pressed', String(x === b))); };
      tb.append(b); return b;
    });
    const sel = h('select', { class: 'sel', id: uid('ck-preset'), 'aria-label': 'ひな形' });
    for (const [k, v] of Object.entries(CK_PRESETS)) sel.append(h('option', { value: k, text: v.name, selected: k === s.preset }));
    sel.onchange = () => { loadPreset(r.s, sel.value); solveCircuit(r.s); ckInspector(r); };
    sec.append(tb, h('div', { class: 'ctl' }, h('div', { class: 'ctl-head' }, h('label', { for: sel.id, text: 'ひな形から始める' }), sel)));
    panel.append(sec);
  },
  panelExtra(panel, r) {
    r._ckIns = h('section', {}, h('h2', { text: '選んだ部品' }));
    panel.append(r._ckIns);
    ckInspector(r);
  },
  draw(g, s, p, st) {
    if (!s.sol) solveCircuit(s);
    st.paper({ world: false });
    const lay = ckLayout(st); s.lay = lay;
    for (let i = 0; i <= CK_NX; i++) for (let j = 0; j <= CK_NY; j++) D.circle(g, lay.X(i), lay.Y(j), 1.6, C('ink-3'));
    for (const [k, c] of s.comps) drawPart(g, s, p, k, c, lay);
    const deg = new Map();
    for (const k of s.comps.keys()) for (const n of edgeNodes(k)) deg.set(n, (deg.get(n) || 0) + 1);
    for (const [n, d] of deg) { const [i, j] = n.split(',').map(Number); D.circle(g, lay.X(i), lay.Y(j), d >= 3 ? 4 : 2.6, C('ink')); }
    if (p.pot && s.sol) for (const [n, v] of s.sol.V) { if (!deg.has(n)) continue; const [i, j] = n.split(',').map(Number); D.text(g, `${fmt(v, 3)} V`, lay.X(i) + 4, lay.Y(j) - 6, { size: 10.5, color: C('q-pot'), bg: rgba(C('sheet'), 0.85) }); }
    if (s.hover) { const [i1, j1, i2, j2] = s.hover; D.line(g, lay.X(i1), lay.Y(j1), lay.X(i2), lay.Y(j2), rgba(C('focus') || C('ink'), 0.35), 8); }
    if (s.sol && s.sol.short) D.text(g, 'ショートしています。電池に大きな電流が流れます。', 12, 22, { size: 13, weight: 700, color: C('q-force'), bg: rgba(C('sheet'), 0.9) });
    D.text(g, '動く点：電流の向き', st.w - 10, st.h - 10, { size: 11, align: 'right', color: C('ink-2') });
  },
  pointer: {
    hover(s, p, w, r) { const e = nearestEdge(s, w); s.hover = e ? e.ij : null; return e ? 'pointer' : ''; },
    down(s, p, w, r) {
      const e = nearestEdge(s, w);
      if (s.tool === 'wire') {
        const n = nearestNode(s, w);
        if (n && n.d < 16) { s.drag = { node: n.ij, moved: false }; return true; }
      }
      if (!e) { s.sel = null; ckInspector(r); return false; }
      const k = e.key, c = s.comps.get(k);
      if (s.tool === 'select') {
        if (c && c.type === 'sw' && s.sel === k) c.on = !c.on;
        else if (c && c.type === 'sw' && s.sel !== k) { s.sel = k; c.on = !c.on; }
        else s.sel = c ? k : null;
      } else if (s.tool === 'del') { s.comps.delete(k); if (s.sel === k) s.sel = null; }
      else { const base = CK_TYPES[s.tool]; s.comps.set(k, { type: s.tool, value: base.value, r: base.r || 0, on: true, dir: 1 }); s.sel = k; }
      solveCircuit(s); ckInspector(r);
      return false;
    },
    move(s, p, w, r) {
      if (!s.drag) return;
      const n = nearestNode(s, w);
      if (!n || n.d > 18) return;
      const [i0, j0] = s.drag.node, [i1, j1] = n.ij;
      if (Math.abs(i0 - i1) + Math.abs(j0 - j1) === 1) {
        const k = i0 === i1 ? `v:${i0},${Math.min(j0, j1)}` : `h:${Math.min(i0, i1)},${j0}`;
        if (!s.comps.has(k)) s.comps.set(k, { type: 'wire', value: 0, on: true, dir: 1 });
        s.drag.node = n.ij; s.drag.moved = true; solveCircuit(s);
      }
    },
    up(s, p, w, r) {
      if (s.drag && !s.drag.moved) {
        const e = nearestEdge(s, w);
        if (e) { s.comps.set(e.key, { type: 'wire', value: 0, on: true, dir: 1 }); solveCircuit(s); }
      }
      s.drag = null; ckInspector(r);
    },
  },
  readouts(s) {
    if (!s.sol) return [];
    const vi = selVI(s), c = s.sel ? s.comps.get(s.sel) : null;
    let Ibat = 0; for (const [k, cc] of s.comps) if (cc.type === 'bat') Ibat += Math.abs(s.sol.I.get(k) || 0);
    const out = [
      { label: '電池から流れ出る電流', sym: 'I', v: Ibat, unit: 'A', sig: 3 },
      { label: '選んだ部品', text: c ? CK_TYPES[c.type].name : 'なし' },
    ];
    if (c) out.push({ label: '部品の両端の電圧', sym: 'V', v: vi.V, unit: 'V', sig: 3 }, { label: '部品を流れる電流', sym: 'I', v: vi.I, unit: 'A', sig: 3 }, { label: '消費電力', sym: 'P', v: Math.abs(vi.V * vi.I), unit: 'W', sig: 3 });
    return out;
  },
  readNote: '記録表には、選んだ部品の電圧と電流が記録されます。抵抗器を選んで電池の電圧を変えながら記録すると、オームの法則を確かめられます。',
  series: [],
});

function loadPreset(s, key) {
  s.comps = new Map(); s.sel = null; s.preset = key;
  for (const [o, i, j, type, extra] of CK_PRESETS[key].parts) {
    const base = CK_TYPES[type];
    s.comps.set(`${o}:${i},${j}`, Object.assign({ type, value: base.value, r: base.r || 0, on: true, dir: 1 }, extra || {}));
  }
  s.sol = null;
}
function edgeNodes(k) {
  const [o, rest] = k.split(':'); const [i, j] = rest.split(',').map(Number);
  return o === 'h' ? [`${i},${j}`, `${i + 1},${j}`] : [`${i},${j}`, `${i},${j + 1}`];
}
function ckLayout(st) {
  const cs = Math.min((st.w - 60) / CK_NX, (st.h - 50) / CK_NY);
  const ox = (st.w - cs * CK_NX) / 2, oy = (st.h - cs * CK_NY) / 2 + 6;
  return { cs, X: i => ox + i * cs, Y: j => oy + j * cs, ox, oy };
}
function nearestEdge(s, w) {
  const lay = s.lay; if (!lay) return null;
  const fi = (w.px - lay.ox) / lay.cs, fj = (w.py - lay.oy) / lay.cs;
  let best = null, bd = 0.22;
  const i0 = Math.floor(fi), j0 = Math.floor(fj);
  for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) {
    if (i >= 0 && i < CK_NX && j >= 0 && j <= CK_NY) { const d = Math.abs(fj - j) + Math.max(0, Math.abs(fi - (i + 0.5)) - 0.38); if (d < bd) { bd = d; best = { key: `h:${i},${j}`, ij: [i, j, i + 1, j] }; } }
    if (i >= 0 && i <= CK_NX && j >= 0 && j < CK_NY) { const d = Math.abs(fi - i) + Math.max(0, Math.abs(fj - (j + 0.5)) - 0.38); if (d < bd) { bd = d; best = { key: `v:${i},${j}`, ij: [i, j, i, j + 1] }; } }
  }
  return best;
}
function nearestNode(s, w) {
  const lay = s.lay; if (!lay) return null;
  const i = clamp(Math.round((w.px - lay.ox) / lay.cs), 0, CK_NX), j = clamp(Math.round((w.py - lay.oy) / lay.cs), 0, CK_NY);
  return { ij: [i, j], d: Math.hypot(w.px - lay.X(i), w.py - lay.Y(j)) };
}
function selVI(s) {
  if (!s.sel || !s.sol || !s.comps.get(s.sel)) return { V: NaN, I: NaN };
  const [a, b] = edgeNodes(s.sel), c = s.comps.get(s.sel);
  const V = (s.sol.V.get(a) || 0) - (s.sol.V.get(b) || 0);
  let I = s.sol.I.get(s.sel) || 0;
  return { V: c.type === 'bat' ? Math.abs(V) : V, I: c.type === 'bat' ? Math.abs(I) : I };
}
/* 節点解析（電池は内部抵抗をもつ電流源に置きかえる） */
function solveCircuit(s) {
  const nodes = new Map();
  const idx = n => { if (!nodes.has(n)) nodes.set(n, nodes.size); return nodes.get(n); };
  const els = [];
  for (const [k, c] of s.comps) {
    const [a, b] = edgeNodes(k), ia = idx(a), ib = idx(b);
    let gC = 0, src = 0;
    if (c.type === 'wire' || c.type === 'am') gC = 1e4;
    else if (c.type === 'sw') gC = c.on ? 1e4 : 0;
    else if (c.type === 'res' || c.type === 'bulb') gC = 1 / Math.max(0.01, c.value);
    else if (c.type === 'vm') gC = 1e-8;
    else if (c.type === 'bat') { const r = Math.max(1e-4, c.r || 0); gC = 1 / r; src = c.value / r * (c.dir || 1); }
    els.push({ k, ia, ib, gC, src, c });
  }
  const n = nodes.size;
  const V = new Map(), I = new Map();
  if (n === 0) { s.sol = { V, I, short: false }; return; }
  const A = Array.from({ length: n }, () => new Float64Array(n + 1));
  for (let i = 0; i < n; i++) A[i][i] += 1e-9;
  for (const e of els) {
    A[e.ia][e.ia] += e.gC; A[e.ib][e.ib] += e.gC; A[e.ia][e.ib] -= e.gC; A[e.ib][e.ia] -= e.gC;
    if (e.src) { A[e.ib][n] += e.src; A[e.ia][n] -= e.src; }
  }
  A[0].fill(0); A[0][0] = 1; A[0][n] = 0;
  for (let c = 0; c < n; c++) {
    let piv = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
    if (Math.abs(A[piv][c]) < 1e-30) continue;
    [A[c], A[piv]] = [A[piv], A[c]];
    for (let r = 0; r < n; r++) { if (r === c) continue; const f = A[r][c] / A[c][c]; if (f) for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k]; }
  }
  const x = new Float64Array(n); for (let i = 0; i < n; i++) x[i] = Math.abs(A[i][i]) > 1e-30 ? A[i][n] / A[i][i] : 0;
  for (const [nm, i] of nodes) V.set(nm, x[i]);
  let short = false;
  for (const e of els) {
    const dv = x[e.ia] - x[e.ib];
    let cur = e.gC * dv;
    if (e.c.type === 'bat') { cur = e.gC * dv + e.src; if (Math.abs(cur) > 8) short = true; }
    I.set(e.k, cur);
  }
  /* 解くときに入れた小さな値（1e-9）による、ごくわずかな電流（ブリッジがつりあったときの 10⁻¹⁰ A など）は 0 にする */
  let Im = 0; for (const v of I.values()) Im = Math.max(Im, Math.abs(v));
  for (const [k, v] of I) if (Math.abs(v) < 1e-7 * Im) I.set(k, 0);
  s.sol = { V, I, short };
}
function drawPart(g, s, p, k, c, lay) {
  const [a, b] = edgeNodes(k);
  const [i1, j1] = a.split(',').map(Number), [i2, j2] = b.split(',').map(Number);
  const x1 = lay.X(i1), y1 = lay.Y(j1), x2 = lay.X(i2), y2 = lay.Y(j2);
  const L = lay.cs, sel = s.sel === k;
  const I = s.sol ? (s.sol.I.get(k) || 0) : 0;
  g.save(); g.translate(x1, y1); g.rotate(Math.atan2(y2 - y1, x2 - x1));
  const ink = C('ink'), mid = L / 2, half = Math.min(18, L * 0.3);
  const lead = (from, to) => D.line(g, from, 0, to, 0, ink, 2);
  if (sel) { g.fillStyle = rgba(C('q-vel'), 0.12); g.fillRect(-2, -16, L + 4, 32); }
  if (c.type === 'wire') lead(0, L);
  else if (c.type === 'res') { lead(0, mid - half); lead(mid + half, L); D.rect(g, mid - half, -6, 2 * half, 12, C('field'), ink, 1.8); }
  else if (c.type === 'bulb') {
    const P = Math.abs(I * I * c.value), glow = clamp(Math.sqrt(P / 0.6), 0, 1.2);
    if (glow > 0.02) { const gr = g.createRadialGradient(mid, 0, 2, mid, 0, 34); gr.addColorStop(0, `rgba(255,214,90,${0.85 * Math.min(1, glow)})`); gr.addColorStop(1, 'rgba(255,214,90,0)'); g.fillStyle = gr; g.beginPath(); g.arc(mid, 0, 34, 0, TAU); g.fill(); }
    lead(0, mid - 11); lead(mid + 11, L);
    D.circle(g, mid, 0, 11, C('field'), ink, 1.8);
    D.line(g, mid - 7.5, -7.5, mid + 7.5, 7.5, ink, 1.5); D.line(g, mid - 7.5, 7.5, mid + 7.5, -7.5, ink, 1.5);
  } else if (c.type === 'bat') {
    const plusAtB = (c.dir || 1) > 0;
    const xp = plusAtB ? mid + 4 : mid - 4, xm = plusAtB ? mid - 4 : mid + 4;
    lead(0, Math.min(xp, xm)); lead(Math.max(xp, xm), L);
    D.line(g, xp, -14, xp, 14, ink, 1.8); D.line(g, xm, -7, xm, 7, ink, 4.5);
    g.save(); g.translate(xp + (plusAtB ? 8 : -8), -14); g.rotate(-Math.atan2(y2 - y1, x2 - x1));
    D.text(g, '+', 0, 0, { size: 13, weight: 700, align: 'center', base: 'middle', color: C('q-pos') });
    g.restore();
  } else if (c.type === 'sw') {
    lead(0, mid - half); lead(mid + half, L);
    D.circle(g, mid - half, 0, 3, C('sheet'), ink, 1.5); D.circle(g, mid + half, 0, 3, C('sheet'), ink, 1.5);
    const ang = c.on ? 0 : -0.5;
    D.line(g, mid - half, 0, mid - half + 2 * half * Math.cos(ang), 2 * half * Math.sin(ang), ink, 2.2);
  } else if (c.type === 'am' || c.type === 'vm') {
    lead(0, mid - 12); lead(mid + 12, L);
    D.circle(g, mid, 0, 12, C('field'), ink, 1.8);
    g.save(); g.translate(mid, 0); g.rotate(-Math.atan2(y2 - y1, x2 - x1));
    D.text(g, c.type === 'am' ? 'A' : 'V', 0, 1, { size: 13, weight: 700, align: 'center', base: 'middle' });
    g.restore();
  }
  if (p.dots && c.type !== 'vm' && Math.abs(I) > 1e-4 && !(c.type === 'sw' && !c.on)) {
    const ph = s.phase.get(k) || 0, spacing = 14;
    const off = ((ph % spacing) + spacing) % spacing;
    g.fillStyle = C('q-heat');
    for (let x = off; x < L; x += spacing) { if (c.type !== 'wire' && Math.abs(x - mid) < half + 2) continue; g.beginPath(); g.arc(x, 0, 2.2, 0, TAU); g.fill(); }
  }
  g.restore();
  if (c.type === 'am' || c.type === 'vm') {
    const vi = (() => { const V = (s.sol ? (s.sol.V.get(a) || 0) - (s.sol.V.get(b) || 0) : 0); return c.type === 'am' ? `${fmt(Math.abs(I), 3)} A` : `${fmt(V, 3)} V`; })();
    const vert = i1 === i2;
    D.text(g, vi, (x1 + x2) / 2 + (vert ? 18 : 0), (y1 + y2) / 2 + (vert ? 4 : -18), { size: 12, weight: 700, align: vert ? 'left' : 'center', bg: rgba(C('sheet'), 0.9) });
  }
  if (c.type === 'bat' || c.type === 'res' || c.type === 'bulb') {
    const vert = i1 === i2;
    const lab = c.type === 'bat' ? `${fmt(c.value, 3)} V${c.r ? `（内部 ${fmt(c.r, 2)} Ω）` : ''}` : `${fmt(c.value, 3)} Ω`;
    D.text(g, lab, (x1 + x2) / 2 + (vert ? -20 : 0), (y1 + y2) / 2 + (vert ? 4 : 26), { size: 11, align: vert ? 'right' : 'center', color: C('ink-2'), bg: rgba(C('sheet'), 0.85) });
  }
}
function ckInspector(r) {
  const box = r._ckIns; if (!box) return;
  const s = r.s;
  box.innerHTML = '';
  box.append(h('h2', { text: '選んだ部品' }));
  const c = s.sel ? s.comps.get(s.sel) : null;
  if (!c) { box.append(h('p', { class: 'note', text: '「選ぶ・切り替える」で部品をクリックすると、ここで値を変えられます。' })); return; }
  box.append(h('p', { style: { margin: '0 0 4px', fontWeight: 700 }, text: CK_TYPES[c.type].name }));
  const upd = () => { solveCircuit(s); r.updateReadouts(); };
  if (c.type === 'bat') {
    box.append(makeSlider({ key: 'ckE', label: '起電力', sym: 'E', unit: 'V', min: 0.5, max: 12, step: 0.5 }, c.value, v => { c.value = v; upd(); }));
    box.append(makeSlider({ key: 'ckr', label: '内部抵抗', sym: 'r', unit: 'Ω', min: 0, max: 5, step: 0.1 }, c.r || 0, v => { c.r = v; upd(); }));
    const fb = h('button', { type: 'button', class: 'btn small', text: '向きを反対にする' }); fb.onclick = () => { c.dir = -(c.dir || 1); upd(); };
    box.append(h('div', { class: 'actions' }, fb));
  } else if (c.type === 'res') box.append(makeSlider({ key: 'ckR', label: '抵抗値', sym: 'R', unit: 'Ω', min: 1, max: 100, step: 1 }, c.value, v => { c.value = v; upd(); }));
  else if (c.type === 'bulb') box.append(makeSlider({ key: 'ckB', label: '豆電球の抵抗', sym: 'R', unit: 'Ω', min: 1, max: 30, step: 0.5 }, c.value, v => { c.value = v; upd(); }));
  else if (c.type === 'sw') { const b = h('button', { type: 'button', class: 'btn small', text: c.on ? '切る' : '入れる' }); b.onclick = () => { c.on = !c.on; upd(); ckInspector(r); }; box.append(h('div', { class: 'actions' }, b)); }
  const del = h('button', { type: 'button', class: 'btn small quiet', text: 'この部品を取り除く' });
  del.onclick = () => { s.comps.delete(s.sel); s.sel = null; upd(); ckInspector(r); };
  box.append(h('div', { class: 'actions', style: { marginTop: '6px' } }, del));
}

