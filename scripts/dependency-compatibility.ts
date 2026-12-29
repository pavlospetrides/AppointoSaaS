/** Compile transitive parser declarations with skipLibCheck:false, independently of app tsconfigs. */
import {JSDOM} from 'jsdom';
import {parse,serialize} from 'parse5';
import {selectAll} from 'css-select';
const dom=new JSDOM('<p>compatibility</p>');
const document=dom.window.document;
const serialized:string=serialize(parse(document.documentElement.outerHTML));
const matches=selectAll('p',[]);
export const dependencyTypes={serialized,matches};
dom.window.close();
