import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {auditMintPlans,mintPlanEvidence} from './plan-audit.mjs';
import {ageDays,buildBoard,calibrateModel,isRankable,MODEL,MODEL_VERSION,momentum,parseSnapshot,scoreProtocol,seasonedTvl,tvlShape} from '../lib/model.ts';
const snapshot=parseSnapshot(readFileSync(process.argv[2]||'/home/hatch/workspace/makefun/kit/token-radar-01-kit/input/snapshot.json','utf8'));
const {model,calibration}=calibrateModel(snapshot),board=buildBoard(snapshot,model),index=new Map(snapshot.protocols.map(p=>[p.slug,p]));
assert.deepEqual(JSON.parse(readFileSync('out/board.json','utf8')).rows,board,'out/board.json is stale; run the build');
assert.equal(calibration.kind,'peer-median');assert(calibration.sample_size>=8);
assert.equal(new Set(calibration.peers.map(p=>p.gecko_id)).size,calibration.sample_size,'calibration double-counts a token');
const residual=p=>p.mcap_usd/(tvlShape(seasonedTvl(p),model)*momentum(p.change_7d,model));
const sorted=calibration.peers.map(residual).sort((a,b)=>a-b),mid=(sorted.length-1)/2;
assert.equal(model.tvl_anchor,(sorted[Math.floor(mid)]+sorted[Math.ceil(mid)])/2);
assert.deepEqual(calibrateModel({...snapshot,protocols:snapshot.protocols.slice().reverse()}),{model,calibration},'calibration depends on input order');
assert.deepEqual(buildBoard({...snapshot,protocols:snapshot.protocols.slice().reverse()},model),board,'board depends on input order');
const shared=calibration.peers[0],original=index.get(shared.slug),duplicate={...original,slug:'duplicate-peer-for-test',name:'Duplicate peer',tvl_usd:original.tvl_usd/2,mcap_usd:original.mcap_usd*1000};
assert.equal(calibrateModel({...snapshot,protocols:[...snapshot.protocols,duplicate]}).model.tvl_anchor,model.tvl_anchor,'shared token counted twice');
const outlier=calibration.peers.reduce((a,b)=>residual(a)>residual(b)?a:b);
assert.equal(calibrateModel({...snapshot,protocols:snapshot.protocols.map(p=>p.slug===outlier.slug?{...p,mcap_usd:p.mcap_usd*1e6}:p)}).model.tvl_anchor,model.tvl_anchor,'one already-extreme multiple moved the median');
for(const row of board){const p=index.get(row.slug),score=scoreProtocol(p,snapshot.as_of,model);assert.equal(row.implied_value_usd,score.implied);assert(isRankable(p,snapshot.watchlist.includes(p.slug)));assert(row.model.growth_score>=.8026&&row.model.growth_score<=1.1974);assert(row.plan.spend_cap_usd===row.plan.gas_cap_usd+row.plan.product_fee_cap_usd);if(!row.plan.transaction_budget)assert(row.plan.active_minutes===70+5*Math.ceil(row.plan.hold_days/7));for(const step of row.farm_steps){assert(step.includes(' Cost: ')&&step.includes('. Time: '));assert(step.length>=20&&step.length<=600);}}
const mintRows=board.filter(r=>r.plan.workflow==='Collateralized mint'),planAudit=auditMintPlans(board);
assert(mintRows.length>0);assert.equal(planAudit.fully_budgeted_plans,mintRows.length);assert.equal(planAudit.gas_allowance_shortfall_usd,0);
for(const row of mintRows){
  const e=mintPlanEvidence(row),ledger=row.plan.transaction_budget;
  assert(ledger,`${row.slug}: no inspectable action budget`);assert.equal(ledger.gas_action_cap_usd,e.unit);
  assert.equal(ledger.stages.length,4);assert.deepEqual(ledger.stages.map(s=>s.actions.length),e.counts);
  assert.deepEqual(ledger.stages.map(s=>s.active_minutes),e.minutes.slice(1));
  assert(ledger.stages.every(s=>s.actions.every(a=>typeof a==='string'&&a.length>10)));
  assert.equal(row.plan.setup_actions,e.counts[1]);assert.equal(row.plan.exit_actions,e.counts[3]);
  assert(row.farm_steps[0].includes('research-only'));assert(row.farm_steps[2].includes('reserve all minted tokens for repayment'));
  assert(row.farm_steps[3].includes('25% of debt'));assert(row.farm_steps[3].includes("protocol's stricter limit"));
  // A regression to the old single funding call, two-action setup, one-action
  // probe and three-action exit must fail despite internally consistent totals.
  const legacy=structuredClone(row),unit=e.unit;
  legacy.plan.gas_cap_usd=7*unit;legacy.plan.spend_cap_usd=7*unit+legacy.plan.product_fee_cap_usd;
  legacy.farm_steps[1]=legacy.farm_steps[1].replace(/funding gas up to \$\d+ for \d+ funding actions/,`funding gas up to $${unit} for 1 funding actions`);
  legacy.farm_steps[2]=legacy.farm_steps[2].replace(/gas up to \$\d+ for \d+ setup actions/,`gas up to $${2*unit} for 2 setup actions`);
  legacy.farm_steps[3]=legacy.farm_steps[3].replace(/gas up to \$\d+ for \d+ probe actions/,`gas up to $${unit} for 1 probe actions`);
  legacy.farm_steps[5]=legacy.farm_steps[5].replace(/gas up to \$\d+ for \d+ exit\/revoke actions/,`gas up to $${3*unit} for 3 exit/revoke actions`);
  const regressed=mintPlanEvidence(legacy);assert(regressed.consistent);assert(!regressed.covered);assert.equal(regressed.shortfall,6*unit);
}
console.log(`PASS farm realism: ${planAudit.fully_budgeted_plans}/${mintRows.length} mint plans cover the debt lifecycle; stage text, gas, time and action ledgers reconcile; legacy underbudget is rejected`);
const p=index.get(board[0].slug),score=scoreProtocol(p,snapshot.as_of,model);
assert.equal(scoreProtocol({...p,name:'Unrelated identity',slug:'unrelated',category:'Lending',chains:['Only one']},snapshot.as_of,model).implied,score.implied,'identity, category or chain count changed valuation');
assert(!isRankable({...p,category:'CEX'},true));assert(!isRankable({...p,name:'Wrapped Example'},true));assert(!isRankable({...p,symbol:'LIVE'}));assert(!isRankable({...p,gecko_id:'recorded-token'}));assert(!isRankable({...p,mcap_usd:1}));
assert.equal(momentum(null),1);assert.equal(momentum(1e100),momentum(50));assert.equal(momentum(-1e100),momentum(-50));
assert.equal(ageDays(snapshot.as_of,'2099-01-01'),0);assert.equal(scoreProtocol({...p,listed_at:null},snapshot.as_of,model).ageScore,1);
assert(scoreProtocol({...p,listed_at:snapshot.as_of},snapshot.as_of,model).implied<score.implied);
assert(scoreProtocol({...p,tvl_usd:p.tvl_usd*2},snapshot.as_of,model).implied>score.implied);
assert.equal(seasonedTvl({...p,change_7d:-50}),p.tvl_usd);assert.equal(seasonedTvl({...p,change_7d:300}),p.tvl_usd/2);
assert.equal(calibrateModel({...snapshot,protocols:[]}).calibration.kind,'fallback');assert.equal(calibrateModel({...snapshot,protocols:[]}).model.tvl_anchor,MODEL.tvl_anchor);
console.log(`PASS model: ${board.length} recomputed rows, ${calibration.sample_size} deduplicated peers, outlier resistance, exclusions, missing data, budgets, stable ordering`);
// Exercise the actual frontend arithmetic and route templates in a DOM-free harness.
// This verifies logic; it is deliberately not screenshot or browser-render evidence.
let markup='';const handlers={};
const app={get innerHTML(){return markup;},set innerHTML(s){markup=s;},querySelectorAll(){return [];}};
const location={hash:'#/board'},window={addEventListener(event,fn){handlers[event]=fn;}};
const context=vm.createContext({window,document:{getElementById(id){return id==='app'?app:null;},querySelectorAll(){return[];}},location,history:{replaceState(){}},scrollTo(){},URLSearchParams,Intl});
vm.runInContext(readFileSync('out/data.js','utf8'),context);vm.runInContext(readFileSync('out/dashboard/model-audit.js','utf8'),context);
const source=readFileSync('dashboard/app.js','utf8');
vm.runInContext(source.replace('\n})();','\nwindow.TEST={impliedOf,peerAnchor,distribution,valueParts,state,filtered,sorted,render,matches,peerMatch};\n})();'),context);
const ui=window.TEST;assert(ui,'frontend test instrumentation not installed');assert.equal(ui.matches,board.length);assert(ui.peerMatch);assert.equal(window.RADAR.model_version,MODEL_VERSION);
const dist=ui.distribution;
assert.equal(dist.peers.length,calibration.sample_size);assert.equal(dist.bins.reduce((n,b)=>n+b.count,0),calibration.sample_size,'histogram lost a peer');
const edges=[0,1e6,3e6,1e7,3e7,1e8,3e8,Infinity];
for(let i=0;i<dist.bins.length;i++)assert.equal(dist.bins[i].count,sorted.filter(x=>x>=edges[i]&&x<edges[i+1]).length,'peer in wrong residual bin');
assert.equal(dist.q1,calibration.anchor_q1_usd);assert.equal(dist.q3,calibration.anchor_q3_usd);
assert.equal(dist.minimum,sorted[0]);assert.equal(dist.maximum,sorted.at(-1));
const omitted=calibration.peers.map(p=>calibrateModel({...snapshot,protocols:snapshot.protocols.filter(x=>x.slug!==p.slug)}).model.tvl_anchor);
assert.equal(dist.leaveMin,Math.min(...omitted));assert.equal(dist.leaveMax,Math.max(...omitted));
for(let i=1;i<dist.peers.length;i++)assert(dist.peers[i-1].residual<=dist.peers[i].residual);
for(const row of board)assert.equal(ui.impliedOf(row),row.implied_value_usd,`${row.slug}: frontend arithmetic mismatch`);
assert(markup.includes(`${board.length} protocols`));
Object.assign(ui.state,{view:'board',category:'Risk Curators',chain:'Base',scope:'watchlist'});const expected=board.filter(r=>r.category==='Risk Curators'&&r.chains.includes('Base')&&snapshot.watchlist.includes(r.slug));assert.equal(ui.filtered().length,expected.length);ui.render();for(const r of expected)assert(markup.includes(`data-detail="${r.slug}"`));assert(markup.includes(`${expected.length} / ${board.length} match`));
Object.assign(ui.state,{category:'all',chain:'all',scope:'all',q:'zzzz-no-such-protocol'});ui.render();assert(markup.includes('No matching protocols'));
Object.assign(ui.state,{q:'',sort:'tvl',dir:1});const ordered=ui.sorted(ui.filtered());for(let i=1;i<ordered.length;i++)assert(ordered[i].tvl_usd>=ordered[i-1].tvl_usd);
for(const row of board){Object.assign(ui.state,{view:'detail',slug:row.slug});ui.render();assert(markup.includes(usd(row.implied_value_usd)));assert(markup.includes('✓ Recomputed'));assert.equal((markup.match(/<li>/g)||[]).length,6);assert(!/undefined|NaN|Value mismatch/.test(markup));if(row.plan.transaction_budget){assert(markup.includes('Gas action budget · 13 calls'));assert(markup.includes('research-only: $0 spend / 15 min'));for(const stage of row.plan.transaction_budget.stages){assert(markup.includes(stage.stage+' · up to '+stage.actions.length+' calls'));for(const action of stage.actions)assert(markup.includes(action));}}else assert(!markup.includes('class="transactionbudget"'));}
Object.assign(ui.state,{view:'model'});ui.render();assert(markup.includes(board.length+' / '+board.length));assert(markup.includes('Matches to &lt;')||markup.includes('Matches to <'));assert(!/undefined|NaN|Mismatch/.test(markup));
assert(markup.includes('Peer dispersion & influence'));assert.equal((markup.match(/class="peerbin"/g)||[]).length,7);assert(markup.includes((calibration.anchor_q3_usd/calibration.anchor_q1_usd).toFixed(2)+'× range'));
for(const p of calibration.peers)assert(markup.includes(p.slug),'peer omitted from residual inspection');
Object.assign(ui.state,{view:'live',category:'all',chain:'all',scope:'all',q:'',sort:'mcap'});ui.render();assert(markup.includes('Recorded token market caps'));assert(!markup.includes('data-detail='));
console.log(`PASS frontend logic: every value and detail template, peer median, all histogram bins and influence bounds, combined filters, sorting, empty and trading-token views (no Chromium render claimed)`);
function usd(n){return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);}
