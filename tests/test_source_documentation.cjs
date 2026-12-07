const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

module.exports = function checkSourceDocumentation() {
  const root = path.resolve(__dirname, '..');
  const docs = fs.readFileSync(path.join(root, 'tools/demand/README.md'), 'utf8');
  const single = docs.split('## 手元のPDFだけを使う場合\n')[1]?.split('## GitHub Actions の結果を読む')[0];
  assert.ok(single, 'The existing-PDF check needs its own scope section');
  const check = (text) => {
    assert.ok(text.includes('公表元の一覧は取り直さず、機械警備も対象外です。'));
    assert.ok(text.includes('`integration.json`'));
    assert.ok(text.includes('ブラウザーで画面を開いたり操作したりする検査ではありません。'));
  };
  check(single);
  const live = docs.split('## 公表元から取得する場合\n')[1]?.split('## 手元のPDFだけを使う場合')[0];
  assert.ok(live, 'Official-source verification needs its own section');
  for (const snippet of ['終了コードが `0`', '終了コードが `3`', '`source-evidence/result.json`',
    '`groups`', '`childcare/result.json`', '`security/result.json`', '`error`']) {
    assert.ok(live.includes(snippet), `Missing source diagnosis entry: ${snippet}`);
  }
  assert.ok(!single.includes('`source-evidence/result.json`'), 'Saved PDFs have a different result file');
  assert.ok(docs.includes('その解釈を原典で改めて確かめたわけではありません。'));

  const requiredPdfFlags = ['--gakudo-pdf', '--nursery-pdf', '--closing-pdf', '--subsidy-pdf'];
  const checkOffline = (text) => {
    const command = text.match(/```sh\n(python3 tools\/demand\/demand-integrated\/verify\.py[^`]+)```/)?.[1];
    assert.ok(command, 'The guide needs a runnable offline command');
    for (const flag of requiredPdfFlags) assert.ok(command.split(/\s+/).includes(flag), flag);
    assert.ok(text.includes('補足のPDFを省くと、現行記事の追記を確かめられません。'));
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
  for (const phrase of ['公表元の一覧は取り直さず、機械警備も対象外です。', '`integration.json`', 'ブラウザーで画面を開いたり操作したりする検査ではありません。']) {
    assert.throws(() => check(single.replace(phrase, '確認済み')));
  }
  for (const file of ['tools/demand/check_all.py', 'tools/demand/demand-integrated/verify.py']) {
    assert.ok(docs.includes(`python3 ${file} --html index.html`));
    assert.ok(fs.statSync(path.join(root, file)).isFile());
  }
  assert.ok(docs.includes('一方の検査が失敗しても、もう一方は実行します。'));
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
