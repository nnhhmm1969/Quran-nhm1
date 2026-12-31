import {createLocalTopicMatcher} from './localTopics';
import { SurahMeta } from '../data/mushafMetadata';
import { parseVerseQueryReference, stripDiacriticsForSearch, fromArabicDigits } from './arabicText';
import { QuranVerse } from './quranParser';
import {createSmartTextMatcher,bestSearchTier} from './smartTextSearch';

// Orthographic alternate index only; never change source text. Superscript alef can
// correspond to a written alef in ordinary Arabic search.
const expandedSearch=(t:string)=>stripDiacriticsForSearch(t.replace(/ـ?ٰ/gu,"ا"));
const expandedCache=new WeakMap<QuranVerse,string>();
const contains=(v:QuranVerse,q:string)=>{if(v.searchText.includes(q))return true;let value=expandedCache.get(v);if(value===undefined){value=expandedSearch(v.text);expandedCache.set(v,value)}return value.includes(q);};
export interface SearchMatchItem {
  id: string;
  surah: number;
  ayah: number;
  surahName: string;
  text: string;
  kind: 'exact' | 'related';
  reason?: string;
}

export function searchQuranExact(
  verses: QuranVerse[],
  query: string,
  surahs: SurahMeta[]
): SearchMatchItem[] {
  const trimmed = query.trim();
  if (!trimmed || verses.length === 0) return [];

  const surahNameMap = new Map(surahs.map((s) => [s.number, s.name]));
  const results: SearchMatchItem[] = [];
  const seen = new Set<string>();

  // 1. Check direct Surah + Ayah reference (e.g. "البقرة 255", "2:255")
  const ref = parseVerseQueryReference(trimmed, surahs);
  if (ref) {
    if (ref.ayah) {
      const found = verses.find((v) => v.surah === ref.surah && v.ayah === ref.ayah);
      if (found) {
        seen.add(found.id);
        results.push({
          id: found.id,
          surah: found.surah,
          ayah: found.ayah,
          surahName: surahNameMap.get(found.surah) ?? `سورة ${found.surah}`,
          text: found.text,
          kind: 'exact',
        });
      }
    } else {
      for (const v of verses) {
        if (v.surah === ref.surah && !seen.has(v.id)) {
          seen.add(v.id);
          results.push({
            id: v.id,
            surah: v.surah,
            ayah: v.ayah,
            surahName: surahNameMap.get(v.surah) ?? `سورة ${v.surah}`,
            text: v.text,
            kind: 'exact',
          });
        }
      }
    }
  }

  // 2. Literal match across all surahs using the separate un-diacritized search index
  const normalizedQuery = stripDiacriticsForSearch(trimmed);
  if (normalizedQuery.length >= 1) {
    for (const v of verses) {
      if (seen.has(v.id)) continue;
      if (contains(v,normalizedQuery)) {
        seen.add(v.id);
        results.push({
          id: v.id,
          surah: v.surah,
          ayah: v.ayah,
          surahName: surahNameMap.get(v.surah) ?? `سورة ${v.surah}`,
          text: v.text, // verbatim Uthmani text from file
          kind: 'exact',
        });
      }
    }
  }

  return results;
}

export function verifyRecommendedReferences(
  refs: Array<{ surah: number; ayah: number; reason?: string }>,
  verseMap: Map<string, QuranVerse>,
  surahs: SurahMeta[],
  excludeIds?: Set<string>
): SearchMatchItem[] {
  const surahNameMap = new Map(surahs.map((s) => [s.number, s.name]));
  const verified: SearchMatchItem[] = [];
  const seen = new Set<string>(excludeIds ?? []);

  for (const r of refs) {
    const id = `${r.surah}:${r.ayah}`;
    if (seen.has(id)) continue;
    const verse = verseMap.get(id);
    if (!verse) continue; // Discard any reference not present in the imported file
    seen.add(id);
    verified.push({
      id: verse.id,
      surah: verse.surah,
      ayah: verse.ayah,
      surahName: surahNameMap.get(verse.surah) ?? `سورة ${verse.surah}`,
      text: verse.text, // verbatim Uthmani text from file
      kind: 'related',
      reason: r.reason,
    });
  }

  return verified;
}

/** Textual partial, normalized whole-word phrase, and local relevance search. */
export function searchQuranMode(verses:QuranVerse[],query:string,surahs:SurahMeta[],mode:'partial'|'exact'|'smart'):SearchMatchItem[]{
 const direct=searchQuranExact(verses,query,surahs);
 if(mode==='partial'||parseVerseQueryReference(query,surahs))return direct;
 const needle=stripDiacriticsForSearch(query).trim();
 if(!needle)return [];
 if(mode==='exact')return direct.filter(r=>[stripDiacriticsForSearch(r.text),expandedSearch(r.text)].some(t=>(' '+t+' ').includes(' '+needle+' ')));
 const typoRef=fromArabicDigits(query).trim().match(/^(.+?)\s+(\d{1,3})$/);
 if(typoRef){const m=createSmartTextMatcher(typoRef[1].replace(/(?:^|\s)(سورة|سوره|آية|ايه)(?=\s|$)/g,'').trim());const candidates=surahs.map(s=>({s,hit:m.match(s.name)})).filter(x=>x.hit&&Number(typoRef[2])<=x.s.ayahCount).sort((a,b)=>b.hit!.score-a.hit!.score);
  if(candidates.length&&(candidates.length===1||candidates[0].hit!.score>candidates[1].hit!.score)){const s=candidates[0].s;return searchQuranExact(verses,s.name+' '+typoRef[2],surahs).map(v=>({...v,reason:'تم تصحيح اسم السورة إلى '+s.name}));}}
 const matcher=createSmartTextMatcher(query);
 const names=new Map(surahs.map(s=>[s.number,s.name]));
 const directIds=new Set(direct.map(r=>r.id));
 const matches=verses.flatMap(v=>{
  const a=matcher.match(v.searchText),b=matcher.match(expandedSearch(v.text));const hit=(b?.score??0)>(a?.score??0)?b:a;
  if(!hit&&!directIds.has(v.id))return [];
  const score=hit?.score??220;
  return [{v,score,hit}];
 }).sort((a,b)=>b.score-a.score);
 if(!matches.length){const topic=createLocalTopicMatcher(query);return verses.flatMap(v=>{const hit=topic.match(expandedSearch(v.text));return hit?[{v,hit}]:[]}).sort((a,b)=>b.hit.score-a.hit.score).map(({v,hit})=>({id:v.id,surah:v.surah,ayah:v.ayah,surahName:names.get(v.surah)??String(v.surah),text:v.text,kind:'related' as const,reason:'صلة موضوعية محلية بحسب ألفاظ: '+hit.words.join('، ')}));}
 return bestSearchTier(matches,x=>x.score).map(({v,hit,score})=>({id:v.id,surah:v.surah,ayah:v.ayah,surahName:names.get(v.surah)??String(v.surah),text:v.text,kind:score>=220?'exact':'related',reason:hit?.corrections.length?'تصحيح إملائي محتمل: '+hit.corrections.join('، '):hit?.kind==='partial'?'مطابقة جزئية':score<220?'صلة الكلمات محليًا':undefined}));
}
