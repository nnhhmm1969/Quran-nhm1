import {stripDiacriticsForSearch,tokenizeAyahWords} from './arabicText';
import type {QuranVerse} from './quranParser';
export type Rating='again'|'hard'|'good'|'easy';
export interface Review {due:number; days:number; attempts:number; lapses:number; rating:Rating}
export interface HifzData {version:1; entries:Record<string,Review>; days:Record<string,{ids:string[];seconds:number}>}
export const HIFZ_KEY='qk_hifz_v1';
export const emptyHifz=():HifzData=>({version:1,entries:{},days:{}});
export const dayKey=(date=new Date())=>[date.getFullYear(),date.getMonth()+1,date.getDate()].join('-');
export function parseHifz(value:unknown):HifzData {
 const x=value as HifzData;
 if(!x||x.version!==1||!x.entries||!x.days||typeof x.entries!=='object'||typeof x.days!=='object'||Array.isArray(x.entries)||Array.isArray(x.days))throw Error('نسخة الحفظ غير صالحة');
 const clean=emptyHifz();
 for(const [k,e] of Object.entries(x.entries)){if(!/^\d{1,3}:\d{1,3}$/.test(k)||!e||![e.due,e.days,e.attempts,e.lapses].every(n=>Number.isFinite(n)&&n>=0)||!['again','hard','good','easy'].includes(e.rating))throw Error('بيانات مراجعة غير صالحة');clean.entries[k]=e;}
 for(const [k,d] of Object.entries(x.days)){if(!/^\d{4}-\d{1,2}-\d{1,2}$/.test(k)||!d||!Array.isArray(d.ids)||!d.ids.every(id=>typeof id==='string'&&/^\d{1,3}:\d{1,3}$/.test(id))||!Number.isFinite(d.seconds)||d.seconds<0)throw Error('سجل غير صالح');clean.days[k]={ids:[...new Set(d.ids)],seconds:d.seconds};}
 return clean;
}
export function loadHifz():HifzData{try{const raw=localStorage.getItem(HIFZ_KEY);return raw?parseHifz(JSON.parse(raw)):emptyHifz();}catch{return emptyHifz();}}
export function rateVerse(data:HifzData,id:string,rating:Rating,seconds:number,now=Date.now()):HifzData {
 const prev=data.entries[id], old=prev?.days??0;
 const days=rating==='again'?0:rating==='hard'?1:rating==='good'?Math.max(2,Math.round(old*2)):Math.max(4,Math.round(old*2.7));
 const entry:Review={due:now+(rating==='again'?10*60*1000:Math.min(180,days)*86400000),days:Math.min(180,days),attempts:(prev?.attempts??0)+1,lapses:(prev?.lapses??0)+(rating==='again'?1:0),rating};
 const key=dayKey(new Date(now)),day=data.days[key]??{ids:[],seconds:0};
 return {...data,entries:{...data.entries,[id]:entry},days:{...data.days,[key]:{ids:[...new Set([...day.ids,id])],seconds:day.seconds+Math.max(0,Math.min(600,Math.round(seconds)))}}};
}
export function dueVerses(verses:QuranVerse[],data:HifzData,now=Date.now()){return verses.filter(v=>data.entries[v.id]&&data.entries[v.id].due<=now).sort((a,b)=>data.entries[a.id].due-data.entries[b.id].due);}
export function dailyQueue(verses:QuranVerse[],data:HifzData,start:number,goal:number,now=Date.now()){
 const due=dueVerses(verses,data,now),today=new Set(data.days[dayKey(new Date(now))]?.ids??[]);
 const remaining=Math.max(0,goal-today.size);const review=due.filter(v=>!today.has(v.id)).slice(0,remaining);
 const fresh=verses.slice(Math.max(0,start)).filter(v=>!data.entries[v.id]&&!today.has(v.id)).slice(0,Math.max(0,remaining-review.length));
 return [...review,...fresh];
}
export function streak(data:HifzData,now=new Date()){
 const cursor=new Date(now);if(!data.days[dayKey(cursor)]?.ids.length)cursor.setDate(cursor.getDate()-1);
 let n=0;while(data.days[dayKey(cursor)]?.ids.length){n++;cursor.setDate(cursor.getDate()-1);}return n;
}
// Recognition is a conservative navigation aid only; original displayed text never changes.
function speechWords(t:string){return stripDiacriticsForSearch(t).replace(/[^\u0621-\u063A\u0641-\u064A\s]/gu,' ').split(/\s+/).filter(Boolean);}
export function spokenPrefix(text:string,transcript:string):number{
 const expected=tokenizeAyahWords(text);const heard=speechWords(transcript);if(!heard.length)return 0;let h=0,count=0;
 for(const tok of expected){const normalized=speechWords(tok.word);if(normalized.length===0){count++;continue;}if(normalized.some((w,i)=>heard[h+i]!==w))break;h+=normalized.length;count++;}
 return count;
}

// Approximate word comparison, not phonetic or tajweed assessment. The Quran
// string is never mutated. Bound input and compare sequence, including repeats.
export type RecitationDifference={kind:'match'|'changed'|'missing'|'extra';repeated?:boolean;expected?:string;heard?:string};
export function compareRecitation(text:string,transcript:string):RecitationDifference[]{
 const expected=tokenizeAyahWords(text).flatMap(t=>speechWords(t.word).map(w=>({normalized:w,label:t.word})));
 const heard=speechWords(transcript);
 if(heard.length>1000||transcript.length>14000||expected.length>350)throw Error('النص طويل جدًا للمقارنة بآية واحدة.');
 const n=expected.length,m=heard.length;
 const d=Array.from({length:n+1},()=>new Uint16Array(m+1));
 for(let i=0;i<=n;i++)d[i][0]=i;
 for(let j=0;j<=m;j++)d[0][j]=j;
 for(let i=1;i<=n;i++)for(let j=1;j<=m;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(expected[i-1].normalized===heard[j-1]?0:1));
 const out:RecitationDifference[]=[];let i=n,j=m;
 while(i||j){
  if(i&&j&&expected[i-1].normalized===heard[j-1]&&d[i][j]===d[i-1][j-1]){out.push({kind:'match',expected:expected[--i].label,heard:heard[--j]});}
  else if(i&&j&&d[i][j]===d[i-1][j-1]+1){out.push({kind:'changed',expected:expected[--i].label,heard:heard[--j]});}
  else if(i&&d[i][j]===d[i-1][j]+1){out.push({kind:'missing',expected:expected[--i].label});}
  else{out.push({kind:'extra',heard:heard[--j]});}
 }
 const aligned=out.reverse();
 return aligned.map((r,i)=>r.kind==='extra'&&r.heard&&(aligned[i-1]?.heard===r.heard||aligned[i+1]?.heard===r.heard)?{...r,repeated:true}:r);
}

// Do not choose the result that most resembles the expected verse. Only the
// recognizer's primary final hypothesis, after a speech event, is eligible.
export function confirmedRecitation(results:ArrayLike<{isFinal?:boolean;0?:{transcript?:string;confidence?:number}}>,speechDetected:boolean):string{
 if(!speechDetected)return '';
 return Array.from(results).filter(r=>r.isFinal===true).map(r=>{
  const a=r[0];if(!a||typeof a.transcript!=='string')return '';
  // Some browser engines report zero when confidence is unavailable.
  if(typeof a.confidence==='number'&&a.confidence>0&&a.confidence<.45)return '';
  return speechWords(a.transcript).length?a.transcript.trim():'';
 }).filter(Boolean).join(' ');
}

type SpeechResult={isFinal?:boolean;0?:{transcript?:string;confidence?:number}};
/** A result is eligible only for the current, recent speech event. Handle only
 * new final indices, not the whole cumulative result array on every callback.
 * Reject ambiguous chunks instead of silently skipping them and joining later
 * words to the matched prefix. No timer, speech-start event or mic-ready event
 * reveals words by itself. */
export function createRecitationGate(graceMs=4500){
 let active=false,lastEnd=-Infinity,graceConsumed=false,seen=0,parts:string[]=[],uncertain=false;
 return {
  speechStart(){active=true;graceConsumed=false;},
  speechEnd(now:number){active=false;lastEnd=now;graceConsumed=false;},
  result(results:ArrayLike<SpeechResult>,resultIndex:number,now:number){
   const eligible=active||(!graceConsumed&&now-lastEnd>=0&&now-lastEnd<=graceMs);
   const fresh:string[]=[];let examined=false;
   const from=Math.max(seen,Math.max(0,Math.floor(resultIndex||0)));
   for(let i=from;i<results.length;i++){
    const r=results[i];if(!r?.isFinal)break;seen=i+1;
    if(!eligible)continue;
    examined=true;const t=confirmedRecitation([r],true);
    if(!t){uncertain=true;break;}fresh.push(t);
   }
   if(!active&&examined)graceConsumed=true;
   if(!eligible||!examined)return {changed:false,transcript:parts.join(' '),uncertain};
   if(!uncertain)parts.push(...fresh);
   return {changed:!uncertain&&fresh.length>0,transcript:parts.join(' '),uncertain};
  }
 };
}
