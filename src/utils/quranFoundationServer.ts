import {getSurahMeta} from '../data/mushafMetadata';
import {parseTajweedSource,type TajweedSegment} from './tajweedSource';
/** Server-only Quran Foundation Content API; no user keys, text replacement, or client secrets in the UI. */
type Env=Record<string,string|undefined>;
type Fetch=typeof fetch;
export function createQuranFoundation(env:Env,request:Fetch=fetch){
 const id=env.QF_CLIENT_ID,secret=env.QF_CLIENT_SECRET;
 const production=env.QF_ENV==='production';
 const auth=production?'https://oauth2.quran.foundation':'https://prelive-oauth2.quran.foundation';
 const api=production?'https://apis.quran.foundation/content/api/v4':'https://apis-prelive.quran.foundation/content/api/v4';
 const scope=env.QF_SCOPE==='content'?'content':'content.quran.read content.audio.read content.metadata.read';
 let token:{value:string;expires:number}|undefined;let pending:Promise<string>|undefined;
 const configured=!!id&&!!secret&&(!env.QF_ENV||['prelive','production'].includes(env.QF_ENV));
 async function access():Promise<string>{
  if(!configured)throw Error('Quran Foundation not configured');
  if(token&&token.expires>Date.now()+60000)return token.value;
  if(pending)return pending;
  pending=(async()=>{const res=await request(auth+'/oauth2/token',{method:'POST',headers:{Authorization:'Basic '+Buffer.from(id+':'+secret).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'client_credentials',scope}),signal:AbortSignal.timeout(12000),redirect:'error'});if(!res.ok)throw Error('Authentication unavailable');const x=await res.json();if(typeof x.access_token!=='string'||!x.access_token||!Number.isFinite(Number(x.expires_in))||Number(x.expires_in)<=0)throw Error('Invalid authentication response');token={value:x.access_token,expires:Date.now()+Number(x.expires_in)*1000};return token.value;})();
  try{return await pending;}finally{pending=undefined;}
 }
 async function get(path:'/chapters'|'/resources/recitations'|'/quran/verses/uthmani_tajweed',params:Record<string,string>={}){
  for(let attempt=0;attempt<2;attempt++){
   const value=await access();const result=await request(api+path+'?'+new URLSearchParams({language:'ar',...params}).toString(),{headers:{'x-auth-token':value,'x-client-id':id!},signal:AbortSignal.timeout(12000),redirect:'error'});
   if(result.status===401&&attempt===0){token=undefined;continue;}if(!result.ok)throw Error('Content API unavailable');
   const data=await result.json();return data;
  }throw Error('Content API unavailable');
 }
 return {configured,environment:production?'production':'prelive',async tajweedChapter(chapter:number):Promise<{verseKey:string;segments:TajweedSegment[]}[]>{
  const expected=getSurahMeta(chapter);if(!Number.isInteger(chapter)||!expected)throw Error('Invalid chapter');
  const payload=await get('/quran/verses/uthmani_tajweed',{chapter_number:String(chapter)});
  if(!Array.isArray(payload.verses)||payload.verses.length!==expected.ayahCount)throw Error('Invalid verse count');
  const seen=new Set<string>();return payload.verses.map((v:any)=>{const key=String(v.verse_key),[s,a]=key.split(':').map(Number);if(s!==chapter||!Number.isInteger(a)||a<1||a>expected.ayahCount||key!==s+':'+a||seen.has(key))throw Error('Invalid verse key');seen.add(key);return {verseKey:key,segments:parseTajweedSource(v.text_uthmani_tajweed)};});
 },async chapters(){const x=await get('/chapters');if(!Array.isArray(x.chapters))throw Error('Invalid chapters');return x.chapters.map((c:any)=>({id:Number(c.id),name:String(c.name_arabic??''),verses:Number(c.verses_count)})).filter((c:any)=>Number.isInteger(c.id)&&c.id>=1&&c.id<=114);},async recitations(){const x=await get('/resources/recitations');if(!Array.isArray(x.recitations))throw Error('Invalid recitations');return x.recitations.map((r:any)=>({id:Number(r.id),name:String(r.translated_name?.name??r.reciter_name??''),style:String(r.style??'')})).filter((r:any)=>Number.isInteger(r.id)&&r.id>0&&r.name);}};
}
