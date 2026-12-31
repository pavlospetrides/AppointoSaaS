import {test,expect,type Page,type Route} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import type {MarketplaceResult} from '@rantelio/contracts';
import {mkdir,readFile} from 'node:fs/promises';
import {previewPlatformCategories} from '../../packages/preview/src/platform-taxonomy';
import {fixtureBusiness as business,fixtureOffer as offer,fixtureOption as option,fixtureInventory as inventory,fixturePolicy as policy} from './customer-booking-fixture';
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, apikey, x-client-info, content-type','access-control-allow-methods':'GET, POST, OPTIONS'};
const result={business,service:{id:option.serviceId,name:option.serviceName,priceCents:option.priceCents,durationMinutes:option.durationMinutes},location:{id:option.locationId,address:option.address,city:option.city,district:option.district},offer,distanceMeters:null};
const respond=(r:Route,state='results',results:MarketplaceResult[]=state==='results'?[result]:[],nextCursor:string|null=null)=>r.fulfill({headers,json:{results,state,nextCursor}});
async function setup(page:Page,handler:(r:Route,q:Record<string,unknown>)=>Promise<unknown>=r=>respond(r)){
 await page.clock.setFixedTime(new Date('2026-12-03T00:00:00Z'));
 await page.route('https://pdraombytacqqseueuvf.supabase.co/**',r=>r.abort('blockedbyclient'));
 await page.route('**/rest/v1/rpc/list_platform_categories',r=>r.fulfill({headers,json:previewPlatformCategories}));
 await page.route('**/rest/v1/rpc/search_marketplace',r=>r.request().method()==='OPTIONS'?r.fulfill({headers,status:204}):handler(r,r.request().postDataJSON().filters));
}
const href=(query:object)=>`/explore?preview=live&discovery=${encodeURIComponent(JSON.stringify(query))}`;
const query=(page:Page)=>JSON.parse(new URL(page.url()).searchParams.get('discovery')!);
async function requestMore(page:Page,started:()=>boolean){
 // Auto pagination may remove the footer before Playwright can click it.
 await expect.poll(async()=>{
  if(!started())await page.getByRole('button',{name:'Next page',exact:true}).evaluateAll(buttons=>{
   const button=buttons.find(node=>node.getAttribute('aria-disabled')!=='true');
   (button as HTMLElement|undefined)?.click();
  });
  return started();
 }).toBe(true);
}
const filters=(page:Page)=>page.getByRole('button',{name:/^Filters(?: · \d+)?$/,exact:true}).click();
const apply=async(page:Page,invalid=false)=>{await page.getByRole('button',{name:'Apply filters',exact:true}).click();if(!invalid)await expect(page).toHaveURL(/\/explore\?/);};
const shot=async(page:Page,name:string)=>{await mkdir('docs/evidence/d02-explore',{recursive:true});await page.screenshot({path:`docs/evidence/d02-explore/${name}-network-fixture.png`});};

test('Explore displays all 15 ordered permanent categories, submits bilingual terms and retains empty categories',async({page})=>{
 const calls:Record<string,unknown>[]=[];await setup(page,async(r,q)=>{calls.push(q);return q.category==='nutritionists'?respond(r,'no_businesses'):respond(r);});
 await page.goto('/explore?preview=live');await expect(page.getByTestId('explore-category-nutritionists')).toBeVisible();
 expect(await page.locator('[data-testid^="explore-category-"]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-testid')).filter(id=>id!=='explore-category-grid'))).toEqual(previewPlatformCategories.map(c=>`explore-category-${c.slug}`));expect(calls).toHaveLength(0);
 await shot(page,'initial');await page.getByTestId('explore-category-learning').scrollIntoViewIfNeeded();await shot(page,'permanent-grid');
 await page.getByTestId('explore-category-nutritionists').click();await expect(page.getByText('No nutritionists yet',{exact:true})).toBeVisible();expect(calls.at(-1)).toMatchObject({category:'nutritionists',city:'',district:'Limassol'});await shot(page,'empty-category');
 await page.getByRole('button',{name:'Back to categories',exact:true}).click();await expect(page.getByTestId('explore-category-grid')).toBeVisible();await page.getByLabel('Services or businesses',{exact:true}).click();await expect(page.getByRole('button',{name:'Search',exact:true})).toBeVisible();await page.getByLabel('Services or businesses',{exact:true}).fill('κομμω');await expect(page.getByText('Suggested categories',{exact:true})).toBeVisible();await shot(page,'active-search');
 const before=calls.length;await page.getByLabel('Services or businesses',{exact:true}).fill('κούρεμα');expect(calls).toHaveLength(before);await page.getByLabel('Services or businesses',{exact:true}).press('Enter');await expect(page.getByText(business.name,{exact:true})).toBeVisible();expect(calls.at(-1)).toMatchObject({search:'κούρεμα'});
});

for(const failure of ['timeout','server'] as const)test(`marketplace ${failure} recovery retains explicit compound filters`,async({page})=>{
 let failing=false;const calls:Record<string,unknown>[]=[];await setup(page,async(r,q)=>{calls.push(q);if(!failing)return respond(r);return failure==='timeout'?r.abort('timedout'):r.fulfill({headers,status:503,json:{message:'unavailable'}});});
 await page.goto(href({city:'Limassol'}));await expect(page.getByText(business.name,{exact:true})).toBeVisible();await filters(page);await page.getByLabel('Service name',{exact:true}).fill('haircut');await page.getByLabel('Custom maximum (€)',{exact:true}).fill('15.25');failing=true;await apply(page);
 await expect(page.getByRole('alert')).toContainText('We could not load businesses.');expect(query(page)).toMatchObject({city:'Limassol',service:'haircut',maxPriceCents:1525});failing=false;await page.getByRole('button',{name:'Try again',exact:true}).click();await expect(page.getByText(business.name,{exact:true})).toBeVisible();for(const q of calls.slice(1))expect(q).toMatchObject({city:'Limassol',service:'haircut',maxPriceCents:1525});
 await page.reload();await filters(page);await expect(page.getByLabel('City',{exact:true})).toHaveValue('Limassol');await expect(page.getByLabel('Service name',{exact:true})).toHaveValue('haircut');await expect(page.getByLabel('Custom maximum (€)',{exact:true})).toHaveValue('15.25');
});

test('slow marketplace requests expose loading and preserve filters until recovery',async({page})=>{
 let release=()=>{};const held=new Promise<void>(r=>{release=r;});let pending=false;await setup(page,async(r,q)=>{if(q.service==='haircut'){pending=true;await held;}return respond(r).catch(()=>{});});await page.goto(href({city:'Limassol'}));await expect(page.getByText(business.name,{exact:true})).toBeVisible();await filters(page);await page.getByLabel('Service name',{exact:true}).fill('haircut');await apply(page);await expect.poll(()=>pending).toBe(true);expect(query(page)).toMatchObject({city:'Limassol',service:'haircut'});await expect(page.getByText('Loading businesses…',{exact:true})).toBeVisible();await expect(page.getByRole('link',{name:'Book now',exact:true})).toHaveCount(0);release();await expect(page.getByRole('link',{name:'Book now',exact:true})).toBeVisible();
});

test('compound filters, seven-day dates, exact cents and times apply atomically; Reset and Cancel preserve context',async({page,context})=>{
 await context.grantPermissions([]);expect(await page.evaluate(async()=>navigator.permissions?(await navigator.permissions.query({name:'geolocation'})).state:'denied')).toBe('denied');const calls:Record<string,unknown>[]=[];await setup(page,async(r,q)=>{calls.push(q);return respond(r);});await page.goto(href({city:'Lemeso',search:'haircut',dateFrom:'2026-12-10',dateTo:'2026-12-10',timeFrom:'17:00',timeTo:'19:00'}));await expect(page.getByText(business.name,{exact:true})).toBeVisible();
 await filters(page);const count=calls.length;await page.getByLabel('District',{exact:true}).fill('Limassol');await page.getByLabel('Service name',{exact:true}).fill('haircut');await page.getByLabel('Custom maximum (€)',{exact:true}).fill('15');await page.getByRole('radio',{name:'Choose dates',exact:true}).click();await page.getByTestId('explore-date-2026-12-10').click();await page.getByTestId('explore-date-2026-12-17').click();await apply(page,true);await expect(page.getByRole('alert')).toContainText('7 consecutive days');expect(calls).toHaveLength(count);
 await page.getByRole('button',{name:/^End date:/}).click();await page.getByTestId('explore-date-2026-12-10').click();await apply(page);await expect.poll(()=>calls.at(-1)).toMatchObject({city:'Lemeso',district:'Limassol',service:'haircut',maxPriceCents:1500,dateFrom:'2026-12-10',dateTo:'2026-12-10',timeFrom:'17:00',timeTo:'19:00',cursor:null});
 await filters(page);await page.getByRole('button',{name:'Reset filters',exact:true}).click();await page.getByRole('button',{name:'Cancel',exact:true}).click();await expect(page).toHaveURL(/\/explore\?/);expect(query(page).maxPriceCents).toBe(1500);
 await filters(page);await page.getByRole('button',{name:'Reset filters',exact:true}).click();await apply(page);await expect.poll(()=>calls.at(-1)).toMatchObject({city:'Lemeso',search:'haircut',district:'',service:'',maxPriceCents:null,dateFrom:null,dateTo:null,timeFrom:'00:00',timeTo:'24:00',cursor:null});
});

test('quick filters synchronize with advanced filters and native price/date/time selections',async({page})=>{
 const calls:Record<string,unknown>[]=[];await setup(page,async(r,q)=>{calls.push(q);return respond(r);});await page.goto(href({city:'Limassol',search:'haircut'}));await expect(page.getByText(business.name,{exact:true})).toBeVisible();await page.getByRole('button',{name:'Today',exact:true}).click();await page.getByRole('button',{name:'Under €15',exact:true}).click();await expect.poll(()=>calls.at(-1)).toMatchObject({dateFrom:'2026-12-03',dateTo:'2026-12-03',maxPriceCents:1499,cursor:null});await filters(page);await expect(page.getByRole('radio',{name:'Today',exact:true})).toBeChecked();await expect(page.getByLabel('Custom maximum (€)',{exact:true})).toHaveValue('14.99');await shot(page,'advanced-filters');
 await page.getByRole('slider',{name:'Maximum price',exact:true}).fill('35');await shot(page,'price-selection');await page.getByRole('radio',{name:'Choose dates',exact:true}).click();await page.getByTestId('explore-date-2026-12-10').click();await page.getByTestId('explore-date-2026-12-12').click();await expect(page.getByTestId('explore-date-2026-12-12')).toHaveAttribute('aria-pressed','true');await page.getByRole('button',{name:/^Start date:/}).scrollIntoViewIfNeeded();await shot(page,'date-selection');await page.getByRole('radio',{name:'Morning · 09:00–12:00',exact:true}).click();await shot(page,'price-date-time');await apply(page);await expect.poll(()=>calls.at(-1)).toMatchObject({maxPriceCents:3500,dateFrom:'2026-12-10',dateTo:'2026-12-12',timeFrom:'09:00',timeTo:'12:00'});
 await filters(page);await page.getByRole('radio',{name:'Any date',exact:true}).click();await page.getByRole('button',{name:'Any price',exact:true}).click();await apply(page);await expect(page.getByRole('button',{name:'Today',exact:true})).toHaveAttribute('aria-pressed','false');
});

test('marketplace distinguishes no businesses, no appointments, rate limiting and network failure',async({page})=>{
 let state='no_businesses';await setup(page,async r=>state==='error'?r.abort('failed'):state==='rate'?r.fulfill({headers,status:429,json:{message:'RATE_LIMITED'}}):respond(r,state));await page.goto(href({search:'unmatched'}));await expect(page.getByText('No matches just yet',{exact:true})).toBeVisible();state='no_slots';await page.getByRole('button',{name:'Refresh results',exact:true}).click();await expect(page.getByText('Businesses match, but no appointments are available for these filters.',{exact:true})).toBeVisible();await shot(page,'no-appointments');state='rate';await page.getByRole('button',{name:'Refresh results',exact:true}).click();await expect(page.getByRole('alert')).toContainText('Too many');state='error';await page.getByRole('button',{name:'Try again',exact:true}).click();await expect(page.getByRole('alert')).toContainText('Could not refresh');state='results';await page.getByRole('button',{name:'Try again',exact:true}).click();await expect(page.getByText(business.name,{exact:true})).toBeVisible();
});

// Keep the next-page response pending so automatic FlatList paging cannot remove
// the manual control before its click; request-count/deduplication assertions still apply.
test('obsolete responses cannot replace a newer query; failed pages and refresh retain deduplicated filter-bound results',async({page})=>{
 let release=()=>{},releaseMore=()=>{};const held=new Promise<void>(r=>{release=r;}),heldMore=new Promise<void>(r=>{releaseMore=r;});let oldStarted=false;let failing=false;const calls:Record<string,unknown>[]=[];await setup(page,async(r,q)=>{calls.push(q);if(q.city==='Old'){oldStarted=true;await held;return respond(r).catch(()=>{});}if(failing)return r.abort('failed');if(q.cursor)await heldMore;return respond(r,'results',q.cursor?[result,{...result,business:{...business,id:'30000000-0000-4000-8000-000000000098',name:'Second fixture'}}]:[result],q.cursor?'next-fixture-cursor':'next-fixture-cursor');});
 await page.goto(href({city:'Old'}));await expect.poll(()=>oldStarted).toBe(true);await filters(page);await page.getByLabel('City',{exact:true}).fill('Current');await apply(page);await expect(page.getByText(business.name,{exact:true})).toBeVisible();release();await requestMore(page,()=>calls.some(q=>q.city==='Current'&&q.cursor==='next-fixture-cursor'));releaseMore();await expect.poll(()=>calls.some(q=>q.city==='Current'&&q.cursor==='next-fixture-cursor')).toBe(true);await expect(page.getByTestId(`explore-result-${business.id}`)).toHaveCount(1);await expect(page.getByText('Second fixture',{exact:true})).toBeVisible();expect(calls.filter(q=>q.city==='Current'&&q.cursor==='next-fixture-cursor')).toHaveLength(1);expect(calls.at(-1)).toMatchObject({city:'Current',limit:12});
 failing=true;await page.getByRole('button',{name:'Refresh results',exact:true}).click();await expect(page.getByRole('alert')).toBeVisible();await expect(page.getByText(business.name,{exact:true})).toBeVisible();failing=false;await page.getByRole('button',{name:'Try again',exact:true}).click();await expect(page.getByRole('alert')).toHaveCount(0);
});

test('selected marketplace offer opens exact booking selection and still requires explicit review',async({page})=>{
 await setup(page);for(const name of ['get_public_business','get_booking_inventory','get_marketplace_profile','search_available_appointments','get_availability_days'])await page.route(`**/rest/v1/rpc/${name}`,r=>r.fulfill({headers,json:name==='get_public_business'?business:name==='get_booking_inventory'?inventory:name==='get_marketplace_profile'?{policy,branches:[]}:name==='get_availability_days'?{serverNow:'2026-12-03T00:00:00Z',timezone:'Europe/Nicosia',days:[{date:'2026-12-10',state:'available'}]}:{offers:[offer],nextCursor:null}}));
 await page.goto(href({city:'Limassol',search:'haircut'}));const link=page.getByRole('link',{name:'Book now',exact:true});await expect(link).toHaveAttribute('href',new RegExp(`serviceId=${option.serviceId}`));await shot(page,'search-results');await link.click();await expect(page).toHaveURL(new RegExp(`locationId=${option.locationId}`));await expect(page).toHaveURL(new RegExp(`staffId=${option.staffId}`));await expect(page.getByRole('button',{name:'Review appointment',exact:true})).toBeEnabled();await expect(page.getByRole('button',{name:'Confirm booking',exact:true})).toHaveCount(0);await page.getByRole('button',{name:'Review appointment',exact:true}).click();await expect(page.getByText('Payment at the venue. No card details required.',{exact:true}).last()).toBeVisible();await page.getByRole('link',{name:'Return to discovery',exact:true}).first().click();expect(query(page)).toMatchObject({city:'Limassol',search:'haircut'});
});

test('distance requires valid supplied origin; invalid drafts and saved filters never broaden search',async({page})=>{
 const calls:Record<string,unknown>[]=[];await setup(page,async(r,q)=>{calls.push(q);return respond(r);});await page.goto(href({city:'Limassol'}));await filters(page);await expect(page.getByRole('radio',{name:'Distance',exact:true})).toBeDisabled();await expect(page.getByLabel('Your latitude (optional)',{exact:true})).toHaveCount(0);await page.getByRole('button',{name:'Cancel',exact:true}).click();await expect(page).toHaveURL(/\/explore\?/);
 await page.goto(href({city:'Limassol',originLatitude:34.67,originLongitude:33.04}));await filters(page);await page.getByRole('radio',{name:'Distance',exact:true}).click();await apply(page);await expect.poll(()=>calls.at(-1)).toMatchObject({sort:'distance',originLatitude:34.67,originLongitude:33.04});await filters(page);const count=calls.length;await page.getByLabel('Custom maximum (€)',{exact:true}).fill('15.999');await apply(page,true);await expect(page.getByRole('alert')).toContainText('invalid');expect(calls).toHaveLength(count);await page.getByRole('button',{name:'Cancel',exact:true}).click();await expect(page).toHaveURL(/\/explore\?/);
 await page.goto(href({dateFrom:'2026-12-10',maxPriceCents:1500}));await expect(page.getByRole('alert')).toContainText('invalid');expect(calls).toHaveLength(count);await expect(page.getByRole('button',{name:'Filters',exact:true})).toBeDisabled();await expect(page.getByRole('button',{name:'Today',exact:true})).toBeDisabled();await page.getByRole('button',{name:'Back to categories',exact:true}).last().click();await expect(page.getByTestId('explore-category-grid')).toBeVisible();
});

test('all supported sorts remain canonical and no-offer cards never invent times or booking actions',async({page})=>{
 const calls:Record<string,unknown>[]=[];await setup(page,async(r,q)=>{calls.push(q);return respond(r,'results',[{...result,offer:null}]);});await page.goto(href({city:'Limassol'}));await expect(page.getByRole('link',{name:'View availability',exact:true})).toBeVisible();await expect(page.getByRole('link',{name:'Book now',exact:true})).toHaveCount(0);for(const [sort,label] of [['relevance','Relevance'],['earliest','Earliest availability'],['price','Lowest price']]){await page.getByRole('button',{name:'Sort by',exact:true}).click();await page.getByRole('radio',{name:label!,exact:true}).click();await apply(page);await expect.poll(()=>query(page)).toMatchObject({sort});await expect.poll(()=>calls.at(-1)).toMatchObject({sort});}
 const identity=page.getByRole('link',{name:`View business: ${business.name}`,exact:true});await expect(identity).toHaveAttribute('href',/discovery=/);const availability=page.getByRole('link',{name:'View availability',exact:true});await expect(availability).toHaveAttribute('href',new RegExp(`locationId=${option.locationId}.*serviceId=${option.serviceId}`));
});

test('Explore Greek dark and narrow layouts keep accessible controls, focus trapping and no overflow',async({page})=>{
 await setup(page);await page.goto(href({city:'Limassol'}));await expect(page.getByText(business.name,{exact:true})).toBeVisible();await page.getByRole('tab',{name:'Profile',exact:true}).click();await page.getByRole('button',{name:'Language',exact:true}).click();await page.getByRole('button',{name:'Σκοτεινή',exact:true}).click();await page.getByRole('tab',{name:/Αναζήτηση|Εξερεύνηση/}).click();await expect(page.getByLabel('Υπηρεσίες ή επιχειρήσεις',{exact:true})).toBeVisible();await shot(page,'greek-dark');
 for(const width of [320,390,768]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);}const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(audit.violations).toEqual([]);
 await page.getByRole('button',{name:/^Φίλτρα/}).click();const dialog=page.getByRole('dialog',{name:'Φίλτρα',exact:true});await expect(dialog).toBeVisible();await shot(page,'greek-dark-filters');await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(page.getByRole('button',{name:/^\u03a6\u03af\u03bb\u03c4\u03c1\u03b1/})).toBeFocused();
});

test('live Home uses marketplace categories and actual today queries',async({page})=>{
 const queries:Record<string,unknown>[]=[];
 await setup(page,async(r,q)=>{queries.push(q);return respond(r);});await page.goto('/?preview=live');
 await expect(page.getByText('Available today',{exact:true})).toBeVisible();await expect.poll(()=>queries.some(q=>q.dateFrom==='2026-12-03'&&q.dateTo==='2026-12-03'&&q.sort==='earliest')).toBe(true);
 await expect(page.getByText(business.name,{exact:true}).first()).toBeVisible();await expect(page.getByText('Forma Studio',{exact:true})).toHaveCount(0);
 const retained={city:'Lemeso',district:'Limassol',service:'haircut',maxPriceCents:1500};const start=queries.length;
 await page.goto(`/?preview=live&discovery=${encodeURIComponent(JSON.stringify(retained))}`);
 await expect.poll(()=>queries.slice(start).find(q=>q.dateFrom==='2026-12-03')).toMatchObject(retained);
 const future=queries.length;await page.goto(`/?preview=live&discovery=${encodeURIComponent(JSON.stringify({...retained,dateFrom:'2026-12-10',dateTo:'2026-12-10'}))}`);
 await expect(page.getByText(business.name,{exact:true}).first()).toBeVisible();expect(queries.slice(future).every(q=>q.dateFrom==='2026-12-10')).toBe(true);await expect(page.getByText('Available today',{exact:true})).toHaveCount(0);
});

test('published covers use the media proxy, with neutral fallback on failure',async({page})=>{
 let cover='90000000-0000-4000-8000-000000000099';let failed=false;
 await setup(page,r=>respond(r,'results',[{...result,business:{...business,media:[{id:cover,kind:'cover'}]}}]));
 await page.route(`**/api/business-media/**`,async r=>failed?r.abort('failed'):r.fulfill({headers,contentType:'image/jpeg',body:await readFile('apps/mobile/assets/photos/studio.jpg')}));
 await page.goto(href({city:'Limassol',search:'haircut'}));await expect(page.getByRole('img',{name:business.name,exact:true})).toBeVisible();await shot(page,'results-cover');
 failed=true;await page.reload();await expect(page.getByText('Photo not available',{exact:true})).toBeVisible();failed=false;cover='90000000-0000-4000-8000-000000000098';await page.getByRole('button',{name:'Refresh results',exact:true}).click();await expect(page.getByRole('img',{name:business.name,exact:true})).toBeVisible();
});

test('pagination failure retries the same cursor without losing valid results or duplicating businesses',async({page})=>{
 let failed=true;const cursors:unknown[]=[];await setup(page,async(r,q)=>{cursors.push(q.cursor);if(q.cursor&&failed)return r.abort('failed');return respond(r,'results',[result],q.cursor?null:'second-page');});await page.goto(href({city:'Limassol'}));await expect(page.getByText(business.name,{exact:true})).toBeVisible();await requestMore(page,()=>cursors.includes('second-page'));await expect(page.getByRole('alert')).toContainText('Could not load more businesses.');await expect(page.getByTestId(`explore-result-${business.id}`)).toHaveCount(1);failed=false;await page.getByRole('button',{name:'Try again',exact:true}).click();await expect(page.getByRole('alert')).toHaveCount(0);await expect(page.getByTestId(`explore-result-${business.id}`)).toHaveCount(1);expect(cursors).toEqual([null,'second-page','second-page']);
});
