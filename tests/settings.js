async (id) => {
  const r = App.runner; if (!r || !r.def) return { id, skip: true };
  const out = [];
  const readTxt = () => { try { const rs = r.def.readouts ? r.def.readouts(r.s, r.p, r) : []; return rs.map(q => [q.label, q.text !== undefined ? q.text : q.v]); } catch (e) { return [['EXC', String(e)]]; } };
  /* 数の大きさでは決めない（振動数 10²¹ Hz や、レンズの像が無限遠にできるときの ∞ は正しい値）。画面に NaN や Infinity が出たら問題とする */
  const bad = (rs) => rs.filter(([l, v]) => typeof v === 'number' && Math.abs(v) > 1e30 && Number.isFinite(v) || (typeof v === 'string' && /NaN|undefined|Infinity/.test(v)))
    .concat([...document.querySelectorAll('dl.read')].filter(e => /NaN|Infinity|undefined/.test(e.innerText)).map(e => ['画面', e.innerText.slice(0, 120)]));
  const run = (tag, n) => {
    let ex = null;
    try { r.reset(); for (let k = 0; k < n; k++) { if (r.step(r.stepDt()) === 'pause') break; } r.draw(); r.updateReadouts(); }
    catch (e) { ex = String(e).slice(0, 160); }
    const rs = readTxt(), b = bad(rs);
    const nanS = JSON.stringify(r.s, (k, v) => (typeof v === 'number' && !Number.isFinite(v) && !Number.isNaN(v)) ? 'INF' : v).match(/INF/g);
    if (ex || b.length) out.push({ tag, ex, bad: b.slice(0, 3) });
  };
  const base = Object.assign({}, r.p);
  run('default', 400);
  for (const q of r.def.params || []) {
    if (q.show && !q.show(r.p)) continue;
    let vals = [];
    if (q.type === 'check') vals = [!base[q.key]];
    else if (q.type === 'seg' || q.type === 'select') vals = (q.options || []).map(o => o.value).filter(v => v !== base[q.key]);
    else if (q.min !== undefined) vals = [q.min, q.max];
    for (const v of vals) {
      try { r.setParam(q, v); } catch (e) { out.push({ tag: q.key + '=' + v, ex: 'setParam ' + String(e).slice(0, 160) }); continue; }
      run(q.key + '=' + JSON.stringify(v), 400);
      // for seg modes, also try extremes of newly shown sliders
      if (q.type === 'seg' || q.type === 'select') {
        for (const q2 of r.def.params) { if (q2 === q || q2.min === undefined || (q2.show && !q2.show(r.p))) continue; const o2 = r.p[q2.key];
          for (const v2 of [q2.min, q2.max]) { try { r.setParam(q2, v2); run(q.key + '=' + JSON.stringify(v) + ',' + q2.key + '=' + v2, 300); } catch (e) { out.push({ tag: q2.key, ex: String(e).slice(0, 160) }); } }
          try { r.setParam(q2, o2); } catch (e) {} }
      }
    }
    try { r.setParam(q, base[q.key]); } catch (e) {}
  }
  for (const a of r.actionBtns || []) { try { r.reset(); a.b.click(); for (let k = 0; k < 300; k++) if (r.step(r.stepDt()) === 'pause') break; r.draw(); const b = bad(readTxt()); if (b.length) out.push({ tag: 'act:' + a.a.label, bad: b }); } catch (e) { out.push({ tag: 'act:' + a.a.label, ex: String(e).slice(0, 160) }); } }
  return { id, out };
}
