import {useSelectionLoupe} from '../components/SelectionMagnifier';
import {useLayoutEffect,useRef,useState,type RefObject,type PointerEvent as ReactPointerEvent} from 'react';
import {indexReadingText,initialTextWord,type TextRange} from './bayanSelection';
import {gripOffset,gripTarget,isSelectionTap,SELECTION_HOLD_MS,SELECTION_SLOP,type Point,type HandlePoint,type GripOffset} from './selectionGeometry';
type Index=ReturnType<typeof indexReadingText>;
type Endpoints={anchor:HandlePoint|null;end:HandlePoint|null};
type Press={id:number;origin:Point;started:number;touch:boolean;offset:number;selected:boolean;activated:boolean;moved:boolean};
type Grip={which:'anchor'|'end';id:number;offset:GripOffset};
const supported=()=>typeof CSS!=='undefined'&&!!(CSS as unknown as {highlights?:unknown}).highlights&&typeof (window as unknown as {Highlight?:unknown}).Highlight==='function';
const highlightName='qk-bayan-reading-selection';
function highlight(r:Range|null){const h=(CSS as unknown as {highlights?:Map<string,unknown>}).highlights;const H=(window as unknown as {Highlight?:new(...ranges:Range[])=>unknown}).Highlight;if(!h||!H)return;if(r)h.set(highlightName,new H(r));else h.delete(highlightName);}
export function useBayanSelection(article:RefObject<HTMLDivElement|null>,options:{identity:string;layout:string;page:number;enabled:boolean;paged:boolean;onText:(s:string)=>void;onOpen:()=>void}){
 const loupe=useSelectionLoupe();
 const [custom]=useState(supported),[range,setRangeState]=useState<TextRange|null>(null),[points,setPoints]=useState<Endpoints|null>(null),[selecting,setSelecting]=useState(false);
 const selected=useRef<TextRange|null>(null),index=useRef<Index|null>(null),press=useRef<Press|null>(null),grip=useRef<Grip|null>(null),timer=useRef(0),frame=useRef(0),pending=useRef<TextRange|null>(null),consumedSwipe=useRef(false),suppressClick=useRef(false);
 const opt=useRef(options);opt.current=options;
 const preview=(offset:number,x:number,y:number,start:boolean)=>{const w=index.current?.wordPreview(offset);if(w)loupe.show({...w,point:{x,y},edge:start?'start':'end'})};
 const clearTimer=()=>{if(timer.current)window.clearTimeout(timer.current);timer.current=0};
 const setRange=(r:TextRange|null)=>{
  const old=selected.current;if((!r&&!old)||(r&&old&&r.anchor===old.anchor&&r.end===old.end))return;
  selected.current=r;setRangeState(r);
  const data=index.current;opt.current.onText(r&&data?data.text.slice(Math.min(r.anchor,r.end),Math.max(r.anchor,r.end)):'');
 };
 const clear=()=>{loupe.hide();clearTimer();press.current=null;grip.current=null;pending.current=null;if(frame.current)cancelAnimationFrame(frame.current);frame.current=0;setRange(null);opt.current.onText('');setSelecting(false);window.getSelection()?.removeAllRanges();};
 const queue=(r:TextRange)=>{pending.current=r;if(!frame.current)frame.current=requestAnimationFrame(()=>{frame.current=0;const q=pending.current;pending.current=null;if(q)setRange(q);});};
 const flush=()=>{if(frame.current)cancelAnimationFrame(frame.current);frame.current=0;const q=pending.current;pending.current=null;if(q)setRange(q);};
 const measure=()=>{
  const el=article.current,d=index.current,r=selected.current;if(!custom||!el||!d||!r){setPoints(null);return;}
  const min=Math.min(r.anchor,r.end),max=Math.max(r.anchor,r.end),actual=d.range(min,max);highlight(actual);
  const box=el.getBoundingClientRect(),left=Math.max(0,box.left),right=Math.min(innerWidth,box.right),top=Math.max(0,box.top),bottom=Math.min(innerHeight,box.bottom);
  const visible=(p:HandlePoint|null)=>p&&p.x>=left-3&&p.x<=right+3&&p.lineY>=top-2&&p.lineY<=bottom+2;
  const sp=d.point(min,true),ep=d.point(max,false);
  let start=visible(sp)?sp:null,end=visible(ep)?ep:null;
  if(opt.current.paged&&(!start||!end)&&actual){
   const rects=Array.from(actual.getClientRects()).filter(b=>b.width>0&&b.height>0&&b.right>left&&b.left<right&&b.bottom>top&&b.top<bottom);
   if(rects.length){
    if(!start){const b=rects[0];start={x:Math.min(right,b.right),y:b.top+b.height*.87,lineY:b.top+b.height*.52};}
    if(!end){const b=rects[rects.length-1];end={x:Math.max(left,b.left),y:b.top+b.height*.87,lineY:b.top+b.height*.52};}
   }else{
    // The selected text is entirely on another page. Show just its
    // continuation handle without changing the saved selection.
    const values:number[]=[];for(const ty of [top+4,top+18,(top+bottom)/2,bottom-18,bottom-4])for(const tx of [right-5,right-20,(left+right)/2,left+20,left+5]){
     const n=d.at(tx,ty);if(n!==null){const p=d.point(n,true);if(visible(p))values.push(n);}
    }
    if(values.length){const lo=Math.min(...values),hi=Math.max(...values);if(max<lo){const p=d.point(lo,true);if(visible(p))end=p;}else if(min>hi){const p=d.point(hi,false);if(visible(p))start=p;}}
   }
  }
  setPoints(r.anchor<=r.end?{anchor:start,end}:{anchor:end,end:start});
 };
 useLayoutEffect(()=>{clear();return()=>{if(custom)highlight(null);};},[options.identity]);
 useLayoutEffect(()=>{
  const el=article.current;if(!el||!options.enabled)return;
  if(!custom){
   const sync=()=>{const s=window.getSelection();if(s&&!s.isCollapsed&&el.contains(s.anchorNode)&&el.contains(s.focusNode))opt.current.onText(s.toString());else opt.current.onText('');};
   document.addEventListener('selectionchange',sync);return()=>document.removeEventListener('selectionchange',sync);
  }
  index.current=indexReadingText(el);let layoutFrame=0;
  const schedule=()=>{if(!layoutFrame)layoutFrame=requestAnimationFrame(()=>{layoutFrame=0;measure()})};
  const getAt=(x:number,y:number)=>index.current?.at(x,y)??null;
  const begin=(id:number,x:number,y:number,touch:boolean)=>{
   clearTimer();press.current=null;consumedSwipe.current=false;suppressClick.current=false;
   const offset=getAt(x,y);if(offset===null)return;
   const r=selected.current;const inside=!!r&&offset>=Math.min(r.anchor,r.end)&&offset<=Math.max(r.anchor,r.end);
   press.current={id,origin:{x,y},started:performance.now(),touch,offset,selected:inside,activated:false,moved:false};
   if(!inside)timer.current=window.setTimeout(()=>activate(true),SELECTION_HOLD_MS);
  };
  const activate=(feedback:boolean)=>{
   const p=press.current,d=index.current;if(!p||!d||p.selected||p.activated)return;
   const word=initialTextWord(d.text,p.offset);if(!word)return;
   clearTimer();p.activated=true;consumedSwipe.current=true;suppressClick.current=true;setSelecting(true);setRange(word);
   if(feedback&&p.touch)try{navigator.vibrate?.(18)}catch{}
  };
  const move=(x:number,y:number)=>{
   const p=press.current,d=index.current;if(!p||!d)return;
   if(!p.moved&&Math.hypot(x-p.origin.x,y-p.origin.y)<=SELECTION_SLOP)return;
   p.moved=true;if(!p.activated){clearTimer();if(p.touch||p.selected)return;activate(false);}
   if(!p.activated)return;
   const n=getAt(x,y),r=selected.current;if(n!==null&&r){const start=initialTextWord(d.text,p.offset);if(start){const anchor=n<start.anchor?start.end:start.anchor;queue({anchor,end:n===anchor?(n<start.anchor?start.anchor:start.end):n});preview(n,x,y,n<anchor);}}
  };
  const release=(x:number,y:number)=>{
   const p=press.current;clearTimer();press.current=null;flush();setSelecting(false);loupe.hide();
   if(!p||p.activated||p.moved||!isSelectionTap(p.origin,{x,y},performance.now()-p.started))return;
   if(p.selected&&selected.current){consumedSwipe.current=true;suppressClick.current=true;opt.current.onOpen();}
   else if(selected.current)setRange(null);
  };
  const pd=(e:PointerEvent)=>{if(e.pointerType==='touch'||e.button!==0||!e.isPrimary)return;begin(e.pointerId,e.clientX,e.clientY,false)};
  const pm=(e:PointerEvent)=>{if(e.pointerType!=='touch'&&press.current?.id===e.pointerId)move(e.clientX,e.clientY)};
  const pu=(e:PointerEvent)=>{if(e.pointerType!=='touch'&&press.current?.id===e.pointerId)release(e.clientX,e.clientY)};
  const pc=(e:PointerEvent)=>{if(e.pointerType!=='touch'&&press.current?.id===e.pointerId){clearTimer();press.current=null;flush();setSelecting(false);loupe.hide();}};
  const ts=(e:TouchEvent)=>{if(e.touches.length!==1){clearTimer();press.current=null;setSelecting(false);return;}const t=e.touches[0];begin(t.identifier,t.clientX,t.clientY,true)};
  const tm=(e:TouchEvent)=>{const p=press.current;if(e.touches.length!==1||!p?.touch)return;const t=e.touches[0];if(t.identifier!==p.id)return;if(p.activated&&e.cancelable)e.preventDefault();move(t.clientX,t.clientY)};
  const te=(e:TouchEvent)=>{const p=press.current;if(!p?.touch)return;const t=Array.from(e.changedTouches).find(t=>t.identifier===p.id);if(t)release(t.clientX,t.clientY)};
  const tc=()=>{clearTimer();press.current=null;flush();setSelecting(false)};
  const cm=(e:MouseEvent)=>{e.preventDefault();if(press.current?.touch)activate(false)};
  const click=(e:MouseEvent)=>{if(suppressClick.current){e.preventDefault();e.stopPropagation();suppressClick.current=false;}};
  el.addEventListener('pointerdown',pd);document.addEventListener('pointermove',pm);document.addEventListener('pointerup',pu);document.addEventListener('pointercancel',pc);el.addEventListener('touchstart',ts,{passive:true});el.addEventListener('touchmove',tm,{passive:false});el.addEventListener('touchend',te,{passive:true});el.addEventListener('touchcancel',tc);el.addEventListener('contextmenu',cm);el.addEventListener('click',click,true);
  const ro=new ResizeObserver(schedule);ro.observe(el);el.addEventListener('scroll',schedule,{passive:true});window.addEventListener('scroll',schedule,true);window.addEventListener('resize',schedule);schedule();
  return()=>{clearTimer();cancelAnimationFrame(layoutFrame);ro.disconnect();el.removeEventListener('pointerdown',pd);document.removeEventListener('pointermove',pm);document.removeEventListener('pointerup',pu);document.removeEventListener('pointercancel',pc);el.removeEventListener('touchstart',ts);el.removeEventListener('touchmove',tm);el.removeEventListener('touchend',te);el.removeEventListener('touchcancel',tc);el.removeEventListener('contextmenu',cm);el.removeEventListener('click',click,true);el.removeEventListener('scroll',schedule);window.removeEventListener('scroll',schedule,true);window.removeEventListener('resize',schedule);};
 },[options.identity,options.layout,options.enabled,custom]);
 useLayoutEffect(()=>{if(!custom)return;if(!range){highlight(null);setPoints(null);return;}measure();},[range]);
 useLayoutEffect(()=>{if(!custom||!options.enabled)return;measure();const id=window.setTimeout(measure,180);return()=>clearTimeout(id)},[options.page,options.layout,options.enabled]);
 useLayoutEffect(()=>()=>{cancelAnimationFrame(frame.current);clearTimer();if(custom)highlight(null)},[]);
 const dragStart=(e:ReactPointerEvent<HTMLButtonElement>,which:'anchor'|'end')=>{
  const p=points?.[which];if(!p)return;e.preventDefault();e.stopPropagation();grip.current={which,id:e.pointerId,offset:gripOffset(p,{x:e.clientX,y:e.clientY})};setSelecting(true);consumedSwipe.current=true;try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}
 };
 const dragMove=(e:ReactPointerEvent<HTMLButtonElement>)=>{
  const g=grip.current,r=selected.current,d=index.current;if(!g||!r||!d||g.id!==e.pointerId)return;e.preventDefault();e.stopPropagation();const p=gripTarget(g.offset,{x:e.clientX,y:e.clientY});const n=d.at(p.x,p.y);if(n===null)return;
  const other=g.which==='anchor'?r.end:r.anchor;if(n===other)return;queue({...r,[g.which]:n});preview(n,e.clientX,e.clientY,n<other);
 };
 const dragEnd=(e:ReactPointerEvent<HTMLButtonElement>)=>{if(grip.current?.id!==e.pointerId)return;e.stopPropagation();flush();grip.current=null;setSelecting(false);loupe.hide()};
 return {custom,range,points,selecting,loupe:loupe.data,clear,dragStart,dragMove,dragEnd,consumedSwipe};
}
