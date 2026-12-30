import type { QuranVerse } from './quranParser';
import type { AppSettings, BayanItem, NoteItem, ReciterConfig, VerseMarkers } from '../types';

const DB_NAME = 'quran_kareem_offline_v1';
const STORE_NAME = 'datasets';

export interface OfflineQuranPayload {
  verses: QuranVerse[];
  copyrightNotice: string[];
  tanzilUrl: string;
  downloadedAt: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveOfflineQuran(payload: OfflineQuranPayload): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(payload, 'quran');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadOfflineQuran(): Promise<OfflineQuranPayload | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get('quran');
      req.onsuccess = () => resolve((req.result as OfflineQuranPayload) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function clearOfflineQuran(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete('quran');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

const KEYS = {
  SETTINGS: 'qk_settings_v1',
  MARKERS: 'qk_markers_v1',
  NOTES: 'qk_notes_v1',
  BAYAN: 'qk_bayan_v1',
  RECITERS: 'qk_reciters_v1',
};

export const DEFAULT_RECITERS: ReciterConfig[] = [
  {
    id: 'islam_sobhi',
    name: 'إسلام صبحي',
    isDefault: true,
    surahAudioUrlTemplate: 'https://cdn.mp3quran.net/audio/islam-sobhi/r1/{surah3}.mp3',
  },
];

export const DEFAULT_SETTINGS: AppSettings = {
  autoFit:true,pageTurnAnimation:true,quranWeight:0,
  hifzDailyVerses:10, hifzDailyMinutes:15, hifzFontSize:23, hifzHideText:true, hifzRepeats:1,
  digitalTwoPages:false,
  mushafTwoPages:true,
  digitalSpreadSize:16,
  mushafSpreadSize:10,
  themeColors:{},
  sectionColors:{},

  delegationWelcome: true,
  delegationTips: true,
  delegationNotifications: false,
  uiFontSize: 16,
  typography:{},
  bayanFontSize: 16,
  notesDefaultFilter: 'all',
  forumOldestFirst: false,
  searchSemantic: true,
  aiShowSuggestions: true,
  aiUseConnected: false,
  fontSize: 16,
  mushafFontSize: 16,
  paperStyle: "classic",
  divineColor: "#9b3242",
  fontColor: '#1A292B',
  darkMode: false,
  offlineEnabled: false,
  highlightWaqf: true,
  showTajweed: true,
  selectionHandleSize: 20,
  selectedReciterId: 'islam_sobhi',
};

export const DEFAULT_MARKERS: VerseMarkers = {
  memorized: [],
  review: [],
  favorite: [],
};

export function loadLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveLocalJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function loadSettings(): AppSettings {
  const settings={ ...DEFAULT_SETTINGS, ...loadLocalJson<Partial<AppSettings>>(KEYS.SETTINGS, {}) };
  if(!loadLocalJson('qk_size_16_10_migration',false)){settings.fontSize=16;settings.mushafFontSize=16;settings.digitalSpreadSize=16;settings.mushafSpreadSize=10;saveLocalJson(KEYS.SETTINGS,settings);saveLocalJson('qk_size_16_10_migration',true);}
  // Migrate the previous default once, retaining other user-selected repeat counts.
  if(!loadLocalJson('qk_hifz_repeat_one_migration',false)){if(settings.hifzRepeats===3)settings.hifzRepeats=1;saveLocalJson(KEYS.SETTINGS,settings);saveLocalJson('qk_hifz_repeat_one_migration',true);}
  return settings;
}

export function saveSettings(settings: AppSettings): void {
  saveLocalJson(KEYS.SETTINGS, settings);
}

export function loadMarkers(): VerseMarkers {
  return { ...DEFAULT_MARKERS, ...loadLocalJson<Partial<VerseMarkers>>(KEYS.MARKERS, {}) };
}

export function saveMarkers(markers: VerseMarkers): void {
  saveLocalJson(KEYS.MARKERS, markers);
}

export function loadLocalNotes(): NoteItem[] {
  return loadLocalJson<NoteItem[]>(KEYS.NOTES, []);
}

export function saveLocalNotes(notes: NoteItem[]): void {
  saveLocalJson(KEYS.NOTES, notes);
}

export function loadLocalBayan(): BayanItem[] {
  return loadLocalJson<BayanItem[]>(KEYS.BAYAN, []);
}

export function saveLocalBayan(items: BayanItem[]): void {
  saveLocalJson(KEYS.BAYAN, items);
}

export function loadReciters(): ReciterConfig[] {
  const stored = loadLocalJson<ReciterConfig[]>(KEYS.RECITERS, []);
  if (!stored || stored.length === 0) return DEFAULT_RECITERS;
  const hasIslamSobhi = stored.some((r) => r.id === 'islam_sobhi');
  return hasIslamSobhi ? stored : [...DEFAULT_RECITERS, ...stored];
}

export function saveReciters(reciters: ReciterConfig[]): void {
  saveLocalJson(KEYS.RECITERS, reciters);
}

export async function saveLocalAudio(reciterId:string,surah:number,blob:Blob):Promise<void>{
 const db=await openDb(); return new Promise((resolve,reject)=>{const tx=db.transaction(STORE_NAME,'readwrite');tx.objectStore(STORE_NAME).put(blob,`audio:${reciterId}:${surah}`);tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};});
}
export async function loadLocalAudio(reciterId:string,surah:number):Promise<Blob|null>{
 try{const db=await openDb();return await new Promise((resolve,reject)=>{const req=db.transaction(STORE_NAME,'readonly').objectStore(STORE_NAME).get(`audio:${reciterId}:${surah}`);req.onsuccess=()=>{db.close();resolve(req.result instanceof Blob?req.result:null);};req.onerror=()=>{db.close();reject(req.error);};});}catch{return null;}
}

export async function savePrivateNotes(notes:NoteItem[]):Promise<void>{
 const db=await openDb(); return new Promise((resolve,reject)=>{const tx=db.transaction(STORE_NAME,'readwrite');tx.objectStore(STORE_NAME).put(notes,"private-notes");tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};});
}
export async function loadPrivateNotes():Promise<NoteItem[]|null>{
 try{const db=await openDb();return await new Promise((resolve,reject)=>{const req=db.transaction(STORE_NAME,'readonly').objectStore(STORE_NAME).get("private-notes");req.onsuccess=()=>{db.close();resolve(Array.isArray(req.result)?req.result:null);};req.onerror=()=>{db.close();reject(req.error);};});}catch{return null;}
}

export async function listLocalAudioSurahs(reciterId:string):Promise<number[]>{
 const db=await openDb();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE_NAME,'readonly');const request=tx.objectStore(STORE_NAME).getAllKeys();request.onsuccess=()=>{db.close();const prefix='audio:'+reciterId+':';resolve(request.result.filter(k=>typeof k==='string'&&k.startsWith(prefix)).map(k=>Number(String(k).slice(prefix.length))).filter(n=>Number.isInteger(n)&&n>=1&&n<=114));};request.onerror=()=>{db.close();reject(request.error);};});
}
export async function deleteLocalAudio(reciterId:string,surah:number):Promise<void>{
 const db=await openDb();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE_NAME,'readwrite');tx.objectStore(STORE_NAME).delete('audio:'+reciterId+':'+surah);tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};});
}

// Annotations are separate from the approved Quran dataset, never written to it.
export async function loadTajweedAnnotations():Promise<import('./tajweedDisplay').TajweedDataset>{
 try{const db=await openDb();return await new Promise((resolve,reject)=>{const req=db.transaction(STORE_NAME,'readonly').objectStore(STORE_NAME).get('tajweed-annotations-v1');req.onsuccess=()=>{db.close();resolve(req.result??{});};req.onerror=()=>{db.close();reject(req.error);};});}catch{return {};}
}
export async function saveTajweedAnnotations(data:import('./tajweedDisplay').TajweedDataset):Promise<void>{
 const db=await openDb();return await new Promise((resolve,reject)=>{const tx=db.transaction(STORE_NAME,'readwrite');tx.objectStore(STORE_NAME).put(data,'tajweed-annotations-v1');tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};});
}

export async function loadQuranEditions():Promise<import('./quranEditions').QuranEdition[]>{
 try{const db=await openDb();return await new Promise((resolve,reject)=>{const tx=db.transaction(STORE_NAME,'readonly');const req=tx.objectStore(STORE_NAME).get('quran_editions_v1');req.onsuccess=()=>resolve(req.result??[]);req.onerror=()=>reject(req.error);tx.oncomplete=()=>db.close();});}catch{return [];}
}
export async function saveQuranEditions(editions:import('./quranEditions').QuranEdition[]):Promise<void>{
 const db=await openDb();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE_NAME,'readwrite');tx.objectStore(STORE_NAME).put(editions,'quran_editions_v1');tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)};tx.onabort=()=>{db.close();reject(tx.error)};});
}
