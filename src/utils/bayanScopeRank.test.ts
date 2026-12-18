import test from 'node:test';
import assert from 'node:assert/strict';
import {createScopeMatcher,compareScopeMatches,scopeWords} from './bayanScopeRank';
test('full selection outranks partial phrases and frequent isolated words',()=>{
 const q=createScopeMatcher('الحمد لله رب العالمين الرحمن الرحيم');
 const full=q.match([{page:1,text:'قال الحمد لله رب العالمين'},{page:2,text:'الرحمن الرحيم'}])!;
 const half=q.match([{page:2,text:'الحمد لله رب العالمين'}])!;
 const isolated=q.match([{page:3,text:'الحمد هو الحمد قال الله الله رب هو الرحمن'}])!;
 assert.equal(full.longest,6);assert.equal(half.longest,4);assert.equal(isolated.longest,1);
 assert.ok(compareScopeMatches(full,half)<0);assert.ok(compareScopeMatches(half,isolated)<0);
});
test('word queries are ranked by exact normalized repetition and retain match pages',()=>{
 const q=createScopeMatcher('المَغضُوبِ');
 const result=q.match([{page:7,text:'المغضوب عليه'},{page:8,text:'المغضوب عليهم والمغضوب'}])!;
 assert.equal(result.occurrences,2);assert.deepEqual(result.pages,[7,8]);
 assert.deepEqual(scopeWords('ٱلرَّحْمَـٰنِ'),['الرحمن']);
});
test('a title cannot join the body to falsely match a complete phrase',()=>{
 const q=createScopeMatcher('الحمد لله');
 assert.equal(q.match([{page:1,text:'الحمد',header:true},{page:1,text:'لله'}])?.longest,1);
});
test('standalone opening formulas do not outrank relevant passages in a longer selection',()=>{
 const q=createScopeMatcher('بسم الله الرحمن الرحيم الحمد لله رب العالمين الرحمن الرحيم مالك يوم الدين');
 const formula=q.match([{page:1,text:'بسم الله الرحمن الرحيم كلام آخر الحمد لله رب العالمين'}])!;
 const full=q.match([{page:1,text:'بسم الله الرحمن الرحيم الحمد لله رب العالمين الرحمن الرحيم مالك يوم الدين'}])!;
 assert.equal(formula.longest,1);assert.equal(full.longest,13);
 assert.ok(compareScopeMatches(full,formula)<0);
});
