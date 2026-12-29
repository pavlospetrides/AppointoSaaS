import {it,expect,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {runMediaCleanup} from './media-cleanup-job.ts';
const path='10000000-0000-4000-8000-000000000001/20000000-0000-4000-8000-000000000001.jpg';
it('claims a fenced identity before Storage removal, then acknowledges; duplicate paths execute once',async()=>{
 const calls:string[]=[];expect(await runMediaCleanup({claim:async()=>{calls.push('claim');return [path,path];},remove:async()=>{calls.push('remove');},acknowledge:async()=>{calls.push('ack');}})).toBe(1);expect(calls).toEqual(['claim','remove','ack']);
});
it('never acknowledges a failed Storage delete or retries indefinitely',async()=>{
 const acknowledge=vi.fn(),remove=vi.fn().mockRejectedValue(Error('network'));
 await expect(runMediaCleanup({claim:async()=>[path],remove,acknowledge})).rejects.toThrow('network');expect(remove).toHaveBeenCalledTimes(1);expect(acknowledge).not.toHaveBeenCalled();
});
it('rejects invalid/oversized claims before any destructive operation',async()=>{
 const remove=vi.fn(),acknowledge=vi.fn();for(const result of [[path,'../foreign'],Array(21).fill(path),null])await expect(runMediaCleanup({claim:async()=>result,remove,acknowledge})).rejects.toThrow('INVALID_CLEANUP_CLAIM');expect(remove).not.toHaveBeenCalled();
});
it('prepares business-locked permanent deletion fencing without changing approval predicates',()=>{
 const sql=readFileSync('supabase/proposals/production-media-cleanup-fence.sql','utf8');expect(sql).toContain('for update skip locked');expect(sql).toContain('not exists(select 1 from public.business_media');expect(sql).toContain('enable row level security');expect(sql.match(/MEDIA_OPERATION_RETIRED/g)).toHaveLength(4);expect(sql.match(/INSPECTED_FUNCTION_CHANGED/g)).toHaveLength(4);expect(sql).toContain('to service_role');expect(sql).toContain('private.publication_decisions');
 const rollback=readFileSync('supabase/proposals/production-media-cleanup-fence.rollback.sql','utf8');expect(rollback).toContain('RETIRED_IDENTITIES_EXIST');
});
