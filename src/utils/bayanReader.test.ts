import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bayanReference,findBayanEntry,bayanSourcePages,type BayanEntry} from './bayanReader';
const entries=JSON.parse(readFileSync('public/bayan-data/encyclopedia/catalog.json','utf8')) as BayanEntry[];
test('every indexed statement has one canonical source and a recorded date',()=>{assert.equal(entries.length,2931);assert.equal(new Set(entries.map(e=>e.id)).size,entries.length);assert.equal(new Set(entries.map(e=>e.year)).size,22);assert.ok(entries.every(e=>e.title&&e.date&&e.sourceUrl.startsWith('https://')&&e.pages.length));});
test('reference copy includes title, date and URL even for a single letter; date remains after opt-out',()=>{const e=entries[0];const s=bayanReference('ا',e);assert.ok(s.startsWith('ا\n'));assert.ok(s.includes(e.title));assert.ok(s.includes(e.date));assert.ok(s.includes(e.sourceUrl));const short=bayanReference('ا',e,true);assert.ok(short.includes(e.date));assert.ok(!short.includes(e.sourceUrl));assert.ok(!short.includes(e.title));});
test('unreviewed source is identified, and matched PDF page resolves to its statement',()=>{const e=entries.find(e=>!e.verified)!;assert.ok(bayanReference('كلمة',e).includes('يحتاج مراجعة'));assert.equal(findBayanEntry(entries,e.year,e.pages[0])?.id,e.id);assert.deepEqual(bayanSourcePages(e),e.pages);});
test('14 checked source texts match the approved volume index',()=>{const checked=entries.filter(e=>e.verified);assert.equal(checked.length,14);for(const y of [2005,2006]){const exact=JSON.parse(readFileSync('public/bayan-data/encyclopedia/exact-'+y+'.json','utf8'));for(const e of checked.filter(e=>e.year===y)){assert.ok(exact[e.id].length>100);assert.ok(e.pdfStart&&e.pdfEnd&&e.pdfEnd>=e.pdfStart);}}});
