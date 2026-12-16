# Admin, moderator and student implementation audit

**Date:** 2026-12-16  
**Branch audited:** `integration/final-delivery` at `36188d6` (includes PR #27, `bfaf01a adding missing end points`)  
**Scope:** Current backend routes and Prisma-facing services versus frontend admin, moderator, reports and student features.  
**Constraint:** This audit and the accompanying frontend cleanup make **no backend changes**. The supplied contract is older than the current backend; this document describes the code on the branch above.

## 1. Summary

The moderation endpoints the team asked about are **present and mounted** on this branch:

- `GET /api/moderation/venues`
- `GET /api/moderation/announcements` and `GET /api/moderation/announcements/:announcementId`
- `GET /api/moderation/outings`, `GET /:outingId`, `POST /:outingId/remove`, `POST /:outingId/restore`
- `GET /api/moderation/reports`, `GET /:reportId`, `PATCH /:reportId/decision`, `PATCH /:reportId/remove-announcement`

The shared report queue and the moderator venue/announcement/outing pages are wired to those routes. Administrator statistics/report routes and the student quest/badge/leaderboard routes are also implemented. The main remaining gaps are the direct staff-account lifecycle routes, catalog/quest/badge edits, student announcements and Memories UI, and a few smaller contract items listed below.

## 2. Backend implemented and frontend wired

### 2.1 Administrator accounts and staff

| Capability | Backend route | Frontend status |
| --- | --- | --- |
| Non-admin account directory | `GET /api/moderation/users` (`search`, `role`, `state`, `page`, `pageSize`) | Wired |
| Administrator directory | `GET /api/admin/administrators` (`search`, `page`) | Wired |
| Account detail | `GET /api/admin/accounts/:userId` | Wired |
| Soft-delete account | `DELETE /api/admin/accounts/:userId` | Wired (owner deletion password required) |
| Sanction list / issue / revoke | `GET /api/moderation/account-sanctions`, `POST /api/moderation/users/:userId/account-sanctions`, `POST /api/moderation/account-sanctions/:sanctionId/revoke` | Wired; revoke is administrator-only |
| Moderator applications | `GET /api/admin/moderator-requests`, `POST /api/admin/moderator-requests/:userId/decision` | Wired |
| Existing-user staff invitations | `GET/POST /api/admin/staff-invitations`, `DELETE /api/admin/staff-invitations/:invitationId`, `GET /api/staff-invitations/mine`, `POST /api/staff-invitations/:invitationId/accept|decline` | Wired |

### 2.2 Catalog, quests and badges

| Capability | Backend route | Frontend status |
| --- | --- | --- |
| Interest list/create/delete | `GET /api/interests`, `POST /api/admin/interests`, `DELETE /api/admin/interests/:id` | Wired |
| Admin venue list/create/delete | `GET/POST /api/admin/venues`, `DELETE /api/admin/venues/:id` | Wired |
| Admin quest list/create/enable-pause | `GET/POST /api/admin/quests`, `PATCH /api/admin/quests/:questId` (`isEnabled` only) | Wired |
| Admin badge list/create | `GET/POST /api/admin/badges` | Wired |
| Student quests / badges / leaderboard | `GET /api/quests`, `GET /api/quests/badges`, `GET /api/quests/leaderboard`, `POST /api/quests/:questId/complete` | Wired on `/student/quests` |

There is **no** `PATCH /api/admin/interests/:id`, `PATCH /api/admin/venues/:id`, full quest edit endpoint, or badge update endpoint. The unsupported Edit buttons and modals were removed from the admin interest, venue, quest and badge screens; create/enable-pause/delete remain available.

### 2.3 Reports and moderation

| Capability | Backend route | Frontend status |
| --- | --- | --- |
| Submit report | `POST /api/reports` | `ReportForm` component exists but is not mounted on any student detail page |
| Report queue | `GET /api/moderation/reports` with `status`, `targetType`, `severity`, `from`, `to`, `search`, `page` | Wired on the shared queue for admin and moderator pages |
| Report detail | `GET /api/moderation/reports/:reportId` | Wired |
| Decide report | `PATCH /api/moderation/reports/:reportId/decision` | Wired; moderator-only |
| Remove reported announcement | `PATCH /api/moderation/reports/:reportId/remove-announcement` | Wired; moderator-only and requires a resolved report |
| Moderator venues | `GET /api/moderation/venues` (`source`, `search`, `page`) | Wired; **no** detail route exists, so the UI uses the list row |
| Moderator announcements | `GET /api/moderation/announcements` (`state`, `search`, `category`, `organizationId`, `page`) + `GET /:announcementId` | Wired |
| Moderator outings | `GET /api/moderation/outings` (`status`, `search`, `venueId`, `interestId`, `from`, `to`, `page`), `GET /:outingId`, `POST /:outingId/remove`, `POST /:outingId/restore` | Wired |
| Moderator account sanctions | `GET /api/moderation/users`, `GET /api/moderation/account-sanctions`, `POST /api/moderation/users/:userId/account-sanctions` | Wired on `/moderator/sanctions`; this intentionally uses the full non-admin directory, not the report feed |

### 2.4 Statistics and reporting

| Capability | Backend route | Frontend status |
| --- | --- | --- |
| Managerial statistics | `GET /api/admin/statistics` | Wired; completed-outings count is combined from the outing statistics route below |
| Outing/attendance/carpool statistics | `GET /api/admin/statistics/outings` | Wired for `completedOutings`; the remaining aggregate values are available but not all rendered as cards |
| Participation report | `GET /api/admin/reports/participation` | Wired; response rows and pagination are mapped into the table |
| Outing activity report | `GET /api/admin/reports/outings` | Wired; response rows and pagination are mapped into the table |
| Quest performance report | `GET /api/admin/reports/quests` (`sort`) | Wired |
| Review/Memory activity report | `GET /api/admin/reports/reviews` (`sort`) | Wired |
| Moderation archive | `GET /api/admin/reports/moderation` (`page`, `decision`, `sanctionType`, `sort`) | Wired |

Frontend API corrections made during this audit:

- Participation now calls `/admin/reports/participation` instead of the nonexistent `/admin/statistics/participation`, and maps `outingDate`/`rows`/`pagination`.
- Outing activity now calls `/admin/reports/outings` instead of `/admin/statistics/outings`, maps the flat backend row shape, and no longer offers the unsupported `removed` status.
- Managerial statistics now includes `completedOutings` from `/admin/statistics/outings`.
- A duplicate “Live overview” heading was removed from the statistics page.

## 3. Missing backend contract items (cannot be completed frontend-only)

### 3.1 Staff-account lifecycle

The frontend forms are implemented for the requested contract (contact, female/male only, edit prefill, failed-delivery state, resend, deactivate/activate), but these backend routes do **not** exist on this branch:

- `POST /api/admin/staff`
- `PATCH /api/admin/staff/:userId`
- `POST /api/admin/staff/:userId/resend-invite`
- `POST /api/admin/accounts/:userId/deactivate`
- `POST /api/admin/accounts/:userId/activate`

The existing `GET /api/admin/accounts/:userId` detail route supplies contact/gender prefill. The active Create/Edit/Resend/Deactivate/Activate controls will return a backend 404/405 until those routes are added. Direct account state changes are distinct from issuing sanctions.

### 3.2 Other missing backend endpoints

- Interest edit (`PATCH /api/admin/interests/:id`) and venue edit (`PATCH /api/admin/venues/:id`).
- Full quest edit and badge edit/delete routes; `PATCH /api/admin/quests/:questId` accepts only `{ isEnabled }`.
- Moderator venue detail: `GET /api/moderation/venues/:venueId`.
- Dedicated moderator-only moderation-history route. The current admin archive is at `/api/admin/reports/moderation`; moderators can read the platform sanction feed and report queue, but there is no moderator-specific archive endpoint.
- Student announcement reminders and Memory edit/delete/save/reminders routes do not exist.
- The backend auth validation/OpenAPI still accepts `prefer_not_to_say`; frontend staff/account UI now uses only `female` and `male`, per the frontend-only constraint. Removing the backend enum values requires a backend change.

## 4. Frontend gaps implementable now (backend already supports them)

1. **Student announcements UI** — backend has student browse/detail/saved/save/unsave routes under `/api/announcements`, but the student sidebar links `/student/announcements` and `/student/community` have no registered routes/pages.
2. **Student Memories UI** — backend exposes list/create/comment/reaction routes under `/api/outings/:outingId/memories`, but no student UI is mounted on completed outings.
3. **Mount `ReportForm`** — component and `POST /api/reports` exist, but it is not rendered on student user/outing/announcement detail surfaces.
4. **Moderator sanctions UX** — `/moderator/sanctions` shows the full non-admin account directory by design; if the team wants report-target-only sanctions, that needs a product decision or a report-driven entry point. The current page copy now points report review to Reports & moderation.
5. **Documentation refresh** — `frontend/src/features/admin/FRONTEND_HANDOFF.md`, `frontend/src/features/admin/BACKEND_CONTRACT_ADDENDUM.md`, and `frontend/src/features/reports/INTEGRATION.md` contain older claims that are superseded by this audit and the route map above.

## 5. Frontend UI cleanup status

Completed and verified (frontend only):

- Removed `prefer_not_to_say` / “Prefer not to say” from staff/account UI; staff gender options are `female` and `male`.
- Reports/moderation queue and statistics pages reorganized and polished; stale duplicate heading removed.
- Generic note cards removed from admin/moderator pages while preserving error alerts, loading states, functional warnings and success toasts.
- Shared tables, modals, sidebars, spacing and workflow styling aligned across admin/moderator screens.
- Removed active edit controls that called unsupported catalog/quest/badge routes.
- Removed unused moderator venue-detail helper that called a nonexistent route.

## 6. Verification

Run from `frontend/`:

```bash
npm run build
npm run lint
```

`git diff --check` should also be clean. No backend files are modified by this work.
