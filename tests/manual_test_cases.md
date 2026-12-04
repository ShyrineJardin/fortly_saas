# Fortly Manual Test Cases

## Test setup and execution notes

- Use `BASE_URL` and `API_URL` from `.env.test`; do not copy credentials or personal test data into this document or test evidence.
- For business-owner scenarios, use the existing test account variables in `.env.test`. For signup and destructive scenarios, use a disposable account/business.
- For client scenarios, use a business link from `TEST_BUSINESS_EXISTING_LINK` and the client test values in `.env.test`.
- Authenticated API calls require the relevant bearer token. Obtain it by logging in through the UI or `POST /auth/login`; do not paste tokens into reports.
- Do not use shared production-like records for delete, cancellation, or subscription changes. Do not call `GET /admin/reset-admin`; it resets/deletes admin records.
- `API_URL` already includes `/api`. Append the paths below to it.
- UI flows are automated in `tests/specs/ui/` and use page objects from `tests/pages/`. Run them with `npx playwright test --project=chromium --workers=1`. Most UI specs stub API responses; `live-account.ui.spec.ts` uses the existing `.env.test` account for read-only live checks.
- API specs are in `tests/specs/api/` and can be run with `npx playwright test --project=api --workers=1`. They use `API_URL` and the existing business test account. State-changing success scenarios are intentionally not run against shared data; use an isolated disposable API environment before automating those flows.

## Environment observation

The app's base URL redirected `/` to `/business/login`. During the initial exploration, a direct `GET {API_URL}/health` returned HTTP `503` and the public business page did not finish loading. On a read-only follow-up with the existing test business account, login succeeded, `/health` returned HTTP `200`, and the authenticated gallery, services, reviews, and in-app calendar views loaded. The public business gallery, services, and reviews also loaded, and appointment lookup returned HTTP `200`. No bookings or other records were created or changed. This confirms service availability only, not the full API cases below.

## UI test cases

| ID | Page / feature | Steps | Expected result |
|---|---|---|---|
| UI-01 | App entry | Open `BASE_URL`. | Redirects to `/business/login`; Fortly login page and title render without a broken layout. |
| UI-02 | Business login | Submit incorrect credentials; then use the existing test business credentials. Toggle password visibility before submitting. | Invalid login shows an inline error and stays on login. A valid account routes to `/business/gallery` when onboarding is complete, otherwise `/business/onboarding`; the password toggle changes masking only. |
| UI-03 | Signup validation | Open `/business/signup`. Submit with required fields empty, passwords that differ, a password shorter than six characters, and without accepting terms. Then enter valid values and accept terms. | Invalid submissions are blocked with a clear validation message. Password confirmation and six-character minimum are enforced; Create Account is disabled until terms are accepted. A valid disposable signup proceeds to onboarding and shows a normalized public slug preview while typing the business name. |
| UI-04 | Signup integrations | From signup, open the Terms of Service and Privacy Policy links; separately try “Sign up with Google” in the configured test browser. | Legal links should resolve to their policy pages; currently these paths are not registered in the app and should be tracked if they land on Not Found. Google should start the configured OAuth flow and return to the correct onboarding/login destination without exposing an error or token in the UI. |
| UI-05 | Forgot password | Open `/business/forgot-password`; submit a valid-format account email, then a valid-format unknown email. | Button shows a sending state. Success displays “Check your email” and clears the input for either email, without disclosing whether the account exists. A server/mail failure shows an inline error. Back to Login returns to `/business/login`. |
| UI-06 | Reset password | Open `/business/reset-password` without a token; then open a valid reset link from the test mailbox. Try mismatched and under-six-character passwords, then a valid matching pair. Reuse the token afterward. | Missing/expired/used token is rejected with a request-new-link path. Invalid values are rejected. A valid reset succeeds, shows confirmation, routes to login, and the token cannot be reused. Password visibility controls work. |
| UI-07 | OAuth callback | Visit `/auth/callback` without query parameters; then use a valid test OAuth callback and an error callback. | Missing token routes to login with an authentication error. OAuth error routes to login with an error. Valid callback stores the session and routes to gallery or onboarding based on onboarding status. |
| UI-08 | Business onboarding | With a newly registered/incomplete business, open `/business/onboarding`. Try submit with missing business name, owner, or category; choose a category, complete required fields, and optionally upload a valid logo (the automated preview check uses `tests/assets/logo.jpg`). Also try a non-image and an image over 5 MB. | Required fields are enforced. Valid logo previews and is accepted; unsupported/oversized files are rejected with an error. Successful completion updates the business, saves its public slug, and routes to `/business/gallery`. |
| UI-09 | Business navigation and session | Sign in as the test business. Visit `/business`, `/business/gallery`, `/business/services`, `/business/reviews`, and `/business/calendar`; test sidebar/top tabs and sign-out. Repeat at a narrow viewport. | `/business` resolves to gallery. Navigation selects the matching page and works at mobile and desktop widths. Expired/invalid sessions return to login; sign-out clears the business session. Calendar is reachable from the business navigation. |
| UI-10 | Business gallery | On `/business/gallery`, upload a supported image and video (the automated visibility checks use `tests/assets/sample-image.png` and `tests/assets/sample-video.mp4`), open items in the lightbox, move next/previous, close it, and delete a disposable item after confirming. | Empty state appears when there is no media. Upload progress is shown; uploaded image/video appears in the grid, video plays, lightbox controls work, and confirmed deletion removes the item. Canceling the delete confirmation leaves it unchanged. |
| UI-11 | Services, hours, and booking policy | On `/business/services`, create, edit, deactivate, and delete a disposable service. Exercise appointment, preparation/order, and occupancy/rental types. Edit booking policy, weekly hours, rest periods, buffer time, and concurrent-booking setting; reload the page and public services page. | Saved values persist and render accurately. Service types retain their behavior/labels. Policy and hours persist and affect client-visible policy and available dates/slots. Canceling an edit does not save it. |
| UI-12 | Business reviews | Open `/business/reviews`; inspect rating, counts, and reviews. Reply to a review, cancel a reply, save a reply, then edit it. | Summary counts and average match the review list. Empty state is clear. A reply is saved once, appears as “Your reply,” can be edited, and blank replies are rejected. |
| UI-13 | Business calendar | Open `/business/calendar`. Change month, select Today, switch Month/List, search by client/email/service, filter by status, open a booking, and update its status. | Calendar and list represent the same filtered bookings. Search/filter and month controls update results; booking details show correct information; allowed status changes persist and refresh the view. |
| UI-14 | Client gallery | Open the business link from `TEST_BUSINESS_EXISTING_LINK`, visit its gallery tab, open image/video items, navigate the lightbox, and close it. | Business branding and public navigation render; gallery content appears in order, videos are indicated/play, and lightbox controls work. Empty gallery has a friendly empty state. |
| UI-15 | Client services | From the same business page, open Services and inspect service cards and booking policy. Select each available service type. | Active services show name, price, duration, description, image, and type. Policy is visible. Selecting a service continues to the booking flow with the correct service selected. |
| UI-16 | Client booking | Select an appointment service, choose a future open date/time, enter client details, and accept policy. Also try missing required details, missing policy acceptance, a closed date, and a slot taken by another booking. Repeat for preparation and occupancy services. | Required name/email/phone, date/time rules, and policy acceptance are enforced. Only valid available dates/slots can be selected. Preparation/occupancy flow uses its date rules and occupancy shows the span. Successful submission creates one pending booking and proceeds to confirmation; a concurrent booking conflict displays an actionable error without creating a duplicate. |
| UI-17 | Booking confirmation and appointment widget | Complete a booking and inspect confirmation details. Use the appointment widget to look up bookings by the test client email, cancel an upcoming booking with a reason, and try canceling a completed/cancelled booking. | Confirmation shows business, service, date/time, location, and chat-history indicator when applicable. Appointment lookup returns only matching bookings; cancellation requires a reason, refreshes the list, and terminal bookings cannot be canceled. “Book another” returns to services. |
| UI-18 | Client reviews | Open the public Reviews tab. Open “Write a Review”; try blank name/email/review/rating, submit a valid review, and submit again with the same client email. | Average/count and approved reviews render. Required values and 1–5-star selection are enforced. Valid review appears after refresh; a repeat review is rejected with a clear message. |
| UI-19 | Client chat | Open the chat widget as a first-time client, submit name/email, send a text message, close/reopen the widget, and continue as a returning client. Test the attachment control with supported media and, with the business session open in another browser, confirm real-time delivery/read state. | New and returning flows validate identity and load the correct conversation. Messages/attachments render, send state is clear, and real-time notifications/typing/read indicators update both sides. |
| UI-20 | Paused, missing, and unknown routes | Visit a known paused business link, a nonexistent business slug, `/404`, and an arbitrary unknown route. | Paused business shows unavailable information without booking content; an unknown business and unknown route show the Not Found screen. |
| UI-21 | Admin authentication and dashboard | Open `/admin/dashboard` without an admin session; sign in at `/admin/login` with valid test admin credentials; inspect dashboard stats and quick actions; log out and revisit dashboard. | Unauthenticated access redirects to admin login. Valid login opens the dashboard with business/booking/revenue/paused metrics. Quick actions open the correct filtered business list. Logout clears admin session and protects dashboard again. |
| UI-22 | Admin business list | Open `/admin/businesses`; search by business name/email/owner, change status and plan filters, follow pagination, and use Manage. | Search applies after typing settles; filters reset to page one and combine correctly; totals and pagination match returned rows; Manage opens the selected business detail. Empty results show an empty state. |
| UI-23 | Admin business detail | Open a disposable business detail. Change subscription plan/status; extend a trial; pause and unpause with a reason; open its website. Test delete only on a disposable seeded business after confirming the warning. | Each action shows loading state, persists the new value and refreshes the detail. Trial extension advances the existing trial end date by the selected days. Pause/unpause state and reason are reflected. Delete removes the record and returns to the list. |
| UI-24 | Admin responsive layout / not found | Repeat admin navigation at mobile width; open an unknown route and the Terms/Privacy links from signup. | Mobile menu opens, navigates, and closes; unknown routes show Not Found. Terms/Privacy currently have no matching registered routes and need product/legal-page follow-up if they should be live. |

## API test cases

Use `{API_URL}` as the origin/base path from `.env.test`. For authenticated cases, use `Authorization: Bearer <business-token>` or `Authorization: Bearer <admin-token>` as appropriate. Confirm response bodies as well as status codes; never reuse state-changing payloads against shared data.

| ID | Request(s) | Steps | Expected result |
|---|---|---|---|
| API-01 | `GET /health` | Call the health endpoint without authentication. | HTTP 200 JSON with `status: "ok"` and a running-server message. |
| API-02 | `POST /auth/signup`, `POST /auth/login`, `GET /auth/me` | Register a unique business; repeat with the same email/name; log in with valid and invalid credentials; call `/auth/me` with and without a token. | Signup returns 201 with business identity/slug and token; duplicate email/name is 400. Login succeeds with token and business onboarding status; wrong credentials are 400. `/me` returns business without password for a valid token and rejects missing/invalid token. |
| API-03 | `POST /auth/forgot-password`, `POST /auth/reset-password` | Request a reset for known and unknown valid-format emails; test missing/invalid/expired token, password under six characters, valid reset, and token reuse. | Forgot-password returns the same non-enumerating success message for known/unknown emails. Reset rejects invalid input/token with 400; valid reset succeeds, clears token fields, and invalidates the token. |
| API-04 | `DELETE /auth/account` | With a disposable authenticated business, attempt deletion while pending/confirmed bookings exist, then after those fixtures are resolved. | Active bookings block deletion with 400 and a booking summary. Otherwise related data and the account are deleted successfully. |
| API-05 | `GET /business/:slug`, `PUT /business/onboarding`, `PUT /business/profile`, `PUT /business/booking-policy` | Get existing, unknown, and paused business slugs. Update onboarding/profile/policy with and without auth; include a schedule, logo, buffer time and concurrent limit in profile. | Public business returns 200 without password and includes associated active content; missing slug is 404; paused business is 403 with `isPaused`. Protected writes reject unauthenticated calls and persist only the authenticated business's data. Onboarding/profile return the updated business; policy returns saved policy. |
| API-06 | `GET /services/business/:slug`, `GET /services/my-services`, `POST /services`, `PUT /services/:id`, `DELETE /services/:id` | Read public and owner services; create/update/deactivate/delete a disposable service, including each service type and optional image; try a different business's service ID. | Public read contains active services only; owner read requires auth and includes inactive items. Create returns 201; update/delete return success; missing/foreign IDs are 404; no token is rejected. |
| API-07 | `GET /gallery/business/:slug`, `GET /gallery/my-gallery`, `POST /gallery`, `PUT /gallery/:id`, `DELETE /gallery/:id` | Read public/owner gallery; upload image and video with caption/order; attempt missing file; edit and delete disposable items. | Public/owner reads return ordered gallery; owner actions require auth. Upload returns 201 with correct media type/URL, missing file is 400, updates persist, and delete removes the item. |
| API-08 | `GET /reviews/business/:slug`, `GET /reviews/my-reviews`, `POST /reviews`, `PUT /reviews/:id/reply` | Read public/owner reviews and stats; submit a valid and duplicate review; add/edit a reply as owner; try replying without auth or to another business's review. | Public response includes approved reviews, business name, total and average rating; owner response includes all reviews and reply count. Create returns 201, duplicate is 400, reply requires owner auth and updates only that owner's review. |
| API-09 | `GET /bookings/available-slots/:businessSlug/:date`, `POST /bookings/check-availability`, `POST /bookings` | Query an open and closed date; check an open/taken slot; create a booking with valid test service/client details; then attempt the same slot again. | Slot response includes available/taken slots, closed-day/occupancy flags, timezone and booking constraints. Availability response accurately reflects the slot. Create returns 201 pending booking; unavailable/reused slot is 400; unknown business/service is 404. |
| API-10 | `GET /bookings/my-bookings`, `GET /bookings/:id`, `GET /bookings/client/:clientEmail` | Fetch owner bookings with status/date filters; fetch one booking with/without owner token; query client bookings with and without `businessSlug`. | Owner endpoints require auth and return only that owner's bookings, with service/chat metadata. Client endpoint returns matching client bookings and associated service/business; optional slug limits results. Unknown IDs are 404. |
| API-11 | `PUT /bookings/:id/status`, `PUT /bookings/:id/reschedule`, `PUT /bookings/:id/cancel` | Update status to each supported value and an invalid value; reschedule a client booking to an available/unavailable date/time; cancel with reason and test cancelled/completed bookings. | Valid status updates require business auth; invalid status is 400 and foreign booking is 404. Reschedule succeeds only for active bookings and available slots. Cancel succeeds once with reason/notification; already cancelled or completed booking is rejected. |
| API-12 | `/chat/public/:businessSlug`, `/chat/conversations`, `/chat/clients/:businessSlug`, `/chat/messages/...`, `/chat/send`, `/chat/send-client`, `/chat/send-business`, `/chat/unread-count` | Read public business info and conversation/client/message lists; send business/client text messages; verify read/unread state and websocket delivery with both parties connected. | Public read/send endpoints return expected business/messages; authenticated business endpoints reject missing token and are scoped to that business. Sends return 201, increment unread state for the receiver, and emit the appropriate real-time event. Unknown business is 404. |
| API-13 | `GET /auth/google`, `GET /auth/google/callback` | Start Google business OAuth in the test environment and complete/cancel the provider flow. | Start redirects to Google; successful callback signs in or creates an incomplete business and returns to the app with correct onboarding state; failure returns to login with an error. |
| API-14 | `POST /admin/login`, `GET /admin/stats`, `GET /admin/businesses`, `GET /admin/businesses/:id` | Log in with valid/invalid admin credentials; call protected endpoints with no token and valid admin token; test search/status/plan/page/limit filters. | Invalid login is 401; valid login returns admin token/profile. Protected routes reject missing/invalid token. Stats provide business/booking/content/revenue aggregates; list returns filtered businesses and pagination; detail returns business relations without password, or 404. |
| API-15 | `PUT /admin/businesses/:id/subscription`, `/pause`, `/extend-trial`; `DELETE /admin/businesses/:id`; `PUT /admin/settings` | On disposable admin-managed records, change plan/status, pause/unpause, extend trial, test duplicate email/current-password errors in settings, and delete only a disposable business. | Valid changes persist and return updated business. Missing business is 404; wrong current password is 401; duplicate admin email is 400. Delete removes related records and returns success. All require admin auth. |
| API-16 | `POST /lemonsqueezy/create-checkout`, `POST /lemonsqueezy/webhook` | Test checkout with missing fields and with configured monthly/yearly variants. Test webhook with bad signature and a valid signed fixture for supported subscription events. | Missing fields return 400; valid configuration returns a checkout URL. Bad signature returns 401. Valid webhook returns `{received:true}` and updates matching subscription/trial state; do not send unsigned or real billing events to shared data. |

## Route inventory

- Business auth/setup: `/business/login`, `/business/signup`, `/business/onboarding`, `/business/forgot-password`, `/business/reset-password`, `/auth/callback`.
- Business workspace: `/business/gallery`, `/business/services`, `/business/reviews`, `/business/calendar` (and `/business` redirect).
- Public client workspace: `/:businessSlug/gallery`, `/:businessSlug/services`, `/:businessSlug/reviews`, `/:businessSlug/booking`, `/:businessSlug/confirmation`.
- Admin: `/admin/login`, `/admin/dashboard`, `/admin/businesses`, `/admin/businesses/:id` (and `/admin` redirect).
- Fallbacks: `/404` and unknown paths.

## API performance testing (Grafana k6)

The k6 script is `tests/k9-perfomance/api-load.js`. It exercises health, business login and profile, public services/gallery/reviews, authenticated owner reads, and available booking slots. It does not create bookings, reviews, messages, uploads, or account changes.

Install the Grafana k6 CLI using the [official installation guide](https://grafana.com/docs/k6/latest/set-up/install-k6/). On Windows, run `winget install k6 --source winget`. The package scripts use `tests/k9-perfomance/run-k6.cjs`, which locates k6 in the standard Winget install path and loads the required API URL and test account from `.env.test`; no manual environment setup is needed. To use a nonstandard k6 install, set `K6_PATH`.

Run each profile locally; the launcher finds k6 and loads the API URL and test account from `.env.test`:

```powershell
$env:STRESS_VUS = '25'
npm run k9:smoke
npm run k9:load
npm run k9:stress
```

Smoke uses 1 VU for 30 seconds; load ramps to `LOAD_VUS` (default 10); stress ramps to `STRESS_VUS` (default 25). Smoke/load thresholds are <1% failed requests, >99% checks passed, p95 <750 ms, and p99 <1500 ms. Stress allows <5% failed requests, >95% checks passed, p95 <2000 ms, and p99 <5000 ms.

For a live local dashboard, start the load profile and open `http://127.0.0.1:5665` while it runs:

```powershell
npm run k9:dashboard
```

To run the load profile and save the HTML dashboard report plus JSON summary:

```powershell
npm run k9:report
Start-Process .\k6-api-performance.html
```

To stream a locally executed load test to Grafana Cloud k6, set a Cloud k6 token in the environment (do not put it in `.env.test` or source control), then run:

```powershell
$env:K6_CLOUD_TOKEN = '<Grafana Cloud k6 token>'
npm run k9:cloud
```

This keeps the test-account credentials on the local runner while streaming metrics to Grafana Cloud. The command prints a run URL; open it for live results, or go to your Grafana Cloud stack's **k6 → Tests** and select the active run. Do not use remote `k6 cloud run` for this script because it would require sending the test credentials to the remote runner.

Every local run also exports `k6-api-performance.html` and `k6-api-summary.json` in the repository root. To save a load-profile report:

```powershell
npm run test:perf:load
Start-Process .\k6-api-performance.html
```

Both generated report files are ignored by Git.
