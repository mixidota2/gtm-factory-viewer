#!/usr/bin/env python3
"""Read-only integration check; no map rewrite or publication."""
import argparse,hashlib,importlib.util,json,pathlib,re,subprocess
_supplement_spec = importlib.util.spec_from_file_location(
 'childcare_supplements', pathlib.Path(__file__).with_name('childcare_supplements.py'))
SUPPLEMENT = importlib.util.module_from_spec(_supplement_spec)
_supplement_spec.loader.exec_module(SUPPLEMENT)
BASE='ae8a1d8cc0758b5252ec3885b52819bcabfc7d8a7561ac51438770dd65415f32'
ROOT=pathlib.Path(__file__).resolve().parent.parent
def load(name):
 spec=importlib.util.spec_from_file_location(name,ROOT/f'demand-rebuilt-{name}/build.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
ADAPTERS={k:load(k) for k in ['gakudo','nursery']}
def snapshot(raw):return json.loads(re.search(rb'<script id="snapshot-data" type="application/json">(.*?)</script>',raw,re.S)[1])
def leaves(x,path=''):
 if isinstance(x,dict):
  for k,v in x.items():yield from leaves(v,path+'/'+k.replace('~','~0').replace('/','~1'))
 elif isinstance(x,list):
  for i,v in enumerate(x):yield from leaves(v,path+'/'+str(i))
 else:yield path,x
def digest(v):return hashlib.sha256(json.dumps(v,ensure_ascii=False,sort_keys=True).encode()).hexdigest()
# A fixed, separately reviewed exact-pair exception list, never learned from input.
PROSE_FILE = pathlib.Path(__file__).with_name('reviewed-prose.json')
PROSE_FIELDS = frozenset({'title','summary','text','body','entry','read_scope','unread',
 'value_hypothesis','limits','judgment_change','source_coverage',
 'comparison','scope_text','world_coverage_statement','comparison_rules',
 'population','primary_read_scope','independent_verification_scope','unconfirmed',
 'observation_text','evidence_type','context','population_denominator','locator'})
def prose_pointer(pointer):
 if not isinstance(pointer,str) or not pointer.startswith('/') or '~' in re.sub(r'~[01]','',pointer):return False
 parts=[x.replace('~1','/').replace('~0','~') for x in pointer.split('/')[1:]]
 field=parts[-2] if len(parts)>1 and parts[-1].isdigit() else parts[-1]
 return field in PROSE_FIELDS

def load_reviewed_prose(path):
 if not path.exists():return {}
 def unique(pairs):
  obj={}
  for key,value in pairs:
   if key in obj:raise ValueError('Duplicate reviewed-prose JSON key')
   obj[key]=value
  return obj
 obj=json.loads(path.read_text(),object_pairs_hook=unique)
 if type(obj) is not dict or set(obj)!={'schema_version','baseline_sha256','entries'} or type(obj['schema_version']) is not int or obj['schema_version']!=1 or obj['baseline_sha256']!=BASE or type(obj['entries']) is not list:
  raise ValueError('Invalid reviewed-prose manifest')
 result={}
 for item in obj['entries']:
  if type(item) is not dict or set(item)!={'json_pointer','historical_hash','current_hash','review_id'}:raise ValueError('Invalid reviewed-prose entry')
  pointer=item['json_pointer']
  if not prose_pointer(pointer) or pointer in result:raise ValueError('Invalid/duplicate reviewed-prose pointer')
  if any(type(item[k]) is not str or re.fullmatch(r'[0-9a-f]{64}',item[k]) is None for k in ['historical_hash','current_hash']):raise ValueError('Invalid reviewed-prose hash')
  if item['historical_hash']==item['current_hash'] or type(item['review_id']) is not str or not item['review_id'].strip():raise ValueError('Invalid reviewed-prose review')
  result[pointer]=item
 return result

def approved_prose(pointer,previous,current,approvals):
 if pointer not in previous or pointer not in current:return None
 old,new=previous[pointer],current[pointer]
 if type(old) is not str or type(new) is not str or not prose_pointer(pointer):return None
 item=approvals.get(pointer)
 if not item or digest(old)!=item['historical_hash'] or digest(new)!=item['current_hash']:return None
 # Exact hashes alone cannot authorize changed numeric tokens or links.
 if re.findall(r'\d+(?:[,.]\d+)*',old)!=re.findall(r'\d+(?:[,.]\d+)*',new):return None
 if re.findall(r'https?://[^\s)<>]+',old)!=re.findall(r'https?://[^\s)<>]+',new):return None
 return item

TV_SECTION_FILE = pathlib.Path(__file__).with_name('reviewed-tver-overview.json')
OVERVIEW_POINTER = '/overview/text'

def reviewed_tver_overview(previous, current, approvals, childcare_keys):
 # The TVer receipt is a fixed source review, not a prose or source bypass.
 # Existing childcare checks consume the actual snapshot, never reconstructed HTML.
 pointer=OVERVIEW_POINTER
 value=current.get(pointer)
 if type(value) is not str or not TV_SECTION_FILE.exists():
  return None
 row=json.loads(TV_SECTION_FILE.read_text())
 if digest(value)!=row['candidate_overview_sha256']:
  return None
 heading=row['candidate_heading']; following=row['next_heading']
 lines=value.splitlines(keepends=True)
 if not heading.startswith('### ') or not following.startswith('## '):
  return None
 starts=[i for i,line in enumerate(lines) if line.rstrip('\r\n')==heading]
 stops=[i for i,line in enumerate(lines) if line.rstrip('\r\n')==following]
 if len(starts)!=1 or len(stops)!=1 or stops[0]<=starts[0]:
  return None
 # The separator newline belongs to the suffix. The registered TVer text ends
 # with one newline, followed by the blank line before the next overview heading.
 start=starts[0]; stop=stops[0]
 while stop>start and lines[stop-1] in ('\n','\r\n'):
  stop-=1
 before=''.join(lines[:start]); section=''.join(lines[start:stop]); after=''.join(lines[stop:])
 restore=row['prior_subsection']
 if any(k in section or k in restore for k in childcare_keys):
  return None
 if (digest(before),digest(section),digest(after),digest(restore))!=(
  row['protected_prefix_sha256'],row['candidate_subsection_sha256'],
  row['protected_suffix_sha256'],row['prior_subsection_sha256'],
 ):
  return None
 prior_overview=before+restore+after
 if digest(prior_overview)!=row['prior_overview_sha256']:
  return None
 # Force the old leaf through the existing historical hash/pointer/token policy.
 # Never approve new numeric tokens as ordinary prose.
 prior_approval=approved_prose(pointer,previous,{pointer:prior_overview},approvals)
 if not prior_approval:
  return None
 return {'json_pointer':pointer,'review_id':row['review_id'],
         'prior_review_id':prior_approval['review_id'],'prior_overview_sha256':digest(prior_overview),
         'candidate_overview_sha256':digest(value),'candidate_subsection_sha256':digest(section)}

COMPARISON_FILE = pathlib.Path(__file__).with_name('reviewed-three-sector-comparison.json')
COMPARISON_POINTER = '/comparison'

def reviewed_comparison(previous, current, approvals):
 # This registers only the exact comparison text reviewed against the three
 # primary sources. The predecessor must still pass the original prose policy.
 value=current.get(COMPARISON_POINTER)
 if type(value) is not str or not COMPARISON_FILE.exists():
  return None
 row=json.loads(COMPARISON_FILE.read_text())
 if set(row)!={'review_id','prior_text','candidate_sha256','source_scope'} or digest(value)!=row['candidate_sha256']:
  return None
 prior=approved_prose(COMPARISON_POINTER,previous,{COMPARISON_POINTER:row['prior_text']},approvals)
 if not prior:
  return None
 return {'review_id':row['review_id'],'prior_review_id':prior['review_id'],
         'candidate_sha256':row['candidate_sha256'],'source_scope':row['source_scope']}

RENTAL_AVAILABILITY_FILE = pathlib.Path(__file__).with_name('reviewed-rental-availability.json')

def reviewed_rental_availability_predecessor(value):
 # Exact isolated section reversal. The prior TVer, coffee and childcare
 # receipts and original adapters are still evaluated on the predecessor.
 if type(value) is not str or not RENTAL_AVAILABILITY_FILE.exists():
  return None
 row=json.loads(RENTAL_AVAILABILITY_FILE.read_text())
 if (set(row)!={'review_id','predecessor_sha256','candidate_sha256','offset','length','after_sha256','before','source_scope','sources'}
     or digest(value)!=row['candidate_sha256']):
  return None
 start,length=row['offset'],row['length']
 if type(start) is not int or type(length) is not int or start<=0 or length<=0 or start+length>=len(value) or value[start-1]!='\n':
  return None
 after=value[start:start+length];before=row['before']
 if (digest(after)!=row['after_sha256'] or value.count(after)!=1
     or not all(part.startswith('## 国内旅行でレンタカー') and part.endswith('\n\n') for part in (after,before))
     or not value[start+length:].startswith('## 電子処方箋や産業廃棄物')):
  return None
 prior=value[:start]+before+value[start+length:]
 if digest(prior)!=row['predecessor_sha256']:
  return None
 return prior,{k:row[k] for k in ('review_id','candidate_sha256','predecessor_sha256','source_scope','sources')}

COFFEE_OCTOBER_FILE = pathlib.Path(__file__).with_name('reviewed-coffee-october.json')

def reviewed_coffee_october_predecessor(value):
 # Restore just the exact coffee passage, then run the older overview chain unchanged.
 if type(value) is not str or not COFFEE_OCTOBER_FILE.exists():
  return None
 row=json.loads(COFFEE_OCTOBER_FILE.read_text())
 if (set(row)!={'review_id','predecessor_sha256','candidate_sha256','offset','length','after_sha256','before','source_scope','sources'}
     or digest(value)!=row['candidate_sha256']):
  return None
 start,length=row['offset'],row['length']
 if type(start) is not int or type(length) is not int or start<=0 or length<=0 or start+length>=len(value) or value[start-1]!='\n':
  return None
 after=value[start:start+length];before=row['before']
 if (digest(after)!=row['after_sha256'] or value.count(after)!=1
     or not all(part.startswith('## コーヒーは支出が') and part.endswith('\n\n') for part in (after,before))
     or not value[start+length:].startswith('## 国内旅行でレンタカー')):
  return None
 prior=value[:start]+before+value[start+length:]
 if digest(prior)!=row['predecessor_sha256']:
  return None
 return prior,{k:row[k] for k in ('review_id','candidate_sha256','predecessor_sha256','source_scope','sources')}

SOCIAL_AGE_FILE = pathlib.Path(__file__).with_name('reviewed-social-age-overview.json')

def reviewed_social_age_predecessor(value):
 # Only restore the reviewed social-media subsection; keep the complete older source chain.
 if type(value) is not str or not SOCIAL_AGE_FILE.exists():
  return None
 row=json.loads(SOCIAL_AGE_FILE.read_text())
 if (set(row)!={'review_id','predecessor_sha256','candidate_sha256','offset','length','after_sha256','before','source_scope','sources'}
     or digest(value)!=row['candidate_sha256']):
  return None
 start,length=row['offset'],row['length']
 if type(start) is not int or type(length) is not int or start<=0 or length<=0 or start+length>=len(value) or value[start-1]!='\n':
  return None
 after=value[start:start+length];before=row['before']
 if (digest(after)!=row['after_sha256'] or value.count(after)!=1
     or not all(part.startswith('### TikTokとInstagramを使う人の割合が増えた\n') and part.endswith('\n\n') for part in (after,before))
     or not value[start+length:].startswith('### ケアプランのやり取り')):
  return None
 prior=value[:start]+before+value[start+length:]
 if digest(prior)!=row['predecessor_sha256']:
  return None
 return prior,{k:row[k] for k in ('review_id','candidate_sha256','predecessor_sha256','source_scope','sources')}

TVER_OVERVIEW_DEVICES_FILE = pathlib.Path(__file__).with_name('reviewed-tver-overview-devices.json')

def reviewed_tver_overview_devices_predecessor(value):
 # Restore an exact reviewed subsection, retaining all historic display and source checks.
 if type(value) is not str or not TVER_OVERVIEW_DEVICES_FILE.exists():
  return None
 row=json.loads(TVER_OVERVIEW_DEVICES_FILE.read_text())
 if (set(row)!={'review_id','predecessor_sha256','candidate_sha256','offset','length','after_sha256','before','source_scope','sources'}
     or digest(value)!=row['candidate_sha256']):
  return None
 start,length=row['offset'],row['length']
 if type(start) is not int or type(length) is not int or start<=0 or length<=0 or start+length>=len(value) or value[start-1]!='\n':
  return None
 after=value[start:start+length];before=row['before']
 if (digest(after)!=row['after_sha256'] or value.count(after)!=1
     or not all(part.startswith('### テレビ番組のネット配信') and part.endswith('\n\n') for part in (after,before))
     or not value[start+length:].startswith('## コーヒーは支出が')):
  return None
 prior=value[:start]+before+value[start+length:]
 if digest(prior)!=row['predecessor_sha256']:
  return None
 return prior,{k:row[k] for k in ('review_id','candidate_sha256','predecessor_sha256','source_scope','sources')}

TVER_THEME_5_FILE = pathlib.Path(__file__).with_name('reviewed-tver-theme-5.json')
TVER_THEME_5_CLAIMS = {'theme-5-text','theme-5-value_hypothesis','theme-5-limits','theme-5-judgment_change'}

def reviewed_tver_theme_5_predecessor(data):
 # Select only the exact reviewed bundle or its exact predecessor; reject mixed copies.
 if not TVER_THEME_5_FILE.exists():
  return None
 row=json.loads(TVER_THEME_5_FILE.read_text())
 if set(row)!={'review_id','rows'} or set(row['rows'])!=({'5'}|TVER_THEME_5_CLAIMS):
  return None
 themes=[t for t in data['themes'] if t['id']=='5']
 claims=[c for c in data['claims'] if c['claim_id'] in TVER_THEME_5_CLAIMS]
 if len(themes)!=1 or len(claims)!=4 or {c['claim_id'] for c in claims}!=TVER_THEME_5_CLAIMS:
  return None
 actual={'5':themes[0],**{c['claim_id']:c for c in claims}}
 rows=row['rows']
 for name,pair in rows.items():
  if (set(pair)!={'before','before_sha256','after_sha256'} or type(pair['before']) is not dict
      or pair['before'].get('id' if name=='5' else 'claim_id')!=name or digest(pair['before'])!=pair['before_sha256']):
   return None
 hashes={name:digest(value) for name,value in actual.items()}
 if all(hashes[name]==pair['after_sha256'] for name,pair in rows.items()):
  return rows['5']['before'],rows['theme-5-text']['before'],row['review_id']
 if all(hashes[name]==pair['before_sha256'] for name,pair in rows.items()):
  return themes[0],actual['theme-5-text'],None
 return None

TVER_PLAYBACK_FILE = pathlib.Path(__file__).with_name('reviewed-tver-playback-share.json')

def reviewed_tver_playback_predecessor(data):
 value=data['overview'].get('text')
 devices=reviewed_tver_overview_devices_predecessor(value)
 if devices:
  value=devices[0]
  data={**data,'overview':{**data['overview'],'text':value}}
 social_age=reviewed_social_age_predecessor(value)
 if social_age:
  value=social_age[0]
  data={**data,'overview':{**data['overview'],'text':value}}
 coffee_october=reviewed_coffee_october_predecessor(value)
 if coffee_october:
  value=coffee_october[0]
  data={**data,'overview':{**data['overview'],'text':value}}
 rental=reviewed_rental_availability_predecessor(value)
 if rental:
  data={**data,'overview':{**data['overview'],'text':rental[0]}}
 if type(value) is not str or not TVER_PLAYBACK_FILE.exists():
  return None
 row=json.loads(TVER_PLAYBACK_FILE.read_text())
 theme_5=None
 if TVER_THEME_5_FILE.exists():
  theme_5=reviewed_tver_theme_5_predecessor(data)
  if theme_5 is None:
   return None
  themes,claims=[theme_5[0]],[theme_5[1]]
 else:
  themes=[t for t in data['themes'] if t['id']=='5']
  claims=[c for c in data['claims'] if c['claim_id']=='theme-5-text']
 if len(themes)!=1 or len(claims)!=1:
  return None
 old={}
 for name,card in [('overview',data['overview']),('theme',themes[0]),('claim',claims[0])]:
  expected=row['rows'][name]; text=card.get('text'); paragraph=row['paragraph']
  if type(text) is not str or digest(text)!=expected['after'] or text.count(paragraph)!=1:
   return None
  old[name]=text.replace(paragraph,row['prior_paragraph'],1)
  if digest(old[name])!=expected['before']:
   return None
  if name!='overview' and card.get('source_urls')!=expected['source_urls']:
   return None
 if rental:
  row={**row,'rental_availability':rental[1]}
 if coffee_october:
  row={**row,'coffee_october':coffee_october[1]}
 if social_age:
  row={**row,'social_age':social_age[1]}
 if devices:
  row={**row,'tver_devices':devices[1]}
 if theme_5 and theme_5[2]:
  row={**row,'tver_theme_5_review_id':theme_5[2]}
 return old['overview'],row

VIDEO_OVERVIEW_FILE = pathlib.Path(__file__).with_name('reviewed-video-overview.json')

def reviewed_video_overview_predecessor(current):
 value=current.get(OVERVIEW_POINTER)
 if type(value) is not str or not VIDEO_OVERVIEW_FILE.exists():
  return None
 row=json.loads(VIDEO_OVERVIEW_FILE.read_text())
 if set(row)!={'review_id','overview_prior_sha256','overview_after_sha256','anchor','paragraph','sources','rows'} or digest(value)!=row['overview_after_sha256']:
  return None
 anchor=row['anchor']; new=anchor+'\n\n'+row['paragraph']
 if value.count(new)!=1:
  return None
 prior=value.replace(new,anchor,1)
 if digest(prior)!=row['overview_prior_sha256']:
  return None
 return prior,row

SOCIAL_THEME_1_FILE = pathlib.Path(__file__).with_name('reviewed-social-theme-1.json')
SOCIAL_THEME_1_CLAIMS = {'theme-1-text','theme-1-value_hypothesis','theme-1-limits','theme-1-judgment_change'}

def reviewed_social_theme_1_predecessor(data):
 # The bundle is all-or-nothing: even changes only to the compact card, a link,
 # locator, or one of the three supporting claims must fail the exact check.
 if not SOCIAL_THEME_1_FILE.exists():
  return None
 row=json.loads(SOCIAL_THEME_1_FILE.read_text())
 if set(row)!={'review_id','rows'} or set(row['rows'])!=({'1'}|SOCIAL_THEME_1_CLAIMS):
  return None
 themes=[t for t in data['themes'] if t['id']=='1']
 claims=[c for c in data['claims'] if c['claim_id'] in SOCIAL_THEME_1_CLAIMS]
 if len(themes)!=1 or len(claims)!=4 or {c['claim_id'] for c in claims}!=SOCIAL_THEME_1_CLAIMS:
  return None
 actual={'1':themes[0],**{c['claim_id']:c for c in claims}}
 rows=row['rows']
 for name,pair in rows.items():
  if (set(pair)!={'before','before_sha256','after_sha256'} or type(pair['before']) is not dict
      or pair['before'].get('id' if name=='1' else 'claim_id')!=name or digest(pair['before'])!=pair['before_sha256']):
   return None
 hashes={name:digest(value) for name,value in actual.items()}
 if all(hashes[name]==pair['after_sha256'] for name,pair in rows.items()):
  return rows['1']['before']['text'],rows['theme-1-text']['before']['text'],row['review_id']
 if all(hashes[name]==pair['before_sha256'] for name,pair in rows.items()):
  return themes[0]['text'],actual['theme-1-text']['text'],None
 return None

def video_overview_matches_related_text(data,row):
 if SOCIAL_THEME_1_FILE.exists():
  paired=reviewed_social_theme_1_predecessor(data)
  if paired is None:
   return False
  theme,claim=[paired[0]],[paired[1]]
 else:
  theme=[t['text'] for t in data['themes'] if t['id']=='1']
  claim=[c['text'] for c in data['claims'] if c['claim_id']=='theme-1-text']
 end='\n\n'+row['paragraph']
 if len(theme)!=1 or len(claim)!=1 or set(row['rows'])!={'theme','claim'}:
  return False
 for key,value in (('theme',theme[0]),('claim',claim[0])):
  expect=row['rows'][key]
  if type(value) is not str or not value.endswith(end) or digest(value)!=expect['after_sha256'] or digest(value[:-len(end)])!=expect['prior_sha256']:
   return False
 return True

CARE_THEME_2_FILE = pathlib.Path(__file__).with_name('reviewed-care-theme-2.json')
CARE_THEME_2_CLAIMS = {'theme-2-text','theme-2-value_hypothesis','theme-2-limits','theme-2-judgment_change'}

def reviewed_care_theme_2_predecessor(data):
 # Keep an exact five-object current and historical bundle; mixed fields are not an approved edit.
 if not CARE_THEME_2_FILE.exists():
  return None
 row=json.loads(CARE_THEME_2_FILE.read_text())
 if set(row)!={'review_id','rows'} or set(row['rows'])!=({'2'}|CARE_THEME_2_CLAIMS):
  return None
 themes=[t for t in data['themes'] if t['id']=='2']
 claims=[c for c in data['claims'] if c['claim_id'] in CARE_THEME_2_CLAIMS]
 if len(themes)!=1 or len(claims)!=4 or {c['claim_id'] for c in claims}!=CARE_THEME_2_CLAIMS:
  return None
 actual={'2':themes[0],**{c['claim_id']:c for c in claims}}
 rows=row['rows']
 for name,pair in rows.items():
  if (set(pair)!={'before','before_sha256','after_sha256'} or type(pair['before']) is not dict
      or pair['before'].get('id' if name=='2' else 'claim_id')!=name or digest(pair['before'])!=pair['before_sha256']):
   return None
 hashes={name:digest(value) for name,value in actual.items()}
 if all(hashes[name]==pair['after_sha256'] for name,pair in rows.items()):
  return {'review_id':row['review_id'],'before':{name:pair['before'] for name,pair in rows.items()}}
 if all(hashes[name]==pair['before_sha256'] for name,pair in rows.items()):
  return {'review_id':None,'before':actual}
 return None

INSURANCE_THEME_3_FILE = pathlib.Path(__file__).with_name('reviewed-insurance-theme-3.json')
INSURANCE_THEME_3_CLAIMS = {'theme-3-text','theme-3-value_hypothesis','theme-3-limits','theme-3-judgment_change'}

def reviewed_insurance_theme_3_predecessor(data):
 # Keep an exact five-object current and historical bundle; mixed fields are not an approved edit.
 if not INSURANCE_THEME_3_FILE.exists():
  return None
 row=json.loads(INSURANCE_THEME_3_FILE.read_text())
 if set(row)!={'review_id','rows'} or set(row['rows'])!=({'3'}|INSURANCE_THEME_3_CLAIMS):
  return None
 themes=[t for t in data['themes'] if t['id']=='3']
 claims=[c for c in data['claims'] if c['claim_id'] in INSURANCE_THEME_3_CLAIMS]
 if len(themes)!=1 or len(claims)!=4 or {c['claim_id'] for c in claims}!=INSURANCE_THEME_3_CLAIMS:
  return None
 actual={'3':themes[0],**{c['claim_id']:c for c in claims}}
 rows=row['rows']
 for name,pair in rows.items():
  if (set(pair)!={'before','before_sha256','after_sha256'} or type(pair['before']) is not dict
      or pair['before'].get('id' if name=='3' else 'claim_id')!=name or digest(pair['before'])!=pair['before_sha256']):
   return None
 hashes={name:digest(value) for name,value in actual.items()}
 if all(hashes[name]==pair['after_sha256'] for name,pair in rows.items()):
  return {'review_id':row['review_id'],'before':{name:pair['before'] for name,pair in rows.items()}}
 if all(hashes[name]==pair['before_sha256'] for name,pair in rows.items()):
  return {'review_id':None,'before':actual}
 return None

SECURITY_THEME_4_FILE = pathlib.Path(__file__).with_name('reviewed-security-theme-4.json')
SECURITY_THEME_4_CLAIMS = {'theme-4-text','theme-4-value_hypothesis','theme-4-limits','theme-4-judgment_change'}

def reviewed_security_theme_4_predecessor(data):
 # Keep an exact five-object current and historical bundle; mixed fields are not an approved edit.
 if not SECURITY_THEME_4_FILE.exists():
  return None
 row=json.loads(SECURITY_THEME_4_FILE.read_text())
 if set(row)!={'review_id','rows'} or set(row['rows'])!=({'4'}|SECURITY_THEME_4_CLAIMS):
  return None
 themes=[t for t in data['themes'] if t['id']=='4']
 claims=[c for c in data['claims'] if c['claim_id'] in SECURITY_THEME_4_CLAIMS]
 if len(themes)!=1 or len(claims)!=4 or {c['claim_id'] for c in claims}!=SECURITY_THEME_4_CLAIMS:
  return None
 actual={'4':themes[0],**{c['claim_id']:c for c in claims}}
 rows=row['rows']
 for name,pair in rows.items():
  if (set(pair)!={'before','before_sha256','after_sha256'} or type(pair['before']) is not dict
      or pair['before'].get('id' if name=='4' else 'claim_id')!=name or digest(pair['before'])!=pair['before_sha256']):
   return None
 hashes={name:digest(value) for name,value in actual.items()}
 if all(hashes[name]==pair['after_sha256'] for name,pair in rows.items()):
  return {'review_id':row['review_id'],'before':{name:pair['before'] for name,pair in rows.items()}}
 if all(hashes[name]==pair['before_sha256'] for name,pair in rows.items()):
  return {'review_id':None,'before':actual}
 return None

PRESCRIPTION_CARE_OVERVIEW_FILE = pathlib.Path(__file__).with_name('reviewed-prescription-care-overview.json')

def reviewed_prescription_care_predecessor(current):
 value=current.get(OVERVIEW_POINTER)
 if type(value) is not str or not PRESCRIPTION_CARE_OVERVIEW_FILE.exists():
  return None
 row=json.loads(PRESCRIPTION_CARE_OVERVIEW_FILE.read_text())
 if set(row)!={'review_id','prior_sha256','candidate_sha256','changes','sources'} or digest(value)!=row['candidate_sha256']:
  return None
 if len(row['changes'])!=3:
  return None
 prior=value
 for change in reversed(row['changes']):
  if set(change)!={'before','after'} or any(type(text) is not str or not text or '\n' in text for text in change.values()):
   return None
  if prior.count(change['after'])!=1:
   return None
  prior=prior.replace(change['after'],change['before'],1)
 if digest(prior)!=row['prior_sha256']:
  return None
 return prior,{'json_pointer':OVERVIEW_POINTER,'review_id':row['review_id'],
               'candidate_sha256':row['candidate_sha256'],'predecessor_sha256':row['prior_sha256'],'sources':row['sources']}

INSURANCE_OVERVIEW_FILE = pathlib.Path(__file__).with_name('reviewed-insurance-overview.json')

def reviewed_insurance_overview_predecessor(current):
 # Restore only the exact reviewed theme before running the full pre-existing chain.
 value=current.get(OVERVIEW_POINTER)
 if type(value) is not str or not INSURANCE_OVERVIEW_FILE.exists():
  return None
 row=json.loads(INSURANCE_OVERVIEW_FILE.read_text())
 if set(row)!={'review_id','predecessor_sha256','candidate_sha256','before','after_sha256','source'} or digest(value)!=row['candidate_sha256']:
  return None
 matches=re.findall(r'(?ms)^### ネットで手続きした掛け捨て保険への支出は、2026年1〜10月に10\.4%増えた\n.*?(?=\n\n### )',value)
 before=row['before']
 if len(matches)!=1 or digest(matches[0])!=row['after_sha256'] or type(before) is not str or not before.startswith('### ネットで購入・手続きした保険への支出は増えたが、窓口から移ったかは分からない\n'):
  return None
 if any(re.search(r'(?m)^#{1,3} ',part.partition('\n')[2]) for part in (before,matches[0])) or value.count(matches[0])!=1:
  return None
 prior=value.replace(matches[0],before,1)
 if digest(prior)!=row['predecessor_sha256']:
  return None
 return prior,{'json_pointer':OVERVIEW_POINTER,'review_id':row['review_id'],
               'candidate_sha256':row['candidate_sha256'],'predecessor_sha256':row['predecessor_sha256'],'source':row['source']}

SECURITY_OVERVIEW_FILE = pathlib.Path(__file__).with_name('reviewed-security-overview.json')

def reviewed_security_overview_predecessor(current):
 # Restore only the exact reviewed theme before running the full pre-existing chain.
 value=current.get(OVERVIEW_POINTER)
 if type(value) is not str or not SECURITY_OVERVIEW_FILE.exists():
  return None
 row=json.loads(SECURITY_OVERVIEW_FILE.read_text())
 if set(row)!={'review_id','predecessor_sha256','candidate_sha256','before','after_sha256','source'} or digest(value)!=row['candidate_sha256']:
  return None
 matches=re.findall(r'(?ms)^### 機械警備の対象住宅は増えたが、住宅以外はほぼ横ばい\n.*?(?=\n\n### )',value)
 before=row['before']
 if len(matches)!=1 or digest(matches[0])!=row['after_sha256'] or type(before) is not str or not before.startswith('### 機械警備の対象になっている住宅が増えた\n'):
  return None
 if any(re.search(r'(?m)^#{1,3} ',part.partition('\n')[2]) for part in (before,matches[0])) or value.count(matches[0])!=1:
  return None
 prior=value.replace(matches[0],before,1)
 if digest(prior)!=row['predecessor_sha256']:
  return None
 return prior,{'json_pointer':OVERVIEW_POINTER,'review_id':row['review_id'],
               'candidate_sha256':row['candidate_sha256'],'predecessor_sha256':row['predecessor_sha256'],'source':row['source']}

LAW_OVERVIEW_FILE = pathlib.Path(__file__).with_name('reviewed-law-overview.json')

def reviewed_law_overview_predecessor(current):
 # This restores one verified sentence before the existing rental, coffee,
 # TVer and childcare checks. It never approves the remainder of the text.
 value=current.get(OVERVIEW_POINTER)
 if type(value) is not str or not LAW_OVERVIEW_FILE.exists():
  return None
 row=json.loads(LAW_OVERVIEW_FILE.read_text())
 if set(row)!={'review_id','predecessor_sha256','candidate_sha256','before','after','source'} or digest(value)!=row['candidate_sha256']:
  return None
 before,after=row['before'],row['after']
 if type(before) is not str or type(after) is not str or not before.startswith('法律事務所では、') or not after.startswith('法律事務所については、') or value.count(after)!=1:
  return None
 prior=value.replace(after,before,1)
 if digest(prior)!=row['predecessor_sha256']:
  return None
 return prior,{'json_pointer':OVERVIEW_POINTER,'review_id':row['review_id'],
               'candidate_sha256':row['candidate_sha256'],'predecessor_sha256':row['predecessor_sha256'],
               'source':row['source']}

RENTAL_SECTION_FILE = pathlib.Path(__file__).with_name('reviewed-rental-overview.json')

def reviewed_rental_predecessor(current, childcare_keys):
 # Registration authorizes one reviewed subsection, not other overview
 # edits. The existing coffee, TVer and childcare chain still has to pass.
 value=current.get(OVERVIEW_POINTER)
 if type(value) is not str or not RENTAL_SECTION_FILE.exists():
  return None
 row=json.loads(RENTAL_SECTION_FILE.read_text())
 if set(row)!={'review_id','predecessor_sha256','candidate_sha256','offset','length','after_sha256','before','source_scope','sources'} or digest(value)!=row['candidate_sha256']:
  return None
 start,length=row['offset'],row['length']
 if type(start) is not int or type(length) is not int or start<=0 or length<=0 or start+length>=len(value) or value[start-1]!='\n':
  return None
 after=value[start:start+length]
 before=row['before']
 if digest(after)!=row['after_sha256'] or value.count(after)!=1:
  return None
 if not before.startswith('## レンタカー・カーシェア') or not after.startswith('## 国内旅行でレンタカー') or any(k in before or k in after for k in childcare_keys):
  return None
 predecessor=value[:start]+before+value[start+length:]
 if digest(predecessor)!=row['predecessor_sha256']:
  return None
 return predecessor,{'json_pointer':OVERVIEW_POINTER,'review_id':row['review_id'],
                     'candidate_sha256':digest(value),'predecessor_sha256':digest(predecessor),
                     'source_scope':row['source_scope'],'sources':row['sources']}

COFFEE_SECTION_FILE = pathlib.Path(__file__).with_name('reviewed-coffee-overview.json')

COFFEE_SCOPE_POINTER = '/editorial/scope_text'

def reviewed_coffee_predecessor(previous, current, approvals, childcare_keys):
 # Restore only the exact two independently reviewed coffee passages, while
 # leaving both the active snapshot and the existing TVer/childcare gates intact.
 value=current.get(OVERVIEW_POINTER)
 if type(value) is not str or not COFFEE_SECTION_FILE.exists():
  return None
 row=json.loads(COFFEE_SECTION_FILE.read_text())
 if digest(value)!=row['candidate_sha256']:
  return None
 parts=row['amendments']
 if [x['kind'] for x in parts]!=['lead','section']:
  return None
 last=0; spans=[]
 for part in parts:
  start,length=part['offset'],part['length']
  if type(start) is not int or type(length) is not int or start<last or length<=0 or start+length>len(value):
   return None
  end=start+length
  if start and value[start-1]!='\n':
   return None
  old=part['before']; new=value[start:end]
  marker='- **' if part['kind']=='lead' else '## コーヒー'
  if not old.startswith(marker) or not new.startswith(marker) or any(k in old or k in new for k in childcare_keys):
   return None
  if digest(new)!=part['after_sha256'] or value.count(new)!=1:
   return None
  spans.append((start,end,old))
  last=end
 predecessor=value
 for start,end,old in reversed(spans):
  predecessor=predecessor[:start]+old+predecessor[end:]
 if digest(predecessor)!=row['predecessor_sha256']:
  return None
 scope=current.get(COFFEE_SCOPE_POINTER)
 proof=row['scope']
 old_line,new_line=proof['before'],proof['after']
 if (type(scope) is not str or digest(scope)!=proof['target_sha256']
     or scope.count(new_line)!=1 or any(k in old_line or k in new_line for k in childcare_keys)):
  return None
 old_scope=scope.replace(new_line,old_line,1)
 if digest(old_scope)!=proof['prior_sha256']:
  return None
 old_scope_approval=approved_prose(COFFEE_SCOPE_POINTER,previous,{COFFEE_SCOPE_POINTER:old_scope},approvals)
 if not old_scope_approval:
  return None
 return predecessor,{'review_id':row['review_id'],'json_pointers':[OVERVIEW_POINTER,COFFEE_SCOPE_POINTER],
                     'predecessor_sha256':digest(predecessor),'candidate_sha256':digest(value),
                     'scope_review_id':old_scope_approval['review_id'],'scope_candidate_sha256':digest(scope)}

def structure(value):
 if isinstance(value,dict):return ('dict',tuple((k,structure(v)) for k,v in sorted(value.items())))
 if isinstance(value,list):return ('list',tuple(structure(v) for v in value))
 return type(value).__name__

# Exact reviewed renderers for the water supplement, metadata search, observation focus, re-selection, explicit search links and overseas article focus. This is not a
# source or browser approval: source/dependency guards below and browser CI
# remain independent. Any other renderer change requires review again.
# 2026-12-04: only the reading-guide prose string changed; all source guards still run.
REVIEWED_SHELLS = {
 'd89119709aae1ad7d4eeafaead2e443b4c330f23e86be138ab09cab55c348a69': 'lighting-spend-and-shipments-2026-12-16',
 '435b0407711884f9fdfe7d69a0c4b5686f1067b5a2007b2f94c006b05a2918ef': 'cooking-appliances-periods-2026-12-16',
 '084d21db0153ec74c3bbcd5083e7453066c73be67cb6139b4bfcb22cfe410570': 'accommodation-nights-and-source-status-2026-12-16',
 '44c0b2f93805912a5166ef296956c576c3379067fa796f36f31c024e92af4124': 'november-electronic-prescription-2026-12-11',
 'a886ebdaed83d81369b234fc20b83a28be5d8c00f5be0fe6bff5700db5ba048e': 'keep-observation-focus-2026-12-06',
 '2935f879bb5f2360114fc469f7d2286b9cf51424bac1eb5082eb25758838d319': 'travel-cpi-departure-month-2026-12-06',
 '0269c66986e2cae2dbd0d7da9f5deab3c640ff71d746becfa175ebd5f1a1cdd4': 'restore-domestic-library-position-2026-12-06',
 'c17a74b3a5cdbfa7704cee2a4a62abe4faa23189bd3fd7749cde99015c89f2e6': 'observation-number-and-unit-search-2026-12-06',
 '3faf3facf580ee44dd9b4157cba02305e6630fce030d3268d7c7aa8f335be98a': 'domestic-card-summary-search-2026-12-06',
 '87c550b5ec29949de401b167336a6cd83a41d429b46b108846fd6305f366edbc': 'current-reading-guide-prose-2026-12-04',
 'c4d73a01f9346f30be3fcf612d162c186657056268ba293cbac3b6786dad9ca4': 'three-sectors-comparison-prose-2026-12-03', '324509bbd24cf4f2b6994b58ccd9625618e069203676a8dcfe2d0e0b8c9f4d04': 'all-five-candidate-prose-2026-12-03', '3fc70c3366b3cd1f08f7eca68ebb790b31004b6ffbdfa38e9224f47cb250442f': 'travel-lighting-accommodation-ritual-candidates-2026-12-03', 'd08a1c6c1c3b6dc353a7b46f79785ff2669fda2bca7a2421e0ee7c5d5ef221cc': 'travel-lighting-accommodation-candidates-2026-12-03', 'a4aaaa3db7c82558581b2201b7697ae5eaac1c14af4a3764beb2562ccb906a6d': 'lighting-and-accommodation-candidates-2026-12-03', '01bc2e47679131f899b1ce3420110d1d6941ab8b26f61f64d4300182e16a27dd': 'accommodation-candidate-nights-2026-12-03', '23de8fc4a9d0ba85b1de3d3dd579228e6b18ca22aad23b3372dad8175b155d77': 'current-theme-panel-prose-2026-12-02', '133a46e3bd4de86a3bd6684509b2ecd8ef9c638faad55ef0e80240b472c8d1ca': 'current-reading-guide-2026-12-02', 'a858630ff5d7e604967cff1d742e613144c99722fb4d493e4c4ee9d1b70284ae': 'overseas-pricing-source-status-2026-12-02', 'a6f6e6eb784153f67a1a38c30814767b2835533cdfa42bbda10a1f82e2b49089': 'october-electronic-prescription-2026-12-02', 'f21d150ad6c25eb1a06238b86a57bd00941a6747fa7b3a9cf347b8996cae3eda': 'history-method-links-2026-11-23', 'd84c004a0d9f772adb2a1365b0ef60f6d6e411d982627a9d26b502275c6705b9': 'yomiyasu-home-lead-and-theme-2026-11-23', 'cb6e563fb3780750f054130c19796f32bb47e72ad944757945ea4e8146565dc5': 'yomiyasu-candidate-article-links-2026-11-23', 'ef2f8d5aff463552a87d1cccf6af1672be8c97e77395b6bc530df2708f9f0447': 'yomiyasu-domestic-reader-nav-2026-11-23', '7ea96c0fa5d144e0d259815aa11f5604439637bbfdf99803f0c642a89fce99d7': 'yomiyasu-overseas-reader-nav-2026-11-23', '4c9c580d33e2dccd2fd153a44468c7adcdf8d9d622b864015f1d2fc4792f2edd': 'yomiyasu-observation-status-2026-11-23', 'b8acc821cd42e241ec0b92ee3c9ae0f0e12781091db5afaecf6826d4e86d97a8': 'yomiyasu-erx-verification-limits-2026-11-23', 'e2e0acc6c97535ce034939b2cd0ff562cbf80af3e6773ca78962dcebdb48d965': 'yomiyasu-chart-source-details-2026-11-23', '062696be18f8740b01c799d79cae361d94e6d5c8f6b6b3f31baaf243f60671c3': 'yomiyasu-theme-reader-2026-11-22', '183a9cf4b114efa9f52843903a7162757ed092081401668b2e7333861bfe4374': 'yomiyasu-claim-reader-2026-11-22', '41554ec7f856c8fa5a8fec5552ba140a1ba9e39e9ca71e842fb0269f7a9ada3a': 'yomiyasu-home-dates-2026-11-22', '48bce5b8cd3f7469e2d2f24c58c46e02836e8be70635bdafc80ba08862f6772b': 'yomiyasu-candidate-reading-2026-11-22', '8d5e3b42fedcc2f4631946bc1c3019810f7cfb4dcda550f2964c2d411ea2f6b9': 'yomiyasu-comparison-reading-2026-11-22', 'bc0adc5c6a9608ef90d4cb436218efc0a22295cb03917a7885082c34017d8f75': 'yomiyasu-chart-reading-scope-2026-11-22', 'd7eb7dcc533a1d437c1379ba58d84ec85bc5481255bcf4c4a4286d5798dd61cd': 'yomiyasu-search-empty-states-2026-11-22', '47becc9f485fa1f66a185d52d77c73532616eb3644adf803c2e5769edc0e15dd': 'yomiyasu-navigation-evidence-labels-2026-11-22', '39e050ef47e04eef141d849eb7f2598dc466e4b4cb169cf631241cb61936154d': 'yomiyasu-candidate-conditions-2026-11-21', 'ac9acebd2754fe9d3b37f5a9c069beb92369b096e4272427263387d83647becf': 'yomiyasu-dental-water-labels-2026-11-20', '48dd588fdd22cce7aa92611dc3638a930c602c00a3e318efe809c80af6ba469a': 'yomiyasu-whole-document-2026-11-18', '4caccec4e8650eb1338a199cb270265ba298a7244a0746230dc5488e611c5276': 'lighting-september-2026-candidate', '62523bf19bfd3cfde35da50dd02a426b7b29a93f8284bb4dccf93c522459a7c5': 'overseas-article-keyboard-focus', '90d34ded8e7118f156dc67a8e4bad72617b881b0d8326218476babeaec465fc2': 'explicit-search-permalinks', '3de84d1fb0dd30ebc7a266f5de476252ab53717da236ca3e8562acdea7de4fcc': 'observation-reselection', '14a2d69ea5f3f175165367fd2f777c1e344ac7742e304cdb0d537e327ffc7969': 'observation-keyboard-focus', 'f647232756893d45b6c4b466245289f64a00d3a58f02dc7f6da760c5a25c5c3b': 'observation-metadata-search', 'ceab931427f9de31a6e15907293e589021ea3a68009f2363ca7cc648cd9ec6c8': 'water-coastwise-supplement'}
PATTERN = rb'(<script id="snapshot-data" type="application/json">).*?(</script>)'
def outside_snapshot(raw):
 if len(re.findall(PATTERN, raw, flags=re.S)) != 1:
  raise ValueError('Expected exactly one snapshot block')
 return re.sub(PATTERN, lambda m: m[1]+b'SNAPSHOT'+m[2], raw, flags=re.S)
def run(html,baseline,pdfs,out,supplemental_pdfs=None):
 out.mkdir(parents=True,exist_ok=False);raw=html.read_bytes();base=baseline.read_bytes()
 if hashlib.sha256(base).hexdigest()!=BASE:raise ValueError('Historical fixture differs')
 data=snapshot(raw);old=snapshot(base);states={};issues=[]
 approvals=load_reviewed_prose(PROSE_FILE)
 outside=outside_snapshot(raw);outside_equal=outside==outside_snapshot(base)
 outside_sha256=hashlib.sha256(outside).hexdigest();reviewed_shell=REVIEWED_SHELLS.get(outside_sha256)
 if not outside_equal and reviewed_shell is None:issues.append({'target':'HTML outside snapshot','reason':'Markup/style/rendering code differs from fixed baseline','decision':'Review code and run actual browser checks; data agreement alone is insufficient.'})
 for name,adapter in ADAPTERS.items():
  try:
   code=adapter.run(pdfs[name],html,out/name);states[name]=json.loads((out/name/'evidence.json').read_text());
   if code:issues.append({'target':name,'reason':states[name]['status'],'decision':'Review original source, period, denominator and named observation; do not reuse old interpretation.'})
  except (ValueError,OSError,subprocess.SubprocessError) as e:states[name]={'status':'failed','error':str(e)};issues.append({'target':name,'reason':str(e),'decision':'Resolve source/claim mismatch before integration.'})
 # Collect every leaf of related objects, plus incidental keyword/URL references elsewhere.
 keys=['jp-gakudo-ict-halfway','jp-nursery-ict-halfway','学童','保育',ADAPTERS['gakudo'].URL,ADAPTERS['nursery'].URL]
 def select(d):
  found={}
  for section in ['markets','claims','charts','themes']:
   for i,obj in enumerate(d[section]):
    if any(k in json.dumps(obj,ensure_ascii=False) for k in keys):found.update(leaves(obj,f'/{section}/{i}'))
  for p,v in leaves(d):
   if isinstance(v,str) and any(k in v for k in keys):found[p]=v
  return found
 def selected_shapes(d):
  return {f'/{section}/{i}':structure(obj) for section in ['markets','claims','charts','themes'] for i,obj in enumerate(d[section]) if any(k in json.dumps(obj,ensure_ascii=False) for k in keys)}
 old_shapes=selected_shapes(old);new_shapes=selected_shapes(data)

 supplements={}
 try:
  supplements=SUPPLEMENT.registered_amendments(
   old,data,supplemental_pdfs,
   {f'jp-{name}-ict-halfway.md':adapter.URL for name,adapter in ADAPTERS.items()},
  )
 except (ValueError,OSError,KeyError,IndexError,TypeError,subprocess.SubprocessError) as e:
  issues.append({'target':'2025–2026 childcare supplements','reason':str(e),'decision':'Compare title, lead and body with both official original supplements.'})
 exact_childcare=SUPPLEMENT.reviewed_childcare_claims(old,data,supplements)
 for pointer in sorted(set(old_shapes)|set(new_shapes)):
  if old_shapes.get(pointer)!=new_shapes.get(pointer) and pointer not in exact_childcare:issues.append({'target':pointer,'reason':'Related object structure/type differs','decision':'Review keys, array order/length and leaf types; prose approval cannot waive structure.'})
 identities_valid=True
 for section,key in [('markets','id'),('claims','claim_id'),('charts','id')]:
  ids=[obj.get(key) for obj in data[section]]
  if any(type(x) is not str for x in ids) or len(set(ids))!=len(ids):
   identities_valid=False;issues.append({'target':section,'reason':'Missing/duplicate object identity','decision':'Restore unique identities.'})
 for section,key,required in [('markets','id',['jp-gakudo-ict-halfway.md','jp-nursery-ict-halfway.md']),('claims','claim_id',['jp-gakudo-ict-halfway-observation','jp-nursery-ict-halfway-observation']),('charts','id',['jp-nursery-ict-halfway'])]:
  if any(sum(obj.get(key)==value for obj in data[section])!=1 for value in required):
   identities_valid=False;issues.append({'target':section,'reason':'Required related identity missing or duplicated','decision':'Restore required related identities.'})
 previous=select(old);current=select(data);dependencies=[];reviewed_changes=[]
 tver_playback=reviewed_tver_playback_predecessor(data)
 if not tver_playback and TVER_PLAYBACK_FILE.exists():
  tver_config=json.loads(TVER_PLAYBACK_FILE.read_text())
  tver_rows=[data['overview']]+[t for t in data['themes'] if t['id']=='5']+[c for c in data['claims'] if c['claim_id']=='theme-5-text']
  # Historical verification fixtures can still supply the unmodified version.
  # Any display mixing old and new material must report a failed review.
  if any(tver_config['source_url'] in card.get('source_urls',[]) or
         tver_config['paragraph'] in card.get('text','') or
         '約33%から約35%' in card.get('text','') for card in tver_rows):
   issues.append({'target':OVERVIEW_POINTER,'reason':'TVer playback paragraph or source differs across reviewed displays','decision':'Restore exact reviewed TVer figures, source links and scope.'})
 video_input_exact={**current,OVERVIEW_POINTER:tver_playback[0]} if tver_playback else current
 video_candidate=reviewed_video_overview_predecessor(video_input_exact)
 if video_candidate and not video_overview_matches_related_text(data,video_candidate[1]):
  issues.append({'target':OVERVIEW_POINTER,'reason':'Reviewed video paragraph differs in theme or observation','decision':'Restore both exact reviewed displays.'})
 video_input={**current,OVERVIEW_POINTER:video_candidate[0]} if video_candidate else current
 prescription_care_candidate=reviewed_prescription_care_predecessor(video_input)
 insurance_input={**current,OVERVIEW_POINTER:prescription_care_candidate[0]} if prescription_care_candidate else current
 insurance_candidate=reviewed_insurance_overview_predecessor(insurance_input)
 security_input={**current,OVERVIEW_POINTER:insurance_candidate[0]} if insurance_candidate else current
 security_candidate=reviewed_security_overview_predecessor(security_input)
 law_input={**current,OVERVIEW_POINTER:security_candidate[0]} if security_candidate else current
 law_candidate=reviewed_law_overview_predecessor(law_input)
 rental_input={**current,OVERVIEW_POINTER:law_candidate[0]} if law_candidate else current
 rental_candidate=reviewed_rental_predecessor(rental_input,keys)
 coffee_input={**current,OVERVIEW_POINTER:rental_candidate[0]} if rental_candidate else current
 coffee_candidate=reviewed_coffee_predecessor(previous,coffee_input,approvals,keys)
 tv_input={OVERVIEW_POINTER:coffee_candidate[0]} if coffee_candidate else current
 tv_review=reviewed_tver_overview(previous,tv_input,approvals,keys)
 coffee_review=coffee_candidate[1] if coffee_candidate and tv_review else None
 rental_review=rental_candidate[1] if rental_candidate and coffee_review else None
 law_review=law_candidate[1] if law_candidate and rental_review else None
 security_review=security_candidate[1] if security_candidate and law_review else None
 insurance_review=insurance_candidate[1] if insurance_candidate and security_review else None
 prescription_care_review=prescription_care_candidate[1] if prescription_care_candidate and insurance_review else None
 video_review=video_candidate[1] if video_candidate and prescription_care_review and video_overview_matches_related_text(data,video_candidate[1]) else None
 theme_1=reviewed_social_theme_1_predecessor(data) if video_review else None
 if theme_1 and theme_1[2]:
  video_review={**video_review,'social_theme_1_review_id':theme_1[2]}
 tver_playback_review=tver_playback[1] if tver_playback and video_review else None
 # This modern theme bundle does not alter the canonical overview or older reviewed displays.
 if tver_playback_review and CARE_THEME_2_FILE.exists():
  care_theme_2=reviewed_care_theme_2_predecessor(data)
  if care_theme_2 is None:
   issues.append({'target':'/themes/2','reason':'Care theme and evidence do not match either exact five-object revision','decision':'Restore the registered theme and its four matching cards.'})
  elif care_theme_2['review_id']:
   tver_playback_review={**tver_playback_review,'care_theme_2_review_id':care_theme_2['review_id']}
 # This modern theme bundle does not alter the canonical overview or older reviewed displays.
 if tver_playback_review and INSURANCE_THEME_3_FILE.exists():
  insurance_theme_3=reviewed_insurance_theme_3_predecessor(data)
  if insurance_theme_3 is None:
   issues.append({'target':'/themes/3','reason':'Insurance theme and evidence do not match either exact five-object revision','decision':'Restore the registered theme and its four matching cards.'})
  elif insurance_theme_3['review_id']:
   tver_playback_review={**tver_playback_review,'insurance_theme_3_review_id':insurance_theme_3['review_id']}
 # This modern theme bundle does not alter the canonical overview or older reviewed displays.
 if tver_playback_review and SECURITY_THEME_4_FILE.exists():
  security_theme_4=reviewed_security_theme_4_predecessor(data)
  if security_theme_4 is None:
   issues.append({'target':'/themes/4','reason':'Security theme and evidence do not match either exact five-object revision','decision':'Restore the registered theme and its four matching cards.'})
  elif security_theme_4['review_id']:
   tver_playback_review={**tver_playback_review,'security_theme_4_review_id':security_theme_4['review_id']}
 comparison_review=reviewed_comparison(previous,current,approvals)
 for pointer in sorted(set(previous)|set(current)):
  equal=pointer in previous and pointer in current and type(previous[pointer]) is type(current[pointer]) and previous[pointer]==current[pointer]
  approval=None if equal else approved_prose(pointer,previous,current,approvals)
  dependency={'json_pointer':pointer,'historical_hash':digest(previous.get(pointer)),'current_hash':digest(current.get(pointer)),'unchanged':equal,'reviewed_prose':bool(approval),'evidence_status':'unchanged inherited text/data, not newly source-verified' if equal else 'exact reviewed prose pair; not newly source-verified' if approval else 'unreviewed change'}
  if approval:dependency['review_id']=approval['review_id'];reviewed_changes.append(dict(approval))
  dependencies.append(dependency)
  if pointer in supplements:
   dependency['evidence_status']='exact registered article amendment; both original supplemental PDFs verified'
  card=next((review for prefix,review in exact_childcare.items() if pointer.startswith(prefix+'/')),None)
  if card:dependency['evidence_status']='exact registered childcare card; both original supplemental PDFs verified';dependency['review_id']=card
  tv_section=tv_review if pointer==OVERVIEW_POINTER else None
  if tv_section:
   dependency['evidence_status']='exact TVer subsection; all other overview bytes match the approved childcare dependency'
   dependency['review_id']=tv_section['review_id']
   if coffee_review:
    dependency['evidence_status']='exact coffee passages and TVer subsection; all other overview bytes match the approved childcare dependency'
    dependency['review_id']=coffee_review['review_id']
   if rental_review:
    dependency['evidence_status']='exact rental subsection; preceding overview must pass the existing coffee, TVer and childcare chain'
    dependency['review_id']=rental_review['review_id']
   if law_review:
    dependency['evidence_status']='exact law survey sentence; previous overview must pass rental, coffee, TVer and childcare checks'
    dependency['review_id']=law_review['review_id']
   if security_review:
    dependency['evidence_status']='exact security subsection; previous overview must pass all existing source dependency checks'
    dependency['review_id']=security_review['review_id']
   if insurance_review:
    dependency['evidence_status']='exact insurance subsection; previous overview must pass all existing source dependency checks'
    dependency['review_id']=insurance_review['review_id']
   if prescription_care_review:
    dependency['evidence_status']='exact three reviewed overview sentences; prior approvals and source adapters still apply; does not refetch prescription or care-plan sources'
    dependency['review_id']=prescription_care_review['review_id']
   if video_review:
    dependency['evidence_status']='exact video diary paragraph also checked in theme and observation; no prior checks bypassed'
    dependency['review_id']=video_review['review_id']
   if tver_playback_review:
    dependency['evidence_status']='exact TVer playback paragraph in overview, theme and claim; original URLs registered, not refetched by this check'
    dependency['review_id']=tver_playback_review['review_id']
    if 'rental_availability' in tver_playback_review:
     dependency['evidence_status']='exact rental availability revision and original overview/source chain; rental sources not refetched by this check'
     dependency['review_id']=tver_playback_review['rental_availability']['review_id']
    if 'coffee_october' in tver_playback_review:
     dependency['evidence_status']='exact coffee monthly and annual comparison; previous overview and original source checks still required'
     dependency['review_id']=tver_playback_review['coffee_october']['review_id']
    if 'social_age' in tver_playback_review:
     dependency['evidence_status']='exact social-media comparison subsection; earlier overview receipts and original sources still required'
     dependency['review_id']=tver_playback_review['social_age']['review_id']
    if 'tver_devices' in tver_playback_review:
     dependency['evidence_status']='exact TVer overview rewrite; earlier TVer displays, overview receipts, and original sources still required'
     dependency['review_id']=tver_playback_review['tver_devices']['review_id']
  coffee_scope=coffee_review if pointer==COFFEE_SCOPE_POINTER else None
  if coffee_scope:
   dependency['evidence_status']='exact coffee line; all other scope bytes match the approved childcare dependency'
   dependency['review_id']=coffee_scope['review_id']
  comparison=comparison_review if pointer==COMPARISON_POINTER else None
  if comparison:
   dependency['evidence_status']='exact comparison text and recorded manual source review; this check does not refetch comparison sources'
   dependency['review_id']=comparison['review_id']
  if not equal and not approval and pointer not in supplements and not card and not tv_section and not coffee_scope and not comparison:issues.append({'target':pointer,'reason':'Related display/source differs from historical fixture','decision':'Review text, comparison, denominator, dates and source linkage; no automatic rewrite.'})
 if identities_valid and all(s.get('status') in ['unchanged_source_and_claim','unchanged_source_values_match','unchanged_source_and_reviewed_claim'] for s in states.values()):
  for name in ADAPTERS:
   stem=f'jp-{name}-ict-halfway';claim=next(c for c in data['claims'] if c['claim_id']==stem+'-observation');market=next(m for m in data['markets'] if m['id']==stem+'.md')
   amendment_verified=any(entry['article_id']==market['id'] for entry in supplements.values())
   if (not amendment_verified and (market['summary']!=claim['text'] or market['text'].count(claim['text'])!=1)) or ADAPTERS[name].URL not in market['text']:issues.append({'target':stem,'reason':'Article/summary/claim/source linkage mismatch','decision':'Align observation displays and source.'})
  chart=next(c for c in data['charts'] if c['id']=='jp-nursery-ict-halfway');metric_keys=['any_adopt','four_all','contact','entry','planning','cashless'];expected=[float(states['nursery']['metrics'][k]['percent']) for k in metric_keys]
  if [r['value'] for r in chart['rows']]!=expected:issues.append({'target':'nursery chart','reason':'Chart values differ from source','decision':'Review chart rows with original table columns.'})
 report={'status':('registered_childcare_supplements_and_legacy_sources_match' if supplements else 'unchanged_sources_and_exact_reviewed_prose_match' if reviewed_changes else ('unchanged_sources_data_and_html_match' if outside_equal else 'unchanged_sources_data_and_reviewed_html_match')) if not issues else 'editorial_review_required','html_outside_snapshot_unchanged':outside_equal,'html_outside_snapshot_sha256':outside_sha256,'reviewed_renderer':reviewed_shell,'browser_render_verified':False,'source_runs':{k:s.get('status') for k,s in states.items()},'viewer_sha256':hashlib.sha256(raw).hexdigest(),'dependencies':dependencies,'reviewed_prose_changes':reviewed_changes,'registered_childcare_amendments':supplements,'reviewed_tver_overview':tv_review,'reviewed_coffee_overview':coffee_review,'reviewed_rental_overview':rental_review,'reviewed_law_overview':law_review,'reviewed_security_overview':security_review,'reviewed_insurance_overview':insurance_review,'reviewed_prescription_care_overview':prescription_care_review,'reviewed_video_overview':video_review,'reviewed_tver_playback_share':tver_playback_review,'reviewed_three_sector_comparison':comparison_review,'issues':issues,'publish_allowed':False,'update_applied':False,'scope':'Static data and exact outside-snapshot HTML comparison to the historical fixture or a specifically reviewed renderer hash only; no actual browser/render result verified. Related-object and keyword dependency inventory is not exhaustive semantic analysis. Exact fixture comparison and registered prose pairs do not newly validate inherited interpretations. Prose approval requires the fixed historical hash, pointer, current hash, string type and preserved numeric/link tokens; it never waives adapters or display linkage. The separately registered TVer subsection is checked only for exact boundaries and bytes; this integration check does not fetch TVer sources. The coffee review is confined to two exact overview passages and one exact scope line, chained to the existing TVer and childcare prose receipts. It does not fetch coffee sources. The rental review restores one verified subsection to its exact predecessor before the coffee and TVer checks; no transport source is fetched here. The law survey receipt restores only one sentence before these earlier checks; it does not refetch the law survey. The three-sector comparison receipt recognizes one exact text and requires its predecessor to pass the historic prose policy. It does not refetch comparison sources or waive the original PDFs.'}
 (out/'integration.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');return 0 if not issues else 3
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--html',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);p.add_argument('--gakudo-pdf',type=pathlib.Path,required=True);p.add_argument('--nursery-pdf',type=pathlib.Path,required=True);p.add_argument('--closing-pdf',type=pathlib.Path);p.add_argument('--subsidy-pdf',type=pathlib.Path);a=p.parse_args();raise SystemExit(run(a.html,ROOT/'demand-recovered/care-integration/tests/fixtures/historical-index.html',{'gakudo':a.gakudo_pdf,'nursery':a.nursery_pdf},a.out,{k:v for k,v in {'closing':a.closing_pdf,'subsidy':a.subsidy_pdf}.items() if v}))
