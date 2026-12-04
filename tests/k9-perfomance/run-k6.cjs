const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const dotenv = require('dotenv');

const repositoryRoot = path.resolve(__dirname, '..', '..');
const envFile = path.join(repositoryRoot, '.env.test');
const testEnv = fs.existsSync(envFile)
  ? dotenv.parse(fs.readFileSync(envFile))
  : {};

function getBusinessSlug(link) {
  const pathname = String(link || '')
    .replace(/^https?:\/\/[^/]+/i, '')
    .split(/[?#]/, 1)[0];
  const reserved = ['admin', 'business', 'booking', 'gallery', 'reviews', 'services'];
  return pathname.split('/').filter(Boolean).find((segment) => !reserved.includes(segment)) || '';
}

const childEnv = {
  ...process.env,
  API_BASE_URL: process.env.API_BASE_URL || process.env.API_URL || testEnv.API_URL || '',
  BUSINESS_EMAIL:
    process.env.BUSINESS_EMAIL ||
    process.env.TEST_BUSINESS_EXISTING_ACCOUNT ||
    testEnv.TEST_BUSINESS_EXISTING_ACCOUNT ||
    '',
  BUSINESS_PASSWORD:
    process.env.BUSINESS_PASSWORD ||
    process.env.TEST_BUSINESS_EXISTING_PASSWORD ||
    testEnv.TEST_BUSINESS_EXISTING_PASSWORD ||
    '',
  BUSINESS_SLUG:
    process.env.BUSINESS_SLUG ||
    testEnv.BUSINESS_SLUG ||
    getBusinessSlug(process.env.TEST_BUSINESS_EXISTING_LINK || testEnv.TEST_BUSINESS_EXISTING_LINK),
};

const args = process.argv.slice(2);
if (args[0] === 'dashboard') {
  childEnv.K6_WEB_DASHBOARD = process.env.K6_WEB_DASHBOARD || 'true';
  args[0] = 'run';
}

const candidates = [
  process.env.K6_PATH,
  'k6',
  path.join(process.env.ProgramFiles || 'C:\\Program Files', 'k6', 'k6.exe'),
  process.env.LOCALAPPDATA
    ? path.join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links', 'k6.exe')
    : '',
].filter(Boolean);

for (const executable of candidates) {
  if (executable !== 'k6' && !fs.existsSync(executable)) continue;

  const result = spawnSync(executable, args, {
    cwd: repositoryRoot,
    env: childEnv,
    stdio: 'inherit',
  });

  if (result.error && result.error.code === 'ENOENT') continue;
  if (result.error) {
    console.error(`Unable to start Grafana k6: ${result.error.message}`);
    process.exit(1);
  }
  process.exit(result.status === null ? 1 : result.status);
}

console.error('Grafana k6 was not found. Install it with "winget install k6 --source winget" or set K6_PATH.');
process.exit(1);
