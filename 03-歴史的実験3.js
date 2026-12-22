'use strict';
/* ============================================================
   歴史的実験（追加分）：アルキメデス、ボイル、ブラック、シャルル、ランフォード、
   オーム、バロット、メルデ、ホール、バルマー、ラザフォード／ソディ、ペラン
   ============================================================ */
/* 単元の測定値（readouts）を名前の書き出しで取り出す */
function hRO(simId, s, p, prefix) {
  const def = SIMS[simId]; if (!def || !def.readouts) return NaN;
  const o = def.readouts(s, p).find(x => x.label.startsWith(prefix)); return o ? o.v : NaN;
}

/* ---------- ボイルの J 字管 ---------- */
const BOY_P0 = 76, BOY_L0 = 30, BOY_TOP = 70;   // 大気圧 76 cmHg、h ＝ 0 のときの空気の長さ 30 cm、閉じた側の管の長さ
const H_BOYLE = defineSim({
  id: 'H-boyle', title: 'ボイルの J 字管', worldUnit: 'cm', speeds: [1], tools: ['ruler'], dt: 1 / 60,
  params: [
    { key: 'h', label: '水銀面の高さの差（開いた側 − 閉じた側）', sym: 'h', unit: 'cm', min: -20, max: 120, step: 1, value: 0 },
    { key: 'err', label: '目もりの読みにばらつきを入れる', type: 'check', value: true },
  ],
  init(p) { return { hv: p.h, noise: 0, hp: p.h }; },
  update(s, p, dt) {
    s.hv += (p.h - s.hv) * Math.min(1, dt * 5);
    if (s.hp !== p.h) { s.hp = p.h; s.noise = p.err ? 0.12 * gaussRand() : 0; }
  },
  draw(g, s, p, st) {
    const L = BOY_L0 * BOY_P0 / (BOY_P0 + s.hv), yl = BOY_TOP - L, yr = yl + s.hv, xr = 26;
    st.fit(-38, 70, -12, 196, { l: 14, r: 14, t: 14, b: 14 });
    st.paper(); st.cellNote();
    const w = 2.6, hg = mixHex(C('ink-3'), C('ink-2'), 0.45);
    /* 台と目もり */
    kBox(g, st.X(-20), st.Y(-4), st.L(64), st.L(6), '#a8764a', { r: 3 });
    for (const [x0, top] of [[-9, BOY_TOP], [xr + 9, 190]]) { const right = x0 > 0; kBox(g, st.X(x0) - (right ? 0 : st.L(6)), st.Y(top), st.L(6), st.L(top), '#efe6cf', { r: 2 });
      for (let y = 0; y <= top; y += 5) { const big = y % 10 === 0, xa = right ? st.X(x0) : st.X(x0) - st.L(big ? 6 : 3), xb = right ? st.X(x0) + st.L(big ? 6 : 3) : st.X(x0);
        D.line(g, xa, st.Y(y), xb, st.Y(y), C('ink-2'), big ? 1.1 : 0.7); if (right && big && y % 20 === 0) D.text(g, String(y), right ? xb + 3 : xa - 3, st.Y(y) + 4, { size: 9.5, align: right ? 'left' : 'right', color: C('ink-2') }); } }
    /* 水銀（U 字の底と両側） */
    const U = (x0, x1, y0) => { g.save(); g.beginPath(); g.moveTo(st.X(x0 - w), st.Y(y0)); g.lineTo(st.X(x0 - w), st.Y(6)); g.arc(st.X((x0 + x1) / 2), st.Y(6), st.L((x1 - x0) / 2 + w), Math.PI, 0, true); g.lineTo(st.X(x1 + w), st.Y(y0)); g.restore(); };
    g.save(); g.fillStyle = rgba(hg, 0.95);
    g.beginPath(); g.moveTo(st.X(-w), st.Y(yl)); g.lineTo(st.X(-w), st.Y(6)); g.arc(st.X(xr / 2), st.Y(6), st.L(xr / 2 + w), Math.PI, 0, true); g.lineTo(st.X(xr + w), st.Y(yr));
    g.lineTo(st.X(xr - w), st.Y(yr)); g.lineTo(st.X(xr - w), st.Y(6)); g.arc(st.X(xr / 2), st.Y(6), st.L(xr / 2 - w), 0, Math.PI, false); g.lineTo(st.X(w), st.Y(yl)); g.closePath(); g.fill(); g.restore();
    void U;
    /* 閉じこめた空気 */
    D.rect(g, st.X(-w), st.Y(BOY_TOP), st.L(2 * w), st.L(BOY_TOP - yl), rgba(C('q-vel'), 0.18));
    /* ガラス管 */
    g.save(); g.strokeStyle = rgba(C('ink'), 0.8); g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(st.X(-w), st.Y(BOY_TOP)); g.lineTo(st.X(-w), st.Y(6)); g.arc(st.X(xr / 2), st.Y(6), st.L(xr / 2 + w), Math.PI, 0, true); g.lineTo(st.X(xr + w), st.Y(190)); g.stroke();
    g.beginPath(); g.moveTo(st.X(w), st.Y(BOY_TOP)); g.lineTo(st.X(w), st.Y(6)); g.arc(st.X(xr / 2), st.Y(6), st.L(xr / 2 - w), Math.PI, 0, true); g.lineTo(st.X(xr - w), st.Y(190)); g.stroke();
    g.beginPath(); g.moveTo(st.X(-w), st.Y(BOY_TOP)); g.lineTo(st.X(w), st.Y(BOY_TOP)); g.lineWidth = 2.4; g.stroke(); g.restore();
    kGlassShine(g, st.X(-w), st.Y(BOY_TOP), st.L(2 * w), st.L(BOY_TOP - 6), 2);
    kGlassShine(g, st.X(xr - w), st.Y(190), st.L(2 * w), st.L(184), 2);
    /* じょうご */
    D.poly(g, [[st.X(xr - 8), st.Y(196)], [st.X(xr + 8), st.Y(196)], [st.X(xr + w), st.Y(189)], [st.X(xr - w), st.Y(189)]], C('ink'), 1.4, true, rgba(C('sheet'), 0.6));
    /* 高さの差と空気の長さ */
    const ya = Math.min(yl, yr), yb2 = Math.max(yl, yr), xh = xr + 30 + Math.max(10, 34 / Math.max(st.L(1), 0.1));   /* 右の目もりの数字（約 30 px）より外に */
    D.line(g, st.X(w), st.Y(yl), st.X(xh + 4), st.Y(yl), C('q-force'), 1, [4, 3]);
    D.line(g, st.X(xr + w), st.Y(yr), st.X(xh + 4), st.Y(yr), C('q-force'), 1, [4, 3]);
    if (Math.abs(s.hv) > 1) { D.arrow(g, st.X(xh), st.Y((ya + yb2) / 2), st.X(xh), st.Y(yb2), C('q-force'), 1.5, 7); D.arrow(g, st.X(xh), st.Y((ya + yb2) / 2), st.X(xh), st.Y(ya), C('q-force'), 1.5, 7); }
    kLabel(g, `h ＝ ${fmtFix(s.hv, 0)} cm`, st.X(xh) + 6, st.Y((ya + yb2) / 2) + 4, { size: 12, weight: 700, color: C('q-force') });
    D.arrow(g, st.X(-20), st.Y((BOY_TOP + yl) / 2), st.X(-20), st.Y(BOY_TOP), C('q-vel'), 1.4, 6); D.arrow(g, st.X(-20), st.Y((BOY_TOP + yl) / 2), st.X(-20), st.Y(yl), C('q-vel'), 1.4, 6);
    kLabel(g, `空気 ${fmtFix(L + (p.err ? s.noise : 0), 1)} cm`, st.X(-22), st.Y((BOY_TOP + yl) / 2) + 4, { size: 12, weight: 700, color: C('q-vel'), align: 'right' });
  },
  readouts(s, p) {
    const L = BOY_L0 * BOY_P0 / (BOY_P0 + p.h) + (p.err ? s.noise : 0);
    return [
      { label: '水銀面の高さの差', sym: 'h', v: p.h, unit: 'cm', digits: 0 },
      { label: '閉じこめた空気の圧力 76 ＋ h', sym: 'p', v: BOY_P0 + p.h, unit: 'cmHg', digits: 0 },
      { label: '閉じこめた空気の長さ', sym: 'L', v: L, unit: 'cm', digits: 1 },
      { label: '圧力 × 長さ', sym: 'pL', v: (BOY_P0 + p.h) * L, unit: 'cmHg·cm', sig: 4 },
    ];
  },
  readNote: '大気圧は 76 cmHg（水銀柱 76 cm）とします。管の太さは一定なので、空気の体積は長さ L に比例します。温度は一定です。',
  series: [],
});

/* ---------- ランフォードの砲身くり抜き ---------- */
const RUM_T0 = 15.6, RUM_CI = 50 * 450;   // はじめの水温（60 °F）、砲身の熱容量 [J/K]
const H_RUMFORD = defineSim({
  id: 'H-rumford', title: 'ランフォードの砲身くり抜き', timeUnit: '分', timeScale: 6, dt: 0.05, speeds: [0.5, 1, 2, 4], clockDigits: 0, tools: [],
  params: [
    { key: 'n', label: '馬の数（1 頭 746 W）', sym: 'n', unit: '頭', min: 1, max: 3, step: 1, value: 1, reset: true },
    { key: 'm', label: '水の質量', sym: 'm', unit: 'kg', min: 4, max: 16, step: 0.5, value: 8.5, reset: true },
    { key: 'dull', label: 'わざと切れない（先の丸い）刃を使う', type: 'check', value: true },
  ],
  init() { return { T: RUM_T0, W: 0, Q: 0, steam: 0, ang: 0 }; },
  update(s, p, dt) {
    const sec = dt * 60, P = 746 * p.n, dW = P * sec, C = p.m * 4186 + RUM_CI;
    s.W += dW; s.Q += dW; s.ang += dt * 1.6;
    if (s.T < 100) { s.T = Math.min(100, s.T + dW / C); } else s.steam += dW / 2.26e6;
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, H = st.h, dk = Theme.dark;
    /* 仮想の画面に描いて拡大・縮小する。横長＝馬の車が左・水そうが右、縦長＝馬の車が奥・水そうが手前 */
    const LS = { VW: 900, VH: 480, hz: 190, mx: 230, my: 300, R: 180, bx: 470, by: 260, bw: 340, bh: 150 };
    const PT = { VW: 560, VH: 700, hz: 120, mx: 270, my: 260, R: 185, bx: 50, by: 470, bw: 420, bh: 160 };
    const kL = Math.min(W / LS.VW, H / LS.VH), kP = Math.min(W / PT.VW, H / PT.VH);
    const V = kL >= kP ? LS : PT, k = Math.max(kL, kP) * 0.97, ox = (W - V.VW * k) / 2, oy = (H - V.VH * k) / 2;
    const SX = x => ox + x * k, SY = y => oy + y * k;
    const wood = dk ? '#8a6542' : '#a8764a', woodD = dk ? '#5e4129' : '#6b4a2a';
    g.save(); g.translate(ox, oy); g.scale(k, k);
    /* 床（遠くほど薄い） */
    const fl = g.createLinearGradient(0, V.hz, 0, V.VH);
    fl.addColorStop(0, rgba(C('ink-3'), 0.04)); fl.addColorStop(1, rgba(C('ink-3'), 0.2));
    g.fillStyle = fl; g.fillRect(-ox / k, V.hz, W / k, V.VH - V.hz + oy / k + 2);
    D.line(g, -ox / k, V.hz, (W - ox) / k, V.hz, rgba(C('ink-3'), 0.45), 1.2);
    /* 馬が歩く道（土の輪） */
    const ry = V.R * 0.3;
    g.save(); g.fillStyle = dk ? 'rgba(150,120,80,0.18)' : 'rgba(170,135,90,0.2)';
    g.beginPath(); g.ellipse(V.mx, V.my, V.R + 26, ry + 9, 0, 0, TAU); g.ellipse(V.mx, V.my, V.R - 26, ry - 9, 0, 0, TAU); g.fill('evenodd'); g.restore();
    /* 歯車から水そうへの軸（回る） */
    const cy = V.by + V.bh * 0.55, sh = 10;
    const shaftPts = V === LS ? [[V.mx + 40, V.my - 14], [V.bx + 10, cy]] : [[V.mx - 20, V.my - 4], [V.bx + V.bw * 0.16, cy]];
    const [[x0, y0], [x1, y1]] = shaftPts, ang = Math.atan2(y1 - y0, x1 - x0), len = Math.hypot(x1 - x0, y1 - y0);
    g.save(); g.translate(x0, y0); g.rotate(ang); kMetal(g, 0, -sh / 2, len, sh, '#7d868e', { r: 4 });
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1.2; for (let u = (s.ang * 40) % 16; u < len; u += 16) { g.beginPath(); g.moveTo(u, -sh / 2); g.lineTo(u + 5, sh / 2); g.stroke(); }
    g.restore();
    /* 馬（右向きの横顔。足もとが原点） */
    const horse = (x, y, sc, dirX, ph, col) => {
      g.save(); g.translate(x, y); g.scale(dirX * sc, sc);
      g.save(); g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(0, 0, 40, 5, 0, 0, TAU); g.fill(); g.restore();
      const dark = mixHex(col, '#000000', 0.45), hoof = '#2b211a';
      const leg = (hx, hy, sw, far) => {
        const a1 = sw * 0.45, kx = hx + Math.sin(a1) * 13, ky = hy + Math.cos(a1) * 13;
        const a2 = sw > 0 ? a1 - 0.5 * sw : a1 * 0.3, fx = kx + Math.sin(a2) * 12, fy = Math.min(-1, ky + Math.cos(a2) * 12);
        g.strokeStyle = far ? dark : mixHex(col, '#000000', 0.15); g.lineCap = 'round';
        g.lineWidth = 7; g.beginPath(); g.moveTo(hx, hy - 4); g.lineTo(kx, ky); g.stroke();
        g.lineWidth = 3.6; g.beginPath(); g.moveTo(kx, ky); g.lineTo(fx, fy); g.stroke();
        g.fillStyle = hoof; g.fillRect(fx - 2.6, fy - 1, 5.6, 3.2);
      };
      const s1 = Math.sin(ph), s2 = Math.sin(ph + Math.PI);
      leg(-26, -24, s2, true); leg(18, -24, s1, true);
      /* しっぽ */
      g.strokeStyle = dark; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-34, -42); g.bezierCurveTo(-46, -38, -46, -22, -42 + s1 * 2, -12); g.stroke();
      /* 胴・首・頭 */
      const gr = g.createLinearGradient(0, -78, 0, -18); gr.addColorStop(0, mixHex(col, '#ffffff', 0.15)); gr.addColorStop(1, mixHex(col, '#000000', 0.25));
      g.fillStyle = gr; g.beginPath();
      g.moveTo(-34, -44); g.bezierCurveTo(-20, -50, 8, -49, 20, -47);
      g.bezierCurveTo(27, -54, 33, -66, 40, -74); g.lineTo(46, -77);
      g.bezierCurveTo(52, -72, 58, -63, 62, -56); g.bezierCurveTo(62, -52, 59, -50, 56, -51);
      g.bezierCurveTo(51, -53, 46, -56, 42, -59); g.bezierCurveTo(38, -51, 35, -42, 30, -34);
      g.bezierCurveTo(28, -27, 24, -22, 18, -22); g.bezierCurveTo(2, -19, -16, -19, -26, -23);
      g.bezierCurveTo(-36, -26, -40, -36, -34, -44); g.closePath(); g.fill();
      /* たてがみ・耳・目・鼻 */
      g.strokeStyle = dark; g.lineWidth = 4; g.beginPath(); g.moveTo(22, -50); g.bezierCurveTo(28, -57, 34, -67, 41, -75); g.stroke();
      g.fillStyle = dark; g.beginPath(); g.moveTo(43, -76); g.lineTo(44, -84); g.lineTo(48, -76); g.fill();
      D.circle(g, 48, -68, 1.6, '#16100b'); D.circle(g, 59, -54, 1.1, '#16100b');
      /* 首輪（引き具） */
      g.strokeStyle = dk ? '#2a2a2a' : '#3a2f26'; g.lineWidth = 3.5; g.beginPath(); g.ellipse(26, -46, 4, 11, -0.5, 0, TAU); g.stroke();
      leg(-20, -24, s1, false); leg(24, -24, s2, false);
      g.restore();
    };
    /* 中心の柱と、地面ちかくの大きな歯車 */
    const postTop = V.my - 170, beamY = V.my - 64;
    const a0 = s.ang * TAU / 3, cols = ['#8b5a34', '#5b3a24', '#a37a52'];
    const hs = [];
    const nH = Math.max(1, Math.round(p.n));
    for (let i = 0; i < nH; i++) {
      const a = a0 + i * TAU / nH, sn = Math.sin(a);
      hs.push({ i, a, sn, x: V.mx + V.R * Math.cos(a), y: V.my + ry * sn, sc: 0.95 + 0.18 * sn });
    }
    const drawHorse = h => {
      /* 進む向き：反時計まわり（前を左へ）。横向きの度合いで縮める */
      const vx = -Math.sin(h.a), dir = vx >= 0 ? 1 : -1, fore = 0.38 + 0.62 * Math.abs(vx);
      g.save(); g.translate(h.x, h.y); g.scale(fore, 1); horse(0, 0, h.sc * 1.45, dir, s.ang * 9 + h.i * 1.7, cols[h.i % 3]); g.restore();
    };
    const beam = h => {
      const ex = h.x + (-Math.sin(h.a) >= 0 ? 1 : -1) * 26 * 1.45 * h.sc * (0.38 + 0.62 * Math.abs(Math.sin(h.a))), ey = h.y - 46 * 1.45 * h.sc;
      g.strokeStyle = woodD; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(V.mx, beamY); g.lineTo(ex, ey); g.stroke();
      g.strokeStyle = mixHex(wood, '#ffffff', 0.2); g.lineWidth = 2; g.beginPath(); g.moveTo(V.mx, beamY - 2); g.lineTo(ex, ey - 2); g.stroke();
    };
    const back = hs.filter(h => h.sn < 0).sort((a, b) => a.sn - b.sn), front = hs.filter(h => h.sn >= 0).sort((a, b) => a.sn - b.sn);
    back.forEach(drawHorse); back.forEach(beam);
    /* 歯車（だ円）と柱 */
    g.save(); g.fillStyle = woodD; g.beginPath(); g.ellipse(V.mx, V.my - 12, 46, 14, 0, 0, TAU); g.fill();
    g.fillStyle = wood; g.beginPath(); g.ellipse(V.mx, V.my - 18, 46, 14, 0, 0, TAU); g.fill();
    for (let t = 0; t < 16; t++) { const u = t * TAU / 16 + s.ang * 2; if (Math.sin(u) < -0.2) continue; D.rect(g, V.mx + 46 * Math.cos(u) - 2.5, V.my - 18 + 14 * Math.sin(u) - 2, 5, 9, woodD); }
    g.restore();
    kMetal(g, V.mx - 9, postTop, 18, V.my - 18 - postTop, wood, { vert: true, r: 3 });
    kMetal(g, V.mx - 14, postTop - 8, 28, 12, woodD, { r: 3 });
    front.forEach(beam); front.forEach(drawHorse);
    /* 水そう：奥の壁 → 水 → 砲身と刃 → 手前のふち */
    const { bx, by, bw, bh } = V, wall = 12;
    kBox(g, bx, by, bw, bh, wood, { r: 4 });
    for (let yy = by + 26; yy < by + bh - 6; yy += 26) D.line(g, bx + 3, yy, bx + bw - 3, yy, rgba('#000000', 0.18), 1);
    const iL = bx + wall, iR = bx + bw - wall, iT = by + wall, iB = by + bh - wall;
    const lvl = iT + (iB - iT) * (0.12 + Math.min(0.3, s.steam * 0.25));
    const hot = clamp((s.T - 15) / 85, 0, 1), wc = C('water');
    g.save(); g.beginPath(); g.rect(iL, iT, iR - iL, iB - iT); g.clip();
    g.fillStyle = dk ? '#1b2530' : '#e9edf0'; g.fillRect(iL, iT, iR - iL, iB - iT);
    const wg = g.createLinearGradient(0, lvl, 0, iB); wg.addColorStop(0, rgba(mixHex(wc, '#f08c4a', hot * 0.35), 0.55)); wg.addColorStop(1, rgba(mixHex(wc, '#1c4f7a', 0.25), 0.8));
    g.fillStyle = wg; g.fillRect(iL, lvl, iR - iL, iB - lvl);
    D.line(g, iL, lvl, iR, lvl, rgba('#ffffff', 0.7), 1.5);
    /* 砲身（回る）と、動かない刃 */
    const cL = iL + 34, cR = iR - 70, cr = 30;
    kMetal(g, cL - 14, cy - cr - 6, 14, 2 * cr + 12, '#4a5259', { r: 3 });
    kMetal(g, cL, cy - cr, cR - cL, 2 * cr, '#56606a', { r: 10 });
    g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 1.4;
    for (let t = 0; t < 6; t++) { const u = t * TAU / 6 + s.ang * 3; if (Math.cos(u) <= 0) continue; const yy = cy - cr * 0.92 * Math.sin(u); g.beginPath(); g.moveTo(cL + 6, yy); g.lineTo(cR - 6, yy); g.stroke(); }
    const tip = cL + (cR - cL) * 0.45;
    kGlow(g, tip, cy, 26, '#ff7a2a', (p.dull ? 0.6 : 0.35) * (0.6 + 0.4 * hot));
    kMetal(g, tip, cy - 5, iR - tip, 10, '#b9c1c8', { r: 3 });
    /* 泡・湯気 */
    if (s.T > 70 && s.T < 99.9) for (let t = 0; t < 6; t++) { const ph = (s.ang * 0.9 + t * 0.29) % 1; D.circle(g, iL + 30 + t * (iR - iL - 60) / 5, iB - 6 - ph * (iB - 6 - lvl), 2.5, null, rgba('#ffffff', 0.8), 1); }
    if (s.T >= 99.9) for (let t = 0; t < 10; t++) { const ph = (s.ang * 1.3 + t * 0.37) % 1; D.circle(g, iL + 20 + ((t * 53) % (iR - iL - 40)), iB - 10 - ph * (iB - 10 - lvl), 2 + ph * 3, rgba('#ffffff', 0.35), rgba('#ffffff', 0.85), 1); }
    g.restore();
    /* 刃を押さえる金具（外） */
    kMetal(g, iR - 2, cy - 5, bx + bw + 46 - iR, 10, '#b9c1c8', { r: 3 });
    kMetal(g, bx + bw + 30, cy - 34, 16, by + bh - cy + 34, '#6c757d', { vert: true, r: 3 });
    kMetal(g, bx + bw + 22, by + bh - 6, 32, 8, '#6c757d', { r: 2 });
    if (s.T >= 99.9) for (let t = 0; t < 7; t++) { const ph = (s.ang * 0.5 + t * 0.37) % 1, x = bx + bw * (0.12 + 0.12 * t); g.save(); g.fillStyle = `rgba(200,205,210,${0.4 * (1 - ph)})`; g.beginPath(); g.arc(x + Math.sin(s.ang + t) * 8, by - 4 - ph * 70, 7 + ph * 14, 0, TAU); g.fill(); g.restore(); }
    /* 温度計（スタンドでつるして水にさす） */
    const tx = bx + bw - 34, ty0 = by - 120, ty1 = lvl + (iB - lvl) * 0.6, Y = T => ty1 - (ty1 - ty0 - 14) * (T / 110);
    kMetal(g, tx + 22, ty0 - 20, 6, by - ty0 + 20, '#7d868e', { vert: true, r: 2 });
    kMetal(g, tx - 6, ty0 - 4, 34, 6, '#7d868e', { r: 2 });
    kGlass(g, tx - 5, ty0, 10, ty1 - ty0 + 4, 5);
    g.save(); rrPath(g, tx - 2.2, Y(clamp(s.T, 0, 108)), 4.4, ty1 - Y(clamp(s.T, 0, 108)) + 4, 2.2); g.fillStyle = '#e5484d'; g.fill(); g.restore();
    kBall(g, tx, ty1 + 6, 7, '#e5484d');
    for (const T of [0, 20, 40, 60, 80, 100]) if (Y(T) < by - 4) D.line(g, tx - 11, Y(T), tx - 6, Y(T), C('ink-2'), 1);
    /* 手前のふち */
    D.rect(g, bx, by, bw, 5, mixHex(wood, '#ffffff', 0.15));
    g.restore();
    /* ラベル（画面の大きさで書く） */
    const fs = clamp(k * 22, 10.5, 13.5);
    for (const T of [0, 50, 100]) { const yy = SY(Y(T)); if (yy < SY(by) - 6) D.text(g, String(T), SX(tx - 13), yy + 4, { size: fs - 2, align: 'right', color: C('ink-2') }); }
    kLabel(g, `水温 ${fmtFix(s.T, 1)} ℃`, SX(tx), SY(ty0 - 30), { size: fs + 1, weight: 800, align: 'center', color: C('q-heat') });
    kLabel(g, `馬 ${Math.round(p.n)} 頭（${746 * Math.round(p.n)} W）`, SX(V.mx), SY(postTop - 20), { size: fs, weight: 700, align: 'center' });
    kLabel(g, '砲身（回る）', SX(cL + 10), SY(iB) + fs + 8, { size: fs - 1 });
    kLabel(g, p.dull ? '刃（先が丸い）' : '刃', SX(bx + bw + 38), SY(by + bh) + fs + 8, { size: fs - 1, align: 'center' });
    if (s.T >= 99.9) kLabel(g, '沸騰している', SX(bx + 8), SY(by - 14), { size: fs, weight: 700, color: C('q-heat') });
  },
  readouts(s, p) {
    const C = p.m * 4186 + RUM_CI;
    return [
      { label: '経過時間', sym: 't', v: s.t, unit: '分', digits: 0 },
      { label: '水温', sym: 'T', v: s.T, unit: '℃', digits: 1 },
      { label: '馬がした仕事', sym: 'W', v: s.W / 1e6, unit: 'MJ', sig: 3 },
      { label: '水と砲身が受け取った熱', sym: 'Q', v: (C * (s.T - RUM_T0) + s.steam * 2.26e6) / 1e6, unit: 'MJ', sig: 3 },
      { label: '蒸発した水', v: s.steam, unit: 'kg', sig: 2 },
    ];
  },
  readNote: '馬 1 頭の仕事率を 746 W（1 馬力）、砲身の熱容量を 22.5 kJ/K とし、馬の仕事がすべて摩擦の熱になるとしています。',
  series: [{ key: 'T', label: '水温', sym: 'T', unit: '℃', color: 'q-heat', get: s => s.T }],
});

/* ---------- ペランのブラウン運動 ---------- */
const PER_K = 1.380649e-23, PER_NS = 1500, PER_SHOW = 7;
const perEta = Tc => 2.414e-5 * Math.pow(10, 247.8 / (Tc + 273.15 - 140));   // 水の粘性率 [Pa·s]
const perD = p => PER_K * (p.Tc + 273.15) / (6 * Math.PI * perEta(p.Tc) * p.a * 1e-6) * 1e12;   // [μm²/s]
const H_PERRIN = defineSim({
  id: 'H-perrin', title: 'ペランの顕微鏡観察', timeUnit: 's', timeScale: 30, dt: 0.5, speeds: [0.5, 1, 2, 4], clockDigits: 0, tools: [],
  params: [
    { key: 'a', label: '粒子の半径', sym: 'a', unit: 'μm', min: 0.2, max: 1.0, step: 0.05, value: 0.5, reset: true },
    { key: 'Tc', label: '水温', sym: 't', unit: '℃', min: 5, max: 40, step: 1, value: 20, reset: true },
    { key: 'trk', label: '30 秒ごとの位置を結ぶ', type: 'check', value: true, group: '表示' },
  ],
  init() {
    const P = []; for (let i = 0; i < PER_NS; i++) P.push({ x: 0, y: 0 });
    const show = []; for (let i = 0; i < PER_SHOW; i++) { const a = i * TAU / PER_SHOW + 0.4, r = 22 + (i % 3) * 9; show.push({ x0: Math.cos(a) * r, y0: Math.sin(a) * r, tr: [[0, 0]] }); }
    return { P, show, next: 30 };
  },
  update(s, p, dt) {
    const sd = Math.sqrt(2 * perD(p) * dt);
    for (const q of s.P) { q.x += sd * gaussRand(); q.y += sd * gaussRand(); }
    if (s.t + dt >= s.next) { s.next += 30; s.show.forEach((o, i) => { const q = s.P[i]; o.tr.push([q.x, q.y]); if (o.tr.length > 80) o.tr.shift(); }); }
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const W = st.w, H = st.h, R = Math.max(40, Math.min(W * 0.46, (H - 64) / 2)), cx = W / 2, cy = 16 + R, F = 60, k = R / F;   // 視野の半径 60 μm。下に目もりの説明を入れる余白（約 40 px）を残す
    g.save(); g.beginPath(); g.arc(cx, cy, R + 10, 0, TAU); g.fillStyle = '#1b2026'; g.fill(); g.restore();
    g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.clip();
    const bg = g.createRadialGradient(cx, cy, R * 0.1, cx, cy, R); bg.addColorStop(0, '#f7f3e6'); bg.addColorStop(1, '#d9d2bd'); g.fillStyle = bg; g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    for (let v = -60; v <= 60; v += 10) { D.line(g, cx + v * k, cy - R, cx + v * k, cy + R, 'rgba(60,60,60,0.22)', v === 0 ? 1.2 : 0.7); D.line(g, cx - R, cy + v * k, cx + R, cy + v * k, 'rgba(60,60,60,0.22)', v === 0 ? 1.2 : 0.7); }
    s.show.forEach((o, i) => {
      const q = s.P[i], X = x => cx + (o.x0 + x) * k, Y = y => cy + (o.y0 + y) * k, col = ['#d9480f', '#1f6fc4', '#2f9e44', '#c2255c', '#7048e8', '#0c8599', '#b08900'][i % 7];
      if (p.trk) { g.save(); g.strokeStyle = col; g.lineWidth = 1.5; g.beginPath(); o.tr.forEach(([x, y], j) => (j ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.lineTo(X(q.x), Y(q.y)); g.stroke(); g.restore();
        for (const [x, y] of o.tr) D.circle(g, X(x), Y(y), 2.2, col); }
      kBall(g, X(q.x), Y(q.y), Math.max(3, p.a * k * 4), mixHex(col, '#ffffff', 0.15));
    });
    g.restore();
    /* 目もりの説明 */
    D.line(g, cx - R, cy + R + 22, cx - R + 10 * k, cy + R + 22, C('ink'), 2);
    D.text(g, '10 μm', cx - R + 10 * k + 6, cy + R + 26, { size: 11, color: C('ink-2') });
    D.text(g, '粒子は見やすいように実際より大きくかいてある', W - 10, cy + R + (2 * R < 420 ? 42 : 26), { size: 10.5, align: 'right', color: C('ink-2') });
  },
  readouts(s, p) {
    let m = 0; for (const q of s.P) m += q.x * q.x; m /= s.P.length;
    return [
      { label: '経過時間', sym: 't', v: s.t, unit: 's', digits: 0 },
      { label: '横方向の変位の 2 乗の平均', sym: '⟨x^2⟩', v: m, unit: 'μm²', sig: 3 },
      { label: '水の粘性率', sym: 'η', v: perEta(p.Tc) * 1e3, unit: 'mPa·s', sig: 3 },
    ];
  },
  readNote: '平均は、視野に見えている粒子を含む 1500 個の粒子でとっています（ペランは 1 つの粒子を何度も追って平均しました）。水の粘性率は水温から求めています。',
  series: [],
});

/* ============================================================
   実験の進め方
   ============================================================ */
defineHistory({
  id: 'H-25', sim: 'M-06', preset: { liq: 1, rho: 2.7, V: 216, h: 2, free: false },
  columns: [
    { key: 'Vs', label: '液体に沈んだ体積', sym: 'V', unit: 'cm³', get: (s, p) => hRO('M-06', s, p, '液体に沈んだ体積'), sig: 3 },
    { key: 'F', label: '浮力（空気中と液体中の読みの差）', sym: 'F', unit: 'N', get: (s, p) => hRO('M-06', s, p, '浮力'), sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'Vs', y: 'F', fit: 'prop' } },
  steps: {
    q: '<p>水に入れた物体が軽くなるのはなぜでしょうか。軽くなる量は、何で決まるのでしょうか。</p><p>王冠が純金かどうかを、こわさずに調べるよう頼まれたアルキメデスが、風呂で気づいたという話が伝わっています。</p>',
    apparatus: '<p>物体をばねばかりでつるし、液体に少しずつ沈めていきます。ばねばかりの読みが小さくなった分が浮力です。</p><p>「物体の下面の位置」で沈める深さを変えられます。液体の種類も変えられます。</p>',
    measure: '<ol><li>物体の下面が液面にふれる所から始める</li><li>沈める深さを少しずつ変えて「いまの値を記録」</li><li>全体が沈んだあとも、さらに深くして記録する</li></ol>',
    analyze: '<p>横軸に沈んだ体積、縦軸に浮力をとったグラフで、原点を通る直線になるかを見ます。傾きは何を表しているでしょうか。</p>',
    conclude: '<p>浮力は、物体が押しのけた液体の体積に比例しました。全体が沈んだあとは、深くしても変わりません。</p><p>浮力の大きさは「押しのけた液体の重さ」に等しい（アルキメデスの原理、F ＝ ρVg）。傾きは液体の密度 × 重力加速度で、液体を変えると傾きが変わります。</p>',
  },
  result: (rows, fit) => fit ? `<p>傾き <b>${fmt(fit.a, 3)}</b> N/cm³ → 液体の密度 ${fmt(fit.a / 9.8 * 1e6 / 1000, 3)} g/cm³</p>` : '',
});

defineHistory({
  id: 'H-26', sim: H_BOYLE, minRows: 4,
  columns: [
    { key: 'p', label: '空気の圧力', sym: 'p', unit: 'cmHg', get: (s, p) => BOY_P0 + p.h, digits: 0 },
    { key: 'L', label: '空気の長さ', sym: 'L', unit: 'cm', get: (s, p) => hRO('H-boyle', s, p, '閉じこめた空気の長さ'), digits: 1 },
    { key: 'iL', label: '長さの逆数', sym: '1/L', unit: 'cm⁻¹', calc: r => 1 / r.L, sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'iL', y: 'p', fit: 'prop' } },
  steps: {
    q: '<p>空気はおし縮めると、押し返す力（圧力）が強くなります。体積と圧力には、どんな関係があるのでしょうか。</p>',
    apparatus: '<p>ボイルは、一方の端を閉じた J 字形のガラス管に水銀を入れて、短い側に空気を閉じこめました。長い側に水銀を注ぎ足すと、閉じこめた空気がおし縮められます。</p><p>空気の圧力は、大気圧（水銀柱 76 cm）に、両側の水銀面の高さの差 h を足したものです。</p>',
    measure: '<ol><li>h ＝ 0 cm で、空気の長さ L を読んで「いまの値を記録」</li><li>h を 20 cm、40 cm … 120 cm と増やして、そのたびに記録</li><li>h をマイナスにする（開いた側の水銀面を低くする）と、空気を膨らませることもできます</li></ol>',
    analyze: '<p>横軸に 1/L、縦軸に圧力 p をとったグラフが、原点を通る直線になるかを見ます。表の「圧力 × 長さ」も見てみましょう。</p>',
    conclude: '<p>圧力と体積は反比例しました（pV ＝ 一定）。これがボイルの法則（1662 年）です。</p><p>ボイルは、空気を「ばね」のようなものだと考えていました。のちに、気体分子が壁にぶつかる回数の考えで説明されます。</p>',
  },
  result: (rows, fit) => fit ? `<p>比例定数（p × L）<b>${fmt(fit.a, 4)}</b> cmHg·cm</p><p class="note">76 × 30 ＝ 2280 と比べてみましょう。</p>` : '',
});

defineHistory({
  id: 'H-27', sim: 'T-02', preset: { m: 100, T0: -20, P: 500 },
  columns: [
    { key: 'Q', label: '加えた熱量', sym: 'Q', unit: 'kJ', get: (s, p) => hRO('T-02', s, p, '加えた熱量'), sig: 4 },
    { key: 'T', label: '温度', sym: 't', unit: '℃', get: (s, p) => hRO('T-02', s, p, '温度'), digits: 1 },
    { key: 'ice', label: '残っている氷', unit: 'g', get: (s, p) => hRO('T-02', s, p, '氷'), digits: 1 },
  ],
  graph: { mode: 'table', table: { x: 'Q', y: 'T', fit: 'none' } },
  minRows: 4,
  steps: {
    q: '<p>氷を温め続けると、0 ℃ になったところで温度が上がらなくなります。加えた熱はどこへ行ったのでしょうか。</p>',
    apparatus: '<p>ブラックは 1760 年ごろ、氷と水を同じように温めて比べ、温度の上がり方を調べました。</p><p>ここでは −20 ℃ の氷 100 g を、一定の電力のヒーターで温めます。</p>',
    measure: '<ol><li>再生して、氷が 0 ℃ になる前に何回か記録</li><li>0 ℃ で止まっている間に、氷が減っていくようすを何回か記録</li><li>氷がとけきって温度が上がり始めたら、さらに何回か記録</li></ol>',
    analyze: '<p>横軸に加えた熱量、縦軸に温度をとります。温度が変わらない区間で加えた熱量を、とけた氷の質量で割ってみましょう。</p>',
    conclude: '<p>氷がとけている間は、熱を加えても温度は 0 ℃ のままでした。熱は温度を上げるのではなく、氷を水に変えるのに使われています（融解熱、約 334 J/g）。</p><p>ブラックはこれを「潜熱（かくれた熱）」とよび、温度と熱量は別のものだと見ぬきました。比熱の考えも、ブラックが整理したものです。</p>',
  },
  result: rows => {
    const z = rows.filter(r => Math.abs(r.T) < 0.05 && Number.isFinite(r.ice)); if (z.length < 2) return '<p class="note">0 ℃ の区間で 2 回以上記録すると、融解熱を計算します。</p>';
    const a = z[0], b = z[z.length - 1], dm = a.ice - b.ice; if (dm < 1) return '';
    return `<p>0 ℃ の区間：${fmt((b.Q - a.Q) * 1000, 4)} J で ${fmtFix(dm, 1)} g がとけた → <b>${fmt((b.Q - a.Q) * 1000 / dm, 3)} J/g</b></p>`;
  },
});

defineHistory({
  id: 'H-28', sim: 'T-04', preset: { proc: 'ip', heat: 150, iso: false, area: false },
  columns: [
    { key: 'tc', label: '温度', sym: 't', unit: '℃', get: s => s.T - 273.15, digits: 1 },
    { key: 'V', label: '体積', sym: 'V', unit: 'L', get: s => s.V * 1000, sig: 4 },
  ],
  graph: { mode: 'table', table: { x: 'tc', y: 'V', fit: 'lin' } },
  steps: {
    q: '<p>圧力を一定にして気体を温めると、体積はどのように増えるのでしょうか。どこまでも冷やすと、どうなるのでしょうか。</p>',
    apparatus: '<p>シャルル（1787 年）とゲーリュサック（1802 年）は、いろいろな気体を同じように温め、体積の増え方を調べました。</p><p>ここでは、なめらかに動くピストンの付いた容器（圧力一定）に 1 mol の気体を入れ、ヒーターで温めたり冷やしたりします。</p>',
    measure: '<ol><li>再生して、温度が上がるとちゅうで何回か「いまの値を記録」</li><li>加熱をマイナス（冷却）にして、冷やしたときも記録</li></ol>',
    analyze: '<p>横軸に温度（℃）、縦軸に体積をとった直線を、体積が 0 になる所まで低温側へのばすと、何 ℃ になるでしょうか。</p>',
    conclude: '<p>体積は温度とともに一定の割合で増え、直線をのばすと約 −273 ℃ で体積が 0 になりました。</p><p>この温度を 0 とする温度目盛りが絶対温度（ケルビン）です。V ＝ 一定 × T と書けるのがシャルルの法則で、ボイルの法則と合わせて pV／T ＝ 一定（ボイル・シャルルの法則）になります。</p>',
  },
  result: (rows, fit) => fit && Math.abs(fit.a) > 1e-9 ? `<p>直線が体積 0 になる温度 <b>${fmtFix(-fit.b / fit.a, 1)} ℃</b></p><p class="note">−273.15 ℃ と比べてみましょう。</p>` : '',
});

defineHistory({
  id: 'H-29', sim: H_RUMFORD, minRows: 3,
  columns: [
    { key: 't', label: '経過時間', sym: 't', unit: '分', get: s => s.t, digits: 0 },
    { key: 'T', label: '水温', sym: 'T', unit: '℃', get: s => s.T, digits: 1 },
    { key: 'W', label: '馬がした仕事', sym: 'W', unit: 'MJ', get: s => s.W / 1e6, sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 't', y: 'T', fit: 'lin' } },
  steps: {
    q: '<p>18 世紀の終わりまで、熱は「熱素」という目に見えない物質で、物体から物体へ移るだけだと考えられていました。では、こすると熱くなるのはなぜでしょうか。</p>',
    apparatus: '<p>ミュンヘンの兵器工場の監督だったランフォードは 1798 年、大砲の砲身を、わざと切れない刃でくり抜く実験をしました。砲身を水につけ、刃を馬に回させて、水温の変化を測りました。</p>',
    measure: '<ol><li>再生して、20 分ごとくらいに「いまの値を記録」</li><li>水が沸騰するまで続ける（馬の数や水の量を変えてもよい）</li></ol>',
    analyze: '<p>横軸に時間、縦軸に水温をとったグラフを見ます。水温は、時間とともにどのように上がっているでしょうか。熱はいつか尽きそうでしょうか。</p>',
    conclude: '<p>馬が回し続けるかぎり水温は一定の割合で上がり、ついには沸騰し続けました。熱は、いくらでも取り出せました。</p><p>熱が物質（熱素）なら、いつか尽きるはずです。ランフォードは「熱は運動の一種である」と結論しました。この考えは、半世紀後のジュールの実験（熱の仕事当量）で確かめられます。</p>',
  },
  result: (rows, fit) => fit ? `<p>水温の上がる割合 <b>${fmt(fit.a, 3)}</b> ℃／分</p>` : '',
});

defineHistory({
  id: 'H-30', sim: 'E-13', preset: { mat: 'cu', d: 0.4, T: 20, I: 100, L: 0.5 },
  columns: [
    { key: 'L', label: '導線の長さ', sym: 'L', unit: 'm', get: (s, p) => p.L, digits: 2 },
    { key: 'R', label: '抵抗 V／I', sym: 'R', unit: 'Ω', get: (s, p) => hRO('E-13', s, p, '抵抗 V／I'), sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'L', y: 'R', fit: 'prop' } },
  steps: {
    q: '<p>同じ電池に、長さのちがう導線をつなぐと、流れる電流はどう変わるのでしょうか。</p>',
    apparatus: '<p>オームは 1826〜1827 年、温度差を一定に保った熱電対を安定した電源に使い、長さのちがう導線をつないで、方位磁針の振れで電流を測りました。</p><p>ここでは導線に一定の電流を流し、両端の電圧から抵抗 R ＝ V／I を求めます。</p>',
    measure: '<ol><li>導線の長さを 0.2 m にして「いまの値を記録」</li><li>長さを 0.4 m、0.6 m … と変えて記録</li><li>直径や材料を変えて、同じようにしてもよい</li></ol>',
    analyze: '<p>横軸に長さ、縦軸に抵抗をとったグラフが、原点を通る直線になるかを見ます。</p>',
    conclude: '<p>抵抗は導線の長さに比例しました。直径を変えると、断面積に反比例することもわかります（R ＝ ρL／S）。</p><p>オームは、電流が「電気を押す力（電圧）」に比例し、導線の抵抗に反比例すること（オームの法則）をまとめました。当時はなかなか認められませんでしたが、のちに電気回路の基本法則になります。</p>',
  },
  result: (rows, fit) => fit ? `<p>1 m あたりの抵抗 <b>${fmt(fit.a, 3)}</b> Ω/m</p>` : '',
});

defineHistory({
  id: 'H-31', sim: 'W-07', preset: { f: 20, vs: 20, vo: 0, nav: 16, ans: false },
  columns: [
    { key: 'vs', label: '音源の速さ（近づく向き）', sym: 'v_s', unit: 'm/s', get: (s, p) => p.vs, digits: 0 },
    { key: 'fo', label: '観測者が聞く振動数', sym: 'f′', unit: 'Hz', get: s => s.fo, sig: 4 },
    { key: 'inv', label: '振動数の逆数', sym: '1/f′', unit: 's', calc: r => 1 / r.fo, sig: 4 },
  ],
  graph: { mode: 'table', table: { x: 'vs', y: 'inv', fit: 'lin' } },
  steps: {
    q: '<p>1842 年、ドップラーは「音源が近づくと高く、遠ざかると低く聞こえる」と予言しました。本当でしょうか。どれくらい変わるのでしょうか。</p>',
    apparatus: '<p>オランダのバロットは 1845 年、ユトレヒト近くの鉄道で、走る汽車にトランペット奏者を乗せて同じ音を吹かせ、線路わきの音楽家たちに聞こえた高さを聞き分けてもらいました。</p><p>ここでは、音源の速さを変えて、止まっている観測者が測った振動数を読み取ります（音速 340 m/s、振動数は 20 Hz に縮めています）。</p>',
    measure: '<ol><li>音源の速さを 20 m/s にして「はじめから」。観測者に音が届き、音源が通り過ぎる前に「いまの値を記録」</li><li>速さを 40、60 … m/s と変えて、近づくときの振動数を記録</li><li>マイナス（遠ざかる）でも記録してよい</li></ol>',
    analyze: '<p>f′ ＝ f × V／(V − v<sub>s</sub>) なら、1/f′ は v<sub>s</sub> の 1 次式になります。横軸に音源の速さ、縦軸に 1/f′ をとった直線の切片と傾きから、音速 V を求めましょう。</p>',
    conclude: '<p>近づく音源の音は高く、遠ざかる音源の音は低く聞こえ、その大きさはドップラーの式に合いました。</p><p>バロットの実験では、汽車の速さから予想される「半音ほど」の高さの変化がちゃんと聞き取れました。今では、救急車のサイレンだけでなく、スピードガンや気象レーダー、星の運動の観測にも使われています。</p>',
  },
  result: (rows, fit) => fit && fit.a < 0 ? `<p>求めた音速 V ＝ 切片 ÷（−傾き）＝ <b>${fmt(fit.b / -fit.a, 3)}</b> m/s</p>` : '',
});

defineHistory({
  id: 'H-32', sim: 'W-03', preset: { f: 100, L: 1, mu: 1, M: 0.45, ans: false },
  columns: [
    { key: 'n', label: '腹の数', sym: 'n', get: (s, p) => Math.round(hRO('W-03', s, p, '長さ ÷ 半波長')), digits: 0 },
    { key: 'T', label: '張力 Mg', sym: 'S', unit: 'N', get: (s, p) => p.M * 9.8, sig: 3 },
    { key: 'in2', label: '腹の数の 2 乗の逆数', sym: '1/n^2', calc: r => 1 / (r.n * r.n), sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'in2', y: 'T', fit: 'prop' } },
  steps: {
    q: '<p>振動するおんさに糸をつないで張ると、糸に定常波ができます。おもりの重さ（張力）を変えると、腹の数はどう変わるのでしょうか。</p>',
    apparatus: '<p>メルデは 1859 年、おんさの先に糸をつなぎ、滑車にかけたおもりで張って、糸にできる定常波を観察しました。</p><p>ここでは振動子の振動数を 100 Hz に固定し、おもりの質量を変えて、糸が大きく振動する（共振する）ところを探します。</p>',
    measure: '<ol><li>おもりの質量を少しずつ変え、振幅が最も大きくなる所を探す</li><li>腹の数を確かめて「いまの値を記録」</li><li>腹が 1、2、3、4 … 個のそれぞれで同じようにする</li></ol>',
    analyze: '<p>横軸に 1/n²、縦軸に張力をとったグラフが原点を通る直線なら、張力は腹の数の 2 乗に反比例します。</p>',
    conclude: '<p>腹の数を 2 倍にするには、張力を 1/4 にすればよいことがわかりました。弦を伝わる波の速さは √(張力／線密度) で、共振の条件は L ＝ n × (波長／2) です。</p><p>この関係から、張力 S ＝ 4L²f²ρ ／ n² となり、傾きから振動数や線密度を求めることもできます。</p>',
  },
  result: (rows, fit) => fit ? `<p>傾き <b>${fmt(fit.a, 3)}</b> N → 4L²f²ρ ＝ 4 × 1² × 100² × 0.001 ＝ 40 N と比べてみましょう</p>` : '',
});

defineHistory({
  id: 'H-33', sim: 'E-16', preset: { mat: 'n', I: 20, B: 0.1, dz: 0.5 },
  columns: [
    { key: 'B', label: '磁束密度', sym: 'B', unit: 'T', get: (s, p) => p.B, digits: 2 },
    { key: 'VH', label: 'ホール電圧（上 − 下）', sym: 'V_H', unit: 'mV', get: (s, p) => hRO('E-16', s, p, 'ホール電圧'), sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'B', y: 'VH', fit: 'prop' } },
  steps: {
    q: '<p>電流が流れている板に磁場をかけると、電流を運ぶ粒子はローレンツ力で横に曲げられます。では、板の両側には何が起きるのでしょうか。</p>',
    apparatus: '<p>大学院生だったホールは 1879 年、電流を流した金箔に磁場をかけ、電流と垂直な向きにわずかな電圧が生じることを見つけました。</p><p>ここでは半導体の板に一定の電流を流し、磁束密度を変えて、板の上下の電圧（ホール電圧）を測ります。電圧が落ち着いてから記録してください。</p>',
    measure: '<ol><li>磁束密度を 0.1 T にして、電圧が落ち着いたら「いまの値を記録」</li><li>0.2、0.3 … T と変えて記録</li><li>磁場の向きを逆（マイナス）にしたときや、p 型にしたときも試す</li></ol>',
    analyze: '<p>横軸に磁束密度、縦軸にホール電圧をとったグラフを見ます。p 型にすると、電圧の符号はどうなるでしょうか。</p>',
    conclude: '<p>ホール電圧は磁束密度に比例し、V<sub>H</sub> ＝ IB／(nqd) となりました。電圧の符号から、電流を運ぶ粒子が負（電子）か正（ホール）かがわかります。</p><p>金属では n が大きいので、電圧はとても小さくなります。今では、磁場を測るセンサー（ホール素子）として、スマートフォンや自動車にも使われています。</p>',
  },
  result: (rows, fit) => fit ? `<p>傾き <b>${fmt(fit.a, 3)}</b> mV/T</p>` : '',
});

defineHistory({
  id: 'H-34', sim: 'A-04', preset: { auto: true },
  columns: [
    { key: 'n', label: '出発した準位', sym: 'n', get: s => (s.last && s.last.to === 2 ? s.last.from : NaN), digits: 0 },
    { key: 'lam', label: '可視光の波長', sym: 'λ', unit: 'nm', get: s => (s.last && s.last.to === 2 ? s.last.lam : NaN), sig: 4 },
    { key: 'x', label: '1 ／ n²', calc: r => 1 / (r.n * r.n), sig: 3 },
    { key: 'y', label: '1 ／ λ', unit: 'μm⁻¹', calc: r => 1000 / r.lam, sig: 4 },
  ],
  graph: { mode: 'table', table: { x: 'x', y: 'y', fit: 'lin' } },
  steps: {
    q: '<p>水素を光らせた光をプリズムで分けると、赤・青緑・青・紫のとびとびの線（スペクトル線）が見えます。この 4 本の波長には、どんな規則があるのでしょうか。</p>',
    apparatus: '<p>スイスの高校教師だったバルマーは 1885 年、オングストロームが精密に測った 4 本の線の波長を見比べて、ある式にぴったり合うことを見つけました。</p><p>ここでは放電で水素原子を光らせ、n ＝ 2 の準位へ落ちるときの光（可視光）を記録します。</p>',
    measure: '<ol><li>再生して、「直前に出た光」が可視光（系列が「バルマー系列」）のときに一時停止</li><li>「いまの値を記録」</li><li>656、486、434、410 nm の 4 本がそろうまでくり返す</li></ol>',
    analyze: '<p>横軸に 1/n²、縦軸に 1/λ をとったグラフが直線になるかを見ます。1/λ ＝ R(1/2² − 1/n²) なら、傾きは −R、切片は R/4 です。</p>',
    conclude: '<p>4 本の線の波長は 1/λ ＝ R(1/2² − 1/n²)（n ＝ 3, 4, 5, 6）でぴったり表せました。R はリュードベリ定数（1.097×10⁷ /m）です。</p><p>バルマーは理由を知らずに式を見つけました。28 年後にボーアが、電子のエネルギー準位がとびとびであることから、この式を説明します。</p>',
  },
  result: (rows, fit) => fit ? `<p>傾きから R ＝ <b>${fmt(-fit.a * 1e6, 4)}</b> /m、切片から R ＝ ${fmt(fit.b * 4 * 1e6, 4)} /m</p>` : '',
});

defineHistory({
  id: 'H-35', sim: 'A-05', preset: { N0: 1600, T: 5, theory: false },
  columns: [
    { key: 't', label: '経過時間', sym: 't', unit: 's', get: s => s.t, digits: 1 },
    { key: 'N', label: '残っている原子核', sym: 'N', unit: '個', get: (s, p) => hRO('A-05', s, p, '残っている原子核'), digits: 0 },
    { key: 'lnN', label: 'N の自然対数', sym: 'ln N', calc: r => Math.log(Math.max(1, r.N)), sig: 4 },
  ],
  graph: { mode: 'table', table: { x: 't', y: 'lnN', fit: 'lin' } },
  steps: {
    q: '<p>放射性物質の量は、時間とともにどのように減っていくのでしょうか。</p>',
    apparatus: '<p>ラザフォードとソディは 1902 年、トリウムから出る放射性の気体（トロン）などの放射線の強さを測り続けて、決まった時間がたつと半分になることを見つけました。</p><p>ここでは、1600 個の原子核が、それぞれでたらめな時刻に崩壊するようすを見ます。</p>',
    measure: '<ol><li>再生して、2 秒ごとくらいに「いまの値を記録」</li><li>原子核が 100 個ほどになるまで続ける</li></ol>',
    analyze: '<p>横軸に時間、縦軸に ln N をとったグラフが直線になれば、N は指数関数的に減っています。半減期は ln 2 ÷（−傾き）です。</p>',
    conclude: '<p>原子核の数は、同じ時間がたつごとに同じ割合で減りました（N ＝ N₀(1/2)^(t/T)）。一つ一つの崩壊はでたらめでも、数が多いと規則正しく見えます。</p><p>ラザフォードとソディは、放射性崩壊で原子が別の元素に変わる（元素変換）ことも示しました。</p>',
  },
  result: (rows, fit) => fit && fit.a < 0 ? `<p>半減期 ＝ ln 2 ÷（−傾き）＝ <b>${fmt(Math.log(2) / -fit.a, 3)}</b> s</p>` : '',
});

defineHistory({
  id: 'H-36', sim: H_PERRIN, minRows: 3,
  columns: [
    { key: 't', label: '経過時間', sym: 't', unit: 's', get: s => s.t, digits: 0 },
    { key: 'msd', label: '変位の 2 乗の平均', sym: '⟨x^2⟩', unit: 'μm²', get: (s, p) => hRO('H-perrin', s, p, '横方向'), sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 't', y: 'msd', fit: 'prop' } },
  steps: {
    q: '<p>水に浮かべた小さな粒子を顕微鏡で見ると、絶えずふらふらと動いています（ブラウン運動、1827 年）。これは、見えない水の分子がぶつかっているからでしょうか。分子は本当にあるのでしょうか。</p>',
    apparatus: '<p>1905 年にアインシュタインは、粒子の変位の 2 乗の平均が時間に比例し、その割合から 1 mol の分子の数（アボガドロ定数）がわかると予言しました。</p><p>ペランは 1908 年、大きさをそろえた樹脂の粒を作り、顕微鏡で 30 秒ごとの位置を記録しました。</p>',
    measure: '<ol><li>再生して、60 秒ごとくらいに「いまの値を記録」</li><li>10 分ほど続ける</li><li>粒子の大きさや水温を変えて比べてもよい</li></ol>',
    analyze: '<p>横軸に時間、縦軸に変位の 2 乗の平均をとったグラフが原点を通る直線になるかを見ます。傾きは 2D（D は拡散係数）です。</p>',
    conclude: '<p>変位の 2 乗の平均は時間に比例しました。傾きから求めたアボガドロ定数は約 6×10²³ /mol で、まったく別の方法で求めた値とよく合いました。</p><p>こうして、原子や分子が実在することが、多くの科学者に認められるようになりました。ペランは 1926 年にノーベル物理学賞を受けています。</p>',
  },
  result: (rows, fit, r) => {
    if (!fit) return '';
    const p = r ? r.p : { a: 0.5, Tc: 20 }, D = fit.a / 2 * 1e-12, NA = 8.314 * (p.Tc + 273.15) / (6 * Math.PI * perEta(p.Tc) * p.a * 1e-6 * D);
    return `<p>拡散係数 D ＝ 傾き ÷ 2 ＝ <b>${fmt(D, 3)}</b> m²/s</p><p>アボガドロ定数 N<sub>A</sub> ＝ RT ／（6πηaD）＝ <b>${fmt(NA, 3)}</b> /mol</p>`;
  },
});

