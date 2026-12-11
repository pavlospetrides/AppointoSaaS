import type {Instrumentation} from 'next';
import {safeOperationalEvent,appEnvironment} from '@rantelio/api-client';
/** Deliberately omit the raw error/request/context: each can contain credentials or personal data. */
export const onRequestError:Instrumentation.onRequestError=()=>{
 let environment:'development'|'staging'|'production';
 try{environment=appEnvironment(process.env.NEXT_PUBLIC_APP_ENV??'development');}catch{return;}
 console.error(JSON.stringify(safeOperationalEvent({event:'web_request_failed',environment,requestId:crypto.randomUUID()})));
};
