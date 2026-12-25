'use strict';
/* ============================================================
   物理実験帳 — 共通基盤
   ============================================================ */

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const sq = x => x * x;
const hyp = Math.hypot;

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) {
    for (const k in props) {
      const v = props[k];
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  for (const kid of kids.flat(3)) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

/* ----- 数の表記 ----- */
const SUPMAP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
const toSup = n => String(n).split('').map(c => SUPMAP[c] || c).join('');
function fmt(x, sig = 3) {
  if (x === null || x === undefined || Number.isNaN(x)) return '—';
  if (!Number.isFinite(x)) return x > 0 ? '∞' : '−∞';
  if (x === 0) return '0';
  const ax = Math.abs(x);
  let e = Math.floor(Math.log10(ax));
  if (e >= 6 || e <= -4) {
    let s = (x / Math.pow(10, e)).toFixed(Math.max(0, sig - 1));
    if (Math.abs(parseFloat(s)) >= 10) { e += 1; s = (x / Math.pow(10, e)).toFixed(Math.max(0, sig - 1)); }
    return s.replace('-', '−') + '×10' + toSup(e);
  }
  const d = Math.max(0, Math.min(6, sig - 1 - e));
  let s = x.toFixed(d);
  if (/^-0\.?0*$/.test(s)) s = s.slice(1);
  return s.replace('-', '−');
}
function fmtFix(x, d = 2) {
  if (x === null || x === undefined || !Number.isFinite(x)) return '—';
  let s = x.toFixed(d);
  if (/^-0\.?0*$/.test(s)) s = s.slice(1);
  return s.replace('-', '−');
}
function decimalsOf(step) {
  if (!step || step >= 1) return 0;
  return Math.min(6, Math.max(0, Math.ceil(-Math.log10(step) - 1e-9)));
}
function toHalfWidth(s) {
  return String(s).replace(/[０-９．－＋ｅＥ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[−ー]/g, '-').replace(/,/g, '');
}

/* ----- 量の記号（斜体）----- */
function symParts(s) {
  const m = /^([^_^]+)(?:_\{?([^}^]+)\}?)?(?:\^\{?([^}]+)\}?)?$/.exec(s);
  if (!m) return { base: s, sub: '', sup: '' };
  return { base: m[1], sub: m[2] || '', sup: m[3] || '' };
}
function italicize(str) {
  return str.replace(/([A-Za-zα-ωΑ-ΓΕ-Ωϕϑ]+)/g, '<i>$1</i>');
}
function symHTML(s) {
  if (!s) return '';
  /* 「p_A＋p_B」「V_B/V_A」のように、記号を ＋・／ でつないだものは、1 つずつ添字をつける */
  if (/[＋+／/]/.test(s) && !/[{}]/.test(s)) {
    const parts = String(s).split(/([＋+／/])/);
    if (parts.length > 1) return parts.map(q => (/^[＋+／/]$/.test(q) ? q : q ? symHTML(q).replace(/^<span class="sym">|<\/span>$/g, '') : '')).join('').replace(/^/, '<span class="sym">') + '</span>';
  }
  const { base, sub, sup } = symParts(s);
  const subH = sub ? (sub.length === 1 && /[a-zA-Z]/.test(sub) ? `<sub><i>${sub}</i></sub>` : `<sub>${sub}</sub>`) : '';
  const supH = sup ? `<sup>${sup}</sup>` : '';
  return `<span class="sym">${italicize(base)}${subH}${supH}</span>`;
}
function symText(s) { return String(s || '').replace(/\^\{?(-?\d+)\}?/g, (m, d) => toSup(d)).replace(/_\{?([^}]+)\}?/g, '$1'); }
function unitHTML(u) { return u ? `<span class="unit">〔${u}〕</span>` : ''; }

/* ----- 配色（CSS の色を描画にも使う） ----- */
const Theme = {
  names: ['paper', 'sheet', 'grid', 'grid-major', 'ink', 'ink-2', 'ink-3', 'rule', 'panel', 'field', 'hover', 'water', 'accent', 'edge',
    'f-mech', 'f-thermo', 'f-wave', 'f-em', 'f-atom', 'f-energy', 'f-toc', 'f-hist', 'f-lab',
    'q-force', 'q-vel', 'q-acc', 'q-mom', 'q-pos', 'q-neg', 'q-mag', 'q-heat', 'q-pot', 'q-spring'],
  c: {},
  dark: false,
  refresh() {
    const cs = getComputedStyle(document.documentElement);
    for (const n of this.names) this.c[n] = cs.getPropertyValue('--' + n).trim() || '#888888';
    this.dark = this.isDark();
    this.version = (this.version || 0) + 1;
  },
  isDark() {
    const t = document.documentElement.getAttribute('data-theme');
    if (t) return t === 'dark';
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  },
  set(mode) {
    if (mode) document.documentElement.setAttribute('data-theme', mode);
    else document.documentElement.removeAttribute('data-theme');
    this.refresh();
  },
};
const C = n => Theme.c[n];
function rgba(c, a) {
  if (!c) return `rgba(128,128,128,${a})`;
  if (c[0] === '#') {
    let x = c.slice(1);
    if (x.length === 3) x = x.split('').map(q => q + q).join('');
    const n = parseInt(x, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  return c;
}
function mixHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const r = Math.round(lerp((pa >> 16) & 255, (pb >> 16) & 255, t));
  const g = Math.round(lerp((pa >> 8) & 255, (pb >> 8) & 255, t));
  const bl = Math.round(lerp(pa & 255, pb & 255, t));
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
}
/* 光の波長（nm）から表示色 */
function wavelengthRGB(nm) {
  let r = 0, g = 0, b = 0;
  if (nm >= 380 && nm < 440) { r = -(nm - 440) / 60; b = 1; }
  else if (nm < 490) { g = (nm - 440) / 50; b = 1; }
  else if (nm < 510) { g = 1; b = -(nm - 510) / 20; }
  else if (nm < 580) { r = (nm - 510) / 70; g = 1; }
  else if (nm < 645) { r = 1; g = -(nm - 645) / 65; }
  else if (nm <= 780) { r = 1; }
  let f = 1;
  if (nm < 380) { r = 0.45; g = 0.2; b = 0.75; f = 0.8; }
  else if (nm < 420) f = 0.3 + 0.7 * (nm - 380) / 40;
  else if (nm > 700 && nm <= 780) f = 0.3 + 0.7 * (780 - nm) / 80;
  else if (nm > 780) { r = 0.55; g = 0.15; b = 0.1; f = 0.7; }
  const k = v => Math.round(255 * Math.pow(clamp(v * f, 0, 1), 0.8));
  return [k(r), k(g), k(b)];
}
const wlColor = (nm, a = 1) => { const [r, g, b] = wavelengthRGB(nm); return `rgba(${r},${g},${b},${a})`; };

/* ----- 描画の道具 ----- */
const FONT = '"M PLUS Rounded 1c","Hiragino Maru Gothic ProN","BIZ UDPGothic","Hiragino Sans","Yu Gothic","Meiryo",sans-serif';
const FSYM = '"STIX Two Text","Cambria Math","Times New Roman",serif';
const D = {
  line(g, x1, y1, x2, y2, color, w = 1, dash) {
    g.save(); g.strokeStyle = color; g.lineWidth = w;
    if (dash) g.setLineDash(dash);
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.restore();
  },
  poly(g, pts, color, w = 1, close = false, fill) {
    if (pts.length < 2) return;
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    if (close) g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (color) { g.strokeStyle = color; g.lineWidth = w; g.stroke(); }
  },
  arrow(g, x1, y1, x2, y2, color, w = 2.2, head) {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
    if (L < 0.8) return;
    const hl = Math.min(head || (6 + w * 2.2), L * 0.6), hw = hl * 0.48;
    const ux = dx / L, uy = dy / L;
    const bx = x2 - ux * hl, by = y2 - uy * hl;
    g.save(); g.strokeStyle = color; g.fillStyle = color; g.lineWidth = w; g.lineCap = 'butt';
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(bx + ux * 0.5, by + uy * 0.5); g.stroke();
    g.beginPath(); g.moveTo(x2, y2); g.lineTo(bx - uy * hw, by + ux * hw); g.lineTo(bx + uy * hw, by - ux * hw); g.closePath(); g.fill();
    g.restore();
  },
  circle(g, x, y, r, fill, stroke, w = 1) {
    g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.stroke(); }
  },
  rect(g, x, y, w, hh, fill, stroke, lw = 1) {
    if (fill) { g.fillStyle = fill; g.fillRect(x, y, w, hh); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.strokeRect(x, y, w, hh); }
  },
  text(g, str, x, y, o = {}) {
    g.save();
    let size = o.size || 12;
    g.font = `${o.weight || 400} ${size}px ${o.font || FONT}`;
    g.textAlign = o.align || 'left';
    g.textBaseline = o.base || 'alphabetic';
    /* 画面（キャンバス）からはみ出す文字は、内側へずらす。幅が足りなければ少し小さくする */
    if (!o.noClamp && g.canvas && g.canvas.clientWidth) {
      const T = g.getTransform();
      if (Math.abs(T.b) < 1e-6 && Math.abs(T.c) < 1e-6 && T.a > 0 && T.d > 0) {
        const cw = g.canvas.clientWidth, ch = g.canvas.clientHeight, sc = g.canvas.width / cw;
        let w = g.measureText(str).width;
        const maxW = (cw - 6) * sc / T.a;
        if (w > maxW) { size = Math.max(7, size * maxW / w); g.font = `${o.weight || 400} ${size}px ${o.font || FONT}`; w = g.measureText(str).width; }
        const al = g.textAlign, bs = g.textBaseline;
        const xl = al === 'center' ? x - w / 2 : al === 'right' ? x - w : x;
        const yt = bs === 'middle' ? y - size / 2 : bs === 'top' ? y : y - size * 0.82;
        const L = (T.a * xl + T.e) / sc, R = L + T.a * w / sc, Tp = (T.d * yt + T.f) / sc, B = Tp + T.d * size * 1.05 / sc;
        /* 一部だけはみ出す文字を内側へ（完全に外にある文字＝画面の外へ動いていった物の名前などは、そのままにする） */
        if (R > 0 && L < cw) { if (L < 3) x += (3 - L) * sc / T.a; else if (R > cw - 3) x -= (R - (cw - 3)) * sc / T.a; }
        if (B > 0 && Tp < ch) { if (Tp < 2) y += (2 - Tp) * sc / T.d; else if (B > ch - 2) y -= (B - (ch - 2)) * sc / T.d; }
      }
    }
    if (o.bg) {
      const m = g.measureText(str), pw = m.width + 8, ph = size + 6;
      let bx = x - 4; if (g.textAlign === 'center') bx = x - pw / 2; else if (g.textAlign === 'right') bx = x - pw + 4;
      let by = y - size - 1;
      if (g.textBaseline === 'middle') by = y - ph / 2; else if (g.textBaseline === 'top') by = y - 3;
      g.fillStyle = o.bg; g.fillRect(bx, by, pw, ph);
    }
    g.fillStyle = o.color || C('ink');
    g.fillText(str, x, y);
    g.restore();
  },
  /* 斜体の量記号＋下付き（例 'v_0'） */
  sym(g, s, x, y, o = {}) {
    const { base, sub, sup } = symParts(s);
    const size = o.size || 14;
    g.save();
    g.fillStyle = o.color || C('ink');
    g.textBaseline = o.base || 'alphabetic';
    const fb = `italic ${o.weight || 400} ${size}px ${FSYM}`;
    const fs = `${sub.length === 1 && /[a-z]/i.test(sub) ? 'italic ' : ''}${Math.round(size * 0.68)}px ${FSYM}`;
    g.font = fb; const wb = g.measureText(base).width;
    g.font = fs; const ws = Math.max(g.measureText(sub).width, g.measureText(sup).width);
    let x0 = x;
    const tot = wb + (sub || sup ? ws + 1 : 0) + (o.after ? 4 + (o.afterW || 0) : 0);
    if (o.align === 'center') x0 = x - tot / 2; else if (o.align === 'right') x0 = x - tot;
    g.font = fb; g.textAlign = 'left'; g.fillText(base, x0, y);
    g.font = fs;
    if (sub) g.fillText(sub, x0 + wb + 1, y + size * 0.22);
    if (sup) g.fillText(sup, x0 + wb + 1, y - size * 0.42);
    g.restore();
    return tot;
  },
  spring(g, x1, y1, x2, y2, o = {}) {
    const n = o.coils || 10, amp = o.amp || 7, lead = o.lead || 8;
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
    if (L < 1) return;
    const ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
    const body = Math.max(1, L - 2 * lead);
    g.save(); g.strokeStyle = o.color || C('ink'); g.lineWidth = o.w || 1.5; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x1, y1);
    g.lineTo(x1 + ux * lead, y1 + uy * lead);
    const seg = n * 2;
    for (let i = 1; i < seg; i++) {
      const t = lead + body * i / seg, s = (i % 2 ? 1 : -1) * amp;
      g.lineTo(x1 + ux * t + nx * s, y1 + uy * t + ny * s);
    }
    g.lineTo(x2 - ux * lead, y2 - uy * lead); g.lineTo(x2, y2);
    g.stroke(); g.restore();
  },
  /* 教科書の「固定面」の斜線 */
  hatch(g, x1, y1, x2, y2, side = 1, o = {}) {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
    if (L < 1) return;
    const ux = dx / L, uy = dy / L, nx = uy * side, ny = -ux * side;
    const gap = o.gap || 8, len = o.len || 8;
    g.save(); g.strokeStyle = o.color || C('ink-2'); g.lineWidth = 1;
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineWidth = o.w || 1.6; g.stroke();
    g.lineWidth = 1; g.beginPath();
    for (let t = gap / 2; t < L; t += gap) {
      const px = x1 + ux * t, py = y1 + uy * t;
      g.moveTo(px, py); g.lineTo(px + (nx - ux) * len * 0.7, py + (ny - uy) * len * 0.7);
    }
    g.stroke(); g.restore();
  },
  /* 量の色と線種の凡例付きラベル */
  vlabel(g, s, x, y, color, size = 13) {
    D.sym(g, s, x, y, { color, size, base: 'middle' });
  },
};

/* ----- 目盛りの刻み ----- */
function niceStep(raw) {
  if (!(raw > 0) || !Number.isFinite(raw)) return 1;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const r = raw / mag;
  const s = r <= 1 ? 1 : r <= 2 ? 2 : r <= 5 ? 5 : 10;
  return s * mag;
}
function niceTicks(lo, hi, target = 5) {
  if (hi - lo <= 0) { hi = lo + 1; }
  const step = niceStep((hi - lo) / target);
  const t0 = Math.ceil(lo / step - 1e-9) * step;
  const out = [];
  for (let t = t0; t <= hi + step * 1e-6; t += step) out.push(Math.abs(t) < step * 1e-9 ? 0 : t);
  return { step, ticks: out };
}
function tickLabel(v, step) {
  const d = decimalsOf(step), a = Math.abs(v);
  if (a >= 1e4) { const sg = v < 0 ? '−' : ''; return a >= 1e6 ? `${sg}${+(a / 1e6).toPrecision(3)}M` : `${sg}${+(a / 1e3).toPrecision(3)}k`; }
  if (a > 0 && a < 1e-3) return fmt(v, 2);
  return fmtFix(v, d);
}

/* ============================================================
   実験台（キャンバス）
   ============================================================ */
class Stage {
  constructor(parent, opts = {}) {
    this.el = h('div', { class: 'stage' });
    this.canvas = h('canvas', { role: 'img', 'aria-label': opts.label || '実験台' });
    this.el.append(this.canvas);
    parent.append(this.el);
    this.g = this.canvas.getContext('2d');
    this.w = 600; this.h = 400; this.dpr = 1;
    this.view = { scale: 50, ox: 0, oy: 0 };
    this.worldUnit = opts.unit || 'm';
    this.onresize = null;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.el);
    this.resize();
  }
  resize() {
    /* 図の縦横比に合わせて、ステージの高さを幅から決める（aspect：幅 → 高さ） */
    if (this.aspect) {
      const r0 = this.el.getBoundingClientRect();
      if (r0.width > 0) { const want = Math.round(this.aspect(r0.width)); if (Math.abs(want - r0.height) > 1.5) this.el.style.height = want + 'px'; }
    }
    const r = this.el.getBoundingClientRect();
    const w = Math.max(120, Math.round(r.width)), hh = Math.max(120, Math.round(r.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w === this.w && hh === this.h && dpr === this.dpr && this.canvas.width) return;
    this.w = w; this.h = hh; this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(hh * dpr);
    if (this.onresize) this.onresize();
  }
  begin() {
    const g = this.g;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    return g;
  }
  X(x) { return this.view.ox + x * this.view.scale; }
  Y(y) { return this.view.oy - y * this.view.scale; }
  wx(px) { return (px - this.view.ox) / this.view.scale; }
  wy(py) { return (this.view.oy - py) / this.view.scale; }
  L(len) { return len * this.view.scale; }
  fit(x0, x1, y0, y1, pad = {}) {
    const pl = pad.l ?? 40, pr = pad.r ?? 24, pt = pad.t ?? 24, pb = pad.b ?? 40;
    const aw = Math.max(20, this.w - pl - pr), ah = Math.max(20, this.h - pt - pb);
    const s = Math.min(aw / (x1 - x0), ah / (y1 - y0));
    this.view.scale = s;
    const ax = pad.alignX ?? 0.5, ay = pad.alignY ?? 0.5;
    this.view.ox = pl + (aw - s * (x1 - x0)) * ax - x0 * s;
    this.view.oy = this.h - pb - (ah - s * (y1 - y0)) * ay + y0 * s;
  }
  /* 方眼紙。世界座標にそろえたマス目（1 マスの大きさを表示） */
  paper(o = {}) {
    const g = this.g, w = this.w, hh = this.h;
    g.fillStyle = C('sheet'); g.fillRect(0, 0, w, hh);
    if (o.grid === false) { this.gridMinor = 0; return; }
    let minor, major, X, Y;
    if (o.world === false) {
      minor = 12; major = 60; X = v => v; Y = v => v;
      this.gridMinor = 0;
      this._gridLines(g, 0, w, 0, hh, minor, major, X, Y, true);
      return;
    }
    const sc = this.view.scale;
    minor = niceStep((o.cell || 14) / sc);
    const lead = Math.round(minor / Math.pow(10, Math.floor(Math.log10(minor) + 1e-9)));
    major = minor * (lead === 5 ? 2 : 5);
    this.gridMinor = minor; this.gridMajor = major;
    const x0 = this.wx(0), x1 = this.wx(w), y0 = this.wy(hh), y1 = this.wy(0);
    this._gridLines(g, x0, x1, y0, y1, minor, major, v => this.X(v), v => this.Y(v), false);
  }
  _gridLines(g, x0, x1, y0, y1, minor, major, X, Y, px) {
    const drawSet = (step, color) => {
      g.strokeStyle = color; g.lineWidth = 1; g.beginPath();
      const n0 = Math.ceil(x0 / step), n1 = Math.floor(x1 / step);
      if (n1 - n0 < 600) for (let n = n0; n <= n1; n++) { const x = Math.round(X(n * step)) + 0.5; g.moveTo(x, 0); g.lineTo(x, this.h); }
      const m0 = Math.ceil(y0 / step), m1 = Math.floor(y1 / step);
      if (m1 - m0 < 600) for (let m = m0; m <= m1; m++) { const y = Math.round(Y(m * step)) + 0.5; g.moveTo(0, y); g.lineTo(this.w, y); }
      g.stroke();
    };
    drawSet(minor, C('grid'));
    drawSet(major, C('grid-major'));
  }
  /* 「1マス = 0.1 m」の表示（図と重ならないよう、実験台の下の帯に出す） */
  cellNote(unit) {
    if (!this.gridMinor) return;
    this.barRight(`方眼の1マス ＝ ${fmt(this.gridMinor, 2)} ${unit || this.worldUnit}`);
  }
  /* 実験台の下の帯（左：操作の説明、右：目盛りなど）。描くたびに設定し、flushBar で反映する */
  barLeft(t) { this._barNext = this._barNext || { l: '', r: '' }; this._barNext.l = t || ''; }
  barRight(t) { this._barNext = this._barNext || { l: '', r: '' }; this._barNext.r = t || ''; }
  flushBar() {
    const nx = this._barNext || { l: '', r: '' }; this._barNext = { l: '', r: '' };
    if (!nx.l && !nx.r && !this.barEl) return;
    if (!this.barEl) {
      this.barEl = h('div', { class: 'stage-bar' }); this.barL = h('span', { class: 'stage-bar-l' }); this.barR = h('span', { class: 'stage-bar-r' });
      this.barEl.append(this.barL, this.barR); this.el.after(this.barEl);
    }
    if (this.barL.textContent !== nx.l) this.barL.textContent = nx.l;
    if (this.barR.textContent !== nx.r) this.barR.textContent = nx.r;
    this.barEl.hidden = !nx.l && !nx.r;
  }
  destroy() { this.ro.disconnect(); }
}

/* ============================================================
   操作盤の部品
   ============================================================ */
let _uid = 0;
const uid = p => `${p}-${++_uid}`;

function scaleTicks(min, max, log) {
  const out = [];
  if (log) {
    const d0 = Math.floor(Math.log10(min)), d1 = Math.ceil(Math.log10(max));
    for (let d = d0; d <= d1; d++) for (const m of [1, 2, 5]) {
      const v = m * Math.pow(10, d);
      const many = d1 - d0 > 4;   // けたが多いときは、ひとけたおきに数字を書く
      if (v >= min * 0.999 && v <= max * 1.001) out.push({ v, maj: m === 1, lab: (m === 1 && (!many || (d - d0) % 2 === 0)) || (d1 - d0 <= 2 && m === 5) });
    }
    return out;
  }
  const span = max - min;
  const majStep = niceStep(span / 4.5);
  const lead = Math.round(majStep / Math.pow(10, Math.floor(Math.log10(majStep) + 1e-9)));
  const minStep = majStep / (lead === 2 ? 4 : 5);
  const k0 = Math.ceil(min / minStep - 1e-6), k1 = Math.floor(max / minStep + 1e-6);
  if (k1 - k0 > 80) return out;
  for (let k = k0; k <= k1; k++) {
    const v = k * minStep;
    const isMaj = Math.abs(v / majStep - Math.round(v / majStep)) < 1e-6;
    out.push({ v, maj: isMaj, lab: isMaj });
  }
  return out;
}

function makeSlider(q, value, onInput) {
  const id = uid('p-' + q.key);
  const log = !!q.log;
  const min = q.min, max = q.max;
  const toPos = v => log ? 1000 * Math.log(v / min) / Math.log(max / min) : v;
  const fromPos = s => {
    if (!log) return +s;
    const v = min * Math.pow(max / min, s / 1000);
    const st = q.step || niceStep(v / 50);
    return clamp(Math.round(v / st) * st, min, max);
  };
  const dec = q.digits ?? decimalsOf(q.step || 1);
  const range = h('input', { type: 'range', id, min: log ? 0 : min, max: log ? 1000 : max, step: log ? 1 : (q.step || 'any'), value: toPos(value), 'aria-describedby': id + '-u' });
  const num = h('input', { type: 'text', inputmode: 'decimal', class: 'numin', id: id + '-n', 'aria-label': q.label + '（数値）', value: fmtFix(value, dec).replace('−', '-') });
  const scale = h('div', { class: 'scale', 'aria-hidden': 'true' });
  const ticks = scaleTicks(min, max, log);
  const posPct = v => (log ? Math.log(v / min) / Math.log(max / min) : (v - min) / (max - min)) * 100;
  for (const t of ticks) {
    const p = posPct(t.v);
    scale.append(h('i', { class: t.maj ? 'maj' : '', style: { left: p + '%' } }));
    if (t.lab) {
      const lb = h('b', { style: { left: p + '%' }, text: tickLabel(t.v, log ? t.v : niceStep((max - min) / 4.5)) });
      if (p < 4) lb.className = 'l'; else if (p > 96) lb.className = 'r';
      scale.append(lb);
    }
  }
  let cur = value;
  const pz = !log && min < 0 && max > 0 ? posPct(0) : 0;
  const fill = v => { const pc = clamp(posPct(v), 0, 100); range.style.setProperty('--lo', `${Math.min(pz, pc).toFixed(2)}%`); range.style.setProperty('--hi', `${Math.max(pz, pc).toFixed(2)}%`); };
  fill(value);
  const set = (v, from) => {
    cur = v; fill(v);
    if (from !== 'range') range.value = toPos(v);
    if (from !== 'num') num.value = fmtFix(v, dec).replace('−', '-');
    onInput(v);
  };
  range.addEventListener('input', () => set(fromPos(range.value), 'range'));
  const commit = () => {
    const v = parseFloat(toHalfWidth(num.value));
    if (Number.isFinite(v)) set(clamp(v, min, max));
    else num.value = fmtFix(cur, dec).replace('−', '-');
  };
  num.addEventListener('change', commit);
  num.addEventListener('keydown', e => { if (e.key === 'Enter') { commit(); num.blur(); } });
  const show = v => { cur = v; fill(v); range.value = toPos(v); if (document.activeElement !== num) num.value = fmtFix(v, dec).replace('−', '-'); };
  const el = h('div', { class: 'ctl' },
    h('div', { class: 'ctl-head' },
      h('label', { for: id, html: `${q.label}${q.sym ? ' ' + symHTML(q.sym) : ''}` }),
      h('span', { class: 'ctl-val' }, num, h('span', { class: 'unit', id: id + '-u', text: q.unit ? q.unit : '' }))),
    h('div', { class: 'slider' }, range, scale));
  if (q.note) el.append(h('p', { class: 'note', html: q.note }));
  el._set = v => set(v);
  el._show = show;
  return el;
}

function makeSeg(q, value, onInput) {
  const group = h('div', { class: 'seg', role: 'group', 'aria-label': q.label });
  const btns = q.options.map(o => {
    const b = h('button', { type: 'button', 'aria-pressed': String(o.value === value), html: o.html || o.label });
    b.addEventListener('click', () => {
      for (const x of btns) x.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-pressed', 'true');
      onInput(o.value);
    });
    return b;
  });
  group.append(...btns);
  const el = h('div', { class: 'ctl' }, h('div', { class: 'ctl-head', style: { marginBottom: '6px' } }, h('span', { class: 'lab', html: q.label + (q.sym ? ' ' + symHTML(q.sym) : '') })), group);
  if (q.note) el.append(h('p', { class: 'note', html: q.note }));
  el._show = v => q.options.forEach((o, i) => btns[i].setAttribute('aria-pressed', String(o.value === v)));
  return el;
}

function makeSelect(q, value, onInput) {
  const id = uid('p-' + q.key);
  const sel = h('select', { class: 'sel', id });
  q.options.forEach((o, i) => sel.append(h('option', { value: String(i), text: o.label, selected: o.value === value })));
  sel.addEventListener('change', () => onInput(q.options[+sel.value].value));
  const el = h('div', { class: 'ctl' }, h('div', { class: 'ctl-head' }, h('label', { for: id, html: q.label + (q.sym ? ' ' + symHTML(q.sym) : '') }), sel));
  if (q.note) el.append(h('p', { class: 'note', html: q.note }));
  el._show = v => { const i = q.options.findIndex(o => o.value === v); if (i >= 0) sel.value = String(i); };
  return el;
}

function makeCheck(q, value, onInput) {
  const id = uid('p-' + q.key);
  const box = h('input', { type: 'checkbox', id, checked: !!value });
  box.addEventListener('change', () => onInput(box.checked));
  const sw = q.color ? h('span', { class: 'swatch' + (q.dash ? ' dash' : ''), 'data-color': q.color, style: { background: q.dash ? 'transparent' : C(q.color), color: C(q.color) } }) : null;
  const el = h('label', { class: 'check', for: id }, box, h('span', { html: q.label + (q.sym ? ' ' + symHTML(q.sym) : '') }), sw);
  el._swatchColor = q.color;
  el._show = v => { box.checked = !!v; };
  return el;
}

/* ============================================================
   グラフ
   ============================================================ */
/* ===== 前の結果を重ねる =====
   「はじめから」や実験台の入れかえで時刻が 0 にもどるとき、それまでの記録（グラフの値・軌跡）をここへ移す。
   記録はいつも残しておき、ボタンを押したときだけ薄い線で重ねる（押し忘れても、直前の結果は見られる） */
const GH_MAX = 3, GH_COL = ['q-heat', 'q-mom', 'q-acc'];
let GH_ON = false;
class PastRuns {
  constructor() { this.list = []; this.ver = 0; }
  /* run：{ key 選んでいた部品, name 配置の名前, p 条件, t 時刻, cols { 量: { a 値, label } }, tr 軌跡, frame } */
  add(run) {
    const n = run && run.t ? run.t.length : 0; if (n < 12 || !(run.t[n - 1] - run.t[0] > 0)) return;
    /* 同じ条件でもう一度動かしただけなら、数をふやさずに入れかえる（長く記録したほうを残す） */
    const q = this.list[0]; if (q && this.same(q, run)) { if (run.t.length >= q.t.length) this.list[0] = run; } else { this.list.unshift(run); if (this.list.length > GH_MAX) this.list.pop(); }
    this.ver++;
  }
  same(a, b) {
    if (a.key !== b.key || a.name !== b.name || JSON.stringify(a.p) !== JSON.stringify(b.p)) return false;
    const n = Math.min(a.t.length, b.t.length), eq = (x, y) => x === y || (Number.isNaN(x) && Number.isNaN(y)) || Math.abs(x - y) <= 1e-6 * Math.max(1e-9, Math.abs(x), Math.abs(y));
    for (const f of [0, 0.35, 0.7, 1]) { const i = Math.floor((n - 1) * f); if (!eq(a.t[i], b.t[i])) return false; for (const k in a.cols) if (!b.cols[k] || !eq(a.cols[k].a[i], b.cols[k].a[i])) return false; }
    return true;
  }
  clear() { this.list = []; this.ver++; }
  static color(i, a) { return rgba(C(GH_COL[i % GH_COL.length]), a); }
}
/* 見出しの条件：いまと違う条件（つまみ）だけを 2 つまで書く */
function ghCond(r, run) {
  if (run.name) return lxPlain(run.name);
  const out = [];
  for (const q of (r && r.def.params) || []) {
    if (!q.key || q.group === '表示' || run.p[q.key] === undefined || run.p[q.key] === r.p[q.key] || out.length >= 2 || (q.show && !q.show(run.p)) || ((q.type === 'check') && !q.reset)) continue;
    const v = run.p[q.key], o = q.options && q.options.find(z => z.value === v);
    out.push(o ? lxPlain(o.label) : typeof v === 'number' ? `${q.sym ? symHTML(q.sym) : lxPlain(q.label)} ＝ ${fmtFix(v, q.digits ?? decimalsOf(q.step || 1))}${q.unit ? ' ' + q.unit : ''}` : `${lxPlain(q.label)}：${v ? 'あり' : 'なし'}`);
  }
  return out.join('、');
}
const lxPlain = t => String(t).replace(/<[^>]+>/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ghName = s => { const m = s && /配置：([^\n<]+)/.exec(s.noteRaw || s.note || ''); return m ? m[1].trim() : ''; };
/* 「前の結果を重ねる」のボタンと見出し（2D・3D 共通）。store：PastRuns、cond：条件の文字を返す関数 */
function ghControls(store, cond) {
  const on = h('button', { type: 'button', class: 'btn small', 'aria-pressed': String(GH_ON), title: '条件を変えて「はじめから」で動かすと、前の結果（グラフと軌跡）が薄い線で残ります', text: '前の結果を重ねる' });
  const clr = h('button', { type: 'button', class: 'btn small quiet', text: '重ねた線を消す', hidden: true }), leg = h('div', { class: 'gh-leg', hidden: true });
  let sig = '';
  const sync = shown => {
    const c = GH_ON ? store.list.map(cond) : [], g = `${GH_ON}|${store.ver}|${c.join('|')}|${shown.join()}|${Theme.version}`; if (g === sig) return; sig = g;
    on.setAttribute('aria-pressed', String(GH_ON)); clr.hidden = !GH_ON || !store.list.length; leg.hidden = !GH_ON; leg.innerHTML = '';
    if (!GH_ON) return;
    if (!store.list.length) { leg.append(h('span', { text: '条件を変えて「はじめから」で動かすと、いまの結果が薄い線で残ります（3 回分まで）。' })); return; }
    store.list.forEach((q, i) => leg.append(h('span', { class: 'gh-it' + (shown[i] ? '' : ' off') }, h('i', { style: { background: PastRuns.color(i, 0.8) } }), h('span', { html: `${i + 1} つ前${c[i] ? `（${c[i]}）` : ''}${shown[i] ? '' : '：この量の記録なし'}` }))));
  };
  on.onclick = () => { GH_ON = !GH_ON; sig = ''; };
  clr.onclick = () => store.clear();
  return { on, clr, leg, sync, reset: () => { sig = ''; } };
}
class Graph {
  constructor(runner, host, cfg = {}) {
    this.r = runner;
    this.mode = cfg.mode || 'live';
    this.xKey = cfg.x || 't';
    this.yKey = cfg.y || null;
    this.fit = cfg.fit || 'none';
    this.pred = [];
    this.predOn = false;
    this.el = h('section', { class: 'graph-sec' });
    this.modeSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'グラフのデータ' });
    this.btnLive = h('button', { type: 'button', text: '時間変化' });
    this.btnTable = h('button', { type: 'button', text: '記録表' });
    this.btnLive.onclick = () => this.setMode('live');
    this.btnTable.onclick = () => this.setMode('table');
    this.modeSeg.append(this.btnLive, this.btnTable);
    this.selY = h('select', { class: 'sel', id: uid('gy'), 'aria-label': '縦軸' });
    this.selX = h('select', { class: 'sel', id: uid('gx'), 'aria-label': '横軸' });
    this.selFit = h('select', { class: 'sel', id: uid('gf'), 'aria-label': '近似' });
    [['none', '近似なし'], ['prop', '比例 y = ax'], ['lin', '1次 y = ax + b'], ['quad', '2次 y = ax²'], ['poly2', '2次 y = ax² + bx + c'], ['inv', '反比例 y = a/x'], ['exp', '指数 y = a·e^(bx)'], ['sin', '正弦 y = A sin(ωx + φ) + C']]
      .forEach(([v, l]) => this.selFit.append(h('option', { value: v, text: l })));
    this.selFit.value = this.fit;
    /* 範囲（ドラッグで選ぶ）と読み取りの点（クリック・マウスを重ねる） */
    this.range = null; this.cur = null; this.hover = null;
    this.selY.onchange = () => { this.yKey = this.selY.value; this.pred = []; this.clearRange(); this.axSync(); };
    this.selX.onchange = () => { this.xKey = this.selX.value; this.pred = []; this.clearRange(); this.axSync(); };
    /* 軸の範囲（目盛り）：空欄は自動。縦軸・横軸それぞれ、量ごとに覚えておく */
    this.axMan = {};
    const axIn = (lab) => h('input', { type: 'text', inputmode: 'decimal', class: 'numin', 'aria-label': lab, style: { width: '6.5em' } });
    this.axIn = { y0: axIn('縦軸の最小'), y1: axIn('縦軸の最大'), x0: axIn('横軸の最小'), x1: axIn('横軸の最大') };
    const rd = v => { const s = String(v).normalize('NFKC').replace(/[−ー―]/g, '-').trim(); if (s === '') return null; const x = parseFloat(s); return Number.isFinite(x) ? x : null; };
    for (const [k, el] of Object.entries(this.axIn)) el.onchange = () => {
      const ax = k[0], key = `${this.mode}|${ax}|${ax === 'y' ? this.yKey : this.xKey}`, cur = (this.axMan[key] || [null, null]).slice();
      cur[+k[1]] = rd(el.value); if (cur[0] === null && cur[1] === null) delete this.axMan[key]; else this.axMan[key] = cur;
      this.axSync();
    };
    this.btnAxAuto = h('button', { type: 'button', class: 'btn small quiet', text: '自動に戻す' });
    this.btnAxAuto.onclick = () => { for (const ax of ['y', 'x']) delete this.axMan[`${this.mode}|${ax}|${ax === 'y' ? this.yKey : this.xKey}`]; this.axSync(); };
    this.axMsg = h('span', { class: 'note' });
    this.axRow = h('div', { class: 'dock-head', hidden: true, style: { marginTop: '4px', flexWrap: 'wrap', gap: '6px 10px' } },
      h('span', { text: '縦軸' }), this.axIn.y0, h('span', { text: '〜' }), this.axIn.y1,
      h('span', { text: '横軸', style: { marginLeft: '8px' } }), this.axIn.x0, h('span', { text: '〜' }), this.axIn.x1, this.btnAxAuto, this.axMsg);
    this.btnAx = h('button', { type: 'button', class: 'btn small', 'aria-pressed': 'false', title: 'グラフの縦軸・横軸の範囲（目盛り）を数で決めます。空欄のところは自動です', text: '目盛り' });
    this.btnAx.onclick = () => { this.axRow.hidden = !this.axRow.hidden; this.btnAx.setAttribute('aria-pressed', String(!this.axRow.hidden)); this.axSync(); };
    this.selFit.onchange = () => { this.fit = this.selFit.value; this._fc = null; };
    this.btnRange = h('button', { type: 'button', class: 'btn small quiet', text: '範囲を解除', hidden: true });
    this.btnRange.onclick = () => this.clearRange();
    this.btnPred = h('button', { type: 'button', class: 'btn small', 'aria-pressed': 'false', text: '予想を描く' });
    this.btnPred.onclick = () => { this.predOn = !this.predOn; this.btnPred.setAttribute('aria-pressed', String(this.predOn)); };
    this.btnPredClr = h('button', { type: 'button', class: 'btn small quiet', text: '予想を消す' });
    this.btnPredClr.onclick = () => { this.pred = []; };
    /* 時間変化の記録を CSV で書き出す（ファイルに保存し、同時にコピーもする） */
    this.btnCsv = h('button', { type: 'button', class: 'btn small', title: 'これまでの時間変化の記録を、表計算ソフトで開ける CSV で書き出します', text: 'CSV で書き出す' });
    this.btnCsv.onclick = () => this.exportCsv();
    this.csvMsg = h('p', { class: 'note csv-msg' });
    this.csvOut = h('textarea', { class: 'lab-io', hidden: true, 'aria-label': 'CSV の文字', spellcheck: 'false' });
    this.fitLab = h('label', {}, '近似', this.selFit);
    this.gh = ghControls(runner.past, q => ghCond(runner, q));
    this.el.append(
      h('div', { class: 'dock-head' }, h('h2', { text: 'グラフ' }), this.modeSeg, h('span', { class: 'grow' }),
        h('label', {}, '縦軸', this.selY), h('label', {}, '横軸', this.selX), this.fitLab),
      h('div', { class: 'graph' }, this.canvas = h('canvas', { role: 'img', 'aria-label': 'グラフ' })),
      h('div', { class: 'dock-head', style: { marginTop: '4px' } }, this.fitOut = h('div', { class: 'fitline grow' }), this.btnRange, this.gh.on, this.gh.clr, this.btnAx, this.btnPred, this.btnPredClr, this.btnCsv), this.gh.leg, this.axRow, this.csvMsg, this.csvOut);
    host.append(this.el);
    this.g = this.canvas.getContext('2d');
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.canvas.parentElement);
    this.resize();
    this.bindPointer();
    this.setMode(this.mode, true);
  }
  exportCsv() {
    const R = this.r, ser = R.series || [], buf = R.buf || [];
    const n = buf[0] ? buf[0].length : 0;
    if (!n) { this.csvMsg.textContent = 'まだ記録がありません。再生すると時間変化がたまります。'; return; }
    const cols = ser.map((q, i) => i).filter(i => buf[i].some(v => typeof v === 'number' && isFinite(v)));
    const head = cols.map(i => `"${ser[i].label}${ser[i].unit ? ` [${ser[i].unit}]` : ''}"`).join(',');
    const lines = [];
    for (let k = 0; k < n; k++) lines.push(cols.map(i => { const v = buf[i][k]; return typeof v === 'number' && isFinite(v) ? String(+v.toPrecision(6)) : ''; }).join(','));
    const txt = '\ufeff' + [head, ...lines].join('\n');
    const name = `${(R.def.title || 'data').replace(/[\\/:*?"<>|（）() ]+/g, '_')}_${(d => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`)(new Date())}.csv`;
    let saved = false;
    try {
      const url = URL.createObjectURL(new Blob([txt], { type: 'text/csv' }));
      const a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000); saved = true;
    } catch (e) { /* 保存できない環境 */ }
    const fall = () => { this.csvOut.hidden = false; this.csvOut.value = txt.slice(1); this.csvOut.focus(); this.csvOut.select(); };
    const msg = `${n} 行 × ${cols.length} 列`;
    try {
      navigator.clipboard.writeText(txt.slice(1)).then(() => { this.csvMsg.textContent = `${saved ? `「${name}」として保存し、` : ''}CSV をコピーしました（${msg}）。表計算ソフトに貼りつけられます。`; this.csvOut.hidden = true; },
        () => { if (saved) this.csvMsg.textContent = `「${name}」として保存しました（${msg}）。保存されないときは、もう一度押すと下に文字が出ます。`; else { this.csvMsg.textContent = `${msg}。下の欄を選んでコピーしてください。`; fall(); } if (saved && this._csvTried) fall(); this._csvTried = true; });
    } catch (e) { this.csvMsg.textContent = `${msg}。下の欄を選んでコピーしてください。`; fall(); }
  }
  resize() {
    const r = this.canvas.parentElement.getBoundingClientRect();
    this.w = Math.max(100, r.width); this.hh = Math.max(80, r.height);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.w * this.dpr); this.canvas.height = Math.round(this.hh * this.dpr);
  }
  columns() {
    const cols = this.mode === 'table' ? (this.r.table ? this.r.table.vcols() : []) : this.r.series;
    return tcOf(this.r).vals === 'meas' ? cols.filter(tcMeasCol) : cols;
  }
  /* 手で決めた軸の範囲を入力欄に出す（空欄には、いまの自動の範囲をうすく出す） */
  axGet(ax) { return this.axMan && this.axMan[`${this.mode}|${ax}|${ax === 'y' ? this.yKey : this.xKey}`] || null; }
  axSync() {
    if (!this.axIn) return;
    for (const ax of ['y', 'x']) { const m = this.axGet(ax); for (const i of [0, 1]) { const el = this.axIn[ax + i]; if (document.activeElement !== el) el.value = m && m[i] !== null ? String(m[i]) : ''; } }
    this._fc = null;
  }
  setMode(m, first) {
    this.mode = m;
    this.btnLive.setAttribute('aria-pressed', String(m === 'live'));
    this.btnTable.setAttribute('aria-pressed', String(m === 'table'));
    this.refreshOptions(first); this.axSync();
    this.pred = []; this.clearRange();
  }
  clearRange() { this.range = null; this.cur = null; this._fc = null; if (this.btnRange) this.btnRange.hidden = true; }
  refreshOptions(keep) {
    const cols = this.columns();
    const fill = (sel, cur, fallback) => {
      sel.innerHTML = '';
      for (const c of cols) sel.append(h('option', { value: c.key, text: `${c.label}${c.sym ? ' ' + symText(c.sym) : ''}` }));
      const keys = cols.map(c => c.key);
      const v = keys.includes(cur) ? cur : fallback;
      if (v !== undefined) sel.value = v;
      return sel.value;
    };
    if (this.mode === 'live') {
      const dx = this.r.graphCfg.x || 't';
      const dy = this.r.graphCfg.y || (cols[1] && cols[1].key);
      this.xKey = fill(this.selX, keep ? this.xKey : dx, dx);
      this.yKey = fill(this.selY, keep ? this.yKey : dy, dy);
    } else {
      const tc = this.r.graphCfg.table || {};
      const dx = tc.x || (cols[0] && cols[0].key), dy = tc.y || (cols[1] && cols[1].key);
      this.xKey = fill(this.selX, dx, cols[0] && cols[0].key);
      this.yKey = fill(this.selY, dy, cols[1] && cols[1].key);
      if (tc.fit) { this.fit = tc.fit; this.selFit.value = tc.fit; }
    }
  }
  data() {
    const cols = this.columns();
    const xi = cols.findIndex(c => c.key === this.xKey), yi = cols.findIndex(c => c.key === this.yKey);
    if (xi < 0 || yi < 0) return null;
    if (this.mode === 'live') {
      const b = this.r.buf;
      return { xs: b[xi], ys: b[yi], xc: cols[xi], yc: cols[yi], points: false };
    }
    const rows = this.r.table.rows;
    return { xs: rows.map(r => r[this.xKey]), ys: rows.map(r => r[this.yKey]), xc: cols[xi], yc: cols[yi], points: true };
  }
  pastData(d) {
    const st = this.r.past, live = this.mode === 'live'; this.gh.on.hidden = !live;
    if (!live) { this.gh.sync([]); this.gh.leg.hidden = this.gh.clr.hidden = true; this._ghOff = true; return []; }
    if (this._ghOff) { this._ghOff = false; this.gh.reset(); }
    const key = this.r.selKey(), out = GH_ON ? st.list.map(q => { const a = q.cols[this.xKey], b = q.cols[this.yKey]; return q.key === key && a && b && a.label === d.xc.label && b.label === d.yc.label && b.a.some(Number.isFinite) ? { xs: a.a, ys: b.a } : null; }) : [];
    this.gh.sync(out.map(Boolean)); return out;
  }
  bindPointer() {
    let drawing = null;
    const toData = e => {
      const r = this.canvas.getBoundingClientRect();
      const px = e.clientX - r.left, py = e.clientY - r.top;
      if (!this.map) return null;
      return [this.map.ix(px), this.map.iy(py)];
    };
    /* 予想を描くとき以外は、ドラッグで近似・読み取りの範囲を選び、クリックでその位置の値を読む */
    let rg = null;
    this.canvas.addEventListener('pointerdown', e => {
      const d = toData(e); if (!d) return;
      this.canvas.setPointerCapture(e.pointerId); e.preventDefault();
      if (this.predOn) { drawing = [d]; this.pred.push(drawing); return; }
      const r = this.canvas.getBoundingClientRect();
      rg = { x0: d[0], px0: e.clientX - r.left, moved: false };
    });
    this.canvas.addEventListener('pointermove', e => {
      const d = toData(e);
      if (drawing) { if (d) drawing.push(d); return; }
      if (rg && d) {
        const r = this.canvas.getBoundingClientRect();
        if (Math.abs(e.clientX - r.left - rg.px0) > 6) rg.moved = true;
        if (rg.moved) { this.range = [Math.min(rg.x0, d[0]), Math.max(rg.x0, d[0])]; this._fc = null; this.btnRange.hidden = false; }
        return;
      }
      this.hover = e.pointerType === 'mouse' && d ? d : null;
    });
    const end = e => {
      if (rg && !rg.moved) { const d = toData(e); this.cur = d && !(this.cur && Math.abs(this.cur[0] - d[0]) < 1e-12) ? d : null; }
      drawing = null; rg = null;
    };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', () => { drawing = null; rg = null; });
    this.canvas.addEventListener('pointerleave', () => { this.hover = null; });
  }
  /* 最小二乗法による近似。範囲を選んでいれば、その中の点だけを使う */
  fitData(xs, ys) {
    if (this.fit === 'none') return null;
    const n = Math.min(xs.length, ys.length), R = this.range;
    let pts = [];
    for (let i = 0; i < n; i++) { const x = xs[i], y = ys[i]; if (Number.isFinite(x) && Number.isFinite(y) && (!R || (x >= R[0] && x <= R[1]))) pts.push([x, y]); }
    const kind = this.fit, need = kind === 'poly2' ? 3 : kind === 'sin' ? 5 : 2;
    if (pts.length < need) return { err: `近似には、${R ? '選んだ範囲に' : ''}${need} 点以上が必要です。` };
    /* 正弦の近似は計算が重いので、データが変わらない間は前の結果を使う（再生中は 0.25 秒ごと） */
    if (kind === 'sin') {
      const key = pts.length + ':' + pts[0][0] + ':' + pts[pts.length - 1][0] + ':' + (R ? R.join() : '');
      const now = performance.now();
      if (this._fc && this._fc.kind === 'sin' && (this._fc.key === key || now - this._fc.at < 250)) return this._fc.res;
      const res = Graph.fitSin(pts); this._fc = { kind, key, at: now, res }; return res;
    }
    let f = null, P = {};
    const m = pts.length;
    const solve3 = (A, b) => { /* 3×3 の連立方程式（ガウスの消去法） */
      const M = A.map((r, k) => [...r, b[k]]);
      for (let c = 0; c < 3; c++) {
        let piv = c; for (let r = c + 1; r < 3; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
        if (Math.abs(M[piv][c]) < 1e-300) return null; [M[c], M[piv]] = [M[piv], M[c]];
        for (let r = 0; r < 3; r++) if (r !== c) { const k = M[r][c] / M[c][c]; for (let q = c; q < 4; q++) M[r][q] -= k * M[c][q]; }
      }
      return [M[0][3] / M[0][0], M[1][3] / M[1][1], M[2][3] / M[2][2]];
    };
    if (kind === 'prop') { let sxx = 0, sxy = 0; for (const [x, y] of pts) { sxx += x * x; sxy += x * y; } if (!sxx) return null; P.a = sxy / sxx; f = x => P.a * x; }
    else if (kind === 'lin') {
      let sx = 0, sy = 0, sxx = 0, sxy = 0; for (const [x, y] of pts) { sx += x; sy += y; sxx += x * x; sxy += x * y; }
      const den = m * sxx - sx * sx; if (Math.abs(den) < 1e-300 * Math.max(1, sxx)) return { err: '横軸の値がすべて同じなので、近似できません。' };
      P.a = (m * sxy - sx * sy) / den; P.b = (sy - P.a * sx) / m; f = x => P.a * x + P.b;
    } else if (kind === 'quad') { let s4 = 0, s2y = 0; for (const [x, y] of pts) { const x2 = x * x; s4 += x2 * x2; s2y += x2 * y; } if (!s4) return null; P.a = s2y / s4; f = x => P.a * x * x; }
    else if (kind === 'poly2') {
      /* 中心をずらしてから解く（大きな x でも桁落ちしにくい） */
      let xm = 0; for (const [x] of pts) xm += x; xm /= m;
      const S = [0, 0, 0, 0, 0], T = [0, 0, 0];
      for (const [x0, y] of pts) { const x = x0 - xm; let p = 1; for (let k = 0; k < 5; k++) { S[k] += p; if (k < 3) T[k] += p * y; p *= x; } }
      const sol = solve3([[S[4], S[3], S[2]], [S[3], S[2], S[1]], [S[2], S[1], S[0]]], [T[2], T[1], T[0]]);
      if (!sol) return { err: '点の横軸の値が 3 種類以上ないと、この近似はできません。' };
      const [A, B, Cc] = sol; P.a = A; P.b = B - 2 * A * xm; P.c = A * xm * xm - B * xm + Cc; f = x => P.a * x * x + P.b * x + P.c;
    } else if (kind === 'inv') { let suu = 0, suy = 0; for (const [x, y] of pts) { if (x === 0) continue; const u = 1 / x; suu += u * u; suy += u * y; } if (!suu) return null; P.a = suy / suu; f = x => P.a / x; }
    else if (kind === 'exp') {
      const sg = pts.every(q => q[1] > 0) ? 1 : pts.every(q => q[1] < 0) ? -1 : 0;
      if (!sg) return { err: '指数の近似は、縦軸の値がすべて正（またはすべて負）のときだけできます。' };
      /* ln|y| を直線で近似する（|y| の重みをつけて、小さい値の誤差が大きく効きすぎないようにする） */
      let sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
      for (const [x, y0] of pts) { const y = Math.log(sg * y0), w = y0 * y0; sw += w; sx += w * x; sy += w * y; sxx += w * x * x; sxy += w * x * y; }
      const den = sw * sxx - sx * sx; if (Math.abs(den) < 1e-300) return { err: '横軸の値がすべて同じなので、近似できません。' };
      P.b = (sw * sxy - sx * sy) / den; P.a = sg * Math.exp((sy - P.b * sx) / sw); f = x => P.a * Math.exp(P.b * x);
    }
    if (!f) return null;
    return Object.assign({ kind, f, P, n: m, r2: Graph.r2(pts, f) }, P);
  }
  static r2(pts, f) {
    let my = 0; for (const q of pts) my += q[1]; my /= pts.length;
    let sr = 0, st = 0; for (const [x, y] of pts) { const e = y - f(x); sr += e * e; st += (y - my) * (y - my); }
    return st > 0 ? 1 - sr / st : (sr < 1e-24 ? 1 : NaN);
  }
  /* y = A sin(ωx + φ) + C：ω を探し、各 ω で A・φ・C は直線の最小二乗で決める */
  static fitSin(all) {
    const N = all.length, stride = Math.max(1, Math.floor(N / 700)), pts = [];
    for (let i = 0; i < N; i += stride) pts.push(all[i]);
    let x0 = Infinity, x1 = -Infinity; for (const [x] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
    const span = x1 - x0; if (!(span > 0)) return { err: '横軸の値がすべて同じなので、近似できません。' };
    const lin = w => {
      let a11 = 0, a12 = 0, a13 = 0, a22 = 0, a23 = 0, a33 = 0, b1 = 0, b2 = 0, b3 = 0;
      for (const [x, y] of pts) { const s = Math.sin(w * x), c = Math.cos(w * x); a11 += s * s; a12 += s * c; a13 += s; a22 += c * c; a23 += c; a33 += 1; b1 += s * y; b2 += c * y; b3 += y; }
      const A = [[a11, a12, a13], [a12, a22, a23], [a13, a23, a33]], b = [b1, b2, b3];
      const M = A.map((r, k) => [...r, b[k]]);
      for (let c = 0; c < 3; c++) { let p = c; for (let r = c + 1; r < 3; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; if (Math.abs(M[p][c]) < 1e-300) return null; [M[c], M[p]] = [M[p], M[c]]; for (let r = 0; r < 3; r++) if (r !== c) { const k = M[r][c] / M[c][c]; for (let q = c; q < 4; q++) M[r][q] -= k * M[c][q]; } }
      const S = M[0][3] / M[0][0], Co = M[1][3] / M[1][1], K = M[2][3] / M[2][2];
      let e = 0; for (const [x, y] of pts) { const d = y - (S * Math.sin(w * x) + Co * Math.cos(w * x) + K); e += d * d; }
      return { S, Co, K, e };
    };
    /* 探す ω の範囲：区間に半周期の 1/2 ほど ～ 点の間隔で決まる上限 */
    const wmin = Math.PI / span * 0.5, wmax = Math.min(Math.PI * pts.length / span / 2, wmin * 800);
    let best = null, bw = 0; const G = 500;
    for (let k = 0; k <= G; k++) { const w = wmin * Math.pow(wmax / wmin, k / G); const r = lin(w); if (r && (!best || r.e < best.e)) { best = r; bw = w; } }
    if (!best) return { err: '近似できませんでした。' };
    let lo = bw * Math.pow(wmax / wmin, -1 / G), hi = bw * Math.pow(wmax / wmin, 1 / G);
    for (let it = 0; it < 50; it++) { const m1 = lo + (hi - lo) * 0.382, m2 = lo + (hi - lo) * 0.618, e1 = lin(m1), e2 = lin(m2); if (!e1 || !e2) break; if (e1.e < e2.e) hi = m2; else lo = m1; }
    const w = (lo + hi) / 2, r = lin(w); if (!r) return { err: '近似できませんでした。' };
    const A = Math.hypot(r.S, r.Co), ph = Math.atan2(r.Co, r.S);
    const f = x => A * Math.sin(w * x + ph) + r.K;
    return { kind: 'sin', f, A, w, ph, C: r.K, n: all.length, r2: Graph.r2(all.length > 3000 ? pts : all, f) };
  }
  draw() {
    const g = this.g, w = this.w, hh = this.hh;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.fillStyle = C('sheet'); g.fillRect(0, 0, w, hh);
    const d = this.data();
    if (!d) { this.fitOut.textContent = ''; return; }
    const { xs, ys, xc, yc } = d;
    /* 重ねる前の結果：同じ部品を選んでいたときの、同じ量だけ */
    const past = this.pastData(d);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    const n = Math.min(xs.length, ys.length);
    for (let i = 0; i < n; i++) {
      const x = xs[i], y = ys[i];
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    for (const q of past) if (q) { const m = Math.min(q.xs.length, q.ys.length); for (let i = 0; i < m; i++) { const x = q.xs[i], y = q.ys[i]; if (!Number.isFinite(x) || !Number.isFinite(y)) continue; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    for (const s of this.pred) for (const [x, y] of s) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const fixed = this.r.graphCfg.ranges && this.r.graphCfg.ranges[this.yKey];
    if (!Number.isFinite(x0)) { x0 = 0; x1 = 1; y0 = 0; y1 = 1; }
    if (this.xKey === 't' || d.points) { if (x0 > 0) x0 = 0; }
    if (y0 > 0 && y0 < 0.6 * y1) y0 = 0;
    if (y1 < 0 && y1 > 0.6 * y0) y1 = 0;
    if (d.points && x0 > 0 && x0 < x1 * 0.6) x0 = 0;
    if (fixed) { y0 = Math.min(y0, fixed[0]); y1 = Math.max(y1, fixed[1]); }
    /* 値がほとんど同じ（範囲が値の 10 万分の 1 未満）ときは、値の上下 1 割を表示する */
    const tiny = (a, b) => b - a < 1e-12 || b - a < 1e-5 * Math.max(Math.abs(a), Math.abs(b));
    if (tiny(x0, x1)) {
      if (this.xKey === 't' && !d.points) { x0 = 0; x1 = Math.max(1, x1); }
      else { const c = (x0 + x1) / 2, h = (Math.abs(c) || 1) * 0.1; x0 = c - h; x1 = c + h; if (x0 < 0 && c > 0) x0 = 0; }
    }
    if (tiny(y0, y1)) { const c = (y0 + y1) / 2, h = (Math.abs(c) || 1) * 0.1; y0 = c - h; y1 = c + h; if (y0 < 0 && c > 0) y0 = 0; }
    const py = (y1 - y0) * 0.06; y0 -= py; y1 += py;
    /* 記録表の点が左右の端で切れないよう、横にも少し余白をとる */
    if (d.points) { const px = (x1 - x0) * 0.05; x1 += px; if (x0 !== 0) x0 -= px; }
    if (!d.points && this.xKey === 't') x1 = Math.max(x1, x0 + 1e-9);
    /* 目盛りを手で決めたとき：決めた端だけ置きかえる（最小 ≧ 最大になるときは使わない） */
    let axBad = '';
    { const my = this.axGet('y'), mx = this.axGet('x');
      if (my) { const a = my[0] ?? y0, b = my[1] ?? y1; if (a < b) { y0 = a; y1 = b; } else axBad = '縦軸は「最小 ＜ 最大」にしてください。'; }
      if (mx) { const a = mx[0] ?? x0, b = mx[1] ?? x1; if (a < b) { x0 = a; x1 = b; } else axBad = '横軸は「最小 ＜ 最大」にしてください。'; } }
    if (this.axIn && !this.axRow.hidden) {
      const ph = (el, v) => { const s = '自動 ' + fmt(v, 3).replace('−', '-'); if (el.placeholder !== s) el.placeholder = s; };
      ph(this.axIn.y0, y0); ph(this.axIn.y1, y1); ph(this.axIn.x0, x0); ph(this.axIn.x1, x1);
      if (this.axMsg.textContent !== axBad) this.axMsg.textContent = axBad;
    }
    const L = 56, R = 14, T = 22, B = 30;
    const ix = (px) => x0 + (px - L) / (w - L - R) * (x1 - x0);
    const iy = (py2) => y0 + (hh - B - py2) / (hh - T - B) * (y1 - y0);
    const X = x => L + (x - x0) / (x1 - x0) * (w - L - R);
    const Y = y => hh - B - (y - y0) / (y1 - y0) * (hh - T - B);
    this.map = { ix, iy };
    const tx = niceTicks(x0, x1, Math.max(3, Math.floor((w - L - R) / 70)));
    const ty = niceTicks(y0, y1, Math.max(3, Math.floor((hh - T - B) / 36)));
    g.lineWidth = 1;
    g.strokeStyle = C('grid'); g.beginPath();
    for (const t of tx.ticks) { const x = Math.round(X(t)) + 0.5; g.moveTo(x, T); g.lineTo(x, hh - B); }
    for (const t of ty.ticks) { const y = Math.round(Y(t)) + 0.5; g.moveTo(L, y); g.lineTo(w - R, y); }
    g.stroke();
    g.strokeStyle = C('ink-2'); g.beginPath();
    const yAxisX = (x0 <= 0 && x1 >= 0) ? Math.round(X(0)) + 0.5 : L + 0.5;
    const xAxisY = (y0 <= 0 && y1 >= 0) ? Math.round(Y(0)) + 0.5 : hh - B + 0.5;
    g.moveTo(yAxisX, T); g.lineTo(yAxisX, hh - B); g.moveTo(L, xAxisY); g.lineTo(w - R, xAxisY); g.stroke();
    g.fillStyle = C('ink-2'); g.font = `11px ${FONT}`;
    g.textAlign = 'center'; g.textBaseline = 'top';
    for (const t of tx.ticks) g.fillText(tickLabel(t, tx.step), X(t), hh - B + 4);
    g.textAlign = 'right'; g.textBaseline = 'middle';
    for (const t of ty.ticks) g.fillText(tickLabel(t, ty.step), L - 5, Y(t));
    /* 軸の名前：量記号があれば斜体の記号、なければ列の名前 */
    const axLab = (c, x, y, align, base) => {
      if (c.sym) return D.sym(g, c.sym, x, y, { size: 13, color: C('ink'), align, base });
      g.font = `12px ${FONT}`; const wd = g.measureText(c.label || '').width;
      D.text(g, c.label || '', x, y, { size: 12, color: C('ink'), align, base });
      return wd;
    };
    const yw = axLab(yc, 6, 12, 'left', 'middle');
    D.text(g, yc.unit ? `〔${yc.unit}〕` : '', 6 + yw + 2, 12, { size: 11, color: C('ink-2'), base: 'middle' });
    const xu = xc.unit ? `〔${xc.unit}〕` : '';
    g.font = `11px ${FONT}`; const xuw = g.measureText(xu).width;
    axLab(xc, w - R - xuw - 2, hh - 6, 'right', 'alphabetic');
    D.text(g, xu, w - R, hh - 6, { size: 11, color: C('ink-2'), align: 'right' });
    g.save();
    g.beginPath(); g.rect(L, T - 2, w - L - R, hh - T - B + 4); g.clip();
    for (const s of this.pred) {
      g.strokeStyle = rgba(C('ink-3'), 0.9); g.lineWidth = 2.2; g.setLineDash([5, 4]); g.lineCap = 'round';
      g.beginPath(); s.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.stroke();
      g.setLineDash([]);
    }
    const col = yc.color ? C(yc.color) : C('ink');
    /* 選んだ範囲（近似・読み取りに使う） */
    const Rg = this.range;
    if (Rg) {
      const xa = Math.max(L, X(Rg[0])), xb = Math.min(w - R, X(Rg[1]));
      if (xb > xa) { g.fillStyle = rgba(C('accent'), 0.12); g.fillRect(xa, T - 2, xb - xa, hh - T - B + 4); g.strokeStyle = rgba(C('accent'), 0.7); g.lineWidth = 1; g.beginPath(); g.moveTo(xa + 0.5, T); g.lineTo(xa + 0.5, hh - B); g.moveTo(xb - 0.5, T); g.lineTo(xb - 0.5, hh - B); g.stroke(); }
    }
    for (let k = past.length - 1; k >= 0; k--) {
      const q = past[k]; if (!q) continue; const m = Math.min(q.xs.length, q.ys.length), sI = Math.max(1, Math.floor(m / 1200));
      g.strokeStyle = PastRuns.color(k, 0.6); g.lineWidth = 1.5; g.lineJoin = 'round'; g.beginPath(); let pen = false;
      for (let i = 0; i < m; i += sI) { const x = q.xs[i], y = q.ys[i]; if (!Number.isFinite(x) || !Number.isFinite(y)) { pen = false; continue; } if (pen) g.lineTo(X(x), Y(y)); else { g.moveTo(X(x), Y(y)); pen = true; } }
      g.stroke();
    }
    if (d.points) {
      for (let i = 0; i < n; i++) {
        if (!Number.isFinite(xs[i]) || !Number.isFinite(ys[i])) continue;
        D.circle(g, X(xs[i]), Y(ys[i]), 3.6, C('sheet'), col, 1.8);
      }
    } else {
      g.strokeStyle = col; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath();
      let pen = false;
      const stepI = Math.max(1, Math.floor(n / 1500));
      for (let i = 0; i < n; i += stepI) {
        const x = xs[i], y = ys[i];
        if (!Number.isFinite(x) || !Number.isFinite(y)) { pen = false; continue; }
        const px = X(x), pyy = Y(y);
        if (!pen) { g.moveTo(px, pyy); pen = true; } else g.lineTo(px, pyy);
      }
      g.stroke();
      if (n) { const x = xs[n - 1], y = ys[n - 1]; if (Number.isFinite(x) && Number.isFinite(y)) D.circle(g, X(x), Y(y), 3.5, col); }
    }
    /* 近似の線（範囲を選んでいれば、その範囲だけ） */
    const ft = this.fitData(xs, ys);
    if (ft && ft.f) {
      g.strokeStyle = C('ink'); g.lineWidth = 1.6; g.setLineDash([6, 4]); g.beginPath();
      const fa = Rg ? Math.max(x0, Rg[0]) : x0, fb = Rg ? Math.min(x1, Rg[1]) : x1, N = 160;
      let pen = false;
      for (let i = 0; i <= N; i++) { const x = fa + (fb - fa) * i / N, y = ft.f(x); if (!Number.isFinite(y) || Math.abs(Y(y)) > 1e5) { pen = false; continue; } if (pen) g.lineTo(X(x), Y(y)); else { g.moveTo(X(x), Y(y)); pen = true; } }
      g.stroke(); g.setLineDash([]);
    }
    /* 範囲の両端の値の差（変化量）と、その比（平均の変化率） */
    let extra = '';
    const nearest = xq => { let bi = -1, bd = Infinity; for (let i = 0; i < n; i++) { const x = xs[i]; if (!Number.isFinite(x) || !Number.isFinite(ys[i])) continue; const dd = Math.abs(x - xq); if (dd < bd) { bd = dd; bi = i; } } return bi; };
    const ux = xc.unit ? ' ' + xc.unit : '', uyy = yc.unit ? ' ' + yc.unit : '';
    const xsym = xc.sym ? symHTML(xc.sym) : 'x', ysym = yc.sym ? symHTML(yc.sym) : 'y';
    if (Rg && !d.points) {
      const ia = nearest(Rg[0]), ib = nearest(Rg[1]);
      if (ia >= 0 && ib >= 0 && ia !== ib) {
        const dx = xs[ib] - xs[ia], dy = ys[ib] - ys[ia];
        extra = ` <span class="unit">範囲：Δ${xsym} ＝ ${fmt(dx, 4)}${ux}、Δ${ysym} ＝ ${fmt(dy, 4)}${uyy}${dx ? `、Δ${ysym}／Δ${xsym} ＝ ${fmt(dy / dx, 4)}` : ''}</span>`;
      }
    }
    if (this.fit !== 'none') this.showFit(ft, xc, yc, extra);
    else this.fitOut.innerHTML = (d.points && this.r.table && this.r.table.rows.length < 2 ? '<span class="muted">2回以上記録すると点が並び、近似できます。</span>' : '') + extra;
    /* 読み取り：クリックした位置（またはマウスを重ねた位置）にいちばん近い点の値 */
    for (const q of [this.cur, this.hover]) {
      if (!q) continue;
      let bi = -1;
      if (d.points) { let bd = Infinity; for (let i = 0; i < n; i++) { if (!Number.isFinite(xs[i]) || !Number.isFinite(ys[i])) continue; const dd = Math.hypot(X(xs[i]) - X(q[0]), Y(ys[i]) - Y(q[1])); if (dd < bd) { bd = dd; bi = i; } } }
      else bi = nearest(q[0]);
      if (bi < 0) continue;
      const px = X(xs[bi]), pyy = Y(ys[bi]);
      g.strokeStyle = rgba(C('ink-2'), 0.6); g.lineWidth = 1; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(px, T); g.lineTo(px, hh - B); g.moveTo(L, pyy); g.lineTo(w - R, pyy); g.stroke(); g.setLineDash([]);
      D.circle(g, px, pyy, 4.5, C('sheet'), C('ink'), 2);
      const lab = `(${fmt(xs[bi], 4)}${ux}, ${fmt(ys[bi], 4)}${uyy})`;
      g.font = `12px ${FONT}`; const tw = g.measureText(lab).width;
      const right = px + 8 + tw < w - R;
      D.text(g, lab, right ? px + 8 : px - 8, Math.max(T + 10, pyy - 12), { size: 12, weight: 700, align: right ? 'left' : 'right', base: 'middle', color: C('ink'), bg: rgba(C('sheet'), 0.92) });
    }
    g.restore();
    if (this.predOn) D.text(g, 'グラフの上をなぞって予想を描けます', w - R - 4, T + 4, { size: 11, align: 'right', base: 'top', color: C('ink-2'), bg: rgba(C('sheet'), 0.9) });
    else if (!this.range && !this.cur && n > 1) D.text(g, 'ドラッグで範囲を選ぶ・クリックで値を読む', w - R - 4, T + 4, { size: 11, align: 'right', base: 'top', color: C('ink-3'), bg: rgba(C('sheet'), 0.8) });
  }
  showFit(ft, xc, yc, extra) {
    if (!ft || ft.err) { this.fitOut.innerHTML = (ft && ft.err ? `<span class="muted">${ft.err}</span>` : '') + (extra || ''); this.lastFit = null; return; }
    const ux = xc.unit || '', uy = yc.unit || '';
    const per = (a, b) => a && b ? `${a}/${b}` : a || (b ? `1/${b}` : '');
    const ys = yc.sym ? symHTML(yc.sym) : 'y', xs = xc.sym ? symHTML(xc.sym) : 'x';
    const num = (v, bold) => `<${bold ? 'b' : 'span'} class="num">${fmt(v, 4)}</${bold ? 'b' : 'span'}>`;
    const sgn = v => v < 0 ? ' − ' : ' ＋ ';
    const un = u => u ? `<span class="unit">〔${u}〕</span>` : '';
    let s = '', units = [];
    if (ft.kind === 'prop') { s = `${ys} ＝ ${num(ft.a, 1)} ${xs}`; units = [['a', per(uy, ux)]]; }
    else if (ft.kind === 'lin') { s = `${ys} ＝ ${num(ft.a, 1)} ${xs}${sgn(ft.b)}${num(Math.abs(ft.b))}`; units = [['a', per(uy, ux)], ['b', uy]]; }
    else if (ft.kind === 'quad') { s = `${ys} ＝ ${num(ft.a, 1)} ${xs}²`; units = [['a', uy && ux ? `${uy}/${ux}²` : '']]; }
    else if (ft.kind === 'poly2') { s = `${ys} ＝ ${num(ft.a, 1)} ${xs}²${sgn(ft.b)}${num(Math.abs(ft.b))} ${xs}${sgn(ft.c)}${num(Math.abs(ft.c))}`; units = [['a', uy && ux ? `${uy}/${ux}²` : ''], ['b', per(uy, ux)], ['c', uy]]; }
    else if (ft.kind === 'inv') { s = `${ys} ＝ ${num(ft.a, 1)} ／ ${xs}`; units = [['a', uy && ux ? `${uy}·${ux}` : '']]; }
    else if (ft.kind === 'exp') { s = `${ys} ＝ ${num(ft.a, 1)} × e<sup>${fmt(ft.b, 4)} ${xs}</sup>`; units = [['a', uy], ['b', ux ? `1/${ux}` : '']]; }
    else if (ft.kind === 'sin') {
      s = `${ys} ＝ ${num(ft.A, 1)} sin(${num(ft.w, 1)} ${xs}${sgn(ft.ph)}${num(Math.abs(ft.ph))})${sgn(ft.C)}${num(Math.abs(ft.C))}`;
      units = [['A', uy], ['ω', ux ? `rad/${ux}` : ''], ['C', uy]];
      s += ` <span class="unit">（周期 ${fmt(2 * Math.PI / ft.w, 4)}${ux ? ' ' + ux : ''}）</span>`;
    }
    const ul = units.filter(u => u[1]).map(u => `${u[0]}${un(u[1])}`).join('・');
    this.fitOut.innerHTML = s + (ul ? ` <span class="unit">（係数の単位 ${ul}）</span>` : '') +
      ` <span class="unit">決定係数 R² ＝ ${Number.isFinite(ft.r2) ? ft.r2.toFixed(4) : '—'}・${ft.n} 点</span>` + (extra || '');
    this.lastFit = ft;
  }
  destroy() { this.ro.disconnect(); }
}

/* ============================================================
   記録表
   ============================================================ */
class DataTable {
  /* 授業の設定で「測る道具の値だけ」のときは、位置・時刻・光電門の列だけ見せる */
  vcols() { return tcOf(this.r).vals === 'meas' ? this.cols.filter(tcMeasCol) : this.cols; }
  constructor(runner, host, cols) {
    this.r = runner; this.cols = cols; this.rows = [];
    this.el = h('section', { class: 'table-sec' });
    this.btnAdd = h('button', { type: 'button', class: 'btn primary small', text: 'いまの値を記録' });
    this.btnAdd.onclick = () => this.add();
    this.btnCsv = h('button', { type: 'button', class: 'btn small', text: '表をコピー' });
    this.btnCsv.onclick = () => this.copy();
    this.btnClr = h('button', { type: 'button', class: 'btn small quiet', text: 'すべて消す' });
    this.btnClr.onclick = () => { this.rows = []; this.render(); };
    this.out = h('textarea', { class: 'csv-out', readonly: true, 'aria-label': 'CSV', hidden: true });
    this.msg = h('span', { class: 'note', style: { margin: 0 } });
    this.el.append(
      h('div', { class: 'dock-head' }, h('h2', { text: '記録表' }), h('span', { class: 'grow' }), this.btnAdd, this.btnCsv, this.btnClr),
      this.wrap = h('div', { class: 'tbl-wrap' }), h('div', {}, this.msg), this.out);
    host.append(this.el);
    this.render();
  }
  add(extra) {
    const s = this.r.s, p = this.r.p;
    const rs = this.r.def.readouts ? this.r.def.readouts(s, p, this.r) : [];
    const row = {};
    for (const c of this.cols) {
      if (c.get) row[c.key] = c.get(s, p, rs, this.r);
    }
    for (const c of this.cols) if (c.calc) row[c.key] = c.calc(row, p);
    if (extra) Object.assign(row, extra);
    this.rows.push(row);
    this.render();
    if (this.r.onRecord) this.r.onRecord(row);
    this.wrap.scrollTop = this.wrap.scrollHeight;
  }
  render() {
    this.wrap.innerHTML = '';
    if (!this.rows.length) {
      this.wrap.append(h('div', { class: 'tbl-empty', text: '「いまの値を記録」を押すと、条件と測定値が1行ずつたまります。' }));
      return;
    }
    const tb = h('table', { class: 'data' });
    const tr = h('tr', {}, h('th', { text: '#' }));
    for (const c of this.vcols()) tr.append(h('th', { html: `${c.label}<br>${c.sym ? symHTML(c.sym) : ''}${c.unit ? `<span class="unit">〔${c.unit}〕</span>` : ''}` }));
    tr.append(h('th', { html: '<span class="vh">削除</span>' }));
    tb.append(h('thead', {}, tr));
    const body = h('tbody');
    this.rows.forEach((row, i) => {
      const r = h('tr', {}, h('td', { text: String(i + 1) }));
      for (const c of this.vcols()) {
        const v = row[c.key];
        r.append(h('td', { text: typeof v === 'number' ? (c.digits !== undefined ? fmtFix(v, c.digits) : fmt(v, c.sig || 3)) : (v ?? '') }));
      }
      const del = h('button', { type: 'button', class: 'del', 'aria-label': `${i + 1}行目を消す`, text: '×' });
      del.onclick = () => { this.rows.splice(i, 1); this.render(); };
      r.append(h('td', {}, del));
      body.append(r);
    });
    tb.append(body);
    this.wrap.append(tb);
  }
  csv() {
    const head = this.vcols().map(c => `${c.label}${c.unit ? ` [${c.unit}]` : ''}`).join(',');
    const lines = this.rows.map(r => this.vcols().map(c => { const v = r[c.key]; return typeof v === 'number' ? String(+v.toPrecision(6)) : `"${String(v ?? '').replace(/"/g, '""')}"`; }).join(','));
    return [head, ...lines].join('\n');
  }
  copy() {
    const txt = this.csv();
    const fallback = () => { this.out.hidden = false; this.out.value = txt; this.out.focus(); this.out.select(); this.msg.textContent = 'コピーできなかったので、下の欄を選択しました。Ctrl+C（⌘C）でコピーしてください。'; };
    try {
      navigator.clipboard.writeText(txt).then(() => { this.msg.textContent = `表をCSV形式でコピーしました（${this.rows.length}行）。`; this.out.hidden = true; }, fallback);
    } catch (e) { fallback(); }
  }
}

/* ============================================================
   計測器：ものさし・ストップウォッチ
   ============================================================ */
class Ruler {
  constructor(runner) {
    const st = runner.stage;
    this.r = runner;
    this.a = { x: st.wx(st.w * 0.28), y: st.wy(st.h * 0.72) };
    this.b = { x: st.wx(st.w * 0.58), y: st.wy(st.h * 0.72) };
  }
  hit(px, py) {
    const st = this.r.stage;
    const ax = st.X(this.a.x), ay = st.Y(this.a.y), bx = st.X(this.b.x), by = st.Y(this.b.y);
    if (Math.hypot(px - ax, py - ay) < 14) return 'a';
    if (Math.hypot(px - bx, py - by) < 14) return 'b';
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    if (L2 < 1) return null;
    const t = ((px - ax) * dx + (py - ay) * dy) / L2;
    if (t < 0 || t > 1) return null;
    const qx = ax + t * dx, qy = ay + t * dy;
    const nx = -dy / Math.sqrt(L2), ny = dx / Math.sqrt(L2);
    const off = (px - qx) * nx + (py - qy) * ny;
    if (off <= 2 && off >= -26) return 'body';
    return null;
  }
  draw(g) {
    const st = this.r.stage;
    const ax = st.X(this.a.x), ay = st.Y(this.a.y), bx = st.X(this.b.x), by = st.Y(this.b.y);
    const dx = bx - ax, dy = by - ay, Lp = Math.hypot(dx, dy);
    if (Lp < 2) return;
    const ux = dx / Lp, uy = dy / Lp, nx = uy, ny = -ux;
    const Lw = Math.hypot(this.b.x - this.a.x, this.b.y - this.a.y);
    const W = 24;
    g.save();
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(bx - nx * W, by - ny * W); g.lineTo(ax - nx * W, ay - ny * W); g.closePath();
    g.fillStyle = rgba(C('field'), 0.78); g.fill();
    g.strokeStyle = C('ink'); g.lineWidth = 1; g.stroke();
    const step = niceStep(8 / st.view.scale);
    const lead = Math.round(step / Math.pow(10, Math.floor(Math.log10(step) + 1e-9)));
    const majorEvery = lead === 5 ? 2 : 5;
    const n = Math.floor(Lw / step + 1e-9);
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const t = i * step * st.view.scale;
      const len = i % (majorEvery * 2) === 0 ? 12 : i % majorEvery === 0 ? 8 : 4;
      g.moveTo(ax + ux * t, ay + uy * t); g.lineTo(ax + ux * t - nx * len, ay + uy * t - ny * len);
    }
    g.stroke();
    g.fillStyle = C('ink'); g.font = `10px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i <= n; i += majorEvery * 2) {
      const t = i * step * st.view.scale;
      if (t > Lp - 18 && i) continue;
      g.save(); g.translate(ax + ux * t - nx * 18, ay + uy * t - ny * 18); g.rotate(Math.atan2(uy, ux));
      g.fillText(fmt(i * step, 3), 0, 0); g.restore();
    }
    D.circle(g, ax, ay, 5, C('sheet'), C('ink'), 1.5);
    D.circle(g, bx, by, 5, C('sheet'), C('ink'), 1.5);
    const mx = (ax + bx) / 2 + nx * 14, my = (ay + by) / 2 + ny * 14;
    D.text(g, `${fmt(Lw, 3)} ${this.r.stage.worldUnit}`, mx, my, { size: 13, weight: 700, align: 'center', base: 'middle', color: C('ink'), bg: rgba(C('sheet'), 0.92) });
    g.restore();
  }
}

/* 分度器：頂点 O と 2 本の腕（端 A・B）の間の角を測る。頂点をドラッグすると全体が動き、腕の端で向きと長さを変える */
class Protractor {
  constructor(runner) {
    const st = runner.stage;
    this.r = runner;
    this.o = { x: st.wx(st.w * 0.42), y: st.wy(st.h * 0.62) };
    const L = st.w * 0.16 / st.view.scale;
    this.a = { x: this.o.x + L, y: this.o.y };
    this.b = { x: this.o.x + L * Math.cos(0.7), y: this.o.y + L * Math.sin(0.7) };
  }
  angle() {
    const a1 = Math.atan2(this.a.y - this.o.y, this.a.x - this.o.x), a2 = Math.atan2(this.b.y - this.o.y, this.b.x - this.o.x);
    let d = Math.abs(a2 - a1); if (d > Math.PI) d = 2 * Math.PI - d;
    return d;
  }
  hit(px, py) {
    const st = this.r.stage, O = [st.X(this.o.x), st.Y(this.o.y)], A = [st.X(this.a.x), st.Y(this.a.y)], B = [st.X(this.b.x), st.Y(this.b.y)];
    if (Math.hypot(px - A[0], py - A[1]) < 14) return 'a';
    if (Math.hypot(px - B[0], py - B[1]) < 14) return 'b';
    if (Math.hypot(px - O[0], py - O[1]) < 16) return 'o';
    const near = (P, Q) => { const dx = Q[0] - P[0], dy = Q[1] - P[1], L2 = dx * dx + dy * dy; if (L2 < 1) return false; const u = clamp(((px - P[0]) * dx + (py - P[1]) * dy) / L2, 0, 1); return Math.hypot(px - P[0] - u * dx, py - P[1] - u * dy) < 7; };
    if (near(O, A) || near(O, B)) return 'o';
    return null;
  }
  draw(g) {
    const st = this.r.stage, O = [st.X(this.o.x), st.Y(this.o.y)], A = [st.X(this.a.x), st.Y(this.a.y)], B = [st.X(this.b.x), st.Y(this.b.y)];
    const la = Math.hypot(A[0] - O[0], A[1] - O[1]), lb = Math.hypot(B[0] - O[0], B[1] - O[1]);
    if (la < 2 || lb < 2) return;
    /* 画面の上で、腕 OA から OB へ向かう向き（小さいほうの角） */
    const t1 = Math.atan2(A[1] - O[1], A[0] - O[0]); let dt = Math.atan2(B[1] - O[1], B[0] - O[0]) - t1;
    while (dt > Math.PI) dt -= 2 * Math.PI; while (dt < -Math.PI) dt += 2 * Math.PI;
    const Rr = Math.max(46, Math.min(90, Math.min(la, lb) * 0.7));
    g.save();
    /* 半円の目盛り板（腕 OA を 0° として、角の側に置く） */
    const side = dt >= 0 ? 1 : -1;
    g.beginPath(); g.moveTo(O[0], O[1]); g.arc(O[0], O[1], Rr, t1, t1 + side * Math.PI, side < 0); g.closePath();
    g.fillStyle = rgba(C('field'), 0.55); g.fill(); g.strokeStyle = rgba(C('ink'), 0.5); g.lineWidth = 1; g.stroke();
    g.beginPath();
    for (let k = 0; k <= 180; k += 5) {
      const th = t1 + side * k * DEG, len = k % 30 === 0 ? 10 : k % 10 === 0 ? 7 : 4;
      g.moveTo(O[0] + Math.cos(th) * Rr, O[1] + Math.sin(th) * Rr); g.lineTo(O[0] + Math.cos(th) * (Rr - len), O[1] + Math.sin(th) * (Rr - len));
    }
    g.stroke();
    g.fillStyle = C('ink-2'); g.font = `9px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let k = 0; k <= 180; k += 30) { const th = t1 + side * k * DEG; g.fillText(String(k), O[0] + Math.cos(th) * (Rr - 17), O[1] + Math.sin(th) * (Rr - 17)); }
    /* 測っている角 */
    g.beginPath(); g.moveTo(O[0], O[1]); g.arc(O[0], O[1], Rr * 0.42, t1, t1 + dt, dt < 0); g.closePath();
    g.fillStyle = rgba(C('accent'), 0.25); g.fill();
    g.strokeStyle = C('ink'); g.lineWidth = 1.6; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(O[0], O[1]); g.lineTo(B[0], B[1]); g.stroke();
    D.circle(g, O[0], O[1], 5, C('sheet'), C('ink'), 1.5);
    D.circle(g, A[0], A[1], 5, C('sheet'), C('ink'), 1.5);
    D.circle(g, B[0], B[1], 5, C('sheet'), C('ink'), 1.5);
    const tm = t1 + dt / 2, lr = Rr * 0.42 + 26;
    D.text(g, `${fmtFix(this.angle() / DEG, 1)}°`, O[0] + Math.cos(tm) * lr, O[1] + Math.sin(tm) * lr, { size: 13, weight: 700, align: 'center', base: 'middle', color: C('ink'), bg: rgba(C('sheet'), 0.92) });
    g.restore();
  }
}

class Stopwatch {
  constructor(runner, host) {
    this.r = runner; this.t = 0; this.on = false;
    this.read = h('div', { class: 'watch-read', 'aria-live': 'off' });
    this.btn = h('button', { type: 'button', class: 'btn primary', text: 'スタート' });
    this.btn.onclick = () => { this.on = !this.on; this.btn.textContent = this.on ? 'ストップ' : 'スタート'; };
    const rst = h('button', { type: 'button', class: 'btn', text: 'リセット' });
    rst.onclick = () => { this.reset(); };
    this.el = h('div', { class: 'watch', role: 'group', 'aria-label': 'ストップウォッチ' }, this.read, h('div', { class: 'watch-btns' }, this.btn, rst));
    host.append(this.el);
    this.render();
  }
  reset() { this.t = 0; this.on = false; this.btn.textContent = 'スタート'; this.render(); }
  tick(dt) { if (this.on) this.t += dt; }
  render() {
    const u = this.r.timeUnit;
    this.read.innerHTML = `${fmtFix(this.t, this.r.def.watchDigits ?? 2)}<small>${u}</small>`;
  }
}

/* ============================================================
   シミュの登録と実行
   ============================================================ */
const SIMS = {};
function defineSim(def) { SIMS[def.id] = def; return def; }

const ICON = {
  play: '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.5v11l9-5.5z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.5h3v11H3zM8 1.5h3v11H8z" fill="currentColor"/></svg>',
  step: '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 1.5v11l7-5.5zM10 1.5h2.2v11H10z" fill="currentColor"/></svg>',
  reset: '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M7 2.2a4.8 4.8 0 1 1-4.6 6.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M1.2 1.6l.4 4.1 3.9-1.2z" fill="currentColor"/></svg>',
};

class Runner {
  constructor(def, host, opts = {}) {
    this.def = def; this.opts = opts;
    this.p = {};
    for (const q of def.params || []) this.p[q.key] = q.value;
    if (opts.preset) Object.assign(this.p, opts.preset);
    this.speed = def.speed ?? 1;
    this.playing = def.autoPlay !== false;
    this.alive = true;
    this.past = new PastRuns();
    this.graphCfg = Object.assign({}, def.graph || {}, opts.graph || {});
    this.onRecord = opts.onRecord || null;
    this.build(host);
    this.reset(true);
    /* ラボの共通機能（共有コード・巻き戻し・まとめて編集・ミッション）。hook に down/move/up/hover/draw/afterSteps/onReset/panel を持つ */
    this.hook = null;
    if (def.layoutClass === 'lab' && typeof labxMount === 'function') { try { labxMount(this); } catch (e) { console.error(e); } }
    this._last = performance.now(); this._acc = 0; this._lastRead = 0;
    this.frame = this.frame.bind(this);
    this.onKey = e => {
      if (e.key !== ' ' || e.target.closest('input,textarea,select,button,[contenteditable]')) return;
      e.preventDefault(); this.setPlaying(!this.playing);
    };
    document.addEventListener('keydown', this.onKey);
    requestAnimationFrame(this.frame);
  }
  get timeUnit() { return this.def.timeUnit || 's'; }
  timeScale() {
    const ts = this.def.timeScale;
    return (typeof ts === 'function' ? ts(this.p) : ts || 1);
  }
  stepDt() { const d = this.def.dt; return typeof d === 'function' ? d(this.p) : (d || 1 / 240); }

  build(host) {
    const def = this.def;
    this.root = h('div', { class: 'sim' + (def.layoutClass ? ' ' + def.layoutClass : '') });
    this.stageWrap = h('div', { class: 'stage-wrap' });
    this.stage = new Stage(this.stageWrap, { label: `${def.title}の実験台`, unit: def.worldUnit || 'm' });
    if (def.stageHeight) this.stage.el.style.height = def.stageHeight;
    if (def.aspect) { this.stage.aspect = def.aspect; this.stage.resize(); }
    this.stage.onresize = () => { if (this.s && def.layout) def.layout(this.s, this.p, this.stage, this); };
    const tools = h('span', { class: 'tool-btns' });
    const toolList = def.tools || (def.world === false ? ['watch'] : ['ruler', 'watch']);
    if (toolList.includes('ruler')) {
      const b = h('button', { type: 'button', class: 'btn small', 'aria-pressed': 'false', text: 'ものさし' });
      b.onclick = () => { this.ruler = this.ruler ? null : new Ruler(this); b.setAttribute('aria-pressed', String(!!this.ruler)); };
      tools.append(b);
    }
    /* 分度器は、ものさしを使えるところではどこでも使える */
    if (toolList.includes('ruler') || toolList.includes('prot')) {
      const b = h('button', { type: 'button', class: 'btn small', 'aria-pressed': 'false', text: '分度器' });
      b.onclick = () => { this.prot = this.prot ? null : new Protractor(this); b.setAttribute('aria-pressed', String(!!this.prot)); };
      tools.append(b);
    }
    if (toolList.includes('watch')) {
      const b = h('button', { type: 'button', class: 'btn small', 'aria-pressed': 'false', text: 'ストップウォッチ' });
      b.onclick = () => {
        if (this.watch) { this.watch.el.remove(); this.watch = null; } else this.watch = new Stopwatch(this, this.stage.el);
        b.setAttribute('aria-pressed', String(!!this.watch));
      };
      tools.append(b);
    }
    this.bindStagePointer();

    this.transport = h('div', { class: 'transport' });
    this.btnPlay = h('button', { type: 'button', class: 'btn primary' });
    this.btnPlay.onclick = () => this.setPlaying(!this.playing);
    const btnStep = h('button', { type: 'button', class: 'btn', html: ICON.step + 'コマ送り', title: '少しだけ進める' });
    btnStep.onclick = () => { this.setPlaying(false); this.advance(this.timeScale() / 30); };
    const btnReset = h('button', { type: 'button', class: 'btn', html: ICON.reset + 'はじめから' });
    btnReset.onclick = () => this.reset();
    this.transport.append(this.btnPlay, btnStep, btnReset);
    if (tools.children.length) this.transport.append(h('span', { class: 'spacer' }), tools);
    if (def.actions) {
      this.transport.append(h('span', { class: 'spacer' }));
      this.actionBtns = def.actions.map(a => {
        const b = h('button', { type: 'button', class: 'btn' + (a.primary ? ' primary' : ''), text: a.label });
        b.onclick = () => { a.run(this.s, this.p, this); if (a.play) this.setPlaying(true); };
        this.transport.append(b);
        return { a, b };
      });
      this.syncActions();
    }
    const speeds = def.speeds || [0.25, 0.5, 1, 2];
    if (speeds.length > 1) {
      const seg = h('div', { class: 'seg', role: 'group', 'aria-label': '再生の速さ' });
      this.speedBtns = speeds.map(sp => {
        const b = h('button', { type: 'button', 'aria-pressed': String(sp === this.speed), text: `×${sp}` });
        b.onclick = () => { this.speed = sp; for (const x of this.speedBtns) x.setAttribute('aria-pressed', String(x === b)); };
        seg.append(b); return b;
      });
      this.transport.append(seg);
    }
    this.clock = h('span', { class: 'clock' });
    /* ラボでは時計を実験台の左下に重ねて、操作列を 1 行におさめる */
    if (def.layoutClass === 'lab') { this.clock.classList.add('clock-over', 'clock-' + (def.clockPos || 'bl')); this.stage.el.append(this.clock); }
    else this.transport.append(this.clock);

    this.panel = h('aside', { class: 'panel', 'aria-label': '操作盤' });
    this.root.append(this.stageWrap, this.transport, this.panel);

    if (def.dock !== false) {
      this.dockEl = h('div', { class: 'dock' });
      this.root.append(this.dockEl);
    }
    host.append(this.root);
    if (def.mount) def.mount(this);
  }

  /* 選んでいる部品（ラボ）。前の結果は、同じ部品のものだけ重ねる */
  selKey() { const q = this.s && this.s.sel; return q === null || q === undefined ? '' : typeof q === 'object' ? `${q.kind}:${q.id}` : String(q); }
  keepPast() {
    const b = this.buf, I = this._run; if (!b || !b[0] || !I || !(this.s.t < 1e-9)) return;
    const cols = {}; this.series.forEach((q, i) => { cols[q.key] = { a: b[i], label: q.label }; });
    this.past.add({ key: I.key, name: I.name, p: I.p, t: b[0], cols, tr: I.tr, frame: I.frame });
  }
  setupSeries() {
    const def = this.def;
    this.keepPast();
    const list = typeof def.series === 'function' ? def.series(this.p, this.s, this) : (def.series || []);
    this.series = [{ key: 't', label: '時間', sym: 't', unit: this.timeUnit, get: s => s.t }, ...list];
    this.buf = this.series.map(() => []);
    this.sampleDt = def.sampleDt ? (typeof def.sampleDt === 'function' ? def.sampleDt(this.p) : def.sampleDt) : Math.max(this.stepDt(), this.timeScale() / 60);
    this._lastSample = -Infinity;
    this._run = { key: this.selKey(), name: ghName(this.s), p: {}, tr: null };
  }
  recordColumns() {
    if (this.opts.columns) return this.opts.columns;
    if (this.def.columns) return typeof this.def.columns === 'function' ? this.def.columns(this) : this.def.columns;
    const cols = [];
    for (const q of this.def.params || []) {
      if ((q.type || 'range') !== 'range' || q.record === false) continue;
      cols.push({ key: 'p_' + q.key, label: q.label, sym: q.sym, unit: q.unit, get: (s, p) => p[q.key] });
    }
    const rs = this.def.readouts ? this.def.readouts(this.s, this.p, this) : [];
    rs.forEach((r, i) => {
      if (r.text !== undefined || r.record === false) return;
      cols.push({ key: 'r_' + i, label: r.label, sym: r.sym, unit: r.unit, sig: r.sig, get: (s, p, list) => (list[i] ? list[i].v : NaN) });
    });
    return cols;
  }
  buildDock() {
    if (!this.dockEl) return;
    if (this.series.length <= 1 && !this.graphCfg.mode) this.graphCfg.mode = 'table';
    this.dockEl.innerHTML = '';
    if (this.graph) this.graph.destroy();
    this.table = new DataTable(this, h('div'), this.recordColumns());
    this.graph = new Graph(this, this.dockEl, this.graphCfg);
    this.dockEl.append(this.table.el);
    this.graph.refreshOptions();
  }
  reset(first) {
    const def = this.def;
    this.s = def.init(this.p, this) || {};
    this.s.t = 0;
    if (def.layout) def.layout(this.s, this.p, this.stage, this);
    this.setupSeries();
    if (first) { this.buildPanel(); this.buildDock(); }
    if (this.hook && this.hook.onReset) this.hook.onReset();
    else if (this.graph) this.graph.refreshOptions(true);
    if (!first && def.autoPlay === false) this.setPlaying(false);
    this.setPlaying(this.playing);
    this.sample(true);
    this.updateReadouts();
    if (this.watch) this.watch.reset();
  }
  refreshSeries() { this.setupSeries(); if (this.graph) this.graph.refreshOptions(true); this.sample(true); }
  setPlaying(on) {
    this.playing = on;
    this.btnPlay.innerHTML = on ? ICON.pause + '一時停止' : ICON.play + (this.def.playLabel || '再生');
    this._last = performance.now();
  }
  sample(force) {
    const s = this.s;
    if (!force && s.t - this._lastSample < this.sampleDt * 0.999) return;
    this._lastSample = s.t;
    const ser = this.series;
    for (let i = 0; i < ser.length; i++) {
      let v; try { v = ser[i].get(s, this.p, this); } catch (e) { v = NaN; }
      this.buf[i].push(v);
    }
    const I = this._run; if (I) { I.p = Object.assign({}, this.p); if (this.def.pathOf) { I.tr = this.def.pathOf(s, this.p); I.frame = s.frameKey; } }
    if (this.buf[0].length > 3000) {
      for (let i = 0; i < this.buf.length; i++) this.buf[i] = this.buf[i].filter((_, k) => k % 2 === 0);
      this.sampleDt *= 2;
    }
  }
  advance(simTime) {
    const dt = this.stepDt();
    let n = Math.max(1, Math.round(simTime / dt));
    n = Math.min(n, this.def.maxSteps || 6000);
    for (let i = 0; i < n; i++) if (this.step(dt) === 'pause') break;
    if (this.hook && this.hook.afterSteps) this.hook.afterSteps();
  }
  step(dt) {
    const r = this.def.update(this.s, this.p, dt, this);
    this.s.t += dt;
    if (this.watch) this.watch.tick(dt);
    this.sample();
    if (r === 'pause') { this.setPlaying(false); return 'pause'; }
    return r;
  }
  frame(now) {
    if (!this.alive) return;
    let el = (now - this._last) / 1000; this._last = now;
    if (el > 0.1) el = 0.1;
    if (el < 0) el = 0;
    if (this.playing) {
      this._acc += el * this.timeScale() * this.speed;
      const dt = this.stepDt();
      let n = 0; const maxN = this.def.maxSteps || 6000, budget = this.def.frameBudget, t0 = budget ? performance.now() : 0;
      while (this._acc >= dt && n < maxN) {
        n++;
        this._acc -= dt;
        if (this.step(dt) === 'pause') { this._acc = 0; break; }
        /* 計算が重いときは、1 コマに使う時間を区切ってゆっくり再生する（画面が止まらないように） */
        if (budget && performance.now() - t0 > budget) { this._acc = 0; break; }
      }
      if (n >= maxN) this._acc = 0;
      if (n && this.hook && this.hook.afterSteps) this.hook.afterSteps();
    }
    this.draw();
    /* 測定値は、再生中は 0.11 秒ごとに書きかえる（数字がちらつかないように）。時刻の表示も同じときに書きかえて、
       時刻と測定値の組がいつも同じ瞬間の値になるようにする。止めているとき（コマ送りも）は毎コマそろえる */
    if ((!this.playing && this.s.t !== this._readT) || (this.playing && now - this._lastRead > 110)) { this._lastRead = now; this._readT = this.s.t; this.updateReadouts(); this.drawClock(); }
    requestAnimationFrame(this.frame);
  }
  draw() {
    const g = this.stage.begin();
    try { this.def.draw(g, this.s, this.p, this.stage, this); }
    catch (e) { console.error(e); }
    if (this.hook && this.hook.draw) try { this.hook.draw(g); } catch (e) { console.error(e); }
    this.stage.flushBar();
    if (this.ruler) this.ruler.draw(g);
    if (this.prot) this.prot.draw(g);
    if (this.graph) this.graph.draw();
    if (this.watch) this.watch.render();
    if (!this.playing) this.drawClock();
  }
  drawClock() {
    const html = `${symHTML('t')} ＝ ${fmtFix(this.s.t, this.def.clockDigits ?? 2)} <span class="unit">${this.timeUnit}</span>`;
    if (this._clockH !== html) { this.clock.innerHTML = html; this._clockH = html; }
  }
  updateReadouts() {
    if (!this.readEl || !this.def.readouts) return;
    let rs;
    try { rs = this.def.readouts(this.s, this.p, this); } catch (e) { console.error(e); return; }
    if (tcOf(this).vals === 'meas') rs = rs.filter(q => /光電門|位置|時刻/.test(q.label) || q.unit === 'm' || q.unit === 's');
    if (!this._readRows || this._readRows.length !== rs.length || this._readSig !== rs.map(r => r.label).join('|')) {
      this.readEl.innerHTML = '';
      this._readRows = rs.map(r => {
        const dt = h('dt', { html: `${r.label}${r.sym ? ' ' + symHTML(r.sym) : ''}` });
        const dd = h('dd');
        /* 1 行ずつ区切る：長い値の行だけが折り返し、ほかの行の幅は動かない */
        this.readEl.append(h('div', { class: 'rr' }, dt, dd));
        dd._w = 0;
        return dd;
      });
      this._readSig = rs.map(r => r.label).join('|');
    }
    rs.forEach((r, i) => {
      const val = r.text !== undefined ? r.text : (r.digits !== undefined ? fmtFix(r.v, r.digits) : fmt(r.v, r.sig || 3));
      const html = `${val}${r.unit ? `<span class="unit">${r.unit}</span>` : ''}`;
      const dd = this._readRows[i];
      if (dd._h !== html) {
        dd.innerHTML = html; dd._h = html;
        /* 値の幅が増えたときだけ測って、その幅を下限にする（桁や符号が出入りしても、行が 1 段・2 段と行き来しない） */
        const n = val.length + (r.unit ? r.unit.length : 0);
        if (n > (dd._n || 0)) { dd._n = n; dd.style.minWidth = ''; const w = Math.ceil(dd.getBoundingClientRect().width); if (w > dd._w) dd._w = w; dd.style.minWidth = dd._w + 'px'; }
      }
    });
    if (this.def.panelTick) this.def.panelTick(this.s, this.p, this);
  }
  visSig() { return (this.def.params || []).map(q => (q.show ? (q.show(this.p) ? 1 : 0) : 1)).join(''); }
  buildPanel() {
    const def = this.def;
    this.panel.innerHTML = '';
    this._readRows = null;
    const groups = new Map();
    const section = (name, hint) => {
      if (!groups.has(name)) {
        const sec = h('section', {}, h('h2', { html: name + (hint ? ` <span class="hint">${hint}</span>` : '') }));
        groups.set(name, sec);
      }
      return groups.get(name);
    };
    if (def.panelTop) def.panelTop(this.panel, this);
    this.ctls = {};
    for (const q of def.params || []) {
      if (q.show && !q.show(this.p)) continue;
      const g = q.group || '条件';
      const sec = section(g, def.groupHints && def.groupHints[g]);
      const onInput = v => this.setParam(q, v);
      let el;
      const type = q.type || 'range';
      let qq = q;
      if (type === 'range' && q.range) {
        const [mn, mx, st, un, lb] = q.range(this.p);
        qq = Object.assign({}, q, { min: mn, max: mx, step: st }, un !== undefined ? { unit: un } : {}, lb ? { label: lb } : {});
        if (this.p[q.key] < mn || this.p[q.key] > mx) this.p[q.key] = clamp(this.p[q.key], mn, mx);
      }
      if (type === 'range') el = makeSlider(qq, this.p[q.key], onInput);
      else if (type === 'seg') el = makeSeg(q, this.p[q.key], onInput);
      else if (type === 'select') el = makeSelect(q, this.p[q.key], onInput);
      else if (type === 'check') el = makeCheck(q, this.p[q.key], onInput);
      this.ctls[q.key] = el;
      sec.append(el);
    }
    for (const sec of groups.values()) this.panel.append(sec);
    if (def.panelExtra) def.panelExtra(this.panel, this);
    if (def.readouts) {
      this.readEl = h('dl', { class: 'read' });
      const sec = h('section', {}, h('h2', { html: '測定値' + (def.readHint ? ` <span class="hint">${def.readHint}</span>` : '') }), this.readEl);
      const rn = typeof def.readNote === 'function' ? def.readNote(this.p) : def.readNote;   /* 条件によって変わる注記は関数で */
      if (rn) sec.append(h('p', { class: 'note', html: rn }));
      this.panel.append(sec);
    }
    if (def.panelBottom) def.panelBottom(this.panel, this);
    if (this.hook && this.hook.panel) this.hook.panel(this.panel);
    this._vis = this.visSig();
    this.syncActions();
  }
  /* 操作のボタンのうち、いまの条件で使えないもの（show が偽）は隠す */
  syncActions() { if (this.actionBtns) for (const { a, b } of this.actionBtns) b.hidden = !!(a.show && !a.show(this.p)); }
  setParam(q, v) {
    const old = this.p[q.key];
    this.p[q.key] = v;
    const needRebuild = q.rebuild || this.visSig() !== this._vis;
    if (q.reset) this.reset();
    else if (this.def.onParam) this.def.onParam(q.key, this.s, this.p, this, old);
    if (q.resample) this.refreshSeries();
    if (needRebuild) this.buildPanel();
    this.updateReadouts();
  }
  /* プログラムから値を変えるとき（操作盤の表示だけを合わせる） */
  setParamValue(key, v) {
    this.p[key] = v;
    const el = this.ctls && this.ctls[key];
    if (el && el._show) el._show(v);
  }
  local(e) {
    const r = this.stage.canvas.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    return { px, py, x: this.stage.wx(px), y: this.stage.wy(py) };
  }
  bindStagePointer() {
    const cv = this.stage.canvas;
    cv.addEventListener('pointerdown', e => {
      const w = this.local(e);
      if (this.ruler) {
        const hit = this.ruler.hit(w.px, w.py);
        if (hit) { this.drag = { kind: 'ruler', hit, last: w }; cv.setPointerCapture(e.pointerId); e.preventDefault(); return; }
      }
      if (this.prot) {
        const hit = this.prot.hit(w.px, w.py);
        if (hit) { this.drag = { kind: 'prot', hit, last: w }; cv.setPointerCapture(e.pointerId); e.preventDefault(); return; }
      }
      if (this.hook && this.hook.down && this.hook.down(w, e)) { this.drag = { kind: 'hook' }; cv.setPointerCapture(e.pointerId); e.preventDefault(); return; }
      const pt = this.def.pointer;
      if (pt && pt.down) {
        const r = pt.down(this.s, this.p, w, this, e);
        if (this.hook && this.hook.afterDown) this.hook.afterDown(w, e);
        if (r) { this.drag = { kind: 'sim' }; cv.setPointerCapture(e.pointerId); e.preventDefault(); }
      }
    });
    cv.addEventListener('pointermove', e => {
      const w = this.local(e);
      if (this.drag) {
        if (this.drag.kind === 'ruler') {
          const d = this.drag, dx = w.x - d.last.x, dy = w.y - d.last.y;
          if (d.hit === 'a' || d.hit === 'body') { this.ruler.a.x += dx; this.ruler.a.y += dy; }
          if (d.hit === 'b' || d.hit === 'body') { this.ruler.b.x += dx; this.ruler.b.y += dy; }
          d.last = w;
        } else if (this.drag.kind === 'prot') {
          const d = this.drag, P = this.prot, dx = w.x - d.last.x, dy = w.y - d.last.y;
          if (d.hit === 'o') for (const q of [P.o, P.a, P.b]) { q.x += dx; q.y += dy; }
          else { P[d.hit].x += dx; P[d.hit].y += dy; }
          d.last = w;
        } else if (this.drag.kind === 'hook') this.hook.move(w, e);
        else if (this.def.pointer && this.def.pointer.move) { this.def.pointer.move(this.s, this.p, w, this, e); if (this.hook && this.hook.afterMove) this.hook.afterMove(w, e); }
        return;
      }
      let cur = '';
      const hc = this.hook && this.hook.hover ? this.hook.hover(w, e) : null;
      if (hc) cur = hc;
      else if ((this.ruler && this.ruler.hit(w.px, w.py)) || (this.prot && this.prot.hit(w.px, w.py))) cur = 'grab';
      else if (this.def.pointer && this.def.pointer.hover) cur = this.def.pointer.hover(this.s, this.p, w, this) || '';
      cv.style.cursor = cur;
    });
    const end = e => {
      if (!this.drag) return;
      if (this.drag.kind === 'hook') this.hook.up(this.local(e), e);
      else if (this.drag.kind === 'sim' && this.def.pointer && this.def.pointer.up) { this.def.pointer.up(this.s, this.p, this.local(e), this, e); if (this.hook && this.hook.afterUp) this.hook.afterUp(this.local(e), e); }
      this.drag = null;
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('dblclick', e => { if (this.def.pointer && this.def.pointer.dbl) this.def.pointer.dbl(this.s, this.p, this.local(e), this, e); });
  }
  destroy() {
    this.alive = false;
    document.removeEventListener('keydown', this.onKey);
    this.stage.destroy();
    if (this.graph) this.graph.destroy();
    if (this.def.destroy) try { this.def.destroy(this.s, this.p, this); } catch (e) { /* noop */ }
  }
}

/* 共通の便利関数 */
function rk4(state, deriv, dt) {
  const n = state.length;
  const k1 = deriv(state);
  const s2 = new Array(n); for (let i = 0; i < n; i++) s2[i] = state[i] + k1[i] * dt / 2;
  const k2 = deriv(s2);
  const s3 = new Array(n); for (let i = 0; i < n; i++) s3[i] = state[i] + k2[i] * dt / 2;
  const k3 = deriv(s3);
  const s4 = new Array(n); for (let i = 0; i < n; i++) s4[i] = state[i] + k3[i] * dt;
  const k4 = deriv(s4);
  const out = new Array(n);
  for (let i = 0; i < n; i++) out[i] = state[i] + dt / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
  return out;
}
function gaussRand() { let u = 0, v = 0; while (u === 0) u = Math.random(); while (v === 0) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); }
const G_OPTIONS = [
  { label: '地球 9.8 m/s²', value: 9.8 },
  { label: '月 1.62 m/s²', value: 1.62 },
  { label: '火星 3.71 m/s²', value: 3.71 },
  { label: '木星 24.8 m/s²', value: 24.8 },
];
/* 数値と単位を並べた読み値（キャンバス用） */
function canvasValue(g, label, value, x, y, o = {}) {
  D.text(g, `${label} ${value}`, x, y, Object.assign({ size: 12, color: C('ink'), bg: rgba(C('sheet'), 0.88) }, o));
}

