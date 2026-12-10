# F06 — My Outings, Saved Outings, History and Reminders

All routes require an authenticated, verified student and are mounted under
`/api/outings`. Lists use a page size of 20.

## Participating tabs

- `GET /participating?status=all|pending|accepted&page=1`
- Returns upcoming, non-cancelled participations. Rejected requests are not
  included.

## Hosting tabs

- `GET /mine?scope=all|upcoming|completed|cancelled&page=1`
- Each item includes `pendingRequests`, capacity data and saved state.

## Saved tabs and actions

- `PUT /:outingId/save` — idempotently saves a visible non-cancelled outing.
- `DELETE /:outingId/save` — idempotently removes it.
- `GET /saved?scope=upcoming|past|reminders&page=1`
- `PATCH /:outingId/save/reminder` with `{ "enabled": true|false }`.

A cancelled outing stays in Saved until the student removes it, but its
reminder is automatically disabled. Changing the outing start time resets the
delivery marker so the reminder can be sent for the new schedule.

## History

- `GET /history?page=1`
- Returns completed, non-cancelled outings the student hosted or joined as an
  accepted participant, newest completion first.
- `myRole` is `host` or `participant`; participant records also include join
  and attendance status.

## Reminder delivery

The backend checks every 15 minutes for enabled reminders whose outing starts
within 24 hours. It claims each reminder before sending to prevent duplicates,
records `reminderSentAt`, and releases the claim when email delivery fails so a
later cycle can retry.
