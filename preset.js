([L, k]) => { const r = App.runner; let ex = null, bad = [];
              try { window[L] ? window[L](r, k) : eval(L)(r, k); r.setPlaying(false); r.reset && 0; for (let i = 0; i < 900; i++) { if (r.step(r.stepDt()) === 'pause') break; } r.draw(); r.updateReadouts(); }
              catch (e) { ex = String(e).slice(0, 200); }
              try { const rs = r.def.readouts ? r.def.readouts(r.s, r.p, r) : []; bad = rs.filter(q => typeof q.v === 'number' && !Number.isFinite(q.v) && !Number.isNaN(q.v)).map(q => q.label); } catch (e) { ex = (ex || '') + ' RO ' + String(e).slice(0, 100); }
              const dd = [...document.querySelectorAll('dl.read dd')].map(e => e.textContent).filter(t => /NaN|undefined|Infinity/.test(t));
              return { k, ex, bad, dd: dd.slice(0, 3), t: r.s && r.s.t }; }
