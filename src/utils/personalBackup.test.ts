import {test} from 'node:test';
import assert from 'node:assert/strict';
import {encryptPersonalBackup,decryptPersonalBackup,validatePersonalBackup,mergePersonalBackup,type PersonalBackup} from './personalBackup';
import {emptyHifz,rateVerse} from './hifz';
const make=():PersonalBackup=>({version:1,notes:[],markers:{memorized:[],review:[],favorite:['1:1']},hifz:emptyHifz()});
test('portable backup is encrypted, authenticated and decrypted only with the password',async()=>{
 const original=make();const now='2026-12-21T11:00:00Z';original.notes.push({id:'my-note',kind:'recording',text:'private-note',audioDataUrl:'data:audio/webm;base64,AA==',location:{scope:'ayah',surah:1,ayah:1},createdAt:now,updatedAt:now});
 const bytes=await encryptPersonalBackup(original,'strong phrase');assert.equal(new TextDecoder().decode(bytes).includes('private-note'),false);
 assert.deepEqual(JSON.parse(JSON.stringify(await decryptPersonalBackup(bytes,'strong phrase'))),original);
 await assert.rejects(decryptPersonalBackup(bytes,'wrong phrase'));const tampered=bytes.slice();tampered[tampered.length-1]^=1;await assert.rejects(decryptPersonalBackup(tampered,'strong phrase'));
});
test('portable backup refuses out of range verses and non-audio markup',()=>{const x=make();x.markers.favorite=['1:99'];assert.throws(()=>validatePersonalBackup(x));const bad=make();bad.notes.push({id:'x',kind:'recording',text:'',audioDataUrl:'data:text/html;base64,AA==',location:{scope:'ayah',surah:1,ayah:1},createdAt:'2026-12-21',updatedAt:'2026-12-21'});assert.throws(()=>validatePersonalBackup(bad));});
test('portable restore unions markers and progress and preserves existing conflicting records',()=>{const a=make(),b=make();b.markers.favorite=['1:2'];a.hifz=rateVerse(a.hifz,'1:1','good',3,0);b.hifz=rateVerse(b.hifz,'1:1','again',5,0);b.hifz=rateVerse(b.hifz,'1:2','hard',5,0);const c=mergePersonalBackup(a,b);assert.deepEqual(c.markers.favorite,['1:1','1:2']);assert.equal(c.hifz.entries['1:1'].rating,'good');assert.equal(c.hifz.entries['1:2'].rating,'hard');});
