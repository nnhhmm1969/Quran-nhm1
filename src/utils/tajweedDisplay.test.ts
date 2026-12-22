import {test} from 'node:test';import assert from 'node:assert/strict';
import {localTajweed,exactTajweedWords,validateTajweedDataset} from './tajweedDisplay';
import {readFileSync} from 'node:fs';
import type {QuranVerse} from './quranParser';
const verses:QuranVerse[]=JSON.parse(readFileSync('public/preview-data/quran.json','utf8')).verses;
test('local ghunnah annotates only explicitly doubled noon or meem, preserving the exact codepoints',()=>{
 assert.deepEqual(localTajweed('إِنَّا'),[{text:'إِ'},{text:'نَّ',rule:'ghunnah'},{text:'ا'}]);
 assert.equal(localTajweed('رَبِّ').some(s=>s.rule),false);
 for(const verse of verses)for(const word of verse.text.split(/\s+/u))assert.equal(localTajweed(word).map(s=>s.text).join(''),word);
});
test('verified annotations must match exact approved Unicode and must never split a letter from its mark',()=>{
 assert.equal(exactTajweedWords([{text:'قُ'},{text:'لْ',rule:'qalqalah'}],'قُلُ'),null);
 assert.equal(exactTajweedWords([{text:'ن'},{text:'ّ',rule:'ghunnah'}],'نّ'),null);
 assert.deepEqual(exactTajweedWords([{text:'قُلْ '},{text:'هُوَ'}],'قُلْ هُوَ'),[[{text:'قُلْ'}],[{text:'هُوَ'}]]);
 const v=verses[0];const result=validateTajweedDataset([{verseKey:v.id,segments:[{text:v.text}]},{verseKey:'1:2',segments:[{text:'نص مختلف'}]}],verses);
 assert.equal(Object.keys(result.data).length,1);assert.equal(result.rejected,1);
});
