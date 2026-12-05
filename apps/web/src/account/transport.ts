import type {AccountTransport,AccountResult} from '@rantelio/api-client';
import type {AccountCommand} from '@rantelio/contracts';
import {accountResults} from '@rantelio/api-client';
export const accountTransport:AccountTransport=async<Q extends AccountCommand>(query:Q,signal?:AbortSignal):Promise<AccountResult<Q['operation']>>=>{
 const r=await fetch('/api/customer-account',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',signal,body:JSON.stringify(query)});
 const body=await r.json();if(!r.ok)throw Error(body.error==='RATE_LIMITED'?'RATE_LIMITED':'ACCOUNT_UNAVAILABLE');return accountResults[query.operation].parse(body.data) as AccountResult<Q['operation']>;
};
