import {createAiHandler} from '../_shared/ai-handler.ts';
const keys=['RANTELIO_APP_ENV','SUPABASE_URL','SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY','OPENAI_API_KEY','AI_SEARCH_MODEL','AI_SEARCH_ENABLED','AI_SEARCH_ALLOWED_ORIGINS'] as const;
const env=Object.fromEntries(keys.map(key=>[key,Deno.env.get(key)]));
const injectedKey=(name:string)=>{try{const value=JSON.parse(Deno.env.get(name)??'{}').default;return typeof value==='string'?value:undefined;}catch{return undefined;}};
env.SUPABASE_ANON_KEY=injectedKey('SUPABASE_PUBLISHABLE_KEYS')??env.SUPABASE_ANON_KEY;
env.SUPABASE_SERVICE_ROLE_KEY=injectedKey('SUPABASE_SECRET_KEYS')??env.SUPABASE_SERVICE_ROLE_KEY;
Deno.serve(createAiHandler(env));
