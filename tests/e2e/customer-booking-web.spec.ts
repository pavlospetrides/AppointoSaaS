import {expect,test} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {fixtureAccess,fixtureAppointment,fixtureBusiness,fixtureConfirmation,fixtureDate,fixtureInventory,fixtureOffer,fixtureOption} from './customer-booking-fixture';
test.beforeEach(async({page})=>{await page.clock.setFixedTime(new Date('2026-12-02T00:00:00Z'));});
test('public booking uses real-shaped paginated offers, explicit review and exact-key recovery after refresh',async({page})=>{
 let uncertain=true;const mutations:unknown[]=[];let pages=0;
 await page.route('**/auth/session',route=>route.fulfill({json:{access:fixtureAccess}}));
 await page.route('**/api/customer-booking',async route=>{
  const body=route.request().postDataJSON();let data:unknown=null;
  if(body.operation==='profile')data=fixtureBusiness;
  if(body.operation==='inventory')data=fixtureInventory;
  if(body.operation==='search'){pages++;data={offers:body.query.cursor?[fixtureOffer]:[],nextCursor:body.query.cursor?null:'second-page'};}
  if(body.operation==='appointments')data={appointments:[fixtureAppointment],nextOffset:null};
  if(body.operation==='submit'){mutations.push(body.intent);if(uncertain){uncertain=false;return route.abort('failed');}data=fixtureConfirmation;}
  return route.fulfill({json:{data}});
 });
 await page.goto(`/book/${fixtureBusiness.slug}`);await page.getByLabel('Service',{exact:true}).selectOption(fixtureOption.serviceId);await page.getByLabel('Appointment date (Cyprus)',{exact:true}).fill(fixtureDate);
 await page.getByRole('group',{name:'Time · Europe/Nicosia'}).getByRole('button').first().click();expect(mutations).toEqual([]);
 await page.getByRole('button',{name:'Review appointment',exact:true}).click();await expect(page.getByRole('region',{name:'Review appointment'})).toContainText('Payment at the venue');expect(mutations).toEqual([]);expect(pages).toBeGreaterThanOrEqual(2);
 await page.getByRole('button',{name:'Confirm booking',exact:true}).click();await page.getByRole('button',{name:'Recover saved request',exact:true}).waitFor();await page.reload();await page.getByRole('button',{name:'Recover saved request',exact:true}).click();await page.waitForURL(/\/appointment\//);await expect(page.getByText(fixtureConfirmation.reference,{exact:false})).toBeVisible();expect(mutations).toHaveLength(2);expect(mutations[0]).toEqual(mutations[1]);
 await page.reload();expect(mutations).toHaveLength(2);await expect(page.getByText('Fictional provider',{exact:false})).toBeVisible();await expect(page.getByRole('heading',{name:'Booking confirmed',exact:true})).toBeVisible();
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
 await context.route('**/api/customer-booking',async route=>{const body=route.request().postDataJSON();if(body.operation==='submit'){mutations.push(body.intent);await gate;return route.abort('failed');}const data=body.operation==='profile'?fixtureBusiness:body.operation==='inventory'?fixtureInventory:{offers:[fixtureOffer],nextCursor:null};return route.fulfill({json:{data}});});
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
