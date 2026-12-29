import {it,expect} from 'vitest';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {verifyBackup,restorePlan} from './backup-readiness.ts';
import {deploymentTargets} from '../packages/api-client/src/deployment.ts';
it('detects missing, duplicate, corrupt and escaping backup artifacts without restoring anything',async()=>{
 const root=mkdtempSync(join(tmpdir(),'rantelio-backup-'));
 try{
  const bytes=Buffer.from('synthetic ciphertext fixture; not a real encrypted backup');
  const artifacts=['roles','schema','data','auth','storage-inventory','storage-objects','configuration'].map(part=>{
   const path=`${part}.age`;writeFileSync(join(root,path),bytes);return {part,path,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
  });
  const manifest={version:1,sourceProject:'pdraombytacqqseueuvf',createdAt:'2026-12-29T12:00:00Z',encryption:'external-authenticated-encryption',keyReference:'synthetic-fixture-only',artifacts};
  expect((await verifyBackup(root,manifest)).artifacts).toHaveLength(7);
  await expect(verifyBackup(root,{...manifest,artifacts:artifacts.slice(1)})).rejects.toThrow();
  await expect(verifyBackup(root,{...manifest,artifacts:artifacts.map((a,i)=>i===0?{...a,path:'../foreign.age'}:a)})).rejects.toThrow('UNSAFE_ARTIFACT_PATH');
  writeFileSync(join(root,'data.age'),'corrupt');await expect(verifyBackup(root,manifest)).rejects.toThrow('BACKUP_INTEGRITY_FAILED');
 }finally{rmSync(root,{recursive:true,force:true});}
});
it('blocks restore into source, development or unprovisioned destinations',()=>{
 expect(()=>restorePlan('pdraombytacqqseueuvf','staging')).toThrow('ENVIRONMENT_NOT_PROVISIONED');
 const targets={...deploymentTargets,staging:{...deploymentTargets.staging,projectRef:'abcdefghijklmnopqrst',siteOrigin:'https://restore.rantelio.invalid'}};
 expect(()=>restorePlan('abcdefghijklmnopqrst','staging',targets)).toThrow('ISOLATED_RESTORE_TARGET_REQUIRED');
 expect(restorePlan('pdraombytacqqseueuvf','staging',targets).execution).toBe('NOT_AUTHORIZED');
});
