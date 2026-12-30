import {useEffect,useRef,useState} from 'react';
import {Download,Smartphone,WifiOff} from 'lucide-react';
import {downloadCorpus} from '../utils/bayanCorpus';
import {downloadSyncedAudio,localSyncedAudio,getRecording,officialAudioAvailable,AUDITED_SURAH_COUNT} from '../utils/recordedSync';
type InstallEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>};
let pendingInstall:InstallEvent|null=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();pendingInstall=e as InstallEvent;window.dispatchEvent(new Event('qk-install-change'));});
window.addEventListener('appinstalled',()=>{pendingInstall=null;window.dispatchEvent(new Event('qk-install-change'));});
const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||!!(navigator as Navigator&{standalone?:boolean}).standalone;
export function InstallOfflinePanel({downloadQuran,quranLoaded}:{downloadQuran:()=>Promise<void>;quranLoaded:boolean}){
 const [available,setAvailable]=useState(!!pendingInstall),[installed,setInstalled]=useState(standalone),[showHelp,setShowHelp]=useState(false),[status,setStatus]=useState(''),[busy,setBusy]=useState<'content'|'audio'|null>(null);
 const stop=useRef(false);
 useEffect(()=>{const update=()=>{setAvailable(!!pendingInstall);setInstalled(standalone());};window.addEventListener('qk-install-change',update);return()=>{stop.current=true;window.removeEventListener('qk-install-change',update);};},[]);
 const install=async()=>{if(pendingInstall){try{const p=pendingInstall;await p.prompt();await p.userChoice;pendingInstall=null;setAvailable(false);}catch{setShowHelp(true);}}else setShowHelp(v=>!v);};
 const contents=async()=>{setBusy('content');setStatus('جاري حفظ القرآن والبيان…');try{if(!('serviceWorker' in navigator))throw Error('يرجى فتح التطبيق في متصفح يدعم العمل دون إنترنت.');const registration=await navigator.serviceWorker.getRegistration();if(!registration?.active){await navigator.serviceWorker.ready;}await navigator.storage?.persist?.().catch(()=>false);await downloadQuran();await downloadCorpus(true,(n,t)=>setStatus('حفظ البيان: '+n+' / '+t));setStatus('تم حفظ القرآن وفهارس البيان وملفات PDF. جرّب فتح التطبيق دون اتصال.');}catch(e){setStatus(e instanceof Error?e.message:'تعذّر الحفظ. تحقق من الاتصال والمساحة.');}finally{setBusy(null);}};
 const audio=async()=>{setBusy('audio');stop.current=false;const failed:number[]=[];let done=0;try{await navigator.storage?.persist?.().catch(()=>false);for(let n=1;n<=114;n++){if(stop.current)break;if(!officialAudioAvailable(n))continue;setStatus('التلاوات المحفوظة '+done+' / '+AUDITED_SURAH_COUNT+' · جاري فحص سورة '+n);try{if(!(await localSyncedAudio(n)))await downloadSyncedAudio(n);void getRecording(n).catch(()=>null);done++;}catch{failed.push(n);if(!navigator.onLine)break;}}setStatus((stop.current?'توقف التنزيل. ':done===AUDITED_SURAH_COUNT?'تم حفظ التلاوات المدققة الـ109. خمس سور غير متاحة بصوت إسلام صبحي من المصدر. ':'تم حفظ '+done+' من '+AUDITED_SURAH_COUNT+' سورة مدقّقة. ')+(failed.length?'تعذر حفظ '+failed.length+' سورة في هذه المحاولة. أعد المحاولة لاستكمال الناقص.':''));}catch{setStatus('تعذّر التنزيل. أعد المحاولة عند توفر الاتصال.');}finally{setBusy(null);}};
 return <div className="p-4 rounded-xl border border-[#C8A24E]/40 space-y-3">
 <h3 className="font-bold flex gap-2 items-center"><Smartphone size={19}/> تثبيت التطبيق</h3>
 {installed?<p className="text-sm">أنت تستخدم التطبيق المثبّت.</p>:<button className="noon-action w-full" onClick={()=>void install()}>{available?'تثبيت التطبيق':'طريقة تثبيت التطبيق'}</button>}
 {showHelp&&!installed&&<div className="text-sm space-y-2"><p>آيفون: افتح الرابط في Safari، اضغط مشاركة، ثم إضافة إلى الشاشة الرئيسية.</p><p>أندرويد: افتح الرابط في Chrome، ثم القائمة واختر تثبيت التطبيق أو إضافة إلى الشاشة الرئيسية.</p></div>}
 <h3 className="font-bold flex gap-2 items-center"><WifiOff size={18}/> تنزيل للاستخدام دون إنترنت</h3>
 <button className="noon-action w-full" disabled={!!busy||!quranLoaded} onClick={()=>void contents()}><Download size={16}/> القرآن والبيان كاملاً (نحو 100 ميغابايت)</button>
 <button className="noon-action w-full" disabled={!!busy} onClick={()=>void audio()}>تنزيل التلاوات المدقّقة لإسلام صبحي وتوقيتها (١٠٩ سور)</button>
 <p className="text-xs opacity-80">يفضّل Wi-Fi ومساحة كافية. أبقِ التطبيق مفتوحاً حتى يكتمل التنزيل. التلاوات المحفوظة لا يعاد تنزيلها.</p>
 {busy==='audio'&&<button className="noon-action w-full" onClick={()=>{stop.current=true;setStatus('يتوقف بعد الملف الحالي…');}}>إيقاف التنزيل بعد السورة الحالية</button>}
 {status&&<p role="status" className="text-sm">{status}</p>}
 </div>;
}
