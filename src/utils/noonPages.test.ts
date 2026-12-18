import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE_STARTS, pageForIndex, readingSpread } from '../data/pageStarts';
test('Hafs page map covers all 6236 verse offsets, in 604 nonempty pages',()=>{
 assert.equal(PAGE_STARTS.length,604); assert.equal(PAGE_STARTS[0],0);
 for(let i=0;i<PAGE_STARTS.length;i++){const start=PAGE_STARTS[i];const end=PAGE_STARTS[i+1]??6236;assert.ok(end>start);for(let j=start;j<end;j++)assert.equal(pageForIndex(j),i+1);}
 assert.equal(pageForIndex(0),1);assert.equal(pageForIndex(7),2);assert.equal(pageForIndex(6235),604);
});

test('printed mushaf shows paired pages right to left from first to last, digital shows one',()=>{
 assert.deepEqual(readingSpread(1,true),[1,2]);
 assert.deepEqual(readingSpread(2,true),[1,2]);
 assert.deepEqual(readingSpread(3,true),[3,4]);
 assert.deepEqual(readingSpread(604,true),[603,604]);
 assert.deepEqual(readingSpread(2,false),[2]);
});
