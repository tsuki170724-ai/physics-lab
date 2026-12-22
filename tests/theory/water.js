/* 運動ラボの水（2D・3D 共通）：浮力・静水の深さ・トリチェリの定理 */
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

T('w', () => { const V = 4/3*Math.PI*.008;
 for (const rr of [0.3, 0.7]) { const W = mk({ tanks: [{ x: 3, y: 0.5, w: 2, h: 1.6, d: 1, lvl: 1.2, rho: 1000, cd: 1, fl: true }], bodies: [{ x: 4, y: 1.8, m: 1000 * rr * V, r: 0.2, e: 0.1, mu: 0.2 }] }); const e = W.E().tot; run(W, 6); let a = 0; for (let i = 0; i < 480; i++) { W.step(1); a += W.B[0].y / 480; } const b = W.B[0], tk = W.s.tanks[0];
  out.push(['-- ', '密度比 ' + rr, 'y=' + a.toFixed(3), 'x=' + b.x.toFixed(3), 'vy=' + b.vy.toFixed(3), '水面', JSON.stringify([tk.lvl, tk._flLvl, D3 ? null : labDepth(tk)]), 'E', e.toFixed(2), W.E().tot.toFixed(2)]); }
 for (const hole of [50, 150]) { const W = mk({ tanks: [{ x: 3, y: 1, w: 2, h: 1.6, d: 1, lvl: 1.2, rho: 1000, cd: 1, hole, fl: true }] }); run(W, 0.02); const L = [], A = D3 ? 2 : 0.6; for (let k = 0; k < 5; k++) { const tk = W.s.tanks[0]; const T = W.s.t, th = Math.max(0, Math.sqrt(1.1) - hole * 1e-4 * Math.sqrt(19.6) * T / (2 * A)) ** 2 + 0.1; L.push([+T.toFixed(1), +(D3 ? tk._flLvl - 1 : labDepth(tk)).toFixed(3), +th.toFixed(3), +(tk._vout || 0).toFixed(2)]); run(W, 1.5); } out.push(['-- ', '穴' + hole + ' 時刻/深さ/理論/流速', JSON.stringify(L), W.s.drops.length]); }
 if (!D3) for (const lvl of [0.4, 1, 2]) for (const q of ['coarse', 'normal', 'fine']) { const W = mk({ tanks: [{ x: 3, y: 0, w: 2, h: 2.4, lvl }] }, { liqres: q }); run(W, 4); let a = 0; for (let i = 0; i < 100; i++) { W.step(1); a += labDepth(W.s.tanks[0]) / 100; } out.push(['-- ', '静水 ' + lvl + ' ' + q, a.toFixed(3)]); }
});
return out; })()