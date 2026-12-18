from pathlib import Path
import json,re,unicodedata,collections,gzip,shutil,os
root=Path('public/bayan-data');root.mkdir(exist_ok=True)
q=json.load(open('data/bayan-quran-source.json'))['verses']
def norm(t):
 t=unicodedata.normalize('NFKC',t)
 t=re.sub('[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]','',t)
 t=t.translate(str.maketrans('ٱأإآىةؤئ','اااايهوي'))
 return ' '.join(re.findall(r'[\u0621-\u064a]+|[0-9]+',t))
lookup=collections.defaultdict(list)
for v in q:
 w=norm(v['text']).split()
 if len(w)>=4:lookup[tuple(w[:4])].append((w,v['id']))
# exact full verse match after search normalization; short verses only when unique and visibly quoted.
short=collections.defaultdict(list)
for v in q:
 w=norm(v['text'])
 if 2<=len(w.split())<4:short[w].append(v['id'])
manifest=[]; links=collections.defaultdict(list);total=0; unknown=0; blanks=0
for f in sorted(Path('data/bayan-generated-pages').glob('*.json')):
 year=int(f.stem);pages=json.loads(f.read_text()); records=[]
 for i,t in enumerate(pages,1):
  words=norm(t).split(); refs=set()
  for j in range(len(words)-3):
   for w,key in lookup.get(tuple(words[j:j+4]),()):
    if words[j:j+len(w)]==w:refs.add(key)
  for fragment in re.findall(r'[﴿{](.*?)[﴾}]',t,re.S):
   vv=short.get(norm(fragment),[])
   if len(vv)==1:refs.add(vv[0])
  # Retain direct links printed in the PDF, never manufacture thread addresses.
  urls=list(dict.fromkeys(re.findall(r'(?:https?://)?(?:www\.)?(?:n-ye\.me|nasser-alyamani\.org)/[^\s<>()\[\]،؛]+',t)))
  urls=[('https://'+u if not u.startswith('http') else u).rstrip('.,;:') for u in urls]
  refs=sorted(refs,key=lambda x:tuple(map(int,x.split(':'))))
  for key in refs:links[key].append([year,i])
  records.append({'t':t,'r':refs,'u':urls})
  unknown+=t.count('�');blanks+=not t.strip()
 fname=f'bayanat_for_{year}.pdf'
 pdf=root/fname
 # Keep the original source intact.
 # Original PDF already exists in output folder.
 data=json.dumps(records,ensure_ascii=False,separators=(',',':')).encode()
 (root/f'{year}.json.gz').write_bytes(gzip.compress(data,compresslevel=6,mtime=0))
 m=re.search(r'عدد البيانات.*?:\s*(\d+)',pages[0] if pages else '')
 manifest.append({'id':f'bayan-{year}','title':f'سلسلة بيانات عام {year}','fileName':fname,'totalPages':len(pages),'year':year,'statementCount':int(m.group(1)) if m else None,'isFixedBase':True,'uploadedAt':'2026-12-19','bytes':pdf.stat().st_size,'indexBytes':(root/f'{year}.json.gz').stat().st_size})
 total+=len(pages)
 print(year,len(pages),sum(len(x['r']) for x in records),flush=True)
(root/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,separators=(',',':')))
(root/'verse-links.json.gz').write_bytes(gzip.compress(json.dumps(links,separators=(',',':')).encode(),compresslevel=6,mtime=0))
print('TOTAL',len(manifest),total,'verses',len(links),'links',sum(map(len,links.values())),'unknown',unknown,'blank',blanks,flush=True)
