/** Development only: verified Next media API and supervised HTTPS media tunnel. */
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import type {ChildProcess} from 'node:child_process';
import {createServer,request as forward} from 'node:http';
import {createServer as tcpServer} from 'node:net';
import {appendFileSync,mkdirSync,renameSync,writeFileSync,existsSync,readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {developmentCredentials} from './db-cloud.ts';
import {probeMediaUpstream,probeMediaTransport,canRenewMediaTunnel} from './iphone-dev-support.ts';
import {mediaRequestHeaders} from '../apps/web/src/auth/origin-policy.ts';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');process.chdir(root);
mkdirSync(resolve(root,'.tools'),{recursive:true});
const credentials=developmentCredentials();
assert.equal(credentials.SUPABASE_DEV_URL,'https://pdraombytacqqseueuvf.supabase.co');
assert.ok(credentials.SUPABASE_DEV_SECRET_KEY&&credentials.SUPABASE_DEV_PUBLISHABLE_KEY);
const serverEnv={...process.env,NODE_ENV:'production',RANTELIO_IPHONE_API:'1',NEXT_PUBLIC_SUPABASE_URL:credentials.SUPABASE_DEV_URL,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:credentials.SUPABASE_DEV_PUBLISHABLE_KEY,SUPABASE_DEV_SECRET_KEY:credentials.SUPABASE_DEV_SECRET_KEY};
const statePath=resolve(root,'.tools/iphone-media-origin.json');
const provider=existsSync(resolve(root,'.tools/iphone-media-provider.json'))&&JSON.parse(readFileSync(resolve(root,'.tools/iphone-media-provider.json'),'utf8')).provider==='pinggy'?'pinggy':'cloudflared';
let origin='',closed=false,owned=false,ready=false,generation=0,bodyVerifiedOrigin='';
let next:ChildProcess|undefined,tunnel:ChildProcess|undefined,monitor:ReturnType<typeof setInterval>|undefined;
function log(component:string,event:string,extra:Record<string,unknown>={}){const line=JSON.stringify({time:new Date().toISOString(),component,event,...extra});appendFileSync(resolve(root,'.tools/iphone-media-runtime.log'),line+'\n');process.stdout.write(line+'\n');}
function state(){if(!owned)return;const temporary=statePath+`.${process.pid}.tmp`;writeFileSync(temporary,JSON.stringify({origin:ready?origin:'',candidateOrigin:origin,pid:process.pid,nextPid:next?.pid,tunnelPid:tunnel?.pid,provider,project:'pdraombytacqqseueuvf',mediaOnly:true,ready,stopped:closed,validUntil:ready?Date.now()+45000:0}));renameSync(temporary,statePath);}
function stop(failure=false){if(closed)return;closed=true;ready=false;state();if(monitor)clearInterval(monitor);next?.kill();tunnel?.kill();server.closeAllConnections();server.close();if(process.connected)process.disconnect();if(failure)process.exitCode=1;}
function fail(component:string,code:string){log(component,'failed',{code});stop(true);}
function watch(child:ChildProcess,component:string){child.once('error',(error:NodeJS.ErrnoException)=>fail(component,error.code??'SPAWN_FAILED'));child.once('exit',(code,signal)=>{const expected=closed||component==='tunnel'&&child!==tunnel;log(component,'exit',{code,signal,expected});if(!expected)fail(component,'UNEXPECTED_EXIT');});}
let lastProbeFailure='';
async function probe(url:string){try{const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(8000)});const body=await response.json();const healthy=response.status===200&&body.purpose==='iphone-media-acceptance'&&body.project==='pdraombytacqqseueuvf'&&body.upstreamReady===true;if(healthy)lastProbeFailure='';else if(lastProbeFailure!==String(response.status)){lastProbeFailure=String(response.status);log('tunnel','readiness_pending',{status:response.status,code:'HTTPS_NOT_READY'});}return healthy;}catch(error){const code=(error as {cause?:{code?:string}}).cause?.code==='ENOTFOUND'?'DNS_PENDING':'HTTPS_CONNECT_FAILED';if(lastProbeFailure!==code){lastProbeFailure=code;log('tunnel','readiness_pending',{code});}return false;}}
const server=createServer(async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Connection','close');
 const method=req.method??'',target=req.url??'',path=target.split('?')[0]??'';
 const incoming=req.headers['x-media-trace'],trace=typeof incoming==='string'&&/^[a-z0-9-]{8,64}$/.test(incoming)?incoming:undefined;
 if(trace){const started=Date.now(),headers=new Headers();for(const name of ['origin','host','x-forwarded-host','x-forwarded-proto','authorization','sec-fetch-site']){const value=req.headers[name];if(typeof value==='string')headers.set(name,value);}log('proxy','device_request',{trace,method,path:path==='/__acceptance'?'readiness':path==='/api/business-media'?'media':'other',multipart:req.headers['content-type']?.startsWith('multipart/form-data;')??false,request:mediaRequestHeaders(new Request('http://127.0.0.1:3184',{headers}))});res.on('finish',()=>log('proxy','device_response',{trace,status:res.statusCode,elapsedMs:Date.now()-started}));req.on('aborted',()=>log('proxy','device_aborted',{trace}));}
 if(method==='GET'&&path==='/__acceptance'){
  let upstreamReady=false;
  try{upstreamReady=await probeMediaUpstream();}catch{res.once('finish',()=>fail('next','UPSTREAM_READINESS_FORBIDDEN'));}
  res.statusCode=upstreamReady?200:503;res.setHeader('Content-Type','application/json');
  res.end(JSON.stringify({purpose:'iphone-media-acceptance',project:'pdraombytacqqseueuvf',mediaOnly:true,upstreamReady,authenticatedUploadVerified:false}));return;
 }
 const read=method==='GET'&&/^\/api\/business-media\/(?:[a-f0-9-]{36}|professional\/[a-f0-9-]{36}\/[a-f0-9-]{36})$/.test(path);
 const write=['POST','DELETE'].includes(method)&&path==='/api/business-media';
 const preflight=method==='OPTIONS'&&path==='/api/business-media';
 if(!read&&!write&&!preflight){res.statusCode=404;res.end();return;}
 const chunks:Buffer[]=[];let size=0;
 const lengthHeader=req.headers['content-length'],expectedBytes=typeof lengthHeader==='string'&&/^\d{1,9}$/.test(lengthHeader)?Number(lengthHeader):null;
 if(trace)log('proxy','device_body_start',{trace,expectedBytes,chunked:req.headers['transfer-encoding']==='chunked',httpVersion:req.httpVersion});
 const bodyDeadline=setTimeout(()=>{if(trace)log('proxy','device_body_timeout',{trace,bytes:size,expectedBytes});if(!res.headersSent){res.writeHead(408,{'Content-Type':'application/json','X-Media-Stage':'proxy_body'});res.once('finish',()=>req.destroy());res.end(JSON.stringify({error:'UPLOAD_BODY_TIMEOUT'}));}else req.destroy();},30000);
 try{
  let nextProgress=1;
  for await(const chunk of req){size+=chunk.length;if(trace&&size>=nextProgress){log('proxy','device_body_progress',{trace,bytes:size,expectedBytes});nextProgress=size+65536;}if(size>5*1024*1024+65536){res.statusCode=413;res.end();return;}chunks.push(chunk as Buffer);}
  const body=Buffer.concat(chunks);if(trace)log('proxy','device_body',{trace,bytes:body.length});
  // Transport only: the shared Next API authenticates and authorizes every request.
  const headers:Record<string,string>={};
  if(write)headers['Content-Length']=String(body.length);
  // Host/forwarded headers are deliberately not trusted or copied. Next sees loopback routing.
  for(const name of ['authorization','content-type','origin','x-media-trace','sec-fetch-site','access-control-request-method','access-control-request-headers']){const value=req.headers[name];if(typeof value==='string')headers[name]=value;}
  const upstream=forward({hostname:'127.0.0.1',port:3183,path:target,method,headers,timeout:45000},response=>{const forwarded={...response.headers};for(const name of ['connection','keep-alive','transfer-encoding'])delete forwarded[name];res.writeHead(response.statusCode??502,forwarded);response.pipe(res);response.on('error',()=>res.destroy());});
  upstream.on('timeout',()=>upstream.destroy());upstream.on('error',()=>{if(!res.headersSent){res.writeHead(502,{'Content-Type':'application/json','X-Media-Stage':'upstream'});res.end(JSON.stringify({error:'UPSTREAM_UNAVAILABLE'}));}else res.end();});upstream.end(body);
 }catch{if(trace)log('proxy','device_body_error',{trace,bytes:size,expectedBytes,complete:req.complete});if(!res.headersSent)res.writeHead(400);res.end();}finally{clearTimeout(bodyDeadline);}
});
server.requestTimeout=45000;server.headersTimeout=15000;
process.on('SIGINT',()=>stop());process.on('SIGTERM',()=>stop());
process.on('message',message=>{if(message==='stop')stop();});
try{
 // Bind before build or state writes: a duplicate cannot clobber the running owner's state.
 await new Promise<void>((ok,reject)=>{server.once('error',reject);server.listen(3184,'127.0.0.1',()=>{server.removeListener('error',reject);ok();});});
 await new Promise<void>((ok,reject)=>{const probe=tcpServer();probe.once('error',reject);probe.listen(3183,'127.0.0.1',()=>probe.close(()=>ok()));});
 owned=true;state();server.on('error',(error:NodeJS.ErrnoException)=>fail('proxy',error.code??'LISTEN_FAILED'));
 if(provider==='cloudflared'&&!existsSync(resolve(root,'.tools/cloudflared.exe')))throw Object.assign(Error(),{code:'CLOUDFLARED_MISSING'});
 if(provider==='pinggy'&&(!existsSync(resolve(root,'.tools/pinggy-known-hosts'))||!existsSync(resolve(root,'.tools/pinggy-dev-key'))))throw Object.assign(Error(),{code:'PINNED_TUNNEL_IDENTITY_MISSING'});
 log('build','starting');
 const build=spawnSync(process.execPath,[resolve(root,'node_modules/next/dist/bin/next'),'build'],{cwd:resolve(root,'apps/web'),windowsHide:true,stdio:'inherit',env:serverEnv});
 if(build.status!==0)throw Object.assign(Error(),{code:'BUILD_FAILED'});
 next=spawn(process.execPath,[resolve(root,'node_modules/next/dist/bin/next'),'start','--hostname','127.0.0.1','--port','3183'],{cwd:resolve(root,'apps/web'),windowsHide:true,stdio:['ignore','pipe','pipe'],env:serverEnv});watch(next,'next');state();
 let runtimeLines='';
 next.stdout?.on('data',(chunk:Buffer)=>{runtimeLines+=chunk.toString();for(;;){const end=runtimeLines.indexOf('\n');if(end<0)break;const line=runtimeLines.slice(0,end);runtimeLines=runtimeLines.slice(end+1);try{const event=JSON.parse(line);if(event.event==='media_upload'&&/^[a-z_]{1,32}$/.test(event.stage)&&Number.isInteger(event.status)&&/^[A-Z_]{1,32}$/.test(event.code)){
  const request:Record<string,string>={};for(const key of ['origin','host','forwardedHost','forwardedProto','fetchSite']){const value=event.request?.[key];if(typeof value==='string'&&value.length<=253&&/^[a-z0-9:/.[\]-]+$/i.test(value))request[key]=value;}
  if(['absent','bearer','invalid'].includes(event.request?.authorization))request.authorization=event.request.authorization;
  log('next','media_upload',{stage:event.stage,status:event.status,code:event.code,request,...(typeof event.originDecision==='string'&&/^[A-Z_]{1,40}$/.test(event.originDecision)?{originDecision:event.originDecision}:{}),...(typeof event.trace==='string'&&/^[a-z0-9-]{8,64}$/.test(event.trace)?{trace:event.trace}:{})});
 }}catch{/* No arbitrary request/framework data in diagnostics. */}}});
 next.stderr?.on('data',(chunk:Buffer)=>{log('next','stderr',{code:chunk.toString().includes('EADDRINUSE')?'EADDRINUSE':'RUNTIME_STDERR'});});
 const until=Date.now()+60000;while(!closed&&!await probe('http://127.0.0.1:3184/__acceptance')){if(Date.now()>until)throw Object.assign(Error(),{code:'NEXT_READINESS_TIMEOUT'});await new Promise(r=>setTimeout(r,500));}
 if(closed)throw Object.assign(Error(),{code:'NEXT_EXITED'});
 log('next','ready');
 let attempts=0,startupDeadline=0;let checking=false,everReady=false;
 function startTunnel(){
  attempts++;startupDeadline=Date.now()+120000;origin='';ready=false;generation++;lastProbeFailure='';
  const child=provider==='pinggy'?spawn('C:/Windows/System32/OpenSSH/ssh.exe',['-F','NUL','-T','-p','443','-o','IdentitiesOnly=yes','-o','IdentityAgent=none','-o',`IdentityFile=${resolve(root,'.tools/pinggy-dev-key')}`,'-o','BatchMode=yes','-o',`UserKnownHostsFile=${resolve(root,'.tools/pinggy-known-hosts')}`,'-o','StrictHostKeyChecking=yes','-o','ServerAliveInterval=20','-o','ExitOnForwardFailure=yes','-R','0:127.0.0.1:3184','free@free.pinggy.io'],{windowsHide:true,stdio:['ignore','pipe','pipe']}):spawn(resolve(root,'.tools/cloudflared.exe'),['tunnel','--url','http://127.0.0.1:3184','--no-autoupdate','--protocol','http2','--metrics','127.0.0.1:0'],{windowsHide:true,stdio:['ignore','pipe','pipe']});tunnel=child;watch(child,'tunnel');state();
  const lines={stdout:'',stderr:''};
  function capture(stream:'stdout'|'stderr',chunk:Buffer){if(tunnel!==child||closed)return;lines[stream]+=chunk.toString();for(;;){const end=lines[stream].indexOf('\n');if(end<0)break;const line=lines[stream].slice(0,end);lines[stream]=lines[stream].slice(end+1);const found=line.match(provider==='pinggy'?/https:\/\/[a-z0-9-]+\.run\.pinggy-free\.link\b/:/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/);if(found&&origin!==found[0]){origin=found[0];ready=false;generation++;state();log('tunnel','registered',{origin,attempts});}else if(/\bERR\b/.test(line))log('tunnel','stderr',{code:/timeout/i.test(line)?'CONNECT_TIMEOUT':'TUNNEL_RUNTIME'});}}
  child.stdout?.on('data',(chunk:Buffer)=>capture('stdout',chunk));child.stderr?.on('data',(chunk:Buffer)=>capture('stderr',chunk));
 }
 startTunnel();
 const check=async()=>{if(checking||closed)return;checking=true;const observed=generation,candidate=origin;try{const healthy=Boolean(candidate)&&await probe(candidate+'/__acceptance');if(closed||observed!==generation)return;if(healthy){if(bodyVerifiedOrigin!==candidate){const transfer=await probeMediaTransport(candidate);if(closed||observed!==generation)return;if(!transfer.ready){fail('tunnel','MEDIA_TUNNEL_THROUGHPUT_FAILED');return;}bodyVerifiedOrigin=candidate;log('tunnel','body_ready',{bytes:transfer.bytes,elapsedMs:transfer.elapsedMs});}const first=!ready;ready=true;everReady=true;state();if(first){log('media','ready',{origin});process.stdout.write(`Temporary media API: ${origin}\n`);}}else{if(ready)log('media','unreachable',{code:'HTTPS_READINESS_FAILED'});ready=false;state();if(['401','403'].includes(lastProbeFailure)){fail('tunnel','HTTPS_READINESS_FORBIDDEN');return;}if(!everReady&&Date.now()>startupDeadline){if(canRenewMediaTunnel(lastProbeFailure,attempts)){const previous=tunnel;startTunnel();previous?.kill();log('tunnel','renewed',{code:'DNS_PENDING',attempts});}else fail('tunnel','HTTPS_READINESS_TIMEOUT');}}}finally{checking=false;}};
 monitor=setInterval(()=>void check(),10000);void check();
}catch(error){const code=(error as NodeJS.ErrnoException).code??'STARTUP_FAILED';log('startup','failed',{code,hint:code==='EADDRINUSE'?'Ports 3183/3184 are occupied. Existing state was preserved; stop the owning launcher before restarting.':'See .tools/iphone-media-runtime.log'});stop(true);}
