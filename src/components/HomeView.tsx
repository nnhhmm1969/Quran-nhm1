import { useState } from 'react';
import { BookOpen, BookMarked, Search, Headphones, NotebookPen, Settings, List, Layers, Bookmark, Star, MessagesSquare, Sparkles, ArrowLeft, Home } from 'lucide-react';
import type { SectionId, VerseMarkers } from '../types';
import { QuranIndexDrawer } from './QuranIndexDrawer';

type Action = { label: string; icon: typeof Home; onClick: () => void; detail?: string };
function ActionGrid({ actions }: { actions: Action[] }) {
  return <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
    {actions.map(({label, icon: Icon, onClick, detail}) => (
      <button key={label} type="button" onClick={onClick} className="flex min-h-[76px] items-center gap-2.5 text-right rounded-2xl border border-[#C8A24E]/60 bg-[#FBF6E8] dark:bg-[#142B2E] px-3 py-3 shadow-sm hover:border-[#135D66] active:scale-[0.98] transition-colors cursor-pointer">
        <Icon className="w-6 h-6 text-[#135D66] dark:text-[#66C4CF] shrink-0" />
        <span className="min-w-0"><span className="block font-display-ar font-bold text-base leading-tight">{label}</span>{detail && <span className="block text-xs opacity-75 mt-1">{detail}</span>}</span>
      </button>
    ))}
  </div>;
}

interface HomeViewProps {
  onNavigate: (section: SectionId) => void;
  onSettings: () => void;
}
export function HomeView({ onNavigate, onSettings }: HomeViewProps) {
  return <section aria-label="الصفحة الرئيسية" className="space-y-4">
    <button type="button" onClick={() => onNavigate('quranHome')} className="w-full overflow-hidden rounded-2xl border-2 border-[#C8A24E]/80 bg-[#135D66] text-white text-right shadow-md cursor-pointer">
      <div className="relative">
        <img src="/src/assets/images/home_mushaf_mosque_1796735016064.jpg" alt="مصحف مفتوح على رحل" className="w-full h-40 sm:h-56 object-cover" />
        <div className="absolute top-2 left-2 flex max-w-[46%] flex-col items-center gap-1.5">
          <div className="rounded-full p-[3px] bg-[#C8A24E] shadow-lg w-[68px] h-[68px] sm:w-20 sm:h-20">
            <img src="/assets/aistudio/Screenshot_________________Gallery_0812a60d.jpg" alt="صورة الإمام" className="w-full h-full rounded-full object-cover" />
          </div>
          <span className="max-w-full rounded-lg border border-[#C8A24E]/80 bg-[#FBF6E8]/95 dark:bg-[#142B2E]/95 px-2 py-1 text-center font-display-ar font-bold text-[12px] sm:text-sm leading-snug text-[#675425] dark:text-[#E8D39B]">
            <span className="block">الإمام المهدي المنتظر</span>
            <span className="block">ناصر محمد اليماني</span>
          </span>
        </div>
        <div className="absolute top-2 right-2 flex max-w-[46%] flex-col items-center gap-1.5">
          <div className="rounded-full p-[3px] bg-[#C8A24E] shadow-lg w-[68px] h-[68px] sm:w-20 sm:h-20">
            <img src="/assets/caliph-portrait.webp" alt="الصورة المرفقة" className="w-full h-full rounded-full object-cover" />
          </div>
          <span className="max-w-full rounded-lg border border-[#C8A24E]/80 bg-[#FBF6E8]/95 dark:bg-[#142B2E]/95 px-2 py-1 text-center font-quran font-bold text-[14px] sm:text-base leading-snug text-[#675425] dark:text-[#E8D39B]">
            <span className="block">خليفة الله الناصر</span>
            <span className="block">لمحمد رسول الله</span>
          </span>
        </div>
      </div>
      <div className="flex items-center justify-between p-4"><span><span className="block font-display-ar text-xl font-bold">القرآن العظيم</span><span className="block text-sm opacity-90">القراءة والمصحف والتلاوات والحفظ</span></span><ArrowLeft size={20}/></div>
    </button>
    <ActionGrid actions={[
      {label:'البيان الحق للقرآن', icon:BookMarked, detail:'قراءة البيانات والبحث فيها', onClick:()=>onNavigate('bayan')},
      {label:'المنتدى', icon:MessagesSquare, detail:'أقسام المنتدى والمشاركات', onClick:()=>onNavigate('forum')},
      {label:'البحث', icon:Search, detail:'البحث في القرآن والبيان', onClick:()=>onNavigate('search')},
      {label:'الملاحظات', icon:NotebookPen, detail:'الملاحظات والتسجيلات والتذكيرات', onClick:()=>onNavigate('notes')},
      {label:'الذكاء الاصطناعي', icon:Sparkles, detail:'مساعد البحث في القرآن والبيان', onClick:()=>onNavigate('ai')},
      {label:'الإعدادات', icon:Settings, detail:'ضبط التطبيق وأقسامه', onClick:onSettings},
    ]}/>
  </section>;
}

interface QuranHomeProps extends HomeViewProps {
  onResume: () => void; onAudio: () => void; currentSurah: number;
  markers: VerseMarkers; onVerse: (surah: number, ayah: number) => void;
}
export function QuranHomeView({ onNavigate, onSettings, onResume, onAudio, currentSurah, markers, onVerse }: QuranHomeProps) {
  const [indexTab, setIndexTab] = useState<'surahs'|'ajza'|'ahzab'|'marks'|null>(null);
  return <section aria-label="رئيسية القرآن العظيم" className="space-y-3">
    <div className="overflow-hidden rounded-2xl border-2 border-[#C8A24E]/80 bg-[#FBF6E8] dark:bg-[#142B2E] shadow-sm">
      <div className="relative">
        <img src="/src/assets/images/home_mushaf_mosque_1796735016064.jpg" alt="مصحف مفتوح على رحل أمام مسجد" className="w-full h-44 sm:h-64 object-cover" />
        <div className="absolute top-2 left-2 rounded-full p-[3px] bg-[#C8A24E] shadow-lg w-[68px] h-[68px] sm:w-20 sm:h-20">
          <img src="/assets/aistudio/Screenshot_________________Gallery_0812a60d.jpg" alt="صورة الإمام" className="w-full h-full rounded-full object-cover" />
        </div>
        <div className="absolute top-2 right-2 rounded-full p-[3px] bg-[#C8A24E] shadow-lg w-[68px] h-[68px] sm:w-20 sm:h-20">
          <img src="/src/assets/images/home_mushaf_mosque_1796735016064.jpg" alt="صورة القرآن" className="w-full h-full rounded-full object-cover object-center" />
        </div>
      </div>
      <div className="text-center py-2 border-t border-[#C8A24E]/70">
        <h1 className="font-display-ar text-2xl sm:text-3xl font-bold text-[#135D66] dark:text-[#E8D39B]">القرآن العظيم</h1>
        <p className="font-display-ar text-lg sm:text-xl text-[#675425] dark:text-[#E8D39B]">الصراط المستقيم</p>
      </div>
    </div>
    <ActionGrid actions={[
      {label:'القرآن الرقمي', icon:BookOpen, detail:'نص إلكتروني · صفحة أو صفحتان', onClick:()=>onNavigate('quran')},
      {label:'المصحف الكريم', icon:BookMarked, detail:'كتاب مفتوح · صفحة أو صفحتان', onClick:()=>onNavigate('mushaf')},
      {label:'متابعة القراءة', icon:BookMarked, detail:'العودة إلى آخر موضع قراءة', onClick:onResume},
      {label:'البحث', icon:Search, detail:'البحث في القرآن والبيان', onClick:()=>onNavigate('search')},
      {label:'القرآن بالصوت', icon:Headphones, detail:'التلاوات والقراء والتنزيلات', onClick:onAudio},
      {label:'فهرس السور', icon:List, detail:'السور الـ١١٤ والانتقال إليها', onClick:()=>setIndexTab('surahs')},
      {label:'الأجزاء', icon:Layers, detail:'التنقل بين الأجزاء الثلاثين', onClick:()=>setIndexTab('ajza')},
      {label:'الأحزاب', icon:Bookmark, detail:'التنقل بين الأحزاب الستين', onClick:()=>setIndexTab('ahzab')},
      {label:'الحفظ والمراجعة والمفضلة', icon:Star, detail:'استعراض مواضع العلامات المحفوظة', onClick:()=>setIndexTab('marks')},
      {label:'الملاحظات والتسجيلات', icon:NotebookPen, detail:'الملاحظات والتسجيلات المرتبطة بالآيات', onClick:()=>onNavigate('notes')},
      {label:'الإعدادات', icon:Settings, detail:'ضبط إعدادات القرآن والمصحف والصوت', onClick:onSettings},
      {label:'مركز الحفظ والتسميع', icon:BookMarked, detail:'التدريب والحفظ ومراجعة الآيات', onClick:()=>onNavigate('hifz')},
    ]}/>
    {indexTab && <QuranIndexDrawer key={indexTab} initialTab={indexTab} modal open onClose={()=>setIndexTab(null)} currentSurah={currentSurah} markers={markers} onNavigate={onVerse}/>}
  </section>;
}
