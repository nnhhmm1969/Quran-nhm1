import {useLayoutEffect,useRef,type ReactNode} from 'react';
import {toArabicDigits} from '../utils/arabicText';
/** Fixed portrait leaf: zoom only changes the writing surface. The source
 * text remains selectable and scrollable inside the unchanged ornament. */
export const LEAF_WIDTH=440;
export const LEAF_HEIGHT=630;
export function MushafLeaf({page,surah,juz,style,scale,textRatio,contentKey,children}:{page:number;surah:string;juz:number;style:string;scale:number;textRatio:number;contentKey:string;children:ReactNode}){
 const body=useRef<HTMLDivElement>(null);
 const base=useRef(24),ratio=useRef(textRatio);ratio.current=textRatio;
 useLayoutEffect(()=>{
  const element=body.current;if(!element)return;
  let cancelled=false;
  let pending=0;
  const flow=element.firstElementChild as HTMLElement|null;
  const within=()=>{
    const css=getComputedStyle(element);
    const available=element.clientHeight-parseFloat(css.paddingTop)-parseFloat(css.paddingBottom);
    return !!flow && flow.offsetHeight<=available-1 && element.scrollHeight<=element.clientHeight && element.scrollWidth<=element.clientWidth;
  };
  const fit=()=>{
   if(cancelled||!element.isConnected)return;
   const max=page<=2?32:33;
   let low=5,high=max;
   const fits=(n:number)=>{
    element.style.setProperty('--noon-leaf-font',n.toFixed(2)+'px');
    return within();
   };
   if(fits(max)){base.current=max;element.style.setProperty('--noon-leaf-font',(base.current*ratio.current).toFixed(2)+'px');return;}
   for(let i=0;i<12;i++){const mid=(low+high)/2;if(fits(mid))low=mid;else high=mid;}
   // A font's hinting/rounding may change a wrap at a fractional size.
   // Re-check the actual final size instead of trusting the search result.
   let final=low-.3;
   while(final>3&&!fits(final))final-=.2;
   base.current=Math.max(3,final);
   element.style.setProperty('--noon-leaf-font',(base.current*ratio.current).toFixed(2)+'px');
  };
  const schedule=()=>{cancelAnimationFrame(pending);pending=requestAnimationFrame(fit);};
  fit();
  void document.fonts.load('24px "Amiri Quran"','بِسْمِ اللَّهِ').then(schedule).catch(schedule);
  void document.fonts.ready.then(schedule);
  // Late font resolution or style changes can alter line wrapping. Observe
  // actual content, and only refit if the writing rectangle is exceeded.
  const observer=new ResizeObserver(()=>{if(!cancelled&&ratio.current===1&&!within())schedule();});
  if(flow)observer.observe(flow);
  return()=>{cancelled=true;observer.disconnect();cancelAnimationFrame(pending);};
 },[page,style,contentKey]);
 useLayoutEffect(()=>{const el=body.current;if(!el)return;el.style.setProperty('--noon-leaf-font',(base.current*textRatio).toFixed(2)+'px');if(textRatio<=1){el.scrollTop=0;el.scrollLeft=0;}},[textRatio]);
 return <div className="noon-leaf-slot" style={{width:LEAF_WIDTH*scale,height:LEAF_HEIGHT*scale}}>
  <article className={'noon-print-leaf noon-paper-'+style+(page<=2?' noon-opening-leaf':'')} aria-label={'صفحة '+toArabicDigits(page)} style={{width:LEAF_WIDTH,height:LEAF_HEIGHT,transform:'scale('+scale+')'}}>
   <header className="noon-leaf-running" aria-hidden="true"><span>الجزء {toArabicDigits(juz)}</span><span>سورة {surah}</span></header>
   <div className="noon-ornament-frame">
    <div className="noon-authentic-frame" aria-hidden="true"/>
    <div className="noon-leaf-writing" data-qk-fixed-text-scroll="" ref={body}><div className="noon-leaf-verse-flow">{children}</div></div>
   </div>
   <footer className="noon-leaf-footer"><span>{toArabicDigits(page)}</span></footer>
  </article>
 </div>
}
