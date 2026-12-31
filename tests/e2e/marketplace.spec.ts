import {expect,test} from '@playwright/test';
import type {Page,Route} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {fixtureBusiness as business,fixtureOffer as offer,fixtureOption as option,fixtureInventory as inventory,fixturePolicy as policy} from './customer-booking-fixture';
const result={business,service:{id:option.serviceId,name:option.serviceName,priceCents:option.priceCents,durationMinutes:option.durationMinutes},location:{id:option.locationId,address:option.address,city:option.city,district:option.district},offer};
const categories=[{id:business.categoryId,slug:'hair',name:business.categoryName}];
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, apikey, x-client-info, content-type','access-control-allow-methods':'POST, OPTIONS'};
async function setup(page:Page,mobile:boolean,handler:(route:Route,q:Record<string,unknown>)=>Promise<unknown>){
 await page.clock.setFixedTime(new Date('2026-12-03T00:00:00Z'));
 await page.route('https://pdraombytacqqseueuvf.supabase.co/**',r=>r.abort('blockedbyclient'));
 await page.route('**/api/catalogue?**',r=>r.fulfill({json:{categories}}));
 await page.route('**/rest/v1/rpc/list_marketplace_categories',r=>r.fulfill({headers,json:categories}));
 if(mobile)await page.route('**/rest/v1/rpc/search_marketplace',r=>r.request().method()==='OPTIONS'?r.fulfill({headers,status:204}):handler(r,r.request().postDataJSON().filters));
 else await page.route('**/api/marketplace?**',r=>handler(r,JSON.parse(new URL(r.request().url()).searchParams.get('filters')??'{}')));
}
const respond=(r:Route,state='results',results=state==='results'?[result]:[],nextCursor:string|null=null)=>r.fulfill({headers,json:{results,state,nextCursor}});

test('district selection includes municipalities and refresh asks for newly approved inventory',async({page})=>{
 const queries:Record<string,unknown>[]=[];
 await setup(page,false,async(route,query)=>{queries.push(query);return respond(route);});
 await page.goto('/explore?preview=live');
 await page.getByLabel('Municipality (exact)',{exact:true}).fill('Limassol');
 await page.getByLabel('District area',{exact:true}).selectOption('Limassol');
 await page.getByRole('button',{name:'Search',exact:true}).click();
 await expect.poll(()=>queries.at(-1)).toMatchObject({city:'',district:'Limassol',cursor:null});
 const count=queries.length;await page.getByRole('button',{name:'Refresh',exact:true}).click();
 await expect.poll(()=>queries.length).toBeGreaterThan(count);
 await expect(page.getByLabel('Municipality (exact)',{exact:true})).toHaveValue('');
});

for(const failure of ['timeout','server'] as const)test(`marketplace ${failure} recovery retains explicit compound filters`,async({page},info)=>{
 const mobile=info.project.name==='mobile-preview';let failing=false;const queries:Record<string,unknown>[]=[];
 await setup(page,mobile,async(r,q)=>{queries.push(q);if(!failing)return respond(r);return failure==='timeout'?r.abort('timedout'):r.fulfill({headers,status:503,json:{error:'TEMPORARY_FAILURE'}});});
 await page.goto('/explore?preview=live');await expect(page.getByText(business.name,{exact:true}).first()).toBeVisible();
 await page.getByLabel('Municipality (exact)',{exact:true}).fill('Limassol');await page.getByLabel('Service name',{exact:true}).fill('haircut');await page.getByLabel('Maximum price (€)',{exact:true}).fill('15.25');
 failing=true;await page.getByRole('button',{name:'Search',exact:true}).click();
 await expect(page.getByRole('alert').filter({hasText:'We could not load businesses.'})).toBeVisible();
 await expect(page.getByLabel('Municipality (exact)',{exact:true})).toHaveValue('Limassol');await expect(page.getByLabel('Maximum price (€)',{exact:true})).toHaveValue('15.25');
 failing=false;await page.getByRole('button',{name:'Try again',exact:true}).click();await expect(page.getByText(business.name,{exact:true}).first()).toBeVisible();
 expect(queries.slice(1).length).toBeGreaterThanOrEqual(2);for(const q of queries.slice(1))expect(q).toMatchObject({city:'Limassol',service:'haircut',maxPriceCents:1525});
 await page.reload();await expect(page.getByLabel('Municipality (exact)',{exact:true})).toHaveValue('Limassol');await expect(page.getByLabel('Service name',{exact:true})).toHaveValue('haircut');await expect(page.getByLabel('Maximum price (€)',{exact:true})).toHaveValue('15.25');
});

test('slow marketplace requests expose loading and preserve filters until recovery',async({page},info)=>{
 const mobile=info.project.name==='mobile-preview';let release:()=>void=()=>{};const held=new Promise<void>(ok=>{release=ok;});let pending=false;
 await setup(page,mobile,async(r,q)=>{if(q.city==='Limassol'){pending=true;await held;}return respond(r).catch(()=>{});});
 await page.goto('/explore?preview=live');await expect(page.getByText(business.name,{exact:true}).first()).toBeVisible();
 await page.getByLabel('Municipality (exact)',{exact:true}).fill('Limassol');await page.getByLabel('Service name',{exact:true}).fill('haircut');await page.getByRole('button',{name:'Search',exact:true}).click();
 await expect.poll(()=>pending).toBe(true);await expect(page.getByLabel('Municipality (exact)',{exact:true})).toHaveValue('Limassol');
 await expect(page.getByText('Loading businesses…',{exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Book an appointment',exact:true})).toHaveCount(0);
 release();await expect(page.getByRole('link',{name:'Book an appointment',exact:true})).toBeVisible();await expect(page.getByLabel('Service name',{exact:true})).toHaveValue('haircut');
});

test('marketplace combined filters work with location denied, and clear explicitly resets constraints',async({page,context},info)=>{
 const mobile=info.project.name==='mobile-preview';await context.grantPermissions([]);expect(await page.evaluate(async()=>navigator.permissions?(await navigator.permissions.query({name:'geolocation'})).state:'denied')).toBe('denied');let last:Record<string,unknown>={};
 await setup(page,mobile,async(r,q)=>{last=q;return respond(r);});await page.goto('/explore?preview=live');
 await expect(page.getByText('Fictional haircut',{exact:false}).first()).toBeVisible();
 await page.getByLabel('Municipality (exact)',{exact:true}).fill('Lemeso');await page.getByLabel('District',{exact:true}).fill('Limassol');
 await page.getByLabel('Service name',{exact:true}).fill('haircut');await page.getByLabel('Maximum price (€)',{exact:true}).fill('15');
 await page.getByLabel('First date',{exact:true}).fill('2026-12-10');await page.getByLabel('Last date (up to 7 days)',{exact:true}).fill('2026-12-10');
 await page.getByLabel('From time',{exact:true}).fill('17:00');await page.getByLabel('Before time',{exact:true}).fill('19:00');
 await page.getByRole('button',{name:'Search',exact:true}).click();
 await expect.poll(()=>last).toMatchObject({city:'Lemeso',district:'Limassol',service:'haircut',maxPriceCents:1500,dateFrom:'2026-12-10',dateTo:'2026-12-10',timeFrom:'17:00',timeTo:'19:00'});
 await page.getByRole('button',{name:'Reset filters',exact:true}).click();await expect.poll(()=>last).toMatchObject({city:'',district:'',service:'',maxPriceCents:null,dateFrom:null,dateTo:null,timeFrom:'00:00',timeTo:'24:00',cursor:null});
 await expect(page.getByLabel('Municipality (exact)',{exact:true})).toHaveValue('');
});

test('marketplace distinguishes no providers, no appointments and temporary failures',async({page},info)=>{
 const mobile=info.project.name==='mobile-preview';let mode='no_businesses';
 await setup(page,mobile,async r=>mode==='error'?r.abort('failed'):respond(r,mode));await page.goto('/explore?preview=live');
 await expect(page.getByText('No published businesses match these filters.',{exact:true})).toBeVisible();
 mode='no_slots';await page.getByRole('button',{name:'Search',exact:true}).click();
 // Change the query to trigger a fresh request while preserving explicit constraints.
 await page.getByLabel('Service name',{exact:true}).fill('haircut');await page.getByRole('button',{name:'Search',exact:true}).click();
 await expect(page.getByText('Businesses match, but no appointments are available for these filters.',{exact:true})).toBeVisible();
 mode='error';await page.getByLabel('Municipality (exact)',{exact:true}).fill('Limassol');await page.getByRole('button',{name:'Search',exact:true}).click();
 await expect(page.getByRole('alert').filter({hasText:'We could not load businesses.'})).toContainText('We could not load businesses.');mode='results';await page.getByRole('button',{name:'Try again',exact:true}).click();
 await expect(page.getByText(business.name,{exact:true}).first()).toBeVisible();
});

test('obsolete marketplace responses cannot replace a newer query; pagination stays filter bound',async({page},info)=>{
 const mobile=info.project.name==='mobile-preview';let release:()=>void=()=>{};const held=new Promise<void>(r=>{release=r;});let oldStarted=false;const queries:Record<string,unknown>[]=[];
 await setup(page,mobile,async(r,q)=>{queries.push(q);if(q.city==='Old'){oldStarted=true;await held;return respond(r).catch(()=>{});}return respond(r,'no_businesses',[],q.cursor?null:'next-fixture-cursor');});
 await page.goto('/explore?preview=live');await expect(page.getByText('No published businesses match these filters.',{exact:true})).toBeVisible();
 await page.getByLabel('Municipality (exact)',{exact:true}).fill('Old');await page.getByRole('button',{name:'Search',exact:true}).click();await expect.poll(()=>oldStarted).toBe(true);
 await page.getByLabel('Municipality (exact)',{exact:true}).fill('Current');await page.getByRole('button',{name:'Search',exact:true}).click();await expect.poll(()=>queries.at(-1)?.city).toBe('Current');release();
 await expect(page.getByText(business.name,{exact:true})).toHaveCount(0);await page.getByRole('button',{name:'Next page',exact:true}).click();
 await expect.poll(()=>queries.at(-1)).toMatchObject({city:'Current',cursor:'next-fixture-cursor',limit:24});
});

test('selected marketplace offer opens exact booking selection and still requires explicit review',async({page},info)=>{
 const mobile=info.project.name==='mobile-preview';await setup(page,mobile,r=>respond(r));
 const rpc=async(r:Route)=>{const name=new URL(r.request().url()).pathname.split('/').at(-1);return r.fulfill({headers,json:name==='get_public_business'?business:name==='get_booking_inventory'?inventory:name==='get_marketplace_profile'?{policy,branches:[]}:name==='search_available_appointments'?{offers:[offer],nextCursor:null}:null});};
 if(mobile)for(const name of ['get_public_business','get_booking_inventory','get_marketplace_profile','search_available_appointments'])await page.route(`**/rest/v1/rpc/${name}`,rpc);
 else{
  await page.route('**/api/customer-booking',r=>{const b=r.request().postDataJSON();return r.fulfill({json:{data:b.operation==='profile'?business:b.operation==='inventory'?inventory:b.operation==='search'?{offers:[offer],nextCursor:null}:null}});});
  await page.route('**/api/marketplace?profile=**',r=>r.fulfill({json:{policy,branches:[]}}));
 }
 await page.goto('/explore?preview=live');await expect(page.getByText(business.name,{exact:true}).first()).toBeVisible();
 await page.getByLabel('Municipality (exact)',{exact:true}).fill('Limassol');await page.getByRole('button',{name:'Search',exact:true}).click();
 const link=page.getByRole('link',{name:'Book an appointment',exact:true});await expect(link).toHaveAttribute('href',new RegExp(`serviceId=${option.serviceId}`));await link.click();
 await expect(page).toHaveURL(new RegExp(`locationId=${option.locationId}`));await expect(page).toHaveURL(new RegExp(`staffId=${option.staffId}`));
 await expect(page.getByRole('button',{name:'Review appointment',exact:true})).toBeEnabled();await expect(page.getByRole('button',{name:'Confirm booking',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Review appointment',exact:true}).click();await expect(page.getByText('Payment at the venue. No card details required.',{exact:true}).last()).toBeVisible();
 await expect(page).toHaveURL(/discovery=/);
 const back=page.getByRole('link',{name:mobile?'Return to discovery':'Return to search',exact:true});await back.first().click();await expect(page.getByLabel('Municipality (exact)',{exact:true})).toHaveValue('Limassol');
});

test('live Home uses marketplace categories and actual today queries',async({page},info)=>{
 const mobile=info.project.name==='mobile-preview';const queries:Record<string,unknown>[]=[];
 await setup(page,mobile,async(r,q)=>{queries.push(q);return respond(r);});await page.goto('/?preview=live');
 await expect(page.getByText('Available today',{exact:true})).toBeVisible();await expect.poll(()=>queries.some(q=>q.dateFrom==='2026-12-03'&&q.dateTo==='2026-12-03'&&q.sort==='earliest')).toBe(true);
 await expect(page.getByText(business.name,{exact:true}).first()).toBeVisible();await expect(page.getByText('Forma Studio',{exact:true})).toHaveCount(0);
 const retained={city:'Lemeso',district:'Limassol',service:'haircut',maxPriceCents:1500};const start=queries.length;
 await page.goto(`/?preview=live&discovery=${encodeURIComponent(JSON.stringify(retained))}`);
 await expect.poll(()=>queries.slice(start).find(q=>q.dateFrom==='2026-12-03')).toMatchObject(retained);
 const future=queries.length;await page.goto(`/?preview=live&discovery=${encodeURIComponent(JSON.stringify({...retained,dateFrom:'2026-12-10',dateTo:'2026-12-10'}))}`);
 await expect(page.getByText(business.name,{exact:true}).first()).toBeVisible();expect(queries.slice(future).every(q=>q.dateFrom==='2026-12-10')).toBe(true);await expect(page.getByText('Available today',{exact:true})).toHaveCount(0);
});

test('distance requires supplied coordinates; invalid filters never broaden a query',async({page},info)=>{
 const mobile=info.project.name==='mobile-preview';const queries:Record<string,unknown>[]=[];
 await setup(page,mobile,async(r,q)=>{queries.push(q);return respond(r);});await page.goto('/explore?preview=live');await expect(page.getByText(business.name,{exact:true}).first()).toBeVisible();
 await page.getByLabel('Your latitude (optional)',{exact:true}).fill('34.67');await page.getByLabel('Your longitude (optional)',{exact:true}).fill('33.04');
 if(mobile)await page.getByRole('button',{name:'Distance',exact:true}).click();else await page.getByRole('combobox',{name:'Sort by',exact:true}).selectOption('distance');
 await page.getByRole('button',{name:'Search',exact:true}).click();await expect.poll(()=>queries.at(-1)).toMatchObject({sort:'distance',originLatitude:34.67,originLongitude:33.04});
 const count=queries.length;await page.getByLabel('Maximum price (€)',{exact:true}).fill('15.999');await page.getByRole('button',{name:'Search',exact:true}).click();
 await expect(page.getByText('Check the price, dates and time window. Use a range of up to seven days.',{exact:true})).toBeVisible();expect(queries).toHaveLength(count);
 await page.getByRole('button',{name:'Reset filters',exact:true}).click();await expect.poll(()=>queries.at(-1)).toMatchObject({sort:'relevance',originLatitude:null,originLongitude:null,maxPriceCents:null});
});

test('invalid saved filters fail closed until the customer explicitly clears them',async({page},info)=>{
 const mobile=info.project.name==='mobile-preview';let calls=0;await setup(page,mobile,async r=>{calls++;return respond(r);});
 await page.goto(`/explore?preview=live&discovery=${encodeURIComponent(JSON.stringify({dateFrom:'2026-12-10',maxPriceCents:1500}))}`);
 await expect(page.getByText('Check the price, dates and time window. Use a range of up to seven days.',{exact:true})).toBeVisible();expect(calls).toBe(0);
 await page.getByRole('button',{name:'Reset filters',exact:true}).click();await expect.poll(()=>calls).toBe(1);
});

test('live marketplace fits narrow screens in Greek dark mode with accessible controls',async({page},info)=>{
 const mobile=info.project.name==='mobile-preview';await setup(page,mobile,r=>respond(r));await page.setViewportSize({width:320,height:900});await page.goto('/explore?preview=live');
 await expect(page.getByText(business.name,{exact:true}).first()).toBeVisible();await page.getByRole('button',{name:'Language',exact:true}).click();await page.getByRole('button',{name:'Σκοτεινή',exact:true}).click();
 for(const width of [320,390,768]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);}
 const results=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(results.violations).toEqual([]);
});
