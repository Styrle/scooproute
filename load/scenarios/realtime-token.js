// Realtime gateway entry under load: short-lived Ably token issuance (t33).
// Every client that connects to realtime fetches one of these, so it's a
// connection-storm hotspot. The actual WebSocket fan-out is Ably's to scale;
// this measures our token endpoint. Needs CUSTOMER_COOKIE (or VENDOR_COOKIE).
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend } from 'k6/metrics';
import { BASE, CUSTOMER_COOKIE, VENDOR_COOKIE, headers, rampStages } from '../lib/common.js';

const token = new Trend('realtime_token_ms', true);
const cookie = CUSTOMER_COOKIE || VENDOR_COOKIE;

export const options = {
  stages: rampStages(80),
  thresholds: {
    http_req_failed: ['rate<0.05'],
    realtime_token_ms: ['p(95)<600'],
  },
};

export default function () {
  const res = http.get(`${BASE}/api/realtime/token`, { headers: headers({ cookie }) });
  token.add(res.timings.duration);
  // 200 when Ably is configured, 503 when it isn't — both are "endpoint healthy".
  check(res, { 'token endpoint healthy': (r) => r.status === 200 || r.status === 503 });
  sleep(Math.random() * 1.5);
}
