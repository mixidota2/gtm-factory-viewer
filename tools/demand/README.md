# 需要地図の出典を照合する

GitHub Actions の出典検査は指定の資料と掲載内容を照らし合わせるもので、記事の編集や公開はしません。サイト全体の数字や解釈の正しさを確認する検査でもありません。画面の動作と公開後の配信は、[リポジトリの案内](../../README.md)に沿って別に確認します。

| 確かめたいこと | 調べる資料と結果 |
| --- | --- |
| 学童・保育・機械警備の出典 | 公表元の一覧と登録済みの原典、記事の掲載内容を照合します。結果は `source-evidence/result.json` に分野別に出ます。 |
| 2026年10月のファーストフードの集計 | 日本フードサービス協会のPDFと、検査に使う保存データを照合します。成功時の記録は `source-evidence/jfnet-fastfood-2026-10.json` です。 |
| 手元にある学童・保育の原典 | 保存したPDFだけで記事と照合します。結果は指定した出力先の `integration.json` です。 |
| 2025年・2026年8月と10月の楽器に関する表 | 保存した原表から、対象月・品目・母集団と値を確認します。[楽器の原表を照合する手順](../../data/musical-instruments-household-spend/README.md)を参照してください。 |

## 学童・保育と機械警備の出典を取り直す

Python 3と、PDFから文字を取り出すPopplerの `pdftotext` を用意してください。リポジトリのルートで次のコマンドを実行します。検査が出力先を作るため、`--out` にはまだ存在しないパスを指定します。

```sh
python3 tools/demand/check_all.py --html index.html --out source-evidence
```

`check_all.py` は「学童・保育」と「機械警備」を別々に検査するため、一方が失敗しても、もう一方は実行します。両方で公式一覧・原典・掲載内容が検査条件を満たすと、終了コードは `0` です。終了コード `3` のときは `source-evidence/result.json` の `groups` を開き、どちらの検査が止まったかを確認してください。詳細は同じ出力先内の `childcare/result.json` と `security/result.json` にあります。詳細がない場合は、最上位の `result.json` に戻り、該当するグループの `error` と実行ログを確認します。

## 2026年10月のファーストフードの表を照合する

[日本フードサービス協会の2026年10月度結果報告](https://www.jfnet.or.jp/wp/wp-content/uploads/2026/11/getujidata-2026-10.pdf)を取得してください。以下ではPDFを `/path/to/getujidata-2026-10.pdf` に保存した例を示します。リポジトリのルートで実行します。

```sh
python3 tools/demand/check_jfnet_fastfood.py /path/to/getujidata-2026-10.pdf tests/fixtures/jfnet-fastfood-2026-10.json
```

検査はまず、PDFの内容を識別する値（SHA-256）が登録した値と一致するかを確かめます。続いてPDFの2ページ目（誌面の1ページ）からファーストフードの合計と5業態を読み取り、6行36個の値を保存データと照合します。保存データは検査に使う見本です。このコマンドはPDFをダウンロードせず、記事に載せた個々の数字も検査しません。記事と保存データの対応を確認するには、リポジトリのルートで `node tests/browser.cjs --preflight-only` を実行してください。ブラウザーは起動せず、ファーストフードを含む記事の検査を実行します。

## 手元のPDFで学童と保育の記事を照合する

この手順では公表元の一覧を取り直しません。機械警備も対象外です。調査報告書と追記の根拠を含む次の4ファイルを用意します。

| コマンドのオプション | 指定するPDF |
| --- | --- |
| `--gakudo-pdf` | [学童の業務支援システム調査](https://www.cfa.go.jp/assets/contents/node/basic_page/field_ref_resources/69799c33-85cb-44f6-8c70-08ed3a292ab5/0bdcddd8/20250307_policies_kosodateshien_houkago-jidou_58.pdf) |
| `--nursery-pdf` | [保育ICTの調査報告書](https://www.murc.jp/wp-content/uploads/2025/05/koukai_250515_01.pdf) |
| `--closing-pdf` | [放課後児童健全育成事業の実施状況](https://www.cfa.go.jp/assets/contents/node/basic_page/field_ref_resources/69799c33-85cb-44f6-8c70-08ed3a292ab5/c253a682/20251222_policies_kosodateshien_houkago-jidou_80.pdf) |
| `--subsidy-pdf` | [保育分野のICT化に関する事業資料](https://www.cfa.go.jp/assets/contents/node/basic_page/field_ref_resources/e4b817c9-5282-4ccc-b0d5-ce15d7b5018c/3748a05e/20261117_policies_hoiku_250.pdf) |

各PDFのパスを置き換え、リポジトリのルートで実行します。

```sh
python3 tools/demand/demand-integrated/verify.py --html index.html \
  --gakudo-pdf /path/to/gakudo.pdf --nursery-pdf /path/to/nursery.pdf \
  --closing-pdf /path/to/closing.pdf --subsidy-pdf /path/to/subsidy.pdf \
  --out saved-source-evidence
```

補足のPDFを省くと、現行記事の追記は照合できません。また、指定したPDFのSHA-256が登録した値と違う場合、検査はそのPDFを新しい原典として採用しません。

出力先の `integration.json` で、`issues` は確認が必要な箇所、`registered_childcare_amendments` は補足PDFと照合できた追記です。検査が調べるのはPDFと記事データ・HTMLの内容で、ブラウザーでの表示や操作ではありません。

## GitHub Actionsの結果から止まった検査を見つける

[出典検査の設定](../../.github/workflows/source-check.yml)では学童・保育と機械警備の検査を実行した後、ファーストフードのPDFを別の手順で照合します。先の検査が失敗しても、ワークフローが取り消されていなければ、後の手順は実行します。

学童・保育と機械警備の結果は、実行ページの要約に分けて表示されます。ファーストフードの結果は、同じページで日本フードサービス協会のPDFを照合する手順を開いて確認してください。照合に成功したときは、成果物 `source-evidence` に `jfnet-fastfood-2026-10.json` が残ります。このファイルがない場合は、PDFの取得や照合で止まっていないか実行ログを確認してください。要約や成果物へのリンクがない場合も、実行ページの成果物欄とログを確認します。要約の生成は元の結果や終了コードを変えません。

1. 一覧やPDFを取得できなかった場合は、接続とHTTP応答を確認します。取得に失敗しただけでは、公表元が資料を差し替えたかどうかは分かりません。
2. 公表元の一覧が変わった場合は、新しく載った資料を確認します。一覧が変わっても、登録済みの原典PDFが変わったとは限りません。
3. 今回取得した原典PDFと登録済みのPDFが異なる場合は、資料の対象期間、指標の定義、記事が引用した表を確認します。掲載する数字を照合する前に、SHA-256だけを更新しないでください。

## 残る記録と検査の限界

検査では出典のURL、取得結果、PDFのSHA-256、照合した数値と結果を記録します。同梱する検証ファイルのSHA-256は [manifest.json](manifest.json) に、出典URLと登録済みの原典のSHA-256は各検証プログラムに記載しています。

リポジトリに原典PDFの全文は置いていません。取得したPDF、公表元の一覧HTML、PDFから取り出した本文は手元の出力先で確認できます。GitHub Actionsが共有する成果物には、これらのファイルを含めません。

保存した文面と同じ記述が見つかっても、検査がその解釈を原典で改めて確かめたことにはなりません。分かるのは、検査で指定した一覧・資料・表についてです。ほかの場所に新資料があるか、記事の解釈がすべて正しいかは判断できません。
