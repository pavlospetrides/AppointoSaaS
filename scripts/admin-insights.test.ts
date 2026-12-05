import {describe,it,expect} from 'vitest';
import {readInsightsJson} from '../apps/web/src/insights/read-json';
describe('administration HTTP body boundary',()=>{
 it('cancels chunked bodies at the byte cap before reading the rest',async()=>{
  let cancelled=false;const request=new Request('https://rantelio.invalid/api/admin',{method:'POST',body:new ReadableStream({start(c){c.enqueue(new TextEncoder().encode('α'.repeat(4100)));},cancel(){cancelled=true;}}),duplex:'half'} as RequestInit);
  await expect(readInsightsJson(request)).rejects.toThrow('TOO_LARGE');expect(cancelled).toBe(true);
 });
 it('accepts a bounded multi-chunk JSON payload without requiring content length',async()=>{
  const bytes=new TextEncoder().encode('{"reason":"Ελεγμένο"}');const request=new Request('https://rantelio.invalid/api/admin',{method:'POST',body:new ReadableStream({start(c){c.enqueue(bytes.slice(0,14));c.enqueue(bytes.slice(14));c.close();}}),duplex:'half'} as RequestInit);
  await expect(readInsightsJson(request)).resolves.toEqual({reason:'Ελεγμένο'});
 });
 it('rejects malformed or absent JSON',async()=>{
  await expect(readInsightsJson(new Request('https://rantelio.invalid',{method:'POST',body:'{'}))).rejects.toThrow();
  await expect(readInsightsJson(new Request('https://rantelio.invalid',{method:'POST'}))).rejects.toThrow('VALIDATION');
 });
});
