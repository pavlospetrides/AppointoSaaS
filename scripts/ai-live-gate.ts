/** Temporary deployment wrapper, never the ordinary production entrypoint. */
import {createAiHandler,type AiEnvironment} from '../supabase/functions/_shared/ai-handler.ts';
import {boundedJson,intentSchema} from '../supabase/functions/_shared/ai-search.ts';
export function createEvaluationHandler(env:AiEnvironment,config:{actor:string;expiresAt:string;run:string},fetcher:typeof fetch=fetch){
 return async(request:Request)=>{
  let actor='';try{actor=JSON.parse(atob((request.headers.get('authorization')??'').split('.')[1]!.replace(/-/g,'+').replace(/_/g,'/'))).sub;}catch{/* Handler/gateway still enforce actual JWT cryptography and live session. */}
  const allowed=actor===config.actor&&Date.now()<Date.parse(config.expiresAt);
  const metrics:{[key:string]:unknown}={run:config.run,model:'gpt-5.4-mini',keyPresent:Boolean(env.OPENAI_API_KEY?.trim()),configuredModelPresent:Boolean(env.AI_SEARCH_MODEL),configuredModelMatches:env.AI_SEARCH_MODEL==='gpt-5.4-mini',providerCalled:false};
  const controlledFetch:typeof fetch=async(resource,init)=>{
   const url=new URL(String(resource));
   if(url.origin==='https://api.openai.com'&&url.pathname==='/v1/responses'){
    if(!allowed)throw Error('EVALUATION_DENIED');
    const body=JSON.parse(String(init?.body));metrics.providerCalled=true;
    const response=await fetcher(resource,{...init,body:JSON.stringify({...body,model:'gpt-5.4-mini',service_tier:'default',reasoning:{effort:'none'}})});
    metrics.providerStatus=response.status;
    // Whitelist only billing/status metadata. Never return bodies, prompts, keys or credentials. Parsed public synthetic intent only.
    try{const data=await boundedJson(response.clone(),32768) as {model?:unknown;usage?:Record<string,unknown>;status?:unknown;output?:{type?:string;name?:string;arguments?:string}[];error?:{code?:unknown}};metrics.modelConfirmed=typeof data.model==='string'&&/^gpt-5\.4-mini(?:-\d{4}-\d{2}-\d{2})?$/.test(data.model);for(const field of ['input_tokens','output_tokens']){const count=data.usage?.[field];if(Number.isSafeInteger(count))metrics[field]=count;}if(typeof data.status==='string'&&['completed','incomplete','failed'].includes(data.status))metrics.providerOutcome=data.status;const tool=data.output?.find(o=>o.type==='function_call'&&o.name==='search_available_appointments');if(tool?.arguments){const intent=intentSchema.safeParse(JSON.parse(tool.arguments));if(intent.success)metrics.syntheticIntent=intent.data;}if(typeof data.error?.code==='string'&&/^[a-z_]{1,60}$/.test(data.error.code))metrics.providerCode=data.error.code;}catch{/* Full reservation still covers uncertain outcomes. */}
    return response;
   }
   if(url.origin!=='https://pdraombytacqqseueuvf.supabase.co')throw Error('EVALUATION_NETWORK_DENIED');
   return fetcher(resource,init);
  };
  // This historical harness measures provider outputs, including protocol
  // failures. It must not silently become a deterministic-parser evaluation.
  // A future hybrid live run requires its own reviewed evaluation protocol.
  const response=await createAiHandler({...env,AI_SEARCH_ENABLED:allowed?'true':'false',AI_SEARCH_MODEL:'gpt-5.4-mini'},{fetcher:controlledFetch,providerOnly:true})(request);
  if(allowed)response.headers.set('x-rantelio-evaluation-metrics',JSON.stringify(metrics).replace(/[\u0080-\uFFFF]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')));
  return response;
 };
}
