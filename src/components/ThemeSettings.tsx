import { useState } from 'react';
import type { AppSettings, SettingsScope, ThemeColors } from '../types';
import { FORUM_THEME } from '../data/forumTheme';
import { ColorPickerModal } from './ColorPickerModal';

type ColorField=[keyof ThemeColors,string,string];
const appearance:ColorField[]=[
  ['text','لون خط الواجهة','#1a292b'],['background','خلفية التطبيق','#f6efe0'],['surface','خلفية القوائم','#fbf6e8'],['options','خلفية الخيارات والأزرار','#65bdf4'],['accent','لون الأيقونات والخيارات','#135d66'],['border','لون الحدود','#c8a24e']
];
const quranColors:ColorField[]=[
  ['quran','لون النص القرآني','#1a292b'],['divine','لون أسماء الله','#9b3242'],['written','تظليل الملاحظة الكتابية','#43b86b'],['voice','تظليل التسجيل الصوتي','#4199e4'],['both','تظليل الملاحظة والتسجيل','#24bcb0'],['verseMarker','لون علامات الآيات','#26757c'],['selectionHandle','لون مؤشري تحديد النص','#135d66'],['selectionHighlight','لون تظليل النص المحدد','#8ecad1']
];
const paperColors:ColorField[]=[
  ['paper','لون ورقة المصحف','#fff8e7'],['ornament','لون نقش إطار المصحف','#247ba3'],['ornamentDetail','لون تفاصيل النقش','#39768e'],['surahPanel','لون لوحة اسم السورة','#fff7df']
];

export function ThemeSettings({scope,settings,onUpdate}:{scope:SettingsScope;settings:AppSettings;onUpdate:(p:Partial<AppSettings>)=>void}){
 const general=scope==='home';
 const local=settings.sectionColors?.[scope]??{};
 const parent=['quran','mushaf','audio','hifz'].includes(scope)?settings.sectionColors?.quranHome??{}:{};
 const global=settings.themeColors??{};
 const [selected,setSelected]=useState<ColorField|null>(null);
 const value=([key,,fallback]:ColorField)=> (general?global[key]:local[key]??parent[key]??global[key])??(key==='quran'?settings.fontColor:key==='divine'?settings.divineColor:scope==='forum'?(FORUM_THEME[key]??fallback):fallback);
 const change=(key:keyof ThemeColors,color:string)=>{
  if(general){
   const sections={...settings.sectionColors};
   for(const k of Object.keys(sections) as SettingsScope[]){const next={...sections[k]};delete next[key];sections[k]=next;}
   onUpdate({themeColors:{...global,[key]:color},sectionColors:sections});
  }else onUpdate({sectionColors:{...settings.sectionColors,[scope]:{...local,[key]:color}}});
 };
 const group=(title:string,fields:ColorField[])=> <div className="space-y-1"><h4 className="font-semibold text-sm border-b border-[#C8A24E]/30 pb-1">{title}</h4>
  {fields.map(field=><button key={field[0]} type="button" onClick={()=>setSelected(field)} className="w-full flex items-center justify-between gap-3 min-h-11 text-right text-sm"><span>{field[1]}</span><span aria-hidden="true" className="w-10 h-8 rounded-md border border-[#C8A24E]/70" style={{backgroundColor:value(field)}}/></button>)}</div>;
 return <>
  <details className="rounded-xl border border-[#C8A24E]/50 p-3">
   <summary className="font-bold cursor-pointer min-h-8">التحكم بالألوان {general?'العامة':'لهذا القسم'}</summary>
   <div className="space-y-4 mt-3">
    {group('ألوان الواجهة',appearance)}
    {(general||['quranHome','quran','mushaf','hifz'].includes(scope))&&group('النص والعلامات',quranColors)}
    {(general||['quranHome','mushaf'].includes(scope))&&group('ورقة المصحف والنقوش',paperColors)}
    <button type="button" className="noon-action w-full" onClick={()=>general?onUpdate({themeColors:{},sectionColors:{},fontColor:'#1A292B',divineColor:'#9b3242'}):onUpdate({sectionColors:{...settings.sectionColors,[scope]:{}}})}>{general?'استعادة جميع الألوان الافتراضية':'استخدام الألوان العامة'}</button>
   </div>
  </details>
  {selected&&<ColorPickerModal open initialColor={value(selected)} onConfirm={color=>{change(selected[0],color);setSelected(null);}} onCancel={()=>setSelected(null)}/>}
 </>;
}
