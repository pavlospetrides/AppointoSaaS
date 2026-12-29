import Constants from 'expo-constants';
import {Platform} from 'react-native';
let liveOrigin:string|null=null;
let liveUntil=0;
export const mediaDiscoveryEnabled=()=>__DEV__&&Platform.OS!=='web'&&process.env.EXPO_PUBLIC_MEDIA_DISCOVERY==='1';
export const currentMediaOrigin=()=>liveUntil>Date.now()?liveOrigin:null;
export function validMediaLease(value:unknown,now=Date.now()):string|null{
 if(!value||typeof value!=='object')return null;
 const state=value as Record<string,unknown>;
 if(state.ready!==true||state.project!=='pdraombytacqqseueuvf'||typeof state.validUntil!=='number'||state.validUntil<=now||state.validUntil>now+60000)return null;
 try{const url=new URL(String(state.origin));if(url.protocol==='https:'&&/^[a-z0-9-]+(?:(?:\.app)?\.lhr\.life|\.trycloudflare\.com|\.run\.pinggy-free\.link)$/.test(url.hostname)&&url.pathname==='/'&&!url.username&&!url.password&&!url.search&&!url.hash)return url.origin;}catch{/* Invalid lease. */}
 return null;
}
/** Local Metro publishes public origin metadata; all authenticated traffic remains HTTPS. */
export async function resolveMediaOrigin(){
 if(!mediaDiscoveryEnabled())return null;
 const host=Constants.expoConfig?.hostUri;
 if(!host)throw Error('UNAVAILABLE');
 const source=new URL(`http://${host}`);
 if(!/^(localhost$|127\.|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(source.hostname))throw Error('UNAVAILABLE');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
 try{
  const response=await fetch(`${source.origin}/__media-origin`,{credentials:'omit',signal:controller.signal,headers:{'Cache-Control':'no-cache'}});
  const lease=response.ok?await response.json():null;
  const origin=validMediaLease(lease);
  if(!origin){liveOrigin=null;throw Error('UNAVAILABLE');}
  liveOrigin=origin;liveUntil=lease.validUntil;console.info(JSON.stringify({event:'media_device',phase:'resolved_origin',origin}));return origin;
 }catch{liveOrigin=null;throw Error('UNAVAILABLE');}finally{clearTimeout(timer);}
}

/** Provider interstitial control, never authorization or an allowed browser Origin. */
export function mediaTunnelHeaders(url:string|null|undefined):Record<string,string>|undefined{
 try{if(url&&/^[a-z0-9-]+\.run\.pinggy-free\.link$/.test(new URL(url).hostname))return {'X-Pinggy-No-Screen':'1'};}catch{/* A local image or invalid URL needs no headers. */}
 return undefined;
}
