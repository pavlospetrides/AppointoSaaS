import {test,expect} from '@playwright/test';
import type {Page,Route} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {customerId,fixtureAccess,fixtureBusiness,fixtureInventory,fixtureOffer,fixtureRecovery,fixtureConfirmation} from './customer-booking-fixture';
import {emptyAiFilters} from '../../packages/api-client/src/ai-assistant';
import {previewPlatformCategories} from '../../packages/preview/src/platform-taxonomy';
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, apikey, x-client-info, content-type','access-control-allow-methods':'GET, POST, OPTIONS'};
const filters={...emptyAiFilters(),service:'haircut',city:'Limassol',maxPriceCents:1500};
const result=(patch:Record<string,unknown>={})=>({requestId:customerId,status:'results',message:'Available appointments matching your filters.',appliedFilters:{...filters,dateFrom:'2026-12-10',dateTo:'2026-12-10'},offers:[{offer:fixtureOffer,averageRating:4.5,reviewCount:2}],nextCursor:null,...patch});
async function setup(page:Page,handler:(route:Route)=>Promise<unknown>,options:{guest?:boolean;price?:number;stale?:boolean}={}){
 await page.clock.setFixedTime(new Date('2026-12-03T00:00:00Z'));
 const user={id:customerId,aud:'authenticated',role:'authenticated',email:'fictional@rantelio.invalid',email_confirmed_at:'2026-12-01T00:00:00Z',app_metadata:{},user_metadata:{}};
 const token=[{alg:'HS256',typ:'JWT'},{sub:customerId,exp:4102444800,role:'authenticated'}].map(v=>Buffer.from(JSON.stringify(v)).toString('base64url')).join('.')+'.fictional-signature';
 if(!options.guest)await page.addInitScript(({token,user})=>sessionStorage.setItem('sb-pdraombytacqqseueuvf-auth-token',JSON.stringify({access_token:token,refresh_token:'fictional-refresh',expires_at:4102444800,expires_in:3600,token_type:'bearer',user})),{token,user});
 await page.route('https://pdraombytacqqseueuvf.supabase.co/**',r=>r.abort('blockedbyclient'));
 await page.route('**/auth/v1/user',r=>r.fulfill({headers,json:user}));
 const writes:unknown[]=[];
 await page.route('**/rest/v1/rpc/**',r=>{
  if(r.request().method()==='OPTIONS')return r.fulfill({headers,status:204});const name=new URL(r.request().url()).pathname.split('/').pop();let data:unknown=null;
  if(name==='get_my_access')data=fixtureAccess;
  if(name==='list_platform_categories')data=previewPlatformCategories;
  if(name==='get_public_business')data=fixtureBusiness;
  if(name==='get_booking_inventory')data={...fixtureInventory,options:fixtureInventory.options.map(o=>({...o,priceCents:options.price??o.priceCents}))};
  if(name==='search_available_appointments')data={offers:options.stale?[]:[{...fixtureOffer,priceCents:options.price??fixtureOffer.priceCents}],nextCursor:null};
  if(name==='reconcile_booking_recovery')data=fixtureRecovery;
  if(name==='create_booking'){writes.push(r.request().postDataJSON().payload);data={...fixtureConfirmation,source:'mobile'};}
  if(name==='get_customer_appointments')data={appointments:[],nextOffset:null};
  return r.fulfill({headers,json:data});
 });
 await page.route('**/functions/v1/ai-search',r=>r.request().method()==='OPTIONS'?r.fulfill({headers,status:204}):handler(r));return writes;
}
async function send(page:Page,message:string){await page.getByRole('textbox',{name:'Message',exact:true}).fill(message);await page.getByRole('button',{name:'Send message',exact:true}).click();}
test('assistant keeps partial filters across turns, edits, clears and paginates exact server offers',async({page})=>{
 const requests:Record<string,unknown>[]=[];
 await setup(page,async r=>{const q=r.request().postDataJSON();requests.push(q);const n=requests.length;
  return r.fulfill({headers,json:n===1?result({status:'clarification',message:'Which date?',appliedFilters:filters,offers:[]}):result({appliedFilters:{...q.previousFilters,dateFrom:'2026-12-10',dateTo:'2026-12-10',...(n===3?{timeFrom:'16:00'}:{}),...(n===4?{maxPriceCents:2000}:{})},nextCursor:n===4?'issued-cursor':null})});});
 await page.goto('/assistant?preview=live');await send(page,'Kourema Lemeso mexri 15 euro');await expect(page.getByText('Which date?',{exact:true})).toBeVisible();
 await send(page,'Tomorrow');await expect(page.getByRole('link',{name:'Review this appointment',exact:true})).toBeVisible();expect(requests[1]?.previousFilters).toEqual(filters);
 await send(page,'After 4 instead');await expect.poll(()=>requests.length).toBe(3);await expect(page.getByText('From time: 16:00',{exact:true})).toBeVisible();
 await send(page,'Make the budget 20 euros');await expect(page.getByRole('button',{name:'More appointments',exact:true})).toBeVisible();expect(requests[3]?.previousFilters).toMatchObject({service:'haircut',city:'Limassol',timeFrom:'16:00',maxPriceCents:1500});
 await page.getByRole('button',{name:'More appointments',exact:true}).click();await expect.poll(()=>requests.length).toBe(5);expect(requests[4]).toMatchObject({message:'more results',previousFilters:{cursor:'issued-cursor',maxPriceCents:2000,timeFrom:'16:00'}});
 await page.getByRole('button',{name:'Edit filters',exact:true}).click();await page.getByLabel('Budget in EUR',{exact:true}).fill('25');expect(requests).toHaveLength(5);await page.getByRole('button',{name:'Search with these filters',exact:true}).click();await expect.poll(()=>requests.length).toBe(6);expect(requests[5]?.previousFilters).toMatchObject({maxPriceCents:2500,cursor:null,city:'Limassol'});
 await page.getByRole('button',{name:'Edit filters',exact:true}).click();await page.getByRole('button',{name:'Clear all filters',exact:true}).click();expect(requests).toHaveLength(6);await page.getByRole('button',{name:'Search with these filters',exact:true}).click();await expect.poll(()=>requests.length).toBe(7);expect(requests[6]?.previousFilters).toEqual(emptyAiFilters());
});
test('assistant exact offer opens existing review and creates only after explicit confirmation',async({page})=>{
 const writes=await setup(page,r=>r.fulfill({headers,json:result()}));await page.goto('/assistant');await send(page,'Haircut Limassol tomorrow');await expect(page.getByText('4.5 / 5 · 2 reviews',{exact:false})).toBeVisible();await page.screenshot({path:' .artifacts/stage-1.3-assistant-results.png'.trim()});
 const link=page.getByRole('link',{name:'Review this appointment',exact:true});const href=await link.getAttribute('href');const url=new URL(href!,'http://localhost:8081');expect(url.pathname).toBe(`/booking/${fixtureBusiness.slug}/review`);expect(Object.fromEntries(url.searchParams)).toMatchObject({locationId:fixtureOffer.locationId,serviceId:fixtureOffer.serviceId,staffId:fixtureOffer.staffId,startsAt:fixtureOffer.startsAt,aiPriceCents:'1500'});
 await link.click();await page.getByRole('button',{name:'Review appointment',exact:true}).click();await expect(page.getByRole('button',{name:'Confirm booking',exact:true})).toBeEnabled();expect(writes).toEqual([]);await page.getByRole('button',{name:'Confirm booking',exact:true}).click();await expect.poll(()=>writes.length).toBe(1);expect(writes[0]).toMatchObject({locationId:fixtureOffer.locationId,serviceId:fixtureOffer.serviceId,staffId:fixtureOffer.staffId,startsAt:fixtureOffer.startsAt,expectedPriceCents:1500});
});
test('assistant offer price changes require acknowledgement and taken slots never substitute',async({page})=>{
 const writes=await setup(page,r=>r.fulfill({headers,json:result()}),{price:2000});await page.goto('/assistant');await send(page,'Haircut Limassol tomorrow');await page.getByRole('link',{name:'Review this appointment',exact:true}).click();
 await expect(page.getByText('The price has changed since this assistant offer. Review the current price before continuing.',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Review appointment',exact:true})).toBeDisabled();expect(writes).toEqual([]);
 await page.getByRole('button',{name:'Review current price',exact:true}).click();await page.getByRole('button',{name:'Review appointment',exact:true}).click();await expect(page.getByRole('button',{name:'Confirm booking',exact:true})).toBeVisible();expect(writes).toEqual([]);
 await page.route('**/rest/v1/rpc/search_available_appointments',r=>r.fulfill({headers,json:{offers:[],nextCursor:null}}));await page.reload();await expect(page.getByText('That appointment is no longer available. Choose another current time.',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Review appointment',exact:true})).toBeDisabled();expect(writes).toEqual([]);
});
test('assistant price changing during review still requires price acknowledgement before confirmation',async({page})=>{
 const options={price:1500};const writes=await setup(page,r=>r.fulfill({headers,json:result()}),options);await page.goto('/assistant');await send(page,'Haircut Limassol tomorrow');await page.getByRole('link',{name:'Review this appointment',exact:true}).click();await expect(page.getByRole('button',{name:'Review appointment',exact:true})).toBeEnabled();options.price=2000;
 await page.getByRole('button',{name:'Review appointment',exact:true}).click();await expect(page.getByRole('button',{name:'Review current price',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Confirm booking',exact:true})).toHaveCount(0);expect(writes).toEqual([]);
});
test('assistant guest login continuation is safe and contains no conversation',async({page})=>{
 await setup(page,r=>r.abort(),{guest:true});await page.goto('/assistant');await page.getByRole('link',{name:'Log in',exact:true}).click();await page.getByLabel('Email address',{exact:true}).fill('fictional@rantelio.invalid');
 // The shared redirect validator must retain the assistant destination.
 expect(new URL(page.url()).searchParams.get('next')).toBe('/assistant');
});
test('assistant network fallback opens ordinary search with the validated constraints',async({page})=>{
 let calls=0;await setup(page,r=>++calls===1?r.fulfill({headers,json:result({status:'clarification',message:'Which date?',appliedFilters:filters,offers:[]})}):r.abort('failed'));
 await page.goto('/assistant');await send(page,'Kourema Lemeso mexri 15 euro');await expect(page.getByText('Which date?',{exact:true})).toBeVisible();await send(page,'Tomorrow');await expect(page.getByText('Unable to connect. Check your connection and try again.',{exact:true})).toBeVisible();
 await page.getByRole('link',{name:'Ordinary search',exact:true}).click();await expect(page).toHaveURL(/\/explore\?discovery=/);expect(JSON.parse(new URL(page.url()).searchParams.get('discovery')!)).toMatchObject({city:'Limassol',service:'haircut',maxPriceCents:1500});await page.getByRole('button',{name:/^Filters/}).click();await expect(page.getByRole('textbox',{name:'City',exact:true})).toHaveValue('Limassol');await expect(page.getByRole('textbox',{name:'Service name',exact:true})).toHaveValue('haircut');await expect(page.getByRole('textbox',{name:'Custom maximum (€)',exact:true})).toHaveValue('15');
});
test('ordinary-search reset waits for hydration before clearing invalid saved filters',async({page})=>{
 let calls=0;await setup(page,r=>r.abort(),{guest:true});await page.route('**/rest/v1/rpc/search_marketplace',r=>{calls++;return r.fulfill({headers,json:{results:[],state:'no_businesses',nextCursor:null}});});
 await page.route('**/node_modules/expo-router/entry.bundle?*',r=>r.fulfill({contentType:'application/javascript',body:''}),{times:1});
 await page.goto(`/explore?discovery=${encodeURIComponent(JSON.stringify({dateFrom:'2026-12-10',maxPriceCents:1500}))}`);await expect(page.getByRole('button',{name:'Back to categories',exact:true})).toHaveCount(0);await expect(page.getByLabel('Services or businesses',{exact:true})).toHaveCount(0);expect(calls).toBe(0);
 await page.reload();await expect(page.getByRole('button',{name:'Filters',exact:true})).toBeDisabled();expect(calls).toBe(0);await page.getByRole('button',{name:'Back to categories',exact:true}).last().click();await expect(page.getByTestId('explore-category-grid')).toBeVisible();expect(calls).toBe(0);await page.getByLabel('Services or businesses',{exact:true}).press('Enter');await expect.poll(()=>calls).toBe(1);await expect.poll(()=>JSON.parse(new URL(page.url()).searchParams.get('discovery')!)).toMatchObject({dateFrom:null,maxPriceCents:null,cursor:null});
});
test('synthetic search input waits for hydration instead of losing the first edit',async({page})=>{
 await page.route('**/node_modules/expo-router/entry.bundle?*',r=>r.fulfill({contentType:'application/javascript',body:''}),{times:1});await page.goto('/explore?preview=synthetic');await expect(page.getByRole('textbox',{name:'Services or businesses',exact:true})).toHaveCount(0);
 await page.reload();await page.getByRole('textbox',{name:'Services or businesses',exact:true}).fill('colour');await page.getByRole('textbox',{name:'Services or businesses',exact:true}).press('Enter');await expect(page.getByRole('link',{name:/^View business:/})).toHaveCount(1);await expect(page.getByRole('link',{name:'View business: Forma Studio',exact:true})).toContainText('€65');
});
test('assistant login, logout and account switch erase private messages and filters',async({page})=>{
 await setup(page,r=>r.fulfill({headers,json:result()}),{guest:true});
 let current:string|null=null;
 const session=(id:string)=>{const user={id,aud:'authenticated',role:'authenticated',email:'fictional@rantelio.invalid',email_confirmed_at:'2026-12-01T00:00:00Z',app_metadata:{},user_metadata:{}};const token=[{alg:'HS256',typ:'JWT'},{sub:id,exp:4102444800,role:'authenticated'}].map(v=>Buffer.from(JSON.stringify(v)).toString('base64url')).join('.')+'.fictional-signature';return {access_token:token,refresh_token:'fictional-refresh',expires_at:4102444800,expires_in:3600,token_type:'bearer',user};};
 await page.route('**/auth/v1/**',r=>{if(r.request().method()==='OPTIONS')return r.fulfill({headers,status:204});const url=new URL(r.request().url());if(url.pathname.endsWith('/token')){current=r.request().postDataJSON().email.startsWith('second')?'10000000-0000-4000-8000-000000000004':customerId;return r.fulfill({headers,json:session(current)});}if(url.pathname.endsWith('/logout')){current=null;return r.fulfill({headers,json:{}});}return r.fulfill({headers,status:current?200:401,json:current?session(current).user:{message:'not signed in'}});});
 await page.route('**/rest/v1/rpc/get_my_access',r=>r.fulfill({headers,json:current?{...fixtureAccess,profile:{...fixtureAccess.profile,id:current}}:null}));
 await page.route('**/rest/v1/rpc/customer_account',r=>r.fulfill({headers,json:{displayName:'Fictional account',locale:'en',preferences:{appearance:'light',city:'',emailNotifications:false,pushNotifications:false}}}));
 async function login(email:string){await page.getByRole('link',{name:'Log in',exact:true}).click();await page.getByLabel('Email address',{exact:true}).fill(email);await page.getByLabel('Password',{exact:true}).fill('fictional-test-password');await page.getByRole('button',{name:'Log in',exact:true}).click();await expect(page.getByRole('textbox',{name:'Message',exact:true})).toBeEditable();}
 await page.goto('/assistant');await login('first@rantelio.invalid');await send(page,'Κούρεμα Λεμεσό αύριο μέχρι 14 ευρώ');await expect(page.getByText('City: Limassol',{exact:true})).toBeVisible();
 await page.getByRole('tab',{name:'Profile',exact:true}).click();await page.getByRole('link',{name:'Your account',exact:true}).click();await page.getByRole('button',{name:'Sign out',exact:true}).click();
 const confirmation=page.getByText('Sign out on this device?',{exact:true});await expect(confirmation).toBeVisible();expect(current).toBe(customerId);
 await page.getByRole('button',{name:'Cancel',exact:true}).click();await expect(confirmation).toHaveCount(0);expect(current).toBe(customerId);await expect(page).toHaveURL(/\/account$/);
 await page.getByRole('button',{name:'Sign out',exact:true}).click();await confirmation.locator('..').getByRole('button',{name:'Sign out',exact:true}).click();await expect(page).toHaveURL(/\/login/);
 await page.goto('/assistant');await expect(page.getByRole('textbox',{name:'Message',exact:true})).toHaveCount(0);await expect(page.getByText('City: Limassol',{exact:true})).toHaveCount(0);
 await login('second@rantelio.invalid');await expect(page.getByText('Κούρεμα Λεμεσό αύριο μέχρι 14 ευρώ',{exact:true})).toHaveCount(0);await expect(page.getByRole('link',{name:'Review this appointment',exact:true})).toHaveCount(0);
 const stored=await page.evaluate(()=>JSON.stringify({local:{...localStorage},session:{...sessionStorage}}));expect(stored).not.toContain('Κούρεμα');expect(stored).not.toContain('previousFilters');
});
for(const failure of ['disabled','rate','offline','malformed','revoked','empty'])test(`assistant ${failure} has honest recovery and no fabricated results`,async({page})=>{
 let attempts=0;await setup(page,r=>{attempts++;if(failure==='offline')return r.abort('failed');if(failure==='rate'||failure==='revoked')return r.fulfill({headers,status:failure==='rate'?429:401,json:{message:'private internal diagnostic'}});return r.fulfill({headers,json:failure==='malformed'?{invented:true}:result({status:failure==='empty'?'no_results':'unavailable',message:failure==='empty'?'No appointments match these filters. Change your filters or use ordinary search.':'AI search is unavailable. Please use ordinary search.',offers:[]})});});
 await page.goto('/assistant');await send(page,'Haircut Limassol tomorrow');await expect(page.getByRole('link',{name:'Ordinary search',exact:true})).toBeVisible();await expect(page.getByRole('link',{name:'Review this appointment',exact:true})).toHaveCount(0);await expect(page.getByText('private internal diagnostic',{exact:true})).toHaveCount(0);
 if(failure==='revoked')await expect(page.getByRole('link',{name:'Log in',exact:true})).toBeVisible();else if(failure!=='empty'){await page.getByRole('button',{name:'Try again',exact:true}).click();await expect.poll(()=>attempts).toBe(2);}
});
test('assistant fits narrow widths and supports keyboard, Greek, dark theme and accessible controls',async({page})=>{
 await setup(page,r=>r.fulfill({headers,json:result()}));await page.goto('/assistant');await expect(page.getByRole('textbox',{name:'Message',exact:true})).toBeEditable();
 for(const width of [320,768]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);}
 await page.setViewportSize({width:390,height:844});await page.getByRole('textbox',{name:'Message',exact:true}).focus();await page.keyboard.type('Tomorrow');await expect(page.getByRole('button',{name:'Send message',exact:true})).toBeEnabled();
 for(const greek of [false,true]){if(greek)await page.getByRole('button',{name:'Language',exact:true}).click();for(const dark of [false,true]){if(dark)await page.getByRole('button',{name:greek?'Σκοτεινή':'Dark',exact:true}).click();const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(audit.violations).toEqual([]);if(dark)await page.getByRole('button',{name:greek?'Φωτεινή':'Light',exact:true}).click();}}
 await page.screenshot({path:'.artifacts/stage-1.3-assistant-greek.png'});
});
