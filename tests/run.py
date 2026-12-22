#!/usr/bin/env python3
"""物理実験帳の試験。先に build.py で index.html を作っておく。

  python3 tests/run.py pages             単元のページを全部開き、エラーが出ないかを見る
  python3 tests/run.py presets           8 つのラボの例題を全部動かし、エラーや NaN を探す
  python3 tests/run.py settings [ID,ID]  単元の設定を端から端まで変えて動かす（時間がかかる）
  python3 tests/run.py theory [名前 ...] 計算の結果を理論値と比べる（名前を省くと flow-long のほか全部）
  python3 tests/run.py all               pages・presets・theory を続けて行う
"""
import json
import pathlib
import re
import sys

from playwright.sync_api import sync_playwright

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
PAGE = ROOT / 'index.html'
URL = PAGE.as_uri()
THREE = HERE / 'node_modules' / 'three'

# 名前 → [(表示, ファイル, 3D か, 置きかえる値)]
THEORY = {}
for n in ('motion-basic', 'motion-linked', 'motion-tension', 'water'):
    THEORY[n] = [(f'{n} 2D', n, False, {'MODE': '2'}), (f'{n} 3D', n, True, {'MODE': '3'})]
for n in ('circuit', 'optics', 'wave', 'gas', 'space', 'radiation'):
    THEORY[n] = [(n, n, False, {})]
THEORY['flow'] = [(f'flow {g}', 'flow', False, {'WH': f"'{g}'"}) for g in 'abc']
THEORY['flow-long'] = [('flow e', 'flow', False, {'WH': "'e'"})]
SLOW = {'flow-long'}  # 10 分ほどかかるので、名前を書いたときだけ行う

LABS = [('lab-circuit', 'LC_PRESETS', 'lcLoadPreset'), ('lab-optics', 'LO_PRESETS', 'loLoadPreset'),
        ('lab-wave', 'LW_PRESETS', 'lwLoadPreset'), ('lab-gas', 'LG_PRESETS', 'lgLoadPreset'),
        ('lab-space', 'LS_PRESETS', 'lsLoadPreset'), ('lab-rad', 'LR_PRESETS', 'lrLoadPreset'),
        ('lab-fluid', 'LF_PRESETS', 'lfLoadPreset'), ('lab', 'LAB_PRESETS', 'labLoadPreset')]


def unit_ids():
    return sorted(set(re.findall(r"\n  id: '([A-Z]-\d\d)'", PAGE.read_text(encoding='utf-8'))))


def three_route(route):
    """three.js は、ネットワークではなく node_modules から読ませる"""
    m = re.search(r'three@[\d.]+/(.*)$', route.request.url)
    if m and (THREE / m.group(1)).exists():
        route.fulfill(path=str(THREE / m.group(1)), content_type='application/javascript')
    else:
        route.abort()


def open_page(browser):
    page = browser.new_page(viewport={'width': 1280, 'height': 900})
    page.set_default_timeout(0)
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)[:300]))
    page.on('console', lambda m: errs.append(m.text[:300])
            if m.type == 'error' and 'Failed to load' not in m.text else None)
    page.route('https://cdn.jsdelivr.net/**', three_route)
    page.route('**/fonts.*/**', lambda r: r.abort())
    return page, errs


def pages(browser, _):
    page, errs = open_page(browser)
    ids = unit_ids()
    bad = 0
    for i in ids:
        n0 = len(errs)
        page.goto(f'{URL}#{i}')
        page.wait_for_timeout(700)
        try:
            page.evaluate("""() => { const r = App.runner; if (!r) return;
              for (let k = 0; k < 120; k++) r.step(r.stepDt()); r.draw(); r.updateReadouts(); }""")
        except Exception as e:
            errs.append(str(e)[:300])
        if len(errs) > n0:
            bad += 1
            print(i, errs[n0:][:2])
    print(f'{len(ids)} ページ　エラーのあるページ {bad}')
    return bad


def presets(browser, _):
    page, errs = open_page(browser)
    js = (HERE / 'preset.js').read_text(encoding='utf-8')
    total = 0
    for hash_, table, load in LABS:
        page.goto(f'{URL}#{hash_}')
        page.wait_for_timeout(1200)
        keys = page.evaluate(f'() => Object.keys({table})')
        bad = 0
        for k in keys:
            n0 = len(errs)
            r = page.evaluate(js, [load, k])
            if r['ex'] or r['bad'] or r['dd'] or len(errs) > n0:
                bad += 1
                print(hash_, json.dumps(r, ensure_ascii=False), errs[n0:][:2])
        print(f'{hash_}　例題 {len(keys)}　問題のあるもの {bad}', flush=True)
        total += bad
    return total


def settings(browser, args):
    page, errs = open_page(browser)
    js = (HERE / 'settings.js').read_text(encoding='utf-8')
    ids = args[0].split(',') if args else unit_ids()
    bad = 0
    for i in ids:
        n0 = len(errs)
        page.goto(f'{URL}#{i}')
        page.wait_for_timeout(500)
        r = page.evaluate(js, i)
        if r.get('out') or len(errs) > n0:
            bad += 1
            print(json.dumps(r, ensure_ascii=False), errs[n0:][:2], flush=True)
    print(f'{len(ids)} ページ　問題のあるページ {bad}')
    return bad


def theory(browser, args):
    unknown = [a for a in args if a not in THEORY]
    if unknown:
        sys.exit(f'知らない名前です: {unknown}　使えるもの: {list(THEORY)}')
    bad = 0
    for name in args or [n for n in THEORY if n not in SLOW]:
        for label, file, is3d, consts in THEORY[name]:
            if is3d and not THREE.exists():
                print(f'== {label}: three が無いので飛ばしました（cd tests && npm install をしてください）')
                bad += 1
                continue
            print(f'== {label}')
            page, errs = open_page(browser)
            page.goto(URL + ('#lab-3d' if is3d else '#units'))
            page.wait_for_timeout(2500 if is3d else 1500)
            js = (HERE / 'theory' / f'{file}.js').read_text(encoding='utf-8')
            decl = ''.join(f'const {k} = {v};' for k, v in consts.items())
            for row in page.evaluate(f'(() => {{ {decl} return (\n{js.strip().rstrip(";")}\n); }})()'):
                print(' ', *row)
                bad += str(row[0]).strip() in ('NG', 'EX')
            if errs:
                bad += 1
                print('  エラー', errs[:3])
            page.close()
            sys.stdout.flush()
    print(f'理論値と合わなかった項目 {bad}')
    return bad


def main():
    modes = {'pages': pages, 'presets': presets, 'settings': settings, 'theory': theory}
    mode, args = (sys.argv[1] if len(sys.argv) > 1 else ''), sys.argv[2:]
    if mode != 'all' and mode not in modes:
        print(__doc__)
        return 2
    if not PAGE.exists():
        sys.exit('index.html がありません。先に python3 build.py をしてください')
    with sync_playwright() as p:
        browser = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        todo = ['pages', 'presets', 'theory'] if mode == 'all' else [mode]
        bad = sum(modes[m](browser, args) for m in todo)
        browser.close()
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
