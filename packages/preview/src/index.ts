import { providers, sampleDates, sampleTimes } from './data';
import type { Provider, Category } from './data';
export * from './data';
export {previewPlatformCategories} from './platform-taxonomy';
export type PreviewState = 'content' | 'loading' | 'empty' | 'error';
export type Filters = { query?: string; category?: Category | 'all'; city?: string; maxPriceCents?: number };
export type Draft = { providerId: string; serviceId: string; staffId: string; date: string; time: string };
export const createDraft = (providerId: string): Draft => ({ providerId, serviceId: '', staffId: '', date: '', time: '' });
export const parseEuroCents = (value:string):number | null => {
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  const cents = Number(`${match[1]}${(match[2] ?? '').padEnd(2,'0')}`);
  return Number.isSafeInteger(cents) ? cents : null;
};
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('el').trim();
export type ProviderResult = { provider: Provider; startingPriceCents: number };
export const findProviderResults = (filters: Filters = {}): ProviderResult[] => {
  const query = normalize(filters.query ?? '');
  return providers.flatMap(provider => {
    if (filters.city && filters.city !== provider.city) return [];
    if (filters.category && filters.category !== 'all' && provider.category !== filters.category) return [];
    const matchingServices = provider.services.filter(service => {
      const matches = normalize(`${provider.name} ${service.name.en} ${service.name.el}`).includes(query);
      return matches && (filters.maxPriceCents === undefined || (Number.isSafeInteger(filters.maxPriceCents) && filters.maxPriceCents >= 0 && service.priceCents <= filters.maxPriceCents));
    });
    return matchingServices.length ? [{ provider, startingPriceCents: Math.min(...matchingServices.map(service => service.priceCents)) }] : [];
  });
};
export const findProviders = (filters: Filters = {}): Provider[] => findProviderResults(filters).map(result => result.provider);
export const setService = (draft: Draft, serviceId: string): Draft => ({ ...draft, serviceId, staffId: '', time: '' });
export const setStaff = (draft: Draft, staffId: string): Draft => ({ ...draft, staffId, time: '' });
export const canReview = (draft: Draft): boolean => {
  const provider = providers.find(p => p.id === draft.providerId);
  const service = provider?.services.find(s => s.id === draft.serviceId);
  return !!service && (draft.staffId === 'any' || service.staffIds.includes(draft.staffId)) &&
    sampleDates.some(date => date === draft.date) && sampleTimes.some(time => time === draft.time);
};
export const toReview = (draft: Draft): { synthetic: true; committed: false; priceCents: number; startsAt: string } | null => {
  if (!canReview(draft)) return null;
  const service = providers.find(p => p.id === draft.providerId)!.services.find(s => s.id === draft.serviceId)!;
  // These fixed December fixtures use Cyprus UTC+02. This is not a scheduling engine.
  return { synthetic: true, committed: false, priceCents: service.priceCents, startsAt: new Date(`${draft.date}T${draft.time}:00+02:00`).toISOString() };
};
