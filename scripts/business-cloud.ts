/** Hosted Stage 0.4 acceptance. Only invocation-owned synthetic data; never log tokens or credentials. */
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import console from 'node:console';
import process from 'node:process';
import pg from 'pg';
import sharp from 'sharp';
import { chromium } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../packages/contracts/src/database.types.ts';
import { developmentCredentials,validateDatabaseUrl,assertSyntheticDatabase } from './db-cloud.ts';

const ref='pdraombytacqqseueuvf',env=developmentCredentials();
if(env.SUPABASE_DEV_URL!==`https://${ref}.supabase.co`||!env.SUPABASE_DEV_PUBLISHABLE_KEY||!env.SUPABASE_DEV_SECRET_KEY||!env.SUPABASE_DEV_DATABASE_URL)throw Error('Pinned development credentials required');
const db=new pg.Client({connectionString:validateDatabaseUrl(env.SUPABASE_DEV_DATABASE_URL,ref),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')},statement_timeout:20000,connectionTimeoutMillis:15000});
const sdk=()=>createClient<Database>(env.SUPABASE_DEV_URL!,env.SUPABASE_DEV_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const admin=createClient<Database>(env.SUPABASE_DEV_URL,env.SUPABASE_DEV_SECRET_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const users:{id:string;email:string;password:string;client:ReturnType<typeof sdk>}[]=[],businesses:string[]=[];
const run=randomBytes(8).toString('hex'),origin='http://localhost:3000';
let passed=0,phase='preflight';
const check=(condition:unknown,label:string)=>{assert.ok(condition,label);console.log(`ok ${++passed} - ${label}`);};
const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL as 'chrome'|undefined,headless:true});
try{
  await db.connect();await assertSyntheticDatabase(db);
  phase='fixture creation';
  for(let i=0;i<2;i++){
    const email=`stage04-${run}-${i}@rantelio.invalid`,password=randomBytes(24).toString('base64url');
    const created=await admin.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{rantelio_stage_0_4_synthetic:true},user_metadata:{display_name:`Fictional Stage04 ${i}`}});
    assert.ok(!created.error&&created.data.user,'Synthetic user creation');const client=sdk();users.push({id:created.data.user.id,email,password,client});
    assert.ok(!(await client.auth.signInWithPassword({email,password})).error,'Synthetic fixture login');
    const result=await client.rpc('begin_business_onboarding',{business_name:`Fictional Stage04 ${run} ${i}`,category:'20000000-0000-4000-8000-000000000001'});
    assert.ok(result.data&&!result.error,'Existing onboarding entry');businesses.push(result.data);
  }
  const [a,b]=users as [typeof users[number],typeof users[number]],business=businesses[0]!,other=businesses[1]!;
  const slug=`stage04-${run}`;
  const profile={name:`Fictional Stage04 ${run}`,slug,description:'Explicitly fictional demonstration listing. No appointments are available.',categoryId:'20000000-0000-4000-8000-000000000001',phone:'+357 22000000',email:'',website:'https://example.invalid',location:{address:'Fictional street 1',city:'Limassol',district:'Limassol',latitude:null,longitude:null,timezone:'Europe/Nicosia'}};
  const anon=sdk();
  phase='owner profile API';
  const owner=await browser.newContext(),outsider=await browser.newContext(),publicContext=await browser.newContext();
  for(const [context,account]of [[owner,a],[outsider,b]] as const){
    const response=await context.request.post(`${origin}/auth/actions`,{headers:{Origin:origin},data:{action:'login',email:account.email,password:account.password}});
    assert.ok(response.ok(),'Browser session sign-in');
  }
  const api=(context:typeof owner,body:unknown)=>context.request.post(`${origin}/api/business-profile`,{headers:{Origin:origin},data:body});
  const editor=await owner.newPage();
  await editor.goto(`${origin}/dashboard/${business}/profile`);
  const form=editor.locator('.business-profile-form');
  for(const [field,value] of Object.entries({name:profile.name,slug,description:profile.description,phone:profile.phone,website:profile.website,address:profile.location.address,city:profile.location.city,district:profile.location.district})){
    await form.locator(`[name="${field}"]`).fill(value);
  }
  const saved=editor.waitForResponse(response=>response.url().endsWith('/api/business-profile')&&response.request().method()==='POST');
  await form.getByRole('button',{name:'Save draft'}).click();
  check((await saved).ok(),'Owner completes and saves onboarding in the dashboard form');
  const resumed=await owner.request.get(`${origin}/api/business-profile?businessId=${business}`);
  check(resumed.ok()&&(await resumed.json()).business.slug===slug,'Draft resumes from hosted records');
  await editor.reload();
  await editor.locator('input[name="slug"]').waitFor();
  check(await editor.locator('input[name="slug"]').inputValue()===slug,'Owner dashboard resumes saved draft after reload');
  const privatePreview=await owner.request.get(`${origin}/dashboard/${business}/preview`);
  check(privatePreview.ok()&&privatePreview.headers()['cache-control']?.includes('no-store'),'Authenticated owner preview is never publicly cached');
  check((await api(outsider,{action:'save',businessId:business,profile})).status()>=400,'Cross-tenant profile mutation rejected');
  check((await outsider.request.get(`${origin}/api/business-profile?businessId=${business}`)).status()>=400,'Cross-tenant private read rejected');
  check(Boolean((await b.client.rpc('save_business_profile',{business:other,profile})).error),'Unique public slug enforced by database');
  check(Boolean((await a.client.rpc('save_business_profile',{business,profile:{...profile,phone:'bad'}})).error),'Invalid contact fields rejected in database');
  check(Boolean((await a.client.rpc('save_business_profile',{business,profile:{...profile,location:{...profile.location,latitude:34}}})).error),'Incomplete coordinate pair rejected in database');
  check(Boolean((await a.client.from('businesses').update({status:'published',verification_state:'verified'}).eq('id',business)).error),'Direct publication and verification escalation denied');
  check((await anon.rpc('get_public_business',{business_slug:slug})).data===null,'Draft profile excluded anonymously');
  phase='private media uploads';
  const image=await sharp({create:{width:24,height:24,channels:3,background:'#426f61'}}).png().toBuffer();
  const upload=(context:typeof owner,businessId:string,kind:string,buffer=image,mimeType='image/png')=>context.request.post(`${origin}/api/business-media`,{headers:{Origin:origin},multipart:{businessId,kind,file:{name:'untrusted-name.png',mimeType,buffer}}});
  check((await upload(outsider,business,'gallery')).status()===403,'Cross-tenant upload rejected');
  check((await upload(owner,business,'logo',image,'image/jpeg')).status()===400,'Actual content and claimed MIME mismatch rejected');
  check((await upload(owner,business,'gallery',Buffer.from('<svg></svg>'),'image/svg+xml')).status()===400,'Unsupported content rejected');
  check((await upload(owner,business,'gallery',image.subarray(0,40))).status()===400,'Malformed truncated image rejected');
  check((await upload(owner,business,'gallery',Buffer.alloc(5242881))).status()===400,'Oversized image rejected');
  const logo=await upload(owner,business,'logo');assert.ok(logo.ok(),'Valid logo upload');const logoId=(await logo.json()).id as string;
  const gallery=await upload(owner,business,'gallery');assert.ok(gallery.ok(),'Valid gallery upload');const galleryId=(await gallery.json()).id as string;
  check(true,'Valid logo and gallery accepted by full decoder and private Storage');
  check((await publicContext.request.get(`${origin}/api/business-media/${logoId}`)).status()===404,'Draft media inaccessible anonymously');
  check((await owner.request.get(`${origin}/api/business-media/${logoId}`)).ok(),'Live owner can preview private draft media');
  check((await outsider.request.get(`${origin}/api/business-media/${logoId}`)).status()===404,'Other tenant cannot read draft image');
  check((await upload(outsider,business,'logo')).status()>=400,'Cross-tenant logo replacement rejected');
  check((await outsider.request.delete(`${origin}/api/business-media`,{headers:{Origin:origin},data:{businessId:business,mediaId:galleryId}})).status()>=400,'Cross-tenant image deletion rejected');
  const replacement=await upload(owner,business,'logo');assert.ok(replacement.ok(),'Owner logo replacement');const newLogoId=(await replacement.json()).id as string;
  check((await owner.request.get(`${origin}/api/business-media/${logoId}`)).status()===404,'Replacement removes prior logo metadata and access');
  const mediaRows=await db.query<{object_key:string}>('select object_key from public.business_media where business_id=$1',[business]);
  const objectPath=mediaRows.rows[0]!.object_key;
  check(Boolean((await anon.storage.from('business-media').download(objectPath)).error),'Private Storage denies direct anonymous download');
  check(Boolean((await a.client.storage.from('business-media').upload(`${business}/${randomBytes(16).toString('hex')}.png`,image,{contentType:'image/png'})).error),'Direct client Storage upload cannot bypass decoder');
  check((await owner.request.delete(`${origin}/api/business-media`,{headers:{Origin:origin},data:{businessId:business,mediaId:galleryId}})).ok(),'Owner gallery deletion succeeds');
  check((await owner.request.get(`${origin}/api/business-media/${galleryId}`)).status()===404,'Deleted media loses access');
  const invitation=await a.client.rpc('create_business_invitation',{business,recipient:b.email,requested_role:'manager'});
  const invitationData=invitation.data as {token?:string}|null;
  assert.ok(!invitation.error&&invitationData?.token,'Existing tenant invitation creation');
  assert.ok(!(await b.client.rpc('redeem_business_invitation',{raw_token:invitationData.token})).error,'Existing manager invitation redemption');
  check((await outsider.request.get(`${origin}/dashboard/${business}`)).ok(),'Authorized manager can open the workspace');
  check(!(await api(outsider,{action:'save',businessId:business,profile})).ok(),'Manager membership does not grant owner profile edits');
  phase='publication workflow';
  // Discovery now requires actual eligible service/location/provider inventory.
  // Keep hours empty: this profile fixture still advertises no fabricated slots.
  const place=(await db.query('select id from public.locations where business_id=$1 order by id limit 1',[business])).rows[0].id as string;
  const catalogueService=await a.client.rpc('save_operational_service',{business,service:null!,definition:{name:'Fictional profile catalogue service',description:'Invocation-owned QA inventory',categoryId:profile.categoryId,priceCents:1500,durationMinutes:30,bufferBeforeMinutes:0,bufferAfterMinutes:0,active:true,locationIds:[place],staffIds:[]}});
  assert.ok(catalogueService.data&&!catalogueService.error);
  const catalogueStaff=await a.client.rpc('save_operational_staff',{business,staff_member:null!,definition:{publicName:'Fictional profile catalogue provider',active:true,locationIds:[place],serviceIds:[catalogueService.data]}});
  assert.ok(catalogueStaff.data&&!catalogueStaff.error);
  check((await api(owner,{action:'request',businessId:business})).ok(),'Owner requests publication');
  check((await anon.rpc('get_public_business',{business_slug:slug})).data===null,'Pending profile excluded anonymously');
  check((await api(owner,{action:'save',businessId:business,profile})).status()>=400,'Owner cannot edit around pending moderation');
  check((await api(owner,{action:'unpublish',businessId:business})).status()>=400,'Owner cannot bypass pending state through unpublish');
  check(Boolean((await a.client.rpc('commit_business_media',{business,actor:a.id,actor_session:'00000000-0000-4000-8000-000000000000',media:newLogoId,kind:'logo',object_path:objectPath,mime_type:'image/png',byte_size:image.length})).error),'Owner cannot call trusted media finalization');
  await db.query('select private.decide_business_publication($1,$2,$3,$4)',[business,'approve',`synthetic-test:${run}`,'Explicitly fictional acceptance listing']);
  const published=await anon.rpc('get_public_business',{business_slug:slug});
  assert.ok(published.data&&!published.error,'Published public response');
  const publicData=published.data as Record<string,unknown>;
  check(publicData.status==='published'&&publicData.verificationState==='unverified','Controlled approval exposes actual publication without false verification');
  check(!/created_by|owner|membership|invitation|moderation|preferences|object_key|objectPath/.test(JSON.stringify(publicData)),'Public projection excludes private fields and storage paths');
  const delivery=await publicContext.request.get(`${origin}/api/business-media/${newLogoId}`);
  check(delivery.ok()&&delivery.headers()['cache-control']?.includes('no-store'),'Published approved media delivered through no-store controlled proxy');
  check(!(await publicContext.request.get(`${origin}/api/business-profile?businessId=${business}`)).ok(),'Anonymous visitors cannot access owner API');
  const catalogue=await publicContext.request.get(`${origin}/api/catalogue?search=${run}&city=Limassol`);
  check(catalogue.ok()&&(await catalogue.json()).businesses.some((v:{slug:string})=>v.slug===slug),'Web catalogue endpoint uses real published data and filters');
  phase='rendered application acceptance';
  const web=await publicContext.newPage();await web.goto(`${origin}/book/${slug}`);await web.getByRole('heading',{name:profile.name,exact:true}).waitFor();
  check(true,'Next.js renders genuine hosted public profile');
  check(!await web.locator('a[href*="/booking/"]').count(),'Published web profile never links to fabricated booking slots');
  await web.goto(`${origin}/explore`);
  await web.getByRole('searchbox',{name:'Search',exact:true}).fill(run);
  await web.getByRole('button',{name:'Search',exact:true}).click();
  await web.getByRole('heading',{name:profile.name,exact:true}).waitFor({timeout:20000}).catch(()=>assert.fail('Next.js directory did not render the hosted search result'));
  check(true,'Next.js directory renders actual hosted catalogue');
  phase='Expo hosted profile';
  const native=await publicContext.newPage();
  const nativeImage=native.waitForResponse(response=>response.url()===`${origin}/api/business-media/${newLogoId}`&&response.ok(),{timeout:30000}).catch(()=>null);
  await native.goto(`http://localhost:8081/business/${slug}`,{waitUntil:'domcontentloaded'});
  await native.getByRole('heading',{name:profile.name,exact:true}).last().waitFor({timeout:30000}).catch(()=>assert.fail('Expo did not render the hosted profile heading'));
  check(true,'Expo web runtime renders same genuine hosted profile contract');
  check(await nativeImage,'Expo loads the approved logo through the controlled delivery route');
  check(await native.locator(`a[href="/booking/${slug}/service"]`).count()===1,'Real Expo profile links to canonical live booking rather than fabricated availability');
  await db.query('update public.businesses set active=false where id=$1',[business]);
  check((await anon.rpc('get_public_business',{business_slug:slug})).data===null,'Inactive listing excluded from public reads');
  check((await publicContext.request.get(`${origin}/api/business-media/${newLogoId}`)).status()===404,'Inactive listing media hidden');
  await db.query('update public.businesses set active=true where id=$1',[business]);
  check((await api(owner,{action:'unpublish',businessId:business})).ok(),'Owner unpublishes approved listing');
  check((await anon.rpc('get_public_business',{business_slug:slug})).data===null,'Unpublishing immediately removes public visibility');
  check((await publicContext.request.get(`${origin}/api/business-media/${newLogoId}`)).status()===404,'Unpublishing immediately removes controlled public media access');
  check((await db.query('select count(*)::int as count from public.business_media where business_id=$1',[business])).rows[0].count===1,'Unpublish preserves business media records');
  await api(owner,{action:'request',businessId:business});
  await db.query('select private.decide_business_publication($1,$2,$3,$4)',[business,'suspend',`synthetic-test:${run}`,'Synthetic suspension test']);
  check((await anon.rpc('get_public_business',{business_slug:slug})).data===null,'Suspended listing excluded');
  check((await api(owner,{action:'request',businessId:business})).status()>=400,'Suspended owner cannot bypass moderation');
  check((await web.request.get(`${origin}/book/${slug}`)).status()===404,'Unpublished/suspended shareable URL returns not-found');
  console.log(`Stage 0.4 hosted API/Storage/application acceptance: ${passed} checks passed.`);
}catch(error){console.error(`Stage 0.4 acceptance failed during ${phase}: ${error instanceof assert.AssertionError?error.message:'operation failed; sensitive details suppressed'}`);process.exitCode=1;}
finally{
  await browser.close();
  try{
    for(const business of businesses){
      const owner=await db.query('select created_by,name from public.businesses where id=$1',[business]);
      assert.ok(owner.rows.length===1&&users.some(u=>u.id===owner.rows[0].created_by)&&owner.rows[0].name.startsWith('Fictional Stage04 '),'Invocation business cleanup scope');
      const objects=await admin.storage.from('business-media').list(business,{limit:100});assert.ok(!objects.error);
      const paths=(objects.data??[]).map(o=>`${business}/${o.name}`);if(paths.length)assert.ok(!(await admin.storage.from('business-media').remove(paths)).error,'Invocation object cleanup');
      await db.query('delete from public.businesses where id=$1 and created_by=any($2::uuid[])',[business,users.map(u=>u.id)]);
    }
    await db.query('delete from private.abuse_windows where subject=any($1::text[])',[users.map(u=>u.id)]);
    for(const user of users){await user.client.auth.signOut({scope:'local'});const current=await admin.auth.admin.getUserById(user.id);assert.ok(current.data.user?.app_metadata.rantelio_stage_0_4_synthetic===true&&current.data.user.email===user.email);assert.ok(!(await admin.auth.admin.deleteUser(user.id)).error);}
    console.log(`Cleaned ${users.length} invocation-owned Stage 0.4 accounts and ${businesses.length} business/object prefixes.`);
  }catch{console.error('Scoped Stage 0.4 cleanup failed; inspect only this invocation fixtures.');process.exitCode=1;}
  await db.end();
}
