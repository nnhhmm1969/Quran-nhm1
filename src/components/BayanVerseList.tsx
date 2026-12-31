import {rankSmart} from '../utils/smartTextSearch';
import {BayanStatementReader} from './BayanStatementReader';
import {getBayanCatalog,findBayanEntry,type BayanEntry} from '../utils/bayanReader';
import {readPersonal,savePersonal,type BayanPersonal} from '../utils/bayanPersonal';
import {useBackLayer} from '../utils/backNavigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, CheckCircle2, ChevronLeft, ChevronRight, FileText, ExternalLink, Search } from 'lucide-react';
import { getCorpusPages, corpusPdfUrl, type CorpusPage, type VerseStatement } from '../utils/bayanCorpus';
import { toArabicDigits, stripDiacriticsForSearch } from '../utils/arabicText';
import { loadLocalJson, saveLocalJson } from '../utils/offlineStore';
import { searchSelectionStatements, type ScopedBayanStatement, type BayanScopeQuery } from '../utils/bayanScopeSearch';

const keyOf=(x:VerseStatement)=>x.year+':'+(x.sourceUrl||x.pages.join(','));

function StatementReader({item,number,onBack,query}:{item:ScopedBayanStatement;number:number;onBack:()=>void;query:BayanScopeQuery}){
 const [catalog,setCatalog]=useState<BayanEntry[]>([]),[entry,setEntry]=useState<BayanEntry|null>(null),[personal,setPersonal]=useState(readPersonal),[error,setError]=useState(false);
 useEffect(()=>{let alive=true;getBayanCatalog().then(c=>{if(!alive)return;setCatalog(c);const e=findBayanEntry(c,item.year,item.pages[0],item.sourceUrl);if(e)setEntry(e);else setError(true)}).catch(()=>{if(alive)setError(true)});return()=>{alive=false}},[item.year,item.sourceUrl]);
 const update=(f:(p:BayanPersonal)=>BayanPersonal)=>setPersonal(p=>{const next=f(p);savePersonal(next);return next});
 return createPortal(<div dir="rtl" className="qk-bayan-section bayan-portal" role="dialog" aria-modal="true" aria-label={'قراءة البيان '+number}>
 {entry?<BayanStatementReader key={entry.id} entry={entry} entries={catalog} personal={personal} update={update} onBack={onBack} onOpen={setEntry} onAudio={()=>{}} initialMatch={entry.sourceUrl===item.sourceUrl||entry.pages.includes(item.pages[0])?query:undefined} preferReference={item.match.kind==='named'} initial={{id:entry.id,page:entry.verified?0:Math.max(0,entry.pages.indexOf(item.pages[0])),scroll:0}} onSettings={()=>window.dispatchEvent(new CustomEvent('qk-bayan-reader-settings'))}/>:<><button className="bayan-btn" onClick={onBack}><ArrowRight size={18}/>رجوع</button><p role="status">{error?'لم يُحدد البيان في الفهرس؛ افتح المصدر الأصلي.':'جاري تحميل البيان…'}</p>{error&&item.sourceUrl&&<a href={item.sourceUrl} target="_blank" rel="noreferrer">المصدر الأصلي</a>}</>}
 </div>,document.body)
}

const scopeCache=new Map<string,ScopedBayanStatement[]>();
export function BayanVerseList({query}:{query:BayanScopeQuery}){
 const queryKey=JSON.stringify(query);
 const scopeKey=Array.from(queryKey).reduce((n,c)=>Math.imul(n^c.charCodeAt(0),16777619),2166136261).toString(36);
 const [dates,setDates]=useState<Map<string,string>>(new Map());
 useEffect(()=>{getBayanCatalog().then(c=>setDates(new Map(c.map(e=>[e.sourceUrl,e.date])))).catch(()=>{})},[]);
 const [items,setItems]=useState<ScopedBayanStatement[]>([]),[ready,setReady]=useState(false),[error,setError]=useState(false);
 const [progress,setProgress]=useState({done:0,total:22});
 const [filter,setFilter]=useState(''),[visible,setVisible]=useState(12),[matchFilter,setMatchFilter]=useState('all');
 const readVisited=()=>Array.from(new Set([...loadLocalJson<string[]>('qk_bayan_read_scope_'+scopeKey,[]),...(query.legacyVerseId?loadLocalJson<string[]>('qk_bayan_read_'+query.legacyVerseId,[]):[])]));
 const [visited,setVisited]=useState<string[]>(readVisited);
 const [last,setLast]=useState<string|null>(null);
 const [reader,setReader]=useState<{item:ScopedBayanStatement;number:number}|null>(null);
 useBackLayer(!!reader,110,()=>setReader(null));
 useEffect(()=>{
  let cancelled=false;let worker:Worker|undefined;
  setReady(false);setError(false);setItems([]);setFilter('');setVisible(12);setMatchFilter('all');setProgress({done:0,total:22});setVisited(readVisited());setLast(null);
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
 function open(item:ScopedBayanStatement,number:number){
  const key=keyOf(item);
  setVisited(prev=>{const next=prev.includes(key)?prev:[...prev,key];saveLocalJson('qk_bayan_read_scope_'+scopeKey,next);return next});
  setLast(key);
  setReader({item,number});
 }
 function back(){setReader(null);}
 const displayed=useMemo(()=>{
  const q=stripDiacriticsForSearch(filter);
  const entries=items.map((item,i)=>({item,number:i+1})).filter(({item})=>matchFilter==='all'||item.match.kind===matchFilter);
  return q?rankSmart(entries,filter,({item})=>item.title+' '+item.year):entries;
 },[items,filter,matchFilter]);
 if(!ready)return <div className="py-4 text-xs space-y-2" role="status"><p>جاري البحث في البيانات…</p><progress value={progress.done} max={progress.total} className="w-full"/></div>;
 if(error)return <p role="alert" className="py-3 text-xs">تعذّر تحميل الفهرس. نزّل فهارس البيان عند الاتصال بالإنترنت.</p>;
 if(!items.length)return <p className="py-3 text-xs text-center">لا توجد نتائج مطابقة للتحديد الحالي.</p>;
 return <div className="space-y-2">
   <p className="text-xs font-semibold text-[#135D66] dark:text-[#68C7D2]">{query.label} · {toArabicDigits(displayed.length)} نتيجة</p>

   <label className="flex gap-2 items-center text-xs">درجة التطابق<select className="bayan-input" value={matchFilter} onChange={e=>{setMatchFilter(e.target.value);setVisible(12)}}><option value="all">جميع النتائج</option><option value="full">العبارة كاملة</option><option value="partial">عبارة متصلة جزئيًا</option><option value="words">كلمات متفرقة</option><option value="named">ذكر اسم السورة</option></select></label>
   {items.length>15&&<label className="flex items-center gap-1.5 border border-[#C8A24E]/60 rounded-lg px-2 bg-white/80 dark:bg-[#172B2E]"><Search size={14}/><input type="search" aria-label="بحث في البيانات المرتبطة" value={filter} onChange={e=>{setFilter(e.target.value);setVisible(12)}} className="w-full min-w-0 h-9 bg-transparent text-xs outline-none"/></label>}
   {displayed.slice(0,visible).map(({item,number})=>{
    const key=keyOf(item),seen=visited.includes(key);
    return <div key={key} className="bayan-linked-result"><button type="button" onClick={()=>open(item,number)} aria-label={'البيان '+number+' '+item.title+(seen?'، سبق فتحه':'')} className={'w-full text-right flex gap-2 items-start rounded-xl border p-2.5 '+(last===key?'border-[#135D66] bg-[#D7ECEE] dark:bg-[#17484F]':'border-[#C8A24E]/50 bg-white/85 dark:bg-[#172B2E]')}>
      <span className="shrink-0 rounded-full bg-[#135D66] text-white font-bold text-xs min-w-7 h-7 px-1 flex items-center justify-center">{toArabicDigits(number)}</span>
      <span className="min-w-0 flex-1 space-y-1"><span className="block text-xs font-semibold leading-relaxed text-[#135D66] dark:text-[#68C7D2]">{item.title}</span><span className="block text-[11px] text-[#675425] dark:text-[#E8D39B]">{dates.get(item.sourceUrl)?toArabicDigits(dates.get(item.sourceUrl)!):'عام '+toArabicDigits(item.year)}{item.match.full?' · مطابق كاملًا':item.match.kind==='partial'?' · '+toArabicDigits(Math.round(100*item.match.longest/item.match.totalWords))+'٪ متصل':item.match.kind==='named'?' · ذكر اسم السورة':' · كلمات متفرقة'}{' · '+toArabicDigits(item.occurrences)+' تكرار'}</span></span>
      {seen&&<CheckCircle2 size={16} className="shrink-0 text-green-700 dark:text-green-300" aria-label="سبق فتحه"/>}
    </button>{item.sourceUrl&&<a className="bayan-linked-source" href={item.sourceUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={13}/>المصدر الأصلي</a>}</div>
   })}
   {!displayed.length&&<p className="text-xs">لا توجد نتائج مطابقة للبحث.</p>}
   {visible<displayed.length&&<button type="button" onClick={()=>setVisible(n=>n+12)} className="noon-action w-full text-xs">عرض المزيد ({toArabicDigits(displayed.length-Math.min(visible,displayed.length))} متبقية)</button>}
   {reader&&<StatementReader item={reader.item} number={reader.number} onBack={back} query={query}/>}
 </div>;
}
