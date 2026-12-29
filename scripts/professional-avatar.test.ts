import {beforeEach,it,expect,vi} from 'vitest';
import {fixtureBusiness} from '../tests/e2e/customer-booking-fixture';
const m=vi.hoisted(()=>({single:vi.fn(),rpc:vi.fn(),download:vi.fn(),eq:vi.fn()}));
vi.mock('server-only',()=>({}));
vi.mock('../apps/web/src/auth/request-client',()=>({requestClient:async()=>({rpc:m.rpc,from:()=>({select:()=>({eq:m.eq})})})}));
vi.mock('@supabase/supabase-js',()=>({createClient:()=>({rpc:m.rpc,from:()=>({select:()=>({eq:m.eq})}),storage:{from:()=>({download:m.download})}})}));
import {deliverProfessionalAvatar} from '../apps/web/src/business/media-server';
const business='30000000-0000-4000-8000-000000000001',staff='60000000-0000-4000-8000-000000000001',media='90000000-0000-4000-8000-000000000001';
beforeEach(()=>{vi.clearAllMocks();process.env.NEXT_PUBLIC_SUPABASE_URL='https://pdraombytacqqseueuvf.supabase.co';process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='sb_publishable_fixture';process.env.SUPABASE_DEV_SECRET_KEY='sb_secret_fixture';m.eq.mockReturnValue({eq:m.eq,maybeSingle:m.single});m.single.mockResolvedValue({data:{id:media},error:null});m.rpc.mockResolvedValue({data:{objectPath:'private/photo.jpg',mimeType:'image/jpeg'},error:null});m.download.mockResolvedValue({data:new Blob(['photo']),error:null});});
it('selects only the approved photo for the exact tenant and professional, then rechecks delivery eligibility',async()=>{
 const response=await deliverProfessionalAvatar(business,staff);
 expect(response.status).toBe(200);expect(response.headers.get('Cache-Control')).toBe('private, no-store');
 for(const pair of [['business_id',business],['staff_id',staff],['type','professional'],['approved',true]])expect(m.eq).toHaveBeenCalledWith(...pair);
 expect(m.rpc).toHaveBeenCalledTimes(2);
});
it('does not deliver pending, removed or unavailable photos',async()=>{m.single.mockResolvedValue({data:null,error:null});expect((await deliverProfessionalAvatar(business,staff)).status).toBe(404);expect(m.download).not.toHaveBeenCalled();});
it('fails closed when the business is unpublished or media is revoked during download',async()=>{m.rpc.mockResolvedValueOnce({data:{objectPath:'private/photo.jpg',mimeType:'image/jpeg'},error:null}).mockResolvedValueOnce({data:null,error:null});expect((await deliverProfessionalAvatar(business,staff)).status).toBe(404);});
it('validates identifiers before any privileged lookup',async()=>{expect((await deliverProfessionalAvatar('invalid',staff)).status).toBe(404);expect(m.single).not.toHaveBeenCalled();});
it('resolves customer avatars from the public catalogue without privileged table SELECT',async()=>{
 const profile={...fixtureBusiness,id:business,media:[{id:media,kind:'professional',staffId:staff}]};
 m.rpc.mockResolvedValueOnce({data:profile,error:null});
 expect((await deliverProfessionalAvatar(business,staff,new Request('https://site.test/avatar?slug=fictional-booking-fixture'))).status).toBe(200);
 expect(m.single).not.toHaveBeenCalled();expect(m.rpc).toHaveBeenCalledWith('get_public_business',{business_slug:fixtureBusiness.slug});
});
it('rejects a catalogue slug belonging to a different tenant',async()=>{
 m.rpc.mockResolvedValueOnce({data:{...fixtureBusiness,media:[{id:media,kind:'professional',staffId:staff}]},error:null});
 expect((await deliverProfessionalAvatar(business,staff,new Request('https://site.test/avatar?slug=fictional-booking-fixture'))).status).toBe(404);expect(m.download).not.toHaveBeenCalled();
});
