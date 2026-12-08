const fs = require('node:fs'),path = require('node:path'),vm = require('node:vm'),a = require('node:assert/strict');
function renderHome(html){
 const appScripts=[...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)].filter(m=>!m[1].includes('application/json'));
 a.equal(appScripts.length,1,'expected exactly one executable inline script');
 new vm.Script(appScripts[0][2],{filename:'index.html inline JavaScript'});
 const snapshot = html.match(/<script id="snapshot-data" type="application\/json">([\s\S]*?)<\/script>/)[1];
 const start = html.indexOf('const data=JSON.parse('), end=html.indexOf('function readSearchState(');
 const first = html.indexOf('function home(){'), last=html.indexOf('function render(){',first);
 a.ok(start>=0&&end>start&&first>end&&last>first);
 const claimCode=['const claimLabels=','function locatorDetails(','function claimCard('].map(prefix=>{
  const lines=html.split('\n').filter(line=>line.startsWith(prefix));
  a.equal(lines.length,1,prefix);
  return lines[0];
 }).join('\n');
 const main={};
 const noop=()=>'',ctx={document:{getElementById:id=>id==='main'?main:id==='snapshot-data'?{textContent:snapshot}:{addEventListener:noop},querySelectorAll:()=>[]}};
 Object.assign(ctx,{drawTheme:noop,drawQuestion:noop,drawCards:noop,candidateUpdates:[],editorialHome:noop,candidateHome:noop,themeButton:noop,chart:noop,comparison:noop,state:{query:'',filter:'all',kind:'all'}});
 vm.runInNewContext(html.slice(start,end)+"\n"+claimCode+"\n"+html.slice(first,last)+"\nhome();",ctx);
 return main.innerHTML;
}
function overviewIn(home){
 const output=home.match(/<details class="overview" id="overview">[\s\S]*?<div class="prose">([\s\S]*?)<\/div><\/details>/);
 a.ok(output,'rendered overview exists');return output[1];
}
function verify(candidate){
 const root=path.dirname(candidate);
 const html=fs.readFileSync(candidate,'utf8');
 const home=renderHome(html);
 const claims=JSON.parse(html.match(/<script id="snapshot-data" type="application\/json">([\s\S]*?)<\/script>/)[1]).claims;
 a.match(home,/<aside class="hero-note">[\s\S]*?主要記事の内容を更新した日：/);
 for(const {claim_id} of claims) a.ok(home.includes('id="claim-'+claim_id+'"'),claim_id+' must render on the homepage');
 const overview=overviewIn(home);
 const prefix='data/demand-archive/2026-11-07/historical/';
 const site='https://mixidota2.github.io/gtm-factory-viewer/';
 const links=[['research-method.md','需要研究の読み方'],['interpretation-limitations.md','需要分析で区別するもの']];
 const anchor=([name,label])=>'<a href="'+site+prefix+name+'" target="_blank" rel="noopener noreferrer">'+label+'</a>';
 const entry=' <p>2026年10月時点の調査資料：'+anchor(links[0])+'、'+anchor(links[1])+'。</p>';
 const navigation = content => {
  a.ok(content.endsWith(entry));
  for(const link of links) a.equal(content.split(anchor(link)).length-1,1);
 };
 navigation(overview);
 a.throws(()=>navigation(overview.replace('2026年10月時点の調査資料','現在の調査結果')));
 a.throws(()=>navigation(overview.replace('research-method.md','research-method-v2.md')));
 for(const [file] of links) a.ok(fs.readFileSync(path.join(root,prefix,file),'utf8').startsWith('> 歴史的な研究記録です。現在の需要を確認した資料ではありません。'));
 const methods = fs.readFileSync(path.join(root,prefix,links[0][0]),'utf8');
 const limits = fs.readFileSync(path.join(root,prefix,links[1][0]),'utf8');
 const methodClaims = [
  ['今の値が高いことと、前より伸びたことは別です。','今の値が高ければ、前より伸びたと言えます。'],
  ['変更があっただけで支出や利用が増えたとは言えません。','変更があれば支出や利用が増えたと言えます。'],
  ['順位の入れ替わりや資料の更新も、需要の拡大が続いた証拠にはなりません。','順位の入れ替わりや資料の更新は、需要の拡大が続いた証拠になります。'],
  ['この範囲には調査対象に選ばれた世帯によるばらつき、つまり標本誤差が入っていません。','この範囲には標本誤差も入っています。'],
  ['この比較から「その期間に出た求人の何割を埋められたか」は分かりません。','この比較から「その期間に出た求人の何割を埋められたか」が分かります。'],
 ];
 const limitsClaims = [
  ['全国の導入率が同じ方向に変わったとは判断しません。','全国の導入率が同じ方向に変わったと判断します。'],
  ['アプリの順位やGitHubでの注目からも、利用者数や売上額は分かりません。','アプリの順位やGitHubでの注目からも、利用者数や売上額が分かります。'],
  ['二つの金額を割って正確な販売経路の割合は求めません。','二つの金額を割って正確な販売経路の割合を求めます。'],
  ['コンビニなどで支払った保険料も含み、ネットで決済した金額だけを数えたものではありません。','コンビニなどで支払った保険料は対象外で、ネットで決済した金額だけを数えます。'],
 ];
 for(const [record,claims] of [[methods,methodClaims],[limits,limitsClaims]]){
  const check=content=>{for(const [correct] of claims){a.ok(content.includes(correct),correct);}};
  check(record);
  for(const [correct,bad] of claims){a.throws(()=>check(record.replace(correct,bad)));}
 }
 console.log('PASS startup JavaScript compiles; homepage renders its freshness banner and every real claim card; historical overview links and mutations');
 return {overview,entry};
};
module.exports=verify;
module.exports.renderHome=renderHome;
