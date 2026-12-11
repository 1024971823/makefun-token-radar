// Reproducible Round 7 model audit; no network, random draws or artifact mutations.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ageDays,buildBoard,calibrateModel,isPreToken,isRankable,MODEL_VERSION,momentum,parseSnapshot,quantile,scoreProtocol,seasonedTvl,tvlShape} from '../lib/model.ts';

const snapshot=parseSnapshot(readFileSync(process.argv[2]||'/home/hatch/workspace/makefun/kit/token-radar-01-kit/input/snapshot.json','utf8'));
const {model,calibration}=calibrateModel(snapshot),board=buildBoard(snapshot,model);
assert.equal(calibration.kind,'peer-median','This audit requires a usable peer cohort');
const peers=calibration.peers,index=new Map(snapshot.protocols.map(p=>[p.slug,p])),slugs=new Set(board.map(r=>r.slug));
const residual=(p,m=model)=>p.mcap_usd/(tvlShape(seasonedTvl(p),m)*momentum(p.change_7d,m));
const anchor=protocols=>calibrateModel({...snapshot,protocols}).model.tvl_anchor;
const range=xs=>xs.length?[Math.min(...xs),Math.max(...xs)]:null;
const changePct=xs=>range(xs.map(x=>100*(x/model.tvl_anchor-1)));
const groups=ps=>Object.fromEntries(Object.entries(Object.groupBy(ps,p=>p.category||'Other')).map(([cat,ps])=>[cat,ps.length]));

assert.equal(new Set(peers.map(p=>p.gecko_id)).size,peers.length);
assert.deepEqual(calibrateModel({...snapshot,protocols:snapshot.protocols.slice().reverse()}),{model,calibration});
const original=index.get(peers[0].slug),duplicate={...original,slug:'zz-audit-duplicate',name:'Audit duplicate'};
for(const tvl of [original.tvl_usd/2,original.tvl_usd]){
  const duplicated=calibrateModel({...snapshot,protocols:[{...duplicate,tvl_usd:tvl,mcap_usd:original.mcap_usd*1e6},...snapshot.protocols]});
  assert.deepEqual(duplicated,{model,calibration},'smaller or later tied duplicate changed calibration');
}
const larger=calibrateModel({...snapshot,protocols:[...snapshot.protocols,{...duplicate,tvl_usd:original.tvl_usd*2}]});
assert.equal(larger.calibration.sample_size,peers.length);
assert.equal(larger.calibration.peers.find(p=>p.gecko_id===original.gecko_id).slug,duplicate.slug);

const leaveOne=peers.map(p=>anchor(snapshot.protocols.filter(r=>r.slug!==p.slug)));
const replaced=peers.flatMap(p=>[1,1e14].map(cap=>anchor(snapshot.protocols.map(r=>r.slug===p.slug?{...r,mcap_usd:cap}:r))));
const residuals=peers.map(p=>residual(p)).sort((a,b)=>a-b),trim=Math.floor(peers.length*.1);
assert.equal(quantile(residuals.slice(trim,-trim),.5),model.tvl_anchor,'symmetric tail trim moved median');
assert(Math.max(...changePct(leaveOne).map(Math.abs))<1,'one deletion moved anchor by 1%');
assert(Math.max(...changePct(replaced).map(Math.abs))<5,'one extreme replacement moved anchor by 5%');

const individual=[];
for(const row of board)for(const sign of [-1,1]){
  const changed=buildBoard({...snapshot,protocols:snapshot.protocols.map(p=>p.slug===row.slug?{...p,tvl_usd:Math.round(p.tvl_usd*(1+sign*.01))}:p)},model);
  const next=changed.find(r=>r.slug===row.slug);
  const score=scoreProtocol({...index.get(row.slug),tvl_usd:Math.round(row.tvl_usd*(1+sign*.01))},snapshot.as_of,model);
  individual.push({slug:row.slug,sign,rank_delta:next?next.rank-row.rank:null,value_pct:100*(score.implied/row.implied_value_usd-1)});
}
const rankedIndividual=individual.filter(x=>x.rank_delta!==null);
const simultaneous=[];
for(let trial=0;trial<100;trial++){
  const factor=slug=>{let h=2166136261;for(const ch of trial+':'+slug)h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0;return 1+(2*h/4294967295-1)*.01;};
  const protocols=snapshot.protocols.map(p=>({...p,tvl_usd:Math.round(p.tvl_usd*factor(p.slug))}));
  const b=buildBoard({...snapshot,protocols}),ranks=new Map(b.map(r=>[r.slug,r.rank]));
  const common=board.filter(r=>ranks.has(r.slug));
  let inversions=0;
  for(let i=0;i<common.length;i++)for(let j=i+1;j<common.length;j++)if(ranks.get(common[i].slug)>ranks.get(common[j].slug))inversions++;
  const deltas=common.map(r=>Math.abs(ranks.get(r.slug)-r.rank));
  simultaneous.push({anchor:anchor(protocols),rank1:b[0].slug,rows:b.length,dropped:board.filter(r=>!ranks.has(r.slug)).map(r=>r.slug),added:b.filter(r=>!slugs.has(r.slug)).map(r=>r.slug),max_rank_delta:Math.max(...deltas),mean_rank_delta:deltas.reduce((a,b)=>a+b,0)/deltas.length,inversions,pair_agreement:1-inversions/(common.length*(common.length-1)/2)});
}
assert(simultaneous.every(x=>x.rank1===board[0].slug),'1% TVL stress changed rank 1');
assert(simultaneous.every(x=>x.pair_agreement>.99),'1% TVL stress reversed over 1% of rank pairs');

const below=snapshot.protocols.filter(p=>isPreToken(p)&&p.tvl_usd<snapshot.floor_usd),eligible=below.filter(p=>isRankable(p));
const probes=below.map(p=>{
  const value=scoreProtocol(p,snapshot.as_of,model).implied;
  const low=scoreProtocol({...p,tvl_usd:p.tvl_usd*.99},snapshot.as_of,model).implied;
  const high=scoreProtocol({...p,tvl_usd:p.tvl_usd*1.01},snapshot.as_of,model).implied;
  assert(Number.isSafeInteger(value)&&value>0&&low<=value&&value<=high,`${p.slug}: invalid or nonmonotonic TVL score`);
  assert.equal(scoreProtocol({...p,name:'Unrelated identity',slug:'unrelated',category:'Other',chains:[]},snapshot.as_of,model).implied,value);
  return {p,value};
});
assert(eligible.every(p=>slugs.has(p.slug)),'eligible below-floor record omitted');
const near=eligible.slice().sort((a,b)=>b.tvl_usd-a.tvl_usd)[0];
const nearAt=tvl=>({...snapshot,protocols:snapshot.protocols.map(p=>p.slug===near.slug?{...p,tvl_usd:tvl}:p)});
// Report the floor discontinuity, without treating an unresolved parent record as independent.
const floorProbe={slug:near.slug,below_present:buildBoard(nearAt(snapshot.floor_usd-1),model).some(r=>r.slug===near.slug),above_present:buildBoard(nearAt(snapshot.floor_usd+1),model).some(r=>r.slug===near.slug)};
const sample=index.get(board[0].slug),growthProbe=[null,-1e6,-50,0,20,50,300,4448,1e6].map(g=>{
  const p={...sample,tvl_usd:50_000_000,change_7d:g},x=scoreProtocol(p,snapshot.as_of,model);
  assert(Number.isSafeInteger(x.implied)&&x.implied>0);
  return {growth_pct:g,seasoned_fraction:seasonedTvl(p)/p.tvl_usd,momentum:momentum(g,model),value:x.implied};
});
const ageProbe=[null,0,120,540,2000,10000].map(days=>{
  const listed=days===null?null:new Date(Date.parse(snapshot.as_of+'T00:00:00Z')-days*86400000).toISOString().slice(0,10);
  const x=scoreProtocol({...sample,listed_at:listed},snapshot.as_of,model);
  assert.equal(x.age,days);assert(x.ageScore>=model.age_floor&&x.ageScore<=model.age_floor+model.age_range);
  if(days===null)assert.equal(x.ageScore,1);
  return {age_days:days,factor:x.ageScore};
});

// Compare the existing assumed curve with a robust, snapshot-fitted alternative.
// Leave out the evaluated token from BOTH the fitted slope and median dollar anchor.
const points=peers.map(p=>({p,x:Math.log(Math.log1p(seasonedTvl(p)/model.tvl_scale)/Math.log1p(10)),y:Math.log(p.mcap_usd/momentum(p.change_7d,model))}));
const slope=ps=>quantile(ps.flatMap((p,i)=>ps.slice(i+1).filter(q=>q.x!==p.x).map(q=>(q.y-p.y)/(q.x-p.x))),.5);
const fitError=fitted=>{
  const errors=points.map((p,i)=>{
    const train=points.filter((_,j)=>i!==j),exponent=fitted?slope(train):model.tvl_exponent,m={...model,tvl_exponent:exponent};
    const a=quantile(train.map(p=>residual(p.p,m)),.5);
    return Math.abs(Math.log(a)+Math.log(tvlShape(seasonedTvl(p.p),m))+Math.log(momentum(p.p.change_7d,m))-Math.log(p.p.mcap_usd));
  });
  return {median_absolute_log_error:quantile(errors,.5),mean_absolute_log_error:errors.reduce((a,b)=>a+b,0)/errors.length,median_multiplicative_error:Math.exp(quantile(errors,.5))};
};
const sizeSorted=peers.slice().sort((a,b)=>a.tvl_usd-b.tvl_usd);
const report={
  model_version:MODEL_VERSION,rank1:{slug:board[0].slug,value:board[0].implied_value_usd},
  calibration:{peers:peers.length,duplicate_token_groups_in_snapshot:Object.values(Object.groupBy(snapshot.protocols.filter(p=>p.gecko_id),p=>p.gecko_id)).filter(ps=>ps.length>1).length,anchor:model.tvl_anchor,residual_quantiles:[0,.25,.5,.75,1].map(q=>({q,value:quantile(residuals,q)})),leave_one_out_anchor_usd:range(leaveOne),leave_one_out_anchor_pct:changePct(leaveOne),replace_one_with_extreme_anchor_pct:changePct(replaced),symmetric_10pct_trim_anchor:quantile(residuals.slice(trim,-trim),.5),categories:groups(peers),by_TVL_quartile:[0,1,2,3].map(i=>{const ps=sizeSorted.slice(Math.floor(i*peers.length/4),Math.floor((i+1)*peers.length/4));return{n:ps.length,tvl_range:range(ps.map(p=>p.tvl_usd)),median_residual:quantile(ps.map(p=>residual(p)),.5)};})},
  individual_1pct:{cases:individual.length,missing:individual.filter(x=>x.rank_delta===null).map(x=>({slug:x.slug,sign:x.sign})),max_rank_delta:Math.max(...rankedIndividual.map(x=>Math.abs(x.rank_delta))),mean_absolute_delta:rankedIndividual.reduce((a,x)=>a+Math.abs(x.rank_delta),0)/rankedIndividual.length,value_pct:range(individual.map(x=>x.value_pct))},
  simultaneous_1pct:{trials:simultaneous.length,anchor_pct:changePct(simultaneous.map(x=>x.anchor)),max_rank_delta:Math.max(...simultaneous.map(x=>x.max_rank_delta)),max_inversions:Math.max(...simultaneous.map(x=>x.inversions)),minimum_pair_agreement:Math.min(...simultaneous.map(x=>x.pair_agreement)),max_mean_rank_delta:Math.max(...simultaneous.map(x=>x.mean_rank_delta)),row_counts:[...new Set(simultaneous.map(x=>x.rows))],rank1:[...new Set(simultaneous.map(x=>x.rank1))],dropped:[...new Set(simultaneous.flatMap(x=>x.dropped))],added:[...new Set(simultaneous.flatMap(x=>x.added))]},
  below_floor:{pretoken:below.length,eligible:eligible.length,excluded:below.length-eligible.length,excluded_categories:groups(below.filter(p=>!isRankable(p))),all_eligible_present:eligible.every(p=>slugs.has(p.slug)),value_range:range(probes.map(x=>x.value)),missing_growth:below.filter(p=>p.change_7d===null).length,missing_age:below.filter(p=>p.listed_at===null).length,eligible_missing_growth:eligible.filter(p=>p.change_7d===null).length,eligible_missing_age:eligible.filter(p=>p.listed_at===null).length,clipped_growth:below.filter(p=>p.change_7d>model.growth_cap||p.change_7d<model.growth_floor).length,floor_probe:floorProbe},
  growth_probe:growthProbe,age_probe:ageProbe,listing_dates:{missing:board.filter(p=>p.listed_at===null).length,future_clamped_to_zero:board.filter(p=>p.listed_at&&p.listed_at>snapshot.as_of).length,invalid:board.filter(p=>p.listed_at&&ageDays(snapshot.as_of,p.listed_at)===null).length},
  curve_comparison:{fixed_exponent:model.tvl_exponent,fitted_Theil_Sen_exponent:slope(points),fixed_leave_one_out:fitError(false),fitted_leave_one_out:fitError(true)},
};
console.log(JSON.stringify(report,null,2));
