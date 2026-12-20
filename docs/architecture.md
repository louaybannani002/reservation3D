# L'Aromate Reservations architecture

## Scope

A browser-based 3D walkthrough of L'Aromate in Sousse, Tunisia lets guests select a seat for a date/time interval. Other guests see occupied seats through Realtime. Postgres prevents double booking even with stale displays, concurrent requests, retries, or interrupted connections.

This document describes the intended booking design. A static web scaffold, local Supabase configuration, and CI checks now exist. Application tables, booking migrations, service integration, and deployment are not implemented yet. Actual geometry, opening hours, booking durations, hold lifetime, and cancellation policy must be agreed before their implementation.

## Deployment and boundaries

Netlify serves the static Vite/React/strict TypeScript app. React Three Fiber/drei renders the scene and Tailwind styles the interface. The browser connects directly to Supabase Auth, authorized database RPCs, and Realtime. No application server, Netlify Functions, Redis, or paid service is needed.

Supabase Free provides Postgres 15+, Auth, and Realtime. GitHub Actions runs scaffold checks; migration/deployment automation is deferred and must restrict hosted changes to reviewed commits on `main`. The pinned Supabase CLI v2 maintains the requested TOML configuration and runs the local Docker stack. No hosted credentials are needed for the scaffold. Prefer an authentication method that does not require a paid email or SMS provider; choose and document the method before implementing Auth.

`packages/layout/restaurant-layout.json` will define geometry and stable seat IDs. Both scene data and database seat seeds derive from this file. Never invent dimensions or duplicate geometry in database migrations. An operational `seats` catalog stores identifiers and bookability, not a competing geometric model. Retiring a seat preserves existing booking references.

## Time and database model

Store instants as `timestamptz`; interpret restaurant-local dates and opening hours in `Africa/Tunis`. Use nonempty, finite half-open intervals `[start, end)`, so adjacent reservations do not overlap. Postgres validates all intervals, seat eligibility, opening hours, booking limits, ownership, hold lifetimes, and state transitions.

| Table | Purpose |
| --- | --- |
| `seats` | Stable seat IDs derived from the layout and operational bookability. |
| `reservations` | Authoritative interval claims with seat, owner, time range, and lifecycle state such as `held`, `confirmed`, `cancelled`, or `expired`. |
| `holds` | Private hold metadata referencing exactly one provisional reservation, with owner and server-assigned `expires_at`. |
| `seat_status` | Public-safe occupancy projection containing seat, interval, state, expiry where relevant, and a revision; no guest identity or contact details. |

Enable RLS on every application table. Guests can read permitted layout/catalog and public-safe status data; authenticated users can read only their own private bookings and holds. Revoke direct client mutation privileges and expose narrowly granted RPCs. Any future staff access requires explicit authorization policies.

## Preventing double booking

Use a GiST exclusion constraint on `reservations` combining equality on `seat_id` with overlap on a `tstzrange` interval. Use `btree_gist` for scalar equality. Apply the constraint to blocking states `held` and `confirmed`. A hold therefore creates a provisional reservation inside the same exclusion domain as confirmed bookings; separate tables alone cannot enforce cross-table non-overlap.

Expiry must not be part of a constraint predicate based on `now()`: time passing does not update an index or row. Instead, database functions explicitly transition expired provisional reservations out of blocking states. Constraints also enforce valid bounds, required relationships, and unique request identifiers for retry safety.

All booking operations run in database transactions and acquire a lock on the relevant `seats` row before inspecting or changing claims. Lock multiple seats in stable ID order if group booking is introduced. This serializes create, confirm, release, cancellation, and expiry operations for a seat; the exclusion constraint remains the final overlap guard.

1. **Acquire a hold:** authenticate, lock the seat, obtain the current database wall-clock time after waiting for the lock, expire old claims, validate the requested interval and database-defined limits, insert the provisional reservation and its hold, and update `seat_status` in one transaction. A conflict returns a safe unavailable result.
2. **Confirm:** lock the same seat, re-read the hold, and check ownership and `expires_at` against the current database wall clock. Transition the existing claim to `confirmed` and update the status projection atomically. An expired hold cannot confirm, even if its display has not refreshed.
3. **Release or cancel:** lock, verify authorization and the database cancellation policy, transition the claim, and update the projection atomically.
4. **Retry:** scope a unique idempotency key to the authenticated owner and operation. A repeated request returns the original outcome; reuse with different inputs is rejected.

Do not use a transaction-start timestamp for the final expiry decision after a lock wait. A competing hold or confirmation must re-evaluate time inside the locked section. The transaction either commits all claim/status changes or none of them.

## Expiry and live occupancy

Database functions maintain `seat_status` transactionally. Publish only this public-safe table through Supabase Realtime Postgres Changes for live status delivery; private reservation and hold tables are not published to guests. This uses table change subscriptions rather than a separate application broadcast server.

Clients subscribe to a bounded viewing window, buffer events while loading an authoritative snapshot, and reconcile by stable row identity and revision. Retain terminal state updates long enough for connected clients to observe them instead of depending on delete-event filtering. Re-fetch a bounded snapshot on reconnect, window changes, or suspected gaps. Realtime delivery is not a booking guarantee.

Passing `expires_at` alone generates no Realtime event. Correctness therefore relies on lazy expiry inside every acquisition/confirmation path, not on a scheduler. Clients schedule a bounded availability refresh at relevant expiry times and treat elapsed holds as awaiting authoritative refresh. Avoid frequent polling. A later optional Supabase database cleanup schedule may retire stale rows if supported within the free plan; delayed cleanup must never permit a conflicting confirmation or prevent a new acquisition from expiring old claims.

If Realtime disconnects, show that availability may be stale. If the database is unreachable, do not report a successful booking or assume a seat is free. Reconcile ambiguous mutation outcomes using idempotency keys.

## Security and configuration

Browser configuration contains only the Supabase URL and anon/publishable key. Authorization comes from authenticated sessions, RLS, grants, and database checks, not from hiding public keys. Privileged RPCs check `auth.uid()`, use a fixed safe search path and qualified object references, and have minimal execution grants. Enforce hold limits in the database to limit inventory abuse.

Secrets belong only in ignored `.env` files. Never place `service_role` credentials or database passwords under `apps/web` or in `VITE_*` variables. `.env.example` documents placeholders only. Before a credential-dependent task, list the exact required values, their dashboard locations, and ignored destination files, then wait for confirmation. Git authentication happens through local sign-in, never through chat. The pre-commit gitleaks hook and CI history scan block detected secrets.

## Free-tier operation and validation

Use free provider subdomains and no credit card, paid add-ons, or automatic top-ups. Free-tier operation has quotas and availability limits: Supabase may pause inactive projects, and service may stop when allowances are exhausted. Do not create artificial keep-alive traffic. Check current [Netlify limits](https://www.netlify.com/pricing/), [Supabase limits](https://supabase.com/pricing), and [GitHub Actions allowances](https://docs.github.com/en/actions/concepts/billing-and-usage) before deployment. Public repositories can use standard GitHub-hosted runners without runner-minute charges; avoid larger paid runners.

Keep the initial compressed download below 3 MB, measured on an empty-cache first usable visit including all required assets. Prefer procedural geometry, instancing, small textures, system fonts, and deferred optional assets. Bound booking queries and Realtime subscriptions to the visible time window, avoid per-seat subscriptions, cache immutable static assets, and define retention for expired holds/status history. Limit builds to meaningful changes, cancel superseded CI jobs, keep artifacts short-lived, and avoid unnecessary deploy previews.

Future validation includes Vitest for client behavior, Playwright for two-browser live occupancy, and pgTAP/SQL tests for RLS, grants, invalid intervals, expiry boundaries, rollback, and idempotency. Use independent database sessions to test concurrent acquisition and confirmation, including expiry while waiting for a lock. Assert that overlapping active claims can never both commit, while adjacent intervals can. Apply migrations against a fresh local Supabase database before any hosted migration.
