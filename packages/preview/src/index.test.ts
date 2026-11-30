import { describe, expect, it } from 'vitest';
import { findProviders, findProviderResults, providers, setService, setStaff, canReview, createDraft, toReview, parseEuroCents } from './index';

describe('isolated synthetic discovery', () => {
  it('quotes the cheapest matching service and excludes unrelated cheaper services', () => {
    expect(findProviderResults({ query: 'colour' }).map(r => [r.provider.id, r.startingPriceCents])).toEqual([['forma', 6500]]);
    expect(findProviderResults({ query: 'colour', maxPriceCents: 6400 })).toEqual([]);
    expect(findProviderResults({ query: 'colour', maxPriceCents: 6500 })[0]?.startingPriceCents).toBe(6500);
    expect(findProviderResults({ query: 'βαφη' })[0]?.startingPriceCents).toBe(6500);
  });
  it('preserves provider-level starting prices without a service query', () => {
    for (const filters of [{}, { query: '   ' }, { category: 'hair' as const }, { city: 'limassol' }, { query: 'Forma Studio' }, { maxPriceCents: 1500 }]) {
      for (const result of findProviderResults(filters)) {
        expect(result.startingPriceCents).toBe(Math.min(...result.provider.services.map(s => s.priceCents)));
      }
    }
  });
  it('sorts matching prices differently from unrelated provider minimums without mutating inventory', () => {
    const results = findProviderResults({ query: 'co' });
    expect(results.sort((a,b) => a.startingPriceCents - b.startingPriceCents).map(r => [r.provider.id, r.startingPriceCents])).toEqual([['paws', 1200], ['luma', 2500], ['forma', 6500]]);
    expect(providers[0]?.services).toHaveLength(2);
    expect(findProviders()[0]).toBe(providers[0]);
  });
  it('parses exact decimal budgets including Greek comma notation', () => {
    expect(parseEuroCents('18.90')).toBe(1890);
    expect(parseEuroCents('18,9')).toBe(1890);
    expect(parseEuroCents('0')).toBe(0);
    expect(parseEuroCents('1.999')).toBeNull();
    expect(parseEuroCents('-1')).toBeNull();
    expect(findProviders({ maxPriceCents:parseEuroCents('18.9')! }).map(p => p.id)).toEqual(['forma','paws']);
  });
  it('matches the selected service price, not an unrelated cheap service', () => {
    expect(findProviders({ query: 'colour', maxPriceCents: 1500 })).toEqual([]);
    expect(findProviders({ query: 'haircut', maxPriceCents: 1500 }).map(p => p.id)).toEqual(['forma']);
  });
  it('matches Greek without accents and category filters', () => {
    expect(findProviders({ query: 'κουρεμα' }).map(p => p.id)).toEqual(['forma']);
    expect(findProviders({ category: 'fitness' }).map(p => p.id)).toEqual(['motion']);
    expect(findProviders({ query: 'does-not-exist' })).toEqual([]);
  });
  it('can be widened only by explicit filter changes', () => {
    expect(findProviders({ city: 'paphos' })).toEqual([]);
    expect(findProviders({ city: 'limassol', category: 'pets' }).map(p => p.id)).toEqual(['paws']);
  });
  it('labels every inventory row synthetic and has unique public IDs', () => {
    expect(providers.every(p => p.synthetic)).toBe(true);
    expect(new Set(providers.map(p => p.id)).size).toBe(providers.length);
  });
});

describe('preview review, never a reservation', () => {
  it('requires a valid service, qualified staff, date and sample time', () => {
    const draft = createDraft('forma');
    expect(canReview(draft)).toBe(false);
    const selected = { ...setService(draft, 'cut'), staffId: 'alex', date: '2026-12-02', time: '10:00' };
    expect(canReview(selected)).toBe(true);
    expect(canReview({ ...selected, staffId: 'unknown' })).toBe(false);
    expect(canReview({ ...selected, time: '03:17' })).toBe(false);
    expect(canReview({ ...selected, date: 'invalid' })).toBe(false);
  });
  it('invalidates dependent selections when the service or staff changes', () => {
    const selected = { ...createDraft('forma'), serviceId: 'cut', staffId: 'alex', date: '2026-12-02', time: '10:00' };
    expect(setService(selected, 'colour')).toMatchObject({ serviceId: 'colour', staffId: '', time: '' });
    expect(setStaff(selected, 'any')).toMatchObject({ staffId: 'any', time: '' });
  });
  it('rejects fabricated URL selections and exposes only an uncommitted review', () => {
    expect(toReview({ ...createDraft('forma'), serviceId: 'foreign' })).toBeNull();
    const review = toReview({ ...createDraft('forma'), serviceId: 'cut', staffId: 'any', date: '2026-12-02', time: '10:00' });
    expect(review).toMatchObject({ synthetic: true, committed: false, priceCents: 1500, startsAt: '2026-12-02T08:00:00.000Z' });
    expect(review).not.toHaveProperty('reference');
  });
});
