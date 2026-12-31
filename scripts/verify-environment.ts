/** Offline preflight. Never loads local credentials or contacts providers. */
import {pathToFileURL} from 'node:url';
import process from 'node:process';
import console from 'node:console';
import {verifyEnvironment} from '../packages/api-client/src/environment-preflight.ts';
export {verifyEnvironment};

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{const platform=process.argv[2];if(platform!=='web'&&platform!=='mobile')throw Error('PLATFORM_REQUIRED');console.log(`Offline ${platform} preflight passed: ${verifyEnvironment(platform,process.env)}`);}
 catch{console.error('Environment preflight blocked. Check approved targets and scoped variables in docs/STAGING.md; values suppressed.');process.exitCode=1;}
}
