import {ISLAM_SOBHI_OFFICIAL_VIDEOS} from '../data/islamSobhiOfficialLinks';
import {officialAudioFile} from '../utils/audioExport';
import {downloadBlob} from '../utils/bayanPersonal';
import {rankSmart} from '../utils/smartTextSearch';
import {DelegationSignature} from './DelegationSignature';
import {downloadSyncedAudio,SYNCED_AUDIO_ID,fetchAudioBlob,localSyncedAudio,verifiedStreamingUrl,verifiedSavedSurahs,officialAudioAvailable,AUDITED_SURAH_COUNT} from '../utils/recordedSync';
import {useEffect,useRef,useState} from 'react';
import {Play,Pause,Square,X,Headphones,ChevronDown,Download,CheckCircle2,Heart,ListPlus,Search,SkipBack,SkipForward,RotateCcw,RotateCw,Repeat,Repeat1,Timer,Music2,BookOpen,Settings,Trash2,LoaderCircle,WifiOff,ChevronUp,ListMusic} from 'lucide-react';
import {SURAH_METADATA,getSurahMeta} from '../data/mushafMetadata';
import {loadLocalAudio,saveLocalAudio,listLocalAudioSurahs,deleteLocalAudio,loadLocalJson,saveLocalJson} from '../utils/offlineStore';
import type {ReciterConfig} from '../types';
import {toArabicDigits,fromArabicDigits} from '../utils/arabicText';
import {normalizeArabicLoose} from '../utils/bayanMatcher';
import {nextTrack,wholeSurahUrl,formatAudioTime as fmt,type LibraryFilter,type RepeatMode} from '../utils/audioLibraryModel';

const ALL=SURAH_METADATA.map(s=>s.number);
type Props={open:boolean;onClose:()=>void;onOpen:()=>void;reciters:ReciterConfig[];reciterId:string;onReciter:(id:string)=>void;onSettings:()=>void;onRead:(s:number)=>void};
export function AudioLibrary({open,onClose,onOpen,reciters,reciterId,onReciter,onSettings,onRead}:Props){
 const ref=useRef<HTMLAudioElement|null>(null),urlRef=useRef<string|null>(null),generation=useRef(0),downloadAbort=useRef<AbortController|null>(null),sleepRef=useRef<ReturnType<typeof setTimeout>|null>(null);
 const [current,setCurrent]=useState<number|null>(null),[playing,setPlaying]=useState(false),[loading,setLoading]=useState(false),[time,setTime]=useState(0),[duration,setDuration]=useState(0),[error,setError]=useState(''),[expanded,setExpanded]=useState(false),[filter,setFilter]=useState(''),[tab,setTab]=useState<LibraryFilter>('all');
 const [favorites,setFavorites]=useState<number[]>(()=>loadLocalJson('qk_audio_favorites_v1',[])),[queue,setQueue]=useState<number[]>(()=>loadLocalJson('qk_audio_queue_v1',[])),[repeat,setRepeat]=useState<RepeatMode>('off'),[speed,setSpeed]=useState(1),[sleep,setSleep]=useState(0);
 const [saved,setSaved]=useState<number[]>([]),[task,setTask]=useState<{surah:number;received:number;total:number|null;done:number;count:number}|null>(null),[notice,setNotice]=useState('');
 const [reciterName,setReciterName]=useState(''),[playingId,setPlayingId]=useState(reciterId),[sourceLocal,setSourceLocal]=useState(false);
 const [last,setLast]=useState<{surah:number;id:string;time:number}|null>(()=>loadLocalJson('qk_audio_last_v1',null));
 const [deviceBusy,setDeviceBusy]=useState(false),[deviceFile,setDeviceFile]=useState<{blob:Blob;name:string}|null>(null);
 const [offline,setOffline]=useState(!navigator.onLine);
 const orderRef=useRef(ALL),repeatRef=useRef<RepeatMode>('off'),speedRef=useRef(1),lastSave=useRef(0),activeRef=useRef<{surah:number;id:string}|null>(null);
 const storageId=reciterId==='islam_sobhi'?SYNCED_AUDIO_ID:reciterId;
 const refreshSaved=async()=>{try{const synced=reciterId==='islam_sobhi'?await verifiedSavedSurahs():await listLocalAudioSurahs(storageId);setSaved(synced);}catch{setNotice('تعذر قراءة الملفات المحفوظة.');}};
 useEffect(()=>{void refreshSaved();},[reciterId,open]);
 useEffect(()=>{saveLocalJson('qk_audio_favorites_v1',favorites);},[favorites]);
 useEffect(()=>{saveLocalJson('qk_audio_queue_v1',queue);},[queue]);
 useEffect(()=>{repeatRef.current=repeat;const a=ref.current;if(a)a.loop=repeat==='one';},[repeat]);
 useEffect(()=>{speedRef.current=speed;if(ref.current)ref.current.playbackRate=speed;},[speed]);
 useEffect(()=>{const update=()=>setOffline(!navigator.onLine);window.addEventListener('online',update);window.addEventListener('offline',update);return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update);};},[]);
 const savePosition=()=>{const a=ref.current,v=activeRef.current;if(a&&v){const p={...v,time:Number.isFinite(a.currentTime)?a.currentTime:0};saveLocalJson('qk_audio_last_v1',p);setLast(p);}};
 const pause=()=>{ref.current?.pause();setPlaying(false);savePosition();};
 const stop=()=>{generation.current++;savePosition();const a=ref.current;if(a){a.pause();a.onended=null;a.onerror=null;a.removeAttribute('src');a.load();}if(urlRef.current)URL.revokeObjectURL(urlRef.current);urlRef.current=null;activeRef.current=null;setCurrent(null);setPlaying(false);setLoading(false);setTime(0);setDuration(0);if('mediaSession' in navigator){navigator.mediaSession.playbackState='none';navigator.mediaSession.metadata=null;}};
 const step=(d:number)=>{const v=activeRef.current;if(!v)return;const next=nextTrack(orderRef.current,v.surah,repeatRef.current==='one'?'off':repeatRef.current,d);if(next!==null)void play(next,1,v.id,0,orderRef.current);};
 const seek=(n:number)=>{const a=ref.current;if(a&&Number.isFinite(a.duration)){a.currentTime=Math.max(0,Math.min(a.duration,n));setTime(a.currentTime);}};
 const resume=()=>{const a=ref.current;if(!a)return;window.dispatchEvent(new Event('qk-library-audio-start'));setError('');void a.play().catch(()=>setError('تعذر استئناف الصوت. تحقق من الاتصال أو جرّب الملف المحفوظ.'));};
 const play=async(surah:number,ayah=1,id=reciterId,start=0,order=ALL)=>{
   if(surah<1||surah>114){stop();return;}
   const a=ref.current;if(!a)return;
   const g=++generation.current;window.dispatchEvent(new Event('qk-library-audio-start'));savePosition();a.pause();a.onended=null;a.onerror=null;
   setCurrent(surah);setPlayingId(id);setError('');setPlaying(false);setLoading(true);setTime(start);setDuration(0);order= id==='islam_sobhi'?order.filter(officialAudioAvailable):order;orderRef.current=order;setDeviceFile(null);activeRef.current={surah,id};
   const reciter=reciters.find(r=>r.id===id)??reciters[0];setReciterName(reciter?.name??'إسلام صبحي');
   try{
     a.removeAttribute('src');a.load();
     let local=id==='islam_sobhi'?await localSyncedAudio(surah):await loadLocalAudio(id,surah);
     if(g!==generation.current)return;
     if(urlRef.current)URL.revokeObjectURL(urlRef.current);urlRef.current=null;
     const template=reciter?.surahAudioUrlTemplate??reciter?.audioUrlTemplate;
     const ayahMode=!local&&id!=='islam_sobhi'&&!reciter?.surahAudioUrlTemplate&&!!template&&/\{ayah(?:3)?\}/.test(template);
     const url=local?(urlRef.current=URL.createObjectURL(local)):id==='islam_sobhi'?await verifiedStreamingUrl(surah):ayahMode?template?.replaceAll('{surah3}',String(surah).padStart(3,'0')).replaceAll('{ayah3}',String(ayah).padStart(3,'0')).replaceAll('{surah}',String(surah)).replaceAll('{ayah}',String(ayah)):wholeSurahUrl(reciter,surah);
     if(g!==generation.current)return;
     if(!url||(!local&&!navigator.onLine))throw Error('لا توجد تلاوة محفوظة لهذه السورة. حمّلها أولاً أو اتصل بالإنترنت.');
     setSourceLocal(!!local);
     a.src=url;a.preload='metadata';a.playbackRate=speedRef.current;a.loop=repeatRef.current==='one'&&!ayahMode;
     a.onended=()=>{if(g!==generation.current)return;if(ayahMode&&ayah<(getSurahMeta(surah)?.ayahCount??0)){void play(surah,ayah+1,id,0,order);return;}const next=nextTrack(order,surah,repeatRef.current);if(next!==null)void play(next,1,id,0,order);else stop();};
     a.onloadedmetadata=()=>{if(g!==generation.current)return;setDuration(Number.isFinite(a.duration)?a.duration:0);if(start>0&&Number.isFinite(a.duration))a.currentTime=Math.min(start,Math.max(0,a.duration-1));};
     a.ontimeupdate=()=>{if(g!==generation.current)return;setTime(a.currentTime);if(Date.now()-lastSave.current>5000){lastSave.current=Date.now();savePosition();}if('mediaSession' in navigator&&Number.isFinite(a.duration)&&a.duration>0){try{navigator.mediaSession.setPositionState({duration:a.duration,position:Math.min(a.currentTime,a.duration),playbackRate:a.playbackRate});}catch{}}};
     a.onplay=()=>{if(g!==generation.current)return;setLoading(false);setPlaying(true);if('mediaSession' in navigator)navigator.mediaSession.playbackState='playing';};
     a.onpause=()=>{if(g!==generation.current)return;setPlaying(false);if('mediaSession' in navigator)navigator.mediaSession.playbackState='paused';};
     a.onerror=()=>{if(g!==generation.current)return;setLoading(false);setPlaying(false);setError('تعذر تشغيل التسجيل. تحقق من الاتصال أو نزّل السورة.');};
     if('mediaSession' in navigator){
       navigator.mediaSession.metadata=new MediaMetadata({title:'سورة '+getSurahMeta(surah)?.name,artist:reciter?.name||'إسلام صبحي',album:'القرآن العظيم',artwork:[{src:'/icons/icon-512.png',sizes:'512x512',type:'image/png'}]});
       const handlers:Partial<Record<MediaSessionAction,MediaSessionActionHandler>>={play:resume,pause,stop,previoustrack:()=>step(-1),nexttrack:()=>step(1),seekbackward:()=>seek(a.currentTime-15),seekforward:()=>seek(a.currentTime+15),seekto:e=>{if(e.seekTime!==undefined)seek(e.seekTime);}};
       for(const [action,handler] of Object.entries(handlers)){try{navigator.mediaSession.setActionHandler(action as MediaSessionAction,handler);}catch{}}
     }
     await a.play();if(g===generation.current){setPlaying(true);setLoading(false);}
   }catch(e){if(g===generation.current){setLoading(false);setPlaying(false);setError(e instanceof Error?e.message:'تعذر التشغيل. اضغط تشغيل للمحاولة مجدداً.');}}
 };
 useEffect(()=>{const f=()=>{if(ref.current&&!ref.current.paused)pause();};window.addEventListener('qk-reader-audio-start',f);const keep=()=>savePosition();window.addEventListener('pagehide',keep);return()=>{window.removeEventListener('qk-reader-audio-start',f);window.removeEventListener('pagehide',keep);ref.current?.pause();if(urlRef.current)URL.revokeObjectURL(urlRef.current);if(sleepRef.current)clearTimeout(sleepRef.current);downloadAbort.current?.abort();};},[]);
 const toggle=()=>{if(playing)pause();else if(ref.current?.getAttribute('src'))resume();else if(current)void play(current,1,playingId,time,orderRef.current);else if(last)void play(last.surah,1,last.id,last.time);else void play(1);};
 const chooseSleep=(minutes:number)=>{if(sleepRef.current)clearTimeout(sleepRef.current);setSleep(minutes);if(minutes)sleepRef.current=setTimeout(()=>{pause();setSleep(0);},minutes*60000);};
 const toggleFavorite=(s:number)=>setFavorites(v=>v.includes(s)?v.filter(x=>x!==s):[...v,s]);
 const toggleQueue=(s:number)=>setQueue(v=>v.includes(s)?v.filter(x=>x!==s):[...v,s]);
 const downloadMany=async(numbers:number[])=>{
   if(downloadAbort.current)return;const ctl=new AbortController();downloadAbort.current=ctl;setNotice('');let done=0;const failed:number[]=[];
   try{await navigator.storage?.persist?.().catch(()=>false);for(const s of numbers){if(ctl.signal.aborted)break;setTask({surah:s,received:0,total:null,done,count:numbers.length});try{
    if(reciterId==='islam_sobhi'?await localSyncedAudio(s):await loadLocalAudio(storageId,s)){done++;continue;}
    const progress=(p:{received:number;total:number|null})=>setTask({surah:s,...p,done,count:numbers.length});
    if(reciterId==='islam_sobhi')await downloadSyncedAudio(s,progress,ctl.signal);else{const url=wholeSurahUrl(reciters.find(r=>r.id===reciterId),s);if(!url)throw Error('يتطلب تنزيل هذا القارئ رابط سورة كاملة أو ملفاً محلياً');const b=await fetchAudioBlob(url,progress,ctl.signal);if(ctl.signal.aborted)break;await saveLocalAudio(storageId,s,b);if(!(await loadLocalAudio(storageId,s)))throw Error('تعذر حفظ التسجيل');}
    done++;setSaved(v=>v.includes(s)?v:[...v,s]);
   }catch(e){if(ctl.signal.aborted)break;failed.push(s);if(numbers.length===1)setNotice(e instanceof Error?e.message:'تعذر التنزيل.');}}
   if(ctl.signal.aborted)setNotice('توقف التنزيل · حُفظ '+done+' من '+numbers.length);
   else if(numbers.length>1||!failed.length)setNotice('تم حفظ '+done+' من '+numbers.length+' سورة'+(failed.length?' · تعذر '+failed.length+'، يمكنك إعادة المحاولة.':' للاستخدام دون إنترنت.'));
   }finally{downloadAbort.current=null;setTask(null);void refreshSaved();}
 };
 const available=reciterId==='islam_sobhi'?ALL.filter(officialAudioAvailable):ALL;
 const prepareDeviceFile=async(selected:number)=>{if(deviceBusy)return;setDeviceFile(null);setDeviceBusy(true);setNotice('جاري تجهيز الملف الصوتي…');try{const reciter=reciters.find(r=>r.id===reciterId);const blob=reciterId==='islam_sobhi'?await officialAudioFile(selected):await loadLocalAudio(reciterId,selected)??await fetchAudioBlob(wholeSurahUrl(reciter,selected)??'');setDeviceFile({blob,name:reciterId+'-'+String(selected).padStart(3,'0')+(blob.type.includes('wav')?'.wav':blob.type.includes('ogg')?'.ogg':blob.type.includes('mp4')?'.m4a':'.mp3')});setNotice('الملف جاهز. اضغط حفظ الملف على الجهاز.');}catch(e){setNotice((e as Error).message)}finally{setDeviceBusy(false)}};
 const remove=async(s:number)=>{try{await deleteLocalAudio(storageId,s);if(reciterId==='islam_sobhi')await deleteLocalAudio(reciterId,s);setSaved(v=>v.filter(x=>x!==s));setNotice('حُذف الملف الصوتي المحفوظ.');}catch{setNotice('تعذّر حذف الملف.');}};
 const list=tab==='queue'?queue:tab==='favorite'?favorites:tab==='saved'?saved.slice().sort((a,b)=>a-b):ALL;
 const availableSurahs=list.map(n=>getSurahMeta(n)).filter((s):s is NonNullable<typeof s>=>!!s);const numericFilter=fromArabicDigits(filter.trim());const displayed=/^\d+$/.test(numericFilter)?availableSurahs.filter(s=>s.number===Number(numericFilter)):rankSmart(availableSurahs,filter,s=>s.name+' '+s.number);
 const selected=current??last?.surah??1;
 const title='سورة '+getSurahMeta(selected)?.name;
 const progress=task?.total?Math.min(100,Math.round(task.received/task.total*100)):null;
 const player=<div className="qka-player">
 <div className="qka-player-title"><div className="qka-art"><BookOpen size={33}/></div><div className="qka-track"><small>{loading?'جاري فتح التسجيل':current?sourceLocal?'محفوظة على الجهاز':'الآن تستمع':'استأنف آخر استماع'}</small><h2>{title}</h2><p>{current?reciterName:reciters.find(r=>r.id===last?.id)?.name??reciters.find(r=>r.id===reciterId)?.name??'إسلام صبحي'}</p></div><button className={'qka-icon '+(favorites.includes(selected)?'qka-active':'')} aria-label="المفضلة" onClick={()=>toggleFavorite(selected)}><Heart fill={favorites.includes(selected)?'currentColor':'none'} size={22}/></button></div>
 <div className="qka-progress"><input aria-label="موضع التلاوة" type="range" min={0} max={Math.max(1,duration)} step={0.25} value={Math.min(time,Math.max(1,duration))} onChange={e=>seek(+e.target.value)} disabled={!current||!duration}/><div dir="ltr"><span>{fmt(time)}</span><span>{fmt(duration)}</span></div></div>
 <div className="qka-controls"><button className="qka-icon" onClick={()=>step(-1)} aria-label="السورة السابقة"><SkipBack size={23}/></button><button className="qka-icon" onClick={()=>seek(time-15)} aria-label="رجوع 15 ثانية"><RotateCcw size={21}/></button><button className="qka-play" aria-label={playing?'إيقاف مؤقت':'تشغيل'} disabled={loading} onClick={toggle}>{loading?<LoaderCircle className="animate-spin" size={29}/>:playing?<Pause fill="currentColor" size={29}/>:<Play fill="currentColor" size={29}/>}</button><button className="qka-icon" onClick={()=>seek(time+15)} aria-label="تقديم 15 ثانية"><RotateCw size={21}/></button><button className="qka-icon" onClick={()=>step(1)} aria-label="السورة التالية"><SkipForward size={23}/></button></div>
 <div className="qka-player-options"><button aria-label="إيقاف التلاوة" onClick={stop}><Square size={16}/> إيقاف</button><button onClick={()=>setRepeat(v=>v==='off'?'all':v==='all'?'one':'off')} className={repeat!=='off'?'qka-active':''}>{repeat==='one'?<Repeat1 size={18}/>:<Repeat size={18}/>} {repeat==='one'?'سورة':repeat==='all'?'الكل':'تكرار'}</button><label className="qka-speed">سرعة <select aria-label="سرعة التلاوة" value={speed} onChange={e=>setSpeed(+e.target.value)}>{[.75,1,1.25,1.5,2].map(v=><option key={v} value={v}>{v}×</option>)}</select></label><label className="qka-speed"><Timer size={17}/><select aria-label="مؤقت الإيقاف" value={sleep} onChange={e=>chooseSleep(+e.target.value)}><option value={0}>مؤقت</option>{[15,30,45,60].map(n=><option key={n} value={n}>{n} د</option>)}</select></label><button aria-label="الانتقال للقراءة" onClick={()=>{onClose();onRead(selected);}}><BookOpen size={18}/> قراءة</button></div>
 {error&&<p role="alert" className="qka-error">{error}</p>}</div>;
 return <><audio ref={ref} preload="none" style={{display:'none'}}/>{open?<div className="qka-library" dir="rtl"><header className="qka-header"><button className="qka-icon" aria-label="إغلاق" onClick={onClose}><X size={24}/></button><div><h1>القرآن بالصوت</h1><p>مكتبة التلاوات</p></div><button className="qka-icon" aria-label="إعدادات القراء" onClick={onSettings}><Settings size={22}/></button></header>
 <main className="qka-content"><div className="qka-reciter"><Headphones size={22}/><div><small>القارئ</small><select aria-label="اختر القارئ" value={reciterId} disabled={!!task} onChange={e=>{stop();setDeviceFile(null);onReciter(e.target.value);}}>{reciters.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></div><button className="qka-secondary" onClick={onSettings}>إضافة قارئ</button></div>
 {player}
 <button className="qka-secondary w-full" disabled={!!task||deviceBusy} onClick={()=>void prepareDeviceFile(selected)}><Download size={18}/> {deviceBusy?'جاري تجهيز الملف…':'تنزيل ملف السورة إلى الجهاز'}</button>
 {deviceFile&&<button className="qka-secondary w-full" onClick={()=>downloadBlob(deviceFile.blob,deviceFile.name)}><Download size={18}/> حفظ الملف على الجهاز · {deviceFile.name}</button>}
 {reciterId==='islam_sobhi'&&<details className="qka-notice"><summary className="cursor-pointer font-bold">تدقيق التلاوات: ١٠٩ من ١١٤ سورة · تفاصيل السور الخمس الناقصة</summary><p>لن نستبدل صوت إسلام صبحي بقارئ آخر. وجدنا تسجيلات رسمية منفصلة؛ ليست ملفات MP3 مدققة أو متزامنة مع الآيات.</p><div className="grid gap-2 mt-2">{[37,39,40,45,65].map(n=>{const video=ISLAM_SOBHI_OFFICIAL_VIDEOS[n];return <div key={n} className="flex items-center justify-between gap-2 flex-wrap"><strong>سورة {SURAH_METADATA[n-1]?.name}</strong>{video?<a className="noon-action" href={video.url} target="_blank" rel="noopener noreferrer">{video.complete?'استماع للسورة كاملة (القناة الرسمية)':'استماع لجزء من السورة (القناة الرسمية)'}</a>:<span>لم نجد تسجيلاً كاملاً موثوقاً</span>}</div>})}</div></details>}
 <div className="qka-library-heading"><div><h2>مكتبة السور</h2><p>{offline?<><WifiOff size={14}/> دون إنترنت</>:toArabicDigits(saved.length)+' من '+toArabicDigits(available.length)+' سورة محفوظة'}</p></div><button className="qka-secondary" disabled={!!task||offline} onClick={()=>void downloadMany(available.filter(s=>!saved.includes(s)))}><Download size={17}/> تنزيل الكل</button></div>
 {task&&<div className="qka-download" role="status"><div><strong>تنزيل {getSurahMeta(task.surah)?.name}</strong><button onClick={()=>downloadAbort.current?.abort()} aria-label="إيقاف التنزيل"><X size={18}/></button></div><progress max={100} value={progress??undefined}/><small>{progress===null?(task.received/1048576).toFixed(1)+' MB':progress+'%'} · {task.done} / {task.count}</small></div>}
 {notice&&<p className="qka-notice" role="status">{notice}</p>}
 <div className="qka-search"><Search size={19}/><input type="search" aria-label="البحث عن سورة" value={filter} onChange={e=>setFilter(e.target.value)}/></div>
 <div className="qka-tabs" role="tablist">{([['all','كل السور'],['saved','المحفوظة'],['favorite','المفضلة'],['queue','قائمة التشغيل']] as const).map(([id,label])=><button key={id} role="tab" aria-selected={tab===id} onClick={()=>setTab(id)}>{label}</button>)}</div>
 {tab==='queue'&&queue.length>0&&<button className="qka-secondary qka-queue-play" onClick={()=>void play(queue[0],1,reciterId,0,queue)}><Play size={17}/> تشغيل القائمة ({queue.length})</button>}
 <div className="qka-list">{displayed.length?displayed.map(s=>s&&<div key={s.number} className={'qka-row '+(current===s.number?'qka-current':'')}><button className="qka-row-play" aria-label={'تشغيل سورة '+s.name} onClick={()=>current===s.number?toggle():void play(s.number,1,reciterId,0,tab==='queue'?queue:tab==='saved'?list:tab==='favorite'?list:ALL)}><span className="qka-num">{toArabicDigits(s.number)}</span><span className="qka-row-text"><strong>سورة {s.name}</strong><small>{toArabicDigits(s.ayahCount)} آية {saved.includes(s.number)?' · محفوظة':reciterId==='islam_sobhi'&&!officialAudioAvailable(s.number)?' · غير متوفرة بصوت القارئ المدقّق':''}</small></span>{current===s.number&&playing?<Pause size={17}/>:<Play size={17}/>}</button><button className={'qka-icon '+(favorites.includes(s.number)?'qka-active':'')} aria-label={'مفضلة '+s.name} onClick={()=>toggleFavorite(s.number)}><Heart size={18} fill={favorites.includes(s.number)?'currentColor':'none'}/></button><button className={'qka-icon '+(queue.includes(s.number)?'qka-active':'')} onClick={()=>toggleQueue(s.number)} aria-label={'قائمة التشغيل '+s.name}><ListPlus size={19}/></button>{saved.includes(s.number)?<button className="qka-icon qka-saved" aria-label={'حذف تنزيل '+s.name} onClick={()=>{if(confirm('حذف التلاوة المحفوظة من الجهاز؟'))void remove(s.number);}}>{tab==='saved'?<Trash2 size={18}/>:<CheckCircle2 size={19}/>}</button>:<button className="qka-icon" disabled={!!task||offline||reciterId==='islam_sobhi'&&!officialAudioAvailable(s.number)} aria-label={'تنزيل '+s.name} onClick={()=>void downloadMany([s.number])}>{task?.surah===s.number?<LoaderCircle className="animate-spin" size={18}/>:<Download size={19}/>}</button>}</div>):<div className="qka-empty"><ListMusic size={30}/><p>{filter?'لا توجد نتائج مطابقة':tab==='saved'?'نزّل سورة لتجدها هنا':tab==='favorite'?'أضف السور المفضلة بالقلب':'أضف السور إلى قائمة التشغيل'}</p></div>}</div>
 <DelegationSignature/>
 </main></div>:current!==null&&<div className="qka-mini" dir="rtl"><div className="qka-mini-line"><button className="qka-mini-art" onClick={onOpen} aria-label="فتح مكتبة الصوتيات"><Music2 size={23}/></button><button className="qka-mini-title" onClick={onOpen}><strong>سورة {getSurahMeta(current)?.name}</strong><small>{reciterName} · {sourceLocal?'محفوظة':'استماع'}</small></button><button className="qka-icon" aria-label={playing?'إيقاف مؤقت':'تشغيل'} onClick={toggle}>{playing?<Pause size={23}/>:<Play size={23}/>}</button><button className="qka-icon" aria-label="خيارات التشغيل" onClick={()=>setExpanded(v=>!v)}>{expanded?<ChevronDown size={20}/>:<ChevronUp size={20}/>}</button><button className="qka-icon" aria-label="إيقاف" onClick={stop}><Square size={19}/></button></div>{expanded&&<div className="qka-mini-extra"><input type="range" aria-label="موضع التشغيل" min={0} max={Math.max(1,duration)} value={Math.min(time,Math.max(1,duration))} onChange={e=>seek(+e.target.value)}/><button onClick={()=>step(1)}>التالي</button></div>}<div className="qka-mini-progress" style={{width:(duration?100*time/duration:0)+'%'}}/></div>}</>;
}
