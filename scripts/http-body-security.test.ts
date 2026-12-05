import {describe,it,expect,vi} from 'vitest';
import {POST as booking} from '../apps/web/app/api/customer-booking/route';
import {POST as account} from '../apps/web/app/api/customer-account/route';
import {POST as notifications} from '../apps/web/app/api/notifications/route';

vi.mock('../apps/web/src/auth/server',()=>({authOrigin:()=> 'https://rantelio.invalid',serverAuth:async()=>null}));

describe.each([{name:'booking',post:booking,limit:16384,payload:{operation:'inventory',businessId:'10000000-0000-4000-8000-000000000001'}},{name:'account',post:account,limit:12000,payload:{operation:'profile',expectedActorId:'10000000-0000-4000-8000-000000000001'}},{name:'notifications',post:notifications,limit:4096,payload:{operation:'inbox',expectedActorId:'10000000-0000-4000-8000-000000000001'}}])('$name streamed HTTP boundary',({post,limit,payload})=>{
 it('cancels a chunked body once its byte budget is exceeded',async()=>{
  let cancelled=false,readChunks=0;
  // Multibyte input exceeds the byte bound while remaining below the old character bound.
  const chunk=new TextEncoder().encode('α'.repeat(Math.floor(limit/4)));
  const request=new Request('https://rantelio.invalid/api/test',{method:'POST',headers:{origin:'https://rantelio.invalid','content-type':'application/json'},body:new ReadableStream({pull(controller){readChunks++;controller.enqueue(chunk);if(readChunks===8)controller.close();},cancel(){cancelled=true;}}),duplex:'half'} as RequestInit);
  const response=await post(request);
  expect(response.status).toBe(413);
  expect(await response.json()).toEqual({error:'VALIDATION'});
  expect(cancelled).toBe(true);
  expect(readChunks).toBeLessThan(8);
 });
 it('retains schema rejection for a bounded JSON body',async()=>{
  const response=await post(new Request('https://rantelio.invalid/api/test',{method:'POST',headers:{origin:'https://rantelio.invalid','content-type':'application/json'},body:'{}'}));
  expect(response.status).toBe(400);
 });
 it('accepts valid JSON at the exact byte cap and reaches authentication',async()=>{
  const json=JSON.stringify(payload);const body=json+' '.repeat(limit-json.length);
  const response=await post(new Request('https://rantelio.invalid/api/test',{method:'POST',headers:{origin:'https://rantelio.invalid','content-type':'application/json'},body}));
  expect(response.status).toBe(503);
 });
 it('enforces the actual byte budget despite a falsely small Content-Length',async()=>{
  let cancelled=false;
  const request=new Request('https://rantelio.invalid/api/test',{method:'POST',headers:{origin:'https://rantelio.invalid','content-type':'application/json','content-length':'1'},body:new ReadableStream({start(controller){controller.enqueue(new Uint8Array(limit+1));},cancel(){cancelled=true;}}),duplex:'half'} as RequestInit);
  expect((await post(request)).status).toBe(413);expect(cancelled).toBe(true);
 });
});
