/** Real enrollment acceptance, restricted to an invocation-owned development user. */
import assert from 'node:assert/strict';
import {randomBytes,createHmac} from 'node:crypto';
import {readFileSync,openSync,closeSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {resolve} from 'node:path';
import process from 'node:process';
import console from 'node:console';
import {setTimeout as delay} from 'node:timers/promises';
import pg from 'pg';
import {createClient} from '@supabase/supabase-js';
import {chromium,expect} from '@playwright/test';
import {developmentCredentials,validateDatabaseUrl} from './db-cloud.ts';

const e=developmentCredentials(),ref='pdraombytacqqseueuvf',url=`https://${ref}.supabase.co`;
assert.equal(e.SUPABASE_DEV_URL,url);
const db=new pg.Client({connectionString:validateDatabaseUrl(e.SUPABASE_DEV_DATABASE_URL!,ref),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')}});
const trusted=createClient(url,e.SUPABASE_DEV_SECRET_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
const email=`stage08-admin-${randomBytes(8).toString('hex')}-mfa@rantelio.invalid`,password=randomBytes(24).toString('hex');
function totp(secret:string){let bits='';for(const ch of secret.replace(/=/g,'').toUpperCase())bits+='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(ch).toString(2).padStart(5,'0');const bytes=Buffer.from((bits.match(/.{8}/g)??[]).map(b=>parseInt(b,2)));const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));const h=createHmac('sha1',bytes).update(counter).digest();const p=h[h.length-1]!&15;return ((h.readUInt32BE(p)&0x7fffffff)%1000000).toString().padStart(6,'0');}
const env={...process.env,NEXT_PUBLIC_SUPABASE_URL:url,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:e.SUPABASE_DEV_PUBLISHABLE_KEY!,NEXT_PUBLIC_SITE_URL:'http://localhost:3000',NEXT_TELEMETRY_DISABLED:'1'};
for(const name of Object.keys(env))if(/SECRET|SERVICE_ROLE|DATABASE_URL|ACCESS_TOKEN|DB_PASSWORD|OPENAI|RESEND/.test(name))delete (env as Record<string,unknown>)[name];
const fd=openSync('.tools/admin-mfa-next.log','w');
const server=spawn(process.execPath,[resolve('node_modules/next/dist/bin/next'),'dev','--port','3000'],{cwd:resolve('apps/web'),env,windowsHide:true,stdio:['ignore',fd,fd]});
let id:string|undefined;
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL as 'chrome'|undefined,headless:true});
try{
 await db.connect();
 const created=await trusted.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{rantelio_stage_0_8_synthetic:true}});assert.equal(created.error,null);id=created.data.user!.id;
 await db.query('insert into private.platform_admins(user_id,provisioned_by) values($1,$2)',[id,'Synthetic MFA enrollment acceptance']);
 for(let i=0;i<90;i++){try{if((await fetch('http://localhost:3000/login')).ok)break;}catch{/* startup */}await delay(1000);}
 const page=await browser.newPage();page.setDefaultTimeout(30000);
 const crashes:string[]=[];page.on('pageerror',err=>crashes.push(err.name));
 await page.goto('http://localhost:3000/login?next=%2Fadmin');
 await page.getByLabel('Email address',{exact:true}).fill(email);await page.getByLabel('Password',{exact:true}).fill(password);await page.getByRole('button',{name:'Log in',exact:true}).click();await page.waitForURL('**/admin');
 const start=page.locator('.insight-mfa button').first();
 const api=(body:Record<string,unknown>)=>page.request.post('http://localhost:3000/api/admin',{headers:{origin:'http://localhost:3000'},data:{expectedActorId:id,...body}});
 const date=new Date().toISOString().slice(0,10);
 assert.equal((await api({operation:'dashboard',dateFrom:date,dateTo:date})).status(),403);
 const response=page.waitForResponse(r=>r.url().endsWith('/api/admin')&&r.request().postDataJSON().operation==='mfaEnroll');
 await start.click();const payload=await (await response).json();assert.ok(payload.data,JSON.stringify(payload));
 await expect(page.locator('.insight-mfa img')).toBeVisible();
 const firstSecret=await page.locator('.insight-mfa input[readonly]').inputValue();
 assert.ok(await page.locator('.insight-mfa img').evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0));
 console.log('ok - actual enrollment SVG loads without Next runtime errors');
 await page.reload();await start.click();await expect(page.locator('.insight-mfa input[readonly]')).toBeVisible();
 const secret=await page.locator('.insight-mfa input[readonly]').inputValue();assert.notEqual(secret,firstSecret);
 const factors=await trusted.auth.admin.mfa.listFactors({userId:id});assert.equal(factors.error,null);assert.equal(factors.data!.factors.length,1);
 assert.equal((await api({operation:'dashboard',dateFrom:date,dateTo:date})).status(),403);
 console.log('ok - interrupted enrollment replaces only unverified factor; AAL1 remains denied');
 const factorId=factors.data!.factors[0]!.id;
 assert.equal((await api({operation:'mfaVerify',factorId,code:'12345'})).status(),400);
 const wrong=((Number(totp(secret))+1)%1000000).toString().padStart(6,'0');
 assert.equal((await api({operation:'mfaVerify',factorId,code:wrong})).status(),409);
 assert.equal((await api({operation:'dashboard',dateFrom:date,dateTo:date})).status(),403);
 await page.getByLabel('Six-digit code',{exact:true}).fill(totp(secret));await page.getByRole('button',{name:'Verify code',exact:true}).click();
 await expect(page.getByText('Eligible businesses',{exact:true})).toBeVisible();
 assert.equal((await api({operation:'mfaEnroll'})).status(),409);
 assert.equal((await api({operation:'dashboard',dateFrom:date,dateTo:date})).status(),200);
 await page.reload();await expect(page.getByText('Eligible businesses',{exact:true})).toBeVisible();assert.deepEqual(crashes,[]);
 console.log('ok - six-digit TOTP grants durable AAL2; verified factor cannot be replaced');
}finally{
 await browser.close();
 if(id){await db.query('delete from private.platform_admins where user_id=$1',[id]);const owned=await trusted.auth.admin.getUserById(id);assert.equal(owned.data.user?.email,email);assert.equal((await trusted.auth.admin.deleteUser(id)).error,null);console.log('Owned MFA fixture removed');}
 await db.end();
 if(server.pid)await new Promise<void>(ok=>{const kill=spawn('taskkill',['/pid',String(server.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});kill.once('exit',()=>ok());});
 closeSync(fd);
}
