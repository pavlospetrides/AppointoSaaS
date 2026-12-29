import { describe, expect, it } from 'vitest';
import { acceptGeneratedTypes, assertProject, cloudCommand, isRestAcceptanceFixture, isManagedAuthFixture, rejectStaleMigrations, replaySql, requirePinnedTarget, validateDatabaseUrl } from './db-cloud';
import type { DevelopmentTarget } from './db-cloud';

const ref = 'aaaaaaaaaaaaaaaaaaaa';
const target:DevelopmentTarget = { purpose:'development-synthetic-only',projectName:'rantelio',organizationName:'CPU Clinic',projectRef:ref,organizationId:'fixture-org' };
const project = { id:ref,name:'rantelio',organization_id:'fixture-org',status:'ACTIVE_HEALTHY' };
const organization = { id:'fixture-org',name:'CPU Clinic' };
describe('hosted development target boundary', () => {
  it('only accepts trusted reserved-domain Stage 0.7 fixtures',()=>{
      expect(isManagedAuthFixture({id:'fixture',email:'stage08-example@rantelio.invalid',metadata:{rantelio_stage_0_8_synthetic:true}})).toBe(true);
      expect(isManagedAuthFixture({id:'fixture',email:'stage08-example@real.example',metadata:{rantelio_stage_0_8_synthetic:true}})).toBe(false);
    expect(isManagedAuthFixture({id:'fixture',email:'stage07-example@rantelio.invalid',metadata:{rantelio_stage_0_7_synthetic:true}})).toBe(true);
    expect(isManagedAuthFixture({id:'fixture',email:'stage07-example@real.example',metadata:{rantelio_stage_0_7_synthetic:true}})).toBe(false);
    expect(isManagedAuthFixture({id:'fixture',email:'stage07-example@rantelio.invalid',metadata:{rantelio_stage_0_5_synthetic:true}})).toBe(false);
  });
  it('only accepts explicitly server-marked Stage 0.5 fixtures on the reserved domain',()=>{
    expect(isManagedAuthFixture({id:'fixture',email:'stage05-example@rantelio.invalid',metadata:{rantelio_stage_0_5_synthetic:true}})).toBe(true);
    expect(isManagedAuthFixture({id:'fixture',email:'stage05-example@real.example',metadata:{rantelio_stage_0_5_synthetic:true}})).toBe(false);
    expect(isManagedAuthFixture({id:'fixture',email:'stage05-example@rantelio.invalid',metadata:{rantelio_stage_0_4_synthetic:true}})).toBe(false);
  });
  it('only accepts explicitly server-marked Stage 0.4 fixtures on the reserved domain',()=>{
    expect(isManagedAuthFixture({id:'fixture',email:'stage04-example@rantelio.invalid',metadata:{rantelio_stage_0_4_synthetic:true}})).toBe(true);
    expect(isManagedAuthFixture({id:'fixture',email:'stage04-example@real.example',metadata:{rantelio_stage_0_4_synthetic:true}})).toBe(false);
    expect(isManagedAuthFixture({id:'fixture',email:'stage04-example@rantelio.invalid',metadata:{rantelio_stage_0_3_synthetic:true}})).toBe(false);
  });
  it('only permits explicitly server-marked, reserved-domain Stage 0.3 test identities', () => {
    expect(isManagedAuthFixture({ id:'fixture',email:'stage03-example@rantelio.invalid',metadata:{ rantelio_stage_0_3_synthetic:true } })).toBe(true);
    expect(isManagedAuthFixture({ id:'fixture',email:'real@example.com',metadata:{ rantelio_stage_0_3_synthetic:true } })).toBe(false);
    expect(isManagedAuthFixture({ id:'fixture',email:'stage03-example@rantelio.invalid',metadata:{ user_metadata:{ rantelio_stage_0_3_synthetic:true } } })).toBe(false);
  });
  it('cannot apply or resurrect a cached migration removed from the review tree', () => {
    expect(() => rejectStaleMigrations(['foundation.sql'],['foundation.sql','deleted.sql'])).toThrow();
    expect(() => rejectStaleMigrations(['foundation.sql'],['foundation.sql'])).not.toThrow();
  });
  it('requires an explicitly verified reference and organization, never a project-name guess', () => {
    expect(() => requirePinnedTarget({ ...target,projectRef:null })).toThrow();
    expect(() => requirePinnedTarget({ ...target,organizationId:null })).toThrow();
    expect(() => requirePinnedTarget({ ...target,organizationId:null,identitySource:'founder-confirmed-endpoint' })).not.toThrow();
    expect(() => requirePinnedTarget({ ...target,purpose:'production' })).toThrow();
  });
  it('rejects another project/organization or an unavailable project before SQL access', () => {
    expect(() => assertProject(target,project,organization)).not.toThrow();
    expect(() => assertProject(target,{ ...project,name:'TrustPay-2' },organization)).toThrow();
    expect(() => assertProject(target,{ ...project,id:'bbbbbbbbbbbbbbbbbbbb' },organization)).toThrow();
    expect(() => assertProject(target,project,{ ...organization,name:'Other organization' })).toThrow();
    expect(() => assertProject(target,{ ...project,status:'INACTIVE' },organization)).toThrow();
  });
  it('accepts only matching direct/session-pooler URLs and cannot weaken TLS via URL options', () => {
    expect(validateDatabaseUrl(`postgresql://postgres:fixture-password@db.${ref}.supabase.co:5432/postgres?sslmode=require`,ref)).not.toContain('sslmode');
    expect(validateDatabaseUrl(`postgresql://postgres.${ref}:fixture-password@aws-0-eu-west-1.pooler.supabase.com:5432/postgres`,ref)).toContain(ref);
    expect(() => validateDatabaseUrl('postgresql://postgres:fixture-password@db.bbbbbbbbbbbbbbbbbbbb.supabase.co/postgres',ref)).toThrow();
    expect(() => validateDatabaseUrl(`postgresql://postgres.${ref}:fixture-password@aws-0-eu-west-1.pooler.supabase.com:6543/postgres`,ref)).toThrow();
    expect(() => validateDatabaseUrl('postgresql://postgres:fixture-password@localhost/postgres',ref)).toThrow();
    for (const suffix of ['host=evil.example','user=other','password=other','port=5433','database=other','options=-c%20role=postgres','sslmode=no-verify','sslmode=require&sslmode=verify-full','sslrootcert=unreviewed']) expect(() => validateDatabaseUrl(`postgresql://postgres:fixture-password@db.${ref}.supabase.co:5432/postgres?${suffix}`,ref)).toThrow();
    expect(() => validateDatabaseUrl(`postgresql://postgres:fixture-password@db.${ref}.supabase.co:9999/postgres`,ref)).toThrow();
  });
  it('pins every hosted CLI operation and never permits reset, start, deployment or caller flags', () => {
    for (const action of ['history','preview','apply','types','types-check','advisors']) expect(cloudCommand(action,ref)).toContain(`--remote=${ref}`);
    for (const action of ['reset','start','deploy','--remote=other']) expect(() => cloudCommand(action,ref)).toThrow();
    expect(cloudCommand('preview',ref)).toContain('--dry-run');
    expect(cloudCommand('apply',ref)).toContain('--skip-vault');
    expect(cloudCommand('advisors',ref)).toContain('--fail-on');
  });
  it('removes only the reviewed outer migration transaction for rollback-only replay', () => {
    expect(replaySql('-- foundation\nbegin;\ncreate table public.example(id uuid);\ncommit;\n')).not.toContain('commit;');
    expect(() => replaySql('drop schema public cascade;')).toThrow();
    expect(() => replaySql('begin;\nbegin;\ncommit;')).toThrow();
  });
  it('rejects failed generation and absent/stale types without fabricating a schema', () => {
    expect(() => acceptGeneratedTypes('CLI failed','previous',false)).toThrow();
    const output = 'export type Database = { public: { Tables: {} } };\n';
    expect(() => acceptGeneratedTypes(output,null,true)).toThrow();
    expect(acceptGeneratedTypes(output,output,true)).toBe(output);
    expect(acceptGeneratedTypes(output.trimEnd()+'  \r\n',output,true)).toBe(output);
  });
});

it('recognizes retained synthetic REST accounts only with matching server nonce and reserved domain',()=>{
 const run='0123456789abcdef',user={email:`rest-race-${run}-0@rantelio.invalid`,metadata:{rantelio_rest_race:run}};
 expect(isRestAcceptanceFixture(user)).toBe(true);
 expect(isRestAcceptanceFixture({...user,email:user.email.replace('rantelio.invalid','real.example')})).toBe(false);
 expect(isRestAcceptanceFixture({...user,metadata:{}})).toBe(false);
 expect(isRestAcceptanceFixture({...user,metadata:{rantelio_rest_race:'fedcba9876543210'}})).toBe(false);
});
