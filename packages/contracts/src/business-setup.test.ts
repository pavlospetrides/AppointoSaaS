import {it,expect} from 'vitest';
import {cardStyleSchema,scheduleBatchSchema} from './business-setup';
it('keeps four independent validated colors and rejects unreadable text',()=>{
 expect(cardStyleSchema.parse({background:'#ffffff',text:'#111111',pattern:'#abcdef',strap:'#345678'}).pattern).toBe('#abcdef');
 expect(cardStyleSchema.safeParse({background:'#ffffff',text:'#eeeeee',pattern:'#abcdef',strap:'#345678'}).success).toBe(false);
 expect(cardStyleSchema.safeParse({background:'#ffffff',text:'#111111',pattern:'url(evil)',strap:'#345678'}).success).toBe(false);
});
it('rejects duplicate schedule targets before a batch mutation',()=>{const row={locationId:'10000000-0000-4000-8000-000000000001',staffId:null,intervals:[]};expect(scheduleBatchSchema.safeParse([row,row]).success).toBe(false);});
