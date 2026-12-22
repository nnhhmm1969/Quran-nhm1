import {segmentArabicWordLetters} from './arabicText';
import {parseTajweedSource,TAJWEED_RULES,type TajweedSegment} from './tajweedSource';
import type {QuranVerse} from './quranParser';

export type TajweedDataset=Record<string,TajweedSegment[]>;
export function localTajweed(word:string):TajweedSegment[]{
 // An explicitly written shadda on noon/meem denotes ghunnah. Do not
 // guess unstated rules, stop-dependent sounds, or marks absent in this edition.
 const result:TajweedSegment[]=[];
 for(const text of segmentArabicWordLetters(word)){
  const rule=/^[نم]/u.test(text)&&text.includes('\u0651')?'ghunnah':undefined;
  const last=result.at(-1);
  if(last&&last.rule===rule)last.text+=text;
  else result.push({text,...(rule?{rule}:{})});
 }
 return result;
}
export function exactTajweedWords(segments:TajweedSegment[],approved:string):TajweedSegment[][]|null{
 if(segments.map(s=>s.text).join('')!==approved)return null;
 const words:TajweedSegment[][]=[];let current:TajweedSegment[]=[];
 for(const segment of segments){
  if(typeof segment.text!=='string'||(segment.rule&&!TAJWEED_RULES.has(segment.rule)))return null;
  for(const chunk of segment.text.split(/(\s+)/u)){
   if(!chunk)continue;
   if(/^\s+$/u.test(chunk)){if(current.length){words.push(current);current=[];}continue;}
   current.push({text:chunk,...(segment.rule?{rule:segment.rule}:{})});
  }
 }
 if(current.length)words.push(current);
 // A tag must not split a combining mark away from its base letter.
 if(words.some(w=>w.some((s,i)=>i>0&&/^\p{M}/u.test(s.text))))return null;
 return words;
}
export function validateTajweedDataset(raw:unknown,verses:QuranVerse[]):{data:TajweedDataset;rejected:number}{
 const items=Array.isArray(raw)?raw:(raw as {verses?:unknown})?.verses;
 if(!Array.isArray(items)||items.length>6236)throw Error('ملف التجويد غير صالح');
 const approved=new Map(verses.map(v=>[v.id,v.text]));
 const data:TajweedDataset={};const seen=new Set<string>();let rejected=0;
 for(const item of items){
  try{
   const key=String(item?.verseKey??item?.verse_key??'');
   if(!approved.has(key)||seen.has(key))throw Error('invalid key');
   seen.add(key);
   const segments=typeof item.text_uthmani_tajweed==='string'?parseTajweedSource(item.text_uthmani_tajweed):item.segments;
   if(!Array.isArray(segments)||!segments.length||segments.length>1000||segments.some((s:any)=>!s||typeof s.text!=='string'||(s.rule!==undefined&&!TAJWEED_RULES.has(s.rule))))throw Error('invalid segments');
   if(!exactTajweedWords(segments,approved.get(key)!))throw Error('different text');
   data[key]=segments.map((s:TajweedSegment)=>({text:s.text,...(s.rule?{rule:s.rule}:{})}));
  }catch{rejected++;}
 }
 return {data,rejected};
}
export function tajweedColor(rule:string):string{
 if(rule==='ghunnah'||rule.startsWith('idgham'))return '#187c48';
 if(rule.startsWith('madda'))return '#b42a20';
 if(rule==='qalqalah')return '#1676aa';
 if(rule==='ikhfa'||rule==='ikhfa_shafawi'||rule==='iqlab')return '#9a5800';
 if(rule==='ham_wasl'||rule==='slnt'||rule==='silent'||rule==='laam_shamsiyah')return '#677077';
 return '#6649a0';
}
