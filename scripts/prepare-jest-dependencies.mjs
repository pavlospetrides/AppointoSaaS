import {buildSync} from 'esbuild';
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {mkdirSync} from 'node:fs';
/** Jest30 cannot require ESM in its VM; compile the real patched dependency for tests only. */
export function prepareJestDependencies(mobileRoot){
 const req=createRequire(resolve(mobileRoot,'package.json'));
 const svg=req.resolve('react-native-svg/package.json');
 const entry=createRequire(svg).resolve('css-select');
 const outfile=resolve(mobileRoot,'.expo/jest/css-select.cjs');mkdirSync(dirname(outfile),{recursive:true});
 buildSync({entryPoints:[entry],outfile,bundle:true,platform:'node',format:'cjs',target:'node24',legalComments:'inline',logLevel:'error'});
 return outfile;
}
