/* ================= 実験史：当時の装置を再現した場面 ================= */
/* 仮想の画面（VW×VH）に描いて、ステージに収まるよう拡大・縮小する。L は横長用、P は縦長用（省略可） */
function hvBegin(g, st, L, P) {
  /* はじめて描くとき、ステージの高さを図の縦横比に合わせる（スマホ幅では縦長の配置 P を使う） */
  if (!st._hv) {
    st._hv = true;
    st.aspect = w => (w < 560 && P) ? clamp(w * P.VH / P.VW, 260, 680) : clamp(w * L.VH / L.VW, w < 560 ? 230 : 320, hvMaxH());
    st.resize();
  }
  const W = st.w, H = st.h;
  const V = (W < 560 && P) ? P : L;
  const k = Math.min(W / V.VW, H / V.VH) * 0.97, y0 = V.y0 || 0;
  const ox = (W - V.VW * k) / 2, oy = (H - V.VH * k) / 2;
  g.save(); g.translate(ox, oy - y0 * k); g.scale(k, k);
  return { V, k, ox, oy, por: !!P && V === P, SX: x => ox + x * k, SY: y => oy + (y - y0) * k, fs: clamp(k * 18, 10.5, 13), end: () => g.restore() };
}
/* PC では画面の高さの 6 割ほどまで（下の操作ボタンも同時に見えるように） */
function hvMaxH() { return clamp((window.innerHeight || 800) * 0.6, 340, 540); }
/* hv を使わない図のための縦横比（幅に対する高さの比。narrow はスマホ幅） */
const hvAspect = (wide, narrow = wide, lo = 240) => w => w < 560 ? clamp(w * narrow, lo, 680) : clamp(w * wide, 320, hvMaxH());
/* 木の机（上面の y、左右の x） */
function hvTable(g, x0, x1, y, o = {}) {
  const dk = Theme.dark, wood = o.col || (dk ? '#6e4f33' : '#b88a57');
  kMetal(g, x0, y, x1 - x0, o.th || 14, wood, { r: 2 });
  if (o.legs !== false) for (const x of [x0 + 18, x1 - 30]) kMetal(g, x, y + (o.th || 14), 12, o.legH || 60, mixHex(wood, '#000000', 0.2), { vert: true, r: 1 });
}
/* 炎（ろうそく・アルコールランプの火）。x, y は炎の根もと */
function hvFlame(g, x, y, sc, t) {
  const f = 1 + Math.sin(t * 11) * 0.07 + Math.sin(t * 17) * 0.04;
  g.save(); g.translate(x, y);
  kGlow(g, 0, -12 * sc, 22 * sc, '#ffb347', 0.5);
  let gr = g.createLinearGradient(0, -34 * sc * f, 0, 0); gr.addColorStop(0, 'rgba(255,200,80,0)'); gr.addColorStop(0.45, 'rgba(255,170,50,0.95)'); gr.addColorStop(1, 'rgba(255,110,30,1)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(-7 * sc, 0); g.quadraticCurveTo(-9 * sc, -16 * sc, 0, -34 * sc * f); g.quadraticCurveTo(9 * sc, -16 * sc, 7 * sc, 0); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,240,200,0.9)'; g.beginPath(); g.ellipse(0, -7 * sc, 3 * sc, 7 * sc, 0, 0, TAU); g.fill();
  g.restore();
}
/* 湯気 */
function hvSteam(g, x0, x1, y, t, n = 5, a = 0.35) {
  for (let k = 0; k < n; k++) {
    const ph = (t * 0.45 + k * 0.37) % 1, x = x0 + (x1 - x0) * ((k + 0.5) / n) + Math.sin(t * 1.3 + k) * 6;
    g.save(); g.fillStyle = `rgba(210,214,220,${a * (1 - ph)})`; g.beginPath(); g.arc(x, y - ph * 60, 5 + ph * 12, 0, TAU); g.fill(); g.restore();
  }
}
/* 円筒形の容器（上から少し見下ろした形）。part：'back' は口と中身の面、'front' は胴（中に入れた物を口から下で隠す） */
function hvVessel(g, x, y, w, h, o = {}) {
  const ry = w * 0.12, col = o.col || (Theme.dark ? '#8a929a' : '#9aa3ab'), part = o.part || 'all';
  if (part !== 'front') {
    g.save(); g.fillStyle = mixHex(col, '#000000', 0.45); g.beginPath(); g.ellipse(x + w / 2, y, w / 2, ry, 0, 0, TAU); g.fill(); g.restore();
    if (o.fill) { g.save(); g.fillStyle = o.fill; g.beginPath(); g.ellipse(x + w / 2, y + (o.lvlY ?? ry * 0.8), w / 2 - 3, ry * 0.8, 0, 0, TAU); g.fill(); g.restore(); }
  }
  if (part !== 'back') {
    const gr = g.createLinearGradient(x, 0, x + w, 0);
    gr.addColorStop(0, mixHex(col, '#000000', 0.3)); gr.addColorStop(0.35, mixHex(col, '#ffffff', 0.35)); gr.addColorStop(1, mixHex(col, '#000000', 0.4));
    g.save(); g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h); g.ellipse(x + w / 2, y + h, w / 2, ry, 0, Math.PI, 0, true); g.lineTo(x + w, y); g.ellipse(x + w / 2, y, w / 2, ry, 0, 0, Math.PI, false); g.closePath(); g.fill(); g.restore();
    g.save(); g.strokeStyle = mixHex(col, '#000000', 0.45); g.lineWidth = 1.4; g.beginPath(); g.ellipse(x + w / 2, y, w / 2, ry, 0, 0, TAU); g.stroke(); g.restore();
  }
  return { ry };
}


/* ---------- H-31 バロットの実験（1845）：汽車に乗ったホルン奏者と、線路わきの音楽家 ---------- */
/* 1840 年代の機関車（右向き、車輪の下が y）。sc は全長が約 100×sc px */
function hvLoco(g, x, y, sc, t, smoke = true) {
  const dk = Theme.dark, body = dk ? '#2f5a3a' : '#2f6b45', brass = '#c9a24a', blk = '#22262a';
  g.save(); g.translate(x, y); g.scale(sc, sc);
  /* 台わく */
  D.rect(g, -50, -22, 100, 6, blk);
  /* ボイラー（横に寝た筒）と火室 */
  const bg = g.createLinearGradient(0, -52, 0, -24); bg.addColorStop(0, mixHex(body, '#ffffff', 0.25)); bg.addColorStop(1, mixHex(body, '#000000', 0.3));
  g.fillStyle = bg; rrPath(g, -18, -50, 62, 26, 12); g.fill();
  for (const bx of [-4, 14, 32]) D.rect(g, bx, -50, 3, 26, brass);
  /* 運転台（屋根なし）と火室 */
  g.fillStyle = mixHex(body, '#000000', 0.15); rrPath(g, -46, -58, 28, 36, 3); g.fill();
  D.rect(g, -48, -60, 32, 4, blk);
  /* 煙突（上が広がる）と蒸気だめ */
  g.fillStyle = blk; g.beginPath(); g.moveTo(34, -50); g.lineTo(31, -76); g.lineTo(26, -84); g.lineTo(46, -84); g.lineTo(41, -76); g.lineTo(38, -50); g.closePath(); g.fill();
  kBall(g, 6, -54, 7, brass);
  /* 車輪：大きな動輪 1 つと小さな車輪 2 つ */
  const ang = t * 6;
  const wheel = (wx, r) => { D.circle(g, wx, -r, r, dk ? '#3a3f45' : '#4a5057', blk, 2); for (let k = 0; k < 6; k++) { const a = ang + k * Math.PI / 3; D.line(g, wx, -r, wx + Math.cos(a) * r * 0.9, -r + Math.sin(a) * r * 0.9, blk, 1.4); } D.circle(g, wx, -r, 2.5, brass); };
  wheel(-30, 10); wheel(4, 16); wheel(36, 10);
  D.line(g, 4 + Math.cos(ang) * 9, -16 + Math.sin(ang) * 9, 36 + Math.cos(ang) * 6, -10 + Math.sin(ang) * 6, '#8a9097', 2);
  g.restore();
  if (smoke) for (let k = 0; k < 5; k++) { const ph = (t * 0.7 + k * 0.2) % 1; g.save(); g.fillStyle = `rgba(150,150,150,${0.45 * (1 - ph)})`; g.beginPath(); g.arc(x + 36 * sc - ph * 60 * sc, y - 88 * sc - ph * 30 * sc, (5 + ph * 14) * sc, 0, TAU); g.fill(); g.restore(); }
}
/* 屋根のない貨車にホルン奏者 2 人（右向き）。x は貨車の中心 */
function hvHornCar(g, x, y, sc, t) {
  const dk = Theme.dark, wood = dk ? '#7a5636' : '#9a6b3c', blk = '#22262a';
  g.save(); g.translate(x, y); g.scale(sc, sc);
  D.rect(g, -34, -22, 68, 5, blk);
  g.fillStyle = wood; rrPath(g, -34, -40, 68, 18, 2); g.fill();
  for (const bx of [-17, 0, 17]) D.line(g, bx, -40, bx, -22, mixHex(wood, '#000000', 0.3), 1);
  for (const wx of [-20, 20]) { D.circle(g, wx, -9, 9, dk ? '#3a3f45' : '#4a5057', blk, 2); D.circle(g, wx, -9, 2, '#c9a24a'); }
  /* 奏者：上半身とホルン */
  for (const [px, col] of [[-12, '#3d5a8a'], [12, '#7a3d3d']]) {
    g.fillStyle = col; rrPath(g, px - 6, -64, 12, 24, 4); g.fill();
    kBall(g, px, -70, 5.5, '#f0c9a0');
    D.rect(g, px - 6, -78, 12, 4, blk); D.rect(g, px - 4, -84, 8, 7, blk);   // 帽子
    g.save(); g.strokeStyle = '#d6b04a'; g.lineWidth = 2.2; g.beginPath(); g.arc(px + 7, -58, 6, 0, TAU); g.stroke();
    g.fillStyle = '#e2bf5a'; g.beginPath(); g.moveTo(px + 12, -60); g.lineTo(px + 22, -66); g.lineTo(px + 22, -50); g.closePath(); g.fill(); g.restore();
  }
  g.restore();
}
const H_BALLOT = defineSim(Object.assign({}, SIMS['W-07'], {
  id: 'H-ballot', title: 'バロットの汽車とホルン',
  draw(g, s, p, st) {
    { const hw = 500 * st.h / st.w; st.fit(-250, 250, -0.3 * hw, 0.7 * hw, { l: 0, r: 0, t: 0, b: 0 }); }
    st.paper({ world: false });
    const dk = Theme.dark, gy = st.Y(0), W = st.w;
    /* 地面・土手・線路 */
    D.rect(g, 0, gy, W, st.h - gy, dk ? 'rgba(120,140,100,0.18)' : 'rgba(150,170,120,0.22)');
    D.rect(g, 0, gy - 3, W, 3, dk ? '#6e5a44' : '#8a7354');
    for (let x = ((st.X(-250) % 14) + 14) % 14; x < W; x += 14) D.rect(g, x, gy - 1, 8, 4, dk ? '#4a3a2a' : '#6b4a2a');
    D.line(g, 0, gy - 4, W, gy - 4, '#7d868e', 2);
    /* 波面（地面より上の半円） */
    g.save(); g.lineWidth = 1.5; g.beginPath(); g.rect(0, 0, W, gy - 4); g.clip();
    for (const fr of s.fronts) { const R = s.V * (s.t - fr.t); if (R <= 0) continue; g.strokeStyle = rgba(dk ? '#7fb2ff' : '#2f5fb8', clamp(0.75 - R / 420, 0.1, 0.75)); g.beginPath(); g.arc(st.X(fr.x), gy - st.L(4), st.L(R), Math.PI, TAU); g.stroke(); }
    g.restore();
    /* 汽車（大きさは誇張）：機関車が前、ホルン奏者の貨車が後ろ */
    const sc = clamp(W / 640, 0.6, 1.3), dir = p.vs >= 0 ? 1 : -1, sx = st.X(s.xs), tw = s.t * 10;
    g.save(); g.translate(sx, 0); g.scale(dir, 1);
    hvHornCar(g, 0, gy - 4, sc, tw);
    D.rect(g, 34 * sc, gy - 4 - 20 * sc, 18 * sc, 3 * sc, '#22262a');
    hvLoco(g, 102 * sc, gy - 4, sc, tw * (Math.abs(p.vs) > 0 ? 1 : 0), Math.abs(p.vs) > 0);
    g.restore();
    /* 線路わきの音楽家たち（観測者） */
    const ox = st.X(s.xo);
    for (const [dx, col] of [[-16, '#2e9e4f'], [0, '#3d5a8a'], [16, '#8a5a2e']]) kPerson(g, ox + dx * sc * 1.4, gy + 30 * sc, 46 * sc, col);
    if (p.vs) D.arrow(g, sx, gy - 100 * sc, sx + p.vs * 0.9 * sc, gy - 100 * sc, C('q-vel'));
    kLabel(g, 'ホルン奏者を乗せた汽車', sx, gy - 112 * sc, { size: 11.5, weight: 700, align: 'center' });
    kLabel(g, '線路わきの音楽家', ox, gy + 46 * sc, { size: 11.5, weight: 700, align: 'center' });
    if (Number.isFinite(s.fo)) nvChip(g, 14, 22, `聞こえる音 ${fmt(s.fo, 4)} Hz（吹いている音 ${p.f} Hz）`, '#2f6fd8', { size: 12 });
    D.text(g, '汽車と人の大きさは誇張。速さは 10 分の 1 で再生', W - 10, st.h - 8, { size: 10.5, align: 'right', color: C('ink-2') });
  },
}));
(() => {
  const old = HISTORY_MODS['H-31'];
  if (old) defineHistory(Object.assign({}, old, {
    sim: H_BALLOT,
    steps: Object.assign({}, old.steps, {
      apparatus: '<p>オランダのバロットは 1845 年、ユトレヒトとマールセンの間の鉄道で実験しました。機関車に引かせた屋根のない貨車にホルン奏者を乗せ、同じ高さの音を吹き続けてもらいます。線路わきには、音の高さを聞き分けられる音楽家たちが立ち、聞こえた音の高さを書き留めました。</p><p>ここでは、汽車の速さを変えて、止まっている音楽家に聞こえる振動数を測ります（見やすいように、振動数は低く、再生は 10 分の 1 の速さにしてあります）。</p>',
    }),
  }));
})();


/* ---------- H-34 バルマーの式（1885）：オングストロームの回折格子による水素の 4 本の線 ---------- */
const BAL_LINES = [   // オングストロームの測定値〔nm〕（1868 年、バルマーが使った値）
  { n: 3, lam: 656.210, name: 'Hα（赤）', col: '#ff3b30' },
  { n: 4, lam: 486.074, name: 'Hβ（青緑）', col: '#2fd3e8' },
  { n: 5, lam: 434.01, name: 'Hγ（青）', col: '#4a5bff' },
  { n: 6, lam: 410.12, name: 'Hδ（紫）', col: '#8a3cff' },
];
const BAL_D = 1e6 / 600;   // 回折格子の間隔〔nm〕（1 mm に 600 本）
const balTh = lam => Math.asin(lam / BAL_D) / DEG;
const H_BALMER = defineSim({
  id: 'H-balmer', title: 'オングストロームの分光計', timeUnit: 's', dt: 1 / 60, speeds: [1], clockDigits: 0, tools: [],
  params: [
    { key: 'k', label: '望遠鏡を合わせる線', type: 'seg', value: 0, options: BAL_LINES.map((L, i) => ({ label: L.name, value: i })) },
  ],
  init(p) { return { th: balTh(BAL_LINES[+p.k || 0].lam) - 2 }; },
  update(s, p, dt) { const tgt = balTh(BAL_LINES[+p.k].lam); s.th += (tgt - s.th) * (1 - Math.exp(-dt * 2.2)); },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const dk = Theme.dark, t = s.t;
    const hv = hvBegin(g, st, { VW: 780, VH: 330, y0: 110 }, { VW: 600, VH: 530, y0: 50 });
    const por = hv.por;
    /* --- 水素を入れた放電管（ガイスラー管）と誘導コイル --- */
    const tx = por ? 30 : 50, tyy = por ? 120 : 150;
    kBox(g, tx - 10, tyy + 150, 120, 30, dk ? '#5a412b' : '#8a623c', { r: 3 });
    g.save(); g.strokeStyle = '#c8783a'; g.lineWidth = 9; for (let k = 0; k < 9; k++) { g.beginPath(); g.ellipse(tx + 14 + k * 10, tyy + 128, 4, 20, 0, 0, TAU); g.stroke(); } g.restore();
    const gx0 = tx + 40, gyT = tyy - 20, gyB = tyy + 90;
    kGlow(g, gx0, (gyT + gyB) / 2, 34, '#d65aa8', 0.55 + 0.1 * Math.sin(t * 30));
    g.save(); g.lineCap = 'round'; g.strokeStyle = 'rgba(255,140,210,0.9)'; g.lineWidth = 5; g.beginPath(); g.moveTo(gx0, gyT + 16); g.lineTo(gx0, gyB - 16); g.stroke(); g.restore();
    kGlass(g, gx0 - 14, gyT, 28, 22, 10); kGlass(g, gx0 - 14, gyB - 22, 28, 22, 10); kGlass(g, gx0 - 4, gyT + 18, 8, gyB - gyT - 36, 4);
    kWire(g, [[gx0, gyT - 2], [gx0, gyT - 14], [tx + 100, gyT - 14], [tx + 100, tyy + 108]], '#c8783a', 1.6);
    kWire(g, [[gx0, gyB + 2], [gx0, tyy + 108]], '#c8783a', 1.6);
    /* --- 分光計：コリメーター → 回折格子（中心の台） → 回る望遠鏡 --- */
    const cx = por ? 400 : 360, cy = por ? 200 : 250, R = 120;
    g.save(); g.fillStyle = dk ? '#3b3528' : '#e9e2cf'; g.strokeStyle = '#8a7340'; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, cy, R, R * 0.42, 0, 0, TAU); g.fill(); g.stroke(); g.restore();
    for (let d = 0; d < 360; d += 5) { const a = d * DEG; if (Math.sin(a) < -0.5) continue; const r0 = d % 30 ? 0.94 : 0.88; D.line(g, cx + Math.cos(a) * R * r0, cy + Math.sin(a) * R * 0.42 * r0, cx + Math.cos(a) * R, cy + Math.sin(a) * R * 0.42, '#6b5a30', 1); }
    kMetal(g, cx - 10, cy, 20, 70, '#7d868e', { vert: true, r: 2 });
    /* コリメーター（左から光を入れる） */
    const colL = 130;
    g.save(); g.translate(cx, cy - 8); g.rotate(Math.PI);
    kMetal(g, 18, -9, colL, 18, '#8a7a55', { r: 4 }); kMetal(g, colL + 10, -12, 10, 24, '#5b636b', { r: 2 });
    g.restore();
    g.save(); g.strokeStyle = 'rgba(255,150,210,0.5)'; g.lineWidth = 3; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(gx0 + 18, (gyT + gyB) / 2); g.lineTo(cx - colL - 26, cy - 8); g.stroke(); g.restore();
    /* 回折格子 */
    kMetal(g, cx - 3, cy - 30, 6, 30, '#c8d4dc', { vert: true, r: 1 });
    /* 望遠鏡：まっすぐ（0°）から θ だけ回す。だ円の上の向き */
    const a = -s.th * DEG, tl = 140, ex = Math.cos(a), ey = Math.sin(a) * 0.42;
    const tx2 = cx + ex * tl, ty2 = cy - 8 + ey * tl;
    g.save(); g.lineCap = 'round'; g.strokeStyle = '#8a7a55'; g.lineWidth = 18; g.beginPath(); g.moveTo(cx + ex * 22, cy - 8 + ey * 22); g.lineTo(tx2, ty2); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx + ex * 26, cy - 14 + ey * 26); g.lineTo(tx2, ty2 - 6); g.stroke(); g.restore();
    D.circle(g, tx2, ty2, 10, '#5b636b', '#33383d', 1.5);
    /* 回折した 4 本の光の向き（淡く） */
    for (const L of BAL_LINES) { const b = -balTh(L.lam) * DEG; D.line(g, cx, cy - 8, cx + Math.cos(b) * (R + 30), cy - 8 + Math.sin(b) * 0.42 * (R + 30), rgba(L.col, 0.45), 1.6); }
    D.line(g, cx, cy - 8, cx + R + 30, cy - 8, rgba('#ffd0ea', 0.5), 1.4);
    /* --- 望遠鏡の視野：十字線と線スペクトル --- */
    const vx = por ? 300 : 640, vy = por ? 440 : 210, vr = por ? 84 : 104;
    g.save(); g.beginPath(); g.arc(vx, vy, vr, 0, TAU); g.fillStyle = '#07080c'; g.fill(); g.clip();
    const pxDeg = vr / 1.6;
    for (const L of BAL_LINES) {
      const x = vx + (balTh(L.lam) - s.th) * pxDeg;
      if (x < vx - vr - 10 || x > vx + vr + 10) continue;
      const gr = g.createLinearGradient(x - 6, 0, x + 6, 0); gr.addColorStop(0, rgba(L.col, 0)); gr.addColorStop(0.5, rgba(L.col, 1)); gr.addColorStop(1, rgba(L.col, 0));
      g.fillStyle = gr; g.fillRect(x - 6, vy - vr, 12, vr * 2);
      D.rect(g, x - 1, vy - vr, 2, vr * 2, mixHex(L.col, '#ffffff', 0.5));
    }
    D.line(g, vx - vr, vy, vx + vr, vy, 'rgba(255,255,255,0.35)', 1); D.line(g, vx, vy - vr, vx, vy + vr, 'rgba(255,255,255,0.6)', 1);
    g.restore();
    D.circle(g, vx, vy, vr, null, dk ? '#9aa3ab' : '#33383d', 4);
    hv.end();
    const fs = hv.fs, SX = hv.SX, SY = hv.SY, L = BAL_LINES[+p.k];
    kLabel(g, '水素の放電管', SX(gx0), SY(gyT) - 10, { size: fs, weight: 700, align: 'center' });
    kLabel(g, '誘導コイル', SX(tx + 55), SY(tyy + 180) + fs + 4, { size: fs, align: 'center' });
    kLabel(g, '回折格子の分光計', SX(cx), SY(cy + 70) + fs + 6, { size: fs, weight: 700, align: 'center' });
    kLabel(g, '望遠鏡の視野', SX(vx), SY(vy - vr) - 10, { size: fs, weight: 700, align: 'center' });
    kLabel(g, `望遠鏡の角度 θ ＝ ${fmtFix(s.th, 2)}°`, SX(vx), SY(vy + vr) + fs + 10, { size: fs + 1, weight: 800, align: 'center', color: L.col });
    kLabel(g, `格子の間隔 d ＝ 1/600 mm`, SX(vx), SY(vy + vr) + 2 * fs + 20, { size: fs, align: 'center' });
  },
  readouts(s, p) {
    return [
      { label: '望遠鏡の角度', sym: 'θ', v: s.th, unit: '°', digits: 3 },
      { label: '波長 d sin θ', sym: 'λ', v: BAL_D * Math.sin(s.th * DEG), unit: 'nm', sig: 5 },
    ];
  },
  readNote: '回折格子の間隔 d ＝ 1/600 mm。1 次の明線の向き θ から、波長は λ ＝ d sin θ。数値はオングストロームが 1868 年に発表した水素の線の波長です。',
  series: [{ key: 'th', label: '望遠鏡の角度', sym: 'θ', unit: '°', get: s => s.th }],
});
(() => {
  const old = HISTORY_MODS['H-34'];
  if (old) defineHistory(Object.assign({}, old, {
    sim: H_BALMER, preset: null, minRows: 4,
    columns: [
      { key: 'n', label: 'バルマーの整数', sym: 'n', get: (s, p) => BAL_LINES[+p.k].n, digits: 0 },
      { key: 'th', label: '望遠鏡の角度', sym: 'θ', unit: '°', get: s => s.th, digits: 3 },
      { key: 'lam', label: '波長 d sin θ', sym: 'λ', unit: 'nm', calc: r => BAL_D * Math.sin(r.th * DEG), sig: 5 },
      { key: 'x', label: '1 ／ n²', calc: r => 1 / (r.n * r.n), sig: 3 },
      { key: 'y', label: '1 ／ λ', unit: 'μm⁻¹', calc: r => 1000 / (BAL_D * Math.sin(r.th * DEG)), sig: 4 },
    ],
    steps: Object.assign({}, old.steps, {
      q: '<p>水素を放電で光らせ、その光を分けると、赤・青緑・青・紫のとびとびの線（スペクトル線）が見えます。この 4 本の波長には、どんな規則があるのでしょうか。</p>',
      apparatus: '<p>スウェーデンのオングストロームは 1868 年、水素を入れたガラスの放電管を誘導コイルで光らせ、細い溝をたくさん刻んだ回折格子を使った分光計で、4 本の線の向きを精密に測りました。回折格子の間隔を d とすると、1 次の明線の向き θ から λ ＝ d sin θ で波長がわかります。</p><p>スイスの高校教師だったバルマーは 1885 年、この 4 つの波長を見比べて、ある式にぴったり合うことを見つけました。</p>',
      measure: '<ol><li>赤の線に望遠鏡を合わせ、十字線に線が重なったら「いまの値を記録」</li><li>青緑・青・紫の線も同じように記録</li></ol>',
    }),
    result: (rows, fit) => fit ? `<p>傾きから R ＝ <b>${fmt(-fit.a * 1e6, 4)}</b> /m、切片から R ＝ ${fmt(fit.b * 4 * 1e6, 4)} /m</p><p class="note">バルマーの式 λ ＝ 364.56 nm × n²／(n² − 4) と同じ内容です。</p>` : '',
  }));
})();


/* ---------- H-27 ブラックの潜熱（1761〜1762）：氷と熱い湯を混ぜる ---------- */
const BLK = { c: 4.186, L: 334 };   // 水の比熱〔J/(g·K)〕、氷の融解熱〔J/g〕
const fOf = T => T * 9 / 5 + 32;
const H_BLACK = defineSim({
  id: 'H-black', title: 'ブラックの氷と湯', timeUnit: 's', dt: 1 / 30, speeds: [1, 2, 4, 8], clockDigits: 0, tools: [],
  params: [
    { key: 'mw', label: '湯の質量', sym: 'm', unit: 'g', min: 50, max: 300, step: 10, value: 100, reset: true },
    { key: 'Th', label: '湯の温度', sym: 't', unit: '℃', min: 40, max: 95, step: 0.1, value: 77.8, reset: true },
    { key: 'mi', label: '氷の質量（0 ℃）', sym: 'M', unit: 'g', min: 20, max: 200, step: 10, value: 100, reset: true },
  ],
  actions: [{ label: '氷を湯に入れる', primary: true, play: true, run: (s, p, r) => { r.reset(); r.s.in = true; } }],
  init(p) { return { in: false, T: p.Th, ice: p.mi, water: p.mw, drop: 0 }; },
  update(s, p, dt) {
    if (!s.in) return;
    s.drop = Math.min(1, s.drop + dt * 1.5);
    if (s.drop < 1) return;
    /* 氷の表面から熱が入ってとける。水温 T、氷は 0 ℃ */
    if (s.ice > 0 && s.T > 0) {
      const P = 700 * Math.sqrt(s.T) * Math.pow(Math.max(s.ice, 2) / 100, 1 / 3);   // かき混ぜながら   // 1 秒あたりに氷へ移る熱〔J〕
      let dm = Math.min(s.ice, P * dt / BLK.L);
      const dQ = dm * BLK.L;
      /* とけた水（0 ℃）が混ざり、熱を出した分だけ水温が下がる */
      s.T = (s.water * s.T - dQ / BLK.c) / (s.water + dm); s.water += dm; s.ice -= dm;
      if (s.T < 0) s.T = 0;
      if (s.ice < 0.01) s.ice = 0;
    }
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const dk = Theme.dark, t = s.t;
    const hv = hvBegin(g, st, { VW: 640, VH: 470, y0: 20 });
    const ty = 420;
    hvTable(g, 20, 620, ty, { legH: 40 });
    /* ガラスの容器 */
    const vx = 170, vw = 170, vh = 180, vy = ty - vh;
    const lv = clamp((s.water + s.ice * 1.09) / 360, 0.1, 0.9), wy = vy + vh * (1 - lv);
    kGlass(g, vx, vy, vw, vh, 12, { fill: dk ? 'rgba(160,200,230,0.08)' : 'rgba(225,240,250,0.45)' });
    const hot = clamp((s.T - 20) / 70, 0, 1);
    g.save(); rrPath(g, vx + 4, wy, vw - 8, vy + vh - wy - 4, 8); g.fillStyle = rgba(mixHex(C('water'), '#e8a06a', hot * 0.25), 0.8); g.fill(); g.restore();
    D.line(g, vx + 6, wy, vx + vw - 6, wy, 'rgba(255,255,255,0.7)', 1.5);
    if (s.T > 45) hvSteam(g, vx + 20, vx + vw - 20, vy - 4, t, 4, 0.3 * hot);
    /* 氷のかたまり：はじめは上にあり、入れると水に浮いてとけていく */
    if (s.ice > 0) {
      const side = 70 * Math.cbrt(s.ice / 100), x = vx + vw * 0.42;
      const yAbove = vy - side - 30, yIn = wy - side * 0.1 + Math.sin(t * 1.4) * 1.5;
      const y = s.in ? yAbove + (yIn - yAbove) * (s.drop * s.drop) : yAbove;
      drawIce(g, x, y + side / 2, side, 0.08);
      if (!s.in) { D.line(g, x, y - 26, x, y, C('ink-3'), 1); kMetal(g, x - 30, y - 30, 60, 6, '#8a6a48', { r: 2 }); }
    }
    /* 温度計（ファーレンハイト目盛り） */
    const tx = vx + vw - 34, t0 = vy - 110, t1 = vy + vh - 26, Y = F => t1 - (t1 - t0 - 20) * clamp((F - 20) / 200, 0, 1.02);
    kGlass(g, tx - 6, t0, 12, t1 - t0 + 6, 6);
    const F = fOf(s.T);
    g.save(); rrPath(g, tx - 2.5, Y(F), 5, t1 - Y(F) + 4, 2.5); g.fillStyle = '#9aa3ab'; g.fill(); g.restore();   // 水銀
    kBall(g, tx, t1 + 6, 8, '#9aa3ab');
    for (let f = 20; f <= 220; f += 10) { const y = Y(f); if (y > wy - 4) continue; D.line(g, tx + 7, y, tx + (f % 50 ? 12 : 17), y, C('ink-2'), 1); if (f % 50 === 0) D.text(g, String(f), tx + 20, y + 4, { size: 11, color: C('ink-2') }); }
    kGlassShine(g, vx, vy, vw, vh, 12);
    /* 横に、熱した湯のやかんと、はかり（質量は同じにそろえる） */
    /* 湯をわかした銅のやかん（質量をはかってから注ぐ） */
    const kx = 505, kb = ty, kr = 52;
    g.save(); const kg = g.createLinearGradient(kx - kr, 0, kx + kr, 0); kg.addColorStop(0, '#7a4a28'); kg.addColorStop(0.35, '#d89a5a'); kg.addColorStop(1, '#6e3e1e');
    g.fillStyle = kg; g.beginPath(); g.moveTo(kx - kr, kb); g.bezierCurveTo(kx - kr - 4, kb - 50, kx - 26, kb - 78, kx, kb - 78); g.bezierCurveTo(kx + 26, kb - 78, kx + kr + 4, kb - 50, kx + kr, kb); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(kx - kr + 8, kb - 34); g.quadraticCurveTo(kx - kr - 30, kb - 44, kx - kr - 44, kb - 76); g.lineTo(kx - kr - 36, kb - 80); g.quadraticCurveTo(kx - kr - 20, kb - 58, kx - kr + 12, kb - 52); g.closePath(); g.fill(); g.restore();
    g.save(); g.strokeStyle = '#3a2a1a'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.arc(kx, kb - 76, 36, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); g.restore();
    kMetal(g, kx - 16, kb - 84, 32, 7, '#a06a3a', { r: 3 }); D.circle(g, kx, kb - 88, 4, '#3a2a1a');
    if (s.T > 50 || !s.in) hvSteam(g, kx - kr - 50, kx - kr - 30, kb - 84, t, 2, 0.35);
    hv.end();
    const fs = hv.fs, SX = hv.SX, SY = hv.SY;
    kLabel(g, `${fmtFix(F, 1)} °F（${fmtFix(s.T, 1)} ℃）`, SX(tx + 30), SY(t0) + 6, { size: fs + 1.5, weight: 800, color: C('q-heat') });
    kLabel(g, s.in ? (s.ice > 0 ? `残りの氷 ${fmtFix(s.ice, 1)} g` : '氷はすべてとけた') : `氷 ${p.mi} g（32 °F ＝ 0 ℃）`, s.in ? SX(vx) : SX(vx - 16), s.in ? SY(vy) - 12 : SY(vy) - 12 - 60 * hv.k, { size: fs, weight: 700, align: s.in ? 'left' : 'right' });
    kLabel(g, `湯 ${p.mw} g`, SX(vx + 14), SY(ty) - 12, { size: fs });
  },
  readouts(s, p) {
    return [
      { label: '水温', sym: 't', v: s.T, unit: '℃', digits: 1 },
      { label: '水温（ファーレンハイト）', v: fOf(s.T), unit: '°F', digits: 1 },
      { label: '残りの氷', v: s.ice, unit: 'g', digits: 1 },
    ];
  },
  readNote: '容器や空気との熱のやりとりは無視しています。ブラックは温度をファーレンハイト目盛り（氷がとける温度 32 °F、水が沸騰する温度 212 °F）で測りました。',
  series: [{ key: 'T', label: '水温', sym: 't', unit: '℃', get: s => s.T }],
});
(() => {
  const old = HISTORY_MODS['H-27'];
  if (old) defineHistory(Object.assign({}, old, {
    sim: H_BLACK, preset: null, minRows: 1,
    columns: [
      { key: 'Th', label: '湯の温度', unit: '℃', get: (s, p) => p.Th, digits: 1 },
      { key: 'mw', label: '湯', unit: 'g', get: (s, p) => p.mw, digits: 0 },
      { key: 'mi', label: '入れた氷', unit: 'g', get: (s, p) => p.mi, digits: 0 },
      { key: 'T', label: '混ぜたあとの温度', unit: '℃', get: s => s.T, digits: 1 },
      { key: 'ice', label: '残った氷', unit: 'g', get: s => s.ice, digits: 1 },
    ],
    graph: { mode: 'table', table: { x: 'Th', y: 'T', fit: 'none' } },
    steps: {
      q: '<p>同じ質量の 0 ℃ の水と熱い湯を混ぜると、温度はちょうど中間になります。では、0 ℃ の水のかわりに 0 ℃ の氷を入れると、どうなるでしょうか。</p>',
      apparatus: '<p>スコットランドのブラックは 1761〜1762 年、氷を熱い湯に入れて混ぜる実験をくり返しました。温度計はファーレンハイト目盛りで、氷がとける温度は 32 °F です。</p><p>同じ質量（100 g）の氷と 172 °F（77.8 ℃）の湯を用意して、氷を湯に入れます。</p>',
      measure: '<ol><li>「氷を湯に入れる」。氷がとけきって温度が落ち着いたら「いまの値を記録」</li><li>湯の温度や質量を変えて、同じようにしてもよい</li></ol>',
      analyze: '<p>0 ℃ の水 100 g を入れたなら、温度は (77.8 ＋ 0)／2 ＝ 38.9 ℃ になるはずです。氷を入れると何 ℃ になったでしょうか。湯が失った熱は、どこへ行ったのでしょうか。</p>',
      conclude: '<p>172 °F の湯に同じ質量の氷を入れると、氷はほとんどとけましたが、温度は 32 °F（0 ℃）のままでした。湯は 140 °F 分の熱を失ったのに、とけた水の温度は少しも上がっていません。熱は温度を上げるのではなく、氷を水に変えるのに使われたのです。</p><p>ブラックはこれを「潜熱（かくれた熱）」とよび、温度と熱量が別のものだと考えました。140 °F ＝ 77.8 K 分の熱は、今の言い方で 1 g あたり 4.19 × 77.8 ≈ 326 J（融解熱、今の値は 334 J/g）です。</p>',
    },
    result: rows => {
      const r = rows[rows.length - 1]; if (!r) return '';
      const melted = r.mi - r.ice; if (melted < 1) return '';
      const L = (BLK.c * r.mw * (r.Th - r.T) - BLK.c * melted * r.T) / melted;
      return `<p>湯が失った熱 ÷ とけた氷 ＝ 融解熱 <b>${fmt(L, 3)}</b> J/g</p><p class="note">今の値は 334 J/g です。</p>`;
    },
  }));
})();


/* ---------- H-08 キャベンディッシュ：小屋の中を斜め前から見た図、真上から見た図、望遠鏡の視野 ---------- */
SIMS['H-cav'].draw = function (g, s, p, st) {
  st.paper({ world: false });
  const dk = Theme.dark, lead = '#6f7780', leadD = '#4d545b';
  const wood = dk ? '#7a5636' : '#a0703f', woodD = mixHex(wood, '#000000', 0.35);
  const hv = hvBegin(g, st, { VW: 1120, VH: 560 }, { VW: 420, VH: 990 });
  const por = hv.por;
  const sg = p.pos === 'A' ? 1 : p.pos === 'B' ? -1 : 0;
  const EX = 4, a = s.th * EX;                         // 棒の回転（4 倍に誇張）
  const la = sg === 0 ? Math.PI / 2 : sg * Math.atan2(p.r, CAV.L), Rm = Math.hypot(CAV.L, p.r);
  /* 真上から見た位置〔m〕：x は棒の向き、z は奥（真上から見た図の上） */
  const big = [1, -1].map(k => ({ x: k * Rm * Math.cos(la), z: k * Rm * Math.sin(la) }));
  const small = [1, -1].map(k => ({ x: k * CAV.L * Math.cos(a), z: k * CAV.L * Math.sin(a) }));
  /* ---- 1. 小屋の中を、棒から 60° まわった向きから少し見下ろした図 ---- */
  const SW = por ? 420 : 680, SH = por ? 330 : 540, sc = (SH - 40) / 2.02;
  const cx = SW / 2, floorY = SH - 26 - 0.22 * sc, hArm = 0.75, hBeam = 1.42, hCeil = 1.55;
  const be = 60 * DEG, cb = Math.cos(be), sb = Math.sin(be), se = 0.22;
  const U = (x, z) => cx + (x * cb - z * sb) * sc;
  const Wd = (x, z) => x * sb + z * cb;                // 奥へ向かうほど大きい
  const V = (x, z, h) => floorY - h * sc - Wd(x, z) * se * sc;
  /* 部屋：天井・床・左右の壁（壁に望遠鏡とランプ） */
  const wl = cx - 1.18 * sc, wr = cx + 1.18 * sc, ceilY = floorY - hCeil * sc - 0.25 * sc, nearY = floorY + 0.22 * sc;
  D.rect(g, wl, ceilY, wr - wl, nearY - ceilY, rgba(C('ink-3'), dk ? 0.1 : 0.05));
  D.rect(g, wl, floorY - 0.22 * sc, wr - wl, 0.44 * sc, rgba(dk ? '#6e5a44' : '#c8b28a', dk ? 0.25 : 0.3));   // 床
  kMetal(g, wl - 10, ceilY - 10, wr - wl + 20, 10, wood, { r: 2 });
  kMetal(g, wl - 10, ceilY, 10, nearY - ceilY, wood, { vert: true, r: 0 });
  kMetal(g, wr, ceilY, 10, nearY - ceilY, wood, { vert: true, r: 0 });
  kFloor(g, wl - 30, nearY, wr + 30, { d: 8 });
  /* 台（棒の箱をのせる） */
  const standTop = hArm - 0.13;
  for (const [x, z] of [[-0.7, 0], [0.7, 0]]) kMetal(g, U(x, z) - 4, V(x, z, standTop), 8, V(x, z, 0) - V(x, z, standTop), woodD, { vert: true, r: 1 });
  /* 大きな球をつるす梁（天井の軸で回す） */
  const piv = [U(0, 0), V(0, 0, hBeam)];
  kMetal(g, piv[0] - 3, ceilY, 6, piv[1] - ceilY, '#7d868e', { vert: true, r: 1 });
  const bigP = big.map(b => ({ ...b, X: U(b.x, b.z), Y: V(b.x, b.z, hArm), w: Wd(b.x, b.z), top: V(b.x, b.z, hBeam) }));
  g.save(); g.lineCap = 'round'; g.strokeStyle = woodD; g.lineWidth = 6; g.beginPath(); g.moveTo(bigP[0].X, bigP[0].top); g.lineTo(bigP[1].X, bigP[1].top); g.stroke(); g.restore();
  const RB = 0.149 * sc, rs = Math.max(2.5, 0.025 * sc);
  const hang = b => { D.line(g, b.X, b.top + 2, b.X, b.Y - RB + 2, '#b07a40', 2); kBall(g, b.X, b.Y, RB, b.w > 0 ? leadD : lead); };
  /* 箱：長さ 1.96 m、幅 0.12 m、高さ 0.2 m。前の面は透かして中を見せる */
  const bx = 0.98, bz = 0.06, h0 = hArm - 0.1, h1 = hArm + 0.1;
  const P3 = (x, z, h) => [U(x, z), V(x, z, h)];
  const face = (pts, fill, line) => { g.save(); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = 1.2; g.stroke(); } g.restore(); };
  const boxFill = rgba(wood, dk ? 0.35 : 0.28), boxLine = mixHex(wood, '#000000', 0.3);
  /* 奥にある大きな球 → 箱の奥の面 → 棒と小さな球 → 箱の手前の面 → 手前の大きな球 */
  bigP.filter(b => b.w > 0).forEach(hang);
  face([P3(-bx, bz, h0), P3(bx, bz, h0), P3(bx, bz, h1), P3(-bx, bz, h1)], rgba(wood, dk ? 0.5 : 0.4), boxLine);   // 奥の面
  face([P3(-bx, -bz, h0), P3(bx, -bz, h0), P3(bx, bz, h0), P3(-bx, bz, h0)], rgba(woodD, 0.35), boxLine);       // 底
  /* ねじれ針金の筒（箱の上から天井へ） */
  const tubeT = V(0, 0, hBeam - 0.02);
  kMetal(g, U(0, 0) - 5, tubeT, 10, V(0, 0, h1) - tubeT, wood, { vert: true, r: 2 });
  D.line(g, U(0, 0), tubeT, U(0, 0), V(0, 0, hArm), C('ink-2'), 1);
  /* 棒と小さな球 */
  const sp = small.map(q => ({ X: U(q.x, q.z), Y: V(q.x, q.z, hArm), w: Wd(q.x, q.z) }));
  g.save(); g.lineCap = 'round'; g.strokeStyle = '#9b7a4f'; g.lineWidth = 3; g.beginPath(); g.moveTo(sp[0].X, sp[0].Y); g.lineTo(sp[1].X, sp[1].Y); g.stroke(); g.restore();
  sp.forEach(q => kBall(g, q.X, q.Y, rs, lead));
  face([P3(-bx, -bz, h1), P3(bx, -bz, h1), P3(bx, bz, h1), P3(-bx, bz, h1)], rgba(wood, dk ? 0.3 : 0.22), boxLine);   // ふた
  face([P3(-bx, -bz, h0), P3(bx, -bz, h0), P3(bx, -bz, h1), P3(-bx, -bz, h1)], boxFill, boxLine);                     // 手前の面
  face([P3(bx, -bz, h0), P3(bx, bz, h0), P3(bx, bz, h1), P3(bx, -bz, h1)], rgba(woodD, 0.5), boxLine);               // 右の端
  bigP.filter(b => b.w <= 0).forEach(hang);
  /* 望遠鏡（壁の外）と、棒の端を照らすランプ。望遠鏡から棒の端の目盛りを見る線 */
  for (const k of [-1, 1]) {
    const q = sp[k > 0 ? 0 : 1], ty = V(0, 0, hArm + 0.05), tl = 34;
    const x0 = k < 0 ? wl - 10 - tl : wr + 10;
    kMetal(g, x0, ty - 4.5, tl, 9, '#8a7a55', { r: 3 });
    g.save(); g.setLineDash([3, 4]); g.strokeStyle = rgba('#d9a441', 0.7); g.lineWidth = 1.2; g.beginPath(); g.moveTo(k < 0 ? wl : wr, ty); g.lineTo(q.X, q.Y); g.stroke(); g.restore();
    const lx = k < 0 ? wl - 10 - tl * 0.5 : wr + 10 + tl * 0.5, ly = ty - 30;
    kGlow(g, lx, ly, 10, '#ffcf6a', 0.75); D.circle(g, lx, ly, 3.4, '#ffe39a', '#9a7a30', 1);
  }
  /* ---- 2. 真上から見た図（左）と、3. 望遠鏡の視野（右） ---- */
  const by0 = por ? SH + 14 : 0, rx0 = por ? 0 : SW + 20;
  const tcx = por ? SW / 2 : rx0 + 210, tcy = por ? by0 + 175 : 175, Lt = por ? 150 : 100, scT = Lt / CAV.L;
  const RBt = 0.149 * scT, rst = Math.max(2.4, 0.025 * scT);
  const gap = p.r * scT - RBt - rst - 1, at = clamp(a, -Math.max(0, gap) / Lt, Math.max(0, gap) / Lt);
  g.save(); g.setLineDash([4, 4]); g.strokeStyle = rgba(C('ink-3'), 0.8); g.lineWidth = 1;
  g.strokeRect(tcx - bx * scT, tcy - bz * scT, 2 * bx * scT, 2 * bz * scT); g.restore();
  D.circle(g, tcx, tcy, Rm * scT, null, rgba(C('ink-3'), 0.45), 1, [2, 4]);
  for (const b of big) kBall(g, tcx + b.x * scT, tcy - b.z * scT, RBt, lead);
  const ex = Math.cos(at) * Lt, ey = Math.sin(at) * Lt;
  g.save(); g.lineCap = 'round'; g.strokeStyle = '#9b7a4f'; g.lineWidth = 3; g.beginPath(); g.moveTo(tcx - ex, tcy + ey); g.lineTo(tcx + ex, tcy - ey); g.stroke(); g.restore();
  kBall(g, tcx - ex, tcy + ey, rst, lead); kBall(g, tcx + ex, tcy - ey, rst, lead);
  D.circle(g, tcx, tcy, 3, C('sheet'), C('ink'), 1.2);
  /* 見ている向き（上の図はこの向きから見ている） */
  const eyeA = -be - Math.PI / 2;
  const ex0 = tcx + Math.cos(eyeA) * (Rm * scT + 34), ey0 = tcy - Math.sin(eyeA) * (Rm * scT + 34);
  D.arrow(g, ex0, ey0, tcx + Math.cos(eyeA) * (Rm * scT + 10), tcy - Math.sin(eyeA) * (Rm * scT + 10), rgba(C('ink-3'), 0.9), 1.4, 7);
  /* 望遠鏡の視野：象牙の目盛り（mm）と棒の端 */
  const fx = por ? SW / 2 : rx0 + 210, fy = por ? by0 + 540 : 455, fr = por ? 100 : 78, mm = CAV.L * s.th * 1000;
  g.save(); g.beginPath(); g.arc(fx, fy, fr, 0, TAU); g.fillStyle = dk ? '#2a2620' : '#e9e2cf'; g.fill(); g.clip();
  const pxmm = fr * 2 / 16, X = v => fx + v * pxmm, ink = dk ? '#e6dcc4' : '#3b3528';
  g.fillStyle = dk ? '#3a342a' : '#d9cfb4'; g.fillRect(fx - fr, fy - 4, fr * 2, fr);
  for (let v = -8; v <= 8; v += 0.5) {
    const maj = Math.abs(v % 2) < 1e-9;
    D.line(g, X(v), fy - 4, X(v), fy - 4 + (maj ? 16 : Math.abs(v % 1) < 1e-9 ? 11 : 7), ink, 1);
  }
  const mx = X(clamp(mm, -9, 9));
  D.rect(g, mx - 2, fy - fr, 4, fr - 8, '#6b4a1a');
  D.line(g, mx, fy - 8, mx, fy + 4, '#c4422a', 2);
  g.restore();
  D.circle(g, fx, fy, fr, null, dk ? '#9aa3ab' : '#33383d', 4);
  hv.end();
  /* ---- 文字（画面の大きさで書く） ---- */
  const fs = hv.fs, SX = hv.SX, SY = hv.SY;
  for (let v = -6; v <= 6; v += 2) D.text(g, `${v}`, SX(X(v)), SY(fy + 30), { size: fs - 1, align: 'center', color: ink, noClamp: true });
  kLabel(g, '斜め前から見た小屋の中', SX(wl + 8), SY(ceilY + 20), { size: fs, weight: 700 });
  const bf = bigP.find(b => b.w <= 0), sf = sp.find(q => q.w <= 0);
  kLabel(g, '大きな鉛球', SX(bf.X), SY(bf.Y + RB) + fs + 4, { size: fs, align: 'center' });
  const lyS = SY(V(0, -bz, h1)) - 40, lxS = Math.max(SX(sf.X) - 30, SX(wl) + 130);
  D.line(g, lxS, lyS + 4, SX(sf.X), SY(sf.Y) - 2, C('ink-3'), 1);
  kLabel(g, '小さな鉛球（箱の中）', lxS, lyS - 2, { size: fs, align: 'center' });
  kLabel(g, '望遠鏡', SX(wl - 10), SY(V(0, 0, hArm + 0.05) + 26), { size: fs, align: 'right' });
  kLabel(g, `真上から見た図（棒の回転は ${EX} 倍に誇張）`, SX(tcx), SY(por ? by0 + 6 : 40), { size: fs, weight: 700, align: 'center' });
  kLabel(g, sg === 0 ? '大きな球：中間' : `大きな球：位置 ${p.pos}`, SX(tcx), SY(tcy + Rm * scT + RBt) + fs + 2, { size: fs, align: 'center' });
  kLabel(g, por ? '上の図はこの向きから' : '左の図はこの向きから', SX(ex0) - 4, SY(ey0) + fs + 4, { size: fs - 1, align: 'right' });
  kLabel(g, '望遠鏡の視野（目盛りは mm）', SX(fx), SY(fy - fr) - 8, { size: fs, weight: 700, align: 'center' });
};


/* ---------- H-07 クーロンのねじればかり（1785） ---------- */
const COU_K = 46656;   // θ＝36°、ねじれ 36° でつりあう強さ（クーロンの最初の測定）〔度³〕
const H_COULOMB = defineSim({
  id: 'H-coulomb', title: 'クーロンのねじればかり', timeUnit: 's', dt: 1 / 120, speeds: [1, 2, 4], clockDigits: 0, tools: [],
  params: [
    { key: 'phi', label: 'ねじれの頭を回した角度', sym: 'φ', unit: '°', min: 0, max: 720, step: 1, value: 0 },
    { key: 'leak', label: '電気が空気中へ少しずつ逃げる', type: 'check', value: false },
  ],
  actions: [{ label: '球を帯電させる', primary: true, play: true, run: (s, p, r) => { r.reset(); } }],
  init() { return { th: 1.2, w: 0, Q: 1 }; },
  update(s, p, dt) {
    s.Q = (p.leak ? Math.exp(-s.t / 900) : 1) * Math.min(1, s.t / 6);   // 帯電させるのに数秒かかる
    const K = COU_K * s.Q * s.Q, th = Math.max(0.6, s.th);
    const acc = 0.205 * (K / (th * th) - (p.phi + th)) - 0.9 * s.w;
    s.w += acc * dt; s.th = clamp(s.th + s.w * dt, 0.6, 170);
    if (s.th <= 0.6 && s.w < 0) s.w = -s.w * 0.3;
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const dk = Theme.dark, glassInk = dk ? 'rgba(190,220,240,0.6)' : 'rgba(90,130,160,0.75)';
    const hv = hvBegin(g, st, { VW: 780, VH: 520 }, { VW: 460, VH: 960 });
    const V = hv.V, por = hv.por;
    /* ---- 横から見た装置 ---- */
    const cx = por ? 230 : 210, baseY = por ? 520 : 490, cw = 300, ch = 230, cyT = baseY - ch, ry = 26;
    const tubeT = cyT - 200, needleY = cyT + 70;
    kBox(g, cx - cw / 2 - 20, baseY, cw + 40, 18, dk ? '#5a412b' : '#8a623c', { r: 3 });
    /* ガラスの筒（後ろ半分） */
    g.save(); g.fillStyle = dk ? 'rgba(160,200,230,0.08)' : 'rgba(220,238,250,0.5)'; g.fillRect(cx - cw / 2, cyT, cw, ch); g.restore();
    g.save(); g.strokeStyle = glassInk; g.lineWidth = 1.2; g.beginPath(); g.ellipse(cx, baseY, cw / 2, ry, 0, Math.PI, TAU); g.stroke(); g.restore();
    /* 角度の目盛り（筒のまわりに巻いた紙の帯） */
    const bandY = needleY - 6;
    g.save(); g.strokeStyle = dk ? '#c8b98a' : '#8a7340'; g.lineWidth = 9; g.globalAlpha = 0.35; g.beginPath(); g.ellipse(cx, bandY, cw / 2, ry, 0, 0, TAU); g.stroke(); g.restore();
    for (let d = 0; d < 360; d += 10) { const a = d * DEG, sx = cx + Math.sin(a) * cw / 2, sy = bandY + Math.cos(a) * ry; if (Math.cos(a) < 0) continue; D.line(g, sx, sy - 4, sx, sy + 4, '#6b5a30', 1); }
    /* 銀の針金と、中の針（片方に球、もう片方に紙の羽根） */
    const a = (s.th) * DEG, nl = 120;   // 針の向き（固定した球の向き＝手前を 0° とする）
    const px = (r, ang) => cx + Math.sin(ang) * r, py = (y, r, ang) => y + Math.cos(ang) * r * (ry / (cw / 2));
    D.line(g, cx, tubeT + 20, cx, needleY, '#c0c6cc', 1);
    const bx = px(nl, a), by = py(needleY, nl, a), vx = px(nl * 0.9, a + Math.PI), vy = py(needleY, nl * 0.9, a + Math.PI);
    const front = Math.cos(a) >= 0;
    const vane = () => { g.save(); g.fillStyle = dk ? 'rgba(240,235,220,0.75)' : 'rgba(255,252,240,0.95)'; g.strokeStyle = 'rgba(120,110,90,0.8)'; g.lineWidth = 1; const w2 = 16 * Math.abs(Math.cos(a)) + 3; g.fillRect(vx - w2 / 2, vy - 14, w2, 28); g.strokeRect(vx - w2 / 2, vy - 14, w2, 28); g.restore(); };
    const ball = () => kBall(g, bx, by, 9, dk ? '#e6dcc8' : '#efe6d2');
    if (!front) ball(); else vane();
    D.line(g, vx, vy, bx, by, dk ? '#b49a5e' : '#9a7a40', 2.2);
    /* 固定した球（ふたの穴から差しこんだ棒の先） */
    const fx = px(nl, 0), fy = py(needleY, nl, 0);
    D.line(g, fx, cyT - 30, fx, fy - 9, dk ? '#b49a5e' : '#7a5a30', 2.5);
    kBall(g, fx, fy, 9, dk ? '#e6dcc8' : '#efe6d2');
    if (front) ball(); else vane();
    /* ガラスの筒（前半分）とふた */
    kGlass(g, cx - cw / 2, cyT, cw, ch, 4, { fill: dk ? 'rgba(160,200,230,0.06)' : 'rgba(225,240,250,0.25)' });
    g.save(); g.fillStyle = dk ? 'rgba(160,200,230,0.18)' : 'rgba(205,228,244,0.7)'; g.strokeStyle = glassInk; g.lineWidth = 1.4; g.beginPath(); g.ellipse(cx, cyT, cw / 2, ry, 0, 0, TAU); g.fill(); g.stroke(); g.restore();
    D.circle(g, fx, cyT + 2, 5, dk ? '#1e252c' : '#f4efe4', glassInk, 1);
    /* 上のガラス管と、ねじれの頭（目盛り円盤） */
    kGlass(g, cx - 12, tubeT, 24, cyT - tubeT, 6);
    const hy = tubeT - 4, hr = 52;
    kMetal(g, cx - 14, hy - 4, 28, 14, '#b8a26a', { r: 3 });
    g.save(); g.fillStyle = dk ? '#4a4030' : '#efe4c6'; g.strokeStyle = '#8a7340'; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, hy - 10, hr, hr * 0.3, 0, 0, TAU); g.fill(); g.stroke(); g.restore();
    for (let d = 0; d < 360; d += 10) { const aa = d * DEG; if (Math.cos(aa) < -0.2) continue; D.line(g, cx + Math.sin(aa) * hr * 0.92, hy - 10 + Math.cos(aa) * hr * 0.28, cx + Math.sin(aa) * hr * (d % 30 ? 0.84 : 0.76), hy - 10 + Math.cos(aa) * hr * 0.28 * (d % 30 ? 0.84 : 0.76) / 0.92, '#6b5a30', 1); }
    const pa = -p.phi * DEG;
    kMetal(g, cx - 8, hy - 30, 16, 20, '#9a8450', { r: 3 });
    D.line(g, cx, hy - 10, cx + Math.sin(pa) * hr, hy - 10 + Math.cos(pa) * hr * 0.3, '#b03020', 2.4);
    /* ---- 真上から見た角度の目盛り ---- */
    const tx = por ? 230 : 600, tyc = por ? 720 : 300, tr = por ? 140 : 150;
    D.circle(g, tx, tyc, tr, dk ? 'rgba(160,200,230,0.06)' : 'rgba(225,240,250,0.5)', glassInk, 1.4);
    for (let d = 0; d < 360; d += 2) {
      const aa = d * DEG, big = d % 10 === 0, r0 = tr - (big ? 12 : 6);
      D.line(g, tx + Math.sin(aa) * r0, tyc + Math.cos(aa) * r0, tx + Math.sin(aa) * tr, tyc + Math.cos(aa) * tr, dk ? '#c8b98a' : '#6b5a30', big ? 1.2 : 0.7);
    }
    const tb = tr - 26;
    D.line(g, tx - Math.sin(a) * tb * 0.9, tyc - Math.cos(a) * tb * 0.9, tx + Math.sin(a) * tb, tyc + Math.cos(a) * tb, dk ? '#b49a5e' : '#9a7a40', 2.2);
    D.circle(g, tx, tyc, 3, C('sheet'), C('ink'), 1.2);
    kBall(g, tx, tyc + tb, 8, dk ? '#e6dcc8' : '#efe6d2');
    kBall(g, tx + Math.sin(a) * tb, tyc + Math.cos(a) * tb, 8, dk ? '#e6dcc8' : '#efe6d2');
    /* はなれた角度の弧 */
    g.save(); g.strokeStyle = C('q-force'); g.lineWidth = 2; g.beginPath(); g.arc(tx, tyc, tb + 16, Math.PI / 2 - a, Math.PI / 2, false); g.stroke(); g.restore();
    hv.end();
    const fs = hv.fs, SX = hv.SX, SY = hv.SY;
    kLabel(g, `ねじれの頭 ${fmtFix(p.phi, 0)}°`, SX(cx + hr + 8), SY(hy - 6), { size: fs + 0.5, weight: 800 });
    kLabel(g, '銀の細い針金', SX(cx + 18), SY((tubeT + cyT) / 2), { size: fs });
    kLabel(g, '帯電させた髄の球', SX(fx), SY(fy + 30), { size: fs, align: 'center' });
    kLabel(g, '真上から見た角度', SX(tx), SY(tyc - tr) - 10, { size: fs, weight: 700, align: 'center' });
    kLabel(g, `はなれた角度 θ ＝ ${fmtFix(s.th, 1)}°`, SX(tx), SY(tyc + tr) + fs + 12, { size: fs + 1, weight: 800, align: 'center', color: C('q-force') });
    kLabel(g, `針金のねじれ φ ＋ θ ＝ ${fmtFix(p.phi + s.th, 1)}°`, SX(tx), SY(tyc + tr) + 2 * fs + 22, { size: fs, align: 'center' });
  },
  readouts(s, p) {
    return [
      { label: 'ねじれの頭を回した角度', sym: 'φ', v: p.phi, unit: '°', digits: 0 },
      { label: '2 つの球がはなれた角度', sym: 'θ', v: s.th, unit: '°', digits: 1 },
      { label: '針金のねじれ（力に比例）', sym: 'φ＋θ', v: p.phi + s.th, unit: '°', digits: 1 },
    ];
  },
  readNote: '針金のねじれの角度が、球を押しもどす力に比例します。角度が小さいとき、球の間の距離は θ に比例します。',
  series: [{ key: 'th', label: 'はなれた角度', sym: 'θ', unit: '°', get: s => s.th }],
});
defineHistory({
  id: 'H-07', sim: H_COULOMB, minRows: 3,
  columns: [
    { key: 'phi', label: 'ねじれの頭', sym: 'φ', unit: '°', get: (s, p) => p.phi, digits: 0 },
    { key: 'th', label: 'はなれた角度', sym: 'θ', unit: '°', get: s => s.th, digits: 1 },
    { key: 'tor', label: 'ねじれ φ＋θ（力）', unit: '°', calc: r => r.phi + r.th, digits: 1 },
    { key: 'ir2', label: '1000 ÷ θ²', calc: r => 1000 / (r.th * r.th), sig: 3 },
  ],
  graph: { mode: 'table', table: { x: 'ir2', y: 'tor', fit: 'prop' } },
  steps: {
    q: '<p>帯電した物体どうしにはたらく力は、距離とどんな関係にあるのでしょうか。</p>',
    apparatus: '<p>クーロンは 1785 年、細い銀の針金のねじれで小さな力を測る「ねじればかり」を作りました。ガラスの筒の中に、針金でつるした軽い針があり、先にニワトコの髄（ずい）の小さな球がついています。ふたの穴から、もう 1 つの球を差しこんであります。</p><p>2 つの球を帯電させると、しりぞけあって針が回ります。上の「ねじれの頭」を回して針金をねじると、球をもとの向きへ押しもどせます。針金のねじれの角度が、力の大きさに比例します。</p>',
    measure: '<ol><li>「球を帯電させる」。ねじれの頭は 0° のまま、針が止まったら「いまの値を記録」（クーロンの記録では θ ＝ 36°）</li><li>ねじれの頭を 126° まで回し、止まったら記録（クーロン：θ ＝ 18°）</li><li>さらに 567° まで回して記録（クーロン：θ ＝ 8.5°）</li></ol>',
    analyze: '<p>力（ねじれ φ ＋ θ）を縦軸、1/θ² を横軸にとります。原点を通る直線なら、力は距離の 2 乗に反比例します。距離を半分（36° → 18°）にすると、力は何倍になったでしょうか。</p>',
    conclude: '<p>距離を半分にすると力は 4 倍（36° → 144°）、約 1/4 にすると約 16 倍（→ 575.5°）になりました。静電気力は距離の 2 乗に反比例します（クーロンの法則 F ＝ k q₁q₂ ／ r²）。</p><p>3 回目の測定が少し小さめなのは、測っている間に電気が空気中へ逃げたためだと、クーロン自身が書いています。「電気が少しずつ逃げる」を入れて確かめてみましょう。</p>',
  },
  result: (rows, fit) => {
    if (rows.length < 2) return '';
    const r0 = rows[0], last = rows[rows.length - 1];
    const ratioF = (last.phi + last.th) / (r0.phi + r0.th), ratioR = r0.th / last.th;
    return `<p>距離が ${fmt(ratioR, 3)} 分の 1 になると、力は <b>${fmt(ratioF, 3)}</b> 倍（距離の比の 2 乗は ${fmt(ratioR * ratioR, 3)}）</p>`;
  },
});


/* ---------- H-28 ゲーリュサックの気体の膨張（1802）：湯につけたガラス球と、水銀の目印 ---------- */
const GL_GAS = { air: { name: '空気', a: 0.003671 }, h2: { name: '水素', a: 0.003661 }, o2: { name: '酸素', a: 0.003674 }, co2: { name: '二酸化炭素', a: 0.003722 } };
const H_GAYL = defineSim({
  id: 'H-gaylussac', title: 'ゲーリュサックのガラス球', timeUnit: 's', dt: 1 / 30, speeds: [1, 2, 4, 8], clockDigits: 0, tools: [],
  params: [
    { key: 'Tt', label: '湯の温度（火の強さで調節）', sym: 't', unit: '℃', min: 0, max: 100, step: 1, value: 0 },
    { key: 'gas', label: 'ガラス球に入れた気体', type: 'seg', value: 'air', options: Object.entries(GL_GAS).map(([k, v]) => ({ label: v.name, value: k })) },
  ],
  init(p) { return { T: p.Tt, V: 100 * (1 + GL_GAS[p.gas].a * p.Tt) }; },
  update(s, p, dt) {
    s.T += (p.Tt - s.T) * (1 - Math.exp(-dt * 0.35));
    const want = 100 * (1 + GL_GAS[p.gas].a * s.T);
    s.V += (want - s.V) * (1 - Math.exp(-dt * 2));
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const dk = Theme.dark, t = s.t;
    /* 図の範囲：温度計の上の文字（y ≈ 105）から、かまどのれんがの下（y ≈ 452）まで */
    const hv = hvBegin(g, st, { VW: 760, VH: 360, y0: 98 }, { VW: 480, VH: 382, y0: 78 });
    const por = hv.por;
    /* れんがのかまど と ブリキの水そう */
    const bx = por ? 14 : 60, bw = por ? 220 : 300, by = 250, bh = 130, fy = by + bh;
    const brick = dk ? '#7a4a36' : '#a85a3c';
    for (let r = 0; r < 4; r++) for (let c = 0; c < 9; c++) { const x = bx - 10 + c * (bw + 20) / 9 + (r % 2) * 14, y = fy + r * 18; if (x > bx + bw + 4) continue; kMetal(g, x, y, (bw + 20) / 9 - 3, 15, brick, { r: 1 }); }
    D.rect(g, bx + bw * 0.3, fy + 22, bw * 0.4, 50, '#1b1410');
    const heat = clamp(p.Tt / 100, 0, 1);
    if (heat > 0.05) for (let k = 0; k < 4; k++) hvFlame(g, bx + bw * (0.36 + k * 0.09), fy + 68, 0.6 + heat * 0.6, t + k);
    /* 水そう */
    kMetal(g, bx, by, bw, bh, '#b8bec4', { r: 3 });
    const hot = clamp(s.T / 100, 0, 1);
    D.rect(g, bx + 6, by + 14, bw - 12, bh - 20, rgba(mixHex(C('water'), '#e8a06a', hot * 0.2), 0.85));
    if (s.T < 3) for (let k = 0; k < 6; k++) { const x = bx + 20 + k * (bw - 40) / 5, y = by + 16 + (k % 2) * 8; g.save(); g.fillStyle = 'rgba(255,255,255,0.92)'; g.strokeStyle = 'rgba(120,160,190,0.8)'; g.lineWidth = 1; g.fillRect(x - 9, y, 18, 12); g.strokeRect(x - 9, y, 18, 12); g.restore(); }
    if (s.T > 70) hvSteam(g, bx + 20, bx + bw - 20, by + 8, t, 5, 0.25 * hot);
    /* ガラス球（中に乾いた気体）と、横にのびた細い目盛り管。水銀の小さな柱が目印 */
    const gx = bx + bw * 0.45, gy = by + bh * 0.58, gr = 34;
    kGlass(g, gx - gr, gy - gr, gr * 2, gr * 2, gr, { fill: dk ? 'rgba(200,220,240,0.12)' : 'rgba(240,248,253,0.6)' });
    const tx0 = gx + gr - 4, tx1 = por ? 472 : 720, tyy = gy - 4;
    kGlass(g, tx0, tyy - 4, tx1 - tx0, 8, 4);
    /* 目盛り：100（0 ℃）〜 140 */
    const sx0 = bx + bw + (por ? 18 : 30), sx1 = tx1 - 14, X = v => sx0 + (v - 100) / 40 * (sx1 - sx0);
    kBox(g, sx0 - 12, tyy + 8, sx1 - sx0 + 24, 30, dk ? '#3b3528' : '#efe6cf', { r: 3, shadow: false });
    for (let v = 100; v <= 140; v += 1) { const x = X(v), big = v % 5 === 0; D.line(g, x, tyy + 8, x, tyy + 8 + (big ? 12 : 6), dk ? '#e6dcc4' : '#3b3528', 1); if (v % 10 === 0) D.text(g, String(v), x, tyy + 32, { size: 11, align: 'center', color: dk ? '#e6dcc4' : '#3b3528', noClamp: true }); }
    /* 気体は目印まで（淡い色）、目印は水銀 */
    const mxp = X(clamp(s.V, 100, 141));
    D.rect(g, tx0 + 2, tyy - 2, mxp - tx0 - 2, 4, rgba(C('q-vel'), 0.25));
    kMetal(g, mxp, tyy - 3.5, 10, 7, '#9aa3ab', { r: 3 });
    /* 湯の温度計 */
    const thx = bx + 34, th0 = by - 120, th1 = by + bh - 24, TY = T => th1 - (th1 - th0 - 16) * clamp(T / 105, 0, 1);
    kGlass(g, thx - 5, th0, 10, th1 - th0 + 4, 5);
    g.save(); rrPath(g, thx - 2, TY(s.T), 4, th1 - TY(s.T) + 4, 2); g.fillStyle = '#9aa3ab'; g.fill(); g.restore();
    kBall(g, thx, th1 + 5, 7, '#9aa3ab');
    for (const T of [0, 20, 40, 60, 80, 100]) { const y = TY(T); if (y > by + 8) continue; D.line(g, thx + 6, y, thx + 11, y, C('ink-2'), 1); D.text(g, String(T), thx + 13, y + 4, { size: 10, color: C('ink-2') }); }
    hv.end();
    const fs = hv.fs, SX = hv.SX, SY = hv.SY;
    kLabel(g, `湯 ${fmtFix(s.T, 1)} ℃`, SX(thx), SY(th0) - 10, { size: fs + 1, weight: 800, align: 'center', color: C('q-heat') });
    kLabel(g, `${GL_GAS[p.gas].name}を入れたガラス球`, SX(gx), SY(gy - gr) - 8, { size: fs, align: 'center' });
    kLabel(g, `目印の位置（体積）${fmtFix(s.V, 2)}`, SX((sx0 + sx1) / 2), SY(tyy) - 14, { size: fs + 0.5, weight: 800, align: 'center' });
    kLabel(g, '水銀の目印', SX(mxp + 5), SY(tyy + 38) + fs + 4, { size: fs - 1, align: 'center' });
  },
  readouts(s, p) {
    return [
      { label: '湯の温度', sym: 't', v: s.T, unit: '℃', digits: 1 },
      { label: '気体の体積（0 ℃ で 100）', sym: 'V', v: s.V, sig: 5 },
    ];
  },
  readNote: '0 ℃ のときの体積を 100 とした目盛りで読みます。気体は乾かしてあり、圧力は大気圧のまま一定です。気体ごとの膨張の割合は、今の精密な測定値を使っています。',
  series: [{ key: 'V', label: '体積', sym: 'V', get: s => s.V }],
});
(() => {
  const old = HISTORY_MODS['H-28'];
  if (old) defineHistory(Object.assign({}, old, {
    sim: H_GAYL, preset: null, minRows: 3,
    columns: [
      { key: 'tc', label: '温度', sym: 't', unit: '℃', get: s => s.T, digits: 1 },
      { key: 'V', label: '体積（0 ℃ で 100）', sym: 'V', get: s => s.V, sig: 5 },
    ],
    graph: { mode: 'table', table: { x: 'tc', y: 'V', fit: 'lin' } },
    steps: Object.assign({}, old.steps, {
      apparatus: '<p>ゲーリュサックは 1802 年、乾かした気体をガラスの球に入れ、球につながる細い管の中に、水銀の小さな柱を目印として入れました。球をブリキの水そうの湯につけ、下のかまどで湯を温めます。気体がふくらむと、目印が管の中を押し出されます。</p><p>目盛りは、0 ℃（氷水）のときの体積を 100 として刻んであります。</p>',
      measure: '<ol><li>湯の温度 0 ℃（氷水）で、目印が落ち着いたら「いまの値を記録」</li><li>20、40、60、80、100 ℃ と温度を上げて、それぞれ記録</li><li>ほかの気体でも試す</li></ol>',
      conclude: '<p>どの気体も、温度が 1 ℃ 上がるごとに、0 ℃ の体積のおよそ 1/267（いまの値で 1/273）ずつふくらみました。直線をのばすと、約 −273 ℃ で体積が 0 になります。</p><p>ゲーリュサックは、気体の種類によらず膨張の割合が同じであることを示し、15 年ほど前にシャルルが確かめていた結果をはっきりさせました（シャルルの法則）。この温度を 0 とする温度目盛りが、のちの絶対温度（ケルビン）です。</p>',
    }),
  }));
})();


/* ---------- H-33 ホールの実験（1879）：金箔・電磁石・トムソン検流計 ---------- */
const HALL = { RH: -7.2e-11, t: 1.0e-7, gal: 0.15 };   // 金のホール係数〔m³/C〕、金箔の厚さ〔m〕、検流計 1 μV あたりの光点の動き〔mm〕
const hallV = p => -HALL.RH * p.I * p.B * (p.rev ? -1 : 1) / HALL.t * 1e6;   // 上のふち − 下のふち〔μV〕。磁場が手前向き（●）のとき、金では上のふちが高い電位
const H_HALL = defineSim({
  id: 'H-hall', title: 'ホールの金箔', timeUnit: 's', dt: 1 / 60, speeds: [1, 2], clockDigits: 0, tools: [],
  params: [
    { key: 'B', label: '電磁石の磁束密度', sym: 'B', unit: 'T', min: 0, max: 0.8, step: 0.05, value: 0.2 },
    { key: 'I', label: '金箔に流す電流', sym: 'I', unit: 'A', min: 0.1, max: 1, step: 0.05, value: 0.5 },
    { key: 'rev', label: '電磁石の向きを逆にする', type: 'check', value: false },
  ],
  init() { return { V: 0, sp: 0, sv: 0 }; },
  update(s, p, dt) {
    const tgt = hallV(p);
    s.V += (tgt - s.V) * (1 - Math.exp(-dt * 3));
    /* 検流計の光点は、少しふれてから落ち着く */
    const want = s.V * HALL.gal;
    s.sv += ((want - s.sp) * 18 - s.sv * 4.5) * dt; s.sp += s.sv * dt;
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const dk = Theme.dark, t = s.t, cu = '#c8783a', iron = dk ? '#6c757d' : '#5b636b';
    const hv = hvBegin(g, st, { VW: 760, VH: 470, y0: 30 });
    const por = hv.por;
    const ty = por ? 570 : 440;
    hvTable(g, 10, hv.V.VW - 10, ty, { legH: 40 });
    /* --- 電磁石：手前から見た磁極の面（奥にもう一方の磁極） --- */
    const mx = por ? 200 : 340, my = por ? 230 : 220, R = 112;
    kBox(g, mx - 30, my + R - 4, 60, ty - my - R + 4, iron, { r: 4 });
    for (let k = 0; k < 3; k++) { g.save(); g.strokeStyle = mixHex(cu, '#000000', 0.15 * k); g.lineWidth = 10; g.beginPath(); g.arc(mx, my, R - 6 - k * 10, 0, TAU); g.stroke(); g.restore(); }
    g.save(); const pg = g.createRadialGradient(mx - 20, my - 20, 10, mx, my, R - 34); pg.addColorStop(0, mixHex(iron, '#ffffff', 0.35)); pg.addColorStop(1, iron); g.fillStyle = pg; g.beginPath(); g.arc(mx, my, R - 34, 0, TAU); g.fill(); g.restore();
    const Bs = p.B * (p.rev ? -1 : 1);
    if (Math.abs(Bs) > 0.01) for (let k = 0; k < 8; k++) { const aa = k * TAU / 8 + TAU / 16, x = mx + Math.cos(aa) * 64, y = my + Math.sin(aa) * 64; if (Bs > 0) { D.circle(g, x, y, 5, null, C('q-mag'), 1.4); D.circle(g, x, y, 1.6, C('q-mag')); } else { D.line(g, x - 4, y - 4, x + 4, y + 4, C('q-mag'), 1.4); D.line(g, x - 4, y + 4, x + 4, y - 4, C('q-mag'), 1.4); } }
    /* --- ガラスの板にはった金箔。左右から電流、上下のふちに検流計の導線 --- */
    const lw = 150, lh = 46, lx = mx - lw / 2, ly = my - lh / 2;
    g.save(); g.fillStyle = dk ? 'rgba(170,210,235,0.25)' : 'rgba(225,240,250,0.85)'; g.strokeStyle = dk ? 'rgba(190,220,240,0.6)' : 'rgba(90,130,160,0.7)'; g.lineWidth = 1.2; g.fillRect(lx - 20, ly - 16, lw + 40, lh + 32); g.strokeRect(lx - 20, ly - 16, lw + 40, lh + 32); g.restore();
    const gg = g.createLinearGradient(lx, ly, lx + lw, ly + lh); gg.addColorStop(0, '#f6d77a'); gg.addColorStop(0.5, '#e2b23a'); gg.addColorStop(1, '#f3cf68');
    g.save(); g.fillStyle = gg; g.globalAlpha = 0.92; g.fillRect(lx, ly, lw, lh); g.restore();
    for (const x of [lx - 8, lx + lw - 4]) kMetal(g, x, ly - 4, 12, lh + 8, '#b87333', { vert: true, r: 2 });
    for (const y of [ly - 8, ly + lh]) kMetal(g, mx - 6, y, 12, 8, '#b87333', { r: 2 });
    /* 電流の向き（左 → 右）と、たまる電荷（金では上のふちが −） */
    D.arrow(g, lx + 18, ly + lh / 2, lx + lw - 22, ly + lh / 2, '#a0522d', 1.8);
    const q = clamp(Math.abs(s.V) / 400, 0, 1);
    if (q > 0.05) for (let k = 0; k < 5; k++) { const x = lx + 22 + k * 26; D.text(g, s.V < 0 ? '−' : '+', x, ly + 10, { size: 11, weight: 800, align: 'center', color: s.V < 0 ? C('q-neg') : C('q-pos') }); D.text(g, s.V < 0 ? '+' : '−', x, ly + lh - 3, { size: 11, weight: 800, align: 'center', color: s.V < 0 ? C('q-pos') : C('q-neg') }); }
    /* --- ブンゼン電池（金箔の電流） --- */
    const bx = por ? 40 : 60, byy = ty - 64;
    for (let k = 0; k < 2; k++) { const x = bx + k * 46; kGlass(g, x, byy, 38, 64, 5, { fill: dk ? 'rgba(90,120,150,0.45)' : 'rgba(170,200,220,0.75)' }); kMetal(g, x + 13, byy - 16, 12, 56, '#2f3438', { vert: true, r: 2 }); kMetal(g, x + 4, byy - 6, 6, 14, '#9aa0a6', { vert: true, r: 1 }); }
    kWire(g, [[bx + 7, byy - 6], [bx + 7, ly + lh / 2 - 60], [lx - 30, ly + lh / 2 - 60], [lx - 30, ly + lh / 2], [lx - 8, ly + lh / 2]], cu, 2.4);
    kWire(g, [[bx + 46 + 19, byy - 16], [bx + 46 + 19, ty - 92], [lx + lw + 40, ty - 92], [lx + lw + 40, ly + lh / 2], [lx + lw + 8, ly + lh / 2]], cu, 2.4);
    /* --- トムソン検流計（鏡つき）と、ランプと目盛り --- */
    const gx = por ? 360 : 600, gyy = por ? 430 : 330;
    kBox(g, gx - 36, ty - 14, 72, 14, dk ? '#5a412b' : '#8a623c', { r: 2, shadow: false });
    kMetal(g, gx - 30, gyy - 20, 60, ty - gyy + 6, '#b8a26a', { vert: true, r: 8 });
    g.save(); g.strokeStyle = cu; g.lineWidth = 6; g.beginPath(); g.ellipse(gx, gyy + 30, 26, 30, 0, 0, TAU); g.stroke(); g.restore();
    D.circle(g, gx, gyy + 30, 5, '#e8eef4', '#6b7178', 1);
    kWire(g, [[mx, ly - 8], [mx, ly - 46], [gx - 16, ly - 46], [gx - 16, gyy - 20]], cu, 1.6);
    kWire(g, [[mx, ly + lh + 8], [mx + 26, ly + lh + 40], [gx + 16, ly + lh + 40], [gx + 16, gyy - 20]], cu, 1.6);
    /* 目盛り（±60 mm）と光点 */
    const sx = por ? 220 : gx, sy = por ? 64 : 110, sw = por ? 220 : 220;
    kBox(g, sx - sw / 2 - 8, sy - 18, sw + 16, 36, dk ? '#3b3528' : '#efe6cf', { r: 3 });
    for (let v = -60; v <= 60; v += 5) { const x = sx + v / 60 * sw / 2, big = v % 20 === 0; D.line(g, x, sy - 18, x, sy - 18 + (big ? 12 : 7), dk ? '#e6dcc4' : '#3b3528', 1); if (big) D.text(g, String(v), x, sy + 12, { size: 9.5, align: 'center', color: dk ? '#e6dcc4' : '#3b3528', noClamp: true }); }
    const spx = sx + clamp(s.sp, -62, 62) / 60 * sw / 2;
    kGlow(g, spx, sy - 6, 16, '#ffd25a', 0.9); D.rect(g, spx - 1.5, sy - 16, 3, 18, '#fff3c0');
    /* ランプの光：ランプ → 鏡 → 目盛り */
    const lpx = sx - sw / 2 - 30, lpy = sy + 30;
    kMetal(g, lpx - 8, lpy - 8, 16, 22, '#6b7178', { r: 3 }); kGlow(g, lpx, lpy - 10, 12, '#ffcf6a', 0.8);
    g.save(); g.strokeStyle = 'rgba(255,210,90,0.35)'; g.lineWidth = 2; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(lpx, lpy - 8); g.lineTo(gx, gyy + 30); g.lineTo(spx, sy + 2); g.stroke(); g.restore();
    hv.end();
    const fs = hv.fs, SX = hv.SX, SY = hv.SY;
    kLabel(g, '金箔（ガラスにはる）', SX(mx), SY(ly - 16) - 4, { size: fs, weight: 700, align: 'center' });
    kLabel(g, `電磁石 ${fmtFix(p.B, 2)} T`, SX(mx + R) + 4, SY(my + R * 0.75), { size: fs });
    kLabel(g, 'ブンゼン電池', SX(bx + 42), SY(ty + 14) + fs + 4, { size: fs, align: 'center' });
    kLabel(g, 'トムソン検流計', SX(gx), SY(ty + 14) + fs + 4, { size: fs, align: 'center' });
    kLabel(g, `光点 ${fmtFix(s.sp, 1)} mm → ホール電圧 ${fmtFix(s.V, 0)} μV`, SX(sx), SY(sy - 18) - 10, { size: fs + 0.5, weight: 800, align: 'center' });
  },
  readouts(s, p) {
    return [
      { label: '磁束密度', sym: 'B', v: p.B * (p.rev ? -1 : 1), unit: 'T', digits: 2 },
      { label: '光点の動き', v: s.sp, unit: 'mm', digits: 1 },
      { label: 'ホール電圧（上のふち − 下のふち）', sym: 'V_H', v: s.V, unit: 'μV', sig: 3 },
    ];
  },
  readNote: `金箔の厚さ 0.1 μm、金のホール係数 −7.2×10⁻¹¹ m³/C として計算しています。検流計は 1 μV で光点が ${HALL.gal} mm 動くように調整してあります。`,
  series: [{ key: 'V', label: 'ホール電圧', sym: 'V_H', unit: 'μV', get: s => s.V }],
});
defineHistory({
  id: 'H-33', sim: H_HALL, minRows: 3,
  columns: [
    { key: 'B', label: '磁束密度', sym: 'B', unit: 'T', get: (s, p) => p.B * (p.rev ? -1 : 1), digits: 2 },
    { key: 'VH', label: 'ホール電圧（上 − 下）', sym: 'V_H', unit: 'μV', get: s => s.V, sig: 3 },
    { key: 'I', label: '電流', sym: 'I', unit: 'A', get: (s, p) => p.I, digits: 2 },
  ],
  graph: { mode: 'table', table: { x: 'B', y: 'VH', fit: 'prop' } },
  steps: {
    q: '<p>電流が流れている導体に磁場をかけると、電流そのものが横へ押されるのでしょうか。それとも導線（物体）だけが押されるのでしょうか。</p>',
    apparatus: '<p>アメリカの大学院生ホールは 1879 年、ガラスの板にはったうすい金箔に、ブンゼン電池から電流を流し、強い電磁石の磁極の間に置きました。</p><p>金箔の上下のふちには細い導線をつなぎ、とても感度のよいトムソン検流計（鏡つき）につなぎました。鏡に当てたランプの光が目盛りの上を動くので、ごく小さな電圧も読み取れます。</p>',
    measure: '<ol><li>磁束密度を 0 にして、光点が 0 にあることを確かめる</li><li>0.2、0.4、0.6、0.8 T にして、光点が落ち着いたら「いまの値を記録」</li><li>電磁石の向きを逆にして、光点の動く向きを確かめる</li></ol>',
    analyze: '<p>横軸に磁束密度、縦軸にホール電圧をとります。原点を通る直線になるでしょうか。電圧が μV（100 万分の 1 V）ほどしかないことにも注目しましょう。</p>',
    conclude: '<p>磁場をかけると、金箔の上下のふちの間に、磁束密度に比例する電圧が生まれました（ホール効果）。磁場は導線だけでなく、中を流れる電気そのものを横へ押していたのです。</p><p>電流を右向き、磁場を手前向きにすると、金では上のふちが高い電位になりました。正の電気が右へ動いているなら上のふちは低くなるはずなので、電気を運んでいるのは負の粒子で、左向きに動いているとわかります（電子が発見されるのは 18 年後）。電圧が小さいのは、金属では電気を運ぶ粒子の数がとても多いためです。今では、電子の少ない半導体を使ったホール素子が、磁場のセンサーとして広く使われています。</p>',
  },
  result: (rows, fit) => {
    if (!fit) return '';
    const I = rows[rows.length - 1].I, RH = -fit.a * 1e-6 * HALL.t / I;   // V_H（上 − 下）＝ −R_H I B／t
    return `<p>傾き <b>${fmt(fit.a, 3)}</b> μV/T → ホール係数 R<sub>H</sub> ≈ ${fmt(RH, 3)} m³/C（金：−7.2×10⁻¹¹）</p><p>電気を運ぶ粒子の数 n ＝ 1／(|R<sub>H</sub>| e) ≈ <b>${fmt(1 / (Math.abs(RH) * 1.602e-19), 3)}</b> 個/m³</p>`;
  },
});


/* ---------- H-12 ジュールの羽根車（1845〜1850）：木わくの滑車、木の巻き胴、ふたから差しこんだ温度計 ---------- */
SIMS['H-joule'].draw = function (g, s, p, st) {
  st.paper({ world: false });
  const dk = Theme.dark, t = s.t;
  const wood = dk ? '#7a5636' : '#a0703f', woodD = mixHex(wood, '#000000', 0.3), cu = '#c27a4a', brass = '#b8a26a';
  const hv = hvBegin(g, st, { VW: 820, VH: 540 }, { VW: 540, VH: 600 });
  const V = hv.V, por = hv.por, cx = V.VW / 2;
  const floorY = V.VH - 26;
  kFloor(g, -200, floorY, V.VW + 200, { d: 10 });
  /* 木の台（容器をのせる） */
  const vw = por ? 150 : 190, vh = por ? 130 : 150, stoolT = floorY - 90, vy = stoolT - vh;
  kMetal(g, cx - vw / 2 - 20, stoolT, vw + 40, 14, wood, { r: 2 });
  for (const dx of [-vw / 2 - 6, vw / 2 - 6]) kMetal(g, cx + dx, stoolT + 14, 12, floorY - stoolT - 14, woodD, { vert: true, r: 1 });
  /* 銅の容器（手前を切り取って中を見せる） */
  const lidY = vy - 8;
  kMetal(g, cx - vw / 2 - 8, vy - 4, vw + 16, vh + 8, cu, { r: 6 });
  g.save(); rrPath(g, cx - vw / 2 + 4, vy + 6, vw - 8, vh - 12, 4); g.fillStyle = dk ? '#1f2a33' : '#eef3f6'; g.fill(); g.restore();
  const wTop = vy + 18;
  g.save(); rrPath(g, cx - vw / 2 + 4, wTop, vw - 8, vy + vh - 6 - wTop, 4); g.fillStyle = rgba(C('water'), 0.62); g.fill(); g.restore();
  D.line(g, cx - vw / 2 + 6, wTop, cx + vw / 2 - 6, wTop, rgba('#ffffff', 0.7), 1.4);
  /* 動かない仕切り板（水が全体で回らないように）と、回る羽根 */
  for (const yy of [0.32, 0.56, 0.8]) for (const sg of [-1, 1]) kMetal(g, cx + sg * (vw / 2 - 4) - (sg > 0 ? 22 : 0), vy + vh * yy - 3, 22, 6, brass, { r: 1 });
  kMetal(g, cx - 3, lidY - 40, 6, vh + 36, '#6f7780', { vert: true, r: 1 });
  for (let k = 0; k < 4; k++) {
    const a = s.ang * 3 + k * Math.PI / 4, yy = vy + vh * (0.2 + k * 0.2), dx = Math.cos(a) * (vw / 2 - 30);
    g.save(); g.lineCap = 'butt'; g.strokeStyle = Math.sin(a) > 0 ? brass : mixHex(brass, '#000000', 0.25); g.lineWidth = 7; g.beginPath(); g.moveTo(cx - dx, yy); g.lineTo(cx + dx, yy); g.stroke(); g.restore();
  }
  /* ふた */
  kMetal(g, cx - vw / 2 - 12, lidY, vw + 24, 10, mixHex(cu, '#000000', 0.15), { r: 3 });
  /* 木の巻き胴（ここに 2 本の糸を巻く。おもりを巻き上げるときは、ピンを抜いて羽根車から外す） */
  const drumY = lidY - 52, drumW = 80;
  kMetal(g, cx - drumW / 2, drumY - 12, drumW, 24, wood, { r: 6 });
  for (let k = 0; k < 6; k++) { const u = ((s.ang * 2 + k / 6) % 1) * drumW; D.line(g, cx - drumW / 2 + u, drumY - 12, cx - drumW / 2 + u, drumY + 12, rgba('#000000', 0.18), 1); }
  /* 滑車をのせた木わく（左右） */
  const px = [por ? 64 : 120, V.VW - (por ? 64 : 120)], py = por ? 110 : 96, pr = 20;
    for (const x of px) {
    const out = x < cx ? -1 : 1;
    kMetal(g, x - out * 24 - 6, py - 6, 12, floorY - py + 6, woodD, { vert: true, r: 1 });   // 柱
    kMetal(g, x - out * 24 - 22, floorY - 10, 44, 10, wood, { r: 2 });
    { const postX = x - out * 24; kMetal(g, Math.min(postX, x) - 4, py - 4, Math.abs(postX - x) + 8, 8, wood, { r: 2 }); }   // 腕
    g.save(); g.translate(x, py); g.rotate(-out * s.ang * 6);
    D.circle(g, 0, 0, pr, dk ? '#9aa3ab' : '#c9ced3', '#4b535a', 1.6);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; D.line(g, 0, 0, Math.cos(a) * (pr - 3), Math.sin(a) * (pr - 3), '#4b535a', 1.6); }
    g.restore();
    D.circle(g, x, py, 3.5, '#4b535a');
    /* 糸：巻き胴 → 滑車の上 → まっすぐ下へ */
    D.line(g, cx + out * drumW / 2, drumY, x - out * 2, py - pr, C('ink-2'), 1.3);
  }
  /* おもり（鉛）。上から下まで落ちる */
  const wbox = por ? 34 : 40, top = py + 40, bottom = floorY - wbox - 30, wy = bottom - (bottom - top) * (s.y / p.hh);
  for (const x of px) {
    const out = x < cx ? -1 : 1, sx = x + out * pr;
    D.line(g, sx, py, sx, wy, C('ink-2'), 1.3);
    kMetal(g, sx - wbox / 2, wy, wbox, wbox * 1.15, '#6f7780', { r: 4 });
    D.circle(g, sx, wy - 2, 3, null, C('ink-2'), 1.2);
  }
  /* 落ちる高さを測る木の物さし（左のおもりの横） */
  const rx = px[0] + pr + wbox / 2 + 10;
  kMetal(g, rx, top, 10, bottom + wbox * 1.15 - top, dk ? '#c8b98a' : '#efe2c0', { vert: true, r: 1 });
  for (let k = 0; k <= 10; k++) { const yy = top + (bottom + wbox * 1.15 - top) * k / 10; D.line(g, rx, yy, rx + (k % 5 ? 4 : 8), yy, '#5a4a2a', 1); }
  /* 温度計：ふたの穴から水の中へ差しこむ。目盛りは右に拡大して示す（0.05 ℃ ごと） */
  const tx = cx + vw / 2 - 26, tT = lidY - 46, tB = vy + vh - 26;
  kGlass(g, tx - 4, tT, 8, tB - tT, 4);
  g.save(); rrPath(g, tx - 1.6, tT + 10, 3.2, tB - tT - 10, 1.6); g.fillStyle = '#9aa3ab'; g.fill(); g.restore();
  kBall(g, tx, tB + 3, 6, '#9aa3ab');
  const ix = cx + vw / 2 + (por ? 18 : 40), iw = por ? 62 : 74, iT = drumY + 6, iB = stoolT - 6;
  const sc0 = iT + 18, sc1 = iB - 18, TY = T => sc1 - (sc1 - sc0) * clamp((T - 15) / 0.6, 0, 1.02);
  g.save(); g.setLineDash([3, 3]); g.strokeStyle = rgba(C('ink-3'), 0.9); g.lineWidth = 1; g.beginPath(); g.moveTo(tx + 5, tT + 6); g.lineTo(ix, iT + 4); g.stroke(); g.restore();
  g.save(); rrPath(g, ix, iT, iw, iB - iT, 6); g.fillStyle = rgba(C('sheet'), 0.95); g.fill(); g.strokeStyle = rgba(C('ink-3'), 0.8); g.lineWidth = 1.2; g.stroke(); g.restore();
  const gx2 = ix + 18;
  kGlass(g, gx2 - 5, sc0 - 10, 10, sc1 - sc0 + 20, 5);
  g.save(); rrPath(g, gx2 - 2, TY(s.T), 4, sc1 + 10 - TY(s.T), 2); g.fillStyle = '#7d868e'; g.fill(); g.restore();
  for (let k = 0; k <= 12; k++) { const yy = TY(15 + k * 0.05); D.line(g, gx2 + 6, yy, gx2 + (k % 2 ? 10 : 15), yy, C('ink-2'), 1); }
  hv.end();
  const fs = hv.fs, SX = hv.SX, SY = hv.SY;
  for (let k = 0; k <= 6; k++) { const T = 15 + k * 0.1; D.text(g, fmtFix(T, 1), SX(gx2 + 17), SY(TY(T)) + 4, { size: fs - 2, color: C('ink-2') }); }
  D.text(g, '温度計（拡大）', SX(ix + iw / 2), SY(iT) - 6, { size: fs - 1.5, align: 'center', color: C('ink-2') });
  D.text(g, `${fmtFix(s.T, 3)} ℃`, 14, 46, { size: 20, weight: 800, color: C('q-heat') });
  kLabel(g, '銅の容器と羽根車', SX(cx), SY(stoolT) + fs + 6, { size: fs, align: 'center' });
  kLabel(g, `おもり ${fmt(p.M, 3)} kg × 2`, SX(px[1]), SY(floorY) - 8, { size: fs, weight: 700, align: 'center' });
  kLabel(g, `${fmt(p.hh, 2)} m 落とす`, SX(rx + 14), SY((top + bottom) / 2), { size: fs, color: C('q-force') });
  kLabel(g, '巻き胴', SX(cx), SY(drumY - 12) - 6, { size: fs - 1, align: 'center' });
  D.text(g, `水温　落とした回数 ${s.n} 回`, 14, 20, { size: 12.5, weight: 700, color: C('ink-2') });
};


/* ---------- H-04 マクデブルクの半球（1654／1657）：両側から馬に引かせる ---------- */
/* 馬（右向きの横顔、足もとが原点）。ph は歩きの位相 */
function hvHorse(g, x, y, sc, dir, ph, col, pull = 0) {
  const dk = Theme.dark;
  g.save(); g.translate(x, y); g.scale(dir * sc, sc); g.rotate(-pull * 0.12);
  g.save(); g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(0, 0, 40, 5, 0, 0, TAU); g.fill(); g.restore();
  const dark = mixHex(col, '#000000', 0.45), hoof = '#2b211a';
  const leg = (hx, hy, sw, far) => {
    const a1 = sw * 0.45 - pull * 0.35, kx = hx + Math.sin(a1) * 13, ky = hy + Math.cos(a1) * 13;
    const a2 = sw > 0 ? a1 - 0.5 * sw : a1 * 0.3, fx = kx + Math.sin(a2) * 12, fy = Math.min(-1, ky + Math.cos(a2) * 12);
    g.strokeStyle = far ? dark : mixHex(col, '#000000', 0.15); g.lineCap = 'round';
    g.lineWidth = 7; g.beginPath(); g.moveTo(hx, hy - 4); g.lineTo(kx, ky); g.stroke();
    g.lineWidth = 3.6; g.beginPath(); g.moveTo(kx, ky); g.lineTo(fx, fy); g.stroke();
    g.fillStyle = hoof; g.fillRect(fx - 2.6, fy - 1, 5.6, 3.2);
  };
  const s1 = Math.sin(ph), s2 = Math.sin(ph + Math.PI);
  leg(-26, -24, s2, true); leg(18, -24, s1, true);
  g.strokeStyle = dark; g.lineWidth = 5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-34, -42); g.bezierCurveTo(-46, -38, -46, -22, -42 + s1 * 2, -12); g.stroke();
  const gr = g.createLinearGradient(0, -78, 0, -18); gr.addColorStop(0, mixHex(col, '#ffffff', 0.15)); gr.addColorStop(1, mixHex(col, '#000000', 0.25));
  g.fillStyle = gr; g.beginPath();
  g.moveTo(-34, -44); g.bezierCurveTo(-20, -50, 8, -49, 20, -47);
  g.bezierCurveTo(27, -54, 33, -66, 40, -74); g.lineTo(46, -77);
  g.bezierCurveTo(52, -72, 58, -63, 62, -56); g.bezierCurveTo(62, -52, 59, -50, 56, -51);
  g.bezierCurveTo(51, -53, 46, -56, 42, -59); g.bezierCurveTo(38, -51, 35, -42, 30, -34);
  g.bezierCurveTo(28, -27, 24, -22, 18, -22); g.bezierCurveTo(2, -19, -16, -19, -26, -23);
  g.bezierCurveTo(-36, -26, -40, -36, -34, -44); g.closePath(); g.fill();
  g.strokeStyle = dark; g.lineWidth = 4; g.beginPath(); g.moveTo(22, -50); g.bezierCurveTo(28, -57, 34, -67, 41, -75); g.stroke();
  g.fillStyle = dark; g.beginPath(); g.moveTo(43, -76); g.lineTo(44, -84); g.lineTo(48, -76); g.fill();
  D.circle(g, 48, -68, 1.6, '#16100b');
  g.strokeStyle = dk ? '#2a2a2a' : '#3a2f26'; g.lineWidth = 3.5; g.beginPath(); g.ellipse(26, -46, 4, 11, -0.5, 0, TAU); g.stroke();
  leg(-20, -24, s1, false); leg(24, -24, s2, false);
  g.restore();
}
(() => {
  const M = SIMS['H-magde']; if (!M) return;
  M.params = M.params.concat([{ key: 'nh', label: '片側の馬の数', sym: 'n', unit: '頭', min: 1, max: 12, step: 1, value: 8 }]);
  M.actions = M.actions.concat([{ label: '馬に引かせる', run: (s, p, r) => { s.pull = 1; s.pt = 0; s.sep = 0; r.setPlaying(true); } }]);
  const oldInit = M.init, oldUp = M.update;
  M.init = function (p, r) { return Object.assign(oldInit.call(this, p, r), { pull: 0, pt: 0, sep: 0, sepV: 0, walk: 0 }); };
  M.update = function (s, p, dt, r) {
    oldUp.call(this, s, p, dt, r);
    if (s.pull) {
      s.pt += dt; s.walk += dt * (s.sep > 0 ? 9 : 2.5);
      const Fh = 1000 * p.nh, F = h4F(p);
      if (s.sep === 0 && s.pt > 1.2 && Fh > F) s.sep = 0.001;
      if (s.sep > 0) { s.sepV += dt * 4; s.sep += s.sepV * dt; if (s.sep > 2.6) { s.pull = 0; s.sepV = 0; } }
      if (s.sep === 0 && s.pt > 6) s.pull = 0;   // 引き離せないまま、馬を休ませる
    }
  };
  M.draw = function (g, s, p, st) {
    st.paper({ world: false });
    const dk = Theme.dark, F = h4F(p), Fh = 1000 * p.nh, cu = dk ? '#c98a55' : '#a8683a';
    const hv = hvBegin(g, st, { VW: 1100, VH: 420, y0: 20 }, { VW: 900, VH: 420, y0: 20 });
    const V = hv.V, por = hv.por;
    /* 地面（レーゲンスブルクの広場） */
    const gy = por ? 440 : 380;
    D.rect(g, -400, gy - 20, V.VW + 800, V.VH - gy + 400, dk ? 'rgba(120,110,90,0.25)' : 'rgba(200,185,150,0.35)');
    D.line(g, -400, gy - 20, V.VW + 800, gy - 20, rgba(C('ink-3'), 0.4), 1);
    /* 半球（大きさは 2 倍に描く） */
    const cx = V.VW / 2, cy = gy - 90, R = 70 * (0.45 + 0.55 * (p.r - 0.1) / 0.25) + 20;
    const sep = s.sep * 60, tug = s.pull && s.sep === 0 ? 2 + Math.sin(s.pt * 20) : 0;
    for (const sg of [-1, 1]) {
      const ox = cx + sg * (sep + tug);
      g.save(); const gg = g.createRadialGradient(ox - sg * R * 0.3 - 10, cy - R * 0.4, 6, ox, cy, R); gg.addColorStop(0, mixHex(cu, '#ffffff', 0.4)); gg.addColorStop(1, mixHex(cu, '#000000', 0.25));
      g.fillStyle = gg; g.beginPath(); g.arc(ox, cy, R, sg < 0 ? Math.PI / 2 : -Math.PI / 2, sg < 0 ? Math.PI * 1.5 : Math.PI / 2); g.closePath(); g.fill(); g.restore();
      kMetal(g, ox + (sg < 0 ? -7 : 1), cy - R - 8, 6, 2 * R + 16, mixHex(cu, '#000000', 0.2), { vert: true, r: 2 });
      D.line(g, ox + sg * R, cy, ox + sg * (R + 14), cy, '#3a3f45', 4);
      D.circle(g, ox + sg * (R + 24), cy, 10, null, '#3a3f45', 4);
    }
    /* 空気を抜く口（コック） */
    kMetal(g, cx + sep + tug + R * 0.3, cy - R - 20, 10, 16, '#c9a24a', { vert: true, r: 2 });
    /* 両側の馬のチーム：2 頭ずつ横に並べて縦につなぎ、1 本の太い綱で半球の輪を引く（1672 年の本の図にならう） */
    const hsc = por ? 0.62 : 0.76, avail = V.VW / 2 - R - 34 - 50;
    const cols = ['#8b5a34', '#5b3a24', '#a37a52', '#6e4a2e'];
    const pairs = Math.ceil(p.nh / 2), sp = Math.min(100 * hsc * 1.08, (avail - 60 - 70 * hsc) / Math.max(1, pairs - 1));
    for (const sg of [-1, 1]) {
      const ringX = cx + sg * (sep + tug + R + 34), pull = s.pull ? (s.sep > 0 ? 0.3 : 1) : 0, off = s.sep > 0 ? s.sep * 30 : 0;
      const hitchY = gy - 4 - 44 * hsc, x0 = ringX + sg * (60 + off), x1 = x0 + sg * (pairs - 1) * sp;
      /* 太い綱：輪 → 先頭の組の首輪の高さ → 最後の組まで */
      g.save(); g.lineCap = 'round'; g.strokeStyle = dk ? '#c8b48a' : '#7a5a30'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(ringX, cy); g.lineTo(x0 - sg * 30 * hsc, hitchY); g.lineTo(x1 + sg * 10 * hsc, hitchY); g.stroke(); g.restore();
      for (let j = pairs - 1; j >= 0; j--) {
        const hx = x0 + sg * j * sp;
        for (const far of [1, 0]) {
          const k = j * 2 + (far ? 1 : 0); if (k >= p.nh) continue;
          const yy = gy - 4 - (far ? 14 : 0), xx = hx + sg * (far ? 8 : 0);
          hvHorse(g, xx, yy, hsc * (far ? 0.94 : 1), sg, s.walk * 2 + k * 1.3, cols[(k + (sg > 0 ? 1 : 0)) % 4], pull);
        }
        /* 組をつなぐ引き綱 */
        D.line(g, hx + sg * 26 * hsc, hitchY + 2, hx + sg * 26 * hsc, gy - 4 - 34 * hsc, dk ? '#c8b48a' : '#7a5a30', 1.6);
      }
    }
    hv.end();
    const fs = hv.fs, SX = hv.SX, SY = hv.SY;
    const sepd = s.sep > 0;
    nvChip(g, 14, 22, `引き離すのに必要な力 ${F >= 1000 ? fmt(F / 1000, 3) + ' kN' : fmt(F, 3) + ' N'}`, C('q-force'), { size: 12.5 });
    nvChip(g, 14, 50, `馬の力 ${p.nh} 頭 × 1000 N ＝ ${fmt(Fh / 1000, 3)} kN（片側）`, '#8a5a2e', { size: 12 });
    if (s.pull || sepd) kLabel(g, sepd ? 'はずれた！' : '引いても、はずれない', SX(cx), SY(cy - R) - 16, { size: fs + 2, weight: 800, align: 'center', color: sepd ? '#2f9e44' : C('q-force') });
    kLabel(g, `中の気圧 ${fmtFix(p.pin, 1)} kPa`, SX(cx), SY(cy + R) + fs + 10, { size: fs, weight: 700, align: 'center' });
    D.text(g, '半球は 2 倍、馬は小さめに描いています', st.w - 10, st.h - 8, { size: 10.5, align: 'right', color: C('ink-2') });
  };
  const old = HISTORY_MODS['H-04'];
  if (old && old.steps) old.steps.apparatus = '<p>マクデブルク市長のゲーリケは、自分で考えた排気ポンプで容器の空気を抜く実験を、1654 年にレーゲンスブルクの帝国議会で見せました。その後マクデブルクで、銅の半球 2 つを合わせた球（直径約 50 cm）の空気を抜き、両側から 8 頭ずつの馬に引かせても、半球は離れませんでした（1656 年。1657 年にショットの本で紹介され、1672 年のゲーリケの著書に図があります）。</p><p>空気を入れるコックを開くと、半球は手で簡単にはずれました。</p>';
})();


/* ---------- H-32 メルデの実験（1859）：おんさにつないだ糸 ---------- */
const H_MELDE = defineSim(Object.assign({}, SIMS['W-03'], {
  id: 'H-melde', title: 'メルデのおんさと糸',
  params: SIMS['W-03'].params.map(q => q.key === 'f' ? Object.assign({}, q, { label: 'おんさの振動数' }) : q),
  draw(g, s, p, st) {
    { const xr = 2.17, need = xr * (st.h - 46) / Math.max(1, st.w - 32), yc = -0.15, yr = Math.max(0.8, Math.min(need, 1.6)); st.fit(-0.42, 1.75, yc - yr / 2, yc + yr / 2, { l: 16, r: 16, t: 30, b: 16 }); }
    st.paper(); st.cellNote();
    const w = w3Wave(p), Om = TAU * 1.2 * s.t;
    const x0 = st.X(0), x1 = st.X(p.L), y0 = st.Y(0), N = 240;
    /* 机 */
    const ty = y0 + 52;
    g.save(); rrPath(g, x0 - 70, ty, x1 + 30 - (x0 - 70), 12, 3); const tg = g.createLinearGradient(0, ty, 0, ty + 12); tg.addColorStop(0, '#e2bf8e'); tg.addColorStop(1, '#a87a46'); g.fillStyle = tg; g.fill(); g.restore();
    /* おんさ（電磁石で振動を続けさせる）。上の歯の先に糸を結ぶ */
    const fl = Math.min(st.L(0.3), x0 - 40), vib = Math.sin(TAU * 1.2 * s.t * 8) * 1.6, gap2 = 18;
    const steel = Theme.dark ? '#aab4bd' : '#8d979f', ux = x0 - fl;
    /* 台と、おんさをはさむ金具 */
    kMetal(g, ux - 36, y0 - 6, 14, ty - y0 + 6, Theme.dark ? '#6e4f33' : '#9a6b3c', { vert: true, r: 2 });
    kMetal(g, ux - 40, y0 + gap2 / 2 - 7, 30, 14, '#5b6670', { r: 3 });
    /* 柄・曲がり・2 本の歯 */
    g.save(); g.lineCap = 'round'; g.strokeStyle = steel; g.lineWidth = 7;
    g.beginPath(); g.moveTo(ux - 24, y0 + gap2 / 2); g.lineTo(ux - 8, y0 + gap2 / 2); g.stroke();
    g.beginPath(); g.moveTo(x0, y0 + vib); g.lineTo(ux + 8, y0 + vib * 0.3); g.arc(ux + 8, y0 + gap2 / 2, gap2 / 2, -Math.PI / 2, Math.PI / 2, true); g.lineTo(x0, y0 + gap2 - vib); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x0 - 4, y0 - 2 + vib); g.lineTo(ux + 10, y0 - 2 + vib * 0.3); g.stroke();
    g.restore();
    /* 歯の間の電磁石と、電池（ブンゼン電池）への導線 */
    const ex = ux + fl * 0.55;
    kMetal(g, ex - 10, y0 + 4, 20, gap2 - 8, '#6b4a2a', { r: 2 });
    for (let k = 0; k < 4; k++) D.line(g, ex - 8 + k * 5, y0 + 4, ex - 8 + k * 5, y0 + gap2 - 4, '#c8783a', 1.4);
    const bxC = ux - 20, byC = ty - 34;
    kGlass(g, bxC - 14, byC, 28, 34, 4, { fill: Theme.dark ? 'rgba(90,120,150,0.4)' : 'rgba(170,200,220,0.7)' });
    kMetal(g, bxC - 4, byC - 8, 8, 20, '#4a4f55', { vert: true, r: 1 });
    kWire(g, [[ex - 4, y0 + gap2 - 4], [ex - 4, ty - 6], [bxC + 10, ty - 6], [bxC + 10, byC + 2]], '#c8783a', 1.4);
    kWire(g, [[ex + 4, y0 + gap2 - 4], [ex + 4, ty - 14], [bxC, ty - 14], [bxC, byC - 8]], '#c8783a', 1.4);
    kLabel(g, `おんさ ${p.f} Hz`, (ux + x0) / 2, y0 - 16, { size: 11, weight: 700, align: 'center' });
    /* 滑車（机の端）とおもり */
    D.line(g, x1 + 8, y0 + 8, x1 + 8, ty, '#7a828a', 3);
    g.save(); g.translate(x1 + 8, y0 + 8); g.rotate(s.t); D.circle(g, 0, 0, 10, '#d9dde1', '#4b535a', 1.4); for (let k = 0; k < 3; k++) { const a = k * TAU / 3; D.line(g, 0, 0, Math.cos(a) * 8, Math.sin(a) * 8, '#4b535a', 1.4); } g.restore();
    D.circle(g, x1 + 8, y0 + 8, 2.5, '#4b535a');
    const wy = st.Y(-0.42);
    D.line(g, x1 + 18, y0 + 8, x1 + 18, wy, '#6b5a3a', 1.2);
    const nW = Math.max(1, Math.min(6, Math.round(p.M / 0.1)));
    for (let k = 0; k < nW; k++) kMetal(g, x1 + 4, wy + 4 + k * 7, 28, 6, '#5b6670', { r: 2, vert: false });
    D.line(g, x1 + 18, wy, x1 + 18, wy + 4, '#6b5a3a', 1.2);
    D.text(g, `${fmt(p.M, 2)} kg`, x1 + 38, wy + 4 + nW * 3.5 + 4, { size: 11, weight: 700 });
    /* 弦のふれ幅（残像のように淡くぬる）と、いまの弦 */
    const env = []; for (let i = 0; i <= N; i++) { const x = p.L * i / N, c = w.amp(x); env.push([st.X(x), Math.min(st.L(0.18), st.L(Math.hypot(c.re, c.im) * 5))]); }
    g.save(); g.beginPath(); env.forEach(([X, a], i) => (i ? g.lineTo(X, y0 - a) : g.moveTo(X, y0 - a))); for (let i = env.length - 1; i >= 0; i--) g.lineTo(env[i][0], y0 + env[i][1]); g.closePath();
    const eg = g.createLinearGradient(0, y0 - st.L(0.18), 0, y0 + st.L(0.18)); eg.addColorStop(0, rgba('#7fa8e8', 0.08)); eg.addColorStop(0.5, rgba('#7fa8e8', 0.35)); eg.addColorStop(1, rgba('#7fa8e8', 0.08)); g.fillStyle = eg; g.fill(); g.restore();
    g.save(); g.lineCap = 'round';
    for (const [lw, col] of [[3.4, 'rgba(0,0,0,0.15)'], [2, '#c0392b']]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath();
      for (let i = 0; i <= N; i++) { const x = p.L * i / N, c = w.amp(x), y = (c.re * Math.cos(Om) - c.im * Math.sin(Om)) * 5; const X = st.X(x), Y = st.Y(clamp(y, -0.18, 0.18)) + (lw > 3 ? 1.5 : 0); i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke(); }
    g.restore();
    /* 定常波のときは、節と腹に印 */
    { const nn = 2 * p.L / w.lam, m = Math.round(nn);
      if (Math.abs(nn - m) < 0.06 && m >= 1) for (let k = 0; k <= m; k++) { const X = st.X(p.L * k / m); D.circle(g, X, y0, 4, C('sheet'), '#2f6fd8', 1.6); if (k < m) { const Xa = st.X(p.L * (k + 0.5) / m); D.text(g, '腹', Xa, y0 - Math.min(st.L(0.18), 40) - 8, { size: 10.5, align: 'center', color: '#c0392b', weight: 700 }); } D.text(g, '節', X, y0 + 20, { size: 10.5, align: 'center', color: '#2f6fd8', weight: 700 }); } }
    /* 長さ L */
    D.line(g, x0, ty - 10, x1, ty - 10, C('ink-2'), 1); D.line(g, x0, ty - 14, x0, ty - 6, C('ink-2'), 1); D.line(g, x1, ty - 14, x1, ty - 6, C('ink-2'), 1);
    kLabel(g, `L ＝ ${fmt(p.L, 3)} m`, (x0 + x1) / 2, ty - 6, { size: 11, align: 'center', color: C('ink') });
    const n = 2 * p.L / w.lam;
    if (Math.abs(n - Math.round(n)) < 0.06 && Math.round(n) >= 1) nvChip(g, 14, 24, `腹が ${Math.round(n)} 個の定常波`, '#2f9e44', { size: 12.5 });
  },}));
(() => {
  const old = HISTORY_MODS['H-32'];
  if (old) defineHistory(Object.assign({}, old, {
    sim: H_MELDE,
    steps: Object.assign({}, old.steps, {
      apparatus: '<p>メルデは 1859 年、大きなおんさの歯の先に糸を結び、糸を滑車にかけて、先につるしたおもりで張りました。おんさは、歯の間の電磁石に電池から電流を流して、ずっと振動させておきます。</p><p>ここでは振動数 100 Hz のおんさを使い、おもりの質量を変えて、糸が大きく振動する（共振する）ところを探します。</p>',
    }),
  }));
})();


/* ---------- H-10 エルステッドの実験（1820）：南北に張った導線と、その下の方位磁針 ---------- */
const OE_BE = 3e-5;   // 地球の磁場の水平成分〔T〕
const oeAng = p => {   // 磁針の N 極の振れ（東向きを正）〔°〕
  const B = 2e-7 * p.I / (p.h / 100), sgn = (p.dir === 'sn' ? 1 : -1) * (p.pos === 'above' ? -1 : 1);
  return Math.atan2(sgn * B, OE_BE) / DEG;
};
const H_OERSTED = defineSim({
  id: 'H-oersted', title: 'エルステッドの導線と方位磁針', timeUnit: 's', dt: 1 / 60, speeds: [1], clockDigits: 0, tools: [],
  params: [
    { key: 'I', label: '電流', sym: 'I', unit: 'A', min: 0, max: 10, step: 0.5, value: 2 },
    { key: 'h', label: '導線と磁針の距離', sym: 'r', unit: 'cm', min: 2, max: 8, step: 0.5, value: 4 },
    { key: 'dir', label: '電流の向き', type: 'seg', value: 'sn', options: [{ label: '南 → 北', value: 'sn' }, { label: '北 → 南', value: 'ns' }] },
    { key: 'pos', label: '導線の位置', type: 'seg', value: 'above', options: [{ label: '磁針の上', value: 'above' }, { label: '磁針の下', value: 'below' }] },
  ],
  init() { return { a: 0, w: 0 }; },
  update(s, p, dt) { const tgt = oeAng(p); s.w += ((tgt - s.a) * 30 - s.w * 3) * dt; s.a += s.w * dt; },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const dk = Theme.dark, cu = '#c8783a', t = s.t;
    const hv = hvBegin(g, st, { VW: 720, VH: 420, y0: 110 }, { VW: 460, VH: 420, y0: 160 });
    const por = hv.por;
    /* 斜め上から見た机：x 東、y 北、z 上 */
    const cx = por ? 262 : 360, cy = por ? 400 : 380, xl = por ? -185 : -280, xr = por ? 110 : 230;
    const P = (x, y, z = 0) => [cx + x + y * 0.42, cy - y * 0.5 - z];
    const tbl = [P(xl, -160), P(xr, -160), P(xr, 180), P(xl, 180)];
    g.save(); g.beginPath(); tbl.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
    g.fillStyle = dk ? '#4a3a2a' : '#d9bf94'; g.fill(); g.strokeStyle = dk ? '#6e5a44' : '#a8875a'; g.lineWidth = 1.5; g.stroke(); g.restore();
    const [fx0, fy0] = P(xl, -160), [fx1, fy1] = P(xr, -160);
    D.rect(g, fx0, fy0, fx1 - fx0, 14, dk ? '#3a2d20' : '#b08a5a');
    /* 方角 */
    const [nx, ny] = P(xr - 40, 120); D.arrow(g, nx - 30 * 0.42, ny + 30 * 0.5, nx, ny, C('ink-2'), 1.6); D.text(g, '北', nx + 6, ny - 2, { size: 13, weight: 700, color: C('ink-2'), noClamp: true });
    /* ボルタの電堆（亜鉛と銅の円板を、塩水をしみこませた布をはさんで積む） */
    const [px, py] = P(xl + 50, 40);
    for (let k = 0; k < 18; k++) { const y = py - k * 6; g.save(); g.fillStyle = k % 3 === 0 ? '#b87333' : k % 3 === 1 ? '#9aa3ab' : (dk ? '#5a6b5a' : '#c8d2b8'); g.beginPath(); g.ellipse(px, y, 24, 8, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 0.8; g.stroke(); g.restore(); }
    for (const dx of [-26, 26]) kMetal(g, px + dx - 2, py - 116, 4, 118, dk ? '#8a6a48' : '#a0703f', { vert: true, r: 1 });
    /* 方位磁針（台つきの箱） */
    const hpx = p.h * 9;   // 1 cm を 9 px で描く
    const [mx, my] = P(0, 0);
    const ring = (r, z) => { g.beginPath(); for (let k = 0; k <= 48; k++) { const u = k / 48 * TAU, [x, y] = P(Math.sin(u) * r, Math.cos(u) * r, z); k ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); };
    g.save(); ring(92, -6); g.fillStyle = dk ? '#6e5a44' : '#a0703f'; g.fill(); ring(92, 0); g.fill(); g.restore();
    g.save(); ring(86, 2); g.fillStyle = dk ? '#2a2620' : '#f4efe4'; g.fill(); g.strokeStyle = '#8a7340'; g.lineWidth = 2; g.stroke(); g.restore();
    for (let d = 0; d < 360; d += 10) { const u = d * DEG, r1 = d % 90 ? 78 : 70; const [x0, y0] = P(Math.sin(u) * 84, Math.cos(u) * 84, 2), [x1, y1] = P(Math.sin(u) * r1, Math.cos(u) * r1, 2); D.line(g, x0, y0, x1, y1, '#6b5a30', 1); }
    /* 磁針（N 極は赤）。φ だけ東へ振れる */
    const a = s.a * DEG, L = 68, nxv = Math.sin(a) * L, nyv = Math.cos(a) * L;
    const [Nx, Ny] = P(nxv, nyv, 8), [Sx, Sy] = P(-nxv, -nyv, 8);
    g.save(); g.lineCap = 'round'; g.lineWidth = 6; g.strokeStyle = '#3a4048'; g.beginPath(); g.moveTo(mx, my - 8); g.lineTo(Sx, Sy); g.stroke(); g.strokeStyle = '#d23c2c'; g.beginPath(); g.moveTo(mx, my - 8); g.lineTo(Nx, Ny); g.stroke(); g.restore();
    D.circle(g, mx, my - 8, 3.5, '#c9a24a');
    /* 導線：南北に張る（磁針の上、または下）。両はしは木の支柱 */
    const zW = p.pos === 'above' ? hpx + 6 : -4, wy0 = -140, wy1 = 150;
    const drawWire = () => {
      const [ax, ay] = P(0, wy0, zW), [bx, by] = P(0, wy1, zW);
      g.save(); g.lineCap = 'round'; g.strokeStyle = 'rgba(0,0,0,0.15)'; g.lineWidth = 6; g.beginPath(); g.moveTo(ax, ay + 2); g.lineTo(bx, by + 2); g.stroke();
      g.strokeStyle = cu; g.lineWidth = 3.4; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); g.restore();
      if (p.I > 0) { const f = (t * 0.6) % 1, d = p.dir === 'sn' ? 1 : -1; for (let k = 0; k < 4; k++) { const u = (k + f) / 4, yy = d > 0 ? wy0 + (wy1 - wy0) * u : wy1 - (wy1 - wy0) * u, [ex, ey] = P(0, yy, zW), [fx, fy] = P(0, yy + d * 14, zW); D.arrow(g, ex, ey - 7, fx, fy - 7, '#a0522d', 1.6, 6); } }
    };
    for (const y of [wy0, wy1]) { const [sx, sy] = P(0, y); kMetal(g, sx - 4, sy - Math.max(zW, 0) - 14, 8, Math.max(zW, 0) + 14, dk ? '#8a6a48' : '#a0703f', { vert: true, r: 1 }); }
    if (p.pos === 'above') drawWire(); else { g.save(); g.globalAlpha = 0.55; drawWire(); g.restore(); }
    /* 電堆から導線の両はしへ */
    const [s0x, s0y] = P(0, wy0, zW), [s1x, s1y] = P(0, wy1, zW);
    const pxw = xl + 50, sn = p.dir === 'sn';
    const route = (top, endY) => {
      const side = top ? -30 : 30, ey = endY + (endY > 0 ? 14 : -14);
      return [top ? P(pxw - 24, 40, 104) : P(pxw + 24, 40, 6), P(pxw + side, 40, 2), P(pxw + side, ey, 0), P(-8, ey, 0), P(0, endY, zW)];
    };
    kWire(g, route(true, sn ? wy0 : wy1), cu, 1.8);
    kWire(g, route(false, sn ? wy1 : wy0), cu, 1.8);
    hv.end();
    const fs = hv.fs, SX = hv.SX, SY = hv.SY;
    kLabel(g, 'ボルタの電池', SX(px), SY(py - 116) - 10, { size: fs, weight: 700, align: 'center' });
    kLabel(g, `方位磁針の振れ φ ＝ ${fmtFix(Math.abs(s.a), 1)}°（${s.a > 0.05 ? '東' : s.a < -0.05 ? '西' : '北'}へ）`, st.w - 12, 22, { size: fs + 1, weight: 800, align: 'right', color: '#d23c2c' });
    kLabel(g, `導線 ${fmtFix(p.I, 1)} A、磁針の${p.pos === 'above' ? '上' : '下'} ${fmtFix(p.h, 1)} cm`, st.w - 12, 30 + fs + 4, { size: fs, align: 'right' });
  },
  readouts(s, p) {
    return [
      { label: '電流', sym: 'I', v: p.I, unit: 'A', digits: 1 },
      { label: '方位磁針の振れ（東向き正）', sym: 'φ', v: s.a, unit: '°', digits: 1 },
    ];
  },
  readNote: '地球の磁場の水平成分を 3×10⁻⁵ T（北向き）としています。磁針は、地球の磁場と電流の磁場を合わせた向きを指します。',
  series: [{ key: 'a', label: '磁針の振れ', sym: 'φ', unit: '°', get: s => s.a }],
});
(() => {
  const old = HISTORY_MODS['H-10'];
  if (old) defineHistory(Object.assign({}, old, {
    sim: H_OERSTED, preset: null,
    columns: [
      { key: 'I', label: '電流', sym: 'I', unit: 'A', get: (s, p) => p.I, digits: 1 },
      { key: 'ang', label: '方位磁針の振れ', sym: 'φ', unit: '°', get: s => Math.abs(s.a), digits: 1 },
      { key: 'tan', label: 'tan φ', calc: r => { const q = Math.tan(r.ang * DEG); return Math.abs(q) < 1e-4 ? 0 : q; }, sig: 3 },
    ],
    steps: Object.assign({}, old.steps, {
      apparatus: '<p>エルステッドは 1820 年、ボルタの電池（銅と亜鉛の板を組み合わせたもの）につないだ導線を、方位磁針の真上に、針と同じ南北の向きに張りました。電流を流すと、針が大きく振れました。導線を針の下に張ると、振れる向きが逆になりました。</p><p>ここでは導線を磁針の上 4 cm に張り、電流を変えて、針の振れ φ を読みます。地球の磁場（北向き）も考えに入れています。</p>',
      measure: '<ol><li>電流を 0 にして、方位磁針が北を向くことを確かめる</li><li>電流を 1 A, 2 A, 4 A, 8 A … と変えて、振れを記録</li><li>電流の向きを逆にしたり、導線を磁針の下にしたりすると、振れる向きがどうなるか確かめる</li></ol>',
    }),
    result: (rows, fit) => (fit ? `<p>比例定数 <b>${fmt(fit.a, 3)}</b> /A</p><p class="note">r ＝ 4 cm のとき、μ₀／(2π r × 3×10⁻⁵ T) ＝ 0.167 /A と比べてみましょう。</p>` : ''),
  }));
})();


/* ---------- H-30 オームの実験（1826）：熱電対の電源と、ねじれ検流計 ---------- */
const OHM_LEN = [2, 4, 6, 10, 18, 34, 66, 130];   // オームが使った 8 本の銅線の長さ〔インチ〕
const OHM_A = 7285, OHM_B = 20.25;                // オームの結果 X ＝ a／(b ＋ x)
const ohmX = p => (p.dT / 100) * OHM_A / (OHM_B + OHM_LEN[p.w]);
const H_OHM = defineSim({
  id: 'H-ohm', title: 'オームの熱電対と検流計', timeUnit: 's', dt: 1 / 60, speeds: [1, 2], clockDigits: 0, tools: [],
  params: [
    { key: 'w', label: 'つなぐ銅線', type: 'select', value: 0, options: OHM_LEN.map((L, i) => ({ label: `${i + 1} 番：${L} インチ（${fmtFix(L * 2.54, 0)} cm）`, value: i })) },
    { key: 'dT', label: '熱電対の両はしの温度差', type: 'seg', value: 100, options: [{ label: '熱湯と氷（100 ℃）', value: 100 }, { label: 'ぬるま湯と氷（50 ℃）', value: 50 }] },
  ],
  init(p) { return { X: 0, nd: 0, nw: 0 }; },
  update(s, p, dt) {
    if (typeof p.w === 'string') p.w = +p.w;
    if (typeof p.dT === 'string') p.dT = +p.dT;
    const tgt = ohmX(p);
    /* ねじれの頭を回して、振れた磁針を元の向きにもどす（読みが落ち着くまで数秒） */
    s.nw += ((tgt - s.X) * 0.02 - s.nd * 0.3 - s.nw * 1.2) * dt * 8; s.nd += s.nw * dt * 8;
    s.X += (tgt - s.X) * (1 - Math.exp(-dt * 1.4));
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const dk = Theme.dark, t = s.t, w = +p.w, L = OHM_LEN[w], dT = +p.dT;
    const hv = hvBegin(g, st, { VW: 760, VH: 425, y0: 92 });
    const V = hv.V, por = hv.por;
    const cu = '#c8783a', bis = dk ? '#b9a7b8' : '#a79aa8';
    const ty = 440;
    hvTable(g, 10, V.VW - 10, ty, { legH: 50 });
    /* --- 熱電対：ビスマスの棒（コの字）の両はしに銅の帯。片方は熱湯、片方は氷水 --- */
    const hx = 40, cx2 = hx + 170, vw = 110, vh = 110, vy = ty - vh - 46;
    /* 熱湯の容器（下で火をたく）と、氷水の容器 */
    kMetal(g, hx + 8, vy + vh + 4, vw - 16, 6, '#5a5f66', { r: 1 });
    for (const k of [0, 1]) kMetal(g, hx + 14 + k * (vw - 36), vy + vh + 8, 8, ty - vy - vh - 8, '#5a5f66', { vert: true, r: 1 });
    hvFlame(g, hx + vw / 2, ty - 2, 1.1 * (dT / 100 * 0.6 + 0.4), t);
    const hot = dT === 100;
    const j1 = hx + vw / 2, j2 = cx2 + vw / 2, barY = vy - 40, jy = vy + vh * 0.55;
    const gx = 420, gyT = 120, gyB = ty - 30, gw = 96, ny = gyB - 50;
    const hotFill = rgba(mixHex(C('water'), '#d0b090', 0.2), 0.95), iceFill = dk ? '#3d5566' : '#d7ecf6';
    hvVessel(g, hx, vy, vw, vh, { col: '#8c8f93', fill: hotFill, part: 'back' });
    hvVessel(g, cx2, vy, vw, vh, { col: '#8c8f93', fill: iceFill, part: 'back' });
    /* ビスマスの棒：両方の容器の中に脚を入れる。つなぎ目から銅線が出る */
    g.save(); g.strokeStyle = bis; g.lineWidth = 12; g.lineJoin = 'round'; g.beginPath(); g.moveTo(j1, jy); g.lineTo(j1, barY); g.lineTo(j2, barY); g.lineTo(j2, jy); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(j1 - 3, jy); g.lineTo(j1 - 3, barY - 3); g.lineTo(j2 - 3, barY - 3); g.stroke(); g.restore();
    const thick = 4;
    kWire(g, [[j1 + 8, jy], [j1 + 18, jy - 8], [j1 + 18, barY - 26], [gx - 26, barY - 26], [gx - 26, ny - 12], [gx + 4, ny - 12]], cu, thick);
    kWire(g, [[j2 + 8, jy], [j2 + 18, jy - 8], [j2 + 18, vy - 14], [cx2 + vw + 16, vy - 14], [cx2 + vw + 16, ty - 7], [660, ty - 7]], cu, thick);
    hvVessel(g, hx, vy, vw, vh, { col: '#8c8f93', part: 'front' });
    hvVessel(g, cx2, vy, vw, vh, { col: '#8c8f93', part: 'front' });
    if (hot) { hvSteam(g, hx + 10, hx + vw - 10, vy - 4, t, 4, 0.4); for (let k = 0; k < 6; k++) { const ph = (t * 1.6 + k * 0.31) % 1; D.circle(g, hx + 18 + k * 15, vy + 4 - ph * 4, 1.6 + ph * 2, null, rgba('#ffffff', 0.8 * (1 - ph)), 1); } }
    for (let k = 0; k < 4; k++) { const x = cx2 + 12 + k * 22, yy = vy - 4 + (k % 2) * 5; g.save(); g.fillStyle = dk ? 'rgba(220,240,255,0.75)' : 'rgba(255,255,255,0.95)'; g.strokeStyle = 'rgba(120,160,190,0.8)'; g.lineWidth = 1; g.fillRect(x, yy, 14, 9); g.strokeRect(x, yy, 14, 9); g.restore(); }
    /* --- ねじれ検流計：ガラスの筒の中に磁針。上のねじれの頭（目盛り円盤）を回して、磁針を元の向きへもどす --- */
    kBox(g, gx - 18, ty - 30, gw + 36, 30, dk ? '#5a412b' : '#8a623c', { r: 3 });
    kGlass(g, gx, gyT + 70, gw, gyB - gyT - 70, 10);
    kMetal(g, gx + gw / 2 - 5, gyT + 22, 10, 50, '#b8a26a', { vert: true, r: 2 });                // 上の管
    /* ねじれの頭（目盛り円盤） */
    const hdx = gx + gw / 2, hdy = gyT + 18, hr = 46;
    g.save(); g.fillStyle = dk ? '#4a4030' : '#efe4c6'; g.strokeStyle = '#8a7340'; g.lineWidth = 2; g.beginPath(); g.ellipse(hdx, hdy, hr, hr * 0.32, 0, 0, TAU); g.fill(); g.stroke(); g.restore();
    for (let k = 0; k < 40; k++) { const a = k / 40 * TAU, x = hdx + Math.cos(a) * hr * 0.9, y = hdy + Math.sin(a) * hr * 0.29; if (Math.sin(a) < -0.2) continue; D.line(g, x, y, hdx + Math.cos(a) * hr * (k % 5 ? 0.82 : 0.74), hdy + Math.sin(a) * hr * 0.29 * (k % 5 ? 0.82 : 0.74) / 0.9 * 0.9, '#6b5a30', 1); }
    const ha = Math.PI / 2 - s.X / 400 * TAU;   // 400 目盛りで 1 回転
    D.line(g, hdx, hdy, hdx + Math.cos(ha) * hr * 0.95, hdy + Math.sin(ha) * hr * 0.3, '#b03020', 2.4);
    kMetal(g, hdx - 9, hdy - 22, 18, 16, '#b8a26a', { r: 3 });
    /* ガラスの中：金の細い帯でつるした磁針と、その上を通る導線 */
    D.line(g, hdx, gyT + 72, hdx, ny, '#d4b84a', 1);
    const nAng = clamp(s.nd * 0.05, -0.9, 0.9) + (s.X > 1 ? 0 : 0);
    const nl = 34 * Math.cos(nAng);
    g.save(); g.lineCap = 'round'; g.strokeStyle = '#3a4048'; g.lineWidth = 4; g.beginPath(); g.moveTo(hdx - nl, ny); g.lineTo(hdx, ny); g.stroke(); g.strokeStyle = '#c0392b'; g.beginPath(); g.moveTo(hdx, ny); g.lineTo(hdx + nl, ny); g.stroke(); g.restore();
    D.circle(g, hdx, ny, 3, '#d4b84a');
    kGlassShine(g, gx, gyT + 70, gw, gyB - gyT - 70, 10);
    /* --- 試す銅線：木の枠に巻いた銅線と、水銀を入れた 2 つの杯 --- */
    const cxw = 600, cyw = 290, cww = 120;
    const turns = clamp(Math.round(Math.sqrt(L) * 1.6), 1, 18);
    kMetal(g, cxw - 6, cyw - 30, 12, ty - 14 - cyw + 30, dk ? '#6e4f33' : '#a0703f', { vert: true, r: 2 });
    kMetal(g, cxw + cww - 6, cyw - 30, 12, ty - 14 - cyw + 30, dk ? '#6e4f33' : '#a0703f', { vert: true, r: 2 });
    kMetal(g, cxw - 6, cyw - 34, cww + 12, 8, dk ? '#6e4f33' : '#a0703f', { r: 2 });
    for (let k = 0; k < turns; k++) { const x = cxw + 8 + (cww - 16) * (k + 0.5) / turns; g.save(); g.strokeStyle = cu; g.lineWidth = 2; g.beginPath(); g.ellipse(x, cyw, 3.5, 24, 0, 0, TAU); g.stroke(); g.restore(); }
    const cupY = ty - 26, cup1 = cxw + 10, cup2 = cxw + cww - 10;
    kBox(g, cxw - 20, ty - 14, cww + 40, 14, dk ? '#5a412b' : '#8a623c', { r: 2, shadow: false });
    for (const x of [cup1, cup2]) { kMetal(g, x - 13, cupY, 26, 14, '#9aa0a6', { r: 4 }); g.save(); g.fillStyle = '#c9ced3'; g.beginPath(); g.ellipse(x, cupY + 2, 11, 3.2, 0, 0, TAU); g.fill(); g.restore(); }
    kWire(g, [[cxw + 8, cyw + 24], [cup1, cyw + 40], [cup1, cupY + 2]], cu, 2);
    kWire(g, [[cxw + cww - 8, cyw + 24], [cup2, cyw + 40], [cup2, cupY + 2]], cu, 2);
    /* 検流計から水銀の杯へ */
    kWire(g, [[gx + gw - 4, ny - 12], [gx + gw + 24, ny - 12], [gx + gw + 24, cupY - 22], [cup1 - 6, cupY - 22], [cup1 - 6, cupY + 2]], cu, thick);
    kWire(g, [[660, ty - 7], [cup2 + 34, ty - 7], [cup2 + 34, cupY - 14], [cup2 + 6, cupY + 2]], cu, thick);
    /* 磁針の上を通る部分（ガラスの中は細く見せる） */
    D.line(g, gx + 3, ny - 12, gx + gw - 3, ny - 12, mixHex(cu, '#ffffff', 0.2), 3);
    hv.end();
    const fs = hv.fs, SX = hv.SX, SY = hv.SY;
    kLabel(g, hot ? '熱湯（100 ℃）' : 'ぬるま湯（50 ℃）', SX(hx + vw / 2), SY(vy + vh) + fs + 14, { size: fs, align: 'center' });
    kLabel(g, '氷水（0 ℃）', SX(cx2 + vw / 2), SY(vy + vh) + fs + 14, { size: fs, align: 'center' });
    kLabel(g, 'ビスマスと銅の熱電対', SX((j1 + j2) / 2), SY(barY) - 12, { size: fs, align: 'center' });
    kLabel(g, 'ねじれ検流計', SX(gx + gw / 2), SY(gyT) - 10, { size: fs, weight: 700, align: 'center' });
    kLabel(g, `ねじれの目盛り ${fmtFix(s.X, 1)}`, SX(hdx + hr + 8), SY(hdy) + 5, { size: fs + 0.5, weight: 800, color: C('ink') });
    kLabel(g, `${w + 1} 番の銅線 ${L} インチ`, SX(cxw + cww / 2), SY(cyw - 30) - 10, { size: fs, weight: 700, align: 'center' });
    kLabel(g, '水銀の杯', SX(cxw + cww / 2), SY(ty) + fs + 6, { size: fs - 1, align: 'center' });
  },
  readouts(s, p) {
    return [
      { label: '銅線の長さ', sym: 'x', v: OHM_LEN[+p.w], unit: 'インチ', digits: 0 },
      { label: 'ねじれの目盛り（電流の強さ）', sym: 'X', v: s.X, unit: '', digits: 1 },
    ];
  },
  readNote: 'ねじれの目盛り X は、磁針を元の向きにもどすのに必要なねじれの量で、電流の強さに比例します。数値はオームが 1826 年に発表した測定（X ＝ 7285／(20.25 ＋ x)）にもとづきます。',
  series: [{ key: 'X', label: 'ねじれの目盛り', sym: 'X', unit: '', get: s => s.X }],
});
defineHistory({
  id: 'H-30', sim: H_OHM, minRows: 3,
  columns: [
    { key: 'x', label: '銅線の長さ', sym: 'x', unit: 'インチ', get: (s, p) => OHM_LEN[+p.w], digits: 0 },
    { key: 'X', label: 'ねじれの目盛り', sym: 'X', get: s => s.X, digits: 1 },
    { key: 'iX', label: '1000 ÷ X', calc: r => 1000 / r.X, sig: 4 },
  ],
  graph: { mode: 'table', table: { x: 'x', y: 'iX', fit: 'lin' } },
  steps: {
    q: '<p>同じ電源に、長さのちがう導線をつなぐと、流れる電流はどう変わるのでしょうか。</p>',
    apparatus: '<p>オームは 1826 年、電圧が安定しないボルタの電池の代わりに、ビスマスと銅の<b>熱電対</b>を電源にしました。片方のつなぎ目を熱湯に、もう片方を氷水に入れておくと、いつも同じ強さの電流を流せます。</p><p>電流は<b>ねじれ検流計</b>で測りました。導線のすぐ下に、金の細い帯でつるした磁針があり、電流で振れた磁針を、上の目盛り円盤を回して元の向きにもどします。そのときの回した量（ねじれの目盛り X）が、電流の強さに比例します。</p><p>長さのちがう 8 本の銅線（2〜130 インチ）を、水銀を入れた杯に差しこんで、つなぎかえました。</p>',
    measure: '<ol><li>1 番の銅線（2 インチ）にして、目盛りが落ち着いたら「いまの値を記録」</li><li>2 番から 8 番まで、銅線をかえて記録</li><li>温度差を 50 ℃ にして、同じようにしてもよい</li></ol>',
    analyze: '<p>長さが 2 倍になっても、電流はちょうど半分にはなりません。回路には、銅線のほかにも熱電対や太い導線の部分があるからです。</p><p>電流 X が「全体の長さ」に反比例するなら、X ＝ a／(b ＋ x) と書けます。1000 ÷ X を縦軸、長さ x を横軸にとると直線になり、切片 ÷ 傾き が b になります。</p>',
    conclude: '<p>オームは、電流が X ＝ a／(b ＋ x) という式でよく表せることを見つけました。b は銅線以外の部分の抵抗を銅線の長さに直したもので、a は電源の強さ（温度差）に比例します。</p><p>これを書きかえると、電流 ＝ 電圧 ÷（回路全体の抵抗）となります（オームの法則、1827 年）。抵抗は導線の長さに比例します。当時はなかなか認められませんでしたが、のちに電気の理論の土台になりました。</p>',
  },
  result: (rows, fit) => {
    if (!fit || !(fit.a > 0)) return '';
    const b = fit.b / fit.a, a = 1000 / fit.a;
    return `<p>b ＝ 切片 ÷ 傾き ＝ <b>${fmt(b, 3)}</b> インチ、a ＝ 1000 ÷ 傾き ＝ <b>${fmt(a, 4)}</b></p><p class="note">オームの値は a ＝ 7285、b ＝ 20.25 インチでした（温度差 100 ℃）。</p>`;
  },
});


/* ---------- 実験史：装置の説明を、実際に行われた実験に合わせる ---------- */
(() => {
  const set = (id, k, html) => { const m = HISTORY_MODS[id]; if (m && m.steps) m.steps[k] = html; };
  set('H-09', 'apparatus', '<p>ヤングは 1803 年、窓の板戸に針で小さな穴をあけ、そこから入る日光の細い光線の中に、幅 1/30 インチ（約 0.8 mm）のうすいカードを差し入れました。カードの両側を通った光が重なり、カードの影の中に明暗の縞ができました。</p><p>1807 年の講義録では、同じことを 2 つの細いすきまを通した光で説明する図を示しています。ここでは、その形（1 色の光と二重スリット）で再現します。</p>');
  set('H-25', 'apparatus', '<p>アルキメデスは著書『浮体について』で、液体の中の物体は、押しのけた液体の重さだけ軽くなることを示しました（王冠の金の純度を、水に沈めて見破った話が伝わっていますが、本人の実験の記録は残っていません）。</p><p>ここでは物体をばねばかりでつるし、液体に少しずつ沈めていきます。ばねばかりの読みが小さくなった分が浮力です。「物体の下面の位置」で沈める深さを変えられます。</p>');
  set('H-22', 'apparatus', '<p>ミリカンは 1916 年、真空にした容器の中で、ナトリウムなどの金属の表面を回転するナイフで削り、きれいな面に光を当てました。光は水銀灯の光を分光器で分けて、1 本の線（1 つの振動数）だけを選びます。</p><p>陽極の電圧を負にしていき、電流がちょうど 0 になる電圧の大きさ（阻止電圧 V₀）を、振動数を変えて測りました。eV₀ が飛び出した電子の運動エネルギーの最大値です。</p>');
})();


/* ---------- H-35 ラザフォードとソディ（1902）：トリウム X の放射能を、はく検電器で毎日測る ---------- */
const THX = { T: 3.64, A0: 100 };   // トリウム X（今のラジウム 224）の半減期〔日〕、はじめの強さ〔目盛り/分〕
const H_THX = defineSim({
  id: 'H-thx', title: 'トリウム X と検電器', timeUnit: '日', timeScale: 0.5, dt: 1 / 240, speeds: [0.5, 1, 2, 4], clockDigits: 1, tools: [],
  params: [
    { key: 'noise', label: '測るたびのばらつき', type: 'check', value: true },
  ],
  init() { return { A: THX.A0, leaf: 1, seed: 1, rd: THX.A0 }; },
  update(s, p, dt) {
    s.A = THX.A0 * Math.pow(0.5, s.t / THX.T);
    /* はく：放射線で空気がイオンになり、電気が逃げて少しずつ閉じる。閉じたら充電しなおす */
    s.leaf -= s.A * dt * 0.9;
    if (s.leaf < 0.15) s.leaf = 1;
    /* 読み取り値（その日の測定）。少しばらつく */
    const day = Math.floor(s.t * 4) / 4;
    if (day !== s.day) { s.day = day; s.seed = (s.seed * 16807) % 2147483647; const u = (s.seed / 2147483647 - 0.5) * 2; s.rd = s.A * (1 + (p.noise ? 0.03 * u : 0)); }
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const dk = Theme.dark;
    const hv = hvBegin(g, st, { VW: 720, VH: 430, y0: 48 }, { VW: 560, VH: 430, y0: 18 });
    const por = hv.por;
    const ty = por ? 400 : 430;
    hvTable(g, 10, hv.V.VW - 10, ty, { legH: 30 });
    /* はく検電器：金属の箱（窓つき）、上から差しこんだ棒とはく。下の箱にトリウム X をのせた皿 */
    const ex = por ? 170 : 230, ew = 200, eTop = ty - 300;
    kBox(g, ex - ew / 2, eTop, ew, 170, dk ? '#6c757d' : '#9aa3ab', { r: 6 });
    const wx = ex - 70, wy = eTop + 22, ww = 140, wh = 126;
    g.save(); rrPath(g, wx, wy, ww, wh, 6); g.fillStyle = dk ? 'rgba(20,26,32,0.85)' : 'rgba(235,242,248,0.9)'; g.fill(); g.strokeStyle = dk ? '#3a4048' : '#5b636b'; g.lineWidth = 2; g.stroke(); g.restore();
    /* 棒（こはくで絶縁）とはく */
    kMetal(g, ex - 5, eTop - 40, 10, 50, '#d9a441', { vert: true, r: 3 });
    D.circle(g, ex, eTop - 46, 9, '#c9ced3', '#6b7178', 1.5);
    const rodB = wy + 76;
    kMetal(g, ex - 3, eTop + 6, 6, rodB - eTop - 6, '#b8bec4', { vert: true, r: 2 });
    const ang = (0.08 + 0.62 * s.leaf);
    g.save(); g.translate(ex + 3, wy + 20); g.rotate(-ang); const lg = g.createLinearGradient(0, 0, 8, 0); lg.addColorStop(0, '#f6d77a'); lg.addColorStop(1, '#d4a838'); g.fillStyle = lg; g.fillRect(0, 0, 7, 56); g.restore();
    /* 目盛りつきの顕微鏡でのぞいて、はくの先が目盛りを過ぎる速さを測る */
    kMetal(g, ex + ew / 2, wy + 30, 70, 18, '#4a5057', { r: 4 });
    kMetal(g, ex + ew / 2 + 64, wy + 24, 14, 30, '#2f3438', { r: 3 });
    /* 下の部屋（イオン化箱）と、皿にのせたトリウム X */
    kBox(g, ex - ew / 2, eTop + 176, ew, ty - eTop - 176, dk ? '#5b636b' : '#8b939b', { r: 4 });
    const dx = ex, dy = ty - 46;
    g.save(); g.fillStyle = dk ? '#3a3f45' : '#5b636b'; g.beginPath(); g.ellipse(dx, dy, 52, 10, 0, 0, TAU); g.fill(); g.restore();
    g.save(); g.fillStyle = '#e8e2cc'; g.beginPath(); g.ellipse(dx, dy - 2, 40, 7, 0, 0, TAU); g.fill(); g.restore();
    const glow = clamp(s.A / THX.A0, 0, 1);
    for (let k = 0; k < 10 * glow + 1; k++) { const a = (k * 2.3 + s.t * 40) % TAU, r0 = 14 + (k * 37) % 30; D.circle(g, dx + Math.cos(a) * r0, dy - 22 - (k * 13) % 30, 1.6, rgba('#8ab4ff', 0.6)); }
    /* 1 日ごとの記録（グラフ用の点はラボの表で）：横に、日めくりと砂時計 */
    const cx2 = por ? 360 : 520, cy2 = por ? 150 : 140;
    kBox(g, cx2, cy2, 150, 170, dk ? '#3b3528' : '#efe6cf', { r: 4 });
    D.rect(g, cx2, cy2, 150, 30, '#b03020');
    hv.end();
    const fs = hv.fs, SX = hv.SX, SY = hv.SY;
    D.text(g, `${Math.floor(s.t) + 1} 日目`, SX(cx2 + 75), SY(cy2 + 21), { size: fs + 1, weight: 800, align: 'center', color: '#fff' });
    D.text(g, fmtFix(s.rd, 1), SX(cx2 + 75), SY(cy2 + 100), { size: Math.max(18, 40 * hv.k), weight: 800, align: 'center', color: dk ? '#e6dcc4' : '#3b3528' });
    D.text(g, '目盛り／分', SX(cx2 + 75), SY(cy2 + 130), { size: fs, align: 'center', color: dk ? '#e6dcc4' : '#3b3528' });
    D.text(g, 'はくの落ちる速さ', SX(cx2 + 75), SY(cy2 + 154), { size: fs - 1, align: 'center', color: C('ink-2') });
    kLabel(g, 'はく検電器', SX(ex + 16), SY(eTop - 46) + 4, { size: fs, weight: 700 });
    kLabel(g, '顕微鏡', SX(ex + ew / 2 + 40), SY(wy + 54) + fs + 4, { size: fs - 1, align: 'center' });
    kLabel(g, 'トリウム X', SX(dx), SY(dy + 10) + fs + 4, { size: fs, weight: 700, align: 'center' });
  },
  readouts(s) {
    return [
      { label: '経過日数', sym: 't', v: s.t, unit: '日', digits: 2 },
      { label: 'はくの落ちる速さ（放射能の強さ）', sym: 'A', v: s.rd, unit: '目盛り/分', sig: 3 },
    ];
  },
  readNote: 'トリウム X（今のラジウム 224）の半減期 3.64 日を使っています。はくの落ちる速さは、放射線がつくるイオンの数、つまり放射能の強さに比例します。',
  series: [{ key: 'A', label: '放射能の強さ', sym: 'A', unit: '目盛り/分', get: s => s.rd }],
});
(() => {
  const old = HISTORY_MODS['H-35'];
  if (old) defineHistory(Object.assign({}, old, {
    sim: H_THX, preset: null, minRows: 4,
    columns: [
      { key: 't', label: '測った日（経過日数）', sym: 't', unit: '日', get: s => s.day || 0, digits: 2 },
      { key: 'A', label: 'はくの落ちる速さ', sym: 'A', unit: '目盛り/分', get: s => s.rd, sig: 3 },
      { key: 'lnA', label: 'A の自然対数', sym: 'ln A', calc: r => Math.log(Math.max(1e-6, r.A)), sig: 4 },
    ],
    graph: { mode: 'table', table: { x: 't', y: 'lnA', fit: 'lin' } },
    steps: Object.assign({}, old.steps, {
      apparatus: '<p>カナダのマギル大学で、ラザフォードとソディは 1902 年、トリウムの化合物にアンモニアを加えて、強い放射線を出す成分（トリウム X）を取り分けました。</p><p>放射能の強さは、放射線が空気をイオンにして、帯電させた電極から電気を逃がす速さで測りました。ここでは、そのしくみを、はく検電器で示します。はくが少しずつ閉じていくのを顕微鏡の目盛りで見て、1 分間に何目盛り動くかを読み、それを毎日くり返します。</p>',
      measure: '<ol><li>再生して、1 日ごとくらいに「いまの値を記録」</li><li>2 週間ほど続ける</li></ol>',
      analyze: '<p>横軸に日数、縦軸に ln A をとったグラフが直線になれば、強さは指数関数的に減っています。半減期は ln 2 ÷（−傾き）です。</p>',
      conclude: '<p>トリウム X の放射能は、約 4 日ごとに半分になりました（今の値は 3.64 日）。同じ時間がたつごとに同じ割合で減るのです。いっぽう、トリウム X を取り去ったトリウムの放射能は、同じ速さで回復していきました。</p><p>ラザフォードとソディは、放射能とは原子が別の元素に変わる（元素変換）ことだと結論しました。この業績で、ラザフォードは 1908 年に、ソディは 1921 年にノーベル化学賞を受けました。</p>',
    }),
    result: (rows, fit) => fit && fit.a < 0 ? `<p>半減期 ＝ ln 2 ÷（−傾き）＝ <b>${fmt(Math.log(2) / -fit.a, 3)}</b> 日</p>` : '',
  }));
})();


/* ---------- H-25 アルキメデスの原理：てんびん（ガリレイの「小さなてんびん」の方法） ---------- */
const H_ARCH = defineSim(Object.assign({}, SIMS['M-06'], {
  id: 'H-arch', title: '水中のてんびん', lead: '',
  draw(g, s, p, st) {
    st.fit(-22, 46, -36, 50, { l: 10, r: 10, t: 10, b: 10 });
    st.paper({ world: false });
    const dk = Theme.dark, q = m6State(s.y, p), a = q.a;
    const brass = '#c9a24a', wood = dk ? '#7a5636' : '#a0703f';
    /* 机 */
    const ty = st.Y(M6_FLOOR);
    kMetal(g, st.X(-21), ty, st.X(45) - st.X(-21), 12, wood, { r: 2 });
    /* てんびんの柱と横棒（支点は x ＝ 16 cm、腕の長さ 16 cm） */
    const px = 16, pyW = 44, arm = 16;
    const hang = p.free ? 0 : Math.max(0, q.mg - q.Fb) * 1000 / 9.8;   // 右の皿にのせる分銅 [g]
    const tip = p.free ? 0.12 : 0;   // 糸を切ると右に傾く
    kMetal(g, st.X(px) - 5, st.Y(pyW), 10, ty - st.Y(pyW), '#a08a50', { vert: true, r: 2 });
    kMetal(g, st.X(px) - 30, ty - 10, 60, 10, '#7a6a40', { r: 3 });
    const L0 = [px - arm * Math.cos(tip), pyW + arm * Math.sin(tip)], R0 = [px + arm * Math.cos(tip), pyW - arm * Math.sin(tip)];
    g.save(); g.lineCap = 'round'; g.strokeStyle = brass; g.lineWidth = 6; g.beginPath(); g.moveTo(st.X(L0[0]), st.Y(L0[1])); g.lineTo(st.X(R0[0]), st.Y(R0[1])); g.stroke(); g.restore();
    /* 指針 */
    D.line(g, st.X(px), st.Y(pyW), st.X(px) + Math.sin(tip) * 40, st.Y(pyW) - Math.cos(tip) * 40, '#5b636b', 2);
    D.circle(g, st.X(px), st.Y(pyW), 5, brass, '#6b5a30', 1.2);
    /* ビーカー（水） */
    const B = { l: st.X(-10), r: st.X(10), top: st.Y(8), bot: st.Y(M6_FLOOR) };
    kGlass(g, B.l - 4, B.top, B.r - B.l + 8, B.bot - B.top + 4, 6);
    if (p.liq > 5) { const lg = g.createLinearGradient(B.l, 0, B.r, 0); lg.addColorStop(0, '#8d969e'); lg.addColorStop(0.4, '#e3e8ec'); lg.addColorStop(1, '#7f8890'); g.fillStyle = lg; g.fillRect(B.l, st.Y(q.surf), B.r - B.l, B.bot - st.Y(q.surf)); }
    else drawWater(g, B.l, B.r, st.Y(q.surf), B.bot, {});
    /* 物体（左の腕の先から糸でつるす） */
    const top = s.y + a;
    const mat = p.rho < 1 ? { col: '#d8a866', wood: true } : p.rho < 4 ? { col: '#c4ccd3' } : p.rho < 9 ? { col: '#7d868e' } : { col: '#5d646b' };
    kBlock(g, st.X(0), st.Y(top) + st.L(a) / 2, st.L(a), st.L(a), mat);
    if (!p.free) D.line(g, st.X(L0[0]), st.Y(L0[1]), st.X(0), st.Y(top), C('ink-2'), 1.2);
    else D.line(g, st.X(L0[0]), st.Y(L0[1]), st.X(L0[0]), st.Y(L0[1]) + 12, C('ink-2'), 1.2);
    drawBeakerShine(g, { l: B.l, r: B.r, top: B.top, bot: B.bot, w: B.r - B.l, hh: B.bot - B.top });
    /* 右の皿と分銅 */
    const rx = st.X(R0[0]), ry = st.Y(R0[1]), panY = ry + st.L(18);
    D.line(g, rx, ry, rx - 22, panY, C('ink-3'), 1); D.line(g, rx, ry, rx + 22, panY, C('ink-3'), 1);
    g.save(); g.beginPath(); g.ellipse(rx, panY, 30, 6, 0, 0, Math.PI); g.fillStyle = brass; g.fill(); g.restore();
    let rem = Math.round(hang), yy = panY, xs = -14;
    for (const m of [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1]) while (rem >= m) {
      const w2 = 6 + Math.cbrt(m) * 2.4, h2 = 4 + Math.cbrt(m) * 1.6;
      if (yy - h2 < ry + 10) { xs += 14; yy = panY; }
      kMetal(g, rx + xs - w2 / 2, yy - h2, w2, h2, brass, { r: 1.5 }); yy -= h2 + 1; rem -= m;
    }
    for (let d = 0; d <= 30; d += 2) { const y = st.Y(-d); D.line(g, st.X(-10) - 1, y, st.X(-10) - (d % 10 ? 5 : 9), y, C('ink-2')); if (d % 10 === 0) D.text(g, `${d}`, st.X(-10) - 12, d === 30 ? y - 2 : y + 4, { size: 10, align: 'right', color: C('ink-2'), bg: d === 30 ? rgba(C('sheet'), 0.85) : undefined }); }   /* 底（30 cm）の数字は台と重ならないよう少し上に */
    kLabel(g, '深さ〔cm〕', st.X(-10) - 6, st.Y(0) - 12, { size: 10.5, align: 'right' });
    kLabel(g, p.free ? '糸を切った' : `つりあう分銅 ${fmtFix(hang, 0)} g`, rx, panY + 24, { size: 13, weight: 800, align: 'center', color: C('q-force') });
    kLabel(g, `空気中なら ${fmtFix(q.mg * 1000 / 9.8, 0)} g`, rx, panY + 44, { size: 11, align: 'center' });
  },
  readouts(s, p) {
    const q = m6State(s.y, p);
    return [
      { label: '空気中でつりあう分銅', v: q.mg * 1000 / 9.8, unit: 'g', sig: 3 },
      { label: '水中でつりあう分銅', v: p.free ? NaN : Math.max(0, q.mg - q.Fb) * 1000 / 9.8, unit: 'g', sig: 3 },
      { label: '浮力（分銅の差 × 重力加速度）', sym: 'F', v: q.Fb, unit: 'N', sig: 3 },
      { label: '液体に沈んだ体積', sym: 'V′', v: q.Vs, unit: 'cm³', sig: 3 },
    ];
  },
  readNote: '分銅の質量の差に重力加速度 9.8 m/s² をかけると、浮力の大きさになります。',
}));
(() => {
  const old = HISTORY_MODS['H-25'];
  if (old) defineHistory(Object.assign({}, old, {
    sim: H_ARCH,
    columns: [
      { key: 'Vs', label: '液体に沈んだ体積', sym: 'V', unit: 'cm³', get: (s, p) => m6State(s.y, p).Vs, sig: 3 },
      { key: 'F', label: '浮力（空気中と水中の分銅の差 × g）', sym: 'F', unit: 'N', get: (s, p) => m6State(s.y, p).Fb, sig: 3 },
    ],
    steps: Object.assign({}, old.steps, {
      apparatus: '<p>アルキメデスは著書『浮体について』で、液体の中の物体は、押しのけた液体の重さだけ軽くなることを示しました。王冠の話が伝わっていますが、本人の実験の記録は残っていません。</p><p>1586 年、若いガリレイは『小さなてんびん』という文章で、アルキメデスはてんびんを使ったのだろうと考えました。物体を腕の先からつるして水に沈め、反対の皿の分銅でつりあわせます。空気中より分銅が少なくてすむ分が、浮力です。</p><p>「物体の下面の位置」で沈める深さを変えられます。</p>',
    }),
  }));
})();


/* ---------- H-11 ファラデー（1831 年 10 月 17 日）：紙の筒に巻いたコイル、棒磁石、遠くに置いた検流計 ---------- */
const H_FARADAY = defineSim(Object.assign({}, SIMS['E-07'], {
  id: 'H-faraday', title: 'ファラデーのコイルと棒磁石', lead: '',
  params: SIMS['E-07'].params.filter(q => ['N', 'm', 'R', 'flip', 'auto', 'fa'].includes(q.key)).map(q => q.key === 'R' ? Object.assign({}, q, { label: 'コイルと長い導線の抵抗' }) : q)
    .concat([{ key: 'load', label: '', type: 'seg', value: 'galv', options: [{ label: '検流計', value: 'galv' }], show: () => false }, { key: 'fs', label: '', type: 'select', value: 20, options: [{ label: '20', value: 20 }], show: () => false }]),
  draw(g, s, p, st) {
    st.fit(-34, 34, -12, 11, { l: 10, r: 10, t: 10, b: 10 });
    st.paper({ world: false });
    const dk = Theme.dark, cu = '#c8783a', wood = dk ? '#7a5636' : '#a0703f';
    const cy0 = 2, a = 3.2, Lc = 8, cy = st.Y(cy0);
    const tY = st.Y(cy0 - a - 0.4), fl = st.Y(-11.5);
    /* 机（コイル）と、離れた台（検流計） */
    kMetal(g, st.X(-33), tY, st.X(9) - st.X(-33), 10, wood, { r: 2 });
    for (const x of [-31, 7]) kMetal(g, st.X(x) - 5, tY + 10, 10, fl - tY - 10, mixHex(wood, '#000000', 0.2), { vert: true, r: 1 });
    const t2 = st.Y(-3.6);
    kMetal(g, st.X(16), t2, st.X(33) - st.X(16), 10, wood, { r: 2 });
    for (const x of [17.5, 31.5]) kMetal(g, st.X(x) - 5, t2 + 10, 10, fl - t2 - 10, mixHex(wood, '#000000', 0.2), { vert: true, r: 1 });
    D.line(g, 0, fl, st.w, fl, rgba(C('ink-3'), 0.5), 1.2);
    /* コイルの台（木の台にのせた紙の筒） */
    const cl = st.X(-Lc / 2), cr = st.X(Lc / 2), rx = st.L(0.9), ry = st.L(a);
    kMetal(g, cl + 6, cy + ry - 2, cr - cl - 12, tY - cy - ry + 2, mixHex(wood, '#000000', 0.1), { r: 1 });
    /* 筒の右の端（ふさがっている紙） */
    g.save(); g.fillStyle = '#cdb58a'; g.beginPath(); g.ellipse(cr, cy, rx, ry, 0, 0, TAU); g.fill(); g.strokeStyle = '#8a7350'; g.lineWidth = 1.2; g.stroke(); g.restore();
    /* 筒の胴（紙に銅線を 8 層に巻く） */
    g.save(); const pg = g.createLinearGradient(0, cy - ry, 0, cy + ry); pg.addColorStop(0, '#d8935a'); pg.addColorStop(0.35, '#e8b07a'); pg.addColorStop(1, '#8a5a2e');
    g.fillStyle = pg; g.fillRect(cl, cy - ry, cr - cl, 2 * ry); g.restore();
    g.save(); g.strokeStyle = 'rgba(90,50,20,0.55)'; g.lineWidth = 1;
    const NT = 34; for (let k = 0; k < NT; k++) { const x = cl + (cr - cl) * (k + 0.5) / NT; g.beginPath(); g.moveTo(x - 1.2, cy - ry); g.quadraticCurveTo(x + 2.5, cy, x + 1.2, cy + ry); g.stroke(); }
    g.restore();
    /* 左の口（磁石を入れる穴） */
    g.save(); g.fillStyle = '#e9d9b5'; g.beginPath(); g.ellipse(cl, cy, rx, ry, 0, 0, TAU); g.fill(); g.fillStyle = '#4a3a24'; g.beginPath(); g.ellipse(cl, cy, rx * 0.7, ry * 0.62, 0, 0, TAU); g.fill(); g.restore();
    /* 棒磁石（鉄の円柱）。筒の中に入った部分は見えない */
    const mag = 10, mh = 1.9, mx = st.X(s.z) - st.L(mag) / 2, mw = st.L(mag), mhp = st.L(mh);
    g.save(); g.beginPath(); g.rect(0, 0, cl, st.h); g.clip();
    g.save(); const mg = g.createLinearGradient(0, cy - mhp / 2, 0, cy + mhp / 2); mg.addColorStop(0, '#9aa3ab'); mg.addColorStop(0.4, '#d9dee2'); mg.addColorStop(1, '#4f575e');
    rrPath(g, mx, cy - mhp / 2, mw, mhp, mhp / 2); g.fillStyle = mg; g.fill(); g.strokeStyle = '#33393e'; g.lineWidth = 1; g.stroke(); g.restore();
    const nx = p.flip > 0 ? mx + mw - st.L(1.2) : mx + st.L(1.2);
    D.text(g, 'N', nx, cy + 5, { size: 13, weight: 800, align: 'center', color: '#b03020', noClamp: true });
    /* 磁石を持つ手と腕 */
    const hx = mx + st.L(0.6);
    g.save(); g.fillStyle = dk ? '#3a4a6a' : '#4a5a7a'; g.beginPath(); g.moveTo(hx - st.L(1), cy - st.L(1.6)); g.lineTo(hx - st.L(9), cy - st.L(3.4)); g.lineTo(hx - st.L(9), cy + st.L(0.6)); g.lineTo(hx - st.L(1), cy + st.L(1.4)); g.closePath(); g.fill(); g.restore();
    g.save(); g.fillStyle = '#f0c9a0'; g.strokeStyle = '#b08060'; g.lineWidth = 1; g.beginPath(); g.ellipse(hx, cy, st.L(1.5), st.L(1.6), 0, 0, TAU); g.fill(); g.stroke(); g.restore();
    g.restore();
    /* 長い導線と検流計（磁石が直接針を動かさないよう、離して置く） */
    const gx = st.X(24.5), gR = st.L(5), gy = t2 - gR * 0.55 - 10;
    kWire(g, [[cl + 8, cy + ry], [cl + 8, tY - 4], [cr + 30, tY - 4], [st.X(14), tY - 4], [st.X(14), gy], [gx - gR - 6, gy]], cu, 1.6);
    kWire(g, [[cr - 8, cy + ry], [cr - 8, tY - 10], [st.X(12.5), tY - 10], [st.X(12.5), gy - 12], [gx - gR - 6, gy - 12], [gx - gR + 2, gy - 12]], cu, 1.6);
    /* 検流計：木の箱、ガラスのふた、目盛り、磁針。上の柱から絹糸でつるす */
    kBox(g, gx - gR - 8, gy - gR * 0.6 - 6, 2 * gR + 16, gR * 1.2 + 12, wood, { r: 5 });
    g.save(); g.beginPath(); g.ellipse(gx, gy, gR, gR * 0.55, 0, 0, TAU); g.fillStyle = dk ? '#2a2620' : '#f4efe4'; g.fill(); g.strokeStyle = '#8a7340'; g.lineWidth = 1.5; g.stroke(); g.restore();
    for (let d = -60; d <= 60; d += 10) { const aa = (d - 90) * DEG; D.line(g, gx + Math.cos(aa) * gR * 0.92, gy + Math.sin(aa) * gR * 0.5, gx + Math.cos(aa) * gR * (d % 30 ? 0.84 : 0.78), gy + Math.sin(aa) * gR * 0.46, dk ? '#e6dcc4' : '#3b3528', 1); }
    D.line(g, gx - gR * 0.8, gy, gx + gR * 0.8, gy, cu, 2.4);
    const na = clamp(s.nd, -1.15, 1.15) * 55 * DEG - Math.PI / 2;
    g.save(); g.lineCap = 'round'; g.lineWidth = 3; g.strokeStyle = '#3a4048';
    g.beginPath(); g.moveTo(gx - Math.cos(na) * gR * 0.7, gy - Math.sin(na) * gR * 0.38); g.lineTo(gx, gy); g.stroke();
    g.strokeStyle = '#c0392b'; g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + Math.cos(na) * gR * 0.7, gy + Math.sin(na) * gR * 0.38); g.stroke(); g.restore();
    D.circle(g, gx, gy, 2.5, '#c9a24a');
    /* ラベル */
    kLabel(g, '紙の筒に巻いたコイル', (cl + cr) / 2, cy - ry - 10, { size: 11.5, weight: 700, align: 'center' });
    kLabel(g, st.w < 520 ? '棒磁石' : '棒磁石（ドラッグで出し入れ）', Math.max(8, Math.min(mx, cl - 120)), cy + mhp / 2 + 16, { size: 11 });
    kLabel(g, '検流計', gx, gy - gR * 0.6 - 16, { size: 11.5, weight: 700, align: 'center' });
    kLabel(g, `針の振れ ${fmtFix(clamp(s.nd, -1.15, 1.15) * 55, 0)}°`, gx, gy - gR * 0.6 - 36, { size: 12, weight: 800, align: 'center', color: Math.abs(s.nd) > 0.03 ? C('q-force') : C('ink-2') });
  },
}));
(() => {
  const old = HISTORY_MODS['H-11'];
  if (old) defineHistory(Object.assign({}, old, {
    sim: H_FARADAY,
    steps: Object.assign({}, old.steps, {
      apparatus: '<p>ファラデーは 1831 年 8 月、鉄の輪に巻いた 2 つのコイルの一方の電流を入れたり切ったりした瞬間だけ、もう一方のコイルに電流が流れることを見つけました。</p><p>10 月 17 日には、紙の筒に銅線を 8 層に巻いたコイル（全長約 67 m）を検流計につなぎ、長さ約 22 cm の円柱の棒磁石を筒の中へすばやく押しこみ、引きぬきました。そのたびに検流計の針が振れました。検流計は、磁石が直接針を動かさないよう、離れた所に置きました。</p><p>ここでは、磁石を一定のしかたで往復させ、コイルに生じる起電力の最大値を測ります。</p>',
    }),
  }));
})();


/* ---------- H-01 ガリレイの斜面：板を台にのせ、高い所の水おけの水時計で時間を量る ---------- */
SIMS['H-galileo'].draw = function (g, s, p, st) {
  st.paper({ world: false });
  const dk = Theme.dark, wood = dk ? '#8a6542' : '#b98a55', woodD = mixHex(wood, '#000000', 0.35), bronze = '#b08d57';
  const hv = hvBegin(g, st, { VW: 1000, VH: 600 }, { VW: 700, VH: 640 });
  const V = hv.V, por = hv.por;
  const floorY = V.VH - 34;
  kFloor(g, -300, floorY, V.VW + 300, { d: 12 });
  /* ---- 水時計（別の台の上）：高い棚の水おけ → 細い管 → 天びんの皿にのせたコップ ---- */
  const pw = 380, ph = 330, pX = por ? (V.VW - pw) / 2 : V.VW - pw - 16, pY = 14;
  g.save(); rrPath(g, pX, pY, pw, ph, 12); g.fillStyle = rgba(C('sheet'), 0.92); g.fill(); g.strokeStyle = rgba(C('ink-3'), 0.7); g.lineWidth = 1.4; g.setLineDash([6, 4]); g.stroke(); g.restore();
  const tY = pY + ph - 46;
  kMetal(g, pX + 16, tY, pw - 32, 10, wood, { r: 2 });
  for (const dx of [34, pw - 46]) kMetal(g, pX + dx, tY + 10, 10, pY + ph - 8 - tY - 10, woodD, { vert: true, r: 1 });
  const shelfY = pY + 104, postX = pX + 44;
  kMetal(g, postX - 5, shelfY, 10, tY - shelfY, woodD, { vert: true, r: 1 });
  kMetal(g, postX - 14, shelfY - 8, 190, 10, wood, { r: 2 });
  const bw = 118, bh = 72, bx = postX + 30, by = shelfY - 8 - bh;
  g.save(); const pg = g.createLinearGradient(bx, 0, bx + bw, 0); pg.addColorStop(0, '#6e4a2e'); pg.addColorStop(0.4, '#c08f5a'); pg.addColorStop(1, '#5e3d24');
  g.fillStyle = pg; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + bw, by); g.lineTo(bx + bw - 9, by + bh); g.lineTo(bx + 9, by + bh); g.closePath(); g.fill(); g.restore();
  for (const f of [0.22, 0.78]) D.line(g, bx + 2 + 9 * f, by + bh * f, bx + bw - 2 - 9 * f, by + bh * f, '#3a3f45', 3);
  g.save(); g.fillStyle = rgba(C('water'), 0.85); g.beginPath(); g.ellipse(bx + bw / 2, by + 4, bw / 2 - 3, 7, 0, 0, TAU); g.fill(); g.restore();
  const px0 = bx + bw / 2;
  kMetal(g, px0 - 3, by + bh, 6, 30, '#8a939b', { vert: true, r: 1 });
  const wv = Number.isFinite(s.wGate) ? s.wGate : s.w;
  const arm = 58, bcx = px0 + arm, bTop = shelfY + 64;
  kMetal(g, bcx - 4, bTop, 8, tY - bTop - 8, '#9a8450', { vert: true, r: 1 });
  kMetal(g, bcx - 28, tY - 10, 56, 10, '#7a6a40', { r: 3 });
  const tilt = clamp((wv - 75) / 400, -0.1, 0.1);
  const lx = bcx - arm * Math.cos(tilt), ly = bTop + arm * Math.sin(tilt), rx = bcx + arm * Math.cos(tilt), ry = bTop - arm * Math.sin(tilt);
  D.line(g, lx, ly, rx, ry, '#9a8450', 4); D.circle(g, bcx, bTop, 4.5, '#c9a24a');
  for (const [x, y] of [[lx, ly], [rx, ry]]) { D.line(g, x, y, x - 18, y + 44, C('ink-3'), 1); D.line(g, x, y, x + 18, y + 44, C('ink-3'), 1); kMetal(g, x - 24, y + 44, 48, 5, '#9aa3ab', { r: 2 }); }
  const cupW = 30, cupH = 38, cupX = lx - cupW / 2, cupY = ly + 44 - cupH;
  const fill = Math.min(cupH - 6, wv / 6);
  if (s.flow && s.go) D.line(g, px0, by + bh + 30, px0, cupY + cupH - 3 - fill, C('water'), 2.2);
  kGlass(g, cupX, cupY, cupW, cupH, 4);
  D.rect(g, cupX + 3, cupY + cupH - 3 - fill, cupW - 6, fill, rgba(C('water'), 0.85));
  let rem = Math.round(wv), yy = ry + 44;
  for (const m of [100, 50, 20, 10, 5, 2, 1]) while (rem >= m && yy > ry + 44 - 60) { const w2 = 8 + Math.cbrt(m) * 4, h2 = 3 + Math.cbrt(m) * 2.2; kMetal(g, rx - w2 / 2, yy - h2, w2, h2, '#c9a24a', { r: 1 }); yy -= h2 + 1; rem -= m; }
  /* ---- 斜面の板（溝に羊皮紙をはる）。下の端は低い台、上の端は台にのせて持ち上げる ---- */
  const th = p.th * DEG, Lw = 5.3, x0 = 40, Lp = por ? 620 : 900, sc = Lp / Lw;
  const yLow = floorY - 60, xu = x0, yu = yLow - Lp * Math.sin(th), xl = x0 + Lp * Math.cos(th);
  const legAt = u => [xu + u * (xl - xu), yu + u * (yLow - yu) + 18];
  for (const u of [0.1, 0.47, 0.85]) { const [x, y] = legAt(u); kMetal(g, x - 6, y, 12, floorY - y, woodD, { vert: true, r: 1 }); }
  g.save(); g.translate(xu, yu); g.rotate(th);
  kMetal(g, 0, 0, Lp, 18, wood, { r: 2 });
  D.rect(g, 0, -1, Lp, 4, dk ? '#d9c79c' : '#efe2c0');
  D.line(g, 0, 3, Lp, 3, rgba('#5a3d24', 0.6), 1);
  for (let k = 0; k <= 5; k++) { const x = k * sc; D.line(g, x, 4, x, 12, '#4a3220', 1.4); D.text(g, `${k} m`, x + (k ? 0 : 10), 32, { size: Math.max(13, 10 / hv.k), align: 'center', color: dk ? '#e6d6b8' : '#4a3220', noClamp: true }); }
  if (p.marks) for (const m of s.marks) D.circle(g, m * sc, -6, 4, null, C('q-vel'), 1.6);
  const r = 9, bxp = s.x * sc, ring = s.rang && s.t - s.rang < 0.5;
  kMetal(g, p.d * sc + r, -18, 10, 18, '#7a5230', { vert: true, r: 1 });
  if (ring) { g.save(); g.strokeStyle = rgba('#ffb020', 0.85 * (1 - (s.t - s.rang) / 0.5)); g.lineWidth = 2.4; for (const rr of [14, 24]) { g.beginPath(); g.arc(p.d * sc + r + 5, -12, rr + (s.t - s.rang) * 40, -Math.PI * 0.85, -Math.PI * 0.15); g.stroke(); } g.restore(); }
  kBall(g, bxp, -r - 1, r, bronze);
  g.restore();
  hv.end();
  const fs = hv.fs, SX = hv.SX, SY = hv.SY;
  const bp = [xu + (p.d * sc + r + 5) * Math.cos(th), yu + (p.d * sc + r + 5) * Math.sin(th)];
  kLabel(g, '止め木', SX(bp[0]), SY(bp[1] - 30), { size: fs, align: 'center' });
  D.text(g, '水時計', SX(pX + 14), SY(pY + 24), { size: fs + 1, weight: 800 });
  D.text(g, `${fmtFix(wv, 1)} g`, SX(pX + pw - 16), SY(pY + 34), { size: fs + 7, weight: 800, align: 'right', color: C('q-vel') });
  D.text(g, 'たまった水の重さ', SX(pX + pw - 16), SY(pY + 34) + fs + 6, { size: fs - 1, align: 'right', color: C('ink-2') });
};


/* ---------- H-16 ヘルツ（1888）：講堂の壁の亜鉛板、火花の発振器、輪の受信器 ---------- */
SIMS['H-hertz'].draw = function (g, s, p, st) {
  st.fit(-1, 17, -4.4, 3.5, { l: 10, r: 10, t: 16, b: 16 });
  st.paper({ world: false });
  const dk = Theme.dark, k = TAU * p.f * 1e6 / 2.998e8, brass = '#c9a24a', wood = dk ? '#7a5636' : '#a0703f';
  const fy = st.Y(-3.6);
  /* 床と壁 */
  D.rect(g, 0, fy, st.w, st.h - fy, rgba(C('ink-3'), 0.12));
  D.line(g, 0, fy, st.w, fy, rgba(C('ink-3'), 0.6), 1.5);
  D.rect(g, 0, 0, st.X(-0.45), fy, rgba(C('ink-3'), 0.2));
  /* 亜鉛板（4 m × 2 m を壁にはる） */
  kMetal(g, st.X(-0.42), st.Y(2.6), st.L(0.3), st.Y(-2.6) - st.Y(2.6), '#9aa3ab', { vert: true, r: 2 });
  kLabel(g, st.w > 520 ? '亜鉛板（壁にはる）' : '亜鉛板', st.X(-0.1) + 6, st.Y(2.6) + 6, { size: 11 });
  /* 定常波（電場の振動の大きさ） */
  g.save(); g.strokeStyle = rgba(C('q-force'), 0.3); g.lineWidth = 1;
  for (const sg of [1, -1]) { g.beginPath(); for (let i = 0; i <= 300; i++) { const x = 15 * i / 300, A = Math.abs(Math.sin(k * x)) * 1.8 * sg; if (i) g.lineTo(st.X(x), st.Y(A)); else g.moveTo(st.X(x), st.Y(A)); } g.stroke(); }
  g.strokeStyle = rgba(C('q-force'), 0.85); g.lineWidth = 1.6; g.beginPath();
  for (let i = 0; i <= 300; i++) { const x = 15 * i / 300, A = Math.sin(k * x) * 1.8 * Math.cos(s.ph); if (i) g.lineTo(st.X(x), st.Y(A)); else g.moveTo(st.X(x), st.Y(A)); }
  g.stroke(); g.restore();
  if (st.w > 520) kLabel(g, '電場の振動（定常波）', st.X(7.5), st.Y(2.2), { size: 11, color: C('q-force'), align: 'center' });
  /* 一次の発振器：2 枚の真ちゅうの板と、銅線の先の火花のすきま。木の台にのせる */
  const ox = st.X(15.6), oy = st.Y(0), pl = Math.max(st.L(0.4), 18), rodL = Math.max(st.L(0.6), 26);
  kMetal(g, ox - 3, oy + rodL + pl / 2, 6, fy - (oy + rodL + pl / 2), wood, { vert: true, r: 1 });
  kMetal(g, ox - 22, fy - 6, 44, 6, wood, { r: 2 });
  for (const sg of [-1, 1]) {
    D.line(g, ox, oy + sg * 4, ox, oy + sg * rodL, '#b87333', 3);
    kMetal(g, ox - pl / 2, oy + sg * rodL - (sg < 0 ? pl : 0), pl, pl, brass, { r: 2 });
    D.circle(g, ox, oy + sg * 5, 4, '#dfe5ea', '#5b636b', 1);
  }
  const spark = 0.5 + 0.5 * Math.sin(s.t * 47) * Math.sin(s.t * 13);
  if (spark > 0.25) { kGlow(g, ox, oy, 14, '#b8d0ff', spark); D.line(g, ox - 1, oy - 3, ox + 1, oy + 3, '#ffffff', 1.4); }
  /* 誘導コイル（床の上） */
  const cx = st.X(14.2), cy = fy - 20;
  kMetal(g, cx - 40, cy + 6, 80, 14, wood, { r: 2 });
  g.save(); const cg = g.createLinearGradient(0, cy - 18, 0, cy + 6); cg.addColorStop(0, '#d89a5a'); cg.addColorStop(1, '#8a5a2e'); g.fillStyle = cg; rrPath(g, cx - 32, cy - 18, 64, 24, 10); g.fill(); g.restore();
  for (let i = 0; i < 9; i++) D.line(g, cx - 28 + i * 7, cy - 17, cx - 28 + i * 7, cy + 5, rgba('#5a3a1a', 0.5), 1);
  kWire(g, [[cx + 30, cy - 18], [cx + 30, cy - 30], [ox - 8, cy - 30], [ox - 8, oy - 6], [ox - 2, oy - 6]], '#7a5a30', 1.2);
  kWire(g, [[cx + 22, cy - 18], [cx + 22, cy - 40], [ox + 10, cy - 40], [ox + 10, oy + 6], [ox + 2, oy + 6]], '#7a5a30', 1.2);
  /* 二次の輪（受信器）：半径 35 cm の銅線の輪と、ねじで幅を変える火花のすきま。絶縁した台で持つ */
  const B = h16B(p), X = st.X(p.x), Y = st.Y(0), rr = st.L(0.45);
  kMetal(g, X - 3, Y + rr, 6, fy - Y - rr, wood, { vert: true, r: 1 });
  kMetal(g, X - 18, fy - 6, 36, 6, wood, { r: 2 });
  g.save(); g.strokeStyle = '#b87333'; g.lineWidth = 3; g.beginPath(); g.arc(X, Y, rr, -Math.PI * 0.42, Math.PI * 1.42 - 0.02 + Math.PI * 0.0, false); g.stroke(); g.restore();
  const gx = X + Math.cos(-Math.PI * 0.46) * rr, gy = Y + Math.sin(-Math.PI * 0.46) * rr;
  D.circle(g, gx - 3, gy, 2.6, '#dfe5ea', '#5b636b', 1); D.circle(g, gx + 4, gy, 2.6, '#dfe5ea', '#5b636b', 1);
  if (B > 0.02 && spark > 0.2) { kGlow(g, gx, gy, 12 + 8 * B, '#b8d0ff', B); D.line(g, gx - 1, gy - 2, gx + 2, gy + 2, '#ffffff', 1.2); }
  /* ラベル */
  kLabel(g, '発振器', ox, oy - rodL - pl - 10, { size: 11, align: 'center' });
  if (st.w > 520) kLabel(g, '誘導コイル', cx - 36, cy - 8, { size: 11, align: 'right' });
  const yl = Math.max(Y + rr + 18, st.Y(-2.0));
  kLabel(g, '受信器（すきまのある輪）', X, yl, { size: 11, align: 'center' });
  kLabel(g, `火花の明るさ ${fmtFix(B * 100, 0)} %`, X, yl + 20, { size: 12, weight: 800, align: 'center', color: B > 0.05 ? C('q-force') : C('ink-2') });
  for (let m = 0; m <= 12; m += 2) { const xx = st.X(m); D.line(g, xx, fy, xx, fy + 6, C('ink-2'), 1); D.text(g, `${m}`, xx, fy + 18, { size: 10, align: 'center', color: C('ink-2') }); }
  D.text(g, '亜鉛板からの距離〔m〕', st.X(7), fy + 34, { size: 10.5, align: 'center', color: C('ink-2') });
};
(() => {
  const m = HISTORY_MODS['H-16'];
  if (m && m.steps) m.steps.apparatus = '<p>ヘルツは 1888 年、カールスルーエの大学の講堂（長さ約 15 m）で実験しました。一方の壁に 4 m × 2 m の亜鉛板をはり、反対側に一次の発振器を置きます。発振器は、2 枚の真ちゅうの板を銅線でつないだもので、真ん中の火花のすきまに誘導コイルの高電圧をかけると、すきまに火花がとび、電気が速く振動します。</p><p>受信器は、すきまのある銅線の輪です。亜鉛板ではね返った波と行きの波が重なって定常波ができ、輪を動かすと、すきまの小さな火花が強くなったり消えたりします。</p>';
})();


/* ---------- H-22 ミリカンの光電効果（1916）：真空中の工作室・水銀灯の線・電位計 ---------- */
const ML_LINES = [
  { lam: 546.1, name: '546.1 nm（緑）', col: '#4fd36b' },
  { lam: 435.8, name: '435.8 nm（青）', col: '#4a6bff' },
  { lam: 404.7, name: '404.7 nm（紫）', col: '#8a3cff' },
  { lam: 365.0, name: '365.0 nm（紫外線）', col: '#b07cff' },
  { lam: 312.6, name: '312.6 nm（紫外線）', col: '#c9a0ff' },
  { lam: 253.7, name: '253.7 nm（紫外線）', col: '#d9c0ff' },
];
const ML_METALS = { na: { name: 'ナトリウム', W: 2.36 }, k: { name: 'カリウム', W: 2.29 }, li: { name: 'リチウム', W: 2.93 } };
const mlNu = p => 2.998e8 / (ML_LINES[+p.line].lam * 1e-9);
const mlW = (s, p) => ML_METALS[p.metal].W + 0.12 * (1 - Math.exp(-(s.age || 0) / 90));   // 表面がよごれると少しずつ上がる
const mlK = (s, p) => 6.626e-34 * mlNu(p) / 1.602e-19 - mlW(s, p);
function mlI(s, p) {
  const K = mlK(s, p); if (K <= 0) return 0;
  if (p.V >= 0) return 1;
  return sq(clamp(1 + p.V / K, 0, 1));
}
const H_MILLI = defineSim({
  id: 'H-millikan-pe', title: 'ミリカンの光電効果', timeUnit: 's', dt: 1 / 60, speeds: [1, 2, 4], clockDigits: 0, tools: [],
  params: [
    { key: 'line', label: '水銀灯の線（分光器で選ぶ）', type: 'select', value: 1, options: ML_LINES.map((L, i) => ({ label: L.name, value: i })) },
    { key: 'metal', label: '照らす金属', type: 'seg', value: 'na', options: Object.entries(ML_METALS).map(([k, v]) => ({ label: v.name, value: k })) },
    { key: 'V', label: '集電円筒の電位（金属に対して）', sym: 'V', unit: 'V', min: -3.5, max: 1, step: 0.01, value: 0 },
  ],
  actions: [{ label: 'ナイフで表面を削る', run: s => { s.age = 0; s.knife = 1; } }],
  init() { return { q: 0, age: 0, knife: 0, el: [] }; },
  update(s, p, dt) {
    if (typeof p.line === 'string') p.line = +p.line;
    s.age += dt; s.knife = Math.max(0, s.knife - dt * 1.2);
    const I = mlI(s, p);
    s.rate = I * 2.4;   // 電位計の振れの速さ〔目盛り/秒〕
    s.q += s.rate * dt; if (s.q > 10) s.q = 0;
    /* 見せるための電子（数個） */
    const K = mlK(s, p);
    if (K > 0 && Math.random() < dt * 14) s.el.push({ x: 0, v: Math.random() * Math.sqrt(K), y: (Math.random() - 0.5) * 0.8 });
    for (const e of s.el) { e.v += (p.V / 1.5) * dt * 3; e.x += e.v * dt * 1.6; }
    s.el = s.el.filter(e => e.x >= -0.02 && e.x < 1).slice(-60);
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const dk = Theme.dark, t = s.t, L = ML_LINES[+p.line], cu = '#c8783a';
    const hv = hvBegin(g, st, { VW: 980, VH: 560, y0: 10 }, { VW: 620, VH: 760, y0: 10 });
    const por = hv.por;
    const ty = por ? 720 : 520;
    hvTable(g, 10, hv.V.VW - 10, ty, { legH: 30 });
    /* 位置 */
    const lampX = por ? 70 : 60, lampY = por ? 150 : 300;
    const monoX = por ? 150 : 140, monoY = lampY - 50;
    const vx0 = por ? 70 : 380, vy0 = por ? 280 : 130, vw = por ? 480 : 420, vh = por ? 230 : 260;
    const mx = vx0 + vw * 0.72, my = vy0 + vh * 0.5;   // 金属をのせた輪の中心
    /* 水銀灯 */
    kBox(g, lampX - 34, lampY - 60, 68, 120, dk ? '#3a3f45' : '#5b636b', { r: 6 });
    kGlow(g, lampX, lampY, 40, '#a8c8ff', 0.7 + 0.1 * Math.sin(t * 40));
    kGlass(g, lampX - 10, lampY - 46, 20, 92, 10, { fill: 'rgba(200,225,255,0.85)' });
    /* 分光器（プリズムで色を分け、出口のすきまで 1 本の線を選ぶ） */
    const mw = por ? 200 : 210, mh = 100;
    kBox(g, monoX, monoY, mw, mh, dk ? '#4a4f55' : '#7d868e', { r: 6 });
    g.save(); rrPath(g, monoX + 8, monoY + 8, mw - 16, mh - 16, 4); g.fillStyle = '#0b0d10'; g.fill(); g.clip();
    const pcx = monoX + mw * 0.42, pcy = monoY + mh / 2;
    D.line(g, monoX + 8, pcy, pcx - 10, pcy, 'rgba(230,240,255,0.9)', 2);
    ML_LINES.forEach((Lx, i) => { const yy = monoY + 18 + i * (mh - 36) / 5; D.line(g, pcx + 10, pcy, monoX + mw - 8, yy, rgba(Lx.col, Lx === L ? 1 : 0.35), Lx === L ? 2.4 : 1.2); });
    g.beginPath(); g.moveTo(pcx - 14, pcy + 18); g.lineTo(pcx + 14, pcy + 18); g.lineTo(pcx, pcy - 20); g.closePath(); g.fillStyle = 'rgba(200,220,240,0.35)'; g.fill(); g.strokeStyle = 'rgba(220,235,250,0.8)'; g.lineWidth = 1; g.stroke();
    g.restore();
    const outY = monoY + 18 + (+p.line) * (mh - 36) / 5;
    /* 光の道すじ：分光器の出口 → 真空容器の石英の窓 → 金属 */
    const winX = vx0, beamY = my;
    g.save(); g.strokeStyle = rgba(L.col, 0.85); g.lineWidth = 4; if (L.lam < 380) g.setLineDash([8, 6]); g.beginPath(); g.moveTo(monoX + mw, outY); g.lineTo(winX - 10, beamY); g.lineTo(mx - 50, beamY); g.stroke(); g.restore();
    /* 真空容器（ガラス） */
    kGlass(g, vx0, vy0, vw, vh, 40, { fill: dk ? 'rgba(160,200,230,0.10)' : 'rgba(225,240,250,0.55)' });
    kMetal(g, winX - 6, beamY - 22, 12, 44, '#d8e4ec', { vert: true, r: 3 });
    /* 集電円筒（銅の金網） */
    const fx0 = vx0 + 60, fx1 = mx - 70, fy0 = beamY - 44, fy1 = beamY + 44;
    g.save(); g.strokeStyle = rgba(cu, 0.9); g.lineWidth = 1; for (let x = fx0; x <= fx1; x += 7) { g.beginPath(); g.moveTo(x, fy0); g.lineTo(x, fy1); g.stroke(); } for (let y = fy0; y <= fy1; y += 7) { g.beginPath(); g.moveTo(fx0, y); g.lineTo(fx1, y); g.stroke(); } g.restore();
    D.rect(g, fx0, fy0, fx1 - fx0, 3, cu); D.rect(g, fx0, fy1 - 3, fx1 - fx0, 3, cu);
    /* 電子 */
    for (const e of s.el) { const x = mx - 56 - e.x * (mx - 56 - fx1 - 20), y = beamY + e.y * 40 * (0.3 + e.x); D.circle(g, x, y, 3, '#5aa0ff'); }
    /* 金属の円柱 3 本をのせた輪（外から磁石で回す） */
    const ang0 = -Math.PI;
    D.circle(g, mx, my, 56, null, '#8a939b', 3);
    ['na', 'k', 'li'].forEach((k, i) => {
      const a = ang0 + i * TAU / 3 + (['na', 'k', 'li'].indexOf(p.metal) * -TAU / 3), x = mx + Math.cos(a) * 40, y = my + Math.sin(a) * 40;
      kMetal(g, x - 13, y - 18, 26, 36, k === 'na' ? '#d9d4c4' : k === 'k' ? '#cfd6dc' : '#e2e2da', { r: 6 });
      D.text(g, { na: 'Na', k: 'K', li: 'Li' }[k], x, y + 5, { size: 12, weight: 800, align: 'center', color: '#3a3f45', noClamp: true });
    });
    D.circle(g, mx, my, 6, '#5b636b');
    /* ナイフ（削るときに動く） */
    const kx = mx - 40 - 16 + Math.sin(s.knife * Math.PI * 6) * 6 * (s.knife > 0), ky = my - 26;
    kMetal(g, kx + 10, vy0 + 8, 6, ky - vy0 - 8, '#8a939b', { vert: true, r: 1 });
    g.save(); g.fillStyle = '#dfe5ea'; g.strokeStyle = '#5b636b'; g.lineWidth = 1; g.beginPath(); g.moveTo(kx + 4, ky); g.lineTo(kx + 18, ky); g.lineTo(kx + 6, ky + 26); g.closePath(); g.fill(); g.stroke(); g.restore();
    /* 電位計（象限電位計）：針の振れ */
    const ex = por ? 530 : 880, ey = por ? 600 : 430, er = 52;
    kBox(g, ex - 60, ey - 66, 120, 112, dk ? '#5a412b' : '#8a623c', { r: 6 });
    g.save(); g.beginPath(); g.arc(ex, ey, er, Math.PI, TAU); g.lineTo(ex + er, ey + 6); g.lineTo(ex - er, ey + 6); g.closePath(); g.fillStyle = dk ? '#2a2620' : '#f4efe4'; g.fill(); g.restore();
    for (let k = 0; k <= 10; k++) { const a = Math.PI + k / 10 * Math.PI; D.line(g, ex + Math.cos(a) * er * 0.82, ey + Math.sin(a) * er * 0.82, ex + Math.cos(a) * er * 0.95, ey + Math.sin(a) * er * 0.95, dk ? '#e6dcc4' : '#3b3528', 1); }
    const na = Math.PI + s.q / 10 * Math.PI;
    D.line(g, ex, ey, ex + Math.cos(na) * er * 0.9, ey + Math.sin(na) * er * 0.9, '#c0392b', 2);
    D.circle(g, ex, ey, 3.5, '#5b636b');
    kWire(g, [[fx0 + 20, fy1], [fx0 + 20, vy0 + vh + 14], [ex - 40, vy0 + vh + 14], [ex - 40, ey - 66]], cu, 2);
    /* 電位差計（抵抗線の上をすべらせる接点で、円筒の電位を決める） */
    const px0 = por ? 70 : 400, px1 = por ? 380 : 760, pyy = ty - 22;
    kBox(g, px0 - 10, pyy - 12, px1 - px0 + 20, 24, dk ? '#5a412b' : '#a0703f', { r: 3, shadow: false });
    D.line(g, px0, pyy, px1, pyy, '#c9ced3', 2);
    const sxp = px0 + (p.V + 3.5) / 4.5 * (px1 - px0);
    kMetal(g, sxp - 5, pyy - 18, 10, 22, '#c9a24a', { r: 2 });
    kWire(g, [[mx, my + 56], [mx, vy0 + vh + 30], [sxp, vy0 + vh + 30], [sxp, pyy - 18]], cu, 2);
    hv.end();
    const fs = hv.fs, SX = hv.SX, SY = hv.SY;
    kLabel(g, '水銀灯', SX(lampX), SY(lampY + 60) + fs + 6, { size: fs, align: 'center' });
    kLabel(g, '分光器', SX(monoX + mw / 2), SY(monoY) - 8, { size: fs, align: 'center' });
    kLabel(g, '真空の容器（中で金属を削る）', SX(vx0 + vw / 2), SY(vy0) - 8, { size: fs, weight: 700, align: 'center' });
    kLabel(g, '集電円筒（銅の金網）', SX((fx0 + fx1) / 2), SY(fy1) + fs + 8, { size: fs - 1, align: 'center' });
    kLabel(g, '電位計', SX(ex), SY(ey - 66) - 8, { size: fs, align: 'center' });
    nvChip(g, 14, 22, `電位計の振れの速さ ${fmtFix(s.rate || 0, 2)} 目盛り/秒`, (s.rate || 0) > 0.001 ? C('q-force') : '#2f9e44', { size: 12 });
    kLabel(g, `電位差計 V ＝ ${fmtFix(p.V, 2)} V`, SX((px0 + px1) / 2), SY(pyy - 18) - 8, { size: fs, weight: 800, align: 'center' });
    if (s.knife > 0) kLabel(g, '削っている', SX(kx), SY(ky) - 6, { size: fs - 1, align: 'right' });
  },
  readouts(s, p) {
    return [
      { label: '光の振動数', sym: 'ν', v: mlNu(p) / 1e14, unit: '×10¹⁴ Hz', sig: 4 },
      { label: '集電円筒の電位', sym: 'V', v: p.V, unit: 'V', digits: 2 },
      { label: '電位計の振れの速さ（電流）', v: s.rate || 0, unit: '目盛り/秒', digits: 2 },
      { label: '表面を削ってからの時間', v: s.age, unit: 's', digits: 0 },
    ];
  },
  readNote: '金属の表面はすぐによごれ、電子が出にくくなります。ミリカンは測る直前に、真空の中でナイフで表面を削りました。仕事関数は今の値を使っています。',
  series: [{ key: 'r', label: '振れの速さ', unit: '目盛り/秒', get: s => s.rate || 0 }],
});
(() => {
  const old = HISTORY_MODS['H-22'];
  if (old) defineHistory(Object.assign({}, old, {
    sim: H_MILLI, preset: null,
    columns: [
      { key: 'nu', label: '光の振動数', sym: 'ν', unit: '×10¹⁴ Hz', get: (s, p) => mlNu(p) / 1e14, sig: 4 },
      { key: 'V0', label: '阻止電圧', sym: 'V_0', unit: 'V', get: (s, p) => -p.V, digits: 2 },
    ],
    steps: Object.assign({}, old.steps, {
      apparatus: '<p>ミリカンは 1916 年、「真空の中の工作室」とよばれる装置を作りました。ガラスの真空容器の中に、ナトリウム・カリウム・リチウムの円柱をのせた輪があり、外から磁石で回して、ナイフで表面を削ってから光を当てます。表面がよごれていると、正しい値が出ないからです。</p><p>光は水銀灯の光を分光器に通し、1 本の線（1 つの振動数）だけを取り出しました。飛び出した電子は銅の金網の円筒で集め、たまった電気を電位計の振れで測ります。円筒の電位を電位差計で負にしていき、電位計が振れなくなる電圧（阻止電圧 V₀）を求めました。</p>',
      measure: '<ol><li>「ナイフで表面を削る」</li><li>線を選び、電位差計の電圧を下げていって、電位計の振れの速さがちょうど 0 になる所に合わせる</li><li>「いまの値を記録」</li><li>線を変えて、4 本以上でくり返す（緑の線では電子が出ないことも確かめる）</li></ol>',
    }),
  }));
})();


/* ---------- H-02 ガリレイの 2 つの振り子とホイヘンスのサイクロイド ---------- */
/* A：小さく振らせる振り子、B：大きく振らせる振り子。同じ長さ。B にはホイヘンスの板（サイクロイド）をつけられる */
const PEN_G = 9.8;
const H_PEND = defineSim({
  id: 'H-pend', title: 'ガリレイの 2 つの振り子', timeUnit: 's', dt: 1 / 480, speeds: [0.5, 1, 2, 4], clockDigits: 1, tools: ['watch'],
  params: [
    { key: 'L', label: '糸の長さ（2 つとも同じ）', sym: 'L', unit: 'm', min: 0.5, max: 3, step: 0.05, value: 1, reset: true },
    { key: 'thA', label: '振り子 A の振れ角（小さく）', sym: 'θ_A', unit: '°', min: 2, max: 20, step: 1, value: 5, reset: true },
    { key: 'thB', label: '振り子 B の振れ角', sym: 'θ_B', unit: '°', min: 5, max: 80, step: 1, value: 40, reset: true },
    { key: 'cyc', label: 'B にホイヘンスのサイクロイドの板をつける', type: 'check', value: false, reset: true },
  ],
  init(p) {
    const B = { th: p.thB * DEG, w: 0, s: p.L * Math.sin(p.thB * DEG), v: 0 };
    return { a: p.thA * DEG, wa: 0, b: B.th, wb: 0, sb: B.s, vb: 0, nA: 0, nB: 0, tA: [], tB: [], TA: NaN, TB: NaN };
  },
  update(s, p, dt) {
    const L = p.L, k = PEN_G / L;
    const step = (th, w) => {   // RK4（ふつうの振り子）
      const f = x => -k * Math.sin(x);
      const k1t = w, k1w = f(th), k2t = w + k1w * dt / 2, k2w = f(th + k1t * dt / 2), k3t = w + k2w * dt / 2, k3w = f(th + k2t * dt / 2), k4t = w + k3w * dt, k4w = f(th + k3t * dt);
      return [th + (k1t + 2 * k2t + 2 * k3t + k4t) * dt / 6, w + (k1w + 2 * k2w + 2 * k3w + k4w) * dt / 6];
    };
    const wa0 = s.wa; [s.a, s.wa] = step(s.a, s.wa);
    if (wa0 > 0 && s.wa <= 0) { const tc = s.t + dt * wa0 / (wa0 - s.wa); s.tA.push(tc); s.nA++; if (s.tA.length > 1) s.TA = (s.tA[s.tA.length - 1] - s.tA[0]) / (s.tA.length - 1); }
    if (p.cyc) {
      /* サイクロイドに沿って動くおもり：弧の長さ s は単振動 s″ ＝ −(g/L) s。糸の向き θ は sin θ ＝ s／L */
      const v0 = s.vb; s.vb += -k * s.sb * dt; s.sb += s.vb * dt;
      s.b = Math.asin(clamp(s.sb / L, -1, 1)); s.wb = s.vb / (L * Math.cos(s.b) || 1);
      if (v0 > 0 && s.vb <= 0) { const tc = s.t + dt * v0 / (v0 - s.vb); s.tB.push(tc); s.nB++; if (s.tB.length > 1) s.TB = (s.tB[s.tB.length - 1] - s.tB[0]) / (s.tB.length - 1); }
    } else {
      const wb0 = s.wb; [s.b, s.wb] = step(s.b, s.wb);
      if (wb0 > 0 && s.wb <= 0) { const tc = s.t + dt * wb0 / (wb0 - s.wb); s.tB.push(tc); s.nB++; if (s.tB.length > 1) s.TB = (s.tB[s.tB.length - 1] - s.tB[0]) / (s.tB.length - 1); }
    }
  },
  draw(g, s, p, st) {
    st.paper({ world: false });
    const dk = Theme.dark, wood = dk ? '#7a5636' : '#a0703f', lead = '#6f7780';
    const hv = hvBegin(g, st, { VW: 900, VH: 470 });
    const V = hv.V;
    /* 天井の梁。糸の長さは画面では同じ長さにかき、L は寸法線で示す */
    const beamY = 36, pa = V.VW * 0.22, pb = V.VW * 0.62, Lr = Math.min(V.VH - beamY - 100, (V.VW * 0.38 - 24) / 0.985);
    /* 天井（しっくい）と、天井に打ちつけた梁 */
    g.save(); const cg = g.createLinearGradient(0, -40, 0, beamY - 18); cg.addColorStop(0, dk ? '#3a3f45' : '#d8d2c4'); cg.addColorStop(1, dk ? '#2c3136' : '#ebe5d8');
    g.fillStyle = cg; g.fillRect(-200, -40, V.VW + 400, beamY - 18 + 40); g.restore();
    kMetal(g, -200, beamY - 20, V.VW + 400, 20, wood, { r: 0 });
    for (const x of [pa, pb]) { kMetal(g, x - 9, beamY - 4, 18, 8, '#5b636b', { r: 2 }); }
    /* 振り子 A（小さく振る） */
    const ax = pa + Lr * Math.sin(s.a), ay = beamY + Lr * Math.cos(s.a);
    D.circle(g, pa, beamY, 4, '#5b636b');
    g.save(); g.setLineDash([3, 4]); g.strokeStyle = rgba(C('ink-3'), 0.85); g.lineWidth = 1.2; g.beginPath(); g.arc(pa, beamY, Lr, Math.PI / 2 - p.thA * DEG, Math.PI / 2 + p.thA * DEG); g.stroke(); g.restore();
    D.line(g, pa, beamY, ax, ay, C('ink-2'), 1.2);
    kBall(g, ax, ay, 16, lead);
    /* 振り子 B（大きく振る）。サイクロイドの板をつけたときは、糸が板に巻きつく */
    D.circle(g, pb, beamY, 4, '#5b636b');
    const a4 = Lr / 4;
    let bx, by;
    if (p.cyc) {
      for (const sg of [-1, 1]) {
        g.save(); g.beginPath();
        for (let i = 0; i <= 40; i++) { const ps = Math.PI * 0.92 * i / 40, x = pb + sg * a4 * (ps - Math.sin(ps)), y = beamY + a4 * (1 - Math.cos(ps)); i ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.lineTo(pb + sg * a4 * 2.75, beamY); g.closePath(); g.fillStyle = dk ? '#5b6670' : '#9aa3ab'; g.fill(); g.strokeStyle = '#3a4048'; g.lineWidth = 1.2; g.stroke(); g.restore();
      }
      const ph = 2 * s.b, sg = Math.sign(ph) || 1, A = Math.abs(ph);
      bx = pb + sg * a4 * (A + Math.sin(A)); by = beamY + Lr - a4 * (1 - Math.cos(A));
      const cx = pb + sg * a4 * (A - Math.sin(A)), cy = beamY + a4 * (1 - Math.cos(A));
      g.save(); g.strokeStyle = C('ink-2'); g.lineWidth = 1.4; g.beginPath(); g.moveTo(pb, beamY);
      for (let i = 1; i <= 16; i++) { const u = A * i / 16; g.lineTo(pb + sg * a4 * (u - Math.sin(u)), beamY + a4 * (1 - Math.cos(u))); }
      g.lineTo(bx, by); g.stroke(); g.restore();
      g.save(); g.setLineDash([3, 4]); g.strokeStyle = rgba(C('ink-3'), 0.5); g.lineWidth = 1; g.beginPath();
      for (let i = -40; i <= 40; i++) { const u = 2 * p.thB * DEG * i / 40, sgn = Math.sign(u) || 1, U = Math.abs(u); const x = pb + sgn * a4 * (U + Math.sin(U)), y = beamY + Lr - a4 * (1 - Math.cos(U)); i === -40 ? g.moveTo(x, y) : g.lineTo(x, y); }
      g.stroke(); g.restore();
    } else {
      bx = pb + Lr * Math.sin(s.b); by = beamY + Lr * Math.cos(s.b);
      g.save(); g.setLineDash([3, 4]); g.strokeStyle = rgba(C('ink-3'), 0.85); g.lineWidth = 1.2; g.beginPath(); g.arc(pb, beamY, Lr, Math.PI / 2 - p.thB * DEG, Math.PI / 2 + p.thB * DEG); g.stroke(); g.restore();
      D.line(g, pb, beamY, bx, by, C('ink-2'), 1.2);
    }
    kBall(g, bx, by, 16, lead);
    hv.end();
    const fs = hv.fs, SX = hv.SX, SY = hv.SY;
    const lab = (x, txt) => kLabel(g, txt, SX(x), SY(beamY + Lr) + 44 * hv.k + fs, { size: fs, weight: 700, align: 'center' });
    lab(pa, `A：${p.thA}° で振らせる`);
    lab(pb, `B：${p.thB}° で振らせる`);
    const cnt = (x, n, T) => kLabel(g, `${n} 往復　周期 ${Number.isFinite(T) ? fmtFix(T, 3) + ' s' : '—'}`, SX(x), SY(beamY + Lr) + 44 * hv.k + 2 * fs + 10, { size: fs, align: 'center' });
    cnt(pa, s.nA, s.TA); cnt(pb, s.nB, s.TB);
    if (p.cyc) kLabel(g, 'サイクロイドの板', SX(pb + a4 * 2.9), SY(beamY + a4 * 1.2), { size: fs - 1 });
    /* 糸の長さの寸法線 */
    const dx = SX(pa - 120);
    D.arrow(g, dx, SY(beamY + Lr / 2), dx, SY(beamY) + 2, C('ink-2'), 1.2, 6); D.arrow(g, dx, SY(beamY + Lr / 2), dx, SY(beamY + Lr), C('ink-2'), 1.2, 6);
    kLabel(g, `L ＝ ${fmtFix(p.L, 2)} m`, dx + 6, SY(beamY + Lr / 2) + 4, { size: fs });
  },
  readouts(s, p) {
    return [
      { label: '振り子 A の周期（小さい振れ）', sym: 'T_A', v: s.TA, unit: 's', digits: 3 },
      { label: '振り子 B の周期', sym: 'T_B', v: s.TB, unit: 's', digits: 3 },
      { label: 'B が A より遅れた往復の数', v: s.nA - s.nB, unit: '往復', digits: 0 },
    ];
  },
  readNote: '空気の抵抗は無視しています。周期は、手を離してからの往復の時刻から自動で求めます。',
  series: [{ key: 'b', label: 'B の振れ角', sym: 'θ_B', unit: '°', get: s => s.b / DEG }, { key: 'a', label: 'A の振れ角', sym: 'θ_A', unit: '°', get: s => s.a / DEG }],
});
(() => {
  const old = HISTORY_MODS['H-02'];
  if (old) defineHistory(Object.assign({}, old, {
    sim: H_PEND, preset: null, minRows: 3,
    columns: [
      { key: 'th', label: 'B の振れ角', sym: 'θ_B', unit: '°', get: (s, p) => p.thB, digits: 0 },
      { key: 'T', label: 'B の周期', sym: 'T_B', unit: 's', get: s => s.TB, digits: 3 },
      { key: 'TA', label: 'A の周期', sym: 'T_A', unit: 's', get: s => s.TA, digits: 3 },
      { key: 'r', label: '周期の比 T_B／T_A', calc: r => r.T / r.TA, digits: 4 },
    ],
    graph: { mode: 'table', table: { x: 'th', y: 'r', fit: 'none' } },
    steps: Object.assign({}, old.steps, {
      apparatus: '<p>ガリレイは 1602 年の手紙で、長さの同じ 2 つの振り子を、一方は大きく、もう一方は小さく振らせて比べた、と書いています。1638 年の『新科学対話』では、長さ 4〜5 ブラッチョ（約 2.5 m）の糸に鉛の球をつるしています。</p><p>ここでは 2 つの振り子を同時に放し、往復の数と周期を比べます。ホイヘンスは 1673 年の『振子時計』で、糸の根もとに「サイクロイド」の形の板をつけると、振れ幅によらず周期が同じになることを示しました。</p>',
      measure: '<ol><li>A は 5°、B も 5° にして再生し、10 往復ほどしたら「いまの値を記録」</li><li>B の振れ角を 20°、40°、60°、80° と変えて、同じように記録</li><li>「サイクロイドの板をつける」にして、80° でも記録してみる</li></ol>',
      analyze: '<p>横軸に B の振れ角、縦軸に周期の比 T<sub>B</sub>／T<sub>A</sub> をとります。比が 1 なら、振れ幅によらず周期が同じ（等時性）です。小さい角度ではどうでしょうか。大きい角度ではどうでしょうか。</p>',
    }),
    result: rows => rows.length ? `<p>${rows.map(r => `${fmtFix(r.th, 0)}°：比 <b>${fmtFix(r.T / r.TA, 4)}</b>`).join('、')}</p><p class="note">30° で約 1.017、60° で約 1.073、80° で約 1.14 倍になるはずです（サイクロイドの板をつけると 1）。</p>` : '',
  }));
})();


/* ---------- H-03 トリチェリ：ガラス管・水銀の皿・管を支える台 ---------- */
SIMS['H-torr'].draw = function (g, s, p, st) {
  const c = h3Calc(p), Lt = c.Lt, dk = Theme.dark;
  st.fit(-0.72 * Lt, 1.0 * Lt, -0.2 * Lt, 1.06 * Lt, { l: 14, r: 14, t: 14, b: 14 });
  st.paper(); st.cellNote();
  const hg = c.hg, liqA = hg ? '#737c85' : mixHex(C('water'), '#1c4f7a', 0.15), liqB = hg ? '#eef2f5' : mixHex(C('water'), '#ffffff', 0.3);
  const metal = (x0, x1) => { const gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, liqA); gr.addColorStop(0.35, liqB); gr.addColorStop(0.7, mixHex(liqA, liqB, 0.4)); gr.addColorStop(1, liqA); return gr; };
  /* 皿（陶器の鉢）。上から少し見下ろした形：奥の縁 → 液面 → （管）→ 手前の胴 */
  const dl = st.X(-0.3 * Lt), dr = st.X(0.3 * Lt), dcx = (dl + dr) / 2, drx = (dr - dl) / 2, dry = drx * 0.16;
  const dTop = st.Y(0.04 * Lt), dBot = st.Y(-0.1 * Lt), surf = st.Y(0);
  const pot = g2 => { const bg = g2.createLinearGradient(dl, 0, dr, 0); bg.addColorStop(0, dk ? '#5a5048' : '#c9b79a'); bg.addColorStop(0.4, dk ? '#8a7e70' : '#efe3cc'); bg.addColorStop(1, dk ? '#4a4038' : '#b39f80'); return bg; };
  /* 奥の縁（鉢の内側） */
  g.save(); g.beginPath(); g.ellipse(dcx, dTop, drx, dry, 0, 0, TAU); g.fillStyle = dk ? '#3a332c' : '#a8987c'; g.fill(); g.restore();
  /* 液面（だ円） */
  const sRx = drx * 0.94, sRy = dry * 0.94;
  g.save(); g.beginPath(); g.ellipse(dcx, surf, sRx, sRy, 0, 0, TAU); g.fillStyle = metal(dl, dr); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 1; g.stroke(); g.restore();
  /* 台とクランプ（管を支える） */
  const sx = st.X(0.62 * Lt), fy = st.Y(-0.14 * Lt);
  kMetal(g, sx - st.L(0.12 * Lt), fy - 8, st.L(0.24 * Lt), 9, '#6d767e', { r: 2 });
  kMetal(g, sx - 4, st.Y(0.92 * Lt), 8, fy - 8 - st.Y(0.92 * Lt), '#a9b2ba', { vert: true, r: 2 });
  /* ガラス管：管の向きに回して描く */
  const ux = Math.sin(c.a), uy = Math.cos(c.a), w = Lt * 0.024, by = -c.dip;
  const base = [st.X(0), st.Y(by)], ang = -c.a;   // 画面では上向きが −y
  g.save(); g.beginPath(); g.rect(-9999, -9999, 20000, 9999 + surf); g.clip();
  g.translate(base[0], base[1]); g.rotate(c.a);
  const W = st.L(w), Lpx = st.L(Lt), lenPx = st.L(c.len);
  /* 液柱 */
  g.save(); rrPath(g, -W + 2, -lenPx, 2 * W - 4, lenPx, 1); g.fillStyle = metal(-W, W); g.fill(); g.restore();
  /* 液面の形（水銀は上に凸、水は下に凹） */
  if (!c.full) { g.save(); g.fillStyle = hg ? liqB : rgba(C('sheet'), 0.9); g.beginPath(); const ew = Math.max(0.5, W - 2); if (hg) g.ellipse(0, -lenPx, ew, 4, 0, Math.PI, TAU); else g.ellipse(0, -lenPx, ew, 3, 0, 0, Math.PI); g.fill(); g.restore(); }
  /* ガラス */
  kGlass(g, -W, -Lpx, 2 * W, Lpx + 3, W, { fill: dk ? 'rgba(160,200,230,0.10)' : 'rgba(220,238,250,0.35)' });
  g.save(); g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-W * 0.45, -Lpx + W); g.lineTo(-W * 0.45, -6); g.stroke(); g.restore();
  g.restore();
  /* 液面の下に沈んだ管の口（液面ごしにうっすら） */
  g.save(); g.globalAlpha = 0.35; D.line(g, base[0] - st.L(w), surf, base[0] - st.L(w), surf + 6, '#ffffff', 1); D.line(g, base[0] + st.L(w), surf, base[0] + st.L(w), surf + 6, '#ffffff', 1); g.restore();
  /* 手前の鉢の胴（液面より下を隠す） */
  g.save(); g.beginPath(); g.moveTo(dl, dTop); g.ellipse(dcx, dTop, drx, dry, 0, Math.PI, 0, true); g.lineTo(dr - 10, dBot); g.ellipse(dcx, dBot, drx - 10, dry * 0.8, 0, 0, Math.PI, false); g.closePath();
  g.fillStyle = pot(g); g.fill(); g.strokeStyle = dk ? '#2a2420' : '#7a6a50'; g.lineWidth = 1.5; g.stroke(); g.restore();
  /* クランプの腕：台の柱から管へ */
  const t = c.Lt * 0.55, cp = [st.X(ux * t), st.Y(by + uy * t)];
  kMetal(g, Math.min(cp[0], sx), cp[1] - 4, Math.abs(sx - cp[0]), 8, '#8a939b', { r: 2 });
  kMetal(g, cp[0] - st.L(w) - 4, cp[1] - 8, st.L(2 * w) + 8, 16, '#5b636b', { r: 3 });
  /* 高さの寸法線 */
  const top = c.top, xm = -0.52 * Lt;
  D.line(g, st.X(-0.62 * Lt), st.Y(top), st.X(ux * c.len) - 6, st.Y(top), C('q-force'), 1.2, [5, 4]);
  D.line(g, st.X(-0.62 * Lt), st.Y(0), dl + 6, st.Y(0), C('q-force'), 1.2, [5, 4]);
  D.arrow(g, st.X(xm), st.Y(top / 2), st.X(xm), st.Y(top), C('q-force'), 1.6, 8);
  D.arrow(g, st.X(xm), st.Y(top / 2), st.X(xm), st.Y(0), C('q-force'), 1.6, 8);
  const hv = hg ? `${fmtFix(top * 100, 1)} cm` : `${fmtFix(top, 2)} m`;
  kLabel(g, hv, st.X(xm) + 8, st.Y(top / 2), { size: 15, weight: 800, color: C('q-force') });
  kLabel(g, '鉢の液面からの高さ', st.X(xm) + 8, st.Y(top / 2) + 20, { size: 11 });
  if (!c.full) {
    const tt = (c.len + Lt) / 2, m = [st.X(ux * tt) + st.L(w) + 8, st.Y(by + uy * tt)];
    kLabel(g, 'トリチェリの真空', m[0], m[1] + 4, { size: 12, weight: 700, color: C('q-vel') });
  } else kLabel(g, '管を傾けたら、液体が管の先まで満ちた（真空が消えた）', 12, 24, { size: 12, color: C('q-force') });
  kLabel(g, hg ? '水銀を入れた鉢' : '水を入れた鉢', dcx, dBot + dry + 16, { size: 11, align: 'center' });
};

