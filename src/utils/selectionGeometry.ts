/** Viewport-space hit testing uses the browser's real text/caret geometry.
 * In Arabic fonts line boxes often overlap; choose the nearest glyph band,
 * then the nearest word on that line, rather than arbitrary finger offsets. */
export type Point={x:number;y:number};
export type WordBox={index:number;left:number;right:number;top:number;bottom:number;fontSize?:number};
export type HandlePoint=Point&{lineY:number;textSize?:number};
export type GripOffset={x:number;y:number};
export const SELECTION_HOLD_MS=420;
export const SELECTION_SLOP=9;
export type GlyphRatios={top:number;bottom:number};
export function glyphRatios(metrics:Pick<TextMetrics,"actualBoundingBoxAscent"|"actualBoundingBoxDescent"|"fontBoundingBoxAscent"|"fontBoundingBoxDescent">):GlyphRatios{
 const {actualBoundingBoxAscent:a,actualBoundingBoxDescent:d,fontBoundingBoxAscent:fa,fontBoundingBoxDescent:fd}=metrics;
 const h=fa+fd;if(!Number.isFinite(h)||h<=0||!Number.isFinite(a+d)||a+d<=0)return {top:.33,bottom:.68};
 const center=Math.max(.1,Math.min(.9,(fa+(d-a)/2)/h));
 const half=Math.max(.09,Math.min(.34,(a+d)/h/2+.008));
 return {top:Math.max(0,center-half),bottom:Math.min(1,center+half)};
}
export function glyphBand(rect:{left:number;right:number;top:number;bottom:number},index:number,ratios:GlyphRatios={top:.33,bottom:.68}):WordBox{
 const height=rect.bottom-rect.top;
 return {index,left:rect.left,right:rect.right,top:rect.top+height*ratios.top,bottom:rect.top+height*ratios.bottom};
}
export function nearestWord(boxes:readonly WordBox[],x:number,y:number,preferred?:number):number|null{
 let best:WordBox|undefined,bestScore=Infinity;
 for(const b of boxes){
  if(!Number.isFinite(b.index)||b.right<=b.left||b.bottom<=b.top)continue;
  const dx=x<b.left?b.left-x:x>b.right?x-b.right:0;
  const dy=y<b.top?b.top-y:y>b.bottom?y-b.bottom:0;
  // Favor the closest actual reading line. On overlapping Arabic ranges,
  // favor the vertical center before resolving horizontal whitespace.
  const score=dy*8+Math.abs(y-(b.top+b.bottom)/2)*.4+dx+(b.index===preferred?-.4:0);
  if(score<bestScore){bestScore=score;best=b;}
 }
 return best?.index??null;
}
export function wordEndpoint(boxes:readonly WordBox[],index:number,start:boolean):HandlePoint|null{
 const parts=boxes.filter(b=>b.index===index);if(!parts.length)return null;
 const b=start?parts[0]:parts[parts.length-1];return {x:start?b.right:b.left,y:b.bottom,lineY:(b.top+b.bottom)/2,textSize:b.fontSize??b.bottom-b.top};
}
export function gripOffset(point:HandlePoint,client:Point):GripOffset{return {x:point.x-client.x,y:point.lineY-client.y}}
export function gripTarget(offset:GripOffset,client:Point):Point{return {x:offset.x+client.x,y:offset.y+client.y}}
export function isSelectionTap(start:Point,end:Point,elapsed:number){return elapsed<SELECTION_HOLD_MS&&Math.hypot(end.x-start.x,end.y-start.y)<=SELECTION_SLOP}
export function browserCaret(root:HTMLElement,x:number,y:number):{node:Node;offset:number}|null{
 const doc=root.ownerDocument as Document&{caretPositionFromPoint?:(x:number,y:number)=>{offsetNode:Node;offset:number}|null;caretRangeFromPoint?:(x:number,y:number)=>Range|null};
 const p=doc.caretPositionFromPoint?.(x,y);if(p&&root.contains(p.offsetNode))return {node:p.offsetNode,offset:p.offset};
 const r=doc.caretRangeFromPoint?.(x,y);if(r&&root.contains(r.startContainer))return {node:r.startContainer,offset:r.startOffset};
 return null;
}
/** Restrict handles/hit tests to the live writing viewport after manual zoom. */
export function clipWordBox(box:WordBox,clip:Pick<WordBox,'left'|'right'|'top'|'bottom'>):WordBox|null{
 const left=Math.max(box.left,clip.left),right=Math.min(box.right,clip.right),top=Math.max(box.top,clip.top),bottom=Math.min(box.bottom,clip.bottom);
 return right>left&&bottom>top?{...box,left,right,top,bottom}:null;
}
const metricsCache=new Map<string,GlyphRatios>();
let canvasContext:CanvasRenderingContext2D|null=null;
export function readWordBoxes(root:HTMLElement):WordBox[]{
 const result:WordBox[]=[];const clips=new Map<HTMLElement,DOMRect>();
 for(const word of root.querySelectorAll<HTMLElement>('[data-quran-word]')){
  const index=Number(word.dataset.quranWord);
  const style=getComputedStyle(word),font=[style.fontStyle,style.fontWeight,style.fontSize,style.fontFamily].join(' '),value=word.textContent??'',key=font+'|'+value;
  let ratios=metricsCache.get(key);
  if(!ratios){
   try{canvasContext??=root.ownerDocument.createElement('canvas').getContext('2d');if(canvasContext){canvasContext.font=font;canvasContext.direction='rtl';ratios=glyphRatios(canvasContext.measureText(value));}}catch{/* Older browsers use the compact fallback. */}
   ratios??={top:.33,bottom:.68};if(metricsCache.size>20000)metricsCache.clear();metricsCache.set(key,ratios);
  }
  word.style.setProperty('--qk-word-glyph-top',(ratios.top*100).toFixed(2)+'%');
  word.style.setProperty('--qk-word-glyph-bottom',(ratios.bottom*100).toFixed(2)+'%');
  // Inline element rects are one rectangle per actual wrapped fragment,
  // even when nested tajweed runs split a single word.
  const viewport=word.closest<HTMLElement>('[data-qk-fixed-text-scroll]');let clip=viewport?clips.get(viewport):undefined;
  if(viewport&&!clip){clip=viewport.getBoundingClientRect();clips.set(viewport,clip);}
  for(const rect of Array.from(word.getClientRects()))if(rect.width>.5&&rect.height>.5){
   const b={...glyphBand(rect,index,ratios),fontSize:Math.min(parseFloat(style.fontSize)||rect.height,Math.max(5,rect.height*(ratios.bottom-ratios.top)))};
   const visible=clip?clipWordBox(b,clip):b;if(visible)result.push(visible);
  }
 }
 return result;
}
export function nearestQuranWord(root:HTMLElement,boxes:readonly WordBox[],x:number,y:number):number|null{
 const p=browserCaret(root,x,y);
 const el=p?.node.nodeType===1?p.node as Element:p?.node.parentElement;
 const word=el?.closest<HTMLElement>('[data-quran-word]');
 const native=word&&root.contains(word)?Number(word.dataset.quranWord):undefined;
 return nearestWord(boxes,x,y,native);
}
