/* ================= 小さな道具 ================= */
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.startsWith('on')) e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c);
  return e;
}
const $ = s => root.querySelector(s);
const C = n => getComputedStyle(document.documentElement).getPropertyValue('--' + n).trim();
const fmt = (v, sig = 3) => {
  if (v === undefined || v === null || !isFinite(v)) return '—';
  if (Math.abs(v) < 1e-12) return '0';
  const a = Math.abs(v), d = a >= 1000 ? 0 : Math.max(0, sig - 1 - Math.floor(Math.log10(a)));
  return (+v.toFixed(Math.min(d, 6))).toString().replace('-', '−');
};
const fmtFix = (v, d) => (isFinite(v) ? v.toFixed(d).replace('-', '−') : '—');
const snap = v => Math.round(v * 20) / 20;
const vlen = v => Math.hypot(v[0], v[1], v[2]);

/* ================= 状態 ================= */
const DISP0 = { sv: true, sf: false, fbd: false, fdec: false, svc: false, trail: true, strobe: 0, com: false, ebar: true, fld: true, drop: true, axes: true, efa: false, efs: 'len', efl: false, eqp: false, mvlab: true };
const DT = 1 / 480;
const R = {
  s: labWorld(), p: Object.assign({}, ENV0, DISP0),
  playing: false, speed: 1, acc: 0, tool: 'select', sel: null, pend: null, pendVia: [], drag: null, hover: null,
  workZ: 0, follow: false, graphKey: 'v', rec: [], recT: 0, dirty: true, ver: 1, builtVer: 0, insVer: 0,
};
const ALL_PRESETS = Object.assign({}, LAB_PRESETS, LAB_PRESETS_3D);

/* ----- 元に戻す ----- */
function labPushData(data, tag) {
  const s = R.s, now = performance.now();
  R.dirty = true;
  if (tag && R._histTag === tag && now - R._histAt < 900) { R._histAt = now; return; }
  R._histTag = tag; R._histAt = now;
  s.hist.push(JSON.stringify(data));
  if (s.hist.length > 60) s.hist.shift();
  undoBtn.disabled = false;
}
const labPush = tag => labPushData(labToJSON(R.s, R.p), tag);
function labUndo() {
  const s = R.s;
  if (!s.hist.length) { toast('これより前にはもどせません'); return; }
  const data = JSON.parse(s.hist.pop());
  R._histTag = null;
  applyJSON(data, s.hist);
  undoBtn.disabled = !R.s.hist.length;
  toast('1つ前にもどしました');
}
function applyJSON(data, hist) {
  const w = labWorld(); labFill(w, data.world || data);
  w.hist = hist || R.s.hist; w.note = data.note || ''; w.presetKey = data.presetKey || null;
  /* 書かれていない環境は、はじめの値にもどす（前の実験台の空気抵抗や回転などを持ちこさない） */
  if (data.env) { for (const k of ENV_KEYS) if (data.env[k] !== undefined) R.p[k] = data.env[k]; else if (k !== 'flres') R.p[k] = k in ENV0 ? ENV0[k] : 0; }
  if (data.disp) Object.assign(R.p, data.disp);
  /* 2D ラボの書き出し：一様な磁場 Bz は紙面の裏→表 ＝ +z */
  setWorld(w);
  buildEnvPanel(); buildDispPanel();
}
/* 前の結果を残す（2D ラボと同じ。「はじめから」や実験台の入れかえのとき） */
function l3KeepPast() {
  const a = R.rec, I = R.run; if (!R.past || !a || a.length < 12 || !I) return;
  const cols = {}; for (const [k, l] of SERIES) cols[k] = { a: a.map(q => q[k]), label: l };
  R.past.add({ key: I.key, name: I.name, p: I.p, t: a.map(q => q.t), cols, tr: I.tr });
}
function setWorld(w) {
  if (R.s) l3KeepPast();
  if (R.p && !w._settling) { w._settling = true; try { labSettle(w, R.p); } finally { w._settling = false; } }
  R.s = w; R.sel = R.sel && labGet(w, R.sel) ? R.sel : null; R.pend = null; R.pendVia = []; R.drag = null;
  R.playing = false; R.acc = 0; R.ver++; R.dirty = true; R.rec = [];
  updatePlay(); inspector(); noteBox();
}
function toast(t) { toastEl.textContent = t; toastEl.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => toastEl.classList.remove('on'), 2400); }

/* ================= 部品の列 ================= */
const ICON = {
  soft: '<path d="M10 3c4.5 0 7 2.6 7 6.6 0 4.4-3 7.4-7 7.4s-7-2.6-7-6.8C3 6 5.6 3 10 3z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="10" cy="10" r="1.6" fill="currentColor"/><path d="M10 10L5 7M10 10l5-2M10 10l-1 5" stroke="currentColor" stroke-width="0.9"/>',
  gate: '<path d="M5 3v14M15 3v14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M5 10h10" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2 1.6"/>',
  cyl: '<ellipse cx="10" cy="5.5" rx="5.5" ry="2.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M4.5 5.5v9c0 1.2 2.5 2.2 5.5 2.2s5.5-1 5.5-2.2v-9" fill="currentColor" fill-opacity="0.35" stroke="currentColor" stroke-width="1.5"/>',
  pin: '<path d="M4 15l7-9" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M10 6l6 4" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="10.5" cy="6.5" r="2.6" fill="var(--sheet, #fff)" stroke="currentColor" stroke-width="1.6"/>',
  trolley: '<rect x="2.5" y="6" width="15" height="5.5" rx="1" fill="currentColor"/><circle cx="6" cy="14" r="2.6" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="14" cy="14" r="2.6" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  select: '<path d="M5 3l11 6.5-4.8 1.4L9 16z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>',
  del: '<path d="M5 6h10M8 6V4h4v2M6.5 6l.8 10h5.4l.8-10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  ball: '<circle cx="10" cy="10" r="6" fill="currentColor"/>',
  block: '<rect x="4" y="5.5" width="12" height="10" rx="1.6" fill="currentColor"/>',
  charge: '<circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10 6.5v7M6.5 10h7" stroke="currentColor" stroke-width="1.6"/>',
  zone: '<rect x="3" y="4" width="14" height="12" rx="1" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2.5 2"/><path d="M6 10h7M11 8l2 2-2 2" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  anchor: '<path d="M3 6h14" stroke="currentColor" stroke-width="1.6"/><path d="M5 6l-2-3M9 6l-2-3M13 6l-2-3M17 6l-2-3" stroke="currentColor"/><circle cx="10" cy="11" r="2.6" fill="currentColor"/>',
  spring: '<path d="M2 10h3l1.5-4 3 8 3-8 3 8 1.5-4h1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  string: '<path d="M3 4c4 12 10 12 14 0" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  rod: '<path d="M3 15L17 5" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
  pulley: '<path d="M4 2.5h12M10 2.5v3.4" stroke="currentColor" stroke-width="1.6"/><circle cx="10" cy="10.5" r="4.6" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="10" cy="10.5" r="1.3" fill="currentColor"/><path d="M5.4 10.5V18M14.6 10.5V18" stroke="currentColor" stroke-width="1.2"/>',
  wheel: '<path d="M5.4 2v8.5M14.6 2v8.5" stroke="currentColor" stroke-width="1.2"/><circle cx="10" cy="10.5" r="4.6" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="10" cy="10.5" r="1.3" fill="currentColor"/><path d="M10 15.1V18.5M7.5 18.5h5" stroke="currentColor" stroke-width="1.6"/>',
  rail: '<path d="M6 2v16M14 2v16M6 3h8" stroke="currentColor" stroke-width="1.5"/><path d="M4 11h12" stroke="currentColor" stroke-width="3"/>',
  tank: '<path d="M3 4v12h14V4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M4 9.5c2-1 4 1 6 0s4 1 6 0V15H4z" fill="currentColor" opacity="0.55"/>',
  faucet: '<path d="M3 3v5h7a3 3 0 0 1 3 3v1" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M5.5 4.5h4" stroke="currentColor" stroke-width="1.6"/><path d="M13 14.5c-1 1.6-1 2.8 0 3.2 1-.4 1-1.6 0-3.2z" fill="currentColor"/>',
  seg: '<path d="M2 15L18 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  ramp: '<path d="M2 16h16L2 5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 16a5 5 0 0 0-1-3" fill="none" stroke="currentColor" stroke-width="1.2"/>',
  belt: '<rect x="1.5" y="8" width="17" height="6" rx="3" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="4.5" cy="11" r="1.4" fill="currentColor"/><circle cx="15.5" cy="11" r="1.4" fill="currentColor"/><path d="M7 5h6M11 3l2 2-2 2" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  curve: '<path d="M2 6c3 0 4 9 8 9s5-9 8-9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  valley: '<path d="M2 4c0 9 3 12 8 12s8-3 8-12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  loop: '<path d="M1 5c3 0 4 11 9 11 4 0 5-3 5-6s-2-5-5-5-5 2-5 5 2 6 6 6c2 0 4-1 8-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  hill: '<path d="M1 16h3c3 0 4-10 6-10s3 10 6 10h3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  fsurf: '<path d="M1 13c3-4 5 1 9-3s6-1 9-4M1 13l5 4h12l1-11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="10" cy="10" r="1.6" fill="currentColor"/>',
  bowl: '<ellipse cx="10" cy="6" rx="8" ry="2.4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M2 6c0 7 4 10 8 10s8-3 8-10" fill="none" stroke="currentColor" stroke-width="2"/>',
  cone: '<ellipse cx="10" cy="5" rx="8" ry="2.4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M2 5l8 12 8-12" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  dome: '<path d="M2 15c0-7 4-10 8-10s8 3 8 10" fill="none" stroke="currentColor" stroke-width="2"/><ellipse cx="10" cy="15" rx="8" ry="2.2" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  cup: '<ellipse cx="10" cy="5" rx="7" ry="2.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3 5v10c0 1.5 3 2.4 7 2.4s7-.9 7-2.4V5" fill="none" stroke="currentColor" stroke-width="2"/>',
  ring: '<circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/>',
  undo: '<path d="M7 5L3 9l4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M3.5 9H12a5 5 0 0 1 0 10H9" fill="none" stroke="currentColor" stroke-width="1.8"/>',
};
const TOOLS = [
  ['select', '道具', '選ぶ・動かす'], ['del', '道具', '取り除く'],
  ['ball', '部品', '球'], ['block', '部品', '物体（箱）'], ['cyl', '部品', '円柱'], ['charge', '部品', '固定した電荷'], ['zone', '部品', '電場・磁場の領域'], ['anchor', '部品', '固定点'],
  ['spring', '部品', 'ばね'], ['string', '部品', '糸'], ['rod', '部品', '軽い棒'], ['pin', '部品', 'ピン（回転軸）'], ['soft', '部品', '柔らかい物体（ゴムまり）'], ['trolley', '部品', '台車（車輪が回る）'], ['pulley', '部品', '定滑車'], ['wheel', '部品', '動滑車'], ['rail', '部品', '導体棒とレール'],
  ['tank', '液体', '水槽'], ['faucet', '液体', '蛇口'],
  ['seg', 'コース', '直線（床・斜面）'], ['ramp', 'コース', '斜面（30°）'], ['belt', 'コース', 'ベルトコンベア'], ['curve', 'コース', '曲線（なぞって描く）'], ['valley', 'コース', 'U字の谷'], ['loop', 'コース', 'ループ'], ['hill', 'コース', 'なめらかな山'], ['ring', 'コース', '輪（円）'], ['bowl', '曲面', 'お椀（半球の内側）'], ['cone', '曲面', 'じょうご（円すいの内側）'], ['dome', '曲面', 'ドーム（半球の外側）'], ['cup', '曲面', '円筒の容器'], ['fsurf', '曲面', '自由曲面（点を動かして形を作る）'],
  ['gate', '測定', '光電門']
];
const HINT = {
  soft: '作業面の上の、柔らかい物体を置く場所をクリック（小さな玉をばねでつないだもので、ぶつかるとつぶれて形が変わります）',
  gate: '光電門を置く場所をクリック（光の線を物体がさえぎった時刻と、さえぎっていた時間を測ります。はじめは光が奥行きの向きに通ります）',
  cyl: '作業面の上の、置きたい場所をクリック（軸ははじめ手前向き。回す輪で向きを変えられます）',
  pin: 'ピンを打つ点（物体の上）をクリック。次に相手の物体をクリックすると、その点でつながります（同じ物体や何もない所をクリックすると、空間に固定された軸）',
  trolley: '作業面の上の、台車を置く場所をクリック（箱と4つの車輪を車軸でつないだもの。車輪は摩擦で転がります）',
  select: '部品をドラッグで動かせます。選んだ部品に出る x・y・z の矢印をドラッグすると、その向きにだけ動きます（Shift を押しながらだと水平な面の上で動きます）。何もない所のドラッグでカメラが回り、右ドラッグで平行移動、ホイールで拡大します',
  del: '取り除く部品をクリック',
  zone: '作業面の上で、領域の角から対角の角までドラッグ（その中だけに電場・磁場がはたらきます）',
  ball: '作業面の上の、置きたい場所をクリック', block: '作業面の上の、置きたい場所をクリック', charge: '作業面の上の、置きたい場所をクリック', anchor: '作業面の上の、置きたい場所をクリック',
  pulley: '滑車を置く場所をクリック。糸の道具で「端 → 滑車 → 端」の順にクリックすると糸がかかります',
  wheel: '動滑車を置く場所をクリック。糸の道具で滑車としてクリックすると糸がかかります',
  spring: '1つ目の端（球・固定点・何もない所）をクリック。中空の物体をクリックすると、中の天井につながります', rod: '1つ目の端（球・固定点・何もない所）をクリック。中空の物体をクリックすると、中の天井につながります',
  string: '1つ目の端（球・固定点・何もない所）をクリック。途中で滑車をクリックすると糸をかけられます',
  seg: '作業面の上で、始点から終点までドラッグ', belt: 'ベルトの始点から終点までドラッグ（ベルトは始点→終点の向きに動きます）', ramp: '斜面のいちばん上にしたい場所をクリック', curve: '作業面の上をなぞってコースを描く',
  tank: '水槽の底のまん中にしたい場所をクリック（床の近くなら床の上に置きます）', faucet: '蛇口の口を置く場所をクリック',
  fsurf: '自由曲面のまん中にしたい場所をクリック（作業面の奥行きの所に、水平に置きます）。白い点を上下にドラッグして形を作ります',
  bowl: 'お椀の底にしたい場所をクリック（真上から見た円の中心が、そこの縦の線の上にきます）', cone: 'じょうごの先にしたい場所をクリック', dome: 'ドームのふちの中心（床の上の円の中心）にしたい場所をクリック', cup: '容器の底のまん中にしたい場所をクリック',
  hill: '山のふもとのまん中にしたい場所をクリック', ring: '輪の中心にしたい場所をクリック', valley: '谷の底にしたい場所をクリック', loop: 'ループの底にしたい場所をクリック', rail: 'レールの下端を置く場所をクリック',
};
const pal = $('#palette');
let undoBtn;
const toolBtns = [];
{
  let grp = '', grid = null;
  for (const [k, g, label] of TOOLS) {
    if (g !== grp) { grp = g; pal.append(h('h2', { text: g })); grid = h('div', { class: 'pal-grid' }); pal.append(grid); }
    const b = h('button', { type: 'button', class: 'pal-item', 'data-tool': k, 'aria-pressed': String(k === 'select'), html: `<svg viewBox="0 0 20 20" aria-hidden="true">${ICON[k]}</svg><span>${label}</span>` });
    b.onclick = () => setTool(k);
    grid.append(b); toolBtns.push(b);
    if (k === 'del') { undoBtn = h('button', { type: 'button', class: 'pal-item', disabled: true, html: `<svg viewBox="0 0 20 20" aria-hidden="true">${ICON.undo}</svg><span>元に戻す</span>` }); undoBtn.onclick = labUndo; grid.append(undoBtn); }
  }
  /* 作業面：部品を置く・コースを描く、縦の面 z ＝ 一定 */
  const wsl = slider({ label: '奥行き', sym: 'z', unit: 'm', min: -ZW, max: ZW, step: 0.05 }, 0, v => { R.workZ = v; });
  const wb = h('button', { type: 'button', class: 'btn small', text: '選んだ部品に合わせる', title: '作業面の奥行きを、いま選んでいる部品の奥行き z に合わせます' });
  wb.onclick = () => { const it = labGet(R.s, R.sel); if (it && it.z !== undefined) { R.workZ = +clamp(it.z, -ZW, ZW).toFixed(2); wsl._show(R.workZ); } };
  pal.append(h('div', { class: 'l3d-workz' }, h('h2', { text: '作業面' }), h('p', { class: 'note', text: '部品は、点線の枠の面（奥行き z が一定の縦の面）に置きます。' }), wsl, wb));
  pal.append(h('h2', { text: '例題から始める' }));
  const pl = h('div', { class: 'preset-list' });
  for (const [k, v] of Object.entries(LAB_PRESETS)) pl.append(h('button', { type: 'button', class: 'pal-item preset', text: v.name, onclick: () => loadPreset(k) }));
  pal.append(pl);
  pal.append(h('h2', { text: '立体ならではの例題' }));
  const pl3 = h('div', { class: 'preset-list' });
  for (const [k, v] of Object.entries(LAB_PRESETS_3D)) pl3.append(h('button', { type: 'button', class: 'pal-item preset', text: v.name, onclick: () => loadPreset(k) }));
  pal.append(pl3);
}
function setTool(k) {
  R.tool = k; R.pend = null; R.pendPin = null; R.pendVia = []; R.drag = null;
  for (const b of toolBtns) b.setAttribute('aria-pressed', String(b.dataset.tool === k));
  if (k !== 'select' && k !== 'del' && R.playing) { R.playing = false; updatePlay(); toast('組み立てるあいだは止めています。再生で動きます'); }
  orbit.mouseButtons = k === 'select' ? { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN } : { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
  hintEl.textContent = HINT[k] + (k === 'select' ? '' : '。カメラは右ドラッグで回せます');
  renderer.domElement.style.cursor = k === 'select' ? '' : 'crosshair';
}
function select(ref) {
  R.sel = ref; R.rec = []; R.recT = 0;
  if (ref && ref.kind === 'body') { const b = labGet(R.s, ref); if (b && b.z !== undefined && !R.playing) { /* 作業面はそのまま */ } }
  inspector();
}

