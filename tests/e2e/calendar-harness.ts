import {build} from 'vite';
import {resolve} from 'node:path';
import {readFile} from 'node:fs/promises';
let cached:Promise<string>|undefined;
/** Isolated browser shell; no production route, auth override, or test data ships. */
export function calendarHarness(){return cached??=render();}
async function render(){
 const root=process.cwd(),directory=resolve(root,'tests/e2e/calendar-harness');
 const output=await build({configFile:false,logLevel:'error',resolve:{alias:[
  {find:/.*\/auth\/client$/,replacement:resolve(directory,'auth.tsx')},
  {find:'next/navigation',replacement:resolve(directory,'navigation.ts')},
  {find:'next/link',replacement:resolve(directory,'link.tsx')},
  {find:'next/image',replacement:resolve(directory,'image.tsx')},
 ]},define:{'process.env.NODE_ENV':'"production"','process.env':'{}'},build:{write:false,lib:{entry:resolve(directory,'entry.tsx'),name:'CalendarFixture',formats:['iife']}}});
 if(!Array.isArray(output)&&!('output' in output))throw Error('Unexpected fixture build');
 const bundle=(Array.isArray(output)?output[0]!:output).output.find(item=>item.type==='chunk');if(!bundle||bundle.type!=='chunk')throw Error('No fixture bundle');
 const css=(await readFile(resolve(root,'apps/web/app/globals.css'),'utf8')).replace(/@import[^;]+;/g,'');
 return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body><div id="root"></div><script>${bundle.code.replace(/<\/script/gi,'<\\/script')}</script></body></html>`;
}
