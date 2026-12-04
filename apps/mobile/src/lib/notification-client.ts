import {notificationRequest} from '@rantelio/api-client';
import type {NotificationTransport} from '@rantelio/api-client';
import {authClient} from './auth-client';
export const notificationTransport:NotificationTransport=(q,signal)=>{if(!authClient)throw Error('NOTIFICATION_UNAVAILABLE');return notificationRequest(authClient,q,signal);};
