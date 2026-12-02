import {availabilityPageSchema,bookingConfirmationSchema,bookingErrorCodeSchema,bookingInventorySchema,customerAppointmentPageSchema,publicBusinessSchema,bookingRecoveryResultSchema} from '@rantelio/contracts';
import {BookingError} from '@rantelio/api-client';
import type {BookingTransport} from '@rantelio/api-client/customer-react';
import type {IntentStorage} from '@rantelio/api-client';
export async function bookingRead(body:unknown,signal?:AbortSignal):Promise<unknown>{
 try{
  const response=await fetch('/api/customer-booking',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(body),signal});
  const result=await response.json();if(!response.ok){const code=bookingErrorCodeSchema.safeParse(result.error);throw new BookingError(code.success?code.data:'TEMPORARY_FAILURE');}return result.data;
 }catch(error){if(error instanceof BookingError)throw error;throw new BookingError('TEMPORARY_FAILURE');}
}
export const bookingTransport:BookingTransport={
 inventory:async(businessId,signal)=>{const data=await bookingRead({operation:'inventory',businessId},signal);return data===null?null:bookingInventorySchema.parse(data);},
 search:async(query,signal)=>availabilityPageSchema.parse(await bookingRead({operation:'search',query},signal)),
 rescheduleSearch:async(id,version,query,signal)=>availabilityPageSchema.parse(await bookingRead({operation:'rescheduleSearch',id,version,query},signal)),
 appointments:async(query,signal)=>customerAppointmentPageSchema.parse(await bookingRead({operation:'appointments',query},signal)),
 submit:async intent=>bookingConfirmationSchema.parse(await bookingRead({operation:'submit',intent},AbortSignal.timeout(30000))),
 recovery:async query=>bookingRecoveryResultSchema.parse(await bookingRead({operation:'recovery',query},AbortSignal.timeout(30000))),
 verifyUser:async()=>{const response=await fetch('/auth/session',{cache:'no-store'});const body=await response.json();return response.ok&&typeof body.access?.profile?.id==='string'?body.access.profile.id:null;},
};
export const readBookingBusiness=async(slug:string,signal?:AbortSignal)=>{const value=await bookingRead({operation:'profile',slug},signal);return value===null?null:publicBusinessSchema.parse(value);};
export const bookingStorage:IntentStorage={getItem:async key=>window.localStorage.getItem(key),setItem:async(key,value)=>{window.localStorage.setItem(key,value);},removeItem:async key=>{window.localStorage.removeItem(key);},withLock:async(user,task)=>{
 if(!navigator.locks)throw new BookingError('TEMPORARY_FAILURE');return navigator.locks.request(`rantelio.booking.${user}`,task);
}};
