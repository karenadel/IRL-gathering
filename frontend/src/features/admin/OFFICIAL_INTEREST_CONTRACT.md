# Admin-created official interests — backend handoff

> **ACCEPTED PRODUCT RULE (D-030):** An administrator may create an interest; it is **official**, not a student-created custom interest.
>
> **BACKEND AND FRONTEND WIRED; BROWSER NOT VERIFIED:** `POST /api/admin/interests` and its Swagger entry exist. The `/admin/interests` Add official interest form calls the real API and refreshes the catalog. A unique database index enforces names across custom/official interests. Focused isolated backend checks cover roles, invalid/duplicate input, catalog visibility and concurrent student/admin creation. Pair A should review the shared catalog changes before team merge. The UI build/lint pass is not a browser test.

## What already exists

- `GET /api/interests` returns `{ interests: [{ id, name, category, isCustom, canDelete }] }` to verified students/admins. The admin `/admin/interests` page reads the catalog and can add official interests.
- Verified students may `POST /api/interests/custom` with `{ name, category? }`; it stores `isCustom: true` and the student creator. **Do not change this endpoint into an admin route.**
- The `Interest` schema already has `isCustom` (default `false`) and nullable `createdByAdminId` pointing to an administrator. There is no approval queue/status and no admin interest-create route.

## Implemented API — browser flow still pending

| Item | Contract |
| --- | --- |
| Method and path | `POST /api/admin/interests` (available on this feature branch after migrating its database) |
| Who may call | Signed-in, email-verified **administrator**. No anonymous, student, organizer, or moderator access, even if the button is hidden in the UI. |
| JSON body | `{"name":"Board Games","category":"Social"}`. `name`: required string, trim outer whitespace, 2–100 characters. `category`: optional string, trim outer whitespace, at most 100 characters; omitted/blank → `null`. No `isCustom`, `createdByAdminId`, `canDelete`, or creator ID in the request. Reject extra fields rather than trusting them. |
| Success | `201` and `{"id":"123","name":"Board Games","category":"Social","isCustom":false,"canDelete":false}`. `id` is a string, matching the existing catalog. Store `isCustom=false` and `createdByAdminId` from the **session**; no student creator. Newly created interest appears in `GET /api/interests` for students and admins. |
| Invalid/unauthorized | `400 VALIDATION_ERROR` for missing/invalid name, invalid category or extra fields; `401 UNAUTHENTICATED` without a session; `403 ROLE_FORBIDDEN` for the wrong role, or `403 EMAIL_UNVERIFIED` for an unverified admin. Keep existing `{error:{code,message}}` error shape. |
| Duplicate | `409 INTEREST_ALREADY_EXISTS` if a catalog interest already has that name, ignoring case and outer whitespace, **whether official or custom**. Do not create a second row or silently convert a student's custom interest to official. Concurrent requests with the same name must leave only one row. |

**Database migration:** `20261210030000_interest_name_unique` adds a unique `lower(btrim("interestName"))` index across **all** interests. The existing student and new admin routes return the same `409` for the losing concurrent insert. The isolated test database had no conflicting existing names before the migration. Inspect existing names before deploying elsewhere; the migration refuses existing duplicates rather than deleting/converting interests.

## Frontend behavior after the backend slice is verified

| Screen | Change | Expected UI |
| --- | --- | --- |
| `/admin/interests` | Add **Add official interest**. Ask for name and optional category, then call the implemented route with credentials using the existing API client. | Show pending/validation/duplicate/network errors, prevent accidental repeated clicks, and refresh the real catalog after `201`. The new row is labelled **Official** and is available in student interest selection. |
| Existing catalog filters | Keep Official/Custom and category/search filters. | An admin-created item matches **Official**; student-created items remain **Custom**. |
| Student custom-interest UI | No API/UX change beyond the catalog containing the new official item. | If a student tries the same name, the existing custom-create request should return `409`. |

**Out of this slice:** editing/deleting interests, converting an existing custom interest to official, approval/availability states, venue changes, and any ability for non-admins to add official interests. The route and button must not be advertised as working until the real endpoint, Swagger and browser check pass.

## Focused isolated-DB checks to hand back to frontend

1. Admin creates an official interest → `201`; read list contains `isCustom:false`, `canDelete:false`; stored `createdByAdminId` is that admin.
2. Missing/short name or unexpected `isCustom` body field → `400`, no row.
3. Student, moderator and no-cookie request → `403`, `403`, `401` respectively; no row.
4. Duplicate name including one already custom, and two simultaneous creates → one interest only; second request returns `409`.
5. Through `/admin/interests`, create once, see the Official badge, refresh and confirm persistence; a verified student sees it in their catalog. **Browser result NOT VERIFIED.** Focused HTTP/DB test for checks 1–4 passed on an isolated DB.
