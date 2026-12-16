> **Superseded status note (2026-12-16):** This handoff records an earlier implementation stage. The moderation report/venue/announcement/outing routes, statistics/reporting routes, report decisions, quest/badge screens, and staff invitation UI are now implemented and wired on the current backend branch. See `frontend/src/features/admin/IMPLEMENTATION_AUDIT.md` for the authoritative implemented/missing audit. The staff-account lifecycle routes listed below are still absent from the backend. Do not enable unsupported edit actions.

# Admin/moderator frontend handoff

## Working now

| Screen | API | Frontend check |
| --- | --- | --- |
| `/admin/accounts` | `GET /api/moderation/users` (search, role, state, page), `GET /api/admin/accounts/:userId` | Search/filter across student/organizer/moderator accounts, Load more, Manage. Detail shows contact, verification, role data, counts; an organizer's saved logo replaces the circular initials avatar. Deleted accounts appear under **Deleted (archive)**, including moderators. |
| Account Manage | `GET /api/moderation/account-sanctions`, `POST /api/moderation/users/:userId/account-sanctions`, `POST /api/moderation/account-sanctions/:sanctionId/revoke` | List sanctions; issue warning/suspension/ban with reason; revoke as admin. |
| Account deletion | `DELETE /api/admin/accounts/:userId` with `{ deletionPassword }` | **Danger zone** on a non-deleted account's Manage view. Confirmation explains the soft delete and asks for the separate owner password; it is never stored. Success closes the view and refreshes the list. Deleted non-admin accounts are read-only and appear under **Deleted (archive)**; deleted administrators remain listed in Staff → Administrators with a Deleted badge. |
| `/admin/staff` | `GET /api/admin/moderator-requests`, `POST /api/admin/moderator-requests/:userId/decision`, `GET /api/admin/administrators` | Moderator application state and decisions; administrator tab with search, Load more, deletion state/absolute badge, and Manage. Approve shows no reason field; reject has an optional reason. Only the signed-in absolute admin sees **Delete administrator**, and never for self or the absolute admin. |
| Organizer onboarding | `POST /api/organizations/me`, then `PUT /api/organizations/me/logo` | Optional PNG/JPEG/WebP logo up to 2 MB. Retry failed upload without creating the organization again. |
| Admin interests/venues | `GET /api/interests`, `POST /api/admin/interests`, `DELETE /api/admin/interests/:id`, `GET/POST/DELETE /api/admin/venues` | Official interest and venue creation; confirmed deletion of unused official interests/venues. Browser checks still pending. |

Swagger contracts: `/api/docs/`. Account detail and administrator directory are **administrator-only**. The shared moderation directory is available to approved moderators and admins; it does not expose private account detail.

## Not connected: leave controls unavailable

- **Wired to the staff-account contract, pending backend routes:** direct account deactivate/reactivate, staff account creation/editing and staff setup-email resend. The frontend calls `POST /api/admin/staff`, `PATCH /api/admin/staff/:userId`, `POST /api/admin/staff/:userId/resend-invite` and `POST /api/admin/accounts/:userId/deactivate|activate`; those backend routes must exist before browser checks. Suspension/ban through sanctions is **not** direct deactivation. Account **soft deletion is now wired** as described above: it needs the privately configured owner deletion hash, and the admin-only archive shows deletion time/actor. Do not add a restore button. Under D-035, currently implemented public outings/announcements of deleted owners are hidden; retained reactions/memories/comments belong to a future feature and must mask the author when they land.
- Admin deletion of student-created custom interests and venue edit/availability are not connected. Deletion is wired only for unused official interests and unused venues. Venue and announcement **approval queues are not part of the plan**.
- Report decisions/content removal, quests/badges, statistics/reports: routed pages are notices/disabled UI, not functioning workflows. Do not enable until the matching backend slice exists and is tested.
- Moderator venue/announcement/outing moderation: do not turn the removed approval proposals into API calls.

When backend endpoints for those remaining actions land, replace the notice for **that specific action**, wire its actual contract, and check loading/error/permission states; do not infer request bodies from disabled form labels.

## Before telling someone it works

Run frontend build/lint and backend build, then test through the UI using an isolated test database. Check an organizer with a real logo in `/admin/accounts` → Manage; check moderator approval without a reason; issue/revoke a sanction on a test-owned account. For deletion, use a disposable test account, confirm a wrong owner password is rejected, then delete with the configured hash and verify its public outing/announcement disappears and its sessions end; confirm the archive row shows actor/time and no restore action. The real JPEG upload, persistence, reachable Cloudinary image, and account-detail HTTP response were checked on the isolated branch. The user confirmed the logo displayed as a separate image; the subsequent change to the circular avatar still needs a browser recheck. None of these checks establishes that the unfinished screens work.

## Planned: existing-user staff invitations (D-029; NOT IMPLEMENTED)

**Agreed behavior (D-029/D-033):** Keep the current moderator signup/application and admin approval flow as a separate path. An admin may invite an **existing** user to switch to moderator or **regular** admin. Their current role and screens do not change until they accept. The user may decline; an admin may revoke a **pending invitation**, not an accepted admin role. Past activity remains. The invitation cannot create another absolute admin; only the one absolute admin may later delete/demote a different regular admin.

| Screen to build after backend support lands | What the user should see/do | Do not do yet |
| --- | --- | --- |
| `/admin/accounts` → Manage for an eligible user | Offer **Invite as moderator** or **Invite as administrator**. Show the current role, the consequence of switching, pending invitation state and an admin revoke option. | Do not update roles from React or show a fake success message. |
| `/admin/staff` | List pending staff invitations **separately** from existing moderator applications. Allow revocation only while pending. When backend role management exists, show regular-admin demotion only to the absolute admin. | Do not treat application approval as invited-user acceptance; never show actions against the absolute admin or infer privileges from a frontend label. |
| Signed-in recipient screen (placement TBD) | Show who invited them and the proposed role, with **Accept / Decline**. Explain that accepting switches their one active role and requires signing in again; an admin invitation grants **regular admin**, not absolute admin. Declining leaves the current role unchanged. | No auto-accept, recipient-supplied role, or storing invitation secrets in localStorage. |

**Backend handoff:** No invitation API/schema/Swagger contract exists yet. Do not guess paths or payloads from this table. Ask backend for the implemented Swagger paths and response shapes before connecting each button. The existing `GET /api/moderation/users` excludes admins; the admin directory uses `GET /api/admin/administrators`.

**Frontend checks when wired:** An ordinary user or moderator cannot invite; recipient can decline; admin can revoke a **pending** invite; duplicate invitation gives a helpful error; after accepting, the old session cannot be used and a fresh login enters the new role's workspace. Only the absolute admin may remove/demote a different regular admin; neither role may remove the absolute admin. Until a matching verified backend slice exists, label new controls **not connected**. Never show private credentials or invitation secrets in logs or screenshots.

## Planned: admin-created official interests (D-030; NOT IMPLEMENTED)

The administrator's **Add official interest** form now calls the implemented `POST /api/admin/interests` route. See [OFFICIAL_INTEREST_CONTRACT.md](./OFFICIAL_INTEREST_CONTRACT.md) for the API contract and browser check; browser verification and Pair A review are still pending.

## Planned: admin interest/venue deletion (NOT IMPLEMENTED)

Admins can delete **unused official interests** and **unused venues** through confirmed catalog actions. The backend refuses interests selected by a student or used by an outing, and venues referenced by an outing (409); history stays intact. Students retain deletion of their own unused custom interests. Admin deletion of student-created custom interests is **not** included because its ownership rule was not previously decided. This is separate from user-account deletion.
