import { getCorpusManifest, getCorpusPages, getStatementSources, type VerseStatement } from './bayanCorpus';
import { createScopeMatcher, compareScopeMatches, type ScopeMatch } from './bayanScopeRank';

export type ScopedBayanStatement=VerseStatement & {match:ScopeMatch};
export type BayanScopeQuery={text:string;label:string;letter?:boolean;reference?:string;legacyVerseId?:string};

export async function searchSelectionStatements(query:BayanScopeQuery,onProgress?:(done:number,total:number)=>void):Promise<ScopedBayanStatement[]>{
 const matcher=createScopeMatcher(query.text,query.letter,query.reference);
 if(!matcher.totalWords)return [];
 const [sources,docs]=await Promise.all([getStatementSources(),getCorpusManifest()]);
 if(!sources.some(s=>s.p?.length))throw new Error('حدّث تنزيل فهارس البيان أولًا.');
 const output:ScopedBayanStatement[]=[];
 for(let i=0;i<docs.length;i++){
  const doc=docs[i],pages=await getCorpusPages(doc.year);
  for(const source of sources.filter(s=>s.y===doc.year)){
   const allPages=source.p??[];
   const passages:{page:number;text:string;header?:boolean}[]=[];
   for(let k=0;k<allPages.length;k++){
    const page=allPages[k],raw=pages[page-1]?.t??'';
    const lines=raw.split('\n');
    // Running title belongs to the statement once. The body continues across page boundaries.
    if(k===0)passages.push({page,text:source.t,header:true});
    const text=lines.slice(1).filter(line=>!/(?:www\.)?n-ye\.me\/\d+\s*\d*\s*\/\s*\d+\s*$/.test(line.trim())).join('\n');
    passages.push({page,text});
   }
   const match=matcher.match(passages);
   if(match)output.push({year:source.y,title:source.t,sourceUrl:source.u,pages:match.pages.length?match.pages:allPages.slice(0,1),allPages,occurrences:match.occurrences,match});
  }
  onProgress?.(i+1,docs.length);
  // Fallback remains responsive if web workers are not available.
  await new Promise<void>(resolve=>setTimeout(resolve,0));
 }
 return output.sort((a,b)=>compareScopeMatches(a.match,b.match)||a.year-b.year||a.title.localeCompare(b.title,'ar'));
}
