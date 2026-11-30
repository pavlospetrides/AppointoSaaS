import type { ApiErrorCode } from '@rantelio/contracts';

// No transport, credentials, backend instance or fabricated responses at this stage.
export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ApiErrorCode; requestId: string } };
