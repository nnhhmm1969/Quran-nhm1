import type {ReciterConfig} from '../types';
export type LibraryFilter='all'|'saved'|'favorite'|'queue';
export type RepeatMode='off'|'one'|'all';
export function nextTrack(order:number[],current:number,repeat:RepeatMode,delta=1):number|null{
 if(!order.length)return null;
 if(repeat==='one'&&delta===1)return current;
 const at=order.indexOf(current);
 if(at<0)return delta>0?order[0]:order[order.length-1];
 const next=at+delta;
 if(next>=0&&next<order.length)return order[next];
 if(repeat==='all')return order[(next+order.length)%order.length];
 return null;
}
export function wholeSurahUrl(reciter:ReciterConfig|undefined,surah:number):string|null{
 const t=reciter?.surahAudioUrlTemplate??reciter?.audioUrlTemplate;
 if(!t||/\{ayah(?:3)?\}/.test(t))return null;
 const url=t.replaceAll('{surah3}',String(surah).padStart(3,'0')).replaceAll('{surah}',String(surah));
 try{const u=new URL(url);return u.protocol==='https:'?u.href:null;}catch{return null;}
}
export function formatAudioTime(sec:number){const n=Math.max(0,Math.floor(Number.isFinite(sec)?sec:0));return n>=3600?Math.floor(n/3600)+':'+String(Math.floor(n/60)%60).padStart(2,'0')+':'+String(n%60).padStart(2,'0'):Math.floor(n/60)+':'+String(n%60).padStart(2,'0');}
