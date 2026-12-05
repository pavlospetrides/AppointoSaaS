import {describe,it,expect} from 'vitest';
import {privacyCommandSchema,privacyAdminCommandSchema,privacyExportPageSchema} from './privacy.ts';
const actor='10000000-0000-4000-8000-000000000001';
describe('privacy boundary',()=>{
 it('requires explicit current-policy confirmation and caller identity',()=>{
  const q={operation:'submit',expectedActorId:actor,kind:'deletion',retryKey:actor,confirmation:true,policyVersion:'2026-12-05'};
  expect(privacyCommandSchema.safeParse(q).success).toBe(true);
  for(const bad of [{...q,confirmation:false},{...q,policyVersion:'old'},{...q,targetUserId:actor},{...q,body:'private clinical notes'}])expect(privacyCommandSchema.safeParse(bad).success).toBe(false);
 });
 it('bounds export category, pagination and actor-owned request identifiers',()=>{
  const q={operation:'export',expectedActorId:actor,requestId:actor,category:'bookings',offset:0};
  expect(privacyCommandSchema.safeParse(q).success).toBe(true);
  for(const bad of [{...q,category:'auth.sessions'},{...q,offset:10001},{...q,offset:-1},{...q,limit:100000}])expect(privacyCommandSchema.safeParse(bad).success).toBe(false);
 });
 it('requires reviewed state, reason, correlation and deletion confirmation',()=>{
  const q={operation:'executeDeletion',expectedActorId:actor,requestId:actor,expectedState:'approved',reason:'Reviewed account and operational obligations',correlationId:actor,confirmation:true};
  expect(privacyAdminCommandSchema.safeParse(q).success).toBe(true);
  for(const bad of [{...q,reason:''},{...q,confirmation:false},{...q,targetUserId:actor},{...q,expectedState:null}])expect(privacyAdminCommandSchema.safeParse(bad).success).toBe(false);
 });
 it('bounds JSON page size and rejects credentials at envelope level',()=>{
  const q={format:'rantelio-personal-data-v1',category:'bookings',generatedAt:'2026-12-05T05:00:00Z',expiresAt:'2026-12-05T05:10:00Z',rows:[],nextOffset:null};
  expect(privacyExportPageSchema.safeParse(q).success).toBe(true);
  expect(privacyExportPageSchema.safeParse({...q,rows:Array(101).fill({})}).success).toBe(false);
  expect(privacyExportPageSchema.safeParse({...q,access_token:'secret'}).success).toBe(false);
 });
});
