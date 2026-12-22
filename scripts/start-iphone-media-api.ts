/** Temporary acceptance harness: loopback Next + a media-only HTTPS tunnel. No deployment. */
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {createServer,request as forward} from 'node:http';
import {appendFileSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {developmentCredentials} from './db-cloud.ts';

const root=process.cwd(),credentials=developmentCredentials();
assert.equal(credentials.SUPABASE_DEV_URL,'https://pdraombytacqqseueuvf.supabase.co');
assert.ok(credentials.SUPABASE_DEV_SECRET_KEY&&credentials.SUPABASE_DEV_PUBLISHABLE_KEY);
const serverEnv={...process.env,NODE_ENV:'production',RANTELIO_IPHONE_API:'1',NEXT_PUBLIC_SUPABASE_URL:credentials.SUPABASE_DEV_URL,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:credentials.SUPABASE_DEV_PUBLISHABLE_KEY,SUPABASE_DEV_SECRET_KEY:credentials.SUPABASE_DEV_SECRET_KEY};
const build=spawnSync(process.execPath,[resolve(root,'node_modules/next/dist/bin/next'),'build'],{cwd:resolve(root,'apps/web'),windowsHide:true,stdio:'inherit',env:serverEnv});
assert.equal(build.status,0,'The isolated local API build must pass before exposing the tunnel.');
const statePath=resolve(root,'.tools/iphone-media-origin.json');
let origin='',closed=false;
const tunnel=spawn('ssh.exe',['-T','-o','StrictHostKeyChecking=accept-new','-o',`UserKnownHostsFile=${resolve(root,'.tools/localhost-run-known-hosts')}`,'-o','IdentityAgent=none','-o','IdentitiesOnly=yes','-o','PreferredAuthentications=none','-o','ServerAliveInterval=30','-o','ExitOnForwardFailure=yes','-R','80:127.0.0.1:3184','nokey@localhost.run','--','--output','json'],{windowsHide:true,stdio:['ignore','pipe','pipe']});
const next=spawn(process.execPath,[resolve(root,'node_modules/next/dist/bin/next'),'start','--hostname','127.0.0.1','--port','3183'],{cwd:resolve(root,'apps/web'),windowsHide:true,stdio:'ignore',env:serverEnv});
const server=createServer(async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Connection','close');
 const method=req.method??'',path=req.url??'';
 if(method==='GET'&&path==='/__acceptance'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({purpose:'iphone-media-acceptance',project:'pdraombytacqqseueuvf',mediaOnly:true}));return;}
 const read=method==='GET'&&/^\/api\/business-media\/[a-f0-9-]{36}$/.test(path);
 const write=['POST','DELETE'].includes(method)&&path==='/api/business-media'&&/^Bearer [A-Za-z0-9._-]{20,8192}$/.test(req.headers.authorization??'');
 if(!read&&!write){res.statusCode=404;res.end();return;}
 const chunks:Buffer[]=[];let size=0;
 try{
  for await(const chunk of req){size+=chunk.length;if(size>5*1024*1024+65536){res.statusCode=413;res.end();return;}chunks.push(chunk as Buffer);}
  const body=Buffer.concat(chunks);
  if(write){
   const scope=JSON.parse(readFileSync(resolve(root,'.tools/iphone-media-scope.json'),'utf8'));
   const form=method==='POST'?await new Response(new Uint8Array(body),{headers:{'Content-Type':req.headers['content-type']??''}}).formData():null;
   const input=form?{businessId:form.get('businessId'),expectedActorId:form.get('expectedActorId')}:JSON.parse(body.toString('utf8'));
   if(!/^iphone-media-[a-f0-9]{16}$/.test(scope.marker)||input.businessId!==scope.business||input.expectedActorId!==scope.actor){res.statusCode=403;res.end();return;}
  }
  const headers:Record<string,string>={};
  if(write)headers['Content-Length']=String(body.length);
  for(const name of ['authorization','content-type','origin']){const value=req.headers[name];if(typeof value==='string')headers[name]=value;}
  const upstream=forward({hostname:'127.0.0.1',port:3183,path,method,headers,timeout:45000},response=>{const forwarded={...response.headers};for(const name of ['connection','keep-alive','transfer-encoding'])delete forwarded[name];res.writeHead(response.statusCode??502,forwarded);response.pipe(res);response.on('error',()=>res.destroy());});
  upstream.on('timeout',()=>upstream.destroy());upstream.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end();});upstream.end(body);
 }catch{if(!res.headersSent)res.writeHead(400);res.end();}
});
server.requestTimeout=45000;server.headersTimeout=15000;
const stop=()=>{if(closed)return;closed=true;tunnel.kill();next.kill();server.close();writeFileSync(statePath,JSON.stringify({origin,pid:process.pid,stopped:true}));};
server.listen(3184,'127.0.0.1');server.on('error',()=>{stop();process.exitCode=1;});
let lines='';
const capture=(chunk:Buffer)=>{lines+=chunk.toString();for(;;){const end=lines.indexOf('\n');if(end<0)break;const line=lines.slice(0,end);lines=lines.slice(end+1);try{const event=JSON.parse(line),address=event.data?.address;if(event.type==='run.localhost.tunnel.registered'&&typeof address==='string'&&/^[a-z0-9-]+(?:\.app)?\.lhr\.life$/.test(address)){origin=`https://${address}`;writeFileSync(statePath,JSON.stringify({origin,pid:process.pid,nextPid:next.pid,tunnelPid:tunnel.pid,project:'pdraombytacqqseueuvf',mediaOnly:true}));process.stdout.write(`Temporary media API: ${origin}\n`);}}catch{/* Ignore the provider banner. */}}};
tunnel.stdout.on('data',capture);tunnel.stderr.on('data',chunk=>appendFileSync(resolve(root,'.tools/iphone-media-tunnel.log'),chunk));
for(const child of [next,tunnel]){child.on('error',()=>{stop();process.exitCode=1;});child.on('exit',()=>{stop();});}
process.on('SIGINT',stop);process.on('SIGTERM',stop);
