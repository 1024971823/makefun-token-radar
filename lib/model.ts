// Snapshot-fitted value times token-record probability proxy; no identity overrides.
import { fitModels, predict, predictFit, bootstrapModels, quantile, hash32 } from './fit.ts';
import { FARM, planFor, farmStrings, economics } from './farm.ts';
import { ageDays, isPreToken, isRankable, parseSnapshot, SnapshotError } from './legacy-v13.ts';
import type { Snapshot, SnapshotProtocol } from './legacy-v13.ts';
import {boardUniverse} from './universe.ts';
export {ageDays,isPreToken,isRankable,parseSnapshot,SnapshotError};
export type {Snapshot,SnapshotProtocol};
export const MODEL_VERSION='radar-v2.2-validated-clock';
export const calibrateModel=fitModels;
export type BoardRow=any;
export type RadarData=any;
const tie=(a:any,b:any)=>a.slug<b.slug?-1:a.slug>b.slug?1:0;
export function scoreProtocol(p:SnapshotProtocol,asOf:string,m:any){
 const age=ageDays(asOf,p.listed_at),record={...p,age_days:age},z=predict(record,m),qs=m.residual_quantiles;
 const neutral={...record,tvl_usd:1e8},anchor=predictFit(neutral,m.value);
 return {age,launch:z.launch,odds:z.odds,implied:Math.max(1,Math.round(z.launch*z.odds)),value_interval_usd:[1,2].map(i=>Math.max(1,Math.round(z.launch*z.odds*10**qs[i]))),wide_interval_usd:[0,3].map(i=>Math.max(1,Math.round(z.launch*z.odds*10**qs[i]))),model:{launch_value_raw:z.launch,anchor_usd:anchor,size_multiple:z.launch/Math.max(1,p.tvl_usd),size_factor:z.launch/anchor,category_factor:1,growth_factor:1,age_factor:1,chain_factor:1,value_features:m.value.terms,odds_features:m.odds.terms}};
}
export function buildBoard(s:Snapshot,m:any=fitModels(s).model){
 const watch=new Set(s.watchlist),chosen=boardUniverse(s).sort(tie);
 for(const slug of watch)if(!chosen.some(p=>p.slug===slug))throw new SnapshotError(`watchlist not rankable: ${slug}`);
 const rows=chosen.map(p=>{const x=scoreProtocol(p,s.as_of,m),plan=planFor(p);return {...p,rank:0,rank_range:[0,0],token_status:'pre-token',age_days:x.age,launch_value_usd:Math.max(1,Math.round(x.launch)),token_odds:x.odds,implied_value_usd:x.implied,value_interval_usd:x.value_interval_usd,wide_interval_usd:x.wide_interval_usd,model:x.model,plan,farm_steps:farmStrings(plan)};}).sort((a,b)=>b.implied_value_usd-a.implied_value_usd||tie(a,b));
 rows.forEach((r,i)=>{r.rank=i+1;r.rank_range=[i+1,i+1];});
 const ranks=new Map(rows.map(r=>[r.slug,[] as number[]]));
 const refits=bootstrapModels(s,m);
 for(const fit of refits){const ordered=chosen.map(p=>{const z=predict(p,fit);return {slug:p.slug,value:z.launch*z.odds};}).sort((a,b)=>b.value-a.value||tie(a,b));ordered.forEach((r,i)=>ranks.get(r.slug)!.push(i+1));}
 for(const r of rows){const a=ranks.get(r.slug)!;r.rank_range=[Math.max(1,Math.floor(quantile(a,.1))),Math.min(rows.length,Math.ceil(quantile(a,.9)))];}
 return rows;
}
function exclusionReason(p:SnapshotProtocol):string|null{
 if(p.category==='CEX')return 'CEX / exchange';
 if(/\s(v\d+(\.\d+)?|\d+\.\d+)$/i.test(p.name))return 'Version alias';
 if(/\b(wrapped|staked|staking)\b/i.test(p.name))return 'Wrapped / staked product';
 if(/^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/i.test(p.name))return 'Exchange product';
 if(['Bridge','Cross Chain Bridge','Canonical Bridge'].includes(p.category||''))return 'Bridge / wrapped exposure';
 if(['Liquid Staking','Liquid Restaking','Restaked BTC','Staking Pool','Restaking','Stablecoin Wrapper','Anchor BTC','Decentralized BTC'].includes(p.category||''))return 'Receipt / parent exposure';
 return null;
}
export function ledgerFor(s:Snapshot,board:any[]){
 const ranks=new Map(board.map(r=>[r.slug,r.rank])),watch=new Set(s.watchlist);
 const rows=s.protocols.slice().sort(tie).map(p=>{const rank=ranks.get(p.slug)??null,why=exclusionReason(p),status=rank?'ranked':!isPreToken(p)?'live':'excluded',reason=rank?(board[rank-1]?.version_representative?'Ranked · version representative':watch.has(p.slug)?'Ranked · watchlist':p.tvl_usd<s.floor_usd?'Ranked · early':'Ranked · off-list'):status==='live'?'Token recorded':why||'Unresolved parent exposure';return {...p,status,reason,rank};});
 const groups=[...new Set(rows.map(r=>r.reason))].map((label,i)=>({key:`g${i}`,label,count:rows.filter(r=>r.reason===label).length,tvl_usd:rows.filter(r=>r.reason===label).reduce((n,r)=>n+r.tvl_usd,0)}));
 return {total:rows.length,ranked:rows.filter(r=>r.status==='ranked').length,live:rows.filter(r=>r.status==='live').length,excluded:rows.filter(r=>r.status==='excluded').length,groups,rows,excluded_top:rows.filter(r=>r.status==='excluded').sort((a,b)=>b.tvl_usd-a.tvl_usd||tie(a,b)).slice(0,8)};
}
export function buildRadar(s:Snapshot,m?:any,calibration?:any){const fit=m&&calibration?{model:m,calibration}:fitModels(s),board=buildBoard(s,fit.model),ledger=ledgerFor(s,board),live=ledger.rows.filter((r:any)=>r.status==='live').sort((a:any,b:any)=>(b.mcap_usd??0)-(a.mcap_usd??0)||tie(a,b));const canonical=board.map(r=>`${r.rank}|${r.slug}|${r.implied_value_usd}`).join('\n');const integrity={row_count:board.length,sum_usd:board.reduce((n,r)=>n+r.implied_value_usd,0),checksum:hash32(canonical).toString(16).padStart(8,'0'),checksum_spec:'FNV1a32 rank|slug|implied newline (no terminal newline)',watchlist_covered:s.watchlist.filter(slug=>board.some(r=>r.slug===slug)).length,watchlist_expected:s.watchlist.length,ledger_count:ledger.rows.length,ledger_expected:s.protocols.length,model_recomputed:board.filter(r=>scoreProtocol(r,s.as_of,fit.model).implied===r.implied_value_usd).length};return {board,radar:{as_of:s.as_of,source:s.source,floor_usd:s.floor_usd,universe_size:s.protocols.length,model:fit.model,model_version:MODEL_VERSION,calibration:fit.calibration,watchlist_size:s.watchlist.length,watchlist_slugs:s.watchlist,board_size:board.length,early_size:board.filter(r=>!s.watchlist.includes(r.slug)&&r.tvl_usd<s.floor_usd).length,unresolved_size:board.filter(r=>r.parentage_unresolved).length,version_size:board.filter(r=>r.version_representative).length,offlist_size:board.filter(r=>!s.watchlist.includes(r.slug)&&r.tvl_usd>=s.floor_usd).length,live_size:live.length,rows:board,live,ledger,integrity,farm_now:board.filter(r=>economics(r).verdict==='Farm now').length}};}
export function boardIssue(board:any[],s:Snapshot):string|null{if(board.length<100||board.length>4000)return `board size ${board.length}`;if(new Set(board.map(r=>r.slug)).size!==board.length)return 'duplicate slugs';for(let i=0;i<board.length;i++){const r=board[i];if(r.rank!==i+1)return 'rank sequence';if(!Number.isSafeInteger(r.implied_value_usd)||r.implied_value_usd<=0)return 'invalid value';if(i&&r.implied_value_usd>board[i-1].implied_value_usd)return 'value order';if(r.farm_steps.length<3||r.farm_steps.length>12||r.farm_steps.some((x:string)=>x.length<20||x.length>600))return 'invalid farm steps';}for(const slug of s.watchlist)if(!board.some(r=>r.slug===slug))return `missing ${slug}`;return null;}
export function dataScript(r:any):string{return `window.RADAR=${JSON.stringify(r)};\n`;}
