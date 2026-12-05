import {privacyRoute} from '../../../src/privacy/server';
export const dynamic='force-dynamic';
export const POST=(request:Request)=>privacyRoute(request,true);
