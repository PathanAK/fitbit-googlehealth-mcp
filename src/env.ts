export type Env = {
  TOKENS: KVNamespace;
  CACHE: KVNamespace;

  /** Google Health API (health.googleapis.com/v4) — the current backend. */
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;

  /**
   * IANA timezone used to resolve "today" for tools with an optional `date`.
   * Defaults to America/Los_Angeles when unset.
   */
  TIMEZONE?: string;

  MCP_SHARED_SECRET: string;
  ALLOWED_CIDRS: string;
};
