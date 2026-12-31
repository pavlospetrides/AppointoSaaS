import type { ApiErrorCode } from '@rantelio/contracts';
export { listPublicBusinesses,getPublicBusiness,listPublicCategories } from './catalogue';
export {listPlatformCategories} from './platform-taxonomy';

export { createSecureSessionStorage } from './secure-session-storage';
export type { SecureKeyValue } from './secure-session-storage';
export { authNextPath, authFailure, parseAuthCallback, publicAuthConfig, developmentAuthUrl, registrationMetadata, resolvePostAuthDestination, getPostAuthDestination } from './auth';
export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ApiErrorCode; requestId: string } };
export { searchAvailableAppointments } from './availability';
export {getAvailabilityDays,AvailabilityDaysError} from './availability-days';
export * from './booking';
export * from './customer-booking';
export {businessCalendarRequest,getBusinessCalendar,getBusinessAppointment,getBusinessCustomers,getManagementAvailability,getManagementRecovery} from './business-calendar';
export {getBusinessCalendarRange} from './business-calendar-range';
export {offerBookingPrint,claimBookingPrint,claimManagementBookingPrint} from './booking-print';
export {readManagementMarker,writeManagementMarker,clearManagementMarker,managementMarkerKey,managementMarkerSchema} from './management-marker';
export type {ManagementMarkerRecord} from './management-marker';
export {canonicalBookingUrl} from './booking-link';
export * from './marketplace';
export * from './customer-account.ts';
export {invalidateAccount,subscribeAccount} from './account-events.ts';
export * from './ai-assistant';
export * from './notifications.ts';
export * from './privacy';
export * from './onboarding';
export * from './business-setup';

export {discoveryArea} from './marketplace';

export * from './deployment.ts';
