import {importQuranEdition,type QuranEdition} from '../utils/quranEditions';
import {rankSmart} from '../utils/smartTextSearch';
import {FontSettings} from './FontSettings';
import { stripDiacriticsForSearch } from '../utils/arabicText';
import { loadLocalJson,saveLocalJson,loadTajweedAnnotations,saveTajweedAnnotations } from '../utils/offlineStore';
import {validateTajweedDataset} from '../utils/tajweedDisplay';
import type {QuranVerse} from '../utils/quranParser';
import { PersonalBackupPanel } from './PersonalBackupPanel';
import type {PersonalBackup} from '../utils/personalBackup';
import { QuranFoundationSettings } from './QuranFoundationSettings';
import { InstallOfflinePanel } from './InstallOfflinePanel';
import { ThemeSettings } from './ThemeSettings';
import { DelegationSettings } from './DelegationWelcome';
import { ReadingSizeControl } from './ReadingSizeControl';
import { downloadCorpus } from '../utils/bayanCorpus';
import { saveLocalAudio } from '../utils/offlineStore';
import { SURAH_METADATA } from '../data/mushafMetadata';
import { useEffect, useRef, useState, type ReactNode, type FormEvent } from 'react';
import { Settings, X, Download, CheckCircle2, Plus, ChevronLeft } from 'lucide-react';
import type { AppSettings, ReciterConfig, SettingsScope } from '../types';
import { toArabicDigits } from '../utils/arabicText';

interface SettingsModalProps {
  verses:QuranVerse[]; approvedVerses:QuranVerse[]; editions:QuranEdition[]; editionId:string; onSelectEdition:(id:string)=>void; onAddEdition:(edition:QuranEdition)=>Promise<void>; open:boolean; onManageBayan:()=>void; scope:SettingsScope;
  getPersonalBackup:()=>PersonalBackup; onRestorePersonalBackup:(data:PersonalBackup)=>Promise<void>;
  onScope:(scope:SettingsScope)=>void; onClose:()=>void;
  settings:AppSettings; onUpdateSettings:(patch:Partial<AppSettings>)=>void;
  quranLoaded:boolean; offlineDownloadedAt?:string; downloadingOffline:boolean;
  onDownloadOfflineContent:()=>Promise<void>;
  reciters:ReciterConfig[]; onRemoveReciter:(id:string)=>void;
  onAddReciter:(reciter:Omit<ReciterConfig,'id'>)=>void;
}

const labels:Record<SettingsScope,string>={
  home:'الإعدادات العامة',quranHome:'إعدادات القرآن العظيم',quranTools:'إعدادات الأدوات المساعدة',quran:'إعدادات القرآن الرقمي',mushaf:'إعدادات المصحف الكريم',audio:'إعدادات القرآن بالصوت',
  hifz:'إعدادات الحفظ والتسميع',bayan:'إعدادات البيان الحق للقرآن',forum:'إعدادات المنتدى',notes:'إعدادات الملاحظات',ai:'إعدادات الذكاء الاصطناعي',search:'إعدادات البحث'
};
const quranChildren:SettingsScope[]=['quran','mushaf','audio','hifz'];
const otherSections:SettingsScope[]=['bayan','forum','notes','search','ai'];
const panel='p-3 rounded-xl border border-[#C8A24E]/40 space-y-3';
const field='w-full min-h-11 px-3 rounded-lg bg-white/80 dark:bg-[#0D1A1C] border border-[#C8A24E]/50';
function Category({title,children,expanded=false}:{title:string;children:ReactNode;expanded?:boolean}){
  return <details open={expanded||undefined} className="rounded-xl border border-[#C8A24E]/50 overflow-hidden">
    <summary className="font-bold cursor-pointer px-3 py-3 min-h-12">{title}</summary>
    <div className="p-3 pt-0 space-y-3">{children}</div>
  </details>;
}
function Toggle({label,checked,onChange,disabled=false}:{label:string;checked:boolean;onChange:(v:boolean)=>void;disabled?:boolean}){
 return <label className="flex items-center justify-between gap-3 min-h-11"><span>{label}</span><input type="checkbox" className="w-5 h-5 shrink-0 accent-[#135D66]" checked={checked} disabled={disabled} onChange={e=>onChange(e.target.checked)}/></label>;
}

export function SettingsModal({verses,approvedVerses,editions,editionId,onSelectEdition,onAddEdition,open,onManageBayan,getPersonalBackup,onRestorePersonalBackup,scope,onScope,onClose,settings,onUpdateSettings,quranLoaded,offlineDownloadedAt,downloadingOffline,onDownloadOfflineContent,reciters,onAddReciter,onRemoveReciter}:SettingsModalProps){
  const [settingsQuery,setSettingsQuery]=useState('');
  const [editionStatus,setEditionStatus]=useState('');const [editionBusy,setEditionBusy]=useState(false);
  const [searchMode,setSearchMode]=useState<'exact'|'partial'|'smart'>('smart');
  const [profileName,setProfileName]=useState('');
  const [profiles,setProfiles]=useState<{name:string;patch:Partial<AppSettings>}[]>(()=>loadLocalJson('qk_reading_profiles',[]));
  const [tajweedStatus,setTajweedStatus]=useState('');
  const saveProfile=()=>{if(!profileName.trim())return;const {autoFit,pageTurnAnimation,quranWeight,fontSize,mushafFontSize,digitalSpreadSize,mushafSpreadSize,digitalTwoPages,mushafTwoPages,darkMode,themeColors,sectionColors,fontColor,divineColor,paperStyle,showTajweed}=settings;
    const next=[...profiles.filter(p=>p.name!==profileName.trim()),{name:profileName.trim(),patch:{autoFit,pageTurnAnimation,quranWeight,fontSize,mushafFontSize,digitalSpreadSize,mushafSpreadSize,digitalTwoPages,mushafTwoPages,darkMode,themeColors,sectionColors,fontColor,divineColor,paperStyle,showTajweed}}];setProfiles(next);saveLocalJson('qk_reading_profiles',next);setProfileName('');};
  const importTajweed=async(file:File)=>{try{if(file.size>30*1024*1024)throw Error('الملف كبير جدًا');const {data,rejected}=validateTajweedDataset(JSON.parse(await file.text()),verses);if(!Object.keys(data).length)throw Error('لم يتطابق النص المستورد حرفًا وحركة');await saveTajweedAnnotations({...await loadTajweedAnnotations(),...data});setTajweedStatus('تم حفظ '+Object.keys(data).length+' آية مطابقة؛ رُفضت '+rejected+' آية. أعد فتح القراءة.');}catch(e){setTajweedStatus(e instanceof Error?e.message:'تعذر الاستيراد');}};
  const scroller=useRef<HTMLDivElement>(null);
  const [localSurah,setLocalSurah]=useState(1);
  const [audioStatus,setAudioStatus]=useState('');
  const [ownerStatus,setOwnerStatus]=useState('');
  const [bayanDownloading,setBayanDownloading]=useState(false);
  const [bayanStatus,setBayanStatus]=useState('');
  const [showAddReciter,setShowAddReciter]=useState(false);
  const [newReciterName,setNewReciterName]=useState('');
  const [newReciterTemplate,setNewReciterTemplate]=useState('');
  useEffect(()=>{if(open)scroller.current?.scrollTo({top:0});},[scope,open]);
  async function saveBayan(pdf:boolean){
    setBayanDownloading(true);try{await downloadCorpus(pdf,(n,t)=>setBayanStatus(n+' / '+t));setBayanStatus('تم الحفظ للاستخدام دون إنترنت.');}
    catch(e){setBayanStatus(e instanceof Error?e.message:'تعذر التنزيل');}finally{setBayanDownloading(false);}
  }
  function createReciter(e:FormEvent){
    e.preventDefault();if(!newReciterName.trim())return;
    onAddReciter({name:newReciterName.trim(),audioUrlTemplate:newReciterTemplate.trim()||undefined});
    setNewReciterName('');setNewReciterTemplate('');setShowAddReciter(false);
  }
  if(!open)return null;
  const general=scope==='home';
  const child=quranChildren.includes(scope);
  const catalog:[SettingsScope,string,string][]=[
   ['home','التحكم بالخطوط','نوع الخط الخطوط حجم سماكة تباعد القرآن المصحف البيان المنتدى الملاحظات'],['home','المظهر والواجهة','لون خلفية الخيارات الأزرار خط التطبيق الوضع الليلي حجم الخط'],['home','تثبيت التطبيق والعمل دون إنترنت','تنزيل التخزين حفظ البيانات تحميل شبكة'],['home','نقل البيانات الشخصية بين الأجهزة','نسخ احتياطي استعادة تسجيلات ملاحظات'],['home','الوفد المكرمين والإشعارات','تنبيهات صوت نص الترحيب'],
   ['quranHome','مؤشر تحديد النص','تحديد نسخ حجم المؤشر'],['quranHome','اختيار نص القرآن ونسخة الخط','استيراد ملف TXT XML JSON الرسم العثماني'],['quranHome','النص القرآني والعلامات','التجويد سماكة الخط أرقام الآيات الوقف ألوان'],['quranHome','عرض القراءة والشاشة','ملاءمة تلقائي تقليب الصفحات حركة'],['quranHome','ملفات القراءة الشخصية','ملف نهاري ليلي حفظ قراءة كبيرة خط'],
   ['quran','عرض القرآن الرقمي','حجم خط الصفحة الواحدة صفحتين تكبير'],['mushaf','عرض المصحف وتكبيره','صفحة صفحتين حجم خط ملء الشاشة'],['mushaf','ورقة المصحف والنقش','خلفية الورقة لون نقش اطار'],['audio','إدارة القراء','الصوت قارئ تلاوة اسلام صبحي'],['audio','ملفات التلاوة المحلية','الصوت تنزيل حفظ تلاوات'],['hifz','أهداف الحفظ والمراجعة','التسميع ميكروفون التكرار خط الحفظ'],['bayan','إعدادات البيان الحق للقرآن','ملف البيانات تحميل خط'],['notes','عرض الملاحظات والتسجيلات','التسجيل الصوتي التذكيرات'],['forum','عرض مواضيع المنتدى','الترتيب'],['search','طريقة البحث','مطابق جزئي ذكي'],['ai','المساعد الذكي','الذكاء الاصطناعي الخادم'],...Object.keys(labels).map(k=>[k as SettingsScope,'التحكم بالألوان','لون خلفية الخيارات الأزرار خط النص تظليل'] as [SettingsScope,string,string])];
  const query=stripDiacriticsForSearch(settingsQuery);
  const matches=query?searchMode==='smart'?rankSmart(catalog,query,([sc,title,terms])=>title+' '+terms+' '+labels[sc]):catalog.filter(([sc,title,terms])=>{const t=stripDiacriticsForSearch(title+' '+terms+' '+labels[sc]);return searchMode==='exact'?(' '+t+' ').includes(' '+query+' '):searchMode==='partial'?t.includes(query):t.includes(query);}):[];
  function jumpSetting(sc:SettingsScope,title:string){setSettingsQuery('');onScope(sc);setTimeout(()=>{const summaries=Array.from(scroller.current?.querySelectorAll('summary')??[]);const hit=summaries.find(x=>x.textContent?.includes(title)) as HTMLElement|undefined;if(hit){(hit.parentElement as HTMLDetailsElement).open=true;hit.scrollIntoView({block:'start'});}else scroller.current?.scrollTo({top:0});},120);}

  const sectionLink=(section:SettingsScope)=> <button key={section} type="button" onClick={()=>onScope(section)} className="noon-action w-full min-h-11 flex items-center justify-between gap-3 text-right"><span>{labels[section]}</span><ChevronLeft size={17}/></button>;
  return <div className="qk-dialog-overlay fixed inset-0 z-[75] flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4" role="dialog" aria-modal="true" aria-label={labels[scope]}>
    <div className="qk-dialog-card w-full max-w-md max-h-[90dvh] flex flex-col rounded-2xl bg-[#F7F1E2] dark:bg-[#132427] border-2 border-[#C8A24E] shadow-2xl text-[#1A292B] dark:text-[#F1EAE0] overflow-hidden">
      <header className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#C8A24E]/40 shrink-0">
        <div className="flex items-center gap-2 min-w-0"><Settings className="w-5 h-5 text-[#135D66] dark:text-[#57B8C4] shrink-0"/><h2 className="text-lg font-bold font-display-ar">{labels[scope]}</h2></div>
        <button type="button" onClick={onClose} aria-label="إغلاق الإعدادات" className="w-10 h-10 shrink-0 rounded-full grid place-items-center hover:bg-black/5 dark:hover:bg-white/10"><X size={20}/></button>
      </header>
      <div ref={scroller} className="p-4 overflow-y-auto overscroll-contain space-y-3" key="settings-scroll">
        <div className="space-y-2"><input aria-label="البحث في الإعدادات" type="search" className={field} value={settingsQuery} onChange={e=>setSettingsQuery(e.target.value)}/>{settingsQuery&&<><div className="flex gap-1">{([['smart','ذكي (تلقائي)'],['exact','مطابق'],['partial','جزئي']] as const).map(([m,l])=><button key={m} className="noon-action flex-1" aria-pressed={searchMode===m} onClick={()=>setSearchMode(m)}>{l}</button>)}</div><p className="text-xs">{toArabicDigits(matches.length)} نتيجة</p>{matches.map(([sc,title],i)=><button key={sc+title+i} className="noon-action w-full text-right" onClick={()=>jumpSetting(sc,title)}>{title}<small className="block opacity-70">{labels[sc]}</small></button>)}</>}</div>
        {!settingsQuery&&<>
        {!general&&<nav aria-label="أقسام الإعدادات" className="flex gap-2 flex-wrap">
          {child&&<button type="button" onClick={()=>onScope('quranHome')} className="noon-action text-sm">إعدادات القرآن العظيم</button>}
          <button type="button" onClick={()=>onScope('home')} className="noon-action text-sm">الإعدادات العامة</button>
        </nav>}
        {general&&<>
          <Category title="إعدادات الأقسام" expanded>
            {sectionLink('quranHome')}{otherSections.map(sectionLink)}
          </Category>
          <Category title="التحكم بالخطوط"><FontSettings settings={settings} onUpdate={onUpdateSettings}/></Category>
          <Category title="المظهر والواجهة">
            <Toggle label="الوضع الليلي" checked={settings.darkMode} onChange={darkMode=>onUpdateSettings({darkMode})}/>
            <label className="block font-semibold">حجم خط واجهة التطبيق: {toArabicDigits(settings.uiFontSize)}
              <input type="range" min={14} max={20} value={settings.uiFontSize} onChange={e=>onUpdateSettings({uiFontSize:+e.target.value})} className="block w-full accent-[#135D66]"/>
            </label>
            <ThemeSettings key={scope} scope={scope} settings={settings} onUpdate={onUpdateSettings}/>
          </Category>
          <Category title="تثبيت التطبيق والعمل دون إنترنت">
            <InstallOfflinePanel downloadQuran={onDownloadOfflineContent} quranLoaded={quranLoaded}/>
            <div className={panel}>
              <Toggle label="القراءة دون إنترنت" checked={settings.offlineEnabled} disabled={!offlineDownloadedAt} onChange={offlineEnabled=>onUpdateSettings({offlineEnabled})}/>
              <button type="button" disabled={!quranLoaded||downloadingOffline} onClick={onDownloadOfflineContent} className="noon-action w-full min-h-11 flex items-center justify-center gap-2 disabled:opacity-50">
                {offlineDownloadedAt?<CheckCircle2 size={16}/>:<Download size={16}/>}
                {downloadingOffline?'جاري التنزيل...':offlineDownloadedAt?'تحديث نص القرآن المحفوظ':'تنزيل نص القرآن والفهرس فقط'}
              </button>
              <p className="text-sm opacity-80">{offlineDownloadedAt?'تم حفظ نص المصحف والفهرس محليًا.':'نزّل النص لتفعيل القراءة دون إنترنت.'}</p>
            </div>
          </Category>
          <Category title="نقل البيانات الشخصية بين الأجهزة"><PersonalBackupPanel getData={getPersonalBackup} onRestore={onRestorePersonalBackup}/></Category>
          <Category title="الوفد المكرمين والإشعارات"><DelegationSettings settings={settings} onUpdate={onUpdateSettings}/></Category>
        </>}
        {(general||['quranHome','quran','mushaf'].includes(scope))&&<Category title="مؤشر تحديد النص">
          <p className="text-sm">اضغط ثانية واحدة حتى يظهر المؤشر ويهتز الجهاز إن كان يدعم الاهتزاز.</p>
          <label className="flex flex-wrap items-center justify-between gap-2">حجم مؤشري التحديد <output>{settings.selectionHandleSize??20} بكسل</output>
            <input type="range" aria-label="حجم مؤشري التحديد" min={14} max={30} step={1} value={settings.selectionHandleSize??20} onChange={e=>onUpdateSettings({selectionHandleSize:Number(e.target.value)})} className="w-full accent-[#135D66]"/>
          </label>
        </Category>}
        {scope==='quranHome'&&<>
          <Category title="أقسام القرآن العظيم" expanded>{quranChildren.map(sectionLink)}</Category>
          <Category title="اختيار نص القرآن ونسخة الخط" expanded>
            <label className="block">نسخة النص<select className={field} value={editions.some(e=>e.id===editionId)?editionId:'approved'} onChange={e=>onSelectEdition(e.target.value)}><option value="approved">الرسم العثماني المعتمد</option>{editions.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
            <label className="noon-action flex items-center justify-center cursor-pointer">إضافة نص قرآني من الجهاز<input className="sr-only" type="file" accept=".txt,.xml,.json,.csv,.tsv" disabled={editionBusy} onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;setEditionBusy(true);setEditionStatus('جارٍ فحص الملف…');try{await onAddEdition(await importQuranEdition(f,approvedVerses));setEditionStatus('تم حفظ النسخة محليًا دون استبدال النص المعتمد.');}catch(err){setEditionStatus((err as Error).message);}finally{setEditionBusy(false);}}}/></label>
            <p className="text-xs">TXT، XML، JSON، CSV، TSV. يشترط اكتمال الآيات ومطابقتها للنص المعتمد؛ يحتفظ التطبيق باسم الملف.</p>
            {editionStatus&&<p role="status" className="text-sm">{editionStatus}</p>}
          </Category>
          <Category title="النص القرآني والعلامات">
            <label className="block">سماكة خط القرآن والأرقام <output>{settings.quranWeight??0}</output><input type="range" min={-2} max={3} step={1} value={settings.quranWeight??0} onChange={e=>onUpdateSettings({quranWeight:+e.target.value})} className="block w-full accent-[#135D66]"/></label>
            <p className="font-quran text-2xl text-center" style={{WebkitTextStroke:Math.abs(settings.quranWeight??0)*.12+'px '+((settings.quranWeight??0)<0?'#f7f1e2':'currentColor')}}>بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ ١</p>
            <Toggle label="ألوان التجويد (الغنة والمصدر المستورد)" checked={settings.showTajweed!==false} onChange={showTajweed=>onUpdateSettings({showTajweed})}/>
            <Toggle label="إبراز علامات الوقف" checked={settings.highlightWaqf} onChange={highlightWaqf=>onUpdateSettings({highlightWaqf})}/>
          </Category>
          <Category title="عرض القراءة والشاشة">
            <Toggle label="ملاءمة الصفحة للشاشة تلقائيًا" checked={settings.autoFit!==false} onChange={autoFit=>onUpdateSettings({autoFit})}/>
            <Toggle label="حركة تقليب الورقة" checked={settings.pageTurnAnimation!==false} onChange={pageTurnAnimation=>onUpdateSettings({pageTurnAnimation})}/>
          </Category>
          <Category title="ملفات القراءة الشخصية">
            <div className="grid grid-cols-2 gap-2"><button className="noon-action" onClick={()=>onUpdateSettings({darkMode:false,autoFit:true,quranWeight:0})}>نهاري</button><button className="noon-action" onClick={()=>onUpdateSettings({darkMode:true,autoFit:true,quranWeight:0})}>ليلي</button><button className="noon-action" onClick={()=>onUpdateSettings({autoFit:false,fontSize:34,digitalTwoPages:false})}>خط كبير</button><button className="noon-action" onClick={()=>onUpdateSettings({autoFit:true,hifzHideText:true,hifzFontSize:28})}>حفظ</button></div>
            <input className={field} value={profileName} onChange={e=>setProfileName(e.target.value)} placeholder="اسم ملف القراءة"/><button className="noon-action w-full" disabled={!profileName.trim()} onClick={saveProfile}>حفظ الإعدادات الحالية</button>
            {profiles.map(p=><div className="flex gap-2" key={p.name}><button className="noon-action flex-1" onClick={()=>onUpdateSettings(p.patch)}>{p.name}</button><button className="noon-action" onClick={()=>{const next=profiles.filter(x=>x!==p);setProfiles(next);saveLocalJson('qk_reading_profiles',next);}}>حذف</button></div>)}
          </Category>
          {import.meta.env.VITE_QURAN_DEVELOPER_MODE==='true'&&<><QuranFoundationSettings/><Category title="مصدر ألوان التجويد · المطور"><label className="noon-action block">استيراد ملف JSON مطابق للنص<input type="file" accept=".json,application/json" onChange={e=>{const f=e.target.files?.[0];if(f)void importTajweed(f);}}/></label><p role="status">{tajweedStatus}</p></Category></>}

        </>}
        {scope==='quran'&&<Category title="عرض القرآن الرقمي" expanded>
            <Toggle label="ملاءمة الصفحة للشاشة تلقائيًا" checked={settings.autoFit!==false} onChange={autoFit=>onUpdateSettings({autoFit})}/>
            <Toggle label="حركة تقليب الورقة" checked={settings.pageTurnAnimation!==false} onChange={pageTurnAnimation=>onUpdateSettings({pageTurnAnimation})}/>
          <Toggle label="ألوان التجويد" checked={settings.showTajweed!==false} onChange={showTajweed=>onUpdateSettings({showTajweed})}/>
          <Toggle label="عرض صفحتين" checked={settings.digitalTwoPages} onChange={digitalTwoPages=>onUpdateSettings({digitalTwoPages})}/>
          <ReadingSizeControl size={settings.fontSize} onChange={fontSize=>onUpdateSettings({fontSize,autoFit:false})} label="حجم خط الصفحة الواحدة (بكسل)" min={1} max={144} step={.25} slider/>
          <ReadingSizeControl size={settings.digitalSpreadSize} onChange={digitalSpreadSize=>onUpdateSettings({digitalSpreadSize,autoFit:false})} label="حجم خط الصفحتين (بكسل)" min={1} max={144} step={.25} slider/>
        </Category>}
        {scope==='mushaf'&&<>
          <Category title="عرض المصحف وتكبيره" expanded>
            <Toggle label="ملاءمة الصفحة للشاشة تلقائيًا" checked={settings.autoFit!==false} onChange={autoFit=>onUpdateSettings({autoFit})}/>
            <Toggle label="حركة تقليب الورقة" checked={settings.pageTurnAnimation!==false} onChange={pageTurnAnimation=>onUpdateSettings({pageTurnAnimation})}/>
            <Toggle label="ألوان التجويد" checked={settings.showTajweed!==false} onChange={showTajweed=>onUpdateSettings({showTajweed})}/>
            <Toggle label="عرض صفحتين متقابلتين" checked={settings.mushafTwoPages} onChange={mushafTwoPages=>onUpdateSettings({mushafTwoPages})}/>
            <ReadingSizeControl size={settings.mushafFontSize} onChange={mushafFontSize=>onUpdateSettings({mushafFontSize,autoFit:false})} label="حجم النص داخل الإطار (صفحة؛ ١٦ = ١٠٠٪)" min={1.6} max={96} step={.25} slider/>
            <ReadingSizeControl size={settings.mushafSpreadSize} onChange={mushafSpreadSize=>onUpdateSettings({mushafSpreadSize,autoFit:false})} label="حجم النص داخل الإطار (صفحتان؛ ١٠ = ١٠٠٪)" min={1} max={60} step={.25} slider/>
          </Category>
          <Category title="ورقة المصحف والنقش" expanded>
            <label className="block">نقش إطار المصحف
              <select value={settings.paperStyle} onChange={e=>onUpdateSettings({paperStyle:e.target.value})} className={field}><option value="classic">نقش المدينة – الأزرق الأصلي</option><option value="floral">نقش المدينة – فيروزي</option><option value="royal">نقش المدينة – أزرق ملكي</option><option value="plain">بلا نقش</option></select>
            </label>
          </Category>
        </>}
        {scope==='audio'&&<>
          <Category title="إدارة القراء" expanded>
            <label className="block font-semibold">القارئ الافتراضي<select value={settings.selectedReciterId} onChange={e=>onUpdateSettings({selectedReciterId:e.target.value})} aria-label="اختيار القارئ" className={field}>{reciters.map(r=><option key={r.id} value={r.id}>{r.name} {r.isDefault?'(الافتراضي)':''}</option>)}</select></label>
            <button type="button" className="noon-action w-full flex items-center justify-center gap-2" onClick={()=>setShowAddReciter(v=>!v)}><Plus size={17}/> إضافة قارئ</button>
            {settings.selectedReciterId!=='islam_sobhi'&&<button type="button" className="noon-action w-full" onClick={()=>onRemoveReciter(settings.selectedReciterId)}>إزالة القارئ من القائمة</button>}
            {showAddReciter&&<form onSubmit={createReciter} className="space-y-2">
              <input required type="text" aria-label="اسم القارئ" value={newReciterName} onChange={e=>setNewReciterName(e.target.value)} placeholder="اسم القارئ" className={field}/>
              <input type="url" aria-label="قالب رابط التلاوة" dir="ltr" value={newReciterTemplate} onChange={e=>setNewReciterTemplate(e.target.value)} placeholder="https://.../{surah3}{ayah3}.mp3" className={field}/>
              <div className="flex gap-2"><button type="submit" className="noon-action flex-1">حفظ القارئ</button><button type="button" className="noon-action" onClick={()=>setShowAddReciter(false)}>إلغاء</button></div>
            </form>}
          </Category>
          <Category title="ملفات التلاوة المحلية">
            <label>السورة<select aria-label="السورة" className={field} value={localSurah} onChange={e=>setLocalSurah(+e.target.value)}>{SURAH_METADATA.map(s=><option key={s.number} value={s.number}>{s.name}</option>)}</select></label>
            <label className="block">حفظ تلاوة من الجهاز للقارئ المختار
              <input type="file" accept="audio/*" aria-label="ملف التلاوة" className="block w-full text-sm" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;try{await saveLocalAudio(settings.selectedReciterId,localSurah,file);setAudioStatus('تم حفظ الملف على الجهاز');}catch{setAudioStatus('تعذر حفظ الملف');}}}/>
            </label>{audioStatus&&<p role="status">{audioStatus}</p>}
          </Category>
        </>}
        {scope==='hifz'&&<>
          <Category title="أهداف الحفظ والمراجعة" expanded>
            <label className="flex justify-between items-center gap-2">هدف الآيات يوميًا <input aria-label="هدف الآيات يوميًا" type="number" min={1} max={100} value={settings.hifzDailyVerses} onChange={e=>onUpdateSettings({hifzDailyVerses:Math.max(1,Math.min(100,+e.target.value||1))})} className="w-20 min-h-10 border rounded p-1"/></label>
            <label className="flex justify-between items-center gap-2">هدف الدقائق يوميًا <input aria-label="هدف الدقائق يوميًا" type="number" min={1} max={180} value={settings.hifzDailyMinutes} onChange={e=>onUpdateSettings({hifzDailyMinutes:Math.max(1,Math.min(180,+e.target.value||1))})} className="w-20 min-h-10 border rounded p-1"/></label>
          </Category>
          <Category title="خيارات التسميع">
            <Toggle label="إخفاء النص عند بداية التسميع" checked={settings.hifzHideText} onChange={hifzHideText=>onUpdateSettings({hifzHideText})}/>
            <label className="flex justify-between items-center gap-2">عدد مرات تكرار التلاوة <select value={settings.hifzRepeats} onChange={e=>onUpdateSettings({hifzRepeats:+e.target.value})}>{[1,2,3,5,7,10].map(n=><option key={n} value={n}>{toArabicDigits(n)}</option>)}</select></label>
            <ReadingSizeControl size={settings.hifzFontSize} onChange={hifzFontSize=>onUpdateSettings({hifzFontSize})} label="حجم خط التسميع (بكسل)"/>
          </Category>
        </>}
        {scope==='bayan'&&<>
          <Category title="عرض البيانات" expanded><label className="block">حجم خط قراءة البيان: {toArabicDigits(settings.bayanFontSize)}<input aria-label="حجم خط البيان" type="range" min={14} max={32} value={settings.bayanFontSize} onChange={e=>onUpdateSettings({bayanFontSize:+e.target.value})} className="block w-full accent-[#135D66]"/></label></Category>
          <Category title="البيان دون إنترنت"><button type="button" className="noon-action w-full" disabled={bayanDownloading} onClick={()=>void saveBayan(false)}>تنزيل النصوص والفهارس</button><button type="button" className="noon-action w-full" disabled={bayanDownloading} onClick={()=>void saveBayan(true)}>تنزيل مع ملفات PDF الأصلية</button>{bayanStatus&&<p role="status">{bayanStatus}</p>}</Category>
          <Category title="إدارة المصادر (للمالك فقط)">
            <label className="block font-semibold" htmlFor="bayan-owner-key">مفتاح إدارة البيان</label>
            <input id="bayan-owner-key" type="password" autoComplete="off" className={field} defaultValue={sessionStorage.getItem('qk_bayan_admin_session')??''} onChange={e=>sessionStorage.setItem('qk_bayan_admin_session',e.target.value)} placeholder="مفتاح الإدارة"/>
            <button type="button" className="noon-action w-full" onClick={()=>{if(sessionStorage.getItem('qk_bayan_admin_session'))onManageBayan();else setOwnerStatus('أدخل مفتاح الإدارة أولًا.');}}>إدارة مصادر البيان والقاعدة الثابتة</button>
            {ownerStatus&&<p role="status">{ownerStatus}</p>}<p className="text-sm opacity-80">يبقى المفتاح في جلسة المتصفح الحالية.</p>
          </Category>
        </>}
        {scope==='notes'&&<Category title="عرض الملاحظات والتسجيلات" expanded><label className="block">التصفية عند فتح القسم<select value={settings.notesDefaultFilter} onChange={e=>onUpdateSettings({notesDefaultFilter:e.target.value as AppSettings['notesDefaultFilter']})} className={field}><option value="all">الكل</option><option value="note">الملاحظات</option><option value="recording">التسجيلات</option><option value="reminder">التذكيرات</option></select></label></Category>}
        {scope==='forum'&&<Category title="عرض مواضيع المنتدى" expanded><Toggle label="عرض المواضيع الأقدم أولًا" checked={settings.forumOldestFirst} onChange={forumOldestFirst=>onUpdateSettings({forumOldestFirst})}/></Category>}
        {scope==='search'&&<Category title="طريقة البحث" expanded><Toggle label="البحث الموضوعي عند توفر الخادم" checked={settings.searchSemantic} onChange={searchSemantic=>onUpdateSettings({searchSemantic})}/></Category>}
        {scope==='ai'&&<Category title="المساعد الذكي" expanded><Toggle label="عرض الأسئلة المقترحة" checked={settings.aiShowSuggestions} onChange={aiShowSuggestions=>onUpdateSettings({aiShowSuggestions})}/><Toggle label="استخدام المساعد المتصل عند توفره" checked={!!settings.aiUseConnected} onChange={aiUseConnected=>onUpdateSettings({aiUseConnected})}/><p className="text-sm">عند التفعيل يُرسل السؤال إلى خادم المساعد لمعالجته من مصادر البيان، مع الرجوع للبحث المحلي إذا تعذّر الاتصال. لا تُرسل الملاحظات دون إذن.</p></Category>}
        {!general&&<ThemeSettings key={scope} scope={scope} settings={settings} onUpdate={onUpdateSettings}/>}
        </>}
      </div>
    </div>
  </div>;
}
