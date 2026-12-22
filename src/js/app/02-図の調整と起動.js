/* ---------- 実験史：図の縦横比（ステージの高さ）と、時代に合わない言葉の修正 ---------- */
(() => {
  const A = (id, wide, narrow, lo) => { if (SIMS[id]) SIMS[id].aspect = hvAspect(wide, narrow, lo); };
  A('H-faraday', 0.5, 0.75);
  A('H-fizeau', 0.62, 1.15);
  A('H-mm', 0.66, 1.1);
  A('H-hertz', 0.55, 0.9);
  A('H-xray', 0.62, 1.05);
  A('H-thomson', 0.58, 0.85);
  A('H-ballot', 0.46, 0.8);
  A('H-melde', 0.44, 0.8);
  A('H-prism', 0.62, 1.0);
  if (SIMS['H-faraday']) SIMS['H-faraday'].readNote = '誘導起電力 V ＝ −N ΔΦ／Δt。コイルの右向きに貫く磁束を正とします。検流計の針の振れる向きで、電流の向きがわかります。磁石が針を直接動かさないよう、検流計は長い導線で離れた台に置いてあります。';
  if (SIMS['H-melde']) SIMS['H-melde'].params = SIMS['H-melde'].params.map(q => q.key === 'L' ? Object.assign({}, q, { label: 'おんさから滑車までの長さ' }) : q);
})();
/* 実験史で使う図はすべて、PC では高さを画面の 6 割ほどまでにする */
(() => {
  for (const id in HISTORY_MODS) {
    const m = HISTORY_MODS[id], d = typeof m.sim === 'string' ? SIMS[m.sim] : m.sim;
    if (typeof m.sim !== 'string' && d && !d.aspect && !String(d.draw).includes('hvBegin')) d.aspect = hvAspect(0.62, 1.0);
  }
})();

App.init();
