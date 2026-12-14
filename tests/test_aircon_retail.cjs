'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
module.exports=data=>{
 const root=path.resolve(__dirname,'../data/aircon-retail-orders');
 const receipt=JSON.parse(fs.readFileSync(path.join(root,'2026-11.json'),'utf8'));
 const article=data.markets.find(x=>x.id==='jp-aircon-rebound-divergence.md');
 const claims=data.claims.find(x=>x.claim_id==='jp-aircon-rebound-divergence-retail');
 assert.equal(article.text,fs.readFileSync(path.join(root,'README.md'),'utf8'));
 assert.deepEqual(receipt.periods,['2026-10','2026-11']);
 const index={'ケーズホールディングス':['112.3','130.8'],'エディオン':['109.0','124.5'],Joshin:['197.8','110.3'],'コジマ':['94.7','109.5']};
 assert.deepEqual(Object.keys(receipt.companies),Object.keys(index));
 for(const [name,row] of Object.entries(receipt.companies)){
  assert.deepEqual(row.index,index[name]);
  assert.deepEqual(row.yoy_pct,row.index.map(n=>((Math.round(Number(n)*10)-1000)/10).toFixed(1)));
  assert.match(row.pdf_sha256,/^[0-9a-f]{64}$/);
  assert.equal(row.visual_page,1);
  assert.ok(claims.source_urls.includes(row.url)&&article.text.includes(row.url));
  const format=n=>n.startsWith('-')?'−'+n.slice(1)+'%':'+'+n+'%';
  assert.ok(article.text.includes('| '+name+'（'+row.scope+'） | '+row.yoy_pct.map(format).join(' | ')+' |'));
 }
 assert.strictEqual(receipt.qualitative_only.company,'ビックカメラ');
 assert.ok(!Object.hasOwn(receipt.qualitative_only,'yoy_pct'));
 for(const u of receipt.qualitative_only.urls)assert.ok(article.text.includes(u));
 assert.match(article.text,/各月を前年と比べているため、例えばJoshinの11月の金額が2026年10月より下がったという意味ではありません/);
 assert.match(article.text,/販売システム（POS）に記録した注文金額を、前年の同じ月と比べた値/);
 assert.match(claims.limits,/全国を推計していません/);
 const sourceNote = text => {
  const history = 'https://mixidota2.github.io/gtm-factory-viewer/data/demand-archive/2026-11-07/';
  assert.ok(text.includes(history+'markets/aircon-rebound-divergence.md'));
  assert.ok(text.includes(history+'artifacts/series/2026-10-22/sellers/source-ledger.json'));
  assert.match(text,/9月の原表は現在の公開先から取得できず/);
  assert.match(text,/どちらのURLもHTTP 404/);
  assert.match(text,/10月資料や上期資料は、9月単月の原表の代わりには使っていません/);
  assert.doesNotMatch(text,/https:\/\/www\.jema-net\.or\.jp[^\s)]+\/2609ds(?:-comment\.pdf|\.xlsx)/);
 };
 sourceNote(article.text);
 assert.throws(() => sourceNote(article.text.replace(/どちらのURLもHTTP 404/, '再確認済み')));
 assert.throws(() => sourceNote(article.text+' https://www.jema-net.or.jp/stat/evefa20000004jb4-att/2609ds.xlsx'));
 assert.strictEqual(article.proxy_map,false);
 assert.ok(!data.themes.some(t=>t.memos.includes(article.id)));
};
