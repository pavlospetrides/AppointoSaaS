import {requireTarget} from '@rantelio/api-client';
export function contentSecurityPolicy(nonce:string,development:boolean,environment:unknown='development'):string{
 if(!/^[A-Za-z0-9+/=]{16,128}$/.test(nonce))throw Error('INVALID_NONCE');
 let connections='';
 try{const ref=requireTarget(environment).projectRef;connections=` https://${ref}.supabase.co wss://${ref}.supabase.co`;}catch{/* Unapproved environment has no remote connection policy. */}
 return ["default-src 'self'",`script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development?" 'unsafe-eval'":''}`,
 // React style attributes and existing responsive components require inline styles.
 // Script execution remains nonce-bound; this exception permits CSS only.
 "style-src 'self' 'unsafe-inline'","img-src 'self' blob: data:","font-src 'self' data:",
 `connect-src 'self'${connections}`,
 "object-src 'none'","base-uri 'none'","frame-ancestors 'none'","form-action 'self'","worker-src 'self' blob:","manifest-src 'self'"].join('; ');
}
