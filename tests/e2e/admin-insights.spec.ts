import {test,expect} from '@playwright/test';
test('guest administration preserves protected login destination',async({page})=>{
 await page.goto('/admin');await expect(page).toHaveURL(/\/login\?next=%2Fadmin$/);await expect(page.getByRole('heading',{name:'Good to see you',exact:true})).toBeVisible();
});
test('administration and insights APIs reject cross-origin requests',async({request})=>{
 for(const path of ['/api/admin','/api/business-insights']){const r=await request.post(path,{headers:{origin:'https://unrelated.invalid'},data:{operation:'dashboard'}});expect(r.status()).toBe(403);expect((await r.json()).error).toBe('FORBIDDEN');expect(r.headers()['cache-control']).toContain('no-store');}
});
test('administration and insights APIs bound bodies and reject malformed schemas',async({request})=>{
 for(const path of ['/api/admin','/api/business-insights']){
  const tooLarge=await request.post(path,{headers:{origin:'http://localhost:3000','content-type':'application/json'},data:JSON.stringify({value:'x'.repeat(12000)})});expect(tooLarge.status()).toBe(413);
  const malformed=await request.post(path,{headers:{origin:'http://localhost:3000'},data:{operation:'provisionAdmin',expectedActorId:'invalid',role:'admin'}});expect(malformed.status()).toBe(400);
 }
});
