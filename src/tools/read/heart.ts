import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { Env } from '../../env';
import { cacheKey, getCached } from '../../lib/cache';
import { assertIsoDate, normalizeRange, today } from '../../lib/date';
import { toolErrorResult } from '../../lib/errors';
import { dataResult } from '../../lib/respond';
import type { HealthProvider } from '../../providers/types';
import {
  HeartRateDaySchema,
  HeartRateIntradaySchema,
  IntradayDetailLevel,
} from '../../providers/types';

export function registerHeartReadTools(
  server: McpServer,
  provider: HealthProvider,
  env: Env,
): void {
  server.registerTool(
    'get_heart_rate_range',
    {
      title: 'Heart rate across a date range',
      description:
        'Daily resting heart rate and time-in-zone for each day in the range. Cached 1h.',
      inputSchema: {
        start: z.string().describe('YYYY-MM-DD'),
        end: z.string().describe('YYYY-MM-DD'),
      },
      outputSchema: { days: z.array(HeartRateDaySchema) },
    },
    async ({ start, end }) => {
      try {
        const range = normalizeRange(start, end);
        const days = await getCached(env, cacheKey('get_heart_rate_range', range), () =>
          provider.getHeartRateRange(range.start, range.end),
        );
        return dataResult({ days }, days, 'heart rate', `${range.start} to ${range.end}`);
      } catch (err) {
        return toolErrorResult(err);
      }
    },
  );

  server.registerTool(
    'get_heart_rate_intraday',
    {
      title: 'Intraday heart rate for one day',
      description:
        'Time-series heart rate for a single day at the requested resolution. The upstream API stores raw samples at roughly 5-second spacing; the requested detailLevel is produced by averaging them into buckets, so 1sec cannot add detail the device did not record and 1min is the better default for all-day trends. If `points` is empty, fall back to `get_heart_rate_range` for resting heart rate.',
      inputSchema: {
        date: z.string().describe('YYYY-MM-DD. Omit for today (America/Los_Angeles).').optional(),
        detailLevel: IntradayDetailLevel.describe(
          'Resolution. Use 1min for day-long views, 5min/15min for lighter payloads, 1sec during a workout.',
        ),
      },
      outputSchema: HeartRateIntradaySchema.shape,
    },
    async ({ date, detailLevel }) => {
      try {
        const d = date ?? today();
        assertIsoDate(d, 'date');
        const data = await getCached(
          env,
          cacheKey('get_heart_rate_intraday', { date: d, detailLevel }),
          () => provider.getHeartRateIntraday(d, detailLevel),
        );
        return dataResult(data, data, 'intraday heart rate', d);
      } catch (err) {
        return toolErrorResult(err);
      }
    },
  );
}
