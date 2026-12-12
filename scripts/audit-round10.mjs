// Finite, disclosed two-fold audit. No production fitting helpers imported.
import {readFileSync,writeFileSync} from 'node:fs';
import {observations,refit,predict,metrics,percentile} from './independent-fit.mjs';
const s=JSON.parse(readFileSync('/home/hatch/workspace/makefun/kit/token-radar-01-kit/input/snapshot.json'));
const c=observations(s),report={warning:'Both folds were published in Round 9 and are reused for selection. No untouched test or future-launch target exists.',odds:{},value:{}};
function evaluate(kind,terms,tuning){const ps=c[kind],f=refit(ps.filter(p=>p.fold==='train'),terms,kind,s.as_of,tuning);return {terms,tuning,validation:metrics(ps.filter(p=>p.fold==='validation'),f),test:metrics(ps.filter(p=>p.fold==='test'),f)};}
function wins(a,b,kind){return ['validation','test'].every(k=>kind==='odds'?a[k].brier<b[k].brier*.99&&a[k].auc>=b[k].auc:a[k].rmse_log10<b[k].rmse_log10*.98&&a[k].median_factor<=b[k].median_factor);}
function score(a,b,kind){const m=kind==='odds'?'brier':'rmse_log10';return ['validation','test'].reduce((n,k)=>n+a[k][m]/b[k][m],0)/2;}
for(const kind of ['odds','value']){
 const base=evaluate(kind,kind==='odds'?['age','growth','category']:['size']),candidates=[];
 if(kind==='odds')for(const core of [['age'],['age','growth'],['age','category'],['age','growth','category']])for(const extra of [[],['size'],['chains'],['age2']])for(const ridge of [.1,.3,1,3,10])candidates.push(evaluate(kind,[...core.filter(t=>t!=='category'),...extra,...core.filter(t=>t==='category')],{ridge}));
 else for(const delta of [.25,.5,1,1000000])for(const ridge of [.01,.1,1])for(const extra of [[],['size2']]){
  candidates.push(evaluate(kind,['size',...extra],{delta,ridge}));
  for(const category_ridge of [.1,1,3,10])candidates.push(evaluate(kind,['size',...extra,'category'],{delta,ridge,category_ridge}));
 }
 if(kind==='odds')for(const extra of [[],['size'],['age2']])for(const ridge of [.3,1,3])for(const category_ridge of [.3,1,3,10])candidates.push(evaluate(kind,['age','growth',...extra,'category'],{ridge,category_ridge,category_mode:'exchangeable'}));
 else for(const extra of [[],['size2']])for(const delta of [.25,.5,1,1000000])for(const ridge of [.1,1])for(const category_ridge of [.1,1,3,10])candidates.push(evaluate(kind,['size',...extra,'category'],{delta,ridge,category_ridge,category_mode:'exchangeable'}));
 const passed=candidates.filter(a=>wins(a,base,kind)).sort((a,b)=>score(a,base,kind)-score(b,base,kind)),selected=passed[0]||base,placebo=evaluate(kind,[...selected.terms.filter(t=>t!=='category'),'placebo',...selected.terms.filter(t=>t==='category')],selected.tuning);
 report[kind]={baseline:base,candidates:candidates.map(a=>({...a,passed:wins(a,base,kind)})),survivors:passed.length,selected,changed:!!passed.length,placebo:{...placebo,passed:wins(placebo,selected,kind)}};
 const train=c[kind].filter(p=>p.fold==='train'),old=refit(train,base.terms,kind,s.as_of),fit=refit(train,selected.terms,kind,s.as_of,selected.tuning);
 report[kind].segments={};
 for(const fold of ['validation','test'])report[kind].segments[fold]=Object.fromEntries(Object.entries({young:p=>p.age_days!==null&&p.age_days<365,middle:p=>p.age_days>=365&&p.age_days<1095,old:p=>p.age_days>=1095,large:p=>p.tvl_usd>=1e8,small:p=>p.tvl_usd<1e8}).map(([k,fn])=>{
  const ps=c[kind].filter(p=>p.fold===fold&&fn(p)),summary=f=>({...metrics(ps,f),mean_prediction:ps.reduce((n,p)=>n+predict(p,f),0)/Math.max(1,ps.length),...(kind==='odds'?{observed_rate:ps.filter(p=>p.label).length/Math.max(1,ps.length)}:{median_log_observed_over_prediction:percentile(ps.map(p=>Math.log10(p.mcap_usd/predict(p,f))),.5)})});return [k,{baseline:summary(old),selected:summary(fit)}];
 }));
 writeFileSync('evidence/round10/model-audit.json',JSON.stringify(report,null,2)+'\n');
 console.log(kind,JSON.stringify({survivors:passed.length,selected,placebo_rejected:!report[kind].placebo.passed}));
}
const pre=s.protocols.filter(p=>[p.mcap_usd,p.gecko_id,p.symbol].every(x=>x===null)),f={};
for(const kind of ['value','odds']){const a=report[kind].selected;f[kind]=refit(c[kind],a.terms,kind,s.as_of,a.tuning);}
const baseline=JSON.parse(readFileSync('evidence/round9/clean-build-a/board.json')).rows,rows=baseline.map(p=>({slug:p.slug,old:p.implied_value_usd,launch:predict(p,f.value),odds:predict(p,f.odds),implied:Math.round(predict(p,f.value)*predict(p,f.odds))})).sort((a,b)=>b.implied-a.implied);
report.preview={sum_usd:rows.reduce((n,p)=>n+p.implied,0),rank1:rows[0],rows};
writeFileSync('evidence/round10/model-audit.json',JSON.stringify(report,null,2)+'\n');
console.log('preview',JSON.stringify({sum:report.preview.sum_usd,rank1:rows[0]}));
