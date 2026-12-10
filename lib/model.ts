// Token Radar v1 model. Pure functions over the sealed snapshot; no network and no name list.
export interface SnapshotProtocol { slug:string; name:string; category:string|null; chains:string[]; tvl_usd:number; change_7d:number|null; mcap_usd:number|null; listed_at:string|null; gecko_id:string|null; symbol:string|null }
export interface Snapshot { as_of:string; source:string; floor_usd:number; protocols:SnapshotProtocol[]; watchlist:string[] }
export interface ModelConstants {
  tvl_anchor:number; tvl_scale:number; tvl_exponent:number;
  growth_cap:number; growth_floor:number; growth_positive_weight:number; growth_negative_weight:number;
  age_scale_days:number; age_floor:number; age_range:number; chain_weight:number; chain_cap:number;
}
export const MODEL:ModelConstants={
  tvl_anchor:40_000_000,tvl_scale:5_000_000,tvl_exponent:1.30,
  growth_cap:80,growth_floor:-40,growth_positive_weight:.38,growth_negative_weight:.16,
  age_scale_days:540,age_floor:.86,age_range:.30,chain_weight:.025,chain_cap:8,
};
export const MODEL_VERSION='radar-v1.2';
export const BOARD_SIZE=200;
export const LIVE_ROWS=32;
const DAY_MS=86_400_000;
const VERSIONED=/\s(v\d+(\.\d+)?|V\d+(\.\d+)?|\d+\.\d+)$/;
const PRODUCT_WORD=/\b(wrapped|staked|staking)\b/i;
const clamp=(n:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,n));
const finite=(n:unknown,fallback:number)=>typeof n==='number'&&Number.isFinite(n)?n:fallback;
const round4=(n:number)=>Math.round(n*1e4)/1e4;

export function ageDays(asOf:string,listedAt:string|null):number|null {
  if(!listedAt)return null;
  const a=Date.parse(`${asOf}T00:00:00Z`), b=Date.parse(`${listedAt}T00:00:00Z`);
  return Number.isFinite(a)&&Number.isFinite(b)?Math.max(0,Math.floor((a-b)/DAY_MS)):null;
}
export function isPreToken(p:SnapshotProtocol):boolean { return p.mcap_usd===null&&p.gecko_id===null&&p.symbol===null; }
export function isRankable(p:SnapshotProtocol):boolean { return isPreToken(p)&&p.category!=='CEX'&&!VERSIONED.test(p.name)&&!PRODUCT_WORD.test(p.name); }
export interface ScoreBreakdown { implied:number; base:number; tvlScore:number; growthPct:number; growthScore:number; ageScore:number; chainScore:number; age:number|null; chainCount:number; outlier:boolean }
export function scoreProtocol(p:SnapshotProtocol,asOf:string,m:ModelConstants=MODEL):ScoreBreakdown {
  const tvl=Math.max(0,finite(p.tvl_usd,0));
  const logRatio=Math.log1p(tvl/m.tvl_scale)/Math.log1p(10);
  const tvlScore=Math.pow(Math.max(0,logRatio),m.tvl_exponent);
  const base=m.tvl_anchor*tvlScore;
  const raw=finite(p.change_7d,0); const growthPct=clamp(raw,m.growth_floor,m.growth_cap);
  const pos=Math.max(growthPct,0), neg=Math.max(-growthPct,0);
  const growthScore=1+m.growth_positive_weight*Math.log1p(pos/10)/Math.log1p(m.growth_cap/10)-m.growth_negative_weight*Math.log1p(neg/10)/Math.log1p(-m.growth_floor/10);
  const age=ageDays(asOf,p.listed_at);
  const ageScore=age===null?1:m.age_floor+m.age_range*(1-Math.exp(-age/m.age_scale_days));
  const chainCount=new Set((p.chains||[]).filter(Boolean)).size;
  const chainScore=1+m.chain_weight*Math.log2(clamp(Math.max(chainCount,1),1,m.chain_cap));
  return {implied:Math.max(1,Math.round(base*growthScore*ageScore*chainScore)),base,tvlScore,growthPct,growthScore,ageScore,chainScore,age,chainCount,outlier:raw!==growthPct};
}

export interface FarmStep { text:string; cost:string; time:string }
const chainOf=(p:SnapshotProtocol)=>p.chains?.[0]||'the primary chain';
// Uses protocol-wide snapshot TVL bands; chain-level TVL is not present in the input.
function capitalFor(p:SnapshotProtocol):number { return p.tvl_usd>=1_000_000_000?200:p.tvl_usd>=100_000_000?100:50; }
function tvlBand(p:SnapshotProtocol):string { return p.tvl_usd>=1_000_000_000?'at least $1B':p.tvl_usd>=100_000_000?'$100M to <$1B':'below $100M'; }
function tvlLabel(n:number):string { return n>=1_000_000_000?`$${(n/1_000_000_000).toFixed(2)}B`:n>=1_000_000?`$${(n/1_000_000).toFixed(1)}M`:n>=1_000?`$${Math.round(n/1_000)}K`:`$${Math.round(n)}`; }
function holdFor(age:number|null):number { return age===null?30:age<120?60:age<365?45:30; }
// These are fee reserves, not fees observed in the snapshot. Do not infer chain-local TVL.
function feeFor(p:SnapshotProtocol):number { return chainOf(p)==='Ethereum'?12:chainOf(p)==='Bitcoin'?4:3; }
interface Workflow {label:string;check:string;enter:string;use:string;monitor:string;exit:string;gated:boolean}
export function workflowFor(p:SnapshotProtocol):Workflow {
  const c=(p.category||'').toLowerCase();
  if(c.includes('curator')||c.includes('allocator')||c.includes('vault'))return {label:'Curated vault',check:'underlying markets, curator fees, share accounting, and redemption queues',enter:'deposit into one disclosed, unleveraged vault; save the share balance and underlying allocation',use:'inspect the allocation report and reconcile shares with the underlying value; only add funds if you need more exposure',monitor:'allocation changes, withdrawal liquidity, and underlying lending concentration',exit:'redeem a small share lot first, then the balance; record net proceeds and all vault fees',gated:false};
  if(c.includes('rwa')||c.includes('cedefi')||c.includes('uncollateralized'))return {label:'Access-gated asset',check:'identity requirements, issuer or borrower risk, minimum subscription, custody, and redemption rights',enter:'request access and inspect the subscription minimum; subscribe only if eligible and the minimum fits this budget; otherwise stay in research',use:'check the issuer or credit report and document eligibility; do not simulate volume or bypass identity requirements',monitor:'issuer disclosures, custody, transfer restrictions, and redemption windows',exit:'request a permitted redemption and record settlement timing; transfer restrictions may prevent an immediate exit',gated:true};
  if(c.includes('cdp')||c.includes('dual-token'))return {label:'Collateralized mint',check:'accepted collateral, oracle source, minimum debt, liquidation ratio, and stability fees',enter:'open a small collateral position only if the minimum fits; keep borrowing below 20% of collateral and save the health ratio',use:'repay a small portion of debt and check the collateral ratio; skip minting if no safe minimum is available',monitor:'oracle moves, liquidation headroom, and accumulated stability fees',exit:'repay the debt, withdraw collateral, and revoke unused allowances',gated:false};
  if(c.includes('lend')||c.includes('collateral'))return {label:'Supply-only lending',check:'supported supply assets, utilization, oracle design, bad debt, and withdrawal liquidity',enter:'supply a supported asset to one liquid market; use a supply-only position and save the receipt balance',use:'inspect supply accrual and utilization; test a small withdrawal instead of looping loans',monitor:'utilization, bad debt, oracle events, and supply withdrawal queues',exit:'withdraw the supplied asset and accrued balance; repay any accidental debt and revoke unused approvals',gated:false};
  if(c.includes('bridge'))return {label:'Bridge route test',check:'supported source/destination routes, token representation, finality, and refund procedure',enter:'bridge a supported asset along a published route involving the named network; verify the destination receipt before doing anything else',use:'test the reverse route with a small fraction; use a second recorded network only if that exact route is supported',monitor:'message completion, destination liquidity, and bridge pause notices',exit:'complete the supported return route and reconcile both transaction hashes and fees',gated:false};
  if(c.includes('staking')||c.includes('restak'))return {label:'Stake and exit test',check:'eligible assets, slashing exposure, validator concentration, receipt liquidity, and unbonding period',enter:'stake a supported asset without borrowing against the receipt; save the validator or pool identifier',use:'check rewards accounting and the unstaking queue; do not restake the receipt into another protocol',monitor:'validator health, slashing changes, receipt discount, and unbonding rules',exit:'request unstaking, wait the published unbonding window, then withdraw and reconcile the receipt',gated:false};
  if(c.includes('derivative')||c.includes('perpetual')||c.includes('basis'))return {label:'Bounded trading test',check:'margin assets, market liquidity, funding, liquidation rules, and maker/taker fees',enter:'fund a supported margin account; if trading is necessary, keep notional at $25 or less and leverage at 1x with a $5 loss limit',use:'inspect funding and position history, then close the test; do not churn trades for assumed points',monitor:'funding costs, spread, collateral health, and the $5 loss limit',exit:'close exposure, cancel resting orders, and withdraw unused margin',gated:false};
  if(c.includes('prediction'))return {label:'Prediction-market test',check:'jurisdictional access, resolution source, expiry, market liquidity, and dispute rules',enter:'fund the account and take one position costing no more than $10; keep the rest uncommitted',use:'review resolution criteria and position history; avoid opposing self-trades or repeated volume',monitor:'resolution updates, maximum loss, and exit liquidity',exit:'sell if liquid or redeem after resolution; withdraw the unused balance',gated:true};
  if(c.includes('insurance'))return {label:'Coverage review',check:'covered events, exclusions, insurer capacity, premium quote, term, and claim evidence',enter:'request a cover quote and buy only if the premium is $10 or less and the coverage fits a real exposure; otherwise stay in research',use:'save the policy identifier and document the insured exposure; do not buy unnecessary cover for assumed rewards',monitor:'coverage expiry, exclusions, insurer solvency, and claims notices',exit:'let suitable cover expire or use the published cancellation terms; save the policy record',gated:false};
  if(c.includes('payment')||c.includes('card')||c==='chain')return {label:'Network utility test',check:'wallet support, native-fee asset, recipient format, settlement time, and access restrictions',enter:'make a supported $10 transfer or payment and keep the remaining test budget liquid; confirm receipt at the destination',use:'make a second useful $5 transfer only if needed and record the receipt; use real activity rather than self-churn',monitor:'settlement, account limits, native-fee balance, and service availability',exit:'withdraw the unspent balance through the supported wallet flow and save the payment receipts',gated:false};
  if(c.includes('dex')||c.includes('liquidity'))return {label:'Liquidity test',check:'pool assets, liquidity depth, fee tier, slippage, price range, and impermanent-loss exposure',enter:'use a supported liquid pair, split the budget across both assets, and add a small unleveraged LP position',use:'make one useful $10 swap only if you need it; inspect LP fees and avoid manufactured volume',monitor:'pool imbalance, fee accrual, price-range drift, and impermanent loss',exit:'remove liquidity, inspect both returned assets, and revoke pool allowances',gated:false};
  return {label:'Yield-position test',check:'strategy assets, yield source, leverage, withdrawal terms, and receipt-token accounting',enter:'deposit into one supported unleveraged strategy only after identifying the yield source; save the receipt balance',use:'inspect accrual and reconcile the receipt; add only if the position serves a real allocation need',monitor:'strategy changes, receipt value, liquidity, and withdrawal queues',exit:'withdraw a small lot first, then the rest; record net proceeds and revoke unused approvals',gated:false};
}
export function stepText(s:FarmStep):string { const out=`${s.text} Cost: ${s.cost}. Time: ${s.time}.`; return out.length>600?`${out.slice(0,597)}...`:out.length<20?`${out} Review the published terms.`:out; }
export function farmSteps(p:SnapshotProtocol,age:number|null):FarmStep[] {
  const capital=capitalFor(p), chain=chainOf(p), hold=holdFor(age), fee=feeFor(p), w=workflowFor(p);
  return [
    {text:`Research ${p.name}: verify its published app address and review ${w.check}. ${w.gated?'Stop at research if access or minimums do not fit.':'Use a separate wallet and stop if the risk is unclear.'}`,cost:'$0 research',time:'15 minutes'},
    {text:`Set a $${capital} test cap on ${chain}. Snapshot TVL is ${tvlLabel(p.tvl_usd)} (${tvlBand(p)} budget band); confirm supported assets and the current fee quote, then hold the native fee asset.`,cost:`$${capital} capital cap, $${fee} fee reserve; estimates only`,time:'10 minutes'},
    {text:`On ${p.name}'s verified app on ${chain}, ${w.enter}. Keep the first position within $${capital}; skip it if the published minimum exceeds that cap.`,cost:`up to $${capital} exposed plus up to $${fee} setup fees`,time:'20 minutes'},
    {text:`For the ${w.label.toLowerCase()} workflow, ${w.use}. Save transaction hashes, amounts, and receipt balances in a log.`,cost:`$${fee} fee allowance; $0 if research only`,time:'10 minutes weekly'},
    {text:`Observe for ${hold} days: check ${w.monitor}. Exit sooner if risk increases; this hold window is a research cadence, not a qualification rule.`,cost:`$${capital} maximum capital at risk; $0 planned new spend`,time:`${hold} days; 5 minutes weekly`},
    {text:`Exit ${p.name}: ${w.exit}. Log the result and review only published reward rules; never assume a claim, eligibility, or launch.`,cost:`$${fee} exit reserve; product fees or losses extra`,time:'15 minutes plus any disclosed queue'},
  ];
}
export interface BoardRow { rank:number; slug:string; name:string; category:string|null; chains:string[]; tvl_usd:number; change_7d:number|null; mcap_usd:null; listed_at:string|null; gecko_id:null; symbol:null; token_status:'pre-token'; age_days:number|null; implied_value_usd:number; model:{base_usd:number;tvl_score:number;growth_pct:number;growth_score:number;age_score:number;chain_score:number;chain_count:number;outlier:boolean}; farm_steps:string[] }
export interface RadarRow extends Omit<BoardRow,'model'|'farm_steps'> { model:BoardRow['model']; farm_steps:string[] }
export interface LiveRow { slug:string; name:string; category:string|null; chains:string[]; tvl_usd:number; mcap_usd:number|null; change_7d:number|null }
export interface RadarData { as_of:string; source:string; floor_usd:number; universe_size:number; model:ModelConstants; model_version:string; watchlist_size:number; watchlist_slugs:string[]; board_size:number; early_size:number; live_size:number; rows:RadarRow[]; live:LiveRow[] }
function bySlug(ps:SnapshotProtocol[]):Map<string,SnapshotProtocol>{return new Map(ps.map(p=>[p.slug,p]));}
function tie(a:SnapshotProtocol,b:SnapshotProtocol){return a.slug<b.slug?-1:a.slug>b.slug?1:0;}
export function buildBoard(s:Snapshot,m:ModelConstants=MODEL):BoardRow[] {
  const index=bySlug(s.protocols), chosen=new Map<string,SnapshotProtocol>();
  for(const slug of s.watchlist){const p=index.get(slug);if(p)chosen.set(slug,p);}
  const early=s.protocols.filter(p=>!chosen.has(p.slug)&&p.tvl_usd<s.floor_usd&&isRankable(p)).map(p=>({p,x:scoreProtocol(p,s.as_of,m)})).sort((a,b)=>b.x.implied-a.x.implied||tie(a.p,b.p)).slice(0,Math.max(0,BOARD_SIZE-chosen.size));
  for(const e of early)chosen.set(e.p.slug,e.p);
  const scored=[...chosen.values()].map(p=>({p,x:scoreProtocol(p,s.as_of,m)})).sort((a,b)=>b.x.implied-a.x.implied||tie(a.p,b.p));
  return scored.map((e,i)=>({rank:i+1,slug:e.p.slug,name:e.p.name,category:e.p.category,chains:e.p.chains,tvl_usd:e.p.tvl_usd,change_7d:e.p.change_7d,mcap_usd:null,listed_at:e.p.listed_at,gecko_id:null,symbol:null,token_status:'pre-token',age_days:e.x.age,implied_value_usd:e.x.implied,model:{base_usd:Math.round(e.x.base),tvl_score:round4(e.x.tvlScore),growth_pct:e.x.growthPct,growth_score:round4(e.x.growthScore),age_score:round4(e.x.ageScore),chain_score:round4(e.x.chainScore),chain_count:e.x.chainCount,outlier:e.x.outlier},farm_steps:farmSteps(e.p,e.x.age).map(stepText)}));
}
export function liveRows(s:Snapshot):LiveRow[]{return s.protocols.filter(p=>!isPreToken(p)&&p.category!=='CEX').sort((a,b)=>(b.mcap_usd??0)-(a.mcap_usd??0)||b.tvl_usd-a.tvl_usd||tie(a,b)).slice(0,LIVE_ROWS).map(p=>({slug:p.slug,name:p.name,category:p.category,chains:p.chains,tvl_usd:p.tvl_usd,mcap_usd:p.mcap_usd,change_7d:p.change_7d}));}
export function buildRadar(s:Snapshot,m:ModelConstants=MODEL):{board:BoardRow[];radar:RadarData}{const board=buildBoard(s,m), live=liveRows(s);return {board,radar:{as_of:s.as_of,source:s.source,floor_usd:s.floor_usd,universe_size:s.protocols.length,model:m,model_version:MODEL_VERSION,watchlist_size:s.watchlist.length,watchlist_slugs:s.watchlist.slice(),board_size:board.length,early_size:board.filter(r=>!s.watchlist.includes(r.slug)).length,live_size:live.length,rows:board.map(r=>({...r})),live}};}
export class SnapshotError extends Error {constructor(message:string){super(message);this.name='SnapshotError';}}
export function parseSnapshot(text:string):Snapshot {let raw:unknown;try{raw=JSON.parse(text);}catch{throw new SnapshotError('snapshot.json is not JSON');}if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new SnapshotError('snapshot.json is not an object');const o=raw as Record<string,unknown>;if(typeof o.as_of!=='string'||typeof o.source!=='string'||typeof o.floor_usd!=='number'||!Array.isArray(o.protocols)||!Array.isArray(o.watchlist))throw new SnapshotError('snapshot.json missing required fields');const protocols=o.protocols.map((v,i)=>{if(!v||typeof v!=='object'||Array.isArray(v))throw new SnapshotError(`protocol ${i} is not an object`);const p=v as Record<string,unknown>;if(typeof p.slug!=='string'||typeof p.name!=='string'||typeof p.tvl_usd!=='number')throw new SnapshotError(`protocol ${i} missing identity or TVL`);return {slug:p.slug,name:p.name,category:typeof p.category==='string'?p.category:null,chains:Array.isArray(p.chains)?p.chains.filter((x):x is string=>typeof x==='string'):[],tvl_usd:p.tvl_usd,change_7d:typeof p.change_7d==='number'&&Number.isFinite(p.change_7d)?p.change_7d:null,mcap_usd:typeof p.mcap_usd==='number'&&Number.isFinite(p.mcap_usd)?p.mcap_usd:null,listed_at:typeof p.listed_at==='string'?p.listed_at:null,gecko_id:typeof p.gecko_id==='string'?p.gecko_id:null,symbol:typeof p.symbol==='string'?p.symbol:null};});return {as_of:o.as_of as string,source:o.source as string,floor_usd:o.floor_usd as number,protocols,watchlist:(o.watchlist as unknown[]).filter((x):x is string=>typeof x==='string')};}
export function boardIssue(board:BoardRow[],s:Snapshot):string|null {if(board.length<100||board.length>4000)return `board has ${board.length} rows`;const slugs=new Set(board.map(r=>r.slug));const missing=s.watchlist.filter(x=>!slugs.has(x));if(missing.length)return `missing watchlist ${missing.slice(0,4).join(', ')}`;const ranks=board.map(r=>r.rank).sort((a,b)=>a-b);for(let i=0;i<ranks.length;i++)if(ranks[i]!==i+1)return `rank ${i+1} is ${ranks[i]}`;const byRank=[...board].sort((a,b)=>a.rank-b.rank);for(let i=1;i<byRank.length;i++)if(byRank[i].implied_value_usd>byRank[i-1].implied_value_usd)return `value rises at rank ${i+1}`;if(new Set(board.map(r=>r.implied_value_usd)).size<2)return 'board has no value variation';for(const r of board){if(r.farm_steps.length<3||r.farm_steps.length>12)return `${r.slug} farm step count`;if(r.farm_steps.some(x=>x.trim().length<20||x.trim().length>600))return `${r.slug} farm step length`;if(!Number.isSafeInteger(r.implied_value_usd)||r.implied_value_usd<=0)return `${r.slug} invalid value`; }return null;}
export function dataScript(r:RadarData):string{return `window.RADAR=${JSON.stringify(r)};\n`;}
