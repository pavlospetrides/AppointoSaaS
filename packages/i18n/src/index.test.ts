import { describe,expect,it } from 'vitest';
import { en,el,localDate,money } from './index';

describe('Greek/English presentation', () => {
  it('has a nonempty Greek translation for every English key', () => {
    expect(Object.keys(el).sort()).toEqual(Object.keys(en).sort());
    expect(Object.values(el).every(value => typeof value === 'string' && value.trim().length > 0)).toBe(true);
  });
  it('formats integer EUR prices and Cyprus local time without device-zone dependence', () => {
    expect(money(1500,'en')).toContain('15');
    expect(money(1500,'el')).toContain('15');
    expect(money(1550,'en')).toContain('15.50');
    expect(localDate('2026-12-02T08:00:00Z','en',true)).toContain('10:00');
    expect(localDate('2026-12-02T08:00:00Z','el',true)).toContain('10:00');
  });
});
