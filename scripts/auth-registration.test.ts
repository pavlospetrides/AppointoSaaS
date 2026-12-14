import {beforeEach,describe,expect,it,vi} from 'vitest';
import {POST} from '../apps/web/app/auth/actions/route';

const state=vi.hoisted(()=>({metadata:null as Record<string,unknown>|null,failAccess:false}));
vi.mock('next/headers',()=>({cookies:async()=>({get:()=>undefined,set:()=>{}})}));
vi.mock('../apps/web/src/auth/server',()=>({
  authOrigin:()=> 'http://localhost:3000',
  serverAuth:async()=>({auth:{
    signUp:async(input:{options:{data:Record<string,unknown>}})=>{state.metadata=input.options.data;return {error:null};},
    getUser:async()=>({data:{user:{id:'10000000-0000-4000-8000-000000000003',email_confirmed_at:'2026-12-01',user_metadata:state.metadata??{}}},error:null}),
    getSession:async()=>({data:{session:null},error:null}),
  },rpc:async()=>state.failAccess?{data:null,error:{code:'offline'}}:{data:{profile:{id:'10000000-0000-4000-8000-000000000003',displayName:'Fictional professional',locale:'en'},memberships:[],platformAdmin:false},error:null}}),
}));
const request=(fields:Record<string,unknown>)=>POST(new Request('http://localhost:3000/auth/actions',{method:'POST',headers:{origin:'http://localhost:3000','content-type':'application/json'},body:JSON.stringify(fields)}));
beforeEach(()=>{state.metadata=null;state.failAccess=false;});
describe('web professional registration boundary',()=>{
  it('persists validated professional selection through the real registration action and resolves restored intent',async()=>{
    const registration=await request({action:'register',accountType:'professional',name:'Fictional professional',email:'fictional@rantelio.invalid',password:'fictional-password',locale:'el'});
    expect(registration.status).toBe(200);
    expect(state.metadata).toEqual({display_name:'Fictional professional',locale:'el',onboarding_intent:'professional'});
    const restored=await request({action:'destination',expectedActorId:'10000000-0000-4000-8000-000000000003'});
    expect(restored.status).toBe(200);expect(await restored.json()).toMatchObject({destination:'/onboarding'});
  });
  it('rejects omitted or invented account types before contacting Auth',async()=>{
    for(const accountType of [undefined,'owner','admin']){
      const response=await request({action:'register',accountType,name:'Fictional customer',email:'fictional@rantelio.invalid',password:'fictional-password',locale:'en'});
      expect(response.status).toBe(400);expect(await response.json()).toEqual({error:'authInvalid'});expect(state.metadata).toBeNull();
    }
  });
  it('never sends a destination when authoritative access fails or the caller actor changed',async()=>{
    state.metadata={onboarding_intent:'professional'};state.failAccess=true;
    const offline=await request({action:'destination',expectedActorId:'10000000-0000-4000-8000-000000000003'});
    expect(offline.status).toBe(503);expect(await offline.json()).toEqual({error:'authNetwork'});
    const switched=await request({action:'destination',expectedActorId:'10000000-0000-4000-8000-000000000004'});
    expect(switched.status).toBe(401);expect(await switched.json()).toEqual({error:'authSessionExpired'});
  });
  it('does not accept a client recovery flag as recovery proof',async()=>{
    const response=await request({action:'destination',expectedActorId:'10000000-0000-4000-8000-000000000003',recovery:true});
    expect(response.status).toBe(403);expect(await response.json()).toEqual({error:'authForbidden'});
  });
  it('resumes a tokenless callback only from the verified session and preserves server recovery proof requirements',async()=>{
    const response=await request({action:'resumeCallback'});
    expect(response.status).toBe(200);expect(await response.json()).toMatchObject({actorId:'10000000-0000-4000-8000-000000000003',recovery:false});
  });
});
