import {useEffect,useState} from 'react';
import {listPlatformCategories} from '@rantelio/api-client';
import type {PlatformCategory} from '@rantelio/contracts';
import {previewPlatformCategories} from '@rantelio/preview';
import {authClient} from '../lib/auth-client';
export function usePlatformTaxonomy(synthetic=false){
 const [attempt,setAttempt]=useState(0);
 const [state,setState]=useState<{attempt:number;data:readonly PlatformCategory[];error:boolean}>({attempt:-1,data:[],error:false});
 useEffect(()=>{
  if(synthetic)return;
  const abort=new AbortController();let current=true;
  void (authClient?listPlatformCategories(authClient,abort.signal):Promise.reject(Error('unconfigured'))).then(data=>{if(current)setState({attempt,data,error:false});},()=>{if(current)setState({attempt,data:[],error:true});});
  return()=>{current=false;abort.abort();};
 },[attempt,synthetic]);
 return {data:synthetic?previewPlatformCategories:state.data,loading:!synthetic&&state.attempt!==attempt,error:!synthetic&&state.attempt===attempt&&state.error,retry:()=>setAttempt(n=>n+1)};
}
