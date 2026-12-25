'use strict';
/* ============================================================
   画面の切り替え（目次・実験史・ラボ・各シミュ）
   ============================================================ */
const LOGO_SVG = '<svg class="logo-icon" viewBox="0 0 34 34" aria-hidden="true"><rect x="1.5" y="1.5" width="31" height="31" rx="9" fill="var(--f-toc)" stroke="var(--edge)" stroke-width="2.5"/><path d="M6 27C10 9 18 6 27 20" fill="none" stroke="var(--on-accent)" stroke-width="2.4" stroke-dasharray="0.1 4.2" stroke-linecap="round"/><circle cx="27" cy="20" r="4.2" fill="var(--f-energy)" stroke="var(--edge)" stroke-width="2.2"/></svg>';
const LAB_MODES = [
  { hash: 'lab', sim: 'LAB', label: '運動と力・電場と磁場', short: '運動と力', title: 'ラボ', icon: '<circle cx="6" cy="12" r="4" fill="currentColor"/><path d="M11 12c3 0 4-7 7-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    lead: '部品やコースを実験台に置き、重力・電場・磁場を自由に組み合わせて実験します。左で部品を選んで実験台をクリック（曲線はなぞる）すると置けます。糸は滑車にかけられ、水槽に入れた物体は浮力を受けます。ピンで物体どうしをつなげ（台車の車輪も同じしくみ）、球・箱・円柱は中空にして中に物を入れられます。軽い棒や糸は、選ぶと重さのある棒・鎖に変えられます。柔らかい物体（ゴムまり）や、通過時刻を測る光電門も置けます。環境では、速さの 2 乗に比例する空気抵抗も選べます。物体にはたらく力（重力・垂直抗力・摩擦力・張力など）やストロボ写真も表示できます。置いた部品をクリックすると、右で値を変えられます。まちがえたら「元に戻す」（Ctrl+Z）、選んだ部品は Delete キーでも消せます。' },
  { hash: 'lab-circuit', sim: 'LABC', label: '電気回路', short: '電気回路', title: 'ラボ（電気回路）', icon: '<path d="M2 10h4M14 10h4" stroke="currentColor" stroke-width="2"/><rect x="6" y="6.5" width="8" height="7" rx="1" fill="none" stroke="currentColor" stroke-width="2"/>',
    lead: '格子の上に電池・抵抗器・豆電球・コンデンサー・コイル・ダイオード・LED・トランジスタなどを置いて、自由に回路を組みます。部品を選んで格子の辺をクリック（または点から点へドラッグ）すると置けます。導線は点から点へなぞって引きます。置いた部品をクリックすると、右で値を変えられ、電圧と電流がグラフに出ます。まちがえたら「元に戻す」（Ctrl+Z）、選んだ部品は Delete キーでも消せます。' },
  { hash: 'lab-optics', sim: 'LABO', label: '光（レンズ・鏡・プリズム）', short: '光', title: 'ラボ（光）', icon: '<path d="M10 2c4 4 4 12 0 16-4-4-4-12 0-16z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M1 7h8l9 6" fill="none" stroke="currentColor" stroke-width="1.4"/>',
    lead: '光源・レンズ・鏡・ガラスを台の上に置いて、光の進み方を調べます。左で物を選んで台をクリックすると置け、ドラッグで動かせます。選んだ物の横に出る ↻ をドラッグすると向きを変えられます（Q・E キーで 1° ずつ）。光線はスネルの法則で屈折し、臨界角をこえると全反射します。' },
  { hash: 'lab-wave', sim: 'LABW', label: '水面の波', short: '水面の波', title: 'ラボ（水面の波）', icon: '<circle cx="5" cy="10" r="2" fill="currentColor"/><path d="M9 4c3 3 3 9 0 12M13 2c4 4 4 12 0 16" fill="none" stroke="currentColor" stroke-width="1.6"/>',
    lead: '水槽を真上から見て、波源・波を出す棒・壁（すきま）・浅い所を自由に置き、干渉・回折・反射・屈折・ドップラー効果・衝撃波を観察します。水面の動きは波動方程式をその場で解いて描いています。観測点を置くと、その点の揺れがグラフに出ます。'},
  { hash: 'lab-gas', sim: 'LABG', label: '気体の分子', short: '気体の分子', title: 'ラボ（気体の分子）', icon: '<rect x="2.5" y="3.5" width="15" height="13" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="7" cy="8" r="1.6" fill="currentColor"/><circle cx="12.5" cy="7" r="1.6" fill="currentColor"/><circle cx="10" cy="12.5" r="1.6" fill="currentColor"/><circle cx="14" cy="12" r="1.2" fill="currentColor"/>',
    lead: '箱の中で分子を1つずつ動かして、気体の性質を調べます。分子を入れ、仕切り・温度を保つ板・ピストン・ふた（おもり）・温度計を置いて、ボイル・シャルルの法則、断熱変化、拡散、熱の伝わり方、ブラウン運動などを確かめられます。圧力と温度は、分子が壁にぶつかる様子と分子の速さからその場で求めています。' },
  { hash: 'lab-space', sim: 'LABS', label: '天体と万有引力', short: '天体', title: 'ラボ（天体と万有引力）', icon: '<ellipse cx="10" cy="10" rx="8.3" ry="4.8" fill="none" stroke="currentColor" stroke-width="1.5" transform="rotate(-28 10 10)"/><circle cx="6.6" cy="11.8" r="2.7" fill="currentColor"/><circle cx="16.4" cy="5.3" r="1.7" fill="currentColor"/>',
    lead: '恒星・惑星・衛星を置いて、万有引力だけで動かします。クリックすると円軌道の速さで、ドラッグすると速さと向きを決めて置けます。ケプラーの法則、人工衛星と宇宙速度、連星や 3 体の動き、スイングバイなどを調べられます。止めているときは、この先の道すじが点線で出ます。' },
  { hash: 'lab-fluid', sim: 'LABF', label: '流体（水と空気の流れ）', short: '流体', title: 'ラボ（流体）', icon: '<path d="M1 6c4-3 7 3 11 0s5-1 7 0M1 11c4-3 7 3 11 0s5-1 7 0M1 16c4-3 7 3 11 0s5-1 7 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    lead: '水路（風洞）を真上から見て、左から流れこむ水の中に円柱・角柱・板・翼・管のしぼり・壁を置き、流れのようすを調べます。流れは格子ボルツマン法でその場で計算しています。色で速さ・渦・圧力を表し、煙で流れの道すじが見えます。物体が受ける抗力・揚力や、観測点の速さと圧力がグラフに出ます。カルマン渦、翼の揚力と失速、連続の式とベルヌーイの定理などを確かめられます。' },
  { hash: 'lab-rad', sim: 'LABR', label: '放射線', short: '放射線', title: 'ラボ（放射線）', icon: '<circle cx="10" cy="10" r="2.2" fill="currentColor"/><path d="M10 2.5a7.5 7.5 0 0 1 6.5 3.75L12 8.8a2.6 2.6 0 0 0-2-1.2zM3.5 6.25A7.5 7.5 0 0 1 10 2.5v5.1a2.6 2.6 0 0 0-2 1.2zM10 17.5a7.5 7.5 0 0 1-6.5-3.75L8 11.2a2.6 2.6 0 0 0 2 1.2z" fill="currentColor" opacity=".9"/>',
    lead: '線源・紙・アルミニウム板・鉛板・金箔・磁場・電場・GM 計数管を置いて、α 線・β 線・γ 線の性質を調べます。透過力のちがい、磁場や電場での曲がり方、距離と計数の関係（逆 2 乗の法則）、半減期、ラザフォードの散乱実験、霧箱の飛跡を再現できます。' },
];
const App = {
  view: null,
  runner: null,
  cleanup: [],
  init() {
    try { const t = localStorage.getItem('physlab-theme'); if (t === 'dark' || t === 'light') Theme.set(t); } catch (e) { /* 保存できない環境 */ }
    try { if (localStorage.getItem('physlab-large') === '1') document.documentElement.classList.add('large'); } catch (e) { /* noop */ }
    Theme.refresh();
    if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { Theme.refresh(); App.syncThemeUI(); });
    this.buildBar();
    this.main = h('main', { class: 'wrap', id: 'main' });
    document.getElementById('app').append(this.bar, this.main);
    window.addEventListener('hashchange', () => this.route());
    this.route();
  },
  buildBar() {
    this.navLinks = {
      units: h('a', { href: '#units', 'data-nav': 'units', text: '目次' }),
      history: h('a', { href: '#history', 'data-nav': 'history', text: '実験史' }),
      lab: h('a', { href: '#lab', 'data-nav': 'lab', text: 'ラボ' }),
    };
    this.btnBoard = h('button', { type: 'button', class: 'btn small', title: '黒板のような暗い表示に切り替えます' , text: '黒板' });
    this.btnBoard.onclick = () => {
      const dark = Theme.isDark();
      Theme.set(dark ? 'light' : 'dark');
      try { localStorage.setItem('physlab-theme', dark ? 'light' : 'dark'); } catch (e) { /* noop */ }
      this.syncThemeUI();
    };
    this.btnLarge = h('button', { type: 'button', class: 'btn small', title: '授業で映すときに文字を大きくします', text: '文字を大きく' });
    this.btnLarge.onclick = () => {
      const on = document.documentElement.classList.toggle('large');
      try { localStorage.setItem('physlab-large', on ? '1' : '0'); } catch (e) { /* noop */ }
      this.syncThemeUI();
    };
    this.bar = h('header', { class: 'bar' },
      h('div', { class: 'bar-in' },
        h('a', { class: 'logo', href: '#units', 'aria-label': '物理実験帳 目次へ' },
          h('span', { html: LOGO_SVG }),
          h('span', { class: 'logo-words' }, h('span', { class: 'logo-mark', text: '物理実験帳' }), h('span', { class: 'logo-sub', text: '高校物理シミュレーション' }))),
        h('nav', { class: 'nav', 'aria-label': '主な画面' }, this.navLinks.units, this.navLinks.history, this.navLinks.lab),
        h('div', { class: 'bar-tools' }, this.btnBoard, this.btnLarge)));
    this.syncThemeUI();
  },
  syncThemeUI() {
    Theme.refresh();
    this.btnBoard.setAttribute('aria-pressed', String(Theme.isDark()));
    this.btnLarge.setAttribute('aria-pressed', String(document.documentElement.classList.contains('large')));
    for (const sw of document.querySelectorAll('[data-color]')) {
      const c = C(sw.getAttribute('data-color'));
      if (sw.classList.contains('dash')) sw.style.color = c; else sw.style.background = c;
    }
  },
  teardown() {
    if (this.runner) { this.runner.destroy(); this.runner = null; }
    for (const f of this.cleanup) try { f(); } catch (e) { /* noop */ }
    this.cleanup = [];
    this.main.innerHTML = '';
  },
  route() {
    const raw = location.hash.replace(/^#/, ''), qi = raw.indexOf('?');
    this.query = qi >= 0 ? raw.slice(qi + 1) : '';
    const tok = decodeURIComponent(qi >= 0 ? raw.slice(0, qi) : raw) || 'units';
    /* 同じラボを開いているときに、別の実験台のリンクを開いた：画面を作り直さずに入れかえる（「前の結果を重ねる」で比べられるように） */
    { const R = this.runner, M = LAB_MODES.find(m => m.hash === tok), q = /(?:^|&)c=([^&]+)/.exec(this.query);
      if (q && M && R && R.alive && R.def.id === M.sim && document.contains(R.root)) { lxDecode(decodeURIComponent(q[1])).then(got => { if (got.sim === R.def.id && R.alive) {
        const sel = R.s.sel; lxApply(R, got.data);
        /* 選んでいた部品が新しい実験台にもあれば、選んだままにする */
        const id = sel && (sel.id || sel), has = id && ['bodies', 'links', 'segs', 'curves', 'rails', 'tanks', 'objs', 'parts'].some(k => (R.s[k] || []).some(o => o.id === id));
        if (has) { R.s.sel = sel; LX_AD[R.def.id].refresh(R); }
        kitToast(R.s, 'リンクの実験台を開きました'); window.scrollTo(0, 0);
      } }).catch(() => {}); return; } }
    this.teardown();
    let page = 'units';
    this.field = 'toc';
    if (tok === 'history') { page = 'history'; this.field = 'hist'; }
    else if (tok === 'lab-3d' || LAB_MODES.some(m => m.hash === tok)) { page = 'lab'; this.field = 'lab'; }
    else if (UNITS[tok]) { const pl = unitPlace(tok); this.field = pl ? pl.part.field : 'toc'; }
    else if (/^H-\d\d$/.test(tok)) { page = 'history'; const m = HISTORY.find(x => x.id === tok), pl = m && unitPlace(m.unit); this.field = pl ? pl.part.field : 'hist'; }
    document.documentElement.setAttribute('data-field', this.field);
    Theme.refresh();
    if (tok === 'history') this.renderHistoryList();
    else if (tok === 'lab-3d') this.renderLab(LAB_MODES[0], true);
    else if (LAB_MODES.some(m => m.hash === tok)) this.renderLab(LAB_MODES.find(m => m.hash === tok));
    else if (UNITS[tok]) this.renderUnit(tok);
    else if (/^H-\d\d$/.test(tok)) this.renderHistory(tok);
    else this.renderHome();
    for (const [k, a] of Object.entries(this.navLinks)) { if (k === page) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
    window.scrollTo(0, 0);
    this.syncThemeUI();
    document.title = this.pageTitle || '物理実験帳';
  },

  /* ----- 目次 ----- */
  renderHome() {
    this.pageTitle = '物理実験帳';
    const all = Object.keys(UNITS);
    const ready = all.filter(id => unitSim(id)).length;
    const hready = HISTORY.filter(x => HISTORY_MODS[x.id]).length;
    const toc = h('div', { class: 'toc', id: 'toc' });
    const toToc = h('button', { type: 'button', class: 'sticker s-toc', html: `${ready}<small>単元</small>` });
    toToc.onclick = () => toc.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const demoBox = h('div', { class: 'demo-box' });
    const hero = h('section', { class: 'hero', 'aria-label': 'はじめに' },
      h('div', {},
        h('h1', { class: 'hero-title', html: '<span class="mk">動かして、測って、</span><br><span class="mk">法則を見つけよう。</span>' }),
        h('p', { class: 'hero-lead', text: `高校の「物理基礎」「物理」の ${all.length} 単元と、教科書に出てくる ${HISTORY.length} の歴史的な実験を、ブラウザで試せます。条件を変えて値を記録し、表とグラフから法則を確かめましょう。` }),
        h('div', { class: 'hero-stats' }, toToc,
          h('a', { class: 'sticker s-hist', href: '#history', html: `${hready}<small>歴史的実験</small>` }),
          h('a', { class: 'sticker s-lab', href: '#lab', html: `ラボ<small>自由に組み立てる</small>` }))),
      h('figure', { class: 'hero-demo' }, demoBox, h('figcaption', { text: '斜めに投げた球を 0.1 秒ごとに写したストロボ写真。青い矢印は速度、赤い矢印は重力です。' })));
    /* 2つの列の箱を行ごとにそろえる（subgrid）。col を指定した箱（流体）は、その列に表示する。
       箱の数が多い列は、あまった箱を最後の行に縦に積んで、左右の高さをそろえる。ラボへの入口は下に横長で置く */
    const cols = CURRICULUM.map(s => s.parts.filter(pt => pt.col === undefined).map(pt => ({ pt, subj: s })));
    CURRICULUM.forEach(s => s.parts.forEach(pt => { if (pt.col !== undefined) cols[pt.col].push({ pt, subj: s }); }));
    const R = Math.min(...cols.map(c => c.length)), nRows = 1 + R;
    const mkBox = ({ pt: part, subj }, si) => {
      const pr = part.units.filter(u => unitSim(u)).length;
      const ul = h('ul', { class: 'units' });
      for (const id of part.units) {
        const [title, sum] = UNITS[id];
        const ok = !!unitSim(id);
        const inner = [h('span', { class: 'uid', text: id }), h('span', { class: 'uname', text: title }),
          h('span', { class: 'ustate' }, ok ? h('span', { class: 'go', text: '実験する' }) : '準備中'),
          h('span', { class: 'usum', text: sum })];
        ul.append(h('li', {}, ok ? h('a', { class: 'unit-row', href: '#' + id }, inner) : h('div', { class: 'unit-row off' }, inner)));
      }
      const other = subj !== CURRICULUM[si] ? `<span class="from">（${subj.name}）</span>` : '';
      return h('div', { class: 'part', 'data-f': part.field }, h('h3', { html: `${FIELD_ICON[part.field] || ''}${part.name}${other}<span class="count">${pr} ／ ${part.units.length}</span>` }), ul);
    };
    CURRICULUM.forEach((subj, si) => {
      const n = subj.parts.reduce((a, p) => a + p.units.length, 0);
      const r = subj.parts.reduce((a, p) => a + p.units.filter(u => unitSim(u)).length, 0);
      const sec = h('section', { class: 'subj', style: { gridRow: `span ${nRows}` } }, h('h2', { html: `<span class="mk">${subj.name}</span><small>${r} ／ ${n} 単元</small>` }));
      const list = cols[si];
      list.slice(0, R - 1).forEach(it => sec.append(mkBox(it, si)));
      const rest = list.slice(R - 1).map(it => mkBox(it, si));
      sec.append(rest.length > 1 ? h('div', { class: 'part-stack' }, ...rest) : rest[0]);
      toc.append(sec);
    });
    toc.append(h('div', { class: 'toc-lab' }, this.labCard()));
    const legend = h('div', { class: 'legend', 'aria-label': '色の約束' }, h('b', { text: 'どのシミュでも同じ色で描きます' }),
      ...[['q-force', '力'], ['q-vel', '速度'], ['q-acc', '加速度'], ['q-mom', '運動量'], ['q-pos', '正の電荷'], ['q-neg', '負の電荷'], ['q-mag', '磁場'], ['q-heat', '熱'], ['q-pot', '位置エネルギー']]
        .map(([c, l]) => h('span', {}, h('i', { 'data-color': c, style: { background: C(c) } }), l)));
    this.main.append(hero, toc, legend);
    this.startDemo(demoBox);
  },
  /* 目次のラボへの入口 */
  labCard() {
    const links = LAB_MODES.map(m => h('a', { class: 'lab-pill', href: '#' + m.hash, html: `<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">${m.icon}</svg>${m.short || m.label}` }));
    return h('div', { class: 'lab-card' },
      h('h3', { html: `<svg class="fieldmark" viewBox="0 0 18 18" aria-hidden="true"><path d="M6.5 2h5M7.5 2v5L3 14.5a1.6 1.6 0 0 0 1.4 2.5h9.2a1.6 1.6 0 0 0 1.4-2.5L10.5 7V2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M5 12h8" stroke="currentColor" stroke-width="1.5"/></svg>ラボ<span class="count">自由実験</span>` }),
      h('p', { class: 'lab-card-lead', text: '単元の枠をこえて、部品を自由に置いて実験できます。' }),
      h('div', { class: 'lab-pills' }, ...links));
  },
  /* 目次の絵：斜めに投げた球のストロボ写真 */
  startDemo(box) {
    const cv = h('canvas', { role: 'img', 'aria-label': '斜めに投げた球が床ではね返りながら進む様子を、0.1 秒ごとに写した図' });
    box.append(cv);
    const g = cv.getContext('2d');
    let w = 300, hh = 200, dpr = 1;
    const resize = () => { const r = box.getBoundingClientRect(); w = Math.max(100, r.width); hh = Math.max(100, r.height); dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr); };
    const ro = new ResizeObserver(resize); ro.observe(box); resize();
    /* 軌道を先に計算しておく（床ではね返り係数 0.72） */
    const path = [], R = 0.17, G = 9.8, DT = 0.005, TEND = 3.6;
    let x = 0.5, y = R, vx = 2.35, vy = 6.6;
    for (let t = 0; t <= TEND + 1e-9; t += DT) {
      path.push([t, x, y, vx, vy]);
      vy -= G * DT; x += vx * DT; y += vy * DT;
      if (y < R) { y = R + (R - y); vy = -vy * 0.72; }
    }
    const at = t => path[Math.min(path.length - 1, Math.max(0, Math.round(t / DT)))];
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t0 = performance.now();
    let raf = 0;
    const draw = now => {
      const T = reduce ? TEND : Math.min(TEND, ((now - t0) / 1000) % (TEND + 1.2));
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = C('sheet'); g.fillRect(0, 0, w, hh);
      const sc = Math.min((w - 24) / 9.6, (hh - 28) / 3.4), ox = (w - sc * 9.6) / 2, oy = hh - 16;
      const X = v => ox + v * sc, Y = v => oy - v * sc;
      g.lineWidth = 1;
      for (const [step, col] of [[0.25, C('grid')], [1, C('grid-major')]]) {
        g.strokeStyle = col; g.beginPath();
        for (let v = 0; v <= 9.6 + 1e-9; v += step) { const px = Math.round(X(v)) + 0.5; g.moveTo(px, 0); g.lineTo(px, hh); }
        for (let v = 0; v * sc <= hh; v += step) { const py = Math.round(Y(v)) + 0.5; g.moveTo(0, py); g.lineTo(w, py); }
        g.stroke();
      }
      D.hatch(g, 0, Y(0), w, Y(0), -1, { color: C('ink'), w: 2 });
      for (let k = 0; k * 0.1 <= T + 1e-9; k++) {
        const q = at(k * 0.1);
        D.circle(g, X(q[1]), Y(q[2]), R * sc, rgba(C('f-energy') || '#f2bf00', 0.28), rgba(C('ink'), 0.45), 1.5);
      }
      const q = at(T), bx = X(q[1]), by = Y(q[2]);
      D.arrow(g, bx, by, bx + q[3] * sc * 0.16, by - q[4] * sc * 0.16, C('q-vel'), 3);
      D.arrow(g, bx, by, bx, by + G * sc * 0.06, C('q-force'), 3);
      D.circle(g, bx, by, R * sc, C('f-energy') || '#f2bf00', C('ink'), 2.5);
      D.sym(g, 'v', bx + q[3] * sc * 0.16 + 6, by - q[4] * sc * 0.16 - 4, { size: 16, color: C('q-vel'), weight: 600 });
      D.sym(g, 'mg', bx + 8, by + G * sc * 0.06, { size: 15, color: C('q-force'), weight: 600 });
      if (!reduce && this.main.contains(cv)) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    this.cleanup.push(() => { cancelAnimationFrame(raf); ro.disconnect(); });
  },

  /* ----- 実験史の一覧 ----- */
  renderHistoryList() {
    this.pageTitle = '実験史 | 物理実験帳';
    const head = h('div', { class: 'page-head' },
      h('div', {}, h('h1', { html: '<span class="mk">実験史</span>' }),
        h('p', { text: '教科書に登場する歴史的な実験を、当時の装置を簡単にした画面で追体験します。問い、装置、測定、整理、結論の順に進みます。' })),
      h('div', { class: 'hero-stats' }, h('span', { class: 'sticker s-hist', html: `${HISTORY.filter(x => HISTORY_MODS[x.id]).length}<small>／${HISTORY.length} を再現</small>` })));
    /* 並べ方（年代順／分野別）と、分野でしぼる */
    const FN = { mech: '力学', thermo: '熱', wave: '波', em: '電磁気', atom: '原子', energy: 'エネルギー' };
    const fOf = x => { const pl = unitPlace(x.unit); return pl ? pl.part.field : ''; };
    const fields = Object.keys(FN).filter(f => HISTORY.some(x => fOf(x) === f));
    let order = 'year', only = 'all';
    try { const v = localStorage.getItem('physlab-hist-order'); if (v === 'field') order = v; } catch (e) { /* noop */ }
    const row = x => {
      const ok = !!HISTORY_MODS[x.id];
      const kids = [h('span', { class: 'yr', text: x.year }), h('span', { class: 'dot', 'aria-hidden': 'true' }),
        h('span', { class: 'ht' }, x.title, h('span', { class: 'hp', text: x.who })),
        h('span', { class: 'hm', text: x.what }),
        h('span', { class: 'ustate' }, ok ? h('span', { class: 'go', text: '再現する' }) : h('span', { class: 'muted', text: '準備中' }))];
      const attrs = { class: 'hist-row' + (ok ? '' : ' off'), 'data-f': fOf(x) };
      return h('li', {}, ok ? h('a', Object.assign({ href: '#' + x.id }, attrs), kids) : h('div', attrs, kids));
    };
    const box = h('div', { class: 'hist-groups' });
    const draw = () => {
      box.textContent = '';
      const list = HISTORY.filter(x => only === 'all' || fOf(x) === only);   // HISTORY は年代順に並んでいる
      if (order === 'year') { const ul = h('ol', { class: 'hist-list' }); list.forEach(x => ul.append(row(x))); box.append(ul); return; }
      for (const f of fields) {
        const xs = list.filter(x => fOf(x) === f); if (!xs.length) continue;
        const ul = h('ol', { class: 'hist-list' }); xs.forEach(x => ul.append(row(x)));
        box.append(h('section', { class: 'hist-group', 'data-f': f },
          h('h2', { class: 'hist-gh', html: `${FIELD_ICON[f] || ''}${FN[f]}<small>${xs.length} 件</small>` }), ul));
      }
    };
    const segOf = (label, opts, get, set) => {
      const el = h('div', { class: 'seg', role: 'group', 'aria-label': label });
      for (const [v, t] of opts) { const b = h('button', { type: 'button', text: t, 'aria-pressed': String(get() === v) });
        b.onclick = () => { set(v); el.querySelectorAll('button').forEach((q, i) => q.setAttribute('aria-pressed', String(opts[i][0] === v))); draw(); }; el.append(b); }
      return el;
    };
    const bar = h('div', { class: 'hist-bar' },
      h('span', { class: 'hist-bl', text: '並べ方' }),
      segOf('並べ方', [['year', '年代順'], ['field', '分野別']], () => order, v => { order = v; try { localStorage.setItem('physlab-hist-order', v); } catch (e) { /* noop */ } }),
      h('span', { class: 'hist-bl', text: '分野' }),
      segOf('分野でしぼる', [['all', 'すべて'], ...fields.map(f => [f, FN[f]])], () => only, v => { only = v; }));
    draw();
    this.main.append(head, bar, box);
  },

  /* ----- 単元シミュ ----- */
  renderUnit(id) {
    const [title, sum] = UNITS[id];
    const pl = unitPlace(id);
    this.pageTitle = `${title} | 物理実験帳`;
    const crumbs = h('nav', { class: 'crumbs', 'aria-label': '現在地' },
      h('a', { href: '#units', text: '目次' }), '›', h('span', { text: pl.subject.name }), '›', h('span', { text: pl.part.name }));
    const us = unitSim(id);
    const hist = HISTORY.filter(x => x.unit === id && HISTORY_MODS[x.id]);
    const lead = h('p', { class: 'sim-lead' }, sum + (us && us.def.lead ? ' ' + us.def.lead : ''));
    const head = h('div', {}, crumbs, h('div', { class: 'sim-title' },
      h('span', { class: 'field-chip', html: `${FIELD_ICON[pl.part.field] || ''}${pl.part.name}` }),
      h('h1', {}, h('span', { text: title })), h('span', { class: 'uid', text: id }),
      ...hist.map(x => h('a', { class: 'btn small', href: '#' + x.id, text: `歴史的実験：${x.title}（${x.year}）` }))), lead);
    this.main.append(head);
    if (!us) { this.main.append(h('p', { text: 'この単元は準備中です。' })); return; }
    const host = h('div');
    this.main.append(host);
    this.runner = new Runner(us.def, host, { preset: us.preset });
  },

  /* ----- 歴史的実験 ----- */
  renderHistory(id) {
    const meta = HISTORY.find(x => x.id === id);
    const mod = HISTORY_MODS[id];
    if (!meta) { this.renderHome(); return; }
    this.pageTitle = `${meta.title} | 実験史`;
    const crumbs = h('nav', { class: 'crumbs', 'aria-label': '現在地' }, h('a', { href: '#history', text: '実験史' }), '›', h('span', { text: id }));
    const head = h('div', { class: 'hist-head' }, h('div', { class: 'hist-year', text: meta.year }),
      h('div', {}, crumbs, h('div', { class: 'sim-title' }, h('h1', {}, h('span', { text: meta.title })), h('span', { class: 'uid', text: meta.who }))));
    this.main.append(head);
    if (!mod) { this.main.append(h('p', { text: 'この実験は準備中です。' })); return; }
    const body = h('div', { class: 'hist-body' });
    const story = h('aside', { class: 'story', 'aria-label': '実験の進め方' });
    const host = h('div', { style: { minWidth: '0' } });
    body.append(story, host);
    this.main.append(body);
    const def = typeof mod.sim === 'string' ? SIMS[mod.sim] : mod.sim;
    const stepNames = ['問い', '装置', '測定', '整理', '結論'];
    const stepKeys = ['q', 'apparatus', 'measure', 'analyze', 'conclude'];
    let cur = 0;
    const tabs = h('div', { class: 'steps', role: 'tablist', 'aria-label': '手順' });
    const text = h('div', { class: 'story-text', role: 'tabpanel' });
    const prev = h('button', { type: 'button', class: 'btn small', text: '前へ' });
    const next = h('button', { type: 'button', class: 'btn small primary', text: '次へ' });
    const minRows = mod.minRows ?? 3;
    const btns = stepNames.map((nm, i) => {
      const b = h('button', { type: 'button', role: 'tab', 'aria-selected': 'false', html: `<b>${i + 1}</b>${nm}` });
      b.onclick = () => show(i);
      tabs.append(b); return b;
    });
    const rowsCount = () => (this.runner && this.runner.table ? this.runner.table.rows.length : 0);
    const locked = i => i === 4 && rowsCount() < minRows;
    const show = i => {
      if (locked(i)) i = 3;
      cur = i;
      btns.forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.disabled = locked(k); });
      const k = stepKeys[i];
      let html = `<h3>${i + 1}. ${stepNames[i]}</h3>` + (mod.steps[k] || '');
      text.innerHTML = html;
      if (k === 'analyze') {
        const box = h('div', { class: 'result' });
        text.append(box);
        const upd = () => {
          const rows = this.runner && this.runner.table ? this.runner.table.rows : [];
          const fit = this.runner && this.runner.graph ? this.runner.graph.fitData(rows.map(r => r[(mod.graph && mod.graph.table && mod.graph.table.x)]), rows.map(r => r[(mod.graph && mod.graph.table && mod.graph.table.y)])) : null;
          box.innerHTML = mod.result ? mod.result(rows, fit, this.runner) : '';
          if (rows.length < minRows) box.innerHTML += `<p class="note">あと ${minRows - rows.length} 回記録すると「結論」に進めます。</p>`;
          box.hidden = !box.textContent.trim();
        };
        upd(); this._histUpd = upd;
      } else this._histUpd = null;
      prev.disabled = i === 0; next.disabled = i === 4 || locked(i + 1);
    };
    prev.onclick = () => show(Math.max(0, cur - 1));
    next.onclick = () => show(Math.min(4, cur + 1));
    story.append(tabs, text, h('div', { class: 'story-nav' }, prev, next));
    this.runner = new Runner(def, host, {
      preset: mod.preset, columns: mod.columns, graph: mod.graph,
      onRecord: () => { if (this._histUpd) this._histUpd(); btns.forEach((b, k) => { b.disabled = locked(k); }); next.disabled = cur === 4 || locked(cur + 1); },
    });
    if (mod.graph && mod.graph.mode === 'table' && this.runner.graph) this.runner.graph.setMode('table');
    const tick = setInterval(() => { if (this._histUpd && cur === 3) this._histUpd(); }, 800);
    this.cleanup.push(() => clearInterval(tick));
    show(0);
  },

  /* ----- ラボ ----- */
  /* 2D と 3D のラボを切りかえる。いまの実験台をもう一方へ持っていく */
  switchDim(to) {
    try {
      if (to === '3d' && this.runner && this.runner.def.id === 'LAB') this.labCarry = { to: '3d', data: labToJSON(this.runner.s, this.runner.p) };
      else if (to === '2d' && this.lab3d && this.lab3d.toJSON) { const d = this.lab3d.toJSON(); if (d) this.labCarry = { to: '2d', data: d }; }
    } catch (e) { console.error(e); }
    location.hash = to === '3d' ? '#lab-3d' : '#lab';
  },
  renderLab(mode, opt3d) {
    this.pageTitle = (opt3d ? '3D ラボ' : (mode.title || 'ラボ')) + ' | 物理実験帳';
    const tab = m => h('a', { class: 'lab-tab', href: '#' + m.hash, 'aria-current': m === mode ? 'page' : null, html: `<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">${m.icon}</svg>${m.label}` });
    const is3 = !!opt3d, canDim = mode.hash === 'lab';
    const dimSw = canDim ? h('div', { class: 'seg dim-switch', role: 'group', 'aria-label': '平面と立体の切りかえ' },
      h('button', { type: 'button', 'aria-pressed': String(!is3), text: '平面（2D）', onclick: () => { if (is3) this.switchDim('2d'); } }),
      h('button', { type: 'button', 'aria-pressed': String(is3), text: '立体（3D）', onclick: () => { if (!is3) this.switchDim('3d'); } })) : null;
    const head = h('div', {},
      h('div', { class: 'sim-title' }, h('h1', {}, h('span', { text: is3 ? '3D ラボ' : 'ラボ' })), h('span', { class: 'uid', text: '自由実験モード' }), dimSw),
      h('div', { class: 'lab-tabs', role: 'navigation', 'aria-label': 'ラボの種類' }, ...LAB_MODES.map(tab)),
      /* 説明は「使い方」にたたんで、実験台を画面の上のほうに出す */
      h('details', { class: 'lab-how' }, h('summary', { text: '使い方' }), h('p', { text: mode.lead })));
    this.main.append(head);
    const host = h('div');
    this.main.append(host);
    const carry = this.labCarry; this.labCarry = null;
    if (opt3d) {
      /* 3D ラボ：three.js を読みこんでから組み立てる。読みこみ中にページを移ったら組み立てない */
      let gone = false, inst = null;
      this.cleanup.push(() => { gone = true; if (inst) inst.destroy(); this.lab3d = null; });
      L3D_mount(host, { data: carry && carry.to === '3d' ? carry.data : null, cancelled: () => gone }).then(x => { if (gone) { if (x) x.destroy(); return; } inst = x; this.lab3d = x; }).catch(e => { console.error(e); host.textContent = '3D ラボを開けませんでした。'; });
      return;
    }
    const def = SIMS[mode.sim];
    if (!def) { this.main.append(h('p', { text: 'ラボは準備中です。' })); return; }
    this.runner = new Runner(def, host, {});
    if (carry && carry.to === '2d' && def.id === 'LAB') {
      try { labApplyJSON(this.runner, carry.data); this.runner.s.sel = null; labInspector(this.runner); kitToast(this.runner.s, '3D の実験台を平面に戻しました（奥行き z は 0 にそろえています）'); } catch (e) { console.error(e); }
    }
  },
};


