import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {selectionPageEdges} from './selectionPage';import {prepareEdition} from './quranEditions';import {extractMp3Frames} from './audioExport';
import type {QuranVerse} from './quranParser';
test('range persists and continuation handle is available on either adjacent page',()=>{
 assert.deepEqual(selectionPageEdges({anchor:5,end:10},11,22),{anchor:null,end:11});
 assert.deepEqual(selectionPageEdges({anchor:5,end:10},0,4),{anchor:4,end:null});
 assert.deepEqual(selectionPageEdges({anchor:5,end:17},11,22),{anchor:11,end:17});
 assert.deepEqual(selectionPageEdges({anchor:17,end:5},11,22),{anchor:17,end:11});
});
test('complete imported TXT edition stays separate and a changed word is rejected',()=>{
 const original:QuranVerse[]=JSON.parse(readFileSync('public/preview-data/quran.json','utf8')).verses;
 const raw=original.map(v=>v.text).join('\n');const e=prepareEdition(raw,'نسخة الاختبار.txt',original);
 assert.equal(e.name,'نسخة الاختبار');assert.equal(e.verses.length,6236);assert.equal(e.verses[0].text,original[0].text);
 const broken=original.map(v=>v.id==='1:2'?'نص غير مطابق':v.text).join('\n');
 assert.throws(()=>prepareEdition(broken,'broken.txt',original),/1:2/);assert.throws(()=>prepareEdition('غير مكتمل','bad.txt',original));
});
test('MP3 export contains actual complete MPEG frames and rejects invalid time',()=>{
 const length=417,frames=40;const b=new Uint8Array(length*frames);for(let n=0;n<frames;n++)b.set([255,251,144,0],n*length);
 const result=extractMp3Frames(b,0.15,0.35);assert.equal(result.length%length,0);assert.ok(result.length>length);assert.equal(result[0],255);assert.throws(()=>extractMp3Frames(b,10,11));
});
