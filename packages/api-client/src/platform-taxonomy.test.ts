import {it,expect,vi} from 'vitest';
import {listPlatformCategories} from './platform-taxonomy';
import {listPublicCategories} from './catalogue';

const category={id:'20000000-0000-4000-8000-000000000001',slug:'hair',name:{en:'Hair',el:'Μαλλιά'},icon:'hair',displayOrder:14,legacy:true};
it('reads the permanent database taxonomy independently of inventory, preserving exact identifiers and cancellation',async()=>{
 const signal=new AbortController().signal;
 const abortSignal=vi.fn().mockResolvedValue({data:[category],error:null});const rpc=vi.fn(()=>({abortSignal}));
 expect(await listPlatformCategories({rpc} as never,signal)).toEqual([category]);
 expect(rpc).toHaveBeenCalledWith('list_platform_categories');expect(abortSignal).toHaveBeenCalledWith(signal);
});
it('does not fabricate permanent categories when the hosted migration is absent',async()=>{
 await expect(listPlatformCategories({rpc:()=>Promise.resolve({data:null,error:{message:'missing RPC'}})} as never)).rejects.toThrow('CATALOGUE_UNAVAILABLE');
});
it('uses the same ordered actual category identities for existing onboarding and service editors',async()=>{
 const rpc=vi.fn(()=>Promise.resolve({data:[category],error:null}));
 expect(await listPublicCategories({rpc} as never)).toEqual([{id:category.id,slug:'hair',name:category.name}]);
 expect(rpc).toHaveBeenCalledWith('list_platform_categories');
});
it('rejects private or malformed taxonomy projections',async()=>{
 for(const data of [[{...category,customerId:'private'}],[{...category,id:'invented'}],[{...category,icon:'unknown'}],[{...category,displayOrder:0}]]){
  await expect(listPlatformCategories({rpc:()=>Promise.resolve({data,error:null})} as never)).rejects.toThrow();
 }
});
