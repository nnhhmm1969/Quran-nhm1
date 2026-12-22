import {getBayanCatalog,findBayanEntry,copyBayanEvent,type BayanEntry} from '../utils/bayanReader';
import {SearchHighlight} from './SearchHighlight';
import { useState,useEffect } from 'react';
import {loadLocalJson,saveLocalJson} from '../utils/offlineStore';
import { Search, Download, FileText } from 'lucide-react';
import { searchCorpus, downloadCorpus, BAYAN_FORUM_URL, type CorpusHit } from '../utils/bayanCorpus';
import { getSurahMeta } from '../data/mushafMetadata';

export function BayanCorpusSearch({onOpenPdfPage,onGoToVerse,canDownload=false,request}:{onOpenPdfPage:(id:string,page:number)=>void;onGoToVerse:(s:number,a:number)=>void;canDownload?:boolean;request?:{query:string;mode:'literal'|'partial'|'smart';serial:number}}){
 const [catalog,setCatalog]=useState<BayanEntry[]>([]);
 useEffect(()=>{getBayanCatalog().then(setCatalog).catch(()=>{})},[]);
 const prior=loadLocalJson<{query:string;mode:'literal'|'partial'|'smart';results:CorpusHit[];searched:boolean}>('qk_bayan_recent_search',{query:'',mode:'partial',results:[],searched:false});
 const [query,setQuery]=useState(prior.query),[mode,setMode]=useState<'literal'|'partial'|'smart'>(prior.mode),[results,setResults]=useState<CorpusHit[]>(prior.results),[busy,setBusy]=useState(false),[progress,setProgress]=useState(''),[searched,setSearched]=useState(prior.searched),[error,setError]=useState('');
 useEffect(()=>saveLocalJson('qk_bayan_recent_search',{query,mode,results:results.slice(0,40),searched}),[query,mode,results,searched]);
 const [download,setDownload]=useState(''),[downloading,setDownloading]=useState(false);
 const [displayLimit,setDisplayLimit]=useState(40);
 useEffect(()=>{if(!request)return;setQuery(request.query);setMode(request.mode);void execute(request.query,request.mode);},[request?.serial]);
 async function execute(q:string,m:'literal'|'partial'|'smart'){if(!q.trim())return;setBusy(true);setError('');setSearched(false);setDisplayLimit(40);try{setResults(await searchCorpus(q,m,500,(n,t)=>setProgress(n+' / '+t)));setSearched(true)}catch(e){setError(e instanceof Error?e.message:'تعذر البحث في ملفات البيان')}finally{setBusy(false)}}
 async function search(e:React.FormEvent){e.preventDefault();if(!busy)void execute(query,mode)}
 async function save(pdf:boolean){setDownloading(true);setDownload('جاري التحميل…');try{await downloadCorpus(pdf,(n,t)=>setDownload('تحميل '+n+' / '+t));setDownload(pdf?'حُفظت الفهارس والملفات الأصلية للاستخدام دون إنترنت.':'حُفظت الفهارس والنصوص للبحث دون إنترنت.')}catch(e){setDownload(e instanceof Error?e.message:'تعذّر التحميل')}finally{setDownloading(false)}}
 return <div className="rounded-2xl parchment-surface border-2 border-[#C8A24E]/70 p-4 space-y-3">
  <h3 className="font-display-ar font-bold text-xl flex items-center gap-2"><Search size={20}/> البحث في البيان</h3>
  {canDownload&&<div className="space-y-2"><div className="flex flex-wrap gap-2">
    <button type="button" disabled={downloading} onClick={()=>void save(false)} className="noon-action inline-flex items-center gap-1"><Download size={16}/> تنزيل النصوص والفهارس (دون إنترنت)</button>
    <button type="button" disabled={downloading} onClick={()=>void save(true)} className="noon-action inline-flex items-center gap-1"><Download size={16}/> تنزيل الكل مع PDF</button>
  </div>{download&&<p role="status" className="text-sm">{download}</p>}<a href={BAYAN_FORUM_URL} target="_blank" rel="noreferrer" className="text-xs underline">المصدر الأصلي في المنتدى</a></div>}
  {!request&&<form onSubmit={search} className="flex flex-wrap gap-2">
   <input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="كلمة، عبارة، سؤال أو رقم آية" className="min-w-0 flex-1 min-h-11 px-3 rounded-xl border border-[#C8A24E] bg-white/80 dark:bg-[#0D1A1C]"/>
   <select aria-label="طريقة البحث" value={mode} onChange={e=>setMode(e.target.value as 'literal'|'partial'|'smart')} className="rounded-xl border border-[#C8A24E] px-2 bg-[#FAF3E1] dark:bg-[#132427]"><option value="partial">جزئي</option><option value="literal">مطابق</option><option value="smart">ذكي محلي</option></select>
   <button disabled={busy||!query.trim()} className="noon-action">{busy?'بحث '+progress:'بحث'}</button>
  </form>}
  {busy&&<p role="status">جاري البحث في ملفات البيان · {progress}</p>}
  {error&&<p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
  {searched&&<p className="text-sm">{results.length?('أفضل '+results.length+' نتيجة'):'لم توجد نتائج مطابقة.'}</p>}
  {results.slice(0,displayLimit).map(r=>{const entry=findBayanEntry(catalog,Number(r.pdfId.replace("bayan-","")),r.pageNumber);return <div key={r.pdfId+':'+r.pageNumber} className="border border-[#C8A24E]/50 p-3 rounded-xl space-y-2">
   <button type="button" onClick={()=>onOpenPdfPage(r.pdfId,r.pageNumber)} className="font-bold text-[#135D66] dark:text-[#68C7D2] flex items-center gap-2"><FileText size={16}/>{entry?.title??r.title} · {entry?.date??'صفحة '+r.pageNumber}</button>
   <p className="text-sm whitespace-pre-line" onCopy={e=>entry?copyBayanEvent(e,entry):e.preventDefault()}><SearchHighlight text={r.excerpt} query={query}/></p>
   <div className="flex flex-wrap gap-1">{r.refs.slice(0,12).map(id=>{const [s,a]=id.split(':').map(Number);return <button type="button" key={id} onClick={()=>onGoToVerse(s,a)} className="noon-action text-xs">{getSurahMeta(s)?.name} {a}</button>})}</div>
   {r.sourceUrl&&<a href={r.sourceUrl} target="_blank" rel="noreferrer" className="text-xs underline">الرابط الوارد في الملف</a>}
  </div>})}
 {results.length>displayLimit&&<button className="noon-action w-full" onClick={()=>setDisplayLimit(n=>n+40)}>عرض مزيد من النتائج</button>}
 </div>
}
