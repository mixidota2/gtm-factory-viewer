# 需要地図の出典を照合する

学童・保育・機械警備の記事について、指定した `index.html` の掲載内容を公表資料と照合する手順です。記事の編集や公開は行いません。

| 目的 | 実行する検査 | 最初に読む結果 |
| --- | --- | --- |
| 公表元の一覧に新しい資料の候補がないかを調べ、学童・保育・機械警備の原典と掲載内容を照合する | 公表元から取得する場合 | `source-evidence/result.json` |
| 保存したPDFと学童・保育の掲載内容を照合する | 手元のPDFだけを使う場合 | `integration.json` |

## 公表元から取得する場合

Python 3と、PDFから文字を取り出すPopplerの `pdftotext` を用意してください。リポジトリのルートで次のコマンドを実行します。検査が出力先のフォルダーを作るため、`--out` にはまだ存在しないパスを指定してください。

```sh
python3 tools/demand/check_all.py --html index.html --out source-evidence
```

検査は「学童・保育」と「機械警備」に分けて実行します。一方の検査が失敗しても、もう一方は実行します。

終了コードが `0` なら、公式一覧・原典・掲載内容が両グループの検査条件を満たしています。サイト全体の数字や解釈を確認する検査ではありません。

終了コードが `3` なら、`source-evidence/result.json` の `groups` で確認が必要なグループを調べます。学童・保育の詳細は `childcare/result.json`、機械警備の詳細は `security/result.json` にあります。詳細がない場合は、最上位の `result.json` にある該当グループの `error` と実行ログを確認してください。

## 手元のPDFだけを使う場合

公表元の一覧は取り直さず、機械警備も対象外です。学童・保育の記事を照合するには、元の調査報告書と追記の根拠になった資料が必要です。次の4ファイルを保存し、コマンドの各PDFのパスを手元の保存先に置き換えてください。

| コマンドのオプション | 指定するPDF |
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

補足のPDFを省くと、現行記事の追記を確かめられません。PDFの内容を識別する値（SHA-256）が登録済みの値と違う場合も、検査はそのPDFを新しい原典として採用しません。

出力先の `integration.json` を開きます。`issues` は確認が必要な箇所、`registered_childcare_amendments` は指定した補足PDFと照合できた追記です。確認するのは保存したPDFと記事データ・HTMLの内容です。ブラウザーで画面を開いたり操作したりする検査ではありません。

## GitHub Actions の結果を読む

実行ページの要約には学童・保育と機械警備の結果が別々に表示されます。詳しい記録は `source-evidence` にあります。要約にリンクがない場合は、実行ページの成果物欄やログを確認してください。要約の生成は元の検査結果や終了コードを変えません。

`result.json` で対象のグループを確認したら、次の順で原因を切り分けます。

1. 一覧やPDFを取得できないときは、接続とHTTP応答を確認します。取得に失敗しただけでは、公表元が資料を差し替えたかどうかは分かりません。
2. 公表元の一覧が変わったときは、新しく載った資料の候補を確認します。一覧が変わっても、登録済みの原典PDFまで変わったとは限りません。
3. 取得したPDFが登録済みの原典と異なるときは、原典が扱う期間、指標の定義、記事が引用した表を確認します。掲載する数字を確かめる前に、ファイルの識別値だけを更新しないでください。

## 残る記録と検査の限界

検査は出典URL、取得結果、ファイルの識別値、照合した数値と結果を記録します。同梱する検証ファイルのSHA-256は [manifest.json](manifest.json) にあり、公表元から取得する原典のURLと登録済みの識別値は各検証プログラムにあります。

リポジトリには原典PDFの全文を置いていません。取得したPDFや一覧のHTML、PDFから取り出したページ本文は手元の出力先で確認できます。GitHub Actions が共有する成果物には、これらのファイルは含まれません。

過去の記事や登録済みの文面と同じ記述が見つかっても、その解釈を原典で改めて確かめたわけではありません。結果から分かるのは、今回調べた一覧・資料・表についてです。別の場所に新資料がないことや、記事の解釈がすべて正しいことは分かりません。画面の表示や公開済みページは別に確認します。
