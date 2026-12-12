# Admin-created official interests — proposed backend/frontend contract

> **ACCEPTED PRODUCT RULE (D-030):** An administrator may create an interest; it is **official**, not a student-created custom interest.
>
> **NOT IMPLEMENTED / NOT VERIFIED:** Everything under "Proposed new API" is a contract for one F03/F13 shared slice, **not a live endpoint**. Keep the Create button unavailable until the backend route, Swagger contract and isolated-DB checks exist. Pair A owns the shared interest catalog and must review the shared changes.

## What already exists

- `GET /api/interests` returns `{ interests: [{ id, name, category, isCustom, canDelete }] }` to verified students/admins. The admin `/admin/interests` page currently **reads only** this catalog.
- Verified students may `POST /api/interests/custom` with `{ name, category? }`; it stores `isCustom: true` and the student creator. **Do not change this endpoint into an admin route.**
- The `Interest` schema already has `isCustom` (default `false`) and nullable `createdByAdminId` pointing to an administrator. There is no approval queue/status and no admin interest-create route.

## Proposed new API — backend to implement and document in Swagger

| Item | Contract |
| --- | --- |
| Method and path | `POST /api/admin/interests` (proposed; **404 until implemented**) |
| Who may call | Signed-in, email-verified **administrator**. No anonymous, student, organizer, or moderator access, even if the button is hidden in the UI. |
| JSON body | `{"name":"Board Games","category":"Social"}`. `name`: required string, trim outer whitespace, 2–100 characters. `category`: optional string, trim outer whitespace, at most 100 characters; omitted/blank → `null`. No `isCustom`, `createdByAdminId`, `canDelete`, or creator ID in the request. Reject extra fields rather than trusting them. |
| Success | `201` and `{"id":"123","name":"Board Games","category":"Social","isCustom":false,"canDelete":false}`. `id` is a string, matching the existing catalog. Store `isCustom=false` and `createdByAdminId` from the **session**; no student creator. Newly created interest appears in `GET /api/interests` for students and admins. |
| Invalid/unauthorized | `400 VALIDATION_ERROR` for missing/invalid name, invalid category or extra fields; `401 UNAUTHENTICATED` without a session; `403 ROLE_FORBIDDEN` for the wrong role, or `403 EMAIL_UNVERIFIED` for an unverified admin. Keep existing `{error:{code,message}}` error shape. |
| Duplicate | `409 INTEREST_ALREADY_EXISTS` if a catalog interest already has that name, ignoring case and outer whitespace, **whether official or custom**. Do not create a second row or silently convert a student's custom interest to official. Concurrent requests with the same name must leave only one row. |

**Data correctness before implementation:** The student custom-interest handler currently checks duplicates before insert, which can race. Coordinate a small database uniqueness rule covering **both** student and admin creation (after inspecting/handling any existing name collisions), and return the same `409` for the losing insert. Do not claim concurrency safety from disabling the frontend submit button.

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
5. Through `/admin/interests`, create once, see the Official badge, refresh and confirm persistence; a verified student sees it in their catalog. **All results NOT VERIFIED until executed.**
