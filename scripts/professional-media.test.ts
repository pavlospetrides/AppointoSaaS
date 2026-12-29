import {beforeEach,expect,it,vi} from 'vitest';
import sharp from 'sharp';
import {fixtureBusiness} from '../tests/e2e/customer-booking-fixture.ts';
const mocks=vi.hoisted(()=>({rpc:vi.fn(),recovery:vi.fn(),capability:vi.fn(),owner:vi.fn(),upload:vi.fn(),remove:vi.fn(),download:vi.fn()}));
vi.mock('server-only',()=>({}));
vi.mock('../apps/web/src/auth/request-client',()=>({trustedMutation:()=>true,mutationOriginDecision:()=>({allowed:true,reason:'NATIVE_BEARER'}),requestClient:async()=>({rpc:mocks.owner,auth:{getUser:async()=>({data:{user:{id:'10000000-0000-4000-8000-000000000003',email_confirmed_at:'confirmed'}},error:null}),getSession:async()=>({data:{session:null}})}})}));
vi.mock('@supabase/supabase-js',()=>({createClient:()=>({rpc:(name:string,args:unknown)=>name==='recover_business_media_upload'?mocks.recovery(args):name==='media_recovery_capability'?mocks.capability():mocks.rpc(name,args),storage:{from:()=>({upload:mocks.upload,remove:mocks.remove,download:mocks.download})}})}));
import {uploadMedia,deleteMedia,mediaReadiness,recoverMediaUpload,recoveryRequired} from '../apps/web/src/business/media-server.ts';
const actor='10000000-0000-4000-8000-000000000003',professional='60000000-0000-4000-8000-000000000099';
it('provides read-only media readiness without authenticating or reserving/uploading anything',async()=>{const response=await mediaReadiness();expect(response.status).toBe(200);expect(await response.json()).toEqual({service:'business-media',version:1,ownerContract:2,ready:true,project:'pdraombytacqqseueuvf'});expect(mocks.owner).not.toHaveBeenCalled();expect(mocks.rpc).not.toHaveBeenCalled();expect(mocks.upload).not.toHaveBeenCalled();});
beforeEach(()=>{vi.clearAllMocks();delete process.env.RANTELIO_MEDIA_RECOVERY_REQUIRED;mocks.recovery.mockResolvedValue({data:null,error:{code:'PGRST202'}});mocks.capability.mockResolvedValue({data:null,error:{code:'PGRST202'}});process.env.NEXT_PUBLIC_SUPABASE_URL='https://pdraombytacqqseueuvf.supabase.co';process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='sb_publishable_fixture';process.env.SUPABASE_DEV_SECRET_KEY='sb_secret_fixture';mocks.owner.mockResolvedValue({data:{...fixtureBusiness,status:'draft'},error:null});mocks.rpc.mockImplementation(async(name:string)=>({data:name==='commit_professional_photo'?{replacedPaths:[]}:null,error:null}));mocks.upload.mockResolvedValue({error:null});mocks.download.mockResolvedValue({data:null,error:{code:'not_found'}});});
async function request(staffId=professional,mime='image/png',mediaId?:string){
 const image=await sharp({create:{width:8,height:8,channels:3,background:'#345678'}}).png().toBuffer(),form=new FormData();
 if(mediaId)form.append('mediaId',mediaId);
 form.append('businessId',fixtureBusiness.id);form.append('kind','professional');form.append('staffId',staffId);form.append('expectedActorId',actor);form.append('file',new Blob([image],{type:mime}),'photo.png');
 const claims=Buffer.from(JSON.stringify({session_id:'20000000-0000-4000-8000-000000000001'})).toString('base64url');
 return new Request('https://approved.example.test/api/business-media',{method:'POST',headers:{Authorization:`Bearer fixture.${claims}.fixture`},body:form});
}
it('uses the owner/session-bound professional reservation and commit before success',async()=>{
 const response=await uploadMedia(await request());expect(response.status).toBe(201);
 expect(mocks.rpc).toHaveBeenCalledWith('reserve_professional_photo_upload',expect.objectContaining({business:fixtureBusiness.id,professional,actor,actor_session:'20000000-0000-4000-8000-000000000001'}));
 expect(mocks.rpc).toHaveBeenCalledWith('commit_professional_photo',expect.objectContaining({professional}));expect(mocks.upload).toHaveBeenCalledTimes(1);
});
it('reports an unapplied photo schema without attempting a Storage write',async()=>{
 mocks.rpc.mockResolvedValue({data:null,error:{code:'PGRST202'}});const response=await uploadMedia(await request());expect(response.status).toBe(503);expect(await response.json()).toEqual({error:'SCHEMA_REQUIRED'});expect(mocks.upload).not.toHaveBeenCalled();
});
it('rejects unauthorized ownership and cross-tenant professional reservations before Storage',async()=>{
 mocks.owner.mockResolvedValueOnce({data:null,error:null});expect((await uploadMedia(await request())).status).toBe(403);
 mocks.rpc.mockResolvedValue({data:null,error:{code:'42501'}});expect((await uploadMedia(await request())).status).toBe(403);expect(mocks.upload).not.toHaveBeenCalled();
});
it('does not loosen image decoding or staff identifier validation',async()=>{
 expect((await uploadMedia(await request('not-an-id'))).status).toBe(400);expect((await uploadMedia(await request(professional,'image/jpeg'))).status).toBe(400);expect(mocks.upload).not.toHaveBeenCalled();
});

it('identifies Storage failure without exposing provider messages or claiming success',async()=>{
 mocks.upload.mockResolvedValueOnce({error:{message:'sensitive provider detail'}});
 const response=await uploadMedia(await request());expect(response.status).toBe(503);
 expect(response.headers.get('X-Media-Stage')).toBe('storage_upload');
 expect(await response.text()).not.toContain('sensitive');
 expect(mocks.rpc.mock.calls.some(call=>call[0]==='commit_professional_photo')).toBe(false);
});

it('reconciles an already committed identity without another reservation or Storage upload',async()=>{
 const id='90000000-0000-4000-8000-000000000099';mocks.owner.mockResolvedValue({data:{...fixtureBusiness,status:'draft',media:[{id,kind:'professional',staffId:professional}]},error:null});
 const response=await uploadMedia(await request(professional,'image/png',id));expect(response.status).toBe(201);expect(await response.json()).toMatchObject({id,reconciled:true});expect(mocks.rpc).not.toHaveBeenCalled();expect(mocks.upload).not.toHaveBeenCalled();
});
it('resumes one reserved identity and never deletes an object after a duplicate upload response',async()=>{
 const id='90000000-0000-4000-8000-000000000099';mocks.rpc.mockImplementation(async(name:string)=>name.startsWith('reserve_')?{error:{code:'23505'}}:{data:{replacedPaths:[]},error:null});mocks.upload.mockResolvedValue({error:{statusCode:'409'}});mocks.download.mockImplementation(async()=>({data:new Blob([mocks.upload.mock.calls[0]![1]]),error:null}));
 const response=await uploadMedia(await request(professional,'image/png',id));expect(response.status).toBe(201);expect(await response.json()).toMatchObject({id});expect(mocks.remove).not.toHaveBeenCalled();expect(mocks.rpc).toHaveBeenCalledWith('commit_professional_photo',expect.objectContaining({media:id}));
});
it('rejects different bytes for a reserved identity without overwriting or deleting it',async()=>{
 mocks.rpc.mockResolvedValue({error:{code:'23505'}});mocks.upload.mockResolvedValue({error:{statusCode:'409'}});mocks.download.mockResolvedValue({data:new Blob(['different pixels']),error:null});const response=await uploadMedia(await request(professional,'image/png','90000000-0000-4000-8000-000000000099'));expect(response.status).toBe(409);expect(mocks.remove).not.toHaveBeenCalled();expect(mocks.rpc.mock.calls.some(call=>call[0]==='commit_professional_photo')).toBe(false);
});
it('accepts the installed owner capability with the same verified bearer/session and tenant checks',async()=>{
 mocks.owner.mockResolvedValue({data:{...fixtureBusiness,status:'published',editingEnabled:true,postApprovalEditsEnabled:true},error:null});
 expect((await uploadMedia(await request())).status).toBe(201);
 expect(mocks.rpc).toHaveBeenCalledWith('reserve_professional_photo_upload',expect.objectContaining({actor,actor_session:'20000000-0000-4000-8000-000000000001'}));
});
it('distinguishes an incompatible owner response from forbidden authentication',async()=>{
 mocks.owner.mockResolvedValue({data:{...fixtureBusiness,status:'draft',unknownFutureCapability:true},error:null});
 const response=await uploadMedia(await request());expect(response.status).toBe(503);expect(await response.json()).toEqual({error:'SCHEMA_REQUIRED'});expect(mocks.upload).not.toHaveBeenCalled();
});
it('bounds a stalled request body independently of the development proxy before reservation or Storage',async()=>{
 vi.useFakeTimers();const cancel=vi.fn();
 try{
  const init={method:'POST',headers:{'Content-Type':'multipart/form-data; boundary=stalled'},body:new ReadableStream<Uint8Array>({cancel}),duplex:'half'};
  const pending=uploadMedia(new Request('https://approved.example.test/api/business-media',init));
  await vi.advanceTimersByTimeAsync(30001);const response=await pending;
  expect(response.status).toBe(408);expect(response.headers.get('X-Media-Stage')).toBe('multipart');expect(await response.json()).toEqual({error:'TIMEOUT'});expect(cancel).toHaveBeenCalledTimes(1);expect(mocks.rpc).not.toHaveBeenCalled();expect(mocks.upload).not.toHaveBeenCalled();
 }finally{vi.useRealTimers();}
});
it('reports a stalled deletion body as timeout without disguising it as a forbidden session',async()=>{
 vi.useFakeTimers();
 try{
  const init={method:'DELETE',headers:{'Content-Type':'application/json'},body:new ReadableStream<Uint8Array>(),duplex:'half'};
  const pending=deleteMedia(new Request('https://approved.example.test/api/business-media',init));
  await vi.advanceTimersByTimeAsync(30001);const response=await pending;
  expect(response.status).toBe(408);expect(await response.json()).toEqual({error:'TIMEOUT'});expect(mocks.rpc).not.toHaveBeenCalled();expect(mocks.remove).not.toHaveBeenCalled();
 }finally{vi.useRealTimers();}
});
it('requires installed fenced recovery before advertising production media readiness',async()=>{
 process.env.RANTELIO_MEDIA_RECOVERY_REQUIRED='true';expect((await mediaReadiness()).status).toBe(503);mocks.capability.mockResolvedValue({data:1,error:null});expect(await (await mediaReadiness()).json()).toMatchObject({ready:true,recoveryContract:1});
});
it('fences expired identities before any Storage upload and never rotates them on an empty read alone',async()=>{
 const id='90000000-0000-4000-8000-000000000099';mocks.rpc.mockImplementation(async(name:string)=>name.startsWith('reserve_')?{error:{code:'23505'}}:{data:{replacedPaths:[]},error:null});mocks.recovery.mockResolvedValue({data:{id,state:'retired'},error:null});
 const response=await uploadMedia(await request(professional,'image/png',id));expect(response.status).toBe(409);expect(await response.json()).toEqual({error:'OPERATION_RETIRED',id});expect(mocks.upload).not.toHaveBeenCalled();
});
it('binds recovery and explicit active retirement to the verified owner/session/business/professional',async()=>{
 const id='90000000-0000-4000-8000-000000000099';mocks.recovery.mockResolvedValue({data:{id,state:'retired'},error:null});
 const original=await request();const response=await recoverMediaUpload(new Request(original.url,{method:'POST',headers:{Authorization:original.headers.get('authorization')!,'Content-Type':'application/json'},body:JSON.stringify({operation:'recover',businessId:fixtureBusiness.id,mediaId:id,expectedActorId:actor,kind:'professional',staffId:professional,mimeType:'image/png',retireActive:true})}));
 expect(response.status).toBe(200);expect(await response.json()).toEqual({id,state:'retired'});expect(mocks.recovery).toHaveBeenCalledWith(expect.objectContaining({business:fixtureBusiness.id,actor,actor_session:'20000000-0000-4000-8000-000000000001',professional,retire_active:true}));expect(mocks.upload).not.toHaveBeenCalled();
});

it('rejects actor changes and mismatched retirement receipts without touching Storage',async()=>{
 const id='90000000-0000-4000-8000-000000000099',original=await request();
 const recover=(expectedActorId:string)=>recoverMediaUpload(new Request(original.url,{method:'POST',headers:{Authorization:original.headers.get('authorization')!,'Content-Type':'application/json'},body:JSON.stringify({operation:'recover',businessId:fixtureBusiness.id,mediaId:id,expectedActorId,kind:'professional',staffId:professional,mimeType:'image/png'})}));
 expect((await recover(professional)).status).toBe(403);expect(mocks.recovery).not.toHaveBeenCalled();
 mocks.recovery.mockResolvedValue({data:{id:professional,state:'retired'},error:null});expect((await recover(actor)).status).toBe(503);expect(mocks.upload).not.toHaveBeenCalled();expect(mocks.remove).not.toHaveBeenCalled();
});
it('fails closed on unavailable recovery schema and preserves the uncertain identity',async()=>{
 const id='90000000-0000-4000-8000-000000000099',original=await request();
 const response=await recoverMediaUpload(new Request(original.url,{method:'POST',headers:{Authorization:original.headers.get('authorization')!,'Content-Type':'application/json'},body:JSON.stringify({operation:'recover',businessId:fixtureBusiness.id,mediaId:id,expectedActorId:actor,kind:'professional',staffId:professional,mimeType:'image/png'})}));
 expect(response.status).toBe(503);expect(await response.json()).toEqual({error:'SCHEMA_REQUIRED'});expect(mocks.upload).not.toHaveBeenCalled();expect(mocks.remove).not.toHaveBeenCalled();
});

it('requires the recovery capability in staging/production even without deployment operator flags',()=>{
 const previous=process.env.NEXT_PUBLIC_APP_ENV,marker=process.env.RANTELIO_DEPLOYMENT;
 try{delete process.env.RANTELIO_DEPLOYMENT;for(const name of ['staging','production']){process.env.NEXT_PUBLIC_APP_ENV=name;expect(recoveryRequired()).toBe(true);}process.env.NEXT_PUBLIC_APP_ENV='development';expect(recoveryRequired()).toBe(false);}
 finally{if(previous===undefined)delete process.env.NEXT_PUBLIC_APP_ENV;else process.env.NEXT_PUBLIC_APP_ENV=previous;if(marker===undefined)delete process.env.RANTELIO_DEPLOYMENT;else process.env.RANTELIO_DEPLOYMENT=marker;}
});
