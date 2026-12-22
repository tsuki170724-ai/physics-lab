'use strict';
/* ============================================================
   自由実験ラボの共通部品（気体・天体・放射線のラボで使う）
   道具のパレット、例題のボタン、元に戻す、書き出し・読み込み、キー操作、お知らせの表示。
   使うラボは r._kit = { toJSON, fromJSON, del, presets, loadPreset, ... } を用意する。
   ============================================================ */
const KIT_ICON_SELECT = '<path d="M5 3l11 6.5-4.8 1.4L9 16z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>';
const KIT_ICON_DEL = '<path d="M5 6h10M8 6V4h4v2M6.5 6l.8 10h5.4l.8-10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>';
const KIT_ICON_UNDO = '<path d="M7 5L3 9l4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M3.5 9H12a5 5 0 0 1 0 10H9" fill="none" stroke="currentColor" stroke-width="1.8"/>';

/* 左のパレット：tools は [見出し, [[道具の名前, 表示], …]] の並び */
function kitPalette(r, o) {
  const pal = h('nav', { class: 'palette', 'aria-label': o.label || '道具と部品' });
  r._kitBtns = [];
  o.tools.forEach(([group, list], gi) => {
    pal.append(h('h2', { text: group }));
    const grid = h('div', { class: 'pal-grid' });
    for (const [k, label] of list) {
      const b = h('button', { type: 'button', class: 'pal-item', 'data-tool': k, 'aria-pressed': String(k === 'select'),
        html: `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">${(o.icons || {})[k] || ''}</svg><span>${label}</span>` });
      b.onclick = () => kitSetTool(r, k);
      grid.append(b); r._kitBtns.push(b);
    }
    if (gi === 0) {
      r._kitUndo = h('button', { type: 'button', class: 'pal-item undo', disabled: true, html: `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">${KIT_ICON_UNDO}</svg><span>元に戻す</span>` });
      r._kitUndo.onclick = () => kitUndo(r);
      grid.append(r._kitUndo);
    }
    pal.append(grid);
  });
  pal.append(h('h2', { text: '例題から始める' }));
  const pl = h('div', { class: 'preset-list' });
  for (const [k, v] of Object.entries(o.presets)) {
    const b = h('button', { type: 'button', class: 'pal-item preset', text: v.name });
    b.onclick = () => { kitPush(r); r._kit.loadPreset(r, k); r.reset(); kitToast(r.s, `例題「${v.name}」を開きました`); };
    pl.append(b);
  }
  pal.append(pl);
  r.root.prepend(pal);
}
function kitSetTool(r, k) {
  const s = r.s; s.tool = k; s.drag = null; s.pend = null;
  (r._kitBtns || []).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === k)));
  if (r._kit && r._kit.onTool) r._kit.onTool(r, k);
}
/* 元に戻す（置く・動かす・値を変える前の様子を JSON で積んでおく） */
function kitPush(r) {
  const s = r.s; if (!s || !r._kit) return;
  s.hist = s.hist || [];
  s.hist.push(JSON.stringify(r._kit.toJSON(s, r)));
  if (s.hist.length > 80) s.hist.shift();
  if (r._kitUndo) r._kitUndo.disabled = false;
  if (r._kit.onEdit) r._kit.onEdit(r);
}
/* 値のスライダーを動かしているあいだは、0.9 秒に1回だけ積む */
function kitPushOnce(r) { const now = performance.now(); if (!r._kitPushed || now - r._kitPushed > 900) kitPush(r); r._kitPushed = now; }
function kitUndo(r) {
  const s = r.s; if (!s.hist || !s.hist.length) { kitToast(s, 'これより前にはもどせません'); return; }
  const sel = s.sel;
  r._kit.fromJSON(s, JSON.parse(s.hist.pop()), r);
  if (sel && r._kit.get && r._kit.get(s, sel)) s.sel = sel;
  if (r._kitUndo) r._kitUndo.disabled = !s.hist.length;
  if (r._kit.inspector) r._kit.inspector(r);
  r.refreshSeries();
  kitToast(s, '1つ前にもどしました');
}
/* Delete・Ctrl+Z・Esc（ほかにラボごとのキーを extra で） */
function kitKeys(r) {
  r._kitKey = e => {
    if (!r.alive || e.target.closest('input,textarea,select,[contenteditable]')) return;
    const s = r.s;
    if ((e.key === 'Delete' || e.key === 'Backspace') && s.sel && r._kit.del) { e.preventDefault(); kitPush(r); r._kit.del(r, s.sel); }
    else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); kitUndo(r); }
    else if (e.key === 'Escape') { s.drag = null; s.pend = null; kitSetTool(r, 'select'); }
    else if (r._kit.keys) r._kit.keys(r, e);
  };
  document.addEventListener('keydown', r._kitKey);
}
function kitUnkeys(r) { if (r._kitKey) document.removeEventListener('keydown', r._kitKey); }
/* 保存と共有（書き出し・読み込み・空にする） */
function kitIO(panel, r, what) {
  const ta = h('textarea', { class: 'lab-io', id: uid('kit-io'), 'aria-label': `${what}のデータ（JSON）`, spellcheck: 'false' });
  const msg = h('p', { class: 'note' });
  const bOut = h('button', { type: 'button', class: 'btn small', text: `${what}を書き出す` });
  bOut.onclick = () => {
    const txt = JSON.stringify(r._kit.toJSON(r.s, r)); ta.value = txt; ta.focus(); ta.select();
    try { navigator.clipboard.writeText(txt).then(() => { msg.textContent = '書き出してコピーしました。あとで「読み込む」に貼りつけると、同じ実験を再現できます。'; }, () => { msg.textContent = '書き出しました。選択された文字をコピーしてください。'; }); } catch (e) { msg.textContent = '書き出しました。選択された文字をコピーしてください。'; }
  };
  const bIn = h('button', { type: 'button', class: 'btn small', text: '読み込む' });
  bIn.onclick = () => {
    let d; try { d = JSON.parse(ta.value); } catch (e) { msg.textContent = '読み込めませんでした。書き出した文字をそのまま貼りつけてください。'; return; }
    kitPush(r); r._kit.fromJSON(r.s, d, r); r.reset(); if (r._kit.inspector) r._kit.inspector(r); msg.textContent = '読み込みました。「元に戻す」で前の様子にもどせます。';
  };
  const bClr = h('button', { type: 'button', class: 'btn small quiet', text: '空にする' });
  bClr.onclick = () => { kitPush(r); r._kit.clear(r.s, r); r.reset(); if (r._kit.inspector) r._kit.inspector(r); kitToast(r.s, '空にしました。「元に戻す」で取り消せます'); };
  panel.append(h('section', {}, h('h2', { text: '保存と共有' }), h('div', { class: 'actions' }, bOut, bIn, bClr), ta, msg));
}
function kitToast(s, text) { if (s) s.toast = { text, until: performance.now() + 2600 }; }
function kitDrawToast(g, s, st, y = 30) {
  if (!s.toast || performance.now() > s.toast.until) return;
  g.save(); g.font = `700 13px ${FONT}`; const tw = g.measureText(s.toast.text).width + 28; g.restore();
  const x = (st.w - tw) / 2;
  g.save(); g.fillStyle = rgba(C('ink'), 0.9); g.beginPath(); if (g.roundRect) g.roundRect(x, y, tw, 28, 14); else g.rect(x, y, tw, 28); g.fill(); g.restore();
  D.text(g, s.toast.text, st.w / 2, y + 14, { size: 13, weight: 700, align: 'center', base: 'middle', color: C('sheet') });
}
/* 右の「選んだ物」の見出しと、取り除く・複製のボタン */
function kitInsHead(box, title, note) {
  box.innerHTML = '';
  box.append(h('h2', { text: '選んだ物' }));
  if (title) box.append(h('p', { class: 'ins-title', text: title }));
  else box.append(h('p', { class: 'note', html: note || '「選ぶ・動かす」で物をクリックすると、ここで値を変えられます。' }));
}
function kitSlider(r, box, q, v, f) {
  const el = makeSlider(Object.assign({ key: uid('kit') }, q), v, x => { kitPushOnce(r); f(x); if (r._kit.onEdit) r._kit.onEdit(r); });
  box.append(el); return el;
}
function kitSeg(r, box, label, opts, v, f) {
  const el = makeSeg({ key: uid('kit'), label, options: opts }, v, x => { kitPush(r); f(x); if (r._kit.inspector) r._kit.inspector(r); });
  box.append(el); return el;
}
function kitCheck(r, box, label, v, f) {
  const el = makeCheck({ key: uid('kit'), label }, v, x => { kitPush(r); f(x); });
  box.append(el); return el;
}
function kitButtons(box, ...btns) { box.append(h('div', { class: 'actions', style: { marginTop: '8px' } }, ...btns.filter(Boolean))); }
function kitBtn(label, f, cls = 'btn small') { const b = h('button', { type: 'button', class: cls, text: label }); b.onclick = f; return b; }
/* 角が丸い四角（キャンバス） */
function kitRound(g, x, y, w, hh, rad, fill, stroke, lw = 1.5) {
  g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, hh, rad); else g.rect(x, y, w, hh);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}

