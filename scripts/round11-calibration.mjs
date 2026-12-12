// Calibration parameters are estimated from nested, training-only OOF predictions.
// Fixed published A/B and listing-order targets remain outside these fits.
import {readFileSync,writeFileSync} from 'node:fs';
import {pools11,independentTrial} from './independent-round11.mjs';
import {hash,refit,predict,metrics} from './independent-fit.mjs';
const s=JSON.parse(readFileSync('/home/hatch/workspace/makefun/kit/token-radar-01-kit/input/snapshot.json'));
const pool=pools11(s).odds,board=JSON.parse(readFileSync('out/board.json')).rows;
const spec={cohort:'noncustodial',terms:['years','size','age_missing','category'],tuning:{ridge:1,category_ridge:100,category_mode:'exchangeable'}};
const base=independentTrial(spec,pool,'odds',s.as_of),sigmoid=x=>1/(1+Math.exp(-Math.max(-30,Math.min(30,x)))),logit=p=>Math.log(p/(1-p));
const dated=pool.original.filter(p=>p.listed_at).sort((a,b)=>a.listed_at.localeCompare(b.listed_at)||a.slug.localeCompare(b.slug));
const cuts=[.5,.6,.7,.8,.9,1].map(q=>{let n=Math.floor(q*dated.length);while(n&&n<dated.length&&dated[n-1].listed_at===dated[n].listed_at)n++;return n;});
const keys=p=>[p.gecko_id&&'g:'+p.gecko_id,p.symbol&&'s:'+p.symbol,...(p.slug.split('-')[0].length>=3?['r:'+p.slug.split('-')[0]]:[])].filter(Boolean),held=pool.original.filter(p=>p.fold!=='train'),ban=new Set(held.flatMap(keys));
const samples=[{id:'AB',train:pool.noncustodial.filter(p=>p.fold==='train'),targets:held},{id:'family',train:pool.noncustodial.filter(p=>p.fold==='train'&&!keys(p).some(k=>ban.has(k))),targets:held},...cuts.slice(0,-1).map((end,i)=>({id:'WF'+i,train:pool.noncustodial.filter(p=>p.listed_at&&p.listed_at<=dated[end-1].listed_at),targets:dated.slice(end,cuts[i+1])})),{id:'board',train:pool.noncustodial,targets:board}];
const inner=p=>hash('round11-inner:'+(p.gecko_id||p.symbol||p.slug))%5;
const prepared=samples.map(w=>{const f=refit(w.train,spec.terms,'odds',s.as_of,spec.tuning),oof=[];for(let k=0;k<5;k++){const fit=refit(w.train.filter(p=>inner(p)!==k),spec.terms,'odds',s.as_of,spec.tuning);for(const p of w.train.filter(p=>inner(p)===k))oof.push({...p,score:logit(predict(p,fit))});}return {...w,oof,preds:w.targets.map(p=>({...p,score:logit(predict(p,f))}))};});
const metric=rows=>{const fit={kind:'odds',terms:['size'],beta:[0,1],categories:[],age_fill_days:0,as_of:s.as_of};return metrics(rows.map(p=>({...p,tvl_usd:1e8*10**p.calibrated})),fit);};
const report={warning:'Exploratory nested-training OOF calibration. Both outer folds reused; snapshot listing-order stress is not launch validation.',baseline:base,trials:[]};
const file='evidence/round11/continuation-calibration.json';
for(const method of ['intercept','platt'])for(const penalty of [.1,1,10,100])for(const weight of [.25,.5,1]){
 const predictions=new Map(),fits={};for(const w of prepared){let a=0,b=1;for(let it=0;it<40;it++){let A=1e-6,B=0,C=penalty,ra=0,rb=-penalty*(b-1);for(const p of w.oof){const pr=sigmoid(a+b*p.score),v=pr*(1-pr),r=p.label-pr;A+=v;ra+=r;if(method==='platt'){B+=v*p.score;C+=v*p.score*p.score;rb+=r*p.score;}}const da=method==='intercept'?ra/A:(ra*C-rb*B)/(A*C-B*B),db=method==='intercept'?0:(rb*A-ra*B)/(A*C-B*B);a+=da;b+=db;if(Math.max(Math.abs(da),Math.abs(db))<1e-9)break;}fits[w.id]={intercept:a,slope:b};predictions.set(w.id,w.preds.map(p=>({...p,calibrated:(1-weight)*p.score+weight*(a+b*p.score)})));}
 const a={method,penalty,weight,fits,validation:metric(predictions.get('AB').filter(p=>p.fold==='validation')),test:metric(predictions.get('AB').filter(p=>p.fold==='test')),family_stress:{validation:metric(predictions.get('family').filter(p=>p.fold==='validation')),test:metric(predictions.get('family').filter(p=>p.fold==='test'))},walk_forward:metric([0,1,2,3,4].flatMap(i=>predictions.get('WF'+i)))};
 a.passed=['validation','test','walk_forward'].every(k=>a[k].brier<base[k].brier*(k==='walk_forward'?1:.99)&&a[k].auc>=base[k].auc)&&['validation','test'].every(k=>a.family_stress[k].brier<base.family_stress[k].brier*.99&&a.family_stress[k].auc>=base.family_stress[k].auc);
 a.board_sum_usd=predictions.get('board').reduce((n,p)=>n+Math.max(1,Math.round(p.model.launch_value_raw*sigmoid(p.calibrated))),0);report.trials.push(a);writeFileSync(file,JSON.stringify(report,null,2)+'\n');
}
console.log('DONE',report.trials.length,'survivors',report.trials.filter(p=>p.passed));
