import {bookingConfirmationSchema} from '@rantelio/contracts';
import type {BookingConfirmation} from '@rantelio/contracts';
import type {IntentStorage} from './customer-booking';
const offered=new Set<string>(),claimed=new Set<string>();
const identity=(actor:string,id:string)=>`${actor}:${id}`;
/** Called only by the successful new-booking path, never by URL/query state. */
export function offerBookingPrint(actor:string|null,result:BookingConfirmation){
 const record=bookingConfirmationSchema.parse(result);
 if(actor&&record.status==='confirmed'&&record.version===1&&record.source!=='manual'&&!claimed.has(identity(actor,record.id)))offered.add(identity(actor,record.id));
}
/** Persist consumption before animation; failure simply leaves a static confirmation. */
export async function claimBookingPrint(storage:IntentStorage,actor:string,id:string):Promise<boolean>{
 const scope=identity(actor,id);if(!offered.delete(scope)||claimed.has(scope))return false;claimed.add(scope);
 const task=async()=>{const key=`rantelio.booking.printed.v1.${actor}.${id}`;if(await storage.getItem(key)!==null)return false;await storage.setItem(key,'1');return await storage.getItem(key)==='1';};
 try{return storage.withLock?await storage.withLock(actor,task):await task();}catch{return false;}
}
