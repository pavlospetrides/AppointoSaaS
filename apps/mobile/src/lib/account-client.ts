import {customerAccount} from '@rantelio/api-client';
import type {AccountTransport} from '@rantelio/api-client';
import {authClient} from './auth-client';
export const accountTransport:AccountTransport=(query,signal)=>{if(!authClient)throw Error('ACCOUNT_UNAVAILABLE');return customerAccount(authClient,query,signal);};
