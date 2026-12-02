import { it,expect } from 'vitest';
import { searchAvailableAppointments } from './availability';
const query={dateFrom:'2026-12-07',dateTo:'2026-12-07',maxPriceCents:1500};
it('validates filters before network access',async()=>{
 await expect(searchAvailableAppointments({rpc:()=>{throw new Error('network called');}} as never,{...query,maxPriceCents:-1})).rejects.toThrow();
});
it('fails closed on transport and malformed public responses',async()=>{
 for(const response of [{data:null,error:{message:'private SQL detail'}},{data:{offers:[{}],nextCursor:null},error:null}]) await expect(searchAvailableAppointments({rpc:()=>Promise.resolve(response)} as never,query)).rejects.toThrow('AVAILABILITY_UNAVAILABLE');
});
it('uses the single SQL RPC with validated filters and supports abort',async()=>{
 const signal=new AbortController().signal;
 const client={rpc:(name:string,args:unknown)=>{expect(name).toBe('search_available_appointments');expect(args).toMatchObject({filters:{maxPriceCents:1500}});return {abortSignal:(value:AbortSignal)=>{expect(value).toBe(signal);return Promise.resolve({data:{offers:[],nextCursor:null},error:null});}};}};
 expect(await searchAvailableAppointments(client as never,query,signal)).toEqual({offers:[],nextCursor:null});
});
// Explicit hosted command only; ordinary CI never reads development credentials.
if(process.env.RANTELIO_AVAILABILITY_CLOUD==='1'){
 it('matches the actual hosted SQL public projection through the typed SDK adapter',async()=>{
  const {readFileSync}=await import('node:fs');
  const {default:pg}=await import('pg');
  const {createClient}=await import('@supabase/supabase-js');
  const {developmentCredentials,validateDatabaseUrl,assertSyntheticDatabase}=await import('../../../scripts/db-cloud');
  const env=developmentCredentials(),ref='pdraombytacqqseueuvf';
  expect(env.SUPABASE_DEV_URL).toBe(`https://${ref}.supabase.co`);
  const db=new pg.Client({connectionString:validateDatabaseUrl(env.SUPABASE_DEV_DATABASE_URL!,ref),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')}});
  await db.connect();
  try{
   await assertSyntheticDatabase(db);
   // Find the next Monday directly in SQL; no client time is authoritative.
   const dateResult=await db.query("select to_char(d,'YYYY-MM-DD') as search_day from generate_series((statement_timestamp() at time zone 'Europe/Nicosia')::date+1,(statement_timestamp() at time zone 'Europe/Nicosia')::date+7,interval '1 day') d where extract(dow from d)=1");

   const day=dateResult.rows[0].search_day;
   const filters={dateFrom:day,dateTo:day,serviceId:'50000000-0000-4000-8000-000000000001',limit:2};
   const client=createClient(env.SUPABASE_DEV_URL!,env.SUPABASE_DEV_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
   const page=await searchAvailableAppointments(client,filters);
   expect(page.offers).toHaveLength(2);expect(page.nextCursor).not.toBeNull();
   const direct=await db.query('select public.search_available_appointments($1::jsonb) page',[JSON.stringify(filters)]);
   expect(page).toEqual(direct.rows[0].page);
   const next=await searchAvailableAppointments(client,{...filters,cursor:page.nextCursor});
   expect(next.offers).toHaveLength(2);expect(next.offers[0]!.startsAt>page.offers[1]!.startsAt).toBe(true);
   const budget=await searchAvailableAppointments(client,{...filters,maxPriceCents:0});expect(budget.offers).toEqual([]);
   const hidden=await client.from('staff_time_off').select('*');expect(hidden.error).not.toBeNull();
  }finally{await db.end();}
 },30000);
}
