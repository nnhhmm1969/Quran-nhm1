import {ReadingSizeControl} from './ReadingSizeControl';
import {useState} from 'react';
import type {AppSettings,FontScope,FontChoice,FontPreferences} from '../types';
const labels:Record<FontScope,string>={home:'واجهة التطبيق',quran:'القرآن الرقمي',mushaf:'المصحف الكريم',bayan:'نصوص البيانات',forum:'المنتدى',notes:'الملاحظات'};
const names:Record<FontChoice,string>={sindhi:'نسخ سندي – خطك الرسمي',messiri:'المسيري',system:'خط النظام',amiri:'أميري قرآن',noto:'نسخ عربي',original:'تنسيق المصدر'};
export function FontSettings({settings,onUpdate}:{settings:AppSettings;onUpdate:(p:Partial<AppSettings>)=>void}){
 const [scope,setScope]=useState<FontScope>('home');
 const prefs=settings.typography?.[scope]??{};
 const Quran=scope==='quran'||scope==='mushaf',Bayan=scope==='bayan',ui=!Quran&&!Bayan;
 const choices:FontChoice[]=Quran?['amiri','noto']:Bayan?['original','noto']:['sindhi','messiri','system'];
 const patch=(p:FontPreferences)=>onUpdate({typography:{...settings.typography,[scope]:{...prefs,...p}}});
 const reset=()=>onUpdate({typography:{...settings.typography,[scope]:{}}});
 const field='w-full min-h-11 rounded-xl p-2 border border-[#C8A24E]/60 bg-white/70 dark:bg-[#142B2E]';
 const family=prefs.family??(Quran?'amiri':Bayan?'original':'sindhi');
 const fonts:Record<FontChoice,string>={sindhi:'KFGQPC Sindhi Naskh',messiri:'El Messiri',system:'Tahoma,Arial',amiri:'Amiri Quran',noto:'BayanNaskh',original:'BayanNaskh'};
 return <div className="space-y-3">
 <label className="block">القسم<select className={field} value={scope} onChange={e=>setScope(e.target.value as FontScope)}>{Object.entries(labels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
 <label className="block">نوع الخط<select className={field} value={family} onChange={e=>patch({family:e.target.value as FontChoice})}>{choices.map(f=><option value={f} key={f}>{names[f]}</option>)}</select></label>
 <div className="rounded-xl p-3 border border-[#C8A24E]/60" style={{fontFamily:ui?'"QK Arabic Numerals",'+fonts[family]:fonts[family],fontSize:ui?(prefs.size??settings.uiFontSize):Bayan?settings.bayanFontSize:settings.fontSize,fontWeight:prefs.weight??700,lineHeight:prefs.lineHeight??1.6,color:ui?prefs.color:undefined}}><div>متابعة القراءة{ui&&<> · ٢٠٠٧</>}</div><small style={{fontFamily:'El Messiri',fontWeight:400}}>العودة إلى آخر موضع قراءة</small></div>
 {ui&&<><label>حجم الخط: {prefs.size??settings.uiFontSize}<input className="block w-full" type="range" min="14" max="22" value={prefs.size??settings.uiFontSize} onChange={e=>patch({size:+e.target.value})}/></label>{family!=='sindhi'&&<label>سماكة العناوين: {prefs.weight??700}<input className="block w-full" type="range" min="400" max="900" step="100" value={prefs.weight??700} onChange={e=>patch({weight:+e.target.value})}/></label>}<label className="flex justify-between">لون عناصر الواجهة<input type="color" value={prefs.color??'#1A292B'} onChange={e=>patch({color:e.target.value})}/></label></>}
 {Bayan&&<><label>حجم الخط الأساسي: {settings.bayanFontSize}<input className="block w-full" type="range" min="12" max="24" value={settings.bayanFontSize} onChange={e=>onUpdate({bayanFontSize:+e.target.value})}/></label><p className="text-xs">يمكن أيضًا تغيير الحجم بأصبعين أثناء القراءة. ألوان النص الأصلي لا تتغير.</p></>}
 {Quran&&<><ReadingSizeControl size={scope==='mushaf'?settings.mushafFontSize:settings.fontSize} label="حجم النص" min={scope==='mushaf'?1.6:1} max={scope==='mushaf'?96:144} step={.25} slider onChange={size=>onUpdate(scope==='mushaf'?{mushafFontSize:size,autoFit:false}:{fontSize:size,autoFit:false})}/><label>سماكة النص والأرقام<input className="block w-full" type="range" min="-2" max="3" value={settings.quranWeight??0} onChange={e=>onUpdate({quranWeight:+e.target.value})}/></label></>}
 <label>تباعد السطور: {prefs.lineHeight??(Quran?(scope==='mushaf'?1.63:1.9):Bayan?1.85:1.5)}<input className="block w-full" type="range" min="1.3" max="2.5" step=".05" value={prefs.lineHeight??(Quran?(scope==='mushaf'?1.63:1.9):Bayan?1.85:1.5)} onChange={e=>patch({lineHeight:+e.target.value})}/></label>
 <button className="noon-action w-full" onClick={reset}>استعادة خط هذا القسم</button>
 </div>
}
