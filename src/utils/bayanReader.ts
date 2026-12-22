import {getCorpusPages,BAYAN_CACHE} from './bayanCorpus';
export type BayanEntry={id:string;year:number;title:string;date:string;sourceUrl:string;pages:number[];verified:boolean;pdfStart?:number;pdfEnd?:number;aliases?:{id:string;year:number;title:string;date:string;sourceUrl:string}[]};
const base='/bayan-data/encyclopedia/';
async function fetchStored<T>(url:string):Promise<T>{
 const cache=typeof caches==='undefined'?null:await caches.open(BAYAN_CACHE).catch(()=>null);
 let r=await cache?.match(url);
 if(!r){r=await fetch(url);if(!r.ok||r.headers.get('content-type')?.includes('text/html'))throw Error('تعذر تحميل البيان');await cache?.put(url,r.clone()).catch(()=>{});}
 return r.json();
}
let catalog:Promise<BayanEntry[]>|undefined;
export const getBayanCatalog=()=>catalog??=fetchStored<BayanEntry[]>(base+'catalog.json').catch(e=>{catalog=undefined;throw e});
const exact=new Map<number,Promise<Record<string,string>>>();
export async function getBayanChunks(e:BayanEntry):Promise<string[]>{
 if(e.verified){
  if(!exact.has(e.year))exact.set(e.year,fetchStored<Record<string,string>>(base+'exact-'+e.year+'.json').catch(err=>{exact.delete(e.year);throw err}));
  const text=(await exact.get(e.year)!)[e.id];if(!text)throw Error('النص الموثق غير متاح');
  // Preserve all whitespace and characters while flowing into manageable reading pages.
  const chunks:string[]=[];let start=0;
  while(start<text.length){let end=Math.min(start+1800,text.length);if(end<text.length){let cut=text.lastIndexOf('\n',end);if(cut<start+900)cut=text.lastIndexOf(' ',end);if(cut>start)end=cut+1;}chunks.push(text.slice(start,end));start=end;}
  return chunks;
 }
 const pages=await getCorpusPages(e.year);return e.pages.map(p=>pages[p-1]?.t??'');
}
export function bayanReference(text:string,e:Pick<BayanEntry,'title'|'date'|'sourceUrl'|'verified'>,short=false){
 return text+'\n\n'+(!short?'عنوان البيان: '+e.title+'\n':'')+'تاريخ البيان: '+(e.date||'غير مثبت في المصدر المتاح')+(!short?'\nرابط البيان: '+e.sourceUrl:'')+(e.verified?'':'\nالنص مستخرج من PDF ويحتاج مراجعة مع الأصل.');
}
export function copyBayanEvent(event:React.ClipboardEvent,e:BayanEntry){
 const s=window.getSelection();if(!s||s.isCollapsed)return;
 event.preventDefault();event.clipboardData.setData('text/plain',bayanReference(s.toString(),e));
}
export async function writeBayanClipboard(text:string){
 try{await navigator.clipboard.writeText(text);return;}catch{}
 const el=document.createElement('textarea');el.value=text;el.style.position='fixed';el.style.opacity='0';document.body.append(el);el.select();const ok=document.execCommand('copy');el.remove();if(!ok)throw Error('تعذر النسخ؛ استخدم النسخ اليدوي من النافذة.');
}
export const bayanPdfUrl=(e:BayanEntry)=>e.verified?base+e.year+'.pdf':'/bayan-data/bayanat_for_'+e.year+'.pdf';
export const bayanSourcePages=(e:BayanEntry)=>e.verified?Array.from({length:(e.pdfEnd??1)-(e.pdfStart??1)+1},(_,i)=>(e.pdfStart??1)+i):e.pages;
export function findBayanEntry(entries:BayanEntry[],year:number,page:number,sourceUrl?:string){return entries.find(e=>e.year===year&&sourceUrl&&e.id===sourceUrl.replace(/\/$/,'').split(/[=/]/).pop())??entries.find(e=>e.year===year&&e.pages.includes(page));}
export async function downloadBayanYear(year:number,includePdf:boolean){
 const files=[base+'catalog.json','/bayan-data/'+year+'.json.gz'];
 if(year===2005||year===2006)files.push(base+'exact-'+year+'.json');
 if(includePdf)files.push('/bayan-data/bayanat_for_'+year+'.pdf',...([2005,2006].includes(year)?[base+year+'.pdf']:[]));
 const cache=await caches.open(BAYAN_CACHE);
 for(const url of files){if(await cache.match(url))continue;const r=await fetch(url);if(!r.ok)throw Error('تعذر التنزيل');await cache.put(url,r);}
}
