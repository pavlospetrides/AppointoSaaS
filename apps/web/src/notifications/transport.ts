import type {NotificationCommand} from '@rantelio/contracts';
import {notificationResults} from '@rantelio/api-client';
import type {NotificationResult,NotificationTransport} from '@rantelio/api-client';
export const notificationTransport:NotificationTransport=async<Q extends NotificationCommand>(query:Q,signal?:AbortSignal):Promise<NotificationResult<Q['operation']>>=>{const r=await fetch('/api/notifications',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(query),cache:'no-store',signal});if(!r.ok)throw Error('NOTIFICATION_UNAVAILABLE');return notificationResults[query.operation].parse((await r.json()).data) as NotificationResult<Q['operation']>;};
