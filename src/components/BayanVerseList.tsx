import { useEffect, useMemo, useState } from 'react';
import { FileText, ExternalLink, Search } from 'lucide-react';
import { getVerseStatements, type VerseStatement } from '../utils/bayanCorpus';
import { toArabicDigits, stripDiacriticsForSearch } from '../utils/arabicText';

export function BayanVerseList({verseId,onOpenPdfPage}:{verseId:string;onOpenPdfPage:(pdfId:string,page:number)=>void}){
 const [items,setItems]=useState<VerseStatement[]>([]),[ready,setReady]=useState(false),[grouped,setGrouped]=useState(true),[error,setError]=useState(false);
 const [filter,setFilter]=useState(''),[visible,setVisible]=useState(30);
 useEffect(()=>{
  let cancelled=false;
  setReady(false);setError(false);setItems([]);setFilter('');setVisible(30);
  getVerseStatements(verseId).then(r=>{if(!cancelled){setItems(r.items);setGrouped(r.grouped);setReady(true)}}).catch(()=>{if(!cancelled){setError(true);setReady(true)}});
  return ()=>{cancelled=true};
 },[verseId]);
 const displayed=useMemo(()=>{
  const q=stripDiacriticsForSearch(filter);
  return q?items.filter(x=>stripDiacriticsForSearch(x.title+' '+x.year).includes(q)):items;
 },[items,filter]);
 if(!ready)return <p role="status" className="py-4 text-xs text-center">جاري تحميل قائمة البيانات…</p>;
 if(error)return <p role="alert" className="py-3 text-xs">تعذّر تحميل الفهرس. نزّل فهارس البيان عند الاتصال بالإنترنت.</p>;
 if(!items.length)return <p className="py-3 text-xs text-center">لا توجد بيانات ذات اقتباس نصي مطابق لهذه الآية في الفهرس الحالي.</p>;
 return <div className="space-y-2">
   <p className="text-xs font-semibold text-[#135D66] dark:text-[#68C7D2]">{toArabicDigits(items.length)} {grouped?'بيان مرتبط':'صفحة مرتبطة'} · {toArabicDigits(items.reduce((n,x)=>n+x.pages.length,0))} صفحة</p>
   {!grouped&&<p className="text-xs">الفهرس القديم متاح؛ حدّث تنزيل الفهارس لعرض عناوين البيانات.</p>}
   {items.length>15&&<label className="flex items-center gap-1.5 border border-[#C8A24E]/60 rounded-lg px-2 bg-white/80 dark:bg-[#172B2E]"><Search size={14}/><input type="search" aria-label="بحث في البيانات المرتبطة" value={filter} onChange={e=>{setFilter(e.target.value);setVisible(30)}} placeholder="بحث بالعنوان أو السنة" className="w-full min-w-0 h-9 bg-transparent text-xs outline-none"/></label>}
   {displayed.slice(0,visible).map((item,i)=><article key={item.year+':'+item.sourceUrl+':'+i} className="rounded-xl border border-[#C8A24E]/50 bg-white/85 dark:bg-[#172B2E] p-2.5 space-y-1.5">
    <button type="button" onClick={()=>onOpenPdfPage('bayan-'+item.year,item.pages[0])} className="block w-full text-right text-xs font-semibold leading-relaxed text-[#135D66] dark:text-[#68C7D2]">{item.title}</button>
    <div className="text-[11px] text-[#675425] dark:text-[#E8D39B]">عام {toArabicDigits(item.year)} · {toArabicDigits(item.pages.length)} صفحة</div>
    <div className="flex flex-wrap gap-1">
     {item.pages.map(p=><button key={p} type="button" onClick={()=>onOpenPdfPage('bayan-'+item.year,p)} className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] rounded-lg border border-[#C8A24E]/65 hover:bg-[#D7ECEE] dark:hover:bg-[#17484F]"><FileText size={11}/>ص {toArabicDigits(p)}</button>)}
    </div>
    {item.sourceUrl&&<a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-[11px] underline"><ExternalLink size={11}/>المصدر الأصلي</a>}
   </article>)}
   {!displayed.length&&<p className="text-xs">لا توجد نتائج مطابقة للبحث.</p>}
   {visible<displayed.length&&<button type="button" onClick={()=>setVisible(n=>n+30)} className="noon-action w-full text-xs">عرض المزيد ({toArabicDigits(displayed.length-Math.min(visible,displayed.length))} متبقية)</button>}
 </div>;
}
