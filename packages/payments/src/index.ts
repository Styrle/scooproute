import Stripe from 'stripe';

/**
 * Stripe wrapper (Checkout) for t43. Env-gated like the realtime/push wrappers:
 * with no `STRIPE_SECRET_KEY` the rest of the app still works — order creation
 * falls back to a dev path and `isPaymentsConfigured()` is false.
 *
 * Env:
 *   STRIPE_SECRET_KEY      — server key (sk_test_… / sk_live_…)
 *   STRIPE_WEBHOOK_SECRET  — signing secret for the webhook endpoint (whsec_…)
 */

let stripe: Stripe | null = null;
let cryptoProvider: ReturnType<typeof Stripe.createSubtleCryptoProvider> | null = null;

export function isPaymentsConfigured(): boolean {
  return !!process.env.STRIPE_SECRET_KEY;
}

function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('Payments not configured (set STRIPE_SECRET_KEY).');
  if (!stripe) {
    stripe = new Stripe(key, {
      // Cloudflare Workers have no node:http — the SDK must issue its calls
      // through the platform's fetch().
      httpClient: Stripe.createFetchHttpClient(),
    });
  }
  return stripe;
}

export interface CheckoutParams {
  amountCents: number;
  currency: string;
  productName: string;
  quantity?: number;
  successUrl: string;
  cancelUrl: string;
  /** Echoed back on the session + payment intent so the webhook can resolve our order. */
  metadata?: Record<string, string>;
}

export interface CheckoutSession {
  id: string;
  url: string | null;
}

/**
 * Create a hosted Checkout session for a single order. The amount is sent as one
 * line item (unit_amount × quantity) in minor units. Returns the session id and
 * the URL to redirect the customer to.
 */
export async function createCheckoutSession(params: CheckoutParams): Promise<CheckoutSession> {
  const session = await getStripe().checkout.sessions.create({
    mode: 'payment',
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: params.currency,
          unit_amount: params.amountCents,
          product_data: { name: params.productName },
        },
      },
    ],
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    metadata: params.metadata,
    payment_intent_data: { metadata: params.metadata },
  });
  return { id: session.id, url: session.url };
}

/**
 * Verify and parse a webhook payload. Throws if the signature doesn't match the
 * configured `STRIPE_WEBHOOK_SECRET`, so callers can return 400 on tampering.
 *
 * Async because the synchronous `constructEvent` needs node:crypto's blocking
 * HMAC, which workerd doesn't provide; `constructEventAsync` with the
 * SubtleCrypto provider does the same verification over WebCrypto.
 */
export async function constructWebhookEvent(
  rawBody: string,
  signature: string,
): Promise<Stripe.Event> {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) throw new Error('Webhook secret not configured (set STRIPE_WEBHOOK_SECRET).');
  cryptoProvider ??= Stripe.createSubtleCryptoProvider();
  return getStripe().webhooks.constructEventAsync(
    rawBody,
    signature,
    secret,
    undefined,
    cryptoProvider,
  );
}

export interface RefundResult {
  id: string;
  status: string | null;
}

/**
 * Refund a captured payment in full (t48). Takes the Checkout session's
 * PaymentIntent id (stored on the order) and asks Stripe to reverse it. Throws
 * if payments aren't configured — callers gate on `isPaymentsConfigured()` and
 * use the dev path otherwise.
 */
export async function createRefund(paymentIntentId: string): Promise<RefundResult> {
  const refund = await getStripe().refunds.create({ payment_intent: paymentIntentId });
  return { id: refund.id, status: refund.status };
}

export type { Stripe };
