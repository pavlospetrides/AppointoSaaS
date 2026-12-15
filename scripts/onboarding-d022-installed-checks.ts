/** Actual PostgREST authorization, transaction and receipt checks on owned fixtures. */
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import type {SupabaseClient} from '@supabase/supabase-js';
import type pg from 'pg';
import type {Database,OperationalWorkspace} from '../packages/contracts/src/index.ts';
import {businessSetupPreferencesSchema} from '../packages/contracts/src/index.ts';
import {hostedEnv as e} from './onboarding-hosted-support.ts';
export async function verifyInstalledD022({db,sdk,admin,business,actor,marker,check}:{db:pg.Client;sdk:SupabaseClient<Database>;admin:SupabaseClient<Database>;business:string;actor:string;marker:string;check:(condition:unknown,label:string)=>void}){
 const workspace=async()=>{const result=await sdk.rpc('get_operational_workspace',{business});assert.ok(!result.error);return result.data as unknown as OperationalWorkspace;};
 const original=await workspace(),location=original.locations[0]!.id,person=original.staff[0]!.id;
 const intervals=original.locationHours.filter(h=>h.location_id===location).map(h=>({weekday:h.weekday,start:h.local_start.slice(0,5),end:h.local_end.slice(0,5)}));
 const target={locationId:location,staffId:null,intervals},request=randomUUID(),batch=(key:string,definition:unknown,client=sdk,expected=actor)=>client.rpc('save_onboarding_schedules',{business,expected_actor:expected,request_id:key,definition:definition as Database['public']['Functions']['save_onboarding_schedules']['Args']['definition']});
 const failed=randomUUID(),bad=await batch(failed,[{...target,intervals:[{weekday:3,start:'09:00',end:'17:00'}]},{locationId:randomUUID(),staffId:person,intervals}]);assert.ok(bad.error);const after=await workspace();assert.deepEqual(after.locationHours,original.locationHours);assert.deepEqual(after.staffHours,original.staffHours);
 check(true,'Actual installed HTTP batch failure rolls back the valid first target and preserves every schedule');
 check((await db.query('select count(*)::integer n from private.onboarding_operation_receipts where business_id=$1 and request_id=$2',[business,failed])).rows[0].n===0,'Actual failed HTTP batch leaves no successful receipt');
 const concurrent=await Promise.all([batch(request,[target]),batch(request,[target])]);assert.ok(concurrent.every(result=>!result.error));assert.deepEqual(concurrent[0]!.data,concurrent[1]!.data);const once=await workspace();assert.ok(!(await batch(request,[target])).error);assert.deepEqual((await workspace()).locationHours,once.locationHours);
 check((await db.query('select count(*)::integer n from private.onboarding_operation_receipts where business_id=$1 and request_id=$2',[business,request])).rows[0].n===1,'Actual simultaneous duplicate and lost-response batch retries retain one receipt and unchanged resulting rows');
 check(Boolean((await batch(request,[{...target,intervals:[]}])).error),'Actual installed HTTP batch rejects reuse of a receipt key with changed payload');
 const style=businessSetupPreferencesSchema.parse((await sdk.rpc('get_business_setup_preferences',{business})).data).cardStyle;
 let outsider='';const other=createClient<Database>(e.SUPABASE_DEV_URL!,e.SUPABASE_DEV_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
 try{
  const generated=await admin.auth.admin.generateLink({type:'signup',email:`${marker}-outsider@rantelio.invalid`,password:randomBytes(24).toString('base64url'),options:{data:{display_name:'Fictional D022 outsider'}}});assert.ok(!generated.error&&generated.data.user);outsider=generated.data.user.id;assert.ok(!(await admin.auth.admin.updateUserById(outsider,{app_metadata:{rantelio_d022_synthetic:marker}})).error);assert.ok(!(await other.auth.verifyOtp({token_hash:generated.data.properties.hashed_token,type:'signup'})).error);
  check(Boolean((await other.rpc('get_business_setup_preferences',{business})).error),'Actual cross-tenant HTTP card read is denied');
  check(Boolean((await other.rpc('save_business_setup_preferences',{business,expected_actor:outsider,card_style:style})).error),'Actual cross-tenant HTTP card write is denied');
  check(Boolean((await batch(randomUUID(),[target],other,outsider)).error),'Actual cross-tenant HTTP schedule batch is denied');
  check(Boolean((await sdk.rpc('save_business_setup_preferences',{business,expected_actor:outsider,card_style:style})).error),'Actual HTTP forged expected actor cannot customize the card');
  // The pending business must keep an active owner. Only after cross-tenant
  // denials, make this invocation's outsider a temporary backup owner; never
  // relax that constraint or change an existing person's permissions.
  await db.query("insert into public.business_members(business_id,user_id,role,status) values($1,$2,'owner','active')",[business,outsider]);
  try{
   await db.query("update public.business_members set status='inactive' where business_id=$1 and user_id=$2",[business,actor]);
   check(Boolean((await batch(request,[target])).error),'Actual revoked owner cannot replay a successful batch');
  }finally{
   await db.query("update public.business_members set status='active' where business_id=$1 and user_id=$2",[business,actor]);
   await db.query('delete from public.business_members where business_id=$1 and user_id=$2',[business,outsider]);
  }
  const session=(await sdk.auth.getSession()).data.session;assert.ok(session);const stale=createClient<Database>(e.SUPABASE_DEV_URL!,e.SUPABASE_DEV_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:`Bearer ${session.access_token}`}}});assert.ok(!(await sdk.auth.signOut({scope:'local'})).error);
  check(Boolean((await stale.rpc('get_business_setup_preferences',{business})).error),'Actual revoked Auth session cannot read private card preferences with an unexpired JWT');
  check(Boolean((await stale.rpc('save_business_setup_preferences',{business,expected_actor:actor,card_style:style})).error),'Actual revoked Auth session cannot write card preferences');
  check(Boolean((await batch(request,[target],stale)).error),'Actual revoked Auth session cannot replay a schedule receipt');
  const anonymous=createClient<Database>(e.SUPABASE_DEV_URL!,e.SUPABASE_DEV_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
  check(Boolean((await anonymous.rpc('get_business_setup_preferences',{business})).error),'Actual anonymous HTTP request cannot execute the private card RPC');
 }finally{if(outsider){const user=await admin.auth.admin.getUserById(outsider);assert.equal(user.data.user?.app_metadata.rantelio_d022_synthetic,marker);await other.auth.signOut({scope:'local'});await db.query('delete from private.abuse_windows where subject=$1',[outsider]);assert.ok(!(await admin.auth.admin.deleteUser(outsider)).error);}}
}
