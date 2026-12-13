import { expect,test } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import type {Page} from '@playwright/test';

// Home keeps its header compact; language/appearance remain in the existing Profile header.
async function homePreference(page:Page,name:string){
  await page.getByRole('tab',{name:/^(Profile|Προφίλ)$/}).click();
  await page.getByRole('button',{name,exact:true}).click();
  const home=page.getByRole('tab',{name:/^(Home|Αρχική)$/});
  await home.click();await expect(home).toHaveAttribute('aria-selected','true');
}

test('mobile login accepts input only after its handlers hydrate',async({page})=>{
  await page.route('**/node_modules/expo-router/entry.bundle?*',route=>route.fulfill({contentType:'application/javascript',body:''}),{times:1});
  await page.goto('/login?next=%2Ffavorites');
  await expect(page.getByLabel('Email address',{exact:true})).not.toBeEditable();
  await expect(page.getByLabel('Password',{exact:true})).not.toBeEditable();
  await expect(page.getByRole('button',{name:'Log in',exact:true})).toBeDisabled();
  await page.reload();
  await expect(page.getByLabel('Email address',{exact:true})).toBeEditable();
  await page.getByLabel('Email address',{exact:true}).fill('fictional-hydration@rantelio.invalid');
  await page.getByLabel('Password',{exact:true}).fill('fictional-hydration-password');
  await expect(page.getByRole('button',{name:'Log in',exact:true})).toBeEnabled();
});

test('mobile search cards display and sort matching prices, then restore provider starting prices',async ({ page }) => {
  await page.goto('/explore?preview=synthetic&query=');
  await page.waitForLoadState('networkidle');
  const businessLinks = page.getByRole('link',{ name:/^View business:/ });
  const forma = page.getByRole('link',{ name:'View business: Forma Studio',exact:true });
  await expect(forma).toContainText('€15');
  await page.getByRole('textbox',{ name:'Services or businesses',exact:true }).fill('colour');await page.getByLabel('Services or businesses',{exact:true}).press('Enter');
  await expect(businessLinks).toHaveCount(1);
  await expect(forma).toContainText('€65');
  await expect(forma).not.toContainText('€15');
  await page.getByRole('textbox',{ name:'Services or businesses',exact:true }).fill('co');await page.getByLabel('Services or businesses',{exact:true}).press('Enter');
  await page.getByRole('button',{ name:'Sort by',exact:true }).click();await page.getByRole('radio',{name:'Lowest price',exact:true}).click();await page.getByRole('button',{name:'Apply filters',exact:true}).click();
  await expect(businessLinks).toHaveText([/Paws & Company/, /Luma Learning/, /Forma Studio/]);
  await expect(forma).toContainText('€65');
  await page.getByRole('textbox',{ name:'Services or businesses',exact:true }).fill('');await page.getByLabel('Services or businesses',{exact:true}).press('Enter');
  await expect(businessLinks).toHaveText([/Paws & Company/, /Forma Studio/, /Motion House/, /Luma Learning/]);
  await expect(forma).toContainText('€15');
});

test('mobile demo booking survives a service link clicked before hydration',async ({ page }) => {
  // Keep the initial SSR page interactive as HTML only. The destination loads
  // its real bundle, just as a link followed before hydration would.
  await page.route('**/node_modules/expo-router/entry.bundle?*',route => route.fulfill({ contentType:'application/javascript',body:'' }),{ times:1 });
  await page.goto('/business/forma?preview=synthetic');
  await page.getByRole('link',{ name:'Book appointment',exact:true }).click();
  await expect(page).toHaveURL(/\/booking\/forma\/service\?preview=synthetic$/);
  await expect(page.getByRole('button',{ name:'Continue',exact:true })).toBeDisabled();
  await page.getByRole('radio',{ name:/Haircut/ }).click();
  await expect(page.getByRole('link',{ name:'Continue',exact:true })).toBeVisible();
});

test('mobile preview provider links retain their mode before hydration',async({page})=>{
  await page.route('**/node_modules/expo-router/entry.bundle?*',route=>route.fulfill({contentType:'application/javascript',body:''}),{times:1});
  await page.goto('/?preview=synthetic');
  await page.getByRole('link',{name:'View business: Forma Studio',exact:true}).click();
  await expect(page).toHaveURL(/\/business\/forma\?preview=synthetic$/);
  await page.getByRole('button',{name:'Save business',exact:true}).click();
  await expect(page.getByRole('button',{name:'Saved',exact:true})).toBeVisible();
});

test('mobile routes connect discovery to an uncommitted review and back',async ({ page }) => {
  await page.goto('/business/forma?preview=synthetic');
  await page.getByRole('link',{ name:'Book appointment',exact:true }).click();
  await expect(page.getByRole('button',{ name:'Continue',exact:true })).toBeDisabled();
  await page.getByRole('radio',{ name:/Haircut/ }).click();
  await page.getByRole('link',{ name:'Continue',exact:true }).click();
  await page.getByRole('radio',{ name:/Any qualified professional/ }).click();
  await page.getByRole('link',{ name:'Continue',exact:true }).click();
  await page.getByTestId('calendar-day-2026-12-02').click();
  await page.getByRole('radio',{ name:'10:00',exact:true }).click();
  await page.getByRole('button',{ name:'Review appointment',exact:true }).click();
  await expect(page.getByRole('button',{ name:'Booking is unavailable in this demo' })).toBeDisabled();
  await page.goBack();
  await expect(page.getByRole('button',{ name:'Review appointment',exact:true })).toBeVisible();
});

test('mobile favorites, tabs, demo appointments and AI preview behave honestly',async ({ page }) => {
  await page.goto('/?preview=synthetic');
  // The SSR shell deliberately supports document links before hydration. This
  // case exercises in-memory demo state across client navigation, not reloads.
  await expect(page.getByRole('button',{name:'Choose your city: Limassol',exact:true})).toBeVisible();
  await page.getByRole('link',{ name:'View business: Forma Studio',exact:true }).first().click();
  await page.getByRole('button',{ name:'Save business',exact:true }).click();
  await expect(page.getByRole('button',{name:'Saved',exact:true})).toBeVisible();
  await page.goBack();
  await page.getByRole('link',{ name:'Favorites',exact:true }).click();
  // Expo can render the destination before committing its browser history URL.
  // Reload only after the explicit preview destination is committed.
  await expect(page).toHaveURL(/\/favorites\?preview=synthetic$/);
  await expect(page.getByText('Keep a good place close',{exact:true})).toBeVisible();
  await expect(page.getByRole('link',{ name:'View business: Forma Studio',exact:true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Your favourites start here')).toBeVisible();
  await page.goto('/?preview=synthetic');
  await expect(page.getByRole('button',{name:'Choose your city: Limassol',exact:true})).toBeVisible();
  await page.getByRole('tab',{ name:/Appointments/ }).click();
  await page.getByRole('button',{ name:'Past',exact:true }).click();
  await expect(page.getByText('Completed · sample')).toBeVisible();
  await page.getByRole('tab',{ name:/Assistant/ }).click();
  await page.getByRole('textbox',{ name:'Assistant',exact:true }).fill('Kourema Lemeso mexri 15 euro');
  await page.getByRole('button',{ name:'Preview suggestions' }).click();
  await expect(page.getByText('Here is an illustrative suggestion. Explore and edit its service, staff and sample time before review.')).toBeVisible();
  await page.getByRole('tab',{ name:/Profile/ }).click();
  await page.getByRole('link',{ name:'Settings',exact:true }).click();
  await page.getByRole('button',{ name:'Error',exact:true }).click();
  await page.getByRole('link',{ name:'Explore services',exact:true }).click();
  await page.getByLabel('Services or businesses',{exact:true}).press('Enter');
  await expect(page.getByRole('alert')).toContainText('A small interruption');
  await page.getByRole('button',{ name:'Try again',exact:true }).click();
  await expect(page.getByRole('link',{ name:'View business: Forma Studio' })).toBeVisible();
});

for (const width of [320,390,430,768]) {
  test(`mobile preview fits ${width}px, Greek/English, light/dark`,async ({ page }) => {
    await page.setViewportSize({ width,height:900 });
    await mkdir('.artifacts/stage-0.1',{ recursive:true });
    const errors:string[] = []; page.on('pageerror',error => errors.push(error.message));
    await page.goto('/?preview=synthetic');
    await expect(page.getByText('Make time for you')).toBeVisible();
    for (const locale of ['en','el']) {
      if (locale === 'el') await homePreference(page,'Language');
      for (const theme of ['light','dark']) {
        if (theme === 'dark') await homePreference(page,locale === 'en' ? 'Dark' : 'Σκοτεινή');
        expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);
        await page.screenshot({ path:`.artifacts/stage-0.1/mobile-${width}-${locale}-${theme}.png` });
        if (theme === 'dark') await homePreference(page,locale === 'en' ? 'Light' : 'Φωτεινή');
      }
    }
    expect(errors).toEqual([]);
  });
}

test('direct review links never fabricate a completed selection',async ({ page }) => {
  await page.goto('/booking/forma/review?preview=synthetic');
  await expect(page.getByText('Choose a service, professional, date and time first.')).toBeVisible();
  await page.goto('/business/unknown?preview=synthetic');
  await expect(page.getByText('The link does not match a demo business. Return to Explore to choose one.')).toBeVisible();
});

test('mobile decimal filters and Home respect the chosen city',async ({ page }) => {
  await page.goto('/explore?preview=synthetic&query=');
  await page.getByRole('button',{ name:'Filters',exact:true }).click();
  await page.getByRole('textbox',{ name:'Custom maximum (€)',exact:true }).fill('18,90');await page.getByRole('button',{name:'Apply filters',exact:true}).click();
  await expect(page.getByRole('link',{ name:/View business:/ })).toHaveCount(2);
  await page.getByRole('button',{name:/^Filters/}).click();await page.getByRole('button',{ name:'Nicosia',exact:true }).click();await page.getByRole('button',{name:'Apply filters',exact:true}).click();
  // Expo retains inactive tabs in inert containers; text locators include them.
  const activeEmptyState = page.getByText('No matches just yet',{ exact:true }).and(page.locator(':not([inert] *)'));
  await expect(activeEmptyState).toBeVisible();
  await page.getByRole('tab',{ name:'Home',exact:true }).click();
  await expect(page.getByRole('tab',{ name:'Home',exact:true })).toHaveAttribute('aria-selected','true');
  await expect(page.getByText('Nicosia, Cyprus',{ exact:true })).toBeVisible();
  await expect(activeEmptyState).toBeVisible();
  await expect(page.getByRole('link',{ name:/View business:/ })).toHaveCount(0);
});

test('mobile browser semantics and contrast are accessible in both themes',async ({ page }) => {
  await page.goto('/?preview=synthetic');
  const assistant=page.getByRole('link',{name:/^Your AI assistant/});
  await expect(assistant).toBeVisible();
  const color = await assistant.evaluate(element => getComputedStyle(element).backgroundColor);
  expect(color).not.toBe('rgba(0, 0, 0, 0)');
  for (const dark of [false,true]) {
    if (dark) { await homePreference(page,'Language'); await homePreference(page,'Σκοτεινή'); }
    const results = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
    expect(results.violations,JSON.stringify(results.violations.map(v => ({ id:v.id,nodes:v.nodes.map(n => n.target) })))).toEqual([]);
  }
});
