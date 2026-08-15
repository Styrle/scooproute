import { describe, expect, it } from 'vitest';
import { PRICING_TIERS } from '../../apps/web/lib/pricing';

describe('PRICING_TIERS', () => {
  it('has the three agreed tiers with their headline figures', () => {
    const byId = Object.fromEntries(PRICING_TIERS.map((t) => [t.id, t]));
    expect(PRICING_TIERS).toHaveLength(3);
    expect(byId['sno-cone']?.price).toBe('£0');
    expect(byId['classic-scoop']?.price).toBe('£29');
    expect(byId['sprinkle-elite']?.price).toBe('£99');
  });

  it('uses unique tier ids', () => {
    const ids = PRICING_TIERS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('gives every tier a non-empty feature list', () => {
    for (const tier of PRICING_TIERS) {
      expect(Array.isArray(tier.features)).toBe(true);
      expect(tier.features.length).toBeGreaterThan(0);
      expect(tier.features.every((f) => f.trim().length > 0)).toBe(true);
    }
  });

  it('has a labelled CTA pointing at a valid in-app href', () => {
    for (const tier of PRICING_TIERS) {
      expect(tier.cta.label.trim().length).toBeGreaterThan(0);
      // Marketing CTAs are internal links: a path ("/signup") or an anchor
      // ("/#contact") — never an empty/absolute-external href.
      expect(tier.cta.href).toMatch(/^\/[\w#/-]*$/);
    }
  });

  it('marks exactly one tier as featured', () => {
    expect(PRICING_TIERS.filter((t) => t.featured).length).toBe(1);
  });
});
