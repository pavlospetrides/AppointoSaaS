import type {SupabaseClient} from '@supabase/supabase-js';
import type {z} from 'zod';
import type {Database,NotificationCommand} from '@rantelio/contracts';
import {notificationCommandSchema,notificationPageSchema,notificationResolvedSchema,notificationAcceptedSchema} from '@rantelio/contracts';
export const notificationResults={inbox:notificationPageSchema,resolve:notificationResolvedSchema,read:notificationAcceptedSchema,readAll:notificationAcceptedSchema,registerDevice:notificationAcceptedSchema,removeDevice:notificationAcceptedSchema};
export type NotificationResult<O extends NotificationCommand['operation']>=z.infer<(typeof notificationResults)[O]>;
export type NotificationTransport=<Q extends NotificationCommand>(query:Q,signal?:AbortSignal)=>Promise<NotificationResult<Q['operation']>>;
export async function notificationRequest<Q extends NotificationCommand>(client:SupabaseClient<Database>,query:Q,signal?:AbortSignal):Promise<NotificationResult<Q['operation']>>{
 const payload=notificationCommandSchema.parse(query);let req=client.rpc('notification_center',{payload});if(signal)req=req.abortSignal(signal);
 const result=await req;if(result.error)throw Error('NOTIFICATION_UNAVAILABLE');return notificationResults[payload.operation].parse(result.data) as NotificationResult<Q['operation']>;
}
/** Route generated only after actor-bound resolve; neither provider data nor stored inbox supplies URLs. */
export function notificationPath(resolved:NotificationResult<'resolve'>){return resolved.businessId?`/dashboard/${resolved.businessId}/calendar?appointment=${resolved.appointmentId}`:`/appointment/${resolved.appointmentId}`;}
