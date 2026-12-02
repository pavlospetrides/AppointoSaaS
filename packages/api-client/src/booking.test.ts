import {describe,it,expect,vi} from 'vitest';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Database} from '@rantelio/contracts';
import {createBooking,rescheduleBooking,cancelBooking,BookingError} from './booking';
const input={serviceId:'50000000-0000-4000-8000-000000000001',locationId:'40000000-0000-4000-8000-000000000001',startsAt:'2026-12-10T10:00:00Z',expectedPriceCents:1500,idempotencyKey:'adapter-booking-01'};
describe('booking adapter',()=>{
 it('rejects invalid input without calling database',async()=>{
  const rpc=vi.fn();const client={rpc} as unknown as SupabaseClient<Database>;
  await expect(createBooking(client,{...input,expectedPriceCents:-1})).rejects.toMatchObject({code:'VALIDATION'});expect(rpc).not.toHaveBeenCalled();
 });
 it.each(['SLOT_TAKEN','PRICE_CHANGED','FORBIDDEN','VERSION_CONFLICT','IDEMPOTENCY_CONFLICT','CANCELLATION_NOT_ALLOWED','INVALID_STATUS_TRANSITION'])('maps %s without exposing details',async code=>{
  const client={rpc:vi.fn().mockResolvedValue({data:null,error:{message:code,details:'private'}})} as unknown as SupabaseClient<Database>;
  await expect(createBooking(client,input)).rejects.toMatchObject({code,message:code});
 });
 it('sanitizes internal failures and malformed confirmations',async()=>{
  for(const result of [{error:{message:'private database details'}},{data:{status:'confirmed',reference:'fake'}}]){
   const client={rpc:vi.fn().mockResolvedValue(result)} as unknown as SupabaseClient<Database>;
   await expect(createBooking(client,input)).rejects.toBeInstanceOf(BookingError);
   await expect(createBooking(client,input)).rejects.toMatchObject({code:'TEMPORARY_FAILURE',message:'TEMPORARY_FAILURE'});
  }
 });
});
// Explicit opt-in only: public CI must never load privileged dev credentials.
if(process.env.RANTELIO_BOOKING_CLOUD==='1'){
 it('uses the production typed adapter for committed hosted create/retry/reschedule/cancel',async()=>{
  const {readFileSync}=await import('node:fs');const {randomBytes}=await import('node:crypto');
  const {default:pg}=await import('pg');const {createClient}=await import('@supabase/supabase-js');
  const {developmentCredentials,validateDatabaseUrl,assertSyntheticDatabase}=await import('../../../scripts/db-cloud');
  const env=developmentCredentials(),ref='pdraombytacqqseueuvf';expect(env.SUPABASE_DEV_URL).toBe(`https://${ref}.supabase.co`);
  const db=new pg.Client({connectionString:validateDatabaseUrl(env.SUPABASE_DEV_DATABASE_URL!,ref),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')}});
  const admin=createClient<Database>(env.SUPABASE_DEV_URL!,env.SUPABASE_DEV_SECRET_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
  const client=createClient<Database>(env.SUPABASE_DEV_URL!,env.SUPABASE_DEV_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
  const run=randomBytes(8).toString('hex'),email=`stage07-${run}-adapter@rantelio.invalid`,password=randomBytes(24).toString('base64url');
  let actor:string|undefined;
  await db.connect();
  try{
   await assertSyntheticDatabase(db);
   const created=await admin.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{rantelio_stage_0_7_synthetic:true}});expect(created.error).toBeNull();actor=created.data.user!.id;
   expect((await client.auth.signInWithPassword({email,password})).error).toBeNull();
   const date=(await db.query("select to_char(d,'YYYY-MM-DD') search_day from generate_series(current_date+8,current_date+14,interval '1 day') d where extract(dow from d)=1")).rows[0].search_day;
   const search=await client.rpc('search_available_appointments',{filters:{dateFrom:date,dateTo:date,serviceId:input.serviceId,limit:1}});
   const offer=(search.data as {offers:{startsAt:string;priceCents:number;staffId:string}[]}).offers[0]!;expect(offer).toBeDefined();
   const payload={...input,startsAt:new Date(offer.startsAt).toISOString(),staffId:offer.staffId,expectedPriceCents:offer.priceCents,idempotencyKey:`${run}-create`};
   const first=await createBooking(client,payload);expect(first.status).toBe('confirmed');
   expect(await createBooking(client,{...payload,startsAt:offer.startsAt})).toEqual(first);
   const moved=await rescheduleBooking(client,{id:first.id,expectedVersion:1,startsAt:new Date(first.startsAt).toISOString(),expectedPriceCents:first.priceCents,idempotencyKey:`${run}-move`});expect(moved.version).toBe(2);
   const cancelled=await cancelBooking(client,{id:first.id,expectedVersion:2,idempotencyKey:`${run}-cancel`});expect(cancelled.status).toBe('cancelled');
   const actual=await db.query('select status,version,created_by from public.appointments where id=$1',[first.id]);expect(actual.rows[0]).toMatchObject({status:'cancelled',version:3,created_by:actor});
   expect((await db.query('select count(*)::integer n from public.appointment_events where appointment_id=$1',[first.id])).rows[0].n).toBe(3);
  }finally{
   if(actor){
    await db.query('begin');
    try{
     await db.query('alter table public.appointments disable trigger appointment_guard');await db.query('alter table public.appointment_events disable trigger append_only_events');await db.query('alter table private.booking_requests disable trigger append_only_requests');
     for(const table of ['private.notification_outbox','private.booking_requests','public.appointment_events'])await db.query(`delete from ${table} where appointment_id in(select id from public.appointments where created_by=$1)`,[actor]);
     await db.query('delete from public.appointments where created_by=$1',[actor]);
     await db.query('alter table public.appointments enable trigger appointment_guard');await db.query('alter table public.appointment_events enable trigger append_only_events');await db.query('alter table private.booking_requests enable trigger append_only_requests');await db.query('commit');
    }catch{await db.query('rollback');expect.fail('Owned synthetic booking cleanup failed; records retained for inspection');}
    const user=(await admin.auth.admin.getUserById(actor)).data.user;expect(user?.email).toBe(email);expect(user?.app_metadata.rantelio_stage_0_7_synthetic).toBe(true);expect((await admin.auth.admin.deleteUser(actor)).error).toBeNull();
   }
   await db.end();
  }
 },45000);
}
