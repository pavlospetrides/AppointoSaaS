/** Invoked by the guarded Stage 1.6 cloud runner with invocation-owned fixtures. */
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import pg from 'pg';
import {assertSyntheticDatabase,validateDatabaseUrl} from './db-cloud.ts';

export type AuthLockFixture={ownerId:string;ownerSession:string;recipientId:string;recipientSession:string;businessId:string;categoryId:string};
export async function assertAuthLockWaits(config:pg.ClientConfig,fixture:AuthLockFixture,check:(value:unknown,label:string)=>void):Promise<void>{
 // Keep the existing development endpoint and allowlist guards; this helper does
 // not create accounts or authorize arbitrary fixture mutation.
 assert.ok(config.connectionString);
 validateDatabaseUrl(config.connectionString,'pdraombytacqqseueuvf');
 const admin=new pg.Client(config),locker=new pg.Client(config),caller=new pg.Client(config);
 await admin.connect();await locker.connect();await caller.connect();
 const {ownerId,ownerSession,recipientId,recipientSession,businessId,categoryId}=fixture;
 const expiry=new Map<string,unknown>();
 const tokens:string[]=[];
 let injectedMembership=false;
 try{
  await assertSyntheticDatabase(admin);
  const users=await admin.query("select id,email,raw_app_meta_data from auth.users where id=any($1::uuid[])",[[ownerId,recipientId]]);
  assert.equal(users.rowCount,2);
  for(const user of users.rows)assert.ok(user.email.endsWith('@rantelio.invalid')&&user.raw_app_meta_data.rantelio_stage_1_6_synthetic===true,'Only invocation-owned Stage 1.6 synthetic users');
  const business=await admin.query("select id from public.businesses where id=$1 and created_by=$2 and status='draft'",[businessId,ownerId]);assert.equal(business.rowCount,1);
  assert.equal((await admin.query('select 1 from public.business_members where business_id=$1 and user_id=$2',[businessId,recipientId])).rowCount,0,'Recipient starts outside this invocation-owned tenant');
  for(const [id,user] of [[ownerSession,ownerId],[recipientSession,recipientId]]){
   const session=await admin.query('select not_after from auth.sessions where id=$1 and user_id=$2',[id,user]);assert.equal(session.rowCount,1);expiry.set(id!,session.rows[0].not_after);
  }
  const pid=(await caller.query('select pg_backend_pid() pid')).rows[0].pid as number;
  async function restoreSessions(){for(const [id,notAfter]of expiry)await admin.query('update auth.sessions set not_after=$2 where id=$1',[id,notAfter]);}
  async function blockedCall(options:{actor:string;session:string;sql:string;params:unknown[];advisory?:boolean;service?:boolean;afterBlocked:()=>Promise<unknown>;code:string;label:string}){
   await locker.query('begin');await caller.query('begin');
   let outcome:Promise<{error:unknown}>|undefined;
   try{
    if(options.advisory)await locker.query('select pg_advisory_xact_lock(hashtextextended($1,0))',[options.actor]);
    else await locker.query('select id from public.businesses where id=$1 for update',[businessId]);
    await caller.query('set local statement_timeout=10000');
    await caller.query(`set local role ${options.service?'service_role':'authenticated'}`);
    await caller.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:options.actor,role:options.service?'service_role':'authenticated',session_id:options.session})]);
    outcome=caller.query(options.sql,options.params).then(()=>({error:null}),error=>({error}));
    let blocked=false;
    for(let i=0;i<100;i++){
     blocked=(await admin.query('select exists(select 1 from pg_locks where pid=$1 and not granted) blocked',[pid])).rows[0].blocked;
     if(blocked)break;await delay(20);
    }
    assert.ok(blocked,`${options.label}: actual ungranted PostgreSQL lock required`);
    await options.afterBlocked();await locker.query('commit');
    const result=await outcome;
    check(result.error instanceof Error&&'code'in result.error&&result.error.code===options.code,options.label);
   }finally{
    await locker.query('rollback');if(outcome)await outcome;
    await caller.query('rollback');await restoreSessions();
   }
  }
  const expire=(session:string)=>()=>locker.query('update auth.sessions set not_after=clock_timestamp() where id=$1',[session]);
  const createInvite=async()=>{
   const token=randomBytes(32).toString('hex');tokens.push(token);
   await admin.query("insert into public.invitations(business_id,role,token_hash,invited_email,invited_by,expires_at) select $1,'staff',extensions.digest($2,'sha256'),email,$3,clock_timestamp()+interval '1 hour' from auth.users where id=$4",[businessId,token,ownerId,recipientId]);return token;
  };
  await blockedCall({actor:ownerId,session:ownerSession,advisory:true,sql:'select public.begin_business_onboarding($1,$2)',params:['Fictional Stage16 Lock Test',categoryId],afterBlocked:expire(ownerSession),code:'42501',label:'Onboarding rechecks a session that expires during its advisory lock wait'});
  const sessionToken=await createInvite();
  await blockedCall({actor:recipientId,session:recipientSession,sql:'select public.redeem_business_invitation($1)',params:[sessionToken],afterBlocked:expire(recipientSession),code:'42501',label:'Invitation redemption rechecks a session that expires during its business lock wait'});
  const expiryToken=await createInvite();
  await blockedCall({actor:recipientId,session:recipientSession,sql:'select public.redeem_business_invitation($1)',params:[expiryToken],afterBlocked:()=>locker.query("update public.invitations set expires_at=clock_timestamp()-interval '1 millisecond' where token_hash=extensions.digest($1,'sha256')",[expiryToken]),code:'22023',label:'Invitation expiry advances beyond transaction time through an actual lock wait'});
  await blockedCall({actor:ownerId,session:ownerSession,sql:'select public.create_business_invitation($1,$2,$3)',params:[businessId,'stage16-lock-invite@rantelio.invalid','staff'],afterBlocked:expire(ownerSession),code:'42501',label:'Invitation creation rejects authorization expired while waiting'});
  await admin.query("insert into public.business_members(business_id,user_id,role,status) values($1,$2,'staff','active')",[businessId,recipientId]);injectedMembership=true;
  await blockedCall({actor:ownerId,session:ownerSession,sql:'select public.revoke_business_member($1,$2)',params:[businessId,recipientId],afterBlocked:expire(ownerSession),code:'42501',label:'Member revocation rejects authorization expired while waiting'});
  await blockedCall({actor:ownerId,session:ownerSession,sql:'select public.request_business_publication($1)',params:[businessId],afterBlocked:expire(ownerSession),code:'42501',label:'Profile publication rejects authorization expired while waiting'});
  const media=randomUUID();
  await blockedCall({actor:ownerId,session:ownerSession,service:true,sql:'select public.reserve_business_media_upload($1,$2,$3,$4,$5,$6,$7,$8)',params:[businessId,ownerId,ownerSession,media,'gallery',`${businessId}/${media}.png`,'image/png',100],afterBlocked:expire(ownerSession),code:'42501',label:'Trusted media reservation rechecks real session expiry after waiting'});
 }finally{
  await locker.query('rollback').catch(()=>undefined);await caller.query('rollback').catch(()=>undefined);
  for(const [id,notAfter]of expiry)await admin.query('update auth.sessions set not_after=$2 where id=$1',[id,notAfter]);
  for(const token of tokens)await admin.query('delete from public.invitations where business_id=$1 and invited_by=$2 and token_hash=extensions.digest($3,\'sha256\')',[businessId,ownerId,token]);
  if(injectedMembership)await admin.query("delete from public.business_members where business_id=$1 and user_id=$2 and role='staff'",[businessId,recipientId]);
  await Promise.all([admin.end(),locker.end(),caller.end()]);
 }
}
