/* ================= 操作盤（右） ================= */
const panel = $('#panel');
const insEl = h('section', { class: 'inspector', id: 'ins' }), roEl = h('section'), envEl = h('section'), dispEl = h('section');
panel.append(insEl, roEl, envEl, dispEl);

function symConv(s) { return s ? String(s).replace(/<sub>(.*?)<\/sub>/g, '_$1') : s; }
function slider(q, value, onInput) { return window.makeSlider(Object.assign({}, q, { key: 'l3d' + (++ctlId), sym: symConv(q.sym) }), value, onInput); }
function check(label, v, f) {
  const m = /^<i class="sw" style="background:var\(--([\w-]+)\)"><\/i>(.*)$/.exec(label);
  return window.makeCheck({ key: 'l3dc' + (++ctlId), label: m ? m[2] : label, color: m ? m[1] : undefined }, v, f);
}
function seg(label, options, v, f) { return window.makeSeg({ key: 'l3ds' + (++ctlId), label, options }, v, f); }
function fricSliders(box, it, where, tagf) {
  let elK;
  const elS = slider({ label: `静止摩擦係数${where}`, sym: 'μ', min: 0, max: 1, step: 0.05 }, it.mu, v => { labPush(tagf('mu')); it.mu = v; if ((it.muk ?? v) > v) { it.muk = v; elK._show(v); } });
  elK = slider({ label: `動摩擦係数${where}`, sym: "μ'", min: 0, max: 1, step: 0.05 }, it.muk ?? it.mu, v => { labPush(tagf('muk')); it.muk = v; if (v > it.mu) { it.mu = v; elS._show(v); } });
  box.append(elS, elK, h('p', { class: 'note', text: '摩擦の大きさは、物体と面の両方の値で決まります（2 つの μ をかけて √ をとった値）。どちらかが 0 だと摩擦ははたらきません。面だけに摩擦をつけたいときは、物体にも同じ値を入れます。' }));
}
function segAngle(sg) { return Math.atan2(Math.abs(sg.y2 - sg.y1), Math.abs(sg.x2 - sg.x1)) / DEG; }
function segRotate(sg, th) {
  const s = R.s, dx = sg.x2 - sg.x1, dy = sg.y2 - sg.y1, L = Math.hypot(dx, dy) || 1;
  const sx = Math.sign(dx) || 1, sy = Math.sign(dy) || -sx, mx = (sg.x1 + sg.x2) / 2, my = (sg.y1 + sg.y2) / 2;
  const nx = sx * L * Math.cos(th * DEG), ny = sy * L * Math.sin(th * DEG);
  const d = Math.atan2(ny, nx) - Math.atan2(dy, dx), c = Math.cos(d), sn = Math.sin(d);
  sg.x1 = mx - nx / 2; sg.y1 = my - ny / 2; sg.x2 = mx + nx / 2; sg.y2 = my + ny / 2;
  for (const b of s.bodies) {
    const ct = b.contact && b.contact[sg.id];
    if (!ct || ct.age > 1 || b.fixed) continue;
    const rx = b.x - mx, ry = b.y - my;
    b.x = mx + rx * c - ry * sn; b.y = my + rx * sn + ry * c;
    if (b.shape === 'box') b.qt = qnorm(qmul(qaxis(0, 0, 1, d), b.qt));
    b.contact = {}; b.trail = []; b.sb = [];
    if (!s.t) labMarkInitial(b);
  }
}
const KIND_NAME = { soft: '柔らかい物体', body: '球', anchor: '固定点', pulley: '定滑車', link: '', seg: '直線', curve: '曲線', rail: '導体棒', tank: '水槽', faucet: '蛇口', gate: '光電門', zone: '電場・磁場の領域' };
function inspector() {
  const box = insEl, s = R.s, p = R.p;
  box.innerHTML = '';
  box.dataset.tcfree = R.sel && R.sel.kind === 'gate' ? '1' : ''; setTimeout(l3TcMark, 0);
  box.append(h('h2', { text: '選んだ部品' }));
  cgBar();
  const it = labGet(s, R.sel);
  if (!it) {
    cgControls(box);
    box.append(h('p', { class: 'note', html: '「選ぶ・動かす」で部品をクリックすると、ここで値を変えられます。' }));
    roBuild();
    return;
  }
  const kind = R.sel.kind, tagf = key => `insp:${it.id}:${key}`;
  const add = (q, v, f) => box.append(slider(q, v, x => { labPush(tagf(q.key)); f(x); R.dirty = true; }));
  const addS = (q, v, f) => box.append(slider(q, v, x => { labPush(tagf(q.key)); f(x); R.dirty = true; R.ver++; }));
  const chk = (label, v, f) => box.append(check(label, v, x => { labPush(tagf(label)); f(x); R.dirty = true; }));
  const title = t => box.append(h('p', { class: 'ins-title', text: t }));
  const zCtl = (o, label = '奥行き（z）') => add({ key: 'z', label, sym: 'z', unit: 'm', min: -ZW - 1, max: ZW + 1, step: 0.05 }, o.z, v => { o.z = v; if (kind === 'body' && !s.t) labMarkInitial(o); });
  if (kind === 'joint') {
    title(it.ball ? 'ピン（玉継ぎ手）' : 'ピン（ちょうつがい）');
    const nm = ref => { const o = labPos(s, ref); return ref.kind === 'anchor' ? '空間に固定した点' : o ? (o.rod ? '重さのある棒' : { ball: '球', box: '物体（箱）', wheel: '動滑車' }[o.shape] || '物体') + `（${fmt(o.m, 3)} kg）` : '？'; };
    box.append(h('p', { class: 'note', text: `${nm(it.a)} と ${nm(it.b)} を 1 点でつないでいます（摩擦のない軸）。` }));
    box.append(seg('回り方', [{ label: '軸のまわりだけ', value: false }, { label: 'どの向きにも', value: true }], !!it.ball, v => {
      labPush(); if (v) it.ball = true; else { delete it.ball; const A = labPos(s, it.a), B = labPos(s, it.b), P = labJPoint(s, it); const loc = (o, r, q) => (labJ3Rot(o, r) ? qrot(qinv(o.qt), q[0], q[1], q[2]) : q); it.ax = loc(A, it.a, [0, 0, 1]); it.axb = loc(B, it.b, [0, 0, 1]); }
      R.ver++; R.dirty = true; inspector();
    }));
    box.append(h('p', { class: 'note', text: it.ball ? '玉継ぎ手：つないだ点のまわりに、どの向きにも回れます。' : 'ちょうつがい：軸（つないだときに作業面に垂直だった軸。物体といっしょに向きが変わる）のまわりにだけ回れます。2D のピンと同じ動きです。' }));
    const bx = h('button', { type: 'button', class: 'btn small', text: 'ピンを外す' });
    bx.onclick = () => { labPush(); labDelete({ kind: 'joint', id: it.id }); select(null); };
    box.append(h('div', { class: 'actions' }, bx));
  } else if (kind === 'body' && it.soft) {
    title('柔らかい物体（ゴムまり）');
    const all = s.bodies.filter(b => b.soft === it.soft), Mt = all.reduce((a, b) => a + b.m, 0);
    box.append(seg('細かさ（玉の数。細かいほど形がなめらかで、計算は重い）', [{ label: 'ふつう（43 個）', value: false }, { label: '細かい（163 個・重い）', value: true }], !!(all.find(b => b.softR) || it).softF, v => { labPush(); const c = labSoftRemake(s, all.find(b => b.softR) || it, v); R.ver++; select({ kind: 'body', id: c.id }); }));
    add({ key: 'softM', label: `全体の質量（玉 ${all.length} 個に等しく分ける）`, sym: 'M', unit: 'kg', min: 0.01, max: 50, log: true, step: 0.001 }, Mt, v => { for (const b of all) b.m = v / all.length; });
    add({ key: 'softK', label: '硬さ（形を保つ力の強さ。全体をばね定数で表したもの）', sym: 'K', unit: 'N/m', min: 200, max: 50000, log: true, step: 1 }, (all.find(b => b.softR) || it).softK || 6000, v => { (all.find(b => b.softR) || it).softK = v; });
    add({ key: 'softC', label: '中の減衰（0 なら熱にならない完全な弾性体。大きいほど、つぶれたときに熱になり、表面の揺れも早く止まる）', sym: 'ζ', unit: '', min: 0, max: 1, step: 0.01 }, (all.find(b => b.softR) || it).softC ?? 0.15, v => { (all.find(b => b.softR) || it).softC = v; });
    add({ key: 'softMu', label: '表面の摩擦係数', sym: 'μ', unit: '', min: 0, max: 1.5, step: 0.01 }, it.mu, v => { for (const b of all) { b.mu = v; b.muk = undefined; } });
    add({ key: 'softE', label: '玉のはね返り係数（ぶつかったときの、玉ごとの反発）', sym: 'e', unit: '', min: 0, max: 1, step: 0.01 }, it.e, v => { for (const b of all) b.e = v; });
    add({ key: 'z', label: '奥行き（z）', sym: 'z', unit: 'm', min: -ZW - 1, max: ZW + 1, step: 0.05 }, it.z, v => { const d = v - it.z; for (const b of all) { b.z += d; if (!s.t) labMarkInitial(b); } });
    box.append(h('p', { class: 'note', text: '小さな玉を球面にならべ、もとの形にもどろうとする力でまとめたモデルです。ぶつかるとつぶれ、その力にたくわえられたエネルギーでもとの形にもどります（硬さが小さいほど大きくつぶれます）。減衰があると、その分が熱になります。止めているときにドラッグすると全体が、再生中は 1 つの玉だけが動きます（つまんで引っぱれます）。' }));
  } else if (kind === 'body') {
    title(it.fixed ? '固定した物体（電荷）' : it.att ? '取り付け具（糸・ばね・棒をつなぐ点）' : it.rod ? '重さのある棒' : it.chain ? '鎖（重さのある糸）の玉' : it.trolley ? '台車' : { ball: '球', box: '物体（箱）', wheel: '動滑車', cyl: '円柱' }[it.shape] || '球');
    if (it.chain) {
      const all = s.bodies.filter(b => b.chain === it.chain), Mt = all.reduce((a, b) => a + b.m, 0);
      add({ key: 'chainM', label: `鎖全体の質量（玉 ${all.length} 個に等しく分ける）`, sym: 'M', unit: 'kg', min: 0.005, max: 50, log: true, step: 0.001 }, Mt, v => { for (const b of s.bodies) if (b.chain === it.chain) b.m = v / all.length; });
      box.append(h('p', { class: 'note', text: '鎖は小さな玉を短い糸でつないだものです。端の糸を選んで取り除くと、その端が自由になります。' }));
    }
    box.append(seg('形', [{ label: '球', value: 'ball' }, { label: '箱', value: 'box' }, { label: '円柱', value: 'cyl' }, { label: '動滑車', value: 'wheel' }], it.shape, v => { labPush(); it.shape = v; if (v === 'cyl') { it.rigid = true; if (!(it.hl > 0)) it.hl = it.r * 0.6; } it.qt = qaxis(0, 0, 1, 0); R.ver++; R.dirty = true; inspector(); }));
    add({ key: 'm', label: '質量', sym: 'm', unit: 'kg', min: 0.001, max: 1000, log: true, step: 0.001 }, it.m, v => { it.m = v; });
    if (!it.fixed && !it.att) add({ key: 'cs', label: '比熱（物質で決まる。鉄 450・アルミニウム 900・木 1700・水 4200）', sym: 'c', unit: 'J/(kg·K)', min: 100, max: 5000, log: true, step: 1 }, labCs(it), v => { it.cs = v; });
    if (!it.fixed && !it.att && it.shape !== 'box') add({ key: 'crr', label: '転がり抵抗の係数（0 で抵抗なし。タイヤとアスファルトで 0.01 くらい）', sym: 'C_rr', unit: '', min: 0, max: 0.3, step: 0.001 }, it.crr || 0, v => { it.crr = v || undefined; });
    if (R.p.ra > 0 && !it.fixed && !it.att) add({ key: 'cd', label: `抗力係数（形で決まる数。${{ box: '箱', cyl: '円柱', wheel: '円柱' }[it.shape] || '球'}のめやす ${LAB_CD[it.shape] || 0.47}）`, sym: 'C_d', unit: '', min: 0.05, max: 2, step: 0.01 }, labCd(it), v => { it.cd = v; });
    addS({ key: 'r', label: it.shape === 'box' ? 'たての長さの半分' : '半径', sym: 'r', unit: 'm', min: 0.03, max: 1.5, step: 0.01 }, it.r, v => { it.r = v; if (it.trolley) labTrolleyFit(s, it, R.playing || s.t > 0); });
    if (it.shape === 'cyl') addS({ key: 'hl', label: '長さの半分（軸の向き。はじめは手前向き）', sym: 'h', unit: 'm', min: 0.01, max: 2, step: 0.01 }, labCylH(it), v => { it.hl = v; });
    if (it.shape === 'box') add({ key: 'asp', label: '横の長さ（たての何倍か。1 以外は剛体として形どおりに当たる）', min: 0.2, max: 12, step: 0.05 }, it.asp || 1, v => { it.asp = v; if (it.trolley) { labTrolleyFit(s, it, R.playing || s.t > 0); R.ver++; } if (v !== 1 && !it.rigid) { it.rigid = true; it.wv = [0, 0, 0]; } });
    if (it.shape !== 'wheel' && !it.tire && !it.chain && !it.rod && !it.att && !labIsWheel(s, it)) {
      box.append(check('中空（中に物を入れられる殻）', !!(it.hollow > 0), v => { labPush(); if (v) it.hollow = Math.min(0.04, it.r * 0.3); else delete it.hollow; if (it.trolley) labTrolleyFit(s, it, R.playing || s.t > 0); R.ver++; R.dirty = true; inspector(); }));
      if (it.hollow > 0) {
        addS({ key: 'hollow', label: '殻の厚み', sym: 't', unit: 'm', min: 0.005, max: Math.max(0.01, (it.shape === 'box' ? Math.min(labHX(it), labHY(it), labHZ(it)) : it.shape === 'cyl' ? Math.min(it.r, labCylH(it)) : it.r) * 0.9), step: 0.005 }, it.hollow, v => { it.hollow = v; });
        box.append(h('p', { class: 'note', text: `殻の中に物体を置くと、殻の内側の面に当たります（殻は半透明で表示）。慣性モーメントは殻として計算しています。` }));
      }
    }
    addS({ key: 'q', label: '電荷', sym: 'q', unit: 'μC', min: -1000, max: 1000, step: 1 }, it.q, v => { it.q = v; });
    zCtl(it, '奥行き（はじめの位置 z）');
    if (!it.fixed) {
      add({ key: 'vx', label: '初速度の x 成分', sym: 'v<sub>x</sub>', unit: 'm/s', min: -10, max: 10, step: 0.1 }, it.vx0, v => { it.vx0 = v; if (!R.playing) it.vx = v; });
      add({ key: 'vy', label: '初速度の y 成分', sym: 'v<sub>y</sub>', unit: 'm/s', min: -10, max: 10, step: 0.1 }, it.vy0, v => { it.vy0 = v; if (!R.playing) it.vy = v; });
      add({ key: 'vz', label: '初速度の z 成分（手前向きが正）', sym: 'v<sub>z</sub>', unit: 'm/s', min: -10, max: 10, step: 0.1 }, it.vz0, v => { it.vz0 = v; if (!R.playing) it.vz = v; });
      add({ key: 'e', label: 'はね返り係数', sym: 'e', min: 0, max: 1, step: 0.05 }, it.e, v => { it.e = v; });
      fricSliders(box, it, '（床・コースとの間）', tagf);
      box.append(seg('扱い方', [{ label: '質点（大きさを考えない）', value: false }, { label: '剛体（回転する）', value: true }], !!it.rigid, v => { labPush(); it.rigid = v; it.wv = [0, 0, 0]; if (!v && it.shape !== 'box') it.qt = qaxis(0, 0, 1, 0); if (v) { it.ang0 = it.ang0 || 0; } R.ver++; R.dirty = true; inspector(); }));
      if (it.rigid && it.shape === 'box') add({ key: 'ang0', label: 'はじめの傾き（z 軸のまわり）', sym: 'θ', unit: '°', min: -45, max: 45, step: 1 }, Math.round((it.ang0 || 0) / DEG), v => { it.ang0 = v * DEG; if (!R.playing && !s.t) { it.qt = qaxis(0, 0, 1, it.ang0); it.qt0 = it.qt.slice(); it.wv = [0, 0, 0]; } });
      if (it.rigid) box.append(h('p', { class: 'note', text: it.shape === 'box' ? '剛体の箱は、角で床や斜面に触れ、回転したり倒れたりします（立体の回転を計算します）。' : '剛体の球は、摩擦があると転がります（中身のつまった球：I = 2mr²/5）。転がるぶん、すべるときより遅くなります。' }));
      else box.append(h('p', { class: 'note', text: '質点は回転しないので、ぶつかった瞬間には面に沿った速さを変えずにはね返ります（摩擦は、面に触れ続けてすべるときにはたらきます）。床で転がったり、ぶつかって回転が変わったりするようすは「剛体」で調べられます。' }));
      chk('軌跡を残す', it.tr, v => { it.tr = v; if (!v) it.trail = []; });
    }
    chk('この物体を固定する', it.fixed, v => { it.fixed = v; it.vx = it.vy = it.vz = 0; R.ver++; inspector(); });
    if (s.links.some(l => labCgEnds(s, l) && labCgEnds(s, l).B === it)) cgControls(box);
    if (it.shape === 'wheel') box.append(h('p', { class: 'note', text: '糸の道具で、端 → この動滑車 → … の順にクリックすると、糸がこの滑車の下を通ります。' }));
  } else if (kind === 'link') {
    const nv = it.via ? it.via.length : 0, cur = labLinkLen(s, it);
    title({ spring: 'ばね', string: nv ? `糸（滑車 ${nv} 個にかけた糸）` : '糸', rod: '軽い棒' }[it.type]);
    if ((it.type === 'rod' || (it.type === 'string' && !nv)) && !it.cg) {
      const bm = h('button', { type: 'button', class: 'btn small', text: it.type === 'rod' ? '重さのある棒にする' : '重さのある糸（鎖）にする' });
      bm.onclick = () => { labPush(); const b = it.type === 'rod' ? labRodToBody(s, it, 0.5) : labStringToChain(s, it, 0.2); R.ver++; R.dirty = true; if (b) select({ kind: 'body', id: b.id }); toast(it.type === 'rod' ? '質量 0.5 kg の棒にしました。両端はピンでつながっています（ピンを外すと端が自由になります）' : '質量 0.2 kg の鎖にしました。端の糸を取り除くと、その端が自由になります'); };
      box.append(h('div', { class: 'actions' }, bm));
    }
    add({ key: 'L0', label: it.type === 'spring' ? '自然の長さ' : it.cg ? '長さ（重心を下げたとき）' : '長さ', sym: 'L', unit: 'm', min: labStringMin(s, it), max: Math.max(8, Math.ceil(Math.max(cur, it.L0) * 1.5)), step: 0.05 }, it.cg ? it.Lb : it.L0, v => { it.Lb = v; it.L0 = it.cg && it._up ? Math.max(0.1, v - it.dl) : v; });
    if (it.type !== 'spring') {
      const ends = [labPos(s, it.a), labPos(s, it.b)], fixedEnd = ends.map((E, i) => ([it.a, it.b][i].kind !== 'body' || (E && E.fixed)));
      if (fixedEnd[0] !== fixedEnd[1]) {
        chk('物体の重心の高さを変えられるようにする（ブランコに乗った人など）', !!it.cg, v => { if (v) { it.Lb = it._up ? it.Lb : it.L0; it.cg = true; it.dl = it.dl ?? 0.3; it._up = false; } else { if (it.cg) labCgSet(s, R.p, it, false); delete it.cg; } inspector(); });
        if (it.cg) {
          add({ key: 'dl', label: '重心を上げる高さ', sym: 'h', unit: 'm', min: 0.02, max: 1, step: 0.01 }, it.dl, v => { const up = it._up; if (up) labCgSet(s, R.p, it, false); it.dl = Math.min(v, it.Lb - 0.1); if (up) labCgSet(s, R.p, it, true); });
          box.append(seg('重心の切りかえ方', [{ label: 'ボタンで', value: 'manual' }, { label: '振れに合わせて', value: 'swing' }, { label: 'その逆', value: 'rev' }, { label: '一定の周期で', value: 'period' }], it.cgm || 'manual', v => { labPush(); it.cgm = v; it._vy = undefined; inspector(); }));
          if (it.cgm === 'period') {
            add({ key: 'cgT', label: '上げ下げの周期（前半に上げ、後半に下げる）', sym: 'T', unit: 's', min: 0.1, max: 10, step: 0.01 }, it.cgT ?? 2, v => { it.cgT = v; });
            add({ key: 'cgP', label: '時刻 0 での位相', sym: 'φ', unit: '°', min: 0, max: 345, step: 15 }, it.cgP || 0, v => { it.cgP = v; });
            const Lm = it.Lb - it.dl / 2, Tp = TAU * Math.sqrt(Lm / Math.max(0.01, R.p.g || 9.8));
            box.append(h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn small', text: `振り子の周期の半分（${fmt(Tp / 2, 3)} s）にする`, onclick: () => { labPush(); it.cgT = +(Tp / 2).toFixed(3); inspector(); } })));
          }
          box.append(h('p', { class: 'note', text: { manual: '下のボタン（実験台の左上にもあります）を押した瞬間に、重心が上下します。', swing: '最下点を通るときに重心を上げ、振れの端で下げます（ブランコのこぎ方）。振れがだんだん大きくなります。', rev: '最下点で下げ、端で上げます。振れがだんだん小さくなります。', period: '振れとは関係なく、周期 T で重心を上げ下げします。T を振り子の周期の半分にすると、振れが大きくなっていきます（パラメーター励振）。' }[it.cgm || 'manual'] }));
          cgControls(box);
        }
      }
    }
    if (it.type === 'spring') {
      add({ key: 'k', label: 'ばね定数', sym: 'k', unit: 'N/m', min: 1, max: 500, log: true, step: 1 }, it.k, v => { it.k = v; });
      add({ key: 'c', label: '減衰（摩擦のようにはたらく）', sym: 'c', unit: 'kg/s', min: 0, max: 5, step: 0.05 }, it.c || 0, v => { it.c = v; });
    }
    box.append(h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn small', text: it.type === 'spring' ? 'いまの長さを自然の長さにする' : 'いまの長さにする（ぴんと張る）', onclick: () => { labPush(); it.L0 = Math.max(0.1, +labLinkLen(s, it).toFixed(3)); it.Lb = it.L0; R.dirty = true; inspector(); } })));
    if (it.type === 'string') box.append(h('p', { class: 'note', text: '糸はのび縮みせず、たるむことはあっても長さ L より長くはなりません。滑車は軽く、なめらかに回るものとします。滑車の面は xy 平面に平行です。' }));
  } else if (kind === 'pulley') {
    title('定滑車');
    add({ key: 'pr', label: '半径', sym: 'r', unit: 'm', min: 0.1, max: 0.6, step: 0.01 }, it.r, v => { it.r = v; });
    zCtl(it);
    box.append(seg('支えの向き', [{ label: '上', value: 'up' }, { label: '下', value: 'down' }, { label: '左', value: 'left' }, { label: '右', value: 'right' }], it.mount, v => { labPush(); it.mount = v; }));
    box.append(h('p', { class: 'note', text: '糸の道具で「端 → この滑車 → もう一方の端」の順にクリックすると、糸をかけられます。ドラッグで動かせます。' }));
  } else if (kind === 'seg') {
    title(it.belt !== undefined ? 'ベルトコンベア' : '直線のコース（床・斜面）');
    if (it.belt !== undefined) add({ key: 'belt', label: 'ベルトの速さ（負なら逆向き）', sym: 'u', unit: 'm/s', min: -5, max: 5, step: 0.1 }, it.belt, v => { it.belt = v; });
    fricSliders(box, it, '', tagf);
    add({ key: 'th', label: '傾きの角（まん中を中心に回す）', sym: 'θ', unit: '°', min: 0, max: 90, step: 1 }, +segAngle(it).toFixed(1), v => { segRotate(it, v); });
    crsCtl(it, add, box, 'seg');
    add({ key: 'ry', label: '向き（真上から見て、縦の軸のまわりに回す）', sym: 'ψ', unit: '°', min: -180, max: 180, step: 1 }, it.ry || 0, v => { if (it.pvx === undefined) it.pvx = (it.x1 + it.x2) / 2; it.ry = v || undefined; R.ver++; });
    zCtl(it);
    add({ key: 'd', label: '幅（奥行き方向）', sym: 'w', unit: 'm', min: 0.2, max: 2 * ZW, step: 0.1 }, it.d, v => { it.d = v; });
    box.append(h('p', { class: 'note', text: '端の白い丸をドラッグしても、傾きや長さを変えられます。上にのっている物体は、いっしょに回ります。幅をこえると、物体は横から落ちます。' }));
    add({ key: 'sig', label: '一様に帯電させる（1 m² あたりの電気量。0 で帯電なし）', sym: 'σ', unit: 'μC/m²', min: -100, max: 100, step: 0.5 }, it.sig || 0, v => { it.sig = v || undefined; R.ver++; });
    if (it.sig) box.append(h('p', { class: 'note', text: '板の面全体に、電荷が一様に分布しているとします（＋は赤、−は青）。＋と−の板を向かい合わせると、間にほぼ一様な電場ができます（平行板コンデンサー）。' }));
  } else if (kind === 'curve') {
    title(it.mvM ? '動く台（曲線の面）' : '曲線のコース');
    if (!it.rev) chk('動く台にする（床の上を左右になめらかに動く。面との摩擦はなし）', !!it.mvM, v => { if (v) { it.mvM = it.mvM || 2; it.mvV0 = 0; it.mvV = 0; it.mvX = 0; } else { delete it.mvM; delete it.mvV; delete it.mvV0; it.mvX = 0; } R.ver++; inspector(); });
    if (it.mvM) {
      add({ key: 'mvM', label: '台の質量', sym: 'M', unit: 'kg', min: 0.01, max: 100, log: true, step: 0.01 }, it.mvM, v => { it.mvM = v; });
      add({ key: 'mvV0', label: '台の初速度（右向きが正）', sym: 'V', unit: 'm/s', min: -5, max: 5, step: 0.1 }, it.mvV0 || 0, v => { it.mvV0 = v; if (!R.playing && !s.t) it.mvV = v; });
      box.append(check('上下にも動く（重力で落ち、床で止まる）', !!it.mvFall, v => { labPush(); it.mvFall = v; it.mvVy = 0; if (!v) { delete it.mvRot; it.mvAng = 0; it.mvW = 0; it._rb = null; } R.ver++; inspector(); }));
      box.append(check('回転もする（立体の剛体として、どの向きにも傾く・転がる。床やコースとの摩擦あり）', !!it.mvRot, v => { labPush(); if (v) { it.mvRot = true; it.mvFall = true; } else delete it.mvRot; it.mvAng = 0; it.mvW = 0; it._rb = null; R.ver++; inspector(); }));
      if (cartRot(it)) {
        add({ key: 'mvMu', label: '台と床・コースの摩擦係数', sym: 'μ', unit: '', min: 0, max: 1, step: 0.05 }, it.mvMu ?? 0.4, v => { it.mvMu = v; });
        add({ key: 'mvE', label: '台がぶつかるときのはね返り係数', sym: 'e', unit: '', min: 0, max: 1, step: 0.05 }, it.mvE ?? 0.3, v => { it.mvE = v; });
        add({ key: 'mvW0', label: '台のはじめの角速度（z 軸のまわり、手前から見て反時計回りが正）', sym: 'ω_0', unit: 'rad/s', min: -20, max: 20, step: 0.1 }, it.mvW0 || 0, v => { it.mvW0 = v; if (!R.playing && !s.t) it.mvW = v; });
        box.append(h('p', { class: 'note', text: `台の断面（曲線・側面・底）を奥行き ${fmt(it.d, 3)} m だけのばした立体を、一様な剛体と考えて重心と慣性モーメントを求めています（z 軸のまわり ${fmt(c3(it).Ib[2][2], 3)} kg·m²）。床・コース・ほかの台や物体と形どおりにぶつかり、どの向きにも傾いたり転がったりします。` }));
      }
      if (!it.mvFall) box.append(check('タイヤをかく（見た目だけ。動き方は同じ）', !it.noWheels, v => { labPush(); if (v) delete it.noWheels; else it.noWheels = true; R.ver++; }));
    } else fricSliders(box, it, '', tagf);
    if (it.mvM) crsCtl(it, add, box, 'curve');
    if (!it.mvM) {
      chk('縦の軸のまわりに回して曲面にする（お椀・じょうご・ドームなど）', !!it.rev, v => { if (v) { it.rev = true; if (it.ax === undefined) it.ax = +crvPv(it)[0].toFixed(2); } else delete it.rev; R.ver++; inspector(); });
      crsCtl(it, add, box, 'curve');
      if (it.rev) {
        const xs = it.pts.map(q => q[0]);
        add({ key: 'ax', label: '回す軸の位置（この x を通る縦の線）', sym: 'x', unit: 'm', min: +(Math.min(...xs) - 1).toFixed(1), max: +(Math.max(...xs) + 1).toFixed(1), step: 0.05 }, it.ax ?? crvPv(it)[0], v => { it.ax = v; R.ver++; });
        box.append(h('p', { class: 'note', text: '曲線のうち、軸より右の部分を、縦の軸のまわりに 1 回転させた面になります。ふちの白い丸で断面の形を変えられます。' }));
      } else add({ key: 'ry', label: '向き（真上から見て、縦の軸のまわりに回す）', sym: 'ψ', unit: '°', min: -180, max: 180, step: 1 }, it.ry || 0, v => { if (it.pvx === undefined) it.pvx = crvPv(it)[0]; it.ry = v || undefined; R.ver++; });
    }
    if (!it.mvM) {
      chk(it.rev ? 'くぼみに水がたまる' : 'くぼみに水がたまる（奥行きの両はしに透明な壁があるとする）', !it.noWater, v => { if (v) delete it.noWater; else { it.noWater = true; delete it.wl0; } it._pool = null; it._pg = null; R.ver++; inspector(); });
      if (!it.noWater) {
        const g = poolGeom(it);
        if (g && g.ok) add({ key: 'wl0', label: 'はじめの水の深さ（いちばん低い所から）', sym: 'h', unit: 'm', min: 0, max: +(g.hmax - g.ymin).toFixed(2), step: 0.01 }, it.wl0 || 0, v => { it.wl0 = v || undefined; if (!R.playing && !s.t) it._pool = null; });
        else box.append(h('p', { class: 'note', text: 'この形には水がたまるくぼみがありません。' }));
      }
    }
    zCtl(it);
    if (!it.rev || it.mvM) add({ key: 'd', label: '幅（奥行き方向）', sym: 'w', unit: 'm', min: 0.2, max: 2 * ZW, step: 0.1 }, it.d, v => { it.d = v; });
    box.append(h('p', { class: 'note', text: '白い丸をドラッグすると形を変えられます。線の部分をドラッグすると、コース全体が動きます。選んだときに出る輪をドラッグすると、向きや傾きを変えられます。' }));
    const bSm = h('button', { type: 'button', class: 'btn small', text: 'なめらかにする', onclick: () => { labPush(); const P = it.pts; it.pts = P.map((q, i) => (i === 0 || i === P.length - 1 ? q : [(P[i - 1][0] + 2 * q[0] + P[i + 1][0]) / 4, (P[i - 1][1] + 2 * q[1] + P[i + 1][1]) / 4])); R.dirty = true; } });
    const bFl = h('button', { type: 'button', class: 'btn small', text: '左右を反転', onclick: () => { labPush(); const xs = it.pts.map(q => q[0]), cx = (Math.min(...xs) + Math.max(...xs)) / 2; it.pts = it.pts.map(([x, y]) => [2 * cx - x, y]).reverse(); R.dirty = true; } });
    box.append(h('div', { class: 'actions' }, bSm, bFl));
    const scl = (fx, fy) => () => { labPush(); const xs = it.pts.map(q => q[0]), ys = it.pts.map(q => q[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = Math.min(...ys); it.pts = it.pts.map(([x, y]) => [+(cx + (x - cx) * fx).toFixed(4), +(cy + (y - cy) * fy).toFixed(4)]); R.dirty = true; };
    const mk = (t, fx, fy) => h('button', { type: 'button', class: 'btn small', text: t, onclick: scl(fx, fy) });
    box.append(h('p', { class: 'note', text: '大きさ（10 % ずつ。左右はまん中、上下はいちばん下を基準にします）' }), h('div', { class: 'actions' }, mk('大きく', 1.1, 1.1), mk('小さく', 1 / 1.1, 1 / 1.1), mk('横に伸ばす', 1.1, 1), mk('横に縮める', 1 / 1.1, 1), mk('高くする', 1, 1.1), mk('低くする', 1, 1 / 1.1)));
  } else if (kind === 'rail') {
    title('導体棒とレール');
    box.append(check('名前のタグを出す', !it.notag, v => { labPush(); it.notag = v ? undefined : true; R.dirty = true; }));
    add({ key: 'ang', label: 'レールの傾き', sym: 'θ', unit: '°', min: 0, max: 90, step: 1 }, it.ang, v => { it.ang = v; });
    add({ key: 'w', label: '導体棒の長さ（レールの間隔）', sym: 'l', unit: 'm', min: 0.3, max: 2, step: 0.05 }, it.w, v => { it.w = v; });
    add({ key: 'R', label: '抵抗', sym: 'R', unit: 'Ω', min: 0.1, max: 20, step: 0.1 }, it.R, v => { it.R = v; });
    add({ key: 'm', label: '導体棒の質量', sym: 'm', unit: 'kg', min: 0.01, max: 1, step: 0.01 }, it.m, v => { it.m = v; });
    add({ key: 'len', label: 'レールの長さ', sym: 'L', unit: 'm', min: 1, max: 6, step: 0.1 }, it.len, v => { it.len = v; it.s = Math.min(it.s, v - 0.1); it.s0 = Math.min(it.s0, v - 0.1); });
    add({ key: 'rs', label: '導体棒のはじめの位置（レールに沿って）', sym: 's', unit: 'm', min: 0.15, max: 6, step: 0.05 }, it.s0, v => { it.s0 = Math.min(v, it.len - 0.1); if (!R.playing) { it.s = it.s0; it.u = 0; } });
    zCtl(it);
    box.append(h('p', { class: 'note', text: 'レールは xy 平面に平行です。誘導起電力には、磁場の z 成分（レールの面に垂直な成分）だけがはたらきます。磁場の強さは「環境」で変えます。' }));
  } else if (kind === 'tank') {
    title('水槽');
    box.append(check('名前のタグを出す', !it.notag, v => { labPush(); it.notag = v ? undefined : true; R.dirty = true; }));
    box.append(check('水を流体として計算する（流れ・波・しぶき。計算が重くなります）', !!it.fl, v => { labPush(); it.fl = v || undefined; R.dirty = true; inspector(); }));
    if (it.fl) box.append(seg('水の細かさ（細かいほど正確でなめらか。計算は重い）', [{ label: '粗い', value: 1 }, { label: 'ふつう', value: 2 }, { label: '細かい', value: 3 }], R.p.flres || 2, v => { labPush(); R.p.flres = v; R.dirty = true; }));
    add({ key: 'tw', label: '幅', sym: 'w', unit: 'm', min: 0.6, max: 6, step: 0.1 }, it.w, v => { it.w = v; });
    add({ key: 'th', label: '高さ', sym: 'h', unit: 'm', min: 0.4, max: 4, step: 0.1 }, it.h, v => { it.h = v; it.lvl = Math.min(it.lvl, v); it.lvl0 = Math.min(it.lvl0, v); });
    add({ key: 'td', label: '奥行き', sym: 'd', unit: 'm', min: 0.3, max: 2 * ZW, step: 0.1 }, it.d, v => { it.d = v; });
    add({ key: 'lvl', label: 'はじめの水の深さ', sym: 'h<sub>0</sub>', unit: 'm', min: 0, max: 4, step: 0.05 }, it.lvl0, v => { it.lvl0 = Math.min(v, it.h); if (!R.playing) it.lvl = it.lvl0; });
    add({ key: 'rho', label: '液体の密度（水 1000・海水 1030・油 900）', sym: 'ρ', unit: 'kg/m³', min: 100, max: 3000, step: 10 }, it.rho, v => { it.rho = v; });
    add({ key: 'cd', label: '水の抵抗の強さ', sym: 'C', min: 0, max: 2, step: 0.05 }, it.cd, v => { it.cd = v; });
    add({ key: 'hole', label: '側面の下の穴の面積（0 で穴なし）', sym: 'a', unit: 'cm²', min: 0, max: 200, step: 5 }, it.hole, v => { it.hole = v; });
    zCtl(it, '奥行きの中心（z）');
    box.append(h('p', { class: 'note', text: '水面は平らで、物体は押しのけた液体の重さに等しい浮力 ρVg を受けます（球は球、箱は直方体として、水につかった部分の体積 V を求めます）。穴からは v = √(2gh) の速さで水が出ます。' }));
  } else if (kind === 'gate') {
    title(`光電門 ${it.nm}`);
    box.append(check('名前のタグを出す', !it.notag, v => { labPush(); it.notag = v ? undefined : true; R.dirty = true; }));
    add({ key: 'gL', label: '光の線の長さ', sym: 'L', unit: 'm', min: 0.1, max: 3, step: 0.05 }, it.L, v => { it.L = v; });
    add({ key: 'gang', label: '光の線の傾き（水平から。90° で縦）', unit: '°', min: 0, max: 90, step: 5 }, it.ang, v => { it.ang = v; });
    add({ key: 'gry', label: '光の線の向き（真上から見て。0° で左右、90° で奥行き）', unit: '°', min: 0, max: 175, step: 5 }, it.ry || 0, v => { it.ry = v; });
    zCtl(it);
    box.append(seg('物体が通ったら', [{ label: '止めない', value: '' }, { label: '一時停止', value: 'out' }], it.stop || '', v => { labPush(); it.stop = v || undefined; }));
    box.append(h('p', { class: 'note', text: '光の線を物体がさえぎり始めた時刻と、さえぎっていた時間（遮光時間）を記録します。物体の幅と遮光時間から速さを、2 つの光電門を通った時刻の差から平均の速さや加速度を求められます。ドラッグで動かせます。' }));
    const ev = it.ev || [];
    if (ev.length) {
      const tb = h('table', { class: 'data' }, h('thead', {}, h('tr', {}, h('th', { text: '#' }), h('th', { html: 'さえぎり始めた時刻<br><i>t</i><span class="unit">〔s〕</span>' }), h('th', { html: '遮光時間<br>Δ<i>t</i><span class="unit">〔s〕</span>' }))));
      const body = h('tbody');
      ev.slice(-12).forEach((e, k) => body.append(h('tr', {}, h('td', { text: String(ev.length - Math.min(12, ev.length) + k + 1) }), h('td', { text: fmtFix(e.t0, 4) }), h('td', { text: e.t1 === null ? '（通過中）' : fmtFix(e.t1 - e.t0, 4) }))));
      tb.append(body); box.append(h('div', { class: 'tbl-wrap' }, tb));
      box.append(h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn small quiet', text: '記録を消す', onclick: () => { it.ev = []; inspector(); } })));
    } else box.append(h('p', { class: 'note', text: 'まだ記録はありません。再生して物体を通すと、ここに表がたまります。' }));
  } else if (kind === 'faucet') {
    title('蛇口');
    box.append(check('名前のタグを出す', !it.notag, v => { labPush(); it.notag = v ? undefined : true; R.dirty = true; }));
    add({ key: 'rate', label: '流量（1 秒あたりに出る水）', sym: 'Q', unit: 'L/s', min: 0, max: 100, step: 1 }, it.rate, v => { it.rate = v; });
    chk('水を出す', it.on, v => { it.on = v; });
    {
      const under = R.s.tanks.some(t => flFeeds(t, Object.assign({}, it, { fl: true })));
      box.append(check('出た水を口から流体として計算する（計算が重くなります）', !!it.fl, v => { labPush(); it.fl = v || undefined; R.dirty = true; inspector(); }));
      if (it.fl) {
        box.append(seg('水の細かさ（細かいほど正確でなめらか。計算は重い）', [{ label: '粗い', value: 1 }, { label: 'ふつう', value: 2 }, { label: '細かい', value: 3 }], R.p.flres || 2, v => { labPush(); R.p.flres = v; R.dirty = true; }));
        box.append(h('p', { class: 'note', text: under ? '真下の水槽の水といっしょに計算します。' : '蛇口のまわり（たて・横 1.6 m、床まで）を流体として計算します。床に落ちた水は広がり、その範囲の外へ出た水や、水槽・コース・曲面などに入った水は、ふつうの水滴にもどります。球・箱・円柱には流体として当たります。' }));
      }
    }
    zCtl(it);
    box.append(h('p', { class: 'note', text: it.fl ? '口から出た水を流体として計算します。落ちながら速くなって細くなり、水面や物体に当たると広がります。ドラッグで動かせます。' : '水は放物運動をして落ち、水槽に入ると水が増えます（流体として計算する水槽では、入ったところから流体になります）。物体に当たると、水の運動量の分だけ押します。ドラッグで動かせます。' }));
  } else if (kind === 'fsurf') {
    title('自由曲面');
    const pk = R.fsPt && R.fsPt.id === it.id && R.fsPt.i < it.nx * it.nz ? R.fsPt.i : -1;
    box.append(h('p', { class: 'note', text: pk >= 0 ? '選んだ点（オレンジ）は、矢印で x・y・z のどの向きにも動かせます。点を横に動かすと、トンネルやオーバーハングのように重なる形も作れます。面のほかの所をクリックすると、面全体の移動にもどります。' : '白い点（制御点）をドラッグすると上下に動きます。点をクリックして選ぶと、矢印で横にも動かせます。輪をドラッグすると真上から見た向きが変わります。' }));
    if (pk >= 0) add({ key: 'fh', label: `選んだ点（${pk % it.nx + 1} 列 ${Math.floor(pk / it.nx) + 1} 行）の高さ`, sym: 'y', unit: 'm', min: -1, max: LAB_H, step: 0.01 }, it.ps[3 * pk + 1], v => { fsPull(it, pk, [0, v - it.ps[3 * pk + 1], 0]); });
    box.append(slider({ key: 'fsoft', label: 'まわりもなだらかに動かす範囲（0 でその点だけ）', sym: 'r', unit: 'm', min: 0, max: 4, step: 0.1 }, R.fsSoft || 0, v => { R.fsSoft = v; }));
    const pre = (t, k) => h('button', { type: 'button', class: 'btn small', text: t, onclick: () => { labPush(); fsPreset(it, k); R.fsPt = null; R.dirty = true; inspector(); } });
    box.append(h('p', { class: 'note', text: 'ひな形（いまの大きさのまま形を変えます）' }), h('div', { class: 'actions' }, pre('平ら', 'flat'), pre('お椀', 'bowl'), pre('山', 'hill'), pre('鞍形', 'saddle'), pre('波', 'wave'), pre('でこぼこ', 'wave2'), pre('斜面', 'slope'), pre('とい', 'trough'), pre('トンネル', 'tunnel')));
    box.append(h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn small', text: 'なめらかにする', onclick: () => { labPush(); fsSmooth(it); R.dirty = true; inspector(); } })));
    const scl = (a, b) => v => { const k = v / it[a]; for (let q = 0; q < it.nx * it.nz; q++) it.ps[3 * q + b] *= k; it[a] = v; };
    add({ key: 'fw', label: '大きさ（x の向き）', sym: 'a', unit: 'm', min: 1, max: 12, step: 0.1 }, it.w, scl('w', 0));
    add({ key: 'fd', label: '大きさ（z の向き）', sym: 'b', unit: 'm', min: 1, max: 2 * ZW + 2, step: 0.1 }, it.d, scl('d', 2));
    add({ key: 'fnx', label: '制御点の数（x の向き）', sym: 'n_x', unit: '個', min: 3, max: 15, step: 1 }, it.nx, v => { fsResample(it, v, it.nz); R.fsPt = null; R.ver++; });
    add({ key: 'fnz', label: '制御点の数（z の向き）', sym: 'n_z', unit: '個', min: 3, max: 15, step: 1 }, it.nz, v => { fsResample(it, it.nx, v); R.fsPt = null; R.ver++; });
    crsCtl(it, add, box, 'fsurf');
    add({ key: 'ry', label: '向き（真上から見て回す）', sym: 'ψ', unit: '°', min: -180, max: 180, step: 1 }, it.ry || 0, v => { it.ry = v || 0; });
    fricSliders(box, it, '', tagf);
    chk('くぼみに水がたまる', !it.noWater, v => { if (v) delete it.noWater; else { it.noWater = true; delete it.wl0; } it._pools = null; R.ver++; inspector(); });
    if (!it.noWater) add({ key: 'wl0', label: 'はじめの水の深さ（いちばん低いくぼみに入れる）', sym: 'h', unit: 'm', min: 0, max: 3, step: 0.01 }, it.wl0 || 0, v => { it.wl0 = v || undefined; if (!R.playing && !s.t) { it._pools = null; it._wl0done = false; } });
    add({ key: 'sig', label: '一様に帯電させる（1 m² あたりの電気量。0 で帯電なし）', sym: 'σ', unit: 'μC/m²', min: -100, max: 100, step: 0.5 }, it.sig || 0, v => { it.sig = v || undefined; it._qp = null; R.ver++; });
    if (it.sig) box.append(h('p', { class: 'note', text: '面全体に電荷が一様に分布しているとします（＋は赤、−は青）。小さな板に分けて、それぞれの電場を足し合わせて計算します。' }));
  } else if (kind === 'zone') {
    title('電場・磁場の領域');
    box.append(check('名前のタグを出す', !it.notag, v => { labPush(); it.notag = v ? undefined : true; R.dirty = true; }));
    const v3 = (lab, key, arr, unit, mx, st) => ['x', 'y', 'z'].forEach((c, i) => add({ key: key + c, label: `${lab}の ${c} 成分`, sym: `${key}<sub>${c}</sub>`, unit, min: -mx, max: mx, step: st }, arr[i], v => { arr[i] = v; R.ver++; }));
    v3('電場', 'E', it.E, 'V/m', 1000, 1);
    add({ key: 'zf', label: '電場の周波数（0 で一定の電場）', sym: 'f', unit: 'Hz', min: 0, max: 5, step: 0.001 }, it.f, v => { it.f = v; });
    if (it.f) add({ key: 'zph', label: '時刻 0 での位相', sym: 'φ', unit: '°', min: 0, max: 345, step: 15 }, it.ph || 0, v => { it.ph = v; });
    v3('磁場', 'B', it.B, 'T', 5, 0.05);
    const ch = s.bodies.find(b => b.q && !b.fixed), Bres = vlen(it.B) || vlen([R.p.Bx, R.p.By, R.p.Bz]);
    if (ch && Bres) box.append(h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn small', text: '周波数を、球が磁場の中を回る周波数 qB/(2πm) にする', onclick: () => { labPush(); it.f = +Math.abs(ch.q * 1e-6 * Bres / (TAU * ch.m)).toFixed(4); inspector(); } })));
    add({ key: 'zw', label: '幅（x）', unit: 'm', min: 0.1, max: 12, step: 0.05 }, it.w, v => { it.w = v; });
    add({ key: 'zh', label: '高さ（y）', unit: 'm', min: 0.1, max: 8, step: 0.05 }, it.h, v => { it.h = v; });
    add({ key: 'zd', label: '奥行き', unit: 'm', min: 0.1, max: 2 * ZW + 2, step: 0.05 }, it.d, v => { it.d = v; });
    zCtl(it, '奥行きの中心（z）');
    box.append(h('p', { class: 'note', text: '箱の中だけに電場・磁場がはたらきます（環境の一様な場に足し合わされます）。電場は E cos(2πft + φ) で向きが入れかわる交流にできます。' }));
  } else if (kind === 'anchor') {
    title('固定点');
    zCtl(it);
    box.append(h('p', { class: 'note', text: 'ばね・糸・棒の端をつなぐ点です。ドラッグで動かせます。' }));
  }
  box.append(h('div', { class: 'actions' },
    h('button', { type: 'button', class: 'btn small quiet', text: 'この部品を取り除く', onclick: () => { labPush(); labDelete(R.sel); select(null); } }),
    kind === 'body' ? h('button', { type: 'button', class: 'btn small', 'aria-pressed': String(R.follow), text: 'カメラで追う', onclick: e => { R.follow = !R.follow; e.target.setAttribute('aria-pressed', String(R.follow)); } }) : null));
  roBuild();
}
/* 重心を上げる・下げる */
function cgControls(box) {
  const s = R.s, ls = s.links.filter(l => labCgEnds(s, l));
  for (const l of ls) {
    box.append(h('div', { class: 'actions' },
      h('button', { type: 'button', class: 'btn primary small', text: '重心を上げる（立つ）', onclick: () => labCgSet(s, R.p, l, true) }),
      h('button', { type: 'button', class: 'btn small', text: '重心を下げる（しゃがむ）', onclick: () => labCgSet(s, R.p, l, false) })),
      h('p', { class: 'note', text: `押した瞬間に、重心が固定点に向かって ${fmt(l.dl, 2)} m 動きます（糸の長さ ${fmt(l.Lb, 3)} m ⇄ ${fmt(l.Lb - l.dl, 3)} m）。動かしている間に押せます。` }));
  }
}
function cgBar() {
  let bar = stage.querySelector('.lab-cgbar');
  const has = R.s.links.some(l => labCgEnds(R.s, l));
  if (!has) { if (bar) bar.remove(); return; }
  if (bar) return;
  const each = up => () => { for (const l of R.s.links) if (labCgEnds(R.s, l)) labCgSet(R.s, R.p, l, up); };
  bar = h('div', { class: 'lab-cgbar' }, h('button', { type: 'button', class: 'btn small primary', text: '重心を上げる', onclick: each(true) }), h('button', { type: 'button', class: 'btn small', text: '重心を下げる', onclick: each(false) }));
  stage.append(bar);
}

/* ----- いまの値 ----- */
function labEDig(s, p) {
  if (!(s.t > 0) || s._eRef === undefined) { const E = labEnergy(s, p); s._eRef = Math.max(Math.abs(E.tot), Math.abs(E.K) + Math.abs(E.Ug) + Math.abs(E.Us) + Math.abs(E.Ue)); }
  const r = s._eRef; return r > 1e-12 ? clamp(3 - Math.floor(Math.log10(r)), 0, 6) : 2;
}
function readouts() {
  const s = R.s, p = R.p, E = labEnergy(s, p), out = [], it = labGet(s, R.sel), kind = R.sel && R.sel.kind, ED = labEDig(s, p), fE = v => fmtFix(v, ED);
  const v3 = (a, d = 2) => `(${fmtFix(a[0], d)}, ${fmtFix(a[1], d)}, ${fmtFix(a[2], d)})`;
  if (it && kind === 'body') {
    const F = it.fixed ? [0, 0, 0] : labSum(labForceList(s, p, it)), vv = [labVx(it), labVy(it), labVz(it)], v = vlen(vv);
    let Fm = vlen(F); if (v < 0.01 && it.FN && vlen(it.FN) > 0 && Fm < 0.02 * it.m * (p.g || 0)) Fm = 0;   /* 静止摩擦でつりあっているときの小さなずれ */
    out.push(['位置', v3([it.x, it.y, it.z]) + ' m'], ['速度', v3(vv) + ' m/s'], ['速さ', fmt(v) + ' m/s'], ['加速度の大きさ', fmt(Fm / it.m) + ' m/s²'], ['合力の大きさ', fmt(Fm) + ' N'], ['運動エネルギー', fE(labKE(it)) + ' J']);
    if (!it.fixed && it.Qb > 0) out.push(['物体が受け取った熱（はじめから）', fE(it.Qb) + ' J'], ['物体の温度の上がり（はじめから）', fmt(labDT(it)) + ' K']);
    if (p.ra > 0 && !it.fixed) out.push(['動く向きから見た断面積', fmt(labArea(it, v > 1e-9 ? vv.map(x => x / v) : [1, 0, 0])) + ' m²']);
    if (p.floor || p.walls || p.wallsZ || s.segs.length || s.curves.length || s.tanks.length) out.push(['垂直抗力', fmt(vlen(it.FN)) + ' N'], ['摩擦力', fmt(vlen(it.FF)) + ' N']);
    if (s.tanks.length) { const wt = labWater(s, p, it); out.push(['物体の密度', fmt(it.m / labVol(it)) + ' kg/m³'], ['浮力', fmt(wt ? wt.by : 0) + ' N']); }
    if (labRot(it)) out.push(['角速度', v3(it.wv) + ' rad/s']);
  } else if (it && kind === 'rail') {
    const Bn = p.Bz;
    out.push(['導体棒の速さ', fmt(Math.abs(it.u)) + ' m/s'], ['誘導起電力', fmt(Math.abs(it.emf)) + ' V'], ['誘導電流', fmt(Math.abs(it.I)) + ' A'], ['磁場から受ける力', fmt(Math.abs(Bn * it.I * it.w)) + ' N']);
  } else if (it && kind === 'tank') {
    const dp = labDepth(it);
    const fi = it.fl && R.flm && R.flm.info.get(it.id);
    if (it.fl) out.push(['水の深さ（平均）', fi ? fmt(dp) + ' m' : '計算中…'], ['水の体積', fi ? fmt(fi.np * fi.h * fi.h * fi.h / 8 * 1000) + ' L' : '—'], ['水の運動エネルギー', fi ? fE(fi.K) + ' J' : '—'], ['計算に使う水の粒の数', fi ? String(fi.np) : '—']);
    else out.push(['水の深さ', fmt(dp) + ' m'], ['水の体積', fmt(it.lvl * it.w * it.d * 1000) + ' L'], ['底での水圧（大気圧を除く）', fmt(it.rho * p.g * dp / 1000) + ' kPa']);
    if (it.hole > 0) out.push(['穴から出る水の速さ', fmt(it._vout || 0) + ' m/s'], ['穴から出る流量', fmt((it._qout || 0) * 1000) + ' L/s']);
  } else if (it && kind === 'fsurf') {
    let V = 0, n = 0; if (it._pools) for (const B of it._pools.values()) if (B.V > 0) { V += B.V; n++; }
    out.push(['たまった水の量', fmt(V * 1000) + ' L'], ['水のたまっているくぼみ', n + ' か所']);
    if (it.sig) { let A = 0; for (const q of fsPlates(it)) A += q.area; out.push(['面積', fmt(A) + ' m²'], ['全体の電気量', fmt(it.sig * A, 3) + ' μC']); }
  } else if (it && kind === 'curve' && it._pool && it._pg && it._pg.ok) {
    const P = it._pool, g = it._pg;
    out.push(['たまった水の量', fmt(P.V * 1000) + ' L'], ['水の深さ（いちばん低い所から）', fmt(Math.max(0, P.y - g.ymin)) + ' m'], ['ためられる水の深さ', fmt(g.hmax - g.ymin) + ' m'], ['ためられる水の量', fmt(g.Vmax * 1000) + ' L']);
  } else if (it && kind === 'curve' && it.mvM) {
    if (cartRot(it)) {
      const b = c3(it), wl = qrot(qinv(b.qt), b.wv[0], b.wv[1], b.wv[2]), up = qrot(b.qt, 0, 1, 0);
      out.push(['台の重心の速度', v3([b.vx, b.vy, b.vz], 2) + ' m/s'], ['台の角速度', v3(b.wv, 2) + ' rad/s'], ['台の傾き（上向きからのずれ）', fmt(Math.acos(clamp(up[1], -1, 1)) / DEG, 3) + '°'], ['回転の運動エネルギー', fE(0.5 * dot(wl, c3Mul(b.Ib, wl))) + ' J'], ['台の運動エネルギー', fE(c3KE(b)) + ' J']);
    } else {
    out.push(['台の速度（右向きが正）', fmt(it.mvV || 0) + ' m/s']);
    if (it.mvFall) out.push(['台の速度（上向きが正）', fmt(it.mvVy || 0) + ' m/s']);
    out.push(['台の運動エネルギー', fE(cartKE(it)) + ' J']);
    }
    const c = labCOM(s); if (c) out.push(['全体の重心の速度（x）', fmt(c.vx) + ' m/s']);
  } else if (it && kind === 'zone') {
    out.push(['いまの電場', v3(it.E.map(x => x * labZoneK(it, s.t || 0)), 1) + ' V/m']);
    if (it.f) out.push(['電場の周期', fmt(1 / it.f, 4) + ' s']);
    out.push(['電場がした仕事の合計', fE(s.wzone || 0) + ' J']);
  } else if (it && kind === 'faucet') out.push(['流量', fmt(it.on ? it.rate : 0) + ' L/s']);
  else if (it && kind === 'link' && it.type === 'spring') {
    const A = labPos(s, it.a), B = labPos(s, it.b);
    if (A && B) { const d = Math.hypot(B.x - A.x, B.y - A.y, B.z - A.z); out.push(['ばねの伸び', fmt(d - it.L0) + ' m'], ['弾性力の大きさ', fmt(Math.abs(it.k * (d - it.L0))) + ' N']); }
  } else if (it && kind === 'seg') {
    const th = segAngle(it);
    if (it.sig) out.push(['板全体の電気量', fmt(it.sig * Math.hypot(it.x2 - it.x1, it.y2 - it.y1) * it.d, 3) + ' μC'], ['面密度 σ', fmt(it.sig, 3) + ' μC/m²']);
    out.push(['傾きの角', fmtFix(th, 1) + '°'], ['tan θ（すべり出す μ の目安）', fmtFix(Math.tan(th * DEG), 3)], ['長さ', fmtFix(Math.hypot(it.x2 - it.x1, it.y2 - it.y1), 2) + ' m']);
  } else if (it && kind === 'link') {
    out.push([it.type === 'rod' ? '棒が引く力（負なら押す力）' : '糸の張力', fmt(it.T || 0) + ' N'], ['いまの長さ', fmt(labLinkLen(s, it)) + ' m']);
  } else if (it && kind === 'pulley') {
    let T = 0; const F = [0, 0, 0];
    for (const l of s.links) {
      const i = l.via ? l.via.findIndex(v => v.kind === 'pulley' && v.id === it.id) : -1; if (i < 0) continue;
      const P = labStringPath(s, l); if (!P) continue;
      const a = P.S[i], b = P.S[i + 1]; T = Math.max(T, l.T || 0);
      for (let k = 0; k < 3; k++) F[k] += (l.T || 0) * (b.t[k] - a.t[k]);
    }
    out.push(['糸の張力', fmt(T) + ' N'], ['糸が滑車を引く力', fmt(vlen(F)) + ' N']);
  }
  if (p.com) { const c = labCOM(s); if (c) out.push(['運動量の合計', v3([c.px, c.py, c.pz], 3) + ' kg·m/s'], ['重心の速さ', fmt(vlen([c.vx, c.vy, c.vz])) + ' m/s']); }
  if (s.segs.some(sg => sg.belt)) out.push(['ベルトがした仕事', fE(s.wbelt || 0) + ' J']);
  out.push(['運動エネルギーの合計', fE(E.K) + ' J'], ['熱になったエネルギー', fE(E.Q) + ' J']);
  if (s.tanks.some(t => t.fl)) out.push(['物体が水に渡したエネルギー', fE(-(E.Ww || 0)) + ' J']);
  out.push(['全エネルギー', fE(E.tot) + ' J']);
  for (const q of s.gates || []) { const e = labGateLastEv(q); out.push([`光電門 ${q.nm} の遮光時間`, e ? fmtFix(e.t1 - e.t0, 4) + ' s' : '—'], [`光電門 ${q.nm} をさえぎり始めた時刻`, e ? fmtFix(e.t0, 4) + ' s' : '—']); }
  if (l3Tc().vals === 'meas') return out.filter(q => /光電門|位置|時刻/.test(q[0]) || / (m|s)$/.test(q[1]) || q[1] === '—');
  return out;
}
let roRows = null;
function roBuild() { roEl.innerHTML = ''; roEl.append(h('h2', { text: 'いまの値' })); roRows = h('dl', { class: 'read l3d-ro' }); roEl.append(roRows); roUpdate(); }
function roUpdate() {
  if (!roRows) return;
  const list = readouts();
  if (roRows.children.length !== list.length * 2) { roRows.innerHTML = ''; for (const [k] of list) roRows.append(h('dt', { text: k }), h('dd')); }
  list.forEach(([k, v], i) => { const dt = roRows.children[i * 2], dd = roRows.children[i * 2 + 1]; if (dt.textContent !== k) dt.textContent = k; if (dd.textContent !== v) dd.textContent = v; });
}

/* ----- 環境・表示 ----- */
function setEnv(key, v) { const old = labToJSON(R.s, R.p); R.p[key] = v; labPushData(old, 'env:' + key); R.dirty = true; R.ver++; }
function buildEnvPanel() {
  const p = R.p, box = envEl; box.innerHTML = ''; box.append(h('h2', { text: '環境' }), h('p', { class: 'note', text: '実験台全体にはたらく' }));
  box.append(seg('重力加速度 g', [{ label: 'なし', value: 0 }, { label: '月 1.62', value: 1.62 }, { label: '地球 9.8', value: 9.8 }, { label: '木星 24.8', value: 24.8 }], p.g, v => setEnv('g', v)));
  box.append(slider({ label: '空気抵抗（速度に比例）', sym: 'k', unit: 'kg/s', min: 0, max: 0.5, step: 0.01 }, p.k, v => setEnv('k', v)));
  box.append(slider({ label: '空気抵抗（速さの2乗に比例）：空気の密度（地上の空気は 1.2）', sym: 'ρ', unit: 'kg/m³', min: 0, max: 5, step: 0.05 }, p.ra || 0, v => setEnv('ra', v)));
  for (const [c, lab] of [['x', '右向き'], ['y', '上向き'], ['z', '手前向き']]) box.append(slider({ label: `一様な電場（${lab}）`, sym: `E<sub>${c}</sub>`, unit: 'V/m', min: -500, max: 500, step: 10, free: true }, p['E' + c], v => setEnv('E' + c, v)));
  for (const [c, lab] of [['x', '右向き'], ['y', '上向き'], ['z', '手前向き（2D ラボの B）']]) box.append(slider({ label: `一様な磁場（${lab}）`, sym: `B<sub>${c}</sub>`, unit: 'T', min: -5, max: 5, step: 0.1, free: true }, p['B' + c], v => setEnv('B' + c, v)));
  box.append(slider({ label: '実験台ごと回す（鉛直な軸のまわり）', sym: 'ω', unit: 'rad/s', min: 0, max: 10, step: 0.05 }, p.om, v => { setEnv('om', v); buildEnvPanel(); }));
  if (p.om > 0) box.append(slider({ label: '回転軸の位置（z ＝ 0 を通る）', sym: 'x', unit: 'm', min: 0, max: 10, step: 0.05 }, p.oax, v => setEnv('oax', v)));
  const cg = h('div', { class: 'l3d-checks' });
  cg.append(check('床（高さ 0 m）', p.floor, v => setEnv('floor', v)), check('左右の壁', p.walls, v => setEnv('walls', v)), check('前後の壁（z ＝ ±3 m）', p.wallsZ, v => setEnv('wallsZ', v)), check('動く電荷どうしのクーロン力を考えない', p.nomut, v => setEnv('nomut', v)));
  box.append(cg);
  box.append(h('p', { class: 'note', text: '水槽の水は、水面を平らとする簡単な式で計算します（2D ラボの「粒子の流れ」は 3D では使えません）。' }));
}
function buildDispPanel() {
  const p = R.p, box = dispEl; box.innerHTML = ''; box.append(h('h2', { text: '表示' }));
  const d = (k, v) => { p[k] = v; R.ver++; if (k === 'strobe' || k === 'com') { for (const b of R.s.bodies) b.sb = []; R.s.comSb = []; R.s.comTr = []; R.s._sbT = 0; } buildDispPanel(); };
  const g = h('div', { class: 'l3d-checks' });
  g.append(check('<i class="sw" style="background:var(--q-vel)"></i>速度', p.sv, v => d('sv', v)), check('<i class="sw" style="background:var(--ink)"></i>合力', p.sf, v => d('sf', v)),
    check('<i class="sw" style="background:var(--q-acc)"></i>はたらく力（選んだ物体）', p.fbd, v => d('fbd', v)));
  if (p.fbd) g.append(check('重力を面に沿う向きと垂直な向きに分解', p.fdec, v => d('fdec', v)));
  g.append(check('速度の x・y・z 成分（選んだ物体）', p.svc, v => d('svc', v)), check('軌跡（球ごとに設定）', p.trail, v => d('trail', v)), check('重心（動く物体全体）', p.com, v => d('com', v)), check('名前のタグ（光電門・水槽・蛇口・領域・レールの文字）', p.tags !== false, v => d('tags', v)), check('<i class="sw" style="background:var(--q-heat)"></i>物体の温度の上がり（色と数値）', p.heatc, v => d('heatc', v)),
    check('エネルギーの棒グラフ', p.ebar, v => { d('ebar', v); $('#ecard').hidden = !v; }), check('電場・磁場のしるし', p.fld, v => d('fld', v)), check('<i class="sw" style="background:var(--q-force)"></i>電場の矢印（作業面の上・すべての電荷の合成）', p.efa, v => d('efa', v)), check('電気力線', p.efl, v => d('efl', v)), check('動く台の質量の表示（「台 〜 kg」）', p.mvlab !== false, v => d('mvlab', v)), check('<i class="sw" style="background:var(--q-pot)"></i>等電位線（作業面の上）', p.eqp, v => d('eqp', v)), check('床までの線（高さの目安）', p.drop, v => d('drop', v)), check('目盛りと作業面', p.axes, v => d('axes', v)));
  box.append(g);
  if (p.efa) box.append(seg('電場の矢印の長さ', [{ label: '強さに比例', value: 'len' }, { label: '向きだけ', value: 'dir' }], p.efs || 'len', v => d('efs', v)));
  box.append(seg('ストロボ（一定時間ごとの位置）', [{ label: 'なし', value: 0 }, { label: '0.05 秒', value: 0.05 }, { label: '0.1 秒', value: 0.1 }, { label: '0.2 秒', value: 0.2 }], p.strobe, v => d('strobe', v)));
  const lg = h('div', { class: 'l3d-legend' });
  for (const k of ['g', 'N', 'f', 'T', 'k', 'e', 'B', 'buoy']) lg.append(h('span', {}, h('i', { style: `background:var(--${LAB_FORCE[k][1]})` }), LAB_FORCE[k][0]));
  box.append(lg);
  $('#ecard').hidden = !p.ebar;
}
/* 保存と共有 */
{
  const ta = h('textarea', { class: 'lab-io', 'aria-label': '実験台のデータ（JSON）', spellcheck: 'false' });
  const msg = h('p', { class: 'note' });
  const bOut = h('button', { type: 'button', class: 'btn small', text: '実験台を書き出す', onclick: async () => { const txt = JSON.stringify(labToJSON(R.s, R.p)); ta.value = txt; ta.select(); try { await navigator.clipboard.writeText(txt); msg.textContent = '書き出してコピーしました。あとで「読み込む」に貼りつけると元にもどせます。'; } catch (e) { msg.textContent = '書き出しました。選択された文字をコピーしてください。'; } } });
  const bIn = h('button', { type: 'button', class: 'btn small', text: '読み込む', onclick: () => { let data; try { data = JSON.parse(ta.value); } catch (e) { msg.textContent = '読み込めませんでした。書き出した文字をそのまま貼りつけてください（2D ラボの書き出しも読めます）。'; return; } labPush(); applyJSON(data); msg.textContent = '読み込みました。「元に戻す」で前の実験台にもどせます。'; } });
  const bClr = h('button', { type: 'button', class: 'btn small', text: '実験台を空にする', onclick: () => { labPush(); const w = labWorld(); w.hist = R.s.hist; setWorld(w); toast('空にしました。「元に戻す」で取り消せます'); } });
  /* 共有コード：2D のラボと同じ形（PL1.〜）。説明（問題文）もいっしょに入る */
  const cta = h('textarea', { class: 'lab-io lx-code', 'aria-label': '共有コード', spellcheck: 'false', placeholder: '共有コード（PL1.〜）をここに貼りつけて「コードから開く」' });
  const nta = h('textarea', { class: 'lab-io lx-note', 'aria-label': '実験台の説明（問題文など）', spellcheck: 'false', placeholder: '説明や問題文を書くと、共有コードにいっしょに入ります（開いた人には実験台の下に出ます）' });
  const cmsg = h('p', { class: 'note' });
  const make3 = async () => {
    const note = nta.value.trim(); R.s.note = note;
    const d = labToJSON(R.s, R.p); delete d.presetKey; d.note = note || undefined;
    const T = l3Tc(), tc = (T.vals !== 'all' || !T.graph || T.lock || T.code) ? { vals: T.vals, graph: T.graph, lock: T.lock, code: T.code || undefined } : undefined;
    noteBox(); return lxEncode('LAB3', { d, tc });
  };
  const bLink = h('button', { type: 'button', class: 'btn small', text: 'リンクをコピー', title: '押すだけでこの実験台が開くリンクを作ります', onclick: async () => {
    const url = cta.value = lxLink(await make3(), 'lab-3d');
    try { await navigator.clipboard.writeText(url); cmsg.textContent = 'リンクをコピーしました。受け取った人は、リンクを押すだけでこの実験台が開きます。'; } catch (e) { cmsg.textContent = 'コピーできなかったので、下の欄の文字を選んでコピーしてください。'; }
  } });
  const bCode = h('button', { type: 'button', class: 'btn small primary', text: '共有コードをコピー', onclick: async () => {
    const code = cta.value = await make3();
    try { await navigator.clipboard.writeText(code); cmsg.textContent = `共有コードをコピーしました（${code.length} 文字）。受け取った人は、ラボ（2D でも 3D でも）の「コードから開く」に貼りつけます。`; } catch (e) { cmsg.textContent = 'コピーできなかったので、下の欄の文字を選んでコピーしてください。'; }
  } });
  const bOpen = h('button', { type: 'button', class: 'btn small', text: 'コードから開く', onclick: async () => {
    let got; try { got = await lxDecode(cta.value); } catch (e) { cmsg.textContent = 'コードを読めませんでした。「PL1.」から最後まで、そのまま貼りつけてください。'; return; }
    if (got.sim === 'LAB3' || got.sim === 'LAB') { labPush(); l3OpenCode(got); nta.value = R.s.note || ''; cmsg.textContent = '開きました。「元に戻す」で前の実験台にもどせます。'; return; }
    const mode = LAB_MODES.find(m => m.sim === got.sim);
    if (!mode) { cmsg.textContent = 'このコードのラボが見つかりませんでした。'; return; }
    LX_PENDING = got; location.hash = '#' + mode.hash;
  } });
  panel.append(h('section', {}, h('h2', { text: '保存と共有' }),
    h('p', { class: 'note', html: '<b>共有コード</b>：実験台の配置と設定（と下の説明）を、みじかい文字列にします。' }), nta, h('div', { class: 'actions' }, bCode, bLink, bOpen), cta, cmsg,
    h('p', { class: 'note', text: '3D の実験台をそのままの文字（JSON）で保存・読み込みすることもできます（2D ラボの書き出しも読み込めます）。' }), h('div', { class: 'actions' }, bOut, bIn, bClr), ta, msg, l3TcPanel()));
  setTimeout(l3TcMark, 0);
}
function l3Tc() { return R.tc || TC0; }
function l3TcMark() {
  const rootEl = $('#panel') && $('#panel').closest('.l3d'); if (!rootEl) return;
  for (const sec of rootEl.querySelectorAll('section')) {
    const h2 = sec.querySelector(':scope > h2, :scope > .dock-head h2'), name = h2 ? h2.textContent.trim() : '';
    const free = sec.dataset.tcfree === '1' || sec.classList.contains('graph-sec') || /^(表示|保存と共有|いまの値|測定値|グラフ|エネルギー)/.test(name);
    if (free) sec.removeAttribute('data-tclock'); else sec.setAttribute('data-tclock', '');
  }
}
function l3TcApply() {
  const T = l3Tc(); TC_NONUM = T.vals === 'meas';
  const rootEl = $('#panel') && $('#panel').closest('.l3d'); if (rootEl) rootEl.classList.toggle('tc-lock', !!T.lock);
  if (T.lock && R.tool !== 'select' && R.tool !== 'gate') setTool('select');
  const gs = rootEl && rootEl.querySelector('.graph-sec'); if (gs) gs.hidden = !T.graph;
  const ec = $('#ecard'); if (ec) ec.hidden = T.vals === 'meas';
  /* グラフの量：測る道具の値だけのときは、位置・時刻・光電門・水深だけ */
  const keep = k => T.vals !== 'meas' || /^(x|y|z|h|gdt|gt)$/.test(k);
  gSel.innerHTML = ''; for (const [k, l] of SERIES) if (keep(k)) gSel.append(h('option', { value: k, text: l }));
  if (!keep(R.graphKey || 'v')) R.graphKey = gSel.options[0] ? gSel.options[0].value : 'x';
  gSel.value = R.graphKey || gSel.value; drawGraph && drawGraph();
  l3TcMark(); R.dirty = true;
}
function l3TcPanel() {
  const det = h('details', { class: 'tc-box' }, h('summary', { text: '授業用の設定（先生用）' })), body = h('div', { class: 'tc-body' }); det.append(body);
  const draw = () => {
    const T = R.tc || (R.tc = Object.assign({}, TC0));
    body.innerHTML = '';
    if (T.vals !== 'all' || !T.graph || T.lock) det.open = !(T.code && !R.tcOpen);
    if (T.code && !R.tcOpen) {
      const inp = h('input', { type: 'text', class: 'tc-code', 'aria-label': '合言葉', placeholder: '合言葉', autocomplete: 'off', spellcheck: 'false' }), m = h('p', { class: 'note' });
      body.append(h('p', { class: 'note', text: 'この実験台は先生が設定しています。変えるには合言葉を入れてください。' }), h('div', { class: 'actions' }, inp, h('button', { type: 'button', class: 'btn small', text: '設定を変える', onclick: () => { if (tcNorm(inp.value) === tcNorm(T.code)) { R.tcOpen = true; draw(); } else m.textContent = '合言葉がちがいます。'; } })), m);
      return;
    }
    body.append(seg('数値の見せ方', [{ label: 'すべて見せる', value: 'all' }, { label: '測る道具の値だけ', value: 'meas' }], T.vals, v => { T.vals = v; l3TcApply(); }));
    body.append(check('グラフを使う', T.graph, v => { T.graph = v; l3TcApply(); }));
    body.append(check('部品を動かしたり、条件を変えたりできないようにする', T.lock, v => { T.lock = v; l3TcApply(); }));
    const code = h('input', { type: 'text', class: 'tc-code', 'aria-label': '合言葉', placeholder: '空なら、だれでも変えられる', value: T.code || '' });
    code.oninput = () => { T.code = tcNorm(code.value).slice(0, 40); };
    body.append(h('label', { class: 'tc-row' }, h('span', { text: '合言葉' }), code));
    body.append(h('p', { class: 'note', html: '「測る道具の値だけ」にすると、いまの値の欄とグラフには位置・時刻・光電門の値だけが出て、矢印の数値とエネルギーの表も隠れます。生徒はものさし・分度器・光電門で測って計算します。<br>この設定は「共有コードをコピー」で作るコードに入ります。合言葉を決めておくと、コードを開いた人は合言葉を入れるまで、この設定を変えられません。' }));
  };
  R._tcRedraw = draw; draw();
  return det;
}

/* ================= 下：操作・グラフ・エネルギー ================= */
const tp = $('#transport');
const playBtn = h('button', { type: 'button', class: 'btn primary', onclick: () => { R.playing = !R.playing; if (R.playing && R.tool !== 'select' && R.tool !== 'del') setTool('select'); updatePlay(); } });
const resetBtn = h('button', { type: 'button', class: 'btn', html: '<svg viewBox="0 0 16 16"><path d="M3 8a5 5 0 1 0 1.5-3.6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M2 2v4h4" fill="none" stroke="currentColor" stroke-width="2"/></svg>はじめから', onclick: () => { l3KeepPast(); labRestart(R.s); R.playing = false; R.rec = []; R.dirty = true; R.acc = 0; updatePlay(); } });
const stepBtn = h('button', { type: 'button', class: 'btn', html: '<svg viewBox="0 0 16 16"><path d="M3 2l7 6-7 6z" fill="currentColor"/><rect x="11" y="2" width="2.5" height="12" fill="currentColor"/></svg>コマ送り', title: '少しだけ進める', onclick: () => { R.playing = false; updatePlay(); for (let k = 0; k < 16; k++) labStepSub(R.s, R.p, DT); record(true); } });
const speedSeg = h('div', { class: 'seg', role: 'group', 'aria-label': '速さ' });
for (const [v, l] of [[0.25, '×0.25'], [0.5, '×0.5'], [1, '×1'], [2, '×2']]) speedSeg.append(h('button', { type: 'button', 'aria-pressed': String(v === 1), text: l, onclick: e => { R.speed = v; speedSeg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.target))); } }));
const camSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'カメラ' });
for (const [k, [l]] of Object.entries(CAMS)) camSeg.append(h('button', { type: 'button', 'data-cam': k, text: l, onclick: () => setCam(k) }));
const measSeg = h('div', { class: 'seg', role: 'group', 'aria-label': '測る道具' });
for (const [k, l] of [['ruler', 'ものさし'], ['prot', '分度器']]) { const b = h('button', { type: 'button', 'aria-pressed': 'false', text: l, title: '点をドラッグして動かします。物体の中心の近くではなすと、その中心にくっつきます' }); b.onclick = () => { MEAS[k] = MEAS[k] ? null : measNew(k); b.setAttribute('aria-pressed', String(!!MEAS[k])); R.dirty = true; }; measSeg.append(b); }
tp.append(playBtn, stepBtn, resetBtn, h('span', { class: 'l3d-tgrp' }, h('span', { class: 'l3d-tlab', text: '速さ' }), speedSeg), h('span', { class: 'l3d-grow' }), h('span', { class: 'l3d-tgrp' }, h('span', { class: 'l3d-tlab', text: 'カメラ' }), camSeg), h('span', { class: 'l3d-tgrp' }, h('span', { class: 'l3d-tlab', text: '測る' }), measSeg));
function updatePlay() {
  playBtn.innerHTML = R.playing ? '<svg viewBox="0 0 16 16"><rect x="3" y="2" width="3.5" height="12" fill="currentColor"/><rect x="9.5" y="2" width="3.5" height="12" fill="currentColor"/></svg>一時停止' : '<svg viewBox="0 0 16 16"><path d="M4 2l10 6-10 6z" fill="currentColor"/></svg>再生';
  playBtn.classList.toggle('primary', !R.playing);
}
let camAnim = 0;
function setCam(k) {
  const [, pos, tgt] = CAMS[k];
  camSeg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cam === k)));
  const from = camera.position.clone(), to = new THREE.Vector3(...pos), tf = orbit.target.clone(), tt = new THREE.Vector3(...tgt), t0 = performance.now();
  cancelAnimationFrame(camAnim);
  const go = now => { const u = Math.min(1, (now - t0) / 550), e = u * u * (3 - 2 * u); camera.position.lerpVectors(from, to, e); orbit.target.lerpVectors(tf, tt, e); if (u < 1) camAnim = requestAnimationFrame(go); };
  camAnim = requestAnimationFrame(go);
}
orbit.addEventListener('start', () => camSeg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', 'false')));

/* グラフ：選んだ部品の量の時間変化 */
const SERIES = [
  ['x', '選んだ部品の x', 'm'], ['y', '選んだ部品の y', 'm'], ['z', '選んだ部品の z', 'm'], ['v', '選んだ部品の速さ', 'm/s'],
  ['vx', '速度の x 成分', 'm/s'], ['vy', '速度の y 成分', 'm/s'], ['vz', '速度の z 成分', 'm/s'], ['a', '加速度の大きさ', 'm/s²'],
  ['T', '選んだ糸・棒の張力', 'N'], ['h', '水槽の水の深さ', 'm'], ['K1', '選んだ物体の運動エネルギー', 'J'], ['U1', '選んだ物体の重力による位置エネルギー（床が 0）', 'J'],
  ['dT', '選んだ物体の温度の上がり', 'K'], ['gdt', '光電門の遮光時間（選んだ光電門。なければ最初の光電門）', 's'], ['gt', '光電門をさえぎり始めた時刻', 's'],
  ['px', '運動量の合計（x 成分）', 'kg·m/s'], ['pz', '運動量の合計（z 成分）', 'kg·m/s'], ['K', '運動エネルギーの合計', 'J'], ['Q', '熱になったエネルギー', 'J'], ['E', '全エネルギー', 'J'],
];
function seriesVal(key) {
  const s = R.s, p = R.p, it = labGet(s, R.sel), kind = R.sel && R.sel.kind;
  if (kind === 'body' && it) {
    if (key === 'x') return it.x; if (key === 'y') return it.y; if (key === 'z') return it.z;
    if (key === 'v') return vlen([labVx(it), labVy(it), labVz(it)]); if (key === 'vx') return labVx(it); if (key === 'vy') return labVy(it); if (key === 'vz') return labVz(it);
    if (key === 'a') return it.fixed ? 0 : vlen(labSum(labForceList(s, p, it))) / it.m;
    if (key === 'K1') return labKE(it); if (key === 'U1') return it.fixed ? NaN : it.m * p.g * it.y;
  }
  if (kind === 'rail' && it) { const th = it.ang * DEG; if (key === 'x') return it.x + it.s * Math.cos(th); if (key === 'y') return it.y + it.s * Math.sin(th); if (key === 'v') return Math.abs(it.u); }
  if (kind === 'link' && it && key === 'T') return it.type === 'spring' ? NaN : (it.T || 0);
  if (key === 'h') { const t = kind === 'tank' ? it : s.tanks[0]; return t ? labDepth(t) : NaN; }
  if (key === 'dT') return kind === 'body' && it && !it.fixed ? (it.soft ? s.bodies.filter(b => b.soft === it.soft).reduce((a, b) => a + (b.Qb || 0), 0) / s.bodies.filter(b => b.soft === it.soft).reduce((a, b) => a + b.m * labCs(b), 0) : labDT(it)) : NaN;
  if (key === 'gdt' || key === 'gt') { const q = (kind === 'gate' && it) || (s.gates || [])[0], e = q && labGateLastEv(q); return e ? (key === 'gdt' ? e.t1 - e.t0 : e.t0) : NaN; }
  if (key === 'px' || key === 'pz') { const c = labCOM(s); return c ? c[key] : 0; }
  if (key === 'K' || key === 'Q' || key === 'E') { const E = labEnergy(s, p); return key === 'E' ? E.tot : E[key]; }
  return NaN;
}
const gSel = $('#gQty');
for (const [k, l] of SERIES) gSel.append(h('option', { value: k, text: l }));
gSel.value = 'v'; gSel.onchange = () => { R.graphKey = gSel.value; drawGraph(); };
function record(force) {
  const t = R.s.t || 0;
  const a0 = R.rec[R.rec.length - 1]; if (!a0 || t < a0.t) { R.recT = 0; if (a0) R.rec = R.rec.filter(q => q.t < t - 1e-9); }   /* 「はじめから」のあとは、すぐに記録を始める */
  if (!force && t < R.recT) return;
  R.recT = t + 1 / 60;
  const row = { t }; for (const [k] of SERIES) row[k] = seriesVal(k);
  R.rec.push(row); if (R.rec.length > 4000) R.rec.shift();
  R.run = { key: R.sel ? `${R.sel.kind}:${R.sel.id}` : '', name: ghName(R.s), p: l3Cond(), tr: R.s.bodies.filter(b => b.tr && !b.fixed && b.trail.length > 2).map(b => b.trail) };
}
/* 前の結果を重ねる：見出しに書く条件（環境のうち、いまとちがうもの） */
const L3_COND = [['g', '重力加速度', 'm/s²'], ['k', '空気抵抗 k', 'kg/s'], ['ra', '空気の密度', 'kg/m³'], ['Ex', '電場 x', 'V/m'], ['Ey', '電場 y', 'V/m'], ['Ez', '電場 z', 'V/m'], ['Bx', '磁場 x', 'T'], ['By', '磁場 y', 'T'], ['Bz', '磁場 z', 'T'], ['om', '回す速さ', 'rad/s']];
function l3Cond() { const o = {}; for (const [k] of L3_COND) if (R.p[k] !== undefined) o[k] = R.p[k]; return o; }
R.past = new PastRuns();
const ghC = ghControls(R.past, q => (q.name ? lxPlain(q.name) : L3_COND.filter(([k]) => q.p[k] !== undefined && q.p[k] !== R.p[k]).slice(0, 2).map(([k, l, u]) => `${l} ＝ ${fmt(q.p[k], 3)} ${u}`).join('、')));
{ const gs = $('#graph').closest('.graph-sec'); $('#gAxBtn').before(ghC.on, ghC.clr); $('#graph').parentElement.after(ghC.leg); }
const gcv = $('#graph');
function drawGraph() {
  const dpr = Math.min(devicePixelRatio, 2), W0 = gcv.clientWidth, H0 = gcv.clientHeight;
  if (!W0) return;
  if (gcv.width !== Math.round(W0 * dpr)) { gcv.width = Math.round(W0 * dpr); gcv.height = Math.round(H0 * dpr); }
  const g = gcv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W0, H0);
  const key = R.graphKey, unit = SERIES.find(q => q[0] === key)[2];
  const pts = R.rec.filter(r => isFinite(r[key])).map(r => [r.t, r[key]]);
  const selK = R.sel ? `${R.sel.kind}:${R.sel.id}` : '';
  const past = GH_ON ? R.past.list.map(q => { const c = q.cols[key]; return q.key === selK && c && c.a.some(isFinite) ? q.t.map((t, i) => [t, c.a[i]]).filter(v => isFinite(v[1])) : null; }) : [];
  ghC.sync(past.map(Boolean));
  const L = 48, Rr = 10, T = 10, B = 26, pw = W0 - L - Rr, ph = H0 - T - B;
  let t1 = Math.max(2, R.s.t || 0, ...past.map(q => (q ? Math.min(20, q[q.length - 1][0]) : 0))), t0 = Math.max(0, t1 - 20);
  const axY = (R.axMan || {})[key], axT = (R.axMan || {}).__t; let axBad = '';
  if (axT) { const a = axT[0] ?? t0, b = axT[1] ?? t1; if (a < b) { t0 = a; t1 = b; } else axBad = '時間は「最小 ＜ 最大」にしてください。'; }
  let lo = Infinity, hi = -Infinity; for (const [t, v] of pts) if (t >= t0) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  for (const q of past) if (q) for (const [t, v] of q) if (t >= t0 && t <= t1) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  if (!isFinite(lo)) { lo = 0; hi = 1; }
  if (hi - lo < 1e-6) { lo -= 0.5; hi += 0.5; }
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  if (lo > 0 && lo < (hi - lo) * 0.5) lo = 0;
  if (axY) { const a = axY[0] ?? lo, b = axY[1] ?? hi; if (a < b) { lo = a; hi = b; } else axBad = '縦軸は「最小 ＜ 最大」にしてください。'; }
  if (!$('#gAxRow').hidden) { const ph = (id, v) => { const el = $(id), s = '自動 ' + fmt(v, 3).replace('−', '-'); if (el.placeholder !== s) el.placeholder = s; }; ph('#gAxY0', lo); ph('#gAxY1', hi); ph('#gAxX0', t0); ph('#gAxX1', t1); const m = $('#gAxMsg'); if (m.textContent !== axBad) m.textContent = axBad; }
  const X = t => L + (t - t0) / (t1 - t0) * pw, Y = v => T + (1 - (v - lo) / (hi - lo)) * ph;
  const nice = st => { const q = Math.pow(10, Math.floor(Math.log10(st))), m = st / q; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * q; };
  g.font = '11px "STIX Two Text", serif'; g.strokeStyle = C('rule'); g.fillStyle = C('ink-2'); g.lineWidth = 1;
  const ys = nice((hi - lo) / 4); g.textAlign = 'right'; g.textBaseline = 'middle';
  for (let v = Math.ceil(lo / ys) * ys; v <= hi + 1e-9; v += ys) { g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(L + pw, Y(v)); g.stroke(); g.fillText(fmt(v, 3), L - 5, Y(v)); }
  const ts = nice((t1 - t0) / 6); g.textAlign = 'center'; g.textBaseline = 'top';
  for (let t = Math.ceil(t0 / ts) * ts; t <= t1 + 1e-9; t += ts) { g.beginPath(); g.moveTo(X(t), T); g.lineTo(X(t), T + ph); g.stroke(); g.fillText(fmt(t, 3), X(t), T + ph + 4); }
  g.textAlign = 'right'; g.fillText('t [s]', L + pw, T + ph + 4);
  g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(`[${unit}]`, 4, 0);
  if (lo < 0 && hi > 0) { g.strokeStyle = C('ink-3'); g.beginPath(); g.moveTo(L, Y(0)); g.lineTo(L + pw, Y(0)); g.stroke(); }
  g.strokeStyle = C('ink'); g.lineWidth = 2; g.strokeRect(L, T, pw, ph);
  g.save(); g.beginPath(); g.rect(L, T, pw, ph); g.clip();
  for (let k = past.length - 1; k >= 0; k--) if (past[k]) { const q = past[k], sI = Math.max(1, Math.floor(q.length / 1200)); g.strokeStyle = PastRuns.color(k, 0.6); g.lineWidth = 1.5; g.beginPath(); let a = true; for (let i = 0; i < q.length; i += sI) { const [t, v] = q[i]; if (t < t0) continue; if (a) { g.moveTo(X(t), Y(v)); a = false; } else g.lineTo(X(t), Y(v)); } g.stroke(); }
  g.strokeStyle = C('accent-ink') || C('q-vel'); g.lineWidth = 2.2; g.beginPath();
  let first = true; for (const [t, v] of pts) { if (t < t0) continue; if (first) { g.moveTo(X(t), Y(v)); first = false; } else g.lineTo(X(t), Y(v)); }
  g.stroke(); g.restore();
  if (!pts.length) { g.fillStyle = C('ink-3'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(R.sel ? '再生すると記録します' : '部品を選ぶと、その量の変化を記録します', L + pw / 2, T + ph / 2); }
}
/* グラフの目盛りの入力（縦軸は量ごと、時間は共通に覚える） */
{
  const rd = v => { const s = String(v).normalize('NFKC').replace(/[−ー―]/g, '-').trim(); if (s === '') return null; const x = parseFloat(s); return Number.isFinite(x) ? x : null; };
  const kOf = id => id.startsWith('#gAxY') ? R.graphKey : '__t';
  const sync = () => { const M = R.axMan || {}; for (const id of ['#gAxY0', '#gAxY1', '#gAxX0', '#gAxX1']) { const el = $(id), m = M[kOf(id)]; if (document.activeElement !== el) el.value = m && m[+id.slice(-1)] !== null ? String(m[+id.slice(-1)]) : ''; } };
  R._axSync = sync;
  for (const id of ['#gAxY0', '#gAxY1', '#gAxX0', '#gAxX1']) $(id).addEventListener('change', () => {
    R.axMan = R.axMan || {}; const k = kOf(id), cur = (R.axMan[k] || [null, null]).slice(); cur[+id.slice(-1)] = rd($(id).value);
    if (cur[0] === null && cur[1] === null) delete R.axMan[k]; else R.axMan[k] = cur; sync();
  });
  $('#gAxAuto').addEventListener('click', () => { if (R.axMan) { delete R.axMan[R.graphKey]; delete R.axMan.__t; } sync(); });
  $('#gAxBtn').addEventListener('click', () => { const row = $('#gAxRow'); row.hidden = !row.hidden; $('#gAxBtn').setAttribute('aria-pressed', String(!row.hidden)); sync(); });
  $('#gQty').addEventListener('change', () => sync());
}
/* エネルギーの棒グラフ（2D ラボと同じ並び） */
const ecv = $('#ebar');
function drawEnergy() {
  if (!R.p.ebar) return;
  const dpr = Math.min(devicePixelRatio, 2), W0 = ecv.clientWidth, H0 = ecv.clientHeight; if (!W0) return;
  if (ecv.width !== Math.round(W0 * dpr)) { ecv.width = Math.round(W0 * dpr); ecv.height = Math.round(H0 * dpr); }
  const g = ecv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W0, H0);
  const s = R.s, p = R.p, E = labEnergy(s, p);
  const items = [['運動', E.K, 'q-vel'], ['重力', E.Ug, 'q-pot'], ['弾性', E.Us, 'q-spring'], ['電気', E.Ue, 'q-mag'], ['熱', E.Q, 'q-heat']];
  if (p.om) items.splice(4, 0, ['遠心', E.Uc, 'q-pos']);
  if (s.segs.some(sg => sg.belt)) items.push(['−仕事', -E.Wb, 'q-mom']);
  if (s.tanks.length || s.faucets.length) items.push(['−水', -E.Ww, 'q-acc']);
  if (s.zones.some(z => vlen(z.E))) items.push(['−電場', -E.Wz, 'q-force']);
  if (s.links.some(l => l.cg)) items.push(['−人', -E.Wp, 'q-mom']);
  items.push(['合計', E.tot, 'ink']);
  const n = items.length, gap = 8, bw = Math.min(30, (W0 - 20 - gap * n) / n), x0 = (W0 - n * (bw + gap)) / 2 + gap / 2, top = 10, base = H0 - 34;
  const mx = Math.max(1e-6, ...items.map(([, v]) => Math.abs(v)));
  const anyNeg = items.some(([, v]) => v < -1e-9), zy = anyNeg ? (top + base) / 2 : base, sc = (base - top) * (anyNeg ? 0.5 : 0.95) / mx;
  g.strokeStyle = C('ink-2'); g.lineWidth = 1; g.beginPath(); g.moveTo(x0 - 6, zy); g.lineTo(x0 + n * (bw + gap) - gap + 6, zy); g.stroke();
  g.font = '700 11px "M PLUS Rounded 1c", sans-serif'; g.textAlign = 'center';
  items.forEach(([lab, v, col], i) => {
    const x = x0 + i * (bw + gap), hh = v * sc;
    if (lab === '合計') { g.strokeStyle = C(col); g.lineWidth = 1.6; g.strokeRect(x, Math.min(zy, zy - hh), bw, Math.abs(hh)); }
    else { g.fillStyle = C(col); g.globalAlpha = 0.85; g.fillRect(x, Math.min(zy, zy - hh), bw, Math.abs(hh)); g.globalAlpha = 1; }
    g.fillStyle = C('ink-2'); g.textBaseline = 'top'; g.fillText(lab, x + bw / 2, base + 5);
  });
  g.fillStyle = C('ink'); g.textAlign = 'left'; g.textBaseline = 'bottom'; g.font = '11px "M PLUS Rounded 1c", sans-serif';
  g.fillText(`合計 ${fmtFix(E.tot, labEDig(s, p))} J（0 の位置は床）`, 6, H0 - 2);
}

/* ================= 例題 ================= */
/* 共有コードを開く：3D のコードはそのまま、2D のコードは平面の実験台を立体にして */
function l3OpenCode(got) {
  const d = got.data.d || {};
  if (got.sim === 'LAB') { const p2 = got.data.p || {}; applyJSON(Object.assign({}, d, { env: Object.assign({}, p2, d.env || {}), note: got.data.note || '' })); }
  else applyJSON(d);
  R.s.note = d.note || got.data.note || ''; noteBox();
  R.tc = Object.assign({}, TC0, got.data.tc || {}); R.tcOpen = false; if (R._tcRedraw) R._tcRedraw(); l3TcApply();
  if (R.playing) { R.playing = false; updatePlay(); }
  select(null); setCam('iso'); toast('共有コードの実験台を開きました');
}
function noteBox() { const s = R.s; const pr = s.presetKey && ALL_PRESETS[s.presetKey]; $('#note').innerHTML = pr ? `<b>${pr.name}</b>　${s.note || ''}` : (s.note || ''); }
function loadPreset(k) {
  const pr = ALL_PRESETS[k];
  if (R.s.bodies.length || R.s.segs.length || R.s.curves.length) labPush();
  const w = labWorld(); labFill(w, pr.world);
  w.hist = R.s.hist; w.note = pr.note; w.presetKey = k;
  Object.assign(R.p, ENV0, { ra: 0 }, pr.env, DISP0, pr.disp || {});
  /* 2D ラボの例題の磁場 Bz は、そのまま +z（紙面の裏 → 表）の向き */
  R.graphKey = pr.graph && SERIES.some(q => q[0] === pr.graph) ? pr.graph : 'v'; gSel.value = R.graphKey;
  setWorld(w);
  const firstBody = w.bodies.find(b => !b.fixed);
  if (pr.sel !== undefined && w.bodies[pr.sel]) R.sel = { kind: 'body', id: w.bodies[pr.sel].id };
  else if (pr.selTank !== undefined && w.tanks[pr.selTank]) R.sel = { kind: 'tank', id: w.tanks[pr.selTank].id };
  else R.sel = w.rails[0] ? { kind: 'rail', id: w.rails[0].id } : firstBody ? { kind: 'body', id: firstBody.id } : w.tanks[0] ? { kind: 'tank', id: w.tanks[0].id } : null;
  buildEnvPanel(); buildDispPanel(); inspector();
  setTool('select');
  setCam(pr.cam || 'iso');
  toast(`例題「${pr.name}」を開きました`);
}

/* ================= テーマ ================= */
const Look3 = {
  dark: false, v: -1,
  set(d) {
    this.dark = d;
    scene.background = new THREE.Color(C('stage-bg') || (d ? '#14291f' : '#f7f9fd'));
    floorMat.color.set(C('floor') || (d ? '#1e4236' : '#ffffff'));
    hemi.groundColor.set(d ? 0x1c3a30 : 0x8899aa);
    buildGrid(); buildAxes(); buildWork();
    R.ver++;
    for (const ln of trailLines.values()) ln.visible = false;
  },
  sync() { if (Theme.version !== this.v) { this.v = Theme.version; this.set(Theme.isDark()); } },
};

/* ================= キー ================= */
onWin('keydown', e => {
  if (e.target.closest('input,textarea,select')) return;
  if (l3Tc().lock && (e.key === 'Delete' || e.key === 'Backspace' || ((e.ctrlKey || e.metaKey) && /^[zxvyd]$/i.test(e.key)))) { e.preventDefault(); return; }
  if ((e.key === 'Delete' || e.key === 'Backspace') && labGet(R.s, R.sel)) { e.preventDefault(); labPush(); labDelete(R.sel); select(null); }
  else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); labUndo(); }
  else if (e.key === 'Escape') { R.pend = null; R.pendVia = []; R.drag = null; setTool('select'); }
  else if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); playBtn.click(); }
});

/* ================= くり返し ================= */
const hintEl = $('#hint'), clockEl = $('#clock'), toastEl = $('#toast');
let last = performance.now(), frameN = 0;
/* ----- 電場の見える化（作業面の上の矢印・等電位線、空間の電気力線） ----- */
const fieldGroup = new THREE.Group(); scene.add(fieldGroup);
const FC = { key: '', t: 0, lab: null };
/* 凡例は、画面の左上に重ねて出す（3D の中に置くと、狭い画面ではみ出すため） */
let fLegEl = null;
function fLegend(lines) {
  if (!fLegEl) { fLegEl = h('div', { class: 'l3d-fleg' }); fLegEl.style.cssText = 'position:absolute;left:10px;top:10px;z-index:3;pointer-events:none;display:flex;flex-direction:column;gap:3px;max-width:calc(100% - 20px);font-size:11px;font-weight:700;'; stage.append(fLegEl); }
  fLegEl.innerHTML = ''; fLegEl.hidden = !lines.length;
  for (const [t, col] of lines) { const sp = h('span', { text: t }); sp.style.cssText = `align-self:flex-start;padding:2px 7px;border-radius:6px;background:var(--sheet, #fff);background:color-mix(in srgb, var(--sheet, #fff) 85%, transparent);color:${col};`; fLegEl.append(sp); }
}
function fSrc(s) { return { pts: s.bodies.filter(b => b.q).map(b => ({ x: b.x, y: b.y, z: b.z, r: b.r, q: b.q * 1e-6 })), pl: s.segs.filter(g => g.sig), fs: (s.fsurfs || []).filter(f => f.sig) }; }
function fE(src, s, p, x, y, z) {
  let ex = p.Ex || 0, ey = p.Ey || 0, ez = p.Ez || 0;
  for (const c of src.pts) { const dx = x - c.x, dy = y - c.y, dz = z - c.z, d2 = Math.max(dx * dx + dy * dy + dz * dz, 1e-6), f = KC * c.q / (d2 * Math.sqrt(d2)); ex += f * dx; ey += f * dy; ez += f * dz; }
  if (src.pl.length || src.fs.length) { const e = labPlateE(x, y, z); ex += e[0]; ey += e[1]; ez += e[2]; }
  if (s.zones.length) { const e = labZE(s, x, y, z, s.t || 0); ex += e[0]; ey += e[1]; ez += e[2]; }
  return [ex, ey, ez];
}
function fV(src, p, x, y, z) {
  let V = -((p.Ex || 0) * x + (p.Ey || 0) * y + (p.Ez || 0) * z);
  for (const c of src.pts) V += KC * c.q / Math.max(Math.hypot(x - c.x, y - c.y, z - c.z), c.r * 0.5);
  if (src.pl.length || src.fs.length) V += labPlateV(x, y, z);
  return V;
}
function fPlDist(g, x, y, z) {
  const F = segFrame(g), r = [x - F.C[0], y - F.C[1], z - F.C[2]], a = clamp(r[0] * F.u[0] + r[1] * F.u[1] + r[2] * F.u[2], -F.hu, F.hu), b = clamp(r[0] * F.v[0] + r[1] * F.v[1] + r[2] * F.v[2], -F.hv, F.hv);
  return Math.hypot(r[0] - a * F.u[0] - b * F.v[0], r[1] - a * F.u[1] - b * F.v[1], r[2] - a * F.u[2] - b * F.v[2]);
}
const fNice = v => { const e = Math.pow(10, Math.floor(Math.log10(v))), m = v / e; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * e; };
const fFmtV = v => (Math.abs(v) >= 1e6 ? fmt(v / 1e6, 3) + ' MV' : Math.abs(v) >= 1e3 ? fmt(v / 1e3, 3) + ' kV' : fmt(v, 3) + ' V');
function fLines(src, s, p) {
  const X0 = -0.5, X1 = LAB_W + 0.5, Y0 = -0.3, Y1 = LAB_H + 0.5, Z0 = -ZW - 0.5, Z1 = ZW + 0.5;
  const qs = src.pts.map(c => Math.abs(c.q)).concat(src.pl.map(g => Math.abs(g.sig * 1e-6) * Math.hypot(g.x2 - g.x1, g.y2 - g.y1) * g.d), src.fs.map(f => Math.abs(f.sig * 1e-6) * fsPlates(f).reduce((a, q) => a + q.area, 0)));
  const qmax = Math.max(0, ...qs), per = qmax > 0 ? 26 / qmax : 0;
  const sink = (x, y, z, sign) => {
    for (const c of src.pts) if (Math.sign(c.q) === sign && Math.hypot(x - c.x, y - c.y, z - c.z) < Math.max(0.05, c.r * 0.6)) return true;
    for (const g of src.pl) if (Math.sign(g.sig) === sign && fPlDist(g, x, y, z) < 0.03) return true;
    for (const f of src.fs) if (Math.sign(f.sig) === sign && fsNear(f, x, y, z, 0.05)) for (const q of fsPlates(f)) { const dx = x - q.C[0], dy = y - q.C[1], dz = z - q.C[2]; if (Math.abs(dx * q.n[0] + dy * q.n[1] + dz * q.n[2]) < 0.03 && Math.abs(dx * q.u[0] + dy * q.u[1] + dz * q.u[2]) <= q.L / 2 + 0.01 && Math.abs(dx * q.v[0] + dy * q.v[1] + dz * q.v[2]) <= q.hd + 0.01) return true; }
    return false;
  };
  const trace = (x, y, z, dir) => {
    const P = [[x, y, z]]; let end = 'out';
    for (let i = 0; i < 700; i++) {
      let dn = 1e9; for (const c of src.pts) dn = Math.min(dn, Math.hypot(x - c.x, y - c.y, z - c.z)); for (const g of src.pl) dn = Math.min(dn, fPlDist(g, x, y, z) + 0.05); for (const f of src.fs) if (fsNear(f, x, y, z, 0.3)) for (const q of fsPlates(f)) dn = Math.min(dn, Math.hypot(x - q.C[0], y - q.C[1], z - q.C[2]) - Math.max(q.L / 2, q.hd) + 0.05);
      const hs = clamp(0.25 * dn, 0.01, 0.07) * dir;
      let e = fE(src, s, p, x, y, z), m = Math.hypot(e[0], e[1], e[2]); if (m < 1e-12) { end = 'stop'; break; }
      const mx = x + 0.5 * hs * e[0] / m, my = y + 0.5 * hs * e[1] / m, mz = z + 0.5 * hs * e[2] / m;
      e = fE(src, s, p, mx, my, mz); m = Math.hypot(e[0], e[1], e[2]); if (m < 1e-12) { end = 'stop'; break; }
      x += hs * e[0] / m; y += hs * e[1] / m; z += hs * e[2] / m; P.push([x, y, z]);
      if (x < X0 || x > X1 || y < Y0 || y > Y1 || z < Z0 || z > Z1) break;
      if (i > 2 && sink(x, y, z, dir > 0 ? -1 : 1)) { end = 'sink'; break; }
    }
    return { P, end };
  };
  const out = [];
  for (const sign of [1, -1]) {
    const seeds = [];
    for (const c of src.pts) if (Math.sign(c.q) === sign) {
      const n = Math.max(6, Math.round(per * Math.abs(c.q))), r0 = Math.max(0.06, c.r * 0.7);
      for (let k = 0; k < n; k++) { const yy = 1 - 2 * (k + 0.5) / n, rr = Math.sqrt(1 - yy * yy), a = k * 2.39996; seeds.push([c.x + r0 * rr * Math.cos(a), c.y + r0 * yy, c.z + r0 * rr * Math.sin(a)]); }
    }
    for (const g of src.pl) if (Math.sign(g.sig) === sign) {
      /* 両面の外向きの電場（出ていく電気力線の量）に比例して出発点を配る。外にほとんど出ない面からは線を出さない */
      const F = segFrame(g), L = F.L, N3 = F.n, n = Math.max(4, Math.round(per * Math.abs(g.sig * 1e-6) * L * g.d));
      const MU = Math.max(4, Math.round(24 * Math.sqrt(L / g.d))), MW = Math.max(3, Math.round(24 * Math.sqrt(g.d / L))), w = [], cand = [];
      for (const sd of [1, -1]) for (let i = 0; i < MU; i++) for (let j = 0; j < MW; j++) {
        const a = ((i + 0.5) / MU - 0.5) * L, b = ((j + 0.5) / MW - 0.5) * g.d, x = F.C[0] + F.u[0] * a + F.v[0] * b + sd * N3[0] * 0.05, y = F.C[1] + F.u[1] * a + F.v[1] * b + sd * N3[1] * 0.05, z = F.C[2] + F.u[2] * a + F.v[2] * b + sd * N3[2] * 0.05, e = fE(src, s, p, x, y, z);
        w.push(Math.max(0, sign * sd * (e[0] * N3[0] + e[1] * N3[1] + e[2] * N3[2]))); cand.push([x, y, z]);
      }
      const W = w.reduce((a, b) => a + b, 0), W0 = 2 * Math.PI * KC * Math.abs(g.sig * 1e-6) * w.length, nn = Math.round(n * Math.min(1, W / W0) + 1e-9);
      /* 面の上にむらなく散らすため、格子の順（ジグザグ）に累積する */
      let acc = 0, k = 0;
      for (let i = 0; i < w.length && k < nn; i++) { acc += w[i]; while (k < nn && acc >= (k + 0.5) / nn * W) { seeds.push(cand[i]); k++; } }
    }
    for (const f of src.fs) if (Math.sign(f.sig) === sign) {
      const PL = fsPlates(f), w = [], cand = []; let At = 0;
      for (const q of PL) { At += q.area; for (const sd of [1, -1]) { const x = q.C[0] + sd * q.n[0] * 0.05, y = q.C[1] + sd * q.n[1] * 0.05, z = q.C[2] + sd * q.n[2] * 0.05, e = fE(src, s, p, x, y, z); w.push(Math.max(0, sign * sd * (e[0] * q.n[0] + e[1] * q.n[1] + e[2] * q.n[2])) * q.area); cand.push([x, y, z]); } }
      const n = Math.max(4, Math.round(per * Math.abs(f.sig * 1e-6) * At)), W = w.reduce((a2, b2) => a2 + b2, 0), W0 = 2 * Math.PI * KC * Math.abs(f.sig * 1e-6) * 2 * At, nn = Math.round(n * Math.min(1, W / W0) + 1e-9);
      let acc = 0, k = 0;
      for (let i = 0; i < w.length && k < nn; i++) { acc += w[i]; while (k < nn && acc >= (k + 0.5) / nn * W) { seeds.push(cand[i]); k++; } }
    }
    for (const [x, y, z] of seeds) { const L = trace(x, y, z, sign); if (sign < 0 && L.end === 'sink') continue; if (L.P.length > 3) out.push(sign > 0 ? L.P : L.P.reverse()); }
  }
  if (p.Ex || p.Ey || p.Ez || s.zones.some(zn => vlen(zn.E))) {
    const tryS = (x, y, z) => { const e = fE(src, s, p, x, y, z), cx = (X0 + X1) / 2, cy = (Y0 + Y1) / 2; if (e[0] * (cx - x) + e[1] * (cy - y) + e[2] * (0 - z) > 0) { const L = trace(x, y, z, 1); if (L.P.length > 3) out.push(L.P); } };
    for (let a = 0.5; a < LAB_W; a += 1.5) for (let c = -2; c <= 2; c += 2) { tryS(a, Y0 + 0.01, c); tryS(a, Y1 - 0.01, c); }
    for (let a = 0.5; a < LAB_H; a += 1.5) for (let c = -2; c <= 2; c += 2) { tryS(X0 + 0.01, a, c); tryS(X1 - 0.01, a, c); }
    for (let a = 0.5; a < LAB_W; a += 1.5) for (let c = 0.5; c < LAB_H; c += 1.5) { tryS(a, c, Z0 + 0.01); tryS(a, c, Z1 - 0.01); }
  }
  return out;
}
function fEquip(src, p, zw) {
  const hh = 0.1, nx = Math.round(LAB_W / hh) + 1, ny = Math.round(LAB_H / hh) + 1, V = new Float64Array(nx * ny), bad = new Uint8Array(nx * ny), vals = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = i * hh, y = j * hh, k = j * nx + i; V[k] = fV(src, p, x, y, zw);
    for (const c of src.pts) if (Math.hypot(x - c.x, y - c.y, zw - c.z) < c.r) bad[k] = 1;
    if (!bad[k]) vals.push(V[k]);
  }
  if (vals.length < 4) return null;
  vals.sort((a, b) => a - b);
  const lo = vals[Math.floor(vals.length * 0.08)], hi = vals[Math.floor(vals.length * 0.92)];
  if (!(hi - lo > 1e-9)) return null;
  const dV = fNice((hi - lo) / 12), k0 = Math.ceil(vals[Math.floor(vals.length * 0.02)] / dV), k1 = Math.floor(vals[Math.floor(vals.length * 0.98)] / dV), out = [];
  if (k1 - k0 > 400) return null;
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx + 1, d = a + nx;
    if (bad[a] || bad[b] || bad[c] || bad[d]) continue;
    const va = V[a], vb = V[b], vc = V[c], vd = V[d], mn = Math.min(va, vb, vc, vd), mx = Math.max(va, vb, vc, vd), x = i * hh, y = j * hh;
    for (let k = Math.max(k0, Math.ceil(mn / dV)); k <= k1 && k * dV <= mx; k++) {
      const L = k * dV, P = [];
      const ed = (v1, v2, x1, y1, x2, y2) => { if ((v1 < L) !== (v2 < L)) { const t = (L - v1) / (v2 - v1); P.push(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, zw); } };
      ed(va, vb, x, y, x + hh, y); ed(vb, vc, x + hh, y, x + hh, y + hh); ed(vc, vd, x + hh, y + hh, x, y + hh); ed(vd, va, x, y + hh, x, y);
      if (P.length >= 6) out.push(...P.slice(0, 6)); if (P.length === 12) out.push(...P.slice(6, 12));
    }
  }
  return { pos: out, dV };
}
function fClear() { dropLabels(fieldGroup); fieldGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); fieldGroup.clear(); }
function drawField() {
  const s = R.s, p = R.p;
  if (!(p.efa || p.efl || p.eqp)) { if (FC.key) { fClear(); FC.key = ''; fLegend([]); } return; }
  qplRefresh(s);
  const src = fSrc(s);
  const key = JSON.stringify([p.efa, p.efs, p.efl, p.eqp, R.workZ, src.pts.map(c => [c.x.toFixed(3), c.y.toFixed(3), c.z.toFixed(3), c.q, c.r]), src.pl.map(g => [g.x1, g.y1, g.x2, g.y2, g.z, g.d, g.sig, g.ry, g.pvx]), src.fs.map(f => [f.x, f.z, f.ry, f.sig, fsSamples(f).key]), p.Ex, p.Ey, p.Ez, s.zones.map(zn => [zn.x, zn.y, zn.z, zn.w, zn.h, zn.d, zn.E, zn.f, zn.ph]), s.zones.some(zn => zn.f && vlen(zn.E)) ? (s.t || 0).toFixed(2) : 0, Theme.dark]);
  if (key === FC.key) return;
  /* 動いている間は重い計算を間引く */
  const now = performance.now(); if (R.playing && FC.key && now - FC.t < Math.max(300, 4 * (FC.cost || 0))) return;
  FC.key = key; FC.t = now; fClear(); const leg = [];
  const any = src.pts.length || src.pl.length || src.fs.length || p.Ex || p.Ey || p.Ez || s.zones.some(zn => vlen(zn.E));
  if (!any) { fLegend([]); return; }
  const zw = R.workZ;
  if (p.eqp) {
    const E = fEquip(src, p, zw);
    if (E && E.pos.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(E.pos, 3));
      const ls = new THREE.LineSegments(g, lineMat(C('q-pot'), 0.85)); ls.frustumCulled = false; fieldGroup.add(ls);
      leg.push([`等電位線（作業面 z ＝ ${fmt(zw, 3)} m の上）　ΔV ＝ ${fFmtV(E.dV)}`, C('q-pot')]);
    }
  }
  if (p.efl) {
    const lines = fLines(src, s, p), col = Theme.dark ? '#dfe6ee' : '#38414b', pos = [], heads = [];
    for (const L of lines) {
      for (let i = 1; i < L.length; i++) pos.push(...L[i - 1], ...L[i]);
      let tot = 0; for (let i = 1; i < L.length; i++) tot += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1], L[i][2] - L[i - 1][2]);
      let acc = 0; for (let i = 1; i < L.length; i++) { acc += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1], L[i][2] - L[i - 1][2]); if (acc >= tot / 2) { heads.push([L[i], [L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1], L[i][2] - L[i - 1][2]]]); break; } }
    }
    if (pos.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const ls = new THREE.LineSegments(g, lineMat(col, 0.55)); ls.frustumCulled = false; fieldGroup.add(ls);
      const cone = new THREE.InstancedMesh(new THREE.ConeGeometry(0.045, 0.13, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(col), transparent: true, opacity: 0.75 }), heads.length);
      heads.forEach(([P, d], i) => { const v = new THREE.Vector3(...d).normalize(); _q.setFromUnitVectors(UP, v); _m4.compose(new THREE.Vector3(...P), _q, new THREE.Vector3(1, 1, 1)); cone.setMatrixAt(i, _m4); });
      cone.frustumCulled = false; fieldGroup.add(cone);
    }
  }
  if (p.efa) {
    const pts = [];
    for (let x = 0.25; x < LAB_W; x += 0.5) for (let y = 0.25; y < LAB_H; y += 0.5) {
      if (src.pts.some(c => Math.hypot(x - c.x, y - c.y, zw - c.z) < c.r + 0.08)) continue;
      const e = fE(src, s, p, x, y, zw), m = Math.hypot(e[0], e[1], e[2]); if (m > 0) pts.push([x, y, e, m]);
    }
    if (pts.length) {
      const v = [];
      for (let x = 0.05; x < LAB_W; x += 0.1) for (let y = 0.05; y < LAB_H; y += 0.1) { if (src.pts.some(c => Math.hypot(x - c.x, y - c.y, zw - c.z) < c.r + 0.3)) continue; const e = fE(src, s, p, x, y, zw); v.push(Math.hypot(e[0], e[1], e[2])); }
      v.sort((a, b) => a - b);
      const ref = (v.length ? v[Math.floor(v.length * 0.99)] : pts[0][3]) || 1, pos = [], heads = [];
      const dir = p.efs === 'dir';
      for (const [x, y, e, m] of pts) { const k = Math.min(m / ref, 1.3); if (!dir && k < 0.03) continue; const L = dir ? 0.32 : 0.45 * k, u = [e[0] / m, e[1] / m, e[2] / m]; const a = [x - u[0] * L / 2, y - u[1] * L / 2, zw - u[2] * L / 2], b = [x + u[0] * L / 2, y + u[1] * L / 2, zw + u[2] * L / 2]; pos.push(...a, ...b); heads.push([b, u, L]); }
      leg.push([dir ? '電場の矢印：向きだけ（長さはそろえてある）' : `電場の矢印：長さは強さに比例（ふつうの長さ ≈ ${ref >= 1e3 ? fmt(ref / 1e3, 3) + ' kV/m' : fmt(ref, 3) + ' V/m'}）`, C('q-force')]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const col = C('q-force'), ls = new THREE.LineSegments(g, lineMat(col, 0.75)); ls.frustumCulled = false; fieldGroup.add(ls);
      const cone = new THREE.InstancedMesh(new THREE.ConeGeometry(0.035, 0.1, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(col), transparent: true, opacity: 0.8 }), heads.length);
      heads.forEach(([P, u, L], i) => { const sc = clamp(L / 0.3, 0.35, 1); _q.setFromUnitVectors(UP, new THREE.Vector3(...u)); _m4.compose(new THREE.Vector3(...P), _q, new THREE.Vector3(sc, sc, sc)); cone.setMatrixAt(i, _m4); });
      cone.frustumCulled = false; fieldGroup.add(cone);
    }
  }
  fLegend(leg);
  FC.cost = performance.now() - now;
}
/* ----- 選んだ部品の 3 本の矢印（x・y・z）：矢印をドラッグすると、その向きにだけ動く ----- */
const GZ_AX = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], GZ_COL = ['#e5484d', '#2fa84f', '#3d7bd9'], GZ_NAME = ['x', 'y', 'z'];
const gizmo = new THREE.Group(); gizmo.renderOrder = 999; scene.add(gizmo);
const gzParts = [];
(function buildGizmo() {
  const shaftG = new THREE.CylinderGeometry(0.018, 0.018, 0.78, 10), headG = new THREE.ConeGeometry(0.065, 0.22, 16), hitG = new THREE.CylinderGeometry(0.11, 0.11, 1.05, 8);
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(GZ_COL[i]), depthTest: false, transparent: true, opacity: 0.9 });
    const sh = new THREE.Mesh(shaftG, mat), hd = new THREE.Mesh(headG, mat), hit = new THREE.Mesh(hitG, new THREE.MeshBasicMaterial({ visible: false }));
    sh.position.y = 0.39 + 0.08; hd.position.y = 0.97; hit.position.y = 0.55;
    for (const m of [sh, hd]) m.renderOrder = 999;
    hit.userData.axis = i; g.add(sh, hd, hit);
    if (i === 0) g.rotation.z = -Math.PI / 2; else if (i === 2) g.rotation.x = Math.PI / 2;
    /* 反対向きにも短い軸（つかめる） */
    const back = new THREE.Mesh(shaftG, mat); back.position.y = -0.2; back.scale.y = 0.4; back.renderOrder = 999; g.add(back);
    const hitB = new THREE.Mesh(hitG, new THREE.MeshBasicMaterial({ visible: false })); hitB.position.y = -0.22; hitB.scale.y = 0.4; hitB.userData.axis = i; g.add(hitB);
    const lb = label(GZ_NAME[i], 'tag gz-lbl', new THREE.Vector3(0, 1.2, 0)); lb.element.style.color = GZ_COL[i]; lb.element.style.fontWeight = '800'; g.add(lb);
    gizmo.add(g); gzParts.push({ g, mat, hits: [hit, hitB], lb });
  }
  gizmo.visible = false;
})();
/* 動かせる部品の中心 */
function gzCenter(ref) {
  const c = gzCenter0(ref), it = ref && labGet(R.s, ref);
  if (c && it && ref.kind === 'curve' && it.mvM && c3On(it)) { const b = c3(it); return [b.x, b.y, b.z]; }
  if (!c || !it || !(ref.kind === 'curve' || ref.kind === 'fsurf') || it.mvM) return c;
  const F = crsRbOn(it) ? crsFrameOf(crsBody(it, ref.kind).sf) : crsStatic(it, ref.kind);
  return F ? crsW(F, c) : c;
}
function gzCenter0(ref) {
  const it = ref && labGet(R.s, ref); if (!it) return null;
  switch (ref.kind) {
    case 'body': case 'anchor': case 'pulley': case 'faucet': case 'gate': case 'rail': return [it.x, it.y, it.z || 0];
    case 'tank': case 'zone': return [it.x + it.w / 2, it.y + it.h / 2, it.z || 0];
    case 'fsurf': { if (R.fsPt && R.fsPt.id === it.id) { const k = R.fsPt.i, W = fsToW(it, it.ps[3 * k], it.ps[3 * k + 2]); return [W[0], it.ps[3 * k + 1], W[1]]; } const sm = fsSamples(it), W = fsToW(it, (sm.lo[0] + sm.hi[0]) / 2, (sm.lo[2] + sm.hi[2]) / 2); return [W[0], (sm.lo[1] + sm.hi[1]) / 2, W[1]]; }
    case 'seg': return segFrame(it).C;
    case 'curve': { const P = it.pts; let x = 0, y = 0; for (const q of P) { x += q[0]; y += q[1]; } x /= P.length; y /= P.length; const sf = crvSf(it); return sf.rev ? [sf.ax, y, it.z] : crvToW(sf, x, y, it.z, null); }
  }
  return null;
}
function gzMove(ref, dv) {
  const it = labGet(R.s, ref); if (!it) return;
  const [dx, dy, dz] = dv;
  switch (ref.kind) {
    case 'body': {
      const p0 = [it.x, it.y, it.z];
      it.x = clamp(it.x + dx, -3, LAB_W + 3); it.y = clamp(it.y + dy, it.r * 0.5, LAB_H + 2); it.z = clamp(it.z + dz, -ZW - 2, ZW + 2);
      const lo = it.shape === 'box' ? labHY(it) : it.r; if (R.p.floor && it.y < lo) it.y = lo;
      labGroupShift(R.s, it, [it.x - p0[0], it.y - p0[1], it.z - p0[2]]); if (it.soft && !R.playing) for (const o of labDragGroup(R.s, it, false).slice(1)) { o.x += it.x - p0[0]; o.y += it.y - p0[1]; o.z += it.z - p0[2]; o.contact = {}; } if (!R.playing && !R.s.t) for (const o of labDragGroup(R.s, it, false)) labMarkInitial(o);
      it.trail = []; it.sb = []; it.contact = {}; break;
    }
    case 'seg': it.x1 += dx; it.x2 += dx; it.y1 += dy; it.y2 += dy; it.z += dz; if (it.pvx !== undefined) it.pvx += dx; break;
    case 'curve': it.pts = it.pts.map(([x, y]) => [x + dx, y + dy]); it.z += dz; if (it.pvx !== undefined) it.pvx += dx; if (it.ax !== undefined) it.ax += dx; break;
    case 'tank': it.x += dx; it.y = Math.max(0, it.y + dy); it.z += dz; break;
    case 'fsurf': if (R.fsPt && R.fsPt.id === it.id) { fsPull(it, R.fsPt.i, fsDirL(it, [dx, dy, dz])); break; } it.x += dx; it.z += dz; if (dy) { it.y += dy; for (let q = 1; q < it.ps.length; q += 3) it.ps[q] += dy; } break;
    default: it.x += dx; it.y += dy; it.z = (it.z || 0) + dz;
  }
}

/* ----- 回す輪：箱は x・y・z 軸のまわり、板・曲線は「真上から見た向き」と「傾き」 ----- */
const RG_COL = { x: '#e5484d', y: '#2fa84f', z: '#3d7bd9', t: '#3d7bd9' };
const rings = new THREE.Group(); gizmo.add(rings);
const rgParts = {};
(function buildRings() {
  const vis = new THREE.TorusGeometry(0.72, 0.016, 8, 72), hitG = new THREE.TorusGeometry(0.72, 0.07, 6, 48);
  for (const k of ['x', 'y', 'z', 't']) {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(RG_COL[k]), depthTest: false, transparent: true, opacity: 0.75 });
    const g = new THREE.Group(), m = new THREE.Mesh(vis, mat), hit = new THREE.Mesh(hitG, new THREE.MeshBasicMaterial({ visible: false }));
    m.renderOrder = 999; hit.userData.ring = k; g.add(m, hit); rings.add(g); rgParts[k] = { g, mat, hit };
  }
})();
/* 部品ごとに使える輪と、その軸（ワールド座標） */
function rgAxes(ref) {
  const it = ref && labGet(R.s, ref); if (!it) return {};
  return crsRgAxes(ref);
  if (ref.kind === 'body' && it.shape === 'box') return { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  if (ref.kind === 'seg') { const ps = (it.ry || 0) * DEG; return { y: [0, 1, 0], t: [Math.sin(ps), 0, Math.cos(ps)] }; }
  if (ref.kind === 'fsurf') return R.fsPt && R.fsPt.id === it.id ? {} : { y: [0, 1, 0] };
  if (ref.kind === 'curve') { if (it.rev) return {}; const ps = (it.mvM ? 0 : it.ry || 0) * DEG; return it.mvM ? { t: [0, 0, 1] } : { y: [0, 1, 0], t: [Math.sin(ps), 0, Math.cos(ps)] }; }
  return {};
}
const _zA = new THREE.Vector3(0, 0, 1);
function rgUpdate(act) {
  const A = gizmo.visible ? rgAxes(R.sel) : {};
  for (const k of ['x', 'y', 'z', 't']) {
    const P = rgParts[k], a = A[k]; P.g.visible = !!a; P.hit.visible = false;
    if (!a) continue;
    P.g.quaternion.setFromUnitVectors(_zA, new THREE.Vector3(...a));
    P.mat.opacity = act === k ? 1 : act ? 0.3 : 0.7;
  }
}
function rgHit(e) {
  if (!gizmo.visible) return null;
  setRay(e);
  const hs = ray.intersectObjects(Object.values(rgParts).filter(P => P.g.visible).map(P => P.hit), false);
  return hs.length ? hs[0].object.userData.ring : null;
}
/* 画面の上で、中心のまわりにマウスが回った角度（反時計回りが正） */
function rgScreenAng(e, c) {
  const v = new THREE.Vector3(c[0], c[1], c[2]).project(camera), rc = renderer.domElement.getBoundingClientRect();
  const cx = rc.left + (v.x + 1) / 2 * rc.width, cy = rc.top + (1 - v.y) / 2 * rc.height;
  return Math.atan2(-(e.clientY - cy), e.clientX - cx);
}
function rgRotate(ref, k, a, th) {
  const it = labGet(R.s, ref); if (!it || !th) return;
  if (ref.kind === 'body') { const q = qaxis(a[0], a[1], a[2], th); it.qt = qnorm(qmul(q, it.qt)); labGroupTurn(R.s, it, q); if (!it.rigid && !it.fixed && it.shape === 'box') it.rigid = true; it.contact = {}; return; }
  if (crsRgRotate(ref, a, th)) return;
  if (ref.kind === 'fsurf') { it.ry = ((it.ry || 0) + th / DEG + 540) % 360 - 180; return; }
  if (k === 'y') {
    if (ref.kind === 'seg') { if (it.pvx === undefined) it.pvx = (it.x1 + it.x2) / 2; }
    else if (it.pvx === undefined) it.pvx = crvPv(it)[0];
    it.ry = ((it.ry || 0) + th / DEG + 540) % 360 - 180; return;
  }
  /* 傾き：板・曲線の面の中で、まん中のまわりに回す */
  const c = Math.cos(th), sn = Math.sin(th);
  if (ref.kind === 'seg') {
    const mx = (it.x1 + it.x2) / 2, my = (it.y1 + it.y2) / 2, R2 = (x, y) => [mx + (x - mx) * c - (y - my) * sn, my + (x - mx) * sn + (y - my) * c];
    [it.x1, it.y1] = R2(it.x1, it.y1); [it.x2, it.y2] = R2(it.x2, it.y2);
  } else {
    const xs = it.pts.map(q => q[0]), ys = it.pts.map(q => q[1]), mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
    if (it.ry && it.pvx === undefined) it.pvx = crvPv(it)[0];
    it.pts = it.pts.map(([x, y]) => [mx + (x - mx) * c - (y - my) * sn, my + (x - mx) * sn + (y - my) * c]);
  }
}
/* 輪の面とマウスの光線の交点から、軸のまわりの角度を求める（面を真横から見ているときは画面の上の角度で代用） */
function rgPlaneAng(e, c, a) {
  setRay(e);
  const A = new THREE.Vector3(...a), C = new THREE.Vector3(...c), pl = new THREE.Plane(A, -A.dot(C)), out = new THREE.Vector3();
  if (!ray.ray.intersectPlane(pl, out)) return null;
  const e1 = Math.abs(A.y) < 0.9 ? new THREE.Vector3(0, 1, 0).cross(A).normalize() : new THREE.Vector3(1, 0, 0).cross(A).normalize(), e2 = new THREE.Vector3().crossVectors(A, e1);
  out.sub(C); return Math.atan2(out.dot(e2), out.dot(e1));
}
function rgAng(e, d) { return d.useP ? rgPlaneAng(e, d.c, d.a) : rgScreenAng(e, d.c); }
function rgDown(e) {
  const k = rgHit(e); if (!k) return false;
  const ref = { kind: R.sel.kind, id: R.sel.id }, c = gzCenter(ref), a = rgAxes(ref)[k];
  const it = labGet(R.s, ref); if (ref.kind === 'body') { it.held = true; it.vx = it.vy = it.vz = 0; }
  setRay(e); const useP = Math.abs(ray.ray.direction.dot(new THREE.Vector3(...a))) > 0.25;
  R.drag = { kind: 'ring', ref, k, a, c, useP, last: null, snapData: labToJSON(R.s, R.p), tot: 0 }; R.drag.last = rgAng(e, R.drag);
  return true;
}
function rgDrag(e, d) {
  const ang = rgAng(e, d); if (ang === null || d.last === null) { d.last = ang; return; }
  let da = ang - d.last; d.last = ang;
  if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
  /* 画面の角度のときは、軸がカメラの側を向いていれば反時計回り ＝ 正の回転 */
  const toCam = new THREE.Vector3().subVectors(camera.position, new THREE.Vector3(...d.c));
  const sg = d.useP ? 1 : toCam.dot(new THREE.Vector3(...d.a)) >= 0 ? 1 : -1;
  rgRotate(d.ref, d.k, d.a, da * sg); d.tot += da * sg;
  R.dirty = true; R.ver++;
}
function rgUp(d) {
  const it = labGet(R.s, d.ref); if (!it) return;
  if (d.ref.kind === 'body') { it.held = false; if (!R.playing && d.pushed) for (const o of labDragGroup(R.s, it, false)) labMarkInitial(o); }
  if (d.k === 'y' && it.ry !== undefined) it.ry = Math.round(it.ry);
  for (const k of ['rx', 'rz', 'rw']) if (it[k] !== undefined && d.ref.kind !== 'body') it[k] = Math.round(it[k] * 10) / 10 || undefined;
  inspector(); R.dirty = true; R.ver++;
}
let gzHover = -1;
function gzUpdate() {
  const ref = R.sel, show = R.tool === 'select' && ref && ref.kind !== 'link' && gzCenter(ref);
  gizmo.visible = !!show; for (const P of gzParts) P.lb.visible = !!show;
  if (!show) return;
  const c = show; gizmo.position.set(c[0], c[1], c[2]);
  const dist = camera.position.distanceTo(gizmo.position), sc = dist * Math.tan(camera.fov * DEG / 2) * 0.24;
  gizmo.scale.setScalar(sc);
  const act = R.drag && R.drag.kind === 'axis' ? R.drag.axis : R.drag && R.drag.kind === 'ring' ? -2 : typeof gzHover === 'number' ? gzHover : -2;
  rgUpdate(R.drag && R.drag.kind === 'ring' ? R.drag.k : typeof gzHover === 'string' ? gzHover : null);
  gzParts.forEach((P, i) => { P.mat.opacity = act === i ? 1 : act >= 0 ? 0.35 : 0.85; P.g.scale.setScalar(act === i ? 1.12 : 1); });
}
function gzHit(e) {
  if (!gizmo.visible) return -1;
  setRay(e);
  const hs = ray.intersectObjects(gzParts.flatMap(P => P.hits), false);
  return hs.length ? hs[0].object.userData.axis : -1;
}
/* 矢印の軸の上で、マウスの光線にいちばん近い点の位置（軸に沿った座標 t） */
function gzParam(e, P0, A) {
  setRay(e);
  const O = ray.ray.origin, D = ray.ray.direction, w0 = [P0[0] - O.x, P0[1] - O.y, P0[2] - O.z];
  const b = A[0] * D.x + A[1] * D.y + A[2] * D.z, d = A[0] * w0[0] + A[1] * w0[1] + A[2] * w0[2], ee = D.x * w0[0] + D.y * w0[1] + D.z * w0[2];
  const den = 1 - b * b; if (den < 2e-3) return null;
  return (b * ee - d) / den;
}
function gzDown(e) {
  if (rgDown(e)) return true;
  const ax = gzHit(e); if (ax < 0) return false;
  const ref = { kind: R.sel.kind, id: R.sel.id }, c = gzCenter(ref), A = GZ_AX[ax], t0 = gzParam(e, c, A);
  if (t0 === null) { toast('この向きからは動かしにくいので、カメラを少し回してください'); return true; }
  const it = labGet(R.s, ref);
  if (ref.kind === 'body') { it.held = true; it.vx = it.vy = it.vz = 0; }
  R.drag = { kind: 'axis', ref, axis: ax, P0: c, A, last: t0, snapData: labToJSON(R.s, R.p), hist: ref.kind === 'body' ? [[performance.now(), it.x, it.y, it.z]] : null };
  return true;
}
function gzDrag(e, d) {
  const t = gzParam(e, d.P0, d.A); if (t === null) return;
  const dt = t - d.last; d.last = t;
  gzMove(d.ref, [d.A[0] * dt, d.A[1] * dt, d.A[2] * dt]);
  if (d.hist) { const b = labGet(R.s, d.ref); d.hist.push([performance.now(), b.x, b.y, b.z]); if (d.hist.length > 6) d.hist.shift(); }
}
function gzUp(d) {
  const it = labGet(R.s, d.ref); if (!it) return;
  const k = GZ_NAME[d.axis];
  if (d.ref.kind === 'body') {
    it.held = false; it[k] = snap(it[k]);
    if (!R.playing && d.pushed) { if (!R.s.t) { it.vx = it.vx0; it.vy = it.vy0; it.vz = it.vz0; } labMarkInitial(it); }
  } else if (d.pushed) {
    /* 方眼にそろえる（動かした向きだけ） */
    const c = gzCenter(d.ref), dv = [0, 0, 0]; if (d.ref.kind !== 'fsurf') { dv[d.axis] = snap(c[d.axis]) - c[d.axis]; gzMove(d.ref, dv); }
  }
  inspector(); R.dirty = true;
}
