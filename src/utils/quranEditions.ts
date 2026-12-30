import {decodeQuranFileBytes,parseAndValidateQuranText,type QuranVerse} from './quranParser';
import {stripDiacriticsForSearch} from './arabicText';
export interface QuranEdition {id:string;name:string;verses:QuranVerse[];sourceFile:string;importedAt:string}
const letters=(s:string,expand=false)=>s.normalize('NFKC').replace(/ـ/g,'').replace(/ٰ/g,expand?'ا':'').replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u08d3-\u08ff]/g,'').replace(/[ٱأإآ]/g,'ا').replace(/[^\p{L}\s]/gu,'').replace(/\s+/g,' ').trim();
export function prepareEdition(raw:string,name:string,approved:QuranVerse[]):QuranEdition{
 if(approved.length!==6236)throw Error('انتظر اكتمال تحميل النص المعتمد أولاً.');
 let input=raw.trim();
 if(/^[\[{]/.test(input)&&!input.startsWith('{_')){
  try{const data=JSON.parse(input);const rows=Array.isArray(data)?data:data.verses;if(!Array.isArray(rows))throw Error();
   input=rows.map((r:unknown,i:number)=>{if(typeof r==='string'){const v=approved[i];return v?v.id.replace(':','|')+'|'+r:'';}const v=r as {surah:number;ayah:number;text:string};return v.surah+'|'+v.ayah+'|'+v.text;}).join('\n');
  }catch{throw Error('صيغة JSON غير معروفة. استخدم قائمة الآيات مع رقم السورة والآية والنص.');}
 }else if(!/<quran[\s>]|<sura\b|\{_\s*سورة/i.test(input)&&!/^\s*\d+\s*[|,\t]/m.test(input)){
  const lines=input.split(/\r?\n/).map(l=>l.trim()).filter(l=>l&&!l.startsWith('#'));
  if(lines.length===6236)input=lines.map((t,i)=>approved[i].id.replace(':','|')+'|'+t).join('\n');
 }
 const parsed=parseAndValidateQuranText(input);
 if(parsed.status!=='valid')throw Error(parsed.validation.errors.slice(0,3).join(' ')||'الملف غير مكتمل.');
 const verses=parsed.verses.map((v,i)=>{
  const a=approved[i];if(v.id!==a.id||![letters(a.text),letters(a.text,true)].some(n=>n===letters(v.text)||n===letters(v.text,true)))throw Error('اختلاف في النص عند الآية '+v.id+'؛ لم يُضف الملف حفاظًا على النص القرآني.');
  if(v.openingBasmala&&letters(v.openingBasmala)!==letters(approved[0].text))throw Error('البسملة غير مطابقة في '+v.id);
  return {...v,searchText:stripDiacriticsForSearch(v.text)};
 });
 return {id:crypto.randomUUID(),name:name.replace(/\.[^.]+$/,'').trim()||'نسخة نصية',sourceFile:name,verses,importedAt:new Date().toISOString()};
}
export async function importQuranEdition(file:File,approved:QuranVerse[]){if(file.size>30*1024*1024)throw Error('حجم الملف أكبر من 30 ميغابايت.');return prepareEdition(decodeQuranFileBytes(new Uint8Array(await file.arrayBuffer())),file.name,approved);}
