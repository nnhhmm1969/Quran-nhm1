import {ReadingSizeControl} from './ReadingSizeControl';
import {PRINT_MIN_PT,PRINT_MAX_PT} from '../utils/fontSizing';
import {useMemo,useState,useRef,useLayoutEffect,useDeferredValue} from 'react';
import {Download,FileText,Printer,ExternalLink} from 'lucide-react';
import {getBayanChunks,type BayanEntry} from '../utils/bayanReader';
import {getCorpusManifest} from '../utils/bayanCorpus';
import {createBayanPrintHtml,defaultPrintPreferences,splitPrintParts,splitPdfPageRanges,type PrintPreferences,type PrintStatement} from '../utils/bayanPrint';
import {downloadBlob} from '../utils/bayanPersonal';
import {fromArabicDigits,toArabicDigits as ar} from '../utils/arabicText';

function PrintPreview({html}:{html:string}){
 const frame=useRef<HTMLDivElement>(null),[width,setWidth]=useState(320);
 const delayed=useDeferredValue(html);
 useLayoutEffect(()=>{const el=frame.current;if(!el)return;const measure=()=>setWidth(Math.min(794,el.clientWidth));measure();const ro=new ResizeObserver(measure);ro.observe(el);return()=>ro.disconnect()},[]);
 const scale=width/794;
 return <div className="space-y-2"><h3 className="font-bold">معاينة تنسيق النص</h3><div ref={frame} className="qk-print-preview" style={{height:1123*scale}}><iframe title="معاينة تنسيق A4" sandbox="" srcDoc={delayed} style={{width:794,height:1123,transform:'scale('+scale+')',transformOrigin:'top center'}}/></div><p className="text-sm">تتحرك النصوص داخل معاينة بحجم A4 ثابت. التقسيم النهائي للصفحات يظهر في نافذة الطباعة. هذه معاينة تنسيق، وليست ترتيب الأوجه الأمامية والخلفية.</p></div>
}
export function BayanPrintWorkspace({entries,years}:{entries:BayanEntry[];years:number[]}){
 const [year,setYear]=useState(years[0]??2005),[mode,setMode]=useState<'compact'|'original'>('compact'),[count,setCount]=useState('٢٥'),[part,setPart]=useState(1),[prefs,setPrefs]=useState<PrintPreferences>(defaultPrintPreferences),[prepared,setPrepared]=useState<{statements:PrintStatement[];name:string;key:string;heading:string}|null>(null),[status,setStatus]=useState(''),[busy,setBusy]=useState(false),[pdfPages,setPdfPages]=useState<Record<number,number>>({});
 const serial=useRef(0);
 const amount=Math.floor(Number(fromArabicDigits(count))),valid=Number.isFinite(amount)&&amount>=1&&amount<=5000;
 const selected=useMemo(()=>entries.filter(e=>e.year===year),[entries,year]);
 const parts=useMemo(()=>valid?splitPrintParts(selected,amount):[],[selected,amount,valid]);
 const ranges=useMemo(()=>valid?splitPdfPageRanges(pdfPages[year]??0,amount):[],[pdfPages,year,amount,valid]);
 const selectedPart=parts[part-1];
 const printKey=JSON.stringify({year,part,amount});
 const ready=prepared?.key===printKey;
 const printHtml=useMemo(()=>ready&&prepared?createBayanPrintHtml(prepared.statements,prepared.heading,prefs):'', [ready,prepared,prefs]);
 const field='bayan-input w-full min-h-11';
 const update=(patch:Partial<PrintPreferences>)=>{setPrefs(p=>({...p,...patch}));};
 function changeMode(next:'compact'|'original'){setMode(next);setPart(1);setStatus('');if(next==='original'&&!Object.keys(pdfPages).length){getCorpusManifest().then(d=>setPdfPages(Object.fromEntries(d.map(x=>[x.year,x.totalPages])))).catch(()=>setStatus('تعذر تحميل عدد صفحات الملفات الأصلية.'))}}
 async function prepare(){
  if(!selectedPart||busy)return;
  const id=++serial.current;setBusy(true);setPrepared(null);setStatus('جاري تجهيز الجزء…');
  try{
   const statements=[];for(const [i,e] of selectedPart.items.entries()){if(id!==serial.current)return;const chunks=await getBayanChunks(e);statements.push({entry:e,text:chunks.join(e.verified?'':'\n\n')});setStatus('تجهيز '+ar(i+1)+' / '+ar(selectedPart.items.length));}
   const name='bayan-'+year+'-part-'+part;
   const heading='بيانات عام '+ar(year)+' — الجزء '+ar(part);
   createBayanPrintHtml(statements,heading,prefs);
   if(id===serial.current){setPrepared({statements,heading,name,key:printKey});setStatus('الجزء جاهز للطباعة أو الحفظ.');}
  }catch{setStatus('تعذر جلب جميع نصوص الجزء ومراجعها. نزّل السنة أولًا ثم أعد المحاولة.');}finally{if(id===serial.current)setBusy(false);}
 }
 function openPrint(){
  if(!ready||!prepared)return;
  // Open synchronously from the user's tap so mobile browsers do not block it.
  const w=window.open('','_blank');
  if(!w){setStatus('لم يسمح المتصفح بفتح المعاينة؛ يمكنك تنزيل ملف الطباعة وفتحه.');return;}
  w.opener=null;w.document.open();w.document.write(printHtml);w.document.close();w.focus();
  // The document remains visible even on browsers that cannot open the print dialogue automatically.
  try{w.print();}catch{setStatus('استخدم قائمة الطباعة في نافذة المعاينة.');}
 }
 const original='/bayan-data/bayanat_for_'+year+'.pdf';
 return <div className="bayan-print-workspace space-y-3" dir="rtl">
  <div className="bayan-row-actions"><button className="bayan-btn" aria-pressed={mode==='compact'} onClick={()=>changeMode('compact')} disabled={busy}><Printer size={18}/>طباعة اقتصادية</button><button className="bayan-btn" aria-pressed={mode==='original'} onClick={()=>changeMode('original')} disabled={busy}><FileText size={18}/>PDF الأصلي</button></div>
  <div className="bayan-local-card space-y-3">
    <label className="block">السنة<select className={field} disabled={busy} value={year} onChange={e=>{setYear(+e.target.value);setPart(1);setPrepared(null);setStatus('')}}>{years.map(y=><option key={y} value={y}>{ar(y)}</option>)}</select></label>
    <label className="block">{mode==='compact'?'عدد البيانات الكاملة في كل جزء':'عدد صفحات PDF الأصلية في كل جزء'}<input className={field} inputMode="numeric" value={count} disabled={busy} onChange={e=>{setCount(e.target.value);setPart(1);setPrepared(null);}}/></label>
    {!valid&&<p role="alert">أدخل عددًا صحيحًا من ١ إلى ٥٠٠٠.</p>}
    {mode==='compact'?<>
     {valid&&<label className="block">الجزء ({ar(parts.length)} أجزاء)<select className={field} value={part} disabled={busy||!parts.length} onChange={e=>{setPart(+e.target.value);setPrepared(null);setStatus('')}}>{parts.map(p=><option key={p.number} value={p.number}>الجزء {ar(p.number)} — البيانات {ar(p.start)} إلى {ar(p.end)}</option>)}</select></label>}
     <div className="grid grid-cols-2 gap-2">
      <div className="col-span-2"><ReadingSizeControl size={prefs.fontSize} label="حجم خط الطباعة (نقطة)" min={PRINT_MIN_PT} max={PRINT_MAX_PT} step={.25} slider disabled={busy} unit="نقطة" onChange={fontSize=>update({fontSize})}/><button type="button" className="bayan-btn mt-2" disabled={busy} onClick={()=>update({fontSize:defaultPrintPreferences.fontSize})}>استعادة حجم الطباعة الافتراضي</button></div>
      <label className="block">الأعمدة<select className={field} value={prefs.columns} disabled={busy} onChange={e=>update({columns:+e.target.value as 1|2})}><option value={2}>عمودان</option><option value={1}>عمود واحد</option></select></label>
      <label className="block">هوامش الورقة<select className={field} value={prefs.margin} disabled={busy} onChange={e=>update({margin:+e.target.value})}>{[5,8,10,15,20].map(n=><option key={n} value={n}>{ar(n)} ملم</option>)}</select></label>
      <label className="block">تباعد الأسطر<select className={field} value={prefs.lineHeight} disabled={busy} onChange={e=>update({lineHeight:+e.target.value})}>{[1.05,1.15,1.3,1.5,1.8,2].map(n=><option key={n} value={n}>{ar(n.toString())}</option>)}</select></label>
     </div>
     <p className="text-sm">ورق A4 · أبيض وأسود · ملء الصفحات دون بدء صفحة جديدة لكل بيان. يظل عنوان كل بيان وتاريخه ورابط مصدره موجودًا. <strong>تُنقل النصوص كاملة وفق الجزء المحدد.</strong></p>
     {prefs.fontSize<9&&<p className="text-xs">قد لا تُقرأ الأحجام الصغيرة على الورق. تأكد من معاينة الطباعة قبل استهلاك الورق.</p>}
     <button className="bayan-btn w-full" type="button" disabled={busy||!selectedPart||!valid} onClick={()=>void prepare()}><FileText size={17}/>{busy?'جاري التجهيز…':'تجهيز الجزء'}</button>
     {ready&&<PrintPreview html={printHtml}/>}
     {ready&&<div className="bayan-row-actions"><button className="bayan-btn" onClick={openPrint}><Printer size={17}/>طباعة / حفظ PDF</button><button className="bayan-btn" onClick={()=>downloadBlob(new Blob([printHtml],{type:'text/html;charset=utf-8'}),prepared!.name+'.html')}><Download size={17}/>تنزيل ملف الطباعة</button></div>}
    </>:<>
     {valid&&ranges.length>0&&<label className="block">نطاق الصفحات<select className={field} value={part} onChange={e=>setPart(+e.target.value)}>{ranges.map(p=><option key={p.number} value={p.number}>الجزء {ar(p.number)} — {ar(p.start)} إلى {ar(p.end)}</option>)}</select></label>}
     {ranges[part-1]&&<p>في نافذة PDF اختر الطباعة أو الحفظ إلى PDF، ثم حدد الصفحات {ar(ranges[part-1].start)}–{ar(ranges[part-1].end)}. تظل صفحات الأصل وتنسيقها كما هي.</p>}
     <a className="bayan-btn" href={original+(ranges[part-1]?'#page='+ranges[part-1].start:'')} target="_blank" rel="noreferrer"><ExternalLink size={17}/>فتح PDF الأصلي</a>
     <a className="bayan-btn" href={original} download><Download size={17}/>تنزيل الملف الكامل</a>
    </>}
    {status&&<p role="status" className="bayan-status">{status}</p>}
  </div>
  <details><summary>جميع الملفات الأصلية حسب السنة</summary><div className="bayan-grid mt-2">{years.map(y=><a className="bayan-card" key={y} href={'/bayan-data/bayanat_for_'+y+'.pdf'} target="_blank" rel="noreferrer"><FileText size={22}/><span><strong>{ar(y)}</strong><small>PDF الأصلي</small></span></a>)}</div></details>
 </div>;
}
