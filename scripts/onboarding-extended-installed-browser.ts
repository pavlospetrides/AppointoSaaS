/** Actual browser Auth and hosted RPCs. No fulfilled Auth/RPC fixtures. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {chromium,expect as baseExpect} from '@playwright/test';
import type {SupabaseClient} from '@supabase/supabase-js';
import type pg from 'pg';
import type {Database,ScheduleTarget} from '../packages/contracts/src/index.ts';
import {businessSetupPreferencesSchema} from '../packages/contracts/src/index.ts';
import {installedEvidence} from './onboarding-extended-installed-verification.ts';
type Batch={business:string;expected_actor:string;request_id:string;definition:ScheduleTarget[]};
type Options={db:pg.Client;sdk:SupabaseClient<Database>;actor:string;email:string;password:string;business:string;location:string;staff:string[];name:string;check:(condition:unknown,label:string)=>void};
export async function verifyInstalledExtendedBrowser({db,sdk,actor,email,password,business,location,staff,name,check}:Options){
 const origin='http://localhost:8184',expect=baseExpect.configure({timeout:20000}),browser=await chromium.launch({headless:true});
 let context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),page=await context.newPage();
 const requests:Batch[]=[];
 const configure=()=>{page.setDefaultTimeout(20000);page.setDefaultNavigationTimeout(90000);};configure();
 const label=(text:string)=>page.locator('[aria-label='+JSON.stringify(text)+']:visible:not([aria-hidden=true] *):not([inert] *)');
 const step=async(value:number)=>expect(page.getByText(`Step ${value} of 7`,{exact:true})).toBeVisible();
 const login=async()=>{await page.goto(origin+'/login',{waitUntil:'domcontentloaded'});await label('Email address').fill(email);await label('Password').fill(password);await page.getByRole('button',{name:'Log in',exact:true}).click();await page.waitForURL(url=>['/onboarding','/business-hub'].includes(url.pathname));};
 const capture=async(file:string)=>page.screenshot({path:installedEvidence+'/'+file+'.png',fullPage:true});
 const ownerRows=async()=>(await db.query("select staff_id,weekday,local_start::text start,local_end::text finish from public.staff_hours where business_id=$1 order by staff_id,weekday,local_start",[business])).rows;
 try{
  page.on('request',request=>{if(request.method()==='POST'&&request.url().endsWith('/rest/v1/rpc/save_onboarding_schedules')){const body=request.postDataJSON() as Batch;assert.equal(body.business,business);requests.push(body);}});
  await login();await page.goto(`${origin}/onboarding?businessId=${business}&step=5`,{waitUntil:'domcontentloaded'});await step(5);
  check(true,'Actual browser password login and owner RPCs open Step 5 with no Auth/RPC fixtures');
  await page.getByRole('button',{name:'Working day',exact:true}).first().click();await label('Monday Finish working').fill('17:00');
  for(const person of ['Fictional Maria','Fictional Giorgos','Fictional Kostas']){
   await page.getByRole('button',{name:person,exact:true}).first().click();await page.getByRole('button',{name:'Copy business opening hours',exact:true}).click();
   if(person==='Fictional Giorgos'){
    await label('Monday Start working').fill('08:00');await label('Monday Finish working').fill('19:00');await page.getByRole('button',{name:'Add a break',exact:true}).first().click();await label('Monday Break start 1').fill('12:00');await label('Monday Break finish 1').fill('13:00');
    await page.getByRole('button',{name:'Working day',exact:true}).last().click();await label('Sunday Start working').fill('10:00');await label('Sunday Finish working').fill('14:00');
    await expect(page.getByText(/Monday 08:00.*12:00.*Normal business hours: 09:00.*17:00/)).toBeVisible();await expect(page.getByText(/Sunday 10:00.*14:00.*Normal business hours: Closed/)).toBeVisible();
    await page.getByRole('button',{name:'Approve extended hours and customer booking',exact:true}).click();
   }
   if(person==='Fictional Kostas'){await label('Monday Start working').fill('10:00');await label('Monday Finish working').fill('16:00');}
  }
  await page.getByRole('button',{name:'Fictional Giorgos',exact:true}).first().click();await expect(label('Monday Start working')).toHaveValue('08:00');await expect(label('Sunday Finish working')).toHaveValue('14:00');
  await page.getByRole('button',{name:'Fictional Maria',exact:true}).first().click();await expect(label('Monday Finish working')).toHaveValue('17:00');await capture('01-entered-independent-weeks');
  const firstReply=page.waitForResponse(response=>response.url().endsWith('/rest/v1/rpc/save_onboarding_schedules')&&response.request().method()==='POST');
  await page.getByRole('button',{name:'Save & continue',exact:true}).click();await expect(page.getByText('Saving…',{exact:true})).toBeVisible();
  const response=await firstReply;assert.equal(response.status(),200);assert.deepEqual(await response.json(),{saved:4});await step(6);assert.equal(requests.length,1);assert.ok(requests[0]!.definition.every(target=>target.locationId===location));
  const rows=await ownerRows(),expected=[{staff_id:staff[0],weekday:1,start:'09:00:00',finish:'17:00:00'},{staff_id:staff[1],weekday:0,start:'10:00:00',finish:'14:00:00'},{staff_id:staff[1],weekday:1,start:'08:00:00',finish:'12:00:00'},{staff_id:staff[1],weekday:1,start:'13:00:00',finish:'19:00:00'},{staff_id:staff[2],weekday:1,start:'10:00:00',finish:'16:00:00'}].sort((a,b)=>a.staff_id!.localeCompare(b.staff_id!)||a.weekday-b.weekday||a.start.localeCompare(b.start));assert.deepEqual(rows,expected);
  const opening=(await db.query('select weekday,local_start::text start,local_end::text finish from public.location_hours where business_id=$1',[business])).rows;assert.deepEqual(opening,[{weekday:1,start:'09:00:00',finish:'17:00:00'}]);
  const approvals=(await db.query('select authorized_by,mode,intervals from private.staff_schedule_authorizations where business_id=$1',[business])).rows;assert.equal(approvals.length,1);assert.equal(approvals[0].authorized_by,actor);assert.equal(approvals[0].mode,'bookable');
  check(true,'One Save & Continue produces HTTP 200/saved4, exact SQL rows for every professional, private owner approval and automatic Step 6');
  writeFileSync(installedEvidence+'/persisted-intervals.json',JSON.stringify({kind:'direct-SQL-after-real-HTTP-browser-commit',businessOpening:opening,professionalHours:rows.map(row=>({...row,staff_id:['Maria','Giorgos','Kostas'][staff.indexOf(row.staff_id!)]})),approval:{mode:'bookable',ownerMatchesVerifiedActor:true,intervals:approvals[0].intervals},firstSaveHttpStatus:response.status(),firstSaveRpcCount:1},null,2)+'\n');await capture('02-step6-after-one-press');
  await page.getByRole('button',{name:'Back',exact:true}).click();await step(5);await page.reload();await step(5);
  for(const [i,person] of ['Fictional Maria','Fictional Giorgos','Fictional Kostas'].entries()){await page.getByRole('button',{name:person,exact:true}).first().click();await expect(label('Monday Start working')).toHaveValue(['09:00','08:00','10:00'][i]!);}
  await page.getByRole('button',{name:'Save & continue',exact:true}).click();await step(6);assert.equal(requests.length,1);
  check(true,'Back, full reload and professional switching preserve authoritative schedules; Continue returns to Step 6 without another batch');
  // Fault injection forwards the actual request and drops ONLY its committed reply.
  let dropped=false;await page.route('**/rest/v1/rpc/save_onboarding_schedules',async route=>{if(!dropped){dropped=true;const actual=await route.fetch();assert.equal(actual.status(),200);return route.abort('failed');}return route.continue();});
  await page.getByRole('button',{name:'Back',exact:true}).click();await step(5);await page.getByRole('button',{name:'Fictional Kostas',exact:true}).first().click();await label('Monday Finish working').fill('15:30');await page.getByRole('button',{name:'Save & continue',exact:true}).click();
  await expect(page.getByRole('button',{name:'Recover pending save',exact:true})).toBeEnabled();await expect(page.getByText('Saving…',{exact:true})).toHaveCount(0);await expect(label('Monday Finish working')).toHaveValue('15:30');await step(5);
  const lost=requests.at(-1)!;await page.reload();await step(5);await page.getByRole('button',{name:'Recover pending save',exact:true}).click();await step(6);
  assert.equal((await db.query('select count(*)::int count from private.onboarding_operation_receipts where business_id=$1 and request_id=$2',[business,lost.request_id])).rows[0].count,1);assert.equal((await ownerRows()).find(r=>r.staff_id===staff[2]).finish,'15:30:00');
  check(true,'A dropped committed HTTP reply preserves the week and pending key; reload/recovery navigates automatically to Step 6 with one receipt');
  await page.unroute('**/rest/v1/rpc/save_onboarding_schedules');await page.getByRole('button',{name:'Back',exact:true}).click();await step(5);await page.getByRole('button',{name:'Fictional Kostas',exact:true}).first().click();await label('Monday Finish working').fill('16:00');await page.getByRole('button',{name:'Save & continue',exact:true}).click();await step(6);assert.deepEqual(await ownerRows(),expected);
  // Card uses the existing real owner/preference transports and original DOM renderer.
  await page.goto(`${origin}/business-card?businessId=${business}`,{waitUntil:'domcontentloaded'});await expect(page.getByRole('button',{name:'Show back',exact:true})).toBeVisible();
  if(await page.getByRole('button',{name:'Light',exact:true}).count())await page.getByRole('button',{name:'Light',exact:true}).click();
  const style={background:'#f2f5ff',text:'#182132',pattern:'#e96344',strap:'#1b5b4b'},fields={'Card background':style.background,'Business name and text':style.text,'Decorative pattern':style.pattern,'Lanyard strap':style.strap};
  for(const [field,value]of Object.entries(fields))await label(field).fill(value);await page.getByRole('button',{name:'Save customization',exact:true}).click();await expect(page.getByRole('status')).toHaveText('Saved');
  const saved=await sdk.rpc('get_business_setup_preferences',{business});assert.equal(saved.error,null);assert.deepEqual(businessSetupPreferencesSchema.parse(saved.data).cardStyle,style);
  const heading=page.getByRole('heading',{name,exact:true});await expect(heading).toHaveCSS('color','rgb(24, 33, 50)');await expect(heading.locator('..')).toHaveCSS('background-color','rgb(242, 245, 255)');await expect(page.locator('svg[viewBox="0 0 200 300"]').first()).toHaveCSS('color','rgb(233, 99, 68)');await capture('03-card-light');
  check(true,'All four card colors save through authenticated HTTP, reload from Supabase and render immediately without restarting');
  await page.getByRole('button',{name:'Dark',exact:true}).click();await expect.poll(()=>page.evaluate(()=>getComputedStyle(document.body).backgroundColor)).toBe('rgb(23, 29, 27)');for(const [field,value]of Object.entries(fields))await expect(label(field)).toHaveValue(value);await expect(heading).toHaveCSS('color','rgb(24, 33, 50)');await capture('04-card-dark');
  await page.getByRole('button',{name:'Show back',exact:true}).click();await expect(page.getByRole('button',{name:'Show front',exact:true})).toBeVisible();await page.getByRole('button',{name:'Show front',exact:true}).click();await expect(page.getByRole('button',{name:'Show back',exact:true})).toBeVisible();
  check(true,'Light/Dark changes the surrounding environment while saved card colors and original flip controls stay independent');
  await page.getByRole('button',{name:'Light',exact:true}).click();await page.getByRole('link',{name:'My business',exact:true}).click();await page.getByRole('link',{name:'My Rantelio Card',exact:true}).click();for(const [field,value]of Object.entries(fields))await expect(label(field)).toHaveValue(value);
  await label('Decorative pattern').fill('#8855dd');await page.getByRole('button',{name:'Save customization',exact:true}).click();await expect(page.getByRole('status')).toHaveText('Saved');await page.reload();await expect(label('Decorative pattern')).toHaveValue('#8855dd');
  check(true,'Warm card reopening and a second customization/reload retain authoritative colors without a full app restart');
  await page.goto(origin+'/account',{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.waitForURL(url=>url.pathname==='/login');await context.close();context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});page=await context.newPage();configure();await login();await page.goto(`${origin}/business-card?businessId=${business}`,{waitUntil:'domcontentloaded'});
  for(const [field,value]of Object.entries({...fields,'Decorative pattern':'#8855dd'}))await expect(label(field)).toHaveValue(value);await capture('05-card-fresh-login');
  const auth=await sdk.auth.signInWithPassword({email,password});assert.equal(auth.error,null);const final=await sdk.rpc('get_business_setup_preferences',{business});assert.equal(final.error,null);assert.deepEqual(businessSetupPreferencesSchema.parse(final.data).cardStyle,{...style,pattern:'#8855dd'});
  check(true,'Card customization survives actual logout/password login and an entirely fresh browser context');
  return {firstRequest:requests[0]!,firstPressRpcCount:1,requests:requests.length,mocked:[],faultInjection:['Drop one actual committed schedule reply'],physicalIPhone:false};
 }catch(error){await capture('failure').catch(()=>undefined);throw new Error((error as Error).message.replaceAll(password,'[password]').replaceAll(email,'[synthetic email]'));}
 finally{await browser.close();}
}
