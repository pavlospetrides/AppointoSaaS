import { describe,it,expect } from 'vitest';
import { eurosToCents,cyprusLocalToUtc } from './operations';
describe('operational input conversion',()=>{
  it('converts decimal EUR exactly without rounding or accepting invalid prices',()=>{
    expect(eurosToCents('19.99')).toBe(1999);expect(eurosToCents('0,05')).toBe(5);expect(eurosToCents('1000000.00')).toBe(100000000);
    for(const input of ['-1','1.999','1e2','','NaN','1000000.01'])expect(()=>eurosToCents(input)).toThrow();
  });
  it('resolves winter/summer and rejects invalid calendar dates',()=>{
    expect(cyprusLocalToUtc('2026-01-15T09:30')).toBe('2026-01-15T07:30:00.000Z');
    expect(cyprusLocalToUtc('2026-07-15T09:30')).toBe('2026-07-15T06:30:00.000Z');
    expect(()=>cyprusLocalToUtc('2026-02-30T09:30')).toThrow();
  });
  it('rejects the Cyprus spring gap even with a supplied offset',()=>{
    for(const offset of [undefined,120,180])expect(()=>cyprusLocalToUtc('2026-03-29T03:30',offset)).toThrow();
  });
  it('requires explicit valid offset to disambiguate the autumn fold',()=>{
    expect(()=>cyprusLocalToUtc('2026-10-25T03:30')).toThrow();
    expect(cyprusLocalToUtc('2026-10-25T03:30',180)).toBe('2026-10-25T00:30:00.000Z');
    expect(cyprusLocalToUtc('2026-10-25T03:30',120)).toBe('2026-10-25T01:30:00.000Z');
    expect(()=>cyprusLocalToUtc('2026-07-15T09:30',120)).toThrow();
  });
});
