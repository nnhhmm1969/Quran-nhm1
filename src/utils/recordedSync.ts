import type {QuranVerse} from './quranParser';
import type {WordTimingEntry} from './audioSync';
import {tokenizeAyahWords} from './arabicText';
import {loadLocalAudio,saveLocalAudio,listLocalAudioSurahs} from './offlineStore';
import AUDIT from '../data/islamSobhiAudit.json';

export const API='https://api.mp3quran.net/v4/recitations/islam-sobhi/r1/surahs/';
const CACHE='qk-islam-sobhi-audited-timings-2026-12-30';
export const SYNCED_AUDIO_ID='islam_sobhi_mp3quran_r1';
export const RECORDED_SYNC_SOURCE='https://www.mp3quran.net/eng/islam';
type WordData={surah:number;words:number[][];estimated?:number[];text?:{ayahs:[number,[number,string,string,number][]][]}};
type AyahData={surah:number;ayahs:number[][];complete?:boolean};
type Metadata={url:string;words:WordData|null;ayahs:AyahData|null;estimated:boolean};
export type AuditedSurah={status:'timed';ayahCount:number;url:string;bytes:number;headBytes:number;sha256Head:string;artist:string;ayahs:number[][];wordChunk:number;durationSec:number;completeFileChecked:boolean}|{status:'unavailable';ayahCount:number;reason:string;alternativeSource:string;alternativeListing:string};
const audit=AUDIT.surahs as Record<string,AuditedSurah>;
export const officialAudioAudit=(surah:number):AuditedSurah|undefined=>audit[String(surah)];
export const officialAudioAvailable=(surah:number)=>officialAudioAudit(surah)?.status==='timed';
export const AUDITED_AYAH_COUNT=Object.values(audit).reduce((n,s)=>n+(s.status==='timed'?s.ayahCount:0),0);
export const AUDITED_SURAH_COUNT=Object.values(audit).filter(s=>s.status==='timed').length;
export function requireAuditedSurah(surah:number){
 const data=officialAudioAudit(surah);if(data?.status!=='timed')throw Error('لا يوجد تسجيل مُدقّق لإسلام صبحي لهذه السورة. المصدر الرسمي يحوّل إلى قارئ آخر؛ رُفض التشغيل.');
 return data;
}
/** Only the exact recording and chapter, never redirects to another reciter. */
export function matchesRecordingUrl(url:string,surah:number){
 try{const a=requireAuditedSurah(surah),u=new URL(url);return u.protocol==='https:'&&u.origin===new URL(a.url).origin&&u.pathname===new URL(a.url).pathname;}catch{return false;}
}
const memo=new Map<number,Promise<Metadata>>();
const chunkMemo=new Map<number,Promise<Record<string,WordData>>>();
async function loadWordChunk(n:number){
 let p=chunkMemo.get(n);if(p)return p;
 p=(async()=>{
  const url='/preview-data/audio-timings/islam-sobhi-'+n+'.json';
  const cache=typeof caches!=='undefined'?await caches.open(CACHE).catch(()=>null):null;
  const old=await cache?.match(url);if(old){try{return await old.json() as Record<string,WordData>}catch{await cache?.delete(url)}}
  const res=await fetch(url,{signal:AbortSignal.timeout(12000)});if(!res.ok)throw Error('تعذر تحميل توقيت الكلمات');
  const data=await res.clone().json() as Record<string,WordData>;await cache?.put(url,res).catch(()=>{});return data;
 })();chunkMemo.set(n,p);try{return await p;}catch(e){chunkMemo.delete(n);throw e}
}
export async function getRecording(surah:number):Promise<Metadata>{
 const a=requireAuditedSurah(surah),old=memo.get(surah);if(old)return old;
 const pending=(async()=>{const words=await loadWordChunk(a.wordChunk).then(x=>x[String(surah)]).catch(()=>null);
  const validWords=words?.surah===surah&&Array.isArray(words.words)?words:null;
  return {url:a.url,words:validWords,ayahs:{surah,ayahs:a.ayahs,complete:true},estimated:!!validWords?.estimated?.length};
 })();memo.set(surah,pending);try{const result=await pending;if(!result.words)memo.delete(surah);return result;}catch(e){memo.delete(surah);throw e;}
}
export function getAuditedAyahTiming(surah:number):AyahData{const a=requireAuditedSurah(surah);return {surah,ayahs:a.ayahs,complete:true}}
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
export function officialSyncedUrl(surah:number){return requireAuditedSurah(surah).url}
const checkedRemote=new Map<number,Promise<string>>();
const hex=async(bytes:ArrayBuffer)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
export async function verifyOfficialAudioBlob(surah:number,blob:Blob){
 const a=requireAuditedSurah(surah);
 if(blob.size!==a.bytes)return false;
 return await hex(await blob.slice(0,a.headBytes).arrayBuffer())===a.sha256Head;
}
/** Range request verifies the response destination and audited fingerprint before streaming. */
export async function verifiedStreamingUrl(surah:number){
 const a=requireAuditedSurah(surah);const old=checkedRemote.get(surah);if(old)return old;
 const p=(async()=>{const r=await fetch(a.url,{headers:{Range:'bytes=0-'+(a.headBytes-1)},signal:AbortSignal.timeout(15000)});
  if(!r.ok||!matchesRecordingUrl(r.url,surah))throw Error('أُوقف الصوت: رابط التسجيل تحوّل إلى قارئ أو ملف غير مدقّق.');
  const reader=r.body?.getReader();if(!reader)throw Error('تعذر التحقق من بصمة التسجيل.');
  const head=new Uint8Array(a.headBytes);let offset=0;try{while(offset<head.length){const x=await reader.read();if(x.done)break;const segment=x.value.subarray(0,head.length-offset);head.set(segment,offset);offset+=segment.length;}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  if(offset!==head.length||await hex(head.buffer)!==a.sha256Head)throw Error('تغيّر ملف التسجيل؛ يلزم إعادة تدقيقه قبل التشغيل.');
  return a.url;
 })();checkedRemote.set(surah,p);try{return await p;}catch(e){checkedRemote.delete(surah);throw e;}
}
export type AudioDownloadProgress={received:number;total:number|null};
export async function fetchAudioBlob(url:string,onProgress?:(p:AudioDownloadProgress)=>void,signal?:AbortSignal,expectedSurah?:number){
 const res=await fetch(url,{signal});if(!res.ok)throw Error('تعذّر تنزيل التسجيل: '+res.status);
 if(expectedSurah!==undefined&&!matchesRecordingUrl(res.url,expectedSurah))throw Error('رُفض تحويل التنزيل إلى تسجيل غير مدقّق.');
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
 if(total!==null&&received!==total)throw Error('ملف التنزيل غير مكتمل.');
 if(expectedSurah!==undefined&&!(await verifyOfficialAudioBlob(expectedSurah,b)))throw Error('لم يطابق الملف بصمة تسجيل إسلام صبحي المدقّق.');
 return b;
}
export async function fetchOfficialAudio(surah:number,onProgress?:(p:AudioDownloadProgress)=>void,signal?:AbortSignal){
 const a=requireAuditedSurah(surah);
 return fetchAudioBlob(a.url,onProgress,signal,surah);
}
export async function downloadSyncedAudio(surah:number,onProgress?:(p:AudioDownloadProgress)=>void,signal?:AbortSignal){
 const timing=getRecording(surah).catch(()=>null);const b=await fetchOfficialAudio(surah,onProgress,signal);
 if(signal?.aborted)throw new DOMException('أُلغي التنزيل','AbortError');
 await saveLocalAudio(SYNCED_AUDIO_ID,surah,b);
 const saved=await localSyncedAudio(surah);if(!saved||saved.size!==b.size)throw Error('تعذر التحقق من حفظ الملف على الجهاز');
 await timing;
}
export async function localSyncedAudio(surah:number){
 if(!officialAudioAvailable(surah))return null;
 const blob=await loadLocalAudio(SYNCED_AUDIO_ID,surah);
 return blob&&await verifyOfficialAudioBlob(surah,blob)?blob:null;
}
export async function verifiedSavedSurahs(){
 const list=await listLocalAudioSurahs(SYNCED_AUDIO_ID);const safe:number[]=[];
 for(const n of list)if(await localSyncedAudio(n))safe.push(n);return safe;
}
