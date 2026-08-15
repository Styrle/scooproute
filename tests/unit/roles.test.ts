import { describe, expect, it } from 'vitest';
import { homeForRole } from '../../apps/web/lib/roles';

describe('homeForRole', () => {
  it('sends vendors to the vendor dashboard', () => {
    expect(homeForRole('vendor')).toBe('/vendor/dashboard');
  });

  it('sends customers to the map', () => {
    expect(homeForRole('customer')).toBe('/map');
  });

  it('defaults non-vendors (admin / undefined) to the map', () => {
    expect(homeForRole('admin')).toBe('/map');
    expect(homeForRole(undefined)).toBe('/map');
  });
});
