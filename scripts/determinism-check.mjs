// Two empty output directories; exact byte comparison, not just hash equality.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,readdirSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import vm from 'node:vm';
const root=resolve('.'),evidence=join(root,'evidence/round11'),input='/home/hatch/workspace/makefun/kit/token-radar-01-kit/input/snapshot.json',first=join(evidence,'clean-build-a'),second=join(root,'out');
mkdirSync(evidence,{recursive:true});
const sha=b=>createHash('sha256').update(b).digest('hex'),protectedHashes=JSON.parse(readFileSync(join(evidence,'protected.json')));
function verifyProtected(){for(const [path,hash] of Object.entries(protectedHashes))assert.equal(sha(readFileSync(join(root,path))),hash,'protected file changed: '+path);}
function files(dir,prefix=''){return readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1).flatMap(e=>e.isDirectory()?files(join(dir,e.name),prefix+e.name+'/'):[prefix+e.name]);}
verifyProtected();
const savedArgs=process.argv;
try{for(const [i,directory] of [first,second].entries()){rmSync(directory,{recursive:true,force:true});mkdirSync(directory,{recursive:true});process.argv=[process.execPath,join(root,'main.ts'),'--input',input,'--output',directory];await import('../main.ts?round11-clean='+i);}}finally{process.argv=savedArgs;}
const paths=files(first);assert.deepEqual(paths,files(second),'artifact file set differs');
const manifest={};for(const path of paths){const a=readFileSync(join(first,path)),b=readFileSync(join(second,path));assert(a.equals(b),'non-deterministic bytes: '+path);manifest[path]={bytes:a.length,sha256:sha(a)};}
verifyProtected();
const sourceFiles=['main.ts','scripts/independent-fit.mjs','scripts/independent-round11.mjs','scripts/continuation-check.mjs','scripts/model-check.mjs','scripts/determinism-check.mjs',...files(join(root,'lib')).map(p=>'lib/'+p),...files(join(root,'dashboard')).map(p=>'dashboard/'+p)],dashboardBytes=files(join(second,'dashboard')).reduce((n,p)=>n+statSync(join(second,'dashboard',p)).size,0),ctx={window:{}};
vm.runInNewContext(readFileSync(join(second,'data.js'),'utf8'),ctx);const data=ctx.window.RADAR;
writeFileSync(join(evidence,'metrics.json'),JSON.stringify({rank1:{slug:data.rows[0].slug,name:data.rows[0].name,implied_value_usd:data.rows[0].implied_value_usd,launch_value_usd:data.rows[0].launch_value_usd,token_odds:data.rows[0].token_odds,rank_range:data.rows[0].rank_range},rows:data.board_size,value:data.calibration.value,odds:{...data.calibration.odds,records:undefined},terms:data.model,ledger:{total:data.ledger.total,ranked:data.ledger.ranked,live:data.ledger.live,excluded:data.ledger.excluded},farm_now:data.farm_now,integrity:data.integrity,dashboard_bytes:dashboardBytes},null,2)+'\n');
const report={passed:true,comparison:'Buffer.equals for every artifact in two initially empty output directories',first:'evidence/round11/clean-build-a',second:'out',snapshot_sha256:sha(readFileSync(input)),files:manifest,artifact_count:paths.length,dashboard_bytes:dashboardBytes,protected_hashes:protectedHashes,source_sha256:Object.fromEntries(sourceFiles.map(p=>[p,sha(readFileSync(join(root,p)))]))};
writeFileSync(join(evidence,'determinism.json'),JSON.stringify(report,null,2)+'\n');
console.log(`PASS two clean builds: ${paths.length} files byte-identical; dashboard ${dashboardBytes} bytes; protected vendor, checker, proof and PNGs unchanged`);
