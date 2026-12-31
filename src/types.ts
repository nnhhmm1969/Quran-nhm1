export type SectionId = 'home' | 'quranHome' | 'quranTools' | 'quran' | 'mushaf' | 'bayan' | 'forum' | 'notes' | 'ai' | 'search' | 'hifz';

export type SettingsScope = SectionId | 'audio';

export type SelectionScope = 'letter' | 'word' | 'ayah' | 'surah' | 'juz';

export interface TextLocationRef {
  scope: SelectionScope;
  surah: number;
  ayah?: number;
  juz?: number;
  wordIndex?: number;
  wordText?: string;
  letterIndex?: number;
  letterText?: string;
  excerpt?: string;
  range?: {text:string;endSurah:number;endAyah:number;endWordIndex:number};
}

export interface BayanItem {
  id: string;
  title: string;
  text: string;
  sourceUrl: string;
  location: TextLocationRef;
  createdAt: string;
  updatedAt: string;
}

export interface NoteItem {
  id: string;
  kind: 'note' | 'recording' | 'reminder';
  title?: string;
  topics?: string[];
  linkedVerses?: string[];
  text: string;
  audioDataUrl?: string;
  audioDurationSec?: number;
  reminderAt?: string; // ISO string for datetime-local
  notifyBrowser?: boolean;
  notifySound?: boolean;
  reminderFired?: boolean;
  location: TextLocationRef;
  createdAt: string;
  updatedAt: string;
}

export interface VerseMarkers {
  memorized: string[]; // "surah:ayah"
  review: string[];    // "surah:ayah"
  favorite: string[];  // "surah:ayah"
}

export interface ReciterConfig {
  id: string;
  name: string;
  isDefault?: boolean;
  // Optional ayah-level URL template using {surah3} and {ayah3}, e.g. https://everyayah.com/data/.../{surah3}{ayah3}.mp3
  audioUrlTemplate?: string;
  surahAudioUrlTemplate?: string;
}

export type ThemeColors = { text?:string; background?:string; surface?:string; options?:string; accent?:string; border?:string; quran?:string; divine?:string; written?:string; voice?:string; both?:string; paper?:string; ornament?:string; ornamentDetail?:string; surahPanel?:string; verseMarker?:string; selectionHandle?:string; selectionHighlight?:string };
export type FontScope="home"|"quran"|"mushaf"|"bayan"|"forum"|"notes";
export type FontChoice="sindhi"|"messiri"|"system"|"amiri"|"noto"|"original";
export interface FontPreferences {family?:FontChoice; size?:number; weight?:number; lineHeight?:number; color?:string}
export interface AppSettings {
  typography?:Partial<Record<FontScope,FontPreferences>>;
  hifzDailyVerses: number;
  hifzDailyMinutes: number;
  hifzFontSize: number;
  hifzHideText: boolean;
  hifzRepeats: number;
  digitalTwoPages: boolean;
  mushafTwoPages: boolean;
  digitalSpreadSize: number;
  mushafSpreadSize: number;
  themeColors: ThemeColors;
  sectionColors: Partial<Record<SettingsScope, ThemeColors>>;

  delegationWelcome: boolean;
  delegationTips: boolean;
  delegationNotifications: boolean;
  uiFontSize: number;
  bayanFontSize: number;
  notesDefaultFilter: 'all' | 'note' | 'recording' | 'reminder';
  forumOldestFirst: boolean;
  searchSemantic: boolean;
  aiShowSuggestions: boolean;
  aiUseConnected?: boolean;
  autoFit?: boolean;
  pageTurnAnimation?: boolean;
  quranWeight?: number;
  fontSize: number;
  mushafFontSize: number;
  paperStyle: string;
  divineColor: string;
  fontColor: string;
  darkMode: boolean;
  offlineEnabled: boolean;
  offlineDownloadedAt?: string;
  highlightWaqf: boolean;
  showTajweed?: boolean;
  selectionHandleSize: number;
  selectedReciterId: string;
}

export interface PdfPageRecord {
  pageNumber: number;
  text: string;
  normalizedText: string;
}

export interface BayanPdfSummary {
  id: string;
  title: string;
  fileName: string;
  totalPages: number;
  uploadedAt: string;
  isFixedBase?: boolean;
  year?: number;
  statementCount?: number;
}

export interface BayanPdfDocument extends BayanPdfSummary {
  pages: PdfPageRecord[];
}

export interface MatchedBayanQuote {
  id: string;
  rank: number;
  sourceType: 'pdf' | 'manual' | 'forum';
  pdfId?: string;
  threadId?: string;
  title: string;
  pageNumber?: number;
  quoteText: string;
  snippet: string;
  relevanceScore: number;
  sourceUrl?: string;
}

export interface ForumBayanPost {
  threadId: string;
  title: string;
  url: string;
  text: string;
  normalizedText: string;
  fetchedAt: string;
}

export interface BayanForumConfig {
  forumUrl: string;
  forumTitle: string;
  forumEnabled: boolean;
  lastSyncedAt?: string;
  cachedPostCount?: number;
}

export interface PdfCitationRef {
  matchText?:string;
  sourceUrl?: string;
  statementId?: string;
  date?: string;
  titleIsThread?: boolean;
  dateIsPublication?: boolean;
  pdfId: string;
  title: string;
  pageNumber: number;
  excerpt: string;
}

export interface ForumCitationRef {
  threadId: string;
  title: string;
  url: string;
  excerpt: string;
}
