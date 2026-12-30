import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {SURAH_METADATA} from '../data/mushafMetadata';
import {officialAudioAudit,AUDITED_AYAH_COUNT,AUDITED_SURAH_COUNT,getAuditedAyahTiming,makeRecordedTimeline,recordedSelectionBounds,matchesRecordingUrl,officialAudioAvailable,requireAuditedSurah,verifyOfficialAudioBlob} from './recordedSync';
import {fetchOfficialAyahClip} from './audioExport';
import type {QuranVerse} from './quranParser';
const verses=(JSON.parse(fs.readFileSync('public/preview-data/quran.json','utf8')) as {verses:QuranVerse[]}).verses;
test('all 6236 individual ayahs checked against official source, no substituted reader',()=>{
 let verified=0,unavailable=0;
 const missing:number[]=[];
 for(const s of SURAH_METADATA){
   const audit=officialAudioAudit(s.number);assert.ok(audit);
   assert.equal(audit.ayahCount,s.ayahCount);
   const vs=verses.filter(v=>v.surah===s.number);assert.equal(vs.length,s.ayahCount);
   if(audit.status==='unavailable'){
     missing.push(s.number);assert.equal(officialAudioAvailable(s.number),false);
     for(const v of vs){assert.throws(()=>getAuditedAyahTiming(v.surah));unavailable++;}
     continue;
   }
   assert.ok(matchesRecordingUrl(audit.url,s.number));assert.ok(audit.bytes>audit.headBytes);assert.ok(audit.completeFileChecked);assert.ok(Math.max(...audit.ayahs.map(r=>r[2]))/1000<=audit.durationSec+.12);assert.match(audit.sha256Head,/^[a-f0-9]{64}$/);assert.match(audit.artist,/Islam Sobhi/);
   assert.equal(matchesRecordingUrl('https://cdn.mp3quran.net/audio/muhammad-minshawi/r1/'+String(s.number).padStart(3,'0')+'.mp3',s.number),false);
   const timing=makeRecordedTimeline(vs,{ayahs:getAuditedAyahTiming(s.number),words:null});
   for(const v of vs){
     const bounds=recordedSelectionBounds(timing,vs,{ayah:v.ayah},{ayah:v.ayah});
     assert.ok(bounds,v.id);assert.ok(bounds.start>=0&&bounds.end>bounds.start,v.id);verified++;
   }
   let chunk=JSON.parse(fs.readFileSync('public/preview-data/audio-timings/islam-sobhi-'+audit.wordChunk+'.json','utf8'));
   assert.equal(chunk[String(s.number)].surah,s.number);
   assert.ok(chunk[String(s.number)].words.length>0);
 }
 assert.deepEqual(missing,[37,39,40,45,65]);assert.equal(verified,5845);assert.equal(AUDITED_AYAH_COUNT,verified);
 assert.equal(AUDITED_SURAH_COUNT,109);assert.equal(unavailable,391);assert.equal(verified+unavailable,6236);
});
test('rejects wrong recording, wrong chapter and incomplete cached audio',async()=>{
 assert.throws(()=>requireAuditedSurah(37));
 assert.equal(matchesRecordingUrl('https://cdn.mp3quran.net/audio/islam-sobhi/r1/002.mp3',1),false);
 assert.equal(await verifyOfficialAudioBlob(1,new Blob(['not a valid recording'])),false);
});
test('clip API rejects download from wrong reciter and accepts validated audio response',async()=>{
 const original=globalThis.fetch;
 const bytes=new Uint8Array(4096);bytes.set([73,68,51]);
 try{
   const mock=(url:string)=>{const res=new Response(bytes,{headers:{'content-type':'audio/mpeg','content-length':String(bytes.length)}});Object.defineProperty(res,'url',{value:url});return res;};
   globalThis.fetch=async()=>mock('https://cdn.mp3quran.net/clips/206/001/1-3.abc.mp3');
   const blob=await fetchOfficialAyahClip(1,1,3);assert.equal(blob.size,4096);assert.equal(blob.type,'audio/mpeg');
   globalThis.fetch=async()=>mock('https://cdn.mp3quran.net/clips/999/001/1-3.abc.mp3');await assert.rejects(fetchOfficialAyahClip(1,1,3));
   await assert.rejects(fetchOfficialAyahClip(1,7,8));await assert.rejects(fetchOfficialAyahClip(37,1,1));
 }finally{globalThis.fetch=original;}
});
