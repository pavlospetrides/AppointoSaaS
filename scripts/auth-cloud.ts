/** Actual hosted Auth tests. Tokens/passwords remain in process memory; output contains assertion labels only. */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import console from 'node:console';
import process from 'node:process';
import assert from 'node:assert/strict';
import pg from 'pg';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../packages/contracts/src/database.types.ts';
import { developmentCredentials,validateDatabaseUrl,assertSyntheticDatabase } from './db-cloud.ts';
import { createSecureSessionStorage } from '../packages/api-client/src/secure-session-storage.ts';

const ref = 'pdraombytacqqseueuvf';
const env = developmentCredentials();
if (env.SUPABASE_DEV_URL !== `https://${ref}.supabase.co` || !env.SUPABASE_DEV_PUBLISHABLE_KEY || !env.SUPABASE_DEV_SECRET_KEY || !env.SUPABASE_DEV_DATABASE_URL) throw new Error('Pinned development credentials required.');
const url = env.SUPABASE_DEV_URL;const key = env.SUPABASE_DEV_PUBLISHABLE_KEY;
const db = new pg.Client({ connectionString:validateDatabaseUrl(env.SUPABASE_DEV_DATABASE_URL,ref),ssl:{ rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8') },statement_timeout:20000,connectionTimeoutMillis:15000 });
const admin = createClient<Database>(url,env.SUPABASE_DEV_SECRET_KEY,{ auth:{ persistSession:false,autoRefreshToken:false,detectSessionInUrl:false } });
const client = (storage?:ReturnType<typeof createSecureSessionStorage>) => createClient<Database>(url,key,{ auth:{ persistSession:Boolean(storage),autoRefreshToken:false,detectSessionInUrl:false,storage } });
const clients:ReturnType<typeof client>[]=[];
const accountIds:string[]=[];const emails:string[]=[];const passwords:string[]=[];let passed=0;
const check = (condition:unknown,label:string) => { assert.ok(condition,label);passed++;console.log(`ok ${passed} - ${label}`); };
try {
  await db.connect();await assertSyntheticDatabase(db);
  const settings = await fetch(`${url}/auth/v1/settings`,{ headers:{ apikey:key } }).then(r=>r.json());
  check(settings.mailer_autoconfirm === false,'Hosted email confirmation remains enabled');
  for (let i=0;i<5;i++) {
    const email=`stage03-${randomBytes(8).toString('hex')}-${i}@rantelio.invalid`;const password=randomBytes(24).toString('base64url');
    // Confirmed fixtures exercise sessions/roles independently of the separately approved email flow.
    const result = await admin.auth.admin.createUser({ email,password,email_confirm:true,app_metadata:{ rantelio_stage_0_3_synthetic:true },user_metadata:{ display_name:`Fictional Stage03 ${i}`,role:'admin',platform_admin:true } });
    assert.ok(!result.error && result.data.user,'Supported synthetic fixture creation');accountIds.push(result.data.user.id);emails.push(email);passwords.push(password);
    const sdk=client();clients.push(sdk);const signed=await sdk.auth.signInWithPassword({ email,password });check(!signed.error,`Hosted password login fixture ${i+1}`);
  }
  const [ownerA,ownerB,manager,staff,outsider]=clients as [ReturnType<typeof client>,ReturnType<typeof client>,ReturnType<typeof client>,ReturnType<typeof client>,ReturnType<typeof client>];
  const context=await ownerA.rpc('get_my_access');check(!context.error && (context.data as {platformAdmin:boolean}).platformAdmin===false,'Server profile trigger ignores forged admin metadata');
  const category='20000000-0000-4000-8000-000000000001';
  const a=await ownerA.rpc('begin_business_onboarding',{ business_name:'Fictional Stage03 Tenant A',category });const b=await ownerB.rpc('begin_business_onboarding',{ business_name:'Fictional Stage03 Tenant B',category });
  assert.ok(a.data && b.data && !a.error && !b.error,`Owner onboarding SQL error: ${a.error?.code ?? b.error?.code ?? "none"}`);const business=a.data;
  check(a.data!==b.data,'Independent owner onboarding creates separate tenants');
  check((await ownerA.from('businesses').select('id')).data?.length===1,'Owner cannot read unrelated tenant');
  check((await outsider.from('profiles').select('id')).data?.length===1,'Customer reads only own profile');
  check(Boolean((await staff.from('business_members').update({role:'owner'}).eq('user_id',accountIds[3]!)).error),'Direct role escalation denied');
  const invite=await ownerA.rpc('create_business_invitation',{business,recipient:emails[2]!,requested_role:'manager'});const invitation=invite.data as { token:string };
  assert.ok(invitation?.token && !invite.error);
  check(Boolean((await outsider.rpc('redeem_business_invitation',{raw_token:invitation.token})).error),'Wrong recipient invitation redemption rejected');
  const parallel=await Promise.all([manager.rpc('redeem_business_invitation',{raw_token:invitation.token}),manager.rpc('redeem_business_invitation',{raw_token:invitation.token})]);
  check(parallel.filter(r=>!r.error).length===1,'Concurrent invitation redemption succeeds exactly once');
  check(Boolean((await manager.rpc('redeem_business_invitation',{raw_token:invitation.token})).error),'Invitation single-use enforced');
  check(Boolean((await manager.rpc('create_business_invitation',{business,recipient:emails[3]!,requested_role:'manager'})).error),'Manager cannot grant manager role');
  const staffInvite=await manager.rpc('create_business_invitation',{business,recipient:emails[3]!,requested_role:'staff'});
  check(!staffInvite.error && !((await staff.rpc('redeem_business_invitation',{raw_token:(staffInvite.data as {token:string}).token})).error),'Manager may invite staff');
  check(Boolean((await staff.rpc('create_business_invitation',{business,recipient:emails[4]!,requested_role:'staff'})).error),'Staff cannot invite');
  const secondTenantInvite=await ownerB.rpc('create_business_invitation',{business:b.data,recipient:emails[3]!,requested_role:'manager'});
  assert.ok(!secondTenantInvite.error);
  await staff.rpc('redeem_business_invitation',{raw_token:(secondTenantInvite.data as {token:string}).token});
  check(((await staff.rpc('get_my_access')).data as {memberships:unknown[]}).memberships.length===2,'One user holds independent roles across multiple businesses');
  const revoke=await ownerA.rpc('revoke_business_member',{business,member:accountIds[2]!});
  check(!revoke.error && (await manager.from('businesses').select('id')).data?.length===0,'Revocation removes authorization without token refresh');
  await db.query('insert into private.platform_admins(user_id,provisioned_by) values ($1,$2)',[accountIds[4],'stage03-rollback-scoped-test']);
  check((await outsider.rpc('get_my_access')).data && ((await outsider.rpc('get_my_access')).data as {platformAdmin:boolean}).platformAdmin,'Trusted operation provisions platform administrator');
  await db.query('delete from private.platform_admins where user_id=$1',[accountIds[4]]);
  check(((await outsider.rpc('get_my_access')).data as {platformAdmin:boolean}).platformAdmin===false,'Administrator revocation is live');
  const values=new Map<string,string>();const storage=createSecureSessionStorage({get:async k=>values.get(k)??null,set:async(k,v)=>{assert.ok(Buffer.byteLength(v)<2048);values.set(k,v);},remove:async k=>{values.delete(k);}},'stage03-sdk-secure-storage');
  const first=client(storage);clients.push(first);await first.auth.signInWithPassword({email:emails[4]!,password:passwords[4]!});const second=client(storage);clients.push(second);
  check(!(await second.auth.getUser()).error,'Session restored by a new SDK instance');
  check(!(await second.auth.refreshSession()).error,'Hosted refresh token rotation succeeds');
  const session=(await second.auth.getSession()).data.session!;const stale=client();clients.push(stale);
  const sessionId=JSON.parse(Buffer.from(session.access_token.split('.')[1]!,'base64url').toString()).session_id;
  const priorExpiry=await db.query('select not_after from auth.sessions where id=$1 and user_id=$2',[sessionId,accountIds[4]]);
  assert.ok(priorExpiry.rowCount===1);
  await db.query("update auth.sessions set not_after=now()-interval '1 minute' where id=$1 and user_id=$2",[sessionId,accountIds[4]]);
  check(Boolean((await second.rpc('get_my_access')).error),'Actually expired hosted session cannot authorize access');
  await db.query('update auth.sessions set not_after=$1 where id=$2 and user_id=$3',[priorExpiry.rows[0].not_after,sessionId,accountIds[4]]);
  await second.auth.signOut({scope:'local'});
  check(values.size===0,'Actual SDK logout clears all secure-adapter buffers');
  const afterLogout=await fetch(`${url}/rest/v1/rpc/get_my_access`,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${session.access_token}`,'Content-Type':'application/json'},body:'{}'});
  check(afterLogout.status===403,'Logged-out access JWT cannot authorize database access');
  const expired=await stale.auth.setSession({access_token:session.access_token,refresh_token:session.refresh_token});
  check(Boolean(expired.error) || Boolean((await stale.auth.refreshSession()).error),'Revoked session cannot refresh');
  const anonymous=client();clients.push(anonymous);check(Boolean((await anonymous.rpc('get_my_access')).error),'Anonymous context access denied');
  console.log(`Hosted authentication: ${passed} assertions passed. Signup/email verification/recovery require the separately approved email flow.`);
} catch (error) { console.error(error instanceof assert.AssertionError ? `Hosted authentication assertion failed: ${error.message}`:'Hosted authentication failed; provider/credential details suppressed.');process.exitCode=1; }
finally {
  for (const sdk of clients) await sdk.auth.signOut({scope:'local'}).catch(()=>{});
  try {
    // Only IDs created by this invocation, only guarded synthetic draft businesses, never baseline users.
    await db.query("delete from public.businesses where created_by=any($1::uuid[]) and slug='pending-'||id::text and name like 'Fictional Stage03 %'",[accountIds]);
    await db.query('delete from private.abuse_windows where subject=any($1::text[])',[accountIds]);
    for (const id of accountIds) {const u=await admin.auth.admin.getUserById(id);assert.ok(u.data.user?.app_metadata.rantelio_stage_0_3_synthetic===true && u.data.user.email?.startsWith('stage03-'));const deleted=await admin.auth.admin.deleteUser(id);assert.ok(!deleted.error,'Synthetic account cleanup');}
    console.log(`Cleaned ${accountIds.length} invocation-owned synthetic Auth accounts.`);
  } catch { console.error('Scoped synthetic cleanup failed; inspect invocation-owned stage03 records before proceeding.');process.exitCode=1; }
  await db.end();
}
