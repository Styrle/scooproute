import { describe, expect, it } from 'vitest';
import { createReview } from '../../packages/db/src/queries/reviews';

/**
 * Only the rating guard is exercised here — it runs before any DB access, so an
 * invalid rating short-circuits to { error: 'invalid' } without touching
 * Postgres. Valid ratings fall through to the insert and belong to the
 * integration suite (prompt 02), not this pure unit test.
 */
describe('createReview rating guard', () => {
  const base = { orderId: 'order-1', customerId: 'cust-1' };

  it('rejects ratings below 1', async () => {
    expect(await createReview({ ...base, rating: 0 })).toEqual({ error: 'invalid' });
    expect(await createReview({ ...base, rating: -3 })).toEqual({ error: 'invalid' });
  });

  it('rejects ratings above 5', async () => {
    expect(await createReview({ ...base, rating: 6 })).toEqual({ error: 'invalid' });
    expect(await createReview({ ...base, rating: 100 })).toEqual({ error: 'invalid' });
  });

  it('rejects non-integer ratings', async () => {
    expect(await createReview({ ...base, rating: 3.5 })).toEqual({ error: 'invalid' });
    expect(await createReview({ ...base, rating: Number.NaN })).toEqual({ error: 'invalid' });
    expect(await createReview({ ...base, rating: Infinity })).toEqual({ error: 'invalid' });
  });
});
