/** Existing installed canonical booking tests; DML on invocation-owned fixtures is always rolled back. No DDL. */
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import type pg from 'pg';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Database,ScheduleTarget} from '../packages/contracts/src/index.ts';
export async function verifyInstalledCanonical({db,sdk,actor,business,location,staff,service,targets,check}:{db:pg.Client;sdk:SupabaseClient<Database>;actor:string;business:string;location:string;staff:string[];service:string;targets:ScheduleTarget[];check:(condition:unknown,label:string)=>void}){
 const session=(await sdk.auth.getSession()).data.session;assert.ok(session);const claims=JSON.parse(Buffer.from(session.access_token.split('.')[1]!,'base64url').toString());assert.equal(claims.sub,actor);
 const original=await sdk.rpc('get_operational_workspace',{business});assert.equal(original.error,null);
 await db.query('begin');
 try{
 const publish=await db.query("update public.businesses set status='published' where id=$1 and created_by=$2 and name like 'Fictional D022 installed %'",[business,actor]);assert.equal(publish.rowCount,1);
 await db.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:actor,role:'authenticated',session_id:claims.session_id})]);await db.query('set local role authenticated');
 const batch=async(input:unknown)=>(await db.query('select public.save_onboarding_schedules($1,$2,$3,$4) data',[business,actor,randomUUID(),JSON.stringify(input)])).rows[0].data;
 const workspace=async()=>(await db.query('select public.get_operational_workspace($1) data',[business])).rows[0].data;
 const rejected=async(query:string,args:unknown[],reason:string)=>{await db.query('savepoint denial');let message='';try{await db.query(query,args);}catch(error){message=(error as Error).message;}await db.query('rollback to savepoint denial');assert.equal(message,reason);};
 const date=(await db.query("select (date_trunc('week',now() at time zone 'Europe/Nicosia')::date+7)::text value")).rows[0].value;
 const filters={businessId:business,locationId:location,serviceId:service,dateFrom:date,dateTo:date,limit:50};
 const search=async(provider:string,day=date)=>(await db.query('select public.search_available_appointments($1) data',[{...filters,staffId:provider,dateFrom:day,dateTo:day}])).rows[0].data.offers as {localStart:string;startsAt:string;priceCents:number}[];
 const offers=await search(staff[1]!);check(offers.some(o=>o.localStart.slice(11,16)>='17:00')&&offers.some(o=>o.localStart.slice(11,16)<'09:00'),'Canonical public search includes owner-approved early/late availability');
 check(offers.every(o=>o.localStart.slice(11,16)<'11:30'||o.localStart.slice(11,16)>='13:05'),'Extended availability preserves the break and service buffers');
 const maria=await search(staff[0]!),kostas=await search(staff[2]!);check(maria.length>0&&maria.every(o=>o.localStart.slice(11,16)<'17:00')&&kostas.length>0&&kostas.every(o=>o.localStart.slice(11,16)>='10:00'&&o.localStart.slice(11,16)<'16:00'),'Other professionals remain limited to their own unapproved schedules');
 const sunday=(await db.query("select ($1::date-1)::text value",[date])).rows[0].value;
 check((await search(staff[1]!,sunday)).length>0&&(await search(staff[0]!,sunday)).length===0,'Approved normally closed Sunday is provider-specific');
 const days=(await db.query('select public.get_availability_days($1) data',[{businessId:business,locationId:location,serviceId:service,staffId:staff[1],dateFrom:sunday,dateTo:sunday}])).rows[0].data;
 check(days.days[0].state==='available','Calendar classification agrees with the canonical offer engine on the approved closed day');
 const late=offers.find(o=>o.localStart.slice(11,16)>='17:00')!;
 const booking=(await db.query('select public.create_booking($1) data',[{serviceId:service,locationId:location,staffId:staff[1],startsAt:late.startsAt,expectedPriceCents:late.priceCents,idempotencyKey:randomUUID(),expectedActorId:actor}])).rows[0].data;
 check(Boolean(booking.id),'Canonical booking accepts an approved extended slot');
 await rejected('select public.save_onboarding_schedules($1,$2,$3,$4)',[business,actor,randomUUID(),JSON.stringify([{...targets[2],extendedHours:'revoke'}])],'RESERVATION_CONFLICT');check(true,'Revocation cannot invalidate a confirmed extended appointment');
 check(!(await search(staff[1]!)).some(o=>o.startsAt===late.startsAt),'Confirmed appointment occupancy remains protected');
 await db.query('select public.cancel_booking($1)',[{id:booking.id,expectedVersion:booking.version,expectedActorId:actor,idempotencyKey:randomUUID()}]);
 await batch([{...targets[2],extendedHours:'schedule-only'}]);check((await search(staff[1]!)).every(o=>o.localStart.slice(11,16)>='09:00'&&o.localStart.slice(11,16)<'17:00'),'Schedule-only approval persists extended hours without opening extended customer bookings');
 await batch([{...targets[2],extendedHours:'bookable'}]);
 await db.query('select public.save_operational_exception($1,null,$2)',[business,{kind:'location',targetId:location,startsLocal:date+'T00:00',endsLocal:date+'T23:59',startOffset:null,endOffset:null,reason:'Fictional closure'}]);
 check((await search(staff[1]!)).length===0,'Explicit business closure still blocks approved extended hours');
 const closure=(await workspace()).closures[0].id;await db.query("select public.remove_operational_exception($1,$2,'location')",[business,closure]);
 await db.query('select public.save_operational_exception($1,null,$2)',[business,{kind:'staff',targetId:staff[1],startsLocal:date+'T00:00',endsLocal:date+'T23:59',startOffset:null,endOffset:null,reason:'Fictional leave'}]);
 check((await search(staff[1]!)).length===0,'Staff leave still blocks all extended availability');
 await batch([{...targets[2],extendedHours:'revoke'}]);check((await search(staff[1]!,sunday)).length===0,'Owner revocation closes extended availability without erasing the entered schedule');
 }finally{await db.query('rollback');}
 const restored=await sdk.rpc('get_operational_workspace',{business});assert.equal(restored.error,null);assert.deepEqual(restored.data,original.data);check(true,'Canonical booking/closure/leave probes use installed functions and roll back all fixture publication and bookings');
}
