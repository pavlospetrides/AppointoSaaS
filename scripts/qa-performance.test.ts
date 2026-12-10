import {describe,it,expect} from 'vitest';
import {summarizeSamples,runBoundedSamples} from './qa-performance.ts';

describe('hosted benchmark evidence',()=>{
 it('reports the full latency tail and separates rate-limit failures',()=>{
  expect(summarizeSamples([{ms:10,error:null},{ms:20,error:null},{ms:30,error:'RATE_LIMITED'},{ms:100,error:'network'}])).toEqual({samples:4,meanMs:40,medianMs:25,p95Ms:100,maxMs:100,errors:2,errorRate:0.5,rateLimited:1,rateLimitRate:0.25});
 });
 it('bounds actual in-flight work and retains a failed sample',async()=>{
  let active=0,maximum=0;
  const samples=await runBoundedSamples(9,3,async index=>{
   active++;maximum=Math.max(maximum,active);
   await new Promise(resolve=>setTimeout(resolve,1));active--;
   if(index===4)throw Error('network');
   return {error:null};
  });
  expect(maximum).toBe(3);expect(samples).toHaveLength(9);
  expect(samples.filter(s=>s.error)).toHaveLength(1);
 });
});
