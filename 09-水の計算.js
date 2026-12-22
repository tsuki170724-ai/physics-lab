/* ===== 3D の水（FLIP 法）=====
   格子（MAC 格子）と粒子を組み合わせる方法。
   ・粒子が水を運び（流れ・しぶき）、格子で「水は縮まない」条件を満たすように圧力を解く（前処理つき共役勾配法）。
   ・水面は粒子からつくる距離の場（レベルセット）で表し、圧力 0 の位置を水面の正しい位置に置く（ゴーストフルイド法）。
   ・物体は格子では動く壁として水を押し、水からは「静水圧（水面の高さから）＋流れによる圧力」を表面全体で足し合わせた力を受ける。
   この関数のソースは、Web Worker の中でも、ふつうのスクリプトの中でも、そのまま動く。 */
function flCreate(o) {
  'use strict';
  const RHO = o.rho || 1000, G = o.g === undefined ? 9.8 : o.g;
  const h = o.h, X0 = o.x0, Y0 = o.y0, Z0 = o.z0;
  const nx = Math.max(2, Math.round(o.W / h)), ny = Math.max(2, Math.round(o.H / h)), nz = Math.max(2, Math.round(o.D / h));
  const hx = o.W / nx, hy = o.H / ny, hz = o.D / nz;   /* 実際のセルの大きさ（ほぼ h）。計算は等方の h として、ずれは小さい */
  const H = (hx + hy + hz) / 3, iH = 1 / H;
  const N = nx * ny * nz;
  const ID = (i, j, k) => i + nx * (j + ny * k);
  const nu = (nx + 1) * ny * nz, nv = nx * (ny + 1) * nz, nw = nx * ny * (nz + 1);
  const IU = (i, j, k) => i + (nx + 1) * (j + ny * k), IV = (i, j, k) => i + nx * (j + (ny + 1) * k), IW = (i, j, k) => i + nx * (j + ny * k);
  const u = new Float32Array(nu), v = new Float32Array(nv), w = new Float32Array(nw);
  const u0 = new Float32Array(nu), v0 = new Float32Array(nv), w0 = new Float32Array(nw);
  const uw = new Float32Array(nu), vw = new Float32Array(nv), ww = new Float32Array(nw);
  const uv = new Uint8Array(nu), vv = new Uint8Array(nv), wv = new Uint8Array(nw);   /* その面の速度が有効か */
  const T = new Uint8Array(N);          /* 0 空気, 1 水, 2 固体（物体） */
  const SB = new Int16Array(N);         /* 固体セルの物体番号（-1 なし） */
  const SV = new Float32Array(N * 3);   /* 固体セルの速度 */
  const phi = new Float32Array(N), P = new Float64Array(N), Pd = new Float32Array(N), cnt = new Float32Array(N);
  /* 粒子 */
  let cap = 0, np = 0, px, py, pz, vx, vy, vz;
  const grow = n => { if (n <= cap) return; const c = Math.max(n, cap * 2 | 0, 1024); const R = a => { const b = new Float32Array(c); if (a) b.set(a.subarray(0, np)); return b; }; px = R(px); py = R(py); pz = R(pz); vx = R(vx); vy = R(vy); vz = R(vz); cap = c; };
  const RP = 0.22 * H;   /* 粒子の半径（壁・物体との距離）。粒子の間隔は h/2 */
  /* 水槽の壁（o.wl）：計算の範囲を水槽より外に広げ、水槽の壁を厚さ 1 目の動かない固体として置く。ふちを越えた水は、壁の外を流れ落ちる */
  const WL = o.wl || null, WS = [], SLAB = [];
  if (WL) {
    const i0 = Math.round((WL.x0 - X0) * iH), i1 = Math.round((WL.x1 - X0) * iH), k0 = Math.round((WL.z0 - Z0) * iH), k1 = Math.round((WL.z1 - Z0) * iH), jt = Math.min(ny, Math.max(1, Math.round((WL.top - Y0) * iH)));
    for (let j = 0; j < jt; j++) {
      for (let k = k0 - 1; k <= k1; k++) for (const i of [i0 - 1, i1]) if (i >= 0 && i < nx && k >= 0 && k < nz) WS.push(ID(i, j, k));
      for (let i = i0; i < i1; i++) for (const k of [k0 - 1, k1]) if (i >= 0 && i < nx && k >= 0 && k < nz) WS.push(ID(i, j, k));
    }
    const yt = Y0 + jt * H, a0 = X0 + i0 * H, a1 = X0 + i1 * H, c0 = Z0 + k0 * H, c1 = Z0 + k1 * H;
    WL.ix0 = a0; WL.ix1 = a1; WL.iz0 = c0; WL.iz1 = c1; WL.yt = yt; WL.ci0 = i0; WL.ci1 = i1; WL.ck0 = k0; WL.ck1 = k1;
    SLAB.push([a0 - H, Y0 - H, c0 - H, a0, yt, c1 + H], [a1, Y0 - H, c0 - H, a1 + H, yt, c1 + H], [a0, Y0 - H, c0 - H, a1, yt, c0], [a0, Y0 - H, c1, a1, yt, c1 + H]);
  }
  const WSm = new Uint8Array(N); for (const c of WS) WSm[c] = 1;
  const inTank = (x, y, z) => WL && x > WL.ix0 && x < WL.ix1 && z > WL.iz0 && z < WL.iz1 && y < WL.yt;
  let bodies = [];       /* { id, shape, x,y,z, q:[x,y,z,w], hx,hy,hz, r, hl, vx,vy,vz, wx,wy,wz, samp } */
  let mP = RHO * H * H * H / 8, V0 = 0;    /* 粒子 1 個の質量（体積 h³/8 の水）、はじめの水の体積 */
  const ST = { t: 0, heat: 0, E: 0, Wb: 0 }; let nSubAll = 0;

  /* ---------- 物体の形（符号つき距離。負なら中） ---------- */
  function qrot(q, x, y, z) { const [a, b, c, d] = q, ix = d * x + b * z - c * y, iy = d * y + c * x - a * z, iz = d * z + a * y - b * x, iw = -a * x - b * y - c * z; return [ix * d + iw * -a + iy * -c - iz * -b, iy * d + iw * -b + iz * -a - ix * -c, iz * d + iw * -c + ix * -b - iy * -a]; }
  const qinv = q => [-q[0], -q[1], -q[2], q[3]];
  function sdf(b, x, y, z) {
    const dx = x - b.x, dy = y - b.y, dz = z - b.z;
    if (b.shape === 'box' || b.shape === 'cyl') {
      /* 物体の向きにそろえた座標（回転行列の転置をかける） */
      const M = b.M, l0 = M[0] * dx + M[3] * dy + M[6] * dz, l1 = M[1] * dx + M[4] * dy + M[7] * dz, l2 = M[2] * dx + M[5] * dy + M[8] * dz;
      if (b.shape === 'box') {
        const qx = Math.abs(l0) - b.hx, qy = Math.abs(l1) - b.hy, qz = Math.abs(l2) - b.hz;
        const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0), out = Math.hypot(ox, oy, oz), ins = Math.min(Math.max(qx, qy, qz), 0);
        return out + ins;
      }
      const rr = Math.hypot(l0, l1) - b.r, qz = Math.abs(l2) - b.hl;
      return Math.hypot(Math.max(rr, 0), Math.max(qz, 0)) + Math.min(Math.max(rr, qz), 0);
    }
    return Math.hypot(dx, dy, dz) - b.r;
  }
  function sdfN(b, x, y, z) { const e = 1e-4 * H * 10; const d = sdf(b, x, y, z); const gx = sdf(b, x + e, y, z) - d, gy = sdf(b, x, y + e, z) - d, gz = sdf(b, x, y, z + e) - d; const l = Math.hypot(gx, gy, gz) || 1; return [d, gx / l, gy / l, gz / l]; }
  /* 物体の表面の点（物体に固定した座標）と、その点が受けもつ面積・外向きの法線 */
  function samples(b) {
    const S = [];
    if (b.shape === 'box') {
      const hh = [b.hx, b.hy, b.hz], n = 9;
      for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
        const a1 = (ax + 1) % 3, a2 = (ax + 2) % 3, dA = (2 * hh[a1] / n) * (2 * hh[a2] / n);
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const p = [0, 0, 0], nn = [0, 0, 0]; p[ax] = sg * hh[ax]; p[a1] = -hh[a1] + (i + 0.5) * 2 * hh[a1] / n; p[a2] = -hh[a2] + (j + 0.5) * 2 * hh[a2] / n; nn[ax] = sg; S.push(p[0], p[1], p[2], nn[0], nn[1], nn[2], dA); }
      }
    } else if (b.shape === 'cyl') {
      const nr = 36, nh = 10, dA = (2 * Math.PI * b.r / nr) * (2 * b.hl / nh);
      for (let i = 0; i < nr; i++) for (let j = 0; j < nh; j++) { const a = (i + 0.5) / nr * 2 * Math.PI, c = Math.cos(a), s2 = Math.sin(a); S.push(b.r * c, b.r * s2, -b.hl + (j + 0.5) * 2 * b.hl / nh, c, s2, 0, dA); }
      const nring = 6;
      for (const sg of [-1, 1]) for (let i = 0; i < nring; i++) { const r0 = i / nring * b.r, r1 = (i + 1) / nring * b.r, m = Math.max(6, Math.round(6 * (i + 1))), dA2 = Math.PI * (r1 * r1 - r0 * r0) / m; for (let k = 0; k < m; k++) { const a = (k + 0.5) / m * 2 * Math.PI, rr = (r0 + r1) / 2; S.push(rr * Math.cos(a), rr * Math.sin(a), sg * b.hl, 0, 0, sg, dA2); } }
    } else {
      const n = 400, dA = 4 * Math.PI * b.r * b.r / n, ga = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 2, rr = Math.sqrt(1 - y * y), a = i * ga; const x = Math.cos(a) * rr, z = Math.sin(a) * rr; S.push(b.r * x, b.r * y, b.r * z, x, y, z, dA); }
    }
    return new Float32Array(S);
  }
  function setBodies(list) {
    const old = new Map(bodies.map(b => [b.id, b]));
    const fin = v => Number.isFinite(v);
    bodies = list.filter(b => [b.x, b.y, b.z, b.vx, b.vy, b.vz, b.wx, b.wy, b.wz, b.r, b.hx, b.hy, b.hz, b.hl || 0].every(fin) && (!b.q || b.q.every(fin)) && b.r > 0).map(b => {
      const o2 = Object.assign({}, b), ql = b.q ? Math.hypot(...b.q) : 1; o2.q = b.q && ql > 1e-9 ? b.q.map(v => v / ql) : [0, 0, 0, 1]; o2.qi = qinv(o2.q);
      for (const k of ['vx', 'vy', 'vz']) o2[k] = Math.max(-60, Math.min(60, o2[k]));
      for (const k of ['wx', 'wy', 'wz']) o2[k] = Math.max(-200, Math.min(200, o2[k]));
      { const [x, y, z, w2] = o2.q; o2.M = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w2), 2 * (x * z + y * w2), 2 * (x * y + z * w2), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w2), 2 * (x * z - y * w2), 2 * (y * z + x * w2), 1 - 2 * (x * x + y * y)];
        o2.Rad = (b.shape === 'box' ? Math.hypot(b.hx, b.hy, b.hz) : b.shape === 'cyl' ? Math.hypot(b.r, b.hl) : b.r); }
      const prev = old.get(b.id);
      const key = [b.shape, b.r, b.hx, b.hy, b.hz, b.hl].join();
      o2.samp = prev && prev._key === key ? prev.samp : samples(o2); o2._key = key;
      o2.F = [0, 0, 0]; o2.Tq = [0, 0, 0];
      return o2;
    });
  }

  /* ---------- 格子の値をとる（三線形補間） ---------- */
  function sampleFace(A, ox, oy, oz, sx, sy, sz, IX, x, y, z) {
    /* 面の値 A は、(i+ox, j+oy, k+oz)*h の位置にある。sx..sz はその向きの個数 */
    let fx = (x - X0) * iH - ox, fy = (y - Y0) * iH - oy, fz = (z - Z0) * iH - oz;
    fx = Math.min(Math.max(fx, 0), sx - 1.0001); fy = Math.min(Math.max(fy, 0), sy - 1.0001); fz = Math.min(Math.max(fz, 0), sz - 1.0001);
    const i = fx | 0, j = fy | 0, k = fz | 0, a = fx - i, b2 = fy - j, c = fz - k;
    return (1 - a) * (1 - b2) * (1 - c) * A[IX(i, j, k)] + a * (1 - b2) * (1 - c) * A[IX(i + 1, j, k)] + (1 - a) * b2 * (1 - c) * A[IX(i, j + 1, k)] + a * b2 * (1 - c) * A[IX(i + 1, j + 1, k)]
      + (1 - a) * (1 - b2) * c * A[IX(i, j, k + 1)] + a * (1 - b2) * c * A[IX(i + 1, j, k + 1)] + (1 - a) * b2 * c * A[IX(i, j + 1, k + 1)] + a * b2 * c * A[IX(i + 1, j + 1, k + 1)];
  }
  const S2 = new Float64Array(2);
  /* 新旧 2 つの格子の値を、同じ重みで一度にとる。sx, sy は面の並びの個数（添字は i + sx*(j + sy*k)） */
  function sample2(A, B2, ox, oy, oz, sx, sy, sz, x, y, z) {
    let fx = (x - X0) * iH - ox, fy = (y - Y0) * iH - oy, fz = (z - Z0) * iH - oz;
    fx = fx < 0 ? 0 : fx > sx - 1.0001 ? sx - 1.0001 : fx; fy = fy < 0 ? 0 : fy > sy - 1.0001 ? sy - 1.0001 : fy; fz = fz < 0 ? 0 : fz > sz - 1.0001 ? sz - 1.0001 : fz;
    const i = fx | 0, j = fy | 0, k = fz | 0, a = fx - i, b2 = fy - j, c = fz - k, sxy = sx * sy;
    const q0 = i + sx * j + sxy * k, q1 = q0 + 1, q2 = q0 + sx, q3 = q2 + 1, q4 = q0 + sxy, q5 = q4 + 1, q6 = q4 + sx, q7 = q6 + 1;
    const w0_ = (1 - a) * (1 - b2) * (1 - c), w1 = a * (1 - b2) * (1 - c), w2 = (1 - a) * b2 * (1 - c), w3 = a * b2 * (1 - c), w4 = (1 - a) * (1 - b2) * c, w5 = a * (1 - b2) * c, w6 = (1 - a) * b2 * c, w7 = a * b2 * c;
    S2[0] = w0_ * A[q0] + w1 * A[q1] + w2 * A[q2] + w3 * A[q3] + w4 * A[q4] + w5 * A[q5] + w6 * A[q6] + w7 * A[q7];
    S2[1] = w0_ * B2[q0] + w1 * B2[q1] + w2 * B2[q2] + w3 * B2[q3] + w4 * B2[q4] + w5 * B2[q5] + w6 * B2[q6] + w7 * B2[q7];
  }
  const gu = (A, x, y, z) => sampleFace(A, 0, 0.5, 0.5, nx + 1, ny, nz, IU, x, y, z);
  const gv = (A, x, y, z) => sampleFace(A, 0.5, 0, 0.5, nx, ny + 1, nz, IV, x, y, z);
  const gw = (A, x, y, z) => sampleFace(A, 0.5, 0.5, 0, nx, ny, nz + 1, IW, x, y, z);
  function splat(A, Wt, ox, oy, oz, sx, sy, sz, IX, x, y, z, val) {
    let fx = (x - X0) * iH - ox, fy = (y - Y0) * iH - oy, fz = (z - Z0) * iH - oz;
    fx = fx < 0 ? 0 : fx > sx - 1.0001 ? sx - 1.0001 : fx; fy = fy < 0 ? 0 : fy > sy - 1.0001 ? sy - 1.0001 : fy; fz = fz < 0 ? 0 : fz > sz - 1.0001 ? sz - 1.0001 : fz;
    const i = fx | 0, j = fy | 0, k = fz | 0, a = fx - i, b2 = fy - j, c = fz - k, sxy = sx * sy;
    const q0 = i + sx * j + sxy * k;
    let q, ww2;
    q = q0; ww2 = (1 - a) * (1 - b2) * (1 - c); A[q] += ww2 * val; Wt[q] += ww2;
    q = q0 + 1; ww2 = a * (1 - b2) * (1 - c); A[q] += ww2 * val; Wt[q] += ww2;
    q = q0 + sx; ww2 = (1 - a) * b2 * (1 - c); A[q] += ww2 * val; Wt[q] += ww2;
    q = q0 + sx + 1; ww2 = a * b2 * (1 - c); A[q] += ww2 * val; Wt[q] += ww2;
    q = q0 + sxy; ww2 = (1 - a) * (1 - b2) * c; A[q] += ww2 * val; Wt[q] += ww2;
    q = q0 + sxy + 1; ww2 = a * (1 - b2) * c; A[q] += ww2 * val; Wt[q] += ww2;
    q = q0 + sxy + sx; ww2 = (1 - a) * b2 * c; A[q] += ww2 * val; Wt[q] += ww2;
    q = q0 + sxy + sx + 1; ww2 = a * b2 * c; A[q] += ww2 * val; Wt[q] += ww2;
  }

  /* ---------- はじめの水 ---------- */
  function fill(lvl, seed, inside) {
    const s0 = seed || 12345;
    const jit = (p, q, r, w) => { let h = Math.imul(p + 1, 73856093) ^ Math.imul(q + 1, 19349663) ^ Math.imul(r + 1, 83492791) ^ Math.imul(w + 1, 2654435761 | 0) ^ s0;
      h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296 - 0.5; };
    np = 0; grow(N * 8);
    const top = Y0 + Math.min(lvl, ny * H);
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      for (let a = 0; a < 2; a++) for (let b2 = 0; b2 < 2; b2++) for (let c = 0; c < 2; c++) {
        /* 粒子の位置の小さなゆらぎは、水槽の中央の面（x と z）について鏡うつしにそろえる。
           水槽の真ん中に落とした物体が、計算の都合で横へずれないように */
        const ix = 2 * i + a, kz = 2 * k + c, mxI = 2 * nx - 1 - ix, mzK = 2 * nz - 1 - kz;
        const ex = jit(Math.min(ix, mxI), 2 * j + b2, Math.min(kz, mzK), 0) * (ix <= mxI ? 1 : -1);
        const ey = jit(Math.min(ix, mxI), 2 * j + b2, Math.min(kz, mzK), 1);
        const ez = jit(Math.min(ix, mxI), 2 * j + b2, Math.min(kz, mzK), 2) * (kz <= mzK ? 1 : -1);
        const x = X0 + (i + 0.25 + 0.5 * a + ex * 0.3) * H, y = Y0 + (j + 0.25 + 0.5 * b2 + ey * 0.3) * H, z = Z0 + (k + 0.25 + 0.5 * c + ez * 0.3) * H;
        if (inside ? !inside(x, y, z) : (y > top || (WL && !inTank(x, y, z)))) continue;
        if (bodies.some(B => sdf(B, x, y, z) < RP)) continue;
        grow(np + 1); px[np] = x; py[np] = y; pz[np] = z; vx[np] = vy[np] = vz[np] = 0; np++;
      }
    }
    /* はじめの水の体積：水位までの体積から、その中の物体の体積を引いたもの（粒子の数から逆算するより正確） */
    V0 = np * (H * H * H / 8);
    ST.E = energy(); ST.heat = 0; ST.t = 0;
  }
  function energy() { let K = 0, U = 0; for (let n = 0; n < np; n++) { K += vx[n] * vx[n] + vy[n] * vy[n] + vz[n] * vz[n]; U += py[n]; } return mP * (0.5 * K + G * U); }

  /* ---------- 1 ステップ ---------- */
  function markSolids() {
    T.fill(0); SB.fill(-1); SV.fill(0);
    for (const c of WS) T[c] = 2;
    for (let bi = 0; bi < bodies.length; bi++) {
      const b = bodies[bi], R = (b.shape === 'box' ? Math.hypot(b.hx, b.hy, b.hz) : b.shape === 'cyl' ? Math.hypot(b.r, b.hl) : b.r) + H;
      const i0 = Math.max(0, Math.floor((b.x - R - X0) * iH)), i1 = Math.min(nx - 1, Math.floor((b.x + R - X0) * iH));
      const j0 = Math.max(0, Math.floor((b.y - R - Y0) * iH)), j1 = Math.min(ny - 1, Math.floor((b.y + R - Y0) * iH));
      const k0 = Math.max(0, Math.floor((b.z - R - Z0) * iH)), k1 = Math.min(nz - 1, Math.floor((b.z + R - Z0) * iH));
      for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = X0 + (i + 0.5) * H, y = Y0 + (j + 0.5) * H, z = Z0 + (k + 0.5) * H;
        if (sdf(b, x, y, z) < 0) {
          const c = ID(i, j, k); T[c] = 2; SB[c] = bi;
          const rx = x - b.x, ry = y - b.y, rz = z - b.z;
          SV[3 * c] = b.vx + b.wy * rz - b.wz * ry; SV[3 * c + 1] = b.vy + b.wz * rx - b.wx * rz; SV[3 * c + 2] = b.vz + b.wx * ry - b.wy * rx;
        }
      }
    }
  }
  function p2g() {
    u.fill(0); v.fill(0); w.fill(0); uw.fill(0); vw.fill(0); ww.fill(0); cnt.fill(0);
    for (let n = 0; n < np; n++) {
      const x = px[n], y = py[n], z = pz[n];
      splat(u, uw, 0, 0.5, 0.5, nx + 1, ny, nz, IU, x, y, z, vx[n]);
      splat(v, vw, 0.5, 0, 0.5, nx, ny + 1, nz, IV, x, y, z, vy[n]);
      splat(w, ww, 0.5, 0.5, 0, nx, ny, nz + 1, IW, x, y, z, vz[n]);
      const i = Math.min(nx - 1, Math.max(0, ((x - X0) * iH) | 0)), j = Math.min(ny - 1, Math.max(0, ((y - Y0) * iH) | 0)), k = Math.min(nz - 1, Math.max(0, ((z - Z0) * iH) | 0));
      const c = ID(i, j, k); cnt[c] += 1; if (T[c] !== 2) T[c] = 1;
    }
    for (let q = 0; q < nu; q++) { if (uw[q] > 1e-6) { u[q] /= uw[q]; uv[q] = 1; } else { u[q] = 0; uv[q] = 0; } }
    for (let q = 0; q < nv; q++) { if (vw[q] > 1e-6) { v[q] /= vw[q]; vv[q] = 1; } else { v[q] = 0; vv[q] = 0; } }
    for (let q = 0; q < nw; q++) { if (ww[q] > 1e-6) { w[q] /= ww[q]; wv[q] = 1; } else { w[q] = 0; wv[q] = 0; } }
  }
  /* 水面の距離の場：セルの中心から最も近い粒子までの距離 − 粒子の大きさ（水の中は負） */
  function levelSet() {
    const BIG2 = 9; phi.fill(BIG2);   /* ここでは「セル単位の距離の 2 乗」の最小をためる */
    const rs = 1.02 * H * 0.5;   /* 粒子 1 個がつくる「水」の半径（間隔 h/2 の粒子が並ぶとすき間がなくなる大きさ） */
    const sxy = nx * ny;
    for (let n = 0; n < np; n++) {
      const fx = (px[n] - X0) * iH - 0.5, fy = (py[n] - Y0) * iH - 0.5, fz = (pz[n] - Z0) * iH - 0.5;
      const ic = Math.round(fx), jc = Math.round(fy), kc = Math.round(fz);
      const i0 = Math.max(0, ic - 1), i1 = Math.min(nx - 1, ic + 1), j0 = Math.max(0, jc - 1), j1 = Math.min(ny - 1, jc + 1), k0 = Math.max(0, kc - 1), k1 = Math.min(nz - 1, kc + 1);
      for (let k = k0; k <= k1; k++) { const dz = k - fz, dz2 = dz * dz; for (let j = j0; j <= j1; j++) { const dy = j - fy, dyz = dy * dy + dz2, base = nx * j + sxy * k; for (let i = i0; i <= i1; i++) { const dx = i - fx, d2 = dx * dx + dyz, c = base + i; if (d2 < phi[c]) phi[c] = d2; } } }
    }
    for (let c = 0; c < N; c++) phi[c] = Math.sqrt(phi[c]) * H - rs;
    /* 水と判定したセルは、必ず負に（粒子があるのに正だと、水面の位置が決まらない） */
    for (let c = 0; c < N; c++) { if (T[c] === 1 && phi[c] >= 0) phi[c] = -0.5 * H; if (T[c] === 0 && phi[c] < 0) phi[c] = 0.5 * H * 0 + 1e-3 * H; }
  }
  /* 固体（物体と水槽の壁）に接する面の速度は、固体の速度にする */
  /* 水槽の壁（動かない固体のセル）にふれる面の速さ（圧力を解いたあと、粒子へもどす前）：
     ・壁に垂直な面：水が壁から離れる向きのときは、水の側のとなりの面と同じにする（0 のままだと、ふちを越えて飛び出す水が壁に引きもどされる）
     （壁にそった向きの速さは、粒子へもどすときに壁の中の面を使わないようにする：g2p を見る） */
  let WFL = null;
  function sepWalls() {
    const isW = c => T[c] === 2 && SB[c] === -1 && WSm[c] === 1, open = c => T[c] !== 2;
    if (!WFL) {
      /* 壁にふれる面の一覧（はじめに 1 回だけ）：[成分, 面, 左右のセル, 向きごとのとなりの面] */
      WFL = [];
      const add = (cmp, q, a, b2, IX, i, j, k, di, dj, dk, lim) => {
        const ta = a >= 0 && WSm[a] === 1, tb = b2 >= 0 && WSm[b2] === 1; if (ta === tb) return;
        const nb = [];
        const ok = (i2, j2, k2) => i2 >= 0 && j2 >= 0 && k2 >= 0 && i2 <= lim[0] && j2 <= lim[1] && k2 <= lim[2];
        /* 面に垂直な向きのとなり（水の側）と、ほかの 2 つの向きのとなり（壁にそった向き） */
        const norm = [ok(i - di, j - dj, k - dk) ? IX(i - di, j - dj, k - dk) : -1, ok(i + di, j + dj, k + dk) ? IX(i + di, j + dj, k + dk) : -1];
        WFL.push({ cmp, q, a, b2, norm, nb, di, dj, dk });
      };
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 1; i < nx; i++) add(0, IU(i, j, k), ID(i - 1, j, k), ID(i, j, k), IU, i, j, k, 1, 0, 0, [nx, ny - 1, nz - 1]);
      for (let k = 0; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 0; i < nx; i++) add(1, IV(i, j, k), ID(i, j - 1, k), ID(i, j, k), IV, i, j, k, 0, 1, 0, [nx - 1, ny, nz - 1]);
      for (let k = 1; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) add(2, IW(i, j, k), ID(i, j, k - 1), ID(i, j, k), IW, i, j, k, 0, 0, 1, [nx - 1, ny - 1, nz]);
    }
    const A = [u, v, w], A0 = [u0, v0, w0];
    for (const e of WFL) {
      const X = A[e.cmp], X0a = A0[e.cmp], wa = isW(e.a), wb = isW(e.b2);
      if (!wa && !wb) continue;
      if (wa && !wb && open(e.b2)) { const r = e.norm[1]; if (r >= 0 && X[r] > 0) { X[e.q] = X[r]; X0a[e.q] = X0a[r]; } continue; }
      if (wb && !wa && open(e.a)) { const r = e.norm[0]; if (r >= 0 && X[r] < 0) { X[e.q] = X[r]; X0a[e.q] = X0a[r]; } continue; }
    }
  }
  function solidFaces() {
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i <= nx; i++) {
      const q = IU(i, j, k);
      if (i === 0 || i === nx) { u[q] = 0; uv[q] = 1; continue; }
      const a = ID(i - 1, j, k), b2 = ID(i, j, k);
      if (T[a] === 2 || T[b2] === 2) { const c = T[a] === 2 ? a : b2; u[q] = (T[a] === 2 && T[b2] === 2) ? 0.5 * (SV[3 * a] + SV[3 * b2]) : SV[3 * c]; uv[q] = 1; }
    }
    for (let k = 0; k < nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i < nx; i++) {
      const q = IV(i, j, k);
      if (j === 0) { v[q] = 0; vv[q] = 1; continue; }
      if (j === ny) continue;   /* 上は開いている */
      const a = ID(i, j - 1, k), b2 = ID(i, j, k);
      if (T[a] === 2 || T[b2] === 2) { const c = T[a] === 2 ? a : b2; v[q] = (T[a] === 2 && T[b2] === 2) ? 0.5 * (SV[3 * a + 1] + SV[3 * b2 + 1]) : SV[3 * c + 1]; vv[q] = 1; }
    }
    for (let k = 0; k <= nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const q = IW(i, j, k);
      if (k === 0 || k === nz) { w[q] = 0; wv[q] = 1; continue; }
      const a = ID(i, j, k - 1), b2 = ID(i, j, k);
      if (T[a] === 2 || T[b2] === 2) { const c = T[a] === 2 ? a : b2; w[q] = (T[a] === 2 && T[b2] === 2) ? 0.5 * (SV[3 * a + 2] + SV[3 * b2 + 2]) : SV[3 * c + 2]; wv[q] = 1; }
    }
  }
  /* 圧力：水のセルだけで (A p = b) を前処理つき共役勾配法（MIC(0)）で解く。p の単位は Pa */
  const fl = new Int32Array(N), Ad = new Float64Array(N), Ax = new Float64Array(N), Ay = new Float64Array(N), Az = new Float64Array(N), Bv = new Float64Array(N), Pc = new Float64Array(N), Rr = new Float64Array(N), Zz = new Float64Array(N), Ss = new Float64Array(N), Qq = new Float64Array(N);
  function project(dt) {
    const sc = dt / (RHO * H * H);
    let nf = 0;
    for (let c = 0; c < N; c++) if (T[c] === 1) fl[nf++] = c;
    Ad.fill(0); Ax.fill(0); Ay.fill(0); Az.fill(0); Bv.fill(0);
    const theta = (pa, pb) => Math.max(0.05, Math.min(1, pa / (pa - pb)));
    for (let f = 0; f < nf; f++) {
      const c = fl[f], i = c % nx, j = ((c / nx) | 0) % ny, k = (c / (nx * ny)) | 0;
      /* となりのセル：水なら非対角、空気なら水面の位置（θ）で p = 0、固体なら何もしない */
      if (i > 0) { const n2 = c - 1; if (T[n2] === 1) Ad[c] += sc; else if (T[n2] === 0) Ad[c] += sc / theta(phi[c], phi[n2]); }
      if (i < nx - 1) { const n2 = c + 1; if (T[n2] === 1) { Ad[c] += sc; Ax[c] = -sc; } else if (T[n2] === 0) Ad[c] += sc / theta(phi[c], phi[n2]); }
      if (j > 0) { const n2 = c - nx; if (T[n2] === 1) Ad[c] += sc; else if (T[n2] === 0) Ad[c] += sc / theta(phi[c], phi[n2]); }
      if (j < ny - 1) { const n2 = c + nx; if (T[n2] === 1) { Ad[c] += sc; Ay[c] = -sc; } else if (T[n2] === 0) Ad[c] += sc / theta(phi[c], phi[n2]); }
      else Ad[c] += sc / theta(phi[c], Math.max(phi[c] + H, 1e-3 * H));
      if (k > 0) { const n2 = c - nx * ny; if (T[n2] === 1) Ad[c] += sc; else if (T[n2] === 0) Ad[c] += sc / theta(phi[c], phi[n2]); }
      if (k < nz - 1) { const n2 = c + nx * ny; if (T[n2] === 1) { Ad[c] += sc; Az[c] = -sc; } else if (T[n2] === 0) Ad[c] += sc / theta(phi[c], phi[n2]); }
      /* 右辺：− 発散（固体の面は固体の速度を使う） */
      const div = (u[IU(i + 1, j, k)] - u[IU(i, j, k)] + v[IV(i, j + 1, k)] - v[IV(i, j, k)] + w[IW(i, j, k + 1)] - w[IW(i, j, k)]) * iH;
      Bv[c] = -div;
      /* 粒子が詰まりすぎたセルは、少し広げる向きに（体積が少しずつ減るのを防ぐ） */
      /* 粒子の詰まり具合（ふつう 1 セルに 8 個）：水の中（まわりに空気がないセル）では、詰まりすぎは広げ、すかすかは縮める。
         これで、しぶきのあとで水がふくらんだり、少しずつ縮んだりするのを防ぐ（水面のセルは波に影響するので直さない） */
      if (o.dc !== false) {
        let air = false;
        if (i > 0 && T[c - 1] === 0) air = true; else if (i < nx - 1 && T[c + 1] === 0) air = true; else if (j > 0 && T[c - nx] === 0) air = true;
        else if (j >= ny - 1 || T[c + nx] === 0) air = true; else if (k > 0 && T[c - nx * ny] === 0) air = true; else if (k < nz - 1 && T[c + nx * ny] === 0) air = true;
        const dens = cnt[c] / 8;
        if (!air) Bv[c] += (o.kdc || 0.1) * Math.max(-0.5, Math.min(0.5, dens - 1)) / dt;
      }
    }
    /* MIC(0) 前処理 */
    const tau = 0.97, sig = 0.25;
    for (let f = 0; f < nf; f++) {
      const c = fl[f], i = c % nx, j = ((c / nx) | 0) % ny, k = (c / (nx * ny)) | 0;
      let e = Ad[c];
      if (i > 0) { const a = c - 1; if (T[a] === 1) { const q = Ax[a] * Pc[a]; e -= q * q + tau * Ax[a] * (Ay[a] + Az[a]) * Pc[a] * Pc[a]; } }
      if (j > 0) { const a = c - nx; if (T[a] === 1) { const q = Ay[a] * Pc[a]; e -= q * q + tau * Ay[a] * (Ax[a] + Az[a]) * Pc[a] * Pc[a]; } }
      if (k > 0) { const a = c - nx * ny; if (T[a] === 1) { const q = Az[a] * Pc[a]; e -= q * q + tau * Az[a] * (Ax[a] + Ay[a]) * Pc[a] * Pc[a]; } }
      if (e < sig * Ad[c]) e = Ad[c];
      Pc[c] = 1 / Math.sqrt(e);
    }
    const precond = () => {
      /* L q = r（前進） */
      for (let f = 0; f < nf; f++) {
        const c = fl[f], i = c % nx, j = ((c / nx) | 0) % ny, k = (c / (nx * ny)) | 0;
        let t = Rr[c];
        if (i > 0) { const a = c - 1; if (T[a] === 1) t -= Ax[a] * Pc[a] * Qq[a]; }
        if (j > 0) { const a = c - nx; if (T[a] === 1) t -= Ay[a] * Pc[a] * Qq[a]; }
        if (k > 0) { const a = c - nx * ny; if (T[a] === 1) t -= Az[a] * Pc[a] * Qq[a]; }
        Qq[c] = t * Pc[c];
      }
      /* Lᵀ z = q（後退） */
      for (let f = nf - 1; f >= 0; f--) {
        const c = fl[f], i = c % nx, j = ((c / nx) | 0) % ny, k = (c / (nx * ny)) | 0;
        let t = Qq[c];
        if (i < nx - 1) { const a = c + 1; if (T[a] === 1) t -= Ax[c] * Pc[c] * Zz[a]; }
        if (j < ny - 1) { const a = c + nx; if (T[a] === 1) t -= Ay[c] * Pc[c] * Zz[a]; }
        if (k < nz - 1) { const a = c + nx * ny; if (T[a] === 1) t -= Az[c] * Pc[c] * Zz[a]; }
        Zz[c] = t * Pc[c];
      }
    };
    const applyA = (X, Y) => {
      for (let f = 0; f < nf; f++) {
        const c = fl[f], i = c % nx, j = ((c / nx) | 0) % ny, k = (c / (nx * ny)) | 0;
        let t = Ad[c] * X[c];
        if (i > 0 && T[c - 1] === 1) t += Ax[c - 1] * X[c - 1];
        if (i < nx - 1 && T[c + 1] === 1) t += Ax[c] * X[c + 1];
        if (j > 0 && T[c - nx] === 1) t += Ay[c - nx] * X[c - nx];
        if (j < ny - 1 && T[c + nx] === 1) t += Ay[c] * X[c + nx];
        if (k > 0 && T[c - nx * ny] === 1) t += Az[c - nx * ny] * X[c - nx * ny];
        if (k < nz - 1 && T[c + nx * ny] === 1) t += Az[c] * X[c + nx * ny];
        Y[c] = t;
      }
    };
    /* 共役勾配法 */
    P.fill(0);
    let rmax = 0; for (let f = 0; f < nf; f++) { const c = fl[f]; Rr[c] = Bv[c]; rmax = Math.max(rmax, Math.abs(Rr[c])); }
    let it = 0;
    if (rmax > 1e-9) {
      precond(); for (let f = 0; f < nf; f++) Ss[fl[f]] = Zz[fl[f]];
      let rho = 0; for (let f = 0; f < nf; f++) rho += Zz[fl[f]] * Rr[fl[f]];
      const tol = 1e-6 * Math.max(rmax, 1e-3);
      for (it = 0; it < 300; it++) {
        applyA(Ss, Zz);
        let sz = 0; for (let f = 0; f < nf; f++) sz += Ss[fl[f]] * Zz[fl[f]];
        const al = rho / (sz || 1e-30);
        let mx = 0; for (let f = 0; f < nf; f++) { const c = fl[f]; P[c] += al * Ss[c]; Rr[c] -= al * Zz[c]; if (Math.abs(Rr[c]) > mx) mx = Math.abs(Rr[c]); }
        if (mx < tol) break;
        precond();
        let rn = 0; for (let f = 0; f < nf; f++) rn += Zz[fl[f]] * Rr[fl[f]];
        const be = rn / (rho || 1e-30); rho = rn;
        for (let f = 0; f < nf; f++) { const c = fl[f]; Ss[c] = Zz[c] + be * Ss[c]; }
      }
    }
    ST.cg = it;
    /* 速度を直す：u −= dt/ρ ∇p（空気側は水面の位置で p = 0 となるゴースト値） */
    const k2 = dt / (RHO * H);
    const ghost = (pa, fa, fb) => pa * (1 - 1 / theta(fa, fb));
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 1; i < nx; i++) {
      const a = ID(i - 1, j, k), b2 = ID(i, j, k), q = IU(i, j, k);
      if (T[a] === 2 || T[b2] === 2) continue;
      if (T[a] === 1 && T[b2] === 1) { u[q] -= k2 * (P[b2] - P[a]); uv[q] = 1; }
      else if (T[a] === 1) { u[q] -= k2 * (ghost(P[a], phi[a], phi[b2]) - P[a]); uv[q] = 1; }
      else if (T[b2] === 1) { u[q] -= k2 * (P[b2] - ghost(P[b2], phi[b2], phi[a])); uv[q] = 1; }
      else uv[q] = 0;
    }
    for (let k = 0; k < nz; k++) for (let j = 1; j <= ny; j++) for (let i = 0; i < nx; i++) {
      const a = ID(i, j - 1, k), q = IV(i, j, k);
      if (j === ny) { if (T[a] === 1) { v[q] -= k2 * (ghost(P[a], phi[a], Math.max(phi[a] + H, 1e-3 * H)) - P[a]); vv[q] = 1; } else vv[q] = 0; continue; }
      const b2 = ID(i, j, k);
      if (T[a] === 2 || T[b2] === 2) continue;
      if (T[a] === 1 && T[b2] === 1) { v[q] -= k2 * (P[b2] - P[a]); vv[q] = 1; }
      else if (T[a] === 1) { v[q] -= k2 * (ghost(P[a], phi[a], phi[b2]) - P[a]); vv[q] = 1; }
      else if (T[b2] === 1) { v[q] -= k2 * (P[b2] - ghost(P[b2], phi[b2], phi[a])); vv[q] = 1; }
      else vv[q] = 0;
    }
    for (let k = 1; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = ID(i, j, k - 1), b2 = ID(i, j, k), q = IW(i, j, k);
      if (T[a] === 2 || T[b2] === 2) continue;
      if (T[a] === 1 && T[b2] === 1) { w[q] -= k2 * (P[b2] - P[a]); wv[q] = 1; }
      else if (T[a] === 1) { w[q] -= k2 * (ghost(P[a], phi[a], phi[b2]) - P[a]); wv[q] = 1; }
      else if (T[b2] === 1) { w[q] -= k2 * (P[b2] - ghost(P[b2], phi[b2], phi[a])); wv[q] = 1; }
      else wv[q] = 0;
    }
  }
  /* 水のない所の面の速度は、となりの有効な面から外へのばす（水面近くの粒子が正しい速度をとれるように） */
  let exBuf = new Float64Array(0);
  function extrap(A, Vd, sx, sy, sz, IX) {
    for (let pass = 0; pass < 2; pass++) {
      let na = 0; if (exBuf.length < 2 * A.length) exBuf = new Float64Array(2 * A.length);
      const add = { push(q, val) { exBuf[na++] = q; exBuf[na++] = val; } };
      for (let k = 0; k < sz; k++) for (let j = 0; j < sy; j++) for (let i = 0; i < sx; i++) {
        const q = IX(i, j, k); if (Vd[q]) continue;
        let s = 0, n = 0;
        if (i > 0 && Vd[IX(i - 1, j, k)] === 1) { s += A[IX(i - 1, j, k)]; n++; }
        if (i < sx - 1 && Vd[IX(i + 1, j, k)] === 1) { s += A[IX(i + 1, j, k)]; n++; }
        if (j > 0 && Vd[IX(i, j - 1, k)] === 1) { s += A[IX(i, j - 1, k)]; n++; }
        if (j < sy - 1 && Vd[IX(i, j + 1, k)] === 1) { s += A[IX(i, j + 1, k)]; n++; }
        if (k > 0 && Vd[IX(i, j, k - 1)] === 1) { s += A[IX(i, j, k - 1)]; n++; }
        if (k < sz - 1 && Vd[IX(i, j, k + 1)] === 1) { s += A[IX(i, j, k + 1)]; n++; }
        if (n) add.push(q, s / n);
      }
      for (let t = 0; t < na; t += 2) { A[exBuf[t]] = exBuf[t + 1]; Vd[exBuf[t]] = 2; }
      for (let t = 0; t < na; t += 2) Vd[exBuf[t]] = 1;
    }
  }
  /* 粒子どうしが重なりすぎないように少し離す（水が縮んで見えないように） */
  const cellStart = new Int32Array(N + 1), sepFill = new Int32Array(N); let sepCell = null;
  const NB = new Int8Array([0, 0, 0, 1, 0, 0, -1, 1, 0, 0, 1, 0, 1, 1, 0, -1, -1, 1, 0, -1, 1, 1, -1, 1, -1, 0, 1, 0, 0, 1, 1, 0, 1, -1, 1, 1, 0, 1, 1, 1, 1, 1]);
  let sortIdx = new Int32Array(0);
  let sdx = null, sdy = null, sdz = null;
  function separate() {
    if (sortIdx.length < np) sortIdx = new Int32Array(cap);
    cellStart.fill(0);
    if (!sepCell || sepCell.length < cap) sepCell = new Int32Array(cap);
    for (let n = 0; n < np; n++) { let i = ((px[n] - X0) * iH) | 0, j = ((py[n] - Y0) * iH) | 0, k = ((pz[n] - Z0) * iH) | 0; if (i < 0) i = 0; else if (i >= nx) i = nx - 1; if (j < 0) j = 0; else if (j >= ny) j = ny - 1; if (k < 0) k = 0; else if (k >= nz) k = nz - 1; const c = i + nx * (j + ny * k); sepCell[n] = c; cellStart[c + 1]++; }
    for (let c = 0; c < N; c++) cellStart[c + 1] += cellStart[c];
    sepFill.set(cellStart.subarray(0, N));
    for (let n = 0; n < np; n++) sortIdx[sepFill[sepCell[n]]++] = n;
    if (!sdx || sdx.length < cap) { sdx = new Float32Array(cap); sdy = new Float32Array(cap); sdz = new Float32Array(cap); } else { sdx.fill(0, 0, np); sdy.fill(0, 0, np); sdz.fill(0, 0, np); }
    const d0 = (o.sepd || 0.3) * H, d02 = d0 * d0, sxy = nx * ny;   /* 粒子がほとんど重なったときだけ離す（ふだんの間隔は h/2。強く離すと波が速くなる） */
    /* セルの組（自分自身と、前方 13 方向）ごとに調べる（同じ組を 2 回見ない） */
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const c = i + nx * j + sxy * k, a0 = cellStart[c], a1 = cellStart[c + 1];
      if (a0 === a1) continue;
      for (let o = 0; o < 14; o++) {
        const di = NB[3 * o], dj = NB[3 * o + 1], dk = NB[3 * o + 2], ii = i + di, jj = j + dj, kk = k + dk;
        if (ii < 0 || ii >= nx || jj < 0 || jj >= ny || kk < 0 || kk >= nz) continue;
        const c2 = ii + nx * jj + sxy * kk, b0 = cellStart[c2], b1 = cellStart[c2 + 1];
        for (let ta = a0; ta < a1; ta++) {
          const n = sortIdx[ta];
          for (let tb = (o === 0 ? ta + 1 : b0); tb < b1; tb++) {
            const m = sortIdx[tb];
            const dx = px[m] - px[n], dy = py[m] - py[n], dz = pz[m] - pz[n], d2 = dx * dx + dy * dy + dz * dz;
            if (d2 >= d02 || d2 < 1e-12) continue;
            const d = Math.sqrt(d2), s2 = 0.5 * (d0 - d) / d;
            /* 動かす量はためておき、最後にまとめて動かす（調べる順番によって全体が一方へずれるのを防ぐ） */
            sdx[n] -= dx * s2; sdy[n] -= dy * s2; sdz[n] -= dz * s2; sdx[m] += dx * s2; sdy[m] += dy * s2; sdz[m] += dz * s2;
          }
        }
      }
    }
    for (let n = 0; n < np; n++) { px[n] += sdx[n]; py[n] += sdy[n]; pz[n] += sdz[n]; }
  }
  /* 粒子が壁・物体にめりこんだら外へ出し、固体へ向かう速度を消す */
  function collide() {
    const xa = X0 + RP, xb = X0 + nx * H - RP, ya = Y0 + RP, za = Z0 + RP, zb = Z0 + nz * H - RP, yb = Y0 + ny * H - RP;
    for (let n = 0; n < np; n++) {
      if (px[n] < xa) { px[n] = xa; if (vx[n] < 0) vx[n] = 0; } else if (px[n] > xb) { px[n] = xb; if (vx[n] > 0) vx[n] = 0; }
      if (py[n] < ya) { py[n] = ya; if (vy[n] < 0) vy[n] = 0; } else if (py[n] > yb) { py[n] = yb; if (vy[n] > 0) vy[n] = 0; }
      if (pz[n] < za) { pz[n] = za; if (vz[n] < 0) vz[n] = 0; } else if (pz[n] > zb) { pz[n] = zb; if (vz[n] > 0) vz[n] = 0; }
      for (const S of SLAB) {
        const x = px[n], y = py[n], z = pz[n];
        if (x < S[0] - RP || x > S[3] + RP || y > S[4] + RP || z < S[2] - RP || z > S[5] + RP) continue;
        /* 壁の板から、いちばん近い面の外へ押し出す（上の面＝ふちの上にものる） */
        const d = [x - (S[0] - RP), (S[3] + RP) - x, (S[4] + RP) - y, z - (S[2] - RP), (S[5] + RP) - z];
        let m = 0; for (let q = 1; q < 5; q++) if (d[q] < d[m]) m = q;
        if (m === 0) { px[n] = S[0] - RP; if (vx[n] > 0) vx[n] = 0; } else if (m === 1) { px[n] = S[3] + RP; if (vx[n] < 0) vx[n] = 0; }
        else if (m === 2) { py[n] = S[4] + RP; if (vy[n] < 0) vy[n] = 0; } else if (m === 3) { pz[n] = S[2] - RP; if (vz[n] > 0) vz[n] = 0; } else { pz[n] = S[5] + RP; if (vz[n] < 0) vz[n] = 0; }
      }
      for (let bi = 0; bi < bodies.length; bi++) {
        const b = bodies[bi], ex = px[n] - b.x, ey = py[n] - b.y, ez = pz[n] - b.z, rb = b.Rad + RP;
        if (ex * ex + ey * ey + ez * ez > rb * rb) continue;
        const d0 = sdf(b, px[n], py[n], pz[n]);
        if (d0 >= RP) continue;
        const [d, gx, gy, gz] = sdfN(b, px[n], py[n], pz[n]);
        const push = RP - d; px[n] += gx * push; py[n] += gy * push; pz[n] += gz * push;
        const rx = px[n] - b.x, ry = py[n] - b.y, rz = pz[n] - b.z, sx = b.vx + b.wy * rz - b.wz * ry, sy = b.vy + b.wz * rx - b.wx * rz, sz = b.vz + b.wx * ry - b.wy * rx;
        const vn = (vx[n] - sx) * gx + (vy[n] - sy) * gy + (vz[n] - sz) * gz;
        if (vn < 0) { vx[n] -= vn * gx; vy[n] -= vn * gy; vz[n] -= vn * gz; }
      }
    }
  }
  /* 水面の高さ（列ごと）。物体が水面をふさいでいる列は、まわりの列から決める */
  const HS = new Float32Array(nx * nz), HSok = new Uint8Array(nx * nz);
  function wideAt(i, j, k) {
    let n = 0, m = 0;
    for (let b = k - 2; b <= k + 2; b++) for (let a = i - 2; a <= i + 2; a++) { m++; if (a < 0 || a >= nx || b < 0 || b >= nz || T[ID(a, j, b)] !== 0) n++; }
    return n >= 0.6 * m;
  }
  const cellTI = (x, y, z) => { const i = Math.floor((x - X0) * iH), j = Math.floor((y - Y0) * iH), k = Math.floor((z - Z0) * iH); if (i < 0 || i >= nx || k < 0 || k >= nz || j < 0) return 3; if (j >= ny) return 0; return T[ID(i, j, k)]; };
  const wetOutI = (x, y, z, a, b2, c) => { let q = cellTI(x + a * 0.75 * H, y + b2 * 0.75 * H, z + c * 0.75 * H); if (q === 2) q = cellTI(x + a * 1.5 * H, y + b2 * 1.5 * H, z + c * 1.5 * H); return q === 1 || q === 3; };
  function surfaceHeights() {
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
      const q = i + nx * k; HS[q] = -1e9; HSok[q] = 0;
      let blocked = false;
      for (let j = ny - 1; j >= 0; j--) {
        const c = ID(i, j, k);
        if (T[c] === 2) { blocked = true; continue; }
        if (T[c] === 1) {
          if (blocked) break;
          /* 細い水の流れ・しぶき（まわりの多くが空気）は、たまった水の水面とはみなさない */
          if (!wideAt(i, j, k)) continue;
          const above = j + 1 < ny ? phi[ID(i, j + 1, k)] : phi[c] + H;
          const fr = phi[c] / (phi[c] - Math.max(above, 1e-6));
          HS[q] = Y0 + (j + 0.5 + Math.min(1, Math.max(0, fr))) * H; HSok[q] = 1; break;
        }
        if (blocked) break;
      }
      if (!HSok[q] && blocked) HSok[q] = 2;   /* ふさがれている：あとでまわりから */
    }
    for (let it = 0; it < 4 * Math.max(nx, nz); it++) {
      let ch = false;
      for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
        const q = i + nx * k; if (HSok[q] !== 2 && HSok[q] !== 3) continue;
        let s = 0, n = 0;
        for (let d = 0; d < 4; d++) { const a = i + (d === 0 ? -1 : d === 1 ? 1 : 0), b2 = k + (d === 2 ? -1 : d === 3 ? 1 : 0); if (a < 0 || a >= nx || b2 < 0 || b2 >= nz) continue; const r = a + nx * b2; if (HSok[r] === 1 || HSok[r] === 3) { s += HS[r]; n++; } }
        if (n) { const val = s / n; if (HSok[q] === 2 || Math.abs(val - HS[q]) > 1e-6) { HS[q] = val; HSok[q] = 3; ch = true; } }
      }
      if (!ch) break;
    }
    /* まわりに水のない、ふさがれた列（水のない所に置いた物体の下など）は「水なし」にする（高さが決まらないまま使うと、力がこわれた値になる）。
       水槽の壁があるときは、水槽の外（壁の列も）にたまった水はないものとする（水槽の外の物体が、中の水の高さで浮かないように） */
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const q = i + nx * k;
      if (HSok[q] === 2 || (WL && (i < WL.ci0 || i >= WL.ci1 || k < WL.ck0 || k >= WL.ck1))) { HSok[q] = 0; HS[q] = -1e9; } }
  }
  function hsAt(x, z) {
    let fx = (x - X0) * iH - 0.5, fz = (z - Z0) * iH - 0.5; fx = Math.min(Math.max(fx, 0), nx - 1.0001); fz = Math.min(Math.max(fz, 0), nz - 1.0001);
    const i = fx | 0, k = fz | 0, a = fx - i, c = fz - k;
    const g = (ii, kk) => { const q = ii + nx * kk; return HSok[q] ? HS[q] : -1e9; };
    const v00 = g(i, k), v10 = g(i + 1, k), v01 = g(i, k + 1), v11 = g(i + 1, k + 1);
    /* 水のない列があるときは、ある列の値だけで */
    let s = 0, wsum = 0, ww2;
    ww2 = (1 - a) * (1 - c); if (v00 > -1e8) { s += v00 * ww2; wsum += ww2; }
    ww2 = a * (1 - c); if (v10 > -1e8) { s += v10 * ww2; wsum += ww2; }
    ww2 = (1 - a) * c; if (v01 > -1e8) { s += v01 * ww2; wsum += ww2; }
    ww2 = a * c; if (v11 > -1e8) { s += v11 * ww2; wsum += ww2; }
    return wsum > 1e-9 ? s / wsum : -1e9;
  }
  /* 流れによる圧力（静水圧を引いた残り）を、水のないセルへのばす */
  const vdBuf = new Uint8Array(N), dpBuf = new Float64Array(2 * N);
  function dynPressure() {
    const vd = vdBuf; vd.fill(0);
    for (let c = 0; c < N; c++) {
      if (T[c] !== 1) { Pd[c] = 0; continue; }
      const i = c % nx, j = ((c / nx) | 0) % ny, k = (c / (nx * ny)) | 0;
      const yc = Y0 + (j + 0.5) * H, hs = HSok[i + nx * k] ? HS[i + nx * k] : yc;
      Pd[c] = P[c] - RHO * G * Math.max(0, hs - yc); vd[c] = 1;
    }
    for (let pass = 0; pass < 2; pass++) {
      let na = 0; const add = { push(q, val) { dpBuf[na++] = q; dpBuf[na++] = val; } };
      for (let c = 0; c < N; c++) {
        if (vd[c] || T[c] !== 2) continue;
        const i = c % nx, j = ((c / nx) | 0) % ny, k = (c / (nx * ny)) | 0;
        let s = 0, n = 0;
        if (i > 0 && vd[c - 1] === 1) { s += Pd[c - 1]; n++; } if (i < nx - 1 && vd[c + 1] === 1) { s += Pd[c + 1]; n++; }
        if (j > 0 && vd[c - nx] === 1) { s += Pd[c - nx]; n++; } if (j < ny - 1 && vd[c + nx] === 1) { s += Pd[c + nx]; n++; }
        if (k > 0 && vd[c - nx * ny] === 1) { s += Pd[c - nx * ny]; n++; } if (k < nz - 1 && vd[c + nx * ny] === 1) { s += Pd[c + nx * ny]; n++; }
        if (n) add.push(c, s / n);
      }
      for (let t = 0; t < na; t += 2) { Pd[dpBuf[t]] = dpBuf[t + 1]; vd[dpBuf[t]] = 2; }
      for (let t = 0; t < na; t += 2) vd[dpBuf[t]] = 1;
    }
  }
  function pdAt(x, y, z) {
    let fx = (x - X0) * iH - 0.5, fy = (y - Y0) * iH - 0.5, fz = (z - Z0) * iH - 0.5;
    fx = Math.min(Math.max(fx, 0), nx - 1.0001); fy = Math.min(Math.max(fy, 0), ny - 1.0001); fz = Math.min(Math.max(fz, 0), nz - 1.0001);
    const i = fx | 0, j = fy | 0, k = fz | 0, a = fx - i, b2 = fy - j, c = fz - k;
    const A = Pd;
    return (1 - a) * (1 - b2) * (1 - c) * A[ID(i, j, k)] + a * (1 - b2) * (1 - c) * A[ID(i + 1, j, k)] + (1 - a) * b2 * (1 - c) * A[ID(i, j + 1, k)] + a * b2 * (1 - c) * A[ID(i + 1, j + 1, k)]
      + (1 - a) * (1 - b2) * c * A[ID(i, j, k + 1)] + a * (1 - b2) * c * A[ID(i + 1, j, k + 1)] + (1 - a) * b2 * c * A[ID(i, j + 1, k + 1)] + a * b2 * c * A[ID(i + 1, j + 1, k + 1)];
  }
  /* 物体が水から受ける力とトルク：表面の各点で p = ρ g (水面までの深さ) + 流れによる圧力 を求め、−p n dA を足す */
  function bodyForces() {
    for (const b of bodies) {
      const S = b.samp, F = [0, 0, 0], Tq = [0, 0, 0];
      const R = (b.shape === 'box' ? Math.hypot(b.hx, b.hy, b.hz) : b.shape === 'cyl' ? Math.hypot(b.r, b.hl) : b.r);
      const inside = b.x + R > X0 && b.x - R < X0 + nx * H && b.z + R > Z0 && b.z - R < Z0 + nz * H && b.y - R < Y0 + ny * H;
      if (inside) for (let t = 0; t < S.length; t += 7) {
        const M = b.M, lx = S[t], ly = S[t + 1], lz = S[t + 2], ax = S[t + 3], ay = S[t + 4], az = S[t + 5], dA = S[t + 6];
        const r0 = M[0] * lx + M[1] * ly + M[2] * lz, r1 = M[3] * lx + M[4] * ly + M[5] * lz, r2 = M[6] * lx + M[7] * ly + M[8] * lz;
        const n0 = M[0] * ax + M[1] * ay + M[2] * az, n1 = M[3] * ax + M[4] * ay + M[5] * az, n2 = M[6] * ax + M[7] * ay + M[8] * az;
        const xr = b.x + r0, y = b.y + r1, zr = b.z + r2;
        if (xr < X0 - H || xr > X0 + nx * H + H || zr < Z0 - H || zr > Z0 + nz * H + H || y < Y0 - 1e-6) continue;
        const x = Math.min(X0 + nx * H, Math.max(X0, xr)), z = Math.min(Z0 + nz * H, Math.max(Z0, zr));
        if (!wetOutI(x, y, z, n0, n1, n2)) continue;
        const hs = hsAt(x, z); if (!(hs > y)) continue;
        let p = RHO * G * (hs - y) + pdAt(x, y, z);
        if (p < 0) p = 0;   /* 水は引っぱらない */
        const fx = -p * n0 * dA, fy = -p * n1 * dA, fz = -p * n2 * dA;
        F[0] += fx; F[1] += fy; F[2] += fz;
        Tq[0] += r1 * fz - r2 * fy; Tq[1] += r2 * fx - r0 * fz; Tq[2] += r0 * fy - r1 * fx;
      }
      b.F = F; b.Tq = Tq;
    }
  }
  let gDt = 0;
  function g2p() {
    const AL = o.flip === undefined ? 0.95 : o.flip;   /* FLIP の割合（残りは PIC：数値的なゆらぎを少しおさえる） */
    for (let n = 0; n < np; n++) {
      const x = px[n], y = py[n], z = pz[n];
      /* 水槽の壁のとなりのセルの粒子：壁にそった向きの速さは、壁の中の面（速さ 0）とまぜずに、自分の側の面から求める（壁はすべる面。壁ぞいを流れ落ちる水にブレーキをかけない） */
      let xt = x, yt = y, zt = z;
      /* ふちを越えて水槽の外を落ちる水：薄い水の膜・流れは格子では細かすぎて、圧力が膜を壁へ引きもどしてしまう（実際には膜がうすくなるだけ）。
         そこで、外を落ちる水は重力だけで動かす（ふちを越えたときの速さのまま、放物線をえがいて落ちる） */
      if (WL && y < WL.yt + 0.5 * H && (x < WL.ix0 - H || x > WL.ix1 + H || z < WL.iz0 - H || z > WL.iz1 + H)) {
        /* ふちの外の角（落ち口）を出たばかりの水は、落ち口の速さ（限界流の速さの約 1.4 倍、√(g·hc)／0.715、hc＝ふちの上の水の高さの 2/3）より遅くならない。
           格子では、ふちの上の薄い水の流れの速さが小さく出すぎるため */
        if (y > WL.yt - H) {
          const E = hsAt(Math.min(WL.ix1 - 1.5 * H, Math.max(WL.ix0 + 1.5 * H, x)), Math.min(WL.iz1 - 1.5 * H, Math.max(WL.iz0 + 1.5 * H, z))) - WL.yt;
          if (E > 0) { const vb = Math.sqrt(G * 2 / 3 * E) / 0.715;
            if (x < WL.ix0 - H) vx[n] = Math.min(vx[n], -vb); else if (x > WL.ix1 + H) vx[n] = Math.max(vx[n], vb);
            if (z < WL.iz0 - H) vz[n] = Math.min(vz[n], -vb); else if (z > WL.iz1 + H) vz[n] = Math.max(vz[n], vb); }
        }
        vy[n] -= G * gDt; continue;
      }
      if (WL) { const ci = ((x - X0) * iH) | 0, cj = ((y - Y0) * iH) | 0, ck = ((z - Z0) * iH) | 0;
        if (ci >= 0 && ci < nx && cj >= 0 && cj < ny && ck >= 0 && ck < nz) {
          const cx = X0 + (ci + 0.5) * H, cy = Y0 + (cj + 0.5) * H, cz = Z0 + (ck + 0.5) * H;
          if (x < cx ? ci > 0 && WSm[ID(ci - 1, cj, ck)] : ci + 1 < nx && WSm[ID(ci + 1, cj, ck)]) xt = cx;
          if (z < cz ? ck > 0 && WSm[ID(ci, cj, ck - 1)] : ck + 1 < nz && WSm[ID(ci, cj, ck + 1)]) zt = cz;
          if (y < cy && cj > 0 && WSm[ID(ci, cj - 1, ck)]) yt = cy;
        } }
      sample2(u, u0, 0, 0.5, 0.5, nx + 1, ny, nz, x, yt, zt); const nu2 = S2[0], du = S2[0] - S2[1];
      sample2(v, v0, 0.5, 0, 0.5, nx, ny + 1, nz, xt, y, zt); const nv2 = S2[0], dv = S2[0] - S2[1];
      sample2(w, w0, 0.5, 0.5, 0, nx, ny, nz + 1, xt, yt, z); const nw2 = S2[0], dw = S2[0] - S2[1];
      vx[n] = AL * (vx[n] + du) + (1 - AL) * nu2; vy[n] = AL * (vy[n] + dv) + (1 - AL) * nv2; vz[n] = AL * (vz[n] + dw) + (1 - AL) * nw2;
    }
  }
  function substep(dt) {
    /* 粒子 → 格子 → 重力 → 圧力（水は縮まない）→ 格子 → 粒子 → 粒子を動かす */
    markSolids();
    p2g();
    levelSet();
    u0.set(u); v0.set(v); w0.set(w);
    for (let q = 0; q < nv; q++) v[q] -= G * dt;
    solidFaces();
    project(dt);
    extrap(u, uv, nx + 1, ny, nz, IU); extrap(v, vv, nx, ny + 1, nz, IV); extrap(w, wv, nx, ny, nz + 1, IW);
    if (WL) sepWalls();
    gDt = dt;
    /* u0 は「重力も圧力も入る前」の速度：有効な所が同じになるよう、同じくのばす */
    g2p();
    surfaceHeights();
    dynPressure();
    bodyForces();
    for (let n = 0; n < np; n++) { px[n] += vx[n] * dt; py[n] += vy[n] * dt; pz[n] += vz[n] * dt; }
    collide();
    if (o.sep !== false && (nSubAll++ % 3) === 0) { separate(); collide(); }
  }
  /* dt だけ進める。物体の力（N）・トルクは、この間の平均を返す */
  /* 外から入る水（蛇口の水）：[x, y, z, vx, vy, vz] の並び。物体の中・壁の外には置かない */
  let inj = null, spillOut = [];
  function inject(a) { inj = a; }
  function doInject() {
    if (!inj || !inj.length) return;
    const xa = X0 + RP, xb = X0 + nx * H - RP, ya = Y0 + RP, yb = Y0 + ny * H - RP, za = Z0 + RP, zb = Z0 + nz * H - RP;
    for (let q = 0; q + 5 < inj.length; q += 6) {
      if (!(Number.isFinite(inj[q]) && Number.isFinite(inj[q + 1]) && Number.isFinite(inj[q + 2]) && Number.isFinite(inj[q + 3]) && Number.isFinite(inj[q + 4]) && Number.isFinite(inj[q + 5]))) continue;
      const x = Math.min(xb, Math.max(xa, inj[q])), y = Math.min(yb, Math.max(ya, inj[q + 1])), z = Math.min(zb, Math.max(za, inj[q + 2]));
      if (bodies.some(B => sdf(B, x, y, z) < RP)) continue;
      grow(np + 1); px[np] = x; py[np] = y; pz[np] = z; vx[np] = inj[q + 3]; vy[np] = inj[q + 4]; vz[np] = inj[q + 5]; np++;
    }
    inj = null;
  }
  /* あふれる水：水槽のふち（o.rim）より上で、横の壁に届いた粒子は、水槽の外へこぼれる */
  function doSpill() {
    if (WL) {
      /* ふちを越える水：ふちより上にあって、内側の壁の面から 0.6 目以内の水は、壁の外側の面のすぐ外へ移し、外向きに落ち口の速さを与える。
         壁は格子 1 目の厚さだが、本物の水槽の壁は薄い。ふちの上の水の高さが格子 1 目より小さいと、格子の計算では水が壁の上を越えられず、
         ふちより上に水が盛り上がったまま止まってしまうため */
      const lim = 0.6 * H, yt = WL.yt, xo0 = WL.ix0 - H - RP * 1.2, xo1 = WL.ix1 + H + RP * 1.2, zo0 = WL.iz0 - H - RP * 1.2, zo1 = WL.iz1 + H + RP * 1.2;
      for (let n = 0; n < np; n++) {
        const x = px[n], y = py[n], z = pz[n];
        if (y <= yt + 0.5 * RP || y > yt + H || x < WL.ix0 || x > WL.ix1 || z < WL.iz0 || z > WL.iz1) continue;
        const d0 = x - WL.ix0, d1 = WL.ix1 - x, d2 = z - WL.iz0, d3 = WL.iz1 - z, m = Math.min(d0, d1, d2, d3);
        if (m > lim) continue;
        const E = Math.max(y - yt, hsAt(Math.min(WL.ix1 - 1.5 * H, Math.max(WL.ix0 + 1.5 * H, x)), Math.min(WL.iz1 - 1.5 * H, Math.max(WL.iz0 + 1.5 * H, z))) - yt);
        const vb = Math.sqrt(G * 2 / 3 * Math.max(0, E)) / 0.715;
        if (m === d0) { px[n] = xo0; vx[n] = Math.min(vx[n], -vb); } else if (m === d1) { px[n] = xo1; vx[n] = Math.max(vx[n], vb); }
        else if (m === d2) { pz[n] = zo0; vz[n] = Math.min(vz[n], -vb); } else { pz[n] = zo1; vz[n] = Math.max(vz[n], vb); }
        py[n] = Math.min(y, yt + RP);
      }
      /* 水槽の外にこぼれた水：計算の範囲の端（横）と、水槽が台の上にあるときの下の端に来たら、ふつうの水滴にする */
      const xa = X0 + 1.2 * H, xb = X0 + nx * H - 1.2 * H, za = Z0 + 1.2 * H, zb = Z0 + nz * H - 1.2 * H;
      for (let n = np - 1; n >= 0; n--) {
        const x = px[n], y = py[n], z = pz[n];
        const out = x < xa || x > xb || z < za || z > zb || (y < Y0 + 1.2 * H && !inTank(x, y + 2 * H, z));   /* 水槽の外で床（台）まで落ちた水 */
        if (!out) continue;
        spillOut.push(x, y, z, vx[n], vy[n], vz[n]);
        np--; px[n] = px[np]; py[n] = py[np]; pz[n] = pz[np]; vx[n] = vx[np]; vy[n] = vy[np]; vz[n] = vz[np];
      }
      return;
    }
    if (o.open) {
      /* 囲まれていない場所の水：横の端・（床がなければ）下の端に来た水と、ほかの物（水槽・コースなど）の範囲に入った水は、ふつうの水滴にもどす */
      const xa = X0 + 1.2 * H, xb = X0 + nx * H - 1.2 * H, za = Z0 + 1.2 * H, zb = Z0 + nz * H - 1.2 * H, ya = o.floor ? -Infinity : Y0 + 1.2 * H, Z = o.zones || [];
      for (let n = np - 1; n >= 0; n--) {
        const x = px[n], y = py[n], z = pz[n];
        let out = x < xa || x > xb || z < za || z > zb || y < ya;
        if (!out) for (let q = 0; q < Z.length; q += 6) if (x > Z[q] && x < Z[q + 3] && y > Z[q + 1] && y < Z[q + 4] && z > Z[q + 2] && z < Z[q + 5]) { out = true; break; }
        if (!out && o.zmask) { const i = ((x - X0) * iH) | 0, j = ((y - Y0) * iH) | 0, k = ((z - Z0) * iH) | 0; if (i >= 0 && i < nx && j >= 0 && j < ny && k >= 0 && k < nz && o.zmask[ID(i, j, k)]) out = true; }
        if (!out) continue;
        spillOut.push(x, y, z, vx[n], vy[n], vz[n]);
        np--; px[n] = px[np]; py[n] = py[np]; pz[n] = pz[np]; vx[n] = vx[np]; vy[n] = vy[np]; vz[n] = vz[np];
      }
      return;
    }
    if (!(o.rim < Y0 + ny * H)) return;
    const xa = X0 + 1.2 * H, xb = X0 + nx * H - 1.2 * H, za = Z0 + 1.2 * H, zb = Z0 + nz * H - 1.2 * H;
    for (let n = np - 1; n >= 0; n--) {
      if (!(py[n] > o.rim)) continue;
      const x = px[n], z = pz[n];
      if (x > xa && x < xb && z > za && z < zb) continue;
      spillOut.push(x, py[n], z, vx[n], vy[n], vz[n]);
      np--; px[n] = px[np]; py[n] = py[np]; pz[n] = pz[np]; vx[n] = vx[np]; vy[n] = vy[np]; vz[n] = vz[np];
    }
  }
  /* 側面の下の穴（面積 a m²）：出る量は Q ＝ a√(2gh)（トリチェリの定理）。穴は格子の 1 目より小さいので、出た体積の分だけ、穴にいちばん近い粒子を外へ出す */
  let holeV = 0;
  function doHole(dt) {
    const q = o.hole; ST.qh = 0; ST.vh = 0; if (!q || !np || !(G > 0)) return;
    const h = hsAt(q.x - 1.5 * H, q.z) - q.y; if (!(h > 0)) return;
    const v = Math.sqrt(2 * G * h), Vp = H * H * H / 8; ST.vh = v; ST.qh = q.a * v; holeV += q.a * v * dt;
    let k = Math.floor(holeV / Vp); if (k <= 0) return;
    const L = [], R2 = (4 * H) ** 2; for (let n = 0; n < np; n++) { const d = (px[n] - q.x) ** 2 + (py[n] - q.y) ** 2 + (pz[n] - q.z) ** 2; if (d < R2) L.push([d, n]); }
    L.sort((a, b) => a[0] - b[0]); k = Math.min(k, L.length); holeV = Math.min(holeV - k * Vp, 4 * Vp);
    const rh = Math.sqrt(q.a / Math.PI), id = L.slice(0, k).map(z => z[1]).sort((a, b) => b - a);
    id.forEach((n, i) => {
      const th = i * 2.39996, r = rh * Math.sqrt((i + 0.5) / k) * 0.8;
      spillOut.push(q.x + 0.05 + v * dt * (i + 0.5) / k, q.y + r * Math.sin(th), q.z + r * Math.cos(th), v, 0, 0);
      np--; px[n] = px[np]; py[n] = py[np]; pz[n] = pz[np]; vx[n] = vx[np]; vy[n] = vy[np]; vz[n] = vz[np];
    });
  }
  function spill() { const a = spillOut; spillOut = []; return a; }
  let PdAvg = null, PdOk = false;
  /* 数がこわれた粒子（無限大・NaN）は取りのぞき、速すぎる粒子はおさえる（ひとつの不具合で水全体がこわれないように） */
  function sanitize() {
    const VM = 60;
    for (let n = np - 1; n >= 0; n--) {
      if (Number.isFinite(px[n]) && Number.isFinite(py[n]) && Number.isFinite(pz[n]) && Number.isFinite(vx[n]) && Number.isFinite(vy[n]) && Number.isFinite(vz[n])) {
        const s = Math.hypot(vx[n], vy[n], vz[n]); if (s > VM) { const k = VM / s; vx[n] *= k; vy[n] *= k; vz[n] *= k; }
        continue;
      }
      np--; px[n] = px[np]; py[n] = py[np]; pz[n] = pz[np]; vx[n] = vx[np]; vy[n] = vy[np]; vz[n] = vz[np];
    }
    for (let c = 0; c < N; c++) if (!Number.isFinite(P[c])) P[c] = 0;
  }
  function step(dt) {
    if (!(dt > 0) || !Number.isFinite(dt)) dt = 0;
    doInject(); sanitize();
    let left = dt, nsub = 0;
    const acc = bodies.map(() => [0, 0, 0, 0, 0, 0]);
    let Wb = 0;
    const E0 = energy();
    if (!PdAvg) PdAvg = new Float32Array(N); PdAvg.fill(0); let tAvg = 0;
    while (left > 1e-9 && nsub < 12) {
      let vm = 0; for (let n = 0; n < np; n++) { const s = Math.abs(vx[n]) + Math.abs(vy[n]) + Math.abs(vz[n]); if (s > vm) vm = s; }
      for (const b of bodies) vm = Math.max(vm, Math.abs(b.vx) + Math.abs(b.vy) + Math.abs(b.vz));
      if (!Number.isFinite(vm)) vm = 60;
      let d = Math.min(left, 1 / 60, (o.cfl || 1.0) * H / Math.max(vm + Math.sqrt(G * H) * 0.5, 1e-6));
      if (left - d < 0.2 * d) d = left;
      substep(d); sanitize();
      for (let c = 0; c < N; c++) { if (!Number.isFinite(Pd[c])) Pd[c] = 0; PdAvg[c] += Pd[c] * d; } tAvg += d;
      bodies.forEach((b, bi) => { const a = acc[bi]; for (let q = 0; q < 3; q++) { a[q] += b.F[q] * d; a[3 + q] += b.Tq[q] * d; } Wb -= (b.F[0] * b.vx + b.F[1] * b.vy + b.F[2] * b.vz + b.Tq[0] * b.wx + b.Tq[1] * b.wy + b.Tq[2] * b.wz) * d; });
      left -= d; nsub++;
    }
    /* 物体の力に使う「流れによる圧力」は、この区間の小さなステップ全体の平均（1 回ぶんだけの値は粒子のゆらぎが大きい） */
    if (tAvg > 0) { for (let c = 0; c < N; c++) PdAvg[c] /= tAvg; PdOk = true; }
    const Eb = energy(); doHole(dt); doSpill(); const E1 = energy(); ST.out = (ST.out || 0) + Eb - E1;   /* こぼれた水が持ち出したエネルギー */
    ST.heat += E0 + Wb - E1; ST.E = E1; ST.t += dt; ST.nsub = nsub;
    return bodies.map((b, bi) => ({ id: b.id, F: acc[bi].slice(0, 3).map(x => x / dt), T: acc[bi].slice(3).map(x => x / dt) }));
  }

  /* ---------- 表面（四面体分割のマーチング）---------- */
  function surface(res) {
    /* 格子は水槽より 1 目だけ外に広げ、壁の外側に鏡に映した粒子も置く（壁ぎわの水面が丸まらず、壁にぴったりつく） */
    const hm = H / (res || 2), mx = Math.round(nx * H / hm) + 2, my = Math.round(ny * H / hm) + 1, mz = Math.round(nz * H / hm) + 2;
    const NX = mx + 1, NY = my + 1, NZ = mz + 1, NN = NX * NY * NZ;
    const OX = X0 - hm, OY = Y0 - hm, OZ = Z0 - hm, XE = X0 + nx * H, ZE = Z0 + nz * H;
    /* 水を囲む面：水槽の壁があればその内側、なければ計算の範囲の端 */
    const TX0 = WL ? WL.ix0 : X0, TX1 = WL ? WL.ix1 : XE, TZ0 = WL ? WL.iz0 : Z0, TZ1 = WL ? WL.iz1 : ZE, TYT = WL ? WL.yt : Infinity;
    const F = new Float32Array(NN).fill(1e9), Sx = new Float32Array(NN), Sy = new Float32Array(NN), Sz = new Float32Array(NN), Sw = new Float32Array(NN);
    /* Zhu・Bridson の方法：近くの粒子の重みつき平均位置からの距離 − 半径 */
    const R = 2.0 * (H / 2), R2 = R * R, rr = 0.5 * H * 0.6;
    /* まばらな粒子（細くなった水の流れ・しぶき）は、なめらかにつながって見えるように、広い範囲に重みを広げる */
    surfaceHeights();   /* たまった水の水面の高さ（もぐった粒の判定に使う） */
    const RB = 2.2 * H, RB2 = RB * RB, cc = new Uint8Array(N);
    for (let n = 0; n < np; n++) { const i = Math.min(nx - 1, Math.max(0, ((px[n] - X0) * iH) | 0)), j = Math.min(ny - 1, Math.max(0, ((py[n] - Y0) * iH) | 0)), k = Math.min(nz - 1, Math.max(0, ((pz[n] - Z0) * iH) | 0)), c = ID(i, j, k); if (cc[c] < 255) cc[c]++; }
    const sparse = (x, y, z) => { const i = Math.min(nx - 1, Math.max(0, ((x - X0) * iH) | 0)), j = Math.min(ny - 1, Math.max(0, ((y - Y0) * iH) | 0)), k = Math.min(nz - 1, Math.max(0, ((z - Z0) * iH) | 0)); let s = 0;
      for (let c = Math.max(0, k - 1); c <= Math.min(nz - 1, k + 1); c++) for (let b2 = Math.max(0, j - 1); b2 <= Math.min(ny - 1, j + 1); b2++) for (let a = Math.max(0, i - 1); a <= Math.min(nx - 1, i + 1); a++) s += cc[ID(a, b2, c)];
      return s; };
    let rc = Math.ceil(R / hm), RR2 = R2, spNow = false;
    const Ssp = new Float32Array(NN), rrS = Math.max(rr, 0.75 * hm);   /* まばらな粒子のつくる管の半径（描く格子で見落とさない太さ） */
    /* まばらな粒子（水の流れ・しぶき）は、粒子の密度からも面をつくる（流れの太さが、水の量どおりになる） */
    const RD = 1.5 * H, RD2 = RD * RD, rcd = Math.ceil(RD / hm), D0 = 8 / (H * H * H) * 0.638 * RD * RD * RD;
    let Sd = null;
    const dsplat = (X, Y, Z) => {
      if (!Sd) Sd = new Float32Array(NN);
      const fx = (X - OX) / hm, fy = (Y - OY) / hm, fz = (Z - OZ) / hm;
      for (let k = Math.max(0, Math.floor(fz) - rcd + 1); k <= Math.min(mz, Math.floor(fz) + rcd); k++) for (let j = Math.max(0, Math.floor(fy) - rcd + 1); j <= Math.min(my, Math.floor(fy) + rcd); j++) for (let i = Math.max(0, Math.floor(fx) - rcd + 1); i <= Math.min(mx, Math.floor(fx) + rcd); i++) {
        const dx = (i - fx) * hm, dy = (j - fy) * hm, dz = (k - fz) * hm, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= RD2) continue;
        const s = 1 - d2 / RD2; Sd[i + NX * (j + NY * k)] += s * s * s;
      }
    };
    const splat = (X, Y, Z) => {
      const fx = (X - OX) / hm, fy = (Y - OY) / hm, fz = (Z - OZ) / hm, R2 = RR2;
      for (let k = Math.max(0, Math.floor(fz) - rc + 1); k <= Math.min(mz, Math.floor(fz) + rc); k++) for (let j = Math.max(0, Math.floor(fy) - rc + 1); j <= Math.min(my, Math.floor(fy) + rc); j++) for (let i = Math.max(0, Math.floor(fx) - rc + 1); i <= Math.min(mx, Math.floor(fx) + rc); i++) {
        const dx = (i - fx) * hm, dy = (j - fy) * hm, dz = (k - fz) * hm, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= R2) continue;
        const s = 1 - d2 / R2, wt = s * s * s, q = i + NX * (j + NY * k);
        Sx[q] += wt * X; Sy[q] += wt * Y; Sz[q] += wt * Z; Sw[q] += wt; if (spNow) Ssp[q] += wt;
      }
    };
    const xs = [0, 0], ys = [0, 0], zs = [0, 0];
    const EX0 = TX0 - H, EX1 = TX1 + H, EZ0 = TZ0 - H, EZ1 = TZ1 + H;
    for (let n = 0; n < np; n++) {
      const x = px[n], y = py[n], z = pz[n];
      let nxs = 1, nys = 1, nzs = 1; xs[0] = x; ys[0] = y; zs[0] = z;
      if (!WL || inTank(x, y, z)) {
        if (x - TX0 < R) xs[nxs++] = 2 * TX0 - x; else if (TX1 - x < R) xs[nxs++] = 2 * TX1 - x;
        if (z - TZ0 < R) zs[nzs++] = 2 * TZ0 - z; else if (TZ1 - z < R) zs[nzs++] = 2 * TZ1 - z;
      }
      if (y - Y0 < R) ys[nys++] = 2 * Y0 - y;
      /* まばらな粒子：まわり 27 セルの粒子数が 100 以下。そのうち、ひとつだけ飛んでいるしぶき（6 個以下）は太らせない（小さな四角いかたまりに見えるため） */
      const ns = sparse(x, y, z), sp = ns <= 100, fast = vx[n] * vx[n] + vy[n] * vy[n] + vz[n] * vz[n] > 2.25;
      /* 太らせて描くのは、速く動く水の流れ（1.5 m/s 以上、まわりにも粒子がある）だけ。床の上の薄い水やしぶきを太らせると、四角いかたまりに見える */
      spNow = sp && ns > 6 && fast && !((!WL || inTank(x, y, z)) && hsAt(x, z) > y); if (sp) { rc = Math.ceil(RB / hm); RR2 = RB2; if (spNow) dsplat(x, y, z); }   /* たまった水の中にもぐった粒は太らせない */
      for (let a = 0; a < nxs; a++) for (let b2 = 0; b2 < nys; b2++) for (let c = 0; c < nzs; c++) splat(xs[a], ys[b2], zs[c]);
      if (sp) { rc = Math.ceil(R / hm); RR2 = R2; }
    }
    /* 水に囲まれた空気（水の中の泡）：上の空気とつながっていない空気のセル。描くときは水として扱う（水の中に変なかたまりの面が見えないように） */
    const ENC = new Uint8Array(N);
    {
      const seen = new Uint8Array(N), st = [];
      const push = c => { if (!seen[c] && T[c] === 0) { seen[c] = 1; st.push(c); } };
      for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) push(ID(i, ny - 1, k));
      if (o.open) for (let j = 0; j < ny; j++) { for (let k = 0; k < nz; k++) { push(ID(0, j, k)); push(ID(nx - 1, j, k)); } for (let i = 0; i < nx; i++) { push(ID(i, j, 0)); push(ID(i, j, nz - 1)); } }
      while (st.length) { const c = st.pop(), i = c % nx, j = ((c / nx) | 0) % ny, k = (c / (nx * ny)) | 0;
        if (i > 0) push(c - 1); if (i < nx - 1) push(c + 1); if (j > 0) push(c - nx); if (j < ny - 1) push(c + nx); if (k > 0) push(c - nx * ny); if (k < nz - 1) push(c + nx * ny); }
      for (let c = 0; c < N; c++) if (T[c] === 0 && !seen[c]) ENC[c] = 1;
    }
    for (let k = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const q = i + NX * (j + NY * k);
      { const ci = Math.floor((OX + i * hm - X0) * iH), cj = Math.floor((OY + j * hm - Y0) * iH), ck = Math.floor((OZ + k * hm - Z0) * iH);
        if (ci >= 0 && ci < nx && cj >= 0 && cj < ny && ck >= 0 && ck < nz) {
          /* 水槽の壁があるときは、水槽の中だけ（外を流れ落ちる水は、粒子のとおりに描く。外まで水槽の形の水のかたまりにしない） */
          const xq = OX + i * hm, zq = OZ + k * hm, inQ = !WL || (xq > TX0 - 0.5 * H && xq < TX1 + 0.5 * H && zq > TZ0 - 0.5 * H && zq < TZ1 + 0.5 * H);
          if (inQ && ENC[ID(ci, cj, ck)]) { F[q] = -0.5 * hm; continue; }
          /* たまった水の水面より十分下（格子 1.5 目以上）で、物体の中でない所は水の中（飛びこんだ水がつくる、水の中の変な面を描かない） */
          if (inQ && T[ID(ci, cj, ck)] !== 2 && OY + j * hm < hsAt(OX + i * hm, OZ + k * hm) - 1.5 * H) { F[q] = -0.5 * hm; continue; }
        } }
      if (Sw[q] > 1e-9) { const x = OX + i * hm, y = OY + j * hm, z = OZ + k * hm; F[q] = Math.hypot(x - Sx[q] / Sw[q], y - Sy[q] / Sw[q], z - Sz[q] / Sw[q]) - (rr + (rrS - rr) * Ssp[q] / Sw[q]); }
      else F[q] = R;
      if (Sd && Sd[q] > 0) F[q] = Math.min(F[q], (0.5 - Sd[q] / D0) * 2 * H);
      if (!Number.isFinite(F[q])) F[q] = hm;   /* 求まらなかった所は水の外 */
      /* 水槽の壁の中（外側の半分）の節点は、外を流れる水にとっては水の外（外の水の面は壁の手前で閉じる。壁の面に平たい切れはしが出ないように） */
      if (WL) { const xq = OX + i * hm, yq = OY + j * hm, zq = OZ + k * hm;
        if (yq < TYT && xq > EX0 && xq < EX1 && zq > EZ0 && zq < EZ1 && !(xq > TX0 - 0.5 * H && xq < TX1 + 0.5 * H && zq > TZ0 - 0.5 * H && zq < TZ1 + 0.5 * H)) { F[q] = Math.max(F[q], 1e-4); continue; } }
      /* まわりがすべて水（または物体・壁）のセルの中は、必ず水の中にする（粒子のならび方のむらで、水の中に泡のような面ができないように） */
      if (F[q] > -0.5 * hm) {
        const ci = Math.floor((OX + i * hm - X0) * iH), cj = Math.floor((OY + j * hm - Y0) * iH), ck = Math.floor((OZ + k * hm - Z0) * iH);
        if (ci >= 0 && ci < nx && cj >= 0 && cj < ny && ck >= 0 && ck < nz && T[ID(ci, cj, ck)] === 1) {
          const ok = (a, b2, c) => a < 0 || a >= nx || b2 < 0 || c < 0 || c >= nz || (b2 < ny && T[ID(a, b2, c)] !== 0);
          if (cj + 1 < ny && ok(ci - 1, cj, ck) && ok(ci + 1, cj, ck) && ok(ci, cj - 1, ck) && T[ID(ci, cj + 1, ck)] !== 0 && ok(ci, cj, ck - 1) && ok(ci, cj, ck + 1)) F[q] = Math.min(F[q], -0.5 * hm);
        }
      }
      /* いちばん外の節点（壁の外）は水の外にして、面を閉じる。頂点はあとで壁の位置にそろえる */
      if (i === 0 || i === mx || k === 0 || k === mz || j === my || j === 0) F[q] = Math.max(F[q], 1e-4);
    }
    /* 各節点の勾配（法線用）を先に求める */
    const GX = new Float32Array(NN), GY = new Float32Array(NN), GZ = new Float32Array(NN);
    for (let k = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const q = i + NX * (j + NY * k);
      const xm = i > 0 ? q - 1 : q, xp = i < mx ? q + 1 : q, ym = j > 0 ? q - NX : q, yp = j < my ? q + NX : q, zm = k > 0 ? q - NX * NY : q, zp = k < mz ? q + NX * NY : q;
      GX[q] = F[xp] - F[xm]; GY[q] = F[yp] - F[ym]; GZ[q] = F[zp] - F[zm];
    }
    let cap2 = 1 << 16, P2 = new Float32Array(cap2 * 3), N2 = new Float32Array(cap2 * 3), nv2 = 0;
    const V = new Float64Array(6 * 4); /* 作業用：最大 4 頂点 × (位置3＋勾配3) */
    const TET = [0, 5, 1, 6, 0, 1, 2, 6, 0, 2, 3, 6, 0, 3, 7, 6, 0, 7, 4, 6, 0, 4, 5, 6];
    const COi = [0, 1, 1, 0, 0, 1, 1, 0], COj = [0, 0, 1, 1, 0, 0, 1, 1], COk = [0, 0, 0, 0, 1, 1, 1, 1];
    const cq = new Int32Array(8), cv = new Float64Array(8);
    const sxy = NX * NY;
    const put = (slot, a, b2) => { const t = cv[a] / (cv[a] - cv[b2]), qa = cq[a], qb = cq[b2];
      const ia = qa % NX, ja = ((qa / NX) | 0) % NY, ka = (qa / sxy) | 0, ib = qb % NX, jb = ((qb / NX) | 0) % NY, kb = (qb / sxy) | 0;
      const o2 = slot * 6;
      let exw = 0, X = Math.min(XE, Math.max(X0, OX + (ia + t * (ib - ia)) * hm)), Y = Math.max(Y0, OY + (ja + t * (jb - ja)) * hm), Z = Math.min(ZE, Math.max(Z0, OZ + (ka + t * (kb - ka)) * hm));
      if (WL && Y < TYT) {   /* 水槽の中の水の面は、壁の内側の面より外に出さない（水の側の格子点が壁の内側寄りにあるとき） */
        const qi = cv[a] < 0 ? qa : qb, xi = OX + (qi % NX) * hm, zi = OZ + ((qi / sxy) | 0) * hm, b5 = 0.5 * H;
        if (xi > TX0 - b5 && xi < TX1 + b5 && zi > TZ0 - b5 && zi < TZ1 + b5) { if (X < TX0) X = TX0; else if (X > TX1) X = TX1; if (Z < TZ0) Z = TZ0; else if (Z > TZ1) Z = TZ1; }
      }
      V[o2] = X; V[o2 + 1] = Y; V[o2 + 2] = Z;
      V[o2 + 3] = GX[qa] + t * (GX[qb] - GX[qa]); V[o2 + 4] = GY[qa] + t * (GY[qb] - GY[qa]); V[o2 + 5] = GZ[qa] + t * (GZ[qb] - GZ[qa]);
      /* 壁・底の面にくっついた頂点の印（その面にのる三角形は描かず、壁の面は別に 1 枚で描く。重なった面が濃い帯に見えないように） */
      const e = 1e-6 * hm;
      const inT = !WL || V[o2 + 1] < TYT;
      WB[slot] = inT ? (Math.abs(V[o2] - TX0) < e ? 1 : 0) | (Math.abs(V[o2] - TX1) < e ? 2 : 0) | (Math.abs(V[o2 + 2] - TZ0) < e ? 4 : 0) | (Math.abs(V[o2 + 2] - TZ1) < e ? 8 : 0) | (V[o2 + 1] <= Y0 + e ? 16 : 0) | exw : 0; };
    if (!o.open) surfaceHeights();
    const WB = new Uint8Array(4);
    const tri = (A, B, C) => {
      if (WB[A] && WB[B] && WB[C]) return;
      if (!o.open) {
        /* 水槽の壁・底のすぐ近くの、上を向いていない面（壁ぞいの角の丸み）は描かない。壁の面は別に 1 枚で描く */
        const a3 = A * 6, b3 = B * 6, c3 = C * 6, cx = (V[a3] + V[b3] + V[c3]) / 3, cy = (V[a3 + 1] + V[b3 + 1] + V[c3 + 1]) / 3, cz = (V[a3 + 2] + V[b3 + 2] + V[c3 + 2]) / 3;
        const inside = !WL || (cx >= TX0 - 1e-6 && cx <= TX1 + 1e-6 && cz >= TZ0 - 1e-6 && cz <= TZ1 + 1e-6 && cy < TYT);
        const near = inside && Math.min(cx - TX0, TX1 - cx, cz - TZ0, TZ1 - cz, cy - Y0) < 1.2 * hm;
        if (near) { const gx = V[a3 + 3] + V[b3 + 3] + V[c3 + 3], gy = V[a3 + 4] + V[b3 + 4] + V[c3 + 4], gz = V[a3 + 5] + V[b3 + 5] + V[c3 + 5], gl = Math.hypot(gx, gy, gz) || 1; if (gy / gl < 0.5) return;
          if (hsAt(cx, cz) > cy + 1.5 * hm) return; }   /* 壁・底のすぐ近くで、まだ上に水がある所の面（水面ではない）も描かない */
      }
      if (nv2 + 3 > cap2) { cap2 *= 2; const p2 = new Float32Array(cap2 * 3), n2 = new Float32Array(cap2 * 3); p2.set(P2); n2.set(N2); P2 = p2; N2 = n2; }
      /* 向き：三角形の法線が ∇F（水の外向き）と同じ向きになるように */
      const a = A * 6, b2 = B * 6, c = C * 6;
      const e1x = V[b2] - V[a], e1y = V[b2 + 1] - V[a + 1], e1z = V[b2 + 2] - V[a + 2], e2x = V[c] - V[a], e2y = V[c + 1] - V[a + 1], e2z = V[c + 2] - V[a + 2];
      const nx2 = e1y * e2z - e1z * e2y, ny2 = e1z * e2x - e1x * e2z, nz2 = e1x * e2y - e1y * e2x;
      const flip = nx2 * (V[a + 3] + V[b2 + 3] + V[c + 3]) + ny2 * (V[a + 4] + V[b2 + 4] + V[c + 4]) + nz2 * (V[a + 5] + V[b2 + 5] + V[c + 5]) < 0;
      const ord = flip ? [a, c, b2] : [a, b2, c];
      for (const o2 of ord) { const l = Math.hypot(V[o2 + 3], V[o2 + 4], V[o2 + 5]) || 1; P2[3 * nv2] = V[o2]; P2[3 * nv2 + 1] = V[o2 + 1]; P2[3 * nv2 + 2] = V[o2 + 2]; N2[3 * nv2] = V[o2 + 3] / l; N2[3 * nv2 + 1] = V[o2 + 4] / l; N2[3 * nv2 + 2] = V[o2 + 5] / l; nv2++; }
    };
    for (let k = 0; k < mz; k++) for (let j = 0; j < my; j++) for (let i = 0; i < mx; i++) {
      let neg = 0;
      for (let c = 0; c < 8; c++) { const q = (i + COi[c]) + NX * ((j + COj[c]) + NY * (k + COk[c])); cq[c] = q; cv[c] = F[q]; if (F[q] < 0) neg++; }
      if (!neg || neg === 8) continue;
      for (let t = 0; t < 24; t += 4) {
        const a = TET[t], b2 = TET[t + 1], c = TET[t + 2], d = TET[t + 3];
        const ia = cv[a] < 0, ib = cv[b2] < 0, ic = cv[c] < 0, id = cv[d] < 0, ni = ia + ib + ic + id;
        if (ni === 0 || ni === 4) continue;
        const ins = [], out = []; (ia ? ins : out).push(a); (ib ? ins : out).push(b2); (ic ? ins : out).push(c); (id ? ins : out).push(d);
        if (ni === 1) { put(0, ins[0], out[0]); put(1, ins[0], out[1]); put(2, ins[0], out[2]); tri(0, 1, 2); }
        else if (ni === 3) { put(0, out[0], ins[0]); put(1, out[0], ins[1]); put(2, out[0], ins[2]); tri(0, 1, 2); }
        else { put(0, ins[0], out[0]); put(1, ins[0], out[1]); put(2, ins[1], out[1]); put(3, ins[1], out[0]); tri(0, 1, 2); tri(0, 2, 3); }
      }
    }
    /* 水槽の壁ぎわの水の面（たまった水の水面の高さまで）。囲まれていない場所の流体には描かない */
    if (!o.open) {
      surfaceHeights();
      const ci0 = WL ? WL.ci0 : 0, ck0 = WL ? WL.ck0 : 0, ci1 = WL ? WL.ci1 : nx, ck1 = WL ? WL.ck1 : nz;
      const hcol = (i, k) => { i = Math.min(ci1 - 1, Math.max(ci0, i)); k = Math.min(ck1 - 1, Math.max(ck0, k)); const q = i + nx * k; return HSok[q] ? Math.min(Math.min(Y0 + ny * H, TYT), HS[q]) : NaN; };
      const edgeH = (a, b2) => { const v1 = a, v2 = b2; return Number.isFinite(v1) && Number.isFinite(v2) ? 0.5 * (v1 + v2) : Number.isFinite(v1) ? v1 : v2; };
      const quad = (p0, p1, p2, p3, nx2, ny2, nz2) => {
        const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], wx2 = p2[0] - p0[0], wy2 = p2[1] - p0[1], wz2 = p2[2] - p0[2];
        if ((uy * wz2 - uz * wy2) * nx2 + (uz * wx2 - ux * wz2) * ny2 + (ux * wy2 - uy * wx2) * nz2 < 0) { const q = p1; p1 = p3; p3 = q; }
        for (const P of [p0, p1, p2, p0, p2, p3]) { if (nv2 + 1 > cap2) { cap2 *= 2; const q2 = new Float32Array(cap2 * 3), n2 = new Float32Array(cap2 * 3); q2.set(P2); n2.set(N2); P2 = q2; N2 = n2; } P2[3 * nv2] = P[0]; P2[3 * nv2 + 1] = P[1]; P2[3 * nv2 + 2] = P[2]; N2[3 * nv2] = nx2; N2[3 * nv2 + 1] = ny2; N2[3 * nv2 + 2] = nz2; nv2++; }
      };
      const wall = (n, get, mk, nrm) => {
        for (let s2 = 0; s2 < n; s2++) {
          const c = get(s2); if (!Number.isFinite(c)) continue;
          const hl = edgeH(get(s2 - 1), c), hr = edgeH(c, get(s2 + 1));
          if (!(hl > Y0 + 1e-3) && !(hr > Y0 + 1e-3)) continue;
          const [a0, a1] = mk(s2), [b0, b1] = mk(s2 + 1);
          quad([a0, Y0, a1], [b0, Y0, b1], [b0, Math.max(Y0, hr), b1], [a0, Math.max(Y0, hl), a1], ...nrm);
        }
      };
      const g = (fn, n) => s2 => (s2 < 0 || s2 >= n ? NaN : fn(s2));
      const mI = ci1 - ci0, mK = ck1 - ck0;
      wall(mK, g(k => hcol(ci0, ck0 + k), mK), k => [TX0, TZ0 + k * H], [-1, 0, 0]);
      wall(mK, g(k => hcol(ci1 - 1, ck0 + k), mK), k => [TX1, TZ0 + k * H], [1, 0, 0]);
      wall(mI, g(i => hcol(ci0 + i, ck1 - 1), mI), i => [TX0 + i * H, TZ1], [0, 0, 1]);
      wall(mI, g(i => hcol(ci0 + i, ck0), mI), i => [TX0 + i * H, TZ0], [0, 0, -1]);
    }
    /* 数でない値の頂点をふくむ三角形は捨てる（描けなくなるのを防ぐ） */
    let o3 = 0;
    for (let q = 0; q < nv2; q += 3) {
      let ok = true; for (let m = 9 * (q / 3); m < 9 * (q / 3) + 9; m++) if (!Number.isFinite(P2[m])) { ok = false; break; }
      if (!ok) continue;
      for (let m = 0; m < 9; m++) { const nn = N2[9 * (q / 3) + m]; P2[o3 + m] = P2[9 * (q / 3) + m]; N2[o3 + m] = Number.isFinite(nn) ? nn : 0; }
      o3 += 9;
    }
    return { pos: P2.slice(0, o3), nor: N2.slice(0, o3) };
  }

  /* ---------- 調べるための値 ---------- */
  function info() {
    let nf = 0; for (let c = 0; c < N; c++) if (T[c] === 1) nf++;
    return { nx, ny, nz, H, np, nf, V0, mP, heat: ST.heat, E: ST.E, t: ST.t, cg: ST.cg, nsub: ST.nsub, vh: ST.vh, qh: ST.qh };
  }
  /* 水の体積：水面の高さ（列ごと）から求める（物体の下の水も入る） */
  function volume() {
    surfaceHeights();
    let V = 0;
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
      let col = 0;
      for (let j = 0; j < ny; j++) { const c = ID(i, j, k); if (T[c] === 1) { const fr = phi[c] < 0 ? 1 : 0; col += fr; } }
      V += col * H * H * H;
    }
    return V;
  }
  function pressureAt(x, y, z) { const i = Math.min(nx - 1, Math.max(0, ((x - X0) * iH) | 0)), j = Math.min(ny - 1, Math.max(0, ((y - Y0) * iH) | 0)), k = Math.min(nz - 1, Math.max(0, ((z - Z0) * iH) | 0)); return P[ID(i, j, k)]; }
  function meanSurface() { surfaceHeights(); let s = 0, n = 0; for (let q = 0; q < nx * nz; q++) if (HSok[q] === 1) { if (WL) { const i = q % nx, k = (q / nx) | 0; if (i < WL.ci0 || i >= WL.ci1 || k < WL.ck0 || k >= WL.ck1) continue; } s += HS[q]; n++; } return n ? s / n : NaN; }
  function surfaceAt(x, z) { return hsAt(x, z); }
  function particles() { return { n: np, x: px.subarray(0, np), y: py.subarray(0, np), z: pz.subarray(0, np), vx: vx.subarray(0, np), vy: vy.subarray(0, np), vz: vz.subarray(0, np) }; }
  function energies() { let K = 0, U = 0; for (let n = 0; n < np; n++) { K += vx[n] * vx[n] + vy[n] * vy[n] + vz[n] * vz[n]; U += py[n]; } return { K: 0.5 * mP * K, U: mP * G * U, heat: ST.heat }; }
  /* 水面の高さと流れによる圧力の場（物体の力を、物体の今の位置で求めなおすため） */
  function field() { return { X0, Y0, Z0, H, nx, ny, nz, rho: RHO, g: G, HS: HS.slice(), HSok: HSok.slice(), Pd: PdOk ? PdAvg.slice() : Pd.slice(), T: T.slice() }; }
  return { inject, spill, field, setBodies, fill, step, surface, info, volume, pressureAt, meanSurface, surfaceAt, particles, energies, get bodies() { return bodies; }, cfg: { nx, ny, nz, H, X0, Y0, Z0 } };
}

/* ===== 物体が水から受ける力を、物体の「今の」位置・向きで求める（水面の高さと流れの圧力は、最後に計算した水のもの）=====
   静水圧の部分（浮力・復元のトルク）が物体の動きに遅れずについてくるので、浮いた物体の揺れが正しく減っていく。 */
function flMat(q) { const [x, y, z, w2] = q; return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w2), 2 * (x * z + y * w2), 2 * (x * y + z * w2), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w2), 2 * (x * z - y * w2), 2 * (y * z + x * w2), 1 - 2 * (x * x + y * y)]; }
function flSamples(b) {
  const S = [];
  if (b.shape === 'box') {
    const hh = [b.hx, b.hy, b.hz], n = 9;
    for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
      const a1 = (ax + 1) % 3, a2 = (ax + 2) % 3, dA = (2 * hh[a1] / n) * (2 * hh[a2] / n);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const p = [0, 0, 0], nn = [0, 0, 0]; p[ax] = sg * hh[ax]; p[a1] = -hh[a1] + (i + 0.5) * 2 * hh[a1] / n; p[a2] = -hh[a2] + (j + 0.5) * 2 * hh[a2] / n; nn[ax] = sg; S.push(p[0], p[1], p[2], nn[0], nn[1], nn[2], dA); }
    }
  } else if (b.shape === 'cyl') {
    const nr = 36, nh = 10, dA = (2 * Math.PI * b.r / nr) * (2 * b.hl / nh);
    for (let i = 0; i < nr; i++) for (let j = 0; j < nh; j++) { const a = (i + 0.5) / nr * 2 * Math.PI, c = Math.cos(a), s2 = Math.sin(a); S.push(b.r * c, b.r * s2, -b.hl + (j + 0.5) * 2 * b.hl / nh, c, s2, 0, dA); }
    const nring = 6;
    for (const sg of [-1, 1]) for (let i = 0; i < nring; i++) { const r0 = i / nring * b.r, r1 = (i + 1) / nring * b.r, m = Math.max(6, Math.round(6 * (i + 1))), dA2 = Math.PI * (r1 * r1 - r0 * r0) / m; for (let k = 0; k < m; k++) { const a = (k + 0.5) / m * 2 * Math.PI, rr = (r0 + r1) / 2; S.push(rr * Math.cos(a), rr * Math.sin(a), sg * b.hl, 0, 0, sg, dA2); } }
  } else {
    const n = 400, dA = 4 * Math.PI * b.r * b.r / n, ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 2, rr = Math.sqrt(1 - y * y), a = i * ga; const x = Math.cos(a) * rr, z = Math.sin(a) * rr; S.push(b.r * x, b.r * y, b.r * z, x, y, z, dA); }
  }
  return new Float32Array(S);
}
/* fd：field() の結果。b：{ shape, x,y,z, q, hx,hy,hz, r, hl }。S：flSamples(b)。返す値：{ F, T }（T は物体の中心のまわり）、水にふれていなければ null */
function flForce(fd, b, S) {
  const { X0, Y0, Z0, H, nx, ny, nz, rho, g, HS, HSok, Pd } = fd, TT = fd.T, iH = 1 / H;
  const R = (b.shape === 'box' ? Math.hypot(b.hx, b.hy, b.hz) : b.shape === 'cyl' ? Math.hypot(b.r, b.hl) : b.r);
  if (!(b.x + R > X0 && b.x - R < X0 + nx * H && b.z + R > Z0 && b.z - R < Z0 + nz * H && b.y - R < Y0 + ny * H)) return null;
  const hsAt = (x, z) => {
    let fx = (x - X0) * iH - 0.5, fz = (z - Z0) * iH - 0.5; fx = Math.min(Math.max(fx, 0), nx - 1.0001); fz = Math.min(Math.max(fz, 0), nz - 1.0001);
    const i = fx | 0, k = fz | 0, a = fx - i, c = fz - k;
    let s = 0, ws = 0;
    const add = (ii, kk, wgt) => { const q = ii + nx * kk; if (HSok[q]) { s += HS[q] * wgt; ws += wgt; } };
    add(i, k, (1 - a) * (1 - c)); add(i + 1, k, a * (1 - c)); add(i, k + 1, (1 - a) * c); add(i + 1, k + 1, a * c);
    return ws > 1e-9 ? s / ws : -1e9;
  };
  const ID = (i, j, k) => i + nx * (j + ny * k);
  const cellT = (T, x, y, z) => { const i = Math.floor((x - X0) * iH), j = Math.floor((y - Y0) * iH), k = Math.floor((z - Z0) * iH); if (i < 0 || i >= nx || k < 0 || k >= nz || j < 0) return 3; if (j >= ny) return 0; return T[ID(i, j, k)]; };
  /* 面の外側（0.75 目、物体のセルなら 1.5 目先）が水か。範囲の外（壁の向こう）は、水があるとみなす */
  const wetOut = (T, x, y, z, a, b2, c) => { let q = cellT(T, x + a * 0.75 * H, y + b2 * 0.75 * H, z + c * 0.75 * H); if (q === 2) q = cellT(T, x + a * 1.5 * H, y + b2 * 1.5 * H, z + c * 1.5 * H); return q === 1 || q === 3; };
  const pdAt = (x, y, z) => {
    let fx = (x - X0) * iH - 0.5, fy = (y - Y0) * iH - 0.5, fz = (z - Z0) * iH - 0.5;
    fx = Math.min(Math.max(fx, 0), nx - 1.0001); fy = Math.min(Math.max(fy, 0), ny - 1.0001); fz = Math.min(Math.max(fz, 0), nz - 1.0001);
    const i = fx | 0, j = fy | 0, k = fz | 0, a = fx - i, b2 = fy - j, c = fz - k, A = Pd;
    return (1 - a) * (1 - b2) * (1 - c) * A[ID(i, j, k)] + a * (1 - b2) * (1 - c) * A[ID(i + 1, j, k)] + (1 - a) * b2 * (1 - c) * A[ID(i, j + 1, k)] + a * b2 * (1 - c) * A[ID(i + 1, j + 1, k)]
      + (1 - a) * (1 - b2) * c * A[ID(i, j, k + 1)] + a * (1 - b2) * c * A[ID(i + 1, j, k + 1)] + (1 - a) * b2 * c * A[ID(i, j + 1, k + 1)] + a * b2 * c * A[ID(i + 1, j + 1, k + 1)];
  };
  const M = flMat(b.q || [0, 0, 0, 1]), F = [0, 0, 0], T = [0, 0, 0], Fd = [0, 0, 0], Td = [0, 0, 0]; let wet = false, Vw = 0;
  for (let t = 0; t < S.length; t += 7) {
    const lx = S[t], ly = S[t + 1], lz = S[t + 2], ax = S[t + 3], ay = S[t + 4], az = S[t + 5], dA = S[t + 6];
    const r0 = M[0] * lx + M[1] * ly + M[2] * lz, r1 = M[3] * lx + M[4] * ly + M[5] * lz, r2 = M[6] * lx + M[7] * ly + M[8] * lz;
    /* 計算の範囲から少し外にある点（水槽の壁ぎわ：格子は壁の内側にそろえてある）は、範囲の端の値を使う。
       ただし範囲から格子 1 目以上はなれた点は、水にふれていないとする */
    const x0 = b.x + r0, y = b.y + r1, z0 = b.z + r2;
    if (x0 < X0 - H || x0 > X0 + nx * H + H || z0 < Z0 - H || z0 > Z0 + nz * H + H || y < Y0 - 1e-6) continue;
    const x = Math.min(X0 + nx * H, Math.max(X0, x0)), z = Math.min(Z0 + nz * H, Math.max(Z0, z0));
    const hs = hsAt(x, z);
    const n0 = M[0] * ax + M[1] * ay + M[2] * az, n1 = M[3] * ax + M[4] * ay + M[5] * az, n2 = M[6] * ax + M[7] * ay + M[8] * az;
    /* 面のすぐ外側に水があるときだけ、水から押される（上に水がのっているだけの物体が、下から浮力を受けないように） */
    if (TT && !wetOut(TT, x, y, z, n0, n1, n2)) continue;
    let p;
    let ph = 0;
    if (hs > y) { Vw += (y - hs) * n1 * dA; ph = rho * g * (hs - y); p = ph + pdAt(x, y, z); }   /* たまった水の中：静水圧＋流れの圧力（Vw はガウスの定理で水面より下の体積） */
    else if (TT) p = pdAt(x, y, z);   /* たまった水の外（水の流れが当たる所など）：流れの圧力だけ */
    else continue;
    wet = true;
    if (p <= 0) continue;   /* 水は引っぱらない */
    const fx = -p * n0 * dA, fy = -p * n1 * dA, fz = -p * n2 * dA;
    F[0] += fx; F[1] += fy; F[2] += fz;
    T[0] += r1 * fz - r2 * fy; T[1] += r2 * fx - r0 * fz; T[2] += r0 * fy - r1 * fx;
    /* そのうち流れによる圧力の分（静水圧をこえる分） */
    const pd = p - Math.min(ph, p), gx = -pd * n0 * dA, gy = -pd * n1 * dA, gz = -pd * n2 * dA;
    Fd[0] += gx; Fd[1] += gy; Fd[2] += gz; Td[0] += r1 * gz - r2 * gy; Td[1] += r2 * gx - r0 * gz; Td[2] += r0 * gy - r1 * gx;
  }
  if (!wet || !(Number.isFinite(F[0] + F[1] + F[2] + T[0] + T[1] + T[2] + Vw + Fd[0] + Fd[1] + Fd[2] + Td[0] + Td[1] + Td[2]))) return null;
  return { F, T, Fd, Td, Vw: Math.max(0, Vw) };
}

/* Worker の中の処理（同じものを、Worker が使えないとき・確かめるときはこの中で同期して使う） */
function flWorkerCore(post) {
  let S = [];
  const pack = (seq, dt, forces, ms, spills) => {
    const surf = [], tr = [], en = [], fields = [];
    for (const T of S) {
      const m = T.F.surface(1.5); surf.push({ id: T.id, pos: m.pos, nor: m.nor }); tr.push(m.pos.buffer, m.nor.buffer);
      const e = T.F.energies(), I = T.F.info();
      en.push({ id: T.id, K: e.K, U: e.U, heat: e.heat, np: I.np, V0: I.V0, h: I.H, lvl: T.F.meanSurface(), vh: I.vh || 0, qh: I.qh || 0 });
      const fd = T.F.field(); fields.push(fd); tr.push(fd.HS.buffer, fd.HSok.buffer, fd.Pd.buffer);
    }
    post({ seq, dt, forces, surf, en, ms, fields, spills: spills || [] }, tr);
  };
  return m => {
    try {
      const t0 = Date.now();
      if (m.type === 'init') { S = m.tanks.map(c => { const F = flCreate(c); F.setBodies(m.bodies); F.fill(c.lvl); return { id: c.id, F }; }); pack(m.seq, 0, [], Date.now() - t0); }
      else if (m.type === 'step') { const forces = [], spills = []; for (const T of S) { T.F.setBodies(m.bodies); const ij = m.inj && m.inj.find(q => q.id === T.id); if (ij) T.F.inject(ij.a); for (const f of T.F.step(m.dt)) forces.push(f); const sp = T.F.spill(); if (sp.length) spills.push({ id: T.id, a: sp }); } pack(m.seq, m.dt, forces, Date.now() - t0, spills); }
    } catch (err) { post({ seq: m.seq, error: String((err && err.stack) || err) }, []); }
  };
}
