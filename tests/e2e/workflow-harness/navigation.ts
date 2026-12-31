import {useSyncExternalStore} from 'react';
const subscribe=(listener:()=>void)=>{window.addEventListener('popstate',listener);return()=>window.removeEventListener('popstate',listener);};
const snapshot=()=>location.pathname+location.search;
const navigate=(url:string,replace=false)=>{history[replace?'replaceState':'pushState'](null,'',url);window.dispatchEvent(new PopStateEvent('popstate'));};
const router={push:(url:string)=>navigate(url),replace:(url:string)=>navigate(url,true),refresh:()=>location.reload()};
export const useRouter=()=>router;
export const usePathname=()=>{useSyncExternalStore(subscribe,snapshot,snapshot);return location.pathname;};
export const useSearchParams=()=>{useSyncExternalStore(subscribe,snapshot,snapshot);return new URLSearchParams(location.search);};
