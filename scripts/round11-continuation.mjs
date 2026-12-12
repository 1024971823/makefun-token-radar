// Adaptive Round 11 diagnostics. Each trial is persisted; no board prices set fits.
import {readFileSync,writeFileSync} from 'node:fs';
import {pools11,independentTrial} from './independent-round11.mjs';
import {refit,predict} from './independent-fit.mjs';
const s=JSON.parse(readFileSync('/home/hatch/workspace/makefun/kit/token-radar-01-kit/input/snapshot.json'));
const pools=pools11(s),board=JSON.parse(readFileSync('out/board.json')).rows;
// Outcome-independent pooling: combine products with related economic use.
const sector=c=>/^(Yield|Yield Aggregator|Leveraged Farming|Farm|Onchain Capital Allocator|Risk Curators|Basis Trading|Liquidity Manager|CDP Manager)$/.test(c)?'Yield / allocation':/^(Lending|Uncollateralized Lending)$/.test(c)?'Credit':/^(Dexs|Derivatives|Options|Options Vault|Synthetics|Prediction Market|Interest Rate Derivatives|OTC Marketplace)$/.test(c)?'Markets':/^(RWA|Stablecoin Issuer|Dual-Token Stablecoin|Algo-Stables|CDP|Reserve Currency)$/.test(c)?'Issuance':/^(Liquid Staking|Liquid Restaking|Restaking|Restaked BTC|Staking Pool|Stablecoin Wrapper|Anchor BTC|Decentralized BTC)$/.test(c)?'Receipts':'Other';
const poolBy=(pool,fn)=>Object.fromEntries(Object.entries(pool).map(([k,ps])=>[k,ps.map(p=>({...p,category:fn(p.category||'Other')}))]));
const value=refit(pools.value.original,['size'],'value',s.as_of);
const base={value:{id:'verified-value',cohort:'original',terms:['size']},odds:{id:'verified-odds',cohort:'noncustodial',terms:['years','size','age_missing','category'],tuning:{ridge:1,category_ridge:100,category_mode:'exchangeable'}}};
const baselines=Object.fromEntries(Object.entries(base).map(([kind,spec])=>[kind,independentTrial(spec,pools[kind],kind,s.as_of)]));
const pass=(a,b,kind)=>['validation','test','walk_forward'].every(k=>kind==='value'?a[k].rmse_log10<b[k].rmse_log10*(k==='walk_forward'?1:.98)&&a[k].median_factor<=b[k].median_factor:a[k].brier<b[k].brier*(k==='walk_forward'?1:.99)&&a[k].auc>=b[k].auc)&&(kind!=='odds'||['validation','test'].every(k=>a.family_stress[k].brier<b.family_stress[k].brier*.99&&a.family_stress[k].auc>=b.family_stress[k].auc));
const mode=process.argv[2]||'terms',file='evidence/round11/continuation-'+mode+'.json';
const report={warning:'Adaptive reused-fold diagnostics; same-snapshot listing-order stress is not historical launch validation. Baseline is the verified Round 11 fit.',baselines,trials:[]};
const save=()=>writeFileSync(file,JSON.stringify(report,null,2)+'\n');
function run(kind,terms,tuning,cohort=base[kind].cohort,mapping='original'){const fn=mapping==='sector'?sector:mapping==='yield'?c=>sector(c)==='Yield / allocation'?'Yield / allocation':c:c=>c,pool=mapping==='original'?pools[kind]:poolBy(pools[kind],fn),spec={id:mode+'-'+report.trials.length,kind,cohort,mapping,terms,tuning},a=independentTrial(spec,pool,kind,s.as_of);a.passed=pass(a,baselines[kind],kind);if(a.passed){const f=refit(pool[cohort],terms,kind,s.as_of,tuning),odds=refit(pools.odds.noncustodial,base.odds.terms,'odds',s.as_of,base.odds.tuning);a.board_sum_usd=board.reduce((n,p)=>n+Math.max(1,Math.round((kind==='value'?predict({...p,category:fn(p.category)},f):predict(p,value))*(kind==='odds'?predict({...p,category:fn(p.category)},f):predict(p,odds)))),0);}report.trials.push(a);save();if(a.passed)console.log('PASS',JSON.stringify(a));else if(report.trials.length%20===0)console.log('saved',report.trials.length);}
if(mode==='terms'){
 for(const extra of [['chains'],['age_missing','chains'],['age','chains'],['years','chains'],['growth','chains'],['category','chains'],['age_missing','category','chains'],['yield_family','chains'],['age_missing','yield_family','chains']])for(const delta of [.25,.5,1,1000000])for(const ridge of [.1,1])run('value',['size',...extra.filter(t=>t!=='category'),...extra.filter(t=>t==='category')],{delta,ridge,category_ridge:10,category_mode:'exchangeable'});
 for(const cohort of ['original','operating','noncustodial'])for(const core of [['years','size','age_missing'],['age','size','age_missing'],['years','growth','size','age_missing'],['years','size','age_missing','chains'],['years','size','age_missing','age2'],['years','size','age_missing','size2']])for(const ridge of [.1,1,10])run('odds',[...core,'category'],{ridge,category_ridge:100,category_mode:'exchangeable'},cohort);
}
if(mode==='pooling'){
 for(const mapping of ['sector','yield'])for(const terms of [['size','category'],['size','age_missing','category'],['size','years','category'],['size','growth','category']])for(const delta of [.25,.5,1,1000000])for(const category_ridge of [1,10,100])run('value',terms,{delta,ridge:.1,category_ridge,category_mode:'exchangeable'},'original',mapping);
 for(const mapping of ['sector','yield'])for(const cohort of ['original','noncustodial'])for(const core of [['years','size','age_missing'],['years','growth','size','age_missing'],['age','growth','size','age_missing']])for(const category_ridge of [1,10,100])run('odds',[...core,'category'],{ridge:.1,category_ridge,category_mode:'exchangeable'},cohort,mapping);
}
if(mode==='value-refine'){
 for(const terms of [['size','age_missing','category'],['size','years','age_missing','category'],['size','age','age_missing','category'],['size','growth','age_missing','category'],['size','size2','age_missing','category'],['size','age_missing','yield_family','category']])for(const delta of [1,2,1000000])for(const category_ridge of [3,10,30,100])run('value',terms,{delta,ridge:.1,category_ridge,category_mode:'exchangeable'});
}
if(mode==='shrinkage'){
 for(const delta of [.5,1,2,1000000])for(const ridge of [.01,.1,1])for(const category_ridge of [4,6,8,12,16,20])run('value',['size','age_missing','category'],{delta,ridge,category_ridge,category_mode:'exchangeable'});
}
if(mode==='loss-curve'){
 for(const delta of [.6,.8,1.2,1.5,3,1000000])for(const ridge of [.001,1,10])for(const category_ridge of [5,15,50])run('value',['size','age_missing','category'],{delta,ridge,category_ridge,category_mode:'exchangeable'});
}
if(mode==='missingness'){
 for(const extra of [['size_missing'],['yield_missing'],['yield_age'],['credit'],['growth'],['chains'],['size_hinge'],['age2']])for(const delta of [1,1000000])for(const ridge of [.01,1])for(const category_ridge of [10,30])run('value',['size','age_missing',...extra,'category'],{delta,ridge,category_ridge,category_mode:'exchangeable'});
}
if(mode==='mean-penalty'){
 for(const terms of [['size','age_missing','category'],['size','age_missing','growth','category'],['size','category']])for(const delta of [.5,1,1000000])for(const ridge of [.001,.01,.1])for(const category_ridge of [.1,.25,.5,1])run('value',terms,{delta,ridge,category_ridge,category_mode:'exchangeable',penalty_mean:true});
 for(const ridge of [.001,.01,.1])for(const category_ridge of [.03,.1,.3,1])run('odds',['years','size','age_missing','category'],{ridge,category_ridge,category_mode:'exchangeable',penalty_mean:true});
}
if(mode==='chain-economics'){
 for(const extra of [['ethereum'],['solana'],['multichain'],['chains_missing'],['ethereum','chains'],['ethereum','solana']])for(const delta of [.5,1,1000000])for(const category_ridge of [10,30,100])run('value',['size','age_missing',...extra,'category'],{delta,ridge:1,category_ridge,category_mode:'exchangeable'});
}
if(mode==='term-penalty'){
 for(const extra of ['growth','years','age','chains','yield_family'])for(const termPenalty of [3,10,30,100])for(const category_ridge of [10,15,30])run('value',['size','age_missing',extra,'category'],{delta:1000000,ridge:.01,category_ridge,category_mode:'exchangeable',term_ridge:{[extra]:termPenalty}});
}
if(mode==='growth-penalty'){
 for(const growth of [4,6,8,12,20])for(const category_ridge of [10,12,15,20])run('value',['size','age_missing','growth','category'],{delta:1000000,ridge:.01,category_ridge,category_mode:'exchangeable',term_ridge:{growth}});
}
if(mode==='nonlinear'){
 for(const core of [['years_capped','size','age_missing'],['years','years2','size','age_missing'],['years','size','size_hinge','age_missing'],['years','size','size_age','age_missing'],['years','growth','growth_missing','size','age_missing'],['years','size','yield_size','age_missing']])for(const ridge of [.1,1,10])for(const category_ridge of [10,100])run('odds',[...core,'category'],{ridge,category_ridge,category_mode:'exchangeable'});
 for(const core of [['size','size_age','age_missing'],['size','yield_size'],['size','yield_size','age_missing'],['size','size_hinge','age_missing']])for(const delta of [.5,1,1000000])for(const category_ridge of [3,10,30])run('value',[...core,'category'],{delta,ridge:1,category_ridge,category_mode:'exchangeable'});
}
console.log('DONE',mode,report.trials.length,'passed',report.trials.filter(a=>a.passed).length);
