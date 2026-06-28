// Demand write path under load: customers dropping "request a scoop" pins and
// reading nearby vans — the busiest customer-side loop (t16/t17/t34).
// Needs CUSTOMER_COOKIE for a logged-in customer session.
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend } from 'k6/metrics';
import { BASE, CUSTOMER_COOKIE, headers, jitteredPoint, rampStages } from '../lib/common.js';

const dropPin = new Trend('drop_pin_ms', true);
const readVans = new Trend('read_vans_ms', true);

export const options = {
  stages: rampStages(50),
  thresholds: {
    http_req_failed: ['rate<0.05'],
    drop_pin_ms: ['p(95)<800'],
    read_vans_ms: ['p(95)<500'],
  },
};

export default function () {
  const body = JSON.stringify({
    location: jitteredPoint(),
    quantity: 1 + Math.floor(Math.random() * 3),
    flavours: ['Strawberry'],
  });

  const created = http.post(`${BASE}/api/requests`, body, {
    headers: headers({ json: true, cookie: CUSTOMER_COOKIE }),
  });
  dropPin.add(created.timings.duration);
  check(created, { 'pin created (201)': (r) => r.status === 201 });

  const vans = http.get(`${BASE}/api/vans`, { headers: headers({ cookie: CUSTOMER_COOKIE }) });
  readVans.add(vans.timings.duration);
  check(vans, { 'vans ok (200)': (r) => r.status === 200 });

  sleep(Math.random() * 2);
}
