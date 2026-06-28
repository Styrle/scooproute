import { pgEnum } from 'drizzle-orm/pg-core';

export const userRole = pgEnum('user_role', ['customer', 'vendor', 'admin']);

/** Lifecycle of a "request a scoop" demand pin. */
export const requestStatus = pgEnum('request_status', [
  'requested', // live demand signal
  'matched', // a vendor has accepted the zone/route (t30)
  'fulfilled', // served at the window
  'expired', // aged out by the cleanup job (t41)
  'cancelled', // customer withdrew
]);

/** Who sent an in-app message (t39). */
export const messageSender = pgEnum('message_sender', ['customer', 'vendor']);

/** What a customer can favourite for quick re-request (t21). */
export const favouriteKind = pgEnum('favourite_kind', ['flavour', 'vendor']);

/**
 * Payment/fulfilment lifecycle of an order (t44). Layered over a request's own
 * demand status: an order exists once a matched request is paid for in-app.
 *   pending   — checkout started, awaiting payment
 *   paid      — payment captured
 *   fulfilled — served at the window (t40 completes the stop)
 *   cancelled — abandoned before payment
 *   refunded  — refunded after payment (t48)
 */
export const orderStatus = pgEnum('order_status', [
  'pending',
  'paid',
  'fulfilled',
  'cancelled',
  'refunded',
]);
