const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

module.exports = function checkSourceDocumentation() {
  const root = path.resolve(__dirname, '..');
  const docs = fs.readFileSync(path.join(root, 'tools/demand/README.md'), 'utf8');
  const section = (heading) => docs.split(`## ${heading}\n`)[1]?.split('\n## ')[0];
  const single = section('手元のPDFで学童と保育の記事を照合する');
  assert.ok(single, 'The existing-PDF check needs its own scope section');
  const check = (text) => {
    assert.ok(text.includes('この手順では公表元の一覧を取り直しません。機械警備も対象外です。'));
    assert.ok(text.includes('`integration.json`'));
    assert.ok(text.includes('ブラウザーでの表示や操作ではありません。'));
  };
  check(single);
  const live = section('学童・保育と機械警備の出典を取り直す');
  assert.ok(live, 'Official-source verification needs its own section');
  for (const snippet of ['終了コードは `0`', '終了コード `3`', '`source-evidence/result.json`',
    '`groups`', '`childcare/result.json`', '`security/result.json`', '`error`']) {
    assert.ok(live.includes(snippet), `Missing source diagnosis entry: ${snippet}`);
  }
  assert.ok(!single.includes('`source-evidence/result.json`'), 'Saved PDFs have a different result file');
  assert.ok(docs.includes('その解釈を原典で改めて確かめたことにはなりません。'));

  const requiredPdfFlags = ['--gakudo-pdf', '--nursery-pdf', '--closing-pdf', '--subsidy-pdf'];
  const checkOffline = (text) => {
    const command = text.match(/```sh\n(python3 tools\/demand\/demand-integrated\/verify\.py[^`]+)```/)?.[1];
    assert.ok(command, 'The guide needs a runnable offline command');
    for (const flag of requiredPdfFlags) assert.ok(command.split(/\s+/).includes(flag), flag);
    assert.ok(text.includes('補足のPDFを省くと、現行記事の追記は照合できません。'));
    assert.ok(text.includes('`registered_childcare_amendments`'));
  };
  checkOffline(single);
  for (const flag of requiredPdfFlags) {
    const commandMarker = ` ${flag} /path/to/`;
    assert.throws(() => checkOffline(single.replace(commandMarker, ' --missing-pdf /path/to/')));
  }
  const entry = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  assert.ok(entry.includes('[出典を照合する手順](tools/demand/README.md)'));
  assert.ok(entry.includes('公表元から取り直す方法と、学童・保育のPDFを手元で照合する方法'));
  for (const phrase of ['この手順では公表元の一覧を取り直しません。機械警備も対象外です。', '`integration.json`', 'ブラウザーでの表示や操作ではありません。']) {
    assert.throws(() => check(single.replace(phrase, '確認済み')));
  }
  for (const file of ['tools/demand/check_all.py', 'tools/demand/demand-integrated/verify.py']) {
    assert.ok(docs.includes(`python3 ${file} --html index.html`));
    assert.ok(fs.statSync(path.join(root, file)).isFile());
  }
  assert.ok(docs.includes('一方が失敗しても、もう一方は実行します。'));
  const jfnet = section('2026年10月のファーストフードの表を照合する');
  assert.ok(jfnet, 'The separate JFnet comparison needs its own section');
  const jfnetCommand = 'python3 tools/demand/check_jfnet_fastfood.py /path/to/getujidata-2026-10.pdf tests/fixtures/jfnet-fastfood-2026-10.json';
  const checkJfnet = (text) => {
    for (const snippet of [jfnetCommand, 'SHA-256', 'PDFの2ページ目（誌面の1ページ）', '6行36個',
      '記事に載せた個々の数字も検査しません', 'node tests/browser.cjs --preflight-only']) {
      assert.ok(text.includes(snippet), `Missing separate JFnet scope: ${snippet}`);
    }
  };
  checkJfnet(jfnet);
  assert.throws(() => checkJfnet(jfnet.replace('node tests/browser.cjs --preflight-only', 'node tests/test_fastfood.cjs')));
  for (const snippet of [jfnetCommand, '6行36個', '記事に載せた個々の数字も検査しません']) {
    assert.throws(() => checkJfnet(jfnet.replace(snippet, '確認済み')));
  }
  const actions = section('GitHub Actionsの結果から止まった検査を見つける');
  assert.ok(actions.includes('先の検査が失敗しても、ワークフローが取り消されていなければ、後の手順は実行します。'));
  assert.ok(actions.includes('`jfnet-fastfood-2026-10.json`'));
  const workflow = fs.readFileSync(path.join(root, '.github/workflows/source-check.yml'), 'utf8');
  assert.match(workflow, /name: Compare the official JFnet PDF[^\n]*\n +if: always\(\) && !cancelled\(\)/);
  assert.ok(workflow.includes('source-evidence/jfnet-fastfood-2026-10.json'));
  const archive = 'demand-integrated/nursery-dx-review/2026-12-02.md';
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'tools/demand/manifest.json'), 'utf8'));
  const rawReview = fs.readFileSync(path.join(root, 'tools/demand', archive));
  assert.equal(createHash('sha256').update(rawReview).digest('hex'), manifest[archive]);
  const [opening, coverage, response, standards, checked] = rawReview.toString('utf8').split('\n## ');
  assert.ok(opening.includes('この数字を導入率の年次比較には使えません'));
  assert.ok(coverage.includes('16,709施設') && !coverage.includes('82.7%'));
  assert.ok(response.includes('1,305施設') && response.includes('業務時間そのものが何%減ったかを示す値ではありません'));
  assert.ok(standards.includes('機能別導入率の出典は差し替えていません'));
  assert.ok(checked.includes('他の資料に新しい年度の導入率が載っているかは、この確認では分かりません'));
  console.log('PASS source documentation distinguishes live and saved-PDF scope and result files');
};
