# 需要地図の出典を照合する

学童・保育・機械警備の記事に載せた数値や出典が、公表資料と合っているかを確かめます。公表元の一覧から調べるなら「公表元から取得する場合」、学童・保育のPDFをすでに持っているなら「手元のPDFだけを使う場合」を選びます。どちらも記事を書き換えたり、公開したりはしません。

| 確かめたいこと | 使う検査 | はじめに開く結果 |
| --- | --- | --- |
| 公表元の一覧に新しい資料の候補がないか、取得した原典と記事が合うか | 学童・保育・機械警備の全体検査 | `result.json` |
| 保存した原典と、学童・保育の記事が合うか | PDFを指定する検査 | `integration.json` |

## 公表元から取得する場合

Python 3と、PDFから文字を取り出すPopplerの `pdftotext` を用意してください。リポジトリのルートで次のコマンドを実行します。出力先はプログラムが作るので、`--out` にはまだ存在しないパスを指定してください。

```sh
python3 tools/demand/check_all.py --html index.html --out source-evidence
```

終了コードが `0` なら、検査した範囲で公式一覧・原典・記事データの条件を満たしています。サイト全体の数字や解釈を検証したわけではありません。終了コードが `3` なら `source-evidence/result.json` を開き、どのグループで確認が必要かを調べます。学童・保育は `childcare/`、機械警備は `security/` に記録があります。一方の検査が失敗しても、もう一方は実行します。

## 手元のPDFだけを使う場合

学童・保育の現行記事を照合するには、元の調査報告書に加え、記事に追記した内容を確かめる原典も必要です。次の4ファイルを保存し、コマンドのパスを手元の保存先に置き換えてください。

| 指定するオプション | 保存する原典 |
| --- | --- |
| `--gakudo-pdf` | [学童の業務支援システム調査](https://www.cfa.go.jp/assets/contents/node/basic_page/field_ref_resources/69799c33-85cb-44f6-8c70-08ed3a292ab5/0bdcddd8/20250307_policies_kosodateshien_houkago-jidou_58.pdf) |
| `--nursery-pdf` | [保育ICTの調査報告書](https://www.murc.jp/wp-content/uploads/2025/05/koukai_250515_01.pdf) |
| `--closing-pdf` | [放課後児童健全育成事業の実施状況](https://www.cfa.go.jp/assets/contents/node/basic_page/field_ref_resources/69799c33-85cb-44f6-8c70-08ed3a292ab5/c253a682/20251222_policies_kosodateshien_houkago-jidou_80.pdf) |
| `--subsidy-pdf` | [保育分野のICT化に関する事業資料](https://www.cfa.go.jp/assets/contents/node/basic_page/field_ref_resources/e4b817c9-5282-4ccc-b0d5-ce15d7b5018c/3748a05e/20261117_policies_hoiku_250.pdf) |

```sh
python3 tools/demand/demand-integrated/verify.py --html index.html \
  --gakudo-pdf /path/to/gakudo.pdf --nursery-pdf /path/to/nursery.pdf \
  --closing-pdf /path/to/closing.pdf --subsidy-pdf /path/to/subsidy.pdf \
  --out saved-source-evidence
```

公表元の一覧は取り直さず、機械警備も対象外です。補足のPDFを省くと、現行記事の追記を確かめられません。PDFの識別値（SHA-256）が登録版と異なる場合も、そのPDFを新しい原典として自動採用しません。

結果は出力先の `integration.json` で確認します。`issues` は確認が必要な箇所、`registered_childcare_amendments` は原典を照合できた追記箇所です。確認するのは保存したPDFと記事データ・HTMLの内容です。ブラウザーで画面を開いたり操作したりする検査ではありません。

## GitHub Actions の結果を読む

実行ページの要約には学童・保育と機械警備の結果が別々に表示されます。詳しい記録は成果物 `source-evidence` にあります。要約にリンクがなければ、実行ページの成果物欄やログを開いてください。要約を表示する処理は元の検査結果や終了コードを変えません。

`result.json` から確認が必要なグループを選び、次の順で原因を切り分けます。

1. **一覧やPDFを取得できない。** 接続とHTTP応答を確認します。取得の失敗だけでは、公表元が資料を差し替えたかは分かりません。
2. **公表元の一覧が変わった。** 新しく載った候補を確認します。一覧が変わっても、登録済みの原典PDFは同じ場合があります。
3. **取得したPDFが登録版と違う。** 原典の対象期間、指標の定義、記事が引用した表を読み直します。数字を確かめる前に登録ハッシュだけを更新しないでください。

## 残る記録と検査の限界

検査は出典URL、取得結果、ファイルを見分けるハッシュ、照合した数値と結果を保存します。同梱の検証ファイルのSHA-256は [manifest.json](manifest.json) にあります。原典URLと登録済みハッシュは各検証プログラムにも載っています。

リポジトリには原典PDFの全文を置いていません。取得したPDFや一覧のHTML、PDFから取り出したページ本文は手元で読みます。GitHub Actions の共有成果物にはこれらのファイルを含めません。

結果から分かるのは、今回調べた一覧・資料・表についてです。別の場所に新資料がないことや、記事の解釈がすべて正しいことは分かりません。画面の表示や公開済みページは別に確認します。
