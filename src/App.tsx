import {loadQuranEditions,saveQuranEditions} from './utils/offlineStore';
import type {QuranEdition} from './utils/quranEditions';
import type {BayanScopeQuery} from './utils/bayanScopeSearch';
import {loadHifz,HIFZ_KEY} from './utils/hifz';
import {mergePersonalBackup,type PersonalBackup} from './utils/personalBackup';
import {closeBackLayer,requestAppBack} from './utils/backNavigation';
import { FORUM_THEME } from './data/forumTheme';
import { AudioLibrary } from './components/AudioLibrary';
import { DelegationSignature } from './components/DelegationSignature';
import { getCorpusManifest, isCorpusPdf, BAYAN_FORUM_URL } from './utils/bayanCorpus';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Menu, Settings, Bell, X, BookOpen, Search, NotebookPen, BookMarked, Volume2, Mic, LibraryBig } from 'lucide-react';
import type {
  AppSettings,
  BayanForumConfig,
  BayanItem,
  BayanPdfSummary,
  NoteItem,
  ReciterConfig,
  SectionId,
  SettingsScope,
  TextLocationRef,
  VerseMarkers,
} from './types';
import {
  parseAndValidateQuranText,
  type QuranVerse,
  type QuranValidationSummary,
} from './utils/quranParser';
import {
  loadLocalBayan,
  loadLocalJson,
  saveLocalJson,
  loadLocalNotes,
  loadPrivateNotes,
  savePrivateNotes,
  loadMarkers,
  loadOfflineQuran,
  loadReciters,
  loadSettings,
  saveLocalBayan,
  saveLocalNotes,
  saveMarkers,
  saveOfflineQuran,
  saveReciters,
  saveSettings,
} from './utils/offlineStore';
import { getSurahMeta } from './data/mushafMetadata';
import { toArabicDigits } from './utils/arabicText';
import { NAV_ITEMS, Sidebar } from './components/Sidebar';
const HifzView=lazy(()=>import('./components/HifzView').then(m=>({default:m.HifzView})));
import { HomeView, QuranHomeView } from './components/HomeView';
import { QuranView, type ReaderTool } from './components/QuranView';
import { QuranToolsView } from './components/QuranToolsView';
import { BayanView } from './components/BayanView';
import { NotesView } from './components/NotesView';
import { AiAssistantView } from './components/AiAssistantView';
import { SmartSearchView } from './components/SmartSearchView';
import { ForumView } from './components/ForumView';
import { SettingsModal } from './components/SettingsModal';
import { NoteEditorModal } from './components/NoteEditorModal';
import { DelegationWelcome } from './components/DelegationWelcome';
import { AudioRecorderModal } from './components/AudioRecorderModal';

function bayanAdminFetch(url:string,init:RequestInit){
 const headers=new Headers(init.headers);
 const key=sessionStorage.getItem("qk_bayan_admin_session");
 if(key)headers.set("X-Bayan-Admin",key);
 return fetch(url,{...init,headers});
}
export default function App() {
  const [activeSection,setSection]=useState<SectionId>('home');
  const [searchScope,setSearchScope]=useState<'quran'|'bayan'|'all'>('all');
  const [sectionTrail,setSectionTrail]=useState<SectionId[]>([]);
  const activeRef=useRef<SectionId>('home'),trailRef=useRef<SectionId[]>([]);
  const setActiveSection=useCallback((section:SectionId)=>{
    if(activeRef.current===section)return;
    if(section==='search')setSearchScope(activeRef.current==='bayan'?'bayan':['quranHome','quranTools','quran','mushaf','hifz'].includes(activeRef.current)?'quran':'all');
    trailRef.current=[...trailRef.current,activeRef.current];
    setSectionTrail(trailRef.current);activeRef.current=section;setSection(section);
    window.scrollTo({top:0});
  },[]);
  const goBackSection=useCallback(()=>{
    const previous=trailRef.current.at(-1)??(['quran','mushaf','hifz','quranTools'].includes(activeRef.current)?'quranHome':'home');
    if(previous===activeRef.current)return false;
    trailRef.current=trailRef.current.slice(0,-1);setSectionTrail(trailRef.current);
    activeRef.current=previous;setSection(previous);window.scrollTo({top:0});return true;
  },[]);

  const [hifzInitial,setHifzInitial]=useState<string|undefined>();
  const [hifzInitialTab,setHifzInitialTab]=useState<'practice'|'review'>('practice');
  const [readerTool,setReaderTool]=useState<ReaderTool>();
  const [bayanAdmin,setBayanAdmin]=useState(false);
  const returnSection=sectionTrail.at(-1)??null;
  useEffect(()=>{if(activeSection!=='bayan')setBayanAdmin(false);},[activeSection]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsScope,setSettingsScope]=useState<SettingsScope>('home');
  const settingsTrail=useRef<SettingsScope[]>([]);
  const openSettings=(scope:SettingsScope)=>{settingsTrail.current=[];setSettingsScope(scope);setSettingsOpen(true);};
  const changeSettingsScope=(scope:SettingsScope)=>{if(scope!==settingsScope){settingsTrail.current.push(settingsScope);setSettingsScope(scope);}};
  const [audioOnOpen, setAudioOnOpen] = useState(false);
  const [audioLibraryOpen,setAudioLibraryOpen]=useState(false);

  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [markers, setMarkers] = useState<VerseMarkers>(() => loadMarkers());
  const [reciters, setReciters] = useState<ReciterConfig[]>(() => loadReciters());
  const [bayanItems, setBayanItems] = useState<BayanItem[]>(() => loadLocalBayan());
  const [bayanPdfs, setBayanPdfs] = useState<BayanPdfSummary[]>([]);
  const [bundledPdfs,setBundledPdfs]=useState<BayanPdfSummary[]>([]);
  useEffect(()=>{getCorpusManifest().then(setBundledPdfs).catch(()=>{});},[]);
  const allBayanPdfs=useMemo(()=>[...bundledPdfs,...bayanPdfs.filter(p=>!bundledPdfs.some(b=>b.id===p.id))],[bundledPdfs,bayanPdfs]);
  const [bayanForumConfig, setBayanForumConfig] = useState<BayanForumConfig>({
    forumUrl: BAYAN_FORUM_URL,
    forumTitle: 'موسوعة البيان — رابط مشاركاتي في المنتدى',
    forumEnabled: false,
  });
  const [notes, setNotes] = useState<NoteItem[]>(() => loadLocalNotes());

  // Quran dataset state
  const [quranStatus, setQuranStatus] = useState<'loading' | 'valid' | 'missing' | 'invalid'>('loading');
  const [canonicalVerses, setVerses] = useState<QuranVerse[]>([]);
  const [editions,setEditions]=useState<QuranEdition[]>([]);
  const [editionId,setEditionId]=useState(()=>loadLocalJson('qk_active_edition','approved'));
  useEffect(()=>{void loadQuranEditions().then(setEditions)},[]);
  const verses=editions.find(e=>e.id===editionId)?.verses??canonicalVerses;
  const selectEdition=(id:string)=>{setEditionId(id);saveLocalJson('qk_active_edition',id)};
  const addEdition=async(e:QuranEdition)=>{const next=[...editions,e];await saveQuranEditions(next);setEditions(next);selectEdition(e.id);};
  const [copyrightNotice, setCopyrightNotice] = useState<string[]>([]);
  const [validationSummary, setValidationSummary] = useState<QuranValidationSummary | undefined>();
  const [importError, setImportError] = useState<string | null>(null);
  const [downloadingOffline, setDownloadingOffline] = useState(false);

  // Navigation position inside Mushaf & Bayan PDF reader
  const [currentSurah, setCurrentSurah] = useState(() => loadLocalJson("qk_position_v1", {surah:1,ayah:1}).surah);
  const [focusedAyah, setFocusedAyah] = useState<number | null>(() => loadLocalJson("qk_position_v1", {surah:1,ayah:1}).ayah);
  const [bayanFocusLocation, setBayanFocusLocation] = useState<TextLocationRef | null>(null);
  const [focusedPdfTarget, setFocusedPdfTarget] = useState<{ pdfId: string; pageNumber: number; match?:BayanScopeQuery } | null>(null);

  // Modals triggered from Quran or Notes
  const [noteModalState, setNoteModalState] = useState<{
    open: boolean;
    editingNote: NoteItem | null;
    location: TextLocationRef;
    verseText?: string;
  }>({
    open: false,
    editingNote: null,
    location: { scope: 'ayah', surah: 1, ayah: 1 },
  });

  const [recordingModalState, setRecordingModalState] = useState<{
    open: boolean;
    location: TextLocationRef;
  }>({
    open: false,
    location: { scope: 'ayah', surah: 1, ayah: 1 },
  });

  const [activeReminderBanner, setActiveReminderBanner] = useState<NoteItem | null>(null);
  useEffect(()=>{
    const back=(e:Event)=>{
      if(closeBackLayer(100)){}
      else if(noteModalState.open){setNoteModalState(v=>({...v,open:false}));}
      else if(recordingModalState.open){setRecordingModalState(v=>({...v,open:false}));}
      else if(settingsOpen){const prev=settingsTrail.current.pop();if(prev)setSettingsScope(prev);else setSettingsOpen(false);}
      else if(audioLibraryOpen){setAudioLibraryOpen(false);}
      else if(mobileMenuOpen){setMobileMenuOpen(false);}
      else if(closeBackLayer()){}
      else if(activeSection==='quranHome'&&!window.dispatchEvent(new Event('qk-index-back',{cancelable:true}))){}
      else {
        if(!goBackSection())return;
        if(activeSection==='bayan')setFocusedPdfTarget(null);
      }
      e.preventDefault();
    };
    window.addEventListener('qk-native-back',back);
    return()=>window.removeEventListener('qk-native-back',back);
  },[activeSection,settingsOpen,noteModalState.open,recordingModalState.open,audioLibraryOpen,mobileMenuOpen,goBackSection]);
  // Android/browser Back is routed through the same visible-layer handler as
  // the in-app arrow. Keep one guard entry, not one entry per render.
  useEffect(()=>{
    const arm=()=>{if(history.state?.qkBackGuard!==true)history.pushState({...history.state,qkBackGuard:true},'',location.href);};
    const onPop=()=>{if(history.state?.qkBackGuard===true)return;if(requestAppBack())arm();};
    const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!e.defaultPrevented&&requestAppBack())e.preventDefault();};
    // Arm after a real gesture; Chromium can skip entries inserted before
    // user activation. Keep one guard entry for all current UI layers.
    window.addEventListener('popstate',onPop);window.addEventListener('keydown',onKey);
    document.addEventListener('click',arm,{capture:true,passive:true});
    return()=>{window.removeEventListener('popstate',onPop);window.removeEventListener('keydown',onKey);document.removeEventListener('click',arm,true);};
  },[]);



  useEffect(() => { saveLocalJson("qk_position_v1", {surah: currentSurah, ayah: focusedAyah ?? 1}); }, [currentSurah, focusedAyah]);

  useEffect(()=>{let live=true;loadPrivateNotes().then(items=>{if(live&&items)setNotes(items);});return()=>{live=false;};},[]);
  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.darkMode);
  }, [settings.darkMode]);

  const interfaceScope=activeSection==='forum'||activeSection==='notes'?activeSection:'home';
  const uiTypography={...settings.typography?.home,...settings.typography?.[interfaceScope]};
  const quranTypography=settings.typography?.[activeSection==='mushaf'?'mushaf':'quran'];
  const bayanTypography=settings.typography?.bayan;
  const fontNames={sindhi:'"KFGQPC Sindhi Naskh",Tahoma,Arial,sans-serif',messiri:'"El Messiri",Tahoma,Arial,sans-serif',system:'Tahoma,Arial,sans-serif',amiri:'"Amiri Quran",BayanNaskh,serif',noto:'BayanNaskh,"Amiri Quran",serif',original:'inherit'};
  const fontName=(choice:keyof typeof fontNames|undefined,fallback:keyof typeof fontNames)=>fontNames[choice??fallback]||fontNames[fallback];
  useEffect(()=>{document.documentElement.style.fontSize=(uiTypography.size??settings.uiFontSize)+'px';},[uiTypography.size,settings.uiFontSize]);

  // Initial load of Quran, Bayan, and Notes (with offline fallback)
  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      // Load Quran
      const privateDevelopment = import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
      const customText = loadLocalJson('qk_custom_text', false);
      const allowCachedText = privateDevelopment || !customText;
      const readApprovedCache = async () => {const cached=allowCachedText?await loadOfflineQuran():null;return cached&&((privateDevelopment&&customText)||cached.verses.filter(v=>!!v.openingBasmala).length===112)?cached:null;};
      try {
        if (settings.offlineEnabled || !navigator.onLine || (privateDevelopment && customText)) {
          const cached = await readApprovedCache();
          if (cached && cached.verses.length === 6236 && !cancelled) {
            setVerses(cached.verses);
            setCopyrightNotice(cached.copyrightNotice);
            setQuranStatus('valid');

          }
        }

        if (!(privateDevelopment && customText) || !(await readApprovedCache())) {
        const res = await fetch('/preview-data/quran.json');
        const data = await res.json();
        if (cancelled) return;

        if (data.status === 'valid') {
          setVerses(data.verses);
          setCopyrightNotice(data.copyrightNotice ?? []);
          setValidationSummary(data.validation);
          setQuranStatus('valid');
          void saveOfflineQuran({verses:data.verses,copyrightNotice:data.copyrightNotice??[],tanzilUrl:data.tanzilUrl??"https://tanzil.net",downloadedAt:new Date().toISOString()}).then(() => saveLocalJson("qk_custom_text", false)).catch(()=>{});
        } else if (data.status === 'invalid') {
          setValidationSummary(data.validation);
          setCopyrightNotice(data.copyrightNotice ?? []);
          setQuranStatus('invalid');
        } else {
          // Check offline IndexedDB cache before declaring missing
          const cached = await readApprovedCache();
          if (cached && cached.verses.length === 6236) {
            setVerses(cached.verses);
            setCopyrightNotice(cached.copyrightNotice);
            setQuranStatus('valid');
          } else {
            setQuranStatus('missing');
          }
        }
        }
      } catch {
        const cached = await readApprovedCache();
        if (!cancelled) {
          if (cached && cached.verses.length === 6236) {
            setVerses(cached.verses);
            setCopyrightNotice(cached.copyrightNotice);
            setQuranStatus('valid');
          } else {
            setQuranStatus('missing');
          }
        }
      }

      // This standalone preview retains local Bayan and notes; live integrations require the server.

    }

    bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  // Periodic Reminder Checker
  useEffect(() => {
    const checkReminders = () => {
      const now = Date.now();
      const due = notes.find(
        (n) =>
          n.reminderAt &&
          !n.reminderFired &&
          !Number.isNaN(new Date(n.reminderAt).getTime()) &&
          new Date(n.reminderAt).getTime() <= now
      );
      if (!due) return;

      setActiveReminderBanner(due);
      const updated = notes.map((n) => (n.id === due.id ? { ...n, reminderFired: true } : n));
      setNotes(updated);
      saveLocalNotes(updated); void savePrivateNotes(updated).catch(()=>{});

      if (due.notifyBrowser && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        const sName = getSurahMeta(due.location.surah)?.name ?? `سورة ${due.location.surah}`;
        new Notification(due.title || `تذكير: سورة ${sName}`, {
          body: due.text,
        });
      }
    };

    const id = window.setInterval(checkReminders, 15000);
    checkReminders();
    return () => window.clearInterval(id);
  }, [notes]);

  const getPersonalBackup=():PersonalBackup=>({version:1,notes,markers,hifz:loadHifz()});
  const restorePersonalBackup=async(data:PersonalBackup)=>{
    const merged=mergePersonalBackup(getPersonalBackup(),data);
    // Fail before writing if device storage cannot accept the new progress.
    const progress=JSON.stringify(merged.hifz),mark=JSON.stringify(merged.markers);
    const oldProgress=localStorage.getItem(HIFZ_KEY),oldMarkers=localStorage.getItem('qk_markers_v1');
    try{
      localStorage.setItem(HIFZ_KEY,progress);localStorage.setItem('qk_markers_v1',mark);
      await savePrivateNotes(merged.notes);
    }catch(e){
      if(oldProgress===null)localStorage.removeItem(HIFZ_KEY);else localStorage.setItem(HIFZ_KEY,oldProgress);
      if(oldMarkers===null)localStorage.removeItem('qk_markers_v1');else localStorage.setItem('qk_markers_v1',oldMarkers);
      throw e;
    }
    setNotes(merged.notes);saveLocalNotes(merged.notes);setMarkers(merged.markers);
    window.dispatchEvent(new Event('qk-personal-backup-restored'));
  };

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  };

  const handleImportQuranFile = async (rawText: string) => {
    if (!(import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname))) {
      throw new Error('إدارة النص القرآني غير متاحة في النسخة العامة.');
    }
    setImportError(null);
    const localResult = parseAndValidateQuranText(rawText);
    if (localResult.status !== 'valid') {
      setValidationSummary(localResult.validation);
      setImportError('الملف المختار لم يجتز فحص ١١٤ سورة و٦٢٣٦ آية بمعرّفات فريدة؛ تم الإبقاء على النص الحالي.');
      return;
    }

    try {
      await saveOfflineQuran({verses:localResult.verses,copyrightNotice:localResult.copyrightNotice,tanzilUrl:localResult.tanzilUrl,downloadedAt:new Date().toISOString()});
      setVerses(localResult.verses);setCopyrightNotice(localResult.copyrightNotice);setValidationSummary(localResult.validation);setQuranStatus('valid');
      saveLocalJson("qk_custom_text",true);
    } catch {setImportError("تعذّر حفظ النص على الجهاز.");}

  };

  const handleDownloadOfflineContent = async () => {
    if (verses.length !== 6236) return;
    setDownloadingOffline(true);
    try {
      const downloadedAt = new Date().toISOString();
      await saveOfflineQuran({
        verses:canonicalVerses,
        copyrightNotice,
        tanzilUrl: 'https://tanzil.net',
        downloadedAt,
      });
      handleUpdateSettings({
        offlineDownloadedAt: downloadedAt,
        offlineEnabled: true,
      });
    } finally {
      setDownloadingOffline(false);
    }
  };

  const handleToggleMarker = (type: keyof VerseMarkers, verseId: string) => {
    setMarkers((prev) => {
      const exists = prev[type].includes(verseId);
      const nextList = exists
        ? prev[type].filter((id) => id !== verseId)
        : [...prev[type], verseId];
      const next = { ...prev, [type]: nextList };
      saveMarkers(next);
      return next;
    });
  };

  const handleAddReciter = (reciter: Omit<ReciterConfig, 'id'>) => {
    const newRec: ReciterConfig = {
      ...reciter,
      id: `rec_${Date.now()}`,
    };
    const next = [...reciters, newRec];
    setReciters(next);
    saveReciters(next);
    handleUpdateSettings({ selectedReciterId: newRec.id });
  };

  const handleRemoveReciter = (id:string) => { if(id==="islam_sobhi")return;const next=reciters.filter(r=>r.id!==id);setReciters(next);saveReciters(next);handleUpdateSettings({selectedReciterId:"islam_sobhi"});};

  const handleSaveNote = async (note: NoteItem) => {
    const exists = notes.some((n) => n.id === note.id);
    const next = exists
      ? notes.map((n) => (n.id === note.id ? note : n))
      : [note, ...notes];
    setNotes(next);
    saveLocalNotes(next); await savePrivateNotes(next);
    setNoteModalState((prev) => ({ ...prev, open: false }));


  };

  const handleDeleteNote = async (id: string) => {
    const next = notes.filter((n) => n.id !== id);
    setNotes(next);
    saveLocalNotes(next); await savePrivateNotes(next);
    setNoteModalState((prev) => ({ ...prev, open: false }));

  };

  const handleSaveRecording = async (payload: {
    audioDataUrl: string;
    durationSec: number;
    title: string;
    text: string;
  }) => {
    const now = new Date().toISOString();
    const recNote: NoteItem = {
      id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      kind: 'recording',
      title: payload.title,
      text: payload.text,
      audioDataUrl: payload.audioDataUrl,
      audioDurationSec: payload.durationSec,
      location: recordingModalState.location,
      createdAt: now,
      updatedAt: now,
    };
    await handleSaveNote(recNote);
    setRecordingModalState((prev) => ({ ...prev, open: false }));
  };

  const handleAddBayan = async (payload: {
    title: string;
    text: string;
    sourceUrl: string;
    location: TextLocationRef;
  }) => {
    const now=new Date().toISOString();
    const item:BayanItem={...payload,id:crypto.randomUUID(),createdAt:now,updatedAt:now};
    const next=[item,...bayanItems];setBayanItems(next);saveLocalBayan(next);

  };

  const handleDeleteBayan=async(id:string)=>{const next=bayanItems.filter(b=>b.id!==id);setBayanItems(next);saveLocalBayan(next);};
  const refreshBayanPdfsList = async () => {
    const pdfsRes = await fetch('/api/bayan/pdfs');
    if (pdfsRes.ok) {
      const data = await pdfsRes.json();
      if (Array.isArray(data.pdfs)) {
        setBayanPdfs(data.pdfs);
      }
    }
  };

  const handleUploadPdf = async (
    file: File,
    customTitle?: string,
    isFixedBase = false
  ): Promise<BayanPdfSummary> => {
    throw new Error("رفع ملفات PDF وفهرستها يحتاج إلى خادم التطبيق، وهو غير متاح في المعاينة.");

  };

  const handleToggleFixedPdf = async (id: string, isFixedBase: boolean) => {
    if(isCorpusPdf(id)) return;
    const res = await bayanAdminFetch(`/api/bayan/pdfs/${id}/fixed`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isFixedBase }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'تعذّر تحديث حالة تثبيت الملف.');
    }
    await refreshBayanPdfsList();
  };

  const handleDeletePdf = async (id: string) => {
    if(isCorpusPdf(id)) return;
    const res = await bayanAdminFetch(`/api/bayan/pdfs/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'تعذّر حذف الملف.');
    }
    setBayanPdfs((prev) => prev.filter((p) => p.id !== id));
  };

  const handleSaveForumConfig = async (_config: BayanForumConfig) => {
    window.alert("مزامنة موسوعة البيان تحتاج إلى خادم التطبيق.");
  };

  const openPdfPageInBayan = (pdfId: string, pageNumber: number, match?:BayanScopeQuery) => {

    setFocusedPdfTarget({ pdfId, pageNumber, match });
    setBayanFocusLocation(null);
    setActiveSection('bayan');
  };

  const navigateToMushaf = (surah: number, ayah?: number | null) => {

    setCurrentSurah(surah);
    setFocusedAyah(ayah ?? 1);
    setActiveSection('quran');
  };

  const resumeReading=()=>{const pos=loadLocalJson("qk_position_v1",{surah:currentSurah,ayah:focusedAyah??1});setCurrentSurah(pos.surah);setFocusedAyah(pos.ayah);setActiveSection("quran");};
  useEffect(()=>{
    const target=new URLSearchParams(window.location.search).get('delegation');
    if(target==='verse'){setCurrentSurah(13);setFocusedAyah(28);setActiveSection('quran');}
    if(target){const url=new URL(window.location.href);url.searchParams.delete('delegation');window.history.replaceState(window.history.state,'',url);}
  },[]);
  useEffect(()=>{const handler=()=>openSettings("bayan");window.addEventListener('qk-bayan-reader-settings',handler);return()=>window.removeEventListener('qk-bayan-reader-settings',handler)},[]);
  const activeNavTitle =
    activeSection === 'quranTools' ? 'أدوات مساعدة' : activeSection === 'hifz' ? 'مركز الحفظ والتسميع' : activeSection === 'quran' ? 'القرآن الرقمي' : activeSection === 'mushaf' ? 'المصحف الكريم' : NAV_ITEMS.find((n) => n.id === activeSection)?.label ?? 'القرآن الكريم';

  const colorScope:SettingsScope=audioLibraryOpen?'audio':activeSection;
  const colors={...(colorScope==='forum'?FORUM_THEME:{}),...settings.themeColors,...(['quran','mushaf','hifz','audio','quranTools'].includes(colorScope)?settings.sectionColors?.quranHome:{}),...(colorScope==='home'?{}:settings.sectionColors?.[colorScope])};
  const palette={'--qk-ui-font':'"QK Arabic Numerals",'+fontName(uiTypography.family,'sindhi'),'--qk-ui-weight':uiTypography.weight??700,'--qk-ui-leading':uiTypography.lineHeight??1.5,'--qk-quran-font':fontName(quranTypography?.family,'amiri'),'--qk-quran-leading':quranTypography?.lineHeight??(activeSection==='mushaf'?1.63:1.9),'--qk-bayan-scale':settings.bayanFontSize/16,'--qk-bayan-leading':bayanTypography?.lineHeight??1.85,...(bayanTypography?.family&&bayanTypography.family!=='original'?{'--qk-bayan-override-font':fontName(bayanTypography.family,'noto')}:{}),...(uiTypography.color?{'--qk-ui-ink':uiTypography.color}:{}),...(colorScope==='bayan'&&settings.sectionColors?.bayan?.options?{'--bayan-custom-options':settings.sectionColors.bayan.options}:{}),'--qk-options':colors.options??(settings.darkMode?'#203c41':'#65bdf4'),'--qk-handle-size':Math.max(14,Math.min(30,settings.selectionHandleSize??20))+'px','--qk-default-bg':settings.darkMode?'#0d1a1c':'#f6efe0','--qk-default-text':settings.darkMode?'#f1eae0':'#1a292b',...(colors.text?{'--qk-text':colors.text,'--qk-quran':colors.quran??colors.text}:{}),...(colors.background?{'--qk-bg':colors.background}:{}),...(colors.surface?{'--qk-surface':colors.surface}:{}),...(colors.accent?{'--qk-accent':colors.accent}:{}),...(colors.border?{'--qk-border':colors.border}:{}),...(colors.quran?{'--qk-quran':colors.quran}:{}),...(colors.divine?{'--qk-divine':colors.divine}:{}),...(colors.written?{'--qk-written':colors.written+'80'}:{}),...(colors.voice?{'--qk-voice':colors.voice+'80'}:{}),...(colors.both?{'--qk-both':colors.both+'80'}:{}),...(colors.paper?{'--qk-paper':colors.paper}:{}),...(colors.ornament?{'--qk-ornament':colors.ornament}:{}),...(colors.ornamentDetail?{'--qk-ornament-detail':colors.ornamentDetail}:{}),...(colors.surahPanel?{'--qk-surah-panel':colors.surahPanel}:{}),...(colors.verseMarker?{'--qk-verse-marker':colors.verseMarker}:{}),...(colors.selectionHandle?{'--qk-selection-handle':colors.selectionHandle}:{}),...(colors.selectionHighlight?{'--qk-selection-highlight':colors.selectionHighlight}:{})} as React.CSSProperties;
  return (
    <div style={palette} className={'qk-app min-h-screen flex transition-colors '+(colorScope==='forum'?'qk-forum-section ':'')+(colorScope==='bayan'?'qk-bayan-section ':'')+(colors.text?'qk-custom-text ':'')+(colors.surface?'qk-custom-surface ':'')+(colors.accent?'qk-custom-accent ':'')+(colors.border?'qk-custom-border ':'')}>
      {/* Right-Side Sidebar (RTL) */}
      <Sidebar
        activeSection={activeSection}
        onSelectSection={(sec) => {
          if (sec !== 'bayan') setBayanFocusLocation(null);
          setActiveSection(sec);
        }}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main Content Area */}
      <div className="qk-main-shell flex-1 flex flex-col min-w-0">
        {/* Top Bar with Mobile Menu Button & Settings Gear OUTSIDE Sidebar */}
        {activeSection!=='quran'&&activeSection!=='mushaf'&&<header className="sticky top-0 z-30 h-16 px-4 sm:px-6 bg-[#FBF6E8]/90 dark:bg-[#102124]/90 backdrop-blur-md border-b border-[#C8A24E]/55 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="فتح القائمة"
              className="lg:hidden w-11 h-11 rounded-xl bg-[#EFE4CA] dark:bg-[#183034] border border-[#C8A24E]/70 flex items-center justify-center text-[#135D66] dark:text-[#68C7D2] cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-display-ar font-bold text-lg sm:text-xl text-[#132B2E] dark:text-[#F4EBD6] truncate">
              {activeNavTitle}
            </span>
          </div>

          {/* Settings Gear Outside Sidebar in Top Header */}
          <button
            type="button"
            onClick={() => openSettings(activeSection==='quranTools'?'quranHome':activeSection)}
            aria-label="الإعدادات"
            className="w-11 h-11 rounded-xl bg-[#EFE4CA] dark:bg-[#183034] border border-[#C8A24E]/75 hover:bg-[#E5D6B3] dark:hover:bg-[#204046] flex items-center justify-center text-[#135D66] dark:text-[#68C7D2] transition-colors cursor-pointer shrink-0"
          >
            <Settings className="w-5 h-5" />
          </button>
        </header>}
        {activeSection!=='quran'&&activeSection!=='mushaf'&&<div className="text-center text-xs px-2 py-1 bg-[#135D66]/10">Quran-nhm1 — نسخة التطوير الخاصة · خدمات الخادم والذكاء عبر الإنترنت غير مفعّلة</div>}

        {/* Due Reminder Alert Banner */}
        {activeReminderBanner && (
          <div
            role="alert"
            className="mx-4 sm:mx-6 mt-4 p-3.5 rounded-2xl bg-[#FFF7DF] dark:bg-[#2B2412] border-2 border-[#C8A24E] flex items-center justify-between gap-3 shadow-sm"
          >
            <div className="flex items-center gap-2.5 text-sm">
              <Bell className="w-5 h-5 text-[#A66A14] dark:text-[#E7BA62] shrink-0" />
              <div>
                <span className="font-bold">تذكير: </span>
                <span>{activeReminderBanner.title || activeReminderBanner.text}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  navigateToMushaf(
                    activeReminderBanner.location.surah,
                    activeReminderBanner.location.ayah
                  );
                  setActiveReminderBanner(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#135D66] text-white text-xs font-semibold cursor-pointer"
              >
                فتح الموضع
              </button>
              <button
                type="button"
                onClick={() => setActiveReminderBanner(null)}
                aria-label="إغلاق التنبيه"
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Active View */}
        <main className={"flex-1 max-w-6xl w-full mx-auto pb-28 "+(activeSection==="forum"?"forum-main":activeSection==="mushaf"||activeSection==="quran"?"px-1.5 py-1 sm:px-3":"p-3 sm:p-6 lg:p-8")}>
          {activeSection === 'home' && (
            <HomeView onNavigate={setActiveSection} onSettings={() => openSettings('home')} />
          )}
          {activeSection === 'quranHome' && (
            <QuranHomeView
              onNavigate={sec=>{if(sec==='hifz'){setHifzInitial(undefined);setHifzInitialTab('practice');}setActiveSection(sec);}}
              onResume={resumeReading}
              onAudio={()=>setAudioLibraryOpen(true)}
              onSettings={() => openSettings('quranHome')}
              currentSurah={currentSurah}
              markers={markers}
              onVerse={(surah, ayah) => { setCurrentSurah(surah); setFocusedAyah(ayah); setActiveSection('quran'); }}
            />
          )}

          {activeSection==='quranTools'&&<QuranToolsView
            settings={settings}
            ready={quranStatus==='valid'}
            onBack={()=>requestAppBack()}
            onReaderTool={tool=>{setReaderTool(tool);resumeReading();}}
            onResumeWord={()=>{const pos=loadLocalJson<{surah:number;ayah:number;wordIndex:number}|null>('qk_resume_word',null);if(pos&&verses.some(v=>v.surah===pos.surah&&v.ayah===pos.ayah))navigateToMushaf(pos.surah,pos.ayah);else resumeReading();}}
            onAudio={()=>{setAudioOnOpen(true);resumeReading();}}
            onNotes={()=>setActiveSection('notes')}
            onReview={()=>{setHifzInitial(undefined);setHifzInitialTab('review');setActiveSection('hifz');}}
            onProfiles={()=>openSettings('quranHome')}
            onApplyProfile={handleUpdateSettings}
          />}
          {activeSection==='hifz'&&<Suspense fallback={<p>جارٍ فتح مركز الحفظ…</p>}><HifzView verses={verses} settings={settings} reciters={reciters} initial={hifzInitial} initialTab={hifzInitialTab}
            onExit={()=>{requestAppBack();}}
            onSettings={()=>openSettings('hifz')}
            onRead={v=>{setHifzInitial(v.id);setCurrentSurah(v.surah);setFocusedAyah(v.ayah);setActiveSection('quran');}}
            onRecord={v=>setRecordingModalState({open:true,location:{scope:'ayah',surah:v.surah,ayah:v.ayah}})}
          /></Suspense>}
          {(activeSection === 'quran' || activeSection === 'mushaf') && (
            <QuranView
              pageMode={activeSection === "mushaf"}
              notes={notes}
              onExit={()=>{goBackSection();}}
              onEditNote={note=>setNoteModalState({open:true,editingNote:note,location:note.location})}
              initialTool={readerTool}
              onInitialToolOpened={()=>setReaderTool(undefined)}
              audioOnOpen={audioOnOpen}
              onAudioOpened={() => setAudioOnOpen(false)}
              quranStatus={quranStatus}
              verses={verses}
              copyrightNotice={copyrightNotice}
              validationSummary={validationSummary}
              importError={importError}
              onImportQuranFile={handleImportQuranFile}
              currentSurah={currentSurah}
              focusedAyah={focusedAyah}
              onChangePosition={(s, a) => {
                setCurrentSurah(s);
                setFocusedAyah(a ?? null);
              }}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onOpenReadingSettings={()=>openSettings(activeSection)}
              markers={markers}
              onToggleMarker={handleToggleMarker}
              bayanItems={bayanItems}
              bayanPdfCount={allBayanPdfs.length}
              reciters={reciters}
              onOpenNoteModal={(loc, verseText) =>
                setNoteModalState({
                  open: true,
                  editingNote: null,
                  location: loc,
                  verseText,
                })
              }
              onOpenRecordingModal={(loc) =>
                setRecordingModalState({
                  open: true,
                  location: loc,
                })
              }
              onOpenPdfPage={openPdfPageInBayan}
              onGoToBayanSection={() => setActiveSection('bayan')}
              onGoToHifz={v=>{setHifzInitial(v.id);setHifzInitialTab('practice');setActiveSection('hifz');}}
            />
          )}

          {activeSection === 'bayan' && (
            <><BayanView
              readingFontSize={settings.bayanFontSize}
              adminMode={bayanAdmin}
              onExitAdmin={()=>setBayanAdmin(false)}
              onSettings={()=>openSettings("bayan")}
              items={bayanItems}
              pdfs={allBayanPdfs}
              forumConfig={bayanForumConfig}
              focusedLocation={bayanFocusLocation}
              focusedPdfTarget={focusedPdfTarget}
              onClearFocus={() => {setBayanFocusLocation(null);setFocusedPdfTarget(null);}}
              onAddItem={handleAddBayan}
              onDeleteItem={handleDeleteBayan}
              onUploadPdf={handleUploadPdf}
              onToggleFixedPdf={handleToggleFixedPdf}
              onDeletePdf={handleDeletePdf}
              onSaveForumConfig={handleSaveForumConfig}
              onGoToMushaf={(s, a) => navigateToMushaf(s, a)}
            /></>
          )}

          {activeSection === 'forum' && <ForumView oldestFirst={settings.forumOldestFirst} onOfflineBayan={()=>setActiveSection("bayan")}/>}

          {activeSection === 'notes' && (
            <NotesView
              onOpenBayan={openPdfPageInBayan}
              defaultFilter={settings.notesDefaultFilter}
              notes={notes}
              onAddNote={() =>
                setNoteModalState({
                  open: true,
                  editingNote: null,
                  location: { scope: 'ayah', surah: currentSurah, ayah: focusedAyah ?? 1 },
                })
              }
              onAddRecording={() =>
                setRecordingModalState({
                  open: true,
                  location: { scope: 'ayah', surah: currentSurah, ayah: focusedAyah ?? 1 },
                })
              }
              onEditNote={(note) => {
                const verseText = note.location.ayah
                  ? verses.find((v) => v.id === `${note.location.surah}:${note.location.ayah}`)?.text
                  : undefined;
                setNoteModalState({
                  open: true,
                  editingNote: note,
                  location: note.location,
                  verseText,
                });
              }}
              onDeleteNote={handleDeleteNote}
              onGoToLocation={(loc) => navigateToMushaf(loc.surah, loc.ayah)}
            />
          )}

          {activeSection === 'ai' && (
            <AiAssistantView
              verses={verses}
              showSuggestions={settings.aiShowSuggestions}
              connectedEnabled={!!settings.aiUseConnected}
              quranLoaded={quranStatus === 'valid'}
              fixedPdfCount={allBayanPdfs.filter((p) => p.isFixedBase).length}
              addedPdfCount={allBayanPdfs.filter((p) => !p.isFixedBase).length}
              totalIndexedPages={allBayanPdfs.reduce((sum, p) => sum + p.totalPages, 0)}
              notes={notes}
              onGoToVerse={(s, a) => navigateToMushaf(s, a)}
              onOpenPdfPage={openPdfPageInBayan}
            />
          )}

          {activeSection === 'search' && (
            <SmartSearchView
              scope={searchScope}
              semanticEnabled={settings.searchSemantic}
              onOpenPdfPage={openPdfPageInBayan}
              quranLoaded={quranStatus === 'valid'}
              verses={verses}
              onGoToVerse={(s, a) => navigateToMushaf(s, a)}
            />
          )}
          {activeSection !== 'quran' && activeSection !== 'mushaf' && <DelegationSignature />}
        </main>
      </div>

      <nav aria-label="التنقل السريع" className="noon-bottom">
        {activeSection==="bayan"?([{label:"الرئيسية",icon:LibraryBig,cmd:"home"},{label:"متابعة القراءة",icon:BookMarked,cmd:"resume"},{label:"البحث",icon:Search,cmd:"search"},{label:"البيانات بصوتي",icon:Mic,cmd:"audio"},{label:"الإعدادات",icon:Settings,cmd:"settings"}] as const).map(({label,icon:Icon,cmd})=><button key={cmd} onClick={()=>cmd==="settings"?openSettings("bayan"):window.dispatchEvent(new CustomEvent("qk-bayan-nav",{detail:cmd}))}><Icon size={20}/><span>{label}</span></button>):([{label:"القرآن العظيم",icon:BookOpen,section:"quranHome"},{label:"متابعة القراءة",icon:BookMarked,section:"resume"},{label:"البحث",icon:Search,section:"search"},{label:"الملاحظات",icon:NotebookPen,section:"notes"},{label:"الإعدادات",icon:Settings,section:"settings"}] as const).map(({label,icon:Icon,section})=><button key={section} aria-current={(section===activeSection||section==="quranHome"&&(activeSection==="quran"||activeSection==="mushaf"||activeSection==="quranTools"))?"page":undefined} onClick={()=>section==="settings"?openSettings("home"):section==="resume"?resumeReading():setActiveSection(section)}><Icon size={20}/><span>{label}</span></button>)}
      </nav>

      <AudioLibrary open={audioLibraryOpen} onOpen={()=>setAudioLibraryOpen(true)} onRead={(surah)=>{setCurrentSurah(surah);setFocusedAyah(1);setActiveSection("quran");}} onClose={()=>setAudioLibraryOpen(false)} reciters={reciters} reciterId={settings.selectedReciterId} onReciter={selectedReciterId=>handleUpdateSettings({selectedReciterId})} onSettings={()=>{openSettings("audio");}}/>
      <DelegationWelcome settings={settings} onUpdate={handleUpdateSettings} section={activeSection} blocked={settingsOpen||noteModalState.open||recordingModalState.open} onVerse={()=>navigateToMushaf(13,28)}/>
      {/* Global Settings Modal */}
      <SettingsModal
        verses={verses}
        approvedVerses={canonicalVerses} editions={editions} editionId={editionId} onSelectEdition={selectEdition} onAddEdition={addEdition}
        open={settingsOpen}
        scope={settingsScope}
        getPersonalBackup={getPersonalBackup}
        onRestorePersonalBackup={restorePersonalBackup}
        onManageBayan={()=>{setBayanAdmin(true);setActiveSection("bayan");setSettingsOpen(false);}}
        onScope={changeSettingsScope}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        quranLoaded={quranStatus === 'valid'}
        offlineDownloadedAt={settings.offlineDownloadedAt}
        downloadingOffline={downloadingOffline}
        onDownloadOfflineContent={handleDownloadOfflineContent}
        reciters={reciters}
        onAddReciter={handleAddReciter}
        onRemoveReciter={handleRemoveReciter}
      />

      {/* Note & Reminder Editor Modal */}
      <NoteEditorModal
        open={noteModalState.open}
        initialNote={noteModalState.editingNote}
        initialLocation={noteModalState.location}
        verseText={noteModalState.verseText}
        onSave={handleSaveNote}
        onDelete={handleDeleteNote}
        onCancel={() => setNoteModalState((prev) => ({ ...prev, open: false }))}
      />

      {/* Audio Recorder Modal */}
      <AudioRecorderModal
        open={recordingModalState.open}
        location={recordingModalState.location}
        onSave={handleSaveRecording}
        onCancel={() => setRecordingModalState((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}
