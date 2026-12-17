# Automated tests by role

Reference reviewed: `main` at `a48865b`. Tests exercise the actual Express application, Prisma queries and PostgreSQL procedures. The runner also builds both applications and runs frontend logic tests. It does not switch branches or pull changes. Each result records the checked-out commit.

## Quick commands

Run from the repository root using Node **22.22+ within Node 22**. Install root, backend and frontend dependencies first (`npm ci` in each folder).

```powershell
# Safe first run: no database required
npm run test:unit

# See selection without running or connecting to anything
npm run test:plan
npm run test:student -- --plan

# Full run after preparing a disposable database (instructions below)
npm run test:all -- --env backend/.env.testing

# Individual roles
npm run test:student -- --env backend/.env.testing
npm run test:organizer -- --env backend/.env.testing
npm run test:moderator -- --env backend/.env.testing
npm run test:admin -- --env backend/.env.testing
npm run test:absolute-admin -- --env backend/.env.testing

# Focus on one suite
node scripts/test-project.mjs --suite student-workflows.test.mjs --env backend/.env.testing
node scripts/test-project.mjs --suite moderation-queues.test.mjs --env backend/.env.testing
```

Role commands include shared flows involving that role. For example, testing an organizer's announcements also needs students who save them. Test files create and log in their own accounts; you do not need to supply five real users' passwords.

The normal runner checks pending migrations and refuses to continue if the test database is behind. It never deploys migrations or seeds automatically. Use `--no-build` only when the generated Prisma client and backend/frontend output already match the current code.

## One-time database preparation

**Use a new disposable database. Do not use the team's shared TEST_DATABASE_URL/demo database.** Lifecycle tests intentionally exercise deletion, deactivation, sessions, sanctions and administrator constraints. Some existing tests temporarily update seeded records inside rolled-back transactions. A separate URL alone does not make a shared database disposable.

1. Create an empty PostgreSQL database (local PostgreSQL, a dedicated Docker container, or a dedicated cloud test branch).
2. Copy the example:

```powershell
Copy-Item testing.env.example backend/.env.testing
```

3. Edit `backend/.env.testing`: set `TEST_DATABASE_URL` to that empty database and choose `IRL_TEST_PASSWORD`. Keep the comparison-only `DATABASE_URL` pointing at the unused guard database in the example. Never run the normal application with this test-only file.
4. Prepare it:

```powershell
npm run test:prepare -- --env backend/.env.testing
npm run test:all -- --env backend/.env.testing
```

Preparation checks for existing users **before applying migrations**, refuses a populated database, then deploys the repository migrations and creates a small baseline in one transaction. It does not reset/drop any database. Run preparation once per empty database; subsequent test runs use the same prepared test database.

Baseline accounts (test database only; all use the private `IRL_TEST_PASSWORD` you selected):

| Role | Email |
|---|---|
| Absolute administrator | `TEST_ABSOLUTE_ADMIN_EMAIL` from the test file |
| Normal administrator | `test.admin@irlg.test` |
| Approved moderator | `test.moderator@irlg.test` |
| Organizer with organization | `test.organizer@irlg.test` |
| Onboarded student | `test.student@eng-st.cu.edu.eg` |

Preparation also adds an interest, a selected student interest, and a venue required by existing suites. It sends no emails. These credentials are fixtures, separate from your demo accounts. If preparation or a test is interrupted, inspect the failure and use a fresh disposable database when necessary; do not delete unfamiliar records to make tests pass.

## Coverage by role

| Role / area | Functional checks and edge cases |
|---|---|
| All roles: authentication | Signup, verification/onboarding, duplicate emails, faculty domain, wrong credentials, login/logout, profile validation, fixed student gender, password change/reset, expired or reused codes, session revocation, rate limiting, untrusted origins, profile photo upload mocks |
| Student: outings and catalog | Custom interests, venue selection/privacy, discovery/search/filtering, recommendations, own-host visibility, audience/year/budget restrictions, block visibility, create/edit/cancel/complete rules, invalid IDs/dates/fields, counts and pagination |
| Student: participation | Duplicate request, own-host prohibition, host-only management, reject/reapply, last-seat approval race, capacity excludes host, acceptance/rejection notifications, stable notification IDs, contact consent/revocation, attendance after end only, attended/no-show correction |
| Student: saved/reminders/history | Idempotent save/unsave, persisted reminder flag, per-account isolation, missing save, invalid boolean, started/cancelled outing reminder rejection; history and participating query validation |
| Student: carpool | Host/accepted-member eligibility, future departure and end-minus-two-hours boundary, driver exclusion from passenger seats, unique offer, multiple pending requests, acceptance cancels alternatives, last-seat race, private pairwise consent, revocation, owner-only management, close/cancel, all/offered/joined queries, foreign outing IDs, invalid paging |
| Student: community | Review eligibility and validation; memories, comments, reactions and ownership; love state persistence and notifications; block/deleted-parent visibility; quests/progress/completion, one-time reward procedures and leaderboard |
| Organizer | Organization profile and ownership, announcement create/edit/publish/withdraw/delete, valid publication windows, student visibility, per-announcement/total saves, most-saved ranking/limit and own save state, other organizer isolation, cover image signature/size validation and mocked storage failure |
| Moderator | Approval gating, report submission/decision permissions, sanctions and blocks; venue creator/source filters and counts; draft announcement list/detail; outing list/detail independent of student audience; remove/restore visibility; report queue/detail filters and malformed dates/IDs/pages |
| Normal administrator | Moderator decisions, staff signup and role invitations, acceptance/session changes, account activation/deactivation and sanctions, reports/statistics/aggregates, quest definitions, catalog availability, deletion permission and owner-password checks |
| Absolute administrator | Shared admin flows plus unique absolute designation, regular-admin deletion permission, self/absolute-target protection, deletion audit constraints and privacy, rollback and race checks |
| Frontend logic | Overnight schedules including year/month/leap-day rollover; notification read state across refresh and five-minute expiry |
| Email/storage adapters | Branded OTP/reminder HTML, escaping, Cairo time, scheduler-to-mail payload, plain-text fallback, simulated provider success/failure; no real sends or uploads |

The suite names and role selection are maintained in `scripts/test-manifest.mjs`. Scenarios within existing files often contain multiple API requests/assertions, so the test count is not the number of tested endpoints.

## Results and failure handling

Each run that passes the initial environment/argument checks writes `test-results/<timestamp>/`:

- `SUMMARY.md`: suite/check pass or fail, test counts and skips.
- `summary.json`: machine-readable result, role and commit.
- One log per suite/build step.

Commands exit with code `0` on success, `1` on failure, or `130` when interrupted. Files run sequentially so shared seeded constraints and counters do not compete across suites. The two seat-capacity tests deliberately issue concurrent requests within their private fixtures. A suite exceeding ten minutes is terminated. Individual suite failures do not suppress the remaining suites.

## What this does not prove

These are **API integration and logic tests, not a complete browser click-through suite**. They do not establish visual appearance, hover contrast, keyboard accessibility, every modal/redirect, or every possible input combination. The existing live smoke suite is separate:

```powershell
# Only after starting frontend + backend against the disposable database
# This checks health, database connection, documentation and the Vite proxy.
cd backend
npm test
```

Real Mailjet delivery and Cloudinary hosting are intentionally not tested. Tests use memory mail, mocked HTTP/SDK calls, and dummy provider credentials. The test application is imported without starting the real reminder background worker. Never start the regular development server against the test database while the suite is running.

Features absent from main are not invented by the tests. Examples found during review: no memory-save endpoint, no announcement-reminder endpoint, no standalone student carpool page, and full quest/badge editing UI calls are not fully supported by the corresponding update routes. These require implementation or a separate expected-failure specification; passing the current suites does not mark them finished.

## Validation during preparation of this change

Backend Prisma generation and TypeScript build, frontend TypeScript and production build, and **74 database-free tests across 10 suites** passed (zero failures/skips). Database integration suites were **not run against the shared demo database**. New integration scenarios require the disposable database setup above before their behavior can be confirmed.
