import {expect,test} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {fixtureProfessionalBusiness} from './customer-booking-fixture';
import {customerId,fixtureRecovery,fixtureAccess,fixtureAppointment,fixtureBusiness,fixtureConfirmation,fixtureDate,fixtureInventory,fixtureOffer,fixtureOption} from './customer-booking-fixture';
test.beforeEach(async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-02T00:00:00Z'));
 await page.route('**/api/marketplace?profile=**',r=>r.fulfill({json:{policy:fixtureInventory.policy,branches:[]}}));
 // Keep booking-error assertions scoped to their intended boundary as profiles
 // acquire independent reviews and authenticated favorite-status reads.
 await page.route('**/api/customer-account?**',r=>r.fulfill({json:{data:{average:null,count:0,reviews:[],nextOffset:null}}}));
 await page.route('**/api/customer-account',r=>r.fulfill({json:{data:r.request().postDataJSON().operation==='favoriteStatus'?{saved:false}:{displayName:fixtureAccess.profile.displayName,locale:'en',preferences:{appearance:'light',city:'',emailNotifications:false,pushNotifications:false}}}}));
});
test('professional photos appear in the public team and booking choices without creating a reservation',async({page})=>{
 let writes=0;await page.route('**/auth/session',r=>r.fulfill({json:{access:null}}));
 await page.route('**/api/business-media/professional/**',r=>{const url=new URL(r.request().url());expect(url.pathname).toBe(`/api/business-media/professional/${fixtureBusiness.id}/${fixtureOption.staffId}`);expect(url.searchParams.get('slug')).toBe(fixtureBusiness.slug);return r.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWMwCavAihiGlgQAIz9AgbRcu3sAAAAASUVORK5CYII=','base64')});});
 await page.route('**/api/customer-booking',r=>{const body=r.request().postDataJSON();if(body.operation==='submit')writes++;return r.fulfill({json:{data:body.operation==='profile'?fixtureProfessionalBusiness:body.operation==='inventory'?fixtureInventory:body.operation==='search'?{offers:[],nextCursor:null}:null}});});
 await page.goto(`/book/${fixtureBusiness.slug}`);await page.getByLabel('Service',{exact:true}).selectOption(fixtureOption.serviceId);
 const images=page.getByRole('img',{name:fixtureOption.staffName,exact:true});await expect(images).toHaveCount(2);for(const image of await images.all())await expect.poll(()=>image.evaluate(node=>(node as HTMLImageElement).complete&&(node as HTMLImageElement).naturalWidth>0)).toBe(true);expect(writes).toBe(0);
});
test('public booking uses real-shaped paginated offers, explicit review and exact-key recovery after refresh',async({page})=>{
 let uncertain=true;const mutations:unknown[]=[];let pages=0;
 await page.route('**/auth/session',route=>route.fulfill({json:{access:fixtureAccess}}));
 await page.route('**/api/customer-booking',async route=>{
  const body=route.request().postDataJSON();let data:unknown=null;
  if(body.operation==='profile')data=fixtureBusiness;
  if(body.operation==='inventory')data=fixtureInventory;
  if(body.operation==='recovery')data=fixtureRecovery;
  if(body.operation==='search'){pages++;data={offers:body.query.cursor?[fixtureOffer]:[],nextCursor:body.query.cursor?null:'second-page'};}
  if(body.operation==='appointments')data={appointments:[fixtureAppointment],nextOffset:null};
  if(body.operation==='submit'){mutations.push(body.intent);if(uncertain){uncertain=false;return route.abort('failed');}data=fixtureConfirmation;}
  return route.fulfill({json:{data}});
 });
 await page.goto(`/book/${fixtureBusiness.slug}`);await page.getByLabel('Service',{exact:true}).selectOption(fixtureOption.serviceId);await page.getByLabel('Appointment date (Cyprus)',{exact:true}).fill(fixtureDate);
 await page.getByRole('group',{name:'Time · Europe/Nicosia'}).getByRole('button').first().click();expect(mutations).toEqual([]);
 await page.getByRole('button',{name:'Review appointment',exact:true}).click();await expect(page.getByRole('region',{name:'Review appointment'})).toContainText('Payment at the venue');expect(mutations).toEqual([]);expect(pages).toBeGreaterThanOrEqual(2);
 await page.getByRole('button',{name:'Confirm booking',exact:true}).click();await page.getByRole('button',{name:'Recover saved request',exact:true}).waitFor();await page.reload();await page.getByRole('button',{name:'Recover saved request',exact:true}).click();await page.waitForURL(/\/appointment\//);await expect(page.getByText(fixtureConfirmation.reference,{exact:false})).toBeVisible();await expect(page.getByText('No payment collected',{exact:true})).toBeVisible();await expect(page.locator('.receipt-printer')).toHaveAttribute('data-phase','printed');expect(await page.locator('.receipt-printer').evaluate(node=>node.getAnimations({subtree:true}).filter(animation=>animation.playState==='running').length)).toBe(0);expect(mutations).toHaveLength(2);expect(mutations[0]).toEqual(mutations[1]);
 // Track only listeners installed by tear, then navigate while its animation is paused.
 await page.evaluate(()=>{
  const add=EventTarget.prototype.addEventListener,remove=EventTarget.prototype.removeEventListener;let capture=true;
  const pending:{target:EventTarget;type:string;listener:EventListenerOrEventListenerObject|null}[]=[];
  EventTarget.prototype.addEventListener=function(type,listener,options){if(capture&&['visibilitychange','change'].includes(type))pending.push({target:this,type,listener});return add.call(this,type,listener,options);};
  EventTarget.prototype.removeEventListener=function(type,listener,options){const index=pending.findIndex(item=>item.target===this&&item.type===type&&item.listener===listener);if(index>=0)pending.splice(index,1);return remove.call(this,type,listener,options);};
  Object.assign(window,{receiptProbe:{stop:()=>{capture=false;},count:()=>pending.length,restore:()=>{EventTarget.prototype.addEventListener=add;EventTarget.prototype.removeEventListener=remove;}}});
 });
 await page.getByRole('button',{name:'Tear off confirmation',exact:true}).click();
 await page.evaluate(()=>{(window as unknown as {receiptProbe:{stop:()=>void}}).receiptProbe.stop();document.getAnimations().forEach(animation=>animation.pause());});
 await expect(page.locator('.receipt-printer')).toHaveAttribute('data-phase','torn');
 await page.getByRole('link',{name:'Back to Home',exact:true}).click();await expect(page.locator('.receipt-printer')).toHaveCount(0);
 expect(await page.evaluate(()=>{const probe=(window as unknown as {receiptProbe:{count:()=>number;restore:()=>void}}).receiptProbe;const pending=probe.count();probe.restore();return pending;})).toBe(0);expect(await page.evaluate(()=>document.getAnimations().length)).toBe(0);expect(mutations).toHaveLength(2);
 await page.goBack();await page.reload();await expect(page.locator('.receipt-printer')).toHaveCount(0);expect(mutations).toHaveLength(2);await expect(page.getByText('Fictional provider',{exact:false})).toBeVisible();await expect(page.getByRole('heading',{name:'Booking confirmed',exact:true})).toBeVisible();
 const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download calendar event',exact:true}).click()]);const calendar=await readFile((await download.path())!,'utf8');expect(calendar).toContain('DTSTART:20261210T100000Z');expect(calendar).not.toContain('ATTENDEE');
});
test('failed availability has a retry and Greek dark mobile booking preserves layout',async({page})=>{
 let fail=true;
 await page.route('**/auth/session',route=>route.fulfill({status:401,json:{access:null}}));
 await page.route('**/api/customer-booking',route=>{const body=route.request().postDataJSON();if(body.operation==='profile')return route.fulfill({json:{data:fixtureBusiness}});if(body.operation==='inventory')return route.fulfill({json:{data:fixtureInventory}});return fail?route.abort('failed'):route.fulfill({json:{data:{offers:[],nextCursor:null}}});});
 await page.goto(`/book/${fixtureBusiness.slug}`);await page.getByLabel('Service',{exact:true}).selectOption(fixtureOption.serviceId);await expect(page.getByRole('main').getByRole('alert')).toBeVisible();fail=false;await page.getByRole('button',{name:'Refresh availability',exact:true}).click();await expect(page.getByText('No available times for this date. Choose another date or member of staff.',{exact:true})).toBeVisible();
 await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'Language',exact:true}).click();await page.getByRole('button',{name:'Σκοτεινή',exact:true}).click();await expect(page.getByLabel('Υπηρεσία',{exact:true})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1)).toBe(false);
});
test('two browser tabs cannot overwrite an uncertain booking envelope',async({page,context})=>{
 let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve;});const mutations:unknown[]=[];
 await context.route('**/auth/session',route=>route.fulfill({json:{access:fixtureAccess}}));
 await context.route('**/api/customer-booking',async route=>{const body=route.request().postDataJSON();if(body.operation==='submit'){mutations.push(body.intent);await gate;return route.abort('failed');}const data=body.operation==='profile'?fixtureBusiness:body.operation==='inventory'?fixtureInventory:body.operation==='recovery'?fixtureRecovery:{offers:[fixtureOffer],nextCursor:null};return route.fulfill({json:{data}});});
 const other=await context.newPage();
 for(const tab of [page,other]){await tab.goto(`/book/${fixtureBusiness.slug}`);await tab.getByLabel('Service',{exact:true}).selectOption(fixtureOption.serviceId);await tab.getByLabel('Appointment date (Cyprus)',{exact:true}).fill(fixtureDate);await tab.getByRole('group',{name:'Time · Europe/Nicosia'}).getByRole('button').first().click();await tab.getByRole('button',{name:'Review appointment',exact:true}).click();}
 await page.getByRole('button',{name:'Confirm booking',exact:true}).click();await expect.poll(()=>mutations.length).toBe(1);await other.getByRole('button',{name:'Confirm booking',exact:true}).click();release();await expect(page.getByRole('button',{name:'Recover saved request',exact:true})).toBeVisible();await expect(other.getByRole('button',{name:'Recover saved request',exact:true})).toBeVisible();expect(mutations).toHaveLength(1);
 expect(await other.evaluate(()=>Object.keys(localStorage).filter(key=>key.startsWith('rantelio.booking.v1.')).length)).toBe(1);
});
test('rescheduling cannot submit an old offer while another date fails to load',async({page})=>{
 let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve;});let mutations=0;let failDetails:'network'|'revoked'|null=null;
 await page.route('**/auth/session',route=>route.fulfill({status:failDetails==='revoked'?401:200,json:{access:failDetails==='revoked'?null:fixtureAccess}}));
 await page.route('**/api/customer-booking',async route=>{const body=route.request().postDataJSON();if(body.operation==='submit')mutations++;if(body.operation==='appointments'&&failDetails==='network')return route.abort('failed');if(body.operation==='appointments'&&failDetails==='revoked')return route.fulfill({status:401,json:{error:'UNAUTHENTICATED'}});if(body.operation==='rescheduleSearch'&&body.query.dateFrom!==fixtureDate){await gate;return route.abort('failed');}return route.fulfill({json:{data:body.operation==='appointments'?{appointments:[fixtureAppointment],nextOffset:null}:{offers:[fixtureOffer],nextCursor:null}}});});
 await page.goto(`/appointment/${fixtureAppointment.id}`);await page.getByRole('button',{name:'Reschedule appointment',exact:true}).click();const replacement=page.getByRole('region',{name:'Replacement appointment'});await replacement.getByRole('button',{name:/GMT/}).first().click();await expect(page.getByRole('button',{name:'Confirm reschedule',exact:true})).toBeEnabled();await page.getByLabel('Appointment date (Cyprus)',{exact:true}).fill(new Date(Date.parse(`${fixtureDate}T12:00:00Z`)+86400000).toISOString().slice(0,10));await expect(replacement.getByRole('button',{name:/GMT/})).toHaveCount(0);await expect(page.getByRole('button',{name:'Confirm reschedule',exact:true})).toBeDisabled();release();await expect(page.getByRole('main').getByRole('alert')).toBeVisible();await expect(page.getByRole('button',{name:'Confirm reschedule',exact:true})).toBeDisabled();expect(mutations).toBe(0);failDetails='network';await page.getByRole('button',{name:'Refresh appointments',exact:true}).click();await expect(page.getByText(fixtureAppointment.reference,{exact:false})).toBeVisible();await expect(page.getByRole('main').getByRole('alert')).toBeVisible();failDetails='revoked';await page.getByRole('button',{name:'Refresh appointments',exact:true}).click();await expect(page.getByText(fixtureAppointment.reference,{exact:false})).toHaveCount(0);await expect(page.getByLabel('Email address',{exact:true})).toBeVisible();
});
for(const kind of ['corrupt','conflict'] as const){
 test(`explicit ${kind} recovery restores web booking without submitting or replacing unresolved work`,async({page})=>{
  let token:string|null=null;let conflict=true;const writes:Record<string,unknown>[]=[];const requests:string[]=[];const key=`rantelio.booking.v1.${customerId}`;
  const saved={operation:'create',payload:{serviceId:fixtureOption.serviceId,locationId:fixtureOption.locationId,staffId:null,startsAt:fixtureOffer.startsAt,expectedPriceCents:1500,idempotencyKey:'saved-recovery-fixture',expectedActorId:customerId,source:'web'}};
  const raw=kind==='corrupt'?'unreadable-access_token=never-upload-envelope':JSON.stringify(saved);
  const fresh={...fixtureAppointment,id:'70000000-0000-4000-8000-000000000098',reference:'80000000-0000-4000-8000-000000000098'};
  await page.route('**/auth/session',route=>route.fulfill({json:{access:fixtureAccess}}));
  await page.route('**/api/customer-booking',route=>{
   const body=route.request().postDataJSON();requests.push(route.request().postData()??'');let data:unknown=null;
   if(body.operation==='profile')data=fixtureBusiness;if(body.operation==='inventory')data=fixtureInventory;if(body.operation==='search')data={offers:[fixtureOffer],nextCursor:null};
   if(body.operation==='appointments')data={appointments:[body.query.id===fresh.id?fresh:fixtureAppointment],nextOffset:null};
   if(body.operation==='recovery'){
    if(body.query.mode==='settle')token='90000000-0000-4000-8000-000000000001';
    data={...fixtureRecovery,token,state:kind==='conflict'&&body.query.identity?'recorded':body.query.mode==='settle'?'settled':'unknown',appointment:kind==='conflict'&&body.query.identity?fixtureAppointment:null,recent:body.query.mode==='settle'?{appointments:[fixtureAppointment],nextOffset:null}:null};
   }
   if(body.operation==='submit'){writes.push(body.intent);if(kind==='conflict'&&conflict){conflict=false;return route.fulfill({status:409,json:{error:'IDEMPOTENCY_CONFLICT'}});}data={...fixtureConfirmation,id:fresh.id,reference:fresh.reference};}
   return route.fulfill({json:{data}});
  });
  await page.goto('/appointments');await page.evaluate(({key,raw})=>localStorage.setItem(key,raw),{key,raw});await page.reload();
  if(kind==='conflict'){await page.getByRole('button',{name:'Recover saved request',exact:true}).click();await expect(page.getByText('This request key conflicts with an existing result or has been retired. Inspect the result before clearing this record.',{exact:true})).toBeVisible();}
  await expect(page.getByRole('button',{name:'Recover saved request',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Acknowledge outcome and clear saved request',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Inspect saved request',exact:true}).click();
  if(kind==='corrupt'){await page.getByRole('button',{name:'Stop older requests and reconcile',exact:true}).click();expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe(raw);await page.getByRole('button',{name:'Confirm stop and reconcile',exact:true}).click();}
  await expect(page.getByRole('button',{name:'Acknowledge outcome and clear saved request',exact:true})).toBeVisible();expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe(raw);expect(writes).toHaveLength(kind==='conflict'?1:0);
  await page.getByRole('button',{name:'Acknowledge outcome and clear saved request',exact:true}).click();await expect.poll(()=>page.evaluate(key=>localStorage.getItem(key),key)).toBeNull();
  await page.goto(`/book/${fixtureBusiness.slug}`);await page.getByLabel('Service',{exact:true}).selectOption(fixtureOption.serviceId);await page.getByLabel('Appointment date (Cyprus)',{exact:true}).fill(fixtureDate);await page.getByRole('group',{name:'Time · Europe/Nicosia'}).getByRole('button').first().click();await page.getByRole('button',{name:'Review appointment',exact:true}).click();await page.getByRole('button',{name:'Confirm booking',exact:true}).click();await page.waitForURL(new RegExp(`/appointment/${fresh.id}`));
  expect(writes).toHaveLength(kind==='conflict'?2:1);expect(requests.join('')).not.toContain('never-upload-envelope');expect((writes.at(-1) as {payload:{expectedRecoveryToken:string|null}}).payload.expectedRecoveryToken).toBe(token);
 });
}

for(const mode of ['normal','reduced','unsupported','stalled','blur','render-failure'] as const)test(`receipt design and integrity: ${mode}`,async({page})=>{
 let writes=0;
 if(mode==='render-failure')await page.addInitScript(()=>{const match=window.matchMedia;window.matchMedia=query=>{if(query==='(prefers-reduced-motion: reduce)')throw Error('Settings unavailable');return match.call(window,query);};});
 if(mode==='reduced')await page.emulateMedia({reducedMotion:'reduce'});
 if(mode==='unsupported'||mode==='stalled')await page.addInitScript(mode=>{
  const animate=Element.prototype.animate;
  Element.prototype.animate=function(...args:Parameters<typeof animate>){if(this.closest('.receipt-printer')){if(mode==='unsupported')throw Error('Animation unavailable');const animation=animate.apply(this,args);animation.pause();return animation;}return animate.apply(this,args);};
 },mode);
 await page.route('**/auth/session',r=>r.fulfill({json:{access:fixtureAccess}}));
 await page.route('**/api/customer-booking',r=>{const q=r.request().postDataJSON();if(q.operation==='submit')writes++;return r.fulfill({json:{data:q.operation==='profile'?fixtureBusiness:q.operation==='inventory'?fixtureInventory:q.operation==='search'?{offers:[fixtureOffer],nextCursor:null}:q.operation==='submit'?fixtureConfirmation:q.operation==='appointments'?{appointments:[fixtureAppointment],nextOffset:null}:fixtureRecovery}});});
 await page.goto(`/book/${fixtureBusiness.slug}`);await page.getByLabel('Service',{exact:true}).selectOption(fixtureOption.serviceId);await page.getByLabel('Appointment date (Cyprus)',{exact:true}).fill(fixtureDate);await page.getByRole('group',{name:/^Time .*Europe\/Nicosia$/}).getByRole('button').first().click();await page.getByRole('button',{name:'Review appointment',exact:true}).click();await page.getByRole('button',{name:'Confirm booking',exact:true}).click();await page.waitForURL(/\/appointment\//);
 if(mode==='blur'){await expect(page.locator('.receipt-printer')).toHaveAttribute('data-phase','printing');await page.evaluate(()=>window.dispatchEvent(new Event('blur')));}
 await expect(page.getByText('No payment collected',{exact:true})).toBeVisible();expect(writes).toBe(1);
 if(mode==='unsupported'||mode==='stalled'||mode==='render-failure'){await expect(page.locator('.receipt-printer')).toHaveCount(0);await expect(page.locator('.confirmation-paper')).toContainText(fixtureAppointment.reference);}
 else{
  const printer=page.locator('.receipt-printer');await expect(printer).toHaveAttribute('data-phase','printed');await expect(printer).toContainText(fixtureAppointment.businessName);await expect(printer).toContainText(fixtureAppointment.staffName);await expect(printer).toContainText(fixtureAppointment.serviceName);await expect(printer).toContainText('\u20ac15.00');
  if(mode==='normal'){
   await printer.screenshot({path:'docs/evidence/receipt-printer/web-desktop-fixture.png'});
   await page.setViewportSize({width:390,height:844});await printer.screenshot({path:'docs/evidence/receipt-printer/web-narrow-fixture.png'});
   await page.getByRole('button',{name:'Language',exact:true}).click();await page.getByRole('button',{name:'\u03a3\u03ba\u03bf\u03c4\u03b5\u03b9\u03bd\u03ae',exact:true}).click();await page.setViewportSize({width:320,height:1100});await printer.screenshot({path:'docs/evidence/receipt-printer/web-greek-dark-320-fixture.png'});
   const sheet=printer.getByRole('article');await sheet.scrollIntoViewIfNeeded();const box=(await sheet.boundingBox())!;await page.mouse.move(box.x+box.width/2,box.y+55);await page.mouse.down();await page.mouse.move(box.x+box.width/2+12,box.y+145,{steps:10});await page.mouse.up();
  }else await page.getByRole('button',{name:'Tear off confirmation',exact:true}).click();
  await expect(printer).toHaveAttribute('data-phase','torn');expect(await printer.evaluate(node=>node.getAnimations({subtree:true}).filter(a=>a.playState==='running').length)).toBe(0);expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);
 }
 expect(writes).toBe(1);
});
