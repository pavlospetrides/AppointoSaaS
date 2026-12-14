import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {developmentCredentials,validateDatabaseUrl} from './db-cloud.ts';
import pg from 'pg';
export const onboardingProject='pdraombytacqqseueuvf';
export const onboardingMigration='20261213220000_professional_onboarding.sql';
export const onboardingChecksum='2b7a109e468a2c0b408778ea183ee4b17b2edd032407b41201af9453107eb56b';
export const hostedEnv=developmentCredentials();
assert.equal(hostedEnv.SUPABASE_DEV_URL,`https://${onboardingProject}.supabase.co`);
export const hostedConnection={connectionString:validateDatabaseUrl(hostedEnv.SUPABASE_DEV_DATABASE_URL!,onboardingProject),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')},statement_timeout:30000,connectionTimeoutMillis:15000};
export const hostedDb=()=>new pg.Client(hostedConnection);
export async function protectedSnapshot(db:pg.Client){
 const tables=(await db.query<{name:string}>(`select n.nspname||'.'||c.relname as name from pg_class c join pg_namespace n on n.oid=c.relnamespace where c.relkind='r' and
 ((n.nspname in ('public','private') and c.relname not in ('notification_invocations','onboarding_operation_receipts')) or (n.nspname='auth' and c.relname in ('users','sessions','identities')) or (n.nspname='storage' and c.relname in ('buckets','objects'))) order by 1`)).rows;
 const result:Record<string,{count:number;hash:string}>={};
 for(const {name}of tables){assert.match(name,/^[a-z_]+\.[a-z_]+$/);result[name]=(await db.query(`select count(*)::integer count,md5(coalesce(string_agg(to_jsonb(t)::text,'' order by to_jsonb(t)::text),'')) hash from ${name} t`)).rows[0];}
 return result;
}
export async function canonicalSnapshot(db:pg.Client){return (await db.query<{signature:string;hash:string}>(`select p.oid::regprocedure::text as signature,md5(pg_get_functiondef(p.oid)) as hash from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and p.proname=any($1) order by 1`,[['begin_business_onboarding','begin_onboarding','get_owner_business','save_business_profile','get_operational_workspace','save_operational_service','save_operational_staff','replace_weekly_hours','save_operational_exception','remove_operational_exception','save_booking_settings','request_business_publication','profile_ready','booking_inventory','availability_working_windows','validate_booking_reservations','verified_actor','has_business_role']])).rows;}
