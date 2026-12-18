import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, CheckCircle2, ChevronLeft, ChevronRight, FileText, ExternalLink, Search } from 'lucide-react';
import { getCorpusPages, corpusPdfUrl, type CorpusPage, type VerseStatement } from '../utils/bayanCorpus';
import { toArabicDigits, stripDiacriticsForSearch } from '../utils/arabicText';
import { loadLocalJson, saveLocalJson } from '../utils/offlineStore';
import { searchSelectionStatements, type ScopedBayanStatement, type BayanScopeQuery } from '../utils/bayanScopeSearch';

const keyOf=(x:VerseStatement)=>x.year+':'+(x.sourceUrl||x.pages.join(','));

function StatementReader({item,number,onBack}:{item:VerseStatement;number:number;onBack:()=>void}){
 const [pages,setPages]=useState<CorpusPage[]|null>(null),[error,setError]=useState(false),[at,setAt]=useState(0);
 const scroller=useRef<HTMLDivElement>(null);
 const orderedPages=item.allPages.length?item.allPages:item.pages;
 const pageNumber=orderedPages[at];
 useEffect(()=>{let cancelled=false;getCorpusPages(item.year).then(p=>{if(!cancelled)setPages(p)}).catch(()=>{if(!cancelled)setError(true)});return()=>{cancelled=true}},[item.year]);
 useEffect(()=>{scroller.current?.scrollTo({top:0});},[at]);
 const go=(i:number)=>setAt(Math.max(0,Math.min(orderedPages.length-1,i)));
 const firstMatch=orderedPages.findIndex(p=>item.pages.includes(p));
 return createPortal(<div dir="rtl" className="fixed inset-0 z-[100] bg-[#F6EFE0] dark:bg-[#0D1A1C] text-[#1A292B] dark:text-[#F1EAE0] flex flex-col" role="dialog" aria-modal="true" aria-label="قراءة البيان">
  <header className="shrink-0 flex items-center gap-3 px-3 py-3 bg-[#FBF6E8] dark:bg-[#132427] border-b border-[#C8A24E]/70">
   <button type="button" onClick={onBack} className="noon-action shrink-0 flex items-center gap-1"><ArrowRight size={19}/> رجوع</button>
   <div className="min-w-0"><p className="text-xs text-[#675425] dark:text-[#E8D39B]">البيان رقم {toArabicDigits(number)} · عام {toArabicDigits(item.year)}</p><h2 className="font-display-ar font-bold text-sm leading-relaxed truncate" title={item.title}>{item.title}</h2></div>
  </header>
  <div ref={scroller} className="flex-1 overflow-y-auto p-4 sm:p-8 min-h-0">
   <div className="max-w-3xl mx-auto rounded-xl bg-[#FBF6E8] dark:bg-[#132427] border border-[#C8A24E]/55 p-4 space-y-3">
    <div className="text-xs flex flex-wrap items-center justify-between gap-2"><span>صفحة {toArabicDigits(pageNumber)} من الملف الأصلي</span><span>{item.pages.includes(pageNumber)?'تتضمن الآية المرتبطة':''}</span></div>
    {!pages&&!error&&<p role="status">جاري فتح البيان…</p>}
    {error&&<p role="alert">تعذّر فتح النص المحلي. نزّل ملفات البيان والفهارس عند الاتصال بالإنترنت.</p>}
    {pages&&<p className="whitespace-pre-line text-base sm:text-lg leading-[2.05]">{pages[pageNumber-1]?.t||'لم يُستخرج نص لهذه الصفحة.'}</p>}
   </div>
  </div>
  <footer className="shrink-0 bg-[#FBF6E8] dark:bg-[#132427] border-t border-[#C8A24E]/70 p-3 space-y-2">
   <div className="flex justify-between items-center gap-2 max-w-3xl mx-auto">
    <button type="button" disabled={at===0} onClick={()=>go(at-1)} className="noon-action flex items-center gap-1 disabled:opacity-40"><ChevronRight size={17}/>السابق</button>
    <span className="text-xs">{toArabicDigits(at+1)} / {toArabicDigits(orderedPages.length)}</span>
    <button type="button" disabled={at===orderedPages.length-1} onClick={()=>go(at+1)} className="noon-action flex items-center gap-1 disabled:opacity-40">التالي<ChevronLeft size={17}/></button>
   </div>
   <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
    {firstMatch>=0&&at!==firstMatch&&<button type="button" onClick={()=>go(firstMatch)} className="underline">انتقل إلى موضع الآية</button>}
    <a href={corpusPdfUrl('bayan-'+item.year,pageNumber)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline"><FileText size={13}/> PDF الأصلي</a>
    {item.sourceUrl&&<a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline"><ExternalLink size={13}/>المصدر الأصلي</a>}
   </div>
  </footer>
 </div>,document.body)
}

const scopeCache=new Map<string,ScopedBayanStatement[]>();
export function BayanVerseList({query}:{query:BayanScopeQuery}){
 const queryKey=JSON.stringify(query);
 const scopeKey=Array.from(queryKey).reduce((n,c)=>Math.imul(n^c.charCodeAt(0),16777619),2166136261).toString(36);
 const [items,setItems]=useState<ScopedBayanStatement[]>([]),[ready,setReady]=useState(false),[error,setError]=useState(false);
 const [progress,setProgress]=useState({done:0,total:22});
 const [filter,setFilter]=useState(''),[visible,setVisible]=useState(12);
 const readVisited=()=>Array.from(new Set([...loadLocalJson<string[]>('qk_bayan_read_scope_'+scopeKey,[]),...(query.legacyVerseId?loadLocalJson<string[]>('qk_bayan_read_'+query.legacyVerseId,[]):[])]));
 const [visited,setVisited]=useState<string[]>(readVisited);
 const [last,setLast]=useState<string|null>(null);
 const [reader,setReader]=useState<{item:VerseStatement;number:number}|null>(null);
 const historyToken=useRef<string|null>(null);
 useEffect(()=>{
  let cancelled=false;let worker:Worker|undefined;
  setReady(false);setError(false);setItems([]);setFilter('');setVisible(12);setProgress({done:0,total:22});setVisited(readVisited());setLast(null);
  const finish=(result:ScopedBayanStatement[])=>{if(cancelled)return;scopeCache.set(queryKey,result);if(scopeCache.size>8)scopeCache.delete(scopeCache.keys().next().value!);setItems(result);setReady(true);worker?.terminate();};
  const fail=()=>{if(!cancelled){setError(true);setReady(true);}worker?.terminate();};
  const cached=scopeCache.get(queryKey);
  if(cached)finish(cached);
  else if(typeof Worker!=='undefined'){
   try{
    worker=new Worker(new URL('../utils/bayanScope.worker.ts',import.meta.url),{type:'module'});
    worker.onmessage=(event)=>{if(cancelled)return;const m=event.data;if(m.type==='progress')setProgress({done:m.done,total:m.total});else if(m.type==='result')finish(m.items);else if(m.type==='error')fail();};
    worker.onerror=fail;worker.postMessage(query);
   }catch{searchSelectionStatements(query,(done,total)=>{if(!cancelled)setProgress({done,total});}).then(finish).catch(fail);}
  }else searchSelectionStatements(query,(done,total)=>{if(!cancelled)setProgress({done,total});}).then(finish).catch(fail);
  return()=>{cancelled=true;worker?.terminate();};
 },[queryKey]);
 // The in-app reader is an overlay, not a navigation to another section. The list and ayah remain mounted.
 useEffect(()=>{
  const onPop=()=>{if(historyToken.current&&history.state?.qkBayanReader!==historyToken.current){historyToken.current=null;setReader(null)}};
  const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape'&&historyToken.current){if(history.state?.qkBayanReader===historyToken.current)history.back();else{historyToken.current=null;setReader(null)}}};
  window.addEventListener('popstate',onPop);window.addEventListener('keydown',onKey);
  return()=>{window.removeEventListener('popstate',onPop);window.removeEventListener('keydown',onKey)};
 },[]);
 function open(item:VerseStatement,number:number){
  const key=keyOf(item);
  setVisited(prev=>{const next=prev.includes(key)?prev:[...prev,key];saveLocalJson('qk_bayan_read_scope_'+scopeKey,next);return next});
  setLast(key);
  const token='bayan-'+Date.now()+'-'+number;historyToken.current=token;
  try{history.pushState({...history.state,qkBayanReader:token},'',location.href)}catch{}
  setReader({item,number});
 }
 function back(){if(historyToken.current&&history.state?.qkBayanReader===historyToken.current){history.back()}else{historyToken.current=null;setReader(null)}}
 const displayed=useMemo(()=>{
  const q=stripDiacriticsForSearch(filter);
  const entries=items.map((item,i)=>({item,number:i+1}));
  return q?entries.filter(({item})=>stripDiacriticsForSearch(item.title+' '+item.year).includes(q)):entries;
 },[items,filter]);
 if(!ready)return <div className="py-4 text-xs space-y-2" role="status"><p>البحث في البيانات: {toArabicDigits(progress.done)} من {toArabicDigits(progress.total)} مجلدًا</p><progress value={progress.done} max={progress.total} className="w-full"/></div>;
 if(error)return <p role="alert" className="py-3 text-xs">تعذّر تحميل الفهرس. نزّل فهارس البيان عند الاتصال بالإنترنت.</p>;
 if(!items.length)return <p className="py-3 text-xs text-center">لا توجد نتائج مطابقة للتحديد الحالي.</p>;
 return <div className="space-y-2">
   <p className="text-xs font-semibold text-[#135D66] dark:text-[#68C7D2]">{query.label} · {toArabicDigits(items.length)} بيان</p>
   <p className="text-[11px]">{toArabicDigits(items.filter(x=>x.match.full).length)} كامل · {toArabicDigits(items.filter(x=>x.match.kind==='partial'||x.match.kind==='named').length)} جزئي/ذكر السورة · {toArabicDigits(items.filter(x=>x.match.kind==='words').length)} كلمات فقط</p>
   {items.length>15&&<label className="flex items-center gap-1.5 border border-[#C8A24E]/60 rounded-lg px-2 bg-white/80 dark:bg-[#172B2E]"><Search size={14}/><input type="search" aria-label="بحث في البيانات المرتبطة" value={filter} onChange={e=>{setFilter(e.target.value);setVisible(12)}} placeholder="بحث بالعنوان أو السنة" className="w-full min-w-0 h-9 bg-transparent text-xs outline-none"/></label>}
   {displayed.slice(0,visible).map(({item,number})=>{
    const key=keyOf(item),seen=visited.includes(key);
    return <button type="button" key={key} onClick={()=>open(item,number)} aria-label={'البيان '+number+' '+item.title+(seen?'، سبق فتحه':'')} className={'w-full text-right flex gap-2 items-start rounded-xl border p-2.5 '+(last===key?'border-[#135D66] bg-[#D7ECEE] dark:bg-[#17484F]':'border-[#C8A24E]/50 bg-white/85 dark:bg-[#172B2E]')}>
      <span className="shrink-0 rounded-full bg-[#135D66] text-white font-bold text-xs min-w-7 h-7 px-1 flex items-center justify-center">{toArabicDigits(number)}</span>
      <span className="min-w-0 flex-1 space-y-1"><span className="block text-xs font-semibold leading-relaxed text-[#135D66] dark:text-[#68C7D2]">{item.title}</span><span className="block text-[11px] text-[#675425] dark:text-[#E8D39B]">عام {toArabicDigits(item.year)}{item.match.full?' · مطابق كاملًا':item.match.kind==='partial'?' · '+toArabicDigits(Math.round(100*item.match.longest/item.match.totalWords))+'٪ متصل':item.match.kind==='named'?' · ذكر اسم السورة':' · كلمات متفرقة'}{' · '+toArabicDigits(item.occurrences)+' تكرار'}</span></span>
      {seen&&<CheckCircle2 size={16} className="shrink-0 text-green-700 dark:text-green-300" aria-label="سبق فتحه"/>}
    </button>
   })}
   {!displayed.length&&<p className="text-xs">لا توجد نتائج مطابقة للبحث.</p>}
   {visible<displayed.length&&<button type="button" onClick={()=>setVisible(n=>n+12)} className="noon-action w-full text-xs">عرض المزيد ({toArabicDigits(displayed.length-Math.min(visible,displayed.length))} متبقية)</button>}
   {reader&&<StatementReader item={reader.item} number={reader.number} onBack={back}/>}
 </div>;
}
