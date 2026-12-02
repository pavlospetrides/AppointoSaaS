import type { ApiErrorCode } from '@rantelio/contracts';
export { listPublicBusinesses,getPublicBusiness,listPublicCategories } from './catalogue';

export { createSecureSessionStorage } from './secure-session-storage';
export type { SecureKeyValue } from './secure-session-storage';
export { authNextPath, authFailure, parseAuthCallback, publicAuthConfig, developmentAuthUrl } from './auth';
export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ApiErrorCode; requestId: string } };
export { searchAvailableAppointments } from './availability';
export * from './booking';
export * from './customer-booking';
