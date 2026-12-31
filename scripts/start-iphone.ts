/** Single-command development supervisor. No deployment or production dependency. */
import {spawn} from 'node:child_process';
import type {ChildProcess} from 'node:child_process';
import {readFileSync,writeFileSync,renameSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {networkInterfaces} from 'node:os';
import {createServer} from 'node:net';
import assert from 'node:assert/strict';
import {usableMediaState} from './iphone-dev-support.ts';
import {developmentCredentials} from './db-cloud.ts';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');process.chdir(root);
assert.equal(process.versions.node,JSON.parse(readFileSync('package.json','utf8')).engines.node,'Use scripts/start-iphone.ps1 for the pinned Node runtime.');
const credentials=developmentCredentials();
assert.equal(credentials.SUPABASE_DEV_URL,'https://pdraombytacqqseueuvf.supabase.co');
try{await new Promise<void>((ok,reject)=>{const probe=createServer();probe.once('error',reject);probe.listen(8183,()=>probe.close(()=>ok()));});}catch{process.stderr.write('EXPO_PORT_IN_USE: port 8183 is occupied; stop the existing Expo launcher. No media state changed.\n');process.exit(1);}
let closed=false,expo:ChildProcess|undefined,current='',checking=false,bundleReady=false,expoUrl='';
function saveState(body:Record<string,unknown>){const path='.tools/iphone-dev-state.json',temporary=path+`.${process.pid}.tmp`;writeFileSync(temporary,JSON.stringify({pid:process.pid,...body}));renameSync(temporary,path);}
const media=spawn(process.execPath,[resolve(root,'scripts/start-iphone-media-api.ts')],{cwd:root,windowsHide:true,stdio:['inherit','inherit','inherit','ipc']});
function stopExpo(){const child=expo;expo=undefined;current='';bundleReady=false;child?.kill();}
function stop(failed=false){if(closed)return;let ownsState=false;try{ownsState=JSON.parse(readFileSync('.tools/iphone-dev-state.json','utf8')).pid===process.pid;}catch{/* No published state. */}closed=true;clearInterval(timer);stopExpo();if(media.connected)media.send('stop');else media.kill();if(ownsState)saveState({ready:false,stopped:true,validUntil:0});if(failed)process.exitCode=1;}
media.on('error',()=>{process.stderr.write('Media launcher could not start.\n');stop(true);});
media.on('exit',(code,signal)=>{if(!closed){process.stderr.write(`Media launcher exited: code=${code} signal=${signal}. See .tools/iphone-media-runtime.log\n`);stop(true);}});
async function tick(){if(checking||closed)return;checking=true;try{
 let state;try{state=usableMediaState(JSON.parse(readFileSync('.tools/iphone-media-origin.json','utf8')),media.pid);}catch{return;}
 if(!state){saveState({ready:false,validUntil:0});return;}
 if(!expo){current=state.origin;process.stdout.write(`Starting Expo with verified API ${current}; clearing Metro cache.\n`);
  expo=spawn(process.execPath,[resolve(root,'node_modules/expo/bin/cli'),'start','--lan','--port','8183','--clear','--go'],{cwd:resolve(root,'apps/mobile'),windowsHide:true,stdio:'inherit',env:{...process.env,EXPO_PUBLIC_SITE_URL:current,EXPO_PUBLIC_MEDIA_DISCOVERY:'1',EXPO_PUBLIC_SUPABASE_URL:credentials.SUPABASE_DEV_URL!,EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:credentials.SUPABASE_DEV_PUBLISHABLE_KEY!}});
  const child=expo;child.on('error',()=>stop(true));child.on('exit',(code)=>{if(expo===child&&!closed){process.stderr.write(`Expo exited: code=${code}\n`);stop(true);}});
 }else if(current!==state.origin){current=state.origin;bundleReady=false;process.stdout.write(`Updated live media origin: ${current}; Metro remains running.\n`);}
 if(!bundleReady){const observed=current;try{
  const response=await fetch('http://127.0.0.1:8183/node_modules/expo-router/entry.bundle?platform=ios&dev=true&minify=false',{signal:AbortSignal.timeout(60000)});
  const bundle=await response.text();if(!response.ok||current!==observed||!bundle.includes('/__media-origin'))return;
  const discovery=await fetch('http://127.0.0.1:8183/__media-origin');if(!discovery.ok||(await discovery.json()).origin!==observed)return;
  const readyResponse=await fetch(observed+'/__acceptance',{signal:AbortSignal.timeout(10000),redirect:'error'});if(!readyResponse.ok||(await readyResponse.json()).upstreamReady!==true)return;
  const ips=Object.values(networkInterfaces()).flat().filter(address=>address?.family==='IPv4'&&!address.internal).map(address=>address!.address);
  const ip=ips.find(ip=>ip.startsWith('192.168.'))??ips[0];if(!ip)throw Error('LAN_ADDRESS_MISSING');expoUrl=`exp://${ip}:8183`;
  bundleReady=true;saveState({ready:true,origin:observed,expoUrl,validUntil:state.validUntil,mediaPid:media.pid,expoPid:expo?.pid});
  process.stdout.write(`iPhone ready: ${expoUrl}\niOS bundle HTTP200 uses verified live HTTPS origin discovery. Keep this terminal running.\n`);
 }catch(error){if(error instanceof Error&&['STALE_BUNDLE','LAN_ADDRESS_MISSING'].includes(error.message)){process.stderr.write(error.message+'\n');stop(true);}}
 }
 if(bundleReady)saveState({ready:true,origin:current,expoUrl,validUntil:state.validUntil,mediaPid:media.pid,expoPid:expo?.pid});
 }finally{checking=false;}}
const timer=setInterval(()=>void tick(),2000);
process.on('SIGINT',()=>stop());process.on('SIGTERM',()=>stop());
