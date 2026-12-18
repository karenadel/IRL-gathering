# Frontend performance changes

Measured on the checked-out `final/missings` branch (`f0fc999` before these edits), using the same local production build. These are asset sizes, not measured page-load timings.

| Initial asset | Before | After |
|---|---:|---:|
| Main JavaScript | 924.96 KB | 356.12 KB |
| Main JavaScript, gzip | 239.08 KB | 116.08 KB |
| Initial CSS | 361.98 KB | 25.62 KB |

Route components and workspace layouts now use React.lazy and the existing loading state. AuthScene still shares the original AuthLayout context through a small lazy route wrapper. A failed page chunk displays a reload action. Page-specific JavaScript and CSS are deferred; these figures do not mean the total application code disappeared. Landing page source/design was not changed.

Notifications, Home and Quests share pending quest/badge requests and reuse successful results for at most 15 seconds. Invitation reads and notification feeds use the same mechanism. Session checks share pending requests only, with no completed-session cache.

Data stays in memory. Writes invalidate shared reads both before and after the request; failed writes, session checks, permission/session failures and explicit session clearing invalidate them too. Manual notification refresh bypasses the cache. Failed reads are retried on the next request. An older pending request cannot restore data after invalidation. Existing minute polling remains paused when the tab is hidden. Recommended outing images below the Home hero now load lazily and decode asynchronously.

Validation:

```powershell
cd frontend
npm run build
npm test
```

The production build and targeted ESLint checks passed. All 10 frontend logic tests passed, including concurrent-read coalescing, expiry, invalidation races and failed-read recovery. No database changes or migrations were made. Visual navigation across all authenticated pages has not been verified by these logic tests.

## Backend follow-up measurements

Host-network measurements confirmed the backend was running; earlier restricted-network attempts had not reached it. `/health` took 5–7 ms after the first request, while a warm `/api/db-health` took 75–80 ms. The database connection's initial setup took roughly 440–580 ms.

The authenticated session lookup performed nine SQL statements for nested identity relations. Prisma 7's `relationJoins` generator option is now enabled, with an explicit `relationLoadStrategy: "join"` on authentication. This is a client-generation option, not a table change or migration. Its default joined relation reads also apply to other Prisma queries with related data. The feature is a Prisma 7 Preview option; keep Prisma Client generation in the backend build. See the [Prisma 7 relation-load documentation](https://www.prisma.io/docs/orm/v7/prisma-client/queries/relation-queries).

Paired read-only measurements on the isolated database:

| Session identity | Existing query strategy | Joined strategy |
|---|---:|---:|
| SQL statements | 9 | 1 |
| First measured pair | 838 ms | 76 ms |
| Warm pair 1 | 275 ms | 83 ms |
| Warm pair 2 | 244 ms | 67 ms |

These are session lookup times, not complete page-load measurements. Joined and existing identities matched for student, organizer, moderator and administrator. All four read-only parity tests passed. Nine authentication unit tests passed, including per-request suspension checks, expired/revoked/deleted sessions and missing cookies. Authentication is not cached. No account/session records were created or changed for these measurements.

Read-only service probes after the change succeeded for discovery, recommendations, participating/saved outings, quests and outing statistics. Warm examples ranged from 76–322 ms, excluding authentication/network/React rendering. The admin platform snapshot still derives counts from several endpoints; consolidating those aggregates is a separate improvement to profile next.

Run the backend checks after client generation/build, from `backend`:

```powershell
node --test test/auth-session-unit.test.mjs test/auth-unit.test.mjs
# Read-only; needs an isolated TEST_DATABASE_URL with all four role fixtures:
node --test --test-concurrency=1 test/identity-joins.test.mjs
```

Local development uses a single command from the repository root:

```powershell
npm run dev
```

This starts development on port 5173 with live frontend updates, the backend on port 3000 and Prisma Studio on 5555, using the existing isolated test database configuration. The extra preview launcher and preview npm commands were removed at the user's request. Lazy routes, shared reads, lazy images and joined database relations apply in development too. Build assets for deployment with `npm run build` inside `frontend`; it does not start a server.

Restart the backend after pulling the Prisma generator/middleware changes. The port number itself does not affect performance. The asset-size figures above are production-build measurements, not development-mode transfer sizes; development still has transformation and live-update overhead.
