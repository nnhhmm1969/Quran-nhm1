import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('every catalogued Bayan has one unique original statement URL, across 2005–2026',()=>{
 const entries=JSON.parse(readFileSync(new URL('../../public/bayan-data/source-v1/catalog.json',import.meta.url),'utf8')) as {id:string;year:number;sourceUrl:string}[];
 assert.ok(entries.length>2900);assert.equal(new Set(entries.map(e=>e.year)).size,22);
 const seen=new Set<string>();
 for(const e of entries){const u=new URL(e.sourceUrl);assert.equal(u.origin,'https://nasser-alyamani.org');assert.equal(u.pathname,'/singlepost.php');assert.equal(u.searchParams.get('p'),e.id);assert.ok(!seen.has(u.href));seen.add(u.href);}
});

import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {readdirSync} from 'node:fs';
const source=new URL('../../public/bayan-data/source-v1/',import.meta.url);
const sha=(value:string|Buffer)=>createHash('sha256').update(value).digest('hex');
test('all 2931 archived statement HTML snapshots preserve their digest and catalog source link',()=>{
 const catalog=JSON.parse(readFileSync(new URL('catalog.json',source),'utf8')) as {id:string;year:number;sourcePage:number;sourceUrl:string;verified:boolean}[];
 const byId=new Map(catalog.map(e=>[e.id,e]));const seen=new Set<string>();
 for(const file of readdirSync(source).filter(f=>/^20\d\d\.json\.gz$/.test(f))){
  const records=JSON.parse(gunzipSync(readFileSync(new URL(file,source))).toString()) as {id:string;html:string;htmlSha256:string;u:string[]}[];
  records.forEach((r,i)=>{const e=byId.get(r.id);assert.ok(e?.verified);assert.equal(e.year,Number(file.slice(0,4)));assert.equal(e.sourcePage,i+1);assert.ok(r.u.includes(e.sourceUrl));assert.equal(sha(r.html),r.htmlSha256);assert.ok(!seen.has(r.id));seen.add(r.id);});
 }
 assert.equal(seen.size,catalog.length);
});
test('all 22 archived original annual PDFs match pinned repository digests',()=>{
 const hashes=JSON.parse(readFileSync(new URL('../data/bayan-pdf-sha256.json',import.meta.url),'utf8')) as Record<string,string>;
 assert.equal(Object.keys(hashes).length,22);
 for(const [filename,digest] of Object.entries(hashes))assert.equal(sha(readFileSync(new URL('../../public/bayan-data/'+filename,import.meta.url))),digest,filename);
});
