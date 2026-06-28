// Shared config + helpers for the ScoopRoute k6 load suite (t56).
// Pure k6 JS (runs in k6's own runtime, not Node) — intentionally outside the
// npm workspaces so it never enters the app's typecheck/lint/build.

export const BASE = __ENV.TARGET_URL || 'http://localhost:3000';

// Auth.js protects most endpoints. For authenticated load, paste a session
// cookie string (e.g. "__Secure-authjs.session-token=…") copied from a logged-in
// browser, or seed a long-lived test session. Without it, protected scenarios
// will see 401s (the checks make that obvious).
export const CUSTOMER_COOKIE = __ENV.CUSTOMER_COOKIE || __ENV.SESSION_COOKIE || '';
export const VENDOR_COOKIE = __ENV.VENDOR_COOKIE || '';

export function headers({ json = false, cookie = '' } = {}) {
  const h = {};
  if (json) h['Content-Type'] = 'application/json';
  if (cookie) h['Cookie'] = cookie;
  return h;
}

// A demand "centre" to scatter pins around (defaults to central Manchester).
const CENTRE_LNG = Number(__ENV.CENTRE_LNG || -2.2426);
const CENTRE_LAT = Number(__ENV.CENTRE_LAT || 53.4808);
const SPREAD = Number(__ENV.SPREAD_DEG || 0.03); // ~3km box

export function jitteredPoint() {
  return {
    lng: CENTRE_LNG + (Math.random() - 0.5) * SPREAD,
    lat: CENTRE_LAT + (Math.random() - 0.5) * SPREAD,
  };
}

// Default thresholds — a run "fails" (non-zero exit, good for CI gating) if these
// are breached. Override per-scenario where the path is heavier (SSR vs API).
export const baseThresholds = {
  http_req_failed: ['rate<0.05'],
  http_req_duration: ['p(95)<1000'],
};

// Standard ramp: warm up, hold, ramp down. Tune VUs via env for bigger runs.
export function rampStages(peak) {
  const vus = Number(__ENV.PEAK_VUS || peak);
  return [
    { duration: __ENV.RAMP_UP || '30s', target: vus },
    { duration: __ENV.HOLD || '1m', target: vus },
    { duration: __ENV.RAMP_DOWN || '20s', target: 0 },
  ];
}
