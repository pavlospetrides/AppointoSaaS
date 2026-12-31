/** Offline artifact verification and restore planning only. Never executes SQL or decrypts backups. */
import {createHash} from 'node:crypto';
import {readFileSync,lstatSync,realpathSync,createReadStream} from 'node:fs';
import {resolve,relative,isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {z} from 'zod';
import {requireTarget,deploymentTargets} from '../packages/api-client/src/deployment.ts';
import type {DeploymentTargets} from '../packages/api-client/src/deployment.ts';
const parts=['roles','schema','data','auth','storage-inventory','storage-objects','configuration'] as const;
export const backupManifestSchema=z.object({
 version:z.literal(1),sourceProject:z.string().regex(/^[a-z]{20}$/),createdAt:z.iso.datetime(),
 encryption:z.literal('external-authenticated-encryption'),keyReference:z.string().min(1).max(200),
 artifacts:z.array(z.object({part:z.enum(parts),path:z.string().min(1),bytes:z.number().int().positive(),sha256:z.string().regex(/^[a-f0-9]{64}$/)}).strict()).length(parts.length),
}).strict();
export async function verifyBackup(root:string,value:unknown){
 const manifest=backupManifestSchema.parse(value),base=realpathSync(root),seen=new Set<string>();
 if(new Set(manifest.artifacts.map(a=>a.part)).size!==parts.length)throw Error('INCOMPLETE_BACKUP');
 for(const artifact of manifest.artifacts){
  if(!/^[a-zA-Z0-9][a-zA-Z0-9/_.-]*\.age$/.test(artifact.path)||artifact.path.split('/').some(s=>s==='.'||s==='..')||seen.has(artifact.path))throw Error('UNSAFE_ARTIFACT_PATH');
  seen.add(artifact.path);const path=resolve(base,artifact.path),inside=relative(base,realpathSync(path));
  if(isAbsolute(inside)||inside.startsWith('..')||lstatSync(path).isSymbolicLink()||!lstatSync(path).isFile())throw Error('UNSAFE_ARTIFACT_PATH');
  const hash=createHash('sha256');let bytes=0;for await(const chunk of createReadStream(path)){bytes+=chunk.length;hash.update(chunk);}
  if(bytes!==artifact.bytes||hash.digest('hex')!==artifact.sha256)throw Error('BACKUP_INTEGRITY_FAILED');
 }
 return manifest;
}
export function restorePlan(source:string,environment:'staging'|'production',targets:DeploymentTargets=deploymentTargets){
 const target=requireTarget(environment,targets);
 if(target.projectRef===source||target.projectRef==='pdraombytacqqseueuvf')throw Error('ISOLATED_RESTORE_TARGET_REQUIRED');
 return {sourceProject:source,targetProject:target.projectRef,execution:'NOT_AUTHORIZED',order:['verify-offline-artifacts','approve-empty-isolated-target','decrypt-in-secure-runner','review-provider-managed-roles-auth','schema','data-auth','storage-via-authorized-api','verify-sequences-rls-acls-jobs','authenticated-journeys','owner-approve-traffic']};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const [command,root]=process.argv.slice(2);if(command!=='verify'||!root||process.argv.length!==4)throw Error('VERIFY_USAGE');
  const manifest=await verifyBackup(root,JSON.parse(readFileSync(resolve(root,'manifest.json'),'utf8')));
  console.log(JSON.stringify({verifiedArtifacts:manifest.artifacts.length,restoreRehearsed:false}));
 }catch{console.error('Offline backup verification blocked; details suppressed. See docs/runbooks/BACKUP_RESTORE.md.');process.exitCode=1;}
}
