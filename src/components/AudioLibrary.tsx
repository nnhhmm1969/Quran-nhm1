import {getRecording,localSyncedAudio,downloadSyncedAudio} from '../utils/recordedSync';
import {useEffect,useRef,useState} from 'react';
import {Play,Pause,Square,X,Headphones,ChevronDown} from 'lucide-react';
import {SURAH_METADATA,getSurahMeta} from '../data/mushafMetadata';
import {ISLAM_SOBHI_SURAH_AUDIO} from '../data/islamSobhiAudio';
import {loadLocalAudio,saveLocalAudio} from '../utils/offlineStore';
import type {ReciterConfig} from '../types';
import {toArabicDigits} from '../utils/arabicText';
export function AudioLibrary({open,onClose,reciters,reciterId,onReciter,onSettings}:{open:boolean;onClose:()=>void;reciters:ReciterConfig[];reciterId:string;onReciter:(id:string)=>void;onSettings:()=>void}){
 const ref=useRef<HTMLAudioElement|null>(null),urlRef=useRef<string|null>(null),generation=useRef(0);
 const [current,setCurrent]=useState<number|null>(null),[playing,setPlaying]=useState(false),[time,setTime]=useState(0),[duration,setDuration]=useState(0),[error,setError]=useState(''),[expanded,setExpanded]=useState(false),[filter,setFilter]=useState(''),[download,setDownload]=useState<number|null>(null);
 const [reciterName,setReciterName]=useState('');
 const stop=()=>{generation.current++;const a=ref.current;if(a){a.pause();a.onended=null;a.removeAttribute('src');a.load();}if(urlRef.current)URL.revokeObjectURL(urlRef.current);urlRef.current=null;setCurrent(null);setPlaying(false);setTime(0);setDuration(0);if('mediaSession' in navigator)navigator.mediaSession.playbackState='none';};
 const pause=()=>{ref.current?.pause();setPlaying(false);};
 const play=async(surah:number,ayah=1,id=reciterId)=>{
   if(surah>114){stop();return;}
   const g=++generation.current;window.dispatchEvent(new Event('qk-library-audio-start'));
   setCurrent(surah);setError('');setPlaying(false);setTime(0);setDuration(0);
   const reciter=reciters.find(r=>r.id===id)??reciters[0];setReciterName(reciter?.name??'إسلام صبحي');
   const a=ref.current;if(!a)return;a.pause();
   try{
     let local=await loadLocalAudio(reciter?.id??'islam_sobhi',surah);let officialUrl=ISLAM_SOBHI_SURAH_AUDIO[surah]?.url;
     if(reciter?.id==='islam_sobhi'){const synced=await localSyncedAudio(surah);if(synced)local=synced;else if(navigator.onLine){try{officialUrl=(await getRecording(surah)).url;local=null;}catch{}}}
     if(g!==generation.current)return;
     if(urlRef.current)URL.revokeObjectURL(urlRef.current);urlRef.current=null;
     const template=reciter?.surahAudioUrlTemplate??reciter?.audioUrlTemplate;
     const ayahMode=!local&&reciter?.id!=='islam_sobhi'&&!reciter?.surahAudioUrlTemplate&&!!template&&/\{ayah(?:3)?\}/.test(template);
     const url=local?(urlRef.current=URL.createObjectURL(local)):reciter?.id==='islam_sobhi'?officialUrl:template?.replaceAll('{surah3}',String(surah).padStart(3,'0')).replaceAll('{ayah3}',String(ayah).padStart(3,'0')).replaceAll('{surah}',String(surah)).replaceAll('{ayah}',String(ayah));
     if(!url||(!local&&!navigator.onLine))throw Error('لا توجد تلاوة محفوظة لهذه السورة. حمّلها أولًا أو اتصل بالإنترنت.');
     a.src=url;a.preload='metadata';
     a.onended=()=>{if(g!==generation.current)return;if(ayahMode&&ayah<(getSurahMeta(surah)?.ayahCount??0))void play(surah,ayah+1,id);else if(surah<114)void play(surah+1,1,id);else stop();};
     a.onloadedmetadata=()=>setDuration(Number.isFinite(a.duration)?a.duration:0);
     a.ontimeupdate=()=>setTime(a.currentTime);a.onplay=()=>{setPlaying(true);if('mediaSession' in navigator)navigator.mediaSession.playbackState='playing';};a.onpause=()=>{setPlaying(false);if('mediaSession' in navigator)navigator.mediaSession.playbackState='paused';};a.onerror=()=>{setPlaying(false);setError('تعذّر تحميل الصوت.');};
     if('mediaSession' in navigator){
       navigator.mediaSession.metadata=new MediaMetadata({title:'سورة '+getSurahMeta(surah)?.name,artist:reciter?.name??'إسلام صبحي',album:'القرآن العظيم'});
       const handlers:any={play:()=>{window.dispatchEvent(new Event('qk-library-audio-start'));void a.play().catch(()=>setError('اضغط تشغيل للمتابعة'));},pause,stop,previoustrack:()=>void play(Math.max(1,surah-1),1,id),nexttrack:()=>void play(surah+1,1,id),seekto:(e:any)=>{if(Number.isFinite(e.seekTime))a.currentTime=e.seekTime;}};
       for(const [action,handler] of Object.entries(handlers)){try{navigator.mediaSession.setActionHandler(action as MediaSessionAction,handler as MediaSessionActionHandler);}catch{}}
     }
     await a.play();if(g===generation.current)setPlaying(true);
   }catch(e){if(g===generation.current){setPlaying(false);setError(e instanceof Error?e.message:'تعذّر التشغيل.');}}
 };
 useEffect(()=>{const f=()=>{if(ref.current&&!ref.current.paused)pause();};window.addEventListener('qk-reader-audio-start',f);return()=>{window.removeEventListener('qk-reader-audio-start',f);ref.current?.pause();if(urlRef.current)URL.revokeObjectURL(urlRef.current);};},[]);
 const toggle=()=>{if(!ref.current)return;if(playing)pause();else if(ref.current.getAttribute('src')){window.dispatchEvent(new Event('qk-library-audio-start'));void ref.current.play().catch(()=>setError('تعذّر استئناف الصوت.'));}else if(current)void play(current);};
 const downloadSurah=async(s:number)=>{setDownload(s);setError('');try{if(reciterId!=='islam_sobhi')throw Error('يمكن إضافة ملف القارئ من الإعدادات.');await downloadSyncedAudio(s);setError('تم حفظ سورة '+getSurahMeta(s)?.name+' على الجهاز.');}catch(e){setError(e instanceof Error?e.message:'تعذر التنزيل');}finally{setDownload(null);}};
 const bar=current!==null&&<div className="noon-audio-mini rounded-xl border border-[#C8A24E]/60 p-2 space-y-2"><div className="flex items-center gap-2"><button className="noon-action" onClick={toggle} aria-label={playing?'إيقاف مؤقت':'تشغيل'}>{playing?<Pause size={18}/>:<Play size={18}/>}</button><div className="flex-1 min-w-0"><strong className="block truncate">سورة {getSurahMeta(current)?.name}</strong><span className="text-xs">{reciterName} · تشغيل متواصل</span></div>{!open&&<button className="noon-action" aria-label="خيارات التلاوة" onClick={()=>setExpanded(v=>!v)}><ChevronDown size={18}/></button>}<button className="noon-action" aria-label="إيقاف" onClick={stop}><Square size={18}/></button></div>{(open||expanded)&&<div className="flex items-center gap-2"><input type="range" aria-label="موضع التشغيل" min={0} max={Math.max(1,duration)} value={Math.min(time,Math.max(1,duration))} onChange={e=>{if(ref.current)ref.current.currentTime=+e.target.value;setTime(+e.target.value);}} className="flex-1 accent-[#135d66]"/><span className="text-xs">{Math.floor(time/60)}:{String(Math.floor(time%60)).padStart(2,'0')}</span><button className="noon-action" disabled={current===114} onClick={()=>void play(current+1)}>التالي</button></div>}{error&&<p role="status" className="text-sm">{error}</p>}</div>;
 return <><audio ref={ref} preload="none" style={{display:'none'}}/>{open?<div className="fixed inset-0 z-[55] bg-[#f7f1e2] dark:bg-[#102124] overflow-auto p-4 pb-20" dir="rtl">
 <header className="sticky top-0 z-10 bg-[#f7f1e2] dark:bg-[#102124] pb-3 space-y-3"><div className="flex justify-between items-center"><h1 className="text-xl font-bold flex gap-2 items-center"><Headphones size={23}/>القرآن بالصوت</h1><button aria-label="إغلاق" className="noon-action" onClick={onClose}><X size={20}/></button></div>
 <div className="flex gap-2"><select className="flex-1 border rounded-lg p-2" aria-label="القارئ" value={reciterId} onChange={e=>{stop();onReciter(e.target.value);}}>{reciters.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select><button className="noon-action" onClick={onSettings}>إضافة قارئ</button></div><input className="w-full rounded-lg border p-2" type="search" aria-label="بحث عن سورة" placeholder="بحث عن سورة" value={filter} onChange={e=>setFilter(e.target.value)}/>{bar}{error&&!current&&<p role="status">{error}</p>}</header>
 <div className="grid gap-1">{SURAH_METADATA.filter(s=>!filter||s.name.includes(filter)||String(s.number)===filter||toArabicDigits(s.number)===filter).map(s=><div key={s.number} className="flex items-center gap-2 border border-[#c8a24e55] rounded-xl p-2"><button onClick={()=>void play(s.number)} className="flex flex-1 items-center gap-3 text-right min-h-11"><span className="text-sm opacity-70">{toArabicDigits(s.number)}</span><span className="flex-1">سورة {s.name}</span><Play size={18}/></button>{reciterId==='islam_sobhi'&&<button disabled={download!==null} className="noon-action text-xs" onClick={()=>void downloadSurah(s.number)}>{download===s.number?'جاري الحفظ':'تنزيل'}</button>}</div>)}</div></div>:current!==null&&<div className="fixed bottom-[calc(62px+env(safe-area-inset-bottom))] inset-x-2 z-[34] mx-auto max-w-lg">{bar}</div>}</>;
}
