import {environmentServerKey} from '../security/environment';
import {canEditBusiness} from '@rantelio/domain';
import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { ownerBusinessSchema,publicBusinessSchema,businessSlugSchema,mediaRecoveryRequestSchema,mediaRecoveryResultSchema } from '@rantelio/contracts';
import type { Database,Json } from '@rantelio/contracts';
import { publicAuthConfig } from '@rantelio/api-client';
import {requestClient,trustedMutation,mutationOriginDecision} from '../auth/request-client';
import {mediaRequestHeaders} from '../auth/origin-policy';
import { MAX_IMAGE_BYTES,validateBusinessImage } from './image-validation';

type RecoveryArgs={business:string;actor:string;actor_session:string;media:string;kind:string;professional:string|null;mime_type:string;retire_active:boolean};
type MediaDatabase=Omit<Database,'public'>&{public:Database['public']&{Functions:Database['public']['Functions']&{recover_business_media_upload:{Args:RecoveryArgs;Returns:Json};media_recovery_capability:{Args:Record<string,never>;Returns:number}}}};
export const recoveryRequired=()=>process.env.RANTELIO_DEPLOYMENT==='1'||process.env.RANTELIO_MEDIA_RECOVERY_REQUIRED==='true'||(process.env.NEXT_PUBLIC_APP_ENV??'development')!=='development';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
export const mediaReply=(body:unknown,status=200)=>Response.json(body,{status,headers});
export function mediaService(){
  const config=publicAuthConfig(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,process.env.NEXT_PUBLIC_APP_ENV??'development');
  const secret=environmentServerKey();
  if(!config || !secret || (!secret.startsWith('sb_secret_')&&!secret.startsWith('eyJ')))throw new Error('MEDIA_UNAVAILABLE');
  return createClient<MediaDatabase>(config.url,secret,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:'no-store',signal:init?.signal?AbortSignal.any([init.signal,AbortSignal.timeout(20000)]):AbortSignal.timeout(20000)})}});
}
/** Read-only runtime/configuration readiness. Does not authenticate or simulate an upload. */
export async function mediaReadiness(){
 try{const service=mediaService();if(recoveryRequired())await requireRecoveryCapability(service);const config=publicAuthConfig(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,process.env.NEXT_PUBLIC_APP_ENV??'development')!;return mediaReply({service:'business-media',version:1,ownerContract:2,ready:true,...(recoveryRequired()?{recoveryContract:1}:{}),project:new URL(config.url).hostname.split('.')[0]});}
 catch{return mediaReply({service:'business-media',version:1,ready:false},503);}
}
async function requireRecoveryCapability(service:ReturnType<typeof mediaService>){const result=await service.rpc('media_recovery_capability',{});if(result.error||result.data!==1)throw Error('SCHEMA_REQUIRED');}
async function recoverState(service:ReturnType<typeof mediaService>,args:RecoveryArgs,optional=false){
 const result=await service.rpc('recover_business_media_upload',args);
 if(result.error){if(optional&&!recoveryRequired()&&['PGRST202','42883'].includes(result.error.code))return null;throw Error(['PGRST202','42883'].includes(result.error.code)?'SCHEMA_REQUIRED':result.error.code==='42501'?'FORBIDDEN':'MEDIA_UNAVAILABLE');}
 const parsed=mediaRecoveryResultSchema.safeParse(result.data);if(!parsed.success||parsed.data.id!==args.media)throw Error('MEDIA_UNAVAILABLE');return parsed.data;
}
export async function recoverMediaUpload(request:Request){
 if(!trustedMutation(request))return mediaReply({error:'FORBIDDEN'},403);
 try{
  const body=mediaRecoveryRequestSchema.parse(JSON.parse((await boundedBody(request,2048)).toString('utf8')));
  const {actor,actor_session,profile}=await actorFor(body.businessId,request,body.expectedActorId);
  if(profile.media.some(item=>item.id===body.mediaId&&item.kind===body.kind&&(body.kind!=='professional'||item.staffId===body.staffId)))return mediaReply({id:body.mediaId,state:'committed'});
  const result=await recoverState(mediaService(),{business:body.businessId,actor,actor_session,media:body.mediaId,kind:body.kind,professional:body.staffId??null,mime_type:body.mimeType,retire_active:body.retireActive});
  return mediaReply(result);
 }catch(error){const code=error instanceof Error?error.message:'';const safe=['FORBIDDEN','SCHEMA_REQUIRED','TIMEOUT','TOO_LARGE'].includes(code)?code:'MEDIA_UNAVAILABLE';return mediaReply({error:safe},code==='FORBIDDEN'?403:code==='TIMEOUT'?408:code==='TOO_LARGE'?413:error instanceof z.ZodError?400:503);}
}
async function actorFor(business:string,request:Request,expectedActor?:string){
  const reject=(code:string,error='FORBIDDEN'):never=>{const trace=request.headers.get('x-media-trace');console.info(JSON.stringify({event:'media_upload',stage:'session_validation',status:error==='SCHEMA_REQUIRED'?503:403,code,trace:trace&&/^[a-z0-9-]{8,64}$/.test(trace)?trace:undefined,request:mediaRequestHeaders(request)}));throw Error(error);};
  z.uuid().parse(business);
  const client=await requestClient(request);if(!client)throw new Error('FORBIDDEN');
  const supplied=request.headers.get('authorization')?.replace(/^Bearer /,'');
  const {data:{user},error}=await client.auth.getUser(supplied);if(error || !user?.email_confirmed_at)reject('USER_VERIFICATION_FAILED');if(expectedActor!==undefined&&expectedActor!==user!.id)reject('ACTOR_MISMATCH');
  const owner=await client.rpc('get_owner_business',{business});
  const profile=ownerBusinessSchema.safeParse(owner.data);
  if(owner.error||owner.data===null)reject('OWNER_ACCESS_DENIED');
  if(!profile.success)return reject('OWNER_CONTRACT_MISMATCH','SCHEMA_REQUIRED');
  if(profile.data.id!==business)reject('TENANT_MISMATCH');
  if(!canEditBusiness(profile.data))reject('BUSINESS_NOT_EDITABLE');
  const {data:{session}}=await client.auth.getSession();
  const accessToken=supplied??session?.access_token;if(!accessToken)throw new Error('FORBIDDEN');
  // Token is supplied by the validated server-side Supabase session, never by request JSON.
  const claims=JSON.parse(Buffer.from(accessToken.split('.')[1]!,'base64url').toString('utf8')) as {session_id?:string};
  return {actor:user!.id,actor_session:z.uuid().parse(claims.session_id),profile:profile.data,client};
}
export async function boundedBody(request:Request,max:number){
  if(Number(request.headers.get('content-length')??0)>max)throw new Error('TOO_LARGE');
  const reader=request.body?.getReader();if(!reader)throw new Error('VALIDATION');
  const chunks:Uint8Array[]=[];let size=0;
  let timer:ReturnType<typeof setTimeout>|undefined;
  const deadline=new Promise<never>((_,reject)=>{timer=setTimeout(()=>{reject(new Error('TIMEOUT'));void reader.cancel().catch(()=>{});},30000);});
  try{
    for(;;){const {value,done}=await Promise.race([reader.read(),deadline]);if(done)break;size+=value.byteLength;if(size>max){void reader.cancel().catch(()=>{});throw new Error('TOO_LARGE');}chunks.push(value);}
    return Buffer.concat(chunks,size);
  }finally{clearTimeout(timer);}
}
export async function uploadMedia(request:Request){
  if(request.headers.get('content-type')?.split(';')[0]==='application/json')return recoverMediaUpload(request);
  let stage='origin';const candidateTrace=request.headers.get('x-media-trace');const trace=candidateTrace&&/^[a-z0-9-]{8,64}$/.test(candidateTrace)?candidateTrace:undefined;
  const reply=(body:unknown,status:number)=>{const error=(body as {error?:unknown})?.error;const code=typeof error==='string'&&['FORBIDDEN','VALIDATION','INVALID_IMAGE','SCHEMA_REQUIRED','TOO_LARGE','MEDIA_UNAVAILABLE','TIMEOUT','OPERATION_RETIRED'].includes(error)?error:status===201?'OK':'FAILED';console.info(JSON.stringify({event:'media_upload',stage,status,code,trace,originDecision:mutationOriginDecision(request).reason,request:mediaRequestHeaders(request)}));const response=mediaReply(body,status);response.headers.set('X-Media-Stage',stage);return response;};
  if(!trustedMutation(request))return reply({error:'FORBIDDEN'},403);
  try{
    stage='multipart';
    if(!request.headers.get('content-type')?.startsWith('multipart/form-data;'))return reply({error:'VALIDATION'},400);
    const raw=await boundedBody(request,MAX_IMAGE_BYTES+65536);
    const form=await new Response(new Uint8Array(raw),{headers:{'Content-Type':request.headers.get('content-type')!}}).formData();
    const business=z.uuid().parse(form.get('businessId'));
    const kind=z.enum(['logo','cover','gallery','professional']).parse(form.get('kind'));
    const professional=kind==='professional'?z.uuid().parse(form.get('staffId')):undefined;
    stage='session';
    const {actor,actor_session,profile,client}=await actorFor(business,request,form.has('expectedActorId')?z.uuid().parse(form.get('expectedActorId')):undefined);
    const requestedMedia=form.has('mediaId')?z.uuid().parse(form.get('mediaId')):undefined;
    const matches=(value:typeof profile)=>value.media.some(item=>item.id===requestedMedia&&item.kind===kind&&(!professional||item.staffId===professional));
    const confirmed=async()=>{if(!requestedMedia)return false;const lookup=await client.rpc('get_owner_business',{business});const parsed=ownerBusinessSchema.safeParse(lookup.data);return !lookup.error&&parsed.success&&matches(parsed.data);};
    if(requestedMedia&&matches(profile)){stage='reconciled';return reply({ok:true,id:requestedMedia,reconciled:true},201);}
    stage='image_validation';
    const file=form.get('file');if(!(file instanceof File)||file.size>MAX_IMAGE_BYTES)return reply({error:'INVALID_IMAGE'},400);
    const image=await validateBusinessImage(new Uint8Array(await file.arrayBuffer()),file.type);
    const media=requestedMedia??randomUUID(),object_path=`${business}/${media}.${image.extension}`;
    stage='service_configuration';
    const service=mediaService();if(recoveryRequired())await requireRecoveryCapability(service);
    const args={business,actor,actor_session,media,kind,object_path,mime_type:image.mimeType,byte_size:image.bytes.length};
    const photoArgs={business,actor,actor_session,media,object_path,mime_type:image.mimeType,byte_size:image.bytes.length,professional:professional!};
    stage='reservation';
    const reserved=professional?await service.rpc('reserve_professional_photo_upload',photoArgs):await service.rpc('reserve_business_media_upload',args);
    if(reserved.error){if(await confirmed()){stage='reconciled';return reply({ok:true,id:media,reconciled:true},201);}if(reserved.error.code==='PT409')return reply({error:'OPERATION_RETIRED',id:media},409);if(reserved.error.code!=='23505')throw new Error(professional&&['PGRST202','42883'].includes(reserved.error.code)?'SCHEMA_REQUIRED':reserved.error.code==='42501'?'FORBIDDEN':'MEDIA_UNAVAILABLE');}
    if(reserved.error?.code==='23505'){
      stage='recovery';const state=await recoverState(service,{business,actor,actor_session,media,kind,professional:professional??null,mime_type:image.mimeType,retire_active:false},true);
      if(state?.state==='retired')return reply({error:'OPERATION_RETIRED',id:media},409);
      if(state?.state==='committed'){if(await confirmed()){stage='reconciled';return reply({ok:true,id:media,reconciled:true},201);}throw Error('MEDIA_UNAVAILABLE');}
    }
    // A duplicate reservation reuses its existing queue entry, never a new identity.
    stage='storage_upload';
    const uploaded=await service.storage.from('business-media').upload(object_path,image.bytes,{contentType:image.mimeType,upsert:false,cacheControl:'0'});
    if(uploaded.error){
      if(await confirmed()){stage='reconciled';return reply({ok:true,id:media,reconciled:true},201);}
      // A lost upload response may have stored the object. Never delete on error: another attempt may be committing it.
      const existing=await service.storage.from('business-media').download(object_path);
      if(existing.error||!existing.data)throw new Error('MEDIA_UNAVAILABLE');
      if(!Buffer.from(await existing.data.arrayBuffer()).equals(Buffer.from(image.bytes)))return reply({error:'UPLOAD_CONFLICT'},409);
    }
    stage='commit';
    const result=professional?await service.rpc('commit_professional_photo',photoArgs):await service.rpc('commit_business_media',args);
    // A lost response can follow a committed transaction. The reservation queue
    // deletes only objects that still lack an attachment.
    if(result.error){if(await confirmed()){stage='reconciled';return reply({ok:true,id:media,reconciled:true},201);}if(result.error.code==='PT409')return reply({error:'OPERATION_RETIRED',id:media},409);throw new Error('MEDIA_UNAVAILABLE');}
    // Replaced objects are already queued transactionally; failed cleanup remains retryable.
    stage='replacement_cleanup';
    const replaced=z.object({replacedPaths:z.array(z.string())}).parse(result.data).replacedPaths;
    if(replaced.length)await removeQueued(service,replaced);
    stage='complete';
    return reply({ok:true,id:media},201);
  }catch(error){const code=error instanceof Error?error.message:'';return reply({error:code==='TIMEOUT'?'TIMEOUT':code==='SCHEMA_REQUIRED'?'SCHEMA_REQUIRED':code==='INVALID_IMAGE'?'INVALID_IMAGE':code==='TOO_LARGE'?'TOO_LARGE':code==='FORBIDDEN'?'FORBIDDEN':'MEDIA_UNAVAILABLE'},code==='TIMEOUT'?408:code==='FORBIDDEN'?403:code==='TOO_LARGE'?413:code==='INVALID_IMAGE'||error instanceof z.ZodError?400:503);}
}
export async function deleteMedia(request:Request){
  if(!trustedMutation(request)||request.headers.get('content-type')?.split(';')[0]!=='application/json')return mediaReply({error:'FORBIDDEN'},403);
  try{
    const body=z.object({businessId:z.uuid(),mediaId:z.uuid(),expectedActorId:z.uuid().optional()}).strict().parse(JSON.parse((await boundedBody(request,2048)).toString('utf8')));
    const {actor,actor_session}=await actorFor(body.businessId,request,body.expectedActorId);const service=mediaService();
    const result=await service.rpc('remove_business_media',{business:body.businessId,media:body.mediaId,actor,actor_session});
    if(result.error)throw new Error('FORBIDDEN');
    const {objectPath}=z.object({objectPath:z.string()}).parse(result.data);
    const cleanupPending=!await removeQueued(service,[objectPath]);
    return mediaReply({ok:true,cleanupPending});
  }catch(error){const code=error instanceof Error?error.message:'';if(code==='TIMEOUT')return mediaReply({error:'TIMEOUT'},408);if(code==='TOO_LARGE')return mediaReply({error:'TOO_LARGE'},413);return mediaReply({error:'FORBIDDEN'},error instanceof z.ZodError?400:403);}
}
async function removeQueued(service:ReturnType<typeof mediaService>,paths:string[]){
  const removed=await service.storage.from('business-media').remove(paths);
  if(removed.error)return false;
  const results=await Promise.all(paths.map(object_path=>service.rpc('acknowledge_media_cleanup',{object_path})));
  return results.every(result=>!result.error);
}
export async function deliverMedia(media:string,request?:Request){
  try{
    z.uuid().parse(media);const client=await requestClient(request);if(!client)return mediaReply({error:'NOT_FOUND'},404);
    return await readMedia(media,client);
  }catch{return mediaReply({error:'NOT_FOUND'},404);}
}
/** Always anonymous: an owner's browser cookie must never expose pending photos in customer surfaces. */
export async function deliverProfessionalAvatar(business:string,professional:string,request?:Request){
  try{
    z.uuid().parse(business);z.uuid().parse(professional);
    const config=publicAuthConfig(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,process.env.NEXT_PUBLIC_APP_ENV??'development');
    if(!config)return mediaReply({error:'NOT_FOUND'},404);
    const client=createClient<Database>(config.url,config.key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:'no-store',signal:AbortSignal.timeout(20000)})}});
    const slug=request?new URL(request.url).searchParams.get('slug'):null;
    let media:string|undefined;
    if(slug!==null){
      businessSlugSchema.parse(slug);
      const lookup=await client.rpc('get_public_business',{business_slug:slug});
      const profile=publicBusinessSchema.safeParse(lookup.data);
      if(lookup.error||!profile.success||profile.data.id!==business)return mediaReply({error:'NOT_FOUND'},404);
      media=profile.data.media.find(m=>m.kind==='professional'&&m.staffId===professional&&m.approved!==false)?.id;
    }else{
      // Only a tenant session has SELECT under the existing RLS; service-role SELECT is deliberately revoked.
      const tenant=await requestClient(request);if(!tenant)return mediaReply({error:'NOT_FOUND'},404);
      const lookup=await tenant.from('business_media').select('id').eq('business_id',business).eq('staff_id',professional).eq('type','professional').eq('approved',true).maybeSingle();
      if(lookup.error)return mediaReply({error:'NOT_FOUND'},404);media=lookup.data?.id;
    }
    return media?await readMedia(media,client):mediaReply({error:'NOT_FOUND'},404);
  }catch{return mediaReply({error:'NOT_FOUND'},404);}
}
async function readMedia(media:string,client:NonNullable<Awaited<ReturnType<typeof requestClient>>>){
  try{
    const lookup=await client.rpc('get_business_media',{media});
    const parsed=z.object({objectPath:z.string(),mimeType:z.enum(['image/jpeg','image/png','image/webp'])}).safeParse(lookup.data);
    if(lookup.error||!parsed.success)return mediaReply({error:'NOT_FOUND'},404);
    const service=mediaService();const result=await service.storage.from('business-media').download(parsed.data.objectPath);
    if(result.error||!result.data)return mediaReply({error:'NOT_FOUND'},404);
    // Eligibility is rechecked after storage I/O so an unpublish/revocation during download closes access.
    const current=await client.rpc('get_business_media',{media});
    if(current.error||JSON.stringify(current.data)!==JSON.stringify(lookup.data))return mediaReply({error:'NOT_FOUND'},404);
    return new Response(result.data,{headers:{...headers,'Content-Type':parsed.data.mimeType,'Content-Disposition':'inline'}});
  }catch{return mediaReply({error:'NOT_FOUND'},404);}
}
