import {loadOfflineQuran} from './offlineStore';
import {BAYAN_CACHE} from './bayanCorpus';
import {officialAudioAvailable,officialAudioAudit,verifiedSavedSurahs,AUDITED_SURAH_COUNT} from './recordedSync';
export const BAYAN_YEARS=Array.from({length:22},(_,i)=>2005+i);
const SOURCE='/bayan-data/source-v1/';
const PDF='/bayan-data/';
export function countOfflineYears(paths:ReadonlySet<string>){
 return {textYears:BAYAN_YEARS.filter(y=>paths.has(SOURCE+y+'.json.gz')).length,pdfYears:BAYAN_YEARS.filter(y=>paths.has(PDF+'bayanat_for_'+y+'.pdf')).length};
}
export function expectedBayanPaths(imageMap:Record<string,string>={}){
 return {text:[...['manifest.json','catalog.json','verse-links.json.gz','verse-statements.json.gz','image-map.json'].map(f=>SOURCE+f),...BAYAN_YEARS.map(y=>SOURCE+y+'.json.gz')],images:[...new Set(Object.values(imageMap))].map(f=>SOURCE+'images/'+f)};
}
export type OfflineReadiness={
 shell:boolean;quran:boolean;textYears:number;pdfYears:number;bayanIndex:boolean;images:number;imagesTotal:number|null;
 audioSurahs:number;audioTotal:number;timedSurahs:number;savedBytes:number|null;quotaBytes:number|null;online:boolean;
};
async function cachedPaths(names:string[]){
 const all=new Set<string>();
 for(const name of names){const cache=await caches.open(name);for(const r of await cache.keys())all.add(new URL(r.url).pathname);}
 return all;
}
export async function inspectOfflineReadiness():Promise<OfflineReadiness>{
 const quran=(await loadOfflineQuran())?.verses?.length===6236;
 let shell=false,textYears=0,pdfYears=0,bayanIndex=false,images=0,imagesTotal:number|null=null,timedSurahs=0;
 const audio=await verifiedSavedSurahs().catch(()=>[]);
 if(typeof caches!=='undefined'){
  const keys=await caches.keys();
  const shellNames=keys.filter(k=>k.startsWith('noon-shell-'));
  for(const name of shellNames){const cache=await caches.open(name);if(await cache.match('/index.html')&&await cache.match('/preview-data/quran.json')){shell=!!(await navigator.serviceWorker?.getRegistration())?.active;if(shell)break;}}
  const paths=await cachedPaths(keys.filter(k=>k===BAYAN_CACHE||k==='bayan-original-pdf-v1'));
  ({textYears,pdfYears}=countOfflineYears(paths));
  const required=expectedBayanPaths();bayanIndex=required.text.every(p=>paths.has(p));
  if(paths.has(SOURCE+'image-map.json')){
   try{const cache=await caches.open(BAYAN_CACHE),r=await cache.match(SOURCE+'image-map.json'),map=await r?.json() as Record<string,string>|undefined;
    if(map){const requiredImages=expectedBayanPaths(map).images;imagesTotal=requiredImages.length;images=requiredImages.filter(p=>paths.has(p)).length;}
   }catch{}
  }
  const timingPaths=await cachedPaths(keys.filter(k=>k.startsWith('qk-islam-sobhi-audited-timings-')));
  // Verse bounds are already bundled; separate complete word-timing chunks.
  timedSurahs=audio.filter(n=>{const a=officialAudioAudit(n);return a?.status==='timed'&&timingPaths.has('/preview-data/audio-timings/islam-sobhi-'+a.wordChunk+'.json')}).length;
 }
 let savedBytes:number|null=null,quotaBytes:number|null=null;try{const estimate=await navigator.storage?.estimate?.();savedBytes=estimate?.usage??null;quotaBytes=estimate?.quota??null;}catch{}
 return {shell,quran,textYears,pdfYears,bayanIndex,images,imagesTotal,audioSurahs:audio.filter(officialAudioAvailable).length,audioTotal:AUDITED_SURAH_COUNT,timedSurahs,savedBytes,quotaBytes,online:navigator.onLine};
}
