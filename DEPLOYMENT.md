# Free deployment: Cloudflare Workers + Render

This repository is **prepared**, not deployed. Do not paste passwords, database
URLs, or API keys into Git or a frontend build. The intended setup uses one
Render **Free** Node web service for Express, your existing Neon database, and
Cloudflare Workers free static assets plus a small `/api` proxy on a free
`*.workers.dev` URL. Check both account signup flows for no-card eligibility
before proceeding; do not upgrade or enable paid services.

## Before connecting a real database

- Agree with the team on the owner of the Cloudflare, Render and Neon resources.
- Review all pending Prisma migrations and `prisma migrate status` against the
  intended database. Past development included migrations applied only to an
  isolated test database and reported migration-history differences on another
  branch. **Do
  not run `db:deploy`, reset, seed, or designate an absolute admin against a
  shared/production database without the team's explicit authorization.**
- The backend runs `ensureReferenceInterests()` at startup; confirm the
  selected database is safe for this application's normal writes before
  starting the service. Use a separately approved Neon branch for a first
  end-to-end check.

## Render API

1. Push the reviewed changes to a branch the team agrees to deploy.
2. In Render, create a **Blueprint** from that branch using the root
   `render.yaml`. Verify that the service plan displayed is **Free** before
   accepting. This builds and starts `backend/` on Node 22; it deliberately
   does **not** run migrations or seed data.
3. Provide the private settings prompted by Render, using a team-approved
   Neon connection string for `DATABASE_URL`. Set both
   `AUTH_ALLOWED_ORIGINS` and `STAFF_SIGNUP_ORIGIN` to the exact eventual
   `https://<worker>.<account>.workers.dev` origin, with no trailing slash.
   Set the Mailjet sender and API keys, `AUTH_OTP_SECRET`, and Cloudinary keys
   in Render, never in Cloudflare's public build or in Git. Set the optional
   `ACCOUNT_DELETION_PASSWORD_HASH` only if the owner approves deletion setup.
   Render provides its own `PORT`; do not point it at the Vite dev server.
4. Record the HTTPS `https://<service>.onrender.com` URL and check `/health`.
   `/api/db-health` should be checked only after the intended database is
   approved and available. A free service may sleep after 15 idle minutes.

## Cloudflare website

1. Use Node **22.22.0+** locally or in Cloudflare's build environment. From
   `frontend/`, run `npm ci` and `npm run build`. A Linux install with missing
   optional native Rolldown dependencies may need a clean `npm ci` retry.
2. In the Cloudflare Workers dashboard, connect the same Git repository
   (root directory `frontend/`) or deploy from `frontend/` using
   `npx wrangler deploy` after building. Use `frontend/wrangler.toml`; confirm
   Workers **Free** and the provided `workers.dev` address. If configuring a
   Git build, use build command `npm ci && npm run build`, deploy command
   `npx wrangler deploy`, and set Node to a compatible 22.x.
3. Set the Worker variable `RENDER_API_ORIGIN` to the Render HTTPS origin
   (e.g. `https://<service>.onrender.com`, without any path). This URL is
   public, not a credential. The Worker fails closed with 503 for `/api` if
   it is missing. Never use `DATABASE_URL` or Mailjet/Cloudinary secrets in
   the Worker.
4. Check direct navigation and reload on a client-side page (SPA fallback),
   `/api/db-health`, login/logout, a protected POST and its session cookie
   through `workers.dev`. The browser uses only the Worker URL; `/api` is
   forwarded to Render so its session cookie stays first-party.

## Free-tier and reminder limits

- Render Free spins down after inactivity and may restart. The backend's
  reminder scheduler runs **in-process** and cannot send mail while asleep.
  No keep-awake cron or guaranteed reminder schedule is configured here;
  a health ping is not a tested guarantee. Warn the team before relying on
  reminders for real users.
- Check Render instance hours, bandwidth/build quotas, and Cloudflare Worker
  request/CPU quotas in the provider dashboards. Never select a paid plan to
  overcome free-tier limits without an explicit change of requirements.
- This configuration creates **no Render database**; continue using the
  existing team-approved Neon free database. Neither Render nor Cloudflare
  stores uploads locally; existing Cloudinary integration needs its own free
  account and keys.
