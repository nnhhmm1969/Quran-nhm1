import { useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Bookmark, BookOpen, Eye, Headphones, Moon, NotebookPen, Search, Settings2, Sun, Type, RotateCcw } from 'lucide-react';
import type { AppSettings } from '../types';
import type { ReaderTool } from './QuranView';
import { loadLocalJson } from '../utils/offlineStore';
import { getSurahMeta } from '../data/mushafMetadata';
import { toArabicDigits } from '../utils/arabicText';

type Props = {
  settings:AppSettings; ready:boolean; onBack:()=>void;
  onReaderTool:(tool:ReaderTool)=>void; onResumeWord:()=>void;
  onAudio:()=>void; onNotes:()=>void; onReview:()=>void;
  onProfiles:()=>void; onApplyProfile:(patch:Partial<AppSettings>)=>void;
};
type Tool = {title:string;description:string;icon:typeof BookOpen;action:()=>void;disabled?:boolean};
function ToolCard({title,description,icon:Icon,action,disabled}:Tool){
  return <button type="button" onClick={action} disabled={disabled} className="qk-home-option min-h-[88px] rounded-xl border border-[#C8A24E]/50 px-3 py-3 flex items-center gap-3 text-right cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
    <Icon className="w-6 h-6 text-[#135D66] dark:text-[#66C4CF] shrink-0"/>
    <span className="flex-1 min-w-0"><strong className="block text-base leading-tight">{title}</strong><span className="block text-xs mt-1 opacity-80 leading-relaxed">{description}</span></span>
    <ArrowLeft size={16} className="shrink-0 opacity-60"/>
  </button>;
}
function Group({title,children}:{title:string;children:ReactNode}){
  return <section aria-label={title} className="rounded-2xl border border-[#C8A24E]/50 bg-[#FBF6E8] dark:bg-[#142B2E] p-3 sm:p-4 space-y-3 shadow-sm">
    <h2 className="font-display-ar font-bold text-lg">{title}</h2>
    {children}
  </section>;
}
const presetProfiles: {name:string;icon:typeof Sun;patch:Partial<AppSettings>}[]=[
  {name:'نهاري',icon:Sun,patch:{darkMode:false,autoFit:true,quranWeight:0}},
  {name:'ليلي',icon:Moon,patch:{darkMode:true,autoFit:true,quranWeight:0}},
  {name:'خط كبير',icon:Type,patch:{autoFit:false,fontSize:34,digitalTwoPages:false}},
  {name:'الحفظ',icon:BookOpen,patch:{autoFit:true,hifzHideText:true,hifzFontSize:28}},
];
export function QuranToolsView({ready,onBack,onReaderTool,onResumeWord,onAudio,onNotes,onReview,onProfiles,onApplyProfile}:Props){
  const [query,setQuery]=useState('');
  const [applied,setApplied]=useState('');
  const profiles=loadLocalJson<{name:string;patch:Partial<AppSettings>}[]>('qk_reading_profiles',[]);
  const lastWord=loadLocalJson<{surah:number;ayah:number;wordIndex:number}|null>('qk_resume_word',null);
  function apply(name:string,patch:Partial<AppSettings>){onApplyProfile(patch);setApplied(name);}
  return <div className="space-y-3 max-w-3xl mx-auto">
    <div className="flex items-center justify-between gap-3">
      <p className="text-sm font-bold">من تطوير الوفد المكرمين</p>
      <button type="button" className="noon-action flex items-center gap-2" onClick={onBack}><ArrowRight size={17}/> رجوع</button>
    </div>
    <Group title="القراءة">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <ToolCard title="القراءة الهادئة" description="ملء الشاشة وإخفاء عناصر التحكم." icon={Eye} disabled={!ready} action={()=>onReaderTool({kind:'quiet'})}/>
        <ToolCard title="علامات القراءة الملونة" description="حفظ مواضع متعددة بأسماء وألوان تختارها." icon={Bookmark} disabled={!ready} action={()=>onReaderTool({kind:'ribbons'})}/>
        <ToolCard title="متابعة آخر كلمة" description={lastWord?'سورة '+(getSurahMeta(lastWord.surah)?.name??'')+' · الآية '+toArabicDigits(lastWord.ayah):'العودة إلى آخر موضع للقراءة عند عدم حفظ كلمة.'} icon={BookOpen} disabled={!ready} action={onResumeWord}/>
      </div>
      <details className="rounded-xl border border-[#C8A24E]/50 overflow-hidden">
        <summary className="qk-home-option cursor-pointer px-3 py-3 font-bold flex items-center gap-2"><Settings2 size={20}/> ملفات القراءة الشخصية</summary>
        <div className="p-3 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            {presetProfiles.map(({name,icon:Icon,patch})=><button type="button" key={name} className="noon-action flex items-center justify-center gap-2" onClick={()=>apply(name,patch)}><Icon size={18}/>{name}</button>)}
            {profiles.map(p=><button type="button" className="noon-action" key={p.name} onClick={()=>apply(p.name,p.patch)}>{p.name}</button>)}
          </div>
          <button type="button" className="noon-action w-full" onClick={onProfiles}>إنشاء وإدارة ملفات القراءة</button>
          {applied&&<p role="status" className="text-sm">تم تطبيق ملف القراءة: {applied}</p>}
        </div>
      </details>
    </Group>
    <Group title="التدبر والبحث">
      <form className="space-y-2" onSubmit={e=>{e.preventDefault();if(query.trim()&&ready)onReaderTool({kind:'journey',query:query.trim()});}}>
        <label htmlFor="quran-tool-journey" className="flex items-center gap-2 font-bold"><Search size={19}/> رحلة الكلمة والآيات المرتبطة بها</label>
        <p className="text-xs opacity-80">ابحث عن مواضع الكلمة وصلاتها اللفظية في القرآن دون إضافة تفسير.</p>
        <div className="flex gap-2">
          <input id="quran-tool-journey" className="min-w-0 flex-1 rounded-xl border border-[#C8A24E]/60 bg-white/80 dark:bg-[#0D1A1C] px-3 min-h-11" value={query} onChange={e=>setQuery(e.target.value)} placeholder="اكتب كلمة أو عبارة"/>
          <button type="submit" className="noon-action shrink-0" disabled={!ready||!query.trim()}>بحث</button>
        </div>
      </form>
      <ToolCard title="دفتر التدبر" description="ملاحظاتك الشخصية والتسجيلات والموضوعات والآيات المرتبطة." icon={NotebookPen} action={onNotes}/>
    </Group>
    <Group title="التلاوة والحفظ">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <ToolCard title="التلاوة المتزامنة" description="استمع وتابع الآيات والكلمات عند توفر توقيت مطابق." icon={Headphones} disabled={!ready} action={onAudio}/>
        <ToolCard title="المراجعة حسب مستوى الحفظ" description="راجع الآيات المستحقة والمواضع التي تحتاج إلى تدريب." icon={RotateCcw} disabled={!ready} action={onReview}/>
      </div>
    </Group>
  </div>;
}
