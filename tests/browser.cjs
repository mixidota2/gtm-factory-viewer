// Candidate browser regression: original fixture assertions + independent candidate checks first.
const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
const path=require('node:path');
const {waitForArticle,waitForClaim}=require('./wait_for_route.cjs');
const preflight=require('./combined_preflight.cjs');
const {checkElectronicPrescriptionArticle}=preflight;
const html=Buffer.from(preflight(path.resolve(process.argv.slice(2).find(a=>!a.startsWith('--')) || path.join(__dirname,'../index.html'))));
if(process.argv.includes('--preflight-only'))process.exit(0);
const {chromium}=require('playwright');
const data=JSON.parse(html.toString().match(/<script id="snapshot-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const epPrefix='jp-e-prescription-clinic-lag-';
const ep=data.markets.find(m=>m.id==='jp-e-prescription-clinic-lag.md');assert.ok(ep);
const beforeFonts=process.argv.includes('--font-before');
async function recordFonts(page, width) {
 const sample='需要の変化を読む。支出、利用時間、導入状況。あいうえおアイウエオ';
 await page.evaluate(text=>{
  const node=document.createElement('p');node.id='font-evidence-probe';node.textContent=text;
  node.style.cssText='font:inherit;font-size:24px;background:white;color:black;padding:16px;';
  document.querySelector('.hero').prepend(node);
 },sample);
 await page.evaluate(()=>document.fonts.ready);
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('DOM.enable');
 await cdp.send('CSS.enable');
 const {root}=await cdp.send('DOM.getDocument');
 const records=[];
 for(const selector of ['.hero h1','#font-evidence-probe']){
  const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector});
  const {fonts}=await cdp.send('CSS.getPlatformFontsForNode',{nodeId});
  records.push({selector,cssFamily:await page.locator(selector).evaluate(n=>getComputedStyle(n).fontFamily),fonts});
 }
 const coverage=records[1].fonts.map(font=>{
  const charset=execFileSync('fc-match',['-f','%{charset}',font.familyName],{encoding:'utf8'}).trim();
  const ranges=charset.split(/\s+/).map(x=>x.split('-').map(n=>parseInt(n,16)));
  const missing=[...new Set(sample)].filter(c=>!ranges.some(([a,b=a])=>c.codePointAt(0)>=a&&c.codePointAt(0)<=b));
  return {family:font.familyName,glyphCount:font.glyphCount,charset,missing};
 });
 const phase=beforeFonts?'before':'after';
 const evidence={phase,viewportWidth:width,chrome:await page.context().browser().version(),sample,records,coverage,japaneseFonts:execFileSync('fc-list',[':lang=ja','family','file'],{encoding:'utf8'})};
 fs.writeFileSync(`browser-evidence/fonts-${phase}-${width}.json`,JSON.stringify(evidence,null,2));
 console.log('FONT EVIDENCE '+JSON.stringify({phase,width,records,coverage:coverage.map(({charset,...x})=>x),japaneseFonts:evidence.japaneseFonts}));
 await page.screenshot({path:`browser-evidence/font-${phase}-${width}.png`});
 await cdp.detach();
 await page.locator('#font-evidence-probe').evaluate(n=>n.remove());
 if(!beforeFonts){
  assert.ok(coverage.some(f=>f.glyphCount>0&&f.missing.length===0&&/Noto.*CJK/.test(f.family)),'Chrome must use a CJK font covering the Japanese sample');
 }
}

const server = http.createServer(require('./static_server.cjs')(html));
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base=`http://127.0.0.1:${server.address().port}/`;
 let browser;
 try {
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH || '/usr/bin/google-chrome',headless:true,chromiumSandbox:true});
  fs.mkdirSync('browser-evidence',{recursive:true});
  for(const viewport of [{width:1440,height:1000},{width:390,height:844},{width:768,height:1024},{width:360,height:800}]){
   const page=await browser.newPage({viewport});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
   await page.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
   await page.goto(base);
   const freshness=await page.locator('.hero-note .meta').filter({hasText:'主要記事の内容を更新した日：'}).innerText();
   const proseUpdate=await page.locator('.hero-note .meta').filter({hasText:'文章を見直した日：'}).innerText();
   assert.ok(freshness.includes('主要記事の内容を更新した日：2026年12月11日（日本時間）'));
   assert.ok(freshness.includes('電子処方箋の11月分'));
   assert.ok(freshness.includes('すべての記事の資料を調べ直したわけではありません'));
   assert.ok(!freshness.includes('2026年11月18日'));
   assert.ok(proseUpdate.includes('文章を見直した日：2026年11月18日'));
   assert.ok(proseUpdate.includes('この日に全資料を調べ直したわけではありません'));
   assert.ok(proseUpdate.includes('資料の公表日、データの対象期間、確認した範囲は各記事'));
   assert.ok(!proseUpdate.includes('2026年12月2日'));
   assert.ok((await page.locator('.hero-note').innerText()).includes('海外からも4例を掲載しています。この比較は世界全体を代表するものではありません。'));
   assert.equal(await page.locator('#snapshot').innerText(),'主要記事の内容を更新した日：2026年12月11日（日本時間） · 文章を見直した日：2026年11月18日 · 資料の公表日と対象期間は各記事へ');

   assert.ok((await page.locator('#candidates .meta').innerText()).includes('海外パック旅行が2026年10月18〜19日、照明の月次支出・出荷が11月18日、宿泊料が11月2日'));
   assert.equal(await page.locator('.hero-note a[href="#candidates"]').innerText(),'調査を続ける候補5件を読む');
   await recordFonts(page,viewport.width);
   if(beforeFonts){await page.close();continue;}
   const overviewPanel=page.locator('#overview');
   await overviewPanel.locator('summary').click();
   const overviewText=await overviewPanel.innerText();
   for(const phrase of ['約3.61億回','約4.15億回','約4,100万回で約43%','この二つの割合の分母は645人'])
    assert.ok(overviewText.includes(phrase),phrase);
   const overviewVideo=overviewPanel.locator('p').filter({hasText:'スマホや携帯電話で動画投稿・共有サイトを見た日だけを数えると'});
   assert.equal(await overviewVideo.count(),1);
   assert.match(await overviewVideo.innerText(),/32[.]31%から31[.]86%に下がりました.*35[.]96分から38[.]32分に延びました/);
   assert.match(overviewText,/2025年11月の23[.]9%から2026年11月の33[.]2%.*実際に電子処方箋を発行した割合ではありません/);
   assert.match(overviewText,/2025年5月末の5[.]3%から2026年10月末の61[.]3%.*実際にデータを送受信した事業所の割合ではありません/);
   await overviewPanel.locator('summary').click();
   assert.equal(await page.locator('#card-results a.card').count(),20);
   for(const theme of data.themes){
    await page.locator(`[data-theme="${theme.id}"]`).click();
    const detail=page.locator('#theme-detail');
    if(theme.id==='1'){
     const social=await detail.innerText();
     for(const phrase of ['13〜19歳（各年度140人）','75.0%から69.3%に下がりました','32.31%から31.86%に下がりました','35.96分から38.32分に延びました','平日3,600日分','同じ総務省調査','13〜19歳向けの動画をどこで配信するか'])
      assert.ok(social.includes(phrase),phrase);
    }
    assert.ok((await detail.innerText()).includes(theme.title));
    assert.deepEqual(await detail.locator('h4').allTextContents().then(xs=>xs.slice(0,3)),['利用者にどう役立つか','この数字だけでは分からないこと','次に確かめること']);
    if(theme.id==='2'){
     const care=await detail.innerText();
     for(const phrase of ['有効ライセンス数を全国の対象事業所数で割った','2025年5月末は5.3%、2026年10月末は61.3%','居宅介護支援は69.8%、訪問介護は54.1%','22事業所では6.11時間から5.72時間','月平均は0.73時間増えました','送受信が必要だった取引先のうち'])
      assert.ok(care.includes(phrase),phrase);
    }
    if(theme.id==='3'){
     const insurance=await detail.innerText();
     for(const phrase of ['全国の二人以上の世帯全体の平均','1,255.7円から2026年の同じ期間の1,386.4円','コンビニなどで支払った場合も含みます','金額を割ってもネットで手続きした割合にはなりません','手続きが完了した契約を分母'])
      assert.ok(insurance.includes(phrase),phrase);
    }
    if(theme.id==='4'){
     const security=await detail.innerText();
     for(const phrase of ['住宅は103,199か所増えました','「住宅以外」は1,247か所減りました','世帯数や新規契約数ではありません','6,316か所から6,886か所','以前の集計で物価を調整した参考値','新たに契約した件数、解約した件数'])
      assert.ok(security.includes(phrase),phrase);
    }
    if(theme.id==='5'){
     const tv=await detail.innerText();
     for(const phrase of ['全再生に占めるテレビの割合は約33%から約35%','約4,100万回（約43%）','約5,400万回はテレビ以外','人を1人ずつ数えた結果ではありません','同じ月にテレビで見た人が他の端末でも見ているか'])
      assert.ok(tv.includes(phrase),phrase);
     for(const phrase of ['5.4億回','6.35億回','1.79億回','2.2億回','約33%から約35%','5,306万','653億円','645人','79.2%','63.1%','前年同月どうしの比較ではありません'])
      assert.ok(tv.includes(phrase),phrase);
    }
    const copy=theme.text.split('\n\n');
    assert.deepEqual((await detail.locator(':scope > p').allTextContents()).slice(0,copy.length),copy);
   }
   await page.locator('#search').fill('保険');
   assert.ok((await page.locator('#claim-results').innerText()).includes('掛け捨て保険'));
   await page.locator('#search').fill('zzzz-no-matching-memo');
   assert.equal(await page.locator('#card-results a.card').count(),0);
   assert.equal(await page.locator('#card-results .empty').innerText(),'条件に合う国内の調査記事はありません。検索語を変えるか、「すべてのテーマ」「すべての記事」を選んでください。');
   assert.equal(await page.locator('#global-results').innerText(),'検索語に合う海外記事はありません。検索語に合う個別の調査結果（観測）があれば、下に表示します。');
   await page.locator('#reset').click();
   assert.equal(await page.locator('#card-results a.card').count(),20);
   await page.locator('#search').fill('コーヒー');
   assert.ok((await page.locator('#claim-results').innerText()).includes('概要全文'));
   await page.locator('#reset').click();
   assert.equal(await page.locator('#comparison > .table-scroll tbody tr').count(),11);
   assert.equal(await page.locator('#comparison > .table-scroll tbody td').count(),33);
   assert.equal(await page.locator('#comparison > h2').innerText(),"同じ情報を入力し直す負担：建設・保育・ケアプラン");
   assert.equal(await page.getByRole('region',{name:'建設・保育・ケアプランの比較表'}).count(),1);
   assert.ok((await page.locator('#comparison > .table-scroll tbody').innerText()).includes('今後の検証で比べること'));
   const compareDetail=page.locator('#comparison > details > summary');
   await compareDetail.click();
   const comparisonDetailText=await page.locator('#comparison > details .prose').innerText();
   for(const fact of ['需要や対策の効果を順位づけることはできません','426件','16,709施設','10月末には61.3%','月15.62時間','月9.11時間','6.51時間減りました','職員の全業務を数えたものではありません'])assert.ok(comparisonDetailText.includes(fact),fact);
   const careTime=page.locator('#comparison > details table');
   assert.equal(await careTime.locator('tbody tr').count(),2);
   assert.match(await careTime.locator('tbody tr').nth(0).innerText(),/29\.90時間から20\.92時間（8\.98時間減）/);
   assert.match(await careTime.locator('tbody tr').nth(1).innerText(),/10\.33時間から11\.06時間（0\.73時間増）/);
   assert.equal(await page.locator('#comparison > details a[href$="001769518.pdf#page=33"]').count(),1);
   await compareDetail.click();
   if(viewport.width===390){
    const region=page.locator('#comparison > .table-scroll');
    await region.scrollIntoViewIfNeeded();
    assert.ok(await page.locator('#comparison-scroll-hint').isVisible());
    await page.screenshot({path:'browser-evidence/comparison-390-left.png'});
    await region.hover();
    await page.mouse.wheel(10000,0);
    await page.waitForFunction(()=>{const el=document.querySelector('#comparison > .table-scroll');return el.scrollLeft>0&&Math.abs(el.scrollWidth-el.clientWidth-el.scrollLeft)<=2;});
    const metrics=await region.evaluate(el=>{const r=el.getBoundingClientRect();const cell=el.querySelector('thead th:last-child').getBoundingClientRect();return {scrollLeft:el.scrollLeft,scrollWidth:el.scrollWidth,clientWidth:el.clientWidth,lastColumnRight:cell.right,regionRight:r.right,pageScrollWidth:document.documentElement.scrollWidth,viewport:innerWidth};});
    assert.ok(metrics.scrollWidth>metrics.clientWidth);
    assert.ok(metrics.lastColumnRight<=metrics.regionRight+2);
    assert.ok(metrics.pageScrollWidth<=metrics.viewport,'page must not overflow horizontally');
    fs.writeFileSync('browser-evidence/comparison-scroll-390.json',JSON.stringify(metrics,null,2));
    await page.screenshot({path:'browser-evidence/comparison-390-right.png'});
    console.log('PASS comparison actual horizontal wheel scroll: '+JSON.stringify(metrics));
   }

   assert.equal(await page.locator('[id^="claim-"][class="claim-evidence"]').count(),101);
   assert.equal(await page.locator('#main').evaluate(el=>new Set([...el.querySelectorAll('[id]')].map(n=>n.id)).size === el.querySelectorAll('[id]').length),true);
   assert.equal(await page.locator('#result-count').innerText(),'20記事のうち20記事を表示しています');
   assert.equal(await page.locator('#candidate-results article').count(),5);
   for(const [id,query,claim,limit,sourceCount] of [
    ['foreign-package-travel','旅行の出発月','45.6%','旅行人数の増加まで確認できた項目には加えません',11],
    ['lighting','参加37社','2026年4〜8月','需要地図では、支出が増えた一方で、同じ範囲で購入量も増えたかは未確認の項目として扱います。',6],
    ['accommodation','同じ対象・期間で比べられる有料宿泊の泊数','41,543円','利用量が増えたと確認できた項目には加えません',6]
   ]){
    await page.locator('#editorial-search').fill(query);
    assert.equal(await page.locator('#candidate-results article').count(),1);
    assert.equal(await page.locator('#candidate-count').innerText(),'調査候補5件のうち1件を表示しています');
    assert.equal(await page.locator('#candidate-results a[href="#candidate/'+id+'"]').last().innerText(), '調べた対象・期間・出典と、まだ分からないことを読む');
    await page.locator('#candidate-results h3 a[href="#candidate/'+id+'"]').click();
    await page.waitForFunction(expected=>location.hash==='#candidate/'+expected && document.querySelector('#main h1')?.textContent.includes(expected==='lighting'?'照明器具':expected==='accommodation'?'宿泊料':'海外パック旅行'),id);
    const body=await page.locator('#main').innerText();
    assert.equal(await page.locator('#main article.prose > p.meta').last().innerText(), 'この記事では、資料で確かめたことと、確かめられなかったことを分けています。支出や出荷が増えたというだけでは、利用量が増え続けているとは判断しません。');
    for(const text of ['調査候補：利用量が増えたかは未確認','二人以上世帯',id==='lighting'?'2025年10月〜2026年9月':'2025年9月〜2026年8月',claim,limit,id==='accommodation'?'家計調査・2020〜2024年':'家計調査・月次（2020〜2024年）'])assert.ok(body.includes(text),id+': '+text);

    if(id==='lighting'){
     for(const fact of ['1,293円','1,841円','42.4%','参加企業は36社','前年比が同じ企業だけをそろえた比較かは確認できていません','2026年11月18日に確認した家計調査は9月分まで','2026年4〜10月','1,875万台','6.4%','11.8%','家計調査と同じ12か月分の出荷は確認できていません','出荷には輸出も含まれます','この出荷台数を、国内の家計が買った台数や市場全体の伸びとは扱いません'])assert.ok(body.includes(fact),fact);
    }
    if(id==='foreign-package-travel'){
     for(const fact of ['58,895人','54,637人','87,432人','85,294人','23.7%','2026年9月まで','支出を記録した月','旅行の出発月','45.6%増は参考値'])assert.ok(body.includes(fact),fact);
    }
    if(id==='accommodation'){
     for(const caveat of ['どの条件なら足し合わせられるかは分かっていません','速報・確報の表示が一致せず','親族宅での宿泊','帰宅した時期','同じ人が2泊すれば延べ2人','泊数が増えたか、滞在が短くなったかは判断できません','2026年8月まで','千の位まで丸め','宿泊施設の種類が不明な回答','集計事項一覧は「２次速報」'])assert.ok(body.includes(caveat),caveat);
     assert.equal(await page.locator('#main a[href="https://www.mlit.go.jp/kankocho/content/001858808.pdf"]').count(),1);
     assert.equal(await page.locator('#main a[href="https://www.mlit.go.jp/kankocho/content/002027477.xlsx"]').count(),1);
    }
    assert.equal(await page.locator('#main a[href^="http"]').count(),sourceCount);
    assert.equal(await page.locator('#main a[href="https://www.e-stat.go.jp/stat-search/file-download?fileKind=1&statInfId=000040270650"]').count(),1);
    assert.ok(await page.locator('html').evaluate(el=>el.scrollWidth<=innerWidth),'candidate article must not overflow page');
    await page.screenshot({path:`browser-evidence/candidate-${id}-${viewport.width}.png`,fullPage:true});
    await page.locator('#main aside a[href="#candidates"]').click();
    await page.waitForFunction(()=>!!document.getElementById('candidate-results'));
    await page.locator('#reset').click();
    assert.equal(await page.locator('#candidate-results article').count(),5);
   }
   await page.locator('#search').fill('zzzz-no-candidate');
   assert.equal(await page.locator('#candidate-results article').count(),0);
   await page.locator('#reset').click();
   assert.equal(await page.locator('#candidate-results article').count(),5);
   await page.goto(base);
   await page.locator('#editorial-search').fill('3月の増加額が12か月全体の増加額');
   assert.equal(await page.locator('#candidate-results article').count(),1);
   await page.locator('#candidate-results h3 a[href="#candidate/ritual-goods-gravestones"]').click();
   await page.waitForFunction(()=>location.hash==='#candidate/ritual-goods-gravestones' && document.querySelector('#main h1')?.textContent.includes('祭具・墓石'));
   const ritualText=await page.locator('#main').innerText();
   for(const fact of ['2,993円','2,619円','14.3%','1,109円','543円','51.0%','452円','33.2%','専用の価格指数はありません','購入量が増え続けていると確認できた項目には加えません'])assert.ok(ritualText.includes(fact),fact);
   assert.equal(await page.locator('#main a[href^="http"]').count(),4);
   assert.ok(await page.locator('html').evaluate(el=>el.scrollWidth<=innerWidth),'ritual article must not overflow page');
   await page.screenshot({path:`browser-evidence/candidate-ritual-goods-gravestones-${viewport.width}.png`,fullPage:true});
   await page.locator('#main aside a[href="#candidates"]').click();
   await page.waitForFunction(()=>!!document.getElementById('candidate-results'));
   await page.locator('#reset').click();
   assert.equal(await page.locator('#candidate-results article').count(),5);
   // Cooking appliances remain a spending candidate, not a growth theme or regular article.
   await page.goto(base);
   for(const query of ['炊事用電気器具','3,669','3,693','3,273','000040270649']){
    await page.locator('#search').fill(query);
    assert.equal(await page.locator('#candidate-results a[href="#candidate/cooking-appliances"]').count(),2);
    await page.locator('#candidate-results a[href="#candidate/cooking-appliances"]').first().click();
    await page.waitForFunction(()=>document.querySelector('#main h1')?.textContent.includes('炊事用電気器具'));
    const cookingText=await page.locator('#main').innerText();
    for(const phrase of ["調査候補：利用量が増えたかは未確認", "2025年10月〜2026年9月", "3,669円", "3,145円", "16.7%", "2026年7〜9月", "783円", "573円", "36.6%", "3,693円", "3,195円", "15.6%", "6〜8月", "782円", "540円", "44.8%", "買わなかった世帯も含む", "2025年は3,273円", "2019年の3,446円", "5.0%", "月ごとの1世帯当たり支出を足しています", "電子レンジは別品目", "電気炊飯器", "品目全体の購入台数は分かりません", "買った商品の組み合わせのどれが影響したかも確認できていません", "2026年11月4日", "2026年12月3日"])assert.ok(cookingText.includes(phrase),phrase);
    for(const url of ["https://www.e-stat.go.jp/stat-search/file-download?fileKind=1&statInfId=000040270651","https://www.e-stat.go.jp/stat-search/file-download?fileKind=1&statInfId=000040270650","https://www.e-stat.go.jp/stat-search/file-download?fileKind=1&statInfId=000040270649","https://www.stat.go.jp/data/kakei/kou2025/zuhyou/kouh2025.xlsx","https://www.stat.go.jp/data/cpi/2025/kaisetsu/pdf/4-61.pdf"])assert.ok(await page.locator('#main a').evaluateAll((links,url)=>links.some(a=>a.href===url),url),url);
    await page.locator('#main').getByText('調査を続ける候補の一覧へ戻る',{exact:true}).first().click();
    await page.waitForFunction(()=>!!document.querySelector('#candidate-results'));
    await page.locator('#reset').click();
    assert.equal(await page.locator('#candidate-results article').count(),5);
    assert.equal(await page.locator('#card-results a.card').count(),20);
   }
   console.log(`PASS candidate display/search/source links/back/reset at ${viewport.width}: overseas travel, lighting and accommodation remain candidates`);
   for(const entry of data.editorial.cross_industry_entries){
    await page.goto(base+'#overview');
    await page.locator('#overview a[href="#question/'+entry.id+'"]').click();
    await page.waitForFunction(title=>document.getElementById('question-detail')?.innerText.includes(title),entry.title);
    const question=page.locator('#question-detail');
    assert.equal(await question.locator(':scope > h2').textContent(),entry.title);
    assert.equal(await question.locator(':scope > p').first().textContent(),entry.entry);
    const sections=text=>[...text.matchAll(/^## (.+)$/gm)].map(m=>m[1]);
    assert.deepEqual(await question.locator(':scope > .prose h2').allTextContents(),sections(entry.body));
    assert.deepEqual(await question.locator(':scope > details .prose h2').allTextContents(),sections(entry.text));
    assert.equal(await question.locator(':scope > article.observation').count(),entry.observations.length);
    for(const id of entry.observations.filter(id=>['jp-coffee','us-household','es-nights','es-adr','jp-construction-burden','jp-food-effects','uk-viewing','uk-households','in-upi-rolling','jp-care-license','jp-care-time'].includes(id))){
     const obs=data.editorial.observations.find(o=>o.id===id);
     const row=question.locator(':scope > article.observation').filter({has:page.getByRole('heading',{name:obs.label,exact:true})});
     assert.equal(await row.count(),1);
     const contents=await row.innerText();
     assert.ok(contents.includes(obs.observation_text)&&contents.includes(obs.unconfirmed),id+' displayed prose and scope');
    }


   }
   const checkReadingGuide=async()=>{
    const guide=page.locator('#reading-guide');
    const summary=guide.locator('summary');
    await page.waitForFunction(()=>location.hash==='#reading-guide' && document.querySelector('#reading-guide')?.open && document.activeElement===document.querySelector('#reading-guide summary'));
    assert.equal(await summary.innerText(),'需要地図の数字をどう読むか');
    const guideText=await guide.innerText();
    assert.ok(guideText.includes('支出・数量・利用・導入を分けて読みます'));
    assert.ok(guideText.includes('別の調査で結果を確かめたことにはなりません'));
    assert.equal(await guide.getByRole('heading',{name:'値がない場合とゼロの場合',exact:true}).count(),1);
    const layout=await guide.evaluate(el=>({right:el.getBoundingClientRect().right,width:document.documentElement.clientWidth}));
    assert.ok(layout.right<=layout.width+1,'Reading guide must stay in the viewport width');
    return guide;
   };
   await page.goto(base+'#reading-guide');
   let readingGuide=await checkReadingGuide();
   await readingGuide.getByRole('link',{name:'学童の記事',exact:true}).click();
   await page.waitForFunction(()=>location.hash==='#markets/jp-gakudo-ict-halfway.md' && document.querySelector('#main')?.textContent.includes('25,928か所'));
   await page.goto(base+'#overview');
   await page.locator('#overview a[href="#reading-guide"]').click();
   readingGuide=await checkReadingGuide();
   await readingGuide.getByRole('link',{name:'保育施設の記事',exact:true}).click();
   await page.waitForFunction(()=>location.hash==='#markets/jp-nursery-ict-halfway.md' && document.querySelector('#main')?.textContent.includes('1,305施設'));

   await page.goto(base+'#overview');
   const overview=page.locator('#overview');
   for(const phrase of ['10代でInstagramの動きが違った','75.0%','69.3%','各年140人','平日3,600日分の日記'])
    assert.ok((await overview.innerText()).includes(phrase),phrase);
   for(const heading of ['5つの事例で、増えたものを見分ける','コーヒーは支出が24.0%増え、購入量も3.8%増えた','100g当たりの額は、12か月では上がり、10月だけでは下がった','どこまで調べたか'])
    assert.equal(await overview.getByRole('heading',{name:heading,exact:true}).count(),1);
   await overview.getByRole('link',{name:'ケアプラン連携の記事',exact:true}).click();
   await page.waitForFunction(()=>location.hash==='#markets/jp-careplan-link-surge.md' && document.querySelector('#main h1')?.textContent.includes('61.3%'));
   const careplanArticle=page.locator('#main');
   for(const item of ['居宅介護支援9事業所','訪問系・通所系の22事業所','0.39時間減','0.73時間増','全業務の時間ではありません','2027年1月13日午前8時','2027年3月中を目安','相手が古いシステムに残っていれば','介護WEBサービス同士、または旧システム同士','全ての取引先と試すことまでは求めていません','相手がダウンロードできたか','9,203.3円','2,301.1円','2,620.2円','697.3円','支払い総額ではありません'])
    assert.ok((await careplanArticle.innerText()).includes(item),item);
   assert.ok(await careplanArticle.locator('a[href="https://www.mhlw.go.jp/content/001772420.pdf#page=3"]').count()>0);
   for(const p of [5,10,11,12,19])assert.ok(await careplanArticle.locator('a[href="https://www.mhlw.go.jp/content/12306000/001777064.pdf#page='+p+'"]').count()>0,p);
   const careplanRates=careplanArticle.getByRole('table').filter({hasText:'2026年10月31日の導入率'});
   for(const [label,rate] of [['居宅介護支援','69.8%'],['訪問介護','54.1%'],['訪問看護','53.5%'],['通所介護','70.8%']]){
    const serviceRow=careplanRates.getByRole('row').filter({has:page.getByRole('cell',{name:label,exact:true})});
    assert.equal(await serviceRow.count(),1);
    assert.equal(await serviceRow.getByRole('cell',{name:rate,exact:true}).count(),1);
   }
   assert.ok((await careplanArticle.innerText()).includes('訪問介護事業所の54.1%に送れるという意味ではありません'));

   await page.goto(base);
   await page.screenshot({path:`browser-evidence/home-${viewport.width}.png`,fullPage:true});
   for(const memo of data.markets){
    await page.goto(base+'#markets/'+memo.id);
    await page.waitForFunction(title=>document.getElementById('main').innerText.includes(title),memo.title);
    assert.ok((await page.locator('#main').innerText()).includes('この記事の出典と確認範囲'));
    assert.equal(await page.locator('#main').getByText('調査記事の一覧に戻る',{exact:true}).count(),2);
   }
   for(const id of ['es-hotel','uk-video','us-electricity','in-upi']){
    await page.goto(base+'#global/'+id);
    const globalTitle=data.editorial.cards.find(c=>c.id===id).title;
    await page.waitForFunction(({id,title})=>location.hash==='#global/'+id && document.querySelector('#main h1')?.textContent===title,{id,title:globalTitle});
    assert.ok(await page.locator('#main a[href^="http"]').count()>0);

    if(id==='in-upi'){
     const rows=page.locator('#main article.prose > .table-scroll table tbody tr');
     assert.equal(await rows.count(),2);
     for(const [i,values] of [['31日','25,466.70','821.51'],['30日','24,715.00','823.83']].entries()){
      const row=await rows.nth(i).innerText();
      for(const value of values)assert.ok(row.includes(value),value);
     }
     assert.equal(await page.locator('#main .observation').count(),3);
    }
    if(id==='uk-video'){
     const rows=page.locator('#main article.prose > .table-scroll table tbody tr');
     assert.equal(await rows.count(),3);
     for(const [i,value] of ['51.7億ポンド','1人1日42分','71%（2,100万世帯）'].entries())assert.ok((await rows.nth(i).innerText()).includes(value),value);
     assert.equal(await page.locator('#main .observation').count(),3);
    }
    if(id==='es-hotel'){
     const rows=page.locator('#main article.prose > .table-scroll table tbody tr');
     assert.equal(await rows.count(),3);
     for(const [i,value] of ['166.90ユーロ、7.32%増','133.1ユーロ、7.0%増','6.34%上昇'].entries())assert.ok((await rows.nth(i).innerText()).includes(value),value);
     assert.equal(await page.locator('#main .observation').count(),3);
    }
    if(id==='us-electricity'){
     const newer=await page.locator('#main article.prose > p').nth(0).innerText();
     for(const fact of ['2026年9月まで','2.27%','8.32%','7月まで'])assert.ok(newer.includes(fact),fact);

     const rows=page.locator('#main article.prose > .table-scroll table tbody tr');
     assert.equal(await rows.count(),4);
     for(const [i,facts] of [['0.06%','6.62%','6.56%'],['3.11%','9.14%','5.85%'],['0.34%','6.51%','6.15%'],['1.25%','7.52%','6.20%']].entries()){
      const row=await rows.nth(i).innerText();
      for(const fact of facts)assert.ok(row.includes(fact),fact);
     }
     const archive='https://www.eia.gov/electricity/monthly/archive/september2026.zip';
     assert.equal(await page.locator('#main .observation').count(),4);
     for(const key of ['us-household','us-commercial','us-industrial','us-all']){
      const expected=data.editorial.observations.find(o=>o.id===key);
      const row=page.locator('#main .observation').filter({has:page.getByRole('heading',{name:expected.label,exact:true})});
      assert.equal(await row.locator('a[href="'+archive+'"]').count(),1,key);
      assert.ok((await row.innerText()).includes('B54:F55'),key);
     }
     assert.equal(await page.locator('#main a[href*="/monthly/xls/table_5_0"]').count(),0);
    }
    assert.equal(await page.evaluate(()=>document.activeElement?.id),'main','overseas article owns keyboard focus');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('href')),'#global-library');
    await page.keyboard.press('Enter');
    await page.locator('#global-library').waitFor({state:'visible'});
    assert.equal(await page.evaluate(()=>document.activeElement?.id),'main');
    await page.goBack();
    await page.waitForFunction(({id,title})=>location.hash==='#global/'+id && document.querySelector('#main h1')?.textContent===title,{id,title:globalTitle});
    assert.equal(await page.evaluate(()=>document.activeElement?.id),'main');
   }
   for(const id of ['money-and-quantity','use-and-adoption','felt-value']){
    await page.goto(base+'#question/'+id);
    await page.waitForFunction(()=>document.getElementById('question-detail')?.innerText.length>0);
   }


   await page.goto(base+'#question/use-and-adoption');
   const useRoute=page.locator('#question-detail');
   await useRoute.getByRole('heading',{name:'使えるようになった人と、実際に使った人を分けて数える',exact:true}).waitFor({state:'visible'});
   const useRows=useRoute.locator(':scope > .prose table tbody tr');
   assert.equal(await useRows.count(),4);
   for(const [i,fact] of ['25.09%','61.3%','1人1日平均42分','英国の全世帯の70%'].entries())assert.ok((await useRows.nth(i).innerText()).includes(fact),fact);
   assert.equal(await useRoute.locator('.observation').count(),5);

   // Read each repaired observation card, including the expanded numeric detail, at every viewport.
   await page.goto(base+'#question/felt-value');
   const feltRoute=page.locator('#question-detail');
   await feltRoute.getByRole('heading',{name:'何を尋ね、誰の回答を数えたか',exact:true}).waitFor({state:'visible'});
   const feltTable=feltRoute.locator(':scope > .prose table');
   assert.equal(await feltTable.locator('tbody tr').count(),4);
   for(const phrase of ['426人','103人','144人','520人'])assert.ok((await feltTable.innerText()).includes(phrase),phrase);
   for(const id of ['jp-construction-burden','jp-law-concerns','jp-reuse-intent','jp-food-effects']){
    const expected=data.editorial.observations.find(o=>o.id===id);
    assert.ok(expected?.label,id+': configured label');
    const card=page.locator('#question-detail .observation').filter({has:page.getByRole('heading',{name:expected.label,exact:true})});
    await card.waitFor({state:'visible'});
    assert.equal(await card.count(),1);
    await card.locator('details > summary').click();
    const text=await card.innerText();
    for(const value of Object.values(expected.values))assert.ok(text.includes(String(value)),id+': '+value);
    assert.ok(text.includes(expected.period),id+': period');
    assert.ok(text.includes(expected.primary_read_scope),id+': read scope');
    assert.equal(await card.locator('dt:has-text("原典公表日") + dd').innerText(),expected.source_publication_date);
    assert.equal(await card.locator('dt:has-text("元資料の該当箇所") + dd').innerText(),expected.source_locator);
    for(const source of expected.source_urls)assert.ok(await card.locator('a').evaluateAll((links,url)=>links.some(a=>a.getAttribute('href')===url),source),id+': source');
   }
   console.log('PASS repaired observation topics, sources, values and certainty at '+viewport.width);

   // Same periods do not make broad water-transport sales and coastwise cargo the same scope.
   await page.goto(base+'#question/money-and-quantity');
   await page.waitForFunction(()=>document.querySelector('#question-detail')?.innerText.includes('水運の売上と内航貨物の量は対象が違う'));
   const moneyRoute=page.locator('#question-detail');
   const moneyRows=moneyRoute.locator(':scope > .prose table tbody tr');
   assert.equal(await moneyRows.count(),2);
   for(const [i,facts] of [['24.0%','3.8%'],['6.62%','0.06%']].entries()){
    const row=await moneyRows.nth(i).innerText();
    for(const fact of facts)assert.ok(row.includes(fact),fact);
   }
   assert.equal(await moneyRoute.locator('.observation').count(),5);
   const waterBody=await moneyRoute.innerText();
   for(const phrase of ['2024年8月〜2025年7月','2025年8月〜2026年7月','7.92%','0.54%','0.03%減','対象が違う','2026年6〜7月売上には速報','内航船舶輸送統計月報'])assert.ok(waterBody.includes(phrase),phrase);
   const waterExpected=data.editorial.observations.find(o=>o.id==='jp-water-sales-coastwise-quantity');
   assert.equal(waterExpected.label,'日本：水運業全体の売上と、国内航路の貨物量');
   const water=page.locator('#question-detail .observation').filter({has:page.getByRole('heading',{name:waterExpected.label,exact:true})});
   assert.equal(await water.count(),1);
   await water.locator('details > summary').click();
   const waterValues=await water.innerText();
   for(const phrase of ['6907853','7455227','296482','298097','149309','149258','売上増のうち価格による分を求めたりすることはできません','2026-10-23','2026-10-28','2026-11-09'])assert.ok(waterValues.includes(phrase),phrase);
   assert.ok(!waterValues.includes('9.23'));
   assert.equal(await page.locator('#observations > details').count(),21);
   assert.equal(await page.locator('#observations > h2').innerText(),'21観測の対象・根拠・確認範囲');
   const waterCsvLink=page.locator('#question-detail a[href="https://mixidota2.github.io/gtm-factory-viewer/data/water-quantity/2026-11-09/monthly.csv"]');
   assert.equal(await waterCsvLink.count(),2); // body plus collapsed full-text copy
   assert.equal(await waterCsvLink.filter({visible:true}).count(),1);
   const csvHref=await waterCsvLink.first().getAttribute('href');
   const csvRoute=new URL(csvHref).pathname.replace(/^\/gtm-factory-viewer\//,'');
   const csvResponse=await page.request.get(new URL(csvRoute,base).href);
   assert.equal(csvResponse.status(),200,'monthly data link must resolve to an existing file');
   assert.match(csvResponse.headers()['content-type'],/^text\/csv/);
   assert.deepEqual(await csvResponse.body(),fs.readFileSync(path.join(__dirname,'..',csvRoute)),'download must preserve the reviewed CSV bytes');
   assert.ok(await page.locator('html').evaluate(el=>el.scrollWidth<=innerWidth),'water supplement must not overflow');
   await water.scrollIntoViewIfNeeded();
   await page.screenshot({path:`browser-evidence/water-quantity-${viewport.width}.png`});
   await page.goto(base);
   await page.locator('#editorial-search').fill('内航');
   const waterResult=page.locator('#observation-results a[href="#observation/jp-water-sales-coastwise-quantity"]');
   assert.equal(await waterResult.count(),1);
   await waterResult.click();
   await page.waitForFunction(()=>document.getElementById('observation-jp-water-sales-coastwise-quantity')?.open===true);
   await page.locator('#editorial-reset').click();
   assert.equal(await page.locator('#card-results a.card').count(),20);
   assert.equal(await page.locator('[data-theme]').count(),5);
   console.log('PASS water supplement, sources, monthly data link, search/route and unchanged theme/article counts at '+viewport.width);
   for(const query of ['jp-water-sales-coastwise-quantity','2026-11-09 000040521357']){
    await page.locator('#editorial-search').fill(query);
    const result=page.locator('#observation-results a[href="#observation/jp-water-sales-coastwise-quantity"]');
    assert.equal(await result.count(),1,'metadata search must find the original observation');
    await result.click();
    await page.waitForFunction(()=>document.getElementById('observation-jp-water-sales-coastwise-quantity')?.open===true);
    assert.ok((await page.locator('#observation-jp-water-sales-coastwise-quantity').innerText()).includes('2026-11-09'));
    await page.locator('#editorial-reset').click();
    assert.equal(await page.locator('#observation-results a').count(),0);
    assert.equal(await page.locator('#card-results a.card').count(),20);
   }
   console.log('PASS observation metadata search, original detail route and reset at '+viewport.width);
   // Keyboard navigation must continue at the selected observation, not at search results.
   await page.goto(base);
   await page.locator('#editorial-search').fill('2026-11-09 000040521357');
   const observationLink=page.locator('#observation-results a');
   await observationLink.focus();
   await page.keyboard.press('Enter');
   await page.waitForFunction(()=>document.activeElement===document.querySelector('#observation-jp-water-sales-coastwise-quantity > summary'));
   assert.equal(await page.locator('#observation-jp-water-sales-coastwise-quantity').getAttribute('open'),'');
   await page.keyboard.press('Tab');
   assert.equal(await page.evaluate(()=>document.activeElement.closest('details')?.id),'observation-jp-water-sales-coastwise-quantity');
   await page.goBack();
   await page.waitForFunction(()=>!location.hash);
   assert.equal(await page.locator('#editorial-search').inputValue(),'2026-11-09 000040521357');
   await page.goForward();
   await page.waitForFunction(()=>document.activeElement===document.querySelector('#observation-jp-water-sales-coastwise-quantity > summary'));
   await page.reload();
   await page.waitForFunction(()=>document.activeElement===document.querySelector('#observation-jp-water-sales-coastwise-quantity > summary'));
   console.log('PASS observation keyboard focus, in-detail Tab, Back/Forward and direct reload at '+viewport.width);
   // Same-hash re-selection must reopen a manually closed detail and refocus it.
   const observationSummary=page.locator('#observation-jp-water-sales-coastwise-quantity > summary');
   for(const method of ['keyboard','pointer']){
    await observationSummary.click();
    assert.equal(await page.locator('#observation-jp-water-sales-coastwise-quantity').getAttribute('open'),null);
    await page.locator('#editorial-search').fill('000040521357');
    if(method==='keyboard')await page.locator('#observation-results a').press('Enter');
    else await page.locator('#observation-results a').click();
    await page.waitForFunction(()=>document.activeElement===document.querySelector('#observation-jp-water-sales-coastwise-quantity > summary'));
    assert.equal(await page.locator('#observation-jp-water-sales-coastwise-quantity').getAttribute('open'),'');
    assert.equal(await page.locator('#editorial-search').inputValue(),'000040521357');
   }
   console.log('PASS same-observation keyboard/pointer re-selection reopens detail and preserves query at '+viewport.width);



   // Explicit permalinks reproduce filters, without putting each keystroke into the URL.
   await page.goto(base);
   await page.locator('#search').fill('ケアプラン');
   await page.locator('#filter').selectOption('2');
   await page.locator('#kind').selectOption('regular');
   assert.equal(new URL(page.url()).search,'');
   const expectedSearchCount=await page.locator('#card-results a.card').count();
   assert.ok(expectedSearchCount>0);
   await page.locator('[data-search-link="#library"]').click();
   assert.equal(new URL(page.url()).searchParams.get('q'),'ケアプラン');
   assert.equal(await page.locator('#search').inputValue(),'ケアプラン');
   assert.equal(await page.locator('#editorial-search').inputValue(),'ケアプラン');
   assert.equal(await page.locator('#filter').inputValue(),'2');
   assert.equal(await page.locator('#kind').inputValue(),'regular');
   assert.equal(await page.locator('#card-results a.card').count(),expectedSearchCount);
   await page.reload();
   assert.equal(await page.locator('#search').inputValue(),'ケアプラン');
   const sharedArticleTitle=await page.locator('#card-results a.card h3').first().innerText();
   await page.locator('#card-results a.card').first().click();
   await waitForArticle(page,sharedArticleTitle);
   await page.goBack();
   await page.locator('#search').waitFor({state:'visible'});
   assert.equal(await page.locator('#search').inputValue(),'ケアプラン');
   assert.equal(await page.locator('#filter').inputValue(),'2');
   assert.equal(await page.locator('#kind').inputValue(),'regular');
   await page.goForward();
   await waitForArticle(page,sharedArticleTitle);
   await page.goBack();
   await page.locator('#search').waitFor({state:'visible'});
   assert.equal(await page.locator('#card-results a.card').count(),expectedSearchCount);
   await page.locator('#reset').click();
   await page.locator('[data-search-link="#library"]').click();
   assert.equal(new URL(page.url()).search,'');
   assert.equal(await page.locator('#card-results a.card').count(),20);
   await page.goto(base+'?q=000040521357&filter=invalid&kind=invalid#questions');
   assert.equal(await page.locator('#global-results a').count(),0);
   assert.equal(await page.locator('#global-results').innerText(),'検索語に合う海外記事はありません。検索語に合う個別の調査結果（観測）があれば、下に表示します。');
   assert.equal(await page.locator('#filter').inputValue(),'all');
   assert.equal(await page.locator('#kind').inputValue(),'all');
   assert.equal(await page.locator('#observation-results a').count(),1);
   await page.locator('[data-search-link="#questions"]').click();
   assert.equal(new URL(page.url()).searchParams.get('filter'),null);
   assert.equal(new URL(page.url()).searchParams.get('kind'),null);
   assert.equal(await page.locator('#observation-results a').count(),1);
   console.log('PASS explicit search permalinks, filter/query reload, reset and invalid values at '+viewport.width);

   // Overview-only matches must link to the overview even when no article or theme claim matches.
   await page.goto(base);
   await page.locator('#search').fill('レンタカー');
   assert.equal(await page.locator('#card-results a.card').count(),0);
   assert.equal(await page.locator('#claim-results article').count(),0);
   assert.equal(await page.locator('#card-results .empty').innerText(),'条件に合う国内の調査記事はありません。概要には関連する記述があります。上のリンクから読めます。');
   const overviewOnly=page.locator('#claim-results').getByRole('link',{name:'検索語を含む概要全文を読む',exact:true});
   assert.equal(await overviewOnly.count(),1);
   await overviewOnly.click();
   await page.waitForFunction(()=>document.querySelector('#overview')?.open);
   const rentalOverview=await page.locator('#overview').innerText();
   for(const t of ['レンタカー','15.5%','5.67%から6.59%','約55%','32.6回','30.6回','213,588回','38.1%','7.3ポイント','分母は車両の検索','2026年の全国値ではありません'])assert.ok(rentalOverview.includes(t),t);
   for(const workbook of ['002027476.xlsx','002046307.xlsx'])assert.equal(await page.locator('#overview a[href$="'+workbook+'"]').count(),1);
   await page.locator('#reset').click();
   assert.equal(await page.locator('#card-results a.card').count(),20);

   await page.goto(base);
   for(const query of ['718,854','1,833,150','2026年8月速報']){
    await page.locator('#search').fill(query);
    assert.equal(await page.locator('#card-results a.card').count(),1);
    await page.locator('#card-results a[href="#markets/jp-merihari-consumption.md"]').click();
    await page.waitForFunction(()=>document.querySelector('#main h1')?.textContent.includes('2026年7月'));
    const article=await page.locator('#main').innerText();
    for(const phrase of ['宿泊業と飲食店が売り上げた金額は別の統計','10月23日公表','718,854','1,833,150','+2.3%','+3.7%','640,093','1,626,706','+11.4%','物価調整前','前月比ではありません','丸めている','全34業種','物価の変化を除いた実質値','全ページの通読','17.1%増えましたが','勤労者世帯だけでは3.9%減りました','8月は給食を除く一般外食が0.9%減りました'])assert.ok(article.includes(phrase),phrase);
    assert.equal(await page.locator('#main details.claim-evidence').count(),6);
    assert.equal(await page.locator('#main a[href="https://www.e-stat.go.jp/stat-search/file-download?fileKind=2&statInfId=000040497870#page=7"]').count(),1);
    assert.equal(await page.locator('#main a[href="https://www.stat.go.jp/data/mbss/kekka/pdf/m202608.pdf#page=4"]').count(),1);
    assert.equal(await page.locator('#main a[href="https://www.e-stat.go.jp/stat-search/file-download?fileKind=2&statInfId=000040512978#page=7"]').count(),1);
    assert.ok(article.includes('6,204円／+11.6%')&&article.includes('21,235円／+0.4%'));
    for(const phrase of ['1.3%増えました','実質では1.4%減','5,236万人泊','前年同月より3.5%減','従業者数から客室数'])
     assert.ok(article.includes(phrase),phrase);
    assert.equal(await page.locator('#main article.prose a[href="https://www.mlit.go.jp/kankocho/content/002048261.pdf#page=8"]').count(),1);

    assert.ok(await page.locator('html').evaluate(el=>el.scrollWidth<=innerWidth));
    await page.screenshot({path:'browser-evidence/august-'+viewport.width+'.png',fullPage:true});
    await page.locator('#main').getByText('調査記事の一覧に戻る',{exact:true}).first().click();
    await page.locator('#reset').click();
    assert.equal(await page.locator('#card-results a.card').count(),20);
   }
   for(const id of ['lodging','restaurants']){
    await page.goto(base+'#claim/jp-merihari-consumption-seller-2026-08-'+id);
    const detail=page.locator('#claim-jp-merihari-consumption-seller-2026-08-'+id);
    await detail.waitFor({state:'visible'});
    assert.equal(await detail.evaluate(el=>el.open),true);
    const claimText=await detail.innerText();
    assert.ok(claimText.includes('2026年10月23日に保存した照合記録'));
    assert.ok(claimText.includes('公式PDFの1・4・5ページを画像で確認'));
    assert.ok(claimText.includes('2026年12月9日に両月の公式PDFを取り直し'));
    assert.ok(await detail.locator('a[href="https://www.stat.go.jp/data/mbss/kekka/pdf/m202609.pdf"]').count()>0);
    assert.ok(await detail.locator('a[href="https://www.stat.go.jp/data/mbss/kekka/pdf/m202608.pdf"]').count()>0);
   }
   console.log('PASS dated August addendum, source, search, article/back/reset and claim navigation at '+viewport.width);


   await page.goto(base);
   for(const query of ['エアコン','19,121','POS受注売上','jp-aircon-rebound-divergence.md','jp-aircon-rebound-divergence-household']){
    await page.locator('#search').fill(query);
    assert.equal(await page.locator('#card-results a[href="#markets/jp-aircon-rebound-divergence.md"]').count(),1);
    await page.locator('#card-results a[href="#markets/jp-aircon-rebound-divergence.md"]').click();
    await page.waitForFunction(()=>document.querySelector('#main h1')?.textContent.includes('エアコン'));
    const body=await page.locator('#main').innerText();
    for(const phrase of ['19,121円','15,606円','0.107台 → 0.125台','542円 → 974円','0.003台 → 0.006台','0.009台 → 0.006台','965円','0.053台 → 0.045台','0.001台単位','+0.006〜+0.030台','+0.002〜+0.004台','−0.011〜−0.005台','−0.004〜−0.002台','標本誤差を考慮した増減の幅は調べていません','732.3万台','91.5万台','75.1万台','58.7%','94.7%','64.7%','35.3%減','109.5%（9.5%増）','86.4%（13.6%減）','購入が持続的に増えていると確認できた市場には含めません'])assert.ok(body.includes(phrase),phrase);
    const periods=page.locator('#main article.prose table').filter({hasText:'0.107台 → 0.125台'});
    assert.equal(await periods.count(),1,'aircon household periods must render as one table');
    assert.equal(await periods.locator('tbody tr').count(),4);
    const comparison=page.locator('#main article.prose p').filter({hasText:'メーカーなどの出荷台数と、量販店が販売システム（POS）に記録した注文金額では、対象と単位が違います。'});
    assert.equal(await comparison.count(),1,'shipment counts and retailer order amounts must stay separate');
    assert.ok((await comparison.innerText()).includes('全国の店頭販売や流通在庫が増えたかは判断できません。'));
    const orderTable=page.locator('#main article.prose table').filter({hasText:'ケーズホールディングス'});
    assert.equal(await orderTable.count(),1);
    assert.deepEqual(await orderTable.locator('tbody tr').allTextContents(),[
     'ケーズホールディングス（グループ、フランチャイズを含む）+12.3%+30.8%',
     'エディオン（主要商品別）+9.0%+24.5%',
     'Joshin（主要な品種別）+97.8%+10.3%',
     'コジマ（全店）−5.3%+9.5%'
    ]);
    assert.ok(body.includes('エアコンがやや低調')&&body.includes('単独の前年比は確認できないため表には加えません')&&body.includes('エアコンだけを数えた数字ではありません'));
    assert.ok((await comparison.innerText()).includes('11月の出荷実績を12月18日14時ごろに発表する予定'));
    assert.equal(await page.locator('#main article.prose a[href="https://www.jema-net.or.jp/stat/kakoku.html"]').count(),1);
    assert.equal(await page.locator('#main details.claim-evidence').count(),3);
    for(const source of [...new Set(data.claims.filter(c=>c.claim_id.startsWith('jp-aircon-rebound-divergence-')).flatMap(c=>c.source_urls))])assert.ok(await page.locator('#main a').evaluateAll((links,url)=>links.some(a=>a.getAttribute('href')===url),source),source);
    assert.ok(await page.locator('html').evaluate(el=>el.scrollWidth<=innerWidth),'aircon article must not overflow');
    if(query==='エアコン')await page.screenshot({path:'browser-evidence/aircon-'+viewport.width+'.png',fullPage:true});
    await page.locator('#main').getByText('調査記事の一覧に戻る',{exact:true}).first().click();
    await page.locator('#reset').click();
    assert.equal(await page.locator('#card-results a.card').count(),20);
    assert.equal(await page.locator('#candidate-results article').count(),5);
   }
   for(const slug of ['household','shipments','retail']){
    const id='jp-aircon-rebound-divergence-'+slug;
    await page.goto(base+'#claim/'+id);
    const detail=page.locator('#claim-'+id);await detail.waitFor({state:'visible'});
    assert.equal(await detail.evaluate(el=>el.open),true);
    const scope={
     household:['2024年、2025年、2026年の9月の家計調査','同じ3年の10月分','2026年10月26日の確認記録'],
     shipments:['2026年10月資料の1・2ページ','2026年10月26日の確認記録'],
     retail:['11月5日発表資料','12月7日発表資料の1ページ','日本語・英語版のテキスト']
    };
    const body=await detail.innerText();
    for(const phrase of scope[slug])assert.ok(body.includes(phrase),id+' keeps audit scope: '+phrase);
    const evidence=data.claims.find(c=>c.claim_id===id);
    assert.equal(evidence.verification.checked_this_pass,true);
   }
   console.log('PASS aircon candidate/article and claim-ID search/sources/back/reset at '+viewport.width);


   await page.goto(base);
   assert.equal(await page.locator('#evidence-title').innerText(),"保育ICTと電子処方箋の導入率");
   assert.equal(await page.locator('.evidence > .section-head > p').innerText(),"保育ICTと電子処方箋の2例を掲載しています。対象となる施設と、割合を計算するときの分母が異なるため、どちらの導入が進んでいるかを比べる図ではありません。");
   const nurseryChart=page.locator('figure.chart').nth(0);
   const nurserySummary=nurseryChart.locator(':scope > details > summary');
   assert.equal(await nurserySummary.innerText(),"割合の計算方法・出典・確認範囲を読む");
   await nurserySummary.click();
   const nurseryFacts=await nurseryChart.innerText();
   assert.ok(nurseryFacts.includes("割合は有効回答の16,709施設に対するものです。問9①への回答が不明の施設も含みます。全国のすべての施設に対する割合ではありません。"));
   assert.ok(nurseryFacts.includes("同じ施設が複数の機能を導入した場合、それぞれの機能で数えます。数字は導入済みの割合です。導入率がどれだけ伸びたか、実際に使った割合、時間をどれだけ削減したかは示していません。"));
   const chart=page.locator('figure.chart').nth(1);
   assert.ok((await chart.innerText()).includes('2026年11月'));
   assert.deepEqual(await chart.locator('.bar-label strong').allTextContents(),['92.3%','33.2%','23.0%','14.0%']);
   await chart.locator(':scope > details > summary').click();
   const facts=await chart.innerText();
   assert.ok(facts.includes("2026年11月の最後の日曜日時点の状況です。施設の種類ごとに、オンライン資格確認を導入した施設を分母にしています。同じ施設を継続して追った結果でも、全医療機関を数えた結果でもありません。処方箋を実際に電子発行した割合でもありません。"));
   for(const phrase of ['2026年12月11日更新','27,523／83,023','56,140／60,847','1,818／7,903','8,424／60,073','F14:H14','全地域や全セルに変更がなかったことまでは確認していません'])assert.ok(facts.includes(phrase),phrase);
   assert.equal(await chart.locator('a[href*="20261211_resources"]').count()>0,true);
   await chart.locator('figcaption a').click();
   await page.waitForFunction(()=>document.querySelector('#main h1')?.textContent.includes('医科診療所の33.2%が電子処方箋に対応'));
   for(const query of ['電子処方箋','757,769','jp-e-prescription-clinic-lag-observation']){
    await page.goto(base);await page.locator('#search').fill(query);
    await page.locator('#card-results a[href="#markets/jp-e-prescription-clinic-lag.md"]').click();
    await page.waitForFunction(()=>document.querySelector('#main h1')?.textContent.includes('医科診療所の33.2%が電子処方箋に対応'));
    const article=await page.locator('#main').innerText();
    checkElectronicPrescriptionArticle(article);
    assert.equal(await page.locator('#main details.claim-evidence').count(),4);
    for(const source of data.claims.find(c=>c.claim_id===epPrefix+'observation').source_urls)assert.ok(await page.locator('#main a').evaluateAll((links,url)=>links.some(a=>a.getAttribute('href')===url),source),source);
    assert.equal(await page.locator('#main a[href="#markets/jp-dental-ehr-rececon-gap.md"]').count()>0,true);
    assert.ok(await page.locator('html').evaluate(el=>el.scrollWidth<=innerWidth));
    if(query==='電子処方箋')await page.screenshot({path:'browser-evidence/eprescription-'+viewport.width+'.png',fullPage:true});
    await page.locator('#main').getByText('調査記事の一覧に戻る',{exact:true}).first().click();
    await page.locator('#reset').click();assert.equal(await page.locator('#card-results a.card').count(),20);
   }
   // Electronic prescription has no theme membership in the preserved snapshot.
   assert.equal(data.themes.some(t=>t.memos.includes(ep.id)),false);
   const phoneId='jp-phone-daily-stack.md';
   const phoneTheme=data.themes.find(t=>t.memos.includes(phoneId));assert.ok(phoneTheme);
   await page.locator('#filter').selectOption(phoneTheme.id);
   assert.equal(await page.locator('#card-results a[href="#markets/jp-e-prescription-clinic-lag.md"]').count(),0);
   assert.equal(await page.locator('#card-results a[href="#markets/jp-phone-daily-stack.md"]').count(),1);
   assert.deepEqual((await page.locator('#card-results a.card').evaluateAll(links=>links.map(a=>a.getAttribute('href')))).sort(),phoneTheme.memos.map(id=>'#markets/'+id).sort());
   await page.locator('#reset').click();
   assert.equal(await page.locator('#filter').inputValue(),'all');
   assert.equal(await page.locator('#card-results a.card').count(),20);
   assert.equal(await page.locator('#card-results a[href="#markets/jp-e-prescription-clinic-lag.md"]').count(),1);
   await page.goto(base+'#claim/'+epPrefix+'observation');
   const detail=page.locator('#claim-'+epPrefix+'observation');await detail.waitFor({state:'visible'});assert.equal(await detail.evaluate(el=>el.open),true);
   assert.ok((await detail.innerText()).includes('全国の施設表と月次進捗表の対象セルをCSVとXLSXで照合'));
   console.log('PASS November electronic-prescription card/chart/cells/sources/search/filter/back at '+viewport.width);

   await page.goto(base+'#markets/'+phoneId);
   const phoneTitle=data.markets.find(m=>m.id===phoneId).title;
   await waitForArticle(page,phoneTitle);
   const phone=page.locator('#main');
   for(const phrase of ['動画を見た日の割合','49.33% → 50.42%','139.80分 → 150.98分','196.75分 → 204.40分','回答者1人の1日分を1件と数えます','1,163日分（32.31%）','1,147日分（31.86%）','120.26分 × 1,147 ÷ 3,600 ≈ 38.32分','32.31% → 31.86%','31.67% → 30.11%','111.30分 → 120.26分','平日は3,600日分、休日は1,800日分','−0.49分','＋2.85分','−2.33分','＋4.39分','順番を逆にすると各段階の値は変わります'])
    assert.ok((await phone.innerText()).includes(phrase),phrase);
   for(const book of ['001017277.xlsx','001079079.xlsx'])
    assert.ok(await phone.locator('a[href$="'+book+'"]').count()>0,book);
   const mediaObservation=phone.locator('details.claim-evidence').filter({hasText:'32.31%から31.86%へ下がり'});
   assert.equal(await mediaObservation.count(),1);
   await mediaObservation.locator('summary').click();
   assert.match(await mediaObservation.innerText(),/22行目/);
   const logisticsId='jp-logistics-wait-report.md';
   await page.goto(base+'#markets/'+logisticsId);
   await waitForArticle(page,data.markets.find(m=>m.id===logisticsId).title);
   const logistics=page.locator('#main');
   const logisticsTable=await logistics.locator('table').innerText();
   for(const phrase of ['1,259','1,032','1時間28分','1時間34分','48分','3時間18分','2時間2分','10時間13分'])
    assert.ok(logisticsTable.includes(phrase),phrase);
   for(const phrase of ['2時間を超えた運行の割合は分かりません','平均時間を施設ごとに報告','専用ソフトの購入が増えたかはこの調査から分かりません','算定の起点は8:00なので35分','指示がなければこの例では55分'])
    assert.ok((await logistics.innerText()).includes(phrase),phrase);
   assert.ok(await logistics.locator('a[href$="/002011131.pdf"]').count()>0);
   for(const phrase of ['重複を除くと2,142事業者','2027年7月31日までに初回','提出数や専用ソフトを買った事業者数ではありません'])
    assert.ok((await logistics.innerText()).includes(phrase),phrase);
   for(const url of ["https://www.mlit.go.jp/seisakutokatsu/freight/content/002048474.pdf#page=6","https://www.mlit.go.jp/seisakutokatsu/freight/content/002047503.pdf#page=4"])
    assert.equal(await logistics.locator('article > ul a[href="'+url+'"]').count(),1);
   const fastId='jp-fastfood-customer-count.md';
   await page.goto(base+'#markets/'+fastId);
   await waitForArticle(page,data.markets.find(m=>m.id===fastId).title);
   const fast=page.locator('#main');
   assert.ok((await fast.innerText()).includes('53社・21,868店'));
   assert.ok((await fast.innerText()).includes('1店舗当たりや既存店だけの客数の伸び率ではありません。'));
   for(const phrase of ['10月','5.6%','+8.9%','+3.2%','+1.7%'])
    assert.ok((await fast.locator('table').allTextContents()).some(t=>t.includes(phrase)),phrase);
   assert.ok(await fast.locator('a[href$="/getujidata-2026-10.pdf"]').count()>0);
   for(const category of ['5,478店で7.0%増','4,160店で1.6%増','同じ店舗だけを比べた結果ではありません'])
    assert.ok((await fast.innerText()).includes(category),category);
   const chainTable=fast.locator('table').filter({hasText:'松屋フーズの牛めし事業店（速報）'});
   assert.equal(await chainTable.count(),1);
   const matsuya=chainTable.locator('tr').filter({hasText:'松屋フーズの牛めし事業店（速報）'});
   assert.deepEqual(await matsuya.locator('td').allTextContents(),['松屋フーズの牛めし事業店（速報）','+3.1%','−1.8%','+0.9%','−1.0%']);
   assert.ok(await fast.locator('a[href$="/140120261204591783.pdf"]').count()>0);
   const november=fast.locator('details.claim-evidence').filter({hasText:'各社の既存店の前年同月比で、マクドナルドの客数は10月5.7%増・11月4.8%増'});
   assert.equal(await november.count(),1);
   await november.locator('summary').click();
   assert.match(await november.innerText(),/すき家は1日平均/);
   const instrumentsId='jp-musical-instruments-household-spend.md';
   await page.goto(base+'#markets/'+instrumentsId);
   await waitForArticle(page,data.markets.find(m=>m.id===instrumentsId).title);
   const instruments=page.locator('#main');
   const instrumentRows=instruments.locator('article table tbody tr');
   assert.equal(await instrumentRows.count(),2);
   assert.deepEqual(await instrumentRows.nth(0).locator('td').allTextContents(),['8月','37 → 50','57,403円 → 42,270円']);
   assert.deepEqual(await instrumentRows.nth(1).locator('td').allTextContents(),['10月','41 → 36','32,144円 → 26,173円']);
   assert.match(await instruments.innerText(),/購入した楽器の点数は分かりません/);
   assert.match(await instruments.innerText(),/総務省の別の統計である「家計調査」/);
   assert.equal(await instruments.locator('details.claim-evidence').count(),1);
   assert.equal(await instruments.locator('details.claim-evidence a[href*="file-download?statInfId="]').count(),8);
   const homecenterId='jp-homecenter-existing-stores.md';
   await page.goto(base+'#markets/'+homecenterId);
   await waitForArticle(page,data.markets.find(m=>m.id===homecenterId).title);
   const homecenter=page.locator('#main');
   const hTable=homecenter.locator('table').filter({hasText:'11月度の既存店客数'});
   assert.equal(await hTable.count(),1);
   for(const row of [
    ['コメリ（速報）','0.0%','−6.7%','+6.5%','−0.6%'],
    ['DCM（速報）','−0.5%','−6.2%','+5.7%','−0.8%'],
    ['コーナン商事','+1.4%','−3.6%','+5.8%','+1.9%'],
    ['ナフコ（速報）','−2.4%','−7.8%','+3.3%','−4.7%'],
    ['ジョイフル本田（速報・20日締め）','−0.8%','−2.0%','+4.6%','+2.5%']
   ])assert.deepEqual(await hTable.locator('tr').filter({hasText:row[0]}).locator('td').allTextContents(),row);
   const allH=homecenter.locator('table').filter({hasText:'全店客数（前年同月度比）'});
   assert.equal(await allH.count(),1);
   for(const row of [
    ['コメリ','−5.9%','+0.5%'],
    ['DCM','−7.4%','−1.5%'],
    ['コーナン商事','−2.3%','+5.1%'],
    ['ナフコ','−7.5%','−4.6%'],
    ['ジョイフル本田（連結）','+2.0%','+6.7%']
   ])assert.deepEqual(await allH.locator('tr').filter({hasText:row[0]}).locator('td').allTextContents(),row);
   const textH=await homecenter.innerText();
   assert.ok(textH.includes('同社単体に限ると、全店でも客数は1.1%減っています。'));
   assert.ok(textH.includes('買わずに帰った人まで客数に含めるのか'));
   assert.match(textH,/採用ページ.*レジを通った人数.*同じ数え方かは確認できません/);
   assert.equal(await homecenter.locator('a[href="https://www.joyfulhonda.co.jp/ja/recruit/about.html"]').count(),1);
   const hEvidence=homecenter.locator('details.claim-evidence').filter({hasText:'売上が増えたのはコーナン商事とジョイフル本田です'});
   assert.equal(await hEvidence.count(),1);
   await hEvidence.locator('summary').click();
   assert.match(await hEvidence.innerText(),/ジョイフル本田は毎月20日締め/);
   assert.equal(await hEvidence.locator('a').count(),5);
   assert.equal(await homecenter.locator('a[href$="/data/homecenter-existing-stores/2026-11.json"]').count(),1);
   const wasteId='jp-waste-emanifest-catchup.md';
   await page.goto(base+'#markets/'+wasteId);
   await waitForArticle(page,data.markets.find(m=>m.id===wasteId).title);
   const waste=page.locator('#main');
   const wasteObserved=waste.locator('details.claim-evidence').filter({hasText:'2025年11月の3,830,156件より16.8%多く'});
   assert.equal(await wasteObserved.count(),1);
   for(const month of ['2026_11','2025_11','2026_10','2025_10'])
    assert.ok(await wasteObserved.locator('a[href$="'+month+'jwnet_toukei.pdf"]').count()>0,month);
   await wasteObserved.locator('summary').click();
   assert.match(await wasteObserved.innerText(),/PDF1ページ目/);
   assert.equal(await wasteObserved.locator('a[href$="/info/mailmag/backnumber/no230.html"]').count(),1);
   for(const phrase of ['4,709,308件','4,474,883件','404,017者','約16.4%','2026年10月の4,709,308件は下回りました','1億6,000万トン','7,000万件','重量で見る捕捉率と件数で見る電子化率','46,093,496件','50,555,988件','増加分の96.5%','84.7%から67.9%への差を電子化の後退とは読めません'])
    assert.ok((await waste.innerText()).includes(phrase),phrase);
   for(const name of ['2026_10jwnet_toukei.pdf','2025_10jwnet_toukei.pdf','2026_11jwnet_toukei.pdf','2025_11jwnet_toukei.pdf','R06_11jwnet_toukei.pdf','2025jwnet_toukei.pdf#page=5'])
    assert.ok(await waste.locator('a[href$="'+name+'"]').count()>0,name);
   const reuseId='jp-reuse-quality-trust.md';
   await page.goto(base+'#markets/'+reuseId);
   await waitForArticle(page,data.markets.find(m=>m.id===reuseId).title);
   const reuse=page.locator('#main');
   for(const phrase of ['3兆4,636億円','520人','51.7%','51.2%','12.5%','11.7%','発送後180日間','84.5%','7月14日〜8月30日','売れた台数ではありません','バッテリーの劣化','交換品もない場合は商品代金を返します','送料は返金しません','この場合は期間の制限がありません'])
    assert.ok((await reuse.innerText()).includes(phrase),phrase);
   const reuseBody=await reuse.locator('article.prose').innerText();
   for(const phrase of ['1人が買う回数や1件当たりの金額','来訪者全体ではありません','各条件で商品を見た人を分母にして'])
    assert.ok(reuseBody.includes(phrase),phrase);
   for(const name of ['detail_13290.php','/20260714_research/','000000555.000026386.html','/20260910_newsletter/','/md_0007/','/mdepa/terms','/08fffdcb-a813ec3f77b8.png'])
    assert.ok(await reuse.locator('a[href$="'+name+'"]').count()>0,name);
   const constructionId='jp-construction-apps-dont-stick.md';
   await page.goto(base+'#markets/'+constructionId);
   await waitForArticle(page,data.markets.find(m=>m.id===constructionId).title);
   const constructionPage=page.locator('#main');
   for(const phrase of ['136件（31.9%）','39件（28.7%）','62.5%','20.6%','5.9%','32.2%','実際に契約したかも分かりません','分母は39件','46.2%','28.2%','導入前、62.5%を導入後と見なすことはできません','導入済みの回答で52.1%、未導入の回答で14.5%','導入前後の変化ではありません','Q2の19.7%と一致しません'])
    assert.ok((await constructionPage.innerText()).includes(phrase),phrase);
   for(const name of ['survey-sekokanridx-03-modified.webp','survey-sekokanridx-04.webp','kinoyoken_rev58_kaisetsu.pdf#page=8','survey-sekokanriapps-202604-06.webp','survey-sekokanriapps-202604-07.webp'])
    assert.ok(await constructionPage.locator('a[href$="'+name+'"]').count()>0,name);
   assert.deepEqual(errors,[]);
   const foodId='jp-food-store-ops-shortage.md';
   await page.goto(base+'#markets/'+foodId);
   await waitForArticle(page,data.markets.find(m=>m.id===foodId).title);
   const foodPage=page.locator('#main');
   const foodText=await foodPage.innerText();
   for(const phrase of ['1,929件','経営者・役員899人','120人（13.3%）','22.0%','何らかの効果を感じた人が99.2%','103人のうち89.3%','全国の店舗を数えた値ではない','営業時間外の労働時間が短くなったと答えた人が25.0%','営業時間中の労働時間が短くなったと答えた人が16.7%'])
    assert.ok(foodText.includes(phrase),phrase);
   assert.ok(!foodText.includes('導入済みは9.6%'));
   for(const name of ['syoryokuka-1.pdf#page=7','/20260714','/20240603'])
    assert.ok(await foodPage.locator('a[href$="'+name+'"]').count()>0,name);
   const foodObserved=foodPage.locator('details.claim-evidence').filter({hasText:'120人のうち99.2%'});
   assert.equal(await foodObserved.count(),1);
   assert.ok(await foodObserved.locator('a[href*="/2026/07/"][href$=".pdf#page=12"]').count()>0);
   const dentalId='jp-dental-ehr-rececon-gap.md';
   await page.goto(base+'#markets/'+dentalId);
   await waitForArticle(page,data.markets.find(m=>m.id===dentalId).title);
   const dentalPage=page.locator('#main');
   const dentalText=await dentalPage.innerText();
   for(const phrase of ['44,609施設','50,401施設','36.8%','48.3%','4,209件','修正履歴','54億円','2027年度の後半に始まり、2028年度以降にも続く配置です','2029年度以降、検証が終わり次第始める','既存のレセコンに電子カルテの機能の一部を足す改修も対象に含めた案','26,076施設だけを分母にすると66.7%','2,292施設で、未導入の8.8%','契約や購入、導入が済んだ施設の数ではありません'])
    assert.ok(dentalText.includes(phrase),phrase);
   for(const name of ['001748251.pdf#page=14','001748251.pdf#page=36','001748251.pdf#page=42','0000194708_00971.html','001748290.pdf#page=6','001748290.pdf#page=15','001748290.pdf#page=16','001777864.pdf#page=5'])
    assert.ok(await dentalPage.locator('a[href$="'+name+'"]').count()>0,name);
   for(const [slug,phrases,link] of [
    ['jp-gakudo-ict-halfway.md',['13,339か所（51.4%）','25,928か所','1年間の伸びとはみなしません','1,004','30.5%','オンラインで申し込んだ割合には使えません','4,255事業所（50.6%）','1,680事業所（20.0%）','システムを入れていない事業所だけの割合ではありません'],'80.pdf#page=28'],
    ['jp-nursery-ict-halfway.md',['16,709施設','1,305施設','82.7%','会計・勤怠記録','238施設','21〜30分','全施設の平均でも、職員1人当たりの実測値でもありません','41.8%','17.2%','未回答'],'250.pdf#page=1'],
   ]){
    await page.goto(base+'#markets/'+slug);
    await waitForArticle(page,data.markets.find(m=>m.id===slug).title);
    const article=page.locator('#main');
    const text=await article.innerText();
    for(const phrase of phrases)assert(text.includes(phrase),phrase);
    assert(await article.locator('a[href$="'+link+'"]').count()>0,link);
    assert(await page.locator('html').evaluate(el=>el.scrollWidth<=innerWidth),slug);
   }
   for(const [slug,terms,source] of [
    ['agent-ops-harness-demand.md',['約5,400件','約7,300件','直近14日間','5社／12社（41.7%）','5社／8社（62.5%）','仕事で使い続けた会社や売上の証拠には含めません'],'/viewing-traffic-to-a-repository'],
    ['ai-pricing-renewal.md',['月39米ドル','1件0.99米ドル','1件9.99米ドル','384.00米ドル','同じ会話に戻って','どの方式が更新につながるかは判断しません','見込み客が条件に合わないと判定した','1通話につき最大1件、1件1.99米ドル','更新時期を迎えた契約のうち更新した割合'],'/8205718-fin-ai-agent-outcomes'],
   ]){
    await page.goto(base+'#markets/'+slug);
    await waitForArticle(page,data.markets.find(m=>m.id===slug).title);
    const article=page.locator('#main'),text=await article.innerText();
    for(const term of terms)assert(text.includes(term),term);
    assert(await article.locator('a[href$="'+source+'"]').count()>0,source);
    if(slug==='agent-ops-harness-demand.md')
      assert(await article.locator('a[href$="/saving-repositories-with-stars"]').count()>0);
    assert.equal(await article.locator('details.claim-evidence').count(),4);
   }
   await page.goto(base+'#markets/jp-care-layers-not-one.md');
   const careTitle=data.markets.find(m=>m.id==='jp-care-layers-not-one.md').title;
   await waitForArticle(page,careTitle);
   const careArticle=await page.locator('#main').innerText();
   require('./care_article_expectations.cjs').checkCareArticle(careArticle);
   for(const name of ['R7_jittai_chousa_press.pdf#page=38','R7digital.pdf#page=12','R7digital.pdf#page=13','R6digital.pdf#page=12','001696334.pdf#page=9'])
    assert(await page.locator('#main a[href$="'+name+'"]').count()>0,name);
   assert(await page.locator('#main a[href*="R6_jittai_chousa_jigyousyo_shiryo2.pdf"]').count()>0);
   await page.locator('#main').getByText('調査記事の一覧に戻る',{exact:true}).first().click();
   await page.locator('#search').fill('介護');
   await page.locator('#card-results a[href="#markets/jp-care-layers-not-one.md"]').click();await waitForArticle(page,careTitle);
   for(const suffix of ['observation','interpretation','value_hypothesis','judgment_change']){
    await page.goto(base+'#claim/jp-care-layers-not-one-'+suffix);
    await waitForClaim(page,'jp-care-layers-not-one-'+suffix);
    const careCard=page.locator('#claim-jp-care-layers-not-one-'+suffix);await careCard.waitFor({state:'visible'});
    const cardText=await careCard.innerText();
    for(const phrase of ['2026年12月2日','公表資料編72頁','2026-11-08','空欄の原調査票','問15②'])assert(cardText.includes(phrase));
    assert(await careCard.evaluate(el=>el.open));
   }
   await page.goto(base+'#markets/jp-law-firm-ai-rules-lag.md');
   const lawPage=page.locator('#main');
   await waitForArticle(page,data.markets.find(m=>m.id==='jp-law-firm-ai-rules-lag.md').title);
   const lawText=await lawPage.innerText();
   for(const phrase of ['有効回答は223件','221件','148件','14件（24.6%）','1件（1.1%）','121件（78.1%）','どちらが先だったかは分かりません','1件÷68件で1.5%','需要地図の再計算','23.7〜27.1%','1.0〜6.3%','全国での割合がこの範囲に入るという意味ではありません'])assert(lawText.includes(phrase),phrase);
   const lawTable=lawPage.getByRole('table').filter({hasText:'研修やガイドラインへの回答'});
   assert.equal(await lawTable.getByRole('row').count(),6);
   assert((await lawTable.innerText()).includes('148件'));
   assert.equal(await lawPage.locator('details.claim-evidence').count(),4);
   for(const name of ['24th_report_2.pdf#page=74','24th_report_2.pdf#page=91'])
    assert(await lawPage.locator('a[href$="'+name+'"]').count()>0,name);
   assert(await page.locator('html').evaluate(el=>el.scrollWidth<=innerWidth));
   assert.deepEqual(errors,[]);
   for(const [claimId,expected] of [['theme-1-text','31.86%'],['theme-4-text','6,316か所から6,886か所'],['jp-construction-apps-dont-stick-observation','n=136']]){
    await page.goto(base+'#claim/'+claimId);
    await waitForClaim(page,claimId);
    const card=page.locator('#claim-'+claimId);await card.waitFor({state:'visible'});
    assert((await card.innerText()).includes(expected));
   }
   assert.deepEqual(errors,[]);
   await page.close();
   console.log(`PASS protected Chromium ${viewport.width}x${viewport.height}: themes, insurance/overview search, reset, 17 memo routes, comparison, claims, 4 global articles, 3 questions, no console/page errors`);
  }
 } finally {if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});


