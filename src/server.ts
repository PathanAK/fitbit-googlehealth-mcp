import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Env } from './env';
import { setTimeZone } from './lib/date';
import { GoogleHealthProvider } from './providers/google-health';
import type { HealthProvider } from './providers/types';
import { registerAllTools } from './tools';

/** Google Health is the only backend; the legacy Fitbit Web API path was removed. */
export function buildProvider(env: Env): HealthProvider {
  return new GoogleHealthProvider(env);
}

export function buildServer(env: Env): McpServer {
  // Tools resolve "today" against this; it must be set before any tool runs.
  setTimeZone(env.TIMEZONE);

  const server = new McpServer({
    name: 'fitbit-googlehealth-mcp',
    version: '0.2.0',
  });
  registerAllTools(server, buildProvider(env), env);
  return server;
}
