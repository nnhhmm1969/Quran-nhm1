"""Build index referencing the existing annual corpus; never duplicate corpus bodies."""
import json,gzip,re,hashlib
from pathlib import Path
import fitz
base=Path('public/bayan-data')
out=base/'encyclopedia'
sources=json.load(gzip.open(base/'verse-statements-v2.json.gz'))['sources']
dates=r'\b(\d{1,2}\s*-\s*\d{1,2}\s*-\s*20\d{2}|20\d{2}\s*-\s*\d{1,2}\s*-\s*\d{1,2})\b'
exact={}
for year in (2005,2006):
 d=fitz.open(out/f'{year}.pdf')
 data={}
 for i,((_,title,start),name) in enumerate(zip(d.get_toc(),d.embfile_names())):
  id=re.search(r'\d+',name)[0]
  text=d.embfile_get(name).decode()
  date=re.search(dates,text[:400])
  end=d.get_toc()[i+1][2]-1 if i+1<len(d.get_toc()) else len(d)
  exact[id]={'title':title,'date':re.sub(r'\s','',date[0]) if date else '', 'pdfStart':start,'pdfEnd':end,'sourceUrl':f'https://nasser-alyamani.org/singlepost.php?p={id}'}
  data[id]=text
 (out/f'exact-{year}.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')
result=[]; seen=set(); texts={}; pages=[]; year=0
for s in sources:
 id=s['u'].rstrip('/').split('/')[-1]
 if id in seen: continue
 seen.add(id)
 if year!=s['y']:
  year=s['y'];pages=json.load(gzip.open(base/f'{year}.json.gz'))
 pp=s.get('p',[]); header=pages[pp[0]-1]['t'][:1300] if pp else ''
 date=re.search(dates,header[:500]); date=re.sub(r'\s','',date[0]) if date else ''
 title=s['t']
 if title in ('no-title',f'بيان عام {year}',''):
  # Prefer actual heading following the separator, not an invented title.
  parts=re.split(r'\n[_ـ]{5,}\s*\n',header,maxsplit=1)
  candidate=parts[1].strip().split('\n')[0] if len(parts)>1 else ''
  candidate=re.sub(r'\b[0-9a-fA-F]{6}#=COLOR\]','',candidate).strip()
  title=candidate if len(candidate)>5 else 'عنوان غير مثبت في الملف'
 rec={'id':id,'year':year,'title':title,'date':date,'sourceUrl':s['u'],'pages':pp,'verified':id in exact}
 if id in exact: rec.update(exact[id])
 # Exact identical stored pages are deduplicated only if body bytes match; metadata retained.
 body='\n\n'.join(pages[p-1]['t'] for p in pp if 0<p<=len(pages))
 fingerprint=hashlib.sha256(body.encode()).hexdigest()
 if body and fingerprint in texts and not rec['verified']:
  prev=texts[fingerprint];prev.setdefault('aliases',[]).append({k:rec[k] for k in ('id','title','date','sourceUrl','year')});continue
 if body: texts[fingerprint]=rec
 result.append(rec)
(out/'catalog.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')),encoding='utf8')
print(len(result),'canonical entries;',sum(r['verified'] for r in result),'source-text entries;',sum(not r['date'] for r in result),'unconfirmed dates;',sum(len(r.get('aliases',[])) for r in result),'duplicate bodies')
