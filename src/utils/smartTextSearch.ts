import {stripDiacriticsForSearch,fromArabicDigits} from './arabicText';
export const normalizeSearchText=(s:string)=>stripDiacriticsForSearch(fromArabicDigits(s.normalize('NFKC'))).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const STOP=new Set('ما من في على عن هل كيف اريد اذكر اشرح ايه ايات سوره موضوع التي الذي هو هي هذا هذه ذلك قال'.split(' ').map(normalizeSearchText));
const stem=(s:string)=>s.length>=5?s.replace(/^(?:وال|بال|فال|كال|لل|ال)/,'').replace(/(?:ات|ون|ين|هما|هم|ها)$/,''):s;
/** Bounded adjacent-transposition edit distance. Small words must not be guessed. */
export function typoDistance(a:string,b:string,max:number){
 if(Math.abs(a.length-b.length)>max)return max+1;if(a===b)return 0;
 let p2:number[]|undefined,p=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){
  const d=[i];for(let j=1;j<=b.length;j++){
   let x=Math.min(p[j]+1,d[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));
   if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])x=Math.min(x,p2![j-2]+1);
   d[j]=x;
  }if(Math.min(...d)>max)return max+1;p2=p;p=d;
 }
 return p[b.length];
}
export type SmartTextHit={score:number;kind:'exact'|'partial'|'smart';words:string[];corrections:string[]};
export function createSmartTextMatcher(query:string){
 const needle=normalizeSearchText(query),raw=needle.split(' ').filter(Boolean),meaningful=raw.filter(w=>!STOP.has(w)),terms=[...new Set(raw.length>1&&meaningful.length?meaningful:raw)];
 const stems=terms.map(stem),cache=new Map<string,number[]>();
 const scores=(word:string)=>{
  let prior=cache.get(word);if(prior)return prior;
  prior=terms.map((t,i)=>{
   if(word===t)return 12;
   if(t.length>=3&&word.includes(t))return 9;
   const s=stems[i],ws=stem(word);if(s.length>=3&&s===ws)return 8;
   const max=t.length>=8?2:t.length>=4?1:0;
   if(max&&/^\p{L}+$/u.test(t)&&/^\p{L}+$/u.test(word)){const distance=typoDistance(t,word,max);if(distance<=max)return distance===1?6:4;}
   if(max&&s.length>=4&&ws.length>=4&&typoDistance(s,ws,1)<=1)return 5;
   return 0;
  });cache.set(word,prior);return prior;
 };
 return {needle,match(text:string):SmartTextHit|undefined{return matchNormalized(normalizeSearchText(text));},matchNormalized};
 function matchNormalized(n:string):SmartTextHit|undefined{
  if(!needle)return;
  if((' '+n+' ').includes(' '+needle+' ')){const count=(' '+n+' ').split(' '+needle+' ').length-1;return {score:300+Math.min(count,9),kind:'exact',words:raw,corrections:[]};}
  if(n.includes(needle))return {score:220+Math.min(n.split(needle).length-1,9),kind:'partial',words:raw,corrections:[]};
  if(!terms.length)return;
  const best=terms.map(()=>({score:0,word:''}));
  for(const word of new Set(n.split(' ').filter(Boolean))){const v=scores(word);for(let i=0;i<v.length;i++)if(v[i]>best[i].score)best[i]={score:v[i],word};}
  const matched=best.filter(v=>v.score>0);if(matched.length<Math.max(1,Math.ceil(terms.length*.6)))return;
  const corrections=best.flatMap((v,i)=>v.score>0&&v.score<=6&&v.word!==terms[i]?[v.word]:[]);
  return {score:60+Math.round(best.reduce((sum,v)=>sum+v.score,0)*10/terms.length),kind:'smart',words:matched.map(v=>v.word),corrections};
 }
}
export function rankSmart<T>(items:readonly T[],query:string,text:(item:T)=>string):T[]{
 if(!query.trim())return [...items];const matcher=createSmartTextMatcher(query);
 return items.map(item=>({item,match:matcher.match(text(item))})).filter(x=>x.match).sort((a,b)=>b.match!.score-a.match!.score).map(x=>x.item);
}

/** In the default search, show the exact tier if present, then the partial
 * tier, and only fall back to fuzzy matches when neither exists. */
export function bestSearchTier<T>(items:readonly T[],score:(item:T)=>number):T[]{
 const max=items.reduce((m,item)=>Math.max(m,score(item)),0);
 const min=max>=300?300:max>=220?220:0;
 return items.filter(item=>score(item)>=min);
}
