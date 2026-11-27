import type { Env } from '../env';
import { today } from './date';
import { hasData } from './respond';

export const DEFAULT_CACHE_TTL_SEC = 60 * 60; // 1 hour
/** Today's numbers keep changing as the phone syncs, so cache them briefly. */
export const TODAY_CACHE_TTL_SEC = 5 * 60;

export async function getCached<T>(
  env: Env,
  key: string,
  fetcher: () => Promise<T>,
  opts: { ttlSec?: number } = {},
): Promise<T> {
  const hit = await env.CACHE.get(key, 'json');
  if (hit !== null && hit !== undefined) {
    return hit as T;
  }
  const fresh = await fetcher();
  // Never cache an empty result: it would pin "not synced yet" for an hour
  // after the phone has actually synced.
  if (!hasData(fresh)) return fresh;
  const coversToday = key.includes(today());
  await env.CACHE.put(key, JSON.stringify(fresh), {
    expirationTtl: opts.ttlSec ?? (coversToday ? TODAY_CACHE_TTL_SEC : DEFAULT_CACHE_TTL_SEC),
  });
  return fresh;
}

export async function invalidate(env: Env, ...keys: string[]): Promise<void> {
  await Promise.all(keys.map((k) => env.CACHE.delete(k)));
}

/** Build a stable cache key from endpoint path + ordered args. */
export function cacheKey(endpoint: string, args: Record<string, unknown> = {}): string {
  const parts = Object.entries(args)
    .filter(([, v]) => v !== undefined && v !== null)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${String(v)}`)
    .join('&');
  return parts ? `${endpoint}?${parts}` : endpoint;
}
