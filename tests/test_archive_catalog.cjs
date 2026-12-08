const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const root=path.join(__dirname,'..','data','demand-archive','2026-11-07');
const catalog=JSON.parse(fs.readFileSync(path.join(root,'catalog.json'),'utf8'));
const seen=new Set();
assert.equal(catalog.files.length,catalog.file_count_excluding_catalog);
for(const entry of catalog.files){
 assert.equal(typeof entry.path,'string');
 assert(!path.isAbsolute(entry.path)&&!entry.path.split('/').includes('..'),'catalog path escapes archive');
 assert(!seen.has(entry.path),'duplicate catalog path');seen.add(entry.path);
 const bytes=fs.readFileSync(path.join(root,entry.path));
 assert.equal(bytes.length,entry.bytes,entry.path+' byte count');
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),entry.sha256,entry.path+' hash');
 if(entry.editorial_previous_sha256!==undefined){
  assert.match(entry.editorial_previous_sha256,/^[0-9a-f]{64}$/);
  assert.equal(entry.editorial_revision_date,'2026-11-18');
 }
}
const coffee=catalog.files.find(e=>e.path==='artifacts/series/2026-10-16/coffee-05/report.md');
assert.deepEqual(coffee.editorial_later_revisions,[{
 date:'2026-11-23',previous_bytes:2824,previous_sha256:'44e59586b0623fc668a3b448036ff02230253247b98a992b573b17b4b4cdfea2'
},{"date": "2026-12-06", "previous_bytes": 3766, "previous_sha256": "c5477e1b670bd523e63045c7058cde1836e746b247aeec04315fd06a58c5024d"},{date:'2026-12-06',previous_bytes:3645,previous_sha256:'c63b729aca7110f2dae893effeb7e895783fa718779cadf33c27995f41c38ff9'}]);
assert.equal(coffee.editorial_previous_sha256,'a3c5f2cb13e79ff4865403fb074f39e00b35d6e380067a56933b806d5af886d4');
const sellers=catalog.files.find(e=>e.path==="artifacts/series/2026-10-16/sellers/report_ja.md");
assert.equal(sellers.editorial_previous_sha256,'27316cb5a4cfb67f3bf80acf768a52016b3b687b908dec28bdd46ff97d69ea1c');
assert.deepEqual(sellers.editorial_later_revisions,[{"date": "2026-12-06", "previous_bytes": 15384, "previous_sha256": "ea72b85dd8b1c81127e0140b7e2f94b7542cc6414b16b9aace1f9b1d8150e222"}]);
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+sellers.path+')'));
const sellersDir=path.join(root,path.dirname(sellers.path));
const sellersText=fs.readFileSync(path.join(root,sellers.path),'utf8');
for(const v of ['38兆3,553億円','34業種','32.6件','30.6件','5.47%増','4.7%減','2,687.6万トン','45,251台','238点','68点','このアーカイブに収録していません']) assert.ok(sellersText.includes(v),v);
for(const link of sellersText.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.statSync(path.resolve(sellersDir,link[1])).isFile());
const sellersCsv=fs.readFileSync(path.join(sellersDir,'mic_ranked.csv'));
assert.equal(crypto.createHash('sha256').update(sellersCsv).digest('hex'),'9395c43ccbcbed16b319f632a9ec869d6324ebca552c58ae8cb517083d673ae1');
assert.equal(sellersCsv.toString('utf8').trimEnd().split('\n').length,35);
assert.equal(JSON.parse(fs.readFileSync(path.join(sellersDir,'sources.json'),'utf8')).length,23);
const archivedMethods=[
  [
    "historical/research-method.md",
    "3d07ca178a7362090ea521529fe1671b29abb98601e43e24b357027db8d54e09",
    {
      "date": "2026-11-23",
      "previous_bytes": 1107,
      "previous_sha256": "f51d0b7fa7e6c32ff761707bbfaf5f16d99f035e00dd2b0ecf845527b7d01bb3"
    }
  ],
  [
    "historical/interpretation-limitations.md",
    "d716ac646736f355535993f5808f47390d2a39039ca309d76c019b8b000fa44a",
    {
      "date": "2026-11-23",
      "previous_bytes": 2160,
      "previous_sha256": "0c7cfba66fff7878e5cda490143b00964e7e1afdc4e6066ed2a19c3bcc3eb286"
    }
  ]
];
for(const [file,originalHash,earlier] of archivedMethods){
 const entry=catalog.files.find(e=>e.path===file);
 assert.equal(entry.editorial_previous_sha256,originalHash);
 if(file==='historical/interpretation-limitations.md'){
  const text=fs.readFileSync(path.join(root,file),'utf8');
  assert.ok(text.includes('コンビニなどで支払った保険料も含み'));
  assert.ok(text.includes('2025年8月から2026年7月までの12か月'));
  assert.ok(text.includes('159,846円、その前の12か月が161,689円'));
  assert.ok(text.includes('家計調査が公表した保険全体の金額ではありません'));
  assert.deepEqual(entry.editorial_later_revisions,[earlier,{"date": "2026-12-06", "previous_bytes": 2559, "previous_sha256": "412d2a1399c6e30f6c05bbc0b634a7431b0eb50499d5b8b0bb6914d6ffc83e7e"}]);
 }else {
  assert.deepEqual(entry.editorial_later_revisions,[earlier,{
   date:'2026-12-08',previous_bytes:1281,previous_sha256:'151d282b7cc8676c74aa97114a5b7ac80765be625d46a14d13c1ceb31b13898a'
  }]);
  const method=fs.readFileSync(path.join(root,file),'utf8');
  for(const link of method.matchAll(/\]\((?!https?:)([^)]+)\)/g)){
   assert.ok(fs.statSync(path.resolve(root,path.dirname(file),link[1])).isFile(),link[1]);
  }
  const sections=method.split(/^## /m);
  assert.match(sections[0],/現在の需要を判定するページではありません/);
  assert.match(sections[2],/月ごとの購入台数を足すと.*0\.048台から0\.055台.*0\.010台から0\.009台/);
  assert.match(sections[2],/12か月なら−0\.005〜\+0\.019台、6〜8月なら−0\.004〜\+0\.002台/);
  assert.match(sections[2],/0を含むので.*断定できません/);
  assert.match(sections[2],/標本誤差が入っていません/);
  assert.match(sections[3],/月平均.*新規求人数は13\.2%増、就職件数は10\.3%増/);
  assert.match(sections[3],/比べた2職業・5指標・12か月.*2019年まで一つの系列としてつないだりはできません/);
  const overlapEvidence=JSON.parse(fs.readFileSync(path.join(root,'artifacts/series/2026-11-01/jobs-overlap.json'),'utf8'));
  const firstPairs=overlapEvidence.prior_version_evidence.comparison.comparison_pairs;
  const later=overlapEvidence.monthly_update.comparison;
  assert.ok(sections[3].includes('月平均'+firstPairs+'組'));
  assert.ok(sections[3].includes(later.equal_pairs+'組'));
  assert.equal(later.classification_bridge_proven,false);
 }
}
const archivedPurchaseComparisons=[
  [
    "README.md",
    "dfd8e449d7d037c25341ec7772d6ae1ca2d0ef08c0901cb2dc01af33f9add0b4",
    {
      "date": "2026-11-23",
      "previous_bytes": 5208,
      "previous_sha256": "396e772bcdac358f029b2ef0c8d2f6153cfc656f4e07bb9e6e282ee837f5af61"
    }
  ],
  [
    "markets/lighting.md",
    "87af3dfa77498069ae52612926694ac1e84dbc25ea06a4fb925a09493046c671",
    {
      "date": "2026-11-23",
      "previous_bytes": 2403,
      "previous_sha256": "8944d4fc121fd4649fa4ab3543a1537b6eb30ef9e31ae31db413c66b7238df9f"
    }
  ],
  [
    "markets/foreign-package-travel.md",
    "b5cf3b62907c7eeb4c1f436bfbc9b24bb0e0dc9fb9e6d50fbce63c6d014d023f",
    {
      "date": "2026-11-23",
      "previous_bytes": 2929,
      "previous_sha256": "46a512d2bb99c4f111a19d3d4240076a41cafd417a6a392a0d656bc712630c9b"
    }
  ]
];
for(const [file,originalHash,earlier] of archivedPurchaseComparisons){
 const entry=catalog.files.find(e=>e.path===file);
 assert.equal(entry.editorial_previous_sha256,originalHash);
 const later=entry.path==='README.md' ? [{"date": "2026-12-03", "previous_bytes": 6323, "previous_sha256": "5f2288d75f360b3be4ad88dd5f4db64e26a830146b7372b8eafe3c7342c525af"},{"date": "2026-12-03", "previous_bytes": 6617, "previous_sha256": "b71c3ec073daebc3c6ea75e75d21f13c7b226b58f48b5c15a28d4cd7f31b035d"},{"date": "2026-12-03", "previous_bytes": 6899, "previous_sha256": "8f2d38c7cae300401330e039265cfbf295aacc64751a69e99acc18fd81fb933e"},{"date": "2026-12-03", "previous_bytes": 7122, "previous_sha256": "989342eb99208332676f2c16fff6899d9e71da9b0f830105037d43997aeecaf0"},{"date": "2026-12-03", "previous_bytes": 7409, "previous_sha256": "e79216e94705ab33377643fbc79d6cf684d5a7d75fd97787da43f0e24cd5bc5a"},{"date": "2026-12-03", "previous_bytes": 7639, "previous_sha256": "7cf7ae563c5859ee3daa6f0d865c546985574f6d97c647f2ba49b2aabb13f9fb"},{"date": "2026-12-03", "previous_bytes": 7894, "previous_sha256": "c996b9bdf700a317f62b09d7c8e9881cd77ff901173a8abd66950b5689809296"},{"date": "2026-12-03", "previous_bytes": 8203, "previous_sha256": "11ae2d54319c0cb65a88837b94a68f48a58c4af17c09916e7291aa37d2592083"},{"date": "2026-12-03", "previous_bytes": 8470, "previous_sha256": "f25d9ed9bbda7be356bd95ecb0b2a77cc9707c9f3cc4ab8f326c85982dd1ff7d"},{"date": "2026-12-03", "previous_bytes": 8712, "previous_sha256": "f6288f6aae8f70b8403b4f7de38a353e6246b088a72cf375871cbb55fab847eb"},{"date": "2026-12-03", "previous_bytes": 8940, "previous_sha256": "2d6c1b8ddeb73a048dc569d3bdd2ec86a09b2c3f945cbac2c7668dbae6ad9de8"},{"date": "2026-12-03", "previous_bytes": 9126, "previous_sha256": "7b7bd0f56a3bda890e00cacf159b3710a12f1297bc0f699bb85b8f310f802894"},{"date": "2026-12-04", "previous_bytes": 9413, "previous_sha256": "9e415d85ef6f4c52402bcd24b8d55e98abb0e8937f82955cebe3b47323ef1fbe"},{"date": "2026-12-04", "previous_bytes": 9695, "previous_sha256": "55538c5818332f1b4dd5d549cef9eb11b240590eb268c914092a3a3dd405ac91"},{"date": "2026-12-04", "previous_bytes": 9920, "previous_sha256": "a06b9411e6e29758b3b461937a0741ace448054c48ec191398c17fe8cd7c7e00"},{"date": "2026-12-04", "previous_bytes": 10141, "previous_sha256": "0cb931c46f4cd2da78c36c3b68818945fc1f6f34acffa8d704e1625cd8b02eda"},{"date": "2026-12-04", "previous_bytes": 10608, "previous_sha256": "083e3ec58730f3d1c60af9bc15ff6e11056563ef0c2ccbe7e55c2f5bdcb3ab33"},{"date": "2026-12-04", "previous_bytes": 10859, "previous_sha256": "1ad876081390ae677e516a8674e912e841be587264995ada826d48223c90aca6"}] : [];
 if(file==="README.md") later.push({"date": "2026-12-04", "previous_bytes": 12042, "previous_sha256": "91ca0137c55fcbb4ab990ec2c1b720698fbc9b02ba4323f5dcdb8e921b6d47aa"});
 if(file==="README.md") later.push({"date": "2026-12-04", "previous_bytes": 11860, "previous_sha256": "89ebfaed163211b64570acd28284874b8456f59212273fd148e5b190f3985ed4"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 12105, "previous_sha256": "f05f0a70008371b89471943ba8ca467a6224469a0a4fcfbb4050e81fc0b0f59b"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 12327, "previous_sha256": "6f4c41a9a2aa1da48074f1d90bd03237278a2be7d0c206bc27567e5967b3cde5"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 12546, "previous_sha256": "72fed1012980646741e5615ad0c95a54dc7b52ca91f1c696ad91c4a514b4afeb"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 12812, "previous_sha256": "f59d2034d34b9b686bea75f8eab530139c6da519032ca1f1871dc1f9963d92ce"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 13064, "previous_sha256": "1c7c638990e530e1ac6e88640ed998e84b25e9942fc06a17e1b8bdd0eab0acba"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 13283, "previous_sha256": "34ee824776135d9f4f6042177568afe8ef8baa29bb1b5d6bbe6356f7cfde75f6"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 13493, "previous_sha256": "2a9f7aedecfe3c2ca002a40b95346143051853b21840b784e556e4436166b0e9"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 13718, "previous_sha256": "b588499556c64893af9d28c82f64f72e2efe26749d2b399012d2a30e3e4e41d9"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 13982, "previous_sha256": "cd58f49d49ebdfa92372515e726db5c31b0da12f992035d900bf12a3802a5afc"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 14298, "previous_sha256": "7a01e55774d1beab891c356d892927fdad2e8d3df1b10999335fcaa21ca3a9f0"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 14584, "previous_sha256": "d06f824b5f95d48845c97f1c5ab8ff516643c50da369434d769b7add44c8954a"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 14848, "previous_sha256": "fb83e88cfadaaff8b4a40fb0698ce93b6ffbe9409d7dfb25fa63b6901bbcae9f"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 15015, "previous_sha256": "d4ba1c03e22161f9444bd5b45894f8e3298a5f22855858db6680fc4d311b8b72"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 15274, "previous_sha256": "3417ade1c553f302f004aab04d9f21169da0542c6e8418d9277a8b91a1ca049f"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 15367, "previous_sha256": "052167e2a67c3acd35381ff883595d70dbcf9572e3a61968544552420948a183"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 15607, "previous_sha256": "7a809cded0809381b782cf66c5442971f30657ab335e5551ec92ac7b01e0762a"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 15803, "previous_sha256": "10ee66b8e090530fa3bbc4add1c76c644422eff643dc5cebc302d36f9ed7cc62"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 16003, "previous_sha256": "1b82f24ca94fa7a421c973c588930a587c72ec80c782a10402ede73d4681cbfa"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 16175, "previous_sha256": "aea994bcce57026cfec47d55b1c985f35a4bbf226c002afe62017d4ba9446e94"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 16407, "previous_sha256": "dc06072c9a19cc07263576ff38c8a7cac5bde8e8558ba3f816248ca81239e84b"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 16561, "previous_sha256": "798ccdebf11d88de76efb43d305f564c04f8432a21d717912dbf1075c57425bd"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 16785, "previous_sha256": "1d979abb07f3aed31e6c40731305fc2ef057bdb20ca9e26a43136fd988032254"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 16990, "previous_sha256": "42a325fe2fb72190f4ec52f219cf7fff2a750f3de24ca1713020d7acf0dedc75"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 17252, "previous_sha256": "3e40005f13fd0f4e094a261093f6b15f97731ca624c883c26b6183522bd37d79"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 17256, "previous_sha256": "b7fed84af9f6a4883358ee8cca8b54ef92e4ab95160b38c4601632ef388c9f2f"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 17334, "previous_sha256": "3149f9f9dafe59498f67054f23828fff53b438938a69f3b2b331bd211c0900c0"});
 if(file==="README.md") later.push({"date":"2026-12-08","previous_bytes":17385,"previous_sha256":"29bab64ee4a4e7329bafcb82733ac6dbf98fcd1757b79fc6de6a194ee0d2ff94"});
 if(file==="markets/foreign-package-travel.md") later.push({"date":"2026-12-06","previous_bytes":3211,"previous_sha256":"029682f64644e6241c6969eb2fb818af82b56e3c1be08629741cb3200c8cf358"});
 if(file==="markets/foreign-package-travel.md") later.push({"date":"2026-12-08","previous_bytes":3442,"previous_sha256":"da8a9960bed877468813fdf4fd1831b384cc926822cd8d7031018b6ccf807dc2"});
 if(file==="markets/lighting.md") later.push({date:"2026-12-07",previous_bytes:2682,previous_sha256:"74898b55cc903522313f139e8bc37618ca89942acc76ee39c8079283dbd0eede"});
 if(file==="markets/lighting.md") later.push({"date":"2026-12-08","previous_bytes":3902,"previous_sha256":"d372c2913d9d730a894268d116d3dc1af41092844499d21b65bdb0a27dec0597"});
 assert.deepEqual(entry.editorial_later_revisions,[earlier,...later]);
}
const gameReport=catalog.files.find(e=>e.path==="artifacts/series/2026-10-20/sellers/evidence-gap-review/report-ja.md");
assert.equal(gameReport.editorial_previous_sha256,'4f27cf055af2ef45d4caab476656e7012a42efaa0eb4e3fab9268119401c60de');
assert.deepEqual(gameReport.editorial_later_revisions,[{"date": "2026-12-03", "previous_bytes": 8924, "previous_sha256": "780fbe3570bf7b3a122446258a4dfa16e1547cddf9655dab073a4b4af3ab39c4"}]);
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+gameReport.path+')'));
const appStoreReport=catalog.files.find(e=>e.path==="artifacts/series/2026-10-20/people/report-ja.md");
assert.equal(appStoreReport.editorial_previous_sha256,'02d3dbc8bb857810606caa772c681429f1c54daacedd4acfbc97b0ed2c14416a');
assert.deepEqual(appStoreReport.editorial_later_revisions,[{"date": "2026-12-03", "previous_bytes": 5946, "previous_sha256": "67e7e576e89c4a55e8e22fb2161308e4606db04a738f2815acd445e57577bd0f"}, {"date": "2026-12-07", "previous_bytes": 8168, "previous_sha256": "a704383ceac7263603037876b402c90bf580b7a07a65f471076677ed2a7de72d"}, {"date": "2026-12-08", "previous_bytes": 8249, "previous_sha256": "dbc9f1020aed69e55f401e1d47aa9905cab91dbfbf40200c8da287becb032e46"}]);
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+appStoreReport.path+')'));
const appStoreText=fs.readFileSync(path.join(root,appStoreReport.path),'utf8');
assert.equal(appStoreReport.sha256,'f9cb2f8ad71aa19186714db1efd4a2656d93f0e3c0b7715ecd49301db23c099f');
assert.equal((5422.1-5475.3+217.2).toFixed(1),'164.0');
assert.equal((5475.3/7579*100).toFixed(2),'72.24');
assert.equal((5422.1/7518*100).toFixed(2),'72.12');
for(const marker of ['5,475.3万人','5,422.1万人','53.2万人減','2025年の潜在ユーザー217.2万人を片方だけ足す','72.24%から72.12%','調査方法や推計方法が同じかは確認できず','17.08%→15.19%','104.33→119.83','16.50%→14.50%','146.36→162.05','回答者の延べ3,600日','応答本文を再検算できません']) assert.ok(appStoreText.includes(marker),marker);
const ranksPrev20=JSON.parse(fs.readFileSync(path.join(root,'artifacts/series/2026-10-19/people/app-ranks-2026-10-19.json'),'utf8'));
const ranksNext20=JSON.parse(fs.readFileSync(path.join(root,'artifacts/series/2026-10-20/people/app-ranks-2026-10-20.json'),'utf8'));
for(const [k,found,entered,left] of [['free',82,18,18],['grossing',90,10,10],['paid',87,12,12]]) {
 const a=new Set(ranksPrev20[k].map(row=>row.id)), b=new Set(ranksNext20[k].map(row=>row.id));
 assert.deepEqual([[...a].filter(id=>b.has(id)).length,[...b].filter(id=>!a.has(id)).length,[...a].filter(id=>!b.has(id)).length],[found,entered,left]);
}
for(const link of appStoreText.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,path.dirname(appStoreReport.path),link[1])));
const oct18Report=catalog.files.find(e=>e.path==="artifacts/series/2026-10-18/report-ja.md");
assert.equal(oct18Report.editorial_previous_sha256,"2cd99487335c1cdacb292d47fb94f7a4b56b1478baa3f75c2dc041a0068a84a8");
assert.deepEqual(oct18Report.editorial_later_revisions,[{"date": "2026-12-04", "previous_bytes": 5652, "previous_sha256": "f0f030b50dced7ef2c90fcebde740c08c726917e0ebc057ba6b02a4c9ff8e17f"}, {"date": "2026-12-07", "previous_bytes": 6908, "previous_sha256": "ad65ddbee8123b75a6c03ef8de0c3d23bf8cdeba51cb9de617b345f0b601aa2b"}]);
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+oct18Report.path+')'));
const oct18Text=fs.readFileSync(path.join(root,oct18Report.path),'utf8');
for(const link of oct18Text.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,path.dirname(oct18Report.path),link[1])));
for(const marker of ['計299件','10月16〜18日の3日','68.97分から76.12分','本文と図が一致する263分','70.3%']) assert.ok(oct18Text.includes(marker),marker);
const oct21Report=catalog.files.find(e=>e.path==="artifacts/series/2026-10-21/report-ja.md");
assert.equal(oct21Report.editorial_previous_sha256,"72a00dd537446736357930ed2faa5cea858212fb55602c97ef0c35148dfadf13");
assert.deepEqual(oct21Report.editorial_later_revisions,[{"date": "2026-12-04", "previous_bytes": 7501, "previous_sha256": "94f338414b79f74d4eda584f60d49a670cbf9d59aa7d3c6576e2eb3be4fd6b58"}, {"date": "2026-12-07", "previous_bytes": 8178, "previous_sha256": "d43882c83dd291406bf3d7e630810712c9e68406903a0c6d1ab2edf91a123add"}]);
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+oct21Report.path+')'));
const oct21Text=fs.readFileSync(path.join(root,oct21Report.path),'utf8');
for(const link of oct21Text.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,path.dirname(oct21Report.path),link[1])));
const epReport=catalog.files.find(e=>e.path==="artifacts/series/2026-10-27/eprescription/public-draft.md");
assert.equal(epReport.editorial_previous_sha256,'a0272b27c07a2f8a4d797c0821c174192ed29a9b0764d266c400d1a301eeeef7');
assert.deepEqual(epReport.editorial_later_revisions,[{"date": "2026-12-03", "previous_bytes": 4391, "previous_sha256": "a92425669c98c8a69829abac4f11bc6b1672e647a00002b6f8465f43070ad1dd"}]);
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+epReport.path+')'));
const epText=fs.readFileSync(path.join(root,epReport.path),'utf8');
for(const link of epText.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,path.dirname(epReport.path),link[1])));
const dentalReport=catalog.files.find(e=>e.path==="artifacts/series/2026-10-27/household/report-ja.md");
assert.equal(dentalReport.editorial_previous_sha256,'bbae003dcde5f74e4a4ed0e76e5636501f39a07032b5cb1418a3d4131ade8fa9');
assert.deepEqual(dentalReport.editorial_later_revisions,[{"date": "2026-12-03", "previous_bytes": 6166, "previous_sha256": "1127a8ff6cab776299ae8aec8c3673001cfd98fa44377da4685303200a2e7443"}]);
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+dentalReport.path+')'));
const dentalText=fs.readFileSync(path.join(root,dentalReport.path),'utf8');
for(const link of dentalText.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,path.dirname(dentalReport.path),link[1])));
const dentalSeller=catalog.files.find(e=>e.path==="artifacts/series/2026-10-27/sellers/report-ja.md");
assert.equal(dentalSeller.editorial_previous_sha256,'fffbfbe864c5bfaf13dda667e1438f8a811c91ab8f8dc371fce4e73965e0edbc');
assert.deepEqual(dentalSeller.editorial_later_revisions,[{"date":"2026-12-04","previous_bytes":5018,"previous_sha256":"76feaba725065080eaed45bc499877938ec1d335bf60f7b9c48eab09f411ddaf"},{"date":"2026-12-07","previous_bytes":5638,"previous_sha256":"06e0ce5d495dcc63dffc7234798f8265a719c152ca2ba6be32f9216d3cdbc57b"}]);
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+dentalSeller.path+')'));
const dentalSellerText=fs.readFileSync(path.join(root,dentalSeller.path),'utf8');
assert.match(dentalSellerText,/歯科医療費が2\.1%増え、延べ日数は1\.3%減りました。1日当たりの医療費は3\.5%増えています/);
assert.match(dentalSellerText,/休日数などの影響を補正した歯科医療費は3\.9%増でした/);
assert.match(dentalSellerText,/補正前の日数や1日当たりの金額と組み合わせず/);
assert.match(dentalSellerText,/歯科の入院分も含む/);
assert.match(dentalSellerText,/家計調査に期間と範囲をそろえた全国の受診量は確認できませんでした/);

for(const link of dentalSellerText.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,path.dirname(dentalSeller.path),link[1])));
const jobsReport=catalog.files.find(e=>e.path==="artifacts/series/2026-10-31/people/expanded/report-ja.md");
assert.equal(jobsReport.editorial_previous_sha256,'32aeea38c367c807e1d38a0d0b7d12760724159eec678c6e6951caa0c63d4588');
assert.deepEqual(jobsReport.editorial_later_revisions,[{"date": "2026-12-03", "previous_bytes": 4813, "previous_sha256": "b7c64449cecb3610103cdd46abc8957ca93588694391d8e714bb12844b9431b6"}]);
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+jobsReport.path+')'));
const jobsText=fs.readFileSync(path.join(root,jobsReport.path),'utf8');
for(const link of jobsText.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,path.dirname(jobsReport.path),link[1])));
const rankAuditReport=catalog.files.find(e=>e.path==="artifacts/series/2026-10-16/top-rank-audit/audit.md");
assert.equal(rankAuditReport.editorial_previous_sha256,'79321f26995887ee7d95ba3040e846721e5f4c519c9b28818ac739beacca6c4d');
assert.deepEqual(rankAuditReport.editorial_later_revisions,[{"date": "2026-12-03", "previous_bytes": 7058, "previous_sha256": "0ee1236ecccd57d9e29e96dcbed457de9c4f00a766ca2269f65632ef38628a49"}]);
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+rankAuditReport.path+')'));
const rankAuditText=fs.readFileSync(path.join(root,rankAuditReport.path),'utf8');
for(const link of rankAuditText.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,path.dirname(rankAuditReport.path),link[1])));
const rentalReport=catalog.files.find(e=>e.path==="artifacts/series/2026-10-16/household-report.md");
assert.equal(rentalReport.editorial_previous_sha256,'f81c27a7ba7e3bd9d3d546d41308c6067c6fed5cae3648b530eefd46b5469597');
assert.deepEqual(rentalReport.editorial_later_revisions,[{"date": "2026-12-03", "previous_bytes": 6313, "previous_sha256": "9b751314221fde6d7b097e48de05271db1c8d65656cb479687a03fa22e011ff2"},{"date":"2026-12-06","previous_bytes":8063,"previous_sha256":"cba6f0d57ad0b010892e745a8896f0de4e480f1cccc60d2f289d3bd6f6c8d50b"}]);
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+rentalReport.path+')'));
const rentalText=fs.readFileSync(path.join(root,rentalReport.path),'utf8');
assert.match(rentalText, /前の12か月の372\.33円より5\.75%/);
assert.match(rentalText, /前年の同じ9か月 \| 2025年11月〜2026年7月/);
assert.match(rentalText, /月当たりの利用回数 \| 32\.6回 \| 30\.6回/);
assert.match(rentalText, /2025年の9週は77\.67、2026年の9週は93で、19\.74%/);
assert.match(rentalText, /代車代やカーリース/);

for(const link of rentalText.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,path.dirname(rentalReport.path),link[1])));
const spanishHotelReport=catalog.files.find(e=>e.path==="artifacts/series/2026-10-17/sellers/conclusions-ja.md");
assert.equal(spanishHotelReport.editorial_previous_sha256,'d2d924174cb8caf685c349e4618ef3e293007151f0eafb85cd22f499424bbd86');
assert.deepEqual(spanishHotelReport.editorial_later_revisions,[{"date": "2026-12-03", "previous_bytes": 12152, "previous_sha256": "dec5cad9a39ccf5fea40e0ff152390acc8de93d2c2eb104ffb86d0a119756e89"}]);
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+spanishHotelReport.path+')'));
const spanishHotelText=fs.readFileSync(path.join(root,spanishHotelReport.path),'utf8');
for(const link of spanishHotelText.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,path.dirname(spanishHotelReport.path),link[1])));

const consoleReport=catalog.files.find(e=>e.path==="artifacts/series/2026-10-17/household/report-ja.md");
assert.equal(consoleReport.editorial_previous_sha256,'c88c74be761e2661b1c01f9b852f283f88a9ead18e45d02da65e19b06faef363');
assert.deepEqual(consoleReport.editorial_later_revisions,[{"date": "2026-12-04", "previous_bytes": 8200, "previous_sha256": "5b58d6ceeba97a75d8f6d4ba6504088ab3c3399705aaebc34b5ccf8c5c3a883d"}]);
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+consoleReport.path+')'));
const archivedLateOctoberReports=[
  [
    "reports/daily-2026-10-29.md",
    "af6b27e707d00d0cf00ef2762ac6eff4177999e37d4fbb173015b7d290e11515",
    {
      "date": "2026-11-23",
      "previous_bytes": 1515,
      "previous_sha256": "c87dda6335040dbeaba99fea130e1d0f30bc50330d745d62b39dacd9f8ef0780"
    }
  ],
  [
    "reports/daily-2026-10-30.md",
    "37672e641a80c44c1a4cb164b69d9aa202e7cb2fed201e1282e5bfb6f6da08ae",
    {
      "date": "2026-11-23",
      "previous_bytes": 1654,
      "previous_sha256": "6a983df833fa3b1265458db6f0af6cc54988c77e39ed728ca9a7eb70ecde57c6"
    }
  ],
  [
    "reports/daily-2026-10-31.md",
    "5b542289b18f57dc47e6fbd88c5a1828165d2e2efd5740773e188af6c09b2dd9",
    {
      "date": "2026-11-23",
      "previous_bytes": 1829,
      "previous_sha256": "5e42e5749256c6256f019860c02b7e8abf730179d935c6acfe597e5f53932f56"
    }
  ]
];
for(const [file,originalHash,earlier] of archivedLateOctoberReports){
 const entry=catalog.files.find(e=>e.path===file);
 assert.equal(entry.editorial_previous_sha256,originalHash);
 const revisions=[earlier];
 if (file==='reports/daily-2026-10-30.md') {
  revisions.push({"date": "2026-12-05", "previous_bytes": 1714, "previous_sha256": "32dd724ba2d18f6e079330b30c5577c7274c1430a5172b5ee1ced882a875f335"});
  revisions.push({"date":"2026-12-07","previous_bytes":4132,"previous_sha256":"29232a97eca670d812977522f1a8fd86b961fd1fefdd11e8db003a99b58e0b34"});
  assert.equal(entry.sha256,"589c32fd5fa2169087f50f40a3ba7063b9f218ccab89de0f46f0a784cd60f94b");
  assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+file+')'));
  const article=fs.readFileSync(path.join(root,file),'utf8');
  for(const match of article.matchAll(/]\((?!https?:)([^)]+)\)/g)) {
   assert.ok(fs.existsSync(path.resolve(root,path.dirname(file),match[1])));
  }
  for(const marker of ['9,714円','10,467円','7.8%','13.3%','231,477トン','210,736トン','支払いが753円増えたうち','チョコレート菓子の増加は531円','チョコレートが17.2%減、チョコレート菓子が3.1%減','個数や重さを測った値ではありません','小売金額の推計は6,312億円から7,105億円']) {
   assert.ok(article.includes(marker),marker);
  }
 }
 if(file==='reports/daily-2026-10-31.md'){
  revisions.push({"date": "2026-12-05", "previous_bytes": 2090, "previous_sha256": "5f6612e2d7b115491b4a121f2e409ad758faccb42badae9b5ddc8d52eb801f96"});
  revisions.push({"date":"2026-12-07","previous_bytes":4006,"previous_sha256":"518d03f1a287b16877d2514df04624a2559101646d6a729c7e05a320ddaef591"});
  assert.equal(entry.sha256,"f8fcc53312d83bb48b56bdf60c015e226c9bd1f76e06a18ca165a63a5b28edb2");
  const article=fs.readFileSync(path.join(root,file),'utf8');
  assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+file+')'));
  for(const link of article.matchAll(/]\((?!https?:)([^)]+)\)/g)){
   assert.ok(fs.existsSync(path.resolve(root,path.dirname(file),link[1])));
  }
  for(const marker of ['13.2%増','10.3%増','7.8%減','27.6%','31.3%','7,064円','8,358円','計299件','同じ求人を受け付けから採用まで追った結果ではありません','9,115人から6,600人へ','1,433件から985件へ','当時は公開中の需要地図を変更していません']){
   assert.ok(article.includes(marker),marker);
  }
 }
 if(file==='reports/daily-2026-10-29.md'){
  revisions.push({"date": "2026-12-05", "previous_bytes": 1904, "previous_sha256": "12c344dbe7438b6178ef7503eac4f19853a8d8ab49900689cb116d410f588a83"});
  revisions.push({"date":"2026-12-08","previous_bytes":4478,"previous_sha256":"9fe9323d48af5124be4bee680dca2ba48211cdc6c05276cd25bc879c0fd248dd"});
  assert.equal(entry.sha256,"88f897b7270891eddca98217139d0e92a9f892481d7bed7ca86fcd46bee7b1e3");
  const article=fs.readFileSync(path.join(root,file),'utf8');
  assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+file+')'));
  for(const link of article.matchAll(/]\((?!https?:)([^)]+)\)/g)) {
   assert.ok(fs.existsSync(path.resolve(root,path.dirname(file),link[1])));
  }
  for(const marker of ['22,932円','28,004円','58,633円','58,493円','2.84%増','9.4%減','12.6%増','1.9%減','計299件','前年同期より583円少なく','5,655円多く','前年同期より6,274円減りました','86,578件','113,468件','ルームエアコンを[調査対象から外しています]']) {
   assert.ok(article.includes(marker),marker);
  }
 }
 assert.deepEqual(entry.editorial_later_revisions,revisions);
}
const archivedInstrumentsAndRepairs=[
  [
    "reports/2026-10-23.md",
    "966c06741f2aa4a2d0ba6b70caf2e8cdb1c67e9bf066278a0e3d746268666eb9",
    {
      "date": "2026-11-23",
      "previous_bytes": 3291,
      "previous_sha256": "8bbd1fc95089b666ebe7c937bf29d7748ea5395fe1c556223fd4cbc45d78af19"
    }
  ],
  [
    "reports/2026-10-24.md",
    "c2ad21e484b745b8b6e9ff0ce536da7eb16cc903341071d1300de48a4c80ce05",
    {
      "date": "2026-11-23",
      "previous_bytes": 3166,
      "previous_sha256": "e3f9bce78a38913a2dfae67ee1bd186214c424b0542b7da31fdb3c1ae4ecb5ed"
    }
  ]
];
for(const [file,originalHash,earlier] of archivedInstrumentsAndRepairs){
 const entry=catalog.files.find(e=>e.path===file);
 assert.equal(entry.editorial_previous_sha256,originalHash);
 const musicPath="reports/2026-10-23.md";
 const repairsPath="reports/2026-10-24.md";
 const later=file===musicPath
  ? [{"date": "2026-12-03", "previous_bytes": 3693, "previous_sha256": "d93ff19d8a25315c7ef3c39640cd25931d2a895aba3fd6258552a86933df0d64"}, {"date":"2026-12-08","previous_bytes":5277,"previous_sha256":"b2b221344b029cb84dbb8c9736116df29174d798042ce3549a4331212d4962f8"}]
  : [{"date": "2026-12-04", "previous_bytes": 3670, "previous_sha256": "89d69fa51b83b5c75698e5d587da5c9805af03bdd2e735e56106d9aa0d557e18"}];
 if(file==="README.md") later.push({"date": "2026-12-04", "previous_bytes": 12042, "previous_sha256": "91ca0137c55fcbb4ab990ec2c1b720698fbc9b02ba4323f5dcdb8e921b6d47aa"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 12105, "previous_sha256": "f05f0a70008371b89471943ba8ca467a6224469a0a4fcfbb4050e81fc0b0f59b"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 12327, "previous_sha256": "6f4c41a9a2aa1da48074f1d90bd03237278a2be7d0c206bc27567e5967b3cde5"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 12546, "previous_sha256": "72fed1012980646741e5615ad0c95a54dc7b52ca91f1c696ad91c4a514b4afeb"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 12812, "previous_sha256": "f59d2034d34b9b686bea75f8eab530139c6da519032ca1f1871dc1f9963d92ce"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 13064, "previous_sha256": "1c7c638990e530e1ac6e88640ed998e84b25e9942fc06a17e1b8bdd0eab0acba"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 13283, "previous_sha256": "34ee824776135d9f4f6042177568afe8ef8baa29bb1b5d6bbe6356f7cfde75f6"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 13493, "previous_sha256": "2a9f7aedecfe3c2ca002a40b95346143051853b21840b784e556e4436166b0e9"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 13718, "previous_sha256": "b588499556c64893af9d28c82f64f72e2efe26749d2b399012d2a30e3e4e41d9"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 13982, "previous_sha256": "cd58f49d49ebdfa92372515e726db5c31b0da12f992035d900bf12a3802a5afc"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 14298, "previous_sha256": "7a01e55774d1beab891c356d892927fdad2e8d3df1b10999335fcaa21ca3a9f0"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 14584, "previous_sha256": "d06f824b5f95d48845c97f1c5ab8ff516643c50da369434d769b7add44c8954a"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 14848, "previous_sha256": "fb83e88cfadaaff8b4a40fb0698ce93b6ffbe9409d7dfb25fa63b6901bbcae9f"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 15015, "previous_sha256": "d4ba1c03e22161f9444bd5b45894f8e3298a5f22855858db6680fc4d311b8b72"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 15274, "previous_sha256": "3417ade1c553f302f004aab04d9f21169da0542c6e8418d9277a8b91a1ca049f"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 15367, "previous_sha256": "052167e2a67c3acd35381ff883595d70dbcf9572e3a61968544552420948a183"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 15607, "previous_sha256": "7a809cded0809381b782cf66c5442971f30657ab335e5551ec92ac7b01e0762a"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 15803, "previous_sha256": "10ee66b8e090530fa3bbc4add1c76c644422eff643dc5cebc302d36f9ed7cc62"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 16003, "previous_sha256": "1b82f24ca94fa7a421c973c588930a587c72ec80c782a10402ede73d4681cbfa"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 16175, "previous_sha256": "aea994bcce57026cfec47d55b1c985f35a4bbf226c002afe62017d4ba9446e94"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 16407, "previous_sha256": "dc06072c9a19cc07263576ff38c8a7cac5bde8e8558ba3f816248ca81239e84b"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 16561, "previous_sha256": "798ccdebf11d88de76efb43d305f564c04f8432a21d717912dbf1075c57425bd"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 16785, "previous_sha256": "1d979abb07f3aed31e6c40731305fc2ef057bdb20ca9e26a43136fd988032254"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 16990, "previous_sha256": "42a325fe2fb72190f4ec52f219cf7fff2a750f3de24ca1713020d7acf0dedc75"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 17252, "previous_sha256": "3e40005f13fd0f4e094a261093f6b15f97731ca624c883c26b6183522bd37d79"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 17256, "previous_sha256": "b7fed84af9f6a4883358ee8cca8b54ef92e4ab95160b38c4601632ef388c9f2f"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 17334, "previous_sha256": "3149f9f9dafe59498f67054f23828fff53b438938a69f3b2b331bd211c0900c0"});
 assert.deepEqual(entry.editorial_later_revisions,[earlier,...later]);
 if(file===musicPath || file===repairsPath){
  assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+file+')'));
  const body=fs.readFileSync(path.join(root,file),'utf8');
  for(const link of body.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,path.dirname(file),link[1])));
  if(file===musicPath){
   assert.equal(entry.sha256,"68807afccb8cf86b31d17dd40715ed97304bf426e267ec53ead29a68865ce292");
   for(const marker of ['412円','1,454円','1,042円増','1,417円','942円','475円減','1,829円','2,396円','567円増','297円','146円','45.32億円','47.16億円','無料100件、売上100件、有料98件']) assert.ok(body.includes(marker),marker);
  }
 }
}
const archivedHighSchoolTutoring=[
  [
    "reports/2026-10-25.md",
    "9591aabe0a723b1907181ae17e1b92cd74762a8716f9d94b73613f8fa2bdf4a9",
    {
      "date": "2026-11-23",
      "previous_bytes": 4099,
      "previous_sha256": "af1554b4d434fafc6c2097e769a80fdd3b0a4bf984047b67c7dc98ebc52264f3"
    }
  ]
];
for(const [file,originalHash,earlier] of archivedHighSchoolTutoring){
 const entry=catalog.files.find(e=>e.path===file);
 assert.equal(entry.editorial_previous_sha256,originalHash);
 const tutoringPath="reports/2026-10-25.md";
 const later=file===tutoringPath ? [{"date": "2026-12-03", "previous_bytes": 4729, "previous_sha256": "49cacfa78d96a87b27a7cbe204ed62a2b7c3a5a6c2f08c1db9d568a26fc8a7fe"}] : [];
 if(file===tutoringPath) later.push({"date":"2026-12-08","previous_bytes":6002,"previous_sha256":"f559d4f95ad20354b1dd8eca17f381fe49f6f19149dccab58132ad738f057f49"});
 if(file==="README.md") later.push({"date": "2026-12-04", "previous_bytes": 12042, "previous_sha256": "91ca0137c55fcbb4ab990ec2c1b720698fbc9b02ba4323f5dcdb8e921b6d47aa"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 12105, "previous_sha256": "f05f0a70008371b89471943ba8ca467a6224469a0a4fcfbb4050e81fc0b0f59b"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 12327, "previous_sha256": "6f4c41a9a2aa1da48074f1d90bd03237278a2be7d0c206bc27567e5967b3cde5"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 12546, "previous_sha256": "72fed1012980646741e5615ad0c95a54dc7b52ca91f1c696ad91c4a514b4afeb"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 12812, "previous_sha256": "f59d2034d34b9b686bea75f8eab530139c6da519032ca1f1871dc1f9963d92ce"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 13064, "previous_sha256": "1c7c638990e530e1ac6e88640ed998e84b25e9942fc06a17e1b8bdd0eab0acba"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 13283, "previous_sha256": "34ee824776135d9f4f6042177568afe8ef8baa29bb1b5d6bbe6356f7cfde75f6"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 13493, "previous_sha256": "2a9f7aedecfe3c2ca002a40b95346143051853b21840b784e556e4436166b0e9"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 13718, "previous_sha256": "b588499556c64893af9d28c82f64f72e2efe26749d2b399012d2a30e3e4e41d9"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 13982, "previous_sha256": "cd58f49d49ebdfa92372515e726db5c31b0da12f992035d900bf12a3802a5afc"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 14298, "previous_sha256": "7a01e55774d1beab891c356d892927fdad2e8d3df1b10999335fcaa21ca3a9f0"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 14584, "previous_sha256": "d06f824b5f95d48845c97f1c5ab8ff516643c50da369434d769b7add44c8954a"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 14848, "previous_sha256": "fb83e88cfadaaff8b4a40fb0698ce93b6ffbe9409d7dfb25fa63b6901bbcae9f"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 15015, "previous_sha256": "d4ba1c03e22161f9444bd5b45894f8e3298a5f22855858db6680fc4d311b8b72"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 15274, "previous_sha256": "3417ade1c553f302f004aab04d9f21169da0542c6e8418d9277a8b91a1ca049f"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 15367, "previous_sha256": "052167e2a67c3acd35381ff883595d70dbcf9572e3a61968544552420948a183"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 15607, "previous_sha256": "7a809cded0809381b782cf66c5442971f30657ab335e5551ec92ac7b01e0762a"});
 if(file==="README.md") later.push({"date": "2026-12-05", "previous_bytes": 15803, "previous_sha256": "10ee66b8e090530fa3bbc4add1c76c644422eff643dc5cebc302d36f9ed7cc62"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 16003, "previous_sha256": "1b82f24ca94fa7a421c973c588930a587c72ec80c782a10402ede73d4681cbfa"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 16175, "previous_sha256": "aea994bcce57026cfec47d55b1c985f35a4bbf226c002afe62017d4ba9446e94"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 16407, "previous_sha256": "dc06072c9a19cc07263576ff38c8a7cac5bde8e8558ba3f816248ca81239e84b"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 16561, "previous_sha256": "798ccdebf11d88de76efb43d305f564c04f8432a21d717912dbf1075c57425bd"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 16785, "previous_sha256": "1d979abb07f3aed31e6c40731305fc2ef057bdb20ca9e26a43136fd988032254"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 16990, "previous_sha256": "42a325fe2fb72190f4ec52f219cf7fff2a750f3de24ca1713020d7acf0dedc75"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 17252, "previous_sha256": "3e40005f13fd0f4e094a261093f6b15f97731ca624c883c26b6183522bd37d79"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 17256, "previous_sha256": "b7fed84af9f6a4883358ee8cca8b54ef92e4ab95160b38c4601632ef388c9f2f"});
 if(file==="README.md") later.push({"date": "2026-12-06", "previous_bytes": 17334, "previous_sha256": "3149f9f9dafe59498f67054f23828fff53b438938a69f3b2b331bd211c0900c0"});
 assert.deepEqual(entry.editorial_later_revisions,[earlier,...later]);
 if(file===tutoringPath){
  assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+tutoringPath+')'));
  const body=fs.readFileSync(path.join(root,tutoringPath),'utf8');
  assert.equal(entry.sha256,"2db314e31919959d0576244057c78c5ce99e042fa37d41fd10c3bc23c2a6e246");
  for(const key of ["4,827円","4,737円","90円減","3,323円","5,565円","2,242円増","2,152円増","新規入学者数は前年同期の109%","平均在籍生徒数は2,588人から2,904人","全国で受講者が増えたかは分かりません"]) assert.ok(body.includes(key),key);
  for(const link of body.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,path.dirname(tutoringPath),link[1])));
 }
}
const archivedSpending = [
  [
    "reports/daily-2026-10-28.md",
    "f23ef06a33c1fbae6215ffbb56a0f48ec0c0230d0c0e0fac35b4737c5968b806",
    {
      "date": "2026-11-24",
      "previous_bytes": 3550,
      "previous_sha256": "b8394bdd3132d2de42ddfe8bdccf403e48d9c53020e57f507ebe44d63d7720f0"
    },
    "feb0df9cda7bfc2c47819f65007608cef3759991b763a7a4f4150ca2f1ad55e9"
  ],
  [
    "reports/daily-2026-11-01.md",
    "47a7c901a23cdb9ee76478dbda7a8f060890e85d31a1d8cec2a444fc7caec564",
    {
      "date": "2026-11-24",
      "previous_bytes": 2778,
      "previous_sha256": "bee5c93cda7eb082abf6e2c16d912399e761d39354bfe7af8d95b30057b9d5d0"
    },
    "09dd88cc902eca82f1928b42020fb4d1f7d43131679070f9ce9cf31cb4650995"
  ]
];
for(const [file,originalHash,previous,newHash] of archivedSpending){
 const entry=catalog.files.find(e=>e.path===file);
 assert.equal(entry.editorial_previous_sha256,originalHash);
 const revisions=[previous];
 if (file==='reports/daily-2026-11-01.md') {
  revisions.push({"date": "2026-12-05", "previous_bytes": 2910, "previous_sha256": "bc6fd845118eafe25344da80f877710060a89c238d3021948175256666e2206a"});
  revisions.push({"date": "2026-12-07", "previous_bytes": 4941, "previous_sha256": "031c3386e00b1b6b4fde024a9e078ec99b98b9b80cea6fa9b395b5a30e159619"});
  assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+file+')'));
  const article=fs.readFileSync(path.join(root,file),'utf8');
  for(const link of article.matchAll(/]\((?!https?:)([^)]+)\)/g)) {
   assert.ok(fs.existsSync(path.resolve(root,path.dirname(file),link[1])));
  }
  assert.match(article, /2026年6〜8月（3か月） \| 378円 \| 396円 \| \+4\.8% \| −5\.9%/);
  assert.match(article, /ゴルフ用具全体の価格や購入数量を測ったわけではありません/);
  for(const marker of ['1,608円','1,370円','17.4%','14.4%','5.9%減','購入数量を測ったわけではありません']) {
   assert.ok(article.includes(marker),marker);
  }
 }
 if(file==='reports/daily-2026-10-28.md'){
  revisions.push({"date": "2026-12-05", "previous_bytes": 3820, "previous_sha256": "31f49ff600654775685cef1a2b33a010f29a653c50412550704ae256fe2544e0"});
  revisions.push({"date": "2026-12-08", "previous_bytes": 5504, "previous_sha256": "016bc07005c6c444c1d4603e9fac683d648f21b0972e9d54d79be850fe13a6aa"});
  const article=fs.readFileSync(path.join(root,file),'utf8');
  assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+file+')'));
  for(const link of article.matchAll(/]\((?!https?:)([^)]+)\)/g)) {
   assert.ok(fs.existsSync(path.resolve(root,path.dirname(file),link[1])));
  }
  for(const marker of ['4,035円','4,938円','22.4%増','5.9%減','購入数量の公表値はありません','客数は2.7%減','計298行','2,841円 | 3,814円 | 973円増','1,194円 | 1,124円 | 70円減','客単価は12.5%、売上は9.5%増','公開中の需要地図に成長項目を加えず']) {
   assert.ok(article.includes(marker),marker);
  }
 }
 assert.deepEqual(entry.editorial_later_revisions,revisions);
 assert.equal(entry.sha256,newHash);
}
const archivedMedicalReport=catalog.files.find(e=>e.path==='reports/daily-2026-10-27.md');
assert.equal(archivedMedicalReport.editorial_previous_sha256,'9ac32738245d72d9826e841afd785cf9a27231517229ccfd659fdb0dd2ab6eee');
assert.equal(archivedMedicalReport.editorial_previous_bytes,2334);
assert.deepEqual(archivedMedicalReport.editorial_later_revisions,[{
 date:'2026-11-24',previous_bytes:2355,previous_sha256:'89fa0a35e8c752ba77f248ad39059b7b975872014dabaa0cf365d486c9b5c208'
},{"date": "2026-12-06", "previous_bytes": 3378, "previous_sha256": "285de7d15abf0cb7522580b043d72cc8f8a08926199d4b796c814b3888e582e0"}]);
assert.equal(archivedMedicalReport.sha256,'7d1e01b2782fc2653e14311186f02c43f1c67bf8645fbfbee18f0e239bc3b3ef');
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+archivedMedicalReport.path+')'));
const medicalReportText=fs.readFileSync(path.join(root,archivedMedicalReport.path),'utf8');
for(const link of medicalReportText.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,'reports',link[1])),link[1]);
for(const marker of ['22,958円','28,473円','24.0%増','25.5%減','0.4%増','1.3%減','22.5%','32.2%','692,818件','15,294,344件','累計13日分','連続では12日分','当時の作業状況で、現在の公開状態を示すものではありません']) assert.ok(medicalReportText.includes(marker),marker);

const archivedAirConditioning=catalog.files.find(e=>e.path==='reports/2026-10-26.md');
assert.equal(archivedAirConditioning.editorial_previous_sha256,'740640d6ae0ddca96294d44bf6cd454badb27cd3500a7052f43e946e8d0aa628');
assert.equal(archivedAirConditioning.editorial_previous_bytes,4802);
assert.deepEqual(archivedAirConditioning.editorial_later_revisions,[{
 date:'2026-11-24',previous_bytes:4844,previous_sha256:'a06e12a1334cec456dea02de67e5cb0a99e12b34894f04e511fac8085716f0ff'
},{date:'2026-12-06',previous_bytes:5922,previous_sha256:'65a10c3dc4636f900ce0b3e943ebfc5c1fc3c8d69332abbab339add80498193b'},{date:'2026-12-08',previous_bytes:5094,previous_sha256:'d1776b84f50da2c62243365bde4c6d90aa19a13c37096b316a069a20c324a4d0'}]);
assert.equal(archivedAirConditioning.sha256,'4f17ce6786db4806af09e52ab42a56ac187cdfa5332d40d080c9ee1069b5c17a');
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+archivedAirConditioning.path+')'));
const dailyAirconText=fs.readFileSync(path.join(root,archivedAirConditioning.path),'utf8');
for(const link of dailyAirconText.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,'reports',link[1])),link[1]);
for(const marker of ['1世帯当たりで約16%増えました','6〜8月だけでは約15%減','15,528円','19,324円','0.108台 | 0.125台','0.053台 | 0.045台','0.005〜0.029台の増加','0.005〜0.011台の減少','標本誤差）は、この範囲に含めていません','25.5%増','35.3%減','累計12日分','連続では11日分','現在の画面や動作を確認した結果ではありません']) assert.ok(dailyAirconText.includes(marker),marker);

const archivedMicrowave=catalog.files.find(e=>e.path==='artifacts/series/2026-10-22/household/report-ja.md');
assert.equal(archivedMicrowave.editorial_previous_sha256,'bf61efdd71ab85a91db5e3f04437c9b30b34a62cc7ee16ddf93bb6491008e317');
assert.equal(archivedMicrowave.editorial_previous_bytes,7629);
assert.deepEqual(archivedMicrowave.editorial_later_revisions,[{
 date:'2026-11-24',previous_bytes:7635,previous_sha256:'b3efc1168394b314524c1ae2fe0d5281a87f7f87aa30ace23aaecf006bcfeb30'
},{date:'2026-12-05',previous_bytes:8601,previous_sha256:'2a7f47f0cf4b27f041cfaa90b62fac57cfc08bbaf3d9884c704bba34cfa38981'
},{date:'2026-12-06',previous_bytes:9702,previous_sha256:'6be44c7a7575e640caeb90053299d295f6902d62aa9b2237f385cce7b383bed8'},{
 date:'2026-12-08',previous_bytes:10588,previous_sha256:'23adfc394b48a4c0ecc284d03a10b5b2ddc356c7c66f490b3d06bcec78ea0fac'
}]);
assert.equal(archivedMicrowave.sha256,'df6c08cacb003b96e0ee34f3a037eed4ff58285181bbfef1abdaa278452437fc');
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+archivedMicrowave.path+')'));
const microwaveText=fs.readFileSync(path.join(root,archivedMicrowave.path),'utf8');
for(const link of microwaveText.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,path.dirname(archivedMicrowave.path),link[1])));
for(const marker of ['0.048台→0.055台','0.019台→0.031台','0.010台→0.009台','100.825から99.150','最大0.006台','最大0.0015台','丸める前も','収録していません','−0.005〜+0.019','+0.007〜+0.017','−0.004〜+0.002','標本調査で生じる誤差','新たな成長分野として加えていません']) assert.ok(microwaveText.includes(marker),marker);
const archivedTravelCpi=catalog.files.find(e=>e.path==='artifacts/series/2026-10-19/cpi05/report.md');
assert.equal(archivedTravelCpi.editorial_previous_sha256,'545c123ed89ff30332cf643da896b76e3fa2acdde216ff2c8f5233279df662e0');
assert.equal(archivedTravelCpi.editorial_previous_bytes,2358);
assert.deepEqual(archivedTravelCpi.editorial_later_revisions,[{"date": "2026-11-24", "previous_bytes": 2373, "previous_sha256": "b4c2722e0a34bf4c5f2afabded6eb1ece7703bfa0da6d390cb57decbfd70cfc7"}, {"date": "2026-12-06", "previous_bytes": 2995, "previous_sha256": "d982f0bba262d92abe8801a256f3ee1866ac9fef375c943dde24d6ba2e12f294"}, {"date": "2026-12-06", "previous_bytes": 4162, "previous_sha256": "ba19048ff538657932ea53009af06bd2a340b688ba42e3f83097f4deabf1f956"}]);
assert.equal(archivedTravelCpi.sha256,'570186a09518600b4d1d185739148af4054a317a7ce299180eb7bbb06b38b81f');
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+archivedTravelCpi.path+')'));
const travelCpiText=fs.readFileSync(path.join(root,archivedTravelCpi.path),'utf8');
for(const link of travelCpiText.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,path.dirname(archivedTravelCpi.path),link[1])),link[1]);
const travelCpi=JSON.parse(fs.readFileSync(path.join(root,'context','observations-1.json'),'utf8'))["new_observations"].find(x=>x.id==='2026-10-19-foreign-package-cpi-completed');
const [cpiBefore,cpiAfter]=travelCpi.real_proxy_yen;
assert.equal(((cpiAfter/cpiBefore-1)*100).toFixed(4),'45.5678');
assert.equal(((Number(cpiAfter.toFixed(4))/Number(cpiBefore.toFixed(4))-1)*100).toFixed(4),'45.5677');
assert.equal(((13386/9238-1)*100).toFixed(4),'44.9015');
for(const marker of ['9,238円','13,386円','9,053.5901円','13,179.1074円','44.9015%','45.5678%','9月99.6、10月101.1、11月99.4、12月112.6','丸める前','旅行した人数や回数の比較ではありません']) assert.ok(travelCpiText.includes(marker),marker);

const archivedHousingOrders=catalog.files.find(e=>e.path==='artifacts/series/2026-10-29/sellers/expanded/report-ja.md');
assert.equal(archivedHousingOrders.editorial_previous_sha256,'92fdf30ed4d7a493a1151a8c8ddced0884db9bb6b855952546ade7db3e069fab');
assert.equal(archivedHousingOrders.editorial_previous_bytes,3647);
assert.deepEqual(archivedHousingOrders.editorial_later_revisions,[{
 date:'2026-11-24',previous_bytes:3650,previous_sha256:'7cd17b81322b82b0cd8e30d86bea04253b95fa84d4770f8416f0db131e9fc7b3'
},{"date": "2026-12-03", "previous_bytes": 4342, "previous_sha256": "b9b378133b248c25b061d69232557f75b090cb6f1d0b605378a7b88dd5f3dd11"
},{date:'2026-12-06',previous_bytes:5111,previous_sha256:'654d45e6c381dbd7c9f257578c6a08671e47ac244968d263f713aa997b097664'}]);
assert.equal(archivedHousingOrders.sha256,'6ed0c34bedfe85ea87f559be94e3b7779288df30af27c34350b2261c64d51968');
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+archivedHousingOrders.path+')'));
const housingOrdersText=fs.readFileSync(path.join(root,archivedHousingOrders.path),'utf8');
for(const marker of ['5,000業者','2,000万円以上','重みを付けて','86,578件（+12.6%）','113,468件（−1.9%）',
 '6,574億円','1兆807億円','エアコンの取付代が入ります',
 '窓や壁に単体で取り付けるルームエアコンを受注調査の対象から外しています',
 'このタイプのエアコンの取付件数が増えたかは分かりません']) assert.ok(housingOrdersText.includes(marker),marker);
for(const link of housingOrdersText.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,path.dirname(archivedHousingOrders.path),link[1])));
const archivedJewelrySales=catalog.files.find(e=>e.path==='artifacts/series/2026-10-28/sellers/expanded/report-ja.md');
assert.equal(archivedJewelrySales.editorial_previous_sha256,'7cb89987358de5a0e8d6b5726e977237f1aa9696856bd9939a200159f6728cef');
assert.equal(archivedJewelrySales.editorial_previous_bytes,5992);
assert.deepEqual(archivedJewelrySales.editorial_later_revisions,[{
 date:'2026-11-24',previous_bytes:6016,previous_sha256:'dbf6978d9c736e3b68b7e1b670151d25c449fca368e723b54b18bf1ab11d08c9'
},{
 date:'2026-11-24',previous_bytes:6748,previous_sha256:'ad684f6fb225221b458c960a670f7441978374abeef981e90cbb5d5b51d5f3cf'
},{"date": "2026-12-03", "previous_bytes": 8122, "previous_sha256": "dfa1844481e22d4a76cb8f9ac85464a18bc5269a71c891790e1f75c17c012429"},{"date": "2026-12-06", "previous_bytes": 6874, "previous_sha256": "17206b5a06d393e41c8a692bd7c1e397be621c893356aff2df1b5d6e9916abad"}]);
assert.equal(archivedJewelrySales.sha256,'f468e3d592a37002869fbb585db5356cca1765ddafe416cac401e4997f55d03a');
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+archivedJewelrySales.path+')'));
const jewelryText=fs.readFileSync(path.join(root,archivedJewelrySales.path),'utf8');
for(const link of jewelryText.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,path.dirname(archivedJewelrySales.path),link[1])));
for(const v of ['速報値です','販売単価の計算方法や販売個数が載っていません','26.4%','15.6%']) assert.ok(jewelryText.includes(v),v);
assert.ok(!jewelryText.includes('商品当たりの販売単価'));
const archiveTravelHousehold=catalog.files.find(e=>e.path==='artifacts/series/2026-10-19/household/report-ja.md');
assert.deepEqual(archiveTravelHousehold.editorial_later_revisions,[{"date": "2026-12-04", "previous_bytes": 4337, "previous_sha256": "83f8b827f34c529dc85819d87db9472fad6fb4309187cd0900087c87d7fc1959"}, {"date": "2026-12-06", "previous_bytes": 6354, "previous_sha256": "e47c564c596f6053189ed293c6f3764a5ba1f471792e32a76d9d8c2b222f48db"}]);
assert.equal(archiveTravelHousehold.sha256,'bc7bb24caed0e91b8e1743dd37840230f35c63904e471377ddfd078e8f392e19');
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+archiveTravelHousehold.path+')'));
const archivedTravelText=fs.readFileSync(path.join(root,archiveTravelHousehold.path),'utf8');
for(const link of archivedTravelText.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,path.dirname(archiveTravelHousehold.path),link[1])));
for(const value of ['45.6%増','58,895人から54,637人','9,238円','13,386円','対象と比較期間が異なり']) assert.ok(archivedTravelText.includes(value));
for(const value of ['出発日の2〜7か月前','出発日が属する月の指数','家計簿に記録した支出','同じ暦月の指数','影響を分けられません','fu3.pdf#page=4','24form3-3.pdf#page=2']) assert.ok(archivedTravelText.includes(value),value);
assert.ok(!archivedTravelText.includes('支払額の変化を価格だけで説明しにくい'));
const softHouseholdReport=catalog.files.find(e=>e.path==='artifacts/series/2026-10-20/household/report-ja.md');
assert.deepEqual(softHouseholdReport.editorial_later_revisions,[{"date": "2026-12-04", "previous_bytes": 6723, "previous_sha256": "29c886ebc756ff42c22940b2946dc41784687590ad7de9c6f4d29161d86e4d14"}]);
assert.equal(softHouseholdReport.sha256,'c909028736f80d248bc47c5e83821158fc2c00420c7e8374a0c3c88bf5b30b31');
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+softHouseholdReport.path+')'));
const softHouseholdText=fs.readFileSync(path.join(root,softHouseholdReport.path),'utf8');
for(const link of softHouseholdText.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,path.dirname(softHouseholdReport.path),link[1])));
for(const value of ['3,187円','54.6%','563円','858円','1,245円から980円','数量を集計していない','品目9156は家計','99.8〜100.5']) assert.ok(softHouseholdText.includes(value),value);
const mediaFullPath="artifacts/series/2026-10-16/people/2026-10-16-people-time-report.md";
const mediaFull=catalog.files.find(e=>e.path===mediaFullPath);
assert.equal(mediaFull.editorial_previous_sha256,'53589bcd2dc8f499c60022e56d40a0d855ebc93c46925abbfd1e848b6707c7bb');
assert.deepEqual(mediaFull.editorial_later_revisions,[{"date": "2026-12-04", "previous_bytes": 10903, "previous_sha256": "9b331f5e50e364c8576b8413f74be790f9ef0435a3165bbad0766bf07798eaf5"}, {"date": "2026-12-07", "previous_bytes": 11229, "previous_sha256": "b3ab6ec2786dd71886ae36539055db705aad6200012d4d9903df52b10dec2666"}]);
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+mediaFullPath+')'));
const mediaFullText=fs.readFileSync(path.join(root,mediaFullPath),'utf8');
for (const value of ['19.8%','14.9%','36.1%','70代の回答も含めました','両年度とも13〜79歳','2020年度が1,782人、2025年度が1,800人','同じ人を追跡した比較ではありません','001079136.pdf','68.97分 → 76.12分']) assert.ok(mediaFullText.includes(value),value);
assert.ok(!mediaFullText.includes('調査対象年齢の範囲は年度によって異なる'));

for(const link of mediaFullText.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,path.dirname(mediaFullPath),link[1])));
const airConditionerPath="markets/aircon-rebound-divergence.md";
const airConditionerEntry=catalog.files.find(e=>e.path===airConditionerPath);
assert.equal(airConditionerEntry.editorial_previous_sha256,'a195095d5da55cc9374a7ab1f2ab4f1947104fe1a1442c960461e07d4f372d8d');
assert.deepEqual(airConditionerEntry.editorial_later_revisions,[{"date": "2026-12-04", "previous_bytes": 5536, "previous_sha256": "add226831785d8de90b7c4edb73b62392dc0a7077a5ba03015b110bdb5a42cf6"},{"date":"2026-12-08","previous_bytes":6653,"previous_sha256":"07aed95542978e5c4b919400466cfb67da1277dd27ba2377087f1906c7f6074d"}]);
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+airConditionerPath+')'));
const airConditionerText=fs.readFileSync(path.join(root,airConditionerPath),'utf8');
const airConditionerRows=[...airConditionerText.matchAll(/^\| (\d{4}年[^|]+) \| ([\d,]+)円 \| 0\.(\d{3})台 \|$/gm)];
assert.deepEqual(airConditionerRows.map(m=>m.slice(1)),[
 ['2024年9月〜2025年8月','15,528','108'],
 ['2025年9月〜2026年8月','19,324','125'],
 ['2025年6〜8月','7,242','053'],
 ['2026年6〜8月','7,169','045'],
]);
for(const [i,months,verb] of [[0,12,'増加'],[2,3,'減少']]){
 // Express the published quantities in thousandths of a unit per household.
 // Two periods have 2 * months observations with a half-thousandth allowance each.
 const diff=Number(airConditionerRows[i+1][3])-Number(airConditionerRows[i][3]);
 const [low,high]=[diff-months,diff+months];
 assert.ok(verb==='増加'?low>0:high<0);
 const [min,max]=verb==='増加'?[low,high]:[-high,-low];
 assert.ok(airConditionerText.includes(`${(min/1000).toFixed(3)}〜${(max/1000).toFixed(3)}台の${verb}`));
}
for(const scope of ['丸めの影響だけを見積もった範囲','標本誤差）は含まず','全店で前年同月の64.7%','732.3万台','0004023602']) assert.ok(airConditionerText.includes(scope),scope);
console.log('PASS archive catalog: '+seen.size+' unique paths, exact bytes and SHA-256');

const oct30Article=catalog.files.find(e=>e.path==="artifacts/series/2026-10-30/people/expanded/report-ja.md");
assert.equal(oct30Article.editorial_previous_sha256,"0c8dbf9060080b783c50baa1cb51c7bdbdcae55471b5efc5e8c7900abaee2590");
assert.deepEqual(oct30Article.editorial_later_revisions,[{"date":"2026-12-04","previous_bytes":2385,"previous_sha256":"25c8a64f6f411f02eec2936ce5c1227b59bad473934f392f9b4f733d4a882790"}]);
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+oct30Article.path+')'));
const oct30Text=fs.readFileSync(path.join(root,oct30Article.path),'utf8');
for(const link of oct30Text.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,path.dirname(oct30Article.path),link[1])),link[1]);
for(const marker of ['「順位0件」という意味ではありません','15日で、そのうち最後の14日','4週間の条件には届きませんでした','午前8時30分（日本時間）に公表予定','件数は不明（`null`）','計13ケース']) assert.ok(oct30Text.includes(marker),marker);

const oct29Article=catalog.files.find(e=>e.path==="artifacts/series/2026-10-29/people/expanded/report-ja.md");
assert.equal(oct29Article.editorial_previous_sha256,"4d4875922e4c1d546a128901507eaad7c42c637171c096345224d2c4ee72c7ef");
assert.deepEqual(oct29Article.editorial_later_revisions,[{"date":"2026-12-04","previous_bytes":3132,"previous_sha256":"4f7698ea123f68df542e75d7ac04f5f9486e83ddb635222e3d0367b4e7585411"}]);
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+oct29Article.path+')'));
const oct29Text=fs.readFileSync(path.join(root,oct29Article.path),'utf8');
const oct29Dir=path.dirname(oct29Article.path);
for(const link of oct29Text.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,oct29Dir,link[1])),link[1]);
const readOct29=(name)=>JSON.parse(fs.readFileSync(path.resolve(root,oct29Dir,name),'utf8'));
const currentOct29=readOct29('app-ranks-2026-10-29.compact.json');
const previousOct28=readOct29('../../../2026-10-28/people/expanded/app-ranks-2026-10-28.compact.json');
for(const [key,label] of Object.entries({free:'無料',grossing:'売上',paid:'有料'})){
 const current=new Set(currentOct29[key].map(row=>row[1]));
 const previous=new Set(previousOct28[key].map(row=>row[1]));
 const common=[...current].filter(id=>previous.has(id)).length;
 assert.ok(oct29Text.includes(`| ${label} | ${previous.size} | ${current.size} | ${common} | ${current.size-common} | ${previous.size-common} |`));
}
for(const marker of ['計299件','10月8日と16〜29日の15日','連続観測は14日','推定で埋めていません','4週間の連続観測','Appleから受け取った応答本文は収録していない']) assert.ok(oct29Text.includes(marker),marker);

const octoberOverview=catalog.files.find(e=>e.path==='historical/markets/overview-rising-demand.md');
assert.equal(octoberOverview.editorial_previous_sha256,'f09878212a79269a25669a5b1bab465f993194aeb506642c5aa532ca7f406678');
assert.deepEqual(octoberOverview.editorial_later_revisions,[{date:'2026-12-04',previous_bytes:10001,previous_sha256:'06ed6e3a32f979b8386067f809b452be1ccb79d32101a37e877b9011d4d5cff1'},{date:'2026-12-06',previous_bytes:13591,previous_sha256:'e5e850689c19ddb386bc85ba08f6d317617901e4aee3a737c1973aabaceede5e'},{date:'2026-12-07',previous_bytes:13030,previous_sha256:'501867ba408448c9ff53e4996c6336b2f9bfcfe3f8fac6c4eef2d1ae32e18e79'}]);
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+octoberOverview.path+')'));
const overviewText=fs.readFileSync(path.join(root,octoberOverview.path),'utf8');
for(const link of overviewText.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,path.dirname(octoberOverview.path),link[1])),link[1]);
for(const marker of ['利用率を尋ねたアンケート','何分見たかを記録した日記式調査','コンビニなどで支払った分も含みます','両調査が同じ範囲の保険を集計したとは確認できず','12,854円から13,457円へ4.7%増えました','「保険全体」の額ではありません','この割合は見逃し配信に限りません','月平均393.75円','支払いは横ばい','14.9%から2025年度の36.7%','36.1%から54.8%','19.8%から2025年度の43.1%','70代の回答も含めました','両年度とも13〜79歳','1,782人、2025年度が1,800人','同じ人を追跡した調査ではありません']) assert.ok(overviewText.includes(marker),marker);
const sourceForCareLink=fs.readFileSync(path.join(root,'historical/cross-sector-findings-2026-10-08.md'),'utf8');
const careAnchor=sourceForCareLink.match(/overview-rising-demand\.md#([^)]*)/);
assert.ok(careAnchor && overviewText.split('\n').includes('### '+decodeURIComponent(careAnchor[1])));
assert.ok(!overviewText.includes('調査対象の年齢範囲は年度によって異なり'));

const archiveHome=fs.readFileSync(path.join(root,'README.md'),'utf8');
const navigationGroups=[
 ['家計の支払額と購入量','artifacts/series/2026-10-17/household/report-ja.md'],
 ['サービスへの支払いと利用・受注','artifacts/series/2026-10-27/eprescription/public-draft.md'],
 ['求人・就職','artifacts/series/2026-10-31/people/expanded/jobs-analysis.json'],
 ['メディアの利用時間とApp Store順位','artifacts/series/2026-10-30/people/expanded/report-ja.md']
];
const archiveGroups=new Map(archiveHome.split(/^### /m).slice(1).map(section=>{
 const split=section.indexOf('\n');
 return [section.slice(0,split),section.slice(split+1).split(/^## /m)[0]];
}));
for(const [heading,link] of navigationGroups) assert.ok(archiveGroups.get(heading)?.includes(']('+link+')'),heading);

const archiveDestinationList=[...new Set([...archiveHome.matchAll(/\]\((?!#)([^)]+)\)/g)].map(m=>m[1]))].sort();
assert.equal(archiveDestinationList.length,59);
assert.equal(crypto.createHash('sha256').update(archiveDestinationList.join('\n')).digest('hex'),'f05af0ebb8ab094e3ba3f4056a0be6413cc4fe109020ce59d15f730468fe29e1');
const archiveLead=archiveHome.split(/^## /m)[0];
const mainSections=[...archiveHome.matchAll(/^## (.+)$/gm)].map(m=>m[1]);
assert.deepEqual([...archiveLead.matchAll(/\]\(#([^)]+)\)/g)].map(m=>m[1]),mainSections.slice(0,3));
assert.deepEqual(mainSections.slice(0,3),['数字の比べ方','資料の見つけ方','テーマ別の記事']);
const firstSections=archiveHome.split(/^## /m);
assert.match(firstSections[1],/\]\(historical\/research-method\.md\)/);
assert.match(firstSections[2],/\]\(sources-and-validation-guide\.md\)/);
const gameIndexRow=archiveGroups.get('メディアの利用時間とApp Store順位').split('\n').find(l=>l.includes('2026-10-20/people/report-ja.md'));
assert.match(gameIndexRow,/ゲームの利用者数・遊んだ時間.*ファミ通.*数えた対象が違う.*遊んだ日の割合.*平均時間/);
const plumbingIndexRow=archiveGroups.get('サービスへの支払いと利用・受注').split('\n').find(l=>l.includes('reports/2026-10-24.md'));
assert.match(plumbingIndexRow,/給排水・衛生設備を含む工事の受注件数は住宅で減り、非住宅で増えました。非住宅のリフォーム・リニューアル工事全体の受注件数・金額とは区別/);

for(const m of archiveHome.matchAll(/]\((?!https?:|#)([^)]+)\)/g)){
 assert.ok(m[1]==='catalog.json'||seen.has(m[1]),'unlisted archive link: '+m[1]);
 assert.ok(fs.statSync(path.join(root,m[1])).isFile(),m[1]);
}

const oct20SellerInterim=catalog.files.find(e=>e.path==='artifacts/series/2026-10-20/sellers/report-ja.md');
assert.equal(oct20SellerInterim.editorial_previous_sha256,'967051a255979106dd5e33c5421b5a433eb13056295e9dfcd3f2ab716202113b');
assert.deepEqual(oct20SellerInterim.editorial_later_revisions,[
 {date:'2026-12-05',previous_bytes:2534,previous_sha256:'0007369d3cb2f14aae983e02db8520ac769c3a26cd33a0d08a79321af2665c1b'},
 {date:'2026-12-08',previous_bytes:5371,previous_sha256:'89d118b47073a98c04424d404dec12e13fe2ada2f539e10bd9953ba93715fb12'}
]);
const oct20SellerText=fs.readFileSync(path.join(root,oct20SellerInterim.path),'utf8');
for(const distinction of ['2025年4〜6月','2026年4〜6月','720万本から2026年4〜6月の1,154万本','全国の消費者が買った本数ではありません','311万本、約72%','217.2万人','209.2万人','0.97%減ります','約0.80%減ります','実際に遊ぶ人が減ったとは断定しません','全国のゲーム需要が伸びたとは判断しませんでした'])assert.ok(oct20SellerText.includes(distinction),distinction);
assert.ok(oct20SellerText.includes('[後日の照合記事](evidence-gap-review/report-ja.md)'));
assert.ok(seen.has(path.posix.join(path.posix.dirname(oct20SellerInterim.path),'evidence-gap-review/report-ja.md')));

const oct28Article=catalog.files.find(e=>e.path==='artifacts/series/2026-10-28/people/expanded/report-ja.md');
assert.equal(oct28Article.editorial_previous_sha256,'f9c9190e87081e2013666c07d655c36b4cac168e12c9c42f9a20af2cfcef0dbf');
assert.deepEqual(oct28Article.editorial_later_revisions,[{"date": "2026-12-05", "previous_bytes": 4353, "previous_sha256": "2383993dd405601525b354a8e2f75c2022f1310deb9dec7bdd0fa212753a020e"}, {"date": "2026-12-07", "previous_bytes": 5679, "previous_sha256": "11e7d5204583b6067f5c2491a944b7353a92d10272b02caadeb6a214298fb770"}]);
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+oct28Article.path+')'));
const oct28Dir=path.dirname(oct28Article.path);
const oct28Text=fs.readFileSync(path.join(root,oct28Article.path),'utf8');
for(const link of oct28Text.matchAll(/]\((?!https?:)([^)]+)\)/g)){
 assert.ok(fs.existsSync(path.resolve(root,oct28Dir,link[1])),link[1]);
}
const readOct28=name=>JSON.parse(fs.readFileSync(path.resolve(root,oct28Dir,name),'utf8'));
const currentOct28=readOct28('app-ranks-2026-10-28.compact.json');
const previousOct27=readOct28('../../../2026-10-27/people/app-ranks-2026-10-27.compact.json');
for(const [key,label] of Object.entries({free:'無料',grossing:'売上',paid:'有料'})){
 const current=new Set(currentOct28[key].map(row=>row[1]));
 const previous=new Set(previousOct27[key].map(row=>row[1]));
 const common=[...current].filter(id=>previous.has(id)).length;
 assert.ok(oct28Text.includes(`| ${label} | ${previous.size} | ${current.size} | ${common} | ${current.size-common} | ${previous.size-common} |`));
}
for(const marker of ['利用者数、利用時間、売上額を示すものではありません','10月8日と16〜28日の計14日','連続13日分','10月9〜15日の欠測は推定で埋めていません','28日に確認したのは9月分の公表予定まで','応答本文とヘッダーそのものは収録していません']) assert.ok(oct28Text.includes(marker),marker);


const oct27Article=catalog.files.find(e=>e.path==='artifacts/series/2026-10-27/people/report-ja.md');
assert.deepEqual(oct27Article.editorial_later_revisions,[{"date": "2026-12-05", "previous_bytes": 3132, "previous_sha256": "a173dfdbe4bca91f8c0a232c5e4f1a20cfe465b80fbc9176e0083969cf2c27db"}, {"date": "2026-12-07", "previous_bytes": 4855, "previous_sha256": "09d82ccc151adbeb6587756c79ae0920749d1943387164eb5ec5040ee7c02bb6"}]);
assert.ok(archiveHome.includes(']('+oct27Article.path+')'));
const oct27Dir=path.dirname(oct27Article.path);
const oct27Text=fs.readFileSync(path.join(root,oct27Article.path),'utf8');
for(const link of oct27Text.matchAll(/]\((?!https?:)([^)]+)\)/g)){
 assert.ok(fs.existsSync(path.resolve(root,oct27Dir,link[1])),link[1]);
}
const readOct27=name=>JSON.parse(fs.readFileSync(path.resolve(root,oct27Dir,name),'utf8'));
const ranksOct27=readOct27('app-ranks-2026-10-27.compact.json');
const ranksOct26=readOct27('../../2026-10-26/people/app-ranks-2026-10-26.compact.json');
for(const [key,label] of Object.entries({free:'無料',grossing:'売上',paid:'有料'})){
 const earlier=new Set(ranksOct26[key].map(row=>row[1]));
 const later=new Set(ranksOct27[key].map(row=>row[1]));
 const common=[...later].filter(id=>earlier.has(id)).length;
 assert.ok(oct27Text.includes(`| ${label} | ${earlier.size} | ${later.size} | ${common} | ${later.size-common} | ${earlier.size-common} |`));
}
for(const detail of ['現在のApp Store順位や求人状況ではありません','利用者数、利用時間、売上額のいずれも示しません','計13日で、連続したのは12日','10月9〜15日に取得できなかった順位は推定で埋めていません','応答本文とヘッダー自体はありません']){
 assert.ok(oct27Text.includes(detail),detail);
}

const householdCompanion=catalog.files.find(e=>e.path==='historical/household-findings-2026-10-08.md');
assert.deepEqual(householdCompanion.editorial_later_revisions,[{date:'2026-12-06',previous_bytes:7797,previous_sha256:'9274a282d6be69d25c8a0db55ea524e7519bcddfa888153bd29c61f32f201dd2'}]);
const householdOriginalPath='historical/household-findings-2026-10-08.json';
const householdOriginal=catalog.files.find(e=>e.path===householdOriginalPath);
assert.equal(householdOriginal.sha256,'81d0648e2df316093cb5280ee8d6a9c60ea9d635ad22598193d8a4000a8efff4');
assert.ok(archiveHome.includes(']('+householdCompanion.path+')'));
const householdCompanionText=fs.readFileSync(path.join(root,householdCompanion.path),'utf8');
assert.ok(householdCompanionText.includes(']('+path.basename(householdOriginalPath)+')'));
for(const link of householdCompanionText.matchAll(/]\((?!https?:)([^)]+)\)/g)){
 assert.ok(fs.existsSync(path.resolve(root,path.dirname(householdCompanion.path),link[1])),link[1]);
}
const householdSource=JSON.parse(fs.readFileSync(path.join(root,householdOriginalPath),'utf8'));
for(const id of Object.values(householdSource.source_identifiers)) assert.ok(householdCompanionText.includes(id),id);
for(const marker of ['12,854.42円','13,457円','購入量も35%増','購入量は39%増','発泡酒の32%減と焼酎の15%減','5.5%少なく','約31%増','約3%減','80.6%','76.2%','宿泊で16%','パック旅行で18%','32%を利用回数の伸び率には使いません','全国で539万人','4〜5倍','1日約30件を7日間','そのまま再実行できる状態ではありません','コンビニなどで支払った場合も入ります','総務省が公表する保険の総額ではありません','161,689円から2025年8月〜2026年7月の159,846円']){
 assert.ok(householdCompanionText.includes(marker),marker);
}

const sellerMemoPath='historical/seller-findings-2026-10-08.json';
const sellerArticlePath='historical/seller-findings-2026-10-08.md';
assert.deepEqual(catalog.files.find(e=>e.path===sellerArticlePath).editorial_later_revisions,[{
 date:'2026-12-07',previous_bytes:5450,previous_sha256:'c64f006b9212fbd84e880101a2947f38f8c0aa44f22382f89ad297b004254252'
},{
 date:'2026-12-08',previous_bytes:5510,previous_sha256:'78db1120a25bbcd8903768dd330c719b2adb6c17955bb4d220c261da754369b3'
}]);
assert.equal(catalog.files.find(e=>e.path===sellerMemoPath).sha256,'656c5486a7b5a687e67101033788058ab8d0441053f597a82a6d46215aed2b93');
assert.ok(archiveHome.includes(']('+sellerArticlePath+')'));
const sellerArticle=fs.readFileSync(path.join(root,sellerArticlePath),'utf8');
assert.ok(sellerArticle.includes(']('+path.basename(sellerMemoPath)+')'));
for(const link of sellerArticle.matchAll(/]\((?!https?:)([^)]+)\)/g)){
 assert.ok(fs.existsSync(path.resolve(root,path.dirname(sellerArticlePath),link[1])),link[1]);
}
const sellerOriginal=JSON.parse(fs.readFileSync(path.join(root,sellerMemoPath),'utf8'));
for(const group of ['METI_2024_sales_growth_pct','quantity_comparisons_as_recorded','MIC_2025_nominal_sales_growth_pct']){
 for(const rate of Object.values(sellerOriginal[group])) assert.ok(sellerArticle.includes(Math.abs(rate)+'%'),rate);
}
assert.ok(sellerArticle.includes(Math.abs(sellerOriginal.driving_school_graduates_2019_2025_change_pct)+'%'));
for(const marker of ['2024年12月','リンク係数','事業従事者数','比較した期間の両端を特定できませんでした','2022年の受験条件の緩和','どれだけが制度変更によるものかは分かりません','同じ期間・同じ対象で比べれば','2024年に前年比6.5%増え、2025年には10.1%増えました','7.0%増から13.7%増','メモが使った年次表の該当行は照合できていません','列39、インターネット附随サービス業は列40','m202609.pdf#page=6','10月8日の全項目を再計算したわけではありません','再現することはできません']){
 assert.ok(sellerArticle.includes(marker),marker);
}

const researchMemoPath='historical/research-findings-2026-09-27-to-10-08.json';
const researchArticlePath='historical/research-findings-2026-09-27-to-10-08.md';
assert.deepEqual(catalog.files.find(e=>e.path===researchArticlePath).editorial_later_revisions,[{date:'2026-12-06',previous_bytes:5231,previous_sha256:'da32fa2129a5875286ea7979ba7df120b849a0a857aedaba2c1baecff269606b'},{date:'2026-12-08',previous_bytes:5914,previous_sha256:'f383e6fa85395762bfaff7c99c8f57082528a1c0b49fd8a5dc728314cad63614'}]);
assert.equal(catalog.files.find(e=>e.path===researchMemoPath).sha256,"4be632263983eccf40d16ebf4fe87690cefc79daf3498ca52035244c365f2956");
assert.ok(archiveHome.includes(']('+researchArticlePath+')'));
const researchArticle=fs.readFileSync(path.join(root,researchArticlePath),'utf8');
const researchOriginal=JSON.parse(fs.readFileSync(path.join(root,researchMemoPath),'utf8'));
assert.match(researchArticle,/生成AIを使った経験があるという回答は75%.*ルールや制限が定められていないという回答は70%/);
assert.match(researchArticle,/15\.2%を計算した期間.*同じ期間の数字としては使いません/);
assert.match(researchArticle,/同じ世帯の保険料を手続きの経路別に分けたデータではありません/);
assert.equal([...researchArticle.matchAll(/^### /gm)].length,researchOriginal.findings.length);
assert.ok(researchArticle.includes(']('+path.basename(researchMemoPath)+')'));
for(const link of researchArticle.matchAll(/]\((?!https?:)([^)]+)\)/g)){
 assert.ok(fs.existsSync(path.resolve(root,path.dirname(researchArticlePath),link[1])),link[1]);
}
for(const marker of ['1.5ポイント','75%','70%','14.9%から36.7%','36.1%から54.8%','581円から2025年の1,262円','15.2%を計算した期間','12,854.42円から13,457円','1.14%減','割合は求めません','コンビニなどで支払った場合も含みます','約1割減','交付決定資料4点には事業計画名が載っていませんでした']){
 assert.ok(researchArticle.includes(marker),marker);
}

const inventorySourcePath='historical/sector-evidence-inventory.json';
const inventoryReaderPath='historical/sector-evidence-inventory.md';
assert.equal(catalog.files.find(e=>e.path===inventorySourcePath).sha256,"3719174ba33139ae74fa978933e5066e4e25bc98a2c03d1b231bcc642bfe804d");
for(const target of [inventorySourcePath,inventoryReaderPath]) assert.ok(archiveHome.includes(']('+target+')'));
const inventoryArticle=fs.readFileSync(path.join(root,inventoryReaderPath),'utf8');
assert.deepEqual(catalog.files.find(e=>e.path===inventoryReaderPath).editorial_later_revisions,[{"date": "2026-12-07", "previous_bytes": 21481, "previous_sha256": "65b13342176c6a2fd4468553404622cbb4a1df976f2d538fa7ed19799a90ac24"}, {"date": "2026-12-07", "previous_bytes": 22699, "previous_sha256": "2e32952bd4d30d3e3904fb07014f5f83388860d61ef81c43d130db7069086d54"}, {"date": "2026-12-07", "previous_bytes": 24244, "previous_sha256": "ff817cd0fc04ef4e26376ec799ba8c0919e5ee712be5c9656b7e26e934e8eed6"}, {"date": "2026-12-07", "previous_bytes": 25520, "previous_sha256": "07ad6e3e67b996b037eadfe94a4d7f9e7398602dabbbef2092641d86df23f4ab"}]);
const municipalInventory = inventoryArticle.split('### 23. 自治体の基幹業務システムの標準化\n', 2)[1].split('### 24.', 1)[0];
assert.match(municipalInventory, /2026年3月末.*digital\.go\.jp\/policies\/local_governments.*34,366システムのうち10,013システム（29\.1%）/);
assert.match(municipalInventory, /2026年度以降にならざるを得ない.*システム.*自治体の数や調達契約の件数ではありません/);
assert.match(municipalInventory, /今後の発注件数や支出額は分かりません/);
assert.match(municipalInventory, /「工場」が何を指すのかは、元の記録では確認できません/);
const buildingInventory = inventoryArticle.split('### 24. ビルメンテナンス・施設管理\n', 2)[1].split('### 25.', 1)[0];
assert.match(buildingInventory, /1,060件の有効回答.*本社908件.*88\.5%/);
assert.match(buildingInventory, /点検報告アプリを導入したかは尋ねていません/);
assert.match(buildingInventory, /530人/);
assert.match(buildingInventory, /有効回答.*181件.*紙だけが114件、紙と電子の併用が49件、電子だけが10件で、計173件/);
assert.match(buildingInventory, /両方導入した割合を16%/);
const buildingFollowUp = inventoryArticle.split('### 42. ビルメンテナンス・施設管理（10月4日）\n', 2)[1].split('### 43.', 1)[0];
assert.match(buildingFollowUp, /いずれも事業所のアプリ導入率には使いませんでした/);
const manifestInventory = inventoryArticle.split('### 20. 産業廃棄物の電子マニフェスト\n', 2)[1].split('## 21〜31', 1)[0];
assert.match(manifestInventory, /全国推計.*固定の基準量（1億6,000万トン）/);
assert.match(manifestInventory, /2024年度の64\.5%.*2025年度の約66\.5%/);
assert.match(manifestInventory, /2030年度までに75%.*国の目標/);
assert.match(manifestInventory, /電子登録全体の35\.4%/);
assert.match(manifestInventory, /314,508者のうち.*建設業は9\.6%/);
assert.match(manifestInventory, /建設業者の何割が加入したかは分かりません/);
const logisticsInventory = inventoryArticle.split('### 9. 物流\n', 2)[1].split('### 10. 人事・労務', 1)[0];
for (const token of ['重量9万トン以上', '保有車両150台以上', '保管量70万トン以上', '2026年10月末', '2027年7月末',
    '2025年4〜8月', '荷待ちが1時間', '荷役が48分', '作業が14分', '2時間2分には運転や休憩は含まれません',
    '拘束時間は平均10時間13分', '全面施行より前', '専用ソフトの利用が増えたかは分かりません']) {
  assert.ok(logisticsInventory.includes(token),token);
}

const inventorySource=JSON.parse(fs.readFileSync(path.join(root,inventorySourcePath),'utf8'));
assert.deepEqual([...inventoryArticle.matchAll(/^### (\d+)\. /gm)].map(m=>Number(m[1])),inventorySource.sectors.map((_,i)=>i+1));
assert.equal(inventorySource.sectors.filter(e=>!('historical_evidence_status' in e)).length,7);
assert.ok(inventoryArticle.includes(']('+path.basename(inventorySourcePath)+')'));
for(const marker of ['保存先は空欄','各割合の分母はこの行からは確かめられません','見た」だけで出典や数値を今回検証し直したことにはなりません','42〜48には当時の区分が記録されていません','42.6%から44.1%へ1.5ポイント','1,229,151件（10.4%減）','第2回の5,000件の枠','紙やExcelのまま']){
 assert.ok(inventoryArticle.includes(marker),marker);
}

const crossSectorSourcePath='historical/cross-sector-findings-2026-10-08.json';
const crossSectorReaderPath='historical/cross-sector-findings-2026-10-08.md';
assert.equal(catalog.files.find(e=>e.path===crossSectorSourcePath).sha256,"653b7e15dbe2c78914c5268e54ce7b1ec1e0890c1eb9240cdf6d65816e7a92a6");
assert.ok(archiveHome.includes(']('+crossSectorReaderPath+')'));
const crossSectorArticle=fs.readFileSync(path.join(root,crossSectorReaderPath),'utf8');
assert.deepEqual(catalog.files.find(e=>e.path===crossSectorReaderPath).editorial_later_revisions,[{date:'2026-12-07',previous_bytes:6715,previous_sha256:'a4ea0d9e8929e5438fad18be62fda80746d7e43087995809a92b126a58e18cc2'}]);
const mediaReading = crossSectorArticle.split('## 1. ', 2)[1].split('## 2. ', 1)[0];
assert.match(mediaReading, /soumu\.go\.jp\/main_content\/001079136\.pdf/);
assert.match(mediaReading, /2020年度の値を出し直す際、当時は参考扱いだった70代の回答も含めました。表の値はどちらの年度も13〜79歳/);
assert.match(mediaReading, /2020年度が1,782人、2025年度が1,800人で、同じ人を追跡した比較ではありません/);
assert.match(mediaReading, /\| TikTok \| 14\.9% \| 36\.7% \|/);
assert.match(mediaReading, /\| Instagram \| 36\.1% \| 54\.8% \|/);
assert.match(mediaReading, /\| テレビ局のオンデマンド型番組配信 \| 19\.8% \| 43\.1% \|/);

const crossSectorSource=JSON.parse(fs.readFileSync(path.join(root,crossSectorSourcePath),'utf8'));
assert.deepEqual([...crossSectorArticle.matchAll(/^## (\d+)\. /gm)].map(m=>Number(m[1])),crossSectorSource.findings.map((_,i)=>i+1));
assert.ok(crossSectorArticle.includes(']('+path.basename(crossSectorSourcePath)+')'));
for(const link of crossSectorArticle.matchAll(/]\((?!https?:)([^)]+)\)/g)){
 assert.ok(fs.existsSync(path.resolve(root,path.dirname(crossSectorReaderPath),link[1].split('#')[0])),link[1]);
}
for(const marker of ['14.9%','36.7%','36.1%','54.8%','19.8%','43.1%','13〜79歳','5%台','交換件数','7.6%','約6%','161万','195万','約21%','約8%','13%','15%','8.6%','4,460万','1.14倍','443億','805億','約8割','405.7万','18%','12.3%','約13%','2022年','8〜9割','5.9%から15.7%','分類764','2.8%','URLが残っているわけではありません']){
 assert.ok(crossSectorArticle.includes(marker),marker);
}

const octoberSummarySourcePath='context/historical-summary-2026-10-16-to-11-01.json';
const octoberSummaryReaderPath='context/historical-summary-2026-10-16-to-11-01.md';
assert.equal(catalog.files.find(e=>e.path===octoberSummarySourcePath).sha256,"52fd54e376d8abac213c1f99f2857be1a697ffdb4d80f59a84ec1c840d458493");
for(const target of [octoberSummarySourcePath,octoberSummaryReaderPath]) assert.ok(archiveHome.includes(']('+target+')'));
const octoberSummaryArticle=fs.readFileSync(path.join(root,octoberSummaryReaderPath),'utf8');
assert.match(octoberSummaryArticle,/各見出しには調査日を示し/);
assert.match(octoberSummaryArticle,/掲載が0件だったという意味ではありません/);
assert.match(octoberSummaryArticle,/職業別の系列を再集計したわけではありません/);
for(const source of ['https://anka-kashi.com/images/statistics/r07.pdf#page=8','https://www.mhlw.go.jp/stf/newpage_76960.html','https://www.stat.go.jp/data/kakei/sokuhou/tsuki/index.html']){
 assert.ok(octoberSummaryArticle.includes(source),source);
}
const octoberSummarySource=JSON.parse(fs.readFileSync(path.join(root,octoberSummarySourcePath),'utf8'));
const monthAndDay=octoberSummarySource.records.map(({analysis_date})=>analysis_date.split('-').slice(1).map(Number));
assert.deepEqual([...octoberSummaryArticle.matchAll(/^## (\d+)月(\d+)日：/gm)].map(m=>m.slice(1).map(Number)),monthAndDay);
assert.ok(octoberSummaryArticle.includes(']('+path.basename(octoberSummarySourcePath)+')'));
for(const link of octoberSummaryArticle.matchAll(/]\((?!https?:)([^)]+)\)/g)){
 assert.ok(fs.existsSync(path.resolve(root,path.dirname(octoberSummaryReaderPath),link[1].split('#')[0])),link[1]);
}
for(const marker of ['69.0分','76.1分','427円','572円','2,494グラム','2,501グラム','48.6%','7.0%','104.3','9,238円','13,386円','45.6%','7.2%減','5,672円','7,237円','11.7%減','34.9%増','3.6%増','8,150円','10,302円','2,588人','2,904人','11.3%増','24.4%','約16%','約15%減','22.5%','32.2%','24.0%','4,035円','4,938円','4,801円','4,554円','4,379円','6,544円','114.8','107.6','106.7','97.3','14日','連続は13日','約0.24%減','10,467円','13.3%減','9.0%減','12.6%増','7,064円','8,358円','連続取得はこの時点で1日','17.4%増','14.4%増','5.9%減','連続取得は2日']){
 assert.ok(octoberSummaryArticle.includes(marker),marker);
}

const observationsGuidePath='context/observations-guide.md';
const observationsGuide=fs.readFileSync(path.join(root,observationsGuidePath),'utf8');
assert.ok(archiveHome.includes(']('+observationsGuidePath+')'));
assert.deepEqual(catalog.files.find(x=>x.path===observationsGuidePath).editorial_later_revisions,[{"date": "2026-12-06", "previous_bytes": 17319, "previous_sha256": "e2a48377acee1066dbeaca1dbfd2317e98072fa348cf5a14709b19c60511922d"}, {"date": "2026-12-06", "previous_bytes": 17968, "previous_sha256": "0882dc508cbde26e2e0aa37c02c392436e40913637e79399024703b0b160ab1f"}, {"date": "2026-12-06", "previous_bytes": 18199, "previous_sha256": "0319f888a66c35f8b6443c350d5428286e8687b9af40cd6c0e5cddcbddb9d970"}, {"date": "2026-12-07", "previous_bytes": 18313, "previous_sha256": "3cc74583d0492d66bfeac07fe2fc0f2f01a767161ec1d163aafa7e99acd0cdc1"}, {"date":"2026-12-08","previous_bytes":18543,"previous_sha256":"637b916af8e7d850571ab3e54e526b185718249258ffa9fa74513349d34fd285"}]);
assert.deepEqual(catalog.files.find(x=>x.path===octoberSummaryReaderPath).editorial_later_revisions,[{"date": "2026-12-06", "previous_bytes": 10338, "previous_sha256": "f2deedc2a000ee76392d981c0d4ca96c90a5f21e43fdf1ce36b28f4bea10f8a9"}, {"date": "2026-12-06", "previous_bytes": 10474, "previous_sha256": "8d4d39079560c0528abe19128850be12eca5e60448a126b796f7bb6ed6215fae"},{"date":"2026-12-08","previous_bytes":10611,"previous_sha256":"908157d9232711e602561dab6b37c2cfd8dbadeed5e0b53e8be2bd765e83f1b8"}]);
const travelMarketFile='markets/foreign-package-travel.md';
const travelMarket=catalog.files.find(x=>x.path===travelMarketFile);
const travelMarketText=fs.readFileSync(path.join(root,travelMarketFile),'utf8');
assert.deepEqual(travelMarket.editorial_later_revisions,[{"date": "2026-11-23", "previous_bytes": 2929, "previous_sha256": "46a512d2bb99c4f111a19d3d4240076a41cafd417a6a392a0d656bc712630c9b"}, {"date": "2026-12-06", "previous_bytes": 3211, "previous_sha256": "029682f64644e6241c6969eb2fb818af82b56e3c1be08629741cb3200c8cf358"},{"date":"2026-12-08","previous_bytes":3442,"previous_sha256":"da8a9960bed877468813fdf4fd1831b384cc926822cd8d7031018b6ccf807dc2"}]);
for(const publicText of [observationsGuide,octoberSummaryArticle,travelCpiText,travelMarketText]){
 assert.match(publicText,/支出を記録した月|家計簿に記録した月/);
 assert.match(publicText,/出発月/);
}
assert.match(travelMarketText,/45\.6%増は参考値/);
assert.equal(travelMarket.sha256,"fc27685f8d4c355c3071130942a68a1859ca63d3d61b3649427f389aab87bc5f");
for(const evidence of ['26,877円','26,125円','36,115円','39,511円','1人当たり8.4%増','4月、6月、7月の3か月','002010962.pdf','002012282.pdf','002018552.pdf']){
 assert.ok(travelMarketText.includes(evidence),evidence);
}
assert.doesNotMatch(octoberSummaryArticle,/対象をそろえた物価指数/);
const coffeeReportLink='../artifacts/series/2026-10-16/coffee-05/report.md';
assert.ok(fs.existsSync(path.resolve(root,'context',coffeeReportLink)));
const coffeeSummary=octoberSummaryArticle.split('## 10月16日：')[1].split('## 10月18日：')[0].split('\n\n').find(p=>p.includes('2,494グラム'));
const coffeeGuideParagraph=observationsGuide.match(/^5\. \[コーヒーの支払額と推計購入量\].*$/m)?.[0];
for(const section of [coffeeSummary,coffeeGuideParagraph]){
 assert.ok(section?.includes(']('+coffeeReportLink+')'));
 assert.match(section,/家計調査の推計購入量は2,494グラムから2,501グラム/);
}
assert.match(coffeeGuideParagraph,/100グラム当たりの支払額は推計購入量を使って計算/);

const plumbingObservation=observationsGuide.match(/^18\. \[給排水工事\].*$/m)?.[0];
assert.ok(plumbingObservation,'Archived plumbing observation 18 not found');
assert.match(plumbingObservation,/2026年4〜6月の給排水・衛生設備工事の受注件数.*住宅が11\.7%減（490,389件）、非住宅が34\.9%増（195,733件）/);
assert.match(plumbingObservation,/そちらは非住宅の改修工事全体の受注額/);
assert.match(plumbingObservation,/002021195\.pdf#page=7/);
const plumbingFollowup=observationsGuide.match(/^7\. 地図外の調査候補.*$/m)?.[0];
assert.ok(plumbingFollowup,'Nonresidential renovation follow-up 7 not found');
assert.match(plumbingFollowup,/受注件数が31\.3%、受注額が34\.9%増/);
assert.match(plumbingFollowup,/給排水・衛生設備工事の受注件数とは別の集計/);
const observationsRoot=path.join(root,'context');
const observationSnapshots=[1,2,3,4,5].map(i=>{
 const name='observations-'+i+'.json';
 assert.ok(observationsGuide.includes(']('+name+')'));
 return JSON.parse(fs.readFileSync(path.join(observationsRoot,name),'utf8'));
});
assert.deepEqual(observationSnapshots.map(x=>x.last_investigated_date),['2026-10-31','2026-10-27','2026-10-28','2026-10-29','2026-10-30']);
const observationKeys=new Map();
for(const snapshot of observationSnapshots){
 assert.equal(snapshot.current_market_claims_verified,false);
 assert.equal(snapshot.new_observations.length,new Set(snapshot.new_observations.map(x=>x.id??JSON.stringify([x.date,x.stage,x.topic]))).size);
 for(const x of snapshot.new_observations){
  const key=x.id??JSON.stringify([x.date,x.stage,x.topic]), bucket=observationKeys.get(key)??[];
  if(bucket.length) assert.deepEqual(x,bucket[0],key);
  bucket.push(x);
  observationKeys.set(key,bucket);
 }
}
assert.equal(observationSnapshots.reduce((n,x)=>n+x.new_observations.length,0),131);
assert.equal(observationKeys.size,30);
for(const snapshot of observationSnapshots){
 const original=snapshot.new_observations.find(x=>x.topic==='microwave_45X');
 assert.ok(original);
 assert.equal(original.growth_promoted,false);
 assert.match(original.finding,/displayed monthly quantitysum \.048→\.055 but recent3months \.010→\.009/);
}

assert.equal([...observationKeys.values()].filter(xs=>xs.length===5).length,22);
const followupIds=observationSnapshots[0].candidate_followups.map(x=>x.id);
assert.equal(new Set(followupIds).size,11);
for(const x of observationSnapshots) assert.deepEqual(x.candidate_followups.map(r=>r.id),followupIds);
assert.deepEqual(followupIds.filter(id=>new Set(observationSnapshots.map(x=>JSON.stringify(x.candidate_followups.find(r=>r.id===id)))).size>1),['app-rank-continuity','household-ranking-classification-audit']);
assert.deepEqual(observationsGuide.split(/^## /m).filter(x=>/^\d+件の|^10月28日以降/.test(x)).map(x=>[...x.matchAll(/^\d+\. /gm)].length),[22,8,11]);
for(const marker of ['131行','観測は30件','累計15日分、連続14日','累計16日分・連続1日','13.34%減','3.15%減','4週間の条件','現在の需要を測り直したものではありません']){
 assert.ok(observationsGuide.includes(marker),marker);
}
for(const link of observationsGuide.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(observationsRoot,link[1].split('#')[0])),link[1]);

const releaseGuidePath='context/release-calendar-guide.md';
const releaseGuide=fs.readFileSync(path.join(root,releaseGuidePath),'utf8');
assert.deepEqual(catalog.files.find(e=>e.path===releaseGuidePath).editorial_later_revisions,[{date:'2026-12-07',previous_bytes:6005,previous_sha256:'e0da77d1ba62a8ac6569aa4893185a56d3bc91366425c491626dfbaa3152e4ac'},{date:'2026-12-08',previous_bytes:6317,previous_sha256:'5dab88d766bf5f13511bf3a3e6c94b319458cfbe7c180b8eae39e218ba7bf5b8'}]);
assert.match(releaseGuide, /10月30日に公表しました。.*10月31日午前3時7分/);
assert.match(releaseGuide, /10月27日午前3時11分42秒（日本時間、原記録は10月26日18時11分42秒 UTC）/);
assert.match(releaseGuide, /10月31日午前3時7分16\.915162秒（日本時間、原記録は10月30日18時07分16\.915162秒 UTC）/);
assert.match(releaseGuide, /7月の速報 .*m202607\.pdf.*8月の速報 .*m202608\.pdf.*PDF全体ではありません/);
assert.match(releaseGuide, /求人統計の行がありません。行がないだけでは、統計が未公表だったとは言えません/);
assert.match(releaseGuide, /メーカー団体の公表予定を11月19日14時ごろ.*実際に結果が公表されたかも、何台出荷されたかも分かりません/);

assert.ok(archiveHome.includes(']('+releaseGuidePath+')'));
const releaseSnapshots=[1,2,3].map(i=>{
 const file='release-calendar-'+i+'.json';
 assert.ok(releaseGuide.includes(']('+file+')'));
 return JSON.parse(fs.readFileSync(path.join(root,'context',file),'utf8'));
});
const releaseRows=releaseSnapshots.map(s=>s.release_calendar_as_recorded);
const jobsReleaseId='jobs-2026-09';
assert.deepEqual(releaseRows.map(r=>r.length),[11,10,11]);
for(const rows of releaseRows) assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
assert.equal(new Set(releaseRows.flat().map(r=>r.id)).size,11);
for(const rows of releaseRows) assert.deepEqual(rows.filter(r=>r.id!==jobsReleaseId),releaseRows[1]);
const archivedJobsRelease=releaseRows[0].find(r=>r.id===jobsReleaseId);
assert.equal(archivedJobsRelease.official_release_date,'2026-10-30');
assert.equal(archivedJobsRelease.actual_publication_confirmed,true);
assert.equal(archivedJobsRelease.latest_observed_period,'2026-09');
const archivedJobsBeforeRelease=releaseRows[2].find(r=>r.id===jobsReleaseId);
assert.equal(archivedJobsBeforeRelease.date_checked_at,'2026-10-28');
assert.equal(Object.hasOwn(archivedJobsBeforeRelease,'official_release_date'),false);
assert.equal(Object.hasOwn(archivedJobsBeforeRelease,'actual_publication_confirmed'),false);
for(const s of releaseSnapshots) assert.deepEqual(s.candidate_evidence_conditions,releaseSnapshots[0].candidate_evidence_conditions);
assert.equal(Object.keys(releaseSnapshots[0].candidate_evidence_conditions).length,5);
const serviceReleaseRecord='artifacts/series/2026-10-23/sellers/service-august-release-check.json';
const serviceReleaseRecordData=JSON.parse(fs.readFileSync(path.join(root,serviceReleaseRecord),'utf8'));
assert.ok(releaseRows[1].find(r=>r.id==='service-industry-2026-08').source.endsWith('/m202607.pdf'));
assert.ok(serviceReleaseRecordData.sources.some(r=>r.period==='2026-08'&&r.url.endsWith('/m202608.pdf')));
for(const marker of ['計32行','11件','10件','2026年12月中旬','11月19日14時ごろ','公表時刻とは別','m202607.pdf','m202608.pdf','現在の公表予定や直近の結果を確認したものではありません']) assert.ok(releaseGuide.includes(marker),marker);
for(const link of releaseGuide.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,'context',link[1].split('#')[0])),link[1]);

const searchGuidePath='context/search-findings-guide.md';
const searchGuide=fs.readFileSync(path.join(root,searchGuidePath),'utf8');
assert.ok(archiveHome.includes(']('+searchGuidePath+')'));
assert.match(searchGuide,/12月7日の原典照合.*263分を採用/);
assert.deepEqual(catalog.files.find(x=>x.path===searchGuidePath).editorial_later_revisions,[
 {date:'2026-12-07',previous_bytes:10283,previous_sha256:'9c64178c9b107d1608318a249fbd5ace68621be5017cd3ea3564dea971d5100d'},
 {date:'2026-12-08',previous_bytes:10442,previous_sha256:'c25457eab938b4d739c3428cbbb300b7186b56b03baf99bb32362532a3bd51b4'}
]);
const microwaveGuidePath='artifacts/series/2026-10-22/household/report-ja.md';
const microwaveBasis=fs.readFileSync(path.join(root,microwaveGuidePath),'utf8');
const microwaveObservation=observationsGuide.match(/^15\. \[電子レンジ\][\s\S]*?(?=^16\. )/m)?.[0];
const microwaveSearch=searchGuide.match(/^\| 10月22日 \|.*$/m)?.[0];
for(const section of [microwaveObservation,microwaveSearch]){
 assert.ok(section?.includes('](../'+microwaveGuidePath+')'));
 assert.match(section,/12か月で(?:は)?0\.048台から0\.055台、6〜8月で(?:は)?0\.010台から0\.009台/);
 assert.doesNotMatch(section,/12か月で購入台数が増え/);
}
assert.match(microwaveSearch,/公表値の丸めだけを考慮しても、どちらの期間も増減の方向は断定できません/);
assert.match(microwaveObservation,/0を含むため、丸める前の推計値が増えたか減ったかは断定できません/);
assert.match(microwaveObservation,/調査対象に選ばれた世帯によるばらつきは含まれません/);
for(const range of ['−0.005〜+0.019','−0.004〜+0.002','+0.007〜+0.017']){
 assert.ok(microwaveBasis.includes(range),range);
 assert.ok(microwaveObservation.includes(range+'台'),range);
}
assert.match(observationsGuide,/40分、2025年42分.*3分増.*合計.*263分/);
assert.match(oct18Text,/概要.*267分.*本文と図11は263分/);
assert.match(oct18Text,/northern-ireland-report\.pdf\?v=423149#page=9/);
assert.match(oct18Text,/地域版は別の測定ではない/);
const searchJsons=[1,2,3,4,5].map(i=>{
 const p='search-findings-'+i+'.json';
 assert.ok(searchGuide.includes(']('+p+')'));
 return JSON.parse(fs.readFileSync(path.join(root,'context',p),'utf8'));
});
assert.deepEqual(searchJsons.map(r=>r.length),[43,36,37,38,42]);
assert.equal(searchJsons.flat().length,196);
const canonicalSearch=x=>Array.isArray(x)?x.map(canonicalSearch):x!==null&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonicalSearch(x[k])])):x;
const searchRowSets=searchJsons.map(xs=>new Set(xs.map(x=>JSON.stringify(canonicalSearch(x)))));
searchRowSets.forEach((s,i)=>assert.equal(s.size,searchJsons[i].length));
const searchAllKeys=[...new Set(searchRowSets.flatMap(s=>[...s]))];
assert.equal(searchAllKeys.length,43);
assert.equal(searchAllKeys.filter(k=>searchRowSets.every(s=>s.has(k))).length,36);
const chronologicalSearchOrder=[1,2,3,4,0].map(i=>searchRowSets[i]);
for(let i=1;i<chronologicalSearchOrder.length;i++) for(const key of chronologicalSearchOrder[i-1]) assert.ok(chronologicalSearchOrder[i].has(key));
const searchDateCounts=new Map();
for(const key of searchAllKeys){
 const row=JSON.parse(key),date=Number((row.date_jst??row.date).split('-')[2]);
 searchDateCounts.set(date,(searchDateCounts.get(date)??0)+1);
}
assert.deepEqual([...searchGuide.matchAll(/^\| 10月(\d+)日 \| (\d+) \|/gm)].map(x=>x.slice(1).map(Number)),[...searchDateCounts].sort((a,b)=>a[0]-b[0]));
for(const marker of ['196行','43件','36件','HTTP 429','約45.57%増','中断前の検索をすべて再現','3種類は取得に失敗','13件のテスト','第21表','現在の需要や、各資料が今も取得できるかは確認していません']) assert.ok(searchGuide.includes(marker),marker);
for(const link of searchGuide.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,'context',link[1].split('#')[0])),link[1]);

const sourceGuidePath='sources-and-validation-guide.md';
const sourceGuide=fs.readFileSync(path.join(root,sourceGuidePath),'utf8');
assert.deepEqual(catalog.files.find(entry=>entry.path===sourceGuidePath).editorial_later_revisions,[{
 date:'2026-12-07',previous_bytes:3367,previous_sha256:'00a76d8ec79a708fffe5e86c14b8224ee8072d1994642eaee5266ee3c816e787'
}]);
for(const marker of ['組の数は2,674件','掲載先だけを重複なく数えると112ファイル','ビューアーがブラウザーで正しく動くかを確かめることも、この検査には含めていません']) assert.ok(sourceGuide.includes(marker),marker);
assert.ok(archiveHome.includes(']('+sourceGuidePath+')'));
const sourceEntries=JSON.parse(fs.readFileSync(path.join(root,'sources.json'),'utf8')).sources;
const rawURLs=new Set(sourceEntries.map(e=>e.url));
const uniqueSourcePaths=new Set(sourceEntries.flatMap(e=>e.mentioned_in));
const sourceHosts=sourceEntries.map(e=>e.url.match(/^https?:\/\/([^/]+)/)?.[1]?.toLowerCase());
assert.equal(sourceEntries.length,610);
assert.equal(rawURLs.size,610);
assert.equal(new Set(sourceHosts).size,47);
assert.equal(sourceHosts.filter(h=>h==='apps.apple.com').length,404);
assert.equal(sourceEntries.reduce((n,e)=>n+e.mentioned_in.length,0),2674);
assert.equal(uniqueSourcePaths.size,112);
for(const p of uniqueSourcePaths) assert.ok(fs.existsSync(path.resolve(root,p)),p);
assert.ok(sourceEntries.some(e=>e.url.includes('https://anka-kashi.com/images/statistics/r07.pdf') && e.url.includes('総務省CPI')));
const savedVerification=JSON.parse(fs.readFileSync(path.join(root,'validation.json'),'utf8'));
assert.ok(savedVerification.not_performed.includes('Fresh retrieval and validation of every external source URL'));
assert.equal(savedVerification.checks.find(x=>x.name.includes('Standalone app rank')).snapshots.length,15);
for(const marker of ['610件','47種類','2,674件','112ファイル','404件','140ファイル','11ファイル','順位は欠測','5系列','照合値が一致しませんでした']) assert.ok(sourceGuide.includes(marker),marker);
for(const link of sourceGuide.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,link[1].split('#')[0])),link[1]);

const coffeeReader=fs.readFileSync(path.join(root,coffee.path),'utf8');
assert.ok(archiveHome.includes(']('+coffee.path+')'));
for(const link of coffeeReader.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.existsSync(path.resolve(root,path.dirname(coffee.path),link[1])),link[1]);
const coffeeObservation=JSON.parse(fs.readFileSync(path.join(root,'context/observations-1.json'),'utf8')).new_observations.find(o=>o.id==='2026-10-16-coffee-latest12');
assert.deepEqual(coffeeObservation.quantity_g,[2494,2501]);
assert.deepEqual(coffeeObservation.expenditure_yen,[8696,11088]);
assert.equal(((11088/8696-1)*100).toFixed(1),'27.5');
assert.equal(((2501/2494-1)*100).toFixed(2),'0.28');
assert.equal(((270238/266016-1)*100).toFixed(1),'1.6');
for(const marker of ['27.5%増','0.28%増','8,696円','11,088円','2,494グラム','2,501グラム','348.68円','443.34円','270,238トン','266,016トン','1.6%増','生豆に換算','2026年1〜8月','対象・期間をそろえた販売数量']) assert.ok(coffeeReader.includes(marker),marker);
for(const marker of ['推計購入量はほぼ横ばい','購入量（推計）','調査世帯の6分の1','平均価格で割って',
 '数量と別の資料で確認した値ではありません','https://www.stat.go.jp/data/kakei/2025np/pdf/gaiyou.pdf#page=10']) assert.ok(coffeeReader.includes(marker),marker);
assert.equal((100*(2501/2494-1)).toFixed(2),'0.28');
assert.equal((100*8696/2494).toFixed(2),'348.68');
assert.equal((100*11088/2501).toFixed(2),'443.34');

const overlapOriginal='artifacts/series/2026-11-01/jobs-overlap.json';
const overlapGuide='artifacts/series/2026-11-01/jobs-overlap-guide.md';
const overlapBytes=fs.readFileSync(path.join(root,overlapOriginal));
assert.equal(crypto.createHash('sha256').update(overlapBytes).digest('hex'),'d35eed748c59380fb21ded5202cbce2c0444061c1c39a30865bd5aab5879d7e8');
assert.ok(seen.has(overlapGuide));
assert.ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes(']('+overlapGuide+')'));
const overlap=JSON.parse(overlapBytes).monthly_update.comparison;
assert.equal(overlap.classification_bridge_proven,false);
assert.equal(overlap.growth_promoted,false);
assert.equal(new Set(overlap.rows.map(r=>[r.occupation,r.metric,r.month].join(':'))).size,120);
assert.equal(overlap.rows.length,120);
for(const row of overlap.rows){
 assert.equal(row.old_value,row.current_value);
 assert.equal(row.old_value,Number(row.current_openxml_value));
 assert.equal(row.difference,0);
}
const overlapText=fs.readFileSync(path.join(root,overlapGuide),'utf8');
assert.deepEqual(catalog.files.find(entry=>entry.path===overlapGuide).editorial_later_revisions,[{
 date:'2026-12-07',previous_bytes:4213,previous_sha256:'9196d41c167b753657f9273a4ab723c3276dcbd1a1cbd078a7540a1a30659b77'
},{
 date:'2026-12-08',previous_bytes:4786,previous_sha256:'c85c6f246d389d19394d2338f4ea40da8f0f103ba0136d4e7e5f7434780547ae'
}]);
for(const marker of ['2022年4月〜2023年3月','2職業×5指標×12か月の120組','120組すべてで差が0','セル `EN50` と新表のセル `I50` でどちらも9,378人','2019年まで同じ職業を数えた系列としてつなぐことはできません','新表の取得先','同じファイルだという意味ではありません','000040050660','000040533678','000040533685']) assert.ok(overlapText.includes(marker),marker);
for(const exactRow of ['| 新規求人（人） | 9,115 | 27,128 |','| 有効求人（人） | 27,290 | 78,730 |','| 新規求職（件） | 6,300 | 3,007 |','| 有効求職（人） | 29,551 | 12,134 |','| 就職件数（件） | 1,433 | 2,007 |']) assert.ok(overlapText.includes(exactRow),exactRow);
for(const link of overlapText.matchAll(/]\((?!https?:)([^)]+)\)/g)) assert.ok(fs.statSync(path.resolve(root,path.dirname(overlapGuide),link[1])).isFile());

const homeGames='artifacts/series/2026-10-20/household/report-ja.md';
const gameGuide=fs.readFileSync(path.join(root,'README.md'),'utf8').split('\n')
 .find(line=>line.includes(']('+homeGames+')'));
assert.ok(gameGuide?.includes('二人以上の世帯が払った額を比べます。支払いから購入本数は分かりません。'),gameGuide);
assert.ok(gameGuide.includes('指定されたゲームソフト') && gameGuide.includes('追加料金や周辺機器は含みません。'));
const gameSource=fs.readFileSync(path.join(root,homeGames));
assert.equal(crypto.createHash('sha1').update(Buffer.from('blob '+gameSource.length+'\0')).update(gameSource).digest('hex'),'224a337e07e90f26f0791170327c35578d767cf6');

const lightingHistorical = catalog.files.find(e => e.path === 'markets/lighting.md');
const lightingHistoricalText = fs.readFileSync(path.join(root, lightingHistorical.path), 'utf8');
assert.equal(lightingHistorical.sha256, "b78b09461ab4c154b459f0645e827a1ee30bf249411b32109e0414c07ee83183");
for (const fragment of ['2025年9月から2026年8月まで', '1世帯当たり1,856円', '1,249円より48.6%', '2026年4〜8月に1,311.5万台', '輸出も含みます', '2026年8月の原表は今回確認できていません', '国内の家庭が買った台数は分からない', '原表の作成日は9月17日です。公表日は確認できていません', '267円 | 686円 | 419円増', '9か月が前年同月を上回りました', '827円から2025年の879円へ', '支出が増えた品目として残しました']) {
  assert.ok(lightingHistoricalText.includes(fragment), fragment);
}
