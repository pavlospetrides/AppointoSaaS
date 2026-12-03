/** Real protected status transitions against synthetic invocation-owned fixtures. */
import assert from 'node:assert/strict';
import type {BookingConfirmation,ManagementIntent,ManagementRecovery} from '../packages/contracts/src/index.ts';
import type {CalendarAcceptanceContext} from './business-calendar-cloud.ts';
export async function testManagementStatuses(c:CalendarAcceptanceContext,submit:(intent:ManagementIntent)=>Promise<BookingConfirmation>){
 const {db,owner,customer,staff,business,location,service,provider,run,check}=c;
 const person=await owner.client.rpc('save_operational_staff',{business,staff_member:null,definition:{publicName:'Fictional Stage09 second provider',active:true,locationIds:[location],serviceIds:[service],userId:null}});assert.ok(person.data&&!person.error);const other=person.data as string;
 const week=Array.from({length:7},(_,weekday)=>({weekday,start:'00:00',end:'24:00'}));assert.ok(!(await owner.client.rpc('replace_weekly_hours',{business,location,staff_member:other,intervals:week})).error);
 assert.ok(!(await owner.client.rpc('save_booking_settings',{business,settings:{leadMinutes:0,horizonDays:60,cancellationCutoffMinutes:1440,slotStepMinutes:5}})).error);
 assert.ok(!(await owner.client.rpc('save_operational_service',{business,service,definition:{name:'Fictional Stage09 haircut',description:'Synthetic status timing fixture',categoryId:'20000000-0000-4000-8000-000000000001',priceCents:1900,durationMinutes:5,bufferBeforeMinutes:0,bufferAfterMinutes:30,active:true,locationIds:[location],staffIds:[provider,other]}})).error);
 const anchor=(await db.query('select to_timestamp(floor(extract(epoch from clock_timestamp())/300)*300) anchor')).rows[0].anchor as Date;
 const at=(minutes:number)=>new Date(anchor.getTime()+minutes*60000).toISOString();
 const insert=`insert into public.appointments(business_id,location_id,service_id,staff_id,customer_user_id,source,starts_at,ends_at,occupied_from,occupied_until,price_cents_snapshot,duration_minutes_snapshot,buffer_before_minutes_snapshot,buffer_after_minutes_snapshot,service_name_snapshot,policy_snapshot,created_by)
 values($1,$2,$3,$4,$5,'web',$6::timestamptz,$6::timestamptz+interval '5 minutes',$6::timestamptz,$6::timestamptz+interval '35 minutes',1900,5,0,30,'Fictional timed status fixture','{"leadMinutes":0,"horizonDays":60,"slotStepMinutes":5,"cancellationCutoffMinutes":1440,"policyVersion":1}',$7) returning id`;
 const completed=(await db.query(insert,[business,location,service,provider,customer.id,at(-5),owner.id])).rows[0].id as string;
 const noShow=(await db.query(insert,[business,location,service,other,customer.id,at(-5),owner.id])).rows[0].id as string;
 const finish=await submit({operation:'status',payload:{id:completed,expectedVersion:1,status:'completed',idempotencyKey:`${run}-management-complete`}});
 check(finish.status==='completed'&&(await db.query('select occupied_until>clock_timestamp() occupied from public.appointments where id=$1',[completed])).rows[0].occupied,'Management completion at service end preserves remaining cleanup');
 const recovery=await customer.client.rpc('reconcile_booking_recovery',{payload:{mode:'inspect',identity:null,expectedActorId:customer.id}});assert.ok(!recovery.error);const token=(recovery.data as {token:string|null}).token;
 const booking=(providerId:string,minutes:number,key:string)=>({serviceId:service,locationId:location,staffId:providerId,startsAt:at(minutes),expectedPriceCents:1900,idempotencyKey:`${run}-${key}`,expectedActorId:customer.id,expectedRecoveryToken:token});
 check((await customer.client.rpc('create_booking',{payload:booking(provider,5,'cleanup-conflict')})).error?.message==='SLOT_TAKEN','Actual customer mutation cannot consume completed cleanup');
 const adjacent=await customer.client.rpc('create_booking',{payload:booking(provider,30,'cleanup-adjacent')});check(!adjacent.error,'Exact completed occupied boundary remains bookable');
 const absent=await submit({operation:'status',payload:{id:noShow,expectedVersion:1,status:'no_show',idempotencyKey:`${run}-management-no-show`}});check(absent.status==='no_show','Authorized no-show status commits after start');
 check(!(await customer.client.rpc('create_booking',{payload:booking(other,5,'no-show-released')})).error,'No-show immediately releases occupied interval to actual customer booking');
 const current=await owner.client.rpc('inspect_management_recovery',{business,expected_actor:owner.id});assert.ok(!current.error);const managementToken=(current.data as ManagementRecovery).token;
 const future=(adjacent.data as BookingConfirmation);
 check((await owner.client.rpc('update_booking_status',{payload:{id:future.id,expectedVersion:1,status:'completed',idempotencyKey:`run-${run}-premature-complete`,expectedRecoveryToken:managementToken}})).error?.message==='INVALID_STATUS_TRANSITION','Premature completion denied by SQL');
 check((await owner.client.rpc('update_booking_status',{payload:{id:future.id,expectedVersion:1,status:'no_show',idempotencyKey:`run-${run}-premature-no-show`,expectedRecoveryToken:managementToken}})).error?.message==='INVALID_STATUS_TRANSITION','Premature no-show denied by SQL');
 check((await staff.client.rpc('update_booking_status',{payload:{id:future.id,expectedVersion:1,status:'completed',idempotencyKey:`run-${run}-staff-status`}})).error?.message==='FORBIDDEN','Staff status management denied independently of UI');
 check((await owner.client.rpc('update_booking_status',{payload:{id:completed,expectedVersion:2,status:'no_show',idempotencyKey:`run-${run}-terminal-status`,expectedRecoveryToken:managementToken}})).error?.message==='INVALID_STATUS_TRANSITION','Completed appointment cannot become no-show');
 check((await customer.client.rpc('cancel_booking',{payload:{id:future.id,expectedVersion:1,idempotencyKey:`run-${run}-customer-cutoff`,expectedRecoveryToken:token}})).error?.message==='CANCELLATION_NOT_ALLOWED','Near-start customer cancellation respects stored cutoff');
 const cancelled=await submit({operation:'cancel',payload:{id:future.id,expectedVersion:1,idempotencyKey:`${run}-management-cutoff-bypass`}});check(cancelled.status==='cancelled','Owner cancellation bypasses customer cutoff while before start');
 const different=await owner.client.rpc('search_management_availability',{business,expected_actor:owner.id,appointment:completed,expected_version:2,filters:{dateFrom:at(0).slice(0,10),dateTo:at(0).slice(0,10)}});check(different.error?.message==='INVALID_STATUS_TRANSITION','Terminal appointment cannot request replacement availability');
}
