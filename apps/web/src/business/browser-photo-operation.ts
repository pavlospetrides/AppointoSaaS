import {z} from 'zod';
import {mediaRecoveryResultSchema,retirePhotoIntent} from '@rantelio/contracts';
const assetSchema=z.object({digest:z.string().regex(/^[a-f0-9]{64}$/),mime:z.enum(['image/jpeg','image/png','image/webp'])}).strict();
const intent=z.object({id:z.uuid(),asset:assetSchema}).strict();
const journal=intent.extend({replacement:intent.optional()}).strict();
type Attachment={id:string;kind:string;staffId?:string|null};
type Port={get:(key:string)=>string|null;set:(key:string,value:string)=>void;remove:(key:string)=>void;fetch:typeof fetch;lock:<T>(key:string,work:()=>Promise<T>)=>Promise<T>};
type Input={actor:string;business:string;kind:'logo'|'cover'|'gallery'|'professional';staffId?:string;photo:File;read:()=>Promise<Attachment[]>;signal?:AbortSignal;required?:boolean};
/** Durable identities, no image bytes/paths/tokens in browser storage. */
export async function uploadBrowserPhoto(input:Input,port:Port={get:key=>localStorage.getItem(key),set:(key,value)=>localStorage.setItem(key,value),remove:key=>localStorage.removeItem(key),fetch,lock:(key,work)=>{if(!navigator.locks)throw Error('BUSY');return navigator.locks.request(key,{ifAvailable:true},lock=>{if(!lock)throw Error('BUSY');return work();});}}){
 const key=`rantelio.media.v2.${input.actor}.${input.business}.${input.kind}.${input.staffId??'none'}`,controller=new AbortController();
 const signal=input.signal?AbortSignal.any([input.signal,controller.signal]):controller.signal;
 const timer=setTimeout(()=>controller.abort(Error('TIMEOUT')),90000);
 const ensure=()=>{if(signal.aborted)throw Error('CANCELLED');};
 const stop=new Promise<never>((_,reject)=>{signal.addEventListener('abort',()=>reject(Error('CANCELLED')),{once:true});});
 try{return await Promise.race([port.lock(key,async()=>{
  ensure();const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await input.photo.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');ensure();
  const asset=assetSchema.parse({digest,mime:input.photo.type}),raw=port.get(key);let item=raw?journal.parse(JSON.parse(raw)):{id:crypto.randomUUID(),asset};let recover=Boolean(raw);
  const store=()=>{ensure();port.set(key,JSON.stringify(item));};
  if(item.asset.digest!==digest&&item.replacement?.asset.digest!==digest)item={...item,replacement:{id:crypto.randomUUID(),asset}};store();
  const attached=async(id:string)=>{const rows=await Promise.race([input.read(),stop]);ensure();return rows.some(m=>m.id===id&&m.kind===input.kind&&(!input.staffId||m.staffId===input.staffId));};
  const send=async(init:RequestInit)=>{ensure();const response=await port.fetch('/api/business-media',{...init,signal:AbortSignal.any([signal,AbortSignal.timeout(30000)])});ensure();const body=await response.json();ensure();return {response,body};};
  for(let leg=0;leg<3;leg++){
   let confirmed=recover&&await attached(item.id);
   if(recover&&!confirmed&&input.required){
    const {response,body}=await send({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({operation:'recover',businessId:input.business,mediaId:item.id,expectedActorId:input.actor,kind:input.kind,...(input.staffId?{staffId:input.staffId}:{}),mimeType:item.asset.mime,retireActive:Boolean(item.replacement)})});
    if(!response.ok)throw Error(body.error==='SCHEMA_REQUIRED'?'SCHEMA_REQUIRED':'RECOVERY');
    const proof=mediaRecoveryResultSchema.parse(body);if(proof.id!==item.id)throw Error('RECOVERY');
    if(proof.state==='committed'){confirmed=await attached(item.id);if(!confirmed)throw Error('PENDING');}
    else if(proof.state==='retired'){item=retirePhotoIntent(item,proof,await attached(item.id),crypto.randomUUID());store();recover=false;continue;}
   }
   if(!confirmed){
    if(item.asset.digest!==digest)throw Error('PENDING');
    const form=new FormData();for(const [name,value]of Object.entries({businessId:input.business,kind:input.kind,mediaId:item.id,expectedActorId:input.actor,...(input.staffId?{staffId:input.staffId}:{})}))form.set(name,value);form.set('file',input.photo);
    const {response,body}=await send({method:'POST',body:form});if(response.status===409&&body.error==='OPERATION_RETIRED'){recover=true;continue;}if(!response.ok||body.id!==item.id)throw Error('UPLOAD_FAILED');
    confirmed=await attached(item.id);if(!confirmed)throw Error('PENDING');
   }
   if(item.replacement){item=item.replacement;store();recover=false;continue;}
   ensure();port.remove(key);return item.id;
  }
  throw Error('RECOVERY');
 }),stop]);}finally{clearTimeout(timer);controller.abort();}
}
