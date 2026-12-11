import {createNotificationHandler} from './handler.ts';
const names=['RANTELIO_APP_ENV','SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','NOTIFICATION_EMAIL_ENABLED','NOTIFICATION_PUSH_ENABLED','RESEND_API_KEY','NOTIFICATION_EMAIL_FROM','EXPO_ACCESS_TOKEN'];
const env=Object.fromEntries(names.map(name=>[name,Deno.env.get(name)]));
try{const key=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')??'{}').default;if(typeof key==='string')env.SUPABASE_SERVICE_ROLE_KEY=key;}catch{/* Legacy injected service-role key remains supported. */}
Deno.serve(createNotificationHandler(env));
