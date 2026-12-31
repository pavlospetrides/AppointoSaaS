import {AppState} from 'react-native';
import {act,renderHook,waitFor} from '@testing-library/react-native';
import type {MarketplacePage,MarketplaceResult} from '@rantelio/contracts';
import {useHomeFeed} from './features/home-data';

const item=(id:string)=>({business:{id}} as MarketplaceResult);
const page=(ids:string[],nextCursor:string|null=null):MarketplacePage=>({results:ids.map(item),nextCursor,state:'results'});

describe('Home incremental catalogue',()=>{
  it('uses bounded pages and deduplicates businesses across keyset pages',async()=>{
    const load=jest.fn().mockResolvedValueOnce(page(['one'],'cursor-2')).mockResolvedValueOnce(page(['one','two']));
    const {result}=await renderHook(()=>useHomeFeed(load,{city:'Limassol'},true));
    await waitFor(()=>expect(result.current.items).toHaveLength(1));
    expect(load).toHaveBeenLastCalledWith(expect.objectContaining({city:'Limassol',limit:12,cursor:null}),expect.any(AbortSignal));
    await act(()=>{result.current.more();result.current.more();});
    await waitFor(()=>expect(result.current.items).toHaveLength(2));
    expect(load).toHaveBeenCalledTimes(2);
    expect(load).toHaveBeenLastCalledWith(expect.objectContaining({city:'Limassol',cursor:'cursor-2'}),expect.any(AbortSignal));
  });
  it('keeps content on failed refresh and retries the failed request',async()=>{
    const load=jest.fn().mockResolvedValueOnce(page(['one'])).mockRejectedValueOnce(Error('offline')).mockResolvedValueOnce(page(['fresh']));
    const {result}=await renderHook(()=>useHomeFeed(load,{},true));
    await waitFor(()=>expect(result.current.items).toHaveLength(1));
    await act(()=>result.current.refresh());
    await waitFor(()=>expect(result.current.error).toBe(true));
    expect(result.current.items[0]?.business.id).toBe('one');
    await act(()=>result.current.retry());
    await waitFor(()=>expect(result.current.items[0]?.business.id).toBe('fresh'));
  });
  it('retries a failed next page with the same cursor while preserving existing cards',async()=>{
    const load=jest.fn().mockResolvedValueOnce(page(['one'],'next')).mockRejectedValueOnce(Error('offline')).mockResolvedValueOnce(page(['two']));
    const {result}=await renderHook(()=>useHomeFeed(load,{},true));
    await waitFor(()=>expect(result.current.items).toHaveLength(1));
    await act(()=>result.current.more());
    await waitFor(()=>expect(result.current.error).toBe(true));
    await act(()=>result.current.more());
    expect(load).toHaveBeenCalledTimes(2);
    await act(()=>result.current.retry());
    await waitFor(()=>expect(result.current.items).toHaveLength(2));
    expect(load).toHaveBeenLastCalledWith(expect.objectContaining({cursor:'next'}),expect.any(AbortSignal));
  });
  it('aborts obsolete cities and never displays their late response',async()=>{
    let finish:(value:MarketplacePage)=>void=()=>{};
    const load=jest.fn().mockImplementationOnce(()=>new Promise<MarketplacePage>(r=>{finish=r;})).mockResolvedValue(page(['current']));
    const {result,rerender}=await renderHook(({city}:{city:string})=>useHomeFeed(load,{city},true),{initialProps:{city:'Old'}});
    await rerender({city:'Current'});
    await waitFor(()=>expect(result.current.items[0]?.business.id).toBe('current'));
    await act(async()=>finish(page(['obsolete'])));
    expect(result.current.items[0]?.business.id).toBe('current');
    expect(load.mock.calls[0]![1].aborted).toBe(true);
  });
  it('does not request disabled/invalid queries and stops repeated cursors',async()=>{
    const load=jest.fn().mockResolvedValue(page(['one'],'same'));
    const {result,rerender}=await renderHook(({enabled}:{enabled:boolean})=>useHomeFeed(load,{},enabled),{initialProps:{enabled:false}});
    expect(load).not.toHaveBeenCalled();
    await rerender({enabled:true});
    await waitFor(()=>expect(result.current.items).toHaveLength(1));
    await act(()=>result.current.more());
    await waitFor(()=>expect(result.current.loadingMore).toBe(false));
    expect(result.current.hasMore).toBe(false);
  });
});

it('refreshes discovery on foreground to include newly approved inventory',async()=>{
 let foreground!:(state:import('react-native').AppStateStatus)=>void;
 const spy=jest.spyOn(AppState,'addEventListener').mockImplementation((_,callback)=>{foreground=callback;return {remove:jest.fn()};});
 try{const load=jest.fn().mockResolvedValueOnce(page(['existing'])).mockResolvedValueOnce(page(['existing','newly-approved']));const {result}=await renderHook(()=>useHomeFeed(load,{district:'Limassol'},true));await waitFor(()=>expect(result.current.items).toHaveLength(1));await act(()=>foreground('active'));await waitFor(()=>expect(result.current.items).toHaveLength(2));expect(load).toHaveBeenLastCalledWith(expect.objectContaining({city:'',district:'Limassol',cursor:null}),expect.any(AbortSignal));}finally{spy.mockRestore();}
});
