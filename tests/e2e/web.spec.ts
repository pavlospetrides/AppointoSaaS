import { expect,test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir } from 'node:fs/promises';

test('health endpoint honestly reports unconfigured database without exposing environment details',async({request})=>{
 const response=await request.get('/api/health');
 expect(response.status()).toBe(503);
 expect(response.headers()['cache-control']).toBe('no-store');
 expect(response.headers()['x-content-type-options']).toBe('nosniff');
 expect(await response.json()).toEqual({status:'unavailable',database:'not_checked'});
});

test('search cards display and sort matching prices, then restore provider starting prices',async ({ page }) => {
  await page.goto('/explore?preview=synthetic');
  const cards = page.locator('.provider-card');
  const forma = cards.filter({ has:page.getByRole('heading',{ name:'Forma Studio' }) });
  await expect(forma.locator('strong')).toHaveText('€15');
  await page.getByRole('searchbox').fill('colour');
  await expect(cards).toHaveCount(1);
  await expect(forma.locator('strong')).toHaveText('€65');
  await page.getByRole('searchbox').fill('co');
  await page.getByLabel('Sort by').selectOption('price');
  await expect(cards.locator('h3')).toHaveText(['Paws & Company','Luma Learning','Forma Studio']);
  await expect(cards.locator('strong')).toHaveText(['€12','€25','€65']);
  await page.getByRole('searchbox').fill('');
  await expect(cards.locator('h3')).toHaveText(['Paws & Company','Forma Studio','Motion House','Luma Learning']);
  await expect(forma.locator('strong')).toHaveText('€15');
});

test('discovery respects Greek search, price, category and explicit widening',async ({ page }) => {
  await page.goto('/explore?preview=synthetic');
  await page.getByRole('searchbox').fill('κουρεμα');
  await page.getByLabel('Maximum price (€)').fill('15');
  await expect(page.locator('.provider-card')).toHaveCount(1);
  await expect(page.getByRole('heading',{ name:'Forma Studio' })).toBeVisible();
  await page.getByRole('searchbox').fill('colour');
  await expect(page.getByText('No matches just yet')).toBeVisible();
  await page.getByRole('button',{ name:'Reset filters' }).click();
  await page.getByLabel('Maximum price (€)').fill('18.90');
  await expect(page.locator('.provider-card')).toHaveCount(2);
  await page.getByRole('searchbox').fill('missing-service');
  await page.getByRole('button',{ name:'Reset filters' }).click();
  await page.getByRole('combobox',{ name:'City',exact:true }).selectOption('nicosia');
  await expect(page.locator('.page-heading')).toContainText('Nicosia');
  await expect(page.getByText('No matches just yet')).toBeVisible();
  await page.getByRole('button',{ name:'Reset filters' }).click();
  await page.getByRole('button',{ name:'Pet care',exact:true }).click();
  await expect(page.locator('.provider-card')).toHaveCount(1);
  await expect(page.getByRole('heading',{ name:'Paws & Company' })).toBeVisible();
});

test('booking preview preserves context and never creates a reservation',async ({ page }) => {
  await page.goto('/book/forma?preview=synthetic');
  await expect(page.getByRole('button',{ name:'Continue',exact:true })).toBeDisabled();
  await page.getByRole('radio',{ name:/Haircut/ }).check();
  await page.getByRole('button',{ name:'Continue',exact:true }).click();
  await page.getByRole('radio',{ name:/Any qualified professional/ }).check();
  await page.getByRole('button',{ name:'Continue',exact:true }).click();
  await page.getByRole('button',{ name:'2 Dec',exact:true }).click();
  await page.getByRole('button',{ name:'10:00',exact:true }).click();
  await page.getByRole('button',{ name:'Review selection' }).click();
  await expect(page.getByRole('button',{ name:'Booking is unavailable in this demo' })).toBeDisabled();
  await expect(page.getByText('Nothing has been reserved. Your selection is a preview only.')).toBeVisible();
  await page.getByRole('button',{ name:'Edit selection' }).click();
  await expect(page.getByRole('button',{ name:'10:00',exact:true })).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{ name:'Back',exact:true }).click();
  await page.getByRole('radio',{ name:/Mina/ }).check();
  await page.getByRole('button',{ name:'Continue',exact:true }).click();
  await expect(page.getByRole('button',{ name:'Review selection' })).toBeDisabled();
});

test('favorites, Greek/dark preferences and state recovery work across client navigation',async ({ page }) => {
  await page.goto('/explore?preview=synthetic');
  await page.getByRole('button',{ name:'Save business: Forma Studio',exact:true }).click();
  await page.getByRole('navigation',{ name:'Menu' }).getByRole('link',{ name:'Favorites',exact:true }).click();
  await expect(page).toHaveURL(/\/favorites\?preview=synthetic$/);
  await expect(page.getByRole('heading',{ name:'Keep a good place close' })).toBeVisible();
  await expect(page.getByRole('heading',{ name:'Forma Studio' })).toBeVisible();
  await page.reload(); // A full reload intentionally resets session-only favorites.
  await expect(page.getByRole('heading',{ name:'Your favourites start here' })).toBeVisible();
  await page.goto('/explore?preview=synthetic');
  await page.getByRole('searchbox').fill('haircut');
  await page.getByRole('button',{ name:'Language',exact:true }).click();
  await page.getByRole('button',{ name:'Σκοτεινή',exact:true }).click();
  await expect(page.locator('.preview-root')).toHaveAttribute('data-theme','dark');
  await expect(page.locator('html')).toHaveAttribute('lang','el');
  await page.getByRole('combobox',{ name:'Κατάσταση δεδομένων' }).selectOption('error');
  await expect(page.locator('.state-panel[role=alert]')).toBeVisible();
  await page.getByRole('button',{ name:'Δοκίμασε ξανά' }).click();
  await expect(page.getByRole('searchbox')).toHaveValue('haircut');
  await expect(page.locator('.provider-card')).toHaveCount(1);
  await page.getByRole('combobox',{ name:'Κατάσταση δεδομένων' }).selectOption('loading');
  await expect(page.getByRole('status')).toHaveAttribute('aria-busy','true');
  await page.getByRole('button',{ name:'Εμφάνιση δείγματος' }).click();
  await page.getByRole('combobox',{ name:'Κατάσταση δεδομένων' }).selectOption('empty');
  await expect(page.getByText('Δεν υπάρχει περιεχόμενο σε αυτή την κατάσταση.')).toBeVisible();
  await page.getByRole('button',{ name:'Εμφάνιση δείγματος' }).click();
});

test('all operational shells navigate without enabling management',async ({ page }) => {
  const errors:string[] = []; page.on('pageerror',error => errors.push(error.message));
  await page.goto('/dashboard/demo');
  for (const [label,path] of [['Calendar','calendar'],['Services','services'],['Team','staff'],['Customers','customers'],['Insights','analytics'],['Business profile','profile'],['Settings','settings']] as const) {
    await page.getByRole('navigation',{ name:'Business workspace' }).getByRole('link',{ name:label,exact:true }).click();
    await expect(page).toHaveURL(new RegExp(`/dashboard/demo/${path}$`));
    await expect(page.locator('main h1')).toBeVisible();
  }
  await page.getByRole('combobox',{ name:'Language',exact:true }).selectOption('el');
  await page.getByRole('combobox',{ name:'Εμφάνιση',exact:true }).selectOption('dark');
  await expect(page.locator('.preview-root')).toHaveAttribute('data-theme','dark');
  await page.getByRole('navigation',{ name:'Επαγγελματικός χώρος' }).getByRole('link',{ name:'Ημερολόγιο',exact:true }).click();
  await page.getByRole('button',{ name:'Εβδομάδα',exact:true }).click();
  await expect(page.locator('.calendar-day')).toHaveCount(7);
  await expect(page.getByRole('button',{ name:'Νέο ραντεβού' })).toBeDisabled();
  await page.goto('/preview/admin');
  await expect(page.getByRole('button',{ name:'Approve listing' }).first()).toBeDisabled();
  expect(errors).toEqual([]);
});

test('auth forms require configuration and valid input; invalid provider links fail safely',async ({ page }) => {
  await page.setViewportSize({ width:320,height:900 });
  await page.goto('/');
  await page.getByRole('link',{ name:'Log in',exact:true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/login');
  await expect(page.locator('form input[name=email]')).toBeVisible();
  await expect(page.locator('form input[name=password]')).toHaveAttribute('minlength','8');
  await page.getByRole('link',{ name:'Create an account',exact:true }).click();
  await expect(page.getByLabel('Your name',{ exact:true })).toBeVisible();
  await expect(page.locator('form input[name=password]')).toHaveAttribute('minlength','8');
  await page.goto('/book/not-a-provider');
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Business information could not be loaded');
  await expect(page.getByRole('heading',{ name:'This place is not here' })).toHaveCount(0);
  await page.goto('/book/not-a-provider?preview=synthetic');
  await expect(page.getByRole('heading',{ name:'This place is not here' })).toBeVisible();
  await page.goto('/book/INVALID');
  await expect(page.getByRole('heading',{ name:'This place is not here' })).toBeVisible();
});

for (const width of [320,390,430,768,1440]) {
  test(`public and workspace layouts fit ${width}px in both languages and themes`,async ({ page }) => {
    await page.setViewportSize({ width,height:900 });
    await mkdir('.artifacts/stage-0.1',{ recursive:true });
    for (const route of ['/','/explore?preview=synthetic','/dashboard/demo/calendar']) {
      await page.goto(route);
      for (const locale of ['en','el']) {
        if (locale === 'el') await page.getByRole('button',{ name:'Language',exact:true }).click();
        for (const theme of ['light','dark']) {
          if (theme === 'dark') await page.getByRole('button',{ name:locale === 'en' ? 'Dark' : 'Σκοτεινή',exact:true }).click();
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
          expect(overflow,`${route} ${locale} ${theme}`).toBe(false);
          if (route === '/' && (width === 390 || width === 1440)) await page.screenshot({ path:`.artifacts/stage-0.1/landing-${width}-${locale}-${theme}.png` });
          if (theme === 'dark') await page.getByRole('button',{ name:locale === 'en' ? 'Light' : 'Φωτεινή',exact:true }).click();
        }
      }
    }
  });
}

test('WCAG checks cover landing, booking, auth, workspace and Greek dark discovery',async ({ page }) => {
  for (const route of ['/','/book/forma?preview=synthetic','/login','/dashboard/demo','/preview/admin','/explore?preview=synthetic']) {
    await page.goto(route);
    if (route === '/explore?preview=synthetic') { await page.getByRole('button',{ name:'Language',exact:true }).click(); await page.getByRole('button',{ name:'Σκοτεινή',exact:true }).click(); }
    const results = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
    expect(results.violations,`${route}: ${JSON.stringify(results.violations.map(v => ({ id:v.id,nodes:v.nodes.map(n => n.target) })))}`).toEqual([]);
  }
});
