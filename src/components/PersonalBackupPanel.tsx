import {useRef,useState} from 'react';
import {Download,Upload,LockKeyhole} from 'lucide-react';
import {decryptPersonalBackup,encryptPersonalBackup,MAX_BACKUP_FILE,type PersonalBackup} from '../utils/personalBackup';

export function PersonalBackupPanel({getData,onRestore}:{getData:()=>PersonalBackup;onRestore:(data:PersonalBackup)=>Promise<void>}){
 const [password,setPassword]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[pending,setPending]=useState<PersonalBackup|null>(null);
 const input=useRef<HTMLInputElement>(null);
 async function save(){
  setBusy(true);setNotice('');try{const bytes=await encryptPersonalBackup(getData(),password);const url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));const a=document.createElement('a');a.href=url;a.download='quran-noon-personal.qkb';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),15000);setPassword('');setNotice('جُهز ملف النسخة المشفرة للتنزيل. احتفظ بعبارة المرور لنقله إلى جهازك الآخر.');}catch(e){setNotice(e instanceof Error?e.message:'تعذر إنشاء النسخة.');}finally{setBusy(false);}
 }
 async function read(file:File){
  setBusy(true);setNotice('');setPending(null);try{if(file.size>MAX_BACKUP_FILE)throw Error('ملف النسخة أكبر من الحد المسموح.');const next=await decryptPersonalBackup(new Uint8Array(await file.arrayBuffer()),password);setPending(next);setNotice('تم التحقق من النسخة. لم تُدمج البيانات بعد.');}catch(e){setNotice(e instanceof Error?e.message:'تعذر قراءة الملف.');}finally{setBusy(false);if(input.current)input.current.value='';}
 }
 async function restore(){
  if(!pending)return;setBusy(true);try{await onRestore(pending);setPending(null);setPassword('');setNotice('تم دمج البيانات مع بيانات هذا الجهاز مع الإبقاء على السجلات الموجودة.');}catch(e){setNotice(e instanceof Error?e.message:'تعذر حفظ البيانات؛ تحقق من مساحة الجهاز.');}finally{setBusy(false);}
 }
 return <div className="space-y-3">
  <p className="text-sm flex items-start gap-2"><LockKeyhole size={18} className="shrink-0"/> انقل الملاحظات والتسجيلات الشخصية وعلامات الآيات وتقدّم الحفظ بملف مشفّر، دون حساب أو خادم. لا تُنسخ التلاوات الكبيرة أو ملفات القرآن والبيان.</p>
  <label className="block text-sm">عبارة مرور النسخة<input aria-label="عبارة مرور النسخة" autoComplete="off" type="password" value={password} onChange={e=>{setPassword(e.target.value);setPending(null);}} maxLength={256} className="w-full noon-action mt-1 text-right" placeholder="8 أحرف على الأقل"/></label>
  <button className="noon-action w-full flex justify-center items-center gap-2" disabled={busy||password.length<8} onClick={()=>void save()}><Download size={17}/> تنزيل نسخة شخصية مشفّرة</button>
  <input ref={input} type="file" accept=".qkb,application/octet-stream" className="sr-only" aria-label="اختر ملف النسخة المشفرة" onChange={e=>{const f=e.target.files?.[0];if(f)void read(f);}}/>
  <button className="noon-action w-full flex justify-center items-center gap-2" disabled={busy||password.length<8} onClick={()=>input.current?.click()}><Upload size={17}/> قراءة نسخة من جهاز آخر</button>
  {pending&&<div className="border rounded-lg p-3 space-y-2"><p>النسخة تحتوي {pending.notes.length} ملاحظة أو تسجيلًا و{Object.keys(pending.hifz.entries).length} آية مُقيّمة. عند التعارض يُحافظ على بيانات هذا الجهاز.</p><button className="noon-action w-full" disabled={busy} onClick={()=>void restore()}>دمج الآن</button><button className="noon-action w-full" onClick={()=>setPending(null)}>إلغاء</button></div>}
  {busy&&<p role="status">جارٍ معالجة النسخة محليًا…</p>}{notice&&<p role="status" className="text-sm">{notice}</p>}
 </div>;
}
