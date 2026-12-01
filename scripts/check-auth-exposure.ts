/** Check generated public artifacts without printing matching credentials. */
import { existsSync,readFileSync,readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import console from 'node:console';
import { developmentCredentials } from './db-cloud.ts';
const env=developmentCredentials();
const web=parseEnv(readFileSync('apps/web/.env.local','utf8'));
const privateValues=[env.SUPABASE_DEV_SECRET_KEY,new URL(env.SUPABASE_DEV_DATABASE_URL!).password,decodeURIComponent(new URL(env.SUPABASE_DEV_DATABASE_URL!).password),web.RANTELIO_AUTH_COOKIE_SECRET].filter((v):v is string=>Boolean(v && v.length>=8));
let count=0;
function inspect(path:string){for(const entry of readdirSync(path,{withFileTypes:true})){const file=join(path,entry.name);if(entry.isDirectory())inspect(file);else {
  const content=readFileSync(file);
  // Hermes string tables concatenate unrelated SDK literals; textual token regexes
  // produce false positives there. Exact private-value bytes are checked in every file.
  const textArtifact=/\.(?:js|json|html|map|css)$/.test(file);
  if(privateValues.some(value=>content.includes(value)) || (textArtifact && /\bsb_secret_[a-zA-Z0-9_-]{20,}\b/.test(content.toString())))throw Error(`Privileged credential found in public artifact: ${file}`);count++;
}}}
for(const directory of ['apps/web/.next/static','apps/mobile/dist']){if(!existsSync(directory))throw Error('Both production builds are required before exposure verification.');inspect(directory);}
console.log(`Credential exposure check passed across ${count} public web/mobile artifacts. No credential values emitted.`);
