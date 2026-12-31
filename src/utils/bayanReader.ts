import {getCorpusPages,BAYAN_CACHE,downloadSourceYear,SOURCE_BASE} from './bayanCorpus';
export type BayanEntry={id:string;year:number;title:string;date:string;sourceUrl:string;pages:number[];verified:boolean;sourcePage?:number;publishedAt?:string;titleIsThread?:boolean;dateIsPublication?:boolean;pdfStart?:number;pdfEnd?:number;aliases?:{id:string;year:number;title:string;date:string;sourceUrl:string}[]};
async function fetchStored<T>(url:string):Promise<T>{
 const cache=typeof caches==='undefined'?null:await caches.open(BAYAN_CACHE).catch(()=>null);
 let r=await cache?.match(url);
 if(!r){r=await fetch(url);if(!r.ok||r.headers.get('content-type')?.includes('text/html'))throw Error('تعذر تحميل البيان');await cache?.put(url,r.clone()).catch(()=>{});}
 return r.json();
}
let catalog:Promise<BayanEntry[]>|undefined;
export const getBayanCatalog=()=>catalog??=fetchStored<BayanEntry[]>(SOURCE_BASE+'catalog.json').catch(e=>{catalog=undefined;throw e});
export async function getBayanSource(e:BayanEntry){
 const pages=await getCorpusPages(e.year);
 const source=pages.find(p=>p.id===e.id);
 if(!source||!source.html||!source.t||!e.verified)throw Error('النص الأصلي غير متاح');
 return source;
}
export async function getBayanChunks(e:BayanEntry):Promise<string[]>{return [(await getBayanSource(e)).t];}
let imageMap:Promise<Record<string,string>>|undefined;
export const getBayanImageMap=()=>imageMap??=fetchStored<Record<string,string>>(SOURCE_BASE+'image-map.json').catch(e=>{imageMap=undefined;throw e});
export function bayanReference(text:string,e:Pick<BayanEntry,'title'|'date'|'sourceUrl'|'verified'|'titleIsThread'|'dateIsPublication'>,short=false){
 return text+'\n\n'+(!short?(e.titleIsThread?'عنوان الموضوع في المصدر: ':'عنوان البيان: ')+e.title+'\n':'')+(e.dateIsPublication?'تاريخ النشر في المصدر: ':'تاريخ البيان: ')+(e.date||'غير مثبت في المصدر المتاح')+(!short?'\nرابط البيان: '+e.sourceUrl:'')+(e.verified?'':'\nالنص مستخرج من PDF ويحتاج مراجعة مع الأصل.');
}
export function copyBayanEvent(event:React.ClipboardEvent,e:BayanEntry){
 const s=window.getSelection();if(!s||s.isCollapsed)return;
 event.preventDefault();event.clipboardData.setData('text/plain',bayanReference(s.toString(),e));
}
export async function writeBayanClipboard(text:string){
 try{await navigator.clipboard.writeText(text);return;}catch{}
 const el=document.createElement('textarea');el.value=text;el.style.position='fixed';el.style.opacity='0';document.body.append(el);el.select();const ok=document.execCommand('copy');el.remove();if(!ok)throw Error('تعذر النسخ؛ استخدم النسخ اليدوي من النافذة.');
}
export const bayanPdfUrl=(e:BayanEntry)=>'/bayan-data/bayanat_for_'+e.year+'.pdf';
export const bayanSourcePages=(e:BayanEntry)=>e.pages;
export function findBayanEntry(entries:BayanEntry[],year:number,page:number,sourceUrl?:string){
 if(sourceUrl)return entries.find(e=>e.sourceUrl===sourceUrl||e.id===sourceUrl.replace(/\/$/,'').split(/[=/]/).pop()||e.aliases?.some(a=>a.sourceUrl===sourceUrl));
 return entries.find(e=>e.year===year&&e.sourcePage===page)??entries.find(e=>e.year===year&&e.pages.includes(page));
}
export async function downloadBayanYear(year:number,includePdf:boolean){await downloadSourceYear(year,includePdf)}
