import test from 'node:test';
import assert from 'node:assert/strict';
import {measureBayanColumns,bayanPagePosition,bayanFittedPaperHeight,clampBayanSize} from './bayanPagination';
test('cached page geometry gives RTL offsets without measuring again',()=>{
 const geometry=measureBayanColumns(340,340*41)!;
 assert.deepEqual(geometry,{width:340,pages:41});
 assert.deepEqual(bayanPagePosition(geometry,1),{index:1,left:-340});
 assert.deepEqual(bayanPagePosition(geometry,40),{index:40,left:-13600});
 assert.equal(bayanPagePosition(geometry,999).index,40);
});
test('column measurement tolerates subpixel rounding and a single page',()=>{
 assert.equal(measureBayanColumns(340,681)?.pages,2);
 assert.equal(measureBayanColumns(340,340)?.pages,1);
 assert.equal(measureBayanColumns(0,340),null);
});
test('paper leaves room for navigation, controls, and safe reading minimum',()=>{
 assert.equal(bayanFittedPaperHeight(740,54,48,57),567);
 assert.equal(bayanFittedPaperHeight(310,54,48,57),180);
 assert.ok(bayanFittedPaperHeight(740,54,48,0)>bayanFittedPaperHeight(740,54,48,57));
});

test("Bayan reader accepts fine fractional values inside expanded bounds",()=>{assert.equal(clampBayanSize(1),10);assert.equal(clampBayanSize(25),25);assert.equal(clampBayanSize(43.4),43.4);assert.equal(clampBayanSize(999),250);assert.equal(clampBayanSize(NaN),82)});
