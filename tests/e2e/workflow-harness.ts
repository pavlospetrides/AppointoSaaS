import {build} from 'vite';
import {resolve} from 'node:path';
import {readFile} from 'node:fs/promises';
let cached:Promise<string>|undefined;
export const workflowHarness=()=>cached??=render();
async function render(){
 const root=process.cwd(),aliases=resolve(root,'tests/e2e/calendar-harness');
 const output=await build({configFile:false,logLevel:'error',resolve:{alias:[{find:'next/navigation',replacement:resolve(root,'tests/e2e/workflow-harness/navigation.ts')},{find:'next/link',replacement:resolve(aliases,'link.tsx')},{find:'next/image',replacement:resolve(aliases,'image.tsx')}]},define:{'process.env.NODE_ENV':'"production"','process.env':'{}'},build:{write:false,lib:{entry:resolve(root,'tests/e2e/workflow-harness/entry.tsx'),name:'WorkflowFixture',formats:['iife']}}});
 if(!Array.isArray(output)&&!('output' in output))throw Error('Missing fixture output');
 const bundle=(Array.isArray(output)?output[0]!:output).output.find(item=>item.type==='chunk');if(!bundle||bundle.type!=='chunk')throw Error('Missing fixture bundle');
 const css=(await readFile(resolve(root,'apps/web/app/globals.css'),'utf8')).replace(/@import[^;]+;/g,'');
 return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script>${bundle.code.replace(/<\/script/gi,'<\\/script')}</script></body></html>`;
}
