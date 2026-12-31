import {it,expect,vi} from 'vitest';
import {uploadBrowserPhoto} from '../apps/web/src/business/browser-photo-operation.ts';
const actor='10000000-0000-4000-8000-000000000001',business='20000000-0000-4000-8000-000000000001';
const photo=new File(['pixels'],'cover.jpg',{type:'image/jpeg'});
function fixture(){
 const values=new Map<string,string>(),fetch=vi.fn<typeof globalThis.fetch>();
 const port={get:(key:string)=>values.get(key)??null,set:(key:string,value:string)=>{values.set(key,value);},remove:(key:string)=>{values.delete(key);},fetch,lock:async<T>(_key:string,work:()=>Promise<T>)=>work()};
 return {values,port,fetch};
}
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
it('keeps an uncertain identity across failures and requires positive retirement before rotation',async()=>{
 const f=fixture(),read=vi.fn().mockResolvedValue([]),input={actor,business,kind:'cover' as const,photo,read,required:true};
 f.fetch.mockRejectedValueOnce(Error('network'));
 await expect(uploadBrowserPhoto(input,f.port)).rejects.toThrow('network');
 const old=JSON.parse([...f.values.values()][0]!).id;let next='';
 f.fetch.mockImplementation(async(_url,init)=>{
  if(typeof init?.body==='string')return reply({id:old,state:'retired'});
  next=(init?.body as FormData).get('mediaId') as string;read.mockResolvedValue([{id:next,kind:'cover'}]);return reply({id:next},201);
 });
 expect(await uploadBrowserPhoto(input,f.port)).toBe(next);expect(next).not.toBe(old);expect(f.values.size).toBe(0);expect(f.fetch).toHaveBeenCalledTimes(3);
});
it('does not rotate on absence alone, missing schema, or mismatched proof',async()=>{
 const f=fixture(),input={actor,business,kind:'logo' as const,photo,read:async()=>[],required:true};
 f.fetch.mockRejectedValueOnce(Error('offline'));await expect(uploadBrowserPhoto(input,f.port)).rejects.toThrow();
 const saved=[...f.values.values()][0];
 for(const response of [reply({error:'SCHEMA_REQUIRED'},503),reply({id:crypto.randomUUID(),state:'retired'})]){
  f.fetch.mockResolvedValueOnce(response);await expect(uploadBrowserPhoto(input,f.port)).rejects.toThrow();expect([...f.values.values()][0]).toBe(saved);
 }
});
it('reconciles a lost successful response without dispatching another upload',async()=>{
 const f=fixture();f.fetch.mockRejectedValueOnce(Error('lost response'));
 const input={actor,business,kind:'cover' as const,photo,read:async()=>[]};await expect(uploadBrowserPhoto(input,f.port)).rejects.toThrow();
 const id=JSON.parse([...f.values.values()][0]!).id;
 expect(await uploadBrowserPhoto({...input,read:async()=>[{id,kind:'cover'}]},f.port)).toBe(id);expect(f.fetch).toHaveBeenCalledTimes(1);expect(f.values.size).toBe(0);
});
it('bounds interrupted transfers, retains the journal and permits safe retry',async()=>{
 const f=fixture(),abort=new AbortController();f.fetch.mockImplementation(()=>new Promise(()=>{}));
 const pending=uploadBrowserPhoto({actor,business,kind:'cover',photo,read:async()=>[],signal:abort.signal},f.port);
 await vi.waitFor(()=>expect(f.fetch).toHaveBeenCalledTimes(1));abort.abort();await expect(pending).rejects.toThrow('CANCELLED');expect(f.values.size).toBe(1);
});
