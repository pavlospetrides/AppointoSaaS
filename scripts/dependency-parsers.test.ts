import {it,expect} from 'vitest';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {JSDOM}=require('jsdom') as typeof import('jsdom');
it('parses and serializes malformed HTML through the actual upgraded JSDOM dependency',()=>{
 const dom=new JSDOM('<!doctype html><table><tr><td>safe &amp; text</table><svg><path id="icon"/></svg>');
 expect(dom.window.document.querySelector('td')?.textContent).toBe('safe & text');
 expect(dom.window.document.querySelector('path')?.namespaceURI).toBe('http://www.w3.org/2000/svg');
 expect(dom.serialize()).toContain('<tbody>');dom.window.close();
},30000);
