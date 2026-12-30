import test from 'node:test';
import assert from 'node:assert/strict';
import {createSmartTextMatcher,rankSmart,typoDistance,bestSearchTier} from './smartTextSearch';
test('same Arabic phrase with/without diacritics ranks exact first',()=>{const m=createSmartTextMatcher('الرحمن');assert.equal(m.match('الرَّحْمَٰن')?.kind,'exact');assert.equal(m.match('بالرحمن')?.kind,'partial');});
test('typos are corrected by observed vocabulary, not by changing the source',()=>{const m=createSmartTextMatcher('الرحمن');const r=m.match('الرحن')!;assert.equal(r.kind,'smart');assert.deepEqual(r.corrections,['الرحن']);assert.ok(!m.match('كتاب'));assert.equal(typoDistance('الرحمن','الرمحن',1),1);assert.deepEqual(rankSmart(['الرحن','الرحمن','بالرحمن'],'الرحمن',s=>s),['الرحمن','بالرحمن','الرحن']);});
test('misspelling in a query returns the correctly spelled source term',()=>{const m=createSmartTextMatcher('الرحم');assert.ok(m.match('الرحمن'));const x=createSmartTextMatcher('الرمحن').match('الرحمن');assert.deepEqual(x?.corrections,['الرحمن']);assert.equal(createSmartTextMatcher('من').match('حين'),undefined);});

test('default relevance selects exact first, then partial, then fuzzy only when needed',()=>{assert.deepEqual(bestSearchTier([80,225,301,303],x=>x),[301,303]);assert.deepEqual(bestSearchTier([80,225],x=>x),[225]);assert.deepEqual(bestSearchTier([80,100],x=>x),[80,100]);});
