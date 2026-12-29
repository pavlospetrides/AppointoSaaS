import { z } from 'zod';
export * from './business.ts';
export * from './platform-taxonomy.ts';
export * from './operations.ts';
export * from './booking.ts';
export * from './customer-booking.ts';
export * from './business-calendar.ts';
export type { Database, Json } from './database.types.ts';

// Do not coerce strings, round fractional cents or allow unsafe JS integers.
export const eurCentsSchema = z.number().int().nonnegative();
export type EurCents = z.infer<typeof eurCentsSchema>;

export const authAccessSchema = z.object({
  profile:z.object({ id:z.uuid(),displayName:z.string(),locale:z.enum(['en','el']) }),
  platformAdmin:z.boolean(),
  memberships:z.array(z.object({ businessId:z.uuid(),businessName:z.string(),role:z.enum(['owner','manager','staff']) })),
});
export type AuthAccess = z.infer<typeof authAccessSchema>;

export type ApiErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'VALIDATION'
  | 'NOT_FOUND'
  | 'SLOT_TAKEN'
  | 'PRICE_CHANGED'
  | 'POLICY_VIOLATION'
  | 'RATE_LIMITED'
  | 'TEMPORARY_FAILURE';
export * from './availability.ts';
export * from './availability-days.ts';
export * from './marketplace.ts';
export * from './customer-account.ts';
export * from './ai-search.ts';
export * from './notifications.ts';
export * from './admin-insights.ts';
export * from './privacy.ts';
export * from './onboarding.ts';
export * from './business-setup.ts';
export * from './business-updates.ts';

export * from './media-recovery.ts';
