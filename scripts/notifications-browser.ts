import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {openSync,closeSync} from 'node:fs';
import {resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium,expect} from '@playwright/test';
import type {Page} from '@playwright/test';
type User={id:string;email:string;password:string};
export async function notificationBrowserAcceptance(input:{users:User[];businessId:string;url:string;key:string;check:(condition:unknown,label:string)=>void}){
 const children:ReturnType<typeof spawn>[]=[];const logs:number[]=[];
 const env:Record<string,string|undefined>={...process.env,CI:'1',NEXT_TELEMETRY_DISABLED:'1',EXPO_NO_TELEMETRY:'1',EXPO_NO_METRO_LAZY:'1',EXPO_NO_DOTENV:'1',NEXT_PUBLIC_SUPABASE_URL:input.url,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:input.key,NEXT_PUBLIC_SITE_URL:'http://localhost:3000',EXPO_PUBLIC_SUPABASE_URL:input.url,EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:input.key,EXPO_PUBLIC_SITE_URL:'http://localhost:3000',EXPO_PUBLIC_DATA_MODE:'live'};
 for(const name of Object.keys(env))if(/SECRET|SERVICE_ROLE|DATABASE_URL|ACCESS_TOKEN|DB_PASSWORD|OPENAI|RESEND/.test(name))delete env[name];
 function launch(bin:string,args:string[],cwd:string,label:string){const fd=openSync(`.tools/stage14-browser-${label}.log`,'w');logs.push(fd);const child=spawn(process.execPath,[resolve(bin),...args],{cwd:resolve(cwd),env:{...env,...(label==='expo'?{NODE_OPTIONS:'--max-old-space-size=8192'}:{})},windowsHide:true,stdio:['ignore',fd,fd]});children.push(child);return child;}
 async function wait(url:string){for(let i=0;i<180;i++){try{if((await fetch(url)).status<500)return;}catch{/* Startup */}await delay(1000);}throw Error('Frontend startup timeout');}
 const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL as 'chrome'|undefined,headless:true});const web=await browser.newPage({viewport:{width:1440,height:1000}});const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});web.setDefaultTimeout(25000);mobile.setDefaultTimeout(25000);
 async function login(page:Page,base:string,index:number,next:string){await page.goto(base+'/login?next='+encodeURIComponent(next));await page.getByLabel('Email address',{exact:true}).fill(input.users[index]!.email);await page.getByLabel('Password',{exact:true}).fill(input.users[index]!.password);await page.getByRole('button',{name:'Log in',exact:true}).click();await page.waitForURL(u=>u.pathname===next.split('?')[0]);}
 try{
  const build=launch('node_modules/next/dist/bin/next',['build'],'apps/web','build');await new Promise<void>((ok,reject)=>{build.once('error',reject);build.once('exit',code=>code===0?ok():reject(Error('Hosted Next build failed')));});
  launch('node_modules/next/dist/bin/next',['start','--port','3000'],'apps/web','next');launch('node_modules/expo/bin/cli',['start','--web','--port','8081','--clear'],'apps/mobile','expo');await wait('http://localhost:3000/login');await wait('http://localhost:8081/login');
  await login(web,'http://localhost:3000',1,'/notifications');await expect(web.getByText('Appointment confirmed',{exact:true}).first()).toBeVisible();input.check(true,'Hosted customer web inbox shows actual delivered notification');
  await web.getByRole('button',{name:'Mark all as read',exact:true}).click();await expect(web.getByText('Unread: 0',{exact:true})).toBeVisible();await expect(web.getByRole('button',{name:'Mark all as read',exact:true})).toBeDisabled();await web.reload();await expect(web.getByRole('button',{name:'Mark all as read',exact:true})).toBeDisabled();input.check(true,'Hosted web read state survives reload');
  await login(mobile,'http://localhost:8081',1,'/notifications');await expect(mobile.getByText('Appointment confirmed',{exact:true}).filter({visible:true}).first()).toBeVisible();await expect(mobile.getByRole('button',{name:'Mark all as read',exact:true})).toBeDisabled();input.check(true,'Independent Expo session reads actual inbox and shared read state');
  await mobile.getByRole('button',{name:'Mark as unread',exact:true}).first().click();await web.reload();await expect(web.getByRole('button',{name:'Mark all as read',exact:true})).toBeEnabled();input.check(true,'Expo unread change persists across independent web session');
  await web.goto('http://localhost:3000/account');await web.getByRole('button',{name:'Sign out',exact:true}).click();await web.waitForURL('**/login');await login(web,'http://localhost:3000',2,'/notifications');await expect(web.getByText('No notifications yet.',{exact:true})).toBeVisible();input.check(true,'Actual browser logout/account switch hides prior customer inbox');
  await web.goto('http://localhost:3000/account');await web.getByRole('button',{name:'Sign out',exact:true}).click();await web.waitForURL('**/login');await login(web,'http://localhost:3000',0,`/dashboard/${input.businessId}/notifications`);await expect(web.getByText('New appointment',{exact:true}).first()).toBeVisible();input.check(true,'Authorized business web surface reads actual tenant notifications');
  await web.getByRole('button',{name:'View appointment',exact:true}).first().click();await web.waitForURL(/\/calendar\?appointment=/);await expect(web.getByText('Fictional notification service',{exact:true}).filter({visible:true}).first()).toBeVisible();input.check(true,'Business notification link opens server-authorized appointment details');
  await mobile.screenshot({path:'.artifacts/stage14-hosted-expo.png',fullPage:true});await web.screenshot({path:'.artifacts/stage14-hosted-business.png',fullPage:true});
 }catch(error){await mobile.screenshot({path:'.artifacts/stage14-hosted-expo-failure.png',fullPage:true});await web.screenshot({path:'.artifacts/stage14-hosted-web-failure.png',fullPage:true});throw error;}
 finally{await browser.close();for(const child of children){if(child.pid&&child.exitCode===null){if(process.platform==='win32')await new Promise<void>(ok=>{const task=spawn('taskkill',['/pid',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});task.once('exit',()=>ok());});else child.kill('SIGTERM');}}for(const fd of logs)closeSync(fd);}
 assert.ok(true);
}
