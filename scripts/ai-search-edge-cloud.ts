/** Disabled development deployment smoke. Cannot enable AI or call OpenAI. */
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import console from 'node:console';
import pg from 'pg';
import {createClient} from '@supabase/supabase-js';
import {developmentCredentials,validateDatabaseUrl,assertSyntheticDatabase} from './db-cloud.ts';
import {aiResultSchema} from '../packages/contracts/src/ai-search.ts';
const env=developmentCredentials(),ref='pdraombytacqqseueuvf',url=`https://${ref}.supabase.co`;
if(env.SUPABASE_DEV_URL!==url)throw Error('Pinned development endpoint required');
const db=new pg.Client({connectionString:validateDatabaseUrl(env.SUPABASE_DEV_DATABASE_URL!,ref),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')}});
const options={auth:{persistSession:false,autoRefreshToken:false}};
const admin=createClient(url,env.SUPABASE_DEV_SECRET_KEY!,options),customer=createClient(url,env.SUPABASE_DEV_PUBLISHABLE_KEY!,options);
let user='';
try{
 await db.connect();await assertSyntheticDatabase(db);
 const settings=(await db.query('select enabled,daily_budget_microeur from private.ai_settings where singleton')).rows[0];assert.equal(settings.enabled,false);assert.equal(Number(settings.daily_budget_microeur),0);
 const email=`stage08-ai-edge-${randomBytes(6).toString('hex')}@rantelio.invalid`,password=randomBytes(24).toString('hex');
 const created=await admin.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{rantelio_stage_0_8_synthetic:true},user_metadata:{display_name:'Fictional Stage08 Edge'}});assert.ok(created.data.user&&!created.error);user=created.data.user.id;
 const login=await customer.auth.signInWithPassword({email,password});assert.ok(login.data.session&&!login.error);const token=login.data.session.access_token;
 const invoke=(access?:string)=>fetch(`${url}/functions/v1/ai-search`,{method:'POST',headers:{apikey:env.SUPABASE_DEV_PUBLISHABLE_KEY!,'Content-Type':'application/json',...(access?{Authorization:`Bearer ${access}`}:{})},body:JSON.stringify({message:'Find a haircut in Limassol tomorrow',locale:'en'}),signal:AbortSignal.timeout(25000)});
 const anonymous=await invoke();assert.equal(anonymous.status,401);await anonymous.body?.cancel();console.log('ok 1 - Deployed gateway requires a JWT');
 const response=await invoke(token);assert.equal(response.status,200);const body=aiResultSchema.parse(await response.json());
 assert.equal(body.status,'unavailable');assert.deepEqual(body.offers,[]);assert.match(body.message,/ordinary search/);console.log('ok 2 - Actual deployed Deno runtime returns disabled ordinary-search fallback');
 assert.equal(response.headers.get('cache-control'),'no-store');console.log('ok 3 - Disabled response cannot enter shared cache');
 assert.equal((await db.query('select count(*)::int n from private.ai_requests where actor=$1',[user])).rows[0].n,0);console.log('ok 4 - Disabled deployment creates no paid-call reservation');
 await customer.auth.signOut({scope:'global'});
 const revoked=await invoke(token);assert.equal(revoked.status,401);await revoked.body?.cancel();console.log('ok 5 - Deployed function rejects revoked session despite unexpired JWT');
}finally{
 if(user){assert.equal((await admin.auth.admin.deleteUser(user)).error,null);}
 await assertSyntheticDatabase(db);await db.end();console.log('Owned Auth fixture removed; disabled zero-budget development baseline verified.');
}
