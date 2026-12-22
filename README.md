# 物理実験帳

ブラウザだけで動く、物理の実験シミュレーションです。インストールなしで使えます。

**▶ 開く：https://tsutsu1717.github.io/physics-lab/**

**▶ ラボ例題集（43 題）：https://tsutsu1717.github.io/physics-lab/reidai/**

- **単元の実験**：力学・熱・波・電気と磁気・原子の 63 単元
- **実験史**：歴史に残る 36 の実験を、当時の装置の形で再現
- **ラボ**：部品を自由に置いて実験できる場所。運動（2D・3D）、電気回路、光、水面の波、気体の分子、天体と万有引力、放射線、流体

## 使い方

上のリンクを開くか、`index.html` をダウンロードしてブラウザで開きます。

- 3D のラボは three.js を CDN（jsDelivr）から読みこむので、インターネットが必要です。そのほかは、文字の形（Web フォント）が変わるだけで、つながっていなくても動きます。
- サーバーに置くときは、`index.html` と `fluid-worker.js` を同じ場所に置きます。`fluid-worker.js` は、3D の水の計算を別の処理で動かすためのファイルです。

## ファイルの構成

```
index.html           組み立てた結果。公開ページの本体（直接は書きかえない）
fluid-worker.js      組み立てた結果。3D の水の計算用
reidai/              ラボ例題集（問題・図・共有コード・解説）。build.py とは別で、index.html を直接直す
src/
  files.txt          つなぐ順番の一覧
  css/style.css      見た目
  js/core/           共通の計算、目次、図をかく道具
  js/units/          単元の実験
  js/history/        実験史
  js/labs/           2D のラボ（運動・回路・光・波・気体・天体・放射線・流体）
  js/lab3d/          3D のラボ
  js/app/            画面の切り替えと起動
  vendor/            three.js の付属部品（MIT License）
build.py             src/ から index.html と fluid-worker.js を作る
tests/               試験（公開ページには関係しない）
```

## 直し方

1. `src/` の中を直す
2. `python3 build.py` で `index.html` を作り直す（Python 3 だけで動く）
3. 試験をして、`src/` と `index.html` をいっしょにコミットする（数分後に公開ページも変わる）

ファイルは `src/files.txt` の順に、そのままつながって 1 つの `<script>` になります。次の点に気をつけてください。

- `import`／`export` は使っていません。どのファイルからも、ほかのファイルの関数や定数が見えます。
- `js/lab3d/` は、全体で 1 つの関数 `L3D_mount` です。`01` で始まり `10` で終わるので、1 つだけを取り出しては動きません。
- 新しいファイルを作ったら、`files.txt` に書き足します。

## 試験

Python の Playwright と、3D の試験のために three.js が必要です。

```sh
pip install playwright && playwright install chromium
(cd tests && npm install)

python3 tests/run.py pages             # 単元のページを全部開き、エラーが出ないかを見る
python3 tests/run.py presets           # ラボの例題を全部動かす（3D を除く）
python3 tests/run.py theory            # 計算の結果を理論値と比べる
python3 tests/run.py theory gas wave   # 分野を選ぶ
python3 tests/run.py settings M-01     # 設定を端から端まで変えて動かす
python3 build.py --check               # index.html が src/ と合っているかを見る
```

`theory` の行の頭は、`ok` が合っている、`NG` が合っていない、`EX` がエラー、`--` が参考の値です。`flow` は合否をつけず、値と文献の値を並べて出します。気体と放射線は乱数を使うので、たまに `NG` が出ることがあります。

## 分かっている限界

- 流体のラボの抵抗係数は、文献の値より 5〜13% ほど大きく出ます。
- 電気回路で、とても速い振動（小さな L と C の組）を実際の速さで動かすと、正確ではありません。
- 3D の水は計算が重く、大きな水槽では高性能なパソコンでも動きが遅くなることがあります。
