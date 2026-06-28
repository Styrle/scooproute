// Smoke test — 1 VU, validates the target is reachable before a full load run.
// Hits only public endpoints, so it works without any session cookie.
import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE } from '../lib/common.js';

export const options = {
  vus: 1,
  iterations: 5,
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<1500'],
  },
};

export default function () {
  const login = http.get(`${BASE}/login`);
  check(login, { 'login page 200': (r) => r.status === 200 });

  const manifest = http.get(`${BASE}/manifest.webmanifest`);
  check(manifest, { 'manifest served': (r) => r.status === 200 });

  const pushCfg = http.get(`${BASE}/api/push/config`);
  check(pushCfg, { 'push config reachable': (r) => r.status === 200 });

  sleep(1);
}
