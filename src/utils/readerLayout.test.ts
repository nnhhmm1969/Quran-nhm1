import test from 'node:test';
import assert from 'node:assert/strict';
import {availableReadingHeight,fittedLeafScale,boundedReadingSize,mushafTextRatio,readingSizeBounds} from './readerLayout';
test('actual mobile chrome, toolbar, and audio are reserved',()=>{
 assert.equal(availableReadingHeight(690,42,62,45,12),529);
 assert.equal(availableReadingHeight(790,42,62,45,12),629);
 assert.equal(availableReadingHeight(790,42,62,100,12),574);
});
test('printed pages fit in both axes without stretching, even landscape',()=>{
 for(const [w,h,p] of [[360,540,1],[740,300,2],[360,540,2]]){const scale=fittedLeafScale(w,h,440,630,p);assert.ok(scale*440*p<=w-10);assert.ok(scale*630<=h-12);}
 assert.equal(boundedReadingSize(2,false),2);
});

test('manual text zoom changes only the font ratio while the ornament uses viewport geometry',()=>{const scale=fittedLeafScale(360,540,440,630,1);assert.equal(mushafTextRatio(16),1);assert.equal(mushafTextRatio(48),3);assert.equal(mushafTextRatio(.1),.1);assert.equal(mushafTextRatio(999),6);assert.deepEqual(readingSizeBounds(true,true),{min:1,max:60});assert.equal(fittedLeafScale(360,540,440,630,1),scale);});
