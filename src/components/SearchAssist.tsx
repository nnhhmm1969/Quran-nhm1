import {useEffect,useMemo,useRef,useState} from 'react';
import {Mic,Square} from 'lucide-react';
import {SURAH_METADATA} from '../data/mushafMetadata';
import {rankSmart,normalizeSearchText} from '../utils/smartTextSearch';
import {localTopicSuggestions} from '../utils/localTopics';
import {loadLocalJson,saveLocalJson} from '../utils/offlineStore';

export function rememberSearch(domain:'quran'|'bayan',query:string){
 const value=query.trim();if(!value)return;const key='qk_search_history_'+domain;const old=loadLocalJson<string[]>(key,[]);
 saveLocalJson(key,[value,...old.filter(s=>s!==value)].slice(0,10));
}
type Recognition={lang:string;processLocally?:boolean;interimResults:boolean;continuous:boolean;onresult:((e:any)=>void)|null;onend:(()=>void)|null;onerror:((e:any)=>void)|null;start:()=>void;abort:()=>void};
type RecognitionClass={new():Recognition;available?:(p:{langs:string[];processLocally:boolean})=>Promise<string>};
export function SearchAssist({domain,query,onQuery,onSubmit}:{domain:'quran'|'bayan';query:string;onQuery:(q:string)=>void;onSubmit?:(q:string)=>void}){
 const [listening,setListening]=useState(false),[status,setStatus]=useState(''),[onlineOffer,setOnlineOffer]=useState(false);
 const rec=useRef<Recognition|null>(null),generation=useRef(0);
 const suggestions=useMemo(()=>{
  if(!query.trim())return [];
  const histories=loadLocalJson<string[]>('qk_search_history_'+domain,[]);
  const names=domain==='quran'?SURAH_METADATA.map(s=>s.name):[];
  const choices=[...new Set([...rankSmart([...new Set([...histories,...names])],query,s=>s),...localTopicSuggestions(query)])].filter(s=>normalizeSearchText(s)!==normalizeSearchText(query));
  return choices.slice(0,5);
 },[query,domain]);
 function stop(){generation.current++;try{rec.current?.abort()}catch{}rec.current=null;setListening(false);}
 useEffect(()=>()=>{generation.current++;try{rec.current?.abort()}catch{}},[]);
 async function listen(online=false){
  stop();setOnlineOffer(false);setStatus('جارٍ التحقق من دعم البحث الصوتي…');const id=generation.current;
  const w=window as unknown as {SpeechRecognition?:RecognitionClass;webkitSpeechRecognition?:RecognitionClass};
  const C=w.SpeechRecognition??w.webkitSpeechRecognition;
  if(!C){setStatus('البحث الصوتي غير مدعوم في هذا المتصفح. يمكنك الكتابة في الخانة.');return;}
  try{
   const s=new C();let lang='ar-SA';
   if(!online){let available=false;if(C.available&&'processLocally' in s)for(const l of ['ar-SA','ar']){try{if(await C.available({langs:[l],processLocally:true})==='available'){lang=l;available=true;break}}catch{}if(id!==generation.current)return;}
    if(!available){setStatus('التعرّف العربي المحلي غير متاح.');setOnlineOffer(true);return;}s.processLocally=true;
   }else if('processLocally' in s)s.processLocally=false;
   if(id!==generation.current)return;rec.current=s;s.lang=lang;s.continuous=false;s.interimResults=false;
   s.onresult=e=>{if(rec.current!==s)return;const r=Array.from(e.results as ArrayLike<{isFinal:boolean;0?:{transcript:string}}>).filter(x=>x.isFinal).map(x=>x[0]?.transcript??'').join(' ').trim();if(r){onQuery(r);setStatus('تم إدخال النص. راجعه ثم اضغط بحث.');}};
   s.onend=()=>{if(rec.current===s){rec.current=null;setListening(false);setStatus(p=>p==='استمع الآن…'?'لم يُلتقط نص واضح.':p);}};
   s.onerror=()=>{if(rec.current===s){rec.current=null;setListening(false);setStatus('تعذّر البحث الصوتي. تحقق من إذن الميكروفون أو اكتب البحث.');}};
   s.start();setListening(true);setStatus('استمع الآن…');
  }catch{if(id===generation.current){stop();setStatus('تعذر تشغيل الميكروفون.');}}
 }
 return <div className="qk-search-assist">
  <button type="button" className="noon-action qk-voice-search" aria-label={listening?'إيقاف البحث الصوتي':'البحث الصوتي'} onClick={()=>listening?stop():void listen()}>{listening?<Square size={19}/>:<Mic size={19}/>} {listening?'إيقاف':'بحث صوتي'}</button>
  {suggestions.length>0&&<div className="qk-search-suggestions" aria-label="اقتراحات البحث">{suggestions.map(s=><button type="button" className="noon-action" key={s} onClick={()=>{onQuery(s);onSubmit?.(s);}}>{s}</button>)}</div>}
  {status&&<small role="status">{status}</small>}
  {onlineOffer&&<button type="button" className="noon-action" onClick={()=>void listen(true)}>أوافق على البحث الصوتي المتصل (قد يُرسل الصوت إلى خدمة المتصفح)</button>}
 </div>
}
