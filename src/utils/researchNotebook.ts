import {loadLocalJson} from './offlineStore';
type Base={title:string;quote:string;note?:string};
export type ResearchClipInput=Base&({kind:'verse';surah:number;ayah:number}|{kind:'bayan';statementId:string;year:number;page:number;sourceUrl:string;date:string});
export type ResearchClip=ResearchClipInput&{id:string;folder:string;created:string};
const KEY='qk_research_notebook_v1';
export function researchClips(){return loadLocalJson<ResearchClip[]>(KEY,[]);}
export function writeResearchClips(c:ResearchClip[]){localStorage.setItem(KEY,JSON.stringify(c));}
export function saveResearchClip(input:ResearchClipInput){
 const folder=window.prompt('إضافة إلى دفتر الباحث — اسم الموضوع أو البحث','بحثي');
 if(folder===null)return false;
 const note=window.prompt('ملاحظة خاصة على هذا الاقتباس (اختياري)','');
 if(note===null)return false;
 const clip={...input,id:crypto.randomUUID(),folder:folder.trim()||'بحثي',note:note.trim(),created:new Date().toISOString()};
 try{writeResearchClips([clip,...researchClips()]);return true;}catch{window.alert('تعذر الحفظ؛ تحقق من مساحة الجهاز.');return false;}
}
