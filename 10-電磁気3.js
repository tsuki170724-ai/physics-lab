'use strict';
/* ============================================================
   電気と磁気（追加）：抵抗の形状と温度・はく検電器・サイクロトロン・ホール効果
   画面の左に実験装置、右に読み取りと説明（狭い画面では下）を置く。
   ============================================================ */

/* 共通：右の説明欄の位置 */
function emCols(st, split = 0.58) {
  const W = st.w, Hh = st.h, wide = W >= 760;
  return wide ? { wide, lx0: 14, lx1: W * split, rx: W * split + 22, rw: W - W * split - 40, ry: 26, lh: Hh }
    : { wide, lx0: 10, lx1: W - 10, rx: 16, rw: W - 32, ry: Hh * 0.62, lh: Hh * 0.6 };
}
/* 電源装置・メーター（ベージュの箱に黒い表示窓） */
function emMeter(g, x, y, w, h, big, small, o = {}) {
  kBox(g, x, y, w, h, o.body || '#e9e4d8', { r: 7 });
  D.rect(g, x + 7, y + 7, w - 14, h * 0.46, '#20262c');
  D.text(g, big, x + w / 2, y + 7 + h * 0.23 + 1, { size: o.size || 15, weight: 700, align: 'center', base: 'middle', color: o.color || '#7dff9a', noClamp: true });
  if (small) D.text(g, small, x + w / 2, y + h - 9, { size: 11, weight: 700, align: 'center', color: '#3a342a', noClamp: true });
}
/* 説明欄の見出しと大きな値 */
function emBig(g, x, y, label, value, col) {
  D.text(g, label, x, y, { size: 12, color: C('ink-2') });
  D.text(g, value, x, y + 30, { size: 26, weight: 800, color: col || C('ink') });
}
/* 番号つきの手順（いまの手順を強調、終わった手順に ✓） */
function emSteps(g, x, y, w, items, cur, done) {
  let yy = y;
  items.forEach((t, i) => {
    const on = i === cur, ok = done && done[i];
    const h = 30;
    g.save(); rrPath(g, x, yy, w, h - 4, 8); g.fillStyle = on ? rgba(C('q-force'), 0.1) : rgba(C('sheet'), 0.85); g.fill(); g.strokeStyle = on ? C('q-force') : rgba(C('ink-3'), 0.4); g.lineWidth = on ? 1.6 : 1; g.stroke(); g.restore();
    D.circle(g, x + 15, yy + (h - 4) / 2, 9, ok ? '#2f9e44' : on ? C('q-force') : C('sheet'), ok || on ? null : C('ink-3'), 1.2);
    D.text(g, ok ? '✓' : String(i + 1), x + 15, yy + (h - 4) / 2 + 1, { size: 11, weight: 800, align: 'center', base: 'middle', color: ok || on ? '#fff' : C('ink-2'), noClamp: true });
    n1FitText(g, t, x + 32, yy + (h - 4) / 2 + 4, w - 40, { size: 12, weight: on ? 700 : 400, color: on ? C('ink') : C('ink-2') });
    yy += h;
  });
  return yy;
}

/* ---------- E-13 抵抗の形状と温度 ---------- */
const RES_MATS = {
  cu: { name: '銅', rho: 1.68e-8, a: 4.3e-3, col: '#c8783a' },
  al: { name: 'アルミニウム', rho: 2.65e-8, a: 4.2e-3, col: '#b4bdc5' },
  fe: { name: '鉄', rho: 9.7e-8, a: 6.5e-3, col: '#7f878f' },
  ni: { name: 'ニクロム', rho: 1.10e-6, a: 1.0e-4, col: '#9a8f80' },
  si: { name: '半導体（サーミスタ）', rho: 2.0e-3, a: 0, B: 3500, col: '#4b5563', semi: true },
};
function resRhoT(M, T) { return M.semi ? M.rho * Math.exp(M.B * (1 / (T + 273.15) - 1 / 293.15)) : M.rho * (1 + M.a * (T - 20)); }
const resRho = p => resRhoT(RES_MATS[p.mat], p.T);
const resS = p => Math.PI * (p.d * 1e-3 / 2) ** 2;
const resR = p => resRho(p) * p.L / resS(p);
function supNum(e) { const m = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }; return String(+e).split('').map(c => m[c] ?? c).join(''); }
function sciTxt(v, d = 2) { const e = Math.floor(Math.log10(Math.abs(v))), m = v / 10 ** e; return `${m.toFixed(d)}×10${supNum(e)}`; }
defineSim({
  id: 'E-13', title: '抵抗の形状と温度', stageHeight: 'clamp(340px, 66vh, 720px)',
  lead: '金属線の長さ・太さ・温度を変えて、電気抵抗を測ります。電源は電流を一定に保つので、電圧計の読みから R ＝ V／I が求まります。抵抗は長さに比例し、断面積に反比例します（R ＝ ρL／S）。金属は温度が上がると抵抗が大きくなります。',
  tools: [], speeds: [1],
  params: [
    { key: 'mat', label: '線の材料', type: 'select', value: 'ni', options: Object.entries(RES_MATS).map(([k, v]) => ({ label: v.name, value: k })) },
    { key: 'L', label: '長さ', sym: 'L', unit: 'm', min: 0.1, max: 2, step: 0.05, value: 1 },
    { key: 'd', label: '直径', sym: 'd', unit: 'mm', min: 0.1, max: 1, step: 0.05, value: 0.4 },
    { key: 'T', label: '線の温度', sym: 'T', unit: '℃', min: -50, max: 300, step: 5, value: 20 },
    { key: 'I', label: '流す電流（一定）', sym: 'I', unit: 'mA', min: 10, max: 500, step: 10, value: 100 },
  ],
  columns: [
    { key: 'L', label: '長さ', sym: 'L', unit: 'm', get: (s, p) => p.L, digits: 2 },
    { key: 'd', label: '直径', sym: 'd', unit: 'mm', get: (s, p) => p.d, digits: 2 },
    { key: 'S', label: '断面積', sym: 'S', unit: 'mm²', get: (s, p) => resS(p) * 1e6, sig: 3 },
    { key: 'iS', label: '断面積の逆数 1／S', unit: 'mm⁻²', get: (s, p) => 1 / (resS(p) * 1e6), sig: 3 },
    { key: 'T', label: '温度', sym: 'T', unit: '℃', get: (s, p) => p.T, digits: 0 },
    { key: 'R', label: '抵抗', sym: 'R', unit: 'Ω', get: (s, p) => resR(p), sig: 3 },
    { key: 'rho', label: '抵抗率', sym: 'ρ', unit: '×10⁻⁸ Ω·m', get: (s, p) => resRho(p) * 1e8, sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'L', y: 'R', fit: 'prop' } },
  series: [],
  init() {
    const ions = [], els = [];
    for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) ions.push({ u: (i + 0.5 + (j % 2) * 0.5) / 12, v: (j + 0.5) / 3, ph: Math.random() * TAU, ph2: Math.random() * TAU });
    for (let k = 0; k < 22; k++) els.push({ u: Math.random(), v: 0.1 + Math.random() * 0.8, vx: 0, vy: 0, flash: 0 });
    return { ions, els, ph: 0 };
  },
  update(s, p, dt) {
    s.ph += dt;
    /* 拡大図の電子：電流と逆向きに流れ、ふるえる陽イオンにぶつかって向きを変える（見やすく誇張） */
    const M = RES_MATS[p.mat], TK = p.T + 273.15;
    const rate = M.semi ? 2.5 : clamp(3 + 7 * (TK / 293) ** 1.3, 3, 26);
    for (const e of s.els) {
      e.vx += (-0.32 - e.vx) * Math.min(1, dt * 2.5);
      e.u += e.vx * dt * 0.5; e.v += e.vy * dt;
      if (Math.random() < rate * dt) { const a = Math.random() * TAU; e.vx = 0.45 * Math.cos(a); e.vy = 0.45 * Math.sin(a); e.flash = 0.2; }
      e.vy *= Math.exp(-dt * 2.5); e.flash = Math.max(0, e.flash - dt);
      if (e.u < 0) e.u += 1; if (e.u > 1) e.u -= 1;
      if (e.v < 0.08) { e.v = 0.08; e.vy = Math.abs(e.vy); } if (e.v > 0.92) { e.v = 0.92; e.vy = -Math.abs(e.vy); }
    }
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const M = RES_MATS[p.mat], R = resR(p), V = R * p.I * 1e-3, rho = resRho(p), K = emCols(st, 0.76), W = st.w;
    const ink = C('ink');
    /* 定規つきの板（0〜2 m）。左の端子を 0 に、右の端子を L の目盛りに */
    const x0 = K.lx0 + 28, x1 = K.lx1 - 22, sc = (x1 - x0) / 2, by = 150;
    kBox(g, x0 - 22, by - 6, x1 - x0 + 44, 44, Theme.dark ? '#5b4a36' : '#e3cfa6', { r: 6 });
    for (let k = 0; k <= 20; k++) { const x = x0 + k * 0.1 * sc, big = k % 5 === 0; D.line(g, x, by + 38 - (big ? 14 : 8), x, by + 38, '#6b5434', 1); if (big) D.text(g, `${k / 10}`, x, by + 22, { size: 10, align: 'center', color: '#6b5434', noClamp: true }); }
    D.text(g, 'm', x1 + 14, by + 34, { size: 10, color: '#6b5434', noClamp: true });
    const xa = x0, xb = x0 + p.L * sc, wy = by + 2, th = clamp(1.5 + p.d * 9, 2, 10);
    let col = M.col;
    if (p.T > 100) col = mixHex(col, '#ff4d1f', clamp((p.T - 100) / 260, 0, 0.75));
    if (p.T < 0) col = mixHex(col, '#bfe3ff', clamp(-p.T / 60, 0, 0.6));
    if (p.T > 150) { g.save(); g.shadowColor = '#ff6a2a'; g.shadowBlur = clamp((p.T - 150) / 10, 2, 18); kMetal(g, xa, wy - th / 2, xb - xa, th, col, { r: th / 2, vert: false }); g.restore(); }
    else kMetal(g, xa, wy - th / 2, xb - xa, th, col, { r: th / 2, vert: false });
    for (const x of [xa, xb]) { kMetal(g, x - 6, wy - 13, 12, 26, '#8b939b', { r: 3 }); D.circle(g, x, wy - 6, 2.4, '#4a5258'); }
    D.text(g, `${M.name}の線　L ＝ ${fmtFix(p.L, 2)} m、直径 ${fmtFix(p.d, 2)} mm、${fmt(p.T, 3)} ℃`, K.lx0 + 6, 24, { size: 12.5, weight: 700, color: ink });
    /* 電圧計（上）と電源装置（電流一定、下） */
    const mw = 128, mh = 66, vy0 = 42, my = by + 74;
    const vmx = clamp((xa + xb) / 2 - mw / 2, K.lx0 + 4, K.lx1 - mw - 4), psx = K.lx0 + 4;
    kWire(g, [[xa, wy - 13], [xa, vy0 + mh / 2], [vmx, vy0 + mh / 2]], C('q-pot'), 1.6);
    kWire(g, [[xb, wy - 13], [xb, vy0 + mh / 2 + (xb < vmx + mw ? 18 : 0)], [vmx + mw, vy0 + mh / 2 + (xb < vmx + mw ? 18 : 0)]], C('q-pot'), 1.6);
    kWire(g, [[xa - 4, wy + 13], [xa - 4, my + mh / 2], [psx + mw, my + mh / 2]], ink, 2);
    kWire(g, [[xb + 4, wy + 13], [xb + 4, my + mh + 12], [psx + mw / 2, my + mh + 12], [psx + mw / 2, my + mh]], ink, 2);
    emMeter(g, vmx, vy0, mw, mh, V >= 1 ? `${fmtFix(V, 3)} V` : `${fmtFix(V * 1000, 2)} mV`, '電圧計', { color: '#ffd76a' });
    emMeter(g, psx, my, mw, mh, `${fmt(p.I, 3)} mA`, '電源（電流一定）');
    /* 導線の中の拡大図（虫めがね） */
    const zy = my + mh + 40, zh = Math.min(260, (K.wide ? st.h : K.ry - 14) - zy - 16), zx = K.lx0 + 8, zw = K.lx1 - K.lx0 - 16;
    if (zh > 70) {
      const lx = (xa + xb) / 2;
      g.save(); g.strokeStyle = rgba(C('ink-3'), 0.6); g.setLineDash([4, 4]); g.beginPath(); g.moveTo(lx - 8, wy + 8); g.lineTo(Math.max(zx + zw * 0.45, psx + mw + 16), zy); g.moveTo(lx + 8, wy + 8); g.lineTo(zx + zw * 0.85, zy); g.stroke(); g.restore();
      D.circle(g, lx, wy, 11, null, C('ink-2'), 1.6);
      g.save(); rrPath(g, zx, zy, zw, zh, 14); g.fillStyle = Theme.dark ? '#1c2228' : mixHex(M.col, '#ffffff', 0.86); g.fill(); g.strokeStyle = C('ink-2'); g.lineWidth = 1.4; g.stroke(); g.clip();
      const TK = p.T + 273.15, ir = Math.min(10, zh / 9), amp = ir * 0.32 * Math.sqrt(TK / 293) * (M.semi ? 0.6 : 1);
      for (const q of s.ions) {
        const X = zx + 10 + q.u * (zw - 20) + Math.sin(s.ph * 21 + q.ph) * amp, Y = zy + 16 + q.v * (zh - 40) + Math.cos(s.ph * 17 + q.ph2) * amp;
        kBall(g, X, Y, ir, mixHex(M.col, '#ffffff', 0.12));
        D.text(g, '+', X, Y + 1, { size: 10, weight: 800, align: 'center', base: 'middle', color: '#fff', noClamp: true });
      }
      for (const e of s.els) { const X = zx + e.u * zw, Y = zy + 10 + e.v * (zh - 34); if (e.flash > 0) kGlow(g, X, Y, 9, '#ffd84a', e.flash * 4); kParticle(g, X, Y, 3, '#3d7bd9', 2); }
      g.restore();
      D.text(g, '導線の中（拡大図）　青：電子　灰：陽イオン（温度が高いほど大きくふるえ、電子がぶつかりやすい）', zx + 10, zy + zh - 9, { size: 10.5, color: C('ink-2'), bg: rgba(C('sheet'), 0.85) });
      D.arrow(g, zx + zw - 100, zy + 14, zx + zw - 30, zy + 14, C('q-force'), 2, 7);
      D.text(g, '電流', zx + zw - 106, zy + 18, { size: 10.5, align: 'right', color: C('q-force'), bg: rgba(C('sheet'), 0.85) });
    }
    /* 右：結果と式（文字だけ） */
    const rx = K.rx; let y = K.ry + (K.wide ? 6 : 0);
    emBig(g, rx, y, '抵抗 R ＝ V／I', `${R >= 1000 ? fmt(R, 4) : fmt(R, 3)} Ω`, C('q-pot'));
    y += 62;
    D.text(g, 'R ＝ ρL／S', rx, y, { size: 14, weight: 800, color: ink }); y += 24;
    for (const t of [`ρ ＝ ${sciTxt(rho)} Ω·m`, `L ＝ ${fmtFix(p.L, 2)} m`, `S ＝ ${sciTxt(resS(p))} m²`]) { D.text(g, t, rx, y, { size: 12.5, color: C('ink-2') }); y += 20; }
    void W;
  },
  readouts(s, p) {
    const M = RES_MATS[p.mat], R = resR(p), rho = resRho(p);
    const out = [
      { label: '断面積', sym: 'S', v: resS(p) * 1e6, unit: 'mm²', sig: 3 },
      { label: '抵抗率', sym: 'ρ', v: rho * 1e8, unit: '×10⁻⁸ Ω·m', sig: 3 },
      { label: '電圧計の読み', sym: 'V', v: R * p.I * 1e-3, unit: 'V', sig: 3 },
      { label: '抵抗 V／I', sym: 'R', v: R, unit: 'Ω', sig: 4 },
      { label: '抵抗率の 20 ℃ のときとの比', v: rho / M.rho, unit: '倍', sig: 3 },
    ];
    if (!M.semi) out.push({ label: '抵抗率の温度係数', sym: 'α', v: M.a * 1e3, unit: '×10⁻³ /K', sig: 2 });
    return out;
  },
  readNote: '「いまの値を記録」で表に記録し、グラフの横軸を長さ・断面積の逆数・温度に変えて比べましょう。',
});

/* ---------- E-14 はく検電器 ---------- */
/* 図の単位は cm。電荷は ＋・− の印 1 つを 1 個として数える */
const ES = { px: 12, py: 26, pw: 10, rodY: 13, leafL: 6.5, jar: [4, 3, 16, 16] };
const ES_STEPS = ['帯電した棒を金属板に近づける', '棒を近づけたまま、指で金属板にさわる', '指をはなす', '棒を遠ざける'];
defineSim({
  id: 'E-14', title: 'はく検電器', stageHeight: 'clamp(340px, 66vh, 720px)',
  lead: '帯電した棒をドラッグして、はく検電器の金属板に近づけたり、ふれさせたりします。指で金属板にさわると、電子が人体を通って出入りします。静電誘導で、はく（金属の薄い膜）が開いたり閉じたりするようすを調べましょう。',
  tools: [], speeds: [1],
  params: [
    { key: 'rod', label: '帯電させた棒', type: 'seg', value: 'ebo', options: [{ label: 'エボナイト棒（−）', value: 'ebo' }, { label: 'ガラス棒（＋）', value: 'gla' }] },
    { key: 'touch', label: '指で金属板にさわる', type: 'check', value: false },
    { key: 'ec', label: '動く電子の流れを表示', type: 'check', value: true, group: '表示' },
  ],
  groupHints: { '条件': 'エボナイト棒は毛皮で、ガラス棒は絹でこすって帯電させたもの' },
  actions: [
    { label: '棒をこすり直す', run: (s, p) => { s.qr = p.rod === 'ebo' ? -12 : 12; } },
    { label: 'はく検電器の電荷を 0 にする', run: s => { s.Q = 0; s.steps = [false, false, false, false]; } },
  ],
  series: [
    { key: 'ql', label: 'はくの電荷', unit: '個', get: s => s.ql },
    { key: 'qp', label: '金属板の電荷', unit: '個', get: s => s.qp },
    { key: 'Q', label: 'はく検電器全体の電荷', unit: '個', get: s => s.Q },
    { key: 'th', label: 'はくの開き', unit: '°', get: s => s.th },
  ],
  graph: { x: 't', y: 'ql' },
  init(p, r) {
    const old = r && r.s && r.s.qr !== undefined ? r.s : null;
    return { rx: 24, ry: 30, qr: old ? old.qr : (p.rod === 'ebo' ? -12 : 12), rodKind: p.rod, Q: 0, qp: 0, ql: 0, th: 0, flow: [], k: 0, contact: false, steps: [false, false, false, false], touch0: false };
  },
  update(s, p, dt) {
    if (s.rodKind !== p.rod) { s.rodKind = p.rod; s.qr = p.rod === 'ebo' ? -12 : 12; }
    /* 棒の先と金属板の距離から、板に引き寄せられる電荷の割合 k を決める */
    const dx = s.rx - ES.px, dy = s.ry - (ES.py + 0.6), dist = Math.max(0, Math.hypot(Math.max(0, Math.abs(dx) - ES.pw / 2), dy));
    s.k = 0.9 / (1 + (dist / 3.4) ** 4);
    s.contact = dist < 0.7;
    if (s.contact) { const want = (s.qr + s.Q) * 0.4, dq = (want - s.Q) * Math.min(1, dt * 3); s.Q += dq; s.qr -= dq; }
    if (p.touch) s.Q += (-2 * s.k * s.qr - s.Q) * Math.min(1, dt * 3.5);       // 大地とつながると、はくの電荷が 0 になるまで電子が出入りする
    const prevQl = s.ql, prevQ = s._Q ?? s.Q;
    const qp = s.Q * 0.5 - s.k * s.qr, ql = s.Q * 0.5 + s.k * s.qr;
    s.qp += (qp - s.qp) * Math.min(1, dt * 6); s.ql += (ql - s.ql) * Math.min(1, dt * 6);
    s.th += (58 * (1 - Math.exp(-Math.max(0, Math.abs(s.ql) - 0.4) / 3.2)) - s.th) * Math.min(1, dt * 4);
    /* 手順の進み具合 */
    const near = s.k > 0.3, St = s.steps;
    if (near) St[0] = true;
    if (St[0] && near && p.touch) St[1] = true;
    if (St[1] && !p.touch && near && Math.abs(s.Q) > 1) St[2] = true;
    if (St[2] && s.k < 0.05 && Math.abs(s.Q) > 1) St[3] = true;
    if (!near && !St[2]) { St[0] = St[1] = false; }
    /* 電子の流れ（見た目） */
    if (p.ec) {
      const dql = s.ql - prevQl, dQ = s.Q - prevQ;
      if (Math.abs(dql) > 0.004 && s.flow.length < 60 && Math.random() < Math.min(1, Math.abs(dql) * 60)) s.flow.push({ u: dql < 0 ? 0 : 1, dir: dql < 0 ? 1 : -1 });
      if (p.touch && Math.abs(dQ) > 0.004 && s.flow.length < 80 && Math.random() < Math.min(1, Math.abs(dQ) * 60)) s.flow.push({ f: true, u: dQ < 0 ? 0 : 1, dir: dQ < 0 ? 1 : -1 });
    }
    s._Q = s.Q;
    for (const e of s.flow) e.u += e.dir * dt * 1.3;
    s.flow = s.flow.filter(e => e.u >= -0.05 && e.u <= 1.05);
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const K = emCols(st, 0.66);
    /* 装置の座標：左の欄に収まるように */
    const avail = K.wide ? K.lx1 - K.lx0 : st.w - 20, ah = K.wide ? st.h - 20 : K.ry - 20;
    const scale = Math.min(avail / 42, ah / 37), ox = K.lx0 + (avail - 42 * scale) / 2 + 2 * scale, oy = 10 + (ah - 36 * scale) / 2 + 36 * scale;
    const X = x => ox + x * scale, Y = y => oy - y * scale, L = v => v * scale;
    /* 机 */
    D.line(g, X(-2), Y(ES.jar[1]), X(40), Y(ES.jar[1]), C('ink-2'), 1.5);
    g.save(); g.fillStyle = rgba(C('ink-3'), 0.08); g.fillRect(X(-2), Y(ES.jar[1]), L(42), L(ES.jar[1])); g.restore();
    /* ガラスびん・ゴム栓・金属棒・金属板 */
    const [jx, jy, jw, jh] = ES.jar, metal = '#b9c1c8';
    kGlass(g, X(jx), Y(jy + jh), L(jw), L(jh), Math.min(18, L(1.4)));
    kBox(g, X(ES.px - 1.7), Y(jy + jh + 0.9), L(3.4), L(1.8), '#3b3f45', { r: 4, shadow: false });
    kMetal(g, X(ES.px - 0.35), Y(ES.py), L(0.7), L(ES.py - ES.rodY), metal, { vert: true });
    kMetal(g, X(ES.px - ES.pw / 2), Y(ES.py + 0.9), L(ES.pw), L(0.9), metal, { vert: false, r: 3 });
    D.circle(g, X(ES.px), Y(ES.rodY), L(0.45), metal, mixHex(metal, '#000', 0.4), 1);
    /* はく（金色の薄い膜）：同じ符号の電荷どうしが反発して開く */
    const th = s.th * DEG, Lf = L(ES.leafL), hx = X(ES.px), hy = Y(ES.rodY);
    const leaf = sg => {
      const a = sg * th / 2, ex = hx + Math.sin(a) * Lf, ey = hy + Math.cos(a) * Lf, wdt = L(0.9);
      g.save(); g.translate(hx, hy); g.rotate(-a);
      const gr = g.createLinearGradient(-wdt / 2, 0, wdt / 2, 0); gr.addColorStop(0, '#b8860b'); gr.addColorStop(0.5, '#ffe28a'); gr.addColorStop(1, '#c99a1d');
      g.fillStyle = gr; g.beginPath(); g.moveTo(-wdt * 0.3, 0); g.lineTo(wdt * 0.3, 0); g.lineTo(wdt / 2, Lf); g.lineTo(-wdt / 2, Lf); g.closePath(); g.fill(); g.restore();
      return [ex, ey];
    };
    const tipL = leaf(-1), tipR = leaf(1);
    const fsz = clamp(L(1.0), 12, 20);
    const sym = (x, y, sgn) => D.text(g, sgn > 0 ? '＋' : '−', x, y, { size: fsz, weight: 800, align: 'center', base: 'middle', color: C(sgn > 0 ? 'q-pos' : 'q-neg'), noClamp: true });
    const nP = Math.min(14, Math.round(Math.abs(s.qp))); for (let i = 0; i < nP; i++) sym(X(ES.px - ES.pw / 2 + 0.7) + L(ES.pw - 1.4) * (nP > 1 ? i / (nP - 1) : 0.5), Y(ES.py + 1.75), Math.sign(s.qp));
    const nL = Math.min(12, Math.round(Math.abs(s.ql)));
    for (let i = 0; i < nL; i++) { const side = i % 2 ? tipR : tipL, k2 = Math.floor(i / 2), m2 = Math.max(1, Math.ceil(nL / 2)), f = 0.3 + 0.62 * (m2 > 1 ? k2 / (m2 - 1) : 0.5); sym(hx + (side[0] - hx) * f + (i % 2 ? 1 : -1) * L(1.0), hy + (side[1] - hy) * f, Math.sign(s.ql)); }
    /* 電子の流れ */
    for (const e of s.flow) {
      const x = e.f ? X(ES.px - ES.pw / 2) - L(9) * e.u : X(ES.px), y = e.f ? Y(ES.py + 1.2) + L(3) * e.u : Y(ES.py) + (Y(ES.rodY) - Y(ES.py)) * e.u;
      kParticle(g, x, y, 2.8, '#3d7bd9', 2.2);
    }
    /* 指 */
    if (p.touch) {
      const fx = X(ES.px - ES.pw / 2 + 0.3), fy = Y(ES.py + 1.3);
      g.save(); g.translate(fx, fy); g.rotate(-0.32);
      const gr = g.createLinearGradient(0, -L(1.2), 0, L(1.2)); gr.addColorStop(0, '#f2c9a5'); gr.addColorStop(1, '#d99f77');
      g.fillStyle = gr; g.strokeStyle = '#a8724e'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(-L(12), -L(1.1)); g.lineTo(-L(1.2), -L(1.1)); g.arc(-L(1.2), 0, L(1.1), -Math.PI / 2, Math.PI / 2); g.lineTo(-L(12), L(1.1)); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,240,230,0.7)'; g.beginPath(); g.ellipse(-L(1.5), -L(0.2), L(0.7), L(0.5), 0, 0, TAU); g.fill();
      g.restore();
      D.text(g, '指（人体を通して大地につながる）', fx - L(12), fy + L(4.2), { size: 11, color: C('ink-2'), bg: rgba(C('sheet'), 0.85) });
    }
    /* 帯電した棒（先 ＝ rx, ry。持ち手の側は右上） */
    const ax = X(s.rx), ay = Y(s.ry), ang = -0.3, len = L(15), ux = Math.cos(ang), uy = Math.sin(ang), ex = ax + ux * len, ey = ay + uy * len, rw = L(1.3);
    g.save(); g.translate(ax, ay); g.rotate(ang);
    const rg = g.createLinearGradient(0, -rw / 2, 0, rw / 2);
    if (p.rod === 'ebo') { rg.addColorStop(0, '#5a5f66'); rg.addColorStop(0.4, '#2a2d31'); rg.addColorStop(1, '#121417'); }
    else { rg.addColorStop(0, 'rgba(235,248,255,0.95)'); rg.addColorStop(0.5, 'rgba(190,220,238,0.7)'); rg.addColorStop(1, 'rgba(150,185,210,0.9)'); }
    g.fillStyle = rg; rrPath(g, 0, -rw / 2, len, rw, rw / 2); g.fill(); g.strokeStyle = p.rod === 'ebo' ? '#0d0f11' : 'rgba(90,120,140,0.8)'; g.lineWidth = 1; g.stroke();
    g.fillStyle = p.rod === 'ebo' ? '#8a6a48' : '#6c8fa6'; rrPath(g, len * 0.72, -rw * 0.62, len * 0.28, rw * 1.24, rw * 0.5); g.fill();
    g.restore();
    const nr = Math.min(12, Math.round(Math.abs(s.qr)));
    for (let i = 0; i < nr; i++) { const f = (i + 0.6) / nr * 0.62; sym(ax + ux * len * f, ay + uy * len * f, Math.sign(s.qr)); }
    if (s.contact) D.text(g, 'ふれている', ax, ay - 16, { size: 11, weight: 700, align: 'center', color: C('q-force'), bg: rgba(C('sheet'), 0.85) });
    D.text(g, '棒をドラッグ', ax - 10, ay + L(1.6), { size: 11, align: 'right', color: C('ink-2'), bg: rgba(C('sheet'), 0.8) });
    /* 右：電荷の内わけと手順 */
    const rx = K.rx, rwid = K.rw; let y = K.ry + (K.wide ? 4 : 0);
    emBig(g, rx, y, 'はくの開き', `${fmtFix(s.th, 0)}°`, s.th > 4 ? C('q-heat') : C('ink-2'));
    D.text(g, s.th < 4 ? 'はくは閉じている' : `はくは ${s.ql > 0 ? '＋' : '−'} に帯電して開いている`, rx + 90, y + 28, { size: 12, weight: 700, color: C('ink') });
    y += 52;
    if (st.h - y > 140) {
      D.text(g, '静電誘導で帯電させる手順', rx, y, { size: 12, weight: 700 }); y += 8;
      const cur = s.steps.findIndex(v => !v);
      y = emSteps(g, rx, y, rwid, ES_STEPS, cur, s.steps);
      if (s.steps[3]) D.text(g, `はくは棒と逆の ${s.Q > 0 ? '＋' : '−'} の電荷で開いたまま！`, rx, y + 14, { size: 12, weight: 800, color: '#2f9e44' });
    }
    s._view = { ox, oy, scale };
  },
  pointer: {
    hover(s, p, w) { return lesRodHit(s, w) ? 'grab' : ''; },
    down(s, p, w, r) { const q = lesW(s, w); if (!lesRodHit(s, w)) return false; s.drag = { ox: q.x - s.rx, oy: q.y - s.ry }; if (!r.playing) r.setPlaying(true); return true; },
    move(s, p, w) {
      if (!s.drag) return; const q = lesW(s, w);
      s.rx = clamp(q.x - s.drag.ox, ES.px - ES.pw / 2 - 2, 25); s.ry = clamp(q.y - s.drag.oy, ES.py + 0.95, 31.5);
    },
    up(s) { s.drag = null; },
  },
  readouts(s) {
    return [
      { label: '棒の電荷', v: s.qr, unit: '個', digits: 1 },
      { label: '金属板の電荷', v: s.qp, unit: '個', digits: 1 },
      { label: 'はくの電荷', v: s.ql, unit: '個', digits: 1 },
      { label: 'はく検電器全体の電荷', v: s.Q, unit: '個', digits: 1 },
      { label: 'はくの開き', v: s.th, unit: '°', digits: 0 },
    ];
  },
  readNote: '電荷は ＋・− の印 1 つを 1 個として数えています。棒を金属板にふれさせると、電荷の一部が移ります。',
});
function lesW(s, w) { const v = s._view; return v ? { x: (w.px - v.ox) / v.scale, y: (v.oy - w.py) / v.scale } : { x: 0, y: 0 }; }
function lesRodHit(s, w) {
  const q = lesW(s, w), ang = -0.3, ux = Math.cos(ang), uy = -Math.sin(ang);
  const dx = q.x - s.rx, dy = q.y - s.ry, t = clamp(dx * ux + dy * uy, -0.5, 15), qx = s.rx + ux * t, qy = s.ry + uy * t;
  return Math.hypot(q.x - qx, q.y - qy) < 1.8;
}

/* ---------- E-15 サイクロトロン ---------- */
const CY_PART = {
  p: { name: '陽子', q: QE, m: MP },
  d: { name: '重陽子', q: QE, m: 3.344e-27 },
  a: { name: 'α粒子', q: 2 * QE, m: 6.645e-27 },
};
const CY_R = 0.5, CY_G = 0.03;      // D の半径・すきま [m]
const cyFc = p => CY_PART[p.part].q * p.B / (TAU * CY_PART[p.part].m);
const cyKmax = p => (CY_PART[p.part].q * p.B * CY_R) ** 2 / (2 * CY_PART[p.part].m) / QE / 1e6;
defineSim({
  id: 'E-15', title: 'サイクロトロン', stageHeight: 'clamp(340px, 66vh, 720px)',
  lead: '一様な磁場の中に、半円形の 2 つの電極（D 電極）を向かい合わせて置き、すきまに交流電圧をかけます。粒子は D の中で半円をえがき、すきまを通るたびに加速されます。半円 1 つにかかる時間は速さによらないので、交流の周波数を粒子の回る周波数に合わせると、半径が大きくなりながら加速され続けます。',
  timeUnit: 'ns', clockDigits: 0, watchDigits: 0,
  timeScale: p => (TAU * CY_PART[p.part].m / (CY_PART[p.part].q * p.B)) * 1e9 * 1.4,
  dt: p => (TAU * CY_PART[p.part].m / (CY_PART[p.part].q * p.B)) * 1e9 / 2400,
  maxSteps: 4000, speeds: [0.25, 0.5, 1, 2, 4],
  params: [
    { key: 'part', label: '粒子', type: 'seg', value: 'p', reset: true, options: Object.entries(CY_PART).map(([k, v]) => ({ label: v.name, value: k })) },
    { key: 'B', label: '磁束密度', sym: 'B', unit: 'T', min: 0.5, max: 2, step: 0.05, value: 1, reset: true },
    { key: 'V', label: '交流電圧の最大値', sym: 'V_0', unit: 'kV', min: 20, max: 300, step: 10, value: 100, reset: true },
    { key: 'res', label: '交流の周波数を、粒子の回る周波数に合わせる', type: 'check', value: true, reset: true },
    { key: 'fr', label: '交流の周波数（粒子の周波数の何倍か）', unit: '倍', min: 0.9, max: 1.1, step: 0.005, value: 1.02, reset: true, show: p => !p.res },
    { key: 'sv', label: '速度', type: 'check', value: true, group: '表示', color: 'q-vel' },
  ],
  graph: { x: 't', y: 'K' },
  init() { return { x: 0, y: 0, vx: 0, vy: 2e5, path: [[0, 0]], out: false, cross: 0, inGap: true, kick: [], K0: 0 }; },
  update(s, p, dt) {
    if (s.out) { s.x += s.vx * dt * 1e-9; s.y += s.vy * dt * 1e-9; s.path.push([s.x, s.y]); if (Math.hypot(s.x, s.y) > 0.66) return 'pause'; return; }
    const P = CY_PART[p.part], h = dt * 1e-9, qm = P.q / P.m, f = cyFc(p) * (p.res ? 1 : p.fr);
    const Vt = p.V * 1e3 * Math.cos(TAU * f * (s.t * 1e-9));
    const inGap = Math.abs(s.x) < CY_G / 2, Ex = inGap ? Vt / CY_G : 0;   // 左の D が ＋ のとき、すきまの電場は右向き
    if (inGap && !s.inGap) s.K0 = 0.5 * P.m * (s.vx * s.vx + s.vy * s.vy);
    let vx = s.vx + qm * Ex * h / 2, vy = s.vy;
    const tz = -qm * p.B * h / 2, sz = 2 * tz / (1 + tz * tz);          // 磁場は紙面の表から裏へ（⊗）
    const vpx = vx + vy * tz, vpy = vy - vx * tz;
    vx += vpy * sz; vy -= vpx * sz; vx += qm * Ex * h / 2;
    s.vx = vx; s.vy = vy; s.x += vx * h; s.y += vy * h;
    if (s.inGap && !inGap) { s.cross++; const K = 0.5 * P.m * (vx * vx + vy * vy); s.kick.push({ t: s.t, g: K - s.K0 }); if (s.kick.length > 400) s.kick.shift(); }
    s.inGap = inGap;
    const lp = s.path[s.path.length - 1];
    if (Math.hypot(lp[0] - s.x, lp[1] - s.y) > 0.004) { s.path.push([s.x, s.y]); if (s.path.length > 20000) s.path.splice(0, 2000); }
    if (Math.hypot(s.x, s.y) > CY_R - 0.012) s.out = true;
    if (s.t > 2e5) return 'pause';
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const K = emCols(st, 0.72), P = CY_PART[p.part];
    const f = cyFc(p) * (p.res ? 1 : p.fr), Vt = Math.cos(TAU * f * (s.t * 1e-9));
    const avail = K.lx1 - K.lx0, ah = K.wide ? st.h - 40 : K.ry - 40, sc = Math.min(avail, ah) / 1.36;
    const cx = K.lx0 + avail / 2, cy = (K.wide ? 20 : 14) + ah / 2 + 6;
    const X = x => cx + x * sc, Y = y => cy - y * sc, L = v => v * sc;
    /* 電磁石の極（円）と磁場 */
    g.save(); g.fillStyle = rgba(C('q-mag'), 0.06); g.strokeStyle = rgba(C('q-mag'), 0.45); g.setLineDash([6, 5]); g.lineWidth = 1.3; g.beginPath(); g.arc(cx, cy, L(0.6), 0, TAU); g.fill(); g.stroke(); g.restore();
    for (let x = -0.5; x <= 0.51; x += 0.125) for (let y = -0.5; y <= 0.51; y += 0.125) {
      if (x * x + y * y > 0.33) continue;
      const Xp = X(x), Yp = Y(y), col = rgba(C('q-mag'), 0.35);
      D.circle(g, Xp, Yp, 4.5, null, col, 1); D.line(g, Xp - 3, Yp - 3, Xp + 3, Yp + 3, col, 1); D.line(g, Xp - 3, Yp + 3, Xp + 3, Yp - 3, col, 1);
    }
    D.text(g, '電磁石の磁場（紙面の表から裏へ ⊗）', cx, Y(0.6) - 8, { size: 11, align: 'center', color: C('q-mag') });
    /* D 電極（金属の中空の箱）。いま ＋ の側を赤く、− の側を青くうすく色づける */
    const dee = (side, sgn) => {
      const x0 = side * CY_G / 2, a = Math.abs(Vt), tint = sgn > 0 ? '#e5484d' : '#3d7bd9';
      g.save(); g.beginPath();
      if (side > 0) { g.moveTo(X(x0), Y(CY_R)); g.arc(X(x0), Y(0), L(CY_R), -Math.PI / 2, Math.PI / 2); }
      else { g.moveTo(X(x0), Y(-CY_R)); g.arc(X(x0), Y(0), L(CY_R), Math.PI / 2, Math.PI * 1.5); }
      g.closePath();
      const gr = g.createRadialGradient(X(x0), Y(0), L(0.05), X(x0), Y(0), L(CY_R));
      gr.addColorStop(0, rgba(mixHex('#d6dce1', tint, 0.25 * a), 0.55)); gr.addColorStop(1, rgba(mixHex('#aeb7bf', tint, 0.35 * a), 0.7));
      g.fillStyle = gr; g.fill(); g.strokeStyle = mixHex('#5f6a73', tint, 0.6 * a); g.lineWidth = 3; g.stroke(); g.restore();
      const bx = X(x0 + side * CY_R * 0.72), byy = Y(CY_R * 0.6);
      D.circle(g, bx, byy, 12, sgn > 0 ? '#e5484d' : '#3d7bd9');
      D.text(g, sgn > 0 ? '＋' : '−', bx, byy + 1, { size: 14, weight: 800, align: 'center', base: 'middle', color: '#fff', noClamp: true });
      D.text(g, side < 0 ? 'D₁' : 'D₂', X(x0 + side * CY_R * 0.72), Y(-CY_R * 0.62), { size: 13, weight: 800, align: 'center', color: C('ink-2') });
    };
    dee(-1, Vt >= 0 ? 1 : -1); dee(1, Vt >= 0 ? -1 : 1);
    if (Math.abs(Vt) > 0.12) for (const y of [-0.36, -0.12, 0.12, 0.36]) D.arrow(g, X(-Math.sign(Vt) * CY_G * 1.1), Y(y), X(Math.sign(Vt) * CY_G * 1.1), Y(y), rgba(C('q-force'), 0.35 + 0.6 * Math.abs(Vt)), 1.8, 6);
    /* 交流電源（下）と導線 */
    const gy = Y(-CY_R) + 22, gx = cx;
    if (gy + 16 < (K.wide ? st.h : K.ry)) {
      kWire(g, [[X(-0.36), Y(-0.36)], [X(-0.36), gy], [gx - 14, gy]], C('ink-2'), 1.6);
      kWire(g, [[X(0.36), Y(-0.36)], [X(0.36), gy], [gx + 14, gy]], C('ink-2'), 1.6);
      D.circle(g, gx, gy, 13, C('sheet'), C('ink'), 1.6);
      g.save(); g.strokeStyle = C('ink'); g.lineWidth = 1.5; g.beginPath(); for (let k = 0; k <= 20; k++) { const u = -8 + 16 * k / 20, v = -Math.sin(u / 8 * Math.PI) * 4.5; k ? g.lineTo(gx + u, gy + v) : g.moveTo(gx + u, gy + v); } g.stroke(); g.restore();
      D.text(g, '交流電源', gx + 20, gy + 4, { size: 11, color: C('ink-2') });
    }
    /* 取り出し口 */
    kMetal(g, X(0.1), Y(-CY_R) - 4, L(0.22), 8, '#7d868e', { vert: false, r: 2 });
    /* 道すじ（新しいほど濃く） */
    const n = s.path.length;
    g.save(); g.lineWidth = 1.3; g.lineJoin = 'round';
    for (let i = 1; i < n; i++) { const a = 0.18 + 0.72 * (i / n) ** 2; if (i % 40 === 1) { g.stroke(); g.beginPath(); g.strokeStyle = rgba(C('ink'), a); g.moveTo(X(s.path[i - 1][0]), Y(s.path[i - 1][1])); } g.lineTo(X(s.path[i][0]), Y(s.path[i][1])); }
    g.stroke(); g.restore();
    const px = X(s.x), py = Y(s.y), v = Math.hypot(s.vx, s.vy);
    kParticle(g, px, py, 5.5, '#e5484d', 2.4);
    if (p.sv && v > 0) D.arrow(g, px, py, px + s.vx / v * 30, py - s.vy / v * 30, C('q-vel'), 2, 7);
    if (s.out) D.text(g, '取り出された！', px + 10, py + 18, { size: 12, weight: 800, color: C('q-force'), bg: rgba(C('sheet'), 0.85) });
    /* 右：エネルギーと周波数 */
    const rx = K.rx, rw = K.rw; let y = K.ry + (K.wide ? 4 : 0);
    const Ke = 0.5 * P.m * v * v / QE / 1e6, Km = cyKmax(p);
    emBig(g, rx, y, `${P.name}の運動エネルギー`, `${fmtFix(Ke, 2)} MeV`, C('q-vel'));
    y += 46;
    D.text(g, `取り出せる最大 ${fmtFix(Km, 1)} MeV`, rx, y, { size: 12, color: C('ink-2') }); y += 28;
    D.text(g, `すきまを通った回数　${s.cross} 回`, rx, y, { size: 12.5, weight: 700 }); y += 20;
    D.text(g, `中心からの距離　${fmtFix(Math.hypot(s.x, s.y) * 100, 1)} cm`, rx, y, { size: 12.5, color: C('ink-2') }); y += 28;
    void rw;
    /* 周波数の比較 */
    const fc = cyFc(p);
    D.text(g, '粒子が回る周波数', rx, y, { size: 12, color: C('ink-2') }); y += 18;
    D.text(g, `qB／2πm ＝ ${fmt(fc / 1e6, 4)} MHz`, rx, y, { size: 12.5, weight: 700 }); y += 24;
    D.text(g, '交流の周波数', rx, y, { size: 12, color: C('ink-2') }); y += 18;
    D.text(g, `${fmt(f / 1e6, 4)} MHz${p.res ? '（合わせてある）' : `（${fmtFix(p.fr, 3)} 倍）`}`, rx, y, { size: 12.5, color: p.res ? '#2f9e44' : C('q-force'), weight: 700 });
  },
  readouts(s, p) {
    const P = CY_PART[p.part], v = Math.hypot(s.vx, s.vy);
    return [
      { label: '粒子の回る周波数 qB／2πm', sym: 'f_c', v: cyFc(p) / 1e6, unit: 'MHz', sig: 4 },
      { label: '交流の周波数', sym: 'f', v: cyFc(p) * (p.res ? 1 : p.fr) / 1e6, unit: 'MHz', sig: 4 },
      { label: '運動エネルギー', sym: 'K', v: 0.5 * P.m * v * v / QE / 1e6, unit: 'MeV', sig: 3 },
      { label: '速さ', sym: 'v', v, unit: 'm/s', sig: 3 },
      { label: '中心からの距離', sym: 'r', v: Math.hypot(s.x, s.y) * 100, unit: 'cm', sig: 3 },
      { label: 'すきまを通った回数', v: s.cross, unit: '回', digits: 0 },
      { label: '1 回で増えるエネルギーの最大 qV₀', v: P.q / QE * p.V / 1000, unit: 'MeV', sig: 3 },
    ];
  },
  series: [
    { key: 'K', label: '運動エネルギー', sym: 'K', unit: 'MeV', color: 'q-vel', get: (s, p) => 0.5 * CY_PART[p.part].m * (s.vx * s.vx + s.vy * s.vy) / QE / 1e6 },
    { key: 'r', label: '中心からの距離', sym: 'r', unit: 'cm', get: s => Math.hypot(s.x, s.y) * 100 },
    { key: 'v', label: '速さ', sym: 'v', unit: 'm/s', color: 'q-vel', get: s => Math.hypot(s.vx, s.vy) },
  ],
  readNote: 'D の半径 50 cm、すきま 3 cm。D の中は電場がなく、磁場だけで半円をえがきます。周波数がずれると、すきまを通る時刻と電圧の向きがずれていき、加速されなくなります。',
});


/* ---------- E-18 電流が磁場から受ける力 ----------
   ブランコ：磁石のすき間につるした導線に電流を流し、振れる角から力を測る（F ＝ IBL を、生徒が角度から求める）
   平行電流：2 本の導線に電流を流し、導線 2 を引くばねばかりの読みから、導線どうしが及ぼしあう力を測る
   モーター：一様な磁場の中のコイルに整流子を通して電流を流し、回転のしかたを見る */
const E18_ELL = 0.2, E18_MA = { L: 0.1, a: 0.08, R: 2, J: 2e-3, b: 0.012 };   /* 回る軸に負荷（摩擦）をつけて、目で追える速さにする */
function e18Swing(s, p, dt) {
  const F = (p.I * (p.idir === 'in' ? -1 : 1)) * p.B * (p.bdir === 'down' ? 1 : -1) * p.L / 100, m = p.m / 1000;   /* 右向きが正 */
  s.F = F;
  const n = 20, h = dt / n;
  for (let k = 0; k < n; k++) { const acc = (-p.g * Math.sin(s.th) + F / m * Math.cos(s.th)) / E18_ELL - 3 * s.w; s.w += acc * h; s.th += s.w * h; }
}
function e18Motor(s, p, dt) {
  const k = p.N * p.B * E18_MA.L * E18_MA.a, n = 40, h = dt / n;
  for (let i = 0; i < n; i++) {
    const c = Math.cos(s.ph), dir = p.comm ? (c >= 0 ? 1 : -1) : 1;
    const emf = k * s.w * c * dir;                  /* 逆起電力（電流をへらす向き） */
    const I = (p.V - emf) / E18_MA.R;
    const tq = k * I * c * dir;
    s.I = I; s.tq = tq;
    s.w += (tq - E18_MA.b * s.w) / E18_MA.J * h; s.ph += s.w * h;
  }
  s.rev += Math.abs(s.w) * dt / (2 * Math.PI);
  s.rpsAvg = s.rpsAvg + (Math.abs(s.w) / (2 * Math.PI) - s.rpsAvg) * Math.min(1, dt / 0.5);
}
/* ===== E-18 の絵：斜めから見た装置（左）と、説明欄（右：測った値・断面の図・フレミングの左手） ===== */
/* 斜投影：x 右・y 上・z 手前（手前ほど左下へ） */
function e18Proj(ox, oy, s) { return (x, y, z) => [ox + (x - z * 0.5) * s, oy - (y - z * 0.3) * s]; }
/* 直方体（右・上・手前の 3 面を、明るさを変えて塗る） */
function e18Box(g, P, x0, x1, y0, y1, z0, z1, col) {
  const poly = (pts, c) => { g.beginPath(); pts.forEach((q, i) => { const v = P(...q); if (i) g.lineTo(v[0], v[1]); else g.moveTo(v[0], v[1]); }); g.closePath(); g.fillStyle = c; g.fill(); g.strokeStyle = mixHex(col, '#000000', 0.45); g.lineWidth = 1; g.stroke(); };
  g.save();
  poly([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], mixHex(col, '#000000', 0.22));
  poly([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], mixHex(col, '#ffffff', 0.28));
  const a = P(x0, y1, z1), b = P(x0, y0, z1), gr = g.createLinearGradient(0, a[1], 0, b[1]); gr.addColorStop(0, mixHex(col, '#ffffff', 0.12)); gr.addColorStop(1, mixHex(col, '#000000', 0.08));
  poly([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], gr);
  g.restore();
}
/* 鉄の棒（支柱のあいだにわたす） */
function kMetalRod(g, A, B, w) { g.save(); g.lineCap = 'round'; g.strokeStyle = '#5d656d'; g.lineWidth = w + 2; g.beginPath(); g.moveTo(...A); g.lineTo(...B); g.stroke(); g.strokeStyle = '#aab4bd'; g.lineWidth = w; g.stroke(); g.restore(); }
/* 銅の棒（2 点のあいだ。太さ w px） */
function e18Rod(g, A, B, w) {
  g.save(); g.lineCap = 'round';
  g.strokeStyle = '#8a5a26'; g.lineWidth = w + 2; g.beginPath(); g.moveTo(...A); g.lineTo(...B); g.stroke();
  g.strokeStyle = '#d8964e'; g.lineWidth = w; g.stroke();
  g.strokeStyle = 'rgba(255,240,210,0.7)'; g.lineWidth = Math.max(1, w * 0.3); g.beginPath(); g.moveTo(A[0], A[1] - w * 0.2); g.lineTo(B[0], B[1] - w * 0.2); g.stroke();
  g.restore();
}
/* 導線にそった電流の向きの小さな矢印 */
function e18Flow(g, A, B, n, sign, col) {
  for (let i = 1; i <= n; i++) { const t = i / (n + 1), x = A[0] + (B[0] - A[0]) * t, y = A[1] + (B[1] - A[1]) * t, dx = (B[0] - A[0]) / Math.hypot(B[0] - A[0], B[1] - A[1]) * 9 * sign, dy = (B[1] - A[1]) / Math.hypot(B[0] - A[0], B[1] - A[1]) * 9 * sign; D.arrow(g, x - dx, y - dy, x + dx, y + dy, col, 2, 7); }
}
/* 電源・電流計の表示：広い画面では装置の下、せまい画面では絵の左上のあいた所。
   wide のときの置き場所 y0 を渡す。返り値は、各表示の [x, y, w, h] */
function e18Meters(g, st, K, list, y0) {
  const n = list.length, out = [];
  list.forEach((m, i) => {
    const w = K.wide ? 100 : 88, h = K.wide ? 52 : 50, x = K.lx0 + 6 + i * (w + 8), y = K.wide ? y0 : 6;
    emMeter(g, x, y, w, h, m[0], m[1], m[2] ? { color: m[2], size: K.wide ? 15 : 13 } : { size: K.wide ? 15 : 13 });
    out.push([x, y, w, h]);
  });
  return out;
}
/* 説明欄の枠 */
function e18Card(g, x, y, w, h, title) {
  g.save(); rrPath(g, x, y, w, h, 10); g.fillStyle = rgba(C('sheet'), 0.93); g.fill(); g.strokeStyle = rgba(C('ink-3'), 0.35); g.lineWidth = 1; g.stroke(); g.restore();
  if (title) D.text(g, title, x + 12, y + 18, { size: 11.5, weight: 700, color: C('ink-2') });
}
function e18DrawSwing(g, s, p, st, K) {
  const ink = C('ink'), nTop = p.bdir === 'down', Isg = p.I > 0 ? (p.idir === 'out' ? 1 : -1) : 0;
  const avail = K.lx1 - K.lx0, sc = Math.min(avail / 40, (K.wide ? st.h : K.ry) / (K.wide ? 41 : 47)), P = e18Proj(K.lx0 + avail * (K.wide ? 0.52 : 0.58), (K.wide ? st.h * 0.88 : K.ry * 0.8), sc);
  const zL = p.L / 2;                                  /* 磁場の中の長さの半分 [cm] */
  const wx = Math.sin(s.th) * 20, wy = 31 - Math.cos(s.th) * 20;
  /* 台・U 字形磁石・支柱：奥（−x 側）に磁石のつなぎ、極は上下。導線は z 向きに極のあいだを通る */
  const col = q => q ? '#d9534f' : '#4a7fc1', poleTop = nTop, mz = Math.max(5, zL + 1);
  e18Box(g, P, -14, 16, -2, 0, -14, 14, '#c9b48a');
  e18Box(g, P, -0.6, 0.6, 0, 32, -12.6, -11.4, '#9aa3ab');                  /* 奥の支柱 */
  e18Box(g, P, -10, -7, 0, 22, -mz, mz, '#8f98a2');                         /* 磁石のつなぎ */
  e18Box(g, P, -7, 5, 0, 3, -mz, mz, col(!poleTop));
  D.text(g, poleTop ? 'S' : 'N', ...P(-5.5, 1.3, mz), { size: 15, weight: 800, color: '#fff', base: 'middle' });
  /* 磁場の向き（極のあいだ） */
  if (p.B > 0) for (const xx of [-4, 0, 3]) for (const zz of [-mz * 0.55, mz * 0.35]) { const A = P(xx, poleTop ? 18.4 : 3.6, zz), B = P(xx, poleTop ? 3.6 : 18.4, zz); D.arrow(g, A[0], A[1], B[0], B[1], rgba(C('q-mag'), 0.3 + 0.45 * p.B), 1.4, 6); }
  /* つるす棒・糸・導線（ブランコ） */
  const T0 = P(0, 31, -9), T1 = P(0, 31, 9);
  const E0 = P(wx, wy, -9), E1 = P(wx, wy, 9);
  D.line(g, T0[0], T0[1], E0[0], E0[1], C('ink-2'), 1.4);
  e18Rod(g, E0, E1, 6);
  if (Isg) e18Flow(g, P(wx, wy, -zL), P(wx, wy, zL), 2, Isg, ink);
  /* 上の極（手前に重ねる）と、手前の糸・支柱・つるす棒 */
  e18Box(g, P, -7, 5, 19, 22, -mz, mz, col(poleTop));
  D.text(g, poleTop ? 'N' : 'S', ...P(-5.5, 20.5, mz), { size: 15, weight: 800, color: '#fff', base: 'middle' });
  D.line(g, T1[0], T1[1], E1[0], E1[1], C('ink-2'), 1.4);
  e18Box(g, P, -0.6, 0.6, 0, 32, 11.4, 12.6, '#9aa3ab');                    /* 手前の支柱 */
  kMetalRod(g, P(0, 31.4, -12.6), P(0, 31.4, 12.6), 5);
  /* 力の矢印（導線の中央） */
  const C0 = P(wx, wy, 0);
  if (p.farr && Math.abs(s.F) > 1e-6) { const L = clamp(s.F * 70 / Math.max(p.m / 1000 * p.g, 1e-6), -90, 90), tx = C0[0] + L; D.arrow(g, C0[0], C0[1], tx, C0[1], C('q-force'), 3, 10); { /* 画面の端からはみ出すときは、矢印の手前側に寄せて書く */ g.save(); g.font = '700 12px sans-serif'; const lw = g.measureText('磁場から受ける力').width; g.restore();
    const right = L > 0 ? tx + 8 + lw < st.w - 6 : !(tx - 8 - lw > 6);
    kLabel(g, '磁場から受ける力', right ? Math.min(tx + 8, st.w - 6 - lw) : Math.max(tx - 8, 6 + lw), C0[1] + 16, { color: C('q-force'), weight: 700, align: right ? 'left' : 'right' }); } }
  /* 電源（電流計つき）と導線：導線は、つるす棒の両端から糸にそって下りる */
  const [M0] = e18Meters(g, st, K, [[`${fmt(p.I, 2)} A`, '電源（電流）']], 10);
  if (K.wide) { const ex = M0[0] + M0[2], ey = M0[1] + M0[3] / 2; kWire(g, [[ex, ey], [T1[0], ey], [T1[0], T1[1]]], ink, 1.5); kWire(g, [[M0[0] + M0[2] / 2, M0[1] + M0[3]], [M0[0] + M0[2] / 2, T0[1] - 14], [T0[0], T0[1] - 14], [T0[0], T0[1]]], ink, 1.5); }
}
function e18PanelSwing(g, s, p, st, K) {
  const x = K.rx, w = K.rw, ink = C('ink'), nTop = p.bdir === 'down';
  emBig(g, x, K.ry, '振れた角 θ（分度器の読み）', `${fmtFix(Math.abs(s.th) / DEG, 1)}°${Math.abs(s.th) > 0.002 ? (s.th > 0 ? '（右へ）' : '（左へ）') : ''}`, ink);
  /* 横から見た図：導線は紙面に垂直。糸・分度器・はたらく力 */
  const cy0 = K.ry + 54, ch = Math.max(150, Math.min(250, w * 0.7, st.h - cy0 - 10));
  e18Card(g, x, cy0, w, ch, '横から見た図（導線の向きに見る）');
  const cx = x + w * 0.42, top = cy0 + 34, len = ch - 96, wxp = cx + Math.sin(s.th) * len, wyp = top + Math.cos(s.th) * len;
  g.save(); g.strokeStyle = rgba(C('ink'), 0.35); g.lineWidth = 1; g.beginPath(); g.arc(cx, top, len * 0.45, Math.PI / 2 - 0.75, Math.PI / 2 + 0.75); g.stroke();
  for (let d = -40; d <= 40; d += 5) { const a = Math.PI / 2 - d * DEG, r0 = len * 0.45, r1 = r0 + (d % 10 === 0 ? 8 : 4); g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, top + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, top + Math.sin(a) * r1); g.stroke(); if (d % 20 === 0) D.text(g, `${Math.abs(d)}°`, cx + Math.cos(a) * (r1 + 9), top + Math.sin(a) * (r1 + 9), { size: 9, align: 'center', base: 'middle', color: C('ink-2') }); }
  g.restore();
  D.line(g, cx, top, cx, top + len, rgba(C('ink'), 0.25), 1, [4, 4]);
  D.line(g, cx - 30, top, cx + 30, top, ink, 3);
  D.line(g, cx, top, wxp, wyp, C('ink-2'), 1.4);
  if (p.B > 0) { const col = rgba(C('q-mag'), 0.5); D.arrow(g, x + 16, nTop ? top + 10 : top + len, x + 16, nTop ? top + len : top + 10, col, 1.6, 7); D.text(g, '磁場', x + 22, top + len / 2, { size: 10, color: C('q-mag') }); }
  D.circle(g, wxp, wyp, 9, '#d8964e', '#8a5a26', 1.4);
  if (p.I > 0) { if (p.idir === 'out') D.circle(g, wxp, wyp, 2.6, ink); else { D.line(g, wxp - 4, wyp - 4, wxp + 4, wyp + 4, ink, 1.6); D.line(g, wxp - 4, wyp + 4, wxp + 4, wyp - 4, ink, 1.6); } }
  if (p.farr) {
    /* 力の矢印は導線の円の外から。名前は矢印の先の外側に置く */
    const G = p.m / 1000 * p.g, k = 44 / G, r0 = 10;
    D.arrow(g, wxp, wyp + r0, wxp, wyp + r0 + G * k, C('q-force'), 2.2, 8); kLabel(g, '重力', wxp, wyp + r0 + G * k + 12, { color: C('q-force'), align: 'center' });
    if (Math.abs(s.F) > 1e-6) { const sg = Math.sign(s.F), L = Math.max(16, Math.abs(s.F) * k) * sg; D.arrow(g, wxp + r0 * sg, wyp, wxp + r0 * sg + L, wyp, C('q-force'), 2.2, 8); kLabel(g, '磁場からの力', wxp + r0 * sg + L + 6 * sg, wyp + 1, { color: C('q-force'), align: sg > 0 ? 'left' : 'right', base: 'middle' }); }
    const T = Math.hypot(G, s.F); if (T > 0) { const ux = (cx - wxp) / len, uy = (top - wyp) / len; D.arrow(g, wxp + ux * r0, wyp + uy * r0, wxp + ux * (r0 + T * k), wyp + uy * (r0 + T * k), rgba(C('q-force'), 0.75), 2, 8); { /* 文字は導線の近く（分度器の目盛りと重ならない所）に置き、糸の傾きと反対側に寄せる */ const m = r0 + Math.min(T * k * 0.28, 16), sd = ux > 0 ? -1 : 1; kLabel(g, '糸の張力', wxp + ux * m + sd * 12, wyp + uy * m, { color: C('q-force'), align: sd < 0 ? 'right' : 'left', base: 'middle' }); } }
  }
  const fy = cy0 + ch + 12;
  if (p.fleming && K.room(fy + 120)) e18FlemingCard(g, x, fy, w, [0, 0, p.I > 0 ? (p.idir === 'out' ? 1 : -1) : 0], [0, p.B > 0 ? (nTop ? -1 : 1) : 0, 0], [Math.sign(s.F), 0, 0]);
}
function e18DrawPara(g, s, p, st, K) {
  const q = e18Para(p), ink = C('ink'), avail = K.lx1 - K.lx0, Hh = K.wide ? st.h : K.ry - 6;
  const sc = Math.min(avail / 34, Hh / 26), P = e18Proj(K.lx0 + avail * 0.5, Hh * 0.6, sc);
  const gap = clamp(p.r, 0.5, 10) * 0.8 + 2.2;       /* 図の上での間隔（見やすさのため少し広げる） */
  const z1 = gap / 2, z2 = -gap / 2, xa = -12, xb = 11, y = 6;
  /* 台と支え */
  e18Box(g, P, -14, 14, -1.5, 0, -9, 9, '#c9b48a');
  for (const xx of [xa - 1, xb]) for (const zz of [z1, z2]) e18Box(g, P, xx, xx + 1.2, 0, y, zz - 0.6, zz + 0.6, '#e8e2d2');
  /* 導線 1 のまわりの磁場（導線に垂直な面の円。何本かの断面で） */
  if (p.I1) for (const xx of [-10, 0, 10]) { g.save(); g.strokeStyle = rgba(C('q-mag'), 0.35); g.lineWidth = 1.1; g.setLineDash([3, 3]); for (const rr of [1.4, 2.6]) { g.beginPath(); for (let k = 0; k <= 40; k++) { const a = TAU * k / 40, v = P(xx, y + Math.sin(a) * rr, z1 + Math.cos(a) * rr); if (k) g.lineTo(v[0], v[1]); else g.moveTo(v[0], v[1]); } g.stroke(); } g.restore(); }
  /* 2 本の導線（奥が導線 2、手前が導線 1） */
  e18Rod(g, P(xa, y, z2), P(xb, y, z2), 5); e18Rod(g, P(xa, y, z1), P(xb, y, z1), 5);
  if (p.I2) e18Flow(g, P(xa, y, z2), P(xb, y, z2), 3, Math.sign(p.I2), ink);
  if (p.I1) e18Flow(g, P(xa, y, z1), P(xb, y, z1), 3, Math.sign(p.I1), ink);
  { const A1 = P(xa, y, z1), A2 = P(xa, y, z2); kLabel(g, '導線 1', A1[0] - 8, A1[1] + 14, { weight: 700, align: 'right' }); kLabel(g, '導線 2', A2[0] - 8, A2[1] - 10, { weight: 700, align: 'right' }); }
  /* 力（導線 2 にはたらく力と、導線 1 にはたらく反作用） */
  if (p.farr && q.F) { const L = clamp(Math.abs(q.F) * 1e3 * 2.2, 1.2, 4) * Math.sign(q.F); for (const xx of [-6, 6]) { const A = P(xx, y, z2), B = P(xx, y, z2 + L), A1 = P(xx, y, z1), B1 = P(xx, y, z1 - L); D.arrow(g, A[0], A[1], B[0], B[1], C('q-force'), 2.6, 9); D.arrow(g, A1[0], A1[1], B1[0], B1[1], C('q-force'), 2.6, 9); } }
  /* 電源（電流計つき）とばねばかり */
  const Ms = e18Meters(g, st, K, [[`${fmt(Math.abs(p.I1), 3)} A`, '電源 1'], [`${fmt(Math.abs(p.I2), 3)} A`, '電源 2']], Hh - 64);
  if (K.wide) { const B1 = P(xa, 0, z1), B2 = P(xb, 0, z2); kWire(g, [[Ms[0][0] + 50, Ms[0][1]], [Ms[0][0] + 50, B1[1] + 14], [B1[0], B1[1] + 14], [B1[0], B1[1]]], ink, 1.5); kWire(g, [[Ms[1][0] + 50, Ms[1][1]], [Ms[1][0] + 50, B2[1] + 24], [B2[0] + 10, B2[1] + 24], [B2[0] + 10, B2[1]]], ink, 1.5); }
  /* ばねばかり：導線 2 の右の端を、導線 1 から遠ざける向きに支える */
  const A2 = P(xb, y, z2), S = P(xb, y, z2 - 6);
  D.line(g, A2[0], A2[1], S[0], S[1], ink, 1.4);
  kDigital(g, Math.min(S[0] - 6, K.lx1 - 102), Math.max(4, S[1] - 50), 100, 44, TC_NONUM ? '' : `${fmt(q.F * 1e3, 3)} mN`, { label: 'ばねばかり', size: 13 });
}
function e18PanelPara(g, s, p, st, K) {
  const q = e18Para(p), x = K.rx, w = K.rw, ink = C('ink');
  emBig(g, x, K.ry, 'ばねばかりの読み（導線 2 を引きよせる向きが正）', `${fmt(q.F * 1e3, 3)} mN`, q.F > 0 ? C('q-force') : ink);
  D.text(g, q.F > 0 ? '同じ向きの電流：引きあう' : q.F < 0 ? '逆向きの電流：退けあう' : '', x, K.ry + 52, { size: 12, weight: 700, color: C('q-force') });
  /* 断面図：導線を端から見る（導線 1 が下、導線 2 が上）。導線 1 のまわりの磁場の円と、導線 2 の位置の磁場の向き */
  const cy0 = K.ry + 64, ch = Math.max(120, Math.min(210, w * 0.6, st.h - cy0 - 10)); e18Card(g, x, cy0, w, ch, '端から見た図（導線の向きに見る）');
  const cx = x + w * 0.5, ya = cy0 + ch * 0.72, d = clamp(ch * 0.4, 30, 80), yb = ya - d;
  g.save(); g.strokeStyle = rgba(C('q-mag'), 0.45); g.lineWidth = 1.1; for (const rr of [d * 0.45, d, d * 1.5]) { g.beginPath(); g.arc(cx, ya, rr, 0, TAU); g.stroke(); } g.restore();
  const mark = (X, Y, I) => { D.circle(g, X, Y, 9, '#d8964e', '#8a5a26', 1.4); if (I > 0) D.circle(g, X, Y, 2.6, ink); else if (I < 0) { D.line(g, X - 4, Y - 4, X + 4, Y + 4, ink, 1.6); D.line(g, X - 4, Y + 4, X + 4, Y - 4, ink, 1.6); } };
  /* 導線 1 の電流が手前向き（⊙）なら、磁場は反時計回り：導線 2 の位置（上）では左向き */
  if (p.I1) { const dir = p.I1 > 0 ? -1 : 1; D.arrow(g, cx - dir * 22, yb - 16, cx + dir * 22, yb - 16, C('q-mag'), 2, 8); kLabel(g, '導線 1 による磁場', cx + 30, yb - 30, { color: C('q-mag') }); }
  mark(cx, ya, p.I1); mark(cx, yb, p.I2);
  kLabel(g, '導線 1', cx + 14, ya + 4); kLabel(g, '導線 2', cx + 14, yb + 4);
  if (p.farr && q.F) { const L = 26 * Math.sign(q.F); D.arrow(g, cx - 18, yb, cx - 18, yb + L, C('q-force'), 2.4, 8); D.arrow(g, cx - 18, ya, cx - 18, ya - L, C('q-force'), 2.4, 8); }
  D.text(g, `磁気センサー（導線 2 の位置）：${fmt(Math.abs(q.B) * 1e6, 3)} μT`, x + 12, cy0 + ch - 10, { size: 10.5, color: C('ink-2') });
  if (p.fleming && p.I1 && p.I2 && K.room(cy0 + ch + 132)) e18FlemingCard(g, x, cy0 + ch + 12, w, [0, 0, Math.sign(p.I2)], [p.I1 > 0 ? -1 : 1, 0, 0], [0, q.F > 0 ? -1 : 1, 0]);
}
function e18DrawMotor(g, s, p, st, K) {
  const ink = C('ink'), avail = K.lx1 - K.lx0, Hh = K.wide ? st.h : K.ry - 6;
  const sc = Math.min(avail / 40, Hh / 30), P = e18Proj(K.lx0 + avail * 0.55, Hh * 0.58, sc);
  const a = 6, L = 8, c = Math.cos(s.ph), sn = Math.sin(s.ph), dir = p.comm ? (c >= 0 ? 1 : -1) : 1, Iout = (s.I || 0) * dir >= 0;
  /* 磁石（左が N、右が S） */
  e18Box(g, P, -15, -10, -6, 6, -6, 6, '#d9534f'); D.text(g, 'N', ...P(-12.5, 0, 6), { size: 18, weight: 800, color: '#fff', align: 'center', base: 'middle' });
  if (p.B > 0) for (const yy of [-4, 0, 4]) for (const zz of [-5, 4]) { const A = P(-9.5, yy, zz), B = P(9.5, yy, zz); D.arrow(g, A[0], A[1], B[0], B[1], rgba(C('q-mag'), 0.25 + 0.35 * p.B), 1.2, 6); }
  /* コイル（回転軸は z 方向）：長い 2 辺は z にそう */
  const A1 = [a * c, a * sn], B1 = [-a * c, -a * sn];
  const back = [P(A1[0], A1[1], -L), P(B1[0], B1[1], -L)], front = [P(A1[0], A1[1], L), P(B1[0], B1[1], L)];
  e18Rod(g, back[0], back[1], 4);                                  /* 奥の短い辺 */
  e18Rod(g, P(A1[0], A1[1], -L), P(A1[0], A1[1], L), 5); e18Rod(g, P(B1[0], B1[1], -L), P(B1[0], B1[1], L), 5);
  e18Rod(g, front[0], front[1], 4);
  const Ia = Iout ? 1 : -1;
  if (Math.abs(s.I) > 1e-3) { e18Flow(g, P(A1[0], A1[1], -L), P(A1[0], A1[1], L), 2, Ia, ink); e18Flow(g, P(B1[0], B1[1], -L), P(B1[0], B1[1], L), 2, -Ia, ink); }
  /* 力（長い 2 辺：上下逆向き） */
  if (p.farr && Math.abs(s.I) > 1e-3 && p.B > 0) { const f = clamp(Math.abs(s.I) * 1.6, 1.2, 5) * Ia; for (const [Q, sg] of [[A1, 1], [B1, -1]]) { const S0 = P(Q[0], Q[1], 0), S1 = P(Q[0], Q[1] + f * sg, 0); D.arrow(g, S0[0], S0[1], S1[0], S1[1], C('q-force'), 3, 10); } }
  /* 軸・整流子・ブラシ（手前） */
  e18Rod(g, P(0, 0, -L - 2), P(0, 0, L + 5), 2);
  const K0 = P(0, 0, L + 3), rr = 1.6 * sc;
  g.save(); g.translate(K0[0], K0[1]); g.scale(1, 0.75); g.lineWidth = 5; g.strokeStyle = '#b07a2a'; g.beginPath(); g.arc(0, 0, rr, -s.ph + 0.25, -s.ph + Math.PI - 0.25); g.stroke(); g.beginPath(); g.arc(0, 0, rr, -s.ph + Math.PI + 0.25, -s.ph + TAU - 0.25); g.stroke(); g.restore();
  if (p.comm) { kBox(g, K0[0] - rr - 16, K0[1] - 5, 12, 10, '#4a4f55', { r: 2 }); kBox(g, K0[0] + rr + 4, K0[1] - 5, 12, 10, '#4a4f55', { r: 2 }); }
  /* 手前の磁石（S） */
  e18Box(g, P, 10, 15, -6, 6, -6, 6, '#4a7fc1'); D.text(g, 'S', ...P(12.5, 0, 6), { size: 18, weight: 800, color: '#fff', align: 'center', base: 'middle' });
  /* 電源と電流計 */
  const Ms = e18Meters(g, st, K, [[`${fmt(p.V, 2)} V`, '電源'], [`${fmt(s.I || 0, 3)} A`, '電流計', '#ffd27a']], Hh - 64);
  if (K.wide && p.comm) { kWire(g, [[Ms[0][0] + 50, Ms[0][1]], [Ms[0][0] + 50, K0[1] + 26], [K0[0] - rr - 10, K0[1] + 26], [K0[0] - rr - 10, K0[1] + 5]], ink, 1.5); kWire(g, [[Ms[1][0] + 50, Ms[1][1]], [Ms[1][0] + 50, K0[1] + 34], [K0[0] + rr + 10, K0[1] + 34], [K0[0] + rr + 10, K0[1] + 5]], ink, 1.5); }
}
function e18PanelMotor(g, s, p, st, K) {
  const x = K.rx, w = K.rw, ink = C('ink');
  emBig(g, x, K.ry, '1 秒あたりの回転数', `${fmt(s.rpsAvg, 3)} 回/s`, ink);
  /* 端から見た図と、回転角ごとのトルク */
  const cy0 = K.ry + 54, ch = Math.max(120, Math.min(200, w * 0.58, st.h - cy0 - 10)); e18Card(g, x, cy0, w, ch, '端から見た図（回転軸の向きに見る）');
  const cx = x + w * 0.5, cy = cy0 + ch * 0.56, R = Math.min(ch * 0.32, w * 0.28), c = Math.cos(s.ph), sn = Math.sin(s.ph);
  D.text(g, 'N', x + 14, cy, { size: 14, weight: 800, color: '#d9534f', base: 'middle' }); D.text(g, 'S', x + w - 22, cy, { size: 14, weight: 800, color: '#4a7fc1', base: 'middle' });
  if (p.B > 0) D.arrow(g, x + 30, cy + R + 12, x + w - 30, cy + R + 12, rgba(C('q-mag'), 0.6), 1.4, 7);
  g.save(); g.strokeStyle = rgba(C('ink'), 0.2); g.setLineDash([4, 4]); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke(); g.restore();
  const A = [cx + c * R, cy - sn * R], B = [cx - c * R, cy + sn * R], dir = p.comm ? (c >= 0 ? 1 : -1) : 1, Iout = (s.I || 0) * dir >= 0;
  D.line(g, A[0], A[1], B[0], B[1], '#d8964e', 3);
  const mark = (Q, out) => { D.circle(g, Q[0], Q[1], 9, '#d8964e', '#8a5a26', 1.4); if (out) D.circle(g, Q[0], Q[1], 2.6, ink); else { D.line(g, Q[0] - 4, Q[1] - 4, Q[0] + 4, Q[1] + 4, ink, 1.6); D.line(g, Q[0] - 4, Q[1] + 4, Q[0] + 4, Q[1] - 4, ink, 1.6); } };
  mark(A, Iout); mark(B, !Iout); D.circle(g, cx, cy, 3, ink);
  if (p.farr && Math.abs(s.I) > 1e-3 && p.B > 0) { const sg = Iout ? 1 : -1, f = clamp(Math.abs(s.I) * 16, 22, 44); D.arrow(g, A[0] + 14, A[1] - 10 * sg, A[0] + 14, A[1] - (10 + f) * sg, C('q-force'), 2.4, 8); D.arrow(g, B[0] - 14, B[1] + 10 * sg, B[0] - 14, B[1] + (10 + f) * sg, C('q-force'), 2.4, 8); }
  n1FitText(g, p.comm ? '整流子が半回転ごとに電流の向きを変えるので、いつも同じ向きに回す' : '整流子がないと、半回転ごとに逆向きに回そうとする', x + 12, cy0 + ch - 10, w - 24, { size: 10.5, color: C('ink-2') });
  if (p.fleming && Math.abs(s.I) > 1e-3 && p.B > 0 && K.room(cy0 + ch + 132)) e18FlemingCard(g, x, cy0 + ch + 12, w, [0, 0, Iout ? 1 : -1], [1, 0, 0], [0, Iout ? 1 : -1, 0]);
}
/* フレミングの左手（説明欄の中に）：電流・磁場・力の向きを、斜めから見た立体の矢印で */
function e18FlemingCard(g, x, y, w, I, B, F) {
  const h = 120; e18Card(g, x, y, w, h, 'フレミングの左手（いまの向き）');
  const x0 = x + 70, y0 = y + 72, pr = v => [v[0] - v[2] * 0.5, -v[1] + v[2] * 0.35], L = 34;
  const ar = (v, col) => { const n = Math.hypot(...v); if (n < 1e-9) return null; const q = pr(v.map(c => c / n * L)); D.arrow(g, x0, y0, x0 + q[0], y0 + q[1], col, 2.8, 9); return q; };
  ar(I, C('ink-2')); ar(B, C('q-mag')); ar(F, C('q-force'));
  const lx = x + 150, rows = [['中指', '電流 I', C('ink-2')], ['人差し指', '磁場 B', C('q-mag')], ['親指', '力 F', C('q-force')]];
  rows.forEach((r, i) => { D.line(g, lx, y + 44 + i * 24, lx + 18, y + 44 + i * 24, r[2], 3); D.text(g, `${r[1]}（${r[0]}）`, lx + 26, y + 48 + i * 24, { size: 11.5, weight: 700, color: r[2] }); });
}
defineSim({
  id: 'E-18', title: '電流が磁場から受ける力', stageHeight: 'clamp(360px, 66vh, 720px)',
  lead: '磁場の中の導線に電流を流すと、導線は電流と磁場の両方に垂直な向きに力を受けます（フレミングの左手の法則）。ブランコのようにつるした導線の振れる角、2 本の平行な導線のあいだの力、モーターの回り方を調べます。',
  tools: ['ruler'], speeds: [0.25, 0.5, 1],
  params: [
    { key: 'mode', label: '実験', type: 'seg', value: 'swing', reset: true, rebuild: true, options: [{ label: '導線のブランコ', value: 'swing' }, { label: '平行な電流', value: 'para' }, { label: 'モーター', value: 'motor' }] },
    { key: 'I', label: '電流', sym: 'I', unit: 'A', min: 0, max: 5, step: 0.1, value: 2, show: p => p.mode === 'swing' },
    { key: 'idir', label: '電流の向き', type: 'seg', value: 'out', options: [{ label: '紙面の裏から表へ ⊙', value: 'out' }, { label: '表から裏へ ⊗', value: 'in' }], show: p => p.mode === 'swing' },
    { key: 'B', label: '磁束密度の大きさ', sym: 'B', unit: 'T', min: 0, max: 1, step: 0.01, value: 0.3, show: p => p.mode !== 'para' },
    { key: 'bdir', label: '磁石の向き', type: 'seg', value: 'down', options: [{ label: '上が N 極（磁場は下向き）', value: 'down' }, { label: '上が S 極（磁場は上向き）', value: 'up' }], show: p => p.mode === 'swing' },
    { key: 'L', label: '磁場の中にある導線の長さ', sym: 'L', unit: 'cm', min: 1, max: 10, step: 0.5, value: 5, show: p => p.mode === 'swing' },
    { key: 'm', label: '導線（とつるす棒）の質量', sym: 'm', unit: 'g', min: 2, max: 50, step: 1, value: 10, show: p => p.mode === 'swing' },
    { key: 'g', label: '重力加速度', sym: 'g', unit: 'm/s²', min: 1, max: 20, step: 0.01, value: 9.8, show: p => p.mode === 'swing' },
    { key: 'I1', label: '導線 1 の電流（＋は右向き）', sym: 'I_1', unit: 'A', min: -20, max: 20, step: 0.5, value: 10, show: p => p.mode === 'para' },
    { key: 'I2', label: '導線 2 の電流（＋は右向き）', sym: 'I_2', unit: 'A', min: -20, max: 20, step: 0.5, value: 10, show: p => p.mode === 'para' },
    { key: 'r', label: '導線の間隔', sym: 'r', unit: 'cm', min: 0.5, max: 10, step: 0.1, value: 2, show: p => p.mode === 'para' },
    { key: 'pl', label: '導線 2 の長さ', sym: 'L', unit: 'm', min: 0.1, max: 2, step: 0.1, value: 1, show: p => p.mode === 'para' },
    { key: 'V', label: '電源の電圧', sym: 'V', unit: 'V', min: 0, max: 6, step: 0.1, value: 3, show: p => p.mode === 'motor' },
    { key: 'N', label: 'コイルの巻数', sym: 'N', unit: '回', min: 1, max: 100, step: 1, value: 20, show: p => p.mode === 'motor' },
    { key: 'comm', label: '整流子とブラシ（半回転ごとに電流の向きを変える）', type: 'check', value: true, show: p => p.mode === 'motor' },
    { key: 'fleming', label: 'フレミングの左手', type: 'check', value: true, group: '表示' },
    { key: 'farr', label: '力の矢印', type: 'check', value: true, group: '表示', color: 'q-force' },
  ],
  columns: r => r.p.mode === 'swing' ? [
    { key: 'I', label: '電流', sym: 'I', unit: 'A', get: (s, p) => p.I, digits: 1 },
    { key: 'B', label: '磁束密度', sym: 'B', unit: 'T', get: (s, p) => p.B, digits: 2 },
    { key: 'L', label: '導線の長さ', sym: 'L', unit: 'cm', get: (s, p) => p.L, digits: 1 },
    { key: 'm', label: '質量', sym: 'm', unit: 'g', get: (s, p) => p.m, digits: 0 },
    { key: 'th', label: '振れた角（右向きが正）', sym: 'θ', unit: '°', get: s => s.th / DEG, digits: 1 },
    { key: 'tan', label: 'tan θ', get: s => Math.tan(s.th), sig: 3 },
  ] : r.p.mode === 'para' ? [
    { key: 'I1', label: '導線 1 の電流', sym: 'I_1', unit: 'A', get: (s, p) => p.I1, digits: 1 },
    { key: 'I2', label: '導線 2 の電流', sym: 'I_2', unit: 'A', get: (s, p) => p.I2, digits: 1 },
    { key: 'r', label: '間隔', sym: 'r', unit: 'cm', get: (s, p) => p.r, digits: 1 },
    { key: 'ir', label: '1 ／ 間隔', sym: '1/r', unit: 'cm⁻¹', get: (s, p) => 1 / p.r, sig: 3 },
    { key: 'L', label: '導線 2 の長さ', sym: 'L', unit: 'm', get: (s, p) => p.pl, digits: 1 },
    { key: 'F', label: 'ばねばかりの読み（引きよせる向きが正）', sym: 'F', unit: 'mN', get: (s, p) => e18Para(p).F * 1e3, sig: 3 },
  ] : [
    { key: 'V', label: '電圧', sym: 'V', unit: 'V', get: (s, p) => p.V, digits: 1 },
    { key: 'B', label: '磁束密度', sym: 'B', unit: 'T', get: (s, p) => p.B, digits: 2 },
    { key: 'N', label: '巻数', sym: 'N', unit: '回', get: (s, p) => p.N, digits: 0 },
    { key: 'rps', label: '1 秒あたりの回転数', sym: 'n', unit: '回/s', get: s => s.rpsAvg, sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'I', y: 'tan', fit: 'prop' } },
  series: p => p && p.mode === 'motor' ? [
    { key: 'I', label: '電流計の読み', sym: 'I', unit: 'A', get: s => s.I || 0 },
    { key: 'w', label: '回転の角速度', sym: 'ω', unit: 'rad/s', get: s => s.w },
  ] : p && p.mode === 'para' ? [{ key: 'F', label: 'ばねばかりの読み', sym: 'F', unit: 'mN', get: (s, q) => e18Para(q).F * 1e3 }]
    : [{ key: 'th', label: '振れた角', sym: 'θ', unit: '°', get: s => s.th / DEG }],
  init(p) { return { th: 0, w: 0, F: 0, ph: 0.3, I: 0, tq: 0, rev: 0, rpsAvg: 0 }; },
  update(s, p, dt) { if (p.mode === 'swing') e18Swing(s, p, dt); else if (p.mode === 'motor') e18Motor(s, p, dt); },
  readouts(s, p) {
    if (p.mode === 'swing') return [{ label: '振れた角（分度器の読み。右向きが正）', sym: 'θ', v: s.th / DEG, unit: '°', digits: 1 }];
    if (p.mode === 'para') { const q = e18Para(p); return [{ label: 'ばねばかりの読み（導線 2 を引きよせる向きが正）', sym: 'F', v: q.F * 1e3, unit: 'mN', sig: 3 }, { label: '導線 2 の位置の磁束密度（磁気センサーの読み）', sym: 'B', v: Math.abs(q.B) * 1e6, unit: 'μT', sig: 3 }]; }
    return [{ label: '電流計の読み', sym: 'I', v: s.I, unit: 'A', digits: 2 }, { label: '1 秒あたりの回転数', sym: 'n', v: s.rpsAvg, unit: '回/s', sig: 3 }];
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const K = emCols(st, 0.58);
    /* 幅がせまいときは、上に装置・下に説明欄（説明欄に入りきらないものは省く） */
    if (!K.wide) K.ry = st.h * 0.52;
    K.room = y => y < st.h - 8;
    if (p.mode === 'swing') { e18DrawSwing(g, s, p, st, K); e18PanelSwing(g, s, p, st, K); }
    else if (p.mode === 'para') { e18DrawPara(g, s, p, st, K); e18PanelPara(g, s, p, st, K); }
    else { e18DrawMotor(g, s, p, st, K); e18PanelMotor(g, s, p, st, K); }
  },
  readNote: 'ブランコ：糸の長さ 20 cm。平行な電流：μ₀ ＝ 4π × 10⁻⁷ N/A²。モーター：コイルは縦 10 cm・横 8 cm、抵抗 2 Ω。',
});
/* 平行な電流：導線 2 が受ける力（引きよせる向きが正）と、導線 2 の位置の、導線 1 による磁束密度 */
function e18Para(p) { const r = p.r / 100, B = MU0 * p.I1 / (2 * Math.PI * r); return { B, F: MU0 * p.I1 * p.I2 * p.pl / (2 * Math.PI * r) }; }

/* ---------- E-16 ホール効果 ---------- */
const HALL_MATS = {
  n: { name: 'n 型半導体', who: '電子（−）', n: 1e21, q: -1, col: '#a9bccd' },
  p: { name: 'p 型半導体', who: '正孔（＋）', n: 1e21, q: 1, col: '#cdbca9' },
  cu: { name: '銅（金属）', who: '電子（−）', n: 8.5e28, q: -1, col: '#d39a6c' },
};
/* 上のふち − 下のふち。B ⊙（＋）のとき、どちらの粒子も下へ寄るので、正孔なら下が高く（負）、電子なら上が高い（正） */
const hallVH = p => { const M = HALL_MATS[p.mat]; return -(p.I * 1e-3) * p.B / (M.n * M.q * QE * p.dz * 1e-3); };
const HALL_W = 4e-3;
const HALL_STEPS = ['磁場から力を受けて、粒子が片側のふちへ寄っていく', 'ふちに電荷がたまり、上下の間に電場ができる', '電場からの力と磁場からの力がつりあい、まっすぐ進む'];
defineSim({
  id: 'E-16', title: 'ホール効果', stageHeight: 'clamp(340px, 66vh, 720px)',
  lead: '磁場の中に置いた板に電流を流すと、電流を運ぶ粒子（電子や正孔）がローレンツ力で片側のふちへ寄ります。ふちにたまった電荷のために、板の上下に電圧（ホール電圧）が生じます。電圧の向きから、電流を運ぶ粒子の電荷の正負がわかります。',
  tools: [], speeds: [0.25, 0.5, 1],
  params: [
    { key: 'mat', label: '板の材料', type: 'seg', value: 'n', options: Object.entries(HALL_MATS).map(([k, v]) => ({ label: v.name, value: k })) },
    { key: 'I', label: '電流（左から右へ）', sym: 'I', unit: 'mA', min: 0, max: 50, step: 1, value: 20 },
    { key: 'B', label: '磁束密度（＋は紙面の裏から表へ ⊙）', sym: 'B', unit: 'T', min: -1, max: 1, step: 0.05, value: 0.5 },
    { key: 'dz', label: '板の厚さ', sym: 'd', unit: 'mm', min: 0.1, max: 2, step: 0.1, value: 0.5 },
  ],
  actions: [{ label: '電流を流しはじめる所から見る', primary: true, run: s => { s.key = ''; } }],
  columns: [
    { key: 'I', label: '電流', sym: 'I', unit: 'mA', get: (s, p) => p.I, digits: 0 },
    { key: 'B', label: '磁束密度', sym: 'B', unit: 'T', get: (s, p) => p.B, digits: 2 },
    { key: 'd', label: '厚さ', sym: 'd', unit: 'mm', get: (s, p) => p.dz, digits: 1 },
    { key: 'IB', label: '電流 × 磁束密度', unit: 'mA·T', get: (s, p) => p.I * p.B, sig: 3 },
    { key: 'VH', label: 'ホール電圧（上 − 下）', sym: 'V_H', unit: 'mV', get: (s, p) => hallVH(p) * 1e3 * s.h, sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'IB', y: 'VH', fit: 'prop' } },
  series: [{ key: 'VH', label: 'ホール電圧（上 − 下）', sym: 'V_H', unit: 'mV', get: (s, p) => hallVH(p) * 1e3 * s.h }],
  init() {
    const ps = [];
    for (let k = 0; k < 46; k++) ps.push({ u: Math.random(), v: 0.1 + Math.random() * 0.8, tr: [] });
    return { ps, h: 0, key: '', edge: 0, hero: null };
  },
  update(s, p, dt) {
    /* 電流や磁場を変えると、はじめから：粒子がふちへ寄り、ふちの電荷（h）が育って、つりあうまで */
    const key = `${p.I}|${p.B}|${p.dz}|${p.mat}`;
    if (key !== s.key) { s.key = key; s.h = 0; s.hero = null; for (const q of s.ps) { q.v = 0.1 + Math.random() * 0.8; q.tr = []; } }
    const M = HALL_MATS[p.mat], go = p.I > 0 && p.B !== 0;
    s.h = go ? s.h + (1 - s.h) * Math.min(1, dt / 4) : 0;
    const dir = M.q > 0 ? 1 : -1, sp = (p.I / 50) * 0.22 * dir;
    const side = p.B > 0 ? 1 : -1;                         // ＋1：下へ寄る（B ⊙）
    /* 注目する 1 つの粒子：入口から出発し、正味の力 （磁場の力 − 電場の力）で曲がる。ふちに着いたら、ふちの電荷の仲間入り */
    const H = s.hero;
    if (!H || H.done > 1.2) s.hero = { u: dir > 0 ? 0.02 : 0.98, v: 0.5, vv: 0, tr: [], done: 0, edge: false };
    else if (H.done > 0) H.done += dt;
    else {
      H.u += (dir > 0 ? 1 : -1) * (p.I > 0 ? 0.12 : 0) * dt;
      H.vv += side * (1 - s.h) * 0.9 * (0.4 + 0.8 * Math.abs(p.B)) * dt * (go ? 1 : 0); H.vv *= Math.exp(-dt * 0.8);
      H.v += H.vv * dt;
      if (H.v > 0.95 || H.v < 0.05) { H.v = clamp(H.v, 0.05, 0.95); H.done = 1e-6; H.edge = true; }
      if (H.u > 1 || H.u < 0) { H.u = clamp(H.u, 0, 1); H.done = 1e-6; }
      H.tr.push([H.u, H.v]); if (H.tr.length > 600) H.tr.shift();
    }
    for (const q of s.ps) {
      q.u += sp * dt;
      q.v += side * (1 - s.h) * (0.25 + 0.5 * Math.abs(p.B)) * (p.I / 50 + 0.15) * dt * (go ? 1 : 0);
      if (q.u > 1 || q.u < 0 || q.v > 0.95 || q.v < 0.05) { q.u = sp >= 0 ? 0 : 1; q.v = 0.1 + Math.random() * 0.8; q.tr = []; }
      q.tr.push([q.u, q.v]); if (q.tr.length > 14) q.tr.shift();
    }
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const K = emCols(st, 0.6), M = HALL_MATS[p.mat], VH = hallVH(p) * s.h, ink = C('ink');
    const avail = K.lx1 - K.lx0;
    const bw = Math.min(avail - 70, 520), bh = Math.min(bw * 0.42, (K.wide ? st.h : K.ry) * 0.38), bx = K.lx0 + (avail - bw) / 2, by = 96;
    /* 向きの約束 */
    D.text(g, `電流 I：左 → 右　　磁場 B：${p.B > 0 ? '紙面の裏から表へ ⊙' : p.B < 0 ? '紙面の表から裏へ ⊗' : 'なし'}`, bx, 30, { size: 12, weight: 700, color: ink });
    D.text(g, `電流を運ぶ粒子：${M.who}`, bx, 50, { size: 12, color: M.q > 0 ? C('q-pos') : C('q-neg'), weight: 700 });
    /* 板 */
    g.save(); g.shadowColor = 'rgba(0,0,0,0.18)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
    const gr = g.createLinearGradient(0, by, 0, by + bh); gr.addColorStop(0, mixHex(M.col, '#ffffff', 0.45)); gr.addColorStop(1, mixHex(M.col, '#ffffff', 0.1));
    g.fillStyle = gr; rrPath(g, bx, by, bw, bh, 4); g.fill(); g.restore();
    g.save(); rrPath(g, bx, by, bw, bh, 4); g.strokeStyle = mixHex(M.col, '#000000', 0.4); g.lineWidth = 1.3; g.stroke(); g.restore();
    /* 磁場の印（うすく） */
    if (p.B !== 0) for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) {
      const x = bx + bw * (i + 0.5) / 8, y = by + bh * (j + 0.5) / 3, col = rgba(C('q-mag'), 0.18 + 0.25 * Math.abs(p.B));
      D.circle(g, x, y, 6, null, col, 1.1);
      if (p.B > 0) D.circle(g, x, y, 1.8, col); else { D.line(g, x - 4, y - 4, x + 4, y + 4, col, 1.1); D.line(g, x - 4, y + 4, x + 4, y - 4, col, 1.1); }
    }
    /* ふちの電荷（寄った粒子と同じ符号が寄った側、反対側は逆の符号） */
    const sgnNear = M.q, nearBottom = p.B > 0;
    const nEdge = Math.round(12 * s.h * (p.I > 0 && p.B !== 0 ? 1 : 0));
    for (let i = 0; i < nEdge; i++) {
      const x = bx + bw * (i + 0.5) / 12;
      const ySide = nearBottom ? by + bh - 8 : by + 8, yOpp = nearBottom ? by + 8 : by + bh - 8;
      D.circle(g, x, ySide, 7, sgnNear > 0 ? C('q-pos') : C('q-neg')); D.text(g, sgnNear > 0 ? '+' : '−', x, ySide + 1, { size: 11, weight: 800, align: 'center', base: 'middle', color: '#fff', noClamp: true });
      D.circle(g, x, yOpp, 7, null, sgnNear > 0 ? C('q-neg') : C('q-pos'), 1.6); D.text(g, sgnNear > 0 ? '−' : '+', x, yOpp + 1, { size: 11, weight: 800, align: 'center', base: 'middle', color: sgnNear > 0 ? C('q-neg') : C('q-pos'), noClamp: true });
    }
    /* ふちの電荷がつくる電場（＋ から − へ） */
    if (s.h > 0.25 && p.B !== 0 && p.I > 0) {
      const down = (sgnNear > 0) === nearBottom ? -1 : 1;     // ＋のふちから−のふちへ。＋が下なら上向き
      for (let i = 0; i < 6; i++) { const x = bx + bw * (i + 0.5) / 6 + bw / 24, y0 = by + bh / 2 - down * bh * 0.22, y1 = by + bh / 2 + down * bh * 0.22; D.arrow(g, x, y0, x, y1, rgba(C('q-force'), 0.25 + 0.4 * s.h), 1.5, 6); }
    }
    /* 粒子と、短い道すじ */
    const pc = M.q > 0 ? '#e5484d' : '#3d7bd9', PX = q => bx + q[0] * bw, PY = q => by + 18 + q[1] * (bh - 36);
    for (const q of s.ps) {
      if (q.tr.length > 2) { g.save(); g.strokeStyle = rgba(pc, 0.35); g.lineWidth = 1.4; g.beginPath(); q.tr.forEach((t, i) => (i ? g.lineTo(PX(t), PY(t)) : g.moveTo(PX(t), PY(t)))); g.stroke(); g.restore(); }
      kParticle(g, PX([q.u, q.v]), PY([q.u, q.v]), 3.4, mixHex(pc, '#ffffff', 0.35), 1.6);
    }
    /* 注目する粒子：道すじと、その場ではたらく力 */
    const H = s.hero;
    if (H) {
      g.save(); g.strokeStyle = '#f59f00'; g.lineWidth = 2.6; g.setLineDash([]); g.beginPath(); H.tr.forEach((t, i) => (i ? g.lineTo(PX(t), PY(t)) : g.moveTo(PX(t), PY(t)))); g.stroke(); g.restore();
      const hx = PX([H.u, H.v]), hy = PY([H.u, H.v]);
      D.circle(g, hx, hy, 13, null, '#f59f00', 2.4);
      kParticle(g, hx, hy, 6.5, pc, 2.4);
      D.text(g, M.q > 0 ? '+' : '−', hx, hy + 1, { size: 10, weight: 800, align: 'center', base: 'middle', color: '#fff', noClamp: true });
      if (p.I > 0 && p.B !== 0 && !H.done) {
        const sgB = p.B > 0 ? 1 : -1, Fm = Math.min(46, bh * 0.3);
        D.arrow(g, hx, hy, hx, hy + sgB * Fm, C('q-mag'), 3, 9);
        if (s.h > 0.03) D.arrow(g, hx + 5, hy, hx + 5, hy - sgB * Fm * s.h, C('q-force'), 3, 9);
        const vd = M.q > 0 ? 1 : -1; D.arrow(g, hx, hy, hx + vd * 34, hy, C('q-vel'), 2.2, 7);
      }
      const lab = H.done ? (H.edge ? 'ふちに着いた（ふちの電荷になる）' : 'まっすぐ通りぬけた') : '注目する粒子';
      /* 板の右端に近いときは、文字を左に寄せて板の外にはみ出さないようにする */
      { g.save(); g.font = '800 11.5px sans-serif'; const lw = g.measureText(lab).width; g.restore();
        const lx = Math.min(hx, bx + bw - lw / 2 - 4); D.text(g, lab, Math.max(bx + lw / 2 + 4, lx), hy - 18, { size: 11.5, weight: 800, align: 'center', color: '#b06d00', bg: rgba(C('sheet'), 0.88) }); }
    }
    /* 電極・端子・導線・メーター */
    kMetal(g, bx - 12, by - 4, 12, bh + 8, '#8b939b', { vert: true }); kMetal(g, bx + bw, by - 4, 12, bh + 8, '#8b939b', { vert: true });
    const tx = bx + bw / 2;
    D.circle(g, tx, by, 5, '#4a5258'); D.circle(g, tx, by + bh, 5, '#4a5258');
    D.text(g, '上のふち', tx + 10, by - 8, { size: 11, color: C('ink-2') }); D.text(g, '下のふち', tx + 10, by + bh + 18, { size: 11, color: C('ink-2') });
    const my = by + bh + 44, mw = 132, mh = 66;
    const psx = bx - 6, vmx = bx + bw - mw + 6;
    kWire(g, [[bx - 6, by + bh / 2], [bx - 26, by + bh / 2], [bx - 26, my + mh / 2], [psx, my + mh / 2]], ink, 2);
    kWire(g, [[bx + bw + 6, by + bh / 2], [bx + bw + 26, by + bh / 2], [bx + bw + 26, my + mh + 16], [psx + mw / 2, my + mh + 16], [psx + mw / 2, my + mh]], ink, 2);
    kWire(g, [[tx, by], [tx, by - 22], [vmx + mw + 34, by - 22], [vmx + mw + 34, my + 20], [vmx + mw, my + 20]], C('q-pot'), 1.6);
    kWire(g, [[tx, by + bh], [tx + 30, by + bh + 22], [vmx + mw * 0.3, by + bh + 22], [vmx + mw * 0.3, my]], C('q-pot'), 1.6);
    emMeter(g, psx, my, mw, mh, `${fmt(p.I, 3)} mA`, '電源（電流）');
    const vtxt = Math.abs(VH) >= 1e-3 ? `${VH >= 0 ? '+' : '−'}${fmt(Math.abs(VH) * 1e3, 3)} mV` : `${VH >= 0 ? '+' : '−'}${fmt(Math.abs(VH) * 1e6, 3)} μV`;
    emMeter(g, vmx, my, mw, mh, vtxt, '電圧計（上 − 下）', { color: '#ffd76a' });
    if (p.I > 0) D.arrow(g, bx + bw * 0.06, by + bh + 26, bx + bw * 0.22, by + bh + 26, C('q-force'), 2.4, 8);
    /* 右：手順と力の図（狭い画面では装置の下） */
    const rx = K.rx, rw = K.rw; let y = K.wide ? K.ry + 4 : Math.max(K.ry, my + mh + 34);
    const higher = Math.abs(VH) < 1e-12 ? '—' : VH > 0 ? '上のふち' : '下のふち';
    emBig(g, rx, y, 'ホール電圧（上 − 下）', vtxt, Math.abs(VH) < 1e-12 ? C('ink-2') : C('q-pot'));
    D.text(g, `電位が高いのは ${higher}`, rx, y + 52, { size: 12.5, weight: 700 });
    y += 72;
    const go = p.I > 0 && p.B !== 0, cur = !go ? -1 : s.h < 0.35 ? 0 : s.h < 0.92 ? 1 : 2;
    y = emSteps(g, rx, y, rw, HALL_STEPS, cur, HALL_STEPS.map((_, i) => go && i < cur));
    y += 14;
    /* 1 つの粒子にはたらく力（つりあうまで） */
    const fh = Math.min(150, st.h - y - 54);
    if (fh > 90 && go) {
      D.text(g, '1 つの粒子にはたらく力', rx, y, { size: 12, weight: 700 });
      const cx = rx + rw * 0.32, cy = y + 16 + fh / 2, Fm = Math.min(fh / 2 - 12, 56), sgB = p.B > 0 ? 1 : -1;
      kPlot(g, rx, y + 12, rw, fh);
      kParticle(g, cx, cy, 9, pc, 2.4);
      D.text(g, M.q > 0 ? '+' : '−', cx, cy + 1, { size: 12, weight: 800, align: 'center', base: 'middle', color: '#fff', noClamp: true });
      const vd = M.q > 0 ? 1 : -1;
      D.arrow(g, cx, cy, cx + vd * 48, cy, C('q-vel'), 2.4, 8); D.text(g, '速度 v', cx + vd * 52, cy + 4, { size: 11, align: vd > 0 ? 'left' : 'right', color: C('q-vel'), weight: 700 });
      D.arrow(g, cx, cy, cx, cy + sgB * Fm, C('q-mag'), 3, 9); D.text(g, '磁場から qvB', cx + 10, cy + sgB * Fm * 0.8, { size: 11, color: C('q-mag'), weight: 700 });
      if (s.h > 0.02) { D.arrow(g, cx - 12, cy, cx - 12, cy - sgB * Fm * s.h, C('q-force'), 3, 9); D.text(g, '電場から qE', cx - 18, cy - sgB * Fm * s.h * 0.8, { size: 11, align: 'right', color: C('q-force'), weight: 700 }); }
      /* 枠の中に収める（狭い画面では折り返す） */
      n1FitText(g, s.h > 0.92 ? 'つりあった：qE ＝ qvB' : 'まだつりあっていない', rx + rw * 0.56, cy - 6, rw * 0.42, { lines: 2, size: 12, weight: 800, color: s.h > 0.92 ? '#2f9e44' : C('q-force') });
      y += fh + 30;
    }
    if (st.h - y > 20) n1FitText(g, M.q < 0 ? '電子が運ぶとき：電子が寄った側が − になる' : '正孔が運ぶとき：正孔が寄った側が ＋ になる（電子のときと電圧が逆）', rx, y, rw, { size: 11.5, color: C('ink-2') });
  },
  readouts(s, p) {
    const M = HALL_MATS[p.mat], v = (p.I * 1e-3) / (M.n * QE * HALL_W * p.dz * 1e-3), VH = hallVH(p);
    return [
      { label: 'ホール電圧（上 − 下）', sym: 'V_H', v: VH * s.h * 1e3, unit: 'mV', sig: 3 },
      { label: 'つりあったときの値 IB／(nqd) の大きさ', v: Math.abs(VH) * 1e3, unit: 'mV', sig: 3 },
      { label: '電流を運ぶ粒子の数密度', sym: 'n', v: M.n, unit: '個/m³', sig: 2 },
      { label: '粒子の平均の速さ I／(nqS)', sym: 'v', v, unit: 'm/s', sig: 3 },
      { label: 'ふちの電荷がつくる電場 vB', sym: 'E', v: v * Math.abs(p.B), unit: 'V/m', sig: 3 },
    ];
  },
  readNote: '板の幅 4 mm。金属は電子の数がとても多いので、平均の速さが小さく、ホール電圧はごくわずかです（μV 以下。この条件の銅では nV ほど）。半導体ではずっと大きくなります。',
});

