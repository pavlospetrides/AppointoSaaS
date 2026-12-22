import {AppState} from 'react-native';
import {useCallback,useEffect,useRef,useState} from 'react';
import {marketplaceQuerySchema} from '@rantelio/contracts';
import type {MarketplacePage,MarketplaceQuery,MarketplaceResult} from '@rantelio/contracts';

type Loader=(query:MarketplaceQuery,signal:AbortSignal)=>Promise<MarketplacePage>;
type Feed={key:string;items:MarketplaceResult[];cursor:string|null;resolved:boolean;busy:'initial'|'refresh'|'more'|null;error:boolean;errorCode:string|null;failure:'refresh'|'more'|null;pageState:MarketplacePage['state']|null};
const empty=(key:string):Feed=>({key,items:[],cursor:null,resolved:false,busy:'initial',error:false,errorCode:null,failure:null,pageState:null});

/** Public discovery accumulation; canonical filtering and keyset pagination stay on the server. */
export function useHomeFeed(load:Loader,query:MarketplaceQuery,enabled:boolean){
  const key=JSON.stringify(query);
  const [state,setState]=useState<Feed>(()=>empty(key));
  const current=useRef(state);const active=useRef<AbortController|null>(null);
  const seen=useRef(new Set<string>());
  const failed=useRef<'refresh'|'more'>('refresh');
  const commit=useCallback((value:Feed)=>{current.current=value;setState(value);},[]);
  const request=useCallback(async(kind:'refresh'|'more',retry=false)=>{
    if(!enabled)return;
    if(kind==='more'&&(active.current||!current.current.cursor||current.current.error&&!retry))return;
    active.current?.abort();
    const abort=new AbortController();active.current=abort;
    const before=current.current.key===key?current.current:empty(key);
    const cursor=kind==='more'?before.cursor:null;
    failed.current=kind;
    commit({...before,error:false,errorCode:null,busy:before.resolved?kind:'initial'});
    try{
      const page=await load(marketplaceQuerySchema.parse({...JSON.parse(key),cursor,limit:12}),abort.signal);
      if(abort.signal.aborted)return;
      const entries=kind==='more'?[...before.items,...page.results]:page.results;
      const unique=new Map(entries.map(item=>[item.business.id,item]));
      if(kind==='refresh')seen.current.clear();
      if(cursor)seen.current.add(cursor);
      const next=page.nextCursor&&!seen.current.has(page.nextCursor)?page.nextCursor:null;
      commit({key,items:[...unique.values()],cursor:next,resolved:true,busy:null,error:false,errorCode:null,failure:null,pageState:page.state});
    }catch(error){
      if(!abort.signal.aborted)commit({...before,busy:null,error:true,failure:kind,errorCode:error instanceof Error?error.message:null});
    }finally{if(active.current===abort)active.current=null;}
  },[key,enabled,load,commit]);
  useEffect(()=>{
    seen.current.clear();
    void request('refresh');
    return()=>{active.current?.abort();active.current=null;};
  },[request]);
  useEffect(()=>{const listener=AppState.addEventListener('change',state=>{if(state==='active')void request('refresh');});return()=>listener.remove();},[request]);
  const visible=state.key===key?state:empty(key);
  return {...visible,loading:enabled&&visible.busy==='initial',refreshing:visible.busy==='refresh',loadingMore:visible.busy==='more',hasMore:!!visible.cursor,
    more:()=>void request('more'),refresh:()=>void request('refresh'),retry:()=>void request(failed.current,true)};
}
