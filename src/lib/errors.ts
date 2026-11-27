// ---------- Google Health API ----------

export class GoogleAuthError extends Error {
  readonly code = 'google_auth_error' as const;
  constructor(message: string) {
    super(message);
    this.name = 'GoogleAuthError';
  }
}

export class GoogleApiError extends Error {
  readonly code = 'google_api_error' as const;
  constructor(
    public readonly status: number,
    public readonly bodyText: string,
    public readonly endpoint?: string,
  ) {
    super(`Google Health API ${status} at ${endpoint ?? '<unknown>'}: ${bodyText.slice(0, 240)}`);
    this.name = 'GoogleApiError';
  }
}

export class GoogleRateLimitError extends Error {
  readonly code = 'google_rate_limit_error' as const;
  constructor(
    public readonly retryAfterSec: number,
    public readonly endpoint?: string,
  ) {
    super(
      `Google Health API rate limit exceeded at ${endpoint ?? '<unknown>'} (retry after ${retryAfterSec}s)`,
    );
    this.name = 'GoogleRateLimitError';
  }
}

/**
 * Thrown when a tool maps to a capability the active provider does not have
 * (e.g. Fitbit-only intraday detail levels, or a Google Health data type that
 * is read-only). Carries a suggestion so the model can self-correct instead of
 * retrying the same call.
 */
export class UnsupportedOperationError extends Error {
  readonly code = 'unsupported_operation' as const;
  constructor(
    message: string,
    public readonly suggestion?: string,
  ) {
    super(message);
    this.name = 'UnsupportedOperationError';
  }
}

// ---------- Tool result shaping ----------

export type ToolTextResult = {
  content: Array<{ type: 'text'; text: string }>;
  isError?: boolean;
};

export const RELOGIN_NEEDED_TEXT =
  'RE-LOGIN NEEDED: the connector can no longer read Google Health because its Google sign-in ' +
  'expired or was revoked. No data was read. Fix: on the laptop, in the fitbit-googlehealth-mcp ' +
  'folder, run `pnpm run setup:google` and approve access in the browser, then ask again. ' +
  'If this happens about every 7 days, the OAuth consent screen is still in "Testing" — publish ' +
  'it to "In production" at https://console.cloud.google.com/auth/audience.';

export function toolErrorResult(err: unknown): ToolTextResult {
  // Auth failures get one fixed message: no raw upstream text, no token detail.
  if (err instanceof GoogleAuthError || (err instanceof GoogleApiError && err.status === 401)) {
    return { content: [{ type: 'text', text: RELOGIN_NEEDED_TEXT }], isError: true };
  }
  const message = err instanceof Error ? err.message : String(err);
  let hint = '';
  if (err instanceof GoogleRateLimitError) {
    hint = `\n\nHint: retry after ${err.retryAfterSec}s.`;
  } else if (err instanceof UnsupportedOperationError && err.suggestion) {
    hint = `\n\nHint: ${err.suggestion}`;
  }
  return {
    content: [{ type: 'text', text: `Error: ${message}${hint}` }],
    isError: true,
  };
}
