import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {pools11,independentTrial,wins11} from './independent-round11.mjs';
const s=JSON.parse(readFileSync('/home/hatch/workspace/makefun/kit/token-radar-01-kit/input/snapshot.json')),pool=pools11(s),root='evidence/round11',parts=[['odds-initial.json','odds','candidates'],['value-initial.json','value','candidates'],['refinement.json','odds','odds'],['refinement.json','value','value'],['value-groups.json','value','candidates'],['value-final.json','value','candidates'],['odds-final.json','odds','candidates']];
function close(a,b,path){if(typeof a==='number')assert(Math.abs(a-b)<2e-7*Math.max(1,Math.abs(a),Math.abs(b)),`${path}: ${a} != ${b}`);else if(a&&typeof a==='object'){assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort(),path);for(const k in a)close(a[k],b[k],path+'.'+k);}else assert.equal(a,b,path);}
const prior=(()=>{try{return JSON.parse(readFileSync(root+'/exploration-independent.json')).trials||[];}catch{return [];}})(),all=[];if(process.env.ROUND11_RESUME==='1')all.push(...prior);
for(const [file,kind,key] of parts){if(process.env.ROUND11_RESUME==='1'&&all.some(a=>a.file===file&&a.kind===kind)){console.log('PASS recovered checked part '+file+' '+kind);continue;}
 const d=JSON.parse(readFileSync(root+'/'+file)),baseline=JSON.parse(readFileSync(root+'/'+(kind==='odds'?'odds-initial.json':'value-initial.json'))).baseline;let i=0;
 for(const stored of d[key]){const spec={cohort:stored.cohort||(file==='odds-final.json'?'noncustodial':'original'),terms:stored.terms,tuning:stored.tuning},a=independentTrial(spec,pool[kind],kind,s.as_of);for(const fold of ['validation','test','walk_forward'])close(a[fold],stored[fold],file+'.'+i+'.'+fold);assert.equal(wins11(a,baseline,kind),stored.passed,file+'.'+i+' decision');all.push({file,kind,index:i++,cohort:spec.cohort,terms:spec.terms,tuning:spec.tuning,validation:a.validation,test:a.test,walk_forward:a.walk_forward,passed:stored.passed});}
 console.log(`PASS ${file} ${kind}: ${i} independent trials`);
 writeFileSync(root+'/exploration-independent.json',JSON.stringify({complete:false,trials:all},null,2)+'\n');
}
assert.equal(all.length,809);writeFileSync(root+'/exploration-independent.json',JSON.stringify({complete:true,trial_count:all.length,warning:'Adaptive reused-fold exploration; not independent final testing. Cholesky/ rank-sum recomputation independent of production.',trials:all},null,2)+'\n');console.log('PASS all 809 archived exploration trials independently recomputed');
