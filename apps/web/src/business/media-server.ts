import {canEditBusiness} from '@rantelio/domain';
import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { ownerBusinessSchema } from '@rantelio/contracts';
import type { Database } from '@rantelio/contracts';
import { publicAuthConfig } from '@rantelio/api-client';
import {requestClient,trustedMutation} from '../auth/request-client';
import { MAX_IMAGE_BYTES,validateBusinessImage } from './image-validation';

const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
export const mediaReply=(body:unknown,status=200)=>Response.json(body,{status,headers});
export function mediaService(){
  const config=publicAuthConfig(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const secret=process.env.SUPABASE_DEV_SECRET_KEY;
  if(!config || !secret || (!secret.startsWith('sb_secret_')&&!secret.startsWith('eyJ')))throw new Error('MEDIA_UNAVAILABLE');
  return createClient<Database>(config.url,secret,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:'no-store'})}});
}
async function actorFor(business:string,request:Request,expectedActor?:string){
  z.uuid().parse(business);
  const client=await requestClient(request);if(!client)throw new Error('FORBIDDEN');
  const supplied=request.headers.get('authorization')?.replace(/^Bearer /,'');
  const {data:{user},error}=await client.auth.getUser(supplied);if(error || !user?.email_confirmed_at || expectedActor!==undefined&&expectedActor!==user.id)throw new Error('FORBIDDEN');
  const owner=await client.rpc('get_owner_business',{business});
  const profile=ownerBusinessSchema.safeParse(owner.data);
  if(owner.error || !profile.success || !canEditBusiness(profile.data))throw new Error('FORBIDDEN');
  const {data:{session}}=await client.auth.getSession();
  const accessToken=supplied??session?.access_token;if(!accessToken)throw new Error('FORBIDDEN');
  // Token is supplied by the validated server-side Supabase session, never by request JSON.
  const claims=JSON.parse(Buffer.from(accessToken.split('.')[1]!,'base64url').toString('utf8')) as {session_id?:string};
  return {actor:user.id,actor_session:z.uuid().parse(claims.session_id)};
}
export async function boundedBody(request:Request,max:number){
  if(Number(request.headers.get('content-length')??0)>max)throw new Error('TOO_LARGE');
  const reader=request.body?.getReader();if(!reader)throw new Error('VALIDATION');
  const chunks:Uint8Array[]=[];let size=0;
  for(;;){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw new Error('TOO_LARGE');}chunks.push(value);}
  return Buffer.concat(chunks,size);
}
export async function uploadMedia(request:Request){
  if(!trustedMutation(request))return mediaReply({error:'FORBIDDEN'},403);
  try{
    if(!request.headers.get('content-type')?.startsWith('multipart/form-data;'))return mediaReply({error:'VALIDATION'},400);
    const raw=await boundedBody(request,MAX_IMAGE_BYTES+65536);
    const form=await new Response(new Uint8Array(raw),{headers:{'Content-Type':request.headers.get('content-type')!}}).formData();
    const business=z.uuid().parse(form.get('businessId'));
    const kind=z.enum(['logo','cover','gallery','professional']).parse(form.get('kind'));
    const professional=kind==='professional'?z.uuid().parse(form.get('staffId')):undefined;
    const {actor,actor_session}=await actorFor(business,request,form.has('expectedActorId')?z.uuid().parse(form.get('expectedActorId')):undefined);
    const file=form.get('file');if(!(file instanceof File)||file.size>MAX_IMAGE_BYTES)return mediaReply({error:'INVALID_IMAGE'},400);
    const image=await validateBusinessImage(new Uint8Array(await file.arrayBuffer()),file.type);
    const media=randomUUID(),object_path=`${business}/${media}.${image.extension}`;
    const service=mediaService();
    const args={business,actor,actor_session,media,kind,object_path,mime_type:image.mimeType,byte_size:image.bytes.length};
    const photoArgs={business,actor,actor_session,media,object_path,mime_type:image.mimeType,byte_size:image.bytes.length,professional:professional!};
    const reserved=professional?await service.rpc('reserve_professional_photo_upload',photoArgs):await service.rpc('reserve_business_media_upload',args);
    if(reserved.error)throw new Error(professional&&['PGRST202','42883'].includes(reserved.error.code)?'SCHEMA_REQUIRED':'FORBIDDEN');
    const uploaded=await service.storage.from('business-media').upload(object_path,image.bytes,{contentType:image.mimeType,upsert:false,cacheControl:'0'});
    if(uploaded.error){await service.storage.from('business-media').remove([object_path]);throw new Error('MEDIA_UNAVAILABLE');}
    const result=professional?await service.rpc('commit_professional_photo',photoArgs):await service.rpc('commit_business_media',args);
    // A lost response can follow a committed transaction. The reservation queue
    // deletes only objects that still lack an attachment.
    if(result.error)throw new Error('MEDIA_UNAVAILABLE');
    // Replaced objects are already queued transactionally; failed cleanup remains retryable.
    const replaced=z.object({replacedPaths:z.array(z.string())}).parse(result.data).replacedPaths;
    if(replaced.length)await removeQueued(service,replaced);
    return mediaReply({ok:true,id:media},201);
  }catch(error){const code=error instanceof Error?error.message:'';return mediaReply({error:code==='SCHEMA_REQUIRED'?'SCHEMA_REQUIRED':code==='INVALID_IMAGE'?'INVALID_IMAGE':code==='TOO_LARGE'?'TOO_LARGE':code==='FORBIDDEN'?'FORBIDDEN':'MEDIA_UNAVAILABLE'},code==='FORBIDDEN'?403:code==='TOO_LARGE'?413:code==='INVALID_IMAGE'||error instanceof z.ZodError?400:503);}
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
  }catch(error){return mediaReply({error:'FORBIDDEN'},error instanceof z.ZodError?400:403);}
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
