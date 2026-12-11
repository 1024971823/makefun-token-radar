// Round 8 measurement: compare emitted plan text with a conservative, unbatched
// debt lifecycle. These are planning allowances, not observed onchain fees/calls.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

// Independent checklist: fund collateral and gas; authorize/deposit/mint; authorize/repay/release;
// authorize/repay/withdraw/clear collateral authorization/clear debt authorization.
const requiredCalls=[2,3,3,5];
export function mintPlanEvidence(row){
  const steps=row.farm_steps,amount=(text,re)=>Number(text.match(re)?.[1]??NaN);
  const fundingGas=amount(steps[1],/funding gas up to \$(\d+)/);
  const fundingCalls=/for (\d+) funding actions/.test(steps[1])?amount(steps[1],/for (\d+) funding actions/):1;
  const unit=fundingGas/fundingCalls;
  const counts=[fundingCalls,amount(steps[2],/for (\d+) setup actions/),
    /for (\d+) probe actions/.test(steps[3])?amount(steps[3],/for (\d+) probe actions/):1,
    amount(steps[5],/for (\d+) exit\/revoke actions/)];
  const gas=[fundingGas,...[2,3,5].map(i=>amount(steps[i],/gas up to \$(\d+)/))];
  const minutes=[0,1,2,3,5].map(i=>amount(steps[i],/Time: (\d+) min/));
  const weekly=amount(steps[4],/; (\d+) min weekly/)*Math.ceil(row.plan.hold_days/7);
  const requiredGas=requiredCalls.reduce((n,c)=>n+c,0)*unit;
  const shortfall=Math.max(0,requiredGas-row.plan.gas_cap_usd);
  const consistent=counts.every((n,i)=>n*unit===gas[i])&&
    gas.reduce((n,c)=>n+c,0)===row.plan.gas_cap_usd&&
    row.plan.gas_cap_usd+row.plan.product_fee_cap_usd===row.plan.spend_cap_usd&&
    minutes.reduce((n,c)=>n+c,weekly)===row.plan.active_minutes;
  return {slug:row.slug,counts,gas,unit,minutes,requiredGas,shortfall,consistent,
    covered:consistent&&shortfall===0&&counts.every((n,i)=>n>=requiredCalls[i])};
}
export function auditMintPlans(rows){
  const selected=rows.filter(r=>r.plan.workflow==='Collateralized mint'),evidence=selected.map(mintPlanEvidence);
  return {plans:selected.length,fully_budgeted_plans:evidence.filter(r=>r.covered).length,
    allocated_calls:evidence.reduce((n,r)=>n+r.counts.reduce((s,c)=>s+c,0),0),
    required_call_allowance:selected.length*requiredCalls.reduce((n,c)=>n+c,0),
    gas_cap_usd:selected.reduce((n,r)=>n+r.plan.gas_cap_usd,0),
    gas_allowance_shortfall_usd:evidence.reduce((n,r)=>n+r.shortfall,0),
    internally_consistent_plans:evidence.filter(r=>r.consistent).length};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const rows=path=>JSON.parse(readFileSync(path,'utf8')).rows;
  const current=auditMintPlans(rows('out/board.json'));
  console.log(JSON.stringify(process.argv[2]?{before:auditMintPlans(rows(process.argv[2])),after:current}:current,null,2));
}
