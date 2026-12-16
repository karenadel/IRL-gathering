> **Superseded status note (2026-12-16):** This dated proposal is retained for history only. The live backend and frontend status is documented in `frontend/src/features/admin/IMPLEMENTATION_AUDIT.md`. In particular, reports/moderation/reporting/quest/badge routes now exist; catalog interest/venue PATCH and staff lifecycle routes still do not.

# Admin/moderator frontend — backend contract addendum

> **Integration note (12 Dec):** This is a dated frontend proposal, not the live
> backend contract. In particular, catalog Hide/isActive is NOT implemented:
> the current API deletes only unused official interests or unused venues with
> HTTP 204. Refer to the current Swagger and tested API before enabling actions.
> Report submission, queue, decisions and announcement removal now have backend
> routes but their frontend controls may still be disconnected.

> **Status:** addendum to `FRONTEND_HANDOFF.md`, not a replacement. It records
> the newer catalog, invitation and account-deletion decisions agreed with the
> backend team. Paths and response shapes are **not final** until the backend
> has implemented, tested and documented them in Swagger.
>
> **Scope:** frontend expectations only. No backend files are changed by this
> document or by the frontend work it describes.
>
> **Last updated:** 2026-12-10.

## 1. Catalog: hide, do not delete

Confirmed rules:

- “Deleting” an interest or venue sets `isActive = false`. The row is kept.
- In-use items may be hidden. Existing `StudentInterest`, `Outing` and other
  historical references keep their interest/venue. New selections and new
  outings cannot use a hidden item.
- There is no undo and no separate Activate/Deactivate action. The UI must say
  **Hide**, never **Delete**, and the confirmation must explain the effect.
- Admin lists keep hidden rows, label them **Hidden**, and allow filtering.
- Student choice lists exclude hidden items. Historical records still show the
  stored names.
- Creating an outing/selection with a hidden item, or changing an existing
  selection to one, must fail. Keeping an existing hidden item while editing
  something else must succeed.
- Interest creation must return `409 INTEREST_ALREADY_EXISTS` after case and
  outer-space normalization. Existing duplicates must be inspected before a
  database uniqueness rule is added.
- The agreed create endpoints return the created object directly:
  `{ id, name, category, isCustom, ... }` for interests and
  `{ id, name, generalArea, address, locationLink, ... }` for venues.

Official/custom source:

- **Interests:** `isCustom = false` means **Official** (admin-created and seeded
  interests). Student-created custom interests remain `isCustom = true`.
- **Venues:** `createdByStudentId === null` means **Official** (admin-created
  and seeded venues). The venue API does **not** expose this yet, so the venue
  source badge is blocked until the backend adds the field or an equivalent
  `isOfficial`/`source` value.

Still open:

- Final `DELETE /api/admin/interests/:id` and `DELETE /api/admin/venues/:id`
  success responses.
- Whether hidden rows are included in admin lists by default, and the exact
  filter/query contract.
- Whether an admin interests list becomes a new `GET /api/admin/interests` or
  the existing `/api/interests` is extended. The new endpoint is not agreed.
- Final extra fields and pagination for `GET /api/admin/venues`.
- Venue source exposure in admin and student responses.
- Final error codes for hidden-item selection/creation/editing.
- When the database uniqueness protection lands.

## 2. Staff invitations

Confirmed rules:

- An administrator may invite an **existing user** to switch to **moderator**
  or **regular administrator**. The user must accept.
- Invitations do not expire automatically. Pending invitations should become
  unusable if the target is deleted, deactivated or changes role elsewhere.
- Acceptance keeps the user’s old activity, changes the active role and revokes
  all sessions in one transaction. The user signs in again.
- After switching, old-role permissions stop working.
- Past invitations are kept for audit.
- Invitations are in-app first; email notification is optional and not
  promised.
- The moderator signup/application and admin approval flow stays a separate
  path.

Database constraint:

- Keeping old role records means the current “exactly one subtype row” rule
  must change. It must allow an administrator (and, per the backend, a
  moderator promotion) to retain the previous subtype row. This is not
  implemented yet.

Still open:

- Final schema, statuses, routes and response shapes.
- One pending invitation per user vs one per target role. Recommendation: one
  per user.
- Moderator → administrator rule and invitations involving existing admins.
- Whether invite-to-moderator is in the first frontend slice.
- Who may revoke and whether a declined/revoked target may be re-invited.
- Recipient discovery endpoint and page/banner placement.
- Pending-only vs full invitation history in the admin UI.
- Invitation rate limits.

## 3. Account deletion

Confirmed rules:

- Soft deletion. A reason is optional; the separate deletion password is
  required and stored on the server as a hash.
- Regular administrators may delete students, organizers and moderators.
  Only the **absolute admin** may delete another regular administrator.
- Nobody may delete themselves or the absolute admin.
- Deleted accounts leave ordinary and moderator directories. Administrators
  retain history labelled **Deleted**.
- Students and organizers must not see a deleted person’s public outings or
  announcements. Staff may retain audit access.
- Participation, saves, reports, sanctions and other historical records are
  kept. The deleted person’s primary public posts are hidden. Eligible
  memories/comments on visible posts remain under “Deleted account”; reaction
  counts are kept.
- The email and identity details are retained (preventing automatic
  re-registration) and visible to administrators only.
- The deleting administrator and time are recorded, plus the optional reason.
- Planned representation: a separate deletion marker plus
  `accountState = 'deactivated'`. Do not rely on account state alone. Auth
  currently returns `ACCOUNT_SUSPENDED` for non-active accounts.
- Deletion-password attempts are rate-limited.

Still open:

- Final endpoint, body (`{ password, reason? }`), response and error codes.
- Explicit `isAbsoluteAdmin` flag/permission exposed to the frontend. Creator
  ID is not sufficient; the seed currently has multiple administrators with
  null creator IDs.
- Deletion-specific auth code/copy, or confirmation that `ACCOUNT_SUSPENDED`
  remains the only non-active response.
- Where admins see deletion audit/reason and the “Deleted” label.
- API shape for “Deleted account” author labels in memories/comments.
- Exact definition of “staff audit access” (moderators, admins, or both; which
  screens).
- Deletion-password attempt limits and error codes.

## 4. Frontend implementation split

### Safe to implement now (no endpoint guessing)

- This addendum.
- Moderator account modal copy: deletion is administrator-only, sanctions are
  history, deleted accounts leave the moderator directory, sanctions do not
  delete accounts.
- Shared presentational pieces that do not call APIs: hide-confirmation copy,
  invitation card, deletion-password form.
- Keep the existing admin venue create and interest Official/Custom display.

### Blocked until catalog Swagger

- Interest page: add official interest, Hide action, Hidden filter/row state.
- Venue page: Hide action, official/custom source badge.
- Student-side hidden-item error mapping.

### Blocked until deletion Swagger

- Account danger zone, optional reason + required password modal, permission
  gating for admin targets, deleted-state copy.

### Blocked until invitation contract

- Invite actions, pending-invitation list and revoke, recipient
  Accept/Decline, forced re-login after accept.

## 5. Frontend acceptance checklist

- [ ] Hidden interest/venue no longer appears in student choice lists.
- [ ] Existing selection/outing still displays the hidden item’s name.
- [ ] Creating with a hidden item fails with a user-readable message.
- [ ] Keeping an existing hidden item while editing another field succeeds.
- [ ] Admin list shows Hidden items and the Hidden filter works.
- [ ] Hide confirmation says the action cannot be undone.
- [ ] Deleted users disappear from ordinary/moderator directories.
- [ ] Deleted users’ public outings/announcements are not visible to students
      or organizers.
- [ ] Sanction/report history remains visible to administrators and labelled.
- [ ] Only the absolute admin sees deletion available for admin targets.
- [ ] The deletion password is never stored, logged or prefilled.
- [ ] Recipient can accept/decline only their own invitation.
- [ ] Accepting switches the role and requires a fresh login; old permissions
      stop working.
- [ ] Declining and revoking leave the current role unchanged.
