import { afterEach, describe, expect, it } from 'vitest';
import { appMode, isDemoMode } from '../../apps/web/lib/demo/mode';
import { parseDemoRole } from '../../apps/web/lib/demo/cookie';

const original = process.env.APP_MODE;

afterEach(() => {
  if (original === undefined) delete process.env.APP_MODE;
  else process.env.APP_MODE = original;
});

describe('appMode', () => {
  it('is demo only for the exact value "demo"', () => {
    process.env.APP_MODE = 'demo';
    expect(appMode()).toBe('demo');
    expect(isDemoMode()).toBe(true);
  });

  it('treats anything else — including near-misses — as live', () => {
    for (const value of ['live', 'Demo', 'DEMO', 'demo ', 'true', '1', '']) {
      process.env.APP_MODE = value;
      expect(isDemoMode(), `APP_MODE=${JSON.stringify(value)}`).toBe(false);
    }
  });

  it('defaults to live when unset', () => {
    delete process.env.APP_MODE;
    expect(appMode()).toBe('live');
  });
});

describe('parseDemoRole', () => {
  it('accepts the two demo surfaces', () => {
    expect(parseDemoRole('vendor')).toBe('vendor');
    expect(parseDemoRole('customer')).toBe('customer');
  });

  it('rejects anything else, so a hand-written cookie grants nothing', () => {
    expect(parseDemoRole('admin')).toBeNull();
    expect(parseDemoRole('')).toBeNull();
    expect(parseDemoRole(undefined)).toBeNull();
    expect(parseDemoRole(null)).toBeNull();
  });
});
