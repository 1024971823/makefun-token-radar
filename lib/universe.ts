// Version labels alone do not establish duplicate protocols. Never sum versions.
import {isPreToken,isRankable as legacyRankable} from './legacy-v13.ts';
import type {Snapshot,SnapshotProtocol} from './legacy-v13.ts';
const suffix=/\s(v\d+(\.\d+)?|\d+\.\d+)$/i;
export const versionFamily=(p:SnapshotProtocol)=>p.slug.replace(/-v\d+(?:\.\d+)?$/i,'').replace(/-protocol$/i,'');
export function versionDecision(p:SnapshotProtocol,s:Snapshot){
 if(!suffix.test(p.name))return null;
 const root=versionFamily(p),family=s.protocols.filter(q=>q.slug===root||q.slug.startsWith(root+'-'));
 const siblings=family.filter(q=>q.slug!==p.slug);
 const other=siblings.find(q=>!suffix.test(q.name)||!isPreToken(q));
 const representative=family.slice().sort((a,b)=>b.tvl_usd-a.tvl_usd||(a.slug<b.slug?-1:1))[0]!;
 const admitted=!other&&representative.slug===p.slug&&legacyRankable({...p,name:p.name.replace(suffix,'')});
 return {admitted,family:root,siblings:siblings.map(q=>q.slug).sort(),representative:other?.slug||representative.slug,reason:admitted?'Only snapshot family representative; parentage unresolved':'Another snapshot family representative or recorded token'};
}
export function boardUniverse(s:Snapshot){const watch=new Set(s.watchlist);return s.protocols.filter(p=>legacyRankable(p,watch.has(p.slug))||isPreToken(p)&&versionDecision(p,s)?.admitted).map(p=>({...p,version_representative:!!versionDecision(p,s)?.admitted,parentage_unresolved:!watch.has(p.slug)&&(p.tvl_usd>=s.floor_usd||!!versionDecision(p,s)?.admitted)}));}
