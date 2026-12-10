import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildDossier } from '../vendor/makefun-board.ts';

const root=resolve('.'), out=join(root,'out');
const snap=JSON.parse(readFileSync('/home/hatch/workspace/makefun/kit/token-radar-01-kit/input/snapshot.json','utf8'));
const board=JSON.parse(readFileSync(join(out,'board.json'),'utf8')).rows;
assert(board.length>=100&&board.length<=4000,`board size ${board.length}`);
const sorted=[...board].sort((a,b)=>a.rank-b.rank);
assert.deepEqual(sorted.map(r=>r.rank),Array.from({length:board.length},(_,i)=>i+1),'ranks must be exactly 1..N');
for(let i=1;i<sorted.length;i++)assert(sorted[i-1].implied_value_usd>=sorted[i].implied_value_usd,`value rises at rank ${i+1}`);
const slugs=new Set(board.map(r=>r.slug));
assert.equal(slugs.size,board.length,'slugs must be unique');
for(const slug of snap.watchlist)assert(slugs.has(slug),`watchlist slug missing: ${slug}`);
for(const r of board){assert(Array.isArray(r.farm_steps)&&r.farm_steps.length>=3&&r.farm_steps.length<=12,`${r.slug}: farm step count`);for(const step of r.farm_steps)assert(typeof step==='string'&&step.trim().length>=20&&step.trim().length<=600,`${r.slug}: farm step length ${step?.length}`);}
const dash=join(out,'dashboard'), files=[];
function walk(dir,prefix=''){for(const e of readdirSync(dir,{withFileTypes:true})){const rel=prefix?`${prefix}/${e.name}`:e.name;if(e.isDirectory())walk(join(dir,e.name),rel);else files.push(rel);}}
walk(dash);
assert(files.includes('index.html'),'dashboard index.html missing');
assert(files.some(x=>x.endsWith('.css')),'dashboard CSS missing');
assert(files.some(x=>x.endsWith('.js')),'dashboard JavaScript missing');
const dashBytes=files.reduce((n,x)=>n+statSync(join(dash,x)).size,0);assert(dashBytes<65536,`dashboard source is ${dashBytes} bytes`);
for(const file of files){const source=readFileSync(join(dash,file),'utf8');assert(!/https?:\/\//i.test(source),`${file}: contains an HTTP URL`);}
const shots=join(root,'screenshots');const pngs=readdirSync(shots).filter(x=>x.endsWith('.png')).sort();assert.equal(pngs.length,3,`found ${pngs.length} PNG screenshots`);
for(const name of pngs){const path=join(shots,name),buf=readFileSync(path);assert(buf.length<=524288,`${name}: ${buf.length} bytes`);assert(buf.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),`${name}: invalid PNG signature`);const w=buf.readUInt32BE(16),h=buf.readUInt32BE(20);assert(Math.max(w,h)<=1440,`${name}: long side ${Math.max(w,h)}`);assert(Math.min(w,h)>=800,`${name}: short side ${Math.min(w,h)}`);console.log(`PASS screenshot ${name}: ${w}x${h}, ${buf.length} bytes`);}
const dossierPath=join(out,'dossier.json');assert(statSync(dossierPath).isFile(),'dossier.json missing');const expected=Buffer.from(buildDossier(out,{text_max_bytes:65536}));const actual=readFileSync(dossierPath);assert(actual.equals(expected),'dossier.json does not match buildDossier output');
console.log(`PASS board: ${board.length} unique rows, ranks 1..${board.length}, descending implied value`);
console.log(`PASS coverage: ${snap.watchlist.length}/${snap.watchlist.length} watchlist slugs`);
console.log(`PASS farm plans: ${board.length} rows, ${board[0].farm_steps.length} steps each, 20..600 characters`);
console.log(`PASS dashboard: ${files.join(', ')}; ${dashBytes} source bytes; no HTTP URLs`);
console.log(`PASS dossier: ${actual.length} bytes and byte-identical to buildDossier`);
