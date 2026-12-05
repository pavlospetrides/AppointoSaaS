import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {closeSync,mkdirSync,openSync} from 'node:fs';
import {createServer} from 'node:net';
import {resolve} from 'node:path';
import process from 'node:process';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium,expect} from '@playwright/test';
import type {Locator,Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import sharp from 'sharp';
import {privacyCategories} from '../packages/contracts/src/privacy.ts';

type User={id:string;email:string;password:string};
type Input={users:User[];businessId:string;otherBusinessId:string;otherDeletion:string;url:string;key:string;secret:string;code:()=>string;requests:(index:number)=>Promise<{id:string;kind:string}[]>;approve:(requestId:string)=>Promise<unknown>;publication:(published:boolean)=>Promise<void>;check:(condition:unknown,label:string)=>void};
const webBase='http://localhost:3000',nativeBase='http://localhost:8081';

/** Invoked only by the invocation-owned hosted fixture; never creates or cleans identities. */
export async function privacyBrowserAcceptance(input:Input){
 assert.equal(input.url,'https://pdraombytacqqseueuvf.supabase.co');
 assert.ok(input.users.length>=6&&input.users.every(u=>/^stage08-security-[a-f0-9]+-\d+@rantelio\.invalid$/.test(u.email)),'Invocation-owned synthetic identities required');
 mkdirSync('.tools',{recursive:true});
 const children:ReturnType<typeof spawn>[]=[],logs:number[]=[];
 const env:Record<string,string|undefined>={...process.env};
 for(const name of Object.keys(env))if(/SECRET|SERVICE_ROLE|DATABASE_URL|ACCESS_TOKEN|DB_PASSWORD|OPENAI|RESEND|TOKEN|PASSWORD|PRIVATE_KEY/.test(name))delete env[name];
 Object.assign(env,{CI:'1',NODE_OPTIONS:'--max-old-space-size=8192',NEXT_TELEMETRY_DISABLED:'1',EXPO_NO_TELEMETRY:'1',EXPO_NO_METRO_LAZY:'1',EXPO_NO_DOTENV:'1',NEXT_PUBLIC_SUPABASE_URL:input.url,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:input.key,NEXT_PUBLIC_SITE_URL:webBase,EXPO_PUBLIC_SUPABASE_URL:input.url,EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:input.key,EXPO_PUBLIC_SITE_URL:webBase,EXPO_PUBLIC_DATA_MODE:'live'});
 function launch(bin:string,args:string[],cwd:string,label:string,server=false){
  const fd=openSync(`.tools/stage16-privacy-browser-${label}.log`,'w');logs.push(fd);
  const child=spawn(process.execPath,[resolve(bin),...args],{cwd:resolve(cwd),env:server?{...env,SUPABASE_DEV_SECRET_KEY:input.secret}:env,windowsHide:true,stdio:['ignore',fd,fd]});children.push(child);return child;
 }
 async function available(port:number){await new Promise<void>((ok,reject)=>{const probe=createServer();probe.once('error',()=>reject(Error(`Browser acceptance port ${port} is already occupied`)));probe.listen(port,'127.0.0.1',()=>probe.close(error=>error?reject(error):ok()));});}
 async function startup(url:string){for(let i=0;i<180;i++){assert.ok(!children.some(c=>c.exitCode!==null&&c.exitCode!==0),'Owned frontend process exited unsuccessfully');try{if((await fetch(url,{signal:AbortSignal.timeout(3000)})).status<500)return;}catch{/* Bounded startup polling. */}await delay(1000);}throw Error('Hosted privacy frontend startup timed out');}
 const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL as 'chrome'|undefined,headless:true});
 const adminContext=await browser.newContext({viewport:{width:1440,height:1000}}),ownerContext=await browser.newContext({viewport:{width:1440,height:1000}}),foreignContext=await browser.newContext(),anonymous=await browser.newContext(),nativeContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const admin=await adminContext.newPage(),owner=await ownerContext.newPage(),foreign=await foreignContext.newPage(),native=await nativeContext.newPage();
 for(const page of [admin,owner,foreign,native])page.setDefaultTimeout(25000);
 const check=input.check;
 async function login(page:Page,base:string,index:number,next:string){await page.goto(`${base}/login?next=${encodeURIComponent(next)}`);await page.getByLabel('Email address',{exact:true}).fill(input.users[index]!.email);await page.getByLabel('Password',{exact:true}).fill(input.users[index]!.password);await page.getByRole('button',{name:'Log in',exact:true}).click();await page.waitForURL(u=>u.pathname===next);}
 const panel=()=>admin.locator('section.workspace-panel').filter({has:admin.getByRole('heading',{name:/^Privacy requests/})});
 async function queueClick(button:Locator){
  const response=admin.waitForResponse(r=>r.url()===`${webBase}/api/privacy-admin`&&r.request().method()==='POST'&&r.request().postDataJSON().operation==='queue');await button.click();const result=await response;assert.equal(result.status(),200,'Reviewed queue refresh accepted');
  const value=await result.json() as {data:{requests:{id:string}[]}};
  // HTTP completion precedes React's committed page. Wait for its actual identity.
  await expect(panel().locator('article')).toHaveCount(value.data.requests.length);
  if(value.data.requests.length)await expect(panel().locator('article').first()).toContainText(value.data.requests[0]!.id);
 }
 async function cardFor(id:string){
  const section=panel();await expect(section).toBeVisible();
  for(let i=0;i<20&&await section.getByRole('button',{name:'Previous',exact:true}).count();i++)await queueClick(section.getByRole('button',{name:'Previous',exact:true}));
  await queueClick(section.getByRole('button',{name:/^Refresh \//}));
  for(let i=0;i<20;i++){const card=section.locator('article').filter({hasText:id});if(await card.count())return card;const next=section.getByRole('button',{name:'Next',exact:true});if(!await next.count())break;await queueClick(next);}
  throw Error('Invocation-owned request missing from bounded admin queue');
 }
 async function decision(id:string,action:'Review'|'Approve'|'Execute / Retry deletion',state:string){
  const card=await cardFor(id),section=panel(),button=card.getByRole('button',{name:action==='Execute / Retry deletion'?action:new RegExp(`^${action} /`),exact:action==='Execute / Retry deletion'});
  await expect(button).toBeDisabled();await section.getByLabel(/^Reason \//).fill('Synthetic hosted browser: ownership, intent and responsibilities reviewed');await section.getByRole('checkbox',{name:/^Confirm selected action/}).check();
  const response=admin.waitForResponse(r=>r.url()===`${webBase}/api/privacy-admin`&&r.request().method()==='POST'&&r.request().postDataJSON().operation!=='queue');await button.click();const result=await response;assert.equal(result.status(),200,'Reviewed privacy UI action accepted');const body=await result.json();assert.equal(body.data?.state,state,'Privacy mutation reports its actual state');await expect(card).toContainText(state==='reviewing'?'Under review':state==='approved'?'Approved':'Completed');
  await expect(section.getByRole('checkbox',{name:/^Confirm selected action/})).not.toBeChecked();
 }
 async function newRequest(page:Page,index:number,mobile:boolean){
  const before=new Set((await input.requests(index)).map(r=>r.id));const submit=page.getByRole('button',{name:/^Submit \//});await expect(submit).toBeDisabled();
  if(mobile)await page.getByRole('button',{name:/^JSON export \//}).click();else await page.getByRole('combobox',{name:/^Request \//}).selectOption('export');
  const confirmation=page.getByRole(mobile?'switch':'checkbox',{name:mobile?/^Confirm privacy request/:/^I confirm this request/});await expect(confirmation).not.toBeChecked();await confirmation.check();await submit.click();await expect(confirmation).not.toBeChecked();
  const created=(await input.requests(index)).filter(r=>!before.has(r.id)&&r.kind==='export');assert.equal(created.length,1,'One persisted actor-owned browser export request');return created[0]!.id;
 }
 let publicationChanged=false;
 try{
  await available(3000);await available(8081);
  const build=launch('node_modules/next/dist/bin/next',['build'],'apps/web','build');
  await new Promise<void>((ok,reject)=>{const timer=setTimeout(()=>reject(Error('Hosted Next build timeout')),180000);build.once('error',()=>{clearTimeout(timer);reject(Error('Hosted Next build failed to start'));});build.once('exit',code=>{clearTimeout(timer);if(code===0)ok();else reject(Error('Hosted Next build failed'));});});
  launch('node_modules/next/dist/bin/next',['start','--port','3000'],'apps/web','next',true);launch('node_modules/expo/bin/cli',['start','--web','--port','8081','--clear'],'apps/mobile','expo');await startup(`${webBase}/login`);await startup(`${nativeBase}/login`);

  await login(owner,webBase,1,'/privacy');const exportId=await newRequest(owner,1,false);check(true,'Actual production web submits exactly one confirmed owner export request');
  await login(admin,webBase,0,'/admin');await expect(admin.getByRole('heading',{name:'Verify your authenticator',exact:true})).toBeVisible();check(true,'Actual admin browser AAL1 is restricted to the verified TOTP challenge');
  let assured=false;
  for(let attempt=0;attempt<2;attempt++){
   if(attempt)await delay(30000-Date.now()%30000+1000);
   await admin.getByLabel('Six-digit code',{exact:true}).fill(input.code());const response=admin.waitForResponse(r=>r.url()===`${webBase}/api/admin`&&r.request().postDataJSON().operation==='mfaVerify');await admin.getByRole('button',{name:'Verify code',exact:true}).click();if((await response).ok()){assured=true;break;}
  }
  assert.ok(assured,'Actual TOTP verification accepted within two distinct windows');await expect(panel()).toBeVisible();check(true,'Actual browser password plus TOTP grants the existing AAL2 privacy console');
  await decision(exportId,'Review','reviewing');await decision(exportId,'Approve','approved');check(true,'Actual administration UI records separate confirmed review and approval with required reasons');
  await owner.getByRole('button',{name:/^Refresh \//}).click();const exportCard=owner.locator('article').filter({has:owner.getByRole('button',{name:/^Download JSON/})});await expect(exportCard).toContainText('Approved');
  const download=owner.waitForEvent('download');await exportCard.getByRole('button',{name:/^Download JSON/}).click();const stream=await (await download).createReadStream();assert.ok(stream,'Actual export download stream available');const chunks:Buffer[]=[];let bytes=0;for await(const chunk of stream){const buffer=Buffer.from(chunk);bytes+=buffer.length;assert.ok(bytes<=4*1048576,'Downloaded export within 4 MiB');chunks.push(buffer);}
  const raw=Buffer.concat(chunks).toString('utf8'),json=JSON.parse(raw) as {categories:{category:string;pages:{rows:Record<string,unknown>[];category:string}[]}[]};assert.deepEqual(json.categories.map(c=>c.category),[...privacyCategories]);assert.ok(raw.includes(input.users[1]!.email),'Owner email present');for(const u of input.users.filter((_,i)=>i!==1))assert.ok(!raw.includes(u.email),'Unrelated account email excluded');assert.ok(!/access_token|refresh_token|encrypted_password|contact_email|executor_session|execution_id/.test(raw),'Internal credentials and workflow execution evidence excluded');check(true,'Actual production download retrieves all ten bounded categories with only the owner email and no credentials');
  const completion=owner.waitForResponse(r=>r.url()===`${webBase}/api/privacy`&&r.request().postDataJSON().operation==='completeExport');await exportCard.getByRole('button',{name:/^Confirm file saved/}).click();assert.equal((await completion).status(),200);await expect(owner.locator('article').filter({hasText:'Completed'})).toBeVisible();check(true,'Actual web explicit saved-file confirmation completes the reviewed export');

  await login(native,nativeBase,5,'/privacy');const nativeRequest=await newRequest(native,5,true);await input.approve(nativeRequest);await native.getByRole('button',{name:/^Refresh \//}).click();await expect(native.getByRole('button',{name:/^Share JSON/})).toBeVisible();check(true,'Actual Expo session submits confirmed export and displays persisted approval without invoking unsupported browser Share');

  const privateResponse=await owner.request.post(`${webBase}/api/privacy`,{headers:{Origin:webBase},data:{operation:'requests',expectedActorId:input.users[1]!.id,offset:0}});assert.equal(privateResponse.status(),200);assert.ok(privateResponse.headers()['cache-control']?.includes('no-store'));assert.ok(privateResponse.headers().vary?.includes('Cookie'));const csrf=await owner.request.post(`${webBase}/api/privacy`,{headers:{Origin:'https://unrelated.invalid'},data:{operation:'requests',expectedActorId:input.users[1]!.id,offset:0}});assert.equal(csrf.status(),403);check(true,'Actual authenticated Next privacy API enforces same-origin CSRF and private no-store responses');
  let insertedUntrustedMarkup=false;
  await owner.route('**/privacy',async route=>{
   if(route.request().resourceType()!=='document')return route.continue();
   const response=await route.fetch(),html=await response.text();assert.ok(html.includes('</body>'),'Actual HTML parser boundary available');
   insertedUntrustedMarkup=true;await route.fulfill({response,body:html.replace('</body>','<script>globalThis.__privacyInjected = true</script></body>')});
  });
  const documentResponse=await owner.goto(`${webBase}/privacy`);await owner.unroute('**/privacy');assert.ok(documentResponse);const csp=documentResponse.headers()['content-security-policy']??'';assert.match(csp,/script-src[^;]*'nonce-[A-Za-z0-9+/=]+'/);assert.match(csp,/'strict-dynamic'/);assert.ok(!/script-src[^;]*'unsafe-(?:inline|eval)'/.test(csp));assert.equal(documentResponse.headers()['x-content-type-options'],'nosniff');assert.equal(documentResponse.headers()['referrer-policy'],'strict-origin-when-cross-origin');
  // DevTools evaluate can create trusted scripts; inject untrusted markup at the
  // HTML parser instead, preserving the actual server policy and trusted scripts.
  assert.ok(insertedUntrustedMarkup);assert.equal(await owner.evaluate(()=>Reflect.get(globalThis,'__privacyInjected')),undefined);await expect(owner.getByRole('button',{name:/^Submit \//})).toBeVisible();check(true,'Actual production nonce CSP blocks untrusted parser-inserted script while the application renders');

  await input.publication(false);publicationChanged=true;
  const upload=(buffer:Buffer,mimeType:string,name:string)=>owner.request.post(`${webBase}/api/business-media`,{headers:{Origin:webBase},multipart:{businessId:input.businessId,kind:'gallery',file:{name,mimeType,buffer}}});
  for(const image of [{buffer:Buffer.from('<html><script>void 0</script></html>'),mimeType:'image/png',name:'fake.png'},{buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>void 0</script></svg>'),mimeType:'image/png',name:'spoof.png'}])assert.equal((await upload(image.buffer,image.mimeType,image.name)).status(),400,'MIME-spoofed active content rejected');
  const image=await sharp({create:{width:16,height:16,channels:3,background:'#426f61'}}).png().toBuffer(),uploaded=await upload(image,'image/png','synthetic.png');assert.equal(uploaded.status(),201,'Supported actual server-only upload accepted');const {id:mediaId}=await uploaded.json() as {id:string};assert.match(mediaId,/^[a-f0-9-]{36}$/);assert.equal((await anonymous.request.get(`${webBase}/api/business-media/${mediaId}`)).status(),404,'Unreviewed media stays private');await input.publication(true);const publicMedia=await anonymous.request.get(`${webBase}/api/business-media/${mediaId}`);assert.equal(publicMedia.status(),200);assert.equal(publicMedia.headers()['content-type'],'image/png');assert.ok(publicMedia.headers()['cache-control']?.includes('no-store'));check(true,'Actual owner media boundary rejects HTML/SVG MIME spoofs and serves reviewed re-encoded PNG through a no-store public proxy');
  await input.publication(false);assert.equal((await anonymous.request.get(`${webBase}/api/business-media/${mediaId}`)).status(),404);await input.publication(true);publicationChanged=false;check(true,'Actual anonymous media proxy denies access immediately after unpublication');
  await login(foreign,webBase,2,'/privacy');const denied=await foreign.request.delete(`${webBase}/api/business-media`,{headers:{Origin:webBase},data:{businessId:input.otherBusinessId,mediaId}});assert.equal(denied.status(),403);check(true,'Actual second tenant cookie cannot delete another tenant media attachment');

  await owner.goto(`${webBase}/account`);await expect(owner.getByLabel('Display name',{exact:true})).toBeVisible();await native.goto(`${nativeBase}/account`);await expect(native.getByLabel('Display name',{exact:true})).toBeVisible();
  for(const [page,name] of [[owner,'web'],[native,'native']] as const){const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();assert.deepEqual(audit.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})),[],'Actual account accessibility audit');await page.screenshot({path:`.tools/stage16-privacy-${name}-account.png`,fullPage:true});}
  check(true,'Actual web and Expo account settings pass WCAG browser audits');
  await owner.setViewportSize({width:390,height:844});await owner.getByRole('button',{name:'Language',exact:true}).click();await expect(owner.locator('html')).toHaveAttribute('lang','el');await owner.getByRole('button',{name:'Σκοτεινή',exact:true}).click();await owner.screenshot({path:'.tools/stage16-privacy-web-greek-dark.png',fullPage:true});
  await native.setViewportSize({width:320,height:900});for(const page of [owner,native])assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Actual account fits narrow viewport');check(true,'Actual Greek/dark web and narrow Expo account settings remain usable');

  // Only this pre-approved invocation-owned deletion request is executed in the browser.
  await decision(input.otherDeletion,'Execute / Retry deletion','completed');check(true,'Actual AAL2 admin UI soft deletes only the designated reviewed synthetic account and finalizes SQL completion');
 }finally{
  if(publicationChanged)await input.publication(true);
  await browser.close();
  for(const child of children){if(child.pid&&child.exitCode===null){if(process.platform==='win32')await new Promise<void>(ok=>{const task=spawn('taskkill',['/pid',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});task.once('error',()=>ok());task.once('exit',()=>ok());});else child.kill('SIGTERM');}}
  for(const fd of logs)closeSync(fd);
 }
}
