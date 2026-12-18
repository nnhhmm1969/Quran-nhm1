"""Build ranked statement index, preserving all matching page references."""
import gzip,json,re,unicodedata
from pathlib import Path
from collections import defaultdict
base=Path('public/bayan-data')
quran=json.loads(Path('data/bayan-quran-source.json').read_text())['verses']
def norm(t):
    t=unicodedata.normalize('NFKC',t)
    t=re.sub('[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]','',t)
    t=t.translate(str.maketrans('ٱأإآىةؤئ','اااايهوي'))
    return ' '.join(re.findall(r'[\u0621-\u064a]+|[0-9]+',t))
needles={v['id']:' '+norm(v['text'])+' ' for v in quran}
sources=[]; keys={}; verses=defaultdict(dict); pages_count=0
for f in sorted(base.glob('20*.json.gz')):
    year=int(f.name[:4]); pages=json.load(gzip.open(f,'rt'))
    for i,p in enumerate(pages,1):
        footer=' '.join(p['t'].splitlines()[-4:])
        urls=[u for u in p['u'] if re.fullmatch(r'https?://(?:www\.)?n-ye\.me/\d+',u)]
        url=next((u for u in reversed(urls) if u.split('://',1)[1] in footer),None) or (urls[-1] if urls else (p['u'][-1] if p['u'] else ''))
        if not url and not p['r']:continue
        key=(year,url or str(i))
        header=p['t'].splitlines()[0].strip() if p['t'].splitlines() else ''
        title=re.split(r'\s+\d{1,2}[-/]\d{1,2}[-/]\d{4}',header)[0]
        title=re.sub(r'^\s*\d+\s*','',title).strip()
        if len(title)<8 or 'www.' in title: title=f'بيان عام {year}'
        if key not in keys:
            keys[key]=len(sources);sources.append({'y':year,'t':title[:180],'u':url,'p':[]})
        idx=keys[key];sources[idx]['p'].append(i)
        if not p['r']:continue
        normalized=' '+norm(p['t'])+' '
        for v in p['r']:
            if idx not in verses[v]:verses[v][idx]={'n':0,'p':[]}
            record=verses[v][idx];record['p'].append(i);record['n']+=max(1,normalized.count(needles[v]));pages_count+=1
# rank primarily by frequency of full-verse text, then number of linked pages, then stable source order
groups={v:[[k,r['n'],*r['p']] for k,r in sorted(items.items(),key=lambda z:(-z[1]['n'],-len(z[1]['p']),z[0]))] for v,items in verses.items()}
data={'version':2,'sources':sources,'verses':groups}
(base/'verse-statements-v2.json.gz').write_bytes(gzip.compress(json.dumps(data,ensure_ascii=False,separators=(',',':')).encode(),compresslevel=6,mtime=0))
print('Sources',len(sources),'verses',len(verses),'links',pages_count,'groups',sum(len(v) for v in groups.values()))
