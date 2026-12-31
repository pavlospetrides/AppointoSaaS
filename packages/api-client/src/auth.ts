import {validatePublicTarget,requireTarget} from './deployment.ts';
import { authAccessSchema } from '@rantelio/contracts';
import type { AuthAccess,Database } from '@rantelio/contracts';
import type { SupabaseClient } from '@supabase/supabase-js';

export function authNextPath(value:unknown, fallback = '/account'):string {
      if(value==='/assistant'||value==='/notifications'||value==='/business-hub')return value;
  if (typeof value !== 'string' || value.length>2048 || value.includes('\\') || value.split('/').includes('..') || Array.from(value).some(char=>char.charCodeAt(0) <= 32)) return fallback;
  if(typeof value==='string'&&/^\/workspace\/[a-f0-9-]{36}(?:\/(?:calendar|team|more|preview|access|insights|customers|reviews|notifications|book|appointment\/[a-f0-9-]{36}|professional\/(?:new|[a-f0-9-]{36})|edit\/(?:profile|location|services|schedules|settings|photos)))?(?:\?appointmentId=[a-f0-9-]{36})?$/.test(value))return value;
  if(value.includes('%')){
    const [path,query]=value.split('?');
    if(!/^\/(?:book\/[a-z0-9-]+|booking\/[a-z0-9-]+\/(?:service|staff|time|review))$/.test(path??'')||!query||value.includes('#'))return fallback;
    const params=new URLSearchParams(query);
    if([...params].some(([key,entry])=>!['locationId','serviceId','staffId','date','startsAt'].includes(key)||!/^[a-zA-Z0-9:.-]+$/.test(entry)))return fallback;
  }
  return /^\/(?:account|favorites|settings|support|privacy|onboarding|dashboard|admin|invitations\/accept|book\/[a-z0-9-]+|booking\/[a-z0-9-]+\/(?:service|staff|time|review)|appointments|appointment\/[a-f0-9-]+)(?:[/?#]|$)/.test(value) && !value.startsWith('//') ? value : fallback;
}

/** Durable UX intent only. Business privileges always come from get_my_access. */
export function registrationMetadata(accountType:unknown,displayName:unknown,locale:unknown) {
  if((accountType!=='customer'&&accountType!=='professional')||typeof displayName!=='string'||displayName.trim().length<1||displayName.trim().length>100||(locale!=='en'&&locale!=='el'))throw Error('authInvalid');
  return {display_name:displayName.trim(),locale,onboarding_intent:accountType};
}
type OwnerSetup={id:string;status:'draft'|'pending'|'published'|'suspended'};
export type PostAuthDestinationInput={access:AuthAccess|null;expectedActorId:string;professionalIntent?:boolean;ownerBusinesses?:OwnerSetup[];next?:unknown;recovery?:boolean;mode?:string|null};
export function resolvePostAuthDestination({access,expectedActorId,professionalIntent=false,ownerBusinesses=[],next,recovery=false,mode}:PostAuthDestinationInput):string {
  if(recovery)return '/auth/update-password';
  if(!access)throw Error('authNetwork');
  if(access.profile.id!==expectedActorId)throw Error('authSessionExpired');
  // An intentional booking/invitation/other supported deep link wins. A default
  // account destination is not an explicit customer-mode switch during sign-in.
  const explicit=authNextPath(next,'');
  if(explicit&&explicit!=='/account')return explicit;
  if(mode==='customer')return '/';
  if(mode==='business'&&!access.memberships.length)return '/business-hub';
  if(access.memberships.length>1)return '/business-hub';
  const membership=access.memberships[0];
  if(membership){
    if(membership.role!=='owner')return '/business-hub';
    const business=ownerBusinesses.find(item=>item.id===membership.businessId);
    if(!business)throw Error('authNetwork');
    return business.status==='draft'?`/onboarding?businessId=${business.id}`:'/business-hub';
  }
  return professionalIntent?'/onboarding':'/';
}

/** Fresh verified identity + authoritative access; never resolve from cached context. */
export async function getPostAuthDestination(client:SupabaseClient<Database>,options:{expectedActorId?:string;next?:unknown;recovery?:boolean;mode?:string|null}={}):Promise<string>{
  const {data:{user},error}=await client.auth.getUser();
  if(error)throw Error(authFailure(error)==='authNetwork'?'authNetwork':'authSessionExpired');
  if(!user?.email_confirmed_at||(options.expectedActorId&&user.id!==options.expectedActorId))throw Error('authSessionExpired');
  if(options.recovery)return '/auth/update-password';
  const result=await client.rpc('get_my_access');const parsed=authAccessSchema.safeParse(result.data);
  if(result.error||!parsed.success)throw Error('authNetwork');
  if(parsed.data.profile.id!==user.id)throw Error('authSessionExpired');
  const ownerBusinesses:OwnerSetup[]=[];
  const explicit=authNextPath(options.next,'');
  if(options.mode!=='customer'&&(!explicit||explicit==='/account')&&parsed.data.memberships.length===1&&parsed.data.memberships[0]?.role==='owner'){
    const businessId=parsed.data.memberships[0].businessId;
    const saved=await client.rpc('get_owner_business',{business:businessId});
    const business=saved.data as unknown as Partial<OwnerSetup>|null;
    if(saved.error||business?.id!==businessId||!['draft','pending','published','suspended'].includes(business.status??''))throw Error('authNetwork');
    ownerBusinesses.push({id:businessId,status:business.status!});
  }
  // A logout/account switch while fetching memberships or the owner draft must
  // not route the new session using the previous actor's response.
  const latest=await client.auth.getUser();
  if(latest.error)throw Error(authFailure(latest.error)==='authNetwork'?'authNetwork':'authSessionExpired');
  if(latest.data.user?.id!==user.id||!latest.data.user.email_confirmed_at)throw Error('authSessionExpired');
  return resolvePostAuthDestination({access:parsed.data,expectedActorId:user.id,professionalIntent:latest.data.user.user_metadata?.onboarding_intent==='professional',ownerBusinesses,next:options.next,mode:options.mode});
}
export function authFailure(error:{ code?:string; status?:number } | null):'authInvalid' | 'authRateLimited' | 'authNetwork' | 'authForbidden' {
  if (error?.status === 429 || error?.code?.includes('rate_limit')) return 'authRateLimited';
  if (error?.status === 403 || error?.code === '42501') return 'authForbidden';
  if (!error?.status || error.status >= 500) return 'authNetwork';
  return 'authInvalid';
}
export function parseAuthCallback(value:string, expected = ['rantelio-dev://auth/callback','http://localhost:3000/auth/callback','http://localhost:8081/auth/callback','http://127.0.0.1:3000/auth/callback','http://127.0.0.1:8081/auth/callback']):{ tokenHash?:string; type:'signup' | 'recovery'; code?:string } | null {
  let url:URL;
  try { url = new URL(value); } catch { return null; }
  if (!expected.some(base=>{ const match = new URL(base); return match.protocol === url.protocol && match.host === url.host && match.pathname === url.pathname; })) return null;
  const hash = new URLSearchParams(url.hash.slice(1));
  const tokenHash = hash.get('token_hash'); const code = url.searchParams.get('code');
  const type = hash.get('type') ?? url.searchParams.get('type');
  if (tokenHash && /^[A-Za-z0-9_-]{20,256}$/.test(tokenHash) && (type === 'signup' || type === 'recovery')) return { tokenHash,type };
  if (code && /^[A-Za-z0-9_-]{10,256}$/.test(code)) return { code,type:type === 'recovery' ? 'recovery':'signup' };
  return null;
}
export const developmentAuthUrl = 'https://pdraombytacqqseueuvf.supabase.co';
export function publicAuthConfig(url:string | undefined,key:string | undefined,environment:unknown='development'):{ url:string; key:string } | null {
  if (!url || !validatePublicTarget(environment,url) || !key || key.startsWith('sb_secret_')) return null;
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return { url,key };
  try { if (typeof globalThis.atob === 'function' && JSON.parse(globalThis.atob(key.split('.')[1] ?? '')).role === 'anon' && JSON.parse(globalThis.atob(key.split('.')[1] ?? '')).ref === requireTarget(environment).projectRef) return { url,key }; } catch { /* Invalid public configuration stays closed. */ }
  return null;
}
