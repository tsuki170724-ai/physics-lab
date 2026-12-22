#!/usr/bin/env python3
"""src/ のファイルをつないで、dist/index.html（1 つの HTML）と dist/fluid-worker.js を作る。

  python3 build.py           組み立てる
  python3 build.py --check   dist/ が src/ と同じ内容かだけを確かめる
"""
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent
SRC, DIST = ROOT / 'src', ROOT / 'dist'


def read(path):
    return path.read_bytes().decode('utf-8')


def build_html():
    lines = read(SRC / 'files.txt').splitlines()
    return ''.join(read(ROOT / f) for f in lines if f.strip() and not f.startswith('#'))


def between(text, start, end):
    i = text.index(start)
    return text[i:text.index(end, i)]


def build_worker(html):
    """3D の水の計算を、別の処理（Worker）で動かすためのファイル。中身は HTML の中の計算と同じもの"""
    return (read(SRC / 'fluid-worker.head.js')
            + between(html, 'function flCreate(', '/* Worker の中の処理')
            + between(html, 'function flWorkerCore(post) {', '/* ===== 流体として計算する水槽の管理')
            + '\nconst core = flWorkerCore((d, tr) => postMessage(d, tr));\nonmessage = e => core(e.data);\n')


def main():
    html = build_html()
    out = {'index.html': html, 'fluid-worker.js': build_worker(html)}
    if '--check' in sys.argv:
        bad = [n for n, t in out.items() if not (DIST / n).exists() or read(DIST / n) != t]
        print('dist/ が古くなっています: ' + ', '.join(bad) if bad else 'dist/ は src/ と一致しています')
        return 1 if bad else 0
    DIST.mkdir(exist_ok=True)
    for n, t in out.items():
        (DIST / n).write_bytes(t.encode('utf-8'))
        print(f'dist/{n}  {len(t.encode("utf-8")):,} バイト')
    return 0


if __name__ == '__main__':
    sys.exit(main())
