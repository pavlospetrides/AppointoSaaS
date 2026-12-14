/** One-time founder-approved additive installation on preserved existing data.
 * Does not relax db-cloud's synthetic-only replay/seed/general-apply guard. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import process from 'node:process';
import {cli,cloudCommand} from './db-cloud.ts';
import {hostedDb,hostedEnv,protectedSnapshot,canonicalSnapshot,onboardingProject} from './onboarding-hosted-support.ts';
const migration='20261214120000_business_setup_preferences.sql',checksum='63ae243bc4dbed0d86ecc0f61b76c79c427f592b27809c6f30389c082679e796';
assert.deepEqual(process.argv.slice(2),['--founder-approved',checksum]);
assert.equal(createHash('sha256').update(readFileSync('supabase/migrations/'+migration)).digest('hex'),checksum);
const before=JSON.parse(readFileSync('.tools/d022-hosted-before.json','utf8'));assert.equal(before.checksum,checksum);assert.equal(before.project,onboardingProject);assert.equal(onboardingProject,'pdraombytacqqseueuvf');
const db=hostedDb();await db.connect();
try{
 const history=(await db.query('select version,name from supabase_migrations.schema_migrations order by version')).rows;assert.deepEqual(history,before.history);assert.equal(history.length,54);
 assert.deepEqual(await protectedSnapshot(db),before.data);assert.deepEqual(await canonicalSnapshot(db),before.canonical);
 assert.equal((await db.query("select to_regclass('private.business_setup_preferences') object")).rows[0].object,null);
 const local=readdirSync('supabase/migrations').filter(file=>file.endsWith('.sql')).sort();assert.deepEqual(local.filter(file=>!history.some(row=>row.version===file.slice(0,14))),[migration]);
 for(const row of history)assert.ok(local.includes(row.version+'_'+row.name+'.sql'));
 // The founder explicitly approved this file/checksum on this existing-data
 // project. No previous migration, reset, replay, seed or Auth mutation occurs.
 const result=cli(cloudCommand('apply',onboardingProject),hostedEnv);
 writeFileSync('docs/evidence/d022-hosted/migration-apply.txt',result);process.stdout.write(result);
}finally{await db.end();}
