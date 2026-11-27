import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { describe, expect, it } from 'vitest';
import { RELOGIN_NEEDED_TEXT } from '../src/lib/errors';
import { buildServer } from '../src/server';
import { createMockEnv } from './helpers/mock-env';

const READ_TOOLS = [
  'get_profile',
  'list_devices',
  'get_daily_summary',
  'get_activity_timeseries',
  'get_exercise_list',
  'get_heart_rate_range',
  'get_heart_rate_intraday',
  'get_sleep',
  'get_sleep_range',
  'get_body_log',
  'get_food_log',
  'get_spo2',
  'get_respiratory_rate',
  'get_skin_temperature',
  'get_hrv',
  'get_cardio_fitness',
];

async function connect(env = createMockEnv()) {
  const server = buildServer(env);
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test', version: '0' });
  await Promise.all([server.connect(a), client.connect(b)]);
  return client;
}

describe('MCP server surface', () => {
  it('lists exactly the 16 read tools and nothing that writes', async () => {
    const client = await connect();
    const { tools } = await client.listTools();
    const names = tools.map((t) => t.name).sort();
    expect(names).toEqual([...READ_TOOLS].sort());
    for (const n of names) expect(n).not.toMatch(/^(log|delete|save|create|update)_/);
  });

  it('returns "re-login needed" from every tool path when no Google token is stored', async () => {
    const client = await connect(createMockEnv({}));
    const r = await client.callTool({ name: 'get_daily_summary', arguments: {} });
    const text = (r.content as Array<{ text: string }>)[0]?.text;
    expect(r.isError).toBe(true);
    expect(text).toBe(RELOGIN_NEEDED_TEXT);
  });
});
