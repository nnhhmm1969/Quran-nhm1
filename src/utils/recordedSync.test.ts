import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeRecordedTimeline,recordedAtTime,recordedSeek,recordedSelectionBounds} from './recordedSync';
import type {QuranVerse} from './quranParser';
const verses=[{id:'1:1',surah:1,ayah:1,text:'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',searchText:''},{id:'1:2',surah:1,ayah:2,text:'الحمد لله',searchText:''}] as QuranVerse[];
test('recorded timestamps preserve repeat, long hold, introduction and pauses',()=>{
 const data=makeRecordedTimeline(verses,{words:{surah:1,words:[[1,1,6729,7426,1],[1,2,7426,8146,1],[1,3,8146,9307,1],[1,4,9307,11990,1],[1,2,12000,14000,2],[2,1,15000,15400,1]],text:{ayahs:[[1,[[1,'','',1],[2,'','',2],[3,'','',3],[4,'','',4]]],[2,[[1,'','',1],[2,'','',2]]]]}},ayahs:{surah:1,ayahs:[[1,6729,14000],[2,15000,16500]]}});
 assert.equal(data.words.length,6);
 assert.equal(recordedAtTime(data.words,6),null);
 assert.equal(recordedAtTime(data.words,11)?.wordIndex,3);
 assert.equal(recordedAtTime(data.words,13)?.wordIndex,1);
 assert.equal(recordedAtTime(data.words,14.5),null);
 assert.equal(recordedAtTime(data.words,15.1)?.ayah,2);
 assert.equal(recordedSeek(data,1,1),7.426);
 assert.equal(recordedSeek(data,2),15);
});
test('unmatched word division uses actual verse time without making up word positions',()=>{
 const timeline=makeRecordedTimeline(verses,{words:{surah:1,words:[[1,1,100,200,1]],text:{ayahs:[]}},ayahs:{surah:1,ayahs:[[1,100,500]]}});
 assert.equal(timeline.words.length,0);assert.equal(recordedAtTime(timeline.ayahs,.3)?.ayah,1);
 assert.equal(recordedSeek(timeline,1,0),.1);
 assert.equal(recordedSeek(timeline,2),null);
});

test('selection stops at the exact ayah or first occurrence of a selected word',()=>{
 const timeline=makeRecordedTimeline(verses,{words:{surah:1,words:[[1,1,100,200,1],[1,2,200,400,1],[1,2,850,1100,2],[1,3,400,600,1],[1,4,600,800,1]],text:{ayahs:[[1,[[1,'','',1],[2,'','',2],[3,'','',3],[4,'','',4]]]]}},ayahs:{surah:1,ayahs:[[1,100,1100],[2,1300,1900]]}});
 assert.deepEqual(recordedSelectionBounds(timeline,verses,{ayah:1},{ayah:1}),{start:.1,end:1.1});
 assert.deepEqual(recordedSelectionBounds(timeline,verses,{ayah:1,wordIndex:1},{ayah:1,wordIndex:1}),{start:.2,end:.4});
 assert.deepEqual(recordedSelectionBounds(timeline,verses,{ayah:1,wordIndex:1},{ayah:1,wordIndex:3}),{start:.2,end:.8});
 assert.equal(recordedSelectionBounds(timeline,verses,{ayah:2,wordIndex:0},{ayah:2,wordIndex:0}),null);
 assert.deepEqual(recordedSelectionBounds(timeline,verses,{ayah:1},{ayah:2}),{start:.1,end:1.9});
});
