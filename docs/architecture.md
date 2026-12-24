# L'Aromate Reservations architecture

## Deployment and current scope

Netlify serves the static Vite/React/strict TypeScript app. The browser will connect directly to Supabase Auth, authorized Postgres RPCs, and Realtime. React Three Fiber/drei and Tailwind are installed. No application server, Redis, paid add-on, or hosted deployment is required for this task.

The schema, estimated local layout seed, expiry job, RLS, occupancy triggers, authenticated booking RPCs, email sign-in, session-protected availability and procedural furnished preview and component gallery are implemented. Seat picking and booking controls are future tasks. A generated-type Supabase client calls the API wrappers; direct table writes remain revoked. See [the RPC contract](rpc-api.md), [Auth/Realtime setup](cloud-setup.md) and [3D foundation](3d-foundation.md) and [parametric components](3d-components.md).

Use Netlify Free, Supabase Free (Postgres 15+), and standard GitHub Actions runners within their free allowances, without a credit card. The local Docker database uses Postgres 17. CI runs lint, typecheck, unit tests, seed consistency, the build budget check, and gitleaks. Database and independent-session concurrency tests run locally with `npm run db:test` after `npm run db:reset`.

## Geometry and local seed

`packages/layout/restaurant-layout.json` is the single implemented geometry source. It contains tables, selectable seats, banquettes, bar, door, columns, and divider. Units are meters; rotations are radians around Y; X points right and negative Z points into the room. The file derives from the photographic design brief and explicitly declares `ESTIMATED` and `approvedForProduction: false`.

The development fixture contains five four-seat tables and twenty selectable places, including modeled banquette places. These are illustrative positions, not a measured or approved restaurant capacity. Banquette modules are visual geometry; the seats array alone defines the selectable inventory. No extra seats are inferred from the number of bench modules.

`npm run layout:seed` validates identifiers, references, coordinates and capacity counts, then deterministically derives `supabase/seed.sql`. `npm run layout:check` and the unit tests detect drift. `db:start` and `db:reset` regenerate the file; only reset applies it to an existing local database. Catalog coordinates in Postgres are derived data, not an independent authoring source. Upserts preserve IDs and do not silently delete retired seats; inventory removal or reassignment requires an explicit migration that accounts for bookings.

Do not apply this estimated seed as production inventory. Confirm measurements and replace the canonical coordinates before launch. Settings initially have `booking_enabled = false` and empty opening hours (closed). RPC acquisition and confirmation enforce this gate; tests enable only temporary local fixtures.

## Tables and ownership

| Table | Purpose and access |
| --- | --- |
| `profiles` | ID references `auth.users.id`; name, nullable phone, user/admin role. Authenticated users can read and insert their own profile. Inserts can set only ID/name/phone and must result in role `user`. No self-promotion or general profile mutation is exposed. |
| `restaurant_tables` | Stable ID, code, zone, shape, capacity and layout-derived X/Z/rotation. Public read; no API writes. |
| `seats` | Stable ID, table ID, label and layout-derived world-space X/Z. Public read; no API writes. |
| `settings` | Singleton with opening hours, slot minutes, hold seconds, cancellation hours, maximum party, enabled flag and restaurant timezone. Public configuration only; no API writes. |
| `reservations` | User, table, seat, party size, finite half-open interval, confirmed/cancelled/no_show status, globally unique idempotency UUID, and creation time. Users can read only their own rows. |
| `holds` | User, seat, finite half-open interval, server-assigned expiry and creation time. Users can read only their own rows. |
| `booking_requests` | Caller-owned group idempotency record with original hold IDs, total party size and notes. Own-row reads only; RPC-only writes. |
| `rate_limits` | One internal call-counter row per user. RLS enabled; no API reads or writes. |
| `seat_status` | Exactly seat ID, slot start, held/reserved state and update time. Anonymous and authenticated users can read it. No user, profile, reservation/hold ID, phone or contact details. |
| `private.seat_claims` | Internal bridge between active reservation and hold intervals. An exclusive source reference identifies exactly one hold or confirmed reservation. No API access or Realtime publication. |

RLS is enabled on every application table, including the private bridge. Policies allow only explicitly permitted reads and own-profile creation. No INSERT/UPDATE/DELETE grants or policies on reservations, holds or occupancy exist for browser roles. Explicit revocations also remove default service-role direct-write grants; the service-role key must never enter the frontend. Database-owner migrations and trigger execution are privileged maintenance operations, not a public write API. Admin profile values do not automatically bypass privacy policies.

## Shared tables and party semantics

The booking unit is **one physical seat**. `seat_id` is non-null; `party_size = 1` is enforced by a constraint. A composite foreign key guarantees that the supplied seat belongs to the supplied table. Two users may reserve different seats at the same table for overlapping intervals. Selecting one seat does not reserve the whole table, and `table_id` is context rather than a second blocking resource.

The RPC migration adds atomic multi-seat booking without changing this physical unit. A group creates one reservation row per allocated seat; `booking_requests` stores the total party size and original retry arguments. Party size must equal the number of owned live holds. The default maximum party is four, with separate per-user limits for overlapping seats and all active holds. Whole-table exclusivity is not implicit: a caller must allocate every seat they want to occupy.

Each reservation row retains a globally unique internal idempotency UUID. The client-supplied retry UUID identifies the group in `booking_requests`. Confirmation checks the owner, sorted original hold IDs, total party size and notes before replaying the existing reservation IDs. Reuse with different inputs or by another user is rejected without disclosing the original booking.

## Intervals, slots and settings

Persist instants as `timestamptz` and booking intervals as nonempty, finite `[start, end)` `tstzrange` values. Adjacent intervals do not overlap. The schema limits each interval to at most 24 hours to bound projection work and payload sizes; this is a technical ceiling, not an approved restaurant booking duration.

Both bounds must align to the UTC epoch-based grid defined by `settings.slot_minutes`. The provisional grid is 30 minutes, hold lifetime is 300 seconds, cancellation lead time is 24 hours, and maximum party is four. RPCs allocate exactly one slot per request. The booking horizon defaults to 180 days. Opening hours use ISO weekday keys `1` through `7`, each containing validated local-time start/end pairs; an absent day or empty array means closed. The stored restaurant timezone is `Africa/Tunis`. These policy values and hours require approval before production enablement.

A booking spanning multiple slots produces one `seat_status` row for each slot. Therefore `(seat_id, period_start)` fully identifies one occupied fixed-duration interval even though the requested public projection contains no end timestamp. Missing rows mean no committed blocking claim for those slots, subject to snapshot freshness. Changing the slot grid requires an explicit migration; ordinary updates are rejected even when the database is empty, preventing grid changes racing with new claims.

A new hold always receives its creation and expiry timestamps from the database after acquiring the seat lock. Supplied expiry values cannot prolong it. Updates cannot extend a hold or edit an already expired one. User identity, source ID, creation timestamp and reservation idempotency key cannot be reassigned. RPCs enforce opening hours, future-date eligibility, cancellation deadlines, the booking-enabled gate, per-user seat/hold quotas and fixed-minute rate limits. Production approval is a prerequisite for an operator enabling booking; the JSON approval marker itself is not read by Postgres.

## Double-booking protection across both tables

`btree_gist` supports the required GiST exclusion on reservations: equal `seat_id` plus overlapping `period`, restricted to `status = 'confirmed'`. Cancelled and no-show rows remain history and do not block inventory. Holds have a matching exclusion over all retained hold rows.

Do not put `expires_at > now()` in an exclusion predicate. A partial index cannot safely model time passing without row changes. Expired holds are physically removed by cleanup or lazily before a new write. Until removal, their constraint entries remain blocking. See [Postgres constraint semantics](https://www.postgresql.org/docs/18/ddl-constraints.html).

The two exclusions alone do not prevent a reservation overlapping a hold, because they cover separate tables. `private.seat_claims` closes this gap: triggers insert every confirmed reservation and every retained hold into one common GiST exclusion domain. Its source references, uniqueness and exclusive-source check prevent detached or ambiguous claims. A conflicting source write fails atomically, rolling back source, private claim and public status together. The exclusion also detects cross-table races that a stale MVCC snapshot could miss; it is not merely an application-side availability check.

Before booking mutations, triggers acquire the settings row in shared mode and affected seat rows in ascending ID order. They use the current database wall clock after waiting for the seat lock, then delete expired holds on that seat. Moving a claim locks both old and new seats. AFTER triggers update only the old/new claim's slot keys, not a full-seat snapshot rebuild, so adjacent concurrent changes cannot erase each other's status rows. Multi-seat maintenance transactions must use a consistent overall lock order; retry deadlocks/serialization failures as whole transactions rather than reporting success.

Confirmation authenticates, locks the caller's rate row and all affected seats, re-reads the owned holds, validates policy, records the group retry key, then rechecks current expiry after any key wait. It deletes each hold before inserting that seat's confirmed reservation, all in one transaction. Even the same owner cannot insert a reservation over a live hold without this conversion. On failure, rollback restores the entire original hold set and occupancy. Expected failures return structured codes while preserving the outer rate counter.

## Expiry and Realtime

`pg_cron` runs `private.expire_holds()` every minute. The function acquires the same locks, rechecks current time, and deletes expired holds; ordinary DELETE triggers remove private claims and public slot rows. Lazy expiry in the write trigger guarantees that a delayed cron job does not indefinitely prevent reuse. Cleanup is idempotent, and cron is not the final double-booking guard. A second daily job prunes only these jobs' run history after seven days to bound database storage. See [Supabase Cron](https://supabase.com/docs/guides/cron).

Only `public.seat_status` is added to `supabase_realtime`. Its primary key supports INSERT/UPDATE/DELETE identity. A held seat can remain visibly held for up to the cron interval plus scheduling delay; this minimal public schema does not publish an expiry timestamp. The booking RPC must always revalidate authoritative availability.

Clients must subscribe before taking a bounded snapshot, buffer events while the snapshot loads, apply events in channel order, and re-fetch after reconnects or gaps. With RLS, Realtime DELETE payloads expose primary keys only, and DELETE events do not support the same row filtering guarantees as inserts/updates. Handle deletes by `(seat_id, period_start)` and ignore keys outside the displayed window. Do not depend on a deleted row's state or `updated_at`. The projection is deliberately PII-free even for delete events. See [Supabase Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes).

If Realtime disconnects, label the display stale. If the database is unreachable, never report booking success or treat the missing connection as proof that seats are free. The public projection is advisory; database constraints decide whether a write can commit.

## Security, operations and validation

Privileged trigger/cleanup/helper functions live in an unexposed private schema, have a fixed empty search path, qualify application objects, and revoke API-role execution. The five public RPCs have strict `auth.uid()` checks and execute grants only for authenticated users. A shared per-user rate row serializes quota changes; expected failure responses count toward the limit. See [the RPC contract](rpc-api.md) for JSON error handling and transaction-scoped rate-limit limits. Secrets remain only in ignored `.env` files; `.env.example` contains public placeholders. Before any future credential-dependent hosted task, list the exact values, their source and ignored destination, then wait for confirmation. Never ask for tokens in chat.

SQL tests cover exclusions, adjacency, same-table sharing, interval validation, retries, cross-table conflicts, trigger updates/deletes, expiry, cron registration, projection shape, RLS/grants and RPC policy checks. Independent Docker/psql sessions race both source writes and the actual RPCs. Twenty simultaneous callers compete for one seat with exactly one successful hold; twenty new confirmations compete for that hold with exactly one success. Additional races verify replay idempotency, active-hold caps and per-minute rate limits. Tests use disposable local users, restore configuration and require no hosted credentials.

Keep the initial compressed web download below 3 MB; reference photos are excluded, and the canonical layout loads with the lazy 3D scene. The preview uses procedural materials, bounded DPR and on-demand rendering. Use bounded availability windows, no frequent polling and no artificial keep-alive traffic. Free projects can pause or hit quotas; accept reduced availability instead of enabling paid overages. Review [Netlify limits](https://www.netlify.com/pricing/), [Supabase limits](https://supabase.com/pricing), and [GitHub Actions allowances](https://docs.github.com/en/actions/concepts/billing-and-usage) before deployment. No production deployment or hosted migration is performed by this task.
