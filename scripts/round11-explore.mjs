// Durable Round 11 diagnostics. No competitor numbers are fitting inputs.
import {readFileSync,writeFileSync} from 'node:fs';
import {observations,refit,predict,metrics,listedAge,split,tokenRecorded,exclusion} from './independent-fit.mjs';
export const s=JSON.parse(readFileSync('/home/hatch/workspace/makefun/kit/token-radar-01-kit/input/snapshot.json'));
const legacy=observations(s),original=legacy.odds,root='evidence/round11';
export const rows=ps=>ps.slice().sort((a,b)=>a.slug<b.slug?-1:1).map(p=>({...p,age_days:listedAge(p,s.as_of),fold:split(p),label:+tokenRecorded(p)}));
export const noncustodial=p=>!['CEX','Bridge','Cross Chain Bridge','Canonical Bridge'].includes(p.category)&&! /\b(wrapped|staked|staking)\b/i.test(p.name)&&! /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/i.test(p.name);
export const cs={original,operating:rows(s.protocols.filter(p=>noncustodial(p)&&! /\s(v\d+(\.\d+)?|\d+\.\d+)$/i.test(p.name))),noncustodial:rows(s.protocols.filter(noncustodial))};
export function windows(ps){const a=ps.filter(p=>p.listed_at).slice().sort((a,b)=>a.listed_at<b.listed_at?-1:a.listed_at>b.listed_at?1:a.slug<b.slug?-1:1),cuts=[.5,.6,.7,.8,.9,1].map(q=>{let i=Math.floor(q*a.length);while(i<a.length&&i&&a[i].listed_at===a[i-1].listed_at)i++;return i;});return cuts.slice(0,-1).map((end,i)=>({train:a.slice(0,end),test:a.slice(end,cuts[i+1])}));}
function pool(ps,estimates,kind){const map=new Map(ps.map((p,i)=>[p.slug,estimates[i]]));if(kind==='odds'){const a=ps.filter(p=>p.label),b=ps.filter(p=>!p.label);let w=0;for(const x of a)for(const y of b)w+=map.get(x.slug)>map.get(y.slug)?1:map.get(x.slug)===map.get(y.slug)?.5:0;return {n:ps.length,brier:ps.reduce((n,p,i)=>n+(estimates[i]-p.label)**2,0)/ps.length,auc:w/(a.length*b.length)};}const e=ps.map((p,i)=>Math.abs(Math.log10(p.mcap_usd/estimates[i]))).sort((a,b)=>a-b),q=(e.length-1)/2;return {n:ps.length,rmse_log10:Math.sqrt(e.reduce((n,x)=>n+x*x,0)/e.length),median_factor:10**(e[Math.floor(q)]+(e[Math.ceil(q)]-e[Math.floor(q)])*(q-Math.floor(q)))};}
export function evaluate(ps,terms,tuning,kind='odds',target=ps){const train=ps.filter(p=>p.fold==='train'),fit=refit(train,terms,kind,s.as_of,tuning),out={terms,tuning};for(const f of ['validation','test'])out[f]=metrics(target.filter(p=>p.fold===f),fit);const all=[],pred=[],folds=[];for(const w of windows(target)){const max=w.train.at(-1)?.listed_at,train=ps.filter(p=>p.listed_at&&p.listed_at<=max),f=refit(train,terms,kind,s.as_of,tuning),m=metrics(w.test,f);folds.push({train_n:train.length,as_of:max,...m});for(const p of w.test){all.push(p);pred.push(predict(p,f));}}out.walk_forward={...pool(all,pred,kind),folds};return out;}
if(process.argv[1]?.endsWith('round11-explore.mjs')){
const report={warning:'Exploratory; fixed A/B folds reused and listing-order stress is not historical launch validation.',cohorts:Object.fromEntries(Object.entries(cs).map(([k,ps])=>[k,{n:ps.length,positive:ps.filter(p=>p.label).length,dated:ps.filter(p=>p.listed_at).length}])),candidates:[]};
report.baseline=evaluate(original,['age','growth','category'],{ridge:.3,category_ridge:3,category_mode:'exchangeable'});
const win=(a,b,kind='odds')=>['validation','test','walk_forward'].every(k=>kind==='odds'?a[k].brier<b[k].brier*(k==='walk_forward'?1:.99)&&a[k].auc>=b[k].auc:a[k].rmse_log10<b[k].rmse_log10*(k==='walk_forward'?1:.98)&&a[k].median_factor<=b[k].median_factor);
for(const [cohort,ps] of Object.entries(cs))for(const age of ['age','years'])for(const growth of ['growth','growth_pp'])for(const size of [[],['size']])for(const cat of [[],['category']]){
 const terms=[age,growth,...size,...cat],tuning={ridge:.3,category_ridge:3,category_mode:'exchangeable'},a={cohort,...evaluate(ps,terms,tuning,'odds',original)};a.passed=win(a,report.baseline);report.candidates.push(a);
}
writeFileSync(root+'/odds-initial.json',JSON.stringify(report,null,2)+'\n');
const brief=a=>({cohort:a.cohort,terms:a.terms,A:[a.validation.brier,a.validation.auc],B:[a.test.brier,a.test.auc],WF:[a.walk_forward.brier,a.walk_forward.auc],passed:a.passed});
console.log('cohorts',report.cohorts);console.log('baseline',brief(report.baseline));
console.log('best same-target',report.candidates.slice().sort((a,b)=>a.validation.brier+a.test.brier-b.validation.brier-b.test.brier).slice(0,10).map(brief));
console.log('winners',report.candidates.filter(a=>a.passed).map(brief));
// Shared old 84-token targets; cohort rules are audited separately before adoption.
const valueCohorts={original:legacy.value,clean:legacy.value.filter(p=>!['RWA','Stablecoin Issuer','Dual-Token Stablecoin','Algo-Stables'].includes(p.category))};
const vb=evaluate(legacy.value,['size'],undefined,'value'),vc=[];
for(const [cohort,ps] of Object.entries(valueCohorts))for(const delta of [.5,1000000])for(const terms of [['size'],['size','category'],['size','size2'],['size','size2','category']])for(const cap_quantile of [undefined,.7,.8,.9,1]){const tuning={ridge:.1,delta,category_ridge:3,category_mode:'exchangeable',...(cap_quantile==null?{}:{cap_quantile})},a={cohort,...evaluate(ps,terms,tuning,'value',legacy.value)};a.passed=win(a,vb,'value');vc.push(a);}
writeFileSync(root+'/value-initial.json',JSON.stringify({baseline:vb,cohorts:Object.fromEntries(Object.entries(valueCohorts).map(([k,p])=>[k,p.length])),candidates:vc},null,2)+'\n');
const vbrief=a=>({cohort:a.cohort,terms:a.terms,tuning:a.tuning,A:[a.validation.rmse_log10,a.validation.median_factor],B:[a.test.rmse_log10,a.test.median_factor],WF:[a.walk_forward.rmse_log10,a.walk_forward.median_factor],passed:a.passed});
console.log('value baseline',vbrief(vb));console.log('value winners',vc.filter(a=>a.passed).map(vbrief));console.log('best value',vc.slice().sort((a,b)=>a.validation.rmse_log10+a.test.rmse_log10-b.validation.rmse_log10-b.test.rmse_log10).slice(0,4).map(vbrief));

}
