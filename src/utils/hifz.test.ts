import {test} from 'node:test';import assert from 'node:assert/strict';
import {emptyHifz,rateVerse,dailyQueue,dueVerses,spokenPrefix,parseHifz,streak} from './hifz';
const verses=Array.from({length:5},(_,i)=>({id:'1:'+(i+1),surah:1,ayah:i+1,juz:1,text:'قُلْ هُوَ ٱللَّهُ أَحَدٌ',searchText:''}));
const now=Date.parse('2026-12-21T12:00:00Z');
test('review: difficult verses return earlier, successful ones spaced',()=>{let d=rateVerse(emptyHifz(),'1:1','again',30,now);d=rateVerse(d,'1:2','easy',20,now);assert.equal(d.entries['1:1'].lapses,1);assert.equal(d.entries['1:2'].days,4);assert.deepEqual(dueVerses(verses,d,now+600001).map(v=>v.id),['1:1']);assert.equal(streak(d,new Date(now)),1);});
test('daily queue avoids completed verses and honors remaining target',()=>{const d=rateVerse(emptyHifz(),'1:1','good',20,now);assert.deepEqual(dailyQueue(verses,d,0,3,now).map(v=>v.id),['1:2','1:3']);});
test('voice comparison reveals only matching prefix without modifying text',()=>{assert.equal(spokenPrefix(verses[0].text,'قل هو الله احد'),4);assert.equal(spokenPrefix(verses[0].text,'قل شيء الله احد'),1);assert.equal(spokenPrefix(verses[0].text,'هو الله'),0);});
test('reject malformed saved data',()=>{assert.throws(()=>parseHifz({version:1,entries:{'1:1':{due:-1}},days:{}}));assert.deepEqual(parseHifz(emptyHifz()),emptyHifz());});
