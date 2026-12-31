import {expect,test} from '@playwright/test';
import {fixtureProfessionalBusiness,fixtureOption} from './customer-booking-fixture';
import {customerId,fixtureAccess,fixtureAppointment,fixtureConfirmation,fixtureBusiness,fixtureDate,fixtureInventory,fixtureOffer,fixtureRecovery} from './customer-booking-fixture';
const daySummary=(filters:{dateFrom:string;dateTo:string})=>({serverNow:'2026-12-02T00:00:00Z',timezone:'Europe/Nicosia',days:Array.from({length:(Date.parse(filters.dateTo)-Date.parse(filters.dateFrom))/86400000+1},(_,i)=>{const date=new Date(Date.parse(filters.dateFrom)+i*86400000).toISOString().slice(0,10);return {date,state:date===fixtureDate?'available':'unavailable'};})});
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, apikey, x-client-info, content-type','access-control-allow-methods':'POST, OPTIONS'};
test.beforeEach(async({page})=>{await page.clock.setFixedTime(new Date('2026-12-02T00:00:00Z'));});
test('Expo shows each saved professional photo in the public profile and booking choices',async({page})=>{
 await page.route('https://pdraombytacqqseueuvf.supabase.co/**',r=>r.abort('blockedbyclient'));
 await page.route('**/rest/v1/rpc/**',r=>{if(r.request().method()==='OPTIONS')return r.fulfill({headers,status:204});const name=new URL(r.request().url()).pathname.split('/').pop();return r.fulfill({headers,json:name==='get_public_business'?fixtureProfessionalBusiness:name==='get_booking_inventory'?fixtureInventory:name==='search_available_appointments'?{offers:[],nextCursor:null}:null});});
 await page.route('**/api/business-media/professional/**',r=>{const url=new URL(r.request().url());expect(url.pathname).toBe(`/api/business-media/professional/${fixtureBusiness.id}/${fixtureOption.staffId}`);expect(url.searchParams.get('slug')).toBe(fixtureBusiness.slug);return r.fulfill({headers,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWMwCavAihiGlgQAIz9AgbRcu3sAAAAASUVORK5CYII=','base64')});});
 await page.goto(`/business/${fixtureBusiness.slug}?preview=live`);await expect(page.getByRole('img',{name:fixtureOption.staffName,exact:true})).toBeVisible();
 await page.goto(`/booking/${fixtureBusiness.slug}/service?preview=live`);await page.getByRole('radio',{name:/Fictional haircut/}).click();await page.getByRole('button',{name:'Edit selection',exact:true}).click();await expect(page.getByRole('img',{name:fixtureOption.staffName,exact:true})).toBeVisible();await page.getByRole('radio',{name:fixtureOption.staffName,exact:true}).click();await page.getByRole('button',{name:'Continue',exact:true}).click();await expect(page.getByRole('img',{name:fixtureOption.staffName,exact:true})).toBeVisible();
});
test('Expo guest booking paginates actual-shaped offers, distinguishes review from commitment, and retains selection at login',async({page})=>{
 let pages=0;let writes=0;
 await page.route('https://pdraombytacqqseueuvf.supabase.co/**',route=>route.abort('blockedbyclient'));
 await page.route('**/rest/v1/rpc/**',route=>{if(route.request().method()==='OPTIONS')return route.fulfill({headers,status:204});const name=new URL(route.request().url()).pathname.split('/').pop();const body=route.request().postDataJSON();let data:unknown=null;
  if(name==='get_availability_days')data=daySummary(body.filters);if(name==='get_public_business')data=fixtureBusiness;
  if(name==='get_booking_inventory')data=fixtureInventory;
  if(name==='search_available_appointments'){pages++;data={offers:body.filters.cursor?[fixtureOffer]:[],nextCursor:body.filters.cursor?null:'second-page'};}
  if(name==='create_booking')writes++;
  return route.fulfill({headers,json:data});
 });
 await page.goto(`/booking/${fixtureBusiness.slug}/service?preview=live`);await page.getByRole('radio',{name:/Fictional haircut/}).click();await page.getByTestId(`calendar-day-${fixtureDate}`).click();await page.getByRole('radio',{name:'12:00',exact:true}).click();expect(writes).toBe(0);await page.getByRole('button',{name:'Review appointment',exact:true}).click();await expect(page.getByText('Payment at the venue. No card details required.',{exact:true})).toBeVisible();expect(pages).toBeGreaterThanOrEqual(2);expect(writes).toBe(0);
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
  if(name==='get_my_access')data=fixtureAccess;if(name==='get_availability_days')data=daySummary(body.filters);if(name==='get_public_business')data=fixtureBusiness;if(name==='get_booking_inventory')data=fixtureInventory;if(name==='search_available_appointments')data={offers:[fixtureOffer],nextCursor:null};if(name==='get_customer_appointments')data={appointments:[body.filters.id===fresh.id?fresh:fixtureAppointment],nextOffset:null};
  if(name==='reconcile_booking_recovery'){if(body.payload.mode==='settle')fence='90000000-0000-4000-8000-000000000001';data={...fixtureRecovery,token:fence,state:body.payload.mode==='settle'?'settled':'unknown',recent:body.payload.mode==='settle'?{appointments:[fixtureAppointment],nextOffset:null}:null};}
  if(name==='create_booking'){writes.push(body.payload);data={...fixtureConfirmation,id:fresh.id,reference:fresh.reference,source:'mobile'};}return route.fulfill({headers:cors,json:data});
 });
 await page.goto('/appointments?preview=live');await expect(page.getByText(fixtureAppointment.reference,{exact:false})).toBeVisible();const key=`rantelio.booking.v1.${customerId}`;await page.evaluate(key=>localStorage.setItem(key,'corrupt-never-upload-envelope'),key);await page.reload();await page.getByRole('button',{name:'Inspect saved request',exact:true}).click();await page.getByRole('button',{name:'Stop older requests and reconcile',exact:true}).click();await page.getByRole('button',{name:'Confirm stop and reconcile',exact:true}).click();expect(writes).toHaveLength(0);expect(await page.evaluate(key=>localStorage.getItem(key),key)).toBe('corrupt-never-upload-envelope');await page.getByRole('button',{name:'Acknowledge outcome and clear saved request',exact:true}).click();await expect.poll(()=>page.evaluate(key=>localStorage.getItem(key),key)).toBeNull();
 await page.goto(`/booking/${fixtureBusiness.slug}/service?preview=live`);await page.getByRole('radio',{name:/Fictional haircut/}).click();await page.getByTestId(`calendar-day-${fixtureDate}`).click();await page.getByRole('radio',{name:'12:00',exact:true}).click();await page.getByRole('button',{name:'Review appointment',exact:true}).click();await page.getByRole('button',{name:'Confirm booking',exact:true}).click();await page.waitForURL(new RegExp(`/appointment/${fresh.id}`));expect(writes).toHaveLength(1);expect(writes[0]?.expectedRecoveryToken).toBe(fence);expect(requests.join('')).not.toContain('never-upload-envelope');
 await expect(page.getByRole('button',{name:'Tear off confirmation',exact:true})).toBeVisible();
 await expect(page.getByText('No payment collected',{exact:true})).toBeVisible();
 await page.setViewportSize({width:390,height:1400});
 await page.getByTestId('confirmation-printer').scrollIntoViewIfNeeded();
 await page.getByTestId('confirmation-printer').screenshot({path:'docs/evidence/receipt-printer/react-native-web-printer-fixture.png'});
 await page.getByRole('button',{name:'Tear off confirmation',exact:true}).click();await expect(page.getByRole('button',{name:'Tear off confirmation',exact:true})).toHaveCount(0);expect(writes).toHaveLength(1);

});
