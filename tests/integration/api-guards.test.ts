import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createOrderRaw,
  createRequest,
  createUser,
  createVendor,
  sql,
} from './helpers';

// Replace the heavy Auth.js module with a controllable stub. Every route resolves
// the session via auth(); we drive customer / vendor / unauthenticated from here.
const { authMock } = vi.hoisted(() => ({ authMock: vi.fn() }));
vi.mock('@/auth', () => ({ auth: authMock }));

import { POST as reviewPOST } from '../../apps/web/app/api/orders/[id]/review/route';
import { POST as refundPOST } from '../../apps/web/app/api/vendor/orders/[id]/refund/route';
import { POST as cancelPOST } from '../../apps/web/app/api/requests/[id]/cancel/route';

type Session = { user: { email: string; role: 'customer' | 'vendor' | 'admin' } } | null;
function setSession(s: Session) {
  authMock.mockResolvedValue(s);
}

function jsonReq(body?: unknown): Request {
  return new Request('http://test.local/route', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

beforeEach(() => {
  authMock.mockReset();
});

describe('POST /api/orders/[id]/review — guards', () => {
  it('401 without a session', async () => {
    setSession(null);
    const res = await reviewPOST(jsonReq({ rating: 5 }), { params: { id: 'x' } });
    expect(res.status).toBe(401);
  });

  it('403 for a non-customer', async () => {
    setSession({ user: { email: 'v@test', role: 'vendor' } });
    const res = await reviewPOST(jsonReq({ rating: 5 }), { params: { id: 'x' } });
    expect(res.status).toBe(403);
  });

  it('422 for an out-of-range rating', async () => {
    setSession({ user: { email: 'c@test', role: 'customer' } });
    const res = await reviewPOST(jsonReq({ rating: 9 }), { params: { id: 'x' } });
    expect(res.status).toBe(422);
  });

  it('404 when the session email maps to no user', async () => {
    setSession({ user: { email: 'ghost@test', role: 'customer' } });
    const res = await reviewPOST(jsonReq({ rating: 5 }), { params: { id: 'x' } });
    expect(res.status).toBe(404);
  });

  it('404 for an order the customer does not own', async () => {
    const email = 'real-customer@test';
    await createUser({ role: 'customer', email });
    setSession({ user: { email, role: 'customer' } });
    const res = await reviewPOST(jsonReq({ rating: 5 }), {
      params: { id: '00000000-0000-0000-0000-000000000000' },
    });
    expect(res.status).toBe(404);
  });

  it('409 when the order is not yet fulfilled', async () => {
    const email = 'paid-customer@test';
    const customerId = await createUser({ role: 'customer', email });
    const { vendorId } = await createVendor();
    const requestId = await createRequest({
      customerId,
      lng: -0.1,
      lat: 51.5,
      status: 'matched',
      matchedVendorId: vendorId,
    });
    const orderId = await createOrderRaw({ requestId, customerId, vendorId, amountCents: 500, status: 'paid' });

    setSession({ user: { email, role: 'customer' } });
    const res = await reviewPOST(jsonReq({ rating: 5 }), { params: { id: orderId } });
    expect(res.status).toBe(409);
  });

  it('200 on a fulfilled, owned order', async () => {
    const email = 'happy-customer@test';
    const customerId = await createUser({ role: 'customer', email });
    const { vendorId } = await createVendor();
    const requestId = await createRequest({
      customerId,
      lng: -0.1,
      lat: 51.5,
      status: 'fulfilled',
      matchedVendorId: vendorId,
    });
    const orderId = await createOrderRaw({ requestId, customerId, vendorId, amountCents: 500, status: 'fulfilled' });

    setSession({ user: { email, role: 'customer' } });
    const res = await reviewPOST(jsonReq({ rating: 4 }), { params: { id: orderId } });
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({ ok: true, rating: 4 });
  });
});

describe('POST /api/vendor/orders/[id]/refund — guards', () => {
  it('401 without a session', async () => {
    setSession(null);
    expect((await refundPOST(jsonReq(), { params: { id: 'x' } })).status).toBe(401);
  });

  it('403 for a non-vendor', async () => {
    setSession({ user: { email: 'c@test', role: 'customer' } });
    expect((await refundPOST(jsonReq(), { params: { id: 'x' } })).status).toBe(403);
  });

  it('404 when the vendor has no profile', async () => {
    const email = 'profileless-vendor@test';
    await createUser({ role: 'vendor', email }); // user, but no vendor_profiles row
    setSession({ user: { email, role: 'vendor' } });
    expect((await refundPOST(jsonReq(), { params: { id: 'x' } })).status).toBe(404);
  });

  it('404 when the order is not the vendor’s', async () => {
    const email = 'vendor-noorder@test';
    await createVendor({ email });
    setSession({ user: { email, role: 'vendor' } });
    const res = await refundPOST(jsonReq(), {
      params: { id: '00000000-0000-0000-0000-000000000000' },
    });
    expect(res.status).toBe(404);
  });

  it('409 when the order is not paid', async () => {
    const email = 'vendor-fulfilled@test';
    const { vendorId } = await createVendor({ email });
    const customerId = await createUser({ role: 'customer' });
    const requestId = await createRequest({
      customerId,
      lng: -0.1,
      lat: 51.5,
      status: 'fulfilled',
      matchedVendorId: vendorId,
    });
    const orderId = await createOrderRaw({ requestId, customerId, vendorId, amountCents: 500, status: 'fulfilled' });

    setSession({ user: { email, role: 'vendor' } });
    expect((await refundPOST(jsonReq(), { params: { id: orderId } })).status).toBe(409);
  });

  it('200 refunding a paid order (dev path, no Stripe)', async () => {
    const email = 'vendor-paid@test';
    const { vendorId } = await createVendor({ email });
    const customerId = await createUser({ role: 'customer' });
    const requestId = await createRequest({
      customerId,
      lng: -0.1,
      lat: 51.5,
      status: 'matched',
      matchedVendorId: vendorId,
    });
    const orderId = await createOrderRaw({ requestId, customerId, vendorId, amountCents: 500, status: 'paid' });

    setSession({ user: { email, role: 'vendor' } });
    const res = await refundPOST(jsonReq(), { params: { id: orderId } });
    expect(res.status).toBe(200);
    const [row] = await sql`SELECT status FROM orders WHERE id = ${orderId}`;
    expect(row?.status).toBe('refunded');
  });
});

describe('POST /api/requests/[id]/cancel — guards', () => {
  it('401 without a session', async () => {
    setSession(null);
    expect((await cancelPOST(jsonReq(), { params: { id: 'x' } })).status).toBe(401);
  });

  it('403 for a non-customer', async () => {
    setSession({ user: { email: 'v@test', role: 'vendor' } });
    expect((await cancelPOST(jsonReq(), { params: { id: 'x' } })).status).toBe(403);
  });

  it('404 when the session email maps to no user', async () => {
    setSession({ user: { email: 'ghost@test', role: 'customer' } });
    expect((await cancelPOST(jsonReq(), { params: { id: 'x' } })).status).toBe(404);
  });

  it('409 when there is nothing cancellable', async () => {
    const email = 'cancel-customer@test';
    await createUser({ role: 'customer', email });
    setSession({ user: { email, role: 'customer' } });
    const res = await cancelPOST(jsonReq(), {
      params: { id: '00000000-0000-0000-0000-000000000000' },
    });
    expect(res.status).toBe(409);
  });

  it('200 withdrawing a live matched request', async () => {
    const email = 'cancel-ok@test';
    const customerId = await createUser({ role: 'customer', email });
    const { vendorId } = await createVendor();
    const requestId = await createRequest({
      customerId,
      lng: -0.1,
      lat: 51.5,
      status: 'matched',
      matchedVendorId: vendorId,
    });
    setSession({ user: { email, role: 'customer' } });
    const res = await cancelPOST(jsonReq(), { params: { id: requestId } });
    expect(res.status).toBe(200);
  });
});
