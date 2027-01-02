import test from 'node:test';
import assert from 'node:assert/strict';
import {splitPrintParts,splitPdfPageRanges,createBayanPrintHtml,defaultPrintPreferences} from './bayanPrint';
import type {BayanEntry} from './bayanReader';
const entry:BayanEntry={id:'42',year:2007,title:'عنوان <البيان>',date:'01-01-2007',sourceUrl:'https://nasser-alyamani.org/singlepost.php?p=42',pages:[1],verified:true};
test('groups complete statements and leaves no missing or duplicated records',()=>{
 const all=Array.from({length:103},(_,i)=>i+1);const parts=splitPrintParts(all,25);
 assert.equal(parts.length,5);assert.deepEqual(parts.flatMap(x=>x.items),all);assert.deepEqual(parts.at(-1),{number:5,start:101,end:103,items:[101,102,103]});
 assert.deepEqual(splitPrintParts([],25),[]);assert.equal(splitPrintParts(all,0).length,103);
});
test('splits original page ranges without gaps',()=>{
 assert.deepEqual(splitPdfPageRanges(53,25),[{number:1,start:1,end:25},{number:2,start:26,end:50},{number:3,start:51,end:53}]);
});
test('A4 compact print keeps original text, exact references and escapes untrusted content',()=>{
 const html=createBayanPrintHtml([{entry,text:'نصّ البيان\n<script>محتوى</script>'}],'جزء ١',defaultPrintPreferences);
 assert.match(html,/@page\{size:A4 portrait/);assert.match(html,/column-count:2/);
 assert.ok(html.includes('نصّ البيان\n&lt;script&gt;محتوى&lt;/script&gt;'));assert.ok(html.includes(entry.sourceUrl));assert.ok(html.includes(entry.date));assert.ok(!html.includes('<script>'));
 assert.throws(()=>createBayanPrintHtml([{entry:{...entry,sourceUrl:'javascript:evil'},text:'نص'}],'جزء',defaultPrintPreferences));
 assert.throws(()=>createBayanPrintHtml([{entry,text:''}],'جزء',defaultPrintPreferences));
});

test('formatting changes only CSS, not even one character of the source body',()=>{
 const text='بِسْمِ ٱللَّهِ — نصّ البيان  ۞\nسطر ثانٍ  & < >\n';
 for(const size of [.5,6.125,11,45.75,144]){
  const html=createBayanPrintHtml([{entry,text}],'جزء ١',{...defaultPrintPreferences,fontSize:size});
  const body=html.match(/<div class="body">([\s\S]*?)<\/div>/)?.[1];
  assert.equal(body?.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>'),text);
  assert.match(html,new RegExp('font-size:'+String(Math.round(size*100)/100).replace('.','\\.')+'pt'));
 }
});
