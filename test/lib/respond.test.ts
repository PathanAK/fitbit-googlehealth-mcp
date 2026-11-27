import { describe, expect, it } from 'vitest';
import {
  GoogleApiError,
  GoogleAuthError,
  RELOGIN_NEEDED_TEXT,
  toolErrorResult,
} from '../../src/lib/errors';
import { dataResult, hasData, softFail } from '../../src/lib/respond';

describe('hasData', () => {
  it('treats an empty or all-zero payload as not synced', () => {
    expect(hasData({ summary: {} })).toBe(false);
    expect(hasData({ days: [] })).toBe(false);
    expect(hasData({ summary: { steps: 0, caloriesOut: 0 } })).toBe(false);
    expect(hasData({ days: [{ dateTime: '2026-11-26', value: {} }] })).toBe(false);
  });

  it('ignores ids and zone bounds', () => {
    expect(hasData({ sleep: [{ logId: 123 }] })).toBe(false);
    expect(hasData({ zones: [{ name: 'Peak', min: 0, max: 220 }] })).toBe(false);
  });

  it('sees any real measurement', () => {
    expect(hasData({ summary: { steps: 4210 } })).toBe(true);
    expect(hasData({ days: [{ dateTime: '2026-11-26', value: { dailyRmssd: 41.2 } }] })).toBe(true);
  });
});

describe('dataResult', () => {
  it('says "not synced yet" instead of returning zeros', () => {
    const r = dataResult(
      { summary: { steps: 0 } },
      { summary: { steps: 0 } },
      'activity',
      '2026-11-26',
    );
    expect(r.content[0]?.text).toMatch(/^NOT SYNCED YET: .*activity.*2026-11-26/);
    expect(r.structuredContent).toEqual({ summary: { steps: 0 } });
  });

  it('returns the JSON when data exists', () => {
    const r = dataResult({ days: [{ v: 1 }] }, [{ v: 1 }], 'HRV', 'x');
    expect(JSON.parse(r.content[0]?.text ?? '')).toEqual([{ v: 1 }]);
  });
});

describe('auth failures', () => {
  it('map to the fixed re-login message with no upstream text', () => {
    const r = toolErrorResult(new GoogleAuthError('invalid_grant secret-ish detail'));
    expect(r.isError).toBe(true);
    expect(r.content[0]?.text).toBe(RELOGIN_NEEDED_TEXT);
    expect(r.content[0]?.text).not.toContain('secret-ish');
  });

  it('treat a 401 after refresh as re-login needed', () => {
    const r = toolErrorResult(new GoogleApiError(401, 'unauthorized', '/x'));
    expect(r.content[0]?.text).toBe(RELOGIN_NEEDED_TEXT);
  });

  it('softFail tolerates other errors but rethrows auth failures', () => {
    expect(softFail([])(new GoogleApiError(404, 'nope'))).toEqual([]);
    expect(() => softFail([])(new GoogleAuthError('gone'))).toThrow(GoogleAuthError);
  });
});
