/* ============================================================
   3D ラボ（運動と力・電場と磁場）
   2D ラボの計算を立体に広げたもの。three.js は開いたときにだけ読みこむ。
   すべてこの関数の中に閉じているので、2D ラボの関数と名前がぶつからない。
   ============================================================ */
async function L3D_mount(root, opt) {
  root.innerHTML = `<div class="sim lab l3d">
  <nav class="palette" id="palette" aria-label="部品と道具"></nav>
  <div class="stage-wrap">
    <div class="stage l3d-stage" id="stage">
      <div class="l3d-loading" id="loading">実験台を準備しています…</div>
      <span class="clock clock-over" id="clock"></span>
      <div class="l3d-toast" id="toast" role="status"></div>
    </div>
    <div class="stage-bar"><span class="stage-bar-l" id="hint"></span><span class="stage-bar-r">方眼の1マス ＝ 1 m</span></div>
    <p class="note l3d-note" id="note"></p>
  </div>
  <div class="transport" id="transport"></div>
  <aside class="panel" id="panel" aria-label="操作盤"></aside>
  <div class="dock">
    <section class="graph-sec"><div class="dock-head"><h2>グラフ</h2><span class="grow"></span><label>縦軸 <select class="sel" id="gQty" aria-label="グラフにする量"></select></label><button type="button" class="btn small" id="gAxBtn" aria-pressed="false" title="グラフの縦軸・横軸の範囲（目盛り）を数で決めます。空欄のところは自動です">目盛り</button></div><div class="graph"><canvas id="graph"></canvas></div><div class="dock-head" id="gAxRow" hidden style="margin-top:4px;flex-wrap:wrap;gap:6px 10px"><span>縦軸</span><input type="text" inputmode="decimal" class="numin" id="gAxY0" aria-label="縦軸の最小" style="width:6.5em"><span>〜</span><input type="text" inputmode="decimal" class="numin" id="gAxY1" aria-label="縦軸の最大" style="width:6.5em"><span style="margin-left:8px">時間</span><input type="text" inputmode="decimal" class="numin" id="gAxX0" aria-label="時間の最小" style="width:6.5em"><span>〜</span><input type="text" inputmode="decimal" class="numin" id="gAxX1" aria-label="時間の最大" style="width:6.5em"><button type="button" class="btn small quiet" id="gAxAuto">自動に戻す</button><span class="note" id="gAxMsg"></span></div></section>
    <section class="l3d-ecard" id="ecard"><div class="dock-head"><h2>エネルギー</h2><span class="grow"></span><span class="note" style="margin:0">単位 J。「−仕事」などは外からされた仕事</span></div><div class="graph"><canvas id="ebar"></canvas></div></section>
  </div>
</div>`;
  let THREE, OrbitControls, CSS2DRenderer, CSS2DObject;
  try {
    /* three.js 本体は URL で直接読みこむ（import map を使わないので、古い Safari でも動く）。付属の部品はこのページに入れてある */
    THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js');
    ({ OrbitControls } = l3dAddonOrbit(THREE));
    ({ CSS2DRenderer, CSS2DObject } = l3dAddonCss2d(THREE));
  } catch (e) {
    const ld = root.querySelector('#loading'); if (ld) ld.textContent = '3D の部品（three.js）を読みこめませんでした。インターネットにつながっているか確かめてください。';
    return { destroy() { root.innerHTML = ''; }, toJSON: () => null };
  }
  if (opt && opt.cancelled && opt.cancelled()) return null;
  let alive = true, rafId = 0;
  const _offs = [];
  const onWin = (t, f, o) => { window.addEventListener(t, f, o); _offs.push(() => window.removeEventListener(t, f, o)); };
  /* ---- 物理（2D ラボの計算を立体に） ---- */
