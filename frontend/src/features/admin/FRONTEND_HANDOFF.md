> **Historical handoff:** Earlier status notes below predate the staff/account/catalog contract linked next. The current branch does not support administrator editing of another person's details or direct staff account creation.

# Admin/moderator frontend handoff

> Current staff/account/catalog/Memory contract: [STAFF_CATALOG_MEMORY_CONTRACT.md](./STAFF_CATALOG_MEMORY_CONTRACT.md). Earlier dated proposals below do not override implemented routes.

## Working now

| Screen | API | Frontend check |
| --- | --- | --- |
| `/admin/accounts` | `GET /api/moderation/users` (search, role, state, page), `GET /api/admin/accounts/:userId` | Search/filter across student/organizer/moderator accounts, Load more, Manage. Detail shows contact, verification, role data, counts; an organizer's saved logo replaces the circular initials avatar. Deleted accounts appear under **Deleted (archive)**, including moderators. |
| Account Manage | `GET /api/moderation/account-sanctions`, `POST /api/moderation/users/:userId/account-sanctions`, `POST /api/moderation/account-sanctions/:sanctionId/revoke` | List sanctions; issue warning/suspension/ban with reason; revoke as admin. |
| Account deletion | `DELETE /api/admin/accounts/:userId` with `{ deletionPassword }` | **Danger zone** on a non-deleted account's Manage view. Confirmation explains the soft delete and asks for the separate owner password; it is never stored. Success closes the view and refreshes the list. Deleted non-admin accounts are read-only and appear under **Deleted (archive)**; deleted administrators remain listed in Staff → Administrators with a Deleted badge. |
| `/admin/staff` | `GET /api/admin/moderator-requests`, `POST /api/admin/moderator-requests/:userId/decision`, `GET /api/admin/administrators`, `POST/GET /api/admin/staff` | Moderator application state and decisions; administrator tab with search and Manage. Invite existing users or send an email signup link to someone new; pending signup links may be resent or revoked. Only the absolute admin may change another regular admin's state or delete one. No admin edits another person's personal details. |
| Organizer onboarding | `POST /api/organizations/me`, then `PUT /api/organizations/me/logo` | Optional PNG/JPEG/WebP logo up to 2 MB. Retry failed upload without creating the organization again. |
| Admin interests/venues | `GET /api/interests`, `POST /api/admin/interests`, `PATCH /api/admin/interests/:id/availability`, `GET/POST /api/admin/venues`, `PATCH /api/admin/venues/:id/availability` | Create official interests/venues, deactivate/reactivate official and custom interests and all venues. Existing selections/outings remain; inactive entries are unavailable for new use. Browser checks still pending. |

Swagger contracts: `/api/docs/`. Account detail and administrator directory are **administrator-only**. The shared moderation directory is available to approved moderators and admins; it does not expose private account detail.

## Not connected: leave controls unavailable

- Account activate/deactivate is separate from discipline and irreversible soft deletion. **Deactivation requires a reason** and revokes sessions and pending staff invitations. Admins cannot edit any other user's personal details; owners use their own profile for name/contact/gender. **No email edits for anyone.** The private owner password is only for deletion; never offer a restore action for deleted accounts.

**New-account staff signup (not browser-tested):** `POST /api/admin/staff` emails a one-use `/staff-signup?token=…` link. The new person supplies their own password, verifies by OTP and accepts the pending role at `/invitations`. Until acceptance there is no staff access. `GET /api/admin/staff` lists new-account links; `POST /api/admin/staff/:invitationId/resend` rotates an unused link; `DELETE /api/admin/staff/:invitationId` revokes one. For real website email delivery, configure Mailjet and `STAFF_SIGNUP_ORIGIN`; the memory transport is only an in-process test outbox, not user-facing email. No token is returned to the admin UI or logged.
- Admin catalog hard deletion has been replaced by reversible availability for official/custom interests and venues. Student ownership of the separate unused-custom-interest deletion endpoint remains unchanged; frontend admin controls must use availability, never hard delete. Venue and announcement **approval queues are not part of the plan**.
- Report decisions/content removal, quests/badges, statistics/reports: routed pages are notices/disabled UI, not functioning workflows. Do not enable until the matching backend slice exists and is tested.
- Moderator venue/announcement/outing moderation: do not turn the removed approval proposals into API calls.

When backend endpoints for those remaining actions land, replace the notice for **that specific action**, wire its actual contract, and check loading/error/permission states; do not infer request bodies from disabled form labels.

## Before telling someone it works

Run frontend build/lint and backend build, then test through the UI using an isolated test database. Check an organizer with a real logo in `/admin/accounts` → Manage; check moderator approval without a reason; issue/revoke a sanction on a test-owned account. For deletion, use a disposable test account, confirm a wrong owner password is rejected, then delete with the configured hash and verify its public outing/announcement disappears and its sessions end; confirm the archive row shows actor/time and no restore action. The real JPEG upload, persistence, reachable Cloudinary image, and account-detail HTTP response were checked on the isolated branch. The user confirmed the logo displayed as a separate image; the subsequent change to the circular avatar still needs a browser recheck. None of these checks establishes that the unfinished screens work.

## Existing-user staff invitations (D-029; implemented, browser check pending)

**Agreed behavior (D-029/D-033):** Keep the current moderator signup/application and admin approval flow as a separate path. An admin may invite an **existing** user to switch to moderator or **regular** admin. Their current role and screens do not change until they accept. The user may decline; an admin may revoke a **pending invitation**, not an accepted admin role. Past activity remains. The invitation cannot create another absolute admin; only the one absolute admin may later delete/demote a different regular admin.

| Screen to build after backend support lands | What the user should see/do | Do not do yet |
| --- | --- | --- |
| `/admin/accounts` → Manage for an eligible user | Offer **Invite as moderator** or **Invite as administrator**. Show the current role, the consequence of switching, pending invitation state and an admin revoke option. | Do not update roles from React or show a fake success message. |
| `/admin/staff` | List pending staff invitations **separately** from existing moderator applications. Allow revocation only while pending. When backend role management exists, show regular-admin demotion only to the absolute admin. | Do not treat application approval as invited-user acceptance; never show actions against the absolute admin or infer privileges from a frontend label. |
| Signed-in recipient screen (placement TBD) | Show who invited them and the proposed role, with **Accept / Decline**. Explain that accepting switches their one active role and requires signing in again; an admin invitation grants **regular admin**, not absolute admin. Declining leaves the current role unchanged. | No auto-accept, recipient-supplied role, or storing invitation secrets in localStorage. |

**Backend handoff:** Existing-user invitations use `GET/POST /api/admin/staff-invitations`, `DELETE /api/admin/staff-invitations/:id`, `GET /api/staff-invitations/mine`, and POST accept/decline actions documented in Swagger. New-account signup links use the separate `/api/admin/staff` and `/api/staff-signup/:token` routes. Browser checks are pending. `GET /api/moderation/users` excludes admins; the admin directory uses `GET /api/admin/administrators`.

**Frontend checks when wired:** An ordinary user or moderator cannot invite; recipient can decline; admin can revoke a **pending** invite; duplicate invitation gives a helpful error; after accepting, the old session cannot be used and a fresh login enters the new role's workspace. Only the absolute admin may remove/demote a different regular admin; neither role may remove the absolute admin. Until a matching verified backend slice exists, label new controls **not connected**. Never show private credentials or invitation secrets in logs or screenshots.

## Admin-created official interests (D-030)

The administrator's **Add official interest** form now calls the implemented `POST /api/admin/interests` route. See [OFFICIAL_INTEREST_CONTRACT.md](./OFFICIAL_INTEREST_CONTRACT.md) for the API contract and browser check; browser verification and Pair A review are still pending.

## Admin interest/venue availability (browser check pending)

Admins can activate/deactivate **official and student-created custom interests** and all venues. Inactive entries are hidden from student choice lists and cannot be newly used; referenced outings and student selections remain. Admin hard-delete buttons have been removed. The existing student-only deletion endpoint for that student's own unused custom interest is a separate older action.
