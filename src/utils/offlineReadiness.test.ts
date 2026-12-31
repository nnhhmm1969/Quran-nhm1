import {test} from 'node:test';import assert from 'node:assert/strict';
import {countOfflineYears,expectedBayanPaths} from './offlineReadiness';
import {createLocalTopicMatcher,localTopicTerms} from './localTopics';
import {placeLoupe} from '../components/SelectionMagnifier';
test('offline counts distinguish PDFs from text and require all index members',()=>{
 const p=new Set(['/bayan-data/source-v1/2005.json.gz','/bayan-data/bayanat_for_2006.pdf','/bayan-data/bayanat_for_2007.pdf']);assert.deepEqual(countOfflineYears(p),{textYears:1,pdfYears:2});
 assert.equal(expectedBayanPaths({a:'x.png',b:'x.png'}).images.length,1);assert.equal(expectedBayanPaths().text.length,27);
});
test('local related topics return actual matched vocabulary without guessing corrections',()=>{
 assert.ok(localTopicTerms('الطمأنينة').includes('السكينه'));const t=createLocalTopicMatcher('الطمأنينة').match('ألا بذكر الله تطمئن القلوب');assert.ok(t?.words.includes('تطمين'));assert.equal(t?.corrections.length,0);assert.equal(createLocalTopicMatcher('شيء مجهول').match('تطمئن القلوب'),undefined);
});
test('magnifier remains within a narrow phone screen and moves below near the top',()=>{
 const a=placeLoupe({x:10,y:30},218,86,{width:320,height:650});assert.equal(a.left,8);assert.ok(a.top>30&&a.left+a.width<=312);
 const b=placeLoupe({x:315,y:600},218,86,{width:320,height:650});assert.ok(b.top<600&&b.left+b.width<=312);
});
