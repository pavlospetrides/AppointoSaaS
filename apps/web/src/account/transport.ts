import type {AccountTransport,AccountResult} from '@rantelio/api-client';
import type {AccountCommand} from '@rantelio/contracts';
import {accountResults} from '@rantelio/api-client';
export const accountTransport:AccountTransport=async<Q extends AccountCommand>(query:Q,signal?:AbortSignal):Promise<AccountResult<Q['operation']>>=>{
 const r=await fetch('/api/customer-account',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',signal,body:JSON.stringify(query)});
 if(!r.ok)throw Error('ACCOUNT_UNAVAILABLE');const body=await r.json();return accountResults[query.operation].parse(body.data) as AccountResult<Q['operation']>;
};
