import {test,expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {fixtureAccess,customerId,fixtureAppointment} from './customer-booking-fixture';
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, apikey, x-client-info, content-type','access-control-allow-methods':'GET, POST, OPTIONS'};
const item={id:'90000000-0000-4000-8000-000000000001',appointmentId:fixtureAppointment.id,businessId:null,kind:'created',createdAt:'2026-12-04T10:00:00Z',read:false};
async function setup(page:Page,mobile:boolean,command:(q:Record<string,unknown>)=>Promise<unknown>,guest=false){
 if(mobile){
  const user={id:customerId,aud:'authenticated',role:'authenticated',email:'fictional@rantelio.invalid',email_confirmed_at:'2026-12-01T00:00:00Z',app_metadata:{},user_metadata:{}};
  const token=[{alg:'HS256',typ:'JWT'},{sub:customerId,exp:4102444800,role:'authenticated'}].map(v=>Buffer.from(JSON.stringify(v)).toString('base64url')).join('.')+'.fictional-signature';
  if(!guest)await page.addInitScript(({token,user})=>sessionStorage.setItem('sb-pdraombytacqqseueuvf-auth-token',JSON.stringify({access_token:token,refresh_token:'fictional-refresh',expires_at:4102444800,expires_in:3600,token_type:'bearer',user})),{token,user});
  await page.route('https://pdraombytacqqseueuvf.supabase.co/**',r=>r.abort('blockedbyclient'));
  await page.route('**/auth/v1/user',r=>r.fulfill({headers,json:user}));
  await page.route('**/rest/v1/rpc/**',async r=>{if(r.request().method()==='OPTIONS')return r.fulfill({headers,status:204});const name=new URL(r.request().url()).pathname.split('/').pop();try{return await r.fulfill({headers,json:name==='get_my_access'?fixtureAccess:name==='notification_center'?await command(r.request().postDataJSON().payload):name==='customer_account'?{displayName:'Fictional',locale:'en',preferences:{appearance:'light',city:'',emailNotifications:false,pushNotifications:false}}:name==='get_customer_appointment'?fixtureAppointment:null});}catch{return r.fulfill({headers,status:503,json:{message:'unavailable'}});}});
 }else{
  await page.route('**/auth/session',r=>r.fulfill({json:{access:guest?null:fixtureAccess}}));
  await page.route('**/api/notifications',async r=>{try{return await r.fulfill({json:{data:await command(r.request().postDataJSON())}});}catch{return r.fulfill({status:503,json:{error:'NOTIFICATION_UNAVAILABLE'}});}});
 }
}
test('notification inbox persists read/unread and mark-all state across reload',async({page},info)=>{
 const mobile=info.project.name==='mobile-preview';let read=false;
 await setup(page,mobile,async q=>{expect(q.expectedActorId).toBe(customerId);if(q.operation==='inbox')return {items:[{...item,read}],unread:read?0:1,nextOffset:null};if(q.operation==='read')read=q.read===true;else if(q.operation==='readAll')read=true;return {accepted:true};});
 await page.goto('/notifications');await expect(page.getByText('Appointment confirmed',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Mark as read',exact:true}).click();await expect(page.getByRole('button',{name:'Mark as unread',exact:true})).toBeVisible();await page.reload();await expect(page.getByRole('button',{name:'Mark as unread',exact:true})).toBeVisible();await page.getByRole('button',{name:'Mark as unread',exact:true}).click();await page.getByRole('button',{name:'Mark all as read',exact:true}).click();await expect(page.getByRole('button',{name:'Mark all as read',exact:true})).toBeDisabled();
});
test('notification inbox handles empty, offline failure and retry without fabricated rows',async({page},info)=>{
 let fail=false;await setup(page,info.project.name==='mobile-preview',async()=>{if(fail)throw Error('offline');return {items:[],unread:0,nextOffset:null};});await page.goto('/notifications');await expect(page.getByText('No notifications yet.',{exact:true})).toBeVisible();fail=true;await page.getByRole('button',{name:'Try again',exact:true}).click();await expect(page.getByText('Notifications could not be loaded.',{exact:true})).toBeVisible();fail=false;await page.getByRole('button',{name:'Try again',exact:true}).first().click();await expect(page.getByText('No notifications yet.',{exact:true})).toBeVisible();
});
test('notification guest keeps the safe sign-in destination',async({page},info)=>{await setup(page,info.project.name==='mobile-preview',async()=>{throw Error('Guest must never read inbox');},true);await page.goto('/notifications');await page.getByRole('link',{name:'Sign in to view notifications',exact:true}).click();await expect(page).toHaveURL(/\/login\?next=%2Fnotifications$/);});
test('notification pagination is bounded and localized themes remain accessible on narrow screens',async({page},info)=>{
 const offsets:number[]=[];await setup(page,info.project.name==='mobile-preview',async q=>{if(q.operation==='inbox'){const offset=Number(q.offset??0);offsets.push(offset);return {items:offset===0?[item]:[],unread:1,nextOffset:offset===0?20:null};}return {accepted:true};});await page.goto('/notifications');await page.getByRole('button',{name:'Next',exact:true}).click();await expect(page.getByText('No notifications yet.',{exact:true})).toBeVisible();expect(offsets).toContain(20);await page.getByRole('button',{name:'Previous',exact:true}).click();await expect(page.getByText('Appointment confirmed',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Language',exact:true}).click();await expect(page.getByText('Επιβεβαίωση ραντεβού',{exact:true})).toBeVisible();await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);await page.getByRole('button',{name:'Σκοτεινή',exact:true}).click();const results=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(results.violations).toEqual([]);await page.screenshot({path:`.artifacts/stage14-${info.project.name}-inbox.png`,fullPage:true});
});
