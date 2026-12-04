import {describe,it,expect,vi} from 'vitest';
import {aiBookingPath,aiFallback,requestAiSearch,emptyAiFilters,AssistantConversation,AssistantError,validatedAiResult} from './ai-assistant';
import type {AiResult} from '@rantelio/contracts';
const id='10000000-0000-4000-8000-000000000001';
const filters={...emptyAiFilters(),service:'haircut',city:'Limassol',maxPriceCents:1500};
const response:AiResult={requestId:id,status:'clarification',appliedFilters:filters,message:'Which date?',offers:[],nextCursor:null};
describe('assistant boundary and state',()=>{
 it('sends strict bounded requests and validates responses without exposing internal errors',async()=>{
  const invoke=vi.fn(async()=>({data:response,error:null}));const client={functions:{invoke}};
  expect(await requestAiSearch(client,{message:'Tomorrow',locale:'en',previousFilters:filters},new AbortController().signal)).toEqual(response);
  expect(invoke).toHaveBeenCalledWith('ai-search',expect.objectContaining({body:{message:'Tomorrow',locale:'en',previousFilters:filters}}));
  await expect(requestAiSearch(client,{message:'x'.repeat(1001),locale:'en'},new AbortController().signal)).rejects.toThrow('INVALID');
  expect(invoke).toHaveBeenCalledTimes(1);
 });
 it('rejects fabricated cards in clarification and malformed envelopes',async()=>{
  const client={functions:{invoke:vi.fn(async()=>({data:{...response,offers:[{businessName:'invented'}]},error:null}))}};
  await expect(requestAiSearch(client,{message:'Tomorrow',locale:'en'},new AbortController().signal)).rejects.toThrow('INVALID_RESPONSE');
 });
 it('retains authoritative partial state and preserves it in the next request',async()=>{
  const transport=vi.fn(async()=>response);const c=new AssistantConversation(transport);c.setAccount(id);
  await c.send('Kourema Lemeso mexri 15 euro','en');await c.send('Tomorrow','en');
  expect(transport).toHaveBeenNthCalledWith(2,expect.objectContaining({previousFilters:filters}),expect.any(AbortSignal));expect(c.snapshot.filters).toEqual(filters);
 });
 it('blocks duplicates and discards late results after reset or account changes',async()=>{
  let resolve!:(r:AiResult)=>void;const transport=vi.fn(()=>new Promise<AiResult>(r=>{resolve=r;}));const c=new AssistantConversation(transport);c.setAccount(id);
  const first=c.send('Tomorrow','en');await c.send('Tomorrow','en');expect(transport).toHaveBeenCalledTimes(1);
  c.setAccount('other');resolve(response);await first;expect(c.snapshot.messages).toEqual([]);expect(c.snapshot.filters).toBeNull();
 });
 it('edits explicitly and uses only the issued cursor for continuation',async()=>{
  const transport=vi.fn(async()=>({...response,status:'results' as const,nextCursor:'issued'}));const c=new AssistantConversation(transport);c.setAccount(id);
  await c.send('Tomorrow','en');await c.more('en');expect(transport).toHaveBeenNthCalledWith(2,expect.objectContaining({message:'more results',previousFilters:{...filters,cursor:'issued'}}),expect.any(AbortSignal));
  await c.edit({...filters,maxPriceCents:2000},'en');expect(transport).toHaveBeenNthCalledWith(3,expect.objectContaining({previousFilters:{...filters,maxPriceCents:2000,cursor:null}}),expect.any(AbortSignal));
 });
 it('fallback preserves supported filters and discloses unsupported exact identities',()=>{
  const fallback=aiFallback({...filters,staffId:id});expect(fallback.unsupported).toEqual(['staffId']);
  expect(JSON.parse(new URL(fallback.path,'https://example.invalid').searchParams.get('discovery')!)).toMatchObject({service:'haircut',city:'Limassol',maxPriceCents:1500});
 });
 it('refuses invalid booking DTOs',()=>{expect(()=>aiBookingPath({offer:{businessName:'invented'}} as never)).toThrow();});
 it('does not crash on a valid partial time interval ordinary search cannot express',()=>{
  const fallback=aiFallback({...filters,timeFrom:null,timeTo:'00:00'});
  expect(fallback.unsupported).toContain('timeTo');expect(fallback.path).toContain('/explore?');
 });
 for(const [status,code] of [[401,'AUTH_REQUIRED'],[429,'RATE_LIMITED'],[503,'UNAVAILABLE']] as const)it(`maps HTTP ${status} to a safe error`,async()=>{
  const client={functions:{invoke:vi.fn(async()=>({data:null,error:{context:{status},message:'secret provider diagnostic'}}))}};
  await expect(requestAiSearch(client,{message:'Tomorrow',locale:'en'},new AbortController().signal)).rejects.toThrow(code);
 });
 it('clears private state on revoked sessions and never retries after logout',async()=>{
  const transport=vi.fn<import('./ai-assistant').AssistantTransport>().mockResolvedValueOnce(response).mockRejectedValue(new AssistantError('AUTH_REQUIRED'));
  const c=new AssistantConversation(transport);c.setAccount(id);await c.send('Tomorrow','en');await c.send('After 4 instead','en');
  expect(c.snapshot).toMatchObject({messages:[],filters:null,result:null,error:'AUTH_REQUIRED',busy:false});await c.retry();expect(transport).toHaveBeenCalledTimes(2);
  c.setAccount(null);await c.send('Tomorrow','en');expect(transport).toHaveBeenCalledTimes(2);
 });
 it('localizes SDK network failures and aborts without exposing transport diagnostics',async()=>{
  const client={functions:{invoke:vi.fn(async()=>({data:null,error:{name:'FunctionsFetchError',message:'private network diagnostic'}}))}};
  await expect(requestAiSearch(client,{message:'Tomorrow',locale:'en'},new AbortController().signal)).rejects.toThrow('NETWORK');
  const abort=new AbortController();abort.abort();await expect(requestAiSearch(client,{message:'Tomorrow',locale:'en'},abort.signal)).rejects.toThrow('TIMEOUT');
 });
 it('aborts obsolete requests and ignores responses arriving after a new conversation succeeds',async()=>{
  let release!:(r:AiResult)=>void;let oldSignal:AbortSignal|undefined;
  const transport=vi.fn<import('./ai-assistant').AssistantTransport>().mockImplementationOnce((_request,signal)=>{oldSignal=signal;return new Promise(r=>{release=r;});}).mockResolvedValueOnce({...response,message:'New conversation only'});
  const c=new AssistantConversation(transport);c.setAccount(id);const old=c.send('haircut','en');c.reset();expect(oldSignal?.aborted).toBe(true);await c.send('Tomorrow','en');release(response);await old;
  expect(c.snapshot.messages.map(m=>m.text)).toEqual(['Tomorrow','New conversation only']);
 });
 it('bounds conversation history and retains explicit edits on offline failure',async()=>{
  const transport=vi.fn<import('./ai-assistant').AssistantTransport>().mockResolvedValue(response);const c=new AssistantConversation(transport);c.setAccount(id);
  for(let n=0;n<12;n++)await c.send('Tomorrow','en');expect(c.snapshot.messages).toHaveLength(20);
  transport.mockRejectedValueOnce(new AssistantError('NETWORK'));await c.edit({...filters,maxPriceCents:null},'el');expect(c.snapshot).toMatchObject({filters:{...filters,maxPriceCents:null},error:'NETWORK',result:null});
  await c.retry();expect(transport).toHaveBeenLastCalledWith({message:'search',locale:'el',previousFilters:{...filters,maxPriceCents:null}},expect.any(AbortSignal));
 });
 it('times out a hanging transport and permits explicit retry',async()=>{
  vi.useFakeTimers();try{const transport=vi.fn<import('./ai-assistant').AssistantTransport>().mockImplementationOnce(()=>new Promise(()=>{})).mockResolvedValue(response);const c=new AssistantConversation(transport);c.setAccount(id);const pending=c.send('Tomorrow','en');await vi.advanceTimersByTimeAsync(25000);await pending;expect(c.snapshot).toMatchObject({busy:false,error:'TIMEOUT'});await c.retry();expect(c.snapshot.error).toBeNull();}finally{vi.useRealTimers();}
 });
 it('rejects well-shaped offers when the envelope claims no results',()=>{
  // Real-shaped DTO from a deterministic automated fixture only.
  expect(()=>validatedAiResult({...response,nextCursor:'fabricated'})).toThrow('INVALID_RESPONSE');
 });
});
