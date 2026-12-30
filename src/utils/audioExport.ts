import {fetchAudioBlob,officialSyncedUrl,localSyncedAudio,getRecording,makeRecordedTimeline,recordedSelectionBounds} from './recordedSync';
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
export async function officialAudioFile(surah:number){return await localSyncedAudio(surah)??await fetchAudioBlob(officialSyncedUrl(surah));}
export async function exportAyahAudio(verses:QuranVerse[],surah:number,first:number,last:number,format:'mp3'|'wav'){
 const vs=verses.filter(v=>v.surah===surah);
 const meta=await getRecording(surah),timing=makeRecordedTimeline(vs,meta);
 const bounds=recordedSelectionBounds(timing,vs,{ayah:first},{ayah:last});
 if(!bounds)throw Error('لا تتوفر حدود صوتية موثقة للآيات '+first+'–'+last+' في هذه السورة.');
 const source=await officialAudioFile(surah);
 const clipped=extractMp3Frames(new Uint8Array(await source.arrayBuffer()),bounds.start,bounds.end);
 const mp3=new Blob([clipped.slice().buffer as ArrayBuffer],{type:'audio/mpeg'});
 return format==='wav'?mp3ToWav(mp3):mp3;
}
