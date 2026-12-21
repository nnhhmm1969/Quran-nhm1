import type { AppSettings, SectionId, ThemeColors } from '../types';
const fields:[keyof ThemeColors,string,string][]=[
  ['text','لون خط الواجهة','#1a292b'],['background','خلفية التطبيق','#f6efe0'],['surface','خلفية القوائم والأزرار','#fbf6e8'],['accent','لون الأيقونات والخيارات','#135d66'],['border','لون الحدود','#c8a24e'],['quran','لون النص القرآني','#1a292b'],['divine','لون أسماء الله','#9b3242'],['written','تظليل الملاحظة الكتابية','#43b86b'],['voice','تظليل التسجيل الصوتي','#4199e4'],['both','تظليل الملاحظة والتسجيل','#24bcb0'],['paper','لون ورقة المصحف','#fff8e7'],['ornament','لون نقش إطار المصحف','#15777c'],['ornamentDetail','لون تفاصيل النقش','#c4a052'],['surahPanel','لون لوحة اسم السورة','#fff7df'],['verseMarker','لون علامات الآيات','#26757c']
];
export function ThemeSettings({scope,settings,onUpdate}:{scope:SectionId;settings:AppSettings;onUpdate:(p:Partial<AppSettings>)=>void}){
  const general=scope==='home';const local=settings.sectionColors?.[scope]??{};const global=settings.themeColors??{};
  const change=(key:keyof ThemeColors,value:string)=>{
    if(general){const sections={...settings.sectionColors};for(const k of Object.keys(sections) as SectionId[]){const next={...sections[k]};delete next[key];sections[k]=next;}onUpdate({themeColors:{...global,[key]:value},sectionColors:sections});}
    else onUpdate({sectionColors:{...settings.sectionColors,[scope]:{...local,[key]:value}}});
  };
  return <details className="rounded-xl border border-[#C8A24E]/50 p-3"><summary className="font-bold cursor-pointer">التحكم بالألوان {general?'العامة':'لهذا القسم'}</summary><p className="text-sm my-2">{general?'تغيير اللون هنا يطبّقه على جميع الأقسام.':'يمكن تخصيص الألوان هنا أو الرجوع إلى اللون العام.'}</p><div className="grid gap-2">
  {fields.filter(([key])=>general||scope==='quranHome'||scope==='mushaf'||!['paper','ornament','ornamentDetail','surahPanel','verseMarker'].includes(key)).map(([key,label,fallback])=><label key={key} className="flex items-center justify-between gap-3 text-sm">{label}<input aria-label={label} type="color" value={(general?global[key]:local[key]??global[key])??fallback} onChange={e=>change(key,e.target.value)} className="h-8 w-14"/></label>)}
  <button type="button" className="noon-action" onClick={()=>general?onUpdate({themeColors:{},sectionColors:{}}):onUpdate({sectionColors:{...settings.sectionColors,[scope]:{}}})}>{general?'استعادة جميع الألوان الافتراضية':'استخدام الألوان العامة'}</button></div></details>;
}
