import {useEffect,useState} from 'react';
export function ReadingSizeControl({size,onChange,label='حجم خط القراءة'}:{size:number;onChange:(n:number)=>void;label?:string}){
 const [draft,setDraft]=useState(String(size));
 useEffect(()=>setDraft(String(size)),[size]);
 function apply(){const n=Number(draft);if(Number.isFinite(n)&&n>=1)onChange(n);else setDraft(String(size));}
 return <div className="space-y-2"><label className="block text-sm font-semibold">{label}</label><div className="flex items-center gap-2" dir="ltr">
 <button type="button" className="noon-action" aria-label="تصغير" onClick={()=>onChange(Math.max(1,size-1))}>−</button>
 <input type="number" min={1} step="any" inputMode="decimal" aria-label={label} value={draft} onChange={e=>setDraft(e.target.value)} onBlur={apply} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();apply();e.currentTarget.blur();}}} className="min-w-0 w-full text-center rounded-lg border border-[#C8A24E]/60 p-2" />
 <button type="button" className="noon-action" aria-label="تكبير" onClick={()=>onChange(size+1)}>+</button>
 </div></div>;
}
