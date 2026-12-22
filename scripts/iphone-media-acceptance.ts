/** Actual HTTPS -> shared Next API -> installed RPC -> private Storage. Invocation-owned tests only. */
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {createClient} from '@supabase/supabase-js';
import sharp from 'sharp';
import {hostedDb,hostedEnv as env,protectedSnapshot} from './onboarding-hosted-support.ts';

const args=process.argv.slice(2),keep=args.includes('--prepare'),cleanup=args.includes('--cleanup');
assert.ok(args.length<=1&&args.every(arg=>['--prepare','--cleanup'].includes(arg)));
let origin=process.env.EXPO_PUBLIC_SITE_URL??'';assert.equal(new URL(origin).protocol,'https:');
async function mediaFetch(path:string,init:RequestInit={}){
 const state=JSON.parse(readFileSync('.tools/iphone-media-origin.json','utf8'));assert.equal(state.project,'pdraombytacqqseueuvf');assert.equal(state.mediaOnly,true);
 origin=state.origin;assert.equal(new URL(origin).protocol,'https:');
 const headers=new Headers(init.headers);headers.set('Connection','close');
 return fetch(`${origin}${path}`,{...init,headers,redirect:'error',signal:init.signal??AbortSignal.timeout(45000)});
}
assert.equal(env.SUPABASE_DEV_URL,'https://pdraombytacqqseueuvf.supabase.co');
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const client=()=>createClient(env.SUPABASE_DEV_URL!,env.SUPABASE_DEV_PUBLISHABLE_KEY!,options);
const admin=createClient(env.SUPABASE_DEV_URL!,env.SUPABASE_DEV_SECRET_KEY!,options),db=hostedDb();
type Fixture={actor:string;business:string;staff:string;marker:string;email:string;password:string;sdk:ReturnType<typeof client>};
const fixtures:Fixture[]=[],fixturePath='.tools/iphone-media-fixture.json';
if(keep&&existsSync(fixturePath))assert.ok(JSON.parse(readFileSync(fixturePath,'utf8')).cleaned,'Clean the previous optional test fixture before preparing another.');
const checks:string[]=[],check=(message:string)=>{checks.push(message);process.stdout.write(`ok ${checks.length} - ${message}\n`);};
let before:Awaited<ReturnType<typeof protectedSnapshot>>|undefined,history:unknown,functions:unknown;
async function createFixture(){
 const marker=`iphone-media-${randomBytes(8).toString('hex')}`,f:Fixture={actor:'',business:'',staff:'',marker,email:`${marker}@rantelio.invalid`,password:randomBytes(24).toString('base64url'),sdk:client()};
 fixtures.push(f);
 const created=await admin.auth.admin.createUser({email:f.email,password:f.password,email_confirm:true,user_metadata:{display_name:'Fictional Media Owner',locale:'en',onboarding_intent:'professional',media_acceptance_run:marker}});assert.equal(created.error,null);f.actor=created.data.user!.id;
 assert.equal(created.data.user!.app_metadata.rantelio_iphone_media_fixture,undefined,'Ordinary owner: no special application fixture flag');
 assert.equal((await f.sdk.auth.signInWithPassword({email:f.email,password:f.password})).error,null);
 const begun=await f.sdk.rpc('begin_business_onboarding',{business_name:`Fictional iPhone Media ${marker}`,category:'20000000-0000-4000-8000-000000000001'});assert.equal(begun.error,null);f.business=begun.data as string;assert.ok(f.business);
 const saved=await f.sdk.rpc('save_business_profile',{business:f.business,profile:{name:`Fictional iPhone Media ${marker}`,slug:marker,description:'Isolated upload acceptance; never publish.',categoryId:'20000000-0000-4000-8000-000000000001',phone:'+357 22000000',email:'',website:'',location:{address:'Fictional acceptance address',city:'Kato Polemidia',district:'Limassol',latitude:null,longitude:null,timezone:'Europe/Nicosia'}}});assert.equal(saved.error,null);
 const location=(await db.query('select id from public.locations where business_id=$1',[f.business])).rows[0].id;
 const staff=await f.sdk.rpc('save_operational_staff',{business:f.business,staff_member:null!,definition:{publicName:'Fictional Photo Professional',active:true,locationIds:[location],serviceIds:[],userId:f.actor}});assert.equal(staff.error,null);f.staff=staff.data as string;assert.ok(f.staff);
 return f;
}
async function removeFixture(f:Fixture){
 if(!f.actor)return;
 const user=await admin.auth.admin.getUserById(f.actor);assert.equal(user.data.user?.email,f.email);assert.ok(user.data.user?.user_metadata.media_acceptance_run===f.marker||user.data.user?.app_metadata.rantelio_iphone_media_fixture===f.marker);
 const owned=await db.query('select id from public.businesses where created_by=$1',[f.actor]);
 for(const row of owned.rows){assert.equal(row.id,f.business);
  const objects=await admin.storage.from('business-media').list(f.business,{limit:100});assert.equal(objects.error,null);
  const paths=(objects.data??[]).map(object=>`${f.business}/${object.name}`);if(paths.length)assert.equal((await admin.storage.from('business-media').remove(paths)).error,null);
  await db.query('delete from public.businesses where id=$1 and created_by=$2',[f.business,f.actor]);
 }
 await db.query('delete from private.abuse_windows where subject=$1',[f.actor]);await f.sdk.auth.signOut({scope:'local'});assert.equal((await admin.auth.admin.deleteUser(f.actor)).error,null);
}
const authorization=async(f:Fixture)=>{const session=await f.sdk.auth.getSession();assert.ok(session.data.session);return `Bearer ${session.data.session.access_token}`;};
const current=async(f:Fixture)=>{const result=await f.sdk.rpc('get_owner_business',{business:f.business});assert.equal(result.error,null);return result.data as {media:{id:string;kind:string;staffId?:string}[]};};
const schema=async()=>(await db.query("select p.oid::regprocedure::text signature,md5(pg_get_functiondef(p.oid)) hash,coalesce(p.proacl::text,'') acl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('private','public') and p.prokind='f' order by 1")).rows;
try{
 await db.connect();
 if(cleanup){const f={...JSON.parse(readFileSync(fixturePath,'utf8')),sdk:client()};await removeFixture(f);writeFileSync(fixturePath,JSON.stringify({cleaned:true}));check('Removed only the recorded optional test fixture');}
 else{
  const ready=await mediaFetch('/__acceptance');assert.equal(ready.status,200);assert.equal((await ready.json()).project,'pdraombytacqqseueuvf');
  before=await protectedSnapshot(db);history=(await db.query('select * from supabase_migrations.schema_migrations order by version')).rows;functions=await schema();
  const a=await createFixture();
  if(keep){const {sdk:_,...saved}=a;void _;writeFileSync(fixturePath,JSON.stringify(saved,null,2));check('Optional test login prepared; existing authorized owner accounts also work');}
  else{
   const b=await createFixture(),image=await sharp({create:{width:800,height:450,channels:3,background:{r:35,g:100,b:160}}}).jpeg({quality:80}).toBuffer();
   const upload=async(actor:Fixture,target:Fixture,kind:string,staffId=target.staff,bytes=image,mime='image/jpeg')=>{
    const form=new FormData();form.set('businessId',target.business);form.set('expectedActorId',actor.actor);form.set('kind',kind);if(kind==='professional')form.set('staffId',staffId);form.set('file',new Blob([new Uint8Array(bytes)],{type:mime}),'photo.jpg');
    return mediaFetch('/api/business-media',{method:'POST',headers:{Authorization:await authorization(actor)},body:form});
   };
   const remove=async(actor:Fixture,target:Fixture,id:string)=>mediaFetch('/api/business-media',{method:'DELETE',headers:{Authorization:await authorization(actor),'Content-Type':'application/json'},body:JSON.stringify({businessId:target.business,mediaId:id,expectedActorId:actor.actor})});
   assert.equal((await mediaFetch('/api/business-media',{method:'POST',body:new FormData()})).status,403);check('The shared API rejects unauthenticated writes');
   for(const kind of ['professional','logo','cover']){
    assert.equal((await upload(b,a,kind)).status,403);assert.equal((await current(a)).media.length,0);check(`Other business owner cannot create ${kind}`);
    const firstResponse=await upload(a,a,kind);assert.equal(firstResponse.status,201);const first=(await firstResponse.json()).id as string;assert.ok((await current(a)).media.some(media=>media.id===first&&media.kind===kind&&(kind!=='professional'||media.staffId===a.staff)));
    const delivered=await mediaFetch(`/api/business-media/${first}`,{headers:{Authorization:await authorization(a)}});assert.equal(delivered.status,200);assert.equal(delivered.headers.get('content-type'),'image/jpeg');
    const bytes=Buffer.from(await delivered.arrayBuffer()),metadata=await sharp(bytes).metadata();assert.equal(metadata.width,800);assert.equal(metadata.height,450);
    const attachment=await a.sdk.rpc('get_business_media',{media:first});assert.equal(attachment.error,null);const object=await admin.storage.from('business-media').download((attachment.data as {objectPath:string}).objectPath);assert.equal(object.error,null);assert.deepEqual(bytes,Buffer.from(await object.data!.arrayBuffer()));check(`Ordinary owner uploads ${kind}; association and private Storage bytes match`);
    assert.equal((await mediaFetch(`/api/business-media/${first}`)).status,404);assert.equal((await mediaFetch(`/api/business-media/${first}`,{headers:{Authorization:await authorization(b)}})).status,404);check(`Anonymous and other-owner reads of draft ${kind} are denied`);
    assert.equal((await upload(b,a,kind)).status,403);assert.equal((await remove(b,a,first)).status,403);assert.equal((await remove(b,b,first)).status,403);assert.deepEqual((await current(a)).media.map(media=>media.id),[first]);check(`Other owner cannot replace/delete ${kind} or relabel its business`);
    const ownB=await upload(b,b,kind);assert.equal(ownB.status,201);const bId=(await ownB.json()).id as string;assert.equal((await remove(b,b,bId)).status,200);check(`A second unlisted owner uploads/removes its own ${kind} through the identical API`);
    if(kind==='professional'){assert.equal((await upload(a,a,kind,b.staff)).status,403);assert.deepEqual((await current(a)).media.map(media=>media.id),[first]);check('An owner cannot attach another business professional');}
    const replacement=await upload(a,a,kind);assert.equal(replacement.status,201);const next=(await replacement.json()).id as string;assert.deepEqual((await current(a)).media.map(media=>media.id),[next]);assert.equal((await remove(a,a,next)).status,200);
    const objects=await admin.storage.from('business-media').list(a.business,{limit:100});assert.equal(objects.error,null);assert.equal(objects.data?.length,0);check(`Authorized ${kind} replacement/removal and Storage cleanup succeed`);
   }
   assert.equal((await upload(a,a,'logo',a.staff,Buffer.from('not image pixels'))).status,400);assert.equal((await current(a)).media.length,0);check('The shared server still rejects invalid image content');
   assert.equal((await mediaFetch('/api/admin')).status,404);check('The development tunnel exposes no admin/application pages');
  }
 }
}catch(error){const failure=error as Error&{cause?:{code?:string}};process.stdout.write(`Acceptance failed: ${error instanceof assert.AssertionError?error.message:`${failure.name} ${failure.cause?.code??''}; sensitive details suppressed`}\n`);process.exitCode=1;}
finally{
 try{
  if(!cleanup&&(!keep||process.exitCode)){
   for(const f of [...fixtures].reverse())await removeFixture(f);
   if(before){const after=await protectedSnapshot(db);delete before['private.abuse_windows'];delete after['private.abuse_windows'];assert.deepEqual(after,before);check('Pre-existing protected data preserved after invocation-owned cleanup');}
  }
  if(history)assert.deepEqual((await db.query('select * from supabase_migrations.schema_migrations order by version')).rows,history);
  if(functions)assert.deepEqual(await schema(),functions);
  writeFileSync(keep?'.tools/iphone-media-preparation.json':cleanup?'.tools/iphone-media-cleanup.json':'.tools/iphone-media-results.json',JSON.stringify({passed:!process.exitCode,origin,physicalDevice:false,mockedResponses:false,checks},null,2));
 }catch{process.stdout.write('Scoped cleanup or preservation failed; inspect this invocation before rerunning.\n');process.exitCode=1;}
 await db.end();
}
