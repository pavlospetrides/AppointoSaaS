export function contentSecurityPolicy(nonce:string,development:boolean):string{
 if(!/^[A-Za-z0-9+/=]{16,128}$/.test(nonce))throw Error('INVALID_NONCE');
 return ["default-src 'self'",`script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development?" 'unsafe-eval'":''}`,
 // React style attributes and existing responsive components require inline styles.
 // Script execution remains nonce-bound; this exception permits CSS only.
 "style-src 'self' 'unsafe-inline'","img-src 'self' blob: data:","font-src 'self' data:",
 "connect-src 'self' https://pdraombytacqqseueuvf.supabase.co wss://pdraombytacqqseueuvf.supabase.co",
 "object-src 'none'","base-uri 'none'","frame-ancestors 'none'","form-action 'self'","worker-src 'self' blob:","manifest-src 'self'"].join('; ');
}
