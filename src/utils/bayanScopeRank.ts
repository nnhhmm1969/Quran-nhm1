// Ranking uses consecutive Quran words before dispersed words, never raw hit count alone.
export type ScopeMatch = {longest:number;totalWords:number;distinct:number;occurrences:number;pages:number[];full:boolean;named?:boolean;kind:'full'|'partial'|'words'|'named'};
export function scopeWords(text:string):string[]{
 return (text.normalize('NFKC').replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g,'')
 .replace(/[ٱأإآىةؤئ]/g,c=>({'ٱ':'ا','أ':'ا','إ':'ا','آ':'ا','ى':'ي','ة':'ه','ؤ':'و','ئ':'ي'}[c]??c))
 .match(/[\u0621-\u064a]+/g)??[]);
}
type State={len:number;link:number;next:Map<string,number>};
export function createScopeMatcher(query:string,letter=false,reference?:string){
 const q=scopeWords(query),unique=new Set(q),name=reference?scopeWords(reference).join(' '):'',states:State[]=[{len:0,link:-1,next:new Map()}];let last=0;
 for(const word of q){
  const cur=states.length;states.push({len:states[last].len+1,link:0,next:new Map()});
  let p=last;while(p>=0&&!states[p].next.has(word)){states[p].next.set(word,cur);p=states[p].link;}
  if(p>=0){const i=states[p].next.get(word)!;
   if(states[p].len+1===states[i].len)states[cur].link=i;
   else{const clone=states.length;states.push({len:states[p].len+1,link:states[i].link,next:new Map(states[i].next)});
    while(p>=0&&states[p].next.get(word)===i){states[p].next.set(word,clone);p=states[p].link;}
    states[i].link=states[cur].link=clone;
   }
  }
  last=cur;
 }
 return {
  totalWords:q.length,
  match(pages:{page:number;text:string;header?:boolean}[]):ScopeMatch|null{
   if(!q.length)return null;
   let position=0,length=0,longest=0,occurrences=0,fullCount=0,named=false;const ring: number[]=new Array(Math.max(1,q.length));let seen=0;const found=new Set<string>(),matches=new Map<number,number>();
   // The longest contiguous excerpt is measured across pages of the same statement.
   const common=q.length>4&&(reference||q.slice(0,4).join(' ')==='بسم الله الرحمن الرحيم')?[
     ['بسم','الله','الرحمن','الرحيم'],['الحمد','لله','رب','العالمين'],
     ['الحمد','الله','رب','العالمين'],['رب','العالمين'],['الرحمن','الرحيم']
   ].filter(f=>q.join(' ').includes(f.join(' '))||f.join(' ')==='الحمد الله رب العالمين'&&q.join(' ').includes('الحمد لله رب العالمين')):[];
   const commonLead=new Set(common.map(f=>f[0]));
   const scan=(words:string[],page:number,lookahead:string[])=>{
    if(name&&((' '+words.join(' ')+' ').includes(' '+name+' ')||(name==='سوره الفاتحه'&&words.includes('الفاتحه')))){named=true;if(!matches.size)matches.set(page,0);}
    for(let i=0;i<words.length;i++){
     const word=words[i];ring[seen%ring.length]=page;seen++;

     const actual=letter&&q.length===1&&word.includes(q[0])?q[0]:word;
     if(unique.has(actual))found.add(actual);
     // Do not mistake standalone opening/closing formulas for a larger Quran excerpt.
     if(commonLead.has(word)){
      const f=common.find(f=>words.slice(i,i+f.length).join(' ')===f.join(' '));
      if(f){
       const at=q.findIndex((_,j)=>q.slice(j,j+f.length).join(' ')===f.join(' '));
       const next=at>=0?q.slice(at+f.length,at+f.length+2):[];
       const before=at>0?q.slice(Math.max(0,at-2),at):[];
       const continues=next.length>0&&words.slice(i+f.length,i+f.length+next.length).concat(lookahead).slice(0,next.length).join(' ')===next.join(' ');
       const preceded=before.length>0&&words.slice(Math.max(0,i-before.length),i).join(' ')===before.join(' ');
       if(!continues&&!preceded&&length<2){
        for(let j=0;j<f.length;j++){const w=words[i+j];if(unique.has(w))found.add(w);}
        if(longest<=1){if(longest<1){matches.clear();occurrences=0;}longest=1;occurrences++;matches.set(page,1);}
        position=0;length=0;i+=f.length-1;continue;
       }
      }
     }
     while(position!==0&&!states[position].next.has(actual)){position=states[position].link;length=Math.min(length,states[position].len);}
     const next=states[position].next.get(actual);
     if(next===undefined){position=0;length=0;continue;}
     position=next;length++;
     if(length>longest){longest=length;occurrences=0;matches.clear();}
     if(length===longest){
      occurrences++;
      const startPage=ring[(seen-length)%ring.length];matches.set(startPage,length);matches.set(page,length);
     }
     if(length===q.length)fullCount++;
    }
   };
   const tokens=pages.map(p=>scopeWords(p.text));
   for(let i=0;i<pages.length;i++){const p=pages[i];
    // Header included only on the first page; a header must never join the body into a false phrase.
    scan(tokens[i],p.page,p.header?[]:tokens[i+1]?.slice(0,2)??[]);
    if(p.header){position=0;length=0;}
   }
   if(!longest&&!named)return null;
   return {longest,totalWords:q.length,distinct:found.size,occurrences:fullCount||occurrences,pages:[...matches.keys()],full:longest===q.length,named,kind:longest===q.length?'full':longest>1?'partial':named?'named':'words'};
  }
 };
}
export function compareScopeMatches(a:ScopeMatch,b:ScopeMatch){
 return (Number(b.full)-Number(a.full))||(Number(b.longest>1)-Number(a.longest>1))||(b.longest>1||a.longest>1?b.longest-a.longest:0)||Number(b.named)-Number(a.named)||b.distinct-a.distinct||b.occurrences-a.occurrences;
}
