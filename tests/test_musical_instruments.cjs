const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const assert=require('node:assert/strict');
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');

module.exports=function(candidate){
 const data=JSON.parse(fs.readFileSync(candidate,'utf8').match(/<script id="snapshot-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
 const dir=path.resolve(__dirname,'..');
 const receipts=fs.readFileSync(path.join(dir,'data/musical-instruments-household-spend/receipts.json'));
 assert.equal(sha(receipts),'52e90f5326b70508ebf94e92e2e3f90e09e26ea34064e5107a23a5e8cb5286a4','e-Stat verified table receipt bytes');
 const source=JSON.parse(receipts);
 const expected={
  '2025-08':['000040348872','000040348873',57403,37],
  '2026-08':['000040512577','000040512578',42270,50],
  '2025-10':['000040378343','000040378344',32144,41],
  '2026-10':['000040536269','000040536270',26173,36],
 };
 const links=Object.values(source).map(r=>r.source_url);
 for(const [month,[table61,table62,amount,ratio]] of Object.entries(expected)){
  for(const [table,file,value,unit] of [['6-1',table61,amount,'円'],['6-2',table62,ratio,'1万分比']]){
   const row=source[month+'-'+table];
   assert.deepEqual([row.source_id,row.sheet,row.cell,row.period,row.item_code,row.item,row.area,row.unit,row.value],
    [file,'二人以上世帯','N41',month,'27','楽器（部品を含む）','全国',unit,value]);
   assert.equal(row.source_url,'https://www.e-stat.go.jp/stat-search/file-download?statInfId='+file+'&fileKind=0');
   assert.match(row.sha256,/^[a-f0-9]{64}$/);
   assert.ok(Number.isInteger(row.bytes)&&row.bytes>0);
  }
 }
 assert.equal(links.length,8);
 assert.equal(new Set(links).size,8);
 const id='jp-musical-instruments-household-spend';
 const matches=data.markets.filter(m=>m.id===id+'.md');
 assert.equal(matches.length,1);
 const [m]=matches;
 assert.equal(m.proxy_map,false);
 assert.equal(sha(m.text),'451ff1f91a6f19575e27d830ac33755a9bcb8e33f25d50221c0d7796f237ff36');
 assert.deepEqual(m.text.split('\n\n').slice(0,2),['# '+m.title,m.summary]);
 const claims=data.claims.filter(c=>c.claim_id.startsWith(id+'-'));
 assert.equal(claims.length,1);
 const [c]=claims;
 assert.equal(c.claim_id,id+'-observation');
 assert.equal(c.text,m.summary);
 assert.equal(c.kind,'observed_with_stated_scope');
 assert.deepEqual(c.source_urls,links);
 assert.match(c.population_denominator,/全国の二人以上の世帯.*支出した世帯だけ/);
 const formatted=n=>n.toLocaleString('en-US');
 for(const mon of ['08','10']){
  const p=expected['2025-'+mon],t=expected['2026-'+mon], label=String(+mon)+'月';
  assert.deepEqual(c.values['2025年'+label],[p[3],p[2]]);
  assert.deepEqual(c.values['2026年'+label],[t[3],t[2]]);
  assert.ok(m.text.includes('| '+label+' | '+p[3]+' → '+t[3]+' | '+formatted(p[2])+'円 → '+formatted(t[2])+'円 |'));
  for(const row of [p,t]) assert.ok(m.summary.includes((row[3]/100).toFixed(2)+'%'));
 }
 for(const phrase of ['購入した楽器の点数','同じ世帯を追った比較でもありません','調査のばらつき','最後の月','総務省の別の統計である「家計調査」','31.0%の増加を'])assert.ok(m.text.includes(phrase));
 assert.equal(sha(fs.readFileSync(path.join(dir,'data/demand-archive/2026-11-07/reports/2026-10-23.md'))),
  '68807afccb8cf86b31d17dd40715ed97304bf426e267ec53ead29a68865ce292','published 10/23 archive retained');
 console.log('PASS musical instruments: exact copy, separate survey scopes, official cell receipt, unchanged archive');
};
