import {PRINT_MIN_PT,PRINT_MAX_PT,boundedFontSize} from './fontSizing';
import type {BayanEntry} from './bayanReader';
import {toArabicDigits} from './arabicText';

export type PrintPart<T>={number:number;start:number;end:number;items:T[]};
export function splitPrintParts<T>(items:readonly T[],count:number):PrintPart<T>[]{
 const n=Number.isFinite(count)?Math.max(1,Math.min(5000,Math.floor(count))):1;
 const parts:PrintPart<T>[]=[];
 for(let i=0;i<items.length;i+=n)parts.push({number:parts.length+1,start:i+1,end:Math.min(i+n,items.length),items:items.slice(i,i+n)});
 return parts;
}
export function splitPdfPageRanges(total:number,count:number){
 if(!Number.isSafeInteger(total)||total<1)return [];
 const n=Number.isFinite(count)?Math.max(1,Math.min(total,Math.floor(count))):1;
 return Array.from({length:Math.ceil(total/n)},(_,i)=>({number:i+1,start:i*n+1,end:Math.min((i+1)*n,total)}));
}
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function safePrintSource(url:string){
 try{const u=new URL(url);return u.protocol==='https:'||u.protocol==='http:'?u.href:'';}catch{return '';}
}
export type PrintPreferences={fontSize:number;columns:1|2;lineHeight:number;margin:number};
export const defaultPrintPreferences:PrintPreferences={fontSize:11,columns:2,lineHeight:1.3,margin:8};
export type PrintStatement={entry:BayanEntry;text:string};
export function createBayanPrintHtml(statements:readonly PrintStatement[],heading:string,prefs:PrintPreferences){
 if(!statements.length)throw Error('لا توجد بيانات للطباعة.');
 if(statements.some(({entry,text})=>!entry.verified||!text.trim()||!safePrintSource(entry.sourceUrl)))throw Error('تعذر تجهيز بيان كامل موثّق؛ لم تُنشأ نسخة ناقصة.');
 const bounded=(n:number,min:number,max:number,fallback:number)=>Number.isFinite(n)?Math.max(min,Math.min(max,n)):fallback;
 const size=boundedFontSize(prefs.fontSize,PRINT_MIN_PT,PRINT_MAX_PT,11),margin=bounded(prefs.margin,5,20,8),leading=bounded(prefs.lineHeight,1.05,2,1.3),columns=prefs.columns===2?2:1;
 // The printable text is the original stored source, not a summary or edited quotation.
 // Titles, exact dates and direct URLs are separate from the body. No forced page
 // break between statements; the print engine fills each A4 page naturally.
 const content=statements.map(({entry:e,text})=>`<article><h2>${escape(e.title)}</h2><div class="meta">الإمام ناصر محمد اليماني · ${escape(e.date||'التاريخ غير مثبت في المصدر')} · ${escape(e.titleIsThread?'عنوان الموضوع في المصدر':'عنوان البيان')}</div><div class="body">${escape(text)}</div><p class="ref">المصدر: <a dir="ltr" href="${escape(safePrintSource(e.sourceUrl))}">${escape(e.sourceUrl)}</a></p></article>`).join('');
 return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(heading)}</title><style>
 @page{size:A4 portrait;margin:${margin}mm}
 *{box-sizing:border-box}html{color:#000;background:#fff;font-family:"Noto Naskh Arabic","Traditional Arabic","Times New Roman",serif}body{margin:0;font-size:${size}pt;line-height:${leading};direction:rtl}
 header{padding:0 0 3mm;border-bottom:1px solid #000;margin:0 0 3mm}h1{margin:0;font-size:1.4em}header p{margin:0;font-size:.9em}
 main{column-count:${columns};column-gap:5mm;column-fill:auto}article{margin:0 0 2.5mm;overflow-wrap:anywhere}h2{font-size:1.08em;margin:0 0 1mm;break-after:avoid;page-break-after:avoid}p{margin:0}.meta,.ref{font-size:.78em;line-height:1.25;break-inside:avoid}.meta{margin-bottom:1mm}.body{white-space:pre-wrap;text-align:justify;orphans:2;widows:2}.ref{border-bottom:1px solid #777;margin-top:1mm;padding-bottom:2mm;overflow-wrap:anywhere}a{color:#000;text-decoration:underline}
 @media screen{body{width:210mm;min-height:297mm;margin:0 auto;padding:${margin}mm;box-shadow:0 0 6px #ccc}main{column-fill:balance}}
 </style></head><body><header><h1>${escape(heading)}</h1><p>${toArabicDigits(statements.length)} بيان · النصوص من المصدر مع المراجع المباشرة</p></header><main>${content}</main></body></html>`;
}
