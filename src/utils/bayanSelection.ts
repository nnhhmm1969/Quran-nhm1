import {browserCaret,type HandlePoint} from './selectionGeometry';
export type TextRange={anchor:number;end:number};
type TextPart={node:Text;start:number;end:number};
/** Offsets are stable across pagination because the original document DOM is
 * retained. They address UTF-16 text, never alter the source or its marks. */
export function indexReadingText(root:HTMLElement){
 const parts:TextPart[]=[];const starts=new Map<Node,number>();const walk=root.ownerDocument.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 let n:Node|null,total=0;while((n=walk.nextNode())){const value=n.textContent??'';if(!value.length)continue;starts.set(n,total);parts.push({node:n as Text,start:total,end:total+value.length});total+=value.length;}
 const text=parts.map(p=>p.node.data).join('');
 const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('ar',{granularity:'grapheme'}):null;
 // A short local window is sufficient for the Arabic combining marks and avoids
 // segmenting an entire book on opening it or moving a grip.
 const localBounds=(offset:number)=>{
  let lo=Math.max(0,offset-64),hi=Math.min(total,offset+64);const bounds=[lo];
  if(lo>0&&/[\p{M}\uDC00-\uDFFF]/u.test(text[lo]))while(lo>0&&/[\p{M}\uDC00-\uDFFF]/u.test(text[lo]))lo--;
  bounds[0]=lo;
  const part=text.slice(lo,hi);
  if(segmenter){for(const v of segmenter.segment(part))bounds.push(lo+v.index+v.segment.length);}
  else{let i=lo;for(const ch of part){i+=ch.length;if(/\p{M}/u.test(ch)&&bounds.length>1)bounds[bounds.length-1]=i;else bounds.push(i);}}
  return bounds;
 };
 const snap=(offset:number)=>{const i=Math.max(0,Math.min(total,offset));return nearestBoundary(localBounds(i),i)};
 function endpoint(offset:number,preferEnd=false){
  const i=Math.max(0,Math.min(total,offset));let lo=0,hi=parts.length;
  while(lo<hi){const mid=(lo+hi)>>>1;if(parts[mid].end<i||(!preferEnd&&parts[mid].end===i&&mid<parts.length-1))lo=mid+1;else hi=mid;}
  const p=parts[lo];return p?{node:p.node,offset:Math.max(0,Math.min(p.node.length,i-p.start))}:null;
 }
 function range(start:number,end:number){const a=endpoint(start),b=endpoint(end,true);if(!a||!b||end<start)return null;const r=root.ownerDocument.createRange();try{r.setStart(a.node,a.offset);r.setEnd(b.node,b.offset);return r;}catch{return null;}}
 function offsetOf(node:Node,offset:number){
  const start=starts.get(node);if(start!==undefined)return start+Math.max(0,Math.min((node as Text).length,offset));
  if(!root.contains(node))return null;
  try{const r=root.ownerDocument.createRange();r.selectNodeContents(root);r.setEnd(node,offset);return Math.min(total,r.toString().length);}catch{return null;}
 }
 function at(x:number,y:number){const c=browserCaret(root,x,y);if(!c)return null;const o=offsetOf(c.node,c.offset);return o===null?null:snap(o);}
 function point(offset:number,start:boolean):HandlePoint|null{
  const i=snap(offset),ep=endpoint(i,!start);if(!ep)return null;
  const r=root.ownerDocument.createRange();r.setStart(ep.node,ep.offset);r.collapse(true);
  const caret=Array.from(r.getClientRects()).find(b=>b.height>0);
  if(caret){const h=caret.height;return {x:caret.left,y:caret.top+h*.87,lineY:caret.top+h*.52,textSize:Math.min(h,parseFloat(getComputedStyle(ep.node.parentElement??root).fontSize)||h)};}
  const boundaries=localBounds(i),prev=boundaries.filter(b=>b<i).at(-1)??i,next=boundaries.find(b=>b>i)??i;
  const word=range(start?i:prev,start?next:i);const box=word?.getBoundingClientRect();
  if(!box||!box.height)return null;const rtl=getComputedStyle(ep.node.parentElement??root).direction==='rtl';return {x:start===rtl?box.right:box.left,y:box.top+box.height*.87,lineY:box.top+box.height*.52,textSize:Math.min(box.height,parseFloat(getComputedStyle(ep.node.parentElement??root).fontSize)||box.height)};
 }
 function wordPreview(offset:number){
  const word=initialTextWord(text,offset);if(!word)return null;const ep=endpoint(word.anchor);if(!ep)return null;const style=getComputedStyle(ep.node.parentElement??root);
  return {text:text.slice(word.anchor,word.end),font:style.fontFamily,size:parseFloat(style.fontSize),weight:style.fontWeight,direction:style.direction==='ltr'?'ltr' as const:'rtl' as const};
 }
 return {text,total,snap,range,at,point,wordPreview};
}
export function nearestBoundary(boundaries:readonly number[],target:number){
 let lo=0,hi=boundaries.length-1;while(lo<hi){const mid=(lo+hi)>>>1;if(boundaries[mid]<target)lo=mid+1;else hi=mid;}
 const a=boundaries[Math.max(0,lo-1)]??0,b=boundaries[lo]??a;return target-a<=b-target?a:b;
}
export function initialTextWord(text:string,offset:number):TextRange|null{
 if(!text.length)return null;
 const absolute=Math.max(0,Math.min(text.length-1,offset));
 let base=Math.max(0,absolute-128),limit=Math.min(text.length,absolute+128);
 while(base>0&&/[\p{L}\p{M}\p{N}]/u.test(text[base]))base--;
 while(limit<text.length&&/[\p{L}\p{M}\p{N}]/u.test(text[limit]))limit++;
 text=text.slice(base,limit);const i=absolute-base;
 if(typeof Intl.Segmenter==='function'){
  const segments=new Intl.Segmenter('ar',{granularity:'word'}).segment(text);
  const segment=segments.containing(i);
  if(segment?.isWordLike)return {anchor:base+segment.index,end:base+segment.index+segment.segment.length};
  const before=i>0?segments.containing(i-1):undefined;if(before?.isWordLike)return {anchor:base+before.index,end:base+before.index+before.segment.length};
  const after=segment&&segments.containing(segment.index+segment.segment.length);if(after?.isWordLike)return {anchor:base+after.index,end:base+after.index+after.segment.length};
 }
 for(const m of text.matchAll(/[\p{L}\p{M}\p{N}]+/gu)){const a=m.index??0,b=a+m[0].length;if(i>=a&&i<=b)return {anchor:base+a,end:base+b};}
 return null;
}
