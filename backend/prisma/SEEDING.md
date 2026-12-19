# Repeatable reference and isolated demo data

## Refresh the fictional showcase

New quests receive descriptions that explain the counted action, the availability window, and how to claim the reward. Existing seeded quests were updated with `prisma/curate-quest-descriptions.mjs` after isolated and production rollback rehearsals.

For the isolated `test branch` with three fictional cohorts, `node prisma/deduplicate-fictional-people.mjs` rehearses unique names and portraits with rollback. Set `DEDUP_APPLY=distinct-fictional-people` to apply only to the two demo cohorts. It preserves deleted identities and unrelated accounts.

The isolated `showcase-20261217` presentation dataset can be curated with `node prisma/curate-test-showcase.mjs` as a rollback rehearsal, followed by `CURATE_APPLY=curate-20261217` for the intentional update. The script checks exact record counts and leaves deleted account identities anonymized. It is one-time and refuses a second run.

After the original showcase has finished, provide the target connection privately as `SHOWCASE_DATABASE_URL`. Run `node prisma/refresh-showcase.mjs` from the backend on an isolated copy first. By default the script checks the original 24 outings, enriches the fictional records and rolls back. Set `SHOWCASE_APPLY=refresh-fictional-data` only for an intentional commit. The script refuses a second refresh. The original showcase seed skips an enriched dataset.

The photos are illustrative external links from [Random User](https://randomuser.me/photos) and [Unsplash](https://unsplash.com/). Map links search for public meeting landmarks, including for fictional clubs. They do not verify a booking. The refresh preserves sign-in details, moderation outcomes and quest awards.

`seed.ts` uses the current Prisma schema. Bootstrap mode adds reference interests/venues and optionally the first administrator. Demo mode is restricted to a distinct, explicitly marked isolated test database.

The repository-root `npm run dev` launcher uses `TEST_DATABASE_URL`; running Prisma commands directly otherwise uses `DATABASE_URL`. Always select the intended database before deploying or seeding.

## Demo settings

Supply these environment variables privately, without committing passwords or connection URLs:

- `DATABASE_URL`: the value of `TEST_DATABASE_URL` for this invocation only.
- `TEST_DATABASE_URL`: the isolated test database connection.
- `TEST_DATABASE_ISOLATED=yes`, `SEED_DEMO_ISOLATED=yes`, `NEON_BRANCH=isolated-test`.
- `SEED_MODE=demo`.
- `SEED_DEMO_PASSWORD`: private password for newly created fictional accounts.
- `SEED_DEMO_NAMESPACE`: lowercase letters/digits/hyphens, up to 40 characters; default `demo-v2`.
- Optional `SEED_REFERENCE_DATE`: fixed ISO date-time anchor. Defaults to the time of the run. Preserve it when repeating the same presentation dataset.
- `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_GENDER`, `SEED_ADMIN_CONTACT`: bootstrap administrator settings. An existing active administrator may be supplied; its password is never overwritten by the seed.

Apply migrations, generate Prisma Client, then run `npm run db:seed` from `backend` with the variables above. The seed does not reset the database, send mail or start a scheduler.

## Data and accounts

- 20 reference interests and 20 reference venues; existing records are reused and user edits are preserved. Inactive reference entries are not reactivated or used for new demo selections/outings.
- The namespace prefixes fictional account emails and demo outing/announcement/quest/badge names. A fresh namespace produces a new dataset without repurposing older samples.
- 24 demo outings: 16 completed in the past and 8 upcoming/open relative to the anchor.
- Completed requests have accepted/rejected status; attendance is recorded only for accepted participants. Reviews and Memories follow outing end times.
- One ride per demo outing, driven by its host, with requests from accepted outing participants; seat capacity and the two-hour departure buffer are respected.
- Saved outings, saved announcements with different popularity counts, Memories, comments, reactions, reports, badges and quests are populated. Quest awards use the same stored procedure as the application.
- The dedicated student has upcoming participation, history, saved items and both offered/joined carpools.

For namespace `demo-v2`, the main logins are:

| Role | Email |
|---|---|
| Normal administrator | `demo-v2.demo.admin@irlg.test` |
| Approved moderator | `demo-v2.demo.moderator@irlg.test` |
| Organizer with organization | `demo-v2.organizer01@irlg.test` |
| Student with completed onboarding | `demo-v2.demo.student@eng-st.cu.edu.eg` |

These accounts use the supplied demo password **on first creation only**. Existing passwords are never replaced. Account role/state conflicts stop the seed rather than changing existing users. A namespace's existing sample records also retain their original dates and edits; use a new namespace for a later presentation if the old outings have passed.

The seed never replaces an existing absolute administrator. Initial creation may designate the first administrator on an empty installation. Any later absolute-admin designation or password reset is a separate explicit operator action.
