// Token Radar v1 build entry. Node 22 standard library only; deterministic snapshot -> artifacts.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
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
const {board,radar}=buildRadar(snapshot);
const issue=boardIssue(board,snapshot);
if(issue){process.stderr.write(`token radar: ${issue}\n`);process.exit(1);}
mkdirSync(out,{recursive:true});
writeFileSync(join(out,'board.json'),`${JSON.stringify({rows:board})}\n`);
writeFileSync(join(out,'data.js'),dataScript(radar));
function copyDir(from:string,to:string):string[]{mkdirSync(to,{recursive:true});const copied:string[]=[];for(const name of readdirSync(from).sort()){if(name.startsWith('.'))continue;const src=join(from,name);if(statSync(src).isFile()){if(!NAME.test(name))throw new Error(`invalid artifact name ${name}`);copyFileSync(src,join(to,name));copied.push(name);}}return copied;}
copyDir(join(here,'dashboard'),join(out,'dashboard'));
const screenshots=copyDir(join(here,'screenshots'),join(out,'screenshots'));
if(screenshots.length<3)throw new Error(`screenshots/ needs 3 images; found ${screenshots.length}`);
writeFileSync(join(out,'dossier.json'),buildDossier(out,{text_max_bytes:TEXT_MAX_BYTES,screenshots:SCREENSHOT_CAPS,dashboard:{max_files:400,max_bytes:4_194_304}}));
process.stdout.write(`token radar: ${snapshot.protocols.length} protocols; ${snapshot.watchlist.length} watchlist; ${board.length} ranked (${radar.early_size} early, ${radar.live_size} live)\n`);
