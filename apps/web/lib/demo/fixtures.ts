import type {
  Conversation,
  DemandCluster,
  DemandSummary,
  DemandTrendPoint,
  Favourites,
  LngLat,
  MenuItem,
  OnlineVan,
  PayableRequest,
  Receipt,
  RequestHistoryItem,
  SalesReport,
  ThreadMessage,
  VendorEarnings,
  VendorProfile,
  VendorRatingSummary,
  ZoneDetail,
} from '@scooproute/db';

/**
 * The world the demo shows: one vendor (“Sweet Wheels”), one customer, and a
 * plausible evening of trading around Manchester city centre — the same area the
 * database seed uses, so a demo screenshot and a seeded one look like the same
 * product.
 *
 * Ids are real v4-shaped UUIDs because the API schemas validate them as such: a
 * demo click that reaches a mutation must not fail validation on a fake id.
 * Anything time-derived is a function, so the data never looks stale however
 * long a demo deployment has been up.
 */

export const DEMO_CUSTOMER_ID = '11111111-1111-4111-8111-111111111111';
export const DEMO_VENDOR_USER_ID = '22222222-2222-4222-8222-222222222222';
export const DEMO_VENDOR_ID = '33333333-3333-4333-8333-333333333333';

export const DEMO_CUSTOMER_EMAIL = 'ava@demo.scooproute.app';
export const DEMO_VENDOR_EMAIL = 'sam@demo.scooproute.app';
export const DEMO_CUSTOMER_NAME = 'Ava Doyle';
export const DEMO_TRUCK_NAME = 'Sweet Wheels';

/** Manchester city centre — matches `DEFAULT_CENTER` and the db seed. */
export const DEMO_CENTER: LngLat = { lng: -2.2426, lat: 53.4808 };

const MINUTE = 60_000;

function isoMinutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * MINUTE).toISOString();
}

function dateMinutesAgo(minutes: number): Date {
  return new Date(Date.now() - minutes * MINUTE);
}

// ---------------------------------------------------------------- vendor ----

export function demoVendorProfile(): VendorProfile {
  return {
    id: DEMO_VENDOR_ID,
    userId: DEMO_VENDOR_USER_ID,
    truckName: DEMO_TRUCK_NAME,
    businessId: 'MCR-ICE-4471',
    photoUrl: null,
    contactPhone: '07700 900412',
    isOnline: true,
    location: { lng: -2.241, lat: 53.482 },
    lastSeenAt: dateMinutesAgo(1),
    createdAt: dateMinutesAgo(60 * 24 * 214),
    updatedAt: dateMinutesAgo(1),
  };
}

export function demoMenuItems(): MenuItem[] {
  const base = {
    vendorId: DEMO_VENDOR_ID,
    createdAt: dateMinutesAgo(60 * 24 * 214),
    updatedAt: dateMinutesAgo(60 * 24 * 3),
  };
  return [
    {
      id: '4a000001-0000-4000-8000-000000000001',
      name: 'Vanilla soft serve',
      priceCents: 250,
      inStock: true,
      ...base,
    },
    {
      id: '4a000001-0000-4000-8000-000000000002',
      name: '99 Flake',
      priceCents: 320,
      inStock: true,
      ...base,
    },
    {
      id: '4a000001-0000-4000-8000-000000000003',
      name: 'Strawberry sundae',
      priceCents: 380,
      inStock: true,
      ...base,
    },
    {
      id: '4a000001-0000-4000-8000-000000000004',
      name: 'Mint choc chip scoop',
      priceCents: 290,
      inStock: true,
      ...base,
    },
    {
      id: '4a000001-0000-4000-8000-000000000005',
      name: 'Salted caramel scoop',
      priceCents: 300,
      inStock: true,
      ...base,
    },
    {
      id: '4a000001-0000-4000-8000-000000000006',
      name: 'Rocket lolly',
      priceCents: 150,
      inStock: false,
      ...base,
    },
  ];
}

export function demoRatingSummary(): VendorRatingSummary {
  return { average: 4.7, count: 38 };
}

export function demoEarnings(): VendorEarnings {
  return {
    today: { cents: 8640, count: 27 },
    yesterday: { cents: 7215, count: 23 },
    goalCents: 15000,
  };
}

export function demoSalesReport(): SalesReport {
  const rows: SalesReport['rows'] = [
    {
      orderId: '5a000001-0000-4000-8000-000000000001',
      createdAt: isoMinutesAgo(12),
      flavorNote: '99 Flake',
      quantity: 2,
      amountCents: 640,
      currency: 'gbp',
      status: 'paid',
    },
    {
      orderId: '5a000001-0000-4000-8000-000000000002',
      createdAt: isoMinutesAgo(31),
      flavorNote: 'Mint choc',
      quantity: 3,
      amountCents: 870,
      currency: 'gbp',
      status: 'fulfilled',
    },
    {
      orderId: '5a000001-0000-4000-8000-000000000003',
      createdAt: isoMinutesAgo(54),
      flavorNote: 'Strawberry',
      quantity: 1,
      amountCents: 380,
      currency: 'gbp',
      status: 'fulfilled',
    },
    {
      orderId: '5a000001-0000-4000-8000-000000000004',
      createdAt: isoMinutesAgo(78),
      flavorNote: 'Vanilla',
      quantity: 4,
      amountCents: 1000,
      currency: 'gbp',
      status: 'paid',
    },
    {
      orderId: '5a000001-0000-4000-8000-000000000005',
      createdAt: isoMinutesAgo(96),
      flavorNote: '99 Flake',
      quantity: 2,
      amountCents: 640,
      currency: 'gbp',
      status: 'fulfilled',
    },
    {
      orderId: '5a000001-0000-4000-8000-000000000006',
      createdAt: isoMinutesAgo(133),
      flavorNote: 'Salted caramel',
      quantity: 3,
      amountCents: 900,
      currency: 'gbp',
      status: 'fulfilled',
    },
    {
      orderId: '5a000001-0000-4000-8000-000000000007',
      createdAt: isoMinutesAgo(168),
      flavorNote: 'Mint choc',
      quantity: 2,
      amountCents: 580,
      currency: 'gbp',
      status: 'refunded',
    },
    {
      orderId: '5a000001-0000-4000-8000-000000000008',
      createdAt: isoMinutesAgo(205),
      flavorNote: 'Vanilla',
      quantity: 5,
      amountCents: 1250,
      currency: 'gbp',
      status: 'fulfilled',
    },
  ];

  const byFlavour: SalesReport['byFlavour'] = [
    { flavorNote: 'Vanilla', count: 2, scoops: 9, cents: 2250 },
    { flavorNote: '99 Flake', count: 2, scoops: 4, cents: 1280 },
    { flavorNote: 'Salted caramel', count: 1, scoops: 3, cents: 900 },
    { flavorNote: 'Mint choc', count: 1, scoops: 3, cents: 870 },
    { flavorNote: 'Strawberry', count: 1, scoops: 1, cents: 380 },
  ];

  // Refunded and cancelled orders drop out of takings, as in `getVendorSalesReport`.
  const counted = rows.filter((r) => r.status !== 'refunded' && r.status !== 'cancelled');
  return {
    rows,
    byFlavour,
    totalCents: counted.reduce((sum, r) => sum + r.amountCents, 0),
    count: counted.length,
  };
}

// ---------------------------------------------------------------- demand ----

export function demoDemandClusters(): DemandCluster[] {
  return [
    { id: 'demo-piccadilly', center: { lng: -2.2374, lat: 53.4808 }, count: 14, quantity: 27 },
    { id: 'demo-northern-quarter', center: { lng: -2.234, lat: 53.484 }, count: 9, quantity: 16 },
    { id: 'demo-deansgate', center: { lng: -2.25, lat: 53.477 }, count: 7, quantity: 12 },
    { id: 'demo-salford-quays', center: { lng: -2.29, lat: 53.47 }, count: 5, quantity: 9 },
    { id: 'demo-hulme-park', center: { lng: -2.253, lat: 53.468 }, count: 4, quantity: 6 },
    { id: 'demo-ancoats', center: { lng: -2.226, lat: 53.485 }, count: 3, quantity: 5 },
  ];
}

export function demoDemandSummary(): DemandSummary {
  const zones = demoDemandClusters();
  return {
    liveRequests: zones.reduce((n, z) => n + z.count, 0),
    scoopsRequested: zones.reduce((n, z) => n + z.quantity, 0),
    activeZones: zones.length,
    activeRoutes: 2,
  };
}

/** Twelve hourly buckets shaped like a late-afternoon rush. */
function demoTrend(): DemandTrendPoint[] {
  const shape = [2, 3, 5, 4, 6, 9, 12, 15, 19, 22, 18, 14];
  const hourStart = new Date();
  hourStart.setUTCMinutes(0, 0, 0);
  return shape.map((count, i) => ({
    bucket: new Date(hourStart.getTime() - (shape.length - 1 - i) * 60 * MINUTE).toISOString(),
    count,
  }));
}

/**
 * Zone detail for whatever point the vendor tapped. The queue is synthesised
 * around the requested centre so *any* zone on the demand map opens to a
 * believable page, not just the six clusters above.
 */
export function demoZoneDetail(center: LngLat): ZoneDetail {
  const requests: ZoneDetail['requests'] = [
    {
      id: '6a000001-0000-4000-8000-000000000001',
      quantity: 3,
      flavorNote: 'Mint choc, Vanilla',
      createdAt: isoMinutesAgo(4),
      ageMinutes: 4,
    },
    {
      id: '6a000001-0000-4000-8000-000000000002',
      quantity: 2,
      flavorNote: '99 Flake',
      createdAt: isoMinutesAgo(9),
      ageMinutes: 9,
    },
    {
      id: '6a000001-0000-4000-8000-000000000003',
      quantity: 1,
      flavorNote: null,
      createdAt: isoMinutesAgo(13),
      ageMinutes: 13,
    },
    {
      id: '6a000001-0000-4000-8000-000000000004',
      quantity: 4,
      flavorNote: 'Strawberry',
      createdAt: isoMinutesAgo(21),
      ageMinutes: 21,
    },
    {
      id: '6a000001-0000-4000-8000-000000000005',
      quantity: 2,
      flavorNote: 'Salted caramel',
      createdAt: isoMinutesAgo(28),
      ageMinutes: 28,
    },
  ];

  return {
    center,
    waitingCount: requests.length,
    scoopsWaiting: requests.reduce((n, r) => n + r.quantity, 0),
    reservedCount: 2,
    reservedScoops: 5,
    requests,
    trend: demoTrend(),
  };
}

export function demoOnlineVans(): OnlineVan[] {
  return [
    {
      vendorId: DEMO_VENDOR_ID,
      truckName: DEMO_TRUCK_NAME,
      location: { lng: -2.241, lat: 53.482 },
    },
    {
      vendorId: '33333333-3333-4333-8333-000000000002',
      truckName: 'Mr Whippy Express',
      location: { lng: -2.2465, lat: 53.4785 },
    },
    {
      vendorId: '33333333-3333-4333-8333-000000000003',
      truckName: 'Gelato Giro',
      location: { lng: -2.2325, lat: 53.4855 },
    },
  ];
}

// -------------------------------------------------------------- customer ----

export function demoFavourites(): Favourites {
  return {
    flavours: ['Mint choc', 'Salted caramel', 'Pistachio'],
    vendors: [
      { id: DEMO_VENDOR_ID, truckName: DEMO_TRUCK_NAME, isOnline: true },
      { id: '33333333-3333-4333-8333-000000000003', truckName: 'Gelato Giro', isOnline: false },
    ],
  };
}

export function demoRequestHistory(): RequestHistoryItem[] {
  return [
    {
      id: '7a000001-0000-4000-8000-000000000001',
      quantity: 2,
      flavorNote: 'Mint choc, 99 Flake',
      status: 'matched',
      createdAt: isoMinutesAgo(6),
    },
    {
      id: '7a000001-0000-4000-8000-000000000002',
      quantity: 1,
      flavorNote: 'Vanilla',
      status: 'requested',
      createdAt: isoMinutesAgo(18),
    },
    {
      id: '7a000001-0000-4000-8000-000000000003',
      quantity: 3,
      flavorNote: 'Strawberry',
      status: 'fulfilled',
      createdAt: isoMinutesAgo(60 * 26),
    },
    {
      id: '7a000001-0000-4000-8000-000000000004',
      quantity: 2,
      flavorNote: null,
      status: 'expired',
      createdAt: isoMinutesAgo(60 * 51),
    },
    {
      id: '7a000001-0000-4000-8000-000000000005',
      quantity: 4,
      flavorNote: 'Chocolate',
      status: 'cancelled',
      createdAt: isoMinutesAgo(60 * 74),
    },
  ];
}

export function demoReceipts(): Receipt[] {
  return [
    {
      orderId: '8a000001-0000-4000-8000-000000000001',
      truckName: DEMO_TRUCK_NAME,
      quantity: 3,
      flavorNote: 'Strawberry',
      amountCents: 1140,
      currency: 'gbp',
      status: 'fulfilled',
      createdAt: isoMinutesAgo(60 * 26),
      reviewable: true,
      rating: null,
    },
    {
      orderId: '8a000001-0000-4000-8000-000000000002',
      truckName: 'Gelato Giro',
      quantity: 2,
      flavorNote: 'Pistachio',
      amountCents: 760,
      currency: 'gbp',
      status: 'fulfilled',
      createdAt: isoMinutesAgo(60 * 96),
      reviewable: false,
      rating: 5,
    },
    {
      orderId: '8a000001-0000-4000-8000-000000000003',
      truckName: DEMO_TRUCK_NAME,
      quantity: 1,
      flavorNote: '99 Flake',
      amountCents: 320,
      currency: 'gbp',
      status: 'paid',
      createdAt: isoMinutesAgo(60 * 120),
      reviewable: false,
      rating: null,
    },
  ];
}

export function demoPayable(): PayableRequest[] {
  return [
    {
      requestId: '7a000001-0000-4000-8000-000000000001',
      quantity: 2,
      vendorId: DEMO_VENDOR_ID,
      truckName: DEMO_TRUCK_NAME,
      amountCents: 580,
    },
  ];
}

/** A live pin as `GET /api/requests` returns it. */
export interface DemoLiveRequest {
  id: string;
  quantity: number;
  flavorNote: string | null;
  status: 'requested';
  createdAt: Date;
  expiresAt: Date;
  location: LngLat;
}

/** Live pins restored on the customer map (shape of `GET /api/requests`). */
export function demoLiveRequests(): DemoLiveRequest[] {
  return [
    {
      id: '7a000001-0000-4000-8000-000000000002',
      quantity: 1,
      flavorNote: 'Vanilla',
      status: 'requested' as const,
      createdAt: dateMinutesAgo(18),
      expiresAt: new Date(Date.now() + 12 * MINUTE),
      location: { lng: -2.2418, lat: 53.4812 },
    },
  ];
}

// -------------------------------------------------------------- messages ----

export function demoCustomerConversations(): Conversation[] {
  return [
    {
      counterpartyId: DEMO_VENDOR_ID,
      counterpartyName: DEMO_TRUCK_NAME,
      lastBody: 'On my way — about 6 minutes out 🍦',
      lastAt: isoMinutesAgo(3),
      unread: 1,
    },
    {
      counterpartyId: '33333333-3333-4333-8333-000000000003',
      counterpartyName: 'Gelato Giro',
      lastBody: 'Thanks for the order!',
      lastAt: isoMinutesAgo(60 * 96),
      unread: 0,
    },
  ];
}

export function demoVendorConversations(): Conversation[] {
  return [
    {
      counterpartyId: DEMO_CUSTOMER_ID,
      counterpartyName: DEMO_CUSTOMER_NAME,
      lastBody: 'On my way — about 6 minutes out 🍦',
      lastAt: isoMinutesAgo(3),
      unread: 0,
    },
    {
      counterpartyId: '11111111-1111-4111-8111-000000000002',
      counterpartyName: 'Tom Reilly',
      lastBody: 'Do you have salted caramel left?',
      lastAt: isoMinutesAgo(24),
      unread: 2,
    },
  ];
}

export function demoThread(): ThreadMessage[] {
  return [
    {
      id: '9a000001-0000-4000-8000-000000000001',
      sender: 'customer',
      body: 'Hi! Are you near Piccadilly Gardens?',
      createdAt: isoMinutesAgo(11),
      readAt: isoMinutesAgo(10),
    },
    {
      id: '9a000001-0000-4000-8000-000000000002',
      sender: 'vendor',
      body: 'Just leaving Deansgate, heading your way now.',
      createdAt: isoMinutesAgo(9),
      readAt: isoMinutesAgo(8),
    },
    {
      id: '9a000001-0000-4000-8000-000000000003',
      sender: 'customer',
      body: 'Amazing — two 99s please 🙌',
      createdAt: isoMinutesAgo(5),
      readAt: isoMinutesAgo(4),
    },
    {
      id: '9a000001-0000-4000-8000-000000000004',
      sender: 'vendor',
      body: 'On my way — about 6 minutes out 🍦',
      createdAt: isoMinutesAgo(3),
      readAt: null,
    },
  ];
}
