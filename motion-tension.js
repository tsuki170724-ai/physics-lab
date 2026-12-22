/* 運動ラボ（2D・3D 共通）：棒と糸の張力 */
(() => {
const D3 = MODE === 3, DB = D3 ? App.lab3d._dbg : null;
const S = 1/480, G = 9.8, out = [];
function mk(world, env) {
  if (D3) { DB.load({ v: 3, env: Object.assign({ g: G, k: 0, floor: true, walls: false }, env), world }); DB.R.playing = false; const s = DB.R.s; const E = () => DB.E(); return { s, B: s.bodies, step: n => DB.step(n), E, dt: DB.DT, p: DB.R.p }; }
  const s = labWorld(); labFill(s, world); const p = Object.assign({}, LAB_ENV0, LAB_DISP_DEF, { walls: false }, env); s.t = 0;
  return { s, B: s.bodies, step: n => { for (let i = 0; i < n; i++) { labStepSub(s, p, 1/480); s.t += 1/480; } }, E: () => labEnergy(s, p), dt: 1/480, p };
}
const w = b => D3 ? (b.wv ? b.wv[2] : 0) : b.w;
const run = (W, T) => W.step(Math.round(T / W.dt));
const chk = (name, got, want, tol, extra) => { const err = Math.abs(got - want), rel = Math.abs(want) > 1e-6 ? err / Math.abs(want) : err; out.push([rel <= tol ? 'ok ' : 'NG ', name, +(+got).toFixed(5), +(+want).toFixed(5), (100 * rel).toFixed(2) + '%', extra === undefined ? '' : extra]); };
const T = (name, f) => { try { f(); } catch (e) { out.push(['EX ', name, String(e).slice(0, 160)]); } };
const slope = (deg, mu, o) => { const a = deg * Math.PI / 180, x1 = 0.5, y1 = 5.5, L = 9 / Math.cos(a) > 5 / Math.sin(a) ? 5 / Math.sin(a) : 9 / Math.cos(a); const x2 = x1 + L * Math.cos(a), y2 = y1 - L * Math.sin(a); const r = o.r || 0.2; const bx = x1 + 0.6 * Math.cos(a) + r * Math.sin(a), by = y1 - 0.6 * Math.sin(a) + r * Math.cos(a);
  return mk({ segs: [{ x1, y1, x2, y2, mu, muk: mu }], bodies: [Object.assign({ x: bx, y: by, m: 1, r, e: 0, mu, muk: mu, qt: D3 && o.shape === 'box' ? [0, 0, Math.sin(-a / 2), Math.cos(-a / 2)] : undefined, ang0: o.shape === 'box' ? -a : 0 }, o)] }); };
const spd = b => Math.hypot(b.vx, b.vy, b.vz || 0);


for (const type of ['rod','string']) {
T('hang', () => { const W = mk({ anchors: [{ id: 'a', x: 5, y: 5 }], bodies: [{ id: 'b', x: 5, y: 3, m: 2, r: 0.1 }], links: [{ type, a: 'a', b: 'b' }] }); run(W, 0.5); chk('静止 T=mg ' + type, W.s.links[0].T, 19.6, 0.005); });
T('bot', () => { const W = mk({ anchors: [{ id: 'a', x: 5, y: 5 }], bodies: [{ id: 'b', x: 7, y: 5, m: 1, r: 0.1 }], links: [{ type, a: 'a', b: 'b' }] }); let m = 0; for (let i = 0; i < 480; i++) { W.step(1); m = Math.max(m, W.s.links[0].T); } chk('90°ふり子 最下点 T=3mg ' + type, m, 29.4, 0.01); });
T('spin', () => { const W = mk({ bodies: [{ id: 'b', x: 4, y: 3, vy: 3, m: 1, r: 0.1 }, { id: 'c', x: 5, y: 3, vy: -3, m: 1, r: 0.1 }], links: [{ type, a: 'b', b: 'c' }] }, { g: 0, floor: false }); run(W, 1); chk('回る2球 T=mv²/r ' + type, W.s.links[0].T, 18, 0.005); });
}
T('atw', () => { const W = mk({ pulleys: [{ id: 'p', x: 5, y: 5.2, r: 0.25 }], bodies: [{ id: 'a', x: 4.75, y: 2.5, m: 3, r: 0.15 }, { id: 'b', x: 5.25, y: 2.5, m: 1, r: 0.15 }], links: [{ type: 'string', a: 'a', b: 'b', via: ['p'] }] }); run(W, 0.4); chk('アトウッド T', W.s.links[0].T, 14.7, 0.005); });
return out; })()