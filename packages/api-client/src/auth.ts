export function authNextPath(value:unknown, fallback = '/account'):string {
  if (typeof value !== 'string' || value.includes('\\') || value.includes('%') || value.split('/').includes('..') || Array.from(value).some(char=>char.charCodeAt(0) <= 32)) return fallback;
  return /^\/(?:account|onboarding|dashboard|admin|invitations\/accept)(?:[/?#]|$)/.test(value) && !value.startsWith('//') ? value : fallback;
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
export function publicAuthConfig(url:string | undefined,key:string | undefined):{ url:string; key:string } | null {
  if (url !== developmentAuthUrl || !key || key.startsWith('sb_secret_')) return null;
  if (key.startsWith('sb_publishable_')) return { url,key };
  try { if (typeof globalThis.atob === 'function' && JSON.parse(globalThis.atob(key.split('.')[1] ?? '')).role === 'anon') return { url,key }; } catch { /* Invalid public configuration stays closed. */ }
  return null;
}
