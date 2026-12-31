/** Actual HTTPS -> shared Next API -> installed RPC -> private Storage. Invocation-owned tests only. */
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {createClient} from '@supabase/supabase-js';
import sharp from 'sharp';
import {usableMediaState} from './iphone-dev-support.ts';
import {hostedDb,hostedEnv as env,protectedSnapshot} from './onboarding-hosted-support.ts';

const args=process.argv.slice(2),fullLocal=args.includes('--full-local'),keep=args.includes('--prepare'),cleanup=args.includes('--cleanup'),pending=args.includes('--pending'),smoke=args.includes('--smoke')||args.includes('--smoke-local'),local=fullLocal||args.includes('--avatars-local')||args.includes('--smoke-local'),avatars=args.includes('--avatars-local')||args.includes('--avatars');
assert.ok(args.length<=1&&args.every(arg=>['--prepare','--cleanup','--pending','--smoke','--avatars','--avatars-local','--smoke-local','--full-local'].includes(arg)));
let origin=local?'http://127.0.0.1:3184':process.env.EXPO_PUBLIC_SITE_URL??usableMediaState(JSON.parse(readFileSync('.tools/iphone-media-origin.json','utf8')))?.origin??'';assert.equal(new URL(origin).protocol,local?'http:':'https:');
async function mediaFetch(path:string,init:RequestInit={}){
 if(!local){const state=usableMediaState(JSON.parse(readFileSync('.tools/iphone-media-origin.json','utf8')));assert.ok(state,'MEDIA_LEASE_NOT_READY');origin=state.origin;assert.equal(new URL(origin).protocol,'https:');}
 else assert.equal(origin,'http://127.0.0.1:3184'); // Explicit server acceptance; never used by Expo or reported as HTTPS/device evidence.
 const headers=new Headers(init.headers);headers.set('Connection','close');headers.set('X-Media-Trace',`acceptance-${randomUUID()}`);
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
const resultPath=keep?'.tools/iphone-media-preparation.json':cleanup?'.tools/iphone-media-cleanup.json':pending?'.tools/iphone-media-pending-results.json':smoke?(local?'.tools/iphone-media-smoke-local-results.json':'.tools/iphone-media-smoke-results.json'):local?(fullLocal?'.tools/iphone-media-full-local-results.json':'.tools/iphone-media-avatar-local-results.json'):avatars?'.tools/iphone-media-avatar-results.json':'.tools/iphone-media-results.json';
const startedAt=new Date().toISOString();let verificationStage='acceptance',failureStage:string|undefined,failureCode:string|undefined,failureHttpStatus:number|undefined,changedTables:string[]=[];
function saveResult(passed:boolean){writeFileSync(resultPath,JSON.stringify({passed,startedAt,finishedAt:new Date().toISOString(),origin,physicalDevice:false,mockedResponses:false,checks,...(failureStage?{failureStage,failureCode,...(failureHttpStatus?{failureHttpStatus}:{})}:{}),...(changedTables.length?{changedTables}:{})},null,2));}
saveResult(false); // A failed/interrupted invocation must never leave an older passing result.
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
  const ready=await mediaFetch('/__acceptance');assert.equal(ready.status,200);const readiness=await ready.json();assert.equal(readiness.project,'pdraombytacqqseueuvf');assert.equal(readiness.upstreamReady,true);
  before=await protectedSnapshot(db);history=(await db.query('select * from supabase_migrations.schema_migrations order by version')).rows;functions=await schema();
  const a=await createFixture();
  if(keep){const {sdk:_,...saved}=a;void _;writeFileSync(fixturePath,JSON.stringify(saved,null,2));check('Optional test login prepared; existing authorized owner accounts also work');}
  else{
   const b=smoke||avatars?a:await createFixture(),image=await sharp({create:{width:800,height:450,channels:3,background:{r:35,g:100,b:160}}}).jpeg({quality:80}).toBuffer();
   const png=await sharp(image).png().toBuffer();
   const upload=async(actor:Fixture,target:Fixture,kind:string,staffId=target.staff,bytes=kind==='cover'?png:image,mime=kind==='cover'?'image/png':'image/jpeg',mediaId?:string)=>{
    const form=new FormData();if(mediaId)form.set('mediaId',mediaId);form.set('businessId',target.business);form.set('expectedActorId',actor.actor);form.set('kind',kind);if(kind==='professional')form.set('staffId',staffId);form.set('file',new Blob([new Uint8Array(bytes)],{type:mime}),mime==='image/png'?'photo.png':'photo.jpg');
    return mediaFetch('/api/business-media',{method:'POST',headers:{Authorization:await authorization(actor)},body:form});
   };
   const remove=async(actor:Fixture,target:Fixture,id:string)=>mediaFetch('/api/business-media',{method:'DELETE',headers:{Authorization:await authorization(actor),'Content-Type':'application/json'},body:JSON.stringify({businessId:target.business,mediaId:id,expectedActorId:actor.actor})});
   assert.equal((await mediaFetch('/api/business-media',{method:'POST',body:new FormData()})).status,403);check('The shared API rejects unauthenticated writes');
   const auth=await authorization(a);
   const forbiddenHeaders:Record<string,string>[]=[{Authorization:auth,Origin:'https://evil.invalid'},{Authorization:auth,Origin:origin},{Origin:'https://evil.invalid','X-Forwarded-Host':'localhost:3000','X-Forwarded-Proto':'https'}];
   for(const headers of forbiddenHeaders)assert.equal((await mediaFetch('/api/business-media',{method:'POST',headers,body:new FormData()})).status,403);
   check('Foreign and tunnel browser Origins fail; spoofed forwarded headers cannot bypass CSRF');
   const forgedForm=new FormData();forgedForm.set('businessId',a.business);forgedForm.set('kind','logo');forgedForm.set('file',new Blob([new Uint8Array(image)],{type:'image/jpeg'}),'photo.jpg');
   const forged=await mediaFetch('/api/business-media',{method:'POST',headers:{Authorization:'Bearer '+'x'.repeat(30)},body:forgedForm});assert.equal(forged.status,403);assert.equal(forged.headers.get('x-media-stage'),'session');assert.equal((await current(a)).media.length,0);check('A native-shaped but forged bearer passes origin policy and is rejected at verified session');
   if(pending){
    const uploaded=await upload(a,a,'logo');assert.equal(uploaded.status,201);const id=(await uploaded.json()).id as string;
    const location=(await db.query('select id from public.locations where business_id=$1',[a.business])).rows[0].id;
    const service=await a.sdk.rpc('save_operational_service',{business:a.business,service:null!,definition:{name:'Fictional media review service',description:'Synthetic acceptance only',categoryId:'20000000-0000-4000-8000-000000000001',priceCents:1500,durationMinutes:30,bufferBeforeMinutes:0,bufferAfterMinutes:0,active:true,locationIds:[location],staffIds:[]}});assert.equal(service.error,null);
    const staff=await a.sdk.rpc('save_operational_staff',{business:a.business,staff_member:a.staff,definition:{publicName:'Fictional Photo Professional',active:true,locationIds:[location],serviceIds:[service.data],userId:a.actor}});assert.equal(staff.error,null);
    for(const staff_member of [null,a.staff]){const hours=await a.sdk.rpc('replace_weekly_hours',{business:a.business,location,staff_member:staff_member!,intervals:[{weekday:1,start:'09:00',end:'17:00'}]});assert.equal(hours.error,null);}
    const settings=await a.sdk.rpc('save_booking_settings',{business:a.business,settings:{leadMinutes:60,horizonDays:30,cancellationCutoffMinutes:1440,slotStepMinutes:15}});assert.equal(settings.error,null);
    const requested=await a.sdk.rpc('request_business_publication',{business:a.business});assert.equal(requested.error,null);
    assert.equal((await current(a)).media.some(media=>media.id===id),true);
    assert.equal((await upload(a,a,'logo')).status,403);assert.equal((await remove(a,a,id)).status,403);
    assert.equal((await mediaFetch(`/api/business-media/${id}`)).status,404);
    assert.equal((await current(a)).media.some(media=>media.id===id),true);check('Pending review preserves committed media and rejects upload/deletion; anonymous draft read remains denied');
   }
   if(avatars){
    verificationStage='avatar_draft';
    assert.equal((await upload(a,a,'logo')).status,201);
    const firstResponse=await upload(a,a,'professional');assert.equal(firstResponse.status,201);const first=(await firstResponse.json()).id as string;
    const path=`/api/business-media/professional/${a.business}/${a.staff}?slug=${a.marker}`;
    assert.equal((await mediaFetch(path)).status,404);assert.equal((await mediaFetch(path,{headers:{Authorization:await authorization(a)}})).status,404);check('A stored pending professional photo remains hidden, including from owner cookies/bearer on the public avatar route');
    verificationStage='avatar_fixture_publication';
    const location=(await db.query('select id from public.locations where business_id=$1',[a.business])).rows[0].id;
    const service=await a.sdk.rpc('save_operational_service',{business:a.business,service:null!,definition:{name:'Fictional avatar service',description:'Isolated avatar verification',categoryId:'20000000-0000-4000-8000-000000000001',priceCents:1500,durationMinutes:30,bufferBeforeMinutes:0,bufferAfterMinutes:0,active:true,locationIds:[location],staffIds:[]}});assert.equal(service.error,null);
    assert.equal((await a.sdk.rpc('save_operational_staff',{business:a.business,staff_member:a.staff,definition:{publicName:'Fictional Photo Professional',active:true,locationIds:[location],serviceIds:[service.data],userId:a.actor}})).error,null);
    for(const staff_member of [null,a.staff])assert.equal((await a.sdk.rpc('replace_weekly_hours',{business:a.business,location,staff_member:staff_member!,intervals:[{weekday:1,start:'09:00',end:'17:00'}]})).error,null);
    assert.equal((await a.sdk.rpc('save_booking_settings',{business:a.business,settings:{leadMinutes:60,horizonDays:30,cancellationCutoffMinutes:1440,slotStepMinutes:15}})).error,null);
    assert.equal((await a.sdk.rpc('request_business_publication',{business:a.business})).error,null);
    // Only this invocation's synthetic fixture; never approve user media.
    await db.query('select private.decide_business_publication($1,$2,$3,$4)',[a.business,'approve','Synthetic avatar verification','Invocation-owned avatar acceptance']);
    verificationStage='avatar_approved';
    const catalogue=await client().rpc('get_public_business',{business_slug:a.marker});assert.equal(catalogue.error,null);assert.ok((catalogue.data as {media:{id:string;staffId:string}[]}).media.some(m=>m.id===first&&m.staffId===a.staff));
    const shown=await mediaFetch(path);assert.equal(shown.status,200);assert.equal(shown.headers.get('cache-control'),'private, no-store');assert.equal((await sharp(Buffer.from(await shown.arrayBuffer())).metadata()).width,800);check('Approved JPEG traverses the actual public catalogue and private Storage proxy');
    assert.equal((await mediaFetch(`/api/business-media/professional/${randomUUID()}/${a.staff}`)).status,404);check('An employee cannot be relabeled into another tenant');
    verificationStage='avatar_replacement';
    const png=await sharp(image).png().toBuffer(),replacement=await upload(a,a,'professional',a.staff,png,'image/png');assert.equal(replacement.status,201);const next=(await replacement.json()).id as string;
    const owner=await a.sdk.rpc('get_owner_business',{business:a.business});assert.equal(owner.error,null);assert.equal((owner.data as {postApprovalEditsEnabled?:boolean}).postApprovalEditsEnabled,true);assert.equal((owner.data as {status:string}).status,'published');
    const immediate=await mediaFetch(path);assert.equal(immediate.status,200);assert.equal(immediate.headers.get('content-type'),'image/png');await immediate.arrayBuffer();check('Verified-business PNG replacement is public immediately and retains published status without another review');
    assert.equal((await mediaFetch(`/api/business-media/${first}`)).status,404);
    const fresh=await mediaFetch(path);assert.equal(fresh.status,200);assert.equal(fresh.headers.get('content-type'),'image/png');await fresh.arrayBuffer();
    const restarted=client();assert.equal((await restarted.rpc('get_public_business',{business_slug:a.marker})).error,null);assert.equal((await mediaFetch(path)).status,200);check('Approved PNG replacement survives fresh clients and uncached HTTP readback');
    verificationStage='avatar_delete';assert.equal((await remove(a,a,next)).status,200);assert.equal((await mediaFetch(path)).status,404);const deleted=await client().rpc('get_public_business',{business_slug:a.marker});assert.ok(!(deleted.data as {media:{kind:string}[]}).media.some(m=>m.kind==='professional'));check('Deletion removes the public projection and avatar; no stale image URL remains');
   }
   for(const kind of pending||avatars?[]:smoke?['logo','cover']:['professional','logo','cover']){
    if(!smoke){assert.equal((await upload(b,a,kind)).status,403);assert.equal((await current(a)).media.length,0);check(`Other business owner cannot create ${kind}`);}
    const requestId=smoke?randomUUID():undefined;
    const raced=smoke?await Promise.all([upload(a,a,kind,a.staff,undefined,undefined,requestId),upload(a,a,kind,a.staff,undefined,undefined,requestId)]):[await upload(a,a,kind)];
    if(smoke){assert.ok(raced.every(response=>[201,409,503].includes(response.status)));check(`Concurrent ${kind} requests use one stable ID; HTTP ${raced.map(response=>response.status).join('/')}`);}
    const firstResponse=raced.find(response=>response.status===201)??raced[0]!;assert.equal(firstResponse.status,201,`upload ${kind}: HTTP ${firstResponse.status}; stage ${firstResponse.headers.get('X-Media-Stage')??'unknown'}`);const first=(await firstResponse.json()).id as string;assert.ok((await current(a)).media.some(media=>media.id===first&&media.kind===kind&&(kind!=='professional'||media.staffId===a.staff)));
    const delivered=await mediaFetch(`/api/business-media/${first}`,{headers:{Authorization:await authorization(a)}});assert.equal(delivered.status,200);assert.equal(delivered.headers.get('content-type'),kind==='cover'?'image/png':'image/jpeg');
    const bytes=Buffer.from(await delivered.arrayBuffer()),metadata=await sharp(bytes).metadata();assert.equal(metadata.width,800);assert.equal(metadata.height,450);
    const attachment=await a.sdk.rpc('get_business_media',{media:first});assert.equal(attachment.error,null);const object=await admin.storage.from('business-media').download((attachment.data as {objectPath:string}).objectPath);assert.equal(object.error,null);assert.deepEqual(bytes,Buffer.from(await object.data!.arrayBuffer()));check(`Ordinary owner uploads ${kind}; association and private Storage bytes match`);
    if(smoke){const replay=await upload(a,a,kind,a.staff,undefined,undefined,requestId);assert.equal(replay.status,201);assert.equal((await replay.json()).id,first);assert.deepEqual((await current(a)).media.map(media=>media.id),[first]);const one=await admin.storage.from('business-media').list(a.business,{limit:100});assert.equal(one.error,null);assert.equal(one.data?.length,1);check(`Replay of ${kind} keeps exactly one attachment and Storage object`);assert.equal((await remove(a,a,first)).status,200);assert.equal((await current(a)).media.length,0);check(`Persisted ${kind} removed through authenticated API`);continue;}
    assert.equal((await mediaFetch(`/api/business-media/${first}`)).status,404);assert.equal((await mediaFetch(`/api/business-media/${first}`,{headers:{Authorization:await authorization(b)}})).status,404);check(`Anonymous and other-owner reads of draft ${kind} are denied`);
    assert.equal((await upload(b,a,kind)).status,403);assert.equal((await remove(b,a,first)).status,403);assert.equal((await remove(b,b,first)).status,403);assert.deepEqual((await current(a)).media.map(media=>media.id),[first]);check(`Other owner cannot replace/delete ${kind} or relabel its business`);
    const ownB=await upload(b,b,kind);assert.equal(ownB.status,201);const bId=(await ownB.json()).id as string;assert.equal((await remove(b,b,bId)).status,200);check(`A second unlisted owner uploads/removes its own ${kind} through the identical API`);
    if(kind==='professional'){assert.equal((await upload(a,a,kind,b.staff)).status,403);assert.deepEqual((await current(a)).media.map(media=>media.id),[first]);check('An owner cannot attach another business professional');}
    const replacement=await upload(a,a,kind);assert.equal(replacement.status,201);const next=(await replacement.json()).id as string;assert.deepEqual((await current(a)).media.map(media=>media.id),[next]);assert.equal((await remove(a,a,next)).status,200);
    const objects=await admin.storage.from('business-media').list(a.business,{limit:100});assert.equal(objects.error,null);assert.equal(objects.data?.length,0);check(`Authorized ${kind} replacement/removal and Storage cleanup succeed`);
   }
   if(!pending&&!avatars){assert.equal((await upload(a,a,'logo',a.staff,Buffer.from('not image pixels'))).status,400);assert.equal((await current(a)).media.length,0);check('The shared server still rejects invalid image content');}
   assert.equal((await mediaFetch('/api/admin')).status,404);check('The development tunnel exposes no admin/application pages');
  }
 }
}catch(error){failureStage=verificationStage;const info=error as {code?:unknown;actual?:unknown;message?:unknown};failureCode=info.message==='MEDIA_LEASE_NOT_READY'?'MEDIA_LEASE_NOT_READY':info.code==='ERR_ASSERTION'?'ASSERTION_FAILED':'REQUEST_FAILED';if(typeof info.actual==='number'&&info.actual>=100&&info.actual<=599)failureHttpStatus=info.actual;process.stdout.write(`Acceptance failed at ${verificationStage}; code ${failureCode}${failureHttpStatus?`; HTTP ${failureHttpStatus}`:''}; sensitive details suppressed\n`);process.exitCode=1;}
finally{
 try{
  if(!cleanup&&(!keep||process.exitCode)){
   verificationStage='fixture_cleanup';
   for(const f of [...fixtures].reverse())await removeFixture(f);
   if(before){verificationStage='protected_snapshot';const after=await protectedSnapshot(db);delete before['private.abuse_windows'];delete after['private.abuse_windows'];changedTables=[...new Set([...Object.keys(before),...Object.keys(after)])].filter(key=>JSON.stringify(before![key])!==JSON.stringify(after[key]));assert.equal(changedTables.length,0);check('Pre-existing protected data preserved after invocation-owned cleanup');}
  }
  verificationStage='migration_history';
  if(history)assert.deepEqual((await db.query('select * from supabase_migrations.schema_migrations order by version')).rows,history);
  verificationStage='function_preservation';
  if(functions)assert.deepEqual(await schema(),functions);
 }catch{failureStage=verificationStage;process.stdout.write(`Scoped cleanup/preservation failed at ${verificationStage}${changedTables.length?`: ${changedTables.join(', ')}`:''}; inspect before rerunning.\n`);process.exitCode=1;}
 saveResult(!process.exitCode);
 await db.end();
}
