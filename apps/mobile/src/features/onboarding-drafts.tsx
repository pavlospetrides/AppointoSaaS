import {createContext,use,useEffect,useRef,useState} from 'react';
import type {ReactNode,SetStateAction,MutableRefObject} from 'react';
import {bookingStorage} from '../lib/booking-client';

type Drafts=Record<string,unknown>;
export type EditorStore={values:Drafts;write:(key:string,value:unknown)=>void;flush:()=>Promise<void>;subscribe:(fn:()=>void)=>()=>void};
type Store=EditorStore;
const Context=createContext<Store|null>(null);
export function restoreEditorDrafts(raw:string|null):Drafts{
 if(!raw)return {};
 const parsed:unknown=JSON.parse(raw);
 if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw Error('DRAFT_RECOVERY');
 return parsed as Drafts;
}
export function unsavedEditorSteps(values:Drafts):number[]{
 const form=values.serviceForm as {name?:string;price?:string;description?:string}|undefined;
 return [values.profile?1:0,values.location?2:0,values.serviceOpen&&form&&(form.name||form.price||form.description)?3:0,values.staffOpen&&values.staffName&&(values.staffDirty||!values.staffId)?4:0,values.weeks&&Object.keys(values.weeks).length||values.holidayOpen?5:0,values.booking?6:0].filter(Boolean);
}
export function EditorDrafts({storageKey,initial,children,controllerRef,onDirtyChange}:{storageKey:string;initial:Drafts;children:ReactNode;controllerRef?:MutableRefObject<EditorStore|null>;onDirtyChange?:(steps:number[])=>void}){
 const [store]=useState<Store>(()=>{
  const values={...initial},listeners=new Set<()=>void>();let queue=Promise.resolve(),failure:unknown=null,scheduled=false,revision=0,persisted=0;
  // Coalesce bursts of native callbacks. Continue waits for the newest snapshot,
  // rather than one Keychain rewrite for every queued character.
  const drain=()=>{if(scheduled)return;scheduled=true;queue=Promise.resolve().then(async()=>{
   try{while(persisted<revision){const sent=revision;await bookingStorage.setItem(storageKey,JSON.stringify(values));persisted=sent;}failure=null;}catch(error){failure=error;}finally{scheduled=false;}
  });};
  return {values,subscribe:fn=>{listeners.add(fn);return()=>{listeners.delete(fn);};},write:(key,value)=>{if(value===undefined)delete values[key];else values[key]=value;revision++;listeners.forEach(fn=>fn());drain();
  },flush:async()=>{if(failure)drain();await queue;if(failure)throw Error('DRAFT_STORAGE_UNAVAILABLE');}};
 });
 useEffect(()=>{if(controllerRef)controllerRef.current=store;return()=>{if(controllerRef)controllerRef.current=null;};},[controllerRef,store]);
 useEffect(()=>{const notify=()=>onDirtyChange?.(unsavedEditorSteps(store.values));notify();return store.subscribe(notify);},[onDirtyChange,store]);
 return <Context value={store}>{children}</Context>;
}
// Set refs synchronously so native callbacks followed immediately by Continue use the latest edit.
export function useEditorDraft<T>(key:string,initial:T){
 const store=use(Context),[value,setValue]=useState<T>(()=>(store?.values[key] as T|undefined)??initial),latest=useRef(value);
 const change=(update:SetStateAction<T>)=>{const next=typeof update==='function'?(update as (v:T)=>T)(latest.current):update;latest.current=next;store?.write(key,next);setValue(next);};
 const clear=async()=>{store?.write(key,undefined);await store?.flush();};
 return [value,change,latest,clear] as const;
}
export function useDraftFlush(){return use(Context)?.flush??(async()=>{});}
