// Exercise the actual renderer with saved public observations; no network needed.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const editorial=JSON.parse(html.match(/<script id="snapshot-data" type="application\/json">([\s\S]*?)<\/script>/)[1]).editorial;
const start=html.indexOf('function drawEditorialSearch(q){'),end=html.indexOf('function editorialHome()',start);
assert.ok(start>=0&&end>start);
const nodes=Object.fromEntries(['global-count','global-results','observation-results','editorial-search'].map(id=>[id,{}]));
const state={query:''};
const context=vm.createContext({editorial,state,document:{getElementById:id=>nodes[id]},esc:s=>String(s),globalCard:c=>c.id});
vm.runInContext(html.slice(start,end),context);
function search(query){state.query=query;context.q=query.normalize('NFKC').toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);vm.runInContext('drawEditorialSearch(q)',context);return [...nodes['observation-results'].innerHTML.matchAll(/href="#observation\/([^"]+)"/g)].map(m=>m[1]);}
const water='jp-water-sales-coastwise-quantity';
for(const query of [water,'2026-11-09','2026-10-28','000040521357','001610306.pdf','Sheet1!A75:E98',water+' 2026-11-09','ｊｐ－ｗａｔｅｒ－ｓａｌｅｓ－ｃｏａｓｔｗｉｓｅ－ｑｕａｎｔｉｔｙ'])assert.ok(search(query).includes(water),query);
assert.deepEqual(search(water),[water]);
assert.deepEqual(search(water+' no-such-metadata-token'),[]);
assert.deepEqual(search(''),[]);
assert.deepEqual(search('undefined'),[]);
assert.equal(nodes['editorial-search'].value,'undefined');
console.log('PASS actual observation search: ID, source/verification dates, source/method URLs, locator, AND/fullwidth, empty/no-match');

// Exercise the actual same-observation click handler without changing browser globals.
const navStart=html.indexOf("document.addEventListener('click',e=>{");
const navEnd=html.indexOf("window.addEventListener('hashchange',render);",navStart);
assert.ok(navStart>=0&&navEnd>navStart);
let handler,renders=0,prevented=0;
vm.runInNewContext(html.slice(navStart,navEnd),{document:{addEventListener:(type,fn)=>{assert.equal(type,'click');handler=fn;}},location:{hash:'#observation/'+water},render:()=>renders++});
const anchor={getAttribute:()=> '#observation/'+water,hasAttribute:()=>false,target:''};
function activate(extra={},link=anchor){handler({button:0,target:{closest:()=>link},preventDefault:()=>prevented++,...extra});}
activate();assert.equal(renders,1);assert.equal(prevented,1);
for(const extra of [{button:1},{ctrlKey:true},{metaKey:true},{shiftKey:true},{altKey:true},{defaultPrevented:true}])activate(extra);
for(const link of [null,{...anchor,target:'_blank'},{...anchor,hasAttribute:()=>true},{...anchor,getAttribute:()=> '#observation/other'}])activate({},link);
assert.equal(renders,1);assert.equal(prevented,1);
activate({}, {...anchor,target:'_self'});assert.equal(renders,2);assert.equal(prevented,2);
console.log('PASS actual observation re-selection handler: same route, modified/default-prevented clicks, new tab and download preserved');

// Read/share only recognized search parameters; links are explicit, never auto-written.
const searchStart=html.indexOf('function readSearchState(search){');
const searchEnd=html.indexOf('const state={theme:',searchStart);
assert.ok(searchStart>=0&&searchEnd>searchStart);
const shareState={query:'',filter:'all',kind:'all'};
const shareContext=vm.createContext({URLSearchParams,data:{themes:[{id:'3'}]},state:shareState,location:{pathname:'/gtm-factory-viewer/'}});
vm.runInContext(html.slice(searchStart,searchEnd),shareContext);
const restore=s=>JSON.parse(JSON.stringify(shareContext.readSearchState(s)));
assert.deepEqual(restore(''),{query:'',filter:'all',kind:'all'});
assert.deepEqual(restore('?q=%E4%BF%9D%E9%99%BA&filter=3&kind=regular'),{query:'保険',filter:'3',kind:'regular'});
assert.deepEqual(restore('?q=test&filter=invalid&kind=invalid'),{query:'test',filter:'all',kind:'all'});
shareState.query='保険 & <script> + # 日本';shareState.filter='3';shareState.kind='regular';
const shared=shareContext.searchPermalink('#library');
assert.ok(shared.startsWith('/gtm-factory-viewer/?'));
assert.ok(shared.endsWith('#library'));
assert.equal(new URL(shared,'https://example.test').searchParams.get('q'),shareState.query);
assert.deepEqual(restore(new URL(shared,'https://example.test').search),shareState);
shareState.query='';shareState.filter='all';shareState.kind='all';
assert.equal(shareContext.searchPermalink('#questions'),'/gtm-factory-viewer/#questions');
console.log('PASS actual search permalink helpers: Unicode/special characters, recognized filters, invalid/default values and clean reset');

// Overseas routes must move focus to the freshly rendered article, like other readers.
const globalStart=html.indexOf('function renderGlobal(id){');
const globalEnd=html.indexOf('const candidateUpdates',globalStart);
assert.ok(globalStart>=0&&globalEnd>globalStart);
for(const id of ['example','missing']){
 const main={innerHTML:'',focus(options){assert.equal(options.preventScroll,true);this.focused=true;}};
 const doc={title:'',getElementById:key=>{assert.equal(key,'main');return main;}};
 const ctx=vm.createContext({document:doc,window:{scrollTo:(x,y)=>assert.deepEqual([x,y],[0,0])},editorial:{cards:[{id:'example',title:'Example',entry:'Entry',observations:[],body:'Body',text:'Text'}],world_coverage_statement:'Scope'},esc:String,questionLinks:()=>'',markdown:s=>s,route:''});
 vm.runInContext(html.slice(globalStart,globalEnd),ctx);
 ctx.renderGlobal(id);
 assert.equal(main.focused,true);
 assert.equal(ctx.route,'memo');
 assert.ok(main.innerHTML.includes(id==='example'?'Example':'記事が見つかりません'));
}
console.log('PASS overseas reader focuses main for known and missing articles');

// The domestic search label includes the summary displayed on each result card.
const libraryData=JSON.parse(html.match(/<script id="snapshot-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const libraryStart=html.indexOf('function drawCards(){');
const libraryEnd=html.indexOf('const editorial=data.editorial;',libraryStart);
assert.ok(libraryStart>=0&&libraryEnd>libraryStart);
const libraryNodes=Object.fromEntries(['result-count','card-results','filter'].map(id=>[id,{}]));
const libraryState={query:'',filter:'all',kind:'all'};
const libraryContext=vm.createContext({
 data:libraryData,state:libraryState,document:{getElementById:id=>libraryNodes[id],querySelectorAll:()=>[]},
 drawClaims:()=>false,drawEditorialSearch:()=>{},drawCandidateUpdates:()=>{},card:m=>'<i data-memo="'+m.id+'"></i>'
});
vm.runInContext(html.slice(libraryStart,libraryEnd),libraryContext);
function searchLibrary(query,filter='all',kind='all'){
 Object.assign(libraryState,{query,filter,kind});
 libraryContext.drawCards();
 return [...libraryNodes['card-results'].innerHTML.matchAll(/data-memo="([^"]+)"/g)].map(m=>m[1]);
}
const summaryMemo=libraryData.markets.find(m=>m.id==='jp-careplan-link-surge.md');
const summaryTerm='有効ライセンスを数えて算出した導入率';
assert.ok(summaryMemo.summary.includes(summaryTerm));
assert.ok(!summaryMemo.text.includes(summaryTerm));
const ownTheme=libraryData.themes.find(t=>t.memos.includes(summaryMemo.id));
const anotherTheme=libraryData.themes.find(t=>!t.memos.includes(summaryMemo.id));
assert.deepEqual(searchLibrary(summaryTerm),[summaryMemo.id]);
assert.deepEqual(searchLibrary(summaryTerm+' '+summaryMemo.id,ownTheme.id,'regular'),[summaryMemo.id]);
assert.deepEqual(searchLibrary(summaryTerm,anotherTheme.id),[]);
assert.deepEqual(searchLibrary(summaryTerm,'all','proxy'),[]);
assert.deepEqual(searchLibrary(summaryTerm+' 存在しない検索語'),[]);
console.log('PASS actual domestic search: matches displayed summary and respects AND/theme/type filters');

// Numeric values and units shown in the observation details are searchable.
const numericSearchCases=[
 ['48798426','es-nights'],
 ['４８７９８４２６','es-nights'],
 ['es-nights 48798426','es-nights'],
 ['平均購入単価は100g当たりの円','jp-coffee'],
 ['149258 百万トンキロ',water],
];
for(const [query,id] of numericSearchCases)assert.ok(search(query).includes(id),query);
assert.deepEqual(search('es-nights 149258'),[]);
console.log('PASS actual observation search: displayed numeric values and units, fullwidth normalization and AND');

// An article opened from outside the domestic library must return to its heading.
const routeStart=html.indexOf('function render(){');
const routeEnd=html.indexOf("document.getElementById('snapshot').textContent=",routeStart);
assert.ok(routeStart>=0&&routeEnd>routeStart);
for(const {top,bottom,hash,expected} of [
 {top:1200,bottom:2000,hash:'#markets/jp-careplan-link-surge.md',expected:'library'},
 {top:-100,bottom:1000,hash:'#markets/jp-careplan-link-surge.md',expected:450},
 {top:-1200,bottom:-40,hash:'#markets/jp-careplan-link-surge.md',expected:'library'},
 {top:-100,bottom:1000,hash:'#global/es-hotel',expected:'library'},
 {top:-100,bottom:1000,hash:'#candidate/example',expected:'library'},
]){
 const moves=[],location={hash},main={innerHTML:'',focus(){},querySelectorAll:()=>[]};
 const library={getBoundingClientRect:()=>({top,bottom}),scrollIntoView:()=>moves.push('library')};
 const ctx=vm.createContext({
   route:'home',homeScroll:900,location,window:{scrollY:450,scrollTo:(_,y)=>moves.push(y)},
   document:{getElementById:id=>id==='library'?library:main},data:{markets:[]},
   renderGlobal:()=>{ctx.route='memo';},renderCandidate:()=>{ctx.route='memo';},home(){}
 });
 vm.runInContext(html.slice(routeStart,routeEnd),ctx);
 ctx.render();
 location.hash='#library';
 ctx.render();
 assert.equal(moves.at(-1),expected,hash+' / '+top);
}
console.log('PASS actual library return: outside opens the library heading; inside restores the list position');

// Returning from a reader must not move focus away from an opened observation.
{
 const start=html.indexOf('function render(){');
 const end=html.indexOf("document.getElementById('snapshot').textContent=",start);
 assert.ok(start>=0&&end>start);
 for(const [initialRoute,hash,expected] of [
  ['memo','#observation/es-nights','summary'],
  ['home','#observation/es-nights','summary'],
  ['memo','#observation/missing','main'],
 ]){
  const calls=[],main={focus(opts){assert.equal(opts.preventScroll,true);calls.push('main');}};
  const summary={focus(opts){assert.equal(opts.preventScroll,true);calls.push('summary');}};
  const card={open:false,querySelector(sel){assert.equal(sel,'summary');return summary;},scrollIntoView(){assert.equal(this.open,true);}};
  const document={getElementById:id=>id==='main'?main:id==='observation-es-nights'?card:null};
  vm.runInNewContext(html.slice(start,end)+'\nrender();',{location:{hash},document,home(){},route:initialRoute});
  assert.deepEqual(calls,[expected],initialRoute+' '+hash);
 }
}
console.log('PASS observation focus: opened card keeps focus after a reader; missing card falls back to main');
