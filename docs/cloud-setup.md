# Auth and Realtime setup

Cloud migration is a separate confirmation step. This task does not link or migrate the hosted project, send real login emails, or enable production booking. The implementation and integration tests use the local stack.

## Public browser configuration

Vite now reads `apps/web/.env.local`, not root `.env` files. Keep the existing credentials there. The root `.env.example` is a copyable placeholder template. Required variables:

- `VITE_SUPABASE_URL`: project URL from Supabase Project Settings / API.
- `VITE_SUPABASE_ANON_KEY`: the public anon or publishable key from the same dashboard.
- `VITE_TURNSTILE_ENABLED=false`: leave disabled until the widget and server verification are configured.
- `VITE_TURNSTILE_SITE_KEY`: optional public widget site key from the Cloudflare Turnstile dashboard.

No database password, secret key, service role key or personal access token belongs in `apps/web`, a browser bundle, or a `VITE_*` variable. Do not print environment files or paste their values into chat. Missing public configuration renders a public page and disables sign-in.

## Exact migration set

Apply all pending migrations in timestamp order; do not edit the cloud migration history to skip dependencies:

1. `20261220000100_reservation_schema.sql`: schema, exclusions, RLS, expiry cron and `seat_status` Realtime publication.
2. `20261221000100_booking_rpcs.sql`: five authenticated booking RPCs, quotas, rate counters and group retry records.
3. `20261222000100_auth_profiles.sql`: safe profile creation trigger plus backfill for existing Auth accounts. Client metadata cannot assign an admin role; a missing name becomes `Guest`.

If the first two are already applied, only the third is pending. Verify with `migration list` and the dry run below. `db push` does not apply Auth dashboard settings or seed data. Do not use `--include-seed`: the current inventory is explicitly estimated, and production bookings remain disabled. An empty cloud inventory is expected until a separately approved inventory step.

## Credentials required for cloud CLI commands

Before executing cloud commands, obtain these locally and confirm readiness without sending values:

| Value | Obtain it from | Store it |
| --- | --- | --- |
| `SUPABASE_ACCESS_TOKEN` | Supabase account / Access Tokens | Root `.env.cloud.local` (ignored) |
| `SUPABASE_DB_PASSWORD` | Project database password; reset through Database Settings if unknown | Root `.env.cloud.local` (ignored) |
| Project reference | Project Settings / General | Replace `YOUR_PROJECT_REF` below; this identifier is public |

Copy `.env.cloud.example` to `.env.cloud.local` and replace the placeholders locally. Use one unquoted `KEY=value` per line for these two variables. From the repository root, in PowerShell, load only the permitted variables without echoing them:

```powershell
foreach ($entry in Get-Content -LiteralPath .env.cloud.local) {
  if ($entry -match '^(SUPABASE_ACCESS_TOKEN|SUPABASE_DB_PASSWORD)=(.+)$') {
    [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], 'Process')
  }
}
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase migration list --linked
npx supabase db push --linked --dry-run
```

Stop if the dry run contains unexpected migrations or the remote history differs. After reviewing the three files above and confirming the target project, apply the pending migrations:

```powershell
npx supabase db push --linked
npx supabase migration list --linked
Remove-Item Env:SUPABASE_ACCESS_TOKEN, Env:SUPABASE_DB_PASSWORD -ErrorAction SilentlyContinue
```

These commands use the repository-pinned Supabase CLI v2.122.1 through `npx`; do not substitute a globally installed v3 CLI with different local/remote defaults. Never run `db reset` against the cloud project. The cloud commands are provided for review and remain awaiting confirmation.

## Email authentication

In Auth / URL Configuration, set the intended site origin and allow the exact callback URL `/auth/callback`, including `http://127.0.0.1:5173/auth/callback` for local browser testing. Add the production callback only when its deployment is approved. The app uses PKCE, persistent sessions, automatic refresh, and automatic callback exchange. Open a magic link in the browser that requested it. The session gates `/reservations`, `/login`, and `/auth/callback`; database authorization remains enforced by RLS and RPC checks. Signing out removes the mounted availability subscription.

The Magic Link email template can include both `<a href="{{ .ConfirmationURL }}">Sign in</a>` and `Your code: {{ .Token }}`. The app accepts either the link or a code via `verifyOtp` with type `email`. Keep email confirmations enabled on the hosted project. The local email inbox is at `http://127.0.0.1:54324`; no real email is sent by local tests. See [passwordless email documentation](https://supabase.com/docs/guides/auth/auth-email-passwordless).

The built-in hosted email sender currently serves project-team email addresses only, with a project-wide limit of two messages per hour. That supports team testing, not public restaurant sign-in. Public email delivery needs an explicitly approved free email setup; this task adds no paid service or SMTP provider. See [Supabase SMTP limits](https://supabase.com/docs/guides/auth/auth-smtp).

## Optional Turnstile

Create a free widget for the actual hostnames. Put its public site key in `apps/web/.env.local`; keep the secret out of the repository and enter it directly into Supabase Auth / Bot and Abuse Protection when enabling Turnstile verification. Then set `VITE_TURNSTILE_ENABLED=true`. The UI sends `captchaToken` with the email request, clears used tokens and handles expiration. An enabled flag with a missing key/token prevents submission. The frontend flag alone is not server enforcement. No widget script loads while the flag is false. See [Supabase CAPTCHA configuration](https://supabase.com/docs/guides/auth/auth-captcha).

## Availability synchronization

The controller first loads `get_availability`, obtains the server-resolved slot start, and subscribes to that timestamp. Inserts and updates use a server filter; DELETE cannot be filtered server-side and is checked client-side against the public composite primary key. No private tables are subscribed. A second snapshot after subscription closes the initial gap; reconnects also resnapshot. Incoming deltas cannot be overwritten by a stale in-flight HTTP snapshot. Public deltas do not infer ownership: previously `mine` rows are reconciled, and callers of `bookingApi` can pass `watch.refresh` as the success callback to reconcile their own mutations.

The channel sets `postgres_changes_options.wait = true`: the SDK waits for the database subscription to be ready before reporting `SUBSCRIBED`, rather than treating a websocket join as readiness. This matters on the first connection after a cold start. Reconnection retries use capped exponential delays. The ten-second fallback runs only while disconnected or after snapshot errors, and pauses in hidden tabs. A rate-limit response pauses snapshots for sixty seconds. Going online or returning to a visible tab triggers a fresh snapshot. Disposal removes channels, timers and listeners. Healthy visible connections use no polling. `seat_status` expiry still depends on the existing every-minute cron cleanup; displayed state is advisory. See [Postgres Changes limitations](https://supabase.com/docs/guides/realtime/postgres-changes) and the [SDK channel options](https://github.com/supabase/supabase-js/blob/master/packages/core/realtime-js/src/RealtimeChannel.ts).

## Local validation

```sh
npm run db:start
npm run db:reset
npm run db:types
npm run db:test
npm run test:integration
npm run dev
```

Reset deletes only the disposable local database. `db:types` generates the committed public schema types from that database. The integration command creates ignored `.env.integration.local` from local CLI status without printing credentials, refuses a nonlocal URL, and creates two disposable authenticated clients. It runs the actual production subscription controller, requires B to observe A's hold within two seconds, then checks reservation and release deltas. It restores settings and deletes fixtures. Admin fixture credentials stay outside `apps/web`; no hosted project is used. Run it separately from database reset/tests because they share the local fixture. The two-second assertion is a local regression check, not a hosted latency guarantee.
