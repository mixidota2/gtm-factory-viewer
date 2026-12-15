const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
module.exports=function(candidate){
 require('./candidate_preflight.cjs')(path.join(__dirname,'fixtures/care-candidate.html'));
 const html=fs.readFileSync(candidate,'utf8');assert.equal(crypto.createHash('sha256').update(html).digest('hex'),'f7daefaf812af33c35dbf074b13658fa924af1068641f0258fb9f81083f4f024','Combined candidate moved; regenerate and independently review expected content');
 require('./archived_candidate_preflight.cjs')(html);
 const snapshot=JSON.parse(html.match(/<script id="snapshot-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
 const [rentalBefore,rentalRemainder]=snapshot.overview.text.split('## 国内旅行でレンタカーやカーシェアを使った人は増えた。貸出回数は不明');
 assert.ok(rentalRemainder && !rentalBefore.includes('002046307.xlsx'));
 const [rental,rentalAfter]=rentalRemainder.split('## 電子処方箋や産業廃棄物の記録も、増えた数字の意味が違う');
 assert.ok(rentalAfter && !rentalAfter.includes('002046307.xlsx'));
 assert.match(snapshot.overview.text,/全国の対象事業所数に対する有効ライセンス数の割合は、2025年5月末の5.3%から2026年10月末の61.3%に上がりました/);
 const [electronic,carePlan]=rentalAfter.split('\n').filter(x=>/^- \*\*(電子処方箋|ケアプラン連携)/.test(x));
 assert.match(electronic,/オンライン資格確認を導入した医科診療所.*2025年11月の23[.]9%から2026年11月の33[.]2%.*実際に電子処方箋を発行した割合ではありません/);
 assert.match(carePlan,/全国の対象事業所数に対する有効ライセンス数.*2026年10月末の61[.]3%.*実際にデータを送受信した事業所の割合ではありません/);
 for (const phrase of ['15.5%','5.67%から6.59%','約55%','369円','406円','9.80%増','32.6回','30.6回','002027476.xlsx','002046307.xlsx','1次速報','両方の区分','表記が一致していません']) assert.ok(rental.includes(phrase),phrase);
 assert.equal(snapshot.markets.length,20);
 require('./test_musical_instruments.cjs')(candidate);
 const candidates=JSON.parse(html.match(/^const candidateUpdates = (\[[^\n]+\]);$/m)[1]);
 const [travel,...otherCandidates]=candidates;
 const accommodation=otherCandidates.find(c=>c.id==='accommodation');
 assert.ok(accommodation);
 assert.equal(crypto.createHash('sha256').update(JSON.stringify(otherCandidates.filter(c=>c.id!=='accommodation'))).digest('hex'),"f2401069df89e0460230a9247e6b9e6e880ac72e9f261971c16b88f6965b68db");
 assert.equal(crypto.createHash('sha256').update(JSON.stringify(accommodation)).digest('hex'),"5c8aa2f7626b46f34161775cc72d057c94cace3bc4ef9f4c2bfdc9fe2e639e8a");
 assert.equal(travel.id,'foreign-package-travel');
 assert.match(travel.summary,/同じ暦月の物価指数で調整した参考値/);
 for(const v of ['支出を記録した月','旅行の出発月','45.6%増は参考値','85,294人','23.7%','fu3.pdf#page=4']) assert.ok(travel.text.includes(v),v);
 for(const phrase of ['2025年3月','213,588回','21,627台','38.1%','7.3ポイント','分母は車両の検索','成立した予約や契約の件数','2026年の全国値ではありません','000000054.000134974.html','レンタカー型カーシェアも含めます','yu-renta-jissekihoukoku.pdf#page=1']) assert.ok(rental.includes(phrase),phrase);
 const d=JSON.parse(html.match(/<script id="snapshot-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
 const compare=d.comparison;
 const headings=compare.split(/^## /m).slice(1).filter(s=>['建設','保育','ケアプラン'].includes(s.split('\n')[0]));
 const labels=headings.map(s=>[...s.matchAll(/^- ([^：]+)：/gm)].map(x=>x[1]));
 assert.equal(headings.length,3);assert.equal(labels[0].length,11);
 assert.deepEqual(labels[1],labels[0]);assert.deepEqual(labels[2],labels[0]);
 assert.match(headings[0],/426件.*92\.5%.*32\.2%/);
 assert.match(headings[1],/16,709施設.*84\.4%.*11\.7%/);
 assert.ok(headings[1].includes('koukai_250515_01.pdf#page=104'));
 assert.match(headings[2],/全国の対象事業所数.*53\.1%.*10月末には61\.3%.*毎月使ったかどうかは分かりません/);
 assert.match(headings[2],/同じ時期に導入しなかった事業所とは比べていません/);
 assert.match(headings[2],/どちらの列も職員の全業務を数えたものではありません/);
 for(const [line,values] of [
  ['居宅介護支援9事業所',[1562,911,651,2990,2092,898]],
  ['訪問系・通所系22事業所',[611,572,39,1033,1106,73]]
 ]){
  const row=compare.split('\n').find(s=>s.startsWith('| '+line+' |'));
  assert.ok(row,line);
  assert.deepEqual([...row.matchAll(/(\d+)\.(\d\d)時間/g)].map(m=>Number(m[1])*100+Number(m[2])),values);
 }
 assert.match(headings[2],/001769518\.pdf#page=32.*001769518\.pdf#page=33/);
 const esCard=d.editorial.cards.find(c=>c.id==='es-hotel');
 assert.deepEqual(esCard.observations,['es-nights','es-adr','es-annual']);
 assert.equal(esCard.text,`# ${esCard.title}\n\n${esCard.entry}\n\n${esCard.body}\n\n## 根拠と確認範囲\n${esCard.text.split('\n## 根拠と確認範囲\n')[1]}`);
 for(const phrase of ['人泊を掛けても客室売上にはなりません','6.34%上昇','366,146,835人泊','国籍ではなく居住地','133.1ユーロ、7.0%増','空室も含めて提供した客室','この76.1%をADRに掛けてRevPARを求めることはできません']) assert.ok(esCard.body.includes(phrase),phrase);
 assert.match(esCard.text,/124\.4ユーロから2026年8月の133\.1ユーロ/);
 const esStats=Object.fromEntries(d.editorial.observations.filter(o=>esCard.observations.includes(o.id)).map(o=>[o.id,o.values]));
 assert.deepEqual(esStats['es-nights'],{august_2026_person_nights:48798426,august_yoy_pct:1.38,resident_yoy_pct:-1.11,nonresident_yoy_pct:2.77,january_august_yoy_pct:1.45});
 assert.deepEqual(esStats['es-adr'],{adr_eur:166.9,adr_yoy_pct:7.32,hotel_price_index_yoy_pct:6.34});
 assert.deepEqual(esStats['es-annual'],{person_nights_2025:366146835,yoy_pct:0.85});
 const upi=d.editorial.cards.find(c=>c.id==='in-upi');
 assert.deepEqual(upi.observations,['in-upi-rolling','in-upi-month','in-p2m']);
 assert.equal(upi.text,`# ${upi.title}\n\n${upi.entry}\n\n${upi.body}\n\n## 根拠と確認範囲\n${upi.text.split('\n## 根拠と確認範囲\n')[1]}`);
 for(const phrase of ['2025年9月に比べると、件数は22.59%、金額は17.98%増えました','2026年8月に比べると、件数は1.80%、金額は1.51%減りました','件数の63.27%、金額の30.20%','運営者の売上や手数料収入ではありません','全国の決済に占める割合も分かりません','2026年10月と11月は入っていません','11月の取扱金額は月の合計で1.27%減り、1日平均では2.02%増えました']) assert.ok(upi.body.includes(phrase),phrase);
 for(const phrase of ['2026年11月は10月より取引の合計が2.95%減りました','1日平均の取引件数は0.28%増えました','利用した人の数ではありません']) assert.ok(upi.entry.includes(phrase),phrase);
 assert.ok(upi.text.includes('https://www.npci.org.in/product/upi/product-statistics?financialYear=2026-27'));
 const upiMonthRows=upi.body.split('\n').filter(row=>row.startsWith('| 2026年'));
 assert.deepEqual(upiMonthRows,['| 2026年10月 | 31日 | 25,466.70 | 821.51 | 3,152,929.46 |','| 2026年11月 | 30日 | 24,715.00 | 823.83 | 3,112,916.56 |']);
 const upiStats=Object.fromEntries(d.editorial.observations.filter(o=>upi.observations.includes(o.id)).map(o=>[o.id,o.values]));
 assert.deepEqual(upiStats['in-upi-rolling'],{count_previous:214276.28,count_current:268041.79,count_change_pct:25.09,amount_previous:28648310.3,amount_current:34319572.64,amount_change_pct:19.8});
 assert.deepEqual(upiStats['in-upi-month'],{count:24068.38,amount:2937396.67,count_yoy_pct:22.59,amount_yoy_pct:17.98,count_mom_pct:-1.8,amount_mom_pct:-1.51});
 assert.deepEqual(upiStats['in-p2m'],{count:15229.11,amount:886987.14,count_yoy_pct:23.14,amount_yoy_pct:23.27,count_share_pct:63.27,amount_share_pct:30.2});
 const ukCard=d.editorial.cards.find(c=>c.id==='uk-video');
 const ukViewing=d.editorial.observations.find(o=>o.id==='uk-viewing');
 const ukCross=d.editorial.cross_industry_entries.find(c=>c.id==='use-and-adoption');
 assert.equal(ukViewing.verification_as_of,'2026-12-07');
 assert.deepEqual(ukViewing.values,{svod_avod:42});
 assert.deepEqual(ukCard.observations,['uk-revenue','uk-viewing','uk-households']);
 assert.equal(ukCard.text,`# ${ukCard.title}\n\n${ukCard.entry}\n\n${ukCard.body}\n\n## 根拠と確認範囲\n${ukCard.text.split('\n## 根拠と確認範囲\n')[1]}`);
 for(const v of ['概要だけが267分','1人1日263分','2024年を40分、2025年を42分','丸め前の値','英国の4歳以上全体','家庭外で見た時間と配信サービスNOWは入りません','2026年第1四半期','有料契約だけの世帯割合、視聴者数、契約総数や純増は分かりません']) assert.ok(ukCard.body.includes(v),v);
 for(const phrase of ['2026年7〜9月','71%（2,100万世帯）','70.3%','69.7%','有料契約と無料試用を含む','答えた人が契約者とは限らず'])assert.ok(ukCard.text.includes(phrase),phrase);
 assert.match(ukCard.text,/7〜9月の公表（11月12日）.*barb\.co\.uk/);
 const ukStats=Object.fromEntries(d.editorial.observations.filter(o=>ukCard.observations.includes(o.id)).map(o=>[o.id,o.values]));
 assert.deepEqual(ukStats,{'uk-revenue':{'2024':4.37,'2025':5.17},'uk-viewing':{svod_avod:42},'uk-households':{share_pct:70}});
 assert.match(ukCross.text,/図29では2024年が40分、2025年が42分/);
 assert.equal(d.editorial.representative_of_world,false,'Examples are not a representative world sample');
 const construction=d.claims.find(c=>c.claim_id==='jp-construction-apps-dont-stick-observation');
 const market=d.markets.find(m=>m.id==='jp-construction-apps-dont-stick.md');
 const security=d.claims.find(c=>c.claim_id==='theme-4-text');
 assert.equal(crypto.createHash('sha256').update(construction.text).digest('hex'),'edc929346e7c28089c7e41dd7973abca7eb4143f7537f3ab1f7c982d4f56e9c6');
 assert.match(construction.text,/136件の回答のうち62\.5%/);
 assert.match(construction.text,/同じ職場を導入前後で追ったものではありません/);
 const [constructionTitle,constructionLead]=market.text.split('\n\n');
 assert.equal(constructionTitle,'# '+market.title);
 assert.equal(constructionLead,market.summary);
 assert.match(market.text,/導入済みの回答で52[.]1%、未導入の回答で14[.]5%/);
 assert.ok(market.text.includes('導入前後の変化ではありません'));
 assert.match(market.text,/仮にQ10にも導入済み136件と未導入290件がすべて入っていたとすると、52[.]1%と14[.]5%をその回答数で重み付けした全体の割合は約26[.]5%になります。Q2の19[.]7%と一致しません/);
 assert.match(market.text,/Q10で各グループの有効回答が何件だったかは確認できません。26\.5%は仮定を置いた計算で、公表された全体の割合ではありません/);
 assert.equal(((136*52.1+290*14.5)/426).toFixed(1),'26.5');
 assert.equal((18.1+1.6).toFixed(1),'19.7');
 assert.match(construction.text,/19[.]7%.*26[.]5%と一致せず/);
 assert.ok(construction.source_urls.some(u=>u.endsWith('survey-sekokanriapps-202604-10.webp')));
 assert.match(constructionLead,/建設業で働く人から426件の回答があり、施工管理アプリを導入済みとする回答は136件（31\.9%）.*136件のうち.*39件（28\.7%）.*62\.5%.*実際に契約したかも分かりません.*以前よりアプリを多く使うようになったか、支払いが増えたかは、この調査からは分かりません/);
 assert.match(market.text,/426件は建設業で働く人からの回答数です。同じ会社から何人が答えたか分からない/);
 assert.match(market.text,/検討していると答えた人に理由を尋ねました。39件の回答のうち.*46\.2%.*28\.2%.*分母は39件/);
 for(const [n,base,want] of [[136,426,'31.9'],[39,136,'28.7'],[18,39,'46.2'],[11,39,'28.2']])assert.equal((100*n/base).toFixed(1),want);
 for(const entry of ['68.5% | 62.5%','8.5% | 20.6%','元請けへの提出時だけの転記を測った数字ではありません','独立した二つの調査として数えていません','kinoyoken_rev58_kaisetsu.pdf#page=14','survey-sekokanriapps-202604-06.webp','survey-sekokanriapps-202604-07.webp'])assert.ok(market.text.includes(entry),entry);
 assert(security.source_urls.some(u=>u.endsWith('r5keibigyougaikyou.pdf#page=6')));assert(!JSON.stringify(security).includes('印刷5頁'));
 const food=d.markets.find(m=>m.id==='jp-food-store-ops-shortage.md');
 const foodClaim=d.claims.find(c=>c.claim_id==='jp-food-store-ops-shortage-observation');
 assert(food.text.includes(food.summary));assert(food.summary.includes('899人のうち120人（13.3%）'));
 assert(food.text.includes('| シフト・勤怠管理システム | 13.3% | 22.0% |'));
 assert(foodClaim.text.includes('103人のうち89.3%'));assert(foodClaim.source_locators.exact_primary_page.includes('n=899'));
 assert(foodClaim.source_urls.includes('https://www.maff.go.jp/j/shokusan/gaisyoku/attach/pdf/syoryokuka-1.pdf#page=7'),'job ratios are on printed page 6 but PDF page 7');
 assert(!foodClaim.source_urls.some(u=>u.endsWith('syoryokuka-1.pdf#page=6')));
 assert(foodClaim.source_urls.some(u=>u.includes('/2026/07/')&&u.endsWith('.pdf#page=12')));
 assert(foodClaim.text.includes('120人のうち99.2%'));
 assert.match(foodClaim.text,/営業時間外が25[.]0%、営業時間中が16[.]7%.*複数回答/);
 for(const token of ['ハローワーク以外での募集は含まれません','全国の店舗を数えた値ではない','何らかの効果を感じた人が99.2%','103人のうち89.3%','効果がどれだけ改善したかは判断できません'])assert(food.text.includes(token),token);
 for(const token of ['有効回答1,929件','99.2%は時間が短くなった人の割合ではありません','シフト作成だけが短くなった人の割合でもありません','何分減ったか','営業時間外の労働時間が短くなったと答えた人が25.0%','営業時間中の労働時間が短くなったと答えた人が16.7%','二つの割合を足して'])assert(food.text.includes(token),token);
 assert.match(foodClaim.population_denominator,/899人.*120人.*103人/);
 assert.equal(food.text.split('\n\n')[0],'# '+food.title);
 assert.equal(food.text.split('\n\n')[1],food.summary);
 assert.equal((120/899*100).toFixed(1),'13.3');
 assert.match(food.text,/22\.0%には.*すでに導入した人も入っています/);
 assert.match(food.text,/25\.0%は、この項目を選んだ人の割合です。労働時間が25\.0%減ったという意味でも/);
 assert.match(food.text,/「効果はない」「活用できていない」という回答を、効果があった人には数えていません/);
 assert.match(food.text,/両方を選んだ人が何人いたかは分かりません。二つの割合を足しても、どちらかの時間が短くなった人の割合は求められません/);
 assert.match(food.text,/2024年は経営者の調査で、2026年は経営者に加えて役員も答えています/);
 const foodInterpretation=d.claims.find(c=>c.claim_id==='jp-food-store-ops-shortage-interpretation');
 assert.match(foodInterpretation.text,/作業時間や支払いを計測した結果ではありません/);
 const air=d.markets.find(m=>m.id==='jp-aircon-rebound-divergence.md');
 assert.equal(air.proxy_map,false);assert(!d.themes.some(x=>x.memos.includes(air.id)));
 assert.equal(air.text.split('\n\n')[0], '# '+air.title);
 assert.equal(air.text.split('\n\n')[1], air.summary);
 assert.match(air.summary,/11月.*30\.8%.*24\.5%.*10\.3%.*9\.5%.*全国の販売台数/);
 assert.match(air.text,/974円.*542円より79\.7%.*0\.003台から0\.006台/);
 for(const row of [
  '| 2024年11月〜2025年10月 → 2025年11月〜2026年10月 | 15,606円 → 19,121円 | 0.107台 → 0.125台 |',
  '| 2025年6〜8月 → 2026年6〜8月 | 7,242円 → 7,169円 | 0.053台 → 0.045台 |',
  '| 2025年9月 → 2026年9月 | 1,600円 → 965円 | 0.009台 → 0.006台 |',
  '| 2025年10月 → 2026年10月 | 542円 → 974円 | 0.003台 → 0.006台 |'
 ])assert(air.text.includes(row),row);
 for(const detail of ['エアコンを買わなかった世帯も含め','対象と単位が違います','75.1万台','94.7%','109.5%（9.5%増）','86.4%（13.6%減）','購入が持続的に増えていると確認できた市場には含めません'])assert(air.text.includes(detail),detail);
 const shipments=d.claims.find(c=>c.claim_id==='jp-aircon-rebound-divergence-shipments');
 const halfYear='https://www.jema-net.or.jp/about/news/drbc7000000002hv-att/261119-data.pdf#page=3';
 assert(shipments.source_urls.includes(halfYear)&&air.text.includes(halfYear));
 assert.deepEqual(shipments.source_locators.find(s=>s.url===halfYear).pdf_pages,[3]);
 assert.match(shipments.calculation,/128\.5%.*158\.6%.*125\.5%.*158\.7%/);
 assert.deepEqual([[1285,1255],[1586,1587]].map(([amount,units])=>Number(((amount/units-1)*100).toFixed(2))),[2.39,-0.06]);
 const average=shipments.text.split('\n\n').at(-1);
 assert.match(air.text,/1台当たりの金額の変化を計算すると、2026年4〜9月は前年同期より約2\.4%増、10月は前年同月とほぼ同じです/);
 assert.match(air.text,/出荷した機種の組み合わせが変わってもこの平均は動くため、同じ機種の出荷価格や店頭価格とは区別します/);
 assert.match(air.text,/当時の調査記録で91\.5万台、前年同月より41\.8%増でした。9月の原表は現在の公開先から取得できず、この値は元の確認記録を引き継いでいます。同じ9月に家計調査で家計が買った台数は前年を下回っています/);
 assert.match(air.text,/11月の出荷実績を12月18日14時ごろに発表する予定/);
 assert(air.text.includes('https://www.jema-net.or.jp/stat/kakoku.html'));
 assert.match(average,/4〜9月に前年同期より約2\.4%上がりました。10月は前年同月とほぼ同じでした/);
 assert.match(average,/同じ機種の出荷価格や店頭価格がどう変わったかは分かりません/);
 const rawQuantities=[...air.text.matchAll(/\| (0\.\d{3})台 → (0\.\d{3})台 \|/g)];
 assert.equal(rawQuantities.length,4);
 const roundedDifferenceRanges=rawQuantities.map((m,i)=>{
  const n=[12,3,1,1][i], first=Number(m[1].slice(2)), second=Number(m[2].slice(2));
  // Integer thousandths of a unit: each of the 2n months contributes at most half.
  return [second-first-n, second-first+n];
 });
 assert.deepEqual(roundedDifferenceRanges,[[6,30],[-11,-5],[-4,-2],[2,4]]);
 const formatMilli=n=>(n>0?'+':'−')+(Math.abs(n)/1000).toFixed(3);
 for(const interval of roundedDifferenceRanges)assert(air.text.includes(interval.map(formatMilli).join('〜')+'台'));
 assert(air.text.includes('公表時の丸めだけを考えても')&&air.text.includes('標本誤差を考慮した増減の幅は調べていません'));
 const retail=d.claims.find(c=>c.claim_id==='jp-aircon-rebound-divergence-retail');
 const decemberKojima='https://www.kojima.net/corporation/ir/pdf/bulletin_20261207.pdf#page=1';
 assert(retail.source_urls.includes(decemberKojima)&&air.text.includes(decemberKojima));
 assert.equal(retail.source_locators.find(s=>s.url===decemberKojima).visual_pages[0],1);
 assert.match(retail.calculation,/各月の割合を平均していません/);
 assert.match(retail.population_denominator,/コジマ全店がPOSに記録したエアコンの注文/);
 assert.deepEqual([647,947,1095,864].map(t=>t-1000),[-353,-53,95,-136]);
 const household=d.claims.find(c=>c.claim_id==='jp-aircon-rebound-divergence-household');
 assert(household.source_locators.table.includes('O314'));assert(household.values.includes('0.107台→0.125台'));assert(household.values.includes('542円→974円'));
 for (const [year,id] of [[2024,'000040226501'],[2025,'000040378872'],[2026,'000040539058']]){
  const latest='https://www.e-stat.go.jp/stat-search/file-download?fileKind=0&statInfId='+id;
  assert(household.source_urls.includes(latest)&&air.text.includes(latest));
  assert(household.source_locators[year+'年10月'].includes('O314・P314'));
 }
 assert(!JSON.stringify(household).includes('000040539059'),'not the household age table');
 assert.deepEqual([15829-765+542,18689-542+974,109-5+3,122-3+6],[15606,19121,107,125]);
 const waste=d.markets.find(m=>m.id==='jp-waste-emanifest-catchup.md');
 assert.equal(waste.text.split('\n\n')[0],'# '+waste.title);
 assert.equal(waste.text.split('\n\n')[1],waste.summary);
 const wasteRows=[...waste.text.matchAll(/^\| (\d{2})月に登録した記録 \| ([\d,]+)件 \| ([\d,]+)件 \| ([\d.]+)%増 \|$/gm)];
 assert.deepEqual(wasteRows.map(m=>m[1]),['10','11']);
 const wasteCounts=wasteRows.map(m=>m.slice(2,4).map(n=>Number(n.replaceAll(',',''))));
 assert.deepEqual(wasteCounts,[[4289209,4709308],[3830156,4474883]]);
 assert.equal(wasteRows[1][4],((wasteCounts[1][1]/wasteCounts[1][0]-1)*100).toFixed(1));
 assert(wasteCounts[1][1]<wasteCounts[0][1]&&waste.text.includes('2026年10月の4,709,308件は下回りました'));
 const wasteClaims=d.claims.filter(c=>c.claim_id.startsWith('jp-waste-emanifest-catchup-'));
 assert.equal(wasteClaims.length,4);
 const [wasteObserved,wasteInterpretation]=wasteClaims;
 assert.equal(wasteObserved.kind,'observed_with_stated_scope');
 assert(wasteObserved.text.startsWith('事業者が2026年11月にJWNETに登録した産業廃棄物の管理票は4,474,883件でした。2025年11月の3,830,156件より16.8%多く'),'the observation card must lead with the same November comparison as the article');
 for(const c of wasteClaims){
  for(const month of ['2026_11','2025_11','2026_10','2025_10'])assert(c.source_urls.some(u=>u.endsWith(month+'jwnet_toukei.pdf')),month+' '+c.claim_id);
  assert.match(c.verification.read_scope,/2026年12月10日.*12月2日/);
 }
 assert(wasteObserved.source_urls.includes('https://www.jwnet.or.jp/info/mailmag/backnumber/no230.html')&&waste.text.includes('https://www.jwnet.or.jp/info/mailmag/backnumber/no230.html'));
 assert.match(wasteObserved.source_locators.monthly,/2026年・2025年の11月と10月.*PDF1ページ目/);
 assert.match(wasteObserved.population_denominator,/3,830,156件.*347,140者.*1億6,000万トン.*7,000万件/);
 assert.match(wasteObserved.periods.join(' '),/2025年12月〜2026年11月/);
 assert.match(wasteInterpretation.text,/月末に加入していた事業者を数えても、その月に使った事業者が何者いたかは分かりません/);
 assert.match(wasteInterpretation.text,/法令を守った事業者の割合/);
 const y1=43472689-28656279+31277086;
 const y2=47512676-31277086+34320398;
 assert.equal(y1,46093496);
 assert.equal(y2,50555988);
 assert.equal(Math.round(y2/1000),50556);
 assert.equal(((y2/y1-1)*100).toFixed(1),'9.7');
 assert.equal(360263-305364+33043-31265+10711-10511,404017-347140);
 assert.equal((((360263-305364)/(404017-347140))*100).toFixed(1),'96.5');
 assert(waste.summary.includes('増加率は9.7%'));
 assert.match(waste.summary,/2025年12月から2026年11月まで.*約5,056万件.*その前の12か月.*約4,609万件.*16\.8%.*実際に登録した事業者の数/);
 assert.match(waste.text,/月末の加入者数を引き算した結果で、新たに加入した事業者を数えたわけではありません/);
 assert.match(waste.text,/分母は環境省が算出した2021年度の委託処理量を参考に決めたもので、2025年度に委託した総重量ではありません/);
 assert.match(waste.text,/2025年度の電子登録47,512,676件を、紙と電子を合わせた年間総数として仮定した7,000万件で割り、参考値67\.9%/);
 for(const token of ['46,093,496件','50,555,988件','二つの12か月に共通する月はありません','増加分の96.5%','84.7%から67.9%への差を電子化の後退とは読めません'])
  assert(waste.text.includes(token),token);
 assert(wasteObserved.source_urls.some(x=>x.endsWith('/R06_11jwnet_toukei.pdf')));

 for(const token of ['404,017者','重量で見る捕捉率と件数で見る電子化率','1億6,000万トン','7,000万件','その年度の実測値を分母に使っていません','2026_11jwnet_toukei.pdf','2025_11jwnet_toukei.pdf'])assert(waste.text.includes(token),token);
 const careplan=d.markets.find(m=>m.id==='jp-careplan-link-surge.md');
 assert.equal(careplan.text.split('\n\n')[0],'# '+careplan.title);
 assert.notEqual(careplan.text.split('\n\n')[1],careplan.summary);
 assert.match(careplan.summary,/61\.3%.*毎月使った事業所の割合は分かっていません.*2027年1月13日.*旧システムの間では送受信できません/);
 assert.match(careplan.text,/19事業所の費用の試算額.*22事業所を対象にした集計.*同じ事業所で費用の減少と時間の増加が同時に起きたかは分かりません/);
 assert.match(careplan.text,/2027年1月13日午前8時.*旧システムは1月13日に止まりません.*安定稼働を確かめたあと、2027年3月中を目安/);
 for(const token of ['有効ライセンスを数えて算出した導入率','61.3%','毎月使った事業所の割合は分かっていません','2027年1月13日','旧システム'])assert(careplan.summary.includes(token),token);
 for(const token of ['月6.51時間減','0.39時間減','0.73時間増','全業務の時間ではありません','未導入の事業所を同じ時期に測って比べたものではない','介護WEBサービス同士、または旧システム同士','全ての取引先と試すことまでは求めていません','相手がダウンロードできたか','履歴を開けなくなる'])assert(careplan.text.includes(token),token);
 for(const page of [5,10,11,12])assert(careplan.text.includes('https://www.mhlw.go.jp/content/12306000/001777064.pdf#page='+page));
 const serviceRates=[...careplan.text.matchAll(/^\| (居宅介護支援|訪問介護|訪問看護|通所介護) \| ([0-9.]+)% \|$/gm)].map(x=>[x[1],Number(x[2])]);
 assert.deepEqual(serviceRates,[['居宅介護支援',69.8],['訪問介護',54.1],['訪問看護',53.5],['通所介護',70.8]]);
 assert.equal((serviceRates[0][1]-serviceRates[1][1]).toFixed(1),'15.7');
 for(const token of ['15.7ポイント','訪問介護事業所の54.1%に送れるという意味ではありません','各種類の対象事業所','29.90時間から20.92時間','001777064.pdf#page=19'])assert(careplan.text.includes(token),token);
 assert.equal((5.06+10.56+14.28).toFixed(2),'29.90');
 assert.equal((3.41+2.67+3.03+11.81).toFixed(2),'20.92');
 const sendingCosts=[[377.0,168.3,8658.0],[302.5,56.1,1942.5],[344.1,56.1,2220.0],[295.0,32.3,370.0]];
 const careplanClaim=d.claims.find(c=>c.claim_id==='jp-careplan-link-surge-observation');
 const totals=sendingCosts.map(xs=>xs.reduce((sum,v)=>sum+v).toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1})+'円');
 assert.deepEqual(totals,['9,203.3円','2,301.1円','2,620.2円','697.3円']);
 for(const v of totals){assert(careplan.text.includes(v),v);assert(careplanClaim.text.includes(v),v);}
 for(const phrase of ['居宅介護支援（8事業所）','訪問系・通所系（19事業所）','支払い総額ではありません','22事業所を対象にした集計'])
  assert(careplan.text.includes(phrase),phrase);
 assert(careplanClaim.source_urls.some(u=>u.endsWith('001769518.pdf#page=33')));
 assert.match(careplanClaim.source_locators.pilot_sending_cost,/費用の表では居宅介護支援8事業所、訪問系・通所系19事業所/);
 const logistics=d.markets.find(m=>m.id==='jp-logistics-wait-report.md');
 assert.equal(logistics.text.split('\n\n')[1],logistics.summary);
 const durations=[...logistics.text.matchAll(/^\| (荷待ち|荷役|付随する作業|荷待ち・荷役・付随する作業の合計) \| ([^|]+) \| ([^|]+) \| ([^|]+)減 \|$/gm)];
 const toMin=s=>(Number(s.match(/(\d+)時間/)?.[1]??0)*60+Number(s.match(/(\d+)分/)?.[1]??0));
 const changes=durations.map(row=>row.slice(2,5).map(toMin));
 assert.deepEqual(changes,[[88,60,28],[94,48,46],[16,14,2],[198,122,76]]);
 assert(changes.every(([before,after,diff])=>before-after===diff));
 assert.equal(changes.slice(0,3).reduce((sum,row)=>sum+row[2],0),changes[3][2]);
 for(const term of ['2時間以内にすること','2時間を超えた運行の割合は分かりません','平均時間を施設ごとに報告','専用ソフトの購入が増えたかはこの調査から分かりません','002011131.pdf#page=2','001854525.pdf#page=3','2,544運行','3時間2分','2024年9月19日〜11月30日','時間の報告を省略できます'])assert(logistics.text.includes(term),term);
 const logisticsClaim=d.claims.find(c=>c.claim_id==='jp-logistics-wait-report-observation');
 const designationScope=logisticsClaim.text.split('\n\n').slice(-2).join('\n\n');
 assert.equal(logistics.text.split(designationScope).length,2);
 assert.match(designationScope,/8月27日時点.*延べ3,257件.*1,792件.*1,446件.*19件.*重複を除くと2,142事業者.*877件.*56件.*提出数や専用ソフトを買った事業者数ではありません/);
 assert.match(designationScope,/2026年度に指定を受けた特定荷主.*2027年7月31日までに初回/);
 assert.deepEqual(logisticsClaim.source_urls.slice(-2),["https://www.mlit.go.jp/seisakutokatsu/freight/content/002048474.pdf#page=6","https://www.mlit.go.jp/seisakutokatsu/freight/content/002047503.pdf#page=4"]);
 assert.match(logisticsClaim.source_locators.designation_and_first_report,/PDF6頁.*重複除外.*PDF4頁/);
 assert.equal(1792+1446+19,3257);
 assert.notEqual(2142,3257);
 const waitExample=logistics.text.match(/たとえば(\d+):(\d+)に到着し、荷主側の都合で(\d+):(\d+)に荷役が始まった/);
 assert(waitExample);
 const [,ah,am,bh,bm]=waitExample.map(Number);
 assert.equal((bh-ah)*60+bm-am,55);
 assert.equal(bh*60+bm-8*60,35);
 for(const phrase of ['指示時刻から数えます','途中に業務から離れられる時間がなく','算定の起点は8:00なので35分','指示がなければこの例では55分','平均2時間2分の調査に、この架空の例が含まれているわけではありません'])
  assert(logistics.text.includes(phrase),phrase);
 const logInterpretation=d.claims.find(c=>c.claim_id==='jp-logistics-wait-report-interpretation');
 assert.match(logInterpretation.text,/指示された時刻より早く着いた場合、指示時刻から/);
 assert(logInterpretation.source_urls.includes('https://www.revised-logistics-act-portal.mlit.go.jp/method/'));
 const dental=d.markets.find(m=>m.id==='jp-dental-ehr-rececon-gap.md');
 const dentalClaim=d.claims.find(c=>c.claim_id==='jp-dental-ehr-rececon-gap-observation');
 assert.equal(dental.summary,dentalClaim.text);assert(dental.text.includes(dental.summary));
 assert(dental.text.includes('未回答の全施設が導入済みと仮定すると48.3%'));
 assert(dental.text.includes('12%')&&dental.text.includes('4,209件'));
 const schedule=[[838,'1.9'],[1454,'3.3'],[6400,'14.3'],[17384,'39.0']];
 assert.equal(schedule.reduce((n,[v])=>n+v,0),26076);
 for(const [n,p] of schedule){
  assert.equal((n/44609*100).toFixed(1),p);
  assert(dental.text.includes('| '+n.toLocaleString('en-US')+' | '+p+'% |'));
 }
 assert.equal((17384/26076*100).toFixed(1),'66.7');
 assert.equal(((838+1454)/26076*100).toFixed(1),'8.8');
 for(const phrase of ['26,076施設だけを分母にすると66.7%','2,292施設で、未導入の8.8%','契約や購入、導入が済んだ施設の数ではありません'])
  assert(dental.text.includes(phrase),phrase);
 assert.match(dentalClaim.verification.read_scope,/12月12日にPDF14ページ.*2,292施設（8\.8%）/);
 assert.deepEqual(dentalClaim.source_locators[0].visual_pages,[14,36]);
 assert.match(dentalClaim.verification.read_scope,/2026年12月2日.*2026年12月8日/);
 assert.equal(dentalClaim.source_locators[1].url,'https://www.mhlw.go.jp/content/10808000/001748290.pdf#page=6');
 assert.deepEqual(dentalClaim.source_locators[1].visual_pages,[]);
 assert.deepEqual(d.claims.find(c=>c.claim_id==='jp-dental-ehr-rececon-gap-value_hypothesis').source_locators[1].visual_pages,[]);
 for(const phrase of ['2027年度の後半に始まり、2028年度以降にも続く配置です','2029年度以降、検証が終わり次第始める','既存のレセコンに電子カルテの機能の一部を足す改修も対象に含めた案','001748290.pdf#page=15','001748290.pdf#page=16','001777864.pdf#page=5'])assert(dental.text.includes(phrase),phrase);
 const dentalHypothesis=d.claims.find(c=>c.claim_id==='jp-dental-ehr-rececon-gap-value_hypothesis');
 assert(dentalHypothesis.source_urls.includes('https://www.mhlw.go.jp/content/10808000/001777864.pdf#page=5'));
 assert.match(dentalHypothesis.text,/2026年度中.*2027年度.*2028年度以降.*確定日程とは扱えません.*2029年度以降.*検証の終了が条件/);
 assert.match(dental.summary,/説明文は2026年度、図は2027年度/);
 assert.match(dental.text,/説明文と図で公表の年度が異なる/);
 assert(!dental.text.includes('2028年度以降に認証製品の普及・支援を進める計画です'));
 const latestDate='主要記事の内容を更新した日：2026年12月11日（日本時間）';
 assert(html.includes('<p class="meta">'+latestDate+'。電子処方箋の11月分'));
 assert(html.includes("textContent='"+latestDate+' · 文章を見直した日：2026年11月18日'));
 const ep=d.markets.find(m=>m.id==='jp-e-prescription-clinic-lag.md');
 const epChart=d.charts.find(c=>c.memo===ep.id),epClaim=d.claims.find(c=>c.claim_id==='jp-e-prescription-clinic-lag-observation');
 assert.equal(ep.text.split('\n\n')[0],'# '+ep.title);
 assert.equal(ep.text.split('\n\n')[1],ep.summary);
 assert(ep.text.includes('https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/denshishohousen_taioushisetsu.html'));
 assert(ep.text.includes('https://www.mhlw.go.jp/content/12401000/001742903.pdf#page=8'));
 checkElectronicPrescriptionArticle(ep.text);
 assert.deepEqual(epChart.rows.map(r=>r.value),[92.3,33.2,23.0,14.0]);
 assert(epClaim.source_urls.some(u=>u.includes('20261211_resources')));
 assert(epClaim.source_urls.some(u=>u.includes('20261113_resources')));
 for(const number of ['27,523／83,023','56,140／60,847','1,818／7,903','8,424／60,073'])assert(ep.text.includes(number)&&epClaim.values.includes(number),number);
 assert.equal(56160-56140,20);
 assert.equal(60972-60847,125);
 assert(56160/60972<56140/60847);
 assert(393451<757769&&757769<800760&&11121529<16373016&&16373016<17172681);
 assert(ep.text.includes('800,760件')&&ep.text.includes('17,172,681件')&&ep.text.includes('全処方箋の件数にはなりません'));
 for(const phrase of ['8,954施設（41.6%）','21,517施設','4,611施設（8.5%）','54,183施設','2026年3月以前に運用を始めた施設','11月の導入率とは分母も期間も違います','24,049薬局','13,384薬局','約0.3〜0.4日','医療機関がシステムを導入した効果は、この推定に含まれていません'])assert(ep.text.includes(phrase),phrase);
 for(const key of ['64,951,369件','70,578,209枚','66,810,594件','73,076,590枚','75,387,782枚','92.0%','91.4%','88.6%'])assert(epClaim.values.includes(key),key);
 assert.equal((100*64951369/70578209).toFixed(1),'92.0');
 assert.equal((100*66810594/73076590).toFixed(1),'91.4');
 assert.equal((100*66810594/75387782).toFixed(1),'88.6');
 assert(epClaim.source_urls.includes('https://www.mhlw.go.jp/content/12401000/001742903.pdf#page=9'));
 assert.match(epClaim.verification.read_scope,/2026年12月11日.*CSVとXLSX.*PDF9ページ/);
 const epEffects=d.claims.find(c=>c.claim_id==='jp-e-prescription-clinic-lag-value_hypothesis');
 assert.deepEqual(epEffects.source_urls.slice(-2),['https://www.mhlw.go.jp/content/12401000/001742903.pdf#page=7','https://www.mhlw.go.jp/content/12401000/001742903.pdf#page=8']);
 const care=d.markets.find(m=>m.id==='jp-care-layers-not-one.md');
 require('./care_article_expectations.cjs').checkCareArticle(care.text);
 const [careTitle,careLead]=care.text.split('\n\n');
 assert.equal(careTitle,'# '+care.title);
 assert.equal(careLead,care.summary);
 assert.match(careLead,/2024年度も2025年度も68施設.*319から282.*21\.32%から24\.11%.*21施設から29施設.*同じ施設を追った結果か分かりません/);
 for(const row of [
   '| 導入して日常的に使っている | 21施設（6.58%） | 29施設（10.28%） |',
   '| 導入したが日常的には使わない | 47施設（14.73%） | 39施設（13.83%） |',
   '| 検討したが導入していない | 102施設（31.97%） | 67施設（23.76%） |',
   '| 関心はあるが検討していない | 124施設（38.87%） | 128施設（45.39%） |',
   '| 関心がない | 25施設（7.84%） | 19施設（6.74%） |'
 ])assert.ok(care.text.includes(row),row);
 assert.equal(21+47,29+39);
 assert.equal(21+47+102+124+25,319);
 assert.equal(29+39+67+128+19,282);
 for (const [n,d,want] of [[68,319,'21.32'],[68,282,'24.11'],[21,319,'6.58'],[29,282,'10.28'],[263,282,'93.26'],[29,68,'42.65']])assert.equal((100*n/d).toFixed(2),want);
 assert.match(care.text,/93\.26%.*263施設を282施設で割った.*128施設（45\.39%）.*導入済みの68施設.*導入しなかった67施設.*これから購入する施設の割合ではありません/);
 assert(care.text.includes('R6digital.pdf#page=12'));
 for(const n of ['262／269（97.40%）','29／68（42.65%）','8,899','72.2%','13.2%','53.8%'])assert(care.text.includes(n),n);
 assert(care.text.includes('音声入力だけの効果や、実際に短くなった時間は分かりません'));
 const law=d.markets.find(m=>m.id==='jp-law-firm-ai-rules-lag.md');
 const lawClaim=d.claims.find(c=>c.claim_id==='jp-law-firm-ai-rules-lag-observation');
 assert.equal(law.text.split('\n\n')[0], '# '+law.title);
 assert.equal(law.text.split('\n\n')[1],law.summary);
 assert(law.summary.includes('全国の法律事務所を代表する調査でもありません'));
 const cols = law.text.split('\n').filter(l=>l.startsWith('| ')).slice(2).map(l=>l.split('|').slice(1,-1).map(s=>s.trim()));
 assert.deepEqual(cols.map(r=>r.slice(1,3)),[['14件','1件'],['25件','24件'],['18件','43件'],['0件','23件'],['57件','91件']]);
 const cells=cols.map(r=>r.slice(1).map(s=>Number(s.split('件')[0])));
 assert.deepEqual(cells.slice(0,4).reduce((a,r)=>a.map((n,i)=>n+r[i]),[0,0,0]),cells[4]);
 for(const [n,b,p] of [[14,57,'24.6'],[1,91,'1.1'],[1,91-23,'1.5']])assert.equal((100*n/b).toFixed(1),p);
 assert.equal(cells[4][2],148);
 assert(law.text.includes('24th_report_2.pdf#page=74'));
 assert(d.overview.text.includes('日弁連の小委員会が公表した調査'));
 assert(!d.overview.text.includes('原典はまだ再確認していません'));
 assert(law.text.includes('14件（24.6%）')&&law.text.includes('1件（1.1%）')&&law.text.includes('有料版')&&law.text.includes('121件（78.1%）'));
 assert.deepEqual(lawClaim.source_locators[0].visual_pages,[62,69,74,92]);
 assert(lawClaim.verification.checked_this_pass);
 const lawLimit=d.claims.find(c=>c.claim_id==='jp-law-firm-ai-rules-lag-interpretation');
 assert.match(lawLimit.text,/91件.*23件.*1件÷68件で1\.5%.*需要地図の再計算.*どちらが先だったかは分かりません/);
 assert.equal((100*1/(91-23)).toFixed(1),'1.5');
 assert.deepEqual(lawLimit.source_locators[0].visual_pages,[62,69,74,92]);
 assert(lawLimit.source_urls.some(u=>u.endsWith('#page=69')));
 const bounds = [[59,cells[4][0],cells[0][0]],[96,cells[4][1],cells[0][1]]].map(([use,group,done])=>{
  const omitted=use-group;
  return [omitted,100*done/use,100*(done+omitted)/use];
 });
 assert.deepEqual(bounds.map(([n,lo,hi])=>[n,lo.toFixed(1),hi.toFixed(1)]),[[2,'23.7','27.1'],[5,'1.0','6.3']]);
 assert(bounds[0][1]>bounds[1][2]);
 for(const phrase of ['23.7〜27.1%','1.0〜6.3%','全国での割合がこの範囲に入るという意味ではありません'])
  assert.ok(law.text.includes(phrase),phrase);
 for(const phrase of ['23.7〜27.1%','1.0〜6.3%','今回の回答の中では差は逆転しません'])
  assert.ok(lawLimit.text.includes(phrase),phrase);

 const gakudo=d.markets.find(m=>m.id==='jp-gakudo-ict-halfway.md');
 const nursery=d.markets.find(m=>m.id==='jp-nursery-ict-halfway.md');
 assert.equal(gakudo.text.split('\n\n')[1],gakudo.summary);
 assert.equal(nursery.text.split('\n\n')[1],nursery.summary);
 for(const phrase of ['13,339か所（51.4%）','25,928か所','8,404事業所','1年間の伸びとはみなしません','80.pdf#page=28'])assert(gakudo.text.includes(phrase),phrase);
 for(const phrase of ['16,709施設','1,305施設','82.7%','キャッシュレス決済 | 15.0%','会計・勤怠記録','250.pdf#page=1'])assert(nursery.text.includes(phrase),phrase);
 const gakudoEvidence=d.claims.find(c=>c.claim_id==='jp-gakudo-ict-halfway-observation');
 assert(gakudoEvidence.text.includes('39.1%'));
 assert(gakudoEvidence.text.includes('25,928か所のうち13,339か所（51.4%）'),'observation card must lead with the article’s national result');
 assert.match(gakudoEvidence.population_denominator,/25,928.*8,404.*3,288.*5,392/);
 assert.deepEqual(gakudoEvidence.source_locators.find(r=>r.key==='national').pdf_pages,[28,44]);
 assert(gakudoEvidence.source_urls.some(u=>u.endsWith('80.pdf#page=28')));
 const gakudoInterpretation=d.claims.find(c=>c.claim_id==='jp-gakudo-ict-halfway-interpretation');
 assert(gakudoInterpretation.source_urls.some(u=>u.endsWith('koukai_250515_01.pdf#page=39')));
 for(const phrase of ['1,004 | 30.5%','641 | 19.5%','4,126人（77%）','912人（17%）','30.5%を、保護者がオンラインで申し込んだ割合には使えません'])assert(gakudo.text.includes(phrase),phrase);
 assert.deepEqual(gakudoEvidence.source_locators[0].pdf_pages,[2,3,5]);
 const barriers=gakudoEvidence.source_locators.find(r=>r.key==='gakudo-barriers');
 assert.deepEqual(barriers.pdf_pages,[6]);
 assert.deepEqual(barriers.visual_pages,[6]);
 assert(barriers.url.endsWith('58.pdf#page=6'));
 assert(gakudoEvidence.source_urls.includes(barriers.url));
 for(const [n,rate] of [[4255,'50.6'],[1924,'22.9'],[1800,'21.4'],[1680,'20.0']]){
  const token=new Intl.NumberFormat('en-US').format(n)+'事業所（'+rate+'%）';
  assert.equal((100*n/8404).toFixed(1),rate);
  assert(gakudo.text.includes(token)&&gakudoEvidence.text.includes(token),token);
 }
 assert(gakudo.text.includes('システムを入れていない事業所だけの割合ではありません'));
 assert(gakudoEvidence.text.includes('実際の購入や導入を断念した割合でもありません'));
 for(const phrase of ['業務支援システムの導入率はこの速報には載っていません','3,288事業所に占める割合','472 | 14.4%','693事業所（21.1%）','全回答施設のうち15.0%','5,392人の回答'])assert(gakudo.text.includes(phrase),phrase);
 assert(d.claims.find(c=>c.claim_id==='jp-nursery-ict-halfway-observation').text.includes('2024年'));
 const nurseryEvidence=d.claims.find(c=>c.claim_id==='jp-nursery-ict-halfway-observation');
 assert(nurseryEvidence.source_urls.some(u=>u.endsWith('20261117_policies_hoiku_250.pdf#page=1')),'2026 subsidized cohort needs the official report in the evidence card');
 assert.match(nurseryEvidence.population_denominator,/16,709施設.*1,305施設/);
 assert.match(nurseryEvidence.text,/活用している割合は82.7%.*[\s\S]*業務時間が減ったと答えた施設は82.7%/);
 assert(nursery.text.includes('| 残業時間 | 41.0% | 41.8% | 17.2% |'));
 assert(nurseryEvidence.text.includes('残業時間の設問に答えなかった施設は17.2%'));
 assert.match(nurseryEvidence.population_denominator,/個々の設問に答えなかった施設も分母/);
 assert(d.claims.find(c=>c.claim_id==='jp-nursery-ict-halfway-interpretation').text.includes('残る88.3%には導入の設問への回答が不明な施設も入る'));
 const cohort=nurseryEvidence.source_locators.find(r=>r.key==='subsidy');
 assert.deepEqual(cohort.pdf_pages,[1,2,3,8]);assert.deepEqual(cohort.visual_pages,[]);
 for(const phrase of ['21〜30分','238施設','全施設の平均でも、職員1人当たりの実測値でもありません','件数は足しません'])assert(nursery.text.includes(phrase),phrase);
 const agent=d.markets.find(m=>m.id==='agent-ops-harness-demand.md');
 const agentInterpretation=d.claims.find(c=>c.claim_id==='agent-ops-harness-demand-interpretation');
 assert(agentInterpretation.source_urls.some(u=>u.endsWith('/viewing-traffic-to-a-repository')));
 assert(agentInterpretation.source_urls.some(u=>u.endsWith('/traffic#get-repository-clones')));
 assert.match(agentInterpretation.text,/直近14日間.*フェッチは数えません/);
 const trial=agent.text.match(/試し始めた(\d+)社のうち(\d+)社がその月に仕事で使い始め、その\d+社のうち(\d+)社が翌月も使ったとします/);
 assert(trial);
 const [,tried,first,continued]=trial.map(Number);
 assert.deepEqual([tried,first,continued],[12,8,5]);
 assert.match(agent.text,new RegExp(`（${(100*continued/tried).toFixed(1)}%）`));
 assert.match(agent.text,new RegExp(`（${(100*continued/first).toFixed(1)}%）`));
 for(const token of ['直近14日間','フェッチ）は、クローン数に入りません','協定世界時（UTC）','5本の閲覧数やクローン数を取得しておらず','架空の例'])
  assert(agent.text.includes(token),token);
 const reuse=d.markets.find(m=>m.id==='jp-reuse-quality-trust.md');
 const rw=d.claims.find(c=>c.claim_id==='jp-reuse-quality-trust-value_hypothesis');
 assert.equal(reuse.text.split('\n\n')[1],reuse.summary);
 assert.equal(676+169,845);
 for(const token of ['発送後180日間','修理できず、交換品もない場合は商品代金を返します','バッテリーの劣化','動作保証に含まれ、この場合は期間の制限がありません','購入時に商品代金とは別に払った送料は返金しません','公式案内に沿って申請します','2026年12月11日','来訪者全体ではありません','メルカリは購入者数を公表しておらず','売れた台数ではありません']) assert(reuse.text.includes(token),token);
 assert(rw.source_urls.includes('https://help.mdepa.jp.mercari.com/guide/articles/md_0007/'));
 assert(rw.source_urls.includes('https://static.jp.mercari.com/mdepa/terms'));
 const pricing=d.markets.find(m=>m.id==='ai-pricing-renewal.md');
 for(const article of [agent,pricing]){
  assert.equal(article.text.split('\n\n')[1],article.summary);
  assert.equal(article.proxy_map,true);
  assert.equal(d.claims.filter(c=>c.claim_id.startsWith(article.id.slice(0,-3)+'-')).length,4);
 }
 for(const phrase of ['約5,400件','約7,300件','約6,500件','約5,500件','仕事で使い続けた会社や売上の証拠には含めません'])assert(agent.text.includes(phrase),phrase);
 for(const phrase of ['月39米ドル','1件0.99米ドル','追加の助けを求めず','どの方式が更新につながるかは判断しません'])assert(pricing.text.includes(phrase),phrase);
 const pricingObservation=d.claims.find(c=>c.claim_id==='ai-pricing-renewal-observation');
 assert(pricingObservation.source_urls.includes('https://www.intercom.com/help/en/articles/8205718-fin-ai-agent-outcomes'));
 assert.match(pricingObservation.verification.read_scope,/2026年12月2日.*2026年12月8日/);
 assert.match(pricingObservation.source_locators['2026-12-08'],/9061614.*8205718.*Outcome pricing/);
 for(const phrase of ['1会話につき最大1件','同じ会話に戻って助けを求めると','電話のFin Voiceは別料金','更新時期を迎えた契約のうち更新した割合'])assert(pricing.text.includes(phrase),phrase);
 const priceCents=5*3900+(70+20)*99+10*999;
 const flatCents=5*3900+100*99;
 assert.deepEqual([priceCents,flatCents,priceCents-flatCents],[38400,29400,9000]);
 for(const token of ['384.00米ドル','294.00米ドル','90.00米ドル','請求期間をまたいでいても','別の会話で同じ問題','実際の請求や顧客の利用実績ではありません'])assert(pricing.text.includes(token),token);
 for(const phrase of [
  '| 見込み客が条件に合わないと判定した | 1件0.99米ドル |',
  '| 条件に合う見込み客を、本人が手続きを進められるよう設定した先へ案内した | 1件0.99米ドル |',
  '| 設定した条件に合う見込み客を通常の案内先へ送った | 1件9.99米ドル |',
  '1通話につき最大1件、1件1.99米ドル',
  '電話番号の月額料金と通話時間に応じた1分単位の料金が別にかかります',
  'ワークスペース全体のルールに従って人へ引き継いだ場合は、Finの課金対象ではありません',
  'Fin Voiceの処理料金も、Intercom Phoneの電話番号や通話の料金も別です',
  '利用者が人の対応を求めても、追加情報を聞く設定で、利用者が情報を出さずに離れれば',
  '追跡できずに解決が分からなかった問い合わせは、解決済みとみなしません'
 ])assert(pricing.text.includes(phrase),phrase);
 assert.match(pricingObservation.text,/9\.99米ドル.*最大1件/);
 assert(html.includes('公開料金を確認。契約実績は未確認'));
 require('child_process').execFileSync(process.execPath,[path.join(__dirname,'test_card.cjs'),candidate],{stdio:'inherit'});
 require('./test_water_quantity.cjs')(candidate);
 require('./test_fastfood.cjs')(candidate);
 require('./test_homecenter.cjs')(candidate);
 require('./test_archive_catalog.cjs');
 require('./test_archive_methods.cjs')(candidate);
 const home=require('./test_archive_methods.cjs').renderHome(html);
 const guide=home.match(/<details class="overview" id="reading-guide">([\s\S]*?)<\/details>/);
 assert(guide,'Current reading guide renders separately from the archived sources');
 const guideText=guide[1];
 for(const heading of ['対象・分母・期間・単位の確認','出荷・購入・利用の違い','利用が増えるきっかけと実際の効果','出典と確認した範囲','値がない場合とゼロの場合'])assert(guideText.includes(heading),heading);
 for(const article of ['jp-gakudo-ict-halfway.md','jp-nursery-ict-halfway.md'])assert(guideText.includes('href="#markets/'+article+'"'),article);
 assert.equal(home.split('href="#reading-guide"').length,2);
 assert(!guideText.includes('data/demand-archive/'));
 for(const distinction of ['資料の公表日と、資料が数えた期間は別','別の調査で結果を確かめたことにはなりません','掲載アプリがゼロだったとは判断しません'])assert(guideText.includes(distinction),distinction);
 const themes=d.themes, only=id=>themes.find(t=>t.id===id);
 assert.deepEqual(themes.map(t=>t.text.split('\n\n').length),[3,1,1,2,3]);
 const themeOne=only('1');
 const themeOneReceipt=JSON.parse(fs.readFileSync(path.join(__dirname,'../tools/demand/demand-integrated/reviewed-social-theme-1.json'),'utf8'));
 const videoParagraph=themeOneReceipt.rows['1'].before.text.split('\n\n').at(-1);
 assert.equal(themeOneReceipt.rows['theme-1-text'].before.text.split('\n\n').at(-1),videoParagraph);
 const socialReceipt=JSON.parse(fs.readFileSync(path.join(__dirname,'../tools/demand/demand-integrated/reviewed-social-age-overview.json'),'utf8'));
 assert.equal(socialReceipt.before.split(videoParagraph).length,2,'historical overview and theme paragraph remain replayable');
 for(const key of ['text','value_hypothesis','limits','judgment_change']){
  const evidence=d.claims.find(c=>c.claim_id==='theme-1-'+key);
  assert.equal(evidence.text,themeOne[key],key);
  assert.deepEqual(evidence.source_urls,themeOne.source_urls,key);
 }
 for(const phrase of ['各年度140人','1,782人','1,800人','33.2%から36.7%','52.6%から54.8%','65.7%から67.9%','75.0%から69.3%に下がりました','平日3,600日分','TikTokとInstagramだけの視聴時間ではありません','32.31%から31.86%','35.96分から38.32分'])
  assert(themeOne.text.includes(phrase),phrase);
 assert.match(themeOne.limits,/同じ総務省調査.*独立した二つの調査として数えません/);
 assert.match(themeOne.judgment_change,/13〜19歳向け.*サービスごとに動画を見た人の割合.*その人たちが見た時間/);
 const socialOverview=d.overview.text.split('### TikTokとInstagramを使う人の割合が増えた')[1].split('### ケアプランのやり取り')[0];
 for(const token of ['1,782人','各年140人','75.0% | 69.3% | −5.7ポイント','52.6% | 54.8% | ＋2.2ポイント','32.31%から31.86%','35.96分から38.32分','平日3,600日分の日記','同じ人がInstagramからTikTokへ移った','標本誤差'])
  assert(socialOverview.includes(token),token);
 assert.equal((69.3-75.0).toFixed(1),'-5.7');
 assert.equal((54.8-52.6).toFixed(1),'2.2');
 assert.equal((36.7-33.2).toFixed(1),'3.5');
 assert.equal((67.9-65.7).toFixed(1),'2.2');
 assert.match(videoParagraph,/2024年度の32[.]31%から2025年度の31[.]86%に下がりました/);
 assert.match(videoParagraph,/見なかった日も含む1日平均の視聴時間は35[.]96分から38[.]32分に延びました/);
 assert.match(videoParagraph,/各年度の平日3,600日分の記録.*全端末のネット動画.*TikTokやInstagramだけの変化も分かりません/);
 for(const [id,figures] of [['1',['14.9%','36.7%','36.1%','54.8%','68.97分','76.12分','97.94分','104.58分']],['2',['5.3%','61.3%']],['3',['581円','1,262円','12,854円','13,457円']],['4',['1,611,522か所','1,847,062か所','1,950,261か所','21.0%','5.6%','7.64%','5.94%']],['5',['19.8%','43.1%','4,460万','443億円','805億円']]]){
  const t=only(id);
  for(const f of figures)assert(JSON.stringify(t).includes(f),id+' '+f);
 }
 const activeSecurity=only('4');
 const avgSecurity=activeSecurity.text.split('\n\n').at(-1);
 assert.equal(security.text,activeSecurity.text);
 assert.deepEqual([Math.round(3423470/542),Math.round(3525422/512)],[6316,6886]);
 assert.match(avgSecurity,/全体で3,423,470か所から3,525,422か所.*業者の数は542から512.*6,316か所から6,886か所.*全国の平均.*現場に着くまでの時間が変わったかは、この数字では分かりません/);
 assert.match(security.source_locators.average_per_provider_2024_2025,/PDF9頁.*1業者当たり/);
 const securityOverview=d.overview.text.split('### 機械警備の対象住宅は増えたが、住宅以外はほぼ横ばい')[1]?.split('\n### ')[0];
 assert(securityOverview,'updated security overview');
 for(const [label,before,after,change] of [
  ['すべての施設','3,423,470','3,525,422','101,952か所増'],
  ['うち住宅','1,847,062','1,950,261','103,199か所増'],
  ['住宅以外（全体から住宅を引いた数）','1,576,408','1,575,161','1,247か所減']
 ]) assert(securityOverview.includes('| '+label+' | '+before+'か所 | '+after+'か所 | '+change+' |'),label);
 assert(securityOverview.includes('店舗だけで警備の対象が増えたかは分かりません'));
 assert(activeSecurity.text.includes('店舗だけの増減は分かりません'));
 assert.match(activeSecurity.text,/全施設から住宅を引いた「住宅以外」は1,247か所減りました/);
 assert.equal((3525422-1950261)-(3423470-1847062),-1247);
 assert.match(activeSecurity.limits,/物価調整前は7[.]64%増.*以前の集計で物価を調整した参考値は5[.]94%増.*調査に使う事業所の一覧が変わった/);
 assert.equal(((3106552/2886096-1)*100).toFixed(2),'7.64');
 assert.match(activeSecurity.judgment_change,/同じ地域とサービス.*新たに契約した件数、解約した件数/);
 for(const key of ['text','value_hypothesis','limits','judgment_change']){
  const c=d.claims.find(c=>c.claim_id==='theme-4-'+key);
  assert.deepEqual(c.source_urls,activeSecurity.source_urls);
  assert(c.source_urls.some(u=>u.endsWith('reiwa7keibigaikyo.pdf#page=9')));
 }
 for(const key of ['text','value_hypothesis','limits','judgment_change'])
  assert.equal(d.claims.find(c=>c.claim_id==='theme-4-'+key)?.text,activeSecurity[key],key);
 const tver=only('5');
 for (const phrase of ['5.4億回','6.35億回','1.79億回','2.2億回','5,306万','653億円','同じ人の繰り返し再生','前年同月どうしの比較ではありません']){
  assert((tver.text+tver.limits).includes(phrase),phrase);
  assert(d.overview.text.includes(phrase),phrase);
 }
 for(const field of ['text','value_hypothesis','limits','judgment_change']){
  const evidence=d.claims.find(c=>c.claim_id==='theme-5-'+field);
  assert.equal(evidence.text,tver[field],field);
 }
 const tvSource=d.claims.find(c=>c.claim_id==='theme-5-text');
 const theme5Receipt=JSON.parse(fs.readFileSync(path.join(__dirname,'../tools/demand/demand-integrated/reviewed-tver-theme-5.json'),'utf8'));
 const tvParagraph=theme5Receipt.rows['5'].before.text.split('\n\n')[1];
 assert.equal(theme5Receipt.rows['theme-5-text'].before.text.split('\n\n')[1],tvParagraph);
 for(const phrase of ['全再生に占めるテレビの割合は約33%から約35%','増加した約9,500万回','約4,100万回（約43%）','約5,400万回はテレビ以外','13〜79歳の1,800人'])
  assert(tver.text.includes(phrase),phrase);
 assert.match(tver.limits,/5,306万は、人を1人ずつ数えた結果ではありません/);
 assert.match(tver.judgment_change,/同じ月にテレビで見た人が他の端末でも見ているか/);
 for(const key of ['text','limits','value_hypothesis','judgment_change'])
  assert.deepEqual(d.claims.find(c=>c.claim_id==='theme-5-'+key).source_urls,tver.source_urls);
 const tverDeviceReceipt=JSON.parse(fs.readFileSync(path.join(__dirname,'../tools/demand/demand-integrated/reviewed-tver-overview-devices.json'),'utf8'));
 assert.equal(tverDeviceReceipt.before.split(tvParagraph).length,2,'restores the verified old TVer display as the exact previous theme');
 const tverOverview=d.overview.text.split('### テレビ番組のネット配信は、使う人の割合・再生回数・広告費を別に見る')[1].split('## コーヒーは支出が')[0];
 for(const phrase of ['約3.61億回','約4.15億回','約5,400万回','約4,100万回で約43%','増加分の過半をテレビが占めたわけではありません','この二つの割合の分母は645人','約33%から約35%'])
  assert(tverOverview.includes(phrase),phrase);
 assert.deepEqual([540-179,635-220,635-540,220-179,(635-220)-(540-179)],[361,415,95,41,54]);
 assert.equal(Math.round((220-179)/(635-540)*100),43);
 assert.match(tvParagraph,/約33%から約35%.*乗り換えたかは分かりません/);
 assert.equal(tver.source_urls.at(-1),'https://digitalpr.jp/r/147819');
 assert.deepEqual(tvSource.source_urls,tver.source_urls);
 assert.deepEqual([Math.round(179/540*100),Math.round(220/635*100)],[33,35]);
 for(const key of ['TVer_2025_oct','TVer_2026_oct','TVer_2025_dec','TVer_app_downloads','Dentsu_2024','Dentsu_2025'])
  assert.ok(tvSource.source_locators[key],key);
 assert.match(tver.value_hypothesis,/645人.*79.2%.*63.1%/);
 assert(tver.text.includes('70代の回答を含めて集計し直し'));
 assert.match(tvSource.source_locators.MIC,/15ページ目/);
 assert(d.overview.text.includes('645人')&&d.overview.text.includes('79.2%'));
 assert.deepEqual([Math.round((635/540-1)*100),Math.round((220/179-1)*100)],[18,23]);
 assert(only('1').limits.includes('短い動画だけ')&&only('2').text.includes('送受信したかは分かりません'));
 const careTheme=only('2');
 for(const phrase of ['有効ライセンス数を全国の対象事業所数で割った','2025年5月末は5.3%、2026年10月末は61.3%','居宅介護支援は69.8%、訪問介護は54.1%','それぞれの種類の対象事業所','実際に送受信したかは分かりません'])
  assert(careTheme.text.includes(phrase),phrase);
 assert.match(careTheme.value_hypothesis,/9事業所では15.62時間から9.11時間.*22事業所では6.11時間から5.72時間.*月平均は0[.]73時間増えました/);
 assert.equal((11.06-10.33).toFixed(2),'0.73');
 assert.match(careTheme.judgment_change,/送受信が必要だった取引先のうち.*実際にやり取りできた相手の割合/);
 for(const key of ['text','limits','value_hypothesis','judgment_change']){
  const evidence=d.claims.find(c=>c.claim_id==='theme-2-'+key);
  assert.equal(evidence.text,careTheme[key]);
  assert.deepEqual(evidence.source_urls,careTheme.source_urls);
  for(const suffix of ['001777064.pdf#page=19','001769518.pdf#page=32','001769518.pdf#page=33'])
   assert(evidence.source_urls.some(u=>u.endsWith(suffix)),suffix);
 }
 assert(only('3').limits.includes('二つの調査')&&only('4').text.includes('世帯数や新規契約数ではありません'));
 const insurance=only('3');
 assert.equal(insurance.title,insurance.label);
 assert(insurance.text.includes('コンビニなどで支払った場合も含みます'));
 assert(insurance.text.includes('1世帯当たり月平均')&&insurance.limits.includes('個々の契約の支払方法')&&insurance.text.includes('1,255.7円')&&insurance.text.includes('1,386.4円'));
 assert(insurance.value_hypothesis.includes('窓口からネットに切り替えた世帯の数'));
 assert.match(insurance.text,/支払った世帯だけの平均ではなく.*全国の二人以上の世帯全体/);
 assert.match(insurance.text,/10月だけでは前年の1,240円から1,361円/);
 assert.match(insurance.limits,/金額を割ってもネットで手続きした割合にはなりません/);
 assert.match(insurance.judgment_change,/新規契約と更新を分けます.*手続きが完了した契約を分母/);
 const insuranceMonths=[[1187, 1215, 1387, 1274, 1252, 1206, 1227, 1271, 1298, 1240], [1262, 1316, 1428, 1603, 1381, 1457, 1370, 1390, 1296, 1361]];
 const insuranceMeans=insuranceMonths.map(ms=>ms.reduce((a,b)=>a+b,0)/10);
 assert.deepEqual(insuranceMeans,[1255.7,1386.4]);
 assert.equal(((insuranceMeans[1]/insuranceMeans[0]-1)*100).toFixed(1),'10.4');
 assert.deepEqual(insuranceMonths.map(ms=>ms.at(-1)),[1240,1361]);
 assert(d.overview.text.includes('ネットで手続きした掛け捨て保険への支出は、2026年1〜10月に10.4%増えた'));
 assert(d.overview.text.includes('2026年の11月と12月はこの集計に入っていない'));
 assert(d.overview.text.includes('コンビニで支払った掛け捨て保険も含みます'));
 for(const field of ['text','value_hypothesis','limits','judgment_change']){
  const claim=d.claims.find(c=>c.claim_id==='theme-3-'+field);
  assert.equal(claim.text,insurance[field],field);
  assert(!/ネットで(?:払|支払)/u.test(claim.text),field);
  assert.equal(claim.verification.checked_this_pass,true);
  assert.deepEqual(claim.source_urls,insurance.source_urls);
  if(field==='text'){
   for(const year of ['2019','2025'])assert(claim.source_urls.includes('https://www.stat.go.jp/data/joukyou/'+year+'ar/gaikyou/pdf/gk01.pdf#page=2'));
   assert(claim.verification.unread.includes('公式の保険合計ではありません'));
   assert(claim.source_locators.exact_primary_page.includes('429・757・758・759・95X・952'));
   for(const id of ['000040270655','000040409801'])assert(claim.source_urls.some(x=>x.endsWith('statInfId='+id)));
  }
 }
 assert(only('5').limits.includes('人を1人ずつ数えた結果ではありません')&&only('5').limits.includes('その月に何人が番組を見たか、何回再生されたかは分かりません'));
 assert.equal(security.text,only('4').text);
 const use=d.editorial.cross_industry_entries.find(e=>e.id==='use-and-adoption');
 assert.equal(use.entry,use.text.split('\n\n')[1]);
 for(const fact of ['25.09%','5.3%','61.3%','42分','70%','6.51時間'])assert(use.body.includes(fact),fact);
 for(const fact of ['214,276.28','268,041.79','19.80%','15.62時間','9.11時間','図28','図29','対する有効ライセンス数の割合','家庭外での視聴','正確な差や増加率は求めません','個々のライセンスから集計し直したわけではありません'])assert(use.text.includes(fact),fact);
 assert.equal(new Set([...use.text.matchAll(/https:\/\/[^)\s]+/g)].map(m=>m[0])).size,7);
 assert.deepEqual(use.observations,['in-upi-rolling','jp-care-license','jp-care-time','uk-viewing','uk-households']);
 assert.equal(use.text,`# ${use.title}\n\n${use.entry}\n\n${use.body}\n\n## 根拠と確認範囲\n${use.text.split('\n## 根拠と確認範囲\n')[1]}`);
 for(const condition of ['全国で実際にデータを送受信した事業所の割合ではありません','見なかった人も平均に入れる','無料で試した世帯','印刷・郵送などの作業時間は、この差に含みません','導入しなかった事業所とは比べていない'])assert(use.body.includes(condition),condition);
 const felt=d.editorial.cross_industry_entries.find(e=>e.id==='felt-value');
 const observation=id=>d.editorial.observations.find(o=>o.id===id);
 assert.equal(felt.entry,felt.text.split('\n\n')[1]);
 for(const n of ['426','32.2%','103人','89.3%','144人','68.1%','63.2%','520人','51.7%','51.2%'])assert(felt.body.includes(n),n);
 assert(felt.text.includes('74ページと92ページ')&&felt.text.includes('公表日は未確認です'));
 assert.equal(felt.observations.length,4);
 for(const token of ['## 何を尋ね、誰の回答を数えたか','89.3%と32.2%を比べて','誤回答が起きた割合ではなく','51.7%は実際に買った割合ではありません','同じ価格帯の商品'])
  assert(felt.body.includes(token),token);
 for(const id of felt.observations)assert.equal(observation(id).verification_as_of,'2026-12-13');
 assert.equal(observation('jp-law-concerns').label,'日本：生成AIの正確性と情報漏えいへの懸念');
 assert.equal(observation('jp-reuse-intent').label,'日本：品質保証がある場合に中古品を買う意向');

 assert(observation('jp-law-concerns').population.includes('問18には144人'));
 assert.equal(observation('jp-law-concerns').source_publication_date,'未確認');
 assert.equal(observation('jp-reuse-intent').source_publication_date,'2026-07-14');
 assert(observation('jp-reuse-intent').population.includes('520人')&&observation('jp-reuse-intent').unconfirmed.includes('実際に買った割合'));
 const reuseArticle=d.markets.find(m=>m.id==='jp-reuse-quality-trust.md');
 const reuseObservation=d.claims.find(c=>c.claim_id==='jp-reuse-quality-trust-observation');
 assert(reuseObservation.source_urls.includes('https://about.mercari.com/press/news/articles/20260910_newsletter/'),'retail result requires the later first-party release');
 assert.equal(reuseArticle.text.split('\n\n')[1],reuseArticle.summary);
 assert(reuseObservation.text.includes('7月14日〜8月30日')&&reuseObservation.text.includes('84.5%'));
 assert.match(reuseObservation.population_denominator,/520人.*専用サイト.*購入者数は公表していません/);
 assert.match(reuseObservation.source_locators.early_buyers,/4節.*購入経験.*図の脚注/);
 const channelTrend=reuseObservation.text.split('\n\n').at(-1);
 assert.match(reuseArticle.text,/個人間のネット取引は2024年に1\.4%増、2025年に7\.2%増.*店舗では8\.2%増から6\.8%増へ、ネットでは4\.4%増から3\.1%増へ/);
 assert.match(reuseArticle.text,/前年の同じ販路と比べた金額.*使う人が増えたのか、1人が買う回数や1件当たりの金額が変わったのかは、この比較からは分かりません/);
 assert.match(reuseArticle.text,/環境省の2024年と同紙の2025年を比べて、増減率を出すことはできません/);
 assert.match(reuseArticle.text,/中古品を買っていた方の520人.*整備・清掃や真贋鑑定.*51\.7%.*51\.2%.*12\.5%.*11\.7%/);
 assert.match(reuseArticle.text,/各条件で商品を見た人を分母に/);
 assert.match(channelTrend,/個人間のネット取引は2024年の1\.4%増から2025年の7\.2%増へ.*店舗販売は8\.2%増から6\.8%増へ、ネット販売は4\.4%増から3\.1%増/);
 assert.match(channelTrend,/前年の同じ販路の取引金額.*使う人が増えたのか、1件あたりの金額が上がったのかは分かりません/);
 for(const u of ['https://rej.media/news/detail_11719.php','https://rej.media/news/detail_13290.php'])assert(reuseObservation.source_urls.includes(u)&&reuseArticle.text.includes(u));
 assert(reuseObservation.source_urls.some(u=>u.endsWith('/08fffdcb-a813ec3f77b8.png')));
 assert.match(reuseObservation.source_locators.early_buyers_image,/構成比.*67\.6.*16\.9.*7月14日〜8月30日.*実数は記載なし/);
 for(const phrase of ['67.6%','16.9%','約3万台','売れた台数ではありません','中古品を初めて買った人の割合とは読めません','開始時には一部商品に割引'])assert(reuseArticle.text.includes(phrase),phrase);
 const coffee=d.editorial.observations.find(x=>x.id==='jp-coffee');
 assert.deepEqual(coffee.values,{expenditure_previous:9082,expenditure_current:11259,expenditure_change_pct:23.97,quantity_previous:2462,quantity_current:2556,quantity_change_pct:3.82,unit_value_previous:368.8871,unit_value_current:440.493,unit_value_change_pct:19.41});
 assert.match(coffee.unconfirmed,/食品の調査方法に従った推計値/);
 const coffeeIds=['000040221821','000040226501','000040364569','000040378872','000040523970','000040539058'];
 const octBefore=100*837/188, octAfter=100*905/214;
 assert.deepEqual([Math.round(octBefore),Math.round(octAfter)],[445,423]);
 assert.equal(((octAfter/octBefore-1)*100).toFixed(1),'-5.0');
 assert(octAfter<octBefore&&coffee.values.unit_value_current>coffee.values.unit_value_previous);
 const coffeeUnit=d.claims.find(c=>c.claim_id==='overview-coffee-unit-value');
 assert.match(coffeeUnit.text,/約445円から約423円へ5.0%下がりました/);
 for(const token of ['約445円から約423円へ5.0%下がります','調査世帯の6分の1','別々に実測した調査ではありません'])
  assert(d.overview.text.includes(token),token);
 for(const id of coffeeIds){
  assert(coffee.source_urls.some(x=>x.endsWith(id)));
  assert(d.overview.text.includes(id));
 }
 for(const line of ['11,259円','2,556g','905円','214g','19.4%','全調査世帯が記録した重量を合計した値ではありません'])
  assert(d.overview.text.includes(line),line);
 assert.deepEqual([8696-498-621+668+837,11088-668-837+771+905,2494-180-202+162+188,2501-162-188+191+214],[9082,11259,2462,2556]);
 const money=d.editorial.cross_industry_entries.find(e=>e.id==='money-and-quantity');
 assert.equal(money.entry,money.text.split('\n\n')[1]);
 assert(money.body.includes('https://mixidota2.github.io/gtm-factory-viewer/data/water-quantity/2026-11-09/monthly.csv'),'monthly CSV must remain accessible before expanding the full text');
 assert.deepEqual(money.observations,['jp-coffee','us-household','es-nights','es-adr','jp-water-sales-coastwise-quantity']);
 assert.equal(money.text,`# ${money.title}\n\n${money.entry}\n\n${money.body}\n\n## 根拠と確認範囲\n${money.text.split('\n## 根拠と確認範囲\n')[1]}`);
 for(const phrase of ['100g当たりの支出は5.0%下がっています','1kWh当たりの収入が6.56%上がりました','使われた客室は1室','売上をこの貨物量で割っても、国内貨物の運賃は分かりません'])assert(money.body.includes(phrase),phrase);
 for(const fact of ['24.0%','3.8%','6.62%','0.06%','1.38%','7.32%','7.92%','0.54%','0.03%減','延べ宿泊数と客室単価を掛けても、客室の売上は求められません'])assert(money.body.includes(fact),fact);
 for(const fact of ['100g当たり369円から440円へ19.4%','6.56%','166.90ユーロ','6.34%','品質を固定した価格指数でもありません'])assert(money.text.includes(fact),fact);
 const moneyLinks=new Set([...money.text.matchAll(/https:\/\/[^)\s]+/g)].map(m=>m[0]));
 assert.equal(moneyLinks.size,13); // New coffee sources here link to the full source set in #overview.
 for(const link of ['https://www.e-stat.go.jp/stat-search/file-download?fileKind=0&statInfId=000040539058','https://www.stat.go.jp/data/kakei/kaisetsu.htm','https://www.eia.gov/electricity/monthly/archive/september2026.zip'])
  assert(moneyLinks.has(link),link);
 assert(money.text.includes('[10月までの比較と出典](#overview)'));
 assert(!money.text.includes('11,088円') && !money.text.includes('2,501g'));
 for(const [id,v,scope] of [
  ['jp-coffee',23.97,'品質や銘柄を固定した価格指数ではありません'],
  ['us-household',6.56,'自家発電や自家消費を含む全需要'],
  ['es-nights',1.38,'重複を除いた宿泊者の人数'],
  ['es-adr',7.32,'客室の売上は求められません'],
  ['jp-construction-burden',32.2,'転記にかかった時間'],
  ['jp-food-effects',89.3,'回答者の自己申告'],
  ['uk-viewing',42,'図29の2024年40分・2025年42分と、本文と図12の前年比3分増はいずれも増加'],
  ['uk-households',70,'有料契約だけの割合'],
  ['in-upi-rolling',25.09,'使い続けた人の割合'],
  ['jp-care-license',61.3,'毎月送受信する事業所数'],
  ['jp-care-time',6.51,'導入しなかった事業所とは比べていません'],
  ['es-annual',366146835,'2025年に調査対象を分ける区分が変わりました'],
  ['uk-revenue',5.17,'広告収入は含みません'],
  ['us-commercial',3.11,'自家発電・自家消費は含まず'],
  ['us-industrial',0.34,'天候による影響は調整していません'],
  ['us-all',1.25,'改定によって小幅な増減の向きが変わる'],
  ['in-upi-month',22.59,'資料の公表日と改定履歴は分かっていません'],
  ['in-p2m',63.27,'最終消費額・付加価値・純売上は求められません'],
  ['jp-water-sales-coastwise-quantity',7.92,'外航や旅客なども含む水運業全体の数量は未確認']
 ]){
  const o=observation(id);
  assert(Object.values(o.values).includes(v),id+' number');
  assert(o.unconfirmed.includes(scope),id+' scope');
  assert(o.source_urls.length>0&&o.verification_as_of,id+' source');
 }







 const merihari=d.markets.find(x=>x.id==='jp-merihari-consumption.md');
 const householdSpend=d.claims.find(x=>x.claim_id==='jp-merihari-consumption-observation');
 assert(householdSpend.source_urls.some(u=>u.includes('000040539063')),'October household data require the fixed monthly e-Stat PDF');
 assert(householdSpend.source_urls.some(u=>u.includes('000040523986')),'September household data require the fixed monthly e-Stat PDF');
 assert.equal(merihari.text.split('\n\n')[1],merihari.summary);
 assert(merihari.text.includes('| 8月 | 310,975円／−3.1% | 6,204円／+11.6% | 21,235円／+0.4% |'));
 assert.match(merihari.text,/一般外食が21,063円、学校給食が172円.*一般外食は0\.9%減、学校給食は56\.6%増/);
 assert.deepEqual(householdSpend.source_locators.find(r=>r.url.includes('000040512978')).pdf_pages,[1,7,8]);
 assert(householdSpend.text.includes('8月に給食を除いた一般外食は0.9%減でした'));
 assert(merihari.text.includes('| 9月 | 289,536円／−6.8% | 3,452円／+17.1% | 16,722円／+2.3% |'));
 assert(merihari.text.includes('| 10月 | 310,784円／−1.4% | 3,566円／+16.6% | 17,053円／+4.7% |'));
 for(const phrase of ['勤労者世帯だけでは3.9%減りました','8月は給食を除く一般外食が0.9%減りました','9月のように調査月が重なっても','共通の利用量を求めることはできません'])assert(merihari.text.includes(phrase),phrase);
 assert.deepEqual(householdSpend.source_locators.find(r=>r.url.includes('000040523986')).pdf_pages,[1,7,8]);
 assert.match(merihari.text,/実際に払った金額のまま比べると前年同月より1\.3%増えました。総務省が消費者物価指数で調整した実質では1\.4%減/);
 assert.match(merihari.text,/第2次速報.*人泊は、同じ人が2泊すれば2人泊/);
 assert.match(merihari.text,/9月の延べ宿泊者数は5,236万人泊で、前年同月より3\.5%減りました/);
 assert.match(merihari.text,/二つを割って、1泊当たりの料金がいくら上がったかは求められません/);
 assert.match(merihari.text,/調べる宿泊施設を選ぶ際の区分を従業者数から客室数に変えました。3\.5%減という比較には、その変更の影響も含まれる可能性/);
 for(const u of ['https://www.stat.go.jp/data/kakei/kaisetsu.htm','https://www.mlit.go.jp/kankocho/news02_00107.html','https://www.mlit.go.jp/kankocho/content/002048261.pdf#page=8'])assert(merihari.text.includes(u),u);
 for(const [kind,val] of [['lodging','640,093'],['restaurants','1,626,706']]){
  const c=d.claims.find(x=>x.claim_id==='jp-merihari-consumption-seller-2026-08-'+kind);
  assert(c.text.includes(val)&&c.source_urls.some(u=>u.endsWith('m202609.pdf')));
 }
 const mediaArticle=d.markets.find(x=>x.id==='jp-phone-daily-stack.md');
 const mediaClaim=d.claims.find(x=>x.claim_id==='jp-phone-daily-stack-observation');
 assert(mediaClaim.text.includes('32.31%から31.86%へ下がり'),'mobile-only reach moved in the opposite direction from all-device video');
 assert.equal(mediaArticle.text.split('\n\n')[1],mediaArticle.summary);
 const [headline, lead]=mediaArticle.text.split('\n\n');
 assert.equal(headline,'# '+mediaArticle.title);
 assert.equal(lead,mediaArticle.summary);
 assert.match(lead,/2024年度.*3,600日分.*1,163日分（32\.31%）.*2025年度.*1,147日分（31\.86%）.*35\.96分から38\.32分.*別の質問.*どちらの集計からもアプリごとの視聴時間は分かりません/);
 const diary=mediaArticle.text.match(/(\d+\.\d+)分 × ([\d,]+) ÷ ([\d,]+) ≈ (\d+\.\d+)分/);
 assert(diary,'published aggregate example is present');
 const [duration,active,all,mean]=diary.slice(1).map(v=>Number(v.replaceAll(',','')));
 assert.deepEqual([duration,active,all,mean],[120.26,1147,3600,38.32]);
 assert.equal((duration*active/all).toFixed(2),mean.toFixed(2));
 assert.equal((100*1163/all).toFixed(2),'32.31');
 assert.equal((100*active/all).toFixed(2),'31.86');
 assert.match(mediaClaim.text,/別の日記式集計.*2024年度から2025年度.*同じ2024年度と2025年度の日記で.*32\.31%から31\.86%/);
 assert.match(mediaClaim.population_denominator,/13〜79歳1,800人を対象にした2025年度調査/);
 assert.match(mediaClaim.source_locators.mobile_video,/22行目.*E・H・I列/);
 for(const phrase of ['32.31% → 31.86%','31.67% → 30.11%','35.96分 → 38.32分','47.36分 → 49.43分','111.30分 → 120.26分','149.57分 → 164.16分','平日は3,600日分、休日は1,800日分','ダウンロード済み動画を見た時間は含みません','2020年度の分母は1,782人、2025年度は1,800人','集計上の関係','標本誤差'])assert(mediaArticle.text.includes(phrase),phrase);
 assert.match(mediaClaim.population_denominator,/1,800人.*3,600日分.*1,800日分/);
 const diaryParts=[[3600,1163,1147,111.30,120.26], [1800,570,542,149.57,164.16]].map(([n,a,b,x,y])=>{
  const share=(b-a)*x/n, watched=b*(y-x)/n;
  return [share, watched, share+watched].map(v=>v.toFixed(2));
 });
 assert.deepEqual(diaryParts,[['-0.49','2.85','2.36'],['-2.33','4.39','2.07']]);
 const effectsTable=[
  ['見た日の割合だけを置き換えたとき','−0.49分','−2.33分'],
  ['さらに見た日の平均時間を置き換えたとき','＋2.85分','＋4.39分'],
  ['両方を置き換えた差（丸め前に計算）','＋2.36分','＋2.07分'],
 ];
 for(const row of effectsTable)assert(mediaArticle.text.includes('| '+row.join(' | ')+' |'));
 assert(mediaArticle.text.includes('順番を逆にすると各段階の値は変わります'));
 const diaryScope=d.claims.find(x=>x.claim_id==='jp-phone-daily-stack-interpretation');
 assert(diaryScope.text.includes('誰かの視聴時間が延びたことや原因を示すものではありません'));
 assert.match(diaryScope.source_locators.recalculation,/22行目.*G列.*I列/);
 const sellerCases=[
  ['jp-merihari-consumption-seller-2026-08-lodging','718,854','2025年8月より2.3%','客数や利用量が増えたか'],
  ['jp-merihari-consumption-seller-2026-08-restaurants','1,833,150','2025年8月より3.7%','客数や利用量が増えたか'],
  ['jp-aircon-rebound-divergence-household','19,121円','0.003台から0.006台','0.009台から0.006台','買わなかった世帯も含めて'],
  ['jp-aircon-rebound-divergence-shipments','75.1万台','711億円','家計が購入した台数は、この集計では分かりません'],
  ['jp-aircon-rebound-divergence-retail','35.3%減り','11月は9.5%増えました','9〜11月の合計は前年同期より13.6%','全国の販売台数ではありません']
 ];
 for(const [id,...phrases] of sellerCases){
  const c=d.claims.find(x=>x.claim_id===id);assert(c,id);
  for(const phrase of phrases)assert(c.text.includes(phrase),id+' keeps '+phrase);
  assert(c.source_urls.length&&c.verification.read_scope&&c.verification.unread,id+' source');
 }
 require('./test_aircon_retail.cjs')(d);
 require('./test_source_documentation.cjs')();
 checkVintageElectricity(d);
 console.log('PASS combined fixed-content contract, construction displays, security sources');return html;
};

// Run the same text assertions on the snapshot before starting Chrome.
function checkElectronicPrescriptionArticle(text) {
  for (const phrase of ['800,760件','17,172,681件','393,451件','11,121,529件','757,769件','16,373,016件','対応した施設数が10月の56,160から11月に20減りました','60,972から125減った','692,818件','15,294,344件','653,972件','14,102,630件','登録する施設と段階が違う','同じ施設を1年間追った結果ではありません','64,951,369件で、上の表の757,769件ではありません','70,578,209枚','66,810,594件','73,076,590枚から75,387,782枚','登録率は91.4%から88.6%','診療所や薬局がシステムに支払った費用も測っていません','全処方箋の件数にはなりません','8,954施設（41.6%）','4,611施設（8.5%）','24,049薬局','13,384薬局','約0.3〜0.4日']) {
    assert.ok(text.includes(phrase), phrase);
  }
  for (const phrase of [
    '33.2%は対応した施設の割合で、処方箋のうち電子で発行された割合ではありません',
    '薬局の請求明細に記載された受付回数',
    '薬局が受け付けて調剤した処方箋の推計値70,578,209枚',
    '6か月前の処方箋枚数の前年同月比を使って分母を推計します',
    '14日分、14日分、21日分の薬が書かれていれば、合計を49日と数えます',
    '患者が49日間薬を飲み続けたという意味ではありません'
  ]) assert.ok(text.includes(phrase), phrase);
}

module.exports.checkElectronicPrescriptionArticle = checkElectronicPrescriptionArticle;

function checkVintageElectricity(data) {
 const {cards,observations,cross_industry_entries}=data.editorial;
 const archive='https://www.eia.gov/electricity/monthly/archive/september2026.zip';
 const power=cards.find(c=>c.id==='us-electricity');
 const names=['us-household','us-commercial','us-industrial','us-all'];
 assert.deepEqual(power.observations,names);
 assert.equal(power.body.split(archive).length,2);
 for(const phrase of ['2026年11月24日公表分','2.27%増','4.09%','2.45%','純増の約61%','2025年以前の値は確報、2026年の値は暫定値','8〜9月の販売だけで生じたとは言えません'])assert.ok(power.body.includes(phrase),phrase);
 for(const url of ['https://www.eia.gov/electricity/monthly/epm_table_grapher.php?t=epmt_5_1','https://www.eia.gov/electricity/monthly/epm_table_grapher.php?t=epmt_5_2'])assert.ok(power.text.includes(url),url);
 assert.equal(power.text.split(archive).length,3); // Body and consolidated original-source section.
 assert.equal(power.text,`# ${power.title}\n\n${power.entry}\n\n${power.body}\n\n## 根拠と確認範囲\n${power.text.split('\n## 根拠と確認範囲\n')[1]}`);
 for(const phrase of ['503.38億kWh','459.32億kWh','純増の約91%','全販売量の91%を占めるという意味ではなく','全部門（運輸を含む）','1月からの暦年累計ではありません']) assert.ok(power.body.includes(phrase),phrase);
 for(const phrase of ['1,511.617 → 1,512.462','1,477.431 → 1,523.363','1,042.720 → 1,046.292','4,039.004 → 4,089.342','B54:F55','28〜35日']) assert.ok(power.text.includes(phrase),phrase);
 assert.ok(power.body.includes('2026年9月24日に公表した2026年7月までの月報'));
 assert.ok(power.body.includes('確報に置き換えていません'));
 assert.ok(power.body.includes('AIやデータセンターが使った電気が増えたとは判断できません'));
 for(const [i, id] of names.entries()){
  const record=observations.find(o=>o.id===id);
  assert.deepEqual(record.source_urls,[archive],id);
  assert.equal(record.source_publication_date,'2026-09-24',id);
  assert.equal(record.verification_as_of,'2026-10-16',id);
  for(const anchor of ['Table_5_01.xlsx','Table_5_02.xlsx','B54:F55'])assert.ok(record.source_locator.includes(anchor),id+': '+anchor);
  const expected=[
   [1511.617,1512.462,255.238,272.140,0.06,6.62,6.56],
   [1477.431,1523.363,193.253,210.918,3.11,9.14,5.85],
   [1042.720,1046.292,87.564,93.267,0.34,6.51,6.15],
   [4039.004,4089.342,537.016,577.419,1.25,7.52,6.20],
  ][i];
  const keys=['volume_previous','volume_current','revenue_previous','revenue_current','volume_change_pct','revenue_change_pct','calculated_unit_price_change_pct'];
  assert.deepEqual(keys.map(k=>record.values[k]),expected,id);
 }
 const comparison=cross_industry_entries.find(e=>e.id==='money-and-quantity');
 assert.ok(comparison.text.includes(archive) && comparison.text.includes('B54:F55'));
 assert.ok(!JSON.stringify(data.editorial).match(/monthly\/xls\/table_5_0[12]\.xlsx/));
}
