import {SearchAssist,rememberSearch} from './SearchAssist';
import type {BayanScopeQuery} from '../utils/bayanScopeSearch';
import {SearchHighlight} from './SearchHighlight';
import { BayanCorpusSearch } from './BayanCorpusSearch';
import { useState,useEffect } from 'react';
import {loadLocalJson,saveLocalJson} from '../utils/offlineStore';
import { Search, Sparkles, BookOpen, AlertCircle } from 'lucide-react';
import type { QuranVerse } from '../utils/quranParser';
import { SURAH_METADATA } from '../data/mushafMetadata';
import { searchQuranMode, type SearchMatchItem } from '../utils/searchEngine';
import { parseVerseQueryReference, toArabicDigits } from '../utils/arabicText';

interface SmartSearchViewProps {
  scope:'quran'|'bayan'|'all';
  semanticEnabled: boolean;
  quranLoaded: boolean;
  verses: QuranVerse[];
  onGoToVerse: (surah: number, ayah: number) => void;
  onOpenPdfPage: (id:string,page:number,match?:BayanScopeQuery)=>void;
}

export function SmartSearchView(props:SmartSearchViewProps){
  const [selected,setSelected]=useState<'quran'|'bayan'|null>(null);
  if(props.scope!=='all')return <SmartSearchPanel key={props.scope} {...props}/>;
  return <section dir="rtl" aria-label="اختيار قسم البحث" className="space-y-3">
    <div className="qk-search-domains">
      <button type="button" className="noon-action" aria-pressed={selected==='quran'} onClick={()=>setSelected('quran')}><BookOpen size={23}/>البحث في القرآن</button>
      <button type="button" className="noon-action" aria-pressed={selected==='bayan'} onClick={()=>setSelected('bayan')}><Search size={23}/>البحث في البيان</button>
    </div>
    {selected&&<SmartSearchPanel key={selected} {...props} scope={selected}/>}
  </section>
}
function SmartSearchPanel({
  scope,semanticEnabled,
  quranLoaded,
  verses,
  onGoToVerse,
  onOpenPdfPage,
}: SmartSearchViewProps) {
  const prior=loadLocalJson<{domain:'quran'|'bayan'|null;mode:'partial'|'exact'|'smart';query:string;results:SearchMatchItem[];searched:boolean}>('qk_search_recent',{domain:null,mode:'smart',query:'',results:[],searched:false});
  const domain=scope==='all'?null:scope;
  const [submitted,setSubmitted]=useState<{query:string;mode:'literal'|'partial'|'smart';serial:number}|null>(null);
  const [limit,setLimit]=useState(40);
  const [mode,setMode]=useState<'partial'|'exact'|'smart'>('smart');
  const [query, setQuery] = useState(prior.domain===domain?prior.query:'');
  const [exactResults, setExactResults] = useState<SearchMatchItem[]>([]);
  const [relatedResults, setRelatedResults] = useState<SearchMatchItem[]>([]);
  const [searched, setSearched] = useState(false);
  useEffect(()=>saveLocalJson("qk_search_recent",{domain,mode,query,results:exactResults.slice(0,40),searched}),[domain,mode,query,exactResults,searched]);
  const [loadingSemantic, setLoadingSemantic] = useState(false);
  const [semanticError, setSemanticError] = useState<string | null>(null);

  const runSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    rememberSearch('quran',trimmed);

    setSemanticError(null);
    setSearched(true);setLimit(40);
    if(scope==='all')setSubmitted(x=>({query:trimmed,mode:mode==='exact'?'literal':mode,serial:(x?.serial??0)+1}));

    if (!quranLoaded || verses.length === 0) {
      setExactResults([]);
      setRelatedResults([]);
      return;
    }

    // 1. Run exact un-diacritized search across all surahs + Surah/Ayah reference parser
    const exact = searchQuranMode(verses, trimmed, SURAH_METADATA,mode);
    setExactResults(exact);

    // 2. Run thematic/natural language search when query has spaces (and isn't a direct Surah/Ayah ref) or yields no literal matches
    const isDirectRef = Boolean(parseVerseQueryReference(trimmed, SURAH_METADATA));
    const looksNaturalLanguage = (!isDirectRef && trimmed.split(/\s+/).length >= 2) || exact.length === 0;
    if (mode==='smart' && semanticEnabled && looksNaturalLanguage && !exact.some(r=>r.kind==='exact')) {
      await fetchThematicMatches(trimmed, new Set(exact.map((r) => r.id)));
    } else {
      setRelatedResults([]);
    }
  };

  const fetchThematicMatches = async (searchText: string, excludeIds: Set<string>) => {
    setLoadingSemantic(true);
    setSemanticError(null);
    try {
      const res = await fetch('/api/search/semantic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: searchText }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'تعذّر البحث الموضوعي.');
      }
      const filtered = ((data.results ?? []) as SearchMatchItem[]).filter(
        (item) => !excludeIds.has(item.id)
      );
      setRelatedResults(filtered);
    } catch (err) {
      setSemanticError('تم عرض النتائج المحلية حسب صلة الكلمات؛ البحث الموضوعي عبر الخادم غير متاح الآن.');
    } finally {
      setLoadingSemantic(false);
    }
  };

  if(scope==='bayan')return <BayanCorpusSearch onOpenPdfPage={onOpenPdfPage} onGoToVerse={onGoToVerse}/>;
  return (
    <section aria-label="البحث الذكي" className="space-y-5">


      <div className="rounded-2xl bg-[#FAF3E1] dark:bg-[#132427] border-2 border-[#C8A24E]/80 p-5 space-y-4">
        <div>
          <h2 className="font-display-ar font-bold text-2xl flex items-center gap-2.5">
            <Search className="w-6 h-6 text-[#135D66] dark:text-[#57B8C4]" />
            <span>{scope==='all'?'البحث في القرآن والبيان':'البحث في القرآن'}</span>
          </h2>
          <p className="text-sm text-[#4F6264] dark:text-[#A3B8BA] mt-1">
            ابحث بكلمة أو عبارة من آية، أو اسم السورة ورقم الآية (مثل: البقرة ٢٥٥)، أو بصياغة طبيعية عن موضوع (مثل: آيات عن الصبر).
          </p>
        </div>

        <div className="flex gap-2 flex-wrap">{([['smart','ذكي (تلقائي)'],['exact','مطابق'],['partial','جزئي']] as const).map(([m,label])=><button type="button" key={m} aria-pressed={mode===m} className={'noon-action '+(m===mode?'!bg-[#135D66] !text-white':'')} onClick={()=>{setMode(m);setSearched(false);}}>{label}</button>)}</div>
        <form onSubmit={runSearch} className="qk-wide-search-form flex flex-col gap-2.5">
          <input
            type="search" aria-label="البحث"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full min-w-0 flex-1 h-14 px-4 rounded-xl bg-white/95 dark:bg-[#0D1A1C] border border-[#C8A24E] text-sm focus:outline-none focus:ring-2 focus:ring-[#135D66]"
          />
          <button
            type="submit"
            disabled={!query.trim()}
            className="h-12 px-6 rounded-xl bg-[#135D66] hover:bg-[#0F4C54] disabled:opacity-45 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span>بحث</span>
          </button>
        </form>
        <SearchAssist domain="quran" query={query} onQuery={setQuery}/>

        {!quranLoaded && (
          <div className="p-3 rounded-xl bg-[#FCEAE8]/85 dark:bg-[#3A181A]/65 border border-[#C95C5C]/50 text-xs flex items-center gap-2 text-[#8B1E24] dark:text-[#F5A8A8]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              ملف القرآن العثماني غير مستورد بعد. يرجى استيراده من قسم «القرآن» للبحث في الآيات والتحقق من المراجع.
            </span>
          </div>
        )}
      </div>

      {/* Results Area */}
      {searched && quranLoaded && (
        <div className="space-y-6">
          {/* Exact Textual Matches Across Surahs */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display-ar font-bold text-lg">
                نتائج القرآن ({toArabicDigits(exactResults.length+relatedResults.length)})
              </h3>
              {mode==='smart'&&semanticEnabled&&query.trim() && !exactResults.some(r=>r.kind==='exact') && relatedResults.length === 0 && !loadingSemantic && (
                <button
                  type="button"
                  onClick={() =>
                    fetchThematicMatches(query.trim(), new Set(exactResults.map((r) => r.id)))
                  }
                  className="px-3.5 py-1.5 rounded-xl bg-[#EBE1CA] dark:bg-[#1C3236] border border-[#C8A24E]/60 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#135D66] dark:text-[#68C7D2]" />
                  <span>جلب آيات ذات صلة بالموضوع</span>
                </button>
              )}
            </div>

            {exactResults.length === 0 ? (
              <p className="text-sm text-[#5A6B6D] dark:text-[#A3B8BA]">
                لم يُعثر على نتائج لهذا البحث.
              </p>
            ) : (
              <div className="space-y-2.5">
                {exactResults.slice(0,limit).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onGoToVerse(item.surah, item.ayah)}
                    className="w-full text-right rounded-2xl parchment-surface border border-[#C8A24E]/75 hover:border-[#135D66] p-4 space-y-2 transition-colors cursor-pointer block"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#135D66] dark:text-[#68C7D2]">
                        سورة {item.surahName} · الآية {toArabicDigits(item.ayah)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#5A6B6D] dark:text-[#A3B8BA]">
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>فتح الموضع</span>
                      </span>
                    </div>
                    <p className="font-quran text-2xl leading-loose"><SearchHighlight text={item.text} query={query}/></p>{item.reason&&<small className="block">{item.reason}</small>}
                  </button>
                ))}
                {exactResults.length>limit&&<button className="noon-action w-full" onClick={()=>setLimit(n=>n+40)}>عرض مزيد من النتائج · {toArabicDigits(exactResults.length-limit)}</button>}
              </div>
            )}
          </div>

          {/* Thematic / Related Verses ("آيات ذات صلة") Verified Against Imported File */}
          {(loadingSemantic || relatedResults.length > 0 || semanticError) && (
            <div className="space-y-3 pt-2 border-t border-[#C8A24E]/40">
              <h3 className="font-display-ar font-bold text-lg flex items-center gap-2 text-[#135D66] dark:text-[#68C7D2]">
                <Sparkles className="w-5 h-5" />
                <span>آيات ذات صلة</span>
              </h3>

              {loadingSemantic && (
                <p className="text-sm text-[#5A6B6D] dark:text-[#A3B8BA]">
                  جاري البحث الموضوعي ومطابقة المراجع مع ملف المصحف...
                </p>
              )}

              {semanticError && (
                <p className="text-xs text-[#9E2A2B] dark:text-[#F28B82]">{semanticError}</p>
              )}

              {relatedResults.length > 0 && (
                <div className="space-y-2.5">
                  {relatedResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onGoToVerse(item.surah, item.ayah)}
                      className="w-full text-right rounded-2xl bg-[#EEF7F8] dark:bg-[#142D31] border border-[#4AA1AC]/70 hover:border-[#135D66] p-4 space-y-2 transition-colors cursor-pointer block"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#0E4A52] dark:text-[#7CD8E3]">
                          آيات ذات صلة · سورة {item.surahName} · الآية {toArabicDigits(item.ayah)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#0E4A52] dark:text-[#7CD8E3]">
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>فتح الموضع</span>
                        </span>
                      </div>
                      <p className="font-quran text-2xl leading-loose"><SearchHighlight text={item.text} query={query}/></p>
                      {item.reason && (
                        <p className="text-xs text-[#435557] dark:text-[#BFD0D2]">{item.reason}</p>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {scope==='all'&&submitted&&<BayanCorpusSearch request={submitted} onOpenPdfPage={onOpenPdfPage} onGoToVerse={onGoToVerse}/>}
    </section>
  );
}
