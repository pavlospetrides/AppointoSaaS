import { expect,test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import type { PublicBusiness } from '@rantelio/contracts';

const fictional:PublicBusiness={reviewCount:0,averageRating:null,
  id:'30000000-0000-4000-8000-000000000099',slug:'fictional-browser-studio',name:'Fictional Browser Studio',description:'An explicitly fictional browser test fixture.',
  categoryId:'20000000-0000-4000-8000-000000000001',categorySlug:'hair',categoryName:{en:'Hair & beauty',el:'Μαλλιά και ομορφιά'},
  publicContact:{phone:'+357 22000000',email:'',website:''},verificationState:'unverified',status:'published',media:[],services:[],staff:[],
  location:{id:'40000000-0000-4000-8000-000000000099',address:'1 Fictional Road',city:'Limassol',district:'Limassol',latitude:null,longitude:null,timezone:'Europe/Nicosia'},
};
const categories=[{id:fictional.categoryId,slug:fictional.categorySlug,name:fictional.categoryName}];

const result={business:fictional,service:{id:'50000000-0000-4000-8000-000000000099',name:'Fictional haircut',priceCents:1500,durationMinutes:30},location:{id:fictional.location!.id,address:fictional.location!.address,city:'Limassol',district:'Limassol'},offer:null};
test('real directory reports network errors and retries without substituting preview providers',async({page})=>{
  let fail=true;
  await page.route('**/api/catalogue?**',route=>route.fulfill({json:{businesses:[],categories}}));
  await page.route('**/api/marketplace?**',route=>fail?route.abort('failed'):route.fulfill({json:{results:[],nextCursor:null,state:'no_businesses'}}));
  await page.goto('/explore');
  await expect(page.getByRole('main').getByRole('alert')).toContainText('We could not load businesses.');
  await expect(page.getByRole('heading',{name:'Forma Studio'})).toHaveCount(0);
  fail=false;await page.getByRole('button',{name:'Try again',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('No published businesses match these filters.');
  await expect(page.locator('.provider-card')).toHaveCount(0);
  await expect(page.getByRole('link',{name:'Demo preview'})).toHaveAttribute('href','/explore?preview=synthetic');
});

test('real directory filters use bounded requests and link canonical profiles without fabricated booking details',async({page})=>{
  const requests:string[]=[];
  await page.route('**/api/catalogue?**',route=>route.fulfill({json:{businesses:[],categories}}));
  await page.route('**/api/marketplace?**',route=>{requests.push(route.request().url());return route.fulfill({json:{results:[result],nextCursor:null,state:'results'}});});
  await page.goto('/explore');
  await expect(page.getByRole('heading',{name:fictional.name})).toBeVisible();
  await expect(page.getByRole('link',{name:fictional.name})).toHaveAttribute('href',new RegExp(`/book/${fictional.slug}\\?locationId=`));
  await expect(page.locator('.provider-card')).toContainText('Book an appointment');
  await expect(page.locator('.provider-card')).toContainText('€15');
  await page.getByRole('searchbox',{name:'Search'}).fill('Fictional');
  await page.getByRole('textbox',{name:'Municipality (exact)',exact:true}).fill('Limassol');
  await page.getByRole('combobox',{name:'What are you looking for?',exact:true}).selectOption('hair');
  await page.getByRole('button',{name:'Search',exact:true}).click();
  await expect.poll(()=>requests.some(value=>{const q=JSON.parse(new URL(value).searchParams.get('filters')!);return q.search==='Fictional'&&q.city==='Limassol'&&q.category==='hair'&&q.limit===24;})).toBe(true);
});

test('real directory preserves Greek dark appearance and responsive accessibility',async({page})=>{
  await page.route('**/api/catalogue?**',route=>route.fulfill({json:{businesses:[],categories}}));
  await page.route('**/api/marketplace?**',route=>route.fulfill({json:{results:[result],nextCursor:null,state:'results'}}));
  await page.setViewportSize({width:390,height:844});
  await page.goto('/explore');
  await expect(page.getByRole('heading',{name:fictional.name})).toBeVisible();
  await page.getByRole('button',{name:'Language',exact:true}).click();
  await page.getByRole('button',{name:'Σκοτεινή',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Ανακαλύψτε επιχειρήσεις'})).toBeVisible();
  await expect(page.locator('.preview-root')).toHaveAttribute('data-theme','dark');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1)).toBe(false);
  const results=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
  expect(results.violations).toEqual([]);
});
