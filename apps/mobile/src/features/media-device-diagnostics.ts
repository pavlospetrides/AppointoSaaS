import {mediaTunnelHeaders} from '../lib/media-origin';
/** Temporary development capture of the real native fetch path. Never reads bodies or auth headers. */
export const MEDIA_DIAGNOSTICS_VERSION='device-trace-10';
export function safeNativeError(message:string){return message
 .replace(/Bearer\s+\S+/gi,'Bearer [redacted]')
 .replace(/\beyJ[A-Za-z0-9_.-]+/g,'[redacted]')
 .replace(/\bsb_(?:secret|publishable)_[A-Za-z0-9_-]+/g,'[redacted]')
 .replace(/(?:https?|file|ph):\/\/[^\s"'<>]+/gi,'[url]')
 .replace(/\/(?:private|var|Users)\/[^\s"'<>]+/g,'[path]')
 .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'[email]').slice(0,320);}
type Interceptor={requestSent:(id:number,url:string,method:string,headers:Record<string,string>)=>void;responseReceived:(id:number,url:string,status:number,headers:Record<string,string>)=>void;dataReceived:(id:number,data:string)=>void;loadingFinished:(id:number,size:number)=>void;loadingFailed:(id:number,error:string)=>void};
type NativeXHR={__setInterceptor_DO_NOT_USE?:(value:Interceptor)=>void;_interceptor?:Interceptor};
let installed=false;
export function installMediaDeviceDiagnostics(){
 if(!__DEV__||installed)return;
 const xhr=globalThis.XMLHttpRequest as unknown as NativeXHR;
 if(!xhr?.__setInterceptor_DO_NOT_USE)return;
 installed=true;const previous=xhr._interceptor,requests=new Map<number,{start:number;trace:string;origin:string}>();
 const emit=(phase:string,id:number,extra:Record<string,unknown>={})=>{const request=requests.get(id);if(request)console.info(JSON.stringify({event:'media_native',version:MEDIA_DIAGNOSTICS_VERSION,phase,networkId:id,trace:request.trace,origin:request.origin,elapsedMs:Date.now()-request.start,...extra}));};
 // The installed RN88 hook exposes the NSError text that fetch collapses to TypeError.
 // Chain the existing development inspector; do not capture response data or credentials.
 xhr.__setInterceptor_DO_NOT_USE({
  requestSent(id,url,method,headers){previous?.requestSent(id,url,method,headers);try{const parsed=new URL(url);if(!['/api/business-media','/__acceptance'].includes(parsed.pathname))return;const trace=headers['x-media-trace']??headers['X-Media-Trace']??'untraced';requests.set(id,{start:Date.now(),trace:/^[a-z0-9-]{8,64}$/.test(trace)?trace:'untraced',origin:parsed.origin});emit('sent',id,{method,path:parsed.pathname});}catch{/* Unrelated request. */}},
  responseReceived(id,url,status,headers){previous?.responseReceived(id,url,status,headers);let finalOrigin='';try{finalOrigin=new URL(url).origin;}catch{/* No final URL. */}emit('headers',id,{status,finalOrigin});},
  dataReceived(id,data){previous?.dataReceived(id,data);},
  loadingFinished(id,size){previous?.loadingFinished(id,size);emit('finished',id,{receivedBytes:size});requests.delete(id);},
  loadingFailed(id,error){previous?.loadingFailed(id,error);emit('failed',id,{nativeError:safeNativeError(error)});requests.delete(id);},
 });
}
export function mediaTrace(){return `phone-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,10)}`;}
export async function probeMediaFromDevice(origin:string,phase:'connectivity'|'formdata'|'persisted'='connectivity'){
 if(!__DEV__||!/^[a-z0-9-]+(?:(?:\.app)?\.lhr\.life|\.trycloudflare\.com|\.run\.pinggy-free\.link)$/.test(new URL(origin).hostname))return;
 const trace=mediaTrace().replace('phone-',`phone-${phase}-`),start=Date.now();console.info(JSON.stringify({event:'media_device',version:MEDIA_DIAGNOSTICS_VERSION,phase:'probe_start',trace,origin}));
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{const response=await fetch(`${origin}/__acceptance`,{credentials:'omit',headers:{...mediaTunnelHeaders(origin),'X-Media-Trace':trace},signal:controller.signal});console.info(JSON.stringify({event:'media_device',phase:'probe_result',trace,status:response.status,redirected:response.redirected,elapsedMs:Date.now()-start}));}
 catch(error){console.info(JSON.stringify({event:'media_device',phase:'probe_error',trace,elapsedMs:Date.now()-start,error:safeNativeError(error instanceof Error?`${error.name}: ${error.message}`:'UNKNOWN')}));}
 finally{clearTimeout(timer);}
}
