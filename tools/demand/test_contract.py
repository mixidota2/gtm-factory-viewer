import pathlib,json,tempfile,unittest,subprocess,sys,time
from unittest.mock import patch
from check_all import run
from test_all import details,source_name
class Contract(unittest.TestCase):
 def test_missing_issues_and_inner_failure_rejected(self):
  for mode in ['missing','inner']:
   with tempfile.TemporaryDirectory() as td:
    p=pathlib.Path(td);calls=[]
    def runner(cmd,**kw):
     name=source_name(cmd);calls.append(name);o=pathlib.Path(cmd[-1]);o.mkdir();r={'status':'unchanged_within_checked_list_report_and_saved_viewer' if name=='security' else 'unchanged_within_checked_lists_sources_and_saved_viewer','issues':[],'update_applied':False,'publish_allowed':False}
     r.update(details(name))
     if name=='childcare':
      r['source_exit_code']=3 if mode=='inner' else 0
      if mode=='missing':del r['issues']
     (o/'result.json').write_text(json.dumps(r));return subprocess.CompletedProcess(cmd,0,'','')
    self.assertEqual(run(p/'index.html',p/'out',runner),3);self.assertEqual(calls,['childcare','security']);r=json.loads((p/'out/result.json').read_text());self.assertEqual(r['groups']['childcare']['status'],'review_required_or_failed');self.assertEqual(r['groups']['security']['status'],'unchanged')
 def test_timeout_budget(self):
  with tempfile.TemporaryDirectory() as td:
   p=pathlib.Path(td);limits=[]
   def runner(cmd,**kw):limits.append(kw['timeout']);raise subprocess.TimeoutExpired(cmd,kw['timeout'])
   self.assertEqual(run(p/'index.html',p/'out',runner),3);self.assertLessEqual(sum(limits),600);self.assertEqual(len(limits),2);self.assertEqual(json.loads((p/'out/result.json').read_text())['status'],'review_required_or_failed')

 def test_real_short_timeout_still_finalizes_both_groups(self):
  with tempfile.TemporaryDirectory() as td,patch('check_all.TIMEOUTS',{'childcare':0.05,'security':0.05}):
   p=pathlib.Path(td);calls=[];start=time.monotonic()
   def runner(cmd,**kw):
    calls.append(cmd);return subprocess.run([sys.executable,'-c','import time;time.sleep(5)'],**kw)
   self.assertEqual(run(p/'index.html',p/'out',runner),3);self.assertEqual(len(calls),2);self.assertLess(time.monotonic()-start,3)
   r=json.loads((p/'out/result.json').read_text());self.assertEqual(len(r['issues']),2)

class ReviewedRenderer(unittest.TestCase):
 """Renderer recognition never waives original source/dependency validation."""
 @classmethod
 def setUpClass(cls):
  import importlib.util
  cls.root=pathlib.Path(__file__).resolve().parent
  spec=importlib.util.spec_from_file_location('care_renderer_contract',cls.root/'demand-integrated/verify.py')
  cls.check=importlib.util.module_from_spec(spec);spec.loader.exec_module(cls.check)
  cls.baseline=cls.root/'demand-recovered/care-integration/tests/fixtures/historical-index.html'
  cls.current=(cls.root.parent.parent/'index.html').read_bytes()
 def evaluate(self,raw,source_failure=None,supplemental="verified"):
  import contextlib
  with tempfile.TemporaryDirectory() as td,contextlib.ExitStack() as stack:
   p=pathlib.Path(td);html=p/'index.html';html.write_bytes(raw)
   def fake(name):
    def run(pdf,html,out):
     out.mkdir();failed=name==source_failure
     evidence={'status':'changed_source_review_required' if failed else 'unchanged_source_and_claim' if name=='gakudo' else 'unchanged_source_values_match'}
     if name=='nursery':evidence['metrics']={k:{'percent':v} for k,v in zip(['any_adopt','four_all','contact','entry','planning','cashless'],['84.4','11.7','71.5','71.3','55.4','15.0'])}
     (out/'evidence.json').write_text(json.dumps(evidence));return 3 if failed else 0
    return run
   for name,adapter in self.check.ADAPTERS.items():stack.enter_context(patch.object(adapter,'run',fake(name)))
   if supplemental=="verified":
    receipt=json.loads((self.check.ROOT/'demand-integrated/childcare-supplement-receipt.json').read_text())
    stack.enter_context(patch.object(self.check.SUPPLEMENT,'verify',return_value=receipt))
   supplements={k:p/'unused-supplement.pdf' for k in self.check.SUPPLEMENT.REGISTERED} if supplemental=="verified" else {}
   code=self.check.run(html,self.baseline,{k:p/'unused.pdf' for k in self.check.ADAPTERS},p/'out',supplements)
   return code,json.loads((p/'out/integration.json').read_text())
 def previous_security_overview_bytes(self):
  import re
  snap=self.check.snapshot(self.current)
  tver=self.check.reviewed_tver_playback_predecessor(snap)
  self.assertIsNotNone(tver,'exact TVer playback reversal required')
  video=self.check.reviewed_video_overview_predecessor({'/overview/text':tver[0]})
  self.assertIsNotNone(video,'exact video overview reversal required')
  updated=self.check.reviewed_prescription_care_predecessor({'/overview/text':video[0]})
  self.assertIsNotNone(updated,'exact current overview reversal required')
  insurance=self.check.reviewed_insurance_overview_predecessor({'/overview/text':updated[0]})
  self.assertIsNotNone(insurance,'exact insurance reversal required before testing earlier overview reviews')
  prior=self.check.reviewed_security_overview_predecessor({'/overview/text':insurance[0]})
  self.assertIsNotNone(prior,'exact security reversal required before testing earlier overview reviews')
  snap['overview']['text']=prior[0]
  # The historical fixture must remove the newer five-object theme revision
  # before restoring the older TVer paragraph and source URL.
  theme_receipt=json.loads(self.check.TVER_THEME_5_FILE.read_text())['rows']
  snap['themes'][4]=theme_receipt['5']['before']
  for i,card in enumerate(snap['claims']):
   if card['claim_id'] in self.check.TVER_THEME_5_CLAIMS:
    snap['claims'][i]=theme_receipt[card['claim_id']]['before']
  for card in (snap['themes'][4],snap['claims'][80]):
   card['text']=card['text'].replace(tver[1]['paragraph'],tver[1]['prior_paragraph'],1)
   card['source_urls'].remove(tver[1]['source_url'])
  return re.sub(self.check.PATTERN,lambda m:m[1]+json.dumps(snap,ensure_ascii=False).encode()+m[2],self.current,flags=re.S)
 def test_video_overview_requires_all_three_exact_display_paths(self):
  import re
  code,report=self.evaluate(self.current)
  self.assertEqual(code,0)
  self.assertEqual(report['reviewed_video_overview']['review_id'],'separate-video-diary-measures-2026-12-11')
  self.assertIsNotNone(report['reviewed_prescription_care_overview'])
  self.assertFalse(report['publish_allowed'])
  for key in ('overview','theme','claim'):
   with self.subTest(key=key):
    data=self.check.snapshot(self.current)
    leaf=data['overview'] if key=='overview' else data['themes'][0] if key=='theme' else data['claims'][64]
    self.assertIn('31.86%',leaf['text'])
    leaf['text']=leaf['text'].replace('31.86%','31.87%',1)
    raw=re.sub(self.check.PATTERN,lambda m:m[1]+json.dumps(data,ensure_ascii=False).encode()+m[2],self.current,flags=re.S)
    code,report=self.evaluate(raw)
    self.assertEqual(code,3)
    self.assertIsNone(report['reviewed_video_overview'])
  code,report=self.evaluate(self.current,source_failure='nursery')
  self.assertEqual(code,3)
 def test_tver_playback_review_requires_all_displays_and_sources(self):
  import re
  code,report=self.evaluate(self.current)
  self.assertEqual(code,0)
  self.assertEqual(report['reviewed_tver_playback_share']['review_id'],'tver-october-television-replay-share-2026-12-11')
  self.assertIsNotNone(report['reviewed_video_overview'])
  self.assertFalse(report['publish_allowed'])
  for field,index in (('overview',None),('themes',4),('claims',80)):
   with self.subTest(field=field,index=index):
    data=self.check.snapshot(self.current)
    item=data[field] if index is None else data[field][index]
    if index is None: item['text']=item['text'].replace('約33%','約34%',1)
    elif field=='themes': item['text']=item['text'].replace('2.2億回','2.3億回',1)
    else: item['source_urls'].pop()
    raw=re.sub(self.check.PATTERN,lambda m:m[1]+json.dumps(data,ensure_ascii=False).encode()+m[2],self.current,flags=re.S)
    code,report=self.evaluate(raw)
    self.assertEqual(code,3)
    self.assertIsNone(report['reviewed_tver_playback_share'])

 def test_prescription_care_overview_requires_exact_copy_and_prior_sources(self):
  import re
  code,report=self.evaluate(self.current)
  self.assertEqual(code,0)
  review=report['reviewed_prescription_care_overview']
  self.assertEqual(review['review_id'],'prescription-care-overview-periods-2026-12-11')
  self.assertIsNotNone(report['reviewed_insurance_overview'])
  self.assertFalse(report['publish_allowed'])
  candidate=self.check.snapshot(self.current)
  actual=candidate['overview']['text']
  for old,new in [('の33.2%に','の33.3%に'),('電子処方箋を発行した割合ではありません','電子処方箋を発行した割合です'),('の61.3%に','の61.4%に')]:
   with self.subTest(changed=old):
    self.assertIn(old,actual)
    changed={**candidate,'overview':{**candidate['overview'],'text':actual.replace(old,new,1)}}
    raw=re.sub(self.check.PATTERN,lambda m:m[1]+json.dumps(changed,ensure_ascii=False).encode()+m[2],self.current,flags=re.S)
    code,report=self.evaluate(raw)
    self.assertEqual(code,3)
    self.assertIsNone(report['reviewed_prescription_care_overview'])
  code,report=self.evaluate(self.current,source_failure='gakudo')
  self.assertEqual(code,3)
  with patch.object(self.check,'reviewed_insurance_overview_predecessor',return_value=None):
   code,report=self.evaluate(self.current)
   self.assertEqual(code,3)
   self.assertIsNone(report['reviewed_prescription_care_overview'])
 def test_security_review_is_exact_and_preserves_previous_chain(self):
  import re
  candidate=self.check.snapshot(self.current)
  actual=candidate['overview']['text']
  code,report=self.evaluate(self.current)
  self.assertEqual(code,0)
  self.assertEqual(report['reviewed_security_overview']['review_id'],'security-overview-yearend-2026-12-11')
  self.assertTrue(report['reviewed_law_overview'])
  self.assertFalse(report['publish_allowed'])
  for name in ('gakudo','nursery'):
   with self.subTest(source=name):
    code,report=self.evaluate(self.current,source_failure=name)
    self.assertEqual(code,3)
    self.assertTrue(any(x['target']==name for x in report['issues']))
  for old,new in [('1,247か所減','1,248か所減'),('住宅以外はほぼ横ばい','すべての施設が横ばい'),('に増えました（15.5%増）','に増えました（15.6%増）')]:
   with self.subTest(changed=old):
    self.assertEqual(actual.count(old),1)
    changed={**candidate,'overview':{**candidate['overview'],'text':actual.replace(old,new,1)}}
    raw=re.sub(self.check.PATTERN,lambda m:m[1]+json.dumps(changed,ensure_ascii=False).encode()+m[2],self.current,flags=re.S)
    code,report=self.evaluate(raw)
    self.assertEqual(code,3)
    self.assertIsNone(report['reviewed_security_overview'])
  with patch.object(self.check,'reviewed_law_overview_predecessor',return_value=None):
   code,report=self.evaluate(self.current)
   self.assertEqual(code,3)
   self.assertIsNone(report['reviewed_security_overview'])
 def test_insurance_review_is_exact_and_preserves_previous_chain(self):
  import re
  code,report=self.evaluate(self.current)
  self.assertEqual(code,0)
  self.assertEqual(report['reviewed_insurance_overview']['review_id'],'insurance-monthly-2026-10')
  self.assertTrue(report['reviewed_security_overview'])
  self.assertFalse(report['publish_allowed'])
  candidate=self.check.snapshot(self.current)
  actual=candidate['overview']['text']
  for old,new in [('1,386.4円','1,386.5円'),('保険への支出は、2026年','保険への支出は2026年'),('1,247か所減','1,248か所減')]:
   with self.subTest(changed=old):
    self.assertIn(old,actual)
    changed={**candidate,'overview':{**candidate['overview'],'text':actual.replace(old,new,1)}}
    raw=re.sub(self.check.PATTERN,lambda m:m[1]+json.dumps(changed,ensure_ascii=False).encode()+m[2],self.current,flags=re.S)
    code,report=self.evaluate(raw)
    self.assertEqual(code,3)
    self.assertIsNone(report['reviewed_insurance_overview'])
  for name in ('gakudo','nursery'):
   with self.subTest(source=name):
    code,report=self.evaluate(self.current,source_failure=name)
    self.assertEqual(code,3)
    self.assertTrue(any(x['target']==name for x in report['issues']))
  with patch.object(self.check,'reviewed_security_overview_predecessor',return_value=None):
   code,report=self.evaluate(self.current)
   self.assertEqual(code,3)
   self.assertIsNone(report['reviewed_insurance_overview'])
 def test_historical_and_reviewed_renderer_remain_distinct(self):
  for raw,unchanged,label in [(self.baseline.read_bytes(),True,None),(self.current,False,'accommodation-nights-and-source-status-2026-12-16')]:
   with self.subTest(unchanged=unchanged):
    code,result=self.evaluate(raw);self.assertEqual(code,0);self.assertEqual(result['html_outside_snapshot_unchanged'],unchanged);self.assertEqual(result['reviewed_renderer'],label);self.assertFalse(result['browser_render_verified']);self.assertFalse(result['publish_allowed'])
 def test_exact_tver_subsection_does_not_waive_original_sources(self):
  row=json.loads(self.check.TV_SECTION_FILE.read_text())
  for missing_source in ('gakudo','nursery',None):
   with self.subTest(missing_source=missing_source):
    code,report=self.evaluate(self.current,source_failure=missing_source)
    self.assertEqual(code, 3 if missing_source else 0)
    review=report['reviewed_tver_overview']
    self.assertEqual(review['review_id'],row['review_id'])
    self.assertEqual(review['prior_review_id'],'yomiyasu-demand-overview-insurance-2026-12-06')
    self.assertEqual(review['candidate_overview_sha256'],row['candidate_overview_sha256'])
    self.assertEqual(len(report['registered_childcare_amendments']),6)
    self.assertFalse(report['browser_render_verified'])
    self.assertFalse(report['publish_allowed'])
  code,report=self.evaluate(self.current,supplemental='unavailable')
  self.assertEqual(code,3)
  self.assertFalse(report['registered_childcare_amendments'])
  self.assertFalse(report['publish_allowed'])

 def test_tver_review_requires_the_existing_precise_prose_approval(self):
  approvals=self.check.load_reviewed_prose(self.check.PROSE_FILE)
  self.assertIn('/overview/text',approvals)
  del approvals['/overview/text']
  with patch.object(self.check,'load_reviewed_prose',return_value=approvals):
   code,report=self.evaluate(self.current)
  self.assertEqual(code,3)
  self.assertIsNone(report['reviewed_tver_overview'])
  self.assertEqual(len(report['registered_childcare_amendments']),6)
  self.assertTrue(any(x['target']=='/overview/text' for x in report['issues']))

 def test_tver_review_cannot_rewrite_other_sections_or_change_facts(self):
  predecessor=self.previous_security_overview_bytes()
  import copy,re
  baseline=self.check.snapshot(predecessor)
  actual=baseline['overview']['text']
  row=json.loads(self.check.TV_SECTION_FILE.read_text())
  heading=row['candidate_heading']
  coffee=next(line for line in actual.splitlines() if line.startswith('## コーヒー'))
  variants={
   'new measurement':actual.replace('6.35億回','6.36億回',1),
   'new source':actual.replace('000000542.000002492.html','000000543.000002492.html',1),
   'childcare label':actual.replace('保育','別の記述',1),
   'following section':actual.replace(coffee,coffee+'（変更）',1),
   'duplicate section':actual.replace(heading,heading+'\n'+heading,1),
   'missing boundary':actual.replace(heading,heading.lstrip('# '),1),
  }
  for name,text in variants.items():
   with self.subTest(name=name):
    self.assertNotEqual(text,actual)
    updated=copy.deepcopy(baseline)
    updated['overview']['text']=text
    raw=re.sub(self.check.PATTERN,lambda m:m[1]+json.dumps(updated,ensure_ascii=False).encode()+m[2],predecessor,flags=re.S)
    code,report=self.evaluate(raw)
    self.assertEqual(code,3)
    self.assertIsNone(report['reviewed_tver_overview'])
    self.assertTrue(any(x['target']=='/overview/text' for x in report['issues']))
    self.assertFalse(report['publish_allowed'])

 def test_coffee_review_preserves_both_existing_receipts_and_original_sources(self):
  predecessor=self.previous_security_overview_bytes()
  import copy,re
  base=self.check.snapshot(predecessor)
  actual=base['overview']['text']
  scope=base['editorial']['scope_text']
  code,report=self.evaluate(predecessor)
  self.assertEqual(code,0)
  review=report['reviewed_coffee_overview']
  self.assertEqual(review['json_pointers'],['/overview/text','/editorial/scope_text'])
  self.assertEqual(review['scope_review_id'],'yomiyasu-whole-document-2026-11-18')
  self.assertEqual(review['predecessor_sha256'],report['reviewed_tver_overview']['candidate_overview_sha256'])
  self.assertEqual(len(report['registered_childcare_amendments']),6)
  self.assertFalse(report['publish_allowed'])
  variants=[
   ('overview','text',actual.replace('2,556g','2,566g',1)),
   ('overview','text',actual.replace('000040539058','000040539059',1)),
   ('editorial','scope_text',scope.replace('コーヒーの購入量より','コーヒーの購入量よりも',1)),
   ('editorial','scope_text',scope.replace('保育','別の記述',1)),
  ]
  for group,key,changed in variants:
   with self.subTest(group=group,key=key):
    self.assertNotEqual(base[group][key],changed)
    next=copy.deepcopy(base)
    next[group][key]=changed
    raw=re.sub(self.check.PATTERN,lambda m:m[1]+json.dumps(next,ensure_ascii=False).encode()+m[2],predecessor,flags=re.S)
    code,report=self.evaluate(raw)
    self.assertEqual(code,3)
    self.assertIsNone(report['reviewed_coffee_overview'])
    self.assertFalse(report['publish_allowed'])
  approvals=self.check.load_reviewed_prose(self.check.PROSE_FILE)
  del approvals['/editorial/scope_text']
  with patch.object(self.check,'load_reviewed_prose',return_value=approvals):
   code,report=self.evaluate(predecessor)
  self.assertEqual(code,3)
  self.assertIsNone(report['reviewed_coffee_overview'])
  with patch.object(self.check,'reviewed_tver_overview',return_value=None):
   code,report=self.evaluate(predecessor)
  self.assertEqual(code,3)
  self.assertIsNone(report['reviewed_coffee_overview'])

 def test_comparison_registration_is_exact_and_keeps_original_source_checks(self):
  import re
  base=self.check.snapshot(self.current)
  original=base['comparison']
  code,report=self.evaluate(self.current)
  self.assertEqual(code,0)
  review=report['reviewed_three_sector_comparison']
  self.assertEqual(review['prior_review_id'],'yomiyasu-three-sector-comparison-full-prose-2026-12-03')
  self.assertEqual(review['candidate_sha256'],self.check.digest(original))
  self.assertFalse(report['publish_allowed'])
  self.assertFalse(report['browser_render_verified'])
  for missing in ('gakudo','nursery'):
   with self.subTest(missing=missing):
    code,report=self.evaluate(self.current,source_failure=missing)
    self.assertEqual(code,3)
    self.assertTrue(any(x['target']==missing for x in report['issues']))
  for before,after in [('11.06時間','11.60時間'),('001769518.pdf#page=33','001769518.pdf#page=32'),('全業務を数えたものではありません','全業務を数えました')]:
   with self.subTest(changed=before):
    self.assertIn(before,original)
    modified={**base,'comparison':original.replace(before,after,1)}
    raw=re.sub(self.check.PATTERN,lambda m:m[1]+json.dumps(modified,ensure_ascii=False).encode()+m[2],self.current,flags=re.S)
    code,report=self.evaluate(raw)
    self.assertEqual(code,3)
    self.assertIsNone(report['reviewed_three_sector_comparison'])
    self.assertTrue(any(x['target']=='/comparison' for x in report['issues']))
  approvals=self.check.load_reviewed_prose(self.check.PROSE_FILE)
  del approvals['/comparison']
  with patch.object(self.check,'load_reviewed_prose',return_value=approvals):
   code,report=self.evaluate(self.current)
  self.assertEqual(code,3)
  self.assertIsNone(report['reviewed_three_sector_comparison'])
  self.assertTrue(any(x['target']=='/comparison' for x in report['issues']))

 def test_social_age_edit_preserves_earlier_reviews_and_rejects_number_drift(self):
  code,report=self.evaluate(self.current)
  self.assertEqual(code,0)
  self.assertEqual(report['reviewed_tver_playback_share']['social_age']['review_id'],
                   'social-usage-by-age-and-video-time-2026-12-12')
  self.assertIsNotNone(report['reviewed_tver_playback_share']['coffee_october'])
  self.assertIsNotNone(report['reviewed_video_overview'])
  self.assertFalse(report['publish_allowed'])
  for old,new in [('75.0% | 69.3% | −5.7ポイント','75.0% | 79.3% | ＋4.3ポイント'),
                  ('各年140人です','各年1,400人です')]:
   with self.subTest(changed=old):
    raw=self.current.replace(old.encode(),new.encode(),1)
    self.assertNotEqual(raw,self.current)
    code,report=self.evaluate(raw)
    self.assertEqual(code,3)
    self.assertIsNone(report['reviewed_tver_playback_share'])
    self.assertTrue(any(x['target']=='/overview/text' for x in report['issues']))
  code,report=self.evaluate(self.current,source_failure='nursery')
  self.assertEqual(code,3)
  self.assertTrue(any(x['target']=='nursery' for x in report['issues']))

 def test_social_theme_1_bundle_requires_exact_theme_and_all_four_claims(self):
  import copy,re
  code,report=self.evaluate(self.current)
  self.assertEqual(code,0)
  self.assertEqual(report['reviewed_video_overview']['social_theme_1_review_id'],
                   'social-theme-1-age-and-diary-2026-12-12')
  self.assertIsNotNone(report['reviewed_tver_playback_share']['tver_devices'])
  self.assertFalse(report['publish_allowed'])
  bundle=json.loads(self.check.SOCIAL_THEME_1_FILE.read_text())['rows']
  data=self.check.snapshot(self.current)
  self.assertIsNotNone(self.check.reviewed_social_theme_1_predecessor(data))
  for key,field in [('1','title'),('1','classification'),('theme-1-text','text'),
                    ('theme-1-limits','source_urls'),('theme-1-value_hypothesis','verification'),
                    ('theme-1-judgment_change','text')]:
   with self.subTest(key=key,field=field):
    changed=copy.deepcopy(data)
    obj=(changed['themes'][0] if key=='1' else next(c for c in changed['claims'] if c['claim_id']==key))
    obj[field]=bundle[key]['before'][field]
    self.assertNotEqual(obj,(data['themes'][0] if key=='1' else next(c for c in data['claims'] if c['claim_id']==key)))
    self.assertIsNone(self.check.reviewed_social_theme_1_predecessor(changed))
    raw=re.sub(self.check.PATTERN,lambda m:m[1]+json.dumps(changed,ensure_ascii=False).encode()+m[2],self.current,flags=re.S)
    code,report=self.evaluate(raw)
    self.assertEqual(code,3)
    self.assertIsNone(report['reviewed_video_overview'])
  code,report=self.evaluate(self.current,source_failure='nursery')
  self.assertEqual(code,3)
  self.assertTrue(any(x['target']=='nursery' for x in report['issues']))

 def test_care_theme_2_bundle_requires_exact_theme_and_all_four_claims(self):
  import copy,re
  code,report=self.evaluate(self.current)
  self.assertEqual(code,0)
  tver=report['reviewed_tver_playback_share']
  self.assertEqual(tver['care_theme_2_review_id'],'care-theme-2-license-transmissions-and-time-2026-12-13')
  self.assertIsNotNone(tver['tver_theme_5_review_id'])
  self.assertIsNotNone(report['reviewed_video_overview']['social_theme_1_review_id'])
  self.assertFalse(report['publish_allowed'])
  bundle=json.loads(self.check.CARE_THEME_2_FILE.read_text())['rows']
  original=self.check.snapshot(self.current)
  restored=self.check.reviewed_care_theme_2_predecessor(original)
  self.assertEqual({name:pair['before'] for name,pair in bundle.items()},restored['before'])
  legacy=copy.deepcopy(original)
  legacy['themes'][1]=restored['before']['2']
  for i,card in enumerate(legacy['claims']):
   if card['claim_id'] in self.check.CARE_THEME_2_CLAIMS:
    legacy['claims'][i]=restored['before'][card['claim_id']]
  self.assertIsNone(self.check.reviewed_care_theme_2_predecessor(legacy)['review_id'])
  raw=re.sub(self.check.PATTERN,lambda m:m[1]+json.dumps(legacy,ensure_ascii=False).encode()+m[2],self.current,flags=re.S)
  self.assertEqual(self.evaluate(raw)[0],0)
  for key,field in [('2','title'),('2','classification'),('theme-2-text','text'),
                    ('theme-2-limits','source_urls'),('theme-2-value_hypothesis','verification'),
                    ('theme-2-judgment_change','text')]:
   with self.subTest(key=key,field=field):
    changed=copy.deepcopy(original)
    obj=(changed['themes'][1] if key=='2' else next(c for c in changed['claims'] if c['claim_id']==key))
    self.assertNotEqual(obj[field],bundle[key]['before'][field])
    obj[field]=bundle[key]['before'][field]
    self.assertIsNone(self.check.reviewed_care_theme_2_predecessor(changed))
    raw=re.sub(self.check.PATTERN,lambda m:m[1]+json.dumps(changed,ensure_ascii=False).encode()+m[2],self.current,flags=re.S)
    code,report=self.evaluate(raw)
    self.assertEqual(code,3)
    self.assertTrue(any(x['target']=='/themes/2' for x in report['issues']))
  code,report=self.evaluate(self.current,source_failure='nursery')
  self.assertEqual(code,3)
  self.assertTrue(any(x['target']=='nursery' for x in report['issues']))

 def test_insurance_theme_3_bundle_requires_exact_theme_and_all_four_claims(self):
  import copy,re
  code,report=self.evaluate(self.current)
  self.assertEqual(code,0)
  tver=report['reviewed_tver_playback_share']
  self.assertEqual(tver['insurance_theme_3_review_id'],'insurance-theme-3-handling-versus-payment-2026-12-13')
  self.assertIsNotNone(tver['care_theme_2_review_id'])
  self.assertIsNotNone(report['reviewed_video_overview']['social_theme_1_review_id'])
  self.assertFalse(report['publish_allowed'])
  bundle=json.loads(self.check.INSURANCE_THEME_3_FILE.read_text())['rows']
  original=self.check.snapshot(self.current)
  restored=self.check.reviewed_insurance_theme_3_predecessor(original)
  self.assertEqual({name:pair['before'] for name,pair in bundle.items()},restored['before'])
  legacy=copy.deepcopy(original)
  legacy['themes'][2]=restored['before']['3']
  for i,card in enumerate(legacy['claims']):
   if card['claim_id'] in self.check.INSURANCE_THEME_3_CLAIMS:
    legacy['claims'][i]=restored['before'][card['claim_id']]
  self.assertIsNone(self.check.reviewed_insurance_theme_3_predecessor(legacy)['review_id'])
  raw=re.sub(self.check.PATTERN,lambda m:m[1]+json.dumps(legacy,ensure_ascii=False).encode()+m[2],self.current,flags=re.S)
  self.assertEqual(self.evaluate(raw)[0],0)
  for key,field in [('3','title'),('3','classification'),('theme-3-text','text'),
                    ('theme-3-limits','source_urls'),('theme-3-value_hypothesis','verification'),
                    ('theme-3-judgment_change','text')]:
   with self.subTest(key=key,field=field):
    changed=copy.deepcopy(original)
    obj=(changed['themes'][2] if key=='3' else next(c for c in changed['claims'] if c['claim_id']==key))
    self.assertNotEqual(obj[field],bundle[key]['before'][field])
    obj[field]=bundle[key]['before'][field]
    self.assertIsNone(self.check.reviewed_insurance_theme_3_predecessor(changed))
    raw=re.sub(self.check.PATTERN,lambda m:m[1]+json.dumps(changed,ensure_ascii=False).encode()+m[2],self.current,flags=re.S)
    code,report=self.evaluate(raw)
    self.assertEqual(code,3)
    self.assertTrue(any(x['target']=='/themes/3' for x in report['issues']))
  code,report=self.evaluate(self.current,source_failure='nursery')
  self.assertEqual(code,3)
  self.assertTrue(any(x['target']=='nursery' for x in report['issues']))

 def test_security_theme_4_bundle_requires_exact_theme_and_all_four_claims(self):
  import copy,re
  code,report=self.evaluate(self.current)
  self.assertEqual(code,0)
  tver=report['reviewed_tver_playback_share']
  self.assertEqual(tver['security_theme_4_review_id'],'security-theme-4-locations-operators-and-sales-2026-12-13')
  self.assertIsNotNone(tver['insurance_theme_3_review_id'])
  self.assertIsNotNone(report['reviewed_video_overview']['social_theme_1_review_id'])
  self.assertFalse(report['publish_allowed'])
  bundle=json.loads(self.check.SECURITY_THEME_4_FILE.read_text())['rows']
  original=self.check.snapshot(self.current)
  restored=self.check.reviewed_security_theme_4_predecessor(original)
  self.assertEqual({name:pair['before'] for name,pair in bundle.items()},restored['before'])
  legacy=copy.deepcopy(original)
  legacy['themes'][3]=restored['before']['4']
  for i,card in enumerate(legacy['claims']):
   if card['claim_id'] in self.check.SECURITY_THEME_4_CLAIMS:
    legacy['claims'][i]=restored['before'][card['claim_id']]
  self.assertIsNone(self.check.reviewed_security_theme_4_predecessor(legacy)['review_id'])
  raw=re.sub(self.check.PATTERN,lambda m:m[1]+json.dumps(legacy,ensure_ascii=False).encode()+m[2],self.current,flags=re.S)
  self.assertEqual(self.evaluate(raw)[0],0)
  for key,field in [('4','title'),('4','classification'),('theme-4-text','text'),
                    ('theme-4-limits','source_urls'),('theme-4-value_hypothesis','verification'),
                    ('theme-4-judgment_change','text')]:
   with self.subTest(key=key,field=field):
    changed=copy.deepcopy(original)
    obj=(changed['themes'][3] if key=='4' else next(c for c in changed['claims'] if c['claim_id']==key))
    self.assertNotEqual(obj[field],bundle[key]['before'][field])
    obj[field]=bundle[key]['before'][field]
    self.assertIsNone(self.check.reviewed_security_theme_4_predecessor(changed))
    raw=re.sub(self.check.PATTERN,lambda m:m[1]+json.dumps(changed,ensure_ascii=False).encode()+m[2],self.current,flags=re.S)
    code,report=self.evaluate(raw)
    self.assertEqual(code,3)
    self.assertTrue(any(x['target']=='/themes/4' for x in report['issues']))
  code,report=self.evaluate(self.current,source_failure='nursery')
  self.assertEqual(code,3)
  self.assertTrue(any(x['target']=='nursery' for x in report['issues']))

 def test_tver_theme_5_bundle_requires_exact_theme_and_all_four_claims(self):
  import copy,re
  code,report=self.evaluate(self.current)
  self.assertEqual(code,0)
  tver=report['reviewed_tver_playback_share']
  self.assertEqual(tver['tver_theme_5_review_id'],'tver-theme-5-reach-replays-and-ads-2026-12-13')
  self.assertIsNotNone(tver['tver_devices'])
  self.assertIsNotNone(report['reviewed_video_overview']['social_theme_1_review_id'])
  self.assertFalse(report['publish_allowed'])
  bundle=json.loads(self.check.TVER_THEME_5_FILE.read_text())['rows']
  data=self.check.snapshot(self.current)
  for key,field in [('5','title'),('5','classification'),('theme-5-text','text'),
                    ('theme-5-limits','source_urls'),('theme-5-value_hypothesis','verification'),
                    ('theme-5-judgment_change','text')]:
   with self.subTest(key=key,field=field):
    changed=copy.deepcopy(data)
    obj=(changed['themes'][4] if key=='5' else next(c for c in changed['claims'] if c['claim_id']==key))
    self.assertNotEqual(obj[field],bundle[key]['before'][field])
    obj[field]=bundle[key]['before'][field]
    self.assertIsNone(self.check.reviewed_tver_theme_5_predecessor(changed))
    raw=re.sub(self.check.PATTERN,lambda m:m[1]+json.dumps(changed,ensure_ascii=False).encode()+m[2],self.current,flags=re.S)
    code,report=self.evaluate(raw)
    self.assertEqual(code,3)
    self.assertIsNone(report['reviewed_tver_playback_share'])
  code,report=self.evaluate(self.current,source_failure='nursery')
  self.assertEqual(code,3)
  self.assertTrue(any(x['target']=='nursery' for x in report['issues']))

 def test_tver_device_overview_keeps_prior_reviews_and_fails_closed(self):
  code,report=self.evaluate(self.current)
  self.assertEqual(code,0)
  tver=report['reviewed_tver_playback_share']
  self.assertEqual(tver['tver_devices']['review_id'],'tver-overview-device-contribution-2026-12-12')
  self.assertIsNotNone(tver['coffee_october'])
  self.assertIsNotNone(report['reviewed_video_overview'])
  self.assertFalse(report['publish_allowed'])
  for old,new in [('4,100万回で約43%','5,100万回で約54%'),('この二つの割合の分母は645人','この二つの割合の分母は1,800人')]:
   with self.subTest(changed=old):
    raw=self.current.replace(old.encode(),new.encode(),1)
    self.assertNotEqual(raw,self.current)
    code,report=self.evaluate(raw)
    self.assertEqual(code,3)
    self.assertIsNone(report['reviewed_tver_playback_share'])
    self.assertTrue(any(x['target']=='/overview/text' for x in report['issues']))
  code,report=self.evaluate(self.current,source_failure='nursery')
  self.assertEqual(code,3)
  self.assertTrue(any(x['target']=='nursery' for x in report['issues']))

 def test_coffee_october_preserves_the_review_chain_and_fails_closed(self):
  code,report=self.evaluate(self.current)
  self.assertEqual(code,0)
  self.assertEqual(report['reviewed_tver_playback_share']['coffee_october']['review_id'],
                   'coffee-month-and-annual-unit-values-2026-12-12')
  self.assertIsNotNone(report['reviewed_coffee_overview'])
  self.assertIsNotNone(report['reviewed_rental_overview'])
  self.assertFalse(report['publish_allowed'])
  for old,new in [('約445円から約423円へ5.0%下がります','約445円から約425円へ4.5%下がります'),
                  ('調査世帯の6分の1','調査世帯のすべて')]:
   with self.subTest(changed=old):
    raw=self.current.replace(old.encode(),new.encode(),1)
    self.assertNotEqual(raw,self.current)
    code,report=self.evaluate(raw)
    self.assertEqual(code,3)
    self.assertIsNone(report['reviewed_tver_playback_share'])
    self.assertTrue(any(x['target']=='/overview/text' for x in report['issues']))
  code,report=self.evaluate(self.current,source_failure='nursery')
  self.assertEqual(code,3)
  self.assertTrue(any(x['target']=='nursery' for x in report['issues']))

 def test_rental_availability_keeps_exact_earlier_overview_sources(self):
  code,report=self.evaluate(self.current)
  self.assertEqual(code,0)
  self.assertEqual(report['reviewed_tver_playback_share']['rental_availability']['review_id'],
                   'rental-travel-availability-2026-12-12')
  self.assertTrue(report['reviewed_rental_overview'])
  self.assertTrue(report['reviewed_coffee_overview'])
  self.assertFalse(report['publish_allowed'])
  for old,new in [('38.1%','38.2%'),('分母は車両の検索','分母は検索した人')]:
   with self.subTest(changed=old):
    raw=self.current.replace(old.encode(),new.encode(),1);self.assertNotEqual(raw,self.current)
    code,report=self.evaluate(raw);self.assertEqual(code,3)
    self.assertIsNone(report['reviewed_tver_playback_share'])
    self.assertTrue(any(x['target']=='/overview/text' for x in report['issues']))
  code,report=self.evaluate(self.current,source_failure='nursery')
  self.assertEqual(code,3)
  self.assertTrue(any(x['target']=='nursery' for x in report['issues']))

 def test_rental_review_keeps_existing_sources_and_refuses_subsection_drift(self):
  predecessor=self.previous_security_overview_bytes()
  import re
  data=self.check.snapshot(predecessor)
  code,report=self.evaluate(predecessor)
  self.assertEqual(code,0)
  self.assertEqual(report['reviewed_rental_overview']['review_id'],'rental-travel-household-2026-12-11')
  self.assertTrue(report['reviewed_coffee_overview'])
  self.assertTrue(report['reviewed_tver_overview'])
  self.assertFalse(report['publish_allowed'])
  for old,new in [('に増えました（15.5%増）','に増えました（15.6%増）'),('002046307.xlsx','002046308.xlsx'),('か、何時間使ったか','か、何時間借りたか')]:
   with self.subTest(changed=old):
    raw=data['overview']['text'];self.assertEqual(raw.count(old),1)
    edited={**data,'overview':{**data['overview'],'text':raw.replace(old,new,1)}}
    html=re.sub(self.check.PATTERN,lambda m:m[1]+json.dumps(edited,ensure_ascii=False).encode()+m[2],predecessor,flags=re.S)
    code,report=self.evaluate(html)
    self.assertEqual(code,3)
    self.assertIsNone(report['reviewed_rental_overview'])
    self.assertTrue(any(x['target']=='/overview/text' for x in report['issues']))
  for missing in ('gakudo','nursery'):
   with self.subTest(missing=missing):
    code,report=self.evaluate(predecessor,source_failure=missing)
    self.assertEqual(code,3)
    self.assertTrue(any(x['target']==missing for x in report['issues']))
  with patch.object(self.check,'reviewed_coffee_predecessor',return_value=None):
   code,report=self.evaluate(predecessor)
   self.assertEqual(code,3)
   self.assertIsNone(report['reviewed_rental_overview'])
   self.assertFalse(report['publish_allowed'])

 def test_law_overview_review_requires_original_overview_chain(self):
  predecessor=self.previous_security_overview_bytes()
  import re
  data=self.check.snapshot(predecessor)
  code,report=self.evaluate(predecessor)
  self.assertEqual(code,0)
  self.assertEqual(report['reviewed_law_overview']['review_id'],'law-survey-overview-2026-12-11')
  for name in ('rental','coffee','tver'):
   self.assertTrue(report[f'reviewed_{name}_overview'])
  self.assertFalse(report['publish_allowed'])
  for old,new in [('法律事務所については','全国の法律事務所については'),('に増えました（15.5%増）','に増えました（15.6%増）')]:
   with self.subTest(changed=old):
    raw=data['overview']['text'];self.assertEqual(raw.count(old),1)
    updated={**data,'overview':{**data['overview'],'text':raw.replace(old,new,1)}}
    html=re.sub(self.check.PATTERN,lambda m:m[1]+json.dumps(updated,ensure_ascii=False).encode()+m[2],predecessor,flags=re.S)
    code,report=self.evaluate(html)
    self.assertEqual(code,3)
    self.assertIsNone(report['reviewed_law_overview'])
  with patch.object(self.check,'reviewed_rental_predecessor',return_value=None):
   code,report=self.evaluate(predecessor)
   self.assertEqual(code,3)
   self.assertIsNone(report['reviewed_law_overview'])

 def test_unknown_style_code_and_label_fail(self):
  for old,new in [(b'<style>',b'<style>/* changed */'),(b'function inline(text){',b'function inline(text){/* changed */'),('日本の8観測'.encode(),'日本の9観測'.encode()),(b'/historical/research-method.md',b'/historical/research-method-v2.md'),(b'ec32bdbc/20261211_resources_govdashboard_electronic_prescription_table.zip")',b'ec32bdbc/20261211_unknown.zip")')]:
   with self.subTest(old=old):
    self.assertIn(old,self.current);code,r=self.evaluate(self.current.replace(old,new,1));self.assertEqual(code,3);self.assertTrue(any(x['target']=='HTML outside snapshot' for x in r['issues']))
 def test_unreviewed_reading_guide_prose_fails(self):
  original='値がない場合とゼロの場合'.encode()
  self.assertIn(original,self.current)
  code,result=self.evaluate(self.current.replace(original,'未確認の記述'.encode(),1))
  self.assertEqual(code,3)
  self.assertIsNone(result['reviewed_renderer'])
  self.assertTrue(any(x['target']=='HTML outside snapshot' for x in result['issues']))
  self.assertFalse(result['publish_allowed'])
 def test_dependency_text_chart_and_url_fail_with_reviewed_shell(self):
  import copy,re
  data=self.check.snapshot(self.current)
  for kind in ['text','chart','url']:
   changed=copy.deepcopy(data)
   if kind=='chart':next(c for c in changed['charts'] if c['id']=='jp-nursery-ict-halfway')['rows'][0]['value']+=1
   else:
    claim=next(c for c in changed['claims'] if c['claim_id']=='jp-gakudo-ict-halfway-observation')
    if kind=='text':claim['text']+=' changed'
    else:claim['source_urls'][0]='https://example.invalid/changed.pdf'
   raw=re.sub(self.check.PATTERN,lambda m:m[1]+json.dumps(changed,ensure_ascii=False).encode()+m[2],self.current,flags=re.S)
   with self.subTest(kind=kind):
    code,r=self.evaluate(raw);self.assertEqual(code,3);self.assertEqual(r['reviewed_renderer'],'accommodation-nights-and-source-status-2026-12-16');self.assertTrue(any(x['target'].startswith('/') for x in r['issues']))
 def test_amended_article_number_and_official_link_are_bound(self):
  import re
  for field,old,new in [('gakudo-number','13,339','14,339'),('nursery-link','20261117_policies_hoiku_250.pdf','replacement.pdf')]:
   raw=re.sub(self.check.PATTERN,lambda m:m[0].replace(old.encode(),new.encode(),1),self.current,flags=re.S)
   with self.subTest(field=field):
    self.assertNotEqual(raw,self.current)
    code,r=self.evaluate(raw);self.assertEqual(code,3)
    self.assertTrue(any(x['target']=='2025–2026 childcare supplements' for x in r['issues']))
 def test_amendments_require_both_original_sources(self):
  code,r=self.evaluate(self.current,supplemental='unavailable')
  self.assertEqual(code,3);self.assertFalse(r['registered_childcare_amendments'])
  code,r=self.evaluate(self.current)
  self.assertEqual(code,0);self.assertEqual(len(r['registered_childcare_amendments']),6)
  self.assertFalse(r['publish_allowed'])
 def test_gakudo_registered_bundle_does_not_accept_partial_card_changes(self):
  import copy,re
  clean=self.check.snapshot(self.current)
  index=next(i for i,c in enumerate(clean['claims']) if c['claim_id']=='jp-gakudo-ict-halfway-interpretation')
  for mutation in ['scope','link','page']:
   changed=copy.deepcopy(clean);c=changed['claims'][index]
   if mutation=='scope':c['verification']['read_scope']+='_changed'
   if mutation=='link':c['source_urls'][-1]+='0'
   if mutation=='page':c['source_locators'][-1]['pdf_pages'][0]=40
   raw=re.sub(self.check.PATTERN,lambda m:m[1]+json.dumps(changed,ensure_ascii=False).encode()+m[2],self.current,flags=re.S)
   with self.subTest(mutation=mutation):
    code,r=self.evaluate(raw);self.assertEqual(code,3)
    self.assertTrue(any(x['target'].startswith(f'/claims/{index}') for x in r['issues']))

 def test_nursery_exact_review_does_not_accept_mixed_denominators_or_pdf_locators(self):
  import copy,re
  clean=self.check.snapshot(self.current)
  index=next(i for i,c in enumerate(clean['claims']) if c['claim_id']=='jp-nursery-ict-halfway-observation')
  status,r=self.evaluate(self.current)
  self.assertEqual(status,0)
  leaf=next(x for x in r['dependencies'] if x['json_pointer']==f'/claims/{index}/text')
  self.assertIn('nursery-usage-vs-subsidized-effects',leaf.get('review_id',''))
  for mutation in ['denominator','pdf_page','prior_card','nonresponse']:
   changed=copy.deepcopy(clean);c=changed['claims'][index]
   if mutation=='denominator':c['population_denominator']=c['population_denominator'].replace('1,305施設','16,709施設')
   if mutation=='pdf_page':c['source_locators'][-1]['pdf_pages'][1]=4
   if mutation=='prior_card':changed['claims'][index]=self.check.snapshot(self.baseline.read_bytes())['claims'][index]
   if mutation=='nonresponse':
    self.assertIn('17.2%',c['text'])
    c['text']=c['text'].replace('17.2%','0.0%')
   raw=re.sub(self.check.PATTERN,lambda m:m[1]+json.dumps(changed,ensure_ascii=False).encode()+m[2],self.current,flags=re.S)
   with self.subTest(mutation=mutation):
    code,r=self.evaluate(raw);self.assertEqual(code,3)
    self.assertTrue(any(x['target'].startswith('/claims/') for x in r['issues']))

 def test_real_gakudo_adapter_requires_both_exact_card_and_original_values(self):
  import copy
  claim=next(c for c in self.check.snapshot(self.current)['claims'] if c['claim_id']=='jp-gakudo-ict-halfway-observation')
  metrics={k:{'numerator':n,'percent':pct} for k,n,pct in [
   ('adoption',3288,'39.1'),('contact',2550,'77.6'),('entry',2522,'76.7'),('absence',2464,'74.9'),
   ('application',1004,'30.5'),('calculation',641,'19.5'),('payment',472,'14.4'),('linked',693,'21.1'),
   ('counter',4126,'77'),('online',912,'17'),('operation_barrier',4255,'50.6'),
   ('selection_barrier',1924,'22.9'),('initial_cost_barrier',1800,'21.4'),('monthly_cost_barrier',1680,'20.0')]}
  for k in ('adoption','operation_barrier','selection_barrier','initial_cost_barrier','monthly_cost_barrier'):
   metrics[k]['denominator']=8404
  check=self.check.ADAPTERS['gakudo'].reviewed_claim_matches
  self.assertTrue(check(claim,metrics))
  mutated=copy.deepcopy(metrics);mutated['calculation']['numerator']=642
  self.assertFalse(check(claim,mutated))
  self.assertFalse(check(dict(claim,limits=claim['limits']+' altered'),metrics))
  mutated=copy.deepcopy(metrics);mutated['operation_barrier']['denominator']=5116
  self.assertFalse(check(claim,mutated))
  mutated=copy.deepcopy(metrics);mutated['monthly_cost_barrier']['numerator']=1681
  self.assertFalse(check(claim,mutated))
 def test_adapter_failure_propagates_for_each_source(self):
  for name in self.check.ADAPTERS:
   with self.subTest(name=name):
    code,r=self.evaluate(self.current,name);self.assertEqual(code,3);self.assertTrue(any(x['target']==name for x in r['issues']))
 def test_changed_pdf_bytes_are_rejected_by_real_adapters(self):
  with tempfile.TemporaryDirectory() as td:
   p=pathlib.Path(td);pdf=p/'changed.pdf';pdf.write_bytes(b'%PDF-unregistered test bytes');html=p/'index.html';html.write_bytes(self.current)
   self.assertEqual(self.check.run(html,self.baseline,{k:pdf for k in self.check.ADAPTERS},p/'out'),3)
   r=json.loads((p/'out/integration.json').read_text());self.assertEqual(set(r['source_runs'].values()),{'changed_source_review_required'})
 def test_modified_historical_fixture_rejected(self):
  with tempfile.TemporaryDirectory() as td:
   p=pathlib.Path(td);base=p/'old.html';base.write_bytes(self.baseline.read_bytes()+b' ');html=p/'index.html';html.write_bytes(self.current)
   with self.assertRaisesRegex(ValueError,'Historical fixture differs'):self.check.run(html,base,{},p/'out')
 def test_missing_or_duplicate_snapshot_rejected(self):
  import re
  block=re.search(self.check.PATTERN,self.current,re.S)[0]
  for raw in [self.current.replace(block,b''),self.current+block]:
   with self.assertRaisesRegex(ValueError,'exactly one snapshot'):self.check.outside_snapshot(raw)

class ReviewedProse(unittest.TestCase):
 """Exact editorial exceptions cannot bless other edits or bypass source checks."""
 @classmethod
 def setUpClass(cls):
  ReviewedRenderer.setUpClass()
  cls.check=ReviewedRenderer.check;cls.baseline=ReviewedRenderer.baseline
  cls.current=cls.baseline.read_bytes()
 evaluate=ReviewedRenderer.evaluate
 def setUp(self):
  import copy
  self.data=self.check.snapshot(self.current)
  self.index=next(i for i,m in enumerate(self.data['markets']) if m['id']=='jp-gakudo-ict-halfway.md')
  self.pointer=f'/markets/{self.index}/title'
  self.old=self.data['markets'][self.index]['title'];self.new=self.old+'：確認範囲'
  self.item={'json_pointer':self.pointer,'historical_hash':self.check.digest(self.old),'current_hash':self.check.digest(self.new),'review_id':'independent-unit-test'}
 def manifest(self,entries):return {'schema_version':1,'baseline_sha256':self.check.BASE,'entries':entries}
 def raw(self,data):
  import re
  return re.sub(self.check.PATTERN,lambda m:m[1]+json.dumps(data,ensure_ascii=False).encode()+m[2],self.current,flags=re.S)
 def with_entries(self,data,entries,source_failure=None):
  with tempfile.TemporaryDirectory() as td:
   path=pathlib.Path(td)/'reviewed-prose.json';path.write_text(json.dumps(self.manifest(entries)))
   with patch.object(self.check,'PROSE_FILE',path):return self.evaluate(self.raw(data),source_failure)
 def test_exact_pair_passes_without_claiming_unchanged_or_publication(self):
  self.data['markets'][self.index]['title']=self.new
  code,r=self.with_entries(self.data,[self.item]);self.assertEqual(code,0)
  leaf=next(x for x in r['dependencies'] if x['json_pointer']==self.pointer)
  self.assertFalse(leaf['unchanged']);self.assertTrue(leaf['reviewed_prose']);self.assertEqual(leaf['review_id'],'independent-unit-test')
  self.assertEqual(r['status'],'unchanged_sources_and_exact_reviewed_prose_match')
  self.assertFalse(r['publish_allowed']);self.assertFalse(r['browser_render_verified']);self.assertFalse(r['update_applied'])
 def test_accidental_edit_unregistered_reversal_and_wrong_pair_fail(self):
  import copy
  for mode in ['one-character','reversal','old-hash','new-hash','other-pointer','no-entry']:
   data=copy.deepcopy(self.data);item=dict(self.item);data['markets'][self.index]['title']=self.new
   if mode=='one-character':data['markets'][self.index]['title']+='。'
   if mode=='reversal':data['markets'][self.index]['title']=self.old+'とは言えない'
   if mode=='old-hash':item['historical_hash']='0'*64
   if mode=='new-hash':item['current_hash']='0'*64
   if mode=='other-pointer':item['json_pointer']=self.pointer.replace('/title','/summary')
   with self.subTest(mode=mode):self.assertEqual(self.with_entries(data,[] if mode=='no-entry' else [item])[0],3)
 def test_missing_and_nonstring_values_never_approved(self):
  import copy
  for value in [None,3,True,{},[],'DELETE']:
   d=copy.deepcopy(self.data)
   if value=='DELETE':del d['markets'][self.index]['title']
   else:d['markets'][self.index]['title']=value
   with self.subTest(value=value):self.assertEqual(self.with_entries(d,[self.item])[0],3)
 def test_numeric_and_url_tokens_rejected_even_with_matching_pair(self):
  for old,new in [('対象は2024年です。','対象は2025年です。'),('出典 https://example.org/a','出典 https://example.org/b')]:
   item=dict(self.item,historical_hash=self.check.digest(old),current_hash=self.check.digest(new))
   self.assertIsNone(self.check.approved_prose(self.pointer,{self.pointer:old},{self.pointer:new},{self.pointer:item}))
 def test_invalid_manifests_fail_closed(self):
  import copy
  valid=self.manifest([self.item]);cases=[]
  for key,value in [('schema_version',True),('baseline_sha256','0'*64),('entries',{})]:
   d=copy.deepcopy(valid);d[key]=value;cases.append(d)
  d=copy.deepcopy(valid);d['entries']*=2;cases.append(d)
  for pointer in ['/claims/1/source_urls/0','/claims/1/status','/charts/1/rows/0/value']:
   d=copy.deepcopy(valid);d['entries'][0]['json_pointer']=pointer;cases.append(d)
  for d in cases:
   with tempfile.TemporaryDirectory() as td:
    p=pathlib.Path(td)/'reviewed-prose.json';p.write_text(json.dumps(d))
    with self.subTest(manifest=d),self.assertRaises(ValueError):self.check.load_reviewed_prose(p)
 def test_exact_primary_page_fixed_status_cannot_be_registered(self):
  item=dict(self.item,json_pointer='/claims/48/source_locators/1/exact_primary_page',
            historical_hash=self.check.digest('unread'),current_hash=self.check.digest('read'))
  with tempfile.TemporaryDirectory() as td:
   path=pathlib.Path(td)/'reviewed-prose.json';path.write_text(json.dumps(self.manifest([item])))
   with self.assertRaisesRegex(ValueError,'Invalid/duplicate reviewed-prose pointer'):
    self.check.load_reviewed_prose(path)
  self.assertIsNone(self.check.approved_prose(item['json_pointer'],
   {item['json_pointer']:'unread'},{item['json_pointer']:'read'},{item['json_pointer']:item}))
 def test_missing_manifest_preserves_strict_baseline(self):
  with tempfile.TemporaryDirectory() as td,patch.object(self.check,'PROSE_FILE',pathlib.Path(td)/'absent.json'):
   self.assertEqual(self.evaluate(self.current)[0],0)
   self.data['markets'][self.index]['title']=self.new
   self.assertEqual(self.evaluate(self.raw(self.data))[0],3)
 def test_sources_chart_linkage_and_empty_structure_still_fail(self):
  import copy
  self.data['markets'][self.index]['title']=self.new
  for name in self.check.ADAPTERS:
   with self.subTest(source=name):self.assertEqual(self.with_entries(self.data,[self.item],name)[0],3)
  for kind in ['chart','empty-container','duplicate-id','summary-only','unknown-shell']:
   d=copy.deepcopy(self.data);entries=[self.item]
   if kind=='chart':next(x for x in d['charts'] if x['id']=='jp-nursery-ict-halfway')['rows'][0]['value']+=1
   if kind=='empty-container':d['markets'][self.index]['extra']={}
   if kind=='duplicate-id':d['markets'].append(copy.deepcopy(d['markets'][self.index]))
   if kind=='summary-only':
    old=d['markets'][self.index]['summary'];new=old+' 補足。';d['markets'][self.index]['summary']=new
    entries.append(dict(self.item,json_pointer=f'/markets/{self.index}/summary',historical_hash=self.check.digest(old),current_hash=self.check.digest(new)))
   if kind=='unknown-shell':
    with patch.object(self,'current',self.current.replace(b'<style>',b'<style>/*unreviewed*/',1)):
     code,_=self.with_entries(d,entries)
   else:code,_=self.with_entries(d,entries)
   with self.subTest(kind=kind):self.assertEqual(code,3)

class NurseryKnownDifferentStudy(unittest.TestCase):
 def test_two_reviewed_sources_and_drift_in_any_receipt(self):
  import hashlib, importlib.util
  paths=pathlib.Path(__file__).resolve().parent/'demand-integrated'/'resolve_known_review.py'
  spec=importlib.util.spec_from_file_location('nursery_scope_contract',paths)
  review=importlib.util.module_from_spec(spec);spec.loader.exec_module(review)
  urls = (review.LANDING, review.REPORT, review.EFFECT)
  digest = lambda raw: hashlib.sha256(raw).hexdigest()
  blobs = {url:('synthetic reviewed document '+url).encode() for url in urls}
  discovery={'registered_report_found':True,'records':[
    {'url':u,'classification':'unreviewed_possible_report','adopted':False}
    for u in (review.LANDING,review.EFFECT)]}
  def checking(root, drift=None, redirect=None, add_unknown=False):
   from copy import deepcopy
   data=deepcopy(discovery)
   if add_unknown:
    data['records'].append({'url':'https://www.cfa.go.jp/new-unreviewed','classification':'unreviewed_possible_report','adopted':False})
   def fetch(url):
    return blobs[url]+(b' changed' if url==drift else b''),{
      'http_status':200,'final_url':'https://www.cfa.go.jp/other' if url==redirect else url}
   return review.resolve(data,root,fetch,fetch)
  with (patch.object(review,'LANDING_HASHES',{digest(blobs[review.LANDING])}),
        patch.object(review,'REPORT_HASH',digest(blobs[review.REPORT])),
        patch.object(review,'EFFECT_HASH',digest(blobs[review.EFFECT]))):
   with tempfile.TemporaryDirectory() as td:
    root=pathlib.Path(td)
    good=checking(root)
    self.assertEqual(good['status'],'no_new_matching_report_link_in_checked_list')
    self.assertTrue((root/'known-review.json').exists())
    self.assertTrue((root/'known-effect-review.json').exists())
    for item in good['records']:
     self.assertEqual(item['classification'],'reviewed_different_study_exact_content')
     self.assertFalse(item['adopted'])
     self.assertFalse(item['scope_review']['replacement_accepted'])
    for u in urls:
     for kwargs in ({'drift':u},{'redirect':u}):
      with self.subTest(**kwargs):
       bad=checking(root,**kwargs)
       self.assertEqual(bad['status'],'new_links_require_review')
       self.assertEqual(bad['new_candidate_count'],1)
    self.assertEqual(checking(root,add_unknown=True)['new_candidate_count'],1)
