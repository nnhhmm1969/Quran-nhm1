import {useState} from 'react';
import {ExternalLink} from 'lucide-react';
import {SURAH_METADATA} from '../data/mushafMetadata';
export function QuranFoundationSettings(){
 const [chapter,setChapter]=useState(1);const [tajweedStatus,setTajweedStatus]=useState('');const [connected,setConnected]=useState(false);
 const [status,setStatus]=useState('لم يُختبر الاتصال');const [busy,setBusy]=useState(false);const [reciters,setReciters]=useState<{id:number;name:string;style:string}[]>([]);
 async function check(){
  setBusy(true);setReciters([]);setConnected(false);try{const res=await fetch('/api/quran-foundation/status',{cache:'no-store',signal:AbortSignal.timeout(8000)});if(!res.ok||!res.headers.get('content-type')?.includes('application/json'))throw Error('خادم الربط غير متاح في هذه المعاينة.');
  const x=await res.json();if(!x.configured){setStatus('خادم الربط موجود، لكن لم تُضبط بيانات الاعتماد.');return;}
  setConnected(true);
  const response=await fetch('/api/quran-foundation/recitations',{cache:'no-store',signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('تعذر جلب فهرس القراء. تحقق من الصلاحيات والاتصال.');const result=await response.json();if(!Array.isArray(result.recitations))throw Error('استجابة غير صالحة.');setReciters(result.recitations);setStatus('تم جلب فهرس القراء من المصدر ('+result.recitations.length+').');
  }catch(e){setStatus(e instanceof Error?e.message:'تعذر الاتصال.');}finally{setBusy(false);}
 }
 async function checkTajweed(){
   setBusy(true);setTajweedStatus('');try{const r=await fetch('/api/quran-foundation/tajweed/'+chapter,{signal:AbortSignal.timeout(20000),cache:'no-store'});if(!r.headers.get('content-type')?.includes('application/json'))throw Error('خادم الربط غير متاح.');const d=await r.json();if(!r.ok)throw Error(d.error??'تعذر التحقق.');setTajweedStatus('تطابق '+d.matched+' من '+d.total+' آية مع النص المعتمد. لا تُستخدم الألوان عند اختلاف الرسم أو التشكيل.');}catch(e){setTajweedStatus(e instanceof Error?e.message:'تعذر التحقق.');}finally{setBusy(false);}
 }
 return <details className="rounded-xl border border-[#C8A24E]/50 p-3 space-y-2"><summary className="font-bold cursor-pointer">خدمات القرآن المتصلة · Quran Foundation</summary><p className="text-sm">مصدر إضافي اختياري. لا يستبدل نص القرآن المحلي أو يتطلب اتصالًا للقراءة والتسميع اليدوي.</p><p role="status" className="text-sm">{status}</p><button className="noon-action w-full" disabled={busy} onClick={()=>void check()}>{busy?'جارٍ الفحص…':'فحص الربط وفهرس القراء'}</button>{reciters.length>0&&<ul className="max-h-52 overflow-auto text-sm">{reciters.map(r=><li className="py-1 border-b" key={r.id}>{r.name} {r.style}</li>)}</ul>}{connected&&<div className="border rounded-lg p-2 space-y-2"><label className="block">فحص توافق التجويد الملوّن مع النص المعتمد<select className="noon-action w-full" value={chapter} onChange={e=>setChapter(+e.target.value)}>{SURAH_METADATA.map(s=><option key={s.number} value={s.number}>{s.name}</option>)}</select></label><button className="noon-action w-full" disabled={busy} onClick={()=>void checkTajweed()}>فحص السورة من المصدر</button>{tajweedStatus&&<p role="status" className="text-sm">{tajweedStatus}</p>}</div>}<a className="underline text-sm inline-flex gap-1 items-center" href="https://api-docs.quran.foundation/request-access/" target="_blank" rel="noreferrer">طلب صلاحية المطور <ExternalLink size={14}/></a></details>
}
