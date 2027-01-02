import {test} from 'node:test';
import assert from 'node:assert/strict';
import {glyphBand,glyphRatios,nearestWord,wordEndpoint,gripOffset,gripTarget,isSelectionTap,clipWordBox} from './selectionGeometry';
import {selectionPageEdges} from './selectionPage';
import {initialTextWord,nearestBoundary} from './bayanSelection';
test('actual glyphs are highlighted rather than the full tall Arabic line box',()=>{
 const ratios=glyphRatios({actualBoundingBoxAscent:42,actualBoundingBoxDescent:10,fontBoundingBoxAscent:72,fontBoundingBoxDescent:28});
 const r=glyphBand({left:10,right:50,top:100,bottom:200},0,ratios);assert.ok(r.top>100&&r.bottom<200);assert.ok(r.bottom-r.top<68);assert.ok(r.bottom-r.top>50);
 assert.deepEqual(glyphRatios({actualBoundingBoxAscent:0,actualBoundingBoxDescent:0,fontBoundingBoxAscent:0,fontBoundingBoxDescent:0}),{top:.33,bottom:.68});
});
test('Arabic line hit testing favors the nearest visible text line and accounts for spaces',()=>{
 const boxes=[{index:1,left:100,right:150,top:10,bottom:27},{index:2,left:40,right:90,top:10,bottom:27},{index:3,left:100,right:150,top:43,bottom:60}];
 assert.equal(nearestWord(boxes,98,18),1);assert.equal(nearestWord(boxes,50,17),2);assert.equal(nearestWord(boxes,130,50),3);
 const start=wordEndpoint(boxes,1,true)!;const end=wordEndpoint(boxes,1,false)!;assert.equal(start.x,150);assert.equal(end.x,100);
 const touch={x:155,y:35},offset=gripOffset(start,touch);assert.deepEqual(gripTarget(offset,touch),{x:start.x,y:start.lineY});assert.deepEqual(gripTarget(offset,{x:145,y:45}),{x:start.x-10,y:start.lineY+10});
});
test('only a short stationary tap opens actions; holding or dragging does not',()=>{
 assert.ok(isSelectionTap({x:0,y:0},{x:4,y:5},180));assert.ok(!isSelectionTap({x:0,y:0},{x:0,y:0},450));assert.ok(!isSelectionTap({x:0,y:0},{x:10,y:0},120));
});
test('selection persists through page navigation in both directions and resumes at the nearest edge',()=>{
 assert.deepEqual(selectionPageEdges({anchor:8,end:10},11,20),{anchor:null,end:11});
 assert.deepEqual(selectionPageEdges({anchor:15,end:18},1,10),{anchor:10,end:null});
 assert.deepEqual(selectionPageEdges({anchor:18,end:15},1,10),{anchor:null,end:10});
 assert.deepEqual(selectionPageEdges({anchor:8,end:15},11,20),{anchor:11,end:15});
});
test('Bayan word boundary preserves Arabic vowel marks and offsets in long documents',()=>{
 const word='الرَّحْمَٰنِ',text='سطر '.repeat(200)+word+' عالم';
 const start=text.indexOf(word),r=initialTextWord(text,start+4)!;assert.equal(text.slice(r.anchor,r.end),word);assert.equal(r.anchor,start);
 assert.equal(nearestBoundary([0,2,4,7],3),2);assert.equal(nearestBoundary([0,2,4,7],6),7);
});

test('scrolling a zoomed text pane cannot expose selection handles through the ornament',()=>{const box={index:1,left:10,right:30,top:10,bottom:40};assert.deepEqual(clipWordBox(box,{left:0,right:25,top:20,bottom:60}),{index:1,left:10,right:25,top:20,bottom:40});assert.equal(clipWordBox(box,{left:0,right:25,top:50,bottom:60}),null);});
