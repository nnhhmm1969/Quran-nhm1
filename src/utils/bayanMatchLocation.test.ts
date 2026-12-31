import test from 'node:test';
import assert from 'node:assert/strict';
import {locateBayanMatch} from './bayanMatchLocation';
test('finds the strongest complete Quran phrase despite spelling, marks and punctuation',()=>{
 const text='ربّ العالمين ثمّ كلام. وَقُلْ هُوَ اللَّهُ أَحَدٌ، ثم بقية البيان';
 const match=locateBayanMatch(text,'قُلْ هُوَ ٱللَّهُ أَحَدٌ')!;
 assert.equal(match.kind,'partial'); // the source attaches the conjunction to the first word
 assert.equal(text.slice(match.start,match.end),'هُوَ اللَّهُ أَحَدٌ');
 const exact=locateBayanMatch(text,'وقل هو الله احد')!;
 assert.equal(exact.kind,'full');assert.equal(text.slice(exact.start,exact.end),'وَقُلْ هُوَ اللَّهُ أَحَدٌ');
});
test('longest consecutive partial match takes precedence over an isolated word',()=>{
 const s='رحيم ثم كلام ثم الرحمن الرحيم وبعده كلام';const m=locateBayanMatch(s,'بسم الله الرحمن الرحيم')!;
 assert.equal(m.kind,'partial');assert.equal(s.slice(m.start,m.end),'الرحمن الرحيم');
});
test('a named reference is located without treating it as an exact verse',()=>{
 const s='في هذا البيان ذكر سورة الفاتحة';const m=locateBayanMatch(s,'اياك نعبد واياك نستعين',false,'سورة الفاتحة',true)!;assert.equal(m.kind,'reference');assert.equal(s.slice(m.start,m.end),'سورة الفاتحة');
});

test('alternate Uthmani spelling returns the exact source offsets',()=>{
 const s='قال في البيان: الحمد لله رب العالمين. ثم كلام';
 const m=locateBayanMatch(s,'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ')!;
 assert.equal(m.kind,'full');assert.equal(s.slice(m.start,m.end),'الحمد لله رب العالمين');
});
