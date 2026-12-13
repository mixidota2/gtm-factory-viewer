const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
module.exports=function(candidate){
 const html=fs.readFileSync(candidate,'utf8'),d=JSON.parse(html.match(/<script id="snapshot-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
 const id='jp-fastfood-customer-count';const m=d.markets.filter(x=>x.id===id+'.md');assert.equal(m.length,1);assert.equal(m[0].proxy_map,false);
 const c=d.claims.filter(x=>x.claim_id===id+'-observation');assert.equal(c.length,1);assert.equal(c[0].text.split('\n\n')[0],m[0].summary);
 const article=m[0].text;
 assert.equal(article.split('\n')[0],'# '+m[0].title);
 assert.equal(article.split('\n\n')[1],m[0].summary);
 const category=c[0].text.split('\n\n').at(-1);
 assert.equal(article.split(category).length,2);
 assert.match(category,/和風が最も高く、5,478店で7[.]0%増.*持ち帰り米飯・回転寿司で、4,160店で1[.]6%増.*店の数は和風で2[.]1%増え.*0[.]5%減りました.*同じ店舗だけを比べた結果ではありません/);
 assert.match(c[0].source_locators.category_october,/PDF2頁.*10月度全店データ/);
 // Manually checked against the rendered PDF table, not reconstructed from a store total.
 const bytes=fs.readFileSync(path.join(__dirname,'fixtures/jfnet-fastfood-2026-10.json'));
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),'4f149996425ef7fa1e2547fc6f8da8895cac3c616c1b05c6ed61284e6ac5fc79','JF table transcription changed; recheck each row against PDF page 2');
 const jf=JSON.parse(bytes);
 assert.ok(c[0].source_urls.includes(jf.source_url));
 const entries=Object.entries(jf.groups);
 assert.deepEqual(entries.map(([name])=>name),['洋風','和風','麺類','持ち帰り米飯・回転寿司','その他']);
 const byCustomers=[...entries].sort((a,b)=>b[1].customers-a[1].customers);
 const [highName,high]=byCustomers.at(0),[lowName,low]=byCustomers.at(-1);
 const count=n=>n.toLocaleString('en-US');
 const change=p=>Math.abs(p-100).toFixed(1)+'%'+(p<100?'減':'増');
 assert.ok(category.includes(highName+'が最も高く、'+count(high.shops)+'店で'+change(high.customers)));
 assert.ok(category.includes(lowName+'で、'+count(low.shops)+'店で'+change(low.customers)));
 assert.ok(category.includes('店の数は'+highName+'で'+change(high.shop_count)+'え'));
 assert.ok(category.includes(lowName+'で'+change(low.shop_count)+'りました'));
 assert.equal(entries.reduce((sum,[,r])=>sum+r.shops,0),jf.total.shops);
 assert.ok(article.includes(jf.total.companies+'社・'+count(jf.total.shops)+'店'));
 assert.ok(m[0].summary.includes(change(jf.total.customers)+'えました'));
 // Companies can occur in more than one category; their row counts cannot give the total.
 assert.ok(entries.reduce((sum,[,r])=>sum+r.companies,0)>jf.total.companies);
 assert.match(article.split('\n\n')[2],/11月.*既存店の客数.*4チェーンとも10月.*1\.8%.*協会が集計するファーストフード店全体の11月の結果ではありません/);
 assert(article.includes('1店舗当たりや既存店だけの客数の伸び率ではありません'));
 assert(article.includes('前年同月との差が何人だったかも分かりません'));
 for(const phrase of ['53社・21,868店','3.0%増','会員社以外も含む全国の客数','既存店の客数の伸び率にはなりません','個票','2019年','2026年12月2日','9月より10月の客数が多かったことを示す数字ではありません'])assert(article.includes(phrase),phrase);
 assert(article.includes('伸び率を単純平均しても1〜10月の累計の伸び率にはなりません。'));
 const novel=article.split('## 11月は、4チェーンの既存店で客数の伸びが鈍った')[1];
 assert.equal(typeof novel,'string');
 const rows=article.split('## 11月は、4チェーンの既存店で客数の伸びが鈍った')[0].split('\n').filter(row=>row.startsWith('|')&&!row.startsWith('| ---')).map(row=>row.slice(1,-1).split('|').map(x=>x.trim()));
 assert.deepEqual(rows,[
  ['2025年','客数の増加率（前年同期比）'],
  ['年間','3.0%'],['1〜3月','2.5%'],['4〜6月','2.2%'],['7〜9月','3.6%'],['10〜12月','3.5%'],
  ['2026年','客数の増加率（前年同月比）'],
  ...['5.6%','4.9%','3.3%','6.9%','6.1%','2.2%','3.9%','3.7%','3.4%','5.6%'].map((v,i)=>[(i+1)+'月',v]),
  ['指標','2025年（前年比）','2026年10月（前年同月比）'],
  ['売上','+7.5%','+8.9%'],['客数','+3.0%','+5.6%'],['客単価（客1人当たりの売上）','+4.4%','+3.2%'],['店舗数','+1.4%','+1.7%'],
 ]);
 assert.equal(fs.readFileSync(require('path').join(__dirname,'../data/fastfood-customer-count/README.md'),'utf8'),article);
 assert.deepEqual(c[0].source_urls.map(url=>url.split('/').pop()),['nenkandata-2025.pdf','getujidata-2026-10.pdf']);c[0].source_urls.forEach(url=>assert(article.includes(url)));
 const receipt=JSON.parse(fs.readFileSync(require('path').join(__dirname,'../data/fastfood-customer-count/2026-11-examples.json'),'utf8'));
 assert.equal(receipt.checked_date,'2026-12-09');
 assert.deepEqual(receipt.metrics,['oct_customer_change','nov_customer_change','nov_spend_per_customer_change','nov_sales_change']);
 const release=novel.split('## 出典')[0];
 const supplemental=release.split('\n').filter(r=>r.startsWith('|')&&!r.startsWith('| ---')).map(r=>r.slice(1,-1).split('|').map(x=>x.trim()));
 assert.deepEqual(supplemental,[
  ['チェーン','10月の客数','11月の客数','11月の客単価','11月の売上'],
  ['マクドナルド','+5.7%','+4.8%','+2.9%','+7.8%'],
  ['吉野家','+9.2%','+5.8%','+5.1%','+11.3%'],
  ['すき家','+4.7%','+1.2%','+5.3%','+6.5%'],
  ['松屋フーズの牛めし事業店（速報）','+3.1%','−1.8%','+0.9%','−1.0%'],
 ]);
 assert.deepEqual(receipt.rows.map(r=>[r.label,...r.values]),supplemental.slice(1));
 assert.equal(receipt.rows.length,4);
 for(const r of receipt.rows){
  assert.match(r.source_sha256,/^[a-f0-9]{64}$/);
  assert(article.includes(r.source)&&article.includes(r.locator));
 }
 for(const boundary of ['11月の客数が10月より少なかったことを示す数字ではありません','1日当たりの平均','改装などで一時休業した店を除きます','4チェーンの数字を平均しても','最新の集計は10月です'])assert(release.includes(boundary),boundary);
 const extra=d.claims.filter(x=>x.claim_id===id+'-nov-chain-examples');
 assert.equal(extra.length,1);
 assert.deepEqual(extra[0].source_urls,receipt.rows.map(x=>x.source));
 assert.equal(extra[0].kind,'observed_with_stated_scope');
 assert.match(extra[0].text,/客数の実数や、11月に全国/);
 assert.match(extra[0].verification.read_scope,/1日平均/);
 assert.ok(article.includes(receipt.aggregate_source));
 console.log('PASS fastfood scope, exact table values and labels, uniqueness, sources and article parity');
};
