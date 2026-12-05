# Admin/moderator frontend handoff

## Working now

| Screen | API | Frontend check |
| --- | --- | --- |
| `/admin/accounts` | `GET /api/moderation/users` (search, role, state, page), `GET /api/admin/accounts/:userId` | Search/filter, Load more, Manage. Detail shows contact, verification, role data, counts; an organizer's saved logo replaces the circular initials avatar. |
| Account Manage | `GET /api/moderation/account-sanctions`, `POST /api/moderation/users/:userId/account-sanctions`, `POST /api/moderation/account-sanctions/:sanctionId/revoke` | List sanctions; issue warning/suspension/ban with reason; revoke as admin. |
| `/admin/staff` | `GET /api/admin/moderator-requests`, `POST /api/admin/moderator-requests/:userId/decision`, `GET /api/admin/administrators` | Moderator application state and decisions; administrator tab with search and Load more. Approve shows no reason field; reject has an optional reason. |
| Organizer onboarding | `POST /api/organizations/me`, then `PUT /api/organizations/me/logo` | Optional PNG/JPEG/WebP logo up to 2 MB. Retry failed upload without creating the organization again. |
| Admin interests/venues | `GET /api/interests`, `GET/POST /api/admin/venues` | Interest listing; venue listing/creation. |

Swagger contracts: `/api/docs/`. Account detail and administrator directory are **administrator-only**. The shared moderation directory is available to approved moderators and admins; it does not expose private account detail.

## Not connected: leave controls unavailable

- Direct account deactivate/reactivate; staff account creation/editing: no backend endpoints. Suspension/ban through sanctions is **not** direct deactivation.
- Delete any user as admin: **not implemented**; no delete endpoint or UI action exists. When backend support lands, require the signed-in admin and the separate deletion password on every deletion. Never embed, persist, or log that password in the frontend. Confirm target and consequences before submitting; do not equate deletion with sanctions or deactivation. The backend team must settle dependent-record retention and self/last-admin handling before wiring the control.
- Admin interest writes and venue edit/availability: no matching admin write/state contracts. Venue and announcement **approval queues are not part of the plan**.
- Report decisions/content removal, quests/badges, statistics/reports: routed pages are notices/disabled UI, not functioning workflows. Do not enable until the matching backend slice exists and is tested.
- Moderator venue/announcement/outing moderation: do not turn the removed approval proposals into API calls.

When backend endpoints for those remaining actions land, replace the notice for **that specific action**, wire its actual contract, and check loading/error/permission states; do not infer request bodies from disabled form labels.

## Before telling someone it works

Run frontend build/lint and backend build, then test through the UI using an isolated test database. Check an organizer with a real logo in `/admin/accounts` → Manage; check moderator approval without a reason; issue/revoke a sanction on a test-owned account. The real JPEG upload, persistence, reachable Cloudinary image, and account-detail HTTP response were checked on the isolated branch. The user confirmed the logo displayed as a separate image; the subsequent change to the circular avatar still needs a browser recheck. None of these checks establishes that the unfinished screens work.
