import {useEffect, useRef, useState} from 'react';
import {BookOpen, ChevronLeft, ChevronRight, Download, ExternalLink, LibraryBig} from 'lucide-react';
import type {PDFDocumentProxy, RenderTask} from 'pdfjs-dist';
import {useBackLayer} from '../utils/backNavigation';
import {toArabicDigits} from '../utils/arabicText';
import volumes from '../data/bayanEncyclopedia.json';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

export const BAYAN_ENCYCLOPEDIA_TITLE = 'موسوعة بيانات الإمام المهدي المنتظر';
type Volume = typeof volumes[number];
const pdfUrl = (v:Volume) => '/bayan-data/'+v.file;

export function BayanEncyclopedia(){
 const [volume,setVolume]=useState<Volume|null>(null);
 const [page,setPage]=useState(1),[jump,setJump]=useState('1');
 const [document,setDocument]=useState<PDFDocumentProxy|null>(null);
 const [loading,setLoading]=useState(false),[error,setError]=useState('');
 const [source,setSource]=useState(''),[width,setWidth]=useState(0);
 const host=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null);
 useBackLayer(!!volume,46,()=>setVolume(null));
 const go=(n:number)=>{if(!volume||!Number.isFinite(n))return;const next=Math.max(1,Math.min(volume.pages,Math.trunc(n)));setPage(next);setJump(String(next));};
 useEffect(()=>{
  if(!volume)return;
  let stale=false,task:ReturnType<typeof import('pdfjs-dist')['getDocument']>|undefined;
  setDocument(null);setLoading(true);setError('');setSource('');
  (async()=>{
   const pdf=await import('pdfjs-dist/legacy/build/pdf.mjs');
   if(stale)return;
   pdf.GlobalWorkerOptions.workerSrc=workerUrl;
   // The app's existing service worker caches files under /bayan-data/.
   const response=await fetch(pdfUrl(volume));
   if(!response.ok||response.headers.get('content-type')?.includes('text/html'))throw Error('تعذر تحميل المجلد');
   const bytes=new Uint8Array(await response.arrayBuffer());
   if(stale)return;
   task=pdf.getDocument({data:bytes,disableFontFace:true});
   const result=await task.promise;
   if(stale){void task.destroy().catch(()=>{});return;}
   setDocument(result);setLoading(false);
  })().catch(()=>{if(!stale){setError('تعذّر فتح المجلد داخل التطبيق. يمكنك فتح ملف PDF أو تنزيله.');setLoading(false);}});
  return()=>{stale=true;void task?.destroy().catch(()=>{});};
 },[volume]);
 useEffect(()=>{
  if(!volume||!host.current)return;
  const element=host.current;
  const update=()=>setWidth(Math.floor(element.clientWidth));
  update();const observer=new ResizeObserver(update);observer.observe(element);
  return()=>observer.disconnect();
 },[volume]);
 useEffect(()=>{
  if(!document||!volume||!canvas.current||!width)return;
  let stale=false,render:RenderTask|undefined;
  setSource('');setLoading(true);setError('');
  const target=canvas.current;
  (async()=>{
   const pdfPage=await document.getPage(page);
   if(stale)return;
   const original=pdfPage.getViewport({scale:1});
   const scale=(width/original.width)*Math.min(window.devicePixelRatio||1,2);
   const viewport=pdfPage.getViewport({scale});
   target.width=Math.ceil(viewport.width);target.height=Math.ceil(viewport.height);
   target.style.aspectRatio=String(original.width/original.height);
   render=pdfPage.render({canvas:target,viewport});
   await render.promise;
   if(stale)return;
   setLoading(false);
   const annotations=await pdfPage.getAnnotations();
   if(stale)return;
   const link=annotations.find(a=>typeof a.url==='string'&&a.url.startsWith('https://nasser-alyamani.org/'));
   setSource(link?.url??'');
  })().catch(()=>{if(!stale){setError('لم يتم عرض الصفحة؛ جرّب فتح ملف PDF مباشرة.');setLoading(false);}});
  return()=>{stale=true;render?.cancel();};
 },[document,page,width,volume]);
 return <section className="space-y-3" dir="rtl" aria-label={BAYAN_ENCYCLOPEDIA_TITLE}>
  <h2 className="font-display-ar text-xl font-bold flex items-center gap-2"><LibraryBig className="w-6 h-6 shrink-0 text-[#135D66] dark:text-[#68C7D2]"/>{BAYAN_ENCYCLOPEDIA_TITLE}</h2>
  {!volume?<div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
   {volumes.map(v=><article key={v.year} className="rounded-2xl border-2 border-[#C8A24E]/70 p-3 parchment-surface space-y-3">
    <button type="button" className="noon-action w-full flex gap-3 items-center text-right" onClick={()=>{setPage(1);setJump('1');setVolume(v);}}>
     <BookOpen className="w-8 h-8 shrink-0 text-[#135D66] dark:text-[#68C7D2]"/>
     <span className="flex-1"><strong className="block text-lg">بيانات عام {toArabicDigits(v.year)}</strong><span className="text-sm opacity-80">{toArabicDigits(v.statements.length)} بيانات · {toArabicDigits(v.pages)} صفحة</span></span>
     <ChevronLeft className="w-5 h-5 shrink-0"/>
    </button>
    <a href={pdfUrl(v)} download={'بيانات_'+v.year+'.pdf'} className="noon-action flex items-center justify-center gap-2 w-full"><Download className="w-4 h-4"/> تنزيل المجلد PDF</a>
   </article>)}
  </div>:<>
   <div className="flex gap-2 flex-wrap">
    <button className="noon-action" onClick={()=>setVolume(null)}>رجوع إلى الموسوعة</button>
    <a className="noon-action inline-flex items-center gap-2" href={pdfUrl(volume)+'#page='+page} target="_blank" rel="noreferrer"><ExternalLink className="w-4 h-4"/> فتح PDF</a>
    <a className="noon-action inline-flex items-center gap-2" href={pdfUrl(volume)} download={'بيانات_'+volume.year+'.pdf'}><Download className="w-4 h-4"/> تنزيل</a>
   </div>
   <h3 className="font-bold text-lg">بيانات عام {toArabicDigits(volume.year)}</h3>
   <label className="flex flex-col gap-1">فهرس البيانات
    <select className="noon-action w-full" value={volume.statements.filter(s=>s.page<=page).at(-1)?.page??1} onChange={e=>go(Number(e.target.value))}>
     <option value={1}>الفهرس</option>{volume.statements.map(s=><option key={s.page} value={s.page}>{s.title}</option>)}
    </select>
   </label>
   <div className="flex items-center justify-between gap-2">
    <button aria-label="الصفحة السابقة" className="noon-action flex items-center gap-1 disabled:opacity-40" onClick={()=>go(page-1)} disabled={page<=1}><ChevronRight className="w-4 h-4"/> السابق</button>
    <form className="flex items-center gap-1" onSubmit={e=>{e.preventDefault();go(Number(jump.replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)))));}}>
     <input aria-label="رقم الصفحة" inputMode="numeric" className="noon-action w-16 text-center min-w-0" value={jump} onChange={e=>setJump(e.target.value)}/><span className="text-sm whitespace-nowrap">/ {toArabicDigits(volume.pages)}</span>
    </form>
    <button aria-label="الصفحة التالية" className="noon-action flex items-center gap-1 disabled:opacity-40" onClick={()=>go(page+1)} disabled={page>=volume.pages}>التالي <ChevronLeft className="w-4 h-4"/></button>
   </div>
   {loading&&<p role="status" className="text-center">جاري عرض الصفحة…</p>}
   {error&&<p role="alert" className="p-3 rounded-lg border border-[#C8A24E]">{error}</p>}
   <div ref={host} className="w-full rounded-lg overflow-hidden border border-[#C8A24E]/60 bg-[#FAF3E1]">
    <canvas ref={canvas} aria-label={'صفحة '+toArabicDigits(page)} className="block w-full h-auto" style={{visibility:loading||error?'hidden':'visible'}}/>
   </div>
   {source&&<a className="noon-action flex items-center gap-2 justify-center" href={source} target="_blank" rel="noreferrer"><ExternalLink className="w-4 h-4"/> البيان في مصدره الأصلي</a>}
   <div className="flex justify-between gap-2">
    <button className="noon-action flex-1 disabled:opacity-40" onClick={()=>go(page-1)} disabled={page<=1}>السابق</button>
    <button className="noon-action flex-1 disabled:opacity-40" onClick={()=>go(page+1)} disabled={page>=volume.pages}>التالي</button>
   </div>
  </>}
 </section>;
}
