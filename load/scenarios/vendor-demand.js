// Demand read path under load: the vendor dashboard + demand views, which run
// the PostGIS snap-to-grid clustering on every render. This is the demand
// pipeline's heaviest read and the one most worth stressing before launch.
// Needs VENDOR_COOKIE for a logged-in vendor session.
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend } from 'k6/metrics';
import { BASE, VENDOR_COOKIE, headers, rampStages } from '../lib/common.js';

const dashboard = new Trend('vendor_dashboard_ms', true);
const demand = new Trend('vendor_demand_ms', true);

export const options = {
  stages: rampStages(30),
  thresholds: {
    http_req_failed: ['rate<0.05'],
    // SSR + clustering is heavier than a JSON API, so a looser p95.
    vendor_dashboard_ms: ['p(95)<1500'],
    vendor_demand_ms: ['p(95)<1500'],
  },
};

export default function () {
  const h = headers({ cookie: VENDOR_COOKIE });

  const dash = http.get(`${BASE}/vendor/dashboard`, { headers: h });
  dashboard.add(dash.timings.duration);
  check(dash, { 'dashboard rendered': (r) => r.status === 200 });

  const dem = http.get(`${BASE}/vendor/demand`, { headers: h });
  demand.add(dem.timings.duration);
  check(dem, { 'demand rendered': (r) => r.status === 200 });

  sleep(Math.random() * 3);
}
