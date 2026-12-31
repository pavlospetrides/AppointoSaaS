/** Server-side development tooling only. No local stack, reset or implicit target. */
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseEnv } from 'node:util';
import process from 'node:process';
import console from 'node:console';
import pg from 'pg';
import { createClient } from '@supabase/supabase-js';

export type DevelopmentTarget = { purpose:string; projectName:string; organizationName:string; projectRef:string | null; organizationId:string | null; identitySource?:string };
type Credentials = Record<string,string | undefined>;
const root = resolve(dirname(fileURLToPath(import.meta.url)),'..');
const fixtureIds = Array.from({ length:6 },(_,i) => `10000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`);
export function developmentCredentials():Credentials {
  const target = JSON.parse(readFileSync(join(root,'supabase/development.json'),'utf8')) as DevelopmentTarget;
  requirePinnedTarget(target);
  const path = join(root,'.env.rantelio-dev.local');
  if (existsSync(path)) return parseEnv(readFileSync(path,'utf8'));
  const supplied = parseEnv(readFileSync(join(root,'.env.local'),'utf8'));
  if (supplied.SUPABASE_URL !== `https://${target.projectRef}.supabase.co`) throw new Error('Supplied environment does not match the pinned development endpoint.');
  return { SUPABASE_DEV_PRESERVED_AUTH_IDS:supplied.SUPABASE_DEV_PRESERVED_AUTH_IDS, SUPABASE_DEV_URL:supplied.SUPABASE_URL,SUPABASE_DEV_DATABASE_URL:supplied.DATABASE_URL,SUPABASE_DEV_SECRET_KEY:supplied.SUPABASE_SECRET_KEY,SUPABASE_DEV_PUBLISHABLE_KEY:supplied.SUPABASE_PUBLISHABLE_KEY };
}
/** Server-marked retained REST acceptance history only; never matches ordinary accounts. */
export function isRestAcceptanceFixture(user:{email:string;metadata:Record<string,unknown>}){
 const run=user.metadata.rantelio_rest_race;
 return typeof run==='string'&&/^[a-f0-9]{16}$/.test(run)&&new RegExp(`^rest-race-${run}-[0-9]+@rantelio\\.invalid$`).test(user.email);
}
export function isManagedAuthFixture(user:{ id:string; email:string; metadata:Record<string,unknown> }):boolean {
  return (fixtureIds.includes(user.id) && user.email === `fictional-${fixtureIds.indexOf(user.id)+1}@rantelio.invalid` && user.metadata.rantelio_stage_0_2_synthetic === true)
    || (/^stage03-[a-z0-9-]+@rantelio\.invalid$/.test(user.email) && user.metadata.rantelio_stage_0_3_synthetic === true)
    || (/^stage04-[a-z0-9-]+@rantelio\.invalid$/.test(user.email) && user.metadata.rantelio_stage_0_4_synthetic === true)
    || (/^stage05-[a-z0-9-]+@rantelio\.invalid$/.test(user.email) && user.metadata.rantelio_stage_0_5_synthetic === true)
    || (/^stage07-[a-z0-9-]+@rantelio\.invalid$/.test(user.email) && user.metadata.rantelio_stage_0_7_synthetic === true)
    || isRestAcceptanceFixture(user)
    || (/^stage08-[a-z0-9-]+@rantelio\.invalid$/.test(user.email) && user.metadata.rantelio_stage_0_8_synthetic === true);
}

export function requirePinnedTarget(target: DevelopmentTarget): asserts target is DevelopmentTarget & { projectRef:string } {
  if (target.purpose !== 'development-synthetic-only' || target.projectName !== 'rantelio' || target.organizationName !== 'CPU Clinic' || !target.projectRef || !/^[a-z]{20}$/.test(target.projectRef) || (!target.organizationId && target.identitySource !== 'founder-confirmed-endpoint')) throw new Error('CPU Clinic / rantelio development identity must be explicitly confirmed and pinned before any network operation.');
}
export function assertProject(target: DevelopmentTarget, project: { id?:string; name?:string; organization_id?:string; status?:string }, organization: { id?:string; name?:string }) {
  requirePinnedTarget(target);
  if (project.id !== target.projectRef || project.name !== target.projectName || (target.organizationId && project.organization_id !== target.organizationId) || organization.id !== project.organization_id || organization.name?.toLowerCase() !== target.organizationName.toLowerCase() || project.status !== 'ACTIVE_HEALTHY') throw new Error('Project identity/organization/health does not match the founder-designated development target.');
}
export function validateDatabaseUrl(raw: string, ref: string): string {
  const url = new URL(raw);
  const direct = url.hostname === `db.${ref}.supabase.co` && decodeURIComponent(url.username) === 'postgres' && (!url.port || url.port === '5432');
  const pooler = /^[a-z0-9.-]+\.pooler\.supabase\.com$/.test(url.hostname) && decodeURIComponent(url.username) === `postgres.${ref}` && (url.port === '5432' || !url.port);
  if (!['postgres:','postgresql:'].includes(url.protocol) || (!direct && !pooler) || url.pathname !== '/postgres' || !url.password) throw new Error('Use only the pinned development direct/session-pooler database URL.');
  // node-postgres parses query parameters into effective connection settings.
  // Reject overrides (including duplicate keys), not merely the visible URL host.
  const keys = [...url.searchParams.keys()];
  if (new Set(keys).size !== keys.length || keys.some(key => key !== 'sslmode') || (url.searchParams.has('sslmode') && !['require','verify-ca','verify-full'].includes(url.searchParams.get('sslmode')!)) || url.hash) throw new Error('Connection query/fragment overrides are not permitted.');
  url.searchParams.delete('sslmode'); // Caller enforces pinned CA and verify-full.
  return url.toString();
}
export function cloudCommand(action: string, ref: string): string[] {
  if (!/^[a-z]{20}$/.test(ref)) throw new Error('Invalid project reference.');
  const remote = `--remote=${ref}`;
  switch (action) {
    case 'history': return ['migration','list',remote];
    case 'preview': return ['db','push',remote,'--dry-run','--skip-vault'];
    case 'apply': return ['db','push',remote,'--skip-vault','--yes'];
    case 'types': case 'types-check': return ['gen','types','typescript',remote,'--schema','public'];
    case 'advisors': return ['db','advisors',remote,'--fail-on','warn'];
    default: throw new Error('Unknown hosted development action; reset/start/deploy are never allowed.');
  }
}
export function acceptGeneratedTypes(output:string, previous:string | null, check:boolean):string {
  if (!output.includes('export type Database =') || !output.includes('Tables:')) throw new Error('No generated database types returned; existing file preserved.');
  const normalized = output.replace(/\r\n/g,'\n').replace(/[ \t]+$/gm,'').trimEnd()+'\n';
  if (check && previous?.replace(/\r\n/g,'\n') !== normalized) throw new Error('Generated types are missing or stale.');
  return normalized;
}
export function replaySql(sql:string):string {
  if (sql.match(/^begin;$/gm)?.length !== 1 || sql.match(/^commit;$/gm)?.length !== 1) throw new Error('Replay requires the reviewed single-transaction migration shape.');
  return sql.replace(/^begin;$/m,'').replace(/^commit;$/m,'');
}
export function rejectStaleMigrations(local:string[], cached:string[]):void {
  if (cached.some(file => file.endsWith('.sql') && !local.includes(file))) throw new Error('Temporary CLI workspace contains a migration removed from the review tree; inspect it before proceeding.');
}

/** Server tooling only: callers performing an approved non-fixture migration must supply their own exact-file/baseline guards. */
export function cli(args:string[], credentials:Credentials = {}):string {
  const workdir = join(tmpdir(),`rantelio-cloud-${createHash('sha256').update(root).digest('hex').slice(0,12)}`);
  mkdirSync(join(workdir,'supabase'),{ recursive:true });
  for (const entry of ['config.jsonc','migrations']) if (existsSync(join(root,'supabase',entry))) cpSync(join(root,'supabase',entry),join(workdir,'supabase',entry),{ recursive:true });
  rejectStaleMigrations(readdirSync(join(root,'supabase/migrations')),readdirSync(join(workdir,'supabase/migrations')));
  const allowed = new Set(['PATH','SYSTEMROOT','WINDIR','COMSPEC','PATHEXT','TEMP','TMP','HOME','USERPROFILE','APPDATA','LOCALAPPDATA']);
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => allowed.has(key.toUpperCase())));
  if (credentials.SUPABASE_DEV_ACCESS_TOKEN) env.SUPABASE_ACCESS_TOKEN = credentials.SUPABASE_DEV_ACCESS_TOKEN;
  const actualArgs = [...args];
  if (credentials.SUPABASE_DEV_DATABASE_URL) {
    const target = JSON.parse(readFileSync(join(root,'supabase/development.json'),'utf8')) as DevelopmentTarget;
    requirePinnedTarget(target);
    const url = new URL(validateDatabaseUrl(credentials.SUPABASE_DEV_DATABASE_URL,target.projectRef));
    env.PGPASSWORD = decodeURIComponent(url.password); url.password = '';
    url.searchParams.set('sslmode','verify-full');
    url.searchParams.set('sslrootcert',join(root,'supabase/certs/supabase-root-2021.crt'));
    env.PGSSLMODE = 'verify-full'; env.PGSSLROOTCERT = join(root,'supabase/certs/supabase-root-2021.crt');
    const index = actualArgs.findIndex(arg => arg === `--remote=${target.projectRef}`);
    if (index >= 0) actualArgs[index] = `--remote=${url.toString()}`;
  }
  const result = spawnSync(process.execPath,[join(root,'node_modules/supabase/dist/supabase.js'),...actualArgs,'--workdir',workdir],{ cwd:workdir,env,encoding:'utf8',maxBuffer:32*1024*1024 });
  if (result.status !== 0) throw new Error(`Supabase CLI ${args.slice(0,2).join(' ')} failed (exit ${result.status ?? 'unavailable'}); credentials and connection dumps suppressed.`);
  if (args[0] === 'migration' && args[1] === 'new') {
    for (const file of readdirSync(join(workdir,'supabase/migrations'))) if (!existsSync(join(root,'supabase/migrations',file))) cpSync(join(workdir,'supabase/migrations',file),join(root,'supabase/migrations',file));
  }
  return result.stdout + (args[0] === 'db' && ['push','advisors'].includes(args[1] ?? '') ? result.stderr : '');
}
async function management(path:string, token:string) {
  const response = await fetch(`https://api.supabase.com/v1/${path}`,{ headers:{ Authorization:`Bearer ${token}` },signal:AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`Development identity verification unavailable (HTTP ${response.status}).`);
  return response.json();
}
export async function assertSyntheticDatabase(client:pg.Client):Promise<number> {
  // Stage 1.4 founder exception: explicitly allowlisted pre-existing Auth accounts are
  // preserved, never treated as fixtures. Only the ignored local server environment holds IDs.
  const preserved=(developmentCredentials().SUPABASE_DEV_PRESERVED_AUTH_IDS??'').split(',').filter(Boolean);
  if(preserved.some(id=>!/^[a-f0-9-]{36}$/.test(id)))throw Error('Invalid preserved account allowlist');
  const tables = await client.query<{ tablename:string }>("select tablename from pg_tables where schemaname = 'public'");
  const baseline = ['profiles','categories','businesses','business_members','locations','services','staff','staff_services','staff_locations','service_locations','location_hours','staff_hours','closures','staff_time_off','booking_settings','business_media'];
  const expected = new Set([...baseline,'invitations','appointments','appointment_events','favorites','reviews','review_reports','customer_requests','notifications']);
  if (tables.rows.some(row => !expected.has(row.tablename))) throw new Error('Unexpected public tables; inspect non-empty development project before proceeding.');
  const users = await client.query<{ id:string; email:string; metadata:Record<string,unknown> }>('select id,email,raw_app_meta_data as metadata from auth.users');
  if (users.rows.some(row => !isManagedAuthFixture(row)&&!preserved.includes(row.id))) throw new Error('Project contains non-fixture Auth users; no mutation permitted.');
  if (tables.rows.length) {
    if (baseline.some(name => !tables.rows.some(row => row.tablename === name))) throw new Error('Partially populated schema requires review; never reset it.');
    const businesses = await client.query<{ id:string; slug:string; name:string; status:string; active:boolean; created_by:string }>('select id,slug,name,status,active,created_by from public.businesses');
    if (businesses.rows.some(row => !(['fictional-cedar-studio','fictional-orbit-coaching'].includes(row.slug) && ['30000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002'].includes(row.id))
      && !(row.slug === `pending-${row.id}` && row.status === 'draft' && row.name.startsWith('Fictional ') && users.rows.some(user => user.id === row.created_by && (user.metadata.rantelio_stage_0_3_synthetic === true || user.metadata.rantelio_stage_0_4_synthetic === true || user.metadata.rantelio_stage_0_5_synthetic === true || user.metadata.rantelio_stage_0_7_synthetic === true)))
      && !(/^stage04-[a-z0-9-]+$/.test(row.slug) && row.name.startsWith('Fictional Stage04') && users.rows.some(user=>user.id===row.created_by && user.metadata.rantelio_stage_0_4_synthetic===true))
      && !(/^stage05-[a-z0-9-]+$/.test(row.slug) && row.name.startsWith('Fictional Stage05') && users.rows.some(user=>user.id===row.created_by && user.metadata.rantelio_stage_0_5_synthetic===true))
      && !(/^stage07-[a-z0-9-]+$/.test(row.slug) && row.name.startsWith('Fictional Stage07') && users.rows.some(user=>user.id===row.created_by && user.metadata.rantelio_stage_0_7_synthetic===true))
      && !(row.status==='draft'&&row.active===false&&users.rows.some(user=>user.id===row.created_by&&isRestAcceptanceFixture(user)&&row.slug===`rest-race-${user.metadata.rantelio_rest_race}`&&row.name===`Synthetic REST race ${user.metadata.rantelio_rest_race}`))
      && !(/^stage08-[a-z0-9-]+$/.test(row.slug) && row.name.startsWith('Fictional Stage08') && users.rows.some(user=>user.id===row.created_by && user.metadata.rantelio_stage_0_8_synthetic===true)))) throw new Error('Non-fixture business data found; no mutation permitted.');
  } else if (users.rows.length) throw new Error('Fresh baseline requires an empty development project.');
  const media = await client.query<{ count:string }>('select count(*) from storage.objects');
  if (media.rows[0]?.count !== '0') {
    const supported = await client.query<{ exists:boolean }>("select to_regclass('private.media_cleanup') is not null as exists");
    if (!supported.rows[0]?.exists) throw new Error('Stored objects require explicit inspection; no mutation permitted.');
    const unexpected = await client.query<{ count:string }>(`select count(*) from storage.objects o where o.bucket_id<>'business-media' or not exists(
      select 1 from public.businesses b where split_part(o.name,'/',1)=b.id::text and o.name ~ ('^'||b.id::text||'/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(jpg|png|webp)$')
      and (exists(select 1 from public.business_media m where m.business_id=b.id and m.object_key=o.name)
        or exists(select 1 from private.media_cleanup q where q.business_id=b.id and q.object_path=o.name)))`);
    if (unexpected.rows[0]?.count !== '0') throw new Error('Non-fixture or untracked stored objects require explicit inspection; no mutation permitted.');
  }
  return tables.rows.length;
}
async function replay(client:pg.Client) {
  if (await assertSyntheticDatabase(client) !== 0) throw new Error('Replay is only permitted on a confirmed empty development database; no destructive reset is available.');
  const migrations = readdirSync(join(root,'supabase/migrations')).filter(name => /^\d{14}_.+\.sql$/.test(name)).sort();
  await client.query('begin');
  try {
    for (const file of migrations) await client.query(replaySql(readFileSync(join(root,'supabase/migrations',file),'utf8')));
    const count = await client.query<{ count:string }>("select count(*) from pg_tables where schemaname = 'public'");
    if (count.rows[0]?.count !== '19') throw new Error('Current migration replay did not create exactly 19 application tables.');
  } finally { await client.query('rollback'); }
  if (await assertSyntheticDatabase(client) !== 0) throw new Error('Replay rollback did not preserve the empty baseline.');
  console.log('Fresh empty-baseline DDL replay and rollback passed.');
}
async function seed(client:pg.Client, target:DevelopmentTarget, credentials:Credentials) {
  if (await assertSyntheticDatabase(client) < 16) throw new Error('Apply the verified foundation before seeding.');
  if (credentials.SUPABASE_DEV_URL !== `https://${target.projectRef}.supabase.co` || !credentials.SUPABASE_DEV_SECRET_KEY) throw new Error('Matching development API URL and server-only secret key required for supported Auth Admin seeding.');
  const admin = createClient(credentials.SUPABASE_DEV_URL,credentials.SUPABASE_DEV_SECRET_KEY,{ auth:{ persistSession:false,autoRefreshToken:false,detectSessionInUrl:false } });
  for (const [i,id] of fixtureIds.entries()) {
    const existing = await admin.auth.admin.getUserById(id);
    if (existing.data.user) {
      if (existing.data.user.email !== `fictional-${i+1}@rantelio.invalid` || existing.data.user.app_metadata.rantelio_stage_0_2_synthetic !== true) throw new Error('Synthetic Auth identity collision; no overwrite allowed.');
      continue;
    }
    if (existing.error && existing.error.status !== 404) throw new Error('Auth Admin inspection failed.');
    const result = await admin.auth.admin.createUser({ id,email:`fictional-${i+1}@rantelio.invalid`,email_confirm:true,app_metadata:{ rantelio_stage_0_2_synthetic:true },user_metadata:{ synthetic:true } });
    if (result.error) throw new Error('Synthetic Auth Admin creation failed; retry is idempotent and existing accounts will not be overwritten.');
  }
  await client.query(readFileSync(join(root,'supabase/seed.sql'),'utf8'));
  if (existsSync(join(root,'supabase/seed-business-profile.sql'))) await client.query(readFileSync(join(root,'supabase/seed-business-profile.sql'),'utf8'));
  console.log('Supported Auth Admin fixtures and idempotent synthetic SQL seed applied.');
}
async function testDatabase(client:pg.Client) {
  if (await assertSyntheticDatabase(client) < 16) throw new Error('Seeded development baseline required.');
  for (const file of readdirSync(join(root,'supabase/tests')).filter(name => name.endsWith('.test.sql')).sort()) {
  const results = await client.query(readFileSync(join(root,'supabase/tests',file),'utf8')) as unknown as pg.QueryResult[];
  const lines = results.flatMap(result => result.rows.flatMap(row => Object.values(row).filter((value):value is string => typeof value === 'string')));
  const failures = lines.filter(line => /^not ok\b|^Bail out!/m.test(line));
  const passed = lines.filter(line => /^ok\s+\d+\b/.test(line)).length;
  if (failures.length) console.error([...failures,...lines.filter(line => /^#/.test(line))].join('\n'));
  if (failures.length || !passed || !lines.some(line => /^1\.\.\d+$/.test(line))) throw new Error(`Database TAP suite failed (${failures.length} failure lines; ${passed} passes).`);
  console.log(`Database pgTAP ${file}: ${passed} assertions passed under administrator/anon/authenticated roles; fixtures rolled back.`);
  }
}
async function checkMigrationHistory(client:pg.Client) {
  const expected = readdirSync(join(root,'supabase/migrations')).filter(file => /^\d{14}_.+\.sql$/.test(file)).sort().map(file => ({ version:file.slice(0,14),name:file.slice(15,-4) }));
  const actual = await client.query<{ version:string; name:string }>('select version,name from supabase_migrations.schema_migrations order by version');
  if (actual.rows.length !== expected.length || actual.rows.some((row,index) => row.version !== expected[index]?.version || row.name !== expected[index]?.name)) throw new Error('Hosted/local migration history differs; inspect pending/unexpected migrations before completion.');
  console.log(`Hosted migration history matches all ${expected.length} version-controlled migrations.`);
}
async function main() {
  const [action = '', name, ...extra] = process.argv.slice(2);
  if (extra.length) throw new Error('Arbitrary CLI flags are not allowed.');
  if (action === 'new') {
    if (!name || !/^[a-z][a-z0-9_]{0,63}$/.test(name)) throw new Error('Provide a snake_case migration name.');
    console.log(cli(['migration','new',name])); return;
  }
  if (name || !['inspect','replay','seed','test','verify','history','preview','apply','types','types-check','advisors'].includes(action)) throw new Error('Unknown development command; local hosting/reset/deployment are prohibited.');
  const target = JSON.parse(readFileSync(join(root,'supabase/development.json'),'utf8')) as DevelopmentTarget;
  requirePinnedTarget(target);
  const credentials = developmentCredentials();
  if (credentials.SUPABASE_DEV_ACCESS_TOKEN) {
    const project = await management(`projects/${target.projectRef}`,credentials.SUPABASE_DEV_ACCESS_TOKEN);
    const organization = await management(`organizations/${project.organization_id}`,credentials.SUPABASE_DEV_ACCESS_TOKEN);
    assertProject(target,project,organization);
  } else if (target.identitySource !== 'founder-confirmed-endpoint') throw new Error('Management access or explicit founder-confirmed endpoint binding is required.');
  if (['history','preview','types','types-check','advisors'].includes(action)) {
    const output = cli(cloudCommand(action,target.projectRef),credentials);
    if (action.startsWith('types')) {
      const path = join(root,'packages/contracts/src/database.types.ts');
      const previous = existsSync(path) ? readFileSync(path,'utf8') : null;
      const generated = acceptGeneratedTypes(output,previous,action === 'types-check');
      if (action === 'types') { writeFileSync(path+'.tmp',generated); renameSync(path+'.tmp',path); }
    } else console.log(output);
    return;
  }
  if (!credentials.SUPABASE_DEV_DATABASE_URL) throw new Error('A direct/session-pooler development database URL is required for Docker-free SQL verification.');
  const url = validateDatabaseUrl(credentials.SUPABASE_DEV_DATABASE_URL,target.projectRef);
  const ca = readFileSync(credentials.SUPABASE_DEV_CA_FILE ?? join(root,'supabase/certs/supabase-root-2021.crt'),'utf8');
  const client = new pg.Client({ connectionString:url,ssl:{ rejectUnauthorized:true,ca },application_name:'rantelio-stage-0.2-dev',statement_timeout:30000,lock_timeout:5000,connectionTimeoutMillis:15000 });
  await client.connect();
  try {
    const count = await assertSyntheticDatabase(client);
    if (action === 'inspect') console.log(`Founder-pinned CPU Clinic / rantelio endpoint verified; ${count} application tables; only synthetic fixtures and explicitly preserved Auth accounts; no unapproved business records or stored objects.`);
    if (action === 'replay') await replay(client);
    if (action === 'apply') { if (count === 0) await replay(client); console.log(cli(cloudCommand('apply',target.projectRef),credentials)); }
    if (action === 'seed') await seed(client,target,credentials);
    if (action === 'verify') await checkMigrationHistory(client);
    if (action === 'test' || action === 'verify') await testDatabase(client);
    if (action === 'verify') { console.log(cli(cloudCommand('history',target.projectRef),credentials)); console.log(cli(cloudCommand('advisors',target.projectRef),credentials)); const output = cli(cloudCommand('types-check',target.projectRef),credentials); const file = join(root,'packages/contracts/src/database.types.ts'); acceptGeneratedTypes(output,existsSync(file)?readFileSync(file,'utf8'):null,true); }
  } finally { await client.query('rollback').catch(()=>undefined); await client.end(); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => { console.error(error instanceof Error && !('code' in error) ? error.message : 'Hosted database action failed; connection details and credentials suppressed.'); process.exitCode = 1; });
}
