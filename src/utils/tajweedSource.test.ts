import {test} from 'node:test';import assert from 'node:assert/strict';
import {parseTajweedSource,matchesApprovedVerse} from './tajweedSource';
test('source annotations keep every approved Quran character and remove only the documented verse medallion',()=>{const s=parseTajweedSource('قُ<tajweed class=qalqalah>لْ</tajweed> <span class=end>١</span>');assert.equal(s[1].rule,'qalqalah');assert.ok(matchesApprovedVerse(s,'قُلْ'));assert.equal(matchesApprovedVerse(s,'قُلُ'),false);});
test('unknown markup and injected attributes are refused',()=>{assert.throws(()=>parseTajweedSource('<img src=x>'));assert.throws(()=>parseTajweedSource('<tajweed class=ghunnah onclick=x>نّ</tajweed>'));assert.throws(()=>parseTajweedSource('<tajweed class=made_up>نّ</tajweed>'));});
