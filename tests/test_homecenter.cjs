const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=function(candidate){
 const d=JSON.parse(fs.readFileSync(candidate,'utf8').match(/<script id="snapshot-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
 const id='jp-homecenter-existing-stores';
 const markets=d.markets.filter(x=>x.id===id+'.md');
 const claims=d.claims.filter(x=>x.claim_id.startsWith(id+'-'));
 assert.equal(markets.length,1);assert.equal(claims.length,1);
 const [m]=markets,[c]=claims;
 const dir=path.join(__dirname,'../data/homecenter-existing-stores');
 assert.equal(m.text,fs.readFileSync(path.join(dir,'README.md'),'utf8'));
 assert.equal(m.text.split('\n')[0],'# '+m.title);
 assert.equal(m.text.split('\n\n')[1],m.summary);
 assert.equal(crypto.createHash('sha256').update(c.text).digest('hex'),'98aed5dedef7893832bbe86963e5d5ff10e075eeb0d1636b9f4f2da68b8c8144');
 assert.match(m.summary,/5社とも既存店の客数が前年の同じ月度を下回りました.*コーナン商事とジョイフル本田で増えました.*連結の全店に範囲を広げると、客数も2\.0%増えています/);
 assert.equal(c.kind,'observed_with_stated_scope');
 assert.equal(m.proxy_map,false);
 const receipt=JSON.parse(fs.readFileSync(path.join(dir,'2026-11.json'),'utf8'));
 assert.equal(receipt.checked_date,'2026-12-09');
 assert.deepEqual(receipt.periods,['2026-10 vs 2025-10','2026-11 vs 2025-11']);
 assert.deepEqual(receipt.metrics,['sales_pct','customer_count_pct','spend_per_customer_pct']);
 const rows=Object.entries(receipt.companies);
 assert.deepEqual(rows.map(([name,r])=>[name,r.same_store]),[
  ['コメリ',[['3.1','0.0','3.1'],['-0.6','-6.7','6.5']]],
  ['DCM',[['2.2','-0.5','2.7'],['-0.8','-6.2','5.7']]],
  ['コーナン商事',[['5.3','1.4','3.9'],['1.9','-3.6','5.8']]],
  ['ナフコ',[['-0.8','-2.4','1.6'],['-4.7','-7.8','3.3']]],
  ['ジョイフル本田',[['3.4','-0.8','4.3'],['2.5','-2.0','4.6']]]
 ]);
 const pct=v=>v==='0.0'?'0.0%':v.startsWith('-')?'−'+v.slice(1)+'%':'+'+v+'%';
 for(const [name,r] of rows){
  const [oct,nov]=r.same_store;
  assert.ok(m.text.includes('| '+(name==='ジョイフル本田'?name+'（速報・20日締め）':(name==='コーナン商事'?name:name+'（速報）'))+' | '+[oct[1],nov[1],nov[2],nov[0]].map(pct).join(' | ')+' |'));
  assert.match(r.sha256,/^[a-f0-9]{64}$/);
  assert.ok(m.text.includes(r.source),r.source);
  assert.equal(c.source_locators[name],r.locator);
 }
 assert.deepEqual(c.source_urls,rows.map(([,r])=>r.source));
 assert.equal(receipt.companies['コメリ'].nov_same_store_sales_excluding_kerosene_pct,'-1.4');
 assert.deepEqual(receipt.companies['コメリ'].by_format['ＰＲＯ既存店'][1],['10.6','-0.4','11.0']);
 assert.deepEqual(receipt.companies['コメリ'].by_format['Ｈ＆Ｇ既存店'][1],['-2.0','-7.7','6.1']);
 for(const s of ['前年の同じ月度','暦月ではなく、2026年10月21日から11月20日まで','既存店の売上は、コーナン商事とジョイフル本田で増えました','コタツや石油暖房は低調','どちらに客が多かったかは、この二つの率だけでは分かりません','灯油だけの売上の増減率は求められません','天候が売上をどれだけ動かしたかを測った結果ではありません','DCMはエンチョーを全店に含め、既存店には含めていません','全国のホームセンターの客数、各社の利益、売れた商品の点数はこの資料では分かりません','増減率を引き算しても新店や株式会社本田だけで客数がどれだけ増えたかは分かりません','買わずに帰った人まで客数に含めるのか','「客数」も同じ数え方かは確認できません','https://www.joyfulhonda.co.jp/ja/recruit/about.html','コメリは月初に出した速報値を翌月度に確定'])assert(m.text.includes(s),s);
 const full=[
  ['コメリ','-5.9','0.5'],
  ['DCM','-7.4','-1.5'],
  ['コーナン商事','-2.3','5.1'],
  ['ナフコ','-7.5','-4.6'],
  ['ジョイフル本田（連結）','2.0','6.7']
 ];
 const allTable=m.text.split('## 全店では')[1].split('## コメリは')[0];
 for(const [company,counts,sales] of full)assert.ok(allTable.includes('| '+company+' | '+pct(counts)+' | '+pct(sales)+' |'),company);
 assert.deepEqual(full.filter(([,n])=>Number(n)>0).map(([company])=>company),['ジョイフル本田（連結）']);
 assert.ok(allTable.includes('同社単体に限ると、全店でも客数は1.1%減っています。'));
 assert.match(allTable,/コメリでは既存店の売上が0\.6%減ったのに対して、全店では0\.5%増えました/);
 assert.match(allTable,/ジョイフル本田は既存店の客数が2\.0%減り、連結の全店では2\.0%増えました/);
 assert.deepEqual(receipt.companies['ジョイフル本田'].reported_periods,{
  '2026-10':['2026-09-21','2026-10-20'],'2026-11':['2026-10-21','2026-11-20']
 });
 const cum=receipt.joyful_honda_cumulative_customer_count;
 assert.deepEqual(cum.current_period,['2026-06-21','2026-11-20']);
 assert.deepEqual(cum.source_pages,{consolidated:1,non_consolidated:2});
 assert.deepEqual(cum.indices,{consolidated_all:'101.7',non_consolidated_all:'98.6',consolidated_existing:'97.7',non_consolidated_existing:'97.7'});
 assert.deepEqual(Object.values(cum.indices).map(x=>Number((Number(x)-100).toFixed(1))),[1.7,-1.4,-2.3,-2.3]);
 const evidenceParagraph=c.text.split('\n\n').at(-1);
 assert.match(evidenceParagraph,/連結の全店で1\.7%増えました.*単体の全店では1\.4%減り、既存店では連結・単体ともに2\.3%減りました/);
 const paragraph=allTable.split('\n\n').find(line=>line.startsWith('ジョイフル本田の11月度は暦月ではなく'));
 assert.ok(paragraph);
 assert.match(paragraph,/連結の全店で1\.7%増え、単体の全店で1\.4%減りました。既存店では連結も単体も2\.3%減りました/);
 assert.match(paragraph,/7〜11月度（6月21日から11月20日まで）.*各月の増減率の平均ではなく.*期間中の客数を足し、前年同期の合計と比べた.*増減率を引き算しても新店や株式会社本田だけで客数がどれだけ増えたかは分かりません/);
 assert.match(receipt.period_label_note,/共通の集計開始日・終了日ではありません/);
 assert.equal(rows.filter(([,r])=>Number(r.same_store[1][0])>0).length,2);
 assert.ok(rows.every(([,r])=>Number(r.same_store[1][1])<0&&Number(r.same_store[1][2])>0));
 assert.match(m.text,/\/data\/homecenter-existing-stores\/2026-11.json/);
 console.log('PASS home-center primary-source values, scope, article and evidence parity');
};
