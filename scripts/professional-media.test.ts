import {beforeEach,expect,it,vi} from 'vitest';
import sharp from 'sharp';
import {fixtureBusiness} from '../tests/e2e/customer-booking-fixture.ts';
const mocks=vi.hoisted(()=>({rpc:vi.fn(),owner:vi.fn(),upload:vi.fn(),remove:vi.fn()}));
vi.mock('server-only',()=>({}));
vi.mock('../apps/web/src/auth/request-client',()=>({trustedMutation:()=>true,requestClient:async()=>({rpc:mocks.owner,auth:{getUser:async()=>({data:{user:{id:'10000000-0000-4000-8000-000000000003',email_confirmed_at:'confirmed'}},error:null}),getSession:async()=>({data:{session:null}})}})}));
vi.mock('@supabase/supabase-js',()=>({createClient:()=>({rpc:mocks.rpc,storage:{from:()=>({upload:mocks.upload,remove:mocks.remove})}})}));
import {uploadMedia} from '../apps/web/src/business/media-server.ts';
const actor='10000000-0000-4000-8000-000000000003',professional='60000000-0000-4000-8000-000000000099';
beforeEach(()=>{vi.clearAllMocks();process.env.NEXT_PUBLIC_SUPABASE_URL='https://pdraombytacqqseueuvf.supabase.co';process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='sb_publishable_fixture';process.env.SUPABASE_DEV_SECRET_KEY='sb_secret_fixture';mocks.owner.mockResolvedValue({data:{...fixtureBusiness,status:'draft'},error:null});mocks.rpc.mockImplementation(async(name:string)=>({data:name==='commit_professional_photo'?{replacedPaths:[]}:null,error:null}));mocks.upload.mockResolvedValue({error:null});});
async function request(staffId=professional,mime='image/png'){
 const image=await sharp({create:{width:8,height:8,channels:3,background:'#345678'}}).png().toBuffer(),form=new FormData();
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
