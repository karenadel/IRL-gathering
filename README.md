<div align="center">
  <img src="frontend/public/favicon.svg" width="88" alt="IRL logo" />
  <h1>IRL Gathering</h1>
  <p><strong>In real life, together.</strong></p>
  <p>Shared interests. Real plans. A campus community beyond the screen.</p>
  <p>
    <a href="https://irlg-web.vercel.app/">Explore the website</a>
    &nbsp;&middot;&nbsp;
    <a href="#what-you-can-do">Features</a>
    &nbsp;&middot;&nbsp;
    <a href="#run-locally">Run locally</a>
  </p>
</div>

![IRL brings digital connections into real life](frontend/public/images/irl-hands-hero.webp)

IRL is a student community platform built around Cairo University's Faculty of Engineering. Discover people with shared interests, bring a group together for an outing, and turn the moments afterwards into memories.

## What you can do

| Discover | Get together | Keep the connection |
| --- | --- | --- |
| Choose interests and explore compatible outings. | Host an outing, manage join requests and record attendance. | Share memories with photos, comments and love. |
| Search by activity, location, date, budget and audience. | Offer a carpool or request a passenger seat. | Complete quests, earn badges and climb the leaderboard. |
| Explore neighborhood activity on the interactive map. | Exchange contact details after mutual consent. | Save outings and announcements, and enable outing email reminders. |

### A workspace for every role

- **Students:** interest onboarding, discovery, hosting, participation, saved outings, history, carpools, memories, reviews and achievements.
- **Organizers:** organization profiles, announcement publishing, cover images, publication dates and save counts.
- **Moderators:** report review, account sanctions and tools for reviewing outings, announcements and venues.
- **Administrators:** account and staff management, staff invitations, interest and venue catalogs, quests, badges, detailed reports and platform statistics.

The website includes light and dark themes, responsive layouts and a shared notification center. Email verification, audience restrictions, blocking and mutual contact consent support the community's privacy controls.

## Built with

| Layer | Technology |
| --- | --- |
| Website | React 19, TypeScript, Vite, React Router, Lucide icons |
| Maps | Leaflet and OpenStreetMap |
| API | Express 5 and TypeScript |
| Database | PostgreSQL on Neon, Prisma ORM, SQL migrations and stored procedures |
| Email | Mailjet for verification, password resets and outing reminders |
| Images | Cloudinary |
| Deployment | Separate frontend and backend projects on Vercel |

## Run locally

Use **Node.js 22.22.0 or newer within Node 22**, npm and Git.

### 1. Install

```sh
git clone https://github.com/karenadel/IRL-gathering.git
cd IRL-gathering
npm ci
npm ci --prefix backend
npm ci --prefix frontend
```

### 2. Configure the backend

Copy [backend/.env.example](backend/.env.example) to `backend/.env` and fill in your private settings.

| Setting | Purpose |
| --- | --- |
| `DATABASE_URL` | Default PostgreSQL connection. |
| `TEST_DATABASE_URL` | Separate development database used by the root launcher. |
| `TEST_DATABASE_ISOLATED=yes` | Confirms that the development database is isolated. |
| `AUTH_OTP_SECRET` | Private secret for verification codes; required in production. |
| `AUTH_MAIL_TRANSPORT` | `mailjet` for email delivery; `memory` for local development without sending mail. |
| `AUTH_MAIL_FROM`, `AUTH_MAILJET_API_KEY`, `AUTH_MAILJET_SECRET_KEY` | Sender and credentials for Mailjet. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Image upload configuration. |
| `AUTH_ALLOWED_ORIGINS`, `STAFF_SIGNUP_ORIGIN` | Trusted website origins and staff signup links. |

Keep credentials in local environment files or deployment secrets. The frontend does not need a database connection string.

### 3. Prepare the development database

Run these commands from `backend/` with `DATABASE_URL` set to your intended development database in that terminal. If `DATABASE_URL_UNPOOLED` is set, Prisma migrations use it instead; it must identify the same development database.

```sh
npm run db:deploy
npm run db:generate
```

Reference data and the first administrator can be initialized with `npm run db:seed`. The default `SEED_MODE=bootstrap` uses the private `SEED_ADMIN_*` settings in the environment example. Fictional demo accounts use `SEED_MODE=demo` and require `SEED_DEMO_PASSWORD`, `SEED_DEMO_ISOLATED=yes`, `TEST_DATABASE_ISOLATED=yes`, and `DATABASE_URL` matching the isolated `TEST_DATABASE_URL`. Existing account passwords are not overwritten by the seed.

### 4. Start the website

From the repository root:

```sh
npm run dev
```

The launcher starts the website, API and Prisma Studio against the isolated test database. It requires `DATABASE_URL` and `TEST_DATABASE_URL` in `backend/.env` to identify different databases. It substitutes the test connection for its services; standalone Prisma commands do not.

| Service | Local address |
| --- | --- |
| Website | [localhost:5173](http://localhost:5173) |
| API health | [localhost:3000/health](http://localhost:3000/health) |
| API reference | [localhost:3000/api/docs/](http://localhost:3000/api/docs/) |
| Prisma Studio | [localhost:5555](http://localhost:5555) |

Use `node scripts/dev.mjs --check` to check the launcher configuration without starting services. Press `Ctrl+C` to stop them.

## Useful commands

| Folder | Command | Purpose |
| --- | --- | --- |
| `frontend/` | `npm run build` | Type-check and build the website. |
| `frontend/` | `npm run lint` | Check frontend code. |
| `backend/` | `npm run build` | Generate Prisma Client and compile the API. |
| `backend/` | `npm test` | Read-only smoke checks while the local API and frontend are running. |
| `backend/` | `npm run test:auth:unit` | Authentication unit tests. |
| `backend/` | `npm run test:notifications:unit` | Notification unit tests. |
| `backend/` | `npm run db:generate` | Regenerate Prisma Client. |
| `backend/` | `npm run db:deploy` | Apply committed migrations to the selected database. |

Additional feature test commands are in [backend/package.json](backend/package.json). Tests that create data require an isolated test database.

## Repository layout

```text
frontend/
  src/features/       Student, organizer, moderator and administrator pages
  src/shared/         Shared components, themes and utilities
  public/             Website images, branding and video
backend/
  src/features/       Feature routes and business logic
  src/openapi.ts      API specification
  prisma/             Database schema, migrations and seed scripts
  test/               Unit and integration tests
scripts/
  dev.mjs             Local development launcher
.github/workflows/    Vercel deployment workflows
```

## Deployment

Vercel settings are in [frontend/vercel.json](frontend/vercel.json) and [backend/vercel.json](backend/vercel.json). The frontend forwards `/api` requests to the backend so authenticated browser requests use the website origin.

GitHub Actions deploy the two projects separately from `main`. Repository secrets are `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID_FRONTEND` and `VERCEL_PROJECT_ID_BACKEND`. Database, email and image-service credentials belong in the backend project's environment settings. Production requires the Mailjet transport, an OTP secret and trusted website origins.

Database migrations are a separate deployment step. Scheduled outing reminders use `/api/internal/reminders`, protected by the backend's `CRON_SECRET`; the scheduled caller must supply it as a bearer token.

## The team

Built for the Database Management Systems project at Cairo University, Faculty of Engineering.

- [Jody Ahmed Reda](https://www.linkedin.com/in/jody-ahmed-reda2006/)
- [Karen Adel Reyad](https://www.linkedin.com/in/karenadel/)
- [Yasmine Ismail Hamed](https://www.linkedin.com/in/jasmine-ismailx6/)
- [Youmna Mohamed Hafez](https://www.linkedin.com/in/youmna-mohamed-a891bb349/)
