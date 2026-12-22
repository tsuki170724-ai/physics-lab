/* ===== 流体として計算する水槽の管理（時間は物理の計算と流体の計算で歩調をそろえる） ===== */
const FLRES = { 1: 1800, 2: 4500, 3: 11000 };   /* 水が入っているセルの数のめやす（粒子はその 8 倍） */
const flm = { w: null, busy: false, ready: false, key: '', bkey: '', seq: 0, tf: 0, dtReq: 0, core: null, surf: new Map(), info: new Map(), meshes: new Map(), err: '', ms: 0, newSurf: false };
R.flm = flm;
const flTanks = s => s.tanks.filter(t => t.fl);
/* 蛇口の口が、流体として計算する水槽の真上（壁から少し内側）にあるか */
function flFeeds(t, f) { return !!t.fl && !!f.fl && f.x > t.x + 0.05 && f.x < t.x + t.w - 0.05 && Math.abs((f.z || 0) - t.z) < t.d / 2 - 0.05 && f.y > t.y + 0.05 && f.y < t.y + t.h + 4; }
function flFeedTank(s, f) { for (const t of s.tanks) if (flFeeds(t, f)) return t; return null; }
/* 囲まれていない場所の流体（真下に流体の水槽がない、流体の蛇口のまわり）で、水が入ったら水滴にもどす範囲：水槽・コース・曲面など */
function flZones(s) {
  if (flm.zKey === R.ver && flm.zones) return flm.zones;
  const Z = [];
  for (const t of s.tanks) Z.push(t.x - 0.03, t.y - 0.03, t.z - t.d / 2 - 0.03, t.x + t.w + 0.03, t.y + t.h + 0.03, t.z + t.d / 2 + 0.03);
  flm.zKey = R.ver; flm.zones = Z.map(v => +v.toFixed(3)); flm.zmasks = new Map(); return flm.zones;
}
/* コース・曲面・レールなどの表面の近くのセル（流体の格子の番号）。水がここに来たら、ふつうの水滴にもどす（水滴はコースの上を流れる）。
   表面の三角形を、格子の半分の間隔で点にして、その点のあるセルと、となりのセルに印をつける */
function flZoneMask(s, c) {
  const key = [c.x0, c.y0, c.z0, c.W, c.H, c.D, c.h].join();
  flZones(s); if (flm.zmasks.has(key)) return flm.zmasks.get(key);
  const nx = Math.round(c.W / c.h), ny = Math.round(c.H / c.h), nz = Math.round(c.D / c.h), M = new Uint8Array(nx * ny * nz), iH = 1 / c.h;
  const mark = (x, y, z) => { const i = Math.floor((x - c.x0) * iH), j = Math.floor((y - c.y0) * iH), k = Math.floor((z - c.z0) * iH);
    for (let kk = k - 1; kk <= k + 1; kk++) for (let jj = j - 1; jj <= j + 1; jj++) for (let ii = i - 1; ii <= i + 1; ii++) if (ii >= 0 && ii < nx && jj >= 0 && jj < ny && kk >= 0 && kk < nz) M[ii + nx * (jj + ny * kk)] = 1; };
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), P = new THREE.Vector3(), bb = new THREE.Box3(), dom = new THREE.Box3(new THREE.Vector3(c.x0 - c.h, c.y0 - c.h, c.z0 - c.h), new THREE.Vector3(c.x0 + c.W + c.h, c.y0 + c.H + c.h, c.z0 + c.D + c.h));
  let any = false;
  for (const [kind, list] of [['seg', s.segs], ['curve', s.curves], ['fsurf', s.fsurfs || []], ['rail', s.rails], ['gate', s.gates || []]]) for (const it of list) {
    const v = views.get(vkey(kind, it.id)); if (!v || !v.obj) continue;
    v.obj.updateMatrixWorld(true);
    v.obj.traverse(o => {
      if (!o.isMesh || !o.visible || !o.geometry || !o.geometry.attributes.position || o.isInstancedMesh) return;
      const g = o.geometry, pos = g.attributes.position, idx = g.index, n = idx ? idx.count : pos.count;
      if (!g.boundingBox) g.computeBoundingBox(); bb.copy(g.boundingBox).applyMatrix4(o.matrixWorld); if (!bb.intersectsBox(dom)) return;
      for (let t3 = 0; t3 + 2 < n; t3 += 3) {
        const ia = idx ? idx.getX(t3) : t3, ib = idx ? idx.getX(t3 + 1) : t3 + 1, ic = idx ? idx.getX(t3 + 2) : t3 + 2;
        A.fromBufferAttribute(pos, ia).applyMatrix4(o.matrixWorld); B.fromBufferAttribute(pos, ib).applyMatrix4(o.matrixWorld); C.fromBufferAttribute(pos, ic).applyMatrix4(o.matrixWorld);
        const L = Math.max(A.distanceTo(B), B.distanceTo(C), C.distanceTo(A)), m = Math.min(200, Math.max(1, Math.ceil(L / (0.5 * c.h))));
        for (let a = 0; a <= m; a++) for (let b2 = 0; b2 <= m - a; b2++) { const u = a / m, w2 = b2 / m; P.set(A.x + (B.x - A.x) * u + (C.x - A.x) * w2, A.y + (B.y - A.y) * u + (C.y - A.y) * w2, A.z + (B.z - A.z) * u + (C.z - A.z) * w2); if (dom.containsPoint(P)) { mark(P.x, P.y, P.z); any = true; } }
      }
    });
  }
  const out = any ? M : null; flm.zmasks.set(key, out); return out;
}
const FLFREE_H = { 1: 0.06, 2: 0.045, 3: 0.035 };
function flCfg(s, p) {
  const out = flCfgTanks(s, p);
  for (const f of s.faucets) {
    if (!f.fl || flFeedTank(s, f)) continue;
    const h = FLFREE_H[p.flres || 2] || 0.045, n = 2 * Math.round(0.8 / h), W = n * h;
    const y0 = p.floor ? 0 : f.y - 3; if (f.y - y0 < 0.15) continue;
    const c = { id: 'fl:' + f.id, free: true, fid: f.id, x0: +(f.x - W / 2).toFixed(4), y0, z0: +((f.z || 0) - W / 2).toFixed(4), W, H: Math.ceil((f.y - y0 + 0.1 + Math.min(1.2, flSpout(f, h).v / 30)) / h) * h, D: W, h, rho: 1000, g: p.g, lvl: 0, kdc: 0.05, open: true, floor: !!p.floor, zones: flZones(s), zv: R.ver };
    c.zmask = flZoneMask(s, c);
    out.push(c);
  }
  return out;
}
function flCfgTanks(s, p) {
  const tg = FLRES[p.flres || 2] || 4500;
  return flTanks(s).map(t => {
    const lvl = Math.min(t.lvl0, t.h);
    /* 蛇口から水が入りそうな水槽は、いっぱいになったときの水の量で細かさを決める（粒子が増えすぎないように） */
    const fed = s.faucets.some(f => f.x > t.x - 1 && f.x < t.x + t.w + 1 && Math.abs((f.z || 0) - t.z) < t.d / 2 + 1);
    const Vw = t.w * t.d * Math.max(fed ? t.h : lvl, 0.1);
    let hc = clamp(Math.cbrt(Vw / tg), 0.02, 0.3);
    hc = Math.min(hc, t.w / 8, t.d / 4, t.h / 6);
    /* 格子が水槽の横幅にちょうど収まるように間隔を選ぶ（奥行きは、はみ出さない範囲で中央にそろえる）。
       格子が水槽の中央について左右対称でないと、真ん中に落とした物体が計算の都合で横にずれる */
    let best = null;
    for (let n = Math.max(4, Math.floor(t.w / hc * 0.85)); n <= Math.ceil(t.w / hc * 1.15) + 1; n++) {
      const h = t.w / n, m = Math.max(2, Math.floor(t.d / h + 1e-6)), sc = (t.d - m * h) / h + 0.5 * Math.abs(h / hc - 1);
      if (!best || sc < best.sc) best = { sc, h, m };
    }
    /* 真上に蛇口がある水槽は、計算する範囲を蛇口の口まで上にのばす（蛇口から出た水を、はじめから流体として計算する） */
    const top = Math.max(t.h + Math.max(0.3, 0.3 * t.h), ...s.faucets.filter(f => flFeeds(t, f)).map(f => f.y - t.y + 0.1 + Math.min(1.2, flSpout(f, hc).v / 30)));
    const D = best.m * best.h, Hd = Math.ceil(top / best.h) * best.h, h = best.h;
    /* 計算する範囲は、水槽の外にも M 目ずつ広げる（水槽の壁は動かない固体として置く）。ふちを越えた水は、壁の外側を流れ落ちる */
    /* 水があふれそうな水槽（蛇口から水が入る・はじめから水がふち近くまである）だけ、計算する範囲を水槽の外にも M 目ずつ広げる（水槽の壁は動かない固体として置く）。
       ふちを越えた水は、壁の外側を流れ落ちる。あふれない水槽は、計算を軽くするため水槽の中だけを計算する */
    /* 水槽の外まで計算する範囲を広げる「あふれる水の計算」は、いまは使わない（FL_OVERFLOW）。格子が粗く、壁を越える薄い水がうまく計算できず、
       かえって不自然になるため。あふれる水は、これまでどおり、ふちを越えたところで水滴にする */
    if (!FL_OVERFLOW || !(fed || lvl > 0.8 * t.h)) return { id: t.id, x0: t.x, y0: t.y, z0: t.z - D / 2, W: t.w, H: Hd, D, h, rho: t.rho, g: p.g, lvl, kdc: 0.05, rim: t.y + t.h, hole: t.hole > 0 ? { x: t.x + t.w, y: t.y + 0.1, z: t.z, a: t.hole * 1e-4 } : undefined };
    /* 外にのばす幅：ふちを越えた水が、水槽の底の高さまで落ちるあいだに横へ飛ぶ距離（落ち口の速さ √(g·hc)／0.715、hc＝(q²/g)^(1/3)、q＝流量÷ふちの長さ）＋余裕 */
    const Qf = s.faucets.filter(f => f.x > t.x && f.x < t.x + t.w && Math.abs((f.z || 0) - t.z) < t.d / 2 && f.y > t.y).reduce((a, f) => a + Math.max(0, f.rate || 0) * 1e-3, 0), qf = Qf / (2 * (t.w + D)), gg = p.g || 9.8;
    const hcw = Math.max(0.013, Math.cbrt(qf * qf / gg)), thr = Math.sqrt(gg * hcw) / 0.715 * Math.sqrt(2 * t.h / gg);   /* 蛇口がなくても、ふちの上 2 cm ほど（hc≈1.3 cm）の越流は外の範囲に収める */
    const M = Math.max(3, Math.ceil(Math.min(0.4, thr + 2.5 * h) / h)), x0 = t.x - M * h, z0 = t.z - D / 2 - M * h;
    return { id: t.id, x0, y0: t.y, z0, W: t.w + 2 * M * h, H: Hd, D: D + 2 * M * h, h, rho: t.rho, g: p.g, lvl, kdc: 0.05, rim: t.y + t.h,
      wl: { x0: t.x, x1: t.x + t.w, z0: t.z - D / 2, z1: t.z + D / 2, top: t.y + t.h, raised: t.y > 0.02 } };
  });
}
/* 蛇口の水：水槽のふちより下に入った水滴は、流体の水の粒になる（体積はそのまま） */
function flDropIn(t, d) { (t._flQ || (t._flQ = [])).push(d.x, d.y, d.z, d.vx, d.vy, d.vz, d.dv); }
let flRs = 1, flLat = null, flDsk = null;
/* 平面の格子点を中心からの距離の順に並べたもの（水の柱の断面に使う） */
function flDisc(n) {
  if (!flDsk || flDsk.length / 2 < n) {
    let m = 2; while ((2 * m + 1) ** 2 * 0.6 < n) m++;
    const P = []; for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) P.push([i + (n > 1 ? 0.5 : 0), j + (n > 1 ? 0.5 : 0)]);
    P.sort((p, q) => (p[0] * p[0] + p[1] * p[1]) - (q[0] * q[0] + q[1] * q[1]));
    flDsk = new Float32Array(P.flat());
  }
  return flDsk;
}
/* 格子点（整数の組）を中心からの距離の順に並べたもの。最初の n 個を使う */
function flLattice(n) {
  if (!flLat || flLat.length / 3 < n) {
    let m = 2; while ((2 * m + 1) ** 3 * 0.5 < n) m++;
    const P = []; for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) for (let k = -m; k <= m; k++) P.push([i + 0.5, j + 0.5, k + 0.5]);
    P.sort((p, q) => (p[0] * p[0] + p[1] * p[1] + p[2] * p[2]) - (q[0] * q[0] + q[1] * q[1] + q[2] * q[2]));
    flLat = new Float32Array(P.flat());
  }
  return flLat;
}
const flRnd = () => (flRs = (flRs * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
/* 蛇口の口から出る水：次の区間 dt に出る体積の水を、口の下に水の柱として置く。
   水の柱の太さは蛇口の口（半径 4.5 cm）まで。流量が少ないときは、口いっぱいには出ず、秒速 1 m で出る細さになる。
   ただし格子より細い柱は計算できないので、半径は格子の 0.75 目以上。出る速さ＝流量÷柱の断面積 */
/* 蛇口の口から出る水の太さと速さ */
function flSpout(f, h) { const Q = Math.max(0, f.rate || 0) * 1e-3, r = Math.max(0.75 * h, Math.min(0.045, Math.sqrt(Q / Math.PI))); return { Q, r, v: Q / (Math.PI * r * r) }; }
function flFaucetInject(s, t, c, dt, a) {
  const Vp = c.h * c.h * c.h / 8, sp = c.h / 2;
  for (const f of s.faucets) {
    if (!f.on || !(f.rate > 0) || !(c.free ? f.id === c.fid : flFeeds(t, f))) continue;
    const { Q, v } = flSpout(f, c.h);
    f._flFr = (f._flFr || 0) + Q * dt / Vp;
    const n = Math.floor(f._flFr); if (!n) continue; f._flFr -= n;
    /* 流れの向きにも横にも、粒子の間隔が h/2 ほどになるように並べる（区間ごとに玉のかたまりにならないように） */
    const L = v * dt, nl = Math.max(1, Math.min(n, Math.round(L / sp))), per = Math.ceil(n / nl), D2 = flDisc(per + 4);
    const y0 = Math.min(f.y - 0.01, c.y0 + c.H - 0.02);
    /* 計算する範囲は、口の上に水の柱 1 区間ぶんの余裕をとってある */
    for (let k = 0; k < n; k++) {
      const m = k % per, ly = (k / per) | 0;
      /* この区間に出る水は、区間の終わりに口から下へ L の範囲にあるように、はじめは口の中（上）に置く。位置は少しずつずらして、帯のすじを出さない */
      a.push(f.x + D2[2 * m] * sp, Math.min(y0 + L - (ly + 0.5 + 0.5 * (flRnd() - 0.5)) / nl * L, c.y0 + c.H - 0.3 * c.h), (f.z || 0) + D2[2 * m + 1] * sp, 0, -v, 0);
    }
  }
}
function flInject(s, cfg, dt) {
  const out = [];
  for (const c of cfg) {
    if (c.free) { const a = []; flFaucetInject(s, null, c, dt, a); if (a.length) out.push({ id: c.id, a: new Float32Array(a) }); continue; }
    const t = s.tanks.find(q => q.id === c.id); if (!t) continue;
    const Q = t._flQ || [], Vp = c.h * c.h * c.h / 8, a = [];
    flFaucetInject(s, t, c, dt, a);
    for (let i = 0; i < Q.length; i += 7) {
      t._flFr = (t._flFr || 0) + Q[i + 6] / Vp;
      const n = Math.floor(t._flFr); t._flFr -= n;
      /* 水滴 1 個ぶんの水は、蛇口から出た水の柱のひと区切り（長さ＝速さ×水滴の間隔）。
         その柱を、粒子の間隔（h/2）のならびで埋める（玉のかたまりにすると、水が球の列になって落ちる） */
      if (!n) continue;
      const vx = Q[i + 3], vy = Q[i + 4], vz = Q[i + 5], sv = Math.hypot(vx, vy, vz) || 1;
      const ax = vx / sv, ay = vy / sv, az = vz / sv;
      let e1x = -ay, e1y = ax, e1z = 0; if (Math.abs(az) > 0.9) { e1x = 0; e1y = -az; e1z = ay; }
      const l1 = Math.hypot(e1x, e1y, e1z); e1x /= l1; e1y /= l1; e1z /= l1;
      const e2x = ay * e1z - az * e1y, e2y = az * e1x - ax * e1z, e2z = ax * e1y - ay * e1x;
      const sp = c.h / 2, Lc = Math.max(sp, sv * LAB_DROP_DT), layers = Math.max(1, Math.round(Lc / sp)), D2 = flDisc(Math.ceil(n / layers)), j0 = flRnd() * sp;
      for (let k = 0; k < n; k++) {
        const ly = k % layers, m = (k / layers) | 0, s1 = D2[2 * m] * sp, s2 = D2[2 * m + 1] * sp, al = (ly + 0.5) / layers * Lc;
        a.push(Q[i] + ax * al + e1x * s1 + e2x * s2, Q[i + 1] + ay * al + e1y * s1 + e2y * s2 + 0 * j0, Q[i + 2] + az * al + e1z * s1 + e2z * s2, vx, vy, vz);
      }
    }
    t._flQ = null;
    if (a.length) out.push({ id: c.id, a: new Float32Array(a) });
  }
  return out;
}
/* 囲まれていない場所の流体から出た水：その場所・その速さのまま、ふつうの水滴にする（まとめて数を減らす） */
function flFreeSpill(s, id, a) {
  const n = a.length / 6; if (!n) return;
  const h = R.flm.cfgH && R.flm.cfgH[id] || 0.05, Vp = h * h * h / 8, k = Math.max(1, Math.ceil(n / 12));
  for (let i = 0; i < n; i += k) {
    const q = 6 * i, m = Math.min(k, n - i);
    /* まとめた粒のうち 1 つの位置・速さを使う（ちがう場所の粒を平均すると、何もない真ん中に水滴ができてしまう） */
    /* 床をつたって計算の範囲の外へ流れ出た水は、水滴にしない（床の上を転がる水滴の筒に見えてしまうため） */
    if (R.p.floor && a[q + 1] < 0.12) continue;
    if (s.drops.length < 1500) s.drops.push({ x: a[q], y: a[q + 1], z: a[q + 2], vx: a[q + 3], vy: a[q + 4], vz: a[q + 5], dv: m * Vp });
  }
}
/* あふれた水：水槽の外側へ出して、ふつうの水滴として落とす */
function flSpill(s, t, a) {
  const n = a.length / 6; if (!n) return;
  const h = R.flm.cfgH && R.flm.cfgH[t.id] || 0.05, Vp = h * h * h / 8, k = Math.max(1, Math.ceil(n / 40));
  for (let i = 0; i < n; i += k) {
    const q = 6 * i, m = Math.min(k, n - i);
    let x = a[q], y = a[q + 1], z = a[q + 2], vx = a[q + 3], vy = a[q + 4], vz = a[q + 5];
    /* 側面の穴から出た水 */
    if (t.hole > 0 && x > t.x + t.w + 0.02 && y < t.y + 0.2) { if (s.drops.length < 1500) s.drops.push({ x, y, z, vx, vy, vz, dv: m * Vp, st: 1 }); continue; }
    const dl = x - t.x, dr = t.x + t.w - x, db = z - (t.z - t.d / 2), df = t.z + t.d / 2 - z, mn = Math.min(dl, dr, db, df);
    if (mn === dl) { x = t.x - 0.06; vx = Math.min(vx, -0.3); } else if (mn === dr) { x = t.x + t.w + 0.06; vx = Math.max(vx, 0.3); }
    else if (mn === db) { z = t.z - t.d / 2 - 0.06; vz = Math.min(vz, -0.3); } else { z = t.z + t.d / 2 + 0.06; vz = Math.max(vz, 0.3); }
    if (s.drops.length < 1500) s.drops.push({ x, y: Math.max(y, t.y + t.h + 0.01), z, vx, vy, vz, dv: m * Vp });
  }
}
/* 物体の今の位置・向きで、水から受ける力を求める（水槽ごとの水面の高さと流れの圧力から） */
function flBodyForce(s, b) {
  const shape = b.shape === 'box' ? 'box' : b.shape === 'cyl' ? 'cyl' : 'ball';
  const d = { shape, x: b.x, y: b.y, z: b.z, q: b.qt || [0, 0, 0, 1], hx: labHX(b), hy: labHY(b), hz: labHZ(b), r: b.r, hl: shape === 'cyl' ? labCylH(b) : 0 };
  const key = [shape, d.hx, d.hy, d.hz, d.r, d.hl].join();
  if (!b._flS || b._flS.key !== key) b._flS = { key, S: flSamples(d) };
  let out = null;
  for (const fd of s._flFD) { const f = flForce(fd, d, b._flS.S); if (!f) continue; if (!out) out = { F: [0, 0, 0], T: [0, 0, 0], Fd: [0, 0, 0], Td: [0, 0, 0] }; for (let k = 0; k < 3; k++) { out.F[k] += f.F[k]; out.T[k] += f.T[k]; out.Fd[k] += f.Fd[k]; out.Td[k] += f.Td[k]; } out.Vw = (out.Vw || 0) + f.Vw; out.rho = fd.rho; }
  /* 流れによる圧力は、水の計算が「区間のはじめの物体の速さ」で求めたもの。そのあと物体が床にぶつかるなどして遅くなったり、
     向きが変わったりしたときは、その分だけ弱める（止まった物体が、さっきまでの速さで押しのけた水の圧力ではね返されないように） */
  const vf = b._flVf;
  if (out && vf) {
    const v2 = vf[0] * vf[0] + vf[1] * vf[1] + vf[2] * vf[2];
    if (v2 > 0.04) {
      const sdot = clamp((b.vx * vf[0] + b.vy * vf[1] + b.vz * vf[2]) / v2, 0, 1), w = v2 / (v2 + 0.25), cut = w * (1 - sdot);
      for (let k = 0; k < 3; k++) { out.F[k] -= cut * out.Fd[k]; out.T[k] -= cut * out.Td[k]; }
    }
  }
  /* こわれた値（NaN・無限大）の力は使わない（物体の位置がこわれて、描けなくなるのを防ぐ） */
  if (out && ![...out.F, ...out.T].every(Number.isFinite)) return null;
  return out;
}
const FL_OVERFLOW = false;
function flBodies(s, cfg) {
  const out = [];
  for (const b of s.bodies) b._flOn = false;
  for (const b of s.bodies) {
    if (b.soft || b.softR || b.att || b.isCart) continue;
    const shape = b.shape === 'box' ? 'box' : b.shape === 'cyl' ? 'cyl' : 'ball', R0 = labHM ? labHM(b) : b.r;
    if (!cfg.some(c => b.x + R0 > c.x0 && b.x - R0 < c.x0 + c.W && b.z + R0 > c.z0 && b.z - R0 < c.z0 + c.D && b.y - R0 < c.y0 + c.H && b.y + R0 > c.y0)) continue;
    if (![b.x, b.y, b.z, b.vx, b.vy, b.vz].every(Number.isFinite)) continue;   /* こわれた値の物体は水に入れない */
    b._flOn = true; b._flVf = [b.vx, b.vy, b.vz];
    const mv = !b.fixed, w = labRot(b) && b.wv ? b.wv : [0, 0, 0];
    out.push({ id: b.id, shape, x: b.x, y: b.y, z: b.z, q: (b.qt || [0, 0, 0, 1]).slice(), hx: labHX(b), hy: labHY(b), hz: labHZ(b), r: b.r, hl: shape === 'cyl' ? labCylH(b) : 0,
      vx: mv ? b.vx : 0, vy: mv ? b.vy : 0, vz: mv ? b.vz : 0, wx: w[0], wy: w[1], wz: w[2] });
  }
  return out;
}
function flApply(m) {
  if (m.seq !== flm.seq) return;   /* 古い計算の結果は捨てる */
  flm.busy = false;
  if (m.error) { console.error(m.error); flm.err = m.error; return; }
  flm.err = ''; flm.ms = m.ms || 0;
  if (m.dt > 0) flm.tf += m.dt;
  const F = new Map();
  for (const f of m.forces) { const g = F.get(f.id); if (g) for (let k = 0; k < 3; k++) { g.F[k] += f.F[k]; g.T[k] += f.T[k]; } else F.set(f.id, { F: f.F.slice(), T: f.T.slice() }); }
  R.s._flF = F; R.s._flFD = m.fields || [];
  for (const e of m.en) { flm.info.set(e.id, e); const t = R.s.tanks.find(q => q.id === e.id); if (t) { t._flLvl = e.lvl; t._vout = e.vh || 0; t._qout = e.qh || 0; } }
  for (const sf of m.surf) flm.surf.set(sf.id, sf);
  for (const sp of m.spills || []) { if (String(sp.id).startsWith('fl:')) { flFreeSpill(R.s, sp.id, sp.a); continue; } const t = R.s.tanks.find(q => q.id === sp.id); if (t) { if (R.flm.cfgW && R.flm.cfgW[sp.id]) flFreeSpill(R.s, sp.id, sp.a); else flSpill(R.s, t, sp.a); } }
  flm.ready = true; flm.newSurf = true;
}
function flPost(msg) {
  if (R._flSync && flm.w && msg.type !== 'init') { try { flm.w.terminate(); } catch (e) { } flm.w = null; flm.key = ''; flm.busy = false; return; }   /* 確かめるための同期計算に切りかえたときは、作りなおす */
  if (R._flSync || typeof Worker === 'undefined' || flm.noW) { if (!flm.core) flm.core = flWorkerCore(d => flApply(d)); flm.core(msg); return; }
  if (!flm.w) {
    /* 計算を別の処理（Worker）で動かす。公開ページでは同じ場所のファイル、手元のファイルでは blob: URL から。どちらも使えなければ、この中で計算する */
    const cands = [], why = flm.why || (flm.why = []);
    const src = () => flCreate.toString() + '\n' + flWorkerCore.toString() + '\nconst core = flWorkerCore((d, tr) => postMessage(d, tr));\nonmessage = e => core(e.data);\n';
    if (location.protocol !== 'file:') {
      cands.push(['file', () => new Worker('fluid-worker.js')]);
      cands.push(['file-abs', () => new Worker(new URL('fluid-worker.js', document.baseURI).href)]);
    }
    cands.push(['blob', () => new Worker(URL.createObjectURL(new Blob([src()], { type: 'text/javascript' })))]);
    cands.push(['data', () => new Worker('data:text/javascript;charset=utf-8,' + encodeURIComponent(src()))]);
    const start = () => {
      while (flm.wi < cands.length) {
        const [nm, mk] = cands[flm.wi++];
        try { const w = mk(); w.onmessage = e => { flm.wok = true; flm.wname = nm; flApply(e.data); }; w.onerror = e => { e.preventDefault && e.preventDefault(); if (flm.w !== w) return; why.push(nm + ': ' + ((e && e.message) || 'load error')); try { w.terminate(); } catch (er) { } flm.w = null; if (flm.wok || flm.wi >= cands.length) flm.noW = true; flm.busy = false; flm.key = ''; }; return w; }
        catch (e) { why.push(nm + ': ' + ((e && e.message) || e)); }
      }
      return null;
    };
    flm.wi = flm.wi || 0;
    flm.w = start();
    if (!flm.w) { flm.noW = true; console.info('物理実験帳：流体の計算を別の処理（Worker）で動かせないため、この画面の中で計算します。理由：' + why.join(' / ')); if (!flm.core) flm.core = flWorkerCore(d => flApply(d)); flm.core(msg); return; }
    _offs.push(() => { try { flm.w && flm.w.terminate(); } catch (e) { } });
  }
  flm.w.postMessage(msg);
}
/* 毎フレーム（と、確かめるときの 1 ステップごと）：設定が変わったら水を作りなおし、再生中なら次の時間ぶんを頼む */
function flTick(playing) {
  const s = R.s, p = R.p, cfg = flCfg(s, p);
  if (!cfg.length) { if (flm.key) { flm.key = ''; flm.ready = false; s._flF = null; flm.surf.clear(); s._flFD = null; flm.seq++; flm.busy = false; } return; }
  const key = JSON.stringify(cfg, (k, v) => (k === 'zmask' ? undefined : v));
  const atStart = !(s.t > 1e-9);
  let bkey = flm.bkey;
  if (atStart && !playing && !R.drag) bkey = JSON.stringify(flBodies(s, cfg).map(b => [b.id, b.shape, +b.x.toFixed(3), +b.y.toFixed(3), +b.z.toFixed(3), b.q.map(x => +x.toFixed(3)), +b.r.toFixed(3), +b.hx.toFixed(3), +b.hy.toFixed(3), +b.hz.toFixed(3)]));
  const back = (s.t || 0) < (flm.lastT || 0) - 1e-9; flm.lastT = s.t || 0;
  if (key !== flm.key || bkey !== flm.bkey || back || (atStart && flm.tf > 1e-9 && !playing)) {
    flm.key = key; flm.bkey = bkey; flm.cfgH = {}; flm.cfgW = {}; for (const c of cfg) { flm.cfgH[c.id] = c.h; flm.cfgW[c.id] = !!c.wl; } flm.ids = cfg.map(c => c.id); flm.info.clear(); flm.fset = new Set(cfg.filter(c => c.free).map(c => c.fid).concat(s.faucets.filter(f => flFeedTank(s, f)).map(f => f.id))); flm.seq++; flm.tf = s.t || 0; flm.busy = true; flm.ready = false; s._flF = new Map(); s._flFD = null; flm.dtReq = 0; for (const t of s.tanks) { t._flQ = null; t._flFr = 0; } for (const b of s.bodies) { b._flA = b._flAcc = null; }
    flPost({ type: 'init', seq: flm.seq, tanks: cfg, bodies: flBodies(s, cfg) });
    return;
  }
  if (playing && flm.ready && !flm.busy && (s.t || 0) >= flm.tf - 1e-9) {
    /* 物体にはたらいた力（ふれあいの力を除く）の、ひとつ前の区間の平均（「付加質量」の扱いに使う） */
    for (const b of s.bodies) {
      if (!b._flOn || b.fixed || !b._flAcc || !(b._flAcc[6] > 0)) { b._flA = null; b._flAcc = null; continue; }
      const A = b._flAcc, d = A[6]; b._flA = [A[0] / d, A[1] / d, A[2] / d, A[3] / d, A[4] / d, A[5] / d]; b._flAcc = null;
    }
    flm.dtReq = clamp((R.speed || 1) / 60, 1 / 240, 1 / 30);
    flm.seq++; flm.busy = true;
    flPost({ type: 'step', seq: flm.seq, dt: flm.dtReq, bodies: flBodies(s, cfg), inj: flInject(s, cfg, flm.dtReq) });
  }
}
/* 物理の計算をどこまで進めてよいか（流体の計算が追いつくまで待つ） */
function flLimit() { if (!flm.key) return Infinity; if (!flm.ready && flm.busy) return flm.tf; return flm.busy ? flm.tf + flm.dtReq : flm.tf; }
/* 水面を描く */
const flWaterMat = new THREE.MeshStandardMaterial({ color: 0x3b8fd6, transparent: true, opacity: 0.55, roughness: 0.12, metalness: 0.05, depthWrite: false });
_offs.push(() => flWaterMat.dispose());
function flDraw() {
  const s = R.s, ids = new Set(flm.key ? flm.ids || [] : []);
  for (const [id, m] of flm.meshes) if (!ids.has(id) || !flm.key) { scene.remove(m); m.geometry.dispose(); flm.meshes.delete(id); }
  if (!flm.key) return;
  for (const id of ids) {
    let m = flm.meshes.get(id);
    if (!m) { m = new THREE.Mesh(new THREE.BufferGeometry(), flWaterMat); m.renderOrder = 2; m.frustumCulled = false; m.raycast = () => { }; scene.add(m); flm.meshes.set(id, m); }
    const sf = flm.surf.get(id);
    if (sf && m.userData.src !== sf) {
      m.userData.src = sf;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(sf.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(sf.nor, 3));
      m.geometry.dispose(); m.geometry = g;
    }
    m.visible = !!sf;
  }
}
/* 物体の位置・速さ・向きが数でなくなったら（計算の破たん）、直前のよい状態にもどして止め、知らせる */
const LAB_GKEYS = ['x', 'y', 'z', 'vx', 'vy', 'vz'];
function labGoodSave(s) { R._good = s.bodies.map(b => [b.id, LAB_GKEYS.map(k => b[k]), b.qt ? b.qt.slice() : null, b.wv ? b.wv.slice() : null]); }
function labNaNGuard(s) {
  const bad = s.bodies.some(b => !LAB_GKEYS.every(k => Number.isFinite(b[k])) || (b.qt && !b.qt.every(Number.isFinite)) || (b.wv && !b.wv.every(Number.isFinite)));
  if (!bad) return false;
  const G = new Map((R._good || []).map(g => [g[0], g]));
  for (const b of s.bodies) { const g = G.get(b.id); if (g) { LAB_GKEYS.forEach((k, i) => { b[k] = g[1][i]; }); if (g[2]) b.qt = g[2].slice(); if (g[3]) b.wv = g[3].slice(); for (const k of ['vx', 'vy', 'vz']) b[k] = 0; if (b.wv) b.wv = [0, 0, 0]; } else { for (const k of LAB_GKEYS) if (!Number.isFinite(b[k])) b[k] = 0; } }
  R.playing = false; R.acc = 0; updatePlay();
  console.warn('物理実験帳：計算が破たんしかけたので止めました', s.t);
  toast('計算が不安定になったので一時停止しました（直前の状態にもどしています）');
  return true;
}
function frame(now) {
  if (!alive) return;
  Look3.sync();
  const real = Math.min(0.05, (now - last) / 1000); last = now; frameN++;
  const s = R.s;
  try { flTick(R.playing); } catch (e) { console.error(e); }
  if (R.playing) {
    R.acc += real * R.speed;
    const t0 = performance.now(); let n = 0;
    const flLim = flLimit();
    if ((s.t || 0) + DT > flLim + 1e-9) R.acc = Math.min(R.acc, 2 * DT);
    if (s.bodies.every(b => Number.isFinite(b.x) && Number.isFinite(b.vx))) labGoodSave(s);
    while (R.acc >= DT && (s.t || 0) + DT <= flLim + 1e-9) { const st = labStepSub(s, R.p, DT); if (labNaNGuard(s)) break; R.acc -= DT; n++; record(false); if (st === 'pause') { R.playing = false; R.acc = 0; updatePlay(); break; } if (performance.now() - t0 > 22) { R.acc = 0; break; } }
    if (s.gates && s.gates.some(q => q._ui)) { for (const q of s.gates) q._ui = false; if (R.sel && R.sel.kind === 'gate') inspector(); }
    R.dirty = false;
  } else if (R.dirty && (R.drag || frameN % 4 === 0)) { R.dirty = false; try { labPreroll(s, R.p); } catch (e) { console.error(e); } }
  if (R.ver !== R.builtVer) rebuildViews();
  syncViews(); try { flDraw(); } catch (e) { console.error(e); } drawFx(); try { drawField(); } catch (e) { console.error(e); }
  gzUpdate();
  if (R.follow && R.sel && R.sel.kind === 'body') { const b = labGet(s, R.sel); if (b) { const d = new THREE.Vector3(b.x, b.y, b.z).sub(orbit.target).multiplyScalar(0.08); orbit.target.add(d); camera.position.add(d); } }
  clockEl.innerHTML = `<i>t</i> = ${fmtFix(s.t || 0, 2)} s`;
  if (frameN % 6 === 0) { roUpdate(); drawGraph(); }
  if (frameN % 3 === 0) drawEnergy();
  orbit.update();
  renderer.render(scene, camera); labelR.render(scene, camera);
  rafId = requestAnimationFrame(frame);
}
function resize() {
  const w = stage.clientWidth, hh = stage.clientHeight;
  renderer.setSize(w, hh, false); labelR.setSize(w, hh);
  camera.aspect = w / hh; camera.fov = camera.aspect < 1.35 ? Math.min(75, 38 * 1.35 / camera.aspect) : 38; camera.updateProjectionMatrix();
  drawGraph(); drawEnergy();
}
const ro1 = new ResizeObserver(resize); ro1.observe(stage);
const ro2 = new ResizeObserver(() => { drawGraph(); drawEnergy(); }); ro2.observe($('.dock'));
_offs.push(() => { ro1.disconnect(); ro2.disconnect(); });

Look3.sync();
initFx();
buildEnvPanel(); buildDispPanel();
resize();
setTool('select');
if (!(opt && opt.data) && typeof LX_PENDING !== 'undefined' && LX_PENDING && (LX_PENDING.sim === 'LAB3')) { const got = LX_PENDING; LX_PENDING = null; try { loadPreset('loop'); l3OpenCode(got); } catch (e) { console.error(e); } }
else if (!(opt && opt.data) && typeof App !== 'undefined' && App.query && /(?:^|&)c=PL1\.LAB3\./.test(decodeURIComponent(App.query))) { loadPreset('loop'); const m = /(?:^|&)c=([^&]+)/.exec(App.query); lxDecode(decodeURIComponent(m[1])).then(got => { if (got.sim === 'LAB3' && alive) l3OpenCode(got); }).catch(() => {}); }
else if (opt && opt.data) { try { applyJSON(opt.data); setCam('iso'); toast(opt.msg || '2D の実験台を立体にしました'); } catch (e) { console.error(e); loadPreset('empty'); } } else loadPreset('empty');
updatePlay();
rafId = requestAnimationFrame(frame);
return {
  _dbg: { get R() { return R; }, step(n) { for (let i = 0; i < n; i++) { if (R.s.tanks.some(t => t.fl) || R.s.faucets.some(f => f.fl)) { R._flSync = true; flTick(true); if ((R.s.t || 0) + DT > flLimit() + 1e-9) { flTick(true); } } labStepSub(R.s, R.p, DT); } }, E: () => labEnergy(R.s, R.p), load: d => applyJSON(d), DT, plateE: (x, y, z) => { qplRefresh(R.s); return labPlateE(x, y, z); }, ev: c => eval(c), scr: (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(camera), rc = renderer.domElement.getBoundingClientRect(); return [rc.left + (v.x + 1) / 2 * rc.width, rc.top + (1 - v.y) / 2 * rc.height]; }, sel: r => select(r), gzs: () => gizmo.scale.x, ftime: () => { qplRefresh(R.s); const src = fSrc(R.s), o = {}; let t = performance.now(); fEquip(src, R.p, R.workZ); o.eq = performance.now() - t; t = performance.now(); o.n = fLines(src, R.s, R.p).length; o.ln = performance.now() - t; return o; } },
  toJSON: () => labToJSON(R.s, R.p),
  destroy() {
    alive = false; cancelAnimationFrame(rafId); cancelAnimationFrame(camAnim);
    for (const f of _offs) try { f(); } catch (e) { /* noop */ }
    try { orbit.dispose(); renderer.dispose(); renderer.forceContextLoss(); } catch (e) { /* noop */ }
    root.innerHTML = '';
  },
};

}


