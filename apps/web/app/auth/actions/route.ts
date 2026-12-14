import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { authFailure,registrationMetadata,getPostAuthDestination } from '@rantelio/api-client';
import { authOrigin,serverAuth } from '../../../src/auth/server';

const ticketName = 'rantelio-recovery';
const reply = (value:unknown,status = 200) => Response.json(value,{ status,headers:{ 'Cache-Control':'private, no-store' } });
const sign = (value:string) => {
  const secret = process.env.RANTELIO_AUTH_COOKIE_SECRET;
  if (!secret || secret.length < 64) throw new Error('Recovery cookie signing is not configured.');
  return createHmac('sha256',secret).update(value).digest('hex');
};
async function recoveryTicket(userId:string,sessionToken:string) {
  const jar = await cookies(); const value = `${userId}.${createHmac('sha256',sign('session-binding')).update(sessionToken).digest('hex')}.${Date.now()+10*60*1000}`;
  jar.set(ticketName,`${value}.${sign(value)}`,{ httpOnly:true,secure:authOrigin().startsWith('https:'),sameSite:'strict',path:'/auth',maxAge:600 });
}
async function checkRecoveryTicket(userId:string,sessionToken:string) {
  const value = (await cookies()).get(ticketName)?.value ?? '';
  const [id,binding,expires,signature] = value.split('.');
  if (id !== userId || binding !== createHmac('sha256',sign('session-binding')).update(sessionToken).digest('hex') || !expires || Number(expires) < Date.now() || !signature || !/^[a-f0-9]{64}$/.test(signature)) return false;
  return timingSafeEqual(Buffer.from(signature),Buffer.from(sign(`${id}.${binding}.${expires}`)));
}
async function clearRecoveryTicket() { (await cookies()).set(ticketName,'',{ path:'/auth',maxAge:0,httpOnly:true,sameSite:'strict',secure:authOrigin().startsWith('https:') }); }
export async function POST(request:Request) {
  // Same-origin JSON requests only; no cross-site form submission or caller-controlled redirect origin.
  if (request.headers.get('origin') !== authOrigin() || request.headers.get('content-type')?.split(';')[0] !== 'application/json') return reply({ error:'authForbidden' },403);
  if (Number(request.headers.get('content-length') ?? 0) > 8192) return reply({ error:'authInvalid' },413);
  try {
    const reader = request.body?.getReader();let size = 0;let raw = '';const decoder = new TextDecoder();
    if (!reader) return reply({ error:'authInvalid' },400);
    for (;;) { const { value,done } = await reader.read();if (done) break;size += value.byteLength;if (size > 8192) { await reader.cancel();return reply({ error:'authInvalid' },413); }raw += decoder.decode(value,{ stream:true }); }
    raw += decoder.decode();
    const body = JSON.parse(raw) as Record<string,unknown>;
    const client = await serverAuth(); if (!client) return reply({ error:'authConfigMissing' },503);
    const action = body.action;
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase():'';
    const password = typeof body.password === 'string' ? body.password:'';
    if (['login','register','recovery'].includes(String(action)) && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)) return reply({ error:'authInvalid' },400);
    if (['login','register','updatePassword'].includes(String(action)) && (password.length < 8 || password.length > 128)) return reply({ error:'authInvalid' },400);
    const callback = `${authOrigin()}/auth/callback`;
    if (action === 'login') {
      const { data,error } = await client.auth.signInWithPassword({ email,password });
      return error ? reply({ error:authFailure(error) },400):reply({ ok:true,actorId:data.user.id });
    }
    if (action === 'register') {
      let metadata;try{metadata=registrationMetadata(body.accountType,body.name,body.locale);}catch{return reply({error:'authInvalid'},400);}
      const { error } = await client.auth.signUp({ email,password,options:{ emailRedirectTo:callback,data:metadata } });
      return error ? reply({ error:authFailure(error) },400):reply({ message:'authCheckVerification' });
    }
    if (action === 'recovery') {
      const { error } = await client.auth.resetPasswordForEmail(email,{ redirectTo:callback });
      return error ? reply({ error:authFailure(error) },400):reply({ message:'authRecoveryRequested' });
    }
    if (action === 'verify') {
      let recovery = false;
      let userId:string | undefined;
      if (typeof body.code === 'string' && /^[A-Za-z0-9_-]{10,256}$/.test(body.code)) {
        const { data,error } = await client.auth.exchangeCodeForSession(body.code);
        if (error) return reply({ error:authFailure(error) },400);
        recovery = 'redirectType' in data && data.redirectType === 'recovery'; userId = data.user?.id;
      } else if (typeof body.tokenHash === 'string' && /^[A-Za-z0-9_-]{20,256}$/.test(body.tokenHash) && (body.type === 'signup' || body.type === 'recovery')) {
        const { data,error } = await client.auth.verifyOtp({ token_hash:body.tokenHash,type:body.type });
        if (error) return reply({ error:authFailure(error) },400);
        recovery = body.type === 'recovery'; userId = data.user?.id;
      } else return reply({ error:'authInvalid' },400);
      if (recovery && userId) { const { data:{ session } } = await client.auth.getSession();if (session) await recoveryTicket(userId,session.access_token); }
      return reply({ ok:true,recovery,actorId:userId });
    }
    const { data:{ user },error:authError } = await client.auth.getUser();
    if (authError || !user?.email_confirmed_at) return reply({ error:'authSessionExpired' },401);
    if(action==='resumeCallback'){
      const {data:{session}}=await client.auth.getSession();
      return reply({ok:true,actorId:user.id,recovery:Boolean(session&&await checkRecoveryTicket(user.id,session.access_token))});
    }
    if(action==='destination'){
      if(typeof body.expectedActorId!=='string'||body.expectedActorId!==user.id)return reply({error:'authSessionExpired'},401);
      if(body.recovery===true){
        const {data:{session}}=await client.auth.getSession();
        if(!session||!await checkRecoveryTicket(user.id,session.access_token))return reply({error:'authForbidden'},403);
      }
      const destination=await getPostAuthDestination(client,{expectedActorId:user.id,next:body.next,recovery:body.recovery===true});
      return reply({ok:true,destination});
    }
    if (action === 'logout') {
      const { error } = await client.auth.signOut({ scope:'local' });await clearRecoveryTicket();
      return error ? reply({ error:authFailure(error) },400):reply({ ok:true });
    }
    if (action === 'updatePassword') {
      const { data:{ session } } = await client.auth.getSession();
      if (!session || !await checkRecoveryTicket(user.id,session.access_token)) return reply({ error:'authForbidden' },403);
      const { error } = await client.auth.updateUser({ password });
      if (error) return reply({ error:authFailure(error) },400);
      await clearRecoveryTicket();await client.auth.signOut({ scope:'local' });
      return reply({ message:'authPasswordUpdated' });
    }
    let result;
    if (action === 'onboard' && typeof body.name === 'string' && typeof body.category === 'string') result = await client.rpc('begin_business_onboarding',{ business_name:body.name,category:body.category });
    else if (action === 'invite' && typeof body.businessId === 'string' && typeof body.email === 'string' && (body.role === 'staff' || body.role === 'manager')) result = await client.rpc('create_business_invitation',{ business:body.businessId,recipient:email,requested_role:body.role });
    else if (action === 'redeem' && typeof body.token === 'string' && /^[a-f0-9]{64}$/.test(body.token)) result = await client.rpc('redeem_business_invitation',{ raw_token:body.token });
    else if (action === 'revoke' && typeof body.businessId === 'string' && typeof body.memberId === 'string') result = await client.rpc('revoke_business_member',{ business:body.businessId,member:body.memberId });
    else return reply({ error:'authInvalid' },400);
    return result.error ? reply({ error:authFailure(result.error) },403):reply({ ok:true,data:result.data });
  } catch { return reply({ error:'authNetwork' },503); }
}
