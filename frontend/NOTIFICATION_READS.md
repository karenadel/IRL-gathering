# Permanent notification dismissal

All notification types use the same account-owned read history: invitations, quests, badges, memory love/comments, join requests and acceptance/rejection decisions.

- An unread notification stays visible until it is read.
- It disappears five minutes after its **first** read. Reopening or marking it read again does not restart the timer.
- First-read history stays on the server, so polling, refresh, logout/login, another tab, browser or localhost port cannot make the same event new again after synchronization.
- Browser history is merged/imported automatically when that browser origin is opened. The earliest time always wins, including concurrent/stale responses. Old badge IDs containing award dates migrate to `badge:<id>`.
- A genuinely new comment/request/decision still has its own event ID. Claiming a quest can produce its separate completion notification.
- Local storage is an immediate fallback and retry queue. If saving fails, the UI reports a sync error and retries on refresh. History from an old browser/origin that has not been opened since this change cannot be imported until that origin is opened. Offline/unsubmitted reads cannot be known by another device yet.
- Failed read-history loading does not display the server's full historical event list as unread. Account changes are checked in both response handling and write payloads.
- Polling, returning to the window and opening the bell share one refresh cadence. Overlapping reads are coalesced; a mutation during an active read queues one fresh follow-up. Hidden tabs do not poll. The Retry action forces a refresh without dropping newer activity.

## Backend

Migration: `20261218000000_persist_notification_reads` adds `NotificationRead(userId, notificationId, readAt)`, with an account/event primary key and cascading cleanup on physical account deletion. Applied to the isolated `TEST_DATABASE_URL`; 31 migrations are current. No seed reset or production migration was performed.

`GET /api/notifications/read-state` (authenticated, verified; all roles):

```json
{ "userId": "42", "read": { "memory-comment:11": 1800000000000 }, "serverNow": 1800000300000 }
```

`PATCH /api/notifications/read-state`:

```json
{ "userId": "42", "notifications": [{ "id": "memory-comment:11", "readAt": 1800000000000 }] }
```

Send 1–200 entries. `readAt` is optional; the server defaults to its current time and clamps future timestamps. Duplicate/concurrent writes use the earliest read time. The response has the GET shape, containing the supplied keys. Mismatched account IDs return `409 NOTIFICATION_OWNER_CHANGED`; invalid input returns 400. Clients cannot write another account's history. Read responses are `Cache-Control: no-store`.

## Validation

Frontend: `npm test` (23 tests), TypeScript, production build and targeted ESLint.

Backend (after generating Prisma Client and building):

```powershell
node --test test/notification-reads-unit.test.mjs test/auth-session-unit.test.mjs
node --test --test-concurrency=1 test/notification-reads.test.mjs
```

The integration tests use temporary private accounts/sessions on the isolated test database, test concurrent reads and cross-account ownership, then remove all fixtures. They send no emails. No long-running project service is required or left running.
