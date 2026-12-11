import {z} from 'zod';
import {aiRequestSchema,type AiRequest,type AiResult} from '../../../packages/contracts/src/ai-search.ts';
import {boundedJson,createResponsesAdapter,createHybridAdapter,result,runSearch,type ModelAdapter} from './ai-search.ts';
import {edgeEndpoint} from './environment.ts';

const contextSchema=z.object({actor:z.uuid(),session:z.uuid(),now:z.iso.datetime({offset:true})}).strict();
export type AiEnvironment={RANTELIO_APP_ENV?:string;SUPABASE_URL?:string;SUPABASE_ANON_KEY?:string;SUPABASE_SERVICE_ROLE_KEY?:string;OPENAI_API_KEY?:string;AI_SEARCH_MODEL?:string;AI_SEARCH_ENABLED?:string;AI_SEARCH_ALLOWED_ORIGINS?:string};
// Test injection is a code-level dependency only. There is no mock environment
// variable, HTTP switch, or production fallback adapter.
export function createAiHandler(env:AiEnvironment,deps:{fetcher?:typeof fetch;model?:ModelAdapter;timeoutMs?:number;providerOnly?:boolean}={}){
 const endpoint=edgeEndpoint(env.RANTELIO_APP_ENV);
 const fetcher=deps.fetcher??fetch;
 return async(req:Request):Promise<Response>=>{
  const requestId=crypto.randomUUID(),started=Date.now();
  const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),Math.min(deps.timeoutMs??20000,20000));
  const signal=AbortSignal.any([controller.signal,req.signal]);
  const origin=req.headers.get('origin');const origins=(env.AI_SEARCH_ALLOWED_ORIGINS??'').split(',').filter(Boolean);
  const headers:Record<string,string>={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin'};
  if(origin&&origins.includes(origin))headers['Access-Control-Allow-Origin']=origin;
  const reply=(value:AiResult,status=200)=>new Response(JSON.stringify(value),{status,headers});
  let input:AiRequest|undefined;
  let reservation:{actor:string;session:string}|undefined;
  let inputTokens:number|null=null,outputTokens:number|null=null;
  let outcome:AiResult['status']='unavailable';
  const unavailable=(status=200)=>reply(result(requestId,input?.locale??'en','unavailable',input?.previousFilters??null),status);
  const rpc=async(name:string,args:unknown,token:string,key:string)=>{
   const response=await fetcher(`${endpoint}/rest/v1/rpc/${name}`,{method:'POST',signal,headers:{apikey:key,Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify(args)});
   if(!response.ok){await response.body?.cancel();throw Error('DATABASE_UNAVAILABLE');}
   return boundedJson(response,65536);
  };
  const work=async()=>{
   if(origin&&!origins.includes(origin))return unavailable(403);
   if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'}});
   if(req.method!=='POST')return unavailable(405);
   if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return unavailable(400);
   try{input=aiRequestSchema.parse(await boundedJson(new Response(req.body,{headers:req.headers}),8192));}catch{return unavailable(400);}
   const auth=req.headers.get('authorization');
   if(!auth||!/^Bearer [A-Za-z0-9._-]{20,8192}$/.test(auth))return unavailable(401);
   if(env.SUPABASE_URL!==endpoint||!env.SUPABASE_ANON_KEY||!env.SUPABASE_SERVICE_ROLE_KEY)return unavailable();
   const token=auth.slice(7);
   // Auth server verifies token cryptography/user; SQL independently checks the
   // actual session row, confirmation, ban state and profile before any spending.
   const userResponse=await fetcher(`${endpoint}/auth/v1/user`,{signal,headers:{apikey:env.SUPABASE_ANON_KEY,Authorization:auth}});
   if(!userResponse.ok){await userResponse.body?.cancel();return unavailable(401);}
   const user=z.object({id:z.uuid()}).passthrough().parse(await boundedJson(userResponse,16384));
   const context=contextSchema.parse(await rpc('ai_search_context',{},token,env.SUPABASE_ANON_KEY));
   if(context.actor!==user.id)return unavailable(401);
   if(env.AI_SEARCH_ENABLED!=='true'||!env.OPENAI_API_KEY||!env.AI_SEARCH_MODEL||!/^[a-zA-Z0-9._-]{1,100}$/.test(env.AI_SEARCH_MODEL))return unavailable();
   // Contact/credential/medical-looking text must stay out of provider input.
   // Public search needs none of these. Apply to previous text fields as well.
   if(containsSensitiveData(JSON.stringify(input))||!isPublicSearchLanguage(input))return reply(result(requestId,input.locale,'clarification',null,'unsupported'));
   const accepted=await rpc('reserve_ai_search',{actor:context.actor,actor_session:context.session,request_id:requestId},env.SUPABASE_SERVICE_ROLE_KEY,env.SUPABASE_SERVICE_ROLE_KEY);
   if(accepted!==true)return unavailable(429);
   reservation={actor:context.actor,session:context.session};
   const provider=createResponsesAdapter({key:env.OPENAI_API_KEY,model:env.AI_SEARCH_MODEL,fetcher,usage:(a,b)=>{if(a<=40000&&b<=1200){inputTokens=a;outputTokens=b;}}});
   const adapter=deps.model??(deps.providerOnly?provider:createHybridAdapter(provider,()=>{inputTokens=0;outputTokens=0;}));
   const value=await runSearch(input,new Date(context.now),adapter,async(filters,searchSignal)=>{
    searchSignal.throwIfAborted();return rpc('search_ai_appointments',{request_id:requestId,filters},token,env.SUPABASE_ANON_KEY!);
   },signal,requestId);
   // Clarifications also revalidate, since a session may be revoked in flight.
   await rpc('ai_search_context',{},token,env.SUPABASE_ANON_KEY);
   signal.throwIfAborted();outcome=value.status;
   return reply(value);
  };
  try{
   return await Promise.race([work(),new Promise<Response>((_,reject)=>{if(signal.aborted)reject(Error('TIMEOUT'));else signal.addEventListener('abort',()=>reject(Error('TIMEOUT')),{once:true});})]);
  }catch{return unavailable();}
  finally{
   // A failed settlement keeps the full reservation and expires the in-flight
   // lease naturally. No retries/refunds can make provider spending disappear.
   if(reservation&&!signal.aborted){
    try{await rpc('finish_ai_search',{actor:reservation.actor,actor_session:reservation.session,request_id:requestId,outcome,input_tokens:inputTokens,output_tokens:outputTokens,latency_ms:Math.min(Date.now()-started,60000)},env.SUPABASE_SERVICE_ROLE_KEY!,env.SUPABASE_SERVICE_ROLE_KEY!);}catch{/* Reserved usage remains charged. */}
   }
   clearTimeout(timeout);
   controller.abort();
  }
 };
}
export function containsSensitiveData(text:string){
 return /[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\+\d[\d ()-]{6,}\d)|\b(?:sk-[a-zA-Z0-9_-]+|eyJ[a-zA-Z0-9_-]{20,}|password|api[ _-]?key|diagnosis|diagnosed|medical|medication|prescription|cancer|hiv|pregnan\w*|διαγνω\w*|φαρμακ\w*|ιατρικ\w*|εγκυ\w*)\b/i.test(text)
  || /(?:διαγνω|φαρμακ|ιατρικ|εγκυ|καρκιν|διαβητ|diabetes|patient|symptoms|ασθεν|συμπτωμ)/iu.test(text)
  || /(?:\d[ -]?){8,}/.test(text.replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi,'').replace(/\d{4}-\d{2}-\d{2}/g,''));
}
// Fail closed for out-of-vocabulary free text. Keyword redaction alone cannot
// keep arbitrary medical/contact narratives out of a language-model request.
// This initial vocabulary intentionally supports public appointment search;
// unfamiliar names/phrasing stay local and fall back to conventional search.
const vocabulary=new Set(`find a an the me my i want need please book appointment appointments available availability search for in at on to from between and or under up maximum max price budget euro euros eur cents after before instead make it change only with any no remove clear reset keep same morning afternoon evening today tomorrow day next this week weekend date time service category city district business staff sort earliest cheapest by more results page haircut haircuts hair cut barber barbers hairdresser hairdressing salon colour color coloring manicure pedicure nails nail massage facial beauty grooming beard trim yoga pilates fitness trainer training coaching lesson lessons cleaning tutoring limassol lemeso lemesos lemesou nicosia lefkosia lefkosias leykosia leykwsia larnaca larnaka paphos pafos famagusta ammochostos kourema koureio kouremata mallia kommotirio kommwtirio kommotirio manikiour manikioyr nyxia masaz masage mexri eos avrio simera simera methavrio meta prin tis stis tin stin sto ton tou mou vre vres ena ena gia thelo 8elo 8elw vriskw lemeso lefkosia leykosia leykwsia apo kai proi apogevma apogeuma vrady vradi ant gia euro evro eyrw eyrv ραντεβου βρες βρειτε μου ενα μια το τη την στη στην στο στον για θελω παρακαλω κουρεμα κουρειο μαλλια κομμωτηριο μανικιουρ πεντικιουρ νυχια μασαζ μασαζ προσωπου γενια γιογκα πιλατες γυμναστικη μαθημα μαθηματα καθαρισμος ομορφια λεμεσος λεμεσο λεμεσου λευκωσια λευκωσιας λαρνακα λαργνακα παφος παφου αμμοχωστος αμμοχωστο ευρω μεχρι εως αυριο σημερα μεθαυριο μετα πριν τις στις απο και αντι αλλαξε κανε οριο τιμη τιμης κοστος φθηνοτερο πρωι απογευμα βραδυ ημερα ημερομηνια ωρα πολη περιοχη υπηρεσια υπηρεσιες κατηγορια διαθεσιμα διαθεσιμο προϋπολογισμος προτιμω χωρις περισσοτερα αποτελεσματα monday tuesday wednesday thursday friday saturday sunday mon tue wed thu fri sat sun δευτερα τριτη τεταρτη πεμπτη παρασκευη σαββατο κυριακη deutera triti tetarti pempti paraskevi savvato kyriaki january february march april may june july august september october november december ιανουαριου φεβρουαριου μαρτιου απριλιου μαιου ιουνιου ιουλιου αυγουστου σεπτεμβριου οκτωβριου νοεμβριου δεκεμβριου am pm`.normalize('NFD').replace(/\p{M}/gu,'').split(/\s+/));
export function isPublicSearchLanguage(input:AiRequest){
 const texts=[input.message,...(['service','category','city','district'] as const).map(k=>input.previousFilters?.[k]??'')];
 return texts.every(text=>{
  const tokens=text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').match(/[\p{L}\p{N}_]+/gu)??[];
  return tokens.every(token=>vocabulary.has(token)||grammarVocabulary.has(token)||/^\d{1,4}$/.test(token));
 });
}
// Reviewed additions cover public grammar only; arbitrary narratives remain
// outside the allowlist and medical/contact checks still run first.
const grammarVocabulary=new Set('constraints limits limit without afairese vgale xoris orio timi kane allaxe deftera avrioo methaurio pentikiour pedikiour αφαιρεσε βγαλε πμ μμ'.split(' '));
