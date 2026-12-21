# Booking RPC contract

All five functions are exposed in `public` for `supabase.rpc`. They require an authenticated session, a non-null `auth.uid()`, and an existing Auth user. They are `SECURITY DEFINER`, use an empty fixed search path, and qualify database objects. Anonymous users can still read the PII-free `seat_status` table, but cannot execute these RPCs. Direct writes to booking tables remain revoked, including for the service role.

Normal responses are JSON objects with `ok: true`. Expected application failures return `{"ok":false,"error":{"code":"SEAT_UNAVAILABLE","message":"..."}}`. These are successful database function responses, so clients must check **both** the Supabase transport `error` and `data.ok`. Authentication failures raise SQLSTATE `42501`; unexpected database failures, deadlocks or serialization errors remain transport errors and roll back the transaction.

## Arguments and results

| Function | Named arguments | Successful result |
| --- | --- | --- |
| `get_availability` | `date`: ISO date; `slot`: restaurant-local time such as `12:00` | `period`, `booking_enabled`, `seats: [{seat_id, state}]` |
| `hold_seats` | `seat_ids`: UUID array; `date`; `slot` | `holds: [{id, seat_id, expires_at}]` |
| `release_hold` | `hold_id`: UUID | `hold_id` |
| `confirm_reservation` | `hold_ids`: UUID array; `party_size`: integer; `notes`: text or null; `idempotency_key`: UUID | `idempotency_key`, `party_size`, `notes`, `reservations: [{id, seat_id, table_id, period, status}]` |
| `cancel_reservation` | `id`: reservation UUID | `reservation_id`, `status: "cancelled"` |

Every successful result also includes `ok: true`. Array order is normalized by UUID; duplicate IDs, null IDs, empty arrays and multidimensional arrays are rejected. Returned timestamps include their timezone. A slot covers exactly `settings.slot_minutes`, currently 30 minutes. Date/time interpretation uses `Africa/Tunis`; resulting bounds must align with the database's UTC slot grid. Only future starts within `max_advance_days` (default 180) and configured opening hours are eligible.

Opening hours use ISO weekday keys `1` through `7`, with arrays of `{"start":"12:00","end":"23:00"}`. Missing days and empty arrays are closed. Times use `HH:MM`; only closing boundaries may use `24:00`. Split overnight service across two weekdays. The database validates this configuration. The default remains `{}` and `booking_enabled = false`; tests temporarily enable their isolated fixtures. No hosted booking has been enabled.

## Availability and acquisition

`get_availability` returns `mine` for the caller's live hold or confirmed reservation, `held` for another user's live hold, `reserved` for another user's confirmed reservation, and `free` otherwise. Other users' identities, notes and private IDs never appear. Expired holds are ignored even before cron clears their public projection. Availability is advisory; the write constraints determine whether an acquisition succeeds. Availability can be queried while booking is disabled if opening hours are configured.

`hold_seats` locks the requested seat IDs in ascending order, deletes expired holds for those seats, rechecks current time and policy, enforces quotas, and inserts every hold within one transaction. If any seat is unavailable, all new holds and their status changes roll back. It does not renew existing holds. Server-side triggers assign expiry from `hold_seconds` (300 by default).

The initial independently configurable limits are `max_party = 4` seats per request, `max_seats_per_user = 4` live holds plus confirmed reservations overlapping a slot, and `max_active_holds = 4` live holds across all slots and dates. The smallest applicable limit wins. A lock on the caller's rate-limit row serializes quota checks even when concurrent requests choose different seats. Selecting multiple seats does not make the whole table exclusive.

## Confirmation and retries

Party size must equal the number of distinct holds. Every hold must exist, belong to the caller, cover the same one-slot period, and still be live after acquiring all seat locks and any idempotency-key wait. Booking must remain enabled, and the time/opening-hour/party/seat limits are rechecked. Notes are stored on the caller-owned `booking_requests` record, limited to 2,000 characters; null is normalized to an empty string.

Confirmation consumes the holds and inserts one reservation row per seat atomically. Each row keeps `party_size = 1`; the request record stores the total party size. The existing shared exclusion bridge requires each hold to be deleted before its reservation is inserted. All conversions occur in the same transaction: a failure restores the entire original hold set and occupancy. Exclusion violations map to `SEAT_UNAVAILABLE`.

The supplied idempotency UUID identifies the entire request in `booking_requests`. Row-level reservation UUID retry keys remain independently generated internal values, preserving their existing uniqueness constraint. An exact retry checks owner, sorted original hold IDs, party size and normalized notes before returning the same reservation IDs, even though those holds have been consumed. A different caller or different payload gets `IDEMPOTENCY_CONFLICT`, without access to the original data. Replays return the reservations' **current** statuses; they never resurrect cancelled bookings. Keep the same key and original arguments when retrying an uncertain response.

## Release and cancellation

`release_hold` deletes only a hold owned by the caller. Missing and wrong-owner IDs both return `HOLD_NOT_FOUND`. Release remains available while new booking is disabled.

`cancel_reservation` locks and re-reads the owned reservation, then permits cancellation only at or before `period_start - cancel_hours`. The default lead time remains 24 hours. The check uses the current database clock after waiting for locks. It cancels only the specified seat, not the other rows in a group. Repeating an already completed cancellation succeeds harmlessly; a no-show row is not cancellable. Cancellation remains available while new booking is disabled.

## Rate limiting and lock order

`rate_limits` has one row per Auth user, with a minute start and call count. All RPCs share a configurable fixed-minute quota, initially 60 calls. The counter is locked and the minute is determined **after** lock waits. A daily job deletes inactive rows older than one day. RLS is enabled; API roles cannot read or modify counters.

Expected business failures use a nested transaction block: booking changes roll back, while the outer call counter remains and is committed with the JSON error response. This prevents repeated unavailable-seat or invalid-input attempts from escaping the limit. A rejected rate-limit call does not increase the counter past the limit. Unauthenticated calls have no user counter. As with any transaction-scoped limiter, an externally aborted transaction or unexpected database error also rolls back its counter; it is not an IP-level or multi-account abuse defense. A fixed-minute quota can admit bursts on either side of a minute boundary.

Lock order is settings (shared), caller's rate row, ascending seat IDs, then source rows. Cron uses settings then seat IDs and never takes a user rate lock. Confirmation performs the final expiry check after an idempotency-key wait. For a deadlock or serialization failure, retry the entire RPC transaction; confirmation retries must retain the original idempotency key.

## Stable error codes

| Code | Meaning |
| --- | --- |
| `RATE_LIMITED` | User's call quota for the current minute is exhausted. |
| `BOOKING_DISABLED` | New acquisition/confirmation is not enabled. |
| `INVALID_IDS`, `UNKNOWN_SEAT` | Invalid array or nonexistent inventory ID. |
| `INVALID_SLOT`, `CLOSED` | Past/off-grid/out-of-horizon slot, or outside opening hours. |
| `HOLD_LIMIT`, `SEAT_LIMIT`, `PARTY_LIMIT` | Configured allocation quota exceeded. |
| `SEAT_UNAVAILABLE` | An exclusion constraint rejected occupancy. |
| `HOLD_NOT_FOUND`, `HOLD_EXPIRED` | Required owned hold missing or no longer live. |
| `INVALID_REQUEST` | Party/notes/key/hold-period requirements not met. |
| `IDEMPOTENCY_CONFLICT` | Key already belongs to a different owner or payload. |
| `RESERVATION_NOT_FOUND` | No reservation with that ID belongs to the caller. |
| `RESERVATION_NOT_ACTIVE`, `CANCELLATION_CLOSED` | Reservation cannot be cancelled in its current state or after its deadline. |

## Client usage

```ts
const { data, error } = await supabase.rpc('hold_seats', {
  seat_ids: selectedSeatIds,
  date: selectedDate,
  slot: selectedLocalTime,
})
if (error) throw error
if (!data.ok) {
  // Show the application's error code/message and refresh availability as needed.
  return data.error
}
return data.holds
```

The typed client wrappers in `apps/web/src/api` validate responses and map errors to safe display messages. The availability view uses Auth and Realtime; booking controls remain a separate task. Run `npm run db:reset` on the disposable local database, then `npm run db:test`. The latter includes 20-session hold and confirmation races, concurrent idempotent replays, concurrent user quota checks, and a concurrent rate-limit burst. Tests restore the disabled configuration and remove their temporary users and bookings. `npm run test:integration` additionally checks live two-client propagation; see [cloud setup](cloud-setup.md).
