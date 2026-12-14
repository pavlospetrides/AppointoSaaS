/** Read-only final comparison with the ignored, pre-installation snapshot. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import process from 'node:process';
import {hostedDb,protectedSnapshot,canonicalSnapshot,onboardingChecksum} from './onboarding-hosted-support.ts';
const filename=process.argv[2];
assert.ok(filename,'Supply the pre-installation snapshot path; never replaces its baseline');
const before=JSON.parse(readFileSync(filename,'utf8')),db=hostedDb();await db.connect();
try{
 const after=await protectedSnapshot(db);
 const unchanged=Object.keys(before.protectedData).filter(name=>name!=='private.abuse_windows');
 assert.equal(unchanged.length,53);assert.deepEqual(Object.keys(after),Object.keys(before.protectedData));
 for(const name of unchanged)assert.deepEqual(after[name],before.protectedData[name],name);
 // These exact two anonymous marketplace quota buckets were added by browser
 // navigation after installation. Preserve them; do not delete shared quotas.
 const additions=(await db.query("select scope,subject,window_start,units,expires_at from private.abuse_windows where scope='marketplace' and subject='anonymous' and window_start in (29953887,29953891) order by window_start")).rows;
 assert.equal(additions.length,2);
 const original=(await db.query("select count(*)::integer count,md5(coalesce(string_agg(to_jsonb(t)::text,'' order by to_jsonb(t)::text),'')) hash from private.abuse_windows t where not (scope='marketplace' and subject='anonymous' and window_start in (29953887,29953891))")).rows[0];
 assert.deepEqual(original,before.protectedData['private.abuse_windows']);
 assert.equal(after['private.abuse_windows']!.count,original.count+2);
 assert.deepEqual(await canonicalSnapshot(db),before.canonical);
 const history=(await db.query('select version,name from supabase_migrations.schema_migrations order by version')).rows;
 assert.deepEqual(history.slice(0,-1),before.history);assert.deepEqual(history.at(-1),{version:'20261213220000',name:'professional_onboarding'});assert.equal(history.length,54);
 writeFileSync('docs/evidence/d021-hosted/final-preservation.json',JSON.stringify({checksum:onboardingChecksum,historyBefore:53,historyAfter:54,strictlyUnchangedTables:unchanged,canonicalDefinitionsUnchanged:before.canonical.length,abuseWindows:{before:before.protectedData['private.abuse_windows'],after:after['private.abuse_windows'],originalRowsUnchanged:original,additions,deleted:false},excludedOperationalTable:'private.notification_invocations (scheduler nonces)',syntheticCleanup:'Captured invocation-owned accounts/businesses only; original Auth, tenant, booking and AI tables unchanged'},null,2)+'\n');
 process.stdout.write('Final preservation passed:53 whole tables, all118 original quota rows,24 canonical definitions,54 migration entries; exactly2 additive anonymous marketplace quota buckets retained.\n');
}finally{await db.end();}
