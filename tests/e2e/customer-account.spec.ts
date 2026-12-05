import {test,expect} from '@playwright/test';
import {fixtureAccess,fixtureBusiness,customerId} from './customer-booking-fixture';
const profile={displayName:'Fictional account',locale:'en',preferences:{appearance:'light',city:'',emailNotifications:false,pushNotifications:false}};
const cors={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, apikey, x-client-info, content-type','access-control-allow-methods':'GET, POST, OPTIONS'};

test('live favorites retain persisted rows after reload and failed removal, then retry safely',async({page},info)=>{
 const mobile=info.project.name==='mobile-preview';let saved=true,fail=true;let releaseRead=()=>{};
 const gate=new Promise<void>(resolve=>{releaseRead=resolve;});
 async function account(q:Record<string,unknown>){
  expect(q.expectedActorId).toBe(customerId);
  if(q.operation==='profile')return profile;
  if(q.operation==='favorites'){await gate;return {favorites:saved?[{businessId:fixtureBusiness.id,business:fixtureBusiness}]:[],nextOffset:null};}
  if(q.operation==='favorite'){if(fail)throw Error('Synthetic network failure');saved=q.saved===true;return {accepted:true};}
  if(q.operation==='favoriteStatus')return {saved};
  throw Error('Unexpected account command');
 }
 if(mobile){
  const user={id:customerId,aud:'authenticated',role:'authenticated',email:'fictional@rantelio.invalid',email_confirmed_at:'2026-12-01T00:00:00Z',app_metadata:{},user_metadata:{}};
  const token=[{alg:'HS256',typ:'JWT'},{sub:customerId,exp:4102444800,role:'authenticated'}].map(v=>Buffer.from(JSON.stringify(v)).toString('base64url')).join('.')+'.fictional-signature';
  await page.addInitScript(({token,user})=>sessionStorage.setItem('sb-pdraombytacqqseueuvf-auth-token',JSON.stringify({access_token:token,refresh_token:'fictional-refresh',expires_at:4102444800,expires_in:3600,token_type:'bearer',user})),{token,user});
  await page.route('https://pdraombytacqqseueuvf.supabase.co/**',route=>route.abort('blockedbyclient'));
  await page.route('**/auth/v1/user',route=>route.fulfill({headers:cors,json:user}));
  await page.route('**/rest/v1/rpc/**',async route=>{
   if(route.request().method()==='OPTIONS')return route.fulfill({headers:cors,status:204});
   const name=new URL(route.request().url()).pathname.split('/').pop();
   if(name==='get_my_access')return route.fulfill({headers:cors,json:fixtureAccess});
   if(name==='customer_account'){try{return await route.fulfill({headers:cors,json:await account(route.request().postDataJSON().payload)});}catch{return route.fulfill({headers:cors,status:503,json:{message:'unavailable'}});}}
   return route.fulfill({headers:cors,json:null});
  });
 }else{
  await page.route('**/auth/session',route=>route.fulfill({json:{access:fixtureAccess}}));
  await page.route('**/api/customer-account',async route=>{try{return await route.fulfill({json:{data:await account(route.request().postDataJSON())}});}catch{return route.fulfill({status:503,json:{error:'ACCOUNT_UNAVAILABLE'}});}});
 }
 await page.goto('/favorites');await expect(page.getByText('Loading…',{exact:true})).toBeVisible();releaseRead();
 await expect(page.getByText('Fictional Booking Studio',{exact:true})).toBeVisible();await page.reload();await expect(page.getByRole('button',{name:'Remove saved business',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Remove saved business',exact:true}).click();await expect(page.getByText('Unable to load or save. Try again.',{exact:true})).toBeVisible();await expect(page.getByText('Fictional Booking Studio',{exact:true})).toBeVisible();expect(saved).toBe(true);
 fail=false;await page.getByRole('button',{name:'Remove saved business',exact:true}).click();await expect(page.getByText('No saved businesses yet.',{exact:true})).toBeVisible();expect(saved).toBe(false);
});

test('live favorites require authentication and preserve the login destination',async({page},info)=>{
 if(info.project.name==='mobile-preview')await page.route('https://pdraombytacqqseueuvf.supabase.co/**',route=>route.abort('blockedbyclient'));
 else await page.route('**/auth/session',route=>route.fulfill({json:{access:null}}));
 await page.goto('/favorites');await page.getByRole('link',{name:info.project.name==='mobile-preview'?'Log in':'Sign in to save businesses and manage your account.',exact:true}).click();await expect(page).toHaveURL(/\/login\?next=%2Ffavorites$/);
});

test('reviewed privacy requires explicit confirmation, recent authentication, and confirmed export saving',async({page},info)=>{
 const mobile=info.project.name==='mobile-preview';let recent=false;let submissions=0;let completed=false;let exports=0;
 const privacyRequest={id:customerId,kind:'export',state:'approved',reason:'Synthetic reviewed request',createdAt:'2026-12-05T05:00:00Z',expiresAt:'2026-12-06T05:00:00Z'};
 async function privacy(q:Record<string,unknown>){expect(q.expectedActorId).toBe(customerId);if(q.operation==='requests')return {requests:[{...privacyRequest,state:completed?'completed':'approved'}],nextOffset:null};if(q.operation==='submit'){submissions++;expect(q.confirmation).toBe(true);expect(q.policyVersion).toBe('2026-12-05');if(!recent)throw Error('RECENT_AUTH_REQUIRED');return {accepted:true,requestId:customerId,state:'received'};}if(q.operation==='export'){exports++;return {format:'rantelio-personal-data-v1',category:q.category,generatedAt:'2026-12-05T05:00:00Z',expiresAt:'2026-12-05T05:10:00Z',rows:[],nextOffset:null};}if(q.operation==='completeExport'){expect(exports).toBe(10);completed=true;return {accepted:true,requestId:customerId,state:'completed'};}throw Error('Unexpected privacy command');}
 if(mobile){
  const user={id:customerId,aud:'authenticated',role:'authenticated',email:'fictional@rantelio.invalid',email_confirmed_at:'2026-12-01T00:00:00Z',app_metadata:{},user_metadata:{}};
  const token=[{alg:'HS256',typ:'JWT'},{sub:customerId,exp:4102444800,role:'authenticated'}].map(v=>Buffer.from(JSON.stringify(v)).toString('base64url')).join('.')+'.fictional-signature';
  await page.addInitScript(({token,user})=>sessionStorage.setItem('sb-pdraombytacqqseueuvf-auth-token',JSON.stringify({access_token:token,refresh_token:'fictional-refresh',expires_at:4102444800,expires_in:3600,token_type:'bearer',user})),{token,user});
  await page.route('https://pdraombytacqqseueuvf.supabase.co/**',route=>route.abort('blockedbyclient'));
  await page.route('**/auth/v1/user',route=>route.fulfill({headers:cors,json:user}));
  await page.route('**/rest/v1/rpc/**',async route=>{if(route.request().method()==='OPTIONS')return route.fulfill({headers:cors,status:204});const name=new URL(route.request().url()).pathname.split('/').pop();if(name==='get_my_access')return route.fulfill({headers:cors,json:fixtureAccess});if(name==='privacy_account'){try{return await route.fulfill({headers:cors,json:await privacy(route.request().postDataJSON().payload)});}catch{return route.fulfill({headers:cors,status:409,json:{message:'RECENT_AUTH_REQUIRED',code:'42501'}});}}return route.fulfill({headers:cors,json:null});});
 }else{
  await page.route('**/auth/session',route=>route.fulfill({json:{access:fixtureAccess}}));
  await page.route('**/api/privacy',async route=>{try{return await route.fulfill({json:{data:await privacy(route.request().postDataJSON())}});}catch{return route.fulfill({status:409,json:{error:'RECENT_AUTH_REQUIRED'}});}});
 }
 await page.goto('/privacy');const submit=page.getByRole('button',{name:/^Submit/});await expect(submit).toBeDisabled();expect(submissions).toBe(0);
 const confirm=page.getByRole(mobile?'switch':'checkbox',{name:/Confirm privacy request|I confirm this request/});await confirm.check();await submit.click();await expect(page.getByText(/RECENT_AUTH_REQUIRED/)).toBeVisible();expect(submissions).toBe(1);await expect(page.getByRole('link',{name:/^Sign in again/})).toBeVisible();recent=true;await submit.click();await expect(confirm).not.toBeChecked();expect(submissions).toBe(2);
 if(!mobile){const download=page.waitForEvent('download');await page.getByRole('button',{name:/^Download JSON/}).click();expect((await download).suggestedFilename()).toBe('rantelio-personal-data.json');expect(completed).toBe(false);await page.getByRole('button',{name:/^Confirm file saved/}).click();await expect(page.getByText(/Completed/)).toBeVisible();expect(completed).toBe(true);}
});
