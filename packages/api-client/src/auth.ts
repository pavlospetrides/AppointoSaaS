import {validatePublicTarget,requireTarget} from './deployment.ts';
export function authNextPath(value:unknown, fallback = '/account'):string {
    if(value==='/assistant'||value==='/notifications')return value;
  if (typeof value !== 'string' || value.length>2048 || value.includes('\\') || value.split('/').includes('..') || Array.from(value).some(char=>char.charCodeAt(0) <= 32)) return fallback;
  if(value.includes('%')){
    const [path,query]=value.split('?');
    if(!/^\/(?:book\/[a-z0-9-]+|booking\/[a-z0-9-]+\/(?:service|staff|time|review))$/.test(path??'')||!query||value.includes('#'))return fallback;
    const params=new URLSearchParams(query);
    if([...params].some(([key,entry])=>!['locationId','serviceId','staffId','date','startsAt'].includes(key)||!/^[a-zA-Z0-9:.-]+$/.test(entry)))return fallback;
  }
  return /^\/(?:account|favorites|settings|support|privacy|onboarding|dashboard|admin|invitations\/accept|book\/[a-z0-9-]+|booking\/[a-z0-9-]+\/(?:service|staff|time|review)|appointments|appointment\/[a-f0-9-]+)(?:[/?#]|$)/.test(value) && !value.startsWith('//') ? value : fallback;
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
  if (!validatePublicTarget(environment,url) || !url || !key || key.startsWith('sb_secret_')) return null;
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return { url,key };
  try { if (typeof globalThis.atob === 'function') { const payload=JSON.parse(globalThis.atob((key.split('.')[1] ?? '').replace(/-/g,'+').replace(/_/g,'/'))); if(payload.role==='anon'&&payload.ref===requireTarget(environment).projectRef)return {url,key}; } } catch { /* Invalid public configuration stays closed. */ }
  return null;
}
