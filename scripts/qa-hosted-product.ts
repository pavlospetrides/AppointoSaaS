/** Sequential actual product QA using the existing canonical acceptance runners. */
import assert from 'node:assert/strict';
import {spawn,type ChildProcess} from 'node:child_process';
import {openSync,closeSync} from 'node:fs';
import {resolve} from 'node:path';
import {createServer} from 'node:net';
import {setTimeout as delay} from 'node:timers/promises';
import process from 'node:process';
import console from 'node:console';
import {developmentCredentials,validateDatabaseUrl} from './db-cloud.ts';
const e=developmentCredentials();assert.equal(e.SUPABASE_DEV_URL,'https://pdraombytacqqseueuvf.supabase.co');validateDatabaseUrl(e.SUPABASE_DEV_DATABASE_URL!,'pdraombytacqqseueuvf');
assert.ok(process.argv.length===2||process.argv.length===3&&process.argv[2]==='--business-operations');
const env:Record<string,string|undefined>={...process.env};
for(const name of Object.keys(env))if(/SECRET|SERVICE_ROLE|DATABASE_URL|ACCESS_TOKEN|DB_PASSWORD|OPENAI|RESEND|TOKEN|PASSWORD|PRIVATE_KEY/.test(name))delete env[name];
Object.assign(env,{CI:'1',NEXT_TELEMETRY_DISABLED:'1',EXPO_NO_TELEMETRY:'1',EXPO_NO_METRO_LAZY:'1',EXPO_NO_DOTENV:'1',NEXT_PUBLIC_SUPABASE_URL:e.SUPABASE_DEV_URL,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:e.SUPABASE_DEV_PUBLISHABLE_KEY,NEXT_PUBLIC_SITE_URL:'http://localhost:3000',EXPO_PUBLIC_SUPABASE_URL:e.SUPABASE_DEV_URL,EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:e.SUPABASE_DEV_PUBLISHABLE_KEY,EXPO_PUBLIC_SITE_URL:'http://localhost:3000',EXPO_PUBLIC_DATA_MODE:'live'});
const children:ChildProcess[]=[],fds:number[]=[];
async function available(port:number){await new Promise<void>((ok,reject)=>{const s=createServer();s.once('error',()=>reject(Error(`Port ${port} is already occupied; never reuse an unrelated server`)));s.listen(port,()=>s.close(()=>ok()));});}
function launch(bin:string,args:string[],cwd:string,label:string,server:boolean){const fd=openSync(`.tools/stage17-product-${label}.log`,'w');fds.push(fd);const child=spawn(process.execPath,[resolve(bin),...args],{cwd:resolve(cwd),env:server?env:{...process.env,PLAYWRIGHT_CHANNEL:process.env.PLAYWRIGHT_CHANNEL??'chrome'},windowsHide:true,stdio:['ignore',fd,fd]});children.push(child);return child;}
async function ready(url:string){for(let i=0;i<120;i++){try{if((await fetch(url,{signal:AbortSignal.timeout(3000)})).status<500)return;}catch{/* Bounded startup. */}await delay(1000);}throw Error('Owned frontend startup failed');}
try{
 await available(3000);await available(8081);
 // Reuse the production build made by the immediately preceding hosted admin run,
 // with the same pinned public endpoint. No dependency/build mutation here.
 launch('node_modules/next/dist/bin/next',['start','--port','3000'],'apps/web','next',true);
 launch('node_modules/expo/bin/cli',['start','--web','--port','8081','--clear'],'apps/mobile','expo',true);
 await ready('http://localhost:3000/login');await ready('http://localhost:8081/login');
 for(const [file,args] of [['auth-cloud',[]],['auth-web',[]],['auth-email',['--generated-links-approved']],['business-cloud',[]],['operations-cloud',[]]] as const){
  if(process.argv[2]==='--business-operations'&&file.startsWith('auth'))continue;
  const child=launch(`scripts/${file}.ts`,[...args],'.',file,false);
  const code=await new Promise<number|null>((ok,reject)=>{child.once('error',reject);child.once('exit',ok);});
  console.log(`${file}: exit ${code}; .tools/stage17-product-${file}.log`);assert.equal(code,0,`${file} must pass without weakening its existing assertions`);
 }
}finally{
 for(const child of children){if(child.pid&&child.exitCode===null){if(process.platform==='win32')await new Promise<void>(ok=>{const task=spawn('taskkill',['/pid',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});task.once('exit',()=>ok());});else child.kill('SIGTERM');}}
 for(const fd of fds)closeSync(fd);
}
