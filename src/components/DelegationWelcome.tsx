import { useEffect, useRef, useState } from 'react';
import { Bell, X, Volume2 } from 'lucide-react';
import type { AppSettings, SectionId } from '../types';
import {verifiedStreamingUrl} from '../utils/recordedSync';
import { loadLocalJson, saveLocalJson } from '../utils/offlineStore';
import './DelegationWelcome.css';

const IMAGE='/src/assets/images/delegation-members.png';
const CONSENT='qk_delegation_consent_v1';
const LAST='qk_delegation_last_tip_v1';
const messages=[
  {member:'أبو الفزعات', side:'abu', text:'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ', verse:true},
  {member:'هاشم', side:'hashem', text:'يمكنك متابعة القراءة من آخر موضع وصلت إليه.', verse:false},
  {member:'أبو الفزعات', side:'abu', text:'اجعل لك وردًا من القرآن كل يوم.', verse:false},
  {member:'هاشم', side:'hashem', text:'اضغط مطولًا على الآية لتظهر خيارات القراءة والبيان والملاحظات.', verse:false},
] as const;
type Message=typeof messages[number];

export async function delegationSystemNotification(message:Message) {
  if(typeof Notification==='undefined'|| Notification.permission!=='granted')return false;
  const options:NotificationOptions={body:message.text,icon:'/src/assets/images/mosque_emblem_1796735014726.jpg',tag:'quran-delegation',data:{url:message.verse?'/?delegation=verse':'/?delegation=home'}};
  try{
    if('serviceWorker' in navigator){
      const registration=await navigator.serviceWorker.getRegistration();
      if(registration?.active){await registration.showNotification(message.member+' · الوفد المكرمين',options);return true;}
    }
    const notification=new Notification(message.member+' · الوفد المكرمين',options);
    notification.onclick=()=>{window.focus();window.location.href=options.data.url;notification.close();};
    return true;
  } catch {return false;}
}
export async function requestDelegationPermission(){
  if(typeof Notification==='undefined')return 'unsupported';
  try{return await Notification.requestPermission();}catch{return 'unsupported';}
}
export function DelegationWelcome({ settings, onUpdate, section, blocked, onVerse }:{
  settings:AppSettings;onUpdate:(patch:Partial<AppSettings>)=>void;section:SectionId;blocked:boolean;onVerse:()=>void;
}){
  const [welcome,setWelcome]=useState(settings.delegationWelcome);
  const [permission,setPermission]=useState(false);
  const [message,setMessage]=useState<Message|null>(null);
  const [audioError,setAudioError]=useState('');
  const [playing,setPlaying]=useState(false);
  const audioRef=useRef<HTMLAudioElement|null>(null);
  const [permissionStatus,setPermissionStatus]=useState('');
  const finish=()=>{setWelcome(false);if(!loadLocalJson(CONSENT,false))setPermission(true);};
  useEffect(()=>{if(!welcome){if(!loadLocalJson(CONSENT,false))setPermission(true);return;}const t=window.setTimeout(finish,5000);return()=>clearTimeout(t);},[welcome]);
  useEffect(()=>{
    const test=(event:Event)=>{const detail=(event as CustomEvent).detail;setMessage(messages[detail==='hashem'?1:0]);};
    window.addEventListener('delegation-test',test);return()=>window.removeEventListener('delegation-test',test);
  },[]);
  useEffect(()=>{
    if(welcome||permission||blocked||!settings.delegationTips||section==='quran'||section==='mushaf')return;
    const tick=()=>{
      const last=loadLocalJson(LAST,0);
      if(Date.now()-last<60*60*1000)return;
      const index=loadLocalJson('qk_delegation_tip_index',0);
      const item=messages[index%messages.length];
      saveLocalJson(LAST,Date.now());saveLocalJson('qk_delegation_tip_index',index+1);
      setMessage(item);
      if(settings.delegationNotifications)void delegationSystemNotification(item);
    };
    const t=window.setTimeout(tick,30000);
    const interval=window.setInterval(tick,60000);
    return()=>{clearTimeout(t);clearInterval(interval);};
  },[welcome,permission,blocked,settings.delegationTips,settings.delegationNotifications,section]);
  const closeMessage=()=>{audioRef.current?.pause();audioRef.current=null;setPlaying(false);setAudioError('');setMessage(null);};
  useEffect(()=>{if(!message)return;const t=window.setTimeout(()=>{if(!playing)closeMessage();},18000);return()=>clearTimeout(t);},[message,playing]);
  useEffect(()=>()=>audioRef.current?.pause(),[]);
  useEffect(()=>{if(section==='quran'||section==='mushaf')closeMessage();},[section]);
  const choose=async(yes:boolean)=>{
    saveLocalJson(CONSENT,true);
    if(!yes){onUpdate({delegationNotifications:false});setPermission(false);return;}
    const result=await requestDelegationPermission();
    onUpdate({delegationNotifications:result==='granted'});
    if(result==='granted'){setPermission(false);return;}
    setPermissionStatus(result==='denied'?'الإذن محظور. يمكنك تفعيله من إعدادات الموقع في المتصفح أو إعدادات الإشعارات على جهازك.':'هذا المتصفح لا يدعم إشعارات الموقع. يمكنك تجربة تثبيت التطبيق من المتصفح.');
  };
  const play=async()=>{
    if(playing){audioRef.current?.pause();setPlaying(false);return;}
    let audio:HTMLAudioElement;try{audio=audioRef.current??new Audio(await verifiedStreamingUrl(13));}catch(e){setAudioError((e as Error).message);return;}
    audioRef.current=audio;audio.onended=()=>setPlaying(false);audio.onerror=()=>{setPlaying(false);setAudioError('تعذر تشغيل التلاوة. تأكد من الاتصال بالإنترنت.');};
    try{await audio.play();setPlaying(true);setAudioError('');}catch{setAudioError('تعذر تشغيل التلاوة.');}
  };
  return <>
    {welcome&&<div className="delegation-splash" role="dialog" aria-modal="true" aria-label="ترحيب الوفد المكرمين" dir="rtl">
      <button className="delegation-skip" onClick={finish}>تخطي</button>
      <div className="delegation-brand"><img src="/src/assets/images/mosque_emblem_1796735014726.jpg" alt=""/><h1>الوفد المكرمين</h1><p>يرحبون بعباد الله أجمعين</p></div>
      <div className="delegation-people"><div className="delegation-labels"><span>أبو الفزعات</span><span>هاشم</span></div><img src={IMAGE} alt="أبو الفزعات بالزي اليمني وهاشم بالزي السعودي يلوّحان ترحيبًا"/></div>
      <button className="delegation-enter" onClick={finish}>أهلًا وسهلًا بكم</button><div className="delegation-progress"/>
    </div>}
    {!welcome&&permission&&<div className="delegation-consent" role="dialog" aria-modal="true" aria-label="السماح بالإشعارات" dir="rtl"><div className="delegation-consent-card">
      <Bell size={30}/><h2>تنبيهات الوفد المكرمين</h2><p>هل تسمح لأبو الفزعات وهاشم بإرسال أذكار وتلميحات وإشعارات؟ يمكنك إيقافها من الإعدادات في أي وقت.</p>
      {permissionStatus?<><p role="status">{permissionStatus}</p><button className="delegation-enter" onClick={()=>setPermission(false)}>حسنًا</button></>:<div className="delegation-actions"><button onClick={()=>void choose(true)}>نعم، اسمح</button><button onClick={()=>void choose(false)}>لا، شكرًا</button></div>}
    </div></div>}
    {!welcome&&!permission&&!blocked&&message&&<aside className="delegation-toast" dir="rtl" role="status">
      <button className="delegation-close" aria-label="إغلاق التلميح" onClick={closeMessage}><X size={18}/></button>
      <div className={'delegation-avatar '+message.side} style={{backgroundImage:'url('+IMAGE+')'}} role="img" aria-label={message.member}/>
      <div className="delegation-message"><strong>{message.member}</strong><p>{message.text}</p>{message.verse&&<div className="delegation-tip-actions"><button onClick={()=>{closeMessage();onVerse();}}>الرعد · ٢٨</button><button onClick={()=>void play()}><Volume2 size={16}/>{playing?'إيقاف':'سماع سورة الرعد'}</button></div>}{audioError&&<p>{audioError}</p>}</div>
    </aside>}
  </>;
}
export function DelegationSettings({settings,onUpdate}:{settings:AppSettings;onUpdate:(patch:Partial<AppSettings>)=>void}){
  const [status,setStatus]=useState('');
  function test(member:string){window.dispatchEvent(new CustomEvent('delegation-test',{detail:member}));setStatus('يظهر التلميح بعد إغلاق الإعدادات.');}
  return <section className="p-4 rounded-xl border border-[#C8A24E]/40 space-y-3" aria-label="إعدادات الوفد المكرمين">
    <h3 className="font-bold">الوفد المكرمين</h3>
    <label className="flex justify-between gap-3">شاشة الترحيب عند فتح التطبيق<input type="checkbox" checked={settings.delegationWelcome} onChange={e=>onUpdate({delegationWelcome:e.target.checked})}/></label>
    <label className="flex justify-between gap-3">تلميحات أبو الفزعات وهاشم<input type="checkbox" checked={settings.delegationTips} onChange={e=>onUpdate({delegationTips:e.target.checked})}/></label>
    <label className="flex justify-between gap-3">إشعارات الجهاز<input type="checkbox" checked={settings.delegationNotifications} onChange={async e=>{if(!e.target.checked){onUpdate({delegationNotifications:false});return;}const result=await requestDelegationPermission();onUpdate({delegationNotifications:result==='granted'});saveLocalJson(CONSENT,true);setStatus(result==='granted'?'تم السماح بالإشعارات.':'فعّل الإشعارات من إعدادات المتصفح أو ثبت التطبيق إن لم يكن مدعومًا.');}}/></label>
    <p className="text-sm opacity-80">التنبيهات الدورية في هذه المعاينة تعمل أثناء تشغيل التطبيق. يتحكم نظام الجوال في شكل الإشعار وصوته.</p>
    <div className="flex flex-wrap gap-2"><button className="noon-action" onClick={()=>test('abu')}>تجربة أبو الفزعات</button><button className="noon-action" onClick={()=>test('hashem')}>تجربة هاشم</button><button className="noon-action" onClick={async()=>setStatus(await delegationSystemNotification(messages[0])?'تم إرسال إشعار تجريبي.':'يجب السماح بالإشعارات أولًا.')}>اختبار إشعار الجهاز</button></div>
    {status&&<p role="status" className="text-sm">{status}</p>}
  </section>;
}
