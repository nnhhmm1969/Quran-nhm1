import {test} from 'node:test';import assert from 'node:assert/strict';
import {emptyHifz,rateVerse,dailyQueue,dueVerses,spokenPrefix,confirmedRecitation,parseHifz,streak,compareRecitation} from './hifz';
const verses=Array.from({length:5},(_,i)=>({id:'1:'+(i+1),surah:1,ayah:i+1,juz:1,text:'قُلْ هُوَ ٱللَّهُ أَحَدٌ',searchText:''}));
const now=Date.parse('2026-12-21T12:00:00Z');
test('review: difficult verses return earlier, successful ones spaced',()=>{let d=rateVerse(emptyHifz(),'1:1','again',30,now);d=rateVerse(d,'1:2','easy',20,now);assert.equal(d.entries['1:1'].lapses,1);assert.equal(d.entries['1:2'].days,4);assert.deepEqual(dueVerses(verses,d,now+600001).map(v=>v.id),['1:1']);assert.equal(streak(d,new Date(now)),1);});
test('daily queue avoids completed verses and honors remaining target',()=>{const d=rateVerse(emptyHifz(),'1:1','good',20,now);assert.deepEqual(dailyQueue(verses,d,0,3,now).map(v=>v.id),['1:2','1:3']);});
test('voice comparison reveals only matching prefix without modifying text',()=>{assert.equal(spokenPrefix(verses[0].text,'قل هو الله احد'),4);assert.equal(spokenPrefix(verses[0].text,'قل شيء الله احد'),1);assert.equal(spokenPrefix(verses[0].text,'هو الله'),0);});
test('reject malformed saved data',()=>{assert.throws(()=>parseHifz({version:1,entries:{'1:1':{due:-1}},days:{}}));assert.deepEqual(parseHifz(emptyHifz()),emptyHifz());});

test('word review aligns deletions, substitutions and repeated words without shifting the entire remainder',()=>{const text='قُلْ هُوَ ٱللَّهُ أَحَدٌ';assert.deepEqual(compareRecitation(text,'قل الله احد').map(x=>x.kind),['match','missing','match','match']);assert.deepEqual(compareRecitation(text,'قل شيء الله احد').map(x=>x.kind),['match','changed','match','match']);assert.equal(compareRecitation(text,'قل هو هو الله احد').filter(x=>x.kind==='extra').length,1);assert.equal(compareRecitation(text,'قل هو الله احد').filter(x=>x.kind==='match').length,4);});

test('silence, interim hypotheses and unconfirmed speech never reveal words',()=>{
 const result={isFinal:true,0:{transcript:'قل هو الله احد',confidence:.9}};
 assert.equal(confirmedRecitation([result],false),'');
 assert.equal(confirmedRecitation([{...result,isFinal:false}],true),'');
 assert.equal(confirmedRecitation([{isFinal:true,0:{transcript:'قل هو الله احد',confidence:.1}}],true),'');
 assert.equal(confirmedRecitation([result],true),'قل هو الله احد');
 assert.equal(spokenPrefix('۞ قُلْ',''),0);
});
test('recognition never substitutes a secondary hypothesis that fits the Quran',()=>{
 const result={isFinal:true,0:{transcript:'صوت آخر'},1:{transcript:'قل هو الله احد'}};
 assert.equal(confirmedRecitation([result],true),'صوت آخر');
 assert.equal(spokenPrefix(verses[0].text,confirmedRecitation([result],true)),0);
});

import {createRecitationGate} from './hifz';
const finalSpeech=(transcript:string,confidence=.94)=>({isFinal:true,0:{transcript,confidence}});
test('silence, late results and repeated cumulative events never advance again',()=>{
 const gate=createRecitationGate(1000);
 assert.equal(gate.result([finalSpeech('قل')],0,100).changed,false);
 gate.speechStart();assert.equal(gate.result([finalSpeech('قل'),finalSpeech('هو')],1,200).transcript,'هو');
 gate.speechEnd(220);
 assert.equal(gate.result([finalSpeech('قل'),finalSpeech('هو')],1,230).changed,false);
 assert.equal(gate.result([finalSpeech('قل'),finalSpeech('هو'),finalSpeech('الله')],2,2000).changed,false);
});
test('separate confirmed phrases accumulate once and uncertain words stop the session',()=>{
 const gate=createRecitationGate(1000);
 gate.speechStart();assert.equal(gate.result([finalSpeech('قل هو')],0,20).transcript,'قل هو');
 gate.speechEnd(30);assert.equal(gate.result([finalSpeech('قل هو'),finalSpeech('الله')],1,100).transcript,'قل هو الله');
 assert.equal(gate.result([finalSpeech('قل هو'),finalSpeech('الله'),finalSpeech('احد')],2,200).changed,false);
 gate.speechStart();const r=gate.result([finalSpeech('قل هو'),finalSpeech('الله'),finalSpeech('احد'),finalSpeech('احد',.12)],3,300);
 assert.equal(r.uncertain,true);assert.equal(r.changed,false);
});

test('reports a repeated extra word but does not mark a legitimate repeated word',()=>{assert.equal(compareRecitation('قل هو الله احد','قل هو هو الله احد').filter(x=>x.repeated).length,1);assert.equal(compareRecitation('هو هو','هو هو').filter(x=>x.repeated).length,0)});
