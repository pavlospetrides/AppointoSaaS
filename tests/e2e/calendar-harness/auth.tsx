import {useCallback,useEffect,useState} from 'react';
import type {AuthAccess} from '@rantelio/contracts';
export function useAuth(){
 const [access,setAccess]=useState<AuthAccess|null>(null);
 const refresh=useCallback(async()=>{const result=await fetch('/auth/session');setAccess((await result.json()).access);},[]);
 useEffect(()=>{void refresh();},[refresh]);
 return {access,refresh,loading:false};
}
