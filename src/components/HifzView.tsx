import {useBackLayer,requestAppBack} from '../utils/backNavigation';
import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowRight,BookOpen,CheckCircle2,Eye,EyeOff,Mic,RotateCcw,Settings,Volume2,Square,Download} from 'lucide-react';
import {getSurahMeta,SURAH_METADATA} from '../data/mushafMetadata';
import {PAGE_STARTS,pageForIndex} from '../data/pageStarts';
import {tokenizeAyahWords,toArabicDigits} from '../utils/arabicText';
import type {QuranVerse} from '../utils/quranParser';
import type {AppSettings,ReciterConfig} from '../types';
import {dailyQueue,dueVerses,dayKey,streak,loadHifz,rateVerse,parseHifz,HIFZ_KEY,spokenPrefix,createRecitationGate,compareRecitation,type RecitationDifference,type Rating,type HifzData} from '../utils/hifz';
import {getRecording,makeRecordedTimeline,localSyncedAudio,downloadSyncedAudio,recordedAtTime,verifiedStreamingUrl} from '../utils/recordedSync';
import {AyahMedallion} from './AyahMedallion';

type Props={verses:QuranVerse[];settings:AppSettings;reciters:ReciterConfig[];initial?:string;initialTab?:'practice'|'review';onExit:()=>void;onSettings:()=>void;onRead:(v:QuranVerse)=>void;onRecord:(v:QuranVerse)=>void};
type Speech={lang:string;processLocally?:boolean;interimResults:boolean;continuous:boolean;maxAlternatives?:number;onstart:(()=>void)|null;onaudiostart:(()=>void)|null;onspeechstart:(()=>void)|null;onspeechend:(()=>void)|null;onresult:((e:any)=>void)|null;onerror:((e:any)=>void)|null;onend:(()=>void)|null;start:()=>void;abort:()=>void};
type SpeechClass={new():Speech;available?:(options:{langs:string[];processLocally:boolean})=>Promise<string>;install?:(options:{langs:string[]})=>Promise<boolean>};
type MicState='idle'|'checking'|'listening'|'error'|'ended'|'tested';
type SpeechMode='local'|'online';
function micError(code:string):string{
 switch(code){
 case 'not-allowed':case 'service-not-allowed':case 'NotAllowedError':case 'PermissionDeniedError':return 'إذن الميكروفون مرفوض أو محظور. اسمح للمتصفح والموقع باستخدام الميكروفون ثم حاول مرة أخرى.';
 case 'audio-capture':case 'NotFoundError':case 'NotReadableError':case 'TrackStartError':return 'تعذّر الوصول إلى الميكروفون. تأكد من أن جهازك يسمح بالميكروفون وأنه غير مشغول بتطبيق آخر.';
 case 'network':return 'تعذّر الاتصال بخدمة التعرّف الصوتي في المتصفح. تحقق من الإنترنت أو استخدم التسميع المحلي إن كان مدعومًا.';
 case 'no-speech':return 'لم يلتقط المحرك كلامًا واضحًا. اضغط الميكروفون وحاول مجددًا.';
 case 'language-not-supported':return 'محرك التعرّف لا يدعم العربية بهذا الوضع على جهازك.';
 case 'aborted':return 'توقف التسميع الصوتي.';
 default:return 'تعذّر بدء التعرّف الصوتي. جرّب اختبار الميكروفون أو التسجيل الصوتي.';
 }
}
function speechClass():SpeechClass|undefined {return (window as any).SpeechRecognition??(window as any).webkitSpeechRecognition;}
const ratings:[Rating,string][]=[['again','أعيد الحفظ'],['hard','صعب'],['good','جيد'],['easy','متقن']];
const ar=toArabicDigits;
export function HifzView({verses,settings,reciters,initial,initialTab,onExit,onSettings,onRead,onRecord}:Props){
 const [data,setData]=useState(loadHifz);const [notice,setNotice]=useState('');const [tab,setTab]=useState<'today'|'practice'|'review'|'progress'>(initialTab??'practice');
 const [tabTrail,setTabTrail]=useState<(typeof tab)[]>([]);const [sessionOrigin,setSessionOrigin]=useState<typeof tab|null>(null);
 const [page,setPage]=useState(()=>pageForIndex(Math.max(0,verses.findIndex(v=>v.id===initial))));const [surah,setSurah]=useState(()=>verses.find(v=>v.id===initial)?.surah??1);
 const [mode,setMode]=useState<'page'|'surah'>('page');const [rangeStart,setRangeStart]=useState(0),[rangeEnd,setRangeEnd]=useState(0);const [queue,setQueue]=useState<string[]>(()=>initial?[initial]:verses.slice(PAGE_STARTS[0],PAGE_STARTS[1]).map(v=>v.id));const [position,setPosition]=useState(0);
 const [confirmedWords,setConfirmedWords]=useState(0);const [transcript,setTranscript]=useState('');const [comparison,setComparison]=useState<RecitationDifference[]|null>(null);const [revealed,setRevealed]=useState(0);const [visible,setVisible]=useState(!settings.hifzHideText);
 const [repeat,setRepeat]=useState(settings.hifzRepeats);const [playing,setPlaying]=useState(false);const [spoken,setSpoken]=useState(false);const [activeWord,setActiveWord]=useState(-1);const [downloading,setDownloading]=useState(false);
 const [micState,setMicState]=useState<MicState>('idle');const [micNotice,setMicNotice]=useState('');const [speechMode,setSpeechMode]=useState<SpeechMode>('local');
 const [showOnline,setShowOnline]=useState(false);const [canInstall,setCanInstall]=useState(false);
 const micGeneration=useRef(0);const micTimer=useRef<ReturnType<typeof setTimeout>|null>(null);const testStream=useRef<MediaStream|null>(null);
 const audio=useRef<HTMLAudioElement|null>(null);const audioGen=useRef(0);const urlRef=useRef('');const speech=useRef<Speech|null>(null);const start=useRef(Date.now());const abortDownload=useRef<AbortController|null>(null);
 const byId=useMemo(()=>new Map(verses.map(v=>[v.id,v])),[verses]);
 const v=byId.get(queue[position]);const tokens=useMemo(()=>v?tokenizeAyahWords(v.text):[],[v]);
 const due=useMemo(()=>dueVerses(verses,data),[verses,data,tab]);const day=data.days[dayKey()]??{ids:[],seconds:0};const goal=settings.hifzDailyVerses;const minutes=settings.hifzDailyMinutes;
 const weak=useMemo(()=>verses.filter(x=>data.entries[x.id]?.rating==='again'||data.entries[x.id]?.rating==='hard').sort((a,b)=>data.entries[b.id].lapses-data.entries[a.id].lapses),[data,verses]);
 const section=mode==='page'?verses.slice(PAGE_STARTS[page-1],PAGE_STARTS[page]??verses.length):verses.filter(x=>x.surah===surah);
 const from=Math.min(rangeStart,Math.max(0,section.length-1));const to=rangeEnd===0?section.length:Math.min(section.length,Math.max(from+1,rangeEnd));const practiceRange=section.slice(from,to);
 useEffect(()=>{setRangeStart(0);setRangeEnd(0);},[mode,page,surah]);
 function store(next:HifzData){try{localStorage.setItem(HIFZ_KEY,JSON.stringify(next));setData(next);}catch{setData(next);setNotice('تعذّر حفظ التقدم في ذاكرة الجهاز. صدّر نسخة قبل إغلاق التطبيق.');}}
 function stopAudio(){audioGen.current++;audio.current?.pause();audio.current=null;if(urlRef.current){URL.revokeObjectURL(urlRef.current);urlRef.current='';}setPlaying(false);setActiveWord(-1);}
 function clearMicTimer(){if(micTimer.current!==null){clearTimeout(micTimer.current);micTimer.current=null;}}
 function stopSpeech(){micGeneration.current++;clearMicTimer();testStream.current?.getTracks().forEach(t=>t.stop());testStream.current=null;const s=speech.current;speech.current=null;if(s){s.onstart=null;s.onaudiostart=null;s.onspeechstart=null;s.onspeechend=null;s.onend=null;s.onresult=null;s.onerror=null;try{s.abort();}catch{}}setSpoken(false);setMicState('idle');setMicNotice('');}
 function endMic(state:MicState,message:string){stopSpeech();setMicState(state);setMicNotice(message);}
 function stopMicByUser(){endMic('ended','توقف التسميع الصوتي. يمكنك البدء من جديد.');}

 function reset(){stopAudio();stopSpeech();setShowOnline(false);setCanInstall(false);setVisible(!settings.hifzHideText);setRevealed(0);setConfirmedWords(0);setTranscript('');setComparison(null);setNotice('');start.current=Date.now();}
 function begin(items:QuranVerse[]){if(!items.length){setNotice('لا توجد آيات في هذا الاختيار الآن.');return;}reset();setSessionOrigin(tab);setQueue(items.map(x=>x.id));setPosition(0);setTab('practice');}
 function move(index:number){if(index<0||index>=queue.length)return;reset();setPosition(index);}
 function assess(rating:Rating){if(!v)return;const next=rateVerse(data,v.id,rating,(Date.now()-start.current)/1000);reset();store(next);if(position+1<queue.length)setPosition(position+1);else{setQueue([]);setSessionOrigin(null);setTab('today');setNotice('اكتملت جلسة التسميع. حُفظ تقييمك وموعد المراجعة على الجهاز.');}}
 useEffect(()=>{const reload=()=>setData(loadHifz());window.addEventListener('qk-personal-backup-restored',reload);return()=>window.removeEventListener('qk-personal-backup-restored',reload);},[]);
 useEffect(()=>()=>{audioGen.current++;micGeneration.current++;clearMicTimer();testStream.current?.getTracks().forEach(t=>t.stop());testStream.current=null;audio.current?.pause();if(urlRef.current)URL.revokeObjectURL(urlRef.current);if(speech.current){speech.current.onstart=null;speech.current.onaudiostart=null;speech.current.onspeechstart=null;speech.current.onspeechend=null;speech.current.onend=null;speech.current.onerror=null;speech.current.onresult=null;speech.current.abort();}abortDownload.current?.abort();},[]);
 async function listen(wordIndex?:number){
  if(!v)return;window.dispatchEvent(new Event('qk-reader-audio-start'));stopAudio();stopSpeech();setNotice('');const generation=++audioGen.current;setPlaying(true);
  try{
   const reciter=reciters.find(r=>r.id===settings.selectedReciterId)??reciters[0];let resource:string;let from=0,end:number|undefined;let ww:ReturnType<typeof makeRecordedTimeline>['words']=[];
   if(reciter?.id==='islam_sobhi'){
    const meta=await getRecording(v.surah);const timeline=makeRecordedTimeline(verses.filter(x=>x.surah===v.surah),meta);ww=timeline.words.filter(x=>x.verseId===v.id);
    const ay=timeline.ayahs.find(x=>x.verseId===v.id);
    if(wordIndex!==undefined){const w=ww.find(x=>x.wordIndex===wordIndex);if(!w)throw Error('لا يتوفر توقيت موثوق لهذه الكلمة. جرّب سماع الآية.');from=w.startSec;end=w.endSec;}
    else if(ay){from=ay.startSec;end=ay.endSec;}else if(ww.length&&ww.length===tokens.filter(t=>!t.isStandaloneWaqf).length){from=ww[0].startSec;end=Math.max(...ww.map(w=>w.endSec));}else throw Error('لا تتوفر حدود زمنية مطابقة لهذه الآية.');
    const local=await localSyncedAudio(v.surah);if(generation!==audioGen.current)return;if(local){resource=URL.createObjectURL(local);urlRef.current=resource;}else{if(!navigator.onLine)throw Error('نزّل تسجيل السورة وتوقيته أولًا للاستماع دون إنترنت.');resource=await verifiedStreamingUrl(v.surah);}
    if(meta.estimated)setNotice('بعض توقيتات الكلمات من المصدر تقديرية، لا تستخدمها لتصحيح التلاوة آليًا.');
   }else{
    const template=reciter?.audioUrlTemplate;if(!template||! /\{ayah(?:3)?\}/.test(template)||wordIndex!==undefined)throw Error('هذا القارئ لا يملك ملف آية مستقلًا أو توقيتًا مطابقًا لهذا الاختيار.');
    if(!navigator.onLine)throw Error('ملف الآية لهذا القارئ يحتاج اتصالًا.');resource=template.replaceAll('{surah3}',String(v.surah).padStart(3,'0')).replaceAll('{ayah3}',String(v.ayah).padStart(3,'0')).replaceAll('{surah}',String(v.surah)).replaceAll('{ayah}',String(v.ayah));
   }
   if(generation!==audioGen.current)return;const a=new Audio(resource);audio.current=a;let left=repeat;const fail=()=>{if(generation===audioGen.current){stopAudio();setNotice('تعذّر تشغيل التسجيل؛ تحقق من الملف أو الاتصال.');}};
   const next=()=>{if(generation!==audioGen.current)return;if(--left>0){a.currentTime=from;void a.play().catch(fail);}else stopAudio();};
   a.onloadedmetadata=()=>{if(generation!==audioGen.current)return;if(from>=a.duration|| (end!==undefined&&end>a.duration+.5)){fail();return;}a.currentTime=from;void a.play().catch(fail);};
   a.ontimeupdate=()=>{if(generation!==audioGen.current)return;setActiveWord(recordedAtTime(ww,a.currentTime)?.wordIndex??-1);if(end!==undefined&&a.currentTime>=end){a.pause();next();}};a.onended=next;a.onerror=fail;a.load();
  }catch(e){if(generation===audioGen.current){stopAudio();setNotice(e instanceof Error?e.message:'تعذّر تشغيل التلاوة.');}}
 }
 async function download(){if(!v||downloading)return;const controller=new AbortController();abortDownload.current=controller;setDownloading(true);try{await downloadSyncedAudio(v.surah,p=>setNotice('تنزيل: '+ar(Math.round(p.received/1024))+' كيلوبايت'),controller.signal);await getRecording(v.surah);setNotice('حُفظ تسجيل إسلام صبحي وتوقيتاته المتاحة على الجهاز.');}catch(e){setNotice(e instanceof Error?e.message:'تعذّر التنزيل.');}finally{setDownloading(false);}}
 // Checking hardware permissions is deliberately separate from recognition.
 // A successful test proves the microphone opened, not that Arabic recognition works.
 async function testMicrophone(){
  stopAudio();stopSpeech();const generation=++micGeneration.current;
  setMicState('checking');setMicNotice('بانتظار إذن الميكروفون…');
  if(!navigator.mediaDevices?.getUserMedia){endMic('error','لا يستطيع هذا المتصفح طلب إذن الميكروفون. افتح الرابط في Chrome مباشرة.');return;}
  try{
   const stream=await navigator.mediaDevices.getUserMedia({audio:true});
   if(generation!==micGeneration.current){stream.getTracks().forEach(t=>t.stop());return;}
   testStream.current=stream;
   const active=stream.getAudioTracks().some(t=>t.readyState==='live');
   stream.getTracks().forEach(t=>t.stop());testStream.current=null;
   endMic(active?'tested':'error',active?'تم اختبار الميكروفون بنجاح، وأُغلق بعد الاختبار. هذا لا يثبت دعم التعرّف العربي.':'لم يتوفر مسار صوتي صالح.');
  }catch(e){if(generation===micGeneration.current)endMic('error',micError(e instanceof DOMException?e.name:String(e)));}
 }
 async function voice(mode:SpeechMode='local',install=false){
  if(!v)return;
  window.dispatchEvent(new Event('qk-reader-audio-start'));stopAudio();stopSpeech();setNotice('');setSpeechMode(mode);setShowOnline(false);setCanInstall(false);
  const generation=++micGeneration.current;
  setConfirmedWords(0);setTranscript('');setComparison(null);
  setMicState('checking');setMicNotice(mode==='local'?'جارٍ التحقق من التعرّف العربي على الجهاز…':'بانتظار إذن الميكروفون وبدء خدمة المتصفح…');
  const C=speechClass();
  if(!C){endMic('error','التعرّف الصوتي غير مدعوم هنا. يمكنك اختبار الميكروفون أو التسجيل الصوتي والتسميع اليدوي.');return;}
  try{
   const s=new C();
   let language='ar-SA';
   if(mode==='local'){
    if(!C.available||!('processLocally' in s)){
     setShowOnline(true);endMic('error','لا يدعم متصفحك التعرّف المحلي. هذا يختلف عن إذن الميكروفون. جرّب اختبار الإذن، أو اختر التسميع المتصل.');return;
    }
    // A browser may offer ar independently of ar-SA.
    const statuses: {lang:string;status:string}[]=[];
    for(const lang of ['ar-SA','ar']){
      try{const status=await C.available({langs:[lang],processLocally:true});statuses.push({lang,status});if(status==='available')break;}catch{}
      if(generation!==micGeneration.current)return;
    }
    if(generation!==micGeneration.current)return;
    const available=statuses.find(x=>x.status==='available');
    const downloadable=statuses.find(x=>['downloadable','downloading'].includes(x.status));
    if(available)language=available.lang;
    else if(install&&downloadable&&C.install){
     setMicNotice('جارٍ تجهيز حزمة اللغة العربية…');
     const installed=await C.install({langs:[downloadable.lang]});
     if(generation!==micGeneration.current)return;
     if(!installed){setShowOnline(true);setCanInstall(true);endMic('error','لم تكتمل تهيئة حزمة العربية. جرّب مجددًا أو استخدم التسميع المتصل.');return;}
     // Install is not recognition. Wait for the user to press the mic again.
     endMic('tested','اكتمل تثبيت حزمة العربية. اضغط الميكروفون لبدء التسميع المحلي.');return;
    }else{
     setShowOnline(true);setCanInstall(!!downloadable&&!!C.install);
     endMic('error',downloadable?'حزمة التعرّف العربي غير جاهزة. يمكنك تنزيلها إن رغبت، أو اختبار الميكروفون.':'التعرّف العربي المحلي غير متاح في هذا المتصفح أو الجهاز. قد يكون الميكروفون نفسه سليمًا.');
     return;
    }
    s.processLocally=true;
   }else{
    // This path is reached only through the separate, explicitly labelled consent control.
    if(!navigator.onLine){setShowOnline(true);endMic('error','التسميع المتصل يحتاج اتصالًا بالإنترنت.');return;}
    if('processLocally' in s)s.processLocally=false;
   }
   if(generation!==micGeneration.current)return;
   s.lang=language;s.interimResults=false;s.continuous=true;s.maxAlternatives=1;speech.current=s;
   const gate=createRecitationGate();let receivedText=false;
   const idleTimeout=()=>{clearMicTimer();micTimer.current=setTimeout(()=>{if(speech.current===s)endMic('ended',receivedText?'انتهى الاستماع لعدم وجود قراءة إضافية.':'لم تُسمع قراءة واضحة. لم تُكشف أي كلمات تلقائيًا.');},16000);};
   const listening=()=>{if(speech.current!==s)return;setSpoken(true);setMicState('listening');setMicNotice('الميكروفون جاهز · بانتظار قراءتك، لم يُحتسب شيء بعد.');idleTimeout();};
   s.onstart=listening;s.onaudiostart=listening;
   s.onspeechstart=()=>{if(speech.current!==s)return;gate.speechStart();idleTimeout();setMicNotice('التُقط صوت كلام · بانتظار نتيجة التعرّف.');};
   s.onspeechend=()=>{if(speech.current===s){gate.speechEnd(performance.now());idleTimeout();}};
   s.onresult=e=>{if(speech.current!==s)return;
    const result=gate.result(e.results,e.resultIndex??0,performance.now());
    if(result.uncertain){endMic('ended','لم يتأكد محرك التعرّف من جزء من القراءة. لم تقدم العلامة بعد موضع الشك؛ أعد التسميع من أول الآية.');return;}
    if(!result.changed)return;
    receivedText=true;setTranscript(result.transcript);
    const n=spokenPrefix(v.text,result.transcript),diff=compareRecitation(v.text,result.transcript);setComparison(diff);
    setRevealed(r=>Math.max(r,n));setConfirmedWords(n);
    const wrong=diff.some(x=>x.kind==='changed'||x.kind==='extra');
    setMicNotice(wrong?'توقف التقدم عند أول اختلاف أو زيادة · '+ar(n)+' / '+ar(tokens.length)+' كلمة مؤكدة تقريبًا. راجع المقارنة.':'نتيجة التعرّف · '+ar(n)+' / '+ar(tokens.length)+' كلمة متطابقة تقريبًا.');
    idleTimeout();
   };
   s.onerror=e=>{if(speech.current!==s)return;const code=e?.error??'unknown';endMic('error',micError(code));if(mode==='local'&&['language-not-supported','service-not-allowed','network'].includes(code))setShowOnline(true);};
   s.onend=()=>{if(speech.current!==s)return;clearMicTimer();speech.current=null;setSpoken(false);setMicState('ended');setMicNotice(receivedText?'انتهى الاستماع. اضغط الميكروفون للبدء مرة أخرى.':'لم تُلتقط قراءة واضحة. لم يُحتسب تسميع.');};
   micTimer.current=setTimeout(()=>{if(speech.current===s)endMic('error','لم يبدأ الاستماع بعد. تحقق من إذن الميكروفون أو اضغط اختبار الميكروفون.');},20000);
   setMicNotice('بانتظار إذن الميكروفون وبدء الاستماع…');s.start();
  }catch(e){if(generation===micGeneration.current){endMic('error',micError(e instanceof DOMException?e.name:String(e)));if(mode==='local')setShowOnline(true);}}
 }
 function backup(){const u=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='quran-hifz-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
 async function restore(file:File){try{const next=parseHifz(JSON.parse(await file.text()));if(!confirm('استبدال سجل الحفظ الحالي بهذه النسخة؟'))return;store(next);setNotice('تم استيراد سجل الحفظ.');}catch{setNotice('الملف غير صالح؛ لم يتغير سجل الحفظ.');}}
 function changeTab(t:typeof tab){if(t!==tab){reset();setTabTrail(prev=>[...prev,tab]);if(t==='practice'&&!v){begin(practiceRange);return;}setTab(t);}}
 useBackLayer(!!(tabTrail.length||(sessionOrigin!==null&&tab==='practice')),45,()=>{
  if(sessionOrigin!==null&&tab==='practice'){reset();setQueue([]);setTab(sessionOrigin);setSessionOrigin(null);}
  else if(tabTrail.length){reset();setTab(tabTrail[tabTrail.length-1]);setTabTrail(prev=>prev.slice(0,-1));}
 });
 return <section dir="rtl" className="hifz-center space-y-3" aria-label="مركز الحفظ والتسميع">
 <div className="flex justify-between items-center"><button className="noon-action" onClick={()=>{if(!requestAppBack())onExit();}}><ArrowRight size={18} className="inline"/> رجوع</button><button className="noon-action" onClick={onSettings}><Settings size={16} className="inline"/> إعدادات الحفظ</button></div>
 <nav className="grid grid-cols-4 gap-1" aria-label="أقسام الحفظ">{([['practice','التسميع'],['today','ورد اليوم'],['review','المراجعة'],['progress','التقدم']] as const).map(([t,label])=><button key={t} aria-pressed={tab===t} data-tab={t} className="hifz-tab noon-action !px-1 text-sm" onClick={()=>changeTab(t)}>{label}</button>)}</nav>
 {notice&&<p className="hifz-notice text-sm rounded-lg p-2" role="status">{notice}</p>}
 {tab==='today'&&<>
 <div className="hifz-card space-y-3"><h2 className="font-bold text-lg">ورد اليوم</h2><div className="grid grid-cols-2 gap-2"><div><strong className="text-2xl">{ar(day.ids.length)} / {ar(goal)}</strong><p className="text-sm">آيات</p></div><div><strong className="text-2xl">{ar(Math.floor(day.seconds/60))} / {ar(minutes)}</strong><p className="text-sm">دقائق الجلسات المُقيّمة</p></div></div><progress aria-label="هدف الآيات" className="hifz-progress w-full" max={goal} value={Math.min(goal,day.ids.length)}/>
 <p className="text-sm">{ar(due.length)} آية حان موعد مراجعتها · {ar(streak(data))} أيام متتالية</p><label className="flex items-center justify-between gap-2">ابدأ من صفحة <select value={page} onChange={e=>setPage(+e.target.value)} aria-label="صفحة بداية الورد">{PAGE_STARTS.map((_,i)=><option key={i} value={i+1}>{ar(i+1)}</option>)}</select></label>
 <button className="noon-action w-full font-bold" onClick={()=>begin(dailyQueue(verses,data,PAGE_STARTS[page-1],goal))}>ابدأ ورد اليوم (المراجعة أولًا)</button><button className="noon-action w-full" onClick={()=>begin(due)}>مراجعة الآيات المستحقة</button></div>
 <div className="hifz-card"><h3 className="font-bold">تدريب مخصص</h3><p className="text-sm mt-1">اختر صفحة أو سورة كاملة، واستمع ثم سمّع لنفسك.</p><button className="noon-action w-full mt-3" onClick={()=>changeTab('practice')}>اختر موضع التسميع</button></div></>}
 {tab==='practice'&&<>
 <details className="hifz-card space-y-2" open={!v||undefined}><summary className="font-bold cursor-pointer">تغيير نطاق التسميع · {mode==='page'?'صفحة '+ar(page):getSurahMeta(surah)?.name} · {ar(practiceRange.length)} آية</summary><div className="flex gap-2"><button className="noon-action flex-1" aria-pressed={mode==='page'} onClick={()=>setMode('page')}>بالصفحة</button><button className="noon-action flex-1" aria-pressed={mode==='surah'} onClick={()=>setMode('surah')}>بالسورة</button></div>
 {mode==='page'?<label className="flex justify-between items-center">الصفحة <select value={page} onChange={e=>setPage(+e.target.value)}>{PAGE_STARTS.map((_,i)=><option key={i} value={i+1}>{ar(i+1)}</option>)}</select></label>:<label className="flex justify-between items-center">السورة <select value={surah} onChange={e=>setSurah(+e.target.value)}>{SURAH_METADATA.map(s=><option value={s.number} key={s.number}>{s.name}</option>)}</select></label>}
 <div className="grid grid-cols-2 gap-2">
 <label className="space-y-1">من الآية<select className="block w-full noon-action" aria-label="من الآية" value={from} onChange={e=>{setRangeStart(+e.target.value);if(rangeEnd&&rangeEnd<=+e.target.value)setRangeEnd(0);}}>{section.map((x,i)=><option key={x.id} value={i}>{getSurahMeta(x.surah)?.name} · {ar(x.ayah)}</option>)}</select></label>
 <label className="space-y-1">إلى الآية<select className="block w-full noon-action" aria-label="إلى الآية" value={rangeEnd&&rangeEnd>from?rangeEnd:0} onChange={e=>setRangeEnd(+e.target.value)}><option value={0}>نهاية الاختيار</option>{section.map((x,i)=>i>=from&&<option key={x.id} value={i+1}>{getSurahMeta(x.surah)?.name} · {ar(x.ayah)}</option>)}</select></label>
 </div>
 <button className="noon-action w-full" onClick={e=>{begin(practiceRange);e.currentTarget.closest('details')?.removeAttribute('open');}}>ابدأ التسميع · {ar(practiceRange.length)} آية</button>
 <details><summary className="cursor-pointer">اختيار آية بعينها</summary><div className="grid grid-cols-5 gap-1 mt-2">{section.map(x=><button className="noon-action !px-1" key={x.id} onClick={()=>begin([x])} aria-label={getSurahMeta(x.surah)?.name+' آية '+x.ayah}>{ar(x.ayah)}</button>)}</div></details></details>
 {v&&<div className="hifz-card space-y-3"><div className="flex justify-between gap-2"><strong>سورة {getSurahMeta(v.surah)?.name} · آية {ar(v.ayah)}</strong><span>{ar(position+1)} / {ar(queue.length)}</span></div>
 <div className="hifz-paper font-quran" aria-label={visible||revealed===tokens.length?v.text:'نص مخفي للتسميع'} style={{fontSize:settings.hifzFontSize}}>{tokens.map((t,i)=><button key={i} type="button" data-quran-word className={'hifz-word '+((visible||i<revealed)?'':'hifz-hidden ')+(activeWord===i?' hifz-sounding':'')+(confirmedWords>i?' hifz-confirmed':'')} style={{color:t.isDivineName?'var(--qk-divine, '+settings.divineColor+')':undefined}} onClick={()=>{if(!visible&&i>=revealed)setRevealed(i+1);else void listen(t.wordIndex);}} aria-label={visible||i<revealed?'استماع إلى '+t.word:'كشف الكلمة '+ar(i+1)}><span aria-hidden={!visible&&i>=revealed}>{t.word}</span></button>)} <AyahMedallion ayahNumber={v.ayah}/></div>
 <div className="qk-mic-wrap" data-mic-state={micState}>
  <button className="qk-mic" type="button" aria-label={spoken?'إيقاف التسميع':micState==='checking'?'إلغاء محاولة تشغيل الميكروفون':'ابدأ التسميع الصوتي'} aria-pressed={spoken} aria-busy={micState==='checking'} onClick={()=>spoken||micState==='checking'?stopMicByUser():void voice()}>{spoken||micState==='checking'?<Square size={27}/>:<Mic size={31}/>}</button>
  <span className="font-semibold" title={speechMode==='local'?'محلي':'متصل'}>{spoken?'الميكروفون جاهز · اضغط للإيقاف':micState==='checking'?'جارٍ التشغيل… اضغط للإلغاء':'ابدأ التسميع الصوتي'}</span>
  {micNotice&&<p role="status" aria-live="polite" className="qk-mic-status">{micNotice}</p>}
  {micState==='error'&&!spoken&&<button type="button" className="noon-action w-full text-sm" onClick={()=>void testMicrophone()}>اختبار إذن الميكروفون</button>}
  {canInstall&&!spoken&&micState!=='checking'&&<button type="button" className="noon-action w-full text-sm" onClick={()=>void voice('local',true)}>تنزيل حزمة التعرّف العربي المحلية</button>}
  {showOnline&&!spoken&&micState!=='checking'&&<div className="qk-mic-fallback"><p>التسميع المتصل اختياري: قد يرسل المتصفح صوتك إلى مزوّد خدمة التعرّف على الكلام. لا يُفعّل تلقائيًا.</p><button type="button" className="noon-action w-full" onClick={()=>void voice('online')}>أوافق على التسميع عبر الإنترنت</button></div>}
 </div>
 <div className="grid grid-cols-2 gap-2 qk-hifz-reveal"><button className="noon-action" onClick={()=>setRevealed(n=>Math.min(tokens.length,n+1))}><Eye size={16} className="inline"/> كشف كلمة</button><button className="noon-action" onClick={()=>{setVisible(b=>!b);setRevealed(0);}}>{visible?<EyeOff size={16} className="inline"/>:<Eye size={16} className="inline"/>} {visible?'إخفاء الآية':'كشف الآية'}</button>
 <button className="noon-action" onClick={()=>playing?stopAudio():void listen()}>{playing?<Square size={16} className="inline"/>:<Volume2 size={16} className="inline"/>} {playing?'إيقاف':'سماع الآية'}</button>
 <label className="noon-action flex items-center justify-between">التكرار<select value={repeat} onChange={e=>setRepeat(+e.target.value)}>{[1,2,3,5,7,10].map(n=><option key={n} value={n}>{ar(n)}</option>)}</select></label></div>
 <div className="grid grid-cols-2 gap-2 qk-hifz-extra"><button className="noon-action" onClick={()=>{stopSpeech();stopAudio();onRecord(v);}}>تسجيل صوتي</button><button className="noon-action" disabled={downloading} onClick={()=>void download()}><Download size={16} className="inline"/> {downloading?'يُنزل…':'حفظ صوت السورة'}</button><button className="noon-action" onClick={()=>{stopAudio();stopSpeech();onRead(v);}}><BookOpen size={16} className="inline"/> فتح موضعها</button></div>
 <details className="text-sm"><summary>حول التسميع الصوتي</summary><p>التسميع المحلي هو الافتراضي، ولا تُرسل التلاوة لخدمة متصلة إلا إذا اخترت التسميع عبر الإنترنت ووافقت عليه. يتوقف التعرّف عند مغادرة الآية. المقارنة تقريبية ولا تفحص التجويد.</p><button type="button" className="noon-action mt-2 w-full" disabled={spoken||micState==='checking'} onClick={()=>void testMicrophone()}>اختبار إذن الميكروفون</button>{!spoken&&micState!=='checking'&&<button type="button" className="noon-action mt-2 w-full" onClick={()=>{setShowOnline(true);setMicNotice('اختر التسميع المتصل فقط إذا وافقت على استخدام مزوّد خدمة المتصفح.');}}>عرض خيار التسميع عبر الإنترنت</button>}</details>
 <details className="space-y-2 rounded-xl border border-[#C8A24E]/50 p-3"><summary className="font-bold cursor-pointer">مقارنة الكلمات بعد التسميع</summary>
 <p className="text-sm">راجع النص الذي التقطه الميكروفون أو اكتبه بنفسك. المقارنة تقريبية للكلمات فقط ولا تحكم على مخارج الحروف أو التجويد.</p>
 <textarea dir="rtl" aria-label="نص التسميع للمقارنة" maxLength={14000} rows={3} className="w-full rounded-lg border p-2 font-quran" value={transcript} onChange={e=>{setTranscript(e.target.value);setComparison(null);}} placeholder="اكتب أو راجع الكلمات التي سمّعتها"/>
 <button className="noon-action w-full" disabled={!transcript.trim()||spoken} onClick={()=>{try{setComparison(compareRecitation(v.text,transcript));}catch(e){setNotice(e instanceof Error?e.message:'تعذرت المقارنة.');}}}>قارن بالآية</button>
 {comparison&&<div role="status" className="space-y-2"><p className="text-sm font-bold">{ar(comparison.filter(x=>x.kind==='match').length)} مطابقة · {ar(comparison.filter(x=>x.kind==='changed').length)} مختلفة · {ar(comparison.filter(x=>x.kind==='missing').length)} ناقصة · {ar(comparison.filter(x=>x.kind==='extra'&&!x.repeated).length)} زائدة · {ar(comparison.filter(x=>x.repeated).length)} مكررة</p>
 <div className="flex flex-wrap gap-1.5">{comparison.map((r,i)=><span key={i} className={'rounded-md border px-2 py-1 '+(r.kind==='match'?'border-green-600/50 bg-green-500/15':r.kind==='missing'?'border-amber-600/50 bg-amber-500/15':'border-red-600/50 bg-red-500/15')}><small className="block">{r.repeated?'تكرار':({match:'مطابقة',changed:'اختلاف',missing:'ناقصة',extra:'زائدة'})[r.kind]}</small><span className="font-quran">{r.expected??r.heard}</span>{r.kind==='changed'&&<small className="block">المسموع: {r.heard}</small>}</span>)}</div></div>}
 </details>
 <p className="font-bold">قيّم حفظك بعد التسميع</p><div className="grid grid-cols-2 gap-2">{ratings.map(([r,label])=><button key={r} className="noon-action" onClick={()=>assess(r)}>{label}</button>)}</div>
 <div className="flex justify-between"><button className="noon-action" disabled={position===0} onClick={()=>move(position-1)}>السابقة</button><button className="noon-action" disabled={position+1>=queue.length} onClick={()=>move(position+1)}>التالية</button></div></div>}
 </>}
 {tab==='review'&&<div className="hifz-card space-y-3"><h2 className="font-bold">المراجعة حسب مستوى الحفظ</h2><button className="noon-action w-full" onClick={()=>begin(due)}><RotateCcw size={16} className="inline"/> المستحقة الآن ({ar(due.length)})</button><button className="noon-action w-full" onClick={()=>begin(weak)}>الآيات التي تحتاج تثبيتًا ({ar(weak.length)})</button>{[...new Map([...due,...weak].map(x=>[x.id,x])).values()].slice(0,100).map(x=><button key={x.id} className="noon-action w-full text-right" onClick={()=>begin([x])}>{getSurahMeta(x.surah)?.name} · {ar(x.ayah)} <span className="text-xs"> — {ratings.find(([r])=>r===data.entries[x.id]?.rating)?.[1]}</span></button>)}{!due.length&&!weak.length&&<p className="text-sm">ابدأ تسميعًا لتكوين جدول المراجعة.</p>}</div>}
 {tab==='progress'&&<div className="hifz-card space-y-3"><h2 className="font-bold">تقدّم الحفظ على جهازك</h2><p><CheckCircle2 className="inline" size={18}/> {ar(Object.keys(data.entries).length)} آية جرى تقييمها · {ar(Object.values(data.entries).filter(x=>x.rating==='good'||x.rating==='easy').length)} جيد أو متقن (تقييم ذاتي)</p><p>{ar(streak(data))} أيام متتالية</p>{Object.entries(data.days).slice(-7).reverse().map(([d,x])=><div className="flex justify-between border-b py-1" key={d}><span>{ar(d)}</span><span>{ar(x.ids.length)} آية · {ar(Math.round(x.seconds/60))} دقيقة</span></div>)}<button className="noon-action w-full" onClick={backup}>تصدير نسخة سجل الحفظ</button><label className="noon-action block text-center cursor-pointer">استعادة نسخة سجل الحفظ<input type="file" accept=".json,application/json" className="sr-only" onChange={e=>{if(e.target.files?.[0])void restore(e.target.files[0]);e.target.value='';}}/></label></div>}
 </section>
}
