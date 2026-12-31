import {test,expect} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
import {customerId,fixtureAccess} from './customer-booking-fixture';
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'authorization, apikey, x-client-info, content-type','access-control-allow-methods':'GET, POST, OPTIONS'};
test('native Settings persist immediately, follow System only when selected, and retain input during revalidation',async({page})=>{
 const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error'&&message.text().includes('Unexpected text node'))errors.push(message.text());});
 let unavailable=false,profile={displayName:'Fictional settings account',locale:'en',preferences:{appearance:'system',city:'Limassol',emailNotifications:false,pushNotifications:false}};const writes:unknown[]=[];
 const user={id:customerId,email:'fictional-settings@rantelio.invalid',email_confirmed_at:'2026-12-01T00:00:00Z',app_metadata:{},user_metadata:{}};
 const token=[{alg:'HS256',typ:'JWT'},{sub:customerId,exp:4102444800,role:'authenticated'}].map(value=>Buffer.from(JSON.stringify(value)).toString('base64url')).join('.')+'.fictional-signature';
 await page.addInitScript(({token,user})=>sessionStorage.setItem('sb-pdraombytacqqseueuvf-auth-token',JSON.stringify({access_token:token,refresh_token:'fictional-refresh',expires_at:4102444800,expires_in:3600,token_type:'bearer',user})),{token,user});
 await page.route('https://pdraombytacqqseueuvf.supabase.co/**',route=>route.abort('blockedbyclient'));
 await page.route('**/auth/v1/user',route=>route.request().method()==='OPTIONS'?route.fulfill({headers,status:204}):route.fulfill({headers,status:unavailable?503:200,json:unavailable?{message:'temporarily unavailable'}:user}));
 await page.route('**/rest/v1/rpc/**',route=>{
  if(route.request().method()==='OPTIONS')return route.fulfill({headers,status:204});const name=route.request().url().split('/').pop(),body=route.request().postDataJSON();let data:unknown=null;
  if(name==='get_my_access')data=fixtureAccess;
  if(name==='customer_account'){const q=body.payload;expect(q.expectedActorId).toBe(customerId);if(q.operation==='profile')data=profile;if(q.operation==='saveProfile'){writes.push(q);profile={displayName:q.displayName,locale:q.locale,preferences:q.preferences};data={accepted:true};}}
  return route.fulfill({headers,json:data});
 });
 await page.emulateMedia({colorScheme:'light'});await page.goto('/settings');await expect(page.getByText('Saved and confirmed',{exact:true})).toBeVisible();await page.getByRole('radio',{name:'Dark',exact:true}).click();await expect.poll(()=>profile.preferences.appearance).toBe('dark');await expect(page.locator('html')).toHaveCSS('color-scheme','dark');
 await mkdir('docs/evidence/native-stability',{recursive:true});await page.screenshot({path:'docs/evidence/native-stability/settings-dark.png',fullPage:true});await page.reload();await expect(page.getByRole('radio',{name:'Dark',exact:true})).toBeChecked();
 await page.getByRole('radio',{name:'System',exact:true}).click();await expect.poll(()=>profile.preferences.appearance).toBe('system');await page.emulateMedia({colorScheme:'dark'});await expect(page.locator('html')).toHaveCSS('color-scheme','dark');await page.getByRole('radio',{name:'Light',exact:true}).click();await expect.poll(()=>profile.preferences.appearance).toBe('light');await expect(page.locator('html')).toHaveCSS('color-scheme','light');await page.screenshot({path:'docs/evidence/native-stability/settings-light.png',fullPage:true});
 await page.getByRole('switch',{name:'Email reminders',exact:true}).check();await expect.poll(()=>profile.preferences.emailNotifications).toBe(true);expect(writes.length).toBeGreaterThanOrEqual(4);
 await page.getByRole('link',{name:'Personal details',exact:true}).click();await page.getByRole('textbox',{name:'Display name',exact:true}).fill('Unsaved retained input');unavailable=true;
 const visibility=async(state:'hidden'|'visible')=>page.evaluate(value=>{Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>value});document.dispatchEvent(new Event('visibilitychange'));},state);
 await visibility('hidden');await visibility('visible');await expect(page.getByText('Reconnecting. Your entries are preserved.',{exact:true})).toBeVisible({timeout:20000});await expect(page.getByRole('textbox',{name:'Display name',exact:true})).toHaveValue('Unsaved retained input');expect(new URL(page.url()).pathname).toBe('/settings/account');
 unavailable=false;await visibility('hidden');await visibility('visible');await expect(page.getByText('Reconnecting. Your entries are preserved.',{exact:true})).toHaveCount(0);expect(errors).toEqual([]);
});
