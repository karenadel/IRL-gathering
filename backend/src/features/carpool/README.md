# F08 — Carpool

- **Owner:** Pair A
- **Depends on:** F04, F05
- **Status:** Backend implemented; database migration and integration checks remain.
- **When active:** Add only the route and supporting files the implemented feature needs; see `../README.md`.
- **Scope:** driver/passenger offers, seat capacity, participant-only visibility,
  request decisions and mutual driver/passenger contact consent.

## Rules

- Only the outing host and accepted participants can access its carpool.
- A student can offer one ride per outing; passenger capacity excludes the driver.
- Departure must be in the future and at least two hours before the outing ends.
- Students may have multiple pending requests, but only one accepted ride per outing.
- Accepting one request cancels the same student's other pending requests.
- Capacity approval uses database row locks to prevent overbooking.
- Contact details appear only between a driver and an accepted passenger after
  both independently consent.
- Cancelling an outing or removing a participant cancels affected active rides
  and requests.
