import { expect,test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import type { PublicBusiness } from '@rantelio/contracts';

const fictional:PublicBusiness={
  id:'30000000-0000-4000-8000-000000000099',slug:'fictional-browser-studio',name:'Fictional Browser Studio',description:'An explicitly fictional browser test fixture.',
  categoryId:'20000000-0000-4000-8000-000000000001',categorySlug:'hair',categoryName:{en:'Hair & beauty',el:'Μαλλιά και ομορφιά'},
  publicContact:{phone:'+357 22000000',email:'',website:''},verificationState:'unverified',status:'published',media:[],services:[],staff:[],
  location:{id:'40000000-0000-4000-8000-000000000099',address:'1 Fictional Road',city:'Limassol',district:'Limassol',latitude:null,longitude:null,timezone:'Europe/Nicosia'},
};
const categories=[{id:fictional.categoryId,slug:fictional.categorySlug,name:fictional.categoryName}];

test('real directory reports network errors and retries without substituting preview providers',async({page})=>{
  let fail=true;
  await page.route('**/api/catalogue?**',route=>fail?route.abort('failed'):route.fulfill({json:{businesses:[],categories}}));
  await page.goto('/explore');
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Business information could not be loaded');
  await expect(page.getByRole('heading',{name:'Forma Studio'})).toHaveCount(0);
  fail=false;await page.getByRole('button',{name:'Try again',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('No published businesses match these filters.');
  await expect(page.locator('.provider-card')).toHaveCount(0);
  await expect(page.getByRole('link',{name:'Open synthetic preview'})).toHaveAttribute('href','/explore?preview=synthetic');
});

test('real directory filters use bounded requests and link canonical profiles without fabricated booking details',async({page})=>{
  const requests:string[]=[];
  await page.route('**/api/catalogue?**',route=>{requests.push(route.request().url());return route.fulfill({json:{businesses:[fictional],categories}});});
  await page.goto('/explore');
  await expect(page.getByRole('heading',{name:fictional.name})).toBeVisible();
  await expect(page.getByRole('link',{name:fictional.name})).toHaveAttribute('href',`/book/${fictional.slug}`);
  await expect(page.locator('.provider-card')).toContainText('Appointments are not available yet.');
  await expect(page.locator('.provider-card')).not.toContainText('€');
  await page.getByRole('searchbox',{name:'Business name'}).fill('Fictional');
  await page.getByRole('textbox',{name:'City',exact:true}).fill('Limassol');
  await page.getByRole('combobox',{name:'Category',exact:true}).selectOption('hair');
  await expect.poll(()=>requests.some(value=>{const url=new URL(value);return url.searchParams.get('search')==='Fictional'&&url.searchParams.get('city')==='Limassol'&&url.searchParams.get('category')==='hair';})).toBe(true);
});

test('real directory preserves Greek dark appearance and responsive accessibility',async({page})=>{
  await page.route('**/api/catalogue?**',route=>route.fulfill({json:{businesses:[fictional],categories}}));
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
