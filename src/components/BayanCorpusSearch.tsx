import {SearchAssist,rememberSearch} from './SearchAssist';
import {toArabicDigits} from '../utils/arabicText';
import type {BayanScopeQuery} from '../utils/bayanScopeSearch';
import {getBayanCatalog,findBayanEntry,copyBayanEvent,type BayanEntry} from '../utils/bayanReader';
import {SearchHighlight} from './SearchHighlight';
import { useState,useEffect,useRef } from 'react';
import {loadLocalJson,saveLocalJson} from '../utils/offlineStore';
import { Search, Download, FileText } from 'lucide-react';
import { searchCorpus, downloadCorpus, BAYAN_FORUM_URL, type CorpusHit } from '../utils/bayanCorpus';
import { getSurahMeta } from '../data/mushafMetadata';

let lastSearch:{query:string;mode:'literal'|'partial'|'smart';results:CorpusHit[];searched:boolean;count?:number}|undefined;
export function BayanCorpusSearch({onOpenPdfPage,onGoToVerse,canDownload=false,request}:{onOpenPdfPage:(id:string,page:number,match?:BayanScopeQuery)=>void;onGoToVerse:(s:number,a:number)=>void;canDownload?:boolean;request?:{query:string;mode:'literal'|'partial'|'smart';serial:number}}){
 const activeWorker=useRef<Worker|null>(null),generation=useRef(0);
 useEffect(()=>()=>{generation.current++;activeWorker.current?.terminate()},[]);
 const [catalog,setCatalog]=useState<BayanEntry[]>([]);
 useEffect(()=>{getBayanCatalog().then(setCatalog).catch(()=>{})},[]);
 const prior=lastSearch??loadLocalJson<{query:string;mode:'literal'|'partial'|'smart';results:CorpusHit[];searched:boolean;count?:number}>('qk_bayan_verified_search_v1',{query:'',mode:'smart',results:[],searched:false});
 const [query,setQuery]=useState(prior.query),[mode,setMode]=useState<'literal'|'partial'|'smart'>(prior.mode??'smart'),[results,setResults]=useState<CorpusHit[]>(prior.results),[busy,setBusy]=useState(false),[progress,setProgress]=useState(''),[searched,setSearched]=useState(prior.searched),[resultCount,setResultCount]=useState(prior.count??prior.results.length),[error,setError]=useState('');
 useEffect(()=>saveLocalJson('qk_bayan_verified_search_v1',{query,mode,results:results.slice(0,40),count:resultCount,searched}),[query,mode,results,resultCount,searched]);
 const [download,setDownload]=useState(''),[downloading,setDownloading]=useState(false);
 const [displayLimit,setDisplayLimit]=useState(40);
 function clearResults(){generation.current++;activeWorker.current?.terminate();activeWorker.current=null;lastSearch=undefined;setBusy(false);setSearched(false);setResults([]);setResultCount(0);setProgress('');setError('');}
 function editQuery(q:string){if(q===query)return;clearResults();setQuery(q);}
 function editMode(m:'literal'|'partial'|'smart'){if(m===mode)return;clearResults();setMode(m);}
 useEffect(()=>{if(!request)return;setQuery(request.query);setMode(request.mode);void execute(request.query,request.mode);},[request?.serial]);
 async function execute(q:string,m:'literal'|'partial'|'smart'){
  if(!q.trim())return;rememberSearch('bayan',q);const id=++generation.current;activeWorker.current?.terminate();activeWorker.current=null;
  setBusy(true);setError('');setSearched(false);setProgress('');setResults([]);setResultCount(0);setDisplayLimit(40);
  const finish=(items:CorpusHit[])=>{if(id===generation.current){setResults(items);setResultCount(items.length);setSearched(true);setBusy(false);lastSearch={query:q,mode:m,results:items,searched:true,count:items.length};}};
  const fail=(message:string)=>{if(id===generation.current){setError(message);setBusy(false);}};
  if(typeof Worker!=='undefined'){try{const worker=new Worker(new URL('../utils/bayanCorpusSearch.worker.ts',import.meta.url),{type:'module'});activeWorker.current=worker;
    worker.onmessage=(e)=>{if(e.data.type==='progress'){if(id===generation.current)setProgress(toArabicDigits(e.data.done)+' / '+toArabicDigits(e.data.total));return;}worker.terminate();if(activeWorker.current===worker)activeWorker.current=null;if(e.data.type==='result')finish(e.data.items);else fail(e.data.message);};
    worker.onerror=()=>{worker.terminate();if(activeWorker.current===worker)activeWorker.current=null;searchCorpus(q,m,6000,(done,total)=>{if(id===generation.current)setProgress(toArabicDigits(done)+' / '+toArabicDigits(total))}).then(finish).catch(e=>fail(e instanceof Error?e.message:'تعذر البحث في ملفات البيان'));};worker.postMessage({query:q,mode:m,limit:6000});return;
   }catch{/* fallback for browsers without module workers */}}
  try{finish(await searchCorpus(q,m,6000,(done,total)=>{if(id===generation.current)setProgress(toArabicDigits(done)+' / '+toArabicDigits(total))}));}catch(e){fail(e instanceof Error?e.message:'تعذر البحث في ملفات البيان');}
 }
 async function search(e:React.FormEvent){e.preventDefault();if(!busy)void execute(query,mode)}
 async function save(pdf:boolean){setDownloading(true);setDownload('جاري التحميل…');try{await downloadCorpus(pdf,(n,t)=>setDownload('تحميل '+n+' / '+t));setDownload(pdf?'حُفظت الفهارس والملفات الأصلية للاستخدام دون إنترنت.':'حُفظت الفهارس والنصوص للبحث دون إنترنت.')}catch(e){setDownload(e instanceof Error?e.message:'تعذّر التحميل')}finally{setDownloading(false)}}
 return <div className="rounded-2xl parchment-surface border-2 border-[#C8A24E]/70 p-4 space-y-3">
  <h3 className="font-display-ar font-bold text-xl flex items-center gap-2"><Search size={20}/> البحث في البيان</h3>
  {canDownload&&<div className="space-y-2"><div className="flex flex-wrap gap-2">
    <button type="button" disabled={downloading} onClick={()=>void save(false)} className="noon-action inline-flex items-center gap-1"><Download size={16}/> تنزيل النصوص والفهارس (دون إنترنت)</button>
    <button type="button" disabled={downloading} onClick={()=>void save(true)} className="noon-action inline-flex items-center gap-1"><Download size={16}/> تنزيل الكل مع PDF</button>
  </div>{download&&<p role="status" className="text-sm">{download}</p>}<a href={BAYAN_FORUM_URL} target="_blank" rel="noreferrer" className="text-xs underline">المصدر الأصلي في المنتدى</a></div>}
  {!request&&<form onSubmit={search} className="qk-wide-search-form flex flex-wrap gap-2">
   <input type="search" aria-label="البحث" value={query} onChange={e=>editQuery(e.target.value)} className="w-full min-w-0 min-h-14 px-3 rounded-xl border border-[#C8A24E] bg-white/80 dark:bg-[#0D1A1C]"/>
   <select aria-label="طريقة البحث" value={mode} onChange={e=>editMode(e.target.value as 'literal'|'partial'|'smart')} className="rounded-xl border border-[#C8A24E] px-2 bg-[#FAF3E1] dark:bg-[#132427]"><option value="smart">ذكي (تلقائي)</option><option value="literal">مطابق</option><option value="partial">جزئي</option></select>
   <button disabled={busy||!query.trim()} className="noon-action">{busy?'جاري البحث…':'بحث'}</button>
  </form>}
  {!request&&<SearchAssist domain="bayan" query={query} onQuery={editQuery}/>}
  {busy&&<p role="status">جاري البحث… {progress}</p>}
  {error&&<p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
  {searched&&<p className="text-sm">{resultCount?(toArabicDigits(resultCount)+' نتيجة'):'لم توجد نتائج مطابقة.'}</p>}
  {results.slice(0,displayLimit).map(r=>{const entry=findBayanEntry(catalog,Number(r.pdfId.replace("bayan-","")),r.pageNumber,r.sourceUrl);return <div key={r.pdfId+':'+r.pageNumber} className="border border-[#C8A24E]/50 p-3 rounded-xl space-y-2">
   <button type="button" onClick={()=>onOpenPdfPage(r.pdfId,r.pageNumber,{text:r.matchText||query,label:query,letter:true,search:true,sourceUrl:r.sourceUrl,statementId:r.statementId})} className="font-bold text-[#135D66] dark:text-[#68C7D2] flex items-center gap-2"><FileText size={16}/>{entry?.title??r.title} · {entry?toArabicDigits(entry.date):'صفحة '+toArabicDigits(r.pageNumber)}</button>
   <p className="text-sm whitespace-pre-line" onCopy={e=>entry?copyBayanEvent(e,entry):e.preventDefault()}><SearchHighlight text={r.excerpt} query={r.topicWords?.join(' ')||r.corrections?.join(' ')||query}/></p>{!!r.topicWords?.length&&<small>صلة موضوعية بحسب الألفاظ: {r.topicWords.join('، ')}</small>}{!!r.corrections?.length&&<small>تصحيح إملائي محتمل: {r.corrections.join('، ')}</small>}
   <div className="flex flex-wrap gap-1">{r.refs.slice(0,12).map(id=>{const [s,a]=id.split(':').map(Number);return <button type="button" key={id} onClick={()=>onGoToVerse(s,a)} className="noon-action text-xs">{getSurahMeta(s)?.name} {toArabicDigits(a)}</button>})}</div>
   {r.sourceUrl&&<a href={r.sourceUrl} target="_blank" rel="noreferrer" className="text-xs underline">المصدر الأصلي</a>}
  </div>})}
 {searched&&resultCount>results.length&&<button className="noon-action w-full" onClick={()=>void execute(query,mode)}>استعادة جميع نتائج البحث</button>}
 {results.length>displayLimit&&<button className="noon-action w-full" onClick={()=>setDisplayLimit(n=>n+40)}>عرض مزيد من النتائج</button>}
 </div>
}
