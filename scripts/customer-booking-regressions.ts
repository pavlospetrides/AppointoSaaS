/** Sequential hosted regressions with only local frontend servers. Build first. */
import {openSync,closeSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {developmentCredentials} from './db-cloud.ts';
const config=developmentCredentials();
if(config.SUPABASE_DEV_URL!=='https://pdraombytacqqseueuvf.supabase.co')throw Error('Pinned development credentials required');
const env={...process.env,CI:'1',NEXT_PUBLIC_SITE_URL:'http://localhost:3000',NEXT_PUBLIC_SUPABASE_URL:config.SUPABASE_DEV_URL,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:config.SUPABASE_DEV_PUBLISHABLE_KEY,EXPO_NO_TELEMETRY:'1',EXPO_NO_METRO_LAZY:'1',EXPO_PUBLIC_DATA_MODE:'live',EXPO_PUBLIC_SUPABASE_URL:config.SUPABASE_DEV_URL,EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:config.SUPABASE_DEV_PUBLISHABLE_KEY,EXPO_PUBLIC_SITE_URL:'http://localhost:3000'};
const children:ReturnType<typeof spawn>[]=[];const logs:number[]=[];
function launch(file:string,args:string[],cwd:string,label:string){const fd=openSync(`.tools/stage-0.8-${label}.log`,'w');logs.push(fd);const child=spawn(process.execPath,[resolve(file),...args],{cwd:resolve(cwd),env,windowsHide:true,stdio:['ignore',fd,fd]});children.push(child);return child;}
async function ready(url:string){for(let n=0;n<150;n++){try{if((await fetch(url,{signal:AbortSignal.timeout(5000)})).status<500)return;}catch{/* startup */}await delay(1000);}throw Error('Frontend startup failed');}
try{
 launch('node_modules/next/dist/bin/next',['start','--port','3000'],'apps/web','regression-next');launch('node_modules/expo/bin/cli',['start','--web','--port','8081','--clear'],'apps/mobile','regression-expo');await ready('http://localhost:3000/login');await ready('http://localhost:8081/login');
 for(const suite of ['operations-cloud','business-cloud','auth-cloud','auth-web']){
  const child=launch(`scripts/${suite}.ts`,[],'.',suite);
  await new Promise<void>((ok,reject)=>{child.once('error',()=>reject(Error(`${suite} could not start`)));child.once('exit',code=>code===0?ok():reject(Error(`${suite} failed; inspect its redacted evidence log`)));});
  console.log(`Hosted ${suite} passed.`);
 }
}catch(error){console.error(error instanceof Error?error.message:'Hosted regression failed');process.exitCode=1;}
finally{for(const child of children)if(child.exitCode===null)child.kill();for(const fd of logs)closeSync(fd);}
