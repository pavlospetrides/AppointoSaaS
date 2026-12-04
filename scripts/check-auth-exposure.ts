/** Check generated public artifacts without printing matching credentials. */
import { existsSync,readFileSync,readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import console from 'node:console';
import {execFileSync} from 'node:child_process';
import { developmentCredentials } from './db-cloud.ts';
const env=developmentCredentials();
const web=parseEnv(readFileSync('apps/web/.env.local','utf8'));
const configuredSecrets=['.env.local','apps/web/.env.local','apps/mobile/.env.local'].filter(existsSync).flatMap(path=>Object.entries(parseEnv(readFileSync(path,'utf8'))).filter(([name])=>/OPENAI_API_KEY|RESEND_API_KEY|EXPO_ACCESS_TOKEN|SERVICE_ROLE|SECRET_KEY|ACCESS_TOKEN|COOKIE_SECRET/.test(name)).map(([,value])=>value));
const privateValues=[...configuredSecrets,env.SUPABASE_DEV_SECRET_KEY,new URL(env.SUPABASE_DEV_DATABASE_URL!).password,decodeURIComponent(new URL(env.SUPABASE_DEV_DATABASE_URL!).password),web.RANTELIO_AUTH_COOKIE_SECRET].filter((v):v is string=>Boolean(v && v.length>=8));
let count=0;
function inspect(path:string){for(const entry of readdirSync(path,{withFileTypes:true})){const file=join(path,entry.name);if(entry.isDirectory())inspect(file);else {
  const content=readFileSync(file);
  // Hermes string tables concatenate unrelated SDK literals; textual token regexes
  // produce false positives there. Exact private-value bytes are checked in every file.
  const textArtifact=/\.(?:js|json|html|map|css)$/.test(file);
  if(privateValues.some(value=>content.includes(value)) || (textArtifact && /\bsb_secret_[a-zA-Z0-9_-]{20,}\b/.test(content.toString())))throw Error(`Privileged credential found in public artifact: ${file}`);count++;
}}}
for(const directory of ['apps/web/.next/static','apps/mobile/dist']){if(!existsSync(directory))throw Error('Both production builds are required before exposure verification.');inspect(directory);}
if(process.argv.includes('--staged')){
  const files=execFileSync('git',['diff','--cached','--name-only','--diff-filter=ACMR','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
  for(const file of files){const content=readFileSync(file);if(privateValues.some(value=>content.includes(value))||/\bsb_secret_[a-zA-Z0-9_-]{20,}\b/.test(content.toString()))throw Error(`Privileged credential found in staged file: ${file}`);}
  console.log(`Credential exposure check passed across ${files.length} staged files.`);
}
console.log(`Credential exposure check passed across ${count} public web/mobile artifacts. No credential values emitted.`);
