import { SurahMeta } from '../data/mushafMetadata';
import { parseVerseQueryReference, stripDiacriticsForSearch } from './arabicText';
import { QuranVerse } from './quranParser';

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
      if (v.searchText.includes(normalizedQuery)) {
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
 if(mode==='exact')return direct.filter(r=>(' '+stripDiacriticsForSearch(r.text)+' ').includes(' '+needle+' '));
 const stop=new Set(['ما','من','في','عن','على','كيف','آيات','ايات','التي','موضوع']);
 const terms=[...new Set(needle.split(/\s+/).filter(t=>t.length>1&&!stop.has(t)))];
 const stems=terms.map(t=>t.length>=5?t.replace(/^(?:وال|بال|فال|كال|لل|ال)/,'').replace(/(?:ات|ون|ين|هما|هم|ها)$/,''):t);
 const names=new Map(surahs.map(s=>[s.number,s.name]));
 if(!terms.length)return direct;
 return verses.map(v=>({v,score:(v.searchText.includes(needle)?100:0)+terms.filter((t,i)=>v.searchText.includes(t)||(stems[i].length>=3&&v.searchText.includes(stems[i]))).length*10}))
 .filter(x=>x.score>=Math.max(10,Math.ceil(terms.length*.6)*10)).sort((a,b)=>b.score-a.score)
 .map(({v,score})=>({id:v.id,surah:v.surah,ayah:v.ayah,surahName:names.get(v.surah)??String(v.surah),text:v.text,kind:score>=100?'exact':'related',reason:score<100?'صلة الكلمات محلياً':undefined}));
}
