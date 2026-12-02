import {expect,test} from '@playwright/test';
import {fixtureBusiness,fixtureDate,fixtureInventory,fixtureOffer} from './customer-booking-fixture';
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, apikey, x-client-info, content-type','access-control-allow-methods':'POST, OPTIONS'};
test.beforeEach(async({page})=>{await page.clock.setFixedTime(new Date('2026-12-02T00:00:00Z'));});
test('Expo guest booking paginates actual-shaped offers, distinguishes review from commitment, and retains selection at login',async({page})=>{
 let pages=0;let writes=0;
 await page.route('https://pdraombytacqqseueuvf.supabase.co/**',route=>route.abort('blockedbyclient'));
 await page.route('**/rest/v1/rpc/**',route=>{if(route.request().method()==='OPTIONS')return route.fulfill({headers,status:204});const name=new URL(route.request().url()).pathname.split('/').pop();const body=route.request().postDataJSON();let data:unknown=null;
  if(name==='get_public_business')data=fixtureBusiness;
  if(name==='get_booking_inventory')data=fixtureInventory;
  if(name==='search_available_appointments'){pages++;data={offers:body.filters.cursor?[fixtureOffer]:[],nextCursor:body.filters.cursor?null:'second-page'};}
  if(name==='create_booking')writes++;
  return route.fulfill({headers,json:data});
 });
 await page.goto(`/booking/${fixtureBusiness.slug}/service?preview=live`);await page.getByRole('radio',{name:/Fictional haircut/}).click();await page.getByLabel('Appointment date (Cyprus)',{exact:true}).fill(fixtureDate);await page.getByRole('button',{name:/GMT\+2/,exact:false}).first().click();expect(writes).toBe(0);await page.getByRole('button',{name:'Review appointment',exact:true}).click();await expect(page.getByText('Payment at the venue. No card details required.',{exact:true})).toBeVisible();expect(pages).toBeGreaterThanOrEqual(2);expect(writes).toBe(0);
 await page.getByRole('button',{name:'Sign in to continue to review',exact:true}).click();await page.waitForURL(/\/login\?next=/);const next=new URL(page.url()).searchParams.get('next')!;expect(next).toContain(`/booking/${fixtureBusiness.slug}/review`);expect(next).toContain('startsAt=');expect(writes).toBe(0);
});
