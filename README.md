# Fortly

Fortly is a SaaS platform for small businesses, with public business pages, services, bookings, a gallery, reviews, and client chat.

This README describes the current automated tests, local setup, GitHub Actions workflow, and Grafana k6 performance commands.

## Test suite

Playwright tests live in `tests/specs/`. Reusable page objects and API helpers live in `tests/pages/`; upload fixtures are in `tests/assets/`.

```text
tests/
├── assets/
├── k9-perfomance/
│   ├── api-load.js
│   └── run-k6.cjs
├── manual_test_cases.md
├── pages/
└── specs/
    ├── api/
    │   ├── admin.api.spec.ts
    │   ├── auth.api.spec.ts
    │   ├── billing.api.spec.ts
    │   ├── bookings.api.spec.ts
    │   ├── business.api.spec.ts
    │   ├── chat.api.spec.ts
    │   ├── gallery.api.spec.ts
    │   ├── health.api.spec.ts
    │   ├── reviews.api.spec.ts
    │   └── services.api.spec.ts
    └── ui/
        ├── admin.ui.spec.ts
        ├── auth.ui.spec.ts
        ├── business.ui.spec.ts
        ├── client.ui.spec.ts
        └── live-account.ui.spec.ts
```

### UI coverage

- `auth.ui.spec.ts`: business authentication forms and validation.
- `admin.ui.spec.ts`: admin-facing screens and navigation.
- `business.ui.spec.ts`: business workspace, gallery, services, reviews, and Fortly's in-app bookings calendar.
- `client.ui.spec.ts`: public business pages, services, gallery, reviews, booking, and appointment flows.
- `live-account.ui.spec.ts`: read-only checks using the configured existing business test account.

Most UI scenarios use mocked API responses. The live-account tests use the configured test site and account and do not intentionally modify records.

### API coverage

- `health.api.spec.ts`: service health.
- `auth.api.spec.ts`: business authentication, authorization, password-reset validation, and Google Sign-In redirect.
- `business.api.spec.ts`: public business profile and protected update authorization.
- `services.api.spec.ts`, `gallery.api.spec.ts`, and `reviews.api.spec.ts`: public and owner reads plus validation of protected writes.
- `bookings.api.spec.ts`: availability, booking reads, and mutation validation.
- `chat.api.spec.ts`: public chat information and authenticated access checks.
- `admin.api.spec.ts`: admin authentication and access control.
- `billing.api.spec.ts`: checkout and webhook validation.

Google Calendar integration has been removed from the application. Google Sign-In is a separate feature and remains covered.

## Setup

### Requirements

- Node.js 20 (also used by GitHub Actions)
- npm
- Playwright browsers for UI tests

Install dependencies and browser engines:

```bash
npm ci
npx playwright install
```

Create a root `.env.test` file with the app URLs and a dedicated existing test business account. Keep credentials out of source control:

```env
BASE_URL=http://localhost:3000
API_URL=http://localhost:5000/api
TEST_BUSINESS_EXISTING_ACCOUNT=
TEST_BUSINESS_EXISTING_PASSWORD=
TEST_BUSINESS_EXISTING_LINK=
```

`playwright.config.ts` loads `.env.test`. For a local app, start the frontend and API with:

```bash
npm run dev
```

Set `BASE_URL` and `API_URL` to your deployed test environment when testing against a remote app. `API_URL` should include `/api`.

## Run Playwright tests

```bash
# Full configured matrix (includes Mobile Chrome and Mobile Safari)
npx playwright test

# CI-equivalent: API and desktop Chromium UI tests
npx playwright test --project=api --project=chromium --workers=1

# API tests only
npm run test:api

# UI tests in Chromium only
npx playwright test --project=chromium --workers=1

# Open the latest HTML report
npx playwright show-report
```

The UI projects are Chromium, Firefox, WebKit, Mobile Chrome, and Mobile Safari. GitHub Actions currently runs the API and Chromium projects: the current UI specs use desktop-oriented navigation and controls, and the mobile projects have failing responsive interactions. The full matrix remains available for continued mobile/browser compatibility work. The test runner writes its HTML report to `playwright-report/`.

### GitHub Actions

`.github/workflows/playwright.yml` runs the API and Chromium UI projects on pushes to `dev` and pull requests targeting `main` or `prod`. It pins the runner to Ubuntu 24.04 for Playwright browser compatibility, installs Chromium and its system dependencies with `npx playwright install --with-deps chromium`, then uploads the HTML report as the `playwright-report` artifact.

Configure these repository Actions secrets for the workflow:

- `BASE_URL`
- `API_URL`
- `TEST_BUSINESS_EXISTING_ACCOUNT`
- `TEST_BUSINESS_EXISTING_PASSWORD`
- `TEST_BUSINESS_EXISTING_LINK`

The same values can be supplied through `.env.test` for local runs.

## Grafana k6 performance tests

Performance scripts are in `tests/k9-perfomance/`. They run locally against the API configured by `API_URL` and use the existing business test account from `.env.test`. The workflow covers health, login, the authenticated profile, public business/services/gallery/reviews reads, owner reads, and booking availability. It does not create bookings or change account records.

Install Grafana k6. On Windows:

```powershell
winget install k6 --source winget
```

The npm commands use `run-k6.cjs`, which locates k6 on `PATH` or in its standard Winget location.

### Profiles

```bash
npm run k9:smoke
npm run k9:load
npm run k9:stress
```

- **Smoke:** 1 virtual user (VU) for 30 seconds.
- **Load:** ramps to `LOAD_VUS` (default 10), holds for 3 minutes, then ramps down.
- **Stress:** ramps to `STRESS_VUS` (default 25), holds for 3 minutes, then ramps down.

Smoke and load thresholds: failed requests below 1%, checks above 99%, p95 below 750 ms, and p99 below 1500 ms. Stress thresholds: failed requests below 5%, checks above 95%, p95 below 2000 ms, and p99 below 5000 ms.

Override the default VU counts in PowerShell if needed:

```powershell
$env:LOAD_VUS = '15'
$env:STRESS_VUS = '30'
```

### Live dashboard, saved report, and Grafana Cloud

```bash
# Start the load profile with the live local dashboard
npm run k9:dashboard
```

While it runs, open [http://127.0.0.1:5665](http://127.0.0.1:5665).

```powershell
# Run the load profile and create HTML and JSON reports
npm run k9:report
Start-Process .\k6-api-performance.html
```

The reports are written to the repository root:

- `k6-api-performance.html`
- `k6-api-summary.json`

Both files are generated locally and ignored by Git.

To stream a locally executed load test to Grafana Cloud k6, set a Cloud token in the environment (do not put it in `.env.test` or source control):

```powershell
$env:K6_CLOUD_TOKEN = '<Grafana Cloud k6 token>'
npm run k9:cloud
```

The command prints the run URL. Open it for live results or find the run under **Grafana Cloud → k6 → Tests**. The test and credentials remain on the local runner; only metrics are streamed.

## Manual cases

The UI and API manual steps, expected results, and environment notes are documented in [`tests/manual_test_cases.md`](tests/manual_test_cases.md).

## Transactional email

The server sends password-reset, booking, chat, and appointment-reminder emails through Brevo. Configure these variables in the server environment:

```env
BREVO_API_KEY=your_brevo_api_key
BREVO_SENDER_EMAIL=verified-sender@example.com
BREVO_SENDER_NAME=Fortly
```

Keep the API key server-side and out of source control. Verify the sender email or domain in Brevo before testing.
