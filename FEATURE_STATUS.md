# Backend/frontend implementation tracker

Last code inventory: **2026-11-29**, `main` after `e09dee0`.

This file tracks code merged into `main`, not plans or unmerged branches. “Implemented” means the relevant code exists; the **Evidence / next check** column records whether integration or manual browser verification is still needed.

## How to maintain this tracker

- Track a small user-visible slice, not an entire multi-part feature, in one row.
- Move a row only after inspecting the merged backend route and frontend page/API call.
- Mark browser or integration checks only after somebody actually runs them.
- Do not list placeholders, preview-only screens, plans, or remote branch work as completed.
- Update the date and commit above whenever this inventory changes.

## 1. Backend and frontend implemented

| Slice | Backend | Frontend | Evidence / next check |
| --- | --- | --- | --- |
| Role registration | Student, organizer, and moderator-request registration routes | Role-specific signup form and API calls | Backend integration tested; manual browser flow pending |
| Login, logout, and current session | Session-cookie routes and protected identity endpoint | Auth context, login page, route guards, and session-expiry handling | Build/lint and backend integration passed; browser flow pending |
| Email OTP verification | Send/resend and confirm routes with throttling and mail delivery | OTP page, resend cooldown, and verification routing | Real mail flow was user-verified before the latest UI update; recheck in browser |
| Forgot/reset password | Non-revealing request, OTP verification, reset token, password update, and session revocation | Email → OTP → new-password flow | Backend integration passed; latest browser UI pending |
| Change password | Current-password check, password update, and all-session revocation | Protected change-password page | Backend integration passed; browser flow pending |
| Own account profile | Authenticated profile read/update routes | Profile read/edit page | Proxy round-trip passed before latest UI update; browser recheck pending |
| Organizer onboarding | Create organization profile route | Organization setup page and API call | JSON creation proxy round-trip passed; logo upload is tracked separately below |
| Moderator applicant state | Pending/rejected status is returned with identity; approved-moderator middleware exists for future internal routes | Awaiting-approval and rejection pages with onboarding guards | Pending/rejected browser accounts still needed; no moderator internal feature route exists yet |
| Restricted account handling | Non-active accounts are denied with `ACCOUNT_SUSPENDED` | Generic restricted-account page | Requires manual suspended/banned/deactivated account checks |
| Student interest onboarding | Catalog and selected-interest read/replace routes | Real API catalog, existing selections, and save flow | Build/lint pass and database catalog is reachable; browser flow pending |

## 2. Frontend implemented; backend still needed

| Slice/page | Existing frontend | Missing backend work | Next action |
| --- | --- | --- | --- |
| None currently observed | — | — | Reclassify here when a merged frontend page has no supporting backend contract |

## 3. Backend implemented; frontend still needed or incomplete

| Slice/API | Existing backend | Missing/incomplete frontend | Next action |
| --- | --- | --- | --- |
| Organization logo persistence | Cloudinary-backed `PUT/DELETE /api/organizations/me/logo` | Picker only creates a local preview and does not send multipart data | Upload field `logo` after organization creation and use returned `logoUrl` |
| User blocking | Authenticated list plus idempotent block/unblock routes | No Block/Unblock controls or blocked-users screen | Integrate where user/member profiles become available |
| Account sanctions | Approved moderator/admin list and issue routes; admin revoke; session revocation and state recalculation | No user selector, sanction form/list, or revoke controls | Build moderation/admin screens from the Swagger contract |
| Organizer announcements | Organizer list/detail/create/edit/publish/close/withdraw/soft-delete routes | No announcement management screens or API client | Build organizer announcement UI from Swagger |
| Saved announcements | Student save/unsave/list routes and relationship migration | No browse/save controls or saved-announcements screen | Replay migration on an isolated database, then build student UI |
| Custom interests | Create and delete custom-interest routes | No controls or API calls for adding/deleting custom interests | Add UI only after confirming required product flow |
| Student venue catalog | Authenticated venue search and creation routes | No merged venue picker/creation page on `main` | Integrate with the outing-creation UI |
| Administrator venue catalog | Administrator venue search and creation routes | No administrator venue-management page | Add the admin venue screen and API client |
| Moderator request administration | Administrator list and approve/reject routes | `/admin` is only a placeholder; no request queue or decision UI | Build the admin moderator-request page with role guarding |
| Existing organization profile | `GET/PATCH /api/organizations/me` | No organization profile read/manage page or API call | Add organization profile display/edit support |

## Not counted as implemented

The following have plans, placeholders, empty module folders, or unmerged branch work, but are not complete end-to-end features on `main`: outings, joins/attendance, saved outings, contact consent, carpool, reports, reviews, Memories, quests/badges/leaderboard, managerial reports, and stored procedures.
