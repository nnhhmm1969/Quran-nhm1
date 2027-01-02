import {saveResearchClip} from '../utils/researchNotebook';
import {SelectionHandle} from './SelectionHandle';
import {SelectionMagnifier,useSelectionLoupe} from './SelectionMagnifier';
import {readWordBoxes,nearestQuranWord,wordEndpoint,gripOffset,gripTarget,isSelectionTap,SELECTION_HOLD_MS,SELECTION_SLOP,type WordBox,type HandlePoint,type GripOffset} from '../utils/selectionGeometry';
import {selectionPageEdges} from '../utils/selectionPage';
import {exportAyahAudio,officialAudioFile} from '../utils/audioExport';
import {downloadBlob} from '../utils/bayanPersonal';
import {availableReadingHeight,fittedLeafScale,boundedReadingSize,readingSizeBounds,mushafTextRatio} from '../utils/readerLayout';
import { searchQuranMode } from '../utils/searchEngine';
import { SURAH_METADATA } from '../data/mushafMetadata';
import { SearchHighlight } from './SearchHighlight';
import {exactTajweedWords,localTajweed,tajweedColor,type TajweedDataset} from '../utils/tajweedDisplay';
import {loadTajweedAnnotations} from '../utils/offlineStore';
import {useBackLayer,requestAppBack} from '../utils/backNavigation';
import {MushafLeaf,LEAF_WIDTH,LEAF_HEIGHT} from './MushafLeaf';
import {getRecording,makeRecordedTimeline,recordedAtTime,recordedSelectionBounds,downloadSyncedAudio,localSyncedAudio,verifiedStreamingUrl,officialAudioAvailable,officialAudioAudit,RECORDED_SYNC_SOURCE} from '../utils/recordedSync';
import { noteCoversVerse, noteHighlight } from '../utils/readingEnhancements';
import { ReadingSizeControl } from './ReadingSizeControl';
import { corpusVerseIds } from '../utils/bayanCorpus';
import { BayanVerseList } from './BayanVerseList';
import {createScopeMatcher,compareScopeMatches} from '../utils/bayanScopeRank';
import { PAGE_STARTS, pageForIndex, readingSpread } from '../data/pageStarts';
import { loadLocalAudio, saveLocalAudio, loadLocalJson, saveLocalJson } from '../utils/offlineStore';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  BookOpen, MoreVertical, ChevronDown, ArrowRight, Bookmark,
  List,
  CheckCircle2,
  RotateCcw,
  Star,
  Volume2,
  Copy,
  NotebookPen,
  Mic,
  BookMarked,
  X,
  Upload,
  ExternalLink,
  AlertTriangle,
  Square,
  Play,
  Pause,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import {
  decodeQuranFileBytes,
  type QuranVerse,
  type QuranValidationSummary,
  TANZIL_DOWNLOAD_URL,
  TANZIL_URL,
} from '../utils/quranParser';
import {
  JUZ_METADATA,
  getJuzForVerse,
  getSurahMeta,
} from '../data/mushafMetadata';
import {
} from '../data/islamSobhiAudio';
import {
  segmentArabicWordLetters,
  toArabicDigits,
  tokenizeAyahWords,
} from '../utils/arabicText';
import {
  findQuotesForVerse,
  getVerseIdsWithBayanInSurah,
} from '../utils/bayanMatcher';
import type {
  AppSettings, NoteItem,
  BayanItem,
  MatchedBayanQuote,
  ReciterConfig,
  SelectionScope,
  TextLocationRef,
  VerseMarkers,
} from '../types';
import { AyahMedallion } from './AyahMedallion';
import { QuranIndexDrawer } from './QuranIndexDrawer';

export type ReaderTool = {kind:'quiet'} | {kind:'ribbons'} | {kind:'journey';query:string};

interface QuranViewProps {
  initialTool?: ReaderTool;
  onInitialToolOpened: () => void;
  pageMode: boolean;
  notes: NoteItem[];
  onExit:()=>void;
  onEditNote:(note:NoteItem)=>void;
  audioOnOpen: boolean;
  onAudioOpened: () => void;
  quranStatus: 'loading' | 'valid' | 'missing' | 'invalid';
  verses: QuranVerse[];
  copyrightNotice: string[];
  validationSummary?: QuranValidationSummary;
  importError?: string | null;
  onImportQuranFile: (rawText: string) => Promise<void>;
  currentSurah: number;
  focusedAyah?: number | null;
  onChangePosition: (surah: number, ayah?: number | null) => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onOpenReadingSettings: () => void;
  markers: VerseMarkers;
  onToggleMarker: (type: keyof VerseMarkers, verseId: string) => void;
  bayanItems: BayanItem[];
  bayanPdfCount: number;
  reciters: ReciterConfig[];
  onOpenNoteModal: (loc: TextLocationRef, verseText: string) => void;
  onOpenRecordingModal: (loc: TextLocationRef) => void;
  onOpenPdfPage: (pdfId: string, pageNumber: number) => void;
  onGoToBayanSection: () => void;
  onGoToHifz: (verse:QuranVerse) => void;
}

interface AyahMenuTarget {
  verse: QuranVerse;
  wordIndex?: number;
  wordText?: string;
  letterIndex?: number;
  letterText?: string;
  x: number;
  y: number;
  range?: {text:string;endSurah:number;endAyah:number;endWordIndex:number};
}

function formatAudioClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '٠:٠٠';
  const total = Math.floor(sec);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => toArabicDigits(String(n).padStart(2, '0'));
  if (hrs > 0) {
    return `${toArabicDigits(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${toArabicDigits(mins)}:${pad(secs)}`;
}

function getDynamicQuoteModalSize(quoteLength: number): string {
  if (quoteLength <= 180) return 'max-w-md';
  if (quoteLength <= 550) return 'max-w-xl';
  if (quoteLength <= 1100) return 'max-w-3xl';
  return 'max-w-4xl';
}

export function QuranView({
  pageMode, audioOnOpen, onAudioOpened, notes, onExit, onEditNote, initialTool, onInitialToolOpened,
  quranStatus,
  verses,
  copyrightNotice,
  validationSummary,
  importError,
  onImportQuranFile,
  currentSurah,
  focusedAyah,
  onChangePosition,
  settings,
  onUpdateSettings,
  onOpenReadingSettings,
  markers,
  onToggleMarker,
  bayanItems,
  bayanPdfCount,
  reciters,
  onOpenNoteModal,
  onOpenRecordingModal,
  onOpenPdfPage,
  onGoToBayanSection, onGoToHifz,
}: QuranViewProps) {
  const [fullPage, setFullPage] = useState(false);
  const [quiet,setQuiet]=useState(false);
  const [journey,setJourney]=useState('');
  const [journeyLimit,setJourneyLimit]=useState(40);
  const [journeyBayan,setJourneyBayan]=useState(false);
  useEffect(()=>setJourneyBayan(false),[journey]);
  const [savedWord,setSavedWord]=useState<{surah:number;ayah:number;wordIndex:number}|null>(()=>loadLocalJson('qk_resume_word',null));
  const [namedRibbons,setNamedRibbons]=useState<{name:string;color:string;surah:number;ayah:number;wordIndex?:number}[]>(()=>loadLocalJson('qk_named_ribbons',[]));
  const [ribbonsOpen,setRibbonsOpen]=useState(false);
  const [ribbonName,setRibbonName]=useState('');
  const [ribbonColor,setRibbonColor]=useState('#a43742');
  const [ribbonTarget,setRibbonTarget]=useState<{surah:number;ayah:number;wordIndex?:number}|null>(null);
  const storeRibbons=(next:typeof namedRibbons)=>{setNamedRibbons(next);saveLocalJson('qk_named_ribbons',next);};
  const journeyHits=useMemo(()=>journey?searchQuranMode(verses,journey,SURAH_METADATA,'smart'):[],[journey,verses]);

  const [tajweedData,setTajweedData]=useState<TajweedDataset>({});
  useEffect(()=>{let active=true;void loadTajweedAnnotations().then(d=>{if(active)setTajweedData(d);});return()=>{active=false;};},[]);
  const [readerOptions,setReaderOptions]=useState(false);
  const [audioExpanded,setAudioExpanded]=useState(false);
  const [noteVerse,setNoteVerse]=useState<QuranVerse|null>(null);
  const [ribbonPage,setRibbonPage]=useState(()=>loadLocalJson('qk_mushaf_ribbon',0));
  const [keepAwake,setKeepAwake]=useState(false);
  useEffect(()=>{let lock:any;let gone=false; if(keepAwake&&'wakeLock' in navigator){(navigator as any).wakeLock.request('screen').then((l:any)=>{if(gone)l.release();else lock=l;}).catch(()=>{});}return()=>{gone=true;lock?.release();};},[keepAwake]);
  useEffect(()=>{setFullPage(false);setReaderOptions(false);},[pageMode]);
  useEffect(()=>{
    if(!initialTool)return;
    if(initialTool.kind==='quiet'){setQuiet(true);setFullPage(true);}
    else if(initialTool.kind==='ribbons'){setRibbonTarget({surah:currentSurah,ayah:focusedAyah??1});setRibbonsOpen(true);}
    else if(initialTool.kind==='journey'){setJourney(initialTool.query);setJourneyLimit(40);}
    onInitialToolOpened();
  },[initialTool]);
  const twoPages=pageMode?settings.mushafTwoPages:settings.digitalTwoPages;
  const setTwoPages=(v:boolean)=>{onUpdateSettings(pageMode?{mushafTwoPages:v}:{digitalTwoPages:v});};

  const pinch=useRef<{distance:number,size:number,next:number}|null>(null);
  const [pinchStart,setPinchStart]=useState(false);
  const autoFit=settings.autoFit!==false;
  const [fitSize,setFitSize]=useState(23);
  const manualSize=pageMode?(twoPages?settings.mushafSpreadSize:settings.mushafFontSize):(twoPages?settings.digitalSpreadSize:settings.fontSize);
  const size=autoFit?(pageMode?(twoPages?10:16):fitSize):boundedReadingSize(manualSize,pageMode,twoPages);
  const sizeBounds=readingSizeBounds(pageMode,twoPages);
  const changeSize=(n:number)=>{if(!Number.isFinite(n))return;n=boundedReadingSize(n,pageMode,twoPages);onUpdateSettings({autoFit:false,...(pageMode?(twoPages?{mushafSpreadSize:n}:{mushafFontSize:n}):(twoPages?{digitalSpreadSize:n}:{fontSize:n}))});};
  const bookViewport=useRef<HTMLDivElement>(null);
  const [bookWidth,setBookWidth]=useState(360);
  const [availableHeight,setAvailableHeight]=useState(500);
  useLayoutEffect(()=>{
    if(!bookViewport.current)return;
    const element=bookViewport.current;
    const root=element.closest('.noon-reader-shell');
    let raf=0;
    const measure=()=>{
      const rect=element.getBoundingClientRect(),vv=window.visualViewport;
      const vh=(vv?.scale??1)>1.01?window.innerHeight:((vv?.height??window.innerHeight)+(vv?.offsetTop??0));
      const nav=root?.querySelector<HTMLElement>('.noon-reader-nav'),audio=root?.querySelector<HTMLElement>('.noon-audio-mini');
      const bottom=document.querySelector<HTMLElement>('.noon-bottom');
      const navH=quiet?0:(nav?.offsetHeight??44);
      const bottomH=fullPage?0:Math.max(0,vh-(bottom?.getBoundingClientRect().top??(vh-58)));
      const audioH=quiet?0:(audio?.offsetHeight??0);
      const top=fullPage&&pageMode?Math.max(0,rect.top):Math.max(0,rect.top);
      setBookWidth(Math.floor(element.clientWidth));
      setAvailableHeight(availableReadingHeight(vh,top,bottomH,navH+audioH,16));
    };
    const schedule=()=>{if(!raf)raf=requestAnimationFrame(()=>{raf=0;measure()});};
    measure();const observer=new ResizeObserver(schedule);
    observer.observe(element);
    const mutation=new MutationObserver(()=>{const audio=root?.querySelector(".noon-audio-mini");if(audio)observer.observe(audio);schedule();});if(root)mutation.observe(root,{childList:true});
    for(const item of [root?.querySelector('.noon-reader-nav'),root?.querySelector('.noon-audio-mini'),document.querySelector('.noon-bottom')])if(item)observer.observe(item);
    window.addEventListener("resize",schedule);window.visualViewport?.addEventListener("resize",schedule);
    return()=>{mutation.disconnect();observer.disconnect();cancelAnimationFrame(raf);window.removeEventListener("resize",schedule);window.visualViewport?.removeEventListener("resize",schedule);};
  },[pageMode,fullPage,twoPages,quiet]);
  const bookZoom=mushafTextRatio(size,twoPages);
  // The page and ornaments only fit the viewport; manual zoom never alters them.
  const leafScale=fittedLeafScale(bookWidth,availableHeight,LEAF_WIDTH,LEAF_HEIGHT,twoPages?2:1);
  const chosenReciter = reciters.find(r=>r.id===settings.selectedReciterId) ?? reciters[0];
  const selectedPage = pageForIndex(Math.max(0, verses.findIndex(v=>v.surah===currentSurah && v.ayah===(focusedAyah??1))));
  const shownPages = readingSpread(selectedPage,twoPages);
  const firstPage = shownPages[0];
  const pageGroups = useMemo(()=>shownPages.map(page=>({page,items:verses.slice(PAGE_STARTS[page-1],PAGE_STARTS[page]??verses.length)})),[verses,firstPage,shownPages.length]);
  const turnDirection=useRef(1);
  const changePage = (page:number) => { turnDirection.current=page>=firstPage?1:-1; const v=verses[PAGE_STARTS[Math.max(1,Math.min(604,page))-1]]; if(v){onChangePosition(v.surah,v.ayah);} };
  const [indexOpen, setIndexOpen] = useState(false);


  const [replaceDrawerOpen, setReplaceDrawerOpen] = useState(false);
  const [replaceSuccess, setReplaceSuccess] = useState<string | null>(null);
  const [scopeChoice, setScopeChoice] = useState<SelectionScope>('ayah');
  const [contextMenu, setContextMenu] = useState<AyahMenuTarget | null>(null);
  const [bayanPopoverOpen, setBayanPopoverOpen] = useState(false);
  const [activeQuoteModal, setActiveQuoteModal] = useState<MatchedBayanQuote | null>(null);

  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);

  // Synchronized Audio Playback State
  const [audioVisible, setAudioVisible] = useState(false);
  const [continueClip,setContinueClip]=useState<{surah:number;end:number;ayah:number}|null>(null);
  const [exportTarget,setExportTarget]=useState<{surah:number;ayah:number;endSurah:number;endAyah:number}|null>(null);
  const [exportFormat,setExportFormat]=useState<'mp3'|'wav'>('mp3');
  const [exportBusy,setExportBusy]=useState(false),[exportError,setExportError]=useState('');
  const [surahFile,setSurahFile]=useState<{blob:Blob;name:string}|null>(null);
  const [surahExportBusy,setSurahExportBusy]=useState(false);
  const [exportFiles,setExportFiles]=useState<{name:string;blob:Blob}[]>([]);
  const prepareExport=async()=>{if(!exportTarget)return;setExportBusy(true);setExportFiles([]);setExportError('');try{
    const files:{name:string;blob:Blob}[]=[];
    for(let n=exportTarget.surah;n<=exportTarget.endSurah;n++){const first=n===exportTarget.surah?exportTarget.ayah:1,last=n===exportTarget.endSurah?exportTarget.endAyah:getSurahMeta(n)?.ayahCount??1;
      const blob=await exportAyahAudio(verses,n,first,last,exportFormat);files.push({name:'Islam-Sobhi-'+n+'-'+first+'-'+last+'.'+exportFormat,blob});}
    setExportFiles(files);
  }catch(err){setExportError((err as Error).message);}finally{setExportBusy(false);}};

  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [syncMode,setSyncMode]=useState<'none'|'words'|'ayahs'>('none');
  const [recorded,setRecorded]=useState<ReturnType<typeof makeRecordedTimeline>>({words:[],ayahs:[]});
  const [timingNotice,setTimingNotice]=useState('');
  const audioGeneration=useRef(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [introOffsetSec, setIntroOffsetSec] = useState(0);
  const [playingSurah, setPlayingSurah] = useState<number | null>(null);

  const selectionTimerRef = useRef<number|null>(null);
  const pressRef=useRef<{target:AyahMenuTarget;started:number;moved:boolean;pointerId:number;touch?:boolean;selectedTap?:boolean;activated?:boolean}|null>(null);
  const [selection,setSelection]=useState<{anchor:number;end:number}|null>(null);
  const selectionRef=useRef<{anchor:number;end:number}|null>(null);
  const readingRef=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    if(pageMode||!autoFit||!readingRef.current)return;
    let stopped=false;
    const fit=()=>{const el=readingRef.current;if(!el||stopped)return;
      const box=el.parentElement;if(!box)return;
      let lo=9,hi=56;
      const fits=(n:number)=>{box.style.fontSize=n+'px';return el.scrollHeight<=availableHeight&&el.scrollWidth<=el.clientWidth+2;};
      for(let i=0;i<10;i++){const mid=(lo+hi)/2;if(fits(mid))lo=mid;else hi=mid;}
      const n=Math.max(9,Math.floor(lo*10)/10);box.style.fontSize=n+'px';setFitSize(n);
    };
    fit();void document.fonts.ready.then(fit);return()=>{stopped=true;};
  },[pageMode,autoFit,availableHeight,bookWidth,firstPage,twoPages,settings.showTajweed,settings.typography,settings.quranWeight]);
  useLayoutEffect(()=>{
    const el=readingRef.current;
    if(!el||selectionRef.current||settings.pageTurnAnimation===false||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    el.getAnimations().forEach(a=>a.cancel());
    el.animate([{transform:'perspective(1100px) rotateY('+(-turnDirection.current*24)+'deg)',opacity:.72,filter:'drop-shadow(5px 1px 8px #0003)'},{transform:'perspective(1100px) rotateY(0deg)',opacity:1,filter:'none'}],{duration:210,easing:'cubic-bezier(.2,.7,.25,1)'});
  },[firstPage,settings.pageTurnAnimation]);

  const touchMoveRef=useRef<(e:TouchEvent)=>void>(()=>{});
  const [handlePoints,setHandlePoints]=useState<{anchor:HandlePoint|null;end:HandlePoint|null}|null>(null);
  const loupe=useSelectionLoupe();
  const wordBoxes=useRef<WordBox[]>([]);const [selecting,setSelecting]=useState(false);const moveFrame=useRef(0);const pendingRange=useRef<{anchor:number;end:number}|null>(null);
  const swipeRef=useRef<{x:number;y:number;time:number}|null>(null);
  const handleDrag=useRef<{which:'anchor'|'end';id:number;offset:GripOffset}|null>(null);

  const setRange=(r:{anchor:number;end:number}|null)=>{
    if(!r){loupe.hide();if(moveFrame.current)cancelAnimationFrame(moveFrame.current);moveFrame.current=0;pendingRange.current=null;setSelecting(false);}
    const old=selectionRef.current;if((!r&&!old)||(r&&old&&r.anchor===old.anchor&&r.end===old.end))return;
    selectionRef.current=r;setSelection(r);
  };
  const queueRange=(r:{anchor:number;end:number})=>{
    pendingRange.current=r;if(moveFrame.current)return;
    moveFrame.current=requestAnimationFrame(()=>{moveFrame.current=0;const next=pendingRange.current;pendingRange.current=null;if(next)setRange(next);});
  };
  const finishRangeMove=()=>{if(moveFrame.current)cancelAnimationFrame(moveFrame.current);moveFrame.current=0;const next=pendingRange.current;pendingRange.current=null;if(next)setRange(next);};
  const refreshWordBoxes=()=>{wordBoxes.current=readingRef.current?readWordBoxes(readingRef.current):[];};

  // Close the single topmost reading layer. Parent modals have priority.
  const readingBack=()=>{
    if(journey)setJourney('');
    else if(ribbonsOpen)setRibbonsOpen(false);
    else if(activeQuoteModal)setActiveQuoteModal(null);
    else if(bayanPopoverOpen)setBayanPopoverOpen(false);
    else if(noteVerse)setNoteVerse(null);
    else if(replaceDrawerOpen)setReplaceDrawerOpen(false);
    else if(contextMenu)setContextMenu(null);
    else if(indexOpen)setIndexOpen(false);
    else if(readerOptions)setReaderOptions(false);
    else if(selection){setRange(null);}
    else if(audioExpanded)setAudioExpanded(false);
    else if(fullPage){setFullPage(false);setQuiet(false);}
    else if(audioVisible)stopAudio();
  };
  useBackLayer(!!(journey||ribbonsOpen||activeQuoteModal||bayanPopoverOpen||noteVerse||replaceDrawerOpen||contextMenu||indexOpen||readerOptions||selection||audioExpanded||fullPage||audioVisible),50,readingBack);
  const pressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const clipBoundsRef=useRef<{start:number;end:number}|null>(null);
  const verseRefs = useRef<Record<string, HTMLElement | null>>({});

  const surahVerses = useMemo(
    () => verses.filter((v) => v.surah === currentSurah),
    [verses, currentSurah]
  );

  const notesForVerse=useMemo(()=>new Map(pageGroups.flatMap(g=>g.items).map(v=>[v.id,notes.filter(n=>noteCoversVerse(n.location,v.surah,v.ayah)||n.linkedVerses?.includes(v.id))])),[notes,pageGroups]);
  const verseTokens = useMemo(()=>new Map(verses.map(v=>[v.id,tokenizeAyahWords(v.text)])),[verses]);
  const selectableWords=useMemo(()=>verses.flatMap(verse=>(verseTokens.get(verse.id)??[]).map(tok=>({verse,wordIndex:tok.wordIndex,wordText:tok.word}))),[verses,verseTokens]);
  const wordPositions=useMemo(()=>new Map(selectableWords.map((item,i)=>[item.verse.id+':'+item.wordIndex,i])),[selectableWords]);
  const selectedSpan=selection?{start:Math.min(selection.anchor,selection.end),end:Math.max(selection.anchor,selection.end)}:null;
  const surahMeta = getSurahMeta(currentSurah);
  const activeAyahNumber = focusedAyah ?? surahVerses[0]?.ayah ?? 1;
  const currentJuz = getJuzForVerse(currentSurah, activeAyahNumber);

  const effectiveDuration=audioDuration;
  const activeSyncedWord = useMemo(() => {
    if (!audioVisible || !audioPlaying || syncMode==='none' || chosenReciter?.id!=="islam_sobhi") return null;
    const time=audioCurrentTime-introOffsetSec;
    return recordedAtTime(recorded.words,time) ?? recordedAtTime(recorded.ayahs,time);
  },[audioVisible,audioPlaying,syncMode,recorded,audioCurrentTime,introOffsetSec,chosenReciter?.id]);

  // Keep the current page if it contains the active verse; do not seek or alter playback.
  useEffect(()=>{
    if(activeSyncedWord){const p={surah:activeSyncedWord.surah,ayah:activeSyncedWord.ayah,wordIndex:activeSyncedWord.wordIndex??0};saveLocalJson('qk_resume_word',p);}
    if(!activeSyncedWord||pageGroups.some(g=>g.items.some(v=>v.id===activeSyncedWord.verseId)))return;
    onChangePosition(activeSyncedWord.surah,activeSyncedWord.ayah);
  },[activeSyncedWord?.verseId]);
  useEffect(()=>{if(activeSyncedWord){const p={surah:activeSyncedWord.surah,ayah:activeSyncedWord.ayah,wordIndex:activeSyncedWord.wordIndex??0};saveLocalJson('qk_resume_word',p);}},[activeSyncedWord?.verseId,activeSyncedWord?.wordIndex]);

  // Verse IDs in current surah that have PDF or manual Bayan matches (fetched from server)
  const [verseIdsWithBayan, setVerseIdsWithBayan] = useState<Set<string>>(() => new Set());
  const [contextBayanQuotes, setContextBayanQuotes] = useState<MatchedBayanQuote[]>([]);
  const [loadingContextQuotes, setLoadingContextQuotes] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (surahVerses.length === 0) {
      setVerseIdsWithBayan(new Set());
      return;
    }
    const localSet = getVerseIdsWithBayanInSurah(surahVerses, [], bayanItems);
    setVerseIdsWithBayan(localSet);

    corpusVerseIds(currentSurah).then(ids=>{if(!cancelled)setVerseIdsWithBayan(prev=>new Set([...prev,...ids]));}).catch(()=>{});
    fetch(`/api/bayan/surah/${currentSurah}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.verseIds)) {
          setVerseIdsWithBayan(prev=>new Set([...prev,...data.verseIds as string[]]));
        }
      })
      .catch(() => {
        // Keep local manual items fallback
      });

    return () => {
      cancelled = true;
    };
  }, [currentSurah, surahVerses, bayanPdfCount, bayanItems]);

  useEffect(() => {
    let cancelled = false;
    if (!contextMenu) {
      setContextBayanQuotes([]);
      setLoadingContextQuotes(false);
      return;
    }

    const v = contextMenu.verse;
    setLoadingContextQuotes(true);
    setContextBayanQuotes(findQuotesForVerse(v, [], bayanItems));

    fetch(`/api/bayan/verse/${v.surah}/${v.ayah}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.quotes)) {
          setContextBayanQuotes(prev=>[...prev,...(data.quotes as MatchedBayanQuote[]).filter(q=>!prev.some(c=>c.id===q.id))]);
        }
      })
      .catch(() => {
        // Keep local fallback
      })
      .finally(() => {
        if (!cancelled) setLoadingContextQuotes(false);
      });

    return () => {
      cancelled = true;
    };
  }, [contextMenu, bayanPdfCount, bayanItems]);

  // Geometry changes only on a page/layout/scroll change; dragging only
  // updates the two endpoints, never re-measures every word for each move.
  const measureHandlePoints=()=>{
    const r=selectionRef.current,boxes=wordBoxes.current;if(!r||!boxes.length){setHandlePoints(null);return;}
    const visible=boxes.map(w=>w.index),edges=selectionPageEdges(r,Math.min(...visible),Math.max(...visible));
    const point=(i:number|null,start:boolean)=>i===null?null:wordEndpoint(boxes,i,start);
    setHandlePoints({anchor:point(edges.anchor,r.anchor<=r.end),end:point(edges.end,r.end<r.anchor)});
  };
  useLayoutEffect(()=>{
    if(!selection){setHandlePoints(null);wordBoxes.current=[];return;}
    if(!wordBoxes.current.length)refreshWordBoxes();
    measureHandlePoints();
  },[selection]);
  useLayoutEffect(()=>{
    if(!selectionRef.current)return;
    let frame=0;
    const measure=()=>{frame=0;refreshWordBoxes();measureHandlePoints();};
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(measure);};
    measure();const settled=window.setTimeout(measure,260);
    const observer=new ResizeObserver(schedule);if(readingRef.current)observer.observe(readingRef.current);
    window.addEventListener('scroll',schedule,true);window.addEventListener('resize',schedule);
    return()=>{cancelAnimationFrame(frame);clearTimeout(settled);observer.disconnect();window.removeEventListener('scroll',schedule,true);window.removeEventListener('resize',schedule);};
  },[!!selection,size,bookWidth,availableHeight,leafScale,firstPage,pageMode,twoPages,settings.showTajweed,settings.typography]);
  useEffect(()=>()=>{cancelAnimationFrame(moveFrame.current);},[]);
  useEffect(()=>{loupe.hide();},[firstPage]);
  // Reset intro offset default when surah changes
  useEffect(() => {
    setIntroOffsetSec(0);
  }, [currentSurah]);

  // Scroll to focused ayah when navigated from Index, Search, Notes, or AI
  useEffect(() => {
    if (!focusedAyah) return;
    const id = `${currentSurah}:${focusedAyah}`;

    const el = verseRefs.current[id];
    if (el && !autoFit && focusedAyah!==pageGroups[0]?.items[0]?.ayah) {
      const r=el.getBoundingClientRect(),scroll=el.closest<HTMLElement>('[data-qk-fixed-text-scroll]'),bounds=scroll?.getBoundingClientRect();if(bounds?(r.bottom>bounds.bottom||r.top<bounds.top):(r.bottom>window.innerHeight-100||r.top<0))el.scrollIntoView({behavior:'smooth',block:'nearest'});
    }
  }, [currentSurah, focusedAyah, surahVerses.length, pageMode]);

  useEffect(()=>{selectionRef.current=null;setSelection(null);},[verses]);
  const cancelLongPress = () => {
    if(selectionTimerRef.current!==null){window.clearTimeout(selectionTimerRef.current);selectionTimerRef.current=null;}
    pressRef.current=null;
    pressOriginRef.current = null;
  };

  useEffect(() => {
    const handleScroll = () => {if(!selectionRef.current)cancelLongPress();};

    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScroll);

      cancelLongPress();
    };
  }, []);

  useEffect(()=>{
    const node=readingRef.current;if(!node)return;
    const onMove=(e:TouchEvent)=>touchMoveRef.current(e);
    node.addEventListener('touchmove',onMove,{passive:false});return()=>node.removeEventListener('touchmove',onMove);
  },[quranStatus]);
  useEffect(()=>{if(audioOnOpen){setAudioVisible(true);onAudioOpened();}},[audioOnOpen,onAudioOpened]);
  useEffect(()=>{audioGeneration.current++;clipBoundsRef.current=null;setContinueClip(null);setAudioLoading(false);if(audioRef.current){audioRef.current.pause();audioRef.current=null;setAudioPlaying(false);setAudioCurrentTime(0);setAudioDuration(0);setPlayingSurah(null);}},[settings.selectedReciterId]);
  // Poll smooth word-sync timer while playing
  useEffect(() => {
    if (!audioPlaying) return;
    const id = window.setInterval(() => {
      if (audioRef.current) {
        setAudioCurrentTime(audioRef.current.currentTime);
      }
    }, 65);
    return () => window.clearInterval(id);
  }, [audioPlaying]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  useEffect(()=>{const pause=()=>{audioRef.current?.pause();setAudioPlaying(false);};window.addEventListener("qk-library-audio-start",pause);return()=>window.removeEventListener("qk-library-audio-start",pause);},[]);
  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      audioGeneration.current++;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const canManageQuranText = import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!canManageQuranText) return;
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    setReplaceSuccess(null);
    try {
      const buf = await file.arrayBuffer();
      const decodedText = decodeQuranFileBytes(new Uint8Array(buf));
      await onImportQuranFile(decodedText);
      setReplaceDrawerOpen(false);
      setReplaceSuccess('تم استبدال النص القرآني بالكامل بنجاح بعد التحقق من جميع السور والآيات.');
      setTimeout(() => setReplaceSuccess(null), 4000);
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  };

  const startOrSeekSurahAudio = async (targetSurah: number, seekSeconds = 0, ayah = 1, targetWord?:number, seekTarget=false, selectedEnd?:{surah:number;ayah:number;wordIndex?:number}) => {
    const generation=++audioGeneration.current;
    clipBoundsRef.current=null;setContinueClip(null);
    window.dispatchEvent(new Event("qk-reader-audio-start"));
    if(audioRef.current){audioRef.current.pause();if(audioRef.current.src.startsWith("blob:"))URL.revokeObjectURL(audioRef.current.src.split("#")[0]);audioRef.current=null;}setAudioPlaying(false);setAudioLoading(true);setAudioVisible(true);setAudioError(null);
    const reciter = reciters.find((r) => r.id === settings.selectedReciterId) ?? reciters[0];
    const saved=await loadLocalAudio(reciter?.id??"islam_sobhi",targetSurah);
    const template = reciter?.audioUrlTemplate;
    const customUrl = template?.replaceAll("{surah3}",String(targetSurah).padStart(3,"0")).replaceAll("{ayah3}",String(ayah).padStart(3,"0")).replaceAll("{surah}",String(targetSurah)).replaceAll("{ayah}",String(ayah));
    let local=saved;let audioUrl:string|undefined;let sync:ReturnType<typeof makeRecordedTimeline>={words:[],ayahs:[]};let notice='';let clipEnd:number|undefined;
    if(reciter?.id==="islam_sobhi"){
      try{
        if(!officialAudioAvailable(targetSurah))throw Error('هذه السورة غير متوفرة في تسجيل إسلام صبحي المدقّق. لن يُشغَّل صوت قارئ آخر.');
        const matched=await localSyncedAudio(targetSurah);
        const m=await getRecording(targetSurah);
        sync=makeRecordedTimeline(verses.filter(v=>v.surah===targetSurah),m);
        local=matched;audioUrl=matched?undefined:await verifiedStreamingUrl(targetSurah);
        notice=sync.words.length?'توقيت الكلمات من التسجيل نفسه · MP3Quran'+(m.estimated?' (بعض المواضع تقديرية)':''):'توقيت الآيات من التسجيل نفسه';
      }catch(err){
        if(generation===audioGeneration.current){setPlayingSurah(targetSurah);setAudioError((err as Error).message);setAudioLoading(false);setRecorded({words:[],ayahs:[]});setSyncMode('none');}return;
      }
      if(seekTarget){
        const targetEnd=selectedEnd&&selectedEnd.surah===targetSurah?selectedEnd:{ayah:selectedEnd?getSurahMeta(targetSurah)?.ayahCount??ayah:ayah,wordIndex:selectedEnd?undefined:targetWord};
        const b=recordedSelectionBounds(sync,verses.filter(v=>v.surah===targetSurah),{ayah,wordIndex:targetWord},targetEnd);
        if(!b){if(generation===audioGeneration.current){setAudioError('لا تتوفر حدود صوتية مطابقة للتحديد. لن تُشغَّل آيات أخرى بدلًا منه.');setAudioLoading(false);}return;}
        seekSeconds=b.start;clipEnd=b.end;
      }
    }else{audioUrl=customUrl;notice='هذا القارئ لا يملك توقيتات مطابقة بعد.';}
    if(generation!==audioGeneration.current)return;
    if(local)audioUrl=URL.createObjectURL(local);
    if(!audioUrl||(!local&&!navigator.onLine)){setAudioError("لا يوجد ملف تلاوة محلي لهذه السورة أو اتصال بالإنترنت.");setAudioLoading(false);return;}
    setRecorded(sync);setSyncMode(sync.words.length?'words':sync.ayahs.length?'ayahs':'none');setTimingNotice(notice);
    const ayahMode = !local && reciter?.id !== "islam_sobhi" && !!template && /\{ayah(?:3)?\}/.test(template);
    if(seekTarget&&reciter?.id!=='islam_sobhi'&&(!ayahMode||targetWord!==undefined||selectedEnd?.wordIndex!==undefined)){
      if(audioUrl.startsWith('blob:'))URL.revokeObjectURL(audioUrl);
      setAudioError('لا يتوفر لهذا القارئ توقيت مطابق للكلمات المحددة. اختر إسلام صبحي أو ملف آية مستقلاً.');setAudioLoading(false);return;
    }
    if (ayahMode) seekSeconds=0;

    // Native media fragments also constrain playback when the page is in the background.
    clipBoundsRef.current=clipEnd!==undefined?{start:seekSeconds,end:clipEnd}:null;
    if(clipEnd!==undefined)setContinueClip({surah:targetSurah,end:clipEnd,ayah:selectedEnd?.surah===targetSurah?selectedEnd.ayah:ayah});
    const audio = new Audio(clipEnd!==undefined?audioUrl.split('#')[0]+'#t='+seekSeconds.toFixed(3)+','+clipEnd.toFixed(3):audioUrl);
    audio.preload = 'metadata';
    audio.playbackRate = playbackRate;
    audioRef.current = audio;
    setPlayingSurah(targetSurah);
    setAudioLoading(true);
    setAudioDuration(0);
    setAudioCurrentTime(seekSeconds);

    let appliedInitialSeek = false;
    const applyInitialSeek = () => {
      if (appliedInitialSeek || seekSeconds <= 0) return;
      if (audio.readyState >= 1) {
        try {
          audio.currentTime = Math.min(seekSeconds, audio.duration || seekSeconds);
          appliedInitialSeek = true;
        } catch {
          // ignore
        }
      }
    };

    audio.onloadedmetadata = () => {
      if(generation!==audioGeneration.current)return;
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        if(clipEnd!==undefined&&(seekSeconds>=audio.duration||clipEnd>audio.duration+.1)){
          audio.pause();audioGeneration.current++;setAudioPlaying(false);setAudioLoading(false);setAudioError('ملف الصوت لا يطابق حدود التحديد.');return;
        }
        setAudioDuration(audio.duration);
      }
      applyInitialSeek();
      setAudioLoading(false);
    };

    audio.oncanplay = () => {
      if(generation!==audioGeneration.current)return;
      applyInitialSeek();
      setAudioLoading(false);
    };

    let finished=false;
    const finish=()=>{
      if(finished||generation!==audioGeneration.current)return;
      finished=true;audio.pause();
      if(seekTarget){
        if(ayahMode&&selectedEnd&&(targetSurah<selectedEnd.surah||ayah<selectedEnd.ayah)){
          const more=ayah<(getSurahMeta(targetSurah)?.ayahCount??0);
          void startOrSeekSurahAudio(more?targetSurah:targetSurah+1,0,more?ayah+1:1,undefined,true,selectedEnd);return;
        }
        if(selectedEnd&&targetSurah<selectedEnd.surah){void startOrSeekSurahAudio(targetSurah+1,0,1,undefined,true,selectedEnd);return;}
        setAudioPlaying(false);setAudioLoading(false);setAudioCurrentTime(clipEnd??audio.currentTime);return;
      }
      if(ayahMode&&ayah<(getSurahMeta(targetSurah)?.ayahCount??0)){void startOrSeekSurahAudio(targetSurah,0,ayah+1);return;}
      setAudioPlaying(false);setAudioCurrentTime(0);
    };
    audio.onplay=()=>{if(clipEnd!==undefined&&audio.currentTime<clipEnd-.06)finished=false;};
    audio.ontimeupdate=()=>{
      if(generation!==audioGeneration.current)return;
      setAudioCurrentTime(audio.currentTime);
      if(clipEnd!==undefined&&audio.currentTime>=clipEnd-.015)finish();
    };
    audio.onpause=()=>{if(clipEnd!==undefined&&audio.currentTime>=clipEnd-.06)finish();};
    audio.onended=finish;

    audio.onerror = () => {
      if(generation!==audioGeneration.current)return;
      setAudioPlaying(false);
      setAudioLoading(false);
      setAudioError(`تعذّر تحميل التلاوة الصوتية لسورة ${getSurahMeta(targetSurah)?.name ?? targetSurah}.`);
    };

    audio
      .play()
      .then(() => {
        if(generation!==audioGeneration.current){audio.pause();return;}
        applyInitialSeek();
        // Hide selection handles only after playback actually begins.
        setRange(null);setContextMenu(null);setBayanPopoverOpen(false);
        setAudioPlaying(true);
        setAudioLoading(false);
      })
      .catch(() => {
        if(generation!==audioGeneration.current)return;
        setAudioPlaying(false);
        setAudioLoading(false);
        setAudioError(`تعذّر تشغيل الصوت تلقائيًا. اضغط زر التشغيل للمتابعة.`);
      });
  };

  const togglePlayPause = () => {
    if(audioLoading)return;
    if (!audioRef.current) {
      startOrSeekSurahAudio(currentSurah, 0);
      return;
    }
    if (audioPlaying) {
      audioRef.current.pause();
      setAudioPlaying(false);
    } else {
      const clip=clipBoundsRef.current;if(clip&&audioRef.current.currentTime>=clip.end-.08)audioRef.current.currentTime=clip.start;
      audioRef.current
        .play()
        .then(() => setAudioPlaying(true))
        .catch(() => setAudioError('تعذّر استئناف التلاوة.'));
    }
  };

  const stopAudio = () => {
    audioGeneration.current++;clipBoundsRef.current=null;setContinueClip(null);setAudioLoading(false);
    if (audioRef.current) {
      audioRef.current.pause();
      if(audioRef.current.src.startsWith("blob:")) URL.revokeObjectURL(audioRef.current.src.split("#")[0]);
      audioRef.current = null;
    }
    setAudioPlaying(false);
    setAudioVisible(false);
    setAudioCurrentTime(0);
    setPlayingSurah(null);
    setAudioError(null);
  };

  // Missing or Invalid File State
  if (quranStatus === 'loading') {
    return (
      <div className="rounded-3xl parchment-surface border-2 border-[#C8A24E]/70 p-10 text-center space-y-3">
        <div className="w-10 h-10 mx-auto rounded-full border-3 border-[#135D66] border-t-transparent animate-spin" />
        <p className="font-display-ar text-xl">جاري فحص واستيراد النص القرآني...</p>
      </div>
    );
  }

  if (quranStatus !== 'valid') {
    return (
      <section
        aria-label="حالة ملف القرآن الكريم"
        className="rounded-3xl parchment-surface border-2 border-[#C8A24E] p-6 sm:p-8 shadow-md max-w-3xl mx-auto space-y-5"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-7 h-7 text-[#9E2A2B] dark:text-[#F28B82] shrink-0 mt-0.5" />
          <div className="space-y-2">
            <h2 className="font-display-ar text-2xl font-bold">
              {quranStatus === 'missing'
                ? 'ملف القرآن الكريم غير موجود داخل المشروع'
                : 'فشل التحقق من سلامة ملف القرآن الكريم'}
            </h2>
            <p className="text-sm leading-relaxed text-[#435557] dark:text-[#BFD0D2]">
              يلزم وجود ملف نصي كامل يحتوي على القرآن الكريم كاملًا (١١٤ سورة و٦٢٣٦ آية بمعرّفات فريدة). لا يولّد التطبيق أي نص قرآني بديل عند غياب الملف أو عدم اكتماله.
            </p>
          </div>
        </div>

        {validationSummary && validationSummary.errors.length > 0 && (
          <div className="p-4 rounded-2xl bg-[#FCEAE8]/80 dark:bg-[#3A181A]/60 border border-[#C95C5C]/50 space-y-1.5">
            <div className="text-sm font-bold text-[#8B1E24] dark:text-[#F5A8A8]">
              نتائج فحص الملف ({toArabicDigits(validationSummary.surahCount)} سورة · {toArabicDigits(validationSummary.ayahCount)} آية):
            </div>
            <ul className="list-disc list-inside text-xs space-y-1 text-[#6C1D22] dark:text-[#F5C7C7]">
              {validationSummary.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {importError && (
          <div className="p-3.5 rounded-xl bg-[#FCEAE8] dark:bg-[#3A181A] border border-[#C95C5C]/60 text-xs text-[#8B1E24] dark:text-[#F5A8A8]">
            {importError}
          </div>
        )}

        {canManageQuranText && (<div className="p-4 rounded-2xl bg-white/65 dark:bg-[#0D1A1C]/75 border border-[#C8A24E]/55 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="min-h-[46px] px-5 rounded-xl bg-[#135D66] hover:bg-[#0F4C54] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors">
              <Upload className="w-4 h-4" />
              <span>{uploadingFile ? 'جاري التحقق والاستيراد...' : 'استيراد نص قرآني كامل'}</span>
              <input
                type="file"
                accept=".txt,.xml,.tsv,.csv"
                onChange={handleFileUpload}
                disabled={uploadingFile}
                className="sr-only"
              />
            </label>

            <a
              href={TANZIL_DOWNLOAD_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[46px] px-5 rounded-xl bg-[#EBE1CA] dark:bg-[#1C3236] border border-[#C8A24E] text-sm font-semibold flex items-center gap-2 hover:bg-[#E1D3B3] dark:hover:bg-[#244046] transition-colors"
            >
              <ExternalLink className="w-4 h-4 text-[#135D66] dark:text-[#57B8C4]" />
              <span>تنزيل من مشروع تنزيل (Tanzil)</span>
            </a>
          </div>
        </div>)}
      </section>
    );
  }

  const openOptionsMenu = (target: AyahMenuTarget, scope: SelectionScope) => {

    saveLocalJson("qk_position_v1",{surah:target.verse.surah,ayah:target.verse.ayah});
    if(target.wordIndex!==undefined){const p={surah:target.verse.surah,ayah:target.verse.ayah,wordIndex:target.wordIndex};setSavedWord(p);saveLocalJson('qk_resume_word',p);}
    if(!selectionRef.current)onChangePosition(target.verse.surah,target.verse.ayah);
    setContextMenu(target);
    setBayanPopoverOpen(false);
    setScopeChoice(scope);
  };

  const showLoupe=(n:number,x:number,y:number,start:boolean)=>{
    const item=selectableWords[n],el=readingRef.current?.querySelector<HTMLElement>('[data-quran-word="'+n+'"]');
    if(!item||!el)return;const style=getComputedStyle(el);
    loupe.show({point:{x,y},text:item.wordText,font:style.fontFamily,size:parseFloat(style.fontSize),weight:style.fontWeight,direction:'rtl',edge:start?'start':'end'});
  };
  const wordAt=(x:number,y:number)=>{
    const root=readingRef.current;if(!root)return null;
    if(!wordBoxes.current.length)refreshWordBoxes();
    return nearestQuranWord(root,wordBoxes.current,x,y);
  };
  const targetForSelection=(r:{anchor:number;end:number}):AyahMenuTarget|null=>{
    const start=Math.min(r.anchor,r.end),end=Math.max(r.anchor,r.end);
    const a=selectableWords[start],b=selectableWords[end];if(!a||!b)return null;
    return {...a,x:0,y:0,...(start!==end?{range:{text:selectableWords.slice(start,end+1).map(w=>w.wordText).join(' '),endSurah:b.verse.surah,endAyah:b.verse.ayah,endWordIndex:b.wordIndex}}:{})};
  };
  const openSelected=()=>{
    const r=selectionRef.current,target=r&&targetForSelection(r);
    if(target)openOptionsMenu(target,'word');
  };
  // Activate the range synchronously, including its visible handles, before
  // requesting haptic feedback. Never signal a pending/cancelled selection.
  const activateSelection=(feedback:boolean)=>{
    const press=pressRef.current;
    if(!press||press.selectedTap||press.activated)return;
    const {verse,wordIndex}=press.target;
    const first=wordIndex===undefined?selectableWords.findIndex(w=>w.verse.id===verse.id):wordPositions.get(verse.id+':'+wordIndex);
    if(first===undefined||first<0)return;
    const last=wordIndex===undefined?selectableWords.reduce((last,w,i)=>w.verse.id===verse.id?i:last,first):first;
    if(selectionTimerRef.current!==null){clearTimeout(selectionTimerRef.current);selectionTimerRef.current=null;}
    press.activated=true;swipeRef.current=null;setContextMenu(null);setSelecting(true);refreshWordBoxes();
    flushSync(()=>setRange({anchor:first,end:Math.max(first,last)}));
    if(feedback&&press.touch&&typeof navigator.vibrate==='function'){
      try{navigator.vibrate(18);}catch{/* Haptics are optional on this device. */}
    }
  };
  const beginPress=(target:AyahMenuTarget,x:number,y:number,pointerId:number,touch:boolean)=>{
    cancelLongPress();
    const position=target.wordIndex===undefined?undefined:wordPositions.get(target.verse.id+':'+target.wordIndex);
    const previous=selectionRef.current;
    const selectedTap=!!previous&&position!==undefined&&position>=Math.min(previous.anchor,previous.end)&&position<=Math.max(previous.anchor,previous.end);

    pressOriginRef.current={x,y};
    pressRef.current={target,started:performance.now(),moved:false,pointerId,touch,selectedTap};
    if(!selectedTap)selectionTimerRef.current=window.setTimeout(()=>activateSelection(true),SELECTION_HOLD_MS);
  };
  const startLongPress=(e:React.PointerEvent,verse:QuranVerse,wordIndex?:number,wordText?:string)=>{
    if(e.pointerType==='touch'||!e.isPrimary||e.button!==0)return;
    e.stopPropagation();
    if(wordIndex!==undefined){refreshWordBoxes();const i=wordAt(e.clientX,e.clientY),w=i===null?null:selectableWords[i];if(w){verse=w.verse;wordIndex=w.wordIndex;wordText=w.wordText;}}
    beginPress({verse,wordIndex,wordText,x:e.clientX,y:e.clientY},e.clientX,e.clientY,e.pointerId,false);
    try{e.currentTarget.setPointerCapture(e.pointerId);}catch{}
  };
  const movePress=(x:number,y:number)=>{
    const press=pressRef.current,origin=pressOriginRef.current;if(!press||!origin)return;
    if(!press.moved&&Math.hypot(x-origin.x,y-origin.y)<=SELECTION_SLOP)return;
    if(!press.activated){press.moved=true;if(!press.touch&&!press.selectedTap)activateSelection(false);else{cancelLongPress();return;}}
    press.moved=true;
    if(press.selectedTap)return;
    const end=wordAt(x,y),range=selectionRef.current;if(end!==null&&range){queueRange({...range,end});showLoupe(end,x,y,end<range.anchor);}
  };
  const handlePointerMoveCheck=(e:React.PointerEvent)=>{
    if(e.pointerType==='touch'||pressRef.current?.pointerId!==e.pointerId)return;
    e.stopPropagation();movePress(e.clientX,e.clientY);
  };
  const finishSelectionPress=(x?:number,y?:number)=>{
    const press=pressRef.current,origin=pressOriginRef.current;
    finishRangeMove();cancelLongPress();setSelecting(false);loupe.hide();
    if(!press||press.activated||press.moved||!origin)return;
    if(!isSelectionTap(origin,{x:x??origin.x,y:y??origin.y},performance.now()-press.started))return;
    if(press.selectedTap&&selectionRef.current){openSelected();return;}
    if(selectionRef.current){setRange(null);setContextMenu(null);return;}
    if(press.target.wordIndex!==undefined){const p={surah:press.target.verse.surah,ayah:press.target.verse.ayah,wordIndex:press.target.wordIndex};setSavedWord(p);saveLocalJson('qk_resume_word',p);saveLocalJson('qk_position_v1',{surah:p.surah,ayah:p.ayah});}
  };
  const finishPress=(e:React.PointerEvent)=>{
    if(e.pointerType==='touch')return;
    e.stopPropagation();finishSelectionPress(e.clientX,e.clientY);
  };
  const cancelPointerPress=(e:React.PointerEvent)=>{if(e.pointerType!=='touch'){cancelLongPress();finishRangeMove();setSelecting(false);loupe.hide();}};
  const beginTouchPress=(e:React.TouchEvent)=>{
    if(e.touches.length!==1)return;
    const t=e.touches[0],el=e.target instanceof Element?e.target.closest<HTMLElement>('[data-quran-word]'):null;
    if(el)refreshWordBoxes();const nearest=el?wordAt(t.clientX,t.clientY):null;const item=el?selectableWords[nearest??Number(el.dataset.quranWord)]:undefined;
    const verse=item?.verse??pageGroups.flatMap(g=>g.items).find(v=>v.id===(e.target instanceof Element?e.target.closest<HTMLElement>('[data-quran-verse]')?.dataset.quranVerse:undefined));
    if(!verse)return;
    beginPress({verse,wordIndex:item?.wordIndex,wordText:item?.wordText,x:t.clientX,y:t.clientY},t.clientX,t.clientY,t.identifier,true);
  };
  // Touch events continue across the page even when Android cancels pointer
  // events after its native long press. Stop scrolling ONLY for an active range.
  touchMoveRef.current=(e:TouchEvent)=>{
    if(e.touches.length===2){if(e.cancelable)e.preventDefault();return;}
    const press=pressRef.current;
    if(!press?.touch||e.touches.length!==1)return;
    const t=e.touches[0];if(t.identifier!==press.pointerId)return;
    if(press.activated&&e.cancelable)e.preventDefault();
    movePress(t.clientX,t.clientY);
  };
  const dragHandle=(e:React.PointerEvent<HTMLButtonElement>,which:'anchor'|'end')=>{
    e.preventDefault();e.stopPropagation();const point=handlePoints?.[which];if(!point)return;
    refreshWordBoxes();
    handleDrag.current={which,id:e.pointerId,offset:gripOffset(point,{x:e.clientX,y:e.clientY})};
    setSelecting(true);swipeRef.current=null;
    try{e.currentTarget.setPointerCapture(e.pointerId);}catch{}
  };
  const moveHandle=(e:React.PointerEvent<HTMLButtonElement>)=>{
    const drag=handleDrag.current,range=selectionRef.current;if(!drag||!range||drag.id!==e.pointerId)return;
    e.preventDefault();e.stopPropagation();
    const p=gripTarget(drag.offset,{x:e.clientX,y:e.clientY});const n=wordAt(p.x,p.y);
    if(n!==null){queueRange({...range,[drag.which]:n});const other=drag.which==='anchor'?range.end:range.anchor;showLoupe(n,e.clientX,e.clientY,n<=other);}
  };
  const endHandle=(e:React.PointerEvent<HTMLButtonElement>)=>{
    if(handleDrag.current?.id!==e.pointerId)return;
    e.stopPropagation();finishRangeMove();handleDrag.current=null;setSelecting(false);loupe.hide();
  };
  const buildLocationFromTarget = (
    target: AyahMenuTarget,
    scope: SelectionScope
  ): TextLocationRef => ({
    scope,
    surah: target.verse.surah,
    ayah: scope === 'surah' || scope === 'juz' ? undefined : target.verse.ayah,
    juz: getJuzForVerse(target.verse.surah, target.verse.ayah),
    wordIndex: scope === 'word' || scope === 'letter' ? target.wordIndex : undefined,
    wordText: scope === 'word' || scope === 'letter' ? target.wordText : undefined,
    letterIndex: scope === 'letter' ? target.letterIndex : undefined,
    letterText: scope === 'letter' ? target.letterText : undefined,
    excerpt: scope==='word'&&target.range?target.range.text:target.verse.text,
    range: scope==='word'?target.range:undefined,
  });

  const handleCopyFromMenu = async (target: AyahMenuTarget) => {
    let textToCopy = target.verse.text;
    if (scopeChoice === 'letter' && target.letterText) {
      textToCopy = target.letterText;
    } else if (scopeChoice === 'word' && target.wordText) {
      textToCopy = target.range?.text??target.wordText;
    } else if (scopeChoice === 'surah') {
      textToCopy = verses.filter(v=>v.surah===target.verse.surah).map((v) => `${v.text} (${v.ayah})`).join(' ');
    }
    try {
      saveLocalJson("qk_internal_clipboard",textToCopy);
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(textToCopy);
      setCopyFeedback('تم النسخ بنجاح');
    } catch {
      setCopyFeedback('تم النسخ داخل التطبيق؛ تعذّر النسخ إلى حافظة الجهاز');
    }
    setTimeout(() => setCopyFeedback(null), 2200);
    setContextMenu(null);
    setBayanPopoverOpen(false);
  };

  const handleListenFromMenu = (target: AyahMenuTarget) => {
    const targetSurah = target.verse.surah;
    const word=scopeChoice==='word'||scopeChoice==='letter'?target.wordIndex:undefined;
    setContextMenu(null);setBayanPopoverOpen(false);
    if(scopeChoice==='letter'){setAudioVisible(true);setAudioError('لا تتوفر حدود صوتية مستقلة للحرف. اختر سماع الكلمة.');return;}
    if(scopeChoice==='surah'){void startOrSeekSurahAudio(targetSurah,0,1);return;}
    const range=scopeChoice==='word'?target.range:undefined;
    const end=range?{surah:range.endSurah,ayah:range.endAyah,wordIndex:range.endWordIndex}:{surah:targetSurah,ayah:target.verse.ayah,wordIndex:word};
    void startOrSeekSurahAudio(targetSurah,0,target.verse.ayah,word,true,end);
  };


  const selectedBayanQuery=contextMenu?{
    text:scopeChoice==='surah'?verses.filter(v=>v.surah===contextMenu.verse.surah).map(v=>v.text).join(' '):scopeChoice==='letter'?contextMenu.letterText??'':scopeChoice==='word'?contextMenu.range?.text??contextMenu.wordText??contextMenu.verse.text:contextMenu.verse.text,
    label:scopeChoice==='surah'?'سورة '+getSurahMeta(contextMenu.verse.surah)?.name:scopeChoice==='letter'?'الحرف المحدد':scopeChoice==='word'?(contextMenu.range?'النص المحدد':'الكلمة المحددة'):'الآية المحددة',
    reference:scopeChoice==='surah'?'سورة '+getSurahMeta(contextMenu.verse.surah)?.name:undefined,
    letter:scopeChoice==='letter',legacyVerseId:scopeChoice==='ayah'?contextMenu.verse.id:undefined
  }:null;
  const relatedAdditional=selectedBayanQuery&&bayanPopoverOpen?(()=>{
    const matcher=createScopeMatcher(selectedBayanQuery.text,selectedBayanQuery.letter,selectedBayanQuery.reference);
    return contextBayanQuotes.flatMap(q=>{const match=matcher.match([{text:q.title+' '+q.quoteText,page:q.pageNumber??1}]);return match?[{q,match}]:[]}).sort((a,b)=>compareScopeMatches(a.match,b.match)).map(x=>x.q);
  })():[];
  return (
    <section aria-label="قراءة القرآن الكريم" className={(fullPage?"noon-full-page ":"")+(quiet?"qk-quiet ":"")+"noon-reader-shell "+(pageMode?"noon-printed-shell":"")}>
      {/* Atomic Full Quran Replacement Drawer (Immutable per-ayah protection) */}
      {canManageQuranText && replaceDrawerOpen && (
        <div className="rounded-2xl bg-[#FFF9EC] dark:bg-[#15282B] border-2 border-[#C8A24E] p-4 sm:p-5 space-y-3 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <h3 className="font-bold text-base flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#135D66] dark:text-[#57B8C4]" />
                <span>استبدال النص القرآني كاملًا بنص قرآني جديد</span>
              </h3>
              <p className="text-xs leading-relaxed text-[#435557] dark:text-[#B5C7C9]">
                حمايةً لكتاب الله، النص القرآني محمي تمامًا ولا يقبل أي تعديل أو تحريف جزئي. يُسمح فقط باستبداله بنص قرآني كامل سليم يتضمن ١١٤ سورة و٦٢٣٦ آية بمعرّفات فريدة.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReplaceDrawerOpen(false)}
              aria-label="إغلاق لوحة استبدال النص"
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {importError && (
            <div className="p-3 rounded-xl bg-[#FCEAE8] dark:bg-[#3A181A] border border-[#C95C5C]/60 text-xs text-[#8B1E24] dark:text-[#F5A8A8]">
              {importError}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <label className="min-h-[44px] px-5 rounded-xl bg-[#135D66] hover:bg-[#0F4C54] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors">
              <Upload className="w-4 h-4" />
              <span>{uploadingFile ? 'جاري التحقق والاستبدال...' : 'رفع ملف القرآن الكامل الجديد (TXT / XML)'}</span>
              <input
                type="file"
                accept=".txt,.xml,.tsv,.csv"
                onChange={handleFileUpload}
                disabled={uploadingFile}
                className="sr-only"
              />
            </label>
            <span className="text-xs text-[#5A6B6D] dark:text-[#9BB0B2]">
              يدعم ترميز UTF-8 وWindows-1256 وصيغة السور والأرقام {'{ ١ }'} وصيغة تنزيل.
            </span>
          </div>
        </div>
      )}

      {(replaceSuccess || copyFeedback) && (
        <div
          role="status"
          className="rounded-xl px-4 py-2.5 border bg-[#D7ECEE] dark:bg-[#17484F] border-[#4AA1AC] text-[#0E4A52] dark:text-[#EAF9FA] text-sm flex items-center gap-2"
        >
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>{copyFeedback ?? replaceSuccess}</span>
        </div>
      )}

      {/* Inline Index Drawer */}
      <QuranIndexDrawer
        open={indexOpen}
        onClose={() => setIndexOpen(false)}
        currentSurah={currentSurah}
        markers={markers}
        onNavigate={(s, a) => onChangePosition(s, a)}
      />

      <div className="noon-reader-toolbar">
        <button type="button" className="noon-glass" aria-label={fullPage?'خروج من ملء الشاشة أو رجوع':'رجوع'} onClick={()=>{if(pageMode){saveLocalJson('qk_mushaf_ribbon',selectedPage);}if(!requestAppBack())onExit();}}><ArrowRight size={18}/></button>
        <div className="flex-1"/>
        <button type="button" className="noon-glass" aria-label="خيارات القراءة" aria-expanded={readerOptions} onClick={()=>setReaderOptions(v=>!v)}><MoreVertical size={21}/></button>
        {selection&&!selecting&&<div className="qk-selection-banner qk-quran-selection-banner" role="region" aria-label="تحديد النص"><button type="button" onClick={openSelected}><strong>إظهار الخيارات لنص المحدد</strong><small>معرفة المميزات التي تستطيع استخدامها لنص المحدد .</small></button><button type="button" aria-label="إلغاء التحديد" onClick={()=>{setRange(null);setContextMenu(null)}}>×</button></div>}
      </div>
      {readerOptions&&<div className="noon-reader-dropdown" role="dialog" aria-label="خيارات القراءة">
        <button className="noon-reader-option" role="switch" aria-checked={autoFit} onClick={()=>{onUpdateSettings({autoFit:!autoFit});setReaderOptions(false);}}><Square size={17} fill={autoFit?'currentColor':'none'}/><span>ملاءمة الصفحة للشاشة تلقائيا</span><small className="mr-auto">{autoFit?'مفعّلة':'متوقفة'}</small></button>
        <button className="noon-reader-option" onClick={()=>{setTwoPages(!twoPages);setReaderOptions(false);}}><BookOpen size={16}/><span>{twoPages?'عرض صفحة واحدة':'عرض صفحتين'}</span></button>
        <button className="noon-reader-option" onClick={()=>{setIndexOpen(true);setReaderOptions(false);}}><List size={16}/><span>الفهرس والسور والأجزاء</span></button>
        <button className="noon-reader-option" onClick={()=>{setFullPage(v=>!v);setReaderOptions(false);}}><Square size={16}/><span>{fullPage?'خروج من ملء الشاشة':'ملء الشاشة'}</span></button>
        <button className="noon-reader-option" onClick={()=>{setAudioVisible(true);setReaderOptions(false);}}><Volume2 size={16}/><span>مشغل التلاوة</span></button>
        <button className="noon-reader-option" onClick={()=>{setRibbonPage(selectedPage);saveLocalJson('qk_mushaf_ribbon',selectedPage);setReaderOptions(false);}}><Bookmark size={16}/><span>وضع علامة آخر قراءة</span></button>
        {!!ribbonPage&&<button className="noon-reader-option" onClick={()=>{changePage(ribbonPage);setReaderOptions(false);}}><ArrowRight size={16}/><span>الرجوع إلى علامة القراءة · {toArabicDigits(ribbonPage)}</span></button>}
        <button className="noon-reader-option" onClick={()=>{setKeepAwake(v=>!v);}}>{keepAwake?<Square size={16} fill='currentColor'/>:<Square size={16}/>}<span>{keepAwake?'إلغاء إبقاء الشاشة مضاءة':'إبقاء الشاشة مضاءة'}</span></button>
        <button className="noon-reader-option" role="switch" aria-checked={settings.showTajweed!==false} onClick={()=>onUpdateSettings({showTajweed:settings.showTajweed===false})}><Square size={16} fill={settings.showTajweed!==false?'currentColor':'none'}/><span>{settings.showTajweed===false?'تشغيل ألوان التجويد':'إيقاف ألوان التجويد'}</span></button>
        <button className="noon-reader-option" onClick={()=>{setQuiet(true);setFullPage(true);setReaderOptions(false);}}><BookOpen size={16}/><span>قراءة هادئة</span></button>
        <button className="noon-reader-option" onClick={()=>{setRibbonTarget({surah:currentSurah,ayah:focusedAyah??1});setRibbonsOpen(true);setReaderOptions(false);}}><Bookmark size={16}/><span>علامات القراءة الملونة</span></button>
        
        <details className="noon-reader-option qk-reader-size-details"><summary>ضبط حجم النص بدقة</summary><ReadingSizeControl label={pageMode?'حجم نص المصحف':'حجم خط القراءة (بكسل)'} size={size} onChange={changeSize} min={sizeBounds.min} max={sizeBounds.max} step={.25} slider/></details>
        <button className="noon-reader-option" onClick={()=>{onOpenReadingSettings();setReaderOptions(false);}}><List size={16}/><span>إعدادات القراءة</span></button>
        <label className="noon-reader-option gap-3">رقم الصفحة<input type="number" min={1} max={604} defaultValue={selectedPage} onKeyDown={e=>{if(e.key==='Enter'){changePage(+e.currentTarget.value);setReaderOptions(false);}}} className="w-20 border rounded p-1"/></label>
      </div>}
      {quiet&&<button className="qk-quiet-exit noon-glass" onClick={()=>{setQuiet(false);setFullPage(false);}}>خروج من القراءة الهادئة</button>}
      {ribbonsOpen&&<div className="qk-dialog-overlay fixed inset-0 z-[78] bg-black/40 grid place-items-center p-3"><div className="qk-dialog-card max-h-[85dvh] overflow-auto w-full max-w-md rounded-2xl border-2 border-[#C8A24E] bg-[#F7F1E2] dark:bg-[#132427] p-4 space-y-3"><div className="flex justify-between"><strong>علامات القراءة الملونة</strong><button onClick={()=>setRibbonsOpen(false)} aria-label="إغلاق"><X size={20}/></button></div><div className="flex gap-2"><input className="min-w-0 flex-1 rounded-lg border p-2" value={ribbonName} placeholder="اسم العلامة (حفظ، مراجعة، تدبر)" onChange={e=>setRibbonName(e.target.value)}/><input type="color" value={ribbonColor} onChange={e=>setRibbonColor(e.target.value)} aria-label="لون العلامة"/></div><div className="flex flex-wrap gap-2">{[['حفظ','#28784b'],['مراجعة','#245994'],['تدبر','#a43742']].map(([name,color])=><button className="noon-action" key={name} onClick={()=>{setRibbonName(name);setRibbonColor(color)}}>{name}</button>)}</div><button className="noon-action w-full" disabled={!ribbonName.trim()} onClick={()=>{storeRibbons([...namedRibbons,{name:ribbonName.trim(),color:ribbonColor,...(ribbonTarget??{surah:currentSurah,ayah:focusedAyah??1})}]);setRibbonName('');}}>حفظ علامة لهذا الموضع</button>{namedRibbons.map((r,i)=><div className="flex gap-2" key={i}><button className="noon-action flex-1 text-right" onClick={()=>{if(r.wordIndex!==undefined){setSavedWord({surah:r.surah,ayah:r.ayah,wordIndex:r.wordIndex});saveLocalJson('qk_resume_word',{surah:r.surah,ayah:r.ayah,wordIndex:r.wordIndex});}onChangePosition(r.surah,r.ayah);setRibbonsOpen(false);}}><Bookmark size={19} fill={r.color} stroke={r.color} className="inline"/> {r.name} · {getSurahMeta(r.surah)?.name} {toArabicDigits(r.ayah)}</button><button className="noon-action" onClick={()=>storeRibbons(namedRibbons.filter((_,j)=>i!==j))}>حذف</button></div>)}</div></div>}
      {journey&&<div className="qk-dialog-overlay fixed inset-0 z-[78] bg-black/40 grid place-items-center p-3"><div className="qk-dialog-card w-full max-w-lg max-h-[85dvh] overflow-auto rounded-2xl border-2 border-[#C8A24E] bg-[#F7F1E2] dark:bg-[#132427] p-4 space-y-3"><div className="flex justify-between"><strong>رحلة كلمة «{journey}»</strong><button onClick={()=>setJourney('')} aria-label="إغلاق"><X size={20}/></button></div><div className="flex gap-2"><button className="noon-action flex-1" aria-pressed={!journeyBayan} onClick={()=>setJourneyBayan(false)}>القرآن</button><button className="noon-action flex-1" aria-pressed={journeyBayan} onClick={()=>setJourneyBayan(true)}>البيانات المرتبطة</button></div>{journeyBayan?<BayanVerseList query={{text:journey,label:journey}}/>:<><p className="text-sm">{toArabicDigits(journeyHits.length)} موضع · مطابقة أو صلة لفظية تقريبية، لا تفسير</p>{journeyHits.slice(0,journeyLimit).map(r=><button className="noon-action w-full text-right" key={r.id} onClick={()=>{onChangePosition(r.surah,r.ayah);setJourney('');}}><small className="block">{r.surahName} · {toArabicDigits(r.ayah)} · {r.kind==='exact'?'مطابقة نصية':'صلة لفظية'}</small><span className="font-quran text-xl"><SearchHighlight query={journey} text={r.text}/></span></button>)}{journeyHits.length>journeyLimit&&<button className="noon-action w-full" onClick={()=>setJourneyLimit(n=>n+40)}>المزيد</button>}</>}</div></div>}
      {/* Mushaf Page Surface with Thin Turquoise & Gold Margins */}
      <div className={(pageMode?"noon-book-frame":"noon-digital-reader")+(twoPages?" noon-two-pages":" noon-one-page")}>

        <div ref={bookViewport} className={pageMode?"noon-book-scroll":"noon-digital-reading-scroll min-w-0"} data-qk-fixed-text-scroll={pageMode?undefined:""} style={{minHeight:0,height:availableHeight,maxHeight:availableHeight}}>
          {/* Verses Flow */}
          <div
            className="font-quran noon-quran-text text-justify select-text"
            style={{
               '--qk-weight':(Math.abs(settings.quranWeight??0)*.12)+'px','--qk-weight-ink':(settings.quranWeight??0)<0?'var(--qk-paper,#f6efe0)':'currentColor',
              fontSize: pageMode?undefined:`${size}px`,
              '--qk-reader-color':
                settings.darkMode && settings.fontColor === '#1A292B'
                  ? '#F3ECE0'
                  : settings.fontColor,
            } as React.CSSProperties}
          >
            <div ref={readingRef} dir="rtl" className={(pageMode ? "noon-page-spread" : twoPages?"noon-digital-spread":"noon-reader-text")+" noon-selectable"} onContextMenu={e=>{e.preventDefault();if(pressRef.current?.touch)activateSelection(false);}} onTouchStart={e=>{beginTouchPress(e);if(e.touches.length===1){const a=e.touches[0];swipeRef.current={x:a.clientX,y:a.clientY,time:performance.now()};}else{swipeRef.current=null;}if(e.touches.length===2){cancelLongPress();setSelecting(false);const a=e.touches[0],b=e.touches[1];pinch.current={distance:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),size,next:size};setPinchStart(true);}}} onTouchMove={e=>{const start=swipeRef.current;if(start&&e.touches.length===1&&!pressRef.current?.activated&&!handleDrag.current&&!pinchStart&&settings.pageTurnAnimation!==false&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const a=e.touches[0],dx=a.clientX-start.x,dy=a.clientY-start.y;if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.6){e.currentTarget.style.transform='perspective(1200px) rotateY('+Math.max(-14,Math.min(14,dx/9))+'deg)';e.currentTarget.style.filter='drop-shadow(4px 2px 7px #0003)';}}if(pinch.current&&e.touches.length===2){const a=e.touches[0],b=e.touches[1],p=pinch.current;p.next=boundedReadingSize(p.size*Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)/Math.max(1,p.distance),pageMode,twoPages);}}} onTouchEnd={e=>{e.currentTarget.style.transform='';e.currentTarget.style.filter='';if(pinch.current){if(e.touches.length<2){const p=pinch.current;pinch.current=null;setPinchStart(false);if(p.next!==p.size)changeSize(p.next);}return;}if(pressRef.current?.touch&&Array.from(e.changedTouches).some(t=>t.identifier===pressRef.current?.pointerId)){const t=Array.from(e.changedTouches).find(t=>t.identifier===pressRef.current?.pointerId);finishSelectionPress(t?.clientX,t?.clientY);}const start=swipeRef.current;swipeRef.current=null;if((!pageMode||bookZoom<=1)&&start&&!pinchStart&&e.changedTouches.length===1){const t=e.changedTouches[0],dx=t.clientX-start.x,dy=t.clientY-start.y;if(performance.now()-start.time<850&&Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.6){cancelLongPress();changePage(firstPage+(dx>0?shownPages.length:-shownPages.length));window.scrollTo({top:0});}}setPinchStart(false);pinch.current=null;}} onTouchCancel={e=>{e.currentTarget.style.transform="";e.currentTarget.style.filter="";finishRangeMove();setSelecting(false);loupe.hide();cancelLongPress();swipeRef.current=null;setPinchStart(false);pinch.current=null;}}>
            {pageGroups.map(group=>{const rendered=group.items.map((verse) => {
              const annotation=noteHighlight(notesForVerse.get(verse.id)??[]);
              const isReviewed = markers.review.includes(verse.id);
              const isMemorized = markers.memorized.includes(verse.id);
              const isFavorite = markers.favorite.includes(verse.id);
              const isAudioActiveVerse = activeSyncedWord?.verseId === verse.id;

              const hasBayan = verseIdsWithBayan.has(verse.id);
              const tokens = verseTokens.get(verse.id) ?? tokenizeAyahWords(verse.text);
              const verifiedColors = settings.showTajweed!==false&&tajweedData[verse.id]?exactTajweedWords(tajweedData[verse.id],verse.text):null;

              return (
                <span key={verse.id}>
                {verse.ayah===1 && <><span className="noon-surah-heading">{pageMode?<span className="noon-surah-title">سورة {getSurahMeta(verse.surah)?.name}</span>:<>سورة {getSurahMeta(verse.surah)?.name}</>}</span>{verse.surah!==1&&verse.surah!==9&&(verse.openingBasmala||verses[0]?.text)&&<span className="noon-printed-basmala" aria-label={verse.openingBasmala||verses[0]?.text}>{verse.openingBasmala||verses[0]?.text}</span>}</>}
                <span
                  key={verse.id}
                  data-quran-verse={verse.id}
                  ref={(el) => {
                    verseRefs.current[verse.id] = el;
                  }}
                  onPointerDown={(e) => startLongPress(e, verse)}
                  onPointerMove={handlePointerMoveCheck}
                  onPointerUp={finishPress}
                  onPointerCancel={cancelPointerPress}
                  className="inline noon-verse-text cursor-pointer"
                >
                  {tokens.map((tok, idx) => {
                    const isSyncedWord =
                      activeSyncedWord?.verseId === verse.id &&
                      activeSyncedWord?.wordIndex === tok.wordIndex;
                    const wordPos=wordPositions.get(verse.id+':'+tok.wordIndex)??-1;
                    const inRange=!!selectedSpan&&wordPos>=selectedSpan.start&&wordPos<=selectedSpan.end;
                    const divineStyle =
                      tok.isDivineName
                        ? { color: "var(--qk-divine, "+settings.divineColor+")" }
                        : undefined;
                    const waqfClass =
                      settings.highlightWaqf && (tok.isStandaloneWaqf || tok.hasWaqfMark)
                        ? 'text-[#A66A14] dark:text-[#E7BA62]'
                        : '';

                    return (
                      <span key={idx} className={idx===tokens.length-1?"noon-verse-ending":undefined}>
                        <span
                          data-quran-word={wordPositions.get(verse.id+':'+tok.wordIndex)}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            startLongPress(e, verse, tok.wordIndex, tok.word);
                          }}
                          onPointerMove={handlePointerMoveCheck}
                          onPointerUp={finishPress}
                          onPointerCancel={cancelPointerPress}
                          style={divineStyle}
                          className={`${waqfClass} ${inRange?"noon-selected-word":isSyncedWord?"qk-word-audio":isAudioActiveVerse&&(activeSyncedWord?.wordIndex??-1)<0?"qk-word-audio":annotation?"qk-word-note-"+annotation:isMemorized?"qk-word-memorized":savedWord?.surah===verse.surah&&savedWord.ayah===verse.ayah&&savedWord.wordIndex===tok.wordIndex?"qk-word-resume":""}`}
                        >
                          {settings.showTajweed===false?tok.word:(verifiedColors?.[tok.wordIndex]??localTajweed(tok.word)).map((part,i)=>part.rule?<span key={i} className="noon-tajweed-letter" data-tajweed-rule={part.rule} style={{color:tajweedColor(part.rule)}}>{part.text}</span>:part.text)}
                        </span>{' '}{idx===tokens.length-1&&<><AyahMedallion ayahNumber={verse.ayah}/>{hasBayan && (
                    <span
                      className="inline-block w-1.5 h-1.5 rounded-full bg-[#135D66] dark:bg-[#68C7D2] align-middle mx-0.5"
                      title="يوجد اقتباس في البيان لهذه الآية"
                      aria-label="مرتبط بالبيان"
                    />
                  )}</>}</span>
                    );
                  })}
                  {(isMemorized || isReviewed || isFavorite) && (
                    <span className="sr-only">
                      {isMemorized ? 'محفوظة' : ''} {isReviewed ? 'للمراجعة' : ''} {isFavorite ? 'مفضلة' : ''}
                    </span>
                  )}{' '}
                </span></span>
              );
            });
            return pageMode?<MushafLeaf key={group.page} page={group.page} surah={getSurahMeta(group.items[0]?.surah??1)?.name??''} juz={group.items[0]?.juz??1} style={settings.paperStyle} scale={leafScale} textRatio={bookZoom} contentKey={group.items.map(v=>v.text).join(" ")+JSON.stringify([settings.typography,settings.quranWeight,settings.showTajweed])}>{rendered}</MushafLeaf>:<div key={group.page} className="noon-digital-leaf">{rendered}<div className="noon-page-number">{toArabicDigits(group.page)}</div></div>;
            })}
            {namedRibbons.filter(r=>pageGroups.some(g=>g.items.some(v=>v.surah===r.surah&&v.ayah===r.ayah))).slice(0,5).map((r,i)=><span className="qk-named-ribbon" style={{backgroundColor:r.color,right:(15+i*18)+'px'}} title={r.name} key={i}/>)}
            {pageMode&&shownPages.includes(ribbonPage)&&<span className="noon-red-ribbon" title="علامة آخر قراءة" aria-label="علامة آخر قراءة"/>}
            </div>
          </div>

        </div>

      </div>

      {exportTarget&&<div className="qk-dialog-overlay fixed inset-0 z-[90] bg-black/50 grid place-items-center p-3"><div className="qk-dialog-card bg-white dark:bg-[#142629] rounded-2xl p-4 w-full max-w-md space-y-3" dir="rtl"><div className="flex justify-between"><strong>تنزيل صوت الآيات كاملة</strong><button disabled={exportBusy} onClick={()=>setExportTarget(null)} aria-label="إغلاق">×</button></div><p className="text-sm">من {getSurahMeta(exportTarget.surah)?.name}، الآية {toArabicDigits(exportTarget.ayah)} إلى {getSurahMeta(exportTarget.endSurah)?.name}، الآية {toArabicDigits(exportTarget.endAyah)} · إسلام صبحي</p><label>صيغة الملف <select value={exportFormat} disabled={exportBusy} onChange={e=>{setExportFormat(e.target.value as 'mp3'|'wav');setExportFiles([])}}><option value="mp3">MP3</option><option value="wav">WAV</option></select></label><button className="noon-action w-full" disabled={exportBusy} onClick={()=>void prepareExport()}>{exportBusy?'جارٍ تجهيز الملف…':'تجهيز التنزيل'}</button>{exportError&&<p role="alert">{exportError}</p>}{exportFiles.map(f=><button key={f.name} className="noon-action w-full" onClick={()=>downloadBlob(f.blob,f.name)}>حفظ على الجهاز · {f.name}</button>)}</div></div>}
      <SelectionMagnifier data={loupe.data}/>
      {selection&&handlePoints&&(['anchor','end'] as const).map(which=>handlePoints[which]&&<SelectionHandle key={which} point={handlePoints[which]!} start={which==='anchor'?selection.anchor<=selection.end:selection.end<selection.anchor} label={which==='anchor'?'اسحب بداية التحديد':'اسحب نهاية التحديد'} onPointerDown={e=>dragHandle(e,which)} onPointerMove={moveHandle} onPointerUp={endHandle} onPointerCancel={endHandle} onLostPointerCapture={endHandle}/>)}
      {pinchStart&&<div role="status" className="fixed top-4 left-1/2 -translate-x-1/2 z-40 rounded-full bg-[#135D66] text-white px-4 py-2">{pageMode?toArabicDigits(Math.round(bookZoom*1000)/10)+"٪":toArabicDigits(size)+" بكسل"}</div>}
      <nav aria-label="التنقل في القراءة" className="noon-reader-nav">
        <button type="button" disabled={firstPage===1} onClick={()=>{changePage(firstPage-shownPages.length);window.scrollTo({top:0});}}>السابق</button>
        <div className="noon-inline-zoom" dir="ltr"><button type="button" aria-label="تصغير" disabled={size<=sizeBounds.min} onClick={()=>changeSize(size-1)}>−</button><span aria-label={pageMode?"تكبير المصحف":"حجم الخط"}>{pageMode?toArabicDigits(Math.round(bookZoom*1000)/10)+"٪":(autoFit?'تلقائي':toArabicDigits(size))}</span><button type="button" aria-label="تكبير" disabled={size>=sizeBounds.max} onClick={()=>changeSize(size+1)}>+</button></div>
        <button type="button" disabled={shownPages.includes(604)} onClick={()=>{changePage(firstPage+shownPages.length);window.scrollTo({top:0});}}>التالي</button>
      </nav>
      {/* Synchronized Islam Sobhi Audio Player Bar */}
      {audioVisible && (
        <div
          role="region"
          aria-label="مشغل التلاوة المزامن مع الكلمات"
          className="noon-audio-mini rounded-xl border border-[#C8A24E]/60 p-2 space-y-2"
        >
          <div className="flex items-center gap-2">
            <button type="button" className="noon-action" onClick={togglePlayPause} aria-label={audioPlaying?'إيقاف مؤقت':'تشغيل'}>{audioPlaying?<Pause size={18}/>:<Play size={18}/>}</button>
            <span className="flex-1 text-sm">سورة {getSurahMeta(playingSurah??currentSurah)?.name} · {chosenReciter?.name}{timingNotice&&<small className="block opacity-75">{timingNotice}</small>}</span>
            <button type="button" className="noon-action" aria-expanded={audioExpanded} aria-label="خيارات التلاوة" onClick={()=>setAudioExpanded(v=>!v)}><ChevronDown size={18} style={{transform:audioExpanded?'rotate(180deg)':undefined}}/></button>
            <button type="button" className="noon-action" onClick={stopAudio} aria-label="إيقاف التلاوة"><Square size={16}/></button>
          </div>
          {chosenReciter?.id==='islam_sobhi'&&!officialAudioAvailable(playingSurah??currentSurah)&&<p className="text-xs text-amber-700 dark:text-amber-300">لم يُعتمد تسجيل لهذه السورة بصوت إسلام صبحي. <a className="underline" href="https://archive.org/details/islamsobhiquran" target="_blank" rel="noreferrer">مصدر مرشح للمراجعة، غير مدقّق</a></p>}
          {continueClip&&<button className="noon-action w-full" onClick={()=>{const atEnd=audioDuration>0&&continueClip.end>=audioDuration-.15;if(atEnd&&continueClip.surah<114)void startOrSeekSurahAudio(continueClip.surah+1,0,1);else if(!atEnd)void startOrSeekSurahAudio(continueClip.surah,continueClip.end,continueClip.ayah);else stopAudio();}}>إكمال القراءة بعد التحديد</button>}
          {audioExpanded&&<div className="flex flex-wrap items-center justify-between gap-2">
            {chosenReciter?.id==="islam_sobhi" && <button className="noon-action" onClick={async()=>{try{await downloadSyncedAudio(currentSurah);setAudioError("تم حفظ التلاوة على الجهاز");}catch{setAudioError("تعذر التنزيل من المصدر. يمكنك إضافة الملف من الإعدادات.");}}}>حفظ صوت السورة دون إنترنت</button>}{chosenReciter?.id==="islam_sobhi"&&<button className="noon-action" disabled={surahExportBusy} onClick={async()=>{const n=playingSurah??currentSurah;setSurahExportBusy(true);setSurahFile(null);try{setSurahFile({blob:await officialAudioFile(n),name:"Islam-Sobhi-"+n+".mp3"});}catch(e){setAudioError((e as Error).message);}finally{setSurahExportBusy(false)}}}>{surahExportBusy?"جارٍ تجهيز ملف السورة…":"تنزيل ملف السورة MP3"}</button>}{surahFile&&<button className="noon-action" onClick={()=>downloadBlob(surahFile.blob,surahFile.name)}>حفظ ملف السورة على الجهاز</button>}
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={togglePlayPause}
                aria-label={audioPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                className="w-10 h-10 rounded-xl bg-[#135D66] hover:bg-[#0E4A52] text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                {audioPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#132B2E] dark:text-[#F4EBD6] truncate">
                  سورة {surahMeta?.name} · بصوت القارئ {chosenReciter?.name}
                </div>
                <div className="text-xs text-[#4F6264] dark:text-[#9BB0B2] flex flex-wrap items-center gap-2">
                  {audioLoading ? (
                    <span>جاري تحميل التلاوة الصوتية...</span>
                  ) : activeSyncedWord ? (
                    <span>
                      الآية {toArabicDigits(activeSyncedWord.ayah)} · الكلمة:{' '}
                      <strong className="font-quran text-sm text-[#135D66] dark:text-[#68C7D2]">
                        {activeSyncedWord.word}
                      </strong>
                    </span>
                  ) : (
                    <span>{timingNotice||"اختر موضعًا للاستماع"}</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Playback rate */}
              <div className="flex items-center gap-1 text-xs">
                {[0.75, 1, 1.25].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setPlaybackRate(r)}
                    className={`px-2 py-1 rounded-lg border cursor-pointer ${
                      playbackRate === r
                        ? 'bg-[#135D66] text-white border-[#135D66]'
                        : 'bg-white/75 dark:bg-[#0D1A1C] border-[#C8A24E]/50'
                    }`}
                  >
                    {toArabicDigits(r)}×
                  </button>
                ))}
              </div>

              {/* Sync Intro Offset Fine-tuner */}
              <div className="flex items-center gap-1 text-[11px] bg-white/70 dark:bg-[#0D1A1C] border border-[#C8A24E]/45 rounded-lg px-2 py-1">
                <span>معايرة العرض:</span>
                <button
                  type="button"
                  onClick={() => setIntroOffsetSec((o) => Math.max(-3, +(o - 0.1).toFixed(1)))}
                  className="px-1.5 rounded bg-[#EBE1CA] dark:bg-[#1C3236] cursor-pointer"
                  aria-label="تقديم المزامنة عُشر ثانية"
                >
                  -
                </button>
                <span className="font-mono min-w-[36px] text-center" dir="ltr">
                  {introOffsetSec.toFixed(1)}s
                </span>
                <button
                  type="button"
                  onClick={() => setIntroOffsetSec((o) => Math.min(3, +(o + 0.1).toFixed(1)))}
                  className="px-1.5 rounded bg-[#EBE1CA] dark:bg-[#1C3236] cursor-pointer"
                  aria-label="تأخير المزامنة عُشر ثانية"
                >
                  +
                </button>
              </div>

              <a
                href={RECORDED_SYNC_SOURCE}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-lg bg-[#EBE1CA] dark:bg-[#1C3236] border border-[#C8A24E]/50 text-xs font-semibold flex items-center gap-1 hover:underline"
              >
                <ExternalLink className="w-3 h-3" />
                <span>المصدر</span>
              </a>

              <button
                type="button"
                onClick={stopAudio}
                className="px-2.5 py-1.5 rounded-lg bg-white/75 dark:bg-black/25 border border-[#C8A24E]/45 text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>إغلاق</span>
              </button>
            </div>
          </div>}

          {audioError && (
            <div className="text-xs text-[#8B1E24] dark:text-[#F5A8A8] bg-[#FCEAE8] dark:bg-[#3A181A] px-3 py-1.5 rounded-lg">
              {audioError}
            </div>
          )}

          {/* Scrubber */}
          <div className="flex items-center gap-3 text-xs" dir="ltr">
            <span className="tabular-nums-ar text-[#4F6264] dark:text-[#9BB0B2] w-14 text-right">
              {formatAudioClock(audioCurrentTime)}
            </span>
            <input
              type="range"
              min={clipBoundsRef.current?.start??0}
              max={clipBoundsRef.current?.end??Math.max(1, effectiveDuration)}
              step={0.1}
              value={Math.max(clipBoundsRef.current?.start??0,Math.min(audioCurrentTime,clipBoundsRef.current?.end??Math.max(1,effectiveDuration)))}
              onChange={(e) => {
                const sec = Math.max(clipBoundsRef.current?.start??0,Math.min(Number(e.target.value),clipBoundsRef.current?.end??Infinity));
                setAudioCurrentTime(sec);
                if (audioRef.current) {
                  audioRef.current.currentTime = sec;
                }
              }}
              aria-label="شريط التقدم الصوتي"
              className="flex-1 accent-[#135D66] cursor-pointer"
            />
            <span className="tabular-nums-ar text-[#4F6264] dark:text-[#9BB0B2] w-14">
              {formatAudioClock(effectiveDuration)}
            </span>
          </div>
        </div>
      )}

      {noteVerse&&<div className="fixed inset-0 z-[60] bg-black/35 grid place-items-center p-3" onClick={()=>setNoteVerse(null)}><div role="dialog" aria-modal="true" aria-label="ملاحظات الآية" className="noon-note-sheet" onClick={e=>e.stopPropagation()}>
        <div className="flex items-center justify-between"><strong>ملاحظات الآية {toArabicDigits(noteVerse.ayah)} · {getSurahMeta(noteVerse.surah)?.name}</strong><button className="noon-action" aria-label="إغلاق" onClick={()=>setNoteVerse(null)}><X size={18}/></button></div>
        <p className="font-quran text-lg">{noteVerse.text}</p>
        {(notesForVerse.get(noteVerse.id)??[]).map(n=><article key={n.id} className="border rounded-xl p-3 space-y-2"><p className="text-sm opacity-75">{new Date(n.createdAt).toLocaleString('ar-SA')}</p>{n.title&&<strong>{n.title}</strong>}{n.text&&<p className="whitespace-pre-wrap">{n.text}</p>}{n.audioDataUrl&&<audio controls preload="none" src={n.audioDataUrl} className="w-full"/>}<button className="noon-action" onClick={()=>{setNoteVerse(null);onEditNote(n);}}>عرض وتعديل</button></article>)}
        <div className="flex gap-2 flex-wrap"><button className="noon-action" onClick={()=>{onOpenNoteModal({scope:'ayah',surah:noteVerse.surah,ayah:noteVerse.ayah},noteVerse.text);setNoteVerse(null);}}>إضافة ملاحظة</button><button className="noon-action" onClick={()=>{onOpenRecordingModal({scope:'ayah',surah:noteVerse.surah,ayah:noteVerse.ayah});setNoteVerse(null);}}>إضافة تسجيل</button><button className="noon-action" onClick={()=>{openOptionsMenu({verse:noteVerse,x:0,y:0},'ayah');setNoteVerse(null);}}>خيارات الآية</button></div>
      </div></div>}
      {/* Ayah/Word Options Menu + Smaller Attached Bayan Popover ("نافذة أصغر ولاصقة للنافذة نفسها") */}
      {contextMenu && (
        <div
          className="qk-dialog-overlay noon-context-overlay fixed inset-0 z-50 flex justify-center bg-black/25 p-3 sm:p-4"
          onClick={() => {
            setContextMenu(null);
            setBayanPopoverOpen(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`noon-context-pair ${bayanPopoverOpen?"noon-context-pair-open":""}`} dir="ltr"
          >
            {/* Primary Options Menu Window */}
            <div
              role="dialog"
              aria-label="أدوات الموضع المختار"
              dir="rtl"
              className="noon-context-main bg-[#F7F1E2] dark:bg-[#142629] border-2 border-[#C8A24E] shadow-2xl text-[#1A292B] dark:text-[#F1EAE0]"
            >
              <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-[#C8A24E]/45">
                <span className="text-xs font-bold text-[#135D66] dark:text-[#68C7D2]">
                  سورة {getSurahMeta(contextMenu.verse.surah)?.name} · الآية{' '}
                  {toArabicDigits(contextMenu.verse.ayah)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setContextMenu(null);
                    setBayanPopoverOpen(false);
                  }}
                  aria-label="إغلاق قائمة الأدوات"
                  className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1 mb-2"><button className="noon-action" onClick={()=>{setRibbonTarget({surah:contextMenu.verse.surah,ayah:contextMenu.verse.ayah,wordIndex:contextMenu.wordIndex});setContextMenu(null);setRibbonsOpen(true);}}>علامة ملونة</button><button className="noon-action" disabled={!contextMenu.wordText} onClick={()=>{setJourney(contextMenu.wordText??'');setJourneyLimit(40);setContextMenu(null);}}>رحلة الكلمة</button></div>
              <button className="noon-action w-full mb-2" onClick={()=>{const v=contextMenu.verse;const ok=saveResearchClip({kind:'verse',surah:v.surah,ayah:v.ayah,title:'سورة '+getSurahMeta(v.surah)?.name+' · '+toArabicDigits(v.ayah),quote:contextMenu.range?.text??v.text});if(ok)setContextMenu(null);}}>إضافة إلى دفتر الباحث</button>
              {!!(notesForVerse.get(contextMenu.verse.id)?.length)&&<button className="noon-action w-full mb-2" onClick={()=>{setNoteVerse(contextMenu.verse);setContextMenu(null);setBayanPopoverOpen(false);}}>عرض الملاحظات والتسجيلات</button>}

              {contextMenu.range&&<p className="text-xs bg-[#135D66]/10 rounded p-2 mb-2">{contextMenu.range.text}</p>}
              {contextMenu.wordText && !contextMenu.range && <div className="mb-2 flex flex-wrap gap-1 items-center" aria-label="تحديد الحرف">
                <span className="text-xs">الحروف:</span>
                {segmentArabicWordLetters(contextMenu.wordText).map((unit,idx)=><button key={idx} type="button" aria-pressed={scopeChoice==='letter'&&contextMenu.letterIndex===idx} className="noon-action font-quran" onClick={()=>{setContextMenu({...contextMenu,letterIndex:idx,letterText:unit});setScopeChoice('letter');}}>{unit}</button>)}
              </div>}
              <details className="noon-advanced-menu mb-2"><summary>علامات الحفظ والمراجعة والمفضلة</summary><div className="grid grid-cols-3 gap-1 mt-2">
                {([{key:'memorized',label:'حفظ',icon:CheckCircle2},{key:'review',label:'مراجعة',icon:RotateCcw},{key:'favorite',label:'مفضلة',icon:Star}] as const).map(({key,label,icon:Icon})=><button key={key} type="button" aria-pressed={markers[key].includes(contextMenu.verse.id)} className={'noon-action flex flex-col items-center text-xs '+(markers[key].includes(contextMenu.verse.id)?'bg-[#135D66] text-white':'')} onClick={()=>onToggleMarker(key,contextMenu.verse.id)}><Icon size={16}/>{label}</button>)}
              </div></details>
              {/* Scope switcher inside popup */}
              <div className="flex flex-wrap gap-1 mb-3">
                {(
                  [
                    { id: 'letter', label: 'حرف', disabled: !contextMenu.letterText },
                    { id: 'word', label: 'كلمة', disabled: !contextMenu.wordText },
                    { id: 'ayah', label: 'آية', disabled: false },
                    { id: 'surah', label: 'سورة', disabled: false },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    disabled={s.disabled}
                    onClick={() => setScopeChoice(s.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs border cursor-pointer disabled:opacity-35 ${
                      scopeChoice === s.id
                        ? 'bg-[#135D66] text-white border-[#135D66]'
                        : 'bg-white/70 dark:bg-[#0D1A1C] border-[#C8A24E]/50'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <div className="divide-y divide-[#C8A24E]/35">
                <button type="button" className="w-full min-h-[44px] px-2 flex items-center justify-between" onClick={()=>{setExportTarget({surah:contextMenu.verse.surah,ayah:contextMenu.verse.ayah,endSurah:contextMenu.range?.endSurah??contextMenu.verse.surah,endAyah:contextMenu.range?.endAyah??contextMenu.verse.ayah});setExportFiles([]);setExportError('');setContextMenu(null);setBayanPopoverOpen(false)}}>تنزيل صوت الآية أو الآيات المحددة</button>
                <button
                  type="button"
                  onClick={() => handleListenFromMenu(contextMenu)}
                  className="w-full min-h-[44px] px-2 flex items-center justify-between hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-colors cursor-pointer"
                >
                  <span className="font-medium text-sm">سماع الكلمة أو الآية</span>
                  <Volume2 className="w-4 h-4 text-[#135D66] dark:text-[#68C7D2]" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const loc = buildLocationFromTarget(contextMenu, scopeChoice);
                    onOpenNoteModal(loc, contextMenu.range?.text??contextMenu.verse.text);
                  }}
                  className="w-full min-h-[44px] px-2 flex items-center justify-between hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-colors cursor-pointer"
                >
                  <span className="font-medium text-sm">ملاحظة أو تذكرة</span>
                  <NotebookPen className="w-4 h-4 text-[#135D66] dark:text-[#68C7D2]" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const loc = buildLocationFromTarget(contextMenu, scopeChoice);
                    onOpenRecordingModal(loc);
                  }}
                  className="w-full min-h-[44px] px-2 flex items-center justify-between hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-colors cursor-pointer"
                >
                  <span className="font-medium text-sm">تسجيل صوتي</span>
                  <Mic className="w-4 h-4 text-[#135D66] dark:text-[#68C7D2]" />
                </button>

                <button
                  type="button"
                  onClick={() => setBayanPopoverOpen((prev) => !prev)}
                  aria-expanded={bayanPopoverOpen}
                  className={`w-full min-h-[44px] px-2 flex items-center justify-between rounded-lg transition-colors cursor-pointer ${
                    bayanPopoverOpen
                      ? 'bg-[#D7ECEE] dark:bg-[#17484F] text-[#0E4A52] dark:text-[#EAF9FA]'
                      : 'hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  <span className="font-medium text-sm flex items-center gap-2">
                    <span>البيان الحق للقرآن</span>

                  </span>
                  <BookMarked className="w-4 h-4 text-[#135D66] dark:text-[#68C7D2]" />
                </button>

                <button
                  type="button"
                  onClick={() => handleCopyFromMenu(contextMenu)}
                  className="w-full min-h-[44px] px-2 flex items-center justify-between hover:bg-black/5 dark:hover:bg-white/5 rounded-lg transition-colors cursor-pointer"
                >
                  <span className="font-medium text-sm">نسخ</span>
                  <Copy className="w-4 h-4 text-[#135D66] dark:text-[#68C7D2]" />
                </button>

                <button type="button" className="noon-reader-option" onClick={()=>{onGoToHifz(contextMenu.verse);setContextMenu(null);}}><span>تسميع هذه الآية</span><Mic size={16}/></button>
                <details className="noon-advanced-menu"><summary>خيارات القراءة الأخرى</summary>
                <button type="button" className="noon-reader-option" onClick={()=>{setContextMenu(null);setBayanPopoverOpen(false);setIndexOpen(true);}}><span>الفهرس والسور والأجزاء</span><List size={16}/></button>
                <button type="button" className="noon-reader-option" onClick={()=>{setContextMenu(null);setBayanPopoverOpen(false);onOpenReadingSettings();}}><span>إعدادات القراءة</span></button>
                {pageMode&&<button type="button" className="noon-reader-option" onClick={()=>{setFullPage(v=>!v);setContextMenu(null);setBayanPopoverOpen(false);}}>{fullPage?'خروج من ملء الشاشة':'ملء الشاشة'}</button>}
                {canManageQuranText&&<button type="button" className="noon-reader-option" onClick={()=>{setContextMenu(null);setReplaceDrawerOpen(true);}}>استبدال النص القرآني</button>}
                <details className="p-2"><summary className="cursor-pointer text-sm">التكبير والتصغير</summary><ReadingSizeControl size={size} onChange={changeSize} min={sizeBounds.min} max={sizeBounds.max} step={.25} slider/></details>
                {<label className="flex justify-between items-center text-sm p-2">الانتقال إلى صفحة<input aria-label="رقم الصفحة" type="number" min={1} max={604} defaultValue={selectedPage} onKeyDown={e=>{if(e.key==='Enter'){changePage(Number(e.currentTarget.value)||1);setContextMenu(null);}}} className="w-20 rounded border p-1"/></label>}
          {/* Preserved Source / Copyright Footer */}
          <details className="text-xs text-[#4F6264] dark:text-[#9BB0B2]"><summary className="cursor-pointer">مصادر النص والتلاوة</summary><footer className="pt-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">
                نص القرآن الكريم المعتمد ({toArabicDigits(verses.length)} آية · ١١٤ سورة)
              </span>
              <a
                href={RECORDED_SYNC_SOURCE}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[#135D66] dark:text-[#68C7D2] font-semibold hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>تلاوات القارئ إسلام صبحي (MP3Quran)</span>
              </a>
            </div>
            {copyrightNotice.length > 0 && (
              <div className="p-3 rounded-xl bg-white/50 dark:bg-[#0D1A1C]/50 border border-[#C8A24E]/30 space-y-0.5 text-[11px] leading-relaxed">
                {copyrightNotice.map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
              </div>
            )}
          </footer></details></details>
              </div>
            </div>

            {/* Smaller Attached Popover Window Flush Beside the Options Menu */}
            {bayanPopoverOpen && (
              <div
                role="dialog"
                aria-label="اقتباسات البيان المرتبطة"
                dir="rtl" className="noon-context-bayan flex flex-col bg-[#FBF6E9] dark:bg-[#102023] border-2 border-[#C8A24E] shadow-2xl text-[#1A292B] dark:text-[#F1EAE0]"
              >
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#C8A24E]/45">
                  <span className="text-xs font-bold text-[#135D66] dark:text-[#68C7D2]">
                    البيانات المرتبطة بالتحديد
                  </span>
                  <button
                    type="button"
                    onClick={() => setBayanPopoverOpen(false)}
                    aria-label="إغلاق نافذة الاقتباسات"
                    className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-black/5 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="overflow-y-auto min-h-0 space-y-2 flex-1">
                  {selectedBayanQuery&&<BayanVerseList key={JSON.stringify(selectedBayanQuery)} query={selectedBayanQuery}/>}
                  {loadingContextQuotes && <p className="text-xs">جاري تحميل المواد الإضافية…</p>}
                  {relatedAdditional.length>0 && <h4 className="font-semibold text-xs">مواد البيان المضافة</h4>}
                  {relatedAdditional.map(q=><button type="button" key={q.id} onClick={()=>setActiveQuoteModal(q)} className="w-full text-right rounded-xl border border-[#C8A24E]/50 p-2 text-xs space-y-1">
                    <span className="font-semibold block">{q.title}{q.pageNumber ? ' · ص '+toArabicDigits(q.pageNumber):''}</span>
                    <span className="line-clamp-2">{q.snippet}</span>
                  </button>)}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Separate Quote Modal Dynamically Sized to Quote Content */}
      {activeQuoteModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`اقتباس رقم ${toArabicDigits(activeQuoteModal.rank)}`}
          onClick={() => setActiveQuoteModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${getDynamicQuoteModalSize(
              activeQuoteModal.quoteText.length
            )} max-h-[85vh] flex flex-col rounded-2xl bg-[#FBF6E8] dark:bg-[#132427] border-2 border-[#C8A24E] shadow-2xl p-5 sm:p-6 text-[#1A292B] dark:text-[#F1EAE0]`}
          >
            <div className="flex items-start justify-between gap-3 pb-3 mb-4 border-b border-[#C8A24E]/45">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#135D66] text-white text-xs font-bold">
                    اقتباس رقم {toArabicDigits(activeQuoteModal.rank)}
                  </span>
                  {activeQuoteModal.pageNumber && (
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#EBE1CA] dark:bg-[#1C3236] border border-[#C8A24E]/60 text-xs font-semibold">
                      صفحة رقم {toArabicDigits(activeQuoteModal.pageNumber)}
                    </span>
                  )}
                </div>
                <h3 className="font-display-ar font-bold text-lg sm:text-xl">
                  {activeQuoteModal.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setActiveQuoteModal(null)}
                aria-label="إغلاق نافذة الاقتباس"
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 pr-1">
              <p className="text-base sm:text-lg leading-[2] whitespace-pre-line text-[#1E3133] dark:text-[#EFE4CA]">
                {activeQuoteModal.quoteText}
              </p>
            </div>

            <div className="pt-4 mt-4 border-t border-[#C8A24E]/40 flex flex-wrap items-center justify-between gap-2.5">
              {activeQuoteModal.sourceType === 'pdf' &&
              activeQuoteModal.pdfId &&
              activeQuoteModal.pageNumber ? (
                <button
                  type="button"
                  onClick={() => {
                    const pId = activeQuoteModal.pdfId!;
                    const pNum = activeQuoteModal.pageNumber!;
                    setActiveQuoteModal(null);
                    setContextMenu(null);
                    setBayanPopoverOpen(false);
                    onOpenPdfPage(pId, pNum);
                  }}
                  className="px-4 h-10 rounded-xl bg-[#135D66] hover:bg-[#0F4C54] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  <span>فتح الصفحة رقم ({toArabicDigits(activeQuoteModal.pageNumber)}) للتحقق</span>
                </button>
              ) : activeQuoteModal.sourceUrl ? (
                <a
                  href={activeQuoteModal.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 h-10 rounded-xl bg-[#135D66] hover:bg-[#0F4C54] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>فتح المصدر الأصلي</span>
                </a>
              ) : (
                <span />
              )}

              <button
                type="button"
                onClick={() => setActiveQuoteModal(null)}
                className="px-4 h-10 rounded-xl bg-[#EBE1CA] dark:bg-[#1C3236] border border-[#C8A24E]/60 text-xs sm:text-sm font-semibold cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
