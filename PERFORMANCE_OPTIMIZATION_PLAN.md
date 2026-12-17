# IRL Gathering performance optimization plan

**Start with the landing images, duplicate requests and Memories feed.** These have measured costs and clear fixes. For students already signed in, prioritize Memories and Home over the public landing page. This is an execution plan; the measurements below are from the original app at `9a8f724`.

## What is slowing the site down?

| Where | Evidence | Why it matters | Tasks |
|---|---|---|---|
| `/` | Without scrolling, Chromium loaded **15.51 MB** of image bodies: seven hand/effect layers (4.59 MB) and five offscreen feature photos (10.92 MB). The intro also requested a 2.33 MB video. | Below-the-fold photos compete with the first screen. The hero ran 20 animations even while the intro was mounted. Frame cost still needs profiling. | 01–03 |
| Every cold visit | Vite produced **one 924.32 kB JS file** (238.87 kB gzip) and **one 361.69 kB stylesheet** (64.61 kB gzip). `App.tsx` statically imports pages for every role. | Guests and students download and parse staff screens. `/` also waits for `/api/auth/me` before choosing a screen. | 04–05 |
| `/student/announcements` | **4 board requests for 2 distinct URLs**, even in production. | The hottest list is fetched by two identical effects. The unfiltered board is fetched again just to build category chips. | 06 |
| `/student/home` | **11 API calls** for an empty account, **22** with multi-page hosting and 10 history pages. Two calls to `/api/quests`. Delaying quests alone by 1.2 s left recommendations and upcoming plans loading at 500 ms. | The dashboard waits for the slowest of five calls and then downloads extra pages for counters. Notifications request the same expensive quest data. | 07–08, 13–14 |
| `/student/memories` | **48 calls / 1.37 s** with 40 past outings; **216 calls / 5.87 s** with 200. Both feeds were empty, with a simulated 100 ms delay per API request. | `loadCampusMemories` fetches up to 10 history pages serially, then one request per outing in groups of five. Nothing renders until the last group finishes. | 09–12 |
| Protected APIs | Mocked Express requests counted **2 session lookups** for each of `/api/outings/1/memories` and `/api/outings/memories/notifications`, **4** for `/api/admin/administrators`. | Overlapping router guards reload the session and its identity relations within the same HTTP request. These are Prisma calls, not counts of SQL statements. | 09 |
| My Outings, Discover, Admin | Code inspection: a 30 s timer invalidates the visible list; obsolete searches continue in flight; Statistics requests nine lists plus a chart loop capped at 500 pages. | Potential periodic flicker, network contention and cost that grows with the dataset. | 15–18 |

**How to interpret the numbers.** Node 22.22.1, clean Linux install from the frontend lockfile, Vite 8.3.8 production build, Playwright with headless Chromium 158 at 1366×768. Fresh contexts, local assets, external fonts blocked, synthetic API responses. Landing measured after ~2.2 s with zero or six public outings. Image bytes exclude video, scripts and styles; file units here are decimal. Student counts include `/auth/me` and five notification calls, before polling. Memories timings are single illustrative navigation-to-empty-state samples, **not live server timings**. Session counts used the real Express router with stubbed Prisma/services. Neon latency, real-user Web Vitals, device GPU cost and deployed compression are unmeasured.

## How to hand off the work

Give each agent **one numbered task**, the common checks and its prerequisite results. `F/` means `frontend/src/`, `B/` means `backend/src/`. Use the named functions as anchors if line numbers move.

1. Run **00** first. Then choose the next unchecked task in a lane:
   - Public and startup: **01 → 02 → 03**, **04 → 05**.
   - Student requests: **06**, **07 → 08**, **15**.
   - Backend and feed: **09 → 10 → 11 → 12**.
   - Home: **09 → 13 → 14**; finish **07** before **14**.
   - After remeasurement: **16**, **17 → 18**, **19** only if relevant. Finish with **20**.
2. Keep one reviewable change per task. Serialize changes to the same file, especially `App.tsx`, `StudentHomePage.tsx`, `NotificationsProvider.tsx` and shared API definitions. Ship additive endpoints before switching consumers. If a switch fails, revert the consumer first.
3. Run the relevant checks below and the task's **Pass** check. Mark `[x]` only with evidence. If blocked, identify the missing prerequisite and leave it unchecked. Do not bundle unrelated refactors.
4. Append a handoff line under **Execution log**: `ID | commit | files | fixture | before → after | tests | remaining risk / next ID`. Record only sanitized metrics, never cookies, raw request headers or private records.

### Common checks

Run from the repository root with Node 22.22+ within major 22. Install with `npm ci` in each package in a clean checkout. If Vite reports a missing native Rolldown binding, install dependencies **on the OS running the build** in a fresh workspace; keep the lockfile.

```sh
# Frontend change
npm --prefix frontend run build
npm --prefix frontend run lint
npm --prefix frontend run preview -- --host 127.0.0.1
```

Use the printed preview URL for production measurements. Intercept `/api/**` for deterministic fixtures, or verify the preview proxy returns JSON from the isolated API. Do not count Vite dev modules or StrictMode's development effect replay as production traffic.

```sh
# Backend change: confirm isolated test DB config, then compile
node scripts/dev.mjs --check
npm --prefix backend run build
# Example: from backend/, choose only relevant test files for the task
cd backend
node --test --test-concurrency=1 test/memories.test.mjs test/deleted-post-visibility.test.mjs
```

For real integration checks use a separate migrated `TEST_DATABASE_URL` and `TEST_DATABASE_ISOLATED=yes` per `README.md`. Use the **root** dev launcher with `AUTH_MAIL_TRANSPORT=memory` for local browser integration; the backend entry point starts a reminder scheduler. Keep default/shared databases out of fixtures and profiling. Record pre-existing check failures separately.

## Execution checklist

### Baseline

#### [ ] 00 — Capture a repeatable before/after trace

1. Save a small Playwright fixture or documented DevTools recipe with the measurements. Use fresh contexts for cold loads and repeat navigation for warm loads. Test desktop and 390×844 mobile; keep browser, CPU/network settings and fixture identical across comparisons.
2. Guest: return 401 `UNAUTHENTICATED` for `/api/auth/me`, `{outings: []}` for `/api/outings/public`. Check first visit, intro already seen and reduced motion. Record resource `encodedBodySize`, LCP element, layout shifts, long tasks over 50 ms and a scroll trace.
3. Student: return a verified, active, onboarded user. Use 0/40/200 completed outings with unique IDs, 20 per history page, and empty per-outing memories. Delay each API reply 100 ms. Also test populated comments, multi-page hosting, a slow quest call, rapid filters and a 65 s idle period. Count requests by URL and initiator; time to first usable card or empty state, not just the shell.
4. Repeat three times and report medians and range. Separately record `/health`, `/api/db-health`, `/api/auth/me` and slow route timings on the isolated API, distinguishing first call after idle from warm calls.

**Pass:** reproducible baseline for the lane being assigned, including one slow or failing response. If live profiling is unavailable, proceed with fixture-based work and flag the live comparison as pending.

### Public and startup

#### [ ] 01 — Re-encode the 12 feature photos (implemented; full visual review pending)

- **Scope:** `frontend/public/images/feature-*.webp`, `F/features/landing/components/FeatureStripSection.tsx`.
- `file frontend/public/images/feature-*.webp` identifies **PNG** data in all 12 files. The cards are roughly 245–310 CSS px wide. Generate real WebP versions from the originals at ~640 px wide, quality 80, preserving aspect ratio. Use fresh asset URLs if cached. Keep masters recoverable in Git, outside the shipped assets.
- **Pass:** verify the file signatures, all 12 photos and both strip copies at 1×/2×. Target **≤1 MB combined** versus 26.27 MB. An in-memory Sharp trial produced 0.50 MB; visually check faces and text before accepting.

#### [ ] 02 — Shrink the hero and student banner (implemented; contact/transition visual checks pending)

- **Scope:** `F/features/landing/pages/LandingPage.tsx`, `F/features/student-home/pages/StudentHomePage.tsx`, their image assets.
- Encode the seven aligned layers at matching dimensions, preserving alpha and canvas offsets. Trial: 1080 px wide WebP quality 80 → **0.74 MB combined**. Trial for `hands-community.webp` at 800 px → **0.11 MB** from 1.18 MB. Supply smaller mobile sources where helpful. Keep the visible hero eager.
- **Pass:** target ≤1.2 MB for the seven layers and ≤200 kB for the banner. Compare screenshots at contact, transition and rest; check halos, alignment, mobile cropping and layout shift. Check the social preview reference in `frontend/index.html` if renaming.

#### [ ] 03 — Stop work behind the intro and offscreen (implemented; intro/replay and mobile timing checks pending)

- **Scope:** `F/features/landing/{pages/LandingPage.tsx,components/IntroOverlay.tsx,components/FeatureStripSection.tsx,styles/landing.css}`.
- Pause the hand scene while covered or out of view. Use intersection state to start the strip near the viewport and pause when hidden; reserve its dimensions. Native `loading="lazy"` already exists and still fetched five photos. Avoid mounting a second strip for reduced motion. Check a Performance trace before simplifying filters or changing the video.
- **Pass:** no running hand animations behind the intro or when scrolled away, no early strip downloads while covered, smooth loop on return. Test skip, Escape, replay, blocked autoplay and reduced motion. Compare frame times on a real phone.

#### [ ] 04 — Split staff and organizer routes (implemented; all-role deep-link checks pending)

- **Scope:** `F/App.tsx`. Use module-level `React.lazy` imports for admin, moderator and organizer layouts/pages. Place `Suspense` around the route content with the existing `LoadingState`. Keep guards and redirects intact. Check for shared imports that pull entire pages back into the entry.
- **Pass:** guest and student Network traces contain no staff-only page chunks. Report entry and total initial JS/CSS gzip sizes. Hard-refresh a nested URL for each role; verify unauthorized redirects and dev previews. Check styles on direct entry and after navigation.

#### [ ] 05 — Split student screens and check the startup path (implemented; error and slow-network checks pending)

- **Scope:** `F/App.tsx`, `F/features/auth/context/AuthContext.tsx`, `F/styles/variables.css`, `F/features/organizer/layouts/organizer-layout.css`.
- Lazy-load heavy secondary screens such as Memories, Quests, editing and profile. Keep common navigation responsive. Inspect the sequence JS → `/auth/me` → route chunk → data; avoid adding a serial wait on the common entry path. Consolidate the two identical Google Fonts CSS imports; check the actual waterfall before preloading anything.
- **Pass:** target ≤170 kB gzip **total initial JS** on `/` and `/login` including shared chunks; measure first navigation to Home too. Verify login, expiry, suspended accounts, onboarding, deep links and a failed chunk load. No flash of protected content or missing shared CSS.

### Student request volume

#### [ ] 06 — Remove duplicate announcement reads (implemented; interactive flows pending)

- **Scope:** `F/features/announcements/pages/AnnouncementsPage.tsx`, effects around lines 69–165.
- Remove the duplicate hottest effect. Derive categories from the successful unfiltered board response and retain them while filtering. Abort superseded searches through `api/announcements.api.ts`; retain the 300 ms debounce and independent retries.
- **Pass:** **4 → 2** board GETs on initial load (one unfiltered, one `most_saved&limit=3`); no duplicate on hottest retry. Test search, clearing filters, category chips, Saved, save/unsave and partial failures.

#### [ ] 07 — Share concurrent quest and badge reads (implemented; account-switch checks pending)

- **Scope:** `F/features/quests/api/quests.api.ts`, `F/features/notifications/NotificationsProvider.tsx`, Home and `StudentQuestsPage.tsx` callers.
- Share only identical in-flight GETs within the current session. Key by session generation and resource, clear settled/rejected entries, and invalidate on claim, logout, role/user change or expiry. Avoid a permanent global cache. Check timing again after route splitting; if calls no longer overlap, use one session-owned loader for the initial snapshot.
- **Pass:** one `/api/quests` on Home startup, one quests and one badges request on Quests startup. Failed requests can retry, claims refresh both consumers, and switching accounts never displays a previous user's data.

#### [ ] 08 — Coalesce notification refreshes (implemented; hidden-tab and error checks pending)

- **Scope:** `F/features/notifications/{NotificationsProvider.tsx,notification-context.ts}`.
- A student refresh makes five GETs at mount, every visible minute, on focus and on `irl:notifications-refresh`. The version check discards stale results but does not stop the work. Coalesce overlapping triggers, suppress redundant focus bursts and queue one trailing refresh if a mutation occurs in flight. Preserve the existing hidden-tab guard, read expiry and cross-tab sync.
- **Pass:** a focus burst makes at most one batch, no timer requests while hidden, and a mutation during a refresh is reflected afterward. Verify partial errors, unread counts, invitations for non-students and cleanup on logout.

### Shared backend and Memories

#### [ ] 09 — Authenticate once per HTTP request (implemented; DB-backed permission checks pending)

- **Scope:** `B/app.ts`, `B/features/auth/{middleware.ts,identity.ts}`, review/memory and admin router guards.
- Add a regression test counting `prisma.session.findUnique` with stubbed downstream reads. Reuse only a successfully validated identity on the **same Express request** or narrow redundant middleware mounts. Keep every existing verification, role, approval and invitation check, including checks currently applied by an earlier router. Never cache authentication across requests.
- **Pass:** **2 → 1** session lookups on both memory routes above and **4 → 1** on `/api/admin/administrators`. A subsequent request after revocation must fail. Test anonymous, unverified, suspended and wrong-role requests and public outings. Run `auth`, `staff-invitations`, `memories`, `admin-reporting` test files.

#### [ ] 10 — Add a paginated student memory feed API

- **Scope:** `B/features/memories/{memories.routes.ts,memories.service.ts}`, `B/features/saved-outings/saved-outings.service.ts`, `backend/test/memories.test.mjs`.
- Add `GET /api/outings/memories/feed?scope=all|mine&cursor=…`. Filter in Postgres **before** pagination using `getOutingHistory`'s completed + visible + (host or accepted participant) rules. Reuse `visibleOutingWhere` and deleted-author masking. Keep posting eligibility separate: host or accepted **and attended**.
- Return up to 20 `{memory, outing}` items with only needed outing fields, `nextCursor` and counts for the tabs. Use stable descending `(createdAt, memoryId)` ordering. Query related data in sets, never call `listMemories` per outing. Keep existing per-outing routes functional. Document the contract and invalid cursor behavior.
- **Pass:** query count for one page stays bounded from 40 to 200 outings. Test tied timestamps, no duplicates between pages, Mine, blocked/removed/deleted records, rejected participants and empty feeds. Run `memories` and `deleted-post-visibility`.

#### [ ] 11 — Switch Memories to the feed

- **Scope:** `F/features/memories/{api/memories.api.ts,pages/MemoriesPage.tsx}`.
- Replace the history loop and worker pool with the first feed page and a Load more action. Cancel obsolete requests, reset on scope/user changes, preserve ordering and counts after mutations. Fetch paginated eligible outing choices only when the composer opens, including outings with no posts. Keep the existing server checks for writes.
- **Pass:** **210 → 1 feed-specific GET** at initial load with 200 past outings, independent of history length. Target <1 s to the first result in the 100 ms fixture. Verify All/Mine, posting, comments, reactions, deletion, load-more failure/retry and navigation away mid-request.

#### [ ] 12 — Bound comment rendering if the populated trace still lags

- **Scope:** memory feed service, API types and `MemoriesPage.tsx`. Profile typing in one draft with 20 posts and many comments. Currently the page owns all drafts and maps all visible cards and comments.
- If payload dominates, return a small comment preview plus exact count and fetch older comments on demand with the same visibility checks. If React work dominates, move draft state to a keyed card and stabilize unrelated props. Make these separate changes.
- **Pass:** typing does not rerender every card; all comments remain reachable in order, with correct counts after add/delete. Record before/after commit durations and response bytes. Skip with evidence if already fast.

### Student dashboard

#### [ ] 13 — Replace page scans with one activity summary

- **Scope:** `B/features/saved-outings/`, `B/features/outings/outings.service.ts`. Register `GET /api/outings/summary` before the generic `/:outingId` route, using the existing verified student guards.
- Return hosted total, upcoming hosted and accepted counts, completed joined count, next plan with role, and latest hosted/joined items. Use counts and narrow, ordered first-row queries with one reference time. Match `getHostedOutings`, `getParticipatingOutings` and `getOutingHistory` visibility and status semantics. Exclude hosts from joined totals. Document tie-breaking and no-history fallbacks.
- **Pass:** compare with full paginated results for 0, 1, 21 and >200 records including cancelled, pending and blocked cases. No page loops, full card lists or private venue data. Add coverage to `outings.test.mjs`.

#### [ ] 14 — Show Home sections as each resolves

- **Scope:** `F/features/student-home/pages/StudentHomePage.tsx`, `F/features/outings/{services/outingService.ts,types/outing.types.ts}`, `F/api/endpoints.ts`.
- Replace hosted, participating and history loops with task 13. Start summary, recommendations and shared quests independently. Remove the `Promise.allSettled` barrier and page-count heuristics. Isolate loading, errors and retries by section. Ignore stale results on account change or unmount.
- **Pass:** **≤8 total startup API calls** with either small or large history: session + five notification sources including shared quests + summary + recommendations. Delay quests 1.2 s: recommendations and plans must display before it resolves. Verify accurate totals, empty states and retry of just the failed panel.

### Remaining hotspots

#### [ ] 15 — Remove periodic list flicker and obsolete searches

- **Scope:** `F/features/outings/pages/{MyOutingsPage.tsx,DiscoverOutingsPage.tsx}`, `F/features/outings/services/outingService.ts`. Work one page at a time.
- Separate the 30 s clock from `retryCount` and the list identity. Keep the current page visible during same-key refresh, pause polling when hidden, prevent overlap and revalidate on return. Use Axios `signal` for superseded GETs; preserve Discover's existing debounce and URL history. Do not cancel writes or show cancellation as an error.
- **Pass:** watch for 65 s, switch tabs, type rapidly, use Back and save a card. No periodic blank/loading replacement, stale results, reset scroll or hidden-tab requests. Check time-based actions still update.

#### [ ] 16 — Profile expensive database reads before changing SQL

- **Scope:** `B/features/quests/quests.service.ts` (`achievementRows`, `studentRank`) and `B/features/outings/outings.service.ts` (`discoverOutings`, `availableOnly`). Pick **one** slow query per change.
- Measure request time, SQL count, rows returned and database time. Quests reads five activity histories and ranks all active scorers; availability collects all open IDs before applying other filters. Use `EXPLAIN (ANALYZE, BUFFERS)` on representative read-only queries in the isolated DB. Compare existing indexes in schema and migrations.
- If justified, restrict activity to relevant quest windows or move availability into the filtered paginated query. Preserve distinct rewards, boundaries, privacy, sorting and totals. Propose an index only with a before/after plan and write-cost assessment.
- **Pass:** same results in `quests` or `outings` tests and lower measured warm latency/rows at representative scale. Report cold-start latency separately; skip speculative migrations and pool changes.

#### [ ] 17 — Aggregate admin chart data on the server

- **Scope:** `B/features/reporting/`, `F/features/admin/{api/admin.api.ts,components/StatisticsDashboard.tsx}`. Deliver the API and consumer in separate changes.
- Replace the `while (active)` report scan with 12 monthly counts and the next three open outings. Preserve the chart's local month boundaries, zero months, all-status totals and 6/12 month toggle. Leave detailed report pagination independent.
- **Pass:** one chart request regardless of report size, no traversal of `/admin/reports/outings` for the chart. Compare with the old totals across a year boundary. Run `admin-reporting` and check non-admin denial.

#### [ ] 18 — Replace admin snapshot list downloads

- **Scope:** `B/features/administration/reporting.routes.ts`, `F/features/admin/{hooks/usePlatformSnapshot.ts,api/admin.api.ts}`.
- Return grouped account, pending application and sanction counts from an admin-only endpoint. Preserve the directory's administrator exclusions, deletion rules and expired/revoked distinctions. Switch the hook after parity tests; keep moderator permissions separate.
- **Pass:** **9 → 1** snapshot GET, no directory or sanction rows downloaded just for totals, matching existing cards and retry behavior. Run `admin-reporting`.

#### [ ] 19 — Check delivery and uploaded image sizes on staging

- Inspect actual `Content-Encoding`, `Cache-Control`, repeat-visit transfers and displayed versus intrinsic image sizes. If needed, enable Brotli/gzip for JS/CSS at the serving layer, immutable caching only for versioned assets and revalidation for HTML. Keep personalized API responses private.
- If card images dominate, request appropriately sized variants for known Cloudinary uploads via `F/features/outings/utils/outingMedia.ts`. Preserve external URLs, SVG fallback and detail quality. `OutingCard` already uses lazy loading.
- **Pass:** report real headers, warm transfer and card bytes before/after. Confirm a new deployment loads fresh assets and broken images fall back once.

### Finish

#### [ ] 20 — Verify improvements and prevent regressions

1. Rerun 00 on the same devices and fixtures. Report before/after by route, including request count, image bytes, total initial JS/CSS, first useful result, interaction delay and long tasks. Flag any slower first navigation or layout regression.
2. Add lightweight checks for the measured regression risks: production bundle sizes, image signatures/bytes, duplicate GETs, feed request count independent of history size, session lookup count and visibility parity. Keep timing thresholds out of noisy CI until stable.
3. Check guest, student, organizer, moderator and admin navigation. On deployed traffic, if available, track mobile and desktop separately against p75 LCP ≤2.5 s, INP ≤200 ms and CLS ≤0.1. Lab samples are not field percentiles.

## Execution log

| ID | Commit | Files / fixture | Before → after | Checks | Remaining risk / next |
|---|---|---|---|---|---|
| Investigation | `9a8f724` | Production build, synthetic routes, stubbed session reads | Baselines above | Build and browser probes completed | Real API and device traces: 00 |
| 01–03 | `41ab382`, `89077b6` | 20 image assets, landing, desktop/mobile headless | strip 26.27 MB → 0.50 MB; hero 4.59 MB → 0.74 MB; banner 1.18 MB → 0.11 MB; desktop offscreen images 5 → 0 before scroll; 20 hero animations → 0 under intro | file signatures, build, lint, desktop/mobile screenshots | Real-device GPU and full intro/replay checks pending: 00, 20 |
| 04–05 | `5bd4295` | `App.tsx`, production preview | entry JS 924 kB → ~373 kB minified; initial JS transferred ~138 kB guest / ~124 kB login uncompressed | build, lint, direct-route browser fixtures for guest/student/admin/login | All-role login/deep-link and cold-network waterfall pending: 00, 20 |
| 06–08 | `3c486dd`, `b595b7b` | Announcements, Quests, Home, notifications, production browser fixture | Announcements 4 → 2 board GETs; Home quests 2 → 1 GET; focus burst with queued mutation → 2 notification batches | build, lint, authenticated page navigation and delayed notification fixture | Full user-switch, hidden-tab and partial-failure fixtures pending: 00, 20 |
| 09 | `59db5c3` | Auth middleware and isolated unit test | Memory 2 → 1; admin 4 → 1 session lookups | backend build, auth unit tests, stubbed Express request counts | DB-backed permission regression suite pending: 20 |
| 15 (partial) | `358ca7d` | My Outings timer, Discover request signal | timer no longer invalidates list every 30 s | build, lint | Keep unchecked until live visibility/rapid-search test: 15 |
