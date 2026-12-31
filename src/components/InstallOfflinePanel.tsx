import {useEffect,useRef,useState} from 'react';
import {Download,Smartphone,WifiOff,RefreshCw,CheckCircle2,AlertCircle} from 'lucide-react';
import {downloadCorpus} from '../utils/bayanCorpus';
import {downloadSyncedAudio,localSyncedAudio,getRecording,officialAudioAvailable,AUDITED_SURAH_COUNT} from '../utils/recordedSync';
import {inspectOfflineReadiness,type OfflineReadiness} from '../utils/offlineReadiness';
import {toArabicDigits as ar} from '../utils/arabicText';
type InstallEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>};
let pendingInstall:InstallEvent|null=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();pendingInstall=e as InstallEvent;window.dispatchEvent(new Event('qk-install-change'));});
window.addEventListener('appinstalled',()=>{pendingInstall=null;window.dispatchEvent(new Event('qk-install-change'));});
const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||!!(navigator as Navigator&{standalone?:boolean}).standalone;
const mb=(n:number|null)=>n===null?'غير معروف':ar(Math.round(n/1048576))+' م.ب';
export function InstallOfflinePanel({downloadQuran,quranLoaded}:{downloadQuran:()=>Promise<void>;quranLoaded:boolean}){
 const [available,setAvailable]=useState(!!pendingInstall),[installed,setInstalled]=useState(standalone),[showHelp,setShowHelp]=useState(false),[status,setStatus]=useState(''),[busy,setBusy]=useState<'content'|'audio'|null>(null);
 const [readiness,setReadiness]=useState<OfflineReadiness|null>(null),[checking,setChecking]=useState(false),[checkError,setCheckError]=useState(false);
 const stop=useRef(false),mounted=useRef(true),checkGeneration=useRef(0);
 async function refresh(){const id=++checkGeneration.current;setChecking(true);setCheckError(false);try{const data=await inspectOfflineReadiness();if(mounted.current&&id===checkGeneration.current)setReadiness(data);}catch{if(mounted.current&&id===checkGeneration.current)setCheckError(true);}finally{if(mounted.current&&id===checkGeneration.current)setChecking(false);}}
 useEffect(()=>{mounted.current=true;void refresh();const update=()=>{setAvailable(!!pendingInstall);setInstalled(standalone());};const net=()=>void refresh();window.addEventListener('qk-install-change',update);window.addEventListener('online',net);window.addEventListener('offline',net);return()=>{mounted.current=false;stop.current=true;checkGeneration.current++;window.removeEventListener('qk-install-change',update);window.removeEventListener('online',net);window.removeEventListener('offline',net);};},[]);
 const install=async()=>{if(pendingInstall){try{const p=pendingInstall;await p.prompt();await p.userChoice;pendingInstall=null;setAvailable(false);}catch{setShowHelp(true);}}else setShowHelp(v=>!v);};
 const contents=async()=>{setBusy('content');setStatus('جاري حفظ القرآن والبيان…');try{if(!('serviceWorker' in navigator))throw Error('يرجى فتح التطبيق في متصفح يدعم العمل دون إنترنت.');const registration=await navigator.serviceWorker.getRegistration();if(!registration?.active){await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('لم يكتمل تجهيز التطبيق دون إنترنت بعد. أعد المحاولة.')),18000))]);}await navigator.storage?.persist?.().catch(()=>false);await downloadQuran();await downloadCorpus(true,(n,t)=>setStatus('حفظ البيان: '+ar(n)+' / '+ar(t)));setStatus('اكتمل طلب الحفظ. جارٍ التحقق من التخزين الفعلي…');}catch(e){setStatus(e instanceof Error?e.message:'تعذّر الحفظ. تحقق من الاتصال والمساحة.');}finally{setBusy(null);void refresh();}};
 const audio=async()=>{setBusy('audio');stop.current=false;const failed:number[]=[];let done=0;try{await navigator.storage?.persist?.().catch(()=>false);for(let n=1;n<=114;n++){if(stop.current)break;if(!officialAudioAvailable(n))continue;setStatus('التلاوات المفحوصة '+ar(done)+' / '+ar(AUDITED_SURAH_COUNT)+' · سورة '+ar(n));try{if(!(await localSyncedAudio(n)))await downloadSyncedAudio(n);if(!(await localSyncedAudio(n)))throw Error('الملف لم يحفظ');await getRecording(n);done++;}catch{failed.push(n);if(!navigator.onLine)break;}}setStatus((stop.current?'توقف التنزيل. ':'التلاوات التي تحققنا من حفظها: '+ar(done)+' من '+ar(AUDITED_SURAH_COUNT)+'. ')+(failed.length?'تعذر حفظ '+ar(failed.length)+' سورة في هذه المحاولة. أعد المحاولة لاستكمال الناقص.':''));}catch{setStatus('تعذّر التنزيل. أعد المحاولة عند توفر الاتصال.');}finally{setBusy(null);void refresh();}};
 function row(label:string,value:string,ok:boolean){return <div className="qk-offline-row"><span>{ok?<CheckCircle2 size={18}/>:<AlertCircle size={18}/>} {label}</span><strong>{value}</strong></div>}
 return <div className="p-4 rounded-xl border border-[#C8A24E]/40 space-y-3">
 <h3 className="font-bold flex gap-2 items-center"><Smartphone size={19}/> تثبيت التطبيق</h3>
 {installed?<p className="text-sm">أنت تستخدم التطبيق المثبّت.</p>:<button className="noon-action w-full" onClick={()=>void install()}>{available?'تثبيت التطبيق':'طريقة تثبيت التطبيق'}</button>}
 {showHelp&&!installed&&<div className="text-sm space-y-2"><p>آيفون: افتح الرابط في Safari، اضغط مشاركة، ثم إضافة إلى الشاشة الرئيسية.</p><p>أندرويد: افتح الرابط في Chrome، ثم القائمة واختر تثبيت التطبيق أو إضافة إلى الشاشة الرئيسية.</p></div>}
 <h3 className="font-bold flex gap-2 items-center"><WifiOff size={18}/> تنزيل للاستخدام دون إنترنت</h3>
 <div className="qk-offline-report" aria-label="حالة التخزين الفعلية">
 <div className="flex justify-between items-center"><strong>المحفوظ على هذا الجهاز</strong><button className="noon-action" disabled={checking||!!busy} onClick={()=>void refresh()} aria-label="إعادة فحص التخزين"><RefreshCw size={17} className={checking?'animate-spin':''}/></button></div>
 {checking&&!readiness&&<p role="status">جارٍ فحص الملفات المخزنة…</p>}
 {checkError&&<p role="status">تعذر فحص التخزين. أعد الفحص.</p>}
 {readiness&&<>
 {row('تشغيل التطبيق',readiness.shell?'جاهز':'غير مؤكد',readiness.shell)}
 {row('نص القرآن',readiness.quran?'محفوظ':'غير محفوظ',readiness.quran)}
 {row('نصوص البيان السنوية',ar(readiness.textYears)+' / ٢٢',readiness.textYears===22)}
 {row('فهارس البيان والربط',readiness.bayanIndex?'كاملة':'غير مكتملة',readiness.bayanIndex)}
 {row('ملفات PDF الأصلية',ar(readiness.pdfYears)+' / ٢٢',readiness.pdfYears===22)}
 {row('صور البيان',readiness.imagesTotal===null?'لم تُفحص':ar(readiness.images)+' / '+ar(readiness.imagesTotal),readiness.imagesTotal!==null&&readiness.images===readiness.imagesTotal)}
 {row('تلاوات إسلام صبحي المدققة',ar(readiness.audioSurahs)+' / '+ar(readiness.audioTotal),readiness.audioSurahs===readiness.audioTotal)}
 {row('تلاوات مع توقيت الكلمات المحفوظ',ar(readiness.timedSurahs)+' / '+ar(readiness.audioSurahs),readiness.audioSurahs>0&&readiness.timedSurahs===readiness.audioSurahs)}
 <p className="text-xs">مساحة التخزين المستخدمة في الموقع: {mb(readiness.savedBytes)} من حد تقريبي {mb(readiness.quotaBytes)} · {readiness.online?'متصل':'دون اتصال'}</p>
 </>}
 </div>
 <button className="noon-action w-full" disabled={!!busy||!quranLoaded} onClick={()=>void contents()}><Download size={16}/> القرآن والبيان كاملاً (نحو ١٠٠ ميغابايت)</button>
 <button className="noon-action w-full" disabled={!!busy} onClick={()=>void audio()}>تنزيل التلاوات المدقّقة لإسلام صبحي وتوقيتها (١٠٩ سور)</button>
 <p className="text-xs opacity-80">يفضّل Wi-Fi ومساحة كافية. أبقِ التطبيق مفتوحاً حتى يكتمل التنزيل. التلاوات المحفوظة لا يعاد تنزيلها. الصافات والزمر وغافر والجاثية والطلاق ليست ضمن ملفات الصوت المدققة.</p>
 {busy==='audio'&&<button className="noon-action w-full" onClick={()=>{stop.current=true;setStatus('يتوقف بعد الملف الحالي…');}}>إيقاف التنزيل بعد السورة الحالية</button>}
 {status&&<p role="status" className="text-sm">{status}</p>}
 </div>;
}
