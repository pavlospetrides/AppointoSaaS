import {requireTarget} from '../../../packages/api-client/src/deployment.ts';
/** Existing development deployments keep their pin. Unknown/unapproved environments never fall back. */
export function edgeEndpoint(environment:string|undefined):string|null{
 try{return `https://${requireTarget(environment??'development').projectRef}.supabase.co`;}catch{return null;}
}
