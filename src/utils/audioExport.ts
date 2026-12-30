import {API,fetchOfficialAudio,localSyncedAudio,getRecording,makeRecordedTimeline,recordedSelectionBounds,requireAuditedSurah,getAuditedAyahTiming} from './recordedSync';
import type {QuranVerse} from './quranParser';
/** Scan complete MPEG Layer III frames, never label arbitrary bytes as MP3. */
export function extractMp3Frames(bytes:Uint8Array,start:number,end:number):Uint8Array{
 if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start)throw Error('حدود الصوت غير صالحة.');
 let offset=0;if(bytes[0]===73&&bytes[1]===68&&bytes[2]===51){offset=10+((bytes[6]&127)<<21)+((bytes[7]&127)<<14)+((bytes[8]&127)<<7)+(bytes[9]&127);if(bytes[5]&16)offset+=10;}
 let time=0,from=-1,to=-1,count=0;
 const rates=[44100,48000,32000];
 const high=[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320,0],low=[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160,0];
 while(offset+4<=bytes.length){
  const b=bytes[offset+1],c=bytes[offset+2],version=(b>>3)&3,layer=(b>>1)&3,rate=(c>>2)&3;
  if(bytes[offset]!==255||(b&224)!==224||version===1||layer!==1||rate===3){if(count===0){offset++;continue;}break;}
  const hz=rates[rate]/(version===3?1:version===2?2:4),bitrate=(version===3?high:low)[c>>4];
  if(!bitrate)break;
  const len=Math.floor((version===3?144000:72000)*bitrate/hz)+((c>>1)&1),duration=(version===3?1152:576)/hz;
  if(len<4||offset+len>bytes.length)break;
  if(time+duration>start&&time<end){if(from<0)from=offset;to=offset+len;}
  count++;time+=duration;offset+=len;
  if(time>=end)break;
 }
 if(count<2||from<0||to<=from||time<end-.06)throw Error('ملف MP3 لا يطابق حدود الآيات المطلوبة.');
 return bytes.slice(from,to);
}
export async function mp3ToWav(mp3:Blob):Promise<Blob>{
 const C=window.AudioContext??(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
 if(!C)throw Error('تحويل WAV غير مدعوم في هذا الجهاز.');
 const ctx=new C();try{
  const decoded=await ctx.decodeAudioData(await mp3.arrayBuffer());const channels=decoded.numberOfChannels,frames=decoded.length;
  const data=new ArrayBuffer(44+frames*channels*2),v=new DataView(data);
  const str=(n:number,s:string)=>{for(let i=0;i<s.length;i++)v.setUint8(n+i,s.charCodeAt(i));};
  str(0,'RIFF');v.setUint32(4,data.byteLength-8,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,channels,true);v.setUint32(24,decoded.sampleRate,true);v.setUint32(28,decoded.sampleRate*channels*2,true);v.setUint16(32,channels*2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,data.byteLength-44,true);
  const samples=Array.from({length:channels},(_,i)=>decoded.getChannelData(i));let offset=44;
  for(let i=0;i<frames;i++)for(let ch=0;ch<channels;ch++){const n=Math.max(-1,Math.min(1,samples[ch][i]));v.setInt16(offset,n<0?n*32768:n*32767,true);offset+=2;}
  return new Blob([data],{type:'audio/wav'});
 }finally{await ctx.close().catch(()=>{});}
}
export async function officialAudioFile(surah:number){return await localSyncedAudio(surah)??await fetchOfficialAudio(surah);}
const pause=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms));
/** Official clip endpoint may queue a render (HTTP 202). Only accept audio from
 * the exact Islam Sobhi recitation/Surah clip namespace. */
export async function fetchOfficialAyahClip(surah:number,first:number,last:number){
 const a=requireAuditedSurah(surah);
 if(!Number.isInteger(first)||!Number.isInteger(last)||first<1||last<first||last>a.ayahCount)throw Error('أرقام الآيات غير صالحة.');
 const range=String(first)+(last===first?'':'-'+last);const url=API+surah+'/clip?ayah='+range;
 for(let i=0;i<9;i++){
  const res=await fetch(url,{signal:AbortSignal.timeout(90000)});
  if(res.status===202){const delay=Math.max(1,Math.min(10,Number(res.headers.get('Retry-After'))||5));await pause(delay*1000);continue;}
  if(!res.ok)throw Error('تعذر إنشاء المقطع من المصدر، رمز '+res.status);
  const target=new URL(res.url),prefix='/clips/206/'+String(surah).padStart(3,'0')+'/';
  if(target.protocol!=='https:'||!(target.hostname==='cdn.mp3quran.net'&&target.pathname.startsWith(prefix+range+'.')||target.hostname==='api.mp3quran.net'&&target.pathname===new URL(url).pathname&&target.searchParams.get('ayah')===range))throw Error('مسار المقطع لا يطابق تسجيل إسلام صبحي.');
  if(!res.headers.get('content-type')?.includes('audio/'))throw Error('المصدر لم يرجع ملفًا صوتيًا.');
  const bytes=await res.arrayBuffer(),head=new Uint8Array(bytes.slice(0,3));const length=Number(res.headers.get('content-length'));
  if(bytes.byteLength<256||length>0&&length!==bytes.byteLength||!(head[0]===73&&head[1]===68&&head[2]===51||head[0]===255&&(head[1]&224)===224))throw Error('المقطع الصوتي ناقص أو غير صالح.');
  return new Blob([bytes],{type:'audio/mpeg'});
 }
 throw Error('المصدر لم يكمل تجهيز المقطع بعد. جرّب لاحقًا.');
}
export async function exportAyahAudio(verses:QuranVerse[],surah:number,first:number,last:number,format:'mp3'|'wav'){
 const vs=verses.filter(v=>v.surah===surah);
 // Full-ayah timing is available bundled and does not depend on word timing or network.
 const timing=makeRecordedTimeline(vs,{ayahs:getAuditedAyahTiming(surah),words:null});
 const bounds=recordedSelectionBounds(timing,vs,{ayah:first},{ayah:last});
 if(!bounds)throw Error('لا تتوفر حدود صوتية موثقة للآيات '+first+'–'+last+' في هذه السورة.');
 let mp3:Blob|null=null;
 // Server-created clip retains valid MP3 frame reservoirs and avoids fetching a full long surah.
 if(navigator.onLine){try{mp3=await fetchOfficialAyahClip(surah,first,last)}catch{ /* fall back to verified complete source */ }}
 if(!mp3){
  const source=await localSyncedAudio(surah)??(navigator.onLine?await fetchOfficialAudio(surah):null);if(!source)throw Error('نزّل السورة الموثقة أولًا لاستخراج المقطع دون إنترنت.');
  const clipped=extractMp3Frames(new Uint8Array(await source.arrayBuffer()),bounds.start,bounds.end);
  mp3=new Blob([clipped.slice().buffer as ArrayBuffer],{type:'audio/mpeg'});
 }
 return format==='wav'?mp3ToWav(mp3):mp3;
}
