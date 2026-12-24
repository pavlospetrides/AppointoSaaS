import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {useFocusEffect} from 'expo-router';
/** Private data is scoped to the exact actor/query and never reused across it. */
export function useWorkspaceRead<T>(key:string,read:(signal:AbortSignal)=>Promise<T>){
 const reader=useRef(read);useLayoutEffect(()=>{reader.current=read;},[read]);
 const [record,setRecord]=useState<{key:string;value:T}|null>(null),[error,setError]=useState(false),[loading,setLoading]=useState(true),[attempt,setAttempt]=useState(0);
 const refresh=useCallback(()=>setAttempt(v=>v+1),[]);useFocusEffect(useCallback(()=>{refresh();},[refresh]));
 useEffect(()=>{const controller=new AbortController();queueMicrotask(()=>{if(controller.signal.aborted)return;setLoading(true);setError(false);void reader.current(controller.signal).then(value=>{if(!controller.signal.aborted)setRecord({key,value});},()=>{if(!controller.signal.aborted)setError(true);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});});return()=>controller.abort();},[key,attempt]);
 return {data:record?.key===key?record.value:null,error,loading,refresh};
}
