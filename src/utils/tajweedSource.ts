// Quran Foundation supplies annotated markup. Parse a small, literal grammar;
// never inject the provider's HTML into the reader and never change Quran text.
export type TajweedSegment={text:string;rule?:string};
export const TAJWEED_RULES=new Set(['ham_wasl','laam_shamsiyah','madda_normal','madda_permissible','madda_necessary','madda_obligatory','madda','ghunnah','qalqalah','ikhfa','ikhfa_shafawi','idgham_ghunnah','idgham_without_ghunnah','idgham_shafawi','idgham_mutajanisayn','idgham_mutaqaribayn','iqlab','slnt','silent','idgham','izhar','izhar_shafawi']);
export function parseTajweedSource(markup:string):TajweedSegment[]{
 if(typeof markup!=='string'||markup.length>20000)throw Error('Invalid annotated verse');
 // The documented end marker is not part of the ayah text.
 const text=markup.replace(/\s*<span\s+class=(?:"end"|'end'|end)>[٠-٩0-9]+<\/span>\s*$/u,'');
 const pieces:TajweedSegment[]=[];const re=/<tajweed\s+class=(?:"([a-z_]+)"|'([a-z_]+)'|([a-z_]+))>([^<>]+)<\/tajweed>/gu;
 let position=0;
 function add(value:string,rule?:string){if(/[<>&]/u.test(value))throw Error('Unexpected annotation markup');if(value)pieces.push({text:value,...(rule?{rule}:{})});}
 for(const m of text.matchAll(re)){add(text.slice(position,m.index));const rule=m[1]??m[2]??m[3];if(!TAJWEED_RULES.has(rule))throw Error('Unrecognized rule');add(m[4],rule);position=m.index!+m[0].length;}
 add(text.slice(position));if(!pieces.length)throw Error('Empty annotated verse');return pieces;
}
export function matchesApprovedVerse(segments:TajweedSegment[],approved:string){
 // Reject even a diacritic or orthography mismatch. Only normalize Unicode
 // canonical equivalence and whitespace, never normalize Arabic letters.
 const normalize=(x:string)=>x.normalize('NFC').replace(/\s+/gu,' ').trim();
 return normalize(segments.map(p=>p.text).join(''))===normalize(approved);
}
