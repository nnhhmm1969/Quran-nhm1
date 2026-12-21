import {QuranFoundationSettings} from './QuranFoundationSettings';
import {InstallOfflinePanel} from './InstallOfflinePanel';
import { ThemeSettings } from './ThemeSettings';
import { DelegationSettings } from './DelegationWelcome';
import { ReadingSizeControl } from './ReadingSizeControl';
import {downloadCorpus} from '../utils/bayanCorpus';
import { saveLocalAudio } from '../utils/offlineStore';
import { SURAH_METADATA } from '../data/mushafMetadata';
import { useState } from 'react';
import {
  Settings,
  X,
  Sun,
  Moon,
  Download,
  WifiOff,
  CheckCircle2,
  Plus,
  UserCheck,
  Palette,
} from 'lucide-react';
import type { AppSettings, ReciterConfig, SectionId } from '../types';
import { ColorPickerModal } from './ColorPickerModal';
import { toArabicDigits } from '../utils/arabicText';

interface SettingsModalProps {
  open: boolean;
  onManageBayan:()=>void;
  scope: SectionId;
  onScope: (scope: SectionId) => void;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  quranLoaded: boolean;
  offlineDownloadedAt?: string;
  downloadingOffline: boolean;
  onDownloadOfflineContent: () => Promise<void>;
  reciters: ReciterConfig[];
  onRemoveReciter: (id:string)=>void;
  onAddReciter: (reciter: Omit<ReciterConfig, 'id'>) => void;
}

export function SettingsModal({
  open,onManageBayan,
  scope, onScope,
  onClose,
  settings,
  onUpdateSettings,
  quranLoaded,
  offlineDownloadedAt,
  downloadingOffline,
  onDownloadOfflineContent,
  reciters,
  onAddReciter, onRemoveReciter,
}: SettingsModalProps) {
  const [localSurah,setLocalSurah]=useState(1);
  const [audioStatus,setAudioStatus]=useState("");
  const [bayanDownloading,setBayanDownloading]=useState(false);
  const [bayanStatus,setBayanStatus]=useState("");
  async function saveBayan(pdf:boolean){setBayanDownloading(true);try{await downloadCorpus(pdf,(n,t)=>setBayanStatus(n+" / "+t));setBayanStatus("تم الحفظ للاستخدام دون إنترنت.");}catch(e){setBayanStatus(e instanceof Error?e.message:"تعذر التنزيل");}finally{setBayanDownloading(false);}}
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const [showAddReciter, setShowAddReciter] = useState(false);
  const [newReciterName, setNewReciterName] = useState('');
  const [newReciterTemplate, setNewReciterTemplate] = useState('');

  if (!open) return null;
  const general=scope==='home';
  const reading=['quranHome','quran','mushaf'].includes(scope);
  const labels:Record<SectionId,string>={home:'الإعدادات العامة',quranHome:'إعدادات القرآن العظيم',quran:'إعدادات القرآن',mushaf:'إعدادات المصحف الكريم',bayan:'إعدادات البيان',forum:'إعدادات المنتدى',notes:'إعدادات الملاحظات',ai:'إعدادات الذكاء الاصطناعي',search:'إعدادات البحث',hifz:'إعدادات الحفظ والتسميع'};


  const handleCreateReciter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReciterName.trim()) return;
    onAddReciter({
      name: newReciterName.trim(),
      audioUrlTemplate: newReciterTemplate.trim() || undefined,
    });
    setNewReciterName('');
    setNewReciterTemplate('');
    setShowAddReciter(false);
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
        role="dialog"
        aria-modal="true"
        aria-label="الإعدادات"
      >
        <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-[#F7F1E2] dark:bg-[#132427] border-2 border-[#C8A24E] shadow-2xl p-5 text-[#1A292B] dark:text-[#F1EAE0]">
          {/* Header */}
          <div className="flex items-center justify-between pb-3 mb-5 border-b border-[#C8A24E]/40">
            <div className="flex items-center gap-2.5">
              <Settings className="w-5 h-5 text-[#135D66] dark:text-[#57B8C4]" />
              <h2 className="text-xl font-bold font-display-ar">{labels[scope]}</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق الإعدادات"
              className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-5">
            <ThemeSettings scope={scope} settings={settings} onUpdate={onUpdateSettings}/>
            {general ? <>
              <InstallOfflinePanel downloadQuran={onDownloadOfflineContent} quranLoaded={quranLoaded}/>
              <DelegationSettings settings={settings} onUpdate={onUpdateSettings}/>
              <div className="p-4 rounded-xl border border-[#C8A24E]/40 space-y-2"><label className="block font-semibold">حجم خط واجهة التطبيق: {toArabicDigits(settings.uiFontSize)}</label><input type="range" min={14} max={20} value={settings.uiFontSize} onChange={e=>onUpdateSettings({uiFontSize:+e.target.value})} className="w-full accent-[#135D66]"/></div>
            </> : <div className="flex items-center justify-between gap-2 text-sm"><span>الوضع الليلي وحجم الواجهة والتنزيل تتبع الإعدادات العامة.</span><button onClick={()=>onScope('home')} className="noon-action shrink-0">العامة</button></div>}
            {scope==='quranHome'&&<QuranFoundationSettings/>}
            {reading && <>
            {scope!=='mushaf'&&<div className="p-4 border rounded-xl"><label className="flex justify-between">عرض القرآن الرقمي صفحتين<input type="checkbox" checked={settings.digitalTwoPages} onChange={e=>onUpdateSettings({digitalTwoPages:e.target.checked})}/></label><ReadingSizeControl size={settings.digitalSpreadSize} onChange={digitalSpreadSize=>onUpdateSettings({digitalSpreadSize})} label="حجم خط الصفحتين في القرآن الرقمي"/></div>}
            {scope!=='quran'&&<div className="p-4 border rounded-xl"><label className="flex justify-between">عرض المصحف صفحتين<input type="checkbox" checked={settings.mushafTwoPages} onChange={e=>onUpdateSettings({mushafTwoPages:e.target.checked})}/></label><ReadingSizeControl size={settings.mushafSpreadSize} onChange={mushafSpreadSize=>onUpdateSettings({mushafSpreadSize})} label="تكبير المصحف (صفحتان؛ 10 = 100٪)"/></div>}
            {scope!=='mushaf'&&<div className="p-4 rounded-xl border border-[#C8A24E]/40"><ReadingSizeControl size={settings.fontSize} onChange={fontSize=>onUpdateSettings({fontSize})} label="حجم خط القرآن الرقمي (بكسل)"/></div>}
            {scope!=='quran'&&<div className="p-4 rounded-xl border border-[#C8A24E]/40 space-y-3"><ReadingSizeControl size={settings.mushafFontSize} onChange={mushafFontSize=>onUpdateSettings({mushafFontSize})} label="تكبير المصحف (صفحة؛ 16 = 100٪)"/>
              <label className="flex justify-between">نقش إطار المصحف <select value={settings.paperStyle} onChange={e=>onUpdateSettings({paperStyle:e.target.value})}><option value="classic">فيروزي وذهبي</option><option value="floral">أزرق وزهري</option><option value="royal">أزرق ملكي</option><option value="plain">بلا نقش</option></select></label>
            </div>}
            <div className="p-4 rounded-xl border border-[#C8A24E]/40"><label className="flex justify-between">لون أسماء الله <input type="color" value={settings.divineColor} onChange={e=>onUpdateSettings({divineColor:e.target.value})}/></label>
            </div>
            </>}
            {scope==='hifz' && <div className="p-4 rounded-xl border border-[#C8A24E]/40 space-y-4">
              <label className="flex justify-between gap-2">هدف الآيات يوميًا <input type="number" min={1} max={100} value={settings.hifzDailyVerses} onChange={e=>onUpdateSettings({hifzDailyVerses:Math.max(1,Math.min(100,+e.target.value||1))})} className="w-20 border rounded p-1"/></label>
              <label className="flex justify-between gap-2">هدف الدقائق يوميًا <input type="number" min={1} max={180} value={settings.hifzDailyMinutes} onChange={e=>onUpdateSettings({hifzDailyMinutes:Math.max(1,Math.min(180,+e.target.value||1))})} className="w-20 border rounded p-1"/></label>
              <label className="flex justify-between gap-2">إخفاء النص عند بداية التسميع <input type="checkbox" checked={settings.hifzHideText} onChange={e=>onUpdateSettings({hifzHideText:e.target.checked})}/></label>
              <label className="flex justify-between gap-2">عدد مرات تكرار التلاوة <select value={settings.hifzRepeats} onChange={e=>onUpdateSettings({hifzRepeats:+e.target.value})}>{[1,2,3,5,7,10].map(n=><option key={n} value={n}>{toArabicDigits(n)}</option>)}</select></label>
              <ReadingSizeControl size={settings.hifzFontSize} onChange={hifzFontSize=>onUpdateSettings({hifzFontSize})} label="حجم خط التسميع (بكسل)"/>
            </div>}
            {scope==='bayan' && <div className="p-4 rounded-xl border border-[#C8A24E]/40 space-y-2"><label className="block font-semibold">حجم خط قراءة البيان: {toArabicDigits(settings.bayanFontSize)}</label><input aria-label="حجم خط البيان" type="range" min={14} max={32} value={settings.bayanFontSize} onChange={e=>onUpdateSettings({bayanFontSize:+e.target.value})} className="w-full accent-[#135D66]"/></div>}
            {scope==='bayan'&&<div className="p-4 border rounded-xl space-y-2"><strong>البيان دون إنترنت</strong><button className="noon-action w-full" disabled={bayanDownloading} onClick={()=>void saveBayan(false)}>تنزيل النصوص والفهارس</button><button className="noon-action w-full" disabled={bayanDownloading} onClick={()=>void saveBayan(true)}>تنزيل مع ملفات PDF الأصلية</button>{bayanStatus&&<p role="status">{bayanStatus}</p>}</div>}
            {scope==='bayan' && <div className="p-4 rounded-xl border border-[#C8A24E]/40 space-y-2">
              <label className="font-semibold" htmlFor="bayan-owner-key">مفتاح إدارة البيان (للمالك فقط)</label>
              <input id="bayan-owner-key" type="password" autoComplete="off" className="w-full border rounded p-2" defaultValue={sessionStorage.getItem("qk_bayan_admin_session")??""} onChange={e=>sessionStorage.setItem("qk_bayan_admin_session",e.target.value)} placeholder="مفتاح الإدارة الذي ضبطته على الخادم"/>
              <button className="noon-action w-full" onClick={()=>{if(sessionStorage.getItem("qk_bayan_admin_session"))onManageBayan();else setAudioStatus("أدخل مفتاح الإدارة أولًا.");}}>إدارة مصادر البيان والقاعدة الثابتة</button>{audioStatus&&<p role="status">{audioStatus}</p>}<p className="text-xs">يبقى المفتاح في جلسة المتصفح الحالية، ولا يحفظ في المستودع.</p>
            </div>}
            {reading && <>
            {/* 2. Font Color */}
            <div className="p-4 rounded-xl bg-white/55 dark:bg-[#0D1A1C]/70 border border-[#C8A24E]/40 flex items-center justify-between gap-3">
              <div>
                <div className="font-semibold">لون خط القرآن</div>
                <div className="text-xs text-[#5A6B6D] dark:text-[#A3B8BA] mt-0.5 font-mono" dir="ltr">
                  {settings.fontColor}
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <span
                  className="w-9 h-9 rounded-xl border border-[#C8A24E]"
                  style={{ backgroundColor: settings.fontColor }}
                  aria-hidden="true"
                />
                <button
                  type="button"
                  onClick={() => setColorPickerOpen(true)}
                  className="px-4 h-10 rounded-xl bg-[#EBE1CA] dark:bg-[#1C3236] border border-[#C8A24E]/70 text-sm font-medium flex items-center gap-2 hover:bg-[#DFD2B4] dark:hover:bg-[#254045] transition-colors cursor-pointer"
                >
                  <Palette className="w-4 h-4 text-[#135D66] dark:text-[#57B8C4]" />
                  <span>اختيار لون</span>
                </button>
              </div>
            </div>

            </>}
            {general && <>
            {/* 3. Night Mode */}
            <div className="p-4 rounded-xl bg-white/55 dark:bg-[#0D1A1C]/70 border border-[#C8A24E]/40 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                {settings.darkMode ? (
                  <Moon className="w-5 h-5 text-[#57B8C4]" />
                ) : (
                  <Sun className="w-5 h-5 text-[#B5892E]" />
                )}
                <span className="font-semibold">الوضع الليلي</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.darkMode}
                aria-label="تبديل الوضع الليلي"
                onClick={() => onUpdateSettings({ darkMode: !settings.darkMode })}
                className={`relative w-14 h-8 rounded-full transition-colors cursor-pointer ${
                  settings.darkMode ? 'bg-[#135D66]' : 'bg-[#D6CCB4]'
                }`}
              >
                <span
                  className={`absolute top-1 w-6 h-6 rounded-full bg-white shadow-sm transition-transform ${
                    settings.darkMode ? 'left-1' : 'right-1'
                  }`}
                />
              </button>
            </div>

            </>}
            {reading && <>
            {/* 4. Highlight Waqf Marks */}
            <div className="p-4 rounded-xl bg-white/55 dark:bg-[#0D1A1C]/70 border border-[#C8A24E]/40 flex items-center justify-between">
              <div>
                <div className="font-semibold">إبراز علامات الوقف</div>
                <div className="text-xs text-[#5A6B6D] dark:text-[#A3B8BA]">
                  تمييز علامات الوقف في النص العثماني بلون واضح
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.highlightWaqf}
                aria-label="إبراز علامات الوقف"
                onClick={() => onUpdateSettings({ highlightWaqf: !settings.highlightWaqf })}
                className={`relative w-14 h-8 rounded-full transition-colors cursor-pointer shrink-0 ${
                  settings.highlightWaqf ? 'bg-[#135D66]' : 'bg-[#D6CCB4]'
                }`}
              >
                <span
                  className={`absolute top-1 w-6 h-6 rounded-full bg-white shadow-sm transition-transform ${
                    settings.highlightWaqf ? 'left-1' : 'right-1'
                  }`}
                />
              </button>
            </div>

            </>}
            {general && <>
            {/* 5. Offline Reading after Downloading Content */}
            <div className="p-4 rounded-xl bg-white/55 dark:bg-[#0D1A1C]/70 border border-[#C8A24E]/40 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <WifiOff className="w-5 h-5 text-[#135D66] dark:text-[#57B8C4]" />
                  <span className="font-semibold">القراءة دون إنترنت</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.offlineEnabled}
                  disabled={!offlineDownloadedAt}
                  aria-label="تفعيل القراءة دون إنترنت"
                  onClick={() => onUpdateSettings({ offlineEnabled: !settings.offlineEnabled })}
                  className={`relative w-14 h-8 rounded-full transition-colors cursor-pointer disabled:opacity-45 ${
                    settings.offlineEnabled ? 'bg-[#135D66]' : 'bg-[#D6CCB4]'
                  }`}
                >
                  <span
                    className={`absolute top-1 w-6 h-6 rounded-full bg-white shadow-sm transition-transform ${
                      settings.offlineEnabled ? 'left-1' : 'right-1'
                    }`}
                  />
                </button>
              </div>

              <p className="text-xs text-[#5A6B6D] dark:text-[#A3B8BA] leading-relaxed">
                {offlineDownloadedAt
                  ? 'تم حفظ نص المصحف العثماني والفهرس محليًا للقراءة دون اتصال.'
                  : 'نزّل المحتوى أولًا لحفظ المصحف كاملًا في المتصفح وتفعيل القراءة دون إنترنت.'}
              </p>

              <button
                type="button"
                disabled={!quranLoaded || downloadingOffline}
                onClick={onDownloadOfflineContent}
                className="w-full h-11 rounded-xl bg-[#135D66] hover:bg-[#0F4C54] disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {offlineDownloadedAt ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>
                  {downloadingOffline
                    ? 'جاري تنزيل المحتوى...'
                    : offlineDownloadedAt
                    ? 'تحديث المحتوى المحفوظ دون إنترنت'
                    : 'تنزيل المحتوى للقراءة دون إنترنت'}
                </span>
              </button>
            </div>

            </>}
            {reading && <>
            {/* 6. Default Reciter & Add Reciters */}
            <div className="p-4 rounded-xl bg-white/55 dark:bg-[#0D1A1C]/70 border border-[#C8A24E]/40 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-[#135D66] dark:text-[#57B8C4]" />
                  <span className="font-semibold">القارئ الافتراضي</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddReciter((v) => !v)}
                  className="text-xs font-semibold text-[#135D66] dark:text-[#57B8C4] flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة قارئ</span>
                </button>
              </div>

              <select
                value={settings.selectedReciterId}
                onChange={(e) => onUpdateSettings({ selectedReciterId: e.target.value })}
                aria-label="اختيار القارئ"
                className="w-full h-11 px-3 rounded-xl bg-white/90 dark:bg-[#0D1A1C] border border-[#C8A24E]/60 text-sm focus:outline-none focus:ring-2 focus:ring-[#135D66]"
              >
                {reciters.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} {r.isDefault ? '(الافتراضي)' : ''}
                  </option>
                ))}
              </select>

              <div className="space-y-2">
                <label>حفظ تلاوة من الجهاز للقارئ المختار</label>
                <select className="w-full border rounded p-2" value={localSurah} onChange={e=>setLocalSurah(+e.target.value)}>{SURAH_METADATA.map(s=><option key={s.number} value={s.number}>{s.name}</option>)}</select>
                <input type="file" accept="audio/*" aria-label="ملف التلاوة" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;try{await saveLocalAudio(settings.selectedReciterId,localSurah,file);setAudioStatus("تم حفظ الملف على الجهاز");}catch{setAudioStatus("تعذر حفظ الملف");}}}/>
                {audioStatus&&<p role="status">{audioStatus}</p>}
                {settings.selectedReciterId!=="islam_sobhi"&&<button className="noon-action" onClick={()=>onRemoveReciter(settings.selectedReciterId)}>إزالة القارئ من القائمة</button>}
              </div>
              {showAddReciter && (
                <form onSubmit={handleCreateReciter} className="pt-2 space-y-2.5 border-t border-[#C8A24E]/30">
                  <input
                    type="text"
                    value={newReciterName}
                    onChange={(e) => setNewReciterName(e.target.value)}
                    placeholder="اسم القارئ (مثال: محمد صديق المنشاوي)"
                    required
                    className="w-full h-10 px-3 rounded-xl bg-white dark:bg-[#0D1A1C] border border-[#C8A24E]/60 text-sm"
                  />
                  <input
                    type="url"
                    dir="ltr"
                    value={newReciterTemplate}
                    onChange={(e) => setNewReciterTemplate(e.target.value)}
                    placeholder="قالب رابط الصوت الاختياري: https://.../{surah3}{ayah3}.mp3"
                    className="w-full h-10 px-3 rounded-xl bg-white dark:bg-[#0D1A1C] border border-[#C8A24E]/60 text-xs font-mono"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 h-9 rounded-lg bg-[#135D66] text-white text-xs font-semibold cursor-pointer"
                    >
                      حفظ القارئ
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddReciter(false)}
                      className="px-4 h-9 rounded-lg bg-[#EBE1CA] dark:bg-[#1C3236] text-xs font-medium cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                </form>
              )}
            </div>
            </>}
            {scope==='notes'&&<label className="block p-4 rounded-xl border border-[#C8A24E]/40">عرض الملاحظات عند فتح القسم<select value={settings.notesDefaultFilter} onChange={e=>onUpdateSettings({notesDefaultFilter:e.target.value as AppSettings['notesDefaultFilter']})} className="w-full border rounded p-2 mt-2"><option value="all">الكل</option><option value="note">الملاحظات</option><option value="recording">التسجيلات</option><option value="reminder">التذكيرات</option></select></label>}
            {scope==='forum'&&<label className="flex items-center justify-between p-4 rounded-xl border border-[#C8A24E]/40">عرض المواضيع الأقدم أولًا<input type="checkbox" checked={settings.forumOldestFirst} onChange={e=>onUpdateSettings({forumOldestFirst:e.target.checked})}/></label>}
            {scope==='search'&&<label className="flex items-center justify-between gap-3 p-4 rounded-xl border border-[#C8A24E]/40">البحث الموضوعي عند توفر الخادم<input type="checkbox" checked={settings.searchSemantic} onChange={e=>onUpdateSettings({searchSemantic:e.target.checked})}/></label>}
            {scope==='ai'&&<label className="flex items-center justify-between p-4 rounded-xl border border-[#C8A24E]/40">عرض الأسئلة المقترحة<input type="checkbox" checked={settings.aiShowSuggestions} onChange={e=>onUpdateSettings({aiShowSuggestions:e.target.checked})}/></label>}
            {general&&<div className="space-y-2"><h3 className="font-bold">إعدادات الأقسام</h3>{(['quranHome','quran','mushaf','bayan','forum','notes','search','ai'] as SectionId[]).map(section=><button key={section} type="button" className="noon-action w-full text-right" onClick={()=>onScope(section)}>{labels[section]}</button>)}</div>}
          </div>
        </div>
      </div>

      <ColorPickerModal
        open={colorPickerOpen}
        initialColor={settings.fontColor}
        onConfirm={(hex) => {
          onUpdateSettings({ fontColor: hex });
          setColorPickerOpen(false);
        }}
        onCancel={() => setColorPickerOpen(false)}
      />
    </>
  );
}
