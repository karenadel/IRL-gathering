# F05 — Join requests, attendance & host controls

- **Owner:** Pair A
- **Depends on:** F01, F04
- **Status:** Backend implemented
- **Scope:** Join requests, host acceptance/rejection, capacity concurrency,
  attendance, reapplication after rejection, and mutual contact consent.
- **Out of scope:** F06 saved outings, reminders, and participation history.

## Participation lifecycle

- A verified student can request to join an open future outing when eligible.
- A rejected request can be submitted again and returns to `pending`.
- The outing host can move a `pending` request to `accepted` or `rejected`.
- Acceptance locks the outing row and checks capacity in one transaction.
- The capacity counts accepted students only; the host is not included.
- A student can remove a `pending` or `accepted` participation before the
  outing starts.
- A student can read their own participation and consent state for an outing.
- Completing an outing changes all remaining `pending` requests to `rejected`.
- Outing details include the id and full name of every `accepted` participant
  for authenticated students who can view the outing.

## Attendance

- Only the host can record attendance.
- Attendance is available after the outing ends and only for `accepted`
  participants.
- The supported values are `attended` and `no_show`; the host can correct a
  previously recorded value.

## Contact consent

- The student and host control their own consent independently.
- Consent is available only for an `accepted` participation.
- Contact information is returned only when both parties have consented.
