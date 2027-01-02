import {ReadingSizeControl} from './ReadingSizeControl';
import {chronology} from '../utils/bayanChronology';
import {saveResearchClip} from '../utils/researchNotebook';
import {rankSmart} from '../utils/smartTextSearch';
import {SelectionHandle} from './SelectionHandle';
import {SelectionMagnifier} from './SelectionMagnifier';
import {useBayanSelection} from '../utils/useBayanSelection';
import {createSmartTextMatcher} from '../utils/smartTextSearch';
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {ArrowRight,MoreVertical,Search,Bookmark,Copy,Printer,Share2,FileText,Mic,Link2,Headphones,Star,NotebookPen,Highlighter,ChevronLeft,ChevronRight,Maximize,Minimize,BookOpen,Download,Music,Square,Video,X,ExternalLink} from 'lucide-react';
import {BayanEntry,bayanReference,copyBayanEvent,getBayanSource,getBayanImageMap,bayanPdfUrl,bayanSourcePages,writeBayanClipboard} from '../utils/bayanReader';
import {BayanPersonal,BayanResume,writeBayanAudio} from '../utils/bayanPersonal';
import {useBackLayer} from '../utils/backNavigation';
import {renderBayanMarkup} from '../utils/bayanMarkup';
import {measureBayanColumns,bayanPagePosition,bayanFittedPaperHeight,BAYAN_MIN_SIZE,BAYAN_MAX_SIZE,clampBayanSize,type BayanPageGeometry} from '../utils/bayanPagination';
import {captureBayanOffset,bayanOffsetPage} from '../utils/bayanReadingAnchor';
import {locateBayanMatch,bayanTextRange} from '../utils/bayanMatchLocation';
import type {BayanScopeQuery} from '../utils/bayanScopeSearch';
import {BayanOriginalPage} from './BayanOriginalPage';
import {toArabicDigits} from '../utils/arabicText';
import {loadLocalJson,saveLocalJson} from '../utils/offlineStore';
type Prefs={continuous:boolean;size:number;night:boolean;auto:boolean;paper:string};
const defaultPrefs:Prefs={continuous:false,size:82,night:false,auto:true,paper:"#f9f1dd"};
function readPrefs():Prefs{const p={...defaultPrefs,...loadLocalJson<Partial<Prefs>>("qk_bayan_reader_prefs",{})};if(!loadLocalJson("qk_bayan_reflow_v2",false)){if(p.size===100)p.size=82;saveLocalJson("qk_bayan_reflow_v2",true);saveLocalJson("qk_bayan_reader_prefs",p);}p.size=clampBayanSize(p.size);return p;}
export function BayanStatementReader({entry,entries,personal,update,onBack,onOpen,onAudio,initial,onSettings,initialMatch,preferReference=false}:{entry:BayanEntry;entries:BayanEntry[];personal:BayanPersonal;update:(f:(p:BayanPersonal)=>BayanPersonal)=>void;onBack:()=>void;onOpen:(e:BayanEntry)=>void;onAudio:()=>void;initial?:BayanResume;onSettings:()=>void;initialMatch?:BayanScopeQuery;preferReference?:boolean}){
 const [chunks,setChunks]=useState<string[]>([]),[markup,setMarkup]=useState(''),[pageCount,setPageCount]=useState(1),[status,setStatus]=useState(''),[loading,setLoading]=useState(true),[page,setPage]=useState(initial?.page??0),[visual,setVisual]=useState(false),[prefs,setPrefs]=useState<Prefs>(readPrefs),[menu,setMenu]=useState(false),[query,setQuery]=useState(initialMatch?.text??''),[selection,setSelection]=useState(''),[selectionMenu,setSelectionMenu]=useState(false),[full,setFull]=useState(false),[scrolling,setScrolling]=useState(false),[copyFallback,setCopyFallback]=useState(''),[recording,setRecording]=useState(false),[confirmShort,setConfirmShort]=useState<string>("");
 useEffect(()=>{setSelectionMenu(false)},[selection]);
 const reader=useRef<HTMLElement>(null),article=useRef<HTMLDivElement>(null),geometry=useRef<BayanPageGeometry|null>(null),requestedPage=useRef(initial?.page??0),file=useRef<HTMLInputElement>(null),rec=useRef<MediaRecorder|null>(null),stream=useRef<MediaStream|null>(null),restored=useRef(false),quote=useRef(''),touch=useRef<{x:number;y:number}|null>(null),anchor=useRef<number|undefined>(initial?.textOffset),pinch=useRef<{distance:number;size:number;next:number}|null>(null),turnAnimation=useRef<Animation|null>(null);
 const lastJump=useRef('');
 const jumpAgain=useRef<(()=>void)|null>(null);
 const [hasMatch,setHasMatch]=useState(false),[showRelated,setShowRelated]=useState(false);
 const related=useMemo(()=>showRelated?rankSmart(entries.filter(e=>e.id!==entry.id),entry.title,e=>e.title).slice(0,6):[],[showRelated,entry.id,entry.title,entries]);
 const originalPages=useMemo(()=>bayanSourcePages(entry),[entry]),count=visual?originalPages.length:pageCount,at=Math.min(page,Math.max(count-1,0));
 const paged=!visual&&!prefs.continuous;
 const yearOptions=useMemo(()=>entries.filter(e=>e.year===entry.year).sort((a,b)=>chronology(a,b)).map((e,i)=><option key={e.id} value={e.id}>{toArabicDigits(i+1)}. {e.title}</option>),[entries,entry.year]);
 const applyPage=(n:number)=>{requestedPage.current=n;const g=geometry.current,el=article.current;if(el&&g){const {left}=bayanPagePosition(g,n);el.scrollLeft=left;}};
 const changePage=(n:number)=>{applyPage(n);setPage(n);};
 const changePrefs=(p:Partial<Prefs>)=>{if((p.size!==undefined||p.auto!==undefined||p.continuous!==undefined)&&article.current&&anchor.current===undefined)anchor.current=captureBayanOffset(article.current);setPrefs(v=>{const n={...v,...p};n.size=clampBayanSize(n.size);saveLocalJson('qk_bayan_reader_prefs',n);return n});};
 const scrollHost=()=>!visual&&prefs.continuous?article.current:document.querySelector('.bayan-portal') as HTMLElement|null;
 const scrollTo=(top:number)=>{const host=scrollHost();if(host)host.scrollTop=top;else window.scrollTo({top,behavior:'instant'})};
 const bookmark=(notify=true)=>{const resume={id:entry.id,page:at,scroll:scrollHost()?.scrollTop??window.scrollY,quote:quote.current||undefined,textOffset:article.current?captureBayanOffset(article.current):undefined,visual};update(p=>({...p,resume}));if(notify)setStatus('حُفظ موضع القراءة على هذا الجهاز.');};
 useEffect(()=>{let cancelled=false;setLoading(true);Promise.all([getBayanSource(entry),getBayanImageMap()]).then(([source,images])=>{if(!cancelled){setMarkup(renderBayanMarkup(source.html,images,entry.title));setChunks([source.t]);setLoading(false)}}).catch(()=>{if(!cancelled){setStatus('تعذر تحميل النص من المصدر. يمكنك معاينة PDF الأصلي.');setLoading(false);setVisual(true);}});update(p=>({...p,history:[entry.id,...p.history.filter(id=>id!==entry.id)].slice(0,300)}));return()=>{cancelled=true;};},[entry.id]);
 useEffect(()=>{if(!loading&&!restored.current){restored.current=true;requestAnimationFrame(()=>scrollTo(initial?.scroll??0));}},[loading]);
 const selectionEngine=useBayanSelection(article,{identity:entry.id,layout:markup+'|'+prefs.size+'|'+paged+'|'+full,enabled:!visual&&!loading,paged,page:at,onText:s=>{setSelection(s);if(s)quote.current=s;},onOpen:()=>setSelectionMenu(true)});
 useEffect(()=>{if(!scrolling)return;const id=window.setInterval(()=>(scrollHost()??window).scrollBy(0,1),40);return()=>clearInterval(id)},[scrolling]);
 useEffect(()=>()=>{if(rec.current?.state==='recording')rec.current.stop();stream.current?.getTracks().forEach(t=>t.stop());},[]);
 useBackLayer(menu||full||!!confirmShort||!!copyFallback||!!selection,130,()=>{if(copyFallback)setCopyFallback('');else if(confirmShort)setConfirmShort("");else if(selectionMenu)setSelectionMenu(false);else if(menu)setMenu(false);else if(selection)selectionEngine.clear();else setFull(false)});
 const go=(n:number)=>{if(n<0||n>=count||loading)return;const dir=n>at?1:-1;changePage(n);setSelectionMenu(false);setMenu(false);if(visual||paged)requestAnimationFrame(()=>scrollTo(0));if(paged&&!selection&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const sheet=reader.current?.querySelector('.bayan-paper');turnAnimation.current?.cancel();turnAnimation.current=sheet?.animate([{transform:'perspective(1300px) rotateY('+(-dir*2.2)+'deg)',opacity:.9},{transform:'none',opacity:1}],{duration:145,easing:'ease-out'})??null;}};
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
 // Fit the paper into the *actual* visible viewport. This does not depend on page index.
 useLayoutEffect(()=>{
  const root=reader.current;if(!root||visual||!prefs.auto)return;
  const paper=root.querySelector<HTMLElement>('.bayan-paper'),tools=root.querySelector<HTMLElement>('.bayan-reader-tools'),pager=root.querySelector<HTMLElement>('.bayan-pagination'),head=root.querySelector<HTMLElement>('.bayan-running-head');
  const bottom=full||root.closest('.bayan-portal')?null:document.querySelector<HTMLElement>('.noon-bottom');
  let raf=0,last=0;
  const measure=()=>{const vv=window.visualViewport;const viewportBottom=(vv?.height??window.innerHeight)+(vv?.offsetTop??0);
   const bottomTop=bottom?.getBoundingClientRect().top??viewportBottom;
   // Account for actual screen furniture, including safe-area and top inset.
   const paperTop=paper?.getBoundingClientRect().top??root.getBoundingClientRect().top;
   const top=Math.max(root.getBoundingClientRect().top,paperTop);
   const h=bayanFittedPaperHeight(viewportBottom,Math.max(0,top),pager?.offsetHeight??0,Math.max(0,viewportBottom-bottomTop));
   if(h!==last){last=h;root.style.setProperty('--bayan-paper-height',h+'px');}};
  const schedule=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;measure()});};
  measure();const observer=new ResizeObserver(schedule);if(tools)observer.observe(tools);if(pager)observer.observe(pager);if(head)observer.observe(head);if(bottom)observer.observe(bottom);observer.observe(root);
  window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);
  return()=>{observer.disconnect();window.removeEventListener('resize',schedule);window.visualViewport?.removeEventListener('resize',schedule);cancelAnimationFrame(raf);};
 },[paged,visual,prefs.auto,full,loading]);
 // Cache layout geometry. A turn only sets scrollLeft on the existing, unchanged DOM.
 useLayoutEffect(()=>{
  const el=article.current;if(!el||!paged||loading)return;
  let raf=0,settle=0,lastHeight=0,lastWidth=0,active=true;
  let pendingAnchor=anchor.current;anchor.current=undefined;
  const measure=()=>{if(!active)return;
   const h=el.clientHeight,width=el.clientWidth;if(!h||!width)return;
   if(h!==lastHeight){lastHeight=h;el.style.setProperty('--bayan-column-height',Math.max(64,h-6)+'px');}
   if(width!==lastWidth){lastWidth=width;el.style.setProperty('--bayan-column-width',width+'px');}
   // Force fresh fragmentation at the first column; use local CSS pixel
   // geometry, independent of the saved scroll offset or page animation.
   el.scrollLeft=0;
   const range=document.createRange();range.selectNodeContents(el);
   const bounds=el.getBoundingClientRect();
   const extent=Array.from(range.getClientRects()).reduce((max,r)=>Math.max(max,bounds.right-r.left),width);
   const g=measureBayanColumns(width,Math.max(el.scrollWidth,extent));if(!g)return;
   geometry.current=g;
   const anchored=pendingAnchor!==undefined?bayanOffsetPage(el,pendingAnchor,g.width):undefined;
   const pos=bayanPagePosition(g,anchored??requestedPage.current);
   setPageCount(g.pages);requestedPage.current=pos.index;setPage(pos.index);el.scrollLeft=pos.left;
  };
  const schedule=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;measure();cancelAnimationFrame(settle);settle=requestAnimationFrame(()=>{measure();pendingAnchor=undefined;});});};
  measure();schedule();const observer=new ResizeObserver(schedule);observer.observe(el);if(el.parentElement)observer.observe(el.parentElement);
  const app=el.closest('.qk-app');const themeObserver=new MutationObserver(()=>{pendingAnchor=captureBayanOffset(el);schedule();});if(app)themeObserver.observe(app,{attributes:true,attributeFilter:['style']});
  el.addEventListener('load',schedule,true);el.addEventListener('error',schedule,true);
  document.fonts?.ready.then(()=>{if(active)schedule()}).catch(()=>{});
  return()=>{active=false;observer.disconnect();themeObserver.disconnect();el.removeEventListener('load',schedule,true);el.removeEventListener('error',schedule,true);cancelAnimationFrame(raf);cancelAnimationFrame(settle);geometry.current=null;};
 },[markup,paged,prefs.size,prefs.auto,loading,full]);
 useEffect(()=>{
  const el=article.current;if(!el||loading||visual)return;
  const css=CSS as unknown as {highlights?:Map<string,unknown>};const H=(window as unknown as {Highlight?:new(...ranges:Range[])=>unknown}).Highlight;
  const needle=query.trim()||((personal.highlights[entry.id]??[])[0]??'');setHasMatch(false);jumpAgain.current=null;if(!needle){lastJump.current='';return;}
  const initial=query===initialMatch?.text;
  const text=el.textContent??'';
  let hit=locateBayanMatch(text,needle,initial&&initialMatch?.letter,initial?initialMatch?.reference:undefined,initial&&preferReference);
  let correction='';if((!initial||initialMatch?.search)&&(!hit||hit.kind==='partial')){const fuzzy=createSmartTextMatcher(needle).match(text);if(fuzzy?.words.length){const located=locateBayanMatch(text,fuzzy.words.join(' '),true);if(located&&located.words>=(hit?.words??0)){hit=located;correction=fuzzy.corrections.join('، ');}}}
  if(!hit){if(initial)setStatus('لم يُعثر على العبارة داخل نص البيان المتاح؛ راجع عنوان البيان أو المصدر الأصلي.');return;}
  const range=bayanTextRange(el,hit.start,hit.end);if(!range)return;
  const ranges=[range];
  // Keep all exact matches highlighted for ordinary manual searches.
  if(!initial){let i=text.indexOf(needle);while(i>=0){if(i!==hit.start){const r=bayanTextRange(el,i,i+needle.length);if(r)ranges.push(r)}i=text.indexOf(needle,i+needle.length)}}
  if(H&&css.highlights)css.highlights.set('bayan-source-search',new H(...ranges));
  // The Range remains tied to unmodified source nodes. Older mobile browsers
  // get a clipped visual overlay rather than inserted or rewritten Quran text.
  const overlay=document.createElement('div');overlay.className='bayan-match-overlay';overlay.setAttribute('aria-hidden','true');
  if(!H||!css.highlights)document.body.append(overlay);
  let frame=0,second=0;
  const draw=()=>{if(!overlay.isConnected)return;overlay.replaceChildren();const b=el.getBoundingClientRect();for(const r of Array.from(range.getClientRects())){const left=Math.max(r.left,b.left),right=Math.min(r.right,b.right),top=Math.max(r.top,b.top),bottom=Math.min(r.bottom,b.bottom);if(right<=left||bottom<=top)continue;const span=document.createElement('span');Object.assign(span.style,{left:left+'px',top:top+'px',width:right-left+'px',height:bottom-top+'px'});overlay.append(span);}};
  const jump=()=>{const g=geometry.current;if(paged&&g){const dest=bayanOffsetPage(el,hit.start,g.width);if(dest!==undefined){changePage(dest);anchor.current=hit.start;}}
   else{const box=range.getBoundingClientRect(),host=scrollHost();if(host)host.scrollBy({top:box.top-host.getBoundingClientRect().top-100,behavior:'instant'});else window.scrollBy({top:box.top-100,behavior:'instant'});}draw();};
  jumpAgain.current=jump;setHasMatch(!!query.trim());
  const refresh=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(draw);};
  const observer=new ResizeObserver(refresh);observer.observe(el);
  window.addEventListener('resize',refresh);window.addEventListener('scroll',refresh,true);
  if(query.trim()&&lastJump.current!==entry.id+'|'+query+'|'+paged){
   lastJump.current=entry.id+'|'+query+'|'+paged;
   jump();
   second=requestAnimationFrame(()=>{second=requestAnimationFrame(()=>{jump();anchor.current=undefined;});});
   if(correction)setStatus('تصحيح إملائي محتمل: '+correction);else if(initial)setStatus(hit.kind==='full'?'تم الانتقال إلى العبارة المطابقة.':hit.kind==='reference'?'تم الانتقال إلى ذكر السورة.':'تم الانتقال إلى أقرب عبارة مطابقة في النص.');
  }
  draw();return()=>{css.highlights?.delete('bayan-source-search');overlay.remove();observer.disconnect();window.removeEventListener('resize',refresh);window.removeEventListener('scroll',refresh,true);cancelAnimationFrame(frame);cancelAnimationFrame(second);jumpAgain.current=null;};
 },[markup,query,entry.id,personal.highlights,visual,paged,loading,prefs.size]);
 // Reuse the identical React element/HTML object across navigation, menus, and status updates.
 useLayoutEffect(()=>{
  if(visual||paged||loading||anchor.current===undefined||!article.current)return;
  const el=article.current,offset=anchor.current;anchor.current=undefined;
  const r=bayanTextRange(el,offset,offset+1);
  if(r){const box=r.getBoundingClientRect();el.scrollTop+=box.top-el.getBoundingClientRect().top-10;}
 },[markup,paged,visual,prefs.size,loading,full]);
 const sourceSheet=useMemo(()=> <div key={'reflow-'+paged} ref={article} className={'bayan-source-body '+(paged?'bayan-source-pages ':'')+(selectionEngine.custom?'qk-bayan-selectable':'')} style={{'--bayan-reading-scale':`calc(${prefs.size/100} * var(--qk-bayan-scale,1))`} as React.CSSProperties} dangerouslySetInnerHTML={{__html:markup}}/>,[markup,paged,prefs.size,selectionEngine.custom]);
 const sheet=visual?<BayanOriginalPage url={bayanPdfUrl(entry)} page={originalPages[at]??1}/>:sourceSheet;
 return <section ref={reader} dir="rtl" tabIndex={0} onKeyDown={e=>{if((e.target as HTMLElement).closest("input,textarea,select,button,a")||(!visual&&prefs.continuous))return;if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();go(at+(e.key==="ArrowLeft"?1:-1));}}} aria-label="قارئ البيان" style={{'--bayan-paper-tone':prefs.paper} as React.CSSProperties} className={'bayan-reader '+(paged?'bayan-reader-paged ':!visual?'bayan-reader-continuous ':'')+(prefs.auto?'bayan-reader-fit ':'')+(full?'bayan-full ':'')+(prefs.night?'bayan-night':'')}>
  {full&&<button className="bayan-full-exit" aria-label="إنهاء ملء الشاشة" onClick={()=>{if(article.current)anchor.current=captureBayanOffset(article.current);setFull(false)}}><Minimize size={19}/></button>}
  <div className="bayan-reader-tools"><button aria-label="رجوع" className="bayan-float back" onClick={()=>{bookmark(false);onBack()}}><ArrowRight/></button><label className="bayan-search-field"><Search size={17}/><input type="search" aria-label="البحث" value={query} onChange={e=>{setQuery(e.target.value);if(visual)setVisual(false)}}/></label><button className="bayan-float menu" aria-label="خيارات القراءة" aria-expanded={menu} onClick={()=>setMenu(v=>!v)}><MoreVertical/></button></div>
  {menu&&<div className="bayan-menu" role="menu">
   <button onClick={()=>{changePrefs({continuous:!prefs.continuous});setVisual(false);changePage(0);setMenu(false)}}><BookOpen size={18}/>{prefs.continuous?'صفحات منفصلة':'صفحة متصلة للبيان'}</button>
   <button onClick={()=>{selectionEngine.clear();setVisual(v=>!v);changePage(0);setMenu(false)}}><FileText size={18}/>{visual?'النص القابل للتحديد':'معاينة الصفحة الأصلية'}</button>
   <button onClick={()=>{if(article.current)anchor.current=captureBayanOffset(article.current);setFull(!full);setMenu(false)}}>{full?<Minimize size={18}/>:<Maximize size={18}/>} {full?'إنهاء ملء الشاشة':'ملء الشاشة'}</button>
   <button onClick={()=>{bookmark();setMenu(false)}}><Bookmark size={18}/>علامة توقف القراءة</button>
   <button disabled={loading} onClick={()=>void copy(selectedText)}><Copy size={18}/>نسخ البيان موثّقًا</button>
   <button onClick={()=>{setMenu(false);setVisual(false);changePrefs({continuous:true});setTimeout(()=>window.print(),150)}}><Printer size={18}/>طباعة</button>
   <button onClick={()=>void share()}><Share2 size={18}/>مشاركة</button>
   <button onClick={()=>update(p=>({...p,favorites:favorite?p.favorites.filter(x=>x!==entry.id):[...p.favorites,entry.id]}))}><Star size={18}/>{favorite?'إزالة من المفضلة':'إضافة للمفضلة'}</button>
   <button onClick={series}><BookOpen size={18}/>إضافة إلى سلسلة</button>
   <button onClick={()=>{setScrolling(!scrolling);setMenu(false)}}>{scrolling?'إيقاف التمرير':'التمرير التلقائي'}</button>
   <button onClick={()=>changePrefs({night:!prefs.night})}>{prefs.night?'الوضع النهاري':'الوضع الليلي'}</button>
   <button onClick={()=>changePrefs({auto:!prefs.auto})}>{prefs.auto?'التحجيم اليدوي':'ملاءمة الشاشة تلقائيًا'}</button>
   <div className="bayan-size-controls"><ReadingSizeControl label="حجم خط البيان (٪)" min={BAYAN_MIN_SIZE} max={BAYAN_MAX_SIZE} step={.25} slider unit="٪" size={prefs.size} onChange={size=>changePrefs({size})}/></div><label>لون الورقة <input type="color" value={prefs.paper} onChange={e=>changePrefs({paper:e.target.value})}/></label><button onClick={()=>changePrefs({size:82,paper:"#f9f1dd",auto:true})}>استعادة حجم الورقة ولونها</button>
   <button onClick={()=>{setMenu(false);onSettings()}}>إعدادات البيان</button>
   <button onClick={()=>void startRecord()}><Mic size={18}/>تسجيل صوتي</button>
   <button onClick={()=>file.current?.click()}><Music size={18}/>إضافة ملف صوتي</button>
   <a href={bayanPdfUrl(entry)+'#page='+(originalPages[0]??1)} target="_blank" rel="noreferrer"><FileText size={18}/>فتح PDF</a>
   <a href={bayanPdfUrl(entry)} download><Download size={18}/>تنزيل مجلد PDF</a>
  </div>}
  {recording&&<button className="bayan-btn bayan-recording" onClick={()=>void startRecord()}><Square size={18}/> إيقاف التسجيل • جاري التسجيل</button>}
  {scrolling&&<button className="bayan-btn" onClick={()=>setScrolling(false)}>إيقاف التمرير التلقائي</button>}
  {!entry.verified&&!visual&&<div className="bayan-caution">النص مستخرج من PDF ويحتاج مراجعة حرفية. <button onClick={()=>{setVisual(true);changePage(0)}}>قراءة الأصل</button></div>}
  {!visual&&<div className="bayan-running-head" onCopy={e=>copyBayanEvent(e,entry)}><div className="bayan-running-name"><div className="bayan-running-author">الإمام ناصر محمد اليماني</div><div className="bayan-running-subtitle">المهدي المنتظر</div></div><h2>{entry.titleIsThread?'عنوان الموضوع: ':''}{entry.title}</h2><a className="bayan-source-permalink" href={entry.sourceUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={14}/>المصدر الأصلي للبيان</a></div>}
  {hasMatch&&!visual&&<button className="bayan-match-jump" onClick={()=>jumpAgain.current?.()}>إعادة الانتقال إلى العبارة المظللة</button>}
  {status&&<div role="status" className="bayan-status" onClick={()=>setStatus('')}>{status}</div>}
  <div key={visual?'pdf-'+at:prefs.continuous?'continuous':'text'} className={'bayan-paper '+(!visual?'bayan-ornament bayan-source-paper':'')} onCopy={e=>{if(!e.defaultPrevented)copyBayanEvent(e,entry)}} onTouchStart={e=>{if(!article.current?.contains(e.target as Node))selectionEngine.consumedSwipe.current=false;if(e.touches.length===2&&!visual){const a=e.touches[0],b=e.touches[1];pinch.current={distance:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),size:prefs.size,next:prefs.size};touch.current=null;}else if(e.touches.length===1)touch.current={x:e.touches[0].clientX,y:e.touches[0].clientY};}} onTouchMove={e=>{const p=pinch.current;if(p&&e.touches.length===2){const a=e.touches[0],b=e.touches[1];p.next=clampBayanSize(p.size*Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)/Math.max(1,p.distance));}}} onTouchEnd={e=>{if(pinch.current){if(e.touches.length<2){const next=pinch.current.next;pinch.current=null;touch.current=null;if(next!==prefs.size)changePrefs({size:next});}return;}const t=touch.current;touch.current=null;if(!t||selectionEngine.consumedSwipe.current||(!selectionEngine.custom&&selection)||(!visual&&prefs.continuous))return;const dx=e.changedTouches[0].clientX-t.x,dy=e.changedTouches[0].clientY-t.y;if(Math.abs(dx)>75&&Math.abs(dx)>Math.abs(dy)*1.6)go(at+(dx>0?1:-1));}} onTouchCancel={()=>{touch.current=null;pinch.current=null;}}>
   {!visual&&<>{loading?<p role="status">جاري تحميل البيان…</p>:sheet}{paged&&!loading&&<span className="bayan-ornament-page" aria-label="رقم الصفحة">{toArabicDigits(at+1)}</span>}</>}
   {visual&&<>{sheet}<div className="bayan-paper-footer"><a href={entry.sourceUrl} target="_blank" rel="noreferrer">المصدر الأصلي · {entry.date}</a></div></>}
   {!visual&&<span className="bayan-print-reference">{entry.sourceUrl}</span>}
  </div>
  <SelectionMagnifier data={selectionEngine.loupe}/>
  {selectionEngine.custom&&selectionEngine.range&&selectionEngine.points&&(['anchor','end'] as const).map(which=>selectionEngine.points?.[which]&&<SelectionHandle key={which} point={selectionEngine.points[which]!} start={which==='anchor'?selectionEngine.range!.anchor<=selectionEngine.range!.end:selectionEngine.range!.end<selectionEngine.range!.anchor} label={which==='anchor'?'اسحب بداية التحديد':'اسحب نهاية التحديد'} onPointerDown={e=>selectionEngine.dragStart(e,which)} onPointerMove={selectionEngine.dragMove} onPointerUp={selectionEngine.dragEnd} onPointerCancel={selectionEngine.dragEnd} onLostPointerCapture={selectionEngine.dragEnd}/>)}
  {selection&&!selectionMenu&&!selectionEngine.selecting&&<div className="qk-selection-banner bayan-selection-banner" onPointerDown={e=>e.preventDefault()}><button onClick={()=>setSelectionMenu(true)}><strong>إظهار الخيارات لنص المحدد</strong><small>معرفة المميزات التي تستطيع استخدامها لنص المحدد .</small></button><button aria-label="إلغاء التحديد" onClick={()=>{selectionEngine.clear();setSelection('');setSelectionMenu(false)}}>×</button></div>}
  {selection&&selectionMenu&&<div className="bayan-selection" onPointerDown={e=>e.preventDefault()} aria-label="خيارات النص المحدد"><div className="bayan-selection-heading"><strong>خيارات النص المحدد</strong><button aria-label="إغلاق خيارات التحديد" onClick={()=>setSelectionMenu(false)}><X size={19}/></button></div>
    <button onClick={()=>void copy(selection)}><Copy size={17}/>نسخ</button><button onClick={()=>{const links=personal.links[entry.id]??[];if(links.length)window.open(links[0],'_blank','noopener');else setStatus('لم يُضف رابط فيديو موثّق لهذا البيان بعد.')}}><Video size={17}/>رابط فيديو البيان</button>
    <button onClick={addLink}><Link2 size={17}/>إضافة رابط</button><button onClick={()=>setConfirmShort(selection)}>نسخ بالتاريخ فقط</button><button onClick={()=>{if(saveResearchClip({kind:'bayan',statementId:entry.id,year:entry.year,page:entry.sourcePage??entry.pages[0],sourceUrl:entry.sourceUrl,date:entry.date,title:entry.title,quote:selection}))setStatus('حُفظ الاقتباس في دفتر الباحث.')}}><NotebookPen size={17}/>إضافة إلى دفتر الباحث</button><button onClick={mark}><Highlighter size={17}/>تمييز</button><button onClick={note}><NotebookPen size={17}/>ملاحظة</button><button onClick={()=>void share()}><Share2 size={17}/>مشاركة</button>
  </div>}
  {(visual||!prefs.continuous)&&count>0&&<div className="bayan-pagination"><button className="bayan-btn" disabled={at===0} onClick={()=>go(at-1)}><ChevronRight size={18}/>السابق</button><div className="bayan-page-info"><span dir="rtl">{toArabicDigits(at+1)} / {toArabicDigits(count)}</span>{!visual&&<div className="bayan-zoom-step" dir="ltr"><button type="button" aria-label="تصغير خط البيان" disabled={prefs.size<=BAYAN_MIN_SIZE} onClick={()=>changePrefs({size:clampBayanSize(prefs.size-4)})}>−</button><span>{toArabicDigits(prefs.size)}٪</span><button type="button" aria-label="تكبير خط البيان" disabled={prefs.size>=BAYAN_MAX_SIZE} onClick={()=>changePrefs({size:clampBayanSize(prefs.size+4)})}>+</button></div>}{!visual&&<a href={entry.sourceUrl} target="_blank" rel="noreferrer">المصدر الأصلي</a>}</div><button className="bayan-btn" disabled={at===count-1} onClick={()=>go(at+1)}>التالي<ChevronLeft size={18}/></button></div>}
  {!visual&&prefs.continuous&&<div className="bayan-source-link"><div className="bayan-zoom-step" dir="ltr"><button type="button" aria-label="تصغير خط البيان" disabled={prefs.size<=BAYAN_MIN_SIZE} onClick={()=>changePrefs({size:clampBayanSize(prefs.size-4)})}>−</button><span>{toArabicDigits(prefs.size)}٪</span><button type="button" aria-label="تكبير خط البيان" disabled={prefs.size>=BAYAN_MAX_SIZE} onClick={()=>changePrefs({size:clampBayanSize(prefs.size+4)})}>+</button></div><a href={entry.sourceUrl} target="_blank" rel="noreferrer">المصدر الأصلي</a></div>}
  <div className="bayan-index-bottom"><label>فهرس بيانات العام<select value={entry.id} onChange={e=>{const v=entries.find(x=>x.id===e.target.value);if(v)onOpen(v)}}>{yearOptions}</select></label><button className="bayan-btn" onClick={onBack}>الفهرس الكامل</button></div>
  {(personal.links[entry.id]?.length>0||personal.notes[entry.id]?.length>0)&&<section className="bayan-personal-extras">{personal.links[entry.id]?.map(l=><a key={l} href={l} target="_blank" rel="noreferrer">{l}</a>)}{personal.notes[entry.id]?.map((n,i)=><p key={i}>{n.text}<small>{n.quote}</small></p>)}</section>}
  <details className="bayan-personal-extras" onToggle={e=>setShowRelated(e.currentTarget.open)}><summary>بيانات أخرى مرتبطة بعنوان هذا البيان</summary>{related.map(e=><button className="bayan-row" key={e.id} onClick={()=>onOpen(e)}>{e.title}<small>{e.date}</small></button>)}</details>
  <input ref={file} type="file" accept="audio/*" hidden onChange={e=>{const f=e.target.files?.[0];if(f)void localAudio(f);e.target.value='';}}/>
  {confirmShort&&<div className="bayan-modal"><div><h3>هل أنت متأكد؟</h3><p>سيُنسخ النص مع تاريخ البيان، دون العنوان أو الرابط.</p><button className="bayan-btn" onClick={()=>{setConfirmShort("");void copy(confirmShort,true)}}>استمرار</button><button className="bayan-btn" onClick={()=>setConfirmShort("")}>إلغاء</button></div></div>}
  {copyFallback&&<div className="bayan-modal"><div><h3>النص الموثق جاهز للنسخ</h3><textarea readOnly value={copyFallback} onFocus={e=>e.target.select()} rows={8}/><button className="bayan-btn" onClick={()=>setCopyFallback('')}>إغلاق</button></div></div>}
 </section>
}
