'use strict';
/* ============================================================
   描画キット：いろいろなページで使う、立体感のある器具や粒子の絵
   ============================================================ */
/* 小さな絵を一度だけ描いて使い回す（粒子をたくさん描くときに速い） */
const K_SPR = new Map();
function kSprite(key, w, h, fn) {
  const dpr = Math.min(3, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1);
  const k = `${key}|${w}|${h}|${dpr}|${Theme.dark ? 1 : 0}`;
  let c = K_SPR.get(k);
  if (!c) {
    c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * dpr)); c.height = Math.max(1, Math.ceil(h * dpr));
    const g = c.getContext('2d'); g.scale(dpr, dpr); fn(g, w, h);
    if (K_SPR.size > 600) K_SPR.clear();
    K_SPR.set(k, c);
  }
  return c;
}
function kDrawSprite(g, spr, x, y, w, h) { g.drawImage(spr, x - w / 2, y - h / 2, w, h); }
/* ぼんやり光る円 */
function kGlow(g, x, y, r, col, a = 1) {
  if (!(r > 0.5)) return;
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, rgba(col, 0.9 * a)); gr.addColorStop(0.35, rgba(col, 0.45 * a)); gr.addColorStop(1, rgba(col, 0));
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
}
/* 陰影のある球 */
function kBallPaint(g, x, y, r, col, edge) {
  const gr = g.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.08, x, y, r);
  gr.addColorStop(0, mixHex(col, '#ffffff', 0.75)); gr.addColorStop(0.45, col); gr.addColorStop(1, mixHex(col, '#000000', 0.45));
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  if (edge) { g.strokeStyle = edge; g.lineWidth = 0.8; g.stroke(); }
}
function kBall(g, x, y, r, col, edge) {
  if (r < 1.2) { D.circle(g, x, y, Math.max(0.6, r), col); return; }
  const R = Math.ceil(r * 2 + 2), spr = kSprite('ball' + col + (edge || ''), R, R, (c) => kBallPaint(c, R / 2, R / 2, r, col, edge));
  kDrawSprite(g, spr, x, y, R, R);
}
/* 光る粒子（電子・中性子など） */
function kParticle(g, x, y, r, col, glow = 2.6) {
  const R = Math.ceil(r * glow * 2 + 2);
  const spr = kSprite('pt' + col + r + glow, R, R, (c) => { kGlow(c, R / 2, R / 2, r * glow, col, 0.8); kBallPaint(c, R / 2, R / 2, r, col); });
  kDrawSprite(g, spr, x, y, R, R);
}
const K_PROTON = '#e5484d', K_NEUTRON = '#8f9aa6';
/* 陽子（赤）と中性子（灰）を詰めた原子核。big のときは表面だけ描いて、球として見せる */
function kNucleus(g, x, y, Z, N, r, o = {}) {
  const A = Z + N;
  if (A <= 0) return;
  if (A === 1) { kBall(g, x, y, r, Z ? K_PROTON : K_NEUTRON, 'rgba(0,0,0,0.35)'); return; }
  const key = `nuc${Z}_${N}_${Math.round(r * 2)}`;
  const R = Math.ceil(r * 2 + 4);
  const spr = kSprite(key, R, R, (c) => {
    const cx = R / 2, cy = R / 2, n = Math.min(A, 60), rb = n < 5 ? r * (n === 2 ? 0.5 : 0.48) : r / Math.sqrt(n) * 0.92;
    /* らせん状に並べ、奥（z が小さい）から描く */
    const pts = [];
    for (let i = 0; i < n; i++) {
      const zz = 1 - 2 * (i + 0.5) / n, rr = Math.sqrt(1 - zz * zz), th = i * 2.39996;
      const rad = (r - rb) * (n < 5 ? 1.05 : 1);
      pts.push({ x: Math.cos(th) * rr * rad, y: Math.sin(th) * rr * rad * 0.96, z: zz });
    }
    pts.sort((a, b) => a.z - b.z);
    /* 陽子と中性子をまぜる（決まった順に） */
    const Zs = Math.round(Z * n / A);
    let zp = Zs;
    pts.forEach((pt, i) => {
      const wantP = Math.round((i + 1) * Zs / n) - Math.round(i * Zs / n) > 0 && zp > 0;
      if (wantP) zp--;
      const col = wantP ? K_PROTON : K_NEUTRON;
      const sh = 0.75 + 0.25 * (pt.z + 1) / 2;
      kBallPaint(c, cx + pt.x, cy + pt.y, rb * sh, col, 'rgba(0,0,0,0.25)');
    });
  });
  kDrawSprite(g, spr, x, y, R, R);
}
/* 光子（波の束）。x0,y0 から x1,y1 へ、ph で波が進む */
function kPhoton(g, x0, y0, x1, y1, col, o = {}) {
  const L = Math.hypot(x1 - x0, y1 - y0); if (L < 1) return;
  const ux = (x1 - x0) / L, uy = (y1 - y0) / L, amp = o.amp || 5, wl = o.wl || 10, ph = o.ph || 0, env = o.env !== false;
  g.save(); g.lineCap = 'round';
  for (const [w, a] of [[o.w ? o.w * 2.6 : 5, 0.22], [o.w || 1.8, 1]]) {
    g.strokeStyle = rgba(col, a * (o.alpha ?? 1)); g.lineWidth = w; g.beginPath();
    const n = Math.max(24, Math.round(L / 1.2));
    for (let i = 0; i <= n; i++) {
      const t = i / n, e = env ? Math.sin(Math.PI * t) : 1, wv = Math.sin((t * L / wl - ph) * TAU) * amp * e;
      const x = x0 + ux * L * t - uy * wv, y = y0 + uy * L * t + ux * wv;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  }
  g.restore();
}
/* 真空のガラス管（角の丸い管）。中の範囲を返す */
function kGlass(g, x, y, w, h, r, o = {}) {
  g.save();
  rrPath(g, x, y, w, h, r);
  const gr = g.createLinearGradient(0, y, 0, y + h);
  if (Theme.dark) { gr.addColorStop(0, 'rgba(160,200,230,0.16)'); gr.addColorStop(0.5, 'rgba(120,160,200,0.07)'); gr.addColorStop(1, 'rgba(160,200,230,0.14)'); }
  else { gr.addColorStop(0, 'rgba(220,238,250,0.85)'); gr.addColorStop(0.5, 'rgba(240,248,253,0.55)'); gr.addColorStop(1, 'rgba(205,228,244,0.85)'); }
  g.fillStyle = o.fill || gr; g.fill();
  g.strokeStyle = Theme.dark ? 'rgba(190,220,240,0.6)' : 'rgba(90,130,160,0.75)'; g.lineWidth = 1.6; g.stroke();
  g.restore();
}
function kGlassShine(g, x, y, w, h, r) {
  g.save(); rrPath(g, x, y, w, h, r); g.clip();
  g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = Math.max(2, h * 0.04); g.lineCap = 'round';
  g.beginPath(); g.moveTo(x + r * 0.9, y + h * 0.12); g.lineTo(x + w - r * 0.9, y + h * 0.12); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = Math.max(1, h * 0.02);
  g.beginPath(); g.moveTo(x + r, y + h * 0.88); g.lineTo(x + w * 0.55, y + h * 0.88); g.stroke();
  g.restore();
}
/* 金属の板（tone: 色） */
function kMetal(g, x, y, w, h, tone = '#aab4bd', o = {}) {
  g.save(); rrPath(g, x, y, w, h, o.r ?? 2);
  const vert = o.vert ?? (w < h);
  const gr = vert ? g.createLinearGradient(x, 0, x + w, 0) : g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, mixHex(tone, '#000000', 0.25)); gr.addColorStop(0.35, mixHex(tone, '#ffffff', 0.55)); gr.addColorStop(0.6, tone); gr.addColorStop(1, mixHex(tone, '#000000', 0.35));
  g.fillStyle = gr; g.fill(); g.strokeStyle = mixHex(tone, '#000000', 0.5); g.lineWidth = 1; g.stroke(); g.restore();
}
/* 角の丸い箱（器具の本体） */
function kBox(g, x, y, w, h, col, o = {}) {
  g.save();
  if (o.shadow !== false) { g.shadowColor = 'rgba(0,0,0,0.22)'; g.shadowBlur = 8; g.shadowOffsetY = 3; }
  rrPath(g, x, y, w, h, o.r ?? 8);
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, mixHex(col, '#ffffff', 0.18)); gr.addColorStop(1, mixHex(col, '#000000', 0.18));
  g.fillStyle = gr; g.fill(); g.restore();
  g.save(); rrPath(g, x, y, w, h, o.r ?? 8); g.strokeStyle = mixHex(col, '#000000', 0.45); g.lineWidth = 1.2; g.stroke(); g.restore();
}
/* ばねばかり（上に輪、中にばねと指針・目盛り、下にデジタルの読み）。x は中心、y は本体の上端 [px] */
function kSpringScale(g, cx, y, w, h, F, Fmax, o = {}) {
  D.line(g, cx, y - 4, cx, y + 2, C('ink-2'), 1.6); D.circle(g, cx, y - 9, 5, null, C('ink-2'), 1.6);
  kBox(g, cx - w / 2, y, w, h, o.body || '#ece6d6', { r: Math.min(10, w * 0.2) });
  const sw = Math.max(8, w * 0.26), sx = cx + w * 0.16, sTop = y + 8, sBot = y + h * 0.66;
  g.save(); rrPath(g, sx - sw / 2, sTop, sw, sBot - sTop, 3); g.fillStyle = '#fbfaf6'; g.fill(); g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1; g.stroke(); g.restore();
  const y0 = sTop + 6, y1 = sBot - 6, yOf = f => y0 + (y1 - y0) * clamp(f / Fmax, 0, 1.04);
  const fs = clamp(w * 0.15, 7.5, 10.5);
  for (let k = 0; k <= 10; k++) {
    const yk = y0 + (y1 - y0) * k / 10, maj = k % 2 === 0;
    D.line(g, sx - sw / 2 - (maj ? 6 : 3), yk, sx - sw / 2, yk, '#3a4148', 1);
    if (maj) D.text(g, String(+(Fmax * k / 10).toPrecision(3)), sx - sw / 2 - 8, yk + fs * 0.35, { size: fs, align: 'right', color: '#3a4148', noClamp: true });
  }
  const py = yOf(F);
  kSpring(g, sx, sTop + 1, sx, py - 2, { r: sw * 0.3, coils: 9, w: 1.3, col: '#8a939b' });
  D.line(g, sx - sw / 2 + 1, py, sx + sw / 2 - 1, py, '#e5484d', 2.4);
  g.save(); g.fillStyle = '#e5484d'; g.beginPath(); g.moveTo(sx - sw / 2 - 1, py); g.lineTo(sx - sw / 2 - 6, py - 3.5); g.lineTo(sx - sw / 2 - 6, py + 3.5); g.closePath(); g.fill(); g.restore();
  /* デジタルの読み */
  const lx = cx - w / 2 + 5, ly = sBot + 6, lw = w - 10, lh = y + h - 6 - ly;
  if (lh > 8) {
    g.save(); rrPath(g, lx, ly, lw, lh, 3); g.fillStyle = '#16201b'; g.fill(); g.restore();
    const txt = `${fmt(F, 3)} N`, size = Math.min(lh * 0.62, 14);
    g.save(); g.font = `700 ${size}px system-ui,sans-serif`; const tw = g.measureText(txt).width; g.restore();
    D.text(g, txt, lx + lw / 2, ly + lh / 2 + 1, { size: tw > lw - 6 ? size * (lw - 6) / tw : size, weight: 700, align: 'center', base: 'middle', color: '#8dffaa', noClamp: true });
  }
  D.line(g, cx, y + h, cx, y + h + 6, C('ink-2'), 1.6);
  return y + h + 6;
}
/* デジタル表示（計数器など） */
function kDigital(g, x, y, w, h, txt, o = {}) {
  kBox(g, x, y, w, h, o.body || '#3a4148', { r: 7 });
  const ix = x + 6, iy = y + 6, iw = w - 12, ih = h - (o.label ? 22 : 12);
  g.save(); rrPath(g, ix, iy, iw, ih, 4); g.fillStyle = '#0d1612'; g.fill(); g.restore();
  const col = o.color || '#7dffa0';
  g.save(); g.shadowColor = col; g.shadowBlur = 8;
  D.text(g, txt, ix + iw / 2, iy + ih / 2 + 1, { size: o.size || Math.round(ih * 0.62), weight: 700, align: 'center', base: 'middle', color: col, font: '"DSEG7 Classic","Consolas","Menlo",monospace' });
  g.restore();
  if (o.label) D.text(g, o.label, x + w / 2, y + h - 6, { size: 10.5, align: 'center', color: '#d4dade', weight: 700 });
}
/* 直角に曲げた導線（角を丸める） */
function kWire(g, pts, col, w = 2) {
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = col || C('ink'); g.lineWidth = w;
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
    const rr = Math.min(8, Math.hypot(x1 - x0, y1 - y0) / 2, Math.hypot(x2 - x1, y2 - y1) / 2);
    if (rr < 0.5) g.lineTo(x1, y1); else g.arcTo(x1, y1, x2, y2, rr);
  }
  g.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]); g.stroke(); g.restore();
}
/* 床・地面の影 */
function kShadow(g, x, y, w, a = 0.22) {
  g.save(); const gr = g.createRadialGradient(x, y, 0, x, y, w / 2); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, w / 2, Math.max(2, w * 0.09), 0, 0, TAU); g.fill(); g.restore();
}
/* 力学台車。x は中心、yb は車輪の下端、ang は車輪の回転角 */
function kCart(g, x, yb, w, h, col, o = {}) {
  const wr = o.wr || Math.max(3, h * 0.28), by = yb - wr * 1.15 - h * 0.62;
  kShadow(g, x, yb + 1, w * 1.05, 0.25);
  g.save(); rrPath(g, x - w / 2, by, w, h * 0.62, Math.min(6, h * 0.18));
  const gr = g.createLinearGradient(0, by, 0, by + h * 0.62); gr.addColorStop(0, mixHex(col, '#ffffff', 0.35)); gr.addColorStop(0.5, col); gr.addColorStop(1, mixHex(col, '#000000', 0.3));
  g.fillStyle = gr; g.fill(); g.strokeStyle = mixHex(col, '#000000', 0.5); g.lineWidth = 1.2; g.stroke(); g.restore();
  /* 上面のつや */
  D.line(g, x - w / 2 + 5, by + 2.5, x + w / 2 - 5, by + 2.5, 'rgba(255,255,255,0.55)', 1.5);
  for (const sx of [-1, 1]) {
    const cx = x + sx * (w / 2 - wr * 1.5), cy = yb - wr;
    D.circle(g, cx, cy, wr, '#2b3036', '#15181b', 1);
    D.circle(g, cx, cy, wr * 0.55, '#c9d0d6');
    g.save(); g.strokeStyle = '#5b636b'; g.lineWidth = 1;
    for (let k = 0; k < 3; k++) { const a = (o.ang || 0) + k * TAU / 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * wr * 0.55, cy + Math.sin(a) * wr * 0.55); g.stroke(); }
    g.restore();
    D.circle(g, cx, cy, 1.4, '#3a4148');
  }
  if (o.label) D.text(g, o.label, x, by + h * 0.31 + 4, { size: Math.max(10, Math.min(13, h * 0.3)), weight: 700, align: 'center', color: '#ffffff' });
  return { top: by, bot: yb };
}
/* 木の物体（角材）。ang は回転（ラジアン）、中心 x,y */
function kBlock(g, x, y, w, h, o = {}) {
  g.save(); g.translate(x, y); if (o.ang) g.rotate(o.ang);
  const col = o.col || '#d8a866';
  rrPath(g, -w / 2, -h / 2, w, h, Math.min(3, w * 0.08));
  const gr = g.createLinearGradient(0, -h / 2, 0, h / 2); gr.addColorStop(0, mixHex(col, '#ffffff', 0.25)); gr.addColorStop(1, mixHex(col, '#000000', 0.18));
  g.fillStyle = gr; g.fill();
  if (!o.col || o.wood) {
    g.save(); g.clip(); g.strokeStyle = 'rgba(120,70,20,0.28)'; g.lineWidth = 1;
    for (let i = 1; i < 5; i++) { const yy = -h / 2 + h * i / 5; g.beginPath(); g.moveTo(-w / 2, yy); g.bezierCurveTo(-w / 6, yy - h * 0.06, w / 6, yy + h * 0.06, w / 2, yy - h * 0.02); g.stroke(); }
    g.restore();
  }
  rrPath(g, -w / 2, -h / 2, w, h, Math.min(3, w * 0.08)); g.strokeStyle = mixHex(col, '#000000', 0.5); g.lineWidth = 1.2; g.stroke();
  D.line(g, -w / 2 + 3, -h / 2 + 2, w / 2 - 3, -h / 2 + 2, 'rgba(255,255,255,0.5)', 1.2);
  if (o.label) D.text(g, o.label, 0, 4, { size: Math.max(9.5, Math.min(13, h * 0.32)), weight: 700, align: 'center', color: o.labelColor || '#3b2405' });
  g.restore();
}
/* つるまきばね（立体的に、手前と奥の線を描き分ける） */
function kSpring(g, x0, y0, x1, y1, o = {}) {
  const L = Math.hypot(x1 - x0, y1 - y0); if (L < 2) return;
  const ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy, ny = ux;
  const n = o.coils || 12, r = o.r || 7, end = Math.min(L * 0.12, 8), col = o.col || '#7d8790';
  const P = t => { const s = end + (L - 2 * end) * t, a = t * n * TAU; return [x0 + ux * s + nx * Math.cos(a) * r + ux * Math.sin(a) * r * 0.25, y0 + uy * s + ny * Math.cos(a) * r + uy * Math.sin(a) * r * 0.25, Math.sin(a)]; };
  g.save(); g.lineCap = 'round';
  const steps = n * 16;
  for (const front of [false, true]) {
    g.strokeStyle = front ? col : mixHex(col, '#000000', 0.35); g.lineWidth = front ? (o.w || 2.2) : (o.w || 2.2) * 0.8;
    g.beginPath(); let pen = false;
    for (let i = 0; i <= steps; i++) {
      const [x, y, z] = P(i / steps), isF = z >= 0;
      if (isF === front) { pen ? g.lineTo(x, y) : g.moveTo(x, y); pen = true; } else pen = false;
    }
    g.stroke();
    if (front) { g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 0.8; g.stroke(); }
  }
  g.strokeStyle = col; g.lineWidth = o.w || 2.2;
  const a = P(0), b = P(1);
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(a[0], a[1]); g.moveTo(b[0], b[1]); g.lineTo(x1, y1); g.stroke();
  g.restore();
}
/* 光源（ランプのハウジングとレンズ） */
function kLamp(g, x, y, s, col, on, ang = 0) {
  g.save(); g.translate(x, y); g.rotate(ang);
  kBox(g, -22 * s, -15 * s, 34 * s, 30 * s, '#4a525b', { r: 5 * s });
  for (let i = 0; i < 3; i++) D.line(g, -16 * s + i * 7 * s, -12 * s, -16 * s + i * 7 * s, -4 * s, 'rgba(0,0,0,0.35)', 1.5);
  g.save(); g.beginPath(); g.ellipse(13 * s, 0, 5 * s, 13 * s, 0, 0, TAU);
  const lg = g.createLinearGradient(8 * s, 0, 18 * s, 0); lg.addColorStop(0, on ? mixHex(col, '#ffffff', 0.5) : '#9fb0bc'); lg.addColorStop(1, on ? col : '#6b7a85');
  g.fillStyle = lg; g.fill(); g.strokeStyle = '#2a3036'; g.lineWidth = 1.2; g.stroke(); g.restore();
  if (on) kGlow(g, 14 * s, 0, 22 * s, col, 0.8);
  g.restore();
}
/* 座標軸つきのグラフの枠（白い台紙） */
function kPlot(g, x, y, w, h) {
  g.save(); rrPath(g, x - 8, y - 8, w + 16, h + 16, 8); g.fillStyle = rgba(C('sheet'), 0.92); g.fill(); g.strokeStyle = rgba(C('ink-3'), 0.35); g.lineWidth = 1; g.stroke(); g.restore();
}
/* 曲線の下を塗る */
function kFillUnder(g, pts, y0, col, a0 = 0.45, a1 = 0.04) {
  if (pts.length < 2) return;
  let top = Infinity; for (const p of pts) top = Math.min(top, p[1]);
  const gr = g.createLinearGradient(0, top, 0, y0); gr.addColorStop(0, rgba(col, a0)); gr.addColorStop(1, rgba(col, a1));
  g.save(); g.beginPath(); g.moveTo(pts[0][0], y0); for (const p of pts) g.lineTo(p[0], p[1]); g.lineTo(pts[pts.length - 1][0], y0); g.closePath(); g.fillStyle = gr; g.fill(); g.restore();
}
/* 波長（nm）→ #rrggbb */
function wlHex(nm) { const [r, g, b] = wavelengthRGB(nm); return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1); }
/* 文字を背景つきで（図の上に重ねても読める） */
function kLabel(g, txt, x, y, o = {}) { D.text(g, txt, x, y, Object.assign({ size: 11, color: C('ink-2'), bg: rgba(C('sheet'), 0.86) }, o)); }
/* 床（上面の線と、その下の厚み） */
function kFloor(g, x0, y, x1, o = {}) {
  const d = o.d || 12, a = Math.min(x0, x1), w = Math.abs(x1 - x0);
  g.save(); const gr = g.createLinearGradient(0, y, 0, y + d);
  if (Theme.dark) { gr.addColorStop(0, '#4a4238'); gr.addColorStop(1, 'rgba(74,66,56,0)'); } else { gr.addColorStop(0, '#d9c7a6'); gr.addColorStop(1, 'rgba(217,199,166,0)'); }
  g.fillStyle = gr; g.fillRect(a, y, w, d); g.restore();
  D.line(g, a, y, a + w, y, Theme.dark ? '#b9a98c' : '#8a7354', 2);
}
/* 速さ（温度）に応じた色を、球の絵を使い回せるよう 12 段階で返す */
function kTemp(T, lo, hi) {
  const t = Math.round(clamp((T - lo) / (hi - lo), 0, 1) * 11) / 11;
  const stops = [[0, [52, 110, 210]], [0.5, [200, 200, 190]], [1, [225, 75, 40]]];
  const i = t > 0.5 ? 1 : 0, a = stops[i], b = stops[i + 1], u = (t - a[0]) / (b[0] - a[0]);
  const c = a[1].map((v, k) => Math.round(v + (b[1][k] - v) * u));
  return '#' + ((1 << 24) | (c[0] << 16) | (c[1] << 8) | c[2]).toString(16).slice(1);
}
/* 人（観測者など）の簡単な絵。x は中心、yb は足もと */
function kPerson(g, x, yb, h, col = '#3d7bd9') {
  const hr = h * 0.13;
  kShadow(g, x, yb, h * 0.5, 0.2);
  g.save(); rrPath(g, x - h * 0.16, yb - h * 0.72, h * 0.32, h * 0.42, h * 0.1); const bg = g.createLinearGradient(x - h * 0.16, 0, x + h * 0.16, 0); bg.addColorStop(0, mixHex(col, '#ffffff', 0.2)); bg.addColorStop(1, mixHex(col, '#000000', 0.25)); g.fillStyle = bg; g.fill(); g.restore();
  D.rect(g, x - h * 0.12, yb - h * 0.32, h * 0.09, h * 0.32, '#3a4148'); D.rect(g, x + h * 0.03, yb - h * 0.32, h * 0.09, h * 0.32, '#3a4148');
  kBall(g, x, yb - h * 0.72 - hr * 1.1, hr, '#f2c9a0');
}
/* スピーカー（音源）。右向き */
function kSpeaker(g, x, y, s, col = '#e8833a') {
  kBox(g, x - 12 * s, y - 12 * s, 16 * s, 24 * s, '#3a4148', { r: 3 * s });
  g.save(); g.beginPath(); g.moveTo(x + 4 * s, y - 7 * s); g.lineTo(x + 14 * s, y - 15 * s); g.lineTo(x + 14 * s, y + 15 * s); g.lineTo(x + 4 * s, y + 7 * s); g.closePath();
  const cg = g.createLinearGradient(x, 0, x + 14 * s, 0); cg.addColorStop(0, mixHex(col, '#000000', 0.2)); cg.addColorStop(1, mixHex(col, '#ffffff', 0.3)); g.fillStyle = cg; g.fill(); g.strokeStyle = '#2a2f35'; g.lineWidth = 1; g.stroke(); g.restore();
}
/* 速度計（アナログ）。v の大きさを針で示す。x,y は中心 */
function kSpeedo(g, x, y, r, v, vmax, o = {}) {
  g.save(); g.shadowColor = 'rgba(0,0,0,0.25)'; g.shadowBlur = 8; g.shadowOffsetY = 2;
  D.circle(g, x, y, r + 5, '#3a4148'); g.restore();
  const fg = g.createRadialGradient(x, y - r * 0.3, r * 0.1, x, y, r); fg.addColorStop(0, '#fbfaf6'); fg.addColorStop(1, '#e4e1d8');
  D.circle(g, x, y, r, fg);
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25, A = f => a0 + (a1 - a0) * f;
  const tk = niceTicks(0, vmax, 5);
  g.save(); g.strokeStyle = '#3c3c3c';
  for (let v2 = 0; v2 <= vmax + 1e-9; v2 += tk.step / 2) {
    const mj = Math.abs(v2 / tk.step - Math.round(v2 / tk.step)) < 1e-6, a = A(v2 / vmax), r1 = r * (mj ? 0.78 : 0.85);
    g.lineWidth = mj ? 1.6 : 1; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.93, y + Math.sin(a) * r * 0.93); g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); g.stroke();
    if (mj) D.text(g, tickLabel(v2, tk.step), x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.62 + 3.5, { size: Math.max(8.5, r * 0.17), align: 'center', color: '#3c3c3c' });
  }
  g.restore();
  /* 危険域風の色帯（上のほう） */
  g.save(); g.strokeStyle = 'rgba(229,72,77,0.55)'; g.lineWidth = r * 0.06; g.beginPath(); g.arc(x, y, r * 0.96, A(0.8), A(1)); g.stroke(); g.restore();
  const f = clamp(Math.abs(v) / vmax, 0, 1.03), a = A(f);
  D.text(g, o.unit || 'm/s', x, y - r * 0.28, { size: Math.max(9, r * 0.17), align: 'center', color: '#5a5a5a' });
  g.save(); g.strokeStyle = 'rgba(0,0,0,0.2)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 1, y + 2); g.lineTo(x + Math.cos(a) * r * 0.8 + 1, y + Math.sin(a) * r * 0.8 + 2); g.stroke();
  g.strokeStyle = '#d62828'; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - Math.cos(a) * r * 0.12, y - Math.sin(a) * r * 0.12); g.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); g.stroke(); g.restore();
  D.circle(g, x, y, r * 0.09, '#2a2a2a');
  g.save(); rrPath(g, x - r * 0.34, y + r * 0.5, r * 0.68, r * 0.3, 4); g.fillStyle = '#10201a'; g.fill(); g.restore();
  D.text(g, o.txt || fmtFix(v, 2), x, y + r * 0.71, { size: Math.max(9, r * 0.2), weight: 700, align: 'center', color: '#8dffa8' });
  if (o.label) D.text(g, o.label, x, y + r + 20, { size: 11, weight: 700, align: 'center', color: C('ink-2') });
}

