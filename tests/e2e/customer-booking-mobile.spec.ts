import {expect,test} from '@playwright/test';
import {customerId,fixtureAccess,fixtureAppointment,fixtureConfirmation,fixtureBusiness,fixtureDate,fixtureInventory,fixtureOffer,fixtureRecovery} from './customer-booking-fixture';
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
test('Expo explicitly settles corrupted storage and then creates only the freshly confirmed intent',async({page})=>{
 const user={id:customerId,aud:'authenticated',role:'authenticated',email:'fictional@rantelio.invalid',email_confirmed_at:'2026-12-01T00:00:00Z',app_metadata:{},user_metadata:{}};
 const token=[{alg:'HS256',typ:'JWT'},{sub:customerId,exp:4102444800,role:'authenticated'}].map(value=>Buffer.from(JSON.stringify(value)).toString('base64url')).join('.')+'.fictional-signature';
 await page.addInitScript(({token,user})=>sessionStorage.setItem('sb-pdraombytacqqseueuvf-auth-token',JSON.stringify({access_token:token,refresh_token:'fictional-refresh',expires_at:4102444800,expires_in:3600,token_type:'bearer',user})),{token,user});
 let fence:string|null=null;const writes:Record<string,unknown>[]=[];const requests:string[]=[];const cors={...headers,'access-control-allow-methods':'GET, POST, OPTIONS'};const fresh={...fixtureAppointment,id:'70000000-0000-4000-8000-000000000098',reference:'80000000-0000-4000-8000-000000000098',source:'mobile'};
 await page.route('https://pdraombytacqqseueuvf.supabase.co/**',route=>route.abort('blockedbyclient'));
 await page.route('**/auth/v1/user',route=>route.fulfill({headers:cors,json:user}));
 await page.route('**/rest/v1/rpc/**',route=>{if(route.request().method()==='OPTIONS')return route.fulfill({headers:cors,status:204});const name=new URL(route.request().url()).pathname.split('/').pop();const body=route.request().postDataJSON();requests.push(route.request().postData()??'');let data:unknown=null;
  if(name==='get_my_access')data=fixtureAccess;if(name==='get_public_business')data=fixtureBusiness;if(name==='get_booking_inventory')data=fixtureInventory;if(name==='search_available_appointments')data={offers:[fixtureOffer],nextCursor:null};if(name==='get_customer_appointments')data={appointments:[body.filters.id===fresh.id?fresh:fixtureAppointment],nextOffset:null};
  if(name==='reconcile_booking_recovery'){if(body.payload.mode==='settle')fence='90000000-0000-4000-8000-000000000001';data={...fixtureRecovery,token:fence,state:body.payload.mode==='settle'?'settled':'unknown',recent:body.payload.mode==='settle'?{appointments:[fixtureAppointment],nextOffset:null}:null};}
  if(name==='create_booking'){writes.push(body.payload);data={...fixtureConfirmation,id:fresh.id,reference:fresh.reference,source:'mobile'};}return route.fulfill({headers:cors,json:data});
 });
 await page.goto('/appointments?preview=live');await expect(page.getByText(fixtureAppointment.reference,{exact:false})).toBeVisible();const key=`rantelio.booking.v1.${customerId}`;await page.evaluate(key=>localStorage.setItem(key,'corrupt-never-upload-envelope'),key);await page.reload();await page.getByRole('button',{name:'Inspect saved request',exact:true}).click();await page.getByRole('button',{name:'Stop older requests and reconcile',exact:true}).click();await page.getByRole('button',{name:'Confirm stop and reconcile',exact:true}).click();expect(writes).toHaveLength(0);expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe('corrupt-never-upload-envelope');await page.getByRole('button',{name:'Acknowledge outcome and clear saved request',exact:true}).click();await expect.poll(()=>page.evaluate(key=>localStorage.getItem(key),key)).toBeNull();
 await page.goto(`/booking/${fixtureBusiness.slug}/service?preview=live`);await page.getByRole('radio',{name:/Fictional haircut/}).click();await page.getByLabel('Appointment date (Cyprus)',{exact:true}).fill(fixtureDate);await page.getByRole('button',{name:/GMT\+2/}).first().click();await page.getByRole('button',{name:'Review appointment',exact:true}).click();await page.getByRole('button',{name:'Confirm booking',exact:true}).click();await page.waitForURL(new RegExp(`/appointment/${fresh.id}`));expect(writes).toHaveLength(1);expect(writes[0]?.expectedRecoveryToken).toBe(fence);expect(requests.join('')).not.toContain('never-upload-envelope');
});
