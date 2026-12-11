/** Local inventory only. Deliberately has no network, credential loading or mutation command. */
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join,dirname,resolve} from 'node:path';
import process from 'node:process';
import console from 'node:console';
import {deploymentTargets} from '../packages/api-client/src/deployment.ts';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
export function migrationInventory(){
 return readdirSync(join(root,'supabase/migrations')).filter(x=>/^\d{14}_[a-z0-9_]+\.sql$/.test(x)).sort().map(file=>({file,version:file.slice(0,14),sha256:createHash('sha256').update(readFileSync(join(root,'supabase/migrations',file))).digest('hex')}));
}
export function stagingPlan(){
 return {environment:'staging',backendMode:deploymentTargets.staging.backendMode,projectRef:deploymentTargets.staging.projectRef,
  remoteOperations:false,blocked:!deploymentTargets.staging.siteOrigin,migrations:migrationInventory(),
  hazards:['shared-backend-preserved-data-no-reset-or-replay'],seedRecipe:'supabase/staging/seed.json',
  deferredPreProduction:['isolated-staging-infrastructure','isolated-backup-restoration-rehearsal'],
  next:'Approve web/native distribution identities and execution per docs/STAGING.md. No new Supabase project, migration replay or shared worker reconfiguration.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(stagingPlan(),null,2));
