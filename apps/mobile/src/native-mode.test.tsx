import {intentionalNavigation,nativeActorChanged,professionalModeKey,writeNativeMode} from './lib/native-mode';
it('serializes an explicit customer choice behind a delayed business write',async()=>{
 const actor='fictional-mode-actor';nativeActorChanged(actor);const values=new Map<string,string>();let release!:()=>void,started!:()=>void;const begun=new Promise<void>(resolve=>{started=resolve;});
 const storage={getItem:async(key:string)=>values.get(key)??null,setItem:async(key:string,value:string)=>{if(value==='business'){started();await new Promise<void>(resolve=>{release=resolve;});}values.set(key,value);},removeItem:async()=>{}};
 const business=writeNativeMode(storage,actor,'business',()=>true);await begun;intentionalNavigation('customer-mode');const customer=writeNativeMode(storage,actor,'customer',()=>true);release();expect(await business).toBe(false);expect(await customer).toBe(true);expect(values.get(professionalModeKey(actor))).toBe('customer');
});
it('rejects queued writes from a previous actor and unfocused route',async()=>{
 nativeActorChanged('other-actor');const setItem=jest.fn();const storage={getItem:async()=>null,setItem,removeItem:async()=>{}};
 expect(await writeNativeMode(storage,'previous-actor','business',()=>true)).toBe(false);expect(await writeNativeMode(storage,'other-actor','business',()=>false)).toBe(false);expect(setItem).not.toHaveBeenCalled();
});
