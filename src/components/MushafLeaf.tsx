import {useLayoutEffect,useRef,type ReactNode} from 'react';
import {toArabicDigits} from '../utils/arabicText';
/** One stable, portrait leaf. Text is fitted once at logical print dimensions;
 * zoom changes the complete leaf, not the line breaks or the ornamental margins. */
export const LEAF_WIDTH=440;
export const LEAF_HEIGHT=630;
export function MushafLeaf({page,surah,juz,style,scale,contentKey,children}:{page:number;surah:string;juz:number;style:string;scale:number;contentKey:string;children:ReactNode}){
 const body=useRef<HTMLDivElement>(null);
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
   const max=page<=2?29:27;
   let low=5,high=max;
   const fits=(n:number)=>{
    element.style.setProperty('--noon-leaf-font',n.toFixed(2)+'px');
    return within();
   };
   if(fits(max))return;
   for(let i=0;i<12;i++){const mid=(low+high)/2;if(fits(mid))low=mid;else high=mid;}
   // A font's hinting/rounding may change a wrap at a fractional size.
   // Re-check the actual final size instead of trusting the search result.
   let final=low-.3;
   while(final>3&&!fits(final))final-=.2;
   fits(Math.max(3,final));
  };
  const schedule=()=>{cancelAnimationFrame(pending);pending=requestAnimationFrame(fit);};
  fit();
  void document.fonts.load('24px "KFGQPC Uthman Taha Naskh"','بِسْمِ اللَّهِ').then(schedule).catch(schedule);
  void document.fonts.ready.then(schedule);
  // Late font resolution or style changes can alter line wrapping. Observe
  // actual content, and only refit if the writing rectangle is exceeded.
  const observer=new ResizeObserver(()=>{if(!cancelled&&!within())schedule();});
  if(flow)observer.observe(flow);
  return()=>{cancelled=true;observer.disconnect();cancelAnimationFrame(pending);};
 },[page,style,contentKey]);
 return <div className="noon-leaf-slot" style={{width:LEAF_WIDTH*scale,height:LEAF_HEIGHT*scale}}>
  <article className={'noon-print-leaf noon-paper-'+style+(page<=2?' noon-opening-leaf':'')} aria-label={'صفحة '+toArabicDigits(page)} style={{width:LEAF_WIDTH,height:LEAF_HEIGHT,transform:'scale('+scale+')'}}>
   <header className="noon-leaf-running" aria-hidden="true"><span>الجزء {toArabicDigits(juz)}</span><span>سورة {surah}</span></header>
   <div className="noon-ornament-frame">
    <div className="noon-ornament-band noon-ornament-top" aria-hidden="true"/>
    <div className="noon-ornament-band noon-ornament-bottom" aria-hidden="true"/>
    <div className="noon-ornament-band noon-ornament-right" aria-hidden="true"/>
    <div className="noon-ornament-band noon-ornament-left" aria-hidden="true"/>
    {['tr','tl','br','bl'].map(c=><i key={c} aria-hidden="true" className={'noon-ornament-corner noon-corner-'+c}/>)}
    <div className="noon-leaf-writing" ref={body}><div className="noon-leaf-verse-flow">{children}</div></div>
   </div>
   <footer className="noon-leaf-footer"><span>{toArabicDigits(page)}</span></footer>
  </article>
 </div>
}
