# Frontend Implementation Report

## A. Executive summary

Implemented the agreed frontend-only changes for the administrator and moderator
workspaces on top of the existing (frozen) backend:

- Role-aware root routing, including a student home placeholder.
- Moderator approval/rejection reasons removed from the UI and from the request
  the frontend sends (`{ decision }` only, which the backend already accepts).
- Cleaned administrator/moderator detail modals, with redundant identity removed
  and contact/gender sourced from the existing administrator-only account-detail
  endpoint.
- Sanction expiry is displayed and active/expired/revoked states are
  distinguished. No duration input was added because the issue endpoint does not
  accept expiry.
- Account-restriction handling stays intentionally narrow: only the single
  `ACCOUNT_SUSPENDED` code the backend emits is recognised, with generic copy
  and the normal auth error path for anything else.
- Reusable accessible `CollapsibleSection` used in detail modals and in
  backend-support notices.
- Pagination parity: moderator directory now supports Load more; the
  administrator directory uses a single paginated stream and includes
  moderators; stale "50 account" copy removed.
- `FRONTEND_HANDOFF.md` updated to describe only real capabilities.

Completion: all frontend-feasible scope is implemented. Account deletion, timed
sanctions and distinct banned/deactivated/deleted error codes cannot be
implemented without backend changes and are documented as such.

**Backend remained untouched. No backend file, schema, migration, dependency or
API contract was modified.**

## B. Files changed

### New files

| File | Change | Why | Requirement |
| --- | --- | --- | --- |
| `frontend/src/features/home/pages/StudentHomePage.tsx` | Placeholder student home with links to `/profile` and `/change-password`. | Students had no landing page. | Phase 1 |
| `frontend/src/features/auth/utils/accountRestriction.ts` | Recognises the single `ACCOUNT_SUSPENDED` code the backend returns; everything else falls back to generic handling. | Remove the hard-coded check while not inventing backend states. | Phase 6 |
| `frontend/src/features/admin/components/CollapsibleSection.tsx` | Accessible disclosure component using a real button, `aria-expanded`, `aria-controls`, generated panel ID, `role="region"`. | Reusable collapsible sections. | Phase 7 |

### Modified files

| File | Change | Why | Requirement |
| --- | --- | --- | --- |
| `frontend/src/App.tsx` | Replaced generic `HomePage` with `RoleHome`: `nextAuthStep` first, then role home; added `/home` inside `ProtectedRoute` + student `RoleRoute`; restriction gate now uses the shared helper. | Role-aware root; no redirect loops; onboarding still wins. | Phase 1, 6 |
| `frontend/src/features/auth/components/ProtectedRoute.tsx` | Uses `accountRestrictionInfo(authError)` and passes the error to the restriction page. | No scattered `ACCOUNT_SUSPENDED` checks. | Phase 6 |
| `frontend/src/features/auth/pages/RestrictedAccountPage.tsx` | Accepts an optional `error`, renders the `ACCOUNT_SUSPENDED` copy with a generic fallback; logout retained. | Meaningful restriction screen without inventing states. | Phase 6 |
| `frontend/src/features/admin/api/admin.api.ts` | `decideModeratorRequest(userId, decision)` posts `{ decision }`; removed unused `listAccounts`. | Match the actual request contract; drop dead code. | Phases 2, 9 |
| `frontend/src/features/admin/types/admin.types.ts` | `AccountDetail` is now standalone (no false top-level `moderatorApprovalStatus`); `role` widened to `UserRole`; `AccountRoleFilter` includes `moderator`; `ModeratorStaff` aliases `ModeratorRequest`. | Align types with actual responses and enable the moderator filter. | Phases 3, 8, 9 |
| `frontend/src/features/admin/hooks/useModeratorRequests.ts` | Removed the reason parameter and the obsolete `includeAccountStates` option (backend always returns `accountState`). | Match backend. | Phase 2 |
| `frontend/src/features/admin/components/ModeratorDecisionModal.tsx` | Removed the reason textarea and validation; `onSubmit()` takes no argument; explains that no reason is recorded. | No reason fields. | Phase 2 |
| `frontend/src/features/admin/pages/StaffManagementPage.tsx` | `submitDecision()` drops the reason; account-state badge is always rendered (no "State n/a"); removed `includeAccountStates`. | Match backend; remove dead fallback. | Phases 2, 9 |
| `frontend/src/features/admin/pages/AdminOverviewPage.tsx` | Updated the hook call. | Removed option. | Phase 2 |
| `frontend/src/features/admin/components/ModeratorDetailsModal.tsx` | Removed duplicate identity rows, the "Limited staff metadata" notice and "Other staff operations" section; fetches the administrator-only account detail for gender/contact/created/verified; sections are collapsible; no decision reason row. | Staff profile cleanup using an existing endpoint. | Phases 3, 7 |
| `frontend/src/features/admin/components/AccountDetailsModal.tsx` | Removed duplicate name/email/role/state rows; grouped facts, activity, sanctions and actions into collapsibles; surfaces `counts.activeSanctions` (plus reports/completed outings); documents missing expiry/deletion. | Reduce redundancy and surface real data. | Phases 3, 4, 7 |
| `frontend/src/features/admin/components/SanctionList.tsx` | Derives active/expired/revoked from `revokedAt` + `expiresAt`; shows "No expiry"/"Expires"/"Expired"; hides revoke for non-active sanctions; accepts a `now` timestamp. | Truthful sanction state display. | Phase 4 |
| `frontend/src/features/admin/hooks/useAccountSanctions.ts` | Captures `fetchedAt` after each successful fetch and exposes it. | Evaluate expiry against a stable, pure timestamp. | Phase 4 |
| `frontend/src/features/admin/components/BackendSupportNotice.tsx` | Title stays visible; explanation/list collapsed by default. | Reduce repeated placeholder blocks. | Phase 7 |
| `frontend/src/features/admin/components/admin-ui.css` | Collapsible trigger/chevron/panel and compact variant styles, reduced-motion handling. | Consistent styling. | Phase 7 |
| `frontend/src/features/admin/hooks/useAccounts.ts` | Single paginated request for `role: "all"` (backend supports it) instead of merging two per-role streams; added single-stream Load more. | Fix cross-page ordering drift. | Phase 8 |
| `frontend/src/features/admin/pages/AccountManagementPage.tsx` | Added moderator role filter; updated description/hint. | Backend supports `role=moderator`. | Phase 8 |
| `frontend/src/features/admin/config/AdminSidebar.ts` | Description mentions moderator accounts. | Navigation copy accuracy. | Phase 9 |
| `frontend/src/features/moderator/hooks/useModeratorAccounts.ts` | Consumes `page/pageSize/hasMore`; adds Load more, `isLoadingMore`, keeps server ordering. | Use the real paginated directory. | Phase 8 |
| `frontend/src/features/moderator/pages/ModeratorReportsModerationPage.tsx` | Destructures pagination, adds Load more, replaces the "at most 50 accounts" hint. | Parity with the backend. | Phase 8 |
| `frontend/src/features/moderator/components/ModeratorAccountModal.tsx` | Removed duplicate identity rows; sanctions/actions are collapsible; expiry display wired; added an accurate "no expiry input" note. | Consistency and truthfulness. | Phases 3, 4, 7 |
| `frontend/src/features/admin/FRONTEND_HANDOFF.md` | Rewritten to describe only existing endpoints, pagination, detail fields, expiry/deletion/restriction limitations. | Keep the handoff truthful. | Section 4 |

Note: `frontend/src/App.tsx` already had an uncommitted formatting-only edit to
the organizer routes before this work. It was left intact.

## C. Features implemented

1. **Role-aware root** — `/` respects email verification, moderator pending /
   rejected, student and organizer onboarding, then redirects administrators,
   approved moderators and organizers to their dashboards. Students go to
   `/home`. Signed-out visitors still see the public `IRL Gathering` heading.
2. **Student home placeholder** — links to the existing profile and
   change-password pages; no fabricated data.
3. **No moderator decision reasons** — approve and reject both submit
   `{ decision }`; the reason textarea, validation, parameters and the detail row
   are gone.
4. **Application information** — moderator detail shows account state,
   application status, requested/decided dates, plus contact, gender, account
   created and email verification sourced from the administrator-only account
   detail endpoint.
5. **Account detail cleanup** — profile facts, activity counts, sanctions and
   actions are separate groups; name/email/role/state are only in the header;
   `activeSanctions` is shown.
6. **Sanction state display** — active/expired/revoked badges, expiry text,
   "No expiry" for permanent records; revoke only offered for active sanctions.
7. **Restriction screen** — recognises the single `ACCOUNT_SUSPENDED` code the
   backend returns; generic fallback for any other auth error; logout retained.
8. **Collapsible sections** — keyboard-operable disclosure with correct ARIA in
   both detail modals, the moderator sanction modal and backend-support notices.
9. **Pagination parity** — moderator directory Load more; administrator
   directory single-stream pagination and moderator filter; correct hints.
10. **Error/empty/loading states** — preserved in every touched list and modal;
    detail fetch failures surface a retry-free notice (same endpoint retry is
    achieved by reopening the modal).

## D. Features partially implemented

- **Sanction duration/timed bans** — the UI displays `expiresAt` and expired
  state, but there is no duration selector and no expiry is sent, because
  `POST /api/moderation/users/:userId/account-sanctions` accepts only
  `{ type, reason }`. The UI states this explicitly.
- **Account restriction reasons** — the frontend recognises only
  `ACCOUNT_SUSPENDED`, the one code the backend emits for suspended, banned and
  deactivated accounts. State-specific copy and reason details need backend
  support; nothing is implemented speculatively.
- **Staff gender/contact** — implemented via the existing administrator-only
  account-detail endpoint, not the moderator-request queue (which does not
  include those fields).
- **Account deletion** — not implemented. No endpoint exists, so the modal only
  explains the limitation.

## E. Missing backend functionality

| Feature | Missing capability | Current backend behaviour | Backend work required |
| --- | --- | --- | --- |
| Soft-delete account | `DELETE /api/admin/accounts/:userId`, `deletedAt`, deletion state | No delete route; `accountState` values are free-form strings today | Add endpoint, soft-delete fields/state, session revocation, dependent-record rules |
| Fixed deletion reason codes | Validation/enum and storage for a reason code | None | Reason-code validation, storage, and inclusion in login errors |
| Password-confirmed deletion | Request field + verification | None | Verify the admin's current password inside the delete endpoint |
| Timed ban/suspension | `expiresAt`/`duration` on issue | `expiresAt` is returned but nothing sets it and the issue payload has no expiry | Accept expiry, validate, auto-expire/reconcile account state |
| Distinct restriction codes | `ACCOUNT_BANNED`, `ACCOUNT_DEACTIVATED`, `ACCOUNT_DELETED`, `details.reasonCode` | Single `ACCOUNT_SUSPENDED` for all inactive states | Emit per-state codes and reason details |
| Application gender/contact in queue | Fields in `GET /api/admin/moderator-requests` | Not included | Add to the select/DTO (frontend currently uses account detail instead) |
| Moderator directory pagination | — | Already paginated (50/page) | Not missing; frontend now uses it |
| Direct deactivate/reactivate | Endpoint | None | Add or document as out of scope |
| Report queue, quests/badges, statistics, moderator venue/announcement/outing moderation | Routes/models support | No routes | Separate backend slices |

## F. Frontend/backend mismatches

| Mismatch | Resolution without backend changes |
| --- | --- |
| `AccountDetail` was typed as extending the directory entry (implying a top-level `moderatorApprovalStatus` the detail endpoint never returns). | Reworked `AccountDetail` to match the actual response; approval status is read from `detail.moderator.approvalStatus`. |
| The moderator application queue does not include contact/gender. | The staff detail modal calls the administrator-only account-detail endpoint that does. |
| `expiresAt` is part of the sanction DTO but the issue endpoint cannot set it and nothing auto-lifts. | Display-only expiry; UI states that sanctions remain until revoked. |
| One generic `ACCOUNT_SUSPENDED` code for suspended, banned and deactivated. | The shared helper recognises that code only and keeps generic copy; no state-specific claims. |
| `/api/moderation/users` supports `role=all` (including moderators) while the admin page merged two role requests. | Switched to a single paginated request; moderator filter added. |
| `GET /api/admin/moderator-requests` and `GET /api/moderation/account-sanctions` are unpaginated. | No fake pagination; UI only paginates the directory endpoints. |
| `accountState` is always returned by the application queue after the last backend commit. | Removed the nullable fallback and the obsolete hook option. |
| Moderator sanction issue has no report id and moderators cannot revoke. | Existing notices kept; revoke remains administrator-only. |

## G. Clarifications required

1. **"All types" now includes moderators.** The backend's `role=all` already
   includes moderators, so the directory now shows them in the default filter.
   If you want the default to stay students + organizers only, the filter must
   fetch those two roles explicitly (and re-introduce the merged pagination
   trade-off). Recommendation: keep moderators visible, since they are
   sanctionable by administrators and the requirement asked for the filter.
2. **Student home content.** The placeholder only links to profile and password
   change. If a real student landing (saved outings, interests, notifications)
   is desired, it needs either existing student endpoints wired or new backend
   work. Recommendation: keep the placeholder until the student dashboard is
   scoped.
3. **Deletion UX once backend exists.** The eventual flow needs decisions on
   hard vs soft delete, email reuse, dependent records, and self/last-admin
   protection. Recommendation: soft delete + reason code + password gate, as
   previously discussed.

## H. Testing results

| Check | Command | Result |
| --- | --- | --- |
| Build (includes `tsc -b`) | `npm run build` in `frontend/` | **Passed**. Vite reports a pre-existing chunk-size advisory (>500 kB), not an error. |
| TypeScript | `tsc -b` via the build | **Passed**. |
| Lint | `npm run lint` in `frontend/` | **Passed** (no errors/warnings). |
| Frontend tests | — | **Not run / none configured.** `frontend/package.json` has no test script and the repo contains no frontend test suite. This is not a claim that tests passed. |
| Backend build/tests | — | **Not run.** This task changed no backend files and the backend was treated as frozen. Nothing here claims backend checks passed. |

Manual browser verification was not performed in this environment.

## I. Backend integrity verification

| Check | Result |
| --- | --- |
| Backend source files modified | **NO** |
| Backend configuration/dependencies modified | **NO** |
| Prisma schema or migrations modified | **NO** |
| API contracts (routes/payloads/OpenAPI) modified | **NO** |

Verified with `git status --short` and `git diff --name-only -- backend` (empty).

## J. Remaining work

### 1. Frontend work that can still be completed independently

- None from the agreed scope. Optional polish: a richer student home once
  endpoints exist; extracting the shared detail grid into a component.

### 2. Backend work required in a future, separately authorized task

- Soft-delete endpoint + reason codes + password confirmation + deleted-state
  login error.
- Sanction expiry input, validation and automatic expiry/reconciliation.
- Distinct restriction codes and `details.reasonCode`.
- Add contact/gender to the moderator application queue if the extra detail
  request should be avoided.
- Report/quest/badge/statistics and moderator venue/announcement/outing
  moderation routes.

### 3. Decisions requiring your clarification

- Whether "All types" should include moderators (see G1).
- Whether a real student dashboard should replace the placeholder (see G2).
- Deletion semantics for the future backend slice (see G3).
