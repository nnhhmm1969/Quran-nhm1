import {useEffect,useState,useId} from 'react';
import {boundedFontSize,parseFontSize,fontSliderPosition,fontSliderValue} from '../utils/fontSizing';
import {toArabicDigits} from '../utils/arabicText';
export function ReadingSizeControl({size,onChange,label='حجم خط القراءة',min=1,max=144,step=1,slider=false,disabled=false,unit=''}:{size:number;onChange:(n:number)=>void;label?:string;min?:number;max?:number;step?:number;slider?:boolean;disabled?:boolean;unit?:string}){
 const value=boundedFontSize(size,min,max,min);
 const [draft,setDraft]=useState(String(value));const id=useId();
 useEffect(()=>setDraft(String(value)),[value]);
 function apply(){const n=parseFontSize(draft);if(n!==undefined){const next=boundedFontSize(n,min,max,value);onChange(next);setDraft(String(next));}else setDraft(String(value));}
 const set=(n:number)=>onChange(boundedFontSize(n,min,max,value));
 return <div className="space-y-2 min-w-0"><label htmlFor={id} className="block text-sm font-semibold">{label}</label><div className="flex items-center gap-2" dir="ltr">
 <button type="button" className="noon-action" disabled={disabled||value<=min} aria-label={'تصغير '+label} onClick={()=>set(value-step)}>−</button>
 <input id={id} type="text" inputMode="decimal" aria-label={label} disabled={disabled} value={draft} onChange={e=>setDraft(e.target.value)} onBlur={apply} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur();}}} className="min-w-0 w-full text-center rounded-lg border border-[#C8A24E]/60 p-2" />
 <button type="button" className="noon-action" disabled={disabled||value>=max} aria-label={'تكبير '+label} onClick={()=>set(value+step)}>+</button>
 </div>{slider&&<><input aria-label={'منزلق '+label} type="range" min={0} max={1000} step={1} value={Math.round(fontSliderPosition(value,min,max))} disabled={disabled} onChange={e=>set(fontSliderValue(+e.target.value,min,max))} className="block w-full accent-[#135D66]" dir="ltr"/><div className="flex justify-between text-xs" dir="rtl"><span>أقصى {toArabicDigits(max)} {unit}</span><span>أدنى {toArabicDigits(min)} {unit}</span></div></>}</div>;
}
