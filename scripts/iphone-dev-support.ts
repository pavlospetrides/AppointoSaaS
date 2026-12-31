export type MediaState={origin:string;pid:number;ready:true;validUntil:number;project:string;mediaOnly:true};
/** Only GET liveness/configuration; a denied mutation is never a successful health check. */
export async function probeMediaUpstream(fetcher:typeof fetch=fetch){
 try{const response=await fetcher('http://127.0.0.1:3183/api/business-media',{method:'GET',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});if(response.status===401||response.status===403)throw Error('UPSTREAM_READINESS_FORBIDDEN');const body=await response.json();return response.status===200&&body.service==='business-media'&&body.version===1&&body.ownerContract===2&&body.ready===true&&body.project==='pdraombytacqqseueuvf';}
 catch(error){if(error instanceof Error&&error.message==='UPSTREAM_READINESS_FORBIDDEN')throw error;return false;}
}
/** Prove a maximum-size body reaches Next before publishing a development origin. No database mutation. */
export async function probeMediaTransport(origin:string,fetcher:typeof fetch=fetch){
 const started=Date.now(),bytes=5*1024*1024;
 try{
  const form=new FormData();form.set('businessId','readiness-invalid-business-id');form.set('file',new Blob([new Uint8Array(bytes)],{type:'image/png'}),'readiness.bin');
  const response=await fetcher(origin+'/api/business-media',{method:'POST',headers:{Authorization:'Bearer '+'readiness'.repeat(4),'X-Media-Trace':`readiness-body-${Date.now().toString(36)}`},body:form,redirect:'error',signal:AbortSignal.timeout(10000)});
  await response.text();return {ready:response.status===400&&response.headers.get('X-Media-Stage')==='multipart',bytes,elapsedMs:Date.now()-started};
 }catch{return {ready:false,bytes,elapsedMs:Date.now()-started};}
}
/** A saved endpoint needs a current readiness lease and the expected owner. */
export function usableMediaState(value:unknown,owner?:number,now=Date.now()):MediaState|null{
 if(!value||typeof value!=='object')return null;
 const state=value as Record<string,unknown>;
 if(state.ready!==true||state.stopped===true||state.project!=='pdraombytacqqseueuvf'||state.mediaOnly!==true||!Number.isInteger(state.pid)||typeof state.validUntil!=='number'||state.validUntil<=now||state.validUntil>now+60000||owner!==undefined&&state.pid!==owner)return null;
 try{const url=new URL(String(state.origin));if(url.protocol!=='https:'||url.pathname!=='/'||url.username||url.password||url.search||url.hash)return null;}catch{return null;}
 return state as MediaState;
}
/** Rotate only an unpublished DNS-failed development tunnel; permanent HTTP rejections never retry. */
export const canRenewMediaTunnel=(failure:string,attempts:number)=>failure==='DNS_PENDING'&&attempts>=1&&attempts<3;
