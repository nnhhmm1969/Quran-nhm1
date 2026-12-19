import {test} from 'node:test';
import assert from 'node:assert/strict';
import {noteCoversVerse,noteHighlight} from './readingEnhancements';
import {getDefaultSurahIntroOffset} from './audioSync';
import type {NoteItem} from '../types';
const base={id:'1',text:'note',location:{scope:'ayah',surah:1,ayah:3},createdAt:'2026-12-19',updatedAt:'2026-12-19'} as const;
test('annotation colors distinguish written, audio and combined notes',()=>{
 const written={...base,kind:'note'} as NoteItem;
 const voice={...base,id:'2',kind:'recording'} as NoteItem;
 assert.equal(noteHighlight([]),undefined);
 assert.equal(noteHighlight([written]),'written');
 assert.equal(noteHighlight([voice]),'voice');
 assert.equal(noteHighlight([written,voice]),'both');
});
test('range annotations include all covered verses without touching others',()=>{
 const loc={scope:'word' as const,surah:1,ayah:6,range:{text:'x',endSurah:2,endAyah:2,endWordIndex:0}};
 assert.equal(noteCoversVerse(loc,1,5),false);
 assert.equal(noteCoversVerse(loc,1,7),true);
 assert.equal(noteCoversVerse(loc,2,2),true);
 assert.equal(noteCoversVerse(loc,2,3),false);
});
test('Fatiha intro leaves time for isti’adha while other existing defaults are retained',()=>{
 assert.equal(getDefaultSurahIntroOffset(1),3);
 assert.equal(getDefaultSurahIntroOffset(2),4.5);
 assert.equal(getDefaultSurahIntroOffset(9),0);
});
