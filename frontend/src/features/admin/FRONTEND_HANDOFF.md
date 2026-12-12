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

## Planned: existing-user staff invitations (D-029; NOT IMPLEMENTED)

**Agreed behavior:** Keep the current moderator signup/application and admin approval flow as a separate path. An admin may invite an **existing** user to switch to moderator or admin. Their current role and screens do not change until they accept. The user may decline; an admin may revoke a pending invitation. Past activity remains. Never remove the last active administrator.

| Screen to build after backend support lands | What the user should see/do | Do not do yet |
| --- | --- | --- |
| `/admin/accounts` → Manage for an eligible user | Offer **Invite as moderator** or **Invite as administrator**. Show the current role, the consequence of switching, pending invitation state and an admin revoke option. | Do not update roles from React or show a fake success message. |
| `/admin/staff` | List pending staff invitations **separately** from existing moderator applications. Manage active staff roles only when a guarded removal API exists. | Do not treat application approval as invited-user acceptance, or expose a removal button without backend support. |
| Signed-in recipient screen (placement TBD) | Show who invited them and the proposed role, with **Accept / Decline**. Explain that accepting switches their one active role and requires signing in again. Declining leaves their current role unchanged. | No auto-accept, recipient-supplied role, or storing invitation secrets in localStorage. |

**Backend handoff:** No invitation API/schema/Swagger contract exists yet. Do not guess paths or payloads from this table. Ask backend for the implemented Swagger paths and response shapes before connecting each button. The existing `GET /api/moderation/users` excludes admins; the admin directory uses `GET /api/admin/administrators`.

**Frontend checks when wired:** An ordinary user or moderator cannot invite; recipient can decline; admin can revoke; duplicate invitation gives a helpful error; after accepting, the old session cannot be used and a fresh login enters the new role's workspace. Until a matching verified backend slice exists, label new controls **not connected**. Never show private credentials or invitation secrets in logs or screenshots.

## Planned: admin-created official interests (D-030; NOT IMPLEMENTED)

The administrator **will** be able to add an official interest, but the current `/admin/interests` screen is still read-only and the backend has no create route. Use [OFFICIAL_INTEREST_CONTRACT.md](./OFFICIAL_INTEREST_CONTRACT.md) for the **proposed** backend/frontend contract, error states and handoff checks. Coordinate the shared catalog change with Pair A for review; do not wire the button before the backend endpoint and Swagger are implemented and checked.
