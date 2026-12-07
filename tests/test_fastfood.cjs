const fs=require('fs'),assert=require('assert/strict');
module.exports=function(candidate){
 const html=fs.readFileSync(candidate,'utf8'),d=JSON.parse(html.match(/<script id="snapshot-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
 const id='jp-fastfood-customer-count';const m=d.markets.filter(x=>x.id===id+'.md');assert.equal(m.length,1);assert.equal(m[0].proxy_map,false);
 const c=d.claims.filter(x=>x.claim_id===id+'-observation');assert.equal(c.length,1);assert.equal(c[0].text,m[0].summary);
 const article=m[0].text;
 assert.equal(article.split('\n')[0],'# '+m[0].title);
 assert.equal(article.split('\n\n')[1],c[0].text);
 assert(article.includes('1店舗当たりや既存店だけの客数の伸び率ではありません'));
 assert(article.includes('前年同月との差が何人だったかも分かりません'));
 for(const phrase of ['53社・21,868店','3.0%増','会員社以外も含む全国の客数','既存店の客数の伸び率にはなりません','個票','2019年','2026年12月2日','9月より10月の客数が多かったことを示す数字ではありません'])assert(article.includes(phrase),phrase);
 assert(article.includes('伸び率を単純平均しても1〜10月の累計の伸び率にはなりません。'));
 const rows=article.split('\n').filter(row=>row.startsWith('|')&&!row.startsWith('| ---')).map(row=>row.slice(1,-1).split('|').map(x=>x.trim()));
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
 console.log('PASS fastfood scope, exact table values and labels, uniqueness, sources and article parity');
};
