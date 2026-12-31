/** Local Expo Go launcher. Reads configuration only; never connects to the database. */
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import process from 'node:process';
import {publicAuthConfig} from '../packages/api-client/src/auth.ts';
import {developmentCredentials} from './db-cloud.ts';

const args=process.argv.slice(2);
assert.ok(args.every(arg=>['--check','--require-media'].includes(arg)),'Use --check and/or --require-media.');
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),manifest=JSON.parse(readFileSync(resolve(root,'package.json'),'utf8'));
assert.equal(process.versions.node,manifest.engines.node,'Use the repository-pinned Node version.');
const credentials=developmentCredentials(),config=publicAuthConfig(credentials.SUPABASE_DEV_URL,credentials.SUPABASE_DEV_PUBLISHABLE_KEY);
assert.ok(config,'The existing ignored development configuration must supply a public client key, never a secret key.');
assert.equal(config.url,'https://pdraombytacqqseueuvf.supabase.co');
const site=process.env.EXPO_PUBLIC_SITE_URL??'';
if(site){const url=new URL(site);assert.ok(url.protocol==='https:'&&url.pathname==='/'&&!url.username&&!url.password&&!url.search&&!url.hash,'Use an approved HTTPS API origin without a path.');}
if(args.includes('--require-media')||!args.includes('--check')){
 assert.ok(site,'Set EXPO_PUBLIC_SITE_URL to the approved HTTPS media API origin.');
 const response=await fetch(`${new URL(site).origin}/__acceptance`,{redirect:'error',signal:AbortSignal.timeout(15000)});
 assert.ok(response.ok,'HTTPS acceptance API is unreachable.');const ready=await response.json();
 assert.equal(ready.purpose,'iphone-media-acceptance');assert.equal(ready.project,'pdraombytacqqseueuvf');
 assert.equal(ready.upstreamReady,true,'Next media API must answer the authentication probe; proxy readiness alone is insufficient.');
}
process.stdout.write(`Pinned Node and designated Supabase public configuration verified. Optional media/preview: ${site?'configured':'not configured'}. No credentials printed.\n`);
if(!args.includes('--check')){
 const child=spawn(process.execPath,[resolve(root,'node_modules/expo/bin/cli'),'start','--lan','--port','8183','--clear','--go'],{cwd:resolve(root,'apps/mobile'),stdio:'inherit',env:{...process.env,EXPO_PUBLIC_SUPABASE_URL:config.url,EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:config.key,EXPO_PUBLIC_SITE_URL:site,EXPO_PUBLIC_MEDIA_DISCOVERY:'1'}});
 child.once('error',()=>{process.stderr.write('Could not start the installed Expo CLI. Run npm ci in the repository root.\n');process.exitCode=1;});
 child.once('exit',code=>{process.exitCode=code??1;});
}
