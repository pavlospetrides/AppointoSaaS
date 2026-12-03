import {describe,it,expect,vi} from 'vitest';
import {aiFiltersSchema,type AiFilters} from '../packages/contracts/src/ai-search.ts';
import {runSearch,intentSchema,createResponsesAdapter} from '../supabase/functions/_shared/ai-search.ts';
import {createAiHandler} from '../supabase/functions/_shared/ai-handler.ts';

const now=new Date('2026-12-03T10:00:00Z');
const empty=Object.fromEntries(Object.keys(intentSchema.shape).map(k=>[k,k==='clearFields'?[]:null]));
const partial=aiFiltersSchema.parse({...Object.fromEntries(Object.keys(aiFiltersSchema.shape).map(k=>[k,null])),service:'haircut',city:'Limassol',maxPriceCents:1500,timeFrom:'00:00',timeTo:'24:00',sort:'earliest',limit:10});
const signal=()=>new AbortController().signal;

describe('clarification conversation state',()=>{
 it.each([
  ['Find a haircut in Limassol under 15 euros','Tomorrow'],
  ['Βρες μου κούρεμα στη Λεμεσό μέχρι 15 ευρώ','Αύριο'],
  ['Kourema Lemeso mexri 15 euro','Avrio'],
 ])('preserves first-turn constraints until date clarification: %s',async(message,answer)=>{
  for(const clarification of [null,'date']){
   const search=vi.fn(async()=>({offers:[],nextCursor:null}));
   const first=await runSearch({message,locale:'en'},now,async()=>({...empty,service:'haircut',city:'Limassol',maxPriceCents:1500,clarification}),search,signal());
   expect(first.status).toBe('clarification');expect(first.appliedFilters).toEqual(partial);expect(search).not.toHaveBeenCalled();
   const second=await runSearch({message:answer,previousFilters:first.appliedFilters,locale:'en'},now,async()=>({...empty,relativeDay:'tomorrow'}),search,signal());
   const expected={...partial,dateFrom:'2026-12-04',dateTo:'2026-12-04'};
   expect(second.status).toBe('no_results');expect(second.appliedFilters).toEqual(expected);
   expect(search).toHaveBeenCalledExactlyOnceWith(expected,expect.any(AbortSignal));
  }
 });
 it('retains partial state across successive missing-service/location questions',async()=>{
  const search=vi.fn(async()=>({offers:[],nextCursor:null}));
  const first=await runSearch({message:'Tomorrow',locale:'en'},now,async()=>({...empty,relativeDay:'tomorrow',clarification:'service'}),search,signal());
  expect(first.appliedFilters?.dateFrom).toBe('2026-12-04');
  const second=await runSearch({message:'Haircut',previousFilters:first.appliedFilters,locale:'en'},now,async()=>({...empty,service:'haircut',clarification:'location'}),search,signal());
  expect(second.appliedFilters).toMatchObject({service:'haircut',city:null,dateFrom:'2026-12-04'});expect(search).not.toHaveBeenCalled();
 });
 it.each([
  {relativeDay:'tomorrow',city:'Nicosia'},
  {relativeDay:'tomorrow',maxPriceCents:2500},
  {relativeDay:'tomorrow',clearFields:['service']},
  {relativeDay:'tomorrow',dateFrom:'2026-12-05'},
  {relativeDay:'tomorrow',weekday:1},
  {city:'Nicosia',clarification:'ambiguity'},
  {maxPriceCents:2500,clarification:'unsupported'},
 ])('conflicting clarification patch cannot replace valid state: %j',async changes=>{
  const search=vi.fn(async()=>({offers:[],nextCursor:null}));
  const first=await runSearch({message:'Tomorrow',previousFilters:partial,locale:'en'},now,async()=>({...empty,...changes}),search,signal());
  expect(first.status).toBe('clarification');expect(first.appliedFilters).toEqual(partial);expect(search).not.toHaveBeenCalled();
  const second=await runSearch({message:'Tomorrow',previousFilters:first.appliedFilters,locale:'en'},now,async()=>({...empty,relativeDay:'tomorrow'}),search,signal());
  expect(second.appliedFilters).toEqual({...partial,dateFrom:'2026-12-04',dateTo:'2026-12-04'});
 });
});

const actor='10000000-0000-4000-8000-000000000003',other='10000000-0000-4000-8000-000000000004';
const session='12000000-0000-4000-8000-000000000001';
const env={SUPABASE_URL:'https://pdraombytacqqseueuvf.supabase.co',SUPABASE_ANON_KEY:'test-public',SUPABASE_SERVICE_ROLE_KEY:'test-secret',AI_SEARCH_ENABLED:'true',AI_SEARCH_MODEL:'test-only',OPENAI_API_KEY:'test-only'};
describe('clarification authentication and provider privacy',()=>{
 it('keeps state request-local, derives reservation actor per session, and strips opaque context',async()=>{
  const admissions:string[]=[],providerBodies:Record<string,unknown>[]=[],searchActors:string[]=[];
  const fetcher:typeof fetch=async(resource,init)=>{
   const url=new URL(String(resource)),body=JSON.parse(String(init?.body??'{}'));
   const caller=new Headers(init?.headers).get('authorization')===`Bearer ${'b'.repeat(30)}`?other:actor;
   if(url.hostname==='api.openai.com'){
    providerBodies.push(body);const input=JSON.parse(body.input[0].content);
    return new Response(JSON.stringify({status:'completed',output:[{type:'function_call',name:'search_available_appointments',arguments:JSON.stringify(input.message==='Tomorrow'?{...empty,relativeDay:'tomorrow'}:{...empty,service:'haircut',city:'Limassol',maxPriceCents:1500,clarification:'date'})}]}));
   }
   if(url.pathname==='/auth/v1/user')return new Response(JSON.stringify({id:caller}));
   if(url.pathname.endsWith('ai_search_context'))return new Response(JSON.stringify({actor:caller,session,now:now.toISOString()}));
   if(url.pathname.endsWith('reserve_ai_search')){admissions.push(body.actor);return new Response('true');}
   if(url.pathname.endsWith('search_ai_appointments')){searchActors.push(caller);return new Response('{"offers":[],"nextCursor":null}');}
   if(url.pathname.endsWith('finish_ai_search'))return new Response('null');
   throw Error('Unexpected network request');
  };
  const handler=createAiHandler(env,{fetcher,model:createResponsesAdapter({key:'test-only',model:'test-only',fetcher})});
  const invoke=async(message:string,previousFilters?:AiFilters|null,token='a')=>{
   const response=await handler(new Request('https://test.invalid',{method:'POST',headers:{Authorization:`Bearer ${token.repeat(30)}`,'Content-Type':'application/json'},body:JSON.stringify({message,previousFilters,locale:'en',conversationId:session})}));return response.json();
  };
  const first=await invoke('Find a haircut in Limassol under 15 euros');expect(first.appliedFilters).toEqual(partial);
  const unrelated=await invoke('Tomorrow',undefined,'b');expect(unrelated.status).toBe('clarification');expect(unrelated.appliedFilters).toMatchObject({service:null,city:null,maxPriceCents:null});expect(searchActors).toEqual([]);
  const resumed=await invoke('Tomorrow',{...first.appliedFilters,cursor:'I have bipolar disorder'});
  expect(resumed.status).toBe('no_results');expect(searchActors).toEqual([actor]);expect(admissions).toEqual([actor,other,actor]);
  expect(JSON.stringify(providerBodies)).not.toContain('bipolar');expect(JSON.stringify(providerBodies)).not.toContain(actor);expect(JSON.stringify(providerBodies)).not.toContain(session);
 });
 it.each([{maxPriceCents:1.5},{dateFrom:'not-a-date'},{city:'Nicosia',unknown:'injected'}])('malformed provider patch preserves validated state: %j',async changes=>{
  const fetcher:typeof fetch=async(resource)=>{
   const path=new URL(String(resource)).pathname;
   if(path==='/auth/v1/user')return new Response(JSON.stringify({id:actor}));
   if(path.endsWith('ai_search_context'))return new Response(JSON.stringify({actor,session,now:now.toISOString()}));
   if(path.endsWith('reserve_ai_search'))return new Response('true');
   if(path.endsWith('finish_ai_search'))return new Response('null');
   throw Error('Availability must not execute');
  };
  const handler=createAiHandler(env,{fetcher,model:async()=>({...empty,...changes})});
  const response=await handler(new Request('https://test.invalid',{method:'POST',headers:{Authorization:`Bearer ${'a'.repeat(30)}`,'Content-Type':'application/json'},body:JSON.stringify({message:'Tomorrow',previousFilters:partial})}));
  const result=await response.json();expect(result.status).toBe('unavailable');expect(result.appliedFilters).toEqual(partial);expect(partial.dateFrom).toBeNull();
 });
});
