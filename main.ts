// Token Radar v2 build entry. Standard library only; deterministic sealed snapshot -> artifacts.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, calibrateModel, dataScript, MODEL_VERSION, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here=fileURLToPath(new URL('.',import.meta.url));
const TEXT_MAX_BYTES=65_536;
const SCREENSHOT_CAPS={max:4,max_bytes:524_288};
const NAME=/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;
function arg(name:string,fallback:string):string {const at=process.argv.indexOf(`--${name}`);if(at>=0&&at+1<process.argv.length)return process.argv[at+1]!;const eq=process.argv.find(x=>x.startsWith(`--${name}=`));return eq===undefined?fallback:eq.slice(name.length+3);}
const inputArg=arg('input','/input');
const inputFile=inputArg.endsWith('.json')?inputArg:join(inputArg,'snapshot.json');
if(!existsSync(inputFile)){process.stderr.write(`token radar: no snapshot at ${inputFile}\n`);process.exit(2);}
const out=arg('output',process.env.MAKEFUN_OUTPUT_DIR??'/output');
const snapshot=parseSnapshot(readFileSync(inputFile,'utf8'));
const {model,calibration}=calibrateModel(snapshot);
const {board,radar}=buildRadar(snapshot,model,calibration);
const issue=boardIssue(board,snapshot);
if(issue){process.stderr.write(`token radar: ${issue}\n`);process.exit(1);}
mkdirSync(out,{recursive:true});
const boardBytes=`${JSON.stringify({rows:board})}\n`;
writeFileSync(join(out,'board.json'),boardBytes);
radar.integrity.board_sha256=createHash('sha256').update(boardBytes).digest('hex');
writeFileSync(join(out,'data.js'),dataScript(radar));
function copyDir(from:string,to:string):string[]{mkdirSync(to,{recursive:true});const copied:string[]=[];for(const name of readdirSync(from).sort()){if(name.startsWith('.'))continue;const src=join(from,name);if(statSync(src).isFile()){if(!NAME.test(name))throw new Error(`invalid artifact name ${name}`);copyFileSync(src,join(to,name));copied.push(name);}}return copied;}
copyDir(join(here,'dashboard'),join(out,'dashboard'));
// Compact, source-visible evidence for the dossier. Full inputs remain in data.js.
const metric=(a:any)=>a?Object.fromEntries(Object.entries(a).filter(([k])=>k!=='folds')):undefined;
const compact=(a:any)=>({validation:a.validation,holdout:a.holdout,walk_forward:metric(a.walk_forward),split:a.split,stages:a.stages.map((z:any)=>({term:z.term,validation:z.validation,test:z.test,walk_forward:metric(z.walk_forward),kept:z.kept})),audit:{survivors:a.audit.survivors,candidate_count:a.audit.candidates.length,selection:a.audit.selection,placebos:a.audit.placebos.map((z:any)=>({id:z.id,validation:z.validation,test:z.test,walk_forward:metric(z.walk_forward),passed:z.passed}))},});
const audit={model_version:MODEL_VERSION,as_of:snapshot.as_of,model,calibration:{kind:calibration.kind,sample_size:calibration.sample_size,value:compact(calibration.value),odds:{...compact(calibration.odds),records:undefined},candidates_tested:calibration.candidates_tested,fold_warning:calibration.fold_warning,placebo_rejected:calibration.placebo_rejected},rank1:{slug:board[0].slug,implied_value_usd:board[0].implied_value_usd,launch_value_usd:board[0].launch_value_usd,token_odds:board[0].token_odds},integrity:radar.integrity,ledger:{total:radar.ledger.total,ranked:radar.ledger.ranked,live:radar.ledger.live,excluded:radar.ledger.excluded},farm_now:radar.farm_now};
writeFileSync(join(out,'dashboard','model-audit.js'),`window.RADAR_AUDIT=${JSON.stringify(audit)};\n`);
const dashboardBytes=readdirSync(join(out,'dashboard')).reduce((n,f)=>n+statSync(join(out,'dashboard',f)).size,0);
if(dashboardBytes>=64000)throw new Error(`dashboard source ${dashboardBytes} bytes must be <64000`);
const screenshots=copyDir(join(here,'screenshots'),join(out,'screenshots'));
if(screenshots.length<3)throw new Error(`screenshots/ needs 3 images; found ${screenshots.length}`);
writeFileSync(join(out,'dossier.json'),buildDossier(out,{text_max_bytes:TEXT_MAX_BYTES,screenshots:SCREENSHOT_CAPS,dashboard:{max_files:400,max_bytes:4_194_304}}));
process.stdout.write(`token radar: ${snapshot.protocols.length} protocols; ${snapshot.watchlist.length} watchlist; ${board.length} ranked (${radar.early_size} early, ${radar.live_size} live)\n`);
