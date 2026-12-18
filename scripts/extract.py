import fitz, glob, os, re, json, unicodedata, gzip, hashlib, time, collections
from pathlib import Path
src=Path('src/utils/pdfArabicFixer.ts').read_text()
maptext=src.split('MPDF_PUA_MAP:')[1].split('};')[0]
mp={int(k,16):v.encode().decode('unicode_escape') if '\\u' in v else v for k,v in re.findall(r"0x([a-f0-9]+): '([^']*)'", maptext)}
# Decode JS escapes without mis-decoding ordinary Arabic.
mp={int(k,16):re.sub(r'\\u([0-9a-fA-F]{4})',lambda m:chr(int(m[1],16)),v) for k,v in re.findall(r"0x([a-f0-9]+): '([^']*)'",maptext)}
ltr=re.compile(r'[a-zA-Z0-9٠-٩۰-۹]+(?:[-./:][a-zA-Z0-9٠-٩۰-۹]+)*')
mirror=str.maketrans('()[]{}<>«»﴾﴿',')(][}{><»«﴿﴾')
vis=re.compile('[\ufb50-\ufd3d\ufd40-\ufdff\ufe70-\ufeff\ue000-\uf8ff]')
norm=lambda t:unicodedata.normalize('NFKC',t.replace('اﷲ','الله').replace('ﷲ','الله'))
def fix(t):
 if not vis.search(t):return norm(t).strip()
 parts=[]; n=0
 for m in ltr.finditer(t):
  if m.start()>n: parts.append((False,t[n:m.start()]))
  parts.append((True,m.group())); n=m.end()
 if n<len(t):parts.append((False,t[n:]))
 out=''.join(s if k else s[::-1].translate(mirror) for k,s in reversed(parts))
 out=''.join(mp.get(ord(c),'�') if 0xe000<=ord(c)<=0xf8ff else c for c in out)
 return re.sub(r'\s+([،؛؟.!:,])',r'\1',norm(out)).strip()
def extract(page):
 spans=[]
 for s in page.get_texttrace():
  if not s['chars'] or abs(s['dir'][1])>.15 or s.get('type')==3:continue
  x0,y0,x1,y1=s['bbox']; text=''.join(chr(c[0]) for c in s['chars'] if c[0]>=32)
  if text:spans.append((s['chars'][0][2][1],x0,x1,text))
 spans.sort()
 lines=[]
 for r in spans:
  if lines and abs(lines[-1][0][0]-r[0])<=3.0:lines[-1].append(r)
  else:lines.append([r])
 output=[]
 for group in lines:
  t=''; end=None
  for y,x,x1,s in sorted(group,key=lambda r:r[1]):
   if end is not None and x-end>2.5 and not t.endswith(' ') and not s.startswith(' '):t+=' '
   t+=s;end=max(end or x1,x1)
  line=fix(t)
  if line:output.append(line)
 return '\n'.join(output)
dir=Path('data/bayan-generated-pages');dir.mkdir(exist_ok=True)
meta=[]
for f in sorted(glob.glob('public/bayan-data/bayanat_for_*.pdf')):
 year=int(Path(f).stem[-4:]); d=fitz.open(f); out=dir/f'{year}.json'
 pages=[]; missing=0; unknown=0
 if out.exists(): pages=json.loads(out.read_text())
 else:
  for p in d:
   t=extract(p); pages.append(t); missing+=not bool(t.strip()); unknown+=t.count('�')
  out.write_text(json.dumps(pages,ensure_ascii=False,separators=(',',':')))
 print(year,len(pages),'empty',sum(not bool(t.strip()) for t in pages),'unknown',sum(t.count('�') for t in pages),flush=True)
 if year==2005: print(pages[0],pages[2][:600],flush=True)
