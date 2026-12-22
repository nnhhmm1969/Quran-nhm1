import {useLayoutEffect,useRef} from 'react';
type BackAction=()=>void;
const layers=new Map<symbol,{priority:number;action:BackAction}>();
/** Highest visible overlay wins. A single request never closes two layers. */
export function useBackLayer(active:boolean,priority:number,action:BackAction){
 const latest=useRef(action);latest.current=action;
 useLayoutEffect(()=>{
  if(!active)return;
  const key=Symbol();layers.set(key,{priority,action:()=>latest.current()});
  return()=>{layers.delete(key)};
 },[active,priority]);
}
export function closeBackLayer(minPriority=0){
 const entry=[...layers.values()].filter(x=>x.priority>=minPriority).sort((a,b)=>b.priority-a.priority)[0];
 if(!entry)return false;
 entry.action();return true;
}
export function requestAppBack(){
 return !window.dispatchEvent(new Event('qk-native-back',{cancelable:true}));
}
