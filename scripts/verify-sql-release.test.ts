import {it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {verifySqlRelease} from './verify-sql-release.ts';
const path='supabase/migrations/20261215072705_fixture.sql',bytes=Buffer.from('select 1;\n');
const entry={path,sha256:createHash('sha256').update(bytes).digest('hex')};
it('rejects altered SQL bytes, omitted files, duplicate paths and path traversal offline',()=>{
 const manifest={migrations:[entry],proposals:[]};
 expect(verifySqlRelease(manifest,new Map([[path,bytes]])).execution).toBe('NONE');
 expect(()=>verifySqlRelease(manifest,new Map([[path,Buffer.from('select 2;\n')]]))).toThrow('SQL_CHECKSUM_MISMATCH');
 expect(()=>verifySqlRelease(manifest,new Map())).toThrow('SQL_INVENTORY_MISMATCH');
 expect(()=>verifySqlRelease(manifest,new Map([[path,bytes],['supabase/proposals/unreviewed.sql',bytes]]))).toThrow('SQL_INVENTORY_MISMATCH');
 for(const value of [{migrations:[entry,entry],proposals:[]},{migrations:[{...entry,path:'../../foreign.sql'}],proposals:[]}])expect(()=>verifySqlRelease(value,new Map([[path,bytes]]))).toThrow('UNSAFE_OR_DUPLICATE_SQL_PATH');
 expect(()=>verifySqlRelease({migrations:[],proposals:[entry]},new Map([[path,bytes]]))).toThrow('SQL_INVENTORY_MISMATCH');
});
it('prepares full FK actor coverage beyond the pending-only index, with bounded matching rollback',()=>{
 const up=readFileSync('supabase/proposals/production-fk-indexes.sql','utf8');
 const down=readFileSync('supabase/proposals/production-fk-indexes.rollback.sql','utf8');
 expect(up).toMatch(/create index readiness_management_intents_actor_id on private\.management_intents\(actor_id\);/);
 const created=[...up.matchAll(/create index (readiness_\w+) on /g)].map(m=>m[1]).sort();
 const removed=[...down.matchAll(/drop index private\.(readiness_\w+);/g)].map(m=>m[1]).sort();
 expect(created).toHaveLength(8);expect(removed).toEqual(created);
 expect(down).toContain("lock_timeout='3s'");expect(down).toContain("statement_timeout='60s'");
 const concurrent=readFileSync('supabase/release/fk-indexes.concurrent.sql','utf8');
 const concurrentDown=readFileSync('supabase/release/fk-indexes.concurrent.rollback.sql','utf8');
 expect([...concurrent.matchAll(/create index concurrently (readiness_\w+) on /g)].map(m=>m[1]).sort()).toEqual(created);
 expect([...concurrentDown.matchAll(/drop index concurrently private\.(readiness_\w+);/g)].map(m=>m[1]).sort()).toEqual(created);
 for(const sql of [concurrent,concurrentDown])expect(sql).not.toMatch(/^\s*(begin|commit);/im);
});
