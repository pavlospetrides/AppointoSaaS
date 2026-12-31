/** Offline safety checks only. This file must never execute proposal SQL. */
import {readFileSync} from 'node:fs';
import {it,expect} from 'vitest';
const sql=readFileSync('supabase/proposals/post-approval-business-edits.sql','utf8');
const baseline=readFileSync('supabase/proposals/published-business-updates.sql','utf8');
function body(source:string,name:string){const start=source.search(new RegExp(`create or replace function public\\.${name}\\(`,'i'));expect(start).toBeGreaterThanOrEqual(0);const match=/\bas\s+(\$[a-z_]*\$)([\s\S]*?)\1/i.exec(source.slice(start));expect(match).not.toBeNull();return match![2]!;}
const compact=(value:string)=>value.replace(/\s+/g,' ').trim().toLowerCase();
it('overrides only the four inspected functions without altering initial approval, verification or security objects',()=>{
 expect([...sql.matchAll(/create or replace function ([\w.]+)/gi)].map(m=>m[1])).toEqual(['public.save_business_profile','public.commit_business_media','public.commit_professional_photo','public.get_owner_business']);
 const statements=sql.replace(/--[^\n]*/g,'');
 expect(statements).not.toMatch(/\b(?:grant|revoke|alter table|create policy|drop policy|create trigger|create table|drop index)\b/i);
 expect(statements).not.toMatch(/update\s+public\.businesses|verification_state\s*=/i);
});
it.each(['commit_business_media','commit_professional_photo'])('preserves %s validation, owner/session guard and transactional replacement cleanup',name=>{
 const proposed=body(sql,name),previous=body(baseline,name);
 const validation=(text:string)=>compact(text.match(/if media is null[\s\S]*?end if;/i)![0]);
 expect(validation(proposed)).toBe(validation(previous));
 expect(proposed.indexOf('perform private.require_media_owner(business,actor,actor_session);')).toBeLessThan(proposed.indexOf('publish_now:='));
 expect(proposed).toContain("d.decision='approve'");
 expect(proposed).toContain('(publish_now or not m.approved)');
 expect(proposed).toContain(',approved) values(');expect(proposed).toContain(',publish_now);');
 expect(proposed.indexOf('insert into private.media_cleanup')).toBeLessThan(proposed.indexOf('delete from public.business_media'));
 expect(proposed.indexOf('delete from public.business_media')).toBeLessThan(proposed.indexOf('insert into public.business_media'));
 expect(proposed).toContain("jsonb_build_object('replacedPaths',replaced)");
 if(name==='commit_professional_photo')expect(proposed).toContain('s.id=professional and s.business_id=business and s.active');
 else expect(proposed).toContain("kind='gallery' and (select count(*) from public.business_media m where m.business_id=business and m.type='gallery')>=20");
});
it('keeps profile validation and initial/legacy review while applying approved-business saves directly',()=>{
 const profile=body(sql,'save_business_profile');
 expect(profile).toContain('perform private.require_profile_owner(business);');expect(profile).toContain('perform private.validate_business_profile(profile);');
 expect(profile).toContain("='published' and not exists(select 1 from private.publication_decisions");
 expect(profile).toContain("profile->'location'='null'::jsonb then raise exception 'VALIDATION'");
 expect(profile).toMatch(/else\s+perform private\.apply_business_profile\(business,profile\);\s+delete from private\.business_profile_changes/);
 expect(body(sql,'get_owner_business')).toContain("'postApprovalEditsEnabled',exists(");
});
it('limits historical media transition to active previously approved businesses and existing private objects',()=>{
 const transition=sql.split('do $transition$')[1]!;
 expect(transition).toContain("b.active and b.status in ('draft','published')");expect(transition).toContain("d.decision='approve'");
 expect(transition).toContain('order by b.id for update of b');expect(transition).toContain("o.bucket_id='business-media' and o.name=m.object_key");
 expect(transition).toContain('pending.staff_id is not distinct from old.staff_id');
 expect(transition).not.toContain('private.apply_business_profile');expect(transition).not.toMatch(/delete from private\.business_profile_changes/);
});
it('requires the read-only installation fingerprints before any replacement',()=>{
 const inspected=JSON.parse(readFileSync('docs/evidence/post-approval-edits/inspection.json','utf8')) as {proposalApplied:boolean;functions:{signature:string;md5:string}[]};
 expect(inspected.proposalApplied).toBe(false);expect(inspected.functions).toHaveLength(4);
 for(const f of inspected.functions)expect(sql).toContain(`md5(pg_get_functiondef('${f.signature}'::regprocedure))<>'${f.md5}'`);
 expect(sql.indexOf('$preflight$;')).toBeLessThan(sql.indexOf('CREATE OR REPLACE FUNCTION'));
});
