import {test,expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import {fixtureBusiness as business,fixtureOffer as offer,fixtureOption as option} from './customer-booking-fixture';

const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, apikey, x-client-info, content-type','access-control-allow-methods':'GET, POST, OPTIONS'};
const result={business,service:{id:option.serviceId,name:option.serviceName,priceCents:option.priceCents,durationMinutes:option.durationMinutes},location:{id:option.locationId,address:option.address,city:option.city,district:option.district},offer:null,distanceMeters:null};
async function setup(page:Page,fail:()=>boolean=()=>false){
  const queries:Record<string,unknown>[]=[];
  // Every hosted call is intercepted. Explicit fixtures cannot mutate the catalogue.
  await page.route('https://pdraombytacqqseueuvf.supabase.co/**',r=>r.abort('blockedbyclient'));
  await page.route('**/rest/v1/rpc/list_marketplace_categories',r=>r.fulfill({headers,json:[{id:business.categoryId,slug:'hair',name:{en:'Hair salons',el:'Κομμωτήρια'}},{id:'20000000-0000-4000-8000-000000000002',slug:'fitness',name:{en:'Fitness',el:'Γυμναστική'}}]}));
  await page.route('**/rest/v1/rpc/search_marketplace',r=>{
    if(r.request().method()==='OPTIONS')return r.fulfill({headers,status:204});
    const q=r.request().postDataJSON().filters;queries.push(q);
    if(fail())return r.fulfill({headers,status:503,json:{message:'MARKETPLACE_UNAVAILABLE'}});
    if(q.dateFrom)return r.fulfill({headers,json:{results:[{...result,offer}],nextCursor:null,state:'results'}});
    const results=q.cursor?[result,{...result,business:{...business,id:'30000000-0000-4000-8000-000000000098',slug:'second-fixture',name:'Second fictional fixture'}}]:[result];
    return r.fulfill({headers,json:{results,nextCursor:q.cursor?null:'home-next',state:'results'}});
  });
  return queries;
}
test('Home preserves search, city, category, notification and disabled assistant routes',async({page})=>{
  const queries=await setup(page);
  const response=await page.goto('/?preview=live');expect(response?.status()).toBe(200);
  await expect(page.getByText('Make time for you.',{exact:true})).toBeVisible();
  await expect(page.getByText(business.name,{exact:true}).first()).toBeVisible();
  await page.getByLabel('What are you looking for?',{exact:true}).fill('haircut');await page.getByLabel('What are you looking for?',{exact:true}).press('Enter');
  await expect(page).toHaveURL(/\/explore\?discovery=/);expect(JSON.parse(new URL(page.url()).searchParams.get('discovery')!)).toMatchObject({search:'haircut',city:'Limassol'});
  await page.goto('/?preview=live');await page.getByRole('link',{name:'Hair salons',exact:true}).click();
  await expect(page).toHaveURL(/\/explore\?discovery=/);
  expect(JSON.parse(new URL(page.url()).searchParams.get('discovery')!)).toMatchObject({category:'hair',city:'Limassol'});
  await page.goto('/?preview=live');await page.getByRole('button',{name:'Choose your city: Limassol',exact:true}).click();await page.getByRole('button',{name:'Nicosia',exact:true}).click();
  await expect.poll(()=>queries.some(q=>q.city==='Nicosia'&&q.cursor===null)).toBe(true);
  await page.getByRole('link',{name:'Notifications',exact:true}).click();await expect(page).toHaveURL(/\/notifications/);
  await page.goto('/?preview=live');await page.getByRole('link',{name:'Your AI assistant. AI search is not available yet',exact:true}).click();await expect(page).toHaveURL(/\/assistant/);
  // An unauthenticated assistant retains its existing auth/feature gates.
  await expect(page.getByRole('button',{name:'Search appointments',exact:true})).toHaveCount(0);
});
test('Home loads distinct feed pages, retains failed-refresh content and retries',async({page})=>{
  let failing=false;const queries=await setup(page,()=>failing);await page.goto('/?preview=live');
  await expect(page.getByText(business.name,{exact:true}).first()).toBeVisible();
  await page.getByRole('button',{name:'Refresh businesses',exact:true}).scrollIntoViewIfNeeded();
  await expect.poll(()=>queries.some(q=>q.cursor==='home-next')).toBe(true);
  // One Near you card, one Today card, one feed card. The repeated page entry is deduplicated.
  await expect(page.getByRole('link',{name:`View business: ${business.name}`,exact:true})).toHaveCount(3);
  await expect(page.getByTestId(`home-feed-${business.id}`)).toHaveCount(1);
  await expect(page.getByTestId('home-feed-30000000-0000-4000-8000-000000000098')).toHaveCount(1);
  failing=true;await page.getByRole('button',{name:'Refresh businesses',exact:true}).click();
  await expect(page.getByRole('alert').filter({hasText:'We could not load businesses.'}).last()).toBeVisible();
  await expect(page.getByText(business.name,{exact:true}).last()).toBeVisible();
  failing=false;await page.getByRole('button',{name:'Try again',exact:true}).last().click();
  await expect(page.getByRole('alert').filter({hasText:'We could not load businesses.'})).toHaveCount(0);
});
test('Home English and Greek, light and dark screenshots have no horizontal overflow',async({page})=>{
  await setup(page);await mkdir('docs/evidence/d01-home',{recursive:true});
  await page.goto('/?preview=synthetic');await expect(page.getByText('Demo preview',{exact:true})).toBeVisible();
  await expect(page.getByText('Forma Studio',{exact:true}).first()).toBeVisible();
  await page.screenshot({path:'docs/evidence/d01-home/en-light-synthetic.png'});
  await page.getByRole('tab',{name:'Profile',exact:true}).click();
  await page.getByRole('button',{name:'Language',exact:true}).click();
  await page.getByRole('button',{name:'Σκοτεινή',exact:true}).click();
  await page.getByRole('tab',{name:'Αρχική',exact:true}).click();
  await expect(page.getByText('Βρες χρόνο για σένα.',{exact:true})).toBeVisible();
  await page.screenshot({path:'docs/evidence/d01-home/el-dark-synthetic.png'});
  await page.setViewportSize({width:320,height:740});await page.screenshot({path:'docs/evidence/d01-home/el-dark-small-synthetic.png'});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  await page.setViewportSize({width:430,height:932});await page.screenshot({path:'docs/evidence/d01-home/el-dark-large-synthetic.png'});
});
test('Home empty, failure and image fallback remain usable and accessible',async({page})=>{
  let failing=true;await setup(page,()=>failing);await page.goto('/?preview=live');
  await expect(page.getByText('We could not load businesses. Check your connection and try again.',{exact:true}).last()).toBeVisible();
  await expect(page.getByText('No published businesses match these filters.',{exact:true})).toHaveCount(0);
  failing=false;await page.getByRole('button',{name:'Try again',exact:true}).last().click();await expect(page.getByText(business.name,{exact:true}).first()).toBeVisible();
  await expect(page.getByText('No cover photo yet',{exact:true}).first()).toBeVisible();
  const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(audit.violations).toEqual([]);
  await page.route('**/rest/v1/rpc/search_marketplace',r=>r.fulfill({headers,json:{results:[],nextCursor:null,state:'no_businesses'}}));
  await page.reload();await expect(page.getByText('No published businesses match these filters.',{exact:true})).toBeVisible();
  await page.screenshot({path:'docs/evidence/d01-home/live-empty.png'});
});
