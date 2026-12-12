# Backend/frontend implementation tracker

Last code inventory: **2026-12-12**, local `integration/final-delivery` at `c034607`. Nothing here is merged into `main`.

This inventory describes the current checkout, including branch-only work. “Implemented” means the relevant code exists; the **Evidence / next check** column records whether integration or manual browser verification is still needed.

## How to maintain this tracker

- Track a small user-visible slice, not an entire multi-part feature, in one row.
- Move a row only after inspecting the backend route and frontend page/API call; note whether the work is merged.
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
| Moderator applicant state | Pending/rejected status is returned with identity; approved-moderator middleware guards moderation routes | Awaiting-approval and rejection pages with onboarding guards | Browser recheck with pending/rejected accounts needed |
| Restricted account handling | Non-active accounts are denied with `ACCOUNT_SUSPENDED` | Generic restricted-account page | Requires manual suspended/banned/deactivated account checks |
| Student interest onboarding | Catalog and selected-interest read/replace routes | Real API catalog, existing selections, and save flow | Build/lint pass and database catalog is reachable; browser flow pending |
| Organizer announcement management | Owned CRUD and publish/close/withdraw routes | Organizer announcement pages and API client | Code present on this branch; browser flow needs verification |
| Organization profile and logo management | GET/PATCH profile and Cloudinary upload/remove | Organizer profile page, form, logo API client | Code present on this branch; actual Cloudinary upload needs credentials and browser verification |
| Admin moderator applications and account directory | Application queue/decision and protected user search | Admin staff/account pages and API calls | Code present on this branch; browser flow needs verification |
| Moderator standalone sanctions and admin revocation | Approved-moderator issue/list and admin revoke | Moderator account modal and admin sanction history | Code present on this branch; browser flow needs verification |
| Administrator venue list/create | Protected venue catalog endpoints | Admin venue page and API calls | List/create code present; venue edits/state remain unsupported |
| Reports and moderation decisions | Report submission, pending/decided queue, moderator decision, report-linked sanctions, announcement removal | Student report form, moderator/admin queues, announcement removal control | Backend suites passed; queues mounted; browser flow pending |
| Account deletion (soft) | Owner-password `DELETE`, audit marker, session revocation, deleted-account hiding | Admin Danger zone and Deleted (archive) filter | Backend suite passed; browser flow pending |
| Catalog create/delete | Admin official-interest create, guarded DELETE for unused venues/interests | Admin interest/venue pages | Catalog suite passed; browser flow pending |
| Course statistics and detailed reporting | Eight B-owned aggregates and three B-domain grouped/sortable admin reports | Admin statistics page | Isolated reporting suite 4/4; B fallback reaches numeric 8/3 in code, not a substitute for A-assigned reports; browser pending |
| Quests, badges and leaderboard | Six window-scoped derived progress types, once-only procedure, levels and rank | Admin quest/badge management, student quests page and profile badge link | Isolated quest suite 1/1; browser and clean demo seed pending |
| Staff invitations | Issue/list/revoke/accept/decline with role-history conflict refusal | Staff Invitations tab, recipient `/invitations`, profile banner | Isolated test passed; browser flow pending |

## 2. Frontend implemented; backend still needed

| Slice/page | Existing frontend | Missing backend work | Next action |
| --- | --- | --- | --- |
| Admin staff creation/account activation | Staff and account-management screens contain disabled/unavailable actions | No agreed staff creation or activation endpoint | Decide contracts before implementing; do not mistake notices for working controls |
| Admin interest writes and venue edits/state | Management screens display backend-support notices | Read/create APIs only; no admin interest write or venue update/state contracts | Implement as separate reviewed slices after agreeing required transitions |
| Report/quest/statistics and moderator moderation sections | Queues, quest pages and statistics are now wired | Outing removal, moderator venue/announcement review, staff demotion | Keep disabled controls honest; no fake data |

## 3. Backend implemented; frontend still needed or incomplete

| Slice/API | Existing backend | Missing/incomplete frontend | Next action |
| --- | --- | --- | --- |
| User blocking | Authenticated list plus idempotent block/unblock routes | No Block/Unblock controls or blocked-users screen | Integrate where user/member profiles become available |
| Memories and reviews (F09) | Comment/reaction, review and completed-outing Memory routes with tests | No mounted student outing, Memory or review screens | Add student UI with the outing pages, not as a separate fake section |
| Outing removal (F11) | Not implemented: no removal marker on outings | No control | Remains A-owned with outing CRUD; announcements are already removable |
| Student announcements | Active browse/detail/filter and save/unsave/list routes | No student announcement browse/detail/saved pages in current frontend | Add student UI; verify migration state on deployment |
| Custom interests | Create and delete custom-interest routes | No controls or API calls for adding/deleting custom interests | Add UI only after confirming required product flow |

## Not counted as implemented

Not established end-to-end on this branch: joins/attendance, saved outings, contact consent, carpool, outing removal, moderator venue/announcement review, staff demotion and role-history backfill. Their backend code may exist, but no browser run has certified it here. B-owned additions (reports, account deletion, catalog create/delete, statistics, quests/badges, staff invitations, profile-update procedure) have isolated-DB test evidence only.
