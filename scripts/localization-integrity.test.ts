import {it,expect} from 'vitest';
import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
it('ships Unicode UI source without encoding replacement characters or question-mark corruption',()=>{
 const broken:string[]=[];
 function inspect(root:string){for(const item of readdirSync(root,{withFileTypes:true})){
  const path=join(root,item.name);if(item.isDirectory())inspect(path);
  else if(/\.tsx?$/.test(path)&&!path.includes('.test.')){const text=readFileSync(path,'utf8');if(/\?{4,}|\uFFFD/u.test(text))broken.push(path);}
 }}
 for(const root of ['apps/mobile/src','apps/web/src','packages/i18n/src'])inspect(root);
 expect(broken).toEqual([]);
});
