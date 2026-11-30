import { z } from 'zod';
export type { Database, Json } from './database.types';

// Do not coerce strings, round fractional cents or allow unsafe JS integers.
export const eurCentsSchema = z.number().int().nonnegative();
export type EurCents = z.infer<typeof eurCentsSchema>;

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
