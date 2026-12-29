import {test,expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import {workflowHarness} from './workflow-harness';
import {fixtureAccess,fixtureBusiness as business,fixtureOption as option} from './customer-booking-fixture';
import {notificationCopy} from '@rantelio/api-client/feedback';
import {palettes} from '@rantelio/design-tokens';
async function fixture(page:Page){
 const html=await workflowHarness(),access={...fixtureAccess,memberships:[{businessId:business.id,businessName:business.name,role:'owner'}]};
 let fail=false,mismatch=false,offline=false,refreshes=0;
 const commands:unknown[]=[];
 const workspace={role:'owner',services:[],staff:[],locations:[{id:option.locationId,business_id:business.id,address:option.address,city:option.city,active:true}],staffServices:[],staffLocations:[],serviceLocations:[],locationHours:[] as {id:string;business_id:string;location_id:string;weekday:number;local_start:string;local_end:string}[],staffHours:[],closures:[],timeOff:[],settings:{lead_minutes:60,horizon_days:60,cancellation_cutoff_minutes:1440,slot_step_minutes:15,policy_version:1},members:[]};
 const categories=[{id:business.categoryId,slug:'hair',name:{en:'Hair',el:'Hair'}}];
 await page.route('**/auth/session',route=>{refreshes++;return route.fulfill({status:offline?503:200,json:offline?{error:'TEMPORARY_FAILURE'}:{access}});});
 await page.route('**/api/customer-account',route=>route.fulfill({json:{data:{displayName:'Fixture owner',locale:'en',preferences:{appearance:'light',city:'',emailNotifications:false,pushNotifications:false}}}}));
 await page.route('**/api/operations?**',route=>route.fulfill({json:{workspace,categories}}));
 await page.route('**/api/operations',route=>{
  const command=route.request().postDataJSON();commands.push(command);if(fail)return route.fulfill({status:503,json:{error:'TEMPORARY_FAILURE'}});
  if(!mismatch&&command.action==='hours')workspace.locationHours=command.intervals.map((row:{weekday:number;start:string;end:string},i:number)=>({id:`80000000-0000-4000-8000-${String(i).padStart(12,'0')}`,business_id:business.id,location_id:option.locationId,weekday:row.weekday,local_start:row.start+':00',local_end:row.end+':00'}));
  return route.fulfill({json:{ok:true,id:1}});
 });
 await page.route('**/business-hub*',route=>route.fulfill({contentType:'text/html',body:html}));
 await page.route(`**/dashboard/${business.id}/**`,route=>route.fulfill({contentType:'text/html',body:html}));
 await page.goto('/business-hub');
 return {commands,fail:()=>{fail=true;},mismatch:()=>{mismatch=true;},recover:()=>{fail=false;mismatch=false;},offline:()=>{offline=true;},refreshes:()=>refreshes};
}
test('existing hours edits save, return to settings and survive reload without entering onboarding',async({page})=>{
 const state=await fixture(page);await page.getByRole('link',{name:'Weekly schedules',exact:true}).click();await expect(page).not.toHaveURL(/onboarding/);
 await page.getByRole('button',{name:'Add interval: Monday',exact:true}).click();await page.getByRole('textbox').first().fill('10:00');await page.getByRole('button',{name:'Save changes',exact:true}).click();
 await expect(page).toHaveURL(/business-hub\?saved=schedules/);await expect(page.getByRole('status').filter({hasText:'Saved'})).toContainText('Saved');await expect(page.locator('.notification-toast.success')).toContainText('Opening hours updated');expect(state.commands).toHaveLength(1);
 await page.reload();await page.getByRole('link',{name:'Weekly schedules',exact:true}).click();await expect(page.getByRole('textbox').first()).toHaveValue('10:00');await expect(page.getByText('Save & continue',{exact:true})).toHaveCount(0);
});
for(const boundary of ['fail','mismatch'] as const)test(`failed or unconfirmed hours save retains edits: ${boundary}`,async({page})=>{
 const state=await fixture(page);state[boundary]();await page.getByRole('link',{name:'Weekly schedules',exact:true}).click();await page.getByRole('button',{name:'Add interval: Monday',exact:true}).click();await page.getByRole('textbox').first().fill('10:00');await page.getByRole('button',{name:'Save changes',exact:true}).click();
 await expect(page.getByRole('alert')).toBeVisible();await expect(page.getByRole('textbox').first()).toHaveValue('10:00');await expect(page).toHaveURL(/schedules/);expect(state.commands).toHaveLength(1);
 await expect(page.locator('.notification-toast.success')).toHaveCount(0);
});
for(const locale of ['en','el'] as const)for(const theme of ['light','dark'] as const)test(`accessible feedback ${locale}/${theme} dismisses after three seconds with reduced motion`,async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await fixture(page);if(locale==='el')await page.getByTestId('fixture-greek').click();if(theme==='dark')await page.getByTestId('fixture-dark').click();await page.getByTestId('fixture-confirmed').click();
 const toast=page.locator('.notification-toast.success');await expect(toast).toContainText(notificationCopy[locale].changesSaved);await expect(page.locator('.notification-host')).toHaveAttribute('aria-live','polite');await expect(toast).toHaveCSS('animation-name','none');await expect(page.locator('.notification-host')).toHaveCSS('pointer-events','none');await expect(toast).toHaveCSS('background-color',await page.evaluate(color=>{const el=document.createElement('span');el.style.color=color;document.body.appendChild(el);const value=getComputedStyle(el).color;el.remove();return value;},palettes[theme].surface));
 if(locale==='el'&&theme==='dark'){await page.setViewportSize({width:320,height:740});await toast.screenshot({path:'docs/evidence/feedback/el-dark-success.png'});}
 await expect(toast).toHaveCount(0,{timeout:4000});
});
test('failure retry retains values and only announces success after verified readback',async({page})=>{
 const state=await fixture(page);state.fail();await page.getByRole('link',{name:'Weekly schedules',exact:true}).click();await page.getByRole('button',{name:'Add interval: Monday',exact:true}).click();await page.getByRole('textbox').first().fill('10:00');await page.getByRole('button',{name:'Save changes',exact:true}).click();await expect(page.locator('.notification-toast.error')).toBeVisible();await expect(page.getByRole('textbox').first()).toHaveValue('10:00');state.recover();await page.locator('.notification-toast.error').getByRole('button',{name:'Retry',exact:true}).click();await expect(page.locator('.notification-toast.success')).toContainText('Opening hours updated');expect(state.commands).toHaveLength(2);
});
test('transient session refresh preserves the business editor and never changes mode or destination',async({page})=>{
 const state=await fixture(page);await page.getByRole('link',{name:'Weekly schedules',exact:true}).click();await page.getByRole('button',{name:'Add interval: Monday',exact:true}).click();const count=state.refreshes();state.offline();await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await expect.poll(state.refreshes).toBeGreaterThan(count);await expect(page.getByRole('button',{name:'Save changes',exact:true})).toBeVisible();await expect(page).toHaveURL(/schedules/);expect(await page.evaluate(actor=>localStorage.getItem(`rantelio.mode:${actor}`),fixtureAccess.profile.id)).toBe('business');expect(state.commands).toHaveLength(0);
});


test('professional avatars display approved pixels, refresh replacements and fall back after deletion',async({page})=>{
 let missing=false,reads=0;
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0AAAAABJRU5ErkJggg==','base64');
 await page.route('**/api/business-media/professional/**',route=>{reads++;return missing?route.fulfill({status:404}):route.fulfill({contentType:'image/png',headers:{'Cache-Control':'private, no-store'},body:png});});
 await fixture(page);
 const image=page.getByRole('img',{name:'Fixture professional'});await expect(image).toBeVisible();await expect(image).toHaveJSProperty('naturalWidth',1);
 const first=reads;await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await expect.poll(()=>reads).toBeGreaterThan(first);await expect(image).toHaveJSProperty('naturalWidth',1);
 missing=true;await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await expect(image).toHaveCount(0);await expect(page.getByLabel('Fixture professional',{exact:true})).toHaveText('Fp');
 missing=false;await page.reload();await expect(image).toHaveJSProperty('naturalWidth',1);
});
