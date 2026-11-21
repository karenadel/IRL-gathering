# IRL Gathering

React/Vite frontend and Express/TypeScript backend using Prisma with PostgreSQL on Neon. This is the runnable foundation: the API currently has health checks and Swagger UI, while application tables and feature routes still need to be implemented.

## What you need

- [Node.js 22](https://nodejs.org/en/download), version **22.22.0 or newer within Node 22** (`node --version`). Version 22.23.5 was tested.
- [Git](https://git-scm.com/downloads) (`git --version`).
- A **private Neon PostgreSQL `DATABASE_URL`** from the team. Ask the database owner to share it securely; the example URL in this repository is only a placeholder.
- Optional: [VS Code](https://code.visualstudio.com/), [pgAdmin](https://www.pgadmin.org/download/) for inspecting PostgreSQL, and [Postman](https://www.postman.com/downloads/) for API requests.

## Start the project

1. Clone the repository and open it:

   ```powershell
   git clone https://github.com/karenadel/IRL-gathering.git
   cd IRL-gathering
   ```

2. In **terminal 1**, install the backend dependencies and create a private environment file:

   ```powershell
   cd backend
   npm ci
   Copy-Item .env.example .env
   ```

   On macOS/Linux, use `cp .env.example .env`. Edit `backend/.env`: replace `DATABASE_URL` with the team-approved Neon connection string and leave `PORT=3000`. Do not commit or paste this secret into a report or issue.

3. Still in `backend/`, generate Prisma Client and start Express:

   ```powershell
   npm run db:generate
   npm run dev
   ```

   Wait for `Backend listening on http://localhost:3000`.

4. In **terminal 2**, from the cloned repository root, install and start the frontend:

   ```powershell
   cd frontend
   npm ci
   npm run dev
   ```

   Open the URL Vite prints, usually <http://localhost:5173>. Keep both terminals running. Vite forwards `/api` requests to Express on port 3000.

5. In **terminal 3**, from `backend/`, run the read-only smoke test:

   ```powershell
   npm test
   ```

   Four checks should pass: Express, the Neon connection, Swagger UI, and the frontend proxy. The test reads the database with `SELECT 1`; it does not create or change tables. If Vite chose another port, set `SMOKE_FRONTEND_URL` to its printed URL before running the test (PowerShell example: `$env:SMOKE_FRONTEND_URL="http://localhost:5174"`).

## Check manually

| URL | Expected result |
| --- | --- |
| <http://localhost:3000/health> | `200` and `{"status":"ok"}` |
| <http://localhost:3000/api/db-health> | `200` and `{"status":"database-ok"}` |
| <http://localhost:3000/api/docs/> | Swagger UI |
| <http://localhost:5173/> | React page |

If the database check returns `503`, confirm the private URL, Neon access, and network connection. If the frontend cannot reach `/api`, confirm Express is on port 3000. Postman can send `GET http://localhost:3000/api/db-health` for the same read-only check.

## Development commands

| Folder | Command | Purpose |
| --- | --- | --- |
| `backend/` | `npm run build` | Generate Prisma Client and compile TypeScript |
| `backend/` | `npm test` | Run the smoke test while both dev servers are running |
| `backend/` | `npm run db:generate` | Regenerate Prisma Client after editing the Prisma schema |
| `backend/` | `npm run db:migrate` | Create/apply a migration after team schema review |
| `backend/` | `npm run db:deploy` | Apply committed migrations in a deployment environment |
| `frontend/` | `npm run build` | Type-check and build React |
| `frontend/` | `npm run lint` | Check frontend code style |

The Prisma schema currently has no application models or migrations. The separate SQL Server draft is **not** a PostgreSQL setup script. The team must agree on a PostgreSQL/Prisma schema, review its migration, and commit it before an empty database can support application features. Do not run an unreviewed migration against the shared Neon database. Commit schema and migration files when ready; keep `.env`, local Neon state, uploads, generated Prisma code, dependencies, and build output out of Git.
