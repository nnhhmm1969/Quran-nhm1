import {rankSmart} from '../utils/smartTextSearch';
import {useBackLayer} from '../utils/backNavigation';
import { useState, type FormEvent } from 'react';
import { MessageCircle, MessagesSquare, Send, Users, ExternalLink, Home, BookOpen, Activity, Clock, List, Bookmark, Languages, Building2, Settings, Globe, Search, X, Plus, RotateCw } from 'lucide-react';

type Reply = { id: string; author: string; text: string; time: string };
type Post = {
  id: string;
  branch: string;
  title: string;
  text: string;
  author: string;
  time: string;
  replies: Reply[];
};

const branches = ['الكل', 'القرآن والتدبر', 'البيان', 'السيرة', 'الفقه', 'الأسرة', 'المجتمع'];
const initialPosts: Post[] = [
  {
    id: 'sample-1',
    branch: 'القرآن والتدبر',
    title: 'كيف نجعل التدبر جزءًا من وردنا اليومي؟',
    text: 'أحاول أن أخصص وقتًا قصيرًا للتدبر بعد القراءة. ما الطرق التي ساعدتكم على الاستمرار؟',
    author: 'أم محمد',
    time: 'منذ ساعة',
    replies: [
      { id: 'reply-1', author: 'نور', text: 'أختار آية واحدة وأكتب معنى أو فائدة تعلمتها منها.', time: 'قبل ٣٠ دقيقة' },
      { id: 'reply-2', author: 'عبدالله', text: 'الاستمرار على القليل مع وقت ثابت كان أنفع لي.', time: 'قبل ١٠ دقائق' },
    ],
  },
  {
    id: 'sample-2',
    branch: 'السيرة',
    title: 'مصادر موثوقة للتعرف على السيرة النبوية',
    text: 'أبحث عن خطة قراءة مناسبة للمبتدئين، مع مراعاة التثبت من الروايات.',
    author: 'عبدالله',
    time: 'منذ ٣ ساعات',
    replies: [],
  },
  {
    id: 'sample-3',
    branch: 'المجتمع',
    title: 'اقتراح ورد جماعي لهذا الأسبوع',
    text: 'ما رأيكم أن نختار مقدارًا يسيرًا ونشجع بعضنا على المواظبة؟',
    author: 'نور الهدى',
    time: 'أمس',
    replies: [],
  },
];
const storageKey = 'al-bushra-forum-posts-v1';

function readPosts(): Post[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) || 'null');
    return Array.isArray(saved) && saved.length > 0 ? saved as Post[] : initialPosts;
  } catch {
    return initialPosts;
  }
}

function ForumDevelopment({oldestFirst=false}:{oldestFirst?:boolean}) {
  const [posts, setPosts] = useState(readPosts);
  const [filter, setFilter] = useState('الكل');
  const [forumQuery,setForumQuery]=useState('');
  const [postBranch, setPostBranch] = useState('القرآن والتدبر');
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const visible = rankSmart(posts.filter((post) => filter === 'الكل' || post.branch === filter),forumQuery,p=>p.title+' '+p.text+' '+p.author+' '+p.branch); if(oldestFirst)visible.reverse();

  function persist(next: Post[]) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setPosts(next);
      setError('');
      return true;
    } catch {
      setError('تعذر حفظ التغيير على هذا الجهاز. تحقق من مساحة التخزين في المتصفح.');
      return false;
    }
  }

  function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    const cleanText = text.trim();
    if (!cleanTitle || !cleanText) return;
    const post: Post = {
      id: `post-${Date.now()}`,
      branch: postBranch,
      title: cleanTitle,
      text: cleanText,
      author: 'عضو جديد',
      time: 'الآن',
      replies: [],
    };
    if (persist([post, ...posts])) {
      setTitle('');
      setText('');
      setFilter('الكل');
    }
  }

  function reply(event: FormEvent<HTMLFormElement>, post: Post) {
    event.preventDefault();
    const cleanText = (replyDrafts[post.id] || '').trim();
    if (!cleanText) return;
    const updated = {
      ...post,
      replies: [...post.replies, {
        id: `reply-${Date.now()}`,
        author: 'عضو جديد',
        text: cleanText,
        time: 'الآن',
      }],
    };
    const next = posts.map((item) => item.id === post.id ? updated : item);
    if (persist(next)) setReplyDrafts((current) => ({ ...current, [post.id]: '' }));
  }

  return (
    <section aria-label="منتديات البشرى الإسلامية" className="forum-development space-y-5"><input type="search" aria-label="البحث في المنتدى المحلي" value={forumQuery} onChange={e=>setForumQuery(e.target.value)} className="bayan-input"/>{forumQuery&&<p>{visible.length} نتيجة</p>}
      <div className="rounded-3xl bg-gradient-to-l from-[#135D66] via-[#1B7580] to-[#C8A24E] p-[2px] shadow-md">
        <div className="rounded-[22px] bg-[#FBF6E8] dark:bg-[#132427] px-5 py-6 sm:px-7">
          <div className="flex items-start gap-4">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#D7ECEE] text-[#135D66] dark:bg-[#17484F] dark:text-[#8CE0E8]">
              <MessagesSquare className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display-ar text-2xl font-bold sm:text-3xl">منتديات البشرى الإسلامية</h1>
              <p className="mt-1 text-sm text-[#4F6264] dark:text-[#A3B8BA]">
                مساحة للحوار النافع حول القرآن والبيان والسيرة وشؤون المجتمع.
              </p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-3 text-xs text-[#135D66] dark:text-[#8CE0E8]">
            <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4" /> نقاشات وفروع متعددة</span>
            <span>المشاركات محفوظة محليًا في هذا المتصفح</span>
          </div>
        </div>
      </div>

      <form onSubmit={publish} className="space-y-3 rounded-2xl border border-[#C8A24E]/70 bg-[#FAF3E1] p-4 dark:bg-[#132427] sm:p-5">
        <h2 className="font-display-ar text-xl font-bold">اكتب موضوعًا جديدًا</h2>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_190px]">
          <input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="عنوان الموضوع" className="min-h-12 rounded-xl border border-[#C8A24E]/60 bg-white/80 px-4 outline-none focus:ring-2 focus:ring-[#278A96] dark:bg-[#0D1A1C]" />
          <select value={postBranch} onChange={(event) => setPostBranch(event.target.value)} aria-label="اختر فرع المنتدى" className="min-h-12 rounded-xl border border-[#C8A24E]/60 bg-white/80 px-4 dark:bg-[#0D1A1C]">
            {branches.filter((item) => item !== 'الكل').map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>
        <textarea required maxLength={2000} value={text} onChange={(event) => setText(event.target.value)} placeholder="شاركنا فكرتك باحترام..." rows={3} className="w-full resize-y rounded-xl border border-[#C8A24E]/60 bg-white/80 p-4 outline-none focus:ring-2 focus:ring-[#278A96] dark:bg-[#0D1A1C]" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#6C7775] dark:text-[#A3B8BA]">يرجى التثبت من المعلومات واحترام آداب الحوار.</p>
          <button type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#135D66] px-5 font-semibold text-white hover:bg-[#0E4A52]">
            <Send className="h-4 w-4" /> نشر الموضوع
          </button>
        </div>
        {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
      </form>

      <div className="flex gap-2 overflow-x-auto pb-1" aria-label="فروع المنتدى">
        {branches.map((item) => (
          <button type="button" key={item} onClick={() => setFilter(item)} aria-pressed={filter === item} className={`shrink-0 rounded-full border px-4 py-2 text-sm transition-colors ${filter === item ? 'border-[#135D66] bg-[#135D66] text-white' : 'border-[#C8A24E]/65 bg-[#FBF6E8] dark:bg-[#14292C] hover:bg-[#D7ECEE] dark:hover:bg-[#17484F]'}`}>
            {item}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {visible.map((post) => (
          <article key={post.id} className="rounded-2xl border border-[#C8A24E]/55 bg-[#FBF6E8] p-4 dark:bg-[#132427] sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-[#D7ECEE] px-3 py-1 text-xs font-semibold text-[#135D66] dark:bg-[#17484F] dark:text-[#A3E5EB]">{post.branch}</span>
              <span className="text-xs text-[#6C7775] dark:text-[#A3B8BA]">{post.author} · {post.time}</span>
            </div>
            <h3 className="mt-3 font-display-ar text-xl font-bold">{post.title}</h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-[#36494A] dark:text-[#D3DFDF]">{post.text}</p>
            <button type="button" onClick={() => setExpanded(expanded === post.id ? null : post.id)} className="mt-4 inline-flex items-center gap-2 rounded-lg px-2 py-1 text-sm font-semibold text-[#135D66] dark:text-[#80D4DE]">
              <MessageCircle className="h-4 w-4" /> {post.replies.length ? `${post.replies.length} ردود` : 'أضف ردًا'}
            </button>
            {expanded === post.id && (
              <div className="mt-3 space-y-3 border-t border-[#C8A24E]/35 pt-3">
                {post.replies.map((item) => (
                  <div key={item.id} className="rounded-xl bg-[#F3E9D2] px-3 py-2 dark:bg-[#102124]">
                    <p className="text-sm leading-6">{item.text}</p>
                    <p className="mt-1 text-xs text-[#6C7775] dark:text-[#A3B8BA]">{item.author} · {item.time}</p>
                  </div>
                ))}
                <form onSubmit={(event) => reply(event, post)} className="flex gap-2">
                  <input value={replyDrafts[post.id] || ''} onChange={(event) => setReplyDrafts((current) => ({ ...current, [post.id]: event.target.value }))} maxLength={1000} placeholder="اكتب ردًا..." aria-label={`رد على ${post.title}`} className="min-h-11 min-w-0 flex-1 rounded-xl border border-[#C8A24E]/60 bg-white/80 px-3 dark:bg-[#0D1A1C]" />
                  <button type="submit" aria-label="إرسال الرد" className="grid w-11 shrink-0 place-items-center rounded-xl bg-[#135D66] text-white"><Send className="h-4 w-4" /></button>
                </form>
              </div>
            )}
          </article>
        ))}
        {visible.length === 0 && <p className="rounded-2xl border border-dashed border-[#C8A24E] p-8 text-center text-[#6C7775] dark:text-[#A3B8BA]">لا توجد مواضيع في هذا الفرع بعد. كن أول من يشارك.</p>}
      </div>
    </section>
  );
}


const forumIcons=[Home,BookOpen,Activity,MessagesSquare,Clock,List,MessageCircle,Bookmark,Languages];
const forumLinks = [
 ['المنتدى الرئيسي','https://nasser-alyamani.org/'],['قسم البيانات','https://nasser-alyamani.org/forumdisplay.php?f=33'],
 ['تيار النشاط','https://nasser-alyamani.org/activity.php'],['المشاركات الجديدة','https://nasser-alyamani.org/search.php?contenttype=vBForum_Post&do=getnew'],
 ['مشاركات اليوم','https://nasser-alyamani.org/search.php?contenttype=vBForum_Post&do=getdaily'],['المواضيع','https://nasser-alyamani.org/search.php?contenttype=vBForum_Thread&do=finduser&starteronly=1&userid=4'],
 ['المشاركات','https://nasser-alyamani.org/search.php?contenttype=vBForum_Post&do=finduser&showposts=1&userid=4'],['قسم البيعة','https://nasser-alyamani.org/forumdisplay.php?28='],['أقسام الترجمة','https://nasser-alyamani.org/forumdisplay.php?19=']
];
export function ForumView({oldestFirst=false,onOfflineBayan}:{oldestFirst?:boolean;onOfflineBayan:()=>void}){
 const [development,setDevelopment]=useState(false);
 const [tabs,setTabs]=useState<{id:string;label:string;url:string}[]>([]),[active,setActive]=useState(''),[embedded,setEmbedded]=useState(false),[webQuery,setWebQuery]=useState(''),[reload,setReload]=useState(0);
 const current=tabs.find(t=>t.id===active);
 function openWindow(label:string,url:string){
  const old=tabs.find(t=>t.url===url);const id=old?.id??crypto.randomUUID();
  if(!old)setTabs(v=>[...v,{id,label,url}]);setActive(id);setEmbedded(false);
  const next={...saved,[url]:new Date().toISOString()};setSaved(next);try{localStorage.setItem('qk_forum_recent',JSON.stringify(next))}catch{}
 }
 function closeWindow(id:string){const remaining=tabs.filter(t=>t.id!==id);setTabs(remaining);if(active===id){setActive(remaining.at(-1)?.id??'');setEmbedded(false)}}
 useBackLayer(!!current,45,()=>closeWindow(active));
 useBackLayer(development,40,()=>setDevelopment(false));
 const [saved,setSaved]=useState<Record<string,string>>(()=>{try{return JSON.parse(localStorage.getItem('qk_forum_recent')||'{}')}catch{return {}}});
 if(development)return <section className="forum-actions space-y-3"><button className="noon-action" onClick={()=>setDevelopment(false)}>رجوع إلى المنتدى</button><ForumDevelopment oldestFirst={oldestFirst}/></section>;
 return <section aria-label="المنتدى" className="forum-screen"><div className="forum-cover-wrap"><img src="/assets/forum-cover.webp" alt="غلاف المنتدى المرفق" width={1536} height={459} className="forum-cover" /></div>
 <div className="forum-actions space-y-3">
 <section className="forum-browser-shell" aria-label="نوافذ المواقع">
  <div className="forum-browser-launch"><button className="noon-action" onClick={()=>openWindow('فيسبوك','https://www.facebook.com/')}><Globe size={18}/>فيسبوك</button><button className="noon-action" onClick={()=>openWindow('غوغل','https://www.google.com/')}><Search size={18}/>غوغل</button><button className="noon-action" onClick={()=>openWindow('المنتدى الرئيسي',forumLinks[0][1])}><BookOpen size={18}/>المنتدى</button></div>
  <form className="flex gap-2" onSubmit={e=>{e.preventDefault();if(webQuery.trim())openWindow('بحث: '+webQuery.trim(),'https://www.google.com/search?q='+encodeURIComponent(webQuery.trim()))}}><input type="search" className="bayan-input min-w-0 flex-1" aria-label="بحث غوغل" placeholder="ابحث في الويب" value={webQuery} onChange={e=>setWebQuery(e.target.value)}/><button className="noon-action" type="submit" aria-label="تنفيذ بحث غوغل" disabled={!webQuery.trim()}><Search size={18}/></button></form>
  {!!tabs.length&&<div className="forum-browser-tabs" role="tablist">{tabs.map(t=><div className={'forum-browser-tab '+(active===t.id?'is-active':'')} key={t.id}><button role="tab" aria-selected={active===t.id} onClick={()=>{setActive(t.id);setEmbedded(false)}}>{t.label}</button><button aria-label={'إغلاق نافذة '+t.label} onClick={()=>closeWindow(t.id)}><X size={14}/></button></div>)}</div>}
  {current&&<div className="space-y-2" role="tabpanel"><div className="forum-browser-address" dir="ltr">{current.url}</div><div className="flex flex-wrap gap-2"><a className="noon-action flex items-center gap-1" href={current.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={16}/>فتح الموقع في المتصفح</a><button className="noon-action" onClick={()=>setEmbedded(v=>!v)}>{embedded?'إخفاء المعاينة':'معاينة داخل النافذة'}</button>{embedded&&<button className="noon-action" aria-label="تحديث النافذة" onClick={()=>setReload(x=>x+1)}><RotateCw size={16}/></button>}</div><p className="text-xs">المواقع الخارجية قد تمنع العرض داخل التطبيقات أو تطلب تسجيل الدخول. افتح الموقع في المتصفح إذا لم تظهر المعاينة. لا يطلب تطبيق القرآن حسابًا.</p>{embedded&&<iframe key={current.id+reload} title={'معاينة '+current.label} src={current.url} sandbox="allow-scripts allow-same-origin allow-forms allow-popups" referrerPolicy="no-referrer" className="forum-browser-frame"/>}</div>}
 </section>
 <div className="forum-option-grid">{forumLinks.map(([label,url],i)=>{const Icon=forumIcons[i]??Building2;return <button type="button" key={url} onClick={()=>openWindow(label,url)} className="noon-action forum-link-pill"><Icon className="forum-option-icon" size={29} aria-hidden="true"/><span>{label}</span><ExternalLink size={15} aria-hidden="true" className="forum-external"/></button>})}</div>
 <button className="noon-action forum-link-pill forum-development-entry" onClick={()=>setDevelopment(true)}><Settings size={25}/>تطوير منتدانا</button>
 <details className="forum-recent rounded-xl border border-[#C8A24E]/50 p-3"><summary>آخر الصفحات المفتوحة</summary>{Object.keys(saved).length===0?<p>لم تفتح صفحات بعد.</p>:forumLinks.filter(([,url])=>saved[url]).sort((a,b)=>saved[b[1]].localeCompare(saved[a[1]])).map(([label,url])=><a className="block underline p-2" href={url} target="_blank" rel="noreferrer" key={url}>{label} · {new Date(saved[url]).toLocaleString('ar-SA')}</a>)}<p className="text-sm opacity-75">تُحفظ الروابط محليًا، أما محتوى صفحات المنتدى الخارجية فيعتمد على ذاكرة المتصفح والاتصال.</p><button className="noon-action mt-2" onClick={onOfflineBayan}>قراءة البيان المحمّل دون إنترنت</button></details>
 </div></section>;
}
