// Real Chromium only. Capture to a temporary directory, verify, then replace all PNGs together.
// Uses the DevTools pipe and Node's standard library; no browser-driver package is required.
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFileSync,existsSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import vm from 'node:vm';
const root=resolve('.'),out=join(root,'out'),snapshot=process.env.SNAPSHOT_PATH||'/home/hatch/workspace/makefun/kit/token-radar-01-kit/input/snapshot.json';
const executable=process.env.CHROMIUM||['/usr/local/bin/chromium','/usr/bin/google-chrome','/usr/bin/chromium','/opt/meta-chromium/chrome'].find(existsSync);
assert(executable,'Set CHROMIUM to a real Chrome/Chromium executable');
function build(){const r=spawnSync(process.execPath,['main.ts','--input',snapshot,'--output',out],{cwd:root,encoding:'utf8'});assert.equal(r.status,0,r.stderr);process.stdout.write(r.stdout);}
build();
const ctx={window:{}};vm.runInNewContext(readFileSync(join(out,'data.js'),'utf8'),ctx);const data=ctx.window.RADAR;
const temp=mkdtempSync(join(tmpdir(),'token-radar-chromium-')),profile=join(temp,'profile');
const policyPath='/var/lib/hatch-browser/rootfs-base/usr/share/hatch/chromium/webgl-allowed-domains.txt';
// Preserve the installed browser's immutable domain policy when using the VM's cached Chromium.
const policyArgs=executable==='/opt/meta-chromium/chrome'&&existsSync(policyPath)?['--hatch-webgl-allowed-domains-file='+policyPath,'--hatch-webgl-allowed-domains-sha256='+createHash('sha256').update(readFileSync(policyPath)).digest('hex')]:[];
const browser=spawn(executable,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-crashpad-for-testing','--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-component-update','--disable-sync','--hide-scrollbars','--force-device-scale-factor=1','--remote-debugging-pipe','--user-data-dir='+profile,...policyArgs,'about:blank'],{cwd:temp,stdio:['ignore','ignore','pipe','pipe','pipe']});
let stderr='',buffer='',nextId=0;const pending=new Map();
function rejectAll(error){for(const {reject,timer} of pending.values()){clearTimeout(timer);reject(error);}pending.clear();}
browser.stderr.on('data',chunk=>{stderr=(stderr+chunk.toString()).slice(-5000);});
for(const pipe of [browser.stdio[3],browser.stdio[4]])pipe.on('error',e=>rejectAll(new Error(`Chromium DevTools pipe failed: ${e.message}. ${stderr}`)));
browser.on('error',e=>rejectAll(e));browser.on('exit',(code,signal)=>rejectAll(new Error(`Chromium exited (${code??signal}). ${stderr}`)));
browser.stdio[4].on('data',chunk=>{buffer+=chunk.toString();let i;while((i=buffer.indexOf('\0'))>=0){const raw=buffer.slice(0,i);buffer=buffer.slice(i+1);if(!raw)continue;const message=JSON.parse(raw),p=pending.get(message.id);if(p){clearTimeout(p.timer);pending.delete(message.id);message.error?p.reject(new Error(JSON.stringify(message.error))):p.resolve(message.result);}}});
function command(method,params={},sessionId){return new Promise((resolve,reject)=>{const id=++nextId,timer=setTimeout(()=>{pending.delete(id);reject(new Error(`${method} timed out. ${stderr}`));},15000);pending.set(id,{resolve,reject,timer});browser.stdio[3].write(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})})+'\0');});}
let session;const c=(method,params={})=>command(method,params,session);
async function evaluate(expression){const r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails));return r.result.value;}
async function waitFor(expression){const deadline=Date.now()+10000;while(Date.now()<deadline){if(await evaluate(expression))return;await new Promise(r=>setTimeout(r,50));}throw new Error('Page condition timed out: '+expression);}
const base=pathToFileURL(join(out,'dashboard/index.html')).href;
async function open(hash){await c('Page.navigate',{url:base+hash});await waitFor('!!window.RADAR && !!document.querySelector(".top")');await evaluate('document.fonts.ready.then(()=>true)');}
function validPng(bytes){assert(bytes.length<=524288,`Screenshot is ${bytes.length} bytes`);assert.equal(bytes.readUInt32BE(16),1440);assert.equal(bytes.readUInt32BE(20),1200);}
const views=[];
async function shot(name,kind,checks){await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');const r=await c('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,fromSurface:true});const bytes=Buffer.from(r.data,'base64');validPng(bytes);writeFileSync(join(temp,name),bytes);views.push({name,view:kind,hash:await evaluate('location.hash'),checks});console.log(`CAPTURE ${name}: real Chromium, 1440x1200, ${bytes.length} bytes`);}
try{
  const version=await command('Browser.getVersion');
  const target=await command('Target.createTarget',{url:'about:blank'});session=(await command('Target.attachToTarget',{targetId:target.targetId,flatten:true})).sessionId;
  await c('Page.enable');await c('Runtime.enable');await c('Network.enable');await c('Network.setBlockedURLs',{urls:['http://*','https://*']});
  await c('Emulation.setDeviceMetricsOverride',{width:1440,height:1200,deviceScaleFactor:1,mobile:false});
  await open('#/board');
  const board=await evaluate(`({count:document.querySelectorAll('tbody tr[data-detail]').length,slugs:[...document.querySelectorAll('tbody tr[data-detail]')].map(e=>e.dataset.detail),name:document.querySelector('tbody .protocol a').textContent,value:document.querySelector('tbody .value').title,overflow:document.documentElement.scrollWidth>innerWidth})`);
  assert.equal(board.count,data.rows.length);assert.deepEqual(board.slugs,Array.from(data.rows,r=>r.slug));assert.equal(board.name,data.rows[0].name);assert.equal(board.value,new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(data.rows[0].implied_value_usd));assert(!board.overflow);
  await shot('01-board.png','board',['All ranked rows match board.json order','Rank 1 name and exact value match','No horizontal page overflow']);
  await evaluate(`document.querySelector('[data-sort="tvl"]').click();true`);let tvls=await evaluate(`[...document.querySelectorAll('tbody tr[data-detail]')].map(e=>window.RADAR.rows.find(r=>r.slug===e.dataset.detail).tvl_usd)`);assert(tvls.every((x,i)=>i===0||x<=tvls[i-1]));
  await evaluate(`document.querySelector('[data-sort="tvl"]').click();true`);tvls=await evaluate(`[...document.querySelectorAll('tbody tr[data-detail]')].map(e=>window.RADAR.rows.find(r=>r.slug===e.dataset.detail).tvl_usd)`);assert(tvls.every((x,i)=>i===0||x>=tvls[i-1]));
  await evaluate(`document.querySelector('#q').value='zzzz-no-such-protocol';document.querySelector('#q').dispatchEvent(new Event('input',{bubbles:true}));true`);assert(await evaluate(`document.querySelector('.empty').textContent.includes('No matching protocols')`));await evaluate(`document.querySelector('[data-reset]').click();true`);
  await open('#/model');assert(await evaluate(`document.body.textContent.includes(window.RADAR.board_size+' / '+window.RADAR.board_size)&&document.body.textContent.includes('Matches to < $0.00001')`));
  await evaluate(`document.querySelector('[data-tune="capital"]').value='.5';document.querySelector('[data-tune="capital"]').dispatchEvent(new Event('input',{bubbles:true}));true`);assert(await evaluate(`document.querySelector('#scenario-delta').textContent.startsWith('-')`));
  await open('#/live');assert.equal(await evaluate(`document.querySelectorAll('tbody tr').length`),data.live.length);assert.equal(await evaluate(`document.querySelectorAll('[data-detail]').length`),0);
  // Check every detail route using the rendered DOM and the exact submitted plan strings.
  for(const row of data.rows){
    await evaluate(`location.hash=${JSON.stringify('#/detail/'+encodeURIComponent(row.slug))};true`);await waitFor(`document.querySelector('.detailtitle h1')?.textContent===${JSON.stringify(row.name)}`);
    const proof=await evaluate(`(()=>{const r=window.RADAR.rows.find(r=>r.slug===${JSON.stringify(row.slug)}),items=[...document.querySelectorAll('.steps li')];return {verified:document.querySelector('.scorebox').textContent.includes('✓ Recomputed'),value:document.querySelector('.scorebox small').textContent.includes(new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(r.implied_value_usd)),steps:items.length===r.farm_steps.length&&items.every((li,i)=>{const s=r.farm_steps[i],at=s.indexOf(' Cost: '),tail=s.slice(at+7).split('. Time: '),meta=[...li.querySelectorAll('.stepmeta span')];return li.querySelector('p').textContent===s.slice(0,at)&&meta[0].textContent.trim()==='COST '+tail[0]&&meta[1].textContent.trim()==='TIME '+tail[1];})};})()`);
    assert(proof.verified&&proof.value&&proof.steps,`${row.slug}: DOM does not match board.json`);
  }
  console.log(`PASS Chromium interactions: sorting both directions, search/empty/reset, live split, sensitivity, ${data.rows.length} exact detail plans and values`);
  await open('#/board');await evaluate(`document.querySelector('tbody tr[data-detail]').click();true`);await waitFor(`document.querySelector('.detailtitle h1')?.textContent===${JSON.stringify(data.rows[0].name)}`);
  assert(await evaluate(`document.querySelector('.plancard').getBoundingClientRect().bottom<=innerHeight-5`),'The complete farm plan does not fit; adjust layout before capturing');
  await shot('02-detail-rank-1.png','detail',['Rank 1 opened through the board','Exact value and six farm strings match board.json','Full six-step plan fits the viewport']);
  await open('#/board');
  await evaluate(`document.querySelector('#category').value='Risk Curators';document.querySelector('#category').dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('#chain').value='Base';document.querySelector('#chain').dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('[data-scope="watchlist"]').click();true`);
  const expected=Array.from(data.rows).filter(r=>r.category==='Risk Curators'&&r.chains.includes('Base')&&data.watchlist_slugs.includes(r.slug)).map(r=>r.slug),actual=await evaluate(`[...document.querySelectorAll('tbody tr[data-detail]')].map(e=>e.dataset.detail)`);assert(expected.length>0);assert.deepEqual(actual,expected);
  await shot('03-filtered.png','filtered',[`${expected.length} combined category/network/watchlist matches`,'Original global ranks preserved','Selected controls and rows agree']);
  for(const view of views)copyFileSync(join(temp,view.name),join(root,'screenshots',view.name));
  build();
  const sha=path=>createHash('sha256').update(readFileSync(path)).digest('hex'),paths=['board.json','data.js',...readdirSync(join(out,'dashboard')).sort().map(n=>'dashboard/'+n)];
  const inputs=Object.fromEntries(paths.map(p=>[p,sha(join(out,p))])),images=Object.fromEntries(views.map(v=>[v.name,sha(join(root,'screenshots',v.name))]));
  writeFileSync(join(root,'screenshots-proof.json'),JSON.stringify({model_version:data.model_version,engine:version.product,viewport:{width:1440,height:1200},inputs,images,views},null,2)+'\n');
  console.log('PASS fresh screenshots: Chromium pixels + DOM checks recorded in screenshots-proof.json; rebuilt dossier includes the new captures');
}finally{browser.kill('SIGTERM');rmSync(temp,{recursive:true,force:true});}
