import {BookingError} from '@rantelio/api-client';
import {bookingErrorCodeSchema,businessCalendarRequestSchema} from '@rantelio/contracts';
import type {BusinessCalendarRequest} from '@rantelio/contracts';
export async function calendarRequest(input:BusinessCalendarRequest,signal?:AbortSignal):Promise<unknown>{
 const parsed=businessCalendarRequestSchema.safeParse(input);if(!parsed.success)throw new BookingError('VALIDATION');
 try{
  const response=await fetch('/api/business-calendar',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify(parsed.data),signal});
  const result=await response.json();if(!response.ok){const code=bookingErrorCodeSchema.safeParse(result.error);throw new BookingError(code.success?code.data:'TEMPORARY_FAILURE');}return result.data;
 }catch(e){if(e instanceof BookingError)throw e;throw new BookingError('TEMPORARY_FAILURE');}
}
