import {useEffect,useRef,useState} from 'react';
import {ArrowRight,MoreVertical,Search,Bookmark,Copy,Printer,Share2,FileText,Mic,Link2,Headphones,Star,NotebookPen,Highlighter,ChevronLeft,ChevronRight,Maximize,Minimize,BookOpen,Download,Music,Square,Video} from 'lucide-react';
import {BayanEntry,bayanReference,copyBayanEvent,getBayanChunks,bayanPdfUrl,bayanSourcePages,writeBayanClipboard} from '../utils/bayanReader';
import {BayanPersonal,BayanResume,writeBayanAudio} from '../utils/bayanPersonal';
import {useBackLayer} from '../utils/backNavigation';
import {SearchHighlight} from './SearchHighlight';
import {BayanOriginalPage} from './BayanOriginalPage';
import {toArabicDigits} from '../utils/arabicText';
import {loadLocalJson,saveLocalJson} from '../utils/offlineStore';
type Prefs={continuous:boolean;size:number;night:boolean;auto:boolean};
const defaultPrefs={continuous:false,size:100,night:false,auto:true};
export function BayanStatementReader({entry,entries,personal,update,onBack,onOpen,onAudio,initial,onSettings}:{entry:BayanEntry;entries:BayanEntry[];personal:BayanPersonal;update:(f:(p:BayanPersonal)=>BayanPersonal)=>void;onBack:()=>void;onOpen:(e:BayanEntry)=>void;onAudio:()=>void;initial?:BayanResume;onSettings:()=>void}){
 const [chunks,setChunks]=useState<string[]>([]),[status,setStatus]=useState(''),[loading,setLoading]=useState(true),[page,setPage]=useState(initial?.page??0),[visual,setVisual]=useState(initial?.visual??false),[prefs,setPrefs]=useState<Prefs>(()=>loadLocalJson('qk_bayan_reader_prefs',defaultPrefs)),[menu,setMenu]=useState(false),[query,setQuery]=useState(''),[selection,setSelection]=useState(''),[full,setFull]=useState(false),[scrolling,setScrolling]=useState(false),[copyFallback,setCopyFallback]=useState(''),[recording,setRecording]=useState(false),[confirmShort,setConfirmShort]=useState<string>("");
 const article=useRef<HTMLDivElement>(null),file=useRef<HTMLInputElement>(null),rec=useRef<MediaRecorder|null>(null),stream=useRef<MediaStream|null>(null),restored=useRef(false),quote=useRef(''),touch=useRef<{x:number;y:number}|null>(null);
 const originalPages=bayanSourcePages(entry),count=visual?originalPages.length:chunks.length,at=Math.min(page,Math.max(count-1,0));
 const changePrefs=(p:Partial<Prefs>)=>setPrefs(v=>{const n={...v,...p};saveLocalJson('qk_bayan_reader_prefs',n);return n});
 const scrollHost=()=>document.querySelector('.bayan-portal') as HTMLElement|null;
 const scrollTo=(top:number)=>{const host=scrollHost();if(host)host.scrollTop=top;else window.scrollTo({top,behavior:'instant'})};
 const bookmark=(notify=true)=>{const resume={id:entry.id,page:at,scroll:scrollHost()?.scrollTop??window.scrollY,quote:quote.current||undefined,visual};update(p=>({...p,resume}));if(notify)setStatus('حُفظ موضع القراءة على هذا الجهاز.');};
 useEffect(()=>{let cancelled=false;setLoading(true);getBayanChunks(entry).then(c=>{if(!cancelled){setChunks(c);setLoading(false)}}).catch(()=>{if(!cancelled){setStatus('تعذر تحميل النص. يمكنك معاينة PDF الأصلي.');setLoading(false);setVisual(true);}});update(p=>({...p,history:[entry.id,...p.history.filter(id=>id!==entry.id)].slice(0,300)}));return()=>{cancelled=true;};},[entry.id]);
 useEffect(()=>{if(!loading&&!restored.current){restored.current=true;requestAnimationFrame(()=>scrollTo(initial?.scroll??0));}},[loading]);
 useEffect(()=>{const handler=()=>{const s=window.getSelection();if(s&&!s.isCollapsed&&article.current?.contains(s.anchorNode)&&article.current?.contains(s.focusNode)){setSelection(s.toString());quote.current=s.toString();}else setSelection('');};document.addEventListener('selectionchange',handler);return()=>document.removeEventListener('selectionchange',handler);},[]);
 useEffect(()=>{if(!scrolling)return;const id=window.setInterval(()=>(scrollHost()??window).scrollBy(0,1),40);return()=>clearInterval(id)},[scrolling]);
 useEffect(()=>()=>{if(rec.current?.state==='recording')rec.current.stop();stream.current?.getTracks().forEach(t=>t.stop());},[]);
 useBackLayer(menu||full||!!confirmShort||!!copyFallback,130,()=>{if(copyFallback)setCopyFallback('');else if(confirmShort)setConfirmShort("");else if(menu)setMenu(false);else setFull(false)});
 const go=(n:number)=>{if(n<0||n>=count)return;setPage(n);setSelection('');setMenu(false);requestAnimationFrame(()=>scrollTo(0));};
 async function copy(text:string,short=false){if(!text)return;const content=bayanReference(text,entry,short);try{await writeBayanClipboard(content);setStatus('تم النسخ مع '+(short?'تاريخ البيان.':'العنوان والتاريخ والرابط.'));}catch{setCopyFallback(content)}}
 async function share(){const text=bayanReference(selection||chunks.join(entry.verified?'':'\n\n'),entry);try{if(navigator.share)await navigator.share({title:entry.title,text});else await copy(selection||chunks.join(entry.verified?'':'\n\n'));}catch(e){if((e as Error).name!=='AbortError')setCopyFallback(text);}}
 async function localAudio(blob:Blob){if(!blob.size)return;try{await writeBayanAudio({id:crypto.randomUUID(),statementId:entry.id,title:entry.title,created:new Date().toISOString(),blob});setStatus('حُفظ الصوت على جهازك فقط، في البيانات بصوتي.');onAudio();}catch{setStatus('تعذر حفظ الصوت؛ تحقق من مساحة الجهاز.');}}
 async function startRecord(){if(recording){rec.current?.stop();setRecording(false);return;}try{if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error('التسجيل غير مدعوم هنا؛ يمكنك إضافة ملف صوتي.');const st=await navigator.mediaDevices.getUserMedia({audio:true});stream.current=st;const r=new MediaRecorder(st);rec.current=r;const data:Blob[]=[];r.ondataavailable=e=>{if(e.data.size)data.push(e.data)};r.onstop=()=>{st.getTracks().forEach(t=>t.stop());void localAudio(new Blob(data,{type:r.mimeType}));setRecording(false)};r.start(1000);setRecording(true);setMenu(false);setStatus('التسجيل يعمل الآن. اضغط إيقاف عند الانتهاء.');}catch(e){setStatus((e as Error).message||'لم يُسمح بالميكروفون.');}}
 function addLink(){const value=window.prompt('أضف رابط فيديو البيان (يحفظ على جهازك فقط)');if(!value)return;try{const u=new URL(value);if(!['https:','http:'].includes(u.protocol))throw Error();update(p=>({...p,links:{...p.links,[entry.id]:[...new Set([...(p.links[entry.id]??[]),u.href])]}}));setStatus('حُفظ الرابط محليًا.');}catch{setStatus('أدخل رابط إنترنت صالحًا.');}}
 function note(){const text=window.prompt('ملاحظتك على النص المختار');if(text?.trim()){update(p=>({...p,notes:{...p.notes,[entry.id]:[...(p.notes[entry.id]??[]),{quote:selection,text}]}}));setStatus('حُفظت الملاحظة.');}}
 function mark(){if(!selection)return;update(p=>({...p,highlights:{...p.highlights,[entry.id]:[...new Set([...(p.highlights[entry.id]??[]),selection])]}}));setStatus('حُفظ التحديد.');}
 function series(){const name=window.prompt('اسم السلسلة (يمكن اختيار اسم سلسلة موجودة)');if(!name?.trim())return;update(p=>{const prior=p.series.find(s=>s.name===name.trim());return {...p,series:prior?p.series.map(s=>s.id===prior.id?{...s,entries:[...new Set([...s.entries,entry.id])]}:s):[...p.series,{id:crypto.randomUUID(),name:name.trim(),entries:[entry.id]}]}});setStatus('أضيف البيان إلى السلسلة دون نسخ النص.');}
 const favorite=personal.favorites.includes(entry.id);
 const selectedText=selection||chunks.join(entry.verified?'':'\n\n');
 function paint(text:string,first:boolean){
  const render=(value:string)=>value.split(/(\{[^}]+\})/g).map((part,j)=><span key={j} className={part.startsWith("{")?"bayan-quoted-verse":undefined}><SearchHighlight text={part} query={query||((personal.highlights[entry.id]??[])[0]??'')}/></span>);
  if(first&&entry.verified){const match=text.match(/^([\s\S]*?[_ـ]{4,})(\s+)([^\n]+)([\s\S]*)$/);if(match){const [line,...rest]=match[1].split('\n');return <><div className="bayan-source-heading"><span className="bayan-source-number">{line}</span>{'\n'+rest.join('\n')}</div>{match[2]}<div className="bayan-source-title">{render(match[3])}</div>{render(match[4])}</>;}}
  return render(text);
 }
 const sheet=visual?<BayanOriginalPage url={bayanPdfUrl(entry)} page={originalPages[at]??1}/>:<div ref={article} onCopy={e=>copyBayanEvent(e,entry)} className="bayan-text" style={{fontSize:prefs.auto?'calc(clamp(19px, 5.3vw, 30px) * '+prefs.size/100+')':(22*prefs.size/100)+'px'}}>{(prefs.continuous?chunks:[chunks[at]??'']).map((text,i)=><div key={prefs.continuous?i:at} className="bayan-leaf-text">{paint(text,prefs.continuous?i===0:at===0)}</div>)}</div>;
 return <section dir="rtl" aria-label="قارئ البيان" className={'bayan-reader '+(full?'bayan-full ':'')+(prefs.night?'bayan-night':'')}>
  <div className="bayan-reader-tools"><button aria-label="رجوع" className="bayan-float back" onClick={()=>{bookmark(false);onBack()}}><ArrowRight/></button><label className="bayan-search-field"><Search size={17}/><input type="search" placeholder={visual?'البحث في النص (فتح للبحث)':'بحث في '+(prefs.continuous?'البيان':'الصفحة')} value={query} onChange={e=>{setQuery(e.target.value);if(visual)setVisual(false)}}/></label><button className="bayan-float menu" aria-label="خيارات القراءة" aria-expanded={menu} onClick={()=>setMenu(v=>!v)}><MoreVertical/></button></div>
  {menu&&<div className="bayan-menu" role="menu">
   <button onClick={()=>{changePrefs({continuous:!prefs.continuous});setVisual(false);setMenu(false)}}><BookOpen size={18}/>{prefs.continuous?'صفحات منفصلة':'صفحة متصلة للبيان'}</button>
   <button onClick={()=>{setVisual(v=>!v);setPage(0);setMenu(false)}}><FileText size={18}/>{visual?'النص القابل للتحديد':'معاينة الصفحة الأصلية'}</button>
   <button onClick={()=>{setFull(!full);setMenu(false)}}>{full?<Minimize size={18}/>:<Maximize size={18}/>} {full?'إنهاء ملء الشاشة':'ملء الشاشة'}</button>
   <button onClick={()=>{bookmark();setMenu(false)}}><Bookmark size={18}/>علامة توقف القراءة</button>
   <button disabled={loading} onClick={()=>void copy(selectedText)}><Copy size={18}/>نسخ البيان موثّقًا</button>
   <button onClick={()=>{setMenu(false);setVisual(false);changePrefs({continuous:true});setTimeout(()=>window.print(),150)}}><Printer size={18}/>طباعة</button>
   <button onClick={()=>void share()}><Share2 size={18}/>مشاركة</button>
   <button onClick={()=>update(p=>({...p,favorites:favorite?p.favorites.filter(x=>x!==entry.id):[...p.favorites,entry.id]}))}><Star size={18}/>{favorite?'إزالة من المفضلة':'إضافة للمفضلة'}</button>
   <button onClick={series}><BookOpen size={18}/>إضافة إلى سلسلة</button>
   <button onClick={()=>{setScrolling(!scrolling);setMenu(false)}}>{scrolling?'إيقاف التمرير':'التمرير التلقائي'}</button>
   <button onClick={()=>changePrefs({night:!prefs.night})}>{prefs.night?'الوضع النهاري':'الوضع الليلي'}</button>
   <button onClick={()=>changePrefs({auto:!prefs.auto})}>{prefs.auto?'التحجيم اليدوي':'ملاءمة الشاشة تلقائيًا'}</button>
   <label>حجم الخط {prefs.size}٪ <input type="range" min="70" max="170" step="5" value={prefs.size} onChange={e=>changePrefs({size:+e.target.value})}/></label>
   <button onClick={()=>{setMenu(false);onSettings()}}>إعدادات البيان</button>
   <button onClick={()=>void startRecord()}><Mic size={18}/>تسجيل صوتي</button>
   <button onClick={()=>file.current?.click()}><Music size={18}/>إضافة ملف صوتي</button>
   <a href={bayanPdfUrl(entry)+'#page='+(originalPages[0]??1)} target="_blank" rel="noreferrer"><FileText size={18}/>فتح PDF</a>
   <a href={bayanPdfUrl(entry)} download><Download size={18}/>تنزيل مجلد PDF</a>
  </div>}
  {recording&&<button className="bayan-btn bayan-recording" onClick={()=>void startRecord()}><Square size={18}/> إيقاف التسجيل • جاري التسجيل</button>}
  {scrolling&&<button className="bayan-btn" onClick={()=>setScrolling(false)}>إيقاف التمرير التلقائي</button>}
  {!entry.verified&&!visual&&<div className="bayan-caution">النص مستخرج من PDF ويحتاج مراجعة حرفية. <button onClick={()=>{setVisual(true);setPage(0)}}>قراءة الأصل</button></div>}
  <div key={visual?'pdf-'+at:prefs.continuous?'continuous':'text-'+at} className={'bayan-paper '+(!visual||!entry.verified?'bayan-ornament':'')} onCopy={e=>{if(!e.defaultPrevented)copyBayanEvent(e,entry)}} onTouchStart={e=>{touch.current={x:e.touches[0].clientX,y:e.touches[0].clientY}}} onTouchEnd={e=>{const t=touch.current;if(!t||selection||(!visual&&prefs.continuous))return;const dx=e.changedTouches[0].clientX-t.x,dy=e.changedTouches[0].clientY-t.y;if(Math.abs(dx)>75&&Math.abs(dx)>Math.abs(dy)*1.6)go(at+(dx>0?1:-1));}}>
   {!visual&&<>{(!entry.verified||(!prefs.continuous&&at!==0))&&<div className="bayan-metadata" onCopy={e=>copyBayanEvent(e,entry)}><h2>{entry.title}</h2><p>{entry.date}</p></div>}{loading?<p role="status">جاري تحميل البيان…</p>:sheet}</>}
   {visual&&<>{sheet}<div className="bayan-paper-footer"><a href={entry.sourceUrl} target="_blank" rel="noreferrer">المصدر الأصلي · {entry.date}</a></div></>}
   {!visual&&<div className="bayan-paper-footer"><a href={entry.sourceUrl} target="_blank" rel="noreferrer">المصدر الأصلي</a><span className="bayan-print-reference">{entry.sourceUrl}</span></div>}
  </div>
  {selection&&<div className="bayan-selection" onPointerDown={e=>e.preventDefault()} aria-label="خيارات النص المحدد">
    <button onClick={()=>void copy(selection)}><Copy size={17}/>نسخ</button><button onClick={()=>{const links=personal.links[entry.id]??[];if(links.length)window.open(links[0],'_blank','noopener');else setStatus('لم يُضف رابط فيديو موثّق لهذا البيان بعد.')}}><Video size={17}/>رابط فيديو البيان</button>
    <button onClick={addLink}><Link2 size={17}/>إضافة رابط</button><button onClick={()=>setConfirmShort(selection)}>نسخ بالتاريخ فقط</button><button onClick={mark}><Highlighter size={17}/>تمييز</button><button onClick={note}><NotebookPen size={17}/>ملاحظة</button><button onClick={()=>void share()}><Share2 size={17}/>مشاركة</button>
  </div>}
  {status&&<div role="status" className="bayan-status" onClick={()=>setStatus('')}>{status}</div>}
  {(visual||!prefs.continuous)&&count>0&&<div className="bayan-pagination"><button className="bayan-btn" disabled={at===0} onClick={()=>go(at-1)}><ChevronRight size={18}/>السابق</button><span>{toArabicDigits(at+1)} / {toArabicDigits(count)}</span><button className="bayan-btn" disabled={at===count-1} onClick={()=>go(at+1)}>التالي<ChevronLeft size={18}/></button></div>}
  <div className="bayan-index-bottom"><label>فهرس بيانات العام<select value={entry.id} onChange={e=>{const v=entries.find(x=>x.id===e.target.value);if(v)onOpen(v)}}>{entries.filter(e=>e.year===entry.year).map((e,i)=><option key={e.id} value={e.id}>{toArabicDigits(i+1)}. {e.title}</option>)}</select></label><button className="bayan-btn" onClick={onBack}>الفهرس الكامل</button></div>
  {(personal.links[entry.id]?.length>0||personal.notes[entry.id]?.length>0)&&<section className="bayan-personal-extras">{personal.links[entry.id]?.map(l=><a key={l} href={l} target="_blank" rel="noreferrer">{l}</a>)}{personal.notes[entry.id]?.map((n,i)=><p key={i}>{n.text}<small>{n.quote}</small></p>)}</section>}
  <input ref={file} type="file" accept="audio/*" hidden onChange={e=>{const f=e.target.files?.[0];if(f)void localAudio(f);e.target.value='';}}/>
  {confirmShort&&<div className="bayan-modal"><div><h3>هل أنت متأكد؟</h3><p>سيُنسخ النص مع تاريخ البيان، دون العنوان أو الرابط.</p><button className="bayan-btn" onClick={()=>{setConfirmShort("");void copy(confirmShort,true)}}>استمرار</button><button className="bayan-btn" onClick={()=>setConfirmShort("")}>إلغاء</button></div></div>}
  {copyFallback&&<div className="bayan-modal"><div><h3>النص الموثق جاهز للنسخ</h3><textarea readOnly value={copyFallback} onFocus={e=>e.target.select()} rows={8}/><button className="bayan-btn" onClick={()=>setCopyFallback('')}>إغلاق</button></div></div>}
 </section>
}
