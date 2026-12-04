import http from 'k6/http';
import { check, sleep } from 'k6';

// commands
// npm run test:perf:smoke
// npm run test:perf:load
// $env:STRESS_VUS = '25'
// npm run test:perf:stress

const profile = (__ENV.PROFILE || 'smoke').toLowerCase();
const loadVus = Number(__ENV.LOAD_VUS || 10);
const stressVus = Number(__ENV.STRESS_VUS || 25);

function rampingStages(maxVus, holdDuration) {
  const firstStep = Math.max(1, Math.ceil(maxVus / 4));
  const secondStep = Math.max(firstStep, Math.ceil(maxVus / 2));
  return [
    { duration: '1m', target: firstStep },
    { duration: '1m', target: secondStep },
    { duration: holdDuration, target: maxVus },
    { duration: '1m', target: 0 },
  ];
}

const profiles = {
  smoke: {
    scenario: {
      executor: 'constant-vus',
      vus: 1,
      duration: __ENV.SMOKE_DURATION || '30s',
    },
    thresholds: {
      failedRate: 'rate<0.01',
      checkRate: 'rate>0.99',
      p95: 'p(95)<750',
      p99: 'p(99)<1500',
    },
  },
  load: {
    scenario: {
      executor: 'ramping-vus',
      startVUs: 1,
      stages: rampingStages(loadVus, '3m'),
      gracefulRampDown: '30s',
    },
    thresholds: {
      failedRate: 'rate<0.01',
      checkRate: 'rate>0.99',
      p95: 'p(95)<750',
      p99: 'p(99)<1500',
    },
  },
  stress: {
    scenario: {
      executor: 'ramping-vus',
      startVUs: 1,
      stages: rampingStages(stressVus, '3m'),
      gracefulRampDown: '30s',
    },
    thresholds: {
      failedRate: 'rate<0.05',
      checkRate: 'rate>0.95',
      p95: 'p(95)<2000',
      p99: 'p(99)<5000',
    },
  },
};

const selectedProfile = profiles[profile];
if (!selectedProfile) {
  throw new Error(`Unknown PROFILE "${profile}". Use smoke, load, or stress.`);
}
if (!Number.isInteger(loadVus) || loadVus < 1 || !Number.isInteger(stressVus) || stressVus < 1) {
  throw new Error('LOAD_VUS and STRESS_VUS must be positive integers.');
}

export const options = {
  scenarios: {
    api_workflow: {
      ...selectedProfile.scenario,
      exec: 'default',
    },
  },
  thresholds: {
    http_req_failed: [selectedProfile.thresholds.failedRate],
    checks: [selectedProfile.thresholds.checkRate],
    http_req_duration: [
      selectedProfile.thresholds.p95,
      selectedProfile.thresholds.p99,
    ],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

function requiredEnv(...names) {
  for (const name of names) {
    if (__ENV[name]) return __ENV[name];
  }
  return '';
}

function slugFromLink(link) {
  const pathname = String(link || '')
    .replace(/^https?:\/\/[^/]+/i, '')
    .split(/[?#]/, 1)[0];
  const reserved = ['admin', 'business', 'booking', 'gallery', 'reviews', 'services'];
  return pathname.split('/').filter(Boolean).find((segment) => !reserved.includes(segment)) || '';
}

function normalizedApiBase() {
  const configured = requiredEnv('API_BASE_URL', 'API_URL') || 'http://localhost:5000/api';
  const withoutTrailingSlash = configured.replace(/\/+$/, '');
  return /\/api$/i.test(withoutTrailingSlash)
    ? withoutTrailingSlash
    : `${withoutTrailingSlash}/api`;
}

export function setup() {
  const email = requiredEnv('BUSINESS_EMAIL', 'TEST_BUSINESS_EXISTING_ACCOUNT');
  const password = requiredEnv('BUSINESS_PASSWORD', 'TEST_BUSINESS_EXISTING_PASSWORD');
  const slug = requiredEnv('BUSINESS_SLUG') || slugFromLink(__ENV.TEST_BUSINESS_EXISTING_LINK);

  if (!email || !password || !slug) {
    throw new Error('Set API_BASE_URL, business test credentials, and BUSINESS_SLUG (or TEST_BUSINESS_EXISTING_LINK).');
  }

  return {
    apiBase: normalizedApiBase(),
    email,
    password,
    slug,
  };
}

let token = '';
let loginAttempted = false;

function login(data) {
  if (token) return true;
  if (loginAttempted) return false;
  loginAttempted = true;

  const response = http.post(
    `${data.apiBase}/auth/login`,
    JSON.stringify({ email: data.email, password: data.password }),
    {
      headers: { 'Content-Type': 'application/json' },
      tags: { endpoint: 'auth-login' },
    }
  );
  const valid = check(response, {
    'login returns HTTP 200': (res) => res.status === 200,
    'login response includes a token': (res) => {
      if (res.status !== 200) return false;
      const body = res.json();
      return typeof body.token === 'string' && body.token.length > 0;
    },
  });

  if (!valid) return false;
  token = response.json('token');
  return true;
}

function getJson(data, endpoint, path, authToken, validateBody) {
  const response = http.get(`${data.apiBase}/${path}`, {
    headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
    tags: { endpoint },
  });
  const validResponse = check(response, {
    [`${endpoint} returns HTTP 200`]: (res) => res.status === 200,
    [`${endpoint} responds with JSON`]: (res) => {
      const contentType = res.headers['Content-Type'] || res.headers['content-type'] || '';
      return res.status === 200 && contentType.toLowerCase().includes('application/json');
    },
  });

  if (!validResponse) return null;

  const body = response.json();
  check(body, {
    [`${endpoint} has a valid response shape`]: validateBody,
  });
  return body;
}

function futureDate(daysAhead) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysAhead);
  return date.toISOString().slice(0, 10);
}

export default function (data) {
  getJson(data, 'health', 'health', '', (body) => body.status === 'ok');

  if (!login(data)) {
    sleep(1);
    return;
  }

  getJson(data, 'auth-me', 'auth/me', token, (body) =>
    Boolean(body.business && body.business.slug && !Object.prototype.hasOwnProperty.call(body.business, 'password'))
  );

  const slug = encodeURIComponent(data.slug);
  const business = getJson(data, 'business-profile', `business/${slug}`, '', (body) =>
    Boolean(body.business && body.business.slug === data.slug && Array.isArray(body.business.services))
  );

  getJson(data, 'public-services', `services/business/${slug}`, '', (body) =>
    Array.isArray(body.services)
  );
  getJson(data, 'public-gallery', `gallery/business/${slug}`, '', (body) =>
    Array.isArray(body.gallery)
  );
  getJson(data, 'public-reviews', `reviews/business/${slug}`, '', (body) =>
    Array.isArray(body.reviews) && Boolean(body.stats && typeof body.stats.totalReviews === 'number')
  );

  getJson(data, 'owner-services', 'services/my-services', token, (body) =>
    Array.isArray(body.services)
  );
  getJson(data, 'owner-gallery', 'gallery/my-gallery', token, (body) =>
    Array.isArray(body.gallery)
  );
  getJson(data, 'owner-reviews', 'reviews/my-reviews', token, (body) =>
    Array.isArray(body.reviews) && Boolean(body.stats && typeof body.stats.totalReviews === 'number')
  );
  getJson(data, 'owner-bookings', 'bookings/my-bookings', token, (body) =>
    Array.isArray(body.bookings)
  );

  const service = business && business.business.services.find((item) => item.isActive !== false);
  check({ service }, {
    'business has an active service for slot checks': (value) => Boolean(value.service && value.service.id),
  });

  if (service && service.id) {
    const date = futureDate(7);
    const slotsPath = `bookings/available-slots/${slug}/${date}?serviceId=${encodeURIComponent(service.id)}`;
    getJson(data, 'available-slots', slotsPath, '', (body) =>
      Array.isArray(body.availableSlots) &&
      Array.isArray(body.takenSlots) &&
      typeof body.closedDay === 'boolean'
    );
  }

  sleep(0.5 + Math.random());
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function metricValue(metrics, metricName, field) {
  const metric = metrics[metricName];
  return metric && metric.values ? metric.values[field] : undefined;
}

function formatValue(value, suffix = '') {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'n/a';
  return `${value.toFixed(2)}${suffix}`;
}

export function handleSummary(data) {
  const metrics = data.metrics || {};
  const rows = [
    ['HTTP requests', formatValue(metricValue(metrics, 'http_reqs', 'count'))],
    ['Failed request rate', formatValue(metricValue(metrics, 'http_req_failed', 'rate') * 100, '%')],
    ['Checks passed', formatValue(metricValue(metrics, 'checks', 'rate') * 100, '%')],
    ['Request duration p95', `${formatValue(metricValue(metrics, 'http_req_duration', 'p(95)'))} ms`],
    ['Request duration p99', `${formatValue(metricValue(metrics, 'http_req_duration', 'p(99)'))} ms`],
    ['Maximum virtual users', formatValue(metricValue(metrics, 'vus', 'max'))],
    ['Iterations', formatValue(metricValue(metrics, 'iterations', 'count'))],
  ];
  const metricRows = rows.map(([name, value]) =>
    `<tr><th>${escapeHtml(name)}</th><td>${escapeHtml(value)}</td></tr>`
  ).join('');

  const thresholdRows = [];
  Object.keys(metrics).forEach((metricName) => {
    const thresholds = metrics[metricName].thresholds || {};
    Object.keys(thresholds).forEach((expression) => {
      const passed = thresholds[expression].ok;
      thresholdRows.push(
        `<tr><td>${escapeHtml(metricName)}</td><td>${escapeHtml(expression)}</td><td class="${passed ? 'passed' : 'failed'}">${passed ? 'PASS' : 'FAIL'}</td></tr>`
      );
    });
  });

  const rawSummary = JSON.stringify(data, null, 2);
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Fortly API performance report</title>
  <style>
    body{font:15px/1.5 system-ui,sans-serif;max-width:1000px;margin:36px auto;padding:0 20px;color:#18212f;background:#f6f8fb}
    h1{margin-bottom:4px} .subtitle{color:#5d6878;margin-top:0}
    section{background:white;border:1px solid #dfe5ec;border-radius:10px;padding:20px;margin:18px 0}
    table{width:100%;border-collapse:collapse} th,td{text-align:left;padding:10px;border-bottom:1px solid #e8edf2}
    th{font-weight:600} .passed{color:#087443;font-weight:700} .failed{color:#b42318;font-weight:700}
    pre{max-height:520px;overflow:auto;background:#111827;color:#e5e7eb;padding:16px;border-radius:8px;font-size:12px}
  </style>
</head>
<body>
  <h1>Fortly API performance report</h1>
  <p class="subtitle">Profile: ${escapeHtml(profile)} · Generated: ${escapeHtml(new Date().toISOString())}</p>
  <section><h2>Summary</h2><table>${metricRows}</table></section>
  <section><h2>Threshold results</h2><table><thead><tr><th>Metric</th><th>Threshold</th><th>Result</th></tr></thead><tbody>${thresholdRows.join('')}</tbody></table></section>
  <section><h2>Raw k6 summary</h2><pre>${escapeHtml(rawSummary)}</pre></section>
</body>
</html>`;

  return {
    'k6-api-performance.html': html,
    'k6-api-summary.json': rawSummary,
  };
}
