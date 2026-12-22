import { expect,test } from '@playwright/test';
import type { PublicBusiness } from '@rantelio/contracts';
import {profileCopy} from '../../packages/i18n/src/business-profile';
import {previewPlatformCategories} from '../../packages/preview/src/platform-taxonomy';

const fictional:PublicBusiness={reviewCount:0,averageRating:null,
  id:'30000000-0000-4000-8000-000000000099',slug:'fictional-mobile-browser',name:'Fictional Mobile Browser Studio',description:'An explicitly fictional browser test fixture.',
  categoryId:'20000000-0000-4000-8000-000000000001',categorySlug:'hair',categoryName:{en:'Hair & beauty',el:'Μαλλιά και ομορφιά'},
  publicContact:{phone:'+357 22000000',email:'',website:''},verificationState:'unverified',status:'published',media:[],services:[],staff:[],
  location:{id:'40000000-0000-4000-8000-000000000099',address:'1 Fictional Road',city:'Limassol',district:'Limassol',latitude:null,longitude:null,timezone:'Europe/Nicosia'},
};
const result={business:fictional,service:{id:'50000000-0000-4000-8000-000000000099',name:'Fictional haircut',priceCents:1500,durationMinutes:30},location:{id:fictional.location!.id,address:fictional.location!.address,city:'Limassol',district:'Limassol'},offer:null};
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, apikey, x-client-info, content-type','access-control-allow-methods':'POST, OPTIONS'};

// Every remote call must be explicitly fulfilled below. The configured key is fictional.
test.beforeEach(async({page})=>{
  await page.route('https://pdraombytacqqseueuvf.supabase.co/**',route=>route.abort('blockedbyclient'));
});

test('mobile live catalogue retries network failures and hides stale results when new filters fail',async({page})=>{
  let fail=true;const queries:Record<string,unknown>[]=[];
  await page.route('**/rest/v1/rpc/list_platform_categories',route=>route.fulfill({headers,json:previewPlatformCategories}));
  await page.route('**/rest/v1/rpc/list_marketplace_categories',route=>route.fulfill({headers,json:[{id:fictional.categoryId,slug:fictional.categorySlug,name:fictional.categoryName}]}));
  await page.route('**/rest/v1/rpc/search_marketplace',route=>{
    if(route.request().method()==='OPTIONS')return route.fulfill({headers,status:204});
    queries.push(route.request().postDataJSON() as Record<string,unknown>);
    return fail?route.abort('failed'):route.fulfill({headers,json:{results:[result],nextCursor:null,state:'results'}});
  });
  await page.goto('/explore?preview=live&query=');
  await expect(page.getByRole('alert')).toContainText('We could not load businesses.');
  await expect(page.getByText('Forma Studio',{exact:true})).toHaveCount(0);
  fail=false;await page.getByRole('button',{name:'Try again',exact:true}).click();
  await expect(page.getByRole('link',{name:`View business: ${fictional.name}`,exact:true})).toBeVisible();
  await expect(page.getByText('Demo preview',{exact:true})).toHaveCount(0);
  await page.getByRole('textbox',{name:'Services or businesses',exact:true}).fill('Different');
  await page.getByRole('textbox',{name:'Services or businesses',exact:true}).press('Enter');
  await page.getByRole('button',{name:/^Filters/}).click();
  await page.getByRole('textbox',{name:'City',exact:true}).fill('Nicosia');
  fail=true;await page.getByRole('button',{name:'Apply filters',exact:true}).click();
  await expect(page.getByRole('alert')).toContainText('We could not load businesses.');
  await expect(page.getByText(fictional.name,{exact:true})).toHaveCount(0);
  expect(queries.at(-1)).toMatchObject({filters:{search:'Different',city:'Nicosia',limit:12,cursor:null}});
});

test('mobile live profile uses canonical slugs and offers no fabricated booking availability',async({page})=>{
  let business=fictional;
  await page.route('**/rest/v1/rpc/get_public_business',route=>route.fulfill({headers,json:business}));
  await page.route('**/rest/v1/rpc/search_marketplace',route=>route.fulfill({headers,json:{results:[{...result,distanceMeters:null}],nextCursor:null,state:'results'}}));
  // Preferences remain in Profile. Navigate through hydrated controls so the
  // Greek/dark context survives the compact business header's client navigation.
  await page.goto('/profile?preview=live');
  await page.getByRole('button',{name:'Language',exact:true}).click();
  await page.getByRole('button',{name:'Σκοτεινή',exact:true}).click();
  await page.getByRole('tab',{name:'Αρχική',exact:true}).click();
  await page.locator(`a[href^="/business/${fictional.slug}"]`).first().click();
  await expect(page.getByRole('heading',{name:fictional.name,exact:true}).last()).toBeVisible();
  await expect(page.getByText(profileCopy.el.noServices,{exact:true}).first()).toBeVisible();
  await expect(page.locator(`a[href^="/booking/${fictional.slug}/"]`)).toHaveCount(0);
  await expect(page.getByRole('link',{name:profileCopy.el.bookAppointment,exact:true})).toHaveCount(0);
  await expect(page.getByText('No reviews in this preview',{exact:true})).toHaveCount(0);
  await expect(page.getByText('Μη επαληθευμένη',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1)).toBe(false);
  // Positive counterpart: only eligible returned inventory exposes this exact
  // existing canonical booking route; no appointment availability is invented.
  const serviceId='50000000-0000-4000-8000-000000000099';const staffId='60000000-0000-4000-8000-000000000099';
  business={...fictional,services:[{id:serviceId,categoryId:fictional.categoryId,name:'Fictional eligible service',description:'Actual-shaped public fixture',priceCents:1500,durationMinutes:30,locationIds:[fictional.location!.id],staffIds:[staffId]}],staff:[{id:staffId,name:'Fictional professional',serviceIds:[serviceId],locationIds:[fictional.location!.id]}]};
  await page.getByRole('button',{name:profileCopy.el.back,exact:true}).click();
  await page.locator(`a[href^="/business/${fictional.slug}"]`).first().click();
  const booking=page.getByRole('link',{name:profileCopy.el.bookAppointment,exact:true});
  await expect(booking).toBeVisible();await expect(booking).toHaveCount(1);
  const canonical=new URL((await booking.getAttribute('href'))!,'https://rantelio.invalid');
  expect(canonical.pathname).toBe(`/booking/${fictional.slug}/service`);
  expect(JSON.parse(canonical.searchParams.get('discovery')!)).toMatchObject({city:'',district:'Limassol'});
  await booking.click();
  await expect(page).toHaveURL(new RegExp(`/booking/${fictional.slug}/service(?:\\?|$)`));
});

test('mobile unpublished or unknown profile remains missing without synthetic fallback',async({page})=>{
  await page.route('**/rest/v1/rpc/get_public_business',route=>route.fulfill({headers,json:null}));
  await page.goto('/business/fictional-missing?preview=live');
  await expect(page.getByText('This published business could not be found.',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Appointments are not available yet',exact:true})).toHaveCount(0);
  await expect(page.getByText('Forma Studio',{exact:true})).toHaveCount(0);
});

test('mobile profile network failure is unavailable rather than a not-found response',async({page})=>{
  await page.route('**/rest/v1/rpc/get_public_business',route=>route.abort('failed'));
  await page.goto('/business/fictional-offline?preview=live');
  await expect(page.getByRole('alert')).toContainText('We could not load businesses.');
  await expect(page.getByText('This published business could not be found.',{exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Appointments are not available yet',exact:true})).toHaveCount(0);
});
