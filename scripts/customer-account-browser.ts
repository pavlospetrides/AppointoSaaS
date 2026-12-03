import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import type {ChildProcess} from 'node:child_process';
import {openSync,closeSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium,expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
type User={email:string;password:string;id:string};
/** These frontends receive only the public key. Privileged fixture credentials stay in the caller. */
export async function accountBrowserAcceptance(input:{users:User[];businessId:string;slug:string;appointmentId:string;url:string;key:string;check:(condition:unknown,label:string)=>void}){
 const children:ChildProcess[]=[];const logs:number[]=[];mkdirSync('.tools',{recursive:true});
 const env={...process.env,CI:'1',NODE_OPTIONS:'--max-old-space-size=8192',NEXT_TELEMETRY_DISABLED:'1',EXPO_NO_TELEMETRY:'1',EXPO_NO_METRO_LAZY:'1',EXPO_NO_DOTENV:'1',NEXT_PUBLIC_SUPABASE_URL:input.url,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:input.key,NEXT_PUBLIC_SITE_URL:'http://localhost:3000',EXPO_PUBLIC_SUPABASE_URL:input.url,EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:input.key,EXPO_PUBLIC_SITE_URL:'http://localhost:3000',EXPO_PUBLIC_DATA_MODE:'live'};
 // Never inherit a server secret into frontend child processes.
 for(const name of Object.keys(env))if(/SECRET|SERVICE_ROLE|DATABASE_URL|ACCESS_TOKEN|DB_PASSWORD/.test(name))delete (env as Record<string,unknown>)[name];
 function launch(bin:string,args:string[],cwd:string,label:string){const fd=openSync(`.tools/stage11-browser-${label}.log`,'w');logs.push(fd);const child=spawn(process.execPath,[resolve(bin),...args],{cwd:resolve(cwd),env,windowsHide:true,stdio:['ignore',fd,fd]});children.push(child);return child;}
 async function wait(url:string){for(let i=0;i<180;i++){try{if((await fetch(url)).status<500)return;}catch{/* Startup */}await delay(1000);}throw Error('Frontend startup timeout');}
 const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL as 'chrome'|undefined,headless:true});
 const webContext=await browser.newContext({viewport:{width:1440,height:1000}}),nativeContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const web=await webContext.newPage(),native=await nativeContext.newPage();web.setDefaultTimeout(25000);native.setDefaultTimeout(25000);
 const check=input.check;
 async function login(page:Page,base:string,index:number,next:string){await page.goto(`${base}/login?next=${encodeURIComponent(next)}`);await page.getByLabel('Email address',{exact:true}).fill(input.users[index]!.email);await page.getByLabel('Password',{exact:true}).fill(input.users[index]!.password);await page.getByRole('button',{name:'Log in',exact:true}).click();await page.waitForURL(u=>u.pathname===next.split('?')[0]);}
 async function logout(page:Page,base:string){await page.goto(`${base}/account`);await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.waitForURL('**/login');}
 try{
  if(!process.argv.includes('--reuse-build')){const build=launch('node_modules/next/dist/bin/next',['build'],'apps/web','build');await new Promise<void>((ok,reject)=>{build.once('error',reject);build.once('exit',code=>code===0?ok():reject(Error('Hosted Next build failed')));});}
  launch('node_modules/next/dist/bin/next',['start','--port','3000'],'apps/web','next');launch('node_modules/expo/bin/cli',['start','--web','--port','8081','--clear'],'apps/mobile','expo');await wait('http://localhost:3000/login');await wait('http://localhost:8081/login');
  await login(web,'http://localhost:3000',0,`/book/${input.slug}`);
  await web.getByRole('button',{name:'Save business',exact:true}).click();await expect(web.getByRole('button',{name:'Remove saved business',exact:true})).toBeVisible();check(true,'Web authenticated profile saves actual favorite');
  await web.goto('http://localhost:3000/favorites');await expect(web.locator('main').getByRole('link',{name:/Fictional Stage08 Account/})).toBeVisible();await web.reload();await expect(web.getByRole('button',{name:'Remove saved business',exact:true})).toBeVisible();check(true,'Web favorite survives full reload');
  await login(native,'http://localhost:8081',0,'/favorites');await expect(native.getByRole('button',{name:'Remove saved business',exact:true})).toBeVisible();await native.reload();await expect(native.getByRole('button',{name:'Remove saved business',exact:true})).toBeVisible();check(true,'Expo independent session and restart sees actual saved business');
  await native.getByRole('button',{name:'Remove saved business',exact:true}).click();await expect(native.getByText('No saved businesses yet.',{exact:true})).toBeVisible();await web.reload();await expect(web.getByText('No saved businesses yet.',{exact:true})).toBeVisible();check(true,'Expo removal persists and is observed by web session');
  await web.goto(`http://localhost:3000/book/${input.slug}`);await web.getByRole('button',{name:'Save business',exact:true}).click();await expect(web.getByRole('button',{name:'Remove saved business',exact:true})).toBeVisible();
  await logout(web,'http://localhost:3000');await login(web,'http://localhost:3000',1,'/favorites');await expect(web.getByText('No saved businesses yet.',{exact:true})).toBeVisible();check(true,'Browser logout and account switching conceal prior account favorites');
  await logout(web,'http://localhost:3000');await login(web,'http://localhost:3000',0,'/account');
  await web.getByLabel('Display name',{exact:true}).fill('Synthetic browser account');await web.getByLabel('Preferred city / manual location',{exact:true}).fill('Nicosia');await web.getByLabel('Language / Γλώσσα',{exact:true}).selectOption('el');await web.getByRole('button',{name:'Save preferences',exact:true}).click();await expect(web.locator('html')).toHaveAttribute('lang','el');
  await native.goto('http://localhost:8081/account');await expect(native.getByLabel('Εμφανιζόμενο όνομα',{exact:true})).toHaveValue('Synthetic browser account');await expect(native.locator('html')).toHaveAttribute('lang','el');check(true,'Greek localization and profile preferences persist from web to Expo');
  await web.getByLabel('Language / Γλώσσα',{exact:true}).selectOption('en');await web.getByRole('button',{name:'Αποθήκευση προτιμήσεων',exact:true}).click();await expect(web.locator('html')).toHaveAttribute('lang','en');
  await web.getByLabel('Request type',{exact:true}).selectOption('deletion');await web.getByLabel('Details (optional; do not include sensitive information)',{exact:true}).fill('Synthetic browser deletion request');await web.getByRole('button',{name:'Submit request',exact:true}).click();await expect(web.getByText('Account deletion request · Received',{exact:true})).toBeVisible();check(true,'Browser support/privacy submission is backed by accepted persisted request');
  await native.goto(`http://localhost:8081/appointment/${input.appointmentId}`);await native.getByRole('button',{name:'4',exact:true}).click();await native.getByLabel('Review (optional)',{exact:true}).fill('Synthetic browser completed review');await native.getByRole('button',{name:'Submit review',exact:true}).click();await expect(native.getByText('Synthetic browser completed review',{exact:true})).toBeVisible();check(true,'Expo submits actual review for owned completed appointment');
  await web.goto(`http://localhost:3000/book/${input.slug}`);await expect(web.getByText('Synthetic browser completed review',{exact:true})).toBeVisible();check(true,'Verified completed review is visible on actual public profile');
  await logout(web,'http://localhost:3000');await login(web,'http://localhost:3000',2,`/dashboard/${input.businessId}/reviews`);
  const review=web.locator('section.workspace-panel').filter({hasText:'Synthetic browser completed review'});await review.getByLabel('Business response',{exact:true}).fill('Synthetic browser owner response');await review.getByRole('button',{name:'Publish response',exact:true}).click();await expect(review.locator('blockquote').getByText('Synthetic browser owner response',{exact:true})).toBeVisible();await review.locator('summary').click();await review.getByLabel('Report reason',{exact:true}).selectOption('spam');await review.getByRole('button',{name:'Report review',exact:true}).click();await expect(review.getByRole('status')).toContainText('Accepted');check(true,'Tenant browser publishes response and reports review without customer edit authority');
  await logout(web,'http://localhost:3000');await login(web,'http://localhost:3000',5,'/admin');const queue=web.locator('section.workspace-panel').filter({hasText:'Synthetic browser completed review'});await expect(queue.getByText('Report reason: Spam',{exact:true})).toBeVisible();await queue.getByLabel('Moderation reason',{exact:true}).fill('Synthetic browser moderation');await queue.getByRole('button',{name:'Apply moderation',exact:true}).click();await expect(queue.getByText('Status: Hidden',{exact:true})).toBeVisible();check(true,'Private admin browser displays report reasons and records moderation');
  await native.goto(`http://localhost:8081/business/${input.slug}`);await expect(native.getByText('3.00 / 5 · 1 Reviews',{exact:true}).filter({visible:true})).toBeVisible();await expect(native.getByText('Synthetic browser completed review',{exact:true}).filter({visible:true})).toHaveCount(0);check(true,'Moderation immediately removes public content and updates Expo aggregate');
  await web.goto('http://localhost:3000/account');await expect(web.getByLabel('Display name',{exact:true})).toBeVisible();await web.screenshot({path:'.tools/stage11-web-account.png',fullPage:true});
  await native.goto('http://localhost:8081/account');await expect(native.getByLabel('Display name',{exact:true})).toBeVisible();await native.screenshot({path:'.tools/stage11-native-account.png',fullPage:true});
  for(const page of [web,native]){const results=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();assert.deepEqual(results.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})),[]);}
  check(true,'Actual account surfaces pass WCAG browser semantics and contrast checks');
  await native.setViewportSize({width:320,height:900});await web.setViewportSize({width:768,height:1000});
  for(const page of [web,native])assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
  check(true,'Actual account forms fit narrow mobile and tablet widths');
 }catch(error){await web.screenshot({path:'.tools/stage11-web-failure.png',fullPage:true});await native.screenshot({path:'.tools/stage11-native-failure.png',fullPage:true});throw error;}
 finally{await browser.close();for(const child of children){if(child.pid&&child.exitCode===null){if(process.platform==='win32')await new Promise<void>(ok=>{const task=spawn('taskkill',['/pid',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});task.once('exit',()=>ok());});else child.kill('SIGTERM');}}for(const fd of logs)closeSync(fd);}
 assert.ok(true);
}
