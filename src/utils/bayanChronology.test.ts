import test from 'node:test';
import assert from 'node:assert/strict';
import {bayanDateKey,chronology} from './bayanChronology';
import type {BayanEntry} from './bayanReader';
const e=(date:string,id:string):BayanEntry=>({id,date,year:2026,pages:[+id],sourcePage:+id,sourceUrl:'',title:id,verified:true});
test('annual index sorts known dates in either order and never invents an unknown date',()=>{
 const dates=[e('31-12-2026','1'),e('01-01-2026','2'),e('','3'),e('31-02-2026','4'),e('07-02-2026','5')];
 assert.equal(bayanDateKey(dates[3]),null);
 assert.deepEqual([...dates].sort((a,b)=>chronology(a,b)).map(x=>x.id),['2','5','1','3','4']);
 assert.deepEqual([...dates].sort((a,b)=>chronology(a,b,true)).map(x=>x.id),['1','5','2','3','4']);
});
