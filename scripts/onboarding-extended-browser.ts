/** Expo UI + actual SQL RPC bodies in the caller's rollback transaction.
 * Auth HTTP is a fixture because uncommitted Auth users have no HTTP session.
 * This proves neither installed PostgREST nor physical iPhone acceptance. */
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium,expect} from '@playwright/test';
import type pg from 'pg';
export async function extendedHoursBrowser(db:pg.Client,actor:string,session:string,business:string,location:string,staff:string[]){
 const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),page=await context.newPage();
 const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, apikey, x-client-info, content-type','access-control-allow-methods':'GET, POST, OPTIONS'};
 const user={id:actor,aud:'authenticated',role:'authenticated',email:'fictional-rollback@rantelio.invalid',email_confirmed_at:'2026-12-01T00:00:00Z',app_metadata:{},user_metadata:{}};
 const token=[{alg:'HS256',typ:'JWT'},{sub:actor,session_id:session,exp:4102444800,role:'authenticated'}].map(value=>Buffer.from(JSON.stringify(value)).toString('base64url')).join('.')+'.fixture-signature';
 const calls:string[]=[];let queue:Promise<unknown>=Promise.resolve(),release:(()=>void)|undefined;
 const responseBarrier=new Promise<void>(resolve=>{release=resolve;});
 try{
  await page.addInitScript(({token,user})=>{sessionStorage.setItem('sb-pdraombytacqqseueuvf-auth-token',JSON.stringify({access_token:token,refresh_token:'fixture-refresh',expires_at:4102444800,expires_in:3600,token_type:'bearer',user}));},{token,user});
  await page.route('https://pdraombytacqqseueuvf.supabase.co/**',route=>route.abort('blockedbyclient'));
  await page.route('**/auth/v1/user',route=>route.fulfill({headers,json:user}));
  await page.route('**/rest/v1/rpc/**',route=>{
   if(route.request().method()==='OPTIONS')return route.fulfill({headers,status:204});
   const task=async()=>{
    const name=new URL(route.request().url()).pathname.split('/').pop()!,body=route.request().postDataJSON();
    const queries:Record<string,[string,unknown[]]>={
     get_my_access:['select public.get_my_access() data',[]],
     list_platform_categories:['select public.list_platform_categories() data',[]],
     get_owner_business:['select public.get_owner_business($1) data',[business]],
     get_operational_workspace:['select public.get_operational_workspace($1) data',[business]],
     get_onboarding_readiness:['select public.get_onboarding_readiness($1) data',[business]],
     get_business_setup_preferences:['select public.get_business_setup_preferences($1) data',[business]],
     ...(name==='customer_account'&&body.payload?.operation==='profile'?{customer_account:['select public.customer_account($1) data',[body.payload]] as [string,unknown[]]}:{}),
     save_onboarding_schedules:['select public.save_onboarding_schedules($1,$2,$3,$4) data',[business,body.expected_actor,body.request_id,JSON.stringify(body.definition)]],
    };
    // Retained tab screens may prefetch unrelated public inventory. They receive
    // an explicit transport denial and can never escape to the hosted HTTP API.
    if(!queries[name])return route.fulfill({headers,status:403,json:{code:'42501',message:'Outside this regression scope'}});
    if(body.business)assert.equal(body.business,business);
    calls.push(name);await db.query('savepoint browser_rpc');
    try{const [query,args]=queries[name]!,result=(await db.query(query,args)).rows[0].data;await db.query('release savepoint browser_rpc');if(name==='save_onboarding_schedules')await responseBarrier;await route.fulfill({headers,json:result});}
    catch(error){await db.query('rollback to savepoint browser_rpc');await db.query('release savepoint browser_rpc');const failure=error as Error&{code:string;detail:string;hint:string};await route.fulfill({headers,status:400,json:{code:failure.code,message:failure.message,details:failure.detail??'',hint:failure.hint??''}});}
   };
   const result=queue.catch(()=>undefined).then(task);queue=result;return result;
  });
  await page.goto(`http://localhost:8184/onboarding?businessId=${business}&step=5`,{waitUntil:'domcontentloaded',timeout:90000});
  // Cold Metro compilation is outside the save/navigation assertion window.
  await expect(page.getByText('Step 5 of 7',{exact:true})).toBeVisible({timeout:60000});
  await page.getByRole('button',{name:'Working day',exact:true}).first().click();
  await page.getByLabel('Monday Finish working',{exact:true}).fill('17:00');
  for(const name of ['Maria','Giorgos','Kostas']){
   await page.getByRole('button',{name,exact:true}).first().click();await page.getByRole('button',{name:'Copy business opening hours',exact:true}).click();
   if(name==='Giorgos'){await page.getByLabel('Monday Finish working',{exact:true}).fill('19:00');await expect(page.getByText(/Monday 09:00.*19:00.*Normal business hours: 09:00.*17:00/)).toBeVisible();await page.getByRole('button',{name:'Approve extended hours and customer booking',exact:true}).click();}
   if(name==='Kostas'){await page.getByLabel('Monday Start working',{exact:true}).fill('10:00');await page.getByLabel('Monday Finish working',{exact:true}).fill('16:00');}
  }
  await page.getByRole('button',{name:'Save & continue',exact:true}).click();
  await expect(page.getByText('Saving…',{exact:true})).toBeVisible();release!();
  await expect(page.getByText('Step 6 of 7',{exact:true})).toBeVisible();
  assert.equal(calls.filter(n=>n==='save_onboarding_schedules').length,1);
  const rows=(await db.query("select staff_id,weekday,local_start::text start,local_end::text finish from public.staff_hours where business_id=$1 order by staff_id",[business])).rows;
  assert.equal(rows.length,3);for(const [i,id]of staff.entries()){const row=rows.find(r=>r.staff_id===id);assert.deepEqual({weekday:row.weekday,start:row.start,finish:row.finish},{weekday:1,start:i===2?'10:00:00':'09:00:00',finish:['17:00:00','19:00:00','16:00:00'][i]});}
  assert.equal((await db.query('select public.get_operational_workspace($1) data',[business])).rows[0].data.scheduleAuthorizations[0].mode,'bookable');
  await page.getByRole('button',{name:'Back',exact:true}).click();await expect(page.getByText('Step 5 of 7',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Giorgos',exact:true}).first().click();await expect(page.getByLabel('Monday Finish working',{exact:true})).toHaveValue('19:00');
  await page.getByRole('button',{name:'Save & continue',exact:true}).click();await expect(page.getByText('Step 6 of 7',{exact:true})).toBeVisible();assert.equal(calls.filter(n=>n==='save_onboarding_schedules').length,1);
  mkdirSync('docs/evidence/d022-extended',{recursive:true});await page.screenshot({path:'docs/evidence/d022-extended/step6-rollback-browser.png'});
  writeFileSync('docs/evidence/d022-extended/browser.json',JSON.stringify({kind:'expo-browser-with-actual-sql-in-rollback-transaction',auth:'HTTP fixture; SQL live verified_actor and owner authorization executed',physicalIPhone:false,permanentlyApplied:false,checks:['Three independent entered professional schedules','Explicit exact extended-hours approval','One Save & continue click and one atomic RPC','Visible saving indicator','Exact SQL rows verified','Automatic Step 6 navigation','Back to Step 5 and Continue works without another mutation'],location:location?'invocation-owned fixture':null},null,2)+'\n');
 }catch(error){
  mkdirSync('docs/evidence/d022-extended',{recursive:true});await page.screenshot({path:'.tools/extended-browser-failure.png',timeout:5000}).catch(()=>undefined);
  throw new Error(`${(error as Error).message}\nRPCs: ${calls.join(', ')}\nUI: ${(await page.locator('body').innerText({timeout:5000}).catch(()=>'' )).slice(0,1600)}`);
 }finally{release?.();await queue.catch(()=>undefined);await browser.close();}
}
