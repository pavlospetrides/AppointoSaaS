import {aiRequestSchema,aiResultSchema,aiFiltersSchema,aiSearchPageSchema,marketplaceQuerySchema} from '@rantelio/contracts';
import type {AiFilters,AiRequest,AiResult} from '@rantelio/contracts';

export type AssistantErrorCode='AUTH_REQUIRED'|'RATE_LIMITED'|'NETWORK'|'TIMEOUT'|'INVALID'|'INVALID_RESPONSE'|'UNAVAILABLE';
export class AssistantError extends Error {constructor(public code:AssistantErrorCode){super(code);}}
type FunctionClient={functions:{invoke:(name:string,options:{body:AiRequest;signal:AbortSignal})=>PromiseLike<{data:unknown;error:unknown}>}};
export function validatedAiResult(value:unknown):AiResult{
 const parsed=aiResultSchema.safeParse(value);
 if(!parsed.success)throw new AssistantError('INVALID_RESPONSE');
 const r=parsed.data;
 if((r.status!=='results'&&(r.offers.length>0||r.nextCursor!==null))||r.offers.some(o=>(o.reviewCount===0)!==(o.averageRating===null)))throw new AssistantError('INVALID_RESPONSE');
 return r;
}
/** Uses the existing authenticated Supabase function client; never accepts credentials or history. */
export async function requestAiSearch(client:FunctionClient,input:AiRequest,signal:AbortSignal):Promise<AiResult>{
 const parsed=aiRequestSchema.safeParse(input);if(!parsed.success)throw new AssistantError('INVALID');
 try{
  const {data,error}=await client.functions.invoke('ai-search',{body:parsed.data,signal});
  signal.throwIfAborted();
  if(error){const status=(error as {context?:{status?:number}}).context?.status;
   throw new AssistantError(status===401?'AUTH_REQUIRED':status===429?'RATE_LIMITED':(error as {name?:string}).name==='FunctionsFetchError'?'NETWORK':'UNAVAILABLE');}
  return validatedAiResult(data);
 }catch(e){if(e instanceof AssistantError)throw e;throw new AssistantError(signal.aborted?'TIMEOUT':'NETWORK');}
}
export function emptyAiFilters():AiFilters{return aiFiltersSchema.parse(Object.fromEntries(['service','category','city','district','dateFrom','dateTo','timeFrom','timeTo','maxPriceCents','businessId','staffId','serviceId','categoryId','sort','cursor','limit'].map(k=>[k,null])));}
export function aiBookingPath(value:AiResult['offers'][number]){
 const {offer:o}=aiSearchPageSchema.shape.offers.element.parse(value);
 const q=new URLSearchParams({locationId:o.locationId,serviceId:o.serviceId,staffId:o.staffId,date:o.localStart.slice(0,10),startsAt:o.startsAt,aiPriceCents:String(o.priceCents)});
 return `/booking/${encodeURIComponent(o.businessSlug)}/review?${q}`;
}
export function aiFallback(input:AiFilters|null){
 const f=input?aiFiltersSchema.parse(input):emptyAiFilters();
 const unsupported:Array<'businessId'|'staffId'|'serviceId'|'categoryId'|'timeFrom'|'timeTo'>=(['businessId','staffId','serviceId','categoryId'] as const).filter(k=>f[k]!==null);
 const timeFrom=f.timeFrom??'00:00',timeTo=f.timeTo??'24:00';const compatibleTime=timeFrom<timeTo;
 if(!compatibleTime)unsupported.push('timeFrom','timeTo');
 const query=marketplaceQuerySchema.parse({service:f.service??'',category:f.category??'',city:f.city??'',district:f.district??'',dateFrom:f.dateFrom,dateTo:f.dateTo,timeFrom:compatibleTime?timeFrom:'00:00',timeTo:compatibleTime?timeTo:'24:00',maxPriceCents:f.maxPriceCents,sort:f.sort??'earliest',availableOnly:Boolean(f.dateFrom)});
 return {path:`/explore?discovery=${encodeURIComponent(JSON.stringify(query))}`,unsupported};
}
export type AssistantMessage={role:'user'|'assistant';text:string};
export type AssistantSnapshot={messages:AssistantMessage[];filters:AiFilters|null;result:AiResult|null;busy:boolean;error:AssistantErrorCode|null};
export type AssistantTransport=(request:AiRequest,signal:AbortSignal)=>Promise<AiResult>;
/** One memory-only bounded conversation. No persistence, analytics or automatic retries. */
export class AssistantConversation{
 snapshot:AssistantSnapshot={messages:[],filters:null,result:null,busy:false,error:null};
 private account:string|null=null;private generation=0;private abort:AbortController|null=null;private listeners=new Set<()=>void>();private last:AiRequest|null=null;
 constructor(private transport:AssistantTransport){}
 subscribe=(listener:()=>void)=>{this.listeners.add(listener);return()=>{this.listeners.delete(listener);};};
 getSnapshot=()=>this.snapshot;
 private update(patch:Partial<AssistantSnapshot>){this.snapshot={...this.snapshot,...patch};this.listeners.forEach(f=>f());}
 reset=()=>{++this.generation;this.abort?.abort();this.abort=null;this.last=null;this.update({messages:[],filters:null,result:null,busy:false,error:null});};
 setAccount(account:string|null){if(this.account!==account){this.account=account;this.reset();}}
 dispose(){this.reset();this.listeners.clear();}
 async send(message:string,locale:'en'|'el',previousFilters=this.snapshot.filters){return this.run({message,locale,previousFilters:previousFilters?{...previousFilters,cursor:null}:null});}
 async edit(filters:AiFilters,locale:'en'|'el'){const validated=aiFiltersSchema.parse({...filters,cursor:null});return this.send('search',locale,validated);}
 async more(locale:'en'|'el'){if(!this.snapshot.result?.nextCursor||!this.snapshot.filters)return;return this.run({message:locale==='el'?'περισσότερα αποτελέσματα':'more results',locale,previousFilters:{...this.snapshot.filters,cursor:this.snapshot.result.nextCursor}});}
 retry=async()=>{if(this.last)return this.run(this.last,false);};
 private async run(input:AiRequest,append=true){
  if(this.snapshot.busy)return;
  if(!this.account){this.update({error:'AUTH_REQUIRED'});return;}
  const parsed=aiRequestSchema.safeParse(input);if(!parsed.success){this.update({error:'INVALID'});return;}
  const request=parsed.data;const revision=++this.generation;const abort=new AbortController();this.abort=abort;this.last=request;
  // Explicit edits remain available for retry/fallback even when the network fails.
  this.update({busy:true,error:null,result:null,filters:request.previousFilters??null,messages:append?[...this.snapshot.messages,{role:'user',text:request.message}].slice(-20) as AssistantMessage[]:this.snapshot.messages});
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{
   const timeout=new Promise<never>((_,reject)=>{timer=setTimeout(()=>{abort.abort();reject(new AssistantError('TIMEOUT'));},25000);});
   const result=validatedAiResult(await Promise.race([this.transport(request,abort.signal),timeout]));
   if(revision!==this.generation||abort.signal.aborted)return;
   this.update({filters:result.appliedFilters,result,messages:[...this.snapshot.messages,{role:'assistant',text:result.message}].slice(-20) as AssistantMessage[]});
  }catch(e){if(revision===this.generation){const code=e instanceof AssistantError?e.code:'NETWORK';if(code==='AUTH_REQUIRED'){this.reset();this.update({error:code});}else this.update({error:code});}}
  finally{clearTimeout(timer);if(revision===this.generation){this.abort=null;this.update({busy:false});}}
 }
}
