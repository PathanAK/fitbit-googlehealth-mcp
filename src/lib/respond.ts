/**
 * Response shaping for the read tools.
 *
 * Two rules from the PRD live here:
 *  - A day with nothing synced yet must say so plainly, never look like zeros.
 *  - An auth failure must always surface as "re-login needed", never be
 *    swallowed into an empty result.
 */

import { GoogleApiError, GoogleAuthError } from './errors';

/** Keys that carry identifiers, not measurements, so they never count as data. */
const NON_DATA_KEYS = new Set(['logId', 'min', 'max']);

/**
 * True when the payload holds at least one real measurement: a finite,
 * non-zero number anywhere under a measurement key. An all-zero payload is
 * treated as "nothing synced", because a genuine day with literally zero of
 * everything does not happen on a worn tracker.
 */
export function hasData(value: unknown, key?: string): boolean {
  if (key && NON_DATA_KEYS.has(key)) return false;
  if (typeof value === 'number') return Number.isFinite(value) && value !== 0;
  if (Array.isArray(value)) return value.some((v) => hasData(v));
  if (value && typeof value === 'object') {
    return Object.entries(value).some(([k, v]) => hasData(v, k));
  }
  return false;
}

export function notSyncedText(what: string, when: string): string {
  return (
    `NOT SYNCED YET: Google Health has no ${what} data for ${when}. ` +
    'The Fitbit Air syncs through the Google Health app on the phone; open the app to sync, ' +
    'then ask again. Treat this as missing data, not as zero.'
  );
}

/**
 * Standard read-tool result. `structured` must match the tool's outputSchema;
 * when it holds no measurements the text content is replaced by a clear
 * "not synced yet" message so the model cannot mistake it for zeros.
 */
export function dataResult<S extends Record<string, unknown>>(
  structured: S,
  text: unknown,
  what: string,
  when: string,
) {
  const body = hasData(structured) ? JSON.stringify(text, null, 2) : notSyncedText(what, when);
  return {
    structuredContent: structured,
    content: [{ type: 'text' as const, text: body }],
  };
}

/** The token is gone, expired or revoked: nothing can be read until re-login. */
export function isAuthFailure(err: unknown): boolean {
  return err instanceof GoogleAuthError || (err instanceof GoogleApiError && err.status === 401);
}

/**
 * `.catch()` handler for optional sub-requests: tolerate an unavailable
 * metric, but always re-throw an auth failure so it reaches the user.
 */
export function softFail<T>(fallback: T): (err: unknown) => T {
  return (err) => {
    if (isAuthFailure(err)) throw err;
    return fallback;
  };
}
