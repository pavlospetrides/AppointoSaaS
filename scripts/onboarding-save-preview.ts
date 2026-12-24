/** Local test-only static Expo host. No application backend or deployment. */
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import process from 'node:process';
import {developmentCredentials} from './db-cloud.ts';

const args=process.argv.slice(2);
assert.ok(args.length===0||args.length===1&&args[0]==='--export','Use no arguments or --export.');
if(args[0]==='--export'){
 const env=developmentCredentials();assert.equal(env.SUPABASE_DEV_URL,'https://pdraombytacqqseueuvf.supabase.co');
 const code=await new Promise<number|null>((done,reject)=>{
  const child=spawn(process.execPath,['../../node_modules/expo/bin/cli','export','--platform','all'],{cwd:'apps/mobile',stdio:'inherit',env:{...process.env,CI:'1',EXPO_PUBLIC_SUPABASE_URL:env.SUPABASE_DEV_URL,EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:env.SUPABASE_DEV_PUBLISHABLE_KEY,EXPO_PUBLIC_SITE_URL:'http://localhost:3000'}});
  child.once('error',reject);child.once('exit',done);
 });
 assert.equal(code,0,'Configured export must pass before serving it.');
}
const root=resolve('apps/mobile/dist'),mime:Record<string,string>={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
await stat(resolve(root,'onboarding.html'));
createServer(async(req,res)=>{
 try{
  const pathname=decodeURIComponent(new URL(req.url??'/','http://localhost').pathname),base=resolve(root,'.'+pathname);
  if(base!==root&&!base.startsWith(root+sep)){res.writeHead(403);res.end();return;}
  for(const file of [base,base+'.html',resolve(base,'index.html')]){
   try{if(!(await stat(file)).isFile())continue;res.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Cache-Control':'no-store'});res.end(await readFile(file));return;}catch{/* Try the next static route representation. */}
  }
  res.writeHead(404);res.end('Not found');
 }catch{res.writeHead(400);res.end();}
}).listen(8083,'127.0.0.1',()=>process.stdout.write('Configured Expo export served on localhost:8083\n'));
