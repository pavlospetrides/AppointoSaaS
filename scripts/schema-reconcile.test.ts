import {it,expect} from 'vitest';
import {compareFunctions} from './schema-reconcile.ts';
it('detects changed permissions, definitions, missing and additional RPCs',()=>{
 const original={schema:'public',name:'fixture',args:'',checksum:'reviewed',definer:true,settings:['search_path=""'],anon:false,authenticated:false,service:true};
 expect(compareFunctions([original],[original])).toEqual([]);
 for(const actual of [[],[{...original,anon:true}],[{...original,checksum:'drift'}],[original,{...original,name:'unexpected'}]])expect(compareFunctions([original],actual)).toHaveLength(1);
});
