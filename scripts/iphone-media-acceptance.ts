/** Actual HTTPS -> Next API -> installed RPC -> private Storage acceptance. Synthetic fixtures only. */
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
const admin=createClient(env.SUPABASE_DEV_URL!,env.SUPABASE_DEV_SECRET_KEY!,options),sdk=createClient(env.SUPABASE_DEV_URL!,env.SUPABASE_DEV_PUBLISHABLE_KEY!,options),db=hostedDb();
const fixturePath='.tools/iphone-media-fixture.json';
if(keep&&existsSync(fixturePath))assert.ok(JSON.parse(readFileSync(fixturePath,'utf8')).cleaned,'Clean the previous physical-acceptance fixture before preparing another.');
let actor='',business='',marker=`iphone-media-${randomBytes(8).toString('hex')}`,email=`${marker}@rantelio.invalid`,password=randomBytes(24).toString('base64url'),staff='';
const checks:string[]=[],check=(message:string)=>{checks.push(message);process.stdout.write(`ok ${checks.length} - ${message}\n`);};
let before:Awaited<ReturnType<typeof protectedSnapshot>>|undefined,history:unknown,functions:unknown;
async function removeFixture(){
 if(!actor)return;
 const user=await admin.auth.admin.getUserById(actor);assert.equal(user.data.user?.email,email);assert.equal(user.data.user?.app_metadata.rantelio_iphone_media_fixture,marker);
 const owned=await db.query('select id,name from public.businesses where created_by=$1',[actor]);
 for(const row of owned.rows){assert.equal(row.id,business);assert.ok(row.name.startsWith('Fictional iPhone Media '));
  const objects=await admin.storage.from('business-media').list(business,{limit:100});assert.equal(objects.error,null);
  const paths=(objects.data??[]).map(object=>`${business}/${object.name}`);if(paths.length)assert.equal((await admin.storage.from('business-media').remove(paths)).error,null);
  await db.query('delete from public.businesses where id=$1 and created_by=$2',[business,actor]);
 }
 await db.query('delete from private.abuse_windows where subject=$1',[actor]);await sdk.auth.signOut({scope:'local'});assert.equal((await admin.auth.admin.deleteUser(actor)).error,null);
}
try{
 await db.connect();
 if(cleanup){const saved=JSON.parse(readFileSync(fixturePath,'utf8'));({actor,business,marker,email,password}=saved);await removeFixture();writeFileSync(fixturePath,JSON.stringify({cleaned:true}));check('Removed only the recorded synthetic physical-acceptance fixture');}
 else{
  const ready=await mediaFetch('/__acceptance');assert.equal(ready.status,200);assert.equal((await ready.json()).project,'pdraombytacqqseueuvf');
  before=await protectedSnapshot(db);history=(await db.query('select * from supabase_migrations.schema_migrations order by version')).rows;
  functions=(await db.query("select p.oid::regprocedure::text signature,md5(pg_get_functiondef(p.oid)) hash,coalesce(p.proacl::text,'') acl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('private','public') and p.prokind='f' order by 1")).rows;
  const created=await admin.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{rantelio_iphone_media_fixture:marker},user_metadata:{display_name:'Fictional iPhone Media Owner',locale:'en',onboarding_intent:'professional'}});assert.equal(created.error,null);actor=created.data.user!.id;
  assert.equal((await sdk.auth.signInWithPassword({email,password})).error,null);
  const begun=await sdk.rpc('begin_business_onboarding',{business_name:`Fictional iPhone Media ${marker}`,category:'20000000-0000-4000-8000-000000000001'});assert.equal(begun.error,null);business=begun.data as string;assert.ok(business);
  const profile=await sdk.rpc('save_business_profile',{business,profile:{name:`Fictional iPhone Media ${marker}`,slug:marker,description:'Synthetic upload acceptance only; never publish.',categoryId:'20000000-0000-4000-8000-000000000001',phone:'+357 22000000',email:'',website:'',location:{address:'Fictional acceptance address',city:'Kato Polemidia',district:'Limassol',latitude:null,longitude:null,timezone:'Europe/Nicosia'}}});assert.equal(profile.error,null);
  const location=(await db.query('select id from public.locations where business_id=$1',[business])).rows[0].id;
  const professional=await sdk.rpc('save_operational_staff',{business,staff_member:null!,definition:{publicName:'Fictional Photo Professional',active:true,locationIds:[location],serviceIds:[],userId:actor}});assert.equal(professional.error,null);staff=professional.data as string;assert.ok(staff);
  writeFileSync('.tools/iphone-media-scope.json',JSON.stringify({actor,business,marker}));
  const session=await sdk.auth.getSession(),authorization=`Bearer ${session.data.session!.access_token}`;
  const image=await sharp({create:{width:800,height:450,channels:3,background:{r:35,g:100,b:160}}}).jpeg({quality:80}).toBuffer();
  const current=async()=>{const result=await sdk.rpc('get_owner_business',{business});assert.equal(result.error,null);return result.data as {media:{id:string;kind:string;staffId?:string}[]};};
  const upload=async(kind:string)=>{const form=new FormData();form.set('businessId',business);form.set('expectedActorId',actor);form.set('kind',kind);if(kind==='professional')form.set('staffId',staff);form.set('file',new Blob([new Uint8Array(image)],{type:'image/jpeg'}),'photo.jpg');const response=await mediaFetch('/api/business-media',{method:'POST',headers:{Authorization:authorization},body:form});assert.equal(response.status,201,`Actual ${kind} upload`);return (await response.json()).id as string;};
  if(!keep)for(const kind of ['professional','logo','cover']){
   const first=await upload(kind);assert.ok((await current()).media.some(media=>media.id===first&&media.kind===kind&&(kind!=='professional'||media.staffId===staff)));
   const delivered=await mediaFetch(`/api/business-media/${first}`,{headers:{Authorization:authorization}});assert.equal(delivered.status,200);assert.equal(delivered.headers.get('content-type'),'image/jpeg');const bytes=Buffer.from(await delivered.arrayBuffer()),metadata=await sharp(bytes).metadata();assert.equal(metadata.width,800);assert.equal(metadata.height,450);const attachment=await sdk.rpc('get_business_media',{media:first});assert.equal(attachment.error,null);const object=await admin.storage.from('business-media').download((attachment.data as {objectPath:string}).objectPath);assert.equal(object.error,null);assert.deepEqual(bytes,Buffer.from(await object.data!.arrayBuffer()));check(`Actual ${kind} upload, authoritative association and private Storage download match`);
   assert.equal((await mediaFetch(`/api/business-media/${first}`)).status,404);check(`Anonymous access to draft ${kind} remains denied`);
   const second=await upload(kind);const replaced=await current();assert.ok(replaced.media.some(media=>media.id===second));assert.ok(!replaced.media.some(media=>media.id===first));check(`${kind} replacement removes the prior attachment`);
   const removed=await mediaFetch('/api/business-media',{method:'DELETE',headers:{Authorization:authorization,'Content-Type':'application/json'},body:JSON.stringify({businessId:business,mediaId:second,expectedActorId:actor})});assert.equal(removed.status,200);assert.ok(!(await current()).media.some(media=>media.id===second));
   const objects=await admin.storage.from('business-media').list(business,{limit:100});assert.equal(objects.error,null);assert.equal(objects.data?.length,0);check(`${kind} removal and private Storage cleanup are confirmed`);
  }
  assert.equal((await mediaFetch('/api/admin')).status,404);check('The temporary tunnel exposes no admin or application pages');
  const forbidden=await mediaFetch('/api/business-media',{method:'DELETE',headers:{Authorization:authorization,'Content-Type':'application/json'},body:JSON.stringify({businessId:'30000000-0000-4000-8000-000000000001',mediaId:'90000000-0000-4000-8000-000000000001',expectedActorId:actor})});assert.equal(forbidden.status,403);check('The temporary proxy rejects every business outside its recorded synthetic scope');
  if(keep){writeFileSync(fixturePath,JSON.stringify({actor,business,staff,marker,email,password},null,2));check('Dedicated draft fixture retained in ignored local file for physical iPhone acceptance');}
 }
}catch(error){const failure=error as Error&{cause?:{code?:string}};process.stdout.write(`Acceptance failed: ${error instanceof assert.AssertionError?error.message:`${failure.name} ${failure.cause?.code??''}; sensitive details suppressed`}\n`);process.exitCode=1;}
finally{
 try{
  if(cleanup||!keep||process.exitCode)writeFileSync('.tools/iphone-media-scope.json','{}');
  if(!cleanup&&(!keep||process.exitCode)){
   await removeFixture();
   if(before){const after=await protectedSnapshot(db);delete before['private.abuse_windows'];delete after['private.abuse_windows'];assert.deepEqual(after,before);check('Original protected data preserved after scoped synthetic cleanup');}
  }
  if(history)assert.deepEqual((await db.query('select * from supabase_migrations.schema_migrations order by version')).rows,history);
  if(functions)assert.deepEqual((await db.query("select p.oid::regprocedure::text signature,md5(pg_get_functiondef(p.oid)) hash,coalesce(p.proacl::text,'') acl from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('private','public') and p.prokind='f' order by 1")).rows,functions);
  writeFileSync(keep?'.tools/iphone-media-preparation.json':cleanup?'.tools/iphone-media-cleanup.json':'.tools/iphone-media-results.json',JSON.stringify({passed:!process.exitCode,origin,physicalDevice:false,mockedResponses:false,checks},null,2));
 }catch{process.stdout.write('Scoped cleanup or preservation failed; inspect this invocation before rerunning.\n');process.exitCode=1;}
 await db.end();
}
