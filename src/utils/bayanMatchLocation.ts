import {scopeWords} from './bayanScopeRank';
export type BayanMatchLocation={start:number;end:number;words:number;kind:'full'|'partial'|'reference'|'exact'};
type Token={word:string;start:number;end:number};
function tokens(text:string):Token[]{
 const out:Token[]=[];let word='',start=0,end=0,i=0;
 const flush=()=>{if(word){out.push({word,start,end});word='';}};
 for(const raw of text){const at=i;i+=raw.length;
  if(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/.test(raw)){if(word)end=i;continue;}
  for(const c of raw.normalize('NFKC').replace(/[ٱأإآىةؤئ]/g,k=>({'ٱ':'ا','أ':'ا','إ':'ا','آ':'ا','ى':'ي','ة':'ه','ؤ':'و','ئ':'ي'}[k]??k))){
   if(/[\u0621-\u064a]/.test(c)){if(!word)start=at;word+=c;end=i;}else flush();
  }
 }
 flush();return out;
}
function locate(text:string,query:string,letter=false,reference?:string,preferReference=false):BayanMatchLocation|undefined{
 const hay=tokens(text),q=scopeWords(query);
 if(preferReference&&reference){const ref=locateBayanMatch(text,reference);if(ref?.kind==='full')return {...ref,kind:'reference'};}
 if(!q.length){const i=text.indexOf(query);return query&&i>=0?{start:i,end:i+query.length,words:1,kind:'exact'}:undefined;}
 const starts=new Map<string,number[]>();q.forEach((w,i)=>starts.set(w,[...(starts.get(w)??[]),i]));
 let best:BayanMatchLocation|undefined;
 for(let i=0;i<hay.length;i++){
  const choices=starts.get(hay[i].word)??[];
  if(letter&&q.length===1&&hay[i].word.includes(q[0]))return {start:hay[i].start,end:hay[i].end,words:1,kind:'full'};
  for(const j of choices){
   let n=1;while(i+n<hay.length&&j+n<q.length&&hay[i+n].word===q[j+n])n++;
   if(n>(best?.words??0)){best={start:hay[i].start,end:hay[i+n-1].end,words:n,kind:n===q.length?'full':'partial'};if(n===q.length)return best;}
  }
 }
 if((!best||best.words===1)&&reference){const ref=locateBayanMatch(text,reference);if(ref?.kind==='full')return {...ref,kind:'reference'};}
 return best;
}
export function bayanTextRange(el:HTMLElement,start:number,end:number):Range|undefined{
 if(end<=start)return;const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let offset=0,node:Node|null,first=false;const range=document.createRange();
 while((node=walker.nextNode())){const n=node.textContent?.length??0;if(!first&&start<offset+n){range.setStart(node,Math.max(0,start-offset));first=true;}if(first&&end<=offset+n){range.setEnd(node,Math.max(0,end-offset));return range;}offset+=n;}
}

// Try the ordinary Arabic spelling of Uthmani superscript alef only for matching.
// All returned offsets still refer to the untouched source text.
export function locateBayanMatch(text:string,query:string,letter=false,reference?:string,preferReference=false):BayanMatchLocation|undefined{
 const direct=locate(text,query,letter,reference,preferReference);
 if(direct?.kind==='full'||direct?.kind==='reference'||!query.includes('ٰ'))return direct;
 const alternate=locate(text,query.replace(/ـ?ٰ/gu,'ا'),letter,reference,preferReference);
 return alternate&&(alternate.kind==='full'||alternate.words>(direct?.words??0))?alternate:direct;
}
