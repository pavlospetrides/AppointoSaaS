/** Rollback-only synthetic calendar query measurement on the pinned cloud DB. */
import {readFileSync,writeFileSync} from 'node:fs';
import pg from 'pg';
import {developmentCredentials,validateDatabaseUrl,requirePinnedTarget,assertSyntheticDatabase} from './db-cloud.ts';
const target=JSON.parse(readFileSync('supabase/development.json','utf8'));requirePinnedTarget(target);
const credentials=developmentCredentials();if(credentials.SUPABASE_DEV_URL!==`https://${target.projectRef}.supabase.co`)throw Error('Pinned endpoint required');
const db=new pg.Client({connectionString:validateDatabaseUrl(credentials.SUPABASE_DEV_DATABASE_URL!,target.projectRef),ssl:{rejectUnauthorized:true,ca:readFileSync('supabase/certs/supabase-root-2021.crt','utf8')},statement_timeout:60000});await db.connect();
try{
 await assertSyntheticDatabase(db);await db.query('begin');
 await db.query(readFileSync('supabase/tests/availability.plan.sql','utf8'));
 await db.query(`insert into public.appointments(business_id,location_id,service_id,staff_id,customer_user_id,source,starts_at,ends_at,occupied_from,occupied_until,price_cents_snapshot,duration_minutes_snapshot,buffer_before_minutes_snapshot,buffer_after_minutes_snapshot,service_name_snapshot,policy_snapshot,created_by)
 select '30000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001',s.id,'10000000-0000-4000-8000-000000000003','web',v.starts,v.starts+interval '30 minutes',v.starts-interval '15 minutes',v.starts+interval '45 minutes',1500,30,15,15,'Fictional scale service','{"leadMinutes":0,"horizonDays":60,"slotStepMinutes":15,"cancellationCutoffMinutes":1440,"policyVersion":0}','10000000-0000-4000-8000-000000000003'
 from scale_staff s cross join generate_series(-25,24) days cross join generate_series(0,1) slot cross join lateral (select (current_date+days)::timestamp at time zone 'UTC'+make_interval(hours=>10+slot*2) starts) v`);
 await db.query('analyze public.appointments');
 const core=await db.query(`explain (analyze,buffers,format json) select a.id,a.starts_at,s.public_name,p.display_name,l.address from public.appointments a join public.staff s on s.business_id=a.business_id and s.id=a.staff_id join public.locations l on l.business_id=a.business_id and l.id=a.location_id left join public.profiles p on p.id=a.customer_user_id where a.business_id='30000000-0000-4000-8000-000000000001' and a.starts_at>=current_date::timestamp at time zone 'Europe/Nicosia'-interval '960 minutes' and a.starts_at<(current_date+7)::timestamp at time zone 'Europe/Nicosia'+interval '240 minutes' and a.occupied_from<(current_date+7)::timestamp at time zone 'Europe/Nicosia' and a.occupied_until>current_date::timestamp at time zone 'Europe/Nicosia' order by a.starts_at,a.id limit 100`);
 await db.query(`select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}',true)`);await db.query('set local role authenticated');
 const timings=[];for(let i=0;i<3;i++){const value=await db.query(`explain (analyze,buffers,format json) select public.get_business_calendar(jsonb_build_object('businessId','30000000-0000-4000-8000-000000000001','expectedActorId','10000000-0000-4000-8000-000000000001','dateFrom',current_date,'dateTo',current_date+6,'limit',100))`);timings.push(value.rows[0]['QUERY PLAN'][0]['Execution Time']);}
 const evidence={syntheticAppointments:10000,syntheticProviders:100,localDates:7,pageSize:100,corePlan:core.rows[0]['QUERY PLAN'],protectedReadMs:timings,scope:'Synthetic development measurement; not production capacity'};
 writeFileSync('.tools/stage09-calendar-plan.json',JSON.stringify(evidence,null,2));console.log(JSON.stringify({syntheticAppointments:10000,syntheticProviders:100,coreExecutionMs:evidence.corePlan[0]['Execution Time'],protectedReadMs:timings,rolledBack:true}));
}finally{await db.query('rollback');await db.end();}
