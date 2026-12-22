import type {NoteItem,VerseMarkers} from '../types';
import {getSurahMeta} from '../data/mushafMetadata';
import {parseHifz,type HifzData} from './hifz';

export interface PersonalBackup {version:1;notes:NoteItem[];markers:VerseMarkers;hifz:HifzData}
const MAX_PLAIN=32*1024*1024;
export const MAX_BACKUP_FILE=46*1024*1024;
const ITERATIONS=250000;
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const magic=enc.encode('QKBACKUP1');
const verseId=(id:unknown)=>{if(typeof id!=='string'||!/^\d{1,3}:\d{1,3}$/.test(id))return false;const [s,a]=id.split(':').map(Number);return a>=1&&a<=(getSurahMeta(s)?.ayahCount??0);};
const isRecord=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const date=(x:unknown):x is string=>typeof x==='string'&&x.length<64&&Number.isFinite(Date.parse(x));
const optText=(x:unknown,n:number)=>x===undefined||(typeof x==='string'&&x.length<=n);
const optBool=(x:unknown)=>x===undefined||typeof x==='boolean';
const optInt=(x:unknown,min:number,max:number)=>x===undefined||(typeof x==='number'&&Number.isInteger(x)&&x>=min&&x<=max);
function invalid():never{throw Error('ملف البيانات غير صالح؛ لم يُستورد شيء.');}
function note(value:unknown):NoteItem{
 if(!isRecord(value)||typeof value.id!=='string'||!value.id||value.id.length>180||!['note','recording','reminder'].includes(String(value.kind))||typeof value.text!=='string'||value.text.length>100000||!optText(value.title,10000)||!date(value.createdAt)||!date(value.updatedAt)||!optBool(value.notifyBrowser)||!optBool(value.notifySound)||!optBool(value.reminderFired)||!(value.reminderAt===undefined||date(value.reminderAt)))invalid();
 if(value.audioDataUrl!==undefined&&(typeof value.audioDataUrl!=='string'||value.audioDataUrl.length>MAX_PLAIN||!/^data:audio\/[a-z0-9.+-]+(?:;[a-z0-9=.+-]+)*;base64,[A-Za-z0-9+/=]+$/i.test(value.audioDataUrl)))invalid();
 if(value.audioDurationSec!==undefined&&(typeof value.audioDurationSec!=='number'||!Number.isFinite(value.audioDurationSec)||value.audioDurationSec<0))invalid();
 const l=value.location;if(!isRecord(l)||!['word','letter','ayah','surah','juz'].includes(String(l.scope))||typeof l.surah!=='number'||!Number.isInteger(l.surah)||!getSurahMeta(l.surah)||!optInt(l.ayah,1,getSurahMeta(l.surah)!.ayahCount)||!optInt(l.juz,1,30)||!optInt(l.wordIndex,0,1000)||!optInt(l.letterIndex,0,1000)||!optText(l.excerpt,100000)||!optText(l.wordText,1000)||!optText(l.letterText,1000))invalid();
 if(l.range!==undefined){const r=l.range;if(!isRecord(r)||typeof r.text!=='string'||r.text.length>100000||typeof r.endSurah!=='number'||!Number.isInteger(r.endSurah)||typeof r.endAyah!=='number'||!Number.isInteger(r.endAyah)||!verseId(r.endSurah+':'+r.endAyah)||typeof r.endWordIndex!=='number'||!optInt(r.endWordIndex,0,1000))invalid();}
 if(value.topics!==undefined&&(!Array.isArray(value.topics)||value.topics.length>20||!value.topics.every(x=>typeof x==='string'&&x.length<=500)))invalid();
 if(value.linkedVerses!==undefined&&(!Array.isArray(value.linkedVerses)||value.linkedVerses.length>50||!value.linkedVerses.every(verseId)))invalid();
 // Only the allowed properties are copied; imported content is plain text.
 return {id:value.id,kind:value.kind as NoteItem['kind'],text:value.text,topics:value.topics as string[]|undefined,linkedVerses:value.linkedVerses as string[]|undefined,title:value.title as string|undefined,audioDataUrl:value.audioDataUrl as string|undefined,audioDurationSec:value.audioDurationSec as number|undefined,reminderAt:value.reminderAt as string|undefined,notifyBrowser:value.notifyBrowser as boolean|undefined,notifySound:value.notifySound as boolean|undefined,reminderFired:value.reminderFired as boolean|undefined,createdAt:value.createdAt,updatedAt:value.updatedAt,location:{scope:l.scope as NoteItem['location']['scope'],surah:l.surah,ayah:l.ayah as number|undefined,juz:l.juz as number|undefined,wordIndex:l.wordIndex as number|undefined,wordText:l.wordText as string|undefined,letterIndex:l.letterIndex as number|undefined,letterText:l.letterText as string|undefined,excerpt:l.excerpt as string|undefined,range:l.range as NoteItem['location']['range']}};
}
export function validatePersonalBackup(x:unknown):PersonalBackup{
 if(!isRecord(x)||x.version!==1||!Array.isArray(x.notes)||x.notes.length>10000||!isRecord(x.markers))invalid();
 const notes=x.notes.map(note);if(new Set(notes.map(n=>n.id)).size!==notes.length)invalid();
 const markers={} as VerseMarkers;
 for(const k of ['memorized','review','favorite'] as const){const v=x.markers[k];if(!Array.isArray(v)||v.length>6236||!v.every(verseId))invalid();markers[k]=[...new Set(v as string[])];}
 const hifz=parseHifz(x.hifz);if(Object.keys(hifz.entries).some(id=>!verseId(id))||Object.values(hifz.days).some(d=>d.ids.some(id=>!verseId(id))))invalid();
 return {version:1,notes,markers,hifz};
}
export function mergePersonalBackup(current:PersonalBackup,incoming:PersonalBackup,now=Date.now()):PersonalBackup{
 const notes=[...current.notes];const ids=new Set(notes.map(n=>n.id));
 // Keep the device's own note when IDs conflict; suppress stale imported alerts.
 for(const n of incoming.notes)if(!ids.has(n.id)){notes.push(n.reminderAt&&Date.parse(n.reminderAt)<=now?{...n,reminderFired:true}:n);ids.add(n.id);}
 const markers={} as VerseMarkers;for(const k of ['memorized','review','favorite'] as const)markers[k]=[...new Set([...current.markers[k],...incoming.markers[k]])];
 const entries={...incoming.hifz.entries,...current.hifz.entries},days={...current.hifz.days};
 for(const [k,v] of Object.entries(incoming.hifz.days)){const existing=days[k];days[k]=existing?{ids:[...new Set([...existing.ids,...v.ids])],seconds:Math.max(existing.seconds,v.seconds)}:v;}
 return {version:1,notes,markers,hifz:{version:1,entries,days}};
}
async function derive(password:string,salt:Uint8Array<ArrayBuffer>){
 if(password.length<8||password.length>256)throw Error('استخدم عبارة مرور من 8 أحرف على الأقل.');
 if(!globalThis.crypto?.subtle)throw Error('التشفير غير متاح في هذا المتصفح. افتح التطبيق عبر اتصال آمن.');
 const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:ITERATIONS,hash:'SHA-256'},key,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function encryptPersonalBackup(value:PersonalBackup,password:string):Promise<Uint8Array<ArrayBuffer>>{
 const data=enc.encode(JSON.stringify(validatePersonalBackup(value)));if(data.length>MAX_PLAIN)throw Error('النسخة أكبر من 32 ميغابايت؛ احتفظ بالتسجيلات الكبيرة منفصلة.');
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await derive(password,salt);
 const encrypted=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:magic},key,data));
 const result=new Uint8Array(magic.length+salt.length+iv.length+encrypted.length);result.set(magic);result.set(salt,magic.length);result.set(iv,magic.length+16);result.set(encrypted,magic.length+28);return result;
}
export async function decryptPersonalBackup(input:Uint8Array<ArrayBuffer>,password:string):Promise<PersonalBackup>{
 if(input.length<magic.length+44||input.length>MAX_BACKUP_FILE||!magic.every((v,i)=>input[i]===v))invalid();
 const salt=input.slice(magic.length,magic.length+16),iv=input.slice(magic.length+16,magic.length+28),key=await derive(password,salt);
 let decrypted:ArrayBuffer;
 try{decrypted=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:magic},key,input.slice(magic.length+28));}catch{throw Error('كلمة المرور غير صحيحة أو الملف تالف. لم تتغير بيانات الجهاز.');}
 if(decrypted.byteLength>MAX_PLAIN)invalid();
 return validatePersonalBackup(JSON.parse(dec.decode(decrypted)));
}
