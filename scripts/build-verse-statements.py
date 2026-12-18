"""Create the compact statement list from the existing verified page index."""
import gzip,json,re
from pathlib import Path
from collections import defaultdict
base=Path('public/bayan-data')
sources=[]; keys={}; verses=defaultdict(dict); pages_count=0
for f in sorted(base.glob('20*.json.gz')):
    year=int(f.name[:4]); pages=json.load(gzip.open(f,'rt'))
    for i,p in enumerate(pages,1):
        if not p['r']: continue
        # The annual volumes put the short source URL in the footer. Prefer it to links quoted in the body.
        footer=' '.join(p['t'].splitlines()[-4:])
        urls=[u for u in p['u'] if re.fullmatch(r'https?://(?:www\.)?n-ye\.me/\d+',u)]
        url=next((u for u in reversed(urls) if u.split('://',1)[1] in footer),None) or (urls[-1] if urls else (p['u'][-1] if p['u'] else ''))
        key=(year,url or str(i))
        header=p['t'].splitlines()[0].strip()
        title=re.split(r'\s+\d{1,2}[-/]\d{1,2}[-/]\d{4}',header)[0]
        title=re.sub(r'^\s*\d+\s*','',title).strip()
        if len(title)<8 or 'www.' in title: title=f'بيان عام {year}'
        if key not in keys:
            keys[key]=len(sources)
            sources.append({'y':year,'t':title[:180],'u':url})
        idx=keys[key]
        for v in p['r']:
            verses[v].setdefault(idx,[]).append(i);pages_count+=1
data={'sources':sources,'verses':{v:[[k,*ps] for k,ps in groups.items()] for v,groups in verses.items()}}
(base/'verse-statements.json.gz').write_bytes(gzip.compress(json.dumps(data,ensure_ascii=False,separators=(',',':')).encode(),compresslevel=6,mtime=0))
print('Sources',len(sources),'verses',len(verses),'links',pages_count,'groups',sum(len(v) for v in verses.values()),'max',max(len(v) for v in verses.values()))
