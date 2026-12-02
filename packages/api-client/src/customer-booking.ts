import type {SupabaseClient} from '@supabase/supabase-js';
import {z} from 'zod';
import {availabilityQuerySchema,availabilityPageSchema,bookingInventorySchema,customerAppointmentPageSchema,customerAppointmentQuerySchema,pendingBookingIntentSchema,bookingErrorCodeSchema,bookingRecoveryQuerySchema,bookingRecoveryResultSchema} from '@rantelio/contracts';
import type {Database,CustomerAppointmentQuery,AvailabilityQuery,AvailabilityPage,AvailabilityOffer,PendingBookingIntent,BookingRecoveryQuery} from '@rantelio/contracts';
import {BookingError,createBooking,cancelBooking,rescheduleBooking} from './booking.ts';

export async function getBookingInventory(client:SupabaseClient<Database>,businessId:string,signal?:AbortSignal){
 z.uuid().parse(businessId);let request=client.rpc('get_booking_inventory',{business:businessId});if(signal)request=request.abortSignal(signal);
 const result=await request;if(result.error)throw new BookingError('TEMPORARY_FAILURE');
 return result.data===null?null:bookingInventorySchema.parse(result.data);
}
export async function getCustomerAppointments(client:SupabaseClient<Database>,query:CustomerAppointmentQuery={},signal?:AbortSignal){
 const filters=customerAppointmentQuerySchema.parse(query);let request=client.rpc('get_customer_appointments',{filters});if(signal)request=request.abortSignal(signal);
 const result=await request;if(result.error){const code=bookingErrorCodeSchema.safeParse(result.error.message);throw new BookingError(code.success?code.data:'TEMPORARY_FAILURE');}
 return customerAppointmentPageSchema.parse(result.data);
}
export async function searchRescheduleAvailability(client:SupabaseClient<Database>,id:string,version:number,query:AvailabilityQuery&{expectedActorId?:string},signal?:AbortSignal){
 z.uuid().parse(id);z.number().int().positive().parse(version);const {expectedActorId,...search}=query;const filters={...availabilityQuerySchema.parse(search),...(expectedActorId?{expectedActorId:z.uuid().parse(expectedActorId)}:{})};
 let request=client.rpc('search_reschedule_availability',{appointment:id,expected_version:version,filters});if(signal)request=request.abortSignal(signal);
 const result=await request;if(result.error){const code=bookingErrorCodeSchema.safeParse(result.error.message);throw new BookingError(code.success?code.data:'TEMPORARY_FAILURE');}
 return availabilityPageSchema.parse(result.data);
}
/** Load every page of a bounded day search. Abort propagates to every RPC. */
export async function loadAllSlots(load:(cursor:string|null)=>Promise<AvailabilityPage>):Promise<AvailabilityOffer[]>{
 const seen=new Set<string>();const offers:AvailabilityOffer[]=[];let cursor:string|null=null;
 do{const page=await load(cursor);offers.push(...page.offers);cursor=page.nextCursor;if(cursor){if(seen.has(cursor))throw new Error('AVAILABILITY_UNAVAILABLE');seen.add(cursor);}}while(cursor);
 return offers;
}
export type IntentStorage={getItem:(key:string)=>Promise<string|null>;setItem:(key:string,value:string)=>Promise<void>;removeItem:(key:string)=>Promise<void>;withLock?:<T>(user:string,task:()=>Promise<T>)=>Promise<T>};
const pendingKey=(user:string)=>`rantelio.booking.v1.${z.uuid().parse(user)}`;
export async function writePendingIntent(storage:IntentStorage,user:string,intent:PendingBookingIntent){
 await storage.setItem(pendingKey(user),JSON.stringify(pendingBookingIntentSchema.parse(intent)));
}
export async function readPendingIntent(storage:IntentStorage,user:string):Promise<PendingBookingIntent|null>{
 const record=await readBookingRecovery(storage,user);if(!record)return null;if(record.kind==='pending')return record.intent;
 throw new BookingError('IDEMPOTENCY_CONFLICT');
}
export type StoredBookingRecovery={kind:'pending';raw:string;intent:PendingBookingIntent}|{kind:'corrupt';raw:string};
/** Raw bytes stay local; never send or display a corrupt envelope. */
export async function readBookingRecovery(storage:IntentStorage,user:string):Promise<StoredBookingRecovery|null>{
 const raw=await storage.getItem(pendingKey(user));if(raw===null)return null;
 try{const parsed=pendingBookingIntentSchema.safeParse(JSON.parse(raw));if(parsed.success&&(!parsed.data.payload.expectedActorId||parsed.data.payload.expectedActorId===user))return {kind:'pending',raw,intent:parsed.data};}catch{/* Unknown identity requires a server fence before explicit local cleanup. */}
 return {kind:'corrupt',raw};
}
export async function clearBookingRecovery(storage:IntentStorage,user:string,expectedRaw:string):Promise<boolean>{
 if(await storage.getItem(pendingKey(user))!==expectedRaw)return false;await storage.removeItem(pendingKey(user));return true;
}
export async function reconcileBookingRecovery(client:SupabaseClient<Database>,input:BookingRecoveryQuery,signal?:AbortSignal){
 const payload=bookingRecoveryQuerySchema.parse(input);let request=client.rpc('reconcile_booking_recovery',{payload});if(signal)request=request.abortSignal(signal);const result=await request;
 if(result.error){const code=bookingErrorCodeSchema.safeParse(result.error.message);throw new BookingError(code.success?code.data:'TEMPORARY_FAILURE');}
 return bookingRecoveryResultSchema.parse(result.data);
}
export async function clearPendingIntent(storage:IntentStorage,user:string,expected?:PendingBookingIntent){
 if(expected){const current=await readPendingIntent(storage,user);if(JSON.stringify(current)!==JSON.stringify(expected))return;}
 await storage.removeItem(pendingKey(user));
}
/** Never modifies the key or payload, even following an abort or timeout. */
export function submitPendingIntent(client:SupabaseClient<Database>,intent:PendingBookingIntent,signal?:AbortSignal){
 switch(intent.operation){case 'create':return createBooking(client,intent.payload,signal);case 'cancel':return cancelBooking(client,intent.payload,signal);case 'reschedule':return rescheduleBooking(client,intent.payload,signal);}
}
export function formatCyprusInstant(instant:string,locale:'en'|'el'){
 return new Intl.DateTimeFormat(locale==='el'?'el-CY':'en-CY',{timeZone:'Europe/Nicosia',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',timeZoneName:'shortOffset'}).format(new Date(instant));
}
export function cyprusDate(instant=new Date().toISOString()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Nicosia',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(instant));
 const get=(type:string)=>parts.find(p=>p.type===type)?.value;return `${get('year')}-${get('month')}-${get('day')}`;
}
export function shiftLocalDate(date:string,days:number){return new Date(Date.parse(`${date}T12:00:00Z`)+days*86400000).toISOString().slice(0,10);}
export function calendarEvent(a:{id:string;startsAt:string;endsAt:string;serviceName:string;businessName:string;address:string}){
 const escape=(s:string)=>s.replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
 const instant=(s:string)=>new Date(s).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Rantelio//Appointments//EN','BEGIN:VEVENT',`UID:${z.uuid().parse(a.id)}@rantelio`,`DTSTAMP:${instant(new Date().toISOString())}`,`DTSTART:${instant(a.startsAt)}`,`DTEND:${instant(a.endsAt)}`,`SUMMARY:${escape(`${a.serviceName} · ${a.businessName}`)}`,`LOCATION:${escape(a.address)}`,'END:VEVENT','END:VCALENDAR',''].join('\r\n');
}
