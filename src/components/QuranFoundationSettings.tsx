import {useState} from 'react';
import {ExternalLink} from 'lucide-react';
export function QuranFoundationSettings(){
 const [status,setStatus]=useState('لم يُختبر الاتصال');const [busy,setBusy]=useState(false);const [reciters,setReciters]=useState<{id:number;name:string;style:string}[]>([]);
 async function check(){
  setBusy(true);setReciters([]);try{const res=await fetch('/api/quran-foundation/status',{cache:'no-store',signal:AbortSignal.timeout(8000)});if(!res.ok||!res.headers.get('content-type')?.includes('application/json'))throw Error('خادم الربط غير متاح في هذه المعاينة.');
  const x=await res.json();if(!x.configured){setStatus('خادم الربط موجود، لكن لم تُضبط بيانات الاعتماد.');return;}
  const response=await fetch('/api/quran-foundation/recitations',{cache:'no-store',signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('تعذر جلب فهرس القراء. تحقق من الصلاحيات والاتصال.');const result=await response.json();if(!Array.isArray(result.recitations))throw Error('استجابة غير صالحة.');setReciters(result.recitations);setStatus('تم جلب فهرس القراء من المصدر ('+result.recitations.length+').');
  }catch(e){setStatus(e instanceof Error?e.message:'تعذر الاتصال.');}finally{setBusy(false);}
 }
 return <details className="rounded-xl border border-[#C8A24E]/50 p-3 space-y-2"><summary className="font-bold cursor-pointer">خدمات القرآن المتصلة · Quran Foundation</summary><p className="text-sm">مصدر إضافي اختياري. لا يستبدل نص القرآن المحلي أو يتطلب اتصالًا للقراءة والتسميع اليدوي.</p><p role="status" className="text-sm">{status}</p><button className="noon-action w-full" disabled={busy} onClick={()=>void check()}>{busy?'جارٍ الفحص…':'فحص الربط وفهرس القراء'}</button>{reciters.length>0&&<ul className="max-h-52 overflow-auto text-sm">{reciters.map(r=><li className="py-1 border-b" key={r.id}>{r.name} {r.style}</li>)}</ul>}<a className="underline text-sm inline-flex gap-1 items-center" href="https://api-docs.quran.foundation/request-access/" target="_blank" rel="noreferrer">طلب صلاحية المطور <ExternalLink size={14}/></a></details>
}
