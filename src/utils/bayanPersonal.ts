import {loadLocalJson,saveLocalJson} from './offlineStore';
export type BayanResume={id:string;page:number;scroll:number;quote?:string;visual?:boolean};
export type BayanPersonal={favorites:string[];history:string[];resume:BayanResume|null;links:Record<string,string[]>;notes:Record<string,{quote:string;text:string}[]>;series:{id:string;name:string;entries:string[]}[];highlights:Record<string,string[]>};
const key='qk_bayan_personal_v2';
export const readPersonal=()=>loadLocalJson<BayanPersonal>(key,{favorites:[],history:[],resume:null,links:{},notes:{},series:[],highlights:{}});
export const savePersonal=(p:BayanPersonal)=>saveLocalJson(key,p);
export type BayanAudio={id:string;statementId?:string;title:string;created:string;blob:Blob};
const db=()=>new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('qk_bayan_recordings',1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('recordings'))r.result.createObjectStore('recordings',{keyPath:'id'});};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
export async function listBayanAudio(){const d=await db();return new Promise<BayanAudio[]>((resolve,reject)=>{const t=d.transaction('recordings','readonly'),r=t.objectStore('recordings').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);t.oncomplete=()=>d.close();});}
export async function writeBayanAudio(value:BayanAudio|string){const d=await db();return new Promise<void>((resolve,reject)=>{const t=d.transaction('recordings','readwrite'),s=t.objectStore('recordings');typeof value==='string'?s.delete(value):s.put(value);t.oncomplete=()=>{d.close();resolve()};t.onerror=()=>{d.close();reject(t.error)};});}
export function downloadBlob(blob:Blob,name:string){const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),5000);}
export async function exportBayanPersonal(p:BayanPersonal){const audio=await Promise.all((await listBayanAudio()).map(async a=>({...a,blob:await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=reject;r.readAsDataURL(a.blob)})})));downloadBlob(new Blob([JSON.stringify({version:1,personal:p,audio})],{type:'application/json'}),'bayan-personal-backup.json');}
