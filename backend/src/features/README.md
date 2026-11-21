# Feature folders

Create one folder here when a feature is activated, not before. Empty scaffolding is not kept in Git.

Each feature follows the same shape:

```
features/<name>/
  <name>.routes.ts      # express.Router, paths, middleware
  <name>.controller.ts  # req/res only; no business rules
  <name>.service.ts     # business rules and Prisma access
  <name>.schemas.ts     # input validation and inferred types
```

Rules:

- Do not add a repository layer; Prisma is the data layer.
- Keep feature-specific middleware inside the feature. Cross-cutting middleware stays in `src/middleware/`.
- A feature may import another feature's `*.service.ts` exports. Do not query another feature's models directly or import its controller.
- Mount each router in `src/app.ts` once its routes exist.
- Map the folder to a `docs/BUILD_MAP.md` feature ID so ownership and dependencies stay clear.
