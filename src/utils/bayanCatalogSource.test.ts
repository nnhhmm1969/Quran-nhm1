import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('every catalogued Bayan has one unique original statement URL, across 2005–2026',()=>{
 const entries=JSON.parse(readFileSync(new URL('../../public/bayan-data/source-v1/catalog.json',import.meta.url),'utf8')) as {id:string;year:number;sourceUrl:string}[];
 assert.ok(entries.length>2900);assert.equal(new Set(entries.map(e=>e.year)).size,22);
 const seen=new Set<string>();
 for(const e of entries){const u=new URL(e.sourceUrl);assert.equal(u.origin,'https://nasser-alyamani.org');assert.equal(u.pathname,'/singlepost.php');assert.equal(u.searchParams.get('p'),e.id);assert.ok(!seen.has(u.href));seen.add(u.href);}
});
