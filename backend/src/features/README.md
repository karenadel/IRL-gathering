# Feature folders

This is one Express application (a modular monolith), not a separate server per
feature. Group code by a real area of work so teammates can find its routes and
rules together. The existing README-only folders are **notes for future work**,
not implemented features or a template that every new feature must follow.
Do not add more placeholder folders just to match a planning checklist.

When you start a feature:

1. Agree the feature scope and shared schema/API changes with the other owner;
   inspect `prisma/schema.prisma` before changing it. If using the local
   learning workspace, check `docs/NOW.md` and `docs/BUILD_MAP.md` too.
2. Use an existing folder if it fits, or create one for the real feature.
   One feature need not equal one folder: keep related work together while it
   is easy to navigate. Folder names are not fixed contracts.
3. Start with a `<name>.routes.ts` file for its actual Express routes. Validate
   inputs and enforce authorization on the server. If business rules or Prisma
   work make the route hard to follow, move them into `<name>.service.ts`.
   Add a validation file or controller only when it solves a concrete problem.
4. Mount the router in `src/app.ts` before `notFoundHandler` and
   `errorHandler`. Put middleware shared by multiple features in
   `src/middleware/`; use `src/config/prisma.ts` for the existing Prisma client.
5. Verify a real request, its failure cases, and database effects. Do not call
   a README-only folder complete.

Why not four files per feature? Empty layers add navigation and handoffs without
enforcing correctness. A small route can be understood in one place; split it
when the code becomes difficult to read or test. Prisma is already the data
access tool, so there is no mandatory repository layer. The frontend need not
mirror backend folder names; it can organize screens as they are built.

Example of the existing flow: `GET /api/db-health` reaches `src/app.ts`, which
uses the client from `src/config/prisma.ts` to run `SELECT 1`. It returns 200
when the database responds or a generic 503 when it does not. This checks
connectivity, not any application feature. An unmounted feature URL reaches
`notFoundHandler` (404), even if a folder for it exists.
