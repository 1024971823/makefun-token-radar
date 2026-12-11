// Token Radar v1.3. Pure snapshot functions; no protocol-specific valuation overrides.
export interface SnapshotProtocol { slug:string; name:string; category:string|null; chains:string[]; tvl_usd:number; change_7d:number|null; mcap_usd:number|null; listed_at:string|null; gecko_id:string|null; symbol:string|null }
export interface Snapshot { as_of:string; source:string; floor_usd:number; protocols:SnapshotProtocol[]; watchlist:string[] }
export interface ModelConstants {
  tvl_anchor:number; tvl_scale:number; tvl_exponent:number;
  growth_cap:number; growth_floor:number; growth_positive_weight:number; growth_negative_weight:number;
  age_scale_days:number; age_floor:number; age_range:number;
}
export const MODEL:ModelConstants={
  tvl_anchor:12_000_000,tvl_scale:5_000_000,tvl_exponent:1.30,
  growth_cap:50,growth_floor:-50,growth_positive_weight:.20,growth_negative_weight:.20,
  age_scale_days:540,age_floor:.85,age_range:.30,
};
export const MODEL_VERSION='radar-v1.3';
export const BOARD_SIZE=200;
export const LIVE_ROWS=32;
const DAY_MS=86_400_000;
const VERSIONED=/\s(v\d+(\.\d+)?|V\d+(\.\d+)?|\d+\.\d+)$/;
const PRODUCT_WORD=/\b(wrapped|staked|staking)\b/i;
const EXCHANGE_PREFIX=/^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/i;
// The watchlist supplies the missing parentage decision for its own members.
const PRODUCT_CATEGORIES=new Set(['Bridge','Cross Chain Bridge','Canonical Bridge','Liquid Staking','Liquid Restaking','Restaked BTC','Staking Pool','Restaking','Stablecoin Wrapper','Anchor BTC','Decentralized BTC']);
const clamp=(n:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,n));
const finite=(n:unknown,fallback:number)=>typeof n==='number'&&Number.isFinite(n)?n:fallback;
const round4=(n:number)=>Math.round(n*1e4)/1e4;

export function ageDays(asOf:string,listedAt:string|null):number|null {
  if(!listedAt)return null;
  const a=Date.parse(`${asOf}T00:00:00Z`), b=Date.parse(`${listedAt}T00:00:00Z`);
  return Number.isFinite(a)&&Number.isFinite(b)?Math.max(0,Math.floor((a-b)/DAY_MS)):null;
}
export function isPreToken(p:SnapshotProtocol):boolean { return p.mcap_usd===null&&p.gecko_id===null&&p.symbol===null; }
export function isRankable(p:SnapshotProtocol,watchlisted=false):boolean { return isPreToken(p)&&p.category!=='CEX'&&!VERSIONED.test(p.name)&&!PRODUCT_WORD.test(p.name)&&!EXCHANGE_PREFIX.test(p.name)&&(watchlisted||!PRODUCT_CATEGORIES.has(p.category||'')); }
export function momentum(change:number|null,m:ModelConstants=MODEL):number {
  const g=clamp(finite(change,0),m.growth_floor,m.growth_cap);
  return 1+(g>=0?m.growth_positive_weight:m.growth_negative_weight)*Math.tanh(g/20);
}
// Geometric mean of present and inferred prior TVL for increases; declines use present TVL.
// Raw growth seasons the stock, even when its momentum bonus is clipped.
export function seasonedTvl(p:Pick<SnapshotProtocol,'tvl_usd'|'change_7d'>):number {return Math.max(0,finite(p.tvl_usd,0))/Math.sqrt(1+Math.max(0,finite(p.change_7d,0))/100);}
export function tvlShape(tvl:number,m:ModelConstants=MODEL):number {return Math.pow(Math.log1p(Math.max(0,tvl)/m.tvl_scale)/Math.log1p(10),m.tvl_exponent);}
export function quantile(values:number[],q:number):number {const x=values.slice().sort((a,b)=>a-b),at=(x.length-1)*q,lo=Math.floor(at);return x[lo]!+(x[Math.ceil(at)]!-x[lo]!)*(at-lo);}
export interface PeerInput {slug:string;gecko_id:string;category:string|null;tvl_usd:number;change_7d:number|null;mcap_usd:number}
export interface Calibration {kind:'peer-median'|'fallback';sample_size:number;anchor_usd:number;anchor_q1_usd:number;anchor_q3_usd:number;peers:PeerInput[]}
export function calibrateModel(s:Snapshot,defaults:ModelConstants=MODEL):{model:ModelConstants;calibration:Calibration} {
  const tokens=new Map<string,SnapshotProtocol>();
  for(const p of s.protocols.slice().sort(tie)){
    if(!p.gecko_id||!p.mcap_usd||p.mcap_usd<=0||p.tvl_usd<=0||p.category==='CEX'||PRODUCT_CATEGORIES.has(p.category||'')||VERSIONED.test(p.name)||PRODUCT_WORD.test(p.name)||EXCHANGE_PREFIX.test(p.name))continue;
    const old=tokens.get(p.gecko_id);if(!old||p.tvl_usd>old.tvl_usd)tokens.set(p.gecko_id,p);
  }
  const peers=[...tokens.values()].sort(tie).map(p=>({slug:p.slug,gecko_id:p.gecko_id!,category:p.category,tvl_usd:p.tvl_usd,change_7d:p.change_7d,mcap_usd:p.mcap_usd!}));
  const residuals=peers.map(p=>p.mcap_usd/(tvlShape(seasonedTvl(p),defaults)*momentum(p.change_7d,defaults))).filter(x=>Number.isFinite(x)&&x>0);
  const enough=residuals.length>=8,anchor=enough?quantile(residuals,.5):defaults.tvl_anchor;
  return {model:{...defaults,tvl_anchor:anchor},calibration:{kind:enough?'peer-median':'fallback',sample_size:peers.length,anchor_usd:anchor,anchor_q1_usd:enough?quantile(residuals,.25):anchor,anchor_q3_usd:enough?quantile(residuals,.75):anchor,peers}};
}
export interface ScoreBreakdown { implied:number; base:number; effectiveTvl:number; tvlScore:number; growthPct:number; growthScore:number; ageScore:number; age:number|null; chainCount:number; outlier:boolean; neutralGrowthValue:number; tvlStressValue:number }
export function scoreProtocol(p:SnapshotProtocol,asOf:string,m:ModelConstants=MODEL):ScoreBreakdown {
  const effectiveTvl=seasonedTvl(p);
  const tvlScore=tvlShape(effectiveTvl,m);
  const base=m.tvl_anchor*tvlScore;
  const raw=finite(p.change_7d,0); const growthPct=clamp(raw,m.growth_floor,m.growth_cap);
  const growthScore=momentum(p.change_7d,m);
  const age=ageDays(asOf,p.listed_at);
  const ageScore=age===null?1:m.age_floor+m.age_range*(1-Math.exp(-age/m.age_scale_days));
  const chainCount=new Set((p.chains||[]).filter(Boolean)).size;
  return {implied:Math.max(1,Math.round(base*growthScore*ageScore)),base,effectiveTvl,tvlScore,growthPct,growthScore,ageScore,age,chainCount,outlier:raw!==growthPct,neutralGrowthValue:Math.max(1,Math.round(base*ageScore)),tvlStressValue:Math.max(1,Math.round(m.tvl_anchor*tvlShape(effectiveTvl*.65,m)*growthScore*ageScore))};
}

export interface FarmStep { text:string; cost:string; time:string }
const chainOf=(p:SnapshotProtocol)=>p.chains?.[0]||'the primary chain';
function holdFor(age:number|null):number { return age===null?30:age<120?60:age<365?45:30; }
// Per-action spend ceilings, not live gas quotes. All stages share one reserve.
function feeFor(p:SnapshotProtocol):number { return chainOf(p)==='Ethereum'?4:chainOf(p)==='Bitcoin'?2:1; }
export interface ActionStage {stage:string;actions:string[];active_minutes:number}
// Conservative unbatched debt lifecycle. Optional authorizations remain reserved;
// fewer calls reduce spend, while extra calls require a new plan before funding.
const MINT_STAGES:ActionStage[]=[
  {stage:'Funding',actions:['Fund supported collateral','Fund the native-fee wallet'],active_minutes:15},
  {stage:'Setup',actions:['Authorize collateral if required','Deposit collateral','Mint and reserve debt tokens'],active_minutes:25},
  {stage:'Day 7 probe',actions:['Authorize partial repayment if required','Repay 25% of debt','Release up to $5 collateral if safe'],active_minutes:15},
  {stage:'Exit',actions:['Authorize final repayment if required','Repay remaining debt plus fees','Withdraw remaining collateral','Clear collateral authorization if present','Clear debt authorization if present'],active_minutes:25},
];
export interface PlanBudget {chain:string;capital_usd:number;gas_cap_usd:number;product_fee_cap_usd:number;spend_cap_usd:number;setup_actions:number;exit_actions:number;hold_days:number;active_minutes:number;workflow:string;access_gated:boolean;transaction_budget?:{gas_action_cap_usd:number;stages:ActionStage[]}}
export function planBudget(p:SnapshotProtocol,age:number|null):PlanBudget {
  const hold=holdFor(age),product=(p.category||'').toLowerCase().includes('insurance')?10:2,w=workflowFor(p);
  const mint=w.label==='Collateralized mint',stages=mint?MINT_STAGES:[];
  const setup=mint?stages[1]!.actions.length:w.label==='Liquidity test'?3:2,exit=mint?stages[3]!.actions.length:['Liquidity test','Stake and exit test','Bounded trading test'].includes(w.label)?3:2;
  const gas=(mint?stages.reduce((n,s)=>n+s.actions.length,0):2+setup+exit)*feeFor(p);
  const active=mint?15+stages.reduce((n,s)=>n+s.active_minutes,0):70;
  return {chain:chainOf(p),capital_usd:50,gas_cap_usd:gas,product_fee_cap_usd:product,spend_cap_usd:gas+product,setup_actions:setup,exit_actions:exit,hold_days:hold,active_minutes:active+5*Math.ceil(hold/7),workflow:w.label,access_gated:w.gated,...(mint?{transaction_budget:{gas_action_cap_usd:feeFor(p),stages:stages.map(s=>({...s,actions:s.actions.slice()}))}}:{})};
}
interface Workflow {label:string;check:string;enter:string;use:string;monitor:string;exit:string;gated:boolean}
export function workflowFor(p:SnapshotProtocol):Workflow {
  const c=(p.category||'').toLowerCase();
  if(c.includes('curator')||c.includes('allocator')||c.includes('vault'))return {label:'Curated vault',check:'underlying markets, curator fees, share accounting, and redemption queues',enter:'deposit up to $40 into one disclosed, unleveraged vault; save the share balance and underlying allocation',use:'inspect the allocation report and reconcile shares with the underlying value; do not add to this pilot',monitor:'allocation changes, withdrawal liquidity, and underlying lending concentration',exit:'redeem the remaining shares, record net proceeds and curator fees, then revoke the vault allowance',gated:false};
  if(c.includes('rwa')||c.includes('cedefi')||c.includes('uncollateralized'))return {label:'Access-gated asset',check:'identity requirements, issuer or borrower risk, minimum subscription, custody, and redemption rights',enter:'request access and inspect the subscription minimum; subscribe only if eligible and the minimum fits this budget; otherwise stay in research',use:'check the issuer or credit report and document eligibility; do not simulate volume or bypass identity requirements',monitor:'issuer disclosures, custody, transfer restrictions, and redemption windows',exit:'request a permitted redemption and record settlement timing; transfer restrictions may prevent an immediate exit',gated:true};
  if(c.includes('cdp')||c.includes('dual-token'))return {label:'Collateralized mint',check:'whether a collateral/debt path exists, supported assets, oracle, debt and partial-repayment minimums, collateral-release rules, liquidation ratio, and stability fees',enter:'authorize collateral if needed, deposit up to $40, then mint at most $8 with debt below 20% of collateral and the protocol\'s stricter limit; reserve all minted tokens for repayment',use:'authorize exact repayment if needed, repay 25% of debt from the reserved tokens, then release up to $5 collateral only if debt stays below 20% and the protocol\'s stricter limit',monitor:'oracle moves, liquidation headroom, and accumulated stability fees',exit:'authorize final repayment if needed, repay all remaining debt plus fees, withdraw collateral, then clear both collateral and debt authorizations where present',gated:false};
  if(c.includes('lend')||c.includes('collateral'))return {label:'Supply-only lending',check:'supported supply assets, utilization, oracle design, bad debt, and withdrawal liquidity',enter:'supply up to $40 of a supported asset to one liquid market, disable collateral use where supported, and save the receipt balance',use:'inspect supply accrual and utilization; keep debt at zero and do not loop loans',monitor:'utilization, bad debt, oracle events, and supply withdrawal queues',exit:'withdraw the supplied asset and accrued balance; repay any accidental debt and revoke unused approvals',gated:false};
  if(c.includes('bridge'))return {label:'Bridge route test',check:'supported source/destination routes, token representation, finality, and refund procedure',enter:'bridge a supported asset along a published route involving the named network; verify the destination receipt before doing anything else',use:'test the reverse route with a small fraction; use a second recorded network only if that exact route is supported',monitor:'message completion, destination liquidity, and bridge pause notices',exit:'complete the supported return route and reconcile both transaction hashes and fees',gated:false};
  if(c.includes('staking')||c.includes('restak'))return {label:'Stake and exit test',check:'eligible assets, slashing exposure, validator concentration, receipt liquidity, and unbonding period',enter:'stake a supported asset without borrowing against the receipt; save the validator or pool identifier',use:'check rewards accounting and the unstaking queue; do not restake the receipt into another protocol',monitor:'validator health, slashing changes, receipt discount, and unbonding rules',exit:'request unstaking, wait the published unbonding window, then withdraw and reconcile the receipt',gated:false};
  if(c.includes('derivative')||c.includes('perpetual')||c.includes('basis'))return {label:'Bounded trading test',check:'margin assets, market liquidity, funding, liquidation rules, and maker/taker fees',enter:'fund a supported margin account; if trading is necessary, keep notional at $25 or less and leverage at 1x with a $5 loss limit',use:'inspect funding and position history, then close the test; do not churn trades for assumed points',monitor:'funding costs, spread, collateral health, and the $5 loss limit',exit:'close exposure, cancel resting orders, and withdraw unused margin',gated:false};
  if(c.includes('prediction'))return {label:'Prediction-market test',check:'jurisdictional access, resolution source, expiry, market liquidity, and dispute rules',enter:'fund the account and take one position costing no more than $10; keep the rest uncommitted',use:'review resolution criteria and position history; avoid opposing self-trades or repeated volume',monitor:'resolution updates, maximum loss, and exit liquidity',exit:'sell if liquid or redeem after resolution; withdraw the unused balance',gated:true};
  if(c.includes('insurance'))return {label:'Coverage review',check:'covered events, exclusions, insurer capacity, premium quote, term, and claim evidence',enter:'request a cover quote and buy only if the premium is $10 or less and the coverage fits a real exposure; otherwise stay in research',use:'save the policy identifier and document the insured exposure; do not buy unnecessary cover for assumed rewards',monitor:'coverage expiry, exclusions, insurer solvency, and claims notices',exit:'let suitable cover expire or use the published cancellation terms; save the policy record',gated:false};
  if(c.includes('payment')||c.includes('card')||c==='chain')return {label:'Network utility test',check:'wallet support, native-fee asset, recipient format, settlement time, and access restrictions',enter:'make a supported $10 transfer or payment and keep the remaining test budget liquid; confirm receipt at the destination',use:'make a second useful $5 transfer only if needed and record the receipt; use real activity rather than self-churn',monitor:'settlement, account limits, native-fee balance, and service availability',exit:'withdraw the unspent balance through the supported wallet flow and save the payment receipts',gated:false};
  if(c.includes('dex')||c.includes('liquidity'))return {label:'Liquidity test',check:'pool assets, liquidity depth, fee tier, slippage, price range, and impermanent-loss exposure',enter:'use a supported liquid pair and add at most $20 of each asset to an unleveraged LP position; skip any quote above 0.5% price impact',use:'inspect LP fees and the position range; avoid extra swaps or manufactured volume',monitor:'pool imbalance, fee accrual, price-range drift, and impermanent loss',exit:'remove liquidity, inspect both returned assets, and revoke pool allowances',gated:false};
  return {label:'Yield-position test',check:'strategy assets, yield source, leverage, withdrawal terms, and receipt-token accounting',enter:'deposit into one supported unleveraged strategy only after identifying the yield source; save the receipt balance',use:'inspect accrual and reconcile the receipt with underlying assets; make no new deposit',monitor:'strategy changes, receipt value, liquidity, and withdrawal queues',exit:'withdraw the remaining balance, record net proceeds, and revoke unused approvals',gated:false};
}
export function stepText(s:FarmStep):string { const out=`${s.text} Cost: ${s.cost}. Time: ${s.time}.`;if(out.length<20||out.length>600)throw new Error('farm step length outside gate');return out; }
export function farmSteps(p:SnapshotProtocol,age:number|null):FarmStep[] {
  const budget=planBudget(p,age),chain=budget.chain,hold=budget.hold_days,fee=feeFor(p),w=workflowFor(p);
  const stages=budget.transaction_budget?.stages,mint=!!stages;
  return [
    {text:`Research ${p.name}: find the app through its official documentation, verify the contract or market, and review ${w.check}. ${mint?'Stay research-only unless every stage fits the minimums, safety limits, action counts and fee caps.':w.gated?'No deposit until identity, jurisdiction and minimums are confirmed.':'Stop if the assets or withdrawal route are unclear.'}`,cost:'$0',time:'15 min, day 0'},
    {text:mint?`Prepare a separate wallet on ${chain}: fund the supported collateral and native fee asset in up to two transfers. Cap principal at $50 and keep a $${budget.gas_cap_usd} gas reserve. Quote every ledger action first; stay research-only if extra calls or total fees exceed the $${budget.spend_cap_usd} spend ceiling. Use only the documented wallet and authorization flow.`:`Prepare a separate wallet on ${chain}: cap principal at $50 and keep a $${budget.gas_cap_usd} total gas reserve. Quote all actions first; stop above the $${budget.spend_cap_usd} total spend ceiling. ${chain==='Bitcoin'?'Use only a documented compatible wallet flow.':'Fund the native fee asset and use exact-amount approvals.'}`,cost:`$50 reusable principal; funding gas up to $${(stages?.[0]?.actions.length??1)*fee}${mint?' for '+stages![0]!.actions.length+' funding actions':' from the shared reserve'}`,time:`${stages?.[0]?.active_minutes??10} min, day 0`},
    {text:`On the verified ${p.name} app, ${w.enter}. Leave at least $10 liquid and save the transaction hash. Skip any minimum above $40.`,cost:`up to $40 exposed; gas up to $${budget.setup_actions*fee} for ${budget.setup_actions} setup actions`,time:`${stages?.[1]?.active_minutes??20} min, day 0`},
    {text:`Day 7: ${w.use}. ${mint?'Record debt and collateral before/after, received assets, fees and settlement delay.':'For a redeemable deposit, test a $5 withdrawal before extending the position. Record the received amount, fee and settlement delay; do not pay for repeated activity.'}`,cost:`test gas up to $${(stages?.[2]?.actions.length??1)*fee}${mint?' for '+stages![2]!.actions.length+' probe actions':''}; product fees share one $${budget.product_fee_cap_usd} cap across the entire plan`,time:`${stages?.[2]?.active_minutes??10} min, day 7`},
    {text:`Observe for ${hold} days: check ${w.monitor}. Log balances and official rule changes once a week; make no new transactions. Exit early if withdrawal liquidity or the risk changes. This window is a research schedule.`,cost:'$0 new spend; deposited principal remains exposed',time:`${hold} elapsed days; 5 min weekly`},
    {text:`Exit ${p.name}: ${w.exit}. Reconcile principal, fees and any loss. Never assume rewards or a claim; queues can extend the exit beyond this schedule.`,cost:`gas up to $${budget.exit_actions*fee} for ${budget.exit_actions} exit/revoke actions; whole-plan spend ceiling $${budget.spend_cap_usd}, excluding principal losses`,time:`${stages?.[3]?.active_minutes??15} min plus the published redemption or unbonding queue`},
  ];
}
export interface BoardRow { rank:number; slug:string; name:string; category:string|null; chains:string[]; tvl_usd:number; effective_tvl_usd:number; change_7d:number|null; mcap_usd:null; listed_at:string|null; gecko_id:null; symbol:null; token_status:'pre-token'; age_days:number|null; implied_value_usd:number; model:{base_usd:number;tvl_score:number;growth_pct:number;growth_score:number;age_score:number;chain_count:number;outlier:boolean;neutral_growth_value_usd:number;tvl_stress_value_usd:number}; plan:PlanBudget; farm_steps:string[] }
export interface RadarRow extends Omit<BoardRow,'model'|'farm_steps'> { model:BoardRow['model']; farm_steps:string[] }
export interface LiveRow { slug:string; name:string; category:string|null; chains:string[]; tvl_usd:number; mcap_usd:number|null; change_7d:number|null }
export interface RadarData { as_of:string; source:string; floor_usd:number; universe_size:number; model:ModelConstants; model_version:string; calibration:Calibration; watchlist_size:number; watchlist_slugs:string[]; board_size:number; early_size:number; live_size:number; rows:RadarRow[]; live:LiveRow[] }
function bySlug(ps:SnapshotProtocol[]):Map<string,SnapshotProtocol>{return new Map(ps.map(p=>[p.slug,p]));}
function tie(a:SnapshotProtocol,b:SnapshotProtocol){return a.slug<b.slug?-1:a.slug>b.slug?1:0;}
export function buildBoard(s:Snapshot,m:ModelConstants=calibrateModel(s).model):BoardRow[] {
  const index=bySlug(s.protocols), chosen=new Map<string,SnapshotProtocol>();
  for(const slug of s.watchlist){const p=index.get(slug);if(!p||!isRankable(p,true))throw new SnapshotError(`watchlist record cannot be ranked: ${slug}`);chosen.set(slug,p);}
  const early=s.protocols.filter(p=>!chosen.has(p.slug)&&p.tvl_usd<s.floor_usd&&isRankable(p)).map(p=>({p,x:scoreProtocol(p,s.as_of,m)})).sort((a,b)=>b.x.implied-a.x.implied||tie(a.p,b.p)).slice(0,Math.max(0,BOARD_SIZE-chosen.size));
  for(const e of early)chosen.set(e.p.slug,e.p);
  const scored=[...chosen.values()].map(p=>({p,x:scoreProtocol(p,s.as_of,m)})).sort((a,b)=>b.x.implied-a.x.implied||tie(a.p,b.p));
  return scored.map((e,i)=>({rank:i+1,slug:e.p.slug,name:e.p.name,category:e.p.category,chains:e.p.chains,tvl_usd:e.p.tvl_usd,effective_tvl_usd:Math.round(e.x.effectiveTvl),change_7d:e.p.change_7d,mcap_usd:null,listed_at:e.p.listed_at,gecko_id:null,symbol:null,token_status:'pre-token',age_days:e.x.age,implied_value_usd:e.x.implied,model:{base_usd:Math.round(e.x.base),tvl_score:round4(e.x.tvlScore),growth_pct:e.x.growthPct,growth_score:round4(e.x.growthScore),age_score:round4(e.x.ageScore),chain_count:e.x.chainCount,outlier:e.x.outlier,neutral_growth_value_usd:e.x.neutralGrowthValue,tvl_stress_value_usd:e.x.tvlStressValue},plan:planBudget(e.p,e.x.age),farm_steps:farmSteps(e.p,e.x.age).map(stepText)}));
}
export function liveRows(s:Snapshot):LiveRow[]{return s.protocols.filter(p=>!isPreToken(p)&&p.category!=='CEX').sort((a,b)=>(b.mcap_usd??0)-(a.mcap_usd??0)||b.tvl_usd-a.tvl_usd||tie(a,b)).slice(0,LIVE_ROWS).map(p=>({slug:p.slug,name:p.name,category:p.category,chains:p.chains,tvl_usd:p.tvl_usd,mcap_usd:p.mcap_usd,change_7d:p.change_7d}));}
export function buildRadar(s:Snapshot,m?:ModelConstants,calibration?:Calibration):{board:BoardRow[];radar:RadarData}{
  const calibrated=m?{model:m,calibration:calibration||{kind:'fallback' as const,sample_size:0,anchor_usd:m.tvl_anchor,anchor_q1_usd:m.tvl_anchor,anchor_q3_usd:m.tvl_anchor,peers:[]}}:calibrateModel(s);
  const model=calibrated.model,board=buildBoard(s,model),live=liveRows(s);
  return {board,radar:{as_of:s.as_of,source:s.source,floor_usd:s.floor_usd,universe_size:s.protocols.length,model,model_version:MODEL_VERSION,calibration:calibrated.calibration,watchlist_size:s.watchlist.length,watchlist_slugs:s.watchlist.slice(),board_size:board.length,early_size:board.filter(r=>!s.watchlist.includes(r.slug)).length,live_size:live.length,rows:board.map(r=>({...r})),live}};
}
export class SnapshotError extends Error {constructor(message:string){super(message);this.name='SnapshotError';}}
export function parseSnapshot(text:string):Snapshot {let raw:unknown;try{raw=JSON.parse(text);}catch{throw new SnapshotError('snapshot.json is not JSON');}if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new SnapshotError('snapshot.json is not an object');const o=raw as Record<string,unknown>;if(typeof o.as_of!=='string'||typeof o.source!=='string'||typeof o.floor_usd!=='number'||!Array.isArray(o.protocols)||!Array.isArray(o.watchlist))throw new SnapshotError('snapshot.json missing required fields');const protocols=o.protocols.map((v,i)=>{if(!v||typeof v!=='object'||Array.isArray(v))throw new SnapshotError(`protocol ${i} is not an object`);const p=v as Record<string,unknown>;if(typeof p.slug!=='string'||typeof p.name!=='string'||typeof p.tvl_usd!=='number')throw new SnapshotError(`protocol ${i} missing identity or TVL`);return {slug:p.slug,name:p.name,category:typeof p.category==='string'?p.category:null,chains:Array.isArray(p.chains)?p.chains.filter((x):x is string=>typeof x==='string'):[],tvl_usd:p.tvl_usd,change_7d:typeof p.change_7d==='number'&&Number.isFinite(p.change_7d)?p.change_7d:null,mcap_usd:typeof p.mcap_usd==='number'&&Number.isFinite(p.mcap_usd)?p.mcap_usd:null,listed_at:typeof p.listed_at==='string'?p.listed_at:null,gecko_id:typeof p.gecko_id==='string'?p.gecko_id:null,symbol:typeof p.symbol==='string'?p.symbol:null};});return {as_of:o.as_of as string,source:o.source as string,floor_usd:o.floor_usd as number,protocols,watchlist:(o.watchlist as unknown[]).filter((x):x is string=>typeof x==='string')};}
export function boardIssue(board:BoardRow[],s:Snapshot):string|null {if(board.length<100||board.length>4000)return `board has ${board.length} rows`;const slugs=new Set(board.map(r=>r.slug));const missing=s.watchlist.filter(x=>!slugs.has(x));if(missing.length)return `missing watchlist ${missing.slice(0,4).join(', ')}`;const ranks=board.map(r=>r.rank).sort((a,b)=>a-b);for(let i=0;i<ranks.length;i++)if(ranks[i]!==i+1)return `rank ${i+1} is ${ranks[i]}`;const byRank=[...board].sort((a,b)=>a.rank-b.rank);for(let i=1;i<byRank.length;i++)if(byRank[i].implied_value_usd>byRank[i-1].implied_value_usd)return `value rises at rank ${i+1}`;if(new Set(board.map(r=>r.implied_value_usd)).size<2)return 'board has no value variation';for(const r of board){if(r.farm_steps.length<3||r.farm_steps.length>12)return `${r.slug} farm step count`;if(r.farm_steps.some(x=>x.trim().length<20||x.trim().length>600))return `${r.slug} farm step length`;if(!Number.isSafeInteger(r.implied_value_usd)||r.implied_value_usd<=0)return `${r.slug} invalid value`; }return null;}
export function dataScript(r:RadarData):string{return `window.RADAR=${JSON.stringify(r)};\n`;}
