import {useEffect,useRef,useState} from 'react';
import type {Point} from '../utils/selectionGeometry';
export type LoupeData={point:Point;text:string;font?:string;size?:number;weight?:string;direction?:'rtl'|'ltr';edge?:'start'|'end'};
export function placeLoupe(point:Point,width:number,height:number,viewport:{width:number;height:number}){
 const w=Math.min(width,Math.max(0,viewport.width-16)),h=Math.min(height,viewport.height);
 const left=Math.max(8,Math.min(viewport.width-w-8,point.x-w/2));
 const above=point.y-h-28;
 return {left,top:Math.max(4,Math.min(viewport.height-h-4,above>=4?above:point.y+32)),width:w};
}
/** The source word is rendered using the reading font, not a screenshot or a
 * fabricated approximation. A separate, non-interactive overlay never reflows reading. */
export function SelectionMagnifier({data}:{data:LoupeData|null}){
 if(!data||!data.text)return null;
 const size=Math.min(46,Math.max(19,(data.size??18)*1.6)),pos=placeLoupe(data.point,218,86,{width:window.innerWidth,height:window.innerHeight});
 return <div className="qk-selection-loupe" aria-hidden="true" style={{...pos,fontFamily:data.font||'inherit',fontWeight:data.weight||'inherit',fontSize:size,direction:data.direction??'rtl'}}><span className={'qk-selection-loupe-text '+(data.edge==='start'?'qk-loupe-start':'qk-loupe-end')}>{data.text}</span></div>;
}
export function useSelectionLoupe(){
 const [data,setData]=useState<LoupeData|null>(null),latest=useRef<LoupeData|null>(null),frame=useRef(0);
 const show=(next:LoupeData)=>{latest.current=next;if(!frame.current)frame.current=requestAnimationFrame(()=>{frame.current=0;setData(latest.current)})};
 const hide=()=>{if(frame.current)cancelAnimationFrame(frame.current);frame.current=0;latest.current=null;setData(null)};
 useEffect(()=>()=>cancelAnimationFrame(frame.current),[]);
 return {data,show,hide};
}
