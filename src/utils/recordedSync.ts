import type {QuranVerse} from './quranParser';
import type {WordTimingEntry} from './audioSync';
import {tokenizeAyahWords} from './arabicText';
import {loadLocalAudio,saveLocalAudio} from './offlineStore';

const API='https://api.mp3quran.net/v4/recitations/islam-sobhi/r1/surahs/';
const CACHE='qk-islam-sobhi-recorded-timings-v1';
export const SYNCED_AUDIO_ID='islam_sobhi_mp3quran_r1';
export const RECORDED_SYNC_SOURCE='https://www.mp3quran.net/eng/islam';
type RecordingMeta={surah:number;duration_ms:number|null;timings:string[];files:{original:{url:string}}};
type WordData={surah:number;words:number[][];estimated?:number[];text?:{ayahs:[number,[number,string,string,number][]][]}};
type AyahData={surah:number;ayahs:number[][];complete?:boolean};
type Metadata={url:string;words:WordData|null;ayahs:AyahData|null;estimated:boolean};
const memo=new Map<number,Promise<Metadata>>();
async function jsonData<T>(url:string):Promise<T>{
 const cache=typeof caches!=='undefined'?await caches.open(CACHE).catch(()=>null):null;
 const cached=await cache?.match(url);if(cached){try{return (await cached.json()).data as T;}catch{await cache?.delete(url);}}
 const res=await fetch(url,{signal:AbortSignal.timeout(12000)});if(!res.ok)throw Error('توقيت التسجيل غير متاح');
 const payload=await res.clone().json();if(!payload?.data)throw Error('استجابة التوقيت غير صالحة');
 await cache?.put(url,res).catch(()=>{});return payload.data as T;
}
export async function getRecording(surah:number):Promise<Metadata>{
 if(!Number.isInteger(surah)||surah<1||surah>114)throw Error('رقم السورة غير صالح');
 const old=memo.get(surah);if(old)return old;
 const pending=(async()=>{
  const m=await jsonData<RecordingMeta>(API+surah);
  if(m.surah!==surah||!m.files?.original?.url)throw Error('ملف التسجيل غير متاح');
  const url=new URL(m.files.original.url);
  if(url.protocol!=='https:'||!/(^|\.)mp3quran\.net$/.test(url.hostname)||url.pathname!==new URL(officialSyncedUrl(surah)).pathname)throw Error('مصدر صوت غير معتمد');
  const [words,ayahs]=await Promise.all([m.timings?.includes('word')?jsonData<WordData>(API+surah+'/word-timings?include=text').catch(()=>null):null,m.timings?.includes('ayah')?jsonData<AyahData>(API+surah+'/ayah-timings').catch(()=>null):null]);
  const wordData=words?.surah===surah&&Array.isArray(words.words)?words:null;
  const ayahData=ayahs?.surah===surah&&Array.isArray(ayahs.ayahs)?ayahs:null;
  return {url:url.href,words:wordData,ayahs:ayahData,estimated:!!wordData?.estimated?.length};
 })();memo.set(surah,pending);
 try{const result=await pending;if(!result.words&&!result.ayahs)memo.delete(surah);return result;}catch(e){memo.delete(surah);throw e;}
}
function validTimes(start:number,end:number){return Number.isFinite(start)&&Number.isFinite(end)&&start>=0&&end>start;}
/** Word positions follow the source edition; standalone punctuation is not a spoken word. Never invent timestamps. */
export function makeRecordedTimeline(verses:QuranVerse[],metadata:Pick<Metadata,'words'|'ayahs'>):{words:WordTimingEntry[];ayahs:WordTimingEntry[]}{
 const byAyah=new Map(verses.map(v=>[v.ayah,v]));
 const sourceText=new Map(metadata.words?.text?.ayahs??[]);
 const words:WordTimingEntry[]=[];const ayahs:WordTimingEntry[]=[];
 for(const r of metadata.ayahs?.ayahs??[]){
  if(!Array.isArray(r)||r.length<3)continue;const [a,start,end]=r;const v=byAyah.get(a);if(!v||!validTimes(start,end))continue;
  ayahs.push({verseId:v.id,surah:v.surah,ayah:a,wordIndex:-1,word:'',startSec:start/1000,endSec:end/1000,weight:0});
 }
 for(const row of metadata.words?.words??[]){
  if(!Array.isArray(row)||row.length<5)continue;const [a,position,start,end]=row;
  const v=byAyah.get(a);if(!v||!Number.isInteger(position)||position<1||!validTimes(start,end))continue;
  const tokens=tokenizeAyahWords(v.text).filter(t=>!t.isStandaloneWaqf),source=sourceText.get(a);
  // An edition with different word divisions cannot be highlighted word by word safely.
  if(!source||source.length!==tokens.length||!tokens[position-1])continue;
  const tok=tokens[position-1];
  words.push({verseId:v.id,surah:v.surah,ayah:a,wordIndex:tok.wordIndex,word:tok.word,startSec:start/1000,endSec:end/1000,weight:0});
 }
 words.sort((a,b)=>a.startSec-b.startSec);ayahs.sort((a,b)=>a.startSec-b.startSec);
 return {words,ayahs};
}
/** Lookup by audio time only, preserving repeat occurrences and returning null over silence.
 * Overlapping entries (idgham) choose the latest started, still sounding word. */
export function recordedAtTime(entries:WordTimingEntry[],sec:number):WordTimingEntry|null{
 let l=0,h=entries.length;while(l<h){const m=(l+h)>>>1;if(entries[m].startSec<=sec)l=m+1;else h=m;}
 for(let i=l-1;i>=0;i--){const item=entries[i];if(item.startSec<=sec&&sec<item.endSec)return item;if(sec-item.startSec>60)break;}
 return null;
}
export function recordedSeek(timeline:{words:WordTimingEntry[];ayahs:WordTimingEntry[]},ayah:number,wordIndex?:number):number|null{
 const w=wordIndex!==undefined?timeline.words.find(t=>t.ayah===ayah&&t.wordIndex===wordIndex):undefined;
 return w?.startSec??timeline.ayahs.find(t=>t.ayah===ayah)?.startSec??timeline.words.find(t=>t.ayah===ayah)?.startSec??null;
}
/** Exact clip boundaries only: no fallback from a selected word to its entire verse.
 * If ayah timing is missing, all spoken word indices must be covered. */
export function recordedSelectionBounds(timeline:{words:WordTimingEntry[];ayahs:WordTimingEntry[]},verses:QuranVerse[],start:{ayah:number;wordIndex?:number},end:{ayah:number;wordIndex?:number}){
 const entries=(point:{ayah:number;wordIndex?:number},edge:"start"|"end")=>{
  if(point.wordIndex!==undefined)return timeline.words.filter(t=>t.ayah===point.ayah&&t.wordIndex===point.wordIndex);
  const explicit=timeline.ayahs.filter(t=>t.ayah===point.ayah);if(explicit.length)return explicit;
  const v=verses.find(x=>x.ayah===point.ayah);if(!v)return [];
  const expected=tokenizeAyahWords(v.text).filter(t=>!t.isStandaloneWaqf).map(t=>t.wordIndex);
  const words=timeline.words.filter(t=>t.ayah===point.ayah);
  return expected.length&&expected.every(i=>words.some(w=>w.wordIndex===i))?words.filter(w=>w.wordIndex===(edge==="start"?expected[0]:expected[expected.length-1])):[];
 };
 const first=entries(start,"start"),last=entries(end,"end");if(!first.length||!last.length)return null;
 const from=Math.min(...first.map(t=>t.startSec));
 // Select the first completed occurrence, not a later repeated word that
 // would make the clip include unrelated words between the repetitions.
 const ends=last.filter(t=>t.endSec>from).map(t=>t.endSec);
 const to=ends.length?Math.min(...ends):NaN;
 return Number.isFinite(to)&&to>from?{start:from,end:to}:null;
}
export function officialSyncedUrl(surah:number){
 if(!Number.isInteger(surah)||surah<1||surah>114)throw Error('رقم السورة غير صالح');
 return 'https://cdn.mp3quran.net/audio/islam-sobhi/r1/'+String(surah).padStart(3,'0')+'.mp3';
}
export type AudioDownloadProgress={received:number;total:number|null};
export async function fetchAudioBlob(url:string,onProgress?:(p:AudioDownloadProgress)=>void,signal?:AbortSignal){
 const res=await fetch(url,{signal});if(!res.ok)throw Error('تعذّر تنزيل التسجيل: '+res.status);
 const mime=res.headers.get('content-type')||'';
 if(mime.includes('text/')||mime.includes('json'))throw Error('المصدر لم يرسل ملفاً صوتياً');
 const declared=Number(res.headers.get('content-length'));const total=declared>0?declared:null;
 let received=0;const chunks:Uint8Array[]=[];
 if(res.body){const reader=res.body.getReader();try{while(true){const x=await reader.read();if(x.done)break;received+=x.value.length;chunks.push(x.value);onProgress?.({received,total});}}finally{reader.releaseLock();}}
 else{const b=await res.arrayBuffer();received=b.byteLength;chunks.push(new Uint8Array(b));onProgress?.({received,total});}
 if(received<1024)throw Error('ملف الصوت ناقص أو غير صالح');
 const b=new Blob(chunks.map(c=>c.slice().buffer as ArrayBuffer),{type:mime.startsWith('audio/')?mime:'audio/mpeg'});
 const h=new Uint8Array(await b.slice(0,16).arrayBuffer());
 const mp3=(h[0]===73&&h[1]===68&&h[2]===51)||(h[0]===255&&(h[1]&224)===224);
 const other=(h[0]===79&&h[1]===103&&h[2]===103)||(h[0]===82&&h[1]===73&&h[2]===70&&h[3]===70)||(h[4]===102&&h[5]===116&&h[6]===121&&h[7]===112);
 if(!mp3&&!other)throw Error('تعذّر التحقق من صيغة الملف الصوتي');
 return b;
}
export async function downloadSyncedAudio(surah:number,onProgress?:(p:AudioDownloadProgress)=>void,signal?:AbortSignal){
 // Audio comes from the same published recording series even when its timing endpoint is temporarily unavailable.
 const timing=getRecording(surah).catch(()=>null);
 const b=await fetchAudioBlob(officialSyncedUrl(surah),onProgress,signal);
 if(signal?.aborted)throw new DOMException('أُلغي التنزيل','AbortError');
 await saveLocalAudio(SYNCED_AUDIO_ID,surah,b);
 const saved=await localSyncedAudio(surah);if(!saved||saved.size!==b.size)throw Error('تعذر التحقق من حفظ الملف على الجهاز');
 void timing;
}

export async function localSyncedAudio(surah:number){return loadLocalAudio(SYNCED_AUDIO_ID,surah);}
