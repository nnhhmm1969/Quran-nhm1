import {useState,useEffect} from 'react';
import {researchClips,writeResearchClips} from '../utils/researchNotebook';
import type {BayanScopeQuery} from '../utils/bayanScopeSearch';
import {downloadBlob,listBayanAudio,readPersonal,type BayanAudio} from '../utils/bayanPersonal';
import type {NoteItem} from '../types';
import {rankSmart} from '../utils/smartTextSearch';
function LocalAudio({audio}:{audio:BayanAudio}){const [url,setUrl]=useState('');useEffect(()=>{const u=URL.createObjectURL(audio.blob);setUrl(u);return()=>URL.revokeObjectURL(u)},[audio.blob]);return <audio controls preload="none" src={url} className="w-full"/>}
export function ResearchNotebook({onVerse,onBayan,notes=[]}:{notes?:NoteItem[];onVerse:(s:number,a:number)=>void;onBayan:(id:string,page:number,match:BayanScopeQuery)=>void}){
 const [clips,setClips]=useState(researchClips),[folder,setFolder]=useState(''),[query,setQuery]=useState('');
 const [audio,setAudio]=useState<BayanAudio[]>([]);useEffect(()=>{if(clips.some(c=>c.kind==='bayan'))void listBayanAudio().then(setAudio).catch(()=>{});},[clips.length]);
 const bayanNotes=readPersonal().notes;
 const shown=rankSmart(clips.filter(c=>!folder||c.folder===folder),query,c=>c.title+' '+c.quote+' '+(c.note??'')+' '+c.folder);
 return <section className="space-y-3" dir="rtl"><p className="text-sm">اقتباساتك المحفوظة مع مواضع الآيات والبيانات وملاحظاتك، على جهازك فقط.</p>
 <label className="block">الموضوع<select className="bayan-input" value={folder} onChange={e=>setFolder(e.target.value)}><option value="">جميع الموضوعات</option>{[...new Set(clips.map(c=>c.folder))].map(f=><option key={f}>{f}</option>)}</select></label><input type="search" className="bayan-input" aria-label="البحث في دفتر الباحث" value={query} onChange={e=>setQuery(e.target.value)}/>
 <button className="bayan-btn" disabled={!shown.length} onClick={()=>downloadBlob(new Blob([JSON.stringify(shown,null,2)],{type:'application/json'}),'research-notebook.json')}>تصدير الاقتباسات والمراجع</button>
 {!shown.length&&<p>حدد نصًا في القرآن أو البيان، ثم اختر «إضافة إلى دفتر الباحث».</p>}
 {shown.map(c=><article key={c.id} className="bayan-local-card"><small>{c.folder}</small><strong>{c.title}</strong><p className={c.kind==='verse'?'font-quran text-xl':'whitespace-pre-wrap'}>{c.quote}</p>{c.note&&<p>{c.note}</p>}{c.kind==='verse'&&notes.filter(n=>n.location.surah===c.surah&&n.location.ayah===c.ayah).map(n=><div key={n.id}><small>{n.title||'ملاحظة الآية'}</small><p>{n.text}</p>{n.audioDataUrl&&<audio controls preload="none" src={n.audioDataUrl} className="w-full"/>}</div>)}{c.kind==='bayan'&&<>{(bayanNotes[c.statementId]??[]).map((n,i)=><p key={i}>{n.text}</p>)}{audio.filter(a=>a.statementId===c.statementId).map(a=><LocalAudio audio={a} key={a.id}/>)}</>}{c.kind==='bayan'&&<a href={c.sourceUrl} target="_blank" rel="noreferrer">{c.date} · المصدر الأصلي</a>}<div className="bayan-row-actions"><button className="bayan-btn" onClick={()=>c.kind==='verse'?onVerse(c.surah,c.ayah):onBayan('bayan-'+c.year,c.page,{text:c.quote,label:c.title,sourceUrl:c.sourceUrl,statementId:c.statementId})}>فتح الموضع وملاحظاته</button><button className="bayan-btn" onClick={()=>{const note=prompt('تعديل الملاحظة',c.note??'');if(note===null)return;const next=clips.map(x=>x.id===c.id?{...x,note}:x);writeResearchClips(next);setClips(next)}}>تعديل الملاحظة</button><button className="bayan-btn" onClick={()=>{if(confirm('حذف الاقتباس من دفتر الباحث فقط؟')){const next=clips.filter(x=>x.id!==c.id);writeResearchClips(next);setClips(next);}}}>حذف</button></div></article>)}
 </section>
}
