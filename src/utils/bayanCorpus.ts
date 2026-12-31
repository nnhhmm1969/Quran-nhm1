import {locateBayanMatch} from './bayanMatchLocation';
import {createLocalTopicMatcher} from './localTopics';
import type { BayanPdfSummary, MatchedBayanQuote, PdfCitationRef } from '../types';
import { normalizeArabicLoose } from './bayanMatcher';
import { parseVerseQueryReference } from './arabicText';
import { SURAH_METADATA } from '../data/mushafMetadata';
import {createSmartTextMatcher,bestSearchTier,normalizeSearchText} from './smartTextSearch';

export const BAYAN_FORUM_URL = 'https://nasser-alyamani.org/forumdisplay.php?f=33';
export const BAYAN_CACHE = 'bayan-source-2005-2026-v1';
const BASE = '/bayan-data/';
export const SOURCE_BASE = BASE+'source-v1/';
type CorpusDoc = BayanPdfSummary & {year:number;bytes:number;indexBytes:number};
export type CorpusPage = {id:string;title:string;html:string;t:string;r:string[];u:string[];htmlSha256:string;textSha256:string;sourceSha256:string};
type VerseLinks = Record<string,[number,number][]>;
export type CorpusHit = PdfCitationRef & {score:number;refs:string[];sourceUrl?:string;corrections?:string[];matchText?:string;topicWords?:string[]};
const yearOf = (id:string) => /^bayan-(20\d\d)$/.exec(id)?.[1];
export const isCorpusPdf = (id:string) => !!yearOf(id);
export const corpusPdfUrl = (id:string, page=1) => BASE+'bayanat_for_'+yearOf(id)+'.pdf#page='+page;

async function cachedFetch(path:string, forceCache=true):Promise<Response>{
  const url=BASE+path;
  const cache=typeof caches!=='undefined' ? await caches.open(BAYAN_CACHE).catch(()=>null) : null;
  const prior=await cache?.match(url);
  if(prior) return prior;
  const res=await fetch(url);
  if(!res.ok || res.headers.get('content-type')?.includes('text/html')) throw new Error('ملفات البيان غير متاحة. اتصل بالإنترنت لتحميلها أولًا.');
  if(forceCache && cache) await cache.put(url,res.clone()).catch(()=>{});
  return res;
}
async function compressed<T>(name:string):Promise<T>{
 const res=await cachedFetch('source-v1/'+name);
 // Files end in .gz but some hosts transparently decompress HTTP encodings.
 const bytes=new Uint8Array(await res.arrayBuffer());
 const plain=bytes[0]===31 && bytes[1]===139 ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text() : new TextDecoder().decode(bytes);
 return JSON.parse(plain) as T;
}
let manifestPromise:Promise<CorpusDoc[]>|undefined;
export function getCorpusManifest(){
 return manifestPromise ??= cachedFetch('source-v1/manifest.json').then(r=>r.json()).then((x:unknown)=>Array.isArray(x)?x as CorpusDoc[]:[]).catch(e=>{manifestPromise=undefined;throw e});
}
let liens:Promise<VerseLinks>|undefined;
export function getVerseLinks(){return liens??=compressed<VerseLinks>('verse-links.json.gz').catch(e=>{liens=undefined;throw e})}
const memory=new Map<number,Promise<CorpusPage[]>>();
export function getCorpusPages(year:number) {
 let pending=memory.get(year);
 if(!pending){
  pending=compressed<CorpusPage[]>(year+'.json.gz').catch(e=>{memory.delete(year);throw e});
  memory.set(year,pending);
  if(memory.size>2) memory.delete(memory.keys().next().value!);
 }
 return pending;
}
export async function corpusPage(id:string,page:number,query=''){
 const year=Number(yearOf(id));
 const pages=await getCorpusPages(year);
 const needle=normalizeArabicLoose(query);
 return {page:{text:pages[page-1]?.t??''},matchingPages:needle?pages.flatMap((p,i)=>normalizeArabicLoose(p.t).includes(needle)?[i+1]:[]):null};
}
const stop=new Set('ما من في علي الي عن هل كيف اريد اريدني بين لي هذا هذه ذلك هو هي ان الله قال آيه ايه سوره سورة بيان البيان القرآني القران القرآن حق الحق موضوع اذكر اشرح'.split(' ').map(normalizeArabicLoose));
function terms(q:string){return [...new Set(normalizeArabicLoose(q).split(' ').filter(t=>t.length>2&&!stop.has(t)))];}
function excerpt(text:string,needles:string[],phrase?:string){
 const words=Array.from(text.matchAll(/\S+/g));
 const hit=phrase?locateBayanMatch(text,phrase):undefined;
 let at=hit?words.findIndex(w=>(w.index??0)+w[0].length>hit.start):words.findIndex(w=>needles.some(t=>normalizeArabicLoose(w[0]).includes(t)));
 if(at<0)at=0;
 const from=words[Math.max(0,at-15)]?.index??0;
 const last=words[Math.min(words.length-1,at+54)];
 const to=last?(last.index??0)+last[0].length:text.length;
 return (from>0?'… ':'')+text.slice(from,to)+(to<text.length?' …':'');
}
export async function searchCorpus(query:string,mode:'literal'|'partial'|'smart'='smart',limit=40,onProgress?:(complete:number,total:number)=>void):Promise<CorpusHit[]>{
 const docs=await getCorpusManifest();const needle=normalizeArabicLoose(query);const tokens=terms(query);const matcher=createSmartTextMatcher(query);
 if(!needle)return [];
 const refs=parseVerseQueryReference(query,SURAH_METADATA);
 const catalog=await (await import('./bayanReader')).getBayanCatalog();
 const byId=new Map(catalog.filter(e=>e.verified).map(e=>[e.id,e]));
 const byPage=new Map(catalog.filter(e=>e.verified&&e.sourcePage).map(e=>[e.year+':'+e.sourcePage,e]));
 // Exact verse references use the conservative precomputed quote index.
 if(refs?.ayah){const key=String(refs.surah)+':'+String(refs.ayah);
  const quran=await fetch('/preview-data/quran.json').then(r=>r.ok?r.json():null).catch(()=>null);
  const matchText=quran?.verses?.find((v:{id:string;text:string})=>v.id===key)?.text;
  return (await quotesForCorpusVerse(key,limit)).flatMap(q=>{const entry=byPage.get(Number(q.pdfId!.replace('bayan-',''))+':'+q.pageNumber);return entry?[{pdfId:q.pdfId!,title:entry.title,pageNumber:entry.sourcePage!,excerpt:matchText?excerpt(q.quoteText,terms(matchText),matchText):q.snippet,matchText,score:q.relevanceScore,refs:[key],sourceUrl:entry.sourceUrl,statementId:entry.id,date:entry.date,titleIsThread:entry.titleIsThread,dateIsPublication:entry.dateIsPublication}]:[]});}
 const hits:CorpusHit[]=[];const topic=mode==='smart'?createLocalTopicMatcher(query):null;
 for(let k=0;k<docs.length;k++){
  const doc=docs[k]; const pages=await getCorpusPages(doc.year);
  pages.forEach((p,i)=>{
   const normalized=normalizeSearchText(p.t);const direct=matcher.matchNormalized(normalized);const related=mode==='smart'&&!direct?topic?.matchNormalized(normalized):undefined;const hit=direct??related;if(!hit||(mode==='literal'&&hit.kind!=='exact')||(mode==='partial'&&hit.kind==='smart'))return;
   const score=hit.score;
   const entry=byId.get(p.id);if(!entry||entry.year!==doc.year||entry.sourcePage!==i+1)return;
   hits.push({pdfId:doc.id,title:entry.title,pageNumber:entry.sourcePage,excerpt:excerpt(p.t,hit.words.length?hit.words:tokens.length?tokens:[needle],hit.kind!=='smart'?hit.words.join(' '):undefined),score,matchText:related?hit.words[0]:hit.words.join(' '),topicWords:related?.words,corrections:hit.corrections,refs:p.r,sourceUrl:entry.sourceUrl,statementId:entry.id,date:entry.date,titleIsThread:entry.titleIsThread,dateIsPublication:entry.dateIsPublication});
  });
  hits.sort((a,b)=>b.score-a.score);hits.splice(limit);
  onProgress?.(k+1,docs.length);
  await new Promise(resolve=>setTimeout(resolve,0));
 }
 return mode==='smart'?bestSearchTier(hits,x=>x.score):hits;
}
export async function quotesForCorpusVerse(id:string,limit=30):Promise<MatchedBayanQuote[]>{
 const refs=(await getVerseLinks())[id]??[];
 const sources=refs.slice(0,limit);
 const result=await Promise.all(sources.map(async ([year,page],i)=>{
  const record=(await getCorpusPages(year))[page-1];
  return {id:'corpus-'+year+'-'+page,rank:i+1,sourceType:'pdf' as const,pdfId:'bayan-'+year,title:record?.title??'بيانات عام '+year,pageNumber:page,quoteText:record?.t??'',snippet:(record?.t??'').slice(0,250),relevanceScore:100,sourceUrl:record?.u[0]};
 }));
 return result;
}
export async function corpusVerseIds(surah:number){
 const links=await getVerseLinks();return Object.keys(links).filter(k=>k.startsWith(surah+':'));
}
export async function downloadCorpus(includePdfs:boolean,onProgress:(done:number,total:number)=>void){
 const docs=await getCorpusManifest();if(typeof caches==='undefined')throw new Error('المتصفح لا يدعم التخزين المحلي.');
 const cache=await caches.open(BAYAN_CACHE);
 const info=await (await cachedFetch('source-v1/image-map.json')).json() as Record<string,string>;
 const names=[...['manifest.json','verse-links.json.gz','verse-statements.json.gz','catalog.json','image-map.json',...docs.map(d=>d.year+'.json.gz'),...Object.values(info).map(f=>'images/'+f)].map(f=>'source-v1/'+f),...(includePdfs?docs.map(d=>d.fileName):[])];
 for(let i=0;i<names.length;i++){
  await cachedFetch(names[i]);
  if(!(await cache.match(BASE+names[i])))throw new Error('تعذر حفظ كل الملفات. تأكد من مساحة التخزين.');
  onProgress(i+1,names.length);
 }
}

// Ranked statement index groups all original pages and keeps the precise matching pages.
type IndexedBayanSource = {y:number;t:string;u:string;p?:number[]};
type StatementIndex = {version?:number;sources:IndexedBayanSource[];verses:Record<string,number[][]>};
export type VerseStatement = {year:number;title:string;sourceUrl:string;pages:number[];allPages:number[];occurrences:number};
let statementIndex:Promise<StatementIndex>|undefined;
async function getStatementIndex(){
 return statementIndex??=compressed<StatementIndex>('verse-statements.json.gz').catch(e=>{statementIndex=undefined;throw e});
}
export async function getStatementSources(){return (await getStatementIndex()).sources;}
export async function getVerseStatements(id:string):Promise<{items:VerseStatement[];grouped:boolean;ranked:boolean}>{
 try{
  const idx=await getStatementIndex();
  const items=(idx.verses[id]??[]).map(([source,...rest])=>{
   const s=idx.sources[source];const pages=idx.version===2?rest.slice(1):rest;const occurrences=idx.version===2?rest[0]:pages.length;
   return {year:s.y,title:s.t,sourceUrl:s.u,pages,allPages:s.p??pages,occurrences};
  });
  if(idx.version!==2)items.sort((a,b)=>b.pages.length-a.pages.length);
  return {grouped:true,ranked:idx.version===2,items};
 }catch{
  const refs=(await getVerseLinks())[id]??[];
  return {grouped:false,ranked:false,items:refs.map(([year,page])=>({year,title:'سلسلة بيانات عام '+year,sourceUrl:'',pages:[page],allPages:[page],occurrences:1}))};
 }
}

export async function downloadSourceYear(year:number,includePdf:boolean){
 const info=await (await cachedFetch('source-v1/image-map.json')).json() as Record<string,string>;
 const files=['source-v1/catalog.json','source-v1/manifest.json','source-v1/'+year+'.json.gz',...Object.values(info).map(f=>'source-v1/images/'+f),...(includePdf?['bayanat_for_'+year+'.pdf']:[])];
 for(const name of files)await cachedFetch(name);
}
