const assert=require('node:assert/strict'),vm=require('node:vm');
const fixtures=require('./archived_candidate_expectations.json');

function preflight(html, expectations=fixtures){
 const source=html.match(/<script id="snapshot-data" type="application\/json">([\s\S]*?)<\/script>/)?.[1];
 assert.ok(source,'Missing snapshot-data');
 const nodes={main:{focus(){}},'snapshot-data':{textContent:source},'candidate-count':{},'candidate-results':{}};
 const context=vm.createContext({document:{getElementById:id=>nodes[id]},window:{scrollTo(){}},route:''});
 function section(start,end){
  const from=html.indexOf(start),to=html.indexOf(end,from);
  assert.ok(from>=0&&to>from,'Candidate preflight could not find '+start);
  return html.slice(from,to);
 }
 vm.runInContext(section('const data=JSON.parse','function readSearchState')+
                 section('const candidateUpdates = ','function home(){'),context,{timeout:1000});
 const run=code=>vm.runInContext(code,context,{timeout:1000});
 const decode=value=>value.replace(/&(amp|lt|gt|quot|#39);/g,(_,e)=>({
  amp:'&',lt:'<',gt:'>',quot:'"','#39':"'"
 })[e]);
 const links=markup=>Array.from(markup.matchAll(/<a\b[^>]* href="([^"]+)"/g),m=>decode(m[1]));
 assert.deepEqual(Array.from(run('candidateUpdates.map(c=>c.id)')),Object.keys(expectations),'Archived candidate IDs');
 for(const [id,fixture] of Object.entries(expectations)){
  for(const query of fixture.queries){
   const terms=query.normalize('NFKC').toLocaleLowerCase().split(/\s+/);
   run('drawCandidateUpdates('+JSON.stringify(terms)+')');
   const result=links(nodes['candidate-results'].innerHTML).filter(u=>u.startsWith('#candidate/'));
   assert.equal(result.filter(u=>u==='#candidate/'+id).length,2,id+' search did not find both links: '+query);
   if(fixture.unique)assert.equal(result.length,2,id+' search is no longer unique: '+query);
  }
  run('renderCandidate('+JSON.stringify(id)+')');
  const body=nodes.main.innerHTML;
  const h1=body.match(/<h1\b[^>]*>([^<]+)<\/h1>/)?.[1];
  assert.ok(h1&&decode(h1).includes(fixture.heading),id+' missing heading: '+fixture.heading);
  const text=decode(body.replace(/<[^>]+>/g,' ')).replace(/\s+/g,' ');
  for(const fact of fixture.facts)assert.ok(text.includes(fact),id+' missing expected text: '+fact);
  const urls=links(body);
  if(fixture.sourceCount!==null)assert.equal(urls.filter(u=>u.startsWith('http')).length,fixture.sourceCount,id+' source count');
  for(const url of fixture.urls)assert.equal(urls.filter(u=>u===url).length,1,id+' missing or duplicate source: '+url);
 }
}

module.exports=preflight;

if(require.main===module){
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
 preflight(html);
 const stale=structuredClone(fixtures);
 const oldLighting='同じ範囲で購入量も増えたと確認できた項目には加えません';
 const currentLighting='需要地図では、支出が増えた一方で、同じ範囲で購入量も増えたかは未確認の項目として扱います。';
 const i=stale.lighting.facts.indexOf(currentLighting);
 assert.ok(i>=0,'Find the current lighting conclusion before replaying the old fixture');
 stale.lighting.facts[i]=oldLighting;
 assert.throws(()=>preflight(html,stale),{message:'lighting missing expected text: '+oldLighting});
 const mutants=[
  ['旅行人数の増加まで確認できた項目には加えません','人数は判断できません','foreign-package-travel'],
  ['002027477.xlsx','missing-source.xlsx','accommodation'],
  ['3月の増加額が12か月全体の増加額','3月の増加額は年間の増分','ritual-goods-gravestones'],
  ['1世帯当たり3,669円','1世帯当たり3,668円','cooking-appliances'],
 ];
 for(const [before,after,id] of mutants){
  assert.ok(html.includes(before), 'Mutation must apply: '+before);
  assert.throws(()=>preflight(html.replaceAll(before,after)),err=>err.message.startsWith(id+' '));
 }
 console.log('PASS 5 archived candidate routes, old lighting fixture and 4 content/search/source mutations');
}
