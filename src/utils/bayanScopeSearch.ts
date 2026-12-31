import { getCorpusManifest, getCorpusPages, getStatementSources, type VerseStatement } from './bayanCorpus';
import { createScopeMatcher, compareScopeMatches, type ScopeMatch } from './bayanScopeRank';

export type ScopedBayanStatement=VerseStatement & {match:ScopeMatch};
export type BayanScopeQuery={text:string;label:string;letter?:boolean;reference?:string;legacyVerseId?:string;search?:boolean;sourceUrl?:string;statementId?:string};

export async function searchSelectionStatements(query:BayanScopeQuery,onProgress?:(done:number,total:number)=>void):Promise<ScopedBayanStatement[]>{
 const matcher=createScopeMatcher(query.text,query.letter,query.reference);
 const alt=query.text.includes('ٰ')?createScopeMatcher(query.text.replace(/ـ?ٰ/gu,'ا'),query.letter,query.reference):null;
 if(!matcher.totalWords)return [];
 const [sources,docs]=await Promise.all([getStatementSources(),getCorpusManifest()]);
 if(!sources.some(s=>s.p?.length))throw new Error('حدّث تنزيل فهارس البيان أولًا.');
 const output:ScopedBayanStatement[]=[];
 const byYear=new Map<number,typeof sources>();for(const source of sources){const list=byYear.get(source.y)??[];list.push(source);byYear.set(source.y,list);}
 for(let i=0;i<docs.length;i++){
  const doc=docs[i],pages=await getCorpusPages(doc.year);
  for(const source of byYear.get(doc.year)??[]){
   const allPages=source.p??[];
   const passages:{page:number;text:string;header?:boolean}[]=[];
   for(let k=0;k<allPages.length;k++){
    const page=allPages[k],raw=pages[page-1]?.t??'';
    // The verified web record is the complete statement; never drop its first line.
    if(k===0)passages.push({page,text:source.t,header:true});
    passages.push({page,text:raw});
   }
   const first=matcher.match(passages);const alternative=first?.full?null:alt?.match(passages);const match=alternative&&(!first||compareScopeMatches(alternative,first)<0)?alternative:first;
   if(match)output.push({year:source.y,title:source.t,sourceUrl:source.u,pages:match.pages.length?match.pages:allPages.slice(0,1),allPages,occurrences:match.occurrences,match});
  }
  onProgress?.(i+1,docs.length);
  // Fallback remains responsive if web workers are not available.
  await new Promise<void>(resolve=>setTimeout(resolve,0));
 }
 return output.sort((a,b)=>compareScopeMatches(a.match,b.match)||a.year-b.year||a.title.localeCompare(b.title,'ar'));
}
