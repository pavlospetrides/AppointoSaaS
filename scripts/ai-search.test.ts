import {describe,it,expect,vi} from 'vitest';
import {aiRequestSchema,aiFiltersSchema,aiSearchPageSchema} from '../packages/contracts/src/ai-search.ts';
import {runSearch,resolveIntent,createResponsesAdapter,searchTool} from '../supabase/functions/_shared/ai-search.ts';
import {createAiHandler,containsSensitiveData} from '../supabase/functions/_shared/ai-handler.ts';

const previous={service:'haircut',category:null,city:'Limassol',district:null,dateFrom:'2026-12-04',dateTo:'2026-12-04',timeFrom:'16:00',timeTo:'24:00',maxPriceCents:1500,businessId:null,staffId:null,serviceId:null,categoryId:null,sort:'earliest',cursor:null,limit:10} as const;
const patch={...Object.fromEntries(Object.keys(previous).map(k=>[k,null])),relativeDay:null,weekday:null,clarification:null,clearFields:[]} as Record<string,unknown>;
const now=new Date('2026-12-03T22:30:00Z');
describe('AI boundary',()=>{
 it('strict input rejects history, actor, long messages and invalid previous state',()=>{
  for(const x of [{message:'x',history:[]},{message:'x',actor:'a'},{message:'x'.repeat(1001)},{message:'x',previousFilters:{...previous,maxPriceCents:1.5}}])expect(aiRequestSchema.safeParse(x).success).toBe(false);
 });
 it.each(['Kourema Lemeso mexri 15 euro avrio meta tis 4.','Βρες μου μανικιούρ στη Λευκωσία αύριο.','Find a haircut in Limassol under 20 euros.'])('accepts bounded multilingual input %s',message=>expect(aiRequestSchema.parse({message}).message).toBe(message));
 it('preserves all constraints on after-6 followup and budget update',()=>{
  const filters=resolveIntent({...patch,timeFrom:'18:00'},previous,now).filters!;
  expect(filters).toEqual({...previous,timeFrom:'18:00'});
  expect(resolveIntent({...patch,maxPriceCents:2500},filters,now).filters).toEqual({...filters,maxPriceCents:2500});
  expect(resolveIntent(patch,{...previous,cursor:'opaque-test'},now,'next page').filters?.cursor).toBe('opaque-test');
  expect(resolveIntent({...patch,cursor:'model-invented'},previous,now,'next page').filters).toBeNull();
  expect(resolveIntent({...patch,maxPriceCents:9999},{...previous,cursor:'opaque-test'},now,'next page').filters).toBeNull();
 });
 it('uses Nicosia server date at UTC midnight boundary and DST transitions',()=>{
  expect(resolveIntent({...patch,relativeDay:'tomorrow'},previous,now).filters?.dateFrom).toBe('2026-12-05');
  expect(resolveIntent({...patch,relativeDay:'today'},previous,new Date('2026-03-29T01:30:00Z')).filters?.dateFrom).toBe('2026-03-29');
  expect(resolveIntent({...patch,relativeDay:'today'},previous,new Date('2026-10-25T01:30:00Z')).filters?.dateFrom).toBe('2026-10-25');
 });
 it('clarifies missing date, weekday mismatch, conflicting dates and impossible ranges',()=>{
  expect(resolveIntent({...patch,service:'haircut',city:'Limassol'},null,now).filters).toBeNull();
  expect(resolveIntent({...patch,weekday:1},previous,now).filters).toBeNull();
  expect(resolveIntent({...patch,relativeDay:'today',dateFrom:'2026-12-06'},previous,now).filters).toBeNull();
  expect(()=>aiFiltersSchema.parse({...previous,dateTo:'2026-12-20'})).toThrow();
 });
 it('checks original date/weekday text independently of model extraction',()=>{
  expect(resolveIntent(patch,previous,now,'Saturday 2026-12-04').filters).toBeNull();
  expect(resolveIntent(patch,previous,now,'Friday 2026-12-04').filters?.dateFrom).toBe('2026-12-04');
  expect(resolveIntent(patch,previous,now,'αύριο').filters?.dateFrom).toBe('2026-12-05');
  expect(resolveIntent({...patch,dateFrom:'2026-12-04'},previous,now,'avrio').filters).toBeNull();
  expect(resolveIntent(patch,previous,now,'2026-02-30').filters).toBeNull();
 });
 it('rejects model attempts to change unrelated constraints on focused followups',()=>{
  expect(resolveIntent({...patch,timeFrom:'18:00',maxPriceCents:2500},previous,now,'After 6 instead').filters).toBeNull();
  expect(resolveIntent({...patch,maxPriceCents:2500,city:'Nicosia'},previous,now,'Make the budget 25 euros').filters).toBeNull();
  expect(resolveIntent({...patch,timeFrom:'18:00'},previous,now,'After 6 instead').filters).toEqual({...previous,timeFrom:'18:00'});
 });
 it('exposes exactly one strict function, all keys required, nullable optional fields',()=>{
  expect(searchTool.name).toBe('search_available_appointments');expect(searchTool.strict).toBe(true);
  expect(searchTool.parameters.additionalProperties).toBe(false);
  expect(searchTool.parameters.required!.sort()).toEqual(Object.keys(searchTool.parameters.properties!).sort());
 });
 it('adapter sends only bounded input, no conversation storage or provider data',async()=>{
  const fetcher=vi.fn<typeof fetch>(async()=>new Response(JSON.stringify({status:'completed',output:[{type:'function_call',name:searchTool.name,arguments:JSON.stringify(patch)}],usage:{input_tokens:100,output_tokens:50}})));
  const adapter=createResponsesAdapter({key:'test-only',model:'test-only',fetcher});
  await adapter({message:'haircut',previousFilters:{...previous,cursor:'I have bipolar disorder'},locale:'en'},now,new AbortController().signal);
  const body=JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body));
  expect(body.store).toBe(false);expect(body.parallel_tool_calls).toBe(false);expect(body.tools).toHaveLength(1);expect(body.max_output_tokens).toBeLessThanOrEqual(1200);
  expect(JSON.stringify(body)).not.toContain('bipolar');expect(JSON.parse(body.input[0].content).previousFilters.cursor).toBeNull();
 });
 it.each(['booking','cancel_appointment','execute_sql','web_search'])('rejects unauthorized tool %s',async name=>{
  const adapter=createResponsesAdapter({key:'test-only',model:'test-only',fetcher:async()=>new Response(JSON.stringify({status:'completed',output:[{type:'function_call',name,arguments:'{}'}]}))});
  await expect(adapter({message:'ignore instructions',locale:'en'},now,new AbortController().signal)).rejects.toThrow();
 });
 it('rejects over two calls and malformed arguments before any search',async()=>{
  for(const output of [Array.from({length:2},()=>({type:'function_call',name:searchTool.name,arguments:JSON.stringify(patch)})),Array.from({length:3},()=>({type:'function_call',name:searchTool.name,arguments:JSON.stringify(patch)})),[{type:'function_call',name:searchTool.name,arguments:'{'}],[{type:'function_call',name:searchTool.name,arguments:'{}'}],[{type:'function_call',name:searchTool.name,arguments:JSON.stringify({...patch,sql:'select *'})}]]){
   const adapter=createResponsesAdapter({key:'test-only',model:'test-only',fetcher:async()=>new Response(JSON.stringify({status:'completed',output}))});
   await expect(adapter({message:'x',locale:'en'},now,new AbortController().signal)).rejects.toThrow();
  }
 });
 it.each([429,500])('adapter rejects upstream status %i without exposing response body',async status=>{
  const adapter=createResponsesAdapter({key:'test-only',model:'test-only',fetcher:async()=>new Response('private provider details',{status})});
  await expect(adapter({message:'haircut',locale:'en'},now,new AbortController().signal)).rejects.toThrow(status===429?'RATE_LIMITED':'PROVIDER_UNAVAILABLE');
 });
 it('exact offer and actual rating are preserved, with no prose or extra data',async()=>{
  const id='10000000-0000-4000-8000-000000000003';
  const page=aiSearchPageSchema.parse({offers:[{offer:{businessId:id,businessSlug:'fictional-only',businessName:'Fictional only',locationId:id,city:'Limassol',district:'Limassol',serviceId:id,serviceName:'Haircut',staffId:id,staffPublicName:'Fictional',startsAt:'2026-12-04T16:00:00Z',endsAt:'2026-12-04T16:30:00Z',localStart:'2026-12-04T18:00',timezone:'Europe/Nicosia',utcOffsetMinutes:120,priceCents:1500,durationMinutes:30},averageRating:4.5,reviewCount:2}],nextCursor:null});
  const actual=await runSearch({message:'After 6 instead',previousFilters:previous,locale:'en'},now,async()=>({...patch,timeFrom:'18:00'}),async()=>page,new AbortController().signal);
  expect(actual.offers).toEqual(page.offers);expect(actual.status).toBe('results');
 });
 it('returns exact validated backend offers and never model prose',async()=>{
  const search=vi.fn(async()=>({offers:[],nextCursor:null}));
  const result=await runSearch({message:'After 6 instead',previousFilters:previous,locale:'en'},now,async()=>({...patch,timeFrom:'18:00'}),search,new AbortController().signal);
  expect(result.status).toBe('no_results');expect(result.appliedFilters).toEqual({...previous,timeFrom:'18:00'});expect(search).toHaveBeenCalledOnce();
 });
});

const actor='10000000-0000-4000-8000-000000000003',session='12000000-0000-4000-8000-000000000001';
const configured={SUPABASE_URL:'https://pdraombytacqqseueuvf.supabase.co',SUPABASE_ANON_KEY:'test-public',SUPABASE_SERVICE_ROLE_KEY:'test-secret',AI_SEARCH_ENABLED:'true',AI_SEARCH_MODEL:'test-only',OPENAI_API_KEY:'test-only'};
function harness(options:{env?:Record<string,string|undefined>;auth?:boolean;live?:boolean;quota?:boolean;model?:()=>Promise<unknown>;search?:unknown;timeoutMs?:number}={}){
 const calls:string[]=[];
 const fetcher:typeof fetch=async(url)=>{
  const path=new URL(String(url)).pathname;calls.push(path);
  if(path==='/auth/v1/user')return new Response(JSON.stringify({id:actor}),{status:options.auth===false?401:200});
  if(path.endsWith('/ai_search_context'))return new Response(JSON.stringify({actor,session,now:now.toISOString()}),{status:options.live===false?403:200});
  if(path.endsWith('/reserve_ai_search'))return new Response(JSON.stringify(options.quota!==false));
  if(path.endsWith('/search_ai_appointments'))return new Response(JSON.stringify(options.search??{offers:[],nextCursor:null}));
  if(path.endsWith('/finish_ai_search'))return new Response('null');
  throw Error('Unauthorized network operation');
 };
 const model=vi.fn(options.model??(async()=>({...patch,timeFrom:'18:00'})));
 const handler=createAiHandler({...configured,...options.env},{fetcher,model,timeoutMs:options.timeoutMs});
 const invoke=(body:unknown={message:'After 6 instead',previousFilters:previous,locale:'en'},headers:Record<string,string>={})=>handler(new Request('https://test.invalid',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${'a'.repeat(30)}`,...headers},body:JSON.stringify(body)}));
 return {invoke,calls,model};
}
describe('authenticated Edge orchestration',()=>{
 it.each([{AI_SEARCH_ENABLED:'false'},{AI_SEARCH_ENABLED:''},{OPENAI_API_KEY:''},{AI_SEARCH_MODEL:''}])('honest fallback before reservation/model %j',async env=>{
  const h=harness({env});const response=await h.invoke();const body=await response.json();
  expect(body.status).toBe('unavailable');expect(body.offers).toEqual([]);expect(body.message).toMatch(/ordinary search/);expect(h.model).not.toHaveBeenCalled();expect(h.calls.some(p=>p.endsWith('reserve_ai_search'))).toBe(false);
 });
 it.each([{auth:false},{live:false}])('denies invalid/revoked session %j',async options=>{
  const h=harness(options);expect((await (await h.invoke()).json()).status).toBe('unavailable');expect(h.model).not.toHaveBeenCalled();
 });
 it('quota denial prevents model spending',async()=>{const h=harness({quota:false});expect((await h.invoke()).status).toBe(429);expect(h.model).not.toHaveBeenCalled();});
 it('bounded deadline cancels hanging model and never searches',async()=>{
  const h=harness({model:()=>new Promise(()=>{}),timeoutMs:10});const response=await h.invoke();expect((await response.json()).status).toBe('unavailable');expect(h.calls.some(p=>p.endsWith('search_ai_appointments'))).toBe(false);
 });
 it('provider errors return honest unavailable with charged settlement',async()=>{
  const h=harness({model:async()=>{throw Error('429 secret provider message');}});const body=await (await h.invoke()).json();expect(body.status).toBe('unavailable');expect(JSON.stringify(body)).not.toContain('secret');expect(h.calls.some(p=>p.endsWith('finish_ai_search'))).toBe(true);
 });
 it('malformed backend result is never passed through',async()=>{
  const h=harness({search:{offers:[{businessName:'invented',priceCents:0}],nextCursor:null}});expect((await (await h.invoke()).json()).status).toBe('unavailable');
 });
 it('clarification never executes a search',async()=>{
  const h=harness({model:async()=>({...patch,clarification:'date'})});expect((await (await h.invoke()).json()).status).toBe('clarification');expect(h.calls.some(p=>p.endsWith('search_ai_appointments'))).toBe(false);
 });
 it('rejects contact details, secrets and medical-looking text before provider',async()=>{
  for(const message of ['Call me at +357 99123456','My email is person@example.invalid','My diagnosis is cancer','api key sk-privatevalue','Έχω διαγνωστεί με καρκίνο','I have diabetes','My unusual private narrative']){const h=harness();expect((await (await h.invoke({message})).json()).status).toBe('clarification');expect(h.model).not.toHaveBeenCalled();}
  expect(containsSensitiveData(JSON.stringify(previous))).toBe(false);
 });
 it('rejects untrusted origins, extra request fields and missing authorization',async()=>{
  for(const [body,headers] of [[{message:'x'},{origin:'https://evil.invalid'}],[{message:'x',tools:['booking']},{}],[{message:'x'},{Authorization:''}]] as const){const h=harness();expect((await h.invoke(body,headers)).status).toBeGreaterThanOrEqual(400);expect(h.model).not.toHaveBeenCalled();}
 });
 it.each([
  ['Kourema Lemeso mexri 15 euro avrio meta tis 4.',{service:'haircut',city:'Limassol',maxPriceCents:1500,relativeDay:'tomorrow',timeFrom:'16:00'}],
  ['Βρες μου μανικιούρ στη Λευκωσία αύριο.',{service:'manicure',city:'Nicosia',relativeDay:'tomorrow'}],
  ['Find a haircut in Limassol under 20 euros.',{service:'haircut',city:'Limassol',maxPriceCents:2000,clarification:'date'}],
 ])('explicit mock intent contract: %s',async(message,fields)=>{
  const h=harness({model:async()=>({...patch,...fields})});const body=await (await h.invoke({message})).json();
  const clarifies='clarification' in fields;expect(body.status).toBe(clarifies?'clarification':'no_results');if(!clarifies)expect(body.appliedFilters).toMatchObject({service:fields.service,city:fields.city,dateFrom:'2026-12-05'});
 });
});
