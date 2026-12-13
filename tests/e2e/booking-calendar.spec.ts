import AxeBuilder from '@axe-core/playwright';
import {test,expect} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
import {fixtureBusiness as b,fixtureOption as o,fixtureInventory,fixtureOffer} from './customer-booking-fixture';
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, apikey, x-client-info, content-type','access-control-allow-methods':'GET, POST, OPTIONS'};
test('calendar uses minimal authoritative day states, clears selected time and preserves review-only continuation',async({page})=>{
 await page.clock.setFixedTime(new Date('2026-12-02T00:00:00Z'));let stale=false;const calls:string[]=[];const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://pdraombytacqqseueuvf.supabase.co/**',r=>r.abort('blockedbyclient'));
 await page.route('**/rest/v1/rpc/**',r=>{if(r.request().method()==='OPTIONS')return r.fulfill({headers,status:204});const name=new URL(r.request().url()).pathname.split('/').pop()!;const filters=r.request().postDataJSON().filters;calls.push(name);let data:unknown=null;
  if(name==='get_public_business')data=b;
  if(name==='get_booking_inventory')data=fixtureInventory;
  if(name==='get_availability_days')data={serverNow:fixtureInventory.serverNow,timezone:'Europe/Nicosia',days:Array.from({length:(Date.parse(filters.dateTo)-Date.parse(filters.dateFrom))/86400000+1},(_,i)=>{const date=new Date(Date.parse(filters.dateFrom)+i*86400000).toISOString().slice(0,10);return {date,state:['2026-12-10','2026-12-15'].includes(date)?'available':date==='2026-12-11'?'fully_booked':date==='2026-12-12'?'closed':date==='2026-12-14'?'unknown':'unavailable'};})};
  if(name==='search_available_appointments')data={offers:!stale&&['2026-12-10','2026-12-15'].includes(filters.dateFrom)?[{...fixtureOffer,startsAt:`${filters.dateFrom}T10:00:00Z`,endsAt:`${filters.dateFrom}T10:30:00Z`,localStart:`${filters.dateFrom}T12:00`}]:[],nextCursor:null};
  return r.fulfill({headers,json:data});
 });
 await mkdir('docs/evidence/d011-calendar',{recursive:true});
 await page.goto(`/booking/${b.slug}/service?preview=live&serviceId=${o.serviceId}&locationId=${o.locationId}&date=2026-12-10`);
 await expect(page.getByTestId('calendar-day-2026-12-10')).toBeEnabled();
 for(const [date,state] of [['11','Fully booked'],['12','Closed'],['13','No matching availability'],['14','Not checked yet'],['01','Outside booking dates']]){const button=page.getByTestId(`calendar-day-2026-12-${date}`);await expect(button).toBeDisabled();await expect(button).toHaveAttribute('aria-label',new RegExp(state!));}
 const accessibility=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(accessibility.violations).toEqual([]);
 await page.screenshot({path:'docs/evidence/d011-calendar/live-shaped-summary-fixture.png'});
 await page.getByRole('radio',{name:'12:00',exact:true}).click();await expect(page.getByRole('button',{name:'Review appointment',exact:true})).toBeEnabled();
 await page.screenshot({path:'docs/evidence/d011-calendar/selected-offer-fixture.png'});
 await page.getByTestId('calendar-day-2026-12-15').click();await expect(page.getByRole('button',{name:'Review appointment',exact:true})).toBeDisabled();
 await page.getByRole('radio',{name:'12:00',exact:true}).click();stale=true;await page.getByRole('button',{name:'Refresh availability',exact:true}).click();await expect(page.getByRole('button',{name:'Review appointment',exact:true})).toBeDisabled();
 expect(calls).not.toContain('create_booking');expect(errors).toEqual([]);
});
test('native demo calendar shows semantic states and survives Greek dark narrow layout',async({page})=>{
 await page.route('https://pdraombytacqqseueuvf.supabase.co/**',r=>r.abort('blockedbyclient'));
 await mkdir('docs/evidence/d011-calendar',{recursive:true});
 await page.goto('/booking/forma/service?preview=synthetic');await page.getByRole('radio',{name:/Haircut/}).click();await page.getByRole('link',{name:'Continue',exact:true}).click();await page.getByRole('radio',{name:/Any qualified professional/}).click();await page.getByRole('link',{name:'Continue',exact:true}).click();
 await expect(page.getByTestId('calendar-day-2026-12-06')).toHaveAttribute('aria-label',/Fully booked/);await expect(page.getByTestId('calendar-day-2026-12-07')).toHaveAttribute('aria-label',/Closed/);
 await page.getByTestId('calendar-day-2026-12-02').click();await page.getByRole('radio',{name:'10:00',exact:true}).click();
 await page.screenshot({path:'docs/evidence/d011-calendar/synthetic-calendar-selected.png'});
 await page.getByTestId('calendar-day-2026-12-03').click();await expect(page.getByRole('button',{name:'Review appointment',exact:true})).toBeDisabled();
 // Preferences stay in their existing Profile header; the booking header remains compact.
 await page.goBack();await page.getByRole('button',{name:'Language',exact:true}).click();await page.getByRole('button',{name:'Σκοτεινή',exact:true}).click();
 await page.getByRole('link',{name:'\u03a3\u03c5\u03bd\u03ad\u03c7\u03b5\u03b9\u03b1',exact:true}).click();await page.setViewportSize({width:320,height:900});await expect(page.getByRole('heading',{name:'Επιλογή ημέρας και ώρας',exact:true})).toBeVisible();
 await page.screenshot({path:'docs/evidence/d011-calendar/synthetic-greek-dark-small.png'});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});
