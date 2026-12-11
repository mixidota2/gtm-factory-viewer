"""Read-only NPA list/report check. Changed reports require scope review."""
import pathlib,json,hashlib,urllib.request,urllib.parse,datetime,re,subprocess,decimal,argparse,unicodedata
from html.parser import HTMLParser
LIST='https://www.npa.go.jp/publications/statistics/safetylife/toukei.html'
REPORT='https://www.npa.go.jp/publications/statistics/safetylife/reiwa7keibigaikyo.pdf'
SHA='38ed1ff07881238a13963f808bb6193963b186b2b947c132c01c1cd1b0798d4a'
class Links(HTMLParser):
 def __init__(self):super().__init__();self.items=[];self.url=None;self.title=''
 def handle_starttag(self,t,a):
  if t=='a':self.url=dict(a).get('href');self.title=''
 def handle_data(self,s):
  if self.url:self.title+=s
 def handle_endtag(self,t):
  if t=='a' and self.url:self.items.append((urllib.parse.urljoin(LIST,self.url),self.title));self.url=None

def require_official_url(url):
 """Reject destinations before any request, including every redirect hop."""
 if any(ord(char) < 32 or ord(char) == 127 for char in url):
  raise ValueError('Control character in source URL')
 parsed=urllib.parse.urlsplit(url)
 if (parsed.scheme!='https' or parsed.hostname!='www.npa.go.jp'
     or parsed.port not in (None,443) or parsed.username is not None
     or parsed.password is not None):
  raise ValueError('Only the official HTTPS origin is allowed')

class OfficialRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,req,fp,code,msg,headers,newurl):
  require_official_url(req.full_url)
  require_official_url(newurl)
  return super().redirect_request(req,fp,code,msg,headers,newurl)

def fetch(url):
 require_official_url(url)
 with urllib.request.build_opener(OfficialRedirect).open(url,timeout=45) as r:
  require_official_url(r.url)
  if r.status!=200:raise ValueError('Unexpected response status')
  raw=r.read(16*1024*1024+1)
  if len(raw)>16*1024*1024:raise ValueError('Response exceeds size limit')
  return raw,{'http_status':r.status,'final_url':r.url}

def operator_totals(page8, page9):
 """Match the named year-end rows, retaining the count denominator."""
 year_row='Ｒ３Ｒ４Ｒ５Ｒ６Ｒ７'
 if any(year_row not in ''.join(page.split()) for page in (page8,page9)):
  raise ValueError('Operator table year columns differ')
 def numbers(pattern, text):
  match=re.search(pattern,text)
  if not match:
   raise ValueError('Operator row missing or changed')
  return [int(v.replace(',','')) for v in match[1].split()]
 total=numbers(r'対\s*象\s*施\s*設\s*数[^\S\n]+([0-9, ]+)',page8)
 averages=numbers(r'１業者当たりの対象施設数[^\S\n]+([0-9, ]+)',page9)
 match=re.search(r'機械警備業者数は令和７年12月末現在、(\d+)業者で、前年より(\d+)業者\s*(?:（[0-9.]+％）)?減少',page8)
 if len(total)!=5 or len(averages)!=5 or not match:
  raise ValueError('Operator table denominators differ')
 latest, decrease=map(int,match.groups())
 operators=[latest+decrease,latest]
 if [round(x/y) for x,y in zip(total[-2:],operators)]!=averages[-2:]:
  raise ValueError('Operator averages do not agree with totals and denominators')
 return {'years':[2024,2025],'facilities':total[-2:],'operators':operators,'facilities_per_operator':averages[-2:]}

def check_operator_observation(claim, numbers):
 text=claim['text'].split('\n\n')[-1]
 a,b=numbers['facilities']; c,d=numbers['operators']; e,f=numbers['facilities_per_operator']
 tokens=('2024年末から2025年末',f'{a:,}か所から{b:,}か所',f'業者の数は{c}から{d}',f'{e:,}か所から{f:,}か所','対象施設数を業者数で割る','全国の平均','個々の業者','時間が変わったかは、この数字では分かりません')
 if not all(token in text for token in tokens):
  raise ValueError('Published operator observation differs')
 if 'PDF9頁' not in claim.get('source_locators',{}).get('average_per_provider_2024_2025',''):
  raise ValueError('Published operator locator differs')

def check_viewer_observation(claim, theme, values):
 text=claim['text'];source=REPORT+'#page=8'
 if text!=theme['text'] or source not in claim['source_urls'] or source not in theme['source_urls']:
  raise ValueError('Claim/theme/source linkage differs')
 expected=['2025年末の1,950,261か所','2024年末の1,847,062か所','世帯数や新規契約数ではありません']
 year_end_phrasing=['年末に警備対象となっている場所','その年の末に警備の対象だった場所']
 growth=(decimal.Decimal(values[-1])/values[-2]-1)*100
 rounded=str(growth.quantize(decimal.Decimal('.1'),rounding=decimal.ROUND_HALF_UP))
 if not all(v in text for v in expected) or not any(v in text for v in year_end_phrasing) or '約'+rounded+'%増' not in text:
  raise ValueError('Published observation differs')
 return rounded

def run(html,out,fetcher=fetch):
 out.mkdir(parents=True,exist_ok=False);r={'status':'running','viewer_sha256':hashlib.sha256(html.read_bytes()).hexdigest(),'viewer_scope':'provided saved HTML; not live viewer retrieval','receipts':[],'issues':[],'update_applied':False,'publish_allowed':False}
 def save():(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2))
 def get(url,file):
  receipt={'url':url,'started_at':datetime.datetime.now(datetime.timezone.utc).isoformat()};r['receipts'].append(receipt);raw,meta=fetcher(url);receipt.update(meta,sha256=hashlib.sha256(raw).hexdigest(),finished_at=datetime.datetime.now(datetime.timezone.utc).isoformat());(out/file).write_bytes(raw)
  if receipt.get('http_status')!=200:raise ValueError('HTTP response not successful')
  return raw
 save()
 try:
  raw=get(LIST,'list.html');parser=Links();parser.feed(raw.decode());links=[{'url':u,'title':t} for u,t in parser.items if '警備業の概況' in ''.join(unicodedata.normalize('NFKC',t).split()) or ('keibi' in urllib.parse.urlsplit(u).path.lower() and urllib.parse.urlsplit(u).path.lower().endswith('.pdf'))];r['report_links']=links
  if not any(x['url']==REPORT for x in links):r['issues'].append('Registered report missing from official list')
  if any(x['url']!=REPORT for x in links):r['issues'].append('Unreviewed report link; period and comparability require review')
  pdf=get(REPORT,'report.pdf')
  if hashlib.sha256(pdf).hexdigest()!=SHA:r['issues'].append('Report bytes changed; definitions/tables/period must be reviewed before extraction')
  else:
   text=subprocess.check_output(['pdftotext','-f','8','-l','8','-layout',str(out/'report.pdf'),'-'],text=True,timeout=30);(out/'page8.txt').write_text(text);compact=''.join(text.split())
   if not all(v in compact for v in ['機械警備業務の対象施設数','各年末','Ｒ３Ｒ４Ｒ５Ｒ６Ｒ７','うち住宅数']):raise ValueError('Definition or year columns not verified')
   match=re.search(r'う\s*ち\s*住\s*宅\s*数\s+([\d, ]+)',text)
   values=[int(v.replace(',','')) for v in match[1].split()]
   if values!=[1711608,1742401,1747413,1847062,1950261]:raise ValueError('Reviewed row mapping differs')
   data=json.loads(re.search(rb'<script id="snapshot-data" type="application/json">(.*?)</script>',html.read_bytes(),re.S)[1]);claims=[c for c in data['claims'] if c['claim_id']=='theme-4-text'];themes=[t for t in data['themes'] if t['id']=='4']
   if len(claims)!=1 or len(themes)!=1:raise ValueError('Target not unique')
   rounded=check_viewer_observation(claims[0],themes[0],values)
   next_text=subprocess.check_output(['pdftotext','-f','9','-l','9','-layout',str(out/'report.pdf'),'-'],text=True,timeout=30)
   (out/'page9.txt').write_text(next_text)
   operators=operator_totals(text,next_text)
   check_operator_observation(claims[0],operators)
   r['verified']={'years':list(range(2021,2026)),'residential_locations':values,'growth_2024_to_2025_percent':rounded,'pdf_page':8,'printed_page':6,'unit':'各年末の機械警備対象施設のうち住宅数（か所）','claim_theme_equal':True,'operator_year_end':operators,'2019_comparison':'Not reverified here; prior separate republished-report review remains necessary.'}
 except Exception as e:r['issues'].append(str(e))
 r['status']='unchanged_within_checked_list_report_and_saved_viewer' if not r['issues'] else 'review_required_or_failed';save();return 0 if not r['issues'] else 3
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--html',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args();raise SystemExit(run(a.html,a.out))
