import test from 'node:test';
import assert from 'node:assert/strict';
import {parseFontSize,fontSliderPosition,fontSliderValue,PRINT_MIN_PT,PRINT_MAX_PT,boundedFontSize} from './fontSizing';
test('Arabic and decimal sizes work; invalid and nonpositive values do not',()=>{
 assert.equal(parseFontSize('١١٫٢٥'),11.25);assert.equal(parseFontSize('.5'),.5);assert.equal(parseFontSize('۲۵٫۵'),25.5);assert.equal(parseFontSize('0'),undefined);assert.equal(parseFontSize('1e100'),undefined);
});
test('wide font slider retains fine control near useful print sizes and exact endpoints',()=>{
 assert.equal(fontSliderValue(0,PRINT_MIN_PT,PRINT_MAX_PT),.5);assert.equal(fontSliderValue(1000,PRINT_MIN_PT,PRINT_MAX_PT),144);
 assert.ok(Math.abs(fontSliderValue(fontSliderPosition(11,PRINT_MIN_PT,PRINT_MAX_PT),PRINT_MIN_PT,PRINT_MAX_PT)-11)<.02);
 assert.equal(boundedFontSize(500,.5,144,11),144);assert.equal(boundedFontSize(-2,.5,144,11),.5);
});
